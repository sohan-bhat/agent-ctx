import { useEffect, useState } from 'react';
import { Matrix4, Quaternion, Vector3, type OrthographicCamera } from 'three';
import type { CameraControlsImpl } from '@react-three/drei';
import { itemBytes } from '@core/model.ts';
import type { Item, Read, RuleBody } from '@/lib/api';

export type V3 = [number, number, number];
export type Tone = 'soft' | 'mid' | 'line' | 'ink' | 'full' | 'pink' | 'blue' | 'lime';
export type Role = 'plate' | 'ride' | 'sheet' | 'lift' | 'sent' | 'bar';

export interface Box {
  key: string;
  id: string | null;
  role: Role;
  at: V3;
  size: V3;
  yaw: number;
  tone: Tone;
  dashed: boolean;
  slid?: number;
}

export interface Slid {
  id: string;
  share: number;
}

export interface Stroke {
  points: V3[];
  tone: Tone;
}

export interface Cell {
  id: string;
  at: V3;
  size: V3;
  slot: [number, number];
  tone: Tone;
}

export interface Label {
  id: string;
  kind: 'agent' | 'plate' | 'rule';
  text: string;
  at: V3;
  align: 'start' | 'end' | 'over' | 'under';
}

export interface Frame {
  boxes: Box[];
  strokes: Stroke[];
  leaders: Stroke[];
  places: Stroke[];
  panes: { at: V3; size: [number, number]; thick: number }[];
  cells: Cell[];
  live: { id: string; at: V3 } | null;
  sheets: number;
  blue: number;
  slabs: number;
  frames: number;
  held: number;
  pins: number;
  rides: number;
  flying: number;
  sweep: number;
  lit: number;
  out: number;
}

export interface Find {
  at: number;
  agent: string;
  hits: string[];
  best: string;
}

export interface Pace {
  land: number;
  window: number;
  rise: number;
  carry: number;
  hold: number;
  sweep: number;
  grow: number;
  rest: number;
}

export interface Tale {
  finds: Find[];
  accepted: number;
  since: number;
  pace: Pace;
}

export interface Hit {
  id: string | null;
  stack: string | null;
}

interface Path {
  points: V3[];
  lengths: number[];
  total: number;
}

interface Block {
  col: number;
  row: number;
  w: number;
  d: number;
  jit: number;
}

interface Sheet {
  item: Item;
  stack: number;
  track: number;
  at: V3;
  h: number;
  due: number;
  pile: number;
  blueFrom: number;
  first: number;
  squares: number;
  blocks: Block[];
  fresh: number;
  lit: [number, number] | null;
}

interface Stack {
  key: string;
  name: string;
  x: number;
  z: number;
}

interface Pull {
  key: string;
  sheet: Sheet;
  agent: number;
  from: number;
  base: V3;
  lift: V3;
  path: Path;
}

interface Gate {
  item: Item | null;
  x: number;
  from: number;
  pending: boolean;
  solid: number;
}

interface Sweep {
  from: number;
  until: number;
  stack: number;
}

export interface Plan {
  stacks: Stack[];
  sheets: Sheet[];
  tracks: Path[];
  pulls: Pull[];
  gates: Gate[];
  plate: Box;
  still: Stroke[];
  labels: Label[];
  corners: Vector3[];
  home: { theta: number; phi: number };
  gateX: number;
  gateZ: number;
  deep: number;
  limit: number;
  cells: number;
  streams: number;
  lanes: number;
  through: number;
  span: number;
  pace: Pace;
  bare: boolean;
  since: number;
  sweeps: Sweep[];
  busy: [number, number][];
}

export interface PlanInput {
  projects: { key: string; name: string }[];
  agents: string[];
  items: Item[];
  reads: Read[];
  aspect: number;
  span: number;
  tale?: Tale | null;
}

