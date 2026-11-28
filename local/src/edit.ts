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
const FORMS = /^(true|false|[+-]?(inf|nan)|0x[0-9A-Fa-f_]+|0o[0-7_]+|0b[01_]+|[+-]?\d[\d_]*(\.\d[\d_]*)?([eE][+-]?\d[\d_]*)?|\d{4}-\d{2}-\d{2}([Tt ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?([Zz]|[+-]\d{2}:\d{2})?)?|\d{2}:\d{2}(:\d{2}(\.\d+)?)?)$/;

export class Odd extends Error {}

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

function add(text: string, box: Node, label: string, value: unknown, nl: string, unit: string): string {
  const close = box.to - 1;
  const last = box.items.at(-1);
  const edge = head(text, close);
  const draw = (lead: string): string => JSON.stringify(value, null, unit).split('\n').join(nl + lead);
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

export function put(text: string, path: Step[], value: unknown): string {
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
  return proven(text, add(text, box, typeof step === 'number' ? '' : `${JSON.stringify(step)}: `, nest(path.slice(items.length + 1)), nl, unit), path, false, value);
}

export function pull(text: string, path: Step[], kept: (keys: string[]) => boolean): string {
  const { boxes, items, index } = find(study(text), path);
  if (items.length < path.length) return text;
  const lone = (box: Node): boolean => box.items.length === 1 && blank(text.slice(box.from + 1, box.items[0].at)) && blank(text.slice(box.items[0].node.to, box.to - 1).replace(',', ''));
  let depth = path.length - 1;
  while (depth > 0 && lone(boxes[depth]) && !kept(path.slice(0, depth).map(String))) depth -= 1;
  return proven(text, drop(text, boxes[depth], index[depth]), path, true);
}

interface Row { text: string; body: string; dent: number; idle: boolean }
interface Field { at: number; to: number; value: unknown }
interface Sheet { all: Row[]; top: number; stop: number; dent: number; kids: number[] }
interface Mine { from: number; to: number; sub: number; odd: boolean; fields: Map<string, Field> }
const KEY = /^(?:"([^"\\]*)"|'([^']*)'|([A-Za-z0-9_][\w .@/+-]*?))[ \t]*:(?:[ \t]+(.*)|[ \t]*)$/;

function entry(body: string): { key: string; rest: string } | null {
  const found = KEY.exec(body);
  return found ? { key: found[1] ?? found[2] ?? found[3], rest: (found[4] ?? '').trim() } : null;
}

function scalar(value: string): string | undefined {
  const text = value.trim();
  if (text.startsWith('"')) {
    const inner = loose(/^("(?:[^"\\]|\\.)*")\s*(#.*)?$/.exec(text)?.[1] ?? '');
    return typeof inner === 'string' ? inner : undefined;
  }
  if (text.startsWith("'")) return /^'((?:[^']|'')*)'\s*(#.*)?$/.exec(text)?.[1].replaceAll("''", "'");
  return text.replace(/\s+#.*$/, '');
}

