import fs from 'node:fs';
import { dirname, isAbsolute, join, posix, relative, win32 } from 'node:path';
import PLUGIN from '../../plugins/claude-code/hooks/hooks.json' with { type: 'json' };
import { LAYOUT, Odd, UNSAFE, isObj, loose, peek, plant, pull, put, relaxed, squeezed, tops, uproot } from './edit.ts';

type Plain = 'copilot' | 'devin' | 'kiro' | 'junie' | 'cline' | 'warp' | 'droid';
type Later = Plain | 'opencode' | 'zed' | 'goose' | 'amp' | 'vibe';
export type Agent = 'claude-code' | 'cursor' | 'codex' | 'gemini' | 'antigravity' | 'grok' | 'muse' | Later | 'claude-desktop';
export interface Paths { home: string; app: string; node: string; platform: 'darwin' | 'linux' | 'win32' }
export interface Change { file: string; what: string; before: string | null; after: string | null; run?: string[]; folder?: boolean }

type Obj = Record<string, unknown>;
type Mine = (value: unknown) => boolean;
type Verb = 'created' | 'added' | 'updated' | 'removed' | 'gone';
interface Hooks { events: string[]; nested: boolean; version: boolean; entry: Obj; groups?: Record<string, Obj[]>; root?: boolean }
interface Target { file: string; server?: Obj; hooks?: Hooks; block?: Obj; under?: string; stamp?: string }
interface Part { path: string[]; array: boolean; from: number; to: number }
interface Pair { name: string; full: string[]; value: string }

const NAME = 'agent-ctx';
const BACKUP = `.${NAME}-backup`;
const HOOK = 'hook.mjs';
const SERVERS = 'mcpServers';
const LIST = 'mcp_servers';
const KEPT = 'write_to_file|replace_file_content|multi_replace_file_content|run_command';
const TURN = ['UserPromptSubmit', 'PostToolUse', 'Stop'];
const MARK = /"agent-ctx"\s*:|hook\.mjs\\?"? --agent |agent-ctx\\?"? hook --agent |^\s*\[\s*mcp_servers\s*\.\s*["']?agent-ctx|\bname\s*=\s*["']agent-ctx["']|^[ \t]+agent-ctx[ \t]*:/m;
const LINK = 'is a link to a place outside the home folder';
const LISTED = `has ${LIST} in a form unsafe for a text edit`;
const VERSION = 'has no certain entry form for the OpenCode version on this computer';
const OLDER = `has ${NAME} in the entry form of OpenCode 1`;
const GROWN = 'extensions';
const NUMBERS = 'has numbers unsafe for a rewrite';
const STRICT = 'is not strict JSON';
const PLAIN: Record<Plain, { at: string[]; lead?: Obj; tail?: Obj }> = {
  copilot: { at: ['mcp-config.json'], lead: { type: 'local' }, tail: { tools: ['*'] } },
  devin: { at: ['mcp_config.json'] },
  kiro: { at: ['settings', 'mcp.json'], tail: { disabled: false } },
  junie: { at: ['mcp', 'mcp.json'] },
  cline: { at: ['data', 'settings', 'cline_mcp_settings.json'], tail: { disabled: false, autoApprove: [] } },
  warp: { at: ['.mcp.json'] },
  droid: { at: ['mcp.json'], lead: { type: 'stdio' }, tail: { disabled: false } },
};

const risky = (value: unknown): boolean =>
  typeof value === 'number' ? !Number.isFinite(value)
  : Array.isArray(value) ? value.some(risky)
  : isObj(value) && Object.entries(value).some(([name, inner]) => /^(0|[1-9]\d*)$/.test(name) || risky(inner));
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const read = (file: string): string | null => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);
const drop = (doc: Obj, key: string): Obj => Object.fromEntries(Object.entries(doc).filter(([name]) => name !== key));
const list = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const idle = (line: string): boolean => /^(#.*)?$/.test(line.trim());
const ours = (path: string[]): boolean => path[0] === LIST && path[1] === NAME;
const quote = (text: string): string => JSON.stringify(text).replace(/\u007f/g, '\\u007f');

function strict(text: string): Obj {
  const doc = loose(text);
  if (doc === undefined) throw new Odd(STRICT);
  if (!isObj(doc)) throw new Odd(LAYOUT);
  const wide = text.replace(/"(?:[^"\\]|\\.)*"/g, '').match(/(?<![\d.eE+-])-?\d{16,}(?![\d.eE])/g) ?? [];
  if (risky(doc) || wide.some((digits) => !Number.isSafeInteger(Number(digits)))) throw new Odd(NUMBERS);
  return doc;
}

