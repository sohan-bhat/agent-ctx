import type { Agent, CardBody, HandoffBody, Item, Kind, Origin, Project, Read, RuleBody } from '@/lib/api';

const MIN = 60_000;
const start = new Date(2026, 9, 14, 8, 0, 0, 0).getTime();

export const DEMO_START = start;
export const DEMO_END = start + 10 * 60 * MIN;

const SITE = 'github.com/example/my-website';
const APP = 'github.com/example/my-app';

export const DEMO_PROJECTS: Project[] = [
  { key: SITE, name: 'my-website', items: 0 },
  { key: APP, name: 'my-app', items: 0 },
];

export const DEMO_AGENTS: Agent[] = ['Claude Code', 'Codex', 'Grok Build'].map((label, i) => ({ id: `demo-${i}`, label, first: start, last: DEMO_END }));

type Row = [minute: number, agent: string, project: string, kind: Kind, body: Item['body'], extra?: Partial<Item>];

const card = (goal: string, paths: string[], decision?: [string, string], more: Partial<CardBody> = {}): CardBody => ({
  goal,
  changed: paths.map((path) => ({ path })),
  ...(decision ? { decisions: [{ what: decision[0], why: decision[1] }] } : {}),
  ...more,
});

const handoff: HandoffBody = {
  goal: 'Finish the refund flow',
  done: 'Full refunds are done and tested',
  next: 'Partial refunds for cancels within 48 hours',
  blockers: ['the late cancel policy is not written'],
  files: ['src/checkout/refund.ts', 'test/refund.test.ts'],
  check: 'npm test -- refund',
};

const rule: RuleBody = { text: 'Never commit straight to main, open a branch first', words: 'never commit straight to main, open a branch first', scope: 'all', status: 'active', proof: 'elicit' };
const pending: RuleBody = { text: 'Skip the slow tests on every run', words: 'skip the slow tests on every run', scope: 'project', status: 'pending' };

