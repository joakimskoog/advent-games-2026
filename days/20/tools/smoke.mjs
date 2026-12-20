// Browser smoke: the title and start card, the release build ignoring dev links, sound and the music box, real mouse
// drags packing the first sack (and a click turning a present, a drop outside the sack, a drop where it doesn't fit),
// packed -> tie up by Enter -> the card -> the next sack, Empty, the sacks sheet and the skip-one rule, progress kept
// across a reload, touch drags (the present rides above the finger) and a second finger turning it on a phone, layout
// fit (HUD, sack, bench, buttons, tip) at 1280x720, 390x844, 844x390 and 375x667, the whole game played with real
// mouse events to the finale (every sack packed perfectly), screenshots in shots/ and stats().perf.
// Usage: node tools/smoke.mjs [--out shots] [--quick]   (PW_EXE=path/to/chrome when Chrome is elsewhere; --quick skips the whole game)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
const args = process.argv.slice(2), out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : 'shots'), quick = args.includes('--quick'); mkdirSync(out, { recursive: true });
const rel = pathToFileURL(resolve('index.html')).href, dev = pathToFileURL(resolve('dev.html')).href;
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' && !process.env.SMOKE_SOFTWARE ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
// the rules in Node, for the answers
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console }; vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n') + ';globalThis.T = { LEVELS, parseLevel, solveSack, loadLevel, S, stufferIdx };', ctx);
const T = ctx.T;
// a perfect pack for sack i; unturned: only with the presents as they start (sack 1 needs no turning)
function answer(i, { unturned = false, stuffer = true } = {}) {
  T.loadLevel(i); const L = T.parseLevel(T.LEVELS[i].map), rot = T.S.rot.slice();
  if (unturned) L.pieces.forEach((p, j) => { p.rots = [p.rots[rot[j]]]; });
  const use = L.pieces.map(p => stuffer || !p.stuffer), holes = stuffer ? 0 : L.pieces[T.stufferIdx(L)].size;
  const a = T.solveSack(L, { use, holes, cap: 1 }).first;
  return a.map(x => ({ ...x, rot: unturned ? rot[x.i] : x.rot }));
}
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
const settle = page => page.waitForTimeout(260);
// the middle of sack cell (r, c) in CSS px
const cellAt = (s, r, c) => [s.sack.x + (c + 0.5) * s.sack.cell, s.sack.y + (r + 0.5) * s.sack.cell];
// the present's first cell, turned rot, at its answer spot: that's where its grab point goes
function dropPoint(s, a) { const L = T.parseLevel(T.LEVELS[s.level].map), [dr, dc] = L.pieces[a.i].rots[a.rot][0]; return cellAt(s, a.r + dr, a.c + dc); }
async function mouseDrag(page, from, to) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  for (let k = 1; k <= 6; k++) await page.mouse.move(from[0] + (to[0] - from[0]) * k / 6, from[1] + (to[1] - from[1]) * k / 6);
  await page.mouse.up(); await settle(page);
}
// turn present i on the bench by clicking it until it's turned rot, then drag it to its answer
async function place(page, st, a) {
  let s = await st();
  for (let k = 0; k < 4 && s.rot[a.i] !== a.rot; k++) { await page.mouse.click(s.grab[a.i][0], s.grab[a.i][1]); await page.waitForTimeout(120); s = await st(); }
  await mouseDrag(page, s.grab[a.i], dropPoint(s, a));
}
// every visible box inside the viewport
async function fits(page, sel) {
  return page.evaluate(sel => {
    const W = innerWidth, H = innerHeight, bad = [];
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).display === 'none' || el.closest('.hide')) continue;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${el.id || el.className} ${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`);
    }
    return bad;
  }, sel);
}
// the sack and the bench on screen, clear of the HUD, the buttons and the tip; the buttons in one line; the sack big enough to play
const layoutOk = page => page.evaluate(() => {
  const s = stats(), bad = [], hit = (r, q) => r.left < q.x + q.w && r.right > q.x && r.top < q.y + q.h && r.bottom > q.y;
  for (const [nm, b] of [['sack', s.sack], ['bench', s.tray]]) {
    if (b.x < 0 || b.y < 0 || b.x + b.w > innerWidth + 1 || b.y + b.h > innerHeight + 1) bad.push(`${nm} off screen ${JSON.stringify(b)}`);
    for (const id of ['hud', 'bar']) { const r = document.getElementById(id).getBoundingClientRect(); if (r.width && hit(r, b)) bad.push(`${nm} under #${id}`); }
    const t = document.querySelector('#tip span').getBoundingClientRect();
    if (t.width && document.getElementById('tip').offsetParent && !document.getElementById('tip').classList.contains('hide') && hit(t, b)) bad.push(`tip over the ${nm}`);
  }
  if (hit({ left: s.sack.x, right: s.sack.x + s.sack.w, top: s.sack.y, bottom: s.sack.y + s.sack.h }, s.tray)) bad.push('sack over the bench');
  const bs = [...document.querySelectorAll('#bar button')].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect());
  if (new Set(bs.map(r => Math.round(s.layout.portrait ? r.top : r.left))).size > 1) bad.push('buttons out of line');
  if (s.sack.cell < 28) bad.push(`sack cells too small (${s.sack.cell} px)`);
  return bad;
});