function dig(value: unknown, ...keys: string[]): unknown {
  let at = value;
  for (const key of keys) at = isObj(at) && Object.hasOwn(at, key) ? at[key] : undefined;
  return at;
}

function roaming(p: Paths): string {
  return process.env.APPDATA || join(p.home, 'AppData', 'Roaming');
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

function former(server: unknown): string[] {
  const [command, args] = [dig(server, 'command'), dig(server, 'args')];
  if (!Array.isArray(args)) return [];
  if (typeof args[0] === 'string' && args[1] === 'mcp' && args[2] === '--agent') return [args[0]];
  return typeof command === 'string' && args[0] === 'mcp' && args[1] === '--agent' ? [command] : [];
}

function owned(p: Paths, apps: string[]): Mine {
  const marks = apps.filter(Boolean).flatMap((app) => {
    const [hook, one] = [beside(app, p), beside(app, p, NAME)];
    return [hook, word(hook, p), `${one} hook `, `${word(one, p)} hook `];
  });
  return (value) => {
    const text = dig(value, 'command');
    return typeof text === 'string' && text.includes(' --agent ') && marks.some((mark) => text.includes(mark));
  };
}

function settle(file: string, text: string, like: (text: string) => string): string {
  const kept = read(file + BACKUP);
  return kept !== null && like(kept) === like(text) ? kept : text;
}

function earlier(file: string): { backed: boolean; had: (...path: string[]) => boolean } {
  const text = read(file + BACKUP);
  const doc = loose(text) ?? relaxed(text);
  const had = (...path: string[]): boolean => {
    let at = doc;
    for (const key of path) {
      if (!isObj(at) || !Object.hasOwn(at, key)) return false;
      at = at[key];
    }
    return true;
  };
  return { backed: text !== null, had };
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

function alone(file: string, before: string | null, why: string, on: boolean, hand: string): Change {
  const next = on ? `To connect by hand, ${hand}.` : `To disconnect by hand, remove every ${NAME} entry from the file.`;
  return { file, what: `${file} ${why} and was left alone. ${next}`, before, after: before };
}

function strip(items: unknown[], nested: boolean, mine: Mine): { kept: unknown[]; at: number } {
  const kept: unknown[] = [];
  let at = -1;
  for (const item of items) {
    const inner = nested ? dig(item, 'hooks') : undefined;
    const rest = Array.isArray(inner) ? inner.filter((hook) => !mine(hook)) : [];
    const hit = Array.isArray(inner) ? rest.length < inner.length : !nested && mine(item);
    if (hit && at < 0) at = kept.length;
    if (!hit) kept.push(item);
    else if (rest.length && isObj(item)) kept.push({ ...item, hooks: rest });
  }
  return { kept, at };
}

function wire(doc: Obj, target: Target, on: boolean, mine: Mine, file: string): { doc: Obj; parts: string[]; old: boolean } {
  const { backed, had } = earlier(file);
  const parts: string[] = [];
  let next = doc;
  let old = false;
  const stamped = (mark: string, body: string): void => {
    if (on && !Object.hasOwn(next, mark)) next = { [mark]: 1, ...next };
    if (!on && next[mark] === 1 && !had(mark) && (backed || !Object.hasOwn(next, body))) next = drop(next, mark);
  };
  if (target.server) {
    const under = target.under ?? SERVERS;
    const servers = doc[under] === undefined ? {} : doc[under];
    if (!isObj(servers) || (target.stamp && Object.hasOwn(doc, target.stamp) && doc[target.stamp] !== 1)) throw new Odd(LAYOUT);
    const now = Object.hasOwn(servers, NAME) ? servers[NAME] : undefined;
    const want = !on ? undefined : isObj(now) && typeof now.command === 'string' ? { ...now, ...target.server } : target.server;
    if (!same(now, want)) {
      const rest = on ? { ...servers, [NAME]: want } : drop(servers, NAME);
      next = Object.keys(rest).length || had(under) ? { ...next, [under]: rest } : drop(next, under);
      if (target.stamp) stamped(target.stamp, under);
      parts.push(`the server ${NAME}`);
      old = now !== undefined;
    }
  }
  if (target.block) {
    const now = Object.hasOwn(doc, NAME) ? doc[NAME] : undefined;
    if (!same(now, on ? target.block : undefined)) {
      next = on ? { ...next, [NAME]: target.block } : drop(next, NAME);
      parts.push(`the ${NAME} hooks for ${list(Object.keys(target.block))}`);
      old = now !== undefined;
    }
  }
  if (target.hooks) {
    const { events, nested, version, entry, groups, root } = target.hooks;
    const fresh = (event: string): unknown[] => groups?.[event] ?? [entry];
    const hooks = root ? doc : doc.hooks === undefined ? {} : doc.hooks;
    const above = root ? [] : ['hooks'];
    if (!isObj(hooks)) throw new Odd(LAYOUT);
    const out: [string, unknown][] = [];
    let hit = false;
    for (const [event, items] of Object.entries(hooks)) {
      const wanted = on && events.includes(event);
      if (!Array.isArray(items)) {
        if (wanted) throw new Odd(LAYOUT);
        out.push([event, items]);
        continue;
      }
      const { kept, at } = strip(items, nested, mine);
      hit ||= at >= 0;
      if (wanted) kept.splice(at < 0 ? kept.length : at, 0, ...fresh(event));
      if (kept.length || at < 0 || had(...above, event)) out.push([event, kept]);
    }
    if (on) out.push(...events.filter((event) => !Object.hasOwn(hooks, event)).map((event): [string, unknown] => [event, fresh(event)]));
    const rest = Object.fromEntries(out);
    if ((on || hit) && !same(hooks, rest)) {
      next = root ? rest : out.length || had('hooks') ? { ...next, hooks: rest } : drop(next, 'hooks');
      if (version) stamped('version', 'hooks');
      parts.push(`the ${NAME} hooks for ${list(events)}`);
      old ||= hit;
    }
  }
  return { doc: next, parts, old };
}

function json(target: Target, p: Paths, on: boolean, apps: string[]): Change[] {
  const hand = [
    target.server ? `add "${NAME}": ${JSON.stringify(target.server)} under ${target.under ?? SERVERS}` : '',
    target.block ? `add "${NAME}": ${JSON.stringify(target.block)} at the top level` : '',
    target.hooks ? `add ${JSON.stringify(target.hooks.entry)} under ${target.hooks.root ? '' : 'hooks for '}${list(target.hooks.events)}` : '',
  ].filter(Boolean).join(' and ');
  const file = locate(target.file, p);
  if (file === null) return [alone(target.file, null, LINK, on, hand)];
  const before = read(file);
  if (before === null && !on) return [];
  try {
    const { doc, parts, old } = wire(before === null ? {} : strict(before), target, on, owned(p, apps), file);
    if (!parts.length) return [];
    const gone = !on && !Object.keys(doc).length && !fs.existsSync(file + BACKUP);
    const verb = before === null ? 'created' : gone ? 'gone' : !on ? 'removed' : old ? 'updated' : 'added';
    return [{ file, what: say(file, parts.join(' and '), verb, p.app), before, after: gone ? null : print(doc, before) }];
  } catch (error) {
    if (!(error instanceof Odd)) throw error;
    return on || MARK.test(before ?? '') ? [alone(file, before, error.message, on, hand)] : [];
  }
}

function key(line: string): { path: string[]; rest: string } | null {
  const path: string[] = [];
  let rest = line.trim();
  for (;;) {
    const part = /^([\w-]+)|^"((?:[^"\\]|\\.)*)"|^'([^']*)'/.exec(rest);
    if (!part) return null;
    path.push(part[1] ?? part[3] ?? String(loose(`"${part[2]}"`) ?? part[2]));
    rest = rest.slice(part[0].length).trimStart();
    if (!rest.startsWith('.')) return { path, rest };
    rest = rest.slice(1).trimStart();
  }
}

