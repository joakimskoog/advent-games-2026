// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600 (the calendar's 4:5 tile). The ending:
// Santa under the moon while the lanterns rise. The open door covers the left third and the title the bottom, so Santa, the
// moon, the tree and the lit house stand to the right and above. Staged by trCover() in src/13_trailer_dev.js.
// Usage: npm run cover   (--out file)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null, out = arg('--out') || 'cover.webp';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage(); page.on('pageerror', e => { console.error(e.stack); process.exitCode = 1; });
await page.goto(pathToFileURL(resolve('dev.html')).href); await page.waitForFunction(() => window.stats);
await page.addStyleTag({ content: '#hud,#pop,#hint,#mute,#arrow,#touch,.cardx{display:none!important}' });
await page.evaluate(() => { pace.tick = () => {}; trCover(); }); await page.waitForTimeout(2500);
const png = await page.screenshot({ type: 'png' });
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', .9); return d.slice(d.indexOf(',') + 1);
}, png.toString('base64'));
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
