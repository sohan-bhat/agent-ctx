import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test as plainTest } from 'node:test';
import { CALL_CHARS, FOOTER, HEADER, INDEX, NO_NEXT, SCOPE } from '../../core/src/index.ts';
import { MAX, SAY } from '../../service/src/limits.ts';
import { CAPS, local } from '../src/db.ts';
import { HOOK, MAIN, hook, place, rows, run, server, type Json, type Place } from './kit.ts';

const TMP = mkdtempSync(join(tmpdir(), 'agent-ctx-event-'));
const KILN = '/work/kiln';
const ASK = 'Glaze the kiln shelf with the cone 6 mix';
const REPLY = 'The shelf is glazed and the kiln is loaded.';
const CURSOR = { CURSOR_VERSION: '3.2.0' };
const SILENT = { code: 0, out: '', err: '' };

after(() => rmSync(TMP, { recursive: true, force: true }));

function test(name: string, fn: () => void | Promise<void>): void {
  void plainTest(name, { timeout: 120000 }, fn);
}

const claude = (name: string, more: Json = {}, session = 's-1'): Json => ({ session_id: session, transcript_path: '/work/log/turns.jsonl', cwd: KILN, permission_mode: 'default', hook_event_name: name, ...more });
const cursor = (name: string, more: Json = {}, session = 'c-3'): Json => ({ conversation_id: session, generation_id: 'g-1', model: 'model-c', hook_event_name: name, cursor_version: '3.2.0', workspace_roots: [KILN], ...more });
const made = (tool: string, input: Json): Json => ({ tool_name: tool, tool_input: input, tool_use_id: 'use-1', tool_response: { stdout: 'tool-result-text' } });
const quiet = (r: { code: number | null; out: string; err: string }): { code: number | null; out: string; err: string } => ({ code: r.code, out: r.out, err: r.err });
const count = (where: Place, table: string): number => (existsSync(join(where.AGENT_CTX_HOME, 'memory.db')) ? rows<{ n: number }>(where, `SELECT COUNT(*) AS n FROM ${table}`)[0].n : 0);
const context = (out: string): string => (JSON.parse(out) as { additional_context: string }).additional_context;

function session(where: Place): void {
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: ASK }))), SILENT);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostToolUse', made('Write', { file_path: `${KILN}/glaze.md`, content: 'cone 6' })))), SILENT);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('Stop', { last_assistant_message: REPLY }))), SILENT);
}

test('a Claude Code session is stored by three hook runs and the next session gets the handoff as plain text', () => {
  const where = place(TMP);
  session(where);
  assert.deepEqual(rows<{ t: string; text: string | null; path: string | null }>(where, 'SELECT t, text, path FROM events ORDER BY at, t'), [
    { t: 'prompt', text: ASK, path: null },
    { t: 'edit', text: null, path: `${KILN}/glaze.md` },
    { t: 'stop', text: REPLY, path: null },
  ]);
  assert.deepEqual(rows<{ kind: string; agent: string; via: string }>(where, "SELECT kind, json_extract(origin, '$.agent') AS agent, json_extract(origin, '$.via') AS via FROM items ORDER BY kind"), [
    { kind: 'card', agent: 'claude-code', via: 'hook' },
    { kind: 'handoff', agent: 'claude-code', via: 'hook' },
  ]);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('tool-result-text'), false);
  const next = hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-2'));
  assert.deepEqual([next.code, next.err], [0, '']);
  const lines = next.out.split('\n');
  assert.equal(lines[0], HEADER.replace('NAME', 'kiln'));
  assert.equal(lines[lines.length - 1], FOOTER);
  assert.match(next.out, /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.ok(next.out.includes([`> scope: ${SCOPE}`, `> reply of that session: ${REPLY}`, `> still open: ${NO_NEXT}`, '> files: /work/kiln/glaze.md'].join('\n')), next.out);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-2'))), SILENT);
});

const OPEN = 'That session has stored no closing reply so far, so the work may have ended part way.';
const FIRE = 'Fire the test tiles at cone 6 overnight';
const handoffs = (where: Place): { id: string; session: string; created: number; next: string; files: string | null }[] => rows(where, "SELECT id, json_extract(origin, '$.session') AS session, created, json_extract(body, '$.next') AS next, json_extract(body, '$.files') AS files FROM items WHERE kind = 'handoff' ORDER BY session");
const kept = (where: Place): Json[] => (count(where, 'items') ? rows<Json>(where, 'SELECT * FROM items ORDER BY id') : []);
const fresh = (where: Place, id: string): { code: number | null; out: string; err: string } => quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, id)));

function unstopped(where: Place, id = 's-1', ask = ASK): void {
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: ask }, id))), SILENT);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostToolUse', made('Write', { file_path: `${KILN}/glaze.md`, content: 'cone 6' }), id))), SILENT);
}

test('a session with a prompt and an edit and no stop is handed to the next session at the first prompt, with a line that no closing reply is stored', () => {
  const where = place(TMP);
  unstopped(where);
  assert.deepEqual(kept(where), []);
  const next = fresh(where, 's-2');
  assert.deepEqual([next.code, next.err], [0, '']);
  assert.match(next.out, /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}, that session may still be running\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.ok(next.out.includes([`> scope: ${SCOPE}`, `> still open: ${OPEN} Unfinished request. ${ASK}`, '> files: /work/kiln/glaze.md'].join('\n')), next.out);
  assert.ok(!next.out.includes('reply of that session') && !/usage|limit reached/i.test(next.out.replace(SCOPE, '')), next.out);
  assert.deepEqual(rows<{ kind: string; agent: string; session: string }>(where, "SELECT kind, json_extract(origin, '$.agent') AS agent, json_extract(origin, '$.session') AS session FROM items ORDER BY kind"), [
    { kind: 'card', agent: 'claude-code', session: 's-s-1' },
    { kind: 'handoff', agent: 'claude-code', session: 's-s-1' },
  ]);
});

test('the recall tool of another agent returns the handoff of a session with no stop', async () => {
  const where = place(TMP);
  unstopped(where);
  const [text] = await server(where, 'codex', [['recall', { folder: KILN }]]);
  assert.ok(text.includes(`> the person wrote to that session: "${ASK}"`) && text.includes(`> still open: ${OPEN} Unfinished request. ${ASK}`) && text.includes('> files: /work/kiln/glaze.md'), text);
});