function header(line: string): { path: string[]; array: boolean } | null {
  const text = line.trim();
  const array = text.startsWith('[[');
  const close = array ? ']]' : ']';
  const found = text.startsWith('[') ? key(text.slice(close.length)) : null;
  if (!found?.rest.startsWith(close)) return null;
  const tail = found.rest.slice(close.length).trim();
  return tail === '' || tail.startsWith('#') ? { path: found.path, array } : null;
}

function strings(value: string): string[] | null {
  const out: string[] = [];
  const rest = value.replace(/"((?:[^"\\]|\\.)*)"|'([^']*)'/g, (_token, basic: string | undefined, literal: string | undefined) => {
    out.push(literal ?? String(loose(`"${basic}"`) ?? basic));
    return '';
  });
  return /^\[?[\s,]*\]?\s*(#.*)?$/.test(rest.trim()) ? out : null;
}

function quiet(lines: string[]): boolean[] {
  let open = '';
  return lines.map((line) => {
    const was = open !== '';
    for (let at = 0; at < line.length; at += 1) {
      const three = line.slice(at, at + 3);
      if (open !== '') {
        if (open.startsWith('"') && line[at] === '\\') at += 1;
        else if (line.startsWith(open, at)) {
          at += open.length - 1;
          open = '';
        }
      } else if (line[at] === '#') break;
      else if (three === '"""' || three === "'''") {
        open = three;
        at += 2;
      } else if (line[at] === '"' || line[at] === "'") open = line[at];
    }
    if (open.length === 1) open = '';
    return was;
  });
}

