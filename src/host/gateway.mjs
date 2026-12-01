import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  artifactDirectory, base, foremanIds, gitUsesCheckout, lock, localIds, mcpCoreIds, plugin, privateDirectory, runtimeUnchanged, verifyRuntime,
  safePath, sourceEntries, sourceState, target, trustedGitDirectory, workspaceConfig, workspaceUnchanged,
} from './platform.mjs';

const fail = (code, message) => ({ ok: false, code, message });

async function workspace(roots) {
  if (!roots) return { config: {}, workspace_state: 'host_roots_unavailable' };
  if (roots.length !== 1 || typeof roots[0]?.uri !== 'string') {
    return { config: {}, workspace_state: 'single_local_root_required' };
  }
  try {
    const uri = new URL(roots[0].uri);
    if (uri.protocol !== 'file:' || uri.host || uri.search || uri.hash) throw new Error('Nonlocal root');
    const checkout = await trustedGitDirectory(fileURLToPath(uri));
    return { config: await workspaceConfig(checkout), workspace_state: 'operator_bound' };
  } catch (error) {
    const reason = error.code === 'workspace_rebind_required' ? error.code : 'workspace_unbound';
    return { config: {}, workspace_state: reason };
  }
}

export function worker(binary, entry, request, { moduleRoot, write = false, processAccess = false, isolatedGit = false, timeout = 40000, maxOutput = 524288 } = {}) {
  const argv = ['run', join(plugin, 'src', 'kujo', entry), '--interpreter', '--isolated-imports',
    '--untrusted', '--allow-fs-read'];
  if (write) argv.push('--allow-fs-write', '--allow-clock');
  if (processAccess) argv.push('--allow-process-exec', '--allow-env-read');
  return new Promise(resolve => {
    const child = spawn(binary, argv, {
      cwd: plugin, env: { PATH: safePath, LANG: 'C', ...(moduleRoot ? { KUJO_MODULE_PATH: moduleRoot } : {}),
        ...(isolatedGit ? { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_COUNT: '3',
          GIT_CONFIG_KEY_0: 'core.fsmonitor', GIT_CONFIG_VALUE_0: 'false', GIT_CONFIG_KEY_1: 'core.hooksPath',
          GIT_CONFIG_VALUE_1: '/dev/null', GIT_CONFIG_KEY_2: 'diff.external', GIT_CONFIG_VALUE_2: '' } : {}) },
      stdio: ['pipe', 'pipe', 'ignore'], detached: true,
    });
    let bytes = 0;
    let error = null;
    const chunks = [];
    const stop = () => {
      try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
    };
    const deadline = setTimeout(() => { error = 'worker_deadline'; stop(); }, timeout);
    child.stdout.on('data', chunk => {
      bytes += chunk.length;
      if (bytes > maxOutput) {
        error = 'worker_output_limit';
        stop();
      } else chunks.push(chunk);
    });
    child.on('error', () => { error = 'runtime_start_failed'; });
    child.stdin.on('error', () => {});
    child.on('close', status => {
      clearTimeout(deadline);
      if (status === 0 && !error) {
        try {
          const result = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
          if (result && typeof result === 'object' && !Array.isArray(result) &&
              (entry === 'observe.kujo' || typeof result.ok === 'boolean')) {
            resolve(result);
            return;
          }
        } catch { /* Non-JSON output is an unconfirmed result. */ }
        error = 'worker_invalid_result';
      }
      resolve({ ...fail(error || 'worker_failed', 'Kujo did not return a confirmed result. Check receipts before retrying.'), invocation_id: request.invocation_id });
    });
    child.stdin.end(JSON.stringify(request));
  });
}

