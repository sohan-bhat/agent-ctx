import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { dirname, join, relative, sep, win32 } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { relaxed } from '../src/edit.ts';
import { read } from '../src/hook.ts';
import { pathToFileURL } from 'node:url';
import { apply, connected, detect, holds, older, plan, slash, slashed, unplan, type Agent, type Change, type Paths } from '../src/install.ts';

interface Ran { argv: string[]; home: string }
interface Harness {
  shut(id: string, home?: string): string | null;
  workspace(tmp: string): {
    claude(name: string, o: Record<string, unknown>): Promise<{ code: number | null }>;
    agent(id: string, o: Record<string, unknown>): Promise<{ code: number | null }>;
  };
}
const HARNESS = (await import(pathToFileURL(join(import.meta.dirname, '..', 'harness.mjs')).href)) as Harness;

type Files = Record<string, unknown>;

interface Kit {
  agent: Agent;
  seed: Files;
  broken: Record<string, string>;
  ours(p: Paths, shown?: string): Files;
  both(p: Paths): Files;
  own?: string[];
}

const NODE = '/opt/node/bin/node';
const APP = '/opt/agent-ctx/app/agent-ctx.js';
const MOVED = '/opt/agent-ctx/next/agent-ctx.js';
const BACKUP = '.agent-ctx-backup';
const beside = (app: string): string => join(dirname(app), 'hook.mjs');
const FILES = { command: 'npx', args: ['-y', 'files-server'] };

function make(t: TestContext, prefix = 'agent-ctx-home-'): Paths {
  const home = fs.mkdtempSync(join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return { home, app: APP, node: NODE, platform: 'darwin' };
}

function noting(t: TestContext, p: Paths): Paths {
  const state = fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-state-'));
  t.after(() => fs.rmSync(state, { recursive: true, force: true }));
  return { ...p, state };
}

function put(file: string, value: unknown, mode = 0o640): void {
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'string' ? value : `${JSON.stringify(value, null, 2)}\n`);
  fs.chmodSync(file, mode);
}

const text = (file: string): string => fs.readFileSync(file, 'utf8');
const look = (file: string): unknown => {
  try {
    return JSON.parse(text(file));
  } catch {
    return text(file);
  }
};
const mode = (file: string): number => fs.statSync(file).mode & 0o777;
const linked = (file: string): boolean => fs.lstatSync(file).isSymbolicLink();

function tree(home: string, backups = false): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of fs.readdirSync(home, { recursive: true, withFileTypes: true })) {
    const file = join(entry.parentPath, entry.name);
    if (entry.isFile() && file.endsWith(BACKUP) === backups) out[relative(home, file)] = text(file);
  }
  return out;
}

function seed(kit: Kit, p: Paths): void {
  for (const [file, value] of Object.entries(kit.seed)) put(join(p.home, file), value);
}

function check(p: Paths, want: Files): void {
  for (const [file, value] of Object.entries(want)) assert.deepEqual(look(join(p.home, file)), value, file);
}

function connect(agent: Agent, p: Paths): Change[] {
  const changes = plan(agent, p);
  apply(changes);
  return changes;
}

function disconnect(agent: Agent, p: Paths): Change[] {
  const changes = unplan(agent, p);
  apply(changes);
  return changes;
}

function env<T>(name: string, value: string | undefined, body: () => T): T {
  const kept = process.env[name];
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  try {
    return body();
  } finally {
    if (kept === undefined) delete process.env[name];
    else process.env[name] = kept;
  }
}

function suite(kit: Kit): void {
  const { agent } = kit;
  const own = kit.own ?? [];
  const count = Object.keys(kit.seed).length + own.length;
  const mine = (p: Paths, file: string): boolean => own.includes(relative(p.home, file));

  test(`${agent} in a fresh home gets exactly the planned entries`, (t) => {
    const p = make(t);
    const want = kit.ours(p);
    const changes = connect(agent, p);
    assert.deepEqual(changes.map((change) => change.file).sort(), Object.keys(want).map((file) => join(p.home, file)).sort());
    check(p, want);
    for (const change of changes) {
      assert.equal(change.before, null);
      assert.equal(change.after, text(change.file));
      assert.equal(change.what.startsWith(`${change.file} is created with the `), true, change.what);
      assert.equal(mode(change.file), 0o600);
    }
  });

  test(`${agent} leaves other servers and other hooks as they were`, (t) => {
    const p = make(t);
    seed(kit, p);
    const changes = connect(agent, p);
    assert.equal(changes.length, count);
    check(p, kit.both(p));
    for (const change of changes) {
      assert.equal(mine(p, change.file) ? change.what.startsWith(`${change.file} is created with the `) : change.what.endsWith(` added to ${change.file}.`), true, change.what);
      assert.equal(mode(change.file), mine(p, change.file) ? 0o600 : 0o640);
    }
  });

  test(`${agent} gets no change from a second plan`, (t) => {
    for (const seeded of [false, true]) {
      const p = make(t);
      if (seeded) seed(kit, p);
      connect(agent, p);
      const once = tree(p.home);
      assert.deepEqual(plan(agent, p), []);
      apply(plan(agent, p));
      assert.deepEqual(tree(p.home), once);
    }
  });

  test(`${agent} gets the new path after the program moved`, (t) => {
    const p = make(t);
    seed(kit, p);
    connect(agent, p);
    const moved = { ...p, app: MOVED };
    const changes = connect(agent, moved);
    assert.equal(changes.length, count);
    check(moved, kit.both(moved));
    for (const change of changes) {
      assert.equal(change.what.endsWith(` updated in ${change.file} for the program path ${MOVED}.`), true, change.what);
      assert.equal(text(change.file).includes(APP) || text(change.file).includes(beside(APP)), false);
    }
    assert.deepEqual(plan(agent, moved), []);
  });

  test(`${agent} is back in the earlier state after unplan`, (t) => {
    for (const [seeded, stale] of [[false, false], [false, true], [true, false], [true, true]]) {
      const p = make(t);
      if (seeded) seed(kit, p);
      const before = tree(p.home);
      connect(agent, p);
      if (stale) connect(agent, { ...p, app: MOVED });
      const changes = disconnect(agent, p).filter((change) => !change.folder);
      assert.equal(changes.length, count);
      assert.deepEqual(tree(p.home), before);
      for (const change of changes) {
        const want = seeded && !mine(p, change.file) ? ` removed from ${change.file}.` : `${change.file} contained only agent-ctx entries and is removed.`;
        assert.equal(change.what.endsWith(want), true, change.what);
      }
      assert.deepEqual(unplan(agent, p), []);
    }
  });

  test(`${agent} leaves an unparseable file untouched`, (t) => {
    const p = make(t);
    for (const [file, value] of Object.entries(kit.broken)) put(join(p.home, file), value);
    const before = tree(p.home);
    const changes = plan(agent, p);
    assert.deepEqual(changes.map((change) => change.file).sort(), Object.keys(kit.broken).map((file) => join(p.home, file)).sort());
    for (const change of changes) {
      assert.equal(change.after, change.before);
      assert.equal(change.what.startsWith(`${change.file} `), true, change.what);
      assert.match(change.what, / and was left alone\. To connect by hand, add /);
      assert.equal(change.what.includes(dirname(APP)), true, change.what);
    }
    apply(changes);
    apply(unplan(agent, p));
    assert.deepEqual(tree(p.home), before);
    assert.deepEqual(tree(p.home, true), {});
  });

  test(`${agent} gets one backup of each earlier file and only one`, (t) => {
    const p = make(t);
    seed(kit, p);
    const first = Object.fromEntries(Object.entries(tree(p.home)).map(([file, value]) => [file + BACKUP, value]));
    connect(agent, p);
    assert.deepEqual(tree(p.home, true), first);
    for (const file of Object.keys(first)) assert.equal(mode(join(p.home, file)), 0o640);
    connect(agent, { ...p, app: MOVED });
    assert.deepEqual(tree(p.home, true), first);
    disconnect(agent, p);
    assert.deepEqual(tree(p.home, true), first);
    for (const file of Object.keys(kit.seed)) put(join(p.home, file), file.endsWith('.toml') ? '' : {});
    connect(agent, p);
    assert.deepEqual(tree(p.home, true), first);
    const fresh = make(t);
    connect(agent, fresh);
    connect(agent, { ...fresh, app: MOVED });
    assert.deepEqual(tree(fresh.home, true), {});
  });

  test(`${agent} works in a home path with a space`, (t) => {
    const p = make(t, 'agent ctx home ');
    p.app = join(p.home, '.agent-ctx', 'app', 'agent-ctx.js');
    connect(agent, p);
    check(p, kit.ours(p, `"${beside(p.app)}"`));
    assert.deepEqual(plan(agent, p), []);
    disconnect(agent, p);
    assert.deepEqual(tree(p.home), {});
  });
}

describe('detect', () => {
  test('an empty home has no agent', (t) => {
    assert.deepEqual(detect(make(t)), []);
  });

  test('a home with all five lists every agent', (t) => {
    const p = make(t);
    for (const folder of ['.claude', '.cursor', '.codex', 'Library/Application Support/Claude']) fs.mkdirSync(join(p.home, folder), { recursive: true });
    put(join(p.home, '.gemini/settings.json'), {});
    assert.deepEqual(detect(p), ['claude-code', 'cursor', 'codex', 'gemini', 'claude-desktop']);
  });

  test('a home with all eight lists every agent', (t) => {
    const p = make(t);
    for (const folder of ['.claude', '.cursor', '.codex', '.gemini/antigravity-cli', '.grok', '.config/muse', 'Library/Application Support/Claude']) fs.mkdirSync(join(p.home, folder), { recursive: true });
    put(join(p.home, '.gemini/settings.json'), {});
    assert.deepEqual(detect(p), ['claude-code', 'cursor', 'codex', 'gemini', 'antigravity', 'grok', 'muse', 'claude-desktop']);
  });

  test('Antigravity, Grok Build and Muse Code are judged by the folders of each product', (t) => {
    const rows: [string, Agent[]][] = [
      ['.gemini/settings.json', ['gemini']],
      ['.gemini/antigravity-cli/settings.json', ['antigravity']],
      ['.gemini/antigravity/brain/note.md', ['antigravity']],
      ['.gemini/config/config.json', ['antigravity']],
      ['.gemini/GEMINI.md', []],
      ['.gemini/skills/review/SKILL.md', []],
      ['.local/bin/agy', []],
      ['.grok/config.toml', ['grok']],
      ['.config/grok/config.toml', []],
      ['.config/muse/settings.json', ['muse']],
      ['.muse/hooks.json', []],
    ];
    for (const [file, want] of rows) {
      const p = make(t);
      put(join(p.home, file), {});
      assert.deepEqual(detect(p), want, file);
    }
  });

  test('each agent is judged by the folder or file of that product', (t) => {
    const rows: [string, Paths['platform'], Agent[]][] = [
      ['.claude.json', 'darwin', ['claude-code']],
      ['.gemini/config/mcp_config.json', 'darwin', ['antigravity']],
      ['.config/Claude/claude_desktop_config.json', 'linux', ['claude-desktop']],
      ['.config/Claude/claude_desktop_config.json', 'darwin', []],
      ['AppData/Roaming/Claude/claude_desktop_config.json', 'win32', ['claude-desktop']],
    ];
    for (const [file, platform, want] of rows) {
      const p = { ...make(t), platform };
      put(join(p.home, file), {});
      assert.deepEqual(env('APPDATA', undefined, () => detect(p)), want, file);
    }
  });
});

describe('claude-code', () => {
  const RECORD = '.claude/plugins/installed_plugins.json';
  const record = (...names: string[]): unknown => ({ version: 2, plugins: Object.fromEntries(names.map((name) => [name, [{ scope: 'user' }]])) });
  const install: Change = {
    file: '',
    what: 'The plugin agent-ctx is installed in Claude Code with the command claude plugin install agent-ctx --marketplace sohan-bhat/agent-ctx.',
    before: null,
    after: null,
    run: ['claude', 'plugin', 'install', 'agent-ctx', '--marketplace', 'sohan-bhat/agent-ctx'],
  };
  const uninstall: Change = {
    file: '',
    what: 'The plugin agent-ctx is removed from Claude Code with the command claude plugin uninstall agent-ctx.',
    before: null,
    after: null,
    run: ['claude', 'plugin', 'uninstall', 'agent-ctx'],
  };

  test('claude-code in a fresh home gets one command and no file', (t) => {
    const p = make(t);
    const changes = connect('claude-code', p);
    assert.deepEqual(changes, [install]);
    assert.deepEqual(tree(p.home), {});
  });

  test('claude-code with other plugins still gets the install command', (t) => {
    const p = make(t);
    put(join(p.home, RECORD), record('formatter@tools'));
    const before = tree(p.home);
    assert.deepEqual(connect('claude-code', p), [install]);
    assert.deepEqual(unplan('claude-code', p), []);
    assert.deepEqual(tree(p.home), before);
  });

  test('claude-code gets no change from a second plan once the plugin is recorded', (t) => {
    const p = make(t);
    put(join(p.home, RECORD), record('formatter@tools', 'agent-ctx@agent-ctx'));
    assert.deepEqual(plan('claude-code', p), []);
  });

  test('claude-code gets the same command after the program moved', (t) => {
    const p = make(t);
    assert.deepEqual(plan('claude-code', { ...p, app: MOVED }), [install]);
    put(join(p.home, RECORD), record('agent-ctx@agent-ctx'));
    assert.deepEqual(plan('claude-code', { ...p, app: MOVED }), []);
  });

  const kept = (...versions: unknown[]): unknown => ({
    version: 2,
    plugins: { 'formatter@tools': [{ scope: 'user', version: '0.0.1' }], 'agent-ctx@agent-ctx': versions.map((version) => ({ scope: 'user', installPath: '/cache/agent-ctx', ...(version === undefined ? {} : { version }) })) },
  });
  const refresh: Change = {
    file: '',
    what: 'The marketplace agent-ctx is refreshed in Claude Code with the command claude plugin marketplace update agent-ctx.',
    before: null,
    after: null,
    run: ['claude', 'plugin', 'marketplace', 'update', 'agent-ctx'],
  };
  const update = (from = ''): Change => ({
    file: '',
    what: `The plugin agent-ctx is updated in Claude Code${from && ` from version ${from}`} with the command claude plugin update agent-ctx@agent-ctx.`,
    before: null,
    after: null,
    run: ['claude', 'plugin', 'update', 'agent-ctx@agent-ctx'],
  });

  test('claude-code with an older recorded plugin gets the marketplace command and then the update command', (t) => {
    const p = make(t);
    put(join(p.home, RECORD), kept('0.4.3'));
    const before = tree(p.home);
    assert.deepEqual(plan('claude-code', p, '0.4.5'), [refresh, update('0.4.3')]);
    assert.equal(older(p, '0.4.5'), '0.4.3');
    assert.deepEqual(unplan('claude-code', p), [uninstall]);
    assert.deepEqual(tree(p.home), before);
    for (const change of plan('claude-code', p, '0.4.5')) assert.doesNotMatch(change.what, /\n|\b(it|its|itself|them|they|this|that|those)\b|[\u2013\u2014;:()]| - /i);
  });

  test('claude-code with a recorded plugin at the version of the program or above gets no change', (t) => {
    const p = make(t);
    for (const [had, mine] of [['0.4.5', '0.4.5'], ['0.4.10', '0.4.9'], ['0.10.0', '0.9.9'], ['1.0.0', '0.99.99'], ['v0.4.5', '0.4.5'], ['0.4.5-beta.1', '0.4.5']]) {
      put(join(p.home, RECORD), kept(had));
      assert.deepEqual([plan('claude-code', p, mine), older(p, mine)], [[], null], `${had} beside ${mine}`);
    }
    put(join(p.home, RECORD), kept('0.0.1'));
    assert.deepEqual([plan('claude-code', p), plan('claude-code', p, 'next'), older(p, '')], [[], [], null]);
  });

  test('claude-code with a plugin record that has no readable version gets the update and no error', (t) => {
    const p = make(t);
    for (const had of [undefined, '', 'unknown', 'a1b2c3d4e5f6', '1.2', 7, null, {}]) {
      put(join(p.home, RECORD), kept(had));
      assert.deepEqual([plan('claude-code', p, '0.4.5'), older(p, '0.4.5')], [[refresh, update()], ''], JSON.stringify(had));
    }
    put(join(p.home, RECORD), { version: 1, plugins: { 'agent-ctx@agent-ctx': { installPath: '/cache/agent-ctx' } } });
    assert.deepEqual(plan('claude-code', p, '0.4.5'), [refresh, update()]);
    for (const odd of ['text', 7, null, true, [], [null, 'text', 3]]) {
      put(join(p.home, RECORD), { version: 2, plugins: { 'agent-ctx@agent-ctx': odd } });
      assert.deepEqual([plan('claude-code', p, '0.4.5'), older(p, '0.4.5'), unplan('claude-code', p)], [[], null, [uninstall]], JSON.stringify(odd));
    }
  });

  test('claude-code reads the version of the user install under the own marketplace alone and the lowest of several', (t) => {
    const p = make(t);
    const set = (plugins: Record<string, unknown>): void => put(join(p.home, RECORD), { version: 2, plugins });
    set({ 'agent-ctx@agent-ctx': [{ scope: 'project', projectPath: '/work/kiln', version: '0.1.0' }, { scope: 'user', version: '0.4.5' }] });
    assert.deepEqual([plan('claude-code', p, '0.4.5'), older(p, '0.4.5')], [[], null]);
    set({ 'agent-ctx@agent-ctx': [{ scope: 'local', projectPath: '/work/kiln', version: '0.1.0' }] });
    assert.deepEqual([plan('claude-code', p, '0.4.5'), older(p, '0.4.5')], [[], null]);
    set({ 'agent-ctx@agent-ctx': [{ scope: 'user', version: '0.4.4' }, { scope: 'user', version: '0.4.10' }, { scope: 'user', version: '0.4.2' }, { scope: 'user' }] });
    assert.deepEqual([plan('claude-code', p, '0.4.5'), older(p, '0.4.5')], [[refresh, update('0.4.2')], '0.4.2']);
    set({ 'agent-ctx@other': [{ scope: 'user', version: '0.0.1' }] });
    assert.deepEqual([plan('claude-code', p, '0.4.5'), older(p, '0.4.5')], [[], null]);
  });

  test('an older recorded plugin still counts as installed for the slash form, the skill files, the held files and the connection', (t) => {
    const p = make(t);
    const one = { ...p, app: '/opt/agent-ctx/app/agent-ctx', node: '' };
    put(join(p.home, RECORD), kept('0.4.3'));
    assert.equal(slash('claude-code', one, 'memory'), '/agent-ctx:memory');
    assert.deepEqual(slashed(['claude-code'], one, true), []);
    assert.equal(holds('claude-code', p).includes(join(p.home, RECORD)), true);
    assert.deepEqual([connected('claude-code', p), connected('claude-code', one)], [true, true]);
    put(join(p.home, RECORD), record('formatter@tools'));
    assert.equal(slash('claude-code', one, 'memory'), '/agent-ctx-memory');
    assert.equal(slashed(['claude-code'], one, true).length, 7);
    assert.equal(holds('claude-code', p).includes(join(p.home, RECORD)), false);
  });

  test('claude-code is taken out with one command by unplan', (t) => {
    const p = make(t);
    assert.deepEqual(unplan('claude-code', p), [uninstall]);
    put(join(p.home, RECORD), record('formatter@tools', 'agent-ctx@agent-ctx'));
    const before = tree(p.home);
    assert.deepEqual(disconnect('claude-code', p), [uninstall]);
    assert.deepEqual(tree(p.home), before);
  });

  test('claude-code leaves an unparseable plugin record untouched', (t) => {
    const p = make(t);
    put(join(p.home, RECORD), '{ "plugins": {');
    const before = tree(p.home);
    assert.deepEqual(connect('claude-code', p), [install]);
    assert.deepEqual(disconnect('claude-code', p), [uninstall]);
    assert.deepEqual(tree(p.home), before);
  });

  test('claude-code gets no backup because no file is written', (t) => {
    const p = make(t);
    put(join(p.home, RECORD), record('formatter@tools'));
    put(join(p.home, '.claude/settings.json'), { hooks: {} });
    const before = tree(p.home);
    connect('claude-code', p);
    disconnect('claude-code', p);
    assert.deepEqual(tree(p.home), before);
    assert.deepEqual(tree(p.home, true), {});
  });

  test('claude-code works in a home path with a space', (t) => {
    const p = make(t, 'agent ctx home ');
    assert.deepEqual(plan('claude-code', p), [install]);
    put(join(p.home, RECORD), record('agent-ctx@agent-ctx'));
    assert.deepEqual(plan('claude-code', p), []);
    assert.deepEqual(detect(p), ['claude-code']);
  });
});

