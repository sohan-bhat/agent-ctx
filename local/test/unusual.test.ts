import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { pull } from '../src/edit.ts';
import { apply, plan, unplan, type Agent, type Change, type Paths } from '../src/install.ts';
import { jsonCut, jsonPlain, jsonTree, tomlValue, yamlValue, type Tree } from './strict.ts';
import { FOREIGN_HOOKS, OUR_HOOKS, ampRows, gooseRows, hookRows, offRows, olderRows, plainRows, vibeRows, zedRows, type Case } from './unusual.ts';
import RELEASE from './v031.json' with { type: 'json' };

type Kind = 'strict' | 'noted' | 'hooks' | 'yaml' | 'toml' | 'older';
type Bag = Record<string, unknown>;
interface View { rest: string; entries: unknown[]; notes: string[] }
interface Stage { p: Paths; file: string; first: Buffer }
interface Out extends Stage { left: string[]; mid: Buffer | null; last: Buffer | null; copied: boolean; problems: string[] }

const NAME = 'agent-ctx';
const BACKUP = `.${NAME}-backup`;
const BOM = String.fromCharCode(0xfeff);
const E9 = Buffer.from([0xe9]);
const HOOKS = '.config/devin/config.json';
const ZED = '.config/zed/settings.json';
const GOOSE = '.config/goose/config.yaml';
const VIBE = '.vibe/config.toml';
const LEFT = new Set([
  'z04c-comment-only-file', 'z14-dup-servers', 'z14c-dup-entry', 'z16b-servers-array', 'z16c-servers-string', 'z19-root-array', 'z19b-two-roots',
  'z19d-root-trailing-comma', 'z20b-existing-url-form', 'z20d-existing-null', 'z23-open-block-comment', 'z23b-open-string', 'z24-latin1-byte-in-string',
  'z24b-latin1-byte-in-comment', 'z32-raw-tab-in-string', 'z33-single-quotes',
  'copilot-comments', 'copilot-trailing-comma', 'devin-servers-array', 'devin-root-array', 'devin-root-string', 'kiro-dup-servers', 'cline-existing-url',
  'cline-existing-string', 'cline-existing-command-array', 'warp-latin1',
  'amp-two-files', 'opencode-v1-servers', 'opencode-v1-server-named-servers', 'opencode-no-mcp', 'opencode-v2-two-files', 'opencode-v2-existing-remote',
  'y05b-merge-at-kid-level', 'y05c-extensions-alias', 'y07c-doc-end', 'y07d-directive', 'y07e-two-docs', 'y08-quoted-top-double', 'y08b-quoted-top-single',
  'y09d-tabs', 'y09e-all-indented', 'y11c-existing-flow', 'y11d-existing-http', 'y11f-existing-duplicate', 'y12d-bom', 'y13-extensions-list',
  'y13b-extensions-list-indented', 'y13c-extensions-scalar', 'y15b-complex-key', 'y15c-unicode-top-key', 'y15d-top-list', 'y15e-json-root', 'y17-two-extensions',
  't04-dotted-root', 't07-plain-table', 't07b-stray-subtable', 't08-ours-no-command-http', 't09-two-ours', 't10c-bom', 't22-latin1',
  't19-unicode-hash', 't25-invalid-toml-open-string', 't26-invalid-toml-junk', 'y28-latin1',
  'devin-hooks-not-object', 'devin-event-not-list', 'droid-settings-has-stop', 'droid-settings-with-comments',
  'u11-next-on-close-line', 'u26-yaml-ours-http', 'u33-toml-ours-multiline-args', 'u34-toml-root-inline-ours', 'u35-toml-two-ours', 'u44-zed-other-command', 'u45-yaml-other-command', 'u46-toml-other-command',
  'n1f-tab-before-the-indent', 'n1g-leading-row-deeper', 'n3a-percent-value', 'n3b-at-value', 'n3c-backtick-value', 'n3d-bad-escape', 'n3e-unknown-alias',
  'n3f-comment-inside-plain-text', 'n3g-comment-after-first-row', 'n3u-indicator-in-a-flow-list', 'n3v-question-mark-in-a-flow-list', 'y31-bom-one-key', 'n3i-duplicate-key', 'n3j-duplicate-table', 'n3k-leading-zero',
  'n3l-time-without-seconds', 'n3m-inline-table-trailing-comma', 'n3n-escape-e', 'n3o-control-byte', 'n3p-control-byte-in-comment', 'n3q-inline-table-over-two-rows',
  'n3r-day-outside-the-month', 'n3s-dotted-key-then-table', 'n3t-root-list-then-table', 'h2d-root-list-with-a-string',
  'od08-existing-url', 'od09-comments', 'oc06-existing-other-command', 'oc07-root-array', 'oc08-trailing-comma', 'oh06-hooks-null', 'oh07-event-not-list',
  'ot04-existing-url', 'ot05-duplicate-key', 'ot07-leading-zero', 'ok05-hooks-list', 'og06-existing-url', 'og08-hook-not-list', 'oa04-existing-url',
  'ob04-existing-other', 'or03-existing-other-command', 'or04-day-outside-the-month', 'or06-inline-table-trailing-comma', 'om04-stamp-two', 'om07-existing-url', 'os06-comments', 'os07-hooks-null',
  'n4a-root-inline-table', 'n4b-root-empty-inline-table', 'n4c-root-number', 'n4d-root-string', 'n4e-lone-surrogate', 'n4f-year-zero', 'n4g-bare-cr-after-quotes',
  'n4h-long-key', 'n4i-control-byte', 'n4j-two-anchors', 'n4k-empty-verbatim-tag', 'n4l-colon-in-a-flow-word',
  'ot10-root-inline-table', 'ot11-root-empty-inline-table', 'ot12-root-number', 'ot13-root-string', 'ot14-root-list', 'ot15-root-inline-ours', 'ot17-list-of-tables',
  'or08-root-inline-table', 'or09-root-empty-inline-table', 'or10-root-number',
]);

const INSIDE: Record<string, number> = { 'z20c-existing-with-comments-inside': 2, 'y11g-existing-with-comments': 1, 't08e-ours-with-comments': 4, 't08c-ours-name-with-quoted-comment': 1, d8: 1, 'u14-comment-between-key-and-value': 1, 'u21-yaml-ours-user-block-scalar': 1 };
const BARE = new Set(['[]', '{"o":[]}']);

const real = (change: Change): boolean => !!change.run || change.after !== change.before;
const alone = (changes: Change[]): string[] => changes.filter((change) => change.what.includes('was left alone')).map((change) => change.what);
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const bytes = (file: string): Buffer | null => (fs.existsSync(file) ? fs.readFileSync(file) : null);
const kindOf = (c: Case): Kind => (c.older ? 'older' : c.rel.endsWith('.yaml') ? 'yaml' : c.rel.endsWith('.toml') ? 'toml' : c.rel === HOOKS || c.rel.endsWith('hooks.json') ? 'hooks' : c.strict ? 'strict' : 'noted');

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (!isBag(value)) return value;
  return Object.keys(value).sort().map((key) => [key, sorted(value[key])]);
}

