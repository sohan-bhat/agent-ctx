import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { browser, engine, overflow, waitFor, web } from './lib.mjs';

const ROOT = path.join(web, '..');
const MAIN = path.join(ROOT, 'plugins', 'claude-code', 'scripts', 'agent-ctx.mjs');
const HOOK = path.join(ROOT, 'plugins', 'claude-code', 'scripts', 'hook.mjs');
const FILES = path.join(web, 'dist-local');
const SHOTS = process.env.SHOTS ?? '';
const OPEN = /^The memory page is open at (http:\/\/127\.0\.0\.1:(\d+)\/([\w-]+)\/) and stays open until 30 seconds after you close the page\.$/m;
const REFUSED = 'Type the slash command memory in your agent to open the memory page.';
const COMMAND = 'claude plugin install agent-ctx --marketplace sohan-bhat/agent-ctx';
const PRONOUN = /\b(it|its|itself|it's)\b/i;
const MARKS = /[—–;()]| - /;
const HOSTED = /\b(account|sign in|sign out|signed|hosted|service|privacy|terms)\b/i;
const OTHER = { mcpServers: { files: { command: 'npx', args: ['-y', 'files-server'] } } };
const HARBOR = '/work/harbor';
const LANTERN = '/work/lantern';
const GOALS = { search: 'Add berth search by arrival week', taps: 'Guard berth holds against a double submit', refund: 'Finish partial berth refunds', tiles: 'Split the tile export across workers', glyphs: 'Keep shaped labels between zoom levels', live: 'Email a berth confirmation' };
const LINT = 'run the linter before each push';
const DATES = 'write every date in ISO form';
const BRANCH = 'name each branch after the ticket';
const SQUASH = 'squash the commits before a merge';
const TABS = 'indent every Makefile with tabs';
const AUTO = 'A rule in words you typed in a prompt is kept for all projects with no question.';
const TYPING = /\bterminal\b/i;
const sizes = (process.env.SIZES ?? '1440x900,390x664').split(',').filter(Boolean).map((s) => s.split('x').map(Number));
const parts = (process.env.PARTS ?? 'fetch,page,map').split(',');
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `  ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function place() {
  const dir = mkdtempSync(path.join(tmpdir(), 'agent-ctx-page-local-'));
  const where = { dir, HOME: path.join(dir, 'home'), AGENT_CTX_HOME: path.join(dir, 'memory'), bin: path.join(dir, 'bin'), log: path.join(dir, 'started.log') };
  for (const folder of [where.bin, path.join(where.HOME, '.cursor'), path.join(where.HOME, '.claude')]) mkdirSync(folder, { recursive: true });
  for (const name of ['open', 'xdg-open', 'claude']) {
    writeFileSync(path.join(where.bin, name), `#!/bin/sh\necho "${name} $*" >> "${where.log}"\n`);
    chmodSync(path.join(where.bin, name), 0o755);
  }
  writeFileSync(path.join(where.HOME, '.cursor', 'mcp.json'), `${JSON.stringify(OTHER, null, 2)}\n`);
  where.env = { PATH: `${where.bin}:/usr/bin:/bin`, HOME: where.HOME, AGENT_CTX_HOME: where.AGENT_CTX_HOME, AGENT_CTX_NO_OPEN: '1', AGENT_CTX_PAGE_DIR: FILES };
  return where;
}

async function agent(where, name, calls) {
  const child = spawn(process.execPath, [MAIN, 'mcp', '--agent', name], { env: where.env, stdio: ['pipe', 'pipe', 'pipe'] });
  const answers = new Map();
  let buffer = '';
  const all = new Promise((done) => {
    child.stdout.on('data', (d) => {
      buffer += String(d);
      for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
        const m = JSON.parse(buffer.slice(0, at));
        buffer = buffer.slice(at + 1);
        if (typeof m.id === 'number') answers.set(m.id, (m.result?.content ?? []).map((c) => c.text ?? '').join(''));
        if (answers.size === calls.length + 1) done();
      }
    });
  });
  const send = (m) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
  send({ id: 0, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'page-local', version: '1' } } });
  send({ method: 'notifications/initialized' });
  calls.forEach(([tool, args], k) => send({ id: k + 1, method: 'tools/call', params: { name: tool, arguments: args } }));
  await all;
  child.stdin.end();
  await new Promise((done) => child.on('exit', done));
  return calls.map((_, k) => answers.get(k + 1) ?? '');
}

function hook(where, name, event) {
  return spawnSync(process.execPath, [HOOK, '--agent', name], { env: where.env, input: JSON.stringify(event), encoding: 'utf8' });
}

async function seed(where) {
  await agent(where, 'claude-code', [
    ['checkpoint', { folder: HARBOR, goal: GOALS.search, changed: ['src/search/range.ts'], decisions: ['index arrivals by ISO week because weekday sorting broke across years'], commands: ['npm test'] }],
    ['checkpoint', { folder: HARBOR, goal: GOALS.taps, changed: ['src/booking/reserve.ts'], decisions: ['lock the slip row inside the transaction'] }],
    ['handoff', { folder: HARBOR, goal: GOALS.refund, done: 'Full refunds work and have tests', next: 'Partial refunds for cancels within 48 hours', files: ['src/booking/refund.ts'], check: 'npm test' }],
  ]);
  await agent(where, 'cursor', [
    ['checkpoint', { folder: LANTERN, goal: GOALS.tiles, changed: ['src/render/mod.rs'], commands: ['cargo test'] }],
    ['checkpoint', { folder: LANTERN, goal: GOALS.glyphs, changed: ['src/text/glyphs.rs'] }],
    ['rule', { text: 'Run the linter before each push', words: LINT, scope: 'all' }],
    ['rule', { text: 'Write every date in ISO form', words: DATES, scope: 'all' }],
  ]);
  const session = { session_id: 'page-local-1', cwd: HARBOR };
  hook(where, 'claude-code', { ...session, hook_event_name: 'UserPromptSubmit', prompt: 'please make the waitlist offer one freed slip to one person at a time' });
  hook(where, 'claude-code', { ...session, hook_event_name: 'PostToolUse', tool_name: 'Edit', tool_input: { file_path: 'src/waitlist/queue.ts' } });
  hook(where, 'claude-code', { ...session, hook_event_name: 'Stop', last_assistant_message: 'The waitlist now offers a freed slip to one person at a time. Tests pass.' });
}

