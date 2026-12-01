import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMIT, blank, fits, hears, read, repeats, root, write, type EventArgs, type Host } from '../src/hook.ts';

type Json = Record<string, unknown>;
type Sample = [name: string, host: Host, stdin: Json, want: EventArgs];

type Told = Exclude<Host, 'antigravity' | 'vibe' | 'copilot' | 'kiro'>;
const HOSTS: Told[] = ['claude-code', 'codex', 'cursor', 'gemini', 'devin', 'droid'];
const ALL: Host[] = [...HOSTS, 'antigravity', 'copilot', 'kiro'];
const DIR = '/work/app';
const LOG = '/work/log/turns.jsonl';
const SRC = '/work/app/src/mixer.ts';
const BOOK = '/work/app/notes/plot.ipynb';
const CMD = 'npm test';
const ASK = 'Add the gust filter to the mixer';
const REPLY = 'The gust filter is in place and the suite is green.';
const SECRET = 'leak-7f3a-tool-result';

const claude = (name: string, more: Json = {}): Json => ({ session_id: 's-1', prompt_id: 'p-1', transcript_path: LOG, cwd: DIR, permission_mode: 'default', hook_event_name: name, ...more });
const codex = (name: string, more: Json = {}): Json => ({ session_id: 's-2', transcript_path: LOG, cwd: DIR, hook_event_name: name, model: 'model-b', permission_mode: 'default', turn_id: 't-1', ...more });
const cursor = (name: string, more: Json = {}): Json => ({ conversation_id: 'c-3', generation_id: 'g-1', model: 'model-c', hook_event_name: name, cursor_version: '3.2.0', workspace_roots: [DIR], user_email: 'dev@example.test', transcript_path: LOG, ...more });
const gemini = (name: string, more: Json = {}): Json => ({ session_id: 's-4', transcript_path: LOG, cwd: DIR, hook_event_name: name, timestamp: '2026-11-14T08:00:00Z', ...more });
const made = (name: string, input: Json, more: Json = {}): Json => ({ tool_name: name, tool_input: input, tool_use_id: 'use-1', ...more });
const devin = (name: string, more: Json = {}): Json => ({ hook_event_name: name, session_id: 's-6', prompt_id: 'p-6', ...more });
const droid = (name: string, more: Json = {}): Json => ({ session_id: 's-7', transcript_path: LOG, cwd: DIR, permission_mode: 'auto-low', hook_event_name: name, message_id: 'm-7', ...more });
const agy = (more: Json = {}): Json => ({ conversationId: 'v-5', workspacePaths: [DIR], transcriptPath: LOG, artifactDirectoryPath: '/work/brain/v-5', modelName: 'model-v', ...more });
const called = (name: string, args: Json, more: Json = {}): Json => ({ toolCall: { name, args }, stepIdx: 5, ...more });

const A = { host: 'claude-code', session: 's-1', cwd: DIR };
const B = { host: 'codex', session: 's-2', cwd: DIR };
const C = { host: 'cursor', session: 'c-3', cwd: DIR, model: 'model-c' };
const G = { host: 'gemini', session: 's-4', cwd: DIR };
const V = { host: 'antigravity', session: 'v-5', cwd: DIR, model: 'model-v' };
const D = { host: 'devin', session: 's-6' };
const F = { host: 'droid', session: 's-7', cwd: DIR };

