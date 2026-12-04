import { B, K1, idf, joinPhrases, languagesOf, projectLanguages, stem, synonymsOf, tokens, type Lang } from './text.ts';
import { itemText, projectName, type CardBody, type HandoffBody, type Item } from './model.ts';

export const DAY = 86400000;
export const MIN_MATCH = 2;
export const SHORT_TERMS = 6;
export const BAR = 0.22;
export const COVER = 0.45;
export const COMMON = 0.5;
export const UNKNOWN = 1;
export const LONG_MATCH = 3;
export const LONG_RARE = 2;
export const RARE = 0.1;
export const LONG_BAR = 5;
export const STAND = 1.25;
export const REL = 0.8;
export const SYN = 0.5;
export const TYPO_MIN = 5;
export const SMALL_POOL = 8;

export interface Hit { item: Item; score: number; matched: number }

const CHAT = new Set(
  (
    'next done did fix fixed check checked continue carry ahead good great nice cool fine perfect awesome alright sound sounds think know mean said say tell told show give take put keep start stop finish finished run ran work works working worked wrong issue problem error bug change changes update updates add remove build test tests file files code page step steps part rest last first again better best idea plan point question answer help maybe probably actually today later time bit lot stuff something anything everything nothing little big small happen happened seem seems looks went come came thought ready wait hmm lol btw idk ' +
    'remember recall earlier decide decided decision decisions discuss discussed talk talked mention mentioned leave left whatever session agent ' +
    'again already still please thank thanks want wanted need try tried think guess remind somewhere somehow thing stuck fail fails failed failing broke broken break breaks write wrote written support handle sure able else another kind sort whole hey yep nope basically'
  )
    .split(' ')
    .map(stem),
);

export function isChat(term: string): boolean {
  return CHAT.has(term);
}

export function recency(at: number, now: number): number {
  const age = Math.max(0, (now - at) / DAY);
  return 0.4 + 0.6 * Math.exp(-age / 21);
}

interface Pool { items: Item[]; bodies: unknown[]; postings: Map<string, number[]>; lens: number[]; avg: number; vocab: Map<number, string[]> | null; langs: Lang[] }

const pools: Pool[] = [];
const KEEP_POOLS = 8;

function same(p: Pool, items: Item[]): boolean {
  if (p.items.length !== items.length) return false;
  for (let k = 0; k < items.length; k++) if (p.items[k] !== items[k] || p.bodies[k] !== items[k].body) return false;
  return true;
}

function poolOf(items: Item[]): Pool {
  const hit = pools.find((p) => same(p, items));
  if (hit) return hit;
  const postings = new Map<string, number[]>();
  const lens: number[] = [];
  let sum = 0;
  const texts = items.map((item) => joinPhrases(itemText(item)));
  const langs = projectLanguages(texts.map(languagesOf));
  texts.forEach((text, doc) => {
    const toks = tokens(text, langs);
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const [t, c] of tf) {
      const list = postings.get(t);
      if (list) list.push(doc, c);
      else postings.set(t, [doc, c]);
    }
    lens.push(toks.length);
    sum += toks.length;
  });
  const p: Pool = { items, bodies: items.map((i) => i.body), postings, lens, avg: items.length ? sum / items.length : 0, vocab: null, langs };
  pools.unshift(p);
  if (pools.length > KEEP_POOLS) pools.length = KEEP_POOLS;
  return p;
}

function vocabOf(p: Pool): Map<number, string[]> {
  if (p.vocab) return p.vocab;
  const v = new Map<number, string[]>();
  for (const t of p.postings.keys()) {
    const list = v.get(t.length) ?? [];
    list.push(t);
    v.set(t.length, list);
  }
  p.vocab = v;
  return v;
}

export function oneEdit(a: string, b: string): boolean {
  if (a === b) return false;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    let i = 0;
    while (i < la && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1)) return true;
    return i + 1 < la && a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }
  const s = la < lb ? a : b;
  const l = la < lb ? b : a;
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
}

export function typoOf(term: string, vocab: string[] | Map<number, string[]>): string | null {
  if (term.length < TYPO_MIN) return null;
  const pools = Array.isArray(vocab) ? [vocab] : [vocab.get(term.length - 1) ?? [], vocab.get(term.length) ?? [], vocab.get(term.length + 1) ?? []];
  let found: string | null = null;
  for (const list of pools) {
    for (const v of list) {
      if (Math.abs(v.length - term.length) > 1 || !oneEdit(term, v)) continue;
      if (found && found !== v) return null;
      found = v;
    }
  }
  return found;
}

interface Alt { term: string; factor: number; df: number }
interface Term { alts: Alt[]; weight: number }
interface Acc { score: number; matched: number; evidence: number; rare: number }

