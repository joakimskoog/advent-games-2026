// Performance: the "full" bot plays the whole evening in dev.html at 1x speed (every frame a real one: the walk, all four
// moments, the cutaway, the fire, the tree and the payoff with all its lights), at a phone-sized landscape viewport with
// DPR 3 (the canvas is capped at DPR 2). Every 5 s it prints stats().perf (a rolling window of recent frames), then the
// worst window and the GPU cost of one frame measured with a readPixels fence (dev.bench). --portrait uses 390x844.
// With --throttle N the CPU runs N times slower (CDP), a rough stand-in for an older phone.
// Usage: node tools/perf.mjs [--throttle 4] [--secs 90] [--portrait]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const throttle = +(arg('--throttle') || 1), secs = +(arg('--secs') || 90), portrait = args.includes('--portrait');
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: gpu });
const viewport = portrait ? { width: 390, height: 844 } : { width: 844, height: 390 };
const page = await (await browser.newContext({ viewport, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
if (throttle > 1) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&bot=full');
await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0, null, { timeout: 60000 });
let worst = null;
for (let t = 0; t < secs; t += 5) {
  await page.waitForTimeout(5000);
  const s = await page.evaluate(() => stats()), p = s.perf;
  console.log(`${String(t + 5).padStart(3)} s  ${s.mode.padEnd(7)} ${s.player.inside ? 'inside ' : 'outside'} ✦${s.story.found}  fps ${p.fps}  frame p95 ${p.frameMs.p95} ms  cpu p50/p95 ${p.cpuMs.p50}/${p.cpuMs.p95} ms  ${p.drawCalls} draws  ${(p.tris / 1000).toFixed(0)}k tris  ${p.lights} lights  q${p.quality}  ${s.particles} parts`);
  if (!worst || p.frameMs.p95 > worst.perf.frameMs.p95) worst = s;
  if (s.mode === 'end') break;
}
const gpuMs = await page.evaluate(() => dev.bench(60));
console.log(`\nworst 5 s window: fps ${worst.perf.fps}, frame p95 ${worst.perf.frameMs.p95} ms, cpu p95 ${worst.perf.cpuMs.p95} ms (${worst.mode}, at ${worst.player.x},${worst.player.z})`);
console.log(`a frame, GPU-fenced (dev.bench): ${gpuMs} ms   canvas ${worst.perf.canvas.join('x')} at DPR ${worst.perf.dpr}   CPU throttle ${throttle}x`);
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
await browser.close();
