import {
  type CSSProperties,
  Fragment,
  lazy,
  StrictMode,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type WheelEvent,
} from "react";
import { createRoot } from "react-dom/client";
import { PlayIcon, StopIcon } from "@phosphor-icons/react";
import { Button, loadMotion, useMotion } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { REPO } from "@/agents";
import {
  ACTS,
  LINES,
  momentAt,
  STORY_AGENTS,
  STORY_BACK,
  STORY_END,
  STORY_ITEMS,
  STORY_LABEL,
  STORY_PROJECTS,
  STORY_READS,
  STORY_START,
  STORY_TALE,
  type Moment,
} from "@/story";
import { useReduced } from "@/lib/utils";
import type { Source } from "@/views/Graph";
import { Space } from "@/views/Space";
import azeret from "./faces/azeret-mono.woff2";
import castoro from "./faces/castoro.woff2";
import figtree from "./faces/figtree.woff2";
import geist from "./faces/geist.woff2";
import flex from "./faces/google-sans-flex.woff2";
import jetbrains from "./faces/jetbrains-mono-subset.woff2";
import nunito from "./faces/nunito-sans.woff2";
import roboto from "./faces/roboto-mono.woff2";
import stack from "./faces/stack-sans-headline.woff2";
import tiktok from "./faces/tiktok-sans.woff2";
import typedSans from "./faces/typed-sans.woff2";
import typedSerif from "./faces/typed-serif.woff2";
import antigravity from "./marks/antigravity.svg";
import claude from "./marks/claude.svg";
import clineOnDark from "./marks/cline-on-dark.svg";
import clineOnLight from "./marks/cline-on-light.svg";
import codexOnDark from "./marks/codex-on-dark.svg";
import codexOnLight from "./marks/codex-on-light.svg";
import cursorOnDark from "./marks/cursor-on-dark.svg";
import cursorOnLight from "./marks/cursor-on-light.svg";
import devinOnDark from "./marks/devin-on-dark.svg";
import devinOnLight from "./marks/devin-on-light.svg";
import factory from "./marks/factory.svg";
import githubOnDark from "./marks/github-on-dark.svg";
import githubOnLight from "./marks/github-on-light.svg";
import gooseOnDark from "./marks/goose-on-dark.png";
import gooseOnLight from "./marks/goose-on-light.svg";
import junie from "./marks/junie.svg";
import kiro from "./marks/kiro.svg";
import meta from "./marks/meta.svg";
import mistral from "./marks/mistral.svg";
import opencodeOnDark from "./marks/opencode-on-dark.svg";
import opencodeOnLight from "./marks/opencode-on-light.svg";
import warp from "./marks/warp.svg";
import zedOnDark from "./marks/zed-on-dark.svg";
import zedOnLight from "./marks/zed-on-light.svg";
import ROOM from "./room.json";
import MEASURED from "./tested.json";
import "./index.css";
import "./site.css";

const RELEASED = import.meta.env.VITE_RELEASED === "1";
const HOME = `https://github.com/${REPO}`;
const INSTALL =
  "Follow https://sohanbhat.me/agent-ctx/setup.md";
