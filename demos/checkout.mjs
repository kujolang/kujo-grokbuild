import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { mcpClient } from '../tests/client.mjs';

const run = promisify(execFile);
const plugin = fileURLToPath(new URL('../', import.meta.url));
const ecosystem = resolve(process.argv[2] || join(plugin, '..'));
const kujo = resolve(process.argv[3] || join(process.env.HOME, '.local/bin/kujo'));
const output = process.argv[4];
const catalog = JSON.parse(await readFile(join(plugin, 'manifests/ecosystem.json')));
const revisions = Object.fromEntries(catalog.map(row => [row.repository, row.commit]));
const dir = await mkdtemp(join(tmpdir(), 'kujo-checkout-fixture-'));
const repo = join(dir, 'checkout');
const state = join(dir, 'state');
const env = { PATH: `${dirname(kujo)}:/usr/local/bin:/usr/bin:/bin`, PYTHONDONTWRITEBYTECODE: '1',
  HOME: process.env.HOME, KUJO_GROKBUILD_STATE: state, KUJO_BIN: kujo,
  ...(process.env.KUJO_GROKBUILD_OFFLINE_ARTIFACTS ? { KUJO_GROKBUILD_OFFLINE_ARTIFACTS: process.env.KUJO_GROKBUILD_OFFLINE_ARTIFACTS } : {}) };
const git = (root, args) => run('/usr/bin/git', ['-C', root, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args], { env });
const textDigest = input => createHash('sha256').update(input).digest('hex');
let client;
try {
  await mkdir(repo);
  for (const component of ['scout', 'spec', 'eval']) {
    const directory = join(ecosystem, component);
    assert.equal((await git(directory, ['rev-parse', 'HEAD'])).stdout.trim(), revisions[component]);
    assert.equal((await git(directory, ['status', '--porcelain', '--untracked-files=no'])).stdout, '');
  }
  for (const name of ['checkout.py', 'test_checkout.py', 'eval.json', 'task.spec.yml']) {
    const pin = revisions['kujo-hermes'];
    const { stdout } = await git(join(ecosystem, 'kujo-hermes'), ['show', `${pin}:demo/checkout/fixture/${name}`]);
    await writeFile(join(repo, name), stdout);
  }
  await git(repo, ['init', '-q']);
  await git(repo, ['add', '.']);
  await git(repo, ['commit', '-qm', 'Hermes checkout fixture']);
  await run(process.execPath, ['src/bootstrap/setup.mjs', 'setup', '--workspace', repo, '--profile', 'ship', '--ship'], { cwd: plugin, env });
  client = await mcpClient(plugin, env, [{ uri: pathToFileURL(repo).href }]);
  const discovery = await client.call('kujo_discover', { query: 'eval', kind: 'ability' });
  const scan = await run(kujo, ['run', join(ecosystem, 'scout/scout.kujo'), '--isolated-imports', '--', repo,
    '--quick', '--output', join(dir, 'scout')], { cwd: repo, env });
  const scoutFolders = await readdir(join(dir, 'scout'));
  assert.ok(scoutFolders.length > 0, scan.stdout);
  const spec = await run(join(ecosystem, 'spec/scripts/spec'), ['validate', 'task.spec.yml', '--json'], { cwd: repo, env });
  const check = async stage => {
    const folder = join(repo, '.kujo', stage);
    let exit = 0;
    try {
      await run(kujo, ['run', join(ecosystem, 'eval/main.kujo'), '--isolated-imports', '--', 'run', 'eval.json',
        '--output-dir', folder, '--artifact-checksums', '--json'], { cwd: repo, env, timeout: 30000 });
    } catch (error) { if (typeof error.code !== 'number') throw error; exit = error.code; }
    const summary = JSON.parse(await readFile(join(folder, 'summary.json')));
    await run(kujo, ['run', join(ecosystem, 'eval/main.kujo'), '--isolated-imports', '--',
      'verify-manifest', '--output-dir', folder, '--json'], { cwd: repo, env });
    return { exit, passed: summary.passed, failed: summary.failed };
  };
  const unchanged = textDigest(await readFile(join(repo, 'test_checkout.py')));
  const before = await check('before');
  assert.equal(before.passed, 2);
  assert.equal(before.failed, 1);
  const source = join(repo, 'checkout.py');
  const buggy = await readFile(source, 'utf8');
  await writeFile(source, buggy.replace('if discounted >= 5000', 'if subtotal_cents >= 5000'));
  const after = await check('after');
  assert.equal(after.passed, 3);
  assert.equal(after.failed, 0);
  assert.equal(textDigest(await readFile(join(repo, 'test_checkout.py'))), unchanged);
  const evidence = [];
  for (const id of ['kujo.patchbrief.changes.summarize', 'kujo.shipcheck.repository.scan']) {
    const invoked = await client.call('kujo_execute', { id, input: {} });
    assert.equal(invoked.ok, true);
    const lookedUp = await client.call('kujo_receipts', { invocation_id: invoked.evidence.invocation_id });
    assert.equal(lookedUp.evidence.sha256, invoked.evidence.sha256);
    evidence.push(lookedUp.evidence);
  }
  const report = JSON.stringify({ driver: 'credential-free checkout fixture with a deterministic one-line repair',
    gateway_host: 'local MCP test client', revision: revisions['kujo-hermes'], discover_eval: discovery.items.map(x => x.id),
    scout: { completed: true, artifact_groups: scoutFolders.length },
    spec: { valid: JSON.parse(spec.stdout).valid }, unchanged_test_sha256: unchanged,
    eval: { before, after, artifact_manifests_verified: true }, evidence }, null, 2) + '\n';
  if (output) await writeFile(output, report);
  else process.stdout.write(report);
} finally {
  if (client) await client.close();
  await rm(dir, { recursive: true, force: true });
}
