import type { CardBody, Item, Project, Read, RuleBody } from '@/lib/api';
import type { Tale } from '@/views/scene/layout';

const T0 = new Date(2026, 9, 14, 9, 0, 0, 0).getTime();
const FAST = 0.72;
const ms = (n: number) => Math.round(n * FAST);
const MOMENT = ms(9500);
const KEY = 'memory';

export const STORY_START = T0;
export const STORY_END = T0 + 4 * MOMENT;
export const STORY_BACK = ms(2400);
export const STORY_MOMENT = MOMENT;
export const STORY_AGENTS = ['Claude Code', 'Codex', 'Grok Build'];
export const STORY_PROJECTS: Project[] = [{ key: KEY, name: 'Shared memory', items: 0 }];

export const MOMENTS = ['save', 'carry on', 'find', 'rule'] as const;
export type Moment = (typeof MOMENTS)[number] | 'back' | 'still';

export const LINES: Record<Moment, string> = {
  save: 'Claude Code saves a note to the memory.',
  'carry on': 'Grok Build gets the notes from Claude Code.',
  find: 'Codex searches the memory for matching notes.',
  rule: 'A rule you accept once applies to every agent.',
  back: '',
  still: '',
};

export type Act = 'save' | 'read' | 'rule';

export const ACTS: Record<Moment, [words: string, act: Act][]> = {
  save: [['saves a note', 'save']],
  'carry on': [['gets the notes', 'read']],
  find: [['searches the memory', 'read']],
  rule: [['rule', 'rule']],
  back: [],
  still: [],
};

export const STORY_LABEL = 'Demo of one shared memory in four moments, Claude Code saves a note to the memory, Grok Build gets the notes from Claude Code, Codex searches the memory for matching notes, and a rule you accept once applies to every agent';

export const momentAt = (at: number): Moment => MOMENTS[Math.floor(at / MOMENT)] ?? 'back';

const card = (goal: string, paths: string[]): CardBody => ({ goal, changed: paths.map((path) => ({ path })) });
const rule: RuleBody = { text: 'Never commit straight to main, open a branch first', words: 'never commit straight to main, open a branch first', scope: 'all', status: 'active', proof: 'elicit' };

const NOTES: [at: number, agent: string, body: CardBody][] = [
  [-420, 'Claude Code', card('Add search by price range', ['src/search/range.ts', 'src/api/products.ts'])],
  [-380, 'Codex', card('Page the admin order list', ['src/admin/Orders.tsx', 'src/api/admin.ts'])],
  [-340, 'Claude Code', card('Stop double orders from two quick clicks', ['src/checkout/order.ts'])],
  [-300, 'Grok Build', card('Fix the total in the cart', ['src/cart/total.ts'])],
  [-260, 'Codex', card('Add the size filter to search', ['src/search/range.ts', 'src/search/Form.tsx'])],
  [-220, 'Claude Code', card('Move the prices into the database', ['db/migrations/0014_prices.sql', 'src/pricing/table.ts'])],
  [-180, 'Grok Build', card('Speed up the product page', ['src/pages/Product.tsx'])],
  [-140, 'Codex', card('Send a receipt after each order', ['src/mail/receipt.ts', 'templates/receipt.mjml'])],
  [-100, 'Claude Code', card('Add a waitlist for sold out products', ['src/waitlist/queue.ts', 'src/api/waitlist.ts'])],
  [7.4 * FAST, 'Claude Code', card('Add a login page', ['src/pages/Login.tsx', 'src/api/session.ts', 'test/login.test.ts'])],
];

const item = (id: string, kind: Item['kind'], body: Item['body'], agent: string, seconds: number, source: Item['origin']['source']): Item => {
  const at = T0 + seconds * 1000;
  return { id, project: KEY, kind, body, origin: { agent, session: `${agent}-story`, via: 'hook', source, at }, flags: [], held: false, pinned: false, folded: false, created: at };
};

const RULE_AT = 3 * MOMENT + ms(500);

export const STORY_ITEMS: Item[] = [...NOTES.map(([at, agent, body], n) => item(`s${n}`, 'card', body, agent, at, 'agent')), item('s-rule', 'rule', rule, 'Claude Code', RULE_AT / 1000, 'person')];

const read = (note: number, agent: string, ms: number): Read => ({ item: `s${note}`, agent, at: T0 + ms });

const FOUND = 2 * MOMENT + ms(300 + 2400 + 300);

export const STORY_READS: Read[] = [read(9, 'Grok Build', MOMENT + ms(300)), read(5, 'Grok Build', MOMENT + ms(950)), read(2, 'Grok Build', MOMENT + ms(1600)), read(0, 'Codex', FOUND)];

export const STORY_TALE: Tale = {
  finds: [{ at: T0 + 2 * MOMENT + ms(300), agent: 'Codex', hits: ['s4', 's0', 's1'], best: 's0' }],
  accepted: T0 + 3 * MOMENT + ms(4500),
  since: T0,
  pace: { land: ms(1400), window: ms(6000), rise: ms(1000), carry: ms(4000), hold: 0, sweep: ms(2400), grow: ms(2200), rest: 0.55 },
};
