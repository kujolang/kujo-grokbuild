import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, rename, rm, rmdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const project = fileURLToPath(new URL('../', import.meta.url));
const fields = ['.cursor-plugin', 'assets', 'bin', 'commands', 'manifests', 'rules', 'skills',
  'specialists', 'observer', 'src', 'mcp.json', 'LICENSE', 'README.md', 'CHANGELOG.md', 'SECURITY.md', 'CONTRIBUTING.md', 'AGENTS.md', 'docs', 'demos', 'benchmarks', 'scripts', 'tests', 'package.json'];
const git = (...args) => execFileSync('git', args, { cwd: project, maxBuffer: 32 * 1024 * 1024 });
const digest = buffer => createHash('sha256').update(buffer).digest('hex');
const commit = git('rev-parse', 'HEAD').toString().trim();
const manifest = JSON.parse(git('show', `${commit}:.cursor-plugin/plugin.json`));
const dependencies = JSON.parse(git('show', `${commit}:manifests/dependencies.json`));
if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+(?:-[\da-z.-]+)?(?:\+[\da-z.-]+)?$/i.test(manifest.version)) {
  throw new Error('Invalid release version in the committed plugin manifest.');
}
const out = join(project, 'dist');
await mkdir(out, { recursive: true });
if (!(await lstat(out)).isDirectory()) throw new Error('dist must be a real directory in this repository.');
const lockPath = join(out, '.package-lock');
try {
  await mkdir(lockPath, { mode: 0o700 });
} catch (err) {
  if (err.code === 'EEXIST') throw new Error('A package build or interrupted build holds dist/.package-lock.');
  throw err;
}
let stage;
try {
  const archive = `kujo-grokbuild-${manifest.version}.tar.gz`;
  const tar = git('archive', '--format=tar', '--prefix=kujo-grokbuild/', commit, '--', ...fields);
  const bytes = gzipSync(tar, { level: 9 });
  const archiveHash = digest(bytes);
  const provenance = JSON.stringify({
    schema: 'kujo.grokbuild.release-provenance/v1', repository: 'kujolang/kujo-grokbuild',
    commit, archive, sha256: archiveHash, bytes: bytes.length, dependencies,
  }, null, 2) + '\n';
  const sums = `${archiveHash}  ${archive}\n${digest(provenance)}  provenance.json\n`;
  stage = await mkdtemp(join(out, '.package-stage-'));
  const files = [[archive, bytes], ['provenance.json', provenance], ['SHA256SUMS', sums]];
  for (const [file, content] of files) await writeFile(join(stage, file), content, { flag: 'wx' });
  // Publish checksums last. Readers verify the hashes before using a release set.
  for (const [file] of files) await rename(join(stage, file), join(out, file));
  console.log(archive, commit, bytes.length);
} finally {
  if (stage) await rm(stage, { recursive: true, force: true });
  await rmdir(lockPath);
}
