// Dev screenshots: node tools/shot.mjs "<query>" [w h] [name] [waitMs]
// e.g. node tools/shot.mjs "?skip=1&x=800&y=650&z=2" 1280 720 market   (a name ending in .jpg saves a JPEG)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [q = '?skip=1', w = '1280', h = '720', name = 'shot', wait = '900'] = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const exe = process.env.PW_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 })).newPage();
const errors = []; page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.message));
await page.goto(pathToFileURL(resolve('dev.html')).href + q);
await page.waitForTimeout(+wait);
const jpg = name.endsWith('.jpg');
await page.screenshot(jpg ? { path: `shots/${name}`, type: 'jpeg', quality: 84 } : { path: `shots/${name}.png` });
console.log(JSON.stringify(await page.evaluate(() => window.stats && window.stats())), errors.join('\n'));
await browser.close();
