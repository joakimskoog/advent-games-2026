// Real-GPU perf probe: headless Chrome on this machine's GPU pans across every page at three zooms. node tools/perf.mjs
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({ executablePath: process.env.PW_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
for (const level of [0, 1, 2, 3, 4]) for (const [w, h, dpr, mob] of [[1280, 720, 1, false], [1920, 1080, 2, false], [390, 844, 3, true]]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: mob, hasTouch: mob })).newPage();
  await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&level=' + level);
  await page.waitForTimeout(800);
  const res = await page.evaluate(async () => { const C = window.dev.Cam, [zmin] = window.dev.camLimits(); const out = [];
    for (const z of [zmin, 1.8, 3.5]) { C.z = z; window.dev.game.frames.length = 0; window.dev.game.cpu.length = 0; for (let i = 0; i < 120; i++) { C.x = 300 + i * 8; await new Promise(r => requestAnimationFrame(r)); } const s = window.stats(); out.push({ z: +z.toFixed(2), fps: s.perf.fps, p95: s.perf.frameMs.p95, cpu: s.perf.cpuMs, inst: s.perf.instances }); }
    return { gl: (() => { const g = document.getElementById('gl').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; })(), out }; });
  console.log('page ' + (level + 1), w + 'x' + h + '@' + dpr, JSON.stringify(res));
  await page.close();
}
await browser.close();
