import type { Agent } from '../src/install.ts';

export interface Case { id: string; agent: Agent; rel: string; data: string | Buffer; extra?: Record<string, string | Buffer>; path?: string[]; strict?: boolean; node?: string; homeName?: string }

const BOM = String.fromCharCode(0xfeff);
const LS = String.fromCharCode(0x2028);

export function zedRows(): Case[] {
  const Z = '.config/zed/settings.json';
  const z = (id: string, data: string | Buffer, more: Partial<Case> = {}): Case => ({ id, agent: 'zed', rel: Z, data, path: ['context_servers'], ...more });
  const ENTRY = '{ "command": "/old/agent-ctx", "args": ["mcp", "--agent", "zed"], "env": {} }';

  const real = `// Zed settings
//
// For information on how to configure Zed, see the Zed
// documentation: https://zed.dev/docs/configuring-zed
//
// To see all of Zed's default settings without changing your
// custom settings, run \`zed: open default settings\` from the
// command palette (cmd-shift-p / ctrl-shift-p)
{
  "ui_font_size": 16,
  "buffer_font_size": 15.5,
  "theme": {
    "mode": "system",
    "light": "One Light",
    "dark": "One Dark", // trailing comma next
  },
  /* block
     comment */
  "terminal": { "shell": { "program": "zsh" }, "env": { "URL": "http://localhost:3000//x" } },
  "languages": {
    "Python": { "tab_size": 4, "formatter": [{ "external": { "command": "ruff", "arguments": ["format", "-"] } }], },
  },
  "agent": { "default_model": { "provider": "anthropic", "model": "claude" } },
}
`;
  return [
    z('z01-real', real),
    z('z01b-real-with-servers', real.replace('  "agent":', '  "context_servers": {\n    // my servers\n    "github": { "command": "npx", "args": ["-y", "gh-mcp"], "env": { "T": "x" } }, // gh\n  },\n  "agent":')),
    z('z02-empty-object', '{}'),
    z('z02b-empty-object-nl', '{}\n'),
    z('z03-brace-space', '{ }\n'),
    z('z03b-brace-newline', '{\n}\n'),
    z('z03c-brace-comment', '{\n  // nothing yet\n}\n'),
    z('z03d-brace-block-comment-inline', '{ /* nothing */ }\n'),
    z('z04-empty-file', ''),
    z('z04b-whitespace-file', '\n\n'),
    z('z04c-comment-only-file', '// Zed settings\n'),
    z('z05-one-line', '{"a":1}'),
    z('z05b-one-line-trailing-comma', '{ "a": 1, }\n'),
    z('z05c-one-line-space', '{ "a": 1 }\n'),
    z('z05d-one-line-servers', '{"context_servers":{}}\n'),
    z('z05e-one-line-servers-other', '{"context_servers":{"x":{"command":"y"}},"b":2}\n'),
    z('z05f-one-line-servers-trailing', '{"context_servers":{"x":{"command":"y"},},"b":2,}\n'),
    z('z06-no-final-newline', '{\n  "a": 1\n}'),
    z('z07-crlf', '{\r\n  "a": 1, // c\r\n  "context_servers": {\r\n    "x": { "command": "y" }\r\n  }\r\n}\r\n'),
    z('z07b-crlf-no-servers', '{\r\n  "a": 1\r\n}\r\n'),
    z('z07c-cr-only', '{\r  "a": 1\r}\r'),
    z('z08-bom', BOM + '{\n  "a": 1\n}\n'),
    z('z09-tabs', '{\n\t"a": 1,\n\t"context_servers": {\n\t\t"x": { "command": "y" }\n\t}\n}\n'),
    z('z10-four-spaces', '{\n    "a": 1,\n    "b": {\n        "c": 2\n    }\n}\n'),
    z('z10b-twelve-spaces', '{\n            "a": 1\n}\n'),
    z('z10c-mixed-indent', '{\n  "a": 1,\n\t"b": 2,\n      "context_servers": {\n   "x": {}\n      }\n}\n'),
    z('z10d-no-indent', '{\n"a": 1,\n"context_servers": {\n"x": {}\n}\n}\n'),
    z('z11-comment-marks-in-strings', '{\n  "url": "http://x//y/*z*/",\n  "re": "/* not a comment",\n  "b": "*/ // \\" still string"\n}\n'),
    z('z12-escaped-quotes', '{\n  "a\\"b//": "c\\\\",\n  "d": "e\\\\\\"}",\n  "f": "\\\\"\n}\n'),
    z('z13-key-deeper', '{\n  "lsp": { "context_servers": { "agent-ctx": 1 } },\n  "z": 0\n}\n'),
    z('z13b-key-in-string', '{\n  "note": "\\"context_servers\\": { \\"agent-ctx\\": {",\n  "z": 0\n}\n'),
    z('z13c-key-in-comment', '{\n  // "context_servers": { "agent-ctx": {} }\n  /* "context_servers": {\n     "agent-ctx": {} } */\n  "z": 0\n}\n'),
    z('z14-dup-servers', '{\n  "context_servers": { "a": {} },\n  "context_servers": { "b": {} }\n}\n'),
    z('z14b-dup-other', '{\n  "a": 1,\n  "a": 2,\n  "context_servers": { "b": {}, "b": {"x": 1} }\n}\n'),
    z('z14c-dup-entry', `{\n  "context_servers": { "agent-ctx": ${ENTRY}, "agent-ctx": ${ENTRY} }\n}\n`),
    z('z15-servers-empty-multiline', '{\n  "context_servers": {\n  },\n  "a": 1\n}\n'),
    z('z15b-servers-comment-before-close', '{\n  "context_servers": {\n    "x": { "command": "y" }\n    // add more here\n  }\n}\n'),
    z('z15c-servers-only-comment', '{\n  "context_servers": {\n    // add servers here\n  }\n}\n'),
    z('z15d-servers-inline-comment-empty', '{\n  "context_servers": { /* none */ },\n  "a": 1\n}\n'),
    z('z15e-servers-trailing-comma-comment', '{\n  "context_servers": {\n    "x": { "command": "y" }, // keep\n  },\n}\n'),
    z('z15f-servers-last-line-comment-no-comma', '{\n  "context_servers": {\n    "x": { "command": "y" } // keep\n  }\n}\n'),
    z('z15g-servers-block-comment-before-comma', '{\n  "context_servers": {\n    "x": { "command": "y" } /* keep */ ,\n  }\n}\n'),
    z('z15h-close-same-line', '{\n  "context_servers": {\n    "x": { "command": "y" } },\n  "a": 1 }\n'),
    z('z15i-close-after-block-comment', '{\n  "a": 1\n/* end */ }\n'),
    z('z15j-leading-commas', '{\n    "a": 1\n  , "context_servers": {\n        "x": {}\n      , "y": {}\n    }\n  , "b": 2\n}\n'),
    z('z16-servers-null', '{\n  "context_servers": null\n}\n'),
    z('z16b-servers-array', '{\n  "context_servers": []\n}\n'),
    z('z16c-servers-string', '{\n  "context_servers": "x"\n}\n'),
    z('z17-unicode-escaped-key', '{\n  "context\\u005fservers": {\n    "x": {}\n  }\n}\n'),
    z('z17b-unicode-escaped-entry', `{\n  "context_servers": {\n    "agent\\u002dctx": ${ENTRY}\n  }\n}\n`),
    z('z19-root-array', '[]\n'),
    z('z19b-two-roots', '{}\n{}\n'),
    z('z19c-text-after-root-comment', '{\n  "a": 1\n}\n// end of settings\n'),
    z('z19d-root-trailing-comma', '{\n  "a": 1\n},\n'),
    z('z20-existing-same-old-path', `{\n  "context_servers": {\n    "agent-ctx": ${ENTRY}\n  }\n}\n`),
    z('z20b-existing-url-form', '{\n  "context_servers": {\n    "agent-ctx": { "url": "https://ctx.example/mcp", "headers": { "X": "y" } },\n    "o": {}\n  }\n}\n'),
    z('z20c-existing-with-comments-inside', '{\n  "context_servers": {\n    "agent-ctx": {\n      // my note\n      "command": "/old/agent-ctx", /* why */\n      "args": ["mcp", "--agent", "zed"],\n      "enabled": false\n    }, // after\n    "o": {}\n  }\n}\n'),
    z('z20d-existing-null', '{\n  "context_servers": {\n    "agent-ctx": null\n  }\n}\n'),
    z('z21-commented-out-entry', '// Zed settings\n{\n  "context_servers": {\n    // "agent-ctx": { "command": "old" }\n  }\n}\n'),
    z('z21b-commented-out-entry-with-others', '{\n  "ui_font_size": 16,\n  "context_servers": {\n    // "agent-ctx": { "command": "old" }\n  }\n}\n'),
    z('z21c-mark-in-other-setting', '{\n  "ui_font_size": 16,\n  "tasks": { "agent-ctx": "status" }\n}\n'),
    z('z23-open-block-comment', '{\n  "a": 1 /* open\n}\n'),
    z('z23b-open-string', '{\n  "a": "open\n}\n'),
    z('z23c-comment-star-slash-tricks', '{\n  /**/ "a": 1, /*/ still */ "b": /* // */ 2 // /* x\n}\n'),
    z('z24-latin1-byte-in-string', Buffer.concat([Buffer.from('{\n  "name": "Jos'), Buffer.from([0xe9]), Buffer.from('",\n  "a": 1\n}\n')])),
    z('z24b-latin1-byte-in-comment', Buffer.concat([Buffer.from('{\n  // caf'), Buffer.from([0xe9]), Buffer.from('\n  "a": 1\n}\n')])),
    z('z25-unicode', '{\n  "emoji": "\u{1F600} \\ud83d\\ude00",\n  "sep": "a' + LS + 'b",\n  "cjk": "日本",\n  "é": 1\n}\n'),
    z('z27-number-forms', '{\n  "a": 1.0,\n  "b": 1e5,\n  "c": -0,\n  "d": 12345678901234567890,\n  "e": 0.10\n}\n'),
    z('z28-integer-keys', '{\n  "b": 1,\n  "1": 2,\n  "0": 3,\n  "context_servers": { "9": {}, "a": {} }\n}\n'),
    z('z29-proto-keys', '{\n  "__proto__": { "x": 1 },\n  "constructor": 2,\n  "context_servers": { "__proto__": {}, "toString": {} }\n}\n'),
    z('z31-unit-from-comment', '{\n  /*\n               "deep" */\n  "a": 1\n}\n'),
    z('z32-raw-tab-in-string', '{\n  "a": "x\ty"\n}\n'),
    z('z33-single-quotes', "{\n  'a': 1\n}\n"),
    z('z34-value-then-comment-then-close', '{\n  "a": 1 // one\n  // two\n}\n'),
    z('z35-nested-last-multiline', '{\n  "a": {\n    "b": [\n      1,\n      2,\n    ],\n  }\n}\n'),
    z('z36-servers-last-with-trailing', '{\n  "a": 1,\n  "context_servers": {\n    "x": {},\n  },\n}\n'),
    z('z37-app-path-odd', '{\n  "a": 1\n}\n', { homeName: 'ho me "q" \\ #x ü' }),
    z('z38-script-form', '{\n  "a": 1\n}\n', { node: '/opt/node 22/bin/node' }),
  ];
}

