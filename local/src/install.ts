import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { dirname, isAbsolute, join, posix, relative, win32 } from 'node:path';
import PLUGIN from '../../plugins/claude-code/hooks/hooks.json' with { type: 'json' };
import { BOM, DEEP, LAYOUT, Odd, UNSAFE, delist, enlist, held, hollow, isObj, lined, listed, loose, peek, plant, pull, put, relaxed, squeezed, members, tabled, texts, tops, uproot } from './edit.ts';

type Plain = 'copilot' | 'devin' | 'kiro' | 'junie' | 'cline' | 'droid';
type Later = Plain | 'warp' | 'opencode' | 'zed' | 'goose' | 'amp' | 'vibe';
export type Agent = 'claude-code' | 'cursor' | 'codex' | 'gemini' | 'antigravity' | 'grok' | 'muse' | Later | 'claude-desktop';
export interface Paths { home: string; app: string; node: string; platform: 'darwin' | 'linux' | 'win32'; state?: string; path?: string }
export interface Change { file: string; what: string; before: string | null; after: string | null; run?: string[]; folder?: boolean; copy?: boolean; note?: Note }
interface Note { record: string; made?: string[][]; whole?: boolean; fresh?: boolean; partial?: boolean; app?: string }

type Obj = Record<string, unknown>;
type Mine = (value: unknown) => boolean;
type Verb = 'created' | 'added' | 'updated' | 'removed' | 'gone';
interface Hooks { events: string[]; nested: boolean; version: boolean; entry: Obj; groups?: Record<string, Obj[]>; root?: boolean }
interface Part { path: string[]; array: boolean; from: number; to: number }
interface Pair { name: string; full: string[]; value: string; held: string[] | null }
interface Mind { made: (keys: string[]) => boolean; sure: boolean }
interface Grown { text: string; had: boolean; made: string[][]; names: string[] }
interface Craft {
  add(text: string | null, mind: Mind): Grown | null;
  cut(text: string, mind: Mind): { text: string; names: string[] } | null;
  like(text: string): string;
  has(text: string, keys: string[]): boolean;
  only?(text: string): string[][];
  mend?(text: string, kept: string): boolean;
}

const NAME = 'agent-ctx';
const BACKUP = `.${NAME}-backup`;
const RECORD = 'made.json';
const HOOK = 'hook.mjs';
const SERVERS = 'mcpServers';
const LIST = 'mcp_servers';
const KEPT = 'write_to_file|replace_file_content|multi_replace_file_content|run_command';
const TURN = ['UserPromptSubmit', 'PostToolUse', 'Stop'];
const HINT = /"agent-ctx"\s*:|hook\.mjs\\?"? --agent |agent-ctx\\?"? hook --agent |^\s*\[\s*mcp_servers\s*\.\s*["']?agent-ctx|\bname\s*=\s*["']agent-ctx["']|^[ \t]+agent-ctx[ \t]*:/m;
const LINK = 'is a link to a place outside the home folder';
const VERSION = 'has no certain entry form for the OpenCode version on this computer';
const SHOWN = /^v?(\d{1,4})\.\d{1,6}\.\d{1,6}(?:[-+][\w.-]*)?$/;
const RELEASE = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:[-+][\w.-]*)?$/;
const WAITED = 5000;
const GROWN = 'extensions';
const STRICT = 'is not strict JSON';
const BYTES = 'holds bytes outside UTF-8';
const LARGE = 'is larger than 4 MB';
const LOCKED = 'is read only for this account';
const TWIN = 'has a second name on this disk';
const FOREIGN = `has a connection named ${NAME} to another place`;
const INLINE = `has ${LIST} as one value at the top level`;
const MENDED = `was not valid TOML after an earlier install of ${NAME} and is put back from`;
const IDS = ['claude-code', 'cursor', 'codex', 'gemini', 'antigravity', 'grok', 'muse', 'copilot', 'devin', 'kiro', 'junie', 'opencode', 'zed', 'cline', 'warp', 'goose', 'amp', 'droid', 'vibe', 'claude-desktop'];
const STEPS = ['PreInvocation', 'PostToolUse', 'Stop'];
const PILOT = ['userPromptSubmitted', 'postToolUse', 'agentStop'];
const NAMED: Record<string, string[]> = { antigravity: STEPS, copilot: PILOT };
const STRANGER = 'has hooks of another program';
const WAIT = 5;
const LIMIT = 4 * 1024 * 1024;
const TUI = 'tui';
const PROGRAMS: Partial<Record<Agent, string>> = { gemini: 'gemini', devin: 'devin', kiro: 'kiro-cli', junie: 'junie', opencode: 'opencode', cline: 'cline', droid: 'droid', vibe: 'vibe' };
const OLD = { strict: true, legacy: true };
const PLAIN: Record<Plain, { at: string[]; lead?: Obj; tail?: Obj }> = {
  copilot: { at: ['mcp-config.json'], lead: { type: 'local' }, tail: { tools: ['*'] } },
  devin: { at: ['mcp_config.json'] },
  kiro: { at: ['settings', 'mcp.json'], tail: { disabled: false } },
  junie: { at: ['mcp', 'mcp.json'] },
  cline: { at: ['data', 'settings', 'cline_mcp_settings.json'], tail: { disabled: false, autoApprove: [] } },
  droid: { at: ['mcp.json'], lead: { type: 'stdio' }, tail: { disabled: false } },
};

const OTHER = `has text of another program in the place of an ${NAME} slash command`;
const SKILL = 'SKILL.md';
const SHARED: Agent[] = ['cursor', 'codex', 'grok', 'muse', 'copilot', 'kiro', 'junie', 'zed', 'warp', 'droid', 'vibe'];
const ASKED = 'and give the person each printed line as written.';
const RUNS: Record<Exclude<Word, 'continue' | 'save'>, [string, string]> = {
  status: ['status', ''],
  memory: ['memory', `, so the memory page of ${NAME} opens in the browser of the person,`],
  rules: ['rules open', ''],
  mirror: ['mirror', ''],
  uninstall: ['uninstall --yes', `, so ${NAME} is taken out of every agent on this computer and the memory is kept,`],
};
const FORMS = 'The forms mirror on github, mirror on icloud and mirror on FOLDER are named in the printed lines, so ask the person for one of the three and run that form.';
const CONTINUE = `Call recall of the ${NAME} server with repo and folder, then carry on from the latest handoff in the result after checking the current files. With no memory in the result, start the task fresh.`;
const SAVE = `Save this session to ${NAME} now. Call checkpoint with goal, changed, decisions, dead_ends and open, then call handoff with goal, done, next, blockers, files, check and question, written for an agent that has none of this context.`;

