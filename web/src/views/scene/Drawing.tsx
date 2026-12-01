import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BoxGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type InstancedMesh, type OrthographicCamera } from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { at, cornersOf, moves, toward, type Box, type Frame, type Palette, type Plan, type V3 } from './layout';

export interface Pointing {
  hover: string | null;
  selected: string | null;
}

export interface Shown {
  frame: Frame;
  time: number;
}

interface Slide {
  side: number;
  from: number;
  to: number;
  at: number;
  span: number;
  rest: boolean;
}

export interface Loop {
  start: number;
  end: number;
  back: number;
  awake: boolean;
  still: boolean;
  run: number;
  held: RefObject<boolean>;
  onPlace: (at: number, time: number) => void;
  onEnd: () => void;
}

const WIDTH = 1;
const OUT = 450;
const BACK = 300;
const EDGES = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
const RANK = { soft: 0, mid: 1, line: 2, ink: 3, full: 4, pink: 5, blue: 6, lime: 7 };
const KINDS = ['gray', 'blue', 'pink'] as const;
const UP = new Vector3(0, 1, 0);
const PANE = 0.72;
const SHADES = [0.5, 0.5, 1, 0.3, 0.74, 0.74];
const UPRIGHT = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
const M = new Matrix4();
const Q = new Quaternion();
const P = new Vector3();
const S = new Vector3();

function shareOf(s: Slide, now: number): number {
  const k = s.span > 0 ? (s.at < 0 ? 0 : Math.min(1, Math.max(0, (now - s.at) / s.span))) : 1;
  return s.from + (s.to - s.from) * (1 - (1 - k) ** 3);
}

function tint(a: string, b: string, k: number): Color {
  return new Color(a).convertLinearToSRGB().lerp(new Color(b).convertLinearToSRGB(), k).convertSRGBToLinear();
}

class Wire {
  readonly object: LineSegments2;
  private size = 0;
  private count = 0;
  private spot = new Float32Array(0);
  private hue = new Float32Array(0);
  private far = new Float32Array(0);

  constructor(material: LineMaterial) {
    this.object = new LineSegments2(new LineSegmentsGeometry(), material);
    this.object.frustumCulled = false;
    this.room(512);
  }

  private room(size: number) {
    const spot = new Float32Array(size * 6);
    const hue = new Float32Array(size * 6);
    const far = new Float32Array(size * 2);
    spot.set(this.spot);
    hue.set(this.hue);
    far.set(this.far);
    const g = new LineSegmentsGeometry();
    g.setPositions(spot);
    g.setColors(hue);
    const d = new InstancedInterleavedBuffer(far, 2, 1);
    g.setAttribute('instanceDistanceStart', new InterleavedBufferAttribute(d, 1, 0));
    g.setAttribute('instanceDistanceEnd', new InterleavedBufferAttribute(d, 1, 1));
    this.object.geometry.dispose();
    this.object.geometry = g;
    this.spot = spot;
    this.hue = hue;
    this.far = far;
    this.size = size;
  }

  begin() {
    this.count = 0;
  }

  add(a: V3, b: V3, c: Color, d0 = 0, d1 = 0) {
    if (this.count === this.size) this.room(this.size * 2);
    const i = this.count * 6;
    this.spot.set(a, i);
    this.spot.set(b, i + 3);
    for (const n of [i, i + 3]) {
      this.hue[n] = c.r;
      this.hue[n + 1] = c.g;
      this.hue[n + 2] = c.b;
    }
    this.far[this.count * 2] = d0;
    this.far[this.count * 2 + 1] = d1;
    this.count++;
  }

  path(points: V3[], c: Color) {
    let d = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const step = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      this.add(a, b, c, d, d + step);
      d += step;
    }
  }

  end() {
    const g = this.object.geometry;
    g.instanceCount = this.count;
    for (const name of ['instanceStart', 'instanceColorStart', 'instanceDistanceStart']) (g.attributes[name] as InterleavedBufferAttribute).data.needsUpdate = true;
  }

  dispose() {
    this.object.geometry.dispose();
  }
}

function put(mesh: InstancedMesh, i: number, at: V3, size: V3, yaw = 0) {
  Q.setFromAxisAngle(UP, yaw);
  P.set(at[0], at[1] + size[1] / 2, at[2]);
  S.set(Math.max(size[0], 1e-4), Math.max(size[1], 1e-4), Math.max(size[2], 1e-4));
  mesh.setMatrixAt(i, M.compose(P, Q, S));
}

function shaded(): BoxGeometry {
  const box = new BoxGeometry(1, 1, 1);
  const hue = new Color();
  const out: number[] = [];
  for (const k of SHADES) {
    hue.setScalar(k).convertSRGBToLinear();
    for (let v = 0; v < 4; v++) out.push(hue.r, hue.g, hue.b);
  }
  box.setAttribute('color', new Float32BufferAttribute(out, 3));
  return box;
}

