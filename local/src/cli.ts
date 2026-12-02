import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { projectName, ruleLine, shortIds, type Item, type RuleBody } from '../../core/src/index.ts';
import { AUTO_RULES } from '../../service/src/engine.ts';
import { MEMORY, PROGRAM, Refusal, SETUP, caller, file, folder, open, quote, typed, type Db } from './db.ts';
import { apply, connected, detect, older, plan, slash, slashed, tidied, unplan, type Agent, type Change, type Paths } from './install.ts';
import { command as mirror } from './sync.ts';

declare const VERSION: string;

const NAMES: Record<Agent, string> = {
  'claude-code': 'Claude Code', cursor: 'the Grok Build desktop app', codex: 'Codex', gemini: 'Gemini CLI', antigravity: 'Antigravity', grok: 'the Grok Build terminal app', muse: 'Muse Code',
  copilot: 'GitHub Copilot', devin: 'Devin', kiro: 'Kiro', junie: 'Junie', opencode: 'OpenCode', zed: 'Zed', cline: 'Cline', warp: 'Warp', goose: 'goose', amp: 'Amp', droid: 'Droid', vibe: 'Mistral Vibe',
  'claude-desktop': 'the Claude desktop app',
};
const AGENTS = Object.keys(NAMES) as Agent[];
const BUILT = ['agent-ctx.mjs', 'hook.mjs', 'LICENSES.txt'];
const ONE = 'agent-ctx';
const FILES = PROGRAM ? [ONE] : BUILT;
const BACKUP = '.agent-ctx-backup';
const DONE: Record<string, string> = { install: 'installed', uninstall: 'removed', add: 'added', remove: 'removed' };
const SIGNS = ['CLAUDECODE', 'CURSOR_AGENT', 'CODEX_SANDBOX', 'GEMINI_CLI', 'GROK_SESSION_ID', 'MUSE_SESSION_ID', 'DEVIN_PROJECT_DIR', 'FACTORY_PROJECT_DIR', 'DROID_PROJECT_DIR'];
const ASKS: Agent[] = AGENTS.filter((agent) => agent !== 'claude-code');
const HELD = 'because the text has the form of an instruction to an agent';
const SHOW = 'open';
const ADDRESS = '://127.0.0.1:';
const OPENED = 'The memory page is open in the browser of the person and stays open until 30 seconds after the person closes the page.';
const CLOSED = 'The memory page could not be opened.';
const BY_PERSON = `No rule and no mode is changed by a command. The person accepts a rule, turns a rule down or off and sets the automatic mode on ${MEMORY}.`;
const STAYS = 'The plugin could not be updated from here, so the plugin stays at the older version and is updated by a new install.';
const TRUST = 'In Codex the agent-ctx hooks stay off until you trust each hook, so type /hooks in the new Codex session and trust the agent-ctx hooks.';

type Row = { kind: string; status: string | null; held: number; n: number };

const say = (...lines: string[]): void => void process.stdout.write([...new Set(lines)].map((line) => `${line}\n`).join(''));
const list = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const lead = (text: string): string => text.slice(0, 1).toUpperCase() + text.slice(1);
const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const named = (agents: Agent[]): string => list(agents.map((agent) => NAMES[agent]));
const text = (path: string): string | null => (fs.existsSync(path) ? fs.readFileSync(path, 'utf8') : null);
const real = (change: Change): boolean => !!change.run || change.after !== change.before;
const source = (name: string): string => PROGRAM || join(dirname(fileURLToPath(import.meta.url)), name);
function about(): string[] {
  const me = typed();
  return usage().map((line) => line.replace(/^agent-ctx(?= [a-z])/, me));
}

function node(): string {
  const real = fs.realpathSync(process.execPath);
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const named = join(dir, process.platform === 'win32' ? 'node.exe' : 'node');
    try {
      if (isAbsolute(dir) && fs.realpathSync(named) === real) return named;
    } catch {
      continue;
    }
  }
  return process.execPath;
}

