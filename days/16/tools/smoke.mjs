// Browser smoke: the title and start card, the release build ignoring dev links, sound and the audio song clock, real
// key presses and real taps (screen thirds) judged against what is heard, held keys counted once, mashing
// running out of harmony into the snowdrift and Enter playing again, whole songs played by real input events on the song
// clock (keys at 1280x720, taps at 390x844) to the take-off and three stars, layout fit (HUD, rings, card, results) at
// 1280x720, 390x844 and 844x390, screenshots in shots/ and stats().perf.
// Usage: node tools/smoke.mjs [--out shots] [--quick]   (PW_EXE=path/to/chrome when Chrome is elsewhere; --quick skips the whole songs)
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
async function open(url, opts) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf);
  return { ctx, page, errs, st: () => page.evaluate(() => window.stats()) };
}
// every visible box inside the viewport and not overflowing
async function fits(page, sel) {
  return page.evaluate(sel => {
    const W = innerWidth, H = innerHeight, bad = [];
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).display === 'none' || el.closest('.hide')) continue;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${el.id || el.className} ${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`);
      if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflow !== 'visible') bad.push(`${el.id || el.className} overflows`);
    }
    return bad;
  }, sel);
}
// the rings on screen, clear of the HUD, the three lanes left to right
const ringsOk = page => page.evaluate(() => {
  const s = stats(), bad = [], hud = document.getElementById('hud').getBoundingClientRect();
  s.lanes.forEach((l, k) => {
    if (l.x < 0 || l.x > innerWidth || l.y < 0 || l.y > innerHeight - 10) bad.push(`ring ${k} off screen ${l.x},${l.y}`);
    if (l.x > hud.left && l.x < hud.right && l.y > hud.top && l.y < hud.bottom) bad.push(`ring ${k} under the HUD`);
  });
  if (s.lanes.length !== 3 || (s.mode === 'play' && !(s.lanes[0].x < s.lanes[1].x && s.lanes[1].x < s.lanes[2].x))) bad.push('lanes out of order');
  return bad;
});
// an in-page player: rings every bell on the song clock with real input events (keydown/keyup or pointerdown/up on the
// canvas), `late` seconds after the note; mode 'mash' presses random lanes at 10 a second instead
const installPlayer = (page, how, late = 0.012) => page.evaluate(({ how, late }) => {
  const cv = document.getElementById('gl'), done = new Set();
  const down = (k, id) => {
    if (how === 'keys') { const code = ['KeyF', 'Space', 'KeyJ'][k], key = ['f', ' ', 'j'][k]; window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true })); setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code, key, bubbles: true })), 60); }
    else { const x = innerWidth * (k + 0.5) / 3, y = innerHeight * 0.8, o = { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: false };
      cv.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => cv.dispatchEvent(new PointerEvent('pointerup', o)), 60); }
  };
  let pid = 10, lastMash = 0;
  const tick = () => {
    const s = stats(); if (s.mode !== 'play') { if (s.mode !== 'results') requestAnimationFrame(tick); return; }
    const now = dev.songNow();
    if (how === 'mash') { if (performance.now() - lastMash > 100) { lastMash = performance.now(); down(Math.floor(Math.random() * 3), pid++); } }
    else for (const n of dev.S.notes) { if (n.t > now + 0.05) break; if (!done.has(n.i) && now >= n.t + late) { done.add(n.i); down(n.lane, pid++); } }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}, { how, late });

// ---- the release build: title, card, dev links ignored, sound, the audio clock
{
  const { ctx, page, errs, st } = await open(rel + '?at=end&bot=1&side=port', DESK);
  ok((await page.title()) === 'Day 16: Jingle Beats', 'title is "Day 16: Jingle Beats"');
  let s = await st(); ok(s.mode === 'card', 'the release build shows the start card and ignores dev links');
  ok((await page.textContent('#go')) === 'Click to start', 'desktop: "Click to start"');
  ok(!s.layout.portrait, 'the release build ignores ?side');
  ok((await fits(page, '.cardx .page')).length === 0, 'start card fits at 1280x720');
  await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await page.waitForTimeout(600);
  s = await st(); ok(s.mode === 'play' && s.audio === 'running' && s.clock === 'audio', `the start button starts the song with sound on the audio clock (${s.audio}, ${s.clock})`);
  ok(s.now != null && s.now > -0.5 && s.now < 1, `the song clock starts at the top (${s.now} s)`);
  await page.waitForFunction(() => stats().now > 0.1, null, { timeout: 8000 }); s = await st();
  await page.waitForTimeout(1000); const s2 = await st(); ok(Math.abs(s2.now - s.now - 1.0) < 0.1, `the song clock keeps time (${(s2.now - s.now).toFixed(3)} s in 1 s)`);
  ok(s2.counts.oops === 0, 'no stumbles before any press');
  // presses in the intro are free
  await page.keyboard.press('f'); await page.keyboard.press('j');
  s = await st(); ok(s.counts.oops === 0 && s.harmony === 0.5, 'presses in the intro and count-in are free');
  ok(errs.length === 0, 'release: no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

// ---- keys and taps: judged on time, a held key counted once, stumbles, mashing into the snowdrift, Enter plays again
{
  const { ctx, page, errs, st } = await open(dev + '?skip=1', DESK);
  await page.waitForFunction(() => stats().mode === 'play');
  // wait for the first bell, press its key 15 ms after it
  const first = await page.evaluate(() => dev.S.notes[0]);
  await page.waitForFunction(t => dev.songNow() >= t, first.t - 0.1);
  await page.evaluate(n => new Promise(r => { const f = () => { if (dev.songNow() >= n.t + 0.015) { window.dispatchEvent(new KeyboardEvent('keydown', { code: ['KeyF', 'Space', 'KeyJ'][n.lane], key: ['f', ' ', 'j'][n.lane], bubbles: true })); r(); } else requestAnimationFrame(f); }; f(); }), first);
  let s = await st(); ok(s.counts.perfect === 1 && s.combo === 1, `a key 15 ms after the bell is Perfect (${JSON.stringify(s.counts)})`);
  // the key is still held: a repeat does nothing
  await page.evaluate(n => window.dispatchEvent(new KeyboardEvent('keydown', { code: ['KeyF', 'Space', 'KeyJ'][n.lane], key: ['f', ' ', 'j'][n.lane], repeat: true, bubbles: true })), first);
  s = await st(); ok(s.counts.oops === 0, 'a held key (auto-repeat) counts once');
  await page.evaluate(n => window.dispatchEvent(new KeyboardEvent('keyup', { code: ['KeyF', 'Space', 'KeyJ'][n.lane], key: ['f', ' ', 'j'][n.lane], bubbles: true })), first);
  // a press between bells is a stumble
  const gap = await page.evaluate(() => { const N = dev.S.notes; for (let i = 1; i < N.length; i++) if (N[i].t - N[i - 1].t > 0.8) return { t: (N[i].t + N[i - 1].t) / 2, lane: N[i].lane }; });
  await page.waitForFunction(t => dev.songNow() >= t, gap.t, { timeout: 20000 });
  await page.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight'][gap.lane]);
  s = await st(); ok(s.counts.oops === 1 && s.combo === 0, 'an arrow key with no bell near is a stumble and breaks the combo');
  await page.screenshot({ path: `${out}/desktop-stumble.png` });
  // mashing: harmony runs out, the team trips, the results say so
  await installPlayer(page, 'mash');
  await page.waitForFunction(() => stats().mode === 'fail', null, { timeout: 30000 }).catch(() => {});
  s = await st(); ok(s.mode === 'fail' && s.harmony === 0, `mashing runs out of harmony (${s.now} s in, ${s.counts.oops} stumbles)`);
  await page.waitForTimeout(700); await page.screenshot({ path: `${out}/desktop-fail.png` });
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 6000 });
  s = await st(); ok(s.res === 'fail' && s.stars === 0, 'the fail results card');
  ok((await page.textContent('#resT')).includes('snowdrift'), 'it says "Into the snowdrift!"');
  ok((await fits(page, '#res .box')).length === 0, 'results fit at 1280x720');
  await page.screenshot({ path: `${out}/desktop-results-fail.png` });
  await page.waitForTimeout(500); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  s = await st(); ok(s.mode === 'play' && s.score === 0 && s.harmony === 0.5, 'Enter plays again from the top');
  ok((await ringsOk(page)).length === 0, 'rings on screen and clear of the HUD at 1280x720 ' + (await ringsOk(page)).join(', '));
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

// ---- taps on a phone: the screen thirds ring the three bells; layouts fit
for (const [name, opts] of [['phone', PHONE], ['land', LAND]]) {
  const { ctx, page, errs, st } = await open(dev, opts);
  ok((await page.textContent('#go')) === 'Tap to start', `${name}: "Tap to start"`);
  ok((await fits(page, '.cardx .page')).length === 0, `${name}: the start card fits`);
  await page.screenshot({ path: `${out}/${name}-card.png` });
  await page.touchscreen.tap(opts.viewport.width * 0.04, opts.viewport.height * 0.04);
  await page.waitForTimeout(300); let s = await st();
  ok(s.mode === 'card', `${name}: a tap off the button does not start`);
  const b = await page.$('#go'), bb = await b.boundingBox(); await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForFunction(() => stats().mode === 'play');
  s = await st(); ok(s.touch && s.layout.portrait === (name === 'phone'), `${name}: touch, ${s.layout.portrait ? 'portrait' : 'landscape'} layout`);
  ok((await fits(page, '#hud')).length === 0, `${name}: the HUD fits`);
  ok((await ringsOk(page)).length === 0, `${name}: rings on screen, clear of the HUD ` + (await ringsOk(page)).join(', '));
  // real taps (touchscreen.tap) in the right third of the screen for each bell
  const N = await page.evaluate(() => dev.S.notes.slice(0, 6).map(n => ({ t: n.t, lane: n.lane })));
  let hits = 0;
  for (const n of N.slice(0, 4)) {
    await page.waitForFunction(t => dev.songNow() >= t, n.t - 0.03, { timeout: 20000, polling: 'raf' });
    await page.touchscreen.tap(opts.viewport.width * (n.lane + 0.5) / 3, opts.viewport.height * 0.5);
  }
  await page.waitForTimeout(200); s = await st(); hits = s.counts.perfect + s.counts.good;
  ok(hits >= 3 && s.counts.oops <= 1, `${name}: real taps on the right thirds ring the bells (${JSON.stringify(s.counts)})`);
  await page.screenshot({ path: `${out}/${name}-play.png` });
  ok(errs.length === 0, `${name}: no console errors` + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}

// ---- whole songs by real input events on the song clock: keys at 1280x720, taps at 390x844, at the same time
if (!quick) {
  const runs = await Promise.all([['desktop', DESK, 'keys'], ['phone', PHONE, 'taps']].map(async ([name, opts, how]) => {
    const r = await open(dev + '?skip=1', opts);
    await r.page.waitForFunction(() => stats().mode === 'play');
    await installPlayer(r.page, how);
    let at = 0;
    for (const [ms, tag] of [[22000, 'chorus'], [45000, 'verse'], [80000, 'last']]) { await r.page.waitForTimeout(ms - at); at = ms; await r.page.screenshot({ path: `${out}/${name}-${tag}.png` }); }
    await r.page.waitForFunction(() => stats().team.fly, null, { timeout: 40000 }).catch(() => {});
    await r.page.waitForTimeout(1900); await r.page.screenshot({ path: `${out}/${name}-takeoff.png` });
    await r.page.waitForFunction(() => stats().mode === 'results', null, { timeout: 10000 }).catch(() => {});
    await r.page.waitForTimeout(700); await r.page.screenshot({ path: `${out}/${name}-results.png` });
    return { name, r, s: await r.st(), fit: await fits(r.page, '#res .box') };
  }));
  for (const { name, r, s, fit } of runs) {
    ok(s.res === 'done', `${name}: a whole song by real ${name === 'phone' ? 'taps' : 'keys'} on the clock reaches the take-off`);
    ok(s.stars === 3 && s.counts.oops === 0 && s.counts.miss <= 1, `${name}: three stars, no stumbles (${JSON.stringify(s.counts)}, grade ${s.pct})`);
    ok(s.counts.perfect >= s.bells - 6, `${name}: nearly every bell Perfect (${s.counts.perfect}/${s.bells})`);
    ok(fit.length === 0, `${name}: the results card fits ` + fit.join(', '));
    ok(s.perf.fps >= 50 || s.perf.frameMs < 20, `${name}: ${s.perf.fps} fps, ${s.perf.cpuMs} ms cpu, ${s.perf.drawCalls} draw calls, ${s.perf.quads} quads`);
    ok(r.errs.length === 0, `${name}: no console errors` + (r.errs.length ? ': ' + r.errs.slice(0, 3).join(' | ') : ''));
    await r.ctx.close();
  }
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'smoke ok');
process.exit(fails ? 1 : 0);