export function plainRows(): Case[] {
  const FILES: Record<string, string> = {
    copilot: '.copilot/mcp-config.json',
    devin: '.config/devin/mcp_config.json',
    kiro: '.kiro/settings/mcp.json',
    junie: '.junie/mcp/mcp.json',
    cline: '.cline/data/settings/cline_mcp_settings.json',
    warp: '.warp/.mcp.json',
    droid: '.factory/mcp.json',
  };
  const c = (agent: keyof typeof FILES, id: string, data: string | Buffer, more: Partial<Case> = {}): Case => ({ id: `${agent}-${id}`, agent: agent as Case['agent'], rel: FILES[agent], data, path: ['mcpServers'], strict: true, ...more });
  const OLD = (agent: string): string => `{ "command": "/old/agent-ctx", "args": ["mcp", "--agent", "${agent}"] }`;
  return [
    c('copilot', 'real', '{\n  "mcpServers": {\n    "github": {\n      "type": "http",\n      "url": "https://api.githubcopilot.com/mcp/",\n      "headers": { "Authorization": "Bearer ${GH}" },\n      "tools": ["*"]\n    },\n    "playwright": {\n      "type": "local",\n      "command": "npx",\n      "args": ["@playwright/mcp@latest"],\n      "env": {},\n      "tools": ["*"]\n    }\n  }\n}\n'),
    c('copilot', 'empty-object', '{}'),
    c('copilot', 'empty-file', ''),
    c('copilot', 'whitespace-file', ' \n'),
    c('copilot', 'compact-empty-servers', '{"mcpServers":{}}'),
    c('copilot', 'minified', '{"mcpServers":{"a":{"type":"local","command":"x","args":[],"tools":["*"]},"b":{"type":"http","url":"https://e.example"}},"other":[1,2,{"mcpServers":{"agent-ctx":1}}]}'),
    c('copilot', 'bom', BOM + '{\n  "mcpServers": {}\n}\n'),
    c('copilot', 'comments', '{\n  // servers\n  "mcpServers": {}\n}\n'),
    c('copilot', 'trailing-comma', '{\n  "mcpServers": {},\n}\n'),
    c('copilot', 'existing-stdio-type', `{\n  "mcpServers": {\n    "agent-ctx": { "type": "stdio", "command": "/old/agent-ctx", "args": ["mcp", "--agent", "copilot"], "tools": ["remember"] }\n  }\n}\n`),
    c('devin', 'real', '{\n  "mcpServers": {\n    "linear": {\n      "command": "npx",\n      "args": ["-y", "mcp-remote", "https://mcp.linear.app/sse"],\n      "env": { "A": "b" },\n      "disabled": true\n    }\n  }\n}\n'),
    c('devin', 'crlf', '{\r\n  "mcpServers": {\r\n    "a": { "command": "x" }\r\n  }\r\n}\r\n'),
    c('devin', 'servers-null', '{\n  "mcpServers": null\n}\n'),
    c('devin', 'servers-array', '{\n  "mcpServers": []\n}\n'),
    c('devin', 'root-array', '[]\n'),
    c('devin', 'root-string', '"x"\n'),
    c('kiro', 'real-identity', '{\n    "mcpServers": {\n        "aws-docs": {\n            "command": "uvx",\n            "args": ["awslabs.aws-documentation-mcp-server@latest"],\n            "env": { "FASTMCP_LOG_LEVEL": "ERROR" },\n            "disabled": false,\n            "autoApprove": [],\n            "disabledTools": ["x"]\n        }\n    },\n    "identityProvider": {\n        "issuer": "https://idp.example",\n        "mcpServers": { "agent-ctx": "not here" }\n    }\n}\n'),
    c('kiro', 'no-servers-key', '{\n    "identityProvider": { "issuer": "https://idp.example" }\n}\n'),
    c('kiro', 'tabs', '{\n\t"mcpServers": {\n\t\t"a": {\n\t\t\t"command": "x"\n\t\t}\n\t}\n}\n'),
    c('kiro', 'dup-servers', '{\n  "mcpServers": { "a": {} },\n  "mcpServers": { "b": {} }\n}\n'),
    c('kiro', 'dup-other-keys', '{\n  "x": 1,\n  "x": 2,\n  "mcpServers": { "a": {}, "a": { "command": "second" } }\n}\n'),
    c('junie', 'real', '{\n  "mcpServers": {\n    "fs": {\n      "command": "npx",\n      "args": [\n        "-y",\n        "@modelcontextprotocol/server-filesystem",\n        "/tmp"\n      ],\n      "env": {},\n      "timeout": 30\n    }\n  }\n}'),
    c('junie', 'one-line-with-spaces', '{ "mcpServers": { "fs": { "command": "npx" } } }\n'),
    c('junie', 'numbers', '{\n  "mcpServers": { "fs": { "command": "npx", "timeout": 30.0, "big": 12345678901234567890, "exp": 1e2, "neg": -0 } }\n}\n'),
    c('junie', 'unicode', '{\n  "mcpServers": { "\\u00e9": { "command": "caf\\u00e9 \\ud83d\\ude00 \\/ \u00fc" } }\n}\n'),
    c('junie', 'integer-keys', '{\n  "mcpServers": { "2": { "command": "b" }, "1": { "command": "a" }, "z": {} }\n}\n'),
    c('cline', 'real', '{\n  "mcpServers": {\n    "github.com/modelcontextprotocol/servers/tree/main/src/github": {\n      "autoApprove": ["search_repositories"],\n      "disabled": false,\n      "timeout": 60,\n      "type": "stdio",\n      "command": "npx",\n      "args": ["-y", "@modelcontextprotocol/server-github"],\n      "env": { "GITHUB_PERSONAL_ACCESS_TOKEN": "x" }\n    }\n  }\n}'),
    c('cline', 'existing-disabled', `{\n  "mcpServers": {\n    "agent-ctx": { "command": "/old/agent-ctx", "args": ["mcp", "--agent", "cline"], "disabled": true, "autoApprove": ["recall"], "env": { "K": "v" } },\n    "o": { "command": "x" }\n  }\n}\n`),
    c('cline', 'existing-url', '{\n  "mcpServers": {\n    "agent-ctx": { "url": "https://ctx.example/mcp", "headers": { "Authorization": "Bearer abc" }, "disabled": false },\n    "o": { "command": "x" }\n  }\n}\n'),
    c('cline', 'existing-string', '{\n  "mcpServers": {\n    "agent-ctx": "nope",\n    "o": { "command": "x" }\n  }\n}\n'),
    c('cline', 'existing-command-array', '{\n  "mcpServers": {\n    "agent-ctx": { "command": ["/old/agent-ctx", "mcp"] },\n    "o": { "command": "x" }\n  }\n}\n'),
    c('warp', 'real', '{\n  "mcpServers": {\n    "sentry": { "url": "https://mcp.sentry.dev/mcp" },\n    "local": { "command": "node", "args": ["server.js"], "env": { "A": "1" }, "working_directory": "/tmp" }\n  }\n}\n'),
    c('warp', 'proto', '{\n  "__proto__": { "x": 1 },\n  "mcpServers": { "__proto__": { "command": "p" }, "hasOwnProperty": { "command": "h" } }\n}\n'),
    c('warp', 'servers-first-then-others-compact', '{"mcpServers":{"a":{"command":"x"}},\n "z":1}\n'),
    c('warp', 'odd-layout', '{"mcpServers"\n:\n{"a"\n:\n{"command"\n:\n"x"}\n}\n}\n'),
    c('warp', 'latin1', Buffer.concat([Buffer.from('{\n  "mcpServers": { "a": { "command": "/home/Ren'), Buffer.from([0xe9]), Buffer.from('/bin/x" } }\n}\n')])),
    c('droid', 'real', '{\n  "mcpServers": {\n    "linear": {\n      "type": "http",\n      "url": "https://mcp.linear.app/mcp",\n      "disabled": false\n    },\n    "pw": {\n      "type": "stdio",\n      "command": "npx",\n      "args": ["-y", "@playwright/mcp@latest"],\n      "env": {},\n      "disabled": false\n    }\n  }\n}\n'),
    c('droid', 'existing-old', `{\n  "mcpServers": {\n    "agent-ctx": ${OLD('droid')}\n  }\n}\n`),
  ];
}

