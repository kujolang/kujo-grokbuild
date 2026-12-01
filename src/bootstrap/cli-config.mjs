import { link, lstat, mkdir, mkdtemp, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, isAbsolute, join } from 'node:path';
import { readOwnedFile } from '../host/platform.mjs';

const maxConfig = 1048576;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

async function snapshot(path) {
  try { return await readOwnedFile(path, maxConfig, 0o022, 'Grok Build MCP configuration'); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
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
    throw new Error('Choose an owner-controlled Grok Build configuration directory.');
  }
  const lock = join(dir, '.kujo-grokbuild-config-lock');
  try { await mkdir(lock, { mode: 0o700 }); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('A Grok Build MCP update is active. If interrupted, review .kujo-grokbuild-config-lock before removing it.');
    throw error;
  }
  let stage;
  try {
    const initial = await snapshot(file);
    let config;
    try {
      config = initial ? JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(initial)) : { mcpServers: {} };
    } catch {
      throw new Error('Expected valid UTF-8 JSON in the Grok Build MCP configuration.');
    }
    if (!object(config) || config.mcpServers !== undefined && !object(config.mcpServers)) {
      throw new Error('Expected an object in the Grok Build user MCP configuration.');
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
    let encoded = JSON.stringify(config, null, 2) + '\n';
    if (Buffer.byteLength(encoded) > maxConfig) encoded = JSON.stringify(config) + '\n';
    if (Buffer.byteLength(encoded) > maxConfig) throw new Error('Updated Grok Build MCP configuration exceeds 1 MiB.');
    stage = await mkdtemp(join(dir, '.kujo-grokbuild-mcp-'));
    const temporary = join(stage, 'mcp.json');
    await writeFile(temporary, encoded, { mode: 0o600, flag: 'wx' });
    const current = await snapshot(file);
    if ((current === null) !== (initial === null) || current && !current.equals(initial)) {
      throw new Error('Grok Build MCP settings changed during setup. Rerun the command.');
    }
    if (initial === null) await link(temporary, file);
    else await rename(temporary, file);
    return { path: file, changed: true, entry: name };
  } finally {
    if (stage) await rm(stage, { recursive: true, force: true });
    await rmdir(lock);
  }
}
