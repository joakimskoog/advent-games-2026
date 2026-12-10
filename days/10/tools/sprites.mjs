// Look at named sprites up close, side by side on a checker: node tools/sprites.mjs [scale] [paths...] -> shots/sprites.png
// Paths are into SPR, e.g. face.mitten icon.bell mini.mitten elf.think back. Default: every face, every mini, every elf pose.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), s = +args[0] || 6, paths = args.slice(1);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href);
await page.waitForFunction(() => window.stats);
const size = await page.evaluate(([s, paths]) => {
  const list = paths.length ? paths : [...ICONS.map(k => 'face.' + k), 'back', ...ICONS.filter(k => SPR.mini[k]).map(k => 'mini.' + k), 'topper', 'topperLit', 'giftA', 'giftB', ...Object.keys(SPR.elf).map(k => 'elf.' + k)];
  const sprs = list.map(p => p.split('.').reduce((o, k) => o && o[k], SPR)).filter(Boolean);
  const W = Math.min(1600 / s | 0, sprs.reduce((w, q) => w + q.w + 3, 3)), rows = []; let row = [], x = 3;
  for (const q of sprs) { if (x + q.w + 3 > W) { rows.push(row); row = []; x = 3; } row.push(q); x += q.w + 3; }
  rows.push(row);
  const H = rows.reduce((h, r) => h + Math.max(...r.map(q => q.h)) + 3, 3);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H), u = new Uint32Array(img.data.buffer);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) u[j * W + i] = (((i >> 2) + (j >> 2)) % 2) ? 0xff5a4a3a : 0xff6a5a4a;
  let y = 3; for (const r of rows) { let x = 3; for (const q of r) { for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) { const v = q.pix.d[j * q.w + i]; if (v >>> 24) u[(y + j) * W + x + i] = v; } x += q.w + 3; } y += Math.max(...r.map(q => q.h)) + 3; }
  g.putImageData(img, 0, 0); c.style.cssText = `position:fixed;left:0;top:0;width:${W * s}px;height:${H * s}px;image-rendering:pixelated;z-index:99`; document.body.appendChild(c);
  return [W * s, H * s];
}, [s, paths]);
await page.setViewportSize({ width: Math.max(200, size[0]), height: Math.max(100, size[1]) });
mkdirSync('shots', { recursive: true }); await page.screenshot({ path: 'shots/sprites.png' }); console.log('shots/sprites.png', size.join('x')); await browser.close();