export const WORDS = ['status', 'memory', 'rules', 'continue', 'save', 'mirror', 'uninstall'] as const;
export type Word = (typeof WORDS)[number];
export const ABOUT: Record<Word, string> = {
  status: 'The version, the memory file with the size, the counts and the connected agents.',
  memory: 'Open the memory page in the browser, with the rules and the automatic mode.',
  rules: 'List the active and the pending rules, and open the memory page when a rule is pending.',
  continue: 'Pick up the work where another agent of this person stopped.',
  save: 'Save a checkpoint and a handoff for the next agent now.',
  mirror: 'Keep a copy of the memory in a private repository or a synced folder.',
  uninstall: `Take ${NAME} out of every agent on this computer and keep the memory.`,
};

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const read = (file: string): string | null => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
const list = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const idle = (line: string): boolean => /^(#.*)?$/.test(line.trim());
const ours = (path: string[]): boolean => path[0] === LIST && path[1] === NAME;
const quote = (text: string): string => JSON.stringify(text).replace(/\u007f/g, '\\u007f');

function dig(value: unknown, ...keys: string[]): unknown {
  let at = value;
  for (const key of keys) at = isObj(at) && Object.hasOwn(at, key) ? at[key] : undefined;
  return at;
}

function roaming(p: Paths): string {
  return process.env.APPDATA || join(p.home, 'AppData', 'Roaming');
}

function near(p: Paths): string {
  return process.env.LOCALAPPDATA || join(p.home, 'AppData', 'Local');
}

function seek(p: Paths, name: string, more: string[] = [], kinds = ['.exe', '.cmd']): string | null {
  const win = p.platform === 'win32';
  const names = win ? kinds.map((kind) => name + kind) : [name];
  for (const dir of [...(p.path ?? '').split(win ? ';' : ':'), ...more].filter((one) => isAbsolute(one))) {
    for (const one of names) {
      const file = join(dir, one);
      try {
        fs.accessSync(file, fs.constants.X_OK);
        if (fs.statSync(file).isFile()) return file;
      } catch {
        continue;
      }
    }
  }
  return null;
}

function terminal(p: Paths): string | null {
  const marks = p.platform === 'win32' ? [join(near(p), 'Warp', TUI)] : [join(p.home, '.warp', TUI), p.platform === 'darwin' ? join(p.home, '.warp_cli') : join(p.home, '.config', 'warp-terminal', 'cli')];
  return marks.find((mark) => fs.existsSync(mark)) ?? seek(p, 'warp');
}

function windowed(p: Paths): boolean {
  const data =
    p.platform === 'darwin' ? [join(p.home, 'Library', 'Group Containers', '2BBY89MBSN.dev.warp')]
    : p.platform === 'linux' ? [join(p.home, '.local', 'state', 'warp-terminal'), join(p.home, '.local', 'share', 'warp-terminal')]
    : [join(near(p), 'warp', 'Warp'), join(roaming(p), 'warp', 'Warp')];
  if (data.some((folder) => fs.existsSync(folder))) return true;
  try {
    return !same(fs.readdirSync(join(p.home, '.warp')).filter((name) => name !== '.DS_Store'), [TUI]);
  } catch {
    return false;
  }
}

function desktop(p: Paths): string {
  const base = p.platform === 'darwin' ? join(p.home, 'Library', 'Application Support') : p.platform === 'linux' ? join(p.home, '.config') : roaming(p);
  return join(base, 'Claude', 'claude_desktop_config.json');
}

function folders(p: Paths): Record<Later, string> {
  const win = p.platform === 'win32';
  const config = join(p.home, '.config');
  return {
    copilot: join(p.home, '.copilot'),
    devin: win ? join(roaming(p), 'devin') : join(config, 'devin'),
    kiro: join(p.home, '.kiro'),
    junie: join(p.home, '.junie'),
    opencode: join(config, 'opencode'),
    zed: win ? join(roaming(p), 'Zed') : join(config, 'zed'),
    cline: join(p.home, '.cline'),
    warp: join(p.home, '.warp'),
    goose: win ? join(roaming(p), 'Block', 'goose', 'config') : join(config, 'goose'),
    amp: join(config, 'amp'),
    droid: join(p.home, '.factory'),
    vibe: join(p.home, '.vibe'),
  };
}

function locate(file: string, p: Paths): string | null {
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) return file;
  try {
    const to = fs.realpathSync(file);
    const inside = [p.home, dirname(desktop(p))].some((root) => {
      const rel = fs.existsSync(root) ? relative(fs.realpathSync(root), to) : '..';
      return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
    });
    return inside ? to : null;
  } catch {
    return null;
  }
}

function load(file: string, p: Paths): string | null {
  const real = locate(file, p);
  return real === null ? null : read(real);
}

function word(text: string, p: Paths): string {
  const win = p.platform === 'win32';
  if ((win ? /^[\w\-./:=@%+,\\]+$/ : /^[\w\-./:=@%+,]+$/).test(text)) return text;
  return win ? `"${text}"` : `"${text.replace(/[\\"$`]/g, '\\$&')}"`;
}

function beside(app: string, p: Paths, name = HOOK): string {
  const path = p.platform === 'win32' ? win32 : posix;
  return path.join(path.dirname(app), name);
}

function launch(p: Paths, agent: Agent): [string, string[]] {
  const args = ['mcp', '--agent', agent];
  return p.node ? [p.node, [p.app, ...args]] : [p.app, args];
}

function line(p: Paths, agent: Agent): string {
  return p.node ? `${word(p.node, p)} ${word(beside(p.app, p), p)} --agent ${agent}` : `${word(p.app, p)} hook --agent ${agent}`;
}

export function program(p: Paths): string {
  return p.node ? `${word(p.node, p)} ${word(p.app, p)}` : word(p.app, p);
}

export function asked(word: Word, me: string): string {
  if (word === 'continue') return CONTINUE;
  if (word === 'save') return SAVE;
  const [verb, more] = RUNS[word];
  return `Run the command below${more} ${ASKED}${word === 'mirror' ? ` ${FORMS}` : ''}\n\n    ${me} ${verb}`;
}

export function packed(word: Word): string {
  return `---\ndescription: ${ABOUT[word]}\ndisable-model-invocation: true\n---\n\n${asked(word, 'node "${CLAUDE_PLUGIN_ROOT}/scripts/agent-ctx.mjs"')}\n`;
}

function former(server: unknown): string[] {
  const [command, args] = [dig(server, 'command'), dig(server, 'args')];
  if (!Array.isArray(args)) return [];
  if (typeof args[0] === 'string' && args[1] === 'mcp' && args[2] === '--agent') return [args[0]];
  return typeof command === 'string' && args[0] === 'mcp' && args[1] === '--agent' ? [command] : [];
}

function local(value: unknown): boolean {
  const run = dig(value, 'command');
  return former(Array.isArray(run) ? { command: run[0], args: run.slice(1) } : value).length > 0;
}

function split(command: string, win: boolean): string[] | null {
  const out: string[] = [];
  let at = 0;
  for (;;) {
    let token = '';
    if (command[at] === '"') {
      for (at += 1; at < command.length && command[at] !== '"'; at += 1) {
        if (!win && command[at] === '\\') at += 1;
        token += command[at] ?? '';
      }
      if (command[at] !== '"') return null;
      at += 1;
    } else while (at < command.length && command[at] !== ' ') token += command[at++];
    out.push(token);
    if (at === command.length) return out;
    if (command[at] !== ' ') return null;
    at += 1;
  }
}

function shaped(command: string, p: Paths): string | null {
  const path = p.platform === 'win32' ? win32 : posix;
  const [one = '', two = '', ...rest] = split(command, p.platform === 'win32') ?? [];
  const tail = rest[0] === '--agent' && IDS.includes(rest[1]) && (rest.length === 2 || (rest.length === 4 && rest[2] === '--event' && Object.hasOwn(NAMED, rest[1]) && NAMED[rest[1]].includes(rest[3])));
  if (!tail) return null;
  if (path.basename(two) === HOOK && `${word(one, p)} ${word(two, p)} ${rest.join(' ')}` === command) return two;
  return two === 'hook' && path.basename(one) === NAME && `${word(one, p)} hook ${rest.join(' ')}` === command ? one : null;
}

function owned(p: Paths, apps: string[]): Mine {
  const path = p.platform === 'win32' ? win32 : posix;
  const noted = Object.entries(book(p)?.all ?? {}).flatMap(([key, value]) => (dig(value, 'program') === true ? [key] : []));
  const files = new Set([...apps, ...noted].filter(Boolean).flatMap((app) => [app, beside(app, p), beside(app, p, NAME)]));
  const folders = [p.state, join(p.home, '.agent-ctx')].flatMap((dir) => (dir ? [path.join(dir, 'app')] : []));
  const plugins = join(p.home, '.claude', 'plugins');
  const ours = (file: string): boolean => {
    if (files.has(file) || folders.includes(path.dirname(file))) return true;
    const rel = relative(plugins, file).split(/[\\/]/);
    return rel.at(-1) === HOOK && rel.at(-2) === 'scripts' && ((rel[0] === 'cache' && rel[1] === NAME && rel[2] === NAME) || (rel[0] === 'marketplaces' && rel[1] === NAME));
  };
  return (value) => {
    const text = dig(value, 'command');
    const file = typeof text === 'string' ? shaped(text, p) : null;
    return file !== null && ours(file);
  };
}

function print(doc: Obj, before: string | null): string {
  const indent = /\n([ \t]+)"/.exec(before ?? '')?.[1] ?? '  ';
  const text = JSON.stringify(doc, null, indent) + (before === null || before.endsWith('\n') ? '\n' : '');
  return before?.includes('\r\n') ? text.replace(/\n/g, '\r\n') : text;
}

function say(file: string, things: string, verb: Verb, app: string): string {
  const be = things.includes('hooks') ? 'are' : 'is';
  const lead = things[0].toUpperCase() + things.slice(1);
  if (verb === 'created') return `${file} is created with ${things}.`;
  if (verb === 'added') return `${lead} ${be} added to ${file}.`;
  if (verb === 'updated') return `${lead} ${be} updated in ${file} for the program path ${app}.`;
  if (verb === 'removed') return `${lead} ${be} removed from ${file}.`;
  return `${file} contained only ${NAME} entries and is removed.`;
}

function alone(file: string, before: string | null, why: string, on: boolean, hand: string | ((why: string) => string)): Change {
  const next = on ? `To connect by hand, ${typeof hand === 'string' ? hand : hand(why)}.` : `To disconnect by hand, remove every ${NAME} entry from the file.`;
  return { file, what: `${file} ${why} and was left alone. ${next}`, before, after: before };
}

