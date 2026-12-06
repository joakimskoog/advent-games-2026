// Browser smoke: title and card, keyboard moves, swipe on a phone, card/HUD/board/tree fit at 1280x720, 390x844 and 844x390,
// treasures reaching the tree, the star payoff, game over + restart, release ignores dev links, the tile sheet, screenshots
// and stats().perf.
// Usage: node tools/smoke.mjs [--out shots]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : 'shots'); mkdirSync(out, { recursive: true });
const rel = pathToFileURL(resolve('index.html')).href, dev = pathToFileURL(resolve('dev.html')).href;
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' && !process.env.SMOKE_SOFTWARE ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const DESK = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const LAND = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
async function open(url, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errors = [], external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) external.push(r.url()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  return { ctx, page, errors, external };
}
const S = page => page.evaluate(() => window.stats());
const inView = (b, v) => b && b.x >= -.5 && b.y >= -.5 && b.x + b.width <= v.width + .5 && b.y + b.height <= v.height + .5;
const fits = async (page, sel) => inView(await page.locator(sel).boundingBox(), page.viewportSize());
const count = g => g.filter(Boolean).length;
const perfs = {};
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
async function layoutChecks(page, label, side) {
  const v = page.viewportSize(), st = await S(page), b = st.board, hud = await page.locator('#hud').boundingBox(), tr = st.tree.rect;
  const h = { left: hud.x, top: hud.y, right: hud.x + hud.width, bottom: hud.y + hud.height };
  ok(b.left >= 0 && b.top >= 0 && b.right <= v.width && b.bottom <= v.height, `${label}: board inside the screen (${Math.round(b.right - b.left)} px wide)`);
  ok((b.right - b.left) / 4 >= 50, `${label}: tiles are at least 50 CSS px`);
  ok(inView(hud, v) && hud.y + hud.height <= b.top, `${label}: score/best/restart sit above the board`);
  ok(st.tree.side === side && tr.left >= 0 && tr.top >= 0 && tr.right <= v.width && tr.bottom <= v.height, `${label}: the tree stands ${side === 'land' ? 'beside' : 'above'} the board, inside the screen`);
  ok(apart(tr, b) && apart(tr, h), `${label}: the tree overlaps neither the board nor the HUD`);
}
async function swipe(page, x0, y0, dx, dy) {
  const cdp = await page.context().newCDPSession(page), pt = (x, y) => [{ x, y, id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(x0, y0) });
  for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x0 + dx * i / 6, y0 + dy * i / 6) }); await wait(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

// ---- desktop, release build
{
  const { ctx, page, errors, external } = await open(rel, DESK);
  ok(await page.title() === 'Day 6: Mergy Christmas', 'page title is "Day 6: Mergy Christmas"');
  ok((await page.textContent('#card .day')) === 'Day 6' && (await page.textContent('#card h1')) === 'Mergy Christmas', 'start card shows Day 6 and the title');
  ok(/Arrow keys/.test(await page.textContent('#ctl')) && /W A S D/.test(await page.textContent('#ctl')) && (await page.textContent('#go')) === 'Click to start', 'desktop controls and "Click to start"');
  ok(/decorates the tree/.test(await page.textContent('#card .goal')) && /M/.test(await page.textContent('#ctl')), 'the card explains the tree and the M key');
  ok(!(await page.locator('#mute').getAttribute('class') || '').includes('on'), 'the sound button waits for the game to start');
  ok(await fits(page, '#card .page'), 'card fits 1280x720');
  await wait(300); await page.screenshot({ path: `${out}/desktop-start.png` });
  await page.click('#go'); await wait(300);
  let st = await S(page); ok(st.mode === 'play' && st.audio !== 'none' && count(st.grid) === 2, `click starts the game with two tiles and sound (${st.audio})`);
  await layoutChecks(page, '1280x720', 'land');
  await page.keyboard.press('KeyM'); let mu = (await S(page)).muted; await page.click('#mute'); const mu2 = (await S(page)).muted;
  ok(mu === true && mu2 === false && await fits(page, '#mute'), 'M and the sound button mute and unmute');
  let moved = 0;
  for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'KeyA', 'KeyW', 'KeyD', 'KeyS']) { const m0 = (await S(page)).moves; await page.keyboard.press(k); await wait(60); if ((await S(page)).moves > m0) moved++; }
  ok(moved >= 4, `arrow keys and WASD slide the board (${moved}/8 keys made a move)`);
  let toastIcon = false;
  for (let i = 0; i < 40; i++) { await page.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown'][i % 4]); await wait(30); toastIcon ||= await page.evaluate(() => !!document.querySelector('#toast.on img.ico')); }
  await wait(900); st = await S(page);   // a new treasure's mote takes .6 s to reach the tree
  ok(st.score > 0 && st.best === st.score && st.maxTier >= 3, `playing merges tiles and scores (score ${st.score}, best tile ${st.maxValue})`);
  ok(st.tree.deco === Math.min(10, st.maxTier), `every treasure reached hangs on the tree (tree shows tier ${st.tree.deco}, best tier ${st.maxTier})`);
  ok(await page.textContent('#score') === String(st.score), 'HUD shows the score');
  ok(toastIcon, 'a new treasure is introduced with its picture');
  await page.screenshot({ path: `${out}/desktop-play.png` });
  await page.keyboard.press('KeyR'); await wait(250); st = await S(page);
  ok(st.score === 0 && count(st.grid) === 2 && st.best > 0, 'R restarts and keeps the best score');
  ok(st.tree.deco <= 2 && !st.tree.star && st.tree.lit === 0, 'R also clears the tree');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); ok(external.length === 0, 'no network requests from file://');
  await wait(1200); perfs.desktop = (await S(page)).perf; await ctx.close();
}
{
  const { ctx, page } = await open(rel + '?skip=1&at=tiles', DESK); await wait(300);
  const st = await S(page); ok(st.mode === 'card' && st.maxTier < 11, 'the release build ignores dev links'); await ctx.close();
}
// ---- dev: the tile sheet, merging two Santa Hats, game over and Try again
{
  const { ctx, page, errors } = await open(dev + '?at=tiles', DESK); await wait(500);
  const tl = await S(page); ok(tl.maxTier === 11 && tl.tree.star && tl.tree.lit === tl.tree.bulbs, 'dev ?at=tiles shows the whole ladder and the lit tree'); await page.screenshot({ path: `${out}/desktop-tiles.png` });
  await page.goto(dev + '?at=tree'); await page.waitForFunction(() => window.stats && window.stats().mode === 'play'); await wait(400);
  let st = await S(page); ok(st.tree.deco === 10 && !st.tree.star && st.tree.lit === 0, 'dev ?at=tree hangs every treasure up to the Santa Hat, lights still off');
  await page.screenshot({ path: `${out}/desktop-tree.png` });
  await page.goto(dev + '?at=near&seed=3'); await page.waitForFunction(() => window.stats && window.stats().mode === 'play'); await wait(300);
  await page.keyboard.press('ArrowLeft'); await wait(250);
  st = await S(page); ok(st.star && st.maxTier === 11 && st.score >= 2048, 'merging two Santa Hats makes the Christmas Star');
  ok(st.mode === 'payoff' && !st.tree.star && st.tree.lit === 0, 'the payoff starts: star not on the tree yet, lights off');
  const m0 = st.moves; await page.keyboard.press('ArrowRight'); await wait(60);
  ok((await S(page)).moves === m0, 'moves wait while the star flies');
  await wait(800); await page.screenshot({ path: `${out}/desktop-star.png` });
  await wait(1100); st = await S(page);
  ok(st.tree.star && st.tree.lit < st.tree.bulbs, `the star lands on the tree top before the lights (${st.tree.lit}/${st.tree.bulbs} lit)`);
  await wait(800); st = await S(page);
  ok(st.tree.lit > 0 && st.tree.lit < st.tree.bulbs, `the lights come on strand by strand (${st.tree.lit}/${st.tree.bulbs} lit)`);
  await wait(1600); st = await S(page);
  ok(st.mode === 'play' && st.tree.lit === st.tree.bulbs && st.tree.snow > 200, `the tree is lit, heavy snow falls, play continues (snow ${st.tree.snow})`);
  await page.screenshot({ path: `${out}/desktop-lit.png` });
  const m1 = st.moves; await page.keyboard.press('ArrowRight'); await wait(150);
  ok((await S(page)).moves === m1 + 1, 'you can keep playing after the star');
  await page.goto(dev + '?at=over&seed=1'); await page.waitForFunction(() => window.stats && window.stats().mode === 'play');
  await page.keyboard.press('ArrowLeft');
  await wait(1800); st = await S(page);
  ok(st.mode === 'over' && !(await page.locator('#over').getAttribute('class')).includes('hide'), 'a full board shows the game-over card');
  ok(await fits(page, '#over .page'), 'game-over card fits 1280x720');
  const h2 = await page.locator('#over h2').boundingBox();
  ok(await page.textContent('#over h2') === 'The workshop is full' && h2.height < 80 && await page.locator('#overTxt img.ico').count() === 1, 'game-over title fits on one line and shows the best treasure');
  await page.screenshot({ path: `${out}/desktop-over.png` });
  await page.click('#again'); await wait(250); st = await S(page);
  ok(st.mode === 'play' && st.score === 0 && count(st.grid) === 2, 'Try again starts a fresh board');
  ok(errors.length === 0, `no console errors in dev ${errors.join(' | ')}`); await ctx.close();
}
// ---- phone portrait and landscape: tap to start, swipe anywhere, fit
for (const [name, opts, side] of [['390x844', PHONE, 'port'], ['844x390', LAND, 'land']]) {
  const { ctx, page, errors } = await open(rel, opts);
  ok((await page.textContent('#go')) === 'Tap to start' && /Swipe anywhere/.test(await page.textContent('#ctl')), `${name}: "Tap to start" and swipe instructions`);
  ok(await fits(page, '#card .page'), `${name}: card fits`);
  await wait(300); await page.screenshot({ path: `${out}/phone-${name}-start.png` });
  await page.tap('#go'); await wait(300);
  ok((await S(page)).mode === 'play', `${name}: tap starts`);
  await layoutChecks(page, name, side);
  const v = page.viewportSize();
  let moved = 0;
  for (const [dx, dy] of [[-120, 0], [0, -120], [120, 0], [0, 120], [-120, 10], [10, 120]]) {
    const m0 = (await S(page)).moves; await swipe(page, v.width * .5, v.height * .85, dx * .6, dy * .6); await wait(120); if ((await S(page)).moves > m0) moved++;
  }
  ok(moved >= 3, `${name}: swipes anywhere (even below the board) slide the tiles (${moved}/6)`);
  const m0 = (await S(page)).moves; await page.tap('#restart'); await wait(200);
  ok((await S(page)).moves === 0 && m0 > 0, `${name}: the restart button restarts`);
  for (let i = 0; i < 16; i++) { await page.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown'][i % 4]); await wait(30); }
  await wait(1200); await page.screenshot({ path: `${out}/phone-${name}-play.png` });
  ok(errors.length === 0, `${name}: no console errors ${errors.join(' | ')}`);
  perfs[name] = (await S(page)).perf; await ctx.close();
}
// ---- the payoff on a phone, portrait (screenshot) and its perf with heavy snow
{
  const { ctx, page, errors } = await open(dev + '?at=near&seed=3', PHONE); await page.waitForFunction(() => window.stats().mode === 'play'); await wait(300);
  await page.keyboard.press('ArrowLeft'); await wait(1300); await page.screenshot({ path: `${out}/phone-390x844-star.png` });
  await wait(4200); const st = await S(page); await page.screenshot({ path: `${out}/phone-390x844-lit.png` });
  ok(st.tree.star && st.tree.lit === st.tree.bulbs && st.mode === 'play', '390x844: the payoff plays out in portrait');
  ok(errors.length === 0, `390x844 payoff: no console errors ${errors.join(' | ')}`);
  perfs['390x844-payoff'] = st.perf; await ctx.close();
}
// ---- iPhone Silent mode: the start tap asks for the media playback route and starts the silent loop (as days 1 to 5)
{
  const IPHONE = { ...PHONE, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' };
  const ctx = await browser.newContext(IPHONE);
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } }));
  const page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(rel); await page.waitForFunction(() => window.stats);
  await page.tap('#go'); await wait(400); const st = await S(page);
  ok(st.session === 'playback' && st.route === 'playing' && st.audio === 'running', `iPhone: sound plays in Silent mode (session ${st.session}, silent loop ${st.route}, audio ${st.audio})`);
  ok(errors.length === 0, `iPhone: no page errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- reduced motion: no screen shake, soft flash, even at the star
{
  const { ctx, page, errors } = await open(dev + '?at=near&seed=3', { ...DESK, reducedMotion: 'reduce' }); await page.waitForFunction(() => window.stats().mode === 'play');
  await page.keyboard.press('ArrowLeft'); let shake = 0, flash = 0;
  for (let i = 0; i < 30; i++) { await wait(70); const st = await S(page); shake = Math.max(shake, st.shake); flash = Math.max(flash, st.flash); }
  ok(shake === 0 && flash <= .08, `reduced motion: no shake and a soft flash at the star (shake ${shake}, flash ${flash})`);
  ok(errors.length === 0, `reduced motion: no console errors ${errors.join(' | ')}`); await ctx.close();
}
await browser.close();
console.log('stats().perf', JSON.stringify(perfs));
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
