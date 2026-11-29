type Obj = Record<string, unknown>;
export type Step = string | number;

interface Node { from: number; to: number; kind: 'o' | 'a' | 'v'; items: Item[]; value: unknown }
interface Item { key: string; at: number; node: Node; comma: number }
interface Line { raw: string; text: string; dent: number; body: string; idle: boolean; tab: boolean }
interface Knot { kind: 'map' | 'seq' | 'leaf'; row: number; end: number; pairs: Twig[]; items: Knot[]; lex: unknown; value: unknown; col: number; stop: number; mark: string }
interface Twig { key: string; quoted: boolean; row: number; dent: number; node: Knot }
interface Bed { lines: string[]; rows: Line[]; ended: boolean; bom: boolean; root: Knot | null; pair: Twig | null; kids: Twig[] }
interface Val { from: number; to: number; value: unknown; items: Val[]; pairs: { path: string[]; value: Val }[] }
export interface Stmt { from: number; to: number; head: boolean; array: boolean; path: string[]; value: Val | null }
interface Seat { item: Val | null; body: { path: string[]; value: Val }[]; parts: Stmt[][]; value: Obj }
interface Roster { rows: Stmt[]; root: Stmt | null; seats: Seat[]; mine: Seat[] }

export const LAYOUT = 'has an unexpected layout';
export const UNSAFE = 'has agent-ctx in a form unsafe for a text edit';
export const NOTED = 'is not JSON with comments';
export const DEEP = 'is nested too deep';
export const MARKED = 'has a byte order mark before the first setting';
export const TABLED = 'is not TOML';
export const BOM = String.fromCharCode(0xfeff);

const LEVELS = 200;
const TOKEN = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;
const PLAINKEY = /^[A-Za-z0-9_][\w .@/+-]*$/;
const MARKS = /^(---|\.\.\.)([ \t]|$)/;
const BARE = /[^\s,\]}#]+(?: \d{2}:[^\s,\]}#]+)?/y;
const FORMS = /^(true|false|[+-]?(inf|nan)|0x[0-9A-Fa-f](_?[0-9A-Fa-f])*|0o[0-7](_?[0-7])*|0b[01](_?[01])*|[+-]?(0|[1-9](_?\d)*)(\.\d(_?\d)*)?([eE][+-]?\d(_?\d)*)?|\d{4}-\d{2}-\d{2}([Tt ]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})?)?|\d{2}:\d{2}:\d{2}(\.\d+)?)$/;

export class Odd extends Error {}

interface Shelf { kind: 'table'; how: 'root' | 'head' | 'soft' | 'dots' | 'fixed'; keys: Map<string, Room> }
type Room = Shelf | { kind: 'list'; items: Shelf[] } | { kind: 'leaf' };

const room = (how: Shelf['how']): Shelf => ({ kind: 'table', how, keys: new Map() });

function dated(text: string): boolean {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  const time = /(?:^|[Tt ])(\d{2}):(\d{2}):(\d{2})/.exec(text);
  const zone = time ? /[+-](\d{2}):(\d{2})$/.exec(text) : null;
  if (day) {
    const [year, month, date] = day.slice(1).map(Number);
    if (year < 1 || month < 1 || month > 12 || date < 1 || date > new Date(Date.UTC(year, month, 0)).getUTCDate()) return false;
  }
  if (time && (Number(time[1]) > 23 || Number(time[2]) > 59 || Number(time[3]) > 59)) return false;
  return !zone || (Number(zone[1]) < 24 && Number(zone[2]) < 60);
}

export const isObj = (value: unknown): value is Obj => typeof value === 'object' && value !== null && !Array.isArray(value);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const blank = (text: string): boolean => text.trim() === '';
const head = (text: string, at: number): number => text.lastIndexOf('\n', at - 1) + 1;
const pad = (text: string, at: number): string => /^[ \t]*/.exec(text.slice(head(text, at), at))?.[0] ?? '';
const wide = (c: string | undefined): boolean => c === ' ' || c === '\t';
const set = (into: Obj, key: string, value: unknown): void => void Object.defineProperty(into, key, { value, enumerable: true, writable: true, configurable: true });

export function loose(text: string | null): unknown {
  try {
    return JSON.parse(text ?? '');
  } catch {
    return undefined;
  }
}

export function hollow(text: string): boolean {
  return blank(text.startsWith(BOM) ? text.slice(1) : text);
}

function shut(text: string, at: number): number {
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === '"') return i + 1;
    else if (text[i] === '\n') break;
  }
  throw new Odd(NOTED);
}

const known: { text: string; root: Node }[] = [];

function study(text: string): Node {
  const seen = known.find((one) => one.text === text);
  if (seen) return seen.root;
  let i = text.startsWith(BOM) ? 1 : 0;
  let depth = 0;
  const bad = (): never => {
    throw new Odd(NOTED);
  };
  const space = (): void => {
    for (;;) {
      const c = text.charCodeAt(i);
      if (c === 32 || c === 9 || c === 10 || c === 13) i += 1;
      else if (c === 47 && text.charCodeAt(i + 1) === 47) i = text.indexOf('\n', i) < 0 ? text.length : text.indexOf('\n', i);
      else if (c === 47 && text.charCodeAt(i + 1) === 42) i = text.indexOf('*/', i + 2) < 0 ? bad() : text.indexOf('*/', i + 2) + 2;
      else return;
    }
  };
  const word = (): string => {
    const from = i;
    i = shut(text, i);
    const out = loose(text.slice(from, i));
    return typeof out === 'string' ? out : bad();
  };
  const value = (): Node => {
    const from = i;
    const c = text[i];
    if (c === '"') {
      const out = word();
      return { from, to: i, kind: 'v', items: [], value: out };
    }
    if (c !== '{' && c !== '[') {
      TOKEN.lastIndex = i;
      const found = TOKEN.exec(text)?.[0] ?? bad();
      i += found.length;
      return { from, to: i, kind: 'v', items: [], value: loose(found) };
    }
    if ((depth += 1) > LEVELS) throw new Odd(DEEP);
    const close = c === '[' ? ']' : '}';
    const items: Item[] = [];
    i += 1;
    space();
    while (text[i] !== close) {
      const at = i;
      let key = '';
      if (c === '{') {
        if (text[i] !== '"') bad();
        key = word();
        space();
        if (text[i] !== ':') bad();
        i += 1;
        space();
      }
      const node = value();
      space();
      const comma = text[i] === ',' ? i : -1;
      if (comma >= 0) {
        i += 1;
        space();
      } else if (text[i] !== close) bad();
      items.push({ key, at, node, comma });
    }
    i += 1;
    depth -= 1;
    return { from, to: i, kind: c === '[' ? 'a' : 'o', items, value: undefined };
  };
  space();
  if (text[i] !== '{') bad();
  const root = value();
  space();
  if (i < text.length) bad();
  known.unshift({ text, root });
  known.length = Math.min(known.length, 3);
  return root;
}