const SHEET: V3 = [4.6, 0.16, 3.4];
const THIN = 0.08;
const SLAB: V3 = [0.62, 0.08, 0.38];
const PLATE = 0.12;
const RIM = 0.6;
const AISLE = 3.2;
const DOCK = 0.62;
const WIRE = 0.26;
const LANE = 1.6;
const RAIL = 0.1;
const HAIR = 0.012;
const GATE = { away: 3, high: 2.1, step: 1, wide: 1 };
const HOVER = 0.8;
const DROP = 0.5;
const GRID = { cols: 24, rows: 16, edge: 0.26, gap: 0.05 };
const STEP = 0.04;
const LEVELS = 5;
const SPOTS: [number, number][] = [
  [-0.3, -0.24],
  [0.16, 0.2],
  [0.34, -0.26],
  [-0.08, 0.02],
  [-0.36, 0.26],
  [0.36, 0.08],
];
const WINDOW = 0.28;
const LAND = 0.022;
const RISE = 0.02;
const CARRY = 0.045;
const HOLD = 0.03;
const TALL = 6;
const REACH = 24;
const SLIDE = 0.4;
const SMALL: Role[] = ['ride', 'lift', 'sent', 'bar'];
const CELL = { x: (SHEET[0] - GRID.edge * 2) / GRID.cols, z: (SHEET[2] - GRID.edge * 2) / GRID.rows };

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const out = (t: number) => 1 - (1 - t) ** 3;
const RAMP = 0.2;
const glide = (t: number) => (t < RAMP ? (t * t) / (2 * RAMP * (1 - RAMP)) : t > 1 - RAMP ? 1 - ((1 - t) * (1 - t)) / (2 * RAMP * (1 - RAMP)) : (t - RAMP / 2) / (1 - RAMP));
const unit = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const blend = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

function tile(s: Sheet): Block[] {
  const used = new Uint8Array(s.squares);
  const mine = (n: number) => n < s.first + s.squares && !used[n - s.first];
  const blocks: Block[] = [];
  for (let n = s.first; n < s.first + s.squares; n++) {
    if (used[n - s.first]) continue;
    const col = n % GRID.cols;
    const roll = hash(`${s.item.id}:${n}`);
    const right = col + 1 < GRID.cols && mine(n + 1);
    const below = mine(n + GRID.cols);
    const [w, d] = roll < 0.24 && right && below && mine(n + GRID.cols + 1) ? [2, 2] : roll < 0.5 && right ? [2, 1] : roll < 0.64 && below ? [1, 2] : [1, 1];
    for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) used[n + x + z * GRID.cols - s.first] = 1;
    blocks.push({ col, row: Math.floor(n / GRID.cols), w, d, jit: hash(`${s.item.id}^${n}`) });
  }
  return blocks;
}

function bend(a: V3, b: V3, steps = 44): V3[] {
  const k = (b[0] - a[0]) * 0.5;
  const p1: V3 = [a[0] + k, a[1], a[2]];
  const p2: V3 = [b[0] - k, b[1], b[2]];
  const points: V3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    points.push([0, 1, 2].map((n) => w[0] * a[n] + w[1] * p1[n] + w[2] * p2[n] + w[3] * b[n]) as V3);
  }
  return points;
}

function pathOf(points: V3[]): Path {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]));
  return { points, lengths, total: lengths[lengths.length - 1] };
}

function seek(path: Path, share: number): { i: number; k: number } {
  const want = unit(share) * path.total;
  let i = 1;
  while (i < path.points.length - 1 && path.lengths[i] < want) i++;
  const piece = path.lengths[i] - path.lengths[i - 1];
  return { i, k: piece > 0 ? (want - path.lengths[i - 1]) / piece : 0 };
}

function pointAt(path: Path, share: number): { at: V3; yaw: number } {
  const { i, k } = seek(path, share);
  const a = path.points[i - 1];
  const b = path.points[i];
  return { at: blend(a, b, k), yaw: Math.atan2(a[2] - b[2], b[0] - a[0]) };
}

function cut(path: Path, share: number): V3[] {
  const { i, k } = seek(path, share);
  return [...path.points.slice(0, i), blend(path.points[i - 1], path.points[i], k)];
}

function ruleShown(i: Item): boolean {
  const s = (i.body as RuleBody).status;
  return i.kind === 'rule' && (s === 'active' || s === 'pending');
}

