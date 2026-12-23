import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { access, copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { sha, verifiedFile } from '../src/host/platform.mjs';

const plugin = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFile(join(plugin, name), 'utf8');
const json = async path => JSON.parse(await read(path));

test('native plugin format, executable launcher and documented components', async () => {
  const manifest = await json('.cursor-plugin/plugin.json');
  assert.equal(manifest.version, (await json('package.json')).version);
  assert.equal(manifest.name, 'kujo-grokbuild');
  assert.equal(manifest.displayName, 'Kujo for Grok Build');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  await access(join(plugin, manifest.logo));
  const mcp = await json('mcp.json');
  const target = mcp.mcpServers.kujo.command.replace('${CURSOR_PLUGIN_ROOT}/', '');
  await access(join(plugin, target), 1);
  const commands = await readdir(join(plugin, 'commands'));
  assert.equal(commands.length, 17);
  for (const name of commands) assert.match(await read('commands/' + name), /^---\ndescription: .+\n---/);
  const agents = await readdir(join(plugin, 'specialists', 'agents'));
  assert.equal(agents.length, 10);
  for (const name of agents) {
    const body = await read('specialists/agents/' + name);
    assert.match(body, /^---\nname: [a-z-]+\ndescription: .+\nmodel: inherit\nreadonly: (true|false)\n---/);
    assert.match(body, /github\.com\/kujolang\/kujo-agents\/blob\/[a-f0-9]{40}\//);
  }
});
test('parity inventory covers every Hermes entry and preserves source schema variants', async () => {
  const parity = await json('manifests/parity.json');
  const catalog = await json('manifests/catalog.json');
  assert.equal(parity.hermes_reference, 51);
  assert.equal(parity.abilities.length, 82);
  assert.equal(parity.abilities.filter(item => item.hermes_baseline).length, 51);
  assert.equal(parity.abilities.filter(item => item.execution === 'repository_review').length, 3);
  const pins = await json('manifests/dependencies.json');
  const mcpCore = parity.abilities.filter(item => item.execution === 'mcp_core');
  assert.deepEqual(mcpCore.map(item => item.id), ['kujo.mcp.manifest.validate', 'kujo.mcp.repository.profile']);
  for (const item of mcpCore) {
    assert.equal(item.status, 'Supported and verified');
    assert.equal(item.source_variants[0].commit, pins.sources.mcp.revision);
    assert.equal(item.receipt_references.length, 1);
  }
  assert.equal(new Set(catalog.map(item => item.id)).size, catalog.length);
  const discovery = await json('manifests/discovery.json');
  const fields = ['id', 'title', 'kind', 'category', 'owner', 'execution', 'status', 'profiles'];
  assert.deepEqual(discovery, catalog.map(item => Object.fromEntries(fields.map(key => [key, item[key]]))));
  assert.ok((await read('manifests/discovery.json')).length < (await read('manifests/catalog.json')).length);
  for (const id of ['kujo.patchbrief.changes.summarize', 'kujo.changebucket.changes.measure', 'kujo.shipcheck.repository.scan']) {
    const row = parity.abilities.find(item => item.id === id);
    assert.equal(row.hermes_baseline, true);
    assert.ok(row.source_variants.length >= 3);
  }
  assert.equal(catalog.filter(item => item.kind === 'workflow').length, 44);
  assert.equal(catalog.filter(item => item.kind === 'factory').length, 5);
});
test('standalone commands use audited effects and pinned products', async () => {
  const bindings = await json('manifests/local-tools.json');
  const parity = await json('manifests/parity.json');
  const pins = await json('manifests/dependencies.json');
  for (const [id, binding] of Object.entries(bindings)) {
    const row = parity.abilities.find(item => item.id === id);
    assert.equal(row.execution, 'standalone', id);
    const effectful = row.source_variants[0].definition.effects.some(effect => effect.kind !== 'read');
    assert.equal(Boolean(binding.approval), effectful, id);
    if (binding.product) assert.ok(pins.sources[binding.product], id);
  }
  assert.equal(parity.abilities.filter(row => row.execution === 'standalone').length, Object.keys(bindings).length);
});
test('dependency manifest pins four runtime targets and committed source integrity', async () => {
  const lock = await json('manifests/dependencies.json');
  assert.equal(Object.keys(lock.runtimes).length, 4);
  for (const pin of Object.values(lock.runtimes)) {
    assert.match(pin.url, /^https:\/\/github\.com\/kujolang\/kujo\/releases\/download\/v1\.11\.0\//);
    assert.match(pin.sha256, /^[0-9a-f]{64}$/);
    assert.match(pin.binary_sha256, /^[0-9a-f]{64}$/);
  }
  for (const [name, pin] of Object.entries(lock.sources)) {
    const expectedSuffix = name === 'playwright-core' ? '/playwright-core-' + pin.revision + '.tgz' : pin.revision;
    assert.ok(pin.url.endsWith(expectedSuffix));
    assert.match(pin.sha256, /^[0-9a-f]{64}$/);
  }
});
test('static source checks succeed', async () => {
  for (const name of await readdir(join(plugin, 'src', 'kujo'))) {
    execFileSync('kujo', ['check', join(plugin, 'src', 'kujo', name)]);
  }
  for (const dir of ['host', 'bootstrap']) {
    for (const name of await readdir(join(plugin, 'src', dir))) {
      if (name.endsWith('.mjs')) execFileSync(process.execPath, ['--check', join(plugin, 'src', dir, name)]);
    }
  }
});

async function docsIn(directory) {
  const files = [];
  for (const entry of await readdir(join(plugin, directory), { withFileTypes: true })) {
    const relative = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await docsIn(relative));
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(relative);
  }
  return files;
}

test('local documentation links resolve', async () => {
  const pages = ['README.md', 'SECURITY.md', 'CONTRIBUTING.md', 'demos/README.md',
    ...await docsIn('docs')];
  for (const page of pages) {
    for (const match of (await read(page)).matchAll(/\]\(([^)]+)\)/g)) {
      const target = match[1].split('#')[0];
      if (!target || /^(https?:|mailto:)/.test(target)) continue;
      const parent = page.includes('/') ? page.slice(0, page.lastIndexOf('/')) : '';
      await access(join(plugin, parent, target));
    }
  }
});

