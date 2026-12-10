// Browser smoke: title and start card, clicks, a miss and its beat, the third-tap skip, keyboard play, R to reshuffle,
// mashing, the release build ignoring dev links, touch play on a phone, HUD / card / results fit at 1280x720, 390x844 and
// 844x390, a whole round played by real clicks to the payoff and the results card, audio unlock, screenshots in shots/
// and stats().perf.   Usage: node tools/smoke.mjs [--out shots]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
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
const dealt = page => page.waitForFunction(() => { const s = stats(); return s.mode === 'play' && !s.busy; }, null, { timeout: 8000 });
// every visible box inside the viewport, and the HUD clear of the board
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
// the HUD must not cover any card, and every HUD box must be inside the screen
async function hudClear(page) {
  return page.evaluate(() => {
    const bad = [], s = stats(), [cw, ch] = s.cardSize;
    for (const el of document.querySelectorAll('#hud .pill, #restart')) {
      const r = el.getBoundingClientRect();
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(el.id + ' off screen');
      for (const c of s.cards) if (r.left < c.x + cw / 2 && r.right > c.x - cw / 2 && r.top < c.y + ch / 2 && r.bottom > c.y - ch / 2) { bad.push(`${el.id} covers a card`); break; }
    }
    return bad;
  });
}
// plays like a player with perfect memory, using only what is on screen (the open cards), by real clicks or taps
async function playRound(page, tap, maxMoves = 60) {
  const seen = new Map(), st = () => page.evaluate(() => stats());
  const hit = async i => { const c = (await st()).cards[i]; if (tap) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y); await wait(60); const s = await st(); for (const o of s.open) seen.set(o.i, o.icon); return s; };
  for (let guard = 0; guard < 200; guard++) {
    let s = await st(); if (s.done || s.moves > maxMoves) return s;
    const hidden = s.cards.map((c, i) => i).filter(i => !s.cards[i].matched && !s.open.some(o => o.i === i));
    const known = [...seen.entries()].filter(([i]) => !s.cards[i].matched);
    let pair = null; for (let a = 0; a < known.length && !pair; a++) for (let b = a + 1; b < known.length; b++) if (known[a][1] === known[b][1]) { pair = [known[a][0], known[b][0]]; break; }
    if (pair) { await hit(pair[0]); await hit(pair[1]); continue; }
    const fresh = hidden.filter(i => !seen.has(i));
    const first = fresh[0] ?? hidden[0]; s = await hit(first);
    const icon = seen.get(first), mate = [...seen.entries()].find(([i, k]) => k === icon && i !== first && !s.cards[i].matched);
    await hit(mate ? mate[0] : (fresh.find(i => i !== first) ?? hidden.find(i => i !== first)));
  }
  return st();
}