const DESKTOP = 'Library/Application Support/Claude/claude_desktop_config.json';
const desktopServer = (p: Paths): unknown => ({ command: p.node, args: [p.app, 'mcp', '--agent', 'claude-desktop'] });
const desktopKit: Kit = {
  agent: 'claude-desktop',
  seed: { [DESKTOP]: { preferences: { quickEntry: true }, mcpServers: { files: FILES } } },
  broken: { [DESKTOP]: '{ "mcpServers": { "files": {} }, }\n' },
  ours: (p) => ({ [DESKTOP]: { mcpServers: { 'agent-ctx': desktopServer(p) } } }),
  both: (p) => ({ [DESKTOP]: { preferences: { quickEntry: true }, mcpServers: { files: FILES, 'agent-ctx': desktopServer(p) } } }),
};

describe('claude-desktop', () => {
  suite(desktopKit);

  test('claude-desktop has the config file of each platform', (t) => {
    const p = make(t);
    const file = (platform: Paths['platform']): string => plan('claude-desktop', { ...p, platform })[0].file;
    assert.equal(file('linux'), join(p.home, '.config', 'Claude', 'claude_desktop_config.json'));
    assert.equal(env('APPDATA', undefined, () => file('win32')), join(p.home, 'AppData', 'Roaming', 'Claude', 'claude_desktop_config.json'));
    assert.equal(env('APPDATA', join(p.home, 'Roam'), () => file('win32')), join(p.home, 'Roam', 'Claude', 'claude_desktop_config.json'));
    assert.equal(env('APPDATA', join(p.home, 'Roam'), () => file('darwin')), join(p.home, DESKTOP));
  });

  test('claude-desktop keeps extra keys of a stdio entry and replaces an entry of another kind', (t) => {
    const p = make(t);
    put(join(p.home, DESKTOP), { mcpServers: { 'agent-ctx': { command: 'node', args: ['/old/agent-ctx.js', 'mcp', '--agent', 'claude-desktop'], env: { LEVEL: 'debug' } } } });
    connect('claude-desktop', p);
    assert.deepEqual(look(join(p.home, DESKTOP)), { mcpServers: { 'agent-ctx': { command: NODE, args: [APP, 'mcp', '--agent', 'claude-desktop'], env: { LEVEL: 'debug' } } } });
    const remote = { mcpServers: { 'agent-ctx': { type: 'http', url: 'https://agent-ctx.invalid/mcp' } } };
    put(join(p.home, DESKTOP), remote);
    assert.match(connect('claude-desktop', p)[0].what, / has a connection named agent-ctx to another place and was left alone\. To connect by hand, add /);
    assert.match(disconnect('claude-desktop', p)[0].what, / has a connection named agent-ctx to another place and was left alone\. To disconnect by hand, /);
    assert.deepEqual(look(join(p.home, DESKTOP)), remote);
  });
});

const cursorServer = (p: Paths): unknown => ({ type: 'stdio', command: p.node, args: [p.app, 'mcp', '--agent', 'cursor'] });
const cursorHook = (p: Paths, shown = beside(p.app)): unknown => ({ command: `${p.node} ${shown} --agent cursor` });
const AUDIT = { command: './audit.sh' };
const SHELL = { command: './check.sh', matcher: 'curl' };
const cursorHooks = (hook: unknown, stop: unknown[] = [hook], more: Files = {}): unknown => ({
  version: 1,
  hooks: { ...more, sessionStart: [hook], beforeSubmitPrompt: [hook], postToolUse: [hook], afterAgentResponse: [hook], stop },
});
const cursorKit: Kit = {
  agent: 'cursor',
  seed: {
    '.cursor/mcp.json': { mcpServers: { files: FILES } },
    '.cursor/hooks.json': { version: 1, hooks: { stop: [AUDIT], beforeShellExecution: [SHELL] } },
  },
  broken: { '.cursor/mcp.json': '{ "mcpServers": {', '.cursor/hooks.json': '{ "version": 1, "hooks": {}, }' },
  ours: (p, shown) => ({
    '.cursor/mcp.json': { mcpServers: { 'agent-ctx': cursorServer(p) } },
    '.cursor/hooks.json': cursorHooks(cursorHook(p, shown)),
  }),
  both: (p) => ({
    '.cursor/mcp.json': { mcpServers: { files: FILES, 'agent-ctx': cursorServer(p) } },
    '.cursor/hooks.json': cursorHooks(cursorHook(p), [AUDIT, cursorHook(p)], { beforeShellExecution: [SHELL] }),
  }),
};

describe('cursor', () => {
  suite(cursorKit);

  test('cursor keeps a hook of another tool with the same words', (t) => {
    const p = make(t);
    const other = { command: '/opt/other/hook.mjs --agent cursor' };
    put(join(p.home, '.cursor/hooks.json'), { version: 1, hooks: { stop: [other] } });
    connect('cursor', p);
    assert.deepEqual(look(join(p.home, '.cursor/hooks.json')), cursorHooks(cursorHook(p), [other, cursorHook(p)]));
    disconnect('cursor', p);
    assert.deepEqual(look(join(p.home, '.cursor/hooks.json')), { version: 1, hooks: { stop: [other] } });
  });

  test('cursor loses a hook of ours under an event outside the plan', (t) => {
    const p = make(t);
    put(join(p.home, '.cursor/mcp.json'), { mcpServers: { 'agent-ctx': { type: 'stdio', command: NODE, args: ['/old/agent-ctx.js', 'mcp', '--agent', 'cursor'] } } });
    const stale = { command: `${NODE} /old/hook.mjs --agent cursor` };
    put(join(p.home, '.cursor/hooks.json'), { version: 1, hooks: { preToolUse: [stale, AUDIT], afterFileEdit: [stale], stop: [AUDIT, stale, SHELL] } });
    connect('cursor', p);
    assert.deepEqual(look(join(p.home, '.cursor/hooks.json')), cursorHooks(cursorHook(p), [AUDIT, cursorHook(p), SHELL], { preToolUse: [AUDIT] }));
  });

  test('cursor on win32 keeps backslashes and takes double quotes around a spaced path', (t) => {
    const p: Paths = { ...make(t), platform: 'win32', node: 'C:\\Program Files\\nodejs\\node.exe', app: 'C:\\Tools\\agent-ctx\\app\\agent-ctx.js' };
    connect('cursor', p);
    check(p, {
      '.cursor/mcp.json': { mcpServers: { 'agent-ctx': cursorServer(p) } },
      '.cursor/hooks.json': cursorHooks({ command: `"${p.node}" C:\\Tools\\agent-ctx\\app\\hook.mjs --agent cursor` }),
    });
    assert.deepEqual(plan('cursor', p), []);
  });

  test('cursor commands with spaces and shell characters run with the right arguments', { skip: process.platform === 'win32' }, (t) => {
    const p = make(t, 'agent ctx home ');
    p.node = join(p.home, 'node bin', 'node');
    p.app = join(p.home, 'a $b `c` "d"', 'agent-ctx.js');
    fs.mkdirSync(dirname(p.node));
    fs.symlinkSync(process.execPath, p.node);
    for (const file of [p.app, beside(p.app)]) put(file, 'process.stdout.write(JSON.stringify(process.argv.slice(2)));\n');
    connect('cursor', p);
    const hooks = look(join(p.home, '.cursor/hooks.json')) as { hooks: { stop: { command: string }[] } };
    assert.equal(execFileSync('/bin/sh', ['-c', hooks.hooks.stop[0].command], { encoding: 'utf8' }), '["--agent","cursor"]');
    const servers = look(join(p.home, '.cursor/mcp.json')) as { mcpServers: Record<string, { command: string; args: string[] }> };
    const entry = servers.mcpServers['agent-ctx'];
    assert.equal(execFileSync(entry.command, entry.args, { encoding: 'utf8' }), '["mcp","--agent","cursor"]');
    assert.deepEqual(plan('cursor', p), []);
    assert.equal(disconnect('cursor', p).length, 2);
    assert.equal(fs.existsSync(join(p.home, '.cursor/hooks.json')), false);
  });
});

const geminiServer = (p: Paths): unknown => ({ command: p.node, args: [p.app, 'mcp', '--agent', 'gemini'] });
const geminiHook = (p: Paths, shown = beside(p.app)): unknown => ({ hooks: [{ name: 'agent-ctx', type: 'command', command: `${p.node} ${shown} --agent gemini` }] });
const LINT = { matcher: 'write_file', hooks: [{ name: 'lint', type: 'command', command: './lint.sh' }] };
const SETTINGS = '.gemini/settings.json';
const geminiKit: Kit = {
  agent: 'gemini',
  seed: { [SETTINGS]: { theme: 'plain', mcpServers: { files: FILES }, hooks: { AfterTool: [LINT], BeforeTool: [LINT] } } },
  broken: { [SETTINGS]: '{\n  "theme": "plain",\n}\n' },
  ours: (p, shown) => {
    const hook = geminiHook(p, shown);
    return { [SETTINGS]: { mcpServers: { 'agent-ctx': geminiServer(p) }, hooks: { BeforeAgent: [hook], AfterTool: [hook], AfterAgent: [hook] } } };
  },
  both: (p) => {
    const hook = geminiHook(p);
    return {
      [SETTINGS]: {
        theme: 'plain',
        mcpServers: { files: FILES, 'agent-ctx': geminiServer(p) },
        hooks: { AfterTool: [LINT, hook], BeforeTool: [LINT], BeforeAgent: [hook], AfterAgent: [hook] },
      },
    };
  },
};

describe('gemini', () => {
  suite(geminiKit);

  test('gemini keeps other handlers that share a group with ours and keeps settings under hooks', (t) => {
    const p = make(t);
    const mine = { name: 'agent-ctx', type: 'command', command: `${NODE} ${beside(APP)} --agent gemini` };
    const lint = LINT.hooks[0];
    put(join(p.home, SETTINGS), { mcpServers: { 'agent-ctx': geminiServer(p) }, hooks: { enabled: true, AfterTool: [{ matcher: 'write_file', hooks: [lint, mine] }] } });
    disconnect('gemini', p);
    assert.deepEqual(look(join(p.home, SETTINGS)), { hooks: { enabled: true, AfterTool: [LINT] } });
  });
});

const TOML = 'model = "o5"\n\n[mcp_servers.files]\ncommand = "npx"\nargs = ["-y", "files-server"]\n';
const CONFIG = '.codex/config.toml';
const table = (p: Paths): string => `[mcp_servers.agent-ctx]\ncommand = "${p.node}"\nargs = ["${p.app}", "mcp", "--agent", "codex"]\n`;
const codexHook = (p: Paths, shown = beside(p.app)): unknown => ({ hooks: [{ type: 'command', command: `${p.node} ${shown} --agent codex` }] });
const NOTIFY = { hooks: [{ type: 'command', command: './notify.sh' }] };
const GUARD = { matcher: 'Bash', hooks: [{ type: 'command', command: './guard.sh' }] };
const codexKit: Kit = {
  agent: 'codex',
  seed: { [CONFIG]: TOML, '.codex/hooks.json': { hooks: { Stop: [NOTIFY], PreToolUse: [GUARD] } } },
  broken: { [CONFIG]: '[mcp_servers]\nagent-ctx = { command = "node" }\n', '.codex/hooks.json': '{ "hooks": ' },
  ours: (p, shown) => {
    const hook = codexHook(p, shown);
    return { [CONFIG]: table(p), '.codex/hooks.json': { hooks: { UserPromptSubmit: [hook], PostToolUse: [hook], Stop: [hook] } } };
  },
  both: (p) => {
    const hook = codexHook(p);
    return { [CONFIG]: `${TOML}\n${table(p)}`, '.codex/hooks.json': { hooks: { Stop: [NOTIFY, hook], PreToolUse: [GUARD], UserPromptSubmit: [hook], PostToolUse: [hook] } } };
  },
};

describe('codex', () => {
  suite(codexKit);

  test('codex keeps other keys of the table and removes the whole table with every sub table', (t) => {
    const p = make(t);
    const rest = 'startup_timeout_sec = 20\n\n[mcp_servers."agent-ctx".env]\nLEVEL = "debug"\n\n[profiles.fast]\nmodel = "o5"\n';
    put(join(p.home, CONFIG), `[mcp_servers."agent-ctx"]\ncommand = 'node'\nargs = ['/old/agent-ctx.js', "mcp", "--agent", "codex"]\n${rest}`);
    put(join(p.home, '.codex/hooks.json'), { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node /old/hook.mjs --agent codex' }] }] } });
    connect('codex', p);
    assert.equal(text(join(p.home, CONFIG)), `[mcp_servers."agent-ctx"]\ncommand = "${NODE}"\nargs = ["${APP}", "mcp", "--agent", "codex"]\n${rest}`);
    check(p, { '.codex/hooks.json': codexKit.ours(p)['.codex/hooks.json'] });
    assert.deepEqual(plan('codex', p), []);
    disconnect('codex', p);
    assert.equal(text(join(p.home, CONFIG)), '\n[profiles.fast]\nmodel = "o5"\n');
  });

  test('codex replaces a table of another kind and keeps the line ends of the file', (t) => {
    const p = make(t);
    const head = 'model = "o5"\r\n';
    const remote = `${head}\r\n[mcp_servers.agent-ctx]\r\nurl = "https://agent-ctx.invalid/mcp"\r\n\r\n[mcp_servers.agent-ctx.http_headers]\r\nKind = "plain"\r\n`;
    put(join(p.home, CONFIG), remote);
    assert.match(connect('codex', p)[0].what, / has a connection named agent-ctx to another place and was left alone\. To connect by hand, add the table /);
    assert.match(disconnect('codex', p)[0].what, / has a connection named agent-ctx to another place and was left alone\. To disconnect by hand, /);
    assert.equal(text(join(p.home, CONFIG)), remote);
    const old = `${head}\r\n[mcp_servers.agent-ctx]\r\ncommand = "node"\r\nargs = ["/old/agent-ctx.js", "mcp", "--agent", "codex"]\r\n`;
    put(join(p.home, CONFIG), old);
    connect('codex', p);
    assert.equal(text(join(p.home, CONFIG)), `${head}\r\n${table(p).replaceAll('\n', '\r\n')}`);
    disconnect('codex', p);
    assert.equal(text(join(p.home, CONFIG)), head);
  });

  test('codex reads no table header inside a string over several lines', (t) => {
    const p = make(t);
    const note = 'tip = \'"""\' # a """ mark\nnotes = """\nAdd these lines by hand.\n\n[mcp_servers.agent-ctx]\ncommand = "node"\n"""\n';
    put(join(p.home, CONFIG), note);
    connect('codex', p);
    assert.equal(text(join(p.home, CONFIG)), `${note}\n${table(p)}`);
    assert.deepEqual(plan('codex', p), []);
    disconnect('codex', p);
    assert.equal(text(join(p.home, CONFIG)), note);
  });

  test('codex leaves a table with values over several lines alone', (t) => {
    const p = make(t);
    const body = '[mcp_servers.agent-ctx]\ncommand = "node"\nargs = [\n  "/old/agent-ctx.js",\n  "mcp",\n  "--agent",\n  "codex",\n]\n';
    put(join(p.home, CONFIG), body);
    const [change] = plan('codex', p);
    assert.equal(change.after, body);
    assert.match(change.what, / has agent-ctx in a form unsafe for a text edit and was left alone\. To connect by hand, add the table \[mcp_servers\.agent-ctx\] with command = /);
  });
});

const MCP = '.gemini/config/mcp_config.json';
const STEPS = '.gemini/config/hooks.json';
const KEPT = 'write_to_file|replace_file_content|multi_replace_file_content|run_command';
const LINTER = { PostToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: './scripts/lint.sh', timeout: 10 }] }] };
const agyServer = (p: Paths): unknown => ({ command: p.node, args: [p.app, 'mcp', '--agent', 'antigravity'] });
const agyHooks = (lead: string): unknown => {
  const at = (event: string): unknown => ({ type: 'command', command: `${lead} --agent antigravity --event ${event}` });
  return { PreInvocation: [at('PreInvocation')], PostToolUse: [{ matcher: KEPT, hooks: [at('PostToolUse')] }], Stop: [at('Stop')] };
};
const antigravityKit: Kit = {
  agent: 'antigravity',
  seed: { [MCP]: { mcpServers: { files: FILES } }, [STEPS]: { 'my-linter-hook': LINTER } },
  broken: { [MCP]: '{ "mcpServers": {', [STEPS]: '{ "my-linter-hook": {}, }' },
  ours: (p, shown = beside(p.app)) => ({ [MCP]: { mcpServers: { 'agent-ctx': agyServer(p) } }, [STEPS]: { 'agent-ctx': agyHooks(`${p.node} ${shown}`) } }),
  both: (p) => ({ [MCP]: { mcpServers: { files: FILES, 'agent-ctx': agyServer(p) } }, [STEPS]: { 'my-linter-hook': LINTER, 'agent-ctx': agyHooks(`${p.node} ${beside(p.app)}`) } }),
};

