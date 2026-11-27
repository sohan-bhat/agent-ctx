import { useEffect, useImperativeHandle, useLayoutEffect, useRef, type Ref, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls, CameraControlsImpl, Html } from '@react-three/drei';
import { Vector3, type OrthographicCamera } from 'three';
import { Drawing, type Pointing, type Shown } from './Drawing';
import { at, cornersOf, fit, frameTo, homePad, type Box, type Palette, type Plan, type V3 } from './layout';

export interface WorldApi {
  home: (smooth: boolean) => void;
  focus: (id: string) => Promise<void>;
  back: () => boolean;
  project: (id: string) => [number, number] | null;
  spots: () => { id: string; x: number; y: number }[];
  turn: (azimuth: number, polar: number) => void;
  zoom: (factor: number) => void;
}

export interface WorldProps {
  plan: Plan;
  time: number;
  span: number;
  palette: Palette;
  portal: RefObject<HTMLDivElement | null>;
  pointing: Pointing;
  reduced: boolean;
  api: Ref<WorldApi>;
  focusKey: string | null;
  onMove: () => void;
  onHold: (holding: boolean) => void;
  onReady: () => void;
  onLive: (id: string | null, x: number, y: number) => void;
}

const ORDER = ['sheet', 'ride', 'sent', 'lift', 'bar', 'plate'];
const SHIFT = { start: 'translate(0, -50%)', end: 'translate(-100%, -50%)', over: 'translate(-50%, -150%)', under: 'translate(-50%, 50%)' };
const topOf = (b: Box): V3 => [b.at[0], b.at[1] + b.size[1], b.at[2]];

export function World({ plan, time, span, palette, portal, pointing, reduced, api, focusKey, onMove, onHold, onReady, onLive }: WorldProps) {
  const controls = useRef<CameraControlsImpl | null>(null);
  const camera = useThree((s) => s.camera) as OrthographicCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const shown = useRef<Shown>(null!);
  if (!shown.current) shown.current = { frame: at(plan, time, span), time };
  const saved = useRef<string | null>(null);
  const homeZoom = useRef(1);
  const free = useRef(false);
  const viewKey = `${plan.home.theta}|${plan.corners.map((v) => v.toArray().map((n) => n.toFixed(2)).join()).join('|')}`;
  const screen = (v: V3): [number, number] => {
    camera.updateMatrixWorld();
    const p = new Vector3(...v).project(camera);
    return [((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height];
  };
  const find = (id: string) => [...shown.current.frame.boxes].sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role)).find((b) => b.id === id);
  const placeHome = (smooth: boolean) => {
    const c = controls.current;
    if (!c) return;
    const pad = homePad(size.width);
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
  }, [camera, size.width, size.height, viewKey, focusKey]);
  useEffect(() => {
    gl.domElement.style.touchAction = 'none';
  }, [gl]);
  const warm = useRef(0);
  useFrame(() => {
    if (warm.current > 3) return;
    warm.current++;
    if (warm.current > 3) onReady();
    else invalidate();
  });
  const playing = useRef({ time, at: 0 });
  useEffect(() => {
    if (playing.current.time === time) return;
    playing.current = { time, at: performance.now() };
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
      focus: async (id) => {
        const c = controls.current;
        const b = find(id);
        if (!c || !b) return;
        if (!saved.current) saved.current = c.toJSON();
        free.current = true;
        const grow = Math.max(1.4, Math.max(b.size[0], b.size[2]) * 0.9);
        const points = cornersOf({ ...b, at: [b.at[0], b.at[1] - grow / 2, b.at[2]], size: [b.size[0] + grow * 2, b.size[1] + grow, b.size[2] + grow * 2] }).map((v) => new Vector3(...v));
        const pad = Math.min(size.width, size.height) * 0.08;
        const { target, zoom } = fit(camera, points, c.azimuthAngle, c.polarAngle, { left: pad, right: pad, top: pad, bottom: pad });
        const to = Math.max(c.camera.zoom, Math.min(zoom, homeZoom.current * 3.2));
        await Promise.all([c.moveTo(target.x, target.y, target.z, !reduced), c.zoomTo(to, !reduced)]);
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
        return b ? screen(topOf(b)) : null;
      },
      spots: () => {
        const seen = new Set<string>();
        const out: { id: string; x: number; y: number }[] = [];
        for (const b of [...shown.current.frame.boxes].sort((a, c) => ORDER.indexOf(a.role) - ORDER.indexOf(c.role))) {
          if (!b.id || seen.has(b.id)) continue;
          seen.add(b.id);
          const [x, y] = screen(topOf(b));
          out.push({ id: b.id, x, y });
        }
        return out;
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
    [camera, size, plan, reduced],
  );
  const portalRef = portal as RefObject<HTMLDivElement>;
  return (
    <>
      <Drawing
        plan={plan}
        time={time}
        span={span}
        palette={palette}
        pointing={pointing}
        reduced={reduced}
        shown={shown}
        onLive={(live) => {
          if (!live || reduced || performance.now() - playing.current.at > 600) return onLive(null, 0, 0);
          const [x, y] = screen(live.at);
          onLive(live.id, x, y);
        }}
      />
      {plan.labels.map((l) => (
        <Html key={l.id} portal={portalRef} position={l.at} zIndexRange={[20, 0]} pointerEvents="none">
          <span data-label={l.kind} translate="no" className="ctx-label num absolute left-0 top-0 block whitespace-nowrap leading-none" style={{ transform: SHIFT[l.align] }}>
            {l.text}
          </span>
        </Html>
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