const NONE = new Set<string>();
const LOGO = [
  "M0 0L53.75 0L53.75 32.25L32.25 32.25L32.25 139.75L53.75 139.75L53.75 172L0 172Z",
  "M64.5 64.5L107.5 64.5L107.5 107.5L64.5 107.5Z",
  "M86 0L131.608 0L217.608 86L131.608 172L86 172L172 86Z",
  "M319.93 131.83Q302.14 131.83 292.13 123.28Q282.11 114.72 282.11 100.55Q282.11 85.79 292.51 77.75Q302.9 69.71 322.28 69.71L350.58 69.71L350.58 65.88Q350.58 50.29 331.62 50.29Q315.16 50.29 311.64 61.69L283.6 61.69Q286.92 45.12 299.13 36.56Q311.34 28 331.56 28Q353.99 28 365.8 38.03Q377.62 48.06 377.62 67.23L377.62 102.13L390.88 102.13L390.88 130L362.35 130L362.35 113.6L355.35 113.6Q350.18 122.39 341.58 127.11Q332.97 131.83 319.93 131.83ZM324.17 110.43Q331.85 110.43 337.81 107.69Q343.76 104.95 347.17 100.23Q350.58 95.51 350.58 89.73L350.58 88.43L323.58 88.43Q309.1 88.43 309.1 99.18Q309.1 104.55 313.11 107.49Q317.12 110.43 324.17 110.43Z",
  "M453.37 172Q430.68 172 416.55 162.87Q402.41 153.74 399.8 137.48L429.62 137.48Q433.59 149.65 452.39 149.65Q465.25 149.65 472.05 143.78Q478.86 137.91 478.86 127.02L478.86 113.8L478.02 113.8Q473.49 121.82 465.68 125.91Q457.87 130 446.85 130Q432.8 130 422.37 123.75Q411.94 117.5 406.2 106.01Q400.46 94.53 400.46 79Q400.46 55.64 413.34 41.82Q426.22 28 448.86 28Q461.42 28 470.41 32.82Q479.4 37.65 484.68 46.4L491.68 46.4L491.68 30L520.22 30L520.22 57.87L506.28 57.87L506.28 127.21Q506.28 148.63 492.57 160.32Q478.86 172 453.37 172ZM453.88 105.41Q465.19 105.41 471.6 99.21Q478.02 93 478.02 82.19L478.02 75.53Q478.02 64.86 471.53 58.72Q465.05 52.59 453.88 52.59Q441.91 52.59 435.32 59.55Q428.73 66.51 428.73 79.14Q428.73 91.77 435.32 98.59Q441.91 105.41 453.88 105.41Z",
  "M582.23 132Q565.92 132 553.88 125.58Q541.85 119.17 535.33 107.4Q528.82 95.64 528.82 79.67Q528.82 63.69 535.19 52.11Q541.57 40.53 553.37 34.26Q565.16 28 581.14 28Q596.85 28 608.16 34.03Q619.48 40.06 625.51 51.26Q631.54 62.46 631.54 78.05L631.54 87.43L556 87.43Q557.64 98.3 564.33 103.98Q571.02 109.65 582.06 109.65Q590.66 109.65 595.72 106.74Q600.78 103.82 602.92 97.65L631.24 97.65Q627.96 113.79 615.02 122.9Q602.08 132 582.23 132ZM556.55 68.71L604.47 68.71Q603.02 59.55 597.14 54.92Q591.26 50.29 581.26 50.29Q571.4 50.29 565.07 54.99Q558.74 59.69 556.55 68.71Z",
  "M654.07 130L654.07 57.87L640.14 57.87L640.14 30L668.67 30L668.67 46.4L675.67 46.4Q681.51 37.79 690.31 32.98Q699.12 28.17 712.46 28.17Q733.4 28.17 744.77 39.59Q756.15 51.01 756.15 70.18L756.15 130L727.88 130L727.88 75.59Q727.88 64.65 722.09 58.98Q716.3 53.31 705.11 53.31Q693.94 53.31 688.14 58.98Q682.34 64.65 682.34 75.59L682.34 130L654.07 130Z",
  "M808.2 130Q797.28 130 791.26 124.46Q785.24 118.91 785.24 107.55L785.24 52.08L768.18 52.08L768.18 30L785.55 30L785.55 0L813.2 0L813.2 30L836.06 30L836.06 52.08L813.51 52.08L813.51 107.87L838.44 107.87L838.44 130L808.2 130Z",
  "M853.442 68.013L903.442 68.013L903.442 91.987L853.442 91.987Z",
  "M970.91 132Q955.32 132 943.53 125.58Q931.73 119.17 925.09 107.5Q918.44 95.83 918.44 80Q918.44 64.17 925 52.5Q931.56 40.83 943.43 34.42Q955.3 28 970.91 28Q990.84 28 1003.75 38.08Q1016.66 48.16 1019.85 65.69L991.53 65.69Q989.37 59.37 984.18 55.98Q978.99 52.59 970.91 52.59Q960.06 52.59 953.39 59.73Q946.71 66.87 946.71 80Q946.71 93.1 953.46 100.26Q960.2 107.41 970.91 107.41Q988.21 107.41 992.06 92.78L1020.38 92.78Q1017.5 111.15 1004.63 121.57Q991.76 132 970.91 132Z",
  "M1063.49 130Q1052.57 130 1046.55 124.46Q1040.54 118.91 1040.54 107.55L1040.54 52.08L1023.47 52.08L1023.47 30L1040.84 30L1040.84 0L1068.5 0L1068.5 30L1091.35 30L1091.35 52.08L1068.8 52.08L1068.8 107.87L1093.74 107.87L1093.74 130L1063.49 130Z",
  "M1099.8 130L1138.8 78.81L1101.8 30L1133.42 30L1154.93 58.87L1176.72 30L1208 30L1171.15 78.81L1210 130L1178.42 130L1154.85 98.38L1131.14 130L1099.8 130Z",
];
const OPEN = "Let your context follow you";
const LEADS = ["from", "to"];
const TAIL = ".";
type Sign = {
  files: string[];
  size: number[];
  box: number[];
  scale?: number;
  least?: number;
  onDark?: { size: number[]; box: number[] };
};
type Face = { family: string; weight: number; size: number; file: string };
const SPARK: Sign = {
  files: [claude, claude],
  size: [94, 94],
  box: [0.39, 0.16, 94, 93.84],
};
const SERIF = { family: "Castoro", weight: 400, size: 1.042, file: castoro };
const FLEX = {
  family: "Google Sans Flex",
  weight: 400,
  size: 0.976,
  file: flex,
};
const TIKTOK = { family: "TikTok Sans", weight: 410, size: 0.961, file: tiktok };
const SANS = { family: "Typed Sans", weight: 440, size: 0.943, file: typedSans };
const sign = (files: string[], size: number[], box: number[]) => ({
  files,
  size,
  box,
});
const TYPED: { name: string; mark: Sign | null; face: Face }[] = [
  { name: "Claude Code", mark: SPARK, face: SERIF },
  {
    name: "Grok Build",
    mark: {
      files: [cursorOnDark, cursorOnLight],
      size: [466.73, 532.09],
      box: [0, 0, 466.73, 532.09],
    },
    face: TIKTOK,
  },
  {
    name: "Codex",
    mark: {
      files: [codexOnDark, codexOnLight],
      size: [716, 716],
      box: [180.19, 180.19, 535.21, 535.21],
    },
    face: { family: "Figtree", weight: 430, size: 0.995, file: figtree },
  },
  {
    name: "Antigravity",
    mark: {
      files: [antigravity, antigravity],
      size: [180, 180],
      box: [22.5, 28.13, 156.88, 151.88],
    },
    face: FLEX,
  },
  {
    name: "Muse Code",
    mark: {
      files: [meta, meta],
      size: [32, 32],
      box: [1.89, 6.03, 31.89, 25.97],
      least: 12,
    },
    face: FLEX,
  },
  {
    name: "GitHub Copilot",
    mark: sign([githubOnDark, githubOnLight], [98, 96], [0, 0, 98, 94.94]),
    face: SANS,
  },
  {
    name: "Devin",
    mark: sign([devinOnDark, devinOnLight], [71, 80], [0, 0, 70.27, 80]),
    face: FLEX,
  },
  {
    name: "Kiro",
    mark: sign([kiro, kiro], [1200, 1200], [0, 0, 1200, 1200]),
    face: { family: "Nunito Sans", weight: 400, size: 1.021, file: nunito },
  },
  {
    name: "Junie",
    mark: sign([junie, junie], [48, 48], [0, 0, 48, 48]),
    face: {
      family: "JetBrains Mono",
      weight: 420,
      size: 0.905,
      file: jetbrains,
    },
  },
  {
    name: "OpenCode",
    mark: sign([opencodeOnDark, opencodeOnLight], [240, 300], [0, 0, 240, 300]),
    face: { family: "Roboto Mono", weight: 400, size: 0.943, file: roboto },
  },
  {
    name: "Zed",
    mark: sign([zedOnDark, zedOnLight], [90, 90], [0, 0, 90, 90]),
    face: { family: "Typed Serif", weight: 400, size: 0.961, file: typedSerif },
  },
  {
    name: "Cline",
    mark: sign(
      [clineOnDark, clineOnLight],
      [112, 112],
      [6.73, 6.4, 105.27, 96.03],
    ),
    face: {
      family: "Stack Sans Headline",
      weight: 330,
      size: 0.888,
      file: stack,
    },
  },
  {
    name: "Warp",
    mark: sign([warp, warp], [37, 35], [0, 0, 36.22, 33.91]),
    face: { family: "Azeret Mono", weight: 350, size: 0.905, file: azeret },
  },
  {
    name: "goose",
    mark: {
      ...sign([gooseOnDark, gooseOnLight], [45, 45], [2.7, 1.14, 43.33, 41.77]),
      onDark: {
        size: [3370, 3370],
        box: [618.71, 610.48, 2772.68, 2762.81],
      },
    },
    face: SANS,
  },
  {
    name: "Amp",
    mark: null,
    face: TIKTOK,
  },
  {
    name: "Droid",
    mark: sign([factory, factory], [508, 508], [0, 0, 508, 508]),
    face: { family: "Geist", weight: 420, size: 0.939, file: geist },
  },
  {
    name: "Mistral Vibe",
    mark: sign([mistral, mistral], [32, 32], [0, 0, 32, 32]),
    face: TIKTOK,
  },
  { name: "Claude desktop", mark: SPARK, face: SERIF },
];
const NAMES = TYPED.map((agent) => agent.name);
const LOADED = new Map<string, HTMLImageElement>();
const READY = new Set<string>();
const units = (name: number) =>
  NAMES[name].length + (TYPED[name].mark ? 1 : 0);
