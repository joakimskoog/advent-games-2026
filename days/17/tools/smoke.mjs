// Browser smoke: the title and start card, the release build ignoring dev links, sound and the music box, real key presses
// sliding the elf and pushing presents (level 1 solved with arrow keys, Enter to the next), undo and restart by key, a
// hint from a position that can't be won (never said unasked), hints and their cooldown, swipes and taps on a phone, the levels sheet and the skip-one rule, progress kept
// across a reload, layout fit (HUD, rink, buttons, tip, results) at 1280x720, 390x844, 844x390 and 375x667, the whole game
// played with real key events to the take-off finale, screenshots in shots/ and stats().perf.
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
async function open(url, opts, ctx0) {
  const ctx = ctx0 || await browser.newContext(opts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf);
  return { ctx, page, errs, st: () => page.evaluate(() => window.stats()) };
}
const settle = page => page.waitForFunction(() => !stats().anim, null, { timeout: 5000 });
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
// the rink on screen and clear of the HUD and the button bar
const rinkOk = page => page.evaluate(() => {
  const s = stats(), b = s.board, bad = [], hit = (r, q) => r.left < q.x + q.w && r.right > q.x && r.top < q.y + q.h && r.bottom > q.y;
  if (b.x < 0 || b.y < 0 || b.x + b.w > innerWidth + 1 || b.y + b.h > innerHeight + 1) bad.push(`rink off screen ${JSON.stringify(b)}`);
  for (const id of ['hud', 'bar']) { const r = document.getElementById(id).getBoundingClientRect(); if (r.width && hit(r, b)) bad.push(`rink under #${id}`); }
  // the tip's text never covers the buttons
  const t = document.querySelector('#tip span').getBoundingClientRect(), br = document.getElementById('bar').getBoundingClientRect();
  if (t.width && document.getElementById('tip').offsetParent && t.bottom > br.top + 1 && t.top < br.bottom && t.right > br.left && t.left < br.right) bad.push('tip over the buttons');
  // the tip never covers the rink
  if (t.width && document.getElementById('tip').offsetParent && hit(t, b)) bad.push('tip over the rink');
  // the buttons sit in one row along the bottom (portrait) or one column at the side (landscape)
  const bs = [...document.querySelectorAll('#bar button')].map(e => e.getBoundingClientRect());
  if (br.width && new Set(bs.map(r => Math.round(s.layout.portrait ? r.top : r.left))).size > 1) bad.push('buttons out of line');
  // the rink is the picture: it fills most of the width (portrait) or the height (landscape)
  if (s.layout.portrait ? b.w < innerWidth * 0.7 : b.h < innerHeight * 0.7) bad.push(`rink too small ${b.w}x${b.h}`);
  return bad;
});
const key = async (page, k, wait = true) => { await page.keyboard.press(k); if (wait) { await page.waitForTimeout(30); await settle(page); } };
const ARROW = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];