function swapped(text: string): boolean {
  return /^(["']?)(extensions|mcp_servers)\1[ \t]*[:=][ \t]*(null|~|\{[ \t]*\}|\[\s*\])/m.test(text) || /"[\w.]+"\s*:\s*null/.test(text) || text.trim() === '' || text.trim() === BOM;
}

function fewer(id: string, was: string[], now: string[]): boolean {
  let at = 0;
  for (const note of was) if (note === now[at]) at += 1;
  return at === now.length && now.length === was.length - (INSIDE[id] ?? 0);
}

function grown(first: string, after: string): boolean {
  let at = 0;
  for (let i = 0; i < after.length && at < first.length; i += 1) if (after[i] === first[at]) at += 1;
  return at === first.length;
}

function area(t: TestContext): (c: Case) => Stage {
  const root = fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-odd-'));
  t.after(() => {
    for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) fs.chmodSync(join(entry.parentPath, entry.name), entry.isDirectory() ? 0o700 : 0o600);
    fs.rmSync(root, { recursive: true, force: true });
  });
  let serial = 0;
  return (c) => {
    serial += 1;
    const base = join(root, String(serial));
    const home = join(base, c.homeName ?? 'home');
    const state = { state: join(base, 'ctx') };
    const p: Paths = { home, app: join(base, 'ctx', 'app', NAME), node: c.node ?? '', platform: 'darwin', ...state };
    const put = (rel: string, data: string | Buffer): string => {
      const file = join(home, rel);
      fs.mkdirSync(dirname(file), { recursive: true });
      fs.writeFileSync(file, data);
      return file;
    };
    for (const [rel, data] of Object.entries(c.extra ?? {})) put(rel, data);
    const first = Buffer.isBuffer(c.data) ? c.data : Buffer.from(c.data, 'utf8');
    return { p, file: put(c.rel, first), first };
  };
}

function on(agent: Agent, p: Paths): Change[] {
  const changes = plan(agent, p);
  apply(changes.filter(real));
  return changes;
}

function off(agent: Agent, p: Paths): Change[] {
  const changes = unplan(agent, p);
  const edits = changes.filter(real);
  const copies = edits.flatMap(({ file, run, after }): Change[] => {
    const kept = run || !fs.existsSync(file + BACKUP) ? null : fs.readFileSync(file + BACKUP, 'utf8');
    return kept !== null && kept === after ? [{ file: file + BACKUP, what: '', before: kept, after: null }] : [];
  });
  apply([...edits, ...copies]);
  return changes;
}

function bare(tree: Tree, path: string[], root = true): Tree | null {
  if (!path.length) return ('o' in tree && !tree.o.length) || ('k' in tree && tree.k === 'null') ? null : tree;
  if (!('o' in tree)) return tree;
  const o = tree.o.flatMap(([key, inner]): [string, Tree][] => {
    if (key !== path[0]) return [[key, inner]];
    const next = bare(inner, path.slice(1), false);
    return next ? [[key, next]] : [];
  });
  return o.length || root ? { o } : null;
}

function unhooked(tree: Tree, agent: Agent): { rest: Tree; found: unknown[] } {
  const found: unknown[] = [];
  const ours = (hook: Tree): boolean => {
    const command = 'o' in hook ? hook.o.find(([key]) => key === 'command')?.[1] : undefined;
    return command !== undefined && 's' in command && command.s.includes(` --agent ${agent}`);
  };
  const events = (node: Tree): Tree => {
    if (!('o' in node)) return node;
    const o = node.o.flatMap(([event, groups]): [string, Tree][] => {
      if (!('a' in groups)) return [[event, groups]];
      const a = groups.a.filter((group) => {
        const inner = 'o' in group ? group.o.find(([key]) => key === 'hooks')?.[1] : undefined;
        const hit = inner !== undefined && 'a' in inner && inner.a.some(ours);
        if (hit) found.push(jsonPlain(group));
        return !hit;
      });
      return a.length ? [[event, { a }]] : [];
    });
    return { o };
  };
  if (!('o' in tree)) return { rest: tree, found };
  if (agent === 'droid') return { rest: events(tree), found };
  const o = tree.o.flatMap(([key, inner]): [string, Tree][] => {
    if (key !== 'hooks') return [[key, inner]];
    const next = events(inner);
    return 'o' in next && !next.o.length ? [] : [[key, next]];
  });
  return { rest: { o }, found };
}

function prune(tree: Tree, agent: Agent, found: unknown[], parent = ''): Tree | null {
  const ours = (one: Tree): boolean => 'o' in one && one.o.some(([key, inner]) => key === 'command' && 's' in inner && inner.s.includes(` --agent ${agent}`));
  if ('a' in tree) {
    const a: Tree[] = [];
    for (const item of tree.a) {
      const inner = 'o' in item ? item.o.find(([key]) => key === 'hooks')?.[1] : undefined;
      if (ours(item) || (inner && 'a' in inner && inner.a.some(ours))) found.push(jsonPlain(item));
      if (ours(item)) continue;
      if (inner && 'a' in inner && inner.a.some(ours)) {
        const left = inner.a.filter((hook) => !ours(hook));
        if (left.length && 'o' in item) a.push({ o: item.o.map(([key, value]): [string, Tree] => [key, key === 'hooks' ? { a: left } : value]) });
        continue;
      }
      a.push(item);
    }
    return a.length ? { a } : null;
  }
  if (!('o' in tree)) return tree;
  const o: [string, Tree][] = [];
  for (const [key, inner] of tree.o) {
    if ((key === 'mcpServers' || key === 'mcp_servers') && 'k' in inner && inner.k === 'null') continue;
    if (key === NAME && (!parent || parent === 'mcpServers' || parent === 'mcp_servers')) {
      found.push(jsonPlain(inner));
      continue;
    }
    if (!parent && (key === 'version' || key === 'schema_version') && 'n' in inner && inner.n === '1') continue;
    const next = prune(inner, agent, found, key);
    if (next) o.push([key, next]);
  }
  return parent && !o.length ? null : { o };
}

function remarks(text: string): string[] {
  const out: string[] = [];
  for (const row of text.split('\n')) {
    let quote = '';
    for (let at = 0; at < row.length; at += 1) {
      if (quote) {
        if (row[at] === '\\' && quote === '"') at += 1;
        else if (row[at] === quote) quote = '';
      } else if (row[at] === '"' || row[at] === "'") quote = row[at];
      else if (row[at] === '#') {
        out.push(row.slice(at).trim());
        break;
      }
    }
  }
  return out;
}

function older(c: Case, text: string, marks: string[]): View {
  if (c.rel.endsWith('.toml')) {
    const doc = tomlValue(text) as Bag;
    const all = isBag(doc.mcp_servers) ? doc.mcp_servers : undefined;
    const entries = all && NAME in all ? [all[NAME]] : [];
    const kept = all ? Object.fromEntries(Object.entries(all).filter(([key]) => key !== NAME)) : undefined;
    const rest = Object.fromEntries(Object.entries(doc).flatMap(([key, value]) => (key !== 'mcp_servers' ? [[key, value]] : entries.length && kept && !Object.keys(kept).length ? [] : [[key, kept]])));
    return { rest: JSON.stringify(sorted(rest)), entries, notes: marks };
  }
  const found: unknown[] = [];
  const { tree } = jsonTree(text.trim() === '' || text.trim() === BOM ? '{}' : text, false);
  return { rest: JSON.stringify(prune(tree, c.agent, found)), entries: found, notes: [] };
}

function current(entry: unknown, p: Paths): boolean {
  const all = JSON.stringify(entry);
  return all.includes(JSON.stringify(dirname(p.app)).slice(1, -1)) && !all.includes('/old/');
}

function view(kind: Kind, c: Case, text: string): View {
  const marks = text.split('\n').map((row) => row.trim()).filter((row) => row.startsWith('#'));
  if (kind === 'older') return older(c, text, marks);
  if (kind === 'yaml') {
    const doc = yamlValue(text) ?? {};
    const all = isBag(doc) ? doc.extensions : undefined;
    const entries = isBag(all) && NAME in all ? [all[NAME]] : [];
    const kept = isBag(all) ? Object.fromEntries(Object.entries(all).filter(([key]) => key !== NAME)) : all;
    const rest = isBag(doc) ? Object.fromEntries(Object.entries(doc).flatMap(([key, value]) => (key !== 'extensions' ? [[key, value]] : kept === null || kept === undefined || (isBag(kept) && !Object.keys(kept).length) ? [] : [[key, kept]]))) : doc;
    return { rest: JSON.stringify(sorted(rest)), entries, notes: marks };
  }
  if (kind === 'toml') {
    const doc = tomlValue(text) as Bag;
    const all = doc.mcp_servers;
    const entries = Array.isArray(all) ? all.filter((item) => isBag(item) && item.name === NAME) : [];
    const kept = Array.isArray(all) ? all.filter((item) => !(isBag(item) && item.name === NAME)) : all;
    const rest = Object.fromEntries(Object.entries(doc).flatMap(([key, value]) => (key !== 'mcp_servers' ? [[key, value]] : Array.isArray(kept) && !kept.length ? [] : [[key, kept]])));
    return { rest: JSON.stringify(sorted(rest)), entries, notes: remarks(text) };
  }
  const { tree, notes } = jsonTree(text.trim() === '' || text.trim() === BOM ? '{}' : text, kind !== 'strict');
  if (kind === 'hooks') {
    const cut = unhooked(tree, c.agent);
    return { rest: JSON.stringify(cut.rest), entries: cut.found, notes };
  }
  const path = [...(c.path ?? ['mcpServers']), NAME];
  const cut = jsonCut(tree, path);
  return { rest: JSON.stringify(bare(cut.rest, path.slice(0, -1))), entries: cut.found.map(jsonPlain), notes };
}

function local(entry: unknown, agent: Agent): boolean {
  if (!isBag(entry)) return false;
  const args = agent === 'opencode' ? (Array.isArray(entry.command) ? entry.command.slice(1) : []) : entry.args;
  return Array.isArray(args) && args.some((item, at) => item === 'mcp' && args[at + 1] === '--agent');
}

function wanted(entry: unknown, agent: Agent, p: Paths): boolean {
  const tail = ['mcp', '--agent', agent];
  const [command, args] = p.node ? [p.node, [p.app, ...tail]] : [p.app, tail];
  if (!isBag(entry)) return false;
  if (agent === 'opencode') return same(entry.command, [command, ...args]);
  return (agent === 'goose' ? entry.cmd : entry.command) === command && same(entry.args, args);
}

function cycle(stage: (c: Case) => Stage, c: Case): Out {
  const kind = kindOf(c);
  const { p, file, first } = stage(c);
  const text = first.toString('utf8');
  const out: Out = { p, file, first, left: [], mid: null, last: null, copied: false, problems: [] };
  const fail = (what: string): void => void out.problems.push(`${c.id} ${what}`);
  let was: View | null = null;
  try {
    was = view(kind, c, text);
  } catch {
    was = null;
  }
  try {
    out.left = alone(on(c.agent, p)).filter((line) => line.startsWith(file));
  } catch (error) {
    fail(`install threw ${(error as Error).message.slice(0, 90)}`);
  }
  out.mid = bytes(file);
  out.copied = fs.existsSync(file + BACKUP);
  const untouched = out.mid !== null && out.mid.equals(first);
  if (out.left.length) {
    if (!untouched) fail('was changed though the plan left the file alone');
    if (out.copied) fail('got a backup though the plan left the file alone');
    if (out.left.length > 1 || !/ and was left alone\. To connect by hand, /.test(out.left[0])) fail('has no single plain line');
    out.last = out.mid;
    return out;
  }
  if (untouched || out.mid === null) {
    fail('was neither changed nor left alone with a line');
    return out;
  }
  const after = out.mid.toString('utf8');
  let now: View | null = null;
  try {
    now = view(kind, c, after);
  } catch (error) {
    fail(`does not parse after the install, ${(error as Error).message}`);
  }
  if (was === null) fail('did not parse before the install and was still edited');
  const mine = was !== null && was.entries.some((entry) => kind === 'hooks' || kind === 'older' || local(entry, c.agent));
  if (now !== null && was !== null) {
    if (now.rest !== was.rest) fail(`has other values after the install, ${was.rest.slice(0, 120)} became ${now.rest.slice(0, 120)}`);
    if (!same(now.notes, was.notes)) fail('has other comments after the install');
    const count = kind === 'hooks' ? 3 : c.count ?? 1;
    const fine = now.entries.length === count && now.entries.every((entry) => kind === 'hooks' || (kind === 'older' ? current(entry, p) : wanted(entry, c.agent, p)));
    if (!fine) fail(`has the entries ${JSON.stringify(now.entries).slice(0, 200)}`);
    if (!mine && !swapped(text) && !grown(text, after)) fail('lost bytes in the install');
    if (!mine && !out.copied) fail('got no backup');
  }
  try {
    if (plan(c.agent, p).some((change) => real(change) && change.file === file)) fail('is planned again by a second install');
    off(c.agent, p);
  } catch (error) {
    fail(`second plan or uninstall threw ${(error as Error).message.slice(0, 90)}`);
  }
  out.last = bytes(file);
  if (!mine) {
    if (out.last === null || !out.last.equals(first)) fail(`is not back to the first bytes, ${JSON.stringify(out.last?.toString('utf8') ?? null).slice(0, 160)}`);
    if (fs.existsSync(file + BACKUP)) fail('kept a backup after the first bytes came back');
    return out;
  }
  try {
    const end = out.last === null ? null : view(kind, c, out.last.toString('utf8'));
    const whole = was !== null && BARE.has(was.rest) && was.notes.length === (INSIDE[c.id] ?? 0);
    if (end === null ? !whole : end.entries.length || end.rest !== was?.rest || !fewer(c.id, was?.notes ?? [], end.notes)) fail('lost more than the entry in the uninstall');
  } catch (error) {
    fail(`does not parse after the uninstall, ${(error as Error).message}`);
  }
  return out;
}

function table(t: TestContext, rows: Case[]): void {
  const stage = area(t);
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const c of rows) {
    assert.ok(!ids.has(c.id), c.id);
    ids.add(c.id);
    const out = cycle(stage, c);
    problems.push(...out.problems);
    if (out.left.length > 0 !== LEFT.has(c.id)) problems.push(`${c.id} ${out.left.length ? `was left alone, ${out.left[0].slice(out.file.length, out.file.length + 80)}` : 'was edited though the form is refused by design'}`);
  }
  assert.deepEqual(problems, []);
}

