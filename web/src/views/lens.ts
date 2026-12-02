import type { Weights } from '@/lib/local';
import type { Palette } from './scene/layout';

export const MOST = 8;
export const REST = '\u0000';
export const EASE = 180;

const SUB = 4;
const THIN = 2.8;
const SEAM = 1.2;
const BAND = 1.2;
const RISE = 0.46;
const PLATE = 1.27;
const GRAY = 0;
const BLUE = 1;
const PINK = 2;

export interface Layer {
  key: string;
  names: string[];
  chars: number;
  start: number;
  own: number;
}

export interface Face {
  points: number[];
  tone: number;
  level: number;
  layer: number;
}

export interface Shape {
  cols: number;
  rows: number;
  a: number;
  b: number;
  cx: number;
  top: number;
  tall: number[];
  shares: number[];
  tile: number;
  slab: number;
  pink: boolean;
}

export interface Grid {
  cols: number;
  rows: number;
  pitch: number;
  left: number;
  up: number;
}

export function layersOf(w: Weights): Layer[] {
  const stored = w.projects.filter((p) => p.chars > 0).sort((x, y) => y.newest - x.newest || y.chars - x.chars || (x.key < y.key ? -1 : 1));
  const one = (p: (typeof stored)[number]): Layer => ({ key: p.key, names: [p.name], chars: p.chars, start: p.start, own: p.own });
  if (stored.length <= MOST) return stored.map(one);
  const rest = stored.slice(MOST - 1);
  return [...stored.slice(0, MOST - 1).map(one), { key: REST, names: rest.map((p) => p.name), chars: rest.reduce((n, p) => n + p.chars, 0), start: 0, own: 0 }];
}

export function gridOf(width: number, height: number, dpr: number): Grid {
  const css = Math.min(9, Math.max(4, Math.floor(Math.min(width / dpr / 150, height / dpr / 92))));
  const pitch = Math.max(2, Math.round(css * dpr));
  const cols = Math.floor(width / pitch);
  const rows = Math.floor(height / pitch);
  return { cols, rows, pitch, left: Math.floor((width - cols * pitch) / 2), up: Math.floor((height - rows * pitch) / 2) };
}

export function shapeOf(cols: number, rows: number, layers: Layer[], rules: number): Shape {
  const n = layers.length;
  const a = Math.min((cols * 0.9) / (2 * PLATE), (rows * 0.88) / 2.03);
  const b = a * RISE;
  const foot = b * PLATE + Math.max(1, a * 0.035);
  const high = n ? Math.min(Math.max(rows * 0.88 - b - foot, a * 0.55), a * 1.5) : 0;
  const thin = n ? Math.min(THIN, high / n) : 0;
  const held = new Set<number>();
  let room = high;
  let weight = layers.reduce((sum, l) => sum + l.chars, 0);
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < n; i++) {
      if (held.has(i) || (weight > 0 && (room * layers[i].chars) / weight >= thin)) continue;
      held.add(i);
      room -= thin;
      weight -= layers[i].chars;
      again = true;
    }
  }
  const each = weight > 0 ? room / weight : 0;
  const tall = layers.map((l, i) => (held.has(i) ? thin : each * l.chars));
  const slab = Math.max(1.2, a * 0.055);
  const part = Math.sqrt((each * rules) / slab);
  return {
    cols,
    rows,
    a,
    b,
    cx: cols / 2,
    top: (rows - (b + tall.reduce((sum, t) => sum + t, 0) + foot)) / 2 + b,
    tall,
    shares: layers.map((l) => (l.chars ? Math.min(1, l.own / l.chars) : 0)),
    tile: rules ? a * Math.min(0.5, Math.max(0.16, part)) : 0,
    slab,
    pink: n > 0,
  };
}

const mix = (from: number, to: number, k: number): number => from + (to - from) * k;
const seamOf = (t: number): number => Math.min(SEAM, t * 0.4);

