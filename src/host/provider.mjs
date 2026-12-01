import { spawn } from 'node:child_process';
import { lstat, readdir, realpath } from 'node:fs/promises';
import { isAbsolute, join, relative, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { privateDirectory, readOwnedFile, safePath, sha, workspaceUnchanged } from './platform.mjs';

const limit = 1024 * 1024;
const fail = (code, message) => ({ ok: false, code, message });
export const providerName = /^[a-z0-9][a-z0-9-]{0,31}$/;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export async function providerFingerprint(path, repository) {
  if (typeof path !== 'string' || !isAbsolute(path) || path.length > 2048 || await realpath(path) !== path) {
    throw new Error('Use an absolute, resolved provider executable path.');
  }
  const offset = relative(repository, path);
  if (!offset || !offset.startsWith('..' + sep) && !isAbsolute(offset)) {
    throw new Error('Provider executable must be outside the bound checkout.');
  }
  const before = await lstat(path);
  if (!(before.mode & 0o111)) throw new Error('Provider entry point must be executable.');
  return sha(await readOwnedFile(path, 64 * 1024 * 1024, 0o022, 'Provider executable'));
}

async function readProvider(config, name) {
  try {
    const doc = JSON.parse(await readOwnedFile(join(config.state, 'providers', name + '.json'), 4096, 0o077, 'Private provider configuration'));
    if (doc.schema !== 'kujo.grokbuild.provider/v1' || doc.workspace_identity !== config.workspace_identity ||
        typeof doc.approvals !== 'boolean' || !/^[a-f0-9]{64}$/.test(doc.sha256)) return null;
    if (await providerFingerprint(doc.executable, config.repository) !== doc.sha256) return null;
    return { ...doc, name };
  } catch { return null; }
}

export async function readProviders(config) {
  if (!config.repository) return [];
  try {
    const directory = await privateDirectory(join(config.state, 'providers'));
    const names = (await readdir(directory)).filter(name => name.endsWith('.json') && providerName.test(name.slice(0, -5)));
    if (names.length > 4) return [];
    const providers = await Promise.all(names.sort().map(name => readProvider(config, name.slice(0, -5))));
    return providers.filter(Boolean);
  } catch { return []; }
}

// Providers use standard stdio MCP and explicitly attach their canonical
// Ability contracts to tools. Unconfigured processes are never called.
function exchange(provider, config, cancelled, action) {
  return new Promise(resolve => {
    const child = spawn(provider.executable, [], {
      cwd: config.repository,
      env: { PATH: safePath, LANG: 'C', HOME: join(config.state, 'home') },
      stdio: ['pipe', 'pipe', 'ignore'], detached: true,
    });
    let finished = false;
    let pending = Buffer.alloc(0);
    let bytes = 0;
    let next = 0;
    let waiting;
    const finish = value => {
      if (finished) return;
      finished = true;
      clearTimeout(deadline);
      clearInterval(cancellation);
      child.stdin.end();
      if (child.pid && child.exitCode === null) {
        try { process.kill(-child.pid, 'SIGTERM'); } catch { /* Process already exited. */ }
        const force = setTimeout(() => {
          try { process.kill(-child.pid, 'SIGKILL'); } catch { /* Process already exited. */ }
        }, 1000);
        force.unref();
      }
      resolve(value);
    };
    const send = (method, params, id) =>
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params, ...(id === undefined ? {} : { id }) }) + '\n');
    const request = (method, params) => new Promise(done => {
      const id = ++next;
      waiting = { id, done };
      send(method, params, id);
    });
    const problem = () => finish(fail('provider_unconfirmed', 'The canonical provider did not confirm the request. Inspect provider evidence before retrying.'));
    const deadline = setTimeout(problem, 30000);
    const cancellation = setInterval(() => {
      if (!cancelled()) return;
      if (waiting) send('notifications/cancelled', { requestId: waiting.id });
      finish(fail('request_cancelled', 'The caller cancelled the provider request. Inspect provider evidence before retrying.'));
    }, 100);
    child.on('error', problem);
    child.on('close', problem);
    child.stdin.on('error', problem);
    child.stdout.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > limit) return problem();
      pending = Buffer.concat([pending, chunk]);
      for (let end; (end = pending.indexOf(10)) >= 0;) {
        try {
          const frame = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(pending.subarray(0, end)));
          if (frame.jsonrpc !== '2.0' || frame.id !== waiting?.id || !object(frame.result) || Object.hasOwn(frame, 'error')) return problem();
          const { done } = waiting;
          waiting = undefined;
          done(frame.result);
        } catch { return problem(); }
        pending = pending.subarray(end + 1);
      }
    });
    (async () => {
      const initialized = await request('initialize', { protocolVersion: '2025-11-25', capabilities: {},
        clientInfo: { name: 'kujo-grokbuild', version: '0.1.0' } });
      if (initialized.protocolVersion !== '2025-11-25' || !object(initialized.capabilities?.tools)) return problem();
      send('notifications/initialized', {});
      const inventory = await request('tools/list', {});
      if (!Array.isArray(inventory.tools) || inventory.tools.length > 500 || inventory.nextCursor != null) return problem();
      finish(await action(inventory.tools, request));
    })().catch(problem);
  });
}

