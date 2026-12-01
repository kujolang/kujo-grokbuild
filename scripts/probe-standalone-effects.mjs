import assert from 'node:assert/strict';
import {readFile, writeFile, mkdir, mkdtemp, realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const plugin=fileURLToPath(new URL('../', import.meta.url));
import { mcpClient } from '../tests/client.mjs';
const [output, mode] = process.argv.slice(2);
if (!output || (mode !== undefined && !['--remaining', '--dispatch'].includes(mode)) || process.argv.length > 4) {
  throw new Error('Usage: node scripts/probe-standalone-effects.mjs /absolute/proof.json [--remaining|--dispatch]');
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
git('init','-q');
git('add','.');
git('commit','-qm','verification fixture');
execFileSync(process.execPath, ['src/bootstrap/setup.mjs', 'setup', '--workspace', workspace, '--profile', 'full'], { cwd: plugin });
const client = await mcpClient(plugin, process.env, roots);
async function save(result,kind) {
 if(!result?.evidence?.invocation_id) return;
 const id=result.evidence.invocation_id;
 const receipt=await client.call('kujo_receipts',{invocation_id:id});
 assert.equal(receipt.evidence.sha256,result.evidence.sha256);
 const bytes=execFileSync(process.execPath,['src/bootstrap/setup.mjs','receipt','--workspace',workspace,'--invocation-id',id], { cwd: plugin });
 assert.equal(sha(bytes),result.evidence.sha256);
 const parsed=JSON.parse(bytes);
 evidence.push({kind,evidence:result.evidence,product_verdict:parsed.result?.ok??parsed.result?.status??parsed.result?.valid??null});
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
 if (mode === '--dispatch') {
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
 await writeFile(output, JSON.stringify({
   schema: 'kujo.grokbuild.standalone-effect-verification/v1',
   authorization: 'Fixture operator exercised the exact packet and canonical approval path.',
   platform: `${process.platform} ${process.arch}`,
   surface: 'Local stdio MCP; native desktop and manual terminal confirmation are separate gates.',
   evidence: evidence.map(row => ({ ...row.evidence, kind: row.kind, product_verdict: row.product_verdict })),
 }, null, 2) + '\n', { flag: 'wx' });
}
