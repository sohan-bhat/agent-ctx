import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test as plainTest } from 'node:test';
import { toolList } from '../../service/src/mcp.ts';
import { WORDS, plan, slash, slashed, type Agent, type Paths } from '../src/install.ts';
import { BANNED, MAIN, ROOT, one, place, preload, put, run, server, stub, type Ran } from './kit.ts';

type Form = 'curl' | 'npx';
type System = Paths['platform'];
interface Row { owner: string; files: string[]; cell: string }

const TMP = mkdtempSync(join(tmpdir(), 'agent-ctx-setup-'));
const NAMES: Record<Agent, string> = {
  'claude-code': 'Claude Code', cursor: 'the Grok Build desktop app', codex: 'Codex', gemini: 'Gemini CLI', antigravity: 'Antigravity', grok: 'the Grok Build terminal app', muse: 'Muse Code',
  copilot: 'GitHub Copilot', devin: 'Devin', kiro: 'Kiro', junie: 'Junie', opencode: 'OpenCode', zed: 'Zed', cline: 'Cline', warp: 'Warp', goose: 'goose', amp: 'Amp', droid: 'Droid', vibe: 'Mistral Vibe',
  'claude-desktop': 'the Claude desktop app',
};
const TUI = ['.warp/tui', '.warp/workflows'];
const PARTS: [Agent, string, Record<System, string[]>][] = [
  ['warp', 'the Warp desktop app', { darwin: TUI.slice(1), linux: TUI.slice(1), win32: TUI.slice(1) }],
  ['warp', 'the Warp terminal agent', { darwin: TUI.slice(0, 1), linux: TUI.slice(0, 1), win32: ['AppData/Local/Warp/tui'] }],
];
const PRODUCTS: [Agent, string, Record<System, string[]>?][] = (Object.entries(NAMES) as [Agent, string][]).flatMap(([agent, name]): [Agent, string, Record<System, string[]>?][] => (PARTS.some((part) => part[0] === agent) ? PARTS.filter((part) => part[0] === agent) : [[agent, name]]));
const FORMS: Record<Form, string> = { curl: 'agent-ctx', npx: 'agent-ctx.mjs' };
const SYSTEMS: Record<System, string> = { darwin: 'macOS', linux: 'Linux', win32: 'Windows' };
const MEMORY = '~/.agent-ctx';
const SOURCES = ['local/install.sh', 'local/src/cli.ts', 'local/src/install.ts', 'local/src/sync.ts', 'local/src/page.ts', 'local/src/db.ts', 'service/src/mcp.ts', 'core/src/recall.ts'];
const OTHER_PROGRAMS = ['gh'];

after(() => rmSync(TMP, { recursive: true, force: true }));

function test(name: string, fn: () => void | Promise<void>): void {
  void plainTest(name, { timeout: 120000 }, fn);
}

const read = (path: string): string => readFileSync(join(ROOT, ...path.split('/')), 'utf8');
const guide = (): string => read('docs/setup.md');
const isBlock = (line: string): boolean => /^ {4,}\S/.test(line);
const spans = (text: string): string[] => [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
const blocks = (text: string): string[] => text.split('\n').filter(isBlock).map((line) => line.trim());
const prose = (text: string): string[] => text.split('\n').filter((line) => line.trim() && !isBlock(line));
const code = (text: string): string[] => [...blocks(text), ...spans(prose(text).join('\n'))];
const unique = (words: string[]): string[] => [...new Set(words)].sort();
const lead = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);

