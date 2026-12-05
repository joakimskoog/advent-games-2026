// A strip of frames at real speed, for watching motion: node tools/strip.mjs "<query>" x y w h [frames] [everyMs] [name] [viewW viewH]
// Takes `frames` clipped screenshots of dev.html, `everyMs` apart, and lays them out in one image (shots/<name>.png).
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [q = '?skip=1', x = 0, y = 0, w = 300, h = 200, n = 12, every = 83, name = 'strip', vw = 1280, vh = 720] = process.argv.slice(2);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: +vw, height: +vh } })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + q); await page.waitForTimeout(1500);
const shots = [];
for (let i = 0; i < +n; i++) { const t = Date.now(); shots.push((await page.screenshot({ clip: { x: +x, y: +y, width: +w, height: +h } })).toString('base64')); await page.waitForTimeout(Math.max(0, +every - (Date.now() - t))); }
const cols = Math.min(6, +n), sheet = await (await browser.newContext({ viewport: { width: cols * +w + (cols + 1) * 4, height: Math.ceil(+n / cols) * (+h + 4) + 4 } })).newPage();
await sheet.setContent(`<body style="margin:0;background:#000;display:flex;flex-wrap:wrap;gap:4px;padding:4px">${shots.map(s => `<img src="data:image/png;base64,${s}">`).join('')}</body>`);
mkdirSync('shots', { recursive: true }); await sheet.screenshot({ path: `shots/${name}.png`, fullPage: true });
console.log(`shots/${name}.png: ${n} frames, ${every} ms apart`); await browser.close();
