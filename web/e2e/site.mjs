import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { AxeBuilder } from '@axe-core/playwright';
import { browser, context, countDraws, drag, draws, engine, labels, overflow, press, ready, space, told as noted, touchDrag, waitFor, web } from './lib.mjs';

const BASE = '/agent-ctx/';
const REPO = /REPO = '([^']+)'/.exec(fs.readFileSync(path.join(web, 'src', 'agents.ts'), 'utf8'))[1];
const GUIDE = 'https://sohanbhat.me/agent-ctx/setup.md';
const AUTHOR = 'https://sohanbhat.me/';
const LINE = `Follow ${GUIDE}`;
const HOME = `https://github.com/${REPO}`;
const DIST = path.join(web, 'dist-site');
const STORY = 27360;
const RULED = 23960;
const MOMENTS = ['save', 'carry on', 'find', 'rule'];
const NAMES = ['Claude Code', 'Grok Build', 'Codex', 'Antigravity', 'Muse Code', 'GitHub Copilot', 'Devin', 'Kiro', 'Junie', 'OpenCode', 'Zed', 'Cline', 'Warp', 'goose', 'Amp', 'Droid', 'Mistral Vibe', 'Claude desktop'];
const OPEN = 'Universal memory shared';
const LEADS = ['from', 'to'];
const MARKS = {
  'antigravity.svg': 'd775965ea1f8060538c15f758a3e22487317211fcb6051333b5e023f35aa726f',
  'claude.svg': '6d53db4be375e899c937c26cf16684a80d6e869b1928d72b37748bef2560e219',
  'cline-on-dark.svg': 'b291fd6e5338ebedb248c340a549221de517acd3b0d17158b07f334173ccd2c6',
  'cline-on-light.svg': 'a34dcb49437c420e107c986e1e63b721d64843e82238ba0c43786447c92e0589',
  'codex-on-dark.svg': '01d158767c4eec0e47bd617e67759c33da0accd1438be1a8d29dfdb99ce87285',
  'codex-on-light.svg': '75c1e9fffa5e8c437bec1d67197a73992bca45d166c6ff23215185dea8fae92a',
  'cursor-on-dark.svg': 'cd0e3e5d8991a4cdd4577f8896cd063105207665165c73e25a1ff918dd367eb7',
  'cursor-on-light.svg': 'c483c02f78eb2619778fdd959e72a9adfac4844854472cd2653d4cbfd60e4d71',
  'devin-on-dark.svg': '91aa298be0c31e2c6d889a78728852f345e7abf996349333abacd91f1f769463',
  'devin-on-light.svg': 'b08ae47766711db160bcb2fd3f8cf16a4d874b074a5d0af9ff78cc6e1210142f',
  'github-on-dark.svg': 'ccd84c89b1056345608fc3489357f8acc7397e49a3cdc2d418b6c8016911d47b',
  'github-on-light.svg': '693d7abe6f899646cc2e96856723b45e95f71885a54910b2749f6decdf7e1ee1',
  'goose-on-dark.png': '2c65dc076e4de0726755ebe9f69b7f5a87e6e724a3580663f1b6b1d7ded66cfc',
  'goose-on-light.svg': '27cb1fef4a85a1779394dbfd0c7d5285d8cb6b120b36446b1cdbd9aad798da0b',
  'factory.svg': '416ea4962d7b0b8be8bec7f7190c13c22d5f20fdcac401aa72886fd5c81d2fb2',
  'junie.svg': '7538303538b7323485817338b1f6929d29b5b98486b794f45506963851797de4',
  'kiro.svg': '774cbc1c7ecec8c935a6091595583d7a92fc8289d6f1db3f071c0f50c61c369f',
  'meta.svg': '9c354dc7d40f7862df2dfb34df05ae08c3e956d55a450379803d6cac6878a63e',
  'mistral.svg': '1455a231b2ffd9b9bc8174e5f516fe3940107a566507353f4a55323b41e34773',
  'opencode-on-dark.svg': '502ff18efbef0432d8a702481669767c0738d744d18c45d6c3bd3b776d2d6a8e',
  'opencode-on-light.svg': '8fb1cffb7171c85d4c12a8219250f31a397e316b53e94ca14c171452eb3efed7',
  'warp.svg': 'cbf3e7d8bffb3133e323e09f85906e6be4ccda285b490ab366d174c7ce291848',
  'zed-on-dark.svg': 'c15e0ebdc5487158da18a0606939b7e0df900f801e7982724bc12aee53155869',
  'zed-on-light.svg': '6e765c7cf630c8acd064146127e36a061b59b1bd206ea4870e4285ba59fdace4',
};
const GONE = ['5b8121138dcb017642ccf15d9f5cda738e61d8d70a12277c9cf5aeec3e575e81', '5b5d0cfd07cb79ba5d299d80b754e7c91d782dc1199811688dec67a0a11ba240', 'b20648e2f111d7fbc91f58b22d1e76e9885b68a163cb5a1010f7f11bf5840491', 'a127a7cd42b0450f7d3827a331b0730aab49fd99c3fe920d172475b9ffc83992'];
const WEARS = { 'Claude Code': 'claude', 'Grok Build': 'cursor-on', Codex: 'codex-on', Antigravity: 'antigravity', 'Muse Code': 'meta', 'GitHub Copilot': 'github-on', Devin: 'devin-on', Kiro: 'kiro', Junie: 'junie', OpenCode: 'opencode-on', Zed: 'zed-on', Cline: 'cline-on', Warp: 'warp', goose: 'goose-on', Droid: 'factory', 'Mistral Vibe': 'mistral', 'Claude desktop': 'claude' };
const SANS = ['Typed Sans', 440, 0.943];
const TIKTOK = ['TikTok Sans', 410, 0.961];
const FACES = { 'Claude Code': ['Castoro', 400, 1.042], 'Grok Build': TIKTOK, Codex: ['Figtree', 430, 0.995], Antigravity: ['Google Sans Flex', 400, 0.976], 'Muse Code': ['Google Sans Flex', 400, 0.976], 'GitHub Copilot': SANS, Devin: ['Google Sans Flex', 400, 0.976], Kiro: ['Nunito Sans', 400, 1.021], Junie: ['JetBrains Mono', 420, 0.905], OpenCode: ['Roboto Mono', 400, 0.943], Zed: ['Typed Serif', 400, 0.961], Cline: ['Stack Sans Headline', 330, 0.888], Warp: ['Azeret Mono', 350, 0.905], goose: SANS, Amp: TIKTOK, Droid: ['Geist', 420, 0.939], 'Mistral Vibe': TIKTOK, 'Claude desktop': ['Castoro', 400, 1.042] };
const FILES = ['azeret-mono', 'castoro', 'figtree', 'geist', 'google-sans-flex', 'jetbrains-mono-subset', 'nunito-sans', 'roboto-mono', 'stack-sans-headline', 'tiktok-sans', 'typed-sans', 'typed-serif'];
const EARLY = ['castoro', 'tiktok-sans'];
const RESERVED = { 'typed-sans': ['Typed Sans', 'Mona'], 'typed-serif': ['Typed Serif', 'Plex'] };
const TINT = { Kiro: 266, Junie: 125, 'Mistral Vibe': 18 };
const SETUP = path.join(web, '..', 'docs', 'setup.md');
const FULL = NAMES.map((n) => (WEARS[n] ? `*${n}` : n));
const sum = (data) => crypto.createHash('sha256').update(data).digest('hex');
const worn = (address) => {
  if (!address) return '';
  const file = path.join(DIST, decodeURIComponent(new URL(address).pathname.slice(BASE.length)));
  const hash = fs.existsSync(file) ? sum(fs.readFileSync(file)) : '';
  return Object.keys(MARKS).find((k) => MARKS[k] === hash) ?? 'unknown';
};
const bare = (file) => file.replace(/\.(?:svg|png)$/, '');
const right = (name, file, ground) => (WEARS[name] ? bare(file) === (WEARS[name].endsWith('-on') ? `${WEARS[name]}-${ground}` : WEARS[name]) : file === '');
const told = (file) => {
  const d = fs.readFileSync(file);
  if (d.toString('latin1', 0, 4) !== 'wOF2') return '';
  let at = 48;
  const number = () => {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const byte = d[at++];
      v = v * 128 + (byte & 127);
      if (!(byte & 128)) break;
    }
    return v;
  };
  for (let i = d.readUInt16BE(12); i > 0; i--) {
    const flags = d[at++];
    const tag = flags & 63;
    if (tag === 63) at += 4;
    number();
    if (tag === 10 || tag === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0) number();
  }
  const raw = zlib.brotliDecompressSync(d.subarray(at, at + d.readUInt32BE(20)));
  return `${raw.toString('latin1')}\n${Buffer.from(raw.subarray(0, raw.length - (raw.length % 2))).swap16().toString('utf16le')}\n${Buffer.from(raw.subarray(1, raw.length - ((raw.length - 1) % 2))).swap16().toString('utf16le')}`;
};
const named = (file) => {
  const d = fs.readFileSync(file);
  const out = new Map();
  if (d.toString('latin1', 0, 4) !== 'wOF2') return out;
  let at = 48;
  const number = () => {
    let v = 0;
    for (let i = 0; i < 5; i++) {
      const byte = d[at++];
      v = v * 128 + (byte & 127);
      if (!(byte & 128)) break;
    }
    return v;
  };
  const tables = [];
  for (let i = d.readUInt16BE(12); i > 0; i--) {
    const flags = d[at++];
    let tag = flags & 63;
    if (tag === 63) {
      tag = d.toString('latin1', at, at + 4);
      at += 4;
    }
    const whole = number();
    const shaped = tag === 10 || tag === 11 ? flags >> 6 !== 3 : flags >> 6 !== 0;
    tables.push([tag, shaped ? number() : whole]);
  }
  const raw = zlib.brotliDecompressSync(d.subarray(at, at + d.readUInt32BE(20)));
  let from = 0;
  for (const [tag, size] of tables) {
    if (tag === 5) {
      const t = raw.subarray(from, from + size);
      const strings = t.readUInt16BE(4);
      for (let k = 0; k < t.readUInt16BE(2); k++) {
        const r = 6 + 12 * k;
        if (t.readUInt16BE(r) !== 3) continue;
        const text = Buffer.from(t.subarray(strings + t.readUInt16BE(r + 10), strings + t.readUInt16BE(r + 10) + t.readUInt16BE(r + 8))).swap16().toString('utf16le');
        out.set(t.readUInt16BE(r + 6), text);
      }
    }
    from += size;
  }
  return out;
};
const MARK = 'M0 0L5 0L5 3L3 3L3 13L5 13L5 16L0 16ZM6 6L10 6L10 10L6 10ZM8 0L12.243 0L20.243 8L12.243 16L8 16L16 8Z';
const LOCKUP = '163099391999c215';
const TAIL = '.';
const SPOKEN = 'Universal memory shared from Claude Code to Grok Build.';
const COLOUR = ['Antigravity', 'Muse Code'];
const ROOM = path.join(web, 'src', 'room.json');
const ONE = '[data-site=typed] [data-site=open], [data-site=typed] [data-room] { display: inline !important; white-space: nowrap !important; }';
const TWO = '[data-site=typed] [data-site=open], [data-site=typed] [data-room]:not([data-tail]) { display: inline !important; white-space: nowrap !important; }';
const CALM = '[data-site=typed], [data-site=typed] * { transition-duration: 0s !important; }';
const sizes = (process.env.SIZES ?? '1440x900,390x664').split(',').map((s) => s.split('x').map(Number));
const schemes = (process.env.SCHEMES ?? 'dark,light').split(',');
const shots = process.env.SHOTS;
const walks = process.env.WALKS?.split(',');
const GROUND = { light: 'rgb(250, 250, 250)', dark: 'rgb(20, 20, 20)' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

const TESTED = path.join(web, 'src', 'tested.json');
const MEASURED = fs.existsSync(TESTED) ? JSON.parse(fs.readFileSync(TESTED, 'utf8')) : { rows: [] };
const TABLE = MEASURED.rows ?? [];
const TABLED = [[1440, 900], [390, 664], [360, 640]];
const SQUARED = 384;
const HEADING = 'Memory carried over to the next agent';
const HEADS = ['with agent-ctx', 'without'];
const CAPTION = `Memory in context was ${TABLE[0]?.tokens?.[0]?.toLocaleString('en-US')} tokens over the course of ${MEASURED.jobs} tasks`;
const share = ([right, all]) => `${Math.round((right / all) * 100)}%`;
const tok = (n) => `${n.toLocaleString('en-US')} tokens`;
const parts = (r, k) => [`${r.guess ? '~' : ''}${share(k ? r.without : r.with)}`, `${r.guess && r.tokens[k] ? '~' : ''}${tok(r.tokens[k])}`];
const SOURCES = MEASURED.sources ?? [];
const GRAPHED = [[1440, 900], [390, 664], [320, 640]];
const SPANS = [320, 344, 360, 375, 393, 412, 430, 480, 540, 600, 660, 720, 1024, 1920];
const TWINS = [[1000, 0.8], [1030, 0.8], [900, 0.3]].map(([step, share]) => (SOURCES[0]?.points ?? []).map((_, k, all) => [k * step, Math.round((k * share * SOURCES[0].finished[1]) / (all.length - 1))]));
const GRAPH = 'Tasks finished after the first agent stops mid task';
const AXES = ['tasks finished', 'tokens used'];
const HEARD = ['Setup', 'Tasks finished', 'Tokens per finished task', 'Efficiency'];
const compact = (n) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 }).format(n);
const tasked = (n) => `${n} ${n === 1 ? 'task' : 'tasks'}`;
const ASKED = 'Which agents work with agent-ctx?';
const ROOM_ASKED = 'Does the memory fill the context window of an agent?';
const ROOM_ANSWER = 'No, a new session gets at most 3,000 characters, about 750 tokens, and each later lookup adds at most 2,400 characters, about 600 tokens.';
const ANSWER = 'Claude Code, Antigravity, GitHub Copilot, Kiro, OpenCode, Mistral Vibe, goose and Grok Build are tested in full with the real programs, Codex, Gemini CLI, Cline and Droid are tested for the connection, and Muse Code, Devin, Junie, Zed, Warp, Amp and the Claude desktop app are built from the documents of each vendor, on macOS and Linux.';

const PROBLEM = 'Every new coding agent starts from zero';
const WALL = 'One context. Every agent';
const WALLED = NAMES.filter((n) => WEARS[n] && n !== 'Claude desktop');
const WALLS = [[1440, 900], [390, 664], [320, 640]];
const WIDTHS = [320, 344, 360, 412, 600, 768, 1024, 1280, 1920];
const OLD = /\b(?:harbor|lantern|kelp\w*|slips?|docks?|shop)\b/i;
const SCENE = { plate: 'Shared memory', rule: 'Your rule' };

const results = [];

const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `  ${detail}` : ''}`);
};

function build(out, released) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.VITE_RELEASED;
    if (released) env.VITE_RELEASED = '1';
    const child = spawn(process.execPath, [path.join(web, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'site', ...(out ? ['--outDir', out] : [])], { cwd: web, env, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = '';
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`the site build failed\n${log}`))));
  });
}

function serve(dir) {
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://local');
    if (pathname === BASE.slice(0, -1)) {
      res.writeHead(301, { location: BASE });
      res.end();
      return;
    }
    const file = pathname.startsWith(BASE) ? path.join(dir, decodeURIComponent(pathname.slice(BASE.length)) || 'index.html') : '';
    if (!file.startsWith(dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () => {
      const origin = `http://127.0.0.1:${server.address().port}`;
      const stop = () =>
        new Promise((r) => {
          server.closeAllConnections();
          server.close(r);
        });
      resolve({ origin, url: `${origin}${BASE}`, stop });
    }),
  );
}

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

function decode(png) {
  let at = 8;
  let w = 0;
  let h = 0;
  let n = 3;
  const parts = [];
  while (at < png.length) {
    const len = png.readUInt32BE(at);
    const kind = png.toString('latin1', at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + len);
    if (kind === 'IHDR') {
      w = data.readUInt32BE(0);
      h = data.readUInt32BE(4);
      n = data[9] === 6 ? 4 : 3;
    } else if (kind === 'IDAT') parts.push(data);
    at += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts));
  const row = w * n;
  const px = Buffer.alloc(row * h);
  for (let y = 0; y < h; y++) {
    const mode = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const a = x >= n ? px[y * row + x - n] : 0;
      const b = y ? px[(y - 1) * row + x] : 0;
      const c = x >= n && y ? px[(y - 1) * row + x - n] : 0;
      const q = a + b - c;
      const paeth = Math.abs(q - a) <= Math.abs(q - b) && Math.abs(q - a) <= Math.abs(q - c) ? a : Math.abs(q - b) <= Math.abs(q - c) ? b : c;
      const guess = mode === 1 ? a : mode === 2 ? b : mode === 3 ? (a + b) >> 1 : mode === 4 ? paeth : 0;
      px[y * row + x] = (raw[y * (row + 1) + 1 + x] + guess) & 255;
    }
  }
  return { w, h, n, px };
}