function section(text: string, title: string): string {
  const part = text.split(/^## /m).find((piece) => piece.startsWith(`${title}\n`));
  assert.ok(part, `no section named ${title}`);
  return part;
}

function table(text: string): Row[] {
  const lines = section(text, 'What is written').split('\n').filter((line) => line.startsWith('|'));
  assert.equal(lines.filter((line) => /^\|(-+\|)+$/.test(line)).length, 1, 'the section has one table');
  return lines.slice(2).map((line) => {
    const [, owner, files, cell] = line.split('|').map((part) => part.trim());
    return { owner, files: spans(files), cell };
  });
}

function fits(owner: string, name: string, form: Form, system: System): boolean {
  if (!owner.startsWith(lead(name)) && !owner.startsWith(name)) return false;
  const rest = owner.slice(name.length);
  return rest === '' || rest === ` after the ${form} line` || (rest.startsWith(' on ') && rest.slice(4).split(' and ').includes(SYSTEMS[system]));
}

function wanted(after: string): { keys: string[]; events: string[] } {
  if (!after.startsWith('{')) return { keys: [after.split('\n')[0].replace(/:$/, '')], events: [] };
  const body = JSON.parse(after) as Record<string, Record<string, unknown> | number>;
  const bare = Object.values(body).every(Array.isArray);
  const hooks = bare ? body : body.hooks ?? body['agent-ctx'] ?? {};
  return { keys: bare ? [] : Object.keys(body).filter((key) => key !== 'hooks'), events: Array.isArray(hooks) ? hooks.map((hook: { trigger: string }) => hook.trigger) : Object.keys(hooks) };
}

test('the setup document has the install lines of the README, the version of package.json and the Node of the engines field', () => {
  const text = guide();
  const readme = read('README.md');
  const curl = /\n {4}(curl -fsSL \S+ \| sh)\n/.exec(readme)?.[1] ?? '';
  const npx = /\n {4}(npx -y github:\S+)\n/.exec(readme)?.[1] ?? '';
  assert.ok(curl && npx, 'the README has both install lines');
  assert.deepEqual(blocks(text).filter((line) => line.startsWith('curl ')), [curl]);
  assert.deepEqual(blocks(text).filter((line) => line.startsWith('npx ')), [npx]);
  for (const line of code(text).filter((line) => line.includes('npx '))) assert.ok(line.startsWith(npx), line);
  assert.ok(read('local/src/db.ts').includes(`'${npx}'`), npx);
  const pack = JSON.parse(read('package.json')) as { version: string; engines: { node: string } };
  const versions = [...text.matchAll(/agent-ctx (\d+\.\d+\.\d+)/g)].map((m) => m[1]);
  const nodes = [...text.matchAll(/Node (\d+\.\d+)/g)].map((m) => m[1]);
  assert.ok(versions.length > 0 && nodes.length > 0, 'the document names a version and a Node');
  for (const version of versions) assert.equal(version, pack.version);
  for (const node of nodes) assert.equal(`>=${node}`, pack.engines.node);
});

test('the setup document names every tool that the server serves, no other tool and only real fields', () => {
  const text = guide();
  const tools = toolList() as { name: string; inputSchema: { properties?: Record<string, { enum?: string[] }> } }[];
  const served = tools.map((tool) => tool.name);
  const fields = tools.flatMap((tool) => Object.entries(tool.inputSchema.properties ?? {}).flatMap(([name, field]) => [name, ...(field.enum ?? [])]));
  const words = spans(section(text, 'After the setup')).filter((word) => /^[a-z_]+$/.test(word));
  assert.deepEqual(unique(words.filter((word) => served.includes(word))), unique(served));
  for (const word of words) assert.ok(served.includes(word) || fields.includes(word), `${word} is no tool and no field`);
  for (const [, word] of text.matchAll(/\bcall `([^`]+)`/gi)) assert.ok(served.includes(word), `${word} is no tool`);
});

test('the setup document names every agent that the program prints and every file, key, hook and command that the installer plans', () => {
  const text = guide();
  const where = place(TMP);
  const printed = /^Supported agents are (.+)\.$/m.exec(run(MAIN, ['install'], where).out)?.[1].split(/, | and /) ?? [];
  assert.deepEqual(printed, Object.values(NAMES));
  for (const name of printed) assert.ok(text.includes(name) || text.includes(lead(name)), name);
  const rows = table(text);
  const roaming = join(where.HOME, 'roaming');
  const shown = (path: string): string => (path.startsWith(roaming) ? `%APPDATA%${path.slice(roaming.length).replaceAll('/', '\\')}` : path.split(where.HOME).join('~'));
  const kept = [process.env.APPDATA, process.env.LOCALAPPDATA];
  process.env.APPDATA = roaming;
  delete process.env.LOCALAPPDATA;
  try {
    for (const [agent, name, marks] of PRODUCTS) {
      for (const form of Object.keys(FORMS) as Form[]) {
        for (const platform of Object.keys(SYSTEMS) as System[]) {
          const label = `${name} after the ${form} line on ${SYSTEMS[platform]}`;
          const mine = rows.filter((row) => fits(row.owner, name, form, platform));
          const home = marks ? join(where.root, `${name.replace(/\W+/g, '-')}-${platform}`) : where.HOME;
          for (const mark of marks?.[platform] ?? []) mkdirSync(join(home, mark), { recursive: true });
          const all = plan(agent, { home, app: join(home, '.agent-ctx', 'app', FORMS[form]), node: form === 'npx' ? '/opt/node/bin/node' : '', platform });
          const changes = all.filter((change) => !marks || change.run || change.after !== change.before).map((change) => ({ ...change, file: change.file.split(home).join(where.HOME) }));
          assert.equal(all.length - changes.length, marks && mine.length === 0 ? 1 : 0, label);
          for (const note of all.filter((change) => !changes.some((one) => one.what === change.what))) assert.ok(text.includes(`For ${name} on Linux and on Windows no file is written`) && / and was left alone\. To connect by hand, add /.test(note.what), label);
          assert.deepEqual(mine.flatMap((row) => row.files), changes.filter((change) => change.file).map((change) => shown(change.file)), label);
          assert.deepEqual(mine.flatMap((row) => spans(row.cell).filter((span) => span.startsWith('claude '))), changes.flatMap((change) => (change.run ? [shown(change.run.join(' '))] : [])), label);
          for (const change of changes.filter((change) => change.file && change.after !== null)) {
            const cell = mine.find((row) => row.files.includes(shown(change.file)))?.cell ?? '';
            const { keys, events } = wanted(change.after ?? '');
            for (const key of keys) assert.ok(spans(cell).some((span) => span.includes(key)), `${label} lacks ${key}`);
            assert.deepEqual(spans(/hooks for ((?:`\w+`(?:, | and )?)+)/.exec(cell)?.[1] ?? ''), events, label);
          }
        }
      }
    }
  } finally {
    for (const [k, name] of ['APPDATA', 'LOCALAPPDATA'].entries()) {
      if (kept[k] === undefined) delete process.env[name];
      else process.env[name] = kept[k];
    }
  }
  for (const row of rows.filter((row) => !/^The (program|memory)\b/.test(row.owner))) assert.ok(PRODUCTS.some(([, name]) => row.owner.startsWith(lead(name)) || row.owner.startsWith(name)), row.owner);
});

test('the setup document names the program files, the status command, the mirror forms and the leftovers of a real run in both forms', async () => {
  const text = guide();
  const rows = table(text);
  const files = (owner: string): string[] => rows.filter((row) => row.owner === owner).flatMap((row) => row.files).sort();
  for (const form of Object.keys(FORMS) as Form[]) {
    const where = place(TMP);
    mkdirSync(join(where.HOME, '.cursor'));
    const go = (args: string[]): Ran => (form === 'npx' ? run(MAIN, args, where) : one(args, where));
    const shown = (line: string): string => line.split(where.AGENT_CTX_HOME).join(MEMORY).split(where.HOME).join('~');
    const said = (args: string[]): string[] => shown(go(args).out).trimEnd().split('\n');
    const status = /^An agent checks the result with (.+ status)\.$/.exec(said(['install', '--yes']).at(-1) ?? '')?.[1] ?? '';
    assert.ok(status && blocks(text).includes(status), `${form} ${status}`);
    assert.deepEqual(files(`The program after the ${form} line`), readdirSync(join(where.AGENT_CTX_HOME, 'app')).map((name) => `${MEMORY}/app/${name}`).sort());
    await server(where, 'cursor', [['recall', { folder: '/work/kiln' }]], form === 'npx' ? [] : preload(where));
    assert.deepEqual(files('The memory'), readdirSync(where.AGENT_CTX_HOME).filter((name) => name.endsWith('.db')).map((name) => `${MEMORY}/${name}`));
    const forms = [...(said(['mirror', 'on'])[0] ?? '').matchAll(/mirror (?:on [A-Za-z]+|off)/g)].map((m) => m[0]);
    assert.equal(forms.length, 4, forms.join());
    assert.deepEqual(unique(spans(text).filter((span) => /^mirror o/.test(span))), unique(forms));
    const gone = said(['uninstall', '--yes']);
    assert.ok(spans(text).includes(gone.at(-1)?.replace('To delete the memory as well, ask an agent to run ', '') ?? ''), gone.at(-1));
    assert.deepEqual([existsSync(join(where.AGENT_CTX_HOME, 'app')), existsSync(join(where.AGENT_CTX_HOME, 'memory.db'))], [false, true]);
  }
  assert.ok(read('local/src/db.ts').includes("process.env.AGENT_CTX_HOME || join(homedir(), '.agent-ctx')"));
  assert.ok(read('local/install.sh').includes('root="${AGENT_CTX_HOME:-$HOME/.agent-ctx}"'));
  const commands = unique([...read('local/src/cli.ts').matchAll(/command === '([a-z]+)'/g)].map((m) => m[1]));
  const inner = [...read('local/src/main.ts').matchAll(/args\[0\] === '([a-z]+)'/g)].map((m) => m[1]);
  const after = code(text).flatMap((line) => [...line.matchAll(/agent-ctx(?:\.mjs)? ([a-z]+)\b/g)].map((m) => m[1]));
  const bare = spans(section(text, 'Other commands')).filter((span) => /^[a-z]+( [A-Za-z]+)*$/.test(span) && !OTHER_PROGRAMS.includes(span)).map((span) => span.split(' ')[0]);
  assert.equal(commands.length, 9, commands.join());
  for (const word of [...after, ...bare]) assert.ok(commands.includes(word) || inner.includes(word), `${word} is no command`);
  for (const word of commands) assert.ok(after.includes(word) || bare.includes(word), `${word} is missing`);
  const sources = SOURCES.map(read).join('\n');
  for (const span of spans(text).filter((span) => /^[A-Za-z][A-Za-z-]*( [A-Za-z,-]+)+\.?$/.test(span))) assert.ok(sources.includes(span), `${span} is in no source file`);
});

test('the setup document has the restart of open Claude Code sessions after a plugin update, the way on after a failed update and the status line, in the words of a real run', () => {
  const text = guide();
  const steps = section(text, 'Steps').split(/\n(?=\d+\. )/);
  const where = place(TMP);
  stub(where);
  const old = (): void => put(join(where.HOME, '.claude/plugins/installed_plugins.json'), { version: 2, plugins: { 'agent-ctx@agent-ctx': [{ scope: 'user', version: '0.0.1' }] } });
  old();
  const failed = run(MAIN, ['install', '--yes'], where, '', { STUB_FAIL: '1' }).out;
  const status = run(MAIN, ['status'], where).out;
  const done = run(MAIN, ['install', '--yes'], where).out;
  const told = (step: string, span: string, out: string): boolean => spans(step).includes(span) && out.split('\n').filter((line) => line.includes(span)).length === 1;
  assert.equal(told(steps[3], 'stays at the older version', failed) && /run the install line once more/.test(steps[3]), true, steps[3]);
  assert.equal(told(steps[4], 'older version', status), true, steps[4]);
  assert.equal(told(steps[5], 'is updated in Claude Code', done), true, steps[5]);
  const restart = steps[5].split(/(?<=\.) /).find((sentence) => sentence.includes('is updated in Claude Code')) ?? '';
  assert.match(restart.trim(), /open Claude Code session only after a restart of that session, so tell the person to restart each open Claude Code session\.$/);
  assert.equal(done.includes('stays at the older version'), false, done);
});

test('every line of the setup document outside code passes the wording check and the Markdown stays plain', () => {
  const text = guide();
  for (const line of prose(text)) assert.equal(BANNED.exec(line.replace(/`[^`\n]+`/g, 'CODE')), null, line);
  assert.equal(/```|~~~|!\[|<[a-z]|\*\*|__|^\s*[-*+] /m.exec(text.replace(/`[^`\n]+`/g, 'CODE')), null);
  assert.equal(/[^\n\x20-\x7e]/.exec(text), null);
  assert.equal(text.split('\n').filter((line) => /^\d+\. /.test(line)).length >= 3, true);
  assert.equal(text.endsWith('\n') && !text.endsWith('\n\n'), true);
});

