type Obj = Record<string, unknown>;

interface Slot { key: string; at: number; from: number; to: number }
interface Box { open: number; close: number; slots: Slot[]; tail: number }
interface Row { text: string; body: string; dent: number; idle: boolean }
interface Field { at: number; to: number; value: unknown }
interface Sheet { all: Row[]; top: number; stop: number; dent: number; kids: number[] }
interface Mine { from: number; to: number; sub: number; odd: boolean; fields: Map<string, Field> }

export const LAYOUT = 'has an unexpected layout';
export const UNSAFE = 'has agent-ctx in a form unsafe for a text edit';
export const NOTED = 'is not JSON with comments';

const KEY = /^(?:"([^"\\]*)"|'([^']*)'|([A-Za-z0-9_][\w .@/+-]*?))[ \t]*:(?:[ \t]+(.*)|[ \t]*)$/;

export class Odd extends Error {}

export const isObj = (value: unknown): value is Obj => typeof value === 'object' && value !== null && !Array.isArray(value);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const blank = (text: string): boolean => text.trim() === '';
const head = (text: string, at: number): number => text.lastIndexOf('\n', at - 1) + 1;
const pad = (text: string, at: number): string => /^[ \t]*/.exec(text.slice(head(text, at), at))?.[0] ?? '';

export function loose(text: string | null): unknown {
  try {
    return JSON.parse(text ?? '');
  } catch {
    return undefined;
  }
}

function shut(text: string, at: number): number {
  for (let i = at + 1; i < text.length; i += 1) {
    if (text[i] === '\\') i += 1;
    else if (text[i] === '"') return i + 1;
    else if (text[i] === '\n') break;
  }
  throw new Odd(NOTED);
}

function scan(text: string, squeeze: boolean): string {
  let out = '';
  for (let at = 0; at < text.length; ) {
    const two = text.slice(at, at + 2);
    const note = two === '//' || two === '/*';
    let end = at + 1;
    if (text[at] === '"') end = shut(text, at);
    else if (two === '//') end = text.includes('\n', at) ? text.indexOf('\n', at) : text.length;
    else if (two === '/*') end = text.indexOf('*/', at + 2) + 2;
    if (end <= at) throw new Odd(NOTED);
    const part = text.slice(at, end);
    if (squeeze) out += note ? `${part}\n` : part.trim();
    else out += note ? part.replace(/[^\n]/g, ' ') : part;
    at = end;
  }
  return out;
}

function gap(plain: string, at: number): number {
  let i = at;
  while (' \t\r\n'.includes(plain[i] ?? 'x')) i += 1;
  return i;
}

function skip(plain: string, at: number, tails: number[]): number {
  if (plain[at] === '{') return box(plain, at, tails).close + 1;
  if (plain[at] === '"') return shut(plain, at);
  if (plain[at] !== '[') {
    const word = /^[-+.\w]+/.exec(plain.slice(at, at + 400))?.[0] ?? '';
    if (!word) throw new Odd(NOTED);
    return at + word.length;
  }
  let i = gap(plain, at + 1);
  while (plain[i] !== ']') {
    i = gap(plain, skip(plain, i, tails));
    if (plain[i] === ',') {
      const comma = i;
      i = gap(plain, i + 1);
      if (plain[i] === ']') tails.push(comma);
    } else if (plain[i] !== ']') throw new Odd(NOTED);
  }
  return i + 1;
}

function box(plain: string, open: number, tails: number[]): Box {
  const slots: Slot[] = [];
  let tail = -1;
  let i = gap(plain, open + 1);
  while (plain[i] !== '}') {
    if (plain[i] !== '"') throw new Odd(NOTED);
    const end = shut(plain, i);
    const colon = gap(plain, end);
    if (plain[colon] !== ':') throw new Odd(NOTED);
    const from = gap(plain, colon + 1);
    const to = skip(plain, from, tails);
    slots.push({ key: String(loose(plain.slice(i, end))), at: i, from, to });
    i = gap(plain, to);
    tail = plain[i] === ',' ? i : -1;
    if (tail >= 0) i = gap(plain, i + 1);
    else if (plain[i] !== '}') throw new Odd(NOTED);
  }
  if (tail >= 0) tails.push(tail);
  return { open, close: i, slots, tail };
}

function parse(text: string): { plain: string; root: Box; doc: Obj } {
  try {
    const plain = scan(text, false);
    const start = gap(plain, 0);
    if (plain[start] !== '{') throw new Odd(NOTED);
    const tails: number[] = [];
    const root = box(plain, start, tails);
    if (gap(plain, root.close + 1) < plain.length) throw new Odd(NOTED);
    const chars = plain.split('');
    for (const at of tails) chars[at] = ' ';
    const doc = loose(chars.join(''));
    if (!isObj(doc)) throw new Odd(NOTED);
    return { plain, root, doc };
  } catch (error) {
    throw error instanceof Odd ? error : new Odd(NOTED);
  }
}

function walk(plain: string, root: Box, path: string[]): { boxes: Box[]; slots: Slot[] } {
  const boxes = [root];
  const slots: Slot[] = [];
  for (const key of path) {
    const hits = boxes[boxes.length - 1].slots.filter((slot) => slot.key === key);
    if (hits.length > 1) throw new Odd(LAYOUT);
    if (!hits.length) break;
    slots.push(hits[0]);
    if (slots.length === path.length) break;
    if (plain[hits[0].from] !== '{') throw new Odd(LAYOUT);
    boxes.push(box(plain, hits[0].from, []));
  }
  return { boxes, slots };
}