const START = [0, 1].map((name) => ({
  name,
  shown: units(name),
  back: false,
  face: false,
  first: true,
}));
const ASKED = new Map<string, Promise<void>>();
const ask = ({ family, weight, file }: typeof SERIF) => {
  const before = ASKED.get(family);
  if (before) return before;
  const face = new FontFace(family, `url(${file}) format("woff2")`, {
    weight: String(weight),
  });
  const asked = face.load().then(
    () => {
      document.fonts.add(face);
      READY.add(family);
    },
    () => undefined,
  );
  ASKED.set(family, asked);
  return asked;
};
const EARLY = Promise.all(START.map((at) => ask(TYPED[at.name].face)));
let worn: Set<string> | null = null;
const PILL = "h-11 rounded-full px-5 text-[0.9375rem]";

const FAQ = [
  [
    "What does agent-ctx do?",
    "One memory is shared by all of your coding agents, so work started in one agent is continued in the next agent without a new explanation.",
  ],
  [
    "Does the memory fill the context window of an agent?",
    "No, a new session gets at most 3,000 characters, about 750 tokens, and each later lookup adds at most 2,400 characters, about 600 tokens.",
  ],
  [
    "Which agents work with agent-ctx?",
    "Claude Code, Antigravity, GitHub Copilot, Kiro, OpenCode, Mistral Vibe, goose and Grok Build are tested in full with the real programs, Codex, Gemini CLI, Cline and Droid are tested for the connection, and Muse Code, Devin, Junie, Zed, Warp, Amp and the Claude desktop app are built from the documents of each vendor, on macOS and Linux.",
  ],
  [
    "Is agent-ctx made by one of these companies?",
    "No, agent-ctx is independent and not endorsed by any company named on this page, and each product name and logo belongs to the company of that product, with Junie and the Junie logo owned by [JetBrains](https://www.jetbrains.com).",
  ],
  [
    "Where is the memory kept?",
    "In one database file in the folder ~/.agent-ctx on your computer, with no account.",
  ],
  [
    "What is active in the background?",
    "Nothing while no agent is open, and while an agent is open only a small helper for that agent and a short hook at each prompt.",
  ],
  [
    "What leaves my computer?",
    "Nothing, unless you turn on a mirror to a folder or a private repository of your own.",
  ],
  [
    "Can my agents be tricked by a web page or a file through the memory?",
    "Text from a web page or a file is delivered only as quoted memory and never becomes a rule unless you accept the rule yourself.",
  ],
  [
    "How do I remove agent-ctx?",
    "In most agents, type `/agent-ctx-uninstall` or `/agent-ctx:uninstall`, whichever form the agent offers, and the memory file stays until you delete the folder.",
  ],
  [
    "What does agent-ctx cost?",
    "Nothing, agent-ctx is free and open source under the MIT licence.",
  ],
];