function rows(where, query, ...args) {
  const emit = process.emitWarning;
  process.emitWarning = () => undefined;
  try {
    const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
    const db = new DatabaseSync(path.join(where.AGENT_CTX_HOME, 'memory.db'));
    try {
      return db.prepare(query).all(...args).map((r) => ({ ...r }));
    } finally {
      db.close();
    }
  } finally {
    process.emitWarning = emit;
  }
}

const stored = (where) => readdirSync(where.AGENT_CTX_HOME).filter((name) => name.startsWith('memory.db')).map((name) => readFileSync(path.join(where.AGENT_CTX_HOME, name)).toString('latin1')).join('');

const started = (where) => (existsSync(where.log) ? readFileSync(where.log, 'utf8') : '');

async function start(where, env = where.env) {
  const child = spawn(process.execPath, [MAIN, 'page'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => (out += String(d)));
  child.stderr.on('data', (d) => (out += String(d)));
  const ended = new Promise((done) => child.on('exit', (code) => done(code)));
  for (let waited = 0; !OPEN.test(out) && child.exitCode === null && waited < 20000; waited += 50) await sleep(50);
  const hit = OPEN.exec(out);
  if (!hit) throw new Error(`The page command printed no address. ${out}`);
  return { child, ended, base: hit[1], port: Number(hit[2]), token: hit[3], out: () => out };
}

function ask(port, pathname, headers = {}) {
  return new Promise((done, fail) => {
    const r = request({ host: '127.0.0.1', port, path: pathname, headers: { host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      let text = '';
      res.on('data', (d) => (text += String(d)));
      res.on('end', () => done({ status: res.statusCode, text }));
    });
    r.on('error', fail);
    r.end();
  });
}

const space = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('[aria-roledescription=space]');
    return el ? { sheets: Number(el.dataset.sheets), frames: Number(el.dataset.frames) } : null;
  });

async function ready(page) {
  await page.waitForSelector('[aria-roledescription=space][data-ready="1"]', { timeout: 30000 });
  await page.waitForTimeout(600);
  const all = page.locator('[aria-label=Projects] [role=radio]', { hasText: /^All$/ });
  if (await all.count()) {
    if ((await all.getAttribute('aria-checked')) !== 'true') await all.click();
    await page.waitForTimeout(400);
  }
}

async function menu(page, name) {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('menuitem', { name }).click();
}

async function shut(page) {
  await page.keyboard.press('Escape');
  await waitFor(() => page.evaluate(() => !document.querySelector('[role=dialog], [role=alertdialog], [data-panel]')), 3000);
  await page.waitForTimeout(300);
}

const texts = (page) =>
  page.evaluate(() => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = (n.textContent ?? '').trim();
      if (text && !n.parentElement?.closest('script, style')) out.push(text);
    }
    return out;
  });

