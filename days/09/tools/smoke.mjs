// Browser smoke: title and card, keyboard carve / charge and pop / spin, HUD and card fit at 1280x720, 390x844
// and 844x390, touch zones and the JUMP button, release ignores dev links, bot runs of the whole mountain on a
// laptop and a phone, the Big One payoff and the results card, iPhone audio route, reduced motion, screenshots
// in shots/ and stats().perf.
// Usage: node tools/smoke.mjs [--out shots] [--no-bot]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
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
const box = async (page, sel) => page.locator(sel).boundingBox();
const inView = (b, v) => b && b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= v.width + 0.5 && b.y + b.height <= v.height + 0.5;
const fits = async (page, sel) => inView(await box(page, sel), page.viewportSize());
const apart = (a, b) => !a || !b || a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
const waitFor = async (page, fn, ms = 20000) => { try { await page.waitForFunction(fn, null, { timeout: ms }); return true; } catch (e) { return false; } };
const perfs = {};
const HUD = ['#score', '#prog'];

// ---- desktop, release build: the card, keyboard carving, charge and pop, a spin
{
  const { ctx, page, errors, external } = await open(rel, DESK);
  ok(await page.title() === 'Day 9: Deck the Hills', 'page title is "Day 9: Deck the Hills"');
  ok((await page.textContent('#dayN')) === 'Day 9' && (await page.textContent('#card h1')) === 'Deck the Hills', 'start card shows Day 9 and the title');
  const ctl = await page.textContent('#ctl');
  ok(/A \/ D/.test(ctl) && /Space/.test(ctl) && /spin/.test(ctl) && /flip/.test(ctl) && /R/.test(ctl) && (await page.textContent('#go')) === 'Press Space to start', 'desktop controls and "Press Space to start"');
  ok(/Big One/.test(await page.textContent('#card .goal')), 'the card states the goal');
  ok(await fits(page, '#card .page'), 'card fits 1280x720');
  let st = await S(page); ok(st.mode === 'card' && st.speed > 1, `a rider carves down behind the card (${st.kmh} km/h)`);
  await wait(400); await page.screenshot({ path: `${out}/desktop-start.png` });
  await page.keyboard.press('Space'); await wait(500);
  st = await S(page); ok(st.mode === 'play' && st.audio !== 'none' && st.music === 'ride' && st.z < st.start + 10, `Space starts the run with sound and music (${st.audio}, z ${st.z})`);
  for (const sel of HUD) ok(await fits(page, sel), `1280x720: ${sel} inside the screen`);
  ok(apart(await box(page, '#score'), await box(page, '#prog')), '1280x720: HUD panels do not overlap');
  ok(await page.locator('#touch').isHidden(), 'no touch controls on a laptop');
  await wait(1800);
  await page.keyboard.down('KeyD'); await wait(450); st = await S(page); await page.keyboard.up('KeyD');
  ok(st.steer > 0.5, `D carves right (steer ${st.steer})`);
  await page.keyboard.down('ArrowLeft'); await wait(450); st = await S(page); await page.keyboard.up('ArrowLeft');
  ok(st.steer < -0.5, `← carves left (steer ${st.steer})`);
  await wait(600);
  await page.keyboard.down('Space'); await wait(450); st = await S(page);
  ok(st.charging && st.charge > 0.5 && await page.locator('#charge.on').count() === 1, `holding Space charges the pop (${st.charge})`);
  await page.keyboard.up('Space'); await wait(60); st = await S(page);
  ok(!st.ground && st.air, 'letting go of Space pops into the air');
  await page.keyboard.down('KeyA'); await wait(330); st = await S(page); await page.keyboard.up('KeyA');
  ok(st.air && Math.abs(st.air.spin) > 90, `steering in the air spins (${st.air ? st.air.spin : '-'}°)`);
  ok(await waitFor(page, () => window.stats().ground, 3000), 'and the rider comes back down');
  st = await S(page); ok(st.last && Math.round(Math.abs(st.last.dev)) <= 7 && st.last.halves >= 1, `letting go lines the board up for a clean landing (${st.last && st.last.grade}, ${st.last && st.last.dev}°, ${st.last && st.last.halves * 180})`);
  await page.keyboard.press('KeyR'); await wait(300); st = await S(page); ok(st.mode === 'play' && st.z - st.start < 4 && st.score === 0, 'R restarts the run at the top');
  await wait(2500); await page.screenshot({ path: `${out}/desktop-ride.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); ok(external.length === 0, 'no network requests from file://');
  perfs.desktop = (await S(page)).perf; await ctx.close();
}
{
  const { ctx, page } = await open(rel + '?skip=1&at=bigone&bot=good&fast=4', DESK); await wait(600);
  const st = await S(page); ok(st.mode === 'card' && st.z < st.start + 150, 'the release build ignores dev links'); await ctx.close();
}
// ---- a kicker by hand: hold Space on the ramp, it pops at the lip; a tap of up in the air is a backflip, landed
{
  const { ctx, page, errors } = await open(dev + '?z=262', DESK); await wait(300);
  await waitFor(page, () => window.stats().z > 290, 8000); await page.keyboard.down('Space');
  await waitFor(page, () => !window.stats().ground, 4000); const st = await S(page); await page.keyboard.up('Space');
  ok(st.z > 299.5 && st.z < 301.5 && st.air && st.air.t < 0.1, `holding Space through the ramp pops at the kicker's lip (z ${st.z})`);
  await page.keyboard.down('KeyW'); await wait(300); const sf = await S(page); await page.keyboard.up('KeyW');
  ok(sf.air && sf.air.flip > 60, `holding W in the air flips backwards (${sf.air && sf.air.flip}°)`);
  await wait(250); await page.screenshot({ path: `${out}/desktop-backflip.png` });
  ok(await waitFor(page, () => window.stats().ground, 4000), 'and lands');
  const s2 = await S(page); ok(s2.last.airT > 1.1 && s2.last.flips === 1 && s2.last.grade !== 'bail', `letting go finishes the backflip and lands it (${s2.last.trick}, ${s2.last.grade}, ${s2.last.airT} s of air)`);
  ok(errors.length === 0, `kicker: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- the same kicker on a phone: hold JUMP through the ramp, then swipe up and hold to flip
{
  const { ctx, page, errors } = await open(dev + '?z=262', PHONE); await wait(300);
  const cdp = await ctx.newCDPSession(page), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const jb = await box(page, '#jump'), jx = Math.round(jb.x + jb.width / 2), jy = Math.round(jb.y + jb.height / 2);
  await waitFor(page, () => window.stats().z > 290, 8000); await T('touchStart', [[jx, jy, 1]]);
  await waitFor(page, () => !window.stats().ground, 4000); await T('touchEnd', []);
  // a slow swipe: the finger steers (and starts a spin) for a moment before the swipe is recognised
  await T('touchStart', [[100, 520, 2]]); for (let i = 1; i <= 8; i++) { await T('touchMove', [[100, 520 - i * 8, 2]]); await wait(30); }
  await wait(150); const sf = await S(page); await T('touchEnd', []);
  ok(sf.air && sf.air.flip > 40 && Math.abs(sf.air.spin) < 1, `390x844: a swipe up in the air flips, and doesn't spin (${sf.air && sf.air.flip}°, spin ${sf.air && sf.air.spin}°)`);
  ok(await waitFor(page, () => window.stats().ground, 4000), '390x844: and lands');
  const s2 = await S(page); ok(s2.last.flips === 1 && s2.last.grade !== 'bail', `390x844: lifting the finger finishes the backflip (${s2.last.trick}, ${s2.last.grade})`);
  ok(errors.length === 0, `phone flip: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- bots ride the whole mountain
if (!args.includes('--no-bot')) for (const [name, opts] of [['laptop', DESK], ['phone 390x844', PHONE]]) {
  const { ctx, page, errors } = await open(dev + '?skip=1&bot=good&fast=3&seed=2', opts);
  let shot = false, hudOk = true, t0 = Date.now(), lastZ = 0, stuck = 0;
  while (Date.now() - t0 < 120000) {
    await wait(500); const st = await S(page);
    if (st.mode === 'play') { for (const sel of HUD) hudOk = hudOk && await fits(page, sel); if (st.z - lastZ < 1) stuck++; else stuck = 0; lastZ = st.z; }
    if (!shot && st.section === 'glade' && st.air) { await page.screenshot({ path: `${out}/${name === 'laptop' ? 'desktop' : 'phone-390x844'}-air.png` }); shot = true; }
    if (st.mode === 'results' || stuck > 20) break;
  }
  const st = await S(page);
  ok(st.mode === 'results' && errors.length === 0, `${name}: a bot rides from the summit to the results card (${((Date.now() - t0) / 1000).toFixed(0)} s at 3x, ${errors.length} errors ${errors.slice(0, 2).join(' | ')})`);
  ok(hudOk, `${name}: the HUD stays on screen all the way down`);
  ok(st.score > 15000 && st.bigOne && st.bigOne.grade !== 'bail', `${name}: score ${st.score}, ${st.cleans}/${st.landings} clean, ${st.bails} bails, best ${st.best && st.best.name}, Big One ${st.bigOne && st.bigOne.trick}, ${st.rank}`);
  await page.screenshot({ path: `${out}/${name === 'laptop' ? 'desktop' : 'phone-390x844'}-results-bot.png` });
  perfs[name + ' run'] = st.perf; await ctx.close();
}
// ---- the Big One: drum roll, slow motion, side camera, the burst, confetti, fireworks; then the results
{
  const { ctx, page, errors } = await open(dev + '?at=payoff', DESK);
  ok(await waitFor(page, () => window.stats().air && window.stats().air.big, 8000), 'the good bot launches off the Big One');
  await waitFor(page, () => window.stats().air && window.stats().air.t > 1.0, 6000);
  let st = await S(page); ok(st.ts < 0.75 && st.music === 'big', `time slows in the Big One's air (x${st.ts}) over the drum roll`);
  await page.screenshot({ path: `${out}/desktop-bigone-air.png` });
  ok(await waitFor(page, () => window.stats().payoff, 8000), 'it lands');
  st = await S(page); ok(st.payoff && !st.payoff.bail && st.bigOne && st.score > 3000 && st.music === 'win', `a clean landing banks the Big One (${st.bigOne && st.bigOne.trick}, ${st.score})`);
  await wait(1700); await page.screenshot({ path: `${out}/desktop-payoff.png` }); perfs.payoff = (await S(page)).perf;
  ok(await page.locator('#burst.on').count() === 1, 'the combo burst is on screen');
  ok(await waitFor(page, () => window.stats().mode === 'results', 20000), 'the results card follows the finish');
  await wait(900); ok(await fits(page, '#res .page'), 'results card fits 1280x720');
  const txt = await page.textContent('#res'); ok(/Best trick/.test(txt) && /Biggest air/.test(txt) && /Best combo/.test(txt) && /Rank/.test(txt) && /Big One/.test(txt), 'results show best trick, air, combo, rank and the Big One');
  await page.screenshot({ path: `${out}/desktop-results.png` });
  await page.click('#again'); await wait(400); st = await S(page); ok(st.mode === 'play' && st.score === 0 && st.z < st.start + 10, 'Ride again starts a fresh run');
  ok(errors.length === 0, `payoff: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- phones: tap to start, touch zones, JUMP, fit
for (const [name, opts] of [['390x844', PHONE], ['844x390', LAND]]) {
  const { ctx, page, errors } = await open(rel, opts);
  ok((await page.textContent('#go')) === 'Tap to start' && /Hold left or right/.test(await page.textContent('#ctl')) && /JUMP/.test(await page.textContent('#ctl')) && /swipe up or down/.test(await page.textContent('#ctl')), `${name}: "Tap to start" and touch controls`);
  ok(await fits(page, '#card .page'), `${name}: card fits`);
  await wait(300); await page.screenshot({ path: `${out}/phone-${name}-start.png` });
  await page.tap('#go'); await wait(500);
  let st = await S(page); ok(st.mode === 'play' && st.touch, `${name}: tap starts`);
  for (const p of [...HUD, '#jump']) ok(await fits(page, p), `${name}: ${p} inside the screen`);
  ok(apart(await box(page, '#score'), await box(page, '#prog')) && apart(await box(page, '#jump'), await box(page, '#prog')), `${name}: HUD panels and JUMP do not overlap`);
  const jb = await box(page, '#jump'); ok(jb.width >= 88 && jb.height >= 88, `${name}: the JUMP button is big (${Math.round(jb.width)} px)`);
  const v = page.viewportSize(), cdp = await ctx.newCDPSession(page), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  await wait(1500);
  // hold the right half: carve right; the left half: carve left
  await T('touchStart', [[Math.round(v.width * 0.8), Math.round(v.height * 0.45), 1]]); await wait(400); st = await S(page); await T('touchEnd', []);
  ok(st.steer > 0.5, `${name}: holding the right side carves right (${st.steer})`);
  await T('touchStart', [[Math.round(v.width * 0.15), Math.round(v.height * 0.45), 1]]); await wait(400); st = await S(page); await T('touchEnd', []);
  ok(st.steer < -0.5, `${name}: holding the left side carves left (${st.steer})`);
  await wait(500);
  // JUMP: hold to charge, let go to pop, then hold a side to spin
  const jx = Math.round(jb.x + jb.width / 2), jy = Math.round(jb.y + jb.height / 2);
  await T('touchStart', [[jx, jy, 1]]); await wait(400); st = await S(page);
  ok(st.charging && st.steer < 0.3, `${name}: holding JUMP charges, and doesn't steer (${st.charge}, steer ${st.steer})`);
  await T('touchEnd', []); await wait(60); st = await S(page); ok(!st.ground, `${name}: letting go of JUMP pops`);
  await T('touchStart', [[Math.round(v.width * 0.15), Math.round(v.height * 0.45), 1]]); await wait(300); st = await S(page); await T('touchEnd', []);
  ok(st.air && Math.abs(st.air.spin) > 90, `${name}: holding a side in the air spins (${st.air && st.air.spin}°)`);
  ok(await waitFor(page, () => window.stats().ground, 3000), `${name}: and lands`);
  await wait(1500); await page.screenshot({ path: `${out}/phone-${name}-play.png` });
  ok(errors.length === 0, `${name}: no console errors ${errors.join(' | ')}`);
  perfs[name] = (await S(page)).perf; await ctx.close();
}
// ---- phone: the Big One and the results in portrait
{
  const { ctx, page, errors } = await open(dev + '?at=payoff', PHONE);
  await waitFor(page, () => window.stats().payoff, 15000); await wait(1500);
  await page.screenshot({ path: `${out}/phone-390x844-payoff.png` }); ok(await fits(page, '#burst'), '390x844: the payoff burst fits');
  perfs['390x844-payoff'] = (await S(page)).perf;
  ok(await waitFor(page, () => window.stats().mode === 'results', 20000), '390x844: results follow'); await wait(900);
  ok(await fits(page, '#res .page'), '390x844: results card fits'); await page.screenshot({ path: `${out}/phone-390x844-results.png` });
  ok(errors.length === 0, `phone payoff/results: no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- iPhone Silent mode: the start tap asks for the media playback route and starts the silent loop (as days 1 to 8)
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
  await waitFor(page, () => window.stats().air && window.stats().air.big, 8000);
  for (let i = 0; i < 60; i++) { await wait(80); const st = await S(page); shake = Math.max(shake, st.shake); flash = Math.max(flash, st.flash); if (st.payoff && st.payoff.t > 1.5) break; }
  ok(shake === 0 && flash > 0 && flash <= 0.21, `reduced motion: no shake and a soft flash at the payoff (shake ${shake}, flash ${flash})`);
  ok(errors.length === 0, `reduced motion: no console errors ${errors.join(' | ')}`); await ctx.close();
}
await browser.close();
console.log('stats().perf', JSON.stringify(perfs));
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
