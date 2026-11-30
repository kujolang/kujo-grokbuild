import { constants } from 'node:fs';
import { link, lstat, mkdir, mkdtemp, open, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, isAbsolute, join } from 'node:path';

const maxConfig = 1048576;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

async function snapshot(path) {
  let handle;
  try { handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.uid !== process.getuid?.() || (stat.mode & 0o022) || stat.size > maxConfig) {
      throw new Error('The Cursor MCP configuration is unsafe to edit.');
    }
    const buffer = Buffer.alloc(maxConfig + 1);
    let size = 0;
    while (size < buffer.length) {
      const { bytesRead } = await handle.read(buffer, size, buffer.length - size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > maxConfig) throw new Error('The Cursor user MCP configuration is too large.');
    return buffer.subarray(0, size);
  } finally { await handle.close(); }
}

function ownsRegistration(entry, expected) {
  return object(entry) && Object.keys(entry).length === 4 && entry.type === expected.type &&
    entry.cwd === expected.cwd && Array.isArray(entry.args) && entry.args.length === expected.args.length &&
    entry.args.every((value, index) => value === expected.args[index]) && typeof entry.command === 'string' &&
    isAbsolute(entry.command) && ['node', 'nodejs', basename(expected.command)].includes(basename(entry.command));
}

export async function configureCli(plugin, remove = false) {
  return configureMcp(plugin, homedir(), 'kujo-local', [], remove);
}

export async function configureWorkspaceMcp(plugin, workspace, remove = false) {
  return configureMcp(plugin, workspace, 'kujo-workspace', ['--workspace', workspace], remove);
}

async function configureMcp(plugin, parent, name, args, remove) {
  const dir = join(parent, '.cursor');
  if (!remove) await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, 'mcp.json');
  const stat = await lstat(dir).catch(error => {
    if (remove && error.code === 'ENOENT') return null;
    throw error;
  });
  if (!stat) return { path: file, changed: false };
  if (!stat.isDirectory() || stat.uid !== process.getuid?.() || (stat.mode & 0o022)) {
    throw new Error('Choose an owner-controlled Cursor configuration directory.');
  }
  const lock = join(dir, '.kujo-cursor-config-lock');
  try { await mkdir(lock, { mode: 0o700 }); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('A Cursor MCP update is active. If interrupted, review .kujo-cursor-config-lock before removing it.');
    throw error;
  }
  let stage;
  try {
    const initial = await snapshot(file);
    const config = initial ? JSON.parse(initial) : { mcpServers: {} };
    if (!object(config) || config.mcpServers !== undefined && !object(config.mcpServers)) {
      throw new Error('Expected an object in the Cursor user MCP configuration.');
    }
    config.mcpServers ??= {};
    const entry = { type: 'stdio', command: process.execPath,
      args: [join(plugin, 'src', 'host', 'mcp.mjs'), ...args], cwd: plugin };
    const exists = Object.hasOwn(config.mcpServers, name);
    const existing = config.mcpServers[name];
    if (exists && !ownsRegistration(existing, entry)) {
      throw new Error(`An independently managed ${name} MCP entry already exists.`);
    }
    if (remove ? !exists : exists && existing.command === entry.command) return { path: file, changed: false };
    if (remove) delete config.mcpServers[name];
    else config.mcpServers[name] = entry;
    stage = await mkdtemp(join(dir, '.kujo-cursor-mcp-'));
    const temporary = join(stage, 'mcp.json');
    await writeFile(temporary, JSON.stringify(config, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    const current = await snapshot(file);
    if ((current === null) !== (initial === null) || current && !current.equals(initial)) {
      throw new Error('Cursor MCP settings changed during setup. Rerun the command.');
    }
    if (initial === null) await link(temporary, file);
    else await rename(temporary, file);
    return { path: file, changed: true, entry: name };
  } finally {
    if (stage) await rm(stage, { recursive: true, force: true });
    await rmdir(lock);
  }
}