const SAMPLES: Sample[] = [
  ['claude-code UserPromptSubmit', 'claude-code', claude('UserPromptSubmit', { prompt: ASK }), { ...A, event: 'UserPromptSubmit', prompt: ASK }],
  ['claude-code PostToolUse Write', 'claude-code', claude('PostToolUse', made('Write', { file_path: SRC, content: 'let gust = 0;' }, { tool_response: { filePath: SRC, type: 'create' }, duration_ms: 12 })), { ...A, event: 'PostToolUse', tool: 'Write', file: SRC }],
  ['claude-code PostToolUse Edit', 'claude-code', claude('PostToolUse', made('Edit', { file_path: SRC, old_string: 'a', new_string: 'b' }, { tool_response: { filePath: SRC } })), { ...A, event: 'PostToolUse', tool: 'Edit', file: SRC }],
  ['claude-code PostToolUse MultiEdit', 'claude-code', claude('PostToolUse', made('MultiEdit', { file_path: SRC, edits: [] }, { tool_response: { filePath: SRC } })), { ...A, event: 'PostToolUse', tool: 'MultiEdit', file: SRC }],
  ['claude-code PostToolUse NotebookEdit', 'claude-code', claude('PostToolUse', made('NotebookEdit', { notebook_path: BOOK, new_source: 'plot()' }, { tool_response: { ok: true } })), { ...A, event: 'PostToolUse', tool: 'NotebookEdit', file: BOOK }],
  ['claude-code PostToolUse Bash', 'claude-code', claude('PostToolUse', made('Bash', { command: CMD, description: 'Run the suite' }, { tool_response: { stdout: 'ok' }, duration_ms: 4187 })), { ...A, event: 'PostToolUse', tool: 'Bash', command: CMD }],
  ['claude-code PostToolUseFailure Bash', 'claude-code', claude('PostToolUseFailure', made('Bash', { command: CMD }, { error: 'Exit code 1', is_interrupt: false, duration_ms: 4187 })), { ...A, event: 'PostToolUseFailure', tool: 'Bash', command: CMD }],
  ['claude-code Stop', 'claude-code', claude('Stop', { stop_hook_active: false, last_assistant_message: REPLY, background_tasks: [], session_crons: [] }), { ...A, event: 'Stop', message: REPLY }],
  ['claude-code StopFailure', 'claude-code', claude('StopFailure', { error: 'rate_limit', last_assistant_message: 'API Error' }), { ...A, event: 'StopFailure', reason: 'rate_limit' }],
  ['claude-code PostCompact', 'claude-code', claude('PostCompact', { trigger: 'auto', compact_summary: 'The mixer work so far.' }), { ...A, event: 'PostCompact', summary: 'The mixer work so far.' }],
  ['claude-code SessionStart clear', 'claude-code', claude('SessionStart', { source: 'clear' }), { ...A, event: 'SessionStart', source: 'clear' }],
  ['claude-code SessionStart compact', 'claude-code', claude('SessionStart', { source: 'compact', model: 'model-a' }), { ...A, event: 'SessionStart', source: 'compact' }],
  ['codex UserPromptSubmit', 'codex', codex('UserPromptSubmit', { prompt: ASK }), { ...B, event: 'UserPromptSubmit', prompt: ASK }],
  ['codex PostToolUse Bash', 'codex', codex('PostToolUse', made('Bash', { command: CMD }, { tool_response: 'ok' })), { ...B, event: 'PostToolUse', tool: 'Bash', command: CMD }],
  ['codex Stop', 'codex', codex('Stop', { stop_hook_active: false, last_assistant_message: REPLY }), { ...B, event: 'Stop', message: REPLY }],
  ['cursor sessionStart', 'cursor', cursor('sessionStart'), { ...C, event: 'SessionStart' }],
  ['cursor beforeSubmitPrompt', 'cursor', cursor('beforeSubmitPrompt', { prompt: ASK, attachments: [] }), { ...C, event: 'UserPromptSubmit', prompt: ASK }],
  ['cursor postToolUse Write', 'cursor', cursor('postToolUse', made('Write', { file_path: SRC }, { tool_output: 'written', cwd: '/work/app/pkg', duration: 12 })), { ...C, cwd: '/work/app/pkg', event: 'PostToolUse', tool: 'Write', file: SRC }],
  ['cursor postToolUse Shell', 'cursor', cursor('postToolUse', made('Shell', { command: CMD }, { tool_output: 'ok', cwd: DIR, duration: 900 })), { ...C, event: 'PostToolUse', tool: 'Shell', command: CMD }],
  ['cursor afterAgentResponse', 'cursor', cursor('afterAgentResponse', { text: REPLY }), { ...C, event: 'Stop', message: REPLY }],
  ['cursor stop completed', 'cursor', cursor('stop', { status: 'completed', loop_count: 0 }), { ...C, event: 'Stop' }],
  ['cursor stop error', 'cursor', cursor('stop', { status: 'error', loop_count: 0 }), { ...C, event: 'StopFailure', reason: 'error' }],
  ['cursor stop aborted', 'cursor', cursor('stop', { status: 'aborted', loop_count: 1 }), { ...C, event: 'Stop' }],
  ['gemini BeforeAgent', 'gemini', gemini('BeforeAgent', { prompt: ASK }), { ...G, event: 'UserPromptSubmit', prompt: ASK }],
  ['gemini AfterTool write_file', 'gemini', gemini('AfterTool', made('write_file', { file_path: SRC, content: 'let gust = 0;' }, { tool_response: { llmContent: 'written' }, mcp_context: null })), { ...G, event: 'PostToolUse', tool: 'write_file', file: SRC }],
  ['gemini AfterTool replace', 'gemini', gemini('AfterTool', made('replace', { file_path: SRC, old_string: 'a', new_string: 'b' }, { tool_response: { llmContent: 'done' } })), { ...G, event: 'PostToolUse', tool: 'replace', file: SRC }],
  ['gemini AfterTool run_shell_command', 'gemini', gemini('AfterTool', made('run_shell_command', { command: CMD }, { tool_response: { llmContent: 'ok' } })), { ...G, event: 'PostToolUse', tool: 'run_shell_command', command: CMD }],
  ['gemini AfterAgent', 'gemini', gemini('AfterAgent', { prompt: ASK, prompt_response: REPLY, stop_hook_active: false }), { ...G, event: 'Stop', message: REPLY }],
  ['devin UserPromptSubmit', 'devin', devin('UserPromptSubmit', { prompt: ASK }), { ...D, event: 'UserPromptSubmit', prompt: ASK }],
  ['devin PostToolUse exec', 'devin', devin('PostToolUse', made('exec', { command: CMD, shell_id: 'main' }, { tool_response: { success: true, output: 'ok', error: null } })), { ...D, event: 'PostToolUse', tool: 'exec', command: CMD }],
  ['devin PostToolUse exec with a folder', 'devin', devin('PostToolUse', made('exec', { command: CMD }, { cwd: DIR })), { ...D, cwd: DIR, event: 'PostToolUse', tool: 'exec', command: CMD }],
  ['devin Stop', 'devin', devin('Stop', { stop_hook_active: false, last_assistant_message: REPLY }), { ...D, event: 'Stop' }],
  ['droid UserPromptSubmit', 'droid', droid('UserPromptSubmit', { prompt: ASK, has_images: false }), { ...F, event: 'UserPromptSubmit', prompt: ASK }],
  ['droid PostToolUse Create', 'droid', droid('PostToolUse', made('Create', { file_path: SRC, content: 'let gust = 0;' }, { tool_response: { ok: true } })), { ...F, event: 'PostToolUse', tool: 'Create', file: SRC }],
  ['droid PostToolUse Edit', 'droid', droid('PostToolUse', made('Edit', { file_path: SRC, old_str: 'a', new_str: 'b' }, { tool_response: { ok: true } })), { ...F, event: 'PostToolUse', tool: 'Edit', file: SRC }],
  ['droid PostToolUse Execute', 'droid', droid('PostToolUse', made('Execute', { command: CMD, riskLevel: 'low' }, { tool_response: 'ok' })), { ...F, event: 'PostToolUse', tool: 'Execute', command: CMD }],
  ['droid Stop', 'droid', droid('Stop', { stop_hook_active: false, tool_execution_count: 3, elapsed_time: 4187, last_assistant_message: REPLY }), { ...F, event: 'Stop' }],
];

for (const [name, host, stdin, want] of SAMPLES) {
  test(`${name} gives the expected event`, () => {
    assert.deepEqual(read(host, JSON.stringify(stdin)), want);
  });
}

