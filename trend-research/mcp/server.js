#!/usr/bin/env node
// MCP server (stdio, JSON-RPC 2.0). Exposes the same research engine as the dashboard to MCP clients.
// No SDK dependency: the protocol subset used here is initialize, tools/list, tools/call and ping.
// Run with: node mcp/server.js   (uses the same data/reports library as the web app)
import readline from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog, SOURCE_IDS } from '../src/sources/index.js';
import { runResearch } from '../src/research.js';
import { createStore } from '../src/store.js';
import { toMarkdown } from '../src/export.js';
import { validateResearchInput } from '../src/server.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const store = createStore(path.join(here, '..', 'data', 'reports'));
const PROTOCOL_VERSION = '2024-11-05';

const TOOLS = [
  {
    name: 'trend_research_run',
    description: 'Run a trend research pass for a niche over the last 7, 14 or 30 days. Collects public posts from the selected platforms, ranks recurring topics with transparent scores, and saves the report to the library. Returns a summary and the report id. Platforms without keys or with blocked networks are reported, not guessed.',
    inputSchema: {
      type: 'object',
      properties: {
        niche: { type: 'string', minLength: 2, maxLength: 80, description: 'Niche, keyword or topic, e.g. "home espresso".' },
        days: { type: 'integer', enum: [7, 14, 30], description: 'Research period in days.' },
        platforms: { type: 'array', items: { type: 'string', enum: SOURCE_IDS }, description: 'Platform ids. Defaults to all.' },
        ai: { type: 'boolean', description: 'Add AI-written hooks. Requires ANTHROPIC_API_KEY on the server. Default false.' },
      },
      required: ['niche', 'days'],
      additionalProperties: false,
    },
  },
  {
    name: 'trend_research_list',
    description: 'List saved trend research reports, newest first, with niche, period, top topic and source status.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'trend_research_get',
    description: 'Get one saved report. format "summary" returns a readable digest, "markdown" the full report, "json" the raw data.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Report id from trend_research_run or trend_research_list.' },
        format: { type: 'string', enum: ['summary', 'markdown', 'json'], default: 'summary' },
      },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'trend_research_sources',
    description: 'List supported platforms, the metrics each one provides, whether it has a prior-period baseline, and which API keys are required and whether they are set. Key values are never returned.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

function summaryText(report) {
  const lines = [
    `Trend research: ${report.niche} (${report.days} days, ${report.summary.windowLabel})`,
    `Report id: ${report.id}`,
    `Items: ${report.summary.recentItemCount} recent${report.summary.priorItemCount ? `, ${report.summary.priorItemCount} in the prior period` : ''}.`,
    '',
    'Sources:',
    ...report.platformStats.map((s) => `- ${s.label}: ${s.status}${s.status === 'ok' ? `, ${s.recentCount} items` : ` (${s.reason})`}`),
    '',
    'Top topics (score 0-100, see methodology in the report):',
    ...report.topics.slice(0, 8).map((t) => `- ${t.term}: ${t.score} (${t.confidence} confidence; ${t.recentCount} recent, ${t.priorCount ?? 'no baseline'} prior)`),
  ];
  if (report.questions.length) {
    lines.push('', 'Popular questions:', ...report.questions.slice(0, 5).map((q) => `- ${q.title} ${q.sourceUrl}`));
  }
  if (report.notices.length) lines.push('', 'Notices:', ...report.notices.map((n) => `- ${n}`));
  return lines.join('\n');
}

async function callTool(name, args = {}) {
  if (name === 'trend_research_run') {
    const parsed = validateResearchInput(args);
    if (!parsed.ok) throw new Error(parsed.errors.join(' '));
    const report = await runResearch(parsed.value, { env: process.env });
    await store.save(report);
    return { content: [{ type: 'text', text: summaryText(report) }], structuredContent: { reportId: report.id, topTopic: report.summary.topTopic } };
  }
  if (name === 'trend_research_list') {
    const reports = await store.list();
    const text = reports.length
      ? reports.map((r) => `${r.id}  ${r.createdAt.slice(0, 10)}  ${r.niche} (${r.days}d)  top: ${r.topTopic ?? 'none'}`).join('\n')
      : 'No saved reports yet. Run trend_research_run first.';
    return { content: [{ type: 'text', text }], structuredContent: { reports } };
  }
  if (name === 'trend_research_get') {
    const report = await store.get(String(args.id || ''));
    if (!report) throw new Error(`No report with id ${args.id}. Use trend_research_list to see saved ids.`);
    const format = args.format || 'summary';
    if (format === 'markdown') return { content: [{ type: 'text', text: toMarkdown(report) }] };
    if (format === 'json') return { content: [{ type: 'text', text: JSON.stringify(report, null, 2) }] };
    return { content: [{ type: 'text', text: summaryText(report) }], structuredContent: { reportId: report.id } };
  }
  if (name === 'trend_research_sources') {
    const lines = catalog(process.env).map((c) => `- ${c.id} (${c.label}): ${c.configured ? 'ready' : 'needs key'}; prior-period baseline ${c.supportsPriorWindow ? 'yes' : 'no'}. ${c.keys.howTo}`);
    return { content: [{ type: 'text', text: lines.join('\n') }], structuredContent: { sources: catalog(process.env) } };
  }
  throw Object.assign(new Error(`Unknown tool: ${name}`), { code: -32602 });
}

function reply(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

async function handle(msg) {
  const { id, method, params } = msg;
  const isRequest = id !== undefined;
  if (!isRequest) return; // notifications (for example notifications/initialized) need no reply
  try {
    if (method === 'initialize') {
      return reply({ jsonrpc: '2.0', id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: { name: 'trend-research', version: '1.0.0' } } });
    }
    if (method === 'ping') return reply({ jsonrpc: '2.0', id, result: {} });
    if (method === 'tools/list') return reply({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    if (method === 'tools/call') {
      try {
        const result = await callTool(params?.name, params?.arguments || {});
        return reply({ jsonrpc: '2.0', id, result });
      } catch (err) {
        if (err.code === -32602) return reply({ jsonrpc: '2.0', id, error: { code: -32602, message: err.message } });
        // Tool failures are returned as tool results with isError so the model can read and act on them.
        return reply({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true } });
      }
    }
    return reply({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (err) {
    return reply({ jsonrpc: '2.0', id, error: { code: -32603, message: err.message } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return reply({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
  handle(msg);
});
