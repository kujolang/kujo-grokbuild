import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, cp, mkdtemp, mkdir, readFile, readdir, realpath, rename, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { setTimeout as wait } from 'node:timers/promises';
import test from 'node:test';
import { mcpClient } from './client.mjs';
import { worker } from '../src/host/gateway.mjs';
import { lock, readRuntime, safePath, sha, target } from '../src/host/platform.mjs';

const run = promisify(execFile);
const plugin = fileURLToPath(new URL('../', import.meta.url));
const patchbrief = 'kujo.patchbrief.changes.summarize';
const changebucket = 'kujo.changebucket.changes.measure';
const shipcheck = 'kujo.shipcheck.repository.scan';
const execute = (mcp, id, input = {}) => mcp.call('kujo_execute', { id, input });

async function git(repo, ...args) {
  return run('/usr/bin/git', ['-C', repo, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args]);
}

test('packaged local gateway and installer acceptance', { timeout: 240000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'kujo-grokbuild-fixture-'));
  const env = { ...process.env, KUJO_GROKBUILD_STATE: join(dir, 'state') };
  const pid = await mkdtemp(join(tmpdir(), 'kujo-grokbuild-install-home-'));
  const workspace = join(dir, 'repository');
  await mkdir(workspace);
  await git(workspace, 'init', '-q');
  await writeFile(join(workspace, 'pricing.txt'), 'price=20\n');
  await git(workspace, 'add', '.');
  await git(workspace, 'commit', '-qm', 'Initial fixture');
  await writeFile(join(workspace, 'pricing.txt'), 'price=25\n');
  const root = { uri: pathToFileURL(workspace).href };
  const cli = (...args) => run(process.execPath, ['src/bootstrap/setup.mjs', ...args], { cwd: plugin, env });
  const setup = (...args) => cli('setup', '--workspace', workspace, ...args);
  let mcp;
  t.after(async () => {
    if (mcp) await mcp.close();
    await rm(dir, { recursive: true, force: true });
    await rm(pid, { recursive: true, force: true });
  });
  let receiptFile, evidence = [];
  await t.test('dry plan does not write state and warm plan reuses verified artifacts', async () => {
    await assert.rejects(cli('plan', '--packwrite-endpoint', 'https://example.test/v1/chat/completions',
      '--packwrite-model', 'fixture'), /literal IPv4 loopback/);
    await assert.rejects(cli('plan', '--docker-binary', '/usr/bin/docker'), /absolute paths for both/);
    const cold = JSON.parse((await cli('plan', '--ship')).stdout);
    assert.equal(cold.artifacts.length >= 4, true);
    await assert.rejects(readdir(env.KUJO_GROKBUILD_STATE), { code: 'ENOENT' });
    await setup('--ship', '--profile', 'ship');
    const warm = JSON.parse((await cli('plan', '--ship')).stdout);
    assert.equal(warm.artifacts.length, 0);
    assert.equal(warm.pinned_runtime_reused, true);
    assert.equal(warm.download_bytes, 0);
    mcp = await mcpClient(plugin, env, [root]);
  });
  await t.test('only six tools and compact schemas are visible at startup', async () => {
    assert.equal(mcp.init.result.serverInfo.name, 'kujo-grokbuild');
    const { result } = await mcp.request('tools/list', {});
    assert.equal(result.tools.length, 6);
    assert.ok(Buffer.byteLength(JSON.stringify(result)) < 5000);
  });
  await t.test('a roots change invalidates pending requests and ignores stale replies', async () => {
    const requests = [];
    const changing = await mcpClient(plugin, env, (id, send) => {
      requests.push(id);
      if (requests.length === 1) {
        send({ method: 'notifications/roots/list_changed' });
        send({ id, result: { roots: [root] } });
      } else {
        send({ id: requests[0], result: { roots: [] } });
        send({ id, result: { roots: [root] } });
      }
    });
    try {
      assert.equal((await execute(changing, patchbrief)).code, 'workspace_roots_changed');
      assert.equal((await changing.call('kujo_status')).workspace, await realpath(workspace));
      assert.equal(requests.length, 2);
      assert.notEqual(...requests);
    } finally {
      await changing.close();
    }
  });
  await t.test('only a well-formed response can settle MCP roots negotiation', async () => {
    let requests = 0;
    const client = await mcpClient(plugin, env, (id, send) => {
      if (++requests === 1) {
        send({ id, method: 42, result: { roots: [] } });
        send({ id, result: { roots: [] }, error: { code: -32603, message: 'Mixed response' } });
        send({ id, result: { roots: [root] } });
      } else {
        send({ id, error: { code: -32603, message: 'Roots unavailable' } });
      }
    });
    try {
      assert.equal((await client.call('kujo_status')).workspace_state, 'operator_bound');
      assert.equal((await client.call('kujo_status')).workspace_state, 'host_roots_unavailable');
      assert.equal(requests, 2);
    } finally { await client.close(); }
  });
  await t.test('all factories and canonical workflow catalog are discoverable', async () => {
    assert.equal((await mcp.call('kujo_discover', { kind: 'factory' })).total, 5);
    const workflows = await mcp.call('kujo_discover', { kind: 'workflow' });
    assert.equal(workflows.total, 44);
    assert.ok((await mcp.call('kujo_inspect', { id: workflows.items[0].id })).capability.details.entry);
    const first = await mcp.call('kujo_discover', { kind: 'ability', limit: 1 });
    const second = await mcp.call('kujo_discover', { kind: 'ability', offset: first.next_offset, limit: 1 });
    assert.notEqual(first.items[0].id, second.items[0].id);
    assert.equal(first.total, 82);
    assert.equal(first.readiness_check, 'entry_presence');
  });
  await t.test('trusted status and canonical inspect reflect installed pack', async () => {
    const status = await mcp.call('kujo_status');
    assert.equal(status.workspace_bound, true);
    assert.equal(status.ready_local_abilities, 3);
    const inspection = await mcp.call('kujo_inspect', { id: patchbrief });
    assert.deepEqual(inspection.definition.input_schema, { type: 'object', properties: {}, additionalProperties: false });
    assert.match(inspection.definition_digest, /^[0-9a-f]{64}$/);
    assert.equal(inspection.availability.ready, true);
  });
  await t.test('real concurrent PatchBrief and ChangeBucket results have canonical evidence', async () => {
    const results = await Promise.all([execute(mcp, patchbrief), execute(mcp, changebucket)]);
    for (const result of results) {
      assert.equal(result.ok, true, JSON.stringify(result));
      assert.equal(result.evidence.product_summary.files_changed, 1);
      assert.equal(result.evidence.policy, 'allow');
      assert.match(result.evidence.receipt_id, /^receipt-[a-f\d]+$/);
    }
    evidence.push(...results.map(result => result.evidence));
    assert.notEqual(results[0].evidence.invocation_id, results[1].evidence.invocation_id);
  });
  await t.test('ShipCheck can execute successfully with a failed product gate', async () => {
    const result = await execute(mcp, shipcheck);
    assert.equal(result.ok, true);
    assert.equal(result.evidence.scan_gate, 'failed');
    assert.equal(result.evidence.product_summary.total_checks, 16);
    evidence.push(result.evidence);
  });
  await t.test('receipt pagination, retrieval, audit records and tamper rejection', async () => {
    const first = await mcp.call('kujo_receipts', { limit: 1 });
    assert.equal(first.items.length, 1);
    assert.ok(first.next_after);
    const second = await mcp.call('kujo_receipts', { after: first.next_after, limit: 1 });
    assert.equal(second.items.length, 1);
    assert.notEqual(first.items[0].evidence.receipt_id, second.items[0].evidence.receipt_id);
    const id = evidence[0].invocation_id;
    const lookup = await mcp.call('kujo_receipts', { invocation_id: id });
    assert.equal(lookup.evidence.sha256, evidence[0].sha256);
    const workspaces = join(env.KUJO_GROKBUILD_STATE, 'workspaces');
    const state = join(workspaces, (await readdir(workspaces))[0]);
    receiptFile = join(state, 'receipts', id + '.json');
    const raw = await readFile(receiptFile);
    const parsed = JSON.parse(raw);
    assert.equal(sha(parsed.receipt_bytes), evidence[0].sha256);
    assert.match(parsed.metadata.checkout_identity_digest, /^[a-f0-9]{64}$/);
    const exported = await cli('receipt', '--workspace', workspace, '--invocation-id', id);
    assert.equal(exported.stdout, parsed.receipt_bytes);
    assert.match(await readFile(join(state, 'audit', id + '-completed.json'), 'utf8'), /"phase":"completed"/);
    const altered = { ...parsed, receipt_bytes: parsed.receipt_bytes + ' ' };
    await writeFile(receiptFile, JSON.stringify(altered));
    assert.equal((await mcp.call('kujo_receipts', { invocation_id: id })).code, 'receipt_integrity');
    await assert.rejects(cli('receipt', '--workspace', workspace, '--invocation-id', id), /digest verification failed/);
    await writeFile(receiptFile, '{');
    assert.equal((await mcp.call('kujo_receipts', { invocation_id: id })).code, 'receipt_format');
    const legacy = JSON.parse(raw);
    delete legacy.metadata.checkout_identity_digest;
    legacy.envelope_sha256 = sha(legacy.sha256 + ':' + JSON.stringify(legacy.metadata));
    await writeFile(receiptFile, JSON.stringify(legacy));
    assert.equal((await mcp.call('kujo_receipts', { invocation_id: id })).code, 'receipt_checkout_mismatch');
    const legacyPage = await mcp.call('kujo_receipts', { limit: 25 });
    assert.equal(legacyPage.items.some(item => item.evidence?.invocation_id === id), false);
    assert.equal((await cli('receipt', '--workspace', workspace, '--invocation-id', id)).stdout, parsed.receipt_bytes);
    await writeFile(receiptFile, raw);
    assert.equal((await mcp.call('kujo_receipts', { invocation_id: '../config' })).code, 'invalid_receipt_id');
    await writeFile(join(state, 'receipts', '0-not-a-receipt.json'), '{}');
    const malformedPage = await mcp.call('kujo_receipts', { limit: 1 });
    assert.equal(malformedPage.items[0].code, 'invalid_receipt_id');
    const validPage = await mcp.call('kujo_receipts', { after: malformedPage.next_after, limit: 1 });
    assert.equal(validPage.items[0].ok, true);
    assert.equal((await mcp.call('kujo_receipts', { limit: 25 })).next_after, null);
  });
  await t.test('optional canonical MCP pack executes validated local reads and retains their receipts', async () => {
    const profile = 'kujo.mcp.repository.profile';
    const validate = 'kujo.mcp.manifest.validate';
    const manifest = join(workspace, 'mcp-manifest.json');
    const linkedManifest = join(workspace, 'linked-manifest.json');
    assert.equal((await execute(mcp, profile)).code, 'dependency_missing');
    assert.equal((await mcp.call('kujo_inspect', { id: profile })).availability.ready, false);
    await setup('--ship', '--mcp-core', '--profile', 'ship');
    const fixtures = join(env.KUJO_GROKBUILD_STATE, 'artifacts', lock.sources.mcp.sha256, 'tests', 'fixtures');
    const contract = JSON.parse(await readFile(join(fixtures, 'mcp-core-valid-manifest.json'), 'utf8'));
    await writeFile(manifest, JSON.stringify(contract));
    await symlink(manifest, linkedManifest);
    try {
      const status = await mcp.call('kujo_status');
      assert.equal(status.ready_local_abilities, 5);
      const inspection = await mcp.call('kujo_inspect', { id: validate });
      assert.equal(inspection.definition.id, validate, JSON.stringify(inspection));
      assert.equal(inspection.availability.ready, true);
      const profileResult = await execute(mcp, profile);
      const manifestResult = await execute(mcp, validate, { manifest: 'mcp-manifest.json' });
      for (const result of [profileResult, manifestResult]) {
        assert.equal(result.ok, true, JSON.stringify(result));
        const { invocation_id, sha256, policy } = result.evidence;
        assert.equal(policy, 'allow');
        const lookup = await mcp.call('kujo_receipts', { invocation_id });
        assert.equal(lookup.evidence.sha256, sha256);
        const exported = await cli('receipt', '--workspace', workspace, '--invocation-id', invocation_id);
        assert.equal(sha(exported.stdout), sha256);
      }
      assert.equal(profileResult.evidence.product_summary.files_scanned > 0, true);
      assert.equal(manifestResult.evidence.product_summary.passed, true);
      delete contract.tools;
      await writeFile(manifest, JSON.stringify(contract));
      const negativeVerdict = await execute(mcp, validate, { manifest: 'mcp-manifest.json' });
      assert.equal(negativeVerdict.ok, true);
      assert.equal(negativeVerdict.evidence.product_summary.passed, false);
      assert.equal((await execute(mcp, validate, { manifest: '../mcp-manifest.json' })).evidence.error_code, 'invalid_manifest_path');
      assert.equal((await execute(mcp, validate, { manifest: 'linked-manifest.json' })).evidence.error_code, 'manifest_read_rejected');
    } finally {
      await rm(linkedManifest);
      await rm(manifest);
      await setup('--ship', '--profile', 'ship');
    }
  });
  await t.test('Foreman local reads retain results and reject unsafe references', async () => {
    const head = (await git(workspace, 'rev-parse', 'HEAD')).stdout.trim();
    const manifest = join(workspace, 'package.json');
    await writeFile(manifest, '{}');
    await setup('--ship', '--profile', 'ship', '--foreman');
    try {
      const check = {
        schema: 'foreman.run/v1', run_id: 'fixture', verification_results: [],
        risk_findings: [], evidence: [],
      };
      const inputs = [
        ['kujo.foreman.change.analyze', { repository: '.', base_ref: head, head_ref: head }],
        ['kujo.foreman.verification.plan', { repository: '.' }],
        ['kujo.foreman.release.judge', { run: check }],
      ];
      const results = [];
      for (const [id, input] of inputs) {
        const result = await execute(mcp, id, input);
        assert.equal(result.ok, true, JSON.stringify(result));
        const lookup = await mcp.call('kujo_receipts', { invocation_id: result.evidence.invocation_id });
        assert.equal(lookup.evidence.sha256, result.evidence.sha256);
        results.push(result.evidence.product_summary);
      }
      assert.equal(results[1].check_count, 3);
      assert.equal(results[2].disposition, 'BLOCKED');
      const rejected = await execute(mcp, inputs[0][0], { repository: '.', base_ref: '--bad', head_ref: head });
      assert.equal(rejected.evidence.error_code, 'foreman_ref_required');
    } finally {
      await rm(manifest);
      await setup('--ship', '--profile', 'ship');
    }
  });
  await t.test('Full setup provisions and executes standalone Kujo tools in an empty integration environment', async () => {
    const version = 'kujo.runtime.version.inspect';
    const contents = 'print("fixture")\n';
    const source = join(workspace, 'standalone.kujo');
    const detached = join(dir, 'outside.kujo');
    const alias = join(workspace, 'standalone-alias.kujo');
    const required = JSON.parse((await cli('plan', '--profile', 'full')).stdout);
    assert.ok(required.artifacts.some(item => item.asset === 'concord.tar.gz'));
    assert.ok(required.artifacts.every(item => !/hermes|opencode/i.test(item.asset)));
    assert.equal((await execute(mcp, version)).code, 'dependency_missing');
    await setup('--profile', 'full');
    await writeFile(source, contents);
    await writeFile(detached, contents);
    await symlink(detached, alias);
    try {
      const inspected = await mcp.call('kujo_inspect', { id: version });
      assert.equal(inspected.availability.ready, true, JSON.stringify(inspected));
      const probes = [
        [version, {}],
        ['kujo.runtime.source.check', { file: 'standalone.kujo' }],
        ['kujo.ability.catalog.list', {}],
        ['kujo.concord.artifacts.scan', {}],
        ['kujo.opencode.source.format', { file: 'standalone.kujo' }],
      ];
      for (const [id, input] of probes) {
        const result = await execute(mcp, id, input);
        assert.equal(result.ok, true, JSON.stringify(result));
        const { invocation_id, sha256 } = result.evidence;
        const retrieved = await mcp.call('kujo_receipts', { invocation_id });
        assert.equal(retrieved.evidence.sha256, sha256);
        assert.equal(sha((await cli('receipt', '--workspace', workspace, '--invocation-id', invocation_id)).stdout), sha256);
      }
      assert.equal(await readFile(source, 'utf8'), contents);
      const denied = await execute(mcp, 'kujo.runtime.source.check', { file: 'standalone-alias.kujo' });
      assert.equal(denied.evidence.error_code, 'local_tool_path');
      const pending = await execute(mcp, 'kujo.runtime.source.run', { file: 'standalone.kujo' });
      assert.equal(pending.evidence.status, 'approval_required');
      assert.equal(pending.approval_request.request_id, pending.evidence.invocation_id);
      const browser = await execute(mcp, 'kujo.lens.page.check', { url: 'http://127.0.0.1:7700/healthz' });
      assert.equal(browser.code, 'lens_bridge_unqualified');
      assert.equal(browser.approval_request, undefined);
      const browserStatus = await mcp.call('kujo_inspect', { id: 'kujo.lens.page.check' });
      assert.equal(browserStatus.availability.ready, false);
      const format = { id: 'kujo.hermes.format.execute', input: { file: 'standalone.kujo' } };
      await writeFile(source, 'print( "operator" )\n');
      const write = await mcp.call('kujo_execute', format);
      assert.equal(write.evidence.status, 'approval_required', JSON.stringify(write));
      assert.equal(await readFile(source, 'utf8'), 'print( "operator" )\n');
      const key = write.approval_request.request_id;
      const requestFile = join(env.KUJO_GROKBUILD_STATE, 'workspaces', sha(await realpath(workspace)), 'approvals', key + '.json');
      assert.equal((await stat(requestFile)).mode & 0o077, 0);
      await assert.rejects(cli('approve', '--workspace', workspace, '--invocation-id', key), /requires an operator terminal/);
      const approveFixture = async (requestId = key) => JSON.parse((await run(process.execPath, ['--input-type=module', '-e', `
        import { readFile, realpath } from 'node:fs/promises';
        import { pathToFileURL } from 'node:url';
        import { createGateway } from './src/host/gateway.mjs';
        import { sha, workspacePaths } from './src/host/platform.mjs';
        const root = await realpath(process.argv[1]);
        const request_id = process.argv[2];
        const input = JSON.parse(process.argv[3]);
        const raw = await readFile(workspacePaths(root).state + '/approvals/' + request_id + '.json');
        const gateway = createGateway();
        console.log(JSON.stringify(await gateway('kujo_execute', input, [{ uri: pathToFileURL(root).href }],
          () => false, () => false, { request_id, digest: sha(raw) })));
      `, workspace, requestId, JSON.stringify(format)], { cwd: plugin, env })).stdout);
      const expiring = await mcp.call('kujo_execute', format);
      const expiredId = expiring.approval_request.request_id;
      const expiredPath = join(env.KUJO_GROKBUILD_STATE, 'workspaces', sha(await realpath(workspace)), 'approvals', expiredId + '.json');
      const expired = JSON.parse(await readFile(expiredPath, 'utf8'));
      expired.issued_at_ms -= 600000;
      expired.expires_at_ms -= 600000;
      await writeFile(expiredPath, JSON.stringify(expired));
      assert.equal((await approveFixture(expiredId)).code, 'operator_approval_changed');
      await writeFile(source, 'print( "changed" )\n');
      assert.equal((await approveFixture()).code, 'operator_approval_changed');
      await writeFile(source, 'print( "operator" )\n');
      const applied = await approveFixture();
      assert.equal(applied.ok, true, JSON.stringify(applied));
      assert.equal(applied.evidence.approval_id, key);
      assert.equal(await readFile(source, 'utf8'), 'print("operator")\n');
      await writeFile(source, 'print( "operator" )\n');
      const replay = await approveFixture();
      assert.equal(replay.ok, false);
      assert.equal(replay.evidence.error_code, 'ability_approval_replayed');
      assert.equal(await readFile(source, 'utf8'), 'print( "operator" )\n');
    } finally {
      await rm(alias);
      await rm(source);
      await setup('--ship', '--profile', 'ship');
    }
  });
  await t.test('canonical preflight rejection without a receipt preserves the invocation ID', async () => {
    const state = dirname(dirname(receiptFile));
    const config = JSON.parse(await readFile(join(state, 'config.json')));
    const binary = await readRuntime();
    const artifact = name => join(env.KUJO_GROKBUILD_STATE, 'artifacts', lock.sources[name].sha256);
    const invocation_id = `${Date.now()}-${randomUUID()}`;
    const audit = join(state, 'audit', invocation_id + '-preflight.json');
    await writeFile(audit, 'Existing preflight record.', { flag: 'wx' });
    const result = await worker(binary, 'review.kujo', {
      tool: 'kujo_execute', input: { id: patchbrief, input: {} }, plugin,
      invocation_id, session_id: randomUUID(), config: { ...config, state },
      pack: { repository: config.repository, kujo: binary, git: '/usr/bin/git', path: safePath,
        home: join(state, 'home'), patchbrief: artifact('patchbrief'), changebucket: artifact('changebucket'),
        revisions: { 'patchbrief.kujo': lock.sources.patchbrief.revision, 'changebucket.kujo': lock.sources.changebucket.revision } },
    }, { moduleRoot: artifact('ability'), write: true, processAccess: true });
    assert.equal(result.code, 'ability_audit_failed');
    assert.equal(result.invocation_id, invocation_id);
    assert.equal(await readFile(audit, 'utf8'), 'Existing preflight record.');
    await assert.rejects(readFile(join(state, 'receipts', invocation_id + '.json')), { code: 'ENOENT' });
  });
  await t.test('invalid worker output retains the invocation ID for recovery', async () => {
    const binary = join(dir, 'worker-output-fixture');
    const invocation_id = `${Date.now()}-${randomUUID()}`;
    for (const output of ['null', '[]', '{}', '{"ok":"true"}']) {
      await writeFile(binary, `#!/bin/sh\nprintf '%s' '${output}'\n`, { mode: 0o700 });
      const result = await worker(binary, 'review.kujo', { invocation_id });
      assert.equal(result.ok, false);
      assert.equal(result.code, 'worker_invalid_result');
      assert.equal(result.invocation_id, invocation_id);
    }
  });
  await t.test('scope, effect and approval injection attempts fail closed', async () => {
    assert.equal((await mcp.call('kujo_execute', { id: patchbrief, input: {}, approved: true })).code, -32602);
    const injected = await execute(mcp, patchbrief, { path: '/etc', approval: true });
    assert.equal(injected.ok, false, JSON.stringify(injected));
    assert.equal(injected.evidence.status, 'rejected');
    assert.equal((await execute(mcp, 'kujo.eval.suite.run')).code, 'dependency_missing');
    const multiroot = await mcpClient(plugin, env, [root, { uri: 'file:///etc' }]);
    try {
      assert.equal((await multiroot.call('kujo_status')).workspace_state, 'single_local_root_required');
      assert.equal((await execute(multiroot, patchbrief)).code, 'workspace_unbound');
    } finally { await multiroot.close(); }
    const noRoots = await mcpClient(plugin, env, [], false);
    try { assert.equal((await execute(noRoots, patchbrief)).code, 'workspace_unbound'); }
    finally { await noRoots.close(); }
  });
  await t.test('setup and dispatch require Git to resolve the bound checkout root', async () => {
    const invalid = join(dir, 'not-a-repository');
    await mkdir(join(invalid, '.git'), { recursive: true });
    await assert.rejects(cli('setup', '--workspace', invalid), /Git must resolve/);
    const other = join(dir, 'unbound-working-tree');
    await mkdir(other);
    await git(workspace, 'config', 'core.worktree', other);
    try {
      assert.equal((await execute(mcp, patchbrief)).code, 'repository_root_mismatch');
    } finally {
      await git(workspace, 'config', '--unset', 'core.worktree');
    }
    assert.equal((await execute(mcp, patchbrief)).ok, true);
  });
  await t.test('canonical git filter guards preserve failure evidence', async () => {
    const canary = join(workspace, 'executed.marker');
    await git(workspace, 'config', 'filter.fixture.clean', 'touch ' + canary);
    try {
      const result = await execute(mcp, patchbrief);
      assert.equal(result.ok, false);
      assert.equal(result.evidence.error_code, 'repository_executable_configuration');
      await assert.rejects(readFile(canary), { code: 'ENOENT' });
      evidence.push(result.evidence);
    } finally { await git(workspace, 'config', '--unset', 'filter.fixture.clean'); }
  });
  await t.test('cancellation suppresses the response and the MCP session stays usable', async () => {
    const operation = mcp.begin('tools/call', { name: 'kujo_discover', arguments: { query: 'patchbrief' } });
    mcp.send({ method: 'notifications/cancelled', params: { requestId: operation.id } });
    const early = await Promise.race([operation.reply.then(() => 'reply'), wait(250, 'cancelled')]);
    assert.equal(early, 'cancelled');
    operation.forget();
    assert.deepEqual((await mcp.request('ping', {})).result, {});
  });
  await t.test('an overlapping RPC ID cannot be used for another request', async () => {
    const requested = mcp.begin('tools/call', { name: 'kujo_discover', arguments: { query: 'patchbrief' } });
    mcp.send({ id: requested.id, method: 'ping', params: {} });
    assert.equal(JSON.parse((await requested.reply).result.content[0].text).total > 0, true);
    assert.ok(mcp.unsolicited.some(frame => frame.error?.message === 'Request id already in use'));
  });
  await t.test('overlong frame drains through newline and parsing recovers', async () => {
    mcp.server.stdin.write(' '.repeat(70000) + JSON.stringify({ jsonrpc: '2.0', id: 'suffix', method: 'ping' }) + '\n');
    const healthy = await mcp.request('ping', {});
    assert.deepEqual(healthy.result, {});
    assert.equal(mcp.unsolicited.filter(frame => frame.id === 'suffix').length, 0);
    assert.ok(mcp.unsolicited.some(frame => frame.error?.code === -32600));
  });
  await t.test('operator profiles and disable isolate state and preserve receipts', async () => {
    await setup('--profile', 'custom', '--mode', 'governed', '--ability', changebucket);
    assert.equal((await execute(mcp, patchbrief)).code, 'profile_disabled');
    assert.equal((await mcp.call('kujo_inspect', { id: patchbrief })).availability.ready, false);
    assert.equal((await mcp.call('kujo_status')).completion_gate, 'unavailable');
    const demo = JSON.parse((await cli('demo', '--workspace', workspace)).stdout);
    assert.deepEqual(demo.status.ready_ability_ids, [changebucket]);
    assert.equal(demo.result.evidence.ability_id, changebucket);
    await setup('--profile', 'custom');
    await assert.rejects(cli('demo', '--workspace', workspace), error =>
      error.code === 1 && JSON.parse(error.stdout).result.code === 'demo_ability_unavailable');
    assert.equal(JSON.parse((await cli('disable-workspace', '--workspace', workspace)).stdout).changed, true);
    const configDir = dirname(dirname(receiptFile));
    const beforeRepeat = (await readdir(configDir)).sort();
    assert.equal(JSON.parse((await cli('disable-workspace', '--workspace', workspace)).stdout).changed, false);
    assert.deepEqual((await readdir(configDir)).sort(), beforeRepeat);
    assert.equal((await execute(mcp, changebucket)).code, 'workspace_unbound');
    assert.ok((await readFile(receiptFile)).length > 0);
    const historical = await cli('receipt', '--workspace', workspace, '--invocation-id', evidence[0].invocation_id);
    assert.equal(sha(historical.stdout), evidence[0].sha256);
    await setup('--profile', 'ship', '--ship');
    assert.equal((await mcp.call('kujo_receipts', { invocation_id: evidence[0].invocation_id })).ok, true);
  });
  await t.test('the operator can export evidence and revoke a removed checkout binding', async () => {
    const moved = join(dir, 'moved-repository');
    const id = evidence[0].invocation_id;
    const canonical = await realpath(workspace);
    await rename(workspace, moved);
    try {
      const historical = await cli('receipt', '--workspace', workspace, '--invocation-id', id);
      assert.equal(sha(historical.stdout), evidence[0].sha256);
      await symlink(moved, workspace);
      const disable = repo => cli('disable-workspace', '--workspace', repo);
      assert.equal(JSON.parse((await disable(canonical)).stdout).changed, true);
      assert.equal(JSON.parse((await disable(canonical)).stdout).changed, false);
      assert.equal(JSON.parse((await disable(join(dir, 'never-configured'))).stdout).changed, false);
    } finally {
      await rm(workspace, { force: true });
      await rename(moved, workspace);
    }
    assert.equal((await execute(mcp, patchbrief)).code, 'workspace_unbound');
    await setup('--profile', 'ship', '--ship');
  });
  await t.test('symlinked workspace state is rejected', async () => {
    const folder = dirname(dirname(receiptFile));
    await rename(folder, folder + '.old');
    await symlink(folder + '.old', folder);
    try { assert.equal((await execute(mcp, patchbrief)).code, 'workspace_unbound'); }
    finally { await rm(folder); await rename(folder + '.old', folder); }
  });
  await t.test('legacy bindings and replaced Git directories require explicit confirmation', async () => {
    const file = join(dirname(dirname(receiptFile)), 'config.json');
    const valid = await readFile(file, 'utf8');
    const legacy = JSON.parse(valid);
    legacy.schema = 'kujo.grokbuild.workspace/v1';
    delete legacy.workspace_identity;
    await writeFile(file, JSON.stringify(legacy));
    assert.equal((await mcp.call('kujo_status')).workspace_state, 'workspace_rebind_required');
    await setup('--profile', 'ship', '--ship');
    const metadata = join(workspace, '.git');
    const original = join(dir, 'git-original');
    await rename(metadata, original);
    await git(workspace, 'init', '-q');
    try {
      assert.equal((await mcp.call('kujo_status')).workspace_state, 'workspace_rebind_required');
      assert.equal((await execute(mcp, patchbrief)).code, 'workspace_rebind_required');
    } finally {
      await rename(metadata, join(dir, 'git-replacement'));
      await rename(original, metadata);
    }
    assert.equal((await mcp.call('kujo_status')).workspace_state, 'operator_bound');
  });
  await t.test('MCP evidence stays scoped to the bound checkout after reusing a path', async () => {
    const metadata = join(workspace, '.git');
    const original = join(dir, 'receipt-original-git');
    const id = evidence[0].invocation_id;
    await rename(metadata, original);
    await git(workspace, 'init', '-q');
    try {
      await setup('--profile', 'ship', '--ship');
      const lookup = await mcp.call('kujo_receipts', { invocation_id: id });
      assert.equal(lookup.code, 'receipt_checkout_mismatch');
      const page = await mcp.call('kujo_receipts', { limit: 25 });
      assert.equal(page.items.some(item => item.evidence?.invocation_id === id), false);
      assert.equal(page.items.some(item => item.code === 'receipt_checkout_mismatch'), false);
      const exported = await cli('receipt', '--workspace', workspace, '--invocation-id', id);
      assert.equal(sha(exported.stdout), evidence[0].sha256);
    } finally {
      await rename(metadata, join(dir, 'receipt-replacement-git'));
      await rename(original, metadata);
      await setup('--profile', 'ship', '--ship');
    }
    assert.equal((await mcp.call('kujo_receipts', { invocation_id: id })).ok, true);
  });
  await t.test('native install, independent specialists and safe CLI config round trip', async () => {
    const isolated = { ...env, HOME: pid };
    const command = (...args) => run(process.execPath, ['src/bootstrap/setup.mjs', ...args], { cwd: plugin, env: isolated });
    await mkdir(join(pid, '.cursor', 'plugins', 'local'), { recursive: true, mode: 0o755 });
    await assert.rejects(command('update-plugin'), /missing from local plugins/);
    await command('install-plugin');
    await command('install-specialists', '--agent', 'code-reviewer');
    await assert.rejects(command('install-plugin'), /already exists/);
    const hostConfig = join(pid, '.cursor');
    const pluginDir = join(hostConfig, 'plugins', 'local', 'kujo-grokbuild');
    const manifestPath = join(pluginDir, '.cursor-plugin', 'plugin.json');
    const originalManifest = await readFile(manifestPath, 'utf8');
    await writeFile(manifestPath, JSON.stringify({ name: 'other-plugin' }));
    await assert.rejects(command('update-plugin'), /independently managed/);
    assert.equal(JSON.parse(await readFile(manifestPath)).name, 'other-plugin');
    await writeFile(manifestPath, originalManifest);
    await writeFile(join(pluginDir, 'old-marker'), 'Prior installed files.');
    const result = JSON.parse((await command('update-plugin')).stdout);
    assert.equal(result.installed, pluginDir);
    assert.equal(await readFile(join(result.previous, 'old-marker'), 'utf8'), 'Prior installed files.');
    await assert.rejects(readFile(join(pluginDir, 'old-marker')), { code: 'ENOENT' });
    const lockPath = join(hostConfig, 'plugins', '.kujo-grokbuild-update-lock');
    await mkdir(lockPath);
    try { await assert.rejects(command('update-plugin'), /installation is locked/); }
    finally { await rm(lockPath, { recursive: true }); }
    const server = join(hostConfig, 'mcp.json');
    const unrelated = { mcpServers: { other: { command: '/usr/bin/true' } }, custom: ['keep'] };
    await writeFile(server, JSON.stringify(unrelated), { mode: 0o600 });
    assert.equal(JSON.parse((await command('register-cli')).stdout).changed, true);
    const config = JSON.parse(await readFile(server));
    const entry = config.mcpServers['kujo-local'];
    config.mcpServers['kujo-local'] = { cwd: entry.cwd, args: entry.args, command: entry.command, type: entry.type };
    await writeFile(server, JSON.stringify(config));
    assert.equal(JSON.parse((await command('register-cli')).stdout).changed, false);
    config.mcpServers['kujo-local'].command = join(pid, 'old-node-version', 'node');
    await writeFile(server, JSON.stringify(config));
    assert.equal(JSON.parse((await command('register-cli')).stdout).changed, true);
    assert.equal(JSON.parse(await readFile(server)).mcpServers['kujo-local'].command, process.execPath);
    assert.equal(JSON.parse((await command('unregister-cli')).stdout).changed, true);
    assert.deepEqual(JSON.parse(await readFile(server)), unrelated);
    assert.match(await readFile(join(hostConfig, 'plugins', 'local', 'kujo-specialists', 'agents', 'code-reviewer.md'), 'utf8'), /readonly: true/);
  });
  await t.test('CLI registration preserves invalid or oversized configurations and compacts when safe', async () => {
    const isolated = { ...env, HOME: pid };
    const command = name => run(process.execPath, ['src/bootstrap/setup.mjs', name], { cwd: plugin, env: isolated });
    const file = join(pid, '.cursor', 'mcp.json');
    const original = await readFile(file);
    try {
      const malformed = Buffer.concat([Buffer.from('{"unrelated":"'), Buffer.from([0xff]), Buffer.from('"}')]);
      await writeFile(file, malformed);
      await assert.rejects(command('register-cli'), /valid UTF-8 JSON/);
      assert.deepEqual(await readFile(file), malformed);

      const limit = 1048576;
      const tooLargeAfterMerge = JSON.stringify({ keep: 'x'.repeat(limit - 16) });
      await writeFile(file, tooLargeAfterMerge);
      await assert.rejects(command('register-cli'), /exceeds 1 MiB/);
      assert.equal(await readFile(file, 'utf8'), tooLargeAfterMerge);

      const config = { keep: '', values: Array(3000).fill('') };
      config.keep = 'x'.repeat(limit - 2048 - Buffer.byteLength(JSON.stringify(config)));
      assert.ok(Buffer.byteLength(JSON.stringify(config, null, 2)) > limit);
      await writeFile(file, JSON.stringify(config));
      await command('register-cli');
      const updated = await readFile(file);
      assert.ok(updated.length <= limit);
      assert.ok(JSON.parse(updated).mcpServers['kujo-local']);
      await command('unregister-cli');
      assert.deepEqual(JSON.parse(await readFile(file)), { ...config, mcpServers: {} });
    } finally {
      await writeFile(file, original);
    }
  });
  await t.test('optional lifecycle observer records bounded metadata, with passive mode silent', async () => {
    const workspaces = join(env.KUJO_GROKBUILD_STATE, 'workspaces');
    const observations = join(workspaces, (await readdir(workspaces))[0], 'observations');
    const send = async (event, session = 'critical-session-identifier') => {
      const child = spawn(process.execPath, ['src/host/observe.mjs'], { cwd: plugin, env, stdio: ['pipe', 'pipe', 'inherit'] });
      let output = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', chunk => { output += chunk; });
      child.stdin.end(JSON.stringify({ hook_event_name: event, session_id: session,
        workspace_roots: [workspace], error_message: 'sensitive tool output', duration_ms: 32, reason: 'completed' }));
      assert.equal((await once(child, 'close'))[0], 0);
      assert.deepEqual(JSON.parse(output), {});
    };
    await send('sessionStart');
    assert.deepEqual(await readdir(observations), []);
    await setup('--mode', 'assisted', '--observe', '--profile', 'ship', '--ship');
    await send('sessionStart');
    await send('sessionStart');
    await send('sessionEnd');
    const events = await readdir(observations);
    assert.equal(events.length, 2);
    const last = await readFile(join(observations, events.find(name => name.endsWith('session_finished.json'))), 'utf8');
    assert.equal(JSON.parse(last).duration_ms, 32);
    assert.doesNotMatch(last, /sensitive tool output|critical-session-identifier/);

    // Leave a single slot and exercise the real check-and-publish path from several hook processes.
    for (let index = events.length; index < 9999; index += 128) {
      const count = Math.min(128, 9999 - index);
      await Promise.all(Array.from({ length: count }, (_, item) => writeFile(join(observations, `fixture-${index + item}.json`), '')));
    }
    await Promise.all(Array.from({ length: 4 }, (_, index) => send('sessionStart', `parallel-${index}`)));
    assert.equal((await readdir(observations)).length, 10000);
    await send('sessionEnd', 'at-capacity');
    assert.equal((await readdir(observations)).length, 10000);
  });
  await t.test('a running gateway rejects a replaced runtime executable', async () => {
    const binary = await readRuntime();
    assert.ok(binary, 'Install a pinned runtime before running the test');
    const home = join(dir, 'runtime-home');
    const bin = join(home, '.local', 'bin');
    await mkdir(bin, { recursive: true });
    const copy = join(bin, 'kujo');
    const shellLiteral = value => "'" + value.replaceAll("'", "'\\''") + "'";
    const forwarder = '#!/bin/sh\nexec ' + shellLiteral(binary) + ' "$@"\n';
    await writeFile(copy, forwarder, { mode: 0o700 });
    const fixture = join(dir, 'runtime-plugin');
    await mkdir(fixture);
    for (const name of ['src', 'manifests']) await cp(join(plugin, name), join(fixture, name), { recursive: true });
    const fixturePins = { ...lock, runtimes: { [target]: {
      ...lock.runtimes[target], binary_sha256: sha(forwarder), binary_bytes: Buffer.byteLength(forwarder),
    } } };
    await writeFile(join(fixture, 'manifests', 'dependencies.json'), JSON.stringify(fixturePins));
    const isolated = { ...env, HOME: home, KUJO_GROKBUILD_STATE: join(dir, 'isolated-runtime-state') };
    const client = await mcpClient(fixture, isolated);
    try {
      assert.equal((await client.call('kujo_doctor')).ok, true);
      const marker = join(dir, 'changed-runtime-executed');
      await writeFile(copy, '#!/bin/sh\n/usr/bin/touch ' + shellLiteral(marker) + '\nprintf "{}\\n"\n');
      await chmod(copy, 0o700);
      const status = await client.call('kujo_doctor');
      assert.equal(status.code, 'runtime_missing');
      await assert.rejects(readFile(marker), { code: 'ENOENT' });
    } finally {
      await client.close();
    }
  });
  await t.test('modified source files fail integrity checks at execution and setup', async () => {
    const installed = join(env.KUJO_GROKBUILD_STATE, 'artifacts', lock.sources.ability.sha256);
    const source = join(installed, 'src', 'runtime.kujo');
    const initial = await readFile(source);
    await writeFile(source, Buffer.concat([initial, Buffer.from('\n# local fixture edit\n')]));
    try {
      const doctor = await mcp.call('kujo_doctor');
      assert.equal(doctor.source_states.ability, 'modified');
      assert.equal(doctor.ready_local_abilities, 0);
      const inspection = await mcp.call('kujo_inspect', { id: patchbrief });
      assert.equal(inspection.availability.ready, false);
      const result = await execute(mcp, patchbrief);
      assert.equal(result.code, 'source_integrity');
      assert.deepEqual(result.products, ['ability']);
      await assert.rejects(cli('plan'), /Cached ability source failed integrity checks/);
    } finally {
      await writeFile(source, initial);
    }
    assert.equal((await mcp.call('kujo_doctor')).source_states.ability, 'present');
  });
  await t.test('MCP EOF cancels pending roots admission without a late tool response', async () => {
    const child = spawn(process.execPath, ['src/host/mcp.mjs'], { cwd: plugin, env, stdio: ['pipe', 'pipe', 'inherit'] });
    const log = createInterface({ input: child.stdout });
    const closed = once(child, 'close');
    const lines = [];
    log.on('line', line => {
      const frame = JSON.parse(line);
      lines.push(frame);
      if (frame.method === 'roots/list') child.stdin.end();
    });
    for (const request of [
      { id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: { roots: {} } } },
      { id: 2, method: 'tools/call', params: { name: 'kujo_status' } },
    ]) child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...request }) + '\n');
    assert.equal((await closed)[0], 0);
    assert.ok(lines.some(frame => frame.method === 'roots/list'));
    assert.equal(lines.some(frame => frame.id === 2), false);
  });
  await t.test('workspace registration pins operator-approved scope and preserves other MCP entries', async () => {
    const project = join(dir, 'registered-project');
    const hostConfig = join(project, '.cursor');
    const file = join(hostConfig, 'mcp.json');
    await mkdir(hostConfig, { recursive: true, mode: 0o700 });
    await git(project, 'init', '-q');
    await writeFile(join(project, 'pricing.txt'), 'price=20\n');
    await git(project, 'add', 'pricing.txt');
    await git(project, 'commit', '-qm', 'Initial project fixture');
    await writeFile(join(project, 'pricing.txt'), 'price=25\n');
    const register = () => cli('register-workspace', '--workspace', project);
    const unregister = () => cli('unregister-workspace', '--workspace', project);
    await assert.rejects(register());
    await cli('setup', '--workspace', project);
    const unrelated = { mcpServers: { other: { command: '/usr/bin/true' } } };
    await writeFile(file, JSON.stringify(unrelated), { mode: 0o600 });
    assert.equal(JSON.parse((await register()).stdout).changed, true);
    assert.equal(JSON.parse((await register()).stdout).changed, false);
    const launch = JSON.parse(await readFile(file)).mcpServers['kujo-workspace'];
    const client = await mcpClient(plugin, env, [{ uri: 'file:///not-the-project' }], true, launch);
    try {
      const status = await client.call('kujo_status');
      assert.equal(status.root_source, 'project_registration');
      assert.equal(status.workspace_state, 'operator_bound');
      assert.equal(status.workspace, await realpath(project));
      assert.equal((await execute(client, patchbrief, { workspace })).evidence.status, 'rejected');
      const result = await execute(client, patchbrief);
      assert.equal(result.ok, true);
      const receipt = await client.call('kujo_receipts', { invocation_id: result.evidence.invocation_id });
      assert.equal(receipt.evidence.sha256, result.evidence.sha256);
      await cli('disable-workspace', '--workspace', project);
      assert.equal((await execute(client, patchbrief)).code, 'workspace_unbound');
      assert.equal((await client.call('kujo_receipts', { invocation_id: result.evidence.invocation_id })).code, 'workspace_unbound');
    } finally {
      await client.close();
      assert.equal(JSON.parse((await unregister()).stdout).changed, true);
    }
    assert.deepEqual(JSON.parse(await readFile(file)), unrelated);
  });
  await t.test('a disconnected MCP output consumer shuts down the session cleanly', { timeout: 8000 }, async () => {
    const child = spawn(process.execPath, ['src/host/mcp.mjs'], {
      cwd: plugin, env, stdio: ['pipe', 'pipe', 'pipe'], timeout: 6000,
    });
    const closed = once(child, 'close');
    let stderr = '';
    child.stderr.setEncoding('utf8').on('data', data => { stderr += data; });
    try {
      child.stdout.destroy();
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize',
        params: { protocolVersion: '2025-11-25', capabilities: {} } }) + '\n');
      assert.deepEqual(await closed, [0, null], stderr);
    } finally {
      if (child.exitCode === null && child.signalCode === null) child.kill();
    }
  });
  await t.test('workspace revalidation rejects revoked and changed operator bindings', async () => {
    const { stdout } = await run(process.execPath, ['--input-type=module', '-e', `
      import { trustedGitDirectory, workspaceConfig, workspaceUnchanged } from './src/host/platform.mjs';
      import { readFile, writeFile, rename } from 'node:fs/promises';
      import assert from 'node:assert/strict';
      const checkout = await trustedGitDirectory(process.argv[1]);
      const config = await workspaceConfig(checkout);
      assert.equal(await workspaceUnchanged(config), true);
      const file = await readFile(config.config, 'utf8');
      const updated = { ...JSON.parse(file), profile: 'essentials' };
      try {
        await writeFile(config.config, JSON.stringify(updated));
        assert.equal(await workspaceUnchanged(config), false);
        await rename(config.config, config.config + '.test-disabled');
        assert.equal(await workspaceUnchanged(config), false);
        await rename(config.config + '.test-disabled', config.config);
      } finally {
        await writeFile(config.config, file);
      }
      assert.equal(await workspaceUnchanged(config), true);
      console.log('binding revalidated');
    `, workspace], { cwd: plugin, env });
    assert.match(stdout, /binding revalidated/);
  });
  await t.test('corrupt offline artifact fails before a workspace binding is published', async () => {
    const corrupt = join(dir, 'bad-archives');
    const badState = join(dir, 'bad-state');
    await mkdir(corrupt);
    await writeFile(join(corrupt, 'ability.tar.gz'), 'broken artifact');
    await assert.rejects(run(process.execPath, ['src/bootstrap/setup.mjs', 'setup', '--workspace', workspace],
      { cwd: plugin, env: { ...env, KUJO_GROKBUILD_STATE: badState, KUJO_GROKBUILD_OFFLINE_ARTIFACTS: corrupt } }),
      /integrity check failed|Missing offline artifact|no such file/);
    await assert.rejects(readdir(join(badState, 'workspaces')), { code: 'ENOENT' });
  });
  if (process.env.KUJO_GROKBUILD_ACCEPTANCE_REPORT && evidence.length === 4) {
    await writeFile(process.env.KUJO_GROKBUILD_ACCEPTANCE_REPORT, JSON.stringify({ execution_surface: 'local MCP contract client',
      platform: process.platform, arch: process.arch, node: process.version, evidence }, null, 2) + '\n');
  }
});
