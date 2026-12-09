// Plays the trailer reel unrecorded and logs when each shot cut in, the landings and the total, with a screenshot
// every 0.4 s to shots/trailer/ (to time and frame the reel before recording it).
// Usage: node tools/trailer-dry.mjs [WxH] [--no-shots]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), [w, h] = (args.find(a => /^\d+x\d+$/.test(a)) || '1280x720').split('x').map(Number), shots = !args.includes('--no-shots');
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const b = await chromium.launch({ executablePath: exe, args: [...(process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : []), '--autoplay-policy=no-user-gesture-required'] });
const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
mkdirSync('shots/trailer', { recursive: true }); for (const f of readdirSync('shots/trailer')) if (f.startsWith(`dry-${w}x${h}`)) unlinkSync(`shots/trailer/${f}`);
await p.goto(pathToFileURL(resolve('dev.html')).href + '?trailer=1&dry=1'); await p.waitForFunction(() => window.trailerReady);
await p.evaluate(() => { window.trLands = []; let was = null; setInterval(() => { const l = G.P.lastLand; if (l && l !== was) { was = l; window.trLands.push([+(window.trailerCuts.length), trickParts(l.air).name, l.grade, +l.air.t.toFixed(2)]); } }, 20); });
const t0 = Date.now(); let n = 0;
while (!(await p.evaluate(() => !!window.trailerDone)) && Date.now() - t0 < 15000) {
  const t = (Date.now() - t0) / 1000;
  if (shots && t >= n * 0.4) { await p.screenshot({ path: `shots/trailer/dry-${w}x${h}-${t.toFixed(1).padStart(4, '0')}.jpg`, quality: 70 }); n++; }
  await p.waitForTimeout(25);
}
const r = await p.evaluate(() => ({ cuts: window.trailerCuts, lands: window.trLands }));
console.log('cuts', JSON.stringify(r.cuts), 'total', ((Date.now() - t0) / 1000).toFixed(1), 's');
console.log('landings', JSON.stringify(r.lands));
if (errs.length) { console.log('errors', errs.join(' | ')); process.exitCode = 1; }
await b.close();