test('a second read with no new event writes nothing, and a later edit of the session with no stop reaches the next read', () => {
  const where = place(TMP);
  unstopped(where);
  assert.ok(fresh(where, 's-2').out.includes(`> still open: ${OPEN}`));
  const written = kept(where);
  assert.equal(written.length, 2);
  assert.ok(fresh(where, 's-3').out.includes(`> still open: ${OPEN}`));
  assert.deepEqual(kept(where), written);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostToolUse', made('Write', { file_path: `${KILN}/tiles.md`, content: 'cone 6' })))), SILENT);
  assert.ok(fresh(where, 's-4').out.includes('> files: /work/kiln/glaze.md, /work/kiln/tiles.md'));
  assert.deepEqual(handoffs(where).map((h) => [h.id, h.files]), [[written.find((i) => i.kind === 'handoff')?.id, '["/work/kiln/glaze.md","/work/kiln/tiles.md"]']]);
});

test('a session that reaches a stop after a read by another session ends with the handoff of a stopped session', () => {
  const where = place(TMP);
  unstopped(where);
  assert.ok(fresh(where, 's-2').out.includes(`> still open: ${OPEN}`));
  const open = handoffs(where);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('Stop', { last_assistant_message: REPLY }))), SILENT);
  const closed = handoffs(where);
  assert.deepEqual(closed.map((h) => [h.id, h.session, h.next, h.files]), [[open[0].id, 's-s-1', NO_NEXT, '["/work/kiln/glaze.md"]']]);
  const next = fresh(where, 's-3');
  assert.ok(next.out.includes([`> scope: ${SCOPE}`, `> reply of that session: ${REPLY}`, `> still open: ${NO_NEXT}`, '> files: /work/kiln/glaze.md'].join('\n')), next.out);
  assert.ok(!next.out.includes(OPEN), next.out);
  fresh(where, 's-4');
  assert.deepEqual(handoffs(where), closed);
});

test('two sessions with no stop and new edits in one project are both written again at one read, and the next session gets the words of both', () => {
  const where = place(TMP);
  unstopped(where);
  assert.ok(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: FIRE }, 's-2')).out.includes(`> still open: ${OPEN} Unfinished request. ${ASK}`));
  assert.deepEqual(handoffs(where).map((h) => [h.session, h.files]), [['s-s-1', '["/work/kiln/glaze.md"]']]);
  for (const [id, file] of [['s-1', 'tiles.md'], ['s-2', 'bowls.md']]) assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostToolUse', made('Write', { file_path: `${KILN}/${file}`, content: 'cone 6' }), id))), SILENT);
  const next = fresh(where, 's-3');
  assert.deepEqual(handoffs(where).map((h) => [h.session, h.next, h.files]), [
    ['s-s-1', `${OPEN} Unfinished request. ${ASK}`, '["/work/kiln/glaze.md","/work/kiln/tiles.md"]'],
    ['s-s-2', `${OPEN} Unfinished request. ${FIRE}`, '["/work/kiln/bowls.md"]'],
  ]);
  assert.ok(/\nHANDOFF from claude-code on [^\n]*\n> the person wrote to that session: "/.test(next.out) && next.out.includes(ASK) && next.out.includes(FIRE), next.out);
});

test('a session with no stop whose prompts were too short to store leaves no handoff and no card', () => {
  const where = place(TMP);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'fix the kiln' }))), SILENT);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostToolUse', made('Write', { file_path: `${KILN}/glaze.md`, content: 'cone 6' })))), SILENT);
  assert.deepEqual(rows<{ t: string }>(where, 'SELECT t FROM events'), [{ t: 'edit' }]);
  assert.deepEqual(fresh(where, 's-2'), SILENT);
  assert.deepEqual(kept(where), []);
});

test('a later prompt of the same session writes no handoff of that session', () => {
  const where = place(TMP);
  unstopped(where);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: FIRE }))), SILENT);
  assert.deepEqual(kept(where), []);
  assert.ok(fresh(where, 's-2').out.includes(`> still open: ${OPEN} Unfinished request. ${FIRE}`));
});

test('the recall tool of the agent of a session with no stop writes no handoff of that session inside the live window', async () => {
  const where = place(TMP);
  unstopped(where);
  const [text] = await server(where, 'claude-code', [['recall', { folder: KILN }]]);
  assert.ok(!text.includes('HANDOFF'), text);
  assert.deepEqual(kept(where), []);
});

test('a later prompt of a session that was open before hands on a session with no stop', () => {
  const where = place(TMP);
  assert.deepEqual(fresh(where, 's-2'), SILENT);
  unstopped(where);
  const later = quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'Carry on with the glaze of the kiln shelf' }, 's-2')));
  assert.ok(later.out.includes(`handoff. The person wrote to that session "${ASK}". Still open ${OPEN} Unfinished request. ${ASK}`), later.out);
  assert.deepEqual(handoffs(where).map((h) => h.session), ['s-s-1']);
});

test('a first prompt in another project writes no handoff of a session with no stop', () => {
  const where = place(TMP);
  unstopped(where);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue', cwd: '/work/loom' }, 's-2'))).code, 0);
  assert.deepEqual(kept(where), []);
});

test('a compacted session with a stop keeps the handoff of the stop, and a compacted session with no stop is handed on with the line of no closing reply', () => {
  const where = place(TMP);
  session(where);
  const closed = handoffs(where);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostCompact', { trigger: 'auto', compact_summary: 'The glaze work so far.' }))), SILENT);
  const next = fresh(where, 's-2');
  assert.ok(next.out.includes(`> still open: ${NO_NEXT}`) && !next.out.includes(OPEN), next.out);
  assert.deepEqual(handoffs(where), closed);
  const other = place(TMP);
  unstopped(other);
  assert.deepEqual(quiet(hook(other, 'claude-code', claude('PostCompact', { trigger: 'auto', compact_summary: 'The glaze work so far.' }))), SILENT);
  assert.ok(fresh(other, 's-2').out.includes(`> still open: ${OPEN} Unfinished request. ${ASK}`));
});

test('a limited request of one session reaches the next session as the words of the person to that session, with what is still open', () => {
  const where = place(TMP);
  const limited = `${ASK}. Do the first coat only, then stop.`;
  const reply = 'The first coat is on. The second coat is not started.';
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: limited }))), SILENT);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('Stop', { last_assistant_message: reply }))), SILENT);
  const next = hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-2'));
  assert.deepEqual([next.code, next.err], [0, '']);
  assert.match(next.out, /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "/);
  const block = [`> the person wrote to that session: "${limited}"`, `> scope: ${SCOPE}`, `> reply of that session: ${reply}`, `> still open: ${NO_NEXT}`].join('\n');
  assert.ok(next.out.includes(`\n${block}\n`), next.out);
  assert.ok(!/^> (?:goal|done|next):/m.test(next.out), next.out);
});

