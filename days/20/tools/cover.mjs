// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600 (the calendar's 4:5 tile). Sack 4
// part packed, the kitten napping in it, a present held over the sack with its landing spot showing, the rest waiting on
// the bench, in the portrait layout at 480x600 with the HTML (HUD, buttons, tip) hidden and no room kept for it (?bare),
// the sack and bench right of the door's left third.
// Usage: npm run cover   (--level N, --out file)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const level = +(arg('--level') || 4), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + `?fresh&at=sheet&level=${level}&side=port&bare`);
await page.waitForFunction(() => window.stats && window.stats().mode === 'play' && window.stats().held >= 0, null, { timeout: 30000 });
await page.evaluate(() => { for (const id of ['hud', 'bar', 'tip', 'perf']) document.getElementById(id).style.visibility = 'hidden'; });
await page.waitForTimeout(1200);
const png = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 480, height: 600 } });
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png.toString('base64'));
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