export function plan({ projects, agents, items, reads, aspect, span, tale = null }: PlanInput): Plan {
  const pace: Pace = tale?.pace ?? { land: span * LAND, window: span * WINDOW, rise: span * RISE, carry: span * CARRY, hold: span * HOLD, sweep: 0, grow: span * LAND, rest: 0 };
  const narrow = aspect < 1;
  const reach = narrow ? 4.2 : 5.6;
  const run = narrow ? 4.6 : 5.4;
  const fan = narrow ? 2.6 : 4;
  const notes = items.filter((i) => i.kind !== 'rule').sort((a, b) => a.created - b.created);
  const keys = projects.map((p) => p.key);
  for (const n of notes) if (!keys.includes(n.project)) keys.push(n.project);
  if (!keys.length) keys.push('');
  const names = [...agents];
  for (const n of notes) if (!names.includes(n.origin.agent)) names.push(n.origin.agent);
  for (const r of reads) if (!names.includes(r.agent)) names.push(r.agent);
  const pitch = SHEET[2] + (narrow ? 1.5 : AISLE);
  const stacks: Stack[] = keys.map((key, j) => ({ key, name: projects.find((p) => p.key === key)?.name ?? key.split('/').pop() ?? key, x: 0, z: (j - (keys.length - 1) / 2) * pitch }));
  const half = { x: SHEET[0] / 2 + RIM, z: ((keys.length - 1) / 2) * pitch + SHEET[2] / 2 + RIM };
  const left = -half.x - reach;
  const gateX = half.x + GATE.away;
  const rules = items.filter(ruleShown).sort((a, b) => a.created - b.created);
  const gates: Gate[] = rules.map((item, k) => ({ item, x: gateX + k * GATE.step, from: item.created, pending: (item.body as RuleBody).status === 'pending' || item.held, solid: tale?.accepted ?? -Infinity }));
  const right = gateX + Math.max(0, gates.length - 1) * GATE.step + run;
  const lean = narrow ? 0 : Math.min(3, Math.max(0, half.z - ((names.length - 1) / 2) * LANE - 0.5));
  const startZ = (a: number) => (a - (names.length - 1) / 2) * fan - (narrow ? 0 : 4.2);
  const laneZ = (a: number) => (a - (names.length - 1) / 2) * LANE + lean;

  const writers = stacks.map(() => new Map<number, number>());
  for (const n of notes) {
    const w = writers[keys.indexOf(n.project)];
    const a = names.indexOf(n.origin.agent);
    w.set(a, (w.get(a) ?? 0) + 1);
  }
  const dockZ = (s: number, a: number) => {
    const order = [...writers[s].keys()].sort((x, y) => x - y);
    return stacks[s].z + (order.indexOf(a) - (order.length - 1) / 2) * DOCK;
  };
  const tracks: Path[] = [];
  const trackOf = new Map<string, number>();
  const still: Stroke[] = [];
  const labels: Label[] = [];
  const corners: Vector3[] = [];
  let streams = 0;
  names.forEach((name, a) => {
    const mine = stacks.map((_, s) => s).filter((s) => writers[s].has(a)).sort((x, y) => dockZ(x, a) - dockZ(y, a));
    if (mine.length) {
      streams++;
      const lines = mine.map(() => 1);
      const most = mine.reduce((best, s, i) => (writers[s].get(a)! > writers[mine[best]].get(a)! ? i : best), 0);
      for (let extra = 3 - mine.length; extra > 0; extra--) lines[most]++;
      const total = lines.reduce((x, y) => x + y, 0);
      let l = 0;
      mine.forEach((s, i) => {
        const mid = l + (lines[i] - 1) / 2;
        for (let n = 0; n < lines[i]; n++, l++) still.push({ tone: 'soft', points: bend([left, 0, startZ(a) + (l - (total - 1) / 2) * WIRE], [-half.x, 0, dockZ(s, a) + (l - mid) * WIRE]) });
        trackOf.set(`${a}:${s}`, tracks.length);
        tracks.push(pathOf(bend([left, 0, startZ(a) + (mid - (total - 1) / 2) * WIRE], [-half.x, 0, dockZ(s, a)])));
      });
      labels.push({ id: `in:${name}`, kind: 'agent', text: name === 'page' ? 'you' : name, at: [left - 0.3, 0, startZ(a)], align: narrow ? 'under' : 'end' });
      corners.push(new Vector3(left, 0, startZ(a) - WIRE), new Vector3(left, 0, startZ(a) + WIRE));
    }
    for (const side of [-RAIL, RAIL]) still.push({ tone: 'mid', points: [[half.x, 0, laneZ(a) + side], [right, 0, laneZ(a) + side]] });
    labels.push({ id: `out:${name}`, kind: 'agent', text: name === 'page' ? 'you' : name, at: [right + 0.3, 0, laneZ(a)], align: narrow ? 'over' : 'start' });
    corners.push(new Vector3(right, 0, laneZ(a)));
  });

  const space = pace.window * ((SLAB[0] + 0.2) / reach);
  const last = new Map<string, { due: number; pile: number }>();
  const high = stacks.map(() => PLATE);
  const thick = (item: Item) => (item.kind === 'dropped' ? THIN : SHEET[1]);
  const whole = stacks.map(() => 0);
  for (const item of notes) whole[keys.indexOf(item.project)] += thick(item);
  const sheets: Sheet[] = [];
  for (const item of notes) {
    const stack = keys.indexOf(item.project);
    const before = last.get(item.origin.agent);
    const pile = before && item.created - before.due < space ? before.pile + 1 : 0;
    last.set(item.origin.agent, { due: item.created, pile });
    const h = thick(item) * Math.min(1, TALL / whole[stack]);
    sheets.push({ item, stack, track: trackOf.get(`${names.indexOf(item.origin.agent)}:${stack}`)!, at: [stacks[stack].x, high[stack], stacks[stack].z], h, due: item.created, pile, blueFrom: Infinity, first: 0, squares: 0, blocks: [], fresh: 0, lit: null });
    high[stack] += h;
  }
  const cells = GRID.cols * GRID.rows;
  const bytes = stacks.map((_, j) => sheets.filter((s) => s.stack === j).reduce((sum, s) => sum + itemBytes(s.item), 0));
  const per = Math.max(1, ...bytes) / cells;
  const filled = stacks.map(() => 0);
  for (const s of sheets) {
    s.first = filled[s.stack];
    s.squares = Math.max(0, Math.min(cells - s.first, Math.max(1, Math.round(itemBytes(s.item) / per))));
    s.blocks = tile(s);
    filled[s.stack] += s.squares;
  }
  const above = stacks.map(() => 0);
  for (const s of [...sheets].reverse()) s.fresh = Math.exp(-above[s.stack]++ / 3);

  const gateEnd = gateX + Math.max(0, gates.length - 1) * GATE.step;
  const bySheet = new Map(sheets.map((s) => [s.item.id, s]));
  const lifted = stacks.map(() => 0);
  const sent = names.map(() => 0);
  const pulls: Pull[] = [];
  for (const r of [...reads].sort((a, b) => a.at - b.at)) {
    const sheet = bySheet.get(r.item);
    const a = names.indexOf(r.agent);
    if (!sheet || a < 0) continue;
    const from = Math.max(r.at, sheet.due);
    const [ox, oz] = SPOTS[lifted[sheet.stack] % SPOTS.length];
    const base: V3 = [sheet.at[0] + ox * SHEET[0], sheet.at[1] + sheet.h, sheet.at[2] + oz * SHEET[2]];
    const lift: V3 = [base[0], high[sheet.stack] + HOVER + (lifted[sheet.stack] % 3) * 0.36, base[2]];
    lifted[sheet.stack]++;
    const slot = Math.max(gateEnd + 1.9, right - 0.8 - sent[a] * 1.1);
    sent[a]++;
    const points = [lift, ...bend([half.x - 0.4, lift[1], lift[2]], [gateEnd + 1.3, 0, laneZ(a)], 40), [slot, 0, laneZ(a)] as V3];
    sheet.blueFrom = Math.min(sheet.blueFrom, from);
    pulls.push({ key: `${r.item}>${r.agent}>${r.at}`, sheet, agent: a, from, base, lift, path: pathOf(points) });
  }
  const sweeps: Sweep[] = [];
  const busy: [number, number][] = [];
  for (const f of tale?.finds ?? []) {
    const hits = f.hits.map((id) => bySheet.get(id)).filter((s): s is Sheet => !!s);
    const best = pulls.find((p) => p.sheet.item.id === f.best && names[p.agent] === f.agent && p.from >= f.at);
    if (!hits.length) continue;
    const until = f.at + pace.sweep;
    const off = best ? best.from + pace.rise : until + pace.rise;
    hits.forEach((s, n) => (s.lit = [f.at + (pace.sweep * (n + 1)) / (hits.length + 1), off]));
    sweeps.push({ from: f.at, until, stack: hits[0].stack });
    busy.push([f.at, until], [off, off]);
  }
  for (const s of sheets) busy.push([s.due - pace.land - pace.window, s.due + pace.land]);
  for (const p of pulls) busy.push([p.from, p.from + pace.rise + pace.carry]);
  for (const g of gates) busy.push([g.from, g.from + pace.grow], [g.solid, g.solid]);

  stacks.forEach((s, j) => {
    const front = j === stacks.length - 1;
    if (narrow) labels.push({ id: `p:${s.key}`, kind: 'plate', text: s.name, at: [-half.x - 0.85, 0, s.z + 1.15], align: 'start' });
    else labels.push({ id: `p:${s.key}`, kind: 'plate', text: s.name, at: [s.x - SHEET[0] / 2 + 0.1, front ? 0 : PLATE, s.z + SHEET[2] / 2 + (front ? RIM + 0.5 : 0.55)], align: 'start' });
  });
  const deep = ((names.length - 1) / 2) * LANE + GATE.wide;
  labels.push({ id: 'rule', kind: 'rule', text: 'rule', at: [gateX + 0.15, 0, lean + deep + 0.5], align: 'start' });
  for (const x of [-half.x, half.x]) for (const z of [-half.z, half.z]) corners.push(new Vector3(x, 0, z));
  for (const s of stacks) for (const dx of [-1, 1]) for (const dz of [-1, 1]) corners.push(new Vector3(s.x + (dx * SHEET[0]) / 2, Math.max(...high) + HOVER + 0.9, s.z + (dz * SHEET[2]) / 2));
  for (const z of [-deep, deep]) corners.push(new Vector3(gateX, GATE.high, lean + z));

  return {
    stacks,
    sheets,
    tracks,
    pulls,
    gates,
    plate: { key: 'plate', id: null, role: 'plate', at: [0, 0, 0], size: [half.x * 2, PLATE, half.z * 2], yaw: 0, tone: 'line', dashed: false },
    still,
    labels,
    corners,
    home: { theta: narrow ? -1.2 : -0.42, phi: 0.8 },
    gateX,
    gateZ: lean,
    deep,
    limit: 1 + sheets.length + pulls.length * 2 + (gates.length + 1) * 4,
    cells: sheets.reduce((sum, s) => sum + s.blocks.length, 0),
    streams,
    lanes: names.length,
    through: names.filter((_, a) => Math.abs(laneZ(a) - lean) <= deep).length,
    span,
    pace,
    bare: !!tale,
    since: tale?.since ?? Infinity,
    sweeps,
    busy,
  };
}

