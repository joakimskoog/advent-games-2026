// Browser smoke: the start card and the release build ignoring dev links, sound and music, real keys walking out of the
// cabin, a real click chopping a dead tree and another sending you home to the stove, pause / resume / restart, a lost
// night and its retry from the watch's checkpoint, falling in the snow and waking by the stove, a storm, touch on phones
// (tap to start, drag to walk, tap the stove, the pause button), layout fit (HUD, buttons, tip, cards) at 1280x720,
// 390x844, 844x390 and 375x667, a whole night played by a bot at speed to the morning card, progress kept across a
// reload, screenshots in shots/ and stats().perf.
// Usage: node tools/smoke.mjs [--out shots] [--quick]   (PW_EXE=path/to/chrome when Chrome is elsewhere; --quick skips the whole night)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : 'shots'), quick = args.includes('--quick'); mkdirSync(out, { recursive: true });
const rel = pathToFileURL(resolve('index.html')).href, dev = pathToFileURL(resolve('dev.html')).href;
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' && !process.env.SMOKE_SOFTWARE ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const DESK = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const LAND = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const SMALL = { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
async function open(url, opts, ctx0) {
  const c = ctx0 || await browser.newContext(opts), page = await c.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf);
  return { ctx: c, page, errs, st: () => page.evaluate(() => window.stats()) };
}
const until = (page, fn, arg, ms = 15000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const hold = async (page, key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
// every visible box inside the viewport
const fits = (page, sel) => page.evaluate(sel => {
  const W = innerWidth, H = innerHeight, bad = [];
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).display === 'none' || el.closest('.hide')) continue;
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${el.id || el.className} ${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`);
  }
  return bad;
}, sel);
// the HUD panels, the buttons and the tip clear of each other, and the hero clear of all of them
const layoutOk = page => page.evaluate(() => {
  const s = stats(), bad = [], box = id => { const e = typeof id === 'string' ? document.querySelector(id) : id; const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).display !== 'none' ? r : null; };
  const hit = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const parts = { bars: box('#bars'), clock: box('#clock'), btns: box('#btns'), tip: document.getElementById('tip').classList.contains('hide') ? null : box('#tip span') };
  const names = Object.keys(parts);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (hit(parts[names[i]], parts[names[j]])) bad.push(`${names[i]} over ${names[j]}`);
  const [hx, hy] = s.screen.hero, hero = { left: hx - 10, right: hx + 10, top: hy - 30, bottom: hy };
  for (const n of names) if (hit(parts[n], hero)) bad.push(`${n} over the hero`);
  if (hx < 0 || hy < 0 || hx > innerWidth || hy > innerHeight) bad.push('hero off screen');
  return bad;
});
function touchOf(page) {
  return page.context().newCDPSession(page).then(cdp => {
    const ev = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    return {
      async tap(p) { await ev('touchStart', [p]); await page.waitForTimeout(40); await ev('touchEnd', []); await page.waitForTimeout(200); },
      async drag(from, to, holdMs) {
        await ev('touchStart', [from]);
        for (let k = 1; k <= 8; k++) await ev('touchMove', [[from[0] + (to[0] - from[0]) * k / 8, from[1] + (to[1] - from[1]) * k / 8]]);
        await page.waitForTimeout(holdMs); await ev('touchEnd', []); await page.waitForTimeout(150);
      },
    };
  });
}
const center = async (page, sel) => { const r = await page.locator(sel).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };

// ---- release build: the card, dev links ignored, keys, a click to chop, a click home, pause / resume / restart
{
  const { ctx, page, errs, st } = await open(rel + '?skip&at=storm&bot=idle&fast=9', DESK);
  await page.waitForTimeout(600);
  let s = await st();
  ok(s.mode === 'card' && (await page.title()) === 'Day 21: Shiver Bells', 'release: the start card, titled');
  ok(await page.evaluate(() => typeof window.dev === 'undefined' && typeof window.devHook === 'undefined'), 'release: no dev hooks (dev links ignored)');
  ok((await fits(page, '#card .page, #go')).length === 0, 'desktop: the start card fits');
  ok((await page.textContent('#ctl')).includes('WASD'), 'desktop: the card explains keys and clicks');
  await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.keyboard.press('Enter'); await page.waitForTimeout(900);
  s = await st();
  ok(s.mode === 'play' && s.t > 0.3, `Enter starts the night (t ${s.t})`);
  ok(s.audio === 'running' && s.music, `sound runs and the music is on (${s.audio})`);
  ok(s.inside && s.fuel > 60 && s.warmth === 100 && s.chances === 3, 'you start inside by a lit stove, warm, three chances');
  { const bad = [...await layoutOk(page), ...await fits(page, '#hud, #btns, #tip span')]; ok(bad.length === 0, 'desktop: HUD, buttons and tip fit and stay clear' + (bad.length ? ': ' + bad.join(', ') : '')); }
  await page.screenshot({ path: `${out}/desktop-start.png` });
  // keys: right a little to line up with the door, then down and out
  const x0 = s.p.x; await hold(page, 'KeyD', 300); s = await st(); ok(s.p.x > x0 + 8, `D walks right (${x0} -> ${s.p.x})`);
  await hold(page, 'ArrowDown', 1500); s = await st(); ok(!s.inside && s.p.y > 400, `the down arrow walks out of the door (y ${s.p.y})`);
  // a real click on the nearest dead tree: walk there and chop it
  s = await st();
  const tr = s.screen.tree, onScreen = tr && tr[0] > 0 && tr[1] > 0 && tr[0] < 1280 && tr[1] < 720;
  ok(onScreen, `a dead tree is in view from the yard (${tr})`);
  if (onScreen) {
    await page.mouse.click(tr[0], tr[1]); await page.waitForTimeout(150);
    s = await st(); ok(s.goal === 'chop', 'clicking a dead tree walks you to it, to chop');
    const got = await until(page, () => stats().carry.l === 1, null, 12000);
    s = await st(); ok(got && s.logs === 1, `it falls: a log in your arms (${s.trees} trees left)`);
    await page.waitForTimeout(400); await page.screenshot({ path: `${out}/desktop-log.png` });
    // a click on the cabin: home to the stove, and the log goes in (or in the box)
    s = await st(); const f0 = s.fuel; await page.mouse.click(s.screen.stove[0], s.screen.stove[1]); await page.waitForTimeout(150);
    s = await st(); ok(s.goal === 'stove', 'clicking the cabin sends you home to the stove');
    const fed = await until(page, () => stats().atStove && stats().carry.l === 0, null, 15000);
    s = await st(); ok(fed && (s.fuel > f0 + 5 || s.box.l > 0), `by the stove the log goes in (fuel ${f0} -> ${s.fuel}, box ${JSON.stringify(s.box)})`);
  }
  // music and pause
  await page.keyboard.press('KeyM'); s = await st(); ok(!s.music, 'M turns the music off');
  await page.keyboard.press('KeyM'); s = await st(); ok(s.music, 'and on');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100); s = await st(); const tp = s.t;
  await page.waitForTimeout(500); const s2 = await st(); ok(s.mode === 'pause' && s2.t === tp, 'Esc pauses, and the night waits');
  ok((await fits(page, '#pause .page')).length === 0, 'the pause card fits');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); s = await st(); ok(s.mode === 'play' && s.t > tp, 'Esc again resumes');
  await page.keyboard.press('KeyP'); await page.keyboard.press('KeyR'); await page.waitForTimeout(300); s = await st();
  ok(s.mode === 'play' && s.t < 1 && s.logs === 0 && s.inside, 'P then R starts the night over');
  ok(errs.length === 0, 'release: no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- dev moments: a lost night and its retry, falling in the snow, a storm
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=lost', DESK);
  const lost = await until(page, () => stats().mode === 'lost', null, 8000);
  let s = await st();
  ok(lost && s.dead === 'fire', 'the fire going out loses the night');
  ok((await page.textContent('#lostT')).includes('fire') && (await page.textContent('#lostRetry')).includes('19:00'), 'the lost card offers the watch that began at 19:00');
  ok((await fits(page, '#lost .page')).length === 0, 'the lost card fits');
  await page.waitForTimeout(700); await page.screenshot({ path: `${out}/desktop-lost.png` });
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); s = await st();
  ok(s.mode === 'play' && Math.abs(s.t - 82.3) < 1 && s.retries === 1 && s.fuel > 5, `Enter retries from the checkpoint (t ${s.t}, 19:00)`);
  await page.evaluate(() => { dev.S.fuel = 0.2; dev.S.box = { l: 0, b: 0 }; dev.S.carry = { l: 0, b: 0 }; }); await until(page, () => stats().mode === 'lost', null, 5000);
  await page.click('#lostNew'); await page.waitForTimeout(300); s = await st();
  ok(s.mode === 'play' && s.t < 1, '"Start the night over" goes back to 15:00');
  ok(errs.length === 0, 'lost: no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=cold', DESK);
  await page.waitForTimeout(500); await page.screenshot({ path: `${out}/desktop-cold.png` });
  const fell = await until(page, () => stats().collapses === 1, null, 12000);
  let s = await st(); ok(fell && s.chances === 2 && s.carry.b + s.carry.l === 0, 'freezing out there: you fall, a chance and your wood lost');
  const woke = await until(page, () => stats().inside && stats().warmth >= 50, null, 8000);
  s = await st(); ok(woke && s.mode === 'play', 'you wake up inside, by the stove');
  await page.waitForTimeout(400);
  ok((await page.textContent('#hearts')).length > 0 && (await page.$$('#hearts i.on')).length === 2, 'the HUD shows two chances left');
  ok(errs.length === 0, 'cold: no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=storm', DESK);
  await page.waitForTimeout(1500); const s = await st();
  ok(s.storm && (await page.getAttribute('#hud', 'class') || '').includes('storm'), 'a storm: on, and the HUD shows it');
  await page.screenshot({ path: `${out}/desktop-storm.png` });
  ok(errs.length === 0, 'storm: no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- touch on phones: tap to start, drag to walk, tap the stove, the pause button; layout
for (const [name, opts] of [['phone', PHONE], ['landscape', LAND], ['small', SMALL]]) {
  const { ctx, page, errs, st } = await open(rel, opts);
  await page.waitForTimeout(400);
  ok((await fits(page, '#card .page, #go')).length === 0, `${name}: the start card fits`);
  if (name === 'phone') await page.screenshot({ path: `${out}/${name}-card.png` });
  const tc = await touchOf(page);
  await tc.tap(await center(page, '#go')); await page.waitForTimeout(600);
  let s = await st();
  ok(s.mode === 'play' && s.touch, `${name}: a tap starts the night, in touch mode`);
  ok((await page.textContent('#ctl')).includes('Drag'), `${name}: the card explains drag and tap`);
  { const bad = [...await layoutOk(page), ...await fits(page, '#hud, #btns, #tip span')]; ok(bad.length === 0, `${name}: HUD, buttons and tip fit and stay clear` + (bad.length ? ': ' + bad.join(', ') : '')); }
  const p0 = s.p, [cx, cy] = [opts.viewport.width / 2, opts.viewport.height / 2];
  await tc.drag([cx, cy], [cx + 50, cy + 10], 500); s = await st();
  ok(Math.hypot(s.p.x - p0.x, s.p.y - p0.y) > 8, `${name}: a drag walks (${p0.x},${p0.y} -> ${s.p.x},${s.p.y})`);
  s = await st(); await tc.tap(s.screen.stove);
  const there = await until(page, () => stats().atStove, null, 6000);
  ok(there, `${name}: a tap on the stove walks you to it`);
  await tc.tap(await center(page, '#bPause')); s = await st(); ok(s.mode === 'pause', `${name}: the pause button pauses`);
  ok((await fits(page, '#pause .page')).length === 0, `${name}: the pause card fits`);
  await tc.tap(await center(page, '#resume')); s = await st(); ok(s.mode === 'play', `${name}: Resume resumes`);
  await page.waitForTimeout(300); await page.screenshot({ path: `${out}/${name}-play.png` });
  ok(errs.length === 0, `${name}: no console errors` + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- a whole night, played by the person-like bot at 12x, to the morning card; progress kept across a reload
if (!quick) {
  const { ctx, page, errs, st } = await open(dev + '?fresh&bot=human&fast=12', DESK);
  const t0 = Date.now();
  await page.waitForTimeout(8000); let s = await st();
  ok(s.watch >= 1 && s.snaps >= 2, `the watches pass, each a checkpoint (${s.clock}, ${s.snaps} saved)`);
  const dawn = await until(page, () => stats().mode === 'dawn' || stats().mode === 'won', null, 45000);
  ok(dawn, 'the night ends at dawn');
  await page.waitForTimeout(2500); await page.screenshot({ path: `${out}/desktop-dawn.png` });
  const won = await until(page, () => stats().mode === 'won', null, 15000);
  s = await st(); ok(won && s.stars >= 1 && s.wins === 1 && s.best === s.stars, `the morning card: ${s.stars} stars, the win saved`);
  ok((await page.$$('#wonS i.on')).length === s.stars && (await page.textContent('#wonB')).includes('trees'), 'the card shows the stars and the night\'s tally');
  ok((await fits(page, '#won .page')).length === 0, 'the morning card fits');
  await page.waitForTimeout(700); await page.screenshot({ path: `${out}/desktop-won.png` });
  console.log(`     (the whole night at 12x took ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  ok(s.perf.fps >= 50, `smooth: ${s.perf.fps} fps, ${s.perf.cpuMs} ms of script a frame, ${s.perf.drawCalls} draw calls, ${s.perf.quads} quads`);
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); s = await st(); ok(s.mode === 'play' && s.t < 6 && s.logs === 0, 'Enter plays again from 15:00 (the bot plays on at 12x)');
  ok(errs.length === 0, 'whole night: no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  const r = await open(dev, null, ctx); await r.page.waitForTimeout(300);
  const b = await r.page.textContent('#bestL'); ok(/survived 1 time/.test(b), `progress kept across a reload ("${b}")`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
