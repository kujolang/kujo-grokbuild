import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const binary = process.argv[2];
if (!binary) throw new Error('Pass an absolute path to an official local Cursor CLI binary.');
const plugin = fileURLToPath(new URL('../', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'kujo-cursor-native-'));
const profile = join(dir, 'profile');
const workspace = join(dir, 'workspace');
try {
  await mkdir(profile);
  await mkdir(workspace);
  const env = { HOME: profile, PATH: `/usr/bin:/bin:${dirname(process.execPath)}`,
    CURSOR_AGENT_NO_UPDATE: '1', LANG: 'C' };
  const cursor = async (...args) => (await run(resolve(binary), args, { env, cwd: workspace, timeout: 20000 })).stdout.trim();
  await run(process.execPath, ['src/bootstrap/setup.mjs', 'install-plugin'], { env, cwd: plugin });
  const version = await cursor('--version');
  const native = await cursor('mcp', 'list');
  const installed = join(profile, '.cursor', 'plugins', 'local', 'kujo-cursor');
  await run(process.execPath, ['src/bootstrap/setup.mjs', 'register-cli'], { env, cwd: installed });
  const fallback = await cursor('mcp', 'list');
  assert.equal(fallback, 'kujo-local: ready');
  const tools = await cursor('mcp', 'list-tools', 'kujo-local');
  const [heading, ...rows] = tools.split('\n');
  assert.equal(heading, 'Tools for kujo-local (6):');
  assert.deepEqual(rows.map(row => row.match(/^- (kujo_\w+) \(/)?.[1]).sort(),
    ['kujo_discover', 'kujo_doctor', 'kujo_execute', 'kujo_inspect', 'kujo_receipts', 'kujo_status']);
  await run(process.execPath, ['src/bootstrap/setup.mjs', 'unregister-cli'], { env, cwd: installed });
  const afterRemoval = await cursor('mcp', 'list');
  assert.doesNotMatch(afterRemoval, /kujo-local:/);
  const evidence = { platform: process.platform, architecture: process.arch, version,
    credential_free: true, installed_native_plugin_probe: native, explicit_cli_registration_probe: fallback,
    tool_inventory: tools, after_unregister: afterRemoval,
    verified_scope: 'CLI management commands in an isolated user profile' };
  const report = JSON.stringify(evidence, null, 2) + '\n';
  if (process.argv[3]) await writeFile(process.argv[3], report);
  else process.stdout.write(report);
} finally {
  await rm(dir, { recursive: true, force: true });
}