function queryTerms(query: string, p: Pool, n: number, small: boolean): Term[] {
  const dfOf = (t: string) => (p.postings.get(t)?.length ?? 0) / 2;
  const byLength = () => vocabOf(p);
  const common = (df: number) => !small && n >= 4 && df / n > COMMON;
  const out: Term[] = [];
  const seen = new Set<string>();
  for (const raw of new Set(tokens(joinPhrases(query), p.langs))) {
    if (CHAT.has(raw)) continue;
    let t = raw;
    let df = dfOf(t);
    if (!df && t.length >= TYPO_MIN) {
      const fix = typoOf(t, byLength());
      if (fix && !CHAT.has(fix)) {
        t = fix;
        df = dfOf(t);
      }
    }
    if (seen.has(t) || common(df)) continue;
    seen.add(t);
    const alts: Alt[] = df ? [{ term: t, factor: 1, df }] : [];
    for (const s of synonymsOf(t)) {
      if (CHAT.has(s) || alts.some((a) => a.term === s)) continue;
      const d = dfOf(s);
      if (d && !common(d)) alts.push({ term: s, factor: SYN, df: d });
    }
    out.push({ alts, weight: idf(n, df) * (df ? 1 : UNKNOWN) });
  }
  return out;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

interface Tally { pool: Item[]; small: boolean; terms: Term[]; long: boolean; total: number; best: number; acc: Map<number, Acc> }

function tally(items: Item[], query: string): Tally | null {
  const pool = (items ?? []).filter((i) => !i.held && i.kind !== 'rule');
  if (!pool.length || !(query ?? '').trim()) return null;
  const p = poolOf(pool);
  const n = pool.length;
  const avg = p.avg || 1;
  const small = n < SMALL_POOL;
  const terms = queryTerms(query, p, n, small);
  if (!terms.length || !terms.some((t) => t.alts.length)) return null;
  const long = terms.length > SHORT_TERMS;
  const total = terms.reduce((a, t) => a + t.weight, 0);
  const rareMax = Math.max(2, Math.round(RARE * n));
  let best = 0;
  for (const t of terms) best += Math.max(0, ...t.alts.map((a) => a.factor * idf(n, a.df))) * (K1 + 1);
  const acc = new Map<number, Acc>();
  for (const t of terms) {
    const top = new Map<number, { c: number; w: number; rare: boolean }>();
    for (const a of t.alts) {
      const list = p.postings.get(a.term) as number[];
      const w = a.factor * idf(n, a.df);
      for (let k = 0; k < list.length; k += 2) {
        const doc = list[k];
        const tf = list[k + 1];
        const c = (w * tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * p.lens[doc]) / avg));
        const prev = top.get(doc);
        if (!prev || c > prev.c) top.set(doc, { c, w, rare: a.df <= rareMax });
      }
    }
    for (const [doc, v] of top) {
      const s = acc.get(doc) ?? { score: 0, matched: 0, evidence: 0, rare: 0 };
      s.score += v.c;
      s.matched++;
      s.evidence += v.w;
      if (v.rare) s.rare++;
      acc.set(doc, s);
    }
  }
  return acc.size ? { pool, small, terms, long, total, best, acc } : null;
}

export function rankItems(items: Item[], query: string, now: number): Hit[] {
  const t = tally(items, query);
  if (!t) return [];
  const { pool, small, terms, long, total, best, acc } = t;
  if (small) {
    const least = terms.length <= 2 ? 1 : 2;
    return [...acc]
      .filter(([, s]) => s.matched >= least)
      .map(([doc, s]) => {
        const item = pool[doc];
        return { item, score: s.score * recency(item.created, now), matched: s.matched };
      })
      .sort((a, b) => b.score - a.score);
  }
  const mid = median([...acc.values()].map((s) => s.score));
  const lone = acc.size <= 2;
  const need = Math.min(MIN_MATCH, terms.length);
  const kept: { doc: number; s: Acc }[] = [];
  for (const [doc, s] of acc) {
    const pass = long
      ? s.matched >= LONG_MATCH && s.rare >= LONG_RARE && s.evidence >= LONG_BAR
      : s.matched >= need && (best ? s.score / best : 0) >= BAR && (total ? s.evidence / total : 0) >= COVER;
    if (!pass || !(lone || s.score >= STAND * mid)) continue;
    kept.push({ doc, s });
  }
  if (!kept.length) return [];
  const top = Math.max(...kept.map((k) => k.s.score));
  return kept
    .filter((k) => k.s.score >= REL * top)
    .map((k) => {
      const item = pool[k.doc];
      return { item, score: k.s.score * recency(item.created, now), matched: k.s.matched };
    })
    .sort((a, b) => b.score - a.score);
}

export interface FarSettings { match: number; twice: number; cover: number }

export const FAR: FarSettings = { match: 4, twice: 3, cover: 0.4 };
export const TWIN_JACCARD = 0.45;
export const TWIN_CONTAINS = 0.7;
export const FAR_SHOWN = 2;