function encode({ w, h, n, px }) {
  const row = w * n;
  const raw = Buffer.alloc((row + 1) * h);
  for (let y = 0; y < h; y++) px.copy(raw, y * (row + 1) + 1, y * row, (y + 1) * row);
  const chunk = (kind, data) => {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(kind, 4, 'latin1');
    data.copy(out, 8);
    out.writeUInt32BE(zlib.crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = n === 4 ? 6 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

async function whole(page, file, h) {
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  const parts = [];
  for (let y = 0; y < tall; y += h) {
    const at = Math.max(0, Math.min(y, tall - h));
    await page.evaluate((v) => scrollTo(0, v), at);
    await page.waitForTimeout(250);
    const shot = decode(await page.screenshot());
    const skip = Math.round(((y - at) * shot.h) / h);
    parts.push({ ...shot, h: shot.h - skip, px: shot.px.subarray(skip * shot.w * shot.n) });
  }
  fs.writeFileSync(file, encode({ w: parts[0].w, n: parts[0].n, h: parts.reduce((a, p) => a + p.h, 0), px: Buffer.concat(parts.map((p) => p.px)) }));
  await page.evaluate(() => scrollTo(0, 0));
}

async function paint(page, dpr = 1) {
  const box = await page.locator('[aria-roledescription=space]').boundingBox();
  const [tone, rule, save] = await page.evaluate(() => ['--agent-1', '--rule', '--save'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()));
  const hide = await page.addStyleTag({ content: '[data-label], [data-told], [data-site=moment], [data-site=watch] { visibility: hidden !important; }' });
  const { w, h, n, px } = decode(await page.screenshot({ clip: box }));
  await hide.evaluate((el) => el.remove());
  const hueOf = (r, g, b) => {
    const max = Math.max(r, g, b);
    const spread = max - Math.min(r, g, b);
    return spread ? (max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4) * 60 : 0;
  };
  const accent = hueOf(...[1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16)));
  const limed = hueOf(...[1, 3, 5].map((i) => parseInt(rule.slice(i, i + 2), 16)));
  const saved = hueOf(...[1, 3, 5].map((i) => parseInt(save.slice(i, i + 2), 16)));
  let lime = 0;
  let pink = 0;
  const mask = new Uint8Array(w * h);
  const seen = new Map();
  let light = 0;
  let blue = 0;
  let odd = 0;
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = [px[i * n], px[i * n + 1], px[i * n + 2]];
    const lum = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
    light += lum;
    seen.set(lum, (seen.get(lum) ?? 0) + 1);
    if (Math.max(r, g, b) - Math.min(r, g, b) <= 20) continue;
    const off = Math.abs(hueOf(r, g, b) - accent);
    const far = Math.abs(hueOf(r, g, b) - limed);
    const warm = Math.abs(hueOf(r, g, b) - saved);
    if (Math.min(off, 360 - off) > 24) {
      if (Math.min(far, 360 - far) <= 14) lime++;
      else if (Math.min(warm, 360 - warm) <= 16) pink++;
      else odd++;
    } else if (Math.max(r, g, b) - Math.min(r, g, b) > 24) {
      blue++;
      mask[i] = 1;
    }
  }
  const ground = [...seen].sort((a, z) => z[1] - a[1])[0][0];
  let inked = 0;
  for (const [lum, count] of seen) if (Math.abs(lum - ground) > 20) inked += count;
  const sums = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sums[(y + 1) * (w + 1) + x + 1] = mask[y * w + x] + sums[y * (w + 1) + x + 1] + sums[(y + 1) * (w + 1) + x] - sums[y * (w + 1) + x];
  const side = 7 * dpr;
  const found = [];
  for (let y = 0; y + side <= h; y += dpr)
    for (let x = 0; x + side <= w; x += dpr) {
      const weight = sums[(y + side) * (w + 1) + x + side] - sums[y * (w + 1) + x + side] - sums[(y + side) * (w + 1) + x] + sums[y * (w + 1) + x];
      if (weight >= side * side * 0.6) found.push({ x: box.x + (x + side / 2) / dpr, y: box.y + (y + side / 2) / dpr, weight });
    }
  found.sort((a, z) => z.weight - a.weight);
  const spots = [];
  for (const f of found) if (spots.every((s) => Math.hypot(s.x - f.x, s.y - f.y) > 12)) spots.push(f);
  return { box, blue, odd, lime, pink, limed, inked, share: inked / (w * h), light: light / (w * h), spots };
}

const readout = async (page) => Number(await page.locator('[data-site=demo]').getAttribute('data-time'));
const phase = (page) => page.locator('[data-site=demo]').getAttribute('data-moment');
const hex = (rgb) => `#${(rgb.match(/\d+/g) ?? []).slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
const keys = (page) =>
  page.evaluate(() => {
    const token = (name) => {
      const probe = document.body.appendChild(document.createElement('span'));
      probe.style.color = `var(${name})`;
      const v = getComputedStyle(probe).color;
      probe.remove();
      return v;
    };
    const line = document.querySelector('[data-site=moment]');
    return { line: line.textContent, words: [...line.querySelectorAll('[data-act]')].map((e) => [e.textContent, e.dataset.act, getComputedStyle(e).color]), tokens: { save: token('--save'), read: token('--agent-1'), rule: token('--rule') } };
  });
const knob = (page) => page.locator('[data-site=watch]');
const worded = async (page) => ((await knob(page).textContent({ timeout: 1500 }).catch(() => '')) ?? '').trim();
const pressed = async (page, touch) => {
  if (touch) await knob(page).tap({ timeout: 5000 });
  else await knob(page).click({ timeout: 5000 });
  await page.mouse.move(2, 2);
};
const quieted = async (page, touch) => {
  if ((await worded(page)) === 'Stop') await pressed(page, touch);
  await waitFor(async () => (await phase(page)) === 'still' && (await readout(page)) === STORY, 40000, 40);
  await page.waitForTimeout(900);
};
const replayed = async (page, touch) => {
  if ((await worded(page)) === 'Stop') await quieted(page, touch);
  await pressed(page, touch);
};
const rested = async (page, f) => {
  await waitFor(async () => (await phase(page)) === 'still' && (await readout(page)) === STORY, 60000, 40);
  return f();
};
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const shade = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const apart = (a, z) => (Math.max(shade(a), shade(z)) + 0.05) / (Math.min(shade(a), shade(z)) + 0.05);
const box = (page, sel) => page.locator(sel).first().boundingBox().catch(() => null);
const inside = (r, w, h) => !!r && r.width > 0 && r.height > 0 && r.x >= -0.5 && r.y >= -0.5 && r.x + r.width <= w + 0.5 && r.y + r.height <= h + 0.5;
const span = (r) => (r ? `${Math.round(r.y)} to ${Math.round(r.y + r.height)}` : 'missing');
const top = (page) => page.evaluate(() => Math.round(scrollY));
const panel = (page) => page.evaluate(() => document.querySelector('[data-panel]')?.getAttribute('data-panel') ?? null);
const ground = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const across = async (page, w) => {
  const o = await overflow(page);
  const [inner, full] = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
  return { ok: o.scroll <= 0 && !o.wide.length && inner === w && full <= w, text: JSON.stringify({ ...o, inner, full }) };
};
const settle = async (page) => {
  let last = -1;
  for (let i = 0; i < 40; i++) {
    const now = await top(page);
    if (now === last) return now;
    last = now;
    await page.waitForTimeout(150);
  }
  return last;
};
const centre = async (page) => {
  await page.evaluate(() => document.querySelector('[data-site=demo]').scrollIntoView({ block: 'center' }));
  await settle(page);
  return box(page, '[aria-roledescription=space]');
};

const texts = (page) =>
  page.evaluate(() => {
    const out = [document.title, document.querySelector('meta[name=description]')?.getAttribute('content') ?? ''];
    const asked = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      const text = node.textContent.trim();
      if (!el || !text || el.closest('script, style')) continue;
      out.push(text);
      if (text.includes('?') && !el.closest('[data-site=faq] h3')) asked.push(text);
    }
    for (const name of ['aria-label', 'title', 'alt', 'placeholder', 'data-room']) for (const el of document.querySelectorAll(`[${name}]`)) out.push(el.getAttribute(name));
    return { out, asked };
  });

function faults(list) {
  const found = [];
  const rules = [
    ['a banned word', /\b(?:itself|its|it)\b/gi],
    ['a dash as punctuation', /[‒-―−]|(?:^|\s)-+(?=\s|$)/gm],
    ['a semicolon', /;/g],
    ['a colon in prose', /:(?=\s|$)/gm],
    ['a parenthesis', /[()]/g],
  ];
  for (const text of list) for (const [what, re] of rules) for (const m of text.matchAll(re)) found.push(`${what} in "${text.slice(Math.max(0, m.index - 24), m.index + 24).replace(/\s+/g, ' ').trim()}"`);
  return found;
}

const shape = (page) =>
  page.evaluate(() => {
    const out = (e) => !e.closest('[data-site=demo]');
    const count = (s) => s.trim().split(/\s+/).filter(Boolean).length;
    const size = (e) => parseFloat(getComputedStyle(e).fontSize);
    const heads = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(out);
    const small = (e, by) => !!e && !/^H[1-6]$/.test(e.tagName) && !e.querySelector('[data-site=logo]') && count(e.innerText ?? '') > 0 && count(e.innerText ?? '') <= 4 && size(e) <= by;
    const frame = document.querySelector('[data-site=demo]');
    const marks = heads.filter((h) => small(h.previousElementSibling, size(h))).map((h) => h.textContent.trim());
    if (frame && (small(frame.previousElementSibling, 99) || small(frame.nextElementSibling, 99))) marks.push('demo frame');
    if ([...document.querySelectorAll('body *')].some((e) => !e.children.length && /^demo$/i.test(e.textContent.trim()))) marks.push('demo');
    let words = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || el.closest('[data-site=faq], [data-site=demo], [data-site=tested], [data-site=graph], [data-site=wall], .sr-only, script, style') || !el.checkVisibility({ visibilityProperty: true })) continue;
      words += count(node.textContent);
    }
    const deco = (a) => {
      const c = getComputedStyle(a);
      return `${c.textDecorationLine} ${c.textDecorationColor} ${c.textDecorationThickness} ${c.textUnderlineOffset}`;
    };
    const items = [...document.querySelectorAll('[data-site=faq] h3')].map((h) => ({ q: h.textContent.trim(), a: h.nextElementSibling?.tagName === 'P' ? h.nextElementSibling.textContent.trim() : '', links: [...(h.nextElementSibling?.querySelectorAll('a') ?? [])].map((a) => [a.textContent.trim(), a.href, deco(a)]) }));
    const kin = [...document.querySelectorAll('footer a, nav a')].map(deco);
    const probe = document.createElement('span');
    probe.style.color = 'var(--border)';
    document.body.append(probe);
    const rule = getComputedStyle(probe).color;
    probe.remove();
    const rows = [...document.querySelectorAll('[data-site=faq] > div')].map((d) => {
      const [q, a] = [d.querySelector('h3'), d.querySelector('p')];
      const [qs, as, ds] = [q, a, d].map((e) => getComputedStyle(e));
      const [qr, ar, dr] = [q, a, d].map((e) => e.getBoundingClientRect());
      return { left: [qr.left, ar.left], top: [qr.top, ar.top], end: qr.bottom, share: (ar.left - qr.left) / dr.width, weight: [Number(qs.fontWeight), Number(as.fontWeight)], same: qs.fontSize === as.fontSize && qs.color === as.color, line: `${ds.borderTopWidth} ${ds.borderTopStyle} ${ds.borderTopColor}` };
    });
    const split = [];
    let named = 0;
    const faq = document.createTreeWalker(document.querySelector('[data-site=faq]') ?? document.body, NodeFilter.SHOW_TEXT);
    for (let node = faq.nextNode(); node; node = faq.nextNode())
      for (const m of node.textContent.matchAll(/agent-ctx/g)) {
        const range = document.createRange();
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        named++;
        if (range.getClientRects().length !== 1) split.push(node.textContent.trim());
      }
    const nav = document.querySelector('nav');
    const foot = document.querySelector('footer');
    const pills = [...document.querySelectorAll('[data-site=action] a')];
    const typed = document.querySelector('[data-site=typed]');
    const said = typed?.cloneNode(true);
    for (const e of said?.querySelectorAll('[aria-hidden]') ?? []) e.remove();
    return {
      h1: heads.filter((h) => h.tagName === 'H1').map((h) => h.textContent.trim()),
      h2: heads.filter((h) => h.tagName === 'H2').map((h) => h.textContent.trim()),
      marks,
      words,
      items,
      rows,
      rule,
      named,
      split,
      bars: document.querySelectorAll('[data-site=day], [data-site=bar], [data-site=faq] svg').length,
      nav: nav ? { text: nav.innerText.trim().split(/\s+/), links: [...nav.querySelectorAll('a')].map((a) => a.href), parts: nav.children.length, toggles: nav.querySelectorAll('[role=switch]').length } : null,
      foot: foot ? { text: foot.innerText, links: [...foot.querySelectorAll('a')].map((a) => a.href), tops: [...foot.children].map((e) => Math.round(e.getBoundingClientRect().top / 8)) } : null,
      pills: pills.map((a) => [a.textContent.trim(), a.getAttribute('href'), a.dataset.variant]),
      status: document.querySelector('[data-site=status]')?.textContent ?? '',
      spoken: said?.textContent.trim() ?? '',
      live: !!typed?.closest('[aria-live], [role=status], [role=alert], [role=log]') || !!typed?.querySelector('[aria-live]'),
      kept: localStorage.length + sessionStorage.length,
      cookie: document.cookie,
      kin,
    };
  });

async function open(page, touch, spots) {
  for (const s of spots.slice(0, 14)) {
    await press(page, touch, s.x, s.y);
    const id = await waitFor(() => panel(page), 2200);
    if (id) return id;
  }
  return null;
}

function seeded(seed) {
  const streams = new Map();
  const timeout = window.setTimeout;
  const timers = (window.__timers = { last: {}, asked: {} });
  let chain = 0;
  let chains = 0;
  const stream = (n) => {
    let a = (seed * 1000003 + n * 7919) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  window.setTimeout = (f, ms, ...rest) => {
    if (typeof f !== 'function') return timeout(f, ms, ...rest);
    const mine = chain || ++chains;
    const due = performance.now() + ms;
    (timers.asked[mine] ??= []).push(ms);
    return timeout(() => {
      chain = mine;
      timers.last = { chain: mine, ms, due };
      try {
        f(...rest);
      } finally {
        chain = 0;
      }
    }, ms);
  };
  Math.random = () => {
    if (!streams.has(chain)) streams.set(chain, stream(chain));
    return streams.get(chain)();
  };
}

const watch = (page) =>
  page.evaluate(
    ([names, leads, tail, open, faces]) => {
      const t = (window.__typed = { units: {}, files: {}, shape: {}, face: {}, why: new Set(), gone: new Set(), marks: 0, spoiled: 0, lives: [[], []], came: {}, loaded: null, moved: [null, null], boxed: [new Set(), new Set()], pad: [[], []], bare: [[], []], eased: 0, open: new Set(), shown: [[], []], keys: [[], []], blink: [[], []], place: [new Set(), new Set()], lead: [new Set(), new Set()], tail: new Set(), tall: new Set(), top: new Set(), drop: new Set(), under: new Set(), said: new Set(), pairs: 0, same: 0, typing: 0, unlit: 0, out: 0 });
      const p = document.querySelector('[data-site=typed]');
      const words = [];
      let end = null;
      let first = null;
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement.closest('.sr-only')) continue;
        if (n.textContent === open) first = n;
        if (leads.includes(n.textContent)) words.push(n);
        if (n.textContent.trim() === tail) end = n;
      }
      const range = document.createRange();
      const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const fam = (e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g, '').trim();
      const font = (e) => {
        const c = getComputedStyle(e);
        return `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
      };
      const brands = new Set(Object.values(faces).map((v) => v[0]));
      const inked = {};
      const ink = (img) => {
        if (inked[img.currentSrc]) return inked[img.currentSrc];
        const [w, h] = [Math.round((240 * img.naturalWidth) / img.naturalHeight), 240];
        Object.assign(pen.canvas, { width: w, height: h });
        pen.drawImage(img, 0, 0, w, h);
        const d = pen.getImageData(0, 0, w, h).data;
        const out = [w, h, -1, -1];
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++)
            if (d[(y * w + x) * 4 + 3] > 16) {
              out[0] = Math.min(out[0], x);
              out[1] = Math.min(out[1], y);
              out[2] = Math.max(out[2], x + 1);
              out[3] = Math.max(out[3], y + 1);
            }
        return (inked[img.currentSrc] = [out[0] / w, out[1] / h, out[2] / w, out[3] / h]);
      };
      const plain = (e) => {
        const c = getComputedStyle(e);
        const odd = [];
        if (e.getAnimations().length || c.animationName !== 'none') odd.push('animation');
        if (c.transitionDuration.split(',').some((v) => parseFloat(v) > 0)) odd.push('transition');
        if (c.filter !== 'none' || c.backdropFilter !== 'none') odd.push('filter');
        if ((c.maskImage ?? 'none') !== 'none' || (c.webkitMaskImage ?? 'none') !== 'none' || c.clipPath !== 'none') odd.push('mask');
        if (c.mixBlendMode !== 'normal') odd.push('blend mode');
        if (c.opacity !== '1') odd.push('opacity');
        if (c.transform !== 'none' || (c.rotate ?? 'none') !== 'none' || (c.scale ?? 'none') !== 'none') odd.push('transform');
        return odd;
      };
      const size = (name, img, word, letters, unit) => {
        const r = img.getBoundingClientRect();
        const f = ink(img);
        const seen = { left: r.left + f[0] * r.width, top: r.top + f[1] * r.height, right: r.left + f[2] * r.width, bottom: r.top + f[3] * r.height };
        pen.font = font(unit);
        const cap = pen.measureText([...name].find((v) => v !== v.toLowerCase()) ?? 'H').actualBoundingBoxAscent;
        pen.font = font(p);
        const m = pen.measureText('H');
        range.selectNodeContents(word);
        const lead = range.getBoundingClientRect();
        range.setStart(letters, 0);
        range.setEnd(letters, 1);
        const first = range.getBoundingClientRect();
        const logo = [...document.querySelectorAll('[data-site=logo] [data-part=mark]')].map((e) => e.getBoundingClientRect());
        t.shape[name] = {
          tall: seen.bottom - seen.top,
          cap,
          sit: seen.bottom - (lead.top + (lead.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent),
          before: seen.left - (unit.closest('[data-site=box]').getBoundingClientRect().left + 1),
          after: first.left - seen.right,
          logo: logo.length ? Math.max(...logo.map((v) => v.bottom)) - Math.min(...logo.map((v) => v.top)) : 0,
          dense: img.naturalHeight / r.height,
        };
      };
      const look = () => {
        const fired = window.__timers?.last ?? {};
        const at = p.getBoundingClientRect();
        const spots = [...p.querySelectorAll('[data-site=agent]')];
        const carets = [...p.querySelectorAll('.site-caret')];
        const said = p.cloneNode(true);
        for (const e of said.querySelectorAll('[aria-hidden]')) e.remove();
        t.said.add(said.textContent.trim());
        t.tall.add(Math.round(at.height));
        t.top.add(p.offsetTop);
        t.under.add(document.querySelector('[data-site=action]')?.offsetTop);
        carets.slice(0, 2).forEach((c, i) => {
          const state = (c.hasAttribute('data-blink') ? 2 : 0) + (c.hasAttribute('data-off') ? 1 : 0);
          if (t.blink[i].at(-1)?.[0] !== state) t.blink[i].push([state, fired.ms, fired.due]);
        });
        if (spots.length !== 2) return;
        [...p.querySelectorAll('[data-site=box]')].slice(0, 2).forEach((e, i) => {
          const r = e.getBoundingClientRect();
          const unit = spots[i].closest('[data-site=unit]') ?? spots[i];
          const word = unit.getBoundingClientRect();
          t.boxed[i].add(`${Math.round(r.height * 10) / 10} tall at ${Math.round((r.top - at.top) * 10) / 10}`);
          t.pad[i].push(r.width - word.width);
          if (!spots[i].textContent && !unit.querySelector('img')) t.bare[i].push(r.width);
          if (e.getAnimations().length || getComputedStyle(e).transitionDuration.split(',').some((v) => parseFloat(v) > 0)) t.eased++;
        });
        const units = spots.map((e) => e.closest('[data-site=unit]') ?? e);
        const marks = units.map((u) => u.querySelector('[data-site=mark] img'));
        const keys = spots.map((e, i) => `${marks[i] ? '*' : ''}${e.textContent}`);
        const whole = spots.map((e) => names.includes(e.textContent));
        const box = spots.map((e) => (e.closest('[data-site=box]') ?? e).getBoundingClientRect());
        t.drop.add(Math.round(box[1].top - box[0].top));
        if (t.loaded === null && [...document.fonts].filter((f) => f.status === 'loaded' && brands.has(f.family.replace(/"/g, ''))).length >= brands.size) t.loaded = performance.now();
        marks.forEach((img, i) => {
          if (!img) return;
          const odd = [img, img.parentElement, units[i]].flatMap(plain);
          const here = img.complete && img.naturalWidth > 0;
          if (!here && performance.now() > 2000) odd.push('shown before the file arrived');
          if (here && Math.abs(img.getBoundingClientRect().width / img.getBoundingClientRect().height / (img.naturalWidth / img.naturalHeight) - 1) > 0.01) odd.push('ratio');
          t.marks++;
          if (odd.length) t.spoiled++;
          for (const v of odd) t.why.add(v);
        });
        units.forEach((u, i) => {
          let life = t.lives[i].at(-1);
          for (const f of document.fonts) if (f.status === 'loaded') t.came[f.family.replace(/"/g, '')] ??= performance.now();
          if (document.documentElement.getAttribute('data-intro') === 'hide') return;
          if (!life || (keys[i] && life.ended)) t.lives[i].push((life = { name: '', faces: [], born: performance.now(), had: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')), ended: false }));
          if (!keys[i]) life.ended = true;
          if (!keys[i] || life.ended) return;
          const now = `${fam(u)}|${getComputedStyle(u).fontWeight}|${parseFloat(getComputedStyle(u).fontSize).toFixed(2)}`;
          if (life.faces.at(-1) !== now) life.faces.push(now);
          if (whole[i]) life.name = spots[i].textContent;
        });
        if (first) {
          range.selectNodeContents(first);
          const r = range.getBoundingClientRect();
          t.open.add(`${Math.round(r.left - at.left)} ${Math.round(r.top - at.top)}`);
        }
        words.forEach((n, i) => {
          range.selectNodeContents(n);
          t.lead[i].add(Math.round(range.getBoundingClientRect().left - at.left));
        });
        if (end) {
          range.selectNodeContents(end);
          const last = range.getBoundingClientRect();
          t.tail.add(Math.round(last.left - at.left));
          if (last.right > at.right + 0.5) t.out++;
        } else t.out++;
        spots.forEach((e, i) => {
          const name = e.textContent;
          t.place[i].add(Math.round(units[i].getBoundingClientRect().left - at.left));
          if (whole[i] && !(name in t.units) && fam(units[i]) === faces[name][0] && (!marks[i] || (marks[i].complete && marks[i].naturalWidth))) {
            const letter = ['x', 'u', 'v', 'w', 'z', 'n', 'm', 'r', 'o', 'e'].find((v) => name.includes(v));
            t.units[name] = units[i].outerHTML;
            t.files[name] = marks[i]?.currentSrc ?? '';
            pen.font = font(units[i]);
            const [low, wide] = [pen.measureText(letter).actualBoundingBoxAscent, pen.measureText(name).width];
            pen.font = font(p);
            t.face[name] = { family: fam(units[i]), weight: getComputedStyle(units[i]).fontWeight, size: parseFloat(getComputedStyle(units[i]).fontSize), text: e.getBoundingClientRect().width, wide, low, base: pen.measureText(letter).actualBoundingBoxAscent, other: pen.measureText(name).width };
            const alone = (fallback, face) => {
              pen.font = `${t.face[name].weight} ${t.face[name].size}px ${face ? `"${t.face[name].family}", ` : ''}${fallback}`;
              return pen.measureText(name).width;
            };
            t.face[name].held = Math.abs(alone('serif', true) - alone('monospace', true));
            t.face[name].apart = Math.abs(alone('serif', false) - alone('monospace', false));
            if (marks[i] && words[i]) size(name, marks[i], words[i], e.firstChild, units[i]);
          }
          if (t.keys[i].at(-1)?.[0] === keys[i]) return;
          if (t.keys[i].length) t.moved[i] ??= fired.due - fired.ms;
          t.keys[i].push([keys[i], fired.chain, fired.due]);
          if (whole[i]) t.shown[i].push(name);
          if (!keys[i] && t.shown[i].length) t.gone.add(t.shown[i].at(-1));
        });
        if (whole.every(Boolean)) t.pairs++;
        if (whole.every(Boolean) && spots[0].textContent === spots[1].textContent) t.same++;
        whole.forEach((v, i) => {
          if (v) return;
          t.typing++;
          if (!carets[i] || getComputedStyle(carets[i]).opacity !== '1') t.unlit++;
        });
      };
      new MutationObserver(look).observe(p, { subtree: true, childList: true, characterData: true, attributes: true });
      setInterval(look, 50);
      look();
    },
    [NAMES, LEADS, TAIL, OPEN, FACES],
  );

const typedOf = (page) =>
  page.evaluate(([leads, tail, open]) => {
    const t = window.__typed;
    const list = (v) => [...v];
    const p = document.querySelector('[data-site=typed]');
    const range = document.createRange();
    const edge = (node) => {
      range.selectNodeContents(node);
      return range.getBoundingClientRect();
    };
    const spots = [...p.querySelectorAll('[data-site=agent]')];
    const carets = [...p.querySelectorAll('.site-caret')].map((e) => e.getBoundingClientRect());
    const probe = p.appendChild(document.createElement('span'));
    const token = (name) => {
      probe.style.color = `var(${name})`;
      return getComputedStyle(probe).color;
    };
    const tokens = { muted: token('--muted'), border: token('--border'), page: getComputedStyle(document.body).backgroundColor };
    probe.remove();
    const boxes = [...p.querySelectorAll('[data-site=box]')].map((e) => {
      const r = e.getBoundingClientRect();
      const c = getComputedStyle(e);
      const sides = ['Top', 'Right', 'Bottom', 'Left'];
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, ground: c.backgroundColor, image: c.backgroundImage, shadow: c.boxShadow, ink: c.color, edges: sides.map((v) => `${c[`border${v}Width`]} ${c[`border${v}Style`]} ${c[`border${v}Color`]}`), radius: ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((v) => parseFloat(c[`border${v}Radius`])) };
    });
    const words = [];
    let end = null;
    let first = null;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.parentElement.closest('.sr-only')) continue;
      if (n.textContent === open) first = edge(n);
      if (leads.includes(n.textContent)) words.push(edge(n));
      if (n.textContent.trim() === tail) end = edge(n);
    }
    const at = p.getBoundingClientRect();
    const line = parseFloat(getComputedStyle(p).lineHeight);
    const row = (r) => (r ? Math.floor(((r.top + r.bottom) / 2 - at.top) / line) : -1);
    const rows = spots.map((e, i) => {
      const r = (e.closest('[data-site=box]') ?? e).getBoundingClientRect();
      const c = carets[i];
      const word = [...e.childNodes].find((n) => n.nodeType === 3);
      return { top: r.top, bottom: r.bottom, mid: (r.top + r.bottom) / 2, on: !!c && c.top + c.height / 2 > r.top && c.top + c.height / 2 < r.bottom, after: !!c && c.left >= (word ? edge(word).right : r.left) - 0.5 };
    });
    const ends = [...words, ...spots.map((e) => e.getBoundingClientRect()), ...carets, ...boxes].filter((r) => row(r) === row(end)).map((r) => r.right);
    return {
      ...t,
      asked: window.__timers?.asked ?? {},
      why: list(t.why),
      gone: list(t.gone),
      rested: window.__rested ?? null,
      starts: t.moved.filter((v) => v !== null),
      timing: { paint: performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint')?.startTime ?? NaN, fonts: performance.getEntriesByType('resource').filter((e) => e.name.endsWith('.woff2')).map((e) => [e.name.split('/').pop(), e.startTime, e.responseEnd]), marks: performance.getEntriesByType('resource').filter((e) => /\.(?:svg|png)$/.test(e.name) && !/favicon/.test(e.name)).map((e) => [e.name.split('/').pop(), e.startTime]) },
      open: list(t.open),
      stack: [first, words[0], spots[0]?.getBoundingClientRect(), words[1], spots[1]?.getBoundingClientRect(), end].map(row),
      place: t.place.map(list),
      lead: t.lead.map(list),
      tail: list(t.tail),
      tall: list(t.tall),
      top: list(t.top),
      drop: list(t.drop),
      under: list(t.under),
      said: list(t.said),
      carets: carets.length,
      rows,
      line,
      em: parseFloat(getComputedStyle(p).fontSize),
      high: p.getBoundingClientRect().height,
      boxes,
      tokens,
      boxed: t.boxed.map(list),
      held: boxes.length === 2 && carets.length === 2 && boxes.every((r, i) => carets[i].left >= r.left && carets[i].right <= r.right && carets[i].top + carets[i].height / 2 > r.top && carets[i].top + carets[i].height / 2 < r.bottom),
      gap: words[1] && boxes[0] ? words[1].left - boxes[0].right : NaN,
      space: end && boxes[1] ? end.left - boxes[1].right : NaN,
      low: !!end && !!rows[1] && (end.top + end.bottom) / 2 > rows[1].top && (end.top + end.bottom) / 2 < rows[1].bottom,
      last: !!end && end.right >= Math.max(...ends) - 0.5,
    };
  }, [LEADS, TAIL, OPEN]);

function hand(log, asked) {
  const votes = {};
  for (const v of log.slice(1)) votes[v[1]] = (votes[v[1]] ?? 0) + 1;
  const waits = asked[Object.keys(votes).sort((a, z) => votes[z] - votes[a])[0]] ?? [];
  const out = { texts: log.map((v) => v[0]), type: [], erase: [], pause: [], starts: [] };
  let steps = 0;
  for (let k = 1; k < log.length; k++) {
    for (let was = log[k - 1][0]; was !== log[k][0]; steps++) {
      const next = log[k][0].startsWith(was) ? log[k][0].slice(0, was.length + 1) : was.slice(0, -1);
      if (next.length < was.length) (FULL.includes(was) ? out.pause : out.erase).push(waits[steps]);
      else if (was) out.type.push(waits[steps]);
      if (FULL.includes(was)) out.starts.push(log[k][2]);
      was = next;
    }
  }
  return { ...out, lined: waits.length - steps >= 0 && waits.length - steps <= 1 };
}

function rhythm(log) {
  const out = { on: [], off: [], starts: [] };
  for (let k = 1; k < log.length; k++) {
    if (log[k - 1][0] < 2 || log[k][0] < 2) continue;
    (log[k][0] === 3 ? out.on : out.off).push(log[k][1]);
    out.starts.push(log[k][2]);
  }
  return out;
}

const ranged = (list, [low, high], kinds) => list.length >= 6 && list.every((v) => v >= low && v <= high) && new Set(list.map((v) => Math.round(v))).size >= kinds;
const near = (a, z, ms) => a.starts.filter((v) => z.starts.some((u) => Math.abs(u - v) <= ms)).length / Math.max(1, a.starts.length);
const reach = (list) => (list.length ? `${list.length} times from ${Math.round(Math.min(...list))} to ${Math.round(Math.max(...list))} ms` : 'no times');
const sized = (loc) =>
  loc.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { width: r.width, mid: r.top + r.height / 2, wide: e.offsetWidth, shift: getComputedStyle(e).transform };
  });
const scaled = (now, calm) => (calm?.width > 0 && now?.width > 0 ? now.width / calm.width : 0);
const steady = (typed) => typed.tall.length === 1 && Math.abs(typed.tall[0] - typed.line) < 1 && typed.top.length === 1 && typed.under.length === 1 && typed.drop.join() === '0' && typed.open.length === 1 && typed.lead[0].length === 1 && typed.place[0].length === 1 && typed.out === 0;
const placed = (typed) => `heights ${typed.tall.join(' ')}, line ${typed.line}, tops ${typed.top.join(' ')}, "${OPEN} ${LEADS[0]}" ${typed.open.join(' or ')} and ${typed.lead[0].join(' or ')} px and "${LEADS[1]}" ${typed.lead[1].length} places from the left, ${typed.out} moments past the column, sentence at ${typed.under.join(' ')}`;

async function walk(b, site, w, h, scheme) {
  const tag = `${scheme} ${w}x${h}`;
  const wide = w >= 1000;
  const other = scheme === 'light' ? 'dark' : 'light';
  const { ctx, page, errors, touch } = await context(b, { w, h, scheme });
  const cdp = touch && engine === 'chromium' ? await ctx.newCDPSession(page) : null;
  const asked = [];
  page.on('request', (r) => asked.push(r.url()));
  const tap = (loc) => (touch ? loc.tap() : loc.click());
  try {
    await ctx.addInitScript(seeded, 1);
    await page.goto(site.url);
    await ready(page);
    await watch(page);

    const first = [await box(page, '[data-site=logo]'), await box(page, 'h1'), await box(page, '[data-site=typed]'), await box(page, '[data-site=action] a >> nth=0'), await box(page, '[data-site=action] a >> nth=1')];
    check(`${tag} the logo, the h1, the typed line and both pills are inside the first screen`, first.every((r) => inside(r, w, h)), first.map(span).join(', '));
    const rows = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('h1'));
      const all = [...range.getClientRects()];
      return { count: new Set(all.map((r) => Math.round(r.top))).size, right: Math.max(...all.map((r) => r.right)), sentence: document.querySelectorAll('[data-site=line]').length };
    });
    check(`${tag} the h1 ${w >= 1200 ? 'stands on one row' : 'ends inside the screen on one row or more'}, ends inside the screen, and no sentence stands between the typed line and the pills`, (w >= 1200 ? rows.count === 1 : rows.count >= 1) && rows.right <= w && rows.sentence === 0, `${rows.count} rows that end at ${Math.round(rows.right)} px of ${w}, ${rows.sentence} sentences`);
    const frame = await box(page, '[data-site=demo]');
    const column = await box(page, '[data-site=column]');
    const wall = await box(page, '[data-site=wall]');
    check(`${tag} the demo frame starts under the wall`, !!frame && !!wall && wall.y > 0 && frame.y >= wall.y + wall.height, `wall ${span(wall)}, frame ${span(frame)}`);
    check(`${tag} the text column is ${w >= 720 ? 'between 600 and 700 px wide' : 'as wide as the screen allows'}`, !!column && (w >= 720 ? column.width >= 600 && column.width <= 700 : Math.abs(column.width - (w - (w >= 640 ? 64 : 32))) <= 1), `${Math.round(column?.width ?? 0)} px`);
    check(`${tag} the demo frame is ${wide ? 'wider than the text column and at most 1280 px' : 'no wider than the screen'}`, !!frame && !!column && (wide ? frame.width >= column.width + 200 && frame.width <= 1280.5 : frame.width <= w), `${Math.round(frame?.width ?? 0)} px`);
    await page.waitForTimeout(700);
    const rest = await top(page);

    let scene = await centre(page);
    const demo = await box(page, '[data-site=demo]');
    check(`${tag} the scene fits in one screen`, inside(scene, w, h) && inside(demo, w, h) && scene.height >= 200, scene && demo ? `scene ${Math.round(scene.width)} by ${Math.round(scene.height)}, frame ends at ${Math.round(demo.y + demo.height)}` : 'missing');
    await page.waitForTimeout(1600);
    const stood = { time: await readout(page), moment: await phase(page) };
    const bar = await page.evaluate(() => {
      const el = document.querySelector('[data-site=demo]');
      return { sliders: el.querySelectorAll('[role=slider], [data-slot=slider], input[type=range], [data-readout]').length, times: (el.innerText.match(/\d\d:\d\d/g) ?? []).length, high: Math.round(el.getBoundingClientRect().height - el.querySelector('[aria-roledescription=space]').getBoundingClientRect().height) };
    });
    check(`${tag} the demo has no slider and no clock`, bar.sliders === 0 && bar.times === 0 && bar.high === 0, `${bar.sliders} sliders, ${bar.times} times, ${bar.high} px under the scene`);
    const single = await page.evaluate(() => {
      const el = document.querySelector('[aria-roledescription=space]');
      const named = [document.body.textContent, ...[...document.querySelectorAll('[aria-label], [title], [alt]')].flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('alt')])].filter((v) => /harbor|lantern/i.test(v ?? ''));
      return { stacks: Number(el.dataset.stacks), plates: [...el.querySelectorAll('[data-label=plate]')].map((e) => e.textContent), named: named.length, frames: Number(el.dataset.frames) };
    });
    check(`${tag} the demo draws one stack with the label ${SCENE.plate} and the page holds no text harbor or lantern`, single.stacks === 1 && single.plates.join() === SCENE.plate && single.named === 0, `${single.stacks} stacks, labels ${single.plates.join(' ') || 'none'}, ${single.named} texts with a project name`);
    await page.evaluate(() => {
      const demo = document.querySelector('[data-site=demo]');
      const seen = (window.__line = { boxes: [], lines: [] });
      const look = () => {
        const canvas = demo.querySelector('canvas')?.getBoundingClientRect();
        const text = demo.querySelector('[data-site=moment]')?.textContent.trim();
        if (!canvas) return;
        const d = demo.getBoundingClientRect();
        const box = [d.height, canvas.left - d.left, canvas.top - d.top, canvas.width, canvas.height].map((v) => Math.round(v * 10) / 10).join(' ');
        if (!seen.boxes.includes(box)) seen.boxes.push(box);
        if (text && !seen.lines.includes(text)) seen.lines.push(text);
      };
      new MutationObserver(look).observe(demo, { attributes: true, attributeFilter: ['data-moment'], childList: true });
      look();
    });

    await page.mouse.move(2, 2);
    await pressed(page, touch).catch(() => {});
    await waitFor(async () => (await phase(page)) === 'save', 8000, 30);
    await page.waitForTimeout(400);
    const played = { time: await readout(page), moment: await phase(page), frames: (await space(page))?.frames };
    check(`${tag} the demo stands still until a press on Watch demo, plays after that press, and the page stays at the top until a press`, stood.time === STORY && stood.moment === 'still' && played.moment === 'save' && played.time > 0 && played.time < STORY && rest === 0, `${secs(stood.time)} into the story in the moment ${stood.moment} before the press and ${secs(played.time)} in the moment ${played.moment} after, scroll ${rest} before the first press`);
    const early = played.frames === 0 ? await paint(page) : null;
    await waitFor(async () => (await phase(page)) === 'still', 45000, 60);
    await page.waitForTimeout(600);

    const toggle = page.locator('nav [role=switch]');
    const was = await toggle.getAttribute('aria-checked').catch(() => null);
    await page.evaluate(() => scrollTo(0, 0));
    const wears = () => page.evaluate(() => [...document.querySelectorAll('[data-site=typed] [data-site=unit]')].map((u) => u.querySelector('[data-site=mark] img')?.currentSrc ?? ''));
    await page.evaluate(
      () =>
        new Promise((done) => {
          const was = new Map();
          const end = performance.now() + 45000;
          const look = () => {
            for (const box of document.querySelectorAll('[data-site=typed] [data-site=box]')) {
              const whole = !!box.querySelector('.site-caret[data-blink]') && /-on-/.test(box.querySelector('[data-site=mark] img')?.currentSrc ?? '');
              if ((whole && was.get(box) === false) || performance.now() > end) return done();
              was.set(box, whole);
            }
            setTimeout(look, 30);
          };
          look();
        }),
    );
    const worn0 = (await wears()).map(worn);
    await tap(toggle).catch(() => {});
    const worn1 = (await wears()).map(worn);
    const swapped = worn0.map((v, i) => [v, worn1[i]]).filter(([v, x]) => v && x);
    check(`${tag} the marks follow the theme switch at once`, swapped.some(([v]) => v.includes('-on-')) && swapped.every(([v, x]) => (v.includes('-on-') ? bare(v).endsWith(`-on-${scheme}`) && bare(x) === bare(v).replace(`-on-${scheme}`, `-on-${other}`) : x === v)), swapped.map((v) => v.join(' then ')).join(', '));
    await tap(toggle).catch(() => {});
    scene = await centre(page);
    const flip = async () => {
      await page.evaluate(() => scrollTo(0, 0));
      await tap(toggle).catch(() => {});
      scene = await centre(page);
      await page.waitForTimeout(500);
      const shot = await paint(page);
      return { ground: await ground(page), light: shot.light, lime: shot.lime, on: await toggle.getAttribute('aria-checked').catch(() => null) };
    };
    const under = async () => {
      const line = await box(page, '[data-site=moment]');
      const hide = await page.addStyleTag({ content: '[data-site=moment] { visibility: hidden !important; }' });
      const { w: wide, h: high, n, px } = decode(await page.screenshot({ clip: line }));
      await hide.evaluate((el) => el.remove());
      let inked = 0;
      for (let i = 0; i < wide * high; i++) if (Math.abs(px[i * n] - px[0]) > 20 || Math.abs(px[i * n + 1] - px[1]) > 20 || Math.abs(px[i * n + 2] - px[2]) > 20) inked++;
      return inked;
    };
    const { drawn, covered, forced, home } = await rested(page, async () => ({ drawn: await paint(page), covered: await under(), forced: await flip(), home: await flip() }));
    check(`${tag} the scene draws real pixels`, drawn.share > 0.02 && drawn.blue > 400, `${drawn.inked} pixels off the ground, ${(drawn.share * 100).toFixed(1)} percent of the scene, ${drawn.blue} in the accent`);
    check(`${tag} every colour of the scene is a gray of the page, the pink of a save, the one blue or the lime of the rule, apart from at most 60 pixels where two coloured lines cross`, drawn.blue > 400 && drawn.pink > 40 && drawn.odd <= 60, `${drawn.odd} pixels of another hue beside ${drawn.pink} pink, ${drawn.blue} blue and ${drawn.lime} lime pixels`);
    const token = await page.evaluate(() => ['--rule', '--background'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()));
    const acts = await keys(page);
    const least = Math.min(...Object.values(acts.tokens).map((v) => apart(hex(v), token[1])));
    check(
      `${tag} the pink of a save, the blue of a read and the lime of a rule each have a contrast of at least 4.5 to 1 against the ground, and no line of words stands under the still picture`,
      least >= 4.5 && acts.line.trim() === '' && !acts.words.length && new Set(Object.values(acts.tokens)).size === 3,
      `${Object.entries(acts.tokens).map(([k, v]) => `${k} ${hex(v)} at ${apart(hex(v), token[1]).toFixed(1)} to 1`).join(', ')}, still line "${acts.line.trim()}"`,
    );
    check(
      `${tag} the frame of the rule is drawn in the lime token of a hue between 62 and 80 degrees with a contrast of at least 3 to 1 against the ground, in both themes, and no lime is drawn before the rule`,
      drawn.limed >= 62 && drawn.limed <= 80 && apart(token[0], token[1]) >= 3 && drawn.lime > 150 && forced.lime > 150 && early?.lime === 0,
      `token ${token[0]} with a hue of ${drawn.limed.toFixed(0)} degrees and ${apart(token[0], token[1]).toFixed(1)} to 1, ${drawn.lime} lime pixels with the frame, ${forced.lime} in the other theme and ${early ? early.lime : 'no picture'} before the rule`,
    );

    const look = await page.evaluate(() => ({ ground: getComputedStyle(document.body).backgroundColor, tones: [getComputedStyle(document.body).color, getComputedStyle(document.querySelector('footer')).borderTopColor] }));
    const seen = (site.tones[scheme] ??= look.tones);
    check(`${tag} the page follows the system theme`, look.ground === GROUND[scheme] && seen.join() === look.tones.join() && (!site.tones[other] || look.tones.every((v, i) => v !== site.tones[other][i])), `ground ${look.ground}, text ${look.tones[0]}, footer rule ${look.tones[1]}`);

    const key = `${w}x${h}`;
    const mine = ((site.light[key] ??= {})[scheme] = { own: drawn.light, forced: forced.light });
    const twin = site.light[key][other];
    const same = !twin || (Math.abs(forced.light - twin.own) <= 4 && Math.abs(twin.forced - mine.own) <= 4);
    check(
      `${tag} the theme switch turns the page and the scene to the other theme and back`,
      was === String(scheme === 'dark') && forced.on === String(scheme !== 'dark') && forced.ground === GROUND[other] && Math.abs(forced.light - drawn.light) > 40 && home.ground === GROUND[scheme] && Math.abs(home.light - drawn.light) <= 4 && same,
      `scene light ${drawn.light.toFixed(1)} to ${forced.light.toFixed(1)} to ${home.light.toFixed(1)}${twin ? `, the ${other} run had ${twin.own.toFixed(1)} and ${twin.forced.toFixed(1)}` : ''}`,
    );

    const id = await open(page, touch, drawn.spots);
    const title = id ? ((await page.locator('[data-panel] h2').textContent()) ?? '').trim() : '';
    check(`${tag} a press on a slab opens a card`, !!id && title.length > 3, `item ${id}, ${title}`);
    if (touch) await page.locator('[data-slot=sheet-close]').tap().catch(() => {});
    else await page.mouse.click(4, 4);
    const closed = await waitFor(async () => !(await panel(page)), 3000);
    check(`${tag} the card can be closed`, !!id && closed);

    const said = [];
    await rested(page, async () => {
      await page.keyboard.press('Escape');
      await page.locator('[aria-roledescription=space]').focus();
      await page.keyboard.press('ArrowRight');
    });
    for (let n = 0; n < 60; n++) {
      const id = await waitFor(async () => ((await noted(page)) !== said.at(-1)?.id ? await noted(page) : null), 600, 20);
      if (!id) break;
      said.push({ id, text: ((await page.locator('[data-told]').textContent()) ?? '').trim() });
      await page.keyboard.press('ArrowRight');
    }
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.activeElement?.blur());
    const tiny = await page.evaluate(() => [...document.querySelectorAll('[data-site=demo] [data-label]')].map((e) => e.innerText));
    const wrong = faults([...tiny, ...said.map((v) => v.text), (await page.locator('[aria-roledescription=space]').getAttribute('aria-label')) ?? '']);
    const loud = tiny.filter((v) => v.trim().split(/\s+/).length > 3);
    check(`${tag} the wording rules hold in every text of the scene and every label has three words at most`, tiny.length >= 8 && said.length >= 11 && new Set(said.map((v) => v.text)).size >= 11 && !wrong.length && !loud.length, `${tiny.length} labels, ${said.length} headlines${[...wrong, ...loud].length ? `, ${[...wrong, ...loud].slice(0, 3).join(' | ')}` : ''}`);
    await page.waitForTimeout(600);

    const cx = scene.x + scene.width / 2;
    const cy = scene.y + scene.height / 2;
    const from = await top(page);
    if (touch && cdp) await touchDrag(page, cdp, cx, cy + 70, cx, cy - 130);
    else {
      await page.mouse.move(cx, cy);
      await page.mouse.wheel(0, 320);
    }
    const moved = await waitFor(async () => ((await top(page)) > from + 60 ? (await top(page)) - from : 0), 2000);
    check(`${tag} the page scrolls from over the scene`, moved > 60, `scrolled ${moved}`);
    await settle(page);
    await page.mouse.move(2, 2);
    scene = await centre(page);
    await page.waitForTimeout(300);

    const before = await labels(page);
    const held = await top(page);
    await drag(page, touch, cdp, scene.x + scene.width * 0.8, scene.y + scene.height * 0.9, scene.x + scene.width * 0.4, scene.y + scene.height * 0.9);
    await page.waitForTimeout(600);
    const after = await labels(page);
    const turned = before.length && after.length ? Math.max(...before.map((a, i) => Math.hypot(a.x - (after[i]?.x ?? a.x), a.y - (after[i]?.y ?? a.y)))) : 0;
    check(`${tag} a drag turns the scene`, turned > 8 && (await top(page)) === held, `label moved ${turned.toFixed(1)} px`);

    const o = await across(page, w);
    check(`${tag} nothing is wider than the screen`, o.ok, o.text);

    const s = await shape(page);
    check(`${tag} the page has exactly one h1 and four h2, the heading of the wall, the heading of the table, the heading of the graph and then FAQ`, s.h1.length === 1 && s.h1[0] === PROBLEM && s.h2.join(' | ') === `${WALL} | ${HEADING} | ${GRAPH} | FAQ`, `h1 ${s.h1.join(' and ')}, h2 ${s.h2.join(' and ')}`);
    const sentences = (a) => (a.match(/[.!?](?=\s|$)/g) ?? []).length;
    const weak = s.items.filter((i) => !i.q.endsWith('?') || i.a.length < 20 || sentences(i.a) !== 1);
    check(`${tag} ten questions exist and each has an answer of one sentence`, s.items.length === 10 && !weak.length, `${s.items.length} questions${weak.length ? `, weak ${weak.map((i) => i.q).join(' ')}` : ''}`);
    const rowed = s.rows.length === 10;
    const honest = s.items.find((v) => v.q === 'Is agent-ctx made by one of these companies?');
    check(`${tag} one FAQ row says that agent-ctx is independent of every company named on the page and that Junie and the Junie logo belong to JetBrains, with one link to www.jetbrains.com in the style of the other links`, honest?.a === 'No, agent-ctx is independent and not endorsed by any company named on this page, and each product name and logo belongs to the company of that product, with Junie and the Junie logo owned by JetBrains.' && honest.links.length === 1 && honest.links[0][0] === 'JetBrains' && honest.links[0][1] === 'https://www.jetbrains.com/' && s.kin.length > 1 && s.kin.every((v) => v === honest.links[0][2]), `${honest?.a ?? 'missing'} with the links ${honest?.links.map((v) => `${v[0]} to ${v[1]} in ${v[2]}`).join(', ') || 'none'} against ${[...new Set(s.kin)].join(' or ')}`);
    const listed = [...new Set(fs.readFileSync(SETUP, 'utf8').split('\n').map((l) => /^\| ([^|`]+?) \| /.exec(l)?.[1]).filter((v) => v && !/^(?:For|Agent|The program|The memory)\b/.test(v)).map((v) => v.replace(/^The /, '').replace(/ (?:after the (?:curl|npx) line|on macOS and Linux|on macOS|on Linux|on Windows)$/, '').replace(/^Grok Build (?:desktop|terminal) app$/, 'Grok Build').replace(/^Warp (?:desktop app|terminal agent)$/, 'Warp')))];
    const agents = s.items.find((v) => v.q === ASKED)?.a ?? '';
    const ranked = [...TABLE.map((r) => r.name), ...listed.filter((n) => !TABLE.some((r) => r.name === n))];
    const spots = ranked.map((n) => agents.indexOf(n));
    const typedIn = NAMES.map((n) => (n === 'Claude desktop' ? 'Claude desktop app' : n)).filter((n) => !agents.includes(n));
    check(`${tag} the FAQ row about the agents names every agent of docs/setup.md and every typed name, with the agents of web/src/tested.json first in the order of that file as tested in full, then the agents tested for the connection, then the agents built from the documents of each vendor`, listed.length >= 8 && TABLE.length > 0 && spots.every((v) => v >= 0) && TABLE.every((r, i) => spots[i] < agents.indexOf('are tested in full') && (!i || spots[i] > spots[i - 1])) && spots.slice(TABLE.length).every((v) => v > agents.indexOf('are tested in full')) && agents.indexOf('are tested for the connection') > agents.indexOf('are tested in full') && agents.indexOf('are built from the documents of each vendor') > agents.indexOf('are tested for the connection') && !typedIn.length && agents === ANSWER, `${listed.length} agents in docs/setup.md and ${TABLE.length} in web/src/tested.json, ${ranked.filter((n, i) => spots[i] < 0).join(', ') || 'none'} missing, ${typedIn.join(', ') || 'no'} typed name missing, ${spots.every((v, i) => !i || v > spots[i - 1]) ? 'in order' : 'out of order'}, ${agents === ANSWER ? 'the plain list' : `another text, ${agents.slice(0, 60)}`}`);
    if (wide) check(`${tag} every question starts left of the answer of the same row and on the same top line`, rowed && s.rows.every((r) => r.share > 0.25 && r.share < 0.42 && Math.abs(r.top[0] - r.top[1]) <= 2), `${s.rows.length} rows, the answer starts after ${s.rows.map((r) => Math.round(r.share * 100)).join(' ')} percent of the row`);
    else check(`${tag} each answer starts below the question of the same row`, rowed && s.rows.every((r) => r.top[1] >= r.end - 0.5 && Math.abs(r.left[0] - r.left[1]) < 1), `${s.rows.length} rows, ${s.rows.map((r) => Math.round(r.top[1] - r.end)).join(' ')} px under the question`);
    check(`${tag} every FAQ row has a top line of 1 px in the border colour`, rowed && s.rows.every((r) => r.line === `1px solid ${s.rule}`), `${[...new Set(s.rows.map((r) => r.line))].join(' | ')} with the border colour ${s.rule}`);
    if (wide) check(`${tag} the question has the weight, the size and the colour of the answer`, rowed && s.rows.every((r) => r.same && r.weight[0] === r.weight[1]), `weights ${s.rows[0]?.weight.join(' and ')}`);
    else check(`${tag} the stacked question is a little heavier than the answer at the same size and colour`, rowed && s.rows.every((r) => r.same && r.weight[0] > r.weight[1] && r.weight[0] <= 500), `weights ${s.rows[0]?.weight.join(' and ')}`);
    check(`${tag} the name agent-ctx is never broken across two lines in the FAQ`, s.named === 10 && !s.split.length, `${s.named} times${s.split.length ? `, broken in ${s.split.join(' | ')}` : ''}`);
    check(`${tag} no small label sits above a heading or beside the demo`, !s.marks.length, s.marks.join(' | '));
    check(`${tag} fewer than 60 words stand outside the FAQ, the table, the graph, the wall and the demo frame`, s.words > 20 && s.words < 60, `${s.words} words`);
    check(`${tag} the top bar holds the GitHub link and the theme switch and nothing else`, !!s.nav && s.nav.parts === 3 && s.nav.toggles === 1 && s.nav.links.length === 1 && s.nav.links[0] === HOME && s.nav.text.join(' ') === 'GitHub Dark', s.nav ? s.nav.text.join(' ') : 'missing');
    check(
      `${tag} the main pill goes to GitHub, the plain pill to the FAQ, and the testing line shows`,
      s.pills.length === 2 && s.pills[0].join() === ['View on GitHub', HOME, 'default'].join() && s.pills[1].join() === ['Read the FAQ', '#faq', 'outline'].join() && /first release is being tested/.test(s.status),
      s.pills.map((p) => p[0]).join(' and '),
    );
    const caps = Object.fromEntries([...fs.readFileSync(path.join(web, '..', 'core', 'src', 'model.ts'), 'utf8').matchAll(/export const (FIRST_CHARS|CALL_CHARS) = (\d+);/g)].map((m) => [m[1], Number(m[2])]));
    const sized = (n) => `${n.toLocaleString('en-US')} characters, about ${Math.round(n / 4)} tokens`;
    const room = s.items[1] ?? { q: '', a: '' };
    check(
      `${tag} the second question of the FAQ asks whether the memory fills the context window, and the answer names the cap of the first block and the cap of one later answer as the code has them, in characters and in tokens at four characters per token`,
      room.q === ROOM_ASKED && room.a === ROOM_ANSWER && caps.FIRST_CHARS > 0 && caps.CALL_CHARS > 0 && room.a.includes(`at most ${sized(caps.FIRST_CHARS)}`) && room.a.includes(`adds at most ${sized(caps.CALL_CHARS)}`),
      `${room.q} ${room.a.slice(0, 90)}, caps ${caps.FIRST_CHARS} and ${caps.CALL_CHARS} in core/src/model.ts`,
    );
    check(`${tag} no bar and no drawing stands in the FAQ`, s.items.length === 10 && s.bars === 0, `${s.bars} found`);
    check(`${tag} the footer holds the licence, the repository link and the cookie sentence${wide ? ' in one line' : ''}`, !!s.foot && /\bMIT\b/.test(s.foot.text) && s.foot.links.includes(HOME) && /No cookie is set/.test(s.foot.text) && /another host/.test(s.foot.text) && (!wide || new Set(s.foot.tops).size === 1), s.foot ? `${new Set(s.foot.tops).size} lines` : 'missing');

    const t = await texts(page);
    const bad = faults(t.out);
    check(`${tag} the wording rules hold in every text node`, t.out.length > 40 && !bad.length, bad.slice(0, 4).join(' | '));
    check(`${tag} a question mark stands only on the ten questions`, !t.asked.length, t.asked.slice(0, 3).join(' | '));
    check(`${tag} no setup prompt is shown`, !t.out.join('\n').includes('setup.md') && !(await page.locator('[data-site=install]').count()));

    await waitFor(() => page.evaluate(() => window.__typed.shown.every((v) => v.length >= 2)), 15000);
    const typed = await typedOf(page);
    const level = typed.rows.length === 2 && Math.abs(typed.rows[0].top - typed.rows[1].top) < 1;
    const spaced = (v) => v > 0.15 * typed.em && v < 0.45 * typed.em;
    const tight = (v) => v > -0.5 && v < 0.1 * typed.em;
    const stacked = `rows ${typed.stack.map((v) => v + 1).join(' ')} for "${OPEN}", "${LEADS[0]}", the first name, "${LEADS[1]}", the second name and the full stop, ${Math.round(typed.high)} px tall with a line height of ${typed.line} px`;
    if (wide) {
      check(`${tag} the typed sentence is one line`, typed.carets === 2 && level && Math.abs(typed.high - typed.line) < 1, `${Math.round(typed.high)} px tall with a line height of ${typed.line} px`);
      check(`${tag} the first box stands before "to" with one word space`, level && typed.rows[0].on && typed.rows[0].after && spaced(typed.gap), `${typed.gap.toFixed(1)} px from the first box to the next word`);
    } else check(`${tag} the typed block has three rows, "${OPEN}" on row one, "${LEADS[0]}" with the first name on row two and "${LEADS[1]}" with the second name on row three`, typed.carets === 2 && typed.rows.length === 2 && typed.rows.every((r) => r.on && r.after) && typed.stack.join(' ') === '0 1 1 2 2 2' && Math.abs(typed.high - 3 * typed.line) < 1, stacked);
    check(`${tag} the full stop stands outside the second box, right after that box, and ends the row of the second name`, typed.rows.length === 2 && typed.rows[1].on && typed.rows[1].after && tight(typed.space) && typed.low && typed.last, `${typed.space.toFixed(1)} px from the second box to the full stop`);
    const [one, two] = typed.boxes;
    const lum = (text) => {
      const [r, g, b] = text.match(/[\d.]+/g).slice(0, 3).map((v) => Number(v) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const against = (a, z) => (Math.max(lum(a), lum(z)) + 0.05) / (Math.min(lum(a), lum(z)) + 0.05);
    const both = typed.boxes.length === 2;
    check(`${tag} the ground of both boxes is the muted token and the border is a hairline in the border token, and both differ from the ground of the page`, both && typed.boxes.every((v) => v.ground === typed.tokens.muted && v.ground !== typed.tokens.page && v.image === 'none' && v.shadow === 'none' && v.edges.every((e) => e === `1px solid ${typed.tokens.border}`)) && typed.tokens.border !== typed.tokens.page, both ? `ground ${one.ground} with the token ${typed.tokens.muted}, border ${one.edges[0]} with the token ${typed.tokens.border}, page ${typed.tokens.page}` : `${typed.boxes.length} boxes`);
    check(`${tag} each box has a corner radius of about a third of an em`, both && typed.boxes.every((v) => v.radius.every((r) => r > 0.28 * typed.em && r < 0.4 * typed.em)), both ? `${one.radius.join(' ')} px at ${typed.em} px` : `${typed.boxes.length} boxes`);
    check(`${tag} each cursor stands inside the box of that name after the last letter`, typed.held && typed.rows.every((r) => r.on && r.after), `${typed.boxes.length} boxes and ${typed.carets} cursors`);
    check(`${tag} an empty box keeps a small width that holds the cursor`, typed.bare.every((v) => v.length > 0 && v.every((w) => w > 0.5 * typed.em && w < 1.6 * typed.em)), typed.bare.map((v) => (v.length ? `${Math.min(...v).toFixed(1)} px in ${v.length} looks` : 'never seen empty')).join(' and '));
    const play = typed.pad.map((v) => (v.length ? Math.max(...v) - Math.min(...v) : NaN));
    check(`${tag} the width of each box follows the letters in the same step with no transition`, typed.pad.every((v) => v.length > 20) && play.every((v) => v < 0.3) && typed.eased === 0, `${typed.pad.map((v, i) => `${v.length} looks with ${play[i].toFixed(2)} px of play`).join(' and ')}, ${typed.eased} looks with a transition`);
    check(`${tag} no box changes height or top while the names change`, typed.boxed.every((v) => v.length === 1) && typed.tall.length === 1, typed.boxed.map((v) => v.join(' or ') || 'no box').join(' and '));
    if (!wide) check(`${tag} the boxes of row two and row three keep a gap of at least 4 px`, both && two.top - one.bottom >= 4, both ? `${(two.top - one.bottom).toFixed(1)} px` : `${typed.boxes.length} boxes`);
    check(`${tag} the text in each box has a contrast of at least 4.5 to 1 against the box`, both && typed.boxes.every((v) => against(v.ink, v.ground) >= 4.5), both ? `${against(one.ink, one.ground).toFixed(1)} to 1` : `${typed.boxes.length} boxes`);
    check(`${tag} each spot of the typed block shows at least two agent names over time`, typed.shown.every((v) => new Set(v).size >= 2), typed.shown.map((v) => v.join(', ')).join(' and '));
    check(`${tag} the two spots never show the same complete name at one moment`, typed.pairs > 0 && typed.same === 0, `${typed.same} of ${typed.pairs} moments with two complete names`);
    if (wide) check(`${tag} the typed line keeps one height, "${OPEN} ${LEADS[0]}" never moves and the words after the first name move sideways`, steady(typed) && typed.lead[1].length > 1 && typed.tail.length > 1, placed(typed));
    else check(`${tag} the typed block stays three rows tall and no name and nothing under the block moves`, typed.tall.length === 1 && Math.abs(typed.tall[0] - 3 * typed.line) < 1 && typed.under.length === 1 && typed.open.length === 1 && typed.place.every((v) => v.length === 1) && typed.lead.every((v) => v.length === 1) && typed.tail.length > 1 && typed.out === 0, `heights ${typed.tall.join(' ')}, line ${typed.line}, names ${typed.place.map((v) => v.join(' or ')).join(' and ')} px from the left, sentence at ${typed.under.join(' ')}`);
    check(`${tag} the cursor that types stays lit`, typed.typing > 0 && typed.unlit === 0, `${typed.unlit} of ${typed.typing} moments with a dark cursor in a word`);
    const underlined = await page.evaluate(() => {
      const p = document.querySelector('[data-site=typed]');
      return [p, ...p.querySelectorAll('*')].filter((e) => getComputedStyle(e).textDecorationLine !== 'none').length;
    });
    const inked = await page.evaluate(() => ({ text: getComputedStyle(document.body).color, logo: [...new Set([...document.querySelectorAll('[data-site=logo] [data-part]')].map((e) => getComputedStyle(e).fill))] }));
    check(`${tag} the logo has the foreground colour of the page`, inked.logo.length === 1 && inked.logo[0] === inked.text, `logo ${inked.logo.join(' ') || 'missing'}, text ${inked.text}`);
    check(`${tag} no word of the typed sentence has an underline`, underlined === 0, `${underlined} underlined parts`);
    check(`${tag} screen readers get one still sentence and no live updates while names change`, s.spoken === SPOKEN && typed.said.length === 1 && !s.live, typed.said.join(' | '));

    const line = await page.evaluate(() => {
      const p = document.querySelector('[data-site=moment]');
      const cs = getComputedStyle(p);
      return { ...window.__line, ink: cs.color, ground: getComputedStyle(document.body).backgroundColor, size: parseFloat(cs.fontSize), page: cs.fontFamily === getComputedStyle(document.body).fontFamily, plain: cs.backgroundImage === 'none' && cs.backgroundColor === 'rgba(0, 0, 0, 0)' && cs.borderTopWidth === '0px' && cs.boxShadow === 'none', quiet: p.getAttribute('aria-hidden') === 'true' && !p.closest('[aria-live], [role=status], [role=alert]') };
    });
    const lines = line.lines;
    const flawed = faults([...lines, (await page.locator('[aria-roledescription=space]').getAttribute('aria-label')) ?? '']);
    check(
      `${tag} the line of the moment is plain text in the page font of at least 16 px with a contrast of at least 4.5 to 1, stands over no part of the drawing, never changes the height of the demo or the place of the canvas, is not announced and passes the wording rules`,
      lines.length >= 3 && line.boxes.length === 1 && line.page && line.plain && line.quiet && line.size >= 16 && against(line.ink, line.ground) >= 4.5 && covered === 0 && !flawed.length,
      `${lines.length} lines, ${line.boxes.length} sets of boxes, ${line.size} px, ${against(line.ink, line.ground).toFixed(1)} to 1, ${covered} drawn pixels under the line${flawed.length ? `, ${flawed.slice(0, 2).join(' | ')}` : ''}`,
    );

    const axe = await new AxeBuilder({ page }).analyze();
    const hits = axe.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')}`));
    check(`${tag} the page has no accessibility violation`, !hits.length, hits.slice(0, 4).join(' | '));

    check(`${tag} no cookie is set and nothing is stored`, s.cookie === '' && s.kept === 0 && !(await ctx.cookies()).length);
    const away = asked.filter((u) => !u.startsWith(site.url));
    check(`${tag} every request stays under ${BASE} on the local server`, asked.length > 3 && !away.length, `${asked.length} requests${away.length ? `, away ${away.slice(0, 3).join(' ')}` : ''}`);
    check(`${tag} the page has no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

async function layered(b, site, w, h, played) {
  const tag = `dark ${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h, scheme: 'dark' });
  try {
    await page.goto(site.url);
    await ready(page);
    const pointed = () =>
      page.evaluate(() => {
        const card = document.querySelector('[data-card]');
        const [x, y] = (card?.dataset.at ?? '').split(' ').map(Number);
        return card?.dataset.told && Number.isFinite(y) ? { id: card.dataset.told, x, y } : null;
      });
    const twice = async (test, ms) => {
      const first = await waitFor(async () => {
        const v = await pointed();
        return v && test(v) ? v : null;
      }, ms, 15);
      if (!first) return null;
      await page.waitForTimeout(40);
      const again = await pointed();
      return again && test(again) ? again : null;
    };
    const out = () => page.evaluate(() => Number(document.querySelector('[aria-roledescription=space]').dataset.out));
    const step = w < 600 ? 2 : 3;
    let got = { layers: [], run: [], calm: false };
    let scene = null;
    for (let n = 0; n < 3 && !(got.calm && got.run.length >= 12); n++) {
      await page.keyboard.press('Escape');
      await page.mouse.move(2, 2);
      await page.evaluate(() => delete document.querySelector('[data-card]')?.dataset.at);
      scene = await centre(page);
      if (played) {
        await replayed(page, touch);
        await waitFor(async () => (await phase(page)) === 'save' && (await readout(page)) < 2500, 8000, 40);
      } else await quieted(page, touch);
      await page.locator('[aria-roledescription=space]').focus();
      const spots = [];
      for (let k = 0; k < 14; k++) {
        await page.keyboard.press('ArrowRight');
        const last = spots.at(-1);
        const next = await twice((v) => v.id !== last?.id && (v.x !== last?.x || v.y !== last?.y), 700);
        if (!next) break;
        spots.push(next);
      }
      const edge = spots.map((v) => Math.round(v.x)).sort((a, z) => spots.filter((v) => Math.round(v.x) === z).length - spots.filter((v) => Math.round(v.x) === a).length)[0];
      const layers = spots.filter((v) => Math.abs(v.x - edge) < 1.5).sort((a, z) => z.y - a.y);
      const top = layers.at(-1);
      const run = [];
      for (let k = 0; top && k < 90; k++) {
        const at = { x: top.x, y: top.y - 5 - k * step };
        await page.mouse.move(scene.x + at.x, scene.y + at.y);
        const seen = await twice((v) => Math.abs(v.x - at.x) < 0.6 && Math.abs(v.y - at.y) < 0.6, 300);
        if (!seen) break;
        run.push(seen);
      }
      if (layers[0]) await page.mouse.move(scene.x + layers[0].x, scene.y + layers[0].y);
      got = { layers, run, top, calm: (played ? (await readout(page)) < 4300 : (await phase(page)) === 'still') && (await space(page)).sheets === layers.length };
    }
    const { layers, run, top } = got;
    const other = run.filter((v) => v.id !== top?.id);
    const mine = played ? run : run.filter((v) => v.id === top?.id);
    const aim = mine[Math.floor(mine.length / 2)];
    const notes = new Set(other.map((v) => v.id)).size;
    const free = played ? !other.length : mine.length >= 12 && notes <= 3;
    const band = async () => {
      const hide = await page.addStyleTag({ content: '[data-label], [data-told], [data-site=moment] { visibility: hidden !important; }' });
      const shot = decode(await page.screenshot({ clip: { x: scene.x + aim.x - 2, y: scene.y, width: 5, height: scene.height } }));
      await hide.evaluate((el) => el.remove());
      return shot;
    };
    let above = 0;
    let below = 0;
    if (aim && layers[0]) {
      await waitFor(async () => (await pointed())?.id === layers[0].id, 800, 20);
      await page.waitForTimeout(120);
      const dim = await band();
      await page.mouse.move(scene.x + aim.x, scene.y + aim.y);
      await waitFor(async () => Math.abs(((await pointed())?.y ?? -99) - aim.y) < 0.6, 800, 20);
      await page.waitForTimeout(120);
      const lit = await band();
      for (let y = 0; y < lit.h; y++) {
        let gain = 0;
        for (let x = 0; x < lit.w; x++) for (let c = 0; c < 3; c++) gain = Math.max(gain, lit.px[(y * lit.w + x) * lit.n + c] - dim.px[(y * dim.w + x) * dim.n + c]);
        if (gain > 30 && y < aim.y - 4) above++;
        if (gain > 30 && y > aim.y + 4) below++;
      }
    }
    const calm = got.calm && (played ? (await readout(page)) < 4300 : (await phase(page)) === 'still');
    if (aim) await press(page, touch, scene.x + aim.x, scene.y + aim.y);
    const opened = await waitFor(() => panel(page), 3000);
    const share = await waitFor(async () => ((await out()) >= 35 ? await out() : 0), 2500, 30);
    await page.waitForTimeout(700);
    const rest = await out();
    await page.keyboard.press('Escape');
    const back = await waitFor(async () => (await out()) === 0 && !(await panel(page)), 2500, 30);
    await page.mouse.move(2, 2);
    check(
      played ? `${tag} with a real pointer on the top face of the stack the top layer is lit at every point, and after a real click that layer is out by 35 to 45 percent of the side and back after Escape` : `${tag} in the still state a real pointer on the top face of the stack lights the top layer at every point that none of the three other read notes above the stack covers, and after a real click that layer is out by 35 to 45 percent of the side and back after Escape`,
      calm && layers.length >= (played ? 4 : 10) && run.length >= 12 && free && above > 0 && below > 0 && opened === top.id && share >= 35 && rest >= 35 && rest <= 45 && back && !errors.length,
      `${layers.length} layers, the card of the top layer at ${run.length - other.length} of ${run.length} points of the top face${notes ? ` and the cards of ${notes} other notes at the rest` : ''}, ${above} lit rows above the pointer and ${below} below, out by ${rest} percent after the click on ${opened === top?.id ? 'the top layer' : 'another part'}, ${back ? 'back' : 'not back'} after Escape${calm ? '' : ', the story did not stand still'}${errors.length ? `, ${errors[0]}` : ''}`,
    );
  } finally {
    await ctx.close();
  }
}

async function watched(b, site, w, h) {
  const tag = `dark ${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h, scheme: 'dark' });
  await countDraws(ctx);
  try {
    await page.goto(site.url);
    await ready(page);
    const scene = await centre(page);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(1200);
    const frame = await box(page, '[data-site=demo]');
    const look = async () => ({ draws: await draws(page), shot: decode(await page.screenshot({ clip: frame })), time: await readout(page), moment: await phase(page), ...(await space(page)) });
    const one = await look();
    await page.waitForTimeout(3000);
    const two = await look();
    let changed = 0;
    for (let i = 0; i < one.shot.px.length; i++) if (one.shot.px[i] !== two.shot.px[i]) changed++;
    check(`${tag} after the load nothing in the picture moves for 3 seconds and the still state is drawn`, one.draws > 0 && two.draws === one.draws && changed === 0 && one.time === STORY && two.time === STORY && two.moment === 'still' && two.sheets === 10 && two.blue === 4 && two.slabs === 8 && two.frames === 1, `${two.draws - one.draws} draws and ${changed} changed colour values in 3 seconds, ${secs(two.time)} in the moment ${two.moment} with ${two.sheets} sheets, ${two.blue} blue sheets, ${two.slabs} slabs and ${two.frames} frame`);

    const pill = await knob(page).boundingBox({ timeout: 3000 }).catch(() => null);
    const line = await box(page, '[data-site=moment]');
    const named = await page.getByRole('button', { name: 'Watch demo', exact: true }).count();
    const mark = await knob(page).locator('svg').count();
    const link = await page.locator('[data-site=action] a').first().boundingBox();
    const round = await knob(page).evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius), null, { timeout: 3000 }).catch(() => 0);
    await page.locator('[aria-roledescription=space]').focus();
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const e = document.activeElement;
      const c = getComputedStyle(e);
      const probe = document.body.appendChild(document.createElement('span'));
      probe.style.color = 'var(--ring)';
      const token = getComputedStyle(probe).color;
      probe.remove();
      return { on: e.getAttribute('data-site') === 'watch', tag: e.tagName, style: c.outlineStyle, wide: parseFloat(c.outlineWidth), ink: c.outlineColor, token };
    });
    await page.evaluate(() => document.activeElement?.blur());
    let inked = -1;
    if (pill) {
      const hide = await page.addStyleTag({ content: '[data-site=watch] { visibility: hidden !important; }' });
      const under = decode(await page.screenshot({ clip: pill }));
      await hide.evaluate((el) => el.remove());
      inked = 0;
      for (let i = 0; i < under.w * under.h; i++) if ([0, 1, 2].some((c) => Math.abs(under.px[i * under.n + c] - under.px[c]) > 20)) inked++;
    }
    const off = pill && frame ? pill.x + pill.width / 2 - frame.x - frame.width / 2 : NaN;
    const gap = pill && line ? line.y - pill.y - pill.height : NaN;
    check(
      `${tag} the button Watch demo with a play mark stands in view at the bottom middle of the picture at most 24 px above the line of words, as a pill lower than View on GitHub, is a button with that name, is reached by the Tab key right after the scene with the focus ring of the page, and covers no drawn pixel of the scene`,
      inside(pill, w, h) && Math.abs(off) <= 1.5 && gap >= 0 && gap <= 24 && pill.y > scene.y + scene.height / 2 && pill.height >= 32 && pill.height < link.height && round >= pill.height / 2 && named === 1 && mark === 1 && ring.on && ring.tag === 'BUTTON' && ring.style === 'solid' && ring.wide >= 2 && ring.ink === ring.token && inked === 0,
      pill ? `${Math.round(pill.width)} by ${Math.round(pill.height)} px against ${Math.round(link.height)} px of View on GitHub, ${off.toFixed(1)} px from the middle and ${gap.toFixed(1)} px above the line, ${named} button with the name and ${mark} mark, focus after Tab on ${ring.on ? 'the button' : ring.tag} with an outline of ${ring.wide} px ${ring.style} in ${ring.ink} against the ring colour ${ring.token}, ${inked} drawn pixels under the button` : 'no button',
    );

    await page.evaluate(() => {
      const demo = document.querySelector('[data-site=demo]');
      const log = (window.__play = { rows: [] });
      const note = () => {
        const row = [performance.now(), demo.dataset.moment, document.querySelector('[data-site=watch]')?.textContent.trim() ?? ''];
        const last = log.rows.at(-1);
        if (!last || last[1] !== row[1] || last[2] !== row[2]) log.rows.push(row);
      };
      new MutationObserver(note).observe(demo, { attributes: true, attributeFilter: ['data-moment'], subtree: true, childList: true, characterData: true });
      note();
    });
    await pressed(page, touch).catch(() => {});
    await waitFor(() => page.evaluate(() => window.__play.rows.filter((r) => r[1] === 'still').length >= 2), 45000, 100);
    await page.waitForTimeout(2500);
    const rows = await page.evaluate(() => window.__play.rows);
    const end = { time: await readout(page), moment: await phase(page), word: await worded(page), ...(await space(page)) };
    const parts = rows.filter((r, i) => !i || rows[i - 1][1] !== r[1]);
    const order = parts.map((r) => r[1]).join(', ');
    const words = rows.filter((r, i) => !i || rows[i - 1][2] !== r[2]).map((r) => r[2]).join(', ');
    const long = parts.slice(2, 6).map((r, i) => (parts[i + 3]?.[0] ?? NaN) - r[0]);
    check(
      `${tag} a real press on Watch demo plays the four moments in order once, each for 6.2 to 7.5 seconds with the button reading Stop, and the picture ends in the still state with the button Watch demo back`,
      order === 'still, back, save, carry on, find, rule, still' && words === 'Watch demo, Stop, Watch demo' && long.length === 4 && long.every((v) => v >= 6200 && v <= 7500) && end.time === STORY && end.moment === 'still' && end.word === 'Watch demo' && end.sheets === 10 && end.blue === 4 && end.slabs === 8 && end.frames === 1,
      `${order}, the moments for ${long.map(secs).join(', ')}, the button says ${words}, at the end ${end.sheets} sheets, ${end.blue} blue sheets, ${end.slabs} slabs and ${end.frames} frame`,
    );

    await pressed(page, touch).catch(() => {});
    await waitFor(async () => (await phase(page)) === 'carry on', 15000, 30);
    await page.waitForTimeout(1800);
    const mid = { time: await readout(page), ...(await space(page)) };
    await page.evaluate(() => {
      const s = (window.__stop = { at: 0, last: 0, draws: 0 });
      document.querySelector('[data-site=watch]').addEventListener(
        'click',
        () => {
          s.at = performance.now();
          let seen = window.__gl.draws;
          const tick = () => {
            if (window.__gl.draws !== seen) {
              seen = window.__gl.draws;
              s.last = performance.now() - s.at;
              s.draws++;
            }
            if (performance.now() - s.at < 2600) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        },
        { once: true },
      );
    });
    await pressed(page, touch).catch(() => {});
    await page.waitForTimeout(3000);
    const stop = await page.evaluate(() => window.__stop);
    const calm = { time: await readout(page), moment: await phase(page), word: await worded(page), ...(await space(page)) };
    check(
      `${tag} a press on Stop in the second moment brings the still state within 1 second`,
      mid.time > 6840 && mid.time < 13680 && mid.sheets === 10 && mid.frames === 0 && stop.at > 0 && stop.draws > 0 && stop.last <= 1000 && calm.time === STORY && calm.moment === 'still' && calm.word === 'Watch demo' && calm.sheets === 10 && calm.blue === 4 && calm.slabs === 8 && calm.frames === 1 && !errors.length,
      `stopped at ${secs(mid.time)} with ${mid.blue} blue sheets and ${mid.frames} frames, the last of ${stop.draws} drawn frames ${Math.round(stop.last)} ms after the press, then ${secs(calm.time)} in the moment ${calm.moment} with ${calm.blue} blue sheets, ${calm.slabs} slabs and ${calm.frames} frame, and the button says ${calm.word || 'nothing'}${errors.length ? `, ${errors[0]}` : ''}`,
    );
  } finally {
    await ctx.close();
  }
}

async function coloured(b, site, w, h) {
  const tag = `dark ${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h, scheme: 'dark' });
  try {
    await page.goto(site.url);
    await ready(page);
    await centre(page);
    await page.mouse.move(2, 2);
    await page.waitForTimeout(800);
    const seen = { still: { key: await keys(page), shot: await paint(page), ...(await space(page)) } };
    await pressed(page, touch).catch(() => {});
    for (const [name, after] of [['save', 2400], ['carry on', 2600], ['find', 4200], ['rule', 4200]]) {
      await waitFor(async () => (await phase(page)) === name, 20000, 30);
      await page.waitForTimeout(after);
      seen[name] = { key: await keys(page), shot: await paint(page), ...(await space(page)) };
    }
    const want = { save: 'saves a note as save', 'carry on': 'gets the notes as read', find: 'searches the memory as read', rule: 'rule as rule' };
    const worded = Object.entries(want).filter(([name, words]) => {
      const key = seen[name].key;
      return key.words.map((v) => v.slice(0, 2).join(' as ')).join(', ') !== words || !key.words.every((v) => v[2] === key.tokens[v[1]] && key.line.includes(v[0]));
    });
    const count = (name) => `${seen[name].shot.pink} pink, ${seen[name].shot.blue} blue and ${seen[name].shot.lime} lime pixels in ${name}`;
    check(
      `${tag} the pink is drawn while a note is saved, the blue while notes are read and found, and the lime with the rule, the still picture holds all three, and no moment draws another hue`,
      seen.save.shot.pink > 150 && seen.save.slabs === 1 && seen.save.sheets === 9 && seen.save.shot.blue === 0 && seen.save.shot.lime === 0 && seen['carry on'].shot.blue > 400 && seen.find.shot.blue > 400 && seen.find.shot.lime === 0 && seen.rule.shot.lime > 150 && seen.still.shot.pink > 40 && seen.still.shot.blue > 400 && seen.still.shot.lime > 150 && Object.values(seen).every((v) => v.shot.odd <= 60) && !errors.length,
      `${Object.keys(seen).map(count).join(', ')}, ${seen.save.slabs} note on the way beside ${seen.save.sheets} sheets in save, at most ${Math.max(...Object.values(seen).map((v) => v.shot.odd))} pixels of another hue${errors.length ? `, ${errors[0]}` : ''}`,
    );
    check(
      `${tag} in each line the words that name the act have the colour of that act, saves a note in pink, gets the notes and searches the memory in blue and rule in lime, and the still picture has no line`,
      !worded.length && seen.still.key.line.trim() === '',
      worded.length ? worded.map(([name]) => `${name} has ${seen[name].key.words.map((v) => `${v[0]} as ${v[1]} in ${v[2]}`).join(' and ') || 'no coloured word'}`).join(', ') : Object.keys(want).map((name) => `${name} with ${seen[name].key.words.map((v) => v[0]).join(' and ')}`).join(', '),
    );
  } finally {
    await ctx.close();
  }
}

async function released(b, site, w, h) {
  const tag = `released ${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h, scheme: 'dark' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: site.origin }).catch(() => {});
  try {
    await page.goto(site.url);
    await ready(page);
    const copy = page.locator('[data-site=action]').getByRole('button', { name: 'Copy' });
    const pill = await page.evaluate(() => {
      const e = document.querySelector('[data-site=install]');
      if (!e) return { text: '', said: '', title: '', room: 0, need: 1, flow: '', cut: '', mono: false };
      const said = e.cloneNode(true);
      for (const x of said.querySelectorAll('[aria-hidden]')) x.remove();
      e.scrollLeft = 80;
      const part = [...e.querySelectorAll('*')].find((x) => getComputedStyle(x).textOverflow === 'ellipsis') ?? e;
      const range = document.createRange();
      range.selectNodeContents(e.querySelector('.select-all') ?? e);
      const rects = [...range.getClientRects()];
      const edge = e.getBoundingClientRect();
      const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
      let parts = -1;
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const at = node.textContent.indexOf('agent-ctx');
        if (at < 0) continue;
        const name = document.createRange();
        name.setStart(node, at);
        name.setEnd(node, at + 9);
        parts = name.getClientRects().length;
      }
      return { text: e.textContent, said: said.textContent.trim(), title: e.getAttribute('title') ?? '', room: e.clientWidth, need: e.scrollWidth, moved: e.scrollLeft, over: e.getBoundingClientRect().right - (document.querySelector('[data-site=column]')?.getBoundingClientRect().right ?? 0), flow: getComputedStyle(e).overflowX, cut: `${getComputedStyle(part).textOverflow} ${getComputedStyle(part).whiteSpace}`, high: e.getBoundingClientRect().height, rows: new Set(rects.map((r) => Math.round(r.top))).size, parts, held: rects.length > 0 && rects.every((r) => r.left >= edge.left - 0.5 && r.right <= edge.right + 0.5 && r.top >= edge.top - 0.5 && r.bottom <= edge.bottom + 0.5), mono: /mono/i.test(getComputedStyle(e).fontFamily) };
    });
    const s = await shape(page);
    check(
      `${tag} the prompt pill with Copy and the plain pill to GitHub are inside the first screen`,
      inside(await box(page, '[data-site=install]'), w, h) && inside(await copy.boundingBox().catch(() => null), w, h) && s.pills.length === 1 && s.pills[0].join() === ['View on GitHub', HOME, 'outline'].join() && inside(await box(page, '[data-site=action] a'), w, h),
      `pill ${span(await box(page, '[data-site=install]'))}, Copy ${span(await copy.boundingBox().catch(() => null))}, link ${span(await box(page, '[data-site=action] a'))}`,
    );
    check(`${tag} the pill shows the prompt in the console font behind a sign that is hidden from a screen reader`, /^>\s*Follow https/.test(pill.text) && pill.said === LINE && pill.title === LINE && pill.mono, pill.text);
    check(`${tag} the link inside the prompt is ${GUIDE}`, (pill.said.match(/https?:\/\/\S+/g) ?? []).join() === GUIDE, (pill.said.match(/https?:\/\/\S+/g) ?? []).join(' '));
    check(`${tag} the whole prompt is visible in the pill, on one row from 640 px and on two rows at most below, with no cut and no scroll, and the pill ends inside the text column`, pill.room > 100 && pill.need <= pill.room && pill.over <= 0.5 && pill.moved === 0 && pill.flow !== 'auto' && pill.flow !== 'scroll' && !/ellipsis/.test(pill.cut) && pill.held && pill.rows >= 1 && pill.rows <= (w >= 640 ? 1 : 2) && pill.high < (w >= 640 ? 50 : 80), `${pill.need} px of content in ${pill.room} px, ${pill.cut}, ${pill.rows} rows, ${Math.round(pill.high ?? 0)} px tall, ${pill.held ? 'all inside' : 'text outside the pill'}`);
    const readme = fs.readFileSync(path.join(web, '..', 'README.md'), 'utf8');
    const lines = [/\n {4}(curl -fsSL \S+ \| sh)\n/.exec(readme)?.[1] ?? 'no curl line', /\n {4}(npx -y \S+)\n/.exec(readme)?.[1] ?? 'no npx line'];
    const hand = s.items.filter((i) => /without an agent/.test(i.q) || /terminal|\bshell\b|command line/i.test(`${i.q} ${i.a}`) || lines.some((l) => i.a.includes(l)));
    check(`${tag} the FAQ has ten rows, and no row names a terminal or holds an install line of the README`, s.items.length === 10 && !hand.length && lines.every((l) => /^(?:curl|npx) /.test(l)), hand.length ? hand.map((i) => i.q).join(' | ') : `${s.items.length} rows`);
    const boxes = await page.evaluate(() => {
      const ground = getComputedStyle(document.body).backgroundColor;
      const edge = document.querySelector('[data-site=faq]')?.getBoundingClientRect();
      return [...document.querySelectorAll('[data-site=faq] code')].map((c) => {
        const cs = getComputedStyle(c);
        const rects = [...c.getClientRects()];
        return { text: c.textContent, mono: /mono/i.test(cs.fontFamily), ground: cs.backgroundColor !== ground && cs.backgroundColor !== 'rgba(0, 0, 0, 0)', line: cs.borderTopWidth === '1px', held: !!edge && rects.every((r) => r.left >= edge.left - 0.5 && r.right <= edge.right + 0.5) };
      });
    });
    check(`${tag} the two slash commands of the FAQ stand in boxes in the console font with a hairline and a ground that differs from the page, inside the column, and no box holds a path of the program`, boxes.length === 2 && boxes.every((x) => x.mono && x.ground && x.line && x.held) && boxes.map((x) => x.text).join(' ') === '/agent-ctx-uninstall /agent-ctx:uninstall', boxes.map((x) => `${x.text} ${x.mono ? 'mono' : 'not mono'} ${x.ground ? 'ground' : 'no ground'} ${x.held ? 'inside' : 'outside'}`).join(' | ') || 'no box');
    check(`${tag} the name agent-ctx inside the prompt is never broken across two rows`, pill.parts === 1, `${pill.parts} parts`);
    const button = page.locator('[data-site=action] button');
    const spot = await button.boundingBox().catch(() => null);
    const calm = await sized(button).catch(() => ({ width: 0, mid: 0, wide: 0 }));
    await page.mouse.move((spot?.x ?? 0) + (spot?.width ?? 0) / 2, (spot?.y ?? 0) + (spot?.height ?? 0) / 2);
    await page.mouse.down();
    await page.waitForTimeout(220);
    const down = await sized(button).catch(() => ({ width: 0, mid: 0, wide: 0 }));
    await page.mouse.up();
    const small = scaled(down, calm);
    check(`${tag} while Copy is held down the button has no vertical move and a scale between 0.95 and 0.99`, small >= 0.95 && small <= 0.99 && Math.abs(down.mid - calm.mid) < 0.5, `scale ${small.toFixed(3)}, moved ${(down.mid - calm.mid).toFixed(2)} px`);
    await page.waitForTimeout(450);
    const up = scaled(await sized(button).catch(() => null), calm);
    check(`${tag} within 500 ms after release the scale is 1 again`, Math.abs(up - 1) < 0.003, `scale ${up.toFixed(4)}`);
    const done = await waitFor(() => page.locator('[data-site=action]').getByRole('button', { name: 'Copied' }).count(), 2000);
    const told = await sized(button).catch(() => ({ wide: -1 }));
    const held = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    check(`${tag} Copy puts the prompt without the leading sign on the clipboard`, !!done && held === LINE, held);
    const back = await waitFor(() => page.locator('[data-site=action]').getByRole('button', { name: 'Copy', exact: true }).count(), 3000);
    const again = await sized(button).catch(() => ({ wide: -2 }));
    check(`${tag} the Copy button has the same width before a press, in the Copied state and after the return`, !!done && !!back && calm.wide > 0 && told.wide === calm.wide && again.wide === calm.wide, `${calm.wide} then ${told.wide} then ${again.wide} px`);
    await button.focus().catch(() => {});
    await page.keyboard.down('Space');
    await page.waitForTimeout(220);
    const key = scaled(await sized(button).catch(() => null), calm);
    await page.keyboard.up('Space');
    check(`${tag} a press with the Space key gives the same scale as a pointer press`, key > 0 && key < 0.99 && Math.abs(key - small) < 0.006, `scale ${key.toFixed(3)} by key and ${small.toFixed(3)} by pointer`);
    const o = await across(page, w);
    const t = await texts(page);
    const bad = faults(t.out);
    check(`${tag} the testing line is gone, the rules hold and the word count stays under 60`, !s.status && o.ok && !bad.length && !t.asked.length && s.words < 60 && !errors.length, [`${s.words} words`, ...bad, ...errors].slice(0, 3).join(' | '));
  } finally {
    await ctx.close();
  }
}

async function still(b, site) {
  const { ctx, page, errors } = await context(b, { w: 1440, h: 900, scheme: 'dark', reduced: true });
  await countDraws(ctx);
  try {
    await ctx.addInitScript(() => {
      const io = new MutationObserver(() => {
        const svg = document.querySelector('[data-site=logo]');
        const demo = document.querySelector('[data-site=demo]');
        if (!svg || !demo) return;
        window.__first = { draw: svg.getAttribute('data-draw'), held: demo.hasAttribute('data-wait') };
        io.disconnect();
      });
      io.observe(document, { subtree: true, childList: true });
    });
    await page.goto(site.url);
    const drawn = () => page.evaluate(() => [...document.querySelectorAll('[data-site=logo] path')].map((e) => `${e.getAnimations().length} ${getComputedStyle(e).fillOpacity} ${getComputedStyle(e).stroke} ${getComputedStyle(e).animationName}`));
    const early = await drawn();
    await ready(page);
    await watch(page);
    const names = async () => (await page.locator('[data-site=agent]').allTextContents()).join(' and ');
    await page.waitForTimeout(1500);
    const t0 = await readout(page);
    const n0 = await names();
    const d0 = await draws(page);
    await page.waitForTimeout(4200);
    const t1 = await readout(page);
    const n1 = await names();
    const d1 = await draws(page);
    const carets = await page.evaluate(() => window.__typed.blink.map((v) => v.map((x) => x[0]).join(' ')));
    const full = await space(page);
    const summed = ((await page.locator('[data-site=moment]').textContent()) ?? '').trim();
    check('reduced motion leaves the demo still after the four moments', t0 === STORY && t1 === STORY && full.sheets === 10 && (await phase(page)) === 'still' && !errors.length, `${secs(t0)} then ${secs(t1)}, ${full.sheets} sheets`);
    check('with reduced motion the still picture shows the stock, the notes at the agents and the frame with no line of words, and no frame is drawn after the first', full.sheets === 10 && full.blue === 4 && full.slabs === 8 && full.frames === 1 && summed === '' && d0 > 0 && d1 === d0, `${full.sheets} sheets, ${full.blue} blue sheets, ${full.slabs} slabs, ${full.frames} frame, "${summed}", ${d1 - d0} draws in 4 seconds`);
    await centre(page);
    const word = await worded(page);
    await pressed(page, false).catch(() => {});
    await waitFor(async () => (await phase(page)) === 'save', 6000, 30);
    await page.waitForTimeout(1200);
    const moved = { time: await readout(page), moment: await phase(page), word: await worded(page), draws: await draws(page) };
    await pressed(page, false).catch(() => {});
    const stopped = await waitFor(async () => (await phase(page)) === 'still' && (await readout(page)) === STORY && (await space(page)).sheets === 10, 1500, 30);
    check('with reduced motion the button Watch demo is there, a press plays the story and a press on Stop brings the still picture back', word === 'Watch demo' && moved.moment === 'save' && moved.time > 500 && moved.time < 6000 && moved.word === 'Stop' && moved.draws > d1 && !!stopped && (await worded(page)) === 'Watch demo', `the button says ${word || 'nothing'}, then ${moved.word || 'nothing'} at ${secs(moved.time)} in the moment ${moved.moment} with ${moved.draws - d1} draws, then ${(await worded(page)) || 'nothing'} in the moment ${await phase(page)}`);
    const late = await drawn();
    await page.evaluate(() => scrollTo(0, 0));
    const pill = page.locator('[data-site=action] a >> nth=1');
    const spot = await pill.boundingBox();
    const calm = await sized(pill);
    await page.mouse.move(spot.x + spot.width / 2, spot.y + spot.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(220);
    const down = await sized(pill);
    await page.mouse.move(4, 4);
    await page.mouse.up();
    check('with reduced motion a held button has no transform', down.shift === 'none' && Math.abs(scaled(down, calm) - 1) < 0.0005 && Math.abs(down.mid - calm.mid) < 0.01, `transform ${down.shift}, scale ${scaled(down, calm).toFixed(4)}, moved ${(down.mid - calm.mid).toFixed(2)} px`);
    const mark = await box(page, '[data-site=logo]');
    await page.mouse.move((mark?.x ?? 0) + (mark?.width ?? 0) / 2, (mark?.y ?? 0) + (mark?.height ?? 0) / 2);
    const over = await drawn();
    await page.mouse.move(4, 4);
    check('reduced motion leaves the logo still and filled at the start and later', early.length === 27 && [...early, ...late, ...over].every((v) => v === '0 1 none none'), [...new Set([...early, ...late, ...over])].join(' | ') || 'no logo');
    const first = await page.evaluate(() => window.__first ?? null);
    check('with reduced motion the logo is at rest and the scene is asked for at the first sight of the page', first?.draw === 'done' && first.held === false, first ? `drawing state ${first.draw}, scene ${first.held ? 'held back' : 'asked for'}` : 'no logo');
    const marked = await page.locator('[data-site=typed] [data-site=mark] img').count();
    const dressed = await page.evaluate(() => [...document.querySelectorAll('[data-site=typed] [data-site=unit]')].map((u) => getComputedStyle(u).fontFamily.split(',')[0].replace(/"/g, '').trim()).join(' and '));
    check('reduced motion leaves the typed lines still with Claude Code and Grok Build, both marks and both faces', n0 === NAMES.slice(0, 2).join(' and ') && n1 === n0 && marked === 2 && dressed === `${FACES[NAMES[0]][0]} and ${FACES[NAMES[1]][0]}` && carets.length === 2 && carets.every((v) => v === '0'), `${n0} then ${n1}, ${marked} marks, ${dressed || 'no unit'}, cursor states ${carets.join(' and ')}`);
  } finally {
    await ctx.close();
  }
}

async function arrival(b, site) {
  const { ctx, page } = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  try {
    await page.route(/\/Scene-[\w-]+\.js$/, async (route) => {
      await new Promise((r) => setTimeout(r, 6000));
      await route.continue();
    });
    await ctx.addInitScript(() => {
      const late = (window.__late = { before: 0, at: null, free: 0 });
      new MutationObserver(() => {
        const demo = document.querySelector('[data-site=demo]');
        if (!demo || late.at !== null) return;
        const time = Number(demo.dataset.time ?? 0);
        if (!late.free && !demo.hasAttribute('data-wait')) late.free = performance.now();
        if (document.querySelector('[aria-roledescription=space][data-ready="1"]')) late.at = [time, performance.now() - late.free];
        else late.before = Math.max(late.before, time);
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-time', 'data-ready', 'data-wait'] });
    });
    await page.goto(site.url);
    await ready(page);
    const got = await page.evaluate(() => window.__late);
    await page.waitForTimeout(1500);
    const later = await readout(page);
    await centre(page);
    await pressed(page, false).catch(() => {});
    await waitFor(async () => (await phase(page)) === 'save', 6000, 30);
    await page.waitForTimeout(600);
    const begun = await readout(page);
    check('the still picture stands when the scene has arrived late, with no story before a press, and the story plays from the start after a press on Watch demo', got.at?.[1] > 1500 && got.before === STORY && got.at[0] === STORY && later === STORY && begun > 300 && begun < 3000, `${secs(got.before)} before the scene, ${got.at ? `${secs(got.at[0])} at the arrival ${Math.round(got.at[1])} ms after the fade` : 'no arrival'}, ${secs(later)} 1.5 s later and ${secs(begun)} in the first moment after the press`);
  } finally {
    await ctx.close();
  }
}

async function loop(b, site) {
  const { ctx, page, errors } = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  await countDraws(ctx);
  try {
    await page.goto(site.url);
    await ready(page);
    await centre(page);
    await page.mouse.move(2, 2);
    await page.evaluate(() => {
      const demo = document.querySelector('[data-site=demo]');
      const el = demo.querySelector('[aria-roledescription=space]');
      const log = (window.__loop = { rows: [] });
      const note = () => log.rows.push([performance.now(), Number(demo.dataset.time), demo.dataset.moment, window.__gl.draws, ...['sheets', 'rides', 'flying', 'sweep', 'lit', 'frames', 'blue'].map((k) => Number(el.dataset[k])), demo.querySelector('[data-site=moment]')?.textContent ?? '']);
      new MutationObserver(note).observe(demo, { attributes: true, attributeFilter: ['data-time', 'data-moment'] });
      new MutationObserver(note).observe(el, { attributes: true, attributeFilter: ['data-sheets', 'data-rides', 'data-flying', 'data-sweep', 'data-lit', 'data-frames', 'data-blue'] });
      note();
    });
    const marks = () => page.evaluate(() => `${['h1', '[data-site=typed]', '[data-site=demo]', '#faq', 'footer'].map((q) => document.querySelector(q).getBoundingClientRect()).map((r) => `${Math.round(r.top)} ${Math.round(r.height)}`).join()} at ${Math.round(scrollY)}`);
    const state = () => page.evaluate(() => ({ time: Number(document.querySelector('[data-site=demo]').dataset.time), moment: document.querySelector('[data-site=demo]').dataset.moment, draws: window.__gl.draws }));
    const places = [await marks()];
    const lap = async () => {
      await pressed(page, false).catch(() => {});
      for (const name of ['save', 'carry on', 'find', 'rule', 'still']) {
        await waitFor(async () => (await phase(page)) === name, 45000, 40);
        places.push(await marks());
      }
      await page.waitForTimeout(3000);
      const word = await worded(page);
      const log = await page.evaluate(() => window.__loop);
      const runs = [];
      for (const row of log.rows) {
        if (runs.at(-1)?.name !== row[2]) runs.push({ name: row[2], rows: [] });
        runs.at(-1).rows.push(row);
      }
      const order = runs.map((r) => r.name).join(', ');
      if (runs.length !== 7) return { lines: false, linesText: order, kinds: false, kindsText: '', pace: false, paceText: `${runs.length} parts in the story, ${order}`, calm: [-1] };
      const [stood, back, save, carry, find, rule, end] = runs;
      const took = (from, to) => (to?.rows[0][0] ?? NaN) - (from?.rows[0][0] ?? NaN);
      const most = (run, k) => Math.max(...(run?.rows ?? [[]]).map((r) => r[k] ?? 0));
      const steps = (rows) => rows.slice(1).map((r, i) => r[1] - rows[i][1]);
      const whole = took(back, end);
      const shown = [save, carry, find, rule].map((r) => r?.rows.at(-1)[11].trim() ?? '');
      const long = [took(save, carry), took(carry, find), took(find, rule), took(rule, end)];
      const glide = steps([...stood.rows.slice(-1), ...back.rows]);
      const calm = (run, from, to) => {
        const rows = (run?.rows ?? []).filter((r) => r[1] >= from && r[1] <= to);
        return rows.length > 20 ? rows.at(-1)[3] - rows[0][3] : -1;
      };
      const flight = find?.rows.find((r) => r[6] > 0)?.[0] ?? 0;
      const swept = find?.rows.filter((r) => r[7] > 0).at(-1)?.[0] ?? Infinity;
      const last = end.rows.at(-1);
      return {
        lines: order === 'still, back, save, carry on, find, rule, still' && shown.every((v) => v.length > 10) && new Set(shown).size === 4 && long.every((v) => v >= 6000) && back.rows.at(-1)[11] === '' && last[11].trim() === '',
        linesText: `${order}, lines for ${long.map(secs).join(', ')}, "${shown.join('" "')}", still line "${last[11].trim()}"`,
        kinds:
          save.rows.at(-1)[4] - save.rows[0][4] === 1 && most(save, 5) === 1 && save.rows.at(-1)[5] === 0 && most(save, 6) === 0 && most(carry, 6) >= 3 && carry.rows.at(-1)[4] === carry.rows[0][4] && most(find, 7) === 1 && most(find, 8) >= 2 && most(find, 6) === 1 && flight > swept && [carry, rule, back, save].every((r) => most(r, 7) === 0 && most(r, 8) === 0) && [save, carry, find].every((r) => most(r, 9) === 0) && rule.rows[0][9] === 0 && rule.rows.at(-1)[9] === 1 && most(rule, 6) === 0,
        kindsText: `save adds ${save.rows.at(-1)[4] - save.rows[0][4]} sheet with ${most(save, 5)} note on the way, carry on has ${most(carry, 6)} notes in flight to one agent, find has ${most(find, 7)} sweep, ${most(find, 8)} lit notes and ${most(find, 6)} note in flight ${Math.round(flight - swept)} ms after the sweep, the frames go from ${rule.rows[0][9]} to ${rule.rows.at(-1)[9]} in rule`,
        pace: whole >= 25000 && whole <= 35000 && back.rows.length > 25 && glide.every((v) => v <= 0 && v >= -0.034 * STORY) && back.rows.at(-1)[1] < 400 && Math.abs(took(back, save) - 1728) < 500 && save.rows[0][1] < 400 && last[1] === STORY && last[4] === 10 && last[10] === 4 && last[9] === 1 && word === 'Watch demo',
        paceText: `${secs(whole)} from the press to the still state, the way back to the start in ${secs(took(back, save))} in ${back.rows.length} steps of at most ${Math.max(0, ...glide.map((v) => -v)).toFixed(0)} ms of the story, then ${secs(last[1])} with ${last[4]} sheets, ${last[10]} blue sheets and ${last[9]} frame, and the button says ${word || 'nothing'}`,
        calm: [calm(carry, 11664, 13536), calm(rule, 24480, 27000)],
      };
    };
    const day = await lap();
    const lanes = await page.evaluate(() => {
      const el = document.querySelector('[aria-roledescription=space]');
      return [Number(el.dataset.through), Number(el.dataset.lanes)];
    });
    check('after a press on Watch demo the four lines appear in the order save, carry on, find and rule, each for at least 6 seconds, no line stands under the still picture at the end, and the demo names the present moment in an attribute', day.lines, day.linesText);
    check('one note enters the memory in save, at least three notes leave together to one agent in carry on, a sweep and lit notes exist only in find before one note leaves, and the frame stands only from rule on with every lane through the frame', day.kinds && lanes[0] === lanes[1] && lanes[1] === 3, `${day.kindsText}, ${lanes[0]} of ${lanes[1]} lanes through the frame`);
    check('the story takes between 25 and 35 seconds from the press, glides back to the start in steps of at most 3.4 percent of the story, plays once and ends in the still state with the button Watch demo back', day.pace, day.paceText);
    check('no frame is drawn in the calm after a moment', day.calm.every((v) => v === 0), `${day.calm.join(' and ')} draws in the calm after carry on and after rule`);
    check('nothing else on the page moves while the demo plays, rests and returns', places.length >= 6 && new Set(places).size === 1, [...new Set(places)].join(' | '));

    await replayed(page, false).catch(() => {});
    await waitFor(async () => (await phase(page)) === 'save', 8000, 40);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(800);
    const away = [await state()];
    await page.waitForTimeout(2500);
    away.push(await state());
    await centre(page);
    await page.waitForTimeout(1200);
    away.push(await state());
    check('no frame is drawn while the demo is out of view and the story goes on from the same place afterwards', away[1].time === away[0].time && away[1].draws === away[0].draws && away[2].time > away[1].time && away[2].time < away[1].time + 3000, away.map((v) => `${secs(v.time)} with ${v.draws} draws`).join(', '));

    const hide = (hidden) =>
      page.evaluate((v) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await page.waitForTimeout(800);
    const dark = [await state()];
    await page.waitForTimeout(2500);
    dark.push(await state());
    await hide(false);
    await page.waitForTimeout(1200);
    dark.push(await state());
    check('no frame is drawn while the tab is hidden and the story goes on from the same place afterwards', dark[1].time === dark[0].time && dark[1].draws === dark[0].draws && dark[2].time > dark[1].time && dark[2].time < dark[1].time + 3000, dark.map((v) => `${secs(v.time)} with ${v.draws} draws`).join(', '));

    if (!((await phase(page)) === 'save' || ((await phase(page)) === 'carry on' && (await readout(page)) < 11500))) await replayed(page, false).catch(() => {});
    await waitFor(async () => (await phase(page)) === 'carry on' && (await readout(page)) > 11736 && (await readout(page)) < 12600, 30000, 40);
    let over = null;
    for (const s of (await paint(page)).spots.slice(0, 8)) {
      await page.mouse.move(s.x, s.y);
      over = await waitFor(() => noted(page), 700, 30);
      if (over) break;
    }
    const words = ((await page.locator('[data-told]').textContent().catch(() => '')) ?? '').trim();
    await page.waitForTimeout(300);
    const read = [await state()];
    await page.waitForTimeout(1800);
    read.push({ ...(await state()), told: await noted(page) });
    await page.mouse.move(2, 2);
    await page.waitForTimeout(900);
    read.push(await state());
    check('the story waits while the pointer rests on a note, the headline stays, and the story goes on afterwards', !!over && words.length > 3 && read[1].told === over && read[1].time === read[0].time && read[2].time > read[1].time, `${words}, ${read.map((v) => secs(v.time)).join(' then ')}`);

    const scene = await box(page, '[aria-roledescription=space]');
    await page.mouse.move(scene.x + scene.width * 0.8, scene.y + scene.height * 0.8);
    await page.mouse.down();
    for (let n = 1; n <= 6; n++) await page.mouse.move(scene.x + scene.width * (0.8 - n * 0.03), scene.y + scene.height * 0.8);
    await page.waitForTimeout(300);
    const turn = [await state()];
    await page.waitForTimeout(1500);
    turn.push(await state());
    await page.mouse.up();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(900);
    turn.push(await state());
    check('the story waits while a visitor turns the scene and goes on afterwards', turn[1].time === turn[0].time && turn[2].time > turn[1].time, turn.map((v) => secs(v.time)).join(' then '));

    const o = await across(page, 1440);
    check('the story has no console error and nothing wider than the screen', !errors.length && o.ok, errors.join(' | ') || o.text);
  } finally {
    await ctx.close();
  }
}

const dressed = (page) => page.waitForFunction((n) => [...document.fonts].filter((f) => f.status === 'loaded' && !/Atkinson|JetBrains Mono Variable/.test(f.family)).length >= n, FILES.length, { timeout: 10000 }).catch(() => {});

async function hues(b, site, scheme, units) {
  const { ctx, page } = await context(b, { w: 1440, h: 900, scheme, dpr: 4, reduced: true });
  try {
    await page.goto(site.url);
    await ready(page);
    await dressed(page);
    const out = {};
    for (const name of NAMES.filter((n) => WEARS[n])) {
      await page.evaluate(async (html) => {
        document.querySelector('[data-site=typed] [data-site=unit]').outerHTML = html;
        await document.querySelector('[data-site=typed] [data-site=unit] img')?.decode();
      }, units[name]);
      const { w, h, n, px } = decode(await page.screenshot({ clip: await page.locator('[data-site=typed] [data-site=box]').first().boundingBox() }));
      const seen = new Map();
      for (let i = 0; i < w * h; i++) {
        const [r, g, z] = [px[i * n], px[i * n + 1], px[i * n + 2]];
        const max = Math.max(r, g, z);
        const spread = max - Math.min(r, g, z);
        if (spread < 80) continue;
        const hue = Math.floor((max === r ? ((g - z) / spread + 6) % 6 : max === g ? (z - r) / spread + 2 : (r - g) / spread + 4) * 30);
        seen.set(hue, (seen.get(hue) ?? 0) + 1);
      }
      out[name] = [...seen.values()].filter((count) => count >= 20).length;
      out[`${name} top`] = seen.size ? 2 * [...seen].sort((a, z) => z[1] - a[1])[0][0] + 1 : -1;
    }
    return out;
  } finally {
    await ctx.close();
  }
}

function gauge() {
  const m = (window.__m = { frames: [], long: [], commits: [], names: {}, arrived: 0 });
  const hook = {
    supportsFiber: true,
    isDisabled: false,
    renderers: new Map(),
    inject(r) {
      const id = this.renderers.size + 1;
      this.renderers.set(id, r);
      m.names[id] = r.rendererPackageName ?? '';
      return id;
    },
    checkDCE() {},
    onCommitFiberUnmount() {},
    onPostCommitFiberRoot() {},
    setStrictMode() {},
    onCommitFiberRoot(id, root) {
      const demo = document.querySelector('[data-site=demo]');
      const walk = (next, prev, inside) => {
        let hit = false;
        const mine = inside || (!!demo && !!next.child && next.child.stateNode === demo);
        if (mine && typeof next.type === 'function' && next.flags & 1) hit = true;
        if (!prev || next.child !== prev.child) for (let c = next.child; c; c = c.sibling) if (walk(c, c.alternate, mine)) hit = true;
        return hit;
      };
      let mine = m.names[id] !== 'react-dom';
      try {
        if (!mine) mine = (!!demo && demo.contains(root.containerInfo)) || walk(root.current, root.current.alternate, false);
      } catch {
        mine = false;
      }
      if (mine) m.commits.push(performance.now());
    },
  };
  Object.defineProperty(window, '__REACT_DEVTOOLS_GLOBAL_HOOK__', { value: hook, configurable: true, writable: true });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) m.long.push([e.startTime, e.duration]);
    }).observe({ type: 'longtask', buffered: true });
  } catch {
    m.long = null;
  }
  const tick = (now) => {
    m.frames.push(now);
    if (!m.arrived && document.querySelector('[aria-roledescription=space][data-ready="1"]')) m.arrived = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function timed(b, site, { w, h, dpr, rate }) {
  const load = os.loadavg()[0];
  const { ctx, page } = await context(b, { w, h, scheme: 'dark', dpr });
  try {
    await ctx.addInitScript(gauge);
    if (rate > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate });
    await page.goto(site.url);
    await ready(page);
    await centre(page);
    await page.mouse.move(2, 2);
    const read = (t0) =>
      page.evaluate((from) => {
        const m = window.__m;
        const to = performance.now();
        const frames = m.frames.filter((t) => t >= from && t <= to);
        const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, z) => a - z);
        const long = (m.long ?? []).filter(([t]) => t >= Math.max(from, m.arrived) && t <= to).map((v) => v[1]);
        const seconds = (to - from) / 1000;
        return { frames: frames.length, p95: gaps[Math.floor(gaps.length * 0.95)] ?? Infinity, worst: gaps.at(-1) ?? Infinity, long: Math.max(0, ...long), tasks: long.length / seconds, commits: m.commits.filter((t) => t >= from && t <= to).length / seconds };
      }, t0);
    await pressed(page, w < 600).catch(() => {});
    await waitFor(async () => (await phase(page)) === 'carry on', 60000, 40);
    const from = await page.evaluate(() => performance.now());
    for (const name of ['find', 'rule', 'still']) await waitFor(async () => (await phase(page)) === name, 60000, 40);
    const play = await read(from);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(1000);
    const then = await page.evaluate(() => performance.now());
    await page.waitForTimeout(10000);
    return { ...play, asleep: await read(then), load: Math.max(load, os.loadavg()[0]) };
  } finally {
    await ctx.close();
  }
}

async function fluid(b, site) {
  const cores = os.cpus().length;
  const busy = (v) => v.load > cores;
  const near = (v) => v.p95 <= v.asleep.p95 * 1.25 + 2 && v.tasks <= v.asleep.tasks * 1.25 + 0.3;
  const phoned = (v) => v.frames > 300 && ((v.p95 < 34 && v.long <= 50) || near(v));
  const desked = (v) => v.frames > 300 && (v.p95 < 17 || near(v));
  const tries = async (shape, good) => {
    const runs = [];
    for (let n = 0; n < 3 && !runs.some(good) && !(n && runs.every(busy)); n++) runs.push(await timed(b, site, shape));
    return runs;
  };
  const text = (runs, good) => `${!runs.some(good) && runs.every(busy) ? `left open at a load of ${runs.map((v) => v.load.toFixed(0)).join(' and ')} on ${cores} cores, ` : ''}${runs.map((v) => `${v.p95.toFixed(1)} ms at the 95th percentile and ${v.tasks.toFixed(1)} long tasks a second of at most ${v.long.toFixed(0)} ms in ${v.frames} frames, against ${v.asleep.p95.toFixed(1)} ms and ${v.asleep.tasks.toFixed(1)} a second with the demo asleep`).join(' | ')}`;
  const phone = await tries({ w: 390, h: 664, dpr: 1, rate: 4 }, phoned);
  check('with the processor slowed four times at 390x664 the gaps between frames from the second moment to the end of the story stay under 34 ms at the 95th percentile with no task over 50 ms once the scene has arrived, or are no worse than with the demo asleep, and the check is left open while the load average of the Mac is above the count of processor cores', phone.some(phoned) || phone.every(busy), text(phone, phoned));
  const desk = await tries({ w: 1440, h: 900, dpr: 2, rate: 1 }, desked);
  check('at 1440x900 with a pixel ratio of 2 the gaps between frames from the second moment to the end of the story stay under 17 ms at the 95th percentile, or are no worse than with the demo asleep, and the check is left open while the load average of the Mac is above the count of processor cores', desk.some(desked) || desk.every(busy), text(desk, desked));
  const all = [...phone, ...desk];
  check('the demo makes at most 2 React commits a second while the story plays', all.every((v) => v.frames > 100 && v.commits <= 2), all.map((v) => v.commits.toFixed(2)).join(' and '));
}

async function chance(b, site, seed, changes, scheme = 'dark') {
  const { ctx, page } = await context(b, { w: 1440, h: 900, scheme });
  await ctx.addInitScript(seeded, seed);
  await ctx.addInitScript(() => {
    new MutationObserver(() => {
      if (document.documentElement.hasAttribute('data-intro')) window.__hidden = true;
      else if (window.__hidden) window.__rested ??= performance.now();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-intro'] });
  });
  await page.goto(site.url);
  await page.waitForSelector('[data-site=typed]', { state: 'attached' });
  await watch(page);
  await ready(page);
  await waitFor(() => page.evaluate(([n, all]) => window.__typed.shown.every((v) => v.length > n && new Set(v).size >= 3) && window.__typed.gone.size === all && Object.keys(window.__typed.units).length === all && window.__typed.lives.flat().filter((v) => v.name).length > 2 * n + 2, [changes, NAMES.length]), 300000, 500);
  return { ctx, page, typed: await typedOf(page) };
}

async function random(b, site) {
  const one = await chance(b, site, 1, 4);
  try {
    const { page, typed } = one;
    site.units = typed.units;
    const hands = typed.keys.map((log) => hand(log, typed.asked));
    const all = hands.flatMap((v) => v.texts);
    const odd = all.filter((v) => !FULL.some((n) => n.startsWith(v)));
    check('with seed 1 every shown text is the start of one of the names', all.length > 40 && !odd.length, `${all.length} texts${odd.length ? `, odd ${odd.slice(0, 3).join(' | ')}` : ''}`);
    check('with seed 1 the two complete names are never the same at one moment', typed.pairs > 0 && typed.same === 0, `${typed.same} of ${typed.pairs} moments with two complete names`);
    check('with seed 1 the page starts with Claude Code and Grok Build and each spot shows at least three different names in four changes', typed.shown.every((v, i) => v[0] === NAMES[i] && v.length > 4 && new Set(v).size >= 3), typed.shown.map((v) => v.join(', ')).join(' and '));
    check('with seed 1 the key delays of each spot have at least four different lengths inside the ranges', hands.every((v) => v.lined && ranged(v.type, [60, 170], 4) && ranged(v.erase, [30, 80], 4)), hands.map((v, i) => `spot ${i + 1} types ${reach(v.type)} and deletes ${reach(v.erase)}`).join(', '));
    const pauses = hands.flatMap((v) => v.pause.slice(0, 5));
    const share = [near(hands[0], hands[1], 40), near(hands[1], hands[0], 40)];
    check('with seed 1 the pauses differ from each other and the two spots start changes at different moments', ranged(pauses, [1500, 5000], pauses.length) && share.every((v) => v < 1 / 3), `pauses ${pauses.map((v) => Math.round(v)).join(' ')} ms, ${share.map((v) => Math.round(v * 100)).join(' and ')} percent of the starts near a start of the other spot`);
    check(`the typed line keeps one height and one top while both names change and "${OPEN} ${LEADS[0]}" never moves`, steady(typed), placed(typed));
    check('the first pause of each name starts only after the intro has gone', typed.rested !== null && typed.starts.length === 2 && typed.starts.every((v) => v >= typed.rested - 5), `first pauses from ${typed.starts.map((v) => Math.round(v)).join(' and ')} ms, intro gone at ${Math.round(typed.rested ?? NaN)} ms`);
    check('with seed 1 the mark is typed first and deleted last over a full cycle of every name', !odd.length && typed.gone.length === NAMES.length && all.some((v) => v === '*'), `${typed.gone.length} of ${NAMES.length} names typed and deleted, ${all.filter((v) => v === '*').length} moments with a mark alone${odd.length ? `, odd ${odd.slice(0, 3).join(' | ')}` : ''}`);
    const files = NAMES.map((n) => worn(typed.files[n]));
    check('on the dark ground each name with two mark files shows the light file and each other name shows the one file of that name', NAMES.every((n, i) => n in typed.files && right(n, files[i], 'dark')), NAMES.map((n, i) => `${n} ${files[i] || 'none'}`).join(', '));
    check('no mark ever has an animation, a transition, a filter, a mask, a blend mode, a transform or an opacity below 1, and every mark is drawn in the ratio of the file', typed.marks > 100 && typed.spoiled === 0, `${typed.spoiled} of ${typed.marks} looks at a mark${typed.why.length ? `, ${typed.why.join(' and ')}` : ''}`);
    const shapes = NAMES.filter((n) => WEARS[n]).map((n) => [n, typed.shape[n]]);
    check('the visible shape of each mark is as tall as the capital letters of that name within one pixel, sits on the baseline and is lower than the mark of the logo', shapes.every(([, v]) => v && Math.abs(v.tall - v.cap) <= 1 && Math.abs(v.sit) <= 1 && v.logo > 0 && v.tall < v.logo), shapes.map(([n, v]) => (v ? `${n} ${v.tall.toFixed(1)} of ${v.cap.toFixed(1)} px, ${v.sit.toFixed(1)} px off the baseline` : `${n} not measured`)).join(', '));
    const goose = typed.shape.goose;
    check('the goose PNG on the dark ground holds at least two image pixels per CSS pixel at the size on the page', worn(typed.files.goose) === 'goose-on-dark.png' && goose?.dense >= 2, goose ? `${worn(typed.files.goose)} with ${goose.dense.toFixed(1)} image pixels per CSS pixel` : 'goose not measured')
    check('a clear space of a third of the capital height stands on both sides of each mark', shapes.every(([, v]) => v && v.before >= v.cap / 3 - 0.3 && v.after >= v.cap / 3 - 0.3), shapes.map(([n, v]) => (v ? `${n} ${v.before.toFixed(1)} and ${v.after.toFixed(1)} px for ${(v.cap / 3).toFixed(1)} px` : `${n} not measured`)).join(', '));
    const named = typed.lives.flat().filter((v) => v.name);
    const set = (v) => v.faces[0]?.split('|') ?? [];
    const fine = (v) => set(v)[0] === FACES[v.name][0] && Number(set(v)[1]) === FACES[v.name][1] && Math.abs(Number(set(v)[2]) - typed.em * FACES[v.name][2]) < 0.02;
    const base = (v) => /Atkinson/.test(set(v)[0]) && Math.abs(Number(set(v)[2]) - typed.em) < 0.02;
    const just = (v) => Math.abs((typed.came[FACES[v.name][0]] ?? -1e9) - v.born) < 400;
    const due = (v) => (just(v) ? fine(v) || base(v) : v.had.includes(FACES[v.name][0]) ? fine(v) : base(v));
    check('each name is typed in the open face of that name when that face has loaded before the name appears, and in the page font otherwise', typed.loaded !== null && named.length > 10 && named.every(due) && NAMES.every((n) => named.some((v) => v.name === n && fine(v))), `${named.filter(due).length} of ${named.length} names in the due face, the first pair in ${typed.lives.map((v) => set(v[0])[0]).join(' and ')}, all faces loaded after ${Math.round(typed.loaded)} ms`);
    const turned = typed.lives.flat().filter((v) => v.faces.length > 1);
    check('no letter changes face while that letter is on screen', typed.lives.flat().length > 10 && !turned.length, `${typed.lives.flat().length} typed names, ${turned.length} with a change of face${turned.length ? `, ${turned[0].name || 'a name'} from ${turned[0].faces.join(' to ')}` : ''}`);
    const drawn = NAMES.map((n) => [n, typed.face[n]]);
    check('the letters of each name are drawn in the open face at the weight and the size factor of the table', drawn.every(([n, v]) => v && v.family === FACES[n][0] && Number(v.weight) === FACES[n][1] && Math.abs(v.size - typed.em * FACES[n][2]) < 0.02 && Math.abs(v.text - v.wide) < 0.6 && v.held < 0.1 && v.apart > 0.6), drawn.map(([n, v]) => (v ? `${n} ${v.family} ${v.weight} at ${v.size.toFixed(2)} px, ${v.text.toFixed(1)} px wide for ${v.wide.toFixed(1)} px in that face, ${v.held.toFixed(2)} px apart over a serif and a mono fallback against ${v.apart.toFixed(1)} px without the face` : `${n} not seen`)).join(', '));
    check('the small letters of each face are as tall as the small letters of the page font within half a pixel', drawn.every(([, v]) => v && Math.abs(v.low - v.base) <= 0.5), drawn.map(([n, v]) => (v ? `${n} ${v.low.toFixed(2)} of ${v.base.toFixed(2)} px` : `${n} not seen`)).join(', '));
    const loads = typed.timing.fonts.filter(([f]) => FILES.some((k) => f.startsWith(`${k}-`)));
    const kinds = [...FILES, ...Object.keys(MARKS).map(bare)].sort((a, z) => z.length - a.length);
    const kind = (f) => kinds.find((k) => f.startsWith(`${k}-`)) ?? f;
    const soon = (list) => list.filter(([, at]) => at < typed.rested).map(([f]) => kind(f)).sort();
    const late = (list) => list.filter(([, at]) => at >= typed.rested).map(([f]) => kind(f)).sort();
    check('before the intro has gone only the two face files and the two mark files of the first pair are asked for, and the ten other faces and the other marks after', typed.rested !== null && soon(loads).join() === EARLY.join() && soon(typed.timing.marks).join() === 'claude,cursor-on-dark' && late(loads).join() === FILES.filter((k) => !EARLY.includes(k)).join() && late(typed.timing.marks).length >= 4, `before ${[...soon(loads), ...soon(typed.timing.marks)].join(' ') || 'nothing'}, after ${[...late(loads), ...late(typed.timing.marks)].join(' ') || 'nothing'}, intro gone at ${Math.round(typed.rested ?? NaN)} ms`);
    const beats = typed.blink.map(rhythm);
    const both = [near(beats[0], beats[1], 40), near(beats[1], beats[0], 40)];
    check(
      'each idle cursor blinks in a random rhythm and the two cursors do not toggle together',
      beats.every((v) => ranged(v.on, [350, 900], 3) && ranged(v.off, [200, 550], 3)) && both.every((v) => v < 1 / 3),
      beats.map((v, i) => `cursor ${i + 1} on ${reach(v.on)} and off ${reach(v.off)}, ${Math.round(both[i] * 100)} percent of ${v.starts.length} toggles near a toggle of the other cursor`).join(', '),
    );
    const state = () => page.evaluate(() => [...document.querySelectorAll('[data-site=agent]')].map((e) => e.textContent).join(' and ') + window.__typed.blink.map((v) => ` ${v.length}`).join(''));
    const hide = (hidden) =>
      page.evaluate((v) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await page.waitForTimeout(300);
    const dark = await state();
    await page.waitForTimeout(3000);
    const kept = await state();
    await hide(false);
    await page.waitForTimeout(6000);
    const woke = await state();
    check('no name changes and no cursor blinks while the page is hidden, and both go on afterwards', kept === dark && woke !== kept, `${dark} then ${kept} then ${woke}`);
    const two = await chance(b, site, 2, 3, 'light');
    try {
      const order = (v) => v.shown.map((names) => names.slice(0, 4).join(' > ')).join(' and ');
      check('with seed 2 the order of names differs from the order with seed 1', order(two.typed) !== order(typed), `${order(typed)} against ${order(two.typed)}`);
      const lit = NAMES.map((n) => worn(two.typed.files[n]));
      check('on the light ground each name with two mark files shows the dark file and each other name shows the one file of that name', NAMES.every((n, i) => n in two.typed.files && right(n, lit[i], 'light')) && two.typed.spoiled === 0, NAMES.map((n, i) => `${n} ${lit[i] || 'none'}`).join(', '));
      check('Antigravity and Muse Code show the same colour file on the dark ground and on the light ground', COLOUR.every((n) => `${WEARS[n]}.svg` in MARKS && worn(typed.files[n]) === `${WEARS[n]}.svg` && worn(two.typed.files[n]) === `${WEARS[n]}.svg`), COLOUR.map((n) => `${n} ${worn(typed.files[n]) || 'none'} and ${worn(two.typed.files[n]) || 'none'}`).join(', '));
      const tones = [await hues(b, site, 'dark', typed.units), await hues(b, site, 'light', two.typed.units)];
      const plain = NAMES.filter((n) => WEARS[n]?.endsWith('-on') || ['warp', 'factory'].includes(WEARS[n]));
      const turn = (a, z) => Math.min(Math.abs(a - z), 360 - Math.abs(a - z));
      check('Antigravity and Muse Code each draw more than one hue in the box at four times the size, Kiro, Junie and Mistral Vibe draw the hue of the company colour, and the marks of Grok Build, Codex and the other names in black and white draw no hue', tones.every((v) => COLOUR.every((n) => v[n] > 1) && Object.entries(TINT).every(([n, hue]) => v[n] >= 1 && turn(v[`${n} top`], hue) <= 4) && plain.length === 10 && plain.every((n) => v[n] === 0)), tones.map((v, i) => `${i ? 'light' : 'dark'} ${NAMES.filter((n) => n in v).map((n) => `${n} ${v[n]}${n in TINT ? ` at ${v[`${n} top`]} degrees` : ''}`).join(', ')}`).join(' and '));
    } finally {
      await two.ctx.close();
    }
  } finally {
    await one.ctx.close();
  }
}

function paired() {
  const seen = (window.__fade = { first: null });
  const first = (window.__first = { seen: null, tall: [] });
  const face = (u) => getComputedStyle(u).fontFamily.split(',')[0].replace(/"/g, '').trim();
  const look = () => {
    const p = document.querySelector('[data-site=typed]');
    const units = p ? [...p.querySelectorAll('[data-site=unit]')] : [];
    if (units.length === 2 && document.documentElement.getAttribute('data-intro') !== 'hide') {
      first.seen ??= units.map(face);
      first.tall.push(Math.round(p.getBoundingClientRect().height * 10) / 10);
    }
    if (first.tall.length < 90) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  new MutationObserver(() => {
    if (seen.first || seen.asked || document.documentElement.getAttribute('data-intro') !== 'fade') return;
    seen.asked = true;
    requestAnimationFrame(() => {
      const p = document.querySelector('[data-site=typed]');
      seen.first = {
        em: parseFloat(getComputedStyle(p).fontSize),
        fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
        units: [...p.querySelectorAll('[data-site=unit]')].map((u) => [face(u), Number(getComputedStyle(u).fontWeight), parseFloat(getComputedStyle(u).fontSize), u.querySelector('[data-site=agent]')?.textContent ?? '']),
      };
    });
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-intro'] });
}

async function pair(b, site) {
  const said = (v) => (v ? v.units.map((u) => `${u[3]} in ${u[0]} ${u[1]} at ${u[2].toFixed(2)} px`).join(' and ') : 'no fade seen');
  for (const [w, h] of [[1440, 900], [390, 664]]) {
    const { ctx, page } = await context(b, { w, h, scheme: 'dark' });
    try {
      await ctx.addInitScript(paired);
      await page.goto(site.url);
      await ready(page);
      const got = await page.evaluate(() => window.__fade.first);
      check(`at ${w}x${h} the first frame of the fade shows Claude Code in Castoro and Grok Build in TikTok Sans at the weight and the size factor of the table`, !!got && got.units.length === 2 && got.units.every(([family, weight, size, name], i) => name === NAMES[i] && family === FACES[name][0] && weight === FACES[name][1] && Math.abs(size - got.em * FACES[name][2]) < 0.02 && got.fonts.includes(family)), said(got));
    } finally {
      await ctx.close();
    }
  }
  const slow = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  try {
    await slow.ctx.addInitScript(paired);
    await slow.page.route(/\/(?:castoro|tiktok-sans)-[^/]*\.woff2$/, async (route) => {
      await new Promise((done) => setTimeout(done, 5000));
      await route.continue().catch(() => {});
    });
    await slow.page.goto(site.url, { waitUntil: 'commit' });
    await slow.page.waitForSelector('[data-site=typed]', { state: 'attached' });
    await watch(slow.page);
    await ready(slow.page);
    await waitFor(() => slow.page.evaluate(() => window.__typed.lives.every((v) => v.filter((x) => x.name).length >= 3)), 60000, 250);
    const typed = await typedOf(slow.page);
    const got = await slow.page.evaluate(() => window.__fade.first);
    const set = (v) => v.faces[0]?.split('|')[0] ?? '';
    const next = typed.lives.flatMap((v) => v.slice(1).filter((x) => x.name));
    check(
      'with both face files of the first pair held back for 5 s the first pair is in the page font at the fade and keeps that font while shown, and the next names wear their faces',
      !!got && got.units.every((u) => /Atkinson/.test(u[0])) && typed.lives.every((v) => v[0]?.faces.length === 1 && /Atkinson/.test(set(v[0]))) && next.length >= 4 && next.every((v) => v.faces.length === 1 && (Math.abs((typed.came[FACES[v.name][0]] ?? -1e9) - v.born) < 400 ? true : v.had.includes(FACES[v.name][0]) ? set(v) === FACES[v.name][0] : /Atkinson/.test(set(v)))) && next.some((v) => set(v) === FACES[v.name][0]),
      `${said(got)}, first pair then ${typed.lives.map((v) => v[0]?.faces.map((f) => f.split('|')[0]).join(' to ')).join(' and ')}, next names ${next.map((v) => `${v.name} in ${set(v)}`).join(', ')}`,
    );
  } finally {
    await slow.ctx.close();
  }
  const cases = [];
  const calm = await context(b, { w: 1440, h: 900, scheme: 'dark', reduced: true });
  try {
    await calm.ctx.addInitScript(paired);
    await calm.page.goto(site.url);
    await ready(calm.page);
    await calm.page.goto('about:blank');
    await calm.page.goto(site.url);
    await calm.page.waitForTimeout(1600);
    cases.push(['reduced motion', await calm.page.evaluate(() => window.__first)]);
  } finally {
    await calm.ctx.close();
  }
  const usual = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  try {
    await usual.ctx.addInitScript(paired);
    await usual.page.goto(site.url);
    await ready(usual.page);
    await usual.page.goto('about:blank');
    await usual.page.goto(`${site.url}#faq`);
    await usual.page.waitForTimeout(1600);
    cases.push(['#faq', await usual.page.evaluate(() => window.__first)]);
    await usual.page.goto('about:blank');
    await usual.page.goBack();
    await usual.page.waitForTimeout(1600);
    cases.push(['the back button', await usual.page.evaluate(() => window.__first)]);
  } finally {
    await usual.ctx.close();
  }
  check('with reduced motion, with #faq and after a return by the back button the first pair wears the faces at the first sight and the typed block keeps one height', cases.every(([, v]) => v?.seen?.join() === `${FACES[NAMES[0]][0]},${FACES[NAMES[1]][0]}` && v.tall.length > 20 && new Set(v.tall).size === 1), cases.map(([n, v]) => `${n} ${v?.seen?.join(' and ') ?? 'not seen'} with heights ${[...new Set(v?.tall ?? [])].join(' ')}`).join(', '));
}