function guarded(target: string, p: Paths, on: boolean, hand: string | ((why: string) => string), make: (file: string, before: string | null) => Change[]): Change[] {
  const file = locate(target, p);
  if (file === null) return [alone(target, null, LINK, on, hand)];
  const raw = fs.existsSync(file) ? fs.readFileSync(file) : null;
  const before = raw === null ? null : raw.toString('utf8');
  let why = raw === null || before === null ? '' : raw.length > LIMIT ? LARGE : Buffer.from(before, 'utf8').equals(raw) ? '' : BYTES;
  let out: Change[] = [];
  try {
    if (!why) out = make(file, before);
  } catch (error) {
    if (!(error instanceof Odd) && !(error instanceof RangeError)) throw error;
    why = error instanceof Odd ? error.message : DEEP;
  }
  const edit = !why && before !== null && out.some((change) => change.file === file && change.after !== change.before);
  if (edit && fs.statSync(file).nlink > 1) why = TWIN;
  try {
    if (edit && !why) fs.accessSync(file, fs.constants.W_OK);
  } catch {
    why = LOCKED;
  }
  if (!why) return out;
  return on || edit || HINT.test(before ?? '') ? [alone(file, before, why, on, hand)] : [];
}

function book(p: Paths): { file: string; all: Obj } | null {
  if (!p.state) return null;
  const file = join(p.state, RECORD);
  const all = loose(read(file));
  return { file, all: isObj(all) ? all : {} };
}

function mind(p: Paths, file: string, kept: string | null, craft: Craft, legacy: boolean): Mind & { whole: boolean | null } {
  const entry = book(p)?.all[file];
  const made = dig(entry, 'made');
  const guess = kept !== null ? { made: (keys: string[]) => !craft.has(kept, keys), sure: true, whole: false } : { made: () => legacy, sure: false, whole: null };
  const listed = (keys: string[]): boolean => Array.isArray(made) && made.some((one) => same(one, keys));
  if (!Array.isArray(made)) return guess;
  if (dig(entry, 'partial') === true) return guess.sure ? guess : { ...guess, made: (keys) => listed(keys) || guess.made(keys) };
  return { made: listed, sure: true, whole: dig(entry, 'whole') === true };
}

function fit(target: string, p: Paths, on: boolean, hand: string | ((why: string) => string), craft: Craft, legacy = false): Change[] {
  return guarded(target, p, on, hand, (file, before) => {
    const raw = fs.existsSync(file + BACKUP) ? fs.readFileSync(file + BACKUP) : null;
    const kept = raw === null ? null : raw.toString('utf8');
    const valid = raw === null || Buffer.from(kept ?? '', 'utf8').equals(raw);
    const known = mind(p, file, valid ? kept : null, craft, legacy);
    const record = book(p)?.file;
    if (on) {
      const next = craft.add(before, known);
      if (!next) return [];
      const verb = before === null ? 'created' : next.had ? 'updated' : 'added';
      const blind = next.had && !isObj(book(p)?.all[file]);
      const made = blind ? [...(craft.only?.(before ?? '') ?? []), ...next.made] : next.made;
      const note = record ? { note: { record, made, whole: before === null, fresh: !next.had, partial: blind, app: p.app } } : {};
      return [{ file, what: say(file, list(next.names), verb, p.app), before, after: next.text, copy: !next.had, ...note }];
    }
    if (before === null) return [];
    if (kept !== null && valid && craft.mend?.(before, kept)) return [{ file, what: `${file} ${MENDED} ${file}${BACKUP}.`, before, after: kept, ...(record ? { note: { record } } : {}) }];
    const rest = craft.cut(before, known);
    if (rest === null) return [];
    let after: string | null = rest.text;
    try {
      const again = valid && (kept !== null || known.whole !== false) ? craft.add(kept, { made: () => false, sure: true }) : null;
      const sharp: Mind = kept === null ? known : { made: (keys) => !!again?.made.some((one) => same(one, keys)), sure: true };
      const made = again && !again.had ? craft.cut(again.text, sharp) : null;
      if (made !== null && craft.like(made.text) === craft.like(rest.text)) after = kept;
    } catch (error) {
      if (!(error instanceof Odd) && !(error instanceof RangeError)) throw error;
    }
    return [{ file, what: say(file, list(rest.names), after === null ? 'gone' : 'removed', p.app), before, after, ...(record ? { note: { record } } : {}) }];
  });
}

function has(text: string, keys: string[]): boolean {
  if (hollow(text)) return false;
  try {
    return peek(text, keys) !== undefined;
  } catch (error) {
    if (error instanceof Odd) return true;
    throw error;
  }
}

function absent(text: string, path: string[]): string[][] {
  return path.slice(0, -1).flatMap((_key, n) => (peek(text, path.slice(0, n + 1)) === undefined ? [path.slice(0, n + 1)] : []));
}

function exact(text: string): void {
  const doc = loose(text.startsWith(BOM) ? text.slice(1) : text);
  if (!isObj(doc)) throw new Odd(doc === undefined ? STRICT : LAYOUT);
}

function entry(path: string[], server: Obj, fresh: Obj, strict: boolean, stamp = ''): Craft {
  const whole = [...path, NAME];
  const names = [`the server ${NAME}`];
  const now = (text: string): unknown => {
    if (strict) exact(text);
    const mark = stamp ? peek(text, [stamp]) : undefined;
    if (mark !== undefined && mark !== 1) throw new Odd(LAYOUT);
    const had = peek(text, whole);
    if (had !== undefined && !local(had)) throw new Odd(isObj(had) ? FOREIGN : UNSAFE);
    return had;
  };
  const stamped = (text: string, made: string[][]): string => {
    if (!stamp || peek(text, [stamp]) !== undefined) return text;
    made.push([stamp]);
    return put(text, [stamp], 1, true);
  };
  return {
    like: squeezed,
    has,
    only(text) {
      const out: string[][] = [];
      for (let k = path.length; k >= 1; k -= 1) {
        const box = peek(text, path.slice(0, k));
        if (!isObj(box) || !same(Object.keys(box), [k === path.length ? NAME : path[k]])) break;
        out.push(path.slice(0, k));
      }
      return out;
    },
    add(text) {
      if (text === null || hollow(text)) {
        const doc = whole.reduceRight<Obj>((inner, key) => ({ [key]: inner }), fresh);
        const made = [...whole.slice(0, -1).map((_key, n) => whole.slice(0, n + 1)), ...(stamp ? [[stamp]] : [])];
        return { text: (text?.startsWith(BOM) ? BOM : '') + print(stamp ? { [stamp]: 1, ...doc } : doc, null), had: false, made, names };
      }
      const had = now(text);
      const made: string[][] = [];
      if (had === undefined) {
        made.push(...absent(text, whole));
        return { text: stamped(put(text, whole, fresh), made), had: false, made, names };
      }
      const out = stamped(Object.keys(server).reduce((next, key) => (same(dig(had, key), server[key]) ? next : put(next, [...whole, key], server[key])), text), made);
      return out === text ? null : { text: out, had: true, made, names };
    },
    cut(text, known) {
      if (hollow(text) || now(text) === undefined) return null;
      let out = pull(text, whole, (keys) => !known.made(keys));
      if (stamp && known.sure && known.made([stamp])) out = pull(out, [stamp], () => true);
      return { text: out, names };
    },
  };
}