test('six rules at the end of a long request reach the next session whole', () => {
  const where = place(TMP);
  const rules = `${ASK}. Do the first coat only, then stop. For the second coat the person gave six rules. One, the glaze is called celadon pale, because the customer chose that name from the sample board last week. Two, the coat is brushed and never sprayed, since the spray booth is closed for repair until the end of the month. Three, the shelf dries for two days before the firing. Four, the firing goes to cone 6 with a hold of ten minutes. Five, the kiln log gets one line per firing in the file kiln-log.txt. Six, the last line of that log is the one word end.`;
  assert.ok(rules.length > 500 && rules.length <= 1200, String(rules.length));
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: rules }))), SILENT);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('Stop', { last_assistant_message: 'The first coat is on.' }))), SILENT);
  const next = hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-2'));
  assert.deepEqual([next.code, next.err], [0, '']);
  assert.ok(next.out.includes(`> the person wrote to that session: "${rules}"`), next.out);
  assert.ok(next.out.includes('> reply of that session: The first coat is on.'), next.out);
});

test('the first prompt in one folder lists the other projects once per session, and a later prompt with the name of one project gets the handoff and the card of that project', () => {
  const where = place(TMP);
  session(where);
  const loom = (prompt: string, id = 's-loom'): { code: number | null; out: string; err: string } => quiet(hook(where, 'claude-code', { ...claude('UserPromptSubmit', { prompt }, id), cwd: '/work/loom' }));
  const first = loom('Warp the loom for the blue scarf');
  assert.deepEqual([first.code, first.err], [0, '']);
  const lines = first.out.split('\n');
  assert.deepEqual([...lines.slice(0, 4), ...lines.slice(5)], [HEADER.replace('NAME', 'loom'), '', ...INDEX.split('\n'), '', FOOTER]);
  assert.match(lines[4], new RegExp(`^> kiln \\d{4}-\\d{2}-\\d{2}\\. ${ASK}$`));
  assert.deepEqual(loom('Thread the heddles for the twill sample'), SILENT);
  const named = loom('continue the work in kiln');
  assert.ok(named.out.startsWith(`${HEADER.replace('NAME', 'loom')}\n\nEARLIER\n`) && named.out.length <= CALL_CHARS, named.out);
  assert.match(named.out, /\n> \d{4}-\d{2}-\d{2} claude-code handoff in kiln\. The person wrote to that session "Glaze the kiln shelf with the cone 6 mix"\. Reply The shelf is glazed and the kiln is loaded\./);
  assert.match(named.out, /\n> \d{4}-\d{2}-\d{2} claude-code in kiln\. Glaze the kiln shelf with the cone 6 mix\./);
  assert.deepEqual(loom('continue the work in kiln'), SILENT);
  const again = loom('Warp the loom for the green scarf', 's-loom-2').out;
  assert.ok(again.endsWith(first.out.slice(lines[0].length)) && again.includes(`> still open: ${OPEN} Unfinished request. continue the work in kiln\n`), again);
});

test('the hook ends with exit 0 and prints nothing for broken input, a foreign host, an unknown agent and a memory that cannot be opened', () => {
  const where = place(TMP);
  const event = claude('UserPromptSubmit', { prompt: ASK });
  for (const input of ['', ' ', '{', 'not json', '[]', 'null', '{}', JSON.stringify(claude('PreToolUse', made('Bash', { command: 'ls' }))), JSON.stringify(claude('PostToolUse', made('Read', { file_path: '/x' })))]) {
    assert.deepEqual(quiet(run(HOOK, ['--agent', 'claude-code'], where, input)), SILENT, input);
  }
  for (const args of [[], ['--agent'], ['--agent', 'elsewhere'], ['--agent', 'constructor'], ['--agent=nobody']]) assert.deepEqual(quiet(run(HOOK, args, where, JSON.stringify(event))), SILENT, args.join(' '));
  for (const sign of ['CURSOR_VERSION', 'CURSOR_PROJECT_DIR', 'DEVIN_PROJECT_DIR']) assert.deepEqual(quiet(hook(where, 'claude-code', event, { [sign]: '1' })), SILENT, sign);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt: ASK }))), SILENT);
  assert.equal(existsSync(where.AGENT_CTX_HOME), false);
  const blocked = place(TMP);
  writeFileSync(blocked.AGENT_CTX_HOME, 'a file where the folder belongs');
  assert.deepEqual(quiet(hook(blocked, 'claude-code', event)), SILENT);
  const newer = place(TMP);
  mkdirSync(newer.AGENT_CTX_HOME);
  writeFileSync(join(newer.AGENT_CTX_HOME, 'memory.db'), '');
  rows(newer, 'PRAGMA user_version = 9');
  assert.deepEqual(quiet(hook(newer, 'claude-code', event)), SILENT);
  assert.deepEqual(rows<{ user_version: number }>(newer, 'PRAGMA user_version'), [{ user_version: 9 }]);
  assert.deepEqual(quiet(hook(where, 'claude-code', event)), SILENT);
  assert.equal(count(where, 'events'), 1);
});

test('the hook file holds no MCP library and no way to accept a rule, and the main file runs the same hook', () => {
  const text = readFileSync(HOOK, 'utf8');
  for (const word of ['modelcontextprotocol', 'zod', 'McpServer', '.setRule(', 'rules accept']) assert.equal(text.includes(word), false, word);
  assert.deepEqual([text.split('node:child_process').length, text.split('spawn(').length], [2, 2]);
  assert.ok(text.includes('spawn(process.execPath, [...whole ? [] : [fileURLToPath(new URL(MAIN, import.meta.url))], "sync"], { detached: true, stdio: "ignore", windowsHide: true }).unref();'));
  assert.ok(statSync(HOOK).size < 250 * 1024, String(statSync(HOOK).size));
  assert.ok(readFileSync(MAIN, 'utf8').includes('McpServer'));
  const where = place(TMP);
  const event = claude('UserPromptSubmit', { prompt: ASK });
  assert.deepEqual(quiet(run(MAIN, ['hook', '--agent', 'claude-code'], where, JSON.stringify(event))), SILENT);
  assert.deepEqual(rows<{ t: string; text: string }>(where, 'SELECT t, text FROM events'), [{ t: 'prompt', text: ASK }]);
  assert.deepEqual(quiet(run(MAIN, ['hook', '--agent', 'claude-code'], where, 'not json')), SILENT);
  assert.deepEqual(quiet(run(MAIN, ['hook'], where, JSON.stringify(event), { PATH: '/nowhere' })), SILENT);
});

