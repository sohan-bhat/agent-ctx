import { AxeBuilder } from '@axe-core/playwright';
import { browser, context, countDraws, drag, draws, engine, labels, overflow, pinch, press, probe, ready, server, space, told, waitFor } from './lib.mjs';

const sizesOf = (d) => (process.env.SIZES ?? d).split(',').map((s) => s.split('x').map(Number));
const sizes = sizesOf('1440x900,390x664,360x640');
const parts = (process.env.PARTS ?? '').split(',').filter(Boolean);
const MIN = 60_000;
const START = 8 * 60;
const END = 18 * 60;
const results = [];
const minutes = (text) => {
  const m = /(\d\d):(\d\d)/.exec(text ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};
const readout = async (page) => minutes(await page.locator('[data-readout]').textContent());
const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const panelOf = (page) => page.evaluate(() => document.querySelector('[data-panel]')?.getAttribute('data-panel') ?? null);
const settled = (page) =>
  waitFor(
    () =>
      page.evaluate(() => {
        const d = window.__scene?.drawn();
        return !!d && d.time === window.__scene.data().time;
      }),
    6000,
    50,
  );

async function fill(page) {
  await page.waitForTimeout(900);
  const e = await probe(page, 'extent');
  if (!e) return { ok: false, text: 'no extent' };
  const fw = (e.x1 - e.x0) / e.w;
  const fh = (e.y1 - e.y0) / e.h;
  return { ok: Math.max(fw, fh) >= 0.6, text: `width ${(fw * 100).toFixed(0)} percent, height ${(fh * 100).toFixed(0)} percent` };
}

const shownPlates = (page) => page.evaluate(() => [...document.querySelectorAll('[data-label=plate]')].filter((e) => e.checkVisibility({ visibilityProperty: true })).length);

const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `  ${detail}` : ''}`);
};

async function signedOut(b, url, w, h) {
  const tag = `${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h });
  const cdp = touch && engine === 'chromium' ? await ctx.newCDPSession(page) : null;
  try {
    await page.goto(url);
    await ready(page);
    const s = await waitFor(async () => {
      const v = await space(page);
      return v && v.sheets > 0 ? v : null;
    }, 10000);
    check(`${tag} signed out scene shows sheets`, s && s.sheets > 0, `sheets ${s?.sheets}`);
    check(`${tag} signed out shows the word demo`, await page.getByText('demo', { exact: true }).isVisible());
    const f = await fill(page);
    check(`${tag} the demo scene fills the canvas`, f.ok, f.text);
    const box = await page.locator('[aria-roledescription=space]').boundingBox();
    const before = await labels(page);
    await drag(page, touch, cdp, box.x + box.width * 0.82, box.y + box.height * 0.9, box.x + box.width * 0.42, box.y + box.height * 0.9);
    await page.waitForTimeout(600);
    const after = await labels(page);
    const moved = before.length && after.length ? Math.max(...before.map((a, i) => Math.hypot(a.x - (after[i]?.x ?? a.x), a.y - (after[i]?.y ?? a.y)))) : 0;
    check(`${tag} a drag turns the demo scene`, moved > 8, `label moved ${moved.toFixed(1)} px`);
    if (w >= 1000) {
      const pill = page.getByRole('link', { name: 'Sign in with GitHub' });
      const spot = await pill.boundingBox();
      const sized = () =>
        pill.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return { width: r.width, mid: r.top + r.height / 2 };
        });
      const calm = await sized();
      await page.mouse.move(spot.x + spot.width / 2, spot.y + spot.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(220);
      const down = await sized();
      await page.mouse.move(spot.x + spot.width / 2, spot.y + spot.height + 200);
      await page.mouse.up();
      const small = down.width / calm.width;
      check(`${tag} while the sign in button is held down the button has no vertical move and a scale between 0.95 and 0.99`, small >= 0.95 && small <= 0.99 && Math.abs(down.mid - calm.mid) < 0.5, `scale ${small.toFixed(3)}, moved ${(down.mid - calm.mid).toFixed(2)} px`);
    }
    const thumb = page.locator('[data-slot=slider-thumb]');
    const tb = await thumb.boundingBox();
    const track = await page.locator('[data-slot=slider]').boundingBox();
    await drag(page, touch, cdp, tb.x + tb.width / 2, tb.y + tb.height / 2, track.x + track.width * 0.35, tb.y + tb.height / 2);
    await page.waitForTimeout(300);
    const dragged = await readout(page);
    await page.waitForTimeout(700);
    const rested = await readout(page);
    check(`${tag} the slider moves by pointer`, Math.abs(dragged - (START + 0.35 * (END - START))) <= 40 && rested === dragged, `${clock(dragged)} then ${clock(rested)}`);
    await thumb.focus();
    await page.keyboard.press('End');
    const last = await readout(page);
    await page.keyboard.press('ArrowLeft');
    const back = await readout(page);
    check(`${tag} the slider moves by keyboard`, last === END && back === END - 1, `End gives ${clock(last)}, ArrowLeft gives ${clock(back)}`);
    const o = await overflow(page);
    check(`${tag} signed out has nothing wider than the screen`, o.scroll <= 0 && !o.wide.length, JSON.stringify(o));
    check(`${tag} signed out has no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

const sure = (page) =>
  page.evaluate(() => {
    const role = new Map();
    for (const x of window.__scene.drawn().bodies) if (x.id && !role.has(x.id)) role.set(x.id, x.role);
    const sheet = (s) => (role.get(s.id) === 'sheet' ? 0 : 1);
    return window.__scene
      .spots()
      .filter((s) => window.__scene.pick(s.x, s.y)?.id === s.id)
      .reverse()
      .sort((a, z) => sheet(a) - sheet(z));
  });

async function openPanel(page, touch, edge = 30) {
  const box = await page.locator('[aria-roledescription=space]').boundingBox();
  const order = (await sure(page)).filter((s) => s.x > edge && s.x < box.width - edge && s.y > edge && s.y < box.height - edge);
  for (const s of order.slice(0, 10)) {
    await press(page, touch, box.x + s.x, box.y + s.y);
    const id = await waitFor(() => panelOf(page), 2000);
    if (id) return id;
  }
  return null;
}

async function plateSpot(page) {
  const box = await page.locator('[aria-roledescription=space]').boundingBox();
  const at = await page.evaluate(() => {
    const e = window.__scene.extent();
    for (let y = Math.round(e.y1); y > e.y0; y -= 4)
      for (let x = Math.round(e.x0); x < e.x1; x += 4) {
        const hit = window.__scene.pick(x, y);
        if (hit && !hit.id && hit.stack !== null && [-6, 6].every((d) => window.__scene.pick(x + d, y + d)?.stack === hit.stack && !window.__scene.pick(x + d, y + d)?.id)) return { x, y, stack: hit.stack };
      }
    return null;
  });
  return at ? { ...at, x: box.x + at.x, y: box.y + at.y } : null;
}

async function signedIn(b, url, w, h) {
  const tag = `${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h, signedIn: true, flags: { every: '2500', connect: '900' } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
  const cdp = touch && engine === 'chromium' ? await ctx.newCDPSession(page) : null;
  try {
    await page.goto(url);
    await ready(page);
    await page.waitForTimeout(800);
    const box = await page.locator('[aria-roledescription=space]').boundingBox();
    const projects = page.locator('[aria-label=Projects]');
    await projects.getByRole('radio', { name: 'All', exact: true }).click();
    const all = await fill(page);
    check(`${tag} All fills the canvas`, all.ok, all.text);
    await projects.getByRole('radio', { name: 'harbor', exact: true }).click();
    const one = await fill(page);
    check(`${tag} one project fills the canvas`, one.ok, one.text);
    const alone = await shownPlates(page);
    check(`${tag} only the chosen plate shows`, alone === 1, `${alone} plate names`);
    await projects.getByRole('radio', { name: 'All', exact: true }).click();
    await page.waitForTimeout(700);

    const picked = () => page.evaluate(() => [...document.querySelectorAll('[aria-label=Projects] [role=radio][aria-checked=true]')].map((e) => e.textContent).join());
    const plate = await plateSpot(page);
    if (plate) await press(page, touch, plate.x, plate.y);
    const chosen = await waitFor(async () => ((await picked()) !== 'All' ? await picked() : null), 3000);
    await page.waitForTimeout(900);
    const one1 = await shownPlates(page);
    const again = await plateSpot(page);
    if (again) await press(page, touch, again.x, again.y);
    const all1 = await waitFor(async () => (await picked()) === 'All', 3000);
    check(`${tag} a press on a stack away from any sheet shows that project alone and a second press shows all`, !!plate && !!chosen && plate.stack.endsWith(chosen) && one1 === 1 && !!again && all1, `${plate?.stack} gives ${chosen} with ${one1} plate name, then ${await picked()}`);
    await page.waitForTimeout(900);

    const id = await openPanel(page, touch);
    check(`${tag} a press on a sheet opens the panel`, !!id, `item ${id}`);
    if (id) {
      const pin = page.locator(`[data-panel="${id}"] [role=switch]`);
      const was = await pin.getAttribute('aria-checked');
      const pins0 = (await space(page)).pins;
      await press(page, touch, ...(await pin.boundingBox().then((r) => [r.x + r.width / 2, r.y + r.height / 2])));
      const now = await waitFor(async () => ((await pin.getAttribute('aria-checked')) !== was ? await pin.getAttribute('aria-checked') : null), 3000);
      const pins1 = (await space(page)).pins;
      check(`${tag} Pin changes state`, now && now !== was && pins1 === pins0 + (was === 'true' ? -1 : 1), `${was} to ${now}, pins ${pins0} to ${pins1}`);
      await page.keyboard.press('Escape');
      await waitFor(() => page.evaluate(() => !document.querySelector('[data-panel], [data-slot=sheet-overlay], [data-slot=popover-content]')), 3000);
      await page.waitForTimeout(300);
    }

    if (touch && cdp) {
      const before = await labels(page);
      await pinch(page, cdp, box.x + box.width / 2, box.y + box.height / 2, 60, 200);
      await page.waitForTimeout(600);
      const after = await labels(page);
      const moved = before.length && after.length ? Math.max(...before.map((a, i) => Math.hypot(a.x - (after[i]?.x ?? a.x), a.y - (after[i]?.y ?? a.y)))) : 0;
      check(`${tag} pinch zooms the scene`, moved > 8, `label moved ${moved.toFixed(1)} px`);
    } else if (touch) console.log(`NOTE ${tag} two finger touch is sent through the Chrome DevTools protocol, so the pinch check is done in Chrome only`);

    const b0 = (await space(page)).sheets;
    const grew = await waitFor(async () => {
      const v = (await space(page)).sheets;
      return v > b0 ? v : null;
    }, 9000);
    check(`${tag} a live item raises the sheet count`, !!grew, `${b0} to ${grew}`);

    const thumb = page.locator('[data-slot=slider-thumb]');
    const stamp = ((await page.locator('[data-readout]').textContent().catch(() => '')) ?? '').trim();
    check(`${tag} the space view keeps the time slider and the clock`, (await page.locator('[data-slot=slider]').count()) === 1 && (await thumb.count()) === 1 && /\d\d:\d\d$/.test(stamp), stamp);
    const tb = await thumb.boundingBox();
    const track = await page.locator('[data-slot=slider]').boundingBox();
    const before = (await space(page)).sheets;
    await drag(page, touch, cdp, tb.x + tb.width / 2, tb.y + tb.height / 2, track.x + track.width * 0.35, tb.y + tb.height / 2);
    await page.waitForTimeout(900);
    const sunk = (await space(page)).sheets;
    check(`${tag} the scrubber takes sheets off the stacks`, sunk < before, `${before} to ${sunk}`);
    await thumb.focus();
    await page.keyboard.press('End');
    await page.waitForTimeout(500);

    await page.getByRole('button', { name: 'Add agent' }).click();
    await page.waitForSelector('[data-product]');
    const products = await page.locator('[data-product]').count();
    check(`${tag} Add agent lists the products`, products === 9, `${products} products`);
    await page.locator('[data-product=claude]').click();
    const claude = page.locator('[data-path=claude]');
    const link = (await claude.locator('a').first().getAttribute('href')) ?? '';
    const filled = `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=agent-ctx&connectorUrl=${encodeURIComponent(`${new URL(url).origin}/mcp`)}`;
    const todo = await claude.locator('li').count();
    check(`${tag} the Claude entry opens the filled connector dialog and leaves two steps`, link === filled && todo === 2, `${link.split('?')[1] ?? 'no query'}, ${todo} steps`);
    await page.getByRole('button', { name: 'All agents' }).click();
    await page.locator('[data-product=claude-code]').click();
    const plugin = page.locator('[data-path=claude-code]');
    const lines = await plugin.locator('code').allTextContents();
    const old = (await plugin.locator('a').count()) + (await plugin.locator('li').count());
    const copies = await plugin.getByRole('button', { name: 'Copy' }).count();
    check(`${tag} the Claude Code path is the plugin line and then /mcp`, old === 0 && copies === 2 && lines.length === 2 && /^\/plugin install agent-ctx --marketplace \S+\/agent-ctx$/.test(lines[0]) && lines[1] === '/mcp', `${old} links and list steps, ${lines.join(' then ')}`);
    await page.getByRole('button', { name: 'All agents' }).click();
    await page.locator('[data-product=cursor]').click();
    const href = await page.locator('[data-path=cursor] a').first().getAttribute('href');
    check(`${tag} the Cursor entry links to cursor://`, href?.startsWith('cursor://'), href?.slice(0, 48));
    await page.getByRole('button', { name: 'All agents' }).click();
    await page.locator('[data-product=gemini]').click();
    await page.locator('[data-path=gemini]').getByRole('button', { name: 'Copy' }).click();
    const t0 = Date.now();
    const joined = await waitFor(() => page.locator('[data-agent="Gemini CLI"]').count(), 4000, 50);
    const closed = await waitFor(() => page.evaluate(() => !document.querySelector('[data-path]')), 2000);
    check(`${tag} a new agent shows in the top bar and the list closes`, joined && closed, `${Date.now() - t0} ms after copy`);

    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('menuitem', { name: 'Rules' }).click();
    await page.waitForSelector('[data-rule]');
    const r0 = await page.locator('[data-rule]').count();
    const text = `Use tabs in the config files ${w}`;
    await page.getByRole('textbox', { name: 'New rule' }).fill(text);
    await page.getByRole('radio', { name: 'All projects' }).click();
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const r1 = await waitFor(async () => {
      const n = await page.locator('[data-rule]').count();
      return n > r0 ? n : null;
    }, 3000);
    check(`${tag} the Rules sheet adds a rule`, r1 === r0 + 1 && (await page.getByText(text).count()) > 0, `${r0} to ${r1}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('menuitem', { name: 'Merge projects' }).click();
    await page.locator('[data-merge=merge-from]').click();
    await page.getByRole('option', { name: 'field-notes' }).click();
    await page.locator('[data-merge=merge-into]').click();
    await page.getByRole('option', { name: 'harbor' }).click();
    await page.getByRole('button', { name: 'Merge', exact: true }).click();
    const closedMerge = await waitFor(() => page.evaluate(() => !document.querySelector('[role=dialog]')), 4000);
    const names = () => page.evaluate(() => [...document.querySelectorAll('[aria-label=Projects] [role=radio]')].map((e) => e.textContent));
    const merged = closedMerge && (await waitFor(async () => !(await names()).includes('field-notes'), 4000));
    const left = (await names()).length;
    check(`${tag} Merge projects folds one project into another`, merged && left === 3, `${left} choices left with All`);

    const o = await overflow(page);
    check(`${tag} signed in has nothing wider than the screen`, o.scroll <= 0 && !o.wide.length, JSON.stringify(o));
    check(`${tag} signed in has no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

const focused = (page) =>
  page.evaluate(() => {
    const e = document.activeElement;
    return e ? { label: e.getAttribute('aria-label') ?? '', text: (e.textContent ?? '').trim().slice(0, 40), role: e.getAttribute('role') ?? '', space: e.getAttribute('aria-roledescription') === 'space', name: e.getAttribute('name') ?? '', list: !!e.closest('[data-list]') } : null;
  });

async function tabTo(page, test, key = 'Tab', max = 40) {
  for (let i = 0; i < max; i++) {
    if (test(await focused(page))) return true;
    await page.keyboard.press(key);
  }
  return test(await focused(page));
}

const openByPress = async (page, touch) => !!(await openPanel(page, touch, 40));

async function keyboard(b, url) {
  const { ctx, page, errors } = await context(b, { w: 1440, h: 900, signedIn: true, flags: { quiet: '1' } });
  const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab';
  if (engine === 'webkit') console.log('NOTE In WebKit, as in Safari by default, buttons and links are reached with Option and Tab, so Alt+Tab is pressed in this walk');
  if (engine === 'firefox') console.log('NOTE In Playwright Firefox a microtask queued in a keydown listener is executed only after the Tab focus move, so focus stays in a Radix roving group on Shift+Tab, and Menu is reached with Tab from the page start instead');
  try {
    await page.goto(url);
    await ready(page);
    await page.waitForTimeout(600);
    const add = await tabTo(page, (f) => f?.text === 'Add agent', tab);
    check('keys reach Add agent by Tab', add);
    await page.keyboard.press('Enter');
    const listed = await waitFor(() => page.locator('[data-product]').count(), 3000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const f1 = await focused(page);
    check('Escape closes Add agent and focus returns to the Add agent button', listed && f1?.text === 'Add agent', JSON.stringify(f1));

    const scene = await tabTo(page, (f) => f?.space, tab);
    const data = await probe(page, 'data');
    const shown = new Set((await probe(page, 'drawn')).bodies.map((x) => x.id));
    const order = data.items.filter((i) => shown.has(i.id)).map((i, n) => ({ ...i, n })).sort((a, z) => a.created - z.created || a.n - z.n).map((i) => i.id);
    const walked = [];
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowUp']) {
      await page.keyboard.press(key);
      walked.push(await waitFor(async () => ((await told(page)) !== walked.at(-1) ? await told(page) : null), 1500, 30));
    }
    const said = ((await page.locator('[data-told]').textContent()) ?? '').trim();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await page.keyboard.press('ArrowLeft');
    const newest = await waitFor(() => told(page), 1500, 30);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const want = [0, 1, 2, 3, 4, 5, 4, 3].map((n) => order[n]);
    check('the arrow keys walk through the notes in time order', order.length > 20 && walked.join() === want.join() && newest === order.at(-1) && said === data.items.find((i) => i.id === want.at(-1))?.headline, `${walked.map((id) => order.indexOf(id)).join(' ')} then the newest is ${order.indexOf(newest)} of ${order.length}, card says ${said}`);

    const zoom = async () => (await probe(page, 'drawn')).zoom;
    const spots = async () => (await labels(page)).flatMap((l) => [l.x, l.y]);
    const apart = (a, z) => (a.length && a.length === z.length ? Math.max(...a.map((v, n) => Math.abs(v - z[n]))) : Infinity);
    const rest = { zoom: await zoom(), spots: await spots() };
    await page.keyboard.press('Shift+ArrowRight');
    await page.waitForTimeout(900);
    const turned = apart(await spots(), rest.spots) > 8;
    await page.keyboard.press('+');
    await page.waitForTimeout(900);
    const near = await zoom();
    await page.keyboard.press('Home');
    await page.waitForTimeout(1200);
    const home = { zoom: await zoom(), spots: await spots() };
    const points = await page.evaluate(() => window.__scene.spots().map((s) => ({ ...s, got: window.__scene.pick(s.x, s.y)?.id ?? null })));
    const off = points.filter((s) => s.got !== s.id);
    const box = await page.locator('[aria-roledescription=space]').boundingBox();
    const middle = (s) => Math.hypot(s.x - box.width / 2, s.y - box.height / 2);
    let known = null;
    for (let n = 0; n < 20 && !(known && middle(known) > 200); n++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(60);
      const aim = await told(page);
      known = points.find((s) => s.id === aim);
    }
    await page.keyboard.press('Enter');
    await waitFor(() => page.locator('[data-panel]').count(), 4000);
    await page.waitForTimeout(900);
    const close = await zoom();
    const moved = apart(await spots(), rest.spots);
    const card = await page.locator('[data-slot=popover-content]').boundingBox();
    const spot = (await probe(page, 'spots')).find((s) => s.id === known?.id);
    const held = !!card && !!spot && Math.abs(card.x + card.width / 2 - (box.x + spot.x)) < 40 && card.y + card.height <= box.y + spot.y + 4;
    const centred = !!spot && middle(spot) < 200 && moved > 8 && close >= rest.zoom - 0.05;
    await page.keyboard.press('Escape');
    await waitFor(() => page.evaluate(() => !document.querySelector('[data-panel]')), 3000);
    await page.waitForTimeout(900);
    const back = { zoom: await zoom(), spots: await spots() };
    check(
      'home, focus, back, project, spots, pick, turn and zoom of the scene all work',
      turned && near > rest.zoom * 1.15 && Math.abs(home.zoom - rest.zoom) < 0.05 && apart(home.spots, rest.spots) < 2 && points.length > 20 && off.length <= points.length * 0.1 && !!known && centred && held && Math.abs(back.zoom - rest.zoom) < 0.05 && apart(back.spots, rest.spots) < 2,
      `turn ${turned}, zoom ${rest.zoom.toFixed(1)} to ${near.toFixed(1)}, home ${home.zoom.toFixed(1)}, ${points.length - off.length} of ${points.length} spots reach the same note, focus brings the note ${known ? Math.round(middle(known)) : '?'} px from the middle to ${spot ? Math.round(middle(spot)) : '?'} px, card over the note ${held}, back ${back.zoom.toFixed(1)}`,
    );

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    const opened = await waitFor(() => page.locator('[data-panel]').count(), 4000);
    const inPanel = (await focused(page))?.role === 'switch';
    check('keys open a sheet panel from the scene', scene && !!opened && inPanel);
    const before = await page.locator('[data-panel] [role=switch]').getAttribute('aria-checked');
    await page.keyboard.press('Space');
    const after = await waitFor(async () => {
      const v = await page.locator('[data-panel] [role=switch]').getAttribute('aria-checked');
      return v !== before ? v : null;
    }, 3000);
    check('Space toggles Pin', !!after, `${before} to ${after}`);
    await page.keyboard.press('Escape');
    await waitFor(() => page.evaluate(() => !document.querySelector('[data-panel]')), 3000);
    await page.waitForTimeout(300);
    check('Escape closes the panel and focus returns to the scene', (await focused(page))?.space);

    if (engine === 'firefox') await page.locator('a[href="#space"]').focus();
    const menu = await tabTo(page, (f) => f?.label === 'Menu', engine === 'firefox' ? tab : `Shift+${tab}`, 12);
    await page.keyboard.press('Enter');
    await waitFor(() => page.getByRole('menuitem', { name: 'Rules' }).count(), 2000);
    await tabTo(page, (f) => f?.text === 'Rules', 'ArrowDown', 8);
    await page.keyboard.press('Enter');
    await page.getByRole('textbox', { name: 'New rule' }).waitFor();
    const r0 = await page.locator('[data-rule]').count();
    const input = await tabTo(page, (f) => f?.name === 'rule', tab, 30);
    await page.keyboard.type('Write tests before the fix');
    await page.keyboard.press('Enter');
    const added = await waitFor(async () => (await page.locator('[data-rule]').count()) === r0 + 1, 3000);
    check('keys open Rules from the menu and add a rule', menu && input && added);
    await page.keyboard.press('Escape');
    await waitFor(() => page.evaluate(() => !document.querySelector('[role=dialog]')), 3000);
    await page.waitForTimeout(300);
    check('Escape closes Rules and focus returns to Menu', (await focused(page))?.label === 'Menu');
    check('keyboard walk has no console error', !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

async function ink(page) {
  const e = await probe(page, 'extent');
  const box = await page.locator('[aria-roledescription=space]').boundingBox();
  const clip = { x: box.x + Math.max(0, e.x0), y: box.y + Math.max(0, e.y0), width: Math.min(e.w, e.x1) - Math.max(0, e.x0), height: Math.min(e.h, e.y1) - Math.max(0, e.y0) };
  const hide = await page.addStyleTag({ content: '[data-label], [data-told], [data-slot=popover-content], [data-slot=sheet-overlay], [data-slot=sheet-content] { visibility: hidden !important; }' });
  const shot = await page.screenshot({ clip });
  await hide.evaluate((el) => el.remove());
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const light = (i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const seen = new Map();
    for (let i = 0; i < d.length; i += 4) seen.set(Math.round(light(i)), (seen.get(Math.round(light(i))) ?? 0) + 1);
    const ground = [...seen].sort((a, z) => z[1] - a[1])[0][0];
    let sum = 0;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      const off = light(i) - ground;
      if (Math.abs(off) < 30) continue;
      sum += off;
      n++;
    }
    return n > 200 ? sum / n : 0;
  }, shot.toString('base64'));
}

async function limed(page) {
  const box = await page.locator('[aria-roledescription=space]').boundingBox();
  const hide = await page.addStyleTag({ content: '[data-label], [data-told] { visibility: hidden !important; }' });
  const shot = await page.screenshot({ clip: box });
  await hide.evaluate((el) => el.remove());
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const hue = (r, g, b) => {
      const max = Math.max(r, g, b);
      const spread = max - Math.min(r, g, b);
      return spread ? (max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4) * 60 : -1;
    };
    const token = getComputedStyle(document.documentElement).getPropertyValue('--rule').trim();
    const want = hue(...[1, 3, 5].map((i) => parseInt(token.slice(i, i + 2), 16)));
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 20 && Math.abs(hue(d[i], d[i + 1], d[i + 2]) - want) <= 14) n++;
    return { n, token, want };
  }, shot.toString('base64'));
}

async function theme(b, url, w, h) {
  const tag = `${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h, scheme: 'light', signedIn: true, flags: { quiet: '1' } });
  try {
    await page.goto(url);
    await ready(page);
    await page.waitForTimeout(800);
    const radios = page.locator('[aria-label=Projects]');
    const mine = w < 600 ? ((await radios.locator('[role=radio][aria-checked=true]').textContent()) ?? '').trim() : '';
    if (mine) {
      await radios.getByRole('radio', { name: 'harbor', exact: true }).click();
      await page.waitForTimeout(900);
    }
    const kept = await page.evaluate(() => {
      const el = document.querySelector('[aria-roledescription=space]');
      return { stacks: Number(el.dataset.stacks), frames: Number(el.dataset.frames), plates: [...el.querySelectorAll('[data-label=plate]')].map((e) => e.textContent), names: [...document.querySelectorAll('[aria-label=Projects] [role=radio]')].map((e) => e.textContent), sliders: document.querySelectorAll('[data-slot=slider]').length };
    });
    const pale = await limed(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(900);
    const deep = await limed(page);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForTimeout(900);
    check(
      `${tag} the space view keeps one stack for each shown project with the name of that project and the time slider, and draws the frames of the rules in the lime token in both themes`,
      kept.stacks === kept.plates.length && kept.stacks === (w < 600 ? 1 : 3) && kept.plates.every((n) => kept.names.includes(n)) && kept.sliders === 1 && kept.frames >= 1 && pale.n > 100 && deep.n > 100 && pale.token !== deep.token && [pale, deep].every((v) => v.want >= 62 && v.want <= 80),
      `${kept.stacks} stacks named ${kept.plates.join(', ')}, ${kept.sliders} slider, ${kept.frames} frames, ${pale.n} pixels in ${pale.token} and ${deep.n} pixels in ${deep.token}`,
    );
    if (mine) {
      await radios.getByRole('radio', { name: mine, exact: true }).click();
      await page.waitForTimeout(900);
    }
    const opened = await openByPress(page, touch);
    await page.waitForTimeout(700);
    const sheets0 = (await space(page)).sheets;
    const light = await ink(page);
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(900);
    const dark = await ink(page);
    const stillOpen = await page.locator('[data-panel]').count();
    const sheets1 = (await space(page)).sheets;
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForTimeout(900);
    const back = await ink(page);
    const open2 = await page.locator('[data-panel]').count();
    const sheets2 = (await space(page)).sheets;
    check(`${tag} the scene redraws in the new palette`, opened && light < -25 && dark > 25 && back < -25, `the lines stand ${light.toFixed(0)} then ${dark.toFixed(0)} then ${back.toFixed(0)} from the ground in luminance`);
    check(`${tag} the panel stays open and sheets stay through the switch`, stillOpen && open2 && sheets0 > 0 && sheets0 === sheets1 && sheets1 === sheets2, `sheets ${sheets0} ${sheets1} ${sheets2}`);
    check(`${tag} the switch has no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

async function reduced(b, url) {
  {
    const { ctx, page, errors } = await context(b, { w: 1440, h: 900, reduced: true });
    try {
      await page.goto(url);
      await ready(page);
      const t0 = await page.locator('[data-readout]').textContent();
      const n0 = (await space(page)).sheets;
      await page.waitForTimeout(2000);
      const t1 = await page.locator('[data-readout]').textContent();
      check('reduced motion leaves the demo still at the end of the day', t0 === t1 && n0 > 20, `${t0} then ${t1}, ${n0} sheets`);
      check('reduced motion demo has no console error', !errors.length, errors.join(' | '));
    } finally {
      await ctx.close();
    }
  }
  const { ctx, page } = await context(b, { w: 1440, h: 900, reduced: true, signedIn: true, flags: { every: '1500' } });
  try {
    await page.goto(url);
    await ready(page);
    await page.waitForTimeout(500);
    const body = async (id) => (await probe(page, 'drawn')).bodies.filter((x) => (id ? x.id === id : x.id));
    const known = new Set((await body()).map((x) => x.id));
    const fresh = await waitFor(async () => (await body()).find((x) => !known.has(x.id)) ?? null, 6000, 16);
    await page.waitForTimeout(500);
    const later = fresh ? (await body(fresh.id))[0] : null;
    check('reduced motion shows a live item at once', fresh && later && fresh.role === 'sheet' && later.role === 'sheet' && Math.hypot(later.x - fresh.x, later.y - fresh.y) < 3, fresh ? `a ${fresh.role} at first sight, a ${later?.role} ${Math.hypot(later.x - fresh.x, later.y - fresh.y).toFixed(1)} px away after 500 ms` : 'no live item');
  } finally {
    await ctx.close();
  }
}

async function rulesAndAgents(b, url, w, h) {
  const tag = `${w}x${h}`;
  const { ctx, page, errors } = await context(b, { w, h, signedIn: true, flags: { quiet: '1' } });
  try {
    await page.goto(url);
    await ready(page);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('menuitem', { name: 'Rules' }).click();
    await page.getByRole('textbox', { name: 'New rule' }).waitFor();
    const first = page.locator('[data-pending]').first();
    const id = await first.getAttribute('data-pending');
    const shown = (await first.locator('[data-line]').textContent())?.trim();
    const who = (await first.locator('.num').textContent())?.trim() ?? '';
    check(`${tag} a pending rule shows the delivered line and who proposed the rule`, shown === '"push to the release branch after each fix"' && /^Codex .+, harbor$/.test(who), `${shown} | ${who}`);
    await page.evaluate(([i]) => window.__mockEdit(i, 'push to main after each fix'), [id]);
    const kept0 = await page.locator('[data-rule]').count();
    await first.getByRole('button', { name: 'Accept' }).click();
    const told = await waitFor(async () => ((await page.locator('[data-changed]').textContent()) ?? '').trim() === 'This rule changed. Read the rule again before you accept.', 3000);
    const fresh = await waitFor(async () => ((await page.locator(`[data-pending="${id}"] [data-line]`).textContent()) ?? '').includes('push to main after each fix'), 3000);
    check(`${tag} Accept on a changed rule reloads and says so`, told && fresh && (await page.locator('[data-rule]').count()) === kept0);
    await page.locator(`[data-pending="${id}"]`).getByRole('button', { name: 'Accept' }).click();
    const accepted = await waitFor(async () => (await page.locator('[data-rule]').count()) === kept0 + 1 && !(await page.locator(`[data-pending="${id}"]`).count()), 3000);
    const keptLine = await page.locator(`[data-rule="${id}"] [data-line]`).textContent().catch(() => '');
    check(`${tag} Accept sends the shown line and the kept list shows that line`, accepted && keptLine?.trim() === '"push to main after each fix"', keptLine ?? '');
    await page.keyboard.press('Escape');
    await waitFor(() => page.evaluate(() => !document.querySelector('[role=dialog]')), 3000);
    await page.locator('[data-agent="Cursor"] button').click();
    await page.getByRole('menuitem', { name: 'Disconnect' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Disconnect' }).click();
    const gone = await waitFor(async () => (await page.locator('[data-agent="Cursor"]').count()) === 0, 3000);
    check(`${tag} Disconnect behind a confirmation takes the agent off the bar`, gone);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    const out = await waitFor(() => page.getByRole('link', { name: 'Sign in with GitHub' }).count(), 5000);
    check(`${tag} Sign out shows the signed out page`, !!out);
    check(`${tag} rules and agents have no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

async function noWebGL(url) {
  const b = await browser(['--disable-webgl', '--disable-3d-apis']);
  const { ctx, page, errors } = await context(b, { w: 1440, h: 900, signedIn: true, flags: { quiet: '1' } });
  try {
    await page.goto(url);
    const list = page.locator('[data-list]');
    await list.waitFor({ timeout: 15000 });
    const visible = await list.evaluate((e) => !e.classList.contains('sr-only') && e.getBoundingClientRect().width > 200);
    const heads = await list.locator('h2').allTextContents();
    const rows = await list.locator('button').count();
    check('without WebGL the plain list shows, grouped by project and agent', visible && heads.length >= 3 && rows > 50 && !(await page.locator('canvas').count()), `${heads.join(', ')}, ${rows} rows`);
    const first = list.locator('button').first();
    const text = (await first.locator('span').first().textContent())?.trim() ?? '';
    await first.click();
    await page.waitForSelector('[data-panel]');
    const panel = (await page.locator('[data-panel]').textContent()) ?? '';
    const sw = page.locator('[data-panel] [role=switch]');
    const was = await sw.getAttribute('aria-checked');
    await sw.click();
    const now = await waitFor(async () => ((await sw.getAttribute('aria-checked')) !== was ? true : null), 3000);
    await page.keyboard.press('Escape');
    await waitFor(() => page.evaluate(() => !document.querySelector('[data-panel]')), 3000);
    await page.waitForTimeout(300);
    const back = await page.evaluate(() => !!document.activeElement?.closest('[data-list]'));
    check('the list opens the same panel, Pin works and focus returns to the row', panel.includes(text) && now && back, `${text}, panel ${panel.includes(text)}, pin ${now}, back ${back}, focus ${JSON.stringify(await focused(page))}`);
    check('the list view has no console error', !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
    await b.close();
  }
}

const found = new Map();

async function scan(page, label) {
  const r = await new AxeBuilder({ page }).analyze();
  for (const v of r.violations) {
    const key = `${v.id} ${v.impact}`;
    const row = found.get(key) ?? { n: 0, where: new Set(), sample: v.nodes[0]?.target?.join(' ') ?? '', help: v.help };
    row.n += v.nodes.length;
    row.where.add(label);
    found.set(key, row);
  }
  const n = r.violations.reduce((a, v) => a + v.nodes.length, 0);
  check(`${label} has no accessibility violation`, n === 0, `${n} violations`);
}

async function access(b, url) {
  for (const scheme of (process.env.SCHEMES ?? 'light,dark').split(','))
    for (const [w, h] of sizesOf('1440x900,390x664')) {
      const tag = `${scheme} ${w}x${h}`;
      {
        const { ctx, page } = await context(b, { w, h, scheme });
        try {
          await page.goto(url);
          await ready(page);
          await page.locator('[data-slot=slider-thumb]').focus();
          await page.keyboard.press('End');
          await page.waitForTimeout(800);
          await scan(page, `${tag} signed out`);
        } finally {
          await ctx.close();
        }
      }
      const { ctx, page, touch } = await context(b, { w, h, scheme, signedIn: true, flags: { quiet: '1' } });
      try {
        await page.goto(url);
        await ready(page);
        await page.waitForTimeout(800);
        await scan(page, `${tag} space`);
        if (await openByPress(page, touch)) {
          await page.waitForTimeout(500);
          await scan(page, `${tag} panel`);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(500);
        } else console.log(`${tag} panel did not open`);
        await page.getByRole('button', { name: 'Add agent' }).click();
        await page.waitForSelector('[data-product]');
        await page.waitForTimeout(300);
        await scan(page, `${tag} add agent`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        await page.getByRole('button', { name: 'Menu' }).click();
        await page.getByRole('menuitem', { name: 'Rules' }).click();
        await page.getByRole('textbox', { name: 'New rule' }).waitFor();
        await page.waitForTimeout(300);
        await scan(page, `${tag} rules`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        await page.getByRole('button', { name: 'Menu' }).click();
        await page.getByRole('menuitem', { name: 'Merge projects' }).click();
        await page.locator('[data-merge=merge-from]').waitFor();
        await page.waitForTimeout(300);
        await scan(page, `${tag} merge`);
      } finally {
        await ctx.close();
      }
    }
  for (const [key, row] of found) console.log(`${key}  ${row.n} nodes in ${[...row.where].length} screens  ${row.help}  ${row.sample}`);
}

const visibleWords = (page) =>
  page.evaluate(() => {
    const hidden = (el) => {
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        if (cs.overflow === 'hidden' && r.width <= 1 && r.height <= 1) return true;
      }
      return false;
    };
    const words = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const text = (n.textContent ?? '').trim();
      if (!el || !text) continue;
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.bottom <= 0 || r.top >= innerHeight || hidden(el)) continue;
      const agent = !!el.closest('[data-label=agent]') || (!!el.closest('[data-agent]') && !el.classList.contains('num'));
      for (const w of text.split(/\s+/).filter(Boolean)) words.push({ w, agent });
    }
    return words;
  });

const screens = [
  { name: 'signed out', signedIn: false, limit: 27, skipAgents: false },
  { name: 'signed in', signedIn: true, limit: 40, skipAgents: true },
];

async function wordCount(b, url) {
  for (const [w, h] of sizesOf('1440x900,390x664'))
    for (const s of screens) {
      const { ctx, page } = await context(b, { w, h, signedIn: s.signedIn, flags: { quiet: '1' } });
      try {
        await page.goto(url);
        await ready(page);
        if (!s.signedIn) {
          await page.locator('[data-slot=slider-thumb]').focus();
          await page.keyboard.press('End');
        }
        await page.waitForTimeout(1200);
        const all = await visibleWords(page);
        const counted = all.filter((x) => !(s.skipAgents && x.agent));
        const n = counted.length;
        check(`${s.name} ${w}x${h} shows at most ${s.limit} words`, n <= s.limit, `${n} words${s.skipAgents ? `, ${all.length - n} agent name words not counted` : ''}`);
        console.log(`  ${counted.map((x) => x.w).join(' ')}`);
      } finally {
        await ctx.close();
      }
    }
}

async function seek(page, minute) {
  await page.locator('[data-slot=slider-thumb]').focus();
  await page.keyboard.press('Home');
  for (let n = 0; n < Math.floor(minute / 10); n++) await page.keyboard.press('Shift+ArrowRight');
  for (let n = 0; n < minute % 10; n++) await page.keyboard.press('ArrowRight');
  await settled(page);
  await page.waitForTimeout(200);
}

function given(d, t) {
  const notes = d.items.filter((i) => i.kind !== 'rule');
  const born = new Map(notes.map((i) => [i.id, i.created]));
  return {
    streams: new Set(notes.map((i) => i.agent)).size,
    lanes: new Set([...d.agents, ...notes.map((i) => i.agent), ...d.reads.map((r) => r.agent)]).size,
    sheets: notes.filter((i) => i.created <= t).length,
    blue: new Set(d.reads.filter((r) => born.has(r.item) && Math.max(r.at, born.get(r.item)) <= t).map((r) => r.item)).size,
    frames: d.items.filter((i) => i.kind === 'rule' && (i.status === 'active' || i.status === 'pending') && i.created <= t).length,
  };
}

async function story(b, url, w, h) {
  const tag = `${w}x${h}`;
  const { ctx, page, errors } = await context(b, { w, h });
  try {
    await page.goto(url);
    await ready(page);
    const rows = [];
    const early = [];
    let from = 0;
    for (const minute of [0, 45, 135, 240, 465, 545, 600]) {
      await seek(page, minute);
      const d = await probe(page, 'data');
      if (!minute) from = d.time;
      const want = given(d, d.time);
      const got = await space(page);
      const seen = (await probe(page, 'drawn')).bodies.filter((x) => x.id);
      const sheets = seen.filter((x) => x.role === 'sheet');
      const by = new Map(d.items.map((i) => [i.id, i]));
      const read = (id) => d.reads.some((r) => r.item === id && r.at <= d.time);
      for (const x of seen) {
        if ((x.role === 'sheet' || x.role === 'bar') && by.get(x.id).created > d.time) early.push(`${clock(START + minute)} ${x.role} ${by.get(x.id).headline}`);
        if ((x.role === 'lift' || x.role === 'sent' || (x.role === 'sheet' && x.tone === 'blue')) && !read(x.id)) early.push(`${clock(START + minute)} blue ${x.role} ${by.get(x.id).headline}`);
      }
      const same = Object.keys(want).every((k) => got[k] === want[k]) && sheets.length === want.sheets && sheets.filter((x) => x.tone === 'blue').length === want.blue && new Set(seen.filter((x) => x.role === 'bar').map((x) => x.id)).size === want.frames;
      rows.push({ minute, ok: same && d.time === from + minute * MIN, text: `${clock(START + minute)} ${Object.keys(want).map((k) => `${k} ${got[k]} of ${want[k]}`).join(', ')}` });
    }
    const end = await space(page);
    check(`${tag} the streams, sheets, blue sheets, lanes and frames are the ones of the data at seven times of the day`, rows.length === 7 && rows.every((r) => r.ok) && end.sheets > 20 && end.blue > 3 && end.frames === 2, rows.filter((r) => !r.ok).map((r) => r.text).join(' | ') || rows.at(-1).text);
    check(`${tag} no sheet, no blue slab and no frame is drawn ahead of the present time`, rows.length === 7 && !early.length, [...new Set(early)].slice(0, 4).join(' | '));
    check(`${tag} the day in the scene has no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

async function areas(b, url, w, h) {
  const tag = `${w}x${h}`;
  const { ctx, page, errors, touch } = await context(b, { w, h });
  try {
    await page.goto(url);
    await ready(page);
    const small = [];
    const missed = [];
    let count = 0;
    let free = 0;
    let tried = 0;
    for (const minute of [220, 600]) {
      await seek(page, minute);
      await page.evaluate(() => document.activeElement?.blur());
      await page.waitForTimeout(400);
      const got = await page.evaluate(() => {
        const s = window.__scene;
        const root = document.querySelector('[aria-roledescription=space]');
        const boxes = new Map();
        const each = (f) => {
          for (let y = 0; y < root.clientHeight; y++)
            for (let x = 0; x < root.clientWidth; x++) {
              const id = s.pick(x + 0.5, y + 0.5)?.id;
              if (id) f(id, x, y);
            }
        };
        each((id, x, y) => {
          const r = boxes.get(id) ?? { x0: x, x1: x, y0: y, y1: y, n: 0, sx: 0, sy: 0, far: Infinity };
          boxes.set(id, { ...r, x0: Math.min(r.x0, x), x1: Math.max(r.x1, x), y0: Math.min(r.y0, y), y1: Math.max(r.y1, y), n: r.n + 1, sx: r.sx + x, sy: r.sy + y });
        });
        each((id, x, y) => {
          const r = boxes.get(id);
          const far = Math.hypot(x - r.sx / r.n, y - r.sy / r.n);
          if (far < r.far && [-1.5, 1.5].every((dx) => [-1.5, 1.5].every((dy) => s.pick(x + 0.5 + dx, y + 0.5 + dy)?.id === id))) Object.assign(r, { far, px: x + 0.5, py: y + 0.5 });
        });
        const seen = new Map();
        for (const x of s.drawn().bodies) if (x.id && !seen.has(x.id)) seen.set(x.id, x);
        return [...seen].map(([id, x]) => ({ id, role: x.role, alone: [...seen.values()].every((o) => o.id === id || Math.hypot(o.x - x.x, o.y - x.y) > 24), ...(boxes.get(id) ?? { n: 0 }) }));
      });
      count += got.length;
      free += got.filter((r) => r.alone).length;
      for (const r of got) {
        const [wide, high] = [r.x1 - r.x0 + 1, r.y1 - r.y0 + 1];
        if (!r.n) small.push(`${clock(START + minute)} ${r.role} out of reach`);
        else if (r.alone ? Math.min(wide, high) < 24 : Math.max(wide, high) < 24) small.push(`${clock(START + minute)} ${r.role} ${r.alone ? 'alone' : 'in a pile'} ${wide} by ${high}`);
      }
      const box = await page.locator('[aria-roledescription=space]').boundingBox();
      const picks = ['ride', 'sheet', 'sent', 'bar'].map((role) => got.filter((r) => r.role === role && r.px !== undefined).sort((a, z) => a.n - z.n)[0]).filter(Boolean);
      for (const r of picks) {
        tried++;
        if (touch) {
          await page.touchscreen.tap(box.x + r.px, box.y + r.py);
          const id = await waitFor(() => panelOf(page), 2500);
          if (id !== r.id) missed.push(`${r.role} tap gave ${id}`);
          await page.locator('[data-slot=sheet-close]').tap().catch(() => {});
        } else {
          await page.mouse.move(box.x + r.px, box.y + r.py);
          const over = await waitFor(async () => ((await told(page)) === r.id ? r.id : null), 1500, 30);
          await page.mouse.click(box.x + r.px, box.y + r.py);
          const id = await waitFor(() => panelOf(page), 2500);
          if (over !== r.id || id !== r.id) missed.push(`${r.role} hover gave ${over} and press gave ${id}`);
          await page.keyboard.press('Escape');
        }
        await waitFor(async () => !(await panelOf(page)), 3000);
        await page.mouse.move(2, 2);
        await page.locator('[aria-roledescription=space]').focus();
        await page.keyboard.press('Home');
        await page.waitForTimeout(900);
      }
    }
    check(`${tag} every note and every rule frame is in reach of a pointer at home view, at least 24 by 24 px for a body that stands alone and 24 px along a strip in a stack or a pile`, count > 40 && free >= 3 && !small.length, `${count} bodies, ${free} alone${small.length ? `, ${small.slice(0, 4).join(' | ')}` : ''}`);
    check(`${tag} a real pointer on the smallest hit area of each kind reaches the same note`, tried >= 4 && !missed.length, `${tried} tries${missed.length ? `, ${missed.slice(0, 3).join(' | ')}` : ''}`);
    check(`${tag} the hit areas have no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

async function scale(b, url) {
  const { ctx, page, errors, touch } = await context(b, { w: 1440, h: 900, signedIn: true, flags: { quiet: '1', many: '500' } });
  await countDraws(ctx);
  try {
    await page.goto(url);
    await ready(page);
    await page.waitForTimeout(1200);
    const s = await space(page);
    const mark = async () => ({ ...(await probe(page, 'info')), draws: await draws(page) });
    const thumb = page.locator('[data-slot=slider-thumb]');
    const marks = [await mark()];
    for (const share of [0.4, 0.7]) {
      const tb = await thumb.boundingBox();
      const track = await page.locator('[data-slot=slider]').boundingBox();
      await drag(page, touch, null, tb.x + tb.width / 2, tb.y + tb.height / 2, track.x + track.width * share, tb.y + tb.height / 2);
      await page.waitForTimeout(900);
      marks.push(await mark());
    }
    await thumb.focus();
    await page.keyboard.press('End');
    await page.waitForTimeout(900);
    marks.push(await mark());
    const per = (marks.at(-1).draws - marks[0].draws) / Math.max(1, marks.at(-1).frames - marks[0].frames);
    const o = await overflow(page);
    check('with 500 notes of 5 agents in one project the scene needs at most 40 draw calls', s.sheets === 500 && s.streams === 5 && s.lanes === 5 && marks.every((m) => m.calls > 0 && m.calls <= 40) && marks.at(-1).frames > marks[0].frames + 10 && per > 0 && per <= 40, `${s.sheets} sheets, ${s.streams} streams, ${marks.map((m) => m.calls).join(' ')} calls by the renderer, ${per.toFixed(1)} draws a frame at the graphics card`);
    check('no geometry is built while the time moves', marks.every((m) => m.geometries === marks[0].geometries && m.geometries > 0), `${marks.map((m) => m.geometries).join(' ')} geometries`);
    check('the scene with 500 notes has no console error and no horizontal scroll', !errors.length && o.scroll <= 0 && !o.wide.length, errors.join(' | ') || JSON.stringify(o));
  } finally {
    await ctx.close();
  }
}

async function cards(b, url, w, h) {
  const tag = `${w}x${h}`;
  const { ctx, page, errors } = await context(b, { w, h });
  try {
    await page.goto(url);
    await ready(page);
    await page.evaluate(() => {
      const seen = (window.__wide = { most: 0, cards: new Set(), out: 0 });
      const root = document.documentElement;
      const card = document.querySelector('[data-card]');
      const edge = () => {
        const out = card.getBoundingClientRect().right - document.querySelector('[aria-roledescription=space]').getBoundingClientRect().right;
        if (card.hasAttribute('data-told')) seen.out = Math.max(seen.out, Math.round(out));
      };
      const look = () => {
        seen.most = Math.max(seen.most, root.scrollWidth - root.clientWidth, Math.round(innerWidth - root.clientWidth));
        edge();
        const id = card.getAttribute('data-told');
        if (id) seen.cards.add(id);
        requestAnimationFrame(look);
      };
      new MutationObserver(edge).observe(card, { attributes: true, childList: true, subtree: true, characterData: true });
      look();
    });
    await page.locator('[data-slot=slider-thumb]').focus();
    await page.keyboard.press('Home');
    for (let n = 0; n < 60; n++) {
      await page.keyboard.press('Shift+ArrowRight');
      await page.waitForTimeout(n % 3 ? 40 : 260);
    }
    await page.waitForTimeout(900);
    const wide = await page.evaluate(() => ({ most: window.__wide.most, out: window.__wide.out, cards: window.__wide.cards.size }));
    check(`${tag} no headline makes the page wider than the screen while the day moves`, wide.cards >= 5 && wide.most <= 0, `${wide.cards} headlines, the page ${wide.most} px too wide at most`);
    check(`${tag} no headline is cut at the edge of the scene`, wide.cards >= 5 && wide.out <= 0, `${wide.cards} headlines, ${wide.out} px past the scene at most`);
    check(`${tag} the headlines of the day have no console error`, !errors.length, errors.join(' | '));
  } finally {
    await ctx.close();
  }
}

async function part(name, f) {
  if (parts.length && !parts.some((p) => name.includes(p))) return;
  try {
    await f();
  } catch (e) {
    check(`${name} runs to the end`, false, String(e?.message ?? e).split('\n')[0]);
  }
}

const srv = await server();
try {
  const b = await browser();
  try {
    for (const [w, h] of sizes) {
      await part(`${w}x${h} signed out`, () => signedOut(b, srv.url, w, h));
      await part(`${w}x${h} signed in`, () => signedIn(b, srv.url, w, h));
    }
    await part('1440x900 story of the day', () => story(b, srv.url, 1440, 900));
    await part('1440x900 hit areas', () => areas(b, srv.url, 1440, 900));
    await part('390x664 hit areas', () => areas(b, srv.url, 390, 664));
    await part('1440x900 headlines', () => cards(b, srv.url, 1440, 900));
    await part('390x664 headlines', () => cards(b, srv.url, 390, 664));
    await part('scale walk', () => scale(b, srv.url));
    await part('keyboard walk', () => keyboard(b, srv.url));
    await part('1440x900 theme switch', () => theme(b, srv.url, 1440, 900));
    await part('390x664 theme switch', () => theme(b, srv.url, 390, 664));
    await part('reduced motion', () => reduced(b, srv.url));
    await part('1440x900 rules and agents', () => rulesAndAgents(b, srv.url, 1440, 900));
    await part('390x664 rules and agents', () => rulesAndAgents(b, srv.url, 390, 664));
    await part('accessibility scan', () => access(b, srv.url));
    await part('word count', () => wordCount(b, srv.url));
  } finally {
    await b.close();
  }
  if (engine === 'chromium') await part('list without WebGL', () => noWebGL(srv.url));
  else console.log(`NOTE ${engine} has no flag to turn WebGL off, so the list check is done in Chrome only`);
} finally {
  await srv.stop();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
