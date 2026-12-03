// Records the trailer: opens dev.html?trailer=1 in Chrome, presses Record, and the game films itself
// in real time (tab capture + its own audio, MediaRecorder). Saves the files the browser downloads.
// Usage: npm run trailer [-- --only 16x9|square]   (PW_EXE=path/to/chrome when needed)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const dev = pathToFileURL(resolve('dev.html')).href + '?trailer=1';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [];
// headless: no "sharing this tab" bar to steal height; the flag accepts the share prompt
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpu, '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--auto-accept-this-tab-capture'] });
// 1280x720 and 720x720 CSS pixels at 1.5x: 1920x1080 and 1080x1080 frames, the game framed as in play
for (const [name, viewport] of [['16x9', { width: 1280, height: 720 }], ['square', { width: 720, height: 720 }]]) {
  if (only && only !== name) continue;
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1.5, acceptDownloads: true }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.stack || e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(dev); await page.waitForFunction(() => window.stats && window.stats().perf.instances > 0);
  await page.waitForTimeout(1500);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByText('Record trailer').click()]);
  const file = resolve(dl.suggestedFilename()); await dl.saveAs(file);
  const info = await page.evaluate(() => ({ ...window.trailerDone, perf: window.stats().perf }));
  console.log(`${file}  ${info.type}  ${info.settings.width}x${info.settings.height}@${info.settings.frameRate}  game ${info.perf.fps} fps (p95 ${info.perf.frameMs.p95} ms)`);
  if (info.santaSeen.length) { console.error(`Santa in frame on: ${info.santaSeen.join(', ')}`); process.exitCode = 1; }
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  await ctx.close();
}
await browser.close();
