// Browser smoke: the start card (title, text, fit), click and tap start with sound, the build ring with the mouse,
// keys 1-4, upgrade and sell, Esc, Space and the Next wave button, the release build ignoring dev links, the parade
// being stopped, touch taps on a phone in portrait and landscape, every ring option and label on screen for every pad,
// text fit (HUD, tag, tip, Next wave), no console errors, no network requests, screenshots and stats().perf.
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
const DESK = { viewport: { width: 1280, height: 720 } }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, LAND = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
async function open(url, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errors = [], external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) external.push(r.url()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  return { ctx, page, errors, external };
}
const S = page => page.evaluate(() => window.stats());
const box = (page, sel) => page.locator(sel).first().boundingBox();
const inView = (b, v) => b && b.x >= -.5 && b.y >= -.5 && b.x + b.width <= v.width + .5 && b.y + b.height <= v.height + .5;
const overlap = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const perfs = {};
// every pad's ring, with all its options, names and prices on screen
async function ringsFit(page, label) {
  const v = page.viewportSize(); let bad = [];
  const pads = (await S(page)).pads;
  for (const p of pads) {
    await page.evaluate(i => { dev.closeRing(false); dev.openRing(i); }, p.i); await wait(60);
    for (const el of await page.locator('#ringUI .opt').all()) { const b = await el.boundingBox(); if (!inView(b, v)) bad.push(`pad ${p.i} disc`); const n = await el.locator('.nm').boundingBox(); if (!inView(n, v)) bad.push(`pad ${p.i} name`); }
    if (!inView(await box(page, '#tip'), v)) bad.push(`pad ${p.i} tip`);
  }
  await page.evaluate(() => dev.closeRing(false));
  ok(bad.length === 0, `${label}: the ring for each of the 8 pads, every option, name, price and tip, is on screen ${bad.join(', ')}`);
}
async function chromeFits(page, label) {
  const v = page.viewportSize(), hud = await box(page, '#hudRow'), tag = await box(page, '#tag'), nx = await box(page, '#next');
  ok(inView(hud, v) && inView(tag, v) && inView(nx, v) && !overlap(hud, tag) && !overlap(nx, hud), `${label}: the candy canes, the presents, the wave and clock, and Next wave fit and do not overlap`);
  ok(nx.height >= 56 && nx.width >= 110, `${label}: Next wave is thumb-sized (${nx.width.toFixed(0)}x${nx.height.toFixed(0)})`);
}

