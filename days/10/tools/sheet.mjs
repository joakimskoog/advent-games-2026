// Look at the code-painted atlas up close: node tools/sheet.mjs [x y w h scale] -> shots/sheet.png
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [x = 0, y = 0, w = 512, h = 256, s = 3] = process.argv.slice(2).map(Number);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe });
const page = await (await browser.newContext({ viewport: { width: w * s, height: h * s } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href);
await page.waitForFunction(() => window.ATL || window.stats);
await page.evaluate(([x, y, w, h, s]) => {
  const A = ATL.pix, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), img = g.createImageData(w, h), u = new Uint32Array(img.data.buffer);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = A.d[(y + j) * A.w + x + i]; u[j * w + i] = v >>> 24 ? v : ((((i >> 3) + (j >> 3)) % 2) ? 0xff5a4a3a : 0xff6a5a4a); }
  g.putImageData(img, 0, 0); c.style.cssText = `position:fixed;left:0;top:0;width:${w * s}px;height:${h * s}px;image-rendering:pixelated;z-index:99`; document.body.appendChild(c);
}, [x, y, w, h, s]);
mkdirSync('shots', { recursive: true }); await page.screenshot({ path: 'shots/sheet.png' }); console.log('shots/sheet.png'); await browser.close();