test('production gate reports unsatisfied requirements and exits nonzero', async () => {
  const gate = await json('manifests/release-gates.json');
  const { abilities } = await json('manifests/parity.json');
  const abilityParity = {
    audited: abilities.length,
    supported: abilities.filter(row => row.execution !== 'inventory').length,
    verified: abilities.filter(row => row.status === 'Supported and verified').length,
  };
  const blocked = gate.gates.filter(row => row.status === 'blocked').map(row => row.id);
  const result = spawnSync('kujo', ['run', 'scripts/release_gate.kujo', '--untrusted', '--allow-fs-read'],
    { cwd: plugin, encoding: 'utf8' });
  assert.equal(result.status, blocked.length ? 1 : 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    ready: blocked.length === 0, gates_checked: gate.gates.length, blocked, ability_parity: abilityParity,
  });
});

test('release gate rejects an incomplete manifest even when every remaining entry passes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kujo-release-gate-'));
  try {
    await mkdir(join(dir, 'manifests'));
    await writeFile(join(dir, 'evidence.txt'), 'Test fixture evidence.\n');
    const manifest = await json('manifests/release-gates.json');
    manifest.gates = manifest.gates.filter(row => row.id !== 'native-desktop-execution')
      .map(row => ({ ...row, status: 'passed', evidence: 'evidence.txt' }));
    await writeFile(join(dir, 'manifests', 'release-gates.json'), JSON.stringify(manifest));
    const result = spawnSync('kujo', ['run', join(plugin, 'scripts', 'release_gate.kujo'),
      '--untrusted', '--allow-fs-read'], { cwd: dir, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Missing required release gate native-desktop-execution/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('release gate rejects stale canonical evidence and incomplete CLI evidence', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kujo-release-evidence-'));
  try {
    await mkdir(join(dir, 'manifests'));
    await writeFile(join(dir, 'evidence.txt'), 'Blocked gate rationale.');
    const manifest = await json('manifests/release-gates.json');
    manifest.gates = manifest.gates.map(row => ({ ...row, evidence: row.status === 'passed' ? row.id + '.json' : 'evidence.txt' }));
    const write = (path, value) => writeFile(join(dir, path), JSON.stringify(value));
    await write('manifests/release-gates.json', manifest);
    await write('manifests/dependencies.json', await json('manifests/dependencies.json'));
    const canonical = await json('demos/local-evidence.json');
    const cli = await json('demos/grok-cli-evidence.json');
    const stale = structuredClone(canonical);
    stale.evidence[0].metadata.dependency_revisions.ability = 'obsolete';
    await write('local-canonical-pack.json', stale);
    await write('grok-build-cli-registration.json', cli);
    const check = () => spawnSync('kujo', ['run', join(plugin, 'scripts', 'release_gate.kujo'),
      '--untrusted', '--allow-fs-read'], { cwd: dir, encoding: 'utf8' });
    assert.match(check().stderr, /Canonical evidence does not match dependency pins/);
    await write('local-canonical-pack.json', { evidence: [] });
    assert.match(check().stderr, /missing successful local executions/);
    await write('local-canonical-pack.json', canonical);
    await mkdir(join(dir, 'demos', 'receipts'), { recursive: true });
    const mcpReceipts = canonical.evidence.filter(row => row.ability_id.startsWith('kujo.mcp.'));
    for (const row of mcpReceipts) {
      const path = `demos/receipts/${row.receipt_id}.json`;
      await copyFile(join(plugin, path), join(dir, path));
    }
    const receiptPath = `demos/receipts/${mcpReceipts[0].receipt_id}.json`;
    await writeFile(join(dir, receiptPath), (await read(receiptPath)) + ' ');
    assert.match(check().stderr, /Exported MCP core receipt does not match/);
    await copyFile(join(plugin, receiptPath), join(dir, receiptPath));
    cli.tools[cli.tools.indexOf('kujo_status')] = 'unrelated_tool';
    await write('grok-build-cli-registration.json', cli);
    assert.match(check().stderr, /Missing Grok Build TUI tool status/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('packaging refuses a linked dist and an active build lock', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kujo-grokbuild-package-boundary-'));
  try {
    const fixture = join(dir, 'repo');
    const untouched = join(dir, 'untouched');
    await mkdir(fixture);
    await mkdir(untouched);
    for (const folder of ['scripts', '.cursor-plugin', 'manifests']) await mkdir(join(fixture, folder));
    for (const name of ['scripts/package.mjs', '.cursor-plugin/plugin.json', 'manifests/dependencies.json']) {
      await copyFile(join(plugin, name), join(fixture, name));
    }
    const git = (...args) => execFileSync('git', args, { cwd: fixture, stdio: 'ignore' });
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-qm', 'Fixture');
    const packageResult = () => spawnSync(process.execPath, ['scripts/package.mjs'], { cwd: fixture, encoding: 'utf8' });
    const dist = join(fixture, 'dist');
    await symlink(untouched, dist);
    const linked = packageResult();
    assert.notEqual(linked.status, 0);
    assert.match(linked.stderr, /dist must be a real directory/);
    assert.deepEqual(await readdir(untouched), []);
    await rm(dist);
    await mkdir(dist);
    await mkdir(join(dist, '.package-lock'));
    const busy = packageResult();
    assert.notEqual(busy.status, 0);
    assert.match(busy.stderr, /holds dist\/\.package-lock/);
    await writeFile(join(fixture, '.cursor-plugin', 'plugin.json'), JSON.stringify({ version: '../not-a-version' }));
    git('add', '.cursor-plugin/plugin.json');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', 'commit', '-qm', 'Invalid version fixture');
    const invalid = packageResult();
    assert.notEqual(invalid.status, 0);
    assert.match(invalid.stderr, /Invalid release version/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('pinned file verification requires exact regular bytes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kujo-grokbuild-verified-file-'));
  try {
    const file = join(dir, 'asset');
    const payload = Buffer.from('pinned fixture');
    await writeFile(file, payload);
    assert.ok(await verifiedFile(file, payload.length, sha(payload)));
    assert.equal(await verifiedFile(file, payload.length + 1, sha(payload)), null);
    assert.equal(await verifiedFile(file, payload.length, sha('different')), null);
    const linked = join(dir, 'linked');
    await symlink(file, linked);
    await assert.rejects(verifiedFile(linked, payload.length, sha(payload)), { code: 'ELOOP' });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('factory metadata matches each pinned release', async () => {
  const sources = await json('manifests/ecosystem.json');
  const factories = (await json('manifests/catalog.json')).filter(row => row.kind === 'factory');
  assert.equal(factories.length, 5);
  for (const factory of factories) {
    const source = sources.find(row => row.repository === factory.source.repository);
    assert.equal(factory.source.commit, source.commit, factory.id);
    assert.equal(factory.package_version, source.nearest_tag.replace(/^v/, ''), factory.id);
    assert.ok(factory.setup && factory.engines.node, factory.id);
  }
});

test('the developer release reports one version across plugins, MCP and telemetry', async () => {
  const { version } = await json('package.json');
  for (const prefix of ['', 'observer/', 'specialists/']) {
    assert.equal((await json(prefix + '.cursor-plugin/plugin.json')).version, version);
  }
  assert.ok((await read('src/host/mcp.mjs')).includes(`serverInfo: { name: 'kujo-grokbuild', version: '${version}' }`));
  const telemetry = await read('src/kujo/local_tools.kujo');
  assert.ok(telemetry.includes(`"name": "kujo-grokbuild", "version": "${version}"`));
  assert.ok(telemetry.includes(`"adapter_version": "${version}"`));
});
