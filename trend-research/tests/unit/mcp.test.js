import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const server = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mcp', 'server.js');

function rpc(messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [server], { env: { ...process.env, ANTHROPIC_API_KEY: '' } });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('error', reject);
    child.on('close', () => resolve(out.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))));
    for (const m of messages) child.stdin.write(JSON.stringify(m) + '\n');
    child.stdin.end();
  });
}

test('MCP server lists the four tools and answers errors in JSON-RPC form', async () => {
  const replies = await rpc([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'nope' },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'trend_research_run', arguments: { niche: 'x', days: 7 } } },
  ]);
  assert.equal(replies.length, 4, 'notification gets no reply');
  assert.equal(replies[0].result.serverInfo.name, 'trend-research');
  const names = replies[1].result.tools.map((t) => t.name);
  assert.deepEqual(names, ['trend_research_run', 'trend_research_list', 'trend_research_get', 'trend_research_sources']);
  assert.equal(replies[2].error.code, -32601);
  assert.equal(replies[3].result.isError, true, 'invalid input is a tool error, not a protocol error');
  assert.match(replies[3].result.content[0].text, /2 to 80|niche/);
});

test('trend_research_sources returns key status and no key values', async () => {
  const replies = await rpc([
    { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'trend_research_sources', arguments: {} } },
    { jsonrpc: '2.0', id: 2, method: 'ping' },
  ]);
  const call = replies.find((r) => r.id === 1);
  assert.match(call.result.content[0].text, /reddit \(Reddit\): needs key/);
  assert.ok(!JSON.stringify(call).includes('REDDIT_CLIENT_SECRET='), 'no secret values');
});
