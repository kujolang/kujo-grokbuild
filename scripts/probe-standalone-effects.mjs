import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir, mkdtemp, realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import { createServer } from 'node:http';
const plugin=fileURLToPath(new URL('../', import.meta.url));
import { mcpClient } from '../tests/client.mjs';
const [output, mode] = process.argv.slice(2);
const workcellImage = process.env.KUJO_GROKBUILD_PROBE_WORKCELL_IMAGE;
if (workcellImage && !/^[A-Za-z0-9][A-Za-z0-9_./:-]*@sha256:[0-9a-f]{64}$/.test(workcellImage)) {
  throw new Error('Use a digest-pinned Workcell probe image');
}
if (!output || (mode !== undefined && !['--remaining', '--dispatch', '--production-routes', '--terminal', '--parity'].includes(mode)) || process.argv.length > 4) {
  throw new Error('Usage: node scripts/probe-standalone-effects.mjs /absolute/proof.json [--remaining|--dispatch|--production-routes|--terminal|--parity]');
}
const staging = await mkdtemp(join(tmpdir(), 'kujo-grokbuild-effects-'));
const workspace = await realpath(await mkdir(join(staging, 'checkout'), { recursive: true }));
if (!process.env.KUJO_GROKBUILD_STATE) process.env.KUJO_GROKBUILD_STATE = join(staging, 'state');
const { createGateway } = await import('../src/host/gateway.mjs');
const { workspacePaths } = await import('../src/host/platform.mjs');
const roots = [{ uri: pathToFileURL(workspace).href }];
const state = workspacePaths(workspace).state;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

