// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. The tree the moment its star
// lights, strands glowing, the window snowing behind it and the elf cheering at its side. No text, no HUD, no cards.
// The open door covers the left third and its label the bottom third, so the tree stands in the right two thirds with
// its star near the top. Usage: npm run cover   (--at x,y to place the tree's foot in the picture, --t ms after the
// star lights, --out file for a test)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const [fx, fy] = (arg('--at') || '290,412').split(',').map(Number), after = +(arg('--t') || 700), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// 1100x800 CSS at 1x: the landscape room at exactly 3 screen pixels per art pixel, with room to crop 480x600 around the tree
const page = await (await browser.newContext({ viewport: { width: 1100, height: 800 } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?at=win&seed=3&side=land');
await page.waitForFunction(() => window.stats && window.stats().payoff && window.stats().payoff.star, null, { timeout: 20000 });
await page.evaluate(() => { for (const id of ['hud', 'restart', 'res', 'perf']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
await page.waitForTimeout(after);
const [tx, ty] = await page.evaluate(() => toCss(LAY.tree[0], LAY.tree[1]));
const clip = { x: Math.round(tx - fx), y: Math.round(ty - fy), width: 480, height: 600 };
const vp = page.viewportSize();
if (clip.x < 0 || clip.y < 0 || clip.x + 480 > vp.width || clip.y + 600 > vp.height) throw new Error(`the crop ${JSON.stringify(clip)} leaves the ${vp.width}x${vp.height} page`);
const png = (await page.screenshot({ type: 'png', clip })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
