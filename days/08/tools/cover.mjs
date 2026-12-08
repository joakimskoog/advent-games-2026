// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. Santa in the thick of it in front
// of the Frost Workshop: swinging his sack at Jack's troops at the door while its cannons fire at him, his sleigh
// crossing the aurora, a reindeer charging in behind him. No text and no payoff. The camera is closer than in the game
// (bigger pixels, the ground low) so it reads at calendar size. The open door covers the left third and the label the
// bottom, so the action sits middle right.
// Usage: npm run cover   (--out file for a test)
const args = process.argv.slice(2), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?seed=5&skip=1');
await page.waitForFunction(() => window.stats && window.stats().mode === 'play');
await page.evaluate(() => {
  for (const id of ['hud', 'tip', 'banner', 'card']) document.getElementById(id).style.display = 'none';
  G.ai.defT = 1e9; G.aurora = 0.6; G.noMap = true;
  R.baseH = 200; R.baseW = 150; resize();
  layout = (orig => () => { orig(); LAY.gy = Math.round(R.Vh * 0.74); LAY.hor = LAY.gy - 8; })(layout); layout();
  const put = (team, type, x, y) => { const u = spawn(team, type); u.x = x; u.y = y; return u; };
  put(0, 'snowman', 458, 2); put(0, 'elf', 474, 7); put(0, 'elf', 466, 4);
  const r = put(0, 'reindeer', 452, 6); r.charged = true;
  const s = put(0, 'santa', 506, 5); s.stay = 20; G.side[0].hero = s;
  put(1, 'elf', 526, 3); put(1, 'reindeer', 532, 7); put(1, 'elf', 538, 5); put(1, 'snowman', 556, 2);
  while (G.side[1].cannons.length < 3) G.side[1].cannons.push({ cd: 0.3 + G.side[1].cannons.length * 0.4 });
  G.sleighs.push({ x: 470, t: 0.6, sp: 0 });
  CAM.x = camClamp(FIELD.W);
});
await page.waitForFunction(() => G.side[0].hero && G.side[0].hero.state === 'fight' && G.side[0].hero.swing > 0.12 && G.side[0].hero.swing < 0.3 && G.shots.length >= 2, null, { timeout: 15000 }).catch(() => {});
await page.evaluate(() => { POPS.length = 0; G.slow = 1e-6; G.sleighs.forEach(sl => { sl.t = 0.6; }); for (const u of G.units) { u.flash = 0; u.hp = u.max; } });
await page.waitForTimeout(100);
const png = (await page.screenshot({ type: 'png' })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', 0.88); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