function worth(rest: string): unknown {
  if (!rest.startsWith('[')) return scalar(rest);
  const items = loose(rest.replace(/\s+#.*$/, ''));
  return Array.isArray(items) && items.every((item) => typeof item === 'string') ? items : undefined;
}

function sheet(text: string, top: string): Sheet {
  const all = text.split('\n').map((raw): Row => {
    const line = raw.replace(/\r$/, '');
    const body = line.trimStart();
    return { text: raw, body, dent: line.length - body.length, idle: body === '' || body.startsWith('#') };
  });
  const heads: number[] = [];
  all.forEach((row, at) => {
    if (row.idle) return;
    if (row.text.slice(0, row.dent).includes('\t') || (row.dent === 0 ? !entry(row.body) : !heads.length)) throw new Odd(LAYOUT);
    if (row.dent === 0) heads.push(at);
  });
  const tops = heads.filter((at) => entry(all[at].body)?.key === top);
  if (tops.length > 1) throw new Odd(LAYOUT);
  if (!tops.length) return { all, top: -1, stop: -1, dent: 2, kids: [] };
  const rest = entry(all[tops[0]].body)?.rest ?? '';
  if (!all[tops[0]].body.startsWith(top) || (rest !== '' && !rest.startsWith('#'))) throw new Odd(LAYOUT);
  const stop = heads.find((at) => at > tops[0]) ?? all.length;
  const inside = all.map((_row, at) => at).filter((at) => at > tops[0] && at < stop && !all[at].idle);
  const dent = inside.length ? all[inside[0]].dent : 2;
  const kids = inside.filter((at) => all[at].dent === dent);
  for (const at of inside) {
    const value = entry(all[at].body)?.rest ?? all[at].body.replace(/^-\s+/, '');
    const open = /^["']/.test(value) ? scalar(value) === undefined : /^[[{]/.test(value) && !/[\]}]\s*(#.*)?$/.test(value);
    if (open || all[at].dent < dent || (all[at].dent === dent && !entry(all[at].body))) throw new Odd(LAYOUT);
  }
  return { all, top: tops[0], stop, dent, kids };
}

function mine(s: Sheet, name: string): Mine | null {
  const hits = s.kids.filter((at) => entry(s.all[at].body)?.key === name);
  if (hits.length > 1) throw new Odd(UNSAFE);
  if (!hits.length) return null;
  const from = hits[0];
  let to = s.kids.find((at) => at > from) ?? s.stop;
  while (to > from + 1 && s.all[to - 1].idle) to -= 1;
  const fields = new Map<string, Field>();
  const inside = s.all.map((_row, at) => at).filter((at) => at > from && at < to && !s.all[at].idle);
  const sub = inside.length ? s.all[inside[0]].dent : s.dent * 2;
  let odd = entry(s.all[from].body)?.rest !== '';
  let open: { field: Field; items: string[] } | null = null;
  for (const at of inside) {
    const row = s.all[at];
    const found = row.dent === sub ? entry(row.body) : null;
    const item = /^-\s+(.*)$/.exec(row.body)?.[1];
    if (found) {
      const field: Field = { at, to: at + 1, value: found.rest === '' ? undefined : worth(found.rest) };
      odd ||= fields.has(found.key);
      fields.set(found.key, field);
      open = found.rest === '' ? { field, items: [] } : null;
    } else if (open && item !== undefined && scalar(item) !== undefined) {
      open.items.push(scalar(item) ?? '');
      open.field.to = at + 1;
      open.field.value = [...open.items];
    } else odd = true;
  }
  return { from, to, sub, odd, fields };
}

export function plant(text: string, top: string, name: string, fields: [string, string][], vital: string[]): { text: string; had: boolean } | null {
  const out = grow(text, top, name, fields, vital);
  if (out === null) return null;
  const back = out.had ? text : uproot(out.text, top, name, tops(text, top));
  if (grow(out.text, top, name, fields, vital) !== null || back?.trimEnd() !== text.trimEnd()) throw new Odd(LAYOUT);
  return out;
}

function grow(text: string, top: string, name: string, fields: [string, string][], vital: string[]): { text: string; had: boolean } | null {
  const s = sheet(text, top);
  const cr = text.includes('\r\n') ? '\r' : '';
  const own = s.top < 0 ? null : mine(s, name);
  const lead = ' '.repeat(s.dent);
  const lines = s.all.map((row) => row.text);
  const block = [`${lead}${name}:`, ...fields.map(([key, value]) => `${lead}${lead}${key}: ${value}`)].map((row) => row + cr);
  if (own) {
    const want = new Map(fields);
    if (vital.every((key) => same(own.fields.get(key)?.value, worth(want.get(key) ?? '')))) return null;
    if (own.odd || vital.some((key) => !own.fields.has(key))) throw new Odd(UNSAFE);
    const spots = vital.map((key) => ({ key, ...(own.fields.get(key) as Field) })).sort((a, b) => b.at - a.at);
    for (const spot of spots) lines.splice(spot.at, spot.to - spot.at, `${' '.repeat(own.sub)}${spot.key}: ${want.get(spot.key)}${cr}`);
    return { text: lines.join('\n'), had: true };
  }
  if (s.top < 0) return { text: `${text === '' || text.endsWith('\n') ? text : `${text}${cr}\n`}${[`${top}:${cr}`, ...block].join('\n')}\n`, had: false };
  let at = s.stop;
  while (at > s.top + 1 && s.all[at - 1].idle) at -= 1;
  lines.splice(at, 0, ...block);
  return { text: lines.join('\n'), had: false };
}

export function uproot(text: string, top: string, name: string, keep: boolean): string | null {
  const s = sheet(text, top);
  const own = s.top < 0 ? null : mine(s, name);
  if (!own) return null;
  const lines = s.all.map((row) => row.text);
  lines.splice(own.from, own.to - own.from);
  if (s.kids.length === 1 && !keep) lines.splice(s.top, 1);
  return lines.join('\n');
}

export function tops(text: string | null, top: string): boolean {
  return (text ?? '').split('\n').some((line) => entry(line.replace(/\r$/, ''))?.key === top);
}
