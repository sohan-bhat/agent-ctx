import {
  createContext,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CartesianGrid,
  DefaultZIndexes,
  Dot,
  Label,
  Line,
  LineChart,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  XAxis,
  YAxis,
  ZIndexLayer,
} from "recharts";
import { ChartContainer } from "@/components/ui/chart";

export type Source = {
  name: string;
  finished: number[];
  tokens: number | null;
  efficiency: number;
  points: number[][];
};
type Spot = { line: number; at: number };
type Place = { x: number; y: number };
type Room = { top: number; right: number; bottom: number; left: number };
type Seat = {
  left: number;
  top: number;
  wide: number;
  tall: number;
  rows: string[];
  end: boolean;
};

const LOOKS = [
  { color: "var(--agent-1)", ink: "var(--foreground)", width: 2.8 },
  { color: "var(--muted-foreground)", ink: "var(--muted-foreground)", width: 1.9 },
  {
    color: "var(--muted-foreground)",
    ink: "var(--muted-foreground)",
    width: 1.9,
    dash: "2.5 5",
  },
];
const CONFIG = Object.fromEntries(
  LOOKS.map((look, line) => [`line-${line}`, { color: look.color }]),
);
const NEAR = 8;
const LIFT = 6;
const ROW = 4 / 3;
const COMPACT = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumSignificantDigits: 3,
});
const compact = (n: number) => COMPACT.format(n);
const Picked = createContext<Spot | null>(null);

function rungs(most: number, parts: number) {
  const unit = 10 ** Math.floor(Math.log10(most / parts));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * unit).find((s) => most / s <= parts) ??
    most;
  return Array.from({ length: Math.floor(most / step) + 1 }, (_, i) => i * step);
}

function seat(
  sources: Source[],
  places: Place[][],
  plot: { x: number; y: number; width: number; height: number },
  size: number,
  room: Room,
) {
  const row = size * ROW;
  const drawn = places.flatMap((line, of) =>
    line.flatMap((p, k) => {
      const from = line[k - 1] ?? p;
      const parts = Math.max(1, Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 3));
      return Array.from({ length: parts }, (_, i) => ({
        x: from.x + ((p.x - from.x) * (i + 1)) / parts,
        y: from.y + ((p.y - from.y) * (i + 1)) / parts,
        of,
      }));
    }),
  );
  const within = (box: Seat, by: number, line: number) =>
    drawn.filter(
      (p) =>
        p.of !== line &&
        p.x > box.left - by &&
        p.x < box.left + box.wide + by &&
        p.y > box.top - by &&
        p.y < box.top + box.tall + by,
    ).length;
  const tries = sources.map((source, line) => {
    const end = places[line][places[line].length - 1];
    const words = source.name.split(" ");
    const halves = words
      .slice(1)
      .map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")])
      .sort(
        (a, z) =>
          Math.max(a[0].length, a[1].length) - Math.max(z[0].length, z[1].length),
      );
    const forms = [[source.name], ...halves.slice(0, 1)].map((rows) => {
      const wide = Math.max(...rows.map((text) => text.length)) * size * 0.6;
      const tall = rows.length * row;
      const right = end.x + NEAR;
      const left = end.x - NEAR - wide;
      const above = end.y - LIFT - tall;
      const below = end.y + LIFT;
      const fit = (at: { left: number; top: number; end: boolean }) => ({
        ...at,
        wide,
        tall,
        rows,
      });
      return {
        near: [
          { left: right, top: end.y - tall / 2, end: false },
          { left: end.x - wide, top: above, end: true },
          { left: right, top: end.y - tall - 1, end: false },
          { left: end.x - wide / 2, top: above, end: true },
          { left: right, top: end.y + 1, end: false },
          { left: end.x - wide, top: below, end: true },
          { left: end.x - wide / 2, top: below, end: true },
          { left, top: end.y - tall - 1, end: true },
          { left, top: end.y - tall / 2, end: true },
          { left, top: end.y + 1, end: true },
          { left: end.x - wide, top: above - 11, end: true },
          { left: end.x - wide, top: below + 11, end: true },
          { left: end.x - wide, top: above - row - 1, end: true },
          { left: end.x - wide, top: below + row + 1, end: true },
          { left: end.x, top: above, end: false },
          { left: end.x, top: below, end: false },
        ].map(fit),
        far: [
          { left: end.x - wide / 4, top: below + row + 1, end: false },
          { left: end.x - (wide * 3) / 4, top: below + row + 1, end: false },
          { left: end.x - wide / 4, top: above - row - 1, end: false },
          { left: end.x - (wide * 3) / 4, top: above - row - 1, end: false },
        ].map(fit),
      };
    });
    return [
      ...forms.flatMap((form) => form.near),
      ...forms.flatMap((form) => form.far),
    ]
      .map((box, order) => ({
        box,
        cost:
          order / 20 +
          (box.left < plot.x + 2 ||
          box.left + box.wide > plot.x + plot.width + room.right ||
          box.top < plot.y - room.top ||
          box.top + box.tall > plot.y + plot.height - 2
            ? 1000
            : 0) +
          Math.min(within(box, 5, -1), 1) * 100 +
          within(box, 14, line) / 30,
      }))
      .sort((a, z) => a.cost - z.cost);
  });
  const clash = (a: Seat, z: Seat) =>
    a.left < z.left + z.wide + 4 &&
    z.left < a.left + a.wide + 4 &&
    a.top < z.top + z.tall + 1 &&
    z.top < a.top + a.tall + 1;
  let best: { seats: Seat[]; cost: number } = { seats: [], cost: Infinity };
  const walk = (seats: Seat[], cost: number) => {
    if (cost >= best.cost) return;
    if (seats.length === tries.length) {
      best = { seats, cost };
      return;
    }
    for (const next of tries[seats.length])
      walk(
        [...seats, next.box],
        cost + next.cost + seats.filter((s) => clash(s, next.box)).length * 1000,
      );
  };
  walk([], 0);
  return best.seats;
}

