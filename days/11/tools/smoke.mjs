// Browser smoke: title and start card, clicks, number keys and taps, presses during playback ignored, a held key counted
// once, the playback really showing the sequence, a wrong bulb ending the run and Enter starting again, mashing, the release
// build ignoring dev links, HUD / status / card / results fit at 1280x720, 390x844 and 844x390 without covering a bulb,
// whole runs by real clicks, keys and taps to the payoff (12) and the results with "Faster!" on the speed-ups, Keep going
// and a golden ball, the perfect tree (24) card, audio unlock, screenshots in shots/ and stats().perf.   Usage: node tools/smoke.mjs [--out shots]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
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
const GOAL = 12, PERFECT = 24;
// what the status line said while the tree played each round (round -> text)
const watchStatus = page => page.evaluate(() => { window.__st = {}; setInterval(() => { const s = stats(); if (s.phase === 'show' && s.mode === 'play') window.__st[s.round] = s.status; }, 40); });
const phase = (page, p, timeout = 20000) => page.waitForFunction(p => stats().phase === p && stats().mode === 'play', p, { timeout });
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
// the HUD and the status line on screen, covering no bulb's touch target
async function hudClear(page) {
  return page.evaluate(() => {
    const bad = [], s = stats(), r0 = s.hitSize / 2;
    for (const el of document.querySelectorAll('#hud .pill, #status')) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push(el.id + ' off screen');
      for (const b of s.bulbs) if (r.left < b.x + r0 && r.right > b.x - r0 && r.top < b.y + r0 && r.bottom > b.y - r0) { bad.push(`${el.id || el.className} covers a bulb`); break; }
    }
    return bad;
  });
}
// press bulb b by a click, a key or a tap
async function pressB(page, how, b) {
  const s = await page.evaluate(() => stats());
  if (how === 'key') await page.keyboard.press(String(b + 1));
  else if (how === 'tap') await page.touchscreen.tap(s.bulbs[b].x, s.bulbs[b].y);
  else await page.mouse.click(s.bulbs[b].x, s.bulbs[b].y);
  await wait(70);
}
// one round as a player: watch the tree (what it flashed), then repeat it
async function playRound(page, how) {
  await phase(page, 'input');
  const s = await page.evaluate(() => stats());
  for (const b of s.played) await pressB(page, how, b);
  return s.played.length;
}
async function playTo(page, how, n) { let k = 0; while (k < n) { k = await playRound(page, how); await page.waitForFunction(() => stats().phase !== 'input', null, { timeout: 5000 }).catch(() => {}); } return k; }