const TURN = { invocationNum: 0, initialNumSteps: 1, lastUserInput: ASK };
const DONE = { executionNum: 1, terminationReason: 'model_stop', error: '', fullyIdle: true };
const NAMED: [name: string, event: string, stdin: Json, want: EventArgs][] = [
  ['antigravity PreInvocation', 'PreInvocation', agy(TURN), { ...V, event: 'UserPromptSubmit', prompt: ASK }],
  ['antigravity PostToolUse write_to_file', 'PostToolUse', agy(called('write_to_file', { TargetFile: SRC, Overwrite: true, CodeContent: 'let gust = 0;' }, { error: '' })), { ...V, event: 'PostToolUse', tool: 'write_to_file', file: SRC }],
  ['antigravity PostToolUse replace_file_content', 'PostToolUse', agy(called('replace_file_content', { TargetFile: SRC, TargetContent: 'a', ReplacementContent: 'b' })), { ...V, event: 'PostToolUse', tool: 'replace_file_content', file: SRC }],
  ['antigravity PostToolUse multi_replace_file_content', 'PostToolUse', agy(called('multi_replace_file_content', { TargetFile: SRC, ReplacementChunks: [] })), { ...V, event: 'PostToolUse', tool: 'multi_replace_file_content', file: SRC }],
  ['antigravity PostToolUse run_command', 'PostToolUse', agy(called('run_command', { CommandLine: CMD, Cwd: DIR, WaitMsBeforeAsync: 5000 }, { error: '' })), { ...V, event: 'PostToolUse', tool: 'run_command', command: CMD }],
  ['antigravity PostToolUse run_command with an error', 'PostToolUse', agy(called('run_command', { CommandLine: CMD, Cwd: DIR }, { error: 'exit status 1' })), { ...V, event: 'PostToolUseFailure', tool: 'run_command', command: CMD }],
  ['antigravity Stop', 'Stop', agy(DONE), { ...V, event: 'Stop' }],
  ['antigravity Stop with an error', 'Stop', agy({ ...DONE, terminationReason: 'error', error: 'quota' }), { ...V, event: 'StopFailure', reason: 'error' }],
];

for (const [name, event, stdin, want] of NAMED) {
  test(`${name} gives the expected event`, () => {
    assert.deepEqual(read('antigravity', JSON.stringify(stdin), event), want);
  });
}

test('antigravity takes the event from the command and the other hosts take the event from stdin', () => {
  assert.equal(read('antigravity', JSON.stringify(agy(TURN))), null);
  assert.equal(read('antigravity', JSON.stringify(agy({ ...TURN, hook_event_name: 'PreInvocation' }))), null);
  assert.deepEqual(read('antigravity', JSON.stringify(agy({ ...DONE, hook_event_name: 'PreInvocation' })), 'Stop'), { ...V, event: 'Stop' });
  assert.equal(read('claude-code', JSON.stringify({ session_id: 's-1', cwd: DIR, prompt: ASK }), 'UserPromptSubmit'), null);
  assert.deepEqual(read('claude-code', JSON.stringify(claude('Stop')), 'UserPromptSubmit'), { ...A, event: 'Stop' });
});

test('antigravity tools outside the kept list give null', () => {
  for (const tool of ['view_file', 'list_dir', 'find_by_name', 'grep_search', 'search_web', 'read_url_content', 'manage_task', 'Write', 'Bash', 'constructor']) {
    assert.equal(read('antigravity', JSON.stringify(agy(called(tool, { TargetFile: SRC, CommandLine: CMD, AbsolutePath: SRC }))), 'PostToolUse'), null, tool);
  }
  assert.equal(read('antigravity', JSON.stringify(agy({ stepIdx: 5 })), 'PostToolUse'), null);
  for (const tool of ['write_to_file', 'replace_file_content', 'multi_replace_file_content']) {
    assert.equal(read('antigravity', JSON.stringify(agy(called(tool, { TargetFile: SRC }, { error: 'permission denied' }))), 'PostToolUse'), null, tool);
  }
});

test('antigravity unknown events give null', () => {
  for (const name of ['SessionStart', 'PreToolUse', 'PostInvocation', 'UserPromptSubmit', 'BeforeAgent', 'stop', 'constructor', 'toString', '']) {
    assert.equal(read('antigravity', JSON.stringify(agy({ ...TURN, ...DONE, ...called('run_command', { CommandLine: CMD }) })), name), null, name);
  }
  for (const stdin of ['', ' ', '{', 'not json', '[]', '[{"conversationId":"v-5"}]', 'null', 'true', '7', '"Stop"']) {
    for (const name of ['PreInvocation', 'PostToolUse', 'Stop']) assert.equal(read('antigravity', stdin, name), null, stdin);
  }
});

test('an antigravity tool response or error text never reaches the result', () => {
  for (const [name, event, stdin, want] of NAMED) {
    const got = read('antigravity', JSON.stringify({ ...stdin, tool_response: SECRET, toolResponse: { stdout: SECRET }, error: stdin.error ? SECRET : '' }), event);
    assert.deepEqual(got, want, name);
    assert.ok(!JSON.stringify(got).includes(SECRET), name);
  }
});

const vibe = (name: string, more: Json = {}): Json => ({ session_id: 's-8', parent_session_id: null, transcript_path: LOG, cwd: DIR, hook_event_name: name, ...more });
const ran = (name: string, input: Json, more: Json = {}): Json => vibe('post_tool', { tool_name: name, tool_call_id: 'call-8', tool_input: input, tool_status: 'success', tool_output: { text: SECRET }, tool_output_text: SECRET, tool_error: null, duration_ms: 0, ...more });
const M = { host: 'vibe', session: 's-8', cwd: DIR };

test('Mistral Vibe hooks give the prompt, the edited file, the command, the last reply and the model, and never a tool result', () => {
  const got = (stdin: Json) => read('vibe', JSON.stringify(stdin));
  assert.deepEqual(got(vibe('pre_agent', { agent_name: 'default', turn_id: 't-8', prompt: ASK })), { ...M, event: 'UserPromptSubmit', prompt: ASK });
  assert.deepEqual(got(vibe('session_start', { source: 'startup', agent_name: 'default', model: 'model-m' })), { ...M, event: 'SessionStart', model: 'model-m' });
  assert.deepEqual(got(vibe('post_agent', { agent_name: 'default', turn_id: 't-8', response_text: REPLY })), { ...M, event: 'Stop', message: REPLY });
  for (const tool of ['file_system.write_file', 'file_system.edit', 'file_system.search_replace']) {
    assert.deepEqual(got(ran(tool, { file_path: SRC, content: 'let gust = 0;' })), { ...M, event: 'PostToolUse', tool, file: SRC }, tool);
  }
  for (const tool of ['file_system.bash', 'file_system.process_start']) {
    assert.deepEqual(got(ran(tool, { command: CMD, timeout: 120 })), { ...M, event: 'PostToolUse', tool, command: CMD }, tool);
  }
  for (const stdin of [ran('file_system.read_file', { file_path: SRC }), ran('mcp_agent-ctx.recall', { folder: DIR }), ran('file_system.write_file', { file_path: SRC }, { tool_status: 'failure', tool_error: SECRET }), vibe('pre_tool', { tool_name: 'file_system.bash', tool_input: { command: CMD } }), vibe('session_end', { reason: 'exit' }), vibe('pre_llm'), vibe('notification')]) {
    assert.equal(got(stdin), null, JSON.stringify(stdin).slice(0, 120));
  }
  for (const stdin of [ran('file_system.write_file', { file_path: SRC }), ran('file_system.bash', { command: CMD })]) assert.ok(!JSON.stringify(got(stdin)).includes(SECRET));
});

