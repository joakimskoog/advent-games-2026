// The advent calendar's door picture, drawn by the game itself: cover.webp, 480x600. A busy late-game board the moment two
// Stockings merge into a Present, its light flying to a well-decorated tree. No text and no payoff (no star, no lights).
// The scene sits toward the right because the open door covers the left third.
// Usage: npm run cover
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// a 640 px wide portrait layout, cropped to its left 480 px: the scene's centre lands two thirds of the way across
const page = await (await browser.newContext({ viewport: { width: 640, height: 600 }, deviceScaleFactor: 3 })).newPage();
await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&side=port&seed=6');
await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
await page.evaluate(() => {
  for (const id of ['hud', 'mute', 'toast']) document.getElementById(id).style.display = 'none';
  dev.setGrid([7, 7, 6, 5, 3, 4, 2, 1, 2, 1, 3, 0, 1, 0, 0, 2]);
});
await page.waitForTimeout(600);
await page.keyboard.press('ArrowLeft');
await page.waitForTimeout(390);   // the Present has popped and its light is halfway to the tree
const png = (await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 480, height: 600 } })).toString('base64');
const webp = await page.evaluate(async png => {
  const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
  const c = document.createElement('canvas'); c.width = 480; c.height = 600; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, 480, 600);
  const d = c.toDataURL('image/webp', .88); return d.slice(d.indexOf(',') + 1);
}, png);
writeFileSync('cover.webp', Buffer.from(webp, 'base64')); console.log('cover.webp (480x600, for the calendar door)');
await browser.close();