export function bandOf(s: Shape, layer: number): number {
  const room = s.tall[layer] - seamOf(s.tall[layer]);
  return s.shares[layer] > 0 ? Math.min(room, Math.max(BAND, s.shares[layer] * room)) : 0;
}

export function marksOf(s: Shape, picked: number): { blue: [number, number] | null; pink: [number, number] | null; band: [number, number] | null } {
  const [x, y] = picked < s.tall.length ? spotOf(s, picked) : [0, 0];
  const band = picked < s.tall.length ? bandOf(s, picked) : 0;
  return {
    blue: s.tile ? [s.cx + s.a * 0.6, s.top - s.a * 0.16 - s.slab] : null,
    pink: s.pink ? [s.cx - s.a * 0.72, s.top - s.a * 0.3 - s.slab] : null,
    band: band ? [x, y - s.tall[picked] / 2 + band / 2] : null,
  };
}

export function facesOf(s: Shape, picked: number, was: number, eased: number): Face[] {
  const out: Face[] = [];
  const n = s.tall.length;
  const high = s.tall.reduce((sum, t) => sum + t, 0);
  const lit = (i: number): number => Math.min(1, (i === picked ? eased : 0) + (i === was ? 1 - eased : 0));
  const side = (y0: number, y1: number, tone: number, left: number, right: number, layer: number, a = s.a, b = s.b, cx = s.cx): void => {
    out.push({ points: [cx - a, y0, cx, y0 + b, cx, y1 + b, cx - a, y1], tone, level: left, layer });
    out.push({ points: [cx + a, y0, cx, y0 + b, cx, y1 + b, cx + a, y1], tone, level: right, layer });
  };
  const lid = (y: number, tone: number, level: number, layer: number, a = s.a, b = s.b, cx = s.cx): void => {
    out.push({ points: [cx, y - b, cx + a, y, cx, y + b, cx - a, y], tone, level, layer });
  };
  const base = s.top + high;
  side(base, base + Math.max(1, s.a * 0.035), GRAY, 0.11, 0.07, -1, s.a * PLATE, s.b * PLATE);
  lid(base, GRAY, 0.2, -1, s.a * PLATE, s.b * PLATE);
  let y = base;
  for (let i = n - 1; i >= 0; i--) {
    const t = s.tall[i];
    const glow = lit(i);
    const level = mix(0.56, 0.42, n > 1 ? i / (n - 1) : 0);
    const left = mix(level, 0.9, glow);
    const right = mix(level * 0.72, 0.62, glow);
    const seam = seamOf(t);
    side(y - t, y - seam, GRAY, left, right, i);
    side(y - seam, y, GRAY, 0.05, 0.04, i);
    const band = bandOf(s, i) * glow;
    if (band > 0) side(y - t, y - t + band, BLUE, 1, 0.62, i);
    y -= t;
  }
  if (n) lid(s.top, GRAY, mix(0.62, 0.8, lit(0)), 0);
  const tile = (cx: number, cy: number, a: number, tone: number, layer: number): void => {
    side(cy, cy + s.slab, tone, 0.5, 0.3, layer, a, a * RISE, cx);
    lid(cy, tone, 1, layer, a, a * RISE, cx);
  };
  if (s.tile) tile(s.cx + s.a * 0.6, s.top - s.a * 0.16 - s.slab, s.tile, BLUE, -1);
  if (s.pink) tile(s.cx - s.a * 0.72, s.top - s.a * 0.3 - s.slab, s.a * 0.24, PINK, 0);
  return out;
}

function inside(p: number[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
  }
  return hit;
}

export function layerAt(faces: Face[], x: number, y: number): number {
  for (let i = faces.length - 1; i >= 0; i--) if (inside(faces[i].points, x, y)) return faces[i].layer;
  return -1;
}

export function spotOf(s: Shape, layer: number): [number, number] {
  let y = s.top;
  for (let i = 0; i < layer; i++) y += s.tall[i];
  return [s.cx - s.a * 0.5, y + s.b * 0.5 + s.tall[layer] * 0.5];
}

