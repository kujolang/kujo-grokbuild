import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { lstat, realpath, symlink } from 'node:fs/promises';
import { delimiter, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  artifactDirectory, base, foremanIds, gitUsesCheckout, lock, localIds, mcpCoreIds, plugin, privateDirectory, runtimeUnchanged, verifyRuntime,
  readOwnedFile, safePath, sha, sourceEntries, standaloneBindings, standaloneSources, sourceState, target, trustedGitDirectory, workspaceConfig, workspaceUnchanged,
} from './platform.mjs';

const fail = (code, message) => ({ ok: false, code, message });

async function localWorkcell(repository, config) {
  const socket = config?.socket;
  const executable = config?.binary;
  if (!isAbsolute(socket || '') || !isAbsolute(executable || '')) return null;
  try {
    const binary = await realpath(executable);
    const selected = await realpath(socket);
    const outside = path => relative(repository, path).startsWith('..' + sep);
    const [file, directory, connection] = await Promise.all([
      lstat(binary), lstat(join(binary, '..')), lstat(selected),
    ]);
    const trusted = stat => [0, process.getuid()].includes(stat.uid) && !(stat.mode & 0o022);
    if (!binary.endsWith(sep + 'docker') || !outside(binary) || !outside(selected) ||
        !file.isFile() || !(file.mode & 0o100) || !trusted(file) || !trusted(directory) ||
        !connection.isSocket() || ![0, process.getuid()].includes(connection.uid)) return null;
    return { binary, directory: join(binary, '..'), socket: selected,
      identity: [file.dev, file.ino, file.mtimeMs, connection.dev, connection.ino].join(':') };
  } catch { return null; }
}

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

