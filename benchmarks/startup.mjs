import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { arch, cpus, platform, release } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mcpClient } from '../tests/client.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const launcher = join(root, 'bin/kujo-grokbuild');
const reference = [
  "const { createInterface } = require('node:readline');",
  "createInterface({input:process.stdin}).on('line', line => {",
  "  const msg = JSON.parse(line);",
  "  if (msg.method === 'initialize') console.log(JSON.stringify({jsonrpc:'2.0',id:msg.id,result:{protocolVersion:msg.params.protocolVersion,capabilities:{tools:{listChanged:false}},serverInfo:{name:'kujo-grokbuild',version:'0.1.0'}}}));",
  "});",
].join('\n');
const control = { command: process.execPath, args: ['--input-type=commonjs', '-e', reference] };
const plugin = { command: launcher, args: ['mcp'] };
const measure = async launch => {
  const start = performance.now();
  const client = await mcpClient(root, process.env, [], false, launch);
  const elapsed = performance.now() - start;
  try {
    if (client.init.result?.serverInfo?.name !== 'kujo-grokbuild') throw new Error('Initialize did not complete');
    if (launch === plugin) {
      const { result } = await client.request('tools/list', {});
      if (result?.tools?.length !== 6) throw new Error('Expected the six gateway tools');
    }
  } finally {
    await client.close();
  }
  return Math.round(elapsed * 100) / 100;
};
for (let i = 0; i < 3; i++) {
  await measure(control);
  await measure(plugin);
}
const samples = [];
for (let i = 0; i < 24; i++) {
  const first = await measure(i % 2 === 0 ? control : plugin);
  const second = await measure(i % 2 === 0 ? plugin : control);
  const [baseline_ms, plugin_ms] = i % 2 === 0 ? [first, second] : [second, first];
  samples.push({ baseline_ms, plugin_ms });
}
const sourceDigs = {};
for (const path of ['bin/kujo-grokbuild', 'src/host/mcp.mjs', 'src/host/profiles.mjs']) {
  sourceDigs[path] = createHash('sha256').update(await readFile(join(root, path))).digest('hex');
}
const output = JSON.stringify({
  schema: 'kujo.grokbuild.startup-overhead/v1',
  scope: 'Native MCP launcher from spawn through initialize, paired with a minimal Node stdio initialize response. Grok Build UI overhead is outside this measurement.',
  environment: { platform: platform(), arch: arch(), os: release(), node: process.version, cpu: cpus()[0].model },
  warmup_pairs: 3, target_ms: 100, source_sha256: sourceDigs, samples,
}, null, 2) + '\n';
if (process.argv[2]) await writeFile(process.argv[2], output);
else process.stdout.write(output);
