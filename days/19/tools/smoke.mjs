// Browser smoke: the title and start card, the release build ignoring dev links, sound and the music box, real key presses
// (drop, restart), a sleigh loaded to its results (the player bot), Enter to the next sleigh, the sleighs sheet and the
// skip-one rule, progress kept across a reload, taps on phones (portrait, landscape, a small phone) with layout fit,
// the finale, screenshots in shots/ and perf.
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
const hudClear = page => page.evaluate(() => {
  const rs = [...document.querySelectorAll('#hud .pill, #bar button')].map(e => [e.id || e.className, e.getBoundingClientRect()]), bad = [];
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const [a, p] = rs[i], [b, q] = rs[j]; if (p.left < q.right - 1 && p.right > q.left + 1 && p.top < q.bottom - 1 && p.bottom > q.top + 1) bad.push(`${a} over ${b}`); }
  return bad;
});
const waitRes = page => page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 200000 });
const waitHeld = page => page.waitForFunction(() => { const s = window.stats(); return s.mode === 'play' && s.state === 'play' && s.held; }, null, { timeout: 15000 });

// ---- the release build: title, card, dev links ignored, sound, real keys, restart
{
  const { ctx, page, errs, st } = await open(rel + '?skip=1&level=5&bot=masher&side=port', DESK);
  ok((await page.title()) === 'Day 19: Stack the Halls', 'title is "Day 19: Stack the Halls"');
  let s = await st(); ok(s.mode === 'card' && s.level === 0 && !s.layout.portrait, 'the release build shows the start card at sleigh 1 and ignores dev links');
  ok((await page.textContent('#go')).startsWith('Click to start'), 'desktop: "Click to start"');
  ok((await fits(page, '.cardx .page')).length === 0, 'start card fits at 1280x720');
  await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await page.waitForTimeout(500);
  s = await st(); ok(s.mode === 'play' && s.audio === 'running' && s.music, `the start button starts sleigh 1 with sound and music (${s.audio})`);
  ok((await page.textContent('#tipT')).includes('Space'), 'sleigh 1 shows its tip, with the key');
  { const bad = [...await fits(page, '#hud, #bar, #tip'), ...await hudClear(page)]; ok(bad.length === 0, 'desktop: HUD, buttons and tip fit and do not overlap' + (bad.length ? ': ' + bad.join(', ') : '')); }
  ok(s.layout.Vh >= 200 && s.layout.Vw >= 250, `desktop view ${s.layout.Vw}x${s.layout.Vh} game px (x${s.layout.dps})`);
  await waitHeld(page);
  await page.keyboard.press('Space'); await page.waitForTimeout(150);
  s = await st(); ok(s.dropped === 1, 'Space drops the present');
  await page.waitForTimeout(1500);
  await page.mouse.click(640, 300); await page.waitForTimeout(150);
  s = await st(); ok(s.dropped === 2 || s.lost > 0, `a click drops the next one (${s.dropped} dropped)`);
  await page.screenshot({ path: `${out}/desktop-play.png` });
  await page.keyboard.press('KeyR'); await page.waitForTimeout(200);
  s = await st(); ok(s.dropped === 0 && s.state === 'intro', 'R restarts the sleigh: a fresh one trots in');
  await page.keyboard.press('KeyM'); await page.waitForTimeout(100);
  s = await st(); ok(!s.music, 'M turns the music off');
  await page.keyboard.press('KeyM');
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
// ---- a sleigh loaded by the bot: results, Enter to the next sleigh, the sheet, progress kept
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=done', DESK);
  await waitRes(page);
  let s = await st(); ok(s.mode === 'done' && s.won && s.stars[0] >= 1, `the bot loads sleigh 1 and the results show (${s.stars[0]} stars)`);
  ok((await fits(page, '#res .box')).length === 0, 'the results card fits');
  await page.screenshot({ path: `${out}/desktop-done.png` });
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  s = await st(); ok(s.mode === 'play' && s.level === 1, 'Enter goes on to sleigh 2');
  await page.keyboard.press('KeyL'); await page.waitForTimeout(300);
  s = await st();
  const tags = await page.$$eval('#lvGrid .tag', t => t.map(e => e.className));
  ok(s.mode === 'levels' && tags.length === 8, 'L opens the sheet of eight sleighs');
  ok(tags.filter(c => c.includes('lock')).length === 5 && !tags[2].includes('lock') && tags[3].includes('lock'), 'one sleigh loaded opens the next two (you can skip one, not two)');
  ok((await fits(page, '#lv .sheet')).length === 0, 'the sheet fits');
  await page.screenshot({ path: `${out}/desktop-sheet.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  s = await st(); ok(s.mode === 'play', 'Escape closes the sheet');
  await page.goto(dev); await page.waitForFunction(() => window.stats && window.stats().perf);
  s = await st(); ok(s.stars[0] >= 1 && (await page.textContent('#go')).includes('Continue'), 'progress is kept across a reload: "Continue"');
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
// ---- three presents lost: the sleigh starts over
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&skip=1&bot=masher', DESK);
  await page.evaluate(() => { dev.G.bot.once = true; dev.G.bot.stay = true; });
  await waitRes(page);
  const s = await st(); ok(s.mode === 'fail' && s.lives === 0 && (await page.textContent('#resT')).includes('tumbles'), 'three presents in the snow: "Too many tumbles!"');
  await page.screenshot({ path: `${out}/desktop-fail.png` });
  await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok((await st()).mode === 'play' && (await st()).lives === 3, 'Enter tries the sleigh again');
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
// ---- phones: tap to start, tap to drop, everything fits
for (const [name, opts] of [['phone', PHONE], ['landscape', LAND], ['small', SMALL]]) {
  const { ctx, page, errs, st } = await open(rel, opts);
  let s = await st(); ok(s.touch && (await page.textContent('#go')).startsWith('Tap to start'), `${name}: touch, "Tap to start"`);
  ok((await fits(page, '.cardx .page')).length === 0, `${name}: the start card fits`);
  await page.tap('#go'); await page.waitForTimeout(300);
  await waitHeld(page);
  const [x, y] = [opts.viewport.width / 2, opts.viewport.height * 0.6];
  await page.touchscreen.tap(x, y); await page.waitForTimeout(150);
  s = await st(); ok(s.dropped === 1, `${name}: a tap drops the present`);
  { const bad = [...await fits(page, '#hud, #bar, #tip'), ...await hudClear(page)]; ok(bad.length === 0, `${name}: HUD, buttons and tip fit and do not overlap` + (bad.length ? ': ' + bad.join(', ') : '')); }
  const sl = s.sleighCss; ok(sl && sl[0] > 0 && sl[0] < opts.viewport.width && sl[1] < opts.viewport.height && sl[1] > opts.viewport.height * 0.4, `${name}: the sleigh is on screen (${sl})`);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${name}-play.png` });
  ok(errs.length === 0, `${name}: no console errors` + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
// ---- the finale: Santa's sleigh loaded and away, across the moon
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=fin', DESK);
  await page.waitForFunction(() => window.stats().mode === 'fin', null, { timeout: 400000 });
  await page.waitForTimeout(5200); await page.screenshot({ path: `${out}/desktop-finale.png` });
  await waitRes(page);
  const s = await st(); ok(s.finReady && s.fin && (await page.textContent('#resT')) === 'Merry Christmas!', 'the last sleigh away: the finale and "Merry Christmas!"');
  ok(s.perf.fps >= 50, `perf: ${s.perf.fps} fps, ${s.perf.cpuMs} ms cpu, ${s.perf.quads} quads`);
  await page.screenshot({ path: `${out}/desktop-finale-card.png` });
  ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
