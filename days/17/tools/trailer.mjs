// Records the trailer: opens dev.html?trailer=1 in headless Chrome, presses Record, and the game films itself in real
// time (tab capture plus its own audio, MediaRecorder; no ffmpeg). Saves the downloads to trailer/.
// Usage: npm run trailer [-- --only 16x9|square|vertical]            (PW_EXE=path/to/chrome when needed)
//        node tools/trailer.mjs --stills 0.8,1.6,2.4,3.4,5.0,6.2,7.4,9.0   plays the reel unrecorded, screenshots at those seconds to shots/trailer/
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const only = arg('--only'), stills = arg('--stills');
const dev = pathToFileURL(resolve('dev.html')).href + '?trailer=1';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : [];
// headless: no "sharing this tab" bar to steal height; the flag accepts the share prompt
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpu, '--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--auto-accept-this-tab-capture'] });
// every take at exactly 2x (a fractional scale loses a pixel or two in the capture): 1920x1080, a 1200x1200 square (the scene
// fills its width at 4x; at 1080 it would be 3x and small in the frame) and 1080x1920 for stories
const dsf = () => arg('--dsf') ? +arg('--dsf') : 2;
const sizes = [['16x9', { width: 960, height: 540 }], ['square', { width: 600, height: 600 }], ['vertical', { width: 540, height: 960 }]];
const watch = page => { const errors = []; page.on('pageerror', e => errors.push(e.stack || e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); return errors; };

if (stills) {
  mkdirSync('shots/trailer', { recursive: true });
  for (const [name, viewport] of sizes) {
    if (only && only !== name) continue;
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf(name) }), page = await ctx.newPage(), errors = watch(page);
    await page.goto(dev + '&dry=1'); await page.waitForFunction(() => window.trailerReady);
    const t0 = Date.now();
    for (const s of stills.split(',').map(Number)) {
      await page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0)));
      await page.screenshot({ path: `shots/trailer/${name}-${s.toFixed(1)}s.jpg`, quality: 80 });
    }
    console.log(`${name}: stills in shots/trailer/`); if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
    await ctx.close();
  }
  await browser.close(); process.exit();
}

mkdirSync('trailer', { recursive: true });
// the first tab capture a browser makes stalls for seconds (the page drops to 30 fps and the video holds one frame),
// so a throwaway take goes first and only the takes after it are kept
const takes = sizes.filter(([name]) => !only || only === name);
for (const [name, viewport, warm] of [[...takes[0], true], ...takes]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: dsf(name), acceptDownloads: true }), page = await ctx.newPage(), errors = watch(page);
  await page.goto(dev); await page.waitForFunction(() => window.stats); await page.waitForTimeout(1200);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByText('Record trailer').click()]);
  if (warm) { console.log('warm-up take done (discarded)'); await ctx.close(); continue; }
  const file = resolve('trailer', dl.suggestedFilename()); await dl.saveAs(file);
  const info = await page.evaluate(() => ({ ...window.trailerDone, perf: window.stats().perf }));
  console.log(`${file}  ${info.type}  ${info.settings.width}x${info.settings.height}@${info.settings.frameRate}  ${info.secs} s  game ${info.perf.fps} fps  cuts ${JSON.stringify(info.cuts)}`);
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  await ctx.close();
}
await browser.close();