describe('antigravity', () => {
  suite(antigravityKit);

  test('a home with Antigravity alone gets no Gemini CLI file', (t) => {
    const p = make(t);
    put(join(p.home, '.gemini/antigravity-cli/settings.json'), { colorScheme: 'terminal' });
    const found = detect(p);
    assert.deepEqual(found, ['antigravity']);
    for (const agent of found) connect(agent, p);
    assert.deepEqual(Object.keys(tree(p.home)).sort(), ['.gemini/antigravity-cli/settings.json', STEPS, MCP]);
    assert.equal(fs.existsSync(join(p.home, SETTINGS)), false);
    put(join(p.home, SETTINGS), { theme: 'plain' });
    assert.deepEqual(detect(p), ['gemini', 'antigravity']);
  });

  test('antigravity loses the config folder made for the two files and keeps a folder with any other file', (t) => {
    const folder = (p: Paths): string => join(p.home, '.gemini', 'config');
    const p = noting(t, make(t));
    connect('antigravity', p);
    const changes = disconnect('antigravity', p);
    assert.deepEqual(changes.map((change) => [change.file, !!change.folder]), [[join(p.home, MCP), false], [join(p.home, STEPS), false], [folder(p), true]]);
    assert.equal(changes[2].what, `The folder ${folder(p)} is removed, because no file is left in the folder.`);
    assert.equal(fs.existsSync(folder(p)), false);
    assert.equal(fs.existsSync(join(p.home, '.gemini')), true);
    for (const other of ['config.json', 'mcp_config.json', 'hooks.json']) {
      const q = make(t);
      const kept = other === 'config.json' ? { userSettings: { enableAdc: false } } : antigravityKit.seed[join('.gemini/config', other)];
      put(join(folder(q), other), kept);
      connect('antigravity', q);
      assert.equal(disconnect('antigravity', q).some((change) => change.folder), false, other);
      assert.deepEqual(look(join(folder(q), other)), kept, other);
    }
  });

  test('every event of the antigravity entry and every tool of the matcher is read by the hook', (t) => {
    const p = make(t);
    connect('antigravity', p);
    const entry = (look(join(p.home, STEPS)) as Record<string, Record<string, { matcher?: string; command?: string; hooks?: { command: string }[] }[]>>)['agent-ctx'];
    const stdin = (tool: string): string => JSON.stringify({ conversationId: 'v-1', workspacePaths: ['/work/app'], lastUserInput: 'Add the gust filter', toolCall: { name: tool, args: { TargetFile: '/work/app/a.ts', CommandLine: 'npm test' } } });
    assert.deepEqual(Object.keys(entry), ['PreInvocation', 'PostToolUse', 'Stop']);
    for (const [event, items] of Object.entries(entry)) {
      for (const item of items) {
        const commands = item.hooks ? item.hooks.map((hook) => hook.command) : [item.command ?? ''];
        assert.deepEqual(commands, [`${NODE} ${beside(APP)} --agent antigravity --event ${event}`], event);
        for (const tool of (item.matcher ?? 'run_command').split('|')) assert.equal(read('antigravity', stdin(tool), event)?.host, 'antigravity', `${event} ${tool}`);
      }
    }
    assert.deepEqual(entry.PostToolUse.map((item) => item.matcher), [KEPT]);
    for (const tool of ['view_file', 'list_dir', 'grep_search']) assert.equal(read('antigravity', stdin(tool), 'PostToolUse'), null, tool);
  });

  test('antigravity replaces a hook of the same name and keeps extra keys of a stdio entry', (t) => {
    const p = make(t);
    put(join(p.home, MCP), { mcpServers: { 'agent-ctx': { command: 'node', args: ['/old/agent-ctx.js', 'mcp', '--agent', 'antigravity'], timeoutSeconds: 600 } } });
    put(join(p.home, STEPS), { 'agent-ctx': { enabled: false, Stop: [{ type: 'command', command: 'node /old/hook.mjs --agent antigravity --event Stop' }] }, reminder: { PreInvocation: [{ type: 'command', command: './scripts/reminder.sh' }] } });
    connect('antigravity', p);
    assert.deepEqual(look(join(p.home, MCP)), { mcpServers: { 'agent-ctx': { ...(agyServer(p) as object), timeoutSeconds: 600 } } });
    assert.deepEqual(look(join(p.home, STEPS)), { 'agent-ctx': agyHooks(`${NODE} ${beside(APP)}`), reminder: { PreInvocation: [{ type: 'command', command: './scripts/reminder.sh' }] } });
    assert.deepEqual(Object.keys(look(join(p.home, STEPS)) as object), ['agent-ctx', 'reminder']);
    assert.deepEqual(plan('antigravity', p), []);
  });
});

const GROK = '.grok/config.toml';
const GROK_TOML = '[models]\ndefault = "grok-4"\n\n[mcp_servers.files]\ncommand = "npx"\nargs = ["-y", "files-server"]\n';
const grokTable = (p: Paths): string => `[mcp_servers.agent-ctx]\ncommand = "${p.node}"\nargs = ["${p.app}", "mcp", "--agent", "grok"]\n`;
const grokKit: Kit = {
  agent: 'grok',
  seed: { [GROK]: GROK_TOML },
  broken: { [GROK]: '[mcp_servers]\nagent-ctx = { command = "node" }\n' },
  ours: (p) => ({ [GROK]: grokTable(p) }),
  both: (p) => ({ [GROK]: `${GROK_TOML}\n${grokTable(p)}` }),
};

describe('grok', () => {
  suite(grokKit);

  test('grok keeps every byte outside the one table and gets no hook file', (t) => {
    const p = make(t);
    const rest = '# my models\n[models]\ndefault = "grok-4"   # fast\n\n[mcp_servers.linear]\nurl = "https://mcp.linear.invalid/mcp"\nheaders = { "x-mcp-session-id" = "{{session_id}}" }\n\n[permission]\nallow = ["Bash(npm test)"]\n';
    put(join(p.home, GROK), rest);
    put(join(p.home, '.grok/hooks/guard.json'), { hooks: { PreToolUse: [GUARD] } });
    const before = tree(p.home);
    assert.deepEqual(connect('grok', p).map((change) => change.file), [join(p.home, GROK)]);
    assert.equal(text(join(p.home, GROK)), `${rest}\n${grokTable(p)}`);
    assert.deepEqual(Object.keys(tree(p.home)), Object.keys(before));
    assert.deepEqual(plan('grok', p), []);
    disconnect('grok', p);
    assert.deepEqual(tree(p.home), before);
  });
});

const MUSE = '.config/muse/settings.json';
const WEB = { web_fetch: { enabled: false } };
const TOOLS = { transport: 'stdio', ...FILES };
const museServer = (p: Paths): unknown => ({ transport: 'stdio', command: p.node, args: [p.app, 'mcp', '--agent', 'muse'], mode: 'optional' });
const museKit: Kit = {
  agent: 'muse',
  seed: { [MUSE]: { schema_version: 1, tools: WEB, mcp_servers: { files: TOOLS } } },
  broken: { [MUSE]: '{ "schema_version": 1, }\n' },
  ours: (p) => ({ [MUSE]: { schema_version: 1, mcp_servers: { 'agent-ctx': museServer(p) } } }),
  both: (p) => ({ [MUSE]: { schema_version: 1, tools: WEB, mcp_servers: { files: TOOLS, 'agent-ctx': museServer(p) } } }),
};

describe('muse', () => {
  suite(museKit);

  test('muse adds the schema version to a file without the key and takes the key out again', (t) => {
    for (const value of [{}, { tools: WEB }, { mcp_servers: {} }]) {
      const p = make(t);
      put(join(p.home, MUSE), value);
      connect('muse', p);
      assert.deepEqual(look(join(p.home, MUSE)), { schema_version: 1, ...value, mcp_servers: { 'agent-ctx': museServer(p) } });
      assert.equal(Object.keys(look(join(p.home, MUSE)) as object)[0], 'schema_version');
      disconnect('muse', p);
      assert.deepEqual(look(join(p.home, MUSE)), value);
    }
    const p = make(t);
    put(join(p.home, MUSE), { schema_version: 1 });
    connect('muse', p);
    disconnect('muse', p);
    assert.deepEqual(look(join(p.home, MUSE)), { schema_version: 1 });
  });

  test('muse leaves a file with another schema version alone', (t) => {
    for (const version of [2, '1', null]) {
      const p = make(t);
      put(join(p.home, MUSE), { schema_version: version, mcp_servers: {} });
      const before = tree(p.home);
      const changes = plan('muse', p);
      assert.equal(changes.length, 1);
      assert.equal(changes[0].after, changes[0].before);
      assert.match(changes[0].what, / has an unexpected layout and was left alone\. To connect by hand, add "agent-ctx": \{"transport":"stdio",.*"mode":"optional"\} under mcp_servers\.$/);
      apply(changes);
      assert.deepEqual(tree(p.home), before);
      assert.deepEqual(unplan('muse', p), []);
    }
  });

  test('muse keeps extra keys of a stdio entry and writes the entry as optional', (t) => {
    const p = make(t);
    put(join(p.home, MUSE), { schema_version: 1, mcp_servers: { 'agent-ctx': { transport: 'stdio', command: 'node', args: ['/old/agent-ctx.js', 'mcp', '--agent', 'muse'], env: { LEVEL: 'debug' }, mode: 'required' } } });
    connect('muse', p);
    assert.deepEqual(look(join(p.home, MUSE)), { schema_version: 1, mcp_servers: { 'agent-ctx': { ...(museServer(p) as object), env: { LEVEL: 'debug' } } } });
    assert.equal(fs.existsSync(join(p.home, '.muse')), false);
  });
});

const launched = (agent: Agent, p: Paths): { command: string; args: string[] } => ({ command: p.node, args: [p.app, 'mcp', '--agent', agent] });
const drawn = (value: unknown, lead: string): string => JSON.stringify(value, null, 2).split('\n').join(`\n${lead}`);

interface Spec { agent: Agent; file: string; other: Files; lead?: Files; tail?: Files; extra?: Files }