export function ampRows(): Case[] {
  const A = '.config/amp/settings.json';
  const O = '.config/opencode/opencode.json';
  const a = (id: string, data: string, more: Partial<Case> = {}): Case => ({ id: `amp-${id}`, agent: 'amp', rel: A, data, path: ['amp.mcpServers'], ...more });
  const o = (id: string, data: string, more: Partial<Case> = {}): Case => ({ id: `opencode-${id}`, agent: 'opencode', rel: O, data, path: ['mcp', 'servers'], ...more });
  return [
    a('real', '{\n  "amp.permissions": [\n    { "tool": "Bash", "matches": { "cmd": "git *" }, "action": "allow" },\n  ],\n  "amp.mcpServers": {\n    "playwright": {\n      "command": "npx",\n      "args": ["-y", "@playwright/mcp@latest"],\n    },\n    "linear": { "url": "https://mcp.linear.app/sse" }, // remote\n  },\n  "amp.notifications.enabled": true,\n}\n'),
    a('no-key', '{\n  "amp.notifications.enabled": true,\n  "amp.tools.disable": ["browser_navigate"]\n}\n'),
    a('nested-form', '{\n  "amp": { "mcpServers": { "x": { "command": "y" } } }\n}\n'),
    a('empty-servers', '{\n  "amp.mcpServers": {}\n}\n'),
    a('servers-last-no-newline', '{"amp.mcpServers":{"x":{"command":"y"}}}'),
    a('two-files', '{\n  "amp.mcpServers": {}\n}\n', { extra: { '.config/amp/settings.jsonc': '{\n  // other\n}\n' } }),
    a('jsonc-file-only', '{\n  // only jsonc\n  "amp.mcpServers": {\n    "x": { "command": "y" }, // one\n  },\n}\n', { rel: '.config/amp/settings.jsonc' }),
    a('key-with-escaped-dot', '{\n  "amp\\u002emcpServers": {\n    "x": { "command": "y" }\n  }\n}\n'),
    a('existing-old', '{\n  "amp.mcpServers": {\n    "agent-ctx": { "command": "/old/agent-ctx", "args": ["mcp", "--agent", "amp"], "env": { "A": "b" } },\n    "x": { "command": "y" }\n  }\n}\n'),
    a('empty-file', ''),
    o('v2-empty-servers', '{\n  "$schema": "https://opencode.ai/config.json",\n  "mcp": {\n    "servers": {}\n  }\n}\n'),
    o('v2-servers', '{\n  "$schema": "https://opencode.ai/config.json",\n  "theme": "opencode",\n  "mcp": {\n    "servers": {\n      "context7": { "type": "remote", "url": "https://mcp.context7.com/mcp" },\n      "local": {\n        "type": "local",\n        "command": ["npx", "-y", "my-mcp"],\n        "enabled": true,\n      },\n    },\n  },\n}\n'),
    o('v2-jsonc', '{\n  // opencode\n  "mcp": { "servers": { "a": { "type": "local", "command": ["x"] } /* last */ } }\n}\n', { rel: '.config/opencode/opencode.jsonc' }),
    o('v1-servers', '{\n  "$schema": "https://opencode.ai/config.json",\n  "mcp": {\n    "context7": { "type": "remote", "url": "https://mcp.context7.com/mcp" }\n  }\n}\n'),
    o('v1-server-named-servers', '{\n  "mcp": {\n    "servers": { "type": "local", "command": ["x"] }\n  }\n}\n'),
    o('v1-server-named-servers-odd', '{\n  "mcp": {\n    "servers": { "enabled": false }\n  }\n}\n'),
    o('no-mcp', '{\n  "$schema": "https://opencode.ai/config.json",\n  "theme": "opencode"\n}\n'),
    o('v2-two-files', '{\n  "mcp": { "servers": {} }\n}\n', { extra: { '.config/opencode/opencode.jsonc': '{}\n' } }),
    o('v2-existing-old', '{\n  "mcp": {\n    "servers": {\n      "agent-ctx": { "type": "local", "command": ["/old/agent-ctx", "mcp", "--agent", "opencode"], "enabled": false }\n    }\n  }\n}\n'),
    o('v2-existing-remote', '{\n  "mcp": {\n    "servers": {\n      "agent-ctx": { "type": "remote", "url": "https://ctx.example/mcp", "headers": { "X": "y" } },\n      "b": { "type": "remote", "url": "https://b.example" }\n    }\n  }\n}\n'),
    o('v2-mcp-one-line', '{ "mcp": { "servers": { } }, "theme": "x" }\n'),
  ];
}