function survey(text: string, array = false) {
  const lines = text.split('\n');
  const hush = quiet(lines);
  const all: Part[] = [{ path: [], array: false, from: -1, to: lines.length }];
  lines.forEach((line, at) => {
    const head = hush[at] ? null : header(line);
    if (!head) return;
    all[all.length - 1].to = at;
    all.push({ ...head, from: at, to: lines.length });
  });
  const end = (part: Part): number => {
    let to = part.to;
    while (to > part.from + 1 && idle(lines[to - 1])) to -= 1;
    return to;
  };
  const pairs = (part: Part): (Pair | null)[] =>
    lines.slice(part.from + 1, end(part)).map((line, at) => {
      const found = hush[part.from + 1 + at] ? null : key(line);
      return found?.rest.startsWith('=') ? { name: found.path.join('.'), full: [...part.path, ...found.path], value: found.rest.slice(1) } : null;
    });
  const sets: Part[][] = [];
  let stray = false;
  for (const part of array ? all.slice(1) : []) {
    if (part.path[0] !== LIST) continue;
    if (part.path.length === 1 && part.array) sets.push([part]);
    else if (part.path.length > 1 && sets.length) sets[sets.length - 1].push(part);
    else stray = true;
  }
  const hits = sets.filter((set) => same(pairs(set[0]).flatMap((pair) => (pair?.name === 'name' ? [strings(pair.value)] : [])), [[NAME]]));
  const mine = array ? hits.flat() : all.filter((part) => ours(part.path));
  const main = array ? hits.map((set) => set[0]) : mine.filter((part) => part.path.length === 2 && !part.array);
  const inline = (pair: Pair | null): boolean => pair !== null && (ours(pair.full) || (pair.full.join() === LIST && pair.value.includes(NAME)));
  const clash = array
    ? stray || hits.length > 1 || pairs(all[0]).some((pair) => pair?.full[0] === LIST)
    : main.length > 1 || mine.some((part) => part.array) || all.some((part) => !ours(part.path) && pairs(part).some(inline));
  const cut = (): string => {
    const gone = new Set<number>();
    for (const part of mine) {
      for (let at = part.from; at < end(part); at += 1) gone.add(at);
      if (part.from > 0 && lines[part.from - 1].trim() === '') gone.add(part.from - 1);
    }
    return lines.filter((_line, at) => !gone.has(at)).join('\n');
  };
  return { lines, end, pairs, mine, main: main.at(0), clash, cut };
}