async function fit(b, site) {
  const now = await rooms(b, site, site.units);
  const kept = fs.existsSync(ROOM) ? JSON.parse(fs.readFileSync(ROOM, 'utf8')) : null;
  const flat = (v) => [...NAMES.flatMap((n) => v?.names?.[n] ?? [NaN, NaN]), v?.open, ...(v?.leads ?? [NaN, NaN]), v?.tail, ...(v?.box ?? [NaN, NaN])];
  const off = flat(kept).map((v, i) => Math.abs(v - flat(now)[i]));
  const wide = NAMES.map((n) => [n, Math.max(...now.names[n])]).sort((a, z) => z[1] - a[1]);
  check('the room of the rows in web/src/room.json equals the widths measured in the built page for every name in the face and in the page font', Object.keys(kept?.names ?? {}).join() === NAMES.join() && off.every((v) => v <= 0.02), `${kept ? `${off.filter((v) => !(v <= 0.02)).length} of ${off.length} numbers differ` : 'no file'}, a fresh file comes from node web/e2e/site.mjs room, the widest pair is ${wide[0][0]} with ${wide[0][1]} em and ${wide[1][0]} with ${wide[1][1]} em, a box adds ${now.box[0]} em and ${now.box[1]} px`);
  const sign = now.marks['Muse Code'];
  check('at 320 px wide the Meta symbol before Muse Code is 12 px high or more and wider than 12 px in the face and in the page font', sign.every((v) => v && v[0] >= 11.99 && v[1] > 12), sign.map((v) => (v ? `${v[0].toFixed(2)} px high and ${v[1].toFixed(2)} px wide` : 'no symbol')).join(' and '));
  const [one, two] = await edges(b, site);
  const free = [];
  for (const [w, lines, where, force] of [[1440, 1, ''], [one + 4, 1, ', just above the switch to one line'], [one - 4, 2, ', just below the switch to one line'], [two + 4, 2, ', just above the switch to two lines'], [two - 4, 3, ', just below the switch to two lines'], [390, 3, ''], [360, 3, ''], [one - 1, 0, '', ONE], [two - 1, 0, '', TWO]]) {
    const { ctx, page } = await context(b, { w, h: 800, scheme: 'dark', reduced: true });
    try {
      await page.goto(site.url);
      await ready(page);
      await dressed(page);
      if (force) await page.addStyleTag({ content: force });
      const got = await page.evaluate(
        ([names, tail, open, units]) => {
          const p = document.querySelector('[data-site=typed]');
          const carets = [...p.querySelectorAll('.site-caret')];
          const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          let end = null;
          let first = null;
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (n.parentElement.closest('.sr-only')) continue;
            if (n.textContent === open) first = n;
            if (n.textContent.trim() === tail) end = n;
          }
          const line = parseFloat(getComputedStyle(p).lineHeight);
          const out = { room: p.getBoundingClientRect().width, pairs: 0, fits: [0, 0, 0, 0], wide: 0, pair: '' };
          if (p.querySelectorAll('[data-site=unit]').length !== 2 || carets.length !== 2 || !end || !first || p.querySelectorAll('[data-site=box]').length !== 2 || names.some((n) => !units?.[n])) return out;
          for (const bare of [false, true])
            for (const a of names)
              for (const z of names) {
              if (a === z) continue;
              [a, z].forEach((n, i) => {
                p.querySelectorAll('[data-site=unit]')[i].outerHTML = units[n];
                if (bare) p.querySelectorAll('[data-site=unit]')[i].removeAttribute('style');
              });
              const spots = [...p.querySelectorAll('[data-site=agent]')];
              range.selectNodeContents(first);
              const head = range.getBoundingClientRect();
              range.selectNodeContents(end);
              const at = p.getBoundingClientRect();
              const last = range.getBoundingClientRect();
              const size = Math.max(head.right, last.right, ...[...carets, ...p.querySelectorAll('[data-site=box]')].map((c) => c.getBoundingClientRect().right)) - at.left;
              const rows = new Set([head.top, ...spots.map((e) => e.getBoundingClientRect().top), last.top].map((v) => Math.round((v - at.top) / line))).size;
              out.pairs++;
              if (size > out.wide) Object.assign(out, { wide: size, pair: `${a} and ${z} in the ${bare ? 'page font' : 'faces'}` });
              if (size <= at.width + 0.5 && Math.round(at.height / line) === rows) out.fits[rows]++;
            }
          return out;
        },
        [NAMES, TAIL, OPEN, site.units ?? null],
      );
      const all = 2 * NAMES.length * (NAMES.length - 1);
      const told = `the longest line ends at ${got.wide.toFixed(1)} px with ${got.pair} in a column of ${got.room} px, ${got.fits.slice(1).join(' and ')} of ${all} pairs in the faces and in the page font fit on one, two and three lines`;
      if (!lines) free.push(got.pairs === all ? got.room - got.wide : NaN);
      else if (lines === 1) check(`at ${w} px wide${where}, every pair of two names fits on one line`, got.pairs === all && got.fits[1] === all, told);
      else if (lines === 2) check(`at ${w} px wide${where}, the typed block has two lines and each line fits with every name`, got.pairs === all && got.fits[2] === all, told);
      else check(`at ${w} px wide${where}, the typed block has three lines and every line fits with every name`, got.pairs === all && got.fits[3] === all, told);
    } finally {
      await ctx.close();
    }
  }
  check('each switch point of the rows leaves less than 6 px beside the widest pair', free.length === 2 && free.every((v) => v > -2 && v < 6), `the row with the widest pair would end ${free.map((v) => v.toFixed(1)).join(' and ')} px before the end of the column, one px below the switch to one line at ${one} px and to two lines at ${two} px`);
}

