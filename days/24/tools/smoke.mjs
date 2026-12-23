// Browser smoke: the release page at desktop, 390x844 and 844x390. Keys and mouse on the laptop, real touch
// events (CDP) on the phones. Each size flies a whole night to a win, steering by hand through the page's own
// controls with a pilot script, and one to a fail. Fit, overlap, console errors and stats().perf. Shots in shots/.
import { chromium } from 'playwright-core'; import { resolve } from 'node:path'; import { mkdirSync, existsSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
mkdirSync('shots', { recursive: true }); const rel = pathToFileURL(resolve('index.html')).href, dev = pathToFileURL(resolve('dev.html')).href;
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: [...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--no-sandbox'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; }, wait = ms => new Promise(r => setTimeout(r, ms));
const phone = (width, height) => ({ viewport: { width, height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }), only = process.argv[2];
const SIZES = [['desktop', { viewport: { width: 1280, height: 720 } }], ['390x844', phone(390, 844)], ['844x390', phone(844, 390)]].filter(s => !only || s[0] === only), perf = {};
for (const [name, opts] of SIZES) {
  const touch = !!opts.hasTouch, ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [], ext = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.message)); page.on('request', r => { if (/^https?:/.test(r.url())) ext.push(r.url()); });
  const S = () => page.evaluate(() => window.stats()), shot = n => page.screenshot({ path: `shots/${name}-${n}.png` }), v = opts.viewport;
  const box = s => page.locator(s).boundingBox(), fits = async s => { const b = await box(s); return b && b.x >= -1 && b.y >= -1 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1; };
  const apart = async (a, b) => { const p = await box(a), q = await box(b); return p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y; };
  const cdp = await ctx.newCDPSession(page), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  await page.goto(rel + '?t=100&bot=good'); await page.waitForFunction(() => window.stats && stats().perf.drawCalls > 0); await wait(600);
  ok(await page.title() === 'Day 24: Merry Christmas' && /14 houses/.test(await page.textContent('#card')), `${name}: title and goal on the start card`); ok(await fits('#card .wrap'), `${name}: the start card fits`); await shot('start');
  if (touch) await page.tap('#go'); else await page.keyboard.press('Space');
  await wait(700); let s = await S(); ok(s.mode === 'play' && s.n.t < 5 && s.audio === 'running', `${name}: it starts, with sound (${s.audio}), and the release page ignores dev links`);
  for (const q of ['#cnt', '#right', ...(touch ? ['#drop'] : [])]) ok(await fits(q), `${name}: ${q} on screen`);
  for (const [a, b] of [['#cnt', '#right'], ...(touch ? [['#hint', '#drop'], ['#hint', '#right']] : [])]) ok(await apart(a, b), `${name}: ${a} and ${b} do not overlap`);
  if (touch) {
    const x = Math.round(v.width * .3), y = Math.round(v.height * .7), db = await box('#drop'), dx = db.x + db.width / 2, dy = db.y + db.height / 2;
    await T('touchStart', [[x, y, 1]]); for (let i = 1; i <= 6; i++) await T('touchMove', [[x + i * 12, y, 1]]); await wait(350); s = await S(); ok(s.x > .8 && s.n.sx > .5 && Math.abs(s.y) < .2, `${name}: dragging right steers right (${s.x})`);
    await T('touchMove', [[x + 40, y, 1]]); await T('touchMove', [[x - 15, y, 1]]); await wait(60); s = await S(); ok(s.x < -.1, `${name}: turning the thumb back answers at once (${s.x})`);
    for (let i = 1; i <= 8; i++) await T('touchMove', [[x + 5, y - i * 12, 1]]); await wait(250); s = await S(); ok(s.y > .8 && s.n.pitch > .15, `${name}: dragging up climbs (${s.y})`);
    const before = s.n.thrown; await T('touchStart', [[x + 5, y - 96, 1], [dx, dy, 2]]); await wait(120); s = await S(); ok(s.n.thrown === before + 1 && s.y > .8, `${name}: DROP drops while the other thumb keeps steering`); await T('touchEnd', [[dx, dy, 2]]); await wait(60); s = await S(); ok(s.y > .8, `${name}: and it still steers after the DROP finger lifts`); await T('touchEnd', []); await wait(80); s = await S(); ok(s.x === 0 && s.y === 0, `${name}: letting go flies straight`);
  } else {
    await page.keyboard.down('ArrowRight'); await wait(350); s = await S(); await page.keyboard.up('ArrowRight'); ok(s.x === 1 && s.n.sx > .5, 'desktop: → steers right'); await page.keyboard.down('KeyW'); await wait(350); s = await S(); await page.keyboard.up('KeyW'); ok(s.y === 1 && s.n.pitch > .15, 'desktop: W climbs');
    const b = s.n.thrown; await page.keyboard.press('Space'); await wait(120); s = await S(); ok(s.n.thrown === b + 1, 'desktop: Space drops');
    await page.mouse.move(640, 360); await page.mouse.move(800, 360, { steps: 5 }); await wait(200); s = await S(); ok(s.x > .3, `desktop: the mouse steers (${s.x})`); await wait(300); await page.mouse.down(); await page.mouse.up(); await wait(120); s = await S(); ok(s.n.thrown === b + 2, 'desktop: a click drops');
  }
  ok(errors.length === 0 && ext.length === 0, `${name}: release: no console errors, no network ${errors.join(' | ')}`);
  // left alone, nothing bad ever happens
  await wait(12000); s = await S(); ok(s.mode === 'play' && !s.n.over, `${name}: left alone, the night just goes on (${s.n.t} s)`);
  // a whole night flown through the page's own controls: the pilot decides, keys or a real thumb do it
  await page.goto(dev); await page.waitForFunction(() => window.stats && stats().perf.drawCalls > 0); if (touch) await page.tap('#go'); else await page.keyboard.press('Space');
  await page.evaluate(() => { window.pilot = newBot('good', 3); let l = performance.now(); window.want = { x: 0, y: 0, drop: 0 }; const f = () => { const n = performance.now(), k = Math.min(6, Math.round((n - l) / 16.7)) || 1; l = n; if (G.mode === 'play') for (let i = 0; i < k; i++) { const o = botThink(G.N, pilot, 1 / 60); want.x = o.x; want.y = o.y; if (o.drop) want.drop = 1; } requestAnimationFrame(f); }; f(); });
  const ax = Math.round(v.width * .3), ay = Math.round(v.height * .72), db = touch && await box('#drop'); let held = {}, shots = 0, t0 = Date.now(), down = false, chk = false, acts = new Set(), maxAur = 0, maxStorm = 0;
  const inv = q => Math.sign(q) * (Math.pow(Math.abs(q), 1 / 1.35) * .92 + .08) * 48;          // the thumb position that gives this stick value
  while (Date.now() - t0 < 150000) {
    const [w, st] = await page.evaluate(() => { const w = { ...want }; want.drop = 0; return [w, stats()]; }); if (st.mode !== 'play') break;
    acts.add(st.n.act); maxAur = Math.max(maxAur, st.aurora); maxStorm = Math.max(maxStorm, st.storm);
    if (!chk && st.n.chain >= 1) { chk = true; await wait(300); ok(await page.evaluate(() => document.getElementById('sp').classList.contains('chain')) && await fits('#right') && await apart('#right', '#cnt') && (!touch || await apart('#right', '#drop')), `${name}: the chain tag shows inside the spirit card and nothing overlaps`); }
    if (touch) { const o = await page.evaluate(() => IN.stick ? [IN.stick.x0, IN.stick.y0] : null), p = o ? [o[0] + (Math.abs(w.x *= Math.min(1, 1.15 / Math.hypot(w.x, w.y || .001))) > .03 ? inv(w.x) : 0), o[1] - (Math.abs(w.y) > .03 ? inv(w.y) : 0), 1] : [ax, ay, 1]; if (!down) { await T('touchStart', [p]); down = true; } else await T('touchMove', [p]); if (w.drop) { await T('touchStart', [p, [db.x + 50, db.y + 50, 2]]); await wait(30); await T('touchEnd', [[db.x + 50, db.y + 50, 2]]); } }
    else { for (const [k, on] of [['ArrowLeft', w.x < -.3], ['ArrowRight', w.x > .3], ['ArrowUp', w.y > .3], ['ArrowDown', w.y < -.3]]) if (!!held[k] !== on) { held[k] = on; await page.keyboard[on ? 'down' : 'up'](k); } if (w.drop) await page.keyboard.press('Space'); }
    if (st.n.t > [3, 11, 24, 42][shots]) { await shot('play' + shots); shots++; } await wait(15);
  }
  if (down) await T('touchEnd', []); s = await S(); perf[name] = s.perf; ok([0, 1, 2, 3].every(a => acts.has(a)) && maxAur > .9 && maxStorm > .9, `${name}: the night played through its acts (${[...acts]}, lights ${maxAur}, storm ${maxStorm})`); ok(s.n.over === 'win', `${name}: a night flown with ${touch ? 'a real thumb' : 'the keyboard'} is won (${s.n.count} houses, ${s.n.t} s, ${s.n.miss} misses, ${s.n.bumps} bumps)`); await wait(4600); await shot('end');
  await page.waitForFunction(() => stats().mode === 'results', null, { timeout: 15000 }).catch(() => {}); await wait(1500); ok((await S()).mode === 'results' && await fits('#res .wrap'), `${name}: the results card follows and fits`); await shot('results'); if (touch) await page.tap('#again'); else await page.keyboard.press('Space'); await wait(500); s = await S(); ok(s.mode === 'play' && s.n.t < 2 && s.n.count === 0 && !s.lanterns, `${name}: fly again starts a new night`); ok(errors.length === 0, `${name}: no console errors in the whole night ${errors.join(' | ')}`);
  // the storm, a closer look: start in the storm with 8 houses lit, and look at the screen and the beacons
  await page.goto(dev + '?bot=good&t=82&lit=8'); await page.waitForFunction(() => window.stats && stats().perf.drawCalls > 0); if (touch) await page.tap('#go'); else await page.keyboard.press('Space'); await wait(9000); s = await S();
  ok(s.mode === 'play' && s.n.act === 2 && s.storm > .95, `${name}: in the storm (act ${s.n.act}, storm ${s.storm})`); await shot('storm'); ok(await page.evaluate(() => { hint('<b>Snowstorm!</b> Lightning means a gust is coming. Steer for the gold stars', 4); say('Chain ×11 · low pass!', 'Off to visit the neighbours!', 'gold life'); const h = document.getElementById('hint'), p = document.getElementById('pop'); const a = p.offsetTop, b = a + p.offsetHeight; return (a >= h.offsetTop + h.offsetHeight || b <= h.offsetTop) && b < innerHeight * .5; }), `${name}: the big word is clear of the hint card, in the upper half`); await wait(250); await shot('words');
  const beacon = await page.evaluate(() => { const H = HOUSES[G.N.target], p = project([H.mx, H.my + 5, H.mz]); return { arrow: document.getElementById('arrow').classList.contains('on'), onScreen: !!p && p[0] > 0 && p[0] < innerWidth && p[1] > 0 && p[1] < innerHeight }; });
  ok(beacon.arrow || beacon.onScreen, `${name}: the next chimney is on screen or has its arrow in the storm`); ok(errors.length === 0, `${name}: no console errors in the storm ${errors.join(' | ')}`); await ctx.close();
}
if (!only) { // iPhone: the media route is taken inside the first tap
  const ctx = await browser.newContext({ ...phone(390, 844), userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }); await ctx.addInitScript(() => Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } }));
  const page = await ctx.newPage(); await page.goto(rel); await page.waitForFunction(() => window.stats); await page.tap('#go'); await wait(500); const s = await page.evaluate(() => stats()); ok(s.session === 'playback' && s.route === 'playing' && s.audio === 'running', `iPhone (emulated): sound unlocks on the first tap (${s.session}, ${s.route}, ${s.audio})`); await ctx.close();
}
await browser.close(); console.log('perf', JSON.stringify(perf)); console.log(fails ? `${fails} FAILED` : 'all smoke checks passed'); process.exit(fails ? 1 : 0);