function paths(): Paths {
  const platform = process.platform === 'darwin' || process.platform === 'win32' ? process.platform : 'linux';
  return { home: homedir(), app: join(folder(), 'app', FILES[0]), node: PROGRAM ? '' : node(), platform, state: folder(), path: process.env.PATH ?? '' };
}

function enter(line: string): Promise<boolean> {
  say(line);
  return new Promise((done) => {
    const lines = createInterface({ input: process.stdin });
    let pressed = false;
    lines.once('line', () => {
      pressed = true;
      lines.close();
    });
    lines.once('close', () => done(pressed));
  });
}

async function agreed(yes: boolean): Promise<boolean> {
  if (yes || !process.stdin.isTTY) return true;
  if (await enter('Press Enter to make these changes, or Control C to stop with nothing changed.')) return true;
  say('Nothing was changed.');
  return false;
}

function program(p: Paths): { to: string; stale: string[]; missing: string[] } {
  const to = dirname(p.app);
  const same = (name: string): boolean => {
    const [here, there] = [source(name), join(to, name)];
    if (!fs.existsSync(there)) return false;
    return fs.realpathSync(there) === fs.realpathSync(here) || (fs.statSync(there).size === fs.statSync(here).size && fs.readFileSync(there).equals(fs.readFileSync(here)));
  };
  const missing = FILES.filter((name) => !fs.existsSync(source(name)));
  return { to, missing, stale: missing.length ? [] : FILES.filter((name) => !same(name)) };
}

function place(to: string, names: string[]): void {
  fs.mkdirSync(dirname(to), { recursive: true, mode: 0o700 });
  fs.mkdirSync(to, { recursive: true, mode: 0o700 });
  for (const name of names) {
    const temp = join(to, `${name}.tmp`);
    fs.copyFileSync(source(name), temp);
    fs.chmodSync(temp, name.endsWith('.txt') ? 0o644 : 0o755);
    fs.renameSync(temp, join(to, name));
  }
}

function clear(to: string): boolean {
  fs.rmSync(join(to, 'page'), { recursive: true, force: true });
  for (const name of [...BUILT, ONE]) for (const path of [join(to, name), join(to, `${name}.tmp`)]) fs.rmSync(path, { force: true });
  try {
    fs.rmdirSync(to);
  } catch {
    return false;
  }
  try {
    fs.rmdirSync(dirname(to));
  } catch {
    return true;
  }
  return true;
}

function write(steps: () => void): boolean {
  try {
    steps();
    return true;
  } catch (error) {
    const path = (error as NodeJS.ErrnoException).path;
    say(path ? `${path} could not be written, so the work stopped there.` : error instanceof Error ? error.message : 'A file could not be written, so the work stopped there.');
    return false;
  }
}

function commands(changes: Change[]): void {
  let stays = false;
  for (const { run } of changes) {
    const update = run?.[1] === 'plugin' && run.includes('update');
    if (!run || (update && stays)) continue;
    const done = spawnSync(run[0], run.slice(1), { stdio: 'ignore', timeout: 180000, shell: process.platform === 'win32' });
    if (!done.error && done.status === 0) continue;
    stays ||= !!update;
    if (update) say(STAYS);
    else say(`The ${run[1] === 'mcp' ? 'server' : 'plugin'} could not be ${DONE[run[2]]} from here, so an agent runs the next line.`, run.map(quote).join(' '));
  }
}

