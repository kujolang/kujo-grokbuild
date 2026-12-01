import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir, release, arch, cpus, platform } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import { mcpClient } from '../tests/client.mjs';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const dir = await mkdtemp(join(tmpdir(), 'kujo-grokbuild-bench-'));
const workspace = join(dir, 'repo');
const state = join(dir, 'state');
const home = join(dir, 'home');
const env = { ...process.env, HOME: home, KUJO_GROKBUILD_STATE: state };
const reuseRuntime = process.env.KUJO_GROKBUILD_BENCH_RUNTIME;
const clock = () => performance.now();
const precise = value => Math.round(value * 100) / 100;
const measure = async action => {
  const start = clock();
  return { result: await action(), ms: precise(clock() - start) };
};
const git = (...args) => run('/usr/bin/git', ['-C', workspace, '-c', 'user.name=Benchmark',
  '-c', 'user.email=benchmark@example.test', ...args], { env });
const setup = () => run(process.execPath, ['src/bootstrap/setup.mjs', 'setup', '--workspace', workspace, '--ship', '--profile', 'ship'], { env, cwd: root });
const footprint = async path => Number((await run('/usr/bin/du', ['-sk', path])).stdout.split(/\s+/)[0]) * 1024;
const sample = async pid => {
  const { stdout } = await run('/bin/ps', ['-o', 'time=', '-o', 'rss=', '-p', String(pid)]);
  const [cpu_time, rss_kib] = stdout.trim().split(/\s+/);
  return { cpu_time, rss_kib: Number(rss_kib) };
};
let mcp;
try {
  await mkdir(workspace);
  await mkdir(home);
  if (reuseRuntime) {
    if (!isAbsolute(reuseRuntime)) throw new Error('KUJO_GROKBUILD_BENCH_RUNTIME requires an absolute path.');
    const bin = join(home, '.local', 'bin');
    await mkdir(bin, { recursive: true });
    await symlink(reuseRuntime, join(bin, 'kujo'));
    const { stdout } = await run(process.execPath, ['src/bootstrap/setup.mjs', 'plan'], { env, cwd: root });
    if (!JSON.parse(stdout).pinned_runtime_reused) throw new Error('The selected benchmark runtime does not match the release pin.');
  }
  await git('init', '-q');
  await writeFile(join(workspace, 'pricing.txt'), 'price=20\n');
  await git('add', '.');
  await git('commit', '-qm', 'Initial fixture');
  await writeFile(join(workspace, 'pricing.txt'), 'price=25\n');
  const cold = await measure(setup);
  const warm = [];
  for (let i = 0; i < 5; i++) warm.push((await measure(setup)).ms);
  const roots = [{ uri: pathToFileURL(workspace).href }];
  const handshake = [];
  for (let i = 0; i < 8; i++) {
    const measurement = await measure(() => mcpClient(root, env, roots));
    handshake.push(measurement.ms);
    await measurement.result.close();
  }
  mcp = await mcpClient(root, env, roots);
  const toolList = (await mcp.request('tools/list', {})).result;
  const idleBefore = await sample(mcp.server.pid);
  await wait(3000);
  const idleAfter = await sample(mcp.server.pid);
  const discovery = [];
  const invoke = [];
  const canonical = [];
  const receipt = [];
  const patchbrief = 'kujo.patchbrief.changes.summarize';
  for (let i = 0; i < 8; i++) {
    const found = await measure(() => mcp.call('kujo_discover', { query: 'patchbrief' }));
    if (found.result.ok !== true) throw new Error(JSON.stringify(found.result));
    discovery.push(found.ms);
    const execution = await measure(() => mcp.call('kujo_execute', { id: patchbrief, input: {} }));
    if (execution.result.ok !== true) throw new Error(JSON.stringify(execution.result));
    invoke.push(execution.ms);
    canonical.push(execution.result.evidence.duration_ms);
    receipt.push((await measure(() => mcp.call('kujo_receipts', { invocation_id: execution.result.evidence.invocation_id }))).ms);
  }
  const operations = ['kujo.patchbrief.changes.summarize', 'kujo.changebucket.changes.measure', 'kujo.shipcheck.repository.scan'];
  const concurrent = await measure(() => Promise.all(operations.map(id => mcp.call('kujo_execute', { id, input: {} }))));
  if (!concurrent.result.every(value => value.ok)) throw new Error('Concurrent run did not complete');
  const fallback = mcp.begin('tools/call', { name: 'kujo_status', arguments: {} });
  const recovery = await measure(async () => {
    mcp.send({ method: 'notifications/cancelled', params: { requestId: fallback.id } });
    const response = await mcp.request('ping', {});
    if (!response.result) throw new Error('Ping failed after cancellation');
  });
  fallback.forget();
  const report = {
    environment: { platform: platform(), arch: arch(), release: release(), node: process.version, cpu: cpus()[0].model },
    sample_units: 'milliseconds unless named otherwise',
    installation: { source: process.env.KUJO_GROKBUILD_OFFLINE_ARTIFACTS ? 'preloaded archives' : 'pinned HTTPS',
      runtime_reused: Boolean(reuseRuntime),
      cold_ms: cold.ms, cold_bytes: JSON.parse(cold.result.stdout).download_bytes, warm_ms: warm, warm_download_bytes: 0,
      installed_allocated_bytes: await footprint(state) },
    startup_handshake_ms: handshake,
    idle: { interval_ms: 3000, before: idleBefore, after: idleAfter },
    tool_list_json_bytes: Buffer.byteLength(JSON.stringify(toolList)),
    discovery_ms: discovery, invocation_ms: invoke, canonical_runtime_reported_ms: canonical,
    receipt_lookup_ms: receipt, concurrent_three_ms: concurrent.ms, ping_after_cancel_ms: recovery.ms,
  };
  const output = JSON.stringify(report, null, 2) + '\n';
  if (process.argv[2]) await writeFile(process.argv[2], output);
  else process.stdout.write(output);
} finally {
  if (mcp) await mcp.close();
  await rm(dir, { recursive: true, force: true });
}