async function edges(b, site) {
  const out = [];
  for (const [from, to] of [[900, 600], [599, 320]]) {
    const { ctx, page } = await context(b, { w: from, h: 800, scheme: 'dark', reduced: true });
    try {
      await page.goto(site.url);
      await ready(page);
      await page.addStyleTag({ content: CALM });
      for (let w = from; w >= to && out.length < 2; w--) {
        await page.setViewportSize({ width: w, height: 800 });
        const rows = await page.evaluate(() => {
          const p = document.querySelector('[data-site=typed]');
          return Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight));
        });
        while (rows > out.length + 1 && out.length < 2) out.push(w + 1);
      }
    } finally {
      await ctx.close();
    }
  }
  return out;
}

async function rooms(b, site, units) {
  const { ctx, page } = await context(b, { w: 320, h: 800, scheme: 'dark', reduced: true });
  try {
    await page.goto(site.url);
    await ready(page);
    if (!(await dressed(page))) throw new Error('the faces of the names did not arrive');
    await page.addStyleTag({ content: ONE + CALM });
    return await page.evaluate(
      ([names, tail, open, units]) => {
        const p = document.querySelector('[data-site=typed]');
        const range = document.createRange();
        const edge = (node) => {
          range.selectNodeContents(node);
          return range.getBoundingClientRect();
        };
        const em = () => parseFloat(getComputedStyle(p).fontSize);
        const part = (v) => Math.round(v * 1000) / 1000;
        const unit = () => p.querySelector('[data-site=unit]');
        const boxes = () => [...p.querySelectorAll('[data-site=box]')].map((e) => e.getBoundingClientRect());
        const out = { names: {}, marks: {} };
        for (const name of names) {
          out.marks[name] = [];
          out.names[name] = [false, true].map((bare) => {
            unit().outerHTML = units[name];
            if (bare) unit().removeAttribute('style');
            const mark = unit().querySelector('[data-site=mark]')?.getBoundingClientRect();
            out.marks[name].push(mark ? [mark.height, mark.width] : null);
            return part(unit().getBoundingClientRect().width / em());
          });
        }
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        let end = null;
        let first = null;
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (n.parentElement.closest('.sr-only')) continue;
          if (n.textContent === open) first = n;
          if (n.textContent.trim() === tail) end = n;
        }
        const [one, two] = boxes();
        out.open = part(edge(first).width / em());
        out.leads = [part((one.left - edge(first).right) / em()), part((two.left - one.right) / em())];
        out.tail = part((edge(end).right - two.right) / em());
        const over = [16, 32].map((size) => {
          p.style.fontSize = `${size}px`;
          return boxes()[0].width - unit().getBoundingClientRect().width;
        });
        out.box = [part((over[1] - over[0]) / 16), part(2 * over[0] - over[1])];
        return out;
      },
      [NAMES, TAIL, OPEN, units],
    );
  } finally {
    await ctx.close();
  }
}