test('a memory file locked by another process makes the hook give up after about one second', async () => {
  const where = place(TMP);
  session(where);
  const before = count(where, 'events');
  const lock = spawn(
    process.execPath,
    ['-e', "process.emitWarning=()=>{};const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync(process.argv[1]);db.exec('BEGIN IMMEDIATE');console.log('locked');setTimeout(()=>{db.exec('ROLLBACK');db.close()},4000)", join(where.AGENT_CTX_HOME, 'memory.db')],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  try {
    await new Promise((resolve) => lock.stdout.once('data', resolve));
    const r = hook(where, 'claude-code', claude('PostToolUse', made('Bash', { command: 'npm test' })));
    assert.deepEqual(quiet(r), SILENT);
    assert.ok(r.ms >= 900 && r.ms < 3000, String(r.ms));
  } finally {
    lock.kill();
    await new Promise((resolve) => lock.on('exit', resolve));
  }
  assert.equal(count(where, 'events'), before);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostToolUse', made('Bash', { command: 'npm test' })))), SILENT);
  assert.equal(count(where, 'events'), before + 1);
});

test('a long reply is cut the way the event tool cuts and still stored', () => {
  const where = place(TMP);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: ASK }))), SILENT);
  const long = `${'The glaze run went well. '.repeat(900)}END`;
  assert.ok(long.length > 2 * MAX.inputBytes);
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('Stop', { last_assistant_message: long }))), SILENT);
  const [stop] = rows<{ text: string }>(where, "SELECT text FROM events WHERE t = 'stop'");
  assert.ok(stop.text.startsWith('The glaze run went well. The glaze run went well.') && stop.text.length <= 2000 && !stop.text.includes('END'), String(stop.text.length));
  assert.deepEqual(quiet(hook(where, 'claude-code', claude('PostToolUse', made('Bash', { command: 'x'.repeat(3 * MAX.inputBytes) })))), SILENT);
  assert.equal(count(where, 'events'), 2);
});

interface Asked { k: string; v: string }
const asked = (where: Place): Asked[] => rows<Asked>(where, "SELECT k, v FROM meta WHERE k LIKE 'asked:%' ORDER BY k");
const delivered = (where: Place, reader: string): number => rows<{ n: number }>(where, 'SELECT COUNT(*) AS n FROM delivered WHERE reader = ?', reader)[0].n;
const primed = (where: Place, id: string): number[] => rows<{ primed: number }>(where, 'SELECT primed FROM sessions WHERE id = ?', id).map((r) => r.primed);

test('a Cursor prompt is saved with nothing delivered or marked, and the next kept tool call brings the recall', () => {
  const where = place(TMP);
  session(where);
  const prompt = 'Fire the test tiles for the kiln shelf glaze';
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt }), CURSOR)), SILENT);
  assert.deepEqual(rows<{ text: string }>(where, "SELECT text FROM events WHERE session = 'c-3'"), [{ text: prompt }]);
  assert.deepEqual([delivered(where, 's-c-3'), primed(where, 'c-3')], [0, [0]]);
  assert.deepEqual(asked(where).map((r) => [r.k, (JSON.parse(r.v) as { prompt: string }).prompt]), [['asked:c-3', prompt]]);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('postToolUse', made('Read', { file_path: `${KILN}/glaze.md` })), CURSOR)), SILENT);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('afterAgentResponse', { text: 'Reading the glaze notes first.' }), CURSOR)), SILENT);
  assert.deepEqual([delivered(where, 's-c-3'), primed(where, 'c-3'), asked(where).length], [0, [0], 1]);
  const first = hook(where, 'cursor', cursor('postToolUse', made('Shell', { command: 'ls tiles' })), CURSOR);
  assert.deepEqual([first.code, first.err], [0, '']);
  const text = context(first.out);
  assert.deepEqual(Object.keys(JSON.parse(first.out) as Json), ['additional_context']);
  assert.equal(text.split('\n')[0], HEADER.replace('NAME', 'kiln'));
  assert.match(text, /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.deepEqual([delivered(where, 's-c-3'), primed(where, 'c-3'), asked(where).length], [1, [1], 0]);
  assert.deepEqual(rows<{ t: string }>(where, "SELECT t FROM events WHERE session = 'c-3' ORDER BY at, t DESC").map((r) => r.t), ['prompt', 'stop', 'command']);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('postToolUse', made('Shell', { command: 'ls shelf' })), CURSOR)), SILENT);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt }), {})), SILENT);
  assert.equal(asked(where).length, 0);
});

test('a later Cursor prompt is stored once and recalled with the saved words at a session start', async () => {
  const where = place(TMP);
  const saved = await server(where, 'claude-code', [['checkpoint', { folder: KILN, goal: 'Pick the cone for the celadon glaze', decisions: ['use cone 6 for celadon because cone 10 crazes the shelf'] }]]);
  const more = await server(where, 'claude-code', [
    ['checkpoint', { folder: KILN, goal: 'Thread the loom heddles', changed: ['warp.md'] }],
    ['checkpoint', { folder: KILN, goal: 'Sharpen the lathe chisels', changed: ['tools.md'] }],
    ['checkpoint', { folder: KILN, goal: 'Label the pigment jars', changed: ['shelf.md'] }],
  ]);
  for (const text of [...saved, ...more]) assert.equal(text.startsWith('Checkpoint saved.'), true, text);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt: 'hello' }), CURSOR)), SILENT);
  assert.equal(count(where, 'events'), 0);
  const start = hook(where, 'cursor', cursor('sessionStart'), CURSOR);
  assert.match(context(start.out), /\nEARLIER\n> \d{4}-\d{2}-\d{2} claude-code\. /);
  assert.deepEqual(['loom', 'lathe', 'pigment', 'celadon'].map((word) => context(start.out).includes(word)), [true, true, true, false]);
  assert.deepEqual([primed(where, 'c-3'), asked(where).length], [[1], 0]);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('sessionStart'), CURSOR)), SILENT);
  const later = 'Which cone did we pick for the celadon glaze and why?';
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt: `${later} key=${'sk'}-${'a1B2c3D4e5F6g7H8i9J0k1L2m3N4'}` }), CURSOR)), SILENT);
  assert.equal(asked(where)[0].v.includes('a1B2c3D4e5F6'), false);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('a1B2c3D4e5F6'), false);
  const again = hook(where, 'cursor', cursor('postToolUse', made('Write', { file_path: `${KILN}/cone.md` })), CURSOR);
  assert.match(context(again.out), /\nEARLIER\n> \d{4}-\d{2}-\d{2} claude-code\. Pick the cone for the celadon glaze\. Decided use cone 6 for celadon/);
  assert.equal(rows<{ n: number }>(where, "SELECT COUNT(*) AS n FROM events WHERE session = 'c-3' AND t = 'prompt'")[0].n, 1);
  assert.deepEqual(rows<{ t: string }>(where, "SELECT t FROM events WHERE session = 'c-3' AND t != 'prompt'"), [{ t: 'edit' }]);
});