function alike(t: TestContext, rows: Case[]): void {
  const stage = area(t);
  const problems: string[] = [];
  for (const c of rows) {
    const kind = kindOf(c);
    const { p, file, first } = stage(c);
    const was = view(kind, c, first.toString('utf8'));
    const mine = was.entries.some((entry) => local(entry, c.agent));
    let lines: string[] = [];
    try {
      lines = alone(off(c.agent, p));
    } catch (error) {
      problems.push(`${c.id} uninstall threw ${(error as Error).message.slice(0, 90)}`);
    }
    const last = bytes(file);
    if (lines.length > 0 !== LEFT.has(c.id)) problems.push(`${c.id} ${lines.length ? 'was left alone with a line' : 'got no line'}`);
    if (lines.length || !mine) {
      if (last === null || !last.equals(first)) problems.push(`${c.id} was changed though nothing of the installer is in the file`);
      continue;
    }
    if (last === null) {
      if (!BARE.has(was.rest) || was.notes.length) problems.push(`${c.id} was removed though more than the entry is in the file`);
      continue;
    }
    try {
      const end = view(kind, c, last.toString('utf8'));
      if (end.entries.length) problems.push(`${c.id} still has the entry`);
      if (end.rest !== was.rest) problems.push(`${c.id} has other values, ${was.rest.slice(0, 120)} became ${end.rest.slice(0, 120)}`);
      if (!fewer(c.id, was.notes, end.notes)) problems.push(`${c.id} lost a comment, ${JSON.stringify(was.notes)} became ${JSON.stringify(end.notes)}`);
      if (!grown(last.toString('utf8').replace(/^(extensions:) \{\}/m, '$1'), first.toString('utf8'))) problems.push(`${c.id} got bytes that were not in the file`);
    } catch (error) {
      problems.push(`${c.id} does not parse after the uninstall, ${(error as Error).message}`);
    }
  }
  assert.deepEqual(problems, []);
}

const zed = (id: string, data: string | Buffer): Case => ({ id, agent: 'zed', rel: ZED, data, path: ['context_servers'] });
const goose = (id: string, data: string | Buffer): Case => ({ id, agent: 'goose', rel: GOOSE, data });
const vibe = (id: string, data: string | Buffer): Case => ({ id, agent: 'vibe', rel: VIBE, data });
const plainly = (agent: Agent, rel: string, data: string | Buffer): Case => ({ id: agent, agent, rel, data, strict: true });
const devin = (id: string, data: string): Case => ({ id, agent: 'devin', rel: HOOKS, data, extra: { '.config/devin/mcp_config.json': '{\n  "mcpServers": {}\n}\n' } });
const droid = (id: string, data: string): Case => ({ id, agent: 'droid', rel: '.factory/hooks.json', data, extra: { '.factory/mcp.json': '{\n  "mcpServers": {}\n}\n' } });
const text = (data: Buffer | null): string => (data === null ? '' : data.toString('utf8'));

function handled(t: TestContext, ...rows: Case[]): Out[] {
  const stage = area(t);
  return rows.map((c) => {
    const out = cycle(stage, c);
    assert.deepEqual(out.left, [], c.id);
    assert.deepEqual(out.problems, [], c.id);
    return out;
  });
}

function refused(t: TestContext, why: RegExp, ...rows: Case[]): Out[] {
  const stage = area(t);
  return rows.map((c) => {
    const out = cycle(stage, c);
    assert.deepEqual(out.problems, [], c.id);
    assert.equal(out.left.length, 1, c.id);
    assert.match(out.left[0], why, c.id);
    assert.deepEqual(alone(unplan(c.agent, out.p)).filter((line) => !/To disconnect by hand, /.test(line)), [], c.id);
    assert.ok(bytes(out.file)?.equals(out.first), c.id);
    return out;
  });
}

describe('unusual first files through install and uninstall', () => {
  test('strict JSON files of seven agents stay whole in every row', (t) => table(t, plainRows()));
  test('JSON files with comments of Zed, Amp and OpenCode stay whole in every row', (t) => table(t, [...zedRows(), ...ampRows()]));
  test('hook files of Devin and Droid stay whole in every row', (t) => table(t, hookRows()));
  test('the YAML file of goose stays whole in every row', (t) => table(t, gooseRows()));
  test('the TOML file of Mistral Vibe stays whole in every row', (t) => table(t, vibeRows()));
  test('the files of the eight older agents stay whole in every row', (t) => {
    assert.ok(olderRows().length >= 80);
    table(t, olderRows());
  });
  test('an uninstall alone takes no more than the entry in every row of more than 120 first files', (t) => {
    assert.ok([plainRows(), [...zedRows(), ...ampRows()], hookRows(), gooseRows(), vibeRows()].every((rows) => rows.length >= 20));
    assert.ok(plainRows().length + zedRows().length + ampRows().length + hookRows().length + gooseRows().length + vibeRows().length + offRows().length >= 120);
    alike(t, offRows());
  });
});