async function install(yes: boolean): Promise<number> {
  const p = paths();
  const found = detect(p);
  if (!found.length) {
    say('No agent was found on this computer, so nothing was changed.', `Supported agents are ${named(AGENTS)}.`);
    return 0;
  }
  const copy = program(p);
  if (copy.missing.length) {
    say(`${list(copy.missing)} ${copy.missing.length === 1 ? 'is' : 'are'} missing beside the program, so nothing was changed.`);
    return 1;
  }
  const changes = [...found.flatMap((agent) => plan(agent, p, VERSION)), ...slashed(found, p, true)];
  const edits = changes.filter(real);
  const notes = changes.filter((change) => !real(change)).map((change) => change.what);
  say(`${lead(named(found))} ${found.length === 1 ? 'was' : 'were'} found on this computer.`);
  if (!edits.length && !copy.stale.length) {
    say(...notes, notes.length ? 'Nothing was changed.' : `${lead(named(found))} ${found.length === 1 ? 'is' : 'are'} already connected, so nothing was changed.`);
    return 0;
  }
  say(...(copy.stale.length ? [`The program is copied to ${copy.to}.`] : []), ...edits.map((change) => change.what), ...notes);
  if (!(await agreed(yes))) return 0;
  const written = write(() => {
    place(copy.to, copy.stale);
    apply(edits);
  });
  if (!written) return 1;
  commands(edits);
  const asks = found.some((agent) => ASKS.includes(agent));
  const trust = edits.some((change) => change.file === join(p.home, '.codex', 'hooks.json')) ? [TRUST] : [];
  const forms = new Map<string, Agent[]>();
  for (const agent of found) {
    const text = slash(agent, p, 'memory');
    if (text) forms.set(text, [...(forms.get(text) ?? []), agent]);
  }
  const opens = [...forms].map(([text, agents]) => `In ${named(agents)}, the memory page opens with ${text}.`);
  const rest = forms.size ? ['The words status, rules, continue, save, mirror and uninstall have the same form.'] : [];
  say(`Open a new session in ${named(found)} so the memory is loaded.`, ...(asks ? ['Approve the agent-ctx server and hooks if an agent asks.'] : []), ...trust, ...opens, ...rest, `An agent checks the result with ${typed()} status.`);
  return 0;
}

async function uninstall(yes: boolean): Promise<number> {
  const p = paths();
  const found = detect(p);
  const recorded = fs.existsSync(join(p.home, '.claude', 'plugins', 'installed_plugins.json'));
  const changes = tidied([...AGENTS.flatMap((agent) => unplan(agent, p)), ...slashed(AGENTS, p, false)], p).filter((change) => change.run?.[1] !== 'plugin' || (recorded && found.includes('claude-code')));
  const edits = changes.filter(real);
  const notes = changes.filter((change) => !real(change)).map((change) => change.what);
  const app = dirname(p.app);
  const copies: Change[] = [];
  for (const { file: path, run, after } of edits) {
    const kept = run ? null : text(path + BACKUP);
    if (kept === null) continue;
    if (kept === after) copies.push({ file: path + BACKUP, what: `${path + BACKUP} is removed, because ${path} is back to the text from before the install.`, before: kept, after: null });
    else notes.push(`${path + BACKUP} is kept as the copy from before the install, because ${path} has other changes since then.`);
  }
  const memory = fs.existsSync(file())
    ? [`The memory file ${file()} is kept.`, `To delete the memory as well, ask an agent to run ${p.platform === 'win32' ? `del ${JSON.stringify(`${file()}*`)}` : `rm -f ${quote(file())}*`}`]
    : ['No memory file exists, so nothing is kept.'];
  if (!edits.length && !fs.existsSync(app)) {
    say(...notes, 'No agent on this computer is connected to agent-ctx, so nothing was changed.', ...memory);
    return 0;
  }
  say(...edits.map((change) => change.what), ...copies.map((change) => change.what), ...(fs.existsSync(app) ? [`The program folder ${app} is removed.`] : []), ...notes);
  if (!(await agreed(yes))) return 0;
  const written = write(() => apply([...edits, ...copies]));
  if (!written) return 1;
  if (fs.existsSync(app) && !clear(app)) say(`${app} contains other files and stays in place.`);
  commands(edits);
  say(...memory);
  return 0;
}