const whole = (text: string) =>
  text.split(/(\S*agent-ctx\S*)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );

const linked = (text: string) =>
  text.split(/\[([^\]]+)\]\(([^)\s]+)\)/).map((part, i, all) =>
    i % 3 === 1 ? (
      <a key={i} href={all[i + 1]} rel="noreferrer">
        {part}
      </a>
    ) : i % 3 ? null : (
      <Fragment key={i}>{whole(part)}</Fragment>
    ),
  );

const DARK = "(prefers-color-scheme: dark)";
const system = window.matchMedia(DARK);
const scheme = new EventTarget();
const painted: string[] = [];
let choice: boolean | null = null;
const isDark = () => choice ?? system.matches;
Object.defineProperties(scheme, {
  matches: { get: isDark },
  media: { value: DARK },
});
system.addEventListener("change", () =>
  scheme.dispatchEvent(new Event("change")),
);
const query = window.matchMedia.bind(window);
window.matchMedia = (q) =>
  q === DARK ? (scheme as unknown as MediaQueryList) : query(q);

function tokens(dark: boolean): [string, string][] {
  const out: [string, string][] = [];
  const take = (rule: CSSRule) => {
    if (!(rule instanceof CSSStyleRule) || rule.selectorText !== ":root")
      return;
    for (const name of rule.style)
      if (name.startsWith("--") || name === "color-scheme")
        out.push([name, rule.style.getPropertyValue(name)]);
  };
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSMediaRule)) take(rule);
        else if (
          dark &&
          rule.conditionText.replace(/\s/g, "") === DARK.replace(/\s/g, "")
        )
          for (const inner of rule.cssRules) take(inner);
      }
    } catch {
      continue;
    }
  }
  return out;
}

function setTheme(dark: boolean) {
  const root = document.documentElement;
  for (const name of painted.splice(0)) root.style.removeProperty(name);
  choice = dark === system.matches ? null : dark;
  if (choice !== null)
    for (const [name, value] of tokens(choice)) {
      root.style.setProperty(name, value);
      painted.push(name);
    }
  scheme.dispatchEvent(new Event("change"));
}

function watch(f: () => void) {
  scheme.addEventListener("change", f);
  return () => scheme.removeEventListener("change", f);
}

function Top() {
  const dark = useSyncExternalStore(watch, isDark);
  return (
    <nav className="site-top" aria-label="Site">
      <a href={HOME} rel="noreferrer">
        GitHub
      </a>
      <Label htmlFor="site-theme" className="text-sm">
        Dark
      </Label>
      <Switch id="site-theme" checked={dark} onCheckedChange={setTheme} />
    </nav>
  );
}

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

const idle = (at: (typeof START)[number]) =>
  !at.back && at.shown === units(at.name);

const pause = (at: (typeof START)[number]) =>
  idle(at)
    ? between(1500, 5000)
    : !at.back
      ? between(60, 170)
      : at.shown
        ? between(30, 80)
        : between(200, 600);

function step(spots: typeof START, spot: number) {
  const at = spots[spot];
  if (!at.back) {
    const by = idle(at) ? -1 : 1;
    return { ...at, shown: at.shown + by, back: by < 0 };
  }
  if (at.shown) return { ...at, shown: at.shown - 1 };
  const open = NAMES.map((_, name) => name).filter(
    (name) => name !== at.name && name !== spots[1 - spot].name,
  );
  const ready = open.filter((name) =>
    (TYPED[name].mark?.files ?? []).every((file) => LOADED.has(file)),
  );
  const free = ready.length ? ready : open;
  const name = free[Math.floor(Math.random() * free.length)];
  return {
    name,
    shown: 1,
    back: false,
    face: READY.has(TYPED[name].face.family),
    first: false,
  };
}

const watchHidden = (f: () => void) => {
  document.addEventListener("visibilitychange", f);
  return () => document.removeEventListener("visibilitychange", f);
};
const isHidden = () => document.hidden;

