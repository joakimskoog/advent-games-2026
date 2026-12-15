// Plays a scripted run in dev.html and takes screenshots on the way: push off up the screen, carve round to the
// right, hockey-stop, push again, then a full-crouch jump. Prints stats at each shot.
// Usage: node tools/play.mjs [w h]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [w = 1280, h = 720] = process.argv.slice(2).map(Number);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--autoplay-policy=no-user-gesture-required'] });
const mob = w < h;
const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 3 : 1 })).newPage();
const errs = []; const add = t => { if (!errs.includes(t)) errs.push(t); }; page.on('console', m => { if (m.type() === 'error') add(m.text()); }); page.on('pageerror', e => add(e.stack || e.message));
await page.goto(pathToFileURL(resolve('dev.html')).href);
await page.waitForFunction(() => window.dev && window.stats().perf.drawCalls > 0);
await page.waitForTimeout(600); await page.click('#go');   // a real click: the card goes and the sound starts
// the script: [until second, sx, sy, jump]
await page.evaluate(() => {
  // phases: [until second, what to do]: 'up' push up the screen, 'right' carve right, 'back' pull against your motion, 'glide', 'crouch'
  const S = [[1.5, 'up'], [2.8, 'right'], [3.9, 'back'], [4.4, 'glide'], [6.0, 'left'], [6.6, 'crouch'], [99, 'glide']];
  let t = 0; dev.game.drive = dt => { t += dt; const s = S.find(s => t < s[0])[1], p = dev.pl;
    const [vx, vy] = (() => { const l = Math.hypot(p.vx, p.vz) || 1, x = p.vx / l, z = p.vz / l; return [x * Math.SQRT1_2 - z * Math.SQRT1_2, -x * Math.SQRT1_2 - z * Math.SQRT1_2]; })();   // your motion, in stick terms
    if (s === 'up') return { sx: 0, sy: 1 };
    if (s === 'right') return { sx: vx * .3 - vy, sy: vy * .3 + vx };
    if (s === 'left') return p.speed < .5 ? { sx: -.7, sy: .7 } : { sx: vx * .5 + vy, sy: vy * .5 - vx };
    if (s === 'back') return { sx: -vx, sy: -vy };
    if (s === 'crouch') return { sx: 0, sy: 0, jump: true };
    return { sx: 0, sy: 0 }; };
});
mkdirSync('shots', { recursive: true });
const t0 = Date.now();
for (const [at, name] of [[1.4, 'run-push'], [2.5, 'run-carve'], [3.3, 'run-stop'], [5.6, 'run-push2'], [6.5, 'run-crouch'], [6.85, 'run-air'], [7.5, 'run-land'], [9, 'run-after']]) {
  const wait = at * 1000 - (Date.now() - t0); if (wait > 0) await page.waitForTimeout(wait);
  await page.screenshot({ path: `shots/${name}.png` });
  const s = await page.evaluate(() => window.stats());
  console.log(name, JSON.stringify(s.skater), 'tricks', s.tricks, 'cracks', s.cracks, 'parts', s.particles);
}
console.log('audio', await page.evaluate(() => window.stats().audio), 'errors', JSON.stringify(errs));
await browser.close();
