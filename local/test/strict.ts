export type Tree = { o: [string, Tree][] } | { a: Tree[] } | { n: string } | { s: string } | { k: string };

const BOM = String.fromCharCode(0xfeff);

function fail(what: string, at: number): never {
  throw new Error(`${what} at ${at}`);
}

export function jsonTree(source: string, relaxed: boolean): { tree: Tree; notes: string[] } {
  const text = source.startsWith(BOM) ? source.slice(1) : source;
  const notes: string[] = [];
  let i = 0;
  const space = (): void => {
    for (;;) {
      const c = text[i];
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r') i += 1;
      else if (relaxed && text.startsWith('//', i)) {
        const end = text.indexOf('\n', i);
        const stop = end < 0 ? text.length : end;
        notes.push(text.slice(i, stop).replace(/\r$/, ''));
        i = stop;
      } else if (relaxed && text.startsWith('/*', i)) {
        const end = text.indexOf('*/', i + 2);
        if (end < 0) fail('open comment', i);
        notes.push(text.slice(i, end + 2));
        i = end + 2;
      } else return;
    }
  };
  const word = (): string => {
    const from = i;
    i += 1;
    for (;;) {
      const c = text[i];
      if (c === undefined || c < ' ') fail('open string', i);
      if (c === '"') break;
      if (c === '\\') {
        const next = text[i + 1] ?? '';
        if ('"\\/bfnrt'.includes(next) && next) i += 2;
        else if (next === 'u' && /^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) i += 6;
        else fail('bad escape', i);
      } else i += 1;
    }
    i += 1;
    return JSON.parse(text.slice(from, i)) as string;
  };
  const value = (): Tree => {
    space();
    const c = text[i];
    if (c === '{' || c === '[') {
      const list = c === '[';
      const close = list ? ']' : '}';
      const o: [string, Tree][] = [];
      const a: Tree[] = [];
      i += 1;
      space();
      while (text[i] !== close) {
        if (list) a.push(value());
        else {
          if (text[i] !== '"') fail('key expected', i);
          const key = word();
          space();
          if (text[i] !== ':') fail('colon expected', i);
          i += 1;
          o.push([key, value()]);
        }
        space();
        if (text[i] === ',') {
          i += 1;
          space();
          if (text[i] === close && !relaxed) fail('trailing comma', i);
        } else if (text[i] !== close) fail('comma expected', i);
      }
      i += 1;
      return list ? { a } : { o };
    }
    if (c === '"') return { s: word() };
    const number = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i, i + 400));
    if (number) {
      i += number[0].length;
      return { n: number[0] };
    }
    for (const name of ['true', 'false', 'null']) {
      if (text.startsWith(name, i)) {
        i += name.length;
        return { k: name };
      }
    }
    return fail('value expected', i);
  };
  const tree = value();
  space();
  if (i < text.length) fail('text after the document', i);
  return { tree, notes };
}

export function jsonCut(tree: Tree, path: string[]): { rest: Tree; found: Tree[] } {
  if (!('o' in tree)) return { rest: tree, found: [] };
  if (path.length === 1) return { rest: { o: tree.o.filter(([key]) => key !== path[0]) }, found: tree.o.filter(([key]) => key === path[0]).map(([, inner]) => inner) };
  const found: Tree[] = [];
  const o = tree.o.map(([key, inner]): [string, Tree] => {
    if (key !== path[0]) return [key, inner];
    const next = jsonCut(inner, path.slice(1));
    found.push(...next.found);
    return [key, next.rest];
  });
  return { rest: { o }, found };
}

export function jsonPlain(tree: Tree): unknown {
  if ('o' in tree) return Object.fromEntries(tree.o.map(([key, inner]) => [key, jsonPlain(inner)]));
  if ('a' in tree) return tree.a.map(jsonPlain);
  if ('n' in tree) return Number(tree.n);
  if ('s' in tree) return tree.s;
  return tree.k === 'null' ? null : tree.k === 'true';
}