function size(bytes: number): string {
  if (bytes < 1024) return count(bytes, 'byte');
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.round(kb).toLocaleString('en-US')} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function status(): number {
  const p = paths();
  const path = file();
  const lines = [`agent-ctx ${VERSION}`];
  if (!fs.existsSync(path)) lines.push(`No memory file exists yet at ${path}.`);
  else {
    try {
      const db = open();
      try {
        const rows = db.exec("SELECT kind, json_extract(body, '$.status') AS status, held, COUNT(*) AS n FROM items GROUP BY 1, 2, 3").toArray() as Row[];
        const sum = (keep: (row: Row) => boolean): number => rows.filter(keep).reduce((n, row) => n + Number(row.n), 0);
        const pending = sum((row) => row.kind === 'rule' && row.status === 'pending' && !row.held);
        const bytes = [path, `${path}-wal`].reduce((n, part) => n + (fs.statSync(part, { throwIfNoEntry: false })?.size ?? 0), 0);
        lines.push(`The memory file is ${path} with ${size(bytes)}.`);
        lines.push(`The memory has ${count(sum((row) => row.kind === 'card'), 'card')}, ${count(sum((row) => row.kind === 'handoff'), 'handoff')} and ${count(sum((row) => row.kind === 'rule' && row.status === 'active' && !row.held), 'active rule')}.`);
        if (pending) lines.push(`${lead(count(pending, 'rule is', 'rules are'))} pending until the person accepts ${pending === 1 ? 'the rule' : 'each rule'} or turns ${pending === 1 ? 'the rule' : 'each rule'} down on ${MEMORY}.`);
        const auto = db.exec('SELECT v FROM meta WHERE k = ?', AUTO_RULES).toArray()[0] as { v: string } | undefined;
        lines.push(`The automatic mode for rules is ${auto?.v === 'true' ? 'on' : 'off'}, and the switch is on the memory page.`);
      } finally {
        db.close();
      }
    } catch (error) {
      lines.push(error instanceof Refusal ? error.message : `The memory file at ${path} could not be opened.`);
    }
  }
  const found = detect(p);
  const on = found.filter((agent) => connected(agent, p));
  const off = found.filter((agent) => !on.includes(agent));
  lines.push(on.length ? `${lead(named(on))} ${on.length === 1 ? 'is' : 'are'} connected.` : 'No agent is connected.');
  if (off.length) lines.push(`${lead(named(off))} ${off.length === 1 ? 'was found and is' : 'were found and are'} not connected until an agent follows ${SETUP} again.`);
  const was = older(p, VERSION);
  if (was) lines.push(`The plugin agent-ctx in Claude Code is at the older version ${was} until an agent follows ${SETUP} again.`);
  say(...lines);
  return 0;
}

function memory(): Promise<number> {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !SIGNS.includes(name)));
  const child = spawn(process.execPath, [...(PROGRAM ? [] : [process.argv[1]]), 'page'], { env, detached: true, stdio: ['ignore', 'pipe', 'ignore'] });
  return new Promise((done) => {
    let kept = '';
    let over = false;
    const end = (code: number, ...lines: string[]): void => {
      if (over) return;
      over = true;
      say(...lines);
      child.stdout.destroy();
      child.unref();
      done(code);
    };
    const plain = (): string[] => kept.split('\n').filter((line) => line.trim() && !line.includes(ADDRESS));
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (part: string) => {
      kept += part;
      if (kept.includes(ADDRESS) && kept.endsWith('\n')) end(0, ...plain(), OPENED);
    });
    child.on('error', () => end(1, CLOSED));
    child.on('close', () => end(1, ...(plain().length ? plain() : [CLOSED])));
  });
}

