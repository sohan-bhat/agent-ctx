import test from 'node:test';
import assert from 'node:assert/strict';
import { crossing, measure, reachable, reachableWanted, run, SETS, SET2B, SET_LANG, SET_LANG2, SET_LANG4 } from './precision.ts';
import { ITEMS, PROJECTS, QUERIES } from './corpus.ts';
import * as two from './corpus2.ts';
import * as lang from './corpus-lang.ts';
import * as far from './corpus-others.ts';

test('the test set has four projects, 50 labelled queries and the planned mix', () => {
  assert.equal(PROJECTS.length, 4);
  assert.equal(QUERIES.length, 50);
  const count = (k: string) => QUERIES.filter((q) => q.kind === k).length;
  assert.deepEqual([count('answer'), count('none'), count('chat'), count('cross')], [30, 10, 5, 5]);
  const ids = new Set(ITEMS.map((i) => i.id));
  for (const q of QUERIES) {
    for (const id of q.want) assert.ok(ids.has(id), id);
    if (q.kind === 'answer') assert.ok(q.want.length >= 1 && q.want.length <= 2 && q.want.every((id) => ITEMS.find((i) => i.id === id)!.project === q.project));
    if (q.kind === 'cross') assert.ok(q.want.every((id) => ITEMS.find((i) => i.id === id)!.project !== q.project));
  }
  const days = ITEMS.map((i) => i.created);
  assert.ok((Math.max(...days) - Math.min(...days)) / 86400000 >= 55);
});

test('set two has 40 cards a project, 120 labelled queries and the planned mix', () => {
  for (const p of PROJECTS) assert.equal(two.ITEMS.filter((i) => i.project === p.key && i.kind === 'card').length, 40, p.key);
  assert.equal(two.QUERIES.length, 120);
  const count = (k: string) => two.QUERIES.filter((q) => q.kind === k).length;
  assert.deepEqual([count('prompt'), count('short'), count('other'), count('none'), count('cross')], [40, 20, 15, 30, 15]);
  const byId = new Map(two.ITEMS.map((i) => [i.id, i]));
  for (const q of two.QUERIES) {
    for (const id of q.want) assert.ok(byId.has(id), id);
    if (q.kind === 'cross') assert.ok(q.want.length && q.want.every((id) => byId.get(id)!.project !== q.project));
    else if (q.kind !== 'none') assert.ok(q.want.length >= 1 && q.want.length <= 2 && q.want.every((id) => byId.get(id)!.project === q.project));
    if (q.kind === 'prompt') assert.ok(q.q.split(/\s+/).length >= 15 && q.q.split(/\s+/).length <= 60, q.q);
    if (q.kind === 'short') assert.ok(q.q.split(/\s+/).length >= 2 && q.q.split(/\s+/).length <= 5, q.q);
  }
  assert.ok(two.ITEMS.filter((i) => i.kind === 'card' && (i.body as { auto?: boolean }).auto).length >= 16);
});

test('recall over set one reaches the quality bar', () => {
  const s = measure(run(SETS.set1));
  assert.ok(s.precision_at_3 >= 0.98, `precision_at_3 ${s.precision_at_3}`);
  assert.ok(s.empty_correct >= 0.98, `empty_correct ${s.empty_correct}`);
  assert.ok(s.found >= 0.92, `found ${s.found}`);
});

test('recall over set two stays quiet on whole prompts', () => {
  const s = measure(run(SETS.set2));
  assert.ok(s.precision_at_3 >= 0.92, `precision_at_3 ${s.precision_at_3}`);
  assert.ok(s.empty_correct >= 0.98, `empty_correct ${s.empty_correct}`);
  assert.ok(s.found >= 0.84, `found ${s.found}`);
});

test('every vague chat line in set one gives the empty string', () => {
  for (const r of run(SETS.set1).filter((x) => x.query.kind === 'chat')) assert.equal(r.empty, true, r.query.q);
});

test('on the tool path the right card stays reachable on the tuning sets', () => {
  const two = reachable(SETS.set2);
  const twoB = reachable(SET2B);
  assert.ok(two >= 0.96, String(two));
  assert.ok(twoB >= 0.85, String(twoB));
});

test('recall finds cards written in six languages and stays quiet on their chat lines', () => {
  const rows = run(SET_LANG);
  const s = measure(rows);
  assert.ok(s.found >= 1 && s.empty_correct >= 1 && s.precision_at_3 >= 0.85, JSON.stringify(s));
  const floors: Record<lang.Lang, number> = { es: 1, de: 1, hi: 0.66, ar: 1, ja: 0.8, zh: 0.8 };
  for (const code of lang.LANGS) {
    const own = measure(rows.filter((r) => (r.query as lang.LangQuery).lang === code));
    assert.ok(own.found >= 1 && own.precision_at_3 >= floors[code], `${code} ${JSON.stringify(own)}`);
  }
});