type Bag = Record<string, unknown>;
const bag = (): Bag => Object.create(null) as Bag;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);

class Yaml {
  rows: string[];
  at = 0;
  ended: boolean;
  names = new Map<string, unknown>();

  constructor(source: string) {
    const text = source.startsWith(BOM) ? source.slice(1) : source;
    this.ended = text.endsWith('\n');
    this.rows = (this.ended ? text.slice(0, -1) : text).split('\n').map((row) => row.replace(/\r$/, ''));
    if (text === '') this.rows = [];
  }

  dent(row: number): number {
    const lead = /^[ \t]*/.exec(this.rows[row])?.[0] ?? '';
    if (lead.includes('\t') && lead.length < this.rows[row].length) this.bad('tab in the indent');
    return lead.length;
  }

  idle(row: number): boolean {
    const body = this.rows[row].trimStart();
    return body === '' || body.startsWith('#');
  }

  skip(): void {
    while (this.at < this.rows.length && this.idle(this.at)) this.at += 1;
  }

  bad(what: string): never {
    throw new Error(`${what} in row ${this.at + 1}`);
  }

  doc(): unknown {
    this.skip();
    if (this.at < this.rows.length && /^---(\s+#.*|\s*)$/.test(this.rows[this.at])) this.at += 1;
    this.skip();
    if (this.at >= this.rows.length) return null;
    const value = this.block(this.dent(this.at));
    this.skip();
    if (this.at < this.rows.length) this.bad('text after the document');
    return value;
  }

  keyed(body: string): { key: string; rest: string } | null {
    if (body.startsWith('"') || body.startsWith("'")) {
      const quote = body[0];
      let i = 1;
      while (i < body.length && body[i] !== quote) i += body[i] === '\\' && quote === '"' ? 2 : 1;
      const after = body.slice(i + 1);
      if (i >= body.length || !/^\s*:(\s|$)/.test(after)) return null;
      const key = quote === '"' ? (JSON.parse(body.slice(0, i + 1)) as string) : body.slice(1, i);
      return { key, rest: after.replace(/^\s*:/, '') };
    }
    if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(body) && !/^(<<|-[^\s])/.test(body) && !body.startsWith('<<')) return null;
    for (let i = 0; i < body.length; i += 1) {
      if (body[i] === '#' && i > 0 && body[i - 1] === ' ') return null;
      if (body[i] === ':' && (i + 1 === body.length || body[i + 1] === ' ')) return { key: body.slice(0, i).trimEnd(), rest: body.slice(i + 1) };
    }
    return null;
  }

  block(n: number): unknown {
    const body = this.rows[this.at].slice(n);
    if (body.startsWith('\t')) this.bad('tab');
    if (body === '-' || body.startsWith('- ')) return this.seq(n);
    if (this.keyed(body)) return this.map(n);
    return this.bad('no mapping and no sequence');
  }

  map(n: number): Bag {
    const out = bag();
    for (;;) {
      this.skip();
      if (this.at >= this.rows.length || this.dent(this.at) < n) return out;
      if (this.dent(this.at) > n) this.bad('deeper row');
      const body = this.rows[this.at].slice(n);
      if (body === '-' || body.startsWith('- ')) return out;
      const found = this.keyed(body);
      if (!found) this.bad('key expected');
      const value = this.inline(found.rest, n, true);
      if (found.key === '<<') {
        for (const part of Array.isArray(value) ? value : [value]) {
          if (!isBag(part)) this.bad('merge of no mapping');
          for (const [key, inner] of Object.entries(part)) if (!(key in out)) out[key] = inner;
        }
      } else {
        if (found.key in out) this.bad(`second key ${found.key}`);
        out[found.key] = value;
      }
    }
  }

  seq(n: number): unknown[] {
    const out: unknown[] = [];
    for (;;) {
      this.skip();
      if (this.at >= this.rows.length || this.dent(this.at) !== n) {
        if (this.at < this.rows.length && this.dent(this.at) > n) this.bad('deeper row');
        return out;
      }
      const body = this.rows[this.at].slice(n);
      if (body !== '-' && !body.startsWith('- ')) return out;
      const rest = body.slice(1);
      const lead = rest.length - rest.trimStart().length;
      const inner = rest.trimStart();
      if (inner === '' || inner.startsWith('#')) {
        this.at += 1;
        out.push(this.child(n, false));
      } else if (inner === '-' || inner.startsWith('- ') || this.keyed(inner)) {
        this.rows[this.at] = ' '.repeat(n + 1 + lead) + inner;
        out.push(this.block(n + 1 + lead));
      } else out.push(this.inline(rest, n, false));
    }
  }

  child(n: number, same: boolean): unknown {
    this.skip();
    if (this.at >= this.rows.length) return null;
    const dent = this.dent(this.at);
    const body = this.rows[this.at].trimStart();
    if (dent > n) return body === '-' || body.startsWith('- ') || this.keyed(body) ? this.block(dent) : this.inline(body, n, false);
    if (same && dent === n && (body === '-' || body.startsWith('- '))) return this.seq(n);
    return null;
  }

  inline(text: string, n: number, same: boolean): unknown {
    let rest = text.trimStart();
    let name = '';
    for (;;) {
      const mark = /^([&!])(\S*)(\s+|$)/.exec(rest);
      if (!mark) break;
      if (mark[1] === '&') name = mark[2];
      rest = rest.slice(mark[0].length);
    }
    const keep = <T>(value: T): T => {
      if (name) this.names.set(name, value);
      return value;
    };
    if (rest === '' || rest.startsWith('#')) {
      this.at += 1;
      return keep(this.child(n, same));
    }
    if (rest[0] === '|' || rest[0] === '>') return keep(this.text(rest, n));
    const col = this.rows[this.at].length - rest.length;
    if (rest[0] === '"' || rest[0] === "'") {
      const [value, end] = this.quoted(col);
      this.tail(end);
      return keep(value);
    }
    if (rest[0] === '[' || rest[0] === '{') {
      const [value, end] = this.flow(col);
      this.tail(end);
      return keep(value);
    }
    if (rest[0] === '*') {
      const alias = /^\*(\S+)\s*(#.*)?$/.exec(rest);
      if (!alias || !this.names.has(alias[1])) this.bad('unknown alias');
      this.at += 1;
      return this.names.get((alias as RegExpExecArray)[1]);
    }
    if (/^[%@`,\]}]/.test(rest)) this.bad('reserved indicator');
    return keep(this.plain(rest, n));
  }

  tail(col: number): void {
    const after = this.rows[this.at].slice(col);
    if (!/^\s*$/.test(after) && !/^\s+#/.test(after)) this.bad('text after a value');
    this.at += 1;
  }

  bare(text: string): string {
    const at = text.search(/\s#/);
    return (at < 0 ? text : text.slice(0, at)).trim();
  }

  plain(first: string, n: number): string | null {
    const parts = [this.bare(first)];
    let shut = /\s#/.test(first);
    this.at += 1;
    let gap = 0;
    while (this.at < this.rows.length) {
      const body = this.rows[this.at].trim();
      if (body === '') {
        gap += 1;
        this.at += 1;
        continue;
      }
      if (this.dent(this.at) <= n || body.startsWith('#')) break;
      if (shut) this.bad('text after a comment');
      shut = /\s#/.test(body);
      const more = this.bare(body);
      if (/:(\s|$)/.test(more) || more.startsWith('- ')) this.bad('mapping inside a plain text');
      parts.push(gap ? '\n'.repeat(gap) : ' ', more);
      gap = 0;
      this.at += 1;
    }
    this.at -= gap;
    const value = parts.join('');
    return value === '~' || value === 'null' ? null : value;
  }

  quoted(col: number): [string, number] {
    const quote = this.rows[this.at][col];
    let out = '';
    let i = col + 1;
    for (;;) {
      const row = this.rows[this.at];
      if (i >= row.length) {
        let gap = 0;
        for (this.at += 1; this.at < this.rows.length && this.rows[this.at].trim() === ''; this.at += 1) gap += 1;
        if (this.at >= this.rows.length) this.bad('open quote');
        out = out.replace(/[ \t]+$/, '') + (gap ? '\n'.repeat(gap) : ' ');
        i = this.dent(this.at);
        continue;
      }
      const c = row[i];
      if (c === quote) {
        if (quote === "'" && row[i + 1] === "'") {
          out += "'";
          i += 2;
          continue;
        }
        return [out, i + 1];
      }
      if (c === '\\' && quote === '"') {
        const next = row[i + 1];
        if (next === undefined) {
          this.at += 1;
          if (this.at >= this.rows.length) this.bad('open quote');
          i = this.dent(this.at);
          continue;
        }
        const map: Record<string, string> = { n: '\n', t: '\t', '\t': '\t', r: '\r', '0': '\0', a: '\u0007', v: '\u000b', '"': '"', '\\': '\\', '/': '/', ' ': ' ', e: '\u001b', b: '\b', f: '\f', N: '\u0085', _: ' ', L: ' ', P: ' ' };
        if (next === 'u' || next === 'x' || next === 'U') {
          const size = next === 'u' ? 4 : next === 'U' ? 8 : 2;
          if (!new RegExp(`^[0-9a-fA-F]{${size}}$`).test(row.slice(i + 2, i + 2 + size))) this.bad('bad escape');
          out += String.fromCodePoint(parseInt(row.slice(i + 2, i + 2 + size), 16));
          i += 2 + size;
        } else if (next in map) {
          out += map[next];
          i += 2;
        } else this.bad('bad escape');
        continue;
      }
      out += c;
      i += 1;
    }
  }

  flow(col: number): [unknown, number] {
    let i = col;
    const hop = (): void => {
      for (;;) {
        const row = this.rows[this.at];
        while (i < row.length && (row[i] === ' ' || row[i] === '\t')) i += 1;
        if (i < row.length && !(row[i] === '#' && (i === 0 || row[i - 1] === ' '))) return;
        this.at += 1;
        if (this.at >= this.rows.length) this.bad('open bracket');
        i = 0;
      }
    };
    const word = (): unknown => {
      const row = this.rows[this.at];
      if (row[i] === '"' || row[i] === "'") {
        const [value, end] = this.quoted(i);
        i = end;
        return value;
      }
      let end = i;
      while (end < row.length && !',]}'.includes(row[end]) && !(row[end] === ':' && (end + 1 === row.length || ' ,]}'.includes(row[end + 1]))) && !(row[end] === '#' && row[end - 1] === ' ')) end += 1;
      const value = row.slice(i, end).trim();
      if (/^([&*!|>%@`?:]|-(\s|$))/.test(value)) this.bad('indicator in a flow word');
      i = end;
      return value === '' || value === '~' || value === 'null' ? null : value;
    };
    const value = (): unknown => {
      hop();
      const open = this.rows[this.at][i];
      if (open !== '[' && open !== '{') return word();
      const list = open === '[';
      const close = list ? ']' : '}';
      const items: unknown[] = [];
      const pairs = bag();
      i += 1;
      for (;;) {
        hop();
        if (this.rows[this.at][i] === close) break;
        const head = value();
        hop();
        if (list) items.push(head);
        else {
          if (this.rows[this.at][i] === ':') {
            i += 1;
            pairs[String(head)] = value();
            hop();
          } else pairs[String(head)] = null;
        }
        if (this.rows[this.at][i] === ',') i += 1;
        else if (this.rows[this.at][i] !== close) this.bad('comma expected');
      }
      i += 1;
      return list ? items : pairs;
    };
    return [value(), i];
  }

