// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. The whole snow globe at the end of
// the evening: the cabin lit inside the glass, the lanterns along the path, the stars behind. No text, no HUD, no cards.
// The globe sits in the middle of the picture.
// Usage: npm run cover   (--globe x,y,halfH: the globe's centre on screen as fractions of the width and height from the
//   top left, and the view's half height in metres; --frame dx,dy,halfH: the old close-up of the cabin instead, its
//   offset from the view's centre in map metres and the view's half height; --out file)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const frame = arg('--frame') ? arg('--frame').split(',').map(Number) : null, out = arg('--out') || 'cover.webp';
const globe = (arg('--globe') || '.5,.5,44').split(',').map(Number);
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(pathToFileURL(resolve('dev.html')).href + '?at=end');
await page.waitForFunction(() => window.dev && window.stats && window.stats().mode !== 'card', null, { timeout: 30000 });
await page.evaluate(([frame, globe]) => {
  for (const id of ['hud', 'end', 'pad', 'devhud', 'card', 'pause']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }
  if (frame) { const [dx, dy, hh] = frame, m = toM(CABIN.x, CABIN.z), t = toW(m.mx + dx, m.my + dy); dev.game.cover = { tx: t.x, tz: t.z, ty: .6, halfH: hh, yaw: 0 }; return; }
  // put the globe's middle (the overview's aim: the centre, 4.2 m up) at that spot on screen: shift the aim along the
  // screen's right in the ground, and up and down in height (a metre of height is cos(pitch) metres on screen)
  const [fx, fy, hh] = globe, ppm = innerHeight / 2 / hh, offR = (fx - .5) * innerWidth / ppm, offU = (.5 - fy) * innerHeight / ppm;
  dev.game.cover = { tx: -SCR_R[0] * offR, tz: -SCR_R[1] * offR, ty: 4.2 - offU / Math.cos(dev.cam.pitch), halfH: hh, yaw: 0 };
}, [frame, globe]);
await page.waitForTimeout(2500);
await page.evaluate(() => { for (const id of ['hud', 'end', 'pad', 'devhud', 'card', 'pause']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
const png = (await page.screenshot({ type: 'png' })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); mkdirSync('shots', { recursive: true }); writeFileSync('shots/cover-check.png', Buffer.from(png, 'base64'));
console.log(`${out} (480x600, for the calendar door)${errs.length ? '\n' + errs.join('\n') : ''}`);
await browser.close();
