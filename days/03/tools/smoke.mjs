// Browser smoke: start card, mouse/keyboard/wheel and touch/pinch/double-tap controls, pokes, finding
// Santa, Santa visible at every hiding spot, card fit on phones, screenshots and stats().perf.
// Usage: node tools/smoke.mjs [--out shots]   (PW_EXE=path/to/chrome when Playwright has no browser)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : 'shots'); mkdirSync(out, { recursive: true });
const rel = pathToFileURL(resolve('index.html')).href, dev = pathToFileURL(resolve('dev.html')).href;
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
// the machine's GPU where there is one (Windows: D3D11), else SwiftShader; gestures need real frame rates to be timed like a hand
const gpu = process.platform === 'win32' && !process.env.SMOKE_SOFTWARE ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open(url, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errors = [], external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) external.push(r.url()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf.instances > 0);
  return { ctx, page, errors, external };
}
const S = page => page.evaluate(() => window.stats());
const fits = async (page, sel = '#card .page') => { const b = await page.locator(sel).boundingBox(), v = page.viewportSize(); return b && b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + .5 && b.y + b.height <= v.height + .5; };
// ---- desktop, release build: card, start, drag + coast, wheel, keys
{
  const { ctx, page, errors, external } = await open(rel, { viewport: { width: 1280, height: 720 } });
  ok(await page.title() === 'Day 3: Hide and Sleigh', 'page title');
  ok((await page.textContent('#card .day')) === 'Day 3' && (await page.textContent('#card h1')) === 'Hide and Sleigh', 'start card shows Day 3 and the title');
  ok(/Drag/.test(await page.textContent('#ctl')) && /wheel/.test(await page.textContent('#ctl')) && (await page.textContent('#go')) === 'Click to start', 'desktop controls on the card');
  ok(await fits(page), 'card fits 1280x720');
  await page.screenshot({ path: `${out}/desktop-start.png` });
  await page.click('#go'); await wait(400);
  let st = await S(page); ok(st.mode === 'play', 'click starts');
  const c0 = st.cam;
  await page.mouse.move(700, 400); await page.mouse.down();
  for (let i = 1; i <= 8; i++) { await page.mouse.move(700 - i * 30, 400 - i * 8); await wait(16); }
  await page.mouse.up(); const c1 = (await S(page)).cam; await wait(250); const c2 = (await S(page)).cam;
  ok(c1.x > c0.x + 60 / c0.z, `drag pans the picture (${c0.x} -> ${c1.x})`);
  ok(c2.x > c1.x + 2, `the picture coasts after release (${c1.x} -> ${c2.x})`);
  await wait(800);
  const z0 = (await S(page)).cam.z; await page.mouse.move(640, 360); await page.mouse.wheel(0, -400); await wait(700);
  const z1 = (await S(page)).cam.z; ok(z1 > z0 * 1.2, `wheel zooms in (${z0} -> ${z1})`);
  const k0 = (await S(page)).cam; await page.keyboard.down('KeyD'); await wait(450); await page.keyboard.up('KeyD'); await wait(200);
  const k1 = (await S(page)).cam; ok(k1.x > k0.x + 20, `D pans right (${k0.x} -> ${k1.x})`);
  await page.keyboard.down('KeyQ'); await wait(400); await page.keyboard.up('KeyQ');
  ok((await S(page)).cam.z < k1.z * .85, 'Q zooms out');
  await page.keyboard.down('ArrowUp'); await wait(300); await page.keyboard.up('ArrowUp'); await wait(150);
  ok((await S(page)).cam.y < k1.y, 'arrow up pans up');
  await page.mouse.click(640, 360); await wait(200);
  st = await S(page); ok(st.taps >= 1 && st.pokes + st.found >= 1, `a click pokes something (${st.lastPoke})`);
  await page.screenshot({ path: `${out}/desktop-play.png` });
  await wait(1500); st = await S(page);
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); ok(external.length === 0, 'no network requests from file://');
  console.log('perf desktop', JSON.stringify(st.perf)); await ctx.close();
}
// ---- desktop, dev build: pokes, finding Santa, every spot visible, key-moment screenshots
{
  const { ctx, page, errors } = await open(dev + '?skip=1&spot=goat', { viewport: { width: 1280, height: 720 } });
  const look = async (x, y, z) => { await page.evaluate(([x, y, z]) => { const C = window.dev.Cam; C.x = x; C.y = y; C.z = z; C.vx = C.vy = 0; C.tz = 0; }, [x, y, z]); await wait(120); };
  const clickWorld = async (x, y) => { const [sx, sy] = await page.evaluate(([x, y]) => window.worldToScreen(x, y), [x, y]); await page.mouse.click(sx, sy); };
  const objCenter = id => page.evaluate(id => { const o = window.dev.Scene.byId[id]; return [o.x, o.y]; }, id);
  // a look-alike shakes his head and says why he is not Santa
  await look(604, 575, 3.2); await clickWorld(604, 572); await wait(250);
  let st = await S(page); ok(st.lastPoke === 'baker', `tapping the baker pokes him (${st.lastPoke})`);
  ok(/flour|baker/i.test(await page.textContent('#bubbles')), 'the baker says why he is not Santa');
  await page.screenshot({ path: `${out}/poke-lookalike.png` });
  // roof snow slides, door opens
  await look(170, 400, 2.6); await clickWorld(150, 378); await wait(500);
  ok((await S(page)).lastPoke === 'cA', 'tapping a roof pokes the cottage');
  await page.screenshot({ path: `${out}/poke-roof.png` });
  // a moving figure can be poked where it is now
  const [px, py] = await objCenter('pig'); await look(px, py, 3); const [px2, py2] = await objCenter('pig'); await clickWorld(px2, py2 - 4); await wait(200);
  ok(['pig', 'farmer'].includes((await S(page)).lastPoke), `the running pig can be poked (${(await S(page)).lastPoke})`);
  // wrong taps cost nothing: an empty patch of snow just crunches
  await look(300, 700, 2.2); await clickWorld(250, 700); await wait(150);
  ok((await S(page)).lastPoke === 'snow' && (await S(page)).found === 0, 'a tap on bare snow just crunches');
  // find Santa behind the Yule goat; the page turns to the lake
  let r = (await S(page)).santa.hit; await look((r[0] + r[2]) / 2, (r[1] + r[3]) / 2 + 8, 3);
  await page.screenshot({ path: `${out}/spot-goat-hidden.png` });
  await clickWorld((r[0] + r[2]) / 2, (r[1] + r[3]) / 2); await wait(450);
  st = await S(page); ok(st.found === 1 && st.santa.state === 'reveal', 'tapping Santa finds him');
  ok(/Ho ho ho/.test(await page.textContent('#bubbles')), 'Santa says Ho ho ho');
  ok((await page.locator('#bells .bell.on').count()) === 1, 'a bell fills on the tracker');
  await page.screenshot({ path: `${out}/found-reveal.png` });
  await wait(1700); ok((await S(page)).santa.state === 'gone', 'he vanishes in a puff');
  await page.screenshot({ path: `${out}/found-puff.png` });
  await wait(1300); st = await S(page); ok(st.mode === 'turn', 'then the page turns');
  await wait(400); await page.screenshot({ path: `${out}/turn-mid.png` });
  await wait(900); st = await S(page);
  ok(st.page === 'lake' && /Frozen Lake/.test(await page.textContent('#tName')) && /Page 2/.test(await page.textContent('#tPage')), `the next page is the lake (${st.page})`);
  await page.screenshot({ path: `${out}/turn-card.png` });
  await page.click('#tGo'); await wait(1200); st = await S(page);
  ok(st.mode === 'play' && st.santa.state === 'hide' && /Frozen Lake/.test(await page.textContent('#hud')), `"Read on" opens the lake (${st.santa.spot})`);
  await page.screenshot({ path: `${out}/lake-start.png` });
  // every hiding spot on every page shows some of him: pixels under his hit area change when he is removed
  const levels = await page.evaluate(() => window.dev.LEVELS.map(L => L.spots.map(s => s.id)));
  for (let li = 0; li < levels.length; li++) {
    for (const id of levels[li]) {
      await page.evaluate(([li, id]) => window.dev.enterLevel(li, id), [li, id]);
      r = (await S(page)).santa.hit; await look((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 3);
      r = (await S(page)).santa.hit; await look((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 3);
      const diff = await page.evaluate(r => { const a = window.dev.snap(r, false), b = window.dev.snap(r, true); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return [n, a.length / 4]; }, r);
      ok(diff[0] >= 40, `page ${li + 1} spot ${id}: ${diff[0]} of ${diff[1]} px in his hit area show Santa`);
      await look((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 2.2); await wait(100);
      await page.screenshot({ path: `${out}/spot-${li}-${id}.png`, clip: { x: 440, y: 200, width: 400, height: 320 } });
    }
  }
  // finding him on the last page plays the ending: night falls, the sleigh comes for him, the end card; "Read again" goes back to page 1
  await page.evaluate(() => { const d = window.dev; d.enterLevel(d.LEVELS.length - 1, d.LEVELS[d.LEVELS.length - 1].spots[1].id); d.game.found = d.LEVELS.length - 1; });
  r = (await S(page)).santa.hit; await look((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 3); await clickWorld((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
  await wait(2800); st = await S(page);
  ok(st.mode === 'payoff' && st.payoff.on && st.payoff.p > .3 && st.santa.state === 'stay', 'on the last page he stays and whistles for the sleigh');
  for (const p of [4, 6.5, 10.2]) { await page.evaluate(p => window.dev.payoffAt(p), p); await wait(300); await page.screenshot({ path: `${out}/payoff-${p}.png` }); }
  st = await S(page); ok(st.payoff.night === 1 && st.payoff.frame === 1 && st.payoff.tint > .5, 'night has fallen and the page is framed');
  await page.evaluate(() => window.dev.payoffAt(13.6)); await wait(1800); st = await S(page);
  ok(st.mode === 'turn' && /God Jul/.test(await page.textContent('#tName')) && (await page.locator('#tBells .bell.on').count()) === st.found && /Read again/.test(await page.textContent('#tGo')), `after the sleigh is gone: "God Jul!" with ${st.found} bells and "Read again"`);
  await page.screenshot({ path: `${out}/turn-end.png` });
  await page.keyboard.press('Enter'); await wait(1200); st = await S(page);
  ok(st.mode === 'play' && st.page === 'village' && st.found === 0 && !st.payoff.on && st.payoff.tint === 0, '"Read again" starts over on page 1, back in daylight');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  await ctx.close();
}
// ---- the robin hint (dev: after 3 s instead of 45 s), and its marker at the screen edge
{
  const { ctx, page, errors } = await open(dev + '?skip=1&level=1&hint=1&spot=reeds', { viewport: { width: 1280, height: 720 } });
  await page.evaluate(() => { const C = window.dev.Cam; C.x = 300; C.y = 600; C.z = 3; });
  await wait(3600); let st = await S(page); ok(st.hint === 'fly', `the robin takes off after a while (${st.hint})`);
  ok(/robin/i.test(await page.textContent('#toast')), 'a line says to follow the robin');
  await wait(5000); st = await S(page); ok(st.hint === 'perch', `and perches by Santa (${st.hint})`);
  ok(await page.evaluate(() => +getComputedStyle(document.getElementById('robinMark')).opacity > .5), 'a marker at the edge points to the robin when it is off screen');
  await page.screenshot({ path: `${out}/robin-mark.png` });
  const r = st.santa.hit; await page.evaluate(r => { const C = window.dev.Cam; C.x = (r[0] + r[2]) / 2; C.y = (r[1] + r[3]) / 2; C.z = 3; }, r); await wait(400);
  ok(await page.evaluate(() => +getComputedStyle(document.getElementById('robinMark')).opacity < .5), 'the marker hides when the robin is in view');
  await page.screenshot({ path: `${out}/robin-perch.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  await ctx.close();
}
// ---- phone, release build: touch start, drag, pinch, tap, double-tap; card fit portrait and landscape
{
  const { ctx, page, errors } = await open(rel, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  ok(/pinch/.test(await page.textContent('#ctl')) && (await page.textContent('#go')) === 'Tap to start', 'touch controls and "Tap to start" on the card');
  const box = await page.locator('#go').boundingBox(); ok(box.height >= 44 && box.width >= 150, `start button is big (${box.width.toFixed(0)}x${box.height.toFixed(0)})`);
  ok(await fits(page), 'card fits 390x844');
  await page.screenshot({ path: `${out}/phone-start.png` });
  await page.tap('#go'); await wait(500);
  ok((await S(page)).mode === 'play', 'tap starts');
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i + 1, radiusX: 4, radiusY: 4, force: 1 })) });
  let c0 = (await S(page)).cam;
  await touch('touchStart', [[200, 500]]); for (let i = 1; i <= 7; i++) { await touch('touchMove', [[200 - i * 15, 500 - i * 10]]); await wait(16); }
  touch('touchMove', [[200 - 8 * 15, 500 - 8 * 10]]); await touch('touchEnd', []);
  await wait(60); let c1 = (await S(page)).cam; ok(c1.x > c0.x + 40 / c0.z && c1.y > c0.y + 25 / c0.z, `one-finger drag pans (${c0.x},${c0.y} -> ${c1.x},${c1.y})`);
  await wait(300); ok((await S(page)).cam.x > c1.x + 2, 'and coasts on release');
  await wait(600); const t0 = (await S(page)).taps;
  await touch('touchStart', [[195, 600]]); await touch('touchEnd', []); await wait(150);
  ok((await S(page)).taps === t0 + 1, 'a tap pokes');
  await wait(500); const zd = (await S(page)).cam.z;
  await touch('touchStart', [[195, 400]]); await touch('touchEnd', []); await wait(80); await touch('touchStart', [[196, 401]]); await touch('touchEnd', []); await wait(700);
  ok((await S(page)).cam.z > zd * 1.5, `double-tap zooms in (${zd} -> ${(await S(page)).cam.z})`);
  await wait(900); c0 = (await S(page)).cam; const t1 = (await S(page)).taps;
  await touch('touchStart', [[170, 420], [220, 440]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[170 - i * 12, 420 - i * 10], [220 + i * 12, 440 + i * 10]]); await wait(16); } await touch('touchEnd', []);
  await wait(200); c1 = (await S(page)).cam; ok(c1.z > c0.z * 1.4, `pinch zooms (${c0.z} -> ${c1.z})`);
  ok((await S(page)).taps === t1, 'a pinch is not a tap');
  await page.screenshot({ path: `${out}/phone-play.png` });
  // landscape phone
  await page.setViewportSize({ width: 844, height: 390 }); await wait(600);
  await page.screenshot({ path: `${out}/phone-landscape.png` });
  await page.goto(rel); await page.waitForFunction(() => window.stats && window.stats().perf.instances > 0);
  ok(await fits(page), 'card fits 844x390');
  await page.screenshot({ path: `${out}/phone-landscape-start.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  await page.tap('#go'); await wait(1500);
  console.log('perf phone', JSON.stringify((await S(page)).perf)); await ctx.close();
}
// ---- tapping "Read on" before the card has settled still opens the next page cleanly
{
  const { ctx, page, errors } = await open(dev + '?skip=1', { viewport: { width: 1280, height: 720 } });
  await page.evaluate(() => window.dev.pageTurn()); await wait(350); await page.keyboard.press('Enter'); await wait(150);
  let st = await S(page); ok(st.mode === 'play' && st.page === 'lake' && /lake/.test(await page.textContent('#toast')), `an early "Read on" opens the lake at once (${st.page})`);
  await wait(1200); st = await S(page); ok(st.page === 'lake' && st.santa.state === 'hide', 'and nothing swaps the page afterwards');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  await ctx.close();
}
// ---- the page-turn card on phones: fits, has a big button, and a tap reads on
for (const [w, h] of [[390, 844], [844, 390]]) {
  const { ctx, page, errors } = await open(dev + '?skip=1', { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluate(() => window.dev.pageTurn()); await wait(1300);
  ok(await fits(page, '#turn .page'), `turn card fits ${w}x${h}`);
  const b = await page.locator('#tGo').boundingBox(); ok(b.height >= 44 && b.width >= 120, `its button is big (${b.width.toFixed(0)}x${b.height.toFixed(0)})`);
  await page.tap('#tGo'); await wait(1200); const st = await S(page);
  ok(st.mode === 'play' && st.page === 'lake', 'a tap on "Read on" opens the next page');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  await ctx.close();
}
await browser.close();
if (fails) { console.log(`${fails} failing`); process.exit(1); } else console.log('smoke passes');
