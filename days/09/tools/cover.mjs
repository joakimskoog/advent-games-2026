// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. The rider frozen mid-spin over
// the Kicker Garden, arms out, board across the frame, with the peaks and the sky behind. No text and no payoff.
// The door's label and its shade cover the bottom third and the open door covers the left third, so the rider sits
// middle right, in the upper two thirds. Usage: npm run cover   (--cam side,back,up,lookSide,lookUp[,lookFwd] to place the camera;
// --spin a,b to pick the moment by the spin angle in degrees; --out file for a test)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const [cs, cb, cu, lx, ly, lf = 0] = (arg('--cam') || '2.8,-3.4,-1.1,1.2,-0.2').split(',').map(Number), [s0, s1] = (arg('--spin') || '240,280').split(',').map(Number), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?seed=3&z=495&u=4');
await page.waitForFunction(() => window.stats && window.stats().mode === 'play');
await page.evaluate(() => { for (const id of ['hud', 'call', 'banner', 'trick', 'burst', 'charge', 'touch']) document.getElementById(id).style.visibility = 'hidden'; IN.bot = newBot('good', 3); IN.bot.skill = { ...IN.bot.skill, flipP: 0, bothP: 0 }; });   // spins only: the face reads best mid-spin
// the moment: in the air off the next kicker, half way round a spin; then freeze the ride and place the camera
await page.waitForFunction(([a, b]) => { const s = window.stats(); return s.air && !s.air.flip && s.air.t > 0.35 && Math.abs(s.air.spin) >= a && Math.abs(s.air.spin) <= b; }, [s0, s1], { timeout: 30000, polling: 'raf' });
await page.evaluate(([cs, cb, cu, lx, ly, lf]) => {
  G.fast = 0;
  G.camFix = (P, d) => { const sd = [d[2], 0, -d[0]], at = (b, k) => [P.p[0] + sd[0] * k[0] + d[0] * k[1], P.p[1] + k[2], P.p[2] + sd[2] * k[0] + d[2] * k[1]]; return { eye: at(0, [cs, cb, cu]), look: at(0, [lx, lf, ly]) }; };
}, [cs, cb, cu, lx, ly, lf]);
await page.waitForTimeout(700);
const png = (await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 480, height: 600 } })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', 0.88); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