describe('findings of the second review', () => {
  test('D1 a list row in brackets is no table header in a Vibe file', (t) => {
    const [out] = handled(t, vibe('d1', 'groups = [\n  ["a", "b"],\n  ["c"]\n]\nmcp_servers = []\n'));
    assert.deepEqual((tomlValue(text(out.mid)) as Bag).groups, [['a', 'b'], ['c']]);
    const stage = area(t);
    const nested = stage(vibe('d1b', 'x = 1\n\n[[mcp_servers]]\nname = "agent-ctx"\ncommand = "/x/agent-ctx"\nargs = [\n  "mcp",\n  ["nested"]\n]\nenabled = true\n\n[other]\nz = 1\n'));
    off('vibe', nested.p);
    assert.doesNotThrow(() => tomlValue(text(bytes(nested.file))));
    assert.ok(bytes(nested.file)?.equals(nested.first));
  });

  test('D2 a quoted text over several rows is no place for the goose block', (t) => {
    const [out] = handled(t, goose('d2', 'note: "a\nextensions:\nb: c"\nother: 1\n'));
    assert.equal((yamlValue(text(out.mid)) as Bag).note, 'a extensions: b: c');
  });

  test('D3 a file with a byte outside UTF-8 is left alone for old and new agents', (t) => {
    const odd = (lead: string, tail: string): Buffer => Buffer.concat([Buffer.from(lead), E9, Buffer.from(tail)]);
    const json = odd('{\n  "mcpServers": { "a": { "command": "/home/Ren', '/bin/x" } }\n}\n');
    refused(t, /holds bytes outside UTF-8 and was left alone/,
      plainly('warp', '.warp/.mcp.json', json),
      zed('zed', odd('{\n  "name": "Jos', '",\n  "a": 1\n}\n')),
      goose('goose', odd('GOOSE_MODEL: caf', '\n')),
      vibe('vibe', odd('# caf', '\nx = 1\n')),
      plainly('cursor', '.cursor/mcp.json', json),
      plainly('gemini', '.gemini/settings.json', json),
      plainly('codex', '.codex/config.toml', odd('# caf', '\nx = 1\n')),
      plainly('grok', '.grok/config.toml', odd('# caf', '\nx = 1\n')),
      plainly('claude-desktop', 'Library/Application Support/Claude/claude_desktop_config.json', json),
    );
  });

  test('D4 a block text at the end of an extension keeps every row', (t) => {
    const outs = handled(t,
      goose('d4a', 'extensions:\n  a:\n    type: stdio\n    description: |\n      Steps\n\n      # Notes\n'),
      goose('d4b', 'extensions:\n  a:\n    type: stdio\n    cmd: bash\n    args:\n    - -c\n    - |\n      echo one\n      # done\nGOOSE_MODEL: x\n'),
      goose('d4c', 'extensions:\n  a:\n    type: stdio\n    description: |+\n      text\n\n\nGOOSE_MODEL: x\n'),
    );
    const at = (out: Out): Bag => ((yamlValue(text(out.mid)) as Bag).extensions as Bag).a as Bag;
    assert.equal(at(outs[0]).description, 'Steps\n\n# Notes\n');
    assert.deepEqual(at(outs[1]).args, ['-c', 'echo one\n# done\n']);
    assert.equal(at(outs[2]).description, 'text\n\n\n');
  });

  test('D4 a value outside the entry that would change stops the edit', (t) => {
    refused(t, /config\.yaml has an unexpected layout and was left alone/, goose('open', 'prompt: |\n  text'));
  });

  test('D5 the hook files of Devin and Droid keep every other byte', (t) => {
    const outs = handled(t,
      devin('d5a', '{\n  "ratio": 1.0,\n  "limit": 1e3,\n  "name": "caf\\u00e9 \\/ x",\n  "zero": -0\n}\n'),
      devin('d5b', '{\n  "model": "a",\n  "model": "b"\n}\n'),
      devin('d5c', '{\n  "model": "swe-1",\n\n  "editor"   :   "vim",\n  "empty": {  },\n  "list": [ ]\n}\n'),
      devin('d5d', '{\n  "id": 12345678901234567890,\n  "ports": {\n    "8080": "web",\n    "22": "ssh"\n  }\n}\n'),
      droid('d5e', '{\n  "PreToolUse": [{ "matcher": "Execute", "hooks": [{ "type": "command", "command": "~/.factory/check.sh", "timeout": 5 }] }],\n  "Stop": [{ "hooks": [{ "type": "command", "command": "say done" }] }]\n}\n'),
    );
    for (const out of outs) assert.ok(grown(text(out.first), text(out.mid)));
    assert.ok(text(outs[0].mid).includes('"ratio": 1.0,\n  "limit": 1e3,\n  "name": "caf\\u00e9 \\/ x",\n  "zero": -0'));
  });

  test('D6 a backup and an uninstall rest on the parsed entry and never on the raw text', (t) => {
    const stage = area(t);
    const marked = stage(zed('d6a', '{\n  "ui_font_size": 16,\n  "tasks": { "agent-ctx": "status" }\n}\n'));
    on('zed', marked.p);
    assert.ok(bytes(marked.file + BACKUP)?.equals(marked.first));
    for (const first of ['// Zed settings\n{\n  "context_servers": {\n    // "agent-ctx": { "command": "old" }\n  }\n}\n', '{\n  "ui_font_size": 16,\n  "context_servers": {\n    // "agent-ctx": { "command": "old" }\n  }\n}\n']) {
      const noted = stage(zed('d6b', first));
      on('zed', noted.p);
      assert.ok(bytes(noted.file + BACKUP)?.equals(noted.first));
      fs.rmSync(noted.file + BACKUP);
      off('zed', noted.p);
      assert.equal(text(bytes(noted.file)), first);
    }
    const stale = stage(zed('d6c', '{\n  "a": 1\n}\n'));
    on('zed', stale.p);
    fs.writeFileSync(stale.file, text(bytes(stale.file)).replace('"a": 1', '"a": 2'));
    off('zed', stale.p);
    assert.equal(text(bytes(stale.file)), '{\n  "a": 2\n}\n');
    const second = '{\n    "a":   2,\n    // new note\n    "context_servers": {\n        // mine\n    }\n}\n';
    fs.writeFileSync(stale.file, second);
    on('zed', stale.p);
    off('zed', stale.p);
    assert.equal(text(bytes(stale.file)), second);
    const noted = '{\n  "context_servers": {\n    // mine\n    "agent-ctx": 1\n  }\n}\n';
    assert.equal(pull(noted, ['context_servers', 'agent-ctx'], () => false), noted.replace('    "agent-ctx": 1\n', ''));
    const last = stage(goose('d6d', 'GOOSE_MODEL: x\nextensions: # my extensions\n  # none but this\n  agent-ctx:\n    type: stdio\n    cmd: "/x/agent-ctx"\n    args: ["mcp", "--agent", "goose"]\n\n# end\n'));
    off('goose', last.p);
    assert.equal(text(bytes(last.file)), 'GOOSE_MODEL: x\nextensions: {} # my extensions\n  # none but this\n\n# end\n');
  });

  test('D7 a connection named agent-ctx to another place is left alone with one plain line', (t) => {
    refused(t, /has a connection named agent-ctx to another place and was left alone/,
      zed('zed', '{\n  "context_servers": {\n    "agent-ctx": { "url": "https://ctx.example/mcp", "headers": { "X": "y" } },\n    "o": {}\n  }\n}\n'),
      { id: 'opencode', agent: 'opencode', rel: '.config/opencode/opencode.json', path: ['mcp', 'servers'], data: '{\n  "mcp": {\n    "servers": {\n      "agent-ctx": { "type": "remote", "url": "https://ctx.example/mcp", "headers": { "X": "y" } },\n      "b": { "type": "remote", "url": "https://b.example" }\n    }\n  }\n}\n' },
      vibe('vibe', 'x = 1\n\n[[mcp_servers]]\nname = "agent-ctx"\ntransport = "http"\nurl = "https://ctx.example/mcp"\n\n[mcp_servers.headers]\nAuthorization = "Bearer abc"\n\n[last]\nz = 1\n'),
      goose('goose', 'extensions:\n  agent-ctx:\n    type: streamable_http\n    uri: https://ctx.example/mcp\n    headers:\n      X: y\n  b:\n    type: builtin\n'),
      plainly('cline', '.cline/data/settings/cline_mcp_settings.json', '{\n  "mcpServers": {\n    "agent-ctx": { "url": "https://ctx.example/mcp", "headers": { "Authorization": "Bearer abc" }, "disabled": false },\n    "o": { "command": "x" }\n  }\n}\n'),
    );
  });

  test('D8 a quoted word in a comment makes no second Vibe table', (t) => {
    const stage = area(t);
    const out = cycle(stage, vibe('d8', '[[mcp_servers]]\nname = "agent-ctx" # the "memory" one\ntransport = "stdio"\ncommand = "/old/agent-ctx"\nargs = ["mcp", "--agent", "vibe"]\n'));
    assert.deepEqual([out.left, out.problems], [[], []]);
    assert.equal(((tomlValue(text(out.mid)) as Bag).mcp_servers as unknown[]).length, 1);
    assert.ok(text(out.mid).includes('# the "memory" one'));
  });

  test('D9 a comment before the comma stays and a file that cannot be written safely is left alone', (t) => {
    const stage = area(t);
    const E = '{ "command": "/x/agent-ctx", "args": ["mcp", "--agent", "zed"], "env": {} }';
    const noted = stage(zed('d9a', `{\n  "context_servers": { "agent-ctx": ${E} /* keep me */, "b": {} }\n}\n`));
    off('zed', noted.p);
    assert.equal(text(bytes(noted.file)), '{\n  "context_servers": { /* keep me */ "b": {} }\n}\n');
    const deep = stage(devin('d9b', `{"a":${'['.repeat(20000)}${']'.repeat(20000)}}`));
    assert.match(alone(on('devin', deep.p)).join(), /config\.json is nested too deep and was left alone/);
    assert.ok(bytes(deep.file)?.equals(deep.first));
    const old = stage(plainly('cursor', '.cursor/hooks.json', `{"a":${'['.repeat(20000)}${']'.repeat(20000)}}`));
    assert.match(alone(on('cursor', old.p)).join(), /hooks\.json is nested too deep and was left alone/);
    const locked = stage(zed('d9c', '{\n  "a": 1\n}\n'));
    fs.chmodSync(locked.file, 0o444);
    assert.match(alone(on('zed', locked.p)).join(), /settings\.json is read only for this account and was left alone/);
    assert.ok(bytes(locked.file)?.equals(locked.first));
    assert.equal(fs.statSync(locked.file).mode & 0o777, 0o444);
    const twin = stage(zed('d9d', '{\n  "a": 1\n}\n'));
    fs.linkSync(twin.file, join(twin.p.home, 'twin.json'));
    assert.match(alone(on('zed', twin.p)).join(), /settings\.json has a second name on this disk and was left alone/);
    assert.equal(fs.statSync(twin.file).ino, fs.statSync(join(twin.p.home, 'twin.json')).ino);
    assert.ok(bytes(twin.file)?.equals(twin.first));
    const rows = Array.from({ length: 60000 }, (_v, at) => `  "key_${at}": { "list": [1, 2, 3], "text": "value // ${at} /* x */" }, // row ${at}`);
    const big = stage(zed('d9e', `{\n${rows.join('\n')}\n  "last": true\n}\n`));
    const start = Date.now();
    assert.match(alone(on('zed', big.p)).join(), /settings\.json is larger than 4 MB and was left alone/);
    assert.ok(Date.now() - start < 5000);
    assert.ok(bytes(big.file)?.equals(big.first));
  });

  test('D10 a damaged Vibe file gets no table', (t) => {
    refused(t, /config\.toml is not TOML and was left alone/,
      vibe('d10a', 'active_model = "devstral-2\nvim_keybindings = false\n\n[tools.bash\npermission = "ask"\n'),
      vibe('d10b', 'x = 1\nprompt = """\nnever closed\n'),
      vibe('d10c', 'this is not toml\n'),
      vibe('d10d', 'note = "open\nclosed"\n'),
    );
  });
});