export function moves(p: Plan, a: number, b: number): boolean {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  return p.busy.some(([from, until]) => from <= high && until >= low);
}

function frameOf(key: string, id: string | null, x: number, z: number, deep: number, high: number, tone: Tone, solid: boolean): Box[] {
  const t = HAIR;
  const bar = (name: string, at: V3, size: V3): Box => ({ key: `${key}${name}`, id, role: 'bar', at, size, yaw: 0, tone, dashed: !solid });
  return [
    bar('a', [x, 0, z - deep], [t, high, t]),
    bar('b', [x, 0, z + deep], [t, high, t]),
    bar('c', [x, high - t, z], [t, t, deep * 2 + t]),
    bar('d', [x, 0, z], [t, t, deep * 2 + t]),
  ];
}

export function at(p: Plan, time: number, rewind = false, slid: Slid[] = []): Frame {
  const { land, window, rise, carry, hold, grow, rest } = p.pace;
  const span = p.span;
  const boxes: Box[] = [p.plate];
  const strokes: Stroke[] = [];
  const leaders: Stroke[] = [];
  const cells: Cell[] = [];
  const tops = p.stacks.map(() => -1);
  const level = p.stacks.map(() => PLATE);
  const count = { sheets: 0, blue: 0, slabs: 0, frames: 0, held: 0, pins: 0, rides: 0, flying: 0, sweep: 0, lit: 0, out: 0 };
  const lit = (s: Sheet) => !rewind && !!s.lit && time >= s.lit[0] && time < s.lit[1] && time < s.blueFrom;
  let live: Frame['live'] = null;
  let since = -Infinity;
  const say = (from: number, until: number, id: string, where: V3) => {
    if (time < from || time >= until || from < since) return;
    since = from;
    live = { id, at: where };
  };

  for (const s of p.sheets) {
    const blue = time >= s.blueFrom;
    const full: V3 = [SHEET[0], s.h, SHEET[2]];
    if (time >= s.due) {
      tops[s.stack] = boxes.length;
      level[s.stack] = s.at[1] + s.h;
      count.sheets++;
      if (blue) count.blue++;
      if (s.item.held) count.held++;
      if (s.item.pinned) count.pins++;
      if (lit(s)) count.lit++;
      const by = (slid.find((v) => v.id === s.item.id)?.share ?? 0) * SLIDE * SHEET[2];
      count.out = Math.max(count.out, Math.round((Math.abs(by) / SHEET[2]) * 100));
      boxes.push({ key: s.item.id, id: s.item.id, role: 'sheet', at: by ? [s.at[0], s.at[1], s.at[2] + by] : s.at, size: full, yaw: 0, tone: blue || lit(s) ? 'blue' : 'mid', dashed: false, ...(by ? { slid: by } : {}) });
      say(s.due - land, s.due + hold, s.item.id, [s.at[0], s.at[1] + s.h, s.at[2]]);
      if (s.due >= p.since) strokes.push({ tone: 'pink', points: p.tracks[s.track].points });
      continue;
    }
    const track = p.tracks[s.track];
    if (time >= s.due - land) {
      const u = (time - (s.due - land)) / land;
      const fly = ease(unit(u / 0.5));
      const lay = ease(unit((u - 0.5) / 0.5));
      const dock = pointAt(track, 1).at;
      const where = blend([dock[0], s.pile * SLAB[1], dock[2]], [s.at[0], s.at[1] + DROP, s.at[2]], fly);
      where[1] += Math.sin(Math.PI * fly) * 0.5 - DROP * lay;
      const size = blend(SLAB, full, lay);
      count.slabs++;
      count.rides++;
      boxes.push({ key: s.item.id, id: s.item.id, role: 'ride', at: where, size, yaw: 0, tone: 'pink', dashed: false });
      strokes.push({ tone: 'pink', points: track.points });
      say(s.due - land, s.due + hold, s.item.id, [where[0], where[1] + size[1], where[2]]);
    } else if (p.bare || time > s.due - land - window) {
      const k = unit((time - (s.due - land - window)) / window);
      const big = p.bare ? 1 : out(unit(k / 0.07));
      const share = p.bare ? rest + (1 - rest) * glide(k) : k;
      const spot = pointAt(track, share);
      count.slabs++;
      count.rides++;
      boxes.push({ key: s.item.id, id: s.item.id, role: 'ride', at: [spot.at[0], s.pile * SLAB[1] * big, spot.at[2]], size: [SLAB[0] * big, SLAB[1] * big, SLAB[2] * big], yaw: spot.yaw, tone: 'pink', dashed: false });
      if (share > 0) strokes.push({ tone: 'pink', points: cut(track, share) });
    }
  }
  for (const i of tops) if (i >= 0 && boxes[i].tone === 'mid') boxes[i] = { ...boxes[i], tone: 'pink' };
  const lead = tops.map((i) => (i >= 0 ? (boxes[i].slid ?? 0) : 0));
  const [w, d] = [SHEET[0] / 2, SHEET[2] / 2];
  const places: Stroke[] = p.stacks.filter((_, j) => tops[j] < 0).map((s) => ({ tone: 'mid', points: [[s.x - w, PLATE, s.z - d], [s.x + w, PLATE, s.z - d], [s.x + w, PLATE, s.z + d], [s.x - w, PLATE, s.z + d], [s.x - w, PLATE, s.z - d]] }));

  const flights = new Map<number, number>();
  for (const pull of p.pulls) {
    if (time < pull.from) continue;
    count.slabs++;
    const e = ease(unit((time - pull.from) / rise));
    const where: V3 = [pull.lift[0], mix(pull.base[1], pull.lift[1], e), pull.lift[2]];
    boxes.push({ key: `${pull.key}^`, id: pull.sheet.item.id, role: 'lift', at: where, size: SLAB, yaw: 0, tone: 'blue', dashed: false });
    leaders.push({ tone: 'blue', points: [pull.base, where] });
    let spot = where;
    if (time > pull.from + rise) {
      const f = ease(unit((time - pull.from - rise) / carry));
      if (f < 1) flights.set(pull.agent, (flights.get(pull.agent) ?? 0) + 1);
      const on = pointAt(pull.path, f);
      spot = on.at;
      strokes.push({ tone: 'blue', points: cut(pull.path, f) });
      count.slabs++;
      boxes.push({ key: `${pull.key}>`, id: pull.sheet.item.id, role: 'sent', at: on.at, size: SLAB, yaw: on.yaw, tone: 'blue', dashed: false });
    }
    say(pull.from, pull.from + rise + carry + hold, pull.sheet.item.id, [spot[0], spot[1] + SLAB[1], spot[2]]);
  }

  count.flying = Math.max(0, ...flights.values());
  for (const sweep of p.sweeps) {
    if (rewind || time < sweep.from || time >= sweep.until) continue;
    const stack = p.stacks[sweep.stack];
    const x = stack.x - SHEET[0] / 2 + SHEET[0] * glide((time - sweep.from) / (sweep.until - sweep.from));
    const top = level[sweep.stack] + STEP * LEVELS + 0.006;
    count.sweep++;
    strokes.push({ tone: 'blue', points: [[x, top, stack.z - SHEET[2] / 2], [x, top, stack.z + SHEET[2] / 2], [x, PLATE, stack.z + SHEET[2] / 2]] });
  }

  const open = p.gates.filter((g) => time >= g.from);
  count.frames = open.length;
  count.pins += open.filter((g) => g.item?.pinned).length;
  if (!open.length && !p.bare) boxes.push(...frameOf('gate', null, p.gateX, p.gateZ, p.deep, GATE.high, 'mid', false));
  const panes: Frame['panes'] = [];
  for (const g of open) {
    const e = (p.bare ? ease : out)(unit((time - g.from) / grow));
    const loose = g.pending || time < g.solid;
    const high = Math.max(0.02, GATE.high * e);
    boxes.push(...frameOf(`gate${g.item!.id}`, g.item!.id, g.x, p.gateZ, p.deep, high, 'lime', !loose));
    panes.push({ at: [g.x, high / 2, p.gateZ], size: [p.deep * 2, high], thick: HAIR });
  }

  for (const s of p.sheets) {
    if (time < s.due) continue;
    const age = time - s.due;
    const fresh = p.bare ? s.fresh : Math.exp(-age / (span * 0.3));
    const grow = out(unit(age / (p.bare ? land * 0.5 : span * 0.012)));
    const foot = grow * (0.6 + 0.4 * fresh);
    const tone: Tone = time >= s.blueFrom || lit(s) ? 'blue' : boxes[tops[s.stack]].key === s.item.id ? 'pink' : 'line';
    const stack = p.stacks[s.stack];
    const x0 = stack.x - SHEET[0] / 2 + GRID.edge;
    const z0 = stack.z + lead[s.stack] - SHEET[2] / 2 + GRID.edge;
    for (const b of s.blocks) {
      const tall = 1 + Math.round(unit(fresh * 0.75 + (b.jit - 0.5) * 0.5) * (LEVELS - 1));
      const slot: [number, number] = [b.w * CELL.x, b.d * CELL.z];
      cells.push({ id: s.item.id, at: [x0 + b.col * CELL.x + slot[0] / 2, level[s.stack], z0 + b.row * CELL.z + slot[1] / 2], size: [(slot[0] - GRID.gap) * foot, tall * STEP * grow, (slot[1] - GRID.gap) * foot], slot, tone });
    }
  }

  return { boxes, strokes, leaders, places, panes, cells, live, ...count };
}

