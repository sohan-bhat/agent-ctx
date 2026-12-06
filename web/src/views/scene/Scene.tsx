import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import type { Item, Read, RuleBody } from '@/lib/api';
import { headline, useReduced } from '@/lib/utils';
import { plan, usePalette, type Frame, type Tale } from './layout';
import { World, type Anchor, type Probe, type Room, type WorldApi } from './World';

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
  onShow: (id: string) => void;
  onPlate: (key: string) => void;
  onHold: (holding: boolean) => void;
  onReady: () => void;
  play?: Play | null;
  sign?: (agent: string) => ReactNode;
}

export interface Play {
  tale: Tale;
  start: number;
  end: number;
  back: number;
  awake: boolean;
  still: boolean;
  run: number;
  onPlace: (at: number, time: number) => void;
  onEnd: () => void;
}

type Busy = 'press' | 'turn' | 'hover';

const PIXELS = 2.4e6;
const ratio = (w: number, h: number) => Math.round(Math.max(1, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(PIXELS / Math.max(1, w * h)))) * 100) / 100;

const COUNTS = ['sheets', 'blue', 'slabs', 'frames', 'held', 'pins', 'rides', 'flying', 'sweep', 'lit', 'out'] as const;
const CARD = 22;

export default function Scene({ projects, agents, items, reads, time, span, focusKey, selected, panel, inline, label, onSelect, onShow, onPlate, onHold, onReady, play = null, sign }: SceneProps) {
  const palette = usePalette();
  const reduced = useReduced();
  const overlay = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const api = useRef<WorldApi>(null);
  const probe = useRef<Probe | null>(null);
  const [aspect, setAspect] = useState(() => Math.round((innerWidth / Math.max(1, innerHeight * 0.7)) * 20) / 20);
  const [dpr, setDpr] = useState(() => ratio(innerWidth, innerHeight * 0.7));
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const obs = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setAspect(Math.round((r.width / r.height) * 20) / 20);
        setDpr(ratio(r.width, r.height));
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const base = useMemo(() => {
    const one = focusKey && projects.some((p) => p.key === focusKey) ? focusKey : null;
    const mine = one ? items.filter((i) => i.project === one || (i.kind === 'rule' && !i.project)) : items;
    return plan({ projects: one ? projects.filter((p) => p.key === one) : projects, agents, items: mine, reads: one ? reads.filter((r) => mine.some((i) => i.id === r.item)) : reads, aspect, span, tale: play?.tale ?? null });
  }, [projects, agents, items, reads, aspect, span, focusKey, play?.tale]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const order = useMemo(() => new Map([...items].sort((a, b) => a.created - b.created).map((i, n) => [i.id, n])), [items]);
  const [hover, setHover] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [ready, setReady] = useState(false);
  const glide = useRef(0);
  const busy = useRef({ press: false, turn: false, hover: false });
  const down = useRef<[number, number] | null>(null);
  const spot = useRef<[number, number] | null>(null);
  const was = useRef(selected);
  const quiet = useRef(false);
  const told = byId.get(hover ?? live ?? '');
  const held = useRef(false);
  const now = useRef({ hover, selected, inline, onSelect, onShow });
  now.current = { hover, selected, inline, onSelect, onShow };
  held.current = busy.current.press || busy.current.turn || busy.current.hover || selected !== null;
  const loop = useMemo(() => (play ? { start: play.start, end: play.end, back: play.back, awake: play.awake, still: play.still, run: play.run, held, onPlace: play.onPlace, onEnd: play.onEnd } : null), [play?.start, play?.end, play?.back, play?.awake, play?.still, play?.run, play?.onPlace, play?.onEnd]);

  const tell = (part: Busy, on: boolean) => {
    busy.current[part] = on;
    held.current = busy.current.press || busy.current.turn || busy.current.hover || now.current.selected !== null;
    onHold(busy.current.press || busy.current.turn || busy.current.hover);
  };

  const onFrame = (f: Frame) => {
    const el = wrap.current;
    if (!el) return;
    for (const k of COUNTS) if (el.dataset[k] !== String(f[k])) el.dataset[k] = String(f[k]);
    const has = (id: string) => f.boxes.some((b) => b.id === id);
    if (now.current.hover && !has(now.current.hover)) setHover(null);
    if (now.current.selected && !has(now.current.selected)) {
      quiet.current = true;
      now.current.onSelect(null);
    }
  };

  useEffect(() => {
    tell('hover', hover !== null);
  }, [hover]);

  const placeCard = () => {
    const el = card.current;
    const box = wrap.current;
    const at = spot.current;
    if (!el || !box || !at) return;
    const left = Math.min(Math.max(8, at[0] + 14), box.clientWidth - el.offsetWidth - 8);
    el.style.transform = `translate(${left}px, ${Math.max(8, at[1] - el.offsetHeight - 14)}px)`;
    el.dataset.at = `${at[0].toFixed(1)} ${at[1].toFixed(1)}`;
  };

  const moveCard = (x: number, y: number) => {
    spot.current = [x, y];
    placeCard();
  };

  useLayoutEffect(placeCard, [told?.id]);

  const cardRoom = (): Room => {
    if (inline) return { beside: CARD * parseFloat(getComputedStyle(document.documentElement).fontSize) + 28, under: 0 };
    const box = wrap.current?.getBoundingClientRect();
    const sheet = document.querySelector('[data-slot=sheet-content][data-side=bottom]');
    return { beside: 0, under: box && sheet instanceof HTMLElement ? Math.max(0, Math.min(box.height * 0.7, box.bottom - innerHeight + sheet.offsetHeight)) : 0 };
  };

  const openAt = (id: string) => {
    if (!api.current || !api.current.project(id)) return;
    setAnchor(null);
    const token = ++glide.current;
    onSelect(id);
    if (!inline && !api.current.layer(id)) onShow(id);
    requestAnimationFrame(() => {
      if (token !== glide.current || !api.current) return;
      void api.current.focus(id, cardRoom()).then(() => {
        if (token !== glide.current || !api.current) return;
        setAnchor(api.current.anchor(id));
        if (inline) onShow(id);
      });
    });
  };

  const onSlid = (id: string) => {
    if (now.current.inline || now.current.selected !== id) return;
    const token = glide.current;
    now.current.onShow(id);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const under = cardRoom();
        if (token === glide.current && under.under > 0) void api.current?.focus(id, under, true);
      }),
    );
  };

  useEffect(() => {
    if (!selected) {
      setAnchor(null);
      if (was.current && !quiet.current) {
        glide.current++;
        api.current?.back();
      }
    }
    quiet.current = false;
    was.current = selected;
  }, [selected]);

  const close = () => {
    glide.current++;
    setAnchor(null);
    onSelect(null);
    api.current?.back();
  };

  const point = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = wrap.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!(e.target instanceof HTMLCanvasElement) || e.pointerType === 'touch' || e.buttons || selected) return;
    const [x, y] = point(e);
    const id = api.current?.pick(x, y).id ?? null;
    setHover(id);
    if (id) requestAnimationFrame(() => moveCard(x, y));
  };

  const onPress = (e: { target: EventTarget; clientX: number; clientY: number }) => {
    if (!(e.target instanceof HTMLCanvasElement)) return;
    const from = down.current;
    if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return;
    const hit = api.current?.pick(...point(e));
    if (hit?.id) {
      setHover(null);
      openAt(hit.id);
    } else if (hit && hit.stack !== null) onPlate(hit.stack);
    else if (selected) close();
  };

  const step = (dir: string) => {
    const list = (api.current?.spots() ?? []).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    if (!list.length) return;
    const by = dir === 'ArrowRight' || dir === 'ArrowDown' ? 1 : -1;
    const now = list.findIndex((p) => p.id === cursor);
    const { id, x, y } = list[now < 0 ? (by > 0 ? 0 : list.length - 1) : Math.min(list.length - 1, Math.max(0, now + by))];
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

  useEffect(() => {
    if (import.meta.env.MODE !== 'mock') return;
    const w = window as unknown as { __scene?: unknown };
    w.__scene = {
      data: () => ({
        time,
        span,
        focus: focusKey,
        agents,
        projects: projects.map((p) => p.key),
        reads,
        items: items.map((i) => ({ id: i.id, kind: i.kind, project: i.project, agent: i.origin.agent, created: i.created, held: i.held, pinned: i.pinned, status: i.kind === 'rule' ? (i.body as RuleBody).status : null, headline: headline(i) })),
      }),
      drawn: () => probe.current?.drawn() ?? null,
      place: (v: [number, number, number]) => probe.current?.place(v) ?? null,
      extent: () => probe.current?.extent() ?? null,
      info: () => probe.current?.info() ?? null,
      spots: () => api.current?.spots() ?? [],
      pick: (x: number, y: number) => api.current?.pick(x, y) ?? null,
    };
    return () => {
      delete w.__scene;
    };
  });

  return (
    <div
      ref={wrap}
      className={`relative size-full touch-none select-none outline-offset-[-2px] transition-opacity duration-200 focus-visible:outline-2 focus-visible:outline-ring ${ready ? 'opacity-100' : 'opacity-0'}`}
      tabIndex={0}
      role="group"
      aria-roledescription="space"
      aria-label={label}
      data-streams={base.streams}
      data-lanes={base.lanes}
      data-through={base.through}
      data-stacks={base.stacks.length}
      data-bare={play ? '' : undefined}
      data-ready={ready ? '1' : '0'}
      onKeyDown={onKey}
      onPointerDown={(e) => {
        down.current = [e.clientX, e.clientY];
        tell('press', true);
      }}
      onPointerUp={() => tell('press', false)}
      onPointerCancel={() => tell('press', false)}
      onPointerMove={onMove}
      onPointerLeave={() => {
        setHover(null);
        tell('press', false);
      }}
      onClick={onPress}
      onBlur={(e) => {
        if (e.target === e.currentTarget) setHover(null);
      }}
      onWheel={() => tell('press', true)}
    >
      <Canvas orthographic frameloop="demand" flat dpr={dpr} gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }} camera={{ position: [20, 20, 20], zoom: 40, near: 0.1, far: 300 }} aria-hidden>
        <World
          plan={base}
          time={time}
          loop={loop}
          room={play ? (aspect < 1 ? 112 : 96) : 0}
          palette={palette}
          portal={overlay}
          pointing={{ hover, selected }}
          reduced={reduced}
          api={api}
          probe={probe}
          focusKey={focusKey}
          sign={sign}
          onLive={(id, x, y) => {
            setLive(id);
            if (id && !hover) moveCard(x, y);
          }}
          onMove={() => {
            glide.current++;
            setHover(null);
            if (selected) {
              quiet.current = true;
              setAnchor(null);
              onSelect(null);
            }
          }}
          onHold={(holding) => tell('turn', holding)}
          onReady={() => {
            setReady(true);
            onReady();
          }}
          onFrame={onFrame}
          onSlid={onSlid}
        />
      </Canvas>
      <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden />
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden>
        <div
          ref={card}
          className="absolute left-0 top-0 w-max max-w-64 rounded-sm bg-popover px-2.5 py-1.5 text-popover-foreground shadow-md ring-1 ring-foreground/10"
          style={{ visibility: told && !selected ? 'visible' : 'hidden' }}
          data-card
          data-told={told && !selected ? told.id : undefined}
        >
          {told && <p className="line-clamp-1 text-[0.8125rem] font-semibold leading-snug">{headline(told)}</p>}
        </div>
      </div>
      {inline && (
        <Popover
          open={!!selected && !!anchor}
          onOpenChange={(o) => {
            if (!o) close();
          }}
        >
          <PopoverAnchor asChild>
            <div className="pointer-events-none absolute" style={{ left: anchor?.x ?? 0, top: anchor?.y ?? 0, width: Math.max(1, anchor?.w ?? 0), height: Math.max(1, anchor?.h ?? 0) }} />
          </PopoverAnchor>
          {selected && anchor && (
            <PopoverContent
              aria-labelledby="panel-title"
              side={anchor.side}
              align="center"
              sideOffset={anchor.side === 'top' ? 4 : 12}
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
