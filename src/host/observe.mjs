import { trustedGitDirectory, workspaceConfig, workspaceUnchanged, readRuntime } from './platform.mjs';
import { worker } from './gateway.mjs';

const events = new Map([['sessionStart', 'session_started'], ['sessionEnd', 'session_finished']]);
const reasons = new Set(['completed', 'aborted', 'error', 'window_close', 'user_close']);

async function observe() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 65536) return;
    chunks.push(chunk);
  }
  const data = JSON.parse(Buffer.concat(chunks));
  const event = events.get(data.hook_event_name);
  const session = data.session_id;
  if (!event || typeof session !== 'string' || session.length === 0 || session.length > 128 ||
      data.is_background_agent === true || !Array.isArray(data.workspace_roots) ||
      data.workspace_roots.length !== 1 || typeof data.workspace_roots[0] !== 'string') return;
  const checkout = await trustedGitDirectory(data.workspace_roots[0]);
  const config = await workspaceConfig(checkout);
  if (!config.observe || config.mode === 'passive') return;
  const binary = await readRuntime();
  if (!binary || !await workspaceUnchanged(config)) return;
  const duration = data.duration_ms;
  await worker(binary, 'observe.kujo', {
    state: config.state, event, session,
    status: reasons.has(data.reason) ? data.reason : '',
    duration_ms: Number.isSafeInteger(duration) && duration >= 0 && duration <= 604800000 ? duration : null,
  }, { write: true, timeout: 2500 });
}

try { await observe(); } catch { /* Observations never affect Cursor. */ }
process.stdout.write('{}\n');
