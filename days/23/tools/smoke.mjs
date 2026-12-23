// Browser smoke: desktop, 390x844 and 844x390. Real keys, mouse and touches for the controls; then a test player (the
// "attentive" one from the node tests) plays whole nights in the page to a win, and a rusher gets caught.
// PW_EXE=path/to/chrome when Chrome is elsewhere. Screenshots go to shots/.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
mkdirSync('shots', { recursive: true }); const url = f => { const [p, q] = f.split('?'); return pathToFileURL(resolve(p)).href + (q ? '?' + q : ''); }, exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: [...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; }, wait = ms => new Promise(r => setTimeout(r, ms));
const pilot = readFileSync(new URL('pilot.mjs', import.meta.url), 'utf8').replace('export function', 'window.makePilot = function');
const fits = async page => { const b = await page.locator('#patch').boundingBox(), v = page.viewportSize(), s = await page.evaluate(() => { const p = document.getElementById('patch'); return p.scrollHeight - p.clientHeight; }); return b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1 && s <= 2; };
// One size only: node tools/smoke.mjs phone (so the sizes can run side by side)
const only = process.argv[2];
for (const [name, opt] of [['desktop', { viewport: { width: 1280, height: 720 } }], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }], ['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]].filter(([n]) => !only || n === only)) {
  const touch = !!opt.hasTouch, ctx = await browser.newContext(opt), errs = [], open = async f => { const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (/^https?:/.test(r.url())) errs.push('network: ' + r.url()); }); await p.goto(url(f)); await p.waitForFunction(() => window.stats && stats().perf.drawCalls > 0); return p; };
  await ctx.addInitScript(() => { const f = HTMLCanvasElement.prototype.requestPointerLock; HTMLCanvasElement.prototype.requestPointerLock = function () { return f.call(this); }; });   // no raw input: it would feel the real mouse on this desk
  const st = p => p.evaluate(() => stats()), shot = (p, n) => p.screenshot({ path: `shots/${name}-${n}.png` });
  // ---- the release build, by hand
  let page = await open('index.html'); await wait(900); ok(await fits(page), `${name}: the start card fits`); await shot(page, '1-start'); if (touch) await page.tap('.go'); else await page.click('.go'); await wait(1900); let s = await st(page); ok(s.mode === 'play' && s.audio === 'running', `${name}: starts, sound ${s.audio}`); const p0 = s;
  if (touch) {
    const cdp = await ctx.newCDPSession(page), W = opt.viewport.width, H = opt.viewport.height, T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
    await T('touchStart', [[W * .2, H * .7, 1]]); await T('touchMove', [[W * .2, H * .7 - 58, 1]]); await wait(700); await shot(page, '2-stick'); await T('touchEnd', []); s = await st(page); ok(Math.hypot(s.pos.x - p0.pos.x, s.pos.z - p0.pos.z) > .5, `${name}: the stick walks`);
    await T('touchStart', [[W * .7, H * .5, 2]]); for (let i = 1; i <= 8; i++) { await T('touchMove', [[W * .7 + i * 9, H * .5, 2]]); await wait(16); } await T('touchEnd', []); await wait(80); ok(Math.abs((await st(page)).yaw - s.yaw) > .3, `${name}: swiping turns the view`); await page.tap('#tip'); await wait(80); ok((await st(page)).tip, `${name}: the Tiptoe button switches`);
  } else {
    await page.keyboard.down('KeyW'); await wait(700); await page.keyboard.up('KeyW'); s = await st(page); ok(Math.hypot(s.pos.x - p0.pos.x, s.pos.z - p0.pos.z) > .5, `${name}: W walks`); await page.keyboard.down('ArrowRight'); await wait(300); await page.keyboard.up('ArrowRight'); ok((await st(page)).yaw - s.yaw > .2, `${name}: the arrow keys turn`); s = await st(page);
    await page.evaluate(() => dispatchEvent(new MouseEvent('mousemove', { movementX: 30, movementY: 0 }))); await page.evaluate(() => dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: 0 }))); await wait(80); ok((await st(page)).yaw - s.yaw > .1, `${name}: the mouse turns the view`); await page.keyboard.down('ShiftLeft'); await wait(80); ok((await st(page)).tip, `${name}: Shift tiptoes`); await page.keyboard.up('ShiftLeft'); await page.keyboard.press('KeyP'); await wait(450); ok((await st(page)).mode === 'pause', `${name}: P pauses`); await shot(page, '2-pause'); await page.click('.go'); await wait(200); ok((await st(page)).mode === 'play', `${name}: and goes on`);
  }
  await page.close();
  if (!touch) {   // the browser refuses the pointer lock: the mouse still looks, and never hits a wall at the edge of the window
    page = await open('dev.html'); await page.evaluate(() => { HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(new Error('refused')); }); await page.click('.go'); await wait(1600); await page.mouse.move(640, 300); await page.mouse.move(700, 300); await wait(60); const y0 = (await st(page)).yaw; await page.mouse.move(900, 300, { steps: 8 }); await wait(80); const y1 = (await st(page)).yaw; ok(y1 - y0 > .3, `${name}: without the lock, moving the mouse turns the view`);
    for (const [x, d, w] of [[1275, 1, 'right'], [4, -1, 'left']]) { await page.mouse.move(x, 300, { steps: 4 }); await wait(150); const a = (await st(page)).yaw; await wait(500); const b = (await st(page)).yaw; ok(Math.atan2(Math.sin(b - a), Math.cos(b - a)) * d > .5, `${name}: at the ${w} edge the view keeps turning`); } await page.mouse.move(640, 300); await wait(400); const a = (await st(page)).yaw; await wait(300); ok(Math.abs((await st(page)).yaw - a) < .02, `${name}: and stops away from it`); await page.close();
  }
  // ---- hold to deliver, with the real button or key
  page = await open('dev.html?skip=1&at=3.5,7.3,132,-12'); await wait(300); if (touch) { const b = await page.locator('#act').boundingBox(), cdp = await ctx.newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] }); await wait(1000); await shot(page, '3-deliver'); await wait(1400); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else { await page.keyboard.down('KeyE'); await wait(1000); await shot(page, '3-deliver'); await wait(1400); await page.keyboard.up('KeyE'); }
  s = await st(page); ok(s.done.includes('tree'), `${name}: holding delivers the big present`);
  // ---- whole nights
  await page.close(); const auto = async (kind, tries) => {
    const p = await open('dev.html'); await p.addScriptTag({ content: pilot }); for (let i = 1; i <= tries; i++) {
      if (touch) await p.tap('.go'); else await p.click('.go'); await p.evaluate(([k, n]) => { const f = makePilot(dev.R)(k, n); dev.IN.read = () => ({ turn: 0, ...f(dev.S) }); dev.IN.takeLook = () => [0, 0]; }, [kind, i]);
      let k = 0; for (;;) { await wait(1000); s = await st(p); if (s.mode !== 'play') break; if (++k === 14 || k === 45 || k === 80) await shot(p, `${kind}-${k}`); } if (kind === 'rusher') { await wait(900); await shot(p, '4-caught'); } if (s.mode === 'win') { await wait(3300); await shot(p, '5-sleigh'); } await p.waitForSelector('#card.on', { timeout: 9000 }); await wait(500); ok(await fits(p), `${name}: the ${s.mode} card fits`); await shot(p, s.mode === 'win' ? '6-win' : `card-${s.out.who}`); console.log(`     ${name} ${kind} night ${i}: ${s.mode} at ${s.t.toFixed(0)} s ${s.out.who || ''} ${s.out.why || ''}, ${s.count}/5, ${s.perf.fps.toFixed(0)} fps, ${Math.round(s.perf.tris / 1000)}k tris, ${s.perf.canvas.join('x')}`); if (s.mode === 'win' || kind === 'rusher') { await p.close(); return s; } }
    await p.close(); return s; };
  s = await auto('rusher', 1); ok(s.mode === 'caught', `${name}: a rusher is caught (${s.out.who})`); s = await auto('attentive', 8); ok(s.mode === 'win' && s.count === 5, `${name}: a careful night ends in the sleigh`);
  ok(errs.length === 0, `${name}: no errors, no network ${errs.slice(0, 3).join(' | ')}`); await ctx.close();
}
await browser.close(); console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