const ROWS: Row[] = [
  [10, 'Claude Code', SITE, 'card', card('Fix the total in the cart', ['src/cart/total.ts', 'src/api/cart.ts'], ['add the prices in cents', 'the total was off by a cent with decimal prices'], { commands: ['npm test'] })],
  [30, 'Codex', APP, 'card', card('Load the photo list faster', ['src/photos/list.ts', 'src/photos/cache.ts'], ['load twenty photos per page', 'the app froze with every photo loaded at once'])],
  [55, 'Claude Code', SITE, 'card', card('Stop double orders from two quick clicks', ['src/checkout/order.ts'], ['lock the cart row in the transaction', 'the check was passed by two requests at once'], { dead_ends: ['app retries were not stopped by a debounce on the button'] })],
  [60, 'Grok Build', APP, 'card', card('Add a progress bar to uploads', ['src/upload/Bar.tsx'])],
  [75, 'Codex', APP, 'card', card('Keep small previews of photos on the phone', ['src/photos/previews.ts'], ['keep at most 500 previews', 'the same previews were downloaded on every start'], { commands: ['npm test'] })],
  [100, 'Claude Code', SITE, 'card', card('Move the prices into the database', ['db/migrations/0014_prices.sql', 'src/pricing/table.ts'], ['one price row per product and size', 'the JSON copies drifted'], { open: ['the JSON file is still read by the seed script'] })],
  [125, 'Codex', APP, 'card', card('Fix the crash when the app starts offline', ['src/start/session.ts'], ['show the saved data first then sync', 'the start screen was stuck with no network'])],
  [140, 'Claude Code', SITE, 'rule', rule],
  [150, 'Grok Build', APP, 'card', card('Move the settings screen to the new form library', ['src/settings/Screen.tsx', 'package.json'], undefined, { open: ['the date field has no label yet'] })],
  [165, 'Claude Code', SITE, 'card', card('Write the refund flow for cancelled orders', ['src/checkout/refund.ts', 'src/api/refunds.ts', 'test/refund.test.ts'], ['refund to the original card only', 'store credit has no policy page yet'], { commands: ['npm test -- refund'] })],
  [180, 'Codex', APP, 'card', card('Add dark mode', ['src/theme/colors.ts', 'src/settings/Screen.tsx'], undefined, { commands: ['npm run dev'] })],
  [210, 'Claude Code', SITE, 'card', card('Add a login page', ['src/pages/Login.tsx', 'src/api/session.ts'])],
  [230, 'Codex', APP, 'card', card('Save drafts while offline', ['src/drafts/store.ts', 'src/drafts/sync.ts'], ['keep the old draft format readable for one release', 'old drafts are still on many phones'])],
  [255, 'Grok Build', APP, 'card', card('Show the photo count on the upload screen', ['src/upload/Screen.tsx'])],
  [260, 'Claude Code', SITE, 'card', card('Add a waitlist for sold out products', ['src/waitlist/queue.ts', 'src/api/waitlist.ts'], ['offer a returned product to one person at a time', 'there was a rush when everyone got the offer'])],
  [270, 'Codex', APP, 'dropped', { label: 'file src/upload/Screen.tsx', text: 'Read src/upload/Screen.tsx before the compaction', size: 21400 }],
  [270, 'Codex', APP, 'dropped', { label: 'file src/drafts/sync.ts', text: 'Read src/drafts/sync.ts before the compaction', size: 9800 }],
  [270, 'Codex', APP, 'dropped', { label: 'file src/theme/colors.ts', text: 'Read src/theme/colors.ts before the compaction', size: 6100 }],
  [270, 'Codex', APP, 'dropped', { label: 'command npm test', text: 'Output of npm test before the compaction', size: 14200 }],
  [305, 'Claude Code', SITE, 'handoff', handoff],
  [312, 'Codex', SITE, 'card', card('Partial refunds for late cancels', ['src/checkout/refund.ts', 'test/refund.test.ts'], ['refund half inside 48 hours', 'the policy gap was named in the handoff'], { commands: ['npm test -- refund'] })],
  [330, 'Grok Build', APP, 'card', card('Cut memory use on large uploads', ['src/upload/send.ts', 'src/upload/queue.ts'], ['send one photo at a time', 'memory was at 2 GB with every photo held'])],
  [360, 'Codex', SITE, 'card', card('Page the admin order list', ['src/admin/Orders.tsx', 'src/api/admin.ts'], ['cursor pages on created time', 'rows were skipped with offset pages'])],
  [400, 'Grok Build', APP, 'card', card('Fix the text overlap on small screens', ['src/settings/Screen.tsx'])],
  [430, 'Codex', SITE, 'card', card('Clean up the checkout form errors', ['src/checkout/Form.tsx'], ['errors under each field', 'the top banner was missed on phones'])],
  [470, 'Grok Build', APP, 'rule', pending],
  [490, 'Codex', SITE, 'card', card('Speed up the product page', ['src/pages/Product.tsx'], ['load each photo when the photo scrolls into view', 'forty full size photos were slow to load'])],
  [520, 'Grok Build', APP, 'card', card('Write the setup guide', ['docs/setup.md'])],
  [560, 'Codex', SITE, 'card', card('Add a price filter to search', ['src/search/range.ts', 'src/search/Form.tsx'], undefined, { commands: ['npm test -- search'] })],
  [585, 'Grok Build', APP, 'card', card('Update the form library', ['package.json'])],
];

const via = (agent: string): Origin['via'] => (agent === 'Grok Build' ? 'tool' : 'hook');

export const DEMO_ITEMS: Item[] = ROWS.map(([m, agent, project, kind, body, extra], i) => {
  const at = start + m * MIN;
  return {
    id: `d${i}`,
    project,
    kind,
    body,
    origin: { agent, session: `${agent}-${project}-${m < 300 ? 'am' : 'pm'}`, via: via(agent), source: kind === 'rule' && agent !== 'Grok Build' ? 'person' : 'agent', at },
    flags: [],
    held: false,
    pinned: false,
    folded: false,
    created: at,
    ...extra,
  };
});

const USES: [note: number, agent: string, minute: number][] = [
  [1, 'Grok Build', 52],
  [3, 'Codex', 172],
  [10, 'Grok Build', 247],
  [19, 'Codex', 312],
  [0, 'Codex', 552],
];

export const DEMO_READS: Read[] = USES.map(([note, agent, m]) => ({ item: DEMO_ITEMS[note].id, agent, at: start + m * MIN }));
