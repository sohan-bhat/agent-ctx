import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { pull } from '../src/edit.ts';
import { apply, plan, unplan, type Agent, type Change, type Paths } from '../src/install.ts';
import { jsonCut, jsonPlain, jsonTree, tomlValue, yamlValue, type Tree } from './strict.ts';
import { ampRows, gooseRows, hookRows, offRows, plainRows, vibeRows, zedRows, type Case } from './unusual.ts';

type Kind = 'strict' | 'noted' | 'hooks' | 'yaml' | 'toml';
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
  't03c-root-inline-tables', 't04-dotted-root', 't07-plain-table', 't07b-stray-subtable', 't08-ours-no-command-http', 't09-two-ours', 't10c-bom', 't22-latin1',
  't19-unicode-hash', 't25-invalid-toml-open-string', 't26-invalid-toml-junk', 'y28-latin1',
  'devin-hooks-not-object', 'devin-event-not-list', 'droid-settings-has-stop', 'droid-settings-with-comments',
  'u35-toml-two-ours',
]);

const INSIDE: Record<string, number> = { 'z20c-existing-with-comments-inside': 2, 'y11g-existing-with-comments': 1, 't08e-ours-with-comments': 1, 'u14-comment-between-key-and-value': 1, 'u21-yaml-ours-user-block-scalar': 1 };
const BARE = new Set(['[]', '{"o":[]}']);

const real = (change: Change): boolean => !!change.run || change.after !== change.before;
const alone = (changes: Change[]): string[] => changes.filter((change) => change.what.includes('was left alone')).map((change) => change.what);
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null && !Array.isArray(value);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const bytes = (file: string): Buffer | null => (fs.existsSync(file) ? fs.readFileSync(file) : null);
const kindOf = (c: Case): Kind => (c.rel.endsWith('.yaml') ? 'yaml' : c.rel.endsWith('.toml') ? 'toml' : c.rel === HOOKS || c.rel.endsWith('hooks.json') ? 'hooks' : c.strict ? 'strict' : 'noted');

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
    const p: Paths = { home, app: join(base, 'ctx', 'app', NAME), node: c.node ?? '', platform: 'darwin' };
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

function view(kind: Kind, c: Case, text: string): View {
  const marks = text.split('\n').map((row) => row.trim()).filter((row) => row.startsWith('#'));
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
    return { rest: JSON.stringify(sorted(rest)), entries, notes: marks };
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
  const mine = was !== null && was.entries.some((entry) => kind === 'hooks' || local(entry, c.agent));
  if (now !== null && was !== null) {
    if (now.rest !== was.rest) fail(`has other values after the install, ${was.rest.slice(0, 120)} became ${now.rest.slice(0, 120)}`);
    if (!same(now.notes, was.notes)) fail('has other comments after the install');
    if (kind === 'hooks' ? now.entries.length !== 3 : now.entries.length !== 1 || !wanted(now.entries[0], c.agent, p)) fail(`has the entries ${JSON.stringify(now.entries).slice(0, 200)}`);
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
    assert.equal(text(bytes(stale.file)), '{\n  "a": 2,\n  "context_servers": {\n  }\n}\n');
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
    assert.deepEqual(plan('vibe', made.p).filter(real), []);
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
