// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. The payoff: Santa's sleigh and
// reindeer hovering over the lit bakery, cookies flying up into the sack, elves cheering beside the cookie mountains,
// aurora overhead. No text, no HUD, no cards. The open door covers the left third and its label the bottom third, so
// the bakery and the sleigh sit in the upper right two thirds. Usage: npm run cover   (--at x,y places the bakery's
// middle at the snow line in the picture, --t ms after Santa arrives, --out file for a test)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const [fx, fy] = (arg('--at') || '270,330').split(',').map(Number), after = +(arg('--t') || 1600), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// a wide page at 1x so the landscape scene draws at 3 screen pixels per art pixel, with room to crop 480x600
const page = await (await browser.newContext({ viewport: { width: 1100, height: 760 } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?at=goal&seed=4&side=land');
await page.waitForFunction(() => window.stats && window.stats().payoff && window.stats().payoff.sleigh === 'hover', null, { timeout: 30000 });
await page.evaluate(() => { for (const id of ['hud', 'cards', 'res', 'perf']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } POPS.length = 0; });
await page.waitForTimeout(after);
await page.evaluate(() => { POPS.length = 0; });
const [tx, ty, px] = await page.evaluate(() => [...toCss(LAY.vx, LAY.gy), R.px]);
const clip = { x: Math.round(tx - fx), y: Math.round(ty - fy), width: 480, height: 600 };
const vp = page.viewportSize();
if (clip.x < 0 || clip.y < 0 || clip.x + 480 > vp.width || clip.y + 600 > vp.height) throw new Error(`the crop ${JSON.stringify(clip)} leaves the ${vp.width}x${vp.height} page (${px} px per art px)`);
const png = (await page.screenshot({ type: 'png', clip })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600 at ${px} px per art px, for the calendar door)`);
await browser.close();