  text(head: string, n: number): string {
    const found = /^([|>])([+-]?)([1-9]?)([+-]?)\s*(#.*)?$/.exec(head);
    if (!found) this.bad('bad block text');
    const [, style, a, digit, b] = found as RegExpExecArray;
    const chomp = a || b;
    this.at += 1;
    let deep = digit ? Math.max(n, 0) + Number(digit) : -1;
    const rows: string[] = [];
    let last = this.at;
    let lead = 0;
    while (this.at < this.rows.length) {
      const row = this.rows[this.at];
      const spaces = /^ */.exec(row)?.[0].length ?? 0;
      if (row.trim() === '') {
        if (deep < 0) {
          if (row.includes('\t')) this.bad('tab in a leading row of a block text');
          lead = Math.max(lead, row.length);
          rows.push('');
        } else if (spaces < deep && row.length > spaces) this.bad('tab in the indent of a block text');
        else if (row.length > deep) {
          rows.push(row.slice(deep));
          last = this.at + 1;
        } else rows.push('');
      } else {
        const dent = this.dent(this.at);
        if (deep < 0) {
          if (dent <= n) break;
          deep = dent;
          if (lead > deep) this.bad('leading row deeper than the block text');
        }
        if (dent < deep) break;
        rows.push(row.slice(deep));
        last = this.at + 1;
      }
      this.at += 1;
    }
    const used = rows.length;
    let blank = 0;
    while (rows.length && rows[rows.length - 1] === '') {
      rows.pop();
      blank += 1;
    }
    const whole = this.ended || last < this.rows.length || blank > 0;
    void used;
    let body = '';
    if (style === '|') body = rows.join('\n');
    else {
      for (let k = 0; k < rows.length; k += 1) {
        const row = rows[k];
        if (k === 0) body = row;
        else if (row === '') body += '\n';
        else if (rows[k - 1] === '') body += row;
        else if (row.startsWith(' ') || rows[k - 1].startsWith(' ')) body += `\n${row}`;
        else body += ` ${row}`;
      }
    }
    if (!rows.length) return chomp === '+' ? '\n'.repeat(blank) : '';
    if (chomp === '-') return body;
    if (chomp === '+') return body + (whole ? '\n' : '') + '\n'.repeat(Math.max(0, blank - (this.ended || last + blank < this.rows.length ? 0 : 1)));
    return body + (whole ? '\n' : '');
  }
}

export function yamlValue(source: string): unknown {
  return new Yaml(source).doc();
}

interface Table { kind: 'table'; how: 'root' | 'head' | 'dots' | 'soft' | 'fixed'; keys: Map<string, Node> }
interface List { kind: 'list'; items: Table[] }
interface Leaf { kind: 'leaf'; value: unknown }
type Node = Table | List | Leaf;

const table = (how: Table['how']): Table => ({ kind: 'table', how, keys: new Map() });

function dated(text: string): boolean {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  const time = /(?:^|[Tt ])(\d{2}):(\d{2}):(\d{2})/.exec(text);
  const zone = time ? /[+-](\d{2}):(\d{2})$/.exec(text) : null;
  if (day) {
    const [year, month, date] = day.slice(1).map(Number);
    if (month < 1 || month > 12 || date < 1 || date > new Date(Date.UTC(year, month, 0)).getUTCDate()) return false;
  }
  if (time && (Number(time[1]) > 23 || Number(time[2]) > 59 || Number(time[3]) > 59)) return false;
  return !zone || (Number(zone[1]) < 24 && Number(zone[2]) < 60);
}

class Toml {
  text: string;
  i = 0;
  root = table('root');

