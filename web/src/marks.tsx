import type { CSSProperties } from "react";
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

export type Sign = {
  files: string[];
  size: number[];
  box: number[];
  scale?: number;
  least?: number;
  onDark?: { size: number[]; box: number[] };
};
const SPARK: Sign = {
  files: [claude, claude],
  size: [94, 94],
  box: [0.39, 0.16, 94, 93.84],
};
const sign = (files: string[], size: number[], box: number[]) => ({
  files,
  size,
  box,
});
export const MARKS: Record<string, Sign> = {
  "Claude Code": SPARK,
  "Grok Build": {
    files: [cursorOnDark, cursorOnLight],
    size: [466.73, 532.09],
    box: [0, 0, 466.73, 532.09],
  },
  Codex: {
    files: [codexOnDark, codexOnLight],
    size: [716, 716],
    box: [180.19, 180.19, 535.21, 535.21],
  },
  Antigravity: {
    files: [antigravity, antigravity],
    size: [180, 180],
    box: [22.5, 28.13, 156.88, 151.88],
  },
  "Muse Code": {
    files: [meta, meta],
    size: [32, 32],
    box: [1.89, 6.03, 31.89, 25.97],
    least: 12,
  },
  "GitHub Copilot": sign(
    [githubOnDark, githubOnLight],
    [98, 96],
    [0, 0, 98, 94.94],
  ),
  Devin: sign([devinOnDark, devinOnLight], [71, 80], [0, 0, 70.27, 80]),
  Kiro: sign([kiro, kiro], [1200, 1200], [0, 0, 1200, 1200]),
  Junie: sign([junie, junie], [48, 48], [0, 0, 48, 48]),
  OpenCode: sign(
    [opencodeOnDark, opencodeOnLight],
    [240, 300],
    [0, 0, 240, 300],
  ),
  Zed: sign([zedOnDark, zedOnLight], [90, 90], [0, 0, 90, 90]),
  Cline: sign(
    [clineOnDark, clineOnLight],
    [112, 112],
    [6.73, 6.4, 105.27, 96.03],
  ),
  Warp: sign([warp, warp], [37, 35], [0, 0, 36.22, 33.91]),
  goose: {
    ...sign([gooseOnDark, gooseOnLight], [45, 45], [2.7, 1.14, 43.33, 41.77]),
    onDark: {
      size: [3370, 3370],
      box: [618.71, 610.48, 2772.68, 2762.81],
    },
  },
  Droid: sign([factory, factory], [508, 508], [0, 0, 508, 508]),
  "Mistral Vibe": sign([mistral, mistral], [32, 32], [0, 0, 32, 32]),
  "Claude desktop": SPARK,
};

export const markOf = (agent: string) =>
  MARKS[
    Object.keys(MARKS)
      .filter((name) => agent === name || agent.startsWith(`${name} `))
      .sort((a, b) => b.length - a.length)[0] ?? ""
  ] ?? null;

export function Mark({
  of,
  dark,
  square = false,
}: {
  of: Sign;
  dark: boolean;
  square?: boolean;
}) {
  const { size, box } = (dark && of.onDark) || of;
  const [left, top, right, bottom] = box;
  const flat = Math.min(1, (bottom - top) / (right - left));
  const by = (units: number) => `calc(var(--tall) * ${units / (bottom - top)})`;
  return (
    <span
      className="site-mark"
      data-site="mark"
      style={
        {
          "--tall": square
            ? `calc(var(--cap) * ${flat.toFixed(4)})`
            : `max(calc(var(--cap) * ${of.scale ?? 1}), ${of.least ?? 0}px)`,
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

export const signOf = (dark: boolean) => (agent: string) => {
  const mark = markOf(agent);
  return mark ? <Mark of={mark} dark={dark} square /> : null;
};
