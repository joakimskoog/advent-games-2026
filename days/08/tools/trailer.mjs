// Records the trailer: opens dev.html?trailer=1 in headless Chrome, presses Record, and the game films itself in real
// time (tab capture plus its own audio, MediaRecorder; no ffmpeg). Saves the downloads to trailer/.
// Usage: npm run trailer [-- --only 16x9|square|vertical]            (PW_EXE=path/to/chrome when needed)
//        node tools/trailer.mjs --stills 1,2,3.2,3.9,4.8,6,7,8.6   plays the reel unrecorded, screenshots at those seconds to shots/trailer/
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
const sizes = [['16x9', { width: 1280, height: 720 }], ['square', { width: 720, height: 720 }], ['vertical', { width: 608, height: 1080 }]];
const watch = page => { const errors = []; page.on('pageerror', e => errors.push(e.stack || e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); return errors; };

if (stills) {
  mkdirSync('shots/trailer', { recursive: true });
  for (const [name, viewport] of sizes) {
    if (only && only !== name) continue;
    const ctx = await browser.newContext({ viewport }), page = await ctx.newPage(), errors = watch(page);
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

// 1280x720, 720x720 and 608x1080 CSS pixels: 1920x1080 and 1080x1080 frames at 1.5x, and 1080x1920 for stories at 1.78x
mkdirSync('trailer', { recursive: true });
// the first tab capture a browser makes stalls for seconds (the page drops to 30 fps and the video holds one frame),
// so a throwaway take goes first and only the takes after it are kept
const takes = sizes.filter(([name]) => !only || only === name);
for (const [name, viewport, warm] of [[...takes[0], true], ...takes]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: arg('--dsf') ? +arg('--dsf') : name === 'vertical' ? 1080 / 608 : 1.5, acceptDownloads: true }), page = await ctx.newPage(), errors = watch(page);
  await page.goto(dev); await page.waitForFunction(() => window.stats); await page.waitForTimeout(1200);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.getByText('Record trailer').click()]);
  if (warm) { console.log('warm-up take done (discarded)'); await ctx.close(); continue; }
  const file = resolve('trailer', dl.suggestedFilename()); await dl.saveAs(file);
  const info = await page.evaluate(() => ({ ...window.trailerDone, perf: window.stats().perf }));
  console.log(`${file}  ${info.type}  ${info.settings.width}x${info.settings.height}@${info.settings.frameRate}  ${info.secs} s  game ${info.perf.fps} fps`);
  if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
  await ctx.close();
}
await browser.close();