// ---- the release build: title, card, dev links ignored, sound, sack 1 by mouse, tie up, the card, the next sack
{
  const { ctx, page, errs, st } = await open(rel + '?skip=1&level=5&bot=1&side=port', DESK);
  ok((await page.title()) === 'Day 20: Fits Navidad', 'title is "Day 20: Fits Navidad"');
  let s = await st(); ok(s.mode === 'card' && s.level === 0, 'the release build shows the start card at sack 1 and ignores dev links');
  ok(!s.layout.portrait, 'the release build ignores ?side');
  ok((await page.textContent('#go')).startsWith('Click to start'), 'desktop: "Click to start"');
  ok((await fits(page, '.cardx .page')).length === 0, 'start card fits at 1280x720');
  await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await page.waitForTimeout(700);
  s = await st(); ok(s.mode === 'play' && s.audio === 'running' && s.music, `the start button starts sack 1 with sound and music (${s.audio})`);
  ok((await page.textContent('#tipT')).includes('Drag'), 'sack 1 shows its tip');
  { const bad = [...await layoutOk(page), ...await fits(page, '#hud, #bar, #tip')]; ok(bad.length === 0, 'desktop: the sack, bench, HUD, buttons and tip fit and do not overlap' + (bad.length ? ': ' + bad.join(', ') : '')); }
  await page.screenshot({ path: `${out}/desktop-sack1.png` });
  const ans = answer(0, { unturned: true, stuffer: false });
  // a drop outside the sack: back to the bench
  await mouseDrag(page, s.grab[ans[0].i], [s.sack.x - 60, s.sack.y + s.sack.h + 40 > 700 ? 690 : s.sack.y + s.sack.h + 40]);
  s = await st(); ok(!s.at[ans[0].i], 'a present dropped outside the sack goes back to the bench');
  // a real drag into the sack
  await mouseDrag(page, s.grab[ans[0].i], dropPoint(s, ans[0]));
  s = await st(); ok(s.at[ans[0].i] && s.at[ans[0].i][0] === ans[0].r && s.at[ans[0].i][1] === ans[0].c && s.left === ans.length - 1, `a mouse drag puts a present in the sack where it was dropped (${s.at[ans[0].i]})`);
  // a drop on top of it: it doesn't fit, back it goes
  await mouseDrag(page, s.grab[ans[1].i], dropPoint(s, ans[0]));
  s = await st(); ok(!s.at[ans[1].i], 'a present dropped where it does not fit goes back to the bench');
  // a click turns a present on the bench, four come back round
  const r0 = s.rot[ans[1].i];
  await page.mouse.click(s.grab[ans[1].i][0], s.grab[ans[1].i][1]); await settle(page); s = await st();
  ok(s.rot[ans[1].i] === (r0 + 1) % 4 && !s.at[ans[1].i], 'a click turns a present on the bench a quarter turn');
  for (let k = 0; k < 3; k++) { await page.mouse.click(s.grab[ans[1].i][0], s.grab[ans[1].i][1]); await page.waitForTimeout(120); s = await st(); }
  ok(s.rot[ans[1].i] === r0, 'four clicks turn it all the way round');
  // R while dragging turns the held present
  await page.mouse.move(s.grab[ans[1].i][0], s.grab[ans[1].i][1]); await page.mouse.down(); await page.mouse.move(s.grab[ans[1].i][0] + 30, s.grab[ans[1].i][1] - 20); await page.mouse.move(s.grab[ans[1].i][0] + 40, s.grab[ans[1].i][1] - 30);
  s = await st(); ok(s.held === ans[1].i, 'a drag picks the present up');
  await page.keyboard.press('KeyR'); s = await st(); ok(s.rot[ans[1].i] === (r0 + 1) % 4, 'R turns the present while it is held');
  await page.keyboard.press('KeyR'); await page.keyboard.press('KeyR'); await page.keyboard.press('KeyR');
  await page.mouse.move(10, 700); await page.mouse.up(); await settle(page);
  for (const a of ans.slice(1)) { s = await st(); await mouseDrag(page, s.grab[a.i], dropPoint(s, a)); }
  s = await st(); ok(s.packed && !s.perfect && s.mode === 'play', `every present but the stuffer in: packed (${s.left} left)`);
  ok(await page.isVisible('#bTie') && (await page.textContent('#tipT')).includes('stocking stuffer'), 'packed: the tie-up button shows and the tip mentions the stuffer');
  await page.screenshot({ path: `${out}/desktop-packed.png` });
  // Empty takes everything out; put them back and tie up with Enter
  await page.keyboard.press('KeyE'); await settle(page); s = await st(); ok(s.at.every(a => !a) && !(await page.isVisible('#bTie')), 'E empties the sack, and the tie-up button goes');
  for (const a of ans) { s = await st(); await mouseDrag(page, s.grab[a.i], dropPoint(s, a)); }
  await page.keyboard.press('Enter'); await page.waitForTimeout(500); s = await st();
  ok(s.mode === 'done', 'Enter ties up a packed sack');
  await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 5000 });
  s = await st(); ok(s.stars[0] === 1 && (await page.textContent('#resT')) === 'Packed!', `one star for a packed sack (${s.stars[0]})`);
  ok((await fits(page, '#res .box')).length === 0, 'the card fits');
  await page.screenshot({ path: `${out}/desktop-done.png` });
  await page.keyboard.press('Enter'); await page.waitForTimeout(600); s = await st();
  ok(s.mode === 'play' && s.level === 1, 'Enter goes on to sack 2');
  ok((await page.textContent('#tipT')).toLowerCase().includes('turn'), 'sack 2 teaches turning');
  // the sacks sheet: 1 packed, 2 open, 3 open (one skip allowed), 4 locked
  await page.keyboard.press('KeyL'); await page.waitForTimeout(400);
  const tags = await page.$$eval('#lvGrid .tag', b => b.map(e => e.className));
  ok(tags.length === 6 && tags[0].includes('done') && !tags[1].includes('lock') && !tags[2].includes('lock') && tags[3].includes('lock'), `the sacks sheet: one packed, the next two open, the rest locked (${tags.map(t => t.replace('tag', '').trim() || '-').join(' | ')})`);
  await page.screenshot({ path: `${out}/desktop-sheet.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // progress survives a reload
  await page.reload(); await page.waitForFunction(() => window.stats && window.stats().perf); s = await st();
  ok(s.stars[0] === 1 && (await page.textContent('#go')).startsWith('Continue · sack 2'), 'progress is kept across a reload, and the card offers to continue');
  ok(errs.length === 0, 'no console errors (release)' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- a perfect pack ties itself up and earns two stars (dev build, sack 2: turning by clicks)
{
  const { ctx, page, errs, st } = await open(dev + '?fresh&level=2', DESK);
  await page.waitForTimeout(700);
  for (const a of answer(1)) await place(page, st, a);
  await page.waitForTimeout(400); let s = await st();
  ok(s.perfect && (s.mode === 'done' || s.mode === 'tying'), 'the stuffer in too: a perfect pack ties itself up');
  await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 5000 });
  s = await st(); ok(s.stars[1] === 2 && (await page.textContent('#resT')) === 'Perfect pack!', `two stars for a perfect pack (${s.stars[1]})`);
  ok(errs.length === 0, 'no console errors (perfect pack)' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- touch: drags ride above the finger, a tap turns, a second finger turns the held present; layouts on phones
async function touch(page) {
  const cdp = await page.context().newCDPSession(page);
  const ev = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  return {
    async drag(from, to, second) {
      await ev('touchStart', [from]);
      for (let k = 1; k <= 8; k++) await ev('touchMove', [[from[0] + (to[0] - from[0]) * k / 8, from[1] + (to[1] - from[1]) * k / 8]]);
      if (second) { await ev('touchStart', [to, second]); await page.waitForTimeout(60); await ev('touchEnd', [to]); }
      await page.waitForTimeout(60); await ev('touchEnd', []); await page.waitForTimeout(260);
    },
    async tap(p) { await ev('touchStart', [p]); await page.waitForTimeout(40); await ev('touchEnd', []); await page.waitForTimeout(200); },
  };
}
for (const [name, opts] of [['phone', PHONE], ['landscape', LAND], ['small', SMALL]]) {
  const { ctx, page, errs, st } = await open(dev + '?fresh&level=4', opts);
  await page.waitForTimeout(800);
  let s = await st();
  ok(s.touch && s.layout.portrait === (name !== 'landscape'), `${name}: touch, ${s.layout.portrait ? 'portrait' : 'landscape'} layout`);
  { const bad = [...await layoutOk(page), ...await fits(page, '#hud, #bar, #tip')]; ok(bad.length === 0, `${name}: the sack, bench, HUD, buttons and tip fit and do not overlap (cell ${s.sack.cell} px)` + (bad.length ? ': ' + bad.join(', ') : '')); }
  const tc = await touch(page), ans = answer(3);
  for (const a of ans.slice(0, 3)) {
    s = await st();
    for (let k = 0; k < 4 && s.rot[a.i] !== a.rot; k++) { await tc.tap(s.grab[a.i]); s = await st(); }
    const to = dropPoint(s, a);
    await tc.drag(s.grab[a.i], [to[0], to[1] + 30]);   // the present rides 30 px above the finger
  }
  s = await st(); ok(ans.slice(0, 3).every(a => s.at[a.i] && s.at[a.i][0] === a.r && s.at[a.i][1] === a.c), `${name}: taps turn and touch drags place presents (riding above the finger)`);
  // a second finger while dragging turns the held present
  const a = ans[3], r0 = s.rot[a.i];
  await tc.drag(s.grab[a.i], [s.grab[a.i][0], s.grab[a.i][1] - 40], [20, 20]);
  s = await st(); ok(s.rot[a.i] === (r0 + 1) % 4, `${name}: a second finger turns the held present`);
  await page.screenshot({ path: `${out}/${name}-sack4.png` });
  ok(errs.length === 0, `${name}: no console errors` + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}

// ---- the whole game by real mouse events: every sack packed perfectly, to the finale and its card
if (!quick) {
  const { ctx, page, errs, st } = await open(dev + '?fresh', DESK);
  await page.click('#go'); await page.waitForTimeout(700);
  const t0 = Date.now();
  for (let i = 0; i < 6; i++) {
    let s = await st(); ok(s.level === i && s.mode === 'play', `sack ${i + 1} is up`);
    for (const a of answer(i)) await place(page, st, a);
    s = await st(); ok(s.perfect, `sack ${i + 1}: packed perfectly by mouse`);
    if (i < 5) { await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 6000 }); await page.keyboard.press('Enter'); await page.waitForTimeout(700); }
  }
  let s = await st(); await page.waitForFunction(() => stats().mode === 'fin', null, { timeout: 6000 }).catch(() => {}); s = await st(); ok(s.mode === 'fin', `after the last sack: the finale (${s.mode})`);
  await page.waitForTimeout(4500); await page.screenshot({ path: `${out}/desktop-finale-sleigh.png` });
  await page.waitForFunction(() => !document.getElementById('res').classList.contains('hide'), null, { timeout: 15000 });
  s = await st(); ok(s.fin && s.totalStars === 12 && (await page.textContent('#resT')) === 'Merry Christmas!', `the finale's card: Merry Christmas, ${s.totalStars} of 12 stars`);
  ok((await fits(page, '#res .box')).length === 0, 'the finale card fits');
  await page.waitForTimeout(500); await page.screenshot({ path: `${out}/desktop-finale.png` });
  console.log(`     (the whole game by mouse took ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  s = await st(); ok(s.perf.fps >= 50, `smooth: ${s.perf.fps} fps, ${s.perf.cpuMs} ms of script a frame, ${s.perf.drawCalls} draw calls`);
  ok(errs.length === 0, 'no console errors (whole game)' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
