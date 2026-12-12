// Browser smoke: title and start card, clicks on the cookie (and the +N, crumbs, the counter), Space (held counts once),
// buying by click, keys 1 to 5 and taps, snowmen and reindeer discovered (??? until then) and bought, a card you can't afford, ovens baking on their own, 400 mashed clicks (capped, no
// errors), the release build ignoring dev links, the counter / cards / results fitting at 1280x720, 390x844 and 844x390
// without covering the cookie, a golden cookie caught by a tap, a whole game by a bot (fast clock) through every stage and
// light to the payoff, Santa's sleigh, the results, Keep baking and Bake again, audio unlock, screenshots in shots/ and
// stats().perf.   Usage: node tools/smoke.mjs [--out shots]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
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
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible') bad.push(`${el.id || el.className} overflows sideways`);
    }
    return bad;
  }, sel);
}
// the counter and every card on screen, none covering the cookie, the card texts inside their cards
async function layoutOk(page) {
  return page.evaluate(() => {
    const bad = [], s = stats(), c = s.cookie, W = innerWidth, H = innerHeight;
    const hit = r => r.left < c.x + c.r && r.right > c.x - c.r && r.top < c.y + c.r && r.bottom > c.y - c.r;
    for (const el of document.querySelectorAll('#count, #rate, #goal, .up')) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push((el.id || el.className) + ' off screen');
      if (hit(r)) bad.push((el.id || el.className) + ' covers the cookie');
    }
    for (const card of document.querySelectorAll('.up')) {
      const R = card.getBoundingClientRect();
      for (const el of card.querySelectorAll('.nm, .fx, .pr, canvas, .own')) { const r = el.getBoundingClientRect(); if (!r.width) continue; if (r.left < R.left - 1 || r.right > R.right + 1 || r.top < R.top - 1 || r.bottom > R.bottom + 1) bad.push(`${card.id} ${el.className || el.tagName} spills out`); }
      const rg = document.createRange(); rg.selectNodeContents(card.querySelector('.nm'));
      const nm = rg.getBoundingClientRect(), own = card.querySelector('.own').getBoundingClientRect();
      if (nm.right > own.left + 1 && nm.bottom > own.top + 1 && nm.top < own.bottom - 1 && nm.left < own.right) bad.push(`${card.id} name runs under the count`);
    }
    return bad;
  });
}
const tapAt = (page, p) => page.touchscreen.tap(p.x, p.y);

