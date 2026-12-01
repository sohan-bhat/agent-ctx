export type Host = 'claude-code' | 'codex' | 'cursor' | 'gemini' | 'antigravity' | 'devin' | 'droid' | 'vibe' | 'copilot' | 'kiro';

export interface EventArgs { host?: string; event?: string; session?: string; cwd?: string; prompt?: string; tool?: string; file?: string; command?: string; message?: string; summary?: string; reason?: string; source?: string; model?: string }

type Take = Partial<Record<keyof EventArgs, string>>;
interface Case { as?: string; take?: Take }
interface Rule extends Case { as: string; by?: string; cases?: Record<string, Case>; open?: boolean }

const FILE: Case = { take: { file: 'tool_input.file_path' } };
const BOOK: Case = { take: { file: 'tool_input.notebook_path' } };
const RUN: Case = { take: { command: 'tool_input.command' } };
const SOURCE: Case = { take: { source: 'source' } };
const BROKE: Case = { as: 'StopFailure', take: { reason: 'status' } };
const PLACED: Case = { take: { file: 'toolCall.args.TargetFile' } };
const TYPED: Case = { take: { command: 'toolCall.args.CommandLine' } };
const NAMED = 'toolCall.name';
const SHELL: Case = { take: { command: 'toolArgs.command' } };
const PATHED: Case = { take: { file: 'tool_input.path' } };
const BY_FLAG = new Set<Host>(['antigravity', 'copilot']);
const KEPT: Record<string, Case> = { Write: FILE, Edit: FILE, MultiEdit: FILE, NotebookEdit: BOOK, Bash: RUN };
const PROMPT: Rule = { as: 'UserPromptSubmit', take: { prompt: 'prompt' } };
const STOP: Rule = { as: 'Stop', take: { message: 'last_assistant_message' } };
const tools = (cases: Record<string, Case>, as = 'PostToolUse', name = 'tool_name'): Rule => ({ as, by: name, take: { tool: name }, cases });

const SESSION: Take = { session: 'session_id', cwd: 'cwd' };
const BASE: Record<Host, Take> = {
  'claude-code': SESSION,
  codex: SESSION,
  cursor: { session: 'conversation_id|session_id', cwd: 'cwd|workspace_roots.0', model: 'model' },
  gemini: SESSION,
  antigravity: { session: 'conversationId', cwd: 'workspacePaths.0', model: 'modelName' },
  devin: SESSION,
  droid: SESSION,
  vibe: SESSION,
  copilot: { session: 'sessionId', cwd: 'cwd' },
  kiro: SESSION,
};

const RULES: Record<Host, Record<string, Rule>> = {
  'claude-code': {
    UserPromptSubmit: PROMPT,
    PostToolUse: tools(KEPT),
    PostToolUseFailure: tools({ Bash: RUN }, 'PostToolUseFailure'),
    Stop: STOP,
    StopFailure: { as: 'StopFailure', take: { reason: 'error' } },
    PostCompact: { as: 'PostCompact', take: { summary: 'compact_summary' } },
    SessionStart: { as: 'SessionStart', by: 'source', cases: { clear: SOURCE, compact: SOURCE } },
  },
  codex: {
    UserPromptSubmit: PROMPT,
    PostToolUse: tools({ Bash: RUN }),
    Stop: STOP,
  },
  cursor: {
    sessionStart: { as: 'SessionStart' },
    beforeSubmitPrompt: PROMPT,
    postToolUse: tools({ ...KEPT, Shell: RUN }),
    afterAgentResponse: { as: 'Stop', take: { message: 'text' } },
    stop: { as: 'Stop', by: 'status', open: true, cases: { error: BROKE } },
  },
  gemini: {
    BeforeAgent: PROMPT,
    AfterTool: tools({ write_file: FILE, replace: FILE, run_shell_command: RUN }),
    AfterAgent: { as: 'Stop', take: { message: 'prompt_response' } },
  },
  antigravity: {
    PreInvocation: { as: 'UserPromptSubmit', take: { prompt: 'lastUserInput' } },
    PostToolUse: tools({ write_to_file: PLACED, replace_file_content: PLACED, multi_replace_file_content: PLACED, run_command: TYPED }, 'PostToolUse', NAMED),
    PostToolUseFailure: tools({ run_command: TYPED }, 'PostToolUseFailure', NAMED),
    Stop: { as: 'Stop' },
    StopFailure: { as: 'StopFailure', take: { reason: 'terminationReason' } },
  },
  devin: {
    UserPromptSubmit: PROMPT,
    PostToolUse: tools({ exec: RUN }),
    Stop: { as: 'Stop' },
  },
  droid: {
    UserPromptSubmit: PROMPT,
    PostToolUse: tools({ Create: FILE, Edit: FILE, Execute: RUN }),
    Stop: { as: 'Stop' },
  },
  vibe: {
    session_start: { as: 'SessionStart', take: { model: 'model' } },
    pre_agent: PROMPT,
    post_tool: tools({ 'file_system.write_file': FILE, 'file_system.edit': FILE, 'file_system.search_replace': FILE, 'file_system.bash': RUN, 'file_system.process_start': RUN }),
    post_agent: { as: 'Stop', take: { message: 'response_text' } },
  },
  copilot: {
    userPromptSubmitted: PROMPT,
    postToolUse: { ...tools({ bash: SHELL, powershell: SHELL }, 'PostToolUse', 'toolName'), open: true },
    agentStop: { as: 'Stop' },
  },
  kiro: {
    UserPromptSubmit: PROMPT,
    PostToolUse: tools({ fs_write: PATHED, fs_append: PATHED, str_replace: PATHED }),
    Stop: { as: 'Stop' },
  },
};

