// One or more screenshots of a bot flight. node tools/peek.mjs name "query" [w h] [game seconds, ...]
import { chromium } from 'playwright-core'; import { resolve } from 'node:path'; import { pathToFileURL } from 'node:url'; import { mkdirSync } from 'node:fs';
const [name, q, w = 1280, h = 720, ...ts] = process.argv.slice(2); mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.PW_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 900, isMobile: +w < 900 }); p.on('console', m => m.type() !== 'log' && console.log(m.type(), m.text())); p.on('pageerror', e => console.log('ERR', e.stack));
await p.goto(pathToFileURL(resolve('dev.html')).href + q); await p.waitForTimeout(1500);
if (!ts.length) await p.screenshot({ path: `shots/${name}.png` });
else { await p.evaluate(() => document.getElementById('go').click()); for (const t of ts) { if (t === 'end') { await p.waitForFunction(() => stats().mode === 'end', null, { timeout: 130000 }); await p.waitForTimeout(4500); } else await p.waitForFunction(t => stats().mode !== 'play' || stats().n.t >= t, +t, { timeout: 25000 }); await p.screenshot({ path: `shots/${name}-${t}.png` }); } }
console.log(JSON.stringify(await p.evaluate(() => stats()))); await b.close();
