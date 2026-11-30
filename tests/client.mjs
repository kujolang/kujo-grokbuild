import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

export async function mcpClient(plugin, env, roots = [], advertise = true, launch = {}) {
  const server = spawn(launch.command ?? process.execPath, launch.args ?? ['src/host/mcp.mjs'], {
    cwd: launch.cwd ?? plugin, env, stdio: ['pipe', 'pipe', 'inherit'],
  });
  const pending = new Map();
  const unsolicited = [];
  let nextId = 0;
  const events = createInterface({ input: server.stdout });
  const send = value => server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...value }) + '\n');
  events.on('line', line => {
    const frame = JSON.parse(line);
    if (frame.method === 'roots/list') {
      if (typeof roots === 'function') return roots(frame.id, send);
      return send({ id: frame.id, result: { roots } });
    }
    const waiter = pending.get(frame.id);
    if (!waiter) { unsolicited.push(frame); return; }
    pending.delete(frame.id);
    waiter(frame);
  });
  const begin = (method, params) => {
    const id = ++nextId;
    const reply = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`Timed out: ${method}`)); }, 45000);
      pending.set(id, value => { clearTimeout(timer); resolve(value); });
      send({ id, method, params });
    });
    return { id, reply, forget: () => { const done = pending.get(id); pending.delete(id); done?.(null); } };
  };
  const request = async (method, params) => (await begin(method, params).reply);
  const init = await request('initialize', { protocolVersion: '2025-11-25',
    capabilities: advertise ? { roots: {} } : {}, clientInfo: { name: 'test', version: '1' } });
  send({ method: 'notifications/initialized' });
  return {
    init, request, begin, send, server, unsolicited,
    call: async (name, args = {}) => {
      const response = await request('tools/call', { name, arguments: args });
      return response.error || JSON.parse(response.result.content[0].text);
    },
    async close() {
      server.stdin.end();
      await once(server, 'exit');
      events.close();
    },
  };
}