function toml(target: string, p: Paths, on: boolean, command: string, args: string[], array = false): Change[] {
  const core = [`command = ${quote(command)}`, `args = [${args.map(quote).join(', ')}]`];
  const rows = array ? [`[[${LIST}]]`, `name = ${quote(NAME)}`, 'transport = "stdio"', ...core] : [`[${LIST}.${NAME}]`, ...core];
  const hand = array ? `add a server with ${list(rows.slice(1))} to ${LIST}` : `add the table ${rows[0]} with ${rows[1]} and ${rows[2]}`;
  const things = array ? `the ${NAME} table of ${LIST}` : `the table ${LIST}.${NAME}`;
  const file = locate(target, p);
  if (file === null) return [alone(target, null, LINK, on, hand)];
  const before = read(file);
  if (before === null) return on ? [{ file, what: say(file, things, 'created', p.app), before, after: `${rows.join('\n')}\n` }] : [];
  const { lines, end, pairs, mine, main, clash, cut } = survey(before, array);
  if (clash && (on || !array || MARK.test(before))) return [alone(file, before, array ? LISTED : UNSAFE, on, hand)];
  if (!on) {
    if (!mine.length) return [];
    const text = cut();
    const gone = text.trim() === '' && !fs.existsSync(file + BACKUP);
    return [{ file, what: say(file, things, gone ? 'gone' : 'removed', p.app), before, after: gone ? null : array ? settle(file, text, (one) => one.trimEnd()) : text }];
  }
  const body = main ? pairs(main) : [];
  const values = (name: string): (string[] | null)[] => body.flatMap((pair) => (pair?.name === name ? [strings(pair.value)] : []));
  if (same(values('command'), [[command]]) && same(values('args'), [args])) return [];
  const cr = before.includes('\r\n') ? '\r' : '';
  const fresh = rows.map((row) => row + cr);
  const what = say(file, things, mine.length ? 'updated' : 'added', p.app);
  const made = (after: string): Change[] => {
    const back = survey(after, array);
    const now = (back.main ? back.pairs(back.main) : []).flatMap((pair) => (pair?.name === 'command' || pair?.name === 'args' ? [strings(pair.value)] : []));
    return array && (back.clash || !same(now, [[command], args])) ? [alone(file, before, LISTED, on, hand)] : [{ file, what, before, after }];
  };
  if (main && values('command').length) {
    const from = main.from + 1;
    const old = lines.slice(from, end(main));
    if (!old.every((line, at) => body[at] || idle(line))) return [alone(file, before, UNSAFE, on, hand)];
    const set = rows.slice(1).map((row) => row.split(' = ')[0]);
    const rest = old.filter((_line, at) => !set.includes(body[at]?.name ?? ''));
    return made([...lines.slice(0, from), ...fresh.slice(1), ...rest, ...lines.slice(end(main))].join('\n'));
  }
  const text = cut();
  const gap = text === '' || text.endsWith('\n') ? '' : `${cr}\n`;
  return made(`${text}${gap}${text.trim() === '' ? '' : `${cr}\n`}${fresh.join('\n')}\n`);
}

function noted(target: string, path: string[], server: Obj, fresh: Obj, p: Paths, on: boolean, typed = '', exact = false): Change[] {
  const hand = typed || `add "${NAME}": ${JSON.stringify(fresh)} under ${path.join('.')}`;
  const things = `the server ${NAME}`;
  const whole = [...path, NAME];
  const file = locate(target, p);
  if (file === null) return [alone(target, null, LINK, on, hand)];
  const before = read(file);
  if (before === null) return on ? [{ file, what: say(file, things, 'created', p.app), before, after: print(whole.reduceRight<Obj>((inner, key) => ({ [key]: inner }), fresh), null) }] : [];
  try {
    if (exact && !isObj(loose(before))) throw new Odd(loose(before) === undefined ? STRICT : LAYOUT);
    const now = peek(before, whole);
    if (!on) {
      if (now === undefined) return [];
      const { backed, had } = earlier(file);
      const text = pull(before, whole, (keys) => had(...keys));
      const gone = !backed && !Object.keys((relaxed(text) ?? {}) as Obj).length;
      return [{ file, what: say(file, things, gone ? 'gone' : 'removed', p.app), before, after: gone ? null : settle(file, text, squeezed) }];
    }
    const kin = isObj(now) && typeof now.command === typeof server.command && Array.isArray(now.command) === Array.isArray(server.command);
    const want = kin ? { ...now, ...server } : fresh;
    if (same(now, want)) return [];
    return [{ file, what: say(file, things, now === undefined ? 'added' : 'updated', p.app), before, after: put(before, whole, want) }];
  } catch (error) {
    if (!(error instanceof Odd)) throw error;
    return on || MARK.test(before) ? [alone(file, before, error.message, on, hand)] : [];
  }
}

