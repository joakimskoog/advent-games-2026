// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. The van is the star: one of the
// trailer's shots (src/15_trailer_dev.js) plays for a moment, the game freezes mid-action and a camera frames the van
// close up: by default flying off the last ramp, low from the side against the stars. No text, no HUD, no cards. The open door covers the left third and its label the bottom third, so the van
// sits in the upper right two thirds.
// Usage: npm run cover   (--shot drift|smash|launch|village, --t seconds into the shot before the freeze,
//   --rig az,dist,h,sx,sy,fov: the camera orbits the van (see below), --out file)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const shot = arg('--shot') || 'launch', secs = +(arg('--t') || 1.1);
const rig = (arg('--rig') || '-65,10.5,-1,.22,.25,56').split(',').map(Number), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1');
await page.waitForFunction(() => window.dev && window.stats && window.stats().mode === 'play', null, { timeout: 30000 });
await page.evaluate(shot => {
  for (const id of ['hud', 'end', 'pad', 'act', 'toast', 'devhud', 'card']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  dev.devGot(dev.W.pickups.length); dev.game.noGoal = true;
  TR_SHOTS[shot]();
}, shot);
await page.waitForTimeout(secs * 1000);
await page.evaluate(c => {
  // orbit the van: `az` degrees round from straight ahead (+ towards its right), `dist` away, `h` up; then aim so the van
  // lands at (sx, sy) on screen (-1..1 each way, + is right and up) with a vertical field of view of `fov`
  const [az, dist, h, sx, sy, fov] = c, { van, game, cam, W } = dev;
  const sp = Math.hypot(van.vx, van.vz), dir = sp > 2 ? Math.atan2(van.vx, -van.vz) : van.heading, a = dir + az * Math.PI / 180;
  const x = van.x + Math.sin(a) * dist, z = van.z - Math.cos(a) * dist, y = Math.max(heightAt(W, x, z) + .5, van.y + h);
  const vx = van.x - x, vy = van.y + .9 - y, vz = van.z - z, flat = Math.hypot(vx, vz);
  const tanV = Math.tan(fov * Math.PI / 360), tanH = tanV * innerWidth / innerHeight;
  const yaw = Math.atan2(vx, -vz) - Math.atan(sx * tanH), pitch = Math.atan2(vy, flat) - Math.atan(sy * tanV);
  game.scale = 0; game.shoot = null; game.drive = null;
  cam.fixed = { x, y, z, tx: x + Math.sin(yaw) * 10, ty: y + Math.tan(pitch) * 10, tz: z - Math.cos(yaw) * 10, fov, fovH: 1, roll: 0 };
  window.coverInfo = { trees: W.circles.filter(o => Math.hypot(o.x - x, o.z - z) < 2.5).length, air: van.air, dk: +van.dk.toFixed(2), kmh: Math.round(sp * 3.6) };
}, rig);
const info = await page.evaluate(() => window.coverInfo);
await page.waitForTimeout(600);
if (args.includes('--debug')) console.log(await page.evaluate(() => { const { van, G } = dev, m = G.VP, p = [van.x, van.y + .9, van.z, 1], o = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[i] += m[j * 4 + i] * p[j];
  return { ndc: [o[0] / o[3], o[1] / o[3]], van: [van.x, van.z], cam: G.cam && [G.cam.x, G.cam.z, G.cam.fov], tanV: G.tanV, aspect: G.aspect }; }));
const png = (await page.screenshot({ type: 'png' })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); writeFileSync(out.replace(/\.webp$/, '') + '-check.png', Buffer.from(png, 'base64'));
console.log(`${out} (480x600, for the calendar door) ${JSON.stringify(info)}${errs.length ? '\n' + errs.join('\n') : ''}`);
await browser.close();
