// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600 (the calendar's 4:5 tile). What Santa
// sees: his mittens and a present, and Elsa a few steps away, shining her torch on the tree. The room is dimmed so that
// the torch does the work, and the HUD is hidden. The title covers the bottom of the tile, so she stands in the upper half.
// Usage: npm run cover   (--out file)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&seed=3');
await page.waitForFunction(() => window.stats && stats().mode === 'play', null, { timeout: 30000 });
await page.evaluate(() => {
  step = () => {}; hints = () => {}; spotHere = () => ({ id: 'mum' });   // stand still, with the present held out
  for (const id of ['hud', 'touch', 'act', 'tip']) document.getElementById(id).style.visibility = 'hidden';
  const rad = PI / 180; S.t = 60; Object.assign(S.P, { x: 1.5, z: 6.9, yaw: 96 * rad, pitch: -17 * rad, speed: 0 });
  Object.assign(S.kid, { st: 'look', torch: true, x: 4.1, z: 6.95, yaw: -158 * rad, seen: 0, m: 0 });
  cam.zoom = .72; LI.fire.on = .26; LI.hall.on = .3; LI.tree.on = .75; scene.exp = 1.3; scene.amb = scene.amb.map((v, i) => v * [.6, .62, .95][i % 3]);
  const cone = G.cone.bind(G); G.cone = (m, c, col) => cone(m, c, col.map(v => v * 2.2));
});
await page.waitForTimeout(1800);
const png = await page.screenshot({ type: 'png' });
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', .9); return d.slice(d.indexOf(',') + 1);
}, png.toString('base64'));
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