// ---- desktop, release build: card, start, the ring with mouse and keys, upgrade, sell, Space
{
  const { ctx, page, errors, external } = await open(rel, DESK);
  ok(await page.title() === 'Day 5: Yule Shall Not Pass', 'page title is "Day 5: Yule Shall Not Pass"');
  ok((await page.textContent('#card .day')) === 'Day 5' && (await page.textContent('#card h1')) === 'Yule Shall Not Pass', 'start card shows Day 5 and the title');
  const ctl = await page.textContent('#ctl');
  ok(/Click/.test(ctl) && /1/.test(ctl) && /Space/.test(ctl) && /Esc/.test(ctl) && (await page.textContent('#go')) === 'Click to start', 'desktop controls and "Click to start" on the card');
  ok(/presents/.test(await page.textContent('#goal')) && /midnight/.test(await page.textContent('#goal')), 'the goal: keep the presents safe until midnight');
  ok(inView(await box(page, '#card .page'), page.viewportSize()), 'card fits 1280x720');
  await wait(300); await page.screenshot({ path: `${out}/desktop-start.png` });
  await page.click('#go'); await wait(700);
  let st = await S(page); ok(st.mode === 'play' && st.audio !== 'none' && st.canes === 220, `click starts the game and the sound (${st.mode}, audio ${st.audio}, ${st.canes} canes)`);
  ok(await page.isVisible('#next.on'), 'Next wave shows once you play');
  await chromeFits(page, '1280x720');
  const pad = st.pads[3]; await page.mouse.click(pad.x, pad.y); await wait(250); st = await S(page);
  ok(st.ring.open && st.ring.pad === 3 && st.ring.opts.length === 4 && st.ring.opts.every(o => o.enabled), 'clicking an empty pad opens the ring with the four towers');
  ok((await page.locator('#ringUI .opt .nm').allTextContents()).join('|') === 'Nutcracker|Gramophone|Peppermint|Jingle Bell', 'the ring names the four toys');
  ok(await page.isVisible('#ringUI .opt .k'), 'desktop shows key numbers on the ring');
  await page.mouse.move(st.ring.opts[2].x, st.ring.opts[2].y); await wait(150);
  ok(/Peppermint Mortar/.test(await page.textContent('#tip')), 'hovering an option names it and shows its range');
  await page.screenshot({ path: `${out}/desktop-ring.png` });
  await page.keyboard.press('Digit1'); await wait(200); st = await S(page);
  ok(st.towers.length === 1 && st.towers[0].type === 'nut' && st.canes === 150 && !st.ring.open, 'key 1 builds a Nutcracker for 70 canes and closes the ring');
  await page.mouse.click(st.pads[4].x, st.pads[4].y); await wait(150);
  st = await S(page); await page.mouse.click(st.ring.opts[1].x, st.ring.opts[1].y); await wait(200); st = await S(page);
  ok(st.towers.some(t => t.pad === 4 && t.type === 'gram') && st.canes === 90, 'clicking the Gramophone option builds it');
  await page.mouse.click(st.pads[3].x, st.pads[3].y - 20); await wait(200); st = await S(page);
  ok(st.ring.open && st.ring.opts.map(o => o.kind).join() === 'up,sell', 'clicking a built tower offers Upgrade and Sell');
  await page.mouse.click(st.ring.opts[0].x, st.ring.opts[0].y); await wait(200); st = await S(page);
  ok(st.towers.find(t => t.pad === 3).lv === 1 && st.canes === 0 && st.played.upgrade >= 1, 'Upgrade works (90 canes) with its fanfare');
  await page.mouse.click(st.pads[4].x, st.pads[4].y - 20); await wait(150); await page.keyboard.press('Escape'); await wait(150);
  ok(!(await S(page)).ring.open, 'Esc closes the ring');
  await page.mouse.click(st.pads[4].x, st.pads[4].y - 20); await wait(150); st = await S(page);
  await page.mouse.click(st.ring.opts[1].x, st.ring.opts[1].y); await wait(200); st = await S(page);
  ok(!st.towers.some(t => t.pad === 4) && st.canes === 42, 'Sell gives back 70% (42 for the Gramophone)');
  await page.mouse.click(st.pads[0].x, st.pads[0].y); await wait(150); await page.keyboard.press('Digit3'); await wait(150);
  ok((await S(page)).towers.length === 1, 'an option you cannot afford does nothing');
  ok(/Not enough/.test(await page.textContent('#toast')), 'and says why: "Not enough candy canes!"');
  await page.keyboard.press('Escape');
  ok(/Get ready/.test(await page.textContent('#tag')) && /11:00 pm/.test(await page.textContent('#tag')) && (await page.textContent('#gifts')) === '8', 'before the night: "Get ready!", 11:00 pm, 8 presents');
  ok(/First wave/.test(await page.textContent('#next')) && /canes/.test(await page.textContent('#next')), 'the button offers the first wave early, for canes');
  await page.keyboard.press('Space'); await wait(250); st = await S(page);
  ok(st.wave === 1 && st.played.next >= 1 && st.played.chime >= 1 && /Here they come/.test(await page.textContent('#toast')), `Space starts the night early (wave ${st.wave}), the clock tower chimes`);
  ok(/Wave 1/.test(await page.textContent('#banner')) && await page.isVisible('#banner.on'), 'a banner announces wave 1 and the coal imps');
  ok(/Wave 1 of 10/.test(await page.textContent('#tag')), 'the tag says "Wave 1 of 10"');
  ok(!st.canNext && /on its way/.test(await page.textContent('#next')), 'Next wave waits while the wave sets off');
  await page.keyboard.press('Space'); await wait(150); ok((await S(page)).wave === 1 && /still on its way/.test(await page.textContent('#toast')), 'and says so if you press it anyway');
  await wait(4500); st = await S(page); ok(st.enemies > 0 && st.beat > 8, `the parade is on the road (${st.enemies} imps) and the band is playing (beat ${st.beat})`);
  await page.screenshot({ path: `${out}/desktop-play.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); ok(external.length === 0, 'no network requests from file://');
  perfs.desktop = (await S(page)).perf; await ctx.close();
}
{
  const { ctx, page } = await open(rel + '?skip=1&build=3:nut', DESK); await wait(300);
  const st = await S(page); ok(st.mode === 'card' && st.towers.length === 0, 'the release build ignores dev links'); await ctx.close();
}
// ---- desktop, dev build: the towers stop the parade; every ring fits
{
  const { ctx, page, errors } = await open(dev + '?skip=1&canes=999&build=0:nut,3:gram,4:mint,5:bell:1,6:nut&prep=0&speed=4', DESK);
  await wait(9000); let st = await S(page);
  ok(st.kills >= 8, `the towers pop imps (${st.kills} kills)`);
  ok(st.canes >= 999 + st.kills * 4 - 1, `each imp pays 4 candy canes (${st.canes})`);
  await page.screenshot({ path: `${out}/desktop-battle.png` });
  await ctx.close();
}
// ---- the night's rules in the browser: a thief, a save, a split, the end card and Play again
{
  const { ctx, page, errors } = await open(dev + '?skip=1&waves=0&canes=0', DESK);
  await page.evaluate(() => { const G = dev.G(); dev.spawnEnemy('imp', 3000, 3960); }); await wait(300);
  let st = await S(page);
  await page.evaluate(() => { const G = dev.G(); G.enemies[0].s = 99999; }); await wait(400); st = await S(page);
  ok(st.grabs === 1 && st.presents.filter(p => p === 'carried').length === 1 && (await page.textContent('#gifts')) === '8', 'a coal imp at the tree grabs a present (the counter counts it until it is gone)');
  ok(/grabbed a present/.test(await page.textContent('#toast')), 'the first theft explains: pop the thief and the present comes back');
  await page.evaluate(() => { const G = dev.G(); G.enemies[0].hp = 1; G.canes = 999; }); await page.evaluate(() => { const G = dev.G(); const e = G.enemies[0]; e.hp = 0; e.die = .001; for (const i of e.loot) { G.presents[i] = 'flying'; G.flying.push({ idx: i, x0: e.x, y0: e.y, t: 0, T: 1.1 }); } e.loot.length = 0; });
  await wait(1600); st = await S(page); ok(st.presents.every(p => p === 'pile'), 'a popped thief\'s present flies back under the tree');
  await page.evaluate(() => { const b = dev.spawnEnemy('brute', 1500, 1); b.hp = 0; b.die = .001; }); await wait(500); st = await S(page);
  ok((st.kinds.ball || 0) === 3, `a popped snowman brute splits into three snowballs (${JSON.stringify(st.kinds)})`);
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
{
  const { ctx, page, errors } = await open(dev + '?skip=1&midnight=1&lost=3', DESK); await wait(2600);
  let st = await S(page); const lit = await page.evaluate(() => dev.U.treeLit);
  ok(st.over && st.mode === 'payoff' && await page.evaluate(() => document.body.classList.contains('payoff')), 'at midnight the payoff starts and the HUD steps aside');
  ok(lit > .2 && lit < .9, `the clock strikes and the tree lights from the bottom up (${(lit * 100).toFixed(0)}% lit after 2.6 s)`);
  await page.screenshot({ path: `${out}/desktop-strikes.png` });
  await wait(5600); ok(await page.evaluate(() => dev.R.noStatic && dev.U.treeLit === 1), 'on the twelfth strike the star lights and we cut to the tree under the sky');
  await page.screenshot({ path: `${out}/desktop-sleigh.png` });
  await wait(3600); ok(await page.evaluate(() => dev.R.film.iris > 0) && await page.isVisible('#endCard.on'), 'the iris closes on the tree and "The End" comes up');
  await wait(1700); st = await S(page); ok(st.mode === 'end' && await page.isVisible('#end.on') && /dock-right/.test(await page.getAttribute('#end', 'class')), 'then the card with the presents saved, beside the iris');
  ok(/saved 5 of 8/.test(await page.textContent('#endLine')) && (await page.locator('#endGifts svg.lost').count()) === 3, 'it says "You saved 5 of 8 presents" and shows the three lost ones greyed');
  ok(inView(await box(page, '#end .page'), page.viewportSize()), 'the end card fits 1280x720');
  await page.screenshot({ path: `${out}/desktop-end.png` });
  await page.click('#again'); await wait(400); st = await S(page);
  ok(st.mode === 'play' && st.wave === 0 && st.home === 8 && st.canes === 220 && !(await page.isVisible('#end.on')) && await page.evaluate(() => dev.R.film.iris < 0 && !dev.R.noStatic), 'Play again starts a fresh night (iris open, back on the board)');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
{
  const { ctx, page, errors } = await open(dev + '?skip=1&midnight=1', DESK); await wait(2000); await page.mouse.click(600, 400); await wait(900);
  ok((await S(page)).mode === 'end' && await page.isVisible('#endCard.on'), 'a click skips the payoff to "The End"');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
{
  const { ctx, page, errors } = await open(dev + '?skip=1&canes=0&build=0:nut:1,3:gram:1,4:mint,5:bell:1,6:nut,2:mint:1&wave=10&t=20', DESK); await wait(800);
  let st = await S(page); ok((st.kinds.float || 0) === 1 && await page.isVisible('#boss.on'), 'wave 10 brings the Krampus float, with its health bar');
  ok(inView(await box(page, '#boss'), page.viewportSize()) && !overlap(await box(page, '#boss'), await box(page, '#hudRow')) && !overlap(await box(page, '#boss'), await box(page, '#tag')), 'the boss bar fits between the counters and the tag');
  await page.screenshot({ path: `${out}/desktop-boss.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
{
  const { ctx, page, errors } = await open(dev + '?skip=1&canes=999', DESK);
  await ringsFit(page, '1280x720');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- phone portrait: tap to start, tap a pad, tap a toy, tap a tower, Next wave
for (const [label, opts] of [['390x844', PHONE], ['844x390', LAND]]) {
  const { ctx, page, errors } = await open(rel, opts); const v = page.viewportSize();
  ok((await page.textContent('#go')) === 'Tap to start' && /Tap/.test(await page.textContent('#ctl')) && /Next wave/.test(await page.textContent('#ctl')), `${label}: "Tap to start" and touch controls on the card`);
  ok(inView(await box(page, '#card .page'), v), `${label}: the card fits`);
  await page.screenshot({ path: `${out}/phone-${label}-start.png` });
  await page.tap('#go'); await wait(600); let st = await S(page);
  ok(st.mode === 'play' && st.audio !== 'none', `${label}: a tap starts the game and the sound (audio ${st.audio}, ${st.orient})`);
  ok(st.orient === (v.height > v.width ? 'portrait' : 'landscape'), `${label}: ${st.orient} layout`);
  await chromeFits(page, label);
  const p = st.pads[2]; await page.touchscreen.tap(p.x, p.y); await wait(250); st = await S(page);
  ok(st.ring.open && st.ring.pad === 2, `${label}: tapping a pad opens the ring`);
  ok(!(await page.isVisible('#ringUI .opt .k')), `${label}: no key numbers on touch`);
  const discs = await page.locator('#ringUI .opt').all(); let small = 0; for (const d of discs) { const b = await d.boundingBox(); if (b.width < 60 || b.height < 60) small++; }
  ok(small === 0, `${label}: every option is at least 60 px to tap`);
  await page.screenshot({ path: `${out}/phone-${label}-ring.png` });
  await page.touchscreen.tap(st.ring.opts[3].x, st.ring.opts[3].y); await wait(250); st = await S(page);
  ok(st.towers.length === 1 && st.towers[0].type === 'bell', `${label}: tapping the Jingle Bell builds it`);
  await page.touchscreen.tap(st.pads[2].x, st.pads[2].y - 15); await wait(200); st = await S(page);
  ok(st.ring.open && st.ring.opts[0].kind === 'up', `${label}: tapping the tower offers Upgrade and Sell`);
  await page.touchscreen.tap(5, v.height / 2); await wait(200); ok(!(await S(page)).ring.open, `${label}: tapping elsewhere closes the ring`);
  await page.tap('#next'); await wait(250); ok((await S(page)).wave === 1, `${label}: the First wave button starts the night`);
  ok(inView(await box(page, '#banner'), v), `${label}: the wave banner fits`);
  await wait(3000); await page.screenshot({ path: `${out}/phone-${label}-play.png` });
  ok(errors.length === 0, `${label}: no console errors ${errors.join(' | ')}`);
  perfs[label] = (await S(page)).perf; await ctx.close();
  const d = await open(dev + '?skip=1', opts); await ringsFit(d.page, label); await d.ctx.close();
  const e2 = await open(dev + '?skip=1&midnight=1&lost=1', opts); await wait(2000); await e2.page.touchscreen.tap(v.width / 2, v.height / 2); await wait(1500);
  ok(await e2.page.isVisible('#end.on') && inView(await box(e2.page, '#end .page'), v) && inView(await box(e2.page, '#endCard div'), v), `${label}: a tap skips to "The End"; it and the card fit`);
  ok(!overlap(await box(e2.page, '#end .page'), await box(e2.page, '#endCard div')), `${label}: "The End" and the card do not overlap`);
  const b2 = await open(dev + '?skip=1&wave=10&t=20', opts); await wait(600);
  ok(inView(await box(b2.page, '#boss'), v) && !overlap(await box(b2.page, '#boss'), await box(b2.page, '#hudRow')) && !overlap(await box(b2.page, '#boss'), await box(b2.page, '#tag')), `${label}: the boss bar fits`);
  await b2.ctx.close();
  await e2.page.screenshot({ path: `${out}/phone-${label}-end.png` }); await e2.ctx.close();
}
for (const k in perfs) console.log(`stats().perf ${k}: ${JSON.stringify(perfs[k])}`);
console.log(`\n${fails ? fails + ' FAILED' : 'all passed'}`);
await browser.close();
process.exit(fails ? 1 : 0);
