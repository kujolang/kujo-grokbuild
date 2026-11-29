import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const mode = process.argv[2];
if (!['--check', '--write'].includes(mode)) throw new Error('Use --check or --write.');
for (const name of readdirSync('src/kujo')) {
  if (name.endsWith('.kujo')) execFileSync('kujo', ['format', mode, 'src/kujo/' + name], { stdio: 'inherit' });
}