function bytes(hex: string): [number, number, number] {
  const v = hex.replace('#', '');
  const full = v.length === 3 ? [...v].map((c) => c + c).join('') : v;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

export function paint(ctx: CanvasRenderingContext2D, scratch: HTMLCanvasElement, faces: Face[], g: Grid, palette: Palette): number {
  const wide = g.cols * SUB;
  const tall = g.rows * SUB;
  scratch.width = wide;
  scratch.height = tall;
  const under = scratch.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  if (!under || !wide || !tall) return 0;
  under.setTransform(SUB, 0, 0, SUB, 0, 0);
  for (const f of faces) {
    const v = Math.round(f.level * 255);
    under.fillStyle = f.tone === GRAY ? `rgb(${v},0,0)` : f.tone === BLUE ? `rgb(0,${v},0)` : `rgb(0,0,${v})`;
    under.beginPath();
    for (let i = 0; i < f.points.length; i += 2) under[i ? 'lineTo' : 'moveTo'](f.points[i], f.points[i + 1]);
    under.closePath();
    under.fill();
  }
  const data = under.getImageData(0, 0, wide, tall).data;
  const ground = bytes(palette.background);
  const hues = [bytes(palette.foreground), bytes(palette.blue), bytes(palette.pink)];
  const dot = Math.max(1, Math.round(g.pitch * 0.2));
  const most = g.pitch - Math.max(1, Math.round(g.pitch * 0.12));
  const faint = ground.map((c, k) => Math.round(mix(c, hues[GRAY][k], palette.dark ? 0.08 : 0.13)));
  const cells: { x: number; y: number; size: number; fill: string; glow: boolean }[] = [];
  ctx.fillStyle = `rgb(${faint.join(',')})`;
  ctx.beginPath();
  for (let row = 0; row < g.rows; row++) {
    for (let col = 0; col < g.cols; col++) {
      const sum = [0, 0, 0];
      let cover = 0;
      for (let sy = 0; sy < SUB; sy++) {
        let at = ((row * SUB + sy) * wide + col * SUB) * 4;
        for (let sx = 0; sx < SUB; sx++, at += 4) {
          const alpha = data[at + 3] / 255;
          sum[0] += data[at] * alpha;
          sum[1] += data[at + 1] * alpha;
          sum[2] += data[at + 2] * alpha;
          cover += alpha;
        }
      }
      const x = g.left + col * g.pitch;
      const y = g.up + row * g.pitch;
      if (cover < SUB * SUB * 0.12) {
        ctx.rect(x + ((g.pitch - dot) >> 1), y + ((g.pitch - dot) >> 1), dot, dot);
        continue;
      }
      const parts = sum.map((v) => v / 255 / cover);
      const level = parts[0] + parts[1] + parts[2];
      const size = Math.max(1, Math.min(most, Math.round(g.pitch * (0.22 + 0.86 * level) * (0.55 + (0.45 * cover) / (SUB * SUB)))));
      const fill = ground.map((c, k) => Math.round(Math.min(255, Math.max(0, c + (hues[0][k] - c) * parts[0] + (hues[1][k] - c) * parts[1] + (hues[2][k] - c) * parts[2]))));
      cells.push({ x: x + ((g.pitch - size) >> 1), y: y + ((g.pitch - size) >> 1), size, fill: `rgb(${fill.join(',')})`, glow: palette.dark && parts[1] + parts[2] > 0.55 });
    }
  }
  ctx.fill();
  for (const lit of [false, true]) {
    ctx.shadowBlur = lit ? g.pitch * 1.1 : 0;
    for (const c of cells) {
      if (c.glow !== lit) continue;
      ctx.fillStyle = c.fill;
      if (lit) ctx.shadowColor = c.fill;
      if (c.size < 5) ctx.fillRect(c.x, c.y, c.size, c.size);
      else {
        ctx.beginPath();
        ctx.roundRect(c.x, c.y, c.size, c.size, c.size * 0.18);
        ctx.fill();
      }
    }
  }
  ctx.shadowBlur = 0;
  return cells.length;
}
