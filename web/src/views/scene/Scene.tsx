import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import type { Item, Read } from '@/lib/api';
import { headline, useReduced } from '@/lib/utils';
import { at, plan, usePalette } from './layout';
import { World, type WorldApi } from './World';

export interface SceneProps {
  projects: { key: string; name: string }[];
  agents: string[];
  items: Item[];
  reads: Read[];
  time: number;
  span: number;
  focusKey: string | null;
  selected: string | null;
  panel: ReactNode;
  inline: boolean;
  label: string;
  onSelect: (id: string | null) => void;
  onPlate: (key: string) => void;
  onHold: (holding: boolean) => void;
  onReady: () => void;
}

export default function Scene({ projects, agents, items, reads, time, span, focusKey, selected, panel, inline, label, onSelect, onHold, onReady }: SceneProps) {
  const palette = usePalette();
  const reduced = useReduced();
  const overlay = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const api = useRef<WorldApi>(null);
  const [aspect, setAspect] = useState(() => Math.round((innerWidth / Math.max(1, innerHeight * 0.7)) * 20) / 20);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const obs = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setAspect(Math.round((r.width / r.height) * 20) / 20);
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const base = useMemo(() => {
    const one = focusKey && projects.some((p) => p.key === focusKey) ? focusKey : null;
    const mine = one ? items.filter((i) => i.project === one || (i.kind === 'rule' && !i.project)) : items;
    return plan({ projects: one ? projects.filter((p) => p.key === one) : projects, agents, items: mine, reads: one ? reads.filter((r) => mine.some((i) => i.id === r.item)) : reads, aspect, span });
  }, [projects, agents, items, reads, aspect, span, focusKey]);
  const view = useMemo(() => at(base, time, span), [base, time, span]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const seen = useMemo(() => new Set(view.boxes.map((b) => b.id)), [view]);
  const [hover, setHover] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<[number, number] | null>(null);
  const [ready, setReady] = useState(false);
  const glide = useRef(0);

  const moveCard = (x: number, y: number) => {
    const el = card.current;
    const box = wrap.current;
    if (!el || !box) return;
    const left = Math.min(Math.max(8, x + 14), box.clientWidth - el.offsetWidth - 8);
    el.style.transform = `translate(${left}px, ${Math.max(8, y - el.offsetHeight - 14)}px)`;
  };

  const openAt = (id: string) => {
    if (!api.current || !seen.has(id)) return;
    setAnchor(null);
    const token = ++glide.current;
    onSelect(id);
    void api.current.focus(id).then(() => {
      if (token !== glide.current || !api.current) return;
      setAnchor(api.current.project(id));
    });
  };

  useEffect(() => {
    if (!selected) {
      setAnchor(null);
      return;
    }
    if (!seen.has(selected)) onSelect(null);
  }, [selected, seen, onSelect]);

  useEffect(() => {
    if (hover && !seen.has(hover)) setHover(null);
  }, [hover, seen]);

  const pointing = {
    hover,
    selected,
    onHover: (id: string | null, x: number, y: number) => {
      if (selected) return;
      setHover(id);
      if (id) requestAnimationFrame(() => moveCard(x, y));
    },
    onPress: (id: string) => {
      setHover(null);
      openAt(id);
    },
  };

  const close = () => {
    glide.current++;
    setAnchor(null);
    onSelect(null);
    api.current?.back();
  };

  const step = (dir: string) => {
    const list = api.current?.spots() ?? [];
    if (!list.length) return;
    const cur = list.find((p) => p.id === cursor);
    let best = cur ? null : list[0];
    let score = Infinity;
    for (const p of cur ? list : []) {
      if (p.id === cur!.id) continue;
      const dx = p.x - cur!.x;
      const dy = p.y - cur!.y;
      const along = dir === 'ArrowRight' ? dx : dir === 'ArrowLeft' ? -dx : dir === 'ArrowDown' ? dy : -dy;
      const across = dir === 'ArrowRight' || dir === 'ArrowLeft' ? Math.abs(dy) : Math.abs(dx);
      if (along <= 2) continue;
      const s = along + across * 2;
      if (s < score) {
        score = s;
        best = p;
      }
    }
    if (!best) return;
    const { id, x, y } = best;
    setCursor(id);
    setHover(id);
    requestAnimationFrame(() => moveCard(x, y));
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const k = e.key;
    if (k.startsWith('Arrow')) {
      e.preventDefault();
      if (e.shiftKey) {
        const turn = Math.PI / 12;
        api.current?.turn(k === 'ArrowLeft' ? -turn : k === 'ArrowRight' ? turn : 0, k === 'ArrowUp' ? -turn / 2 : k === 'ArrowDown' ? turn / 2 : 0);
      } else step(k);
    } else if ((k === 'Enter' || k === ' ') && cursor) {
      e.preventDefault();
      setHover(null);
      openAt(cursor);
    } else if (k === '+' || k === '=') api.current?.zoom(1.25);
    else if (k === '-' || k === '_') api.current?.zoom(0.8);
    else if (k === 'Home') {
      e.preventDefault();
      api.current?.home(true);
    } else if (k === 'Escape') {
      setHover(null);
      setCursor(null);
      if (selected) close();
      else api.current?.home(true);
    }
  };

  const told = byId.get(hover ?? live ?? '');

  return (
    <div
      ref={wrap}
      className={`relative size-full touch-none select-none outline-offset-[-2px] transition-opacity duration-200 focus-visible:outline-2 focus-visible:outline-ring ${ready ? 'opacity-100' : 'opacity-0'}`}
      tabIndex={0}
      role="group"
      aria-roledescription="space"
      aria-label={label}
      data-sheets={view.sheets}
      data-rides={view.rides}
      data-pulls={view.pulls}
      data-ready={ready ? '1' : '0'}
      onKeyDown={onKey}
      onPointerDown={() => onHold(true)}
      onPointerUp={() => onHold(false)}
      onPointerCancel={() => onHold(false)}
      onPointerLeave={() => {
        setHover(null);
        onHold(false);
      }}
      onWheel={() => onHold(true)}
    >
      <Canvas
        orthographic
        frameloop="demand"
        flat
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        camera={{ position: [20, 20, 20], zoom: 40, near: 0.1, far: 300 }}
        aria-hidden
        onPointerMissed={() => {
          if (selected) close();
        }}
      >
        <World
          plan={base}
          time={time}
          span={span}
          palette={palette}
          portal={overlay}
          pointing={pointing}
          reduced={reduced}
          api={api}
          focusKey={focusKey}
          onLive={(id, x, y) => {
            setLive(id);
            if (id && !hover) moveCard(x, y);
          }}
          onMove={() => {
            glide.current++;
            setHover(null);
            if (selected) {
              setAnchor(null);
              onSelect(null);
            }
          }}
          onHold={onHold}
          onReady={() => {
            setReady(true);
            onReady();
          }}
        />
      </Canvas>
      <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />
      <div
        ref={card}
        className="pointer-events-none absolute left-0 top-0 z-30 w-max max-w-64 rounded-sm bg-popover px-2.5 py-1.5 text-popover-foreground shadow-md ring-1 ring-foreground/10"
        style={{ visibility: told && !selected ? 'visible' : 'hidden' }}
        aria-hidden
      >
        {told && <p className="line-clamp-1 text-[0.8125rem] font-semibold leading-snug">{headline(told)}</p>}
      </div>
      {inline && (
        <Popover
          open={!!selected && !!anchor}
          onOpenChange={(o) => {
            if (!o) close();
          }}
        >
          <PopoverAnchor asChild>
            <div className="pointer-events-none absolute size-px" style={{ left: anchor?.[0] ?? 0, top: anchor?.[1] ?? 0 }} />
          </PopoverAnchor>
          {selected && anchor && (
            <PopoverContent
              aria-labelledby="panel-title"
              side="top"
              align="center"
              collisionPadding={12}
              className="w-[22rem] gap-3 p-3.5 text-sm"
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                const el = e.currentTarget as HTMLElement | null;
                (el?.querySelector('button') ?? el)?.focus({ preventScroll: true });
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                wrap.current?.focus({ preventScroll: true });
              }}
            >
              {panel}
            </PopoverContent>
          )}
        </Popover>
      )}
    </div>
  );
}
