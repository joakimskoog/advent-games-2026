// Browser smoke: title and start card, keyboard deploys, cooldowns and candy, cannons, the camera, calling Santa, the release build
// ignoring dev links, touch play on a phone, HUD and card fit at 1280x720, 390x844 and 844x390, a whole bot battle
// to the payoff and the results card, defeat, audio unlock, screenshots in shots/ and stats().perf.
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
// every visible HUD/card box inside the viewport, and the dock buttons not overlapping each other
async function fits(page, sel) {
  return page.evaluate(sel => {
    const W = innerWidth, H = innerHeight, bad = [];
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect(); if (!r.width || getComputedStyle(el).display === 'none' || el.closest('.hide')) continue;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${el.id || el.className} ${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`);
    }
    const bs = [...document.querySelectorAll('#dock .ub, #santa, #candy')].map(e => [e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width);
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const [a, A] = bs[i], [b, B] = bs[j]; if (A.left < B.right - 1 && B.left < A.right - 1 && A.top < B.bottom - 1 && B.top < A.bottom - 1) bad.push(`overlap ${a}/${b}`); }
    return bad;
  }, sel);
}

// ---- desktop, release build
{
  const { ctx, page, errs, st } = await open(rel, DESK);
  ok(await page.title() === 'Day 8: Ho Ho Hold the Line', 'page title');
  ok((await page.textContent('#card h1')).includes('Ho Ho Hold the Line') && (await page.textContent('#card .day')).includes('Day 8'), 'start card shows Day 8 and the title');
  ok(await page.textContent('#go') === 'Click to start', 'desktop start button says Click to start');
  ok((await page.textContent('#ctl')).includes('Space'), 'card lists the keys');
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 1280x720');
  await wait(600); await page.screenshot({ path: `${out}/desktop-card.png` });
  await page.click('#go'); await wait(300);
  let s = await st(); ok(s.mode === 'play' && s.candy >= 60, `click starts the battle (${s.mode}, ${s.candy} candy)`);
  ok(s.audio === 'running', `audio unlocked by the click (${s.audio})`);
  await page.keyboard.press('1'); await wait(100); s = await st();
  ok(s.deployed === 1 && s.units.you === 1 && s.candy < 60, `key 1 sends an elf (${s.deployed} sent, ${s.candy} candy)`);
  await page.keyboard.press('1'); await wait(50); ok((await st()).deployed === 1, 'elf cooldown blocks a second elf at once');
  await page.keyboard.press('2'); await wait(100); s = await st(); ok(s.deployed === 2, 'key 2 sends a snowman');
  await page.keyboard.press('3'); await wait(100); s = await st(); ok(s.deployed === 2, `key 3 refused without candy (${s.candy})`);
  ok(await page.$eval('#b_reindeer', b => b.classList.contains('poor')), 'unaffordable button is dimmed');
  await page.keyboard.press(' '); await wait(100); s = await st(); ok(!s.santaOn && s.calls === 0 && s.santa >= 45 && s.santa < 100, `Space does nothing before the Santa meter is full (${s.santa}%)`);
  ok((await fits(page, '#top .base, #dock .ub, #santa, #candy')).length === 0, 'HUD fits 1280x720 with no overlaps');
  await page.click('#b_elf'); await wait(100); ok((await st()).deployed >= 2, 'clicking a unit button works');
  await page.keyboard.press('4'); await wait(100); s = await st(); ok(s.cannons[0] === 1, `key 4 refused without 70 candy (${s.cannons}, ${s.candy} candy)`);
  ok(s.cannons[1] === 1, 'Jack starts with one cannon too');
  // the camera is the player's: arrows pan it, it stays put, the minimap jumps it
  const c0 = s.cam; await page.keyboard.down('ArrowRight'); await wait(600); await page.keyboard.up('ArrowRight');
  const c1 = (await st()).cam; ok(c1 > c0 + 60, `holding Right pans the camera (${c0} -> ${c1})`);
  await wait(2500); const c2 = (await st()).cam; ok(Math.abs(c2 - c1) < 3, `the camera stays where it was left (${c1} -> ${c2})`);
  const mm = await page.evaluate(() => { const x0 = (R.Vw - LAY.mapW) / 2; return [R.ox + (x0 + LAY.mapW * 0.02) * R.px, R.oy + (LAY.mapY + 4) * R.px]; });
  await page.mouse.click(mm[0], mm[1]); await wait(100); ok((await st()).cam < 10, `clicking the minimap jumps the camera (${(await st()).cam})`);
  await wait(4000); await page.screenshot({ path: `${out}/desktop-play.png` });
  s = await st(); ok(s.units.you >= 2, `units march (${JSON.stringify(s.units)})`);
  ok(errs.length === 0, 'no errors on desktop' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('     perf desktop', JSON.stringify(s.perf));
  await ctx.close();
}
// ---- release ignores dev links
{
  const { ctx, page, st } = await open(rel + '?at=win&skip=1&rich=1', DESK); await wait(800);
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
  await page.tap('#go'); await wait(300);
  let s = await st(); ok(s.mode === 'play' && s.touch, 'tap starts on a phone');
  const big = await page.$eval('#b_elf', b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; });
  ok(big[0] >= 88 && big[1] >= 80, `unit buttons are big for thumbs (${big.map(v => v | 0).join('x')})`);
  await page.tap('#b_elf'); await wait(120); s = await st(); ok(s.deployed === 1, 'tapping the elf button deploys');
  await page.tap('#b_snowman'); await wait(120); s = await st(); ok(s.deployed === 2, 'tapping the snowman button deploys');
  const bad = await fits(page, '#top .base, #dock .ub, #santa, #candy'); ok(bad.length === 0, 'HUD fits 390x844 with no overlaps ' + bad.join('; '));
  const cb = await page.$eval('#b_cannon', b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; });
  ok(cb[0] >= 80 && cb[1] >= 48, `cannon button is thumb-sized (${cb.map(v => v | 0).join('x')})`);
  // a finger drag on the field pans the camera and a flick glides it
  const cdp = await ctx.newCDPSession(page), c0 = (await st()).cam, touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 500 }] });
  await touch('touchStart', 300); for (let x = 290; x >= 120; x -= 17) { await touch('touchMove', x); await wait(16); } await touch('touchEnd');
  await wait(600); const c1 = (await st()).cam; ok(c1 > c0 + 40, `dragging the field pans the camera (${c0} -> ${c1})`);
  await page.evaluate(() => { stats(); }); await wait(3500);
  await page.screenshot({ path: `${out}/phone-play.png` });
  s = await st(); ok(s.layout.portrait && s.layout.dps >= 5, `portrait game pixels are chunky (${s.layout.Vw}x${s.layout.Vh} x${s.layout.dps})`);
  ok(errs.length === 0, 'no errors on phone' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('     perf phone', JSON.stringify(s.perf), 'route', s.route);
  await ctx.close();
}
// ---- phone landscape
{
  const { ctx, page, errs, st } = await open(dev + '?seed=2', LAND);
  ok((await fits(page, '#card .page, #go')).length === 0, 'card fits 844x390');
  await page.screenshot({ path: `${out}/land-card.png` });
  await page.tap('#go'); await wait(200);
  await page.evaluate(() => { G.side[0].santa = 100; }); await wait(200);
  ok(await page.$eval('#santa', b => b.classList.contains('ready')), 'the Santa button lights up when the meter is full');
  const bad = await fits(page, '#top .base, #dock .ub, #santa, #candy'); ok(bad.length === 0, 'HUD fits 844x390 with no overlaps ' + bad.join('; '));
  await page.tap('#santa', { force: true }); await wait(150); let s = await st(); ok(s.santaOn && s.calls === 1 && s.santa === 0, `tapping Santa calls him in (${s.santaOn}, meter ${s.santa})`);
  await page.tap('#b_reindeer'); await wait(500); await page.screenshot({ path: `${out}/land-sleigh.png` });
  await wait(1200); s = await st(); ok(s.santaOn && s.santaHp > 0, `Santa lands and fights (${s.santaHp} hp)`); await page.screenshot({ path: `${out}/land-santa.png` });
  ok(await page.$eval('#santa', b => b.classList.contains('on') && !b.classList.contains('ready')), 'the Santa button shows he is out');
  await page.evaluate(() => { G.side[0].candy = 200; }); await wait(100);
  await page.tap('#b_cannon'); await wait(150); s = await st(); ok(s.cannons[0] === 2 && s.candy < 200, `tapping Cannon builds a second cannon (${s.cannons}, ${s.candy} candy)`);
  ok((await page.textContent('#cannonC')) === '110', 'the next cannon costs more');
  ok(errs.length === 0, 'no errors in landscape' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- a whole battle with the bot (fast), the payoff and the results card
{
  const { ctx, page, errs, st } = await open(dev + '?skip=1&bot=1&fast=16&seed=5', DESK);
  await page.waitForFunction(() => stats().over, null, { timeout: 60000 }).catch(() => {});
  let s = await st(); ok(s.over && s.over.winner === 0, `bot battle won (${JSON.stringify(s.over)}, ${s.kills} kills, ${s.lost} lost)`);
  ok(s.over && s.over.t > 90 && s.over.t < 240, `battle length ${s.over && s.over.t} s is 1.5-4 minutes`);
  await page.evaluate(() => { G.fast = 1; });
  await wait(3400); await page.screenshot({ path: `${out}/desktop-payoff.png` });
  s = await st(); ok(s.payoff && s.payoff.gone, 'the Frost Workshop collapses');
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 9000 }).catch(() => {});
  ok(await page.$eval('#res', r => !r.classList.contains('hide')), 'results card shows');
  await wait(700); await page.screenshot({ path: `${out}/desktop-results.png` });
  ok((await fits(page, '#res .page')).length === 0, 'results card fits');
  await page.click('#again'); await wait(200); s = await st(); ok(s.mode === 'play' && s.t < 1, 'Battle again restarts');
  ok(errs.length === 0, 'no errors through the payoff' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await ctx.close();
}
// ---- defeat, and the phone payoff layout
{
  const { ctx, page, st } = await open(dev + '?at=lose', PHONE);
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 9000 }).catch(() => {});
  ok((await page.textContent('#resT')).includes('Frozen'), 'defeat shows the frozen card');
  ok((await fits(page, '#res .page')).length === 0, 'defeat card fits 390x844');
  await page.screenshot({ path: `${out}/phone-lose.png` });
  await ctx.close();
  const w = await open(dev + '?at=win', PHONE); await wait(3600); await w.page.screenshot({ path: `${out}/phone-payoff.png` });
  ok((await w.st()).payoff.win, 'phone payoff runs'); await w.ctx.close();
}
// ---- perf: a busy battle at normal speed
{
  const { ctx, page, st } = await open(dev + '?at=mid&seed=6', DESK);
  await page.waitForFunction(() => stats().t >= 90, null, { timeout: 30000 }).catch(() => {});
  await wait(4000); const s = await st();
  ok(s.perf.fps >= 55, `busy battle holds ${s.perf.fps} fps (frame ${s.perf.frameMs} ms, cpu ${s.perf.cpuMs} ms, ${s.perf.quads} quads)`);
  console.log('     stats().perf', JSON.stringify(s.perf));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all smoke checks passed');
process.exit(fails ? 1 : 0);