function plain(node: Node): unknown {
  if (node.kind === 'v') return node.value;
  if (node.kind === 'a') return node.items.map((item) => plain(item.node));
  const out: Obj = {};
  for (const item of node.items) set(out, item.key, plain(item.node));
  return out;
}

function find(root: Node, path: Step[]): { boxes: Node[]; items: Item[]; index: number[] } {
  const boxes = [root];
  const items: Item[] = [];
  const index: number[] = [];
  for (const step of path) {
    const box = boxes[boxes.length - 1];
    if (box.kind !== (typeof step === 'number' ? 'a' : 'o')) throw new Odd(LAYOUT);
    const hits = typeof step === 'number' ? (step < box.items.length ? [step] : []) : box.items.flatMap((item, at) => (item.key === step ? [at] : []));
    if (hits.length > 1) throw new Odd(LAYOUT);
    if (!hits.length) break;
    items.push(box.items[hits[0]]);
    index.push(hits[0]);
    const node = box.items[hits[0]].node;
    if (items.length === path.length) break;
    if (node.kind !== 'v') boxes.push(node);
    else if (node.value !== null) throw new Odd(LAYOUT);
    else break;
  }
  return { boxes, items, index };
}

function shape(text: string, node: Node, path: Step[], gone: boolean): string | null {
  if (node.kind === 'v') return path.length && node.value === null ? null : text.slice(node.from, node.to);
  const parts: string[] = [];
  node.items.forEach((item, at) => {
    const on = path.length > 0 && (node.kind === 'o' ? item.key === path[0] : at === path[0]);
    const inner = !on || (path.length === 1 && gone) ? shape(text, item.node, [], false) : path.length === 1 ? null : shape(text, item.node, path.slice(1), gone);
    if (inner !== null) parts.push(node.kind === 'o' ? `${JSON.stringify(item.key)}:${inner}` : inner);
  });
  if (path.length && !parts.length) return null;
  return node.kind === 'o' ? `{${parts.join(',')}}` : `[${parts.join(',')}]`;
}

function proven(before: string, after: string, path: Step[], gone: boolean, value?: unknown): string {
  let fine = false;
  try {
    const [a, b] = [study(before), study(after)];
    const { items } = find(b, path);
    const there = items.length === path.length;
    fine = shape(before, a, path, false) === shape(after, b, path, gone) && (gone ? !there || typeof path[path.length - 1] === 'number' : there && same(plain(items[items.length - 1].node), value));
  } catch (error) {
    if (!(error instanceof Odd)) throw error;
  }
  if (!fine) throw new Odd(LAYOUT);
  return after;
}

export function relaxed(text: string | null): unknown {
  try {
    return plain(study(text ?? ''));
  } catch (error) {
    if (!(error instanceof Odd)) throw error;
    return undefined;
  }
}

export function squeezed(text: string): string {
  const out: string[] = [];
  try {
    for (let at = 0; at < text.length; ) {
      const two = text[at] === '/' ? text[at + 1] : '';
      let end = at + 1;
      if (text[at] === '"') end = shut(text, at);
      else if (two === '/') end = text.indexOf('\n', at) < 0 ? text.length : text.indexOf('\n', at);
      else if (two === '*') end = text.indexOf('*/', at + 2) + 2;
      if (end <= at) return text;
      const part = text.slice(at, end);
      out.push(two === '/' || two === '*' ? `${part}\n` : part.trim());
      at = end;
    }
  } catch {
    return text;
  }
  return out.join('');
}

export function peek(text: string, path: Step[]): unknown {
  const { items } = find(study(text), path);
  return items.length === path.length ? plain(path.length ? items[items.length - 1].node : study(text)) : undefined;
}

function add(text: string, box: Node, label: string, value: unknown, nl: string, unit: string, first: boolean): string {
  const close = box.to - 1;
  const last = box.items.at(-1);
  const edge = head(text, close);
  const draw = (lead: string): string => JSON.stringify(value, null, unit).split('\n').join(nl + lead);
  const one = box.items[0];
  if (first && one) {
    const own = blank(text.slice(head(text, one.at), one.at));
    return own ? `${text.slice(0, head(text, one.at))}${pad(text, one.at)}${label}${draw(pad(text, one.at))},${nl}${text.slice(head(text, one.at))}` : `${text.slice(0, one.at)}${label}${JSON.stringify(value)}, ${text.slice(one.at)}`;
  }
  if (blank(text.slice(edge, close))) {
    const lead = last && blank(text.slice(head(text, last.at), last.at)) ? pad(text, last.at) : pad(text, box.from) + unit;
    const row = `${lead}${label}${draw(lead)}${last && last.comma >= 0 ? ',' : ''}${nl}`;
    const split = last ? last.node.to : edge;
    return text.slice(0, split) + (last && last.comma < 0 ? ',' : '') + text.slice(split, edge) + row + text.slice(edge);
  }
  if (!last) {
    const lead = pad(text, box.from) + unit;
    const keep = blank(text.slice(box.from + 1, close)) ? box.from + 1 : close;
    return `${text.slice(0, keep)}${nl}${lead}${label}${draw(lead)}${nl}${pad(text, box.from)}${text.slice(close)}`;
  }
  const flat = `${label}${JSON.stringify(value)}`;
  return last.comma < 0 ? `${text.slice(0, last.node.to)}, ${flat}${text.slice(last.node.to)}` : `${text.slice(0, last.comma + 1)} ${flat},${text.slice(last.comma + 1)}`;
}

