import { once } from 'node:events';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { profiles } from './profiles.mjs';

const launchArgs = process.argv.slice(2);
if (launchArgs.length && (launchArgs.length !== 2 || launchArgs[0] !== '--workspace' || !isAbsolute(launchArgs[1]))) {
  process.stderr.write('Expected an optional absolute --workspace path from the MCP registration.\n');
  process.exit(1);
}
const launchRoots = launchArgs.length ? [{ uri: pathToFileURL(launchArgs[1]).href }] : null;
let gateway;
const utf8 = new TextDecoder('utf-8', { fatal: true });
const MAX_FRAME = 65536;
const MAX_RESULT = 49152;
const versions = new Set(['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']);
const str = (maxLength = 160) => ({ type: 'string', maxLength });
const int = (maximum, minimum = 0) => ({ type: 'integer', minimum, maximum });
const enumeration = items => ({ type: 'string', enum: items });
const dict = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });
const tool = (name, description, schema, readOnlyHint = true) => ({
  name, description, inputSchema: schema, annotations: { readOnlyHint, openWorldHint: false },
});
const tools = [
  tool('kujo_discover', 'Search Kujo Abilities, agents, skills, workflows and factories. Returns compact paged metadata.',
    dict({ query: str(), kind: enumeration(['ability', 'agent', 'skill', 'workflow', 'factory', 'host-capability']),
      category: str(80), profile: enumeration(profiles), offset: int(10000), limit: int(25, 1) })),
  tool('kujo_inspect', 'Inspect a capability and its canonical contract without executing it.', dict({ id: str() }, ['id'])),
  tool('kujo_execute', 'Execute a supported Ability in the operator-bound local workspace. Inspect first. Product verdict and invocation status are distinct.',
    dict({ id: str(), input: { type: 'object' } }, ['id', 'input']), false),
  tool('kujo_status', 'Show current profile, mode, workspace binding and local readiness.', dict({})),
  tool('kujo_receipts', 'Look up one invocation or page through retained evidence and verify its byte digest.',
    dict({ invocation_id: str(50), ability: str(), after: str(255), limit: int(25, 1) })),
  tool('kujo_doctor', 'Check dependencies and get workspace setup instructions.', dict({})),
];
const schemas = new Map(tools.map(item => [item.name, item.inputSchema]));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isId = value => typeof value === 'string' && value.length <= 160 || Number.isSafeInteger(value);
const validTypes = {
  object, string: value => typeof value === 'string', integer: Number.isSafeInteger,
};

function valid(schema, value) {
  if (!validTypes[schema.type](value)) return false;
  if (schema.type === 'object' && schema.properties) {
    return schema.required.every(key => Object.hasOwn(value, key)) &&
      Object.entries(value).every(([key, item]) => Object.hasOwn(schema.properties, key) && valid(schema.properties[key], item));
  }
  if (schema.type === 'string') return schema.enum?.includes(value) ?? value.length <= schema.maxLength;
  if (schema.type === 'integer') return value >= schema.minimum && value <= schema.maximum;
  return true;
}

const active = new Map();
let initialized = false;
let disconnected = false;
let supportsRoots = false;
let pendingRoots;
let sequence = 0;
let rootsGeneration = 0;
const write = payload => !disconnected && process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...payload }) + '\n');
const reply = (id, result) => write({ id, result });
const error = (id, code, message) => write({ id, error: { code, message } });

function disconnect() {
  disconnected = true;
  for (const job of active.values()) job.cancelled = true;
  pendingRoots?.resolve(null);
}

process.stdout.on('error', err => {
  disconnect();
  process.stdin.destroy();
  if (err.code !== 'EPIPE') {
    process.exitCode = 1;
    process.stderr.write('Kujo for Grok Build MCP output stream failed.\n');
  }
});

function toolResult(id, result) {
  let encoded = JSON.stringify(result);
  const bytes = Buffer.byteLength(encoded);
  // Encoded JSON contains no literal control characters. Its enclosing
  // JSON string adds two quotes and at most one byte per existing byte.
  if (bytes + 2 > MAX_RESULT ||
      (2 * bytes + 2 > MAX_RESULT && Buffer.byteLength(JSON.stringify(encoded)) > MAX_RESULT)) {
    result = { ok: false, code: 'result_limit', message: 'Result exceeds the MCP response budget. Use narrower inspection.' };
    encoded = JSON.stringify(result);
  }
  reply(id, { content: [{ type: 'text', text: encoded }], isError: result.ok !== true });
}

function requestRoots() {
  if (launchRoots) return Promise.resolve(launchRoots);
  if (!supportsRoots) return Promise.resolve(null);
  if (pendingRoots) return pendingRoots.promise;
  const id = `kujo-roots-${++sequence}`;
  let finish;
  const promise = new Promise(resolve => { finish = resolve; });
  const timer = setTimeout(() => pendingRoots?.id === id && pendingRoots.resolve(null), 2000);
  pendingRoots = { id, promise, resolve(roots) { clearTimeout(timer); pendingRoots = undefined; finish(roots); } };
  write({ id, method: 'roots/list', params: {} });
  return promise;
}

