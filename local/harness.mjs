import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, userInfo } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holds } from './src/install.ts';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const PLUGIN = join(ROOT, 'plugins', 'claude-code');
export const BIN = process.env.E2E_CLAUDE_BIN ?? join(homedir(), '.local', 'bin', 'claude');
export const NODE_DIR = dirname(process.execPath);
export const OWN = ['recall', 'checkpoint', 'handoff', 'rule'].flatMap((tool) => [`mcp__plugin_agent-ctx_agent-ctx__${tool}`, `mcp__agent-ctx__${tool}`]);
export const MAIN = join(PLUGIN, 'scripts', 'agent-ctx.mjs');
export const HOOK = join(PLUGIN, 'scripts', 'hook.mjs');

const NAME = 'agent-ctx';
const KEPT = 'write_to_file|replace_file_content|multi_replace_file_content|run_command';
const PLAIN = /^[\w\-./:=@%+,]+$/;
const SECRET = /key|token|secret|password|authorization|credential/i;
const OPENROUTER = 'https://openrouter.ai/api/v1/models';
const LIMIT = /usage limit|limit reached|hit your limit|rate limit|quota|credits|upgrade|payment|billing|top up|allowance|per[- ]day|free (?:plan|tier|usage)|\b402\b|\b429\b/i;
const SIGN_IN = /not logged in|not signed in|log ?in required|please (?:log|sign) ?in|unauthenticated|unauthorized|\b401\b|authentication (?:failed|required)|open(?:ing)? (?:a |your |the )?browser/i;
const CUTS = [
  [/\b(?:sk|rk|pk)-[A-Za-z0-9_-]{16,}/g, '[key cut]'],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,})/g, '[key cut]'],
  [/\bAIza[\w-]{20,}/g, '[key cut]'],
  [/\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/g, '[token cut]'],
  [/\b(Bearer|Basic)\s+[\w.~+/=-]{16,}/g, '$1 [token cut]'],
  [/((?:api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|auth[_-]?token|authorization|secret|password)\\?["']?\s*[:=]\s*\\?["']?)[\w.~+/=-]{12,}/gi, '$1[token cut]'],
  [/[\w.%+-]+@(?!example\.)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g, '[address cut]'],
];

const page = (value) => `${JSON.stringify(value, null, 2)}\n`;
const entry = (label, ctx) => ({ command: process.execPath, args: [MAIN, 'mcp', '--agent', label], env: { AGENT_CTX_HOME: ctx } });
const line = (label, ctx) => `AGENT_CTX_HOME=${plain(ctx)} ${plain(process.execPath)} ${plain(HOOK)} --agent ${label}`;
const pilot = (ctx) => page({ version: 1, hooks: Object.fromEntries(['userPromptSubmitted', 'postToolUse', 'agentStop'].map((event) => [event, [{ type: 'command', bash: `${line('copilot', ctx)} --event ${event}`, timeoutSec: 5 }]])) });

function kiro(ctx) {
  const action = { type: 'command', command: line('kiro', ctx) };
  return page({ version: 'v1', hooks: [{ name: NAME, trigger: 'UserPromptSubmit', action, timeout: 5 }, { name: `${NAME}-tool`, trigger: 'PostToolUse', matcher: 'write', action, timeout: 5 }, { name: `${NAME}-stop`, trigger: 'Stop', action, timeout: 5 }] });
}

function loose(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function plain(path) {
  if (!PLAIN.test(path)) throw new Error(`${path} needs quotes in a shell command`);
  return path;
}

export function scrub(text) {
  const name = userInfo().username.replace(/[^\w]/g, '');
  let out = String(text).split(homedir()).join('~');
  if (name.length > 2) out = out.replace(new RegExp(`\\b${name}\\b`, 'gi'), '[name cut]');
  for (const [from, to] of CUTS) out = out.replace(from, to);
  return out;
}

export const AGENTS = {
  antigravity: {
    name: 'Antigravity',
    bin: join(homedir(), '.local', 'bin', 'agy'),
    how: 'server and hooks in .agents of the project',
    list: ['mcp', 'list'],
    attach(ctx) {
      const run = (event) => ({ type: 'command', command: `${line('antigravity', ctx)} --event ${event}` });
      const hooks = { PreInvocation: [run('PreInvocation')], PostToolUse: [{ matcher: KEPT, hooks: [run('PostToolUse')] }], Stop: [run('Stop')] };
      return { files: { '.agents/mcp_config.json': page({ mcpServers: { [NAME]: entry('antigravity', ctx) } }), '.agents/hooks.json': page({ [NAME]: hooks }) } };
    },
    args: (o) => ['--print', o.prompt, '--output-format', 'stream-json', '--dangerously-skip-permissions', '--settings', JSON.stringify({ useG1Credits: false })],
  },
  copilot: {
    name: 'GitHub Copilot',
    bin: join(NODE_DIR, 'copilot'),
    how: 'server through the flag --additional-mcp-config and hooks in .github/hooks of the project',
    list: ['mcp', 'list'],
    attach(ctx) {
      const { command, args, env } = entry('copilot', ctx);
      return { args: ['--additional-mcp-config', JSON.stringify({ mcpServers: { [NAME]: { type: 'local', command, args, env, tools: ['*'] } } })], hooks: { '.github/hooks/agent-ctx.json': pilot(ctx) } };
    },
    args: (o) => ['-p', o.prompt, '--allow-all-tools', '--trust-folder', '--output-format', 'json', '--no-auto-update', '--no-color', '--usage-output-file', join(o.side, 'usage.json')],
    side(dir) {
      const used = loose(join(dir, 'usage.json'));
      return used ? { models: Object.keys(used.modelMetrics ?? {}), premium: used.totalPremiumRequestCost ?? null, nano: used.totalNanoAiu ?? null } : null;
    },
  },
  kiro: {
    name: 'Kiro',
    bin: join(homedir(), '.local', 'bin', 'kiro-cli'),
    how: 'server and hooks in .kiro of the project',
    list: ['mcp', 'list', 'global'],
    attach: (ctx) => ({ files: { '.kiro/settings/mcp.json': page({ mcpServers: { [NAME]: { ...entry('kiro', ctx), disabled: false } } }) }, hooks: { '.kiro/hooks/agent-ctx.json': kiro(ctx) } }),
    args: (o) => ['chat', '--no-interactive', '--trust-all-tools', '--trust-workspace', ...(o.part === 'hooks' ? [] : ['--require-mcp-startup']), '--output-format', 'stream-json', o.prompt],
  },
  cursor: {
    name: 'Grok Build',
    bin: join(homedir(), '.local', 'bin', 'agent'),
    how: 'server and hooks in .cursor of the project',
    list: ['mcp', 'list'],
    attach(ctx) {
      const events = ['sessionStart', 'beforeSubmitPrompt', 'postToolUse', 'afterAgentResponse', 'stop'];
      const hooks = Object.fromEntries(events.map((event) => [event, [{ command: line('cursor', ctx) }]]));
      return { files: { '.cursor/mcp.json': page({ mcpServers: { [NAME]: { type: 'stdio', ...entry('cursor', ctx) } } }), '.cursor/hooks.json': page({ version: 1, hooks }) } };
    },
    args: (o) => ['-p', o.prompt, '--output-format', 'stream-json', '--force', '--approve-mcps', '--trust'],
  },
  opencode: {
    name: 'OpenCode',
    bin: join(homedir(), '.opencode', 'bin', 'opencode'),
    how: 'server in opencode.json of the project',
    list: ['mcp', 'list'],
    free: true,
    env: { OPENCODE_DISABLE_AUTOUPDATE: '1' },
    attach(ctx) {
      const { command, args, env } = entry('opencode', ctx);
      return { files: { 'opencode.json': page({ $schema: 'https://opencode.ai/config.json', mcp: { [NAME]: { type: 'local', command: [command, ...args], environment: env } } }) } };
    },
    args: (o) => ['run', o.prompt, '--model', o.model, '--format', 'json', '--auto'],
  },
  vibe: {
    name: 'Mistral Vibe',
    bin: join(homedir(), '.local', 'bin', 'vibe'),
    how: 'server and hooks in .vibe of the project',
    list: null,
    env: { VIBE_ENABLE_UPDATE_CHECKS: 'false', VIBE_ENABLE_AUTO_UPDATE: 'false' },
    attach(ctx) {
      const { command, args, env } = entry('vibe', ctx);
      const rows = ['[[mcp_servers]]', `name = ${JSON.stringify(NAME)}`, 'transport = "stdio"', `command = ${JSON.stringify(command)}`, `args = [${args.map((a) => JSON.stringify(a)).join(', ')}]`, `env = { AGENT_CTX_HOME = ${JSON.stringify(env.AGENT_CTX_HOME)} }`];
      const line = `AGENT_CTX_HOME=${JSON.stringify(env.AGENT_CTX_HOME)} ${JSON.stringify(process.execPath)} ${JSON.stringify(HOOK)} --agent vibe`;
      const hooks = [['agent-ctx', 'pre_agent'], ['agent-ctx-start', 'session_start'], ['agent-ctx-tool', 'post_tool'], ['agent-ctx-reply', 'post_agent']].map(([name, type]) => ['[[hooks]]', `name = ${JSON.stringify(name)}`, `type = ${JSON.stringify(type)}`, `command = ${JSON.stringify(line)}`].join('\n'));
      return { files: { '.vibe/config.toml': `${rows.join('\n')}\n`, '.vibe/hooks.toml': `${hooks.join('\n\n')}\n` } };
    },
    args: (o) => ['-p', o.prompt, '--output', 'streaming', '--auto-approve', '--trust', '--max-price', '0', '--output-dir', o.side],
    keep: ['export.json'],
    side(dir) {
      const made = loose(join(dir, 'export.json'));
      return made ? { models: [made.config?.active_model || made.config?.catalog_default_model].filter(Boolean), cost: made.cost_usd ?? null, stop: made.outcome ?? null } : null;
    },
  },
  goose: {
    name: 'goose',
    bin: join(homedir(), '.local', 'bin', 'goose'),
    how: 'server through the flag --with-extension',
    list: ['info', '-v'],
    free: true,
    env: (o) => ({ GOOSE_MODE: 'auto', GOOSE_AUTO_EFFORT_ENABLED: 'false', GOOSE_CONTEXT_RELEVANCE_SHADOW: 'false', GOOSE_SUBAGENT_PROVIDER: 'openrouter', GOOSE_SUBAGENT_MODEL: o.model }),
    attach(ctx) {
      const { command, args, env } = entry('goose', ctx);
      return { args: ['--with-extension', `${NAME}:AGENT_CTX_HOME=${plain(env.AGENT_CTX_HOME)} ${[command, ...args].map(plain).join(' ')}`] };
    },
    args: (o) => ['run', '-t', o.prompt, '--no-session', '--no-profile', '--with-builtin', 'developer', '--provider', 'openrouter', '--model', o.model, '--output-format', 'stream-json'],
  },
  codex: {
    name: 'Codex',
    bin: join(NODE_DIR, 'codex'),
    how: 'server and hooks through the flag -c',
    list: ['mcp', 'list'],
    attach(ctx) {
      const { command, args, env } = entry('codex', ctx);
      const set = (key, value) => ['-c', `${key}=${value}`];
      const run = `[{hooks=[{type="command",command=${JSON.stringify(line('codex', ctx))}}]}]`;
      const server = [...set(`mcp_servers.${NAME}.command`, JSON.stringify(command)), ...set(`mcp_servers.${NAME}.args`, JSON.stringify(args)), ...set(`mcp_servers.${NAME}.env`, `{AGENT_CTX_HOME=${JSON.stringify(env.AGENT_CTX_HOME)}}`)];
      return { args: [...server, ...['UserPromptSubmit', 'PostToolUse', 'Stop'].flatMap((event) => set(`hooks.${event}`, run)), '--dangerously-bypass-hook-trust'] };
    },
    args: (o) => ['exec', '--json', '--ignore-user-config', '--dangerously-bypass-approvals-and-sandbox', '--skip-git-repo-check', o.prompt],
  },
  gemini: {
    name: 'Gemini CLI',
    bin: join(NODE_DIR, 'gemini'),
    how: 'server and hooks in .gemini/settings.json of the project',
    list: ['mcp', 'list'],
    stop: 'no free plan',
    attach(ctx) {
      const run = { hooks: [{ name: NAME, type: 'command', command: line('gemini', ctx) }] };
      return { files: { '.gemini/settings.json': page({ mcpServers: { [NAME]: entry('gemini', ctx) }, hooks: { BeforeAgent: [run], AfterTool: [run], AfterAgent: [run] } }) } };
    },
    args: (o) => ['-p', o.prompt, '--output-format', 'stream-json', '--yolo', '--skip-trust'],
  },
  junie: {
    name: 'Junie',
    bin: join(homedir(), '.local', 'bin', 'junie'),
    how: 'server in .junie/mcp/mcp.json of the project',
    list: null,
    attach: (ctx) => ({ files: { '.junie/mcp/mcp.json': page({ mcpServers: { [NAME]: entry('junie', ctx) } }) } }),
    args: (o) => ['--task', o.prompt, '--output-format', 'json-stream', '--trust-project', '--skip-update-check'],
  },
  cline: {
    name: 'Cline',
    bin: join(NODE_DIR, 'cline'),
    how: 'server in a file of the project named by CLINE_MCP_SETTINGS_PATH',
    list: ['config', 'mcp'],
    model: 'cline-free/nemotron-3.5-super-vl',
    env: { CLINE_NO_AUTO_UPDATE: '1' },
    attach(ctx, cwd) {
      const file = '.cline/cline_mcp_settings.json';
      return { files: { [file]: page({ mcpServers: { [NAME]: { ...entry('cline', ctx), disabled: false, autoApprove: [] } } }) }, env: { CLINE_MCP_SETTINGS_PATH: join(cwd, file) } };
    },
    args: (o) => ['--json', '--auto-approve', 'true', '--model', o.model, /\s/.test(o.prompt) ? o.prompt : `${o.prompt} `],
  },
  warp: {
    name: 'Warp terminal agent',
    bin: join(homedir(), '.local', 'bin', 'warp'),
    how: 'not attached, with one global file for MCP servers and no flag',
    list: null,
    stop: 'no way to attach inside the project folder',
  },
  droid: {
    name: 'Droid',
    bin: join(NODE_DIR, 'droid'),
    how: 'server and hooks in .factory of the project',
    list: ['mcp', 'list'],
    attach(ctx) {
      const run = { hooks: [{ type: 'command', command: line('droid', ctx) }] };
      return { files: { '.factory/mcp.json': page({ mcpServers: { [NAME]: { type: 'stdio', ...entry('droid', ctx), disabled: false } } }), '.factory/hooks.json': page({ UserPromptSubmit: [run], PostToolUse: [{ matcher: 'Create|Edit|Execute', ...run }], Stop: [run] }) } };
    },
    args: (o) => ['exec', '--output-format', 'stream-json', '--skip-permissions-unsafe', o.prompt],
  },
};

export function shut(id, home = homedir()) {
  const platform = process.platform === 'darwin' || process.platform === 'win32' ? process.platform : 'linux';
  const found = holds(id, { home, app: join(home, '.agent-ctx', 'app', 'agent-ctx.mjs'), node: process.execPath, platform });
  const left = id === 'claude-code' ? found.filter((file) => file !== join(home, '.claude', 'settings.json')) : found;
  if (!left.length) return null;
  const shown = left.map((file) => (file.startsWith(`${home}/`) ? `~${file.slice(home.length)}` : file));
  const named = shown.length < 2 ? shown.join('') : `${shown.slice(0, -1).join(', ')} and ${shown.at(-1)}`;
  return `${Object.hasOwn(AGENTS, id) ? AGENTS[id].name : 'Claude Code'} is not started, because ${named} ${shown.length === 1 ? 'has' : 'have'} an agent-ctx entry and no flag of the vendor is documented for leaving that entry out of one run.`;
}

function vet(id, home) {
  const held = shut(id, home);
  if (held) throw new Error(held);
}

const WANTED = {
  opencode: ['opencode/deepseek-v4.1-flash-free', 'opencode/nemotron-3.5-super-vl-free', 'opencode/hy4-flash-free'],
  goose: ['nvidia/nemotron-3-ultra-550b-a55b:free', 'nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-31b-it:free'],
};

export function zero(id, text) {
  if (id === 'goose') {
    const all = JSON.parse(text).data ?? [];
    return all.filter((m) => m.id.endsWith(':free') && Number(m.pricing?.prompt) === 0 && Number(m.pricing?.completion) === 0 && Object.values(m.pricing ?? {}).every((v) => Number(v) === 0) && (m.supported_parameters ?? []).includes('tools')).map((m) => m.id);
  }
  const free = [];
  for (const part of text.split(/^(?=opencode\/\S+$)/m)) {
    const at = part.indexOf('\n');
    try {
      const m = JSON.parse(part.slice(at));
      const cost = [m.cost?.input, m.cost?.output, m.cost?.cache?.read, m.cost?.cache?.write];
      if (part.slice(0, at).trim().endsWith('-free') && / Free$/.test(m.name ?? '') && cost.every((v) => v === 0) && m.capabilities?.toolcall !== false && m.tool_call !== false) free.push(part.slice(0, at).trim());
    } catch {
      continue;
    }
  }
  return free;
}

export function wire(command, args, env, calls, cwd) {
  const input = [{ id: 0, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'bench', version: '1' } } }, { method: 'notifications/initialized' }, ...calls.map(([name, a], k) => ({ id: k + 1, method: 'tools/call', params: { name, arguments: a } }))];
  const r = spawnSync(command, args, { cwd, env, input: input.map((m) => `${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`).join(''), encoding: 'utf8', timeout: 30000 });
  const got = (r.stdout ?? '').split('\n').filter(Boolean).flatMap((l) => {
    try {
      return [JSON.parse(l)];
    } catch {
      return [];
    }
  });
  return calls.map((_call, k) => (got.find((m) => m.id === k + 1)?.result?.content ?? []).map((c) => c.text ?? '').join(''));
}

const TOLD = {
  antigravity: (e) => (e.event === 'step_update' && e.step_update?.state === 'ACTIVE' && e.step_update.tool_name === 'call_mcp_tool' ? `${e.step_update.tool_info?.parameters?.ServerName ?? ''} ${e.step_update.tool_info?.parameters?.ToolName ?? ''}` : ''),
  copilot: (e) => (e.type === 'tool.execution_start' ? `${e.data?.mcpServerName ?? ''} ${e.data?.mcpToolName ?? ''}` : ''),
  kiro: (e) => (e.type === 'tool_call' ? String(e.name ?? '') : ''),
  cursor: (e) => (e.type === 'tool_call' && e.subtype === 'started' ? String(e.tool_call?.mcpToolCall?.args?.name ?? '') : ''),
  opencode: (e) => (e.type === 'tool_use' ? String(e.part?.tool ?? '') : ''),
  vibe: (e) => (e.type === 'effect' ? String(e.detail?.toolName ?? e.title ?? '') : ''),
  goose: (e) => (e.type === 'message' ? (e.message?.content ?? []).map((c) => (c.type === 'toolRequest' ? String(c.toolCall?.value?.name ?? '') : '')).join(' ') : ''),
  codex: (e) => (e.type === 'item.started' && e.item?.type === 'mcp_tool_call' ? `${e.item.server ?? ''} ${e.item.tool ?? ''}` : ''),
  gemini: (e) => (e.type === 'tool_use' ? String(e.tool_name ?? '') : ''),
  junie: (e) => (/tool/i.test(String(e.type ?? '')) && !/result|output|end/i.test(String(e.type)) ? `${e.name ?? ''} ${e.tool ?? ''} ${e.toolName ?? ''}` : ''),
  cline: (e) => (e.type === 'agent_event' && e.event?.type === 'content_start' && e.event.contentType === 'tool' ? `${e.event.toolName ?? ''} ${e.event.input?.server_name ?? ''} ${e.event.input?.tool_name ?? ''}` : ''),
  droid: (e) => (e.type === 'tool_call' ? String(e.toolName ?? '') : ''),
};

export function facts(id, out) {
  const models = new Map();
  const calls = [];
  let cost = 0;
  const walk = (v, depth) => {
    if (depth > 8 || v === null || typeof v !== 'object') return;
    for (const [k, x] of Array.isArray(v) ? v.entries() : Object.entries(v)) {
      if (typeof x === 'string' && x && x.length < 80 && /^(?:model|model_?(?:name|id)|modelName|modelI[dD]|requestedModel)$/.test(String(k))) models.set(x, (models.get(x) ?? 0) + 1);
      else if (typeof x === 'number' && /^(?:cost|cost_usd|total_cost_usd|totalCost)$/.test(String(k))) cost = Math.max(cost, x);
      else walk(x, depth + 1);
    }
  };
  for (const row of out.split('\n')) {
    if (!row.startsWith('{')) continue;
    try {
      const event = JSON.parse(row);
      walk(event, 0);
      for (const hit of (TOLD[id]?.(event) ?? '').matchAll(new RegExp(`${NAME}[\\W_]{1,8}(?:[A-Za-z]+[\\W_]{1,8})?(recall|checkpoint|handoff|rule)\\b`, 'gi'))) calls.push(hit[1].toLowerCase());
    } catch {
      continue;
    }
  }
  return { models: [...models].sort((a, b) => b[1] - a[1]).map(([m]) => m), calls, cost };
}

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

const parsed = (out) =>
  out.split('\n').filter(Boolean).flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });

export function changed(out, tools) {
  const events = parsed(out);
  const ids = new Set(events.flatMap((e) => (e.type === 'assistant' ? (e.message?.content ?? []).filter((c) => c.type === 'tool_use' && tools.has(c.name)).map((c) => c.id) : [])));
  return events.some((e) => e.type === 'user' && (e.message?.content ?? []).some?.((c) => c.type === 'tool_result' && !c.is_error && ids.has(c.tool_use_id)));
}

function family(pid) {
  const rows = (spawnSync('ps', ['-axo', 'pid=,ppid='], { env: { PATH: '/usr/bin:/bin' }, encoding: 'utf8' }).stdout ?? '').split('\n').map((line) => line.trim().split(/\s+/).map(Number));
  const all = [pid];
  for (const parent of all) all.push(...rows.filter(([id, from]) => from === parent && !all.includes(id)).map(([id]) => id));
  return all;
}

function end(pid) {
  try {
    process.kill(pid, 'SIGKILL');
  } catch {
    return;
  }
}

export function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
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
    const home = o.home ?? homedir();
    vet('claude-code', home);
    const settings = join(TMP, 'settings.json');
    if (!existsSync(settings)) writeFileSync(settings, JSON.stringify({ autoMemoryEnabled: false }));
    const args = ['-p', o.prompt, '--model', o.model ?? 'haiku', '--output-format', 'stream-json', '--verbose', '--include-hook-events', '--no-session-persistence', '--settings', settings, '--setting-sources', 'project', ...(o.plugin ? ['--plugin-dir', o.plugin] : []), '--allowedTools', o.tools.join(','), ...(o.deny?.length ? ['--disallowedTools', o.deny.join(',')] : [])];
    const keep = Object.fromEntries(['USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG', 'TERM', 'ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN'].flatMap((k) => (process.env[k] === undefined ? [] : [[k, process.env[k]]])));
    const env = { ...keep, HOME: home, PATH: `${NODE_DIR}:/usr/bin:/bin`, AGENT_CTX_HOME: guard(o.ctx), DISABLE_TELEMETRY: '1', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1', ENABLE_CLAUDEAI_MCP_SERVERS: 'false' };
    const started = Date.now();
    const child = spawn(o.bin ?? BIN, args, { cwd: guard(o.cwd), env, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    let timedOut = false;
    let killed = null;
    child.stdout.on('data', (d) => {
      out += d;
      if (!o.cut || killed || !changed(out, o.cut)) return;
      killed = family(child.pid);
      for (const pid of killed) end(pid);
    });
    child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, o.timeout ?? 240000);
    const code = await new Promise((done) => child.on('close', done));
    clearTimeout(timer);
    const ms = Date.now() - started;
    for (let k = 0; k < 50 && killed?.some(alive); k++) await new Promise((done) => setTimeout(done, 100));
    const log = o.log ?? join(TMP, `${name}.jsonl`);
    mkdirSync(dirname(log), { recursive: true });
    writeFileSync(log, out);
    const events = parsed(out);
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
      cut: !!killed,
      left: killed?.filter(alive).length ?? 0,
      stream: [...new Map(events.flatMap((e) => (e.type === 'assistant' && e.message?.id && e.message.usage ? [[e.message.id, e.message.usage]] : []))).values()],
    };
  }

  const calm = (home) => ({ ...Object.fromEntries(['USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG'].flatMap((k) => (process.env[k] === undefined ? [] : [[k, process.env[k]]]))), HOME: home ?? homedir(), PATH: `${NODE_DIR}:/usr/bin:/bin`, TERM: 'dumb', NO_COLOR: '1' });
  const own = (file, args, ctx, input = '') => spawnSync(process.execPath, [file, ...args], { env: { PATH: '/usr/bin:/bin', HOME: join(TMP, 'home'), AGENT_CTX_HOME: guard(ctx) }, input, encoding: 'utf8', timeout: 30000 }).stdout ?? '';

  function attach(id, cwd, ctx, part) {
    const made = AGENTS[id].attach(guard(ctx), guard(cwd));
    const only = part === 'hooks';
    const files = only ? made.hooks ?? {} : { ...made.files, ...made.hooks };
    for (const [file, body] of Object.entries(files)) {
      mkdirSync(dirname(join(guard(cwd), file)), { recursive: true });
      writeFileSync(join(cwd, file), body);
    }
    const tops = [...new Set(Object.keys(files).map((f) => f.split('/')[0]))];
    if (tops.length && existsSync(join(cwd, '.git', 'info'))) writeFileSync(join(cwd, '.git', 'info', 'exclude'), tops.map((t) => `/${t}\n`).join(''), { flag: 'a' });
    return { tops, args: only ? [] : made.args ?? [], env: only ? {} : made.env ?? {} };
  }

  async function agent(id, o) {
    vet(id, o.home ?? homedir());
    const spec = AGENTS[id];
    if (spec.stop && !o.bin) throw new Error(`${spec.name} is never started, ${spec.stop}`);
    const added = o.ctx ? attach(id, o.cwd, o.ctx, o.part) : { tops: [], args: [], env: {} };
    const argv = [...spec.args(o), ...added.args];
    const env = { ...calm(o.home), ...(typeof spec.env === 'function' ? spec.env(o) : spec.env), ...added.env, ...(o.ctx ? { AGENT_CTX_HOME: guard(o.ctx) } : {}) };
    const started = Date.now();
    const child = spawn(o.bin ?? spec.bin, argv, { cwd: guard(o.cwd), env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    const group = (signal) => {
      try {
        process.kill(-child.pid, signal);
      } catch {
        return;
      }
    };
    let out = '';
    let err = '';
    let timedOut = false;
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => {
      timedOut = true;
      group('SIGTERM');
      setTimeout(() => group('SIGKILL'), 5000).unref();
    }, o.timeout ?? 420000);
    const code = await new Promise((done) => {
      child.on('error', (e) => {
        err += String(e.message);
        done(null);
      });
      child.on('close', done);
      child.on('exit', (c) => setTimeout(() => done(c), 3000).unref());
    });
    clearTimeout(timer);
    group('SIGTERM');
    const ms = Date.now() - started;
    mkdirSync(dirname(o.log), { recursive: true });
    writeFileSync(o.log, scrub(out));
    if (err.trim()) writeFileSync(o.log.replace(/\.jsonl$/, '.err'), scrub(err));
    const side = spec.side?.(o.side) ?? null;
    for (const name of spec.keep ?? []) {
      const made = loose(join(o.side, name));
      if (made) writeFileSync(o.log.replace(/\.jsonl$/, `-${name}`), scrub(JSON.stringify(made, (k, v) => (SECRET.test(k) && typeof v === 'string' ? '[cut]' : v), 1)));
    }
    const seen = facts(id, out);
    return { code, ms, timedOut, out: scrub(out), err: scrub(err), argv: argv.map(scrub), tops: added.tops, side, calls: seen.calls, cost: Math.max(seen.cost, side?.cost ?? 0), models: [...new Set([...seen.models, ...(side?.models ?? [])])] };
  }

  function listed(id, o = {}) {
    const spec = AGENTS[id];
    if (!spec.list) return { known: false, set: false, out: false };
    vet(id, o.home ?? homedir());
    const r = spawnSync(o.bin ?? spec.bin, spec.list, { cwd: project('neutral'), env: { ...calm(o.home), ...(typeof spec.env === 'function' ? {} : spec.env) }, input: '', encoding: 'utf8', timeout: 90000 });
    const text = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    return { known: r.status === 0, set: /agent-ctx/i.test(text), out: SIGN_IN.test(text) };
  }

  async function free(id, o = {}) {
    if (id !== 'goose') vet(id, o.home ?? homedir());
    const text = id === 'goose' ? await (await fetch(OPENROUTER, { signal: AbortSignal.timeout(40000) })).text() : (spawnSync(o.bin ?? AGENTS[id].bin, ['models', '--verbose'], { cwd: project('neutral'), env: { ...calm(o.home), ...AGENTS[id].env }, input: '', encoding: 'utf8', timeout: 90000 }).stdout ?? '');
    const list = zero(id, text);
    return { free: list, picked: WANTED[id].find((m) => list.includes(m)) ?? null };
  }

  function stored(ctx, label) {
    if (!existsSync(join(ctx, 'memory.db'))) return { said: '', items: [], reached: false, recalled: false, sessions: 0, primed: false, models: [], events: {} };
    const said = own(MAIN, ['status'], ctx).split('\n').find((l) => l.startsWith('The memory has')) ?? '';
    const items = rows(ctx, "SELECT kind, json_extract(origin, '$.via') AS via FROM items WHERE json_extract(origin, '$.agent') = ? ORDER BY kind, via", label);
    const sessions = rows(ctx, 'SELECT id, primed, model FROM sessions WHERE agent = ?', label);
    const events = Object.fromEntries(rows(ctx, 'SELECT t, COUNT(*) AS n FROM events WHERE session IN (SELECT id FROM sessions WHERE agent = ?) GROUP BY t ORDER BY t', label).map((r) => [r.t, r.n]));
    const read = rows(ctx, 'SELECT items FROM delivered WHERE reader = ?', `g-${label}`)[0];
    return { said, items, reached: rows(ctx, 'SELECT id FROM agents WHERE id = ?', label).length > 0, recalled: JSON.parse(read?.items ?? '[]').length > 0, sessions: sessions.length, primed: sessions.some((s) => s.primed), models: [...new Set(sessions.map((s) => s.model).filter(Boolean))], events };
  }

  function handed(ctx, cwd) {
    for (let k = 0; k < 3; k++) {
      const text = own(HOOK, ['--agent', 'claude-code'], ctx, JSON.stringify({ session_id: `next-${Date.now()}-${k}`, cwd, hook_event_name: 'UserPromptSubmit', prompt: 'continue' }));
      if (text.trim()) return text;
    }
    return '';
  }

  return { spent, guard, rows, copy, project, claude, agent, listed, free, stored, handed, own };
}

export function verdict(run) {
  if (!run.timedOut && run.code === 0 && run.out.trim()) return null;
  const text = `${run.err}\n${run.out.slice(-3000)}`;
  if (SIGN_IN.test(text)) return 'not signed in';
  if (LIMIT.test(text)) return 'allowance';
  return run.timedOut ? 'timeout' : `exit ${run.code}`;
}