test('Mistral Vibe gets the memory as additional context on the prompt hook alone, in the form of the vendor page', () => {
  assert.equal(hears('vibe', 'pre_agent'), true);
  assert.equal(hears('vibe', 'UserPromptSubmit'), true);
  for (const name of ['session_start', 'post_tool', 'post_agent', 'session_end', 'SessionStart', 'Stop', 'PostToolUse']) assert.equal(hears('vibe', name), false, name);
  assert.equal(write('vibe', 'UserPromptSubmit', 'Memory of the kiln project'), JSON.stringify({ hook_specific_output: { additional_context: 'Memory of the kiln project' } }));
  assert.equal(write('vibe', 'pre_agent', '{"a":1}'), JSON.stringify({ hook_specific_output: { additional_context: '{"a":1}' } }));
  assert.equal(write('vibe', 'UserPromptSubmit', '  \n '), '');
  assert.equal(write('vibe', 'Stop', 'Memory of the kiln project'), '');
  assert.equal(write('vibe', 'PostToolUse', 'Memory of the kiln project'), '');
  assert.equal(blank('vibe'), '');
  assert.equal(LIMIT.vibe, 7500);
  const long = write('vibe', 'UserPromptSubmit', `${'line of memory\n'.repeat(900)}`);
  assert.ok((JSON.parse(long) as { hook_specific_output: { additional_context: string } }).hook_specific_output.additional_context.length <= 7500);
});

const pilot = (more: Json = {}): Json => ({ sessionId: 'p-9', timestamp: 1764489600000, cwd: DIR, ...more });
const ran9 = (tool: string, args: unknown): Json => pilot({ toolName: tool, toolArgs: args, toolResult: { resultType: 'success', textResultForLlm: SECRET } });
const P = { host: 'copilot', session: 'p-9', cwd: DIR };
const kiro = (name: string, more: Json = {}): Json => ({ hook_event_name: name, cwd: DIR, session_id: 'k-9', ...more });
const K = { host: 'kiro', session: 'k-9', cwd: DIR };

test('GitHub Copilot hooks named in the command give the prompt, the shell command, every other tool by name and the end of a turn, and never a tool result', () => {
  const got = (event: string, stdin: Json) => read('copilot', JSON.stringify(stdin), event);
  assert.deepEqual(got('userPromptSubmitted', pilot({ prompt: ASK })), { ...P, event: 'UserPromptSubmit', prompt: ASK });
  for (const tool of ['bash', 'powershell']) {
    assert.deepEqual(got('postToolUse', ran9(tool, { command: CMD, description: 'Run the suite' })), { ...P, event: 'PostToolUse', tool, command: CMD }, tool);
    assert.deepEqual(got('postToolUse', ran9(tool, JSON.stringify({ command: CMD }))), { ...P, event: 'PostToolUse', tool, command: CMD }, tool);
  }
  for (const tool of ['view', 'create', 'edit', 'grep', 'task', 'web_fetch']) assert.deepEqual(got('postToolUse', ran9(tool, { path: SRC, command: CMD, file_text: SECRET })), { ...P, event: 'PostToolUse', tool }, tool);
  assert.deepEqual(got('postToolUse', ran9('bash', '{ broken')), { ...P, event: 'PostToolUse', tool: 'bash' });
  assert.deepEqual(got('agentStop', pilot({ transcriptPath: LOG, stopReason: 'end_turn', stop_hook_active: false })), { ...P, event: 'Stop' });
  for (const event of ['sessionStart', 'preToolUse', 'sessionEnd', 'postToolUseFailure', 'subagentStop', 'UserPromptSubmit', 'PostToolUse', 'Stop', 'constructor', '']) assert.equal(got(event, pilot({ prompt: ASK, toolName: 'bash', toolArgs: { command: CMD } })), null, event);
  assert.equal(read('copilot', JSON.stringify(pilot({ prompt: ASK }))), null);
  assert.equal(read('copilot', JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 's-1', cwd: DIR, prompt: ASK })), null);
  for (const stdin of ['', '{', 'not json', '[]', 'null', '"x"']) assert.equal(read('copilot', stdin, 'userPromptSubmitted'), null, stdin);
  for (const stdin of [ran9('bash', { command: CMD }), ran9('view', { path: SRC })]) assert.ok(!JSON.stringify(got('postToolUse', stdin)).includes(SECRET));
});

test('GitHub Copilot gets the memory as additionalContext after a tool alone, since the output of a submitted prompt is dropped', () => {
  assert.deepEqual(['postToolUse', 'PostToolUse', 'userPromptSubmitted', 'UserPromptSubmit', 'agentStop', 'Stop', 'sessionStart', 'SessionStart'].map((name) => hears('copilot', name)), [true, true, false, false, false, false, false, false]);
  assert.equal(write('copilot', 'PostToolUse', TEXT), JSON.stringify({ additionalContext: TEXT }));
  assert.equal(write('copilot', 'postToolUse', '{"decision":"block"}'), JSON.stringify({ additionalContext: '{"decision":"block"}' }));
  for (const name of ['UserPromptSubmit', 'Stop', 'SessionStart']) assert.equal(write('copilot', name, TEXT), '', name);
  assert.deepEqual([blank('copilot'), repeats('copilot'), LIMIT.copilot], ['', false, 7500]);
});

test('Kiro hooks give the prompt, the path of a written file and the end of a turn, and never a tool response', () => {
  const got = (stdin: Json) => read('kiro', JSON.stringify(stdin));
  assert.deepEqual(got(kiro('UserPromptSubmit', { prompt: ASK })), { ...K, event: 'UserPromptSubmit', prompt: ASK });
  for (const tool of ['fs_write', 'fs_append', 'str_replace']) assert.deepEqual(got(kiro('PostToolUse', { tool_name: tool, tool_input: { path: SRC, command: 'create' }, tool_response: { success: true, result: [SECRET] } })), { ...K, event: 'PostToolUse', tool, file: SRC }, tool);
  for (const tool of ['read_file', 'execute_bash', 'execute_pwsh', 'delete_file', 'grep_search', 'code', 'mcp_agent-ctx_recall', 'constructor']) assert.equal(got(kiro('PostToolUse', { tool_name: tool, tool_input: { path: SRC, command: CMD } })), null, tool);
  assert.deepEqual(got(kiro('Stop')), { ...K, event: 'Stop' });
  for (const name of ['SessionStart', 'agentSpawn', 'PreToolUse', 'PermissionRequest', 'SubagentStop', 'SessionEnd', 'userPromptSubmit', 'stop', 'PostCompact', 'constructor', '']) assert.equal(got(kiro(name, { prompt: ASK, tool_name: 'fs_write', tool_input: { path: SRC } })), null, name);
  assert.equal(read('kiro', JSON.stringify({ cwd: DIR, session_id: 'k-9', prompt: ASK }), 'UserPromptSubmit'), null);
});