async function call(id, params) {
  const schema = schemas.get(params.name);
  const args = Object.hasOwn(params, 'arguments') ? params.arguments : {};
  if (!schema || !valid(schema, args)) return error(id, -32602, 'Invalid tool name or arguments');
  if (active.size >= 4) return error(id, -32000, 'Gateway busy');
  const job = { cancelled: false };
  const generation = rootsGeneration;
  active.set(id, job);
  try {
    const roots = await requestRoots();
    if (job.cancelled) return;
    const invoke = await (gateway ||= import('./gateway.mjs').then(module => module.createGateway()));
    const result = await invoke(params.name, args, roots, () => job.cancelled, () => generation !== rootsGeneration);
    if (result.ok && ['kujo_status', 'kujo_doctor'].includes(params.name)) {
      result.root_source = launchRoots ? 'project_registration' : 'mcp_roots';
    }
    if (!job.cancelled) toolResult(id, result);
  } catch {
    if (!job.cancelled) toolResult(id, { ok: false, code: 'gateway_unavailable', message: 'Unable to access the configured Kujo installation. Use kujo_doctor.' });
  } finally {
    active.delete(id);
  }
}

function accept(frame) {
  let msg;
  try { msg = JSON.parse(utf8.decode(frame)); }
  catch { return error(null, -32700, 'Malformed JSON'); }
  if (!object(msg) || msg.jsonrpc !== '2.0') return error(null, -32600, 'Invalid JSON-RPC envelope');
  if (typeof msg.method !== 'string') {
    if (pendingRoots && msg.id === pendingRoots.id && !Object.hasOwn(msg, 'method')) {
      const hasResult = Object.hasOwn(msg, 'result');
      const hasError = Object.hasOwn(msg, 'error');
      if (hasResult && !hasError && Array.isArray(msg.result?.roots)) pendingRoots.resolve(msg.result.roots);
      if (hasError && !hasResult && object(msg.error) &&
          Number.isSafeInteger(msg.error.code) && typeof msg.error.message === 'string') pendingRoots.resolve(null);
    }
    return;
  }
  const { id, method, params = {} } = msg;
  const hasId = Object.hasOwn(msg, 'id');
  if (hasId && !isId(id)) return error(null, -32600, 'Invalid request id');
  if (!object(params)) return hasId && error(id, -32602, 'Expected object params');
  if (method === 'notifications/roots/list_changed' && !hasId && supportsRoots && !launchRoots) {
    rootsGeneration++;
    pendingRoots?.resolve(null);
    return;
  }
  if (method === 'notifications/cancelled' && !hasId) {
    const job = active.get(params.requestId);
    if (job) job.cancelled = true;
    return;
  }
  if (!hasId) return;
  if (active.has(id)) return error(null, -32600, 'Request id already in use');
  if (method === 'initialize' && !initialized) {
    if (typeof params.protocolVersion !== 'string' || !object(params.capabilities)) {
      return error(id, -32602, 'Expected MCP protocol version and client capabilities');
    }
    supportsRoots = object(params.capabilities.roots);
    initialized = true;
    return reply(id, {
      protocolVersion: versions.has(params.protocolVersion) ? params.protocolVersion : '2025-11-25',
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'kujo-grokbuild', version: '0.1.0' },
    });
  }
  if (!initialized) return error(id, -32000, 'Initialize the server first');
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') return reply(id, { tools });
  if (method === 'tools/call') return void call(id, params);
  return error(id, -32601, 'Method not found');
}

const frame = Buffer.alloc(MAX_FRAME);
let used = 0;
let discarding = false;
try {
  for await (const chunk of process.stdin) {
    let start = 0;
    while (start < chunk.length) {
      const newline = chunk.indexOf(10, start);
      const stop = newline === -1 ? chunk.length : newline;
      const length = stop - start;
      if (!discarding && used + length > MAX_FRAME) {
        error(null, -32600, 'MCP request exceeded 64 KiB');
        discarding = true;
      }
      if (!discarding) {
        chunk.copy(frame, used, start, stop);
        used += length;
      }
      if (newline === -1) break;
      if (!discarding && used) accept(frame.subarray(0, used));
      if (process.stdout.writableNeedDrain) await once(process.stdout, 'drain');
      used = 0;
      discarding = false;
      start = stop + 1;
    }
    if (process.stdout.writableNeedDrain) await once(process.stdout, 'drain');
  }
} catch (err) {
  if (!disconnected || !['EPIPE', 'ERR_STREAM_PREMATURE_CLOSE'].includes(err.code)) throw err;
} finally {
  disconnect();
}