async function rules(args: string[]): Promise<number> {
  const shown = args.length === 1 && args[0] === SHOW;
  if (args.length && !shown) {
    say(BY_PERSON);
    return 1;
  }
  if (!fs.existsSync(file())) {
    say('No rule is pending.');
    return 0;
  }
  let db: Db;
  try {
    db = open();
  } catch (error) {
    say(error instanceof Refusal ? error.message : `The memory file at ${file()} could not be opened.`);
    return 1;
  }
  let waits = false;
  try {
    await caller(db)(async (engine) => {
      const all = engine.store.rules().sort((a, b) => a.created - b.created);
      const body = (item: Item): RuleBody => item.body as RuleBody;
      const active = all.filter((item) => body(item).status === 'active' && !item.held);
      const waiting = all.filter((item) => body(item).status === 'pending');
      const pending = waiting.filter((item) => !item.held);
      const held = waiting.filter((item) => item.held);
      const ids = shortIds(all);
      const short = (item: Item): string => ids.get(item.id) ?? item.id;
      const project = (item: Item): string => `the project ${projectName(item.project) || 'unknown'}`;
      if (active.length) say(`${lead(count(active.length, 'rule is', 'rules are'))} active.`, ...active.map((item) => `${short(item)} ${ruleLine(body(item))} for ${body(item).scope === 'all' ? 'all projects' : project(item)}`));
      const rows = pending.map((item) => `${short(item)} ${ruleLine(body(item))} proposed in ${item.origin.agent} on ${new Date(item.created).toISOString().slice(0, 10)}${item.project ? `, in ${project(item)}` : ''}`);
      say(pending.length ? `${lead(count(pending.length, 'rule is', 'rules are'))} pending.` : 'No rule is pending.', ...rows);
      if (held.length) say(`${lead(count(held.length, 'rule is', 'rules are'))} held and ${held.length === 1 ? 'stays' : 'stay'} off, ${HELD}.`);
      waits = pending.length > 0;
      if (waits && !shown) say(`The person accepts a pending rule or turns the rule down on ${MEMORY}.`);
      else if (active.length && !waits) say(`The person turns an active rule off on ${MEMORY}.`);
    });
  } finally {
    db.close();
  }
  if (!waits || !shown) return 0;
  const code = await memory();
  if (code === 0) say('On that page the person accepts a pending rule or turns the rule down.');
  return code;
}

function usage(): string[] {
  return [
    `agent-ctx ${VERSION} is one memory on this computer, shared by every agent you use.`,
    `The memory is kept in one file at ${file()} and nothing stays open in the background.`,
    'agent-ctx install      connect every agent found on this computer',
    'agent-ctx status       the memory file and the connected agents',
    'agent-ctx rules        the active and pending rules, and with open the memory page when a rule is pending',
    'agent-ctx memory       the memory page in the browser of the person, with the rules and the agents',
    'agent-ctx mirror       a copy of the memory in a folder or repository of your own',
    'agent-ctx uninstall    take agent-ctx out and keep the memory',
  ];
}

export async function run(args: string[]): Promise<number> {
  const command = args.find((arg) => !arg.startsWith('-'));
  const has = (flag: string): boolean => args.includes(flag);
  if (has('--help') || has('-h')) {
    say(...about());
    return 0;
  }
  if (has('--version')) {
    say(VERSION);
    return 0;
  }
  if (command === undefined || command === 'install') return install(has('--yes'));
  if (command === 'uninstall') return uninstall(has('--yes'));
  if (command === 'status') return status();
  if (command === 'memory') return memory();
  if (command === 'page') {
    process.stdout.on('error', () => undefined);
    return (await import('./page.ts')).page({ paths, program, place, signs: SIGNS });
  }
  if (command === 'rules') return rules(args.slice(args.indexOf('rules') + 1).filter((arg) => !arg.startsWith('-')));
  if (command === 'mirror' || command === 'sync' || command === 'restore') return mirror(command, args.slice(args.indexOf(command) + 1).filter((arg) => !arg.startsWith('-')), { say, me: typed(), agreed: () => agreed(has('--yes')) });
  process.stderr.write(`${[`No command named ${command.replace(/[^\w.-]+/g, '').slice(0, 40)} exists in this version.`, ...about()].join('\n')}\n`);
  return 1;
}