test('Kiro gets the memory as plain stdout on a submitted prompt alone', () => {
  assert.deepEqual(['UserPromptSubmit', 'PostToolUse', 'Stop', 'SessionStart'].map((name) => hears('kiro', name)), [true, false, false, false]);
  assert.equal(write('kiro', 'UserPromptSubmit', TEXT), TEXT);
  assert.equal(write('kiro', 'UserPromptSubmit', '{"decision":"block"}'), '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"{\\"decision\\":\\"block\\"}"}}');
  for (const name of ['PostToolUse', 'Stop']) assert.equal(write('kiro', name, TEXT), '', name);
  assert.deepEqual([blank('kiro'), repeats('kiro'), LIMIT.kiro], ['', false, 7500]);
});

test('a Cursor session with no conversation id falls back to the session id', () => {
  const stdin = { ...cursor('sessionStart'), conversation_id: undefined, session_id: 'c-9' };
  assert.deepEqual(read('cursor', JSON.stringify(stdin)), { ...C, session: 'c-9', event: 'SessionStart' });
});

test('a field that is absent or not text is left out', () => {
  assert.deepEqual(read('claude-code', JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id: 7, cwd: DIR, prompt: '' })), { host: 'claude-code', event: 'UserPromptSubmit', cwd: DIR });
  assert.deepEqual(read('claude-code', JSON.stringify(claude('PostToolUse', { tool_name: 'Write', tool_input: 'none' }))), { ...A, event: 'PostToolUse', tool: 'Write' });
});

interface Group { matcher?: string; hooks: { input: Record<string, string> }[] }
const SUBJECT: Record<string, string> = { PostToolUse: 'tool_name', PostToolUseFailure: 'tool_name', SessionStart: 'source' };
const OTHER: Record<string, string[]> = { tool_name: ['Read', 'Grep', 'Glob', 'Task', 'WebFetch', 'TodoWrite', 'write', 'Bash2', 'mcp__agent-ctx__event'], source: ['startup', 'resume', 'fork'] };
const plugin = (path: string): Record<string, Group[]> => (JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as { hooks: Record<string, Group[]> }).hooks;

function put(into: Json, path: string, value: string): void {
  const keys = path.split('.');
  let node = into;
  for (const key of keys.slice(0, -1)) node = (node[key] ??= {}) as Json;
  node[keys[keys.length - 1] as string] = value;
}

function cover(host: Host, path: string): { cases: number; names: string[]; matchers: Record<string, string[]> } {
  const hooks = plugin(path);
  const matchers: Record<string, string[]> = {};
  let cases = 0;
  for (const [name, groups] of Object.entries(hooks)) {
    for (const group of groups) {
      const values = group.matcher ? group.matcher.split('|') : [undefined];
      if (group.matcher) (matchers[name] ??= []).push(...group.matcher.split('|'));
      for (const value of values) {
        for (const hook of group.hooks) {
          const stdin: Json = { hook_event_name: name, transcript_path: LOG, tool_response: SECRET };
          const want: Json = {};
          for (const [field, template] of Object.entries(hook.input)) {
            const slot = /^\$\{(.+)\}$/.exec(template)?.[1];
            if (!slot) {
              want[field] = template;
              continue;
            }
            const sample = value && slot === SUBJECT[name] ? value : `value of ${slot}`;
            put(stdin, slot, sample);
            want[field] = sample;
          }
          assert.equal(want.host, host);
          assert.equal(want.event, name);
          if (value) assert.equal(stdin[SUBJECT[name] as string], value, `${name} has a matcher and no subject field`);
          assert.deepEqual(read(host, JSON.stringify(stdin)), want, `${name} ${value ?? ''}`);
          cases++;
        }
      }
    }
  }
  return { cases, names: Object.keys(hooks), matchers };
}

test('every event and matcher of the Claude Code plugin file gives the fields of that file', () => {
  const { cases, names, matchers } = cover('claude-code', '../../service/plugins/claude-code/hooks/hooks.json');
  assert.equal(cases, 12);
  assert.deepEqual(names.sort(), ['PostCompact', 'PostToolUse', 'PostToolUseFailure', 'SessionStart', 'Stop', 'StopFailure', 'UserPromptSubmit']);
  assert.deepEqual(matchers, { PostToolUse: ['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Bash'], PostToolUseFailure: ['Bash'], SessionStart: ['clear', 'compact'] });
});

test('a Claude Code event or matcher value outside the plugin file gives null', () => {
  const { names, matchers } = cover('claude-code', '../../service/plugins/claude-code/hooks/hooks.json');
  for (const name of ['PreToolUse', 'SessionEnd', 'SubagentStop', 'PreCompact', 'Notification', 'UserPromptExpansion', 'PostToolBatch', 'PermissionRequest', 'Setup']) {
    assert.ok(!names.includes(name));
    assert.equal(read('claude-code', JSON.stringify(claude(name, { prompt: ASK, source: 'clear', ...made('Bash', { command: CMD }) }))), null, name);
  }
  for (const [name, kept] of Object.entries(matchers)) {
    const subject = SUBJECT[name] as string;
    const others = [...(OTHER[subject] as string[]), ...Object.values(matchers).flat().filter((v) => !kept.includes(v))];
    assert.ok(others.length > 3);
    for (const value of others) {
      const stdin = claude(name, { ...made('Bash', { command: CMD, file_path: SRC, notebook_path: BOOK }), source: 'clear', [subject]: value });
      assert.equal(read('claude-code', JSON.stringify(stdin)), null, `${name} ${value}`);
    }
  }
});