async function run(b, w, h) {
  const tag = `${w}x${h}`;
  const touch = w < 600;
  const where = place();
  const seen = new Set();
  const errors = [];
  const urls = [];
  let server = null;
  let ctx = null;
  try {
    await seed(where);
    server = await start(where);
    const origin = `http://127.0.0.1:${server.port}`;
    check(`${tag} the page command prints the address in one line`, server.out().trim().split('\n').length === 1, server.out().trim().replace(server.token, 'TOKEN'));
    ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, ...(engine === 'firefox' ? {} : { isMobile: touch }), acceptDownloads: true, colorScheme: 'light' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin }).catch(() => {});
    await ctx.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => console.error(`csp-violation ${e.effectiveDirective} ${e.blockedURI} ${JSON.stringify(e.sample)}`));
    });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
    page.on('request', (r) => urls.push(r.url()));
    page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url().replace(server.token, 'TOKEN')}`));
    const note = async () => {
      for (const text of await texts(page)) seen.add(text);
    };
    const shot = async (view, scheme) => {
      await note();
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${view}-${tag}-${scheme}.png`) });
    };

    await page.goto(server.base);
    await ready(page);
    const kept = await page.evaluate(() => `${location.href} ${JSON.stringify(localStorage)} ${JSON.stringify(sessionStorage)} ${document.cookie}`);
    check(`${tag} after the first load the token is in no address, store or cookie of the page`, kept.startsWith(`${origin}/ `) && !kept.includes(server.token), kept.split(' ')[0]);

    const all = rows(where, 'SELECT kind, held, json_extract(body, \'$.goal\') AS goal, json_extract(body, \'$.status\') AS status FROM items');
    const notes = all.filter((i) => i.kind !== 'rule').length;
    const listed = await page.locator('[data-list] button').allTextContents();
    const shown = Object.values(GOALS).filter((goal) => goal !== GOALS.live).every((goal) => listed.some((text) => text.includes(goal)));
    let s = await space(page);
    check(`${tag} the cards and the handoff of the store are on the page`, shown && all.length >= 7 && s.sheets === notes && s.frames === 2, `${s.sheets} sheets for ${notes} stored notes, ${s.frames} frames for the pending rules`);
    const stamp = ((await page.locator('[data-readout]').textContent().catch(() => '')) ?? '').trim();
    check(`${tag} the memory page keeps the time slider and the clock`, (await page.locator('[data-slot=slider]').count()) === 1 && /\d\d:\d\d$/.test(stamp), stamp);
    const names = await page.locator('[data-agent]').evaluateAll((list) => list.map((e) => e.getAttribute('data-agent')));
    check(`${tag} the agents of the memory show by product name`, names.join() === 'Claude Code,Grok Build desktop', names.join());

    const card = page.locator('[data-list] button', { hasText: GOALS.search }).first();
    await card.focus();
    await page.keyboard.press('Enter');
    const opened = await waitFor(() => page.evaluate((t) => document.querySelector('[data-panel]')?.textContent?.includes(t) ?? false, 'index arrivals by ISO week'), 3000);
    await note();
    check(`${tag} a card opens with the saved decision`, opened);
    await shut(page);

    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.locator('#space').focus();
      await page.waitForTimeout(900);
      await shot('space', scheme);
      await menu(page, 'Rules');
      await page.getByRole('textbox', { name: 'New rule' }).waitFor();
      await page.waitForTimeout(400);
      await shot('rules', scheme);
      await shut(page);
      await page.getByRole('button', { name: 'Add agent' }).click();
      await page.locator('[data-found]').first().waitFor();
      await page.waitForTimeout(400);
      await shot('agents', scheme);
      await shut(page);
    }
    await page.emulateMedia({ colorScheme: 'light' });

    const before = s.sheets;
    const t0 = Date.now();
    await agent(where, 'cursor', [['checkpoint', { folder: HARBOR, goal: GOALS.live, changed: ['src/mail/receipt.ts'] }]]);
    const rose = await waitFor(async () => ((await space(page)).sheets > before ? Date.now() - t0 : null), 6000, 100);
    check(`${tag} a card saved by an agent shows on the open page within six seconds`, rose !== null, `${rose} ms`);

    await menu(page, 'Rules');
    await page.getByRole('textbox', { name: 'New rule' }).waitFor();
    const pending = (words) => page.locator('[data-pending]', { hasText: words });
    const lines = await page.locator('[data-pending] [data-line]').allTextContents();
    const lintId = await pending(LINT).getAttribute('data-pending');
    const datesId = await pending(DATES).getAttribute('data-pending');
    await pending(LINT).getByRole('button', { name: 'Accept' }).click();
    const accepted = await waitFor(async () => (await page.locator(`[data-rule="${lintId}"]`).count()) === 1, 3000);
    await pending(DATES).getByRole('button', { name: 'Reject' }).click();
    const rejected = await waitFor(async () => (await page.locator(`[data-rule="${datesId}"]`).count()) === 1, 3000);
    await note();
    const status = (id) => rows(where, 'SELECT json_extract(body, \'$.status\') AS status, json_extract(body, \'$.proof\') AS proof FROM items WHERE id = ?', id)[0];
    check(`${tag} a pending rule becomes active by a press and is active in the database`, lines.length === 2 && accepted && status(lintId).status === 'active' && status(lintId).proof === 'page', `${JSON.stringify(status(lintId))} after Accept on ${lines.find((l) => l.includes(LINT))}`);
    check(`${tag} a pending rule is turned off by a press on Reject`, rejected && status(datesId).status === 'off', JSON.stringify(status(datesId)));
    const next = hook(where, 'claude-code', { session_id: `page-local-${w}`, cwd: LANTERN, hook_event_name: 'UserPromptSubmit', prompt: 'continue' }).stdout;
    check(`${tag} the accepted rule reaches the next session under RULES and the rejected rule stays out`, (next.split('\nRULES\n')[1] ?? '').includes(LINT) && !next.includes(DATES));

    {
      await agent(where, 'cursor', [
        ['rule', { folder: HARBOR, text: 'Name each branch after the ticket', words: BRANCH, scope: 'all' }],
        ['rule', { folder: HARBOR, text: 'Squash the commits before a merge', words: SQUASH, scope: 'project' }],
        ['rule', { folder: HARBOR, text: 'Indent every Makefile with tabs', words: TABS, scope: 'all' }],
      ]);
      await pending(TABS).waitFor({ timeout: 8000 });
      const tabsId = await pending(TABS).getAttribute('data-pending');
      rows(where, "UPDATE items SET project = '' WHERE id = ?", tabsId);
      const stored = (words) => rows(where, "SELECT project, json_extract(body, '$.scope') AS scope, json_extract(body, '$.status') AS status FROM items WHERE kind = 'rule' AND json_extract(body, '$.words') = ?", words)[0];
      const harbor = stored(BRANCH).project;
      const choices = await pending(BRANCH).getByRole('radio').evaluateAll((list) => list.map((e) => `${e.textContent.trim()} ${e.getAttribute('aria-checked')}`));
      const bare = await waitFor(async () => (await pending(TABS).getByRole('radio').count()) === 0, 8000);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `rule-controls-${tag}-light.png`) });
      await pending(BRANCH).getByRole('radio', { name: 'Only this project' }).click();
      await pending(BRANCH).getByRole('button', { name: 'Accept' }).click();
      await waitFor(async () => (await pending(BRANCH).count()) === 0, 3000);
      await pending(SQUASH).getByRole('button', { name: 'Accept' }).click();
      await waitFor(async () => (await pending(SQUASH).count()) === 0, 3000);
      await pending(TABS).getByRole('button', { name: 'Accept' }).click();
      await waitFor(async () => (await pending(TABS).count()) === 0, 3000);
      await note();
      const kept = [BRANCH, SQUASH, TABS].map(stored);
      check(`${tag} Accept keeps a pending rule for the one project only after a press on Only this project`, choices.join() === 'All projects true,Only this project false' && !!harbor && JSON.stringify(kept[0]) === JSON.stringify({ project: harbor, scope: 'project', status: 'active' }) && JSON.stringify(kept[1]) === JSON.stringify({ project: '', scope: 'all', status: 'active' }), `${choices.join()} | ${JSON.stringify(kept.slice(0, 2))}`);
      check(`${tag} a pending rule with no project has no choice and is kept for all projects`, bare && JSON.stringify(kept[2]) === JSON.stringify({ project: '', scope: 'all', status: 'active' }), JSON.stringify(kept[2]));
      const first = (id, cwd) => hook(where, 'claude-code', { session_id: id, cwd, hook_event_name: 'UserPromptSubmit', prompt: 'continue' }).stdout;
      const far = first(`page-scope-far-${w}`, LANTERN);
      const near = first(`page-scope-near-${w}`, HARBOR);
      check(`${tag} the rule for one project reaches a session of that project alone`, near.includes(BRANCH) && near.includes(SQUASH) && !far.includes(BRANCH) && far.includes(SQUASH) && far.includes(TABS));

      const toggle = page.locator(`[id="rule-${lintId}"]`);
      await toggle.click();
      const off = await waitFor(() => status(lintId).status === 'off', 3000);
      const quiet = first(`page-off-${w}`, LANTERN);
      check(`${tag} the switch of an active rule turns that rule off for the next session`, off && !quiet.includes(LINT) && quiet.includes(SQUASH), JSON.stringify(status(lintId)));

      const mode = () => rows(where, "SELECT v FROM meta WHERE k = 'auto-rules'")[0]?.v ?? 'none';
      const auto = page.locator('[id="auto-rules"]');
      const told = ((await page.locator('[data-auto]').textContent()) ?? '').trim();
      const was = `${await auto.getAttribute('aria-checked')} ${mode()}`;
      await auto.click();
      const on = await waitFor(() => mode() === 'true', 3000);
      const lit = await waitFor(async () => (await auto.getAttribute('aria-checked')) === 'true', 3000);
      await auto.click();
      const back = await waitFor(() => mode() === 'false', 3000);
      check(`${tag} one switch with one plain line turns the automatic mode on and off`, told === `Automatic mode${AUTO}` && was === 'false none' && on && lit && back && (await page.getByRole('switch', { name: /Automatic mode/ }).count()) === 1, `${told} | ${was} | ${lit}`);
    }
    await shut(page);

    const mcp = path.join(where.HOME, '.cursor', 'mcp.json');
    const hooks = path.join(where.HOME, '.cursor', 'hooks.json');
    const original = readFileSync(mcp, 'utf8');
    const app = path.join(where.AGENT_CTX_HOME, 'app');
    await page.getByRole('button', { name: 'Add agent' }).click();
    const row = (id) => page.locator(`[data-found="${id}"]`);
    await row('cursor').waitFor();
    const found = await page.locator('[data-found]').evaluateAll((list) => list.map((e) => `${e.getAttribute('data-found')} ${e.getAttribute('data-connected')} ${e.querySelector('button')?.textContent}`));
    check(`${tag} the add agent view lists the agents found on this computer with one button each`, found.join() === 'claude-code 0 Connect,cursor 0 Connect', found.join());
    await row('cursor').getByRole('button', { name: 'Connect' }).click();
    await page.locator('[data-plan=cursor] [data-lines]').waitFor();
    const plan = await page.locator('[data-plan=cursor] [data-lines] li').allTextContents();
    const wanted = [`The program is copied to ${app}.`, `The server agent-ctx is added to ${mcp}.`, `${hooks} is created with the agent-ctx hooks for sessionStart, beforeSubmitPrompt, postToolUse, afterAgentResponse and stop.`];
    await note();
    const wide = await overflow(page);
    const past = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll('[role=dialog], [role=dialog] li')].map((e) => e.scrollWidth - e.clientWidth)));
    check(`${tag} Connect for Grok Build desktop shows the plain lines and writes nothing yet`, JSON.stringify(plan) === JSON.stringify(wanted) && readFileSync(mcp, 'utf8') === original && !existsSync(hooks) && !existsSync(app), plan.join(' | '));
    check(`${tag} the lines with long paths stay inside the screen and inside the dialog`, wide.scroll <= 0 && !wide.wide.length && past <= 0, `${JSON.stringify(wide)}, ${past} px past the dialog`);
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `plan-${tag}-light.png`) });
    await page.locator('[data-plan=cursor]').getByRole('button', { name: 'Connect' }).click();
    const on = await waitFor(async () => (await row('cursor').getAttribute('data-connected').catch(() => null)) === '1', 4000);
    const told = (await page.locator('[data-said]').textContent())?.trim();
    await note();
    const doc = JSON.parse(readFileSync(mcp, 'utf8'));
    const wrote = Object.keys(doc.mcpServers).join() === 'files,agent-ctx' && doc.mcpServers['agent-ctx'].args[0] === path.join(app, 'agent-ctx.mjs') && existsSync(hooks) && readFileSync(hooks, 'utf8').includes(`${path.join(app, 'hook.mjs')} --agent cursor`) && existsSync(path.join(app, 'hook.mjs'));
    check(`${tag} the second press writes the two files and the row turns to Disconnect`, on && wrote && told === 'Open a new session in Grok Build desktop so the memory is loaded.' && (await row('cursor').locator('button').textContent()) === 'Disconnect', told);
    await row('cursor').getByRole('button', { name: 'Disconnect' }).click();
    await page.locator('[data-plan=cursor] [data-lines]').waitFor();
    const undo = await page.locator('[data-plan=cursor] [data-lines] li').allTextContents();
    await note();
    const still = existsSync(hooks) && readFileSync(mcp, 'utf8') !== original;
    await page.locator('[data-plan=cursor]').getByRole('button', { name: 'Disconnect' }).click();
    const off = await waitFor(async () => (await row('cursor').getAttribute('data-connected').catch(() => null)) === '0', 4000);
    check(`${tag} Disconnect shows the lines first and then restores the files`, undo.length === 3 && still && off && readFileSync(mcp, 'utf8') === original && !existsSync(hooks) && readdirSync(path.dirname(mcp)).join() === 'mcp.json', undo.join(' | '));
    await row('claude-code').getByRole('button', { name: 'Connect' }).click();
    const pane = page.locator('[data-plan=claude-code]');
    await pane.locator('code').waitFor();
    const typed = (await pane.locator('code').textContent())?.trim();
    const pills = await pane.getByRole('button', { name: 'Connect' }).count();
    await pane.getByRole('button', { name: 'Copy' }).click();
    const copied = await waitFor(() => pane.getByRole('button', { name: 'Copied' }).count(), 2000);
    const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
    await note();
    check(`${tag} Claude Code gets the line to type with a Copy button and no command is run`, typed === COMMAND && pills === 0 && !!copied && (clip === null || clip === COMMAND) && !/^claude /m.test(started(where)), `${typed}, clipboard ${clip === null ? 'not readable in this browser' : 'holds the line'}`);
    await shut(page);

    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), menu(page, 'Export')]);
    const zip = path.join(where.dir, 'export.zip');
    await download.saveAs(zip);
    const names2 = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' });
    const items = execFileSync('unzip', ['-p', zip, 'agent-ctx/projects/*/items.jsonl'], { encoding: 'utf8' });
    check(`${tag} Export gives a zip with the items`, /handoff\.md/.test(names2) && /rules\.jsonl/.test(names2) && [GOALS.search, GOALS.tiles, GOALS.refund, GOALS.live].every((goal) => items.includes(goal)), `${items.split('\n').filter(Boolean).length} item lines`);

    const bare = await ask(server.port, '/api/space');
    const wrong = await ask(server.port, `/${server.token.slice(0, -1)}${server.token.endsWith('A') ? 'B' : 'A'}/api/space`);
    const foreign = await ask(server.port, `/${server.token}/api/space`, { host: `evil.example:${server.port}` });
    const cross = await ask(server.port, `/${server.token}/api/space`, { origin: 'https://evil.example' });
    const fine = await ask(server.port, `/${server.token}/api/space`);
    check(`${tag} a call without the token is refused`, bare.status === 403 && wrong.status === 403 && bare.text.trim() === REFUSED && fine.status === 200, `${bare.status} and ${wrong.status}`);
    check(`${tag} a call with a foreign Host or a foreign Origin is refused`, foreign.status === 403 && cross.status === 403 && !foreign.text.includes(GOALS.search), `${foreign.status} and ${cross.status}`);

    s = await space(page);
    const o = await overflow(page);
    check(`${tag} nothing is wider than the screen`, o.scroll <= 0 && !o.wide.length, JSON.stringify(o));

    const had = stored(where).includes(GOALS.search);
    await menu(page, 'Delete memory');
    await page.locator('#confirm-delete').waitFor();
    await note();
    await page.locator('#confirm-delete').fill('delete');
    await page.getByRole('button', { name: 'Delete memory' }).click();
    const empty = await waitFor(() => page.getByText('Press Add agent to begin.').count(), 8000);
    await note();
    const left = ['items', 'events', 'sessions', 'projects', 'agents'].map((table) => rows(where, `SELECT COUNT(*) AS n FROM ${table}`)[0].n);
    check(`${tag} Delete memory empties the memory and no saved text stays in the files`, had && !!empty && left.join() === '0,0,0,0,0' && !stored(where).includes(GOALS.search) && !stored(where).includes(LINT), `rows ${left.join(' ')}`);

    const words = [...seen];
    const bad = words.filter((text) => PRONOUN.test(text) || MARKS.test(text));
    check(`${tag} no text node has the word it, a dash as punctuation, a semicolon or a parenthesis`, words.length > 40 && !bad.length, bad.length ? bad.join(' | ') : `${words.length} text nodes read`);
    const told2 = words.filter((text) => HOSTED.test(text));
    check(`${tag} no text node names an account, a sign in or a hosted service`, !told2.length, told2.join(' | '));
    const typing = words.filter((text) => TYPING.test(text));
    check(`${tag} no text node names a terminal`, words.includes('The plugin for Claude Code is installed with this line.') && !typing.length, typing.join(' | '));

    const outside = urls.filter((u) => !u.startsWith(`${origin}/`) && !u.startsWith('data:') && !u.startsWith('blob:'));
    check(`${tag} no request leaves the loopback address`, urls.length > 10 && !outside.length, outside.length ? outside.join(' | ') : `${urls.length} requests, all to ${origin}`);
    check(`${tag} no console error on the page`, !errors.length, errors.join(' | '));

    check(`${tag} no browser was opened by the page command`, !/^(open|xdg-open) /m.test(started(where)), started(where).trim().replace(server.token, 'TOKEN'));
    const again = await page.goto(`${origin}/`);
    check(`${tag} a load of the address without the token gets the one plain line`, again.status() === 403 && (await page.locator('body').textContent()).trim() === REFUSED);
    await ctx.close();
    ctx = null;
    const closed = Date.now();
    await sleep(20000);
    const alive = server.child.exitCode === null;
    const code = await Promise.race([server.ended, sleep(20000).then(() => 'not ended')]);
    check(`${tag} the server process is gone 40 seconds after the page closed`, alive && code === 0, `alive at 20 s, exit ${code} after ${Math.round((Date.now() - closed) / 1000)} s`);
  } finally {
    if (ctx) await ctx.close();
    if (server && server.child.exitCode === null) server.child.kill('SIGTERM');
    rmSync(where.dir, { recursive: true, force: true });
  }
}

