// Browser smoke: the start card and the release build ignoring dev links, sound and music, a whole gift made with real
// clicks (toy, paper, three timed fold clicks, ribbon, the customer) and paid for, keys, the undo button, mashing a fold
// into a lumpy gift and clicking it into the bin, pause / resume, the end of an hour (passed: on to the next; failed:
// try again), the evening's card, touch on phones (tap to start, tap a toy, tap to fold, the pause button), layout fit
// (HUD, buttons, tip and cards clear of the stall) at 1280x720, 390x844, 844x390 and 375x667, a whole evening played
// by a bot at speed to the evening's card, progress kept across a reload, screenshots in shots/ and stats().perf.
// Usage: node tools/smoke.mjs [--out shots] [--quick]   (PW_EXE=path/to/chrome when Chrome is elsewhere; --quick skips the whole evening)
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
const click = (page, [x, y]) => page.mouse.click(x, y);
// wait for the fold's marker to be well inside the green, then click (or press Space, or tap)
const foldWhen = page => until(page, () => { const f = stats().fold; return !f || (Math.abs(f.pos - f.zone) < f.w * 0.22 && f.t > 0.25); }, null, 6000);
async function foldOnce(page, how) { await foldWhen(page); await how(); await page.waitForTimeout(260); }
// the HUD panels, the buttons and the tip clear of each other and of the stall
const layoutOk = page => page.evaluate(() => {
  const s = stats(), bad = [], box = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' ? r : null; };
  const hit = (a, b) => a && b && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  const parts = { clock: box('#clockP'), coins: box('#coinP'), btns: box('#btns'), tip: document.getElementById('tip').classList.contains('hide') ? null : box('#tip span'), toast: document.getElementById('toast').classList.contains('hide') ? null : box('#toast span') };
  const names = Object.keys(parts);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (hit(parts[names[i]], parts[names[j]])) bad.push(`${names[i]} over ${names[j]}`);
  // the stall from the counter down (what you tap) must be clear; in a wide layout the customers' orders too
  const [[x0, y0], [x1, y1]] = s.screen.core, counter = s.screen.give[0][1] - 10;
  const stall = { left: x0, right: x1, top: s.layout.side ? y0 : counter, bottom: y1 }, orders = { left: x0, right: x1, top: y0 - 4, bottom: counter };
  for (const n of names) if (hit(parts[n], stall)) bad.push(`${n} over the stall`);
  for (const n of ['clock', 'coins', 'tip']) if (hit(parts[n], orders)) bad.push(`${n} over the orders`);
  for (const p of [...s.screen.toy, ...s.screen.paper, ...s.screen.ribbon, s.screen.bin, s.screen.elf]) if (p[0] < 0 || p[1] < 0 || p[0] > innerWidth || p[1] > innerHeight) bad.push('a station off screen');
  return bad;
});
const fits = (page, sel) => page.evaluate(sel => {
  const W = innerWidth, H = innerHeight, bad = [];
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).display === 'none' || el.closest('.hide')) continue;
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${el.id || el.textContent.slice(0, 20)} ${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`);
  }
  return bad;
}, sel);
function touchOf(page) {
  return page.context().newCDPSession(page).then(cdp => {
    const ev = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    return { async tap(p) { await ev('touchStart', [p]); await page.waitForTimeout(30); await ev('touchEnd', []); await page.waitForTimeout(120); } };
  });
}
// a customer at the counter, and what they want
const waitCustomer = page => until(page, () => stats().slots.some(c => c && c.st === 'wait'), null, 20000);
const orderOf = st => { const i = st.slots.findIndex(c => c && c.st === 'wait'); const c = st.slots[i]; return { i, line: c.lines.find(l => !l.done), c }; };
const idx = (k, v) => ({ toy: ['teddy', 'train', 'horse'], paper: ['stripes', 'dots', 'stars'], ribbon: ['gold', 'silver', 'plum'] })[k].indexOf(v);

// ---- the release build: the start card, dev links ignored
{
  const { ctx, page, errs, st } = await open(rel + '?skip=1&bot=masher&at=won', DESK);
  await page.waitForTimeout(600);
  let s = await st();
  ok(s.mode === 'card' && !(await page.evaluate(() => window.dev)), 'release: the start card, dev links ignored');
  ok(await page.evaluate(() => document.title === 'Day 22: Jingle Bell Wrap'), 'release: the title');
  const goal = await page.evaluate(() => document.querySelector('#card .goal').textContent);
  ok(/16:00 to 20:00/.test(goal) && /five minutes/.test(goal), 'the start card says the goal and how long it takes');
  await page.screenshot({ path: `${out}/card.png` });
  ok(!(await fits(page, '#card .page button, #card h1')).length, 'the start card fits at 1280x720');
  await page.click('#go'); await page.waitForTimeout(400); s = await st();
  ok(s.mode === 'play' && s.hour === 0 && s.audio === 'running', `click: the stall opens, sound on (${s.mode}, ${s.audio})`);
  ok(s.music === true, 'music on by default');
  await page.keyboard.press('KeyM'); s = await st(); ok(s.music === false, 'M: music off');
  await page.keyboard.press('KeyM');
  ok(!errs.length, 'release: no errors ' + errs.slice(0, 3).join(' | '));
  await ctx.close();
}

// ---- a whole gift with real clicks, then keys, undo, a mashed fold, pause
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&skip', DESK);
  ok(await waitCustomer(page), 'a customer steps up');
  let s = await st(); const { i, line } = orderOf(s);
  ok(s.guide && s.guide.k === 'toy' && s.guide.v === line.toy, `the first gift is guided: an arrow on the ${line.toy}`);
  await click(page, s.screen.toy[idx('toy', line.toy)]);
  await click(page, s.screen.paper[idx('paper', line.paper)]); await page.waitForTimeout(60);
  s = await st(); ok(s.q.length + (s.cur ? 1 : 0) === 2, `two clicks: two things on the elf's list (${s.cur} + ${s.q.join(',')})`);
  ok(await until(page, () => !!stats().fold, null, 8000), 'the fold begins');
  await page.screenshot({ path: `${out}/fold.png` });
  for (let k = 0; k < 3; k++) await foldOnce(page, () => click(page, s.screen.table));
  s = await st(); ok(s.table && s.table.folded && !s.table.botch, `three clicks in time: wrapped (${JSON.stringify(s.table)})`);
  ok(s.guide && s.guide.k === 'ribbon', 'the arrow moves on to the ribbon');
  // the ribbon column's empty rows belong to the stocked one: a tap low down still gets the gold ribbon
  const rb = s.screen.ribbon[2]; await click(page, [rb[0], rb[1] + 6]);
  ok(await until(page, () => stats().ready, null, 8000), 'a tap in the empty row below still fetches the ribbon');
  s = await st(); ok(s.guide && s.guide.k === 'give' && s.guide.v === i, 'the arrow points at the customer it\'s for');
  await click(page, s.screen.give[i]);
  ok(await until(page, () => stats().coins > 0, null, 10000), 'clicked the customer: handed over and paid');
  s = await st(); ok(s.statsH.gifts === 1 && s.coins >= 5 && !s.guide, `a gift, ${s.coins} coins, and no more guiding`);
  // keys and the undo button
  await page.keyboard.press('KeyQ'); await page.keyboard.press('KeyS'); await page.keyboard.press('KeyZ'); await page.waitForTimeout(60);
  s = await st(); ok(s.q.length + (s.cur ? 1 : 0) === 3, `keys: Q S Z queue a toy, a paper and a ribbon (${s.cur} + ${s.q.join(',')})`);
  const qn = s.q.length; await page.click('#bUndo'); await page.waitForTimeout(60); s = await st(); ok(s.q.length === qn - 1, 'the undo button takes the last one back');
  await page.keyboard.press('Backspace'); await page.waitForTimeout(60); s = await st(); ok(s.q.length <= Math.max(0, qn - 2), 'Backspace too');
  await page.keyboard.press('KeyS');
  ok(await until(page, () => !!stats().fold, null, 8000), 'the next fold');
  // mash it
  for (let k = 0; k < 12; k++) { await page.keyboard.press('Space'); await page.waitForTimeout(40); }
  s = await st(); ok(s.table && s.table.botch, 'mashing Space: crumpled, lumpy');
  ok(s.tips.includes('mash') || s.tips.includes('botch'), 'and a tip says why');
  await click(page, s.screen.bin);
  ok(await until(page, () => !stats().table, null, 6000), 'clicked the bin: the table is clear');
  await page.keyboard.press('Escape'); s = await st(); const t0 = s.t;
  ok(s.mode === 'pause', 'Esc pauses'); await page.waitForTimeout(400); s = await st(); ok(s.t === t0, 'the clock stops');
  await page.keyboard.press('Escape'); s = await st(); ok(s.mode === 'play', 'Esc resumes');
  await page.click('#bPause'); s = await st(); ok(s.mode === 'pause', 'the pause button'); await page.click('#resume');
  ok(!errs.length, 'no errors ' + errs.slice(0, 3).join(' | '));
  await ctx.close();
}