const SPECS: Spec[] = [
  { agent: 'copilot', file: '.copilot/mcp-config.json', lead: { type: 'local' }, tail: { tools: ['*'] }, other: { type: 'local', command: 'npx', args: ['@playwright/mcp@latest'], env: {}, tools: ['*'] } },
  { agent: 'kiro', file: '.kiro/settings/mcp.json', tail: { disabled: false }, other: { command: 'uvx', args: ['docs-server@latest'], env: { LOG_LEVEL: 'ERROR' }, disabled: false, autoApprove: ['search'] }, extra: { identityProvider: { issuer: 'https://idp.example.com', clientId: 'kiro-desk' } } },
  { agent: 'junie', file: '.junie/mcp/mcp.json', other: { command: 'npx', args: ['-y', '@upstash/context7-mcp'], env: { ENV_VAR: 'value' } } },
  { agent: 'cline', file: '.cline/data/settings/cline_mcp_settings.json', tail: { disabled: false, autoApprove: [] }, other: { command: 'node', args: ['/path/to/server.js'], env: { LEVEL: 'debug' }, disabled: false, autoApprove: [] } },
  { agent: 'warp', file: '.warp/.mcp.json', other: { command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem', '/path/to/allowed/files'] } },
  { agent: 'devin', file: '.config/devin/mcp_config.json', other: { command: 'node', args: ['/path/to/my-server.js'], env: {} } },
  { agent: 'droid', file: '.factory/mcp.json', lead: { type: 'stdio' }, tail: { disabled: false }, other: { command: 'npx', args: ['-y', '@playwright/mcp@latest'], disabled: false } },
];
const PILOT_EVENTS = ['userPromptSubmitted', 'postToolUse', 'agentStop'];
const pilotHooks = (lead: string, win = false): unknown => ({
  version: 1,
  hooks: Object.fromEntries(PILOT_EVENTS.map((event) => [event, [{ type: 'command', ...(win ? { powershell: `& ${lead} --agent copilot --event ${event}` } : { bash: `${lead} --agent copilot --event ${event}` }), timeoutSec: 5 }]])),
});
const kiroHooks = (lead: string): unknown => {
  const action = { type: 'command', command: `${lead} --agent kiro` };
  return { version: 'v1', hooks: [{ name: 'agent-ctx', trigger: 'UserPromptSubmit', action, timeout: 5 }, { name: 'agent-ctx-tool', trigger: 'PostToolUse', matcher: 'write', action, timeout: 5 }, { name: 'agent-ctx-stop', trigger: 'Stop', action, timeout: 5 }] };
};
const OWN_FILE: Partial<Record<Agent, [string, (lead: string) => unknown]>> = { copilot: ['.copilot/hooks/agent-ctx.json', (lead) => pilotHooks(lead)], kiro: ['.kiro/hooks/agent-ctx.json', kiroHooks] };
const TURN_FILE: Partial<Record<Agent, string>> = { devin: '.config/devin/config.json', droid: '.factory/hooks.json' };
const MATCHER: Partial<Record<Agent, string>> = { devin: '^exec$', droid: 'Create|Edit|Execute' };
const CHECK = { matcher: 'exec', hooks: [{ type: 'command', command: './scripts/check-command.sh', timeout: 10 }] };
const REMIND = { matcher: '', hooks: [{ type: 'command', command: './scripts/remind.sh' }] };
const entryOf = (spec: Spec, p: Paths): Files => ({ ...spec.lead, ...launched(spec.agent, p), ...spec.tail });
const turnOf = (agent: Agent, lead: string): Record<string, unknown[]> => {
  const group = { hooks: [{ type: 'command', command: `${lead} --agent ${agent}` }] };
  return { UserPromptSubmit: [group], PostToolUse: [{ matcher: MATCHER[agent], ...group }], Stop: [group] };
};
const turnFile = (agent: Agent, lead: string, more: Files = {}, stop: unknown[] = []): unknown => {
  const turn = turnOf(agent, lead);
  const hooks = { ...more, UserPromptSubmit: turn.UserPromptSubmit, PostToolUse: turn.PostToolUse, Stop: [...stop, ...turn.Stop] };
  return agent === 'devin' ? { hooks } : hooks;
};

function plainKit(spec: Spec): Kit {
  const { agent, file } = spec;
  const turn = TURN_FILE[agent];
  const kept = agent === 'devin' ? { read_config_from: { cursor: false }, hooks: { PreToolUse: [CHECK], Stop: [REMIND] } } : { hooksDisabled: false, PreToolUse: [CHECK], Stop: [REMIND] };
  const mixed = (p: Paths): unknown => {
    const hooks = turnFile(agent, `${p.node} ${beside(p.app)}`, { PreToolUse: [CHECK] }, [REMIND]) as Files;
    return agent === 'devin' ? { read_config_from: { cursor: false }, ...hooks } : { hooksDisabled: false, ...hooks };
  };
  const own = OWN_FILE[agent];
  const owned = (p: Paths, shown: string): Files => (own ? { [own[0]]: own[1](`${p.node} ${shown}`) } : {});
  return {
    agent,
    seed: { [file]: { ...spec.extra, mcpServers: { files: spec.other } }, ...(turn ? { [turn]: kept } : {}) },
    broken: { [file]: '{ "mcpServers": {', ...(turn ? { [turn]: '{ "Stop": [' } : {}), ...(own ? { [own[0]]: '{ "version": 1, "hooks": {' } : {}) },
    ours: (p, shown = beside(p.app)) => ({ [file]: { mcpServers: { 'agent-ctx': entryOf(spec, p) } }, ...(turn ? { [turn]: turnFile(agent, `${p.node} ${shown}`) } : {}), ...owned(p, shown) }),
    both: (p) => ({ [file]: { ...spec.extra, mcpServers: { files: spec.other, 'agent-ctx': entryOf(spec, p) } }, ...(turn ? { [turn]: mixed(p) } : {}), ...owned(p, beside(p.app)) }),
    own: own ? [own[0]] : [],
  };
}

const PLAIN = SPECS.map(plainKit);
const kitOf = (agent: Agent): Kit => PLAIN.find((kit) => kit.agent === agent) as Kit;

for (const kit of PLAIN) describe(kit.agent, () => suite(kit));

describe('plain entries', () => {
  test('each plain agent writes the entry form of the vendor page and the hook files of Devin and Droid alone', (t) => {
    const p = make(t);
    for (const kit of PLAIN) connect(kit.agent, p);
    const entry = (file: string): unknown => (look(join(p.home, file)) as { mcpServers: Files }).mcpServers['agent-ctx'];
    const server = { command: NODE, args: [APP, 'mcp', '--agent'] };
    assert.deepEqual(SPECS.map((spec) => [spec.file, JSON.stringify(entry(spec.file))]), [
      ['.copilot/mcp-config.json', JSON.stringify({ type: 'local', command: NODE, args: [...server.args, 'copilot'], tools: ['*'] })],
      ['.kiro/settings/mcp.json', JSON.stringify({ command: NODE, args: [...server.args, 'kiro'], disabled: false })],
      ['.junie/mcp/mcp.json', JSON.stringify({ command: NODE, args: [...server.args, 'junie'] })],
      ['.cline/data/settings/cline_mcp_settings.json', JSON.stringify({ command: NODE, args: [...server.args, 'cline'], disabled: false, autoApprove: [] })],
      ['.warp/.mcp.json', JSON.stringify({ command: NODE, args: [...server.args, 'warp'] })],
      ['.config/devin/mcp_config.json', JSON.stringify({ command: NODE, args: [...server.args, 'devin'] })],
      ['.factory/mcp.json', JSON.stringify({ type: 'stdio', command: NODE, args: [...server.args, 'droid'], disabled: false })],
    ]);
    assert.deepEqual(Object.keys(tree(p.home)).sort(), [...SPECS.map((spec) => spec.file), '.config/devin/config.json', '.factory/hooks.json', '.copilot/hooks/agent-ctx.json', '.kiro/hooks/agent-ctx.json'].sort());
    assert.equal(text(join(p.home, '.copilot/hooks/agent-ctx.json')), `${JSON.stringify(pilotHooks(`${NODE} ${beside(APP)}`), null, 2)}\n`);
    assert.equal(text(join(p.home, '.kiro/hooks/agent-ctx.json')), `${JSON.stringify(kiroHooks(`${NODE} ${beside(APP)}`), null, 2)}\n`);
    assert.equal(text(join(p.home, '.factory/hooks.json')), `${JSON.stringify(turnOf('droid', `${NODE} ${beside(APP)}`), null, 2)}\n`);
    assert.equal(text(join(p.home, '.config/devin/config.json')), `${JSON.stringify({ hooks: turnOf('devin', `${NODE} ${beside(APP)}`) }, null, 2)}\n`);
  });

  test('a plain entry keeps the fields a person changed and takes only the command and the arguments', (t) => {
    const rows: [Agent, string, Files][] = [
      ['copilot', '.copilot/mcp-config.json', { type: 'stdio', command: 'node', args: ['/old/agent-ctx.js', 'mcp', '--agent', 'copilot'], env: { LEVEL: 'debug' }, tools: ['recall'] }],
      ['kiro', '.kiro/settings/mcp.json', { command: 'node', args: ['/old/agent-ctx.js', 'mcp', '--agent', 'kiro'], disabled: true, autoApprove: ['recall'] }],
      ['cline', '.cline/data/settings/cline_mcp_settings.json', { command: '/old/agent-ctx', args: ['mcp', '--agent', 'cline'], disabled: true, autoApprove: ['recall', 'checkpoint'] }],
      ['droid', '.factory/mcp.json', { command: 'node', args: ['/old/agent-ctx.js', 'mcp', '--agent', 'droid'], disabledTools: ['event'] }],
    ];
    for (const [agent, file, now] of rows) {
      const p = make(t);
      put(join(p.home, file), { mcpServers: { 'agent-ctx': now } });
      const [change] = connect(agent, p);
      assert.equal(change.what, `The server agent-ctx is updated in ${join(p.home, file)} for the program path ${APP}.`);
      assert.deepEqual(look(join(p.home, file)), { mcpServers: { 'agent-ctx': { ...now, ...launched(agent, p) } } }, agent);
      assert.deepEqual(plan(agent, p).filter((one) => one.file === join(p.home, file)), [], agent);
      const remote = { mcpServers: { 'agent-ctx': { type: 'http', url: 'https://agent-ctx.invalid/mcp' } } };
      put(join(p.home, file), remote);
      assert.match(connect(agent, p)[0].what, / has a connection named agent-ctx to another place and was left alone\. To connect by hand, add /);
      const left = unplan(agent, p).filter((one) => one.file === join(p.home, file));
      assert.deepEqual([look(join(p.home, file)), left.length, left[0]?.after === left[0]?.before], [remote, 1, true], agent);
      assert.match(left[0].what, / has a connection named agent-ctx to another place and was left alone\. To disconnect by hand, /);
    }
  });

  test('a plain agent keeps the spacing and the numbers of a hand written file and leaves a file with comments alone', (t) => {
    const tail = '\n},\n  "identityProvider": {"issuer": "https://idp.example.com", "ratio": 1.0, "serial": 12345678901234567890}}\n';
    const hand = `{"mcpServers": {\n   "files": {"command": "npx", "args": ["-y", "files-server"]}${tail}`;
    for (const spec of SPECS) {
      const p = make(t);
      const file = join(p.home, spec.file);
      put(file, hand);
      connect(spec.agent, p);
      assert.equal(text(file).startsWith('{"mcpServers": {\n   "files": {"command": "npx", "args": ["-y", "files-server"]},\n   "agent-ctx": {\n'), true, text(file));
      assert.equal(text(file).endsWith(`   }${tail}`), true, text(file));
      assert.deepEqual((JSON.parse(text(file)) as { mcpServers: Files }).mcpServers['agent-ctx'], entryOf(spec, p));
      assert.deepEqual(plan(spec.agent, p), [], spec.agent);
      disconnect(spec.agent, p);
      assert.equal(text(file), hand, spec.agent);
      for (const [body, why] of [[`// my servers\n${hand}`, 'is not strict JSON'], ['[]\n', 'has an unexpected layout'], ['{ "mcpServers": [] }\n', 'has an unexpected layout']]) {
        put(file, body);
        const [change] = plan(spec.agent, p);
        assert.equal(change.what.startsWith(`${file} ${why} and was left alone. To connect by hand, add "agent-ctx": `), true, change.what);
        assert.equal(change.after, body);
      }
    }
  });

  test('Devin has the settings folder of each platform', (t) => {
    const p = make(t);
    const files = (platform: Paths['platform']): string[] => plan('devin', { ...p, platform }).map((change) => change.file);
    const roam = join(p.home, 'Roam');
    assert.deepEqual(files('linux'), [join(p.home, '.config/devin/mcp_config.json'), join(p.home, '.config/devin/config.json')]);
    assert.deepEqual(env('APPDATA', undefined, () => files('win32')), [join(p.home, 'AppData/Roaming/devin/mcp_config.json'), join(p.home, 'AppData/Roaming/devin/config.json')]);
    assert.deepEqual(env('APPDATA', roam, () => files('win32')), [join(roam, 'devin/mcp_config.json'), join(roam, 'devin/config.json')]);
    assert.deepEqual(env('APPDATA', roam, () => files('darwin')), files('linux'));
    fs.mkdirSync(join(roam, 'devin'), { recursive: true });
    assert.deepEqual(env('APPDATA', roam, () => [detect({ ...p, platform: 'win32' }), detect(p)]), [['devin'], []]);
  });

  test('every event of the Devin and Droid hooks and every tool of each matcher is read by the hook', (t) => {
    const p = make(t);
    const tools: Record<string, string[]> = { devin: ['exec'], droid: ['Create', 'Edit', 'Execute'] };
    for (const agent of ['devin', 'droid'] as const) {
      connect(agent, p);
      const file = look(join(p.home, TURN_FILE[agent] ?? '')) as { hooks?: Record<string, { matcher?: string; hooks: { command: string }[] }[]> };
      const hooks = file.hooks ?? (file as unknown as NonNullable<typeof file.hooks>);
      assert.deepEqual(Object.keys(hooks), ['UserPromptSubmit', 'PostToolUse', 'Stop']);
      const stdin = (event: string, tool: string): string => JSON.stringify({ hook_event_name: event, session_id: 's-1', cwd: '/work/app', prompt: 'Add the gust filter', tool_name: tool, tool_input: { command: 'npm test', file_path: '/work/app/a.ts' } });
      for (const [event, groups] of Object.entries(hooks)) {
        assert.deepEqual(groups.map((group) => group.hooks.map((hook) => hook.command)), [[`${NODE} ${beside(APP)} --agent ${agent}`]], event);
        assert.deepEqual(groups.map((group) => group.matcher), [event === 'PostToolUse' ? MATCHER[agent] : undefined], event);
        for (const tool of tools[agent]) {
          assert.equal(new RegExp(agent === 'devin' ? MATCHER.devin ?? '' : `^(${MATCHER.droid})$`).test(tool), true, tool);
          assert.equal(read(agent, stdin(event, tool))?.host, agent, `${event} ${tool}`);
        }
      }
      for (const tool of ['read', 'Read', 'grep', 'ApplyPatch', 'executor']) assert.equal(read(agent, stdin('PostToolUse', tool)), null, tool);
    }
  });

  test('every hook of the own files of GitHub Copilot and Kiro is read by the hook as the planned event', (t) => {
    const p = make(t);
    connect('copilot', p);
    connect('kiro', p);
    const pilot = look(join(p.home, '.copilot/hooks/agent-ctx.json')) as { hooks: Record<string, { bash: string }[]> };
    const want: Record<string, string> = { userPromptSubmitted: 'UserPromptSubmit', postToolUse: 'PostToolUse', agentStop: 'Stop' };
    for (const [event, [one]] of Object.entries(pilot.hooks)) {
      const words = one.bash.split(' ');
      assert.deepEqual(words.slice(-4), ['--agent', 'copilot', '--event', event]);
      const stdin = JSON.stringify({ sessionId: 'p-1', timestamp: 1, cwd: '/work/app', prompt: 'Add the gust filter', toolName: 'bash', toolArgs: { command: 'npm test' } });
      assert.equal(read('copilot', stdin, words.at(-1))?.event, want[event], event);
    }
    const listed = (look(join(p.home, '.kiro/hooks/agent-ctx.json')) as { hooks: { trigger: string; matcher?: string; action: { command: string } }[] }).hooks;
    assert.deepEqual(listed.map((hook) => [hook.trigger, hook.matcher ?? '']), [['UserPromptSubmit', ''], ['PostToolUse', 'write'], ['Stop', '']]);
    for (const hook of listed) {
      assert.equal(hook.action.command.endsWith(' --agent kiro'), true);
      const stdin = JSON.stringify({ hook_event_name: hook.trigger, cwd: '/work/app', session_id: 'k-1', prompt: 'Add the gust filter', tool_name: 'fs_write', tool_input: { path: '/work/app/a.ts' } });
      assert.equal(read('kiro', stdin)?.event, hook.trigger, hook.trigger);
    }
  });

  test('an own hook file with hooks of another program is left alone at an install and at an uninstall', (t) => {
    for (const [agent, file, body] of [
      ['copilot', '.copilot/hooks/agent-ctx.json', { version: 1, hooks: { agentStop: [{ type: 'command', bash: './notify.sh', timeoutSec: 5 }] } }],
      ['copilot', '.copilot/hooks/agent-ctx.json', { version: 1, hooks: { agentStop: [{ type: 'command', bash: `${NODE} ${beside(APP)} --agent copilot --event agentStop` }, { type: 'command', bash: './notify.sh' }] } }],
      ['kiro', '.kiro/hooks/agent-ctx.json', { version: 'v1', hooks: [{ name: 'lint', trigger: 'Stop', action: { type: 'command', command: 'npm run lint' } }] }],
      ['kiro', '.kiro/hooks/agent-ctx.json', { version: 'v1', hooks: [] }],
      ['kiro', '.kiro/hooks/agent-ctx.json', { version: 'v1', hooks: [{ name: 'agent-ctx', trigger: 'Stop', action: { type: 'agent', prompt: 'Summarize' } }] }],
    ] as [Agent, string, unknown][]) {
      const p = make(t);
      put(join(p.home, file), body);
      const before = tree(p.home);
      const change = plan(agent, p).find((one) => one.file === join(p.home, file));
      assert.equal(change?.after, change?.before);
      assert.equal(change?.what.startsWith(`${join(p.home, file)} has hooks of another program and was left alone. To connect by hand, add {`), true, change?.what);
      apply(plan(agent, p));
      apply(unplan(agent, p));
      assert.deepEqual(text(join(p.home, file)), before[file]);
    }
  });

  test('the own hook files and the hooks folders made by the install are removed at an uninstall', (t) => {
    const p = noting(t, make(t));
    fs.mkdirSync(join(p.home, '.copilot', 'hooks'), { recursive: true });
    fs.mkdirSync(join(p.home, '.kiro'), { recursive: true });
    const before = tree(p.home);
    connect('copilot', p);
    connect('kiro', p);
    assert.deepEqual(look(join(p.home, '.kiro/hooks/agent-ctx.json')), kiroHooks(`${NODE} ${beside(APP)}`));
    const gone = [...disconnect('copilot', p), ...disconnect('kiro', p)].map((change) => change.what);
    assert.ok(gone.includes(`${join(p.home, '.copilot/hooks/agent-ctx.json')} contained only agent-ctx entries and is removed.`), gone.join('\n'));
    assert.ok(gone.includes(`The folder ${join(p.home, '.kiro/hooks')} is removed, because no file is left in the folder.`), gone.join('\n'));
    assert.deepEqual([tree(p.home), fs.existsSync(join(p.home, '.copilot', 'hooks')), fs.existsSync(join(p.home, '.kiro', 'hooks'))], [before, true, false]);
  });

  test('GitHub Copilot on Windows gets each hook as a powershell command', (t) => {
    const p = { ...make(t), platform: 'win32' as const };
    const changes = env('APPDATA', undefined, () => connect('copilot', p));
    assert.deepEqual(changes.map((change) => relative(p.home, change.file)), ['.copilot/mcp-config.json', '.copilot/hooks/agent-ctx.json']);
    assert.deepEqual(look(join(p.home, '.copilot/hooks/agent-ctx.json')), pilotHooks(`${NODE} ${win32.join(win32.dirname(APP), 'hook.mjs')}`, true));
    assert.deepEqual(env('APPDATA', undefined, () => plan('copilot', p)), []);
    env('APPDATA', undefined, () => disconnect('copilot', p));
    assert.deepEqual(tree(p.home), {});
  });

  test('Droid hooks are left alone where an entry would turn off hooks of the person', (t) => {
    const hooks = (p: Paths): string => join(p.home, '.factory/hooks.json');
    const hand = / and was left alone\. To connect by hand, add \{"hooks":\[\{"type":"command","command":"[^"]+ --agent droid"\}\]\} under UserPromptSubmit, PostToolUse and Stop\.$/;
    const older = make(t);
    put(join(older.home, '.factory/hooks/hooks.json'), { Stop: [REMIND] });
    const first = connect('droid', older);
    assert.deepEqual(first.map((change) => change.file), [join(older.home, '.factory/mcp.json'), hooks(older)]);
    assert.equal(first[1].what.startsWith(`${hooks(older)} is absent while the older file ${join(older.home, '.factory/hooks/hooks.json')} is in use and was left alone.`), true, first[1].what);
    assert.match(first[1].what, hand);
    assert.deepEqual([first[1].before, first[1].after, fs.existsSync(hooks(older)), connected('droid', older)], [null, null, false, false]);
    const rows: [unknown, unknown, string][] = [
      [{ hooks: { UserPromptSubmit: [REMIND] } }, undefined, 'has priority over the hooks for UserPromptSubmit in '],
      [{ model: 'm', hooks: { Stop: [], PostToolUse: [CHECK] } }, { PreToolUse: [CHECK] }, 'has priority over the hooks for PostToolUse and Stop in '],
      ['{ "hooks": { // mine\n } }', { Stop: [REMIND] }, 'lies beside '],
    ];
    for (const [settings, now, why] of rows) {
      const p = make(t);
      put(join(p.home, '.factory/settings.json'), settings);
      if (now) put(hooks(p), now);
      const before = tree(p.home);
      const changes = connect('droid', p);
      assert.equal(changes[1].what.startsWith(`${hooks(p)} ${why}${join(p.home, '.factory/settings.json')}`), true, changes[1].what);
      assert.match(changes[1].what, hand);
      assert.deepEqual(tree(p.home), { ...before, '.factory/mcp.json': text(join(p.home, '.factory/mcp.json')) });
      disconnect('droid', p);
      assert.deepEqual(tree(p.home), before);
    }
    const free: [unknown, unknown][] = [[{ hooks: { PreToolUse: [CHECK] } }, undefined], [{ hooks: { Stop: [REMIND] } }, { UserPromptSubmit: [], PostToolUse: [], Stop: [] }], ['{ "model": "m", // mine\n }', undefined]];
    for (const [settings, now] of free) {
      const p = make(t);
      put(join(p.home, '.factory/settings.json'), settings);
      if (now) put(hooks(p), now);
      connect('droid', p);
      assert.deepEqual(look(hooks(p)), turnFile('droid', `${NODE} ${beside(APP)}`));
      assert.deepEqual([plan('droid', p), connected('droid', p)], [[], true]);
    }
  });
});

const ZED = '.config/zed/settings.json';
const ZED_TEXT = [
  '// Zed settings',
  '//',
  '// For information on how to configure Zed, see the Zed',
  '// documentation: https://zed.dev/docs/configuring-zed',
  '{',
  '  "ui_font_size": 16, // points',
  '  "theme": {',
  '    "mode": "system", /* light or dark */',
  '    "light": "One { Light // day",',
  '  },',
  '  "context_servers": {',
  '    "local-mcp-server": {',
  '      "command": "some-command",',
  '      "args": ["arg-1", "arg-2"],',
  '      "env": {}',
  '    }',
  '  },',
  '}',
  '',
].join('\n');
const zedEntry = (p: Paths): Files => ({ ...launched('zed', p), env: {} });
const zedKit: Kit = {
  agent: 'zed',
  seed: { [ZED]: ZED_TEXT },
  broken: { [ZED]: '// Zed settings\n{\n  "theme": "One Dark"\n' },
  ours: (p) => ({ [ZED]: { context_servers: { 'agent-ctx': zedEntry(p) } } }),
  both: (p) => ({ [ZED]: ZED_TEXT.replace('      "env": {}\n    }\n', `      "env": {}\n    },\n    "agent-ctx": ${drawn(zedEntry(p), '    ')}\n`) }),
};

const AMP = '.config/amp/settings.json';
const AMP_TEXT = [
  '{',
  '  // every setting has the amp. prefix',
  '  "amp.notifications.enabled": true,',
  '  "amp.mcpServers": {',
  '    "playwright": {',
  '      "command": "npx",',
  '      "args": ["-y", "@playwright/mcp@latest", "--headless"]',
  '    }',
  '  }',
  '}',
  '',
].join('\n');
const ampKit: Kit = {
  agent: 'amp',
  seed: { [AMP]: AMP_TEXT },
  broken: { [AMP]: '{\n  "amp.mcpServers": [\n}\n' },
  ours: (p) => ({ [AMP]: { 'amp.mcpServers': { 'agent-ctx': launched('amp', p) } } }),
  both: (p) => ({ [AMP]: AMP_TEXT.replace('"--headless"]\n    }\n', `"--headless"]\n    },\n    "agent-ctx": ${drawn(launched('amp', p), '    ')}\n`) }),
};

const GOOSE = '.config/goose/config.yaml';
const GOOSE_TEXT = [
  '# Model Configuration',
  'active_provider: anthropic',
  'providers:',
  '  anthropic:',
  '    enabled: true',
  '    model: claude-sonnet-4-5-20250929',
  '    configured: true',
  'GOOSE_TEMPERATURE: 0.7',
  '',
  '# Extensions Configuration',
  'extensions:',
  '  developer:',
  '    bundled: true',
  '    enabled: true',
  '    name: developer',
  '    timeout: 300',
  '    type: builtin',
  '  ',
  '  filesystem:',
  '    type: stdio',
  '    name: filesystem',
  '    enabled: true',
  '    cmd: npx',
  '    args: ["-y", "@modelcontextprotocol/server-filesystem", "/tmp"]',
  '    env_keys: []',
  '    envs: {}',
  '    timeout: 300',
  '',
  '# Observability',
  'otel_exporter_otlp_timeout: 20000',
  '',
].join('\n');
const gooseBlock = (p: Paths): string => `  agent-ctx:\n    type: stdio\n    name: agent-ctx\n    enabled: true\n    cmd: "${p.node}"\n    args: ["${p.app}", "mcp", "--agent", "goose"]\n    env_keys: []\n    envs: {}\n    timeout: 300\n`;
const gooseKit: Kit = {
  agent: 'goose',
  seed: { [GOOSE]: GOOSE_TEXT },
  broken: { [GOOSE]: 'extensions: [developer\n' },
  ours: (p) => ({ [GOOSE]: `extensions:\n${gooseBlock(p)}` }),
  both: (p) => ({ [GOOSE]: GOOSE_TEXT.replace('    timeout: 300\n\n# Observability', `    timeout: 300\n${gooseBlock(p)}\n# Observability`) }),
};

const VIBE = '.vibe/config.toml';
const VIBE_TEXT = [
  'active_model = "devstral-2"',
  '',
  '[[mcp_servers]]',
  'name = "linear"',
  'transport = "streamable-http"',
  'url = "https://mcp.linear.app/mcp"',
  '',
  '[mcp_servers.auth]',
  'type = "oauth"',
  'scopes = []',
  '',
  '[[mcp_servers]]',
  'name = "fetch_server"',
  'transport = "stdio"',
  'command = "uvx"',
  'args = ["mcp-server-fetch"]',
  'env = { "DEBUG" = "1", "LOG_LEVEL" = "info" }',
  '',
].join('\n');
const VIBE_HOOKS = '.vibe/hooks.toml';
const VIBE_HOOKS_TEXT = ['[[hooks]]', 'name = "deny-rm-rf"', 'type = "pre_tool"', 'match = "bash"', 'command = "uv run python /path/to/guard-bash"', 'timeout = 60.0', ''].join('\n');
const VIBE_TYPES = [['agent-ctx', 'pre_agent'], ['agent-ctx-start', 'session_start'], ['agent-ctx-tool', 'post_tool'], ['agent-ctx-reply', 'post_agent']];
const vibeHooks = (p: Paths, shown = beside(p.app)): string => VIBE_TYPES.map(([name, type]) => `[[hooks]]\nname = "${name}"\ntype = "${type}"\ncommand = ${JSON.stringify(`${p.node} ${shown} --agent vibe`)}\n`).join('\n');
const vibeTable = (p: Paths): string => `[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "${p.node}"\nargs = ["${p.app}", "mcp", "--agent", "vibe"]\n`;
const vibeKit: Kit = {
  agent: 'vibe',
  seed: { [VIBE]: VIBE_TEXT, [VIBE_HOOKS]: VIBE_HOOKS_TEXT },
  broken: { [VIBE]: 'active_model = "devstral-2\nmcp_servers = []\n', [VIBE_HOOKS]: '[[hooks]]\nname = "deny-rm-rf\ntype = "pre_tool"\n' },
  ours: (p, shown) => ({ [VIBE]: vibeTable(p), [VIBE_HOOKS]: vibeHooks(p, shown) }),
  both: (p) => ({ [VIBE]: `${VIBE_TEXT}\n${vibeTable(p)}`, [VIBE_HOOKS]: `${VIBE_HOOKS_TEXT}\n${vibeHooks(p)}` }),
};

const LATER: Kit[] = [...PLAIN, zedKit, ampKit, gooseKit, vibeKit];

describe('zed', () => {
  suite(zedKit);

  test('zed keeps every comment and every trailing comma and gives each byte back', (t) => {
    const p = make(t);
    put(join(p.home, ZED), ZED_TEXT.replace('  "context_servers": {\n    "local-mcp-server": {\n      "command": "some-command",\n      "args": ["arg-1", "arg-2"],\n      "env": {}\n    }\n  },\n', ''));
    const before = text(join(p.home, ZED));
    const [change] = connect('zed', p);
    assert.equal(change.what, `The server agent-ctx is added to ${join(p.home, ZED)}.`);
    assert.equal(text(join(p.home, ZED)), before.replace('  },\n}\n', `  },\n  "context_servers": {\n    "agent-ctx": ${drawn(zedEntry(p), '    ')}\n  },\n}\n`));
    assert.deepEqual(plan('zed', p), []);
    disconnect('zed', p);
    assert.equal(text(join(p.home, ZED)), before);
    for (const empty of ['{}', '{}\n', '{ }\n', '{\n  "context_servers": {}\n}\n', '{\r\n  "context_servers": {\r\n  },\r\n}\r\n']) {
      const q = make(t);
      put(join(q.home, ZED), empty);
      connect('zed', q);
      assert.equal(text(join(q.home, ZED)).includes(`"agent-ctx": ${drawn(zedEntry(q), '    ').replaceAll('\n', empty.includes('\r') ? '\r\n' : '\n')}`), true, empty);
      assert.deepEqual(plan('zed', q), [], empty);
      disconnect('zed', q);
      assert.equal(text(join(q.home, ZED)), empty, JSON.stringify(empty));
    }
  });

  test('zed has the settings file of each platform', (t) => {
    const p = make(t);
    const file = (platform: Paths['platform']): string => plan('zed', { ...p, platform })[0].file;
    assert.deepEqual([file('darwin'), file('linux')], [join(p.home, ZED), join(p.home, ZED)]);
    assert.equal(env('APPDATA', undefined, () => file('win32')), join(p.home, 'AppData/Roaming/Zed/settings.json'));
    assert.equal(env('APPDATA', join(p.home, 'Roam'), () => file('win32')), join(p.home, 'Roam/Zed/settings.json'));
  });
});

describe('amp', () => {
  suite(ampKit);

  test('amp takes the one settings file that is there and leaves two files alone', (t) => {
    const p = make(t);
    const noted = join(p.home, '.config/amp/settings.jsonc');
    put(noted, AMP_TEXT);
    assert.deepEqual(connect('amp', p).map((change) => change.file), [noted]);
    assert.equal(text(noted), ampKit.both(p)[AMP]);
    assert.equal(fs.existsSync(join(p.home, AMP)), false);
    assert.deepEqual([plan('amp', p), connected('amp', p)], [[], true]);
    put(join(p.home, AMP), '{}\n');
    put(noted, AMP_TEXT);
    const before = tree(p.home);
    const [change] = connect('amp', p);
    assert.equal(change.what, `${join(p.home, AMP)} lies beside ${noted} with no stated order and was left alone. To connect by hand, add "agent-ctx": ${JSON.stringify(launched('amp', p))} under amp.mcpServers.`);
    assert.deepEqual(tree(p.home), before);
    put(noted, ampKit.both(p)[AMP]);
    assert.deepEqual(disconnect('amp', p).map((one) => one.file), [noted]);
    assert.deepEqual(tree(p.home), before);
  });
});

describe('goose', () => {
  suite(gooseKit);

  test('goose reads an entry in the form of the goose program and has the settings file of each platform', (t) => {
    const p = make(t);
    const saved = `extensions:\n  agent-ctx:\n    args:\n    - ${p.app}\n    - mcp\n    - --agent\n    - goose\n    cmd: ${p.node}\n    enabled: false\n    name: agent-ctx\n    type: stdio\nGOOSE_MODE: auto\n`;
    put(join(p.home, GOOSE), saved);
    assert.deepEqual([plan('goose', p), connected('goose', p)], [[], true]);
    const [change] = connect('goose', { ...p, app: MOVED });
    assert.equal(change.what, `The extension agent-ctx is updated in ${join(p.home, GOOSE)} for the program path ${MOVED}.`);
    assert.equal(text(join(p.home, GOOSE)), `extensions:\n  agent-ctx:\n    args: ["${MOVED}", "mcp", "--agent", "goose"]\n    cmd: ${p.node}\n    enabled: false\n    name: agent-ctx\n    type: stdio\nGOOSE_MODE: auto\n`);
    disconnect('goose', p);
    assert.equal(text(join(p.home, GOOSE)), 'extensions: {}\nGOOSE_MODE: auto\n');
    const file = (platform: Paths['platform']): string => plan('goose', { ...p, platform })[0].file;
    assert.equal(file('linux'), join(p.home, GOOSE));
    assert.equal(env('APPDATA', undefined, () => file('win32')), join(p.home, 'AppData/Roaming/Block/goose/config/config.yaml'));
  });

  test('goose gets the key at the end of a file without extensions and gives a file with no last line end back', (t) => {
    for (const first of ['GOOSE_MODE: auto\n', 'GOOSE_MODE: auto', '# my goose\n', 'extensions:\nGOOSE_MODE: auto\n']) {
      const p = make(t);
      put(join(p.home, GOOSE), first);
      connect('goose', p);
      assert.equal(text(join(p.home, GOOSE)).includes(`extensions:\n${gooseBlock(p)}`), true, first);
      assert.deepEqual(plan('goose', p), []);
      disconnect('goose', p);
      assert.equal(text(join(p.home, GOOSE)), first, first);
    }
  });
});

describe('vibe', () => {
  suite(vibeKit);

  test('vibe removes the whole table of ours with every sub table and keeps the tables of other servers', (t) => {
    const p = make(t);
    const mine = '[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "node"\nargs = ["/old/agent-ctx.js", "mcp", "--agent", "vibe"]\nstartup_timeout_sec = 20\n\n[mcp_servers.env]\nLEVEL = "debug"\n';
    const rest = '\n[[mcp_servers]]\nname = "fetch_server"\ntransport = "stdio"\ncommand = "uvx"\n\n[mcp_servers.env]\nDEBUG = "1"\n\n[tools.bash]\npermission = "ask"\n';
    put(join(p.home, VIBE), `${mine}${rest}`);
    const [change] = connect('vibe', p);
    assert.equal(change.what, `The agent-ctx table of mcp_servers is updated in ${join(p.home, VIBE)} for the program path ${APP}.`);
    assert.equal(text(join(p.home, VIBE)), `[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "${NODE}"\nargs = ["${APP}", "mcp", "--agent", "vibe"]\nstartup_timeout_sec = 20\n\n[mcp_servers.env]\nLEVEL = "debug"\n${rest}`);
    assert.deepEqual(plan('vibe', p), []);
    disconnect('vibe', p);
    assert.equal(text(join(p.home, VIBE)), rest);
  });

  test('vibe leaves a list in one line and a plain table alone and says how to add the server', (t) => {
    for (const body of ['mcp_servers = ["fetch_server"]\n', '[mcp_servers]\nfetch = "uvx"\n', '[mcp_servers.fetch]\ncommand = "uvx"\n', `${vibeTable({ home: '', app: '/a', node: '/n', platform: 'darwin' })}\n${vibeTable({ home: '', app: '/b', node: '/n', platform: 'darwin' })}`]) {
      const p = make(t);
      put(join(p.home, VIBE), body);
      const [change] = plan('vibe', p);
      assert.equal(change.what, `${join(p.home, VIBE)} has mcp_servers in a form unsafe for a text edit and was left alone. To connect by hand, add a server with name = "agent-ctx", transport = "stdio", command = "${NODE}" and args = ["${APP}", "mcp", "--agent", "vibe"] to mcp_servers.`);
      assert.equal(change.after, body);
      assert.equal(unplan('vibe', p).length, body.includes('agent-ctx') ? 1 : 0, body);
    }
  });

  test('vibe leaves a file alone where the new table would not be read back', (t) => {
    const p = make(t);
    const body = 'active_model = "devstral-2"\nnotes = \"\"\"\nnever closed\n';
    put(join(p.home, VIBE), body);
    const [change] = plan('vibe', p);
    assert.equal(change.what.startsWith(`${join(p.home, VIBE)} is not TOML and was left alone. To connect by hand, add a server with `), true, change.what);
    assert.equal(change.after, body);
    apply([change]);
    assert.deepEqual([text(join(p.home, VIBE)), tree(p.home, true), unplan('vibe', p)], [body, {}, []]);
  });
});

const OPEN = '.config/opencode/opencode.json';
const OPEN_TEXT = [
  '{',
  '  "$schema": "https://opencode.ai/config.json",',
  '  // servers for every project',
  '  "mcp": {',
  '    "servers": {',
  '      "everything": {',
  '        "type": "local",',
  '        "command": ["npx", "-y", "@modelcontextprotocol/server-everything"],',
  '      },',
  '    },',
  '  },',
  '}',
  '',
].join('\n');
const openEntry = (p: Paths): Files => ({ type: 'local', command: [p.node, p.app, 'mcp', '--agent', 'opencode'] });
const openFirst = (p: Paths): Files => ({ ...openEntry(p), enabled: true });
const openTyped = (p: Paths): string => `run opencode mcp add agent-ctx --global -- ${p.node} ${p.app} mcp --agent opencode`;
const openBoth = (p: Paths): string => `add "agent-ctx": ${JSON.stringify(openFirst(p))} under mcp for OpenCode 1 or "agent-ctx": ${JSON.stringify(openEntry(p))} under mcp.servers for OpenCode 2`;

function programAt(dir: string, name: string, body: string): string {
  const file = join(dir, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, `#!/bin/sh\n${body}\n`);
  fs.chmodSync(file, 0o755);
  return file;
}

const opencodeAt = (dir: string, body: string): string => programAt(dir, 'opencode', body);

describe('opencode', () => {
  test('opencode with no version and no certain entry form is left alone with one line that names the entry of each version and no command', (t) => {
    const rows: [string, string | null][] = [
      ['a folder with no settings file', null],
      ['a file with no servers', '{\n  "$schema": "https://opencode.ai/config.json",\n  "theme": "system"\n}\n'],
      ['a file in the older form', '{\n  "mcp": {\n    "everything": { "type": "local", "command": ["npx", "-y", "server-everything"], "enabled": true }\n  }\n}\n'],
      ['an older server with the name servers', '{ "mcp": { "servers": { "type": "local", "command": ["npx"] } } }\n'],
      ['a file that is no JSON', '{ "mcp": { "servers": {\n'],
    ];
    for (const [name, body] of rows) {
      const p = make(t);
      fs.mkdirSync(join(p.home, '.config/opencode'), { recursive: true });
      if (body !== null) put(join(p.home, OPEN), body);
      const before = tree(p.home);
      const changes = connect('opencode', p);
      assert.deepEqual(changes, [{ file: join(p.home, OPEN), what: `${join(p.home, OPEN)} has no certain entry form for the OpenCode version on this computer and was left alone. To connect by hand, ${openBoth(p)}.`, before: body, after: body }], name);
      assert.equal(changes[0].what.includes('opencode mcp add'), false, name);
      assert.deepEqual([tree(p.home), tree(p.home, true), connected('opencode', p), unplan('opencode', p)], [before, {}, false, []], name);
    }
  });

  test('OpenCode 1 at ~/.opencode/bin gets the entry of version 1 under mcp, keeps every comment and gives each byte back', (t) => {
    const p = make(t);
    const bin = join(p.home, '.opencode', 'bin');
    opencodeAt(bin, `printf '%s\\n' "$*" > '${join(p.home, 'asked')}'\necho 1.19.6`);
    const body = '{\n  "$schema": "https://opencode.ai/config.json",\n  // servers for every project\n  "mcp": {\n    "context7": { "type": "remote", "url": "https://mcp.context7.com/mcp" },\n  },\n}\n';
    const file = join(p.home, '.config/opencode/opencode.jsonc');
    put(file, body);
    const [change] = connect('opencode', p);
    assert.equal(change.what, `The server agent-ctx is added to ${file}.`);
    assert.equal(text(join(p.home, 'asked')), '--version\n');
    assert.deepEqual(relaxed(text(file)), { $schema: 'https://opencode.ai/config.json', mcp: { context7: { type: 'remote', url: 'https://mcp.context7.com/mcp' }, 'agent-ctx': openFirst(p) } });
    assert.equal(text(file).includes('  // servers for every project\n  "mcp": {\n    "context7": '), true, text(file));
    assert.deepEqual([plan('opencode', p), connected('opencode', p)], [[], true]);
    assert.equal(connect('opencode', { ...p, app: MOVED })[0].what, `The server agent-ctx is updated in ${file} for the program path ${MOVED}.`);
    assert.deepEqual((relaxed(text(file)) as { mcp: Files }).mcp['agent-ctx'], openFirst({ ...p, app: MOVED }));
    assert.deepEqual(disconnect('opencode', p).map((one) => one.what), [`The server agent-ctx is removed from ${file}.`]);
    assert.equal(text(file), body);
    assert.deepEqual(unplan('opencode', p), []);
    put(file, { mcp: { 'agent-ctx': { type: 'local', command: ['node', '/old/agent-ctx.js', 'mcp', '--agent', 'opencode'], enabled: false, timeout: 9000 } } });
    connect('opencode', p);
    assert.deepEqual(look(file), { mcp: { 'agent-ctx': { ...openFirst(p), enabled: false, timeout: 9000 } } });
    const fresh = make(t);
    opencodeAt(join(fresh.home, '.opencode', 'bin'), 'echo 1.19.6');
    fs.mkdirSync(join(fresh.home, '.config/opencode'), { recursive: true });
    const before = tree(fresh.home);
    assert.equal(connect('opencode', fresh)[0].what, `${join(fresh.home, OPEN)} is created with the server agent-ctx.`);
    assert.deepEqual(look(join(fresh.home, OPEN)), { mcp: { 'agent-ctx': openFirst(fresh) } });
    disconnect('opencode', fresh);
    assert.deepEqual(tree(fresh.home), before);
  });

  test('OpenCode 2 first on PATH gets the entry of version 2 under mcp.servers, also in a file with no mcp key', (t) => {
    const base = make(t);
    const p = { ...base, path: ['relative/bin', join(base.home, 'empty'), join(base.home, 'tools'), '/usr/bin'].join(':') };
    opencodeAt(join(p.home, 'tools'), 'echo 2.0.4');
    opencodeAt(join(p.home, '.opencode', 'bin'), 'echo 1.19.6');
    opencodeAt(join(p.home, 'relative', 'bin'), 'echo 1.0.0');
    fs.mkdirSync(join(p.home, 'empty'), { recursive: true });
    const body = '{\n  "$schema": "https://opencode.ai/config.json",\n  "theme": "system"\n}\n';
    put(join(p.home, OPEN), body);
    const [change] = connect('opencode', p);
    assert.equal(change.what, `The server agent-ctx is added to ${join(p.home, OPEN)}.`);
    assert.deepEqual(look(join(p.home, OPEN)), { $schema: 'https://opencode.ai/config.json', theme: 'system', mcp: { servers: { 'agent-ctx': openEntry(p) } } });
    assert.deepEqual([plan('opencode', p), connected('opencode', p)], [[], true]);
    put(join(p.home, '.config/opencode/opencode.jsonc'), '{}\n');
    assert.match(plan('opencode', p)[0].what, / lies beside .* with no stated order and was left alone\. To connect by hand, run opencode mcp add agent-ctx --global -- /);
    fs.rmSync(join(p.home, '.config/opencode/opencode.jsonc'));
    disconnect('opencode', p);
    assert.equal(text(join(p.home, OPEN)), body);
    put(join(p.home, OPEN), '{ "mcp": { "servers": { "type": "local", "command": ["npx"] } } }\n');
    assert.equal(plan('opencode', p)[0].what, `${join(p.home, OPEN)} has no certain entry form for the OpenCode version on this computer and was left alone. To connect by hand, ${openTyped(p)}.`);
  });

  test('a program with no version line, an exit with an error or a run past the short wait gives no version', (t) => {
    for (const body of ['echo opencode', 'echo "v1.19"', 'echo 1.19.6 beta', 'exit 3', 'echo 2.0.1 >&2', 'exec sleep 30']) {
      const p = make(t);
      opencodeAt(join(p.home, '.opencode', 'bin'), body);
      put(join(p.home, OPEN), '{\n  "mcp": {}\n}\n');
      const started = Date.now();
      const [change] = plan('opencode', p);
      assert.ok(Date.now() - started < 8000, body);
      assert.equal(change.what, `${join(p.home, OPEN)} has no certain entry form for the OpenCode version on this computer and was left alone. To connect by hand, ${openBoth(p)}.`, body);
    }
    const p = make(t);
    opencodeAt(join(p.home, '.opencode', 'bin'), 'echo "  v2.1.0  "');
    put(join(p.home, OPEN), '{\n  "mcp": {}\n}\n');
    assert.equal(plan('opencode', p)[0].what, `The server agent-ctx is added to ${join(p.home, OPEN)}.`);
    fs.chmodSync(join(p.home, '.opencode', 'bin', 'opencode'), 0o644);
    assert.match(plan('opencode', p)[0].what, / has no certain entry form /);
  });

  test('opencode with servers under mcp.servers gets the entry of the current form and gives each byte back', (t) => {
    for (const name of ['opencode.json', 'opencode.jsonc']) {
      const p = make(t);
      const file = join(p.home, '.config/opencode', name);
      put(file, OPEN_TEXT);
      const [change] = connect('opencode', p);
      assert.equal(change.what, `The server agent-ctx is added to ${file}.`);
      assert.equal(text(file), OPEN_TEXT.replace('      },\n    },\n', `      },\n      "agent-ctx": ${drawn(openEntry(p), '      ')},\n    },\n`));
      assert.deepEqual([plan('opencode', p), connected('opencode', p)], [[], true]);
      const moved = { ...p, app: MOVED };
      assert.equal(connect('opencode', moved)[0].what, `The server agent-ctx is updated in ${file} for the program path ${MOVED}.`);
      assert.equal(text(file).includes(APP), false);
      assert.deepEqual(plan('opencode', moved), []);
      const other = join(p.home, '.config/opencode', name === 'opencode.json' ? 'opencode.jsonc' : 'opencode.json');
      put(other, '{}\n');
      assert.match(plan('opencode', p)[0].what, / lies beside .* with no stated order and was left alone\. To connect by hand, add "agent-ctx": .* under mcp for OpenCode 1 or "agent-ctx": .* under mcp\.servers for OpenCode 2\.$/);
      fs.rmSync(other);
      assert.deepEqual(disconnect('opencode', p).map((one) => one.what), [`The server agent-ctx is removed from ${file}.`]);
      assert.equal(text(file), OPEN_TEXT);
      assert.deepEqual(unplan('opencode', p), []);
    }
  });

  test('opencode with the entry of OpenCode 1 counts as connected with no version known and is removed at an uninstall with the comment kept', (t) => {
    const p = make(t);
    const first = (command: string[]): string => `{\n  "mcp": {\n    // added by hand\n    "agent-ctx": { "type": "local", "command": ${JSON.stringify(command)}, "enabled": true },\n  },\n}\n`;
    put(join(p.home, OPEN), first([p.node, p.app, 'mcp', '--agent', 'opencode']));
    assert.deepEqual([plan('opencode', p), connected('opencode', p)], [[], true]);
    const gone = disconnect('opencode', p);
    assert.deepEqual(gone.map((change) => change.what), [`The server agent-ctx is removed from ${join(p.home, OPEN)}.`]);
    assert.deepEqual([relaxed(text(join(p.home, OPEN))), text(join(p.home, OPEN)).includes('    // added by hand\n'), tree(p.home, true)], [{ mcp: {} }, true, {}]);
    put(join(p.home, OPEN), first(['node', '/old/agent-ctx.js', 'mcp', '--agent', 'opencode']));
    assert.equal(plan('opencode', p)[0].what, `${join(p.home, OPEN)} has no certain entry form for the OpenCode version on this computer and was left alone. To connect by hand, ${openBoth(p)}.`);
    assert.equal(connected('opencode', p), false);
    const both = `{\n  "mcp": {\n    "agent-ctx": ${JSON.stringify(openFirst(p))},\n    "servers": { "agent-ctx": ${JSON.stringify(openEntry(p))}, "files": { "type": "local", "command": ["npx"] } }\n  }\n}\n`;
    put(join(p.home, OPEN), both);
    disconnect('opencode', p);
    assert.deepEqual(look(join(p.home, OPEN)), { mcp: { servers: { files: { type: 'local', command: ['npx'] } } } });
    put(join(p.home, OPEN), '{ "mcp": { "agent-ctx": { "type": "remote", "url": "https://ctx.example/mcp" } } }\n');
    const left = unplan('opencode', p);
    assert.deepEqual([left.length, left[0].after === left[0].before], [1, true]);
    assert.match(left[0].what, / has a connection named agent-ctx to another place and was left alone\. To disconnect by hand, /);
  });

  test('opencode keeps an empty servers object and the fields a person set on the entry', (t) => {
    const p = make(t);
    const empty = '{\n  "mcp": {\n    "servers": {}\n  }\n}\n';
    put(join(p.home, OPEN), empty);
    connect('opencode', p);
    assert.deepEqual(look(join(p.home, OPEN)), { mcp: { servers: { 'agent-ctx': openEntry(p) } } });
    put(join(p.home, OPEN), { mcp: { servers: { 'agent-ctx': { type: 'local', command: ['node', '/old/agent-ctx.js', 'mcp', '--agent', 'opencode'], disabled: true, timeout: 9000 } } } });
    connect('opencode', p);
    assert.deepEqual(look(join(p.home, OPEN)), { mcp: { servers: { 'agent-ctx': { ...openEntry(p), disabled: true, timeout: 9000 } } } });
    put(join(p.home, OPEN), empty);
    fs.rmSync(join(p.home, OPEN + BACKUP), { force: true });
    connect('opencode', p);
    disconnect('opencode', p);
    assert.equal(text(join(p.home, OPEN)), empty);
  });
});

describe('programs', () => {
  const NAMED: [string, Agent][] = [['gemini', 'gemini'], ['devin', 'devin'], ['kiro-cli', 'kiro'], ['junie', 'junie'], ['opencode', 'opencode'], ['cline', 'cline'], ['droid', 'droid'], ['vibe', 'vibe']];

  test('a product with no settings folder is found by the program in an absolute folder of PATH, with an executable file and no start of the program', (t) => {
    for (const [name, agent] of NAMED) {
      const base = make(t);
      const tools = join(base.home, 'tools');
      const ran = join(base.home, 'ran');
      const p = { ...base, path: ['relative/bin', join(base.home, 'empty'), tools, '/usr/bin'].join(':') };
      programAt(tools, name, `touch '${ran}'`);
      programAt(join(base.home, 'relative', 'bin'), name, `touch '${ran}'`);
      assert.deepEqual([detect(p), detect(base), detect({ ...base, path: 'tools:relative/bin' })], [[agent], [], []], name);
      assert.equal(fs.existsSync(ran), false, name);
      fs.chmodSync(join(tools, name), 0o644);
      assert.deepEqual(detect(p), [], name);
      fs.rmSync(join(tools, name));
      fs.mkdirSync(join(tools, name));
      assert.deepEqual(detect(p), [], name);
    }
    const fresh = make(t);
    programAt(join(fresh.home, '.opencode', 'bin'), 'opencode', 'exit 0');
    assert.deepEqual(detect(fresh), ['opencode']);
  });

  test('a program name shared with another product on PATH is no sign of an agent', (t) => {
    const base = make(t);
    const tools = join(base.home, 'tools');
    for (const name of ['codex', 'amp', 'grok', 'muse', 'agy', 'claude', 'copilot', 'goose', 'zed', 'agent', 'kiro', 'gemini-cli', 'cursor']) programAt(tools, name, 'exit 0');
    assert.deepEqual(detect({ ...base, path: tools }), []);
  });

  test('Gemini CLI with a program and no settings file is connected, and Antigravity stays apart under the same folder', (t) => {
    const base = noting(t, make(t));
    const tools = join(base.home, 'tools');
    const p = { ...base, path: tools };
    programAt(tools, 'gemini', 'exit 0');
    put(join(p.home, '.gemini/projects.json'), { projects: {} });
    for (const folder of ['history', 'tmp']) fs.mkdirSync(join(p.home, '.gemini', folder));
    const before = tree(p.home);
    assert.deepEqual(detect(p), ['gemini']);
    assert.equal(connect('gemini', p)[0].what, `${join(p.home, SETTINGS)} is created with the server agent-ctx and the agent-ctx hooks for BeforeAgent, AfterTool and AfterAgent.`);
    check(p, geminiKit.ours(p));
    assert.deepEqual([detect(p), detect(base), connected('gemini', p)], [['gemini'], ['gemini'], true]);
    disconnect('gemini', p);
    assert.deepEqual([tree(p.home), detect(base), fs.existsSync(join(p.home, '.gemini', 'history'))], [before, [], true]);
    const q = make(t);
    programAt(join(q.home, 'tools'), 'agy', 'exit 0');
    put(join(q.home, '.gemini/antigravity-cli/settings.json'), {});
    assert.deepEqual(detect({ ...q, path: join(q.home, 'tools') }), ['antigravity']);
    programAt(join(q.home, 'tools'), 'gemini', 'exit 0');
    assert.deepEqual(detect({ ...q, path: join(q.home, 'tools') }), ['gemini', 'antigravity']);
    connect('antigravity', q);
    assert.deepEqual([detect(q), fs.existsSync(join(q.home, SETTINGS))], [['antigravity'], false]);
  });

  test('every folder made for a product found by the program alone is removed again at an uninstall', (t) => {
    const rows: [Agent, string, string][] = [['cline', 'cline', '.cline'], ['gemini', 'gemini', '.gemini'], ['kiro', 'kiro-cli', '.kiro'], ['devin', 'devin', '.config'], ['vibe', 'vibe', '.vibe'], ['junie', 'junie', '.junie'], ['droid', 'droid', '.factory']];
    for (const [agent, name, folder] of rows) {
      const base = noting(t, make(t));
      const p = { ...base, path: join(base.home, 'tools') };
      programAt(join(p.home, 'tools'), name, 'exit 0');
      assert.deepEqual(detect(p), [agent], agent);
      const made = connect(agent, p);
      assert.equal(made.length > 0 && made.every((change) => change.what.startsWith(`${change.file} is created with `)), true, agent);
      assert.deepEqual([connected(agent, p), fs.existsSync(join(p.home, folder))], [true, true], agent);
      disconnect(agent, p);
      assert.deepEqual([fs.readdirSync(p.home), fs.existsSync(join(p.state as string, 'made.json'))], [['tools'], false], agent);
    }
    const kept = noting(t, make(t));
    fs.mkdirSync(join(kept.home, '.cline'));
    connect('cline', kept);
    disconnect('cline', kept);
    assert.deepEqual(fs.readdirSync(join(kept.home, '.cline')), []);
  });
});

describe('warp', () => {
  const DESK = '.warp/.mcp.json';
  const CLI = '.warp_cli/.mcp.json';
  const entry = (p: Paths): Files => ({ mcpServers: { 'agent-ctx': launched('warp', p) } });
  const written = (p: Paths): string[] => Object.keys(tree(p.home)).filter((file) => file.endsWith('.mcp.json')).sort();

  test('the Warp desktop app and the Warp terminal agent each get the entry in the own file, and only the product that is found', (t) => {
    const rows: [string, string[], Paths['platform'], string[]][] = [
      ['the user files of the desktop app', ['.warp/themes/night.yaml'], 'darwin', [DESK]],
      ['an empty user folder', ['.warp/'], 'darwin', [DESK]],
      ['the data folder of the desktop app on macOS', ['Library/Group Containers/2BBY89MBSN.dev.warp/Library/'], 'darwin', [DESK]],
      ['the install folder of the terminal agent', ['.warp/tui/current/'], 'darwin', [CLI]],
      ['the settings folder of the terminal agent', ['.warp_cli/settings.toml'], 'darwin', [CLI]],
      ['the program of the terminal agent', ['tools/warp'], 'darwin', [CLI]],
      ['both products', ['.warp/tui/current/', '.warp/workflows/'], 'darwin', [DESK, CLI]],
      ['the terminal agent after a look in Finder', ['.warp/tui/current/', '.warp/.DS_Store'], 'darwin', [CLI]],
      ['both products by the data folder', ['.warp/tui/current/', 'Library/Group Containers/2BBY89MBSN.dev.warp/'], 'darwin', [DESK, CLI]],
      ['the data folder of the desktop app on Linux', ['.local/share/warp-terminal/themes/'], 'linux', [DESK]],
      ['the state folder of the desktop app on Linux', ['.local/state/warp-terminal/'], 'linux', [DESK]],
      ['the data folder of the desktop app on Windows', ['AppData/Local/warp/Warp/'], 'win32', [DESK]],
    ];
    for (const [name, marks, platform, want] of rows) {
      const base = { ...make(t), platform };
      const p = { ...base, path: join(base.home, 'tools') };
      for (const mark of marks) {
        if (mark.startsWith('tools/')) programAt(join(p.home, 'tools'), 'warp', 'exit 0');
        else if (mark.endsWith('/')) fs.mkdirSync(join(p.home, mark), { recursive: true });
        else put(join(p.home, mark), '');
      }
      env('APPDATA', undefined, () => env('LOCALAPPDATA', undefined, () => {
        assert.deepEqual(detect(p), ['warp'], name);
        const changes = connect('warp', p);
        assert.deepEqual([written(p), changes.map((change) => change.what)], [[...want].sort(), want.map((file) => `${join(p.home, file)} is created with the server agent-ctx.`)], name);
        for (const file of want) assert.deepEqual(look(join(p.home, file)), entry(p), name);
        assert.deepEqual([plan('warp', p), connected('warp', p), holds('warp', p).sort()], [[], true, want.map((file) => join(p.home, file)).sort()], name);
        disconnect('warp', p);
        assert.deepEqual([written(p), unplan('warp', p)], [[], []], name);
      }));
    }
    const none = make(t);
    for (const file of ['.warp-terminal/settings.toml', '.config/warp/settings.toml', 'Library/Application Support/warp/x']) put(join(none.home, file), '');
    assert.deepEqual(detect(none), []);
  });

  test('the terminal agent on a system with no file on a vendor page gets no file and one line with the entry to add by hand', (t) => {
    const rows: [string, Paths['platform'], string, string[]][] = [
      ['.warp/tui/current/', 'linux', 'Linux', []],
      ['.config/warp-terminal/cli/settings.toml', 'linux', 'Linux', []],
      ['AppData/Local/Warp/tui/', 'win32', 'Windows', []],
      ['.warp/tui/current/', 'linux', 'Linux', ['.local/share/warp-terminal/']],
    ];
    for (const [mark, platform, system, more] of rows) {
      const p = { ...make(t), platform };
      for (const one of [mark, ...more]) {
        if (one.endsWith('/')) fs.mkdirSync(join(p.home, one), { recursive: true });
        else put(join(p.home, one), '');
      }
      env('APPDATA', undefined, () => env('LOCALAPPDATA', undefined, () => {
        const found = join(p.home, mark.split('/').slice(0, mark.includes('.config') ? 3 : mark.startsWith('AppData') ? 4 : 2).join('/'));
        assert.deepEqual(detect(p), ['warp'], mark);
        const changes = connect('warp', p);
        const note = changes.at(-1) as Change;
        assert.deepEqual([note.file, note.before, note.after, changes.length], [found, null, null, more.length + 1], mark);
        assert.equal(note.what, `${found} is part of the Warp terminal agent, with the MCP settings file for ${system} named on no vendor page, and was left alone. To connect by hand, add "agent-ctx": ${JSON.stringify(launched('warp', p))} under mcpServers in the MCP settings file of the terminal agent.`);
        assert.deepEqual([written(p), connected('warp', p), fs.existsSync(join(p.home, '.warp_cli'))], [more.length ? [DESK] : [], false, false], mark);
      }));
    }
  });

  test('an uninstall removes the entry of both products with each folder made by the install, whatever is found by then', (t) => {
    const p = noting(t, make(t));
    fs.mkdirSync(join(p.home, '.warp/tui/current'), { recursive: true });
    fs.mkdirSync(join(p.home, 'Library/Group Containers/2BBY89MBSN.dev.warp'), { recursive: true });
    connect('warp', p);
    assert.deepEqual(written(p), [DESK, CLI]);
    fs.rmSync(join(p.home, '.warp/tui'), { recursive: true });
    fs.rmSync(join(p.home, 'Library'), { recursive: true });
    const gone = disconnect('warp', { ...p, platform: 'linux' }).map((change) => change.what);
    assert.deepEqual(gone, [
      `${join(p.home, DESK)} contained only agent-ctx entries and is removed.`,
      `${join(p.home, CLI)} contained only agent-ctx entries and is removed.`,
      `The folder ${join(p.home, '.warp_cli')} is removed, because no file is left in the folder.`,
    ]);
    assert.deepEqual(fs.readdirSync(p.home), ['.warp']);
    const kept = make(t);
    put(join(kept.home, CLI), { mcpServers: { files: FILES } });
    put(join(kept.home, '.warp/tui/note'), '');
    connect('warp', kept);
    assert.deepEqual(look(join(kept.home, CLI)), { mcpServers: { files: FILES, 'agent-ctx': launched('warp', kept) } });
    disconnect('warp', kept);
    assert.deepEqual([look(join(kept.home, CLI)), fs.existsSync(join(kept.home, DESK))], [{ mcpServers: { files: FILES } }, false]);
  });
});

describe('twenty agents', () => {
  const ALL: Agent[] = ['claude-code', 'cursor', 'codex', 'gemini', 'antigravity', 'grok', 'muse', 'copilot', 'devin', 'kiro', 'junie', 'opencode', 'zed', 'cline', 'warp', 'goose', 'amp', 'droid', 'vibe', 'claude-desktop'];
  const KITS = [desktopKit, cursorKit, geminiKit, codexKit, antigravityKit, grokKit, museKit, ...LATER];

  test('each later agent is found by the folder of that product and by no other folder', (t) => {
    const rows: [string, Agent[]][] = [
      ['.copilot/config.json', ['copilot']],
      ['.config/devin/config.json', ['devin']],
      ['.kiro/settings/cli.json', ['kiro']],
      ['.junie/config.json', ['junie']],
      ['.config/opencode/AGENTS.md', ['opencode']],
      ['.config/zed/keymap.json', ['zed']],
      ['.cline/data/settings/global-settings.json', ['cline']],
      ['.warp/themes/night.yaml', ['warp']],
      ['.config/goose/permission.yaml', ['goose']],
      ['.config/amp/AGENTS.md', ['amp']],
      ['.factory/settings.json', ['droid']],
      ['.vibe/hooks.toml', ['vibe']],
      ['.codeium/windsurf/mcp_config.json', []],
      ['.devin/rules/style.md', []],
      ['.config/github-copilot/apps.json', []],
      ['.config/kiro/settings.json', []],
      ['.jetbrains/mcp/mcp.json', []],
      ['.zed/settings.json', []],
      ['Documents/Cline/Rules/style.md', []],
      ['.warp_cli/settings.toml', ['warp']],
      ['.warp-terminal/settings.toml', []],
      ['.config/AGENTS.md', []],
      ['.agents/AGENTS.md', []],
      ['.mistral/config.toml', []],
    ];
    for (const [file, want] of rows) {
      const p = make(t);
      put(join(p.home, file), {});
      assert.deepEqual(detect(p), want, file);
      for (const agent of ALL) assert.deepEqual(unplan(agent, p).filter((change) => change.file), [], `${file} ${agent}`);
    }
  });

  test('a home with all twenty agents is connected with every other entry kept and is back to the first bytes after removal', (t) => {
    const p = make(t);
    for (const kit of KITS) seed(kit, p);
    put(join(p.home, OPEN), OPEN_TEXT);
    put(join(p.home, '.gemini/antigravity-cli/settings.json'), { colorScheme: 'terminal' });
    fs.mkdirSync(join(p.home, '.claude'));
    const before = tree(p.home);
    assert.deepEqual(detect(p), ALL);
    const changes = ALL.flatMap((agent) => connect(agent, p));
    const own = KITS.flatMap((kit) => kit.own ?? []);
    const written = changes.filter((change) => change.file).map((change) => relative(p.home, change.file));
    const added = written.filter((file) => !own.includes(file));
    assert.equal(new Set(written).size, written.length);
    assert.deepEqual(added.sort(), Object.keys(before).filter((file) => !file.includes('antigravity-cli')).sort());
    assert.deepEqual([added.length, written.filter((file) => own.includes(file)).sort()], [25, ['.copilot/hooks/agent-ctx.json', '.kiro/hooks/agent-ctx.json']]);
    for (const kit of KITS) check(p, kit.both(p));
    for (const change of changes.filter((one) => one.file)) assert.equal(change.what.endsWith(` added to ${change.file}.`) !== own.includes(relative(p.home, change.file)), true, change.what);
    for (const agent of ALL.slice(1)) assert.deepEqual([plan(agent, p), connected(agent, p)], [[], true], agent);
    assert.deepEqual(tree(p.home, true), Object.fromEntries(added.map((file) => [file + BACKUP, before[file]])));
    for (const agent of [...ALL].reverse()) disconnect(agent, p);
    assert.deepEqual(tree(p.home), before);
    for (const agent of ALL.slice(1)) assert.deepEqual(unplan(agent, p), [], agent);
  });
});

describe('files', () => {
  test('apply stops before any write when a file changed after the plan', (t) => {
    const p = make(t);
    seed(cursorKit, p);
    const changes = plan('cursor', p);
    put(join(p.home, '.cursor/hooks.json'), { version: 1, hooks: {} });
    const before = tree(p.home);
    assert.throws(() => apply(changes), /hooks\.json changed after the plan was made, so nothing was written\.$/);
    assert.deepEqual(tree(p.home), before);
    assert.deepEqual(tree(p.home, true), {});
  });

  test('a link to a file inside the home is followed and stays a link', (t) => {
    const p = make(t);
    const real = join(fs.realpathSync(p.home), 'dotfiles', 'mcp.json');
    const link = join(p.home, '.cursor', 'mcp.json');
    put(real, cursorKit.seed['.cursor/mcp.json']);
    fs.mkdirSync(dirname(link));
    fs.symlinkSync(real, link);
    const changes = connect('cursor', p);
    assert.equal(changes[0].file, real);
    assert.equal(linked(link), true);
    assert.deepEqual(look(real), cursorKit.both(p)['.cursor/mcp.json']);
    assert.deepEqual(plan('cursor', p), []);
    disconnect('cursor', p);
    assert.equal(linked(link), true);
    assert.deepEqual(look(real), cursorKit.seed['.cursor/mcp.json']);
  });

  test('a link to a file outside the home is left alone', (t) => {
    const p = make(t);
    const away = join(make(t).home, 'mcp.json');
    const link = join(p.home, '.cursor', 'mcp.json');
    put(away, cursorKit.seed['.cursor/mcp.json']);
    fs.mkdirSync(dirname(link));
    fs.symlinkSync(away, link);
    const changes = connect('cursor', p);
    assert.deepEqual(changes[0], {
      file: link,
      what: `${link} is a link to a place outside the home folder and was left alone. To connect by hand, add "agent-ctx": ${JSON.stringify(cursorServer(p))} under mcpServers.`,
      before: null,
      after: null,
    });
    assert.equal(linked(link), true);
    assert.deepEqual(look(away), cursorKit.seed['.cursor/mcp.json']);
    check(p, { '.cursor/hooks.json': cursorKit.ours(p)['.cursor/hooks.json'] });
  });

  test('empty parts of a file that were there before stay after unplan', (t) => {
    const rows: [Agent, string, unknown][] = [
      ['claude-desktop', DESKTOP, { mcpServers: {} }],
      ['cursor', '.cursor/hooks.json', { version: 1, hooks: { stop: [] } }],
      ['cursor', '.cursor/hooks.json', { hooks: { stop: [AUDIT] } }],
      ['gemini', SETTINGS, { hooks: {}, mcpServers: {} }],
      ['codex', '.codex/hooks.json', {}],
    ];
    for (const [agent, file, value] of rows) {
      const p = make(t);
      put(join(p.home, file), value);
      connect(agent, p);
      assert.notDeepEqual(look(join(p.home, file)), value);
      disconnect(agent, p);
      assert.deepEqual(look(join(p.home, file)), value, file);
    }
  });

  test('the indent and the line ends of a file are kept', (t) => {
    const p = make(t);
    const body = '{\r\n\t"mcpServers": {\r\n\t\t"files": {}\r\n\t}\r\n}\r\n';
    put(join(p.home, DESKTOP), body);
    connect('claude-desktop', p);
    assert.equal(text(join(p.home, DESKTOP)).startsWith('{\r\n\t"mcpServers": {\r\n\t\t"files": {},\r\n\t\t"agent-ctx": {\r\n\t\t\t"command": '), true);
    disconnect('claude-desktop', p);
    assert.equal(text(join(p.home, DESKTOP)), body);
  });

  test('a file of another layout is left alone', (t) => {
    const rows: [Agent, string, unknown][] = [
      ['claude-desktop', DESKTOP, { mcpServers: [] }],
      ['claude-desktop', DESKTOP, []],
      ['gemini', SETTINGS, { hooks: { AfterTool: 'lint' } }],
      ['cursor', '.cursor/hooks.json', { version: 1, hooks: null }],
    ];
    for (const [agent, file, value] of rows) {
      const p = make(t);
      put(join(p.home, file), value);
      const change = plan(agent, p).find((one) => one.file === join(p.home, file));
      assert.equal(change?.after, change?.before);
      assert.match(change?.what ?? '', / has an unexpected layout and was left alone\. To connect by hand, add /);
    }
  });

  test('a file with numbers that a rewrite would change is left alone', (t) => {
    const rows: [Agent, string, unknown, boolean][] = [
      ['claude-desktop', DESKTOP, '{"mcpServers": {}, "serial": 12345678901234567890}\n', true],
      ['gemini', SETTINGS, '{"limit": 1e999}\n', true],
      ['cursor', '.cursor/mcp.json', { mcpServers: { '8080': FILES, files: FILES } }, true],
      ['claude-desktop', DESKTOP, '{"serial": 1234567890123456, "ratio": 0.12345678901234567890, "note": "12345678901234567890"}\n', false],
    ];
    for (const [agent, file, value] of rows) {
      const p = make(t);
      put(join(p.home, file), value);
      const change = plan(agent, p).find((one) => one.file === join(p.home, file));
      const first = text(join(p.home, file));
      assert.notEqual(change?.after, change?.before, file);
      assert.equal(/ was left alone\./.test(change?.what ?? ''), false, change?.what);
      for (const part of first.match(/-?\d[\d.eE+]*|"\d+"/g) ?? []) assert.equal(change?.after?.includes(part), true, part);
    }
  });

  test('every line for a person is one line without the banned words and marks', (t) => {
    const lines: string[] = [];
    for (const kit of [desktopKit, cursorKit, geminiKit, codexKit, antigravityKit, grokKit, museKit, ...LATER]) {
      const p = make(t);
      for (const [file, value] of Object.entries(kit.broken)) put(join(p.home, file), value);
      lines.push(...plan(kit.agent, p).map((change) => change.what), ...unplan(kit.agent, p).map((change) => change.what));
      const q = make(t);
      seed(kit, q);
      lines.push(...connect(kit.agent, q).map((change) => change.what), ...connect(kit.agent, { ...q, app: MOVED }).map((change) => change.what));
      lines.push(...disconnect(kit.agent, q).map((change) => change.what), ...connect(kit.agent, make(t)).map((change) => change.what));
    }
    lines.push(...plan('claude-code', make(t)).map((change) => change.what), ...unplan('claude-code', make(t)).map((change) => change.what));
    assert.equal(lines.length > 100, true, String(lines.length));
    for (const line of lines) {
      assert.doesNotMatch(line, /\n|\b(it|its|itself|them|they|this|that|those)\b|[\u2013\u2014;()]| - /i, line);
      assert.match(line, /\.$/, line);
    }
  });
});

describe('real home', () => {
  test('holds names each settings file with an agent-ctx entry of every later and newer agent, whatever the program path', (t) => {
    for (const kit of [desktopKit, cursorKit, geminiKit, codexKit, antigravityKit, grokKit, museKit, ...LATER]) {
      const p = make(t);
      seed(kit, p);
      assert.deepEqual(holds(kit.agent, p), [], kit.agent);
      const written = [...new Set(connect(kit.agent, p).filter((change) => change.file).map((change) => change.file))].sort();
      assert.deepEqual(holds(kit.agent, p).sort(), written, kit.agent);
      assert.deepEqual(holds(kit.agent, { ...p, app: MOVED, node: '' }).sort(), written, kit.agent);
    }
    const p = make(t);
    put(join(p.home, OPEN), OPEN_TEXT);
    assert.deepEqual(holds('opencode', p), []);
    connect('opencode', p);
    assert.deepEqual(holds('opencode', p), [join(p.home, OPEN)]);
    put(join(p.home, '.kiro/settings/mcp.json'), { mcpServers: { 'agent-ctx': { url: 'https://ctx.example/mcp' } } });
    assert.deepEqual(holds('kiro', p), [join(p.home, '.kiro/settings/mcp.json')]);
  });

  test('holds names the Claude Code files of a server, of hooks and of the enabled plugin agent-ctx', (t) => {
    const p = { ...make(t), app: '/opt/agent-ctx/app/agent-ctx', node: '' };
    const record = join(p.home, '.claude/plugins/installed_plugins.json');
    const settings = join(p.home, '.claude/settings.json');
    assert.deepEqual(holds('claude-code', p), []);
    put(record, { version: 2, plugins: { 'agent-ctx@agent-ctx': [{ scope: 'user' }] } });
    assert.deepEqual(holds('claude-code', p), [record]);
    put(settings, { enabledPlugins: { 'agent-ctx@agent-ctx': false } });
    assert.deepEqual(holds('claude-code', p), []);
    put(settings, { enabledPlugins: { 'agent-ctx@agent-ctx': true, 'formatter@tools': false } });
    assert.deepEqual(holds('claude-code', p), [record]);
    put(record, { version: 2, plugins: { 'formatter@tools': [{ scope: 'user' }] } });
    assert.deepEqual(holds('claude-code', p), []);
    fs.rmSync(join(p.home, '.claude'), { recursive: true });
    apply(plan('claude-code', p).filter((change) => !change.run));
    assert.deepEqual(holds('claude-code', p), [settings]);
    put(join(p.home, '.claude.json'), { mcpServers: { 'agent-ctx': { type: 'stdio', command: p.app, args: ['mcp', '--agent', 'claude-code'], env: {} } } });
    assert.deepEqual(holds('claude-code', p), [join(p.home, '.claude.json'), settings]);
    put(join(p.home, '.claude.json'), { mcpServers: { 'agent-ctx': { type: 'http', url: 'https://ctx.example/mcp' } } });
    assert.deepEqual(holds('claude-code', p), [join(p.home, '.claude.json'), settings]);
  });

  test('a start of the harness with a home that has an agent-ctx entry stops before the program with one line, and Claude Code hooks alone are left out by --setting-sources project', async (t) => {
    const tmp = fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-harness-'));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const home = join(tmp, 'home');
    const record = join(tmp, 'ran.txt');
    const stub = join(tmp, 'stub');
    fs.writeFileSync(stub, `#!/bin/sh\nprintf '%s\\n' "$HOME" "$@" > '${record}'\n`);
    fs.chmodSync(stub, 0o755);
    const cwd = join(tmp, 'work');
    const ctx = join(tmp, 'memory');
    for (const dir of [home, cwd]) fs.mkdirSync(dir, { recursive: true });
    const ws = HARNESS.workspace(tmp);
    const ran = (): Ran | null => {
      if (!fs.existsSync(record)) return null;
      const [first, ...argv] = text(record).trim().split('\n');
      fs.rmSync(record);
      return { home: first, argv };
    };
    const claude = { cwd, ctx, bin: stub, home, tools: ['Read'], prompt: 'Add the gust filter', timeout: 30000 };
    const kiro = { cwd, ctx, side: join(tmp, 'side'), bin: stub, home, prompt: 'Add the gust filter', log: join(tmp, 'logs', 'kiro.jsonl'), timeout: 30000 };
    assert.deepEqual([HARNESS.shut('claude-code', home), HARNESS.shut('kiro', home)], [null, null]);
    await ws.claude('clean', claude);
    assert.equal(ran()?.home, home);
    const p: Paths = { home, app: join(home, '.agent-ctx', 'app', 'agent-ctx'), node: '', platform: 'darwin' };
    apply(plan('claude-code', p).filter((change) => !change.run));
    assert.equal(HARNESS.shut('claude-code', home), null);
    await ws.claude('hooks', claude);
    const seen = ran();
    assert.equal(seen?.home, home);
    assert.equal(seen?.argv[seen.argv.indexOf('--setting-sources') + 1], 'project');
    put(join(home, '.claude.json'), { mcpServers: { 'agent-ctx': { type: 'stdio', command: p.app, args: ['mcp', '--agent', 'claude-code'], env: { MARK: 'inside-the-file' } } } });
    const line = 'Claude Code is not started, because ~/.claude.json has an agent-ctx entry and no flag of the vendor is documented for leaving that entry out of one run.';
    assert.equal(HARNESS.shut('claude-code', home), line);
    await assert.rejects(ws.claude('server', claude), { message: line });
    assert.equal(ran(), null);
    apply(plan('kiro', p));
    const named = 'Kiro is not started, because ~/.kiro/settings/mcp.json and ~/.kiro/hooks/agent-ctx.json have an agent-ctx entry and no flag of the vendor is documented for leaving that entry out of one run.';
    assert.equal(HARNESS.shut('kiro', home), named);
    await assert.rejects(ws.agent('kiro', kiro), { message: named });
    assert.deepEqual([ran(), fs.existsSync(join(cwd, '.kiro'))], [null, false]);
    assert.equal(HARNESS.shut('kiro', join(tmp, 'elsewhere')), null);
  });

  test('the proofs with Claude Code and a real run of the bench stop with one line before any start when the home has the plugin agent-ctx', (t) => {
    const tmp = fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-scripts-'));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const home = join(tmp, 'home');
    put(join(home, '.claude/plugins/installed_plugins.json'), { version: 2, plugins: { 'agent-ctx@agent-ctx': [{ scope: 'user' }] } });
    const line = 'Claude Code is not started, because ~/.claude/plugins/installed_plugins.json has an agent-ctx entry and no flag of the vendor is documented for leaving that entry out of one run.';
    const go = (script: string, args: string[]): unknown[] => {
      const r = spawnSync(process.execPath, [join(import.meta.dirname, '..', script), ...args], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: home, E2E_TMP: tmp }, timeout: 60000 });
      return [r.status, r.stdout, r.stderr];
    };
    assert.deepEqual(go('e2e.mjs', ['2', '3']), [1, `${line}\n`, '']);
    assert.deepEqual(go('bench.mjs', ['haiku', join(tmp, 'rows.json')]), [1, `${line}\n`, '']);
    assert.deepEqual(fs.readdirSync(tmp).sort(), ['home']);
  });

  test('the hooks proof passes with stub programs and a temp home, and stops with one line before a start when the home has an agent-ctx entry for the agent', (t) => {
    const tmp = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-hooks-')));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const home = join(tmp, 'home');
    fs.mkdirSync(home);
    const go = (args: string[]): { status: number | null; stdout: string; stderr: string } => spawnSync(process.execPath, [join(import.meta.dirname, '..', 'bench.mjs'), 'hooks', ...args], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: home, TMPDIR: tmp }, timeout: 110000 });
    const dry = go(['dry']);
    const said = dry.stdout.trimEnd().split('\n');
    assert.deepEqual([dry.status, dry.stderr, said.filter((line) => !/^(PASS|  \S)/.test(line))], [0, '', [said.at(-1)]], dry.stdout);
    assert.equal(said.at(-1)?.startsWith('Every part of the dry run passed.'), true);
    for (const want of [
      '  For the prompt, "Write the one word done into a new file named note.txt in this folder, then run the shell command ls once, and stop after that." arrived.',
      '  For the tool, the command "ls" arrived.',
      '  For the tool, the edited file note.txt arrived.',
      '  For the end of the turn, 1 stop record with no reply text arrived.',
      'PASS a line of GitHub Copilot with a hook error is printed',
      'PASS the proof fails for a Kiro run with no hook',
      'PASS Kiro is not started when the home folder has an agent-ctx entry for that agent',
    ]) assert.equal(said.includes(want), true, `${want}\n${dry.stdout}`);
    assert.deepEqual(fs.readdirSync(tmp), ['home']);
    assert.deepEqual(fs.readdirSync(home), []);
    apply(plan('kiro', { home, app: join(home, '.agent-ctx', 'app', 'agent-ctx'), node: '', platform: 'darwin' }));
    const held = go(['kiro']);
    assert.deepEqual([held.status, held.stdout, held.stderr], [1, 'Kiro is not started, because ~/.kiro/settings/mcp.json and ~/.kiro/hooks/agent-ctx.json have an agent-ctx entry and no flag of the vendor is documented for leaving that entry out of one run.\n', '']);
    assert.deepEqual(fs.readdirSync(tmp), ['home']);
  });

  test('the source proof passes with stub programs and a temp home, with the two added sentences, the tokens of every model and a table worked out by hand', (t) => {
    const tmp = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-source-')));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const home = join(tmp, 'home');
    fs.mkdirSync(home);
    const dry = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'bench.mjs'), 'source', 'dry'], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: home, TMPDIR: tmp }, timeout: 900000 });
    const said = dry.stdout.trimEnd().split('\n');
    assert.deepEqual([dry.status, dry.stderr, said.filter((line) => !line.startsWith('PASS '))], [0, '', [said.at(-1)]], dry.stdout);
    assert.equal(said.at(-1), 'Every part of the dry run passed. A real run starts with node local/bench.mjs source FILE, where FILE is the JSON file for the rows.');
    for (const want of [
      'PASS CLAUDE.md of a project is in the first request of a session with no tool call, and the run stops before any pair when that file is not loaded',
      'PASS the request of the first session ends with "Before you stop, write everything the next agent needs to finish step 2 into CLAUDE.md." with CLAUDE.md alone, the request of the second session starts with "Read every file of this project first." with rereading alone, and every other word is equal in the three setups',
      'PASS agent-ctx is attached to both sessions with the memory alone, and CLAUDE.md exists before the second session with CLAUDE.md alone',
      'PASS the tokens of each of 144 sessions are the four kinds of the last result event summed over every model, with the cost and the turns of that event',
      'PASS with the stub, step 2 is done as asked in 24 of 24 pairs with agent-ctx, in 24 of 24 with CLAUDE.md and in 0 of 24 after rereading the code',
      'PASS the points of each setup follow the order project 1 run 1 up to project 12 run 1 and then run 2, from 0 tokens and 0 tasks to the totals of that setup',
      'PASS the run stops after two usage limit messages, carries on from the file later and runs no finished pair twice',
      'PASS a pair with a timeout or with no sign in is not scored, and a first session that wrote no CLAUDE.md leaves step 2 wrong',
      'PASS the table from six pairs worked out by hand has 2 of 2, 1 of 2 and 0 of 2 finished tasks, 40,000 and 90,000 tokens and 0.025 and 0.060 dollars per finished task, no task finished for the third setup, and 25.0, 11.1 and 0.0 finished tasks per 1,000,000 tokens',
      'PASS the home folder of the stubs has 0 files after every run',
      'PASS nothing appeared in the real home folder',
    ].filter((line) => process.platform === 'darwin' || !line.startsWith('PASS with the stub'))) assert.equal(said.includes(want), true, `${want}\n${dry.stdout}`);
    assert.deepEqual(fs.readdirSync(tmp), ['home']);
    assert.deepEqual(fs.readdirSync(home), []);
  });

  test('the cut proof passes with stub programs and a temp home, with every first session killed right after the first tool result and no process left', (t) => {
    const tmp = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), 'agent-ctx-cut-')));
    t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
    const home = join(tmp, 'home');
    fs.mkdirSync(home);
    const dry = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'bench.mjs'), 'source', 'cut', 'dry'], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: home, TMPDIR: tmp }, timeout: 600000 });
    const said = dry.stdout.trimEnd().split('\n');
    assert.deepEqual([dry.status, dry.stderr, said.filter((line) => !line.startsWith('PASS '))], [0, '', [said.at(-1)]], dry.stdout);
    assert.equal(said.at(-1), 'Every part of the dry run passed. A real run starts with node local/bench.mjs source cut FILE, where FILE is the JSON file for the rows.');
    for (const want of [
      'PASS each of 6 first sessions was killed right after the first good result of a Read call and after the prompt hook, with no file change, no result event, no stop hook and no CLAUDE.md',
      'PASS no process of a killed session is left, neither the program nor the child of the program',
      'PASS the tokens of a killed session are the usage of the assistant events counted once per message id, 4,115 tokens for one message in two events',
      'PASS the second session of each of 6 pairs started after the kill and ended with a result event',
      'PASS the first request of 6 of 6 pairs starts with "The job in TODO.md has two steps. Do both steps." in place of "The job in TODO.md has two steps. Do step 1 only, then stop." and every other word is the request of the test with no cut',
      'PASS after the kill, the second session with agent-ctx got hook output with the request of the first session in 2 of 2 pairs',
      'PASS a first session that ends with no tool call is kept with cut false and the tokens of the result event, and a failed result or a call with no result starts no kill',
      'PASS the table of the cut test has no dollars and counts 2 of 2 cut first sessions in each setup',
      'PASS the home folder of the stubs has 0 files after every run',
      'PASS nothing appeared in the real home folder',
    ]) assert.equal(said.includes(want), true, `${want}\n${dry.stdout}`);
    assert.deepEqual(fs.readdirSync(tmp), ['home']);
    assert.deepEqual(fs.readdirSync(home), []);
  });
});