test('recall over the second language set keeps wrong cards out in five languages', () => {
  const rows = run(SET_LANG2);
  const s = measure(rows);
  assert.ok(s.found >= 0.93 && s.empty_correct >= 1 && s.precision_at_3 >= 0.75, JSON.stringify(s));
  const floors = [0.66, 1, 0.66, 0.66, 1];
  lang.SECOND.langs.forEach((code, k) => {
    const own = measure(rows.filter((r) => r.query.project === lang.SECOND.projects[k].key));
    assert.ok(own.precision_at_3 >= floors[k], `${code} ${JSON.stringify(own)}`);
  });
});

test('recall over the fourth language set shows no wrong card and keeps its found floors in five languages', () => {
  const rows = run(SET_LANG4);
  const s = measure(rows);
  assert.ok(s.precision_at_3 >= 1 && s.empty_correct >= 1 && s.found >= 0.33, JSON.stringify(s));
  const floors = [0.33, 0.5, 0.33, 0.33, 0.16];
  lang.FOURTH.langs.forEach((code, k) => {
    const own = measure(rows.filter((r) => r.query.project === lang.FOURTH.projects[k].key));
    assert.ok(own.found >= floors[k], `${code} ${JSON.stringify(own)}`);
  });
});

test('on the tool path every wanted card of the fourth language set stays reachable', () => {
  const reach = reachableWanted(SET_LANG4);
  assert.ok(reach >= 1, String(reach));
});

test('the set for notes of other projects has six projects, twelve general notes with two saved twice, and the planned mix of queries', () => {
  assert.equal(far.PROJECTS.length, 6);
  const byId = new Map(far.ITEMS.map((i) => [i.id, i]));
  assert.equal(byId.size, far.ITEMS.length);
  assert.equal(far.GENERAL.length, 12);
  const bare = (id: string) => byId.get(id)?.kind === 'card' && !(byId.get(id)!.body as { changed?: unknown[] }).changed;
  for (const id of far.GENERAL) assert.ok(bare(id), id);
  for (const pair of far.SAME) assert.equal(new Set(pair.map((id) => byId.get(id)!.project)).size, 2, pair.join());
  const count = (k: string) => far.QUERIES.filter((q) => q.kind === k).length;
  assert.deepEqual([count('general'), count('twice'), count('same'), count('tied'), count('own')], [24, 8, 3, 28, 6]);
  for (const q of far.QUERIES) {
    assert.equal(q.want.length > 0, q.kind === 'general' || q.kind === 'twice' || q.kind === 'same', q.q);
    for (const id of q.want) assert.ok(bare(id) && far.GENERAL.includes(id) === (q.kind !== 'same') && byId.get(id)!.project !== q.project, `${id} for ${q.q}`);
  }
  for (const id of far.GENERAL) assert.equal(far.QUERIES.filter((q) => q.want.includes(id)).length, far.SAME.some((pair) => pair.includes(id)) ? 4 : 3, id);
  const tied = far.ITEMS.filter((i) => i.kind === 'card' && !far.GENERAL.includes(i.id) && !i.held);
  assert.equal(tied.length, 48);
  assert.ok(tied.filter((i) => bare(i.id)).length >= 18);
});

test('every general note of another project reaches a query that needs the note, and no project note reaches another project', () => {
  for (const tool of [false, true]) {
    const c = crossing(tool, far.QUERIES.filter((q) => q.kind !== 'same'));
    assert.deepEqual(c.wrong, [], `tool ${tool}`);
    for (const id of far.GENERAL) assert.ok(c.notes.includes(id) || far.SAME.some((pair) => pair.includes(id) && pair.some((twin) => c.notes.includes(twin))), `${id} tool ${tool}`);
    assert.deepEqual(c.twice, [], 'one copy of a note saved twice');
    assert.ok(c.most <= 2, String(c.most));
    assert.deepEqual(c.late, [], 'notes of the current project come first');
    assert.equal(c.asked, 32);
    assert.ok(c.reached >= 23, `${c.reached} of ${c.asked} queries, missed ${c.missed.join(' | ')}`);
  }
});

test('a note with no file that answers a prompt of another project almost word for word arrives as well, marked with the name of the project', () => {
  const same = far.QUERIES.filter((q) => q.kind === 'same');
  const c = crossing(false, same);
  assert.deepEqual([c.asked, c.reached, c.wrong], [3, 3, []]);
});

test('the bar for notes of other projects is the lowest bar with no project note in another project', () => {
  const asked = far.QUERIES.filter((q) => q.kind !== 'same');
  const lower = crossing(false, asked, { match: 3 });
  assert.ok(lower.wrong.length >= 2 && lower.reached > crossing(false, asked).reached, JSON.stringify(lower.wrong));
  const higher = crossing(false, asked, { match: 5 });
  assert.ok(higher.wrong.length === 0 && higher.reached < 23, String(higher.reached));
  const noTwice = crossing(false, asked, { twice: 4 });
  assert.deepEqual(noTwice.missed.filter((q) => q === 'colour blind status' || q === 'metered link download').length, 2);
});