function Caret({ blink }: { blink: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !blink) return;
    let id = 0;
    const flip = (off: boolean) => {
      el.toggleAttribute("data-off", off);
      id = window.setTimeout(
        () => flip(!off),
        off ? between(200, 550) : between(350, 900),
      );
    };
    flip(false);
    return () => {
      clearTimeout(id);
      el.removeAttribute("data-off");
    };
  }, [blink]);
  return (
    <span ref={ref} className="site-caret" data-blink={blink || undefined} />
  );
}

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const drawing = new EventTarget();
let drawn = false;
const isDrawn = () => (drawn ||= calm.matches);
const watchDrawn = (f: () => void) => {
  drawing.addEventListener("change", f);
  calm.addEventListener("change", f);
  return () => {
    drawing.removeEventListener("change", f);
    calm.removeEventListener("change", f);
  };
};
const finish = () => {
  if (drawn) return;
  drawn = true;
  drawing.dispatchEvent(new Event("change"));
};
let landed = false;
const isLanded = () => landed;
const land = () => {
  if (landed) return;
  landed = true;
  drawing.dispatchEvent(new Event("change"));
  void loadMotion().catch(() => undefined);
};

const page = document.documentElement;
const arrival = performance.getEntriesByType("navigation")[0] as
  | PerformanceNavigationTiming
  | undefined;
if (!calm.matches && !location.hash && arrival?.type !== "back_forward")
  page.dataset.intro = "hide";
const isRested = () => isDrawn() && !page.dataset.intro;
const isSeen = () => page.dataset.intro !== "hide";
drawing.addEventListener("change", () => {
  if (page.dataset.intro !== "hide") return;
  page.dataset.intro = "fade";
  const rest = () => {
    clearTimeout(late);
    document.removeEventListener("transitionend", faded);
    if (page.dataset.intro !== "fade") return;
    delete page.dataset.intro;
    drawing.dispatchEvent(new Event("change"));
  };
  const faded = (e: TransitionEvent) => {
    const part = e.target as Element;
    const h1 = document.querySelector("h1");
    if (e.propertyName === "opacity" && h1 && part.parentElement?.contains(h1) && !part.contains(h1)) rest();
  };
  const late = window.setTimeout(rest, 420);
  document.addEventListener("transitionend", faded);
});
calm.addEventListener("change", () => {
  if (calm.matches) finish();
});
window.addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  delete page.dataset.intro;
  finish();
});

function Logo() {
  const done = useSyncExternalStore(watchDrawn, isDrawn);
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (done || !svg) return;
    let end = 0;
    let id = 0;
    let late = 0;
    const start = () => {
      cancelAnimationFrame(id);
      clearTimeout(late);
      svg.setAttribute("data-draw", "run");
      end = window.setTimeout(finish, 1181);
    };
    const look = (stamp: number) => {
      if (performance.now() - stamp < 34) start();
      else id = requestAnimationFrame(look);
    };
    id = requestAnimationFrame(look);
    late = window.setTimeout(start, 225);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(late);
      clearTimeout(end);
    };
  }, [done]);
  return (
    <svg
      ref={ref}
      className="site-logo"
      data-site="logo"
      data-draw={done ? "done" : "wait"}
      viewBox="0 0 1210.002 172"
      aria-hidden
      focusable="false"
      onAnimationEnd={(e) => {
        if (
          e.animationName === "site-logo-line" &&
          (e.target as Element).parentElement === e.currentTarget.lastElementChild
        )
          finish();
      }}
    >
      {LOGO.map((d, i) => (
        <g
          key={d}
          style={
            { "--at": `${(0.28125 * (1.06 ** i - 1)).toFixed(3)}s` } as CSSProperties
          }
        >
          <path d={d} data-part={i < 3 ? "mark" : "word"} />
          {d.split(/(?=M)/).map((line) => (
            <path key={line} d={line} pathLength={1} data-line="" />
          ))}
        </g>
      ))}
    </svg>
  );
}

const SPARE = 3;
const widths = TYPED.map(({ name }) =>
  Math.max(0, ...((ROOM.names as Record<string, number[]>)[name] ?? [])),
).sort((a, z) => z - a);
const row = (em: number, boxes: number) =>
  `calc(${(em + boxes * ROOM.box[0]).toFixed(3)}em + ${boxes * ROOM.box[1] + SPARE}px)`;
const last = ROOM.leads[1] + ROOM.tail;
const one = row(ROOM.open + ROOM.leads[0] + last + widths[0] + widths[1], 2);
const two = row(Math.max(ROOM.open + ROOM.leads[0], last) + widths[0], 1);
const three = row(Math.max(ROOM.leads[0], last) + widths[0], 1);
const rows = document.createElement("style");
rows.textContent = `.site-typed [data-room]{min-height:clamp(1lh,(${three} - 100cqi)*9999,2lh)}@container (min-width:${two}){.site-typed [data-site='open'],.site-typed [data-room]:not([data-tail]){display:inline;white-space:nowrap}}@container (min-width:${one}){.site-typed [data-room]{display:inline;white-space:nowrap}}`;
document.head.append(rows);