test('the setup document has one row per agent with the exact slash text of the install for each of the seven words', () => {
  const rows = section(guide(), 'Slash commands').split('\n').filter((line) => line.startsWith('|')).slice(2).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
  const home = '/home/person';
  const names = (Object.entries(NAMES) as [Agent, string][]).flatMap(([agent, name]): [Agent, string, string][] => (agent === 'claude-code' ? [[agent, `${name} after the npx line`, '/opt/node/bin/node'], [agent, `${name} after the curl line`, '']] : [[agent, name.startsWith('the ') ? lead(name) : name, '']]));
  assert.deepEqual(rows.map((row) => row[0]), names.map(([, name]) => name));
  assert.deepEqual(section(guide(), 'Slash commands').split('\n').find((line) => line.startsWith('| Agent'))?.split('|').slice(2, -2).map((cell) => cell.trim()), [...WORDS]);
  for (const [n, [agent, name, node]] of names.entries()) {
    const p: Paths = { home, app: join(home, '.agent-ctx', 'app', node ? 'agent-ctx.mjs' : 'agent-ctx'), node, platform: 'linux' };
    assert.deepEqual(rows[n].slice(1, 8), WORDS.map((word) => (slash(agent, p, word) === null ? 'none' : `\`${slash(agent, p, word)}\``)), name);
    const folder = slashed([agent], p, true)[0]?.file.split(home).join('~') ?? '';
    const place = spans(rows[n][8])[0] ?? '';
    assert.equal(folder === '' ? place === '' || node !== '' : folder.startsWith(`${place}/`), true, `${name} ${folder} ${place}`);
  }
});

test('the pages workflow publishes the setup document and starts on a change to that document, and the README has the prompt with the published address', () => {
  const pages = read('.github/workflows/pages.yml');
  assert.match(pages, /paths:\n(\s+- \S+\n)*\s+- docs\/setup\.md\n/);
  assert.match(pages, /\n\s+- run: cp local\/install\.sh web\/dist-site\/install\.sh\n\s+- run: cp docs\/setup\.md web\/dist-site\/setup\.md\n\s+- uses: actions\/upload-pages-artifact/);
  assert.equal(pages.match(/setup\.md/g)?.length, 3);
  const readme = read('README.md');
  const site = /\n {4}curl -fsSL (\S+)\/install\.sh \| sh\n/.exec(readme)?.[1] ?? '';
  assert.ok(site, 'the README has the curl line');
  assert.ok(readme.includes(`\n    Follow ${site}/setup.md\n`), `${site}/setup.md`);
});
