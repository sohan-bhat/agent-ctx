export const REPO = 'sohan-bhat/agent-ctx';

export type Step =
  | { type: 'open'; label: string; copy: boolean; href: (address: string) => string }
  | { type: 'copy'; label: string; text: (address: string) => string }
  | { type: 'steps'; items: string[] };

export interface Product {
  id: string;
  label: string;
  path: Step[];
}

export const PRODUCTS: Product[] = [
  {
    id: 'claude',
    label: 'Claude',
    path: [
      { type: 'open', label: 'Copy address and open Claude', copy: true, href: (a) => `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=agent-ctx&connectorUrl=${encodeURIComponent(a)}` },
      { type: 'steps', items: ['Press Add in Claude, then sign in', 'In a chat press the plus button, then Connectors, then turn agent-ctx on'] },
    ],
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    path: [
      { type: 'copy', label: 'Type this command in a Claude Code session', text: () => `/plugin install agent-ctx --marketplace ${REPO}` },
      { type: 'copy', label: 'Then type this command, choose agent-ctx and sign in', text: () => '/mcp' },
    ],
  },
  {
    id: 'cursor',
    label: 'Grok Build',
    path: [{ type: 'open', label: 'Add to Grok Build', copy: false, href: (a) => `cursor://anysphere.cursor-deeplink/mcp/install?name=agent-ctx&config=${encodeURIComponent(btoa(JSON.stringify({ url: a })))}` }],
  },
  {
    id: 'vscode',
    label: 'VS Code',
    path: [{ type: 'open', label: 'Add to VS Code', copy: false, href: (a) => `vscode:mcp/install?${encodeURIComponent(JSON.stringify({ name: 'agent-ctx', type: 'http', url: a }))}` }],
  },
  {
    id: 'codex',
    label: 'Codex',
    path: [
      { type: 'copy', label: 'Paste this line into Codex', text: (a) => `Run the command codex mcp add agent-ctx --url ${a}` },
      { type: 'copy', label: 'Then paste this line and sign in', text: () => 'Run the command codex mcp login agent-ctx' },
    ],
  },
  {
    id: 'grok',
    label: 'Grok',
    path: [
      { type: 'open', label: 'Copy address and open Grok', copy: true, href: () => 'https://grok.com/connectors' },
      { type: 'steps', items: ['Press New Connector', 'Choose Custom', 'Paste the address'] },
    ],
  },
  { id: 'amp', label: 'Amp', path: [{ type: 'copy', label: 'Paste this line into Amp', text: (a) => `Run the command amp mcp remote --personal add agent-ctx ${a}` }] },
  { id: 'gemini', label: 'Gemini CLI', path: [{ type: 'copy', label: 'Paste this line into Gemini CLI', text: (a) => `Run the command gemini mcp add --transport http agent-ctx ${a}` }] },
  {
    id: 'antigravity',
    label: 'Antigravity',
    path: [{ type: 'copy', label: 'Add this block to ~/.gemini/config/mcp_config.json', text: (a) => JSON.stringify({ mcpServers: { 'agent-ctx': { serverUrl: a } } }, null, 2) }],
  },
];

export function address(origin = location.origin): string {
  return `${origin}/mcp`;
}
