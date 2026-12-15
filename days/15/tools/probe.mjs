// Runs dev.html for a while and prints stats() (and any errors): node tools/probe.mjs "<query>" [seconds] [js to eval first]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [q = '?skip=1', secs = 5, js = ''] = process.argv.slice(2);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: gpu });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', e => { const t = e.stack || e.message; if (!errs.includes(t)) errs.push(t); });
await page.goto(pathToFileURL(resolve('dev.html')).href + q);
await page.waitForFunction(() => window.dev);
if (js) await page.evaluate(js);
for (let i = 0; i < +secs; i++) { await page.waitForTimeout(1000); }
const out = await page.evaluate(() => window.__log ? window.__log.join("\n") : JSON.stringify(window.stats(), null, 1)); console.log(out);
if (errs.length) console.log(errs.join('\n'));
await browser.close();