describe('file forms a fresh program may write', () => {
  test('an empty or blank JSON file takes the entry and comes back', (t) => {
    const outs = handled(t,
      plainly('copilot', '.copilot/mcp-config.json', ''),
      plainly('copilot', '.copilot/mcp-config.json', ' \n'),
      zed('zed', ''),
      zed('zed blank', '\n\n'),
      { id: 'amp', agent: 'amp', rel: '.config/amp/settings.json', path: ['amp.mcpServers'], data: '' },
      plainly('devin', '.config/devin/mcp_config.json', ''),
      devin('devin hooks', ''),
    );
    assert.doesNotThrow(() => JSON.parse(text(outs[0].mid)));
  });

  test('a Zed file with context_servers set to null takes the entry', (t) => {
    const [out] = handled(t, zed('null', '{\n  "context_servers": null\n}\n'));
    assert.ok(text(out.mid).startsWith('{\n  "context_servers": {\n    "agent-ctx": {'));
  });

  test('a Vibe file with an empty list at the root takes the entry in every spelling', (t) => {
    const outs = handled(t, vibe('a', 'tool_paths = []\nmcp_servers = []\n\n[t]\nx = 1\n'), vibe('b', 'mcp_servers = [\n]\n'), vibe('c', '"mcp_servers" = []\n'), vibe('d', 'mcp_servers=[]\n'), vibe('e', "'mcp_servers' = [ ] # none\n\n[t]\nx = 1\n"));
    for (const out of outs) assert.ok(text(out.mid).includes('name = "agent-ctx"'));
  });

  test('a goose file with an empty extensions value or a document start mark takes the block', (t) => {
    const outs = handled(t,
      goose('flow', 'GOOSE_PROVIDER: anthropic\nextensions: {}\n'),
      goose('null', 'GOOSE_PROVIDER: anthropic\nextensions: null\n'),
      goose('tilde', 'GOOSE_PROVIDER: anthropic\nextensions: ~\nGOOSE_MODEL: x\n'),
      goose('start', '---\nGOOSE_PROVIDER: anthropic\nextensions:\n  a:\n    type: builtin\n'),
      goose('start with a note', '--- # goose\nextensions:\n  a:\n    type: builtin\n'),
    );
    assert.ok(text(outs[3].mid).startsWith('---\nGOOSE_PROVIDER: anthropic\n'));
  });

  test('a byte order mark stays at the start of a JSON file and of a YAML file', (t) => {
    const outs = handled(t,
      plainly('copilot', '.copilot/mcp-config.json', `${BOM}{\n  "mcpServers": {}\n}\n`),
      zed('zed', `${BOM}{\n  "a": 1\n}\n`),
      droid('droid', `${BOM}{\n  "Stop": []\n}\n`),
      goose('goose', `${BOM}extensions:\n  a:\n    type: builtin\n`),
      goose('goose with a note first', `${BOM}# goose\nGOOSE_MODEL: x\n`),
    );
    for (const out of outs) assert.deepEqual([...(out.mid ?? Buffer.alloc(0)).subarray(0, 3)], [0xef, 0xbb, 0xbf]);
    refused(t, /config\.yaml has a byte order mark before the first setting and was left alone/, goose('two keys', `${BOM}GOOSE_MODEL: x\nextensions:\n  a:\n    type: builtin\n`), goose('one key', `${BOM}GOOSE_MODEL: x\n`));
  });

  test('a Vibe table of the installer with one item per row is read as the same entry', (t) => {
    const stage = area(t);
    const saved = (app: string): string => `active_model = "x"\n\n[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "${app}"\nargs = [\n    "mcp",\n    "--agent",\n    "vibe",\n]\n\n[tools.bash]\npermission = "ask"\n`;
    const made = stage(vibe('saved', ''));
    fs.writeFileSync(made.file, saved(made.p.app));
    assert.deepEqual(plan('vibe', made.p).filter(real).filter((change) => change.file === made.file), []);
    off('vibe', made.p);
    assert.equal(text(bytes(made.file)), 'active_model = "x"\n\n[tools.bash]\npermission = "ask"\n');
    const moved = cycle(stage, vibe('moved', saved('/old/agent-ctx')));
    assert.deepEqual([moved.left, moved.problems], [[], []]);
    assert.ok(text(moved.mid).includes('args = [\n    "mcp",\n    "--agent",\n    "vibe",\n]\n'));
  });

  test('a goose block of the installer with comments takes the new command and keeps each comment', (t) => {
    const [out] = handled(t, goose('y11g-existing-with-comments', 'extensions:\n  agent-ctx: # mine\n    type: stdio\n    # the program\n    cmd: /old/agent-ctx # here\n    args:\n      - mcp # one\n      - --agent\n      - goose\n\n    enabled: false\n  b:\n    type: builtin\n'));
    assert.equal(text(out.mid), text(out.first).replace('/old/agent-ctx', JSON.stringify(out.p.app)));
  });

  test('a hook file of Devin or Droid with a comment or a trailing comma takes the hooks', (t) => {
    const outs = handled(t, devin('note', '{\n  // my model\n  "model": "swe-1"\n}\n'), devin('comma', '{\n  "model": "swe-1",\n}\n'), droid('note', '{\n  // mine\n  "Stop": []\n}\n'), droid('comma', '{\n  "PreToolUse": [],\n}\n'));
    assert.ok(text(outs[0].mid).includes('// my model'));
  });
});

interface Rule { agent: Agent; rel: string; first: string; edit: [string, string]; extra?: Record<string, string> }

const MCP = { '.config/devin/mcp_config.json': '{\n  "mcpServers": {}\n}\n' };
const RULES: Rule[] = [
  { agent: 'zed', rel: ZED, first: '// Zed settings\n{\n  "ui_font_size": 16,\n  "theme": "One Dark", // mine\n}\n', edit: ['"ui_font_size": 16', '"ui_font_size": 18'] },
  { agent: 'copilot', rel: '.copilot/mcp-config.json', first: '{\n  "trusted": true\n}\n', edit: ['"trusted": true', '"trusted": false'] },
  { agent: 'kiro', rel: '.kiro/settings/mcp.json', first: '{\n  "mcpServers": {\n    "aws": { "command": "uvx", "args": ["x"] }\n  }\n}\n', edit: ['"args": ["x"]', '"args": ["y"]'] },
  { agent: 'amp', rel: '.config/amp/settings.json', first: '{\n  "amp.notifications.enabled": true,\n}\n', edit: ['true', 'false'] },
  { agent: 'opencode', rel: '.config/opencode/opencode.json', first: '{\n  "theme": "opencode",\n  "mcp": { "servers": {} }\n}\n', edit: ['"opencode"', '"dark"'] },
  { agent: 'goose', rel: GOOSE, first: 'GOOSE_PROVIDER: anthropic\nGOOSE_MODEL: a\n', edit: ['GOOSE_MODEL: a', 'GOOSE_MODEL: b'] },
  { agent: 'goose', rel: GOOSE, first: 'GOOSE_MODEL: a\nextensions:\n  developer:\n    type: builtin\n    enabled: true\n', edit: ['enabled: true', 'enabled: false'] },
  { agent: 'vibe', rel: VIBE, first: 'active_model = "a"\n\n[tools.bash]\npermission = "ask"\n', edit: ['"ask"', '"always"'] },
  { agent: 'vibe', rel: VIBE, first: 'active_model = "a"\nmcp_servers = []\n\n[tools.bash]\npermission = "ask"\n', edit: ['"ask"', '"always"'] },
  { agent: 'devin', rel: HOOKS, first: '{\n  "model": "swe-1",\n  "permissions": { "allow": ["Exec(git)"] }\n}\n', edit: ['"swe-1"', '"swe-2"'], extra: MCP },
  { agent: 'droid', rel: '.factory/hooks.json', first: '{\n  "PreToolUse": [{ "matcher": "Execute", "hooks": [{ "type": "command", "command": "check.sh" }] }]\n}\n', edit: ['check.sh', 'check2.sh'], extra: { '.factory/mcp.json': '{\n  "mcpServers": {}\n}\n' } },
  { agent: 'cursor', rel: '.cursor/hooks.json', first: '{\n  "hooks": {\n    "stop": [{ "command": "./audit.sh" }]\n  }\n}\n', edit: ['./audit.sh', './audit2.sh'] },
  { agent: 'muse', rel: '.config/muse/settings.json', first: '{\n  "tools": { "web_fetch": { "enabled": false } }\n}\n', edit: ['false', 'true'] },
  { agent: 'gemini', rel: '.gemini/settings.json', first: '{\n  "theme": "plain"\n}\n', edit: ['"plain"', '"dark"'] },
  { agent: 'claude-desktop', rel: 'Library/Application Support/Claude/claude_desktop_config.json', first: '{\n  "preferences": { "quickEntry": true }\n}\n', edit: ['true', 'false'] },
];

const valueOf = (rel: string, data: string): unknown => JSON.parse(JSON.stringify(rel.endsWith('.yaml') ? yamlValue(data) : rel.endsWith('.toml') ? tomlValue(data) : jsonPlain(jsonTree(data, true).tree)));
const recorded = (p: Paths): boolean => fs.existsSync(join(dirname(dirname(p.app)), 'made.json'));

