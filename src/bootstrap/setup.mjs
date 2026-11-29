import { verifySourceTree } from '../host/source-integrity.mjs';
import { configureCli } from './cli-config.mjs';
import { execFile } from 'node:child_process';
import { cp, lstat, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import {
  artifactDirectory, base, fileDigest, localIds, lock, modes, plugin, privateDirectory,
  profiles, readRuntime, runtimeUnchanged, safePath, sourceEntries, sourceState, target, trustedGitDirectory, verifyRuntime, workspacePaths,
} from '../host/platform.mjs';

const run = promisify(execFile);
const upstream = { PATH: safePath, LANG: 'C' };
const payload = ['.cursor-plugin', 'assets', 'bin', 'commands', 'rules', 'skills', 'manifests',
  'src', 'specialists', 'observer', 'mcp.json', 'LICENSE', 'README.md', 'docs', 'demos', 'benchmarks'];

async function download(stage, pin) {
  const archive = join(stage, pin.asset);
  const offline = process.env.KUJO_CURSOR_OFFLINE_ARTIFACTS;
  if (offline) {
    const source = join(resolve(offline), pin.asset);
    if (!(await lstat(source)).isFile()) throw new Error(`Missing offline artifact: ${pin.asset}`);
    await cp(source, archive, { errorOnExist: true, force: false });
  } else {
    await run('/usr/bin/curl', ['-q', '--proto', '=https', '--proto-redir', '=https', '--fail',
      '--location', '--silent', '--show-error', '--max-time', '120', '--max-filesize', String(pin.bytes),
      '--output', archive, pin.url], { timeout: 125000, env: upstream });
  }
  if ((await lstat(archive)).size !== pin.bytes || await fileDigest(archive) !== pin.sha256) {
    throw new Error(`Dependency integrity check failed for ${pin.asset}.`);
  }
  return archive;
}

async function matchesArtifact(root, pin, entry, runtime) {
  const path = join(root, entry);
  if (!(await lstat(path)).isFile()) return false;
  return runtime ? await fileDigest(path) === pin.binary_sha256 : verifySourceTree(root, pin);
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

async function plan(ship) {
  const pin = lock.runtimes[target];
  if (!pin) throw new Error(`Unsupported local execution target: ${target}.`);
  const sources = Object.entries(sourceEntries).filter(([repo]) => repo !== 'shipcheck' || ship);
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

async function configure({ root, identity }, values, custom) {
  await privateDirectory(join(base, 'workspaces'), true);
  const paths = workspacePaths(root);
  await privateDirectory(paths.state, true);
  for (const sub of ['receipts', 'home', 'audit', 'observations']) await privateDirectory(join(paths.state, sub), true);
  const staged = await mkdtemp(join(paths.state, '.config-'));
  try {
    const config = { schema: 'kujo.cursor.workspace/v2', repository: root, workspace_identity: identity,
      profile: values.profile, mode: values.mode, ship: values.ship, observe: values.observe, custom };
    const file = join(staged, 'config.json');
    await writeFile(file, JSON.stringify(config, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    await rename(file, paths.config);
  } finally {
    await rm(staged, { recursive: true, force: true });
  }
}

async function installPlugin(selection, agents) {
  const parent = join(homedir(), '.cursor', 'plugins', 'local');
  const destination = join(parent, 'kujo-' + selection);
  await lstat(destination).then(
    () => { throw new Error('Kujo Cursor already exists in local plugins. Move the previous folder aside before updating.'); },
    error => { if (error.code !== 'ENOENT') throw error; },
  );
  await mkdir(parent, { recursive: true, mode: 0o700 });
  for (const folder of [dirname(parent), parent]) {
    const dir = await lstat(folder);
    if (!dir.isDirectory() || dir.uid !== process.getuid?.() || (dir.mode & 0o022)) {
      throw new Error('Cursor local plugin folders must be owner-controlled directories.');
    }
  }
  const stage = await mkdtemp(join(dirname(parent), '.kujo-cursor-'));
  try {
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
    await rename(stage, destination);
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
  return { installed: destination, next: 'Reload Cursor and inspect the components in Customize.' };
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const { values } = parseArgs({ args, options: {
    workspace: { type: 'string' }, 'invocation-id': { type: 'string' }, profile: { type: 'string', default: 'essentials' },
    mode: { type: 'string', default: 'passive' }, ability: { type: 'string', multiple: true, default: [] },
    ship: { type: 'boolean', default: false }, observe: { type: 'boolean', default: false }, agent: { type: 'string', multiple: true, default: [] },
  } });
  if (!command || command === 'help') {
    return { commands: ['plan [--ship]', 'setup --workspace /absolute/trusted/repo [--ship] [--profile essentials]',
      'setup --workspace /absolute/trusted/repo --profile custom --ability ABILITY_ID', 'install-plugin',
      'demo --workspace /absolute/trusted/repo', 'receipt --workspace /absolute/trusted/repo --invocation-id ID', 'disable-workspace --workspace /absolute/trusted/repo', 'register-cli', 'unregister-cli', 'install-specialists [--agent code-reviewer]', 'install-observer'] };
  }
  if (['install-plugin', 'install-specialists', 'install-observer'].includes(command)) {
    return installPlugin(command === 'install-plugin' ? 'cursor' : command.slice(8), values.agent);
  }
  if (command === 'register-cli' || command === 'unregister-cli') {
    return configureCli(plugin, command === 'unregister-cli');
  }
  if (command === 'demo') {
    if (!values.workspace) throw new Error('Specify --workspace.');
    const { root } = await trustedGitDirectory(resolve(values.workspace));
    const { createGateway } = await import('../host/gateway.mjs');
    const invoke = createGateway();
    const roots = [{ uri: pathToFileURL(root).href }];
    const status = await invoke('kujo_status', {}, roots, () => false);
    const result = await invoke('kujo_execute', { id: localIds[0], input: {} }, roots, () => false);
    if (!result.ok) process.exitCode = 1;
    return { driver: 'local operator CLI', status, result };
  }
  if (command === 'receipt') {
    if (!values.workspace || !values['invocation-id']) throw new Error('Specify --workspace and --invocation-id.');
    const { root } = await trustedGitDirectory(resolve(values.workspace));
    await privateDirectory(base);
    await privateDirectory(join(base, 'workspaces'));
    const { state } = workspacePaths(root);
    await privateDirectory(state);
    const binary = await readRuntime();
    if (!binary) throw new Error('The pinned Kujo runtime is required to verify a receipt.');
    const { worker } = await import('../host/gateway.mjs');
    const result = await worker(binary, 'export_receipt.kujo', { state, repository: root, id: values['invocation-id'] }, { maxOutput: 2097152 });
    if (!result.ok) throw new Error(result.message);
    process.stdout.write(result.receipt_bytes);
    return;
  }
  if (command === 'disable-workspace') {
    if (!values.workspace) throw new Error('Specify --workspace.');
    await privateDirectory(base);
    await privateDirectory(join(base, 'workspaces'));
    const { root } = await trustedGitDirectory(resolve(values.workspace));
    const { config, state } = workspacePaths(root);
    await privateDirectory(state);
    const disabled = await mkdtemp(join(state, '.disabled-'));
    await rename(config, join(disabled, 'config.json'));
    return { workspace: 'disabled', receipts: join(state, 'receipts') };
  }
  if (command !== 'plan' && command !== 'setup') throw new Error('Unknown command. See bin/kujo-cursor help.');
  if (!profiles.includes(values.profile) || !modes.includes(values.mode) ||
      values.ability.some(id => !localIds.includes(id)) ||
      (values.ability.length && values.profile !== 'custom') || (values.observe && values.mode === 'passive')) throw new Error('Invalid profile, mode or custom Ability.');
  let repository;
  if (command === 'setup') {
    if (!values.workspace) throw new Error('Setup requires an operator-selected --workspace.');
    repository = await trustedGitDirectory(resolve(values.workspace));
  }
  const { reuse, steps } = await plan(values.ship);
  const summary = { target, runtime: lock.runtime_version, pinned_runtime_reused: Boolean(reuse),
    download_bytes: steps.reduce((sum, item) => sum + item.pin.bytes, 0),
    artifacts: steps.map(({ pin }) => ({ asset: pin.asset, sha256: pin.sha256 })), os_git: '/usr/bin/git',
    kennel: 'Independent and optional for local review' };
  if (command === 'plan') return summary;
  await run('/usr/bin/git', ['--version'], { env: upstream, timeout: 5000 });
  await privateDirectory(base, true);
  for (const { pin, entry, runtime } of steps) await installArtifact(pin, entry, runtime);
  if ((!reuse || !await runtimeUnchanged(reuse)) && !await verifyRuntime()) {
    throw new Error('Installed Kujo runtime fingerprint could not be verified.');
  }
  const current = await trustedGitDirectory(repository.root);
  if (current.identity !== repository.identity) throw new Error('The Git checkout changed during setup. Reconfirm it and retry.');
  await configure(repository, values, [...new Set(values.ability)]);
  return { ...summary, repository: repository.root, profile: values.profile, mode: values.mode,
    next: 'Reload Cursor and invoke kujo_doctor from the selected workspace.' };
}

try {
  const result = await main();
  if (result !== undefined) console.log(JSON.stringify(result, null, 2));
}
catch (error) { console.error(error.message); process.exitCode = 1; }