test('a saved Cursor prompt older than 30 minutes is forgotten', () => {
  const where = place(TMP);
  session(where);
  const old = (minutes: number): void => void rows(where, 'UPDATE meta SET v = ? WHERE k = ?', JSON.stringify({ at: Date.now() - minutes * 60000, prompt: 'continue' }), 'asked:c-3');
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt: 'continue' }), CURSOR)), SILENT);
  old(31);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('postToolUse', made('Shell', { command: 'ls' })), CURSOR)), SILENT);
  assert.deepEqual([asked(where).length, delivered(where, 's-c-3'), primed(where, 'c-3')], [0, 0, [0]]);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt: 'continue' }), CURSOR)), SILENT);
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt: 'continue' }, 'c-4'), CURSOR)), SILENT);
  old(29);
  assert.match(context(hook(where, 'cursor', cursor('postToolUse', made('Shell', { command: 'ls' })), CURSOR).out), /\nHANDOFF from claude-code /);
  rows(where, 'UPDATE meta SET v = ? WHERE k = ?', JSON.stringify({ at: Date.now() - 31 * 60000, prompt: 'continue' }), 'asked:c-4');
  assert.deepEqual(quiet(hook(where, 'cursor', cursor('beforeSubmitPrompt', { prompt: 'continue' }, 'c-5'), CURSOR)), SILENT);
  assert.deepEqual(asked(where).map((r) => r.k), ['asked:c-5']);
});

const EMPTY = { code: 0, out: '{}', err: '' };
const agy = (more: Json = {}, session = 'v-5'): Json => ({ conversationId: session, workspacePaths: [KILN], transcriptPath: '/work/brain/transcript.jsonl', artifactDirectoryPath: '/work/brain', modelName: 'model-v', ...more });
const turn = (words: string, n = 0): Json => agy({ invocationNum: n, initialNumSteps: n + 1, lastUserInput: words });
const used = (name: string, args: Json, error = ''): Json => agy({ toolCall: { name, args }, stepIdx: 3, error, tool_response: 'tool-result-text' });
const step = (where: Place, event: string, stdin: Json, more: Record<string, string> = {}): ReturnType<typeof run> => run(HOOK, ['--agent', 'antigravity', '--event', event], where, JSON.stringify(stdin), more);
const steps = (out: string): string => (JSON.parse(out) as { injectSteps: { systemMessage: { systemMessage: string } }[] }).injectSteps[0].systemMessage.systemMessage;
const said = (where: Place): Asked[] => rows<Asked>(where, "SELECT k, v FROM meta WHERE k LIKE 'said:%' ORDER BY k");

test('an Antigravity conversation is stored through hooks named in the command, and the first model call gets the handoff as one injected step', () => {
  const where = place(TMP);
  session(where);
  const prompt = 'Fire the test tiles for the kiln shelf glaze';
  const first = step(where, 'PreInvocation', turn(prompt));
  assert.deepEqual([first.code, first.err], [0, '']);
  const out = JSON.parse(first.out) as { injectSteps: Json[] };
  assert.deepEqual([Object.keys(out), out.injectSteps.length, Object.keys(out.injectSteps[0])], [['injectSteps'], 1, ['systemMessage']]);
  assert.equal(steps(first.out).split('\n')[0], HEADER.replace('NAME', 'kiln'));
  assert.match(steps(first.out), /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.deepEqual(quiet(step(where, 'PostToolUse', used('write_to_file', { TargetFile: `${KILN}/tiles.md`, CodeContent: 'cone 6' }))), EMPTY);
  assert.deepEqual(quiet(step(where, 'PostToolUse', used('view_file', { AbsolutePath: `${KILN}/glaze.md` }))), EMPTY);
  assert.deepEqual(quiet(step(where, 'PostToolUse', used('run_command', { CommandLine: 'npm test', Cwd: KILN }, 'exit status 1'))), EMPTY);
  assert.deepEqual(quiet(step(where, 'Stop', agy({ executionNum: 1, terminationReason: 'model_stop', error: '', fullyIdle: true }))), EMPTY);
  assert.deepEqual(rows<{ t: string; text: string; path: string; ok: number | null }>(where, "SELECT t, IFNULL(text, '') AS text, IFNULL(path, '') AS path, ok FROM events WHERE session = 'v-5' ORDER BY at, t DESC"), [
    { t: 'prompt', text: prompt, path: '', ok: 1 },
    { t: 'edit', text: '', path: `${KILN}/tiles.md`, ok: null },
    { t: 'command', text: 'npm test', path: '', ok: 0 },
    { t: 'stop', text: '', path: '', ok: 1 },
  ]);
  assert.deepEqual(rows<{ kind: string; via: string }>(where, "SELECT kind, json_extract(origin, '$.via') AS via FROM items WHERE json_extract(origin, '$.agent') = 'antigravity' ORDER BY kind"), [
    { kind: 'card', via: 'hook' },
    { kind: 'handoff', via: 'hook' },
  ]);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('tool-result-text'), false);
  const next = hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-9'));
  assert.match(next.out, /\nHANDOFF from antigravity on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Fire the test tiles for the kiln shelf glaze"\n/);
  assert.equal(said(where).length, 1);
});

test('an Antigravity prompt is stored once however many model calls follow, and a prompt with new words is stored again', () => {
  const where = place(TMP);
  const prompt = 'Fire the test tiles for the kiln shelf glaze';
  const later = `Which cone did we pick for the celadon glaze and why? key=${'sk'}-${'a1B2c3D4e5F6g7H8i9J0k1L2m3N4'}`;
  const prompts = (): number => rows<{ n: number }>(where, "SELECT COUNT(*) AS n FROM events WHERE session = 'v-5' AND t = 'prompt'")[0].n;
  assert.deepEqual(quiet(step(where, 'PreInvocation', turn(prompt))), EMPTY);
  rows(where, "UPDATE events SET key = 'old-' || key, at = at - 60000 WHERE session = 'v-5'");
  for (const n of [1, 2, 3]) assert.deepEqual(quiet(step(where, 'PreInvocation', turn(prompt, n))), EMPTY);
  assert.deepEqual([prompts(), said(where).map((r) => [r.k, (JSON.parse(r.v) as { prompt: string }).prompt])], [1, [['said:v-5', prompt]]]);
  assert.deepEqual(quiet(step(where, 'PreInvocation', turn(prompt, 0))), EMPTY);
  assert.equal(prompts(), 1);
  assert.deepEqual(quiet(step(where, 'PreInvocation', turn(later, 4))), EMPTY);
  assert.deepEqual(quiet(step(where, 'PreInvocation', turn(later, 5))), EMPTY);
  assert.equal(prompts(), 2);
  assert.equal(said(where)[0].v.includes('a1B2c3D4e5F6'), false);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('a1B2c3D4e5F6'), false);
  assert.deepEqual(quiet(step(where, 'PreInvocation', turn(prompt, 0))), EMPTY);
  assert.equal(prompts(), 3);
  assert.ok(steps(step(where, 'PreInvocation', agy({ invocationNum: 0, initialNumSteps: 1, lastUserInput: prompt }, 'v-6')).out).includes(`> still open: ${OPEN} Unfinished request. ${prompt}`));
  rows(where, 'UPDATE meta SET v = ? WHERE k = ?', JSON.stringify({ at: Date.now() - 8 * 86400000, prompt }), 'said:v-6');
  assert.deepEqual(quiet(step(where, 'PreInvocation', turn('carry on', 6))), EMPTY);
  assert.deepEqual(said(where).map((r) => r.k), ['said:v-5']);
});