describe('findings of the third review', () => {
  test('N1 a row of spaces or a tab past the indent of a block text stays in the text', (t) => {
    const outs = handled(t, ...gooseRows().filter((c) => /^n1[a-e]-/.test(c.id)));
    const at = (out: Out): Bag => ((yamlValue(text(out.mid)) as Bag).extensions as Bag).a as Bag;
    assert.deepEqual(outs.map((out) => at(out).description), ['text\n    \n', 'text\n    \n', 'text\n\t\n', 'text\n    ', 'text\n    \n\n']);
  });

  test('N2 a container that the install made is gone after the uninstall when the person changed a value', (t) => {
    const stage = area(t);
    const problems: string[] = [];
    for (const rule of RULES) {
      for (const path of ['changed', 'earlier backup', 'backup deleted']) {
        const s = stage({ id: rule.agent, agent: rule.agent, rel: rule.rel, data: rule.first, extra: rule.extra });
        const swap = (data: string): string => data.replace(rule.edit[0], rule.edit[1]);
        on(rule.agent, s.p);
        if (path === 'backup deleted') fs.rmSync(s.file + BACKUP, { force: true });
        fs.writeFileSync(s.file, swap(text(bytes(s.file))));
        off(rule.agent, s.p);
        if (path === 'earlier backup') {
          fs.writeFileSync(s.file, swap(rule.first));
          on(rule.agent, s.p);
          off(rule.agent, s.p);
        }
        const last = text(bytes(s.file));
        if (last !== swap(rule.first)) problems.push(`${rule.agent} ${path} ${JSON.stringify(last)}`);
        if (path !== 'earlier backup' && recorded(s.p)) problems.push(`${rule.agent} ${path} keeps a record after the uninstall`);
      }
    }
    assert.deepEqual(problems, []);
  });

  test('N2 a container that the person had stays after the uninstall, also with the backup deleted, and a container with a comment stays', (t) => {
    const stage = area(t);
    const rows: [Agent, string, string, [string, string], unknown, Record<string, string>?][] = [
      ['zed', ZED, '{\n  "a": 1,\n  "context_servers": {}\n}\n', ['"a": 1', '"a": 2'], { a: 2, context_servers: {} }],
      ['copilot', '.copilot/mcp-config.json', '{\n  "trusted": true,\n  "mcpServers": {}\n}\n', ['true', 'false'], { trusted: false, mcpServers: {} }],
      ['goose', GOOSE, 'GOOSE_MODEL: a\nextensions: {}\n', ['GOOSE_MODEL: a', 'GOOSE_MODEL: b'], { GOOSE_MODEL: 'b', extensions: {} }],
      ['devin', HOOKS, '{\n  "model": "swe-1",\n  "hooks": {\n    "Stop": []\n  }\n}\n', ['swe-1', 'swe-2'], { model: 'swe-2', hooks: { Stop: [] } }, MCP],
      ['droid', '.factory/hooks.json', '{\n  "Stop": [],\n  "note": "a"\n}\n', ['"a"', '"b"'], { Stop: [], note: 'b' }, { '.factory/mcp.json': '{\n  "mcpServers": {}\n}\n' }],
      ['cursor', '.cursor/hooks.json', '{\n  "x": 1,\n  "hooks": {}\n}\n', ['"x": 1', '"x": 2'], { x: 2, hooks: {} }],
      ['muse', '.config/muse/settings.json', '{\n  "tools": {},\n  "mcp_servers": {}\n}\n', ['"tools": {}', '"tools": { "a": 1 }'], { tools: { a: 1 }, mcp_servers: {} }],
      ['claude-desktop', 'Library/Application Support/Claude/claude_desktop_config.json', '{\n  "x": 1,\n  "mcpServers": {}\n}\n', ['"x": 1', '"x": 2'], { x: 2, mcpServers: {} }],
    ];
    for (const [agent, rel, first, edit, want, extra] of rows) {
      const s = stage({ id: agent, agent, rel, data: first, extra });
      on(agent, s.p);
      assert.ok(recorded(s.p), agent);
      fs.rmSync(s.file + BACKUP);
      fs.writeFileSync(s.file, text(bytes(s.file)).replace(edit[0], edit[1]));
      off(agent, s.p);
      assert.deepEqual(valueOf(rel, text(bytes(s.file))), want, agent);
      assert.equal(recorded(s.p), false, agent);
    }
    const noted = stage(zed('noted', '{\n  "a": 1\n}\n'));
    on('zed', noted.p);
    fs.writeFileSync(noted.file, text(bytes(noted.file)).replace('"context_servers": {', '"context_servers": {\n    // mine').replace('"a": 1', '"a": 2'));
    off('zed', noted.p);
    assert.equal(text(bytes(noted.file)), '{\n  "a": 2,\n  "context_servers": {\n    // mine\n  }\n}\n');
  });

  test('N3 a file that a strict parser rejects is left alone', (t) => {
    const toml = (agent: Agent, rel: string, data: string): Case => ({ id: agent, agent, rel, data, older: true });
    refused(t, /config\.toml is not TOML and was left alone/, ...vibeRows().filter((c) => /^n3[i-t]-/.test(c.id)), toml('codex', '.codex/config.toml', 'x = 1\nx = 2\n'), toml('grok', '.grok/config.toml', 'n = 0123\n'));
    refused(t, /config\.yaml has an unexpected layout and was left alone/, ...gooseRows().filter((c) => /^n3[a-g]-/.test(c.id)));
  });

  test('the uninstall of an inline Vibe entry with a comment before the comma keeps the comment', (t) => {
    const stage = area(t);
    const s = stage(vibe('comma', 'mcp_servers = [\n  { name = "agent-ctx", command = "/old/agent-ctx", args = ["mcp", "--agent", "vibe"] } # ours\n  , { name = "a", command = "x" }\n]\n'));
    assert.deepEqual(alone(off('vibe', s.p)), []);
    assert.deepEqual(valueOf(VIBE, text(bytes(s.file))), { mcp_servers: [{ name: 'a', command: 'x' }] });
    assert.ok(text(bytes(s.file)).includes('# ours'));
  });

  test('an entry named agent-ctx to another place gets one plain line at the uninstall', (t) => {
    const stage = area(t);
    const rows = [...offRows().filter((c) => /^u(26|44|45|46)-/.test(c.id)), plainly('cline', '.cline/data/settings/cline_mcp_settings.json', '{\n  "mcpServers": {\n    "agent-ctx": { "url": "https://ctx.example/mcp" }\n  }\n}\n')];
    for (const c of rows) {
      const s = stage(c);
      const lines = alone(off(c.agent, s.p));
      assert.equal(lines.length, 1, c.id);
      assert.match(lines[0], /has a connection named agent-ctx to another place and was left alone\. To disconnect by hand, /, c.id);
      assert.ok(bytes(s.file)?.equals(s.first), c.id);
    }
  });

  test('a goose value on the next row and a Vibe list of inline tables take the entry', (t) => {
    const outs = handled(t, ...gooseRows().filter((c) => /^h1[a-f]-/.test(c.id)), ...vibeRows().filter((c) => /^h2[a-c]-/.test(c.id)));
    assert.equal((valueOf(GOOSE, text(outs[0].mid)) as Bag).description, 'some text');
    const listed = (out: Out): unknown => ((valueOf(VIBE, text(out.mid)) as Bag).mcp_servers as Bag[]).map((one) => one.name);
    assert.deepEqual(outs.slice(6).map(listed), [['fetch', 'agent-ctx'], ['fetch', 'b', 'agent-ctx'], ['fetch', 'agent-ctx']]);
  });
});

type Form = keyof typeof RELEASE;
const OLDER: Agent[] = ['claude-code', 'cursor', 'codex', 'gemini', 'antigravity', 'grok', 'muse', 'claude-desktop'];
const NODE = '/opt/node/bin/node';
const SEEN: Record<string, number> = {
  '.cursor/mcp.json': 1, '.cursor/hooks.json': 5, '.codex/config.toml': 1, '.codex/hooks.json': 3, '.gemini/settings.json': 4, '.gemini/config/mcp_config.json': 1,
  '.gemini/config/hooks.json': 3, '.grok/config.toml': 1, '.config/muse/settings.json': 1, 'Library/Application Support/Claude/claude_desktop_config.json': 1, '.claude/settings.json': 9,
};

function released(t: TestContext, form: Form, backups: boolean): { root: string; home: string; app: string; pick: (agent: Agent, app?: string) => Paths } {
  const root = fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-031-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  const app = join(root, 'ctx', 'app');
  const fill = (data: string): string => data.replaceAll('{app}', app).replaceAll('{node}', NODE);
  const put = (rel: string, data: string): void => {
    fs.mkdirSync(dirname(join(home, rel)), { recursive: true });
    fs.writeFileSync(join(home, rel), fill(data));
  };
  const release = RELEASE[form] as { files: Record<string, string>; backups: Record<string, string> };
  for (const [rel, data] of Object.entries(release.files)) put(rel, data);
  if (backups) for (const [rel, data] of Object.entries(release.backups)) put(rel + BACKUP, data);
  put('.claude.json', `{"mcpServers":{"agent-ctx":{"type":"stdio","command":"{app}/agent-ctx","args":["mcp","--agent","claude-code"],"env":{}}}}\n`);
  const pick = (agent: Agent, folder = app): Paths => {
    const p = { home, app: join(folder, 'agent-ctx.mjs'), node: NODE, platform: 'darwin' as const, state: dirname(folder) };
    return agent === 'claude-code' ? { ...p, app: join(folder, 'agent-ctx'), node: '' } : p;
  };
  return { root, home, app, pick };
}