  constructor(text: string) {
    this.text = text;
  }

  bad(what: string): never {
    return fail(what, this.i);
  }

  blank(lines: boolean): void {
    for (;;) {
      const c = this.text[this.i];
      if (c === ' ' || c === '\t') this.i += 1;
      else if (lines && (c === '\n' || (c === '\r' && this.text[this.i + 1] === '\n'))) this.i += c === '\n' ? 1 : 2;
      else if (lines && c === '#') this.note();
      else return;
    }
  }

  note(): void {
    while (this.i < this.text.length && this.text[this.i] !== '\n') {
      const code = this.text.charCodeAt(this.i);
      if ((code < 32 && code !== 9 && code !== 13) || code === 127) this.bad('control character in a comment');
      this.i += 1;
    }
  }

  close(): void {
    this.blank(false);
    if (this.text[this.i] === '#') this.note();
    if (this.i < this.text.length && this.text[this.i] !== '\n' && !this.text.startsWith('\r\n', this.i)) this.bad('text after a statement');
  }

  parse(): unknown {
    let now = this.root;
    for (;;) {
      this.blank(true);
      if (this.i >= this.text.length) break;
      if (this.text[this.i] === '[') {
        const array = this.text[this.i + 1] === '[';
        this.i += array ? 2 : 1;
        const path = this.path();
        if (!this.text.startsWith(array ? ']]' : ']', this.i)) this.bad('open header');
        this.i += array ? 2 : 1;
        this.close();
        now = this.head(path, array);
      } else {
        const path = this.path();
        if (this.text[this.i] !== '=') this.bad('equals sign expected');
        this.i += 1;
        this.blank(false);
        this.set(now, path, this.value());
        this.close();
      }
    }
    return this.plain(this.root);
  }

