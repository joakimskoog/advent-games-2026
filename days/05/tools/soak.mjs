// Gameplay soak (the QA bot): plays whole nights in the real page at high speed with a bot that builds like a
// sensible player, through every wave, the Krampus float, midnight and the payoff to the end card, then Play again.
// Watches for console errors, stuck states and slow frames; screenshots at waves 3, 6 and 10 and at the end.
// Usage: node tools/soak.mjs [--speed 6] [--nights 1] [--out shots/soak]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), arg = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const speed = +arg('--speed', 6), nights = +arg('--nights', 1), out = resolve(arg('--out', 'shots/soak')); mkdirSync(out, { recursive: true });
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const [label, opts] of [['1280x720', { viewport: { width: 1280, height: 720 } }], ['390x844', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.stack || e.message));
  await page.goto(pathToFileURL(resolve('dev.html')).href + `?prep=4&speed=${speed}`);
  await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  await page.click('#go');
  for (let n = 0; n < nights; n++) {
    // the bot: towers on the pads that cover the most road, a mix, then upgrades, whenever it can pay
    await page.evaluate(() => {
      const G0 = () => dev.G(), rank = [3, 5, 4, 0, 6, 2, 7, 1];
      const plan = [['b', rank[0], 'nut'], ['b', rank[1], 'gram'], ['b', rank[2], 'mint'], ['b', rank[3], 'bell'], ['u', rank[0]], ['b', rank[4], 'nut'], ['u', rank[2]], ['b', rank[5], 'gram'],
        ['u', rank[1]], ['b', rank[6], 'mint'], ['u', rank[3]], ['b', rank[7], 'nut'], ['u', rank[4]], ['u', rank[5]], ['u', rank[6]], ['u', rank[7]]];
      let i = 0; clearInterval(window.__bot);
      window.__bot = setInterval(() => { const G = G0(); while (i < plan.length) { const [k, p, t] = plan[i]; if (k === 'b' ? dev.build(p, t) : dev.upgrade(p)) i++; else break; } }, 100);
    });
    const shots = new Set(), t0 = Date.now(); let st, worst = 0, lastWave = 0, lastChange = Date.now(), bossSeen = false;
    while (Date.now() - t0 < 900000 / speed + 60000) {
      await wait(500); st = await page.evaluate(() => stats());
      worst = Math.max(worst, st.perf.cpuMs.p95);
      if (st.kinds && st.kinds.float) bossSeen = true;
      if (st.wave !== lastWave) { lastWave = st.wave; lastChange = Date.now(); }
      for (const w of [3, 6, 10]) if (st.wave === w && !shots.has(w) && st.enemies > 6) { shots.add(w); await page.screenshot({ path: `${out}/${label}-night${n + 1}-wave${w}.png` }); }
      if (st.mode === 'end') break;
      if (Date.now() - lastChange > 240000 / speed + 30000 && st.mode === 'play') { ok(false, `${label}: stuck in wave ${st.wave} (${st.enemies} enemies)`); break; }
    }
    ok(st.mode === 'end' && st.over, `${label} night ${n + 1}: reached midnight and the end card (${((Date.now() - t0) / 1000).toFixed(0)} s at ${speed}x)`);
    ok(bossSeen, `${label} night ${n + 1}: the Krampus float came`);
    ok(st.home >= 4, `${label} night ${n + 1}: the bot saved ${st.home} of 8 presents (${st.kills} pops, ${st.lost} lost, ${st.saves} saved from thieves)`);
    ok(worst < 12, `${label} night ${n + 1}: worst CPU p95 ${worst} ms a frame (at ${speed}x the simulation does ${speed} times the work)`);
    await page.screenshot({ path: `${out}/${label}-night${n + 1}-end.png` });
    await page.evaluate(() => clearInterval(window.__bot));
    await page.click('#again'); await wait(400); st = await page.evaluate(() => stats());
    ok(st.mode === 'play' && st.wave === 0 && st.home === 8 && st.towers.length === 0, `${label}: Play again starts a fresh night`);
  }
  ok(errors.length === 0, `${label}: no console errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}
console.log(`\n${fails ? fails + ' FAILED' : 'all passed'}`);
await browser.close();
process.exit(fails ? 1 : 0);