function yaml(target: string, p: Paths, on: boolean, command: string, args: string[]): Change[] {
  const fields: [string, string][] = [['type', 'stdio'], ['name', NAME], ['enabled', 'true'], ['cmd', quote(command)], ['args', `[${args.map(quote).join(', ')}]`], ['env_keys', '[]'], ['envs', '{}'], ['timeout', '300']];
  const hand = `add the block ${NAME} under ${GROWN} with ${list(fields.map(([key, value]) => `${key}: ${value}`))}`;
  const things = `the extension ${NAME}`;
  const file = locate(target, p);
  if (file === null) return [alone(target, null, LINK, on, hand)];
  const before = read(file);
  if (before === null && !on) return [];
  try {
    if (on) {
      const next = plant(before ?? '', GROWN, NAME, fields, ['cmd', 'args']);
      return next ? [{ file, what: say(file, things, before === null ? 'created' : next.had ? 'updated' : 'added', p.app), before, after: next.text }] : [];
    }
    const kept = read(file + BACKUP);
    const text = uproot(before ?? '', GROWN, NAME, tops(kept, GROWN));
    if (text === null) return [];
    const gone = kept === null && text.trim() === '';
    return [{ file, what: say(file, things, gone ? 'gone' : 'removed', p.app), before, after: gone ? null : settle(file, text, (one) => one.trimEnd()) }];
  } catch (error) {
    if (!(error instanceof Odd)) throw error;
    return on || MARK.test(before ?? '') ? [alone(file, before, error.message, on, hand)] : [];
  }
}

function tidy(folder: string, edits: Change[]): Change[] {
  const gone = edits.filter((change) => change.before !== null && change.after === null).map((change) => change.file);
  if (!gone.length || !fs.existsSync(folder) || fs.readdirSync(folder).some((name) => !gone.includes(join(folder, name)))) return [];
  return [{ file: folder, what: `The folder ${folder} is removed, because no file is left in the folder.`, before: '', after: null, folder: true }];
}

function plugin(p: Paths, on: boolean): Change[] {
  const record = dig(loose(load(join(p.home, '.claude', 'plugins', 'installed_plugins.json'), p)), 'plugins');
  const known = isObj(record) ? Object.keys(record).some((name) => name.split('@')[0] === NAME) : null;
  if (known === on) return [];
  const run = on ? ['claude', 'plugin', 'install', NAME, '--marketplace', `sohan-bhat/${NAME}`] : ['claude', 'plugin', 'uninstall', NAME];
  const what = `The plugin ${NAME} is ${on ? 'installed in' : 'removed from'} Claude Code with the command ${run.join(' ')}.`;
  return [{ file: '', what, before: null, after: null, run }];
}

function direct(p: Paths, on: boolean): Change[] {
  const now = dig(loose(load(join(p.home, '.claude.json'), p)), 'mcpServers', NAME);
  const [command, args] = launch(p, 'claude-code');
  const fine = on && same(dig(now, 'command'), command) && same(dig(now, 'args'), args);
  const calls = [...(!fine && (on ? now !== undefined : former(now).length) ? [['remove', NAME, '--scope', 'user']] : []), ...(on && !fine ? [['add', '--scope', 'user', NAME, '--', command, ...args]] : [])];
  const runs = calls.map((rest): Change => {
    const run = ['claude', 'mcp', ...rest];
    const what = `The server ${NAME} is ${rest[0] === 'add' ? 'added to' : 'removed from'} Claude Code with the command ${run.map((part) => word(part, p)).join(' ')}.`;
    return { file: '', what, before: null, after: null, run };
  });
  const text = line(p, 'claude-code');
  const groups = Object.fromEntries(Object.entries(PLUGIN.hooks as Record<string, Obj[]>).map(([event, all]) => [event, all.map((group) => ({ ...group, hooks: (group.hooks as Obj[]).map((hook) => ({ ...hook, command: text })) }))]));
  const hooks: Hooks = { events: Object.keys(groups), nested: true, version: false, entry: { hooks: [{ type: 'command', command: text }] }, groups };
  return [...runs, ...json({ file: join(p.home, '.claude', 'settings.json'), hooks }, p, on, [p.app, ...former(now)])];
}

function claude(p: Paths, on: boolean): Change[] {
  if (!on) return [...plugin(p, false), ...direct(p, false)];
  if (p.node) return [...plugin(p, true), ...direct(p, false)];
  if (plugin(p, true).length) return direct(p, true);
  return [{ file: '', what: `The plugin ${NAME} is already installed in Claude Code and stays the one connection.`, before: null, after: null }, ...direct(p, false)];
}

