// Drive dev.html with scripted keys and take screenshots along the way.
// node tools/peek.mjs "<query>" <w> <h> "<steps>"   steps, separated by |:
//   KEYS:ms   hold keys (joined with +, e.g. KeyW+KeyD:800)   down:KEYS / up:KEYS   wait:ms   shot:name   eval:js   tap:x;y
// e.g. node tools/peek.mjs "?skip=1" 1280 720 "KeyW:2500|shot:a|KeyW+KeyD:900|shot:b"
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [q = '?skip=1', w = 1280, h = 720, steps = 'wait:1000|shot:peek'] = process.argv.slice(2);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--autoplay-policy=no-user-gesture-required'] });
const mob = +w < +h || process.env.MOBILE;
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, isMobile: !!mob, hasTouch: !!mob, deviceScaleFactor: mob ? 3 : 1 })).newPage();
const errs = []; page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', e => errs.push(e.message));
await page.goto(pathToFileURL(resolve('dev.html')).href + q);
await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
mkdirSync('shots/peek', { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const st of steps.split('|')) {
  const i = st.indexOf(':'), k = st.slice(0, i), v = st.slice(i + 1);
  if (k === 'wait') await wait(+v);
  else if (k === 'shot') { await page.screenshot({ path: `shots/peek/${v}.png` }); const s = await page.evaluate(() => stats()); console.log(v, JSON.stringify({ mode: s.mode, van: s.van, run: s.run, goal: s.goal, zone: s.zone, fps: s.perf.fps, tris: s.perf.tris, calls: s.perf.drawCalls })); }
  else if (k === 'eval') console.log(await page.evaluate(v));
  else if (k === 'down') { for (const key of v.split('+')) await page.keyboard.down(key); }
  else if (k === 'up') { for (const key of v.split('+')) await page.keyboard.up(key); }
  else if (k === 'tap') { const [x, y] = v.split(';').map(Number); await page.touchscreen.tap(x, y); }
  else { const keys = k.split('+'); for (const key of keys) await page.keyboard.down(key); await wait(+v); for (const key of keys) await page.keyboard.up(key); }
}
if (errs.length) console.log('ERRORS', errs);
await browser.close();
