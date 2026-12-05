// Cover images drawn by the game itself: the payoff shot (lit tree, the sleigh crossing the moon) with the title card on top.
// Writes tech/cover-1200x630.jpg and tech/cover-1080.jpg, plus cover.webp (480x600, the advent calendar's door picture:
// a busy board mid-battle, no text and no payoff, the tree toward the right because the door covers the left third).
// Usage: node tools/cover.mjs
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [w, h, name] of [[1200, 630, 'cover-1200x630'], [1080, 1080, 'cover-1080']]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&midnight=1');
  await page.waitForTimeout(9300);   // the sleigh is over the moon, the iris has not started
  await page.evaluate(([w, h]) => {
    window.dev.setSpeed(0);
    const d = document.createElement('div'); const sq = h > w * .9;
    d.innerHTML = `<div class="day">Day 5</div><h1>Yule Shall Not Pass</h1><p>A 1930s cartoon tower defense on Christmas Eve</p>`;
    d.style.cssText = `position:fixed;z-index:20;${sq ? 'left:50%;bottom:4%;transform:translateX(-50%)' : 'right:4%;bottom:7%'};text-align:center;background:var(--paper);border:4px solid var(--ink);border-radius:20px;box-shadow:0 0 0 5px var(--paper),0 0 0 9px var(--ink),8px 10px 0 9px rgba(0,0,0,.35);padding:14px 28px 12px;`;
    document.body.appendChild(d);
    const st = document.createElement('style'); st.textContent = `.day{display:inline-block;font-family:var(--title);font-size:22px;color:var(--cream);background:var(--red);border:3px solid var(--ink);padding:2px 18px;border-radius:6px;transform:rotate(-2deg)} h1{font-family:var(--title);font-weight:400;font-size:${sq ? 78 : 66}px;line-height:.95;margin:8px 0 8px;color:var(--gold);text-shadow:4px 4px 0 var(--ink);-webkit-text-stroke:2.5px var(--ink);paint-order:stroke fill} p{margin:0;font-size:19px;font-weight:700}`;
    document.head.appendChild(st);
  }, [w, h]);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `tech/${name}.jpg`, type: 'jpeg', quality: 90 });
  console.log(`tech/${name}.jpg`);
}
// the door picture
{
  const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage();
  await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&waves=0');
  await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  await page.evaluate(() => {
    G = makeGame({ prep: 0 }); MODE = 'play';
    for (const b of '0:nut:1,3:gram:1,4:mint:1,5:bell:1,6:nut,2:mint:1,1:gram,7:nut:1'.split(',')) { const [p, t, up] = b.split(':'); G.canes += 9999; build(G, +p, t); if (up) upgrade(G, +p); G.pads[+p].tower.built = 1; }
    G.canes = 0; G.wave = 6; G.nextAt = 0; for (let i = 0; i < 30 * 60; i++) step(G, 1 / 60, i % 24 === 0); G.ev.length = 0;
    document.body.classList.add('payoff');   // hides the HUD
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.dev.setSpeed(0));
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  const webp = await page.evaluate(async png => { const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
    const c = document.createElement('canvas'); c.width = 480; c.height = 600; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 480, 600);
    const d = c.toDataURL('image/webp', .86); return d.slice(d.indexOf(',') + 1); }, png);
  writeFileSync('cover.webp', Buffer.from(webp, 'base64')); console.log('cover.webp (480x600, for the calendar door)');
}
await browser.close();