const HEARD: Record<Host, readonly string[]> = {
  'claude-code': ['UserPromptSubmit', 'SessionStart'],
  codex: ['UserPromptSubmit'],
  cursor: ['SessionStart', 'PostToolUse'],
  gemini: ['UserPromptSubmit'],
  antigravity: ['UserPromptSubmit'],
  devin: ['UserPromptSubmit'],
  droid: ['UserPromptSubmit'],
  vibe: ['UserPromptSubmit'],
  copilot: ['PostToolUse'],
  kiro: ['UserPromptSubmit'],
};

const SIGNS: Record<string, readonly string[]> = {
  cursor: ['CURSOR_VERSION', 'CURSOR_PROJECT_DIR', 'CURSOR_USER_EMAIL'],
  devin: ['DEVIN_PROJECT_DIR'],
  droid: ['FACTORY_PROJECT_DIR', 'DROID_PROJECT_DIR'],
  grok: ['GROK_HOOK_EVENT', 'GROK_HOOK_NAME', 'GROK_SESSION_ID', 'GROK_WORKSPACE_ROOT'],
  muse: ['MUSE_SESSION_ID', 'MUSE_THREAD_ID'],
};

const ROOTS: Partial<Record<Host, string>> = { devin: 'DEVIN_PROJECT_DIR' };

export const LIMIT: Record<Host, number> = { 'claude-code': 10000, codex: 7500, cursor: 7500, gemini: 7500, antigravity: 7500, devin: 7500, droid: 7500, vibe: 7500, copilot: 7500, kiro: 7500 };

function own<T>(table: Record<string, T>, key: string | undefined): T | undefined {
  return key !== undefined && Object.hasOwn(table, key) ? table[key] : undefined;
}

function at(from: unknown, paths: string): string | undefined {
  for (const path of paths.split('|')) {
    let v: unknown = from;
    for (const key of path.split('.')) v = typeof v === 'object' && v !== null && Object.hasOwn(v, key) ? (v as Record<string, unknown>)[key] : undefined;
    if (typeof v === 'string' && v) return v;
  }
  return undefined;
}

function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const line = text.lastIndexOf('\n', max);
  if (line > 0) return text.slice(0, line);
  const last = text.charCodeAt(max - 1);
  return text.slice(0, last >= 0xd800 && last <= 0xdbff ? max - 1 : max);
}

export function fits(host: Host, env: Record<string, string | undefined>): boolean {
  const set = (name: string) => env[name] !== undefined;
  if (host === 'cursor' && !set('CURSOR_VERSION')) return false;
  return !Object.entries(SIGNS).some(([product, names]) => product !== host && names.some(set));
}

export function root(host: Host, env: Record<string, string | undefined>): string | undefined {
  const name = own(ROOTS, host);
  return name ? env[name] || undefined : undefined;
}

export function repeats(host: Host): boolean {
  return host === 'antigravity';
}

export function blank(host: string | undefined): string {
  return host === 'antigravity' ? '{}' : '';
}

function called(host: Host, from: unknown, event: string | undefined): string | undefined {
  if (!BY_FLAG.has(host)) return at(from, 'hook_event_name');
  if (typeof from !== 'object' || from === null || Array.isArray(from)) return undefined;
  return host === 'antigravity' && event && at(from, 'error') ? `${event}Failure` : event;
}

function unpack(from: unknown): unknown {
  const args = typeof from === 'object' && from !== null ? (from as Record<string, unknown>).toolArgs : undefined;
  if (typeof args !== 'string') return from;
  try {
    return { ...(from as Record<string, unknown>), toolArgs: JSON.parse(args) as unknown };
  } catch {
    return from;
  }
}

export function read(host: Host, stdin: string, event?: string): EventArgs | null {
  let from: unknown;
  try {
    from = JSON.parse(stdin);
  } catch {
    return null;
  }
  if (host === 'copilot') from = unpack(from);
  const rule = own(own(RULES, host) ?? {}, called(host, from, event));
  if (!rule || (host === 'vibe' && at(from, 'tool_status') === 'failure')) return null;
  const pick = rule.by ? own(rule.cases ?? {}, at(from, rule.by)) : undefined;
  if (rule.by && !pick && !rule.open) return null;
  const out: EventArgs = { host, event: pick?.as ?? rule.as };
  for (const take of [BASE[host], rule.take, pick?.take]) {
    for (const [field, paths] of Object.entries(take ?? {})) {
      const v = at(from, paths);
      if (v !== undefined) out[field as keyof EventArgs] = v;
    }
  }
  return out;
}

function heard(host: Host, event: string): string | null {
  const name = own(own(RULES, host) ?? {}, event)?.as ?? event;
  return own(HEARD, host)?.includes(name) ? name : null;
}

export function hears(host: Host, event: string): boolean {
  return heard(host, event) !== null;
}

export function write(host: Host, event: string, text: string): string {
  const rules = own(RULES, host) ?? {};
  const name = heard(host, event);
  if (name === null) return '';
  const body = cut(text, LIMIT[host]);
  const bare = body.trim();
  if (!bare) return '';
  if (host === 'cursor') return JSON.stringify({ additional_context: body });
  if (host === 'copilot') return JSON.stringify({ additionalContext: body });
  if (host === 'vibe') return JSON.stringify({ hook_specific_output: { additional_context: body } });
  if (host === 'antigravity') return JSON.stringify({ injectSteps: [{ systemMessage: { systemMessage: body } }] });
  const native = Object.keys(rules).find((key) => rules[key]?.as === name) ?? name;
  const framed = JSON.stringify({ hookSpecificOutput: { hookEventName: native, additionalContext: body } });
  if (host === 'gemini' || host === 'devin') return framed;
  return bare.startsWith('{') && bare.endsWith('}') ? framed : body;
}