function turns(hooks: Hooks, mine: Mine, strict: boolean): Craft {
  const { events, entry: lone, groups, root, nested, version } = hooks;
  const above: string[] = root ? [] : ['hooks'];
  const names = [`the ${NAME} hooks for ${list(events)}`];
  const fresh = (event: string): Obj[] => groups?.[event] ?? [lone];
  const units = (item: unknown): unknown[] => {
    const all = nested ? dig(item, 'hooks') : [item];
    return Array.isArray(all) ? all : [];
  };
  const base = (text: string): Obj => {
    if (strict) exact(text);
    const all = peek(text, above);
    if (all === undefined && above.length) return {};
    if (!isObj(all)) throw new Odd(LAYOUT);
    return all;
  };
  const strip = (text: string, event: string, keep: (keys: string[]) => boolean): string => {
    const items = peek(text, [...above, event]);
    let out = text;
    for (let at = Array.isArray(items) ? items.length - 1 : -1; at >= 0; at -= 1) {
      const all = units((items as unknown[])[at]);
      const hits = all.flatMap((hook, k) => (mine(hook) ? [k] : [])).reverse();
      if (hits.length && hits.length === all.length) out = pull(out, [...above, event, at], keep);
      else for (const k of hits) out = pull(out, [...above, event, at, 'hooks', k], keep);
    }
    return out;
  };
  return {
    like: squeezed,
    has,
    only(text) {
      if (hollow(text)) return [];
      const held = base(text);
      const lists = Object.keys(held).filter((event) => Array.isArray(held[event]) && (held[event] as unknown[]).length > 0 && (held[event] as unknown[]).every((item) => units(item).length > 0 && units(item).every(mine)));
      return [...lists.map((event) => [...above, event]), ...(!root && lists.length && lists.length === Object.keys(held).length ? [['hooks']] : [])];
    },
    add(text, known) {
      const all = Object.fromEntries(events.map((event) => [event, fresh(event)]));
      if (text === null || hollow(text)) {
        const doc = root ? all : { ...(version ? { version: 1 } : {}), hooks: all };
        const made = [...(root ? [] : [['hooks']]), ...events.map((event) => [...above, event]), ...(version ? [['version']] : [])];
        return { text: (text?.startsWith(BOM) ? BOM : '') + print(doc, null), had: false, made, names };
      }
      const held = base(text);
      let out = text;
      let had = false;
      for (const event of Object.keys(held).filter((name) => !events.includes(name) && Array.isArray(held[name]))) {
        const next = strip(out, event, (keys) => !known.made(keys));
        had ||= next !== out;
        out = next;
      }
      const made: string[][] = !root && peek(out, ['hooks']) === undefined ? [['hooks']] : [];
      for (const event of events) {
        const items = Object.hasOwn(held, event) ? held[event] ?? null : null;
        const want = fresh(event);
        if (items !== null && !Array.isArray(items)) throw new Odd(LAYOUT);
        const hits = (items ?? []).flatMap((group, at) => (units(group).some(mine) ? [at] : []));
        if (items !== null && hits.length === want.length && hits.every((at, k) => same(items[at], want[k]))) continue;
        had ||= hits.length > 0;
        const one = items !== null && hits.length === 1 && want.length === 1 ? items[hits[0]] : null;
        const command = dig(units(want[0])[0], 'command');
        if (items === null) {
          out = put(out, [...above, event], want);
          if (!Object.hasOwn(held, event)) made.push([...above, event]);
        } else if (nested && isObj(one) && units(one).length === 1 && same({ ...one, hooks: [{ ...(units(one)[0] as Obj), command }] }, want[0])) out = put(out, [...above, event, hits[0], 'hooks', 0, 'command'], command);
        else if (!nested && isObj(one) && same({ ...one, command }, want[0])) out = put(out, [...above, event, hits[0], 'command'], command);
        else {
          out = strip(out, event, () => true);
          const left = (peek(out, [...above, event]) as unknown[]).length;
          want.forEach((group, k) => void (out = put(out, [...above, event, left + k], group)));
        }
      }
      if (out !== text && version && peek(out, ['version']) === undefined) {
        out = put(out, ['version'], 1, true);
        made.push(['version']);
      }
      return out === text ? null : { text: out, had, made, names };
    },
    cut(text, known) {
      if (hollow(text)) return null;
      const held = base(text);
      let out = Object.keys(held).reduce((next, event) => (Array.isArray(held[event]) ? strip(next, event, (keys) => !known.made(keys)) : next), text);
      if (out === text) return null;
      if (version && known.sure && known.made(['version'])) out = pull(out, ['version'], () => true);
      return { text: out, names };
    },
  };
}

function sole(doc: Obj, events: string[], items: (doc: unknown) => unknown, mine: Mine): Craft {
  const names = [`the ${NAME} hooks for ${list(events)}`];
  const run = (item: unknown): unknown => dig(item, 'bash') ?? (typeof dig(item, 'powershell') === 'string' ? String(dig(item, 'powershell')).replace(/^& /, '') : undefined) ?? dig(item, 'action', 'command');
  const now = (text: string): unknown => {
    exact(text);
    const had = loose(text.startsWith(BOM) ? text.slice(1) : text);
    const all = items(had);
    if (!Array.isArray(all) || !all.length || !all.every((item) => mine({ command: run(item) }))) throw new Odd(STRANGER);
    return had;
  };
  return {
    like: squeezed,
    has,
    add(text) {
      const mark = text?.startsWith(BOM) ? BOM : '';
      if (text === null || hollow(text)) return { text: mark + print(doc, null), had: false, made: [], names };
      return same(now(text), doc) ? null : { text: mark + print(doc, text), had: true, made: [], names };
    },
    cut: (text) => (hollow(text) ? null : (now(text), { text: '', names })),
  };
}

function block(value: Obj, mine: Mine): Craft {
  const names = [`the ${NAME} hooks for ${list(Object.keys(value))}`];
  const hooks = (node: unknown): unknown[] => (Array.isArray(node) ? node.flatMap(hooks) : !isObj(node) ? [] : typeof node.command === 'string' ? [node] : Object.values(node).flatMap(hooks));
  const now = (text: string): unknown => {
    exact(text);
    const had = peek(text, [NAME]);
    const runs = hooks(had);
    if (had !== undefined && !(isObj(had) && runs.length && runs.every(mine))) throw new Odd(UNSAFE);
    return had;
  };
  return {
    like: squeezed,
    has,
    add(text) {
      if (text === null || hollow(text)) return { text: (text?.startsWith(BOM) ? BOM : '') + print({ [NAME]: value }, null), had: false, made: [], names };
      const had = now(text);
      return same(had, value) ? null : { text: put(text, [NAME], value), had: had !== undefined, made: [], names };
    },
    cut: (text) => (hollow(text) || now(text) === undefined ? null : { text: pull(text, [NAME], () => true), names }),
  };
}

function both(one: Craft, two: Craft): Craft {
  return {
    like: one.like,
    has: one.has,
    only: (text) => [...(one.only?.(text) ?? []), ...(two.only?.(text) ?? [])],
    add(text, known) {
      const first = one.add(text, known);
      const next = two.add(first?.text ?? text, known);
      const last = next ?? first;
      if (!last) return null;
      return { text: last.text, had: !!(first?.had || next?.had), made: [...(first?.made ?? []), ...(next?.made ?? [])], names: [...(first?.names ?? []), ...(next?.names ?? [])] };
    },
    cut(text, known) {
      const first = one.cut(text, known);
      const next = two.cut(first?.text ?? text, known);
      const last = next ?? first;
      return last && { text: last.text, names: [...(first?.names ?? []), ...(next?.names ?? [])] };
    },
  };
}

function survey(text: string) {
  const lines = text.split('\n');
  const { hush, at } = lined(text);
  const all: Part[] = [{ path: [], array: false, from: -1, to: lines.length }];
  at.forEach((row, n) => {
    if (!row?.head) return;
    all[all.length - 1].to = n;
    all.push({ path: row.path, array: row.array, from: n, to: lines.length });
  });
  const end = (part: Part): number => {
    let to = part.to;
    while (to > part.from + 1 && idle(lines[to - 1])) to -= 1;
    return to;
  };
  const pairs = (part: Part): (Pair | null)[] =>
    lines.slice(part.from + 1, end(part)).map((_line, n) => {
      const row = at[part.from + 1 + n];
      return row?.value ? { name: row.path.join('.'), full: [...part.path, ...row.path], value: text.slice(row.value.from, row.value.to), held: texts(row.value) } : null;
    });
  const mine = all.filter((part) => ours(part.path));
  const main = mine.filter((part) => part.path.length === 2 && !part.array);
  const inline = (pair: Pair | null): boolean => pair !== null && (ours(pair.full) || (pair.full.join() === LIST && pair.value.includes(NAME)));
  const clash = main.length > 1 || mine.some((part) => part.array) || all.some((part) => !ours(part.path) && pairs(part).some(inline));
  const root = pairs(all[0]).some((pair) => pair !== null && pair.full.length === 1 && pair.full[0] === LIST);
  const list = all.some((part) => part.array && part.path.length === 1 && part.path[0] === LIST);
  const cut = (): string => {
    const gone = new Set<number>();
    for (const part of mine) {
      for (let n = part.from; n < end(part); n += 1) gone.add(n);
      if (part.from > 0 && lines[part.from - 1].trim() === '') gone.add(part.from - 1);
    }
    return lines.filter((_line, n) => !gone.has(n)).join('\n');
  };
  return { lines, hush, end, pairs, mine, main: main.at(0), clash, root, list, cut };
}

