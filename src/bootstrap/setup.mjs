import { verifySourceTree } from '../host/source-integrity.mjs';
import { configureCli, configureWorkspaceMcp } from './cli-config.mjs';
import { constants } from 'node:fs';
import { execFile } from 'node:child_process';
import { copyFile, cp, lstat, mkdir, mkdtemp, realpath, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createInterface } from 'node:readline/promises';
import { parseArgs, promisify } from 'node:util';
import {
  artifactDirectory, base, gitUsesCheckout, lock, modes, packwriteProvider, plugin, privateDirectory,
  profiles, readOwnedFile, reviewIds, runtimeUnchanged, safePath, sha, sourceEntries, standaloneSources, sourceState, target, trustedGitDirectory, verifiedFile, verifyRuntime, workspaceConfig, workspaceConfigLimit, workspacePaths,
} from '../host/platform.mjs';

const run = promisify(execFile);
const upstream = { PATH: safePath, LANG: 'C' };
const payload = ['.cursor-plugin', 'assets', 'bin', 'commands', 'rules', 'skills', 'manifests',
  'src', 'specialists', 'observer', 'mcp.json', 'LICENSE', 'README.md', 'docs', 'demos', 'benchmarks'];

async function download(stage, pin) {
  const archive = join(stage, pin.asset);
  const offline = process.env.KUJO_GROKBUILD_OFFLINE_ARTIFACTS;
  if (offline) {
    const source = join(resolve(offline), pin.asset);
    const stat = await lstat(source);
    if (!stat.isFile()) throw new Error(`Missing offline artifact: ${pin.asset}`);
    if (stat.size !== pin.bytes) throw new Error(`Dependency integrity check failed for ${pin.asset}: unexpected size.`);
    await copyFile(source, archive, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
  } else {
    await run('/usr/bin/curl', ['-q', '--proto', '=https', '--proto-redir', '=https', '--fail',
      '--location', '--silent', '--show-error', '--max-time', '120', '--max-filesize', String(pin.bytes),
      '--output', archive, pin.url], { timeout: 125000, env: upstream });
  }
  if (!await verifiedFile(archive, pin.bytes, pin.sha256)) {
    throw new Error(`Dependency integrity check failed for ${pin.asset}.`);
  }
  return archive;
}

async function matchesArtifact(root, pin, entry, runtime) {
  const path = join(root, entry);
  if (!(await lstat(path)).isFile()) return false;
  return runtime ? Boolean(await verifiedFile(path, pin.binary_bytes, pin.binary_sha256)) : verifySourceTree(root, pin);
}

async function installArtifact(pin, entry, runtime = false) {
  const destination = artifactDirectory(pin);
  const parent = dirname(destination);
  await privateDirectory(parent, true);
  const stage = await mkdtemp(join(parent, '.stage-'));
  try {
    const archive = await download(stage, pin);
    const content = await privateDirectory(join(stage, 'content'), true);
    await run('/usr/bin/tar', ['-xzf', archive, '-C', content, '--no-same-owner',
      ...(!runtime ? ['--strip-components=1'] : [])], { timeout: 30000, env: upstream });
    if (!await matchesArtifact(content, pin, entry, runtime)) {
      throw new Error(`Pinned asset did not contain its expected entry: ${entry}.`);
    }
    try { await rename(content, destination); }
    catch (error) {
      if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      await privateDirectory(destination);
      if (!await matchesArtifact(destination, pin, entry, runtime)) {
        throw new Error(`An existing cached asset at ${destination} needs operator review.`);
      }
    }
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

async function plan(ship, mcpCore, foreman, tools) {
  const pin = lock.runtimes[target];
  if (!pin) throw new Error(`Unsupported local execution target: ${target}.`);
  const sources = Object.entries(sourceEntries).filter(([repo]) => (repo !== 'shipcheck' || ship) && (repo !== 'mcp' || mcpCore || tools) && (repo !== 'kujo-foreman' || foreman || tools) && (!Object.hasOwn(standaloneSources, repo) || tools));
  const [reuse, states] = await Promise.all([
    verifyRuntime(),
    Promise.all(sources.map(([repo, entry]) => sourceState(repo, entry, true))),
  ]);
  const steps = [];
  if (!reuse) steps.push({ pin, entry: 'kujo', runtime: true });
  for (const [index, [repo, entry]] of sources.entries()) {
    const pin = lock.sources[repo];
    const state = states[index];
    if (state === 'modified') {
      throw new Error(`Cached ${repo} source failed integrity checks. Move ${artifactDirectory(pin)} aside and rerun setup.`);
    }
    if (state === 'missing') steps.push({ pin, entry });
  }
  return { reuse, steps };
}

async function configure({ root, identity }, values, custom, integrations) {
  await privateDirectory(join(base, 'workspaces'), true);
  const paths = workspacePaths(root);
  await privateDirectory(paths.state, true);
  for (const sub of ['receipts', 'home', 'audit', 'observations']) await privateDirectory(join(paths.state, sub), true);
  const staged = await mkdtemp(join(paths.state, '.config-'));
  try {
    const config = { schema: 'kujo.grokbuild.workspace/v2', repository: root, workspace_identity: identity,
      profile: values.profile, mode: values.mode, ship: values.ship, tools: values.tools, foreman: values.foreman, mcp_core: values['mcp-core'], observe: values.observe, custom, ...integrations };
    const file = join(staged, 'config.json');
    const encoded = JSON.stringify(config, null, 2) + '\n';
    if (Buffer.byteLength(encoded) > workspaceConfigLimit) throw new Error('Workspace configuration exceeds 4 KiB.');
    await writeFile(file, encoded, { mode: 0o600, flag: 'wx' });
    await rename(file, paths.config);
  } finally {
    await rm(staged, { recursive: true, force: true });
  }
}

// Operator commands can address stored state after the checkout has moved or been deleted.
async function historicalPath(path) {
  try { return await realpath(path); }
  catch (error) {
    const parent = dirname(path);
    if (error.code !== 'ENOENT' || parent === path) throw error;
    return join(await historicalPath(parent), basename(path));
  }
}

async function historicalWorkspace(workspace) {
  const requested = resolve(workspace);
  async function lookup(root) {
    const paths = { root, ...workspacePaths(root), hasState: false };
    try {
      await privateDirectory(base);
      await privateDirectory(join(base, 'workspaces'));
      await privateDirectory(paths.state);
      paths.hasState = true;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    return paths;
  }
  // An old canonical path may now point elsewhere. Prefer its recorded state.
  const exact = await lookup(requested);
  if (exact.hasState) return exact;
  const canonical = await historicalPath(requested);
  return canonical === requested ? exact : lookup(canonical);
}

async function copyPlugin(stage, selection, agents) {
  if (selection === 'specialists') {
    const source = join(plugin, 'specialists');
    for (const name of ['.cursor-plugin', 'LICENSE']) await cp(join(source, name), join(stage, name), { recursive: true });
    if (agents.length) {
      await privateDirectory(join(stage, 'agents'), true);
      for (const agent of new Set(agents)) {
        if (!/^[a-z][a-z-]{1,48}$/.test(agent)) throw new Error('Expected a bundled specialist name.');
        await cp(join(source, 'agents', agent + '.md'), join(stage, 'agents', agent + '.md'));
      }
    } else await cp(join(source, 'agents'), join(stage, 'agents'), { recursive: true });
  } else if (selection === 'observer') {
    const source = join(plugin, 'observer');
    for (const name of ['.cursor-plugin', 'hooks']) await cp(join(source, name), join(stage, name), { recursive: true });
    await cp(join(plugin, 'LICENSE'), join(stage, 'LICENSE'));
    for (const name of ['bin', 'src']) await cp(join(plugin, name), join(stage, name), { recursive: true });
    await privateDirectory(join(stage, 'manifests'), true);
    await cp(join(plugin, 'manifests', 'dependencies.json'), join(stage, 'manifests', 'dependencies.json'));
  } else {
    for (const name of payload) await cp(join(plugin, name), join(stage, name), { recursive: true, force: false });
  }
}

async function ownerDirectory(path) {
  const stat = await lstat(path);
  if (!stat.isDirectory() || stat.uid !== process.getuid?.() || (stat.mode & 0o022)) {
    throw new Error('Grok Build local plugin folders must be owner-controlled directories.');
  }
}

async function installedManifest(path, name) {
  await ownerDirectory(path);
  const manifestPath = join(path, '.cursor-plugin', 'plugin.json');
  await ownerDirectory(dirname(manifestPath));
  const bytes = await readOwnedFile(manifestPath, 32768, 0o022, 'Local plugin manifest');
  const manifest = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  if (manifest.name !== name) throw new Error('Cannot update an independently managed plugin.');
}

async function installPlugin(selection, agents, update = false) {
  const hostConfig = join(homedir(), '.cursor');
  const plugins = join(hostConfig, 'plugins');
  const parent = join(plugins, 'local');
  const name = 'kujo-' + selection;
  const destination = join(parent, name);
  for (const folder of [hostConfig, plugins, parent]) {
    await mkdir(folder, { recursive: true, mode: 0o700 });
    await ownerDirectory(folder);
  }
  const lockPath = join(plugins, '.' + name + '-update-lock');
  try {
    await mkdir(lockPath, { mode: 0o700 });
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Plugin installation is locked at ${lockPath}. See the update recovery guide.`);
    throw error;
  }
  let stage;
  let previous;
  let rollbackFailed = false;
  try {
    const exists = await lstat(destination).then(() => true, error => {
      if (error.code === 'ENOENT') return false;
      throw error;
    });
    if (exists && !update) throw new Error('The kujo-grokbuild plugin already exists in local plugins. Use update-plugin for the core plugin.');
    if (!exists && update) throw new Error('The kujo-grokbuild plugin is missing from local plugins. Use install-plugin first.');
    if (update) await installedManifest(destination, name);
    stage = await mkdtemp(join(plugins, '.kujo-grokbuild-stage-'));
    await copyPlugin(stage, selection, agents);
    await installedManifest(stage, name);
    if (update) {
      const backup = await mkdtemp(join(plugins, 'kujo-grokbuild-backup-'));
      previous = join(backup, name);
      await rename(destination, previous);
    }
    try {
      await rename(stage, destination);
    } catch (error) {
      if (previous) {
        try {
          // Never replace a folder created independently during the update.
          await lstat(destination).then(() => {
            throw new Error('Destination changed during the update.');
          }, check => {
            if (check.code !== 'ENOENT') throw check;
          });
          await rename(previous, destination);
        } catch {
          rollbackFailed = true;
          throw new Error(`Update could not be restored automatically. The previous plugin remains at ${previous}. See the update recovery guide.`);
        }
      }
      throw error;
    }
    return { installed: destination, ...(previous ? { previous } : {}), next: 'Reload Grok Build Desktop and inspect the components in Customize.' };
  } finally {
    if (stage) await rm(stage, { recursive: true, force: true });
    if (!rollbackFailed) await rmdir(lockPath);
  }
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const { values } = parseArgs({ args, options: {
    workspace: { type: 'string' }, 'invocation-id': { type: 'string' }, profile: { type: 'string', default: 'essentials' },
    mode: { type: 'string', default: 'passive' }, ability: { type: 'string', multiple: true, default: [] },
    'packwrite-endpoint': { type: 'string' }, 'packwrite-model': { type: 'string' },
    'docker-binary': { type: 'string' }, 'docker-socket': { type: 'string' },
    'lens-browsers': { type: 'string' }, 'foreman-image': { type: 'string' },
    tools: { type: 'boolean', default: false }, foreman: { type: 'boolean', default: false }, 'mcp-core': { type: 'boolean', default: false }, ship: { type: 'boolean', default: false }, observe: { type: 'boolean', default: false }, agent: { type: 'string', multiple: true, default: [] },
  } });
  if (!command || command === 'help') {
    return { commands: ['plan [--ship] [--mcp-core] [--foreman] [--tools]', 'setup --workspace /absolute/trusted/repo [--ship] [--mcp-core] [--foreman] [--tools] [--profile essentials]',
      'setup --workspace /absolute/trusted/repo --profile custom --ability ABILITY_ID', 'install-plugin', 'update-plugin',
      'setup [--packwrite-endpoint URL --packwrite-model MODEL] [--docker-binary /absolute/docker --docker-socket /absolute/docker.sock]',
      'approve --workspace /absolute/trusted/repo --invocation-id ID',
      'register-workspace --workspace /absolute/trusted/repo', 'unregister-workspace --workspace /absolute/trusted/repo',
      'demo --workspace /absolute/trusted/repo', 'receipt --workspace /absolute/trusted/repo --invocation-id ID', 'disable-workspace --workspace /absolute/trusted/repo', 'register-cli', 'unregister-cli', 'install-specialists [--agent code-reviewer]', 'install-observer'] };
  }
  if (command === 'update-plugin') return installPlugin('grokbuild', [], true);
  if (['install-plugin', 'install-specialists', 'install-observer'].includes(command)) {
    return installPlugin(command === 'install-plugin' ? 'grokbuild' : command.slice(8), values.agent);
  }
  if (command === 'register-cli' || command === 'unregister-cli') {
    return configureCli(plugin, command === 'unregister-cli');
  }
  if (command === 'register-workspace' || command === 'unregister-workspace') {
    if (!values.workspace) throw new Error('Specify --workspace.');
    const checkout = await trustedGitDirectory(resolve(values.workspace));
    const remove = command === 'unregister-workspace';
    if (!remove) await workspaceConfig(checkout);
    return configureWorkspaceMcp(plugin, checkout.root, remove);
  }
  if (command === 'approve') {
    if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Approval requires an operator terminal.');
    if (!values.workspace || !/^[0-9]{13}-[a-f0-9-]{36}$/.test(values['invocation-id'] || '')) {
      throw new Error('Specify --workspace and the pending --invocation-id.');
    }
    const token = values['invocation-id'];
    const checkout = await trustedGitDirectory(resolve(values.workspace));
    const config = await workspaceConfig(checkout);
    const directory = await privateDirectory(join(config.state, 'approvals'));
    const raw = await readOwnedFile(join(directory, token + '.json'), 131072, 0o077, 'Pending Ability approval');
    const packet = JSON.parse(raw);
    if (packet.request_id !== token || packet.workspace_identity !== checkout.identity ||
        packet.workspace !== checkout.root || !Number.isSafeInteger(packet.expires_at_ms) || Date.now() >= packet.expires_at_ms) {
      throw new Error('The pending Ability request expired or its checkout changed.');
    }
    await privateDirectory(join(config.state, 'consumed'));
    try {
      await lstat(join(config.state, 'consumed', token + '.json'));
      throw new Error('This approval was already consumed. Look up its execution evidence.');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    console.log(JSON.stringify({ ability: packet.ability_id, workspace: packet.workspace, effects: packet.effects, input: packet.input, plan: packet.plan }, null, 2));
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    let answer;
    try { answer = await terminal.question('Type APPROVE to run this exact invocation once. '); }
    finally { terminal.close(); }
    if (answer !== 'APPROVE') return { ok: false, code: 'operator_declined' };
    const { createGateway } = await import('../host/gateway.mjs');
    const result = await createGateway()('kujo_execute', { id: packet.ability_id, input: packet.input },
      [{ uri: pathToFileURL(checkout.root).href }], () => false, () => false,
      { request_id: token, digest: sha(raw) });
    if (!result.ok) process.exitCode = 1;
    return result;
  }
  if (command === 'demo') {
    if (!values.workspace) throw new Error('Specify --workspace.');
    const { root } = await trustedGitDirectory(resolve(values.workspace));
    const { createGateway } = await import('../host/gateway.mjs');
    const invoke = createGateway();
    const roots = [{ uri: pathToFileURL(root).href }];
    const status = await invoke('kujo_status', {}, roots, () => false);
    if (!status.ok) {
      process.exitCode = 1;
      return { driver: 'local operator CLI', status, result: status };
    }
    const id = reviewIds.find(candidate => status.ready_ability_ids.includes(candidate));
    const result = id
      ? await invoke('kujo_execute', { id, input: {} }, roots, () => false)
      : { ok: false, code: 'demo_ability_unavailable', message: 'Enable at least one ready local Ability in the workspace profile.' };
    if (!result.ok) process.exitCode = 1;
    return { driver: 'local operator CLI', status, result };
  }
  if (command === 'receipt') {
    if (!values.workspace || !values['invocation-id']) throw new Error('Specify --workspace and --invocation-id.');
    const { root, state, hasState } = await historicalWorkspace(values.workspace);
    if (!hasState) throw new Error('No retained state exists for that workspace path.');
    const runtime = await verifyRuntime();
    if (!runtime) throw new Error('The pinned Kujo runtime is required to verify a receipt.');
    const { worker } = await import('../host/gateway.mjs');
    if (!await runtimeUnchanged(runtime)) throw new Error('The Kujo executable changed before receipt export. Rerun Doctor.');
    const result = await worker(runtime.path, 'export_receipt.kujo', { state, repository: root, id: values['invocation-id'] }, { maxOutput: 2097152 });
    if (!result.ok) throw new Error(result.message);
    process.stdout.write(result.receipt_bytes);
    return;
  }
  if (command === 'disable-workspace') {
    if (!values.workspace) throw new Error('Specify --workspace.');
    const { config, state, hasState } = await historicalWorkspace(values.workspace);
    const unchanged = { workspace: 'disabled', receipts: join(state, 'receipts'), changed: false };
    if (!hasState) return unchanged;
    const disabled = await mkdtemp(join(state, '.disabled-'));
    try {
      await rename(config, join(disabled, 'config.json'));
      return { workspace: 'disabled', receipts: join(state, 'receipts'), changed: true };
    } catch (error) {
      await rmdir(disabled);
      if (error.code === 'ENOENT') return unchanged;
      throw error;
    }
  }
  if (command !== 'plan' && command !== 'setup') throw new Error('Unknown command. See bin/kujo-grokbuild help.');
  const integrations = {};
  if (values['lens-browsers'] !== undefined) {
    if (!isAbsolute(values['lens-browsers'])) throw new Error('Lens requires an absolute Playwright browser cache path.');
    integrations.lens_browsers = values['lens-browsers'];
  }
  if (values['foreman-image'] !== undefined) {
    if (!/^(?:[A-Za-z0-9][A-Za-z0-9_./:-]*@)?sha256:[a-f0-9]{64}$/.test(values['foreman-image'])) {
      throw new Error('Foreman requires an immutable local Docker image reference.');
    }
    integrations.foreman_image = values['foreman-image'];
  }
  if (values['packwrite-endpoint'] !== undefined || values['packwrite-model'] !== undefined) {
    const provider = packwriteProvider(values['packwrite-endpoint'], values['packwrite-model']);
    if (!provider) throw new Error('PackWrite requires a literal IPv4 loopback chat-completions URL and model.');
    integrations.packwrite = provider;
  }
  if (values['docker-binary'] !== undefined || values['docker-socket'] !== undefined) {
    if (!isAbsolute(values['docker-binary'] ?? '') || !isAbsolute(values['docker-socket'] ?? '')) {
      throw new Error('Workcell requires absolute paths for both the Docker binary and Unix socket.');
    }
    integrations.docker = { binary: values['docker-binary'], socket: values['docker-socket'] };
  }
  const discovery = JSON.parse(await readOwnedFile(join(plugin, 'manifests/discovery.json'), 1048576, 0o022, 'Packaged discovery index'));
  const catalogAbilities = new Set(discovery.filter(row => row.kind === 'ability').map(row => row.id));
  if (!profiles.includes(values.profile) || !modes.includes(values.mode) ||
      values.ability.some(id => !catalogAbilities.has(id)) ||
      (values.ability.length && values.profile !== 'custom') || (values.observe && values.mode === 'passive')) throw new Error('Invalid profile, mode or custom Ability.');
  let repository;
  if (command === 'setup') {
    if (!values.workspace) throw new Error('Setup requires an operator-selected --workspace.');
    repository = await trustedGitDirectory(resolve(values.workspace));
    if (!await gitUsesCheckout(repository.root)) {
      throw new Error('Git must resolve the selected directory as the checkout root.');
    }
  }
  if (values.profile === 'full') {
    values.ship = values['mcp-core'] = values.foreman = values.tools = true;
  }
  const { reuse, steps } = await plan(values.ship, values['mcp-core'], values.foreman, values.tools);
  const summary = { target, runtime: lock.runtime_version, pinned_runtime_reused: Boolean(reuse),
    download_bytes: steps.reduce((sum, item) => sum + item.pin.bytes, 0),
    artifacts: steps.map(({ pin }) => ({ asset: pin.asset, sha256: pin.sha256 })), os_git: '/usr/bin/git',
    kennel: 'Independent and optional for local review' };
  if (command === 'plan') return summary;
  await privateDirectory(base, true);
  for (const { pin, entry, runtime } of steps) await installArtifact(pin, entry, runtime);
  if ((!reuse || !await runtimeUnchanged(reuse)) && !await verifyRuntime()) {
    throw new Error('Installed Kujo runtime fingerprint could not be verified.');
  }
  const current = await trustedGitDirectory(repository.root);
  if (current.identity !== repository.identity) throw new Error('The Git checkout changed during setup. Reconfirm it and retry.');
  await configure(repository, values, [...new Set(values.ability)], integrations);
  return { ...summary, repository: repository.root, profile: values.profile, mode: values.mode,
    next: 'Reload Grok Build Desktop and invoke kujo_doctor from the selected workspace.' };
}

try {
  const result = await main();
  if (result !== undefined) console.log(JSON.stringify(result, null, 2));
}
catch (error) { console.error(error.message); process.exitCode = 1; }
