import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, type ReactNode, type Ref, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls, CameraControlsImpl, Html } from '@react-three/drei';
import { Vector3, type Group, type OrthographicCamera } from 'three';
import { Drawing, type Loop, type Pointing, type Shown } from './Drawing';
import { LINE, aside, at, cornersOf, drawer, fit, frameTo, homePad, pick, reach, toward, viewQuat, type Box, type Frame, type Hit, type P2, type Palette, type Plan, type Role, type Tone, type V3 } from './layout';

export interface Room {
  beside: number;
  under: number;
}

export interface Anchor {
  x: number;
  y: number;
  w: number;
  h: number;
  side: 'top' | 'left' | 'right';
}

export interface WorldApi {
  home: (smooth: boolean) => void;
  focus: (id: string, card: Room, again?: boolean) => Promise<void>;
  back: () => boolean;
  project: (id: string) => [number, number] | null;
  anchor: (id: string) => Anchor | null;
  layer: (id: string) => boolean;
  spots: () => { id: string; x: number; y: number }[];
  pick: (x: number, y: number) => Hit;
  turn: (azimuth: number, polar: number) => void;
  zoom: (factor: number) => void;
}

export interface Probe {
  drawn: () => { time: number; zoom: number; bodies: { id: string | null; role: Role; tone: Tone; x: number; y: number; at: V3; size: V3 }[] };
  place: (v: V3) => [number, number];
  extent: () => { x0: number; y0: number; x1: number; y1: number; w: number; h: number };
  info: () => { calls: number; frames: number; geometries: number };
}

export interface WorldProps {
  plan: Plan;
  time: number;
  loop: Loop | null;
  room: number;
  palette: Palette;
  portal: RefObject<HTMLDivElement | null>;
  pointing: Pointing;
  reduced: boolean;
  api: Ref<WorldApi>;
  probe: Ref<Probe | null>;
  focusKey: string | null;
  sign?: (agent: string) => ReactNode;
  onMove: () => void;
  onHold: (holding: boolean) => void;
  onReady: () => void;
  onLive: (id: string | null, x: number, y: number) => void;
  onFrame: (frame: Frame) => void;
  onSlid: (id: string) => void;
}

const ORDER = ['sheet', 'ride', 'sent', 'lift', 'bar', 'plate'];
const NEAR = 1.3;
const CLEAR = 6;
const SHIFT = { start: 'translate(0, -50%)', end: 'translate(-100%, -50%)', over: 'translate(-50%, -150%)', under: 'translate(-50%, 50%)' };
const PLACE = { start: [0, -0.5], end: [-1, -0.5], over: [-0.5, -1.5], under: [-0.5, 0.5] };
const topOf = (b: Box): V3 => [b.at[0], b.at[1] + b.size[1], b.at[2]];
const rank = (b: Box) => ORDER.indexOf(b.role) * 2 + (b.role === 'bar' && !b.key.endsWith('c') ? 1 : 0);