export function Drawing({ plan, time, palette, pointing, reduced, shown, loop, onFrame, onSlid }: { plan: Plan; time: number; palette: Palette; pointing: Pointing; reduced: boolean; shown: RefObject<Shown>; loop: Loop | null; onFrame: (frame: Frame) => void; onSlid: (id: string) => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const bodies = useRef<Record<(typeof KINDS)[number], InstancedMesh | null>>({ gray: null, blue: null, pink: null });
  const cells = useRef<InstancedMesh>(null);
  const panes = useRef<InstancedMesh>(null);
  const glassAt = useRef<Frame['panes']>([]);
  const first = loop ? (loop.still ? loop.end : loop.start) : time;
  const clock = useRef(first);
  const aim = useRef(first);
  const place = useRef(0);
  const rewind = useRef(false);
  const ran = useRef(loop?.run ?? 0);
  const left = useRef(0);
  const dirty = useRef(true);
  const slides = useRef(new Map<string, Slide>());
  if (!loop) aim.current = time;
  else if (loop.still) {
    aim.current = loop.end;
    rewind.current = false;
  }
  const tones = useMemo(() => {
    const t = (k: number) => tint(palette.background, palette.foreground, k);
    return { soft: t(0.24), mid: t(0.36), line: t(0.52), ink: t(0.84), full: t(1), pink: new Color(palette.pink), blue: new Color(palette.blue), lime: new Color(palette.lime) };
  }, [palette]);
  const faces = useMemo(() => {
    const face = (c: Color) => new MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const ground = face(new Color(palette.background));
    const side = face(tint(palette.background, palette.foreground, 0.07));
    const solid = (hue: string) => [face(tint(hue, '#000000', 0.24)), face(tint(palette.background, hue, 0.3)), face(new Color(hue))].flatMap((m) => [m, m]);
    return { gray: [side, side, ground, ground, ground, ground], blue: solid(palette.blue), pink: solid(palette.pink), cell: new MeshBasicMaterial({ vertexColors: true }), pane: new MeshBasicMaterial({ color: palette.background, transparent: true, opacity: PANE, depthWrite: false, side: DoubleSide }) };
  }, [palette]);
  const shapes = useMemo(() => ({ box: new BoxGeometry(1, 1, 1), cell: shaded(), pane: new PlaneGeometry(1, 1) }), []);
  const wires = useMemo(() => {
    const make = (dash?: [number, number]) => new Wire(new LineMaterial({ linewidth: WIDTH, vertexColors: true, alphaToCoverage: true, ...(dash ? { dashed: true, dashSize: dash[0], gapSize: dash[1] } : {}) }));
    const still = make();
    still.object.renderOrder = -1;
    return { still, solid: make(), lead: make([1.5, 3]), dash: make([2.5, 2.5]) };
  }, []);
  const moving = useMemo(() => [wires.solid, wires.lead, wires.dash], [wires]);
  useLayoutEffect(() => () => Object.values(wires).forEach((w) => w.dispose()), [wires]);
  useLayoutEffect(() => {
    wires.still.begin();
    for (const s of plan.still) wires.still.path(s.points, tones[s.tone]);
    wires.still.end();
  }, [plan, tones, wires]);
  useLayoutEffect(() => {
    const now = performance.now();
    const id = pointing.selected;
    for (const [key, s] of slides.current) if (key !== id && s.to !== 0) slides.current.set(key, { ...s, from: shareOf(s, now), to: 0, at: -1, span: reduced ? 0 : BACK, rest: false });
    const s = id ? slides.current.get(id) : undefined;
    if (id && s?.to !== 1) slides.current.set(id, { side: s?.side ?? toward(camera.getWorldDirection(P).toArray()), from: s ? shareOf(s, now) : 0, to: 1, at: -1, span: reduced ? 0 : OUT, rest: false });
  }, [pointing.selected]);
  useLayoutEffect(() => {
    dirty.current = true;
    invalidate();
  }, [plan, tones, faces, pointing.hover, pointing.selected, time, loop?.still, invalidate]);
  useEffect(() => {
    if (!loop || !loop.awake || loop.still) return;
    const play = loop.end - loop.start;
    const whole = play + loop.back;
    if (ran.current !== loop.run) {
      ran.current = loop.run;
      place.current = play;
      left.current = whole;
    }
    let id = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      if (!loop.held.current && dt > 0) {
        if (dt >= left.current) {
          left.current = 0;
          rewind.current = false;
          aim.current = loop.end;
          dirty.current = true;
          invalidate();
          loop.onEnd();
          return;
        }
        left.current -= dt;
        const from = place.current;
        const to = (from + dt) % whole;
        const k = (to - play) / loop.back;
        const next = to < play ? loop.start + to : loop.end - play * (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2);
        place.current = to;
        rewind.current = to >= play;
        if (to >= play || to < from || moves(plan, aim.current, next)) {
          dirty.current = true;
          invalidate();
        }
        aim.current = next;
        loop.onPlace(to, next - loop.start);
      }
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [loop, plan, invalidate]);

  const draw = () => {
    const now = performance.now();
    for (const s of slides.current.values()) if (s.at < 0) s.at = now;
    const f = at(plan, clock.current, rewind.current, [...slides.current].map(([id, s]) => ({ id, share: s.side * shareOf(s, now) })));
    shown.current = { frame: f, time: clock.current };
    const { gray, blue, pink } = bodies.current;
    const d = cells.current;
    const glass = panes.current;
    if (!gray || !blue || !pink || !d || !glass) return;
    const meshes = { gray, blue, pink };
    const used = { gray: 0, blue: 0, pink: 0 };
    for (const w of moving) w.begin();
    for (const s of f.places) wires.dash.path(s.points, tones[s.tone]);
    const lit = (box: Box) => box.id !== null && (box.id === pointing.hover || box.id === pointing.selected);
    const order = [...f.boxes].sort((x, y) => RANK[x.tone] + (lit(x) ? 8 : 0) - RANK[y.tone] - (lit(y) ? 8 : 0));
    for (const box of order) {
      const kind = box.role === 'lift' || box.role === 'sent' ? 'blue' : box.role === 'ride' ? 'pink' : 'gray';
      put(meshes[kind], used[kind]++, box.at, box.size, box.yaw);
      const c = cornersOf(box);
      const hue = lit(box) && box.tone !== 'lime' ? tones.full : tones[box.tone];
      for (let e = 0; e < EDGES.length; e += 2) {
        if (box.dashed) wires.dash.path([c[EDGES[e]], c[EDGES[e + 1]]], hue);
        else wires.solid.add(c[EDGES[e]], c[EDGES[e + 1]], hue);
      }
    }
    for (const s of f.strokes) wires.solid.path(s.points, tones[s.tone]);
    for (const s of f.leaders) wires.lead.path(s.points, tones[s.tone]);
    f.cells.forEach((cell, i) => {
      put(d, i, cell.at, cell.size);
      d.setColorAt(i, tones[cell.tone]);
    });
    glassAt.current = f.panes;
    for (const kind of KINDS) meshes[kind].count = used[kind];
    d.count = f.cells.length;
    for (const mesh of [gray, blue, pink, d]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
    if (d.instanceColor) d.instanceColor.needsUpdate = true;
    for (const w of moving) w.end();
    onFrame(f);
    for (const [id, s] of slides.current) {
      if (s.rest || now - s.at < s.span) continue;
      if (s.to === 0) slides.current.delete(id);
      else {
        s.rest = true;
        onSlid(id);
      }
    }
  };

  useFrame((state, dt) => {
    const gap = aim.current - clock.current;
    if (gap !== 0) {
      clock.current = loop || reduced || Math.abs(gap) < plan.span * 2e-5 ? aim.current : clock.current + gap * (1 - Math.exp(-Math.min(dt, 0.1) / 0.09));
      dirty.current = true;
    }
    wires.lead.object.material.dashScale = camera.zoom;
    wires.dash.object.material.dashScale = camera.zoom;
    let sliding = false;
    for (const s of slides.current.values()) if (!s.rest) sliding = true;
    if (dirty.current || sliding) {
      dirty.current = false;
      draw();
    }
    const glass = panes.current;
    if (glass) {
      const away = Math.sign(camera.getWorldDirection(P).x) || 1;
      glassAt.current.forEach((pane, i) => {
        P.set(pane.at[0] + away * pane.thick, pane.at[1], pane.at[2]);
        S.set(pane.size[0], pane.size[1], 1);
        glass.setMatrixAt(i, M.compose(P, UPRIGHT, S));
      });
      glass.count = glassAt.current.length;
      glass.instanceMatrix.needsUpdate = true;
      glass.boundingSphere = null;
    }
    for (const s of slides.current.values()) if (!s.rest) state.invalidate();
    if (clock.current !== aim.current) state.invalidate();
  }, -1);

  return (
    <>
      {KINDS.map((kind) => (
        <instancedMesh
          key={`${kind}${plan.limit}`}
          ref={(mesh) => {
            bodies.current[kind] = mesh;
          }}
          args={[shapes.box, faces[kind], plan.limit]}
          frustumCulled={false}
        />
      ))}
      <instancedMesh key={`c${plan.cells}`} ref={cells} args={[shapes.cell, faces.cell, Math.max(1, plan.cells)]} frustumCulled={false} />
      <instancedMesh key={`g${plan.gates.length}`} ref={panes} args={[shapes.pane, faces.pane, Math.max(1, plan.gates.length)]} frustumCulled={false} />
      <primitive object={wires.still.object} />
      <primitive object={wires.solid.object} />
      <primitive object={wires.lead.object} />
      <primitive object={wires.dash.object} />
    </>
  );
}
