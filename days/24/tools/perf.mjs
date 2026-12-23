// Speed, the goal is 60 fps on phones and desktop. For each screen size: what a frame costs from fixed spots (drawn 40
// times, then the GPU is waited for), and real frames of play. --throttle 4 slows the CPU for the phone sizes.
// node tools/perf.mjs [--page dev.html] [--throttle 4] [--secs 6] [--query "?bot=good"] [--lit 14 --storm 1 --aur 1 --k .7]
// (--lit, --storm, --aur and --k set the moment of the night the fixed spots are drawn at; the real frames come from the query, e.g. "?bot=good&t=70&lit=14")
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const a = process.argv.slice(2), arg = (k, d) => a.includes(k) ? a[a.indexOf(k) + 1] : d, throttle = +arg('--throttle', 4), secs = +arg('--secs', 6), opt = { lit: +arg('--lit', 0), storm: +arg('--storm', 0), aur: +arg('--aur', 0) }, k0 = +arg('--k', .5);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const b = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [] });
for (const [name, o] of [['desktop', { viewport: { width: 1920, height: 1080 } }], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }], ['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
  const c = await b.newContext(o), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(pathToFileURL(resolve(arg('--page', 'dev.html'))).href + arg('--query', '')); await p.waitForTimeout(800);
  if (name === 'desktop') console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; }));
  const r = await p.evaluate(([k, o]) => bench(40, k, o), [k0, opt]); console.log(name, JSON.stringify(r));
  if (o.isMobile && throttle > 1) await (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await p.reload(); await p.waitForTimeout(800); await p.evaluate(() => { const g = document.querySelector('#go, .go'); g.click(); }); await p.waitForTimeout(2500);
  const f = await p.evaluate(s => new Promise(r => { const d = []; let l = performance.now(), t0 = l; const k = t => { d.push(t - l); l = t; if (t - t0 < s * 1000) requestAnimationFrame(k); else { d.shift(); d.sort((x, y) => x - y); r({ fps: +(1000 * d.length / d.reduce((x, y) => x + y)).toFixed(1), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * .95)].toFixed(1), over20ms: d.filter(x => x > 20).length + '/' + d.length }); } }; requestAnimationFrame(k); }), secs);
  console.log(name, 'playing', o.isMobile ? `(cpu ${throttle}x slower)` : '', JSON.stringify(f), JSON.stringify((await p.evaluate(() => stats())).perf), errs.join('|')); await c.close();
}
await b.close();
