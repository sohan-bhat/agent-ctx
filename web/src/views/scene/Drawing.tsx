import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { BoxGeometry, Color, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type InstancedMesh, type OrthographicCamera } from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { at, cornersOf, type Box, type Frame, type Palette, type Plan, type V3 } from './layout';

export interface Pointing {
  hover: string | null;
  selected: string | null;
  onHover: (id: string | null, x: number, y: number) => void;
  onPress: (id: string) => void;
}

export interface Shown {
  frame: Frame;
  time: number;
}

const WIDTH = 1;
const EDGES = [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7];
const RANK = { soft: 0, mid: 1, line: 2, ink: 3, blue: 4 };
const KINDS = ['gray', 'blue'] as const;
const UP = new Vector3(0, 1, 0);
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const M = new Matrix4();
const Q = new Quaternion();
const P = new Vector3();
const S = new Vector3();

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

function put(mesh: InstancedMesh, i: number, b: Box) {
  Q.setFromAxisAngle(UP, b.yaw);
  P.set(b.at[0], b.at[1] + b.size[1] / 2, b.at[2]);
  S.set(Math.max(b.size[0], 1e-4), Math.max(b.size[1], 1e-4), Math.max(b.size[2], 1e-4));
  mesh.setMatrixAt(i, M.compose(P, Q, S));
}

export function Drawing({ plan, time, span, palette, pointing, reduced, shown, onLive }: { plan: Plan; time: number; span: number; palette: Palette; pointing: Pointing; reduced: boolean; shown: RefObject<Shown>; onLive: (live: Frame['live']) => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const bodies = useRef<Record<(typeof KINDS)[number], InstancedMesh | null>>({ gray: null, blue: null });
  const dots = useRef<InstancedMesh>(null);
  const ids = useRef<Record<(typeof KINDS)[number], (string | null)[]>>({ gray: [], blue: [] });
  const clock = useRef(time);
  const dirty = useRef(true);
  const tones = useMemo(() => {
    const t = (k: number) => tint(palette.background, palette.foreground, k);
    return { soft: t(0.24), mid: t(0.36), line: t(0.52), ink: t(0.84), full: t(1), blue: new Color(palette.blue) };
  }, [palette]);
  const faces = useMemo(() => {
    const face = (c: Color) => new MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const ground = face(new Color(palette.background));
    const side = face(tint(palette.background, palette.foreground, 0.07));
    const front = face(new Color(palette.blue));
    const deep = face(tint(palette.blue, '#000000', 0.24));
    const pale = face(tint(palette.background, palette.blue, 0.3));
    return { gray: [side, side, ground, ground, ground, ground], blue: [deep, deep, pale, pale, front, front], dot: new MeshBasicMaterial({ color: '#ffffff' }) };
  }, [palette]);
  const shapes = useMemo(() => ({ box: new BoxGeometry(1, 1, 1), dot: new PlaneGeometry(1, 1) }), []);
  const wires = useMemo(() => {
    const make = (dash?: [number, number]) => new Wire(new LineMaterial({ linewidth: WIDTH, vertexColors: true, alphaToCoverage: true, ...(dash ? { dashed: true, dashSize: dash[0], gapSize: dash[1] } : {}) }));
    return { solid: make(), lead: make([1.5, 3]), dash: make([2.5, 2.5]) };
  }, []);
  useLayoutEffect(() => () => Object.values(wires).forEach((w) => w.dispose()), [wires]);
  useLayoutEffect(() => {
    dirty.current = true;
    invalidate();
  }, [plan, tones, faces, pointing.hover, pointing.selected, span, time, invalidate]);

  const draw = () => {
    const f = at(plan, clock.current, span);
    shown.current = { frame: f, time: clock.current };
    const { gray, blue } = bodies.current;
    const d = dots.current;
    if (!gray || !blue || !d) return;
    const meshes = { gray, blue };
    for (const w of Object.values(wires)) w.begin();
    for (const s of plan.still) wires.solid.path(s.points, tones[s.tone]);
    for (const s of f.places) wires.dash.path(s.points, tones[s.tone]);
    const lit = (box: Box) => box.id !== null && (box.id === pointing.hover || box.id === pointing.selected);
    const order = [...f.boxes].sort((x, y) => RANK[x.tone] + (lit(x) ? 8 : 0) - RANK[y.tone] - (lit(y) ? 8 : 0));
    ids.current = { gray: [], blue: [] };
    for (const box of order) {
      const kind = box.role === 'lift' || box.role === 'sent' ? 'blue' : 'gray';
      const list = ids.current[kind];
      put(meshes[kind], list.length, box);
      list.push(box.id);
      const c = cornersOf(box);
      const hue = lit(box) && box.tone !== 'blue' ? tones.full : tones[box.tone];
      for (let e = 0; e < EDGES.length; e += 2) {
        if (box.dashed) wires.dash.path([c[EDGES[e]], c[EDGES[e + 1]]], hue);
        else wires.solid.add(c[EDGES[e]], c[EDGES[e + 1]], hue);
      }
    }
    for (const s of f.strokes) wires.solid.path(s.points, tones[s.tone]);
    for (const s of f.leaders) wires.lead.path(s.points, tones[s.tone]);
    f.dots.forEach((dot, i) => {
      P.set(dot.at[0], dot.at[1], dot.at[2]);
      S.set(dot.side, dot.side, 1);
      d.setMatrixAt(i, M.compose(P, FLAT, S));
      d.setColorAt(i, dot.blue ? tones.blue : tones.line);
    });
    for (const kind of KINDS) meshes[kind].count = ids.current[kind].length;
    d.count = f.dots.length;
    for (const mesh of [gray, blue, d]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
    if (d.instanceColor) d.instanceColor.needsUpdate = true;
    for (const w of Object.values(wires)) w.end();
    onLive(f.live);
  };

  useFrame((state, dt) => {
    const gap = time - clock.current;
    if (gap !== 0) {
      clock.current = reduced || Math.abs(gap) < span * 2e-5 ? time : clock.current + gap * (1 - Math.exp(-Math.min(dt, 0.1) / 0.09));
      dirty.current = true;
    }
    wires.lead.object.material.dashScale = camera.zoom;
    wires.dash.object.material.dashScale = camera.zoom;
    if (dirty.current) {
      dirty.current = false;
      draw();
    }
    if (clock.current !== time) state.invalidate();
  }, -1);

  const over = (list: (typeof KINDS)[number]) => ({
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const id = e.instanceId === undefined ? null : ids.current[list][e.instanceId];
      e.stopPropagation();
      pointing.onHover(id ?? null, e.nativeEvent.offsetX, e.nativeEvent.offsetY);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      if (e.intersections.length === 0) pointing.onHover(null, 0, 0);
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      const id = e.instanceId === undefined ? null : ids.current[list][e.instanceId];
      if (!id || e.delta > 6) return;
      e.stopPropagation();
      pointing.onPress(id);
    },
  });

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
          {...over(kind)}
        />
      ))}
      <instancedMesh key={`d${plan.cells}`} ref={dots} args={[shapes.dot, faces.dot, Math.max(1, plan.cells)]} frustumCulled={false} raycast={() => null} />
      <primitive object={wires.solid.object} />
      <primitive object={wires.lead.object} />
      <primitive object={wires.dash.object} />
    </>
  );
}