function enter(b: { at: V3; size: V3; yaw: number }, from: V3, along: V3, pad: V3): number | null {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const rel = [from[0] - b.at[0], from[1] - b.at[1] - b.size[1] / 2, from[2] - b.at[2]];
  const p = [rel[0] * c - rel[2] * s, rel[1], rel[0] * s + rel[2] * c];
  const v = [along[0] * c - along[2] * s, along[1], along[0] * s + along[2] * c];
  let near = -Infinity;
  let far = Infinity;
  for (let n = 0; n < 3; n++) {
    const half = b.size[n] / 2 + pad[n];
    if (Math.abs(v[n]) < 1e-9) {
      if (Math.abs(p[n]) > half) return null;
      continue;
    }
    const a = (-half - p[n]) / v[n];
    const z = (half - p[n]) / v[n];
    near = Math.max(near, Math.min(a, z));
    far = Math.min(far, Math.max(a, z));
    if (near > far) return null;
  }
  return near;
}

export function pick(p: Plan, f: Frame, from: V3, along: V3, zoom: number): Hit {
  const least = REACH / zoom;
  let best: { t: number; box: Box } | null = null;
  for (const box of f.boxes) {
    if (box.id === null && box.role !== 'plate') continue;
    const pad = (n: number) => (SMALL.includes(box.role) ? Math.max(0, (least - box.size[n]) / 2) : 0);
    const t = enter(box, from, along, [pad(0), pad(1), pad(2)]);
    if (t !== null && (!best || t < best.t)) best = { t, box };
  }
  let near: { t: number; id: string } | null = null;
  for (const cell of f.cells) {
    const t = enter({ at: cell.at, size: [cell.slot[0], cell.size[1], cell.slot[1]], yaw: 0 }, from, along, [0, 0, 0]);
    if (t !== null && (!near || t < near.t)) near = { t, id: cell.id };
  }
  if (near && (!best || near.t < best.t)) return { id: near.id, stack: null };
  if (!best) return { id: null, stack: null };
  if (best.box.role !== 'plate') return { id: best.box.id, stack: null };
  const z = from[2] + along[2] * best.t;
  return { id: null, stack: p.stacks.reduce((a, s) => (Math.abs(s.z - z) < Math.abs(a.z - z) ? s : a)).key };
}