test('every event and matcher of the Codex plugin file gives the fields of that file', () => {
  const { cases, names, matchers } = cover('codex', '../../service/plugins/codex/hooks.json');
  assert.equal(cases, 3);
  assert.deepEqual(names.sort(), ['PostToolUse', 'Stop', 'UserPromptSubmit']);
  assert.deepEqual(matchers, { PostToolUse: ['Bash'] });
  for (const name of ['Write', 'Edit', 'apply_patch', 'shell']) assert.equal(read('codex', JSON.stringify(codex('PostToolUse', made(name, { command: CMD, file_path: SRC })))), null, name);
  for (const name of ['PostToolUseFailure', 'StopFailure', 'PostCompact', 'SessionStart', 'PreToolUse']) assert.equal(read('codex', JSON.stringify(codex(name, { source: 'clear', ...made('Bash', { command: CMD }) }))), null, name);
});

const TOOL_EVENT: Record<Told, [string, (name: string, more?: Json) => Json]> = { 'claude-code': ['PostToolUse', claude], codex: ['PostToolUse', codex], cursor: ['postToolUse', cursor], gemini: ['AfterTool', gemini], devin: ['PostToolUse', devin], droid: ['PostToolUse', droid] };
const DROPPED: Record<Told, string[]> = {
  'claude-code': ['Read', 'Grep', 'Glob', 'Task', 'WebFetch', 'Shell', 'write_file', 'bash'],
  codex: ['Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Read', 'Shell', 'run_shell_command'],
  cursor: ['Read', 'Grep', 'Delete', 'Task', 'MCP', 'write_file', 'shell'],
  gemini: ['read_file', 'glob', 'search_file_content', 'list_directory', 'web_fetch', 'Write', 'Bash'],
  devin: ['read', 'write', 'edit', 'apply_patch', 'notebook_edit', 'grep', 'webfetch', 'get_output', 'Bash', 'Execute', 'executor'],
  droid: ['Read', 'ApplyPatch', 'LS', 'Glob', 'Grep', 'Task', 'FetchUrl', 'Bash', 'Write', 'exec', 'create'],
};

for (const host of HOSTS) {
  test(`${host} tools outside the kept list give null`, () => {
    const [name, base] = TOOL_EVENT[host];
    for (const tool of DROPPED[host]) assert.equal(read(host, JSON.stringify(base(name, made(tool, { command: CMD, file_path: SRC, notebook_path: BOOK })))), null, tool);
    assert.equal(read(host, JSON.stringify(base(name, { tool_input: { command: CMD } }))), null);
  });
}

const UNKNOWN: Record<Told, string[]> = {
  'claude-code': ['sessionStart', 'BeforeAgent', 'Elsewhere', ''],
  codex: ['beforeSubmitPrompt', 'AfterAgent', 'Elsewhere', ''],
  cursor: ['UserPromptSubmit', 'PostToolUse', 'Stop', 'SessionStart', 'afterFileEdit', 'preToolUse', 'sessionEnd', 'BeforeAgent'],
  gemini: ['UserPromptSubmit', 'PostToolUse', 'Stop', 'BeforeTool', 'SessionStart', 'beforeSubmitPrompt'],
  devin: ['PreToolUse', 'PermissionRequest', 'PostCompaction', 'SessionStart', 'SessionEnd', 'PostToolUseFailure', 'beforeSubmitPrompt', ''],
  droid: ['PreToolUse', 'Notification', 'SubagentStop', 'PreCompact', 'SessionStart', 'SessionEnd', 'PostToolUseFailure', 'stop'],
};

for (const host of HOSTS) {
  test(`${host} unknown events give null`, () => {
    const base = TOOL_EVENT[host][1];
    for (const name of UNKNOWN[host]) assert.equal(read(host, JSON.stringify(base(name, { prompt: ASK, text: REPLY, source: 'clear', status: 'completed', ...made('Bash', { command: CMD }) }))), null, name);
    assert.equal(read(host, JSON.stringify({ session_id: 's-1', cwd: DIR, prompt: ASK })), null);
    assert.equal(read(host, JSON.stringify({ hook_event_name: 7, session_id: 's-1', cwd: DIR })), null);
  });
}

test('names that every object carries are not read as events or tools', () => {
  for (const host of HOSTS) {
    const [name, base] = TOOL_EVENT[host];
    for (const odd of ['constructor', 'toString', 'hasOwnProperty', '__proto__', 'valueOf']) {
      assert.equal(read(host, JSON.stringify(base(odd, made('Bash', { command: CMD })))), null, odd);
      assert.equal(read(host, JSON.stringify(base(name, made(odd, { command: CMD })))), null, odd);
    }
  }
  assert.equal(read('claude-code', JSON.stringify(claude('SessionStart', { source: 'constructor' }))), null);
  assert.deepEqual(read('cursor', JSON.stringify(cursor('stop', { status: 'constructor' }))), { ...C, event: 'Stop' });
});

test('broken JSON, an empty string and values that are no object give null', () => {
  for (const host of HOSTS) {
    for (const stdin of ['', ' ', '{', '{"hook_event_name":"Stop"', 'not json', '[]', '[{"hook_event_name":"Stop","session_id":"s-1"}]', 'null', 'true', '7', '"Stop"', '{}']) {
      assert.doesNotThrow(() => read(host, stdin));
      assert.equal(read(host, stdin), null, stdin);
    }
  }
});

test('a host name outside the four gives null and an empty string', () => {
  const odd = 'elsewhere' as Host;
  assert.equal(read(odd, JSON.stringify(claude('Stop', { last_assistant_message: REPLY }))), null);
  assert.equal(read('constructor' as Host, JSON.stringify(claude('Stop'))), null);
  assert.equal(write(odd, 'UserPromptSubmit', 'Memory'), '');
});

test('a tool response or tool output never reaches the result', () => {
  const shapes: Json[] = [
    { tool_response: SECRET, tool_output: SECRET },
    { tool_response: { stdout: SECRET, file_path: SECRET, command: SECRET, nested: [SECRET] }, tool_output: { text: SECRET, command: SECRET } },
    { tool_response: [SECRET], tool_output: [SECRET] },
  ];
  let kept = 0;
  for (const [name, host, stdin, want] of SAMPLES) {
    for (const shape of shapes) {
      const got = read(host, JSON.stringify({ ...stdin, ...shape }));
      assert.deepEqual(got, want, name);
      assert.ok(!JSON.stringify(got).includes(SECRET), name);
      kept++;
    }
  }
  assert.equal(kept, SAMPLES.length * shapes.length);
  const failed = read('claude-code', JSON.stringify(claude('PostToolUseFailure', made('Bash', { command: CMD }, { error: SECRET, tool_response: SECRET }))));
  assert.deepEqual(failed, { ...A, event: 'PostToolUseFailure', tool: 'Bash', command: CMD });
});

