// Browser smoke: start card, one-button jump on keyboard and touch, a full bot run to the village, screenshots and stats().perf.
// Usage: node tools/smoke.mjs [index.html|url] [--out shots]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--')) || 'index.html';
const out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : 'shots'); mkdirSync(out, { recursive: true });
const base = /^(https?|file):/.test(file) ? file : pathToFileURL(resolve(file)).href;
const browser = await chromium.launch({ executablePath: process.env.PW_EXE, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
async function open(ctxOpts, q) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errors = [], external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (base.startsWith('file:') && /^https?:/.test(r.url())) external.push(r.url()); });
  await page.goto(base + q); await page.waitForFunction(() => window.stats && window.stats().perf.tris > 0);
  return { ctx, page, errors, external };
}
const S = page => page.evaluate(() => window.stats());
// desktop: card, space to start, space to jump, bot run to the end
{
  const { ctx, page, errors, external } = await open({ viewport: { width: 1280, height: 720 } }, '?bot=1&ff=4');
  ok(await page.title() === "Day 2: It's All Downhill From Here", 'page title');
  ok((await page.textContent('#card h1')) === "It's All Downhill From Here" && /Space to jump/.test(await page.textContent('#ctl')), 'start card shows title and controls');
  await page.screenshot({ path: `${out}/desktop-start.png` });
  await page.evaluate(() => {
    const toast = document.getElementById('toast');
    const welcome = new MutationObserver(() => {
      if (toast.textContent !== 'Welcome to the village!') return;
      const style = getComputedStyle(toast);
      window.welcomeReadable = style.opacity === '1' && style.backgroundColor !== 'rgba(0, 0, 0, 0)';
      welcome.disconnect();
    });
    welcome.observe(toast, { childList: true });
  });
  await page.keyboard.press('Space'); await page.waitForTimeout(300);
  ok((await S(page)).mode === 'play', 'Space starts the ride');
  await page.waitForFunction(() => !window.stats().grounded, null, { timeout: 15000 }); await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/desktop-air.png` });
  await page.waitForFunction(() => window.stats().x > 1500, null, { timeout: 60000 }); await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/desktop-village.png` });
  await page.waitForFunction(() => { const c = window.game.celebration; return c?.finaleAt != null && c.age - c.finaleAt > .76; }, null, { timeout: 30000 });
  ok(await page.evaluate(() => window.welcomeReadable), 'village welcome is opaque and backed immediately');
  await page.screenshot({ path: `${out}/desktop-celebration.png` });
  await page.waitForFunction(() => window.stats().mode === 'done', null, { timeout: 30000 }); await page.waitForTimeout(700);
  const st = await S(page); ok(st.presents >= 8 && st.falls === 0 && st.caught > 0, `bot reaches the village with ${st.presents} presents, ${st.caught} caught (${JSON.stringify(st.landings)})`);
  ok(st.delivered === st.presents, `desktop hands out all ${st.delivered} carried presents before results`);
  await page.screenshot({ path: `${out}/desktop-done.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); ok(external.length === 0, 'no network requests from file://');
  console.log('perf desktop', JSON.stringify(st.perf)); await ctx.close();
}
// phone: iPhone-sized touch viewport, tap to start, tap to jump
{
  const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, '');
  ok(/Tap anywhere to jump/.test(await page.textContent('#ctl')), 'touch controls text');
  const box = await page.locator('#go').boundingBox(); ok(box.height >= 44, `start button is large (${box.height.toFixed(0)} px)`);
  await page.screenshot({ path: `${out}/phone-start.png` });
  await page.tap('#go'); await page.waitForTimeout(1500);
  ok((await S(page)).mode === 'play', 'tap starts the ride');
  await page.touchscreen.tap(200, 500); await page.waitForTimeout(350);
  const st = await S(page); ok(st.jumps === 1, 'tap anywhere jumps');
  await page.screenshot({ path: `${out}/phone-air.png` });
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/phone-landscape.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '?x=1630&ff=4');
  await page.tap('#go');
  await page.waitForFunction(() => { const c = window.game.celebration; return c?.delivered >= 2 && c.finaleAt === null; }, null, { timeout: 30000 });
  await page.screenshot({ path: `${out}/phone-celebration.png` });
  await page.waitForFunction(() => window.stats().mode === 'done', null, { timeout: 30000 });
  const end = await S(page); ok(end.delivered > 0 && end.delivered === end.presents, `phone hands out all ${end.delivered} carried presents before results`);
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  console.log('perf phone', JSON.stringify((await S(page)).perf)); await ctx.close();
}
await browser.close();
if (fails) { console.log(`${fails} failing`); process.exit(1); } else console.log('smoke passes');