async function harvest(b, site) {
  const { ctx, page } = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  try {
    await ctx.addInitScript(() => {
      const wait = window.setTimeout;
      window.setTimeout = (f, ms, ...rest) => wait(f, Math.min(ms, 20), ...rest);
    });
    await page.goto(site.url);
    await page.waitForSelector('[data-site=typed]', { state: 'attached' });
    await watch(page);
    await waitFor(() => page.evaluate((all) => Object.keys(window.__typed.units).length === all, NAMES.length), 120000, 200);
    return await page.evaluate(() => window.__typed.units);
  } finally {
    await ctx.close();
  }
}

async function room() {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-ctx-room-'));
  let site = null;
  let b = null;
  try {
    await build(out, false);
    site = await serve(out);
    b = await browser();
    const { marks, ...got } = await rooms(b, site, await harvest(b, site));
    fs.writeFileSync(ROOM, `${JSON.stringify(got, null, 2)}\n`);
    console.log(`The room of ${Object.keys(marks).length} names was written to ${path.relative(path.join(web, '..'), ROOM)}.`);
  } finally {
    await b?.close();
    await site?.stop();
    fs.rmSync(out, { recursive: true, force: true });
  }
}

function sampled() {
  const logo = (window.__logo = { tops: new Set(), frames: 0, got: null, at: 0, done: 0 });
  const tick = () => {
    const typed = document.querySelector('[data-site=typed]');
    if (typed) logo.tops.add(Math.round(typed.getBoundingClientRect().top * 100) / 100);
    logo.frames++;
    requestAnimationFrame(tick);
  };
  const look = () => {
    const svg = document.querySelector('[data-site=logo]');
    if (!svg) return;
    if (!logo.frames) tick();
    if (logo.got && !logo.done && svg.getAttribute('data-draw') === 'done') logo.done = performance.now();
    if (logo.got) return;
    const paths = [...svg.querySelectorAll('path')];
    const runs = paths.flatMap((e) => e.getAnimations());
    if (!runs.length) return;
    const num = (v) => parseFloat(v) || 0;
    const timing = (a) => a.effect.getComputedTiming();
    const end = Math.max(...runs.map((a) => Number(timing(a).endTime) || 0));
    const seek = (t) => {
      for (const a of runs) a.currentTime = t;
    };
    const shapes = [...svg.querySelectorAll('[data-part]')].map((fill) => {
      const lines = fill.parentElement === svg ? [] : [...fill.parentElement.querySelectorAll('[data-line]')];
      return { fill, lines, start: Math.min(...[fill, ...lines].flatMap((e) => e.getAnimations().map((a) => timing(a).delay))) };
    });
    const lines = shapes.flatMap((v) => v.lines);
    const traces = lines.flatMap((e) => e.getAnimations().filter((a) => a.effect.getKeyframes().some((k) => 'strokeDashoffset' in k)));
    const sizes = lines.map((e) => e.getTotalLength());
    const whole = sizes.reduce((a, v) => a + v, 0);
    const traced = (t) => {
      seek(t);
      return lines.reduce((a, e, i) => a + sizes[i] * (1 - Math.min(1, num(getComputedStyle(e).strokeDashoffset))), 0) / (whole || 1);
    };
    const shown = (e) => {
      const c = getComputedStyle(e);
      return c.stroke !== 'none' && num(c.strokeOpacity) > 0.02 && num(c.strokeDashoffset) < 0.999;
    };
    const filled = (e) => Number(getComputedStyle(e).fillOpacity);
    const unit = svg.getScreenCTM()?.a ?? 0;
    seek(300);
    const early = { parts: shapes.filter((v) => v.lines.some((e) => shown(e) && num(getComputedStyle(e).strokeDashoffset) > 0)).length, fills: shapes.map((v) => filled(v.fill)), dash: lines.map((e) => num(getComputedStyle(e).strokeDashoffset)) };
    seek(end / 2);
    const ink = getComputedStyle(document.body).color;
    const drawn = shapes.map((v) => ({
      d: v.fill.getAttribute('d'),
      part: v.fill.getAttribute('data-part'),
      lines: v.lines.map((e) => e.getAttribute('d')),
      unit: v.lines.every((e) => e.getAttribute('pathLength') === '1'),
      wide: v.lines.map((e) => Math.round(num(getComputedStyle(e).strokeWidth) * unit * 1000) / 1000),
      sharp: v.lines.every((e) => getComputedStyle(e).strokeLinejoin === 'miter'),
      inked: v.lines.every((e) => getComputedStyle(e).stroke === ink),
      starts: [...new Set([v.fill, ...v.lines].flatMap((e) => e.getAnimations().map((a) => timing(a).delay)))],
    }));
    const holes = [];
    for (let k = 1; k <= 20; k++) {
      const t = (end * k) / 20;
      seek(t);
      shapes.forEach((v, i) => {
        if (t > v.start + 30 && !v.lines.some(shown) && filled(v.fill) <= 0.02) holes.push(`shape ${i + 1} at ${Math.round(t)} ms`);
      });
    }
    let step = 0;
    let last = shapes.map(() => 0);
    for (let t = 0; t <= end + 12; t += 12) {
      seek(t);
      const now = shapes.map((v) => filled(v.fill));
      step = Math.max(step, ...now.map((v, i) => Math.abs(v - last[i])));
      last = now;
    }
    const from = Math.min(...traces.map((a) => timing(a).delay), end);
    const stop = (a) => a.effect.getKeyframes().find((k) => 'strokeDashoffset' in k && num(k.strokeDashoffset) === 0)?.computedOffset ?? 1;
    const to = Math.max(0, ...traces.map((a) => timing(a).delay + Number(timing(a).duration) * stop(a)));
    const speeds = [];
    for (let k = 0; k < 10; k++) speeds.push((traced(from + (to - from) * (0.64 + 0.04 * k)) - traced(from + (to - from) * (0.6 + 0.04 * k))) / (0.04 * (to - from)));
    let low = from;
    let high = to;
    for (let k = 0; k < 30; k++) {
      const mid = (low + high) / 2;
      if (traced(mid) < 0.9) low = mid;
      else high = mid;
    }
    logo.got = { end, runs: runs.length, early, drawn, holes, step, from, to, speeds, tail: to > from ? (to - high) / (to - from) : 0, lines: lines.length };
    seek(0);
    logo.at = performance.now();
  };
  new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-draw'] });
}