function Mark({ of, dark }: { of: Sign; dark: boolean }) {
  const { size, box } = (dark && of.onDark) || of;
  const [left, top, right, bottom] = box;
  const by = (units: number) =>
    `calc(var(--tall) * ${units / (bottom - top)})`;
  return (
    <span
      className="site-mark"
      data-site="mark"
      style={
        {
          "--tall": `max(calc(var(--cap) * ${of.scale ?? 1}), ${of.least ?? 0}px)`,
          width: by(right - left),
        } as CSSProperties
      }
    >
      <img
        src={of.files[dark ? 0 : 1]}
        alt=""
        decoding="sync"
        draggable={false}
        style={{
          left: by(-left),
          top: by(-top),
          width: by(size[0]),
          height: by(size[1]),
        }}
      />
    </span>
  );
}

function Typed() {
  const dark = useSyncExternalStore(watch, isDark);
  const rested = useSyncExternalStore(watchDrawn, isRested);
  const seen = useSyncExternalStore(watchDrawn, isSeen);
  const there = useSyncExternalStore(watchDrawn, isLanded);
  if (seen) worn ??= new Set(READY);
  const [, setFaces] = useState(0);
  const reduced = useReduced();
  const hidden = useSyncExternalStore(watchHidden, isHidden);
  const still = reduced || hidden || !rested;
  const [spots, setSpots] = useState(START);
  const now = useRef(spots);
  useEffect(() => {
    if (still) return;
    const ids = [0, 0];
    const run = (spot: number) => {
      const next = [...now.current];
      next[spot] = step(next, spot);
      now.current = next;
      setSpots(next);
      ids[spot] = window.setTimeout(() => run(spot), pause(next[spot]));
    };
    now.current.forEach((at, spot) => {
      ids[spot] = window.setTimeout(() => run(spot), pause(at));
    });
    return () => ids.forEach((id) => clearTimeout(id));
  }, [still]);
  useEffect(() => {
    if (!there) return;
    for (const agent of TYPED)
      for (const file of agent.mark?.files ?? []) {
        const image = new Image();
        image.onload = () => LOADED.set(file, image);
        image.src = file;
      }
  }, [there]);
  useEffect(() => {
    if (!rested) return;
    const late = window.setTimeout(land, 1000);
    let live = true;
    const text = getComputedStyle(document.body);
    const faces = () => {
      for (const agent of TYPED)
        ask(agent.face).then(() => {
          if (live) setFaces((count) => count + 1);
        });
    };
    const later = () =>
      requestAnimationFrame(() => requestAnimationFrame(faces));
    document.fonts.load(`${text.fontSize} ${text.fontFamily}`).then(later, later);
    return () => {
      live = false;
      clearTimeout(late);
    };
  }, [rested]);
  return (
    <p className="site-typed" data-site="typed">
      <span className="sr-only">
        {`${OPEN} ${LEADS[0]} ${NAMES[0]} ${LEADS[1]} ${NAMES[1]}${TAIL}`}
      </span>
      <span aria-hidden data-site="open">
        {OPEN}
      </span>
      {LEADS.map((lead, spot) => {
        const at = spots[spot];
        const { name, mark, face } = TYPED[at.name];
        const dressed = reduced
          ? READY.has(face.family)
          : at.first
            ? !!worn?.has(face.family)
            : at.face;
        return (
          <span
            key={lead}
            aria-hidden
            data-room=""
            data-tail={spot ? TAIL : undefined}
          >
            <span>
              {" "}
              {lead}{" "}
              <span className="site-box" data-site="box">
                <span
                  data-site="unit"
                  style={
                    dressed
                      ? {
                          fontFamily: `"${face.family}", var(--font-sans)`,
                          fontWeight: face.weight,
                          fontSize: `${face.size}em`,
                        }
                      : undefined
                  }
                >
                  {mark && at.shown ? <Mark of={mark} dark={dark} /> : null}
                  <span data-site="agent">
                    {name.slice(0, Math.max(0, at.shown - (mark ? 1 : 0)))}
                  </span>
                </span>
                <Caret blink={!still && idle(at)} />
              </span>
              {spot ? <span data-site="tail">{TAIL}</span> : null}
            </span>
          </span>
        );
      })}
    </p>
  );
}

