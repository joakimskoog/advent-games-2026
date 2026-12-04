// Real-GPU perf probe: headless Chrome on this machine's GPU, from every named view, turning a full circle.
// Two numbers per case: fps from the live frame loop with vsync off (uncapped), and the render cost of one
// frame waited for on the GPU (dev.bench). node tools/perf.mjs
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const sizes = [['laptop 1280x720', 1280, 720, 1, false], ['desktop 1920x1080@2', 1920, 1080, 2, false], ['phone 390x844@3', 390, 844, 3, true], ['phone 844x390@3', 844, 390, 3, true]];
const views = ['start', 'living', 'kitchen', 'window', 'hall', 'tree'];
let worst = { ms: 0 };
for (const [label, w, h, dpr, mob] of sizes) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mob, hasTouch: mob })).newPage();
  await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&lights=on');
  await page.waitForTimeout(1000);
  const rows = [];
  for (const v of views) {
    const r = await page.evaluate(async v => {
      const V = dev.VIEWS[v]; dev.P = dev.makePlayer(V[0], V[1], V[2] * Math.PI / 180); dev.S.radio = true;
      dev.game.frames.length = 0; dev.game.cpu.length = 0;
      for (let i = 0; i < 150; i++) { dev.P.yaw += Math.PI * 2 / 150; await new Promise(r => requestAnimationFrame(r)); }
      const s = stats().perf; return { fps: s.fps, p95: s.frameMs.p95, cpu: s.cpuMs.p50, cpu95: s.cpuMs.p95, bench: dev.bench(120), tris: s.tris, canvas: s.canvas.join('x') };
    }, v);
    rows.push({ view: v, ...r }); if (r.bench > worst.ms) worst = { ms: r.bench, label, view: v };
  }
  const gl = await page.evaluate(() => { const g = document.getElementById('gl').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
  console.log(`\n${label}  canvas ${rows[0].canvas}  (${gl})`);
  for (const r of rows) console.log(`  ${r.view.padEnd(8)} live ${String(r.fps).padStart(6)} fps  p95 ${String(r.p95).padStart(5)} ms  cpu ${r.cpu}/${r.cpu95} ms  render ${r.bench} ms/frame  ${r.tris} tris`);
  await page.close();
}
console.log(`\nworst render cost: ${worst.ms} ms/frame (${worst.label}, ${worst.view}); the 60 fps budget is 16.7 ms`);
await browser.close();