// ---- the end of an hour
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=result', DESK);
  ok(await until(page, () => stats().mode === 'result', null, 8000), 'the hour ends: its card');
  let s = await st(); ok(s.passed && s.stars >= 1 && s.best[0] >= 1, `passed, ${s.stars} stars, kept`);
  await page.screenshot({ path: `${out}/result.png` });
  ok(!(await fits(page, '#result .page button, #result h2')).length, 'the card fits');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); s = await st();
  ok(s.mode === 'play' && s.hour === 1 && s.clock === '17:00', 'Enter: on to 17:00');
  await page.goto(dev + '?fresh&at=lost'); await page.waitForFunction(() => window.stats);
  ok(await until(page, () => stats().mode === 'result', null, 8000), 'a lost hour: its card');
  s = await st(); ok(!s.passed && await page.evaluate(() => getComputedStyle(document.getElementById('resNext')).display === 'none'), 'not enough coins: no way on');
  await page.screenshot({ path: `${out}/lost.png` });
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); s = await st();
  ok(s.mode === 'play' && s.hour === 0 && s.coins === 0, 'Enter: try the hour again');
  await page.goto(dev + '?fresh&at=won'); await page.waitForFunction(() => window.stats); await page.waitForTimeout(500);
  s = await st(); ok(s.mode === 'won' && await page.evaluate(() => document.querySelectorAll('#wonS .hr').length === 4), 'the evening\'s card: four hours and their stars');
  await page.goto(dev + '?fresh&at=wonsad'); await page.waitForFunction(() => window.stats); await page.waitForTimeout(400);
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('wonHour')).display !== 'none'), 'Santa not served: the card offers 19:00 again');
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); s = await st(); ok(s.mode === 'play' && s.hour === 3, 'Enter: back to 19:00');
  await page.screenshot({ path: `${out}/won.png` });
  ok(!errs.length, 'no errors ' + errs.slice(0, 3).join(' | '));
  await ctx.close();
}