function clocked() {
  const clock = (window.__clock = { frame: 0, done: 0, end: 0, runs: null });
  const tick = () => {
    if (document.querySelector('[data-site=logo]')) clock.frame = performance.now();
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new MutationObserver(() => {
    const svg = document.querySelector('[data-site=logo]');
    const mode = svg?.getAttribute('data-draw');
    if (mode === 'run' && !clock.runs) {
      clock.runs = [...svg.querySelectorAll('path')].flatMap((e) => e.getAnimations());
      Promise.all(clock.runs.map((a) => a.ready)).then(
        () => (clock.end = Math.max(...clock.runs.map((a) => a.startTime + Number(a.effect.getComputedTiming().endTime)))),
        () => {},
      );
    }
    if (mode === 'done' && !clock.done) clock.done = performance.now();
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-draw'] });
}

async function clock(b, site, w, h) {
  const { ctx, page } = await context(b, { w, h, scheme: 'dark' });
  try {
    await ctx.addInitScript(clocked);
    await page.goto(site.url, { waitUntil: 'commit' });
    await waitFor(() => page.evaluate(() => window.__clock?.done > 0).catch(() => false), 8000);
    return await page
      .evaluate(() => ({ size: `${innerWidth}x${innerHeight}`, took: window.__clock.done && window.__clock.end && window.__clock.frame && window.__clock.runs.length === 27 ? window.__clock.end - window.__clock.frame : NaN }))
      .catch(() => ({ size: 'no page', took: NaN }));
  } finally {
    await ctx.close();
  }
}

async function drawing(b, site, w, h) {
  const { ctx, page } = await context(b, { w, h, scheme: 'dark' });
  await ctx.addInitScript(sampled);
  await page.goto(site.url, { waitUntil: 'commit' });
  await waitFor(() => page.evaluate(() => !!window.__logo?.got).catch(() => false), 8000);
  return { ctx, page, got: await page.evaluate(() => window.__logo?.got ?? null).catch(() => null) };
}

async function logo(b, site) {
  const clocks = [await clock(b, site, 390, 664), await clock(b, site, 1440, 900)];
  check('the logo is fully drawn between 1.1 and 1.3 s after the first paint at 390x664 and at 1440x900', clocks.every((v) => v.took >= 1100 && v.took <= 1300), clocks.map((v) => `${Number.isFinite(v.took) ? `${Math.round(v.took)} ms` : 'no drawing'} at ${v.size}`).join(' and '));
  const small = await drawing(b, site, 390, 664);
  await small.ctx.close();
  const { ctx, page, got } = await drawing(b, site, 1440, 900);
  try {
    const read = () =>
      page.evaluate(() => {
        const svg = document.querySelector('[data-site=logo]');
        const runs = [...(svg?.querySelectorAll('path') ?? [])].flatMap((e) => e.getAnimations());
        return {
          mode: svg?.getAttribute('data-draw') ?? '',
          took: window.__logo?.done ? window.__logo.done - window.__logo.at : 0,
          end: Math.max(0, ...runs.map((a) => Number(a.effect.getComputedTiming().endTime) || 0)),
          going: runs.filter((a) => a.playState === 'running').length,
          left: runs.length,
          tops: [...(window.__logo?.tops ?? [])],
          frames: window.__logo?.frames ?? 0,
          fills: [...(svg?.querySelectorAll('[data-part]') ?? [])].map((e) => Number(getComputedStyle(e).fillOpacity)),
          lines: [...(svg?.querySelectorAll('[data-line]') ?? [])].map((e) => getComputedStyle(e).stroke),
        };
      });
    const calm = (v) => v.fills.length === 12 && v.fills.every((x) => x === 1) && v.lines.length === 15 && v.lines.every((x) => x === 'none') && !v.left;
    const held = await page.evaluate(() => {
      const name = document.querySelector('[data-site=name]');
      return { text: name?.textContent.trim() ?? '', drawings: name?.querySelectorAll('svg').length ?? 0, hidden: name?.querySelector('svg')?.getAttribute('aria-hidden') ?? '' };
    });
    const shapes = got?.drawn ?? [];
    const of = (name) => shapes.filter((v) => v.part === name);
    const sum = (list) => crypto.createHash('sha256').update(`${of('mark').map(list).join('')}|${of('word').map(list).join('')}`).digest('hex').slice(0, 16);
    const sums = [sum((v) => v.d), sum((v) => v.lines.join(''))];
    const single = shapes.every((v) => v.unit && v.lines.length > 0 && v.lines.every((d) => /^M[^M]+$/.test(d)));
    check('the name above the h1 holds one SVG with the three mark shapes and the nine wordmark shapes of the lockup and still reads agent-ctx', held.text === 'agent-ctx' && held.drawings === 1 && held.hidden === 'true' && of('mark').length === 3 && of('word').length === 9 && single && sums.every((v) => v === LOCKUP), `${held.drawings} drawings, ${of('mark').length} and ${of('word').length} shapes, ${got?.lines ?? 0} contours, sums ${sums.join(' and ')}, text ${held.text}`);
    const early = got?.early ?? { parts: 0, fills: [], dash: [] };
    check('a sample at 0.3 s of the drawing shows a shape with a part of the outline and no shape with a fill', early.parts > 0 && early.dash.some((v) => v > 0 && v < 1) && early.fills.length === 12 && early.fills.every((v) => v === 0), `${early.parts} shapes with a part of the outline, fills ${[...new Set(early.fills)].join(' ') || 'missing'}`);
    const wide = [small.got, got].map((v) => (v?.drawn ?? []).flatMap((x) => x.wide));
    const starts = shapes.map((v) => (v.starts.length === 1 ? v.starts[0] : NaN));
    const steps = starts.slice(1).map((v, i) => v - starts[i]);
    check(
      'every contour of the twelve shapes has a sharp line of 0.75 px in the colour of the text at 1440 and at 390 px wide, all contours of one shape start together and the steps between the shapes grow from left to right',
      wide.every((v) => v.length === 15 && v.every((x) => Math.abs(x - 0.75) < 0.005)) && shapes.length === 12 && shapes.every((v) => v.sharp && v.inked) && steps.length === 11 && steps.every((v, i) => v > 0 && (!i || v > steps[i - 1])),
      `${wide.map((v) => `${v.length} lines of ${[...new Set(v)].join(' or ') || 'no'} px`).join(' and ')}, steps ${steps.map((v) => Math.round(v)).join(' ')} ms`,
    );
    check('at twenty moments of the drawing every shape that the wave has reached shows a line or a fill', !!got && got.lines === 15 && !got.holes.length, got ? got.holes.slice(0, 4).join(', ') || `${got.lines} contours` : 'no drawing');
    check('no fill opacity steps by more than 0.08 between two samples of the drawing that are 12 ms apart', !!got && got.lines === 15 && got.step > 0 && got.step <= 0.08, got ? `largest step ${got.step.toFixed(3)}` : 'no drawing');
    const speeds = got?.speeds ?? [];
    check(
      'the traced length of all contours slows steadily over the last 40 percent of the tracing time and the last 10 percent of the length takes between 20 and 35 percent of that time',
      speeds.length === 10 && speeds[0] > 0 && speeds.every((v, i) => !i || v < speeds[i - 1] * 0.999) && got.tail >= 0.2 && got.tail <= 0.35,
      got ? `the last tenth takes ${(got.tail * 100).toFixed(1)} percent of ${Math.round(got.to - got.from)} ms, speeds ${speeds.map((v) => (v * 1000).toFixed(2)).join(' ')}` : 'no drawing',
    );
    await waitFor(() => page.evaluate(() => document.querySelector('[data-site=logo]')?.getAttribute('data-draw') === 'done'), 5000);
    await page.waitForTimeout(400);
    const rest = await read();
    check('after the drawing every shape is filled, no stroke and no animation is left and the drawing ended within 1.25 s', calm(rest) && rest.mode === 'done' && got?.runs === 27 && got.end > 560 && got.end <= 1250, `the drawing ends at ${Math.round(got?.end ?? 0)} ms and took ${Math.round(rest.took)} ms on this run, ${rest.fills.filter((v) => v === 1).length} of ${rest.fills.length} shapes filled, ${rest.left} animations left`);
    check('the top of the typed sentence never moves from the first sight of the logo until 2 s after the drawing', rest.frames > 60 && rest.tops.length === 1, `${rest.tops.join(' and ')} px in ${rest.frames} frames`);
    const at = await box(page, '[data-site=logo]');
    await page.mouse.move((at?.x ?? 0) + (at?.width ?? 0) / 2, (at?.y ?? 0) + (at?.height ?? 0) / 2);
    await page.waitForTimeout(150);
    const over = await read();
    await page.waitForTimeout(1100);
    const done = await read();
    await page.mouse.move(1400, 500);
    await page.waitForTimeout(300);
    const left = await read();
    check('a pointer over the logo draws the logo again within about 1 s and the drawing on load is not played again', over.going === 27 && over.end > 500 && over.end <= 1000 && !done.going && !left.going && calm(left), `${over.going} animations draw until ${Math.round(over.end)} ms, ${left.left} animations after the pointer left`);
  } finally {
    await ctx.close();
  }
}

function paced() {
  const pace = (window.__pace = { frames: [], seen: 0, run: 0, done: 0, scene: 0, held: null, there: null, boxes: [] });
  const place = () => {
    const r = document.querySelector('[data-site=demo]').getBoundingClientRect();
    const next = document.querySelector('[data-site=faq]')?.getBoundingClientRect().top ?? 0;
    return [r.left, r.top + scrollY, r.width, r.height, next + scrollY].map((v) => Math.round(v * 100) / 100).join(' ');
  };
  new MutationObserver(() => {
    const now = performance.now();
    const svg = document.querySelector('[data-site=logo]');
    const demo = document.querySelector('[data-site=demo]');
    if (!svg || !demo) return;
    const mode = svg.getAttribute('data-draw');
    if (!pace.seen) {
      pace.seen = now;
      pace.held = demo.hasAttribute('data-wait');
      pace.boxes.push(place());
    }
    if (!pace.run && mode === 'run') pace.run = now;
    if (!pace.done && mode === 'done') {
      pace.done = now;
      pace.there = !!document.querySelector('[aria-roledescription=space]');
    }
    if (!pace.scene && document.querySelector('[aria-roledescription=space]')) {
      pace.scene = now;
      pace.boxes.push(place());
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-draw'] });
  const tick = () => {
    pace.frames.push(performance.now());
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__place = place;
}

async function slowed(b, site) {
  const loads = [];
  const smooth = (v) => v.ok && v.frames > 40 && v.worst <= 50 && v.whole <= 100;
  for (let i = 0; i < 5 && !loads.some(smooth); i++) {
    const { ctx, page } = await context(b, { w: 390, h: 664, scheme: 'dark' });
    try {
      await ctx.addInitScript(paced);
      await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.goto(site.url, { waitUntil: 'commit' });
      await ready(page).catch(() => {});
      await waitFor(() => page.evaluate(() => window.__pace.done > 0).catch(() => false), 8000);
      loads.push(
        await page.evaluate(() => {
          const p = window.__pace;
          const gaps = (from) => {
            const inside = p.frames.filter((t) => t >= from && t <= p.done);
            return inside.length > 1 ? Math.max(...inside.slice(1).map((t, k) => t - inside[k])) : Infinity;
          };
          const seen = p.frames.find((t) => t >= p.seen) ?? 0;
          return { ok: p.run > 0 && p.done > p.run, worst: p.run && p.done ? gaps(p.run) : Infinity, whole: p.run && p.done ? gaps(seen) : Infinity, frames: p.frames.filter((t) => t >= p.run && t <= p.done).length, took: p.done - p.run, held: p.held, there: p.there, scene: p.scene - p.done, ready: performance.now() - p.done, boxes: [...p.boxes, document.querySelector('[data-site=demo]') ? window.__place() : ''] };
        }),
      );
    } finally {
      await ctx.close();
    }
  }
  const best = loads.find(smooth) ?? loads.reduce((a, v) => (v.worst < a.worst ? v : a), loads[0]);
  const ms = (v) => (Number.isFinite(v) ? `${Math.round(v)}` : 'no');
  check('with the processor slowed four times at 390x664 no gap between two frames is longer than 50 ms while the logo draws and none is longer than 100 ms from the first sight of the logo', smooth(best), `${loads.length === 1 ? 'one load' : `${loads.length} loads`} with a worst gap of ${loads.map((v) => `${ms(v.worst)} ms in the drawing and ${ms(v.whole)} ms from the first sight`).join(', ')}, ${best.frames} frames in the ${ms(best.took)} ms of the drawing`);
  check(
    'the scene is held back while the logo draws and arrives after the end of the drawing in a frame of one size and one place',
    loads.every((v) => v.ok && v.held === true && v.there === false && v.scene >= 0 && v.boxes.length === 3 && new Set(v.boxes).size === 1),
    `${loads.map((v) => (v.ok ? `scene ${v.there ? 'present at' : `${ms(v.scene)} ms after`} the end of the drawing` : 'no drawing')).join(', ')}, frame at ${[...new Set(loads.flatMap((v) => v.boxes))].join(' | ')}`,
  );
}

function begun() {
  const t = (window.__begun = { fade: 0, faded: 0, rest: 0, ready: 0 });
  const parts = () => {
    const out = [];
    for (let e = document.querySelector('[data-site=name]'); e && e !== document.body; e = e.parentElement) for (const other of e.parentElement.children) if (other !== e) out.push(other);
    return out;
  };
  const tick = () => {
    if (t.fade && !t.faded && parts().every((e) => getComputedStyle(e).opacity === '1')) t.faded = performance.now();
    if (!t.ready || !t.faded) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  new MutationObserver(() => {
    if (!t.fade && document.documentElement.getAttribute('data-intro') === 'fade') t.fade = performance.now();
    if (t.fade && !t.rest && !document.documentElement.hasAttribute('data-intro')) t.rest = performance.now();
    if (!t.ready && document.querySelector('[aria-roledescription=space][data-ready="1"]')) t.ready = performance.now();
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-intro', 'data-ready'] });
}

async function begin(b, site) {
  const loads = [];
  for (let i = 0; i < 3; i++) {
    const { ctx, page } = await context(b, { w: 1440, h: 900, scheme: 'dark' });
    try {
      await ctx.addInitScript(begun);
      await page.goto(site.url, { waitUntil: 'commit' });
      await waitFor(() => page.evaluate(() => window.__begun.ready > 0 && window.__begun.faded > 0).catch(() => false), 15000);
      await page.waitForTimeout(400);
      loads.push(await page.evaluate(() => ({ ...window.__begun, marks: performance.getEntriesByType('resource').filter((e) => /\.(?:svg|png)$/.test(e.name) && !/favicon/.test(e.name)).map((e) => [e.name.split('/').pop(), e.startTime]) })).catch(() => ({ fade: 0, faded: 0, ready: 0, marks: [] })));
    } finally {
      await ctx.close();
    }
  }
  const took = loads.map((v) => (v.ready && v.faded ? v.ready - v.faded : Infinity));
  const mid = [...took].sort((a, z) => a - z)[1];
  check('at 1440x900 the first frame of the scene comes at most 400 ms after the end of the fade in the median of three loads', mid <= 400, took.map((v) => (Number.isFinite(v) ? `${Math.round(v)} ms` : 'no scene')).join(', '));
  const calm = loads.map((v) => (v.rest && v.faded ? [v.rest - v.faded, v.rest - v.fade] : [Infinity, 0]));
  const still = [...calm].sort((a, z) => a[0] - z[0])[1];
  check('the page comes to rest at the end of the fade, at most 20 ms after every other part reaches full opacity and at least 350 ms after the fade begins, in the median of three loads', still[0] <= 20 && calm.every(([, v]) => v >= 350), calm.map(([a, z]) => `rest ${Math.round(a)} ms after full opacity and ${Math.round(z)} ms after the start of the fade`).join(', '));
  const later = loads.map((v) => v.marks.filter(([f]) => !/^(?:claude|cursor-on-dark)-/.test(f)));
  const slow = await context(b, { w: 390, h: 664, scheme: 'dark' });
  try {
    await slow.ctx.addInitScript(() => {
      const made = (window.__made = { at: 0 });
      const Real = Intl.DateTimeFormat;
      const mark = () => (made.at ||= performance.now());
      Intl.DateTimeFormat = new Proxy(Real, { construct: (t, a) => (mark(), Reflect.construct(t, a)), apply: (t, self, a) => (mark(), Reflect.apply(t, self, a)) });
    });
    await (await slow.ctx.newCDPSession(slow.page)).send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 });
    await slow.page.goto(site.url, { waitUntil: 'commit' });
    await waitFor(() => slow.page.evaluate(() => !!document.querySelector('[data-site=logo]')).catch(() => false), 15000);
    const got = await slow.page.evaluate(() => ({ made: window.__made.at, site: performance.getEntriesByType('resource').find((e) => /\/site-[\w-]+\.js$/.test(e.name))?.responseEnd ?? 0 }));
    check('with a slow network the first date format of the page is made while the site chunk is still on the way', got.made > 0 && got.site > 0 && got.made < got.site, `first date format at ${Math.round(got.made)} ms, site chunk in at ${Math.round(got.site)} ms`);
  } finally {
    await slow.ctx.close();
  }
  check('the marks of the later names are asked for only after the first frame of the scene', later.every((list, i) => list.length >= 4 && list.every(([, at]) => at >= loads[i].ready - 1)), loads.map((v, i) => `${later[i].length} marks from ${Math.round(Math.min(...later[i].map(([, at]) => at)) - v.ready)} ms after the scene`).join(', '));
}

async function lost(b, site) {
  const { ctx, page } = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  try {
    await ctx.addInitScript(() => {
      const frame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (f) => frame((t) => f(t - 500));
      for (const name of ['animationend', 'animationcancel']) window.addEventListener(name, (e) => e.stopImmediatePropagation(), true);
      const modes = (window.__modes = []);
      new MutationObserver(() => {
        const mode = document.querySelector('[data-site=logo]')?.getAttribute('data-draw');
        if (mode && modes[modes.length - 1] !== mode) modes.push(mode);
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-draw'] });
    });
    await page.goto(site.url, { waitUntil: 'commit' });
    const there = await page.waitForSelector('[aria-roledescription=space][data-ready="1"]', { timeout: 12000 }).then(() => true, () => false);
    const got = await page.evaluate(() => ({ modes: window.__modes ?? [], held: document.querySelector('[data-site=demo]')?.hasAttribute('data-wait') ?? true, left: [...document.querySelectorAll('[data-site=logo] path')].flatMap((e) => e.getAnimations()).length }));
    check('the logo still draws and the scene still arrives when every frame stamp is old and the end event of the drawing is lost', there && got.modes.join(' ') === 'wait run done' && !got.held && !got.left, `drawing states ${got.modes.join(' then ') || 'missing'}, scene ${there ? 'ready' : 'absent'}`);
  } finally {
    await ctx.close();
  }
}

function stilled() {
  const timer = window.setTimeout.bind(window);
  const intro = (window.__intro = { held: [], caught: false, end: 0, fade: 0, clear: 0, free: null, plan: [], frames: [], boxes: new Set(), back: null });
  window.setTimeout = (f, ms, ...rest) => (ms === 1181 ? ((intro.caught = true), 0) : timer(f, ms, ...rest));
  intro.parts = () => {
    const out = [];
    for (let e = document.querySelector('[data-site=name]'); e && e !== document.body; e = e.parentElement) for (const other of e.parentElement.children) if (other !== e) out.push(other);
    return out;
  };
  intro.shown = () => intro.parts().filter((e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity === '1').length;
  const place = () =>
    intro
      .parts()
      .map((e) => {
        const r = e.getBoundingClientRect();
        return [r.left, r.top + scrollY, r.width, r.height].map((v) => Math.round(v * 100) / 100).join(' ');
      })
      .join(' | ');
  intro.seek = (share) => {
    for (const a of intro.held) a.currentTime = intro.end * share;
  };
  intro.release = () => {
    for (const a of intro.held) {
      a.currentTime = intro.end - 60;
      if (intro.end - 60 < a.effect.getComputedTiming().endTime) a.play();
    }
  };
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) requestAnimationFrame(() => (intro.back = { mode: document.documentElement.getAttribute('data-intro'), shown: intro.shown(), parts: intro.parts().length }));
  });
  new MutationObserver(() => {
    const mode = document.documentElement.getAttribute('data-intro');
    if (mode === 'fade' && !intro.fade) {
      intro.fade = performance.now();
      intro.free = document.documentElement.scrollHeight > innerHeight;
      intro.plan = document.getAnimations().filter((a) => intro.parts().includes(a.effect?.target)).map((a) => `${a.transitionProperty} ${Math.round(Number(a.effect.getComputedTiming().endTime))}`);
      const tick = () => {
        const now = performance.now();
        const seen = intro.parts().map((e) => Number(getComputedStyle(e).opacity));
        intro.frames.push([now - intro.fade, Math.min(...seen), Math.max(...seen), !!document.querySelector('[data-site=demo][data-wait]')]);
        intro.boxes.add(place());
        if (!intro.clear && seen.every((v) => v === 1)) intro.clear = now;
        if (now - intro.fade < 1200) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    if (intro.held.length) return;
    const svg = document.querySelector('[data-site=logo]');
    if (!svg || svg.getAttribute('data-draw') !== 'run') return;
    intro.held = [...svg.querySelectorAll('path')].flatMap((e) => e.getAnimations());
    intro.end = Math.max(0, ...intro.held.map((a) => Number(a.effect.getComputedTiming().endTime) || 0));
    for (const a of intro.held) a.pause();
    intro.seek(0.25);
    intro.boxes.add(place());
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-draw', 'data-intro'] });
}

function opened() {
  const io = new MutationObserver(() => {
    const name = document.querySelector('[data-site=name]');
    if (!name || !document.querySelector('[data-site=faq]')) return;
    io.disconnect();
    const parts = [];
    for (let e = name; e && e !== document.body; e = e.parentElement) for (const other of e.parentElement.children) if (other !== e) parts.push(other);
    const shown = () => parts.filter((e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity === '1').length;
    const free = () => shown() === parts.length && document.documentElement.getAttribute('data-intro') !== 'hide' && document.documentElement.scrollHeight > innerHeight;
    const first = (window.__first = { mode: document.documentElement.getAttribute('data-intro'), shown: shown(), parts: parts.length, tall: document.documentElement.scrollHeight > innerHeight, free: free() ? 0 : -1 });
    let from = 0;
    const tick = () => {
      const now = performance.now();
      from ||= now;
      if (first.free < 0 && free()) first.free = now - from;
      if (first.free < 0 && now - from < 6000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  io.observe(document, { subtree: true, childList: true });
}

const twice = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))));

async function hold(b, site, size) {
  const made = await context(b, size);
  await made.ctx.addInitScript(stilled);
  await made.page.goto(site.url, { waitUntil: 'commit' });
  const held = await waitFor(() => made.page.evaluate(() => (window.__intro?.held.length ?? 0) > 0 && window.__intro.caught).catch(() => false), 8000);
  return { ...made, held: !!held };
}

async function faded(page) {
  await page.evaluate(() => window.__intro?.release()).catch(() => {});
  await waitFor(() => page.evaluate(() => window.__intro.fade > 0 && performance.now() - window.__intro.fade > 1250).catch(() => false), 6000);
}

async function alone(b, site, w, h, scheme) {
  const { ctx, page, held } = await hold(b, site, { w, h, scheme });
  try {
    const ground = GROUND[scheme].match(/\d+/g).map(Number);
    const out = [];
    for (const share of [0.25, 0.5, 0.9]) {
      await page.evaluate((v) => window.__intro?.seek(v), share);
      await twice(page);
      const at = await box(page, '[data-site=logo]');
      const shot = decode(await page.screenshot());
      const seen = { off: 0, on: 0 };
      for (let y = 0; y < shot.h; y++)
        for (let x = 0; x < shot.w; x++) {
          const i = (y * shot.w + x) * shot.n;
          if (shot.px[i] === ground[0] && shot.px[i + 1] === ground[1] && shot.px[i + 2] === ground[2]) continue;
          seen[at && x >= at.x - 2 && x < at.x + at.width + 2 && y >= at.y - 2 && y < at.y + at.height + 2 ? 'on' : 'off']++;
        }
      out.push(seen);
    }
    check(`${scheme} ${w}x${h} at three moments of the drawing no pixel outside the box of the logo differs from the plain ground`, held && out.every((v) => v.off === 0 && v.on > 40), out.map((v) => `${v.off} outside and ${v.on} inside`).join(', '));
  } finally {
    await ctx.close();
  }
}

async function boxed(page) {
  const boxes = [];
  for (const share of [0.25, 0.5, 0.9]) {
    await page.evaluate((v) => window.__intro?.seek(v), share);
    await twice(page);
    boxes.push(await box(page, '[data-site=logo]'));
  }
  const bar = () => page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  const wide = [await bar()];
  await faded(page);
  boxes.push(await box(page, '[data-site=logo]'));
  wide.push(await bar());
  const drift = Math.max(...boxes.flatMap((r) => ['x', 'y', 'width', 'height'].map((k) => Math.abs((r?.[k] ?? 1e6) - (boxes[0]?.[k] ?? 0)))));
  return { drift, wide, told: `a logo at ${boxes.map((r) => (r ? `${r.x} ${r.y}` : 'missing')).join(', ')} with a scroll bar of ${wide.join(' then ')} px` };
}

async function late(b, site, name, script) {
  const { ctx, page } = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  try {
    await ctx.addInitScript(opened);
    await ctx.addInitScript(script);
    await page.goto(site.url, { waitUntil: 'commit' });
    await waitFor(() => page.evaluate(() => (window.__first?.free ?? -1) >= 0).catch(() => false), 7000);
    const first = await page.evaluate(() => window.__first ?? null).catch(() => null);
    check(`${name} the page is hidden at first and visible and free at the latest 1.75 s after the first paint`, first?.mode === 'hide' && first.shown === 0 && first.free > 0 && first.free <= 1750, first ? `${first.shown} of ${first.parts} parts shown at first, free after ${Math.round(first.free)} ms` : 'no page');
  } finally {
    await ctx.close();
  }
}

async function intro(b, site, away) {
  for (const scheme of ['dark', 'light']) for (const [w, h] of [[1440, 900], [390, 664]]) await alone(b, site, w, h, scheme);

  const one = await hold(b, site, { w: 1440, h: 900, scheme: 'dark' });
  try {
    const { page } = one;
    const acts = [['a wheel turn', () => page.mouse.wheel(0, 600)], ...['Space', 'PageDown', 'End', 'ArrowDown'].map((key) => [key, () => page.keyboard.press(key)])];
    const moved = async () => {
      const out = [];
      for (const [, act] of acts) {
        await page.evaluate(() => {
          document.activeElement?.blur?.();
          scrollTo(0, 0);
        });
        await act();
        await page.waitForTimeout(350);
        out.push(await top(page));
      }
      return out;
    };
    await page.mouse.move(300, 60);
    const before = await moved();
    const tabs = [];
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('Tab');
      tabs.push(await page.evaluate(() => document.activeElement?.tagName ?? ''));
    }
    const spot = await boxed(page);
    const fade = await page.evaluate(() => {
      const i = window.__intro;
      return { took: i.clear ? i.clear - i.fade : -1, mid: i.frames.filter((f) => f[1] > 0 && f[2] < 1).length, frames: i.frames.length, early: i.frames.filter((f) => f[2] < 1 && !f[3]).length, plan: i.plan, boxes: [...i.boxes].length, free: i.free, shown: i.shown(), parts: i.parts().length, mode: document.documentElement.getAttribute('data-intro') };
    });
    await page.keyboard.press('Tab');
    const first = await page.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.getAttribute('href') ?? ''}`);
    const after = await moved();
    check('while the logo draws the page does not scroll by a wheel turn or by the keys Space, PageDown, End and ArrowDown, and after the drawing each of those scrolls the page', one.held && before.every((v) => v === 0) && after.every((v) => v > 0), `${acts.map((v) => v[0]).join(', ')} moved the page by ${before.join(', ')} px and then by ${after.join(', ')} px`);
    check(
      'every other part reaches full opacity between 0.3 and 0.45 s after the end of the drawing by a fade of the opacity alone, the lock ends in the same moment, no part changes place or size and the scene waits for the end of the fade',
      fade.took >= 300 && fade.took <= 450 && fade.mid > 0 && fade.early === 0 && fade.parts > 5 && fade.plan.length === fade.parts && new Set(fade.plan).size === 1 && /^opacity 3[4-8]\d$/.test(fade.plan[0]) && fade.free === true && fade.boxes === 1 && fade.shown === fade.parts && fade.mode === null,
      `full after ${Math.round(fade.took)} ms with ${fade.mid} of ${fade.frames} frames in between and the scene asked for in ${fade.early} of those, ${fade.plan.length} transitions of ${[...new Set(fade.plan)].join(' and ') || 'nothing'} ms, ${fade.boxes} sets of boxes, page ${fade.free ? 'free' : 'locked'} at the start of the fade`,
    );
    check('while the logo draws the Tab key reaches no part, and after the fade the first Tab reaches the link to the demo as on main', one.held && tabs.every((v) => v === 'BODY') && first === 'A #space', `${tabs.join(' and ')} while drawing, then ${first}`);

    let wide = { drift: 1e6, wide: [0, 0], told: 'no browser with a scroll bar' };
    let back = null;
    if (engine === 'chromium') {
      const real = await browser([], ['--hide-scrollbars', '--disable-back-forward-cache']);
      try {
        const bars = await hold(real, site, { w: 1440, h: 900, scheme: 'dark' });
        wide = await boxed(bars.page);
        await bars.ctx.close();
        const gone = await hold(real, site, { w: 1440, h: 900, scheme: 'dark' });
        await gone.page.goto(away.url, { waitUntil: 'commit' });
        await gone.page.waitForSelector('[data-site=logo]', { timeout: 8000 }).catch(() => {});
        await gone.page.goBack({ waitUntil: 'commit', timeout: 5000 }).catch(() => {});
        await waitFor(() => gone.page.evaluate(() => !!window.__intro?.back).catch(() => false), 4000);
        back = await gone.page.evaluate(() => window.__intro?.back ?? null).catch(() => null);
        if (back) {
          await gone.page.mouse.move(300, 60);
          await gone.page.mouse.wheel(0, 500);
          await gone.page.waitForTimeout(350);
          back.moved = await top(gone.page);
        }
        await gone.ctx.close();
      } finally {
        await real.close();
      }
      check('the box of the logo is equal within 0.1 px while the logo draws and one second after, also with a scroll bar that has a width', one.held && spot.drift <= 0.1 && wide.drift <= 0.1 && wide.wide.every((v) => v > 0), `${spot.told}, and ${wide.told}`);
      check('after a return from the back and forward cache the whole page is visible at once and scrolls freely', !!back && back.mode === null && back.parts > 5 && back.shown === back.parts && back.moved > 0, back ? `${back.shown} of ${back.parts} parts shown in the first frame, a wheel turn moved the page by ${back.moved} px` : 'the page did not come back from the cache');
    } else console.log('NOTE the scroll bar with a width and the back and forward cache need Chrome and were left out');
  } finally {
    await one.ctx.close();
  }

  if (engine === 'chromium') {
    const two = await hold(b, site, { w: 390, h: 664, scheme: 'dark' });
    try {
      const cdp = await two.ctx.newCDPSession(two.page);
      const pull = async () => {
        await two.page.evaluate(() => scrollTo(0, 0));
        await touchDrag(two.page, cdp, 195, 330, 195, 110);
        await two.page.waitForTimeout(400);
        return top(two.page);
      };
      const before = await pull();
      await faded(two.page);
      const after = await pull();
      check('at 390x664 a touch drag does not scroll the page while the logo draws, and the same drag scrolls the page after the drawing', two.held && before === 0 && after > 0, `${before} px and then ${after} px`);
    } finally {
      await two.ctx.close();
    }
  }

  for (const [name, size, hash] of [['with reduced motion', { reduced: true }, ''], ['with #faq in the address', {}, '#faq']]) {
    const { ctx, page } = await context(b, { w: 1440, h: 900, scheme: 'dark', ...size });
    try {
      await ctx.addInitScript(opened);
      await page.goto(`${site.url}${hash}`);
      await waitFor(() => page.evaluate(() => !!window.__first).catch(() => false), 8000);
      await twice(page);
      const first = await page.evaluate(() => ({ ...(window.__first ?? {}), faq: document.getElementById('faq')?.getBoundingClientRect().top ?? -1, high: innerHeight }));
      const from = await top(page);
      await page.mouse.move(300, 60);
      await page.mouse.wheel(0, hash ? -300 : 300);
      await page.waitForTimeout(350);
      const to = await top(page);
      const open = first.mode === null && first.parts > 5 && first.shown === first.parts && first.tall && from !== to;
      if (hash) check(`${name} the whole page is visible at the first paint, scrolls freely and has the FAQ in view`, open && first.faq >= 0 && first.faq < first.high, `${first.shown} of ${first.parts} parts shown, FAQ at ${Math.round(first.faq)} px of ${first.high}, a wheel turn moved the page from ${from} to ${to} px`);
      else check(`${name} the whole page is visible at the first paint and scrolls freely`, open, `${first.shown} of ${first.parts} parts shown, a wheel turn moved the page from ${from} to ${to} px`);
    } finally {
      await ctx.close();
    }
  }

  const round = await context(b, { w: 1440, h: 900, scheme: 'dark' });
  try {
    await round.ctx.addInitScript(opened);
    await round.page.goto(site.url);
    await ready(round.page);
    await round.page.goto(away.url);
    await round.page.waitForSelector('[data-site=logo]');
    await round.page.goBack();
    await waitFor(() => round.page.evaluate(() => !!window.__first).catch(() => false), 8000);
    await twice(round.page);
    const first = await round.page.evaluate(() => ({ ...(window.__first ?? {}), kind: performance.getEntriesByType('navigation')[0]?.type ?? '' }));
    check('after a return by the back button without the cache the whole page is visible at the first paint', first.kind === 'back_forward' && first.mode === null && first.parts > 5 && first.shown === first.parts && first.tall, `${first.kind} load with ${first.shown} of ${first.parts} parts shown`);
  } finally {
    await round.ctx.close();
  }

  await late(b, site, 'with the end event of the drawing lost', () => {
    for (const name of ['animationend', 'animationcancel']) window.addEventListener(name, (e) => e.stopImmediatePropagation(), true);
  });
  await late(b, site, 'with a drawing that never starts', () => {
    const add = () => {
      const style = document.createElement('style');
      style.textContent = '[data-site=logo] * { animation: none !important; }';
      document.documentElement.append(style);
    };
    if (document.documentElement) add();
    else new MutationObserver((_, io) => document.documentElement && (io.disconnect(), add())).observe(document, { childList: true });
  });

  const again = await hold(b, site, { w: 1440, h: 900, scheme: 'dark' });
  try {
    const { page } = again;
    await faded(page);
    await page.evaluate(() => scrollTo(0, 1500));
    await page.waitForTimeout(300);
    const from = await top(page);
    await page.reload({ waitUntil: 'commit' });
    const held = await waitFor(() => page.evaluate(() => (window.__intro?.held.length ?? 0) > 0).catch(() => false), 8000);
    await page.waitForTimeout(600);
    const during = { y: await top(page), mode: await page.evaluate(() => document.documentElement.getAttribute('data-intro')), logo: await box(page, '[data-site=logo]') };
    await faded(page);
    const rest = await top(page);
    check('after a reload at a scrolled place the logo draws alone at the top of the page and the page stays at the top', !!held && from > 1000 && during.mode === 'hide' && during.y === 0 && inside(during.logo, 1440, 900) && rest === 0, `reload at ${from} px, ${during.y} px while drawing with the logo at ${span(during.logo)}, ${rest} px after`);
  } finally {
    await again.ctx.close();
  }
}

function counted() {
  const names = TABLE.map((r) => r.name);
  const pair = (v) => Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n)) && v[0] >= 0 && v[1] >= 1 && v[0] <= v[1];
  const spent = (r) => Array.isArray(r.tokens) && r.tokens.length === 2 && Number.isInteger(r.tokens[0]) && r.tokens[0] > 0 && r.tokens[0] < 1000 * MEASURED.jobs && r.tokens[1] === 0;
  const guessed = TABLE.filter((r) => r.guess);
  check('web/src/tested.json has the count of jobs, the tokens of the first sessions and one row per agent with a typed name once, each row with two counts of details out of six per job and the tokens handed over with agent-ctx and none without, and the estimated rows last', Object.keys(MEASURED).sort().join() === 'jobs,rows,sources,tokens' && Number.isInteger(MEASURED.jobs) && MEASURED.jobs > 0 && Number.isInteger(MEASURED.tokens) && TABLE.every((r) => r.tokens?.[0] < MEASURED.tokens) && TABLE.length > guessed.length && names.every((n) => NAMES.includes(n)) && new Set(names).size === names.length && TABLE.every((r, i) => spent(r) && Object.keys(r).filter((k) => k !== 'guess').sort().join() === 'name,tokens,with,without' && pair(r.with) && pair(r.without) && r.with[1] === 6 * MEASURED.jobs && r.without[1] === 6 * MEASURED.jobs && (r.guess ? r.guess === true && i >= TABLE.length - guessed.length : !('guess' in r))), `${TABLE.length} rows${names.length ? `, ${TABLE.map((r) => `${r.name}${r.guess ? ' estimated' : ''} with ${r.tokens?.join(' and ')} tokens`).join(', ')}` : ''}`);
  const setups = MEASURED.sources ?? [];
  const doc = fs.readFileSync(path.join(web, '..', 'docs', 'measured.md'), 'utf8');
  const said = (v, shown) => (v === null ? 'no task finished' : shown(v));
  check('web/src/tested.json has the three setups of the test with a killed first session, each with no dollars and with 25 points from 0 tokens and 0 tasks to the totals in the table row of docs/measured.md', setups.map((s) => s.name).join() === 'agent-ctx,CLAUDE.md,Rereading the code' && setups.every((s) => !('dollars' in s) && s.points?.length === 25 && s.points[0].join() === '0,0' && s.points[24][1] === s.finished[0] && doc.includes(`| ${s.name} | ${s.finished.join(' of ')} | ${said(s.tokens, (v) => v.toLocaleString('en-US'))} | ${s.seconds.toFixed(1)} | ${s.efficiency.toFixed(1)} | ${s.points[24][0].toLocaleString('en-US')} |\n`)), `${setups.length} setups`);
}

async function tabled(b, site, w, h, scheme) {
  const tag = `${scheme} ${w}x${h} table`;
  const bare = w < SQUARED;
  const { ctx, page } = await context(b, { w, h, scheme });
  try {
    await ctx.addInitScript(() => {
      const seen = (window.__table = { rows: 0, early: 0, tall: [] });
      new MutationObserver(() => {
        const table = document.querySelector('[data-site=tested] table');
        if (!table) return;
        const tall = Math.round(table.getBoundingClientRect().height * 100) / 100;
        if (!seen.tall.includes(tall)) seen.tall.push(tall);
        if (!document.documentElement.hasAttribute('data-intro')) return;
        seen.rows = Math.max(seen.rows, table.querySelectorAll('tbody tr').length);
        seen.early = Math.max(seen.early, table.querySelectorAll('img').length);
      }).observe(document, { subtree: true, childList: true });
    });
    await page.goto(site.url);
    await ready(page);
    await page.evaluate(() => document.fonts.ready.then(() => document.querySelector('[data-site=tested]')?.scrollIntoView({ block: 'center' })));
    await settle(page);
    await waitFor(
      () =>
        page.evaluate(() => {
          const marks = [...document.querySelectorAll('[data-site=tested] img')];
          return marks.length > 0 && marks.every((i) => i.complete && i.naturalWidth > 0);
        }),
      8000,
    );
    await page.mouse.move(2, 2);
    await page.waitForTimeout(250);
    const t = await page.evaluate(() => {
      const part = document.querySelector('[data-site=tested]');
      const faq = document.querySelector('[data-site=faq]');
      const demo = document.querySelector('[data-site=demo]');
      const table = part?.querySelector('table');
      const h2 = part?.querySelector(':scope > h2');
      const ask = faq?.querySelector(':scope > h2');
      const first = faq?.querySelector(':scope > div');
      if (!part || !faq || !demo || !table || !h2 || !ask || !first) return null;
      const at = (e) => {
        const r = e.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
      };
      const run = (node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        return { left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)), lines: new Set(rects.map((r) => Math.round(r.top))).size };
      };
      const tone = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const out = getComputedStyle(probe).color;
        probe.remove();
        return out;
      };
      const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
      const CLEAR = 'rgba(0, 0, 0, 0)';
      const tokens = Object.fromEntries(['foreground', 'muted-foreground', 'border', 'background', 'input', 'agent-1', 'rule', 'muted', 'secondary', 'accent', 'ring', 'destructive'].map((name) => [name, tone(`var(--${name})`)]));
      const line = (e, side) => `${getComputedStyle(e)[`border${side}Width`]} ${getComputedStyle(e)[`border${side}Style`]} ${getComputedStyle(e)[`border${side}Color`]}`;
      const shown = (e) => !e.closest('.sr-only') && e.checkVisibility({ visibilityProperty: true });
      const flat = (e) => getComputedStyle(e).backgroundColor === CLEAR && getComputedStyle(e).backgroundImage === 'none' && getComputedStyle(e).boxShadow === 'none';
      const edged = (e) => SIDES.filter((s) => parseFloat(getComputedStyle(e)[`border${s}Width`]) > 0).length;
      const cut = (e) => e.scrollWidth > e.clientWidth + 1;
      const words = [];
      const quiet = [];
      const inks = [];
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const said = node.textContent.trim();
        if (!said) continue;
        const seen = shown(node.parentElement);
        const list = seen ? words : quiet;
        const cell = node.parentElement.closest('h2, th, td, caption') ?? node.parentElement;
        if (list.at(-1)?.cell === cell) list.at(-1).text += node.textContent;
        else list.push({ cell, text: node.textContent });
        if (seen) inks.push({ said, ink: getComputedStyle(node.parentElement).color, ...run(node) });
      }
      const told = (list) => list.map((v) => v.text.replace(/\s+/g, ' ').trim());
      const used = new Set();
      for (const e of [part, ...part.querySelectorAll('*')]) {
        if (e.tagName === 'IMG' || !e.checkVisibility()) continue;
        const cs = getComputedStyle(e);
        if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) used.add(cs.color);
        if (cs.backgroundColor !== CLEAR) used.add(cs.backgroundColor);
        for (const s of SIDES) if (parseFloat(cs[`border${s}Width`]) > 0) used.add(cs[`border${s}Color`]);
      }
      const kind = (e) => {
        const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        const round = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].every((c) => cs[`border${c}Radius`] === '50%');
        if (Math.abs(r.width - r.height) > 0.1 || r.width < 4 || r.width > 10 || (!round && parseFloat(cs.borderTopLeftRadius) > 0)) return 'odd';
        const form = round ? 'round ' : '';
        if (cs.backgroundColor === tokens.foreground) return `${form}filled`;
        return cs.backgroundColor === CLEAR && edged(e) === 4 && SIDES.every((s) => line(e, s) === line(e, 'Top')) && cs.borderTopWidth === '1px' ? `${form}outlined` : 'odd';
      };
      const rows = [...table.querySelectorAll('tbody tr')].map((tr) => {
        const head = tr.querySelector('th[scope=row]');
        const label = [...(head?.childNodes ?? [])].find((n) => n.nodeType === 3 && n.textContent.trim());
        const mark = head?.querySelector('[data-site=mark]');
        const img = mark?.querySelector('img');
        const probe = document.createElement('span');
        probe.style.cssText = 'display:inline-block;width:0;height:1cap;vertical-align:baseline';
        head?.append(probe);
        const cap = probe.getBoundingClientRect();
        probe.remove();
        const cells = [...tr.querySelectorAll('td')].map((td) => {
          const count = td.querySelector('[data-site=share] .num');
          const sum = td.querySelector('[data-site=tokens]');
          const plain = sum?.cloneNode(true);
          for (const e of plain?.querySelectorAll('.sr-only') ?? []) e.remove();
          const jobs = [...td.querySelectorAll('[data-site=job]')];
          const seen = jobs.filter((j) => j.checkVisibility()).map(kind);
          const lead = count ?? sum;
          return { text: count?.textContent ?? '', tokens: plain?.textContent ?? '', mono: !!lead && [count, sum].every((e) => !e || /mono/i.test(getComputedStyle(e).fontFamily)), edge: lead ? run(lead) : { left: 0, right: 0, lines: 0 }, tail: sum ? run(sum) : { left: 0, right: 0, lines: 0 }, start: jobs[0]?.getBoundingClientRect().left ?? 0, filled: seen.filter((v) => v.endsWith('filled')).length, outlined: seen.filter((v) => v.endsWith('outlined')).length, round: seen.filter((v) => v.startsWith('round')).length, odd: seen.filter((v) => v === 'odd').length, hushed: jobs.length > 0 && jobs.every((j) => j.closest('[aria-hidden=true]')), cut: cut(td) };
        });
        return { name: label?.textContent.trim() ?? '', label: label ? run(label) : { left: 0, right: 0, lines: 0 }, src: img?.currentSrc ?? '', loaded: !!img && img.complete && img.naturalWidth > 0, mark: mark ? at(mark) : null, cap: cap.height, base: cap.bottom, cells, box: at(tr), top: line(tr, 'Top'), bottom: line(tr, 'Bottom'), flat: [tr, ...tr.children].every(flat), plain: [...tr.children].every((e) => edged(e) === 0), cut: !!head && cut(head), face: head ? getComputedStyle(head).fontFamily : '', size: head ? parseFloat(getComputedStyle(head).fontSize) : 0, lead: head ? parseFloat(getComputedStyle(head).lineHeight) : 0 };
      });
      const top = table.querySelector('thead tr');
      const heads = [...(top?.children ?? [])].map((th) => ({ tag: th.tagName, text: th.textContent.trim(), scope: th.getAttribute('scope'), seen: shown(th) && !th.querySelector('.sr-only'), family: getComputedStyle(th).fontFamily, size: parseFloat(getComputedStyle(th).fontSize), ink: getComputedStyle(th).color, box: at(th), edge: th.textContent.trim() && !th.querySelector('.sr-only') ? run(th) : { left: 0, right: 0, lines: 0 }, cut: cut(th) }));
      const tiny = document.querySelector('[data-site=demo] [data-label=plate]');
      const caption = table.querySelector('caption');
      const all = [part, ...part.querySelectorAll('*')];
      const second = faq.querySelectorAll('h3')[2];
      return {
        order: [...document.querySelector('main').children].map((e) => e.dataset.site ?? e.tagName),
        part: at(part),
        faq: at(faq),
        demo: at(demo),
        table: at(table),
        air: [getComputedStyle(part).paddingTop, getComputedStyle(faq).paddingTop],
        gap: [at(table).top - at(h2).bottom, at(first).top - at(ask).bottom],
        heading: h2.textContent.trim(),
        level: part.firstElementChild === h2 && h2.nextElementSibling === table && part.children.length === 2,
        caption: caption?.textContent.trim() ?? '',
        hidden: !!caption && !shown(caption),
        heads,
        topped: !!top && edged(top) === 0 && [top, ...top.children].every((e) => flat(e) && edged(e) === 0),
        rows,
        words: told(words),
        quiet: told(quiet),
        inks,
        used: [...used],
        tokens,
        ground: getComputedStyle(document.body).backgroundColor,
        face: getComputedStyle(document.body).fontFamily,
        size: parseFloat(getComputedStyle(first.querySelector('h3')).fontSize),
        rule: line(first, 'Top'),
        boxed: edged(table) + edged(part),
        filled: !flat(table) || !flat(part),
        label: tiny ? { family: getComputedStyle(tiny).fontFamily, ink: getComputedStyle(tiny).color } : null,
        moving: part.getAnimations({ subtree: true }).length + all.filter((e) => getComputedStyle(e).animationName !== 'none' || getComputedStyle(e).transitionDuration.split(',').some((v) => parseFloat(v) > 0) || !['auto', 'default'].includes(getComputedStyle(e).cursor)).length,
        answer: second ? [second.textContent.trim(), second.nextElementSibling?.textContent.trim() ?? ''] : ['', ''],
        seen: window.__table ?? { rows: 0, early: -1, tall: [] },
        marks: part.querySelectorAll('img').length,
      };
    });
    const say = (name, ok, detail) => check(`${tag} ${name}`, !!t && ok(), t ? detail() : 'no section with a table');
    const even = (a, z) => Math.abs(a - z) <= 0.5;
    const px = (v) => `${Math.round(v * 10) / 10}`;
    const want = TABLE.map((r) => [r.name, parts(r, 0).join(''), parts(r, 1).join('')]);
    say(
      'the section of the table stands after the demo and before the FAQ, in the column of the FAQ with the same width and the same air above',
      () => t.order.join() === 'column,wall,demo,tested,graph,faq' && t.part.top >= t.demo.bottom - 0.5 && t.faq.top >= t.part.bottom - 0.5 && even(t.part.left, t.faq.left) && even(t.part.width, t.faq.width) && t.air[0] === t.air[1] && t.level && t.heading === HEADING && even(t.gap[0], t.gap[1]),
      () => `parts ${t.order.join(' ')}, the section from ${px(t.part.top - t.demo.bottom)} px under the demo to ${px(t.faq.top - t.part.bottom)} px over the FAQ, ${px(t.part.width)} px wide for ${px(t.faq.width)} px, ${t.air.join(' and ')} of air above, ${t.gap.map(px).join(' and ')} px under the two headings`,
    );
    say(
      'the table has one row per row of web/src/tested.json in the order of that file, with the name, the two shares and the two counts of tokens of that row, and a tilde before each estimate',
      () => want.length > 0 && t.rows.length === want.length && t.rows.every((r, i) => [r.name, ...r.cells.flatMap((c) => [c.text, c.tokens])].join('|') === [TABLE[i].name, ...parts(TABLE[i], 0), ...parts(TABLE[i], 1)].join('|')),
      () => t.rows.map((r) => [r.name, ...r.cells.flatMap((c) => [c.text, c.tokens])].filter(Boolean).join(' ')).join(', ') || 'no row',
    );
    const ground = GROUND[scheme].match(/\d+/g).map(Number);
    const held = await page.evaluate(() => scrollY);
    const inks = [];
    for (const [i, r] of (t?.rows ?? []).entries()) {
      if (!r.mark) {
        inks.push(0);
        continue;
      }
      const shot = decode(await page.locator('[data-site=tested] tbody tr').nth(i).locator('[data-site=mark]').screenshot({ timeout: 5000 }));
      let n = 0;
      for (let k = 0; k < shot.w * shot.h; k++) if ([0, 1, 2].some((c) => Math.abs(shot.px[k * shot.n + c] - ground[c]) > 24)) n++;
      inks.push(n);
    }
    await page.evaluate((y) => scrollTo(0, y), held);
    const big = w >= 1024 ? 28 : 24;
    const marks = (t?.rows ?? []).map((r, i) => {
      const file = worn(r.src);
      const ink = inks[i];
      const long = r.mark ? Math.max(r.mark.width, r.mark.height) : 0;
      const off = r.mark ? [long - big, (r.mark.top + r.mark.bottom) / 2 - (r.base - r.cap / 2)] : [0, 0];
      return { name: r.name, file, ink, off, ok: WEARS[r.name] ? r.loaded && !!r.mark && right(r.name, file, scheme) && off.every((v) => Math.abs(v) <= 0.6) && r.mark.right <= r.label.left && r.mark.width > 4 && ink >= 8 : !r.mark && !r.src };
    });
    say(
      `the mark of the first sentence stands in front of each name in the file of the theme, loaded and drawn ${big} px on the longer side around the middle of the capital height, and a name with no mark in the first sentence has letters alone`,
      () => marks.length > 0 && marks.length === TABLE.length && marks.every((m) => m.ok) && marks.some((m) => m.file),
      () => marks.map((m) => `${m.name} ${m.file ? `${m.file} with ${m.ink} drawn pixels, ${m.off.map(px).join(' and ')} px off the size and the middle of the capitals` : 'with no mark'}`).join(', ') || 'no row',
    );
    const squares = (t?.rows ?? []).flatMap((r, i) => r.cells.map((c, k) => ({ ...c, guess: !!TABLE[i]?.guess, due: (k ? TABLE[i]?.without : TABLE[i]?.with) ?? [-1, -1], said: TABLE[i] ? parts(TABLE[i], k)[0] : '' })));
    if (bare) say('no square is shown at this width and every count stays', () => squares.length === 2 * TABLE.length && squares.length > 0 && squares.every((c) => c.filled + c.outlined + c.odd === 0 && c.text === c.said), () => `${squares.reduce((a, c) => a + c.filled + c.outlined + c.odd, 0)} squares in ${squares.length} cells, counts ${squares.map((c) => c.text).join(', ')}`);
    else say('the filled marks and the outlined marks of each cell equal the numbers of the file, squares for a measured row and round dots for an estimated row, and are hidden from screen readers', () => squares.length === 2 * TABLE.length && squares.length > 0 && squares.every((c) => c.filled === c.due[0] && c.outlined === c.due[1] - c.due[0] && c.odd === 0 && c.round === (c.guess ? c.due[1] : 0) && c.hushed), () => squares.map((c) => `${c.filled} filled and ${c.outlined} outlined${c.round ? `, ${c.round} of them round,` : ''}${c.odd ? ` and ${c.odd} of another form` : ''} for ${c.text}`).join(', ') || 'no cell');
    say(
      'the visible words of the section are the heading, the one line with the memory in context, the two heads, the names, the shares and the tokens, and nothing else, and screen readers hear about in place of each tilde',
      () => want.length > 0 && t.words.join('|') === [HEADING, CAPTION, ...HEADS, ...want.flat()].join('|') && t.quiet.join('|') === ['Agent', ...TABLE.flatMap((r) => [0, 1].map((k) => parts(r, k).filter((v) => v.startsWith('~')).map(() => 'about').join(' ')).filter(Boolean))].join('|'),
      () => `visible ${t.words.join(' | ')}, hidden ${t.quiet.join(' | ')}`,
    );
    const o = await across(page, w);
    say(
      'no part of the table is cut or wider than the column, the caption is on at most two lines, every name and every head is on one line and the page has no side scroll',
      () => o.ok && t.rows.length > 0 && t.table.width <= t.part.width + 0.5 && t.inks.every((v) => v.left >= t.part.left - 0.5 && v.right <= t.part.right + 0.5 && (v.said === HEADING || (v.said === CAPTION ? v.lines <= 2 : v.lines === 1))) && t.heads.every((v) => !v.cut && (!v.seen || v.edge.lines === 1)) && t.rows.every((r) => !r.cut && r.label.lines === 1 && r.cells.every((c) => !c.cut) && r.label.right + 6 <= (bare || !r.cells[0].start ? r.cells[0].edge.left : r.cells[0].start)),
      () => `table ${px(t.table.width)} px in ${px(t.part.width)} px, ${t.inks.filter((v) => v.said !== HEADING && v.lines !== 1).map((v) => `${v.said} on ${v.lines} lines`).join(', ') || 'no text on two lines'}, ${[...t.heads, ...t.rows, ...t.rows.flatMap((r) => r.cells)].filter((v) => v.cut).length} cut cells, at least ${px(Math.min(...t.rows.map((r) => (bare || !r.cells[0].start ? r.cells[0].edge.left : r.cells[0].start) - r.label.right)))} px from a name to the first count, ${o.text}`,
    );
    const lum = (text) => {
      const [r, g, b] = text.match(/[\d.]+/g).slice(0, 3).map((v) => Number(v) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, z) => (Math.max(lum(a), lum(z)) + 0.05) / (Math.min(lum(a), lum(z)) + 0.05);
    const low = t ? Math.min(...t.inks.map((v) => ratio(v.ink, t.ground))) : 0;
    const named = (c) => Object.keys(t.tokens).find((k) => t.tokens[k] === c);
    say(
      'each text of the table has a contrast of at least 4.5 to 1 and every colour of the section is a token of the page',
      () => want.length > 0 && t.words.length === 4 + 3 * want.length && t.inks.length >= t.words.length && low >= 4.5 && t.used.length > 1 && t.used.every(named),
      () => `${t.words.length} texts, the lowest at ${low.toFixed(1)} to 1, colours ${t.used.map((c) => named(c) ?? c).join(', ')}`,
    );
    say(
      'the table has a caption in view with the tokens of memory in context, a head row with a hidden head for the names and one row head per row',
      () => want.length > 0 && t.caption === CAPTION && !t.hidden && t.heads.length === 3 && t.heads.every((v) => v.tag === 'TH' && v.scope === 'col') && t.heads[0].text === 'Agent' && !t.heads[0].seen && t.heads.slice(1).every((v, i) => v.seen && v.text === HEADS[i]) && t.rows.length === want.length && t.rows.every((r) => r.name && r.cells.length === 2),
      () => `caption ${t.caption || 'missing'}${t.hidden ? ' hidden' : ''}, heads ${t.heads.map((v) => `${v.text}${v.seen ? '' : ' hidden'}`).join(', ')}, ${t.rows.filter((r) => r.name).length} row heads`,
    );
    say(
      'every row is two lines of one height, with a top line of 1 px in the border colour as in the FAQ, the last row has the same line below, and the table has no box and no fill',
      () => t.rows.length > 0 && t.rule === `1px solid ${t.tokens.border}` && t.rows.every((r, i) => r.top === t.rule && (i === t.rows.length - 1 ? r.bottom === t.rule : r.bottom.startsWith('0px')) && r.flat && r.plain && even(r.box.height, t.rows[0].box.height) && r.box.height > 2 * r.lead && r.box.height < 3 * r.lead) && t.topped && !t.boxed && !t.filled,
      () => `top lines ${[...new Set(t.rows.map((r) => r.top))].join(' | ')}, ${t.rows.at(-1)?.bottom} under the last row, rows of ${[...new Set(t.rows.map((r) => px(r.box.height)))].join(' and ')} px with a line height of ${px(t.rows[0]?.lead ?? 0)} px, ${t.boxed} lines around the table`,
    );
    say(
      'the two count columns have one width and end at the right edge of the column, the counts of each column share one right edge with the head and the names share one left edge',
      () => t.heads.length === 3 && t.rows.length > 0 && even(t.heads[1].box.width, t.heads[2].box.width) && even(t.heads[1].box.right, t.heads[2].box.left) && even(t.heads[2].box.right, t.part.right) && [0, 1].every((k) => t.rows.every((r) => even(r.cells[k].edge.right, t.heads[k + 1].edge.right) && even(r.cells[k].tail.right, t.heads[k + 1].edge.right) && (bare || !r.cells[k].start || even(r.cells[k].start, t.rows[0].cells[k].start)))) && t.rows.every((r) => even(r.label.left, t.rows[0].label.left)),
      () => `columns of ${t.heads.slice(1).map((v) => px(v.box.width)).join(' and ')} px, the second ends ${px(t.part.right - (t.heads[2]?.box.right ?? 0))} px before the edge, counts end at ${[0, 1].map((k) => [...new Set(t.rows.map((r) => px(r.cells[k].edge.right)))].join(' or ')).join(' and ')} px under heads that end at ${t.heads.slice(1).map((v) => px(v.edge.right)).join(' and ')} px, names start at ${[...new Set(t.rows.map((r) => px(r.label.left)))].join(' or ')} px`,
    );
    say(
      'the heads are in the mono face and the colour of the label under the stack of the picture in lower case at 11 px or more, each count is in the mono face with the class num and each name in the text face of the page at the size of the FAQ',
      () => !!t.label && t.heads.length === 3 && t.rows.length > 0 && t.heads.slice(1).every((v) => /mono/i.test(v.family) && v.ink === t.label.ink && v.text === v.text.toLowerCase() && v.size >= 11) && t.rows.every((r) => r.face === t.face && even(r.size, t.size) && r.cells.every((c) => c.mono)),
      () => `heads in ${[...new Set(t.heads.slice(1).map((v) => `${v.family.split(',')[0]} at ${px(v.size)} px in ${v.ink}`))].join(' | ')} for labels in ${t.label ? `${t.label.family.split(',')[0]} in ${t.label.ink}` : 'no label'}, names in ${[...new Set(t.rows.map((r) => `${r.face.split(',')[0]} at ${px(r.size)} px`))].join(' | ')} for ${px(t.size)} px in the FAQ, ${t.rows.flatMap((r) => r.cells).filter((c) => c.mono).length} counts in a mono face`,
    );
    let changed = -1;
    if (t && t.rows.length) {
      const clip = { x: Math.floor(t.table.left), y: Math.floor(t.table.top), width: Math.ceil(t.table.width), height: Math.ceil(t.table.height) };
      const calm = decode(await page.screenshot({ clip }));
      const row = t.rows[Math.min(2, t.rows.length - 1)];
      await page.mouse.move(row.label.left + 20, row.box.top + row.box.height / 2);
      await page.waitForTimeout(300);
      const over = decode(await page.screenshot({ clip }));
      await page.mouse.move(2, 2);
      changed = 0;
      for (let i = 0; i < calm.px.length; i++) if (calm.px[i] !== over.px[i]) changed++;
    }
    say('nothing in the table has an animation or a transition and a pointer over a row changes no pixel', () => t.moving === 0 && changed === 0, () => `${t.moving} parts with an animation, a transition or a pointer cursor, ${changed} changed bytes of the picture under a pointer`);
    const due = TABLE.filter((r) => WEARS[r.name]).length;
    say(
      'no mark of the table is in the page before the page is at rest and the table keeps one height when the marks arrive',
      () => want.length > 0 && t.seen.rows === want.length && t.seen.early === 0 && t.seen.tall.length === 1 && t.marks === due,
      () => `${t.seen.rows} rows and ${t.seen.early} marks while the intro lasts, ${t.marks} of ${due} marks at rest, table heights of ${t.seen.tall.join(' and ')} px`,
    );
    say('the third answer of the FAQ is the plain list of agents', () => t.answer[0] === ASKED && t.answer[1] === ANSWER, () => `${t.answer[0]} ${t.answer[1].slice(0, 80)}`);
    const axe = await new AxeBuilder({ page }).analyze();
    const hits = axe.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')}`));
    say('the page with the table has no accessibility violation', () => want.length > 0 && t.rows.length === want.length && !hits.length, () => hits.slice(0, 4).join(' | '));
  } finally {
    await ctx.close();
  }
}

function sourced() {
  const whole = (n) => Number.isInteger(n) && n >= 0;
  const names = SOURCES.map((s) => s.name);
  const sound = (s) =>
    typeof s.name === 'string' && s.name.length > 0 && Array.isArray(s.finished) && s.finished.length === 2 && s.finished.every(whole) && s.finished[0] <= s.finished[1] && Array.isArray(s.points) && s.points.length === 25 && s.points.length === s.finished[1] + 1 && s.points[0].join() === '0,0' && s.points.every((p, k) => p.length === 2 && whole(p[0]) && whole(p[1]) && (!k || (p[0] > s.points[k - 1][0] && [0, 1].includes(p[1] - s.points[k - 1][1])))) && s.points.at(-1)[1] === s.finished[0] && (s.tokens === null ? s.finished[0] === 0 && s.efficiency === 0 : whole(s.tokens) && s.tokens > 0 && s.finished[0] > 0 && Math.abs(s.efficiency - 1e6 / s.tokens) <= 0.06);
  check('web/src/tested.json has three sources with agent-ctx first, each with a name once, 25 points from 0 tokens and 0 tasks with rising tokens and a count that rises by one task at most and ends at the finished count, and an efficiency that equals the finished tasks per million tokens', SOURCES.length === 3 && names[0] === 'agent-ctx' && new Set(names).size === 3 && SOURCES.every(sound), SOURCES.map((s) => `${s.name} with ${s.points?.length} points and ${s.finished?.join(' of ')} tasks`).join(', ') || 'no source');
}

const plotted = (page) =>
  page.evaluate(() => {
    const part = document.querySelector('[data-site=graph]');
    const plot = part?.querySelector('[data-site=plot]');
    const faq = document.querySelector('[data-site=faq]');
    const table = document.querySelector('[data-site=tested]');
    const h2 = part?.querySelector(':scope > h2');
    if (!part || !plot || !faq || !table || !h2) return null;
    const at = (e) => {
      const r = e.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    };
    const tone = (value) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      document.body.append(probe);
      const out = getComputedStyle(probe).color;
      probe.remove();
      return out;
    };
    const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
    const CLEAR = 'rgba(0, 0, 0, 0)';
    const tokens = Object.fromEntries(['foreground', 'muted-foreground', 'border', 'background', 'input', 'agent-1', 'rule', 'save', 'live', 'muted', 'secondary', 'accent', 'ring', 'destructive'].map((name) => [name, tone(`var(--${name})`)]));
    const shown = (e) => !e.closest('.sr-only') && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const texts = [];
    const loose = [];
    const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      const said = node.textContent.trim();
      if (!said || el.closest('style, [data-site=name]') || !shown(el)) continue;
      if (!el.closest('[data-site=plot]')) {
        loose.push(`${el.closest('h2') ? 'H2' : el.tagName} ${said}`);
        continue;
      }
      const drawn = el instanceof SVGElement;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = drawn ? el.getBoundingClientRect() : range.getBoundingClientRect();
      const cs = getComputedStyle(el);
      texts.push({ said, ink: drawn ? cs.fill : cs.color, family: cs.fontFamily, figures: cs.fontVariantNumeric, size: parseFloat(cs.fontSize), left: r.left, right: r.right, top: r.top, bottom: r.bottom, name: el.closest('[data-site=name]')?.getAttribute('data-line') ?? null, readout: !!el.closest('[data-site=readout]') });
    }
    for (const el of plot.querySelectorAll('[data-site=name]')) {
      const rows = [...el.querySelectorAll('tspan')].map((row) => row.textContent.trim());
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      texts.push({ said: rows.length ? rows.join(' ') : el.textContent.trim(), ink: cs.fill, family: cs.fontFamily, figures: cs.fontVariantNumeric, size: parseFloat(cs.fontSize), left: r.left, right: r.right, top: r.top, bottom: r.bottom, name: el.getAttribute('data-line'), readout: false });
    }
    const ids = [...new Set([...plot.querySelectorAll('[data-site=point]')].map((e) => e.dataset.line))].sort();
    const lines = ids.map((line) => {
      const marks = [...plot.querySelectorAll(`[data-site=point][data-line="${line}"]`)]
        .sort((a, z) => a.dataset.at - z.dataset.at)
        .map((e) => {
          const r = e.getBoundingClientRect();
          return { at: Number(e.dataset.at), x: r.left + r.width / 2, y: r.top + r.height / 2, r: e.r.baseVal.value, fill: getComputedStyle(e).fill };
        });
      const path = plot.querySelector(`[data-site=curve][data-line="${line}"]`);
      const cs = path ? getComputedStyle(path) : null;
      const curve = [];
      if (path) {
        const m = path.getScreenCTM();
        const n = path.getTotalLength();
        for (let i = 0; i <= 900; i++) {
          const p = path.getPointAtLength((n * i) / 900);
          curve.push([m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f]);
        }
      }
      return { marks, curve, stroke: cs?.stroke ?? '', weight: parseFloat(cs?.strokeWidth ?? '0'), dash: cs?.strokeDasharray ?? '', fill: cs?.fill ?? '' };
    });
    const used = new Set();
    for (const e of plot.querySelectorAll('*')) {
      if (e.closest('defs, style, .sr-only') || !e.checkVisibility()) continue;
      const cs = getComputedStyle(e);
      if (e instanceof SVGGeometryElement || e instanceof SVGTextContentElement) {
        if (cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0 && !(e instanceof SVGTextContentElement)) used.add(cs.stroke);
        if (cs.fill !== 'none' && cs.fill !== CLEAR && (e instanceof SVGTextContentElement ? e.textContent.trim() : !e.matches('path, line'))) used.add(cs.fill);
      } else if (!(e instanceof SVGElement)) {
        if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) used.add(cs.color);
        if (cs.backgroundColor !== CLEAR) used.add(cs.backgroundColor);
      }
    }
    const frames = [part, plot, ...plot.querySelectorAll('div, span, output, svg')];
    const boxed = frames.filter((e) => {
      const cs = getComputedStyle(e);
      return SIDES.some((s) => parseFloat(cs[`border${s}Width`]) > 0) || cs.backgroundColor !== CLEAR || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' || cs.filter !== 'none';
    }).length;
    const quiet = part.querySelector('table');
    const all = [part, ...part.querySelectorAll('*')];
    return {
      order: [...document.querySelector('main').children].map((e) => e.dataset.site ?? e.tagName),
      part: at(part),
      plot: at(plot),
      faq: at(faq),
      table: at(table),
      air: [getComputedStyle(part).paddingTop, getComputedStyle(faq).paddingTop],
      heading: h2.textContent.trim(),
      heads: part.querySelectorAll('h1, h2, h3, h4, h5, h6').length,
      first: part.firstElementChild === h2,
      loose,
      stray: [...part.querySelectorAll('p, small, caption, figcaption, legend, [data-slot=chart-legend], .recharts-legend-wrapper, .recharts-tooltip-wrapper')].filter(shown).length,
      texts,
      lines,
      used: [...used],
      tokens,
      ground: getComputedStyle(document.body).backgroundColor,
      boxed,
      painted: plot.querySelectorAll('linearGradient, radialGradient, filter, pattern, image').length,
      role: plot.getAttribute('role'),
      label: plot.getAttribute('aria-label') ?? '',
      stop: plot.tabIndex,
      touch: getComputedStyle(plot).touchAction,
      running: part.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length,
      endless: all.filter((e) => getComputedStyle(e).animationIterationCount.includes('infinite')).length,
      spoken: quiet ? { hidden: !!quiet.closest('.sr-only') && at(quiet.closest('.sr-only')).width <= 2, heads: [...quiet.querySelectorAll('thead th')].map((th) => `${th.textContent.trim()} ${th.getAttribute('scope')}`), rows: [...quiet.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent.trim())), led: [...quiet.querySelectorAll('tbody tr')].every((tr) => tr.firstElementChild?.tagName === 'TH' && tr.firstElementChild.getAttribute('scope') === 'row') } : null,
    };
  });

const picked = (page) =>
  page.evaluate(() => {
    const plot = document.querySelector('[data-site=plot]');
    const spot = plot?.querySelector('[data-site=spot]');
    const r = spot?.getBoundingClientRect();
    const cs = plot ? getComputedStyle(plot) : null;
    return { line: plot?.dataset.line ?? '', at: plot?.dataset.at ?? '', text: (plot?.querySelector('[data-site=readout]')?.textContent ?? '').replace(/\s+/g, ' ').trim(), spot: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2, r: spot.r.baseVal.value } : null, x: Math.round(scrollX), y: Math.round(scrollY), ring: !!plot && plot.matches(':focus-visible') && parseFloat(cs.outlineWidth) >= 2 && cs.outlineStyle !== 'none', here: document.activeElement === plot };
  });

async function graphed(b, site, w, h, scheme) {
  const tag = `${scheme} ${w}x${h} graph`;
  const { ctx, page, touch } = await context(b, { w, h, scheme });
  const cdp = touch && engine === 'chromium' ? await ctx.newCDPSession(page) : null;
  try {
    await page.goto(site.url);
    await ready(page);
    const centred = async () => {
      await page.evaluate(() => document.fonts.ready.then(() => document.querySelector('[data-site=plot]')?.scrollIntoView({ block: 'center' })));
      await settle(page);
    };
    await centred();
    await waitFor(() => page.evaluate(() => document.querySelectorAll('[data-site=graph] [data-site=point]').length > 0), 8000);
    await centred();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(700);
    const g = await plotted(page);
    const say = (name, ok, detail) => check(`${tag} ${name}`, !!g && ok(), g ? detail() : 'no section with a plot');
    const even = (a, z) => Math.abs(a - z) <= 0.5;
    const px = (v) => `${Math.round(v * 10) / 10}`;
    const lum = (text) => {
      const [r, gr, bl] = text.match(/[\d.]+/g).slice(0, 3).map((v) => Number(v) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * gr + 0.0722 * bl;
    };
    const ratio = (a, z) => (Math.max(lum(a), lum(z)) + 0.05) / (Math.min(lum(a), lum(z)) + 0.05);
    const named = (c) => Object.keys(g.tokens).find((k) => g.tokens[k] === c);
    say(
      'the section of the graph stands after the table and before the FAQ, in the column of the FAQ with the same width and the same air above',
      () => g.order.join() === 'column,wall,demo,tested,graph,faq' && g.part.top >= g.table.bottom - 0.5 && g.faq.top >= g.part.bottom - 0.5 && even(g.part.left, g.faq.left) && even(g.part.width, g.faq.width) && g.air[0] === g.air[1],
      () => `parts ${g.order.join(' ')}, the section from ${px(g.part.top - g.table.bottom)} px under the table to ${px(g.faq.top - g.part.bottom)} px over the FAQ, ${px(g.part.width)} px wide for ${px(g.faq.width)} px, ${g.air.join(' and ')} of air above`,
    );
    say(
      'the section has one heading and no other visible text outside the plot, with no paragraph, no caption, no small print and no legend',
      () => g.first && g.heads === 1 && g.heading === GRAPH && g.loose.join('|') === `H2 ${GRAPH}` && g.stray === 0,
      () => `${g.heads} headings, visible outside the plot ${g.loose.join(' | ') || 'nothing'}, ${g.stray} paragraphs, captions or legends`,
    );
    const flat = SOURCES.flatMap((s, i) => s.points.map((p, k) => ({ i, k, tokens: p[0], done: p[1], ...(g?.lines[i]?.marks[k] ?? { x: NaN, y: NaN }) })));
    const far = flat.reduce((a, v) => (v.tokens > a.tokens ? v : a), flat[0] ?? { tokens: 0 });
    const high = flat.reduce((a, v) => (v.done > a.done ? v : a), flat[0] ?? { done: 0 });
    const zero = flat[0] ?? { x: 0, y: 0 };
    const step = [(far.x - zero.x) / far.tokens, (zero.y - high.y) / high.done];
    const off = flat.map((v) => Math.max(Math.abs(v.x - (zero.x + step[0] * v.tokens)), Math.abs(v.y - (zero.y - step[1] * v.done))));
    say(
      'three lines are drawn with 25 marks each, and every mark stands at the tokens and the finished tasks of that point in web/src/tested.json on one scale for all lines',
      () => SOURCES.length === 3 && g.lines.length === 3 && g.lines.every((l, i) => l.marks.length === 25 && l.marks.every((m, k) => m.at === k) && l.curve.length > 0 && SOURCES[i].points.length === 25) && step[0] > 0 && step[1] > 0 && off.every((v) => v <= 0.75),
      () => `${g.lines.map((l) => l.marks.length).join(', ')} marks, ${px(step[0] * 1e6)} px per million tokens and ${px(step[1])} px per task, at most ${px(Math.max(...off))} px off`,
    );
    const bends = (g?.lines ?? []).map((l) => {
      let back = 0;
      let down = 0;
      for (let i = 1; i < l.curve.length; i++) {
        back = Math.max(back, l.curve[i - 1][0] - l.curve[i][0]);
        down = Math.max(down, l.curve[i][1] - l.curve[i - 1][1]);
      }
      const miss = Math.max(...l.marks.map((m) => Math.min(...l.curve.map((c) => Math.hypot(c[0] - m.x, c[1] - m.y)))));
      return { back, down, miss };
    });
    say(
      'each curve passes through every mark of that line and never falls or turns back',
      () => bends.length === 3 && bends.every((v) => v.back <= 0.05 && v.down <= 0.05 && v.miss <= 1.2),
      () => bends.map((v) => `${px(v.miss)} px from a mark at most, ${px(v.down)} px down and ${px(v.back)} px back`).join(', '),
    );
    const rest = Math.max(0, ...(g?.lines ?? []).flatMap((l) => l.marks.map((m) => m.r)));
    const tags = (g?.texts ?? []).filter((t) => t.name !== null);
    const reach = (t, m) => Math.hypot(Math.max(t.left - m.x, 0, m.x - t.right), Math.max(t.top - m.y, 0, m.y - t.bottom));
    const ends = SOURCES.map((s, i) => ({ name: s.name, tag: tags.filter((t) => t.name === String(i)), end: g?.lines[i]?.marks.at(-1) })).map((v) => ({ ...v, gap: v.tag.length === 1 && v.end ? reach(v.tag[0], v.end) : Infinity }));
    const covered = flat.filter((m) => tags.some((t) => m.x > t.left - 1 && m.x < t.right + 1 && m.y > t.top - 1 && m.y < t.bottom + 1));
    const struck = (g?.lines ?? []).flatMap((l) => l.curve).filter(([x, y]) => tags.some((t) => x > t.left && x < t.right && y > t.top && y < t.bottom));
    say(
      'the name of each setup stands once at the end of that line as a direct label and lies over no mark and no curve of any line',
      () => tags.length === 3 && ends.every((v) => v.tag.length === 1 && v.tag[0].said === v.name && v.gap >= 2 && v.gap <= 2 * v.tag[0].size) && !covered.length && !struck.length,
      () => `${ends.map((v) => `${v.name} ${v.tag.length} times ${px(v.gap)} px from the last mark`).join(', ')}, ${covered.length} marks and ${struck.length} curve points under a name`,
    );
    const due = [...AXES, ...SOURCES.map((s) => s.name)];
    const words = (g?.texts ?? []).map((t) => t.said);
    const ticks = words.filter((v) => !due.includes(v));
    say(
      'the visible words of the plot at rest are the two axis titles, the three names and the numbers of the ticks, and nothing else',
      () => due.every((v) => words.filter((u) => u === v).length === 1) && ticks.length >= 6 && ticks.every((v) => /^\d+(?:\.\d)?[KM]?$/.test(v)) && ticks.includes(String(SOURCES[0].finished[1])),
      () => words.join(' | '),
    );
    const crossed = (list) => list.flatMap((a, i) => list.slice(i + 1).filter((z) => a.left < z.right - 0.5 && z.left < a.right - 0.5 && a.top < z.bottom - 0.5 && z.top < a.bottom - 0.5).map((z) => `${a.said} over ${z.said}`));
    const kept = (list) => list.filter((t) => t.left < g.part.left - 0.5 || t.right > g.part.right + 0.5 || t.top < g.plot.top - 0.5 || t.bottom > g.plot.bottom + 0.5).map((t) => t.said);
    const o = await across(page, w);
    const tight = g ? [...crossed(g.texts), ...kept(g.texts).map((v) => `${v} outside`)] : [];
    say(
      'the plot is as wide as the column, no text of the plot lies over another text or outside the plot and the page has no side scroll',
      () => o.ok && even(g.plot.left, g.part.left) && even(g.plot.width, g.part.width) && g.texts.length > 0 && !tight.length,
      () => `plot ${px(g.plot.width)} px in ${px(g.part.width)} px, ${tight.slice(0, 4).join(', ') || 'no text over another'}, ${o.text}`,
    );
    const inks = (g?.texts ?? []).map((t) => ratio(t.ink, g.ground));
    const strokes = (g?.lines ?? []).map((l) => ratio(l.stroke, g.ground));
    say(
      'the line of agent-ctx has the accent colour and the two other lines share one quiet colour and differ by weight or by dashes, each text has a contrast of at least 4.5 to 1 and each line of at least 3 to 1, no line is red and every colour of the plot is a token of the page',
      () => g.lines.length === 3 && named(g.lines[0].stroke) === 'agent-1' && named(g.lines[1].stroke) === 'muted-foreground' && g.lines[2].stroke === g.lines[1].stroke && (g.lines[1].dash !== g.lines[2].dash || g.lines[1].weight !== g.lines[2].weight) && g.lines[0].weight > g.lines[1].weight && g.lines.every((l) => l.marks.every((m) => m.fill === l.stroke || named(m.fill) === 'background')) && inks.length > 0 && Math.min(...inks) >= 4.5 && Math.min(...strokes) >= 3 && g.used.length > 1 && g.used.every(named) && !g.used.includes(g.tokens.destructive),
      () => `lines ${g.lines.map((l) => `${named(l.stroke) ?? l.stroke} ${l.weight} px ${l.dash}`).join(', ')}, texts from ${Math.min(...inks).toFixed(1)} to 1, lines from ${Math.min(...strokes).toFixed(1)} to 1, colours ${g.used.map((c) => named(c) ?? c).join(', ')}`,
    );
    say(
      'every text of the plot is in the mono face with tabular figures',
      () => g.texts.length > 0 && g.texts.every((t) => /mono/i.test(t.family) && /tabular-nums/.test(t.figures)),
      () => [...new Set(g.texts.map((t) => `${t.family.split(',')[0]} ${t.figures} at ${px(t.size)} px`))].join(' | '),
    );
    const floor = w >= 1440 ? 15 : w >= 390 ? 14 : 12;
    say(
      `every text of the plot is set at ${floor} px or more, which is 14 px at 390 px wide and 15 px at 1440 px wide`,
      () => g.texts.length >= 9 && g.texts.every((t) => t.size >= floor),
      () => `${g.texts.length} texts from ${px(Math.min(...g.texts.map((t) => t.size)))} to ${px(Math.max(...g.texts.map((t) => t.size)))} px`,
    );
    say(
      'the graph has no box, no fill, no shadow, no gradient and no picture, and nothing moves at rest',
      () => g.boxed === 0 && g.painted === 0 && g.running === 0 && g.endless === 0,
      () => `${g.boxed} parts with a border, a fill or a shadow, ${g.painted} gradients, filters or pictures, ${g.running} running animations, ${g.endless} endless animations`,
    );
    const heard = SOURCES.map((s) => [s.name, `${s.finished[0]} of ${s.finished[1]} tasks`, s.tokens === null ? 'none' : `${s.tokens.toLocaleString('en-US')} tokens`, `${s.efficiency.toLocaleString('en-US')} tasks per million tokens`]);
    say(
      'screen readers get one hidden table with the finished tasks, the tokens per finished task and the efficiency of each setup with units, and no visible text holds those totals',
      () => !!g.spoken && g.spoken.hidden && g.spoken.led && g.spoken.heads.join('|') === HEARD.map((v) => `${v} col`).join('|') && heard.length === 3 && g.spoken.rows.map((r) => r.join('|')).join('\n') === heard.map((r) => r.join('|')).join('\n') && !g.texts.some((t) => /million| of /.test(t.said)),
      () => (g.spoken ? `${g.spoken.hidden ? 'hidden' : 'visible'} table, heads ${g.spoken.heads.join(', ')}, rows ${g.spoken.rows.map((r) => r.join(' ')).join(', ')}` : 'no table'),
    );
    const want = (i, k) => `${SOURCES[i].name} ${tasked(SOURCES[i].points[k][1])} ${compact(SOURCES[i].points[k][0])} tokens`;
    const nearest = (x, y) => flat.reduce((a, v) => (Math.hypot(v.x - x, v.y - y) < Math.hypot(a.x - x, a.y - y) ? v : a), flat[0]);
    const clear = (x, y) => {
      const d = flat.map((v) => Math.hypot(v.x - x, v.y - y)).sort((a, z) => a - z);
      return d[1] - d[0] >= 2;
    };
    const right = (p, v) => !!v && p.line === String(v.i) && p.at === String(v.k) && p.text === want(v.i, v.k) && !!p.spot && Math.hypot(p.spot.x - v.x, p.spot.y - v.y) <= 1 && p.spot.r >= 4 && p.spot.r > rest && rest > 0 && rest <= 3;
    const told = (p, v) => `${p.text || 'no readout'}${v ? ` for ${want(v.i, v.k)}` : ''}, active mark ${p.spot ? `${p.spot.r} px` : 'missing'} for ${rest} px at rest`;
    const none = (p) => !p.line && !p.at && !p.text && !p.spot;
    const grid = g ? [0.12, 0.3, 0.5, 0.7, 0.9].flatMap((fx) => [0.25, 0.5, 0.8].map((fy) => [g.plot.left + g.plot.width * fx, g.plot.top + g.plot.height * fy])) : [];
    const beside = flat.filter((m) => m.k % 6 === 0 && m.k > 0).map((m) => [m.x + 1, m.y - 1]);
    const spread = [...grid, ...beside].filter(([x, y]) => clear(x, y));
    if (!touch) {
      const still = await picked(page);
      const seen = [];
      for (const [x, y] of spread) {
        await page.mouse.move(x, y, { steps: 3 });
        await page.waitForTimeout(40);
        seen.push([nearest(x, y), await picked(page)]);
      }
      const lined = new Set(seen.map(([v]) => v.i)).size;
      const last = seen.at(-1);
      await page.mouse.move(2, 2, { steps: 3 });
      await page.waitForTimeout(80);
      const left = await picked(page);
      say(
        'no point is active at rest, a pointer over the plot picks the nearest point of the nearest line, shows the name, the finished tasks and the tokens of that point alone and draws that mark larger, and a pointer that leaves ends the readout',
        () => none(still) && seen.length >= 8 && lined === 3 && seen.every(([v, p]) => right(p, v)) && none(left),
        () => `${seen.filter(([v, p]) => right(p, v)).length} of ${seen.length} places on ${lined} lines, ${last ? told(last[1], last[0]) : 'no place'}, after the pointer left ${left.text || 'no readout'}`,
      );
      await page.locator('[data-site=watch]').focus();
      let tabs = 0;
      for (; tabs < 30 && !(await picked(page)).here; tabs++) await page.keyboard.press('Tab');
      const moves = [['', 0, 24], ['ArrowLeft', 0, 23], ['ArrowLeft', 0, 22], ['ArrowDown', 1, 22], ['ArrowDown', 2, 22], ['ArrowDown', 2, 22], ['ArrowRight', 2, 23], ['ArrowUp', 1, 23], ['Home', 1, 0], ['ArrowLeft', 1, 0], ['End', 1, 24], ['ArrowRight', 1, 24], ['ArrowUp', 0, 24], ['ArrowUp', 0, 24]];
      const walked = [];
      const from = await picked(page);
      for (const [key, i, k] of moves) {
        if (key) await page.keyboard.press(key);
        await page.waitForTimeout(40);
        walked.push([key || 'focus', flat.find((v) => v.i === i && v.k === k), await picked(page)]);
      }
      const axe = await new AxeBuilder({ page }).analyze();
      const hits = axe.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')}`));
      await page.keyboard.press('Tab');
      await page.waitForTimeout(80);
      const gone = await picked(page);
      const wrong = walked.filter(([, v, p]) => !right(p, v) || !p.ring || p.y !== from.y || p.x !== 0);
      say(
        'the plot is one tab stop with a name and a visible focus ring, focus starts at the last point of agent-ctx, the left and right arrows and Home and End move along a line, the up and down arrows change the line at the same run, no key scrolls the page and the readout ends when focus leaves',
        () => g.role === 'application' && g.stop === 0 && g.label.length > 8 && from.here && walked.length === moves.length && !wrong.length && !gone.here && none(gone),
        () => `role ${g.role}, named ${g.label || 'nothing'}, reached after ${tabs} tabs, ${walked.length - wrong.length} of ${walked.length} steps right${wrong.length ? `, after ${wrong[0][0]} ${told(wrong[0][2], wrong[0][1])}${wrong[0][2].ring ? '' : ' with no ring'} at ${wrong[0][2].y} px for ${from.y} px` : ''}, after focus left ${gone.text || 'no readout'}`,
      );
      say('the page with the focused graph has no accessibility violation', () => g.lines.length === 3 && !hits.length, () => hits.slice(0, 4).join(' | '));
    } else {
      const still = await picked(page);
      const [tx, ty] = spread[Math.floor(spread.length / 2)] ?? [0, 0];
      await page.touchscreen.tap(tx, ty);
      await page.waitForTimeout(120);
      const tapped = [nearest(tx, ty), await picked(page)];
      const [ux, uy] = spread.find(([x, y]) => nearest(x, y).i !== tapped[0].i) ?? [0, 0];
      await page.touchscreen.tap(ux, uy);
      await page.waitForTimeout(120);
      const again = [nearest(ux, uy), await picked(page)];
      const row = g ? g.plot.top + g.plot.height * 0.55 : 0;
      const [x0, x1] = g ? [g.plot.left + g.plot.width * 0.25, g.plot.left + g.plot.width * 0.8] : [0, 0];
      let slid = [null, await picked(page)];
      if (cdp && g) {
        await touchDrag(page, cdp, x0, row, x1, row, 14);
        await page.waitForTimeout(120);
        slid = [nearest(x1, row), await picked(page)];
      }
      const axe = await new AxeBuilder({ page }).analyze();
      const hits = axe.violations.flatMap((v) => v.nodes.map((n) => `${v.id} ${n.target.join(' ')}`));
      const crowd = await plotted(page);
      const packed = crowd ? [...crossed(crowd.texts), ...kept(crowd.texts).map((v) => `${v} outside`)] : ['no plot'];
      let swept = slid[1];
      if (cdp && g) {
        await touchDrag(page, cdp, tx, row, tx, row - 170, 14);
        await settle(page);
        swept = await picked(page);
      }
      say(
        'a finger on the plot picks the nearest point and shows the readout of that point, a second tap on another line moves the readout there, a finger that slides sideways moves the readout along and never moves the page sideways, and the readout lies over no other text',
        () => none(still) && right(tapped[1], tapped[0]) && right(again[1], again[0]) && (!cdp || (right(slid[1], slid[0]) && (slid[0].i !== tapped[0].i || slid[0].k !== tapped[0].k))) && slid[1].x === 0 && slid[1].y === still.y && !packed.length,
        () => `tap ${told(tapped[1], tapped[0])}, second tap ${told(again[1], again[0])}, slide ${slid[0] ? told(slid[1], slid[0]) : 'left out without the touch pipe of Chrome'}, page at ${slid[1].x} and ${slid[1].y} px for 0 and ${still.y} px, ${packed.slice(0, 3).join(', ') || 'no text over another'}`,
      );
      if (cdp) say('a finger that slides up over the plot scrolls the page as on any other part', () => g.touch === 'pan-y' && swept.y - still.y >= 100 && swept.x === 0, () => `touch action ${g.touch}, page moved ${swept.y - still.y} px down and ${swept.x} px sideways`);
      say('the page with the touched graph has no accessibility violation', () => g.lines.length === 3 && !hits.length, () => hits.slice(0, 4).join(' | '));
    }
  } finally {
    await ctx.close();
  }
}

async function seated(b, site, twins) {
  const { ctx, page } = await context(b, { w: 320, h: 900, scheme: 'dark' });
  try {
    let swapped = 0;
    if (twins)
      await page.route(/\/assets\/site-[\w-]+\.js$/, async (route) => {
        const response = await route.fetch();
        let body = await response.text();
        SOURCES.forEach((s, i) => {
          const was = JSON.stringify(s.points);
          if (!body.includes(was)) return;
          swapped++;
          body = body.replace(was, JSON.stringify(twins[i]));
        });
        await route.fulfill({ response, body });
      });
    await page.goto(site.url);
    await ready(page);
    const bad = [];
    for (const w of SPANS) {
      await page.setViewportSize({ width: w, height: 900 });
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => document.fonts.ready.then(() => document.querySelector('[data-site=plot]')?.scrollIntoView({ block: 'center' })));
        await waitFor(() => page.evaluate(() => document.querySelectorAll('[data-site=graph] [data-site=name]').length > 0), 8000);
        await page.waitForTimeout(450);
      }
      const g = await plotted(page);
      const tags = (g?.texts ?? []).filter((t) => t.name !== null);
      const spots = [...(g?.lines ?? []).flatMap((l) => l.marks.map((m) => [m.x, m.y])), ...(g?.lines ?? []).flatMap((l) => l.curve)];
      const faults = [];
      SOURCES.forEach((s, i) => {
        const tag = tags.filter((t) => t.name === String(i));
        const end = g?.lines[i]?.marks.at(-1);
        if (tag.length !== 1 || tag[0].said !== s.name || !end) return faults.push(`${s.name} ${tag.length} times`);
        const t = tag[0];
        const gap = Math.hypot(Math.max(t.left - end.x, 0, end.x - t.right), Math.max(t.top - end.y, 0, end.y - t.bottom));
        if (gap < 2 || gap > 2 * t.size) faults.push(`${s.name} ${Math.round(gap)} px from the last mark`);
        const hit = spots.filter(([x, y]) => x > t.left && x < t.right && y > t.top && y < t.bottom).length;
        if (hit) faults.push(`${s.name} over ${hit} points of a line`);
        if (t.left < g.part.left - 0.5 || t.right > g.part.right + 0.5 || t.top < g.plot.top - 0.5 || t.bottom > g.plot.bottom + 0.5) faults.push(`${s.name} outside the plot`);
        const other = (g?.texts ?? []).filter((z) => z !== t && !z.readout && t.left < z.right - 0.5 && z.left < t.right - 0.5 && t.top < z.bottom - 0.5 && z.top < t.bottom - 0.5).map((z) => z.said);
        if (other.length) faults.push(`${s.name} over ${other.join(' and ')}`);
      });
      const ends = (g?.lines ?? []).map((l) => l.marks.at(-1));
      if (twins && !(ends.length === 3 && Math.hypot(ends[0].x - ends[1].x, ends[0].y - ends[1].y) <= 24)) faults.push('the first two lines do not end close together');
      if (!g || faults.length) bad.push(`${w} px ${g ? faults.join(', ') : 'no plot'}`);
    }
    if (twins) check(`with two lines that end close together, at ${SPANS.length} widths from ${SPANS[0]} to ${SPANS.at(-1)} px each name stands once next to the end of that line, inside the plot, over no mark, no curve and no other text`, swapped === 3 && !bad.length, `${swapped} of 3 point lists swapped in the built script${bad.length ? `, ${bad.join(' | ')}` : ''}`);
    else check(`at ${SPANS.length} widths from ${SPANS[0]} to ${SPANS.at(-1)} px each name stands once next to the end of that line, inside the plot, over no mark, no curve and no other text`, !bad.length, bad.join(' | ') || `${SPANS.join(', ')} px`);
  } finally {
    await ctx.close();
  }
}

async function calmed(b, site) {
  for (const reduced of [false, true]) {
    const { ctx, page } = await context(b, { w: 390, h: 664, scheme: 'dark', reduced });
    try {
      await ctx.addInitScript(() => {
        const seen = (window.__graph = { names: [], tall: [] });
        document.addEventListener('animationstart', (e) => e.target.closest?.('[data-site=graph]') && seen.names.push(`${e.animationName} ${getComputedStyle(e.target).animationDuration} ${getComputedStyle(e.target).animationIterationCount}`), true);
        new MutationObserver(() => {
          const part = document.querySelector('[data-site=graph]');
          if (!part) return;
          const tall = Math.round(part.getBoundingClientRect().height * 100) / 100;
          if (!seen.tall.includes(tall)) seen.tall.push(tall);
        }).observe(document, { subtree: true, childList: true });
      });
      await page.goto(site.url);
      await ready(page);
      const early = await page.evaluate(() => [document.querySelectorAll('[data-site=graph] [data-site=point]').length, performance.getEntriesByType('resource').filter((r) => /\/Graph-[\w-]+\.js$/.test(r.name)).length]);
      await page.evaluate(() => document.querySelector('[data-site=plot]')?.scrollIntoView({ block: 'center' }));
      const there = await waitFor(() => page.evaluate(() => document.querySelectorAll('[data-site=graph] [data-site=point]').length > 0), 8000);
      await page.waitForTimeout(900);
      const seen = await page.evaluate(() => ({ ...(window.__graph ?? { names: [], tall: [] }), running: document.querySelector('[data-site=graph]')?.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length ?? -1, file: performance.getEntriesByType('resource').filter((r) => /\/Graph-[\w-]+\.js$/.test(r.name)).length }));
      const short = seen.names.every((v) => parseFloat(v.split(' ')[1]) <= 0.4 && v.split(' ')[2] === '1');
      if (reduced) check('with reduced motion the graph arrives with no animation', !!there && !seen.names.length && seen.running === 0, `animations ${seen.names.join(', ') || 'none'}`);
      else check('the code of the graph is asked for only when the section comes near, the section keeps one height when the graph arrives, and the graph arrives with one short fade at most and then rests', early.join() === '0,0' && !!there && seen.file === 1 && seen.tall.length === 1 && seen.names.length <= 1 && short && seen.running === 0, `${early[0]} marks and ${early[1]} requests before the scroll, ${seen.file} requests after, heights of ${seen.tall.join(' and ')} px, animations ${seen.names.join(', ') || 'none'}, ${seen.running} still running`);
    } finally {
      await ctx.close();
    }
  }
}

function purged(dir) {
  const read = [...files(dir).filter((f) => /\.(?:html|js|css)$/.test(f)), ...['demo.ts', 'story.ts', 'mock.ts'].map((f) => path.join(web, 'src', f))];
  const held = read.filter((f) => OLD.test(fs.readFileSync(f, 'utf8'))).map((f) => `${path.basename(f)} with ${OLD.exec(fs.readFileSync(f, 'utf8'))[0]}`);
  check('no file of the built page and none of the three demo files in web/src holds harbor, lantern, kelpworks, slip, dock or shop as a word', read.length > 5 && !held.length, `${read.length} files${held.length ? `, ${held.join(', ')}` : ''}`);
}

async function walled(b, site, w, h, scheme) {
  const tag = `${scheme} ${w}x${h} wall`;
  const wide = w >= 1000;
  const per = wide ? 6 : 3;
  const least = wide ? 72 : 56;
  const font = wide ? 17 : 15;
  const sized = wide ? 14 : 13;
  const told = wide ? 16 : 14;
  const signed = wide ? 18 : 16;
  const { ctx, page } = await context(b, { w, h, scheme });
  try {
    await ctx.addInitScript(() => {
      const seen = (window.__wall = { tall: [] });
      new MutationObserver(() => {
        const part = document.querySelector('[data-site=wall]');
        if (!part) return;
        const tall = Math.round(part.getBoundingClientRect().height * 100) / 100;
        if (!seen.tall.includes(tall)) seen.tall.push(tall);
      }).observe(document, { subtree: true, childList: true });
    });
    await page.goto(site.url);
    await ready(page);
    await waitFor(() => page.evaluate((n) => [...document.querySelectorAll('[data-site=wall] img')].filter((i) => i.complete && i.naturalWidth > 0).length === n, WALLED.length), 8000);
    await page.waitForTimeout(300);
    const v = await page.evaluate(() => {
      const size = (e) => parseFloat(getComputedStyle(e).fontSize);
      const rect = (e) => (e ? JSON.parse(JSON.stringify(e.getBoundingClientRect())) : null);
      const head = document.querySelector('[data-site=column]');
      const kind = (e) => (e.matches('[data-site=name]') && e.querySelector('[data-site=logo]') ? 'logo' : e.tagName === 'H1' ? 'h1' : e.dataset.site ?? e.tagName.toLowerCase());
      const h1 = document.querySelector('h1');
      let other = 0;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement;
        if (!el || !node.textContent.trim() || el.closest('h1, script, style, .sr-only') || !el.checkVisibility({ visibilityProperty: true })) continue;
        other = Math.max(other, size(el));
      }
      const wall = document.querySelector('[data-site=wall]');
      const list = wall?.querySelector('ul, ol, [role=list]');
      const words = [];
      const inner = document.createTreeWalker(wall ?? document.createElement('div'), NodeFilter.SHOW_TEXT);
      for (let node = inner.nextNode(); node; node = inner.nextNode()) if (node.textContent.trim()) words.push(node.textContent.trim());
      const plain = (e) => {
        const c = getComputedStyle(e);
        return c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none' && ['Top', 'Right', 'Bottom', 'Left'].every((k) => c[`border${k}Width`] === '0px') && c.boxShadow === 'none' && c.outlineStyle === 'none' && c.filter === 'none';
      };
      const calm = (e) => {
        const c = getComputedStyle(e);
        return c.animationName === 'none' && c.transitionDuration.split(',').every((d) => parseFloat(d) === 0);
      };
      const parts = wall ? [wall, ...wall.querySelectorAll('*')] : [];
      const items = [...(list?.querySelectorAll(':scope > li') ?? [])].map((li) => {
        const images = [...li.querySelectorAll('img')];
        const c = getComputedStyle(li);
        return { name: li.innerText.trim(), images: images.length, alt: images.map((i) => i.getAttribute('alt')).join('|'), src: images[0]?.currentSrc ?? '', box: rect(li), mark: rect(li.querySelector('[data-site=mark]')), size: size(li), page: c.fontFamily === getComputedStyle(document.body).fontFamily, cursor: c.cursor, ink: c.color };
      });
      return {
        head: [...(head?.children ?? [])].map((e) => [kind(e), Math.round(e.getBoundingClientRect().top)]),
        h1: [...document.querySelectorAll('h1')].map((e) => e.textContent.trim()),
        big: h1 ? size(h1) : 0,
        other,
        wall: !!wall,
        before: wall?.previousElementSibling?.getAttribute('data-site') ?? '',
        after: wall?.nextElementSibling?.getAttribute('data-site') ?? '',
        h2: [...(wall?.querySelectorAll('h1, h2, h3, h4, h5, h6') ?? [])].map((e) => `${e.tagName} ${e.textContent.trim()}`),
        heading: rect(wall?.querySelector('h2')),
        words,
        list: list ? `${list.tagName} ${list.getAttribute('role') ?? ''}`.trim() : '',
        items,
        boxed: parts.filter((e) => e.tagName !== 'IMG' && !plain(e)).map((e) => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? `.${e.className.split(' ')[0]}` : '')),
        moving: parts.filter((e) => !calm(e)).length + (wall?.getAnimations({ subtree: true }).length ?? 0),
        stops: wall?.querySelectorAll('a, button, input, select, textarea, summary, [tabindex], [role=button], [role=link], [contenteditable], [onclick]').length ?? -1,
        tall: window.__wall?.tall ?? [],
        ground: getComputedStyle(document.body).backgroundColor,
      };
    });
    check(`${tag} the head holds the logo, the h1, the typed sentence, the actions and the testing line in that order from the top`, v.head.map((p) => p[0]).join(' ') === 'logo h1 typed action status' && v.head.every((p, i) => !i || p[1] > v.head[i - 1][1]), v.head.map((p) => `${p[0]} at ${p[1]}`).join(', '));
    check(`${tag} the page has one h1 with the text ${PROBLEM} and no other text of the page is as large`, v.h1.length === 1 && v.h1[0] === PROBLEM && v.big > v.other, `h1 ${v.h1.join(' and ') || 'missing'} at ${v.big} px, the largest other text at ${v.other} px`);
    check(`${tag} the wall stands between the head and the demo with the one heading ${WALL} and no text besides the names`, v.wall && v.before === 'column' && v.after === 'demo' && v.h2.join() === `H2 ${WALL}` && v.words.join('|') === [WALL, ...WALLED].join('|'), `after ${v.before || 'nothing'} and before ${v.after || 'nothing'}, headings ${v.h2.join(' and ') || 'none'}, ${v.words.length} texts`);
    const worn0 = v.items.map((i) => worn(i.src));
    check(`${tag} the wall is a list with one item for each agent with a mark in the order of the typed names, each once, without Amp and the Claude desktop app, and each item holds the one mark file of that name for the theme with an empty alt text`, v.list === 'UL list' && v.items.map((i) => i.name).join('|') === WALLED.join('|') && v.items.every((i, k) => i.images === 1 && i.alt === '' && right(i.name, worn0[k], scheme)), `${v.list || 'no list'} with ${v.items.length} items, ${v.items.filter((i, k) => i.images !== 1 || i.alt !== '' || !right(i.name, worn0[k], scheme)).map((i) => i.name).join(', ') || 'none'} with a wrong mark`);
    const tops = [...new Set(v.items.map((i) => Math.round(i.box.y)))].sort((a, z) => a - z);
    const rows = tops.map((t) => v.items.filter((i) => Math.round(i.box.y) === t));
    const long = v.items.map((i) => (i.mark ? Math.max(i.mark.width, i.mark.height) : 0));
    const clear = v.items.every((i, k) => i.box.x >= -0.5 && i.box.x + i.box.width <= w + 0.5 && v.items.every((o, j) => j <= k || o.box.x >= i.box.x + i.box.width - 0.5 || o.box.x + o.box.width <= i.box.x + 0.5 || o.box.y >= i.box.y + i.box.height - 0.5 || o.box.y + o.box.height <= i.box.y + 0.5));
    check(`${tag} ${per} items stand in each full row, every mark is at least ${least} px on the longer side and every name is at least ${font} px in the page font, with no item over another`, rows.length > 1 && rows.slice(0, -1).every((r) => r.length === per) && rows.at(-1).length <= per && Math.min(...long) >= least && v.items.every((i) => i.size >= font && i.page) && clear, `rows of ${rows.map((r) => r.length).join(' ')}, marks from ${Math.min(...long).toFixed(1)} to ${Math.max(...long).toFixed(1)} px, names at ${[...new Set(v.items.map((i) => i.size))].join(' and ')} px`);
    check(`${tag} no part of the wall has a border, a fill, a shadow, an outline, an animation or a transition`, v.wall && !v.boxed.length && v.moving === 0, `${v.boxed.slice(0, 4).join(' ') || 'no boxed part'}, ${v.moving} moving parts`);
    check(`${tag} no part of the wall takes the focus or shows the pointer of a link`, v.stops === 0 && v.items.length > 0 && v.items.every((i) => i.cursor === 'auto' || i.cursor === 'default'), `${v.stops} parts that take the focus, cursors ${[...new Set(v.items.map((i) => i.cursor))].join(' ')}`);
    check(`${tag} the wall keeps one height from the first sight until after the marks arrive`, v.tall.length === 1, `heights of ${v.tall.join(' and ')} px`);
    const first = rows[0] ?? [];
    if (wide) check(`${tag} the first row of the wall is inside the first screen`, first.length === per && first.every((i) => inside(i.box, w, h)), `row from ${Math.round(first[0]?.box.y ?? 0)} to ${Math.round(Math.max(...first.map((i) => i.box.y + i.box.height)))} of ${h} px`);
    else check(`${tag} the heading of the wall is in the first screen or less than one screen under the fold`, !!v.heading && v.heading.y + v.heading.height < 2 * h, `heading ${span(v.heading)} of ${h} px`);
    const lum = (rgb) => {
      const [r, g, bl] = rgb.map((c) => c / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const ground = v.ground.match(/\d+/g).slice(0, 3).map(Number);
    const base = lum(ground);
    const text = v.items.map((i) => lum(i.ink.match(/[\d.]+/g).slice(0, 3).map(Number))).map((l) => (Math.max(l, base) + 0.05) / (Math.min(l, base) + 0.05));
    const inks = [];
    for (let i = 0; i < v.items.length; i++) {
      const shot = decode(await page.locator('[data-site=wall] li').nth(i).locator('[data-site=mark]').screenshot({ timeout: 5000 }));
      let n = 0;
      for (let k = 0; k < shot.w * shot.h; k++) if ([0, 1, 2].some((c) => Math.abs(shot.px[k * shot.n + c] - ground[c]) >= 64)) n++;
      inks.push(n / (shot.w * shot.h));
    }
    const faint = v.items.filter((_, i) => inks[i] < 0.08).map((i) => i.name);
    check(`${tag} every mark of the wall draws at least 8 percent of the box of that mark in a colour that lies 64 of 255 or more from the ground in one channel, and every name has a contrast of 4.5 to 1 or more`, inks.length === WALLED.length && !faint.length && Math.min(...text) >= 4.5, `${faint.join(', ') || 'no'} faint mark, the least share ${(Math.min(...inks) * 100).toFixed(0)} percent, names at ${Math.min(...text).toFixed(1)} to 1`);
    const o = await across(page, w);
    const past = [];
    if (w === 320 && scheme === schemes[0]) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: h });
        await page.waitForTimeout(200);
        const at = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('[data-site=wall] li')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5 || e.getBoundingClientRect().left < -0.5).length]);
        if (at[0] > 0 || at[1] > 0) past.push(`${width} px with ${at[0]} px of scroll and ${at[1]} items past the edge`);
      }
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(200);
    }
    check(`${tag} nothing is wider than the screen${w === 320 && scheme === schemes[0] ? ` at ${WIDTHS.join(', ')} px` : ''}`, o.ok && !past.length, past.join(' | ') || o.text);
    await centre(page);
    await page.waitForTimeout(500);
    await waitFor(() => page.evaluate(() => [...document.querySelectorAll('[data-site=demo] [data-label=agent] img')].every((i) => i.complete && i.naturalWidth > 0)), 5000);
    const marks = await page.evaluate(() => {
      const rect = (e) => (e ? JSON.parse(JSON.stringify(e.getBoundingClientRect())) : null);
      return [...document.querySelectorAll('[data-site=demo] [data-label]')].map((e) => ({ kind: e.dataset.label, text: e.innerText.trim(), size: parseFloat(getComputedStyle(e).fontSize), ink: getComputedStyle(e).color, box: rect(e), frame: rect(e.closest('.overflow-hidden')), images: e.querySelectorAll('img').length, alt: e.querySelector('img')?.getAttribute('alt'), src: e.querySelector('img')?.currentSrc ?? '', mark: rect(e.querySelector('[data-site=mark]')) })).filter((l) => l.box.width > 0);
    });
    const read = marks.map((l) => lum(l.ink.match(/[\d.]+/g).slice(0, 3).map(Number))).map((l) => (Math.max(l, base) + 0.05) / (Math.min(l, base) + 0.05));
    const off = marks.filter((l) => !l.frame || l.box.x < l.frame.x - 0.5 || l.box.x + l.box.width > l.frame.x + l.frame.width + 0.5 || l.box.y < l.frame.y - 0.5 || l.box.y + l.box.height > l.frame.y + l.frame.height + 0.5).map((l) => l.text);
    const over = marks.flatMap((a, i) => marks.slice(i + 1).filter((z) => a.box.x < z.box.x + z.box.width && z.box.x < a.box.x + a.box.width && a.box.y < z.box.y + z.box.height && z.box.y < a.box.y + a.box.height).map((z) => `${a.text} over ${z.text}`));
    const agents = marks.filter((l) => l.kind === 'agent');
    const named = agents.map((l) => l.text);
    check(`${tag} every label of the scene is at least ${sized} px and every agent label at least ${told} px with a contrast of 4.5 to 1 or more, the agents carry the names of the wall with the same capitals, the stack is named ${SCENE.plate} and the frame ${SCENE.rule}, and no label leaves the frame of the scene or covers another label`, marks.length >= 8 && marks.every((l) => l.size >= sized) && agents.every((l) => l.size >= told) && Math.min(...read) >= 4.5 && named.length >= 6 && named.every((n) => WALLED.includes(n)) && marks.filter((l) => l.kind === 'plate').map((l) => l.text).join() === SCENE.plate && marks.filter((l) => l.kind === 'rule').map((l) => l.text).join() === SCENE.rule && !off.length && !over.length, `${marks.length} labels at ${[...new Set(marks.map((l) => l.size))].join(' and ')} px and ${marks.length ? Math.min(...read).toFixed(1) : 0} to 1, ${[...new Set(marks.map((l) => l.text))].join(', ')}${off.length ? `, past the edge ${off.join(', ')}` : ''}${over.length ? `, ${over.slice(0, 3).join(', ')}` : ''}`);
    const bare = agents.filter((l) => l.images !== 1 || l.alt !== '' || !l.mark || !right(l.text, worn(l.src), scheme) || Math.max(l.mark.width, l.mark.height) < signed || l.mark.x + l.mark.width > l.box.x + l.box.width / 2);
    check(`${tag} every agent label of the scene holds the mark of that agent for the theme before the name, at least ${signed} px on the longer side, with an empty alt text`, agents.length >= 6 && !bare.length, `${agents.length} agent labels, marks from ${Math.min(...agents.map((l) => (l.mark ? Math.max(l.mark.width, l.mark.height) : 0))).toFixed(1)} px${bare.length ? `, wrong on ${bare.map((l) => l.text).join(', ')}` : ''}`);
  } finally {
    await ctx.close();
  }
}