export function gooseRows(): Case[] {
  const G = '.config/goose/config.yaml';
  const g = (id: string, data: string | Buffer, more: Partial<Case> = {}): Case => ({ id, agent: 'goose', rel: G, data, ...more });

  const real = `GOOSE_PROVIDER: anthropic
GOOSE_MODEL: claude-sonnet-4-5
GOOSE_MODE: smart_approve
extensions:
  developer:
    bundled: true
    display_name: Developer
    enabled: true
    name: developer
    timeout: 300
    type: builtin
  github:
    args:
    - -y
    - '@modelcontextprotocol/server-github'
    bundled: null
    cmd: npx
    description: GitHub API
    enabled: true
    env_keys:
    - GITHUB_PERSONAL_ACCESS_TOKEN
    envs: {}
    name: github
    timeout: 300
    type: stdio
  memory:
    enabled: false
    type: builtin
    name: memory
GOOSE_TELEMETRY_ENABLED: false
`;
  const OURS = (cmd: string): string => `  agent-ctx:\n    type: stdio\n    name: agent-ctx\n    enabled: true\n    cmd: "${cmd}"\n    args: ["mcp", "--agent", "goose"]\n    env_keys: []\n    envs: {}\n    timeout: 300\n`;
  return [
    g('y01-real', real),
    g('y01b-real-ext-last', real.replace('GOOSE_TELEMETRY_ENABLED: false\n', '')),
    g('y01c-real-ext-last-no-newline', real.replace('GOOSE_TELEMETRY_ENABLED: false\n', '').trimEnd()),
    g('y01d-real-ext-first', real.replace('GOOSE_PROVIDER: anthropic\nGOOSE_MODEL: claude-sonnet-4-5\nGOOSE_MODE: smart_approve\n', '')),
    g('y02-no-extensions', 'GOOSE_PROVIDER: anthropic\nGOOSE_MODEL: claude-sonnet-4-5\n'),
    g('y02b-no-extensions-no-newline', 'GOOSE_PROVIDER: anthropic'),
    g('y02c-empty-file', ''),
    g('y02d-whitespace-file', '\n\n'),
    g('y02e-comment-only', '# goose config\n'),
    g('y02f-ends-with-comments', 'GOOSE_PROVIDER: anthropic\n\n# end of file\n'),
    g('y03-extensions-flow-empty', 'GOOSE_PROVIDER: anthropic\nextensions: {}\n'),
    g('y03b-extensions-null-word', 'GOOSE_PROVIDER: anthropic\nextensions: null\n'),
    g('y03c-extensions-tilde', 'GOOSE_PROVIDER: anthropic\nextensions: ~\n'),
    g('y03d-extensions-empty', 'GOOSE_PROVIDER: anthropic\nextensions:\nGOOSE_MODEL: x\n'),
    g('y03e-extensions-empty-last', 'GOOSE_PROVIDER: anthropic\nextensions:\n'),
    g('y03f-extensions-comment', 'extensions: # none yet\n\n# next\nGOOSE_MODEL: x\n'),
    g('y03g-extensions-trailing-spaces', 'extensions:   \n  a:\n    type: builtin\n'),
    g('y04-flow-kids', 'extensions:\n  developer: {type: builtin, enabled: true}\n  other: { type: stdio, cmd: "x", args: [a, b] } # c\nGOOSE_MODEL: x\n'),
    g('y04b-flow-multiline', 'extensions:\n  developer:\n    type: stdio\n    args: [\n      "a",\n      "b"\n    ]\nGOOSE_MODEL: x\n'),
    g('y05-anchors', 'defaults: &d\n  timeout: 300\n  enabled: true\nextensions:\n  a: &a\n    <<: *d\n    type: builtin\n  b: *a\nGOOSE_MODEL: x\n'),
    g('y05b-merge-at-kid-level', 'defaults: &d\n  a:\n    type: builtin\nextensions:\n  <<: *d\n  b:\n    type: builtin\n'),
    g('y05c-extensions-alias', 'defaults: &d\n  a:\n    type: builtin\nextensions: *d\n'),
    g('y06-comments-odd', '# top\nextensions: # here\n  # before first\n  a: # on kid\n    type: builtin # on field\n# at column zero inside\n  b:\n    type: builtin\n      # deep comment\n  # trailing comment of block\n\n# before next key\nGOOSE_MODEL: x # end\n'),
    g('y07-doc-start', '---\nGOOSE_PROVIDER: anthropic\nextensions:\n  a:\n    type: builtin\n'),
    g('y07b-doc-start-comment', '--- # config\nextensions:\n  a:\n    type: builtin\n'),
    g('y07c-doc-end', 'extensions:\n  a:\n    type: builtin\n...\n'),
    g('y07d-directive', '%YAML 1.2\n---\nextensions:\n  a:\n    type: builtin\n'),
    g('y07e-two-docs', 'extensions:\n  a:\n    type: builtin\n---\nother: 1\n'),
    g('y08-quoted-top-double', '"extensions":\n  a:\n    type: builtin\n'),
    g('y08b-quoted-top-single', "'extensions':\n  a:\n    type: builtin\n"),
    g('y08c-quoted-kids', 'extensions:\n  "my ext":\n    type: builtin\n  \'other one\':\n    type: builtin\n  com.foo/bar-1:\n    type: builtin\n'),
    g('y08d-space-before-colon', 'extensions :\n  a :\n    type : builtin\n'),
    g('y09-indent-four', 'extensions:\n    a:\n        type: builtin\n        args:\n            - x\nGOOSE_MODEL: x\n'),
    g('y09b-indent-two-then-three', 'extensions:\n  a:\n     type: builtin\n  b:\n   type: builtin\n'),
    g('y09c-indent-one', 'extensions:\n a:\n  type: builtin\n'),
    g('y09d-tabs', 'extensions:\n\ta:\n\t\ttype: builtin\n'),
    g('y09e-all-indented', '  GOOSE_MODEL: x\n  extensions:\n    a:\n      type: builtin\n'),
    g('y10-block-scalar-middle', 'extensions:\n  a:\n    type: stdio\n    description: |\n      first line\n      # not a comment\n      last line\n    cmd: x\nGOOSE_MODEL: x\n'),
    g('y10b-block-scalar-tail-hash', 'extensions:\n  a:\n    type: stdio\n    cmd: bash\n    args:\n    - -c\n    - |\n      echo one\n      # done\nGOOSE_MODEL: x\n'),
    g('y10c-block-scalar-tail-hash-eof', 'extensions:\n  a:\n    type: stdio\n    description: |\n      Steps\n\n      # Notes\n'),
    g('y10d-block-scalar-keep-blank', 'extensions:\n  a:\n    type: stdio\n    description: |+\n      text\n\n\nGOOSE_MODEL: x\n'),
    g('y10e-block-scalar-blank-then-text', 'extensions:\n  a:\n    type: stdio\n    description: >\n      para one\n\n      para two\nGOOSE_MODEL: x\n'),
    g('y10f-block-scalar-looks-like-keys', 'extensions:\n  a:\n    type: stdio\n    description: |\n      agent-ctx:\n        cmd: fake\n      extensions:\n    cmd: x\n'),
    g('y10g-block-scalar-quote-lines', 'extensions:\n  a:\n    type: stdio\n    description: |\n      "Always be kind\n      and brief"\n      [see docs\n    cmd: x\n'),
    g('y10h-top-block-scalar', 'prompt: |\n  extensions:\n    agent-ctx:\n      cmd: fake\nextensions:\n  a:\n    type: builtin\n'),
    g('y10i-top-block-scalar-tail-hash-no-ext', 'GOOSE_MODEL: x\nprompt: |\n  Rules\n  # one\n'),
    g('y10j-quoted-multiline-top', 'note: "a\nextensions:\nb: c"\nother: 1\n'),
    g('y11-existing-resaved', `extensions:\n  agent-ctx:\n    args:\n    - mcp\n    - --agent\n    - goose\n    bundled: null\n    cmd: /old/agent-ctx\n    description: ''\n    enabled: false\n    env_keys: []\n    envs: {}\n    name: agent-ctx\n    timeout: 300\n    type: stdio\n  b:\n    type: builtin\n`),
    g('y11b-existing-ours-old-path', `GOOSE_MODEL: x\nextensions:\n  b:\n    type: builtin\n${OURS('/old/agent-ctx')}`),
    g('y11c-existing-flow', 'extensions:\n  agent-ctx: {type: stdio, cmd: /old/agent-ctx, args: [mcp, --agent, goose]}\n'),
    g('y11d-existing-http', 'extensions:\n  agent-ctx:\n    type: streamable_http\n    uri: https://ctx.example/mcp\n    headers:\n      X: y\n  b:\n    type: builtin\n'),
    g('y11e-existing-quoted-key', `extensions:\n  "agent-ctx":\n    type: stdio\n    cmd: /old/agent-ctx\n    args: [mcp, --agent, goose]\n`),
    g('y11f-existing-duplicate', `extensions:\n${OURS('/a')}${OURS('/b')}`),
    g('y11g-existing-with-comments', `extensions:\n  agent-ctx: # mine\n    type: stdio\n    # the program\n    cmd: /old/agent-ctx # here\n    args:\n      - mcp # one\n      - --agent\n      - goose\n\n    enabled: false\n  b:\n    type: builtin\n`),
    g('y11h-existing-args-multiline-flow', `extensions:\n  agent-ctx:\n    type: stdio\n    cmd: /old/agent-ctx\n    args: [mcp,\n      --agent, goose]\n`),
    g('y12-crlf', 'GOOSE_MODEL: x\r\nextensions:\r\n  a:\r\n    type: builtin\r\nGOOSE_MODE: y\r\n'),
    g('y12b-crlf-no-ext', 'GOOSE_MODEL: x\r\nGOOSE_MODE: y\r\n'),
    g('y12c-crlf-no-ext-no-newline', 'GOOSE_MODEL: x\r\nGOOSE_MODE: y'),
    g('y12d-bom', BOM + 'GOOSE_MODEL: x\nextensions:\n  a:\n    type: builtin\n'),
    g('y12e-trailing-spaces', 'GOOSE_MODEL: x  \nextensions:  \n  a:  \n    type: builtin  \n  \n'),
    g('y13-extensions-list', 'extensions:\n- name: a\n  type: builtin\n'),
    g('y13b-extensions-list-indented', 'extensions:\n  - name: a\n    type: builtin\n'),
    g('y13c-extensions-scalar', 'extensions: none\n'),
    g('y14-ext-last-trailing-comments', 'GOOSE_MODEL: x\nextensions:\n  a:\n    type: builtin\n\n# trailing one\n  # trailing two\n\n'),
    g('y15-odd-top-keys', 'some.key: 1\n"quoted key": 2\na-b_c: 3\nurl: http://x:80/y\nplain: this is\n  continued\nextensions:\n  a:\n    type: builtin\n'),
    g('y15b-complex-key', '? complex\n: value\nextensions:\n  a:\n    type: builtin\n'),
    g('y15c-unicode-top-key', 'caf\u00e9: 1\nextensions:\n  a:\n    type: builtin\n'),
    g('y15d-top-list', '- a\n- b\n'),
    g('y15e-json-root', '{"extensions": {"a": {"type": "builtin"}}}\n'),
    g('y17-two-extensions', 'extensions:\n  a:\n    type: builtin\nextensions:\n  b:\n    type: builtin\n'),
    g('y18-scalar-kids', 'extensions:\n  a: yes\n  b: null\n  c:\n    type: builtin\n'),
    g('y20-tricky-strings', 'extensions:\n  a:\n    type: stdio\n    cmd: "a # b: c"\n    args: [\'--x=#1\', "y: z", "it\'s"]\n    description: \'it\'\'s # fine\'\n    envs: {A: "b}"}\n  b:\n    type: stdio\n    args:\n      - "--header=Authorization: Bearer x"\n      - \'{"json": true}\'\n      - plain # c\n'),
    g('y21-quoted-multiline-field', 'extensions:\n  a:\n    type: stdio\n    description: "line one\n      line two"\n'),
    g('y22-plain-multiline-field', 'extensions:\n  a:\n    type: stdio\n    description: line one\n      line two\n    cmd: x\n'),
    g('y26-similar-names', 'extensions:\n  agent-ctx-old:\n    type: builtin\n  agent-ctx.bak:\n    type: builtin\n  my-agent-ctx:\n    type: builtin\n'),
    g('y27-name-elsewhere', 'agent-ctx: 1\nother:\n  agent-ctx:\n    cmd: x\nextensions:\n  a:\n    agent-ctx:\n      cmd: y\n'),
    g('y28-latin1', Buffer.concat([Buffer.from('# caf'), Buffer.from([0xe9]), Buffer.from('\nGOOSE_MODEL: x\n')])),
    g('y29-app-path-odd', 'GOOSE_MODEL: x\n', { homeName: 'ho me "q" \\ #x \u00fc \'s' }),
    g('y30-script-form', 'GOOSE_MODEL: x\n', { node: '/opt/node 22/bin/node' }),
  ];
}