function toml(target: string, p: Paths, on: boolean, command: string, args: string[]): Change[] {
  const rows = [`[${LIST}.${NAME}]`, `command = ${quote(command)}`, `args = [${args.map(quote).join(', ')}]`];
  const flat = `${NAME} = { command = ${quote(command)}, args = [${args.map(quote).join(', ')}] }`;
  const hand = (why: string): string => (why === INLINE ? `put ${flat} inside the value of ${LIST} as an inline table` : `add the table ${rows[0]} with ${rows[1]} and ${rows[2]}`);
  const names = [`the table ${LIST}.${NAME}`];
  const valid = (text: string): boolean => {
    try {
      tabled(text);
      return true;
    } catch (error) {
      if (error instanceof Odd) return false;
      throw error;
    }
  };
  const look = (text: string) => {
    const s = survey(text);
    if (s.clash) throw new Odd(UNSAFE);
    if (s.root) throw new Odd(INLINE);
    if (s.list) throw new Odd(`has ${LIST} in a form unsafe for a text edit`);
    const body = s.main ? s.pairs(s.main) : [];
    const values = (name: string): (string[] | null)[] => body.flatMap((pair) => (pair?.name === name ? [pair.held] : []));
    if (s.main && !local({ command: values('command')[0]?.[0], args: values('args')[0] })) throw new Odd(FOREIGN);
    return { ...s, body, values };
  };
  const outside = (text: string): string => {
    let inside = false;
    return JSON.stringify(tabled(text).flatMap((row) => {
      if (row.head) inside = ours(row.path);
      return inside ? [] : [[row.head ? (row.array ? 2 : 1) : 0, row.path, row.value ? text.slice(row.value.from, row.value.to) : '']];
    }));
  };
  const back = (before: string, after: string, gone: boolean): string => {
    if (!valid(after) || outside(before) !== outside(after)) throw new Odd(LAYOUT);
    const now = look(after);
    if (gone ? now.mine.length : !same(now.values('command'), [[command]]) || !same(now.values('args'), [args])) throw new Odd(LAYOUT);
    return after;
  };
  return fit(target, p, on, hand, {
    like: (text) => text.trimEnd(),
    has: () => true,
    mend(text, kept) {
      if (valid(text) || !valid(kept)) return false;
      const tail = /(?:^|\r?\n)\[mcp_servers\.agent-ctx\]\r?\ncommand = ("(?:[^"\\]|\\.)*")\r?\nargs = (\[[^\n]*\])\r?\n?$/.exec(text);
      return !!tail && local({ command: loose(tail[1]), args: loose(tail[2]) }) && text.slice(0, tail.index).trimEnd() === kept.trimEnd();
    },
    add(text) {
      if (text === null) return { text: `${rows.join('\n')}\n`, had: false, made: [], names };
      const { lines, hush, end, mine, main, cut, body, values } = look(text);
      if (same(values('command'), [[command]]) && same(values('args'), [args])) return null;
      const cr = text.includes('\r\n') ? '\r' : '';
      const fresh = rows.map((row) => row + cr);
      let after = '';
      if (main) {
        const from = main.from + 1;
        const old = lines.slice(from, end(main));
        if (!old.every((line, n) => body[n] || (idle(line) && !hush[from + n]))) throw new Odd(UNSAFE);
        const set = rows.slice(1).map((row) => row.split(' = ')[0]);
        const rest = old.filter((_line, n) => !set.includes(body[n]?.name ?? ''));
        after = [...lines.slice(0, from), ...fresh.slice(1), ...rest, ...lines.slice(end(main))].join('\n');
      } else {
        const rest = cut();
        after = `${rest}${rest === '' || rest.endsWith('\n') ? '' : `${cr}\n`}${rest.trim() === '' ? '' : `${cr}\n`}${fresh.join('\n')}\n`;
      }
      return { text: back(text, after, false), had: mine.length > 0, made: [], names };
    },
    cut(text) {
      const now = look(text);
      return now.mine.length ? { text: back(text, now.cut(), true), names } : null;
    },
  }, true);
}

function noted(target: string, path: string[], server: Obj, fresh: Obj, p: Paths, on: boolean, how: { typed?: string; strict?: boolean; stamp?: string; legacy?: boolean } = {}): Change[] {
  return fit(target, p, on, how.typed || `add "${NAME}": ${JSON.stringify(fresh)} under ${path.join('.')}`, entry(path, server, fresh, !!how.strict, how.stamp), how.legacy);
}

function hooked(hooks: Hooks): string {
  return `add ${JSON.stringify(hooks.entry)} under ${hooks.root ? '' : 'hooks for '}${list(hooks.events)}`;
}

function yaml(target: string, p: Paths, on: boolean, command: string, args: string[]): Change[] {
  const fields: [string, string][] = [['type', 'stdio'], ['name', NAME], ['enabled', 'true'], ['cmd', quote(command)], ['args', `[${args.map(quote).join(', ')}]`], ['env_keys', '[]'], ['envs', '{}'], ['timeout', '300']];
  const hand = `add the block ${NAME} under ${GROWN} with ${list(fields.map(([key, value]) => `${key}: ${value}`))}`;
  const names = [`the extension ${NAME}`];
  const now = (text: string): unknown => {
    const had = held(text, GROWN, NAME);
    if (had !== undefined && !local({ command: dig(had, 'cmd'), args: dig(had, 'args') })) throw new Odd(isObj(had) ? FOREIGN : UNSAFE);
    return had;
  };
  return fit(target, p, on, hand, {
    like: (text) => text.trimEnd(),
    has: (text, keys) => keys[0] !== GROWN || tops(text, GROWN),
    only: (text) => (same(members(text, GROWN), [NAME]) ? [[GROWN]] : []),
    add(text) {
      now(text ?? '');
      const grew = !tops(text, GROWN);
      const next = plant(text ?? '', GROWN, NAME, fields, ['cmd', 'args']);
      return next && { ...next, made: grew && !next.had ? [[GROWN]] : [], names };
    },
    cut: (text, known) => (now(text) === undefined ? null : { text: uproot(text, GROWN, NAME, !known.made([GROWN])) ?? text, names }),
  });
}

function vibe(target: string, p: Paths, on: boolean, command: string, args: string[]): Change[] {
  const fields: [string, string][] = [['name', quote(NAME)], ['transport', '"stdio"'], ['command', quote(command)], ['args', `[${args.map(quote).join(', ')}]`]];
  const hand = `add a server with ${list(fields.map(([key, value]) => `${key} = ${value}`))} to ${LIST}`;
  const names = [`the ${NAME} table of ${LIST}`];
  const now = (text: string): unknown => {
    const had = listed(text, LIST, NAME);
    if (had !== undefined && !local(had)) throw new Odd(FOREIGN);
    return had;
  };
  return fit(target, p, on, hand, {
    like: (text) => text.trimEnd(),
    has: () => true,
    add(text) {
      now(text ?? '');
      const next = enlist(text ?? '', LIST, NAME, fields, ['command', 'args']);
      return next && { ...next, made: [], names };
    },
    cut: (text) => (now(text) === undefined ? null : { text: delist(text, LIST, NAME) ?? text, names }),
  });
}

const HOOKS = 'hooks';
const TAKEN = `has a hook named ${NAME} of another program`;
const VIBE_HOOKS: [string, string][] = [
  [NAME, 'pre_agent'],
  [`${NAME}-start`, 'session_start'],
  [`${NAME}-tool`, 'post_tool'],
  [`${NAME}-reply`, 'post_agent'],
];

function vibeHooks(target: string, p: Paths, on: boolean): Change[] {
  const command = quote(line(p, 'vibe'));
  const tables = VIBE_HOOKS.map(([name, type]): [string, [string, string][]] => [name, [['name', quote(name)], ['type', quote(type)], ['command', command]]]);
  const hand = `add ${list(tables.map(([, fields]) => `a table with ${fields.map(([key, value]) => `${key} = ${value}`).join(', ')}`))} to ${HOOKS}`;
  const names = [`the ${tables.length} ${NAME} tables of ${HOOKS}`];
  const now = (text: string): boolean => {
    let any = false;
    for (const [name] of tables) {
      const had = listed(text, HOOKS, name);
      if (had === undefined) continue;
      const run = dig(had, 'command');
      if (typeof run !== 'string' || !run.endsWith(' --agent vibe')) throw new Odd(TAKEN);
      any = true;
    }
    return any;
  };
  return fit(target, p, on, hand, {
    like: (text) => text.trimEnd(),
    has: () => true,
    add(text) {
      now(text ?? '');
      let next = text ?? '';
      let had = true;
      let changed = false;
      for (const [name, fields] of tables) {
        const step = enlist(next, HOOKS, name, fields, ['type', 'command']);
        if (!step) continue;
        changed = true;
        had &&= step.had;
        next = step.text;
      }
      return changed ? { text: next, had, made: [], names } : null;
    },
    cut(text) {
      if (!now(text)) return null;
      let next = text;
      for (const [name] of tables) next = delist(next, HOOKS, name) ?? next;
      return { text: next, names };
    },
  });
}

function whole(body: string): Craft {
  const names = [`one ${NAME} slash command`];
  const ours = (text: string): void => {
    if (!text.includes(NAME)) throw new Odd(OTHER);
  };
  return {
    like: (text) => text.trim(),
    has: () => false,
    add(text) {
      if (text === body) return null;
      if (text !== null && text.trim()) ours(text);
      return { text: body, had: text !== null && text.trim() !== '', made: [], names };
    },
    cut: (text) => (text.trim() ? (ours(text), { text: '', names }) : null),
  };
}

interface Slash { folder: string; file(word: Word): string[]; body(word: Word, me: string): string; typed(word: Word): string }

function skill(folder: string, mark = '/'): Slash {
  const name = (word: Word): string => `${NAME}-${word}`;
  return {
    folder,
    file: (word) => [name(word), SKILL],
    body: (word, me) => `---\nname: ${name(word)}\ndescription: ${ABOUT[word]} Use only when the person types this command.\ndisable-model-invocation: true\n---\n\n${asked(word, me)}\n`,
    typed: (word) => `${mark}${name(word)}`,
  };
}