async function silent(b, site) {
  const off = await b.newContext({ javaScriptEnabled: false });
  const early = await b.newContext();
  const on = await b.newContext();
  try {
    const [plain, waiting, page] = await Promise.all([off.newPage(), early.newPage(), on.newPage()]);
    await waiting.route('**/*.js', (route) => route.abort());
    await Promise.all([plain, waiting, page].map((p) => p.goto(site.url)));
    await page.waitForSelector('[data-site=faq]');
    const told = (text) => text.replace(/\s+/g, ' ').trim();
    const shown = (await page.locator('[data-site=faq] :is(h3, p), .site h1').allInnerTexts()).map(told);
    const words = (await plain.locator('#root :is(h1, h3, p)').allInnerTexts()).map(told);
    const missing = shown.filter((v) => !words.includes(v));
    check('the h1 and the ten questions and answers of the FAQ are shown word for word by a browser with no scripts', shown.length === 21 && !missing.length && (await plain.locator('#root h1').isVisible()), missing.slice(0, 2).join(' | ') || `${shown.length} texts`);
    const seen = await waiting.locator('#root :is(h1, h3, p)').filter({ visible: true }).count();
    check('the words for a browser with no scripts stay hidden while the scripts load and are gone after the start', seen === 0 && (await page.locator('.site-words').count()) === 0, `${seen} texts shown early`);
  } finally {
    await Promise.all([off, early, on].map((c) => c.close()));
  }
}