const words = new WeakMap<Item, Set<string>>();

function wordsOf(i: Item): Set<string> {
  const hit = words.get(i);
  if (hit) return hit;
  const out = new Set(tokens(itemText(i)));
  words.set(i, out);
  return out;
}

function twins(a: Item, b: Item): boolean {
  const x = wordsOf(a);
  const y = wordsOf(b);
  let shared = 0;
  for (const t of x) if (y.has(t)) shared++;
  return shared / Math.max(1, x.size + y.size - shared) >= TWIN_JACCARD && shared / Math.max(1, Math.min(x.size, y.size)) >= TWIN_CONTAINS;
}

export function farItems(others: Item[], query: string, now: number, projects: { key: string; names: string[] }[], current: string, shown: Item[] = [], settings: Partial<FarSettings> = {}): Hit[] {
  const bar = { ...FAR, ...settings };
  const names = new Map((projects ?? []).map((p) => [p.key, namesOf(p)]));
  const notes = (others ?? []).filter((i) => i && i.project && i.project !== current && portable(i, names.get(i.project) ?? namesOf({ key: i.project, names: [] })));
  const t = tally(notes, query);
  if (!t) return [];
  const hits: Hit[] = [];
  for (const [doc, s] of t.acc) {
    const item = t.pool[doc];
    if (s.matched < Math.min(bar.twice, bar.match) || (t.total ? s.evidence / t.total : 0) < bar.cover) continue;
    if (s.matched < bar.match && !notes.some((n) => n.project !== item.project && twins(n, item))) continue;
    hits.push({ item, score: s.score * recency(item.created, now), matched: s.matched });
  }
  const out: Hit[] = [];
  for (const h of hits.sort((a, b) => b.score - a.score || (a.item.id < b.item.id ? -1 : 1))) {
    if (out.length >= FAR_SHOWN) break;
    if ([...shown, ...out.map((o) => o.item)].some((i) => i.kind === 'card' && twins(i, h.item))) continue;
    out.push(h);
  }
  return out;
}

function sessionOf(i: Item): string | null {
  return i.origin?.session ? `${i.origin.agent}\u0001${i.origin.session}` : null;
}

export function recent(items: Item[], n: number): Item[] {
  const pool = (items ?? []).filter((i) => (i.kind === 'card' || i.kind === 'handoff') && !i.held);
  const written = new Set<string>();
  for (const i of pool) {
    const s = sessionOf(i);
    if (s && i.kind === 'card' && !(i.body as CardBody).auto) written.add(s);
  }
  return pool
    .filter((i) => {
      const s = sessionOf(i);
      return !(i.kind === 'card' && (i.body as CardBody).auto && s && written.has(s));
    })
    .sort((a, b) => b.created - a.created)
    .slice(0, Math.max(0, n));
}

export function plainWords(s: string): string {
  return (s ?? '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const PLAIN = new Set('app web site main demo project notes dev lib tmp temp home'.split(' ').map(stem));

export function namesOf(p: { key: string; names: string[] }): string[] {
  return [projectName(p.key), ...(p.names ?? [])].map(plainWords).filter((x) => x.length >= 2);
}

export function namedProjects(query: string, projects: { key: string; names: string[] }[], current: string): string[] {
  const q = ` ${plainWords(query)} `;
  const out: string[] = [];
  for (const p of projects ?? []) {
    if (p.key === current || out.includes(p.key)) continue;
    if (namesOf(p).some((name) => q === ` ${name} ` || (q.includes(` ${name} `) && !tokens(name).every((t) => CHAT.has(t) || PLAIN.has(t) || synonymsOf(t).length)))) out.push(p.key);
  }
  return out;
}

const PATH = /(?:^|[\s"'`(<[])(?:~|\.{1,2}|[a-z]:)?[\\/][\w.-]+|(?=[\w.-]*[a-z])[\w.-]+[\\/][\w.-]+[\\/]|[\w.-]{2,}[\\/](?![\w.-])|[\w.-]+[\\/][\w-]*[._][\w.-]+|[\w-]*[._][\w.-]*[\\/][\w.-]+/i;
const FILE = /(?:^|[^\w.])(?:\.[a-z][\w-]+|(?![A-Z][A-Za-z0-9]*\.js\b)[\w-]{2,}\.[a-z][a-z0-9]{0,4})(?![\w.])/;

export function portable(item: Item, names: string[]): boolean {
  if (!item || item.kind !== 'card' || item.held || item.folded) return false;
  if ((item.body as CardBody).changed?.length || (item.body as unknown as HandoffBody).files?.length) return false;
  const text = itemText(item);
  if (PATH.test(text) || FILE.test(text)) return false;
  const plain = ` ${plainWords(text)} `;
  return !(names ?? []).some((name) => name.length >= 2 && plain.includes(` ${name} `));
}
