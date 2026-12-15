// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. The tree lighting: every favour
// done, the village gathered round the island, the star and the lights on, fireworks bursting over the pond, and you
// gliding past in front. No text, no HUD, no cards. The tree sits right of the middle (the open door covers the left).
// Usage: npm run cover   (--tree x,y,halfH: the tree's middle on screen as fractions of the width and height from the
//   top left, and the view's half height in metres; --wait ms: how long the fireworks climb before the picture is
//   taken; --out file)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const tree = (arg('--tree') || '.6,.5,9.2').split(',').map(Number), wait = +(arg('--wait') || 1450), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1');
await page.waitForFunction(() => window.dev && window.stats && window.stats().mode === 'play', null, { timeout: 30000 });
await page.addStyleTag({ content: '#hud,#toast,#ev,#pad,#stickHint,#hint,#end,#devhud,#pause,#card{visibility:hidden!important}' });
await page.evaluate(([fx, fy, hh]) => {
  // the evening's end: every band of lights on, the night at its deepest, everyone round the island
  for (const f of EV.favs) f.st = 'done'; EV.lit = BANDS; EV.tier.fill(1); EV.tierT.fill(-1); EV.cur = null; EV.t = EV.T; EV.night = 1;
  folkGather(); for (const s of F.skaters) { s.p.x = s.slot.x; s.p.z = s.slot.z; s.p.vx = s.p.vz = 0; s.p.heading = faceTo(s.p.x, s.p.z, W.xmas.x, W.xmas.z); }
  lightStar(); EV.star = 1; EV.pt = 2; EV.fwT = 9;
  // you, gliding past the front of the crowd, left to right
  const p = toW(-.6, -7.1), [dx, dz] = stickToWorld(1, .25); dev.place(p.x, p.z, Math.atan2(dx, -dz)); pl.vx = dx * 2.6; pl.vz = dz * 2.6;
  dev.game.drive = () => ({ sx: 0, sy: 0 });
  // fireworks either side of the tree and above it, all bursting at about the same moment
  [[-4.5, 4, 7.6], [3.8, 3.4, 8.2], [.4, 5.2, 7.2], [6.5, 2.6, 7.4], [-1.8, 6, 6.4]].forEach(([o, y, vy]) => {
    launch(); const q = EV.rockets[EV.rockets.length - 1]; q.x = W.xmas.x - SQ2 * 3 + SCR_R[0] * o; q.z = W.xmas.z - SQ2 * 3 + SCR_R[1] * o; q.y = ICE.y + y; q.vy = vy; q.vx = q.vz = 0; });
  // the camera: the tree's middle at (fx, fy) of the picture
  const ppm = innerHeight / 2 / hh, offR = (fx - .5) * innerWidth / ppm, offU = (.5 - fy) * innerHeight / ppm, ty = W.xmas.y + W.xmas.h * .45 - offU / Math.cos(cam.pitch);
  const c = { tx: W.xmas.x - SCR_R[0] * offR, tz: W.xmas.z - SCR_R[1] * offR, ty, halfH: hh, yaw: 0 };
  dev.game.shoot = () => Object.assign(cam, c);
}, tree);
await page.waitForTimeout(wait);
await page.evaluate(() => { dev.game.scale = 0; });   // hold everything still for the picture
await page.waitForTimeout(150);
const png = (await page.screenshot({ type: 'png' })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); mkdirSync('shots', { recursive: true }); writeFileSync('shots/cover-check.png', Buffer.from(png, 'base64'));
console.log(`${out} (480x600, for the calendar door)${errs.length ? '\n' + errs.join('\n') : ''}`);
await browser.close();