export function vibeRows(): Case[] {
  const V = '.vibe/config.toml';
  const v = (id: string, data: string | Buffer, more: Partial<Case> = {}): Case => ({ id, agent: 'vibe', rel: V, data, ...more });
  const Q3 = '"""';
  const A3 = "'''";

  const base = `active_model = "devstral-2"
vim_keybindings = false
api_timeout = 720.0
tool_paths = []
enabled_tools = []

[[providers]]
name = "mistral"
api_base = "https://api.mistral.ai/v1"
api_key_env_var = "MISTRAL_API_KEY"

[[models]]
name = "mistral-vibe-cli-latest"
provider = "mistral"
alias = "devstral-2"
temperature = 0.2

[project_context]
max_chars = 40000

[tools.bash]
permission = "ask"
allowlist = ["git status", "ls"]
`;
  const other = `[[mcp_servers]]
name = "fetch"
transport = "stdio"
command = "uvx"
args = ["mcp-server-fetch"]
`;
  const ours = (command: string): string => `[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "${command}"\nargs = ["mcp", "--agent", "vibe"]\n`;
  return [
    v('t01-real-no-servers', base),
    v('t01b-real-no-final-newline', base.trimEnd()),
    v('t01c-real-trailing-blank-lines', `${base}\n\n`),
    v('t02-servers-in-middle', base.replace('[project_context]', `${other}\n[mcp_servers.env]\nA = "b"\n\n[[mcp_servers]]\nname = "remote"\ntransport = "http"\nurl = "https://e.example/mcp"\n\n[mcp_servers.headers]\nX = "y"\n\n[project_context]`)),
    v('t02b-servers-last-with-subtable', `${base}\n${other}\n[mcp_servers.env]\nA = "b"\n`),
    v('t03-root-inline-empty', base.replace('tool_paths = []', 'tool_paths = []\nmcp_servers = []')),
    v('t03b-root-inline-multiline', base.replace('tool_paths = []', 'tool_paths = []\nmcp_servers = [\n]')),
    v('t03c-root-inline-tables', base.replace('tool_paths = []', 'mcp_servers = [{ name = "fetch", transport = "stdio", command = "uvx", args = ["mcp-server-fetch"] }]')),
    v('t03d-root-inline-quoted-key', '"mcp_servers" = []\n'),
    v('t03e-root-inline-no-space', 'mcp_servers=[]\n'),
    v('t04-dotted-root', 'mcp_servers.x = 1\n'),
    v('t04b-same-name-under-table', '[a]\nmcp_servers = []\n\n[b]\nc = 1\n'),
    v('t04c-array-under-parent', '[[a.mcp_servers]]\nname = "agent-ctx"\n\n[b]\nc = 1\n'),
    v('t05-multiline-basic-holds-header', `prompt = ${Q3}\n[[mcp_servers]]\nname = "agent-ctx"\ncommand = "x"\n${Q3}\n\n[b]\nc = 1\n`),
    v('t05b-multiline-literal-holds-header', `prompt = ${A3}\n[[mcp_servers]]\nname = 'agent-ctx'\n[mcp_servers]\nmcp_servers = []\n${A3}\nc = 1\n`),
    v('t05c-multiline-quote-tricks', `a = ${Q3}one "" two \\${Q3} three${Q3}\nb = ${Q3}"quoted"${Q3}"\nc = ${A3}it's${A3}\nd = ${Q3}\\\n  [[mcp_servers]]\n  # not a comment "\n${Q3}\ne = '${Q3}'\nf = "${A3}"\ng = "a # b" # c "d\nh = 'C:\\path\\'\n\n[t]\nx = 1\n`),
    v('t05d-multiline-in-table-last', `[t]\nx = ${Q3}\n[[mcp_servers]]\n${Q3}\n`),
    v('t06-ours-middle-then-others', `${base}\n${ours('/old/agent-ctx')}\n[mcp_servers.env]\nMINE = "1"\n\n${other}\n[mcp_servers.env]\nTHEIRS = "2"\n\n[last]\nz = 1\n`),
    v('t06b-ours-first-line', `${ours('/old/agent-ctx')}\n[last]\nz = 1\n`),
    v('t06c-ours-only', ours('/old/agent-ctx')),
    v('t07-plain-table', '[mcp_servers]\nx = 1\n'),
    v('t07b-stray-subtable', '[mcp_servers.fetch]\ncommand = "uvx"\n'),
    v('t08-ours-no-command-http', `${base}\n[[mcp_servers]]\nname = "agent-ctx"\ntransport = "http"\nurl = "https://ctx.example/mcp"\n\n[mcp_servers.headers]\nAuthorization = "Bearer abc"\n\n[last]\nz = 1\n`),
    v('t08b-ours-single-quoted', `[[mcp_servers]]\nname = 'agent-ctx'\ntransport = 'stdio'\ncommand = '/old/agent-ctx'\nargs = ['mcp', '--agent', 'vibe']\nenv = { A = "b" }\nstartup_timeout_sec = 10\n`),
    v('t08c-ours-name-with-quoted-comment', `[[mcp_servers]]\nname = "agent-ctx" # the "memory" one\ntransport = "stdio"\ncommand = "/old/agent-ctx"\nargs = ["mcp", "--agent", "vibe"]\n`),
    v('t08d-ours-multiline-args', `[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "/old/agent-ctx"\nargs = [\n  "mcp",\n  "--agent",\n  "vibe",\n]\n`),
    v('t08e-ours-with-comments', `# servers\n[[mcp_servers]] # ours\n# name next\nname = "agent-ctx" # n\n\ntransport = "stdio"\ncommand = "/old/agent-ctx" # c\nargs = ["mcp", "--agent", "vibe"]\nprompt = "keep me"\n# tail comment\n\n[last]\nz = 1\n`),
    v('t08f-ours-quoted-name-key', `[[mcp_servers]]\n"name" = "agent-ctx"\ncommand = "/old/agent-ctx"\nargs = ["mcp", "--agent", "vibe"]\n`),
    v('t08g-ours-dotted-env', `[[mcp_servers]]\nname = "agent-ctx"\ncommand = "/old/agent-ctx"\nargs = ["mcp", "--agent", "vibe"]\nenv.A = "b"\n`),
    v('t09-two-ours', `${ours('/a')}\n${ours('/b')}`),
    v('t10-crlf', base.replace(/\n/g, '\r\n')),
    v('t10b-crlf-no-final-newline', base.trimEnd().replace(/\n/g, '\r\n')),
    v('t10c-bom', BOM + base),
    v('t10d-empty-file', ''),
    v('t10e-whitespace-file', '\n\n'),
    v('t10f-comment-only', '# vibe config\n'),
    v('t10g-ends-with-comments', `${base}\n# end of file\n# really\n`),
    v('t11-phantom-header-hides-root-list', 'matrix = [\n  [1, 2],\n  [3]\n]\nmcp_servers = []\n\n[t]\nx = 1\n'),
    v('t11b-phantom-header-string', 'groups = [\n  ["a", "b"],\n  ["c"]\n]\nmcp_servers = []\n'),
    v('t11c-phantom-header-no-list', 'groups = [\n  ["a", "b"],\n  ["c"]\n]\nx = 1\n'),
    v('t11d-phantom-named-like-list', 'groups = [\n  ["mcp_servers"]\n]\nx = 1\n'),
    v('t12-header-forms', `[[ mcp_servers ]] # one\nname = "a"\ncommand = "x"\n\n[["mcp_servers"]]\nname = "b"\ncommand = "y"\n\n  [['mcp_servers']]\n  name = "c"\n  command = "z"\n\n[ "mcp_servers" . env ]\nA = "b"\n`),
    v('t16-similar-names', '[mcp_servers_extra]\nx = 1\n\n[[mcp_serversx]]\nname = "agent-ctx"\n\n[other.mcp_servers]\ny = 2\n'),
    v('t17-ends-with-multiline-array', '[tools.bash]\nallowlist = [\n  "git status",\n  "ls",\n]'),
    v('t19-unicode-hash', 'name = "caf\u00e9 # not comment"\n"quoted key" = \'# also not\'\n\u00fc = 1\n\n[t."a.b"]\nx = 1\n'),
    v('t20-inline-table-with-brackets', 'point = { x = [1, 2], y = "[[mcp_servers]]" }\ntext = "[mcp_servers]"\n'),
    v('t22-latin1', Buffer.concat([Buffer.from('# caf'), Buffer.from([0xe9]), Buffer.from('\nx = 1\n')])),
    v('t23-app-path-odd', base, { homeName: 'ho me "q" \\ #x \u00fc \'s' }),
    v('t24-script-form', base, { node: '/opt/node 22/bin/node' }),
    v('t25-invalid-toml-open-string', `x = 1\nprompt = ${Q3}\nnever closed\n`),
    v('t26-invalid-toml-junk', 'this is not toml\n'),
  ];
}