describe('an install by version 0.3.1', () => {
  test('a new install over an install of 0.3.1 changes nothing and a moved program ends with one entry per agent', (t) => {
    for (const form of Object.keys(RELEASE) as Form[]) {
      const r = released(t, form, true);
      const mark = (rel: string): string => (rel.endsWith('.toml') ? '# kept by hand\n' : '{\n  "kept": 1.0,\n');
      for (const rel of Object.keys(SEEN)) fs.writeFileSync(join(r.home, rel), text(bytes(join(r.home, rel))).replace(/^\{\n|^/, mark(rel)));
      for (const agent of OLDER) assert.deepEqual(plan(agent, r.pick(agent)).filter((change) => !change.run && real(change)), [], `${form} ${agent}`);
      const moved = join(r.root, 'next', 'app');
      for (const agent of OLDER) on(agent, r.pick(agent, moved));
      for (const [rel, n] of Object.entries(SEEN)) {
        const body = text(bytes(join(r.home, rel)));
        assert.deepEqual([body.split('--agent').length - 1, body.split(moved).length - 1, body.includes(`${r.app}/`), body.startsWith(mark(rel))], [n, n, false, true], `${form} ${rel}`);
      }
      for (const agent of OLDER) assert.deepEqual(plan(agent, r.pick(agent, moved)).filter((change) => !change.run && real(change)), [], `${form} ${agent}`);
    }
  });

  test('an uninstall by the new version takes out an install of 0.3.1 and leaves nothing behind', (t) => {
    for (const form of Object.keys(RELEASE) as Form[]) {
      for (const backups of [true, false]) {
        const r = released(t, form, backups);
        for (const agent of OLDER) off(agent, r.pick(agent));
        const first = RELEASE[form].first as Record<string, string>;
        for (const rel of Object.keys(RELEASE[form].files)) {
          const now = bytes(join(r.home, rel));
          const label = `${form} ${backups} ${rel}`;
          if (!Object.hasOwn(first, rel) || (now === null && !backups)) {
            assert.deepEqual([now, Object.hasOwn(first, rel) ? valueOf(rel, first[rel]) : {}], [null, {}], label);
            continue;
          }
          if (backups) assert.equal(text(now), first[rel], label);
          else assert.deepEqual(valueOf(rel, text(now)), valueOf(rel, first[rel]), label);
          assert.equal(fs.existsSync(join(r.home, rel + BACKUP)), false, label);
        }
      }
    }
  });
});

describe('the eight older agents', () => {
  test('an entry named agent-ctx to another place is left alone with one plain line', (t) => {
    const ids = ['od08-existing-url', 'oc06-existing-other-command', 'ot04-existing-url', 'og06-existing-url', 'oa04-existing-url', 'or03-existing-other-command', 'om07-existing-url'];
    refused(t, /has a connection named agent-ctx to another place and was left alone/, ...olderRows().filter((c) => ids.includes(c.id)));
    const stage = area(t);
    const s = stage({ id: 'claude', agent: 'claude-code', rel: '.claude.json', data: '{\n  "mcpServers": {\n    "agent-ctx": { "type": "http", "url": "https://ctx.example/mcp" }\n  }\n}\n', older: true });
    for (const changes of [plan('claude-code', s.p), unplan('claude-code', s.p)]) {
      assert.deepEqual(changes.filter((change) => change.run?.[1] === 'mcp'), []);
      assert.equal(alone(changes).filter((line) => line.startsWith(`${s.file} has a connection named agent-ctx to another place and was left alone.`)).length, 1);
    }
  });

  test('the files of the eight older agents keep every byte outside the entry', (t) => {
    const outs = handled(t, ...['od06-numbers', 'oc02-integer-keys', 'og07-wide-numbers', 'ok07-unicode', 'os08-numbers', 'od05-crlf-tabs'].map((id) => olderRows().find((c) => c.id === id) as Case));
    for (const out of outs) assert.ok(grown(text(out.first), text(out.mid)));
    assert.ok(text(outs[0].mid).includes('"serial": 12345678901234567890, "ratio": 1.0, "exp": 1E+2, "name": "caf\\u00e9 \\/ x"'));
  });
});

const ROOTS = /^(ot1[0-7]|or0[89]|or10|n4[a-d])-/;
const MOVES: [Agent, Record<string, string>][] = [
  ['claude-code', { '.claude/settings.json': '{\n  "model": "opus"\n}\n' }],
  ['cursor', { '.cursor/mcp.json': '{\n  "theme": 1\n}\n', '.cursor/hooks.json': '{\n  "hooks": {}\n}\n' }],
  ['codex', { '.codex/config.toml': 'model = "o3"\n', '.codex/hooks.json': '{\n  "a": 1\n}\n' }],
  ['gemini', { '.gemini/settings.json': '{\n  "ui": {}\n}\n' }],
  ['antigravity', { '.gemini/config/mcp_config.json': '{\n  "a": 1\n}\n', '.gemini/config/hooks.json': '{\n  "a": {}\n}\n' }],
  ['grok', { '.grok/config.toml': '[model]\nx = 1\n' }],
  ['muse', { '.config/muse/settings.json': '{\n  "schema_version": 1\n}\n' }],
  ['claude-desktop', { 'Library/Application Support/Claude/claude_desktop_config.json': '{\n  "a": 1\n}\n' }],
  ['zed', { '.config/zed/settings.json': '// Zed\n{\n  "ui_font_size": 16,\n}\n' }],
  ['copilot', { '.copilot/mcp-config.json': '{\n  "trusted": true\n}\n' }],
  ['amp', { '.config/amp/settings.json': '{\n  "amp.theme": "x"\n}\n' }],
  ['goose', { '.config/goose/config.yaml': 'GOOSE_MODEL: x\n' }],
  ['vibe', { '.vibe/config.toml': 'active_model = "x"\n' }],
  ['devin', { '.config/devin/mcp_config.json': '{\n  "a": 1\n}\n', '.config/devin/config.json': '{\n  "model": "swe"\n}\n' }],
  ['droid', { '.factory/mcp.json': '{\n  "a": 1\n}\n', '.factory/hooks.json': '{\n  // mine\n}\n' }],
];

function homeOf(t: TestContext, files: Record<string, string>, app: string): Paths & { state: string } {
  const root = fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-moved-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = join(root, 'home');
  for (const [rel, data] of Object.entries(files)) {
    fs.mkdirSync(rel.endsWith('/') ? join(home, rel) : dirname(join(home, rel)), { recursive: true });
    if (!rel.endsWith('/')) fs.writeFileSync(join(home, rel), data);
  }
  return { home, app, node: '', platform: 'darwin', state: join(root, 'ctx') };
}

describe('findings of the fourth review', () => {
  test('F1 a value mcp_servers at the top of a Codex, Grok Build or Vibe file never gets a table after the value', (t) => {
    const rows = [...olderRows(), ...vibeRows()].filter((c) => ROOTS.test(c.id));
    assert.ok(rows.length >= 15);
    const stage = area(t);
    for (const c of rows) {
      const out = cycle(stage, c);
      assert.deepEqual(out.problems, [], c.id);
      const why = c.agent === 'vibe' || /^ot1[57]-/.test(c.id) ? /in a form unsafe for a text edit and was left alone/ : /has mcp_servers as one value at the top level and was left alone/;
      if (LEFT.has(c.id)) assert.match(out.left[0] ?? '', why, c.id);
      else assert.doesNotThrow(() => tomlValue(text(out.mid)), c.id);
    }
  });

  test('F1 an uninstall gives back the backup of a Codex or Grok Build file that an earlier install broke', (t) => {
    const stage = area(t);
    for (const [agent, rel, first] of [['codex', '.codex/config.toml', 'model = "o3"\nmcp_servers = { fetch = { command = "uvx", args = ["mcp-server-fetch"] } }\n'], ['grok', '.grok/config.toml', 'mcp_servers = {}\n'], ['codex', '.codex/config.toml', 'mcp_servers = 5\r\n']] as [Agent, string, string][]) {
      const s = stage({ id: agent, agent, rel, data: first, older: true });
      const cr = first.includes('\r\n') ? '\r' : '';
      const broken = `${first}${cr}\n[mcp_servers.agent-ctx]${cr}\ncommand = "/opt/node/bin/node"${cr}\nargs = ["/old/app/agent-ctx.mjs", "mcp", "--agent", "${agent}"]${cr}\n`;
      assert.throws(() => tomlValue(broken));
      fs.writeFileSync(s.file, broken);
      fs.writeFileSync(s.file + BACKUP, first);
      const lines = unplan(agent, s.p).filter((change) => change.file === s.file);
      assert.deepEqual(lines.map((change) => [change.what, change.after]), [[`${s.file} was not valid TOML after an earlier install of agent-ctx and is put back from ${s.file}${BACKUP}.`, first]], agent);
      off(agent, s.p);
      assert.equal(text(bytes(s.file)), first, agent);
      assert.equal(fs.existsSync(s.file + BACKUP), false, agent);
      fs.writeFileSync(s.file, `# changed later\n${broken}`);
      fs.writeFileSync(s.file + BACKUP, first);
      assert.match(alone(unplan(agent, s.p)).join(), /is not TOML and was left alone/, agent);
    }
  });

  test('F2 an install of 0.3.1, a new install with a moved program and an uninstall leave the home as before or as the person changed the files', (t) => {
    for (const form of Object.keys(RELEASE) as Form[]) {
      for (const touched of [false, true]) {
        const r = released(t, form, true);
        const moved = join(r.root, 'next', 'app');
        for (const agent of OLDER) on(agent, r.pick(agent, moved));
        const gemini = join(r.home, '.gemini/settings.json');
        if (touched) fs.writeFileSync(gemini, text(bytes(gemini)).replace(/\n\}\n$/, ',\n  "touched": true\n}\n'));
        for (const agent of OLDER) off(agent, r.pick(agent, moved));
        const first = RELEASE[form].first as Record<string, string>;
        for (const rel of Object.keys(RELEASE[form].files)) {
          const label = `${form} ${touched} ${rel}`;
          const now = bytes(join(r.home, rel));
          assert.equal(fs.existsSync(join(r.home, rel + BACKUP)), touched && rel === '.gemini/settings.json', label);
          if (!Object.hasOwn(first, rel)) assert.equal(now, null, label);
          else if (touched && rel === '.gemini/settings.json') assert.deepEqual(valueOf(rel, text(now)), { ...(valueOf(rel, first[rel]) as Bag), touched: true }, label);
          else assert.equal(text(now), first[rel], label);
        }
        assert.equal(fs.existsSync(join(r.root, 'next', 'made.json')), false, `${form} ${touched} note`);
      }
    }
  });

  test('F2 a later install with a moved program and no note leaves no empty container for any agent', (t) => {
    const problems: string[] = [];
    for (const [agent, files] of MOVES) {
      const later = !OLDER.includes(agent);
      for (const flow of ['moved', 'note deleted then moved', ...(later ? ['note and backup deleted then moved'] : [])]) {
        const p = homeOf(t, files, '');
        p.app = join(p.home, '.agent-ctx', 'app', 'agent-ctx');
        on(agent, p);
        if (flow !== 'moved') fs.rmSync(join(p.state, 'made.json'), { force: true });
        if (flow.includes('backup')) for (const rel of Object.keys(files)) fs.rmSync(join(p.home, rel + BACKUP), { force: true });
        p.app = '/opt/two/agent-ctx';
        on(agent, p);
        off(agent, p);
        for (const [rel, first] of Object.entries(files)) {
          const now = bytes(join(p.home, rel));
          if (now === null || text(now) !== first) problems.push(`${agent} ${flow} ${rel} ${JSON.stringify(text(now)).slice(0, 160)}`);
          if (fs.existsSync(join(p.home, rel + BACKUP))) problems.push(`${agent} ${flow} ${rel} keeps a backup`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });

  test('F3 a Codex or Grok Build file with no last line end comes back byte for byte', (t) => {
    const outs = handled(t, ...olderRows().filter((c) => /^(ot09|or07)-/.test(c.id)));
    for (const out of outs) assert.ok(out.last?.equals(out.first));
    assert.equal(outs.length, 2);
  });

  test('F4 an empty folder of the person stays and a folder made by the install goes', (t) => {
    for (const [agent, folder, extra] of [['kiro', '.kiro/settings/', '.kiro/'], ['junie', '.junie/mcp/', '.junie/'], ['cline', '.cline/data/settings/', '.cline/'], ['cline', '.cline/data/', '.cline/'], ['antigravity', '.gemini/config/', '.gemini/antigravity/']] as [Agent, string, string][]) {
      const p = homeOf(t, { [folder]: '', [extra]: '' }, '/opt/one/agent-ctx');
      on(agent, p);
      off(agent, p);
      assert.equal(fs.existsSync(join(p.home, folder)), true, `${agent} ${folder}`);
      assert.deepEqual(fs.readdirSync(join(p.home, folder), { recursive: true }), [], `${agent} ${folder}`);
      const q = homeOf(t, { [extra]: '' }, '/opt/one/agent-ctx');
      on(agent, q);
      assert.equal(fs.existsSync(join(q.home, folder)), true, `${agent} ${folder}`);
      off(agent, q);
      assert.equal(fs.existsSync(join(q.home, folder)), false, `${agent} ${folder}`);
      assert.equal(fs.existsSync(join(q.state, 'made.json')), false, agent);
    }
  });

  test('F5 the Claude Code hooks are found by the command after a move with no server entry', (t) => {
    for (const listed of [false, true]) {
      const first = '{\n  "model": "opus"\n}\n';
      const p = homeOf(t, { '.claude/settings.json': first }, '/opt/one/agent-ctx');
      const file = join(p.home, '.claude/settings.json');
      on('claude-code', p);
      if (listed) fs.writeFileSync(join(p.home, '.claude.json'), JSON.stringify({ mcpServers: { 'agent-ctx': { type: 'stdio', command: '/opt/one/agent-ctx', args: ['mcp', '--agent', 'claude-code'], env: {} } } }));
      p.app = '/opt/two/agent-ctx';
      on('claude-code', p);
      const mid = text(bytes(file));
      assert.deepEqual([mid.split('/opt/one/').length - 1, mid.split('/opt/two/').length - 1], [0, 9], `${listed}`);
      off('claude-code', p);
      assert.equal(text(bytes(file)), first, `${listed}`);
    }
  });

  test('the smaller forms that a strict reader rejects are left alone', (t) => {
    refused(t, /config\.toml is not TOML and was left alone/, ...vibeRows().filter((c) => /^n4[e-g]-/.test(c.id)));
    refused(t, /config\.yaml has an unexpected layout and was left alone/, ...gooseRows().filter((c) => /^n4[h-l]-/.test(c.id)));
  });
});

interface Shape { agent: Agent; rel: string; build: (command: string) => string; extra?: Record<string, string> }
const esc = (command: string): string => JSON.stringify(command).slice(1, -1);
const grouped = (event: string, wrap = true) => (command: string): string => {
  const groups = `[\n      { "hooks": [ { "type": "command", "command": "${esc(command)}" } ] }\n    ]`;
  return wrap ? `{\n  "hooks": {\n    "${event}": ${groups}\n  }\n}\n` : `{\n  "${event}": ${groups}\n}\n`;
};
const flat = (event: string) => (command: string): string => `{\n  "version": 1,\n  "hooks": {\n    "${event}": [ { "command": "${esc(command)}" } ]\n  }\n}\n`;
const named = (name: string) => (command: string): string => `{\n  "${name}": {\n    "Stop": [ { "type": "command", "command": "${esc(command)}" } ]\n  }\n}\n`;
const SHAPES: Shape[] = [
  { agent: 'claude-code', rel: '.claude/settings.json', build: grouped('Stop') },
  { agent: 'claude-code', rel: '.claude/settings.json', build: grouped('Notification') },
  { agent: 'codex', rel: '.codex/hooks.json', build: grouped('Stop'), extra: { '.codex/config.toml': 'model = "o3"\n' } },
  { agent: 'gemini', rel: '.gemini/settings.json', build: grouped('AfterAgent') },
  { agent: 'devin', rel: '.config/devin/config.json', build: grouped('Stop'), extra: { '.config/devin/mcp_config.json': '{\n  "mcpServers": {}\n}\n' } },
  { agent: 'droid', rel: '.factory/hooks.json', build: grouped('Stop', false), extra: { '.factory/mcp.json': '{\n  "mcpServers": {}\n}\n' } },
  { agent: 'cursor', rel: '.cursor/hooks.json', build: flat('stop'), extra: { '.cursor/mcp.json': '{\n  "mcpServers": {}\n}\n' } },
  { agent: 'cursor', rel: '.cursor/hooks.json', build: flat('afterFileEdit'), extra: { '.cursor/mcp.json': '{\n  "mcpServers": {}\n}\n' } },
  { agent: 'antigravity', rel: '.gemini/config/hooks.json', build: named('my-hook'), extra: { '.gemini/config/mcp_config.json': '{\n  "mcpServers": {}\n}\n' } },
  { agent: 'antigravity', rel: '.gemini/config/hooks.json', build: named('agent-ctx'), extra: { '.gemini/config/mcp_config.json': '{\n  "mcpServers": {}\n}\n' } },
];

function hookHome(t: TestContext, shape: Shape, command: string): { p: Paths & { state: string }; file: string; first: string; command: string } {
  const p = homeOf(t, {}, '');
  p.app = join(p.state, 'app', 'agent-ctx');
  const fill = (text: string): string => text.replaceAll('{home}', p.home).replaceAll('{app}', join(p.home, '.agent-ctx', 'app')).replaceAll('{state}', p.state).replaceAll('{present}', p.app).replaceAll('{beside}', join(dirname(p.app), 'hook.mjs'));
  const real = fill(command);
  const first = shape.build(real);
  for (const [rel, data] of Object.entries({ ...shape.extra, [shape.rel]: first })) {
    fs.mkdirSync(dirname(join(p.home, rel)), { recursive: true });
    fs.writeFileSync(join(p.home, rel), data);
  }
  return { p, file: join(p.home, shape.rel), first, command: real };
}

describe('findings of the fifth review', () => {
  test('H1 a hook of the person survives an uninstall alone, an install and a full cycle byte for byte in every file form, and every form of agent-ctx is found', (t) => {
    assert.ok(FOREIGN_HOOKS.length >= 40);
    const problems: string[] = [];
    for (const shape of SHAPES) {
      for (const command of FOREIGN_HOOKS) {
        const label = `${shape.agent} ${shape.rel} ${command}`;
        const a = hookHome(t, shape, command);
        off(shape.agent, a.p);
        if (text(bytes(a.file)) !== a.first) problems.push(`${label} uninstall alone`);
        const b = hookHome(t, shape, command);
        on(shape.agent, b.p);
        if (!text(bytes(b.file)).includes(esc(b.command))) problems.push(`${label} install`);
        off(shape.agent, b.p);
        if (text(bytes(b.file)) !== b.first) problems.push(`${label} full cycle`);
      }
    }
    for (const shape of SHAPES.filter((one) => one.agent === 'claude-code' || one.agent === 'cursor')) {
      for (const command of OUR_HOOKS) {
        const a = hookHome(t, shape, command);
        fs.mkdirSync(a.p.state, { recursive: true });
        fs.writeFileSync(join(a.p.state, 'made.json'), `${JSON.stringify({ '/noted/app/agent-ctx.mjs': { program: true }, '/noted/one/agent-ctx': { program: true } })}\n`);
        off(shape.agent, a.p);
        const now = bytes(a.file);
        if (now !== null && text(now).includes(esc(a.command))) problems.push(`${shape.agent} ${shape.rel} ${command} not found`);
      }
    }
    assert.deepEqual(problems, []);
  });

  test('H3 an uninstall in a home that never had agent-ctx changes no hook file', (t) => {
    const p = homeOf(t, {
      '.claude/settings.json': '{\n  "hooks": {\n    "Stop": [\n      { "hooks": [ { "type": "command", "command": "node /Users/me/tools/notify/hook.mjs --agent claude-code" } ] }\n    ]\n  }\n}\n',
      '.cursor/hooks.json': '{\n  "version": 1,\n  "hooks": {\n    "afterFileEdit": [ { "command": "python3 /Users/me/lint/hook.mjs --agent cursor" } ]\n  }\n}\n',
    }, '/opt/one/agent-ctx');
    const before = ['.claude/settings.json', '.cursor/hooks.json'].map((rel) => text(bytes(join(p.home, rel))));
    for (const agent of ['claude-code', 'cursor'] as Agent[]) {
      assert.deepEqual(unplan(agent, p).filter((change) => change.file && !change.run && change.after !== change.before), [], agent);
      off(agent, p);
    }
    assert.deepEqual(['.claude/settings.json', '.cursor/hooks.json'].map((rel) => text(bytes(join(p.home, rel)))), before);
  });
});
