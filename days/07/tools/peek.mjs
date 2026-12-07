// Timed dev screenshots for checking art and motion:
//   node tools/peek.mjs <outdir> name=<query>@<WxH>[:ms,ms,...][!js] ...
// Each shot opens dev.html<query> at WxH (phone-sized views get touch), waits, screenshots at each ms;
// !js runs a snippet in the page right after load (e.g. !IN.ax=400). Console errors are printed.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [outDir = 'shots/peek', ...specs] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' && !process.env.SMOKE_SOFTWARE ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--autoplay-policy=no-user-gesture-required'] });
for (const spec of specs) {
  const m = spec.match(/^([^=]+)=([^@]*)@(\d+)x(\d+)(?::([\d,]+))?(?:!(.*))?$/); if (!m) { console.log('bad spec', spec); continue; }
  const [, name, q, w, h, times = '1500', js] = m, phone = +w < 900 || +h < 500;
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, ...(phone ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage(), errs = [];
  page.on('console', e => { if (e.type() === 'error') errs.push(e.text()); }); page.on('pageerror', e => errs.push(e.stack || e.message));
  await page.goto(pathToFileURL(resolve('dev.html')).href + q);
  await page.waitForFunction(() => window.stats, null, { timeout: 15000 }).catch(() => {});
  if (js) await page.evaluate(js);
  let last = 0;
  for (const t of times.split(',').map(Number)) {
    await page.waitForTimeout(Math.max(0, t - last)); last = t;
    const f = `${outDir}/${name}-${t}.png`; await page.screenshot({ path: f });
    const st = await page.evaluate(() => window.stats ? (({ mode, section, s, foes, score, hearts, perf, boss, payoff }) => ({ mode, section, s, foes, score, hearts, boss: boss && boss.phase, payoff, perf: { fps: perf.fps, ms: perf.frameMs, cpu: perf.cpuMs, dc: perf.drawCalls, tris: perf.tris } }))(window.stats()) : null);
    console.log(f, JSON.stringify(st));
  }
  if (errs.length) console.log('ERRORS', name, errs.slice(0, 5).join('\n'));
  await ctx.close();
}
await browser.close();
