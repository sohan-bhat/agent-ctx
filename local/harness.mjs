import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PLUGIN = join(ROOT, 'plugins', 'claude-code');
export const BIN = process.env.E2E_CLAUDE_BIN ?? join(homedir(), '.local', 'bin', 'claude');
export const NODE_DIR = dirname(process.execPath);
export const OWN = ['recall', 'checkpoint', 'handoff', 'rule'].flatMap((tool) => [`mcp__plugin_agent-ctx_agent-ctx__${tool}`, `mcp__agent-ctx__${tool}`]);

export function sqlite(file) {
  const emit = process.emitWarning;
  process.emitWarning = () => undefined;
  try {
    const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
    return new DatabaseSync(file);
  } finally {
    process.emitWarning = emit;
  }
}

export function tree(dir) {
  const out = {};
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    const file = join(entry.parentPath, entry.name);
    out[relative(dir, file) + (entry.isDirectory() ? '/' : '')] = entry.isDirectory() ? '' : readFileSync(file).toString('base64');
  }
  return out;
}

export function median(values) {
  const sorted = [...values].sort((x, y) => x - y);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
}

export function workspace(TMP) {
  const spent = [];
  const guard = (path) => {
    if (!path.startsWith(TMP)) throw new Error(`${path} lies outside the temp folder`);
    return path;
  };

  function rows(ctx, query, ...args) {
    const db = sqlite(join(guard(ctx), 'memory.db'));
    try {
      return db.prepare(query).all(...args).map((r) => ({ ...r }));
    } finally {
      db.close();
    }
  }

  function copy(name, label, ctx) {
    const dir = join(TMP, name);
    cpSync(PLUGIN, dir, { recursive: true });
    const manifest = join(dir, '.claude-plugin', 'plugin.json');
    const m = JSON.parse(readFileSync(manifest, 'utf8'));
    const server = m.mcpServers['agent-ctx'];
    server.args = server.args.map((a) => (a === 'claude-code' ? label : a));
    server.env = { AGENT_CTX_HOME: guard(ctx) };
    writeFileSync(manifest, `${JSON.stringify(m, null, 2)}\n`);
    const hooks = join(dir, 'hooks', 'hooks.json');
    const text = readFileSync(hooks, 'utf8').replaceAll('"command": "node ', `"command": "AGENT_CTX_HOME='${ctx}' node `).replaceAll('--agent claude-code', `--agent ${label}`);
    writeFileSync(hooks, text);
    return dir;
  }

  function project(name, files = {}) {
    const dir = join(TMP, 'work', name);
    mkdirSync(dir, { recursive: true });
    for (const [file, body] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), body);
    }
    return dir;
  }

  async function claude(name, o) {
    const settings = join(TMP, 'settings.json');
    if (!existsSync(settings)) writeFileSync(settings, JSON.stringify({ autoMemoryEnabled: false }));
    const args = ['-p', o.prompt, '--model', o.model ?? 'haiku', '--output-format', 'stream-json', '--verbose', '--include-hook-events', '--no-session-persistence', '--settings', settings, '--setting-sources', 'project', ...(o.plugin ? ['--plugin-dir', o.plugin] : []), '--allowedTools', o.tools.join(','), ...(o.deny?.length ? ['--disallowedTools', o.deny.join(',')] : [])];
    const keep = Object.fromEntries(['USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG', 'TERM', 'ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN'].flatMap((k) => (process.env[k] === undefined ? [] : [[k, process.env[k]]])));
    const env = { ...keep, HOME: homedir(), PATH: `${NODE_DIR}:/usr/bin:/bin`, AGENT_CTX_HOME: guard(o.ctx), DISABLE_TELEMETRY: '1', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', ENABLE_CLAUDEAI_MCP_SERVERS: 'false' };
    const started = Date.now();
    const child = spawn(o.bin ?? BIN, args, { cwd: guard(o.cwd), env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    let timedOut = false;
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, o.timeout ?? 240000);
    const code = await new Promise((done) => child.on('close', done));
    clearTimeout(timer);
    const ms = Date.now() - started;
    const log = o.log ?? join(TMP, `${name}.jsonl`);
    mkdirSync(dirname(log), { recursive: true });
    writeFileSync(log, out);
    const events = out.split('\n').filter(Boolean).flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
    const results = events.filter((e) => e.type === 'result');
    const cost = results.reduce((n, r) => n + (r.total_cost_usd ?? 0), 0);
    spent.push({ name, cost });
    const usage = Object.fromEntries(['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'].map((k) => [k, results.reduce((n, r) => n + (r.usage?.[k] ?? 0), 0)]));
    const uses = events.flatMap((e) => (e.type === 'assistant' ? (e.message?.content ?? []).filter((c) => c.type === 'tool_use') : []));
    const answers = new Map(events.flatMap((e) => (e.type === 'user' ? (e.message?.content ?? []).filter((c) => c.type === 'tool_result').map((c) => [c.tool_use_id, Array.isArray(c.content) ? c.content.map((x) => x.text ?? '').join('') : String(c.content ?? '')]) : [])));
    const init = events.find((e) => e.type === 'system' && e.subtype === 'init');
    return {
      code,
      err,
      cost,
      ms,
      timedOut,
      usage,
      results,
      reply: results.map((r) => String(r.result ?? '')).join('\n'),
      calls: uses.map((u) => ({ tool: u.name.replace(/^mcp__(plugin_agent-ctx_)?agent-ctx__/, 'agent-ctx '), input: u.input, answer: answers.get(u.id) ?? '' })),
      servers: (init?.mcp_servers ?? []).map((s) => `${s.name} ${s.status}`),
      hooks: events.filter((e) => e.type === 'system' && e.subtype === 'hook_response'),
      raw: out,
    };
  }

  return { spent, guard, rows, copy, project, claude };
}
