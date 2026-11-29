import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, open, opendir } from 'node:fs/promises';
import { join } from 'node:path';

async function digestFile(path, maxBytes) {
  const fd = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = await fd.stat({ bigint: true });
    if (!before.isFile() || before.size > BigInt(maxBytes)) throw new Error('Unpinned source size or file type');
    const hash = createHash('sha256');
    const buffer = Buffer.alloc(32768);
    let bytes = 0;
    for (;;) {
      const { bytesRead } = await fd.read(buffer);
      if (bytesRead === 0) break;
      bytes += bytesRead;
      if (bytes > maxBytes) throw new Error('Source changed during verification');
      hash.update(buffer.subarray(0, bytesRead));
    }
    const after = await fd.stat({ bigint: true });
    if (BigInt(bytes) !== before.size || after.size !== before.size || after.ctimeNs !== before.ctimeNs) {
      throw new Error('Source changed during verification');
    }
    return { digest: hash.digest('hex'), bytes };
  } finally {
    await fd.close();
  }
}

export async function verifySourceTree(root, pin) {
  const records = [];
  let entries = 0;
  let bytes = 0;
  async function scan(folder, prefix) {
    if (!(await lstat(folder)).isDirectory()) throw new Error('Unpinned source directory type');
    const directory = await opendir(folder, { encoding: 'utf8' });
    for await (const entry of directory) {
      if (++entries > pin.tree_files * 4 || entry.name.includes('\ufffd')) throw new Error('Unpinned source entries');
      const path = join(folder, entry.name);
      const relative = prefix + entry.name;
      if (entry.isDirectory()) {
        await scan(path, relative + '/');
      } else {
        if (!entry.isFile() || records.length >= pin.tree_files) throw new Error('Unpinned source entry');
        const file = await digestFile(path, pin.tree_bytes - bytes);
        bytes += file.bytes;
        records.push({ name: Buffer.from(relative), digest: file.digest });
      }
    }
  }
  try {
    await scan(root, '');
  } catch {
    return false;
  }
  if (records.length !== pin.tree_files || bytes !== pin.tree_bytes) return false;
  const tree = createHash('sha256');
  records.sort((a, b) => Buffer.compare(a.name, b.name));
  for (const { name, digest } of records) tree.update(name).update('\0' + digest + '\n');
  return tree.digest('hex') === pin.tree_sha256;
}