// ---- the release build: title, card, dev links ignored, sound, level 1 by keys, Enter to level 2, undo and restart, reload
{
  const { ctx, page, errs, st } = await open(rel + '?skip=1&level=9&bot=1&side=port', DESK);
  ok((await page.title()) === 'Day 17: Good Slidings', 'title is "Day 17: Good Slidings"');
  let s = await st(); ok(s.mode === 'card' && s.level === 0, 'the release build shows the start card at level 1 and ignores dev links');
  ok(!s.layout.portrait, 'the release build ignores ?side');
  ok((await page.textContent('#go')).startsWith('Click to start'), 'desktop: "Click to start"');
  ok((await fits(page, '.cardx .page')).length === 0, 'start card fits at 1280x720');
  await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await page.waitForTimeout(500);
  s = await st(); ok(s.mode === 'play' && s.audio === 'running' && s.music, `the start button starts level 1 with sound and music (${s.audio})`);
  ok((await page.textContent('#tipT')).includes('slides'), 'level 1 shows its tip');
  { const bad = [...await rinkOk(page), ...await fits(page, '#hud, #bar, #tip')]; ok(bad.length === 0, 'desktop: the rink, HUD, buttons and tip fit and do not overlap' + (bad.length ? ': ' + bad.join(', ') : '')); }
  await page.screenshot({ path: `${out}/desktop-level1.png` });
  // level 1 by arrow keys: right pushes the present to the right boards; the elf stops in front of it
  const e0 = s.elf;
  await key(page, 'ArrowRight'); s = await st();
  ok(s.moves === 1 && s.elf[0] === e0[0] + 1 && s.boxes.length === 1, `an arrow key slides the elf and pushes the present (elf ${s.elf}, moves ${s.moves})`);
  await key(page, 'KeyZ'); s = await st(); ok(s.moves === 0 && s.elf.join() === e0.join(), 'Z undoes the move');
  await key(page, 'ArrowDown'); await key(page, 'ArrowRight'); await key(page, 'KeyR'); s = await st();
  ok(s.moves === 0 && s.elf.join() === e0.join(), 'R restarts the level');
  await key(page, 'ArrowUp', false); await page.waitForTimeout(250); s = await st(); ok(s.moves === 1, 'up slides the elf to the top boards');
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowDown']) await key(page, k);
  s = await st(); ok(s.moves === 4 && !s.won, 'a wrong path leaves the level unsolved, and a slide into the boards is no move');
  await key(page, 'KeyR');
  // the answer: right, up, right, down
  for (const k of ['ArrowRight', 'ArrowUp', 'ArrowRight', 'ArrowDown']) await key(page, k);
  s = await st(); ok(s.won && s.mode === 'done', `the answer delivers level 1 (${s.moves} moves)`);
  await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 6000 });
  await page.screenshot({ path: `${out}/desktop-delivered.png` });
  ok((await page.textContent('#resT')).includes('Perfect') && (await page.$$eval('#resS i.on', e => e.length)) === 3, 'at par: "Perfect delivery!" and three stars');
  ok((await fits(page, '#res .box')).length === 0, 'the results panel fits at 1280x720');
  s = await st(); ok(s.delivered === 1 && s.stars[0] === 3 && s.best[0] === 4, 'the delivery is recorded: best 4, three stars');
  await page.keyboard.press('Enter'); await page.waitForTimeout(400); s = await st();
  ok(s.mode === 'play' && s.level === 1 && s.moves === 0, 'Enter goes on to level 2');
  // the levels sheet: 12 tags, the skip-one rule
  await page.keyboard.press('KeyL'); await page.waitForTimeout(350);
  const tags = await page.$$eval('#lvGrid .tag', t => t.map(e => e.className));
  ok(tags.length === 12 && tags[0].includes('done') && !tags[1].includes('lock') && !tags[2].includes('lock') && tags[3].includes('lock'), 'L opens the levels sheet: 1 done, 2 and 3 open (one may be skipped), 4 locked');
  ok((await fits(page, '#lv .sheet')).length === 0, 'the levels sheet fits');
  await page.screenshot({ path: `${out}/desktop-levels.png` });
  await page.click('#lvGrid .tag:nth-child(3)'); await page.waitForTimeout(400); s = await st();
  ok(s.mode === 'play' && s.level === 2, 'a tag opens its level');
  // hints: one move shown, then a cooldown
  await page.keyboard.press('KeyH'); await page.waitForTimeout(100); s = await st();
  ok(s.hint != null && s.hinted, `H shows a hint (${['up', 'right', 'down', 'left'][s.hint]}) and marks the level hinted`);
  const h0 = s.hint; await key(page, ARROW[h0]); await page.keyboard.press('KeyH'); await page.waitForTimeout(100); s = await st();
  ok(s.hint == null && (await page.textContent('#bHintI')) !== '?', 'a second hint right away waits for the cooldown (the button counts down)');
  // reload: progress kept
  await page.reload(); await page.waitForFunction(() => window.stats && window.stats().perf);
  ok((await page.textContent('#go')).startsWith('Continue'), 'after a reload the card offers to continue');
  ok(errs.length === 0, 'no errors in the release build' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- stuck: never said on its own; a hint asked for from a position that can't be won says so, the undo button glows
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&level=3', DESK);
  await page.evaluate(() => { stuckPath(dev.S.L).forEach(d => doMove(d)); dev.S.ev.length = 0; goSnap(); });
  await page.waitForTimeout(300);
  let s = await st();
  ok(!s.stuck && (await page.$eval('#tip', e => !e.classList.contains('stuck'))) && !(await page.$eval('#bUndo', e => e.classList.contains('glow'))), 'a position that cannot be won is not announced on its own');
  await page.keyboard.press('KeyH'); await page.waitForTimeout(150); s = await st();
  ok(s.stuck && s.hint == null && !s.hinted && (await page.$eval('#tip', e => e.classList.contains('stuck') && !e.classList.contains('hide'))), 'H there says there is no way on (free: no hint used)');
  ok(await page.$eval('#bUndo', e => e.classList.contains('glow')), 'and the undo button glows');
  await page.screenshot({ path: `${out}/desktop-stuck.png` });
  await key(page, 'KeyZ'); await page.waitForTimeout(150); s = await st();
  ok(!s.stuck && !(await page.$eval('#bUndo', e => e.classList.contains('glow'))), 'undo clears it');
  ok(errs.length === 0, 'no errors (stuck)' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- phones: swipes and taps, layout fit in portrait, landscape and a small phone
for (const [name, opts] of [['phone', PHONE], ['landscape', LAND], ['small', SMALL]]) {
  const { ctx, page, errs, st } = await open(rel, opts);
  ok((await page.textContent('#go')).startsWith('Tap to start'), `${name}: "Tap to start"`);
  ok((await fits(page, '.cardx .page')).length === 0, `${name}: start card fits`);
  if (name === 'phone') await page.screenshot({ path: `${out}/phone-card.png` });
  await page.tap('#go'); await page.waitForTimeout(500);
  let s = await st();
  ok(s.touch && s.mode === 'play', `${name}: touch mode, playing`);
  const bad = [...await rinkOk(page), ...await fits(page, '#hud, #bar, #tip')];
  ok(bad.length === 0, `${name}: the rink, HUD, buttons and tip fit and do not overlap` + (bad.length ? ': ' + bad.join(', ') : ''));
  // a swipe right anywhere: pushes the present
  const swipe = (x0, y0, x1, y1) => page.evaluate(([x0, y0, x1, y1]) => {
    const cv = document.getElementById('gl'), o = (x, y) => ({ pointerId: 7, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true });
    cv.dispatchEvent(new PointerEvent('pointerdown', o(x0, y0)));
    for (let k = 1; k <= 6; k++) cv.dispatchEvent(new PointerEvent('pointermove', o(x0 + (x1 - x0) * k / 6, y0 + (y1 - y0) * k / 6)));
    cv.dispatchEvent(new PointerEvent('pointerup', o(x1, y1)));
  }, [x0, y0, x1, y1]);
  const vw = opts.viewport.width, vh = opts.viewport.height;
  await swipe(vw * 0.3, vh * 0.6, vw * 0.6, vh * 0.62); await page.waitForTimeout(50); await settle(page); s = await st();
  ok(s.moves === 1 && s.elf[0] === 2, `${name}: a swipe right slides the elf into the present (elf ${s.elf})`);
  // a tap above the elf: slides up
  const [ex, ey] = s.elfCss;
  await page.evaluate(([x, y]) => { const cv = document.getElementById('gl'), o = { pointerId: 8, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: true }; cv.dispatchEvent(new PointerEvent('pointerdown', o)); cv.dispatchEvent(new PointerEvent('pointerup', o)); }, [ex, ey - 60]);
  await page.waitForTimeout(50); await settle(page); s = await st();
  ok(s.moves === 2 && s.elf[1] === 1, `${name}: a tap above the elf slides it up (elf ${s.elf})`);
  await page.tap('#bUndo'); await page.waitForTimeout(250); s = await st(); ok(s.moves === 1, `${name}: the undo button undoes`);
  await page.tap('#bReset'); await page.waitForTimeout(350); s = await st(); ok(s.moves === 0, `${name}: the restart button restarts`);
  // the answer by swipes, then the results panel fits
  for (const d of [1, 0, 1, 2]) { const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][d]; await swipe(vw / 2, vh / 2, vw / 2 + dx * 90, vh / 2 + dy * 90); await page.waitForTimeout(40); await settle(page); }
  await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 6000 }).catch(() => {});
  s = await st(); ok(s.won && s.mode === 'done', `${name}: swipes deliver level 1`);
  ok((await fits(page, '#res .box')).length === 0, `${name}: the results panel fits`);
  if (name !== 'small') await page.screenshot({ path: `${out}/${name}-delivered.png` });
  await page.tap('#resNext'); await page.waitForTimeout(500); s = await st();
  ok(s.level === 1 && s.mode === 'play', `${name}: Next opens level 2`);
  if (name !== 'small') await page.screenshot({ path: `${out}/${name}-level2.png` });
  const p = s.perf; ok(p.fps >= 30, `${name}: ${p.fps} fps, ${p.drawCalls} draw calls, ${p.quads} quads, ${p.res} x${p.dps}`);
  ok(errs.length === 0, `${name}: no errors` + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- every level by key presses (the fewest-moves answers, real keyboard events), to the take-off and the finale card
if (!quick) {
  const { ctx, page, errs, st } = await open(dev + '?fresh', DESK);
  await page.click('#go'); await page.waitForTimeout(400);
  const t0 = Date.now();
  for (let i = 0; i < 12; i++) {
    const path = await page.evaluate(() => dev.solve(dev.S.L).path);
    for (const d of path) { await page.keyboard.press(ARROW[d]); await page.waitForTimeout(20); await settle(page); }
    let s = await st();
    if (!s.won) { ok(false, `level ${i + 1} not delivered by its answer`); break; }
    if (i < 11) { await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 8000 }); await page.keyboard.press('Enter'); await page.waitForTimeout(300); }
    if (i === 9) await page.screenshot({ path: `${out}/desktop-level11.png` });
  }
  await page.waitForFunction(() => stats().mode === 'fin', null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(1800); await page.screenshot({ path: `${out}/desktop-finale.png` });
  await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 10000 }).catch(() => {});
  const s = await st();
  ok(s.fin && s.delivered === 12 && s.totalStars === 36, `the whole game by keys: 12 delivered, ${s.totalStars} stars, the finale (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  ok((await page.textContent('#resT')) === 'Merry Christmas!', 'the finale card says Merry Christmas');
  await page.screenshot({ path: `${out}/desktop-finale.png` });
  ok(errs.length === 0, 'no errors in the whole game' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
