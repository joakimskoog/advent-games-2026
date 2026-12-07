// Browser smoke: title and card, mouse aim / hold to fire / auto-reload, the shotgun power-up and the star blast
// from presents, HUD and card fit at 1280x720, 390x844 and 844x390, tap to shoot (a tap kills a toy, hold and
// slide keeps firing, a second finger), release ignores dev links, bot play-throughs of the whole route with the
// mouse and with touch only, getting knocked out and continuing, the boss phases, the payoff wave and the results
// card, iPhone audio route, reduced motion, screenshots in shots/ and stats().perf.
// Usage: node tools/smoke.mjs [--out shots] [--no-bot]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { playRun } from './bot.mjs';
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
const box = async (page, sel) => page.locator(sel).boundingBox();
const inView = (b, v) => b && b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= v.width + 0.5 && b.y + b.height <= v.height + 0.5;
const fits = async (page, sel) => inView(await box(page, sel), page.viewportSize());
const apart = (a, b) => !a || !b || a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
const waitFor = async (page, fn, ms = 20000) => { try { await page.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
const perfs = {};

// ---- desktop, release build
{
  const { ctx, page, errors, external } = await open(rel, DESK);
  ok(await page.title() === "Day 7: A Snowball's Chance", 'page title is "Day 7: A Snowball\'s Chance"');
  ok((await page.textContent('#card .day')) === 'Day 7' && (await page.textContent('#card h1')) === "A Snowball's Chance", 'start card shows Day 7 and the title');
  const ctl = await page.textContent('#ctl');
  ok(/Mouse/.test(ctl) && /click/.test(ctl) && /hold/.test(ctl) && /presents/.test(ctl) && (await page.textContent('#go')) === 'Click to start', 'desktop controls and "Click to start"');
  ok(await page.locator('button.tb, #bFire, #bReload, #bSwap, #bStar').count() === 0, 'no on-screen buttons to learn');
  ok(/Krampus/.test(await page.textContent('#card .goal')), 'the card states the goal');
  ok(await fits(page, '#card .page'), 'card fits 1280x720');
  await wait(400); await page.screenshot({ path: `${out}/desktop-start.png` });
  await page.click('#go'); await wait(400);
  let st = await S(page); ok(st.mode === 'play' && st.audio !== 'none' && st.music === 'ride', `click starts the run with sound and music (${st.audio})`);
  for (const sel of ['#score', '#hearts', '#gun']) ok(await fits(page, sel), `1280x720: ${sel} inside the screen`);
  ok(apart(await box(page, '#gun'), await box(page, '#hearts')) && apart(await box(page, '#score'), await box(page, '#hearts')), '1280x720: HUD panels do not overlap');
  await page.mouse.move(300, 200); await wait(80); st = await S(page); ok(st.aim[0] === 300 && st.aim[1] === 200, 'the crosshair follows the mouse');
  const a0 = st.ammo; await page.mouse.down(); await wait(400); await page.mouse.up(); await wait(100); st = await S(page);
  ok(st.fired >= 3 && st.ammo < a0, `holding the button fires the blaster (${st.fired} shots, ammo ${a0} -> ${st.ammo})`);
  await page.keyboard.press('KeyR'); await wait(100); ok((await S(page)).reloading, 'R reloads early'); await wait(900); ok((await S(page)).ammo === 20, 'the reload refills the blaster');
  // hold until the blaster runs dry: it reloads by itself
  let sawReload = false; await page.mouse.down(); for (let i = 0; i < 40 && !sawReload; i++) { await wait(100); sawReload = (await S(page)).reloading; } await page.mouse.up();
  ok(sawReload, 'an empty blaster reloads by itself'); await wait(900); ok((await S(page)).ammo === 20 && !(await S(page)).reloading, 'and is full again a moment later');
  // presents: a candy cane is the shotgun for a few seconds, a star bursts on arrival
  await page.evaluate(() => collect('cane')); await wait(400); st = await S(page); ok(st.gun === 'shotgun' && st.power > 7, `a candy cane gives the Candy Cane Shotgun (${st.power} s)`);
  const fs0 = st.fired; await page.mouse.click(640, 300); await wait(150); await page.mouse.click(640, 300); await wait(600); await page.mouse.click(640, 300); await wait(450); st = await S(page);
  ok(st.fired - fs0 === 3 && st.gun === 'shotgun' && !st.reloading, `the shotgun never needs reloading, and a quick second tap is kept for the next pump (${st.fired - fs0} blasts from 3 clicks)`);
  await page.screenshot({ path: `${out}/desktop-shotgun.png` });
  await page.evaluate(() => { G.powerT = 0.2; }); await wait(400); st = await S(page); ok(st.gun === 'blaster' && st.ammo === 20, 'when it runs out you are back on a full blaster');
  const sp0 = st.specials; await page.evaluate(() => collect('star')); await wait(200); ok((await S(page)).specials === sp0 + 1, 'a star from a present bursts into a star blast');
  ok(await waitFor(page, () => window.stats().foes > 0, 15000), 'nutcrackers march into the yard');
  await wait(800); await page.screenshot({ path: `${out}/desktop-yard.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); ok(external.length === 0, 'no network requests from file://');
  perfs.desktop = (await S(page)).perf; await ctx.close();
}
{
  const { ctx, page } = await open(rel + '?skip=1&at=boss&fast=4', DESK); await wait(400);
  const st = await S(page); ok(st.mode === 'card' && !st.boss, 'the release build ignores dev links'); await ctx.close();
}
// ---- a bot plays the whole route
if (!args.includes('--no-bot')) {
  const r = await playRun(browser, { fast: 3, seed: 5 });
  ok(r.done && r.errors.length === 0, `a bot plays from the workshop to the results card (${r.secs}s at 3x, ${r.errors.length} errors ${r.errors.slice(0, 2).join(' | ')})`);
  ok(r.stall.longest < 4, `no dead stops: the longest crawl with nothing on screen is ${r.stall.longest} s (at ${r.stall.at || '-'})`);
  ok(r.score > 20000 && r.kills > 40, `score ${r.score}, ${r.kills} toys freed, ${r.weak} weak-point hits, accuracy ${r.acc}%, ${r.taken} hits taken, ${r.continues} continues, ${r.rank}`);
}
if (!args.includes('--no-bot')) {
  const r = await playRun(browser, { fast: 3, seed: 5, phone: true });
  ok(r.done && r.errors.length === 0, `a bot plays the whole route on a 390x844 phone with touch only (${r.secs}s at 3x, ${r.errors.length} errors ${r.errors.slice(0, 2).join(' | ')})`);
  ok(r.stall.longest < 4, `phone: no dead stops: the longest crawl with nothing on screen is ${r.stall.longest} s (at ${r.stall.at || '-'})`);
  ok(r.score > 20000 && r.kills > 40 && r.continues === 0, `phone: score ${r.score}, ${r.kills} toys freed, accuracy ${r.acc}%, ${r.taken} hits taken (${r.hurtBy.join(' ') || 'none'}), ${r.continues} continues, ${r.rank}`);
}
// ---- knocked out: Continue picks up at the stage start
{
  const { ctx, page, errors } = await open(dev + '?at=woods&fast=4&seed=2', DESK);
  ok(await waitFor(page, () => window.stats().mode === 'cont', 90000), 'standing still in the woods eventually downs the sleigh');
  ok(await fits(page, '#cont .page'), 'the continue card fits');
  await page.screenshot({ path: `${out}/desktop-continue.png` });
  await page.click('#contB'); await wait(300); const st = await S(page);
  ok(st.mode === 'play' && st.hearts === 5 && st.continues === 1 && st.section === 'woods', `Continue restarts the woods with full hearts (${st.section}, ${st.hearts} hearts)`);
  ok(errors.length === 0, `continue: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- Krampus: three weak points
{
  const { ctx, page, errors } = await open(dev + '?at=boss&god=1', DESK); await wait(2500);
  let st = await S(page); ok(st.boss && st.boss.phase === 1 && st.boss.weak.filter(w => w && w[2] === 'horn').length === 2, 'phase 1: two glowing horn tips are the weak points');
  await page.screenshot({ path: `${out}/desktop-boss1.png` });
  const w = st.boss.weak[0]; await page.mouse.move(w[0], w[1]); await page.mouse.down(); await wait(900); await page.mouse.up(); st = await S(page);
  ok(st.boss.horns[0] < 16 || st.boss.horns[1] < 16, `shooting a horn tip hurts it (${st.boss.horns})`);
  const hp = st.boss.hp; await page.mouse.move(st.targets.length ? 640 : 640, 420); await page.mouse.down(); await wait(500); await page.mouse.up();
  await page.goto(dev + '?at=phase2&god=1'); await waitFor(page, () => window.stats && window.stats().boss); await wait(2600);
  st = await S(page); ok(st.boss.phase === 2 && st.boss.weak.some(w => w && w[2] === 'lantern'), 'phase 2: the swinging lantern'); await page.screenshot({ path: `${out}/desktop-boss2.png` });
  await page.goto(dev + '?at=phase3&god=1'); await waitFor(page, () => window.stats && window.stats().boss); await wait(2600);
  st = await S(page); ok(st.boss.phase === 3 && st.boss.weak.some(w => w && w[2] === 'heart'), 'phase 3: the coal heart in his open chest'); await page.screenshot({ path: `${out}/desktop-boss3.png` });
  perfs.boss = st.perf;
  ok(errors.length === 0, `boss: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- the payoff and the results
{
  const { ctx, page, errors } = await open(dev + '?at=payoff', DESK);
  ok(await waitFor(page, () => window.stats().payoff && window.stats().payoff.wave > 60, 12000), 'the last hit sends a wave of light out from the great tree');
  await wait(1500); await page.screenshot({ path: `${out}/desktop-payoff.png` }); perfs.payoff = (await S(page)).perf;
  ok(await waitFor(page, () => window.stats().mode === 'results', 15000), 'the results card follows the payoff');
  await wait(700); ok(await fits(page, '#res .page'), 'results card fits 1280x720');
  const txt = await page.textContent('#res'); ok(/Accuracy/.test(txt) && /Weak-point hits/.test(txt) && /Best streak/.test(txt) && /Rank/.test(txt), 'results show accuracy, weak points, streak and rank');
  await page.screenshot({ path: `${out}/desktop-results.png` });
  await page.click('#again'); await wait(400); const st = await S(page); ok(st.mode === 'play' && st.score === 0 && st.s < 10 && !st.boss, 'Ride again starts a fresh run');
  ok(errors.length === 0, `payoff: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- phones: tap to start, tap to shoot, fit
for (const [name, opts] of [['390x844', PHONE], ['844x390', LAND]]) {
  const { ctx, page, errors } = await open(rel, opts);
  ok((await page.textContent('#go')) === 'Tap to start' && /Tap/.test(await page.textContent('#ctl')) && /hold/.test(await page.textContent('#ctl')), `${name}: "Tap to start" and touch controls`);
  ok(await fits(page, '#card .page'), `${name}: card fits`);
  await wait(300); await page.screenshot({ path: `${out}/phone-${name}-start.png` });
  await page.tap('#go'); await wait(400);
  let st = await S(page); ok(st.mode === 'play' && st.touch, `${name}: tap starts`);
  const v = page.viewportSize(), panels = ['#score', '#hearts', '#gun'];
  for (const p of panels) ok(await fits(page, p), `${name}: ${p} inside the screen`);
  let clash = 0; for (let i = 0; i < panels.length; i++) for (let j = i + 1; j < panels.length; j++) if (!apart(await box(page, panels[i]), await box(page, panels[j]))) clash++;
  ok(clash === 0, `${name}: HUD panels do not overlap`);
  ok(await page.locator('button.tb, #bFire, #bReload, #bSwap, #bStar').count() === 0, `${name}: no on-screen buttons`);
  const cdp = await ctx.newCDPSession(page), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  // a tap shoots exactly where the finger lands
  const f0 = (await S(page)).fired, tx = Math.round(v.width * 0.3), ty = Math.round(v.height * 0.4);
  await T('touchStart', [[tx, ty, 1]]); await wait(40); await T('touchEnd', []); await wait(80); st = await S(page);
  ok(st.fired > f0 && st.aim[0] === tx && st.aim[1] === ty, `${name}: a tap fires at the tap (${st.aim}, ${st.fired - f0} shot)`);
  // hold and slide: rapid fire that follows the finger
  const f1 = st.fired; await T('touchStart', [[tx, ty, 1]]);
  for (let i = 1; i <= 10; i++) { await T('touchMove', [[tx + i * 12, ty - i * 6, 1]]); await wait(40); }
  st = await S(page); await T('touchEnd', []); await wait(60);
  ok(st.fired - f1 >= 3 && st.aim[0] === tx + 120 && st.aim[1] === ty - 60, `${name}: hold and slide keeps firing where the finger is (${st.fired - f1} shots)`);
  await wait(900);
  // a second finger taps while the first holds; lifting it hands the trigger back
  await T('touchStart', [[tx, ty, 1]]); await wait(60); await T('touchStart', [[tx, ty, 1], [tx + 80, ty + 40, 2]]); await wait(60);
  st = await S(page); const tookOver = st.aim[0] === tx + 80;
  await T('touchEnd', [[tx + 80, ty + 40, 2]]); await wait(60); const f2 = (await S(page)).fired; await wait(350); st = await S(page); await T('touchEnd', []);
  ok(tookOver && st.aim[0] === tx && st.fired > f2, `${name}: a second finger takes the shot, and the first keeps firing when it lifts`);
  // tap a toy until it breaks
  ok(await waitFor(page, () => window.stats().targets.some(t => !t.type.startsWith('shot')), 20000), `${name}: toys come into view`);
  const k0 = (await S(page)).kills; let k1 = k0;
  for (let i = 0; i < 40 && k1 === k0; i++) {
    const tg = (await S(page)).targets.find(t => !t.type.startsWith('shot') && t.x > 10 && t.x < v.width - 10 && t.y > 10 && t.y < v.height - 10);
    if (tg) { const [x, y] = tg.weak || [tg.x, tg.y]; await T('touchStart', [[x, y, 1]]); await wait(30); await T('touchEnd', []); }
    await wait(140); k1 = (await S(page)).kills;
  }
  ok(k1 > k0, `${name}: tapping a toy breaks it`);
  await wait(2500); await page.screenshot({ path: `${out}/phone-${name}-play.png` });
  ok(errors.length === 0, `${name}: no console errors ${errors.join(' | ')}`);
  perfs[name] = (await S(page)).perf; await ctx.close();
}
// ---- phone: the boss and the results in portrait
{
  const { ctx, page, errors } = await open(dev + '?at=phase3&god=1', PHONE); await wait(2600);
  await page.screenshot({ path: `${out}/phone-390x844-boss.png` }); ok(await fits(page, '#boss'), '390x844: the boss bar fits');
  ok(apart(await box(page, '#boss'), await box(page, '#gun')) && apart(await box(page, '#boss'), await box(page, '#hearts')), '390x844: the boss bar clears the HUD');
  perfs['390x844-boss'] = (await S(page)).perf;
  await page.goto(dev + '?at=results'); await waitFor(page, () => window.stats && window.stats().mode === 'results'); await wait(800);
  ok(await fits(page, '#res .page'), '390x844: results card fits'); await page.screenshot({ path: `${out}/phone-390x844-results.png` });
  ok(errors.length === 0, `phone boss/results: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- iPhone Silent mode: the start tap asks for the media playback route and starts the silent loop (as days 1 to 6)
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
// ---- reduced motion: no camera shake, a soft flash
{
  const { ctx, page, errors } = await open(dev + '?at=payoff', { ...DESK, reducedMotion: 'reduce' }); let shake = 0, flash = 0;
  for (let i = 0; i < 30; i++) { await wait(70); const st = await S(page); shake = Math.max(shake, st.shake); flash = Math.max(flash, st.flash); }
  ok(shake === 0 && flash <= 0.26, `reduced motion: no shake and a soft flash at the payoff (shake ${shake}, flash ${flash})`);
  ok(errors.length === 0, `reduced motion: no console errors ${errors.join(' | ')}`); await ctx.close();
}
await browser.close();
console.log('stats().perf', JSON.stringify(perfs));
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