test('an Antigravity hook prints an empty object and stores nothing with no event, a wrong event, broken input or a variable of another product', () => {
  const where = place(TMP);
  const stdin = JSON.stringify(turn('Fire the test tiles for the kiln shelf glaze'));
  for (const args of [['--agent', 'antigravity'], ['--agent', 'antigravity', '--event'], ['--agent', 'antigravity', '--event', 'SessionStart'], ['--agent', 'antigravity', '--event=PostInvocation'], ['--agent=antigravity', '--event', 'constructor']]) {
    assert.deepEqual(quiet(run(HOOK, args, where, stdin)), EMPTY, args.join(' '));
  }
  for (const input of ['', '{', 'not json', '[]', 'null']) assert.deepEqual(quiet(run(HOOK, ['--agent', 'antigravity', '--event', 'PreInvocation'], where, input)), EMPTY, input);
  for (const sign of ['CURSOR_VERSION', 'DEVIN_PROJECT_DIR', 'GROK_HOOK_EVENT', 'MUSE_SESSION_ID']) assert.deepEqual(quiet(step(where, 'PreInvocation', JSON.parse(stdin) as Json, { [sign]: '1' })), EMPTY, sign);
  assert.equal(existsSync(where.AGENT_CTX_HOME), false);
  assert.deepEqual(quiet(run(HOOK, ['--agent', 'antigravity', '--event=PreInvocation'], where, stdin)), EMPTY);
  assert.equal(count(where, 'events'), 1);
  assert.deepEqual(quiet(run(MAIN, ['hook', '--agent', 'antigravity', '--event', 'Stop'], where, JSON.stringify(agy({ executionNum: 1, terminationReason: 'error', error: 'quota', fullyIdle: true })))), EMPTY);
  assert.deepEqual(rows<{ t: string; ok: number | null }>(where, "SELECT t, ok FROM events WHERE t = 'stop'"), [{ t: 'stop', ok: 0 }]);
  const blocked = place(TMP);
  writeFileSync(blocked.AGENT_CTX_HOME, 'a file where the folder belongs');
  assert.deepEqual(quiet(step(blocked, 'PreInvocation', JSON.parse(stdin) as Json)), EMPTY);
});

test('a Claude Code hook started inside Grok Build or Muse Code stores nothing and prints nothing', () => {
  const where = place(TMP);
  const event = claude('UserPromptSubmit', { prompt: ASK });
  for (const sign of ['GROK_HOOK_EVENT', 'GROK_HOOK_NAME', 'GROK_SESSION_ID', 'GROK_WORKSPACE_ROOT', 'MUSE_SESSION_ID', 'MUSE_THREAD_ID']) assert.deepEqual(quiet(hook(where, 'claude-code', event, { [sign]: '1' })), SILENT, sign);
  assert.equal(existsSync(where.AGENT_CTX_HOME), false);
  assert.deepEqual(quiet(hook(where, 'claude-code', event, { GROK_HOME: '/work/grok', MUSE_TRANSPORT_TRACE: '1' })), SILENT);
  assert.equal(count(where, 'events'), 1);
});

const devin = (name: string, more: Json = {}, session = 'd-1'): Json => ({ hook_event_name: name, session_id: session, prompt_id: 'p-1', ...more });
const droid = (name: string, more: Json = {}, session = 'f-1'): Json => ({ session_id: session, transcript_path: '/work/log/droid.jsonl', cwd: KILN, permission_mode: 'auto-low', hook_event_name: name, ...more });
const DEVIN = { DEVIN_PROJECT_DIR: KILN };
const DROID = { FACTORY_PROJECT_DIR: KILN, DROID_PROJECT_DIR: KILN, CLAUDE_PROJECT_DIR: KILN };
const TILES = 'Fire the test tiles for the kiln shelf glaze';
const stored = (where: Place, id: string): { t: string; text: string; path: string; ok: number | null }[] => rows(where, "SELECT t, IFNULL(text, '') AS text, IFNULL(path, '') AS path, ok FROM events WHERE session = ? ORDER BY at, t DESC", id);
const made_by = (where: Place, agent: string): { kind: string; via: string }[] => rows(where, "SELECT kind, json_extract(origin, '$.via') AS via FROM items WHERE json_extract(origin, '$.agent') = ? ORDER BY kind", agent);