function drop(text: string, box: Node, at: number): string {
  const item = box.items[at];
  const prev = box.items[at - 1];
  const comma = item.comma >= 0 ? item.comma : prev ? prev.comma : -1;
  let [from, to] = [item.at, item.node.to];
  const line = text.indexOf('\n', to) < 0 ? text.length : text.indexOf('\n', to);
  const tail = text.slice(to, line);
  const whole = blank(text.slice(head(text, from), from)) && blank(item.comma >= to && item.comma < line ? tail.replace(',', '') : tail);
  if (whole) [from, to] = [head(text, from), Math.min(line + 1, text.length)];
  else if (!box.items[at + 1]) while (wide(text[from - 1])) from -= 1;
  const cuts: [number, number][] = [[from, to]];
  if (comma >= 0 && (comma < from || comma >= to)) cuts.push([comma, comma + 1]);
  cuts.sort((a, b) => b[0] - a[0]);
  let rest = text;
  for (const [a, b] of cuts) rest = rest.slice(0, a) + rest.slice(b);
  if (whole) return rest;
  const seams = cuts.map(([a], n) => a - cuts.slice(n + 1).reduce((sum, [c, d]) => sum + d - c, 0));
  for (const seam of seams) {
    if (!wide(rest[seam - 1]) || !wide(rest[seam])) continue;
    let end = seam;
    while (wide(rest[end])) end += 1;
    rest = rest.slice(0, seam) + rest.slice(end);
  }
  return rest;
}

export function put(text: string, path: Step[], value: unknown, first = false): string {
  const { boxes, items } = find(study(text), path);
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const unit = /\n([ \t]+)"/.exec(text)?.[1] ?? '  ';
  const nest = (steps: Step[]): unknown => steps.reduceRight<unknown>((inner, step) => (typeof step === 'number' ? [inner] : { [step]: inner }), value);
  if (items.length === path.length || boxes.length === items.length) {
    const item = items[items.length - 1];
    const whole = nest(path.slice(items.length));
    const flat = item.node.kind === 'a' && Array.isArray(whole) && whole.every((one) => typeof one === 'string') && !text.slice(item.node.from, item.node.to).includes('\n');
    const drawn = flat ? `[${(whole as string[]).map((one) => JSON.stringify(one)).join(', ')}]` : JSON.stringify(whole, null, unit).split('\n').join(nl + pad(text, item.at));
    return proven(text, text.slice(0, item.node.from) + drawn + text.slice(item.node.to), path, false, value);
  }
  const step = path[items.length];
  const box = boxes[boxes.length - 1];
  if (path.slice(items.length + 1).some((one) => typeof one === 'number') || (typeof step === 'number' && step !== box.items.length)) throw new Odd(LAYOUT);
  return proven(text, add(text, box, typeof step === 'number' ? '' : `${JSON.stringify(step)}: `, nest(path.slice(items.length + 1)), nl, unit, first), path, false, value);
}

export function pull(text: string, path: Step[], kept: (keys: string[]) => boolean): string {
  const { boxes, items, index } = find(study(text), path);
  if (items.length < path.length) return text;
  const lone = (box: Node): boolean => box.items.length === 1 && blank(text.slice(box.from + 1, box.items[0].at)) && blank(text.slice(box.items[0].node.to, box.to - 1).replace(',', ''));
  let depth = path.length - 1;
  while (depth > 0 && lone(boxes[depth]) && !kept(path.slice(0, depth).map(String))) depth -= 1;
  const box = boxes[depth];
  return proven(text, depth > 0 && lone(box) ? `${text.slice(0, box.from)}${box.kind === 'a' ? '[]' : '{}'}${text.slice(box.to)}` : drop(text, box, index[depth]), path, true);
}

function closing(text: string, at: number): number {
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\' && text[at] === '"') i += 1;
    else if (text[i] === text[at]) {
      if (text[at] === "'" && text[i + 1] === "'") i += 1;
      else return i + 1;
    }
  }
  return -1;
}

function unquote(token: string): string | undefined {
  if (token[0] === "'") return token.slice(1, -1).replaceAll("''", "'");
  const out = loose(token);
  return typeof out === 'string' ? out : undefined;
}