export function matchingProviderTool(row, tools) {
  const matches = tools.filter(tool => tool._meta?.['kujo/abilityId'] === row.id);
  if (matches.length !== 1) return null;
  const tool = matches[0];
  if (typeof tool.name !== 'string' || !/^[A-Za-z0-9_.-]{1,128}$/.test(tool.name) ||
      tools.filter(candidate => candidate.name === tool.name).length !== 1 ||
      !object(tool.inputSchema) || !/^[a-f0-9]{64}$/.test(tool._meta['kujo/abilityDigest'])) return null;
  const inputSchema = structuredClone(tool.inputSchema);
  if (object(inputSchema.properties)) delete inputSchema.properties._kujo;
  const definition = row.source_variants.find(({ definition }) =>
    definition.version === tool._meta['kujo/abilityVersion'] &&
    isDeepStrictEqual(definition.input_schema, inputSchema) &&
    isDeepStrictEqual(definition.output_schema, tool.outputSchema) &&
    isDeepStrictEqual(definition.effects, tool._meta['kujo/effects']));
  return definition ? { tool, definition: definition.definition } : null;
}

export async function providerInvocation(provider, config, row, request, cancelled, staleRoots, retain) {
  return exchange(provider, config, cancelled, async (tools, call) => {
    const match = matchingProviderTool(row, tools);
    if (!match) return fail('provider_contract_unavailable', 'The configured provider has no exact canonical contract for this Ability.');
    const { tool, definition } = match;
    const approvalRequired = definition.effects.some(effect => effect.kind !== 'read');
    if (request.tool === 'kujo_inspect') {
      return { ok: true, definition, definition_digest: tool._meta['kujo/abilityDigest'],
        capability: { id: row.id, execution: 'canonical_provider', provider: provider.name, status: 'Supported but not yet verified' },
        authorization: { approval_required: approvalRequired, authority: 'canonical provider' } };
    }
    if (Object.hasOwn(request.input.input, '_kujo') || Object.hasOwn(request.input.input, 'approval')) {
      return fail('provider_controls_forbidden', 'Approval data must originate from the canonical operator flow.');
    }
    if (approvalRequired && !provider.approvals) {
      return fail('provider_approval_disabled', 'Operator setup must explicitly enable the provider’s independent approval flow.');
    }
    if (!await workspaceUnchanged(config) || !isDeepStrictEqual(await readProvider(config, provider.name), provider) || staleRoots() || cancelled()) return fail('provider_admission_changed', 'Workspace or request changed during provider admission.');
    const result = await call('tools/call', { name: tool.name, arguments: request.input.input });
    if (!object(result.structuredContent) || typeof result.structuredContent.ok !== 'boolean') {
      return fail('provider_result_unconfirmed', 'The provider did not return its canonical structured outcome. Check provider evidence before retrying.');
    }
    const { ok, code, receipt, approval_request } = result.structuredContent;
    if ((ok && !receipt) || (receipt && (receipt.ability_id !== row.id || receipt.ability_version !== definition.version ||
        receipt.definition_digest !== tool._meta['kujo/abilityDigest']))) {
      return fail('provider_receipt_mismatch', 'The provider’s receipt identity did not match the selected Ability.');
    }
    const outcome = { ok, code, source: 'canonical_provider', provider: provider.name, receipt, approval_request };
    if (receipt && Buffer.byteLength(JSON.stringify(receipt)) <= 80000) {
      const retained = await retain(receipt);
      if (retained.ok) outcome.evidence = retained.evidence;
      else outcome.local_evidence = retained.code;
    }
    if (Buffer.byteLength(JSON.stringify(outcome)) > 20000 && receipt) {
      outcome.receipt = { ability_id: receipt.ability_id, receipt_id: receipt.receipt_id,
        invocation_id: receipt.invocation_id, status: receipt.status, inspect_with_provider: true };
    }
    return outcome;
  });
}