function Action() {
  const still = useReduced();
  const motion = useMotion();
  const [copied, setCopied] = useState(false);
  const back = useRef(0);
  useEffect(() => () => clearTimeout(back.current), []);
  const home = (
    <a href={HOME} rel="noreferrer">
      View on GitHub
    </a>
  );
  if (!RELEASED)
    return (
      <>
        <div className="site-action" data-site="action">
          <Button asChild size="lg" className={PILL}>
            {home}
          </Button>
          <Button asChild variant="outline" size="lg" className={PILL}>
            <a href="#faq">Read the FAQ</a>
          </Button>
        </div>
        <p className="site-status" data-site="status">
          The first release is being tested.
        </p>
      </>
    );
  const buzz = () => {
    try {
      navigator.vibrate?.(10);
    } catch {
      return;
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL);
      await loadMotion().catch(() => undefined);
      setCopied(true);
      clearTimeout(back.current);
      back.current = window.setTimeout(() => setCopied(false), 1600);
      buzz();
    } catch {
      setCopied(false);
    }
  };
  const host = INSTALL.indexOf("/", INSTALL.indexOf("//") + 2) + 1;
  const word = copied ? "Copied" : "Copy";
  const label = (
    <>
      {copied && (
        <svg className="site-check size-3.5" viewBox="0 0 16 16" aria-hidden>
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" pathLength={1} />
        </svg>
      )}
      {word}
    </>
  );
  return (
    <>
      <div className="site-action" data-site="action">
        <code
          translate="no"
          data-site="install"
          title={INSTALL}
          className="site-install num"
        >
          <span aria-hidden className="select-none">
            &gt;
          </span>
          <span className="select-all">
            {INSTALL.slice(0, host)}
            <wbr />
            <span className="whitespace-nowrap">{INSTALL.slice(host)}</span>
          </span>
        </code>
        <Button
          className="h-11 w-[6.75rem] rounded-full text-[0.9375rem]"
          aria-live="polite"
          onClick={() => void copy()}
        >
          {still ? (
            label
          ) : motion ? (
            <motion.LazyMotion features={motion.domAnimation}>
              <motion.AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={word}
                  className="inline-flex items-center gap-1.5"
                  initial={{ opacity: 0, filter: "blur(2px)" }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, filter: "blur(2px)" }}
                  transition={{ duration: 0.09 }}
                >
                  {label}
                </motion.span>
              </motion.AnimatePresence>
            </motion.LazyMotion>
          ) : (
            <span
              className="inline-flex items-center gap-1.5"
              style={{ opacity: 1, filter: "blur(0px)" }}
            >
              {label}
            </span>
          )}
        </Button>
        <Button asChild variant="outline" size="lg" className={PILL}>
          {home}
        </Button>
      </div>
    </>
  );
}

const STORY = STORY_END - STORY_START;

function keyed(moment: Moment) {
  let rest = LINES[moment];
  const out = [];
  for (const [words, act] of ACTS[moment]) {
    const at = rest.indexOf(words);
    if (at < 0) continue;
    out.push(
      rest.slice(0, at),
      <span key={words} data-act={act}>
        {words}
      </span>,
    );
    rest = rest.slice(at + words.length);
  }
  return [...out, rest];
}

function Demo() {
  const hidden = useSyncExternalStore(watchHidden, isHidden);
  const frame = useRef<HTMLDivElement>(null);
  const last = useRef<Moment>("still");
  const [near, setNear] = useState(false);
  const [moment, setMoment] = useState<Moment>("still");
  const [here, setHere] = useState(false);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const wait = !useSyncExternalStore(watchDrawn, isRested);
  const awake = playing && near && !hidden && here;
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) =>
        setNear((was) =>
          entry.intersectionRatio >= 0.4
            ? true
            : entry.intersectionRatio < 0.15
              ? false
              : was,
        ),
      { threshold: [0.15, 0.4] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const show = useCallback((name: Moment, time: number) => {
    const el = frame.current;
    if (!el) return;
    el.dataset.time = String(Math.round(time));
    if (name === last.current) return;
    last.current = name;
    el.dataset.moment = name;
    setMoment(name);
  }, []);
  const onPlace = useCallback(
    (at: number, time: number) => show(momentAt(at), time),
    [show],
  );
  const onEnd = useCallback(() => {
    show("still", STORY);
    setPlaying(false);
  }, [show]);
  const press = () => {
    if (playing) return onEnd();
    show("back", STORY);
    setNear(true);
    setRun((n) => n + 1);
    setPlaying(true);
  };
  const play = useMemo(
    () => ({
      tale: STORY_TALE,
      start: STORY_START,
      end: STORY_END,
      back: STORY_BACK,
      awake,
      still: !playing,
      run,
      onPlace,
      onEnd,
    }),
    [awake, playing, run, onPlace, onEnd],
  );
  const onReady = useCallback(() => {
    setHere(true);
    land();
  }, []);
  const turn = useRef(press);
  turn.current = press;
  const under = useMemo(
    () => (
      <div className="site-under">
        <Button
          variant="outline"
          className="site-watch"
          data-site="watch"
          onClick={() => turn.current()}
        >
          {playing ? <StopIcon weight="fill" /> : <PlayIcon weight="fill" />}
          {playing ? "Stop" : "Watch demo"}
        </Button>
        <p key={moment} className="site-moment" data-site="moment" aria-hidden>
          {keyed(moment)}
        </p>
      </div>
    ),
    [playing, moment],
  );
  const space = useMemo(
    () => (
      <Space
        wait={wait}
        projects={STORY_PROJECTS}
        agents={STORY_AGENTS}
        items={STORY_ITEMS}
        reads={STORY_READS}
        queue={NONE}
        start={STORY_START}
        end={STORY_END}
        time={STORY_END}
        segments={false}
        label={STORY_LABEL}
        onReady={onReady}
        play={play}
        under={under}
      />
    ),
    [wait, play, onReady, under],
  );
  const scroll = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
  };
  return (
    <div
      ref={frame}
      className="site-demo"
      data-site="demo"
      data-wait={wait || undefined}
      data-moment={moment}
      data-time={STORY}
      onWheelCapture={scroll}
    >
      {space}
    </div>
  );
}

const TESTED = MEASURED as {
  jobs: number;
  tokens: number;
  rows: {
    name: string;
    with?: number[];
    without?: number[];
    tokens: number[];
    guess?: boolean;
  }[];
  sources: Source[];
};
const SOURCES = TESTED.sources ?? [];
const Plot = lazy(() => import("@/views/Graph"));