  path(): string[] {
    const out: string[] = [];
    for (;;) {
      this.blank(false);
      const c = this.text[this.i];
      if (c === '"' || c === "'") out.push(this.word());
      else {
        const bare = /^[A-Za-z0-9_-]+/.exec(this.text.slice(this.i, this.i + 400))?.[0];
        if (!bare) this.bad('key expected');
        out.push(bare as string);
        this.i += (bare as string).length;
      }
      this.blank(false);
      if (this.text[this.i] !== '.') return out;
      this.i += 1;
    }
  }

  word(): string {
    const quote = this.text[this.i];
    const long = this.text.startsWith(quote.repeat(3), this.i);
    this.i += long ? 3 : 1;
    if (long && this.text[this.i] === '\n') this.i += 1;
    else if (long && this.text.startsWith('\r\n', this.i)) this.i += 2;
    let out = '';
    for (;;) {
      const c = this.text[this.i];
      if (c === undefined) this.bad('open string');
      if (c === quote) {
        if (!long) {
          this.i += 1;
          return out;
        }
        if (this.text.startsWith(quote.repeat(3), this.i)) {
          let run = 3;
          while (this.text[this.i + run] === quote && run < 5) run += 1;
          this.i += run;
          return out + quote.repeat(run - 3);
        }
        out += c;
        this.i += 1;
      } else if (c === '\n' || c === '\r') {
        if (!long) this.bad('line end inside a string');
        if (c === '\r' && this.text[this.i + 1] !== '\n') this.bad('lone carriage return');
        out += c;
        this.i += 1;
      } else if (c === '\\' && quote === '"') {
        const next = this.text[this.i + 1];
        const map: Record<string, string> = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' };
        if (next in map) {
          out += map[next];
          this.i += 2;
        } else if (next === 'u' || next === 'U') {
          const size = next === 'u' ? 4 : 8;
          const hex = this.text.slice(this.i + 2, this.i + 2 + size);
          if (!new RegExp(`^[0-9a-fA-F]{${size}}$`).test(hex)) this.bad('bad escape');
          out += String.fromCodePoint(parseInt(hex, 16));
          this.i += 2 + size;
        } else if (long && /^\\[ \t]*\r?\n/.test(this.text.slice(this.i, this.i + 400))) {
          this.i += 1;
          while (' \t\r\n'.includes(this.text[this.i] ?? 'x')) this.i += 1;
        } else this.bad('bad escape');
      } else {
        const code = c.charCodeAt(0);
        if ((code < 32 && code !== 9) || code === 127) this.bad('control character in a string');
        out += c;
        this.i += 1;
      }
    }
  }

