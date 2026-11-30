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
export const STORY_AGENTS = ['Claude Code', 'Codex', 'Cursor'];
export const STORY_PROJECTS: Project[] = [{ key: KEY, name: 'memory', items: 0 }];

export const MOMENTS = ['save', 'carry on', 'find', 'rule'] as const;
export type Moment = (typeof MOMENTS)[number] | 'back' | 'still';

export const LINES: Record<Moment, string> = {
  save: 'Claude Code saves a note in the memory.',
  'carry on': 'In Cursor, the notes from Claude Code are already there.',
  find: 'Codex gets a question, and the fitting notes are found.',
  rule: 'A rule you accept once is in force in every agent.',
  back: '',
  still: 'Notes are there in the next agent, and one rule is in force in every agent.',
};

export type Act = 'save' | 'read' | 'rule';

export const ACTS: Record<Moment, [words: string, act: Act][]> = {
  save: [['saves a note', 'save']],
  'carry on': [['already there', 'read']],
  find: [['found', 'read']],
  rule: [['rule', 'rule']],
  back: [],
  still: [
    ['Notes are there', 'read'],
    ['one rule', 'rule'],
  ],
};

export const STORY_LABEL = 'Demo of one shared memory in four moments, Claude Code saves a note in the memory, in Cursor the notes from Claude Code are already there, Codex gets a question and the fitting notes are found, and a rule you accept once is in force in every agent';

export const momentAt = (at: number): Moment => MOMENTS[Math.floor(at / MOMENT)] ?? 'back';

const card = (goal: string, paths: string[]): CardBody => ({ goal, changed: paths.map((path) => ({ path })) });
const rule: RuleBody = { text: 'Never commit straight to main, open a branch first', words: 'never commit straight to main, open a branch first', scope: 'all', status: 'active', proof: 'elicit' };

const NOTES: [at: number, agent: string, body: CardBody][] = [
  [-420, 'Claude Code', card('Add slip search by date range', ['src/search/range.ts', 'src/api/slips.ts'])],
  [-380, 'Codex', card('Page the admin booking list', ['src/admin/Bookings.tsx', 'src/api/admin.ts'])],
  [-340, 'Claude Code', card('Stop double bookings from two quick taps', ['src/booking/reserve.ts'])],
  [-300, 'Cursor', card('Clean up booking form errors', ['src/booking/Form.tsx'])],
  [-260, 'Codex', card('Add the dock filter to search', ['src/search/range.ts', 'src/search/Form.tsx'])],
  [-220, 'Claude Code', card('Move the price table into the database', ['db/migrations/0014_prices.sql', 'src/pricing/table.ts'])],
  [-180, 'Cursor', card('Speed up the dock map page', ['src/map/DockMap.tsx'])],
  [-140, 'Codex', card('Send receipts after a booking', ['src/mail/receipt.ts', 'templates/receipt.mjml'])],
  [-100, 'Claude Code', card('Add a waitlist for full docks', ['src/waitlist/queue.ts', 'src/api/waitlist.ts'])],
  [7.4 * FAST, 'Claude Code', card('Write the refund flow for cancelled slips', ['src/booking/refund.ts', 'src/api/refunds.ts', 'test/refund.test.ts'])],
];

const item = (id: string, kind: Item['kind'], body: Item['body'], agent: string, seconds: number, source: Item['origin']['source']): Item => {
  const at = T0 + seconds * 1000;
  return { id, project: KEY, kind, body, origin: { agent, session: `${agent}-story`, via: 'hook', source, at }, flags: [], held: false, pinned: false, folded: false, created: at };
};

const RULE_AT = 3 * MOMENT + ms(500);

export const STORY_ITEMS: Item[] = [...NOTES.map(([at, agent, body], n) => item(`s${n}`, 'card', body, agent, at, 'agent')), item('s-rule', 'rule', rule, 'Claude Code', RULE_AT / 1000, 'person')];

const read = (note: number, agent: string, ms: number): Read => ({ item: `s${note}`, agent, at: T0 + ms });

const FOUND = 2 * MOMENT + ms(300 + 2400 + 300);

export const STORY_READS: Read[] = [read(9, 'Cursor', MOMENT + ms(300)), read(5, 'Cursor', MOMENT + ms(950)), read(2, 'Cursor', MOMENT + ms(1600)), read(0, 'Codex', FOUND)];

export const STORY_TALE: Tale = {
  finds: [{ at: T0 + 2 * MOMENT + ms(300), agent: 'Codex', hits: ['s4', 's0', 's1'], best: 's0' }],
  accepted: T0 + 3 * MOMENT + ms(4500),
  since: T0,
  pace: { land: ms(1400), window: ms(6000), rise: ms(1000), carry: ms(4000), hold: 0, sweep: ms(2400), grow: ms(2200), rest: 0.55 },
};