export function createGateway() {
  const session_id = randomUUID();
  let runtime;
  const rootsChanged = () => fail('workspace_roots_changed', 'Grok Build changed the workspace roots. Confirm the active checkout before retrying.');
  return async (tool, input, roots, cancelled, staleRoots = () => false) => {
    if (staleRoots()) return rootsChanged();
    let pending = (runtime ||= verifyRuntime());
    let verified;
    try {
      verified = await pending;
      if (verified && !await runtimeUnchanged(verified)) {
        if (runtime === pending) runtime = undefined;
        pending = (runtime ||= verifyRuntime());
        verified = undefined;
        verified = await pending;
      }
    } finally {
      if (!verified && runtime === pending) runtime = undefined;
    }
    const binary = verified?.path;
    if (!binary) {
      if (tool === 'kujo_doctor' || tool === 'kujo_status') {
        return { ...fail('runtime_missing', 'Run the bundled bin/kujo-grokbuild plan, then setup. Reload Grok Build after installation.'),
          platform: target, required_runtime: lock.runtime_version };
      }
      return fail('runtime_missing', 'Use kujo_doctor for setup instructions.');
    }
    const context = await workspace(roots);
    const config = context.config;
    const localRequest = Boolean(config.repository) && localIds.includes(input.id);
    const mcpCore = mcpCoreIds.includes(input.id);
    const foreman = foremanIds.includes(input.id);
    const reviewRequired = ['ability', 'patchbrief', 'changebucket', ...(input.id === 'kujo.shipcheck.repository.scan' ? ['shipcheck'] : [])];
    const required = mcpCore ? ['ability', 'mcp'] : foreman ? ['ability', 'kujo-foreman'] : reviewRequired;
    const operatorStatus = tool === 'kujo_doctor' || tool === 'kujo_status';
    const configured_providers = operatorStatus && config.repository
      ? (await (await import('./provider.mjs')).readProviders(config)).map(provider => ({
        name: provider.name, approval_path_enabled: provider.approvals,
      })) : [];
    const checkInvocation = localRequest && (tool === 'kujo_execute' || tool === 'kujo_inspect');
    const source_states = Object.fromEntries(await Promise.all(Object.entries(sourceEntries).map(async ([name, path]) =>
      [name, await sourceState(name, path, (operatorStatus || checkInvocation && required.includes(name)) &&
        (name !== 'shipcheck' || config.ship === true) && (name !== 'mcp' || config.mcp_core === true) && (name !== 'kujo-foreman' || config.foreman === true))])));
    const dependency_probes = Object.fromEntries(Object.entries(source_states).map(([name, state]) => [name, state === 'present']));
    const installed = dependency_probes.ability && dependency_probes.patchbrief && dependency_probes.changebucket;
    const ship_ready = config.ship === true && dependency_probes.shipcheck;
    const mcp_core_ready = config.mcp_core === true && dependency_probes.ability && dependency_probes.mcp;
    const foreman_ready = config.foreman === true && dependency_probes.ability && dependency_probes['kujo-foreman'];
    const invocation_id = `${Date.now()}-${randomUUID()}`;
    const request = { tool, input, plugin, config, session_id, invocation_id,
      runtime: { installed, ship_ready, mcp_core_ready, foreman_ready, configured_providers, dependency_probes, source_states, workspace_state: context.workspace_state } };

    if (staleRoots()) return rootsChanged();
    if (cancelled()) return fail('request_cancelled', 'The request ended before execution admission.');
    const live = localRequest && (mcpCore ? mcp_core_ready : foreman ? foreman_ready : installed &&
      (input.id !== 'kujo.shipcheck.repository.scan' || ship_ready));
    if ((tool === 'kujo_inspect' || tool === 'kujo_execute') && live) {
      await privateDirectory(base);
      const pack = { repository: config.repository, kujo: binary, git: '/usr/bin/git',
        path: safePath, home: join(config.state, 'home'), revisions: {} };
      for (const name of mcpCore ? ['mcp'] : foreman ? ['kujo-foreman'] : ['patchbrief', 'changebucket', ...(input.id === 'kujo.shipcheck.repository.scan' ? ['shipcheck'] : [])]) {
        const pin = lock.sources[name];
        pack[name] = artifactDirectory(pin);
        pack.revisions[mcpCore || foreman ? name : `${name}.kujo`] = pin.revision;
      }
      pack.revisions.ability = lock.sources.ability.revision;
      request.pack = pack;
      if (tool === 'kujo_execute') {
        if (!await workspaceUnchanged(config)) {
          return fail('workspace_changed', 'The workspace binding changed before execution. Check Status and confirm the intended workspace.');
        }
        if (!await gitUsesCheckout(config.repository)) {
          return fail('repository_root_mismatch', 'Git does not resolve the operator-bound directory as its checkout root. Check repository configuration before retrying.');
        }
      }
      if (!await runtimeUnchanged(verified)) {
        return fail('runtime_changed', 'The Kujo executable changed before execution. Check Doctor before retrying.');
      }
      if (staleRoots()) return rootsChanged();
      if (cancelled()) return fail('request_cancelled', 'The request ended before execution admission.');
      const abilityRoot = artifactDirectory(lock.sources.ability);
      if (foreman) {
        return worker(binary, 'foreman.kujo', request, { moduleRoot: [abilityRoot, pack['kujo-foreman']].join(delimiter),
          write: true, processAccess: input.id === 'kujo.foreman.change.analyze', isolatedGit: true });
      }
      return mcpCore
        ? worker(binary, 'mcp_core.kujo', request, { moduleRoot: [abilityRoot, pack.mcp].join(delimiter), write: true })
        : worker(binary, 'review.kujo', request, { moduleRoot: abilityRoot, write: true, processAccess: true });
    }
    if (config.repository && !localRequest && (tool === 'kujo_inspect' || tool === 'kujo_execute')) {
      const { readProviders, providerInvocation } = await import('./provider.mjs');
      const providers = await readProviders(config);
      if (providers.length) {
        const admission = await worker(binary, 'gateway.kujo', { ...request, tool: 'provider_admit',
          input: { id: input.id, check_profile: tool === 'kujo_execute' } });
        if (admission.ok) {
          if (!await workspaceUnchanged(config) || !await runtimeUnchanged(verified) || staleRoots() || cancelled()) {
            return fail('provider_admission_changed', 'Workspace or request changed before provider admission.');
          }
          for (const provider of providers) {
            if (staleRoots() || cancelled()) return rootsChanged();
            const result = await providerInvocation(provider, config, admission.capability, request, cancelled, staleRoots,
              receipt => worker(binary, 'provider_receipt.kujo', { invocation_id, config, receipt,
                provider: { name: provider.name, sha256: provider.sha256 }, input: input.input }, { write: true }));
            if (result.code !== 'provider_contract_unavailable') return result;
          }
        } else if (admission.code !== 'provider_nonability') return admission;
      }
    }
    if (tool === 'kujo_execute' && localRequest) {
      const modified = required.filter(name => source_states[name] === 'modified');
      if (modified.length) return { ...fail('source_integrity', 'Cached sources failed integrity checks. Run the operator setup plan for recovery instructions.'), products: modified };
      return fail('dependency_missing', 'Run setup with the optional product enabled, or inspect dependency readiness with kujo_doctor.');
    }
    if (tool === 'kujo_receipts' && config.repository && !await workspaceUnchanged(config)) {
      return fail('workspace_changed', 'The workspace binding changed before receipt lookup. Check Status before retrying.');
    }
    if (staleRoots()) return rootsChanged();
    if (!await runtimeUnchanged(verified)) {
      return fail('runtime_changed', 'The Kujo executable changed before dispatch. Check Doctor before retrying.');
    }
    if (staleRoots()) return rootsChanged();
    if (cancelled()) return fail('request_cancelled', 'The request ended before dispatch.');
    return worker(binary, 'gateway.kujo', request);
  };
}