function keyed(body: string): { key: string; quoted: boolean; rest: number } | null {
  if (body[0] === '"' || body[0] === "'") {
    const end = closing(body, 0);
    const colon = end < 0 ? null : /^[ \t]*:(?=[ \t]|$)/.exec(body.slice(end));
    const key = colon ? unquote(body.slice(0, end)) : undefined;
    return colon && key !== undefined && end <= 1024 ? { key, quoted: true, rest: end + colon[0].length } : null;
  }
  if (/^[-?:,[\]{}#&*!|>%@`]/.test(body) && !/^[-?:][^ \t]/.test(body)) return null;
  for (let i = 0; i < body.length; i += 1) {
    if (body[i] === '#' && wide(body[i - 1])) return null;
    if (body[i] === ':' && (i + 1 === body.length || wide(body[i + 1]))) return i > 1024 ? null : { key: body.slice(0, i).trimEnd(), quoted: false, rest: i + 1 };
  }
  return null;
}

function chart(source: string): { rows: Line[]; ended: boolean; bom: boolean; root: Knot | null } {
  const bom = source.startsWith(BOM);
  const whole = bom ? source.slice(1) : source;
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u0084\u0086-\u009f\ufffe\uffff]/.test(whole)) throw new Odd(LAYOUT);
  const ended = whole.endsWith('\n');
  const rows = (whole === '' ? [] : (ended ? whole.slice(0, -1) : whole).split('\n')).map((raw): Line => {
    const text = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    const dent = text.length - text.replace(/^ +/, '').length;
    return { raw, text, dent, body: text.slice(dent), idle: blank(text) || text.trim()[0] === '#', tab: text[dent] === '\t' };
  });
  let at = 0;
  let depth = 0;
  const anchors = new Set<string>();
  const odd = (): never => {
    throw new Odd(LAYOUT);
  };
  const dash = (body: string): boolean => body === '-' || body.startsWith('- ');
  const bare = (text: string): string => (/[ \t]#/.test(text) ? text.slice(0, text.search(/[ \t]#/)) : text).trim();
  const skip = (): void => {
    while (at < rows.length && rows[at].idle) at += 1;
  };
  const tailed = (row: number, col: number): void => {
    const rest = rows[row].text.slice(col);
    if (!blank(rest) && !/^[ \t]+#/.test(rest)) odd();
  };
  const quoted = (row: number, col: number): [number, number] => {
    const mark = rows[row].text[col];
    let [r, c] = [row, col + 1];
    for (;;) {
      const text = rows[r].text;
      if (c >= text.length) {
        [r, c] = [r + 1, 0];
        if (r >= rows.length || MARKS.test(rows[r].text)) odd();
      } else if (text[c] === '\\' && mark === '"') {
        const next = text[c + 1];
        const size = next === 'x' ? 2 : next === 'u' ? 4 : next === 'U' ? 8 : 0;
        if (size && !new RegExp(`^[0-9a-fA-F]{${size}}$`).test(text.slice(c + 2, c + 2 + size))) odd();
        if (next !== undefined && !size && !'0abt\tnvfre "/\\N_LP'.includes(next)) odd();
        c += next === undefined ? 1 : 2 + size;
      } else if (text[c] !== mark) c += 1;
      else if (mark === "'" && text[c + 1] === "'") c += 2;
      else return [r, c + 1];
    }
  };
  const flow = (pos: { r: number; c: number }): unknown => {
    const hop = (): string => {
      for (;;) {
        const text = rows[pos.r].text;
        while (wide(text[pos.c])) pos.c += 1;
        if (pos.c < text.length && !(text[pos.c] === '#' && (pos.c === 0 || wide(text[pos.c - 1])))) return text[pos.c];
        [pos.r, pos.c] = [pos.r + 1, 0];
        if (pos.r >= rows.length || MARKS.test(rows[pos.r].text)) odd();
      }
    };
    const c = hop();
    const text = rows[pos.r].text;
    if (c === '"' || c === "'") {
      const [r, end] = quoted(pos.r, pos.c);
      const out = r === pos.r ? unquote(text.slice(pos.c, end)) : undefined;
      [pos.r, pos.c] = [r, end];
      return out ?? odd();
    }
    if (c !== '[' && c !== '{') {
      let end = pos.c;
      while (end < text.length && !',]}'.includes(text[end]) && !(text[end] === ':' && (end + 1 === text.length || ' \t,]}'.includes(text[end + 1]))) && !(text[end] === '#' && wide(text[end - 1]))) end += 1;
      const word = text.slice(pos.c, end).trim();
      pos.c = end;
      if (word === '' || word.includes(':') || /^([&*!|>%@`?]|-([ \t]|$))/.test(word)) odd();
      return word === '~' || word === 'null' ? null : word;
    }
    if ((depth += 1) > LEVELS) throw new Odd(DEEP);
    const close = c === '[' ? ']' : '}';
    const items: unknown[] = [];
    const pairs: Obj = {};
    pos.c += 1;
    while (hop() !== close) {
      const first = flow(pos);
      let next = hop();
      if (c === '[') items.push(first);
      else {
        let inner: unknown = null;
        if (typeof first !== 'string') odd();
        if (next === ':') {
          pos.c += 1;
          inner = hop() === ',' || hop() === close ? null : flow(pos);
          next = hop();
        }
        set(pairs, first as string, inner);
      }
      if (next === ',') pos.c += 1;
      else if (next !== close) odd();
    }
    pos.c += 1;
    depth -= 1;
    return c === '[' ? items : pairs;
  };
  const value = (row: number, col: number, dent: number, beside: boolean): Knot => {
    const text = rows[row].text;
    let i = col;
    let mark = '';
    for (;;) {
      while (wide(text[i])) i += 1;
      const prop = /^[&!][^ \t]*/.exec(text.slice(i))?.[0];
      if (!prop) break;
      if (prop === '!<>' || mark.split(' ').some((one) => one[0] === prop[0])) odd();
      if (prop[0] === '&') anchors.add(prop.slice(1));
      mark += `${prop} `;
      i += prop.length;
    }
    const rest = text.slice(i);
    const leaf = (end: number, stop: number, lex: unknown, held: unknown): Knot => {
      at = end;
      return { kind: 'leaf', row, end, pairs: [], items: [], lex, value: held, col: i, stop, mark };
    };
    if (rest === '' || rest[0] === '#') {
      at = row + 1;
      skip();
      const next = rows[at];
      const deeper = next && next.dent > dent ? next : null;
      const node = deeper ? (deeper.tab ? odd() : dash(deeper.body) || keyed(deeper.body) ? block(deeper.dent) : value(at, deeper.dent, dent, false)) : next && beside && next.dent === dent && dash(next.body) ? seq(dent) : null;
      if (!node) return leaf(row + 1, i, null, null);
      node.mark = mark + node.mark;
      return node;
    }
    if (rest[0] === '|' || rest[0] === '>') {
      const top = /^([|>])([+-]?)([1-9]?)([+-]?)[ \t]*(#.*)?$/.exec(rest);
      if (!top || (top[2] && top[4])) return odd();
      let deep = top[3] ? dent + Number(top[3]) : -1;
      let last = row + 1;
      let lead = 0;
      let k = row + 1;
      for (; k < rows.length; k += 1) {
        const line = rows[k];
        if (blank(line.text)) {
          if (deep < 0) lead = line.text.includes('\t') ? odd() : Math.max(lead, line.text.length);
          else if (line.dent < deep && line.text.length > line.dent) odd();
          else if (line.text.length > deep) last = k + 1;
          continue;
        }
        if (deep < 0 && line.dent > dent) deep = lead > line.dent ? odd() : line.dent;
        if (deep < 0 || line.dent < deep) break;
        last = k + 1;
      }
      const keep = (top[2] || top[4]) === '+';
      const body = rows.slice(row + 1, last).map((line) => line.text.slice(Math.min(Math.max(deep, 0), line.text.length)));
      return leaf(keep ? k : last, -1, ['block', top[1] + top[2] + top[4] + top[3], body, keep ? k - last : 0, last === rows.length && !ended], undefined);
    }
    if (rest[0] === '"' || rest[0] === "'") {
      const [r, c] = quoted(row, i);
      tailed(r, c);
      const raw = r === row ? text.slice(i, c) : rows.slice(row, r + 1).map((line, n) => (n === 0 ? line.text.slice(i) : n === r - row ? line.text.slice(0, c).trim() : line.text.trim())).join('\n');
      const held = r === row ? unquote(raw) : undefined;
      return leaf(r + 1, r === row ? c : -1, ['quoted', held ?? raw], held);
    }
    if (rest[0] === '[' || rest[0] === '{') {
      const pos = { r: row, c: i };
      const held = flow(pos);
      tailed(pos.r, pos.c);
      return leaf(pos.r + 1, pos.r === row ? pos.c : -1, ['flow', held], held);
    }
    if (rest[0] === '*') return /^\*[^ \t]+[ \t]*(#.*)?$/.test(rest) && anchors.has(bare(rest).slice(1)) ? leaf(row + 1, text.length, ['alias', bare(rest)], undefined) : odd();
    const first = bare(rest);
    const parts = [first];
    let end = row + 1;
    let shut = /[ \t]#/.test(rest);
    if (/:[ \t]|:$/.test(first) || dash(first) || first.startsWith('? ') || /^[%@`,\]}]/.test(rest)) odd();
    for (let k = row + 1; k < rows.length; k += 1) {
      const line = rows[k];
      if (blank(line.text)) {
        parts.push('');
        continue;
      }
      if (line.dent <= dent || line.body[0] === '#') break;
      const more = bare(line.body);
      if (shut || line.tab || /:[ \t]|:$/.test(more)) odd();
      shut = /[ \t]#/.test(line.body);
      parts.push(more);
      end = k + 1;
    }
    const one = end === row + 1;
    return leaf(end, one ? i + first.length : -1, ['plain', one ? first : parts.slice(0, end - row)], one ? (first === '~' || first === 'null' ? null : first) : undefined);
  };
  const map = (dent: number): Knot => {
    const node: Knot = { kind: 'map', row: at, end: at, pairs: [], items: [], lex: null, value: undefined, col: 0, stop: -1, mark: '' };
    if ((depth += 1) > LEVELS) throw new Odd(DEEP);
    for (;;) {
      const from = at;
      skip();
      const line = rows[at];
      if (!line || line.dent < dent || (line.dent === dent && dash(line.body))) {
        at = from;
        break;
      }
      const found = line.tab || line.dent > dent || (dent === 0 && MARKS.test(line.text)) ? null : keyed(line.body);
      if (!found) return odd();
      const row = at;
      const inner = value(row, line.dent + found.rest, dent, true);
      node.pairs.push({ key: found.key, quoted: found.quoted, row, dent, node: inner });
      node.end = inner.end;
    }
    depth -= 1;
    return node;
  };
  const seq = (dent: number): Knot => {
    const node: Knot = { kind: 'seq', row: at, end: at, pairs: [], items: [], lex: null, value: undefined, col: 0, stop: -1, mark: '' };
    if ((depth += 1) > LEVELS) throw new Odd(DEEP);
    for (;;) {
      const from = at;
      skip();
      const line = rows[at];
      if (!line || line.dent !== dent || !dash(line.body)) {
        if (line && line.dent > dent) odd();
        at = from;
        break;
      }
      if (line.tab) odd();
      const inner = line.body.slice(1);
      const rest = inner.trimStart();
      let item: Knot;
      if (rest !== '' && rest[0] !== '#' && (dash(rest) || keyed(rest))) {
        line.dent = dent + 1 + inner.length - rest.length;
        line.body = rest;
        item = block(line.dent);
      } else item = value(at, dent + 1, dent, false);
      node.items.push(item);
      node.end = item.end;
    }
    depth -= 1;
    return node;
  };
  const block = (dent: number): Knot => {
    const line = rows[at];
    if (line.tab) odd();
    return dash(line.body) ? seq(dent) : keyed(line.body) ? map(dent) : odd();
  };
  skip();
  if (rows[at] && /^---([ \t]+#.*|[ \t]*)$/.test(rows[at].text)) at += 1;
  skip();
  if (!rows[at]) return { rows, ended, bom, root: null };
  if (rows[at].dent !== 0 || MARKS.test(rows[at].text) || rows[at].text[0] === '%') odd();
  const root = block(0);
  skip();
  if (root.kind !== 'map' || rows[at]) odd();
  return { rows, ended, bom, root };
}

function worth(node: Knot): unknown {
  if (node.kind === 'leaf') return node.value;
  if (node.kind === 'seq') return node.items.map(worth);
  const out: Obj = {};
  for (const pair of node.pairs) set(out, pair.key, worth(pair.node));
  return out;
}

function bed(text: string, top: string): Bed {
  const { rows, ended, bom, root } = chart(text);
  const pairs = root?.pairs ?? [];
  const hits = pairs.filter((one) => one.key === top);
  if (pairs.some((one) => !one.quoted && !PLAINKEY.test(one.key)) || hits.length > 1 || hits.some((one) => one.quoted || one.node.mark)) throw new Odd(LAYOUT);
  const pair = hits[0] ?? null;
  const node = pair?.node;
  const empty = node?.kind === 'leaf' && node.row === pair?.row && node.stop >= 0 && (node.value === null || (isObj(node.value) && !Object.keys(node.value).length));
  if (node && node.kind !== 'map' && !empty) throw new Odd(LAYOUT);
  const kids = node?.kind === 'map' ? node.pairs : [];
  if (kids.some((kid) => !kid.quoted && !PLAINKEY.test(kid.key))) throw new Odd(LAYOUT);
  if (bom && rows[0] && !rows[0].idle && !(pairs.length === 1 && pair?.row === 0)) throw new Odd(MARKED);
  return { lines: rows.map((line) => line.raw), rows, ended, bom, root, pair, kids };
}

function outline(b: Bed, top: string, name: string): string {
  const sum = (node: Knot): unknown => (node.kind === 'leaf' ? [node.mark, node.lex] : node.kind === 'seq' ? ['-', node.mark, node.items.map(sum)] : [':', node.mark, node.pairs.map((pair) => [pair.key, sum(pair.node)])]);
  return JSON.stringify((b.root?.pairs ?? []).flatMap((pair): unknown[] => {
    if (pair.key !== top) return [[pair.key, sum(pair.node)]];
    const kids = b.kids.filter((kid) => kid.key !== name);
    return kids.length ? [[pair.key, kids.map((kid) => [kid.key, sum(kid.node)])]] : [];
  }));
}

function own(b: Bed, name: string): Twig | null {
  const hits = b.kids.filter((kid) => kid.key === name);
  if (hits.length > 1) throw new Odd(UNSAFE);
  return hits[0] ?? null;
}

const bound = (b: Bed, lines: string[], ended = b.ended): string => `${b.bom ? BOM : ''}${lines.join('\n')}${ended && lines.length ? '\n' : ''}`;

export function held(text: string, top: string, name: string): unknown {
  const kid = own(bed(text, top), name);
  return kid ? worth(kid.node) ?? null : undefined;
}

export function members(text: string, top: string): string[] {
  return bed(text, top).kids.map((kid) => kid.key);
}

export function tops(text: string | null, top: string): boolean {
  try {
    return bed(text ?? '', top).pair !== null;
  } catch (error) {
    if (!(error instanceof Odd)) throw error;
    return false;
  }
}

export function plant(text: string, top: string, name: string, fields: [string, string][], vital: string[]): { text: string; had: boolean } | null {
  const b = bed(text, top);
  const cr = b.lines.some((line) => line.endsWith('\r')) ? '\r' : '';
  const want = new Map(fields);
  const wish = (key: string): unknown => worth(chart(`x: ${want.get(key) ?? ''}\n`).root?.pairs[0].node ?? { kind: 'seq', row: 0, end: 0, pairs: [], items: [], lex: null, value: null, col: 0, stop: 0, mark: '' });
  const plainly = (value: unknown): boolean => [value].flat().every((one) => typeof one === 'string');
  const kid = own(b, name);
  const lines = [...b.lines];
  let ended = b.ended;
  if (kid) {
    const spots = vital.map((key) => {
      const hits = kid.node.pairs.filter((pair) => pair.key === key);
      if (kid.node.kind !== 'map' || hits.length !== 1) throw new Odd(UNSAFE);
      return hits[0];
    });
    const todo = spots.filter((spot) => !same(worth(spot.node), wish(spot.key))).sort((x, y) => y.row - x.row);
    if (!todo.length) return null;
    if (spots.some((spot) => !plainly(worth(spot.node)))) throw new Odd(UNSAFE);
    for (const spot of todo) {
      const node = spot.node;
      if (node.kind === 'leaf' && node.stop > node.col) lines[node.row] = lines[node.row].slice(0, node.col) + want.get(spot.key) + lines[node.row].slice(node.stop);
      else if (node.row === spot.row || lines.slice(spot.row, node.end).some((line) => line.includes('#'))) throw new Odd(UNSAFE);
      else lines.splice(spot.row, node.end - spot.row, `${' '.repeat(spot.dent)}${spot.key}: ${want.get(spot.key)}${cr}`);
    }
  } else {
    const lead = ' '.repeat(b.kids[0]?.dent ?? 2);
    const block = [`${lead}${name}:`, ...fields.map(([key, value]) => `${lead}${lead}${key}: ${value}`)].map((row) => row + cr);
    const node = b.pair?.node;
    if (!b.pair || !node) {
      lines.push(`${top}:${cr}`, ...block);
      ended = true;
    } else if (node.kind === 'leaf') {
      const raw = lines[b.pair.row];
      const [lead0, tail] = [raw.slice(0, node.col), raw.slice(node.stop)];
      lines[b.pair.row] = blank(tail) ? lead0.trimEnd() + cr : lead0 + tail.trimStart();
      lines.splice(b.pair.row + 1, 0, ...block);
    } else lines.splice(node.end, 0, ...block);
  }
  const out = bound(b, lines, ended);
  const back = bed(out, top);
  const made = own(back, name);
  const fine = made?.node.kind === 'map' && vital.every((key) => same(worth(made.node.pairs.filter((pair) => pair.key === key)[0]?.node ?? made.node), wish(key)));
  if (!fine || outline(b, top, name) !== outline(back, top, name)) throw new Odd(LAYOUT);
  return { text: out, had: kid !== null };
}

export function uproot(text: string, top: string, name: string, keep: boolean): string | null {
  const b = bed(text, top);
  const kid = own(b, name);
  if (!kid || !b.pair) return null;
  const lines = [...b.lines];
  lines.splice(kid.row, kid.node.end - kid.row);
  if (b.kids.length === 1) {
    const raw = b.lines[b.pair.row];
    const at = b.pair.dent + (keyed(b.rows[b.pair.row].body)?.rest ?? raw.length);
    if (keep || !blank(raw.slice(at)) || lines.slice(b.pair.row + 1, kid.row).some((line) => !blank(line))) lines[b.pair.row] = `${raw.slice(0, at)} {}${raw.slice(at)}`;
    else lines.splice(b.pair.row, 1);
  }
  const out = bound(b, lines);
  const back = bed(out, top);
  if (own(back, name) || outline(b, top, name) !== outline(back, top, name)) throw new Odd(LAYOUT);
  return out;
}

export function tabled(text: string): Stmt[] {
  if (text.startsWith(BOM)) throw new Odd(TABLED);
  let i = 0;
  let depth = 0;
  const bad = (): never => {
    throw new Odd(TABLED);
  };
  const plain = (c: string, long: boolean): boolean => {
    const code = c.charCodeAt(0);
    return c === '\t' || (long && (c === '\n' || (c === '\r' && text[i + 1] === '\n'))) || (code >= 32 && code !== 127);
  };
  const remark = (): void => {
    while (i < text.length && text[i] !== '\n' && !(text[i] === '\r' && text[i + 1] === '\n')) i = plain(text[i], false) ? i + 1 : bad();
  };
  const gap = (lines: boolean): void => {
    for (;;) {
      const c = text[i];
      if (c === ' ' || c === '\t' || (lines && (c === '\n' || (c === '\r' && text[i + 1] === '\n')))) i += 1;
      else if (lines && c === '#') remark();
      else return;
    }
  };
  const close = (): number => {
    gap(false);
    if (text[i] === '#') remark();
    if (text[i] === '\r') i += 1;
    if (i < text.length && text[i] !== '\n') bad();
    i = Math.min(i + 1, text.length);
    return i;
  };
  const word = (): string => {
    const mark = text[i];
    const long = text.startsWith(mark.repeat(3), i);
    const codes: Record<string, string> = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' };
    let out = '';
    i += long ? 3 : 1;
    if (long && text.startsWith('\r\n', i)) i += 2;
    else if (long && text[i] === '\n') i += 1;
    for (;;) {
      const c = text[i];
      if (c === undefined || (!long && (c === '\n' || c === '\r'))) return bad();
      if (c === mark && (!long || text.startsWith(mark.repeat(3), i))) {
        let run = long ? 3 : 1;
        while (long && text[i + run] === mark && run < 5) run += 1;
        i += run;
        return out + (long ? mark.repeat(run - 3) : '');
      }
      if (c !== '\\' || mark !== '"') {
        if (!plain(c, long)) bad();
        out += c;
        i += 1;
        continue;
      }
      const next = text[i + 1] ?? '';
      const size = next === 'u' ? 4 : next === 'U' ? 8 : 0;
      const hex = text.slice(i + 2, i + 2 + size);
      if (Object.hasOwn(codes, next)) {
        out += codes[next];
        i += 2;
      } else if (size && hex.length === size && /^[0-9a-fA-F]+$/.test(hex) && parseInt(hex, 16) <= 0x10ffff && (parseInt(hex, 16) < 0xd800 || parseInt(hex, 16) > 0xdfff)) {
        out += String.fromCodePoint(parseInt(hex, 16));
        i += 2 + size;
      } else if (long && /^\\[ \t]*\r?\n/.test(text.slice(i, i + 400))) {
        i += 1;
        while (' \t\r\n'.includes(text[i] ?? 'x')) i += 1;
      } else bad();
    }
  };
  const path = (): string[] => {
    const keys: string[] = [];
    for (;;) {
      gap(false);
      if (text[i] === '"' || text[i] === "'") keys.push(text.startsWith(text[i].repeat(3), i) ? bad() : word());
      else {
        const found = /[A-Za-z0-9_-]+/y;
        found.lastIndex = i;
        keys.push(found.exec(text)?.[0] ?? bad());
        i += keys[keys.length - 1].length;
      }
      gap(false);
      if (text[i] !== '.') return keys;
      i += 1;
    }
  };
  const value = (): Val => {
    const from = i;
    const c = text[i];
    if (c === '"' || c === "'") {
      const out = word();
      return { from, to: i, value: out, items: [], pairs: [] };
    }
    if (c !== '[' && c !== '{') {
      BARE.lastIndex = i;
      const found = BARE.exec(text)?.[0] ?? '';
      if (!FORMS.test(found) || !dated(found)) bad();
      i += found.length;
      return { from, to: i, value: { raw: found }, items: [], pairs: [] };
    }
    if ((depth += 1) > LEVELS) throw new Odd(DEEP);
    const end = c === '[' ? ']' : '}';
    const list = c === '[';
    const items: Val[] = [];
    const pairs: { path: string[]; value: Val }[] = [];
    i += 1;
    for (;;) {
      gap(list);
      if (text[i] === end && (list || !pairs.length)) break;
      if (list) items.push(value());
      else {
        const keys = path();
        if (text[i] !== '=') bad();
        i += 1;
        gap(false);
        pairs.push({ path: keys, value: value() });
      }
      gap(list);
      if (text[i] === ',') i += 1;
      else if (text[i] !== end) bad();
      else if (!list) break;
    }
    i += 1;
    depth -= 1;
    const out: Obj = {};
    for (const pair of pairs) set(out, pair.path.join('.'), pair.value.value);
    return { from, to: i, value: c === '[' ? items.map((item) => item.value) : out, items, pairs };
  };
  const out: Stmt[] = [];
  for (;;) {
    gap(true);
    if (i >= text.length) return settle(out, text);
    const from = head(text, i);
    if (text[i] !== '[') {
      const keys = path();
      if (text[i] !== '=') bad();
      i += 1;
      gap(false);
      const held = value();
      out.push({ from, to: close(), head: false, array: false, path: keys, value: held });
      continue;
    }
    const array = text[i + 1] === '[';
    i += array ? 2 : 1;
    const keys = path();
    if (!text.startsWith(array ? ']]' : ']', i)) bad();
    i += array ? 2 : 1;
    out.push({ from, to: close(), head: true, array, path: keys, value: null });
  }
}

function settle(rows: Stmt[], text: string): Stmt[] {
  const bad = (): never => {
    throw new Odd(TABLED);
  };
  const step = (from: Shelf, key: string, make: 'soft' | 'dots'): Shelf => {
    const next = from.keys.get(key);
    if (!next) {
      const made = room(make);
      from.keys.set(key, made);
      return made;
    }
    if (next.kind === 'list') return next.items[next.items.length - 1];
    return next.kind === 'leaf' || next.how === 'fixed' ? bad() : next;
  };
  const shape = (value: Val): Room => {
    if (text[value.from] === '[') value.items.forEach(shape);
    if (text[value.from] !== '{') return { kind: 'leaf' };
    const made = room('fixed');
    for (const pair of value.pairs) fill(made, pair.path, pair.value);
    return made;
  };
  const fill = (into: Shelf, path: string[], value: Val): void => {
    let at = into;
    for (const key of path.slice(0, -1)) {
      const next = at.keys.get(key);
      if (next && (next.kind !== 'table' || next.how !== 'dots')) bad();
      at = step(at, key, 'dots');
    }
    if (at.keys.has(path[path.length - 1])) bad();
    at.keys.set(path[path.length - 1], shape(value));
  };
  const root = room('root');
  let now = root;
  for (const row of rows) {
    if (!row.head) {
      if (row.value) fill(now, row.path, row.value);
      continue;
    }
    let at = root;
    for (const key of row.path.slice(0, -1)) at = step(at, key, 'soft');
    const last = row.path[row.path.length - 1];
    const was = at.keys.get(last);
    now = room('head');
    if (row.array && was?.kind === 'list') was.items.push(now);
    else if (row.array && !was) at.keys.set(last, { kind: 'list', items: [now] });
    else if (!row.array && !was) at.keys.set(last, now);
    else if (!row.array && was?.kind === 'table' && was.how === 'soft') {
      was.how = 'head';
      now = was;
    } else bad();
  }
  return rows;
}

export function lined(text: string): { hush: boolean[]; at: (Stmt | undefined)[] } {
  const starts = [0];
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) starts.push(at + 1);
  const hush = starts.map(() => false);
  const at: (Stmt | undefined)[] = starts.map(() => undefined);
  let line = 0;
  for (const row of tabled(text)) {
    while (line + 1 < starts.length && starts[line + 1] <= row.from) line += 1;
    at[line] = row;
    for (let k = line + 1; row.value && k < starts.length && starts[k] < row.value.to; k += 1) hush[k] = true;
  }
  return { hush, at };
}

export function texts(value: Val | null | undefined): string[] | null {
  const all = Array.isArray(value?.value) ? value.value : [value?.value];
  return all.every((one) => typeof one === 'string') ? (all as string[]) : null;
}

function roster(text: string, list: string, name: string): Roster {
  const rows = tabled(text);
  const clash = (): never => {
    throw new Odd(`has ${list} in a form unsafe for a text edit`);
  };
  const seats: Seat[] = [];
  let root: Stmt | null = null;
  let seat: Seat | null = null;
  let main = false;
  let top = true;
  for (const row of rows) {
    if (!row.head) {
      if (top && row.path[0] === list) {
        if (row.path.length > 1 || root || !Array.isArray(row.value?.value)) clash();
        root = row;
      }
      if (seat) seat.parts[seat.parts.length - 1].push(row);
      if (seat && main && row.value) {
        seat.body.push({ path: row.path, value: row.value });
        set(seat.value, row.path.join('.'), row.value.value);
      }
      continue;
    }
    [top, seat, main] = [false, null, false];
    if (row.path[0] !== list) continue;
    if (root || (row.path.length === 1 ? !row.array : !seats.length)) clash();
    main = row.path.length === 1;
    if (main) seats.push({ item: null, body: [], parts: [], value: {} });
    seat = seats[seats.length - 1];
    seat.parts.push([row]);
  }
  for (const item of root?.value?.items ?? []) if (text[item.from] === '{') seats.push({ item, body: item.pairs, parts: [], value: item.value as Obj });
  return { rows, root, seats, mine: seats.filter((one) => one.value.name === name) };
}

function sketch(text: string, r: Roster): string {
  const gone = new Set(r.mine.flatMap((one) => one.parts.flat()));
  const raw = (one: Val | null): string => (one ? text.slice(one.from, one.to) : '');
  return JSON.stringify(r.rows.filter((row) => !gone.has(row)).map((row) => [row.head ? (row.array ? 2 : 1) : 0, row.path, row === r.root ? (row.value?.items ?? []).filter((item) => !r.mine.some((one) => one.item === item)).map(raw) : raw(row.value)]));
}

function single(r: Roster, list: string): Seat | null {
  if (r.mine.length > 1) throw new Odd(`has ${list} in a form unsafe for a text edit`);
  return r.mine[0] ?? null;
}

export function listed(text: string, list: string, name: string): unknown {
  return single(roster(text, list, name), list)?.value;
}

export function enlist(text: string, list: string, name: string, fields: [string, string][], vital: string[]): { text: string; had: boolean } | null {
  const r = roster(text, list, name);
  const seat = single(r, list);
  const want = new Map(fields);
  const wish = (key: string): unknown => tabled(`x = ${want.get(key) ?? '""'}\n`)[0].value?.value;
  const cr = text.includes('\r\n') ? '\r' : '';
  let out = text;
  if (seat) {
    const spots = vital.map((key) => {
      const hits = seat.body.filter((pair) => pair.path.length === 1 && pair.path[0] === key);
      if (hits.length !== 1) throw new Odd(UNSAFE);
      return { key, at: hits[0].value };
    });
    const todo = spots.filter((spot) => !same(spot.at.value, wish(spot.key))).sort((x, y) => y.at.from - x.at.from);
    if (!todo.length) return null;
    for (const spot of todo) out = out.slice(0, spot.at.from) + want.get(spot.key) + out.slice(spot.at.to);
  } else if (r.root?.value) {
    const items = r.root.value.items;
    const table = `{ ${fields.map(([key, value]) => `${key} = ${value}`).join(', ')} }`;
    const last = items.at(-1);
    if (items.some((item) => text[item.from] !== '{')) throw new Odd(`has ${list} in a form unsafe for a text edit`);
    out = last ? `${text.slice(0, last.to)}, ${table}${text.slice(last.to)}` : `${text.slice(0, r.root.value.from + 1)}${table}${text.slice(r.root.value.from + 1)}`;
  } else {
    const rows = [`[[${list}]]`, ...fields.map(([key, value]) => `${key} = ${value}`)].map((row) => row + cr);
    out = `${text}${text === '' || text.endsWith('\n') ? '' : `${cr}\n`}${blank(text) ? '' : `${cr}\n`}${rows.join('\n')}\n`;
  }
  const back = roster(out, list, name);
  const made = single(back, list);
  if (!made || vital.some((key) => !same(made.value[key], wish(key))) || sketch(text, r) !== sketch(out, back)) throw new Odd(`has ${list} in a form unsafe for a text edit`);
  return { text: out, had: seat !== null };
}

export function delist(text: string, list: string, name: string): string | null {
  const r = roster(text, list, name);
  const seat = single(r, list);
  if (!seat) return null;
  const cuts: [number, number][] = seat.parts.map((part) => {
    const from = part[0].from;
    const prev = head(text, from - 1);
    return [from > 0 && blank(text.slice(prev, from)) ? prev : from, part[part.length - 1].to];
  });
  if (seat.item && r.root?.value) {
    const item = seat.item;
    const items = r.root.value.items;
    const k = items.indexOf(item);
    const comma = (from: number, to: number): number => {
      for (let at = from; at < to; at += 1) {
        if (text[at] === '#') at = text.indexOf('\n', at) < 0 ? to : text.indexOf('\n', at);
        else if (text[at] === ',') return at;
      }
      return -1;
    };
    const after = comma(item.to, items[k + 1]?.from ?? r.root.value.to - 1);
    const before = after < 0 && k > 0 ? comma(items[k - 1].to, item.from) : -1;
    const wide = (at: number): number => at + 1 + (/^[ \t]*/.exec(text.slice(at + 1))?.[0].length ?? 0);
    if (after >= 0 && !text.slice(item.to, after).includes('#')) cuts.push([item.from, wide(after)]);
    else if (after >= 0) cuts.push([item.from, item.to], [after, wide(after)]);
    else if (before >= 0 && !text.slice(before, item.from).includes('#')) cuts.push([before, item.to]);
    else if (before >= 0) cuts.push([before, before + 1], [item.from, item.to]);
    else cuts.push([item.from, item.to]);
  }
  let out = text;
  for (const [from, to] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, from) + out.slice(to);
  const back = roster(out, list, name);
  if (back.mine.length || sketch(text, r) !== sketch(out, back)) throw new Odd(`has ${list} in a form unsafe for a text edit`);
  return out;
}