function Jobs({
  counts,
  tokens,
  guess,
}: {
  counts?: number[];
  tokens: number;
  guess?: boolean;
}) {
  const about = <span className="sr-only">about </span>;
  const tilde = <span aria-hidden>~</span>;
  return (
    <>
      {counts ? (
        <span data-site="share">
          <span className="site-jobs" data-guess={guess || undefined} aria-hidden>
            {Array.from({ length: counts[1] }, (_, job) => (
              <span
                key={job}
                data-site="job"
                data-right={job < counts[0] ? "" : undefined}
              />
            ))}
          </span>
          {guess ? about : null}
          <span className="num">
            {guess ? tilde : null}
            {`${Math.round((counts[0] / counts[1]) * 100)}%`}
          </span>
        </span>
      ) : null}
      <span className="num site-tokens" data-site="tokens">
        {guess && tokens ? (
          <>
            {tilde}
            {about}
          </>
        ) : null}
        {`${tokens.toLocaleString("en-US")} tokens`}
      </span>
    </>
  );
}

function Tested() {
  const dark = useSyncExternalStore(watch, isDark);
  const there = useSyncExternalStore(watchDrawn, isLanded);
  return (
    <section className="site-column site-tested" data-site="tested">
      <h2>Memory carried over to the next agent</h2>
      <table>
        <caption className="num">
          {whole(
            `Memory in context was ${TESTED.rows[0].tokens[0].toLocaleString("en-US")} tokens over the course of ${TESTED.jobs} tasks`,
          )}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Agent</span>
            </th>
            <th scope="col" className="num">
              {whole("with agent-ctx")}
            </th>
            <th scope="col" className="num">
              without
            </th>
          </tr>
        </thead>
        <tbody>
          {TESTED.rows.map((row) => {
            const mark = TYPED.find((agent) => agent.name === row.name)?.mark;
            return (
              <tr key={row.name}>
                <th scope="row">
                  <span className="site-slot" data-site="slot" aria-hidden>
                    {mark && there ? <Mark of={mark} dark={dark} /> : null}
                  </span>
                  {row.name}
                </th>
                <td>
                  <Jobs counts={row.with} tokens={row.tokens[0]} guess={row.guess} />
                </td>
                <td>
                  <Jobs counts={row.without} tokens={row.tokens[1]} guess={row.guess} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Graph() {
  const part = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = part.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const rest = <div className="site-plot" data-site="plot" />;
  return (
    <section ref={part} className="site-column site-graph" data-site="graph">
      <h2>Tasks finished per token</h2>
      {near ? (
        <Suspense fallback={rest}>
          <Plot sources={SOURCES} />
        </Suspense>
      ) : (
        rest
      )}
      <div className="sr-only">
        <table className="w-px table-fixed">
          <thead>
            <tr>
              <th scope="col">Setup</th>
              <th scope="col">Tasks finished</th>
              <th scope="col">Tokens per finished task</th>
              <th scope="col">Efficiency</th>
            </tr>
          </thead>
          <tbody>
            {SOURCES.map((source) => (
              <tr key={source.name}>
                <th scope="row" translate="no">
                  {source.name}
                </th>
                <td>{`${source.finished[0]} of ${source.finished[1]} tasks`}</td>
                <td>
                  {source.tokens === null
                    ? "none"
                    : `${source.tokens.toLocaleString("en-US")} tokens`}
                </td>
                <td>{`${source.efficiency.toLocaleString("en-US")} tasks per million tokens`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Site() {
  useLayoutEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <div className="site">
      <a
        href="#space"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-sm focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to the demo
      </a>
      <Top />
      <main>
        <div className="site-column site-head" data-site="column">
          <h1 translate="no">
            <span className="sr-only">agent-ctx</span>
            <Logo />
          </h1>
          <Typed />
          <p data-site="line">Universal memory shared by your coding agents.</p>
          <Action />
        </div>
        <Demo />
        <Tested />
        {SOURCES.length ? <Graph /> : null}
        <section className="site-column site-faq" data-site="faq">
          <h2 id="faq">FAQ</h2>
          {FAQ.map(([question, answer]) => (
            <div key={question}>
              <h3>{whole(question)}</h3>
              <p>
                {answer.split("`").map((part, i) =>
                  i % 2 ? (
                    <code
                      key={i}
                      translate="no"
                      className="site-code num"
                      data-whole={part.length <= 40 || undefined}
                    >
                      {whole(part)}
                    </code>
                  ) : (
                    <Fragment key={i}>{linked(part)}</Fragment>
                  ),
                )}
              </p>
            </div>
          ))}
        </section>
      </main>
      <footer className="site-foot">
        <p>MIT licence</p>
        <a href={HOME} rel="noreferrer" translate="no" className="num">
          github.com/{REPO}
        </a>
        <p>
          No cookie is set by this page and nothing is loaded from another host.
        </p>
      </footer>
    </div>
  );
}

const mount = () =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Site />
    </StrictMode>,
  );
if (page.dataset.intro) mount();
else
  Promise.race([
    EARLY,
    new Promise((done) => window.setTimeout(done, 100)),
  ]).then(mount);