function Active({ places }: { places: Place[][] }) {
  const spot = useContext(Picked);
  const at = spot && places[spot.line]?.[spot.at];
  if (!spot || !at) return null;
  return (
    <Dot
      data-site="spot"
      cx={at.x}
      cy={at.y}
      r={6}
      fill={LOOKS[spot.line].color}
      stroke="var(--background)"
      strokeWidth={2}
    />
  );
}

function Marks({
  sources,
  share,
  size,
  room,
}: {
  sources: Source[];
  share: RefObject<Place[][]>;
  size: number;
  room: Room;
}) {
  const plot = usePlotArea();
  const x = useXAxisScale();
  const y = useYAxisScale();
  const places = useMemo(
    () =>
      plot && x && y
        ? sources.map((s) =>
            s.points.map(([tokens, done]) => ({
              x: x(tokens) ?? 0,
              y: y(done) ?? 0,
            })),
          )
        : [],
    [plot, x, y, sources],
  );
  useLayoutEffect(() => {
    share.current = places;
  }, [share, places]);
  if (!plot || !places.length) return null;
  return (
    <>
      <ZIndexLayer zIndex={DefaultZIndexes.label}>
        {seat(sources, places, plot, size, room).map((box, line) => (
          <text
            key={sources[line].name}
            data-site="name"
            data-line={line}
            textAnchor={box.end ? "end" : "start"}
            style={{ fill: LOOKS[line].ink }}
          >
            {box.rows.map((row, i) => (
              <tspan
                key={`${i} ${row}`}
                x={box.end ? box.left + box.wide : box.left}
                y={box.top + size * ROW * i + size}
              >
                {row}
              </tspan>
            ))}
          </text>
        ))}
      </ZIndexLayer>
      <ZIndexLayer zIndex={DefaultZIndexes.activeDot}>
        <Active places={places} />
      </ZIndexLayer>
    </>
  );
}