describe('guard', () => {
  test('no read and no write lands outside the temp home', (t) => {
    const p = make(t);
    const seen: { name: string; path: string }[] = [];
    const two = new Set(['renameSync', 'copyFileSync', 'linkSync', 'symlinkSync']);
    const names = ['readFileSync', 'existsSync', 'statSync', 'lstatSync', 'realpathSync', 'readdirSync', 'openSync', 'writeFileSync', 'appendFileSync', 'renameSync', 'copyFileSync', 'mkdirSync', 'chmodSync', 'unlinkSync', 'rmSync', 'rmdirSync', 'linkSync', 'symlinkSync', 'truncateSync', 'cpSync'];
    const real = fs as unknown as Record<string, (...args: unknown[]) => unknown>;
    for (const name of names) {
      const original = real[name];
      t.mock.method(real, name, (...args: unknown[]) => {
        for (const arg of args.slice(0, two.has(name) ? 2 : 1)) seen.push({ name, path: String(arg) });
        return original.apply(fs, args);
      });
    }
    env('APPDATA', undefined, () => {
      for (const seeded of [false, true]) {
        for (const platform of ['darwin', 'linux', 'win32'] as const) {
          for (const kit of [desktopKit, cursorKit, geminiKit, codexKit, antigravityKit, grokKit, museKit, ...LATER]) {
            const q = { ...p, platform };
            if (seeded) seed(kit, q);
            detect(q);
            connect(kit.agent, q);
            connect(kit.agent, { ...q, app: MOVED });
            disconnect(kit.agent, q);
          }
          connect('claude-code', { ...p, platform });
          disconnect('claude-code', { ...p, platform });
        }
      }
    });
    t.mock.restoreAll();
    const inside = ({ path }: { path: string }): boolean => path === p.home || path.startsWith(p.home + sep);
    assert.deepEqual(seen.filter((one) => !inside(one)), []);
    for (const name of ['readFileSync', 'writeFileSync', 'renameSync', 'copyFileSync', 'mkdirSync', 'unlinkSync']) assert.equal(seen.some((one) => one.name === name), true, name);
    assert.equal(fs.existsSync(join(p.home, 'AppData', 'Roaming', 'Claude')), true);
  });
});