export function hookRows(): Case[] {
  const D = '.config/devin/config.json';
  const F = '.factory/hooks.json';
  const MCP = '{\n  "mcpServers": {}\n}\n';
  const d = (id: string, data: string): Case => ({ id: `devin-${id}`, agent: 'devin', rel: D, data, extra: { '.config/devin/mcp_config.json': MCP } });
  const f = (id: string, data: string, extra: Record<string, string> = {}): Case => ({ id: `droid-${id}`, agent: 'droid', rel: F, data, extra: { '.factory/mcp.json': MCP, ...extra } });
  return [
    d('pretty-inline-arrays', '{\n  "model": "swe-1",\n  "permissions": { "allow": ["Read(**)", "Exec(git)"], "deny": [] },\n  "theme": "dark"\n}\n'),
    d('canonical-two-space', '{\n  "model": "swe-1",\n  "permissions": {\n    "allow": [\n      "Read(**)"\n    ]\n  }\n}\n'),
    d('numbers-escapes', '{\n  "ratio": 1.0,\n  "limit": 1e3,\n  "name": "caf\\u00e9 \\/ x",\n  "zero": -0\n}\n'),
    d('four-space', '{\n    "model": "swe-1",\n    "list": [\n        1,\n        2\n    ]\n}\n'),
    d('tabs', '{\n\t"model": "swe-1"\n}\n'),
    d('crlf', '{\r\n  "model": "swe-1"\r\n}\r\n'),
    d('no-final-newline', '{\n  "model": "swe-1"\n}'),
    d('minified', '{"model":"swe-1","permissions":{"allow":["Read(**)"]}}'),
    d('comments', '{\n  // my model\n  "model": "swe-1"\n}\n'),
    d('trailing-comma', '{\n  "model": "swe-1",\n}\n'),
    d('duplicate-keys', '{\n  "model": "a",\n  "model": "b"\n}\n'),
    d('big-integer', '{\n  "id": 12345678901234567890\n}\n'),
    d('integer-keys', '{\n  "ports": {\n    "8080": "web",\n    "22": "ssh"\n  }\n}\n'),
    d('empty-file', ''),
    d('empty-object', '{}\n'),
    d('user-hooks', '{\n  "model": "swe-1",\n  "hooks": {\n    "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "echo mine" }] }],\n    "SessionStart": [{ "hooks": [{ "type": "command", "command": "echo start" }] }]\n  }\n}\n'),
    d('hooks-not-object', '{\n  "hooks": []\n}\n'),
    d('event-not-list', '{\n  "hooks": {\n    "Stop": { "command": "x" }\n  }\n}\n'),
    d('blank-lines-and-spacing', '{\n  "model": "swe-1",\n\n  "editor"   :   "vim",\n  "empty": {  },\n  "list": [ ]\n}\n'),
    f('user-hooks-inline', '{\n  "PreToolUse": [{ "matcher": "Execute", "hooks": [{ "type": "command", "command": "~/.factory/check.sh", "timeout": 5 }] }],\n  "Stop": [{ "hooks": [{ "type": "command", "command": "say done" }] }]\n}\n'),
    f('empty-object', '{}\n'),
    f('comments', '{\n  // mine\n  "Stop": []\n}\n'),
    f('settings-has-stop', '{\n  "PreToolUse": []\n}\n', { '.factory/settings.json': '{\n  "hooks": { "Stop": [{ "hooks": [{ "type": "command", "command": "x" }] }] }\n}\n' }),
    f('settings-with-comments', '{\n  "PreToolUse": []\n}\n', { '.factory/settings.json': '{\n  // note\n  "hooks": { "Stop": [] }\n}\n' }),
  ];
}

