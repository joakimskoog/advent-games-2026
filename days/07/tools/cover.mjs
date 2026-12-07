// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. Snowman Square mid-fight:
// the Snowball Blaster big in the middle right, aimed at a possessed snowman by the great tree, with nutcrackers
// and the corrupted lights. No text and no payoff. The door's label and its shade cover the bottom third and the
// open door covers the left third, so the gun sits middle right, raised, in side view (G.vm places it). Usage: npm run cover   (--vm fx,fy,scale[,yaw,pitch] to place the gun; --out file for a test)
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const [vfx, vfy, vs, vyaw = 0, vpitch = 0] = (arg('--vm') || '0.58,-0.08,0.92,0.85,0.05').split(',').map(Number), out = arg('--out') || 'cover.webp';
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 480, height: 600 }, deviceScaleFactor: 2 })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?god=1&seed=4&at=square');
await page.waitForFunction(() => window.stats && window.stats().mode === 'play');
await page.evaluate(vm => { for (const id of ['hud', 'call', 'banner', 'cross', 'pops']) document.getElementById(id).style.visibility = 'hidden'; IN.ax = 300; IN.ay = 300; G.vm = vm; }, { fx: vfx, fy: vfy, s: vs, yaw: vyaw, pitch: vpitch });
await page.waitForFunction(() => window.stats().s > dev.sAt(14, -10) + 6 && window.stats().foes >= 4, null, { timeout: 40000 });
await page.waitForTimeout(1200);
// aim at the snowman's coal nose (or the nearest toy) and catch the blaster mid-burst: snowballs in the air, a muzzle flash
await page.evaluate(() => {
  const t = stats().targets.filter(t => !t.type.startsWith('shot') && t.x > 200 && t.x < 470).sort((a, b) => (b.type === 'snow') - (a.type === 'snow'))[0];
  if (t) { const [x, y] = t.weak || [t.x, t.y]; IN.ax = x; IN.ay = y; }
});
await page.waitForTimeout(450);
// fire, and freeze time the moment a snowball is half way to its target
await page.evaluate(() => { IN.fire = true; IN.fireEdge = true; const f = () => { if (G.mine.some(m => !m.big && m.t > m.dur * 0.35 && m.t < m.dur * 0.6)) { G.slow = 1e-5; IN.fire = false; window.frozen = true; } else requestAnimationFrame(f); }; setTimeout(f, 300); });
await page.waitForFunction(() => window.frozen, null, { timeout: 5000 }); await page.waitForTimeout(120);
const png = (await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 480, height: 600 } })).toString('base64');
await page.evaluate(() => { IN.fire = false; });
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', 0.88); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync(out, Buffer.from(webp, 'base64')); console.log(`${out} (480x600, for the calendar door)`);
await browser.close();