export function worker(binary, entry, request, { moduleRoot, write = false, processAccess = false, networkAccess = false, isolatedGit = false, privateCreation = false, timeout = 40000, maxOutput = 524288 } = {}) {
  const argv = ['run', join(plugin, 'src', 'kujo', entry), '--interpreter', '--isolated-imports',
    '--untrusted', '--allow-fs-read'];
  if (write) argv.push('--allow-fs-write', '--allow-clock');
  if (processAccess) argv.push('--allow-process-exec', '--allow-env-read');
  if (networkAccess) argv.push('--allow-net-client');
  return new Promise(resolve => {
    const options = {
      cwd: plugin, env: { PATH: safePath, LANG: 'C', ...(moduleRoot ? { KUJO_MODULE_PATH: moduleRoot } : {}),
        ...(networkAccess ? { KUJO_ALLOW_PRIVATE_NETWORK_DESTINATIONS: '1' } : {}),
        ...(isolatedGit ? { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_COUNT: '3',
          GIT_CONFIG_KEY_0: 'core.fsmonitor', GIT_CONFIG_VALUE_0: 'false', GIT_CONFIG_KEY_1: 'core.hooksPath',
          GIT_CONFIG_VALUE_1: '/dev/null', GIT_CONFIG_KEY_2: 'diff.external', GIT_CONFIG_VALUE_2: '' } : {}) },
      stdio: ['pipe', 'pipe', 'ignore'], detached: true,
    };
    // Approval envelopes contain the exact request. Inherit a private mask
    // before the runtime creates its atomic temp file, then restore the host.
    const mask = privateCreation ? process.umask(0o077) : undefined;
    let child;
    try { child = spawn(binary, argv, options); }
    finally { if (mask !== undefined) process.umask(mask); }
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
  return async (tool, input, roots, cancelled, staleRoots = () => false, operator) => {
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
    const standalone = Object.hasOwn(standaloneBindings, input.id) ? standaloneBindings[input.id] : null;
    const reviewRequired = ['ability', 'patchbrief', 'changebucket', ...(input.id === 'kujo.shipcheck.repository.scan' ? ['shipcheck'] : [])];
    const required = mcpCore ? ['ability', 'mcp'] : foreman ? ['ability', 'kujo-foreman']
      : standalone ? ['ability', ...(standalone.product ? [standalone.product] : []), ...(standalone.components || [])] : reviewRequired;
    const operatorStatus = tool === 'kujo_doctor' || tool === 'kujo_status';
    const checkInvocation = localRequest && (tool === 'kujo_execute' || tool === 'kujo_inspect');
    const source_states = Object.fromEntries(await Promise.all(Object.entries(sourceEntries).map(async ([name, path]) =>
      [name, await sourceState(name, path, (operatorStatus || checkInvocation && required.includes(name)) &&
        (name !== 'shipcheck' || config.ship === true) && (name !== 'mcp' || config.mcp_core === true || config.tools === true) && (name !== 'kujo-foreman' || config.foreman === true || config.tools === true) && (!Object.hasOwn(standaloneSources, name) || config.tools === true))])));
    const dependency_probes = Object.fromEntries(Object.entries(source_states).map(([name, state]) => [name, state === 'present']));
    const installed = dependency_probes.ability && dependency_probes.patchbrief && dependency_probes.changebucket;
    const ship_ready = config.ship === true && dependency_probes.shipcheck;
    const mcp_core_ready = config.mcp_core === true && dependency_probes.ability && dependency_probes.mcp;
    const foreman_ready = config.foreman === true && dependency_probes.ability && dependency_probes['kujo-foreman'];
    const standalone_ready = config.tools === true && dependency_probes.ability
      ? Object.entries(standaloneBindings).filter(([, item]) => (!item.product || dependency_probes[item.product]) && (item.components || []).every(name => dependency_probes[name])).map(([id]) => id)
      : [];
    const invocation_id = `${Date.now()}-${randomUUID()}`;
    const request = { tool, input, plugin, config, session_id, invocation_id, ...(operator ? { operator } : {}),
      runtime: { installed, ship_ready, mcp_core_ready, foreman_ready, standalone_ready, dependency_probes, source_states, workspace_state: context.workspace_state } };

    if (staleRoots()) return rootsChanged();
    if (cancelled()) return fail('request_cancelled', 'The request ended before execution admission.');
    const live = localRequest && (mcpCore ? mcp_core_ready : foreman ? foreman_ready : standalone ? standalone_ready.includes(input.id) : installed &&
      (input.id !== 'kujo.shipcheck.repository.scan' || ship_ready));
    if ((tool === 'kujo_inspect' || tool === 'kujo_execute') && live) {
      await privateDirectory(base);
      const pack = { repository: config.repository, kujo: binary, git: '/usr/bin/git',
        path: safePath, home: join(config.state, 'home'), revisions: {} };
      for (const name of mcpCore ? ['mcp'] : foreman ? ['kujo-foreman'] : standalone ? required.slice(1) : ['patchbrief', 'changebucket', ...(input.id === 'kujo.shipcheck.repository.scan' ? ['shipcheck'] : [])]) {
        const pin = lock.sources[name];
        pack[name] = artifactDirectory(pin);
        pack.revisions[mcpCore || foreman || standalone ? name : `${name}.kujo`] = pin.revision;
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
      if (standalone) {
        if (standalone.product === 'workcell') {
          const selection = await localWorkcell(config.repository, config.docker);
          if (selection) pack.workcell_engine = selection;
          if (config.foreman_image) pack.foreman_image = config.foreman_image;
        }
        if (tool === 'kujo_execute' && standalone.method === 'lens_page' && config.lens_browsers) {
          try {
            const browsers = await realpath(config.lens_browsers);
            const cache = await lstat(browsers);
            if (relative(config.repository, browsers).startsWith('..' + sep) && cache.isDirectory() &&
                [0, process.getuid()].includes(cache.uid) && !(cache.mode & 0o022)) {
              const modules = await privateDirectory(join(pack.home, 'lens-modules'), true);
              const link = join(modules, 'playwright-core');
              const target = pack['playwright-core'];
              try { await symlink(target, link, 'dir'); }
              catch (error) { if (error.code !== 'EEXIST') throw error; }
              if (await realpath(link) === target) pack.lens_runtime = { browsers, modules, node: dirname(await realpath(process.execPath)) };
            }
          } catch { /* Fail closed in the Lens plan. */ }
        }
        if (standalone.method === 'packwrite_init' && config.packwrite) pack.packwrite_provider = config.packwrite;
        if (standalone.method.startsWith('leash_')) {
          const origin = process.env.KUJO_GROKBUILD_LEASH_ORIGIN;
          const file = process.env.KUJO_GROKBUILD_LEASH_TOKEN_FILE;
          if (/^http:\/\/127[.]0[.]0[.]1:[1-9][0-9]{0,4}$/.test(origin || '') && file && isAbsolute(file)) {
            try {
              const selected = await realpath(file);
              const outside = relative(config.repository, selected);
              if (selected === file && outside.startsWith('..' + sep)) {
                const token = (await readOwnedFile(selected, 8192, 0o077, 'Private Leash token')).toString('utf8').trim();
                if (/^[A-Za-z0-9_.-]{16,4096}$/.test(token)) pack.leash = { origin, token, authority: sha(token) };
              }
            } catch { /* Configuration remains unavailable. */ }
          }
        }
        if (standalone.approval && tool === 'kujo_execute') {
          for (const folder of ['approvals', 'consumed']) await privateDirectory(join(config.state, folder), true);
        }
        pack.revisions.kujo = lock.runtime_version;
        pack.runtime_sha256 = lock.runtimes[target].binary_sha256;
        return worker(binary, 'local_tools.kujo', request, { moduleRoot: abilityRoot, write: true,
          privateCreation: Boolean(standalone.approval && tool === 'kujo_execute' && !operator),
          timeout: standalone.method === 'packwrite_init' && operator ? 120000 : 40000,
          networkAccess: standalone.method.startsWith('watchdog_') || standalone.method === 'leash_deliver',
          processAccess: !standalone.method.startsWith('watchdog_') && !standalone.method.startsWith('leash_') && !['catalog', 'receipts', 'preview_execution'].includes(standalone.method) });
      }
      if (foreman) {
        return worker(binary, 'foreman.kujo', request, { moduleRoot: [abilityRoot, pack['kujo-foreman']].join(delimiter),
          write: true, processAccess: input.id === 'kujo.foreman.change.analyze', isolatedGit: true });
      }
      return mcpCore
        ? worker(binary, 'mcp_core.kujo', request, { moduleRoot: [abilityRoot, pack.mcp].join(delimiter), write: true })
        : worker(binary, 'review.kujo', request, { moduleRoot: abilityRoot, write: true, processAccess: true });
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
