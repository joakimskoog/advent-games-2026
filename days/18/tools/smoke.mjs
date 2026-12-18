// Browser smoke: the title and start card, the release build ignoring dev links, sound and the music box, real key presses
// (run, jump, restart), a street played to its results (the route bot), Enter to the next street, the streets sheet and the
// skip-one rule, progress kept across a reload, touch pads on phones (portrait, landscape, a small phone) with layout fit
// (HUD, buttons, pads, Santa above the pads), the whole game by its routes to the bell finale, screenshots in shots/ and perf.
// Usage: node tools/smoke.mjs [--out shots] [--quick]   (PW_EXE=path/to/chrome when Chrome is elsewhere; --quick skips the whole game)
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
// nothing in the HUD row overlaps: the pills and the buttons
const hudClear = page => page.evaluate(() => {
  const rs = [...document.querySelectorAll('#hud .pill, #bar button')].map(e => [e.id || e.className, e.getBoundingClientRect()]), bad = [];
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const [a, p] = rs[i], [b, q] = rs[j]; if (p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) bad.push(`${a} over ${b}`); }
  return bad;
});
const waitRes = page => page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 60000 });

// ---- the release build: title, card, dev links ignored, sound, real keys, restart
{
  const { ctx, page, errs, st } = await open(rel + '?skip=1&street=4&bot=route&side=port', DESK);
  ok((await page.title()) === 'Day 18: Hop on the Housetop', 'title is "Day 18: Hop on the Housetop"');
  let s = await st(); ok(s.mode === 'card' && s.street === 0 && !s.layout.portrait, 'the release build shows the start card at street 1 and ignores dev links');
  ok((await page.textContent('#go')).startsWith('Click to start'), 'desktop: "Click to start"');
  ok((await fits(page, '.cardx .page')).length === 0, 'start card fits at 1280x720');
  await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await page.waitForTimeout(500);
  s = await st(); ok(s.mode === 'play' && s.audio === 'running' && s.music, `the start button starts street 1 with sound and music (${s.audio})`);
  ok((await page.textContent('#tipT')).includes('jump with Space'), 'street 1 shows its tip, with the keys');
  { const bad = [...await fits(page, '#hud, #bar, #tip'), ...await hudClear(page)]; ok(bad.length === 0, 'desktop: HUD, buttons and tip fit and do not overlap' + (bad.length ? ': ' + bad.join(', ') : '')); }
  ok(s.layout.Vh >= 180 && s.layout.Vw >= 280, `desktop view ${s.layout.Vw}x${s.layout.Vh} game px (x${s.layout.dps})`);
  // real keys: run right, then jump
  const x0 = s.santa.x;
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(500); await page.keyboard.up('ArrowRight'); await page.waitForTimeout(300);
  s = await st(); ok(s.santa.x > x0 + 20 && s.santa.grounded, `holding the right arrow runs Santa right (${x0} -> ${s.santa.x})`);
  ok(s.time > 0.3, `the clock starts with the first key (${s.time} s)`);
  const y0 = s.santa.y; await page.keyboard.down('Space'); await page.waitForTimeout(150); s = await st(); await page.keyboard.up('Space');
  ok(s.santa.y < y0 - 10 && !s.santa.grounded, `Space jumps (${y0} -> ${s.santa.y})`);
  await page.waitForTimeout(700); s = await st(); ok(s.santa.grounded && Math.abs(s.santa.y - y0) < 1, 'and he lands back on the roof');
  await page.keyboard.press('KeyR'); await page.waitForTimeout(200); s = await st();
  ok(s.time === 0 && s.santa.x === x0, 'R restarts the street');
  await page.screenshot({ path: `${out}/desktop-street1.png` });
  ok(errs.length === 0, 'no errors in the release build' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- a street to its results by the route bot (dev build), Enter on, the streets sheet, a fall, progress kept
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=done', DESK);
  await waitRes(page); let s = await st();
  ok(s.won && s.delivered === 3 && s.mode === 'done', `street 1 delivered by its route in ${s.time} s`);
  ok((await page.$$eval('#resS i.on', e => e.length)) === 3 && (await page.textContent('#resT')).includes('Speedy'), 'under the gold time: three stars, "Speedy Santa!"');
  ok((await fits(page, '#res .box')).length === 0, 'the results panel fits at 1280x720');
  ok(s.best[0] > 0 && s.stars[0] === 3, 'the run is recorded: best time, three stars');
  await page.screenshot({ path: `${out}/desktop-delivered.png` });
  await page.evaluate(() => { dev.G.bot = null; });
  await page.keyboard.press('Enter'); await page.waitForTimeout(400); s = await st();
  ok(s.mode === 'play' && s.street === 1 && s.time === 0, 'Enter goes on to street 2');
  await page.keyboard.press('KeyL'); await page.waitForTimeout(350);
  const tags = await page.$$eval('#lvGrid .tag', t => t.map(e => e.className));
  ok(tags.length === 6 && tags[0].includes('done') && !tags[1].includes('lock') && !tags[2].includes('lock') && tags[3].includes('lock'), 'L opens the streets: 1 done, 2 and 3 open (one may be skipped), 4 locked');
  ok((await fits(page, '#lv .sheet')).length === 0, 'the streets sheet fits');
  await page.screenshot({ path: `${out}/desktop-streets.png` });
  await page.click('#lvGrid .tag:nth-child(3)'); await page.waitForTimeout(400); s = await st();
  ok(s.mode === 'play' && s.street === 2, 'a tag opens its street');
  ok((await page.textContent('#tipT')).includes('smoke'), 'street 3 shows its tip on every visit (street 1 is done)');
  // walking up to the first smoke brings up how to ride it, once the street's tip has had its few seconds
  await page.evaluate(() => { const W = dev.G.W, sm = W.smoke[0]; W.p.x = sm.x - 30; W.p.y = sm.c.house.y - 20; }); await page.waitForTimeout(2600);
  { const t = await page.textContent('#tipT'); ok(t.includes('hold Space to float up'), `near the smoke: "${t}"`); }
  // a fall: on street 1, from near the edge of its second roof, holding right runs off into the gap; back at the start
  await page.evaluate(() => { dev.goStreet(0); dev.G.W.p.x = 290; }); await page.waitForTimeout(300);
  await page.keyboard.down('ArrowRight'); await page.waitForFunction(() => stats().falls > 0, null, { timeout: 8000 }).catch(() => {}); await page.keyboard.up('ArrowRight');
  s = await st(); ok(s.falls === 1, 'running off a roof is a fall');
  await page.waitForTimeout(1200); s = await st(); ok(!s.santa.dead && s.santa.grounded && s.santa.x < 60, `he is back at the start (x ${s.santa.x})`);
  await page.reload(); await page.waitForFunction(() => window.stats && window.stats().perf);
  ok((await page.textContent('#go')).startsWith('Continue'), 'after a reload the card offers to continue');
  ok(errs.length === 0, 'no errors (dev)' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- phones: the touch pads, layout fit in portrait, landscape and a small phone
for (const [name, opts] of [['phone', PHONE], ['landscape', LAND], ['small', SMALL]]) {
  const { ctx, page, errs, st } = await open(rel, opts);
  ok((await page.textContent('#go')).startsWith('Tap to start'), `${name}: "Tap to start"`);
  ok((await fits(page, '.cardx .page')).length === 0, `${name}: start card fits`);
  if (name === 'phone') await page.screenshot({ path: `${out}/phone-card.png` });
  await page.tap('#go'); await page.waitForTimeout(500);
  let s = await st();
  ok(s.touch && s.mode === 'play', `${name}: touch mode, playing`);
  ok((await page.textContent('#tipT')).includes('jump with \u25B2'), `${name}: the tip names the touch pads`);
  const bad = [...await fits(page, '#hud, #bar, #tip, #pad div'), ...await hudClear(page)];
  ok(bad.length === 0, `${name}: HUD, buttons, tip and pads fit and do not overlap` + (bad.length ? ': ' + bad.join(', ') : ''));
  // Santa (and the roofs) above the pads
  const padTop = await page.evaluate(() => Math.min(...[...document.querySelectorAll('#pad div')].map(e => e.getBoundingClientRect().top)));
  if (s.layout.portrait) ok(s.santaCss[1] < padTop - 20, `${name}: Santa stands above the touch pads (${s.santaCss[1]} < ${Math.round(padTop)})`);
  ok(s.layout.Vw >= 220, `${name}: view ${s.layout.Vw}x${s.layout.Vh} game px (x${s.layout.dps})`);
  const press = (id, ms) => page.evaluate(([id, ms]) => new Promise(res => {
    const el = document.getElementById(id), r = el.getBoundingClientRect(), o = { pointerId: 11, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, isPrimary: true, buttons: 1 };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => { el.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })); res(); }, ms);
  }), [id, ms]);
  const x0 = s.santa.x; await press('pR', 450); await page.waitForTimeout(300); s = await st();
  ok(s.santa.x > x0 + 15, `${name}: holding the right pad runs right (${x0} -> ${s.santa.x})`);
  const y0 = s.santa.y; const pj = press('pJ', 200); await page.waitForTimeout(120); s = await st(); await pj;
  ok(s.santa.y < y0 - 8, `${name}: the jump pad jumps (${y0} -> ${s.santa.y})`);
  await page.waitForTimeout(700);
  if (name !== 'small') await page.screenshot({ path: `${out}/${name}-street1.png` });
  const p = s.perf; ok(p.fps >= 30, `${name}: ${p.fps} fps, ${p.drawCalls} draw calls, ${p.quads} quads, ${p.res} x${p.dps}`);
  ok(errs.length === 0, `${name}: no errors` + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
// a street's results on a phone (route bot), fits
{
  const { ctx, page, errs } = await open(dev + '?fresh&at=done', PHONE);
  await waitRes(page);
  ok((await fits(page, '#res .box')).length === 0, 'phone: the results panel fits');
  await page.screenshot({ path: `${out}/phone-delivered.png` });
  ok(errs.length === 0, 'phone results: no errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- the whole game by its routes, to the bell at midnight and the finale card
if (!quick) {
  const { ctx, page, errs, st } = await open(dev + '?fresh&bot=route', DESK);
  const t0 = Date.now();
  await page.waitForFunction(() => stats().mode === 'fin', null, { timeout: 240000 }).catch(() => {});
  await page.waitForTimeout(5000); await page.screenshot({ path: `${out}/desktop-finale-bells.png` });
  await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 20000 }).catch(() => {});
  const s = await st();
  ok(s.fin && s.done === 6 && s.totalStars === 18, `the whole game by its routes: 6 streets, ${s.totalStars} stars, the finale (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  ok((await page.textContent('#resT')) === 'Merry Christmas!', 'the finale card says Merry Christmas');
  ok((await fits(page, '#res .box')).length === 0, 'the finale card fits');
  await page.screenshot({ path: `${out}/desktop-finale.png` });
  ok(errs.length === 0, 'no errors in the whole game' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