function slashes(agent: Agent, p: Paths, on: boolean): Slash | null {
  if (SHARED.includes(agent)) return skill(join(p.home, '.agents', 'skills'), agent === 'codex' ? '$' : '/');
  if (agent === 'claude-code') return on && (p.node || recorded(p)) ? null : skill(join(p.home, '.claude', 'skills'));
  if (agent === 'antigravity') return skill(join(p.home, '.gemini', 'config', 'skills'));
  if (agent === 'devin') return skill(join(folders(p).devin, 'skills'));
  if (agent === 'cline') return skill(join(folders(p).cline, 'skills'));
  if (agent === 'opencode') return { folder: join(folders(p).opencode, 'commands'), file: (word) => [`${NAME}-${word}.md`], body: (word, me) => `---\ndescription: ${ABOUT[word]}\n---\n\n${asked(word, me)}\n`, typed: (word) => `/${NAME}-${word}` };
  if (agent === 'gemini') return { folder: join(p.home, '.gemini', 'commands', NAME), file: (word) => [`${word}.toml`], body: (word, me) => `description = ${JSON.stringify(ABOUT[word])}\nprompt = ${JSON.stringify(asked(word, me))}\n`, typed: (word) => `/${NAME}:${word}` };
  return null;
}

export function slash(agent: Agent, p: Paths, word: Word): string | null {
  if (agent === 'goose') return `/prompt ${word}`;
  if (agent === 'claude-code' && (p.node || recorded(p))) return `/${NAME}:${word}`;
  return slashes(agent, p, true)?.typed(word) ?? null;
}

const told = (folder: string, on: boolean): string => `The ${NAME} slash commands are ${on ? 'written to' : 'removed from'} ${folder}.`;

function written(set: Slash, p: Paths, on: boolean): Change[] {
  const me = program(p);
  const what = told(set.folder, on);
  return WORDS.flatMap((word) => {
    const edits = fit(join(set.folder, ...set.file(word)), p, on, `write the text of the ${NAME} slash command ${word} as the whole file`, whole(set.body(word, me)));
    return edits.map((change) => (change.after !== change.before ? { ...change, what } : change));
  });
}

export function slashed(agents: Agent[], p: Paths, on: boolean): Change[] {
  const out: Change[] = [];
  for (const agent of agents) {
    const set = slashes(agent, p, on);
    for (const change of set ? written(set, p, on) : []) if (!out.some((one) => one.file === change.file)) out.push(change);
  }
  return out;
}

export function tidied(changes: Change[], p: Paths): Change[] {
  const folders = (IDS as Agent[]).flatMap((agent) => slashes(agent, p, false)?.folder ?? []);
  return swept(changes, p).map((change) => {
    const folder = change.folder ? folders.find((one) => change.file === one || dirname(change.file) === one) : undefined;
    return folder ? { ...change, what: told(folder, false) } : change;
  });
}

function swept(edits: Change[], p: Paths): Change[] {
  const out = [...edits];
  for (let grew = true; grew; ) {
    grew = false;
    for (const { file, before, after } of [...out]) {
      const dir = dirname(file);
      if (!file || before === null || after !== null || dir === p.home || out.some((change) => change.file === dir)) continue;
      const empty = tidy(dir, out, p);
      out.push(...empty);
      grew ||= empty.length > 0;
    }
  }
  return out;
}

function tidy(folder: string, edits: Change[], p: Paths): Change[] {
  const gone = edits.filter((change) => change.before !== null && change.after === null).map((change) => change.file);
  const record = book(p);
  if (!record || dig(record.all[folder], 'folder') !== true || !gone.length || !fs.existsSync(folder) || fs.readdirSync(folder).some((name) => !gone.includes(join(folder, name)))) return [];
  return [{ file: folder, what: `The folder ${folder} is removed, because no file is left in the folder.`, before: '', after: null, folder: true, note: { record: record.file } }];
}

function cleared(file: string, edits: Change[], p: Paths, on: boolean): Change[] {
  const out = [...edits];
  for (let dir = dirname(file); !on && dir !== p.home && dir !== dirname(dir); dir = dirname(dir)) {
    const empty = tidy(dir, out, p);
    if (!empty.length) break;
    out.push(...empty);
  }
  return out;
}

function records(p: Paths): unknown {
  return dig(loose(load(join(p.home, '.claude', 'plugins', 'installed_plugins.json'), p)), 'plugins');
}

function recorded(p: Paths): boolean | null {
  const all = records(p);
  return isObj(all) ? Object.keys(all).some((name) => name.split('@')[0] === NAME) : null;
}

function numbers(version: unknown): number[] | null {
  const row = typeof version === 'string' ? RELEASE.exec(version.trim()) : null;
  return row ? row.slice(1).map(Number) : null;
}

function below(a: number[], b: number[]): boolean {
  const at = a.findIndex((part, k) => part !== b[k]);
  return at >= 0 && a[at] < b[at];
}

export function older(p: Paths, version: string): string | null {
  const mine = numbers(version);
  const entry = dig(records(p), `${NAME}@${NAME}`);
  const installs = (Array.isArray(entry) ? entry : [entry]).filter((one): one is Obj => isObj(one) && (one.scope === undefined || one.scope === 'user'));
  if (!mine || !installs.length) return null;
  const read = installs.map((one): [unknown, number[] | null] => [one.version, numbers(one.version)]);
  const low = read.filter((pair): pair is [string, number[]] => pair[1] !== null && below(pair[1], mine)).sort((a, b) => (below(a[1], b[1]) ? -1 : 1))[0];
  return low ? low[0].trim() : read.some(([, parts]) => parts === null) ? '' : null;
}

function plugin(p: Paths, on: boolean, version = ''): Change[] {
  const step = (run: string[], what: string): Change => ({ file: '', what: `${what} with the command ${run.join(' ')}.`, before: null, after: null, run });
  if (recorded(p) !== on) return [on ? step(['claude', 'plugin', 'install', NAME, '--marketplace', `sohan-bhat/${NAME}`], `The plugin ${NAME} is installed in Claude Code`) : step(['claude', 'plugin', 'uninstall', NAME], `The plugin ${NAME} is removed from Claude Code`)];
  const from = on ? older(p, version) : null;
  if (from === null) return [];
  return [step(['claude', 'plugin', 'marketplace', 'update', NAME], `The marketplace ${NAME} is refreshed in Claude Code`), step(['claude', 'plugin', 'update', `${NAME}@${NAME}`], `The plugin ${NAME} is updated in Claude Code${from && ` from version ${from}`}`)];
}

function direct(p: Paths, on: boolean, quiet = false): Change[] {
  const listing = join(p.home, '.claude.json');
  const text = load(listing, p);
  const now = dig(loose(text), 'mcpServers', NAME);
  const [command, args] = launch(p, 'claude-code');
  const add = ['add', '--scope', 'user', NAME, '--', command, ...args];
  const foreign = now !== undefined && !local(now);
  if (foreign && (on || quiet)) return quiet ? [] : [alone(listing, text, FOREIGN, true, `run claude mcp ${add.map((part) => word(part, p)).join(' ')} once the other connection is removed`)];
  const fine = on && same(dig(now, 'command'), command) && same(dig(now, 'args'), args);
  const calls = foreign ? [] : [...(!fine && (on ? now !== undefined : former(now).length) ? [['remove', NAME, '--scope', 'user']] : []), ...(on && !fine ? [add] : [])];
  const runs = calls.map((rest): Change => {
    const run = ['claude', 'mcp', ...rest];
    const what = `The server ${NAME} is ${rest[0] === 'add' ? 'added to' : 'removed from'} Claude Code with the command ${run.map((part) => word(part, p)).join(' ')}.`;
    return { file: '', what, before: null, after: null, run };
  });
  const hook = line(p, 'claude-code');
  const groups = Object.fromEntries(Object.entries(PLUGIN.hooks as Record<string, Obj[]>).map(([event, all]) => [event, all.map((group) => ({ ...group, hooks: (group.hooks as Obj[]).map((one) => ({ ...one, command: hook })) }))]));
  const hooks: Hooks = { events: Object.keys(groups), nested: true, version: false, entry: { hooks: [{ type: 'command', command: hook }] }, groups };
  const notes = foreign ? [alone(listing, text, FOREIGN, false, '')] : [];
  return [...runs, ...notes, ...fit(join(p.home, '.claude', 'settings.json'), p, on, hooked(hooks), turns(hooks, owned(p, [p.app, ...former(now)]), true), true)];
}

