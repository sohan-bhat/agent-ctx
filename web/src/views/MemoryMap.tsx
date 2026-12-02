import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { GONE, weights, type Weights } from '@/lib/local';
import { count, tokens, useReduced } from '@/lib/utils';
import { EASE, REST, facesOf, gridOf, layerAt, layersOf, marksOf, paint, shapeOf, spotOf, type Face, type Grid, type Layer, type Shape } from './lens';
import { usePalette } from './scene/layout';

interface Drawn {
  faces: Face[];
  grid: Grid;
  shape: Shape;
}

const amount = (chars: number): string => {
  const n = tokens(chars);
  return `${count(n)} ${n === 1 ? 'token' : 'tokens'}`;
};

const are = (chars: number): string => (tokens(chars) === 1 ? 'is' : 'are');

const nameOf = (l: Layer): string => (l.key === REST ? `the ${count(l.names.length)} oldest projects` : l.names[0]);

export default function MemoryMap({ fresh }: { fresh: unknown }) {
  const palette = usePalette();
  const reduced = useReduced();
  const [data, setData] = useState<Weights | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scratch = useRef<HTMLCanvasElement | null>(null);
  const drawn = useRef<Drawn | null>(null);
  const last = useRef<{ at: number; scene: unknown } | null>(null);
  const draws = useRef(0);

  useEffect(() => {
    let live = true;
    weights().then(
      (w) => {
        if (!live) return;
        setData(w);
        setFailed(false);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [fresh]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = (entry?: ResizeObserverEntry) => {
      const dpr = window.devicePixelRatio || 1;
      const exact = entry?.devicePixelContentBoxSize?.[0];
      const rect = el.getBoundingClientRect();
      const sharp = !!exact && Math.abs(exact.inlineSize - rect.width * dpr) < 2 && Math.abs(exact.blockSize - rect.height * dpr) < 2;
      const w = sharp ? exact.inlineSize : Math.round(rect.width * dpr);
      const h = sharp ? exact.blockSize : Math.round(rect.height * dpr);
      setSize((old) => (old && old.w === w && old.h === h && old.dpr === dpr ? old : { w, h, dpr }));
    };
    const watch = new ResizeObserver((entries) => measure(entries[0]));
    try {
      watch.observe(el, { box: 'device-pixel-content-box' });
    } catch {
      watch.observe(el);
    }
    const resized = () => measure();
    window.addEventListener('resize', resized);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', resized);
    };
  }, []);

  const layers = useMemo(() => (data ? layersOf(data) : []), [data]);
  const rules = data?.rules.chars ?? 0;
  const at = Math.max(0, layers.findIndex((l) => l.key === picked));
  const scene = useMemo(() => ({ layers, rules, size, palette }), [layers, rules, size, palette]);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !scene.size || !data) return;
    if (el.width !== scene.size.w) el.width = scene.size.w;
    if (el.height !== scene.size.h) el.height = scene.size.h;
    scratch.current ??= document.createElement('canvas');
    const under = scratch.current;
    const grid = gridOf(scene.size.w, scene.size.h, scene.size.dpr);
    const shape = shapeOf(grid.cols, grid.rows, scene.layers, scene.rules);
    const draw = (was: number, eased: number) => {
      const faces = facesOf(shape, at, was, eased);
      const cells = paint(ctx, under, faces, grid, scene.palette);
      drawn.current = { faces, grid, shape };
      el.dataset.draws = String(++draws.current);
      el.dataset.cells = String(cells);
    };
    const was = last.current && last.current.scene === scene ? last.current.at : at;
    last.current = { at, scene };
    if (reduced || was === at) {
      draw(at, 1);
      return;
    }
    const from = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const k = Math.min(1, Math.max(0, (now - from) / EASE));
      draw(was, 1 - (1 - k) ** 3);
      if (k < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [scene, at, data, reduced]);

  useEffect(() => {
    const w = window as unknown as { __map?: unknown };
    const placed = (at: [number, number] | null) => {
      const d = drawn.current;
      const el = canvas.current;
      if (!d || !el || !at) return null;
      const k = el.getBoundingClientRect().width / el.width;
      return { x: (d.grid.left + at[0] * d.grid.pitch) * k, y: (d.grid.up + at[1] * d.grid.pitch) * k };
    };
    w.__map = {
      ease: EASE,
      spots: () => (drawn.current ? layers.map((l, i) => ({ key: l.key === REST ? 'rest' : l.key, ...placed(spotOf(drawn.current!.shape, i)), tall: drawn.current!.shape.tall[i], share: drawn.current!.shape.shares[i], chars: l.chars })) : []),
      marks: () => {
        const m = drawn.current ? marksOf(drawn.current.shape, at) : null;
        return { blue: placed(m?.blue ?? null), pink: placed(m?.pink ?? null), band: placed(m?.band ?? null) };
      },
      grid: () => drawn.current?.grid ?? null,
      tile: () => drawn.current?.shape.tile ?? 0,
    };
    return () => {
      delete w.__map;
    };
  });

  const hit = (e: MouseEvent<HTMLCanvasElement>): number => {
    const d = drawn.current;
    const el = canvas.current;
    if (!d || !el) return -1;
    const rect = el.getBoundingClientRect();
    const k = el.width / rect.width;
    return layerAt(d.faces, ((e.clientX - rect.left) * k - d.grid.left) / d.grid.pitch, ((e.clientY - rect.top) * k - d.grid.up) / d.grid.pitch);
  };

  const layer = layers[at];
  const stored = data?.projects.filter((p) => p.chars > 0).sort((x, y) => y.newest - x.newest) ?? [];
  return (
    <div className="flex size-full min-h-0 flex-col" data-map={data ? '1' : '0'} data-picked={layer ? (layer.key === REST ? 'rest' : layer.key) : ''} data-layers={layers.length}>
      <div ref={box} id="space" tabIndex={-1} className="relative min-h-0 flex-1 outline-offset-[-2px] outline-ring has-[:focus-visible]:outline-2">
        <canvas
          ref={canvas}
          aria-hidden="true"
          className="absolute inset-0 size-full"
          onClick={(e) => {
            const i = hit(e);
            if (i >= 0) setPicked(layers[i].key);
          }}
          onMouseMove={(e) => e.currentTarget.classList.toggle('cursor-pointer', hit(e) >= 0)}
        />
        {layers.length > 0 && (
          <ToggleGroup type="single" orientation="vertical" value={layer.key} onValueChange={(v) => v && setPicked(v)} className="sr-only" aria-label="Projects in the memory map">
            {layers.map((l) => (
              <ToggleGroupItem key={l.key} value={l.key} onFocus={() => setPicked(l.key)}>
                {nameOf(l)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </div>
      <p role="status" className="min-h-[2.9em] pt-2 text-center text-sm text-pretty sm:min-h-[1.45em]" data-map-line>
        {failed ? (
          GONE
        ) : !data ? (
          ''
        ) : !layer ? (
          'Nothing is stored yet.'
        ) : (
          <>
            About {amount(layer.chars)} {are(layer.chars)} stored for <span translate="no">{nameOf(layer)}</span>
            {layer.key === REST ? '.' : layer.start ? `, and about ${amount(layer.start)} ${are(layer.start)} handed to a new session there at the start.` : ', and nothing is handed to a new session there at the start.'}
          </>
        )}
      </p>
      {data && (
        <div className="sr-only">
          <table className="w-full table-fixed">
            <caption>Tokens in the memory</caption>
            <thead>
              <tr>
                <th scope="col">Project</th>
                <th scope="col">Stored tokens</th>
                <th scope="col">Tokens at the start of a new session</th>
              </tr>
            </thead>
            <tbody>
              {stored.map((p) => (
                <tr key={p.key} data-row={p.key}>
                  <th scope="row" translate="no">
                    {p.name}
                  </th>
                  <td>{count(tokens(p.chars))}</td>
                  <td>{count(tokens(p.start))}</td>
                </tr>
              ))}
              <tr data-row="rules">
                <th scope="row">Active rules for all projects</th>
                <td colSpan={2}>{count(tokens(data.rules.chars))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
