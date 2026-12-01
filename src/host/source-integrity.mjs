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
    const size = Number(before.size);
    const buffer = Buffer.alloc(Math.min(size, 32768));
    let bytes = 0;
    while (bytes < size) {
      const { bytesRead } = await fd.read(buffer, 0, Math.min(buffer.length, size - bytes));
      if (bytesRead === 0) throw new Error('Source changed during verification');
      bytes += bytesRead;
      hash.update(buffer.subarray(0, bytesRead));
    }
    const after = await fd.stat({ bigint: true });
    if (after.size !== before.size || after.ctimeNs !== before.ctimeNs) {
      throw new Error('Source changed during verification');
    }
    return { digest: hash.digest('hex'), bytes };
  } finally {
    await fd.close();
  }
}

export async function verifySourceTree(root, pin) {
  const files = [];
  const records = [];
  let entries = 0;
  let bytes = 0;
  const folders = [{ path: root, prefix: '' }];
  try {
    while (folders.length) {
      const { path: folder, prefix } = folders.pop();
      if (!(await lstat(folder)).isDirectory()) return false;
      const directory = await opendir(folder, { encoding: 'utf8' });
      for await (const entry of directory) {
        if (++entries > pin.tree_files * 4 || entry.name.includes('\ufffd')) return false;
        const path = join(folder, entry.name);
        const relative = prefix + entry.name;
        if (entry.isDirectory()) {
          folders.push({ path, prefix: relative + '/' });
        } else {
          if (!entry.isFile() || files.length >= pin.tree_files) return false;
          files.push({ name: Buffer.from(relative), path });
        }
      }
    }
    if (files.length !== pin.tree_files) return false;
    // Limit file descriptors and read buffers even when several trees are checked in parallel.
    for (let start = 0; start < files.length; start += 4) {
      const batch = files.slice(start, start + 4);
      const remaining = pin.tree_bytes - bytes;
      const results = await Promise.allSettled(batch.map(async ({ path }) => digestFile(path, remaining)));
      for (const [index, result] of results.entries()) {
        if (result.status !== 'fulfilled') return false;
        bytes += result.value.bytes;
        if (bytes > pin.tree_bytes) return false;
        records.push({ name: batch[index].name, digest: result.value.digest });
      }
    }
  } catch {
    return false;
  }
  if (bytes !== pin.tree_bytes) return false;
  const tree = createHash('sha256');
  records.sort((a, b) => Buffer.compare(a.name, b.name));
  for (const { name, digest } of records) tree.update(name).update('\0' + digest + '\n');
  return tree.digest('hex') === pin.tree_sha256;
}