async function fetched(b) {
  const { NAME, pack } = await import(pathToFileURL(path.join(web, 'pack.mjs')).href);
  const where = place();
  const made = pack(FILES, path.join(where.dir, 'release', NAME));
  const bytes = readFileSync(made.path);
  const sum = (data) => `${createHash('sha256').update(data).digest('hex')}  ${NAME}\n`;
  let sums = sum(Buffer.from('other bytes'));
  const site = createServer((req, res) => {
    const name = (req.url ?? '').slice(1);
    if (name === NAME) return void res.writeHead(200).end(bytes);
    if (name === 'SHA256SUMS') return void res.writeHead(200).end(sums);
    res.writeHead(404).end();
  });
  await new Promise((done) => site.listen(0, '127.0.0.1', done));
  const { AGENT_CTX_PAGE_DIR: _unused, ...rest } = where.env;
  const env = { ...rest, AGENT_CTX_RELEASES: `http://127.0.0.1:${site.address().port}` };
  const kept = path.join(where.AGENT_CTX_HOME, 'app', 'page');
  let server = null;
  let ctx = null;
  try {
    await seed(where);
    const bad = spawn(process.execPath, [MAIN, 'page'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let said = '';
    bad.stdout.on('data', (d) => (said += String(d)));
    const code = await Promise.race([new Promise((done) => bad.on('exit', done)), sleep(15000).then(() => 'not ended')]);
    if (bad.exitCode === null) bad.kill('SIGTERM');
    check('a wrong hash ends in one plain line and keeps no page files', code === 1 && said.trim() === 'The fetched page files do not match the hash in SHA256SUMS, so nothing was kept.' && !existsSync(path.join(where.AGENT_CTX_HOME, 'app')), `exit ${code}, ${said.trim().split('\n')[0]}`);
    sums = sum(bytes);
    server = await start(where, env);
    ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
    await page.goto(server.base);
    await ready(page);
    const s = await space(page);
    const lines = server.out().trim().split('\n');
    const whole = made.files.every((name) => existsSync(path.join(kept, ...name.split('/'))));
    check('the page files fetched from a release address with a good hash draw the memory', lines.length === 2 && lines[0] === `The page files were fetched once and are kept in ${kept}.` && whole && s.sheets >= 5 && !errors.length, `${made.files.length} files in ${made.size} bytes, ${s.sheets} sheets${errors.length ? `, ${errors.join(' | ')}` : ''}`);
  } finally {
    if (ctx) await ctx.close();
    if (server && server.child.exitCode === null) server.child.kill('SIGTERM');
    await new Promise((done) => site.close(done));
    rmSync(where.dir, { recursive: true, force: true });
  }
}

const STOCK = [['ferry', 1], ['almanac', 2], ['compass', 1], ['tidepool', 3], ['quarry', 6], ['orchard', 2], ['loom', 9], ['kiln', 4], ['lantern', 14], ['harbor', 7]];
const VERBS = ['Chart', 'Mend', 'Weigh', 'Sort', 'Label', 'Trim', 'Stack', 'Rinse', 'Carve', 'Fold', 'Braid', 'Polish', 'Gather', 'Measure'];
const PARTS_OF = ['ledger', 'gate', 'rope', 'crate', 'lamp', 'shelf', 'valve', 'ramp', 'bell', 'hatch', 'winch', 'dial', 'crank', 'vane'];

function stock() {
  const calls = [];
  for (const [name, cards] of STOCK) {
    for (let k = 0; k < cards; k++) {
      const part = PARTS_OF[(k * 3 + name.length) % PARTS_OF.length];
      const why = (n) => `the ${name} crew found in round ${k + 1} that the ${part} log lost rows whenever two people saved within one minute, and the fix of pass ${n} keeps one writer per ${part} with a queue behind`;
      calls.push(['checkpoint', { folder: `/work/${name}`, goal: `${VERBS[k]} the ${part} records of the ${name} crew, round ${k + 1}`, changed: [`src/${name}/${part}-${k}.ts`, `src/${name}/${part}-${k}-queue.ts`, `test/${name}/${part}-${k}.test.ts`], decisions: [`keep the ${part} table sorted by day because ${why(1)}`, `store each ${part} weight in grams because ${why(2)}`, `write the ${part} totals once per night because ${why(3)}`], dead_ends: [`a lock file per ${part} failed on the shared drive of the ${name} crew, since two machines held the same lock for a whole minute`], open: [`the ${part} export of round ${k + 1} still needs a column for the unit and a test with an empty day`], commands: [`npm test -- ${part}-${k}`, `npm run lint -- src/${name}`] }]);
    }
  }
  calls.push(['handoff', { folder: '/work/harbor', goal: 'Finish the tide table for the harbor crew', done: 'The table loads and sorts by day', next: 'Add the spring tide rows and the test for a leap day', files: ['src/harbor/tide.ts'], check: 'npm test -- tide' }]);
  return calls;
}

function post(server, pathname, body) {
  return new Promise((done, fail) => {
    const origin = `http://127.0.0.1:${server.port}`;
    const r = request({ host: '127.0.0.1', port: server.port, method: 'POST', path: `/${server.token}/api${pathname}`, headers: { host: `127.0.0.1:${server.port}`, origin, 'content-type': 'application/json' } }, (res) => {
      res.resume();
      res.on('end', () => done(res.statusCode));
    });
    r.on('error', fail);
    r.end(JSON.stringify(body));
  });
}

const hex = (page, name) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim().toLowerCase(), name);

const inked = (page, x, y, r = 7) =>
  page.evaluate(
    ([px, py, pr]) => {
      const el = document.querySelector('[data-map] canvas');
      const k = el.width / el.getBoundingClientRect().width;
      const size = Math.max(2, Math.round(pr * 2 * k));
      const data = el.getContext('2d').getImageData(Math.round((px - pr) * k), Math.round((py - pr) * k), size, size).data;
      const seen = new Map();
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] !== 255) continue;
        const c = `#${[data[i], data[i + 1], data[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
        seen.set(c, (seen.get(c) ?? 0) + 1);
      }
      return [...seen.entries()].filter(([, n]) => n >= 4).map(([c]) => c);
    },
    [x, y, r],
  );

const mapState = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('[data-map]');
    const el = root?.querySelector('canvas');
    if (!root || !el) return null;
    return { picked: root.getAttribute('data-picked'), layers: Number(root.getAttribute('data-layers')), draws: Number(el.dataset.draws ?? 0), cells: Number(el.dataset.cells ?? 0), line: root.querySelector('[data-map-line]')?.textContent?.trim() ?? '', width: el.width, css: el.getBoundingClientRect().width, dpr: devicePixelRatio, spots: window.__map?.spots() ?? [], grid: window.__map?.grid() ?? null, tile: window.__map?.tile() ?? 0, marks: window.__map?.marks() ?? null, ease: window.__map?.ease ?? 0, text: window.__text ?? -1 };
  });

async function mapped(b, w, h) {
  const tag = `${w}x${h}`;
  const touch = w < 600;
  const dpr = touch ? 3 : 2;
  const where = place();
  const errors = [];
  const seen = new Set();
  let server = null;
  let ctx = null;
  try {
    const saved = await agent(where, 'claude-code', stock());
    server = await start(where);
    const all = (await ask(server.port, `/${server.token}/api/map`)).text;
    const empty = JSON.parse(all);
    ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, ...(engine === 'firefox' ? {} : { isMobile: touch }), colorScheme: 'dark' });
    await ctx.addInitScript(() => {
      window.__text = 0;
      for (const name of ['fillText', 'strokeText']) {
        const draw = CanvasRenderingContext2D.prototype[name];
        CanvasRenderingContext2D.prototype[name] = function (...a) {
          window.__text++;
          return draw.apply(this, a);
        };
      }
      document.addEventListener('securitypolicyviolation', (e) => console.error(`csp-violation ${e.effectiveDirective} ${e.blockedURI} ${JSON.stringify(e.sample)}`));
    });
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
    await page.goto(server.base);
    await ready(page);
    const views = await page.locator('[aria-label=Views] [role=radio]').evaluateAll((list) => list.map((e) => `${e.textContent.trim()} ${e.getAttribute('aria-checked')}`));
    await page.locator('[aria-label=Views] [role=radio]', { hasText: 'Map' }).click();
    await page.waitForSelector('[data-map="1"] canvas[data-draws]', { timeout: 10000 });
    await page.waitForTimeout(500);
    let m = await mapState(page);
    const order = [...empty.projects].filter((p) => p.chars > 0).sort((x, y) => y.newest - x.newest || y.chars - x.chars || (x.key < y.key ? -1 : 1));
    const own = order.slice(0, 7);
    const rest = order.slice(7);
    const about = (chars) => {
      const n = Math.round(chars / 4);
      return `${n.toLocaleString()} ${n === 1 ? 'token' : 'tokens'} ${n === 1 ? 'is' : 'are'}`;
    };
    const lineOf = (p) => `About ${about(p.chars)} stored for ${p.name}, and about ${about(p.start)} handed to a new session there at the start.`;
    check(`${tag} the memory page has the views Space and Map and the Space view comes first`, views.join() === 'Space true,Map false' && !(await page.locator('[aria-roledescription=space]').count()), views.join());
    check(`${tag} ten stored projects give seven layers and one shared bottom layer, with the newest save on top and picked`, saved.filter(Boolean).length === stock().length && order.length === 10 && order[0].name === 'harbor' && m.layers === 8 && m.picked === own[0].key && m.spots.map((s) => s.key).join() === [...own.map((p) => p.key), 'rest'].join(), `${m.layers} layers for ${order.length} projects, ${m.spots.map((s) => s.key.replace('folder:', '')).join(' ')}`);
    const least = Math.min(...m.spots.map((s) => s.tall));
    const free = m.spots.filter((s) => s.tall > least + 0.01);
    const rate = free.map((s) => s.tall / s.chars);
    const floor = m.spots.filter((s) => s.tall <= least + 0.01);
    check(`${tag} the thickness of a layer follows the stored tokens and a small project keeps a visible thickness`, free.length >= 5 && Math.max(...rate) / Math.min(...rate) < 1.001 && floor.length >= 1 && floor.every((s) => s.chars * rate[0] < least) && m.spots[7].chars === rest.reduce((n, p) => n + p.chars, 0) && least >= 2.5, m.spots.map((s) => `${s.tall.toFixed(1)} for ${s.chars}`).join(', '));
    check(`${tag} the line under the picture names the picked project, the stored tokens and the tokens of a first prompt at four characters per token`, m.line === lineOf(own[0]) && own[0].start > 400, m.line);
    check(`${tag} the canvas has one device pixel per pixel and a whole number of device pixels per cell`, m.dpr === dpr && Math.abs(m.width - m.css * dpr) <= 1 && Number.isInteger(m.grid.pitch) && m.grid.pitch >= 4 * dpr && m.cells > 800, `${m.width} px for ${m.css} CSS px at ${m.dpr}, a cell every ${m.grid.pitch} px, ${m.cells} cells`);

    const quiet = m.draws;
    await page.waitForTimeout(1200);
    m = await mapState(page);
    check(`${tag} nothing is drawn while nothing changes`, m.draws === quiet, `${quiet} draws, then ${m.draws} after 1.2 s`);
    const box = await page.locator('[data-map] canvas').boundingBox();
    const tap = async (s) => (touch ? page.touchscreen.tap(box.x + s.x, box.y + s.y) : page.mouse.click(box.x + s.x, box.y + s.y));
    await tap(m.spots[1]);
    await waitFor(async () => (await mapState(page)).picked === own[1].key, 2000);
    await page.waitForTimeout(600);
    const eased = await mapState(page);
    await page.waitForTimeout(700);
    m = await mapState(page);
    check(`${tag} a press on a layer picks that project with an ease of at most 200 ms and then the drawing stops`, eased.picked === own[1].key && eased.line === lineOf(own[1]) && eased.draws >= quiet + 2 && m.draws === eased.draws && m.ease > 0 && m.ease <= 200, `${eased.draws - quiet} draws in an ease of ${m.ease} ms`);
    await tap(m.spots[7]);
    await waitFor(async () => (await mapState(page)).picked === 'rest', 2000);
    m = await mapState(page);
    check(`${tag} the bottom layer stands for the three oldest projects`, m.picked === 'rest' && m.line === `About ${about(rest.reduce((n, p) => n + p.chars, 0))} stored for the 3 oldest projects.`, m.line);

    const radios = page.locator('[aria-label="Projects in the memory map"] [role=radio]');
    await radios.first().focus();
    const walked = [(await mapState(page)).picked];
    for (let k = 1; k < 8; k++) {
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(120);
      walked.push((await mapState(page)).picked);
    }
    const ring = await page.evaluate(() => getComputedStyle(document.querySelector('[data-map] #space')).outlineStyle);
    check(`${tag} the arrow keys reach every layer and the picture has a focus ring`, (await radios.count()) === 8 && walked.join() === [...own.map((p) => p.key), 'rest'].join() && ring === 'solid', `${walked.map((k) => k.replace('folder:', '')).join(' ')}, outline ${ring}`);
    await radios.first().focus();
    await page.waitForTimeout(500);

    const table = await page.locator('[data-map] table tbody tr').evaluateAll((list) => list.map((tr) => [...tr.children].map((c) => c.textContent.trim()).join('|')));
    const wanted = order.map((p) => `${p.name}|${Math.round(p.chars / 4).toLocaleString()}|${Math.round(p.start / 4).toLocaleString()}`);
    check(`${tag} a table for screen readers holds the stored tokens and the start tokens of every project`, table.slice(0, -1).join() === wanted.join() && table.at(-1) === 'Active rules for all projects|0', table.slice(0, 3).join(' '));

    const bare = await mapState(page);
    const texts0 = bare.text;
    check(`${tag} with no active rule for all projects no blue tile floats above the stack`, empty.rules.chars === 0 && bare.tile === 0 && !bare.marks.blue);
    const rule = async (text) => {
      await menu(page, 'Rules');
      await page.getByRole('textbox', { name: 'New rule' }).fill(text);
      await page.getByRole('button', { name: 'Add', exact: true }).click();
      await page.locator('[data-rule]', { hasText: text }).waitFor({ timeout: 4000 });
      await shut(page);
    };
    await rule('run the linter before each push');
    await waitFor(async () => (await mapState(page)).tile > 0, 8000);
    const small = await mapState(page);
    await rule('write every date in ISO form and name each branch after the ticket that asked for the change');
    await rule('squash the commits before a merge and keep the subject line under fifty characters');
    await waitFor(async () => (await mapState(page)).tile > small.tile, 8000);
    m = await mapState(page);
    const ruled = JSON.parse((await ask(server.port, `/${server.token}/api/map`)).text);
    check(`${tag} the blue tile appears with the first active rule for all projects and grows with the tokens of those rules`, small.tile > 0 && m.tile > small.tile && ruled.rules.items === 3, `${small.tile.toFixed(1)} cells, then ${m.tile.toFixed(1)} cells for ${Math.round(ruled.rules.chars / 4)} tokens`);

    for (const scheme of ['dark', 'light']) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(500);
      m = await mapState(page);
      const [blue, pink] = [await hex(page, '--agent-1'), await hex(page, '--save')];
      const at = (mark) => (mark ? inked(page, mark.x, mark.y) : []);
      const got = { tile: await at(m.marks.blue), save: await at(m.marks.pink), band: await at(m.marks.band), plain: await at(m.spots[3]) };
      check(`${tag} ${scheme} the tiles and the band of the picked layer carry the blue and the pink of the page`, got.tile.includes(blue) && got.save.includes(pink) && got.band.includes(blue) && !got.band.includes(pink) && got.plain.length > 0 && !got.plain.includes(blue) && !got.plain.includes(pink), `${JSON.stringify(got)} for blue ${blue} and pink ${pink}`);
      for (const text of await texts(page)) seen.add(text);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `map-${tag}-${scheme}.png`) });
    }
    const share = ruled.projects.find((p) => p.key === own[0].key);
    m = await mapState(page);
    check(`${tag} the band of the picked layer has the share that the notes of the project add to a first prompt`, Math.abs(m.spots[0].share - share.own / share.chars) < 1e-9 && share.own < share.start && share.own > 0, `${(m.spots[0].share * 100).toFixed(1)} percent, ${share.own} of ${share.chars} characters, ${share.start} characters in the whole first prompt`);

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.waitForTimeout(400);
    const still = (await mapState(page)).draws;
    await tap(m.spots[2]);
    await waitFor(async () => (await mapState(page)).picked === own[2].key, 2000);
    await page.waitForTimeout(500);
    m = await mapState(page);
    check(`${tag} with reduced motion a pick is drawn once`, m.picked === own[2].key && m.draws === still + 1, `${m.draws - still} draws`);
    check(`${tag} no word and no number is drawn inside the canvas`, texts0 === 0 && m.text === 0 && m.draws > 8, `${m.text} text calls in ${m.draws} draws`);
    const o = await overflow(page);
    check(`${tag} the map view is no wider than the screen`, o.scroll <= 0 && !o.wide.length, JSON.stringify(o));
    const words = [...seen];
    const bad = words.filter((text) => PRONOUN.test(text) || MARKS.test(text) || TYPING.test(text));
    check(`${tag} the map view has no word it, no dash, no semicolon, no parenthesis and no terminal`, words.length > 20 && !bad.length, bad.join(' | '));
    await page.locator('[aria-label=Views] [role=radio]', { hasText: 'Space' }).click();
    await ready(page);
    const s = await space(page);
    check(`${tag} the Space view comes back with the stored notes`, s.sheets > 10 && !(await page.locator('[data-map]').count()), `${s.sheets} sheets`);
    check(`${tag} the map view has no console error`, !errors.length, errors.join(' | '));
  } finally {
    if (ctx) await ctx.close();
    if (server && server.child.exitCode === null) server.child.kill('SIGTERM');
    rmSync(where.dir, { recursive: true, force: true });
  }
}

if (!existsSync(path.join(FILES, 'index.html'))) {
  console.log(`No built page was found in ${FILES}. Run npm --prefix web run build:local first.`);
  process.exit(1);
}
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const b = await browser();
try {
  if (parts.includes('fetch')) {
    try {
      await fetched(b);
    } catch (e) {
      check('the fetch path runs to the end', false, String(e?.message ?? e).split('\n')[0]);
    }
  }
  for (const [w, h] of sizes) {
    for (const [part, go] of [['page', run], ['map', mapped]]) {
      if (!parts.includes(part)) continue;
      try {
        await go(b, w, h);
      } catch (e) {
        check(`${w}x${h} ${part} runs to the end`, false, String(e?.message ?? e).split('\n')[0]);
      }
    }
  }
} finally {
  await b.close();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
