import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, readFile, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { verifySourceTree } from './source-integrity.mjs';
import { modes, profiles } from './profiles.mjs';

export const plugin = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
export const lock = JSON.parse(await readFile(join(plugin, 'manifests/dependencies.json'), 'utf8'));
export const target = `${process.platform === 'darwin' ? 'macos' : process.platform}-${process.arch}`;
export const base = process.env.KUJO_GROKBUILD_STATE || join(homedir(), '.local', 'share', 'kujo-grokbuild');
export { modes, profiles };
export const mcpCoreIds = ['kujo.mcp.manifest.validate', 'kujo.mcp.repository.profile'];
export const foremanIds = ['kujo.foreman.change.analyze', 'kujo.foreman.release.judge', 'kujo.foreman.verification.plan'];
export const reviewIds = ['kujo.patchbrief.changes.summarize', 'kujo.changebucket.changes.measure', 'kujo.shipcheck.repository.scan'];
export const standaloneBindings = JSON.parse(await readFile(join(plugin, 'manifests/local-tools.json'), 'utf8'));
export const standaloneSources = Object.fromEntries(Object.values(standaloneBindings)
  .flatMap(binding => [...(binding.product ? [[binding.product, binding.entry]] : []), ...Object.entries(binding.component_entries || {})])
  .filter(([product]) => !['mcp', 'kujo-foreman'].includes(product)));
export const localIds = [...reviewIds, ...mcpCoreIds, ...foremanIds, ...Object.keys(standaloneBindings)];
export const sourceEntries = {
  ability: 'packs/repository_review/runtime.kujo',
  patchbrief: 'patchbrief.kujo',
  changebucket: 'changebucket.kujo',
  shipcheck: 'shipcheck.kujo',
  mcp: 'packs/mcp_core/runtime.kujo',
  'kujo-foreman': 'src/engine.kujo',
  ...standaloneSources,
};
export const workspaceConfigLimit = 4096;
export const safePath = '/usr/bin:/bin:/usr/sbin:/sbin';
let abilityIds;
const run = promisify(execFile);
export const sha = data => createHash('sha256').update(data).digest('hex');

export function packwriteProvider(endpoint, model) {
  const match = /^http:\/\/127[.]0[.]0[.]1:([1-9][0-9]{0,4})\/v1\/chat\/completions$/.exec(endpoint || '');
  if (match && Number(match[1]) <= 65535 && /^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,127}$/.test(model || '')) {
    return { endpoint, model };
  }
  return null;
}

export async function readOwnedFile(path, limit, forbiddenMode, description) {
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = await handle.stat({ bigint: true });
    if (!before.isFile() || before.uid !== BigInt(process.getuid()) ||
        (before.mode & BigInt(forbiddenMode)) || before.size > BigInt(limit)) {
      throw new Error(description + ' is unsafe to read or exceeds its byte limit.');
    }
    const bytes = Buffer.alloc(Number(before.size));
    let size = 0;
    while (size < bytes.length) {
      const { bytesRead } = await handle.read(bytes, size, bytes.length - size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size !== bytes.length || fileIdentity(before) !== fileIdentity(await handle.stat({ bigint: true }))) {
      throw new Error(description + ' changed during the read.');
    }
    return bytes;
  } finally {
    await handle.close();
  }
}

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

export async function gitUsesCheckout(repository) {
  try {
    const { stdout } = await run('/usr/bin/git', ['-C', repository, 'rev-parse', '--show-toplevel'], {
      env: { PATH: safePath, LANG: 'C', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
      timeout: 5000,
      maxBuffer: 16384,
    });
    return stdout === repository + '\n';
  } catch {
    return false;
  }
}

export async function workspaceConfig({ root, identity }) {
  await privateDirectory(base);
  await privateDirectory(join(base, 'workspaces'));
  const paths = workspacePaths(root);
  await privateDirectory(paths.state);
  const bytes = await readOwnedFile(paths.config, workspaceConfigLimit, 0o077, 'Private workspace configuration');
  const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (data.schema === 'kujo.grokbuild.workspace/v1' ||
      data.schema === 'kujo.grokbuild.workspace/v2' && data.workspace_identity !== identity) {
    const error = new Error('Confirm this checkout by rerunning setup.');
    error.code = 'workspace_rebind_required';
    throw error;
  }
  if (!abilityIds && Array.isArray(data.custom) && data.custom.length) {
    const catalog = JSON.parse(await readFile(join(plugin, 'manifests/discovery.json'), 'utf8'));
    abilityIds = new Set(catalog.filter(row => row.kind === 'ability').map(row => row.id));
  }
  if (data.schema !== 'kujo.grokbuild.workspace/v2' || data.repository !== root ||
      !profiles.includes(data.profile) || !modes.includes(data.mode) ||
      typeof data.ship !== 'boolean' || (data.tools !== undefined && typeof data.tools !== 'boolean') || (data.foreman !== undefined && typeof data.foreman !== 'boolean') || (data.mcp_core !== undefined && typeof data.mcp_core !== 'boolean') || typeof data.observe !== 'boolean' || !Array.isArray(data.custom) ||
      !data.custom.every(id => abilityIds?.has(id)) ||
      (data.lens_browsers !== undefined && (typeof data.lens_browsers !== 'string' || !isAbsolute(data.lens_browsers))) ||
      (data.foreman_image !== undefined && (typeof data.foreman_image !== 'string' ||
        !/^(?:[A-Za-z0-9][A-Za-z0-9_./:-]*@)?sha256:[a-f0-9]{64}$/.test(data.foreman_image))) ||
      (data.packwrite && !packwriteProvider(data.packwrite.endpoint, data.packwrite.model)) ||
      (data.docker && (!isAbsolute(data.docker.binary || '') || !isAbsolute(data.docker.socket || '')))) {
    throw new Error('Review the workspace configuration or rerun setup.');
  }
  for (const name of ['home', 'receipts', 'audit', 'observations']) await privateDirectory(join(paths.state, name));
  return { ...paths, repository: root, workspace_identity: identity, profile: data.profile, mode: data.mode, ship: data.ship, tools: data.tools === true, foreman: data.foreman === true, mcp_core: data.mcp_core === true, observe: data.observe, custom: data.custom,
    ...(data.packwrite ? { packwrite: data.packwrite } : {}), ...(data.docker ? { docker: data.docker } : {}),
    ...(data.lens_browsers ? { lens_browsers: data.lens_browsers } : {}),
    ...(data.foreman_image ? { foreman_image: data.foreman_image } : {}) };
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
