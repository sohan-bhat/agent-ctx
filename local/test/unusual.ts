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