const gateway=createGateway();
const evidence=[];
const productEvidence = {};
const fixture=(p,content) => writeFile(join(workspace,p),content);
await mkdir(join(workspace,'docs'),{recursive:true});
await fixture('docs/notes.md','# Local fixtures\n\nKujo carbonate membership.\n');
await fixture('source.kujo','print( "isolated fixture" )\n');
await fixture('failure.log','ERROR: local synthetic assertion mismatch\n');
await fixture('example.spec.yml','name: Fixture\ngoal: Validate a local test.\n');
await fixture('decision.md','# Check\n\n## Scope\n\nWe verify isolated receipts.\n\n## Proposal\n\nAdopt this local check.\n');
await fixture('repair.txt','This has threee chairs.\n');
const git=(...args)=>execFileSync('/usr/bin/git',['-C',workspace,'-c','user.name=Fixture','-c','user.email=fixture@example.test',...args]);
if (mode !== undefined) {
  await mkdir(join(workspace, 'scout'));
  await fixture('scout/probe.kujo', 'print("Scout proof")\n');
  await fixture('redact.md', 'Contact Morgan Example at morgan@example.test for the synthetic beta plan.\n');
  await fixture('redact.yaml', 'schemaVersion: redact-policy/v1\nname: local-proof\nemails: placeholder\nai_assist: false\n');
  await fixture('eval.json', JSON.stringify({ name: 'local-file-proof', version: '1.0.0',
    tests: [{ name: 'fixture exists', check: 'file_exists', params: { path: 'docs/notes.md' } }] }));
  await fixture('howl.json', JSON.stringify({ project: { name: 'Local proof' }, cards: [{
    id: 'local-proof', title: 'Local proof', file: 'source.kujo', language: 'kujo', caption: 'Offline example'
  }] }));
  await fixture('kennel.toml', '[package]\nname = "standalone-proof"\nversion = "0.1.0"\n');
  await fixture('dispatch.json', JSON.stringify({ id: 'local-dispatch-proof', name: 'Local proof',
    input_schema: { type: 'dict' }, tools: [], steps: [{ id: 'proof', name: 'Proof', type: 'approval', approval_required: true,
      input_from: ['input'], output_key: 'proof', approval_gate: { reason: 'Offline verification' } }] }));
  await fixture('MEGA_PROMPT.md', '# Local pack\n\nKeep an offline project note and verify the output.\n');
  await mkdir(join(workspace, '.muzzle', 'workflows'), { recursive: true });
  await mkdir(join(workspace, '.muzzle', 'manifests'), { recursive: true });
  await fixture('.muzzle/workflows/proof.sh', '#!/bin/sh\nprintf "offline muzzle proof\\n"\n');
  await fixture('.muzzle/manifests/proof.json', JSON.stringify({ schema_version: 'muzzle.manifest/v1', name: 'proof',
    summary: 'Offline proof', runner: 'bash', script: 'workflows/proof.sh', args: [],
    quiet_by_default: true, safety: { require_git_repo: true, allow_dirty_tree: true, requires_network: false } }));
}
if (mode === '--production-routes') {
  const loop = (path) => 'objective: Local file proof\nmax_iterations: 1\neval_gates:\n  - id: file\n    command: test -f ' + path + '\n';
  await fixture('loop.yml', loop('docs/notes.md'));
  await fixture('loop-failure.yml', loop('docs/absent.md'));
  await fixture('loop-unsupported.yml', 'objective: Unsupported fixture\neval_gates:\n  - id: invalid\n    command: echo invalid\n');
  await fixture('workcell.json', JSON.stringify({
    version: 1, name: 'local-proof', runtime: { backend: 'docker',
      image: workcellImage ?? 'docker.io/library/alpine@sha256:' + '0'.repeat(64), build_context: '' },
    workspace: { strategy: 'git-worktree', mount_path: '/workspace', run_as: 'host' },
    command: ['test', '-f', 'docs/notes.md'], environment: { allow: [], set: {} }, secrets: [],
    resources: { cpus: 1, memory: '128m', pids: 32, timeout_ms: 5000 }, network: { mode: 'none' },
    filesystem: { read_only_root: true, tmpfs: ['/tmp'] }, artifacts: { export: [] },
    cleanup: { keep_failed: false }, trust_profile: 'contained-standard', receipt: { path: '.workcell/runs' },
  }));
}
git('init','-q');
git('add','.');
git('commit','-qm','verification fixture');
execFileSync(process.execPath, ['src/bootstrap/setup.mjs', 'setup', '--workspace', workspace, '--profile', 'full'], { cwd: plugin });
let modelFixture;
let modelRequests = 0;
if (mode === '--production-routes') {
  const { artifactDirectory, lock } = await import('../src/host/platform.mjs');
  const fixturePath = join(artifactDirectory(lock.sources.packwrite), 'tests', 'fixture.kujo');
  const content = execFileSync('kujo', ['run', fixturePath], { encoding: 'utf8' });
  modelFixture = createServer(async (request, response) => {
    if (request.method !== 'POST' || request.url !== '/v1/chat/completions' || request.headers.authorization) {
      response.writeHead(400).end();
      return;
    }
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks));
    assert.equal(payload.model, 'fixture');
    assert.ok(payload.messages.length > 0);
    modelRequests++;
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ model: 'fixture', choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }] }));
  });
  await new Promise((resolve, reject) => {
    modelFixture.once('error', reject);
    modelFixture.listen(0, '127.0.0.1', resolve);
  });
  const endpoint = 'http://127.0.0.1:' + modelFixture.address().port + '/v1/chat/completions';
  const args = ['src/bootstrap/setup.mjs', 'setup', '--workspace', workspace, '--profile', 'full',
    '--packwrite-endpoint', endpoint, '--packwrite-model', 'fixture'];
  const binary = process.env.KUJO_GROKBUILD_DOCKER_BINARY;
  const socket = process.env.KUJO_GROKBUILD_DOCKER_SOCKET;
  if (binary && socket) args.push('--docker-binary', binary, '--docker-socket', socket);
  execFileSync(process.execPath, args, { cwd: plugin });
}
let parityServer;
if (mode === '--parity') {
  if (process.env.KUJO_PROBE_FOREMAN_IMAGE) {
    await fixture('main.kujo', 'print("Foreman parity fixture")\n');
    await mkdir(join(workspace, 'tests'));
    await fixture('tests/smoke.kujo', 'print("verified")\n');
    await fixture('tests/smoke.out', 'verified\n');
    git('add', 'main.kujo', 'tests');
    git('commit', '-qm', 'Foreman check and test fixtures');
  }
  const args = ['src/bootstrap/setup.mjs', 'setup', '--workspace', workspace, '--profile', 'full'];
  if (process.env.KUJO_PROBE_LENS_BROWSERS) args.push('--lens-browsers', process.env.KUJO_PROBE_LENS_BROWSERS);
  if (process.env.KUJO_PROBE_FOREMAN_IMAGE) args.push('--foreman-image', process.env.KUJO_PROBE_FOREMAN_IMAGE,
    '--docker-binary', process.env.KUJO_GROKBUILD_DOCKER_BINARY, '--docker-socket', process.env.KUJO_GROKBUILD_DOCKER_SOCKET);
  execFileSync(process.execPath, args, { cwd: plugin });
  parityServer = createServer((_, response) => response.writeHead(200, { 'Content-Type': 'text/html' })
    .end('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Lens proof</title></head><body><main><h1>Lens local fixture</h1><p>The page rendered.</p></main></body></html>'));
  await new Promise((resolve, reject) => {
    parityServer.once('error', reject);
    parityServer.listen(0, '127.0.0.1', resolve);
  });
}
const client = await mcpClient(plugin, process.env, roots);
async function save(result,kind) {
 if(!result?.evidence?.invocation_id) return;
 const id=result.evidence.invocation_id;
 const receipt=await client.call('kujo_receipts',{invocation_id:id});
 assert.equal(receipt.evidence.sha256,result.evidence.sha256);
 const bytes=execFileSync(process.execPath,['src/bootstrap/setup.mjs','receipt','--workspace',workspace,'--invocation-id',id], { cwd: plugin });
 assert.equal(sha(bytes),result.evidence.sha256);
 const parsed=JSON.parse(bytes);
 if (mode === '--parity' && parsed.error?.code === 'foreman_workcell_blocked') {
   console.error(JSON.stringify({ foreman_diagnostic: parsed.error.details }));
 }
 evidence.push({kind,evidence:result.evidence,product_verdict:parsed.result?.verdict??parsed.result?.ok??parsed.result?.status??parsed.result?.valid??null});
}
function terminalApproval(requestId, answer) {
  const driver = String.raw`
import errno
import os
import pty
import select
import subprocess
import sys
import time

binary, workspace, request, answer = sys.argv[1:]
master, slave = pty.openpty()
child = subprocess.Popen([binary, 'approve', '--workspace', workspace, '--invocation-id', request],
                         stdin=slave, stdout=slave, stderr=slave)
os.close(slave)
try:
    deadline = time.monotonic() + 20
    captured = bytearray()
    sent = False
    while time.monotonic() < deadline:
        if not select.select([master], [], [], 0.2)[0]:
            continue
        try:
            chunk = os.read(master, 4096)
        except OSError as error:
            if error.errno == errno.EIO:
                break
            raise
        if not chunk:
            break
        captured.extend(chunk)
        if not sent and b'Type APPROVE' in captured:
            os.write(master, (answer + '\n').encode())
            sent = True
    sys.stdout.buffer.write(captured)
    raise SystemExit(child.wait(timeout=max(0.1, deadline - time.monotonic())))
finally:
    os.close(master)
    if child.poll() is None:
        child.kill()
        child.wait()
`;
  const text = execFileSync('python3', ['-c', driver, join(plugin, 'bin/kujo-grokbuild'), workspace, requestId, answer],
    { cwd: plugin, encoding: 'utf8', timeout: 25000 });
  const clean = text.replaceAll('\r', '');
  return JSON.parse(clean.slice(clean.lastIndexOf('\n{') + 1));
}
async function trial(ability,input={},approve=false) {
 const request={id:ability,input};
 const first=await client.call('kujo_execute',request);
 await save(first,'mcp');
 let result=first;
 if(approve&&first.approval_request?.request_id) {
  const request_id=first.approval_request.request_id;
  const raw=await readFile(join(state,'approvals',request_id+'.json'));
  result=await gateway('kujo_execute',request,roots,()=>false,()=>false,{request_id,digest:sha(raw)});
  await save(result,'fixture_operator');
 }
 console.log(JSON.stringify({ability,ok:result.ok,error:result.evidence?.error_code||result.code,receipt:result.evidence?.receipt_id,
    product:result.result?.ok??result.result?.state??result.result?.valid??result.result?.status}));
 return result.result;
}
async function qualifyDispatch() {
  const dispatched = await trial('kujo.dispatch.workflow.run', { topic: 'offline fixture', workflow_file: 'dispatch.json' }, true);
  const runs = await trial('kujo.dispatch.runs.list', {}, true);
  const runId = dispatched?.stdout?.match(/Run ID:\s*(\S+)/)?.[1] ?? runs?.runs?.[0]?.run_id;
  if (runId) {
    const inspected = await trial('kujo.dispatch.run.inspect', { run_id: runId }, true);
    const control = inspected?.control;
    const event = control?.human_intervention;
    if (event) {
      await trial('kujo.dispatch.checkpoint.decide', {
        run_id: runId,
        step_id: event.run.step_id,
        event_id: event.event_id,
        decision_id: event.security.decision_id,
        expected_revision: control.state_revision,
        decision: 'approve',
        response: 'Approved by offline fixture operator',
      }, true);
    }
  }
}
async function qualifyRemaining() {
  await trial('kujo.hermes.mcp.make.execute', { output_dir: 'mcp-proof' }, true);
  await trial('kujo.eval.suite.run', { config: 'eval.json' }, true);
  await trial('kujo.howl.showcase.render', { manifest: 'howl.json' }, true);
  await trial('kujo.kennel.dependencies.install', {}, true);
  await trial('kujo.muzzle.workflow.run', { workflow: 'proof', args: [] }, true);
  await trial('kujo.opencode.agents.smoke', {}, true);
  await trial('kujo.packwrite.pack.init', { prompt_file: 'MEGA_PROMPT.md', provider: 'local', model: 'offline' }, true);
  await trial('kujo.rag.knowledge.ingest', { ingest_path: 'docs' }, true);
  await trial('kujo.rag.knowledge.query', { question: 'carbonate' });
  await trial('kujo.redact.document.scan', { file: 'redact.md', policy: 'redact.yaml' }, true);
  await trial('kujo.redact.document.sanitize', { file: 'redact.md', policy: 'redact.yaml', output_file: 'redacted.md' }, true);
  await qualifyDispatch();
  await trial('kujo.scout.repository.inspect', { path: 'scout', quick: true }, true);
  await trial('kujo.lens.page.check', { url: 'http://127.0.0.1:7700/healthz' }, true);
  await trial('kujo.watchdog.service.health');
  await trial('kujo.opencode.watchdog.read', { path: '/api/sources' });
  await trial('kujo.watchdog.telemetry.record', { name: 'standalone.fixture' }, true);
  const ledger = await trial('kujo.runledger.runs.start', { provider: 'fixture', model: 'offline', task: 'Standalone release test' }, true);
  const ledgerId = ledger?.stdout?.match(/Started run:\s*(\S+)/)?.[1];
  if (ledgerId) {
    await trial('kujo.opencode.runledger.correlate', { run_id: ledgerId, eval_run_id: 'fixture-eval' }, true);
    await trial('kujo.runledger.runs.finish', { run_id: ledgerId, status: 'pass', verdict: 'Passed offline proof' }, true);
  }
}
try {
 console.log(JSON.stringify({ready: (await client.call('kujo_status')).ready_local_abilities}));
 if (mode === '--parity') {
  if (process.env.KUJO_PROBE_FOREMAN_IMAGE) {
    productEvidence.foreman = [];
    const verify = async (check, expected) => {
      assert.equal(git('status', '--porcelain').toString(), '');
      const result = await trial('kujo.foreman.verification.execute', {
        repository: '.', check_id: check, idempotency_key: 'parity-' + check + '-' + expected,
      }, true);
      assert.equal(result?.status, expected);
      assert.equal(result.executor, 'workcell');
      const summary = result.receipt;
      assert.equal(summary.schema_version, 'workcell-run-summary/v1');
      assert.equal(summary.ok, expected === 'passed');
      const bytes = await readFile(summary.receipt_path);
      const receipt = JSON.parse(bytes);
      assert.equal(receipt.source_commit, git('rev-parse', 'HEAD').toString().trim());
      assert.equal(receipt.network_mode, 'none');
      assert.deepEqual(receipt.secret_names, []);
      assert.equal(receipt.container_image_id, process.env.KUJO_PROBE_FOREMAN_IMAGE);
      assert.equal(receipt.verification.execution_succeeded, expected === 'passed');
      assert.equal(receipt.exit_code === 0, expected === 'passed');
      assert.equal(git('status', '--porcelain').toString(), '');
      productEvidence.foreman.push({
        check_id: check, verdict: result.status, workcell_run_id: summary.run_id, receipt_sha256: sha(bytes),
        image: receipt.container_image_id, source_commit: receipt.source_commit, workcell_status: receipt.final_status,
        ability_receipt_id: evidence.at(-1).evidence.receipt_id,
      });
    };
    await verify('verify-kujo-check', 'passed');
    await verify('verify-kujo-tests', 'passed');
    await fixture('main.kujo', 'print(\n');
    git('add', 'main.kujo');
    git('commit', '-qm', 'verification fixture with syntax failure');
    await verify('verify-kujo-check', 'failed');
  }
  if (process.env.KUJO_PROBE_LENS_BROWSERS) {
    const url = 'http://127.0.0.1:' + parityServer.address().port + '/';
    const checked = await trial('kujo.lens.page.check', { url, output_dir: 'lens-proof', quick: true, timeout_seconds: 10 }, true);
    assert.ok(checked);
    const screenshot = await readFile(join(workspace, 'lens-proof', 'screenshots', 'desktop.png'));
    assert.equal(screenshot.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.ok([0, 1].includes(checked.exit_code));
    productEvidence.lens = { screenshot_sha256: sha(screenshot), verdict: checked.status };
  }
  if (process.env.KUJO_PROBE_LEASH_EVENT) {
    const event = JSON.parse(await readFile(process.env.KUJO_PROBE_LEASH_EVENT, 'utf8'));
    const delivered = await trial('kujo.opencode.leash.deliver', { origin: process.env.KUJO_GROKBUILD_LEASH_ORIGIN, event }, true);
    assert.equal(delivered?.event_id, event.event_id);
    assert.equal(delivered?.status, 'awaiting_decision');
    productEvidence.leash = { event_id: delivered.event_id, status: delivered.status };
  }
 } else if (mode === '--terminal') {
  const input = { id: 'kujo.hermes.format.execute', input: { file: 'source.kujo' } };
  const pending = await client.call('kujo_execute', input);
  assert.equal(pending.evidence.status, 'approval_required');
  await save(pending, 'mcp');
  const id = pending.approval_request.request_id;
  const initial = await readFile(join(workspace, 'source.kujo'), 'utf8');
  assert.equal(terminalApproval(id, 'DECLINE').code, 'operator_declined');
  assert.equal(await readFile(join(workspace, 'source.kujo'), 'utf8'), initial);
  const applied = terminalApproval(id, 'APPROVE');
  assert.equal(applied.ok, true);
  assert.equal(applied.evidence.approval_id, id);
  assert.notEqual(await readFile(join(workspace, 'source.kujo'), 'utf8'), initial);
  await save(applied, 'fixture_operator_tty');
  assert.throws(() => terminalApproval(id, 'APPROVE'), error => /already consumed/.test(String(error.stdout)));
 } else if (mode === '--production-routes') {
  const workcell = await trial('kujo.workcell.definition.run', { file: 'workcell.json' }, true);
  const pack = await trial('kujo.packwrite.pack.init', { prompt_file: 'MEGA_PROMPT.md', provider: 'local', model: 'fixture' }, true);
  const approved = await trial('kujo.workflows.loop.run', { config: 'loop.yml' }, true);
  const failed = await trial('kujo.workflows.loop.run', { config: 'loop-failure.yml' }, true);
  const rejected = await client.call('kujo_execute', { id: 'kujo.workflows.loop.run', input: { config: 'loop-unsupported.yml' } });
  assert.equal(modelRequests, 1);
  assert.equal(pack?.status, 'generated');
  assert.match(await readFile(join(workspace, 'agent', 'MASTER.md'), 'utf8'), /Stable intent/);
  assert.equal(approved?.verdict, 'success');
  assert.equal(failed?.verdict, 'failed');
  assert.equal(rejected.code, 'loop_config_scope');
  if (process.env.KUJO_GROKBUILD_PROBE_REQUIRE_WORKCELL === '1') assert.equal(workcell?.ok, true);
 } else if (mode === '--dispatch') {
  await qualifyDispatch();
 } else if (mode === '--remaining') {
  await qualifyRemaining();
 } else {
 await trial('kujo.hermes.format.execute',{file:'source.kujo'},true);
 await trial('kujo.runtime.source.run',{file:'source.kujo'},true);
 await trial('kujo.casefile.failure.capture',{log_file:'failure.log'},true);
 const ledger=await trial('kujo.runledger.runs.start',{provider:'fixture',model:'offline',task:'Standalone release test'},true);
 const run=ledger?.stdout?.match(/Started run:\s*(\S+)/)?.[1];
 if(run) {
  await trial('kujo.opencode.runledger.correlate',{run_id:run,eval_run_id:'fixture-eval'},true);
  await trial('kujo.runledger.runs.finish',{run_id:run,status:'pass',verdict:'passed'},true);
 }
 await trial('kujo.spec.contract.validate',{file:'example.spec.yml'});
 await trial('kujo.opencode.mcp.preview',{output_dir:'generated-preview'});
 await trial('kujo.opencode.mcp.generate',{output_dir:'generated-mcp'},true);
 await trial('kujo.opencode.leash.status');
 await trial('kujo.watchdog.service.health');
 await trial('kujo.workcell.definition.run',{},false);
 const preview=await trial('kujo.opencode.knowledge.preview',{path:'docs'});
 if(preview?.index_input) {
  await trial('kujo.opencode.knowledge.index',preview.index_input,true);
  await trial('kujo.opencode.knowledge.query',{question:'carbonate'});
  await trial('kujo.opencode.knowledge.recover',{},true);
 }
 await trial('kujo.opencode.knowledge.status');
 const snap=await trial('kujo.opencode.source.preview',{mode:'run',entry:'source.kujo',files:['source.kujo']});
 if(snap?.execution_input) await trial('kujo.opencode.source.execute',snap.execution_input,true);
 const starter=await trial('kujo.opencode.starter.preview',{kind:'script',name:'local-fixture'});
 if(starter?.creation_input) {
  await trial('kujo.opencode.starter.create',starter.creation_input,true);
  await trial('kujo.opencode.starter.inspect',starter.creation_input);
 }
 await trial('kujo.scent.context.pack',{task:'Inspect the fixture',dry_run:true},true);
 await trial('kujo.scout.repository.inspect',{quick:true},true);
 await trial('kujo.tribunal.review.mock',{file:'decision.md',panel:'executioner-only'},true);
 const digest=sha('This has threee chairs.\n');
 await trial('kujo.foreman.repair.apply-bounded',{repository:'.',idempotency_key:'fixture-repair-20261201',proposal:{
   proposal_id:'fixture-proposal',kind:'deterministic',rule:'docs-common-typo-v1',path:'repair.txt',
   expected_digest:digest,find:'threee',replace:'three',changed_files:1,changed_lines:1}},true);
 assert.equal(await readFile(join(workspace,'repair.txt'),'utf8'),'This has threee chairs.\n');
 await trial('kujo.foreman.verification.execute',{repository:'.',check_id:'verify-kujo-check',idempotency_key:'fixture-workcell-20261201'},false);
 }
} finally {
 await client.close();
 if (parityServer) await new Promise(resolve => parityServer.close(resolve));
 if (modelFixture) await new Promise(resolve => modelFixture.close(resolve));
 await writeFile(output, JSON.stringify({
   schema: 'kujo.grokbuild.standalone-effect-verification/v1',
   authorization: mode === '--terminal'
     ? 'Automated pseudo-terminal exercised decline, explicit confirmation, single-use rejection and canonical receipt export.'
     : 'Fixture operator exercised the exact packet and canonical approval path.',
   ...(mode === '--parity' ? { product_evidence: productEvidence } : {}),
   platform: `${process.platform} ${process.arch}`,
   surface: 'Local stdio MCP; native desktop and manual terminal confirmation are separate gates.',
   ...(mode === '--production-routes' ? { packwrite_provider_fixture: true, workcell_probe_image: workcellImage ?? null } : {}),
   evidence: evidence.map(row => ({ ...row.evidence, kind: row.kind, product_verdict: row.product_verdict })),
 }, null, 2) + '\n', { flag: 'wx' });
}