function later(agent: Later, p: Paths, on: boolean): Change[] {
  const [command, args] = launch(p, agent);
  const server: Obj = { command, args };
  const folder = folders(p)[agent];
  if (agent === 'zed') return noted(join(folder, 'settings.json'), ['context_servers'], server, { ...server, env: {} }, p, on);
  if (agent === 'goose') return yaml(join(folder, 'config.yaml'), p, on, command, args);
  if (agent === 'vibe') return toml(join(folder, 'config.toml'), p, on, command, args, true);
  if (agent === 'amp' || agent === 'opencode') {
    const files = (agent === 'amp' ? ['settings.json', 'settings.jsonc'] : ['opencode.json', 'opencode.jsonc']).map((name) => join(folder, name));
    const there = files.filter((file) => fs.existsSync(file));
    const entry: Obj = agent === 'amp' ? server : { command: [command, ...args] };
    const fresh: Obj = agent === 'amp' ? server : { type: 'local', ...entry };
    const path = agent === 'amp' ? ['amp.mcpServers'] : ['mcp', 'servers'];
    const typed = agent === 'amp' ? '' : `type opencode mcp add ${NAME} --global -- ${[command, ...args].map((part) => word(part, p)).join(' ')} in a terminal`;
    const hand = typed || `add "${NAME}": ${JSON.stringify(fresh)} under ${path.join('.')}`;
    const older = (file: string): unknown => (agent === 'amp' ? undefined : dig(relaxed(load(file, p)), 'mcp', NAME, 'command'));
    if (!on) return there.flatMap((file) => (Array.isArray(older(file)) ? [alone(file, load(file, p), OLDER, false, hand)] : noted(file, path, entry, fresh, p, false, typed)));
    if (there.length > 1) return [alone(there[0], load(there[0], p), `lies beside ${there[1]} with no stated order`, true, hand)];
    const servers = there.length ? dig(relaxed(load(there[0], p)), ...path) : undefined;
    const sure = agent === 'amp' || (isObj(servers) && !['type', 'command', 'url'].some((key) => Object.hasOwn(servers, key)));
    if (sure) return noted(there[0] ?? files[0], path, entry, fresh, p, true, typed);
    return there.length && same(older(there[0]), entry.command) ? [] : [alone(there[0] ?? files[0], there.length ? load(there[0], p) : null, VERSION, true, hand)];
  }
  const { at, lead, tail } = PLAIN[agent];
  const file = join(folder, ...at);
  const edits = noted(file, [SERVERS], server, { ...lead, ...server, ...tail }, p, on, '', true);
  for (let dir = dirname(file); !on && dir !== folder; dir = dirname(dir)) {
    const empty = tidy(dir, edits);
    if (!empty.length) break;
    edits.push(...empty);
  }
  if (agent !== 'devin' && agent !== 'droid') return edits;
  const apps = [p.app, ...former(dig(loose(load(file, p)), SERVERS, NAME))];
  const group: Obj = { hooks: [{ type: 'command', command: line(p, agent) }] };
  const groups = { PostToolUse: [{ matcher: agent === 'devin' ? '^exec$' : 'Create|Edit|Execute', ...group }] };
  const hooks: Hooks = { events: TURN, nested: true, version: false, entry: group, groups, root: agent === 'droid' };
  const hooked = join(folder, agent === 'devin' ? 'config.json' : 'hooks.json');
  if (agent === 'droid' && on) {
    const [old, set] = [join(folder, 'hooks', 'hooks.json'), join(folder, 'settings.json')];
    const now = loose(load(hooked, p));
    const text = load(set, p);
    const other = dig(loose(text), 'hooks');
    const open = TURN.filter((event) => !isObj(now) || !Object.hasOwn(now, event));
    const taken = open.filter((event) => isObj(other) && Object.hasOwn(other, event));
    const why =
      !fs.existsSync(hooked) && fs.existsSync(old) ? `is absent while the older file ${old} is in use`
      : taken.length ? `has priority over the hooks for ${list(taken)} in ${set}`
      : open.length && text !== null && loose(text) === undefined && text.includes('hooks') ? `lies beside ${set}, which is not strict JSON`
      : '';
    if (why) return [...edits, alone(hooked, load(hooked, p), why, true, `add ${JSON.stringify(group)} under ${list(TURN)}`)];
  }
  return [...edits, ...json({ file: hooked, hooks }, p, on, apps)];
}

