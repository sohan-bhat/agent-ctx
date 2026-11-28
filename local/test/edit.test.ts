import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Odd, peek, plant, pull, put, relaxed, squeezed, tops, uproot } from '../src/edit.ts';

const ENTRY = { command: '/opt/agent-ctx/app/agent-ctx', args: ['mcp', '--agent', 'zed'], env: {} };
const PATH = ['context_servers', 'agent-ctx'];
const none = (): boolean => false;
const drawn = (value: unknown, lead: string, nl = '\n'): string => JSON.stringify(value, null, 2).split('\n').join(nl + lead);
const NOTES = [
  '// Zed settings',
  '//',
  '// see { "context_servers": {} } and /* the docs */',
  '{',
  '  "ui_font_size": 16, // points',
  '  /* the theme',
  '     in two modes */',
  '  "theme": {',
  '    "mode": "system", /* light, dark */',
  '    "light": "One { Light // day",',
  '  },',
  '  "context_servers": {',
  '    // servers of my own',
  '    "files": { "command": "npx", "args": ["-y", "files-server",], },',
  '  },',
  '}',
  '',
].join('\n');

describe('JSON with comments', () => {
  test('line comments, block comments and trailing commas stay as found around a new entry', () => {
    const row = `    "agent-ctx": ${drawn(ENTRY, '    ')},\n`;
    const after = put(NOTES, PATH, ENTRY);
    assert.equal(after, NOTES.replace('  },\n}\n', `${row}  },\n}\n`));
    assert.deepEqual(peek(after, PATH), ENTRY);
    assert.deepEqual(peek(after, ['context_servers', 'files']), { command: 'npx', args: ['-y', 'files-server'] });
    assert.equal(pull(after, PATH, none), NOTES);
  });

  test('braces and comment marks inside a string are not read as structure', () => {
    const text = '{\n  "note": "a } and a { and // and /* and \\" and */",\n  "path": "C:\\\\dir\\\\",\n  "context_servers": {}\n}\n';
    const after = put(text, PATH, ENTRY);
    assert.deepEqual(relaxed(after), { note: 'a } and a { and // and /* and " and */', path: 'C:\\dir\\', context_servers: { 'agent-ctx': ENTRY } });
    assert.equal(after.startsWith('{\n  "note": "a } and a { and // and /* and \\" and */",\n  "path": "C:\\\\dir\\\\",\n  "context_servers": {\n    "agent-ctx": {'), true);
    assert.equal(squeezed(pull(after, PATH, () => true)), squeezed(text));
  });

  test('an empty object and a missing key path take the entry in the layout of the file', () => {
    const inner = `"agent-ctx": ${drawn(ENTRY, '    ')}`;
    const rows: [string, string][] = [
      ['{}', `{\n  "context_servers": {\n    ${inner}\n  }\n}`],
      ['{\n}\n', `{\n  "context_servers": {\n    ${inner}\n  }\n}\n`],
      ['{\n  "tab_size": 2\n}\n', `{\n  "tab_size": 2,\n  "context_servers": {\n    ${inner}\n  }\n}\n`],
      ['{\n  "tab_size": 2,\n}\n', `{\n  "tab_size": 2,\n  "context_servers": {\n    ${inner}\n  },\n}\n`],
      ['{\n  "context_servers": {}\n}\n', `{\n  "context_servers": {\n    ${inner}\n  }\n}\n`],
      ['{"tab_size":2}', `{"tab_size":2, "context_servers": ${JSON.stringify({ 'agent-ctx': ENTRY })}}`],
      ['{ "tab_size": 2, }', `{ "tab_size": 2, "context_servers": ${JSON.stringify({ 'agent-ctx': ENTRY })}, }`],
    ];
    for (const [text, want] of rows) {
      const after = put(text, PATH, ENTRY);
      assert.equal(after, want, text);
      assert.deepEqual(peek(after, PATH), ENTRY, text);
      assert.equal(squeezed(pull(after, PATH, (keys) => text.includes(keys[0]))), squeezed(text), text);
    }
    for (const [text] of rows.filter(([one]) => !/^\{\}?$|servers": \{\}/.test(one))) assert.equal(pull(put(text, PATH, ENTRY), PATH, none), text, text);
  });

  test('a file with CRLF line ends and tabs keeps both', () => {
    const text = '{\r\n\t"tab_size": 2,\r\n\t"context_servers": {\r\n\t\t"files": {}\r\n\t}\r\n}\r\n';
    const after = put(text, PATH, ENTRY);
    assert.equal(after, text.replace('"files": {}\r\n', `"files": {},\r\n\t\t"agent-ctx": ${JSON.stringify(ENTRY, null, '\t').split('\n').join('\r\n\t\t')}\r\n`));
    assert.equal(after.replaceAll('\r\n', '').includes('\n'), false);
    assert.equal(pull(after, PATH, none), text);
  });

  test('an entry that is there is replaced in place and every other entry stays', () => {
    const first = put(NOTES, PATH, { command: 'node', args: ['/old/agent-ctx.js'] });
    const moved = put(first, PATH, ENTRY);
    assert.equal(moved, put(NOTES, PATH, ENTRY));
    assert.equal(put(moved, PATH, ENTRY), moved);
    const inline = '{ "context_servers": { "agent-ctx": { "command": "node" }, "files": {} } }';
    assert.equal(put(inline, PATH, 7), '{ "context_servers": { "agent-ctx": 7, "files": {} } }');
    assert.equal(pull(inline, PATH, none), '{ "context_servers": { "files": {} } }');
    assert.equal(pull('{ "context_servers": { "files": {}, "agent-ctx": 7 } }', PATH, none), '{ "context_servers": { "files": {} } }');
    assert.equal(pull('{ "a": 1, "context_servers": { "agent-ctx": 7 } }', PATH, none), '{ "a": 1 }');
  });

  test('a container from before the entry stays empty and a container made for the entry goes', () => {
    const made = '{\n  "tab_size": 2,\n  "amp.mcpServers": {\n    "agent-ctx": 7\n  }\n}\n';
    assert.equal(pull(made, ['amp.mcpServers', 'agent-ctx'], none), '{\n  "tab_size": 2\n}\n');
    assert.equal(pull(made, ['amp.mcpServers', 'agent-ctx'], () => true), '{\n  "tab_size": 2,\n  "amp.mcpServers": {\n  }\n}\n');
    const deep = '{\n  "mcp": {\n    "servers": {\n      "agent-ctx": 7,\n    },\n  },\n}\n';
    assert.equal(pull(deep, ['mcp', 'servers', 'agent-ctx'], (keys) => keys.length < 2), '{\n  "mcp": {\n  },\n}\n');
    assert.equal(pull(deep, ['mcp', 'servers', 'agent-ctx'], none), '{\n}\n');
    assert.equal(pull(deep, ['mcp', 'servers', 'other'], none), deep);
    assert.equal(pull(deep, ['mcp', 'other', 'agent-ctx'], none), deep);
  });

  test('one dotted key is one member and no path into the dots', () => {
    const text = '{\n  "amp.mcpServers": {}\n}\n';
    assert.deepEqual(peek(put(text, ['amp.mcpServers', 'agent-ctx'], 7), ['amp.mcpServers', 'agent-ctx']), 7);
    assert.equal(peek(text, ['amp', 'mcpServers']), undefined);
    assert.deepEqual(relaxed(put(text, ['amp', 'mcpServers', 'agent-ctx'], 7)), { 'amp.mcpServers': {}, amp: { mcpServers: { 'agent-ctx': 7 } } });
  });

  test('a file that cannot be followed with certainty is refused by every edit', () => {
    const broken = [
      '',
      '[]',
      '{ "a": 1',
      '{ "a": 1 } trailing',
      '{ "a": 1 } { "b": 2 }',
      '{ /* open "a": 1 }',
      '{ "a": "open }',
      '{ "a": "line\nbreak" }',
      '{ "a" 1 }',
      '{ a: 1 }',
      "{ 'a': 1 }",
      '{ "a": 1,, }',
      '{ , }',
      '{ "a": [1 2] }',
      '{ "a": tru }',
      '{ "a": 01 }',
      '{ "context_servers": [] }',
      '{ "context_servers": "none" }',
      '{ "context_servers": {}, "context_servers": {} }',
      '{ "context_servers": { "agent-ctx": 1, "agent-ctx": 2 } }',
      `{ "a": ${'['.repeat(20000)} }`,
    ];
    for (const text of broken) {
      for (const edit of [() => peek(text, PATH), () => put(text, PATH, ENTRY), () => pull(text, PATH, none)]) assert.throws(edit, Odd, text.slice(0, 40));
    }
    assert.equal(put('\ufeff{ "a": 1 }', PATH, ENTRY).slice(0, 2), '\ufeff{');
    assert.equal(relaxed('{ "a": 1'), undefined);
    assert.equal(relaxed(null), undefined);
    assert.equal(squeezed('{ /* open'), '{ /* open');
    assert.deepEqual(relaxed('{ "a": [1, 2,], /* b */ "c": -1.5e3, "d": null, } // end'), { a: [1, 2], c: -1500, d: null });
  });

  test('two texts with the same squeezed form differ only in space outside strings and comments', () => {
    assert.equal(squeezed('{\n  "a": 1, // one\n  "b": [ 1, 2 ]\n}\n'), squeezed('{"a":1,// one\n"b":[1,2]}'));
    assert.notEqual(squeezed('{ "a": "x y" }'), squeezed('{ "a": "xy" }'));
    assert.notEqual(squeezed('{ // a\n "b": 1 }'), squeezed('{ // a "b": 1 }'));
    assert.notEqual(squeezed('{ // a\n}'), squeezed('{ // a}'));
    assert.notEqual(squeezed('{ /* a b */ }'), squeezed('{ /* ab */ }'));
  });
});

const FIELDS: [string, string][] = [['type', 'stdio'], ['name', 'agent-ctx'], ['enabled', 'true'], ['cmd', '"/opt/agent-ctx/app/agent-ctx"'], ['args', '["mcp", "--agent", "goose"]'], ['timeout', '300']];
const VITAL = ['cmd', 'args'];
const BLOCK = '  agent-ctx:\n    type: stdio\n    name: agent-ctx\n    enabled: true\n    cmd: "/opt/agent-ctx/app/agent-ctx"\n    args: ["mcp", "--agent", "goose"]\n    timeout: 300\n';
const GOOSE = [
  '# Model Configuration',
  'active_provider: anthropic',
  'providers:',
  '  anthropic:',
  '    enabled: true',
  '    model: claude-sonnet-4-5-20250929',
  'GOOSE_TEMPERATURE: 0.7',
  '',
  '# Search Path Configuration',
  'GOOSE_SEARCH_PATHS:',
  '  - "/usr/local/bin"',
  '  - "~/custom/tools"',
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
  '  memory:',
  '    bundled: true',
  '    enabled: true',
  '    name: memory',
  '    timeout: 300',
  '    type: builtin',
  '',
].join('\n');
const grow = (text: string, fields = FIELDS): { text: string; had: boolean } | null => plant(text, 'extensions', 'agent-ctx', fields, VITAL);
const cut = (text: string, keep = true): string | null => uproot(text, 'extensions', 'agent-ctx', keep);

describe('YAML blocks', () => {
  test('the example file of the vendor gets one block after the last extension and gives every byte back', () => {
    const grown = grow(GOOSE);
    assert.deepEqual(grown, { text: GOOSE + BLOCK, had: false });
    assert.equal(grow(GOOSE + BLOCK), null);
    assert.equal(cut(GOOSE + BLOCK), GOOSE);
    assert.equal(cut(GOOSE), null);
    const more = `${GOOSE}\n# Observability\notel_exporter_otlp_timeout: 20000\n`;
    assert.equal(grow(more)?.text, `${GOOSE}${BLOCK}\n# Observability\notel_exporter_otlp_timeout: 20000\n`);
    assert.equal(cut(grow(more)?.text ?? ''), more);
  });

  test('a file without the key gets the key at the end and loses the key again', () => {
    const rows: [string, string][] = [
      ['', `extensions:\n${BLOCK}`],
      ['GOOSE_MODE: auto\n', `GOOSE_MODE: auto\nextensions:\n${BLOCK}`],
      ['GOOSE_MODE: auto', `GOOSE_MODE: auto\nextensions:\n${BLOCK}`],
      ['# only a note\n\n', `# only a note\n\nextensions:\n${BLOCK}`],
      ['extensions:\nGOOSE_MODE: auto\n', `extensions:\n${BLOCK}GOOSE_MODE: auto\n`],
      ['extensions: # none yet\n', `extensions: # none yet\n${BLOCK}`],
    ];
    for (const [text, want] of rows) {
      assert.deepEqual(grow(text), { text: want, had: false }, text);
      const had = tops(text, 'extensions');
      assert.equal(cut(want, had)?.trimEnd(), had ? text.trimEnd().replace(/^extensions:(?= #|$)/m, 'extensions: {}') : text.trimEnd(), text);
    }
    assert.equal(cut(`extensions:\n${BLOCK}`, false), '');
    assert.equal(cut(`extensions:\n${BLOCK}`, true), 'extensions: {}\n');
    assert.deepEqual([tops('a: 1\nextensions:\n', 'extensions'), tops('a: 1\n  extensions:\n', 'extensions'), tops(null, 'extensions')], [true, false, false]);
  });

  test('a block in the form of the vendor program is read as the same entry and a moved program changes two lines', () => {
    const saved = 'extensions:\n  agent-ctx:\n    args:\n    - mcp\n    - --agent\n    - goose\n    cmd: /opt/agent-ctx/app/agent-ctx\n    enabled: false\n    name: agent-ctx\n    type: stdio\n  memory:\n    type: builtin\nGOOSE_MODE: auto\n';
    assert.equal(grow(saved), null);
    const moved = grow(saved, FIELDS.map(([key, value]) => [key, key === 'cmd' ? "'/new/node'" : key === 'args' ? '["/new/agent-ctx.js", "mcp", "--agent", "goose"]' : value]));
    assert.deepEqual(moved, { text: saved.replace('    args:\n    - mcp\n    - --agent\n    - goose\n    cmd: /opt/agent-ctx/app/agent-ctx\n', '    args: ["/new/agent-ctx.js", "mcp", "--agent", "goose"]\n    cmd: \'/new/node\'\n'), had: true });
    assert.equal(grow(saved, FIELDS.map(([key, value]) => [key, key === 'cmd' ? "'/new/agent-ctx'" : value]))?.text, saved.replace('cmd: /opt/agent-ctx/app/agent-ctx', "cmd: '/new/agent-ctx'"));
    assert.equal(cut(saved), 'extensions:\n  memory:\n    type: builtin\nGOOSE_MODE: auto\n');
    const deep = saved.replace('    args:\n    - mcp\n    - --agent\n    - goose\n', '    args:\n      - "mcp"\n      - \'--agent\'\n      - goose # last\n');
    assert.equal(grow(deep), null);
  });

  test('CRLF line ends and a wider indent are kept', () => {
    const text = 'GOOSE_MODE: auto\r\nextensions:\r\n    memory:\r\n        type: builtin\r\n';
    const grown = grow(text);
    assert.equal(grown?.text, `${text}${BLOCK.replaceAll('    ', '        ').replaceAll('  agent-ctx', '    agent-ctx').replaceAll('\n', '\r\n')}`);
    assert.equal(cut(grown?.text ?? ''), text);
  });

  test('a file in another layout is refused and a block of ours in another form is refused for a change', () => {
    const refused = [
      '{ "extensions": {} }\n',
      '- extensions\n',
      'extensions: |\n  text\n',
      '"extensions":\n  memory:\n    type: builtin\n',
      'extensions:\n  memory:\n    type: builtin\nextensions:\n  other:\n    type: builtin\n',
      '  extensions:\n    memory:\n      type: builtin\n',
      'extensions:\n\tmemory:\n\t\ttype: builtin\n',
      'extensions:\n  - memory\n',
      'extensions:\n  memory:\n    note: "open\n',
      'extensions:\n  memory:\n    tools: [a,\n',
      'extensions:\n  agent-ctx:\n    cmd: a\n  agent-ctx:\n    cmd: b\n',
    ];
    for (const text of refused) {
      assert.throws(() => grow(text), Odd, text);
      assert.throws(() => cut(text), Odd, text);
    }
    const odd = ['extensions:\n  agent-ctx: { cmd: node }\n', 'extensions:\n  agent-ctx:\n    cmd: node\n', 'extensions:\n  agent-ctx:\n    cmd: node\n    args:\n      first: mcp\n', 'extensions:\n  agent-ctx:\n    cmd: node\n    cmd: other\n    args: []\n'];
    for (const text of odd) {
      assert.throws(() => grow(text), Odd, text);
      assert.equal(cut(text, false), '', text);
    }
  });
});