export const toward = (along: V3): number => (along[2] > 0 ? -1 : 1);

export const reach = (b: Box, side: number): number => side * SLIDE * b.size[2];

export function drawer(b: Box): Box {
  const by = b.slid ?? 0;
  return { ...b, at: [b.at[0], b.at[1], b.at[2] + (Math.sign(by) * (b.size[2] - Math.abs(by))) / 2], size: [b.size[0], b.size[1], Math.abs(by)] };
}

export function cornersOf(b: Box): V3[] {
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const out: V3[] = [];
  for (const y of [0, b.size[1]])
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = (dx * b.size[0]) / 2;
      const z = (dz * b.size[2]) / 2;
      out.push([b.at[0] + x * c + z * s, b.at[1] + y, b.at[2] - x * s + z * c]);
    }
  return out;
}

export type P2 = [number, number];

export interface Slider {
  corners: P2[];
  by: number;
  full: number;
}

function meets(corners: P2[], rect: number[], sides: P2[], way: P2, gap: number): P2 | null {
  let from = -Infinity;
  let until = Infinity;
  for (const [dx, dy] of sides) {
    const long = Math.hypot(dx, dy);
    if (long < 1e-9) continue;
    for (const turn of [1, -1]) {
      const nx = (turn * -dy) / long;
      const ny = (turn * dx) / long;
      const room = Math.max(...corners.map((c) => nx * c[0] + ny * c[1])) - Math.min(nx * rect[0], nx * rect[2]) - Math.min(ny * rect[1], ny * rect[3]) + gap;
      const along = nx * way[0] + ny * way[1];
      if (Math.abs(along) < 1e-9) {
        if (room <= 0) return null;
      } else if (along > 0) until = Math.min(until, room / along);
      else from = Math.max(from, room / along);
    }
  }
  return from < until && Number.isFinite(until) ? [from, until] : null;
}