export function offRows(): Case[] {
  const E = '{ "command": "/x/agent-ctx", "args": ["mcp", "--agent", "zed"], "env": {} }';
  const z = (id: string, data: string): Case => ({ id, agent: 'zed', rel: '.config/zed/settings.json', data, path: ['context_servers'] });
  const g = (id: string, data: string): Case => ({ id, agent: 'goose', rel: '.config/goose/config.yaml', data });
  const v = (id: string, data: string): Case => ({ id, agent: 'vibe', rel: '.vibe/config.toml', data });
  const B = (cmd = '/x/agent-ctx'): string => `  agent-ctx:\n    type: stdio\n    name: agent-ctx\n    enabled: true\n    cmd: "${cmd}"\n    args: ["mcp", "--agent", "goose"]\n    env_keys: []\n    envs: {}\n    timeout: 300\n`;
  const T = `[[mcp_servers]]\nname = "agent-ctx"\ntransport = "stdio"\ncommand = "/x/agent-ctx"\nargs = ["mcp", "--agent", "vibe"]\n`;

  return [
    z('u01-comment-then-leading-comma', `{\n  "a": 1,\n  "context_servers": {\n    "agent-ctx": ${E} // mine\n    , "b": {}\n  }\n}\n`),
    z('u02-block-comment-before-comma', `{\n  "context_servers": { "agent-ctx": ${E} /* keep me */, "b": {} }\n}\n`),
    z('u03-one-line-first', `{"context_servers":{"agent-ctx":${E},"b":{}}}\n`),
    z('u03b-one-line-middle', `{"context_servers":{"a":{},"agent-ctx":${E},"b":{}}}\n`),
    z('u03c-one-line-last', `{"context_servers":{"a":{},"agent-ctx":${E}}}\n`),
    z('u03d-one-line-last-spaces', `{ "context_servers": { "a": {} , "agent-ctx": ${E} } }\n`),
    z('u04-line-comment-after-comma', `{\n  "context_servers": {\n    "agent-ctx": ${E}, // mine\n    "b": {}\n  }\n}\n`),
    z('u05-block-comment-before-key', `{\n  "context_servers": {\n    /* x */ "agent-ctx": ${E},\n    "b": {}\n  }\n}\n`),
    z('u06-last-trailing-comma-comment', `{\n  "context_servers": {\n    "b": {},\n    "agent-ctx": ${E}, // last\n  }\n}\n`),
    z('u07-prev-comment-after-comma', `{\n  "context_servers": {\n    "b": {}, // one\n    "agent-ctx": ${E}\n  }\n}\n`),
    z('u08-prev-comment-with-comma-inside', `{\n  "context_servers": {\n    "b": {} /* , */ ,\n    "agent-ctx": ${E}\n  }\n}\n`),
    z('u09-only-child-comments-inside', `{\n  "a": 1,\n  "context_servers": {\n    // servers I use\n    "agent-ctx": ${E}\n    // more later\n  }\n}\n`),
    z('u09b-only-child-root-comments', `// Zed settings\n{\n  // servers\n  "context_servers": {\n    "agent-ctx": ${E}\n  }\n}\n`),
    z('u10-crlf', `{\r\n  "context_servers": {\r\n    "b": {},\r\n    "agent-ctx": ${E}\r\n  }\r\n}\r\n`),
    z('u11-next-on-close-line', `{\n  "context_servers": {\n    "agent-ctx": {\n      "command": "/x/agent-ctx"\n    }, "b": {\n      "command": "y"\n    }\n  }\n}\n`),
    z('u12-between-comment-lines', `{\n  "context_servers": {\n    "a": {},\n    // about agent-ctx\n    "agent-ctx": ${E},\n    // about b\n    "b": {}\n  }\n}\n`),
    z('u13-entry-then-close-same-line', `{\n  "context_servers": {\n    "a": {},\n    "agent-ctx": ${E} }\n}\n`),
    z('u14-comment-between-key-and-value', `{\n  "context_servers": {\n    "a": {},\n    "agent-ctx": /* v */ ${E} // t\n  }\n}\n`),
    z('u15-comment-after-value-no-comma-next-line-close', `{\n  "context_servers": {\n    "a": {}\n    , "agent-ctx": ${E} // mine\n  }\n}\n`),
    g('u20-yaml-middle-with-user-comments', `extensions:\n  a:\n    type: builtin\n  # ours\n${B()}    # note inside ours\n  # theirs\n  b:\n    type: builtin\nGOOSE_MODEL: x\n`),
    g('u21-yaml-ours-user-block-scalar', `extensions:\n${B()}    description: |\n      Memory\n      # tail\n  b:\n    type: builtin\n`),
    g('u22-yaml-resaved', `extensions:\n  agent-ctx:\n    args:\n    - mcp\n    - --agent\n    - goose\n    bundled: null\n    cmd: /x/agent-ctx\n    enabled: true\n    env_keys: []\n    envs: {}\n    name: agent-ctx\n    timeout: 300\n    type: stdio\n  b:\n    type: builtin\n`),
    g('u23-yaml-only-ours-with-comments', `GOOSE_MODEL: x\nextensions: # my extensions\n  # none but this\n${B()}\n# end\n`),
    g('u24-yaml-ours-then-block-scalar-neighbour', `extensions:\n  a:\n    type: stdio\n    description: |\n      text\n\n${B()}`),
    g('u25-yaml-flow-ours', 'extensions:\n  agent-ctx: {type: stdio, cmd: /x/agent-ctx, args: [mcp, --agent, goose]}\n  b:\n    type: builtin\n'),
    g('u26-yaml-ours-http', 'extensions:\n  agent-ctx:\n    type: streamable_http\n    uri: https://ctx.example/mcp\n  b:\n    type: builtin\n'),
    v('u30-toml-middle-comments', `x = 1\n\n# about ours\n${T}# inside ours\n\n# about theirs\n[[mcp_servers]]\nname = "b"\ncommand = "y"\n`),
    v('u31-toml-ours-with-subtables', `${T}\n[mcp_servers.env]\nA = "b"\n\n[[mcp_servers.tools]]\nn = 1\n\n[other]\nz = 1\n\n[mcp_servers.late]\nq = 1\n`),
    v('u32-toml-crlf', `x = 1\r\n\r\n${T.replace(/\n/g, '\r\n')}\r\n[other]\r\nz = 1\r\n`),
    v('u33-toml-ours-multiline-args', `x = 1\n\n[[mcp_servers]]\nname = "agent-ctx"\ncommand = "/x/agent-ctx"\nargs = [\n  "mcp",\n  ["nested"]\n]\nenabled = true\n\n[other]\nz = 1\n`),
    v('u34-toml-root-inline-ours', 'mcp_servers = [{ name = "agent-ctx", command = "/x/agent-ctx", args = ["mcp"] }]\n'),
    v('u35-toml-two-ours', `${T}\n${T}`),
  ];
}