const TEXT = 'Memory\n- one';
const CAMEL = '{"hookSpecificOutput":{"hookEventName":"BeforeAgent","additionalContext":"Memory\\n- one"}}';
const SNAKE = '{"additional_context":"Memory\\n- one"}';
const STEPS = '{"injectSteps":[{"systemMessage":{"systemMessage":"Memory\\n- one"}}]}';
const ASKED = '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"Memory\\n- one"}}';
const WRITES: [host: Host, event: string, want: string][] = [
  ['claude-code', 'UserPromptSubmit', TEXT],
  ['claude-code', 'SessionStart', TEXT],
  ['claude-code', 'PostToolUse', ''],
  ['claude-code', 'PostToolUseFailure', ''],
  ['claude-code', 'Stop', ''],
  ['claude-code', 'StopFailure', ''],
  ['claude-code', 'PostCompact', ''],
  ['codex', 'UserPromptSubmit', TEXT],
  ['codex', 'SessionStart', ''],
  ['codex', 'PostToolUse', ''],
  ['codex', 'Stop', ''],
  ['gemini', 'UserPromptSubmit', CAMEL],
  ['gemini', 'BeforeAgent', CAMEL],
  ['gemini', 'PostToolUse', ''],
  ['gemini', 'AfterTool', ''],
  ['gemini', 'Stop', ''],
  ['gemini', 'AfterAgent', ''],
  ['gemini', 'SessionStart', ''],
  ['cursor', 'SessionStart', SNAKE],
  ['cursor', 'sessionStart', SNAKE],
  ['cursor', 'PostToolUse', SNAKE],
  ['cursor', 'postToolUse', SNAKE],
  ['cursor', 'UserPromptSubmit', ''],
  ['cursor', 'beforeSubmitPrompt', ''],
  ['cursor', 'Stop', ''],
  ['cursor', 'StopFailure', ''],
  ['cursor', 'afterAgentResponse', ''],
  ['cursor', 'stop', ''],
  ['antigravity', 'UserPromptSubmit', STEPS],
  ['antigravity', 'PreInvocation', STEPS],
  ['antigravity', 'PostToolUse', ''],
  ['antigravity', 'PostToolUseFailure', ''],
  ['antigravity', 'Stop', ''],
  ['antigravity', 'StopFailure', ''],
  ['antigravity', 'SessionStart', ''],
  ['devin', 'UserPromptSubmit', ASKED],
  ['devin', 'PostToolUse', ''],
  ['devin', 'Stop', ''],
  ['devin', 'SessionStart', ''],
  ['droid', 'UserPromptSubmit', TEXT],
  ['droid', 'PostToolUse', ''],
  ['droid', 'Stop', ''],
  ['droid', 'SessionStart', ''],
];

for (const [host, event, want] of WRITES) {
  test(`${host} on ${event} writes ${want ? 'the exact text' : 'nothing'}`, () => {
    assert.equal(write(host, event, TEXT), want);
  });
}

test('a host hears text on exactly the events that write answers', () => {
  for (const [host, event, want] of WRITES) assert.equal(hears(host, event), want !== '', `${host} ${event}`);
  assert.deepEqual(HOSTS.map((host) => hears(host, 'UserPromptSubmit')), [true, true, false, true, true, true]);
  assert.equal(hears('elsewhere' as Host, 'UserPromptSubmit'), false);
  assert.equal(hears('cursor', 'constructor'), false);
});

test('an empty text always gives an empty string', () => {
  for (const [host, event] of WRITES) {
    assert.equal(write(host, event, ''), '');
    assert.equal(write(host, event, ' \n\t\n'), '');
  }
});

test('the limits are the figures taken from the research', () => {
  assert.deepEqual(LIMIT, { 'claude-code': 10000, codex: 7500, cursor: 7500, gemini: 7500, antigravity: 7500, devin: 7500, droid: 7500, vibe: 7500, copilot: 7500, kiro: 7500 });
});

test('antigravity gets an empty object where no text is added and every other host gets nothing', () => {
  assert.equal(blank('antigravity'), '{}');
  for (const host of [...HOSTS, 'elsewhere', 'constructor', undefined]) assert.equal(blank(host), '', String(host));
  assert.deepEqual(ALL.map(repeats), [false, false, false, false, false, false, true, false, false]);
});

const HEARD: Record<Host, string> = { 'claude-code': 'UserPromptSubmit', codex: 'UserPromptSubmit', cursor: 'PostToolUse', gemini: 'UserPromptSubmit', antigravity: 'PreInvocation', devin: 'UserPromptSubmit', droid: 'UserPromptSubmit', vibe: 'pre_agent', copilot: 'postToolUse', kiro: 'UserPromptSubmit' };
const inner = (host: Host, out: string): string => {
  if (host === 'cursor') return (JSON.parse(out) as { additional_context: string }).additional_context;
  if (host === 'copilot') return (JSON.parse(out) as { additionalContext: string }).additionalContext;
  if (host === 'antigravity') return (JSON.parse(out) as { injectSteps: { systemMessage: { systemMessage: string } }[] }).injectSteps[0].systemMessage.systemMessage;
  if (host === 'vibe') return (JSON.parse(out) as { hook_specific_output: { additional_context: string } }).hook_specific_output.additional_context;
  if (host === 'gemini' || host === 'devin') return (JSON.parse(out) as { hookSpecificOutput: { additionalContext: string } }).hookSpecificOutput.additionalContext;
  return out;
};

function whole(text: string, max: number): string {
  let out = '';
  for (const line of text.split('\n')) {
    const next = out ? `${out}\n${line}` : line;
    if (next.length > max) break;
    out = next;
  }
  return out;
}