function claude(p: Paths, on: boolean, version = ''): Change[] {
  if (!on) return [...plugin(p, false), ...direct(p, false)];
  if (p.node) return [...plugin(p, true, version), ...direct(p, false, true)];
  if (!recorded(p)) return direct(p, true);
  return [{ file: '', what: `The plugin ${NAME} is already installed in Claude Code and stays the one connection.`, before: null, after: null }, ...plugin(p, true, version), ...direct(p, false, true)];
}

function major(p: Paths): number | null {
  const found = seek(p, 'opencode', [join(p.home, '.opencode', 'bin')], ['.exe']);
  if (!found) return null;
  const done = spawnSync(found, ['--version'], { encoding: 'utf8', timeout: WAITED, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, maxBuffer: 65536 });
  const row = (done.stdout ?? '').split(/\r?\n/).map((one) => one.trim()).find((one) => SHOWN.test(one));
  return row ? Number(SHOWN.exec(row)?.[1]) : null;
}

function opencode(folder: string, p: Paths, on: boolean, run: string[]): Change[] {
  const files = ['opencode.json', 'opencode.jsonc'].map((name) => join(folder, name));
  const there = files.filter((file) => fs.existsSync(file));
  const kept: Obj = { command: run };
  const forms: Record<1 | 2, { path: string[]; fresh: Obj }> = { 1: { path: ['mcp'], fresh: { type: 'local', ...kept, enabled: true } }, 2: { path: ['mcp', 'servers'], fresh: { type: 'local', ...kept } } };
  const shape = (form: 1 | 2): string => `"${NAME}": ${JSON.stringify(forms[form].fresh)} under ${forms[form].path.join('.')}`;
  const craft = (form: 1 | 2): Craft => entry(forms[form].path, kept, forms[form].fresh, false);
  const either = `add ${shape(1)} for OpenCode 1 or ${shape(2)} for OpenCode 2`;
  const pick = (doc: unknown): Craft => {
    const [one, two] = [dig(doc, 'mcp', NAME) !== undefined, dig(doc, 'mcp', 'servers', NAME) !== undefined];
    return one && two ? both(craft(1), craft(2)) : craft(one ? 1 : 2);
  };
  if (!on) return cleared(files[0], there.flatMap((file) => fit(file, p, false, either, pick(relaxed(load(file, p))))), p, false);
  const version = major(p);
  const hand = version === 1 ? `add ${shape(1)}` : version === 2 ? `run opencode mcp add ${NAME} --global -- ${run.map((part) => word(part, p)).join(' ')}` : either;
  if (there.length > 1) return [alone(there[0], load(there[0], p), `lies beside ${there[1]} with no stated order`, true, hand)];
  const file = there[0] ?? files[0];
  const text = there.length ? load(file, p) : null;
  const servers = dig(relaxed(text), 'mcp', 'servers');
  const set = isObj(servers) && !['type', 'command', 'url'].some((key) => Object.hasOwn(servers, key));
  const form = version === 1 ? 1 : (version === 2 && servers === undefined) || ((version === 2 || version === null) && set) ? 2 : 0;
  if (form) return fit(file, p, true, hand, craft(form));
  return version === null && same(dig(relaxed(text), 'mcp', NAME, 'command'), run) ? [] : [alone(file, text, VERSION, true, hand)];
}

type Own = [Obj, string[], (doc: unknown) => unknown];

function pilot(p: Paths): Own {
  const win = p.platform === 'win32';
  const at = (event: string): Obj => {
    const run = `${line(p, 'copilot')} --event ${event}`;
    return { type: 'command', ...(win ? { powershell: `& ${run}` } : { bash: run }), timeoutSec: WAIT };
  };
  const items = (doc: unknown): unknown => {
    const all = dig(doc, HOOKS);
    return isObj(all) && Object.values(all).every(Array.isArray) ? Object.values(all).flat() : null;
  };
  return [{ version: 1, hooks: Object.fromEntries(PILOT.map((event) => [event, [at(event)]])) }, PILOT, items];
}

function kiro(p: Paths): Own {
  const action: Obj = { type: 'command', command: line(p, 'kiro') };
  const hook = (name: string, trigger: string, more: Obj = {}): Obj => ({ name, trigger, ...more, action, timeout: WAIT });
  const doc: Obj = { version: 'v1', hooks: [hook(NAME, TURN[0]), hook(`${NAME}-tool`, TURN[1], { matcher: 'write' }), hook(`${NAME}-stop`, TURN[2])] };
  return [doc, TURN, (one) => dig(one, HOOKS)];
}

function warp(p: Paths, on: boolean, server: Obj): Change[] {
  const hand = `add "${NAME}": ${JSON.stringify(server)} under ${SERVERS} in the MCP settings file of the terminal agent`;
  const place = (folder: string): Change[] => cleared(join(folder, '.mcp.json'), noted(join(folder, '.mcp.json'), [SERVERS], server, server, p, on, { strict: true }), p, on);
  const [desk, own] = [join(p.home, '.warp'), join(p.home, '.warp_cli')];
  if (!on) return [...place(desk), ...place(own)];
  const mark = terminal(p);
  const first = mark === null || windowed(p) ? place(desk) : [];
  if (mark === null) return first;
  if (p.platform === 'darwin') return [...first, ...place(own)];
  return [...first, alone(mark, null, `is part of the Warp terminal agent, with the MCP settings file for ${p.platform === 'linux' ? 'Linux' : 'Windows'} named on no vendor page,`, true, hand)];
}

function later(agent: Later, p: Paths, on: boolean): Change[] {
  const [command, args] = launch(p, agent);
  const server: Obj = { command, args };
  const folder = folders(p)[agent];
  if (agent === 'warp') return warp(p, on, server);
  if (agent === 'zed') return noted(join(folder, 'settings.json'), ['context_servers'], server, { ...server, env: {} }, p, on);
  if (agent === 'goose') return yaml(join(folder, 'config.yaml'), p, on, command, args);
  if (agent === 'vibe') return cleared(join(folder, 'config.toml'), [...vibe(join(folder, 'config.toml'), p, on, command, args), ...vibeHooks(join(folder, 'hooks.toml'), p, on)], p, on);
  if (agent === 'opencode') return opencode(folder, p, on, [command, ...args]);
  if (agent === 'amp') {
    const files = ['settings.json', 'settings.jsonc'].map((name) => join(folder, name));
    const there = files.filter((file) => fs.existsSync(file));
    const path = ['amp.mcpServers'];
    if (!on) return there.flatMap((file) => noted(file, path, server, server, p, false));
    if (there.length > 1) return [alone(there[0], load(there[0], p), `lies beside ${there[1]} with no stated order`, true, `add "${NAME}": ${JSON.stringify(server)} under ${path.join('.')}`)];
    return noted(there[0] ?? files[0], path, server, server, p, true);
  }
  const { at, lead, tail } = PLAIN[agent];
  const file = join(folder, ...at);
  const edits = noted(file, [SERVERS], server, { ...lead, ...server, ...tail }, p, on, { strict: true });
  const apps = [p.app, ...former(dig(loose(load(file, p)), SERVERS, NAME))];
  if (agent === 'copilot' || agent === 'kiro') {
    const target = join(folder, HOOKS, `${NAME}.json`);
    const [doc, events, items] = agent === 'copilot' ? pilot(p) : kiro(p);
    const own = fit(target, p, on, `add ${JSON.stringify(doc)} as the whole file`, sole(doc, events, items, owned(p, apps)));
    return cleared(file, [...edits, ...own, ...(on ? [] : tidy(dirname(target), own, p))], p, on);
  }
  if (agent !== 'devin' && agent !== 'droid') return cleared(file, edits, p, on);
  const group: Obj = { hooks: [{ type: 'command', command: line(p, agent) }] };
  const groups = { PostToolUse: [{ matcher: agent === 'devin' ? '^exec$' : 'Create|Edit|Execute', ...group }] };
  const hooks: Hooks = { events: TURN, nested: true, version: false, entry: group, groups, root: agent === 'droid' };
  const target = join(folder, agent === 'devin' ? 'config.json' : 'hooks.json');
  if (agent === 'droid' && on) {
    const [old, set] = [join(folder, 'hooks', 'hooks.json'), join(folder, 'settings.json')];
    const now = relaxed(load(target, p));
    const text = load(set, p);
    const other = dig(loose(text), 'hooks');
    const open = TURN.filter((event) => !isObj(now) || !Object.hasOwn(now, event));
    const taken = open.filter((event) => isObj(other) && Object.hasOwn(other, event));
    const why =
      !fs.existsSync(target) && fs.existsSync(old) ? `is absent while the older file ${old} is in use`
      : taken.length ? `has priority over the hooks for ${list(taken)} in ${set}`
      : open.length && text !== null && loose(text) === undefined && text.includes('hooks') ? `lies beside ${set}, which is not strict JSON`
      : '';
    if (why) return [...edits, alone(target, load(target, p), why, true, hooked(hooks))];
  }
  return cleared(file, [...edits, ...fit(target, p, on, hooked(hooks), turns(hooks, owned(p, apps), false))], p, on);
}

