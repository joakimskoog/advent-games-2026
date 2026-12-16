// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600 (the calendar's 4:5 tile). It shows
// the game being played: the portrait layout in the last chorus, the reindeer team along the top and the three tracks
// full of red, blue, green and gold bells, a ring flashing on a hit. The calendar darkens the bottom of the tile under
// the title, so the bells in flight sit in the clear upper part and the rings low.
// Usage: npm run cover   (--t ms into the dev jump to the last chorus, --hit 0..1 the rings' height in the picture,
// --out file for a test, --burst to write a contact sheet of candidate moments to shots/cover-burst.png)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const after = +(arg('--t') || 6450), hitAt = +(arg('--hit') || 0.88), out = arg('--out') || 'cover.webp', burst = args.includes('--burst');
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
// 480x1100 CSS at 1x: the portrait scene at exactly 3 screen pixels per art pixel, 432 wide, with snow to spare below
const page = await (await browser.newContext({ viewport: { width: 480, height: 1100 } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?at=last&bot=1&side=port');
await page.waitForFunction(() => window.stats && window.stats().mode === 'play', null, { timeout: 30000 });
await page.evaluate(() => { G.showKeys = false; for (const id of ['hud', 'perf']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } });
const t0 = Date.now(), shoot = async () => {
  const [, hy] = await page.evaluate(() => toCss(LAY.track.hit, LAY.track.hit).map((v, i) => i ? toCss(0, LAY.track.hit)[1] : v));
  const clip = { x: 0, y: Math.round(hy - hitAt * 600), width: 480, height: 600 };
  if (clip.y < 0 || clip.y + 600 > 1100) throw new Error(`the crop ${JSON.stringify(clip)} leaves the page`);
  return page.screenshot({ type: 'png', clip });
};
const toWebp = png => page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; c.getContext('2d').drawImage(im, 0, 0);
  const d = c.toDataURL('image/webp', 0.9); return d.slice(d.indexOf(',') + 1);
}, png.toString('base64'));
if (burst) {
  // twelve moments (--from, every --step ms), as a 6x2 sheet at half size, labelled by --t
  const shots = [];
  const from = +(arg('--from') || 3000), step = +(arg('--step') || 400);
  for (let i = 0; i < 12; i++) { const t = from + i * step; await page.waitForTimeout(Math.max(0, t - (Date.now() - t0))); shots.push({ t, png: (await shoot()).toString('base64') }); }
  const sheet = await page.evaluate(async shots => {
    const c = document.createElement('canvas'); c.width = 6 * 240; c.height = 2 * 300; const g = c.getContext('2d');
    for (const [i, s] of shots.entries()) { const im = new Image(); im.src = 'data:image/png;base64,' + s.png; await im.decode(); const x = (i % 6) * 240, y = Math.floor(i / 6) * 300; g.drawImage(im, x, y, 240, 300); g.fillStyle = '#ff0'; g.font = 'bold 20px sans-serif'; g.fillText(s.t, x + 6, y + 22); }
    const d = c.toDataURL('image/png'); return d.slice(d.indexOf(',') + 1);
  }, shots);
  writeFileSync('shots/cover-burst.png', Buffer.from(sheet, 'base64')); console.log('shots/cover-burst.png');
} else {
  await page.waitForTimeout(Math.max(0, after - (Date.now() - t0)));
  writeFileSync(out, Buffer.from(await toWebp(await shoot()), 'base64')); console.log(`${out} (480x600, for the calendar door)`);
}
await browser.close();
