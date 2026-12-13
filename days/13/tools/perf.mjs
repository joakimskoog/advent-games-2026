// Performance: the road bot drives the whole route in dev.html (at 1x speed, so every frame is a real one), then the
// payoff, at a phone-sized landscape viewport (DPR 3, canvas 270 px tall). Every 5 s it reports stats().perf (a rolling
// window of the last 240 frames), then the worst window and the GPU cost of a frame measured with a readPixels fence
// (dev.bench). With --throttle N the CPU runs N times slower (CDP), a rough stand-in for an older phone.
// Usage: node tools/perf.mjs [--throttle 4] [--secs 100]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), arg = k => args.includes(k) ? args[args.indexOf(k) + 1] : null;
const throttle = +(arg('--throttle') || 1), secs = +(arg('--secs') || 100);
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: gpu });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
if (throttle > 1) { const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&bot=road');
await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0, null, { timeout: 60000 });
const rows = []; let worst = null;
for (let t = 0; t < secs; t += 5) {
  await page.waitForTimeout(5000);
  const s = await page.evaluate(() => stats());
  if (!rows.length || t % 10 === 0) rows.push(s);
  const p = s.perf; console.log(`${String(t + 5).padStart(3)} s  ${s.mode.padEnd(6)} got ${s.run.got}  fps ${p.fps}  frame p95 ${p.frameMs.p95} ms  cpu p50/p95 ${p.cpuMs.p50}/${p.cpuMs.p95} ms  ${p.drawCalls} draws  ${(p.tris / 1000).toFixed(0)}k tris  ${p.lights} lights`);
  if (!worst || p.frameMs.p95 > worst.perf.frameMs.p95) worst = s;
  if (s.run.delivered && s.payoff && s.payoff.ended) break;
}
const gpuMs = await page.evaluate(() => dev.bench(60));
console.log(`\nworst 5 s window: fps ${worst.perf.fps}, frame p95 ${worst.perf.frameMs.p95} ms, cpu p95 ${worst.perf.cpuMs.p95} ms (at ${worst.van.x},${worst.van.z}, ${worst.mode})`);
console.log(`a frame, GPU-fenced (dev.bench): ${gpuMs} ms   canvas ${worst.perf.canvas.join('x')} at DPR ${worst.perf.dpr}   CPU throttle ${throttle}x`);
console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no page errors');
await browser.close();