// ---- desktop, release build
{
  const { ctx, page, errs, st } = await open(rel, DESK);
  ok(await page.title() === 'Day 11: Light the Christmas Tree', 'page title');
  ok((await page.textContent('#card h1')).includes('Light the Christmas Tree') && (await page.textContent('#card .day')).includes('Day 11'), 'start card shows Day 11 and the title');
  ok(await page.textContent('#go') === 'Click to start', 'desktop start button says Click to start');
  const ctl = await page.textContent('#ctl'); ok(/1/.test(ctl) && /6/.test(ctl) && /Enter/.test(ctl), 'card lists the number keys and Enter');
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 1280x720');
  await wait(600); await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await wait(150);
  let s = await st(); ok(s.mode === 'play' && s.round === 0, `click starts a run (${s.mode})`);
  ok(s.audio === 'running', `audio unlocked by the click (${s.audio})`);
  await page.waitForFunction(() => stats().phase === 'show', null, { timeout: 5000 }); s = await st();
  ok(s.round === 1 && /Watch/.test(s.status), `round 1 plays with "Watch" showing (${s.status})`);
  // a click while the tree plays does nothing
  await page.mouse.click(s.bulbs[0].x, s.bulbs[0].y); await wait(50); s = await st(); ok(s.phase === 'show' && s.step === 0, 'a click during playback is ignored');
  await phase(page, 'input'); s = await st();
  ok(/Your turn/.test(s.status) && s.played.length === 1, `then "Your turn" (${s.status}, ${s.played.length} light shown)`);
  const hb = await hudClear(page); ok(hb.length === 0, 'HUD and status fit 1280x720 and cover no bulb ' + hb.join('; '));
  ok(s.hitSize >= 120, `bulb targets are big on desktop (${s.hitSize} px)`);
  await page.screenshot({ path: `${out}/desktop-turn.png` });
  // round 1 by click, round 2 by keys; holding a key down counts once
  await pressB(page, 'click', s.played[0]); await page.waitForFunction(() => stats().phase !== 'input', null, { timeout: 3000 });
  s = await st(); ok(s.score === 1 && s.phase === 'clear', `clicking the right bulb clears round 1 (score ${s.score})`);
  // watch round 2 frame by frame: the lit bulbs must be the played ones, in order
  await page.waitForFunction(() => stats().phase === 'show', null, { timeout: 5000 });
  const seen = await page.evaluate(() => new Promise(res => { const seen = []; let last = -1; const id = setInterval(() => { const s = stats(); const on = s.lit.indexOf(true); if (on !== last && on >= 0) seen.push(on); last = on; if (s.phase !== 'show') { clearInterval(id); res({ seen, played: s.played }); } }, 15); }));
  ok(seen.seen.join() === seen.played.join() && seen.played.length === 2, `the tree visibly flashes the sequence (saw ${seen.seen.join(',')}, played ${seen.played.join(',')})`);
  s = await st();
  const k0 = String(s.played[0] + 1);
  await page.keyboard.down(k0); await page.keyboard.down(k0); await wait(60); s = await st();
  ok(s.step === 1, `a held key counts once (step ${s.step})`);
  await page.keyboard.up(k0);
  await pressB(page, 'key', s.played[1]); await wait(100); s = await st(); ok(s.score === 2, `number keys clear round 2 (score ${s.score})`);
  // round 3: a wrong bulb ends the run
  await phase(page, 'input'); s = await st();
  await wait(200); await page.screenshot({ path: `${out}/desktop-watch.png` });
  await pressB(page, 'key', (s.played[0] + 1) % 6); s = await st();
  ok(s.mode === 'over' && s.score === 2, `a wrong bulb ends the run (${s.mode}, score ${s.score})`);
  await wait(500); await page.screenshot({ path: `${out}/desktop-miss.png` });
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 5000 }); await wait(600);
  s = await st(); ok(s.res === 'fail' && /Try again/.test(await page.textContent('#again')), 'the results card offers Try again');
  ok((await page.textContent('#resN')) === '2' && /10 more/.test(await page.textContent('#resHint')), 'results show the score and how many to go');
  ok((await fits(page, '#res .box')).length === 0, 'results card fits 1280x720');
  await page.screenshot({ path: `${out}/desktop-results.png` });
  await page.keyboard.press('Enter'); await wait(150); s = await st(); ok(s.mode === 'play' && s.score === 0 && s.best === 2, `Enter starts again at once, best kept (best ${s.best})`);
  ok(errs.length === 0, 'no errors on desktop' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  // a whole run by keys to the tree, through the payoff
  const t0 = Date.now(); await watchStatus(page);
  await playTo(page, 'key', GOAL);
  await page.waitForFunction(() => stats().mode === 'pay', null, { timeout: 5000 }).catch(() => {});
  s = await st(); ok(s.mode === 'pay' && s.score === GOAL, `repeating ${GOAL} starts the payoff after ${((Date.now() - t0) / 1000).toFixed(0)} s (${s.mode})`);
  const said = await page.evaluate(() => window.__st);
  ok(said[5] === 'Faster!' && said[9] === 'Faster!' && said[4] === 'Watch' && said[6] === 'Watch' && said[12] === 'Watch', `"Faster!" shows on rounds 5 and 9 only (${JSON.stringify(said)})`);
  await page.waitForFunction(() => stats().payoff && stats().payoff.star, null, { timeout: 15000 }).catch(() => {});
  await wait(400); await page.screenshot({ path: `${out}/desktop-payoff.png` });
  s = await st(); ok(s.tree.star && s.tree.full === GOAL && s.tree.windows === 6, `the payoff lights the tree, the strands and every cottage (${JSON.stringify(s.tree)})`);
  console.log('     perf desktop payoff', JSON.stringify(s.perf));
  ok(s.perf.fps >= 55, `the payoff holds ${s.perf.fps} fps (frame ${s.perf.frameMs} ms, cpu ${s.perf.cpuMs} ms, ${s.perf.quads} quads, ${s.perf.particles} particles)`);
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 10000 }).catch(() => {});
  await wait(800); s = await st();
  ok(s.res === 'goal' && /Keep going/.test(await page.textContent('#again')) && await page.isVisible('#over2'), 'results: The tree is lit, with Keep going and Start over');
  ok((await fits(page, '#res .box')).length === 0, 'payoff results card fits 1280x720');
  await page.screenshot({ path: `${out}/desktop-lit.png` });
  await page.keyboard.press('Enter'); await page.waitForFunction(() => stats().phase === 'show', null, { timeout: 5000 }).catch(() => {});
  s = await st(); ok(s.mode === 'play' && s.round === GOAL + 1 && s.tree.star && s.speed === 3, `Keep going plays round ${GOAL + 1}, a step faster, with the tree still lit (round ${s.round}, ${s.status})`);
  await playRound(page, 'key'); await wait(900); s = await st();
  ok(s.tree.balls === 1 && (await page.textContent('#roundV')).replace(/\s/g, '') === `${GOAL + 1}/${PERFECT}`, `clearing it hangs a golden ball and the HUD counts to ${PERFECT} (${s.tree.balls} ball)`);
  await page.screenshot({ path: `${out}/desktop-ball.png` });
  await phase(page, 'input'); s = await st(); await pressB(page, 'key', (s.played[0] + 1) % 6);
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 6000 }).catch(() => {}); s = await st();
  ok(s.res === 'end' && s.tree.star && s.tree.strands === GOAL && s.tree.balls === 1, 'a slip after the goal ends the run with the tree and its ball still lit');
  ok(/1 golden ball hung\. 11 more for a perfect tree/.test(await page.textContent('#resHint')), `and says how far a perfect tree is (${await page.textContent('#resHint')})`);
  await wait(500); await page.keyboard.press('r'); await wait(150); s = await st();
  ok(s.mode === 'play' && !s.tree.star && s.tree.strands === 0 && s.tree.balls === 0, 'R starts over with a dark, bare tree');
  ok(errs.length === 0, 'no errors through the payoff' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- mashing: rapid clicks and keys everywhere, during playback and turns, never break anything
{
  const { ctx, page, errs, st } = await open(rel, DESK);
  await page.click('#go'); await wait(300);
  const s0 = await st(); let runs = 0, best = 0;
  for (let k = 0; k < 400; k++) {
    const b = (k * 7 + (k >> 2)) % 6;
    if (k % 3) await page.mouse.click(s0.bulbs[b].x + (k % 5) - 2, s0.bulbs[b].y); else await page.keyboard.press(String(b + 1));
    await wait(30);
    if (k % 10 === 9) { const s = await st(); best = Math.max(best, s.score); if (s.mode === 'results' || s.mode === 'over') { runs++; await wait(500); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await wait(300); } }
  }
  const s = await st();
  ok(best < 3 && runs > 3, `400 mashed presses: ${runs} runs ended, best score ${best}, the tree never lit (${s.tree.star ? 'lit!' : 'dark'})`);
  ok(errs.length === 0, 'no errors while mashing' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- release ignores dev links
{
  const { ctx, page, st } = await open(rel + '?at=win&skip=1&bot=1', DESK); await wait(700);
  const s = await st(); ok(s.mode === 'card' && !(await page.evaluate(() => !!window.dev)), 'release build ignores dev links');
  await ctx.close();
}
// ---- phone portrait, touch, a whole run to the tree
{
  const { ctx, page, errs, st } = await open(rel, PHONE);
  ok(await page.textContent('#go') === 'Tap to start', 'phone start button says Tap to start');
  ok((await page.textContent('#ctl')).includes('Tap'), 'phone card explains taps');
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 390x844');
  await page.screenshot({ path: `${out}/phone-card.png` });
  await page.tap('#go');
  await page.waitForFunction(() => stats().phase === 'show', null, { timeout: 5000 });
  let s = await st(); ok(s.mode === 'play' && s.touch && s.layout.portrait, 'tap starts on a phone, portrait layout');
  ok(s.hitSize >= 90, `bulb targets are big for thumbs (${s.hitSize} CSS px across)`);
  const gaps = []; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) gaps.push(Math.hypot(s.bulbs[i].x - s.bulbs[j].x, s.bulbs[i].y - s.bulbs[j].y));
  ok(Math.min(...gaps) >= 100, `bulbs stand well apart, the nearest one takes a tap between two (closest ${Math.min(...gaps) | 0} px apart)`);
  const hb = await hudClear(page); ok(hb.length === 0, 'HUD and status fit 390x844 and cover no bulb ' + hb.join('; '));
  await page.waitForFunction(() => stats().lit.some(x => x), null, { timeout: 3000 }).catch(() => {});
  await page.screenshot({ path: `${out}/phone-watch.png` });
  await phase(page, 'input'); await page.screenshot({ path: `${out}/phone-turn.png` });
  ok((await fits(page, '#status, #hud')).length === 0, 'status text fits its box');
  await playTo(page, 'tap', GOAL);
  await page.waitForFunction(() => stats().payoff && stats().payoff.star, null, { timeout: 15000 }).catch(() => {});
  await wait(400); await page.screenshot({ path: `${out}/phone-payoff.png` });
  s = await st(); ok(s.tree.star && s.score === GOAL, `a whole run by taps lights the tree on a phone (score ${s.score})`);
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 10000 }).catch(() => {});
  await wait(800); await page.screenshot({ path: `${out}/phone-results.png` });
  ok((await fits(page, '#res .box')).length === 0, 'results card fits 390x844');
  const tr = await page.evaluate(() => { const r = $('res').getBoundingClientRect(), [, y] = toCss(LAY.tree[0], LAY.tree[1] + TREE.star[1] - 20); return y < r.top; });
  ok(tr, 'the lit star stays in view above the results');
  const bt = await page.$eval('#again', b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }); ok(bt[0] >= 120 && bt[1] >= 44, `Keep going is thumb-sized (${bt.map(v => v | 0).join('x')})`);
  s = await st(); console.log('     perf phone', JSON.stringify(s.perf), 'route', s.route);
  await page.tap('#over2'); await wait(200); s = await st(); ok(s.mode === 'play' && !s.tree.star, 'tapping Start over starts a dark tree');
  ok(errs.length === 0, 'no errors on phone' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- phone landscape
{
  const { ctx, page, errs, st } = await open(rel, LAND);
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 844x390');
  await page.screenshot({ path: `${out}/land-card.png` });
  await page.tap('#go'); await page.waitForFunction(() => stats().phase === 'show', null, { timeout: 5000 });
  let s = await st(); ok(!s.layout.portrait, 'landscape layout on a phone held sideways');
  ok(s.hitSize >= 76, `bulb targets are thumb-sized in landscape (${s.hitSize} CSS px)`);
  const hb = await hudClear(page); ok(hb.length === 0, 'HUD and status fit 844x390 and cover no bulb ' + hb.join('; '));
  await playTo(page, 'tap', 2); s = await st(); ok(s.score === 2, `taps clear rounds in landscape (score ${s.score})`);
  await phase(page, 'input'); await page.screenshot({ path: `${out}/land-play.png` });
  s = await st(); await pressB(page, 'tap', (s.played[0] + 1) % 6);
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 6000 }).catch(() => {}); await wait(700);
  await page.screenshot({ path: `${out}/land-results.png` });
  ok((await fits(page, '#res .box')).length === 0, 'results card fits 844x390');
  ok(errs.length === 0, 'no errors in landscape' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
  const w = await open(dev + '?at=results&seed=4', LAND);
  await w.page.waitForFunction(() => stats().mode === 'results', null, { timeout: 15000 }).catch(() => {});
  await wait(900); await w.page.screenshot({ path: `${out}/land-lit.png` });
  ok((await fits(w.page, '#res .box')).length === 0, 'payoff results card fits 844x390');
  await w.ctx.close();
}
// ---- a perfect tree (dev link: round 24 cleared): every ball hung, its own card with Keep going, at both phone sizes
for (const [name, opts] of [['land', LAND], ['phone', PHONE]]) {
  const { ctx, page, errs, st } = await open(dev + '?at=perfect&seed=4', opts);
  await page.waitForFunction(() => stats().tree.perfect, null, { timeout: 15000 }).catch(() => {});
  await wait(900); await page.screenshot({ path: `${out}/${name}-perfect.png` });
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 8000 }).catch(() => {}); await wait(800);
  const s = await st();
  ok(s.res === 'perfect' && s.tree.balls === PERFECT - GOAL && /A perfect tree/.test(await page.textContent('#resT')) && /Keep going/.test(await page.textContent('#again')), `${name}: a perfect tree hangs all ${s.tree.balls} balls and gets its own card`);
  ok((await fits(page, '#res .box')).length === 0, `${name}: the perfect tree card fits`);
  await page.screenshot({ path: `${out}/${name}-perfect-card.png` });
  ok(errs.length === 0, `${name}: no errors at a perfect tree` + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- the locked art reference: the whole scene lit, every bulb on
{
  const { ctx, page } = await open(dev + '?at=sheet&seed=2', DESK); await wait(1800);
  await page.screenshot({ path: `${out}/desktop-sheet.png` }); await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