export function aside(rect: number[], sheets: Slider[], sides: P2[], way: P2, gap: number, cap: number): number {
  let shift = 0;
  for (let pass = 0; pass < 3; pass++) {
    const before = shift;
    for (const s of sheets) {
      const span = meets(s.corners, rect, sides, way, gap);
      if (!span) continue;
      const over = span[1] - s.by;
      const until = s.by > 0 && over > 0 ? s.by + over * Math.min(1, s.by / s.full) : span[1];
      if (shift > span[0] && shift < until) shift = until;
    }
    if (shift === before) break;
  }
  return Math.min(shift, cap);
}

export interface Pad {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function viewQuat(theta: number, phi: number): Quaternion {
  const eye = new Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta));
  return new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(eye, new Vector3(), new Vector3(0, 1, 0)));
}

export function fit(camera: OrthographicCamera, points: Vector3[], theta: number, phi: number, pad: Pad, least = 1, most = Infinity): { target: Vector3; zoom: number } {
  const q = viewQuat(theta, phi);
  const inv = q.clone().invert();
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  let z = 0;
  for (const p of points) {
    const v = p.clone().applyQuaternion(inv);
    x0 = Math.min(x0, v.x);
    x1 = Math.max(x1, v.x);
    y0 = Math.min(y0, v.y);
    y1 = Math.max(y1, v.y);
    z += v.z / points.length;
  }
  const mx = Math.max(1e-3, (x1 - x0) / 2);
  const my = Math.max(1e-3, (y1 - y0) / 2);
  const center = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, z).applyQuaternion(q);
  const w = camera.right - camera.left;
  const h = camera.top - camera.bottom;
  const zoom = Math.max(least, Math.min(most, (w - pad.left - pad.right) / (2 * mx), (h - pad.top - pad.bottom) / (2 * my)));
  const right = new Vector3(1, 0, 0).applyQuaternion(q).multiplyScalar((pad.right - pad.left) / 2 / zoom);
  const up = new Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar((pad.top - pad.bottom) / 2 / zoom);
  return { target: center.add(right).add(up), zoom };
}

export function frameTo(controls: CameraControlsImpl, camera: OrthographicCamera, points: Vector3[], theta: number, phi: number, pad: Pad, smooth: boolean) {
  const { target, zoom } = fit(camera, points, theta, phi, pad);
  void controls.rotateTo(theta, phi, smooth);
  void controls.moveTo(target.x, target.y, target.z, smooth);
  void controls.zoomTo(zoom, smooth);
}

export function homePad(width: number, room = 0): Pad {
  const narrow = width < 520;
  return narrow ? { left: 42, right: 38, top: 24, bottom: 26 + room } : { left: 96, right: 92, top: 14, bottom: 18 + room };
}

export interface Palette {
  dark: boolean;
  background: string;
  foreground: string;
  pink: string;
  blue: string;
  lime: string;
}

const DARK = '(prefers-color-scheme: dark)';

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { dark: window.matchMedia?.(DARK).matches ?? false, background: v('--background'), foreground: v('--foreground'), pink: v('--save'), blue: v('--agent-1'), lime: v('--rule') };
}

export function usePalette(): Palette {
  const [p, setP] = useState(readPalette);
  useEffect(() => {
    const m = window.matchMedia(DARK);
    const on = () => setP(readPalette());
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return p;
}
