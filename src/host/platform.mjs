import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, readFile, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifySourceTree } from './source-integrity.mjs';
import { modes, profiles } from './profiles.mjs';

export const plugin = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
export const lock = JSON.parse(await readFile(join(plugin, 'manifests/dependencies.json'), 'utf8'));
export const target = `${process.platform === 'darwin' ? 'macos' : process.platform}-${process.arch}`;
export const base = process.env.KUJO_CURSOR_STATE || join(homedir(), '.local', 'share', 'kujo-cursor');
export { modes, profiles };
export const localIds = ['kujo.patchbrief.changes.summarize', 'kujo.changebucket.changes.measure', 'kujo.shipcheck.repository.scan'];
export const sourceEntries = {
  ability: 'packs/repository_review/runtime.kujo',
  patchbrief: 'patchbrief.kujo',
  changebucket: 'changebucket.kujo',
  shipcheck: 'shipcheck.kujo',
};
export const safePath = '/usr/bin:/bin:/usr/sbin:/sbin';
export const sha = data => createHash('sha256').update(data).digest('hex');

export async function verifiedFile(file, bytes, digest, accept = () => true) {
  const fd = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = await fd.stat({ bigint: true });
    if (!before.isFile() || before.size !== BigInt(bytes) || !accept(before)) return null;
    const hash = createHash('sha256');
    let read = 0;
    const stream = fd.createReadStream({ autoClose: false, start: 0, end: bytes - 1, highWaterMark: 262144 });
    for await (const chunk of stream) {
      read += chunk.length;
      hash.update(chunk);
    }
    const after = await fd.stat({ bigint: true });
    return read === bytes && fileIdentity(before) === fileIdentity(after) && hash.digest('hex') === digest
      ? after : null;
  } finally {
    await fd.close();
  }
}

export async function privateDirectory(path, create = false) {
  if (!isAbsolute(path)) throw new Error('State directory must be absolute.');
  if (create) await mkdir(path, { recursive: true, mode: 0o700 });
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.uid !== process.getuid?.() || (stat.mode & 0o077)) {
    throw new Error('State directory must be owned by the current user and mode 0700.');
  }
  return path;
}

export function artifactDirectory(pin) {
  return join(base, 'artifacts', pin.sha256);
}

export function workspacePaths(root) {
  const state = join(base, 'workspaces', sha(root));
  return { state, config: join(state, 'config.json') };
}

export async function trustedGitDirectory(path) {
  const root = await realpath(path);
  const [stat, metadata] = await Promise.all([lstat(root, { bigint: true }), lstat(join(root, '.git'), { bigint: true })]);
  const uid = BigInt(process.getuid());
  if (!stat.isDirectory() || !metadata.isDirectory() || stat.uid !== uid ||
      metadata.uid !== uid || ((stat.mode | metadata.mode) & 0o022n)) {
    throw new Error('Choose a locally owned Git checkout with a regular private .git directory.');
  }
  return { root, identity: [stat.dev, stat.ino, metadata.dev, metadata.ino].join(':') };
}

export async function workspaceConfig({ root, identity }) {
  await privateDirectory(base);
  await privateDirectory(join(base, 'workspaces'));
  const paths = workspacePaths(root);
  await privateDirectory(paths.state);
  const handle = await open(paths.config, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.uid !== process.getuid?.() || stat.mode & 0o077 || stat.size > 4096) {
      throw new Error('Invalid private workspace configuration.');
    }
    const bytes = Buffer.alloc(4097);
    const { bytesRead } = await handle.read(bytes);
    if (bytesRead > 4096) throw new Error('Oversized config');
    const data = JSON.parse(bytes.subarray(0, bytesRead));
    if (data.schema === 'kujo.cursor.workspace/v1' ||
        data.schema === 'kujo.cursor.workspace/v2' && data.workspace_identity !== identity) {
      const error = new Error('Confirm this checkout by rerunning setup.');
      error.code = 'workspace_rebind_required';
      throw error;
    }
    if (data.schema !== 'kujo.cursor.workspace/v2' || data.repository !== root ||
        !profiles.includes(data.profile) || !modes.includes(data.mode) ||
        typeof data.ship !== 'boolean' || typeof data.observe !== 'boolean' || !Array.isArray(data.custom) ||
        !data.custom.every(id => localIds.includes(id))) {
      throw new Error('Review the workspace configuration or rerun setup.');
    }
    for (const name of ['home', 'receipts', 'audit', 'observations']) await privateDirectory(join(paths.state, name));
    return { ...paths, repository: root, workspace_identity: identity, profile: data.profile, mode: data.mode, ship: data.ship, observe: data.observe, custom: data.custom };
  } finally {
    await handle.close();
  }
}

export async function workspaceUnchanged(snapshot) {
  try {
    const checkout = await trustedGitDirectory(snapshot.repository);
    const current = await workspaceConfig(checkout);
    return JSON.stringify(current) === JSON.stringify(snapshot);
  } catch {
    return false;
  }
}

function isExecutable(stat) {
  return stat.isFile() && (stat.mode & 0o022n) === 0n && (stat.mode & 0o111n) !== 0n &&
    (stat.uid === BigInt(process.getuid()) || stat.uid === 0n);
}

function fileIdentity(stat) {
  return [stat.dev, stat.ino, stat.size, stat.mode, stat.uid, stat.mtimeNs, stat.ctimeNs].join(':');
}

export async function runtimeUnchanged(runtime) {
  try {
    const stat = await lstat(runtime.path, { bigint: true });
    return isExecutable(stat) && fileIdentity(stat) === runtime.identity;
  } catch {
    return false;
  }
}

export async function verifyRuntime() {
  const pin = lock.runtimes[target];
  if (!pin) return null;
  const candidates = [join(artifactDirectory(pin), 'kujo'), join(homedir(), '.local', 'bin', 'kujo'),
    '/opt/homebrew/bin/kujo', '/usr/local/bin/kujo', '/usr/bin/kujo'];
  for (const candidate of candidates) {
    try {
      const resolved = await realpath(candidate);
      const stat = await verifiedFile(resolved, pin.binary_bytes, pin.binary_sha256, isExecutable);
      if (!stat) continue;
      const record = { path: resolved, identity: fileIdentity(stat) };
      if (await runtimeUnchanged(record)) return record;
    } catch (error) {
      if (!['ENOENT', 'EACCES', 'ELOOP'].includes(error.code)) throw error;
    }
  }
  return null;
}

export async function readRuntime() {
  return (await verifyRuntime())?.path ?? null;
}

export async function sourceState(repo, entry, verify = false) {
  try {
    const dir = artifactDirectory(lock.sources[repo]);
    await privateDirectory(dir);
    try {
      if (!(await lstat(join(dir, entry))).isFile()) return 'modified';
    } catch (error) {
      if (error.code === 'ENOENT') return 'modified';
      throw error;
    }
    if (verify && !await verifySourceTree(dir, lock.sources[repo])) return 'modified';
    return 'present';
  } catch (error) {
    if (error.code === 'ENOENT') return 'missing';
    return 'modified';
  }
}
