import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { readRuntime } from '../src/host/platform.mjs';

const run = promisify(execFile);
const binary = process.argv[2];
if (!binary || !isAbsolute(binary)) throw new Error('Pass an absolute path to an official Grok Build TUI binary.');
const plugin = fileURLToPath(new URL('../', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'kujo-grokbuild-host-'));
const profile = join(dir, 'profile');
const workspace = join(dir, 'workspace');
const runtime = await readRuntime();
const toolNames = ['kujo_discover', 'kujo_doctor', 'kujo_execute', 'kujo_inspect', 'kujo_receipts', 'kujo_status'];

try {
  await mkdir(profile, { mode: 0o700 });
  await mkdir(workspace);
  await run('/usr/bin/git', ['init', '-q', workspace]);
  const env = { HOME: profile, PATH: '/usr/bin:/bin', LANG: 'C' };
  const bootstrapEnv = { ...env, ...(process.env.KUJO_GROKBUILD_OFFLINE_ARTIFACTS
    ? { KUJO_GROKBUILD_OFFLINE_ARTIFACTS: process.env.KUJO_GROKBUILD_OFFLINE_ARTIFACTS } : {}) };
  if (runtime) {
    const bin = join(profile, '.local', 'bin');
    await mkdir(bin, { recursive: true });
    await symlink(runtime, join(bin, 'kujo'));
  }
  const grok = async (...args) => (await run(binary, args, { env, cwd: workspace, timeout: 20000 })).stdout.trim();
  const setup = (...args) => run(process.execPath, ['src/bootstrap/setup.mjs', ...args],
    { cwd: plugin, env: bootstrapEnv, timeout: 240000 });
  const version = await grok('--version');
  assert.match(version, /^grok \S+/);
  await setup('setup', '--workspace', workspace);
  await setup('register-workspace', '--workspace', workspace);

  const denied = await grok('mcp', 'doctor', 'kujo-workspace', '--json').catch(error => {
    if (typeof error.code !== 'number' || !error.stdout) throw error;
    return error.stdout;
  });
  const [untrusted] = JSON.parse(denied).servers;
  assert.equal(untrusted.healthy, false);
  assert.ok(untrusted.checks.some(check => check.label === 'folder untrusted' && check.passed === false));

  const inventory = await grok('--trust', 'mcp', 'list-tools', 'kujo-workspace');
  const [heading, ...rows] = inventory.split('\n');
  assert.equal(heading, 'Tools for kujo-workspace (6):');
  const tools = rows.map(row => row.match(/^- (kujo_\w+) \(/)?.[1]).sort();
  assert.deepEqual(tools, toolNames);
  const [healthy] = JSON.parse(await grok('mcp', 'doctor', 'kujo-workspace', '--json')).servers;
  const handshake = healthy.checks.find(check => check.label === 'handshake OK' && check.passed);
  assert.equal(healthy.healthy, true);
  assert.match(handshake?.detail, /^protocol \d{4}-\d{2}-\d{2}$/);
  await setup('unregister-workspace', '--workspace', workspace);
  await assert.rejects(grok('mcp', 'doctor', 'kujo-workspace', '--json'), error =>
    Number.isInteger(error.code) && /MCP server 'kujo-workspace' not found/.test(error.stderr));

  const evidence = { platform: process.platform, architecture: process.arch, version,
    credential_free: true, server: 'kujo-workspace', rejected_without_trust: true,
    healthy: true, handshake: handshake.detail, tools, absent_after_unregister: true };
  const report = JSON.stringify(evidence, null, 2) + '\n';
  if (process.argv[3]) await writeFile(process.argv[3], report);
  else process.stdout.write(report);
} finally {
  await rm(dir, { recursive: true, force: true });
}