function changes(agent: Agent, p: Paths, on: boolean): Change[] {
  if (agent === 'claude-code') return claude(p, on);
  if (Object.hasOwn(folders(p), agent)) return later(agent as Later, p, on);
  const [command, args] = launch(p, agent);
  const server: Obj = { command, args };
  if (agent === 'claude-desktop') return json({ file: desktop(p), server }, p, on, [p.app]);
  if (agent === 'grok') return toml(join(p.home, '.grok', 'config.toml'), p, on, command, args);
  if (agent === 'muse') return json({ file: join(p.home, '.config', 'muse', 'settings.json'), server: { transport: 'stdio', ...server, mode: 'optional' }, under: 'mcp_servers', stamp: 'schema_version' }, p, on, [p.app]);
  const folder = agent === 'antigravity' ? join(p.home, '.gemini', 'config') : join(p.home, `.${agent}`);
  const run: Obj = { type: 'command', command: line(p, agent) };
  if (agent === 'antigravity') {
    const at = (event: string): Obj => ({ ...run, command: `${run.command} --event ${event}` });
    const block: Obj = { PreInvocation: [at('PreInvocation')], PostToolUse: [{ matcher: KEPT, hooks: [at('PostToolUse')] }], Stop: [at('Stop')] };
    const edits = [...json({ file: join(folder, 'mcp_config.json'), server }, p, on, [p.app]), ...json({ file: join(folder, 'hooks.json'), block }, p, on, [p.app])];
    return on ? edits : [...edits, ...tidy(folder, edits)];
  }
  if (agent === 'cursor') {
    const file = join(folder, 'mcp.json');
    const apps = [p.app, ...former(dig(loose(load(file, p)), 'mcpServers', NAME))];
    const hooks: Hooks = { events: ['sessionStart', 'beforeSubmitPrompt', 'postToolUse', 'afterAgentResponse', 'stop'], nested: false, version: true, entry: { command: run.command } };
    return [...json({ file, server: { type: 'stdio', ...server } }, p, on, apps), ...json({ file: join(folder, 'hooks.json'), hooks }, p, on, apps)];
  }
  if (agent === 'codex') {
    const file = join(folder, 'config.toml');
    const table = survey(load(file, p) ?? '');
    const value = (name: string): string[] => (table.main ? table.pairs(table.main) : []).flatMap((pair) => (pair?.name === name ? strings(pair.value) ?? [] : []));
    const apps = [p.app, ...former({ command: value('command')[0], args: value('args') })];
    const hooks: Hooks = { events: ['UserPromptSubmit', 'PostToolUse', 'Stop'], nested: true, version: false, entry: { hooks: [run] } };
    return [...toml(file, p, on, command, args), ...json({ file: join(folder, 'hooks.json'), hooks }, p, on, apps)];
  }
  const file = join(folder, 'settings.json');
  const apps = [p.app, ...former(dig(loose(load(file, p)), 'mcpServers', NAME))];
  const hooks: Hooks = { events: ['BeforeAgent', 'AfterTool', 'AfterAgent'], nested: true, version: false, entry: { hooks: [{ name: NAME, ...run }] } };
  return json({ file, server, hooks }, p, on, apps);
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
  return marks.filter(([, files]) => files.some((file) => fs.existsSync(file))).map(([agent]) => agent);
}

export function plan(agent: Agent, p: Paths): Change[] {
  return changes(agent, p, true);
}

export function unplan(agent: Agent, p: Paths): Change[] {
  return changes(agent, p, false);
}

export function connected(agent: Agent, p: Paths): boolean {
  return plan(agent, p).every((change) => !change.file && !change.run);
}

export function apply(changes: Change[]): void {
  const edits = changes.filter((change) => !change.run && !change.folder && change.after !== change.before);
  for (const { file, before } of edits) {
    if (read(file) !== before) throw new Error(`${file} changed after the plan was made, so nothing was written.`);
  }
  for (const { file, before, after } of edits) {
    if (after === null) {
      fs.unlinkSync(file);
      continue;
    }
    fs.mkdirSync(dirname(file), { recursive: true });
    const mode = before === null ? 0o600 : fs.statSync(file).mode & 0o7777;
    if (before !== null && !MARK.test(before) && !fs.existsSync(file + BACKUP)) {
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
  for (const { file, folder } of changes) if (folder && fs.existsSync(file) && !fs.readdirSync(file).length) fs.rmdirSync(file);
}
