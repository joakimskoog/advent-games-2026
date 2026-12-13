// Browser smoke: title and start card (Click / Tap to start), audio unlocked by the start, the release build ignoring dev
// links, keyboard driving (gas, steer, a drift, brake, reverse, R reset), a ramp's air, collecting (too fast: nothing; stopped:
// the list arcs into the van), a jump, the whole payoff (windows, tree bands, the star) to the end card, Keep driving and
// Drive again, touch driving with held fingers (gas, steer, sliding a thumb from Left to Right, the Collect button
// appearing by a house), the HUD and buttons fitting at 1280x720, 390x844 and 844x390 without overlapping, screenshots in
// shots/ and stats().perf.   Usage: node tools/smoke.mjs [--out shots]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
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
async function open(url, opts) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0, null, { timeout: 20000 });
  return { ctx, page, errs, st: () => page.evaluate(() => window.stats()) };
}
const hold = async (page, keys, ms) => { for (const k of keys) await page.keyboard.down(k); await wait(ms); for (const k of keys) await page.keyboard.up(k); };
// every visible box inside the viewport; the listed boxes must not overlap each other
async function layout(page, sel) {
  return page.evaluate(sel => {
    const W = innerWidth, H = innerHeight, bad = [], boxes = [];
    for (const el of document.querySelectorAll(sel)) {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (!r.width || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const n = el.id || el.className;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${n} off screen ${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`);
      if (el.scrollWidth > el.clientWidth + 2 && cs.overflow !== 'visible') bad.push(`${n} overflows`);
      boxes.push([n, r]);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const [a, A] = boxes[i], [b, B] = boxes[j];
      if (A.left < B.right - 1 && A.right > B.left + 1 && A.top < B.bottom - 1 && A.bottom > B.top + 1) bad.push(`${a} overlaps ${b}`); }
    return bad;
  }, sel);
}
const HUD = '#lists, #goalbox, #speed, #b-left, #b-right, #b-gas, #b-brake, #b-hb, #b-reset, #b-act';
// held fingers: touch pointer events in the page, one pointer id per finger (what the game listens to), so each finger
// can go down, slide and lift on its own
async function fingers(page) {
  const ev = (type, id, sel) => page.evaluate(([type, id, sel]) => {
    const r = sel ? document.querySelector(sel).getBoundingClientRect() : null; window.__f = window.__f || {};
    const [x, y] = r ? [r.left + r.width / 2, r.top + r.height / 2] : window.__f[id]; window.__f[id] = [x, y];
    const target = type === 'pointerdown' ? document.elementFromPoint(x, y) || document.getElementById('pad') : window;
    target.dispatchEvent(new PointerEvent(type, { pointerId: 10 + id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 }));
  }, [type, id, sel]);
  return { down: (id, sel) => ev('pointerdown', id, sel), move: (id, sel) => ev('pointermove', id, sel), up: id => ev('pointerup', id) };
}
// ---- desktop, release build
{
  const { ctx, page, errs, st } = await open(rel, DESK);
  ok(await page.title() === 'Day 13: Highway to Elf', 'page title');
  ok((await page.textContent('#card h1')).includes('Highway to Elf') && (await page.textContent('#card .day')).includes('Day 13'), 'start card shows Day 13 and the title');
  ok(await page.textContent('#go') === 'Click to start', 'desktop start button says Click to start');
  const ctl = await page.textContent('#ctl'); ok(/W/.test(ctl) && /Space/.test(ctl) && /E\b/.test(ctl) && /R\b/.test(ctl), 'card explains W/arrows, Space, E and R');
  ok((await layout(page, '#card h1, #card .goal, #ctl, #go')).length === 0, 'card fits 1280x720');
  await wait(600); await page.screenshot({ path: `${out}/desktop-card.png` });
  let s = await st(); ok(s.mode === 'card' && s.van.speed === 0, 'the van waits behind the card');
  await page.click('#go'); await wait(250); s = await st();
  ok(s.mode === 'play', `click starts a game (${s.mode})`);
  ok(s.audio === 'running', `audio unlocked by the click (${s.audio})`);
  ok(!s.run.started && s.run.t === 0, 'the clock waits for the first press');
  await hold(page, ['KeyW'], 2200); s = await st();
  ok(s.van.speed > 12 && s.run.started && s.run.t > 1.5, `W drives (${s.van.kmh} km/h after 2.2 s, clock ${s.run.t})`);
  ok(s.perf.fps > 50, `smooth while driving (${s.perf.fps} fps, ${s.perf.drawCalls} draws, ${s.perf.tris} tris)`);
  const lb = await layout(page, HUD); ok(lb.length === 0, 'HUD fits 1280x720 ' + lb.join('; '));
  await page.screenshot({ path: `${out}/desktop-drive.png` });
  const h0 = s.van.heading; await hold(page, ['KeyW', 'KeyA'], 600); s = await st();
  ok(s.van.heading < h0 - .15, `A steers left (${(h0 - s.van.heading).toFixed(2)} rad)`);
  let slip = 0, dk = 0; await page.keyboard.down('KeyW'); await page.keyboard.down('Space'); await page.keyboard.down('KeyD');
  for (let k = 0; k < 14; k++) { await wait(100); s = await st(); slip = Math.max(slip, Math.abs(s.van.slip)); dk = Math.max(dk, s.van.dk); if (k === 11) await page.screenshot({ path: `${out}/desktop-drift.png` }); }
  await page.keyboard.up('Space'); await wait(600); s = await st(); await page.keyboard.up('KeyD'); await page.keyboard.up('KeyW');
  ok(slip > .3 && dk === 1 && s.drifts >= 1, `hold Space + D: a drift (slip ${slip.toFixed(2)})`);
  ok(!s.van.drift && s.van.dk === 0, 'let go of Space: the van grips again');
  await hold(page, ['KeyS'], 1800); s = await st(); ok(s.van.speed < 4, `S brakes (${s.van.kmh} km/h)`);
  await page.keyboard.down('KeyS'); await wait(1200); s = await st(); await page.keyboard.up('KeyS'); ok(s.van.reversing && s.van.speed > .5, `holding S once stopped reverses (${s.van.kmh} km/h backwards)`);
  await page.keyboard.press('KeyR'); await wait(100); s = await st(); ok(s.resets === 1 && s.van.speed < .5, 'R puts you back on the road');
  ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
  await ctx.close();
}
// ---- the release build ignores dev links
{
  const { ctx, page, st } = await open(rel + '?at=payoff&skip=1&bot=road', DESK); await wait(400);
  const s = await st(); ok(s.mode === 'card' && s.run.got === 0 && !s.payoff, 'release ignores ?at=, ?skip= and ?bot=');
  await ctx.close();
}
// ---- collecting (dev jump links)
{
  const { ctx, page, errs, st } = await open(dev + '?at=pick:1', DESK); await wait(200);
  // race through the ring and press E: too fast
  let s = await st(); let tried = false;
  await page.keyboard.down('KeyW');
  for (let k = 0; k < 60 && !tried; k++) { await wait(50); s = await st(); if (s.zone.inside) { await page.keyboard.press('KeyE'); tried = true; } }
  await page.keyboard.up('KeyW'); await wait(100); s = await st();
  ok(tried && s.run.got === 0 && s.tooFast >= 1, `pressing E at ${s.van.kmh} km/h in the ring: "slow down", nothing collected`);
  await page.screenshot({ path: `${out}/desktop-toofast.png` });
  // come back and stop in it
  await page.evaluate(() => { const p = dev.W.pickups[0]; dev.devPlace(...dev.devAlong(p.road, p.s, [p.zone.x, p.zone.z], 30)); });
  await hold(page, ['KeyW'], 1500); for (let k = 0; k < 40; k++) { s = await st(); if (s.zone.inside) break; await hold(page, ['KeyW'], 80); }
  await hold(page, ['KeyS'], 900); s = await st();
  ok(s.zone.inside && s.zone.can, `stopped in Elsa's ring (${s.van.kmh} km/h, ${s.goal.d} m from the middle)`);
  ok(await page.isVisible('#prompt') && /Collect/.test(await page.textContent('#prompt')), 'the prompt says E Collect');
  await page.keyboard.press('KeyE'); await wait(300); s = await st();
  ok(s.run.got === 1 && s.collects === 1 && s.flights >= 1, 'E collects: the list arcs into the van');
  await page.screenshot({ path: `${out}/desktop-collect.png` });
  await wait(1200); s = await st(); ok(s.bundles === 1 && s.goal.name === "Noah's house", `the bundle is in the rack; next is ${s.goal.name}`);
  ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
  await ctx.close();
}
// ---- a jump
{
  const { ctx, page, st } = await open(dev + '?at=creek', DESK);
  await page.keyboard.down('KeyW'); let s = await st(), shot = false;
  for (let k = 0; k < 50; k++) { await wait(50); s = await st(); if (s.van.air && !shot) { await wait(150); await page.screenshot({ path: `${out}/desktop-jump.png` }); shot = true; } if (s.lands >= 1) break; }
  await wait(300); await page.keyboard.up('KeyW'); s = await st();
  ok(shot && s.lands >= 1 && s.van.airMax > .7, `the creek jump flies (${s.van.airMax} s of air, ${s.lands} landing)`);
  await ctx.close();
}
// ---- a ramp: a hop of air
{
  const { ctx, page, st } = await open(dev + '?at=ramp:2', DESK);
  await page.keyboard.down('KeyW'); let s = await st(), shot = false;
  for (let k = 0; k < 60; k++) { await wait(50); s = await st(); if (s.van.air && !shot) { await page.screenshot({ path: `${out}/desktop-ramp.png` }); shot = true; } if (shot && !s.van.air) break; }
  await page.keyboard.up('KeyW'); s = await st();
  ok(shot && s.van.airMax > .5, `ramp 2 flies (${s.van.airMax} s)`);
  await ctx.close();
}
// ---- the payoff and the end card
{
  const { ctx, page, errs, st } = await open(dev + '?at=yard', DESK);
  let s = await st(); ok(s.run.got === 8 && s.goal.kind === 'deliver', 'all eight lists, heading for Santa');
  await page.evaluate(() => { const z = dev.W.workshop.zone; dev.devPlace(z[0] + 1, z[1] + 1.5, 0); });
  await wait(200); ok(await page.isVisible('#prompt') && /Deliver/.test(await page.textContent('#prompt')), 'the prompt says E Deliver');
  await page.keyboard.press('KeyE'); await wait(400); s = await st();
  ok(s.mode === 'payoff' && s.run.delivered, 'E delivers: the payoff starts');
  await wait(3800); s = await st(); ok(s.payoff.caught, 'Santa caught the bundle');
  await page.screenshot({ path: `${out}/payoff-windows.png` });
  await wait(3700); s = await st(); ok(s.payoff.bands === 8 && s.payoff.star, `the tree lit band by band to the star (${s.payoff.bands} bands)`);
  await page.screenshot({ path: `${out}/payoff-tree.png` });
  await page.waitForFunction(() => stats().payoff.ended, null, { timeout: 12000 }); await wait(900); s = await st();
  ok(await page.isVisible('#end') && +(await page.evaluate(() => getComputedStyle(document.getElementById('end')).opacity)) > .9, 'the end card shows');
  ok(/\d:\d\d/.test(await page.textContent('#endTxt')) && (await page.$$('#stars span')).length === 3, 'it shows the time and the stars');
  const eb = await layout(page, '#end h2, #endTxt, #stars, #par, #again, #keep'); ok(eb.length === 0, 'the end card fits 1280x720 ' + eb.join('; '));
  await page.screenshot({ path: `${out}/end.png` });
  await page.click('#keep'); await wait(300); s = await st(); ok(s.mode === 'free' && !(await page.evaluate(() => document.getElementById('end').classList.contains('on'))), `Keep driving: back to the lit valley (${s.mode})`);
  await hold(page, ['KeyW'], 800); s = await st(); ok(s.van.speed > 4, 'and you can drive');
  await page.screenshot({ path: `${out}/free.png` });
  await page.evaluate(() => document.getElementById('end').classList.add('on')); await wait(500);
  await page.click('#again'); await wait(400); s = await st();
  ok(s.mode === 'play' && s.run.got === 0 && !s.run.started && s.bundles === 0, 'Drive again: a fresh run at the start');
  ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
  await ctx.close();
}
// ---- phone, portrait (release)
{
  const { ctx, page, errs, st } = await open(rel, PHONE);
  ok(await page.textContent('#go') === 'Tap to start', 'phone start button says Tap to start');
  const cb = await layout(page, '#card h1, #card .goal, #ctl, #go'); ok(cb.length === 0, 'card fits 390x844 ' + cb.join('; '));
  await wait(500); await page.screenshot({ path: `${out}/phone-card.png` });
  await page.touchscreen.tap(195, 600); await wait(300); let s = await st();
  ok(s.mode === 'play' && s.touch, `a tap anywhere starts (${s.mode}, touch ${s.touch})`);
  ok(s.audio === 'running', `audio unlocked by the tap (${s.audio})`);
  const lb = await layout(page, HUD); ok(lb.length === 0, 'HUD and buttons fit 390x844 without overlapping ' + lb.join('; '));
  const sizes = await page.evaluate(() => ['b-left', 'b-right', 'b-gas', 'b-brake', 'b-hb'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return Math.min(r.width, r.height); }));
  ok(sizes.every(v => v >= 60), `buttons are thumb-sized (${sizes.map(Math.round).join(', ')} px)`);
  const F = await fingers(page);
  await F.down(1, '#b-gas'); await wait(1800); s = await st(); ok(s.van.speed > 10, `holding Gas drives (${s.van.kmh} km/h)`);
  const h0 = s.van.heading; await F.down(2, '#b-left'); await wait(450); s = await st(); const left = h0 - s.van.heading;
  await F.move(2, '#b-right'); await wait(700); s = await st(); const right = s.van.heading - (h0 - left);
  ok(left > .1 && right > .1, `steer Left, then slide the thumb to Right without lifting (${left.toFixed(2)}, then ${right.toFixed(2)} rad)`);
  await F.up(2); await page.screenshot({ path: `${out}/phone-drive.png` });
  await F.down(4, '#b-hb'); await wait(80); await F.down(2, '#b-right'); await wait(1300); s = await st();
  ok(s.van.drift === 1 && s.van.dk === 1, 'hold Drift + Right: a drift');
  await page.screenshot({ path: `${out}/phone-drift.png` }); await F.up(4); await wait(150); s = await st(); await F.up(2);
  ok(!s.van.drift && s.van.drift !== undefined, 'lift the thumb off Drift (Right still held): the drift ends');
  await F.up(1); await F.down(3, '#b-brake'); await wait(1600); s = await st(); ok(s.van.speed < 3, `Brake stops you (${s.van.kmh} km/h)`); await F.up(3);
  ok(errs.length === 0, 'no console errors ' + errs.join(' | '));
  await ctx.close();
}
// ---- phone: the Collect button (dev), portrait and landscape
for (const [name, opts] of [['phone', PHONE], ['landscape', LAND]]) {
  const { ctx, page, errs, st } = await open(dev + '?at=pick:2', opts);
  await page.touchscreen.tap(10, 300); await wait(100);   // any touch: the pad wakes up
  await page.evaluate(() => { const p = dev.W.pickups[1]; dev.devPlace(p.zone.x, p.zone.z, 0, 0); });
  await wait(300); let s = await st();
  ok(s.zone.can && await page.isVisible('#b-act') && /Collect/.test(await page.textContent('#b-act')), `${name}: the Collect button pops up by Noah's house`);
  const lb = await layout(page, HUD); ok(lb.length === 0, `${name}: HUD, buttons and Collect fit without overlapping ` + lb.join('; '));
  await page.screenshot({ path: `${out}/${name}-collect.png` });
  const F = await fingers(page); await F.down(1, '#b-act'); await wait(80); await F.up(1); await wait(300); s = await st();
  ok(s.run.got === 2 && !(await page.isVisible('#b-act')), `${name}: tapping Collect takes the list and the button goes away`);
  ok(errs.length === 0, `${name}: no console errors ` + errs.join(' | '));
  await ctx.close();
}
// ---- landscape phone, release: driving and perf
{
  const { ctx, page, errs, st } = await open(rel, LAND);
  await page.touchscreen.tap(422, 200); await wait(300);
  const F = await fingers(page); await F.down(1, '#b-gas'); await wait(2500);
  const s = await st(); ok(s.van.speed > 10, `landscape: Gas drives (${s.van.kmh} km/h)`);
  await page.screenshot({ path: `${out}/landscape-drive.png` }); await F.up(1);
  console.log('     perf (landscape phone, this machine):', JSON.stringify(s.perf));
  ok(errs.length === 0, 'landscape: no console errors ' + errs.join(' | '));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