// ---- desktop, release build
{
  const { ctx, page, errs, st } = await open(rel, DESK);
  ok(await page.title() === 'Day 10: Jingle Match', 'page title');
  ok((await page.textContent('#card h1')).includes('Jingle Match') && (await page.textContent('#card .day')).includes('Day 10'), 'start card shows Day 10 and the title');
  ok(await page.textContent('#go') === 'Click to start', 'desktop start button says Click to start');
  const ctl = await page.textContent('#ctl'); ok(/arrow keys/.test(ctl) && /Enter/.test(ctl) && /R/.test(ctl), 'card lists the keys');
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 1280x720');
  await wait(500); await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await wait(200);
  let s = await st(); ok(s.mode === 'play' && s.busy, `click starts the deal (${s.mode})`);
  ok(s.audio === 'running', `audio unlocked by the click (${s.audio})`);
  await dealt(page); s = await st(); ok(s.cards.every(c => !c.up) && s.moves === 0, 'sixteen cards dealt face down');
  ok(s.cardSize[0] >= 100, `cards are big on desktop (${s.cardSize.join('x')} px)`);
  const hb = await hudClear(page); ok(hb.length === 0, 'HUD fits 1280x720 and covers no card ' + hb.join('; '));
  // a click flips; two different cards are a miss that turns back after its beat
  await page.mouse.click(s.cards[0].x, s.cards[0].y); await wait(80); s = await st();
  const first = s.open[0]; ok(s.open.length === 1 && first.i === 0, 'clicking a card flips it');
  await page.mouse.click(s.cards[0].x, s.cards[0].y); await wait(80); ok((await st()).open.length === 1, 'clicking the open card again does nothing');
  let other = 1; s = await st();
  await page.mouse.click(s.cards[other].x, s.cards[other].y); await wait(120); s = await st();
  if (s.pairs === 1) { ok(true, 'first two cards happened to match'); }
  else {
    ok(s.open.length === 2 && s.moves === 1, `a second card makes a move (${s.moves})`);
    await wait(250); await page.screenshot({ path: `${out}/desktop-miss.png` });
    await wait(900); s = await st(); ok(s.open.length === 0 && s.cards[0].up === false, 'the miss turns back after its beat');
    // the third tap skips the wait
    await page.mouse.click(s.cards[2].x, s.cards[2].y); await page.mouse.click(s.cards[3].x, s.cards[3].y); await wait(60); s = await st();
    if (s.open.length === 2) { await page.mouse.click(s.cards[4].x, s.cards[4].y); await wait(60); s = await st(); ok(s.open.length === 1 && s.open[0].i === 4, 'a third click during a miss turns it back at once and flips the new card'); }
  }
  // keyboard: arrows show the frame and move it, Enter flips, R reshuffles
  await wait(1000); await page.keyboard.press('ArrowRight'); s = await st(); ok(s.kbd, 'an arrow key shows the selection frame');
  const sel0 = s.sel; await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); s = await st();
  ok(s.sel !== sel0, `arrows move the selection (${sel0} -> ${s.sel})`);
  const before = s.moves, target = s.sel, wasMatched = s.cards[target].matched;
  await page.keyboard.press('Enter'); await wait(80); s = await st();
  ok(wasMatched || s.open.some(o => o.i === target) || s.cards[target].matched, 'Enter flips the selected card');
  await page.keyboard.press('r'); await wait(150); s = await st(); ok(s.busy, 'R starts a reshuffle');
  await dealt(page); s = await st(); ok(s.moves === 0 && s.pairs === 0 && s.cards.every(c => !c.up), 'after the reshuffle: a fresh board, no moves');
  ok(errs.length === 0, 'no errors on desktop' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  // a whole round by clicks, through the payoff to the results
  s = await playRound(page, false);
  ok(s.done && s.pairs === 8, `a remembering player clears the board by clicks in ${s.moves} moves (${s.stars} stars)`);
  ok(s.stars === 3 || s.moves > 16, 'a perfect-memory round earns 3 stars');
  await page.waitForFunction(() => stats().payoff && stats().payoff.star, null, { timeout: 12000 }).catch(() => {});
  await wait(350); await page.screenshot({ path: `${out}/desktop-payoff.png` });
  s = await st(); ok(s.tree.star && s.tree.strands === 4 && s.tree.ornaments === 15, `the payoff lights the tree (${JSON.stringify(s.tree)})`);
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 8000 }).catch(() => {});
  ok(await page.$eval('#res', r => !r.classList.contains('hide')), 'results card shows');
  await wait(900); await page.screenshot({ path: `${out}/desktop-results.png` });
  ok((await fits(page, '#res .box')).length === 0, 'results card fits 1280x720');
  ok((await page.textContent('#resTab')).includes(String(s.moves)), 'results show the moves');
  s = await st(); console.log('     perf desktop payoff', JSON.stringify(s.perf));
  ok(s.perf.fps >= 55, `the payoff holds ${s.perf.fps} fps (frame ${s.perf.frameMs} ms, cpu ${s.perf.cpuMs} ms, ${s.perf.quads} quads, ${s.perf.particles} particles)`);
  await page.click('#again'); await wait(200); s = await st(); ok(s.mode === 'play' && s.busy, 'Play again reshuffles');
  await dealt(page); ok((await st()).moves === 0, 'a fresh round after Play again');
  ok(errs.length === 0, 'no errors through the payoff' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- mashing: rapid clicks everywhere never break the board
{
  const { ctx, page, errs, st } = await open(rel, DESK);
  await page.click('#go'); await dealt(page);
  const s0 = await st(); let bad = 0;
  for (let k = 0; k < 120; k++) {
    const c = s0.cards[(k * 7 + (k >> 2)) % 16]; await page.mouse.click(c.x + (k % 3) - 1, c.y);
    if (k % 10 === 9) { const s = await st(); if (s.open.length > 2 || s.cards.filter(c => c.up && !c.matched).length !== s.open.length) bad++; }
  }
  const s = await st(); ok(bad === 0 && s.moves > 10, `120 mashed clicks keep the board consistent (${s.moves} moves, ${s.pairs} pairs)`);
  ok(errs.length === 0, 'no errors while mashing' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- release ignores dev links
{
  const { ctx, page, st } = await open(rel + '?at=win&skip=1&bot=1', DESK); await wait(700);
  const s = await st(); ok(s.mode === 'card' && !(await page.evaluate(() => !!window.dev)), 'release build ignores dev links');
  await ctx.close();
}
// ---- phone portrait, touch
{
  const { ctx, page, errs, st } = await open(rel, PHONE);
  ok(await page.textContent('#go') === 'Tap to start', 'phone start button says Tap to start');
  ok((await page.textContent('#ctl')).includes('Tap'), 'phone card explains taps');
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 390x844');
  await page.screenshot({ path: `${out}/phone-card.png` });
  await page.tap('#go'); await dealt(page);
  let s = await st(); ok(s.mode === 'play' && s.touch && s.layout.portrait, 'tap starts on a phone, portrait layout');
  ok(s.cardSize[0] >= 60 && s.cardSize[1] >= 80, `cards are big for thumbs (${s.cardSize.join('x')} CSS px)`);
  const rb = await page.$eval('#restart', b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; });
  ok(rb[0] >= 44 && rb[1] >= 44, `restart button is thumb-sized (${rb.map(v => v | 0).join('x')})`);
  const hb = await hudClear(page); ok(hb.length === 0, 'HUD fits 390x844 and covers no card ' + hb.join('; '));
  await page.touchscreen.tap(s.cards[5].x, s.cards[5].y); await wait(80); s = await st(); ok(s.open.length === 1 && s.open[0].i === 5, 'tapping a card flips it');
  await page.touchscreen.tap(s.cards[10].x, s.cards[10].y); await wait(300); s = await st(); ok(s.moves === 1, 'tapping a second card makes a move');
  await page.screenshot({ path: `${out}/phone-play.png` });
  await page.tap('#restart'); await wait(100); s = await st(); ok(s.busy, 'tapping restart reshuffles'); await dealt(page);
  s = await playRound(page, true);
  ok(s.done, `a whole round by taps on a phone (${s.moves} moves)`);
  await page.waitForFunction(() => stats().payoff && stats().payoff.star, null, { timeout: 12000 }).catch(() => {});
  await wait(300); await page.screenshot({ path: `${out}/phone-payoff.png` });
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 8000 }).catch(() => {});
  await wait(900); await page.screenshot({ path: `${out}/phone-results.png` });
  ok((await fits(page, '#res .box')).length === 0, 'results card fits 390x844');
  const tr = await page.evaluate(() => { const r = $('res').getBoundingClientRect(), [x, y] = toCss(LAY.tree[0], LAY.tree[1] - 60); return y < r.top || x < r.left || x > r.right; });
  ok(tr, 'the lit tree stays in view beside the results');
  s = await st(); console.log('     perf phone', JSON.stringify(s.perf), 'route', s.route);
  ok(errs.length === 0, 'no errors on phone' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- phone landscape
{
  const { ctx, page, errs, st } = await open(rel, LAND);
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 844x390');
  await page.screenshot({ path: `${out}/land-card.png` });
  await page.tap('#go'); await dealt(page);
  let s = await st(); ok(!s.layout.portrait, 'landscape layout on a phone held sideways');
  ok(s.cardSize[0] >= 44 && s.cardSize[1] >= 56, `cards are thumb-sized in landscape (${s.cardSize.join('x')})`);
  const hb = await hudClear(page); ok(hb.length === 0, 'HUD fits 844x390 and covers no card ' + hb.join('; '));
  await page.touchscreen.tap(s.cards[0].x, s.cards[0].y); await page.touchscreen.tap(s.cards[15].x, s.cards[15].y); await wait(300);
  await page.screenshot({ path: `${out}/land-play.png` });
  ok(errs.length === 0, 'no errors in landscape' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
  const w = await open(dev + '?at=results&seed=4', LAND);
  await w.page.waitForFunction(() => stats().mode === 'results', null, { timeout: 12000 }).catch(() => {});
  await wait(900); await w.page.screenshot({ path: `${out}/land-results.png` });
  ok((await fits(w.page, '#res .box')).length === 0, 'results card fits 844x390');
  await w.ctx.close();
}
// ---- the locked art reference: every face and the lit tree
{
  const { ctx, page } = await open(dev + '?at=sheet&seed=2', DESK); await wait(1800);
  await page.screenshot({ path: `${out}/desktop-sheet.png` }); await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