function changes(agent: Agent, p: Paths, on: boolean, version = ''): Change[] {
  if (agent === 'claude-code') return claude(p, on, version);
  if (Object.hasOwn(folders(p), agent)) return later(agent as Later, p, on);
  const [command, args] = launch(p, agent);
  const server: Obj = { command, args };
  if (agent === 'claude-desktop') return noted(desktop(p), [SERVERS], server, server, p, on, OLD);
  if (agent === 'grok') return toml(join(p.home, '.grok', 'config.toml'), p, on, command, args);
  if (agent === 'muse') {
    const entry: Obj = { transport: 'stdio', ...server, mode: 'optional' };
    return noted(join(p.home, '.config', 'muse', 'settings.json'), [LIST], entry, entry, p, on, { ...OLD, stamp: 'schema_version' });
  }
  const folder = agent === 'antigravity' ? join(p.home, '.gemini', 'config') : join(p.home, `.${agent}`);
  const run: Obj = { type: 'command', command: line(p, agent) };
  if (agent === 'antigravity') {
    const at = (event: string): Obj => ({ ...run, command: `${run.command} --event ${event}` });
    const value: Obj = { PreInvocation: [at('PreInvocation')], PostToolUse: [{ matcher: KEPT, hooks: [at('PostToolUse')] }], Stop: [at('Stop')] };
    const hand = `add "${NAME}": ${JSON.stringify(value)} at the top level`;
    const edits = [...noted(join(folder, 'mcp_config.json'), [SERVERS], server, server, p, on, OLD), ...fit(join(folder, 'hooks.json'), p, on, hand, block(value, owned(p, [p.app, ...former(dig(loose(load(join(folder, 'mcp_config.json'), p)), SERVERS, NAME))])), true)];
    return on ? edits : [...edits, ...tidy(folder, edits, p)];
  }
  if (agent === 'cursor') {
    const file = join(folder, 'mcp.json');
    const apps = [p.app, ...former(dig(loose(load(file, p)), SERVERS, NAME))];
    const hooks: Hooks = { events: ['sessionStart', 'beforeSubmitPrompt', 'postToolUse', 'afterAgentResponse', 'stop'], nested: false, version: true, entry: { command: run.command } };
    const entry: Obj = { type: 'stdio', ...server };
    return [...noted(file, [SERVERS], entry, entry, p, on, OLD), ...fit(join(folder, 'hooks.json'), p, on, hooked(hooks), turns(hooks, owned(p, apps), true), true)];
  }
  if (agent === 'codex') {
    const file = join(folder, 'config.toml');
    const value = (name: string): string[] => {
      try {
        const table = survey(load(file, p) ?? '');
        return (table.main ? table.pairs(table.main) : []).flatMap((pair) => (pair?.name === name ? pair.held ?? [] : []));
      } catch (error) {
        if (!(error instanceof Odd) && !(error instanceof RangeError)) throw error;
        return [];
      }
    };
    const apps = [p.app, ...former({ command: value('command')[0], args: value('args') })];
    const hooks: Hooks = { events: ['UserPromptSubmit', 'PostToolUse', 'Stop'], nested: true, version: false, entry: { hooks: [run] } };
    return [...toml(file, p, on, command, args), ...fit(join(folder, 'hooks.json'), p, on, hooked(hooks), turns(hooks, owned(p, apps), true), true)];
  }
  const file = join(folder, 'settings.json');
  const apps = [p.app, ...former(dig(loose(load(file, p)), SERVERS, NAME))];
  const hooks: Hooks = { events: ['BeforeAgent', 'AfterTool', 'AfterAgent'], nested: true, version: false, entry: { hooks: [{ name: NAME, ...run }] } };
  const hand = `add "${NAME}": ${JSON.stringify(server)} under ${SERVERS} and ${hooked(hooks)}`;
  return cleared(file, fit(file, p, on, hand, both(entry([SERVERS], server, server, true), turns(hooks, owned(p, apps), true)), true), p, on);
}

export function detect(p: Paths): Agent[] {
  const marks: [Agent, string[]][] = [
    ['claude-code', [join(p.home, '.claude'), join(p.home, '.claude.json')]],
    ['cursor', [join(p.home, '.cursor')]],
    ['codex', [join(p.home, '.codex')]],
    ['gemini', [join(p.home, '.gemini', 'settings.json')]],
    ['antigravity', ['antigravity-cli', 'antigravity', 'config'].map((name) => join(p.home, '.gemini', name))],
    ['grok', [join(p.home, '.grok')]],
    ['muse', [join(p.home, '.config', 'muse')]],
    ...Object.entries(folders(p)).map(([agent, folder]): [Agent, string[]] => [agent as Later, [folder]]),
    ['claude-desktop', [dirname(desktop(p))]],
  ];
  const named = (agent: Agent): boolean => Object.hasOwn(PROGRAMS, agent) && seek(p, PROGRAMS[agent] as string, agent === 'opencode' ? [join(p.home, '.opencode', 'bin')] : []) !== null;
  return marks.filter(([agent, files]) => (agent === 'warp' ? windowed(p) || terminal(p) !== null : files.some((file) => fs.existsSync(file)) || named(agent))).map(([agent]) => agent);
}

export function plan(agent: Agent, p: Paths, version = ''): Change[] {
  return changes(agent, p, true, version);
}

export function unplan(agent: Agent, p: Paths): Change[] {
  return changes(agent, p, false);
}

export function connected(agent: Agent, p: Paths): boolean {
  return plan(agent, p).every((change) => !change.file && !change.run);
}

function enabled(p: Paths): boolean {
  if (!recorded(p)) return false;
  const flags = dig(loose(load(join(p.home, '.claude', 'settings.json'), p)), 'enabledPlugins');
  return !(isObj(flags) && Object.entries(flags).some(([key, on]) => key.split('@')[0] === NAME && on === false));
}

export function holds(agent: Agent, p: Paths): string[] {
  const files = unplan(agent, p).flatMap((change) => (change.folder ? [] : change.run ? (change.run[1] === 'mcp' ? [join(p.home, '.claude.json')] : []) : [change.file]));
  if (agent === 'claude-code' && enabled(p)) files.unshift(join(p.home, '.claude', 'plugins', 'installed_plugins.json'));
  return [...new Set(files)];
}

function remember(file: string, note: Note, folders: string[] = []): void {
  const all = loose(read(note.record));
  const book: Obj = isObj(all) ? { ...all } : {};
  const was = dig(book, file, 'made');
  const more = (note.made ?? []).filter((one) => !Array.isArray(was) || !was.some((two) => same(one, two)));
  if (!note.made) delete book[file];
  else if (Array.isArray(was) && !note.fresh) book[file] = { ...(book[file] as Obj), made: [...was, ...more] };
  else if (!note.partial) book[file] = { whole: !!note.whole, made: note.made };
  else if (note.made.length) book[file] = { partial: true, made: note.made };
  for (const folder of folders) book[folder] = { folder: true };
  if (note.app) book[note.app] = { program: true };
  if (Object.values(book).every((one) => dig(one, 'program') === true)) {
    fs.rmSync(note.record, { force: true });
    return;
  }
  fs.mkdirSync(dirname(note.record), { recursive: true });
  const temp = `${note.record}.${NAME}-tmp`;
  try {
    fs.writeFileSync(temp, `${JSON.stringify(book, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(temp, note.record);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

export function apply(changes: Change[]): void {
  const edits = changes.filter((change) => !change.run && !change.folder && change.after !== change.before);
  for (const { file, before } of edits) {
    if (read(file) !== before) throw new Error(`${file} changed after the plan was made, so nothing was written.`);
  }
  for (const { file, before, after, copy, note } of edits) {
    const made: string[] = [];
    if (after === null) fs.unlinkSync(file);
    else {
      const first = fs.mkdirSync(dirname(file), { recursive: true });
      for (let dir = dirname(file); first && dir.length >= first.length; dir = dirname(dir)) made.push(dir);
      const mode = before === null ? 0o600 : fs.statSync(file).mode & 0o7777;
      if (copy && before !== null && !fs.existsSync(file + BACKUP)) {
        fs.copyFileSync(file, file + BACKUP);
        fs.chmodSync(file + BACKUP, mode);
      }
      const temp = `${file}.${NAME}-tmp`;
      try {
        fs.writeFileSync(temp, after, { mode });
        fs.chmodSync(temp, mode);
        fs.renameSync(temp, file);
      } finally {
        fs.rmSync(temp, { force: true });
      }
    }
    if (note) remember(file, note, made);
  }
  for (const { file, folder, note } of changes) {
    if (!folder || !fs.existsSync(file) || fs.readdirSync(file).length) continue;
    fs.rmdirSync(file);
    if (note) remember(file, note);
  }
}