for (const host of ALL) {
  test(`${host} cuts a long text at the last line break under the limit`, () => {
    const max = LIMIT[host];
    const long = Array.from({ length: 400 }, (_, i) => `- memory line ${String(i).padStart(4, '0')} about the gust filter`).join('\n');
    assert.ok(long.length > max);
    const got = inner(host, write(host, HEARD[host], long));
    assert.equal(got, whole(long, max));
    assert.ok(got.length <= max && got.length > max - 60);
    assert.ok(got.endsWith('about the gust filter'));
    assert.equal(long[got.length], '\n');
  });

  test(`${host} passes a text of exactly the limit whole`, () => {
    const max = LIMIT[host];
    const exact = `${'a'.repeat(max - 10)}\n${'b'.repeat(9)}`;
    assert.equal(exact.length, max);
    assert.equal(inner(host, write(host, HEARD[host], exact)), exact);
    assert.equal(inner(host, write(host, HEARD[host], `${exact}\n${'c'.repeat(50)}`)), exact);
    assert.equal(inner(host, write(host, HEARD[host], `${exact}c\n${'c'.repeat(50)}`)), 'a'.repeat(max - 10));
  });

  test(`${host} cuts one long line with no break at the limit`, () => {
    const max = LIMIT[host];
    assert.equal(inner(host, write(host, HEARD[host], 'x'.repeat(max + 5))), 'x'.repeat(max));
    assert.equal(inner(host, write(host, HEARD[host], `${'x'.repeat(max - 1)}\u{1F600}y`)), 'x'.repeat(max - 1));
  });
}

test('a text shaped like a JSON object is framed for the hosts that take plain text', () => {
  const odd = '{"decision":"block","reason":"stored text"}';
  assert.equal(write('claude-code', 'UserPromptSubmit', odd), '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"{\\"decision\\":\\"block\\",\\"reason\\":\\"stored text\\"}"}}');
  assert.equal(write('claude-code', 'SessionStart', ` ${odd}\n`), `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":${JSON.stringify(` ${odd}\n`)}}}`);
  assert.equal(write('codex', 'UserPromptSubmit', '{}'), '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"{}"}}');
  assert.equal(write('claude-code', 'UserPromptSubmit', '{ open only'), '{ open only');
  assert.equal(write('codex', 'UserPromptSubmit', 'closed only }'), 'closed only }');
  assert.equal(write('droid', 'UserPromptSubmit', `\n${odd} `), `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":${JSON.stringify(`\n${odd} `)}}}`);
  assert.equal(write('droid', 'UserPromptSubmit', '{"message": "done"'), '{"message": "done"');
  assert.equal(write('devin', 'UserPromptSubmit', 'plain words'), '{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"plain words"}}');
});

const CLAUDE_ENV = { CLAUDE_PROJECT_DIR: DIR, PATH: '/usr/bin' };
const NEWER: Record<string, string> = { GROK_HOOK_EVENT: 'Stop', GROK_HOOK_NAME: 'memory', GROK_SESSION_ID: 'g-1', GROK_WORKSPACE_ROOT: DIR, MUSE_SESSION_ID: 'm-1', MUSE_THREAD_ID: 'm-2' };
const LATER: Record<string, string> = { FACTORY_PROJECT_DIR: DIR, DROID_PROJECT_DIR: DIR };
const FOREIGN: Record<string, string> = { CURSOR_VERSION: '3.2.0', CURSOR_PROJECT_DIR: DIR, CURSOR_USER_EMAIL: 'dev@example.test', DEVIN_PROJECT_DIR: DIR, ...NEWER, ...LATER };
const OWN: Partial<Record<Host, string[]>> = { devin: ['DEVIN_PROJECT_DIR'], droid: Object.keys(LATER) };

for (const host of ALL.filter((h) => h !== 'cursor')) {
  test(`${host} fits a plain environment`, () => {
    assert.equal(fits(host, {}), true);
    assert.equal(fits(host, CLAUDE_ENV), true);
    assert.equal(fits(host, { ...CLAUDE_ENV, CURSOR_VERSION: undefined, DEVIN_PROJECT_DIR: undefined }), true);
  });
  for (const [name, value] of Object.entries(FOREIGN).filter(([name]) => !OWN[host]?.includes(name))) {
    test(`${host} does not fit with ${name}`, () => {
      assert.equal(fits(host, { ...CLAUDE_ENV, [name]: value }), false);
      assert.equal(fits(host, { [name]: '' }), false);
    });
  }
}

test('devin and droid fit the variables of each product and no variable of the other', () => {
  assert.equal(fits('devin', { ...CLAUDE_ENV, DEVIN_PROJECT_DIR: DIR }), true);
  assert.equal(fits('droid', { ...CLAUDE_ENV, ...LATER }), true);
  assert.equal(fits('devin', { DEVIN_PROJECT_DIR: DIR, ...LATER }), false);
  assert.equal(fits('droid', { ...LATER, DEVIN_PROJECT_DIR: DIR }), false);
  for (const name of Object.keys(LATER)) assert.equal(fits('cursor', { CURSOR_VERSION: '3.2.0', [name]: DIR }), false, name);
});

test('devin takes the working folder from DEVIN_PROJECT_DIR and no other host takes a folder from a variable', () => {
  assert.equal(root('devin', { DEVIN_PROJECT_DIR: DIR, CLAUDE_PROJECT_DIR: '/work/other' }), DIR);
  assert.equal(root('devin', { DEVIN_PROJECT_DIR: '', CLAUDE_PROJECT_DIR: DIR }), undefined);
  assert.equal(root('devin', {}), undefined);
  for (const host of [...ALL.filter((h) => h !== 'devin'), 'elsewhere' as Host, 'constructor' as Host]) assert.equal(root(host, { DEVIN_PROJECT_DIR: DIR, FACTORY_PROJECT_DIR: DIR, CLAUDE_PROJECT_DIR: DIR, '': DIR }), undefined, host);
});

test('cursor fits only with CURSOR_VERSION', () => {
  assert.equal(fits('cursor', {}), false);
  assert.equal(fits('cursor', CLAUDE_ENV), false);
  assert.equal(fits('cursor', { ...CLAUDE_ENV, CURSOR_PROJECT_DIR: DIR, CURSOR_USER_EMAIL: 'dev@example.test' }), false);
  assert.equal(fits('cursor', { CURSOR_VERSION: '3.2.0' }), true);
  assert.equal(fits('cursor', { ...CLAUDE_ENV, CURSOR_VERSION: '3.2.0', CURSOR_PROJECT_DIR: DIR, CURSOR_USER_EMAIL: 'dev@example.test' }), true);
});

test('cursor does not fit with DEVIN_PROJECT_DIR', () => {
  assert.equal(fits('cursor', { CURSOR_VERSION: '3.2.0', DEVIN_PROJECT_DIR: DIR }), false);
});

test('cursor does not fit with a variable of Grok Build or Muse Code', () => {
  for (const [name, value] of Object.entries(NEWER)) assert.equal(fits('cursor', { CURSOR_VERSION: '3.2.0', [name]: value }), false, name);
});