  value(): Node {
    const c = this.text[this.i];
    if (c === '"' || c === "'") return { kind: 'leaf', value: this.word() };
    if (c === '[') {
      this.i += 1;
      const items: unknown[] = [];
      for (;;) {
        this.blank(true);
        if (this.text[this.i] === ']') break;
        items.push(this.plain(this.value()));
        this.blank(true);
        if (this.text[this.i] === ',') this.i += 1;
        else if (this.text[this.i] !== ']') this.bad('comma expected');
      }
      this.i += 1;
      return { kind: 'leaf', value: items };
    }
    if (c === '{') {
      this.i += 1;
      const inner = table('fixed');
      this.blank(false);
      if (this.text[this.i] === '}') {
        this.i += 1;
        return inner;
      }
      for (;;) {
        const path = this.path();
        if (this.text[this.i] !== '=') this.bad('equals sign expected');
        this.i += 1;
        this.blank(false);
        this.set(inner, path, this.value(), true);
        this.blank(false);
        if (this.text[this.i] === '}') break;
        if (this.text[this.i] !== ',') this.bad('comma expected');
        this.i += 1;
        this.blank(false);
        if (this.text[this.i] === '}') this.bad('trailing comma in an inline table');
      }
      this.i += 1;
      return inner;
    }
    const bare = /^[^\s,\]}#]+( \d{2}:[^\s,\]}#]+)?/.exec(this.text.slice(this.i, this.i + 400))?.[0] ?? '';
    const forms = /^(true|false|[+-]?(inf|nan)|0x[0-9A-Fa-f](_?[0-9A-Fa-f])*|0o[0-7](_?[0-7])*|0b[01](_?[01])*|[+-]?(0|[1-9](_?\d)*)(\.\d(_?\d)*)?([eE][+-]?\d(_?\d)*)?|\d{4}-\d{2}-\d{2}([Tt ]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})?)?|\d{2}:\d{2}:\d{2}(\.\d+)?)$/;
    if (!forms.test(bare) || !dated(bare)) this.bad('value expected');
    this.i += bare.length;
    return { kind: 'leaf', value: { raw: bare } };
  }

  step(from: Table, key: string, make: Table['how']): Table {
    const next = from.keys.get(key);
    if (!next) {
      const made = table(make);
      from.keys.set(key, made);
      return made;
    }
    if (next.kind === 'list') return next.items[next.items.length - 1];
    if (next.kind === 'leaf' || next.how === 'fixed') return this.bad(`${key} is no table`);
    return next;
  }

  head(path: string[], array: boolean): Table {
    let at = this.root;
    for (const key of path.slice(0, -1)) at = this.step(at, key, 'soft');
    const last = path[path.length - 1];
    const now = at.keys.get(last);
    if (array) {
      if (now && now.kind !== 'list') this.bad(`${last} is defined in another way`);
      const made = table('head');
      if (now) now.items.push(made);
      else at.keys.set(last, { kind: 'list', items: [made] });
      return made;
    }
    if (!now) {
      const made = table('head');
      at.keys.set(last, made);
      return made;
    }
    if (now.kind !== 'table' || now.how !== 'soft') this.bad(`${last} is defined twice`);
    (now as Table).how = 'head';
    return now as Table;
  }

  set(into: Table, path: string[], value: Node, fixed = false): void {
    let at = into;
    for (const key of path.slice(0, -1)) {
      const next = at.keys.get(key);
      if (next && (next.kind !== 'table' || next.how !== 'dots')) this.bad(`${key} is defined in another way`);
      at = this.step(at, key, 'dots');
    }
    const last = path[path.length - 1];
    if (at.keys.has(last)) this.bad(`${last} is defined twice`);
    at.keys.set(last, value);
    void fixed;
  }

  plain(node: Node): unknown {
    if (node.kind === 'leaf') return node.value;
    if (node.kind === 'list') return node.items.map((item) => this.plain(item));
    const out = bag();
    for (const [key, inner] of node.keys) out[key] = this.plain(inner);
    return out;
  }
}

export function tomlValue(text: string): unknown {
  return new Toml(text).parse();
}
