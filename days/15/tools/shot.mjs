// One screenshot of dev.html: node tools/shot.mjs "<query>" [w h] [name] [waitMs]
// e.g. node tools/shot.mjs "?skip=1&room=tree&lights=on" 1280 720 tree
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [q = '?skip=1', w = 1280, h = 720, name = 'shot', waitMs = 1200] = process.argv.slice(2);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: gpu });
const mob = +w < +h;
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: mob ? 3 : 1 })).newPage();
const errs = []; const add = t => { if (!errs.includes(t)) errs.push(t); }; page.on('console', m => { if (m.type() === 'error') add(m.text()); }); page.on('pageerror', e => add(e.stack || e.message));
await page.goto(pathToFileURL(resolve('dev.html')).href + q);
await page.waitForTimeout(+waitMs);
if (process.env.SHOT_EVAL) { await page.evaluate(process.env.SHOT_EVAL); await page.waitForTimeout(300); }
mkdirSync('shots', { recursive: true });
const file = /[\/.]/.test(name) ? name : `shots/${name}.png`;
await page.screenshot({ path: file, ...(file.endsWith('.jpg') ? { type: 'jpeg', quality: 88 } : {}) });
const s = await page.evaluate(() => { try { return window.stats && window.stats(); } catch (e) { return { err: e.message }; } });
console.log(JSON.stringify({ errs, mode: s && s.mode, err: s && s.err, perf: s && s.perf }));
await browser.close();