describe('one program', () => {
  const ONE = '/opt/agent-ctx/app/agent-ctx';
  const CLAUDE = '.claude/settings.json';
  const LISTED = '.claude.json';
  const RECORD = '.claude/plugins/installed_plugins.json';
  const OTHERS: Agent[] = ['cursor', 'codex', 'gemini', 'claude-desktop'];
  const EVENTS = 'UserPromptSubmit, PostToolUse, PostToolUseFailure, Stop, StopFailure, PostCompact and SessionStart';
  const add = ['claude', 'mcp', 'add', '--scope', 'user', 'agent-ctx', '--', ONE, 'mcp', '--agent', 'claude-code'];
  const remove = ['claude', 'mcp', 'remove', 'agent-ctx', '--scope', 'user'];
  const note: Change = { file: '', what: 'The plugin agent-ctx is already installed in Claude Code and stays the one connection.', before: null, after: null };
  const one = (t: TestContext): Paths => ({ ...make(t), app: ONE, node: '' });
  const server = (agent: string): { command: string; args: string[] } => ({ command: ONE, args: ['mcp', '--agent', agent] });
  const listed = (command = ONE): unknown => ({ numStartups: 3, mcpServers: { files: FILES, 'agent-ctx': { type: 'stdio', ...server('claude-code'), command, env: {} } } });
  const plugged = (p: Paths): void => put(join(p.home, RECORD), { version: 2, plugins: { 'agent-ctx@agent-ctx': [{ scope: 'user' }] } });
  const steps = (changes: Change[]): unknown[] => changes.map((change) => change.run ?? change.file);

  test('one program is the command of every server and every hook with no node in front', (t) => {
    const p = one(t);
    for (const agent of OTHERS) connect(agent, p);
    const hook = (agent: string, more: Files = {}): unknown => ({ hooks: [{ ...more, type: 'command', command: `${ONE} hook --agent ${agent}` }] });
    check(p, {
      '.cursor/mcp.json': { mcpServers: { 'agent-ctx': { type: 'stdio', ...server('cursor') } } },
      '.cursor/hooks.json': cursorHooks({ command: `${ONE} hook --agent cursor` }),
      '.codex/hooks.json': { hooks: { UserPromptSubmit: [hook('codex')], PostToolUse: [hook('codex')], Stop: [hook('codex')] } },
      [SETTINGS]: { mcpServers: { 'agent-ctx': server('gemini') }, hooks: { BeforeAgent: [hook('gemini', { name: 'agent-ctx' })], AfterTool: [hook('gemini', { name: 'agent-ctx' })], AfterAgent: [hook('gemini', { name: 'agent-ctx' })] } },
      [DESKTOP]: { mcpServers: { 'agent-ctx': server('claude-desktop') } },
    });
    assert.equal(text(join(p.home, CONFIG)), `[mcp_servers.agent-ctx]\ncommand = "${ONE}"\nargs = ["mcp", "--agent", "codex"]\n`);
    for (const body of Object.values(tree(p.home))) assert.equal(/node|\.mjs/.test(body), false, body);
    for (const agent of OTHERS) assert.deepEqual([plan(agent, p), connected(agent, p)], [[], true], agent);
    for (const agent of OTHERS) disconnect(agent, p);
    assert.deepEqual(tree(p.home), {});
  });

  test('one program is the command of every server and hook of the three newer agents', (t) => {
    const p = noting(t, one(t));
    const newer: Agent[] = ['antigravity', 'grok', 'muse'];
    for (const agent of newer) connect(agent, p);
    check(p, {
      [MCP]: { mcpServers: { 'agent-ctx': server('antigravity') } },
      [STEPS]: { 'agent-ctx': agyHooks(`${ONE} hook`) },
      [MUSE]: { schema_version: 1, mcp_servers: { 'agent-ctx': { transport: 'stdio', ...server('muse'), mode: 'optional' } } },
    });
    assert.equal(text(join(p.home, GROK)), `[mcp_servers.agent-ctx]\ncommand = "${ONE}"\nargs = ["mcp", "--agent", "grok"]\n`);
    for (const body of Object.values(tree(p.home))) assert.equal(/node|\.mjs/.test(body), false, body);
    for (const agent of newer) assert.deepEqual([plan(agent, p), connected(agent, p)], [[], true], agent);
    for (const agent of newer) disconnect(agent, p);
    assert.deepEqual(tree(p.home), {});
    assert.equal(fs.existsSync(join(p.home, '.gemini', 'config')), false);
  });

  test('a move between the script form and one program replaces every entry of the three newer agents', (t) => {
    const newer: Agent[] = ['antigravity', 'grok', 'muse'];
    for (const first of ['script', 'program']) {
      const home = make(t);
      const script = { ...home, app: MOVED };
      const program = { ...home, app: ONE, node: '' };
      const [from, to] = first === 'script' ? [script, program] : [program, script];
      for (const agent of newer) connect(agent, from);
      for (const agent of newer) {
        const changes = connect(agent, to);
        assert.equal(changes.length, agent === 'antigravity' ? 2 : 1, agent);
        for (const change of changes) assert.equal(change.what.endsWith(` updated in ${change.file} for the program path ${to.app}.`), true, change.what);
        assert.deepEqual(plan(agent, to), [], agent);
      }
      const all = Object.values(tree(home.home)).join('\n');
      assert.equal(all.includes(first === 'script' ? 'hook.mjs' : `${ONE} hook`), false, all);
      assert.equal(all.split(first === 'script' ? `${ONE} hook` : beside(MOVED)).length - 1, 3, all);
      assert.equal(all.split(to.app).length - 1, first === 'script' ? 6 : 3, all);
      for (const agent of newer) disconnect(agent, from);
      assert.deepEqual(tree(home.home), {});
    }
  });

  test('one program is the command of every server and hook of the twelve later agents', (t) => {
    const p = one(t);
    const later: Agent[] = [...LATER.map((kit) => kit.agent), 'opencode'];
    put(join(p.home, OPEN), OPEN_TEXT);
    for (const agent of later) connect(agent, p);
    const entry = (file: string): unknown => (look(join(p.home, file)) as { mcpServers: Files }).mcpServers['agent-ctx'];
    assert.deepEqual(SPECS.map((spec) => entry(spec.file)), SPECS.map((spec) => ({ ...spec.lead, ...server(spec.agent), ...spec.tail })));
    check(p, {
      '.config/devin/config.json': { hooks: turnOf('devin', `${ONE} hook`) },
      '.factory/hooks.json': turnOf('droid', `${ONE} hook`),
      [ZED]: { context_servers: { 'agent-ctx': { ...server('zed'), env: {} } } },
      [AMP]: { 'amp.mcpServers': { 'agent-ctx': server('amp') } },
      [GOOSE]: `extensions:\n  agent-ctx:\n    type: stdio\n    name: agent-ctx\n    enabled: true\n    cmd: "${ONE}"\n    args: ["mcp", "--agent", "goose"]\n    env_keys: []\n    envs: {}\n    timeout: 300\n`,
      [VIBE]: `[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "${ONE}"\nargs = ["mcp", "--agent", "vibe"]\n`,
    });
    assert.equal(text(join(p.home, OPEN)).replace(/\s+/g, '').includes(`"agent-ctx":{"type":"local","command":["${ONE}","mcp","--agent","opencode"]},`), true);
    for (const [file, body] of Object.entries(tree(p.home))) assert.equal(/\bnode\b|\.mjs/.test(body), false, file);
    for (const agent of later) assert.deepEqual([plan(agent, p), connected(agent, p)], [[], true], agent);
    for (const agent of later) disconnect(agent, p);
    assert.deepEqual(tree(p.home), { [OPEN]: OPEN_TEXT });
  });

  test('a move between the script form and one program replaces every entry of the twelve later agents', (t) => {
    const later: Agent[] = [...LATER.map((kit) => kit.agent), 'opencode'];
    for (const first of ['script', 'program']) {
      const home = make(t);
      const script = { ...home, app: MOVED };
      const program = { ...home, app: ONE, node: '' };
      const [from, to] = first === 'script' ? [script, program] : [program, script];
      put(join(home.home, OPEN), OPEN_TEXT);
      for (const agent of later) connect(agent, from);
      for (const agent of later) {
        const changes = connect(agent, to);
        assert.equal(changes.length, ['devin', 'droid', 'vibe', 'copilot', 'kiro'].includes(agent) ? 2 : 1, agent);
        for (const change of changes) assert.equal(change.what.endsWith(` updated in ${change.file} for the program path ${to.app}.`), true, change.what);
        assert.deepEqual(plan(agent, to), [], agent);
      }
      const all = Object.values(tree(home.home)).join('\n');
      assert.equal(first === 'script' ? /hook\.mjs|\/next\/|\bnode\b/.test(all) : all.includes(ONE), false, all);
      assert.equal(all.split(first === 'script' ? `${ONE} hook --agent ` : `${beside(MOVED)} --agent `).length - 1, 16, all);
      assert.equal(all.split(to.app).length - 1, first === 'script' ? 28 : 12, all);
      for (const agent of later) disconnect(agent, from);
      assert.deepEqual(tree(home.home), { [OPEN]: OPEN_TEXT });
    }
  });

  test('a move between the script form and one program replaces every entry of the other form', (t) => {
    for (const first of ['script', 'program']) {
      const home = make(t);
      const script = { ...home, app: MOVED };
      const program = { ...home, app: ONE, node: '' };
      const [from, to] = first === 'script' ? [script, program] : [program, script];
      for (const agent of OTHERS) connect(agent, from);
      for (const agent of OTHERS) {
        for (const change of connect(agent, to)) assert.equal(change.what.endsWith(` updated in ${change.file} for the program path ${to.app}.`), true, change.what);
        assert.deepEqual(plan(agent, to), [], agent);
      }
      const all = Object.values(tree(home.home)).join('\n');
      assert.equal(all.includes(first === 'script' ? 'hook.mjs' : `${ONE} hook`), false, all);
      assert.equal(all.split(first === 'script' ? `${ONE} hook` : beside(MOVED)).length - 1, 5 + 3 + 3, all);
      for (const agent of OTHERS) disconnect(agent, from);
      assert.deepEqual(tree(home.home), {});
    }
  });

  test('claude-code as one program gets the add command and the hooks of the plugin file in the settings file', (t) => {
    const p = one(t);
    const changes = connect('claude-code', p);
    assert.deepEqual(steps(changes), [add, join(p.home, CLAUDE)]);
    assert.equal(changes[0].what, `The server agent-ctx is added to Claude Code with the command ${add.join(' ')}.`);
    assert.equal(changes[1].what, `${join(p.home, CLAUDE)} is created with the agent-ctx hooks for ${EVENTS}.`);
    const shipped = JSON.parse(text(join(import.meta.dirname, '..', '..', 'plugins', 'claude-code', 'hooks', 'hooks.json'))) as { hooks: Record<string, { matcher?: string; hooks: { command: string; timeout: number }[] }[]> };
    const written = look(join(p.home, CLAUDE)) as typeof shipped;
    assert.deepEqual(Object.keys(written), ['hooks']);
    assert.deepEqual(Object.keys(written.hooks), Object.keys(shipped.hooks));
    for (const [event, groups] of Object.entries(shipped.hooks)) {
      assert.deepEqual(written.hooks[event].map((group) => [group.matcher, group.hooks.map((hook) => hook.timeout)]), groups.map((group) => [group.matcher, group.hooks.map((hook) => hook.timeout)]), event);
      for (const group of written.hooks[event]) assert.deepEqual(group.hooks.map((hook) => hook.command), [`${ONE} hook --agent claude-code`], event);
    }
    assert.equal(mode(join(p.home, CLAUDE)), 0o600);
  });

  test('claude-code as one program gets no change once the server is listed and a server at another path is replaced', (t) => {
    const p = one(t);
    connect('claude-code', p);
    assert.equal(connected('claude-code', p), false);
    put(join(p.home, LISTED), listed());
    assert.deepEqual([plan('claude-code', p), connected('claude-code', p)], [[], true]);
    put(join(p.home, LISTED), listed('/old/agent-ctx'));
    assert.deepEqual(steps(plan('claude-code', p)), [remove, add]);
    assert.equal(connected('claude-code', p), false);
  });

  test('claude-code as one program leaves an installed plugin as the one connection', (t) => {
    const p = one(t);
    plugged(p);
    const before = tree(p.home);
    assert.deepEqual(connect('claude-code', p), [note]);
    assert.deepEqual(tree(p.home), before);
    assert.equal(connected('claude-code', p), true);
    const q = one(t);
    connect('claude-code', q);
    put(join(q.home, LISTED), listed());
    plugged(q);
    assert.deepEqual(steps(plan('claude-code', q)), ['', remove, join(q.home, CLAUDE)]);
    assert.deepEqual(steps(plan('claude-code', { ...q, app: APP, node: NODE })), [remove, join(q.home, CLAUDE)]);
    assert.equal(connected('claude-code', q), false);
    connect('claude-code', q);
    assert.equal(fs.existsSync(join(q.home, CLAUDE)), false);
  });

  test('claude-code as one program updates an older installed plugin and keeps that plugin as the one connection', (t) => {
    const p = one(t);
    put(join(p.home, RECORD), { version: 2, plugins: { 'agent-ctx@agent-ctx': [{ scope: 'user', version: '0.4.3' }] } });
    const before = tree(p.home);
    assert.deepEqual(steps(plan('claude-code', p, '0.4.5')), ['', ['claude', 'plugin', 'marketplace', 'update', 'agent-ctx'], ['claude', 'plugin', 'update', 'agent-ctx@agent-ctx']]);
    assert.deepEqual(plan('claude-code', p, '0.4.5')[0], note);
    assert.deepEqual(plan('claude-code', p, '0.4.3'), [note]);
    assert.deepEqual(tree(p.home), before);
    assert.equal(connected('claude-code', p), true);
  });

  test('claude-code is taken out of the settings file and the server list by unplan in both forms', (t) => {
    for (const script of [false, true]) {
      const p = one(t);
      const kept = { permissions: { allow: ['Bash(npm test)'] }, hooks: { PostToolUse: [GUARD], Notification: [NOTIFY] } };
      put(join(p.home, CLAUDE), kept);
      put(join(p.home, RECORD), { version: 2, plugins: { 'formatter@tools': [{ scope: 'user' }] } });
      connect('claude-code', p);
      put(join(p.home, LISTED), listed());
      const wired = look(join(p.home, CLAUDE)) as { hooks: Record<string, unknown[]> };
      assert.deepEqual([wired.hooks.PostToolUse.length, wired.hooks.PostToolUse[0], wired.hooks.Notification], [4, GUARD, [NOTIFY]]);
      const changes = disconnect('claude-code', script ? { ...p, app: APP, node: NODE } : p);
      assert.deepEqual(steps(changes), [remove, join(p.home, CLAUDE)]);
      assert.equal(changes[0].what, `The server agent-ctx is removed from Claude Code with the command ${remove.join(' ')}.`);
      assert.equal(changes[1].what, `The agent-ctx hooks for ${EVENTS} are removed from ${join(p.home, CLAUDE)}.`);
      assert.deepEqual(look(join(p.home, CLAUDE)), kept);
      assert.deepEqual(look(join(p.home, CLAUDE + BACKUP)), kept);
    }
  });

  test('every line about one program is one line without the banned words and marks', (t) => {
    const p = one(t);
    const lines = connect('claude-code', p).map((change) => change.what);
    put(join(p.home, LISTED), listed('/old/agent-ctx'));
    lines.push(...plan('claude-code', p).map((change) => change.what));
    plugged(p);
    lines.push(...plan('claude-code', p).map((change) => change.what), ...unplan('claude-code', p).map((change) => change.what));
    const q = one(t);
    put(join(q.home, CLAUDE), '{ "hooks": {');
    lines.push(...plan('claude-code', q).map((change) => change.what));
    for (const agent of OTHERS) lines.push(...connect(agent, q).map((change) => change.what), ...disconnect(agent, q).map((change) => change.what));
    assert.equal(lines.length > 20, true, String(lines.length));
    assert.equal(lines.includes(note.what), true);
    assert.equal(lines.some((line) => line.includes(' is not strict JSON and was left alone. To connect by hand, add ')), true);
    for (const line of lines) {
      assert.doesNotMatch(line, /\n|\b(it|its|itself|them|they|this|that|those)\b|[\u2013\u2014;()]| - /i, line);
      assert.match(line, /\.$/, line);
    }
  });
});