async function shoot(b, site, w, h, scheme, name = '') {
  const { ctx, page, touch } = await context(b, { w, h, scheme, dpr: 2, reduced: true });
  try {
    await page.goto(site.url);
    await ready(page);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(shots, `${name}first-${w}x${h}-${scheme}.png`) });
    if (name) return;
    await whole(page, path.join(shots, `page-${w}x${h}-${scheme}.png`), h);
    await centre(page);
    await page.waitForTimeout(400);
    if (!(await open(page, touch, (await paint(page, 2)).spots))) return;
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(shots, `card-${w}x${h}-${scheme}.png`) });
  } finally {
    await ctx.close();
  }
}

function built(dir) {
  const all = files(dir);
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const css = all.filter((f) => f.endsWith('.css')).map((f) => fs.readFileSync(f, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const refs = [...html.matchAll(/\s(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((v) => ![`https://sohanbhat.me${BASE}`, AUTHOR].includes(v)).concat([...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]));
  const off = refs.filter((r) => !r.startsWith(BASE));
  const far = [...`${html}\n${css}`.matchAll(/(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"')]*/gi)].map((m) => m[0]).filter((v) => ![`https://sohanbhat.me${BASE}`, AUTHOR].includes(v));
  check(`every asset address in the built page starts with ${BASE} and the only outside addresses are the page itself and the author's site`, refs.length >= 4 && !off.length && !far.length, `${refs.length} addresses${off.length || far.length ? `, off ${[...off, ...far].slice(0, 3).join(' ')}` : ''}`);
  const holds = all.filter((f) => /\.(?:html|js|css)$/.test(f) && /install\.sh|setup\.md|Set up agent-ctx/.test(fs.readFileSync(f, 'utf8')));
  const kept = fs.existsSync(path.join(web, 'src', 'marks')) ? fs.readdirSync(path.join(web, 'src', 'marks')).sort() : [];
  const sums = new Set(all.map((f) => sum(fs.readFileSync(f))));
  check('every mark file in web/src/marks and in the built page equals the official file byte for byte and the two one colour files of Antigravity are gone', kept.join() === Object.keys(MARKS).sort().join() && kept.every((f) => sum(fs.readFileSync(path.join(web, 'src', 'marks', f))) === MARKS[f]) && Object.values(MARKS).every((v) => sums.has(v)) && !GONE.some((v) => sums.has(v)), `${kept.length} files, ${Object.values(MARKS).filter((v) => sums.has(v)).length} of ${Object.keys(MARKS).length} in the built page, ${GONE.filter((v) => sums.has(v)).length} one colour files of Antigravity in the built page`);
  const faces = all.filter((f) => f.endsWith('.woff2') && FILES.some((k) => path.basename(f).startsWith(`${k}-`)));
  const weight = faces.reduce((n, f) => n + fs.statSync(f).size, 0);
  const signed = faces.filter((f) => /Copyright/.test(told(f)) && /SIL Open Font License/.test(told(f)));
  check('the twelve face files of the built page weigh at most 80 kB together and each holds a copyright line and the licence line', faces.length === FILES.length && weight <= 80000 && signed.length === faces.length, `${faces.length} files with ${weight} bytes, ${signed.length} with both lines`);
  const renamed = Object.entries(RESERVED).map(([k, [family, word]]) => {
    const file = faces.find((f) => path.basename(f).startsWith(`${k}-`));
    const names = file ? named(file) : new Map();
    const kept = [...names].filter(([id, v]) => ![0, 13, 14].includes(id) && v.includes(word)).map(([id]) => id);
    return { k, family: names.get(1) ?? 'none', ok: !!file && names.get(1) === family && !kept.length && names.has(0) && names.has(13), kept };
  });
  check('the two renamed subsets carry a family name that differs from the Reserved Font Name', renamed.every((v) => v.ok), renamed.map((v) => `${v.k} as ${v.family}${v.kept.length ? ` with the reserved name in the entries ${v.kept.join(' ')}` : ''}`).join(', '));
  const icon = /<link rel="icon\"[^>]*href="([^"]+)"/.exec(html)?.[1] ?? '';
  const file = path.join(dir, decodeURIComponent(icon.slice(BASE.length).split('?')[0]));
  const tile = icon.startsWith(BASE) && fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file, 'utf8') : '';
  const asks = (rel) => [...html.matchAll(/<link ([^>]+)>/g)].map((m) => m[1]).filter((v) => v.includes(`rel="${rel}"`) && /\scrossorigin[\s=>]|\scrossorigin$/.test(v)).map((v) => /href="([^"]+)"/.exec(v)?.[1] ?? '');
  const head = [...asks('preload').filter((v) => /-latin-wght-normal-[\w-]+\.woff2$/.test(v)), ...asks('modulepreload').filter((v) => /\/Scene-[\w-]+\.js$/.test(v))];
  check('the head of the built page asks early for the two fonts of the first screen and for the scene chunk', head.length === 3 && head.every((v) => v.startsWith(BASE) && fs.existsSync(path.join(dir, v.slice(BASE.length)))), head.map((v) => path.basename(v)).join(' ') || 'no early request');
  check('the favicon link ends in a versioned SVG that holds the light mark on the dark tile in every theme', /favicon-[\w-]{6,}\.svg$|\.svg\?v=\w+$/.test(icon) && tile.includes(`d="${MARK}"`) && /<rect[^>]*fill="#171717"/.test(tile) && /<path[^>]*fill="#fafafa"/.test(tile) && !/prefers-color-scheme|<style/.test(tile), icon);
  const metas = Object.fromEntries([...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  const home = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] ?? '';
  check('the head of the built page has the title, the description and the address of the page for a shared link, a summary card and one canonical address', metas['og:type'] === 'website' && metas['og:title'] === 'agent-ctx' && metas['og:description'] === metas.description && metas.description.length > 20 && metas['og:url'] === `https://sohanbhat.me${BASE}` && home === metas['og:url'] && metas['twitter:card'] === 'summary', `${metas['og:title']} | ${metas['og:description']} | ${metas['og:url']} | ${metas['twitter:card']} | ${home}`);
  check('the built page holds no setup prompt without VITE_RELEASED', !holds.length, holds.map((f) => path.basename(f)).join(' '));
  const sound = all.filter((f) => /\.(?:m4a|mp3|ogg|wav|webm|mp4)$/.test(f) || (/\.js$/.test(f) && /narration/i.test(fs.readFileSync(f, 'utf8'))));
  check('the built page holds no narration, no audio file and no sound button', !sound.length, sound.map((f) => path.basename(f)).join(' '));
  const waits = new Map();
  const follow = (ref) => {
    const file = path.join(dir, decodeURIComponent(ref.slice(BASE.length)));
    if (waits.has(file) || !fs.existsSync(file)) return;
    const code = fs.readFileSync(file, 'utf8');
    waits.set(file, code);
    for (const m of code.matchAll(/(?:^|[;\n}])\s*import\s*(?:[\w$*{},\s]+from\s*)?["']([^"']+)["']/g)) follow(new URL(m[1], `http://local${ref}`).pathname);
  };
  for (const m of html.matchAll(/<script type="module"[^>]*src="([^"]+)"/g)) follow(m[1]);
  const packed = [...waits].map(([file, code]) => [path.basename(file), zlib.gzipSync(code).length]);
  const sent = packed.reduce((a, [, n]) => a + n, 0);
  check('the scripts that the first paint waits for weigh at most 125 kB with gzip', waits.size > 0 && sent <= 125000, `${packed.map(([f, n]) => `${f} ${n}`).join(', ')} bytes`);
  const MOTION = /bounceStiffness|staggerChildren|restDelta/;
  const held = [...waits].filter(([, code]) => MOTION.test(code)).map(([file]) => path.basename(file));
  const apart = all.filter((f) => f.endsWith('.js') && !waits.has(f) && MOTION.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f));
  check('the scripts that the first paint waits for hold no code of the library motion, which stands in a chunk of its own', waits.size > 0 && !held.length && apart.length === 1, `motion in ${[...held, ...apart].join(' and ') || 'no file'}`);
  const CHART = /recharts-wrapper/;
  const eager = [...waits].filter(([, code]) => CHART.test(code)).map(([file]) => path.basename(file));
  const lazy = all.filter((f) => f.endsWith('.js') && !waits.has(f) && CHART.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f));
  check('the scripts that the first paint waits for hold no code of the chart library, which stands in a chunk of its own', waits.size > 0 && !eager.length && lazy.length === 1, `chart library in ${[...eager, ...lazy].join(' and ') || 'no file'}`);
  const bytes = all.reduce((a, f) => a + fs.statSync(f).size, 0);
  console.log(`NOTE the built page is ${(bytes / 1024).toFixed(0)} kB in ${all.length} files`);
}

async function run(name, f) {
  if (walks && !walks.some((v) => name.includes(v))) return;
  try {
    await f();
    check(`${name} ran to the end`, true);
  } catch (e) {
    check(`${name} ran to the end`, false, String(e).split('\n')[0].slice(0, 200));
  }
}

if (process.argv[2] === 'room') {
  await room();
  process.exit(0);
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-ctx-site-'));
let plain = null;
let later = null;
let b = null;
try {
  await build(null, false);
  await build(path.join(temp, 'released'), true);
  built(DIST);
  plain = { ...(await serve(DIST)), tones: {}, light: {} };
  later = await serve(path.join(temp, 'released'));
  b = await browser();
  for (const scheme of schemes) for (const [w, h] of sizes) await run(`${scheme} ${w}x${h} walk`, () => walk(b, plain, w, h, scheme));
  for (const [w, h] of sizes) await run(`released ${w}x${h} walk`, () => released(b, later, w, h));
  await run('watch walk', async () => {
    for (const [w, h] of sizes) await watched(b, plain, w, h);
  });
  await run('colour walk', async () => {
    for (const [w, h] of sizes) await coloured(b, plain, w, h);
  });
  await run('layer walk', async () => {
    for (const [w, h] of sizes) for (const played of [true, false]) await layered(b, plain, w, h, played);
  });
  await run('reduced motion walk', () => still(b, plain));
  await run('loop walk', async () => {
    await arrival(b, plain);
    await loop(b, plain);
  });
  if (engine === 'chromium') await run('smooth walk', () => fluid(b, plain));
  else console.log('NOTE the smooth walk needs the processor switch and the trace of Chrome and was left out');
  await run('random typing walk', () => random(b, plain));
  await run('switch point walk', () => fit(b, plain));
  await run('first pair walk', () => pair(b, plain));
  await run('logo walk', () => logo(b, plain));
  await run('start walk', () => begin(b, plain));
  await run('silent walk', () => silent(b, plain));
  await run('lost event walk', () => lost(b, plain));
  await run('intro walk', () => intro(b, plain, later));

  await run('table walk', async () => {
    counted();
    for (const scheme of schemes) for (const [w, h] of TABLED) await tabled(b, plain, w, h, scheme);
  });

  await run('graph walk', async () => {
    sourced();
    for (const scheme of schemes) for (const [w, h] of GRAPHED) await graphed(b, plain, w, h, scheme);
    await seated(b, plain);
    await seated(b, plain, TWINS);
    await calmed(b, plain);
  });

  await run('wall walk', async () => {
    purged(DIST);
    for (const scheme of schemes) for (const [w, h] of WALLS) await walled(b, plain, w, h, scheme);
  });

  if (engine === 'chromium') await run('slowed walk', () => slowed(b, plain));
  else console.log('NOTE the slowed walk needs the processor switch of Chrome and was left out');
  if (shots) {
    fs.mkdirSync(shots, { recursive: true });
    for (const scheme of schemes) for (const [w, h] of sizes) await shoot(b, plain, w, h, scheme);
    for (const scheme of schemes) for (const [w, h] of sizes) await shoot(b, later, w, h, scheme, 'released-');
  }
} finally {
  await b?.close();
  await plain?.stop();
  await later?.stop();
  fs.rmSync(temp, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed`);
if (failed.length) {
  for (const f of failed) console.log(`  failed  ${f.name}`);
  process.exit(1);
}
