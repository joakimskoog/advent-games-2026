// Real-GPU perf probe: headless Chrome on this machine's GPU, at laptop, desktop and phone sizes, for a quiet board and
// a busy one (8 towers firing, about 30 imps, every effect). Two numbers per case: fps from the live frame loop with
// vsync off (uncapped), and the cost of one frame waited for on the GPU (dev.bench). node tools/perf.mjs
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const sizes = [['laptop 1280x720', 1280, 720, 1, false], ['desktop 1920x1080@2', 1920, 1080, 2, false], ['phone 390x844@3', 390, 844, 3, true], ['phone 844x390@3', 844, 390, 3, true]];
const cases = [['quiet', '?skip=1&parade=0'], ['busy', '?skip=1&canes=9999&imps=30&first=0&build=0:nut:1,1:gram,2:mint:1,3:bell,4:gram:1,5:mint,6:nut,7:bell:1']];
let worst = { ms: 0 };
for (const [label, w, h, dpr, mob] of sizes) {
  const rows = []; let gl = '?', canvas = '';
  for (const [name, q] of cases) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mob, hasTouch: mob })).newPage();
    await page.goto(pathToFileURL(resolve('dev.html')).href + q); await page.waitForTimeout(2500);
    const r = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 1500)); const s = stats().perf; return { fps: s.fps, p95: s.frameMs.p95, cpu: s.cpuMs.p50, cpu95: s.cpuMs.p95, bench: dev.bench(90), tris: s.tris, canvas: s.canvas.join('x'), enemies: stats().enemies }; });
    gl = await page.evaluate(() => { const g = document.getElementById('gl').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
    rows.push({ name, ...r }); canvas = r.canvas; if (r.bench > worst.ms) worst = { ms: r.bench, label, name };
    await page.close();
  }
  console.log(`\n${label}  canvas ${canvas}  (${gl})`);
  for (const r of rows) console.log(`  ${r.name.padEnd(6)} live ${String(r.fps).padStart(6)} fps  p95 ${String(r.p95).padStart(5)} ms  cpu ${r.cpu}/${r.cpu95} ms  render ${r.bench} ms/frame  ${r.tris} tris  ${r.enemies} imps`);
}
console.log(`\nworst render cost: ${worst.ms} ms/frame (${worst.label}, ${worst.name}); the 60 fps budget is 16.7 ms`);
await browser.close();