function Chart({
  sources,
  share,
}: {
  sources: Source[];
  share: RefObject<Place[][]>;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(12);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => setSize(parseFloat(getComputedStyle(el).fontSize) || 12);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const ends = sources.map((s) => s.points[s.points.length - 1]);
  const most = Math.max(...ends.map((end) => end[0]));
  const total = Math.max(...sources.map((s) => s.finished[1]));
  const ticks = rungs(most, 6);
  const edge = ticks[ticks.length - 1];
  const room = {
    top: ends.some((end) => end[1] >= total * 0.9)
      ? LIFT + size * ROW + 4
      : Math.ceil((size * ROW) / 2) + 3,
    right: edge > most * 0.94 ? Math.ceil(compact(edge).length * size * 0.3) : NEAR,
    bottom: 0,
    left: 0,
  };
  return (
    <ChartContainer ref={box} config={CONFIG} className="site-chart num" aria-hidden>
      <LineChart margin={room} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis
          type="number"
          dataKey="tokens"
          domain={[0, most]}
          ticks={ticks}
          tickFormatter={compact}
          interval={0}
          tickLine={false}
          tickSize={0}
          tickMargin={8}
          axisLine={{ stroke: "var(--input)" }}
          height={Math.round(size * 2.4 + 13)}
        >
          <Label
            content={({ viewBox }) =>
              viewBox && "width" in viewBox ? (
                <text
                  x={viewBox.x + viewBox.width}
                  y={viewBox.y + viewBox.height - size * 0.3 - 3}
                  textAnchor="end"
                >
                  tokens used
                </text>
              ) : null
            }
          />
        </XAxis>
        <YAxis
          type="number"
          dataKey="done"
          domain={[0, total]}
          ticks={total % 4 ? rungs(total, 6) : [0, 1, 2, 3, 4].map((i) => (total * i) / 4)}
          interval={0}
          tickLine={false}
          tickSize={0}
          tickMargin={8}
          axisLine={false}
          width={Math.ceil(String(total).length * size * 0.6) + 8}
        />
        {sources.map((source, line) => (
          <Line
            key={source.name}
            data={source.points.map(([tokens, done]) => ({ tokens, done }))}
            dataKey="done"
            name={source.name}
            type="monotone"
            data-site="curve"
            data-line={line}
            stroke={`var(--color-line-${line})`}
            strokeWidth={LOOKS[line].width}
            strokeDasharray={LOOKS[line].dash}
            strokeLinecap="round"
            isAnimationActive={false}
            activeDot={false}
            dot={({ cx, cy, index }) => (
              <Dot
                key={index}
                data-site="point"
                data-line={line}
                data-at={index}
                cx={cx}
                cy={cy}
                r={2.8}
                fill={`var(--color-line-${line})`}
              />
            )}
          />
        ))}
        <Marks sources={sources} share={share} size={size} room={room} />
      </LineChart>
    </ChartContainer>
  );
}

export default function Graph({ sources }: { sources: Source[] }) {
  const [spot, setSpot] = useState<Spot | null>(null);
  const places = useRef<Place[][]>([]);
  const chart = useMemo(
    () => <Chart sources={sources} share={places} />,
    [sources],
  );
  const pick = (next: Spot | null) =>
    setSpot((was) =>
      was?.line === next?.line && was?.at === next?.at ? was : next,
    );
  const near = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.querySelector("svg")?.getBoundingClientRect();
    if (!box) return;
    let best: Spot | null = null;
    let least = Infinity;
    places.current.forEach((line, i) =>
      line.forEach((p, k) => {
        const far = Math.hypot(p.x - e.clientX + box.left, p.y - e.clientY + box.top);
        if (far >= least) return;
        least = far;
        best = { line: i, at: k };
      }),
    );
    pick(best);
  };
  const last = (sources[0]?.points.length ?? 1) - 1;
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const from = spot ?? { line: 0, at: last };
    const steps: Record<string, Spot> = {
      ArrowLeft: { line: from.line, at: from.at - 1 },
      ArrowRight: { line: from.line, at: from.at + 1 },
      ArrowUp: { line: from.line - 1, at: from.at },
      ArrowDown: { line: from.line + 1, at: from.at },
      Home: { line: from.line, at: 0 },
      End: { line: from.line, at: last },
    };
    const to = steps[e.key];
    if (!to || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const line = Math.min(sources.length - 1, Math.max(0, to.line));
    pick({
      line,
      at: Math.min(sources[line].points.length - 1, Math.max(0, to.at)),
    });
  };
  const point = spot && sources[spot.line].points[spot.at];
  if (!sources.length) return null;
  return (
    <div
      className="site-plot"
      data-site="plot"
      data-line={spot?.line}
      data-at={spot?.at}
      role="application"
      aria-label="Graph of tasks finished per token"
      tabIndex={0}
      onPointerDown={near}
      onPointerMove={near}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse" && document.activeElement !== e.currentTarget)
          pick(null);
      }}
      onFocus={() => setSpot((was) => was ?? { line: 0, at: last })}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) pick(null);
      }}
      onKeyDown={move}
    >
      <div className="site-plot-top num">
        <span aria-hidden>tasks finished</span>
        <output data-site="readout">
          {spot && point ? (
            <>
              <span translate="no">{sources[spot.line].name}</span>{" "}
              <span>{`${point[1]} ${point[1] === 1 ? "task" : "tasks"}`}</span>{" "}
              <span>{`${compact(point[0])} tokens`}</span>
            </>
          ) : null}
        </output>
      </div>
      <Picked.Provider value={spot}>{chart}</Picked.Provider>
    </div>
  );
}
