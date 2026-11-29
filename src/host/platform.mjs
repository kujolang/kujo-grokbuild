import { createHash } from 'node:crypto';
import { constants, createReadStream } from 'node:fs';
import { lstat, mkdir, open, readFile, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const plugin = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
export const lock = JSON.parse(await readFile(join(plugin, 'manifests/dependencies.json'), 'utf8'));
export const target = `${process.platform === 'darwin' ? 'macos' : process.platform}-${process.arch}`;
export const base = process.env.KUJO_CURSOR_STATE || join(homedir(), '.local', 'share', 'kujo-cursor');
import { modes, profiles } from './profiles.mjs';
export { modes, profiles };
export const localIds = ['kujo.patchbrief.changes.summarize', 'kujo.changebucket.changes.measure', 'kujo.shipcheck.repository.scan'];
export const safePath = '/usr/bin:/bin:/usr/sbin:/sbin';
export const sha = data => createHash('sha256').update(data).digest('hex');

export async function fileDigest(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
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
  const stat = await lstat(root);
  const metadata = await lstat(join(root, '.git'));
  if (!stat.isDirectory() || !metadata.isDirectory() || stat.uid !== process.getuid?.() ||
      metadata.uid !== process.getuid?.() || ((stat.mode | metadata.mode) & 0o022)) {
    throw new Error('Choose a locally owned Git checkout with a regular private .git directory.');
  }
  return root;
}

export async function workspaceConfig(root) {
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
    if (data.schema !== 'kujo.cursor.workspace/v1' || data.repository !== root ||
        !profiles.includes(data.profile) || !modes.includes(data.mode) ||
        typeof data.ship !== 'boolean' || typeof data.observe !== 'boolean' || !Array.isArray(data.custom) ||
        !data.custom.every(id => localIds.includes(id))) {
      throw new Error('Review the workspace configuration or rerun setup.');
    }
    for (const name of ['home', 'receipts', 'audit', 'observations']) await privateDirectory(join(paths.state, name));
    return { ...paths, repository: root, profile: data.profile, mode: data.mode, ship: data.ship, observe: data.observe, custom: data.custom };
  } finally {
    await handle.close();
  }
}

export async function readRuntime() {
  const pin = lock.runtimes[target];
  if (!pin) return null;
  const candidates = [join(artifactDirectory(pin), 'kujo'), join(homedir(), '.local', 'bin', 'kujo'),
    '/opt/homebrew/bin/kujo', '/usr/local/bin/kujo', '/usr/bin/kujo'];
  for (const candidate of candidates) {
    try {
      const resolved = await realpath(candidate);
      const stat = await lstat(resolved);
      if (stat.isFile() && (stat.mode & 0o022) === 0 && (stat.mode & 0o111) !== 0 &&
          (stat.uid === process.getuid?.() || stat.uid === 0) &&
          await fileDigest(resolved) === pin.binary_sha256) return resolved;
    } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'EACCES') throw error;
    }
  }
  return null;
}

export async function sourceReady(repo, entry) {
  try {
    const dir = artifactDirectory(lock.sources[repo]);
    await privateDirectory(dir);
    return (await lstat(join(dir, entry))).isFile();
  } catch {
    return false;
  }
}