test('a Devin session is stored with the folder of DEVIN_PROJECT_DIR, and the first prompt gets the handoff as JSON for UserPromptSubmit', () => {
  const where = place(TMP);
  session(where);
  const first = hook(where, 'devin', devin('UserPromptSubmit', { prompt: TILES }), DEVIN);
  assert.deepEqual([first.code, first.err], [0, '']);
  const out = JSON.parse(first.out) as { hookSpecificOutput: { hookEventName: string; additionalContext: string } };
  assert.deepEqual([Object.keys(out), Object.keys(out.hookSpecificOutput), out.hookSpecificOutput.hookEventName], [['hookSpecificOutput'], ['hookEventName', 'additionalContext'], 'UserPromptSubmit']);
  assert.equal(out.hookSpecificOutput.additionalContext.split('\n')[0], HEADER.replace('NAME', 'kiln'));
  assert.match(out.hookSpecificOutput.additionalContext, /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.deepEqual(quiet(hook(where, 'devin', devin('PostToolUse', made('exec', { command: 'npm test', shell_id: 'main' })), DEVIN)), SILENT);
  assert.deepEqual(quiet(hook(where, 'devin', devin('PostToolUse', made('edit', { file_path: `${KILN}/tiles.md` })), DEVIN)), SILENT);
  assert.deepEqual(quiet(hook(where, 'devin', devin('Stop', { stop_hook_active: false }), DEVIN)), SILENT);
  assert.deepEqual(stored(where, 'd-1'), [
    { t: 'prompt', text: TILES, path: '', ok: 1 },
    { t: 'command', text: 'npm test', path: '', ok: 1 },
    { t: 'stop', text: '', path: '', ok: 1 },
  ]);
  assert.deepEqual(made_by(where, 'devin'), [{ kind: 'card', via: 'hook' }, { kind: 'handoff', via: 'hook' }]);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('tool-result-text'), false);
  assert.deepEqual(quiet(hook(where, 'devin', devin('UserPromptSubmit', { prompt: TILES }, 'd-2'))), SILENT);
  assert.deepEqual(stored(where, 'd-2'), []);
  assert.match(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-9')).out, /\nHANDOFF from devin on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Fire the test tiles for the kiln shelf glaze"\n/);
});

test('a Droid session is stored through the hooks, and the first prompt gets the handoff as plain text', () => {
  const where = place(TMP);
  session(where);
  const first = hook(where, 'droid', droid('UserPromptSubmit', { prompt: TILES, has_images: false }), DROID);
  assert.deepEqual([first.code, first.err], [0, '']);
  assert.equal(first.out.split('\n')[0], HEADER.replace('NAME', 'kiln'));
  assert.equal(first.out.split('\n').at(-1), FOOTER);
  assert.match(first.out, /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.deepEqual(quiet(hook(where, 'droid', droid('PostToolUse', made('Create', { file_path: `${KILN}/tiles.md`, content: 'cone 6' })), DROID)), SILENT);
  assert.deepEqual(quiet(hook(where, 'droid', droid('PostToolUse', made('Read', { file_path: `${KILN}/glaze.md` })), DROID)), SILENT);
  assert.deepEqual(quiet(hook(where, 'droid', droid('PostToolUse', made('Execute', { command: 'npm test', riskLevel: 'low' })), DROID)), SILENT);
  assert.deepEqual(quiet(hook(where, 'droid', droid('Stop', { stop_hook_active: false, tool_execution_count: 2, elapsed_time: 4187 }), DROID)), SILENT);
  assert.deepEqual(stored(where, 'f-1'), [
    { t: 'prompt', text: TILES, path: '', ok: 1 },
    { t: 'edit', text: '', path: `${KILN}/tiles.md`, ok: null },
    { t: 'command', text: 'npm test', path: '', ok: 1 },
    { t: 'stop', text: '', path: '', ok: 1 },
  ]);
  assert.deepEqual(made_by(where, 'droid'), [{ kind: 'card', via: 'hook' }, { kind: 'handoff', via: 'hook' }]);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('tool-result-text'), false);
  assert.match(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-9')).out, /\nHANDOFF from droid on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Fire the test tiles for the kiln shelf glaze"\n/);
});

const pilot = (more: Json = {}, session = 'p-1'): Json => ({ sessionId: session, timestamp: 1764489600000, cwd: KILN, ...more });
const flown = (where: Place, event: string, stdin: Json): ReturnType<typeof run> => run(HOOK, ['--agent', 'copilot', '--event', event], where, JSON.stringify(stdin));
const added = (out: string): string => (JSON.parse(out) as { additionalContext: string }).additionalContext;
const kiro = (name: string, more: Json = {}, session = 'k-1'): Json => ({ hook_event_name: name, cwd: KILN, session_id: session, ...more });

test('a GitHub Copilot prompt is stored through the hook named in the command, and the first tool after the prompt brings the handoff as additionalContext', () => {
  const where = place(TMP);
  session(where);
  assert.deepEqual(quiet(flown(where, 'userPromptSubmitted', pilot({ prompt: TILES }))), SILENT);
  assert.deepEqual(asked(where).map((r) => r.k), ['asked:p-1']);
  const first = flown(where, 'postToolUse', pilot({ toolName: 'view', toolArgs: { path: `${KILN}/glaze.md` }, toolResult: { resultType: 'success', textResultForLlm: 'tool-result-text' } }));
  assert.deepEqual([first.code, first.err], [0, '']);
  assert.deepEqual(Object.keys(JSON.parse(first.out) as Json), ['additionalContext']);
  assert.equal(added(first.out).split('\n')[0], HEADER.replace('NAME', 'kiln'));
  assert.match(added(first.out), /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.equal(asked(where).length, 0);
  assert.deepEqual(quiet(flown(where, 'postToolUse', pilot({ toolName: 'bash', toolArgs: { command: 'npm test', description: 'Run the suite' }, toolResult: { resultType: 'success', textResultForLlm: 'tool-result-text' } }))), SILENT);
  assert.deepEqual(quiet(flown(where, 'agentStop', pilot({ transcriptPath: '/work/log/copilot.jsonl', stopReason: 'end_turn', stop_hook_active: false }))), SILENT);
  assert.deepEqual(stored(where, 'p-1'), [
    { t: 'prompt', text: TILES, path: '', ok: 1 },
    { t: 'command', text: 'npm test', path: '', ok: 1 },
    { t: 'stop', text: '', path: '', ok: 1 },
  ]);
  assert.deepEqual(made_by(where, 'copilot'), [{ kind: 'card', via: 'hook' }, { kind: 'handoff', via: 'hook' }]);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('tool-result-text'), false);
  assert.deepEqual(quiet(flown(where, 'sessionStart', pilot({ source: 'new' }, 'p-2'))), SILENT);
  assert.match(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-9')).out, /\nHANDOFF from copilot on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Fire the test tiles for the kiln shelf glaze"\n/);
});

test('a Kiro session is stored through the hooks, and the first prompt gets the handoff as plain text', () => {
  const where = place(TMP);
  session(where);
  const first = hook(where, 'kiro', kiro('UserPromptSubmit', { prompt: TILES }));
  assert.deepEqual([first.code, first.err], [0, '']);
  assert.equal(first.out.split('\n')[0], HEADER.replace('NAME', 'kiln'));
  assert.equal(first.out.split('\n').at(-1), FOOTER);
  assert.match(first.out, /\nHANDOFF from claude-code on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.deepEqual(quiet(hook(where, 'kiro', kiro('PostToolUse', { tool_name: 'fs_write', tool_input: { path: `${KILN}/tiles.md`, file_text: 'cone 6' }, tool_response: { success: true, result: ['tool-result-text'] } }))), SILENT);
  assert.deepEqual(quiet(hook(where, 'kiro', kiro('PostToolUse', { tool_name: 'read_file', tool_input: { path: `${KILN}/glaze.md` }, tool_response: { success: true, result: ['tool-result-text'] } }))), SILENT);
  assert.deepEqual(quiet(hook(where, 'kiro', kiro('Stop'))), SILENT);
  assert.deepEqual(stored(where, 'k-1'), [
    { t: 'prompt', text: TILES, path: '', ok: 1 },
    { t: 'edit', text: '', path: `${KILN}/tiles.md`, ok: null },
    { t: 'stop', text: '', path: '', ok: 1 },
  ]);
  assert.deepEqual(made_by(where, 'kiro'), [{ kind: 'card', via: 'hook' }, { kind: 'handoff', via: 'hook' }]);
  assert.equal(readFileSync(join(where.AGENT_CTX_HOME, 'memory.db')).includes('tool-result-text'), false);
  assert.match(hook(where, 'claude-code', claude('UserPromptSubmit', { prompt: 'continue' }, 's-9')).out, /\nHANDOFF from kiro on \d{4}-\d{2}-\d{2}[^\n]*\n> the person wrote to that session: "Fire the test tiles for the kiln shelf glaze"\n/);
});

test('a hook of another agent started inside Devin or Droid stores nothing and prints nothing, so one prompt is counted once', () => {
  const where = place(TMP);
  const asked = claude('UserPromptSubmit', { prompt: ASK });
  for (const sign of Object.keys({ ...DEVIN, FACTORY_PROJECT_DIR: KILN, DROID_PROJECT_DIR: KILN })) {
    for (const agent of ['claude-code', 'codex', 'gemini']) assert.deepEqual(quiet(hook(where, agent, { ...asked, hook_event_name: agent === 'gemini' ? 'BeforeAgent' : 'UserPromptSubmit' }, { [sign]: KILN })), SILENT, `${agent} ${sign}`);
  }
  assert.deepEqual(quiet(hook(where, 'devin', devin('UserPromptSubmit', { prompt: ASK }), { ...DEVIN, ...DROID })), SILENT);
  assert.deepEqual(quiet(hook(where, 'droid', droid('UserPromptSubmit', { prompt: ASK }), { ...DROID, ...DEVIN })), SILENT);
  assert.equal(existsSync(where.AGENT_CTX_HOME), false);
  assert.deepEqual(quiet(hook(where, 'claude-code', asked, DEVIN)), SILENT);
  assert.deepEqual(quiet(hook(where, 'devin', devin('UserPromptSubmit', { prompt: ASK }), DEVIN)), SILENT);
  assert.deepEqual(quiet(hook(where, 'claude-code', asked, DROID)), SILENT);
  assert.match(hook(where, 'droid', droid('UserPromptSubmit', { prompt: ASK }), DROID).out, /\nHANDOFF from devin on [^\n]*\n> the person wrote to that session: "Glaze the kiln shelf with the cone 6 mix"\n/);
  assert.deepEqual(rows<{ session: string; n: number }>(where, "SELECT session, COUNT(*) AS n FROM events WHERE t = 'prompt' GROUP BY session ORDER BY session").map((row) => row.n), [1, 1]);
  assert.deepEqual(rows<{ agent: string }>(where, "SELECT DISTINCT json_extract(origin, '$.agent') AS agent FROM items ORDER BY 1"), [{ agent: 'devin' }]);
  assert.deepEqual(rows<{ agent: string }>(where, 'SELECT agent FROM sessions ORDER BY agent').map((row) => row.agent), ['devin', 'droid']);
});

test('the local limits are 100,000 calls and 5,000 stored items a day in 100 MB, and no local text names an account or a page', async () => {
  assert.deepEqual(CAPS, { perMinute: 100000, perDay: 100000, storedPerDay: 5000, agents: 20, inputBytes: 8192, storeBytes: 100 * 1024 * 1024 });
  assert.deepEqual([MAX.perDay, MAX.storedPerDay, MAX.storeBytes], [2000, 500, 10 * 1024 * 1024]);
  for (const [name, text] of Object.entries(SAY)) assert.equal(/account|page/i.test(local(text)), false, name);
  assert.equal(local(SAY.day), 'The limit of 100,000 calls for today is reached. Calls are accepted again tomorrow.');
  assert.equal(local(SAY.stored), '5,000 items were stored on this computer today. More can be stored tomorrow.');
  assert.equal(local(`Capture is paused. ${SAY.full}`), 'Capture is paused. The memory on this computer is full at 100 MB, so nothing new is stored.');
  assert.equal(local(SAY.size), SAY.size);
  const where = place(TMP);
  const words = 'amber basil cedar delta ember fjord garnet harbor indigo jasper kelp lumen maple nectar onyx pollen quartz russet sable tundra umber velvet walnut xenon yarrow zephyr anchor bramble copper dune echo fennel glacier hazel iris juniper kestrel lagoon meadow nimbus orchid pebble quill raven sorrel thistle upland vesper willow zinnia'.split(' ');
  const word = (n: number, k: number): string => words[(n * 7 + k * 13 + Math.floor(n / words.length) * (k + 3)) % words.length];
  const calls = Array.from({ length: 520 }, (_, n): [string, Json] => ['checkpoint', { folder: KILN, goal: `Task ${n} ${word(n, 1)} ${word(n, 2)} ${word(n, 3)} number ${n * 37}`, changed: [`src/${word(n, 4)}/${word(n, 5)}-${n}.ts`], decisions: [`use ${word(n, 6)} ${n} because ${word(n, 7)} ${n * 3} failed`], key: `k-${n}` }]);
  const said = await server(where, 'codex', calls);
  assert.equal(said.filter((text) => text.startsWith('Checkpoint saved.')).length, 520, said.find((text) => !text.startsWith('Checkpoint saved.')));
  assert.ok(count(where, 'items') > MAX.storedPerDay);
  const big = await server(where, 'codex', [['checkpoint', { folder: KILN, goal: 'x'.repeat(MAX.inputBytes) }]]);
  assert.deepEqual(big, [SAY.size]);
});