export function World({ plan, time, loop, room, palette, portal, pointing, reduced, api, probe, focusKey, sign, onMove, onHold, onReady, onLive, onFrame, onSlid }: WorldProps) {
  const controls = useRef<CameraControlsImpl | null>(null);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const shown = useRef<Shown>(null!);
  if (!shown.current) {
    const first = loop ? (loop.still ? loop.end : loop.start) : time;
    shown.current = { frame: at(plan, first), time: first };
  }
  const saved = useRef<string | null>(null);
  const homeZoom = useRef(1);
  const free = useRef(false);
  const viewKey = `${plan.home.theta}|${plan.corners.map((v) => v.toArray().map((n) => n.toFixed(2)).join()).join('|')}`;
  const screen = (v: V3): [number, number] => {
    camera.updateMatrixWorld();
    const p = new Vector3(...v).project(camera);
    return [((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height];
  };
  const ranked = () => [...shown.current.frame.boxes].sort((a, b) => rank(a) - rank(b));
  const find = (id: string) => ranked().find((b) => b.id === id);
  const waiting = useRef<{ id: string; done: () => void } | null>(null);
  const bound = useRef({ least: 0, most: Infinity });
  const spotOf = (b: Box): V3 => {
    if (b.role !== 'sheet') return topOf(b);
    if (b.slid) return topOf(drawer(b));
    const eye = camera.getWorldDirection(new Vector3());
    return [b.at[0] - (Math.sign(eye.x) * b.size[0]) / 2, b.at[1] + b.size[1] / 2, b.at[2] - (Math.sign(eye.z) * b.size[2]) / 2];
  };
  const marked = !!sign;
  const home = useMemo(() => {
    const names = plan.labels.filter((l) => l.kind === 'agent');
    const text = Math.max(0, ...names.map((l) => l.text.length)) * (size.width < 1024 ? 7.4 : 8.4) + (marked ? 26 : 0);
    const up = new Vector3(0, 1, 0).applyQuaternion(viewQuat(plan.home.theta, plan.home.phi));
    const sides = (['in', 'out'] as const).map((side) => {
      const row = names.filter((l) => l.step !== undefined && l.id.startsWith(`${side}:`));
      const rows = Math.max(0, ...row.map((l) => Math.abs(l.step ?? 0)));
      return { rows, gap: rows && row.length > 1 ? Math.abs(new Vector3(...row[1].at).sub(new Vector3(...row[0].at)).dot(up) / ((row[1].step ?? 0) - (row[0].step ?? 0))) : 0 };
    });
    let steps = [0, 0];
    let pad = homePad(size.width, room, text);
    if (sides.some((s) => s.rows))
      for (let turn = 0; turn < 3; turn++) {
        const zoom = fit(camera, plan.corners, plan.home.theta, plan.home.phi, pad).zoom;
        steps = sides.map((s) => (s.rows ? Math.max(0, Math.ceil(LINE - s.gap * zoom)) : 0));
        pad = homePad(size.width, room, text, sides[1].rows * steps[1], sides[0].rows * steps[0]);
      }
    return { pad, in: steps[0], out: steps[1] };
  }, [camera, size.width, size.height, plan, room, marked]);
  const placeHome = (smooth: boolean) => {
    const c = controls.current;
    if (!c) return;
    const pad = home.pad;
    const all = fit(camera, plan.corners, plan.home.theta, plan.home.phi, pad).zoom;
    homeZoom.current = all;
    c.minZoom = all * 0.5;
    c.maxZoom = all * 14;
    frameTo(c, camera, plan.corners, plan.home.theta, plan.home.phi, pad, smooth && !reduced);
  };
  const first = useRef(true);
  const lastFocus = useRef(focusKey);
  useLayoutEffect(() => {
    if (lastFocus.current !== focusKey) free.current = false;
    lastFocus.current = focusKey;
    if (free.current && !first.current) return;
    placeHome(!first.current);
    first.current = false;
  }, [camera, size.width, size.height, viewKey, focusKey, room]);
  useEffect(() => {
    gl.domElement.style.touchAction = 'none';
  }, [gl]);
  const warm = useRef(0);
  useFrame(() => {
    if (warm.current > 1) return;
    warm.current++;
    if (warm.current > 1) onReady();
    else invalidate();
  });
  const plates = useRef(new Map<string, { group: Group | null; text: HTMLSpanElement | null }>());
  const plate = (id: string) => plates.current.get(id) ?? plates.current.set(id, { group: null, text: null }).get(id)!;
  useFrame(() => {
    const out = shown.current.frame.boxes.filter((b) => b.role === 'sheet' && b.slid);
    const lead = out.reduce<Box | null>((a, b) => (a && Math.abs(a.slid!) >= Math.abs(b.slid!) ? a : b), null);
    const side = lead ? Math.sign(lead.slid!) : 0;
    const zero: P2 = lead ? screen([0, 0, 0]) : [0, 0];
    const along = (v: V3): P2 => [screen(v)[0] - zero[0], screen(v)[1] - zero[1]];
    const sides: P2[] = lead ? [along([1, 0, 0]), along([0, 1, 0]), along([0, 0, 1]), [1, 0], [0, 1]] : [];
    const sheets = out.map((b) => ({ corners: cornersOf(b).map(screen), by: side * b.slid!, full: Math.abs(reach(b, 1)) }));
    for (const l of plan.labels) {
      const held = l.kind === 'plate' ? plates.current.get(l.id) : null;
      if (!held?.group) continue;
      let by = 0;
      if (lead && held.text) {
        const [x, y] = screen(l.at);
        const [w, h] = [held.text.offsetWidth, held.text.offsetHeight];
        const [left, top] = [x + PLACE[l.align][0] * w, y + PLACE[l.align][1] * h];
        by = side * aside([left, top, left + w, top + h], sheets, sides, [sides[2][0] * side, sides[2][1] * side], CLEAR, Math.abs(reach(lead, 1)) + 1);
      }
      if (held.group.position.z !== by) held.group.position.z = by;
    }
  }, -1);
  const playing = useRef({ time, at: 0, forward: true });
  useEffect(() => {
    if (playing.current.time === time) return;
    playing.current = { time, at: performance.now(), forward: time > playing.current.time };
    const t = setTimeout(() => onLive(null, 0, 0), 700);
    return () => clearTimeout(t);
  }, [time]);
  useImperativeHandle(
    api,
    () => ({
      home: (smooth) => {
        free.current = false;
        saved.current = null;
        placeHome(smooth);
      },
      focus: async (id, card, again = false) => {
        const c = controls.current;
        const b = find(id);
        if (!c || !b) return;
        if (!saved.current) saved.current = c.toJSON();
        free.current = true;
        const edge = Math.min(size.width, size.height) * 0.08;
        if (b.role !== 'sheet') {
          const grow = Math.max(1.4, Math.max(b.size[0], b.size[2]) * 0.9);
          const points = cornersOf({ ...b, at: [b.at[0], b.at[1] - grow / 2, b.at[2]], size: [b.size[0] + grow * 2, b.size[1] + grow, b.size[2] + grow * 2] }).map((v) => new Vector3(...v));
          const { target, zoom } = fit(camera, points, c.azimuthAngle, c.polarAngle, { left: edge, right: edge, top: edge, bottom: edge });
          const to = Math.max(c.camera.zoom, Math.min(zoom, homeZoom.current * 3.2));
          await Promise.all([c.moveTo(target.x, target.y, target.z, !reduced), c.zoomTo(to, !reduced)]);
          return;
        }
        const side = b.slid ? Math.sign(b.slid) : toward(camera.getWorldDirection(new Vector3()).toArray());
        const rest: Box = { ...b, at: [b.at[0], b.at[1], b.at[2] - (b.slid ?? 0)], slid: 0 };
        const full = reach(rest, side);
        const end: Box = { ...rest, at: [rest.at[0], rest.at[1], rest.at[2] + full], slid: full };
        const pile = shown.current.frame.boxes.filter((o) => o.role === 'sheet' && o.at[0] === rest.at[0] && Math.abs(o.at[2] - (o.slid ?? 0) - rest.at[2]) < 1e-6);
        const low = Math.min(...pile.map((o) => o.at[1]));
        const stack: Box = { ...rest, at: [rest.at[0], low, rest.at[2]], size: [rest.size[0], Math.max(...pile.map((o) => o.at[1] + o.size[1])) - low, rest.size[2]] };
        const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).z * side >= 0;
        const pad = { left: edge + (right ? 0 : card.beside), right: edge + (right ? card.beside : 0), top: edge, bottom: edge + room + card.under };
        const now = c.camera.zoom;
        if (!again) bound.current = { least: now > homeZoom.current * 1.02 ? now : 0, most: Math.min(homeZoom.current, now) * NEAR };
        const both = [...cornersOf(stack), ...cornersOf(end)].map((v) => new Vector3(...v));
        const whole = fit(camera, both, c.azimuthAngle, c.polarAngle, pad).zoom;
        const to = Math.max(bound.current.least, Math.min(whole, bound.current.most));
        const { target } = fit(camera, to > whole * 1.001 ? cornersOf(drawer(end)).map((v) => new Vector3(...v)) : both, c.azimuthAngle, c.polarAngle, pad, to, to);
        const out = new Promise<void>((done) => {
          if (Math.abs(b.slid ?? 0) >= Math.abs(full) - 1e-6) return done();
          waiting.current = { id, done };
          setTimeout(done, 1500);
        });
        await Promise.all([c.moveTo(target.x, target.y, target.z, !reduced), c.zoomTo(to, !reduced), out]);
      },
      back: () => {
        const c = controls.current;
        if (!c || !saved.current) return false;
        c.fromJSON(saved.current, !reduced);
        saved.current = null;
        return true;
      },
      project: (id) => {
        const b = find(id);
        return b ? screen(spotOf(b)) : null;
      },
      anchor: (id) => {
        const b = find(id);
        if (!b) return null;
        if (b.role !== 'sheet' || !b.slid) {
          const [x, y] = screen(spotOf(b));
          return { x, y, w: 0, h: 0, side: 'top' };
        }
        const at = cornersOf(drawer(b)).map(screen);
        const x = Math.min(...at.map((v) => v[0]));
        const y = Math.min(...at.map((v) => v[1]));
        return { x, y, w: Math.max(...at.map((v) => v[0])) - x, h: Math.max(...at.map((v) => v[1])) - y, side: new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).z * b.slid >= 0 ? 'right' : 'left' };
      },
      layer: (id) => find(id)?.role === 'sheet',
      spots: () => {
        const seen = new Set<string>();
        const out: { id: string; x: number; y: number }[] = [];
        for (const b of ranked()) {
          if (!b.id || seen.has(b.id)) continue;
          seen.add(b.id);
          const [x, y] = screen(spotOf(b));
          out.push({ id: b.id, x, y });
        }
        return out;
      },
      pick: (x, y) => {
        camera.updateMatrixWorld();
        const from = new Vector3((x / size.width) * 2 - 1, 1 - (y / size.height) * 2, -1).unproject(camera);
        const along = camera.getWorldDirection(new Vector3());
        return pick(plan, shown.current.frame, from.toArray(), along.toArray(), camera.zoom);
      },
      turn: (azimuth, polar) => {
        const c = controls.current;
        if (!c) return;
        free.current = true;
        void c.rotate(azimuth, polar, !reduced);
      },
      zoom: (factor) => {
        const c = controls.current;
        if (!c) return;
        free.current = true;
        void c.zoomTo(c.camera.zoom * factor, !reduced);
      },
    }),
    [camera, size, plan, reduced, room],
  );
  useImperativeHandle<Probe | null, Probe | null>(
    probe,
    () =>
      import.meta.env.MODE !== 'mock'
        ? null
        : {
            drawn: () => ({
              time: shown.current.time,
              zoom: camera.zoom,
              bodies: shown.current.frame.boxes.map((b) => {
                const [x, y] = screen(topOf(b));
                return { id: b.id, role: b.role, tone: b.tone, x, y, at: b.at, size: b.size };
              }),
            }),
            place: (v) => screen(v),
            extent: () => {
              const at = plan.corners.map((v) => screen(v.toArray()));
              return { x0: Math.min(...at.map((p) => p[0])), y0: Math.min(...at.map((p) => p[1])), x1: Math.max(...at.map((p) => p[0])), y1: Math.max(...at.map((p) => p[1])), w: size.width, h: size.height };
            },
            info: () => ({ calls: gl.info.render.calls, frames: gl.info.render.frame, geometries: gl.info.memory.geometries }),
          },
    [camera, size, plan, gl],
  );
  const portalRef = portal as RefObject<HTMLDivElement>;
  return (
    <>
      <Drawing
        plan={plan}
        time={time}
        palette={palette}
        pointing={pointing}
        reduced={reduced}
        shown={shown}
        loop={loop}
        onSlid={(id) => {
          if (waiting.current?.id === id) {
            waiting.current.done();
            waiting.current = null;
          }
          onSlid(id);
        }}
        onFrame={(f) => {
          onFrame(f);
          if (loop) return;
          const live = f.live;
          if (!live || reduced || !playing.current.forward || performance.now() - playing.current.at > 600) return onLive(null, 0, 0);
          const [x, y] = screen(live.at);
          onLive(live.id, x, y);
        }}
      />
      {plan.labels.map((l) => (
        <group
          key={l.id}
          ref={(g) => {
            if (l.kind === 'plate') plate(l.id).group = g;
          }}
        >
          <Html portal={portalRef} position={l.at} zIndexRange={[20, 0]} pointerEvents="none">
            <span
              ref={(el) => {
                if (l.kind === 'plate') plate(l.id).text = el;
              }}
              data-label={l.kind}
              translate="no"
              className="ctx-label num absolute left-0 top-0 block whitespace-nowrap leading-none"
              style={{ transform: l.step ? `translateY(${l.step * (l.id.startsWith('in:') ? home.in : home.out)}px) ${SHIFT[l.align]}` : SHIFT[l.align] }}
            >
              {l.kind === 'agent' ? sign?.(l.text) : null}
              {l.text}
            </span>
          </Html>
        </group>
      ))}
      <CameraControls
        ref={controls}
        makeDefault
        minPolarAngle={0.2}
        maxPolarAngle={1.35}
        smoothTime={reduced ? 0 : 0.22}
        draggingSmoothTime={0}
        restThreshold={0.04}
        dollyToCursor
        onControlStart={() => {
          free.current = true;
          onHold(true);
          onMove();
        }}
        onControlEnd={() => onHold(false)}
      />
    </>
  );
}
