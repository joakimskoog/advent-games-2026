// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. The payoff: the workshop's windows
// blazing, the giant tree lit to the star, the aurora overhead, the van parked in the yard and Santa at the door with the
// bundle. No text, no HUD, no cards. The open door covers the left third and its label the bottom third, so the tree and
// the workshop sit in the upper right two thirds.   Usage: npm run cover   (--cam x,y,z,tx,ty,tz relative to the yard
// centre and height, --out file for a test)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const camRel = (arg('--cam') || '-30,2.6,12,-17,10,-18').split(',').map(Number), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// a portrait page exactly the door's size: the canvas is 270 art px across, so each art px is about 1.8 screen px
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?at=payoff');
await page.waitForFunction(() => window.stats && window.stats().payoff && window.stats().payoff.ended, null, { timeout: 30000 });
await page.evaluate(c => {
  for (const id of ['hud', 'end', 'pad', 'toast', 'devhud']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  const W = dev.W, ws = W.workshop, z = W.workshop.zone;
  dev.cam.fixed = { x: z[0] + c[0], y: ws.y + c[1], z: z[1] + c[2], tx: z[0] + c[3], ty: ws.y + c[4], tz: z[1] + c[5] };
  dev.scene.fogD = .0055; dev.B.glow.fogK = .3;
}, camRel);
await page.waitForTimeout(1500);
const png = (await page.screenshot({ type: 'png' })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); writeFileSync(out.replace(/\.webp$/, '') + '-check.png', Buffer.from(png, 'base64'));
console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