export function relaxed(text: string | null): unknown {
  try {
    return parse(text ?? '').doc;
  } catch {
    return undefined;
  }
}

export function squeezed(text: string): string {
  try {
    return scan(text, true);
  } catch {
    return text;
  }
}

export function peek(text: string, path: string[]): unknown {
  const { plain, root, doc } = parse(text);
  walk(plain, root, path);
  return path.reduce<unknown>((at, key) => (isObj(at) && Object.hasOwn(at, key) ? at[key] : undefined), doc);
}

function graft(doc: unknown, path: string[], value: unknown): unknown {
  if (!path.length) return value;
  const at = isObj(doc) ? doc : {};
  return { ...at, [path[0]]: graft(at[path[0]], path.slice(1), value) };
}

function prune(doc: Obj, path: string[], kept: (keys: string[]) => boolean, depth = 1): Obj {
  const rest = Object.fromEntries(Object.entries(doc).filter(([key]) => key !== path[depth - 1]));
  const inner = doc[path[depth - 1]];
  if (depth === path.length || !isObj(inner)) return rest;
  const next = prune(inner, path, kept, depth + 1);
  return Object.keys(next).length || kept(path.slice(0, depth)) ? { ...doc, [path[depth - 1]]: next } : rest;
}

function proven(text: string, want: unknown): string {
  if (!same(relaxed(text), want)) throw new Odd(LAYOUT);
  return text;
}

export function put(text: string, path: string[], value: unknown): string {
  return proven(place(text, path, value), graft(parse(text).doc, path, value));
}

export function pull(text: string, path: string[], kept: (keys: string[]) => boolean): string {
  const doc = parse(text).doc;
  const there = path.reduce<unknown>((at, key) => (isObj(at) && Object.hasOwn(at, key) ? at[key] : undefined), doc) !== undefined;
  return proven(take(text, path, kept), there ? prune(doc, path, kept) : doc);
}

function place(text: string, path: string[], value: unknown): string {
  const { plain, root } = parse(text);
  const { boxes, slots } = walk(plain, root, path);
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const unit = /\n([ \t]+)"/.exec(text)?.[1] ?? '  ';
  const draw = (inner: unknown, lead: string): string => JSON.stringify(inner, null, unit).split('\n').join(nl + lead);
  if (slots.length === path.length) {
    const slot = slots[slots.length - 1];
    return text.slice(0, slot.from) + draw(value, pad(text, slot.at)) + text.slice(slot.to);
  }
  const into = boxes[boxes.length - 1];
  const whole = path.slice(slots.length + 1).reduceRight<unknown>((inner, name) => ({ [name]: inner }), value);
  const name = JSON.stringify(path[slots.length]);
  const last = into.slots.at(-1);
  const edge = head(text, into.close);
  if (blank(text.slice(edge, into.close))) {
    const lead = last && blank(text.slice(head(text, last.at), last.at)) ? pad(text, last.at) : pad(text, into.open) + unit;
    const row = `${lead}${name}: ${draw(whole, lead)}${into.tail < 0 ? '' : ','}${nl}`;
    const split = last ? last.to : edge;
    return text.slice(0, split) + (last && into.tail < 0 ? ',' : '') + text.slice(split, edge) + row + text.slice(edge);
  }
  if (!last) {
    const lead = pad(text, into.open) + unit;
    return `${text.slice(0, into.close)}${nl}${lead}${name}: ${draw(whole, lead)}${nl}${pad(text, into.open)}${text.slice(into.close)}`;
  }
  const flat = `${name}: ${JSON.stringify(whole)}`;
  return into.tail < 0 ? `${text.slice(0, last.to)}, ${flat}${text.slice(last.to)}` : `${text.slice(0, into.tail + 1)} ${flat},${text.slice(into.tail + 1)}`;
}

function take(text: string, path: string[], kept: (keys: string[]) => boolean): string {
  const { plain, root } = parse(text);
  const { boxes, slots } = walk(plain, root, path);
  if (slots.length < path.length) return text;
  let depth = path.length - 1;
  while (depth > 0 && boxes[depth].slots.length === 1 && !kept(path.slice(0, depth))) depth -= 1;
  const slot = slots[depth];
  const at = boxes[depth].slots.indexOf(slot);
  const [prev, next] = [boxes[depth].slots[at - 1], boxes[depth].slots[at + 1]];
  const after = gap(plain, slot.to);
  const comma = plain[after] === ',' ? after : -1;
  let [from, to] = [slot.at, comma < 0 ? slot.to : comma + 1];
  const line = text.includes('\n', to) ? text.indexOf('\n', to) : text.length;
  if (blank(text.slice(head(text, from), from)) && blank(text.slice(to, line))) [from, to] = [head(text, from), Math.min(line + 1, text.length)];
  else if (next) while (' \t'.includes(text[to] ?? 'x')) to += 1;
  else if (prev) while (' \t'.includes(text[from - 1] ?? 'x')) from -= 1;
  const mark = comma < 0 && prev ? gap(plain, prev.to) : -1;
  const rest = text.slice(0, from) + text.slice(to);
  return mark < 0 ? rest : rest.slice(0, mark) + rest.slice(mark + 1);
}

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