// ---- touch on a phone
{
  const { ctx, page, errs, st } = await open(dev + '?fresh', PHONE), T = await touchOf(page);
  let s = await st(); ok(s.touch, 'a phone: touch controls');
  ok(/Tap/.test(await page.evaluate(() => document.getElementById('ctl').textContent)), 'the start card talks about tapping');
  ok(!(await fits(page, '#card .page button, #card h1')).length, 'the start card fits on a phone');
  const b = await page.evaluate(() => { const r = document.getElementById('go').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await T.tap(b); await page.waitForTimeout(300); s = await st(); ok(s.mode === 'play', 'tap: the stall opens');
  ok(await waitCustomer(page), 'a customer');
  s = await st(); const { line } = orderOf(s);
  await T.tap(s.screen.toy[idx('toy', line.toy)]); s = await st();
  ok(s.cur === 'toy' || s.q[0] && s.q[0].startsWith('toy'), 'tap a toy: the elf goes for it');
  await T.tap(s.screen.paper[idx('paper', line.paper)]);
  ok(await until(page, () => !!stats().fold, null, 8000), 'tap a paper: the fold');
  await foldOnce(page, () => T.tap(s.screen.elf));
  s = await st(); ok(s.fold && s.fold.hits + s.fold.miss >= 1, 'a tap anywhere is a fold');
  await page.screenshot({ path: `${out}/phone.png` });
  ok(!(await layoutOk(page)).length, 'phone layout: ' + (await layoutOk(page)).join(', '));
  const p = await page.evaluate(() => { const r = document.getElementById('bPause').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  await T.tap(p); s = await st(); ok(s.mode === 'pause', 'tap the pause button');
  ok(!errs.length, 'no errors ' + errs.slice(0, 3).join(' | '));
  await ctx.close();
}

// ---- layout at four sizes
for (const [name, opts] of [['1280x720', DESK], ['390x844', PHONE], ['844x390', LAND], ['375x667', SMALL]]) {
  const { ctx, page, errs, st } = await open(dev + '?fresh&at=fold', opts);
  await page.waitForTimeout(500);
  await page.evaluate(() => { tip('Done! Tap the customer to hand it over.', 30); toast('The carol singers by the tree have finished: here comes the crowd!', 30, 'warn'); });
  await page.waitForTimeout(400);
  const s = await st(), bad = await layoutOk(page);
  ok(!bad.length, `${name}: HUD, buttons and tip clear of the stall and each other (${s.layout.side ? 'side' : 'stack'}, x${s.layout.px}) ${bad.join(', ')}`);
  await page.screenshot({ path: `${out}/layout-${name}.png` });
  await page.evaluate(() => { G.mode = 'play'; S.done = true; S.passed = true; S.coins = 50; showResult(); });
  await page.waitForTimeout(600);
  const bc = await fits(page, '#result .page button, #result h2'); ok(!bc.length, `${name}: the hour's card fits ${bc.join(', ')}`);
  ok(!errs.length, `${name}: no errors ` + errs.slice(0, 3).join(' | '));
  await ctx.close();
}

// ---- a whole evening, by a bot, at speed; then progress kept across a reload
if (!quick) {
  const ctx = await browser.newContext(DESK);
  const { page, errs, st } = await open(dev + '?fresh&bot=think&fast=12', null, ctx);
  let won = false;
  for (let k = 0; k < 8 && !won; k++) {
    await until(page, () => ['result', 'won'].includes(stats().mode), null, 60000);
    const s = await st();
    if (s.mode === 'won') { won = true; break; }
    ok(s.passed, `${s.clock.slice(0, 2)}:00 passed with ${s.coins} coins, ${s.stars} stars`);
    await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  }
  let s = await st(); ok(won && s.mode === 'won', 'the bot plays the whole evening to the closing card');
  ok(s.santa === 2 && await page.evaluate(() => getComputedStyle(document.getElementById('wonHour')).display === 'none'), 'Santa served: the happy ending, no need to replay 19:00');
  await page.screenshot({ path: `${out}/evening.png` });
  ok(s.perf.fps >= 30, `perf: ${s.perf.fps} fps, ${s.perf.cpuMs} ms cpu, ${s.perf.drawCalls} draws, ${s.perf.quads} quads`);
  await page.goto(dev); await page.waitForFunction(() => window.stats);
  s = await st(); ok(s.best.every(b => b >= 1) && s.reached === 3 && s.wins >= 1, `progress kept: best ${s.best.join(' ')}, reached ${s.reached}`);
  ok(await page.evaluate(() => getComputedStyle(document.getElementById('goOn')).display !== 'none'), 'the start card offers to start at a later hour');
  ok(!errs.length, 'no errors ' + errs.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