// ---- desktop, release build
{
  const { ctx, page, errs, st } = await open(rel, DESK);
  ok(await page.title() === 'Day 12: Christmas Cookie Clicker', 'page title');
  ok((await page.textContent('#card h1')).includes('Christmas Cookie Clicker') && (await page.textContent('#card .day')).includes('Day 12'), 'start card shows Day 12 and the title');
  ok(await page.textContent('#go') === 'Click to start', 'desktop start button says Click to start');
  const ctl = await page.textContent('#ctl'); ok(/Space/.test(ctl) && /1/.test(ctl) && /5/.test(ctl) && /golden/.test(ctl), 'card explains Space, 1 to 5 and the golden cookie');
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 1280x720');
  await wait(700); await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await wait(200);
  let s = await st(); ok(s.mode === 'play' && s.cookies === 0, `click starts a game (${s.mode})`);
  ok(s.audio === 'running', `audio unlocked by the click (${s.audio})`);
  ok(s.cookie.r * 2 >= 200, `the cookie is a big target on desktop (${s.cookie.r * 2} px across)`);
  const lb = await layoutOk(page); ok(lb.length === 0, 'counter and cards fit 1280x720 and cover no cookie ' + lb.join('; '));
  ok(s.cardMode === 'col' && s.cards.length === 5 && s.cards.every(c => c.h >= 110 && c.w >= 300), `five wide cards in a column (${s.cards.map(c => c.w + 'x' + c.h).join(', ')})`);
  ok(s.cards.map(c => c.name).join() === 'Candy Cane Clicker,Gingerbread Oven,Elf Helpers,???,???' && !s.cards[3].seen, 'snowmen and reindeer start as ???');
  // clicking the cookie
  await page.evaluate(() => { window.__q = 0; const f = () => { window.__q = Math.max(window.__q, Math.abs(G.ck.q)); requestAnimationFrame(f); }; f(); });
  await page.mouse.click(s.cookie.x, s.cookie.y); await wait(60); s = await st();
  ok(s.cookies === 1 && s.counted === 1, `a click bakes a cookie (${s.cookies})`);
  const fx = await page.evaluate(() => ({ pops: POPS.filter(p => p.free).length, crumbs: PARTS.filter(p => p.k === 'crumb').length, q: window.__q }));
  ok(fx.pops >= 1 && fx.crumbs >= 4 && fx.q > 0.08, `it squashes, throws crumbs and floats a +1 (${fx.crumbs} crumbs, squash ${fx.q.toFixed(3)})`);
  await wait(250); ok((await page.textContent('#cv')) === '1', 'the counter shows it at once');
  for (let k = 0; k < 20; k++) { await page.mouse.click(s.cookie.x + (k % 5) * 9 - 18, s.cookie.y + (k % 3) * 9 - 9); await wait(70); }
  s = await st(); ok(s.cookies === 21, `20 more clicks, 21 cookies (${s.cookies})`);
  ok(s.cards[0].can && s.cards[1].can && !s.cards[2].can, 'the candy cane and the oven light up; the elves wait');
  await page.screenshot({ path: `${out}/desktop-clicks.png` });
  // buying: click a card, key 1, a card it can't afford
  await page.mouse.click(s.cards[1].x, s.cards[1].y); await wait(80); s = await st();
  ok(s.lv[1] === 1 && s.cookies === 6, `clicking the oven card buys an oven for 15 (${s.lv.join('/')}, ${s.cookies} left)`);
  await page.mouse.click(s.cards[2].x, s.cards[2].y); await wait(80); s = await st();
  ok(s.lv[2] === 0 && s.cookies >= 6, 'the elf card does nothing without 120 cookies');
  for (let k = 0; k < 10; k++) { await page.keyboard.press('Space'); await wait(70); }
  s = await st(); ok(s.cookies >= 16 && s.counted === 31, `Space bakes too (${s.counted} clicks counted)`);
  await page.keyboard.down('Space'); await page.keyboard.down('Space'); await page.keyboard.down('Space'); await wait(50); await page.keyboard.up('Space');
  const s2 = await st(); ok(s2.counted === 32, `holding Space counts once (${s2.counted})`);
  await page.keyboard.press('1'); await wait(80); s = await st(); ok(s.lv[0] === 1 && s.clickPower === 2, `key 1 buys a candy cane: clicks bake 2 (${s.clickPower})`);
  const before = s.baked; await wait(2000); s = await st();
  ok(s.baked - before >= 2.5 && s.cps === 1.5, `the oven bakes on its own (${(s.baked - before).toFixed(1)} in 2 s)`);
  // mashing: 400 fast clicks never break anything and a click storm is capped
  const m0 = await st();
  for (let k = 0; k < 400; k++) { await page.mouse.click(m0.cookie.x + (k % 7) * 6 - 18, m0.cookie.y + (k % 5) * 6 - 12); if (k % 40 === 39) await wait(5); }
  s = await st(); const sec = s.t - m0.t;
  ok(s.counted - m0.counted <= Math.ceil(sec * 20) + 9, `400 mashed clicks in ${sec.toFixed(1)} s: ${s.counted - m0.counted} counted (20 a second at most)`);
  await page.keyboard.press('2'); await page.keyboard.press('2'); await page.keyboard.press('1');
  ok(errs.length === 0, 'no errors on desktop' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('     perf desktop play', JSON.stringify((await st()).perf));
  await ctx.close();
}
// ---- release ignores dev links
{
  const { ctx, page, st } = await open(rel + '?at=goal&skip=1&bot=smart', DESK); await wait(700);
  const s = await st(); ok(s.mode === 'card' && !(await page.evaluate(() => !!window.dev)), 'release build ignores dev links');
  await ctx.close();
}
// ---- discovering and buying the new cards (dev link: cookies in the jar): keys 4 and 5, a snowman pops up, a reindeer flies
{
  const { ctx, page, errs, st } = await open(dev + '?at=cookies:2500&seed=2', DESK); await wait(500);
  let s = await st();
  ok(s.cards[3].seen && s.cards[4].seen && s.cards[3].name === 'Snowman Bakers' && s.cards[4].name === 'Reindeer Express', 'baking their price reveals Snowman Bakers and Reindeer Express');
  ok(/NEW/.test(await page.textContent('#o3')) && /NEW/.test(await page.textContent('#o4')), 'both say NEW until bought');
  await page.screenshot({ path: `${out}/desktop-discover.png` });
  const c0 = s.cookies; await page.keyboard.press('5'); await wait(150); s = await st();
  ok(s.lv[4] === 1 && s.cookies >= c0 - 2000 && s.cookies < c0 - 2000 + 60 && s.express >= 1, `key 5 buys a reindeer for 2,000 and one flies off the roof (${s.express} in the air)`);
  const c1 = s.cookies; await page.keyboard.press('4'); await wait(150); s = await st();
  ok(s.lv[3] === 1 && s.snowmen === 1 && s.cookies >= c1 - 150 && s.cookies < c1 - 150 + 60, 'key 4 buys a snowman for 150 and one pops up in the snow');
  ok(Math.abs(s.cps - 130) < 1e-6 && s.cards[3].cost === 174, `they bake 130 a second together (${s.cps}), and the next snowman costs 174`);
  await wait(1500); await page.screenshot({ path: `${out}/desktop-snowman.png` });
  ok(errs.length === 0, 'no errors buying the new cards' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- a golden cookie (dev link): a tap catches it
{
  const { ctx, page, errs, st } = await open(dev + '?at=gold&seed=3', PHONE);
  await page.waitForFunction(() => stats().gold, null, { timeout: 5000 }).catch(() => {});
  let s = await st(); ok(s.gold && s.gold.r * 2 >= 60, `the golden cookie is a big target (${s.gold && s.gold.r * 2} CSS px)`);
  await wait(400); await page.screenshot({ path: `${out}/phone-gold.png` });
  await tapAt(page, s.gold); await wait(200); s = await st();
  ok(s.caught === 1 && !s.gold, `tapping it catches it (${s.frenzy > 0 ? 'frenzy' : 'lucky'})`);
  ok(errs.length === 0, 'no errors at a golden cookie' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
{
  const { ctx, page, st } = await open(dev + '?at=frenzy', DESK); await wait(900);
  const s = await st(); ok(s.frenzy > 0 && s.clickPower === 8 * 5, `a frenzy multiplies clicks (x5: ${s.clickPower} a click)`);
  ok(/Frenzy x5/.test(await page.textContent('#fzt')) && await page.isVisible('#fzt'), 'and the counter says so');
  await page.mouse.click(s.cookie.x, s.cookie.y); await wait(200); await page.screenshot({ path: `${out}/desktop-frenzy.png` });
  await ctx.close();
}
// ---- a whole game by the bot, on a fast clock: every stage, every light, the payoff, the results, keep baking, bake again
{
  const { ctx, page, errs, st } = await open(dev + '?bot=smart&fast=10&seed=5', DESK);
  const seen = { stage: 0, lights: 0, express: false, shots: new Set() };
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) {
    const s = await st();
    seen.stage = Math.max(seen.stage, s.stage); seen.lights = Math.max(seen.lights, s.lights); seen.express ||= s.express > 0;
    for (const k of [2, 4]) if (s.stage >= k && !seen.shots.has('s' + k)) { seen.shots.add('s' + k); await wait(900); await page.screenshot({ path: `${out}/desktop-stage${k}.png` }); }
    if (s.mode === 'pay') break;
    await wait(150);
  }
  let s = await st();
  ok(s.mode === 'pay' && s.baked >= 1e6, `a bot game reaches a million and the payoff (${s.mode}, game time ${s.goalAt && (s.goalAt / 60).toFixed(1)} min)`);
  ok(seen.stage === 4 && s.built.includes('factory') && s.built.includes('hut2'), `the bakery grew through all 4 stages to the factory (${s.built.join(', ')})`);
  ok(s.lights === 4 && s.elves >= 10, `the North Pole lit string by string (${s.lights}) and the elves came out (${s.elves})`);
  ok(s.lv[3] > 0 && s.lv[4] > 0 && s.snowmen >= Math.min(6, s.lv[3]) && seen.express, `it bought snowmen (${s.lv[3]}, ${s.snowmen} in the snow) and reindeer (${s.lv[4]}), and the Reindeer Express flew`);
  await page.evaluate(() => { G.fast = 1; });
  await page.waitForFunction(() => stats().payoff && stats().payoff.sleigh === 'hover', null, { timeout: 8000 }).catch(() => {});
  await wait(1300); await page.screenshot({ path: `${out}/desktop-payoff.png` });
  s = await st(); ok(s.payoff && s.payoff.song && s.payoff.ho, `Santa arrives to the song and says ho ho ho (${JSON.stringify(s.payoff)})`);
  console.log('     perf desktop payoff (vsync)', JSON.stringify(s.perf));
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 12000 }).catch(() => {});
  await wait(800); s = await st();
  ok(s.mode === 'results' && /Christmas is saved/.test(await page.textContent('#res h2')) && /^\d+:\d\d$/.test(await page.textContent('#resN')), `the results card shows the delivery time (${await page.textContent('#resN')})`);
  ok(/Best/.test(await page.textContent('#resB')) && s.best > 0, 'and the best time');
  ok((await fits(page, '#res .box')).length === 0, 'results card fits 1280x720');
  await page.screenshot({ path: `${out}/desktop-results.png` });
  await page.evaluate(() => { G.bot = null; });
  await page.keyboard.press('Enter'); await wait(300); s = await st();
  ok(s.mode === 'play' && s.delivered && /Delivered/.test(s.goalText) && s.built.includes('factory'), 'Enter keeps baking with the bakery as it was');
  const c0 = s.cookies; await page.mouse.click(s.cookie.x, s.cookie.y); await wait(100); s = await st(); ok(s.cookies > c0, 'and the cookie still bakes');
  await page.evaluate(() => { E.goalAt = E.t; showResults(); }); await wait(500); await page.keyboard.press('r'); await wait(300); s = await st();
  ok(s.mode === 'play' && s.cookies === 0 && s.lv.join() === '0,0,0,0,0' && s.built.join() === 'hut' && !s.delivered && s.cards[4].name === '???', 'R bakes again from a tiny kitchen, the new cards hidden again');
  ok(errs.length === 0, 'no errors through a whole game' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- phone portrait, touch
{
  const { ctx, page, errs, st } = await open(rel, PHONE);
  ok(await page.textContent('#go') === 'Tap to start', 'phone start button says Tap to start');
  ok((await page.textContent('#ctl')).includes('Tap the giant cookie'), 'phone card explains taps');
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 390x844');
  await page.screenshot({ path: `${out}/phone-card.png` });
  await page.tap('#go'); await wait(250);
  let s = await st(); ok(s.mode === 'play' && s.touch && s.layout.portrait, 'tap starts on a phone, portrait layout');
  ok(s.cookie.r * 2 >= 200, `the cookie is big for thumbs (${s.cookie.r * 2} CSS px across)`);
  ok(s.cardMode === 'g6' && s.cards.every(c => c.w >= 100 && c.h >= 90), `five thumb-sized cards, 3 + 2 (${s.cards.map(c => c.w + 'x' + c.h).join(', ')})`);
  const lb = await layoutOk(page); ok(lb.length === 0, 'counter and cards fit 390x844 and cover no cookie ' + lb.join('; '));
  for (let k = 0; k < 16; k++) { await tapAt(page, { x: s.cookie.x + (k % 4) * 20 - 30, y: s.cookie.y + (k % 3) * 20 - 20 }); await wait(60); }
  s = await st(); ok(s.cookies === 16, `taps bake (${s.cookies})`);
  await tapAt(page, s.cards[1]); await wait(100); s = await st(); ok(s.lv[1] === 1, 'tapping a card buys it');
  await page.screenshot({ path: `${out}/phone-play.png` });
  ok(errs.length === 0, 'no errors on phone' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('     perf phone', JSON.stringify(s.perf), 'route', s.route);
  await ctx.close();
  for (const [name, at] of [['late', 'late'], ['payoff', 'goal']]) {
    const w = await open(dev + `?at=${at}&seed=4`, PHONE);
    if (at === 'goal') await w.page.waitForFunction(() => stats().payoff && stats().payoff.sleigh === 'hover', null, { timeout: 8000 }).catch(() => {});
    await wait(at === 'goal' ? 1500 : 1500); await w.page.screenshot({ path: `${out}/phone-${name}.png` });
    if (at === 'goal') {
      await w.page.waitForFunction(() => stats().mode === 'results', null, { timeout: 12000 }).catch(() => {}); await wait(800);
      ok((await fits(w.page, '#res .box')).length === 0, 'results card fits 390x844');
      const top = await w.page.evaluate(() => { const r = $('res .box') || document.querySelector('#res .box'); const [, y] = toCss(0, LAY.gy - 30); return document.querySelector('#res .box').getBoundingClientRect().top > y; });
      ok(top, 'the lit bakery stays in view above the results');
      const bt = await w.page.$eval('#again', b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }); ok(bt[0] >= 120 && bt[1] >= 44, `Keep going is thumb-sized (${bt.map(v => v | 0).join('x')})`);
      await w.page.screenshot({ path: `${out}/phone-results.png` });
      await w.page.tap('#over2'); await wait(300); const s3 = await w.st(); ok(s3.mode === 'play' && s3.cookies === 0, 'tapping Bake again starts over');
    }
    ok(w.errs.length === 0, `no errors on phone ${name}` + (w.errs.length ? ': ' + w.errs.slice(0, 3).join(' | ') : ''));
    await w.ctx.close();
  }
}
// ---- phone landscape
{
  const { ctx, page, errs, st } = await open(rel, LAND);
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 844x390');
  await page.screenshot({ path: `${out}/land-card.png` });
  await page.tap('#go'); await wait(250);
  let s = await st(); ok(!s.layout.portrait, 'landscape layout on a phone held sideways');
  ok(s.cookie.r * 2 >= 170, `the cookie is big in landscape too (${s.cookie.r * 2} CSS px)`);
  ok(s.cardMode === 'g2' && s.cards.every(c => c.w >= 100 && c.h >= 90), `five thumb-sized cards in two columns (${s.cards.map(c => c.w + 'x' + c.h).join(', ')})`);
  const lb = await layoutOk(page); ok(lb.length === 0, 'counter and cards fit 844x390 and cover no cookie ' + lb.join('; '));
  for (let k = 0; k < 15; k++) { await tapAt(page, s.cookie); await wait(60); }
  await tapAt(page, s.cards[0]); await wait(100); s = await st(); ok(s.lv[0] === 1 && s.cookies === 0, 'taps bake and buy in landscape');
  await page.screenshot({ path: `${out}/land-play.png` });
  ok(errs.length === 0, 'no errors in landscape' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
  const w = await open(dev + '?at=results&seed=4', LAND);
  await w.page.waitForFunction(() => stats().mode === 'results', null, { timeout: 15000 }).catch(() => {});
  await wait(900); await w.page.screenshot({ path: `${out}/land-results.png` });
  ok((await fits(w.page, '#res .box')).length === 0, 'results card fits 844x390');
  const l2 = await open(dev + '?at=stage:4&seed=4', LAND); await wait(1500); await l2.page.screenshot({ path: `${out}/land-stage4.png` });
  ok(l2.errs.length === 0 && w.errs.length === 0, 'no errors in landscape dev views');
  await w.ctx.close(); await l2.ctx.close();
}
// ---- performance: headless Chrome may hold rAF at 30 (power saving), so the frame budget is measured with the frame cap
// off: the payoff (the busiest moment) at desktop and at an iPhone's 390x844 x3 must render in well under 16.7 ms a frame
{
  const fast = await chromium.launch({ executablePath: exe, args: [...gpu, '--no-sandbox', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
  for (const [name, opts] of [['desktop', DESK], ['phone', PHONE]]) {
    const ctx = await fast.newContext(opts), page = await ctx.newPage();
    await page.goto(dev + '?at=goal&seed=4'); await page.waitForFunction(() => window.stats && stats().payoff && stats().payoff.sleigh === 'hover', null, { timeout: 15000 }).catch(() => {});
    await wait(1200); const p = await page.evaluate(() => stats().perf);
    console.log(`     perf ${name} payoff (uncapped)`, JSON.stringify(p));
    ok(p.frameMs <= 8, `${name} payoff renders a frame in ${p.frameMs} ms (${p.fps} fps uncapped; worst ${p.worstMs} ms, cpu ${p.cpuMs} ms, ${p.quads} quads, ${p.particles} particles)`);
    await ctx.close();
  }
  await fast.close();
}
// ---- the locked art reference
{
  const { ctx, page } = await open(dev + '?at=sheet&seed=2', DESK); await wait(1800);
  await page.screenshot({ path: `${out}/desktop-sheet.png` }); await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
