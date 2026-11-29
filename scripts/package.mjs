import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const project = fileURLToPath(new URL('../', import.meta.url));
const fields = ['.cursor-plugin', 'assets', 'bin', 'commands', 'manifests', 'rules', 'skills',
  'specialists', 'observer', 'src', 'mcp.json', 'LICENSE', 'README.md', 'CHANGELOG.md', 'SECURITY.md', 'CONTRIBUTING.md', 'AGENTS.md', 'docs', 'demos', 'benchmarks', 'scripts', 'tests', 'package.json'];
const git = (...args) => execFileSync('git', args, { cwd: project, maxBuffer: 32 * 1024 * 1024 });
const digest = buffer => createHash('sha256').update(buffer).digest('hex');
const commit = git('rev-parse', 'HEAD').toString().trim();
const manifest = JSON.parse(git('show', `${commit}:.cursor-plugin/plugin.json`));
const dependencies = JSON.parse(git('show', `${commit}:manifests/dependencies.json`));
const out = join(project, 'dist');
await mkdir(out, { recursive: true });
const archive = `kujo-cursor-${manifest.version}.tar.gz`;
const tar = git('archive', '--format=tar', '--prefix=kujo-cursor/', commit, '--', ...fields);
const bytes = gzipSync(tar, { level: 9 });
await writeFile(join(out, archive), bytes);
await writeFile(join(out, 'provenance.json'), JSON.stringify({
  schema: 'kujo.cursor.release-provenance/v1', repository: 'kujolang/kujo-cursor',
  commit, archive, sha256: digest(bytes), bytes: bytes.length, dependencies,
}, null, 2) + '\n');
const sums = [];
for (const file of [archive, 'provenance.json']) sums.push(`${digest(await readFile(join(out, file)))}  ${file}`);
await writeFile(join(out, 'SHA256SUMS'), sums.join('\n') + '\n');
console.log(archive, commit, bytes.length);
