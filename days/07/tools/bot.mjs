// A light-gun bot that plays the whole route in dev.html (with ?fast=N), aiming at weak points and
// incoming shots from stats().targets. With --phone it plays on a 390x844 touch screen with real touch
// events only: a finger goes down on a target and slides to the next while it holds. Used by the smoke
// test and for balance soaks:
//   node tools/bot.mjs [--fast 3] [--seed 1] [--runs 1] [--slow] [--phone] [--react ms]
//   (--slow: aims sloppily at bodies; --react: real ms between looks, so game-time reaction is react x fast)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export async function playRun(browser, { fast = 3, seed = 1, slow = false, phone = false, react = 0, log = () => {} } = {}) {
  const W = phone ? 390 : 1280, H = phone ? 844 : 720;
  const ctx = await browser.newContext(phone ? { viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: W, height: H } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.stack || e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(resolve('dev.html')).href + `?skip=1&fast=${fast}&seed=${seed}`);
  await page.waitForFunction(() => window.stats && window.stats().mode === 'play');
  const t0 = Date.now(); let down = false, last = '', st;
  // one pointer for both: the mouse, or a single finger through CDP touch events
  const cdp = phone ? await ctx.newCDPSession(page) : null, touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const press = async (x, y) => { if (phone) await touch(down ? 'touchMove' : 'touchStart', x, y); else { await page.mouse.move(x, y); if (!down) await page.mouse.down(); } down = true; };
  const lift = async () => { if (!down) return; if (phone) await touch('touchEnd'); else await page.mouse.up(); down = false; };
  const pick = st => {
    const T = st.targets.filter(t => t.x > 10 && t.x < W - 10 && t.y > 10 && t.y < H - 10);
    if (st.boss && st.boss.weak && st.boss.weak.length && !T.some(t => t.type.startsWith('shot') || t.type === 'orn')) { const w = st.boss.weak.find(Boolean); if (w) return [w[0], w[1]]; }
    const score = t => (t.type.startsWith('shot') ? 0 : t.state === 'leap' || t.state === 'dive' ? 1 : t.state === 'crouch' || t.state === 'tele' || t.state === 'aim' || t.state === 'wind' ? 2 : 3) * 1000 + Math.hypot(t.x - W / 2, t.y - H / 2);
    T.sort((a, b) => score(a) - score(b));
    const t = T[0]; if (!t) return null;
    return t.weak && !slow ? t.weak : [t.x, t.y];
  };
  while (Date.now() - t0 < 420000) {
    st = await page.evaluate(() => window.stats());
    if (st.section !== last) { last = st.section; log(`  ${((Date.now() - t0) / 1000).toFixed(0)}s ${st.section} score ${st.score} hearts ${st.hearts}`); }
    if (st.mode === 'cont') { await lift(); await (phone ? page.tap('#contB') : page.click('#contB')); continue; }
    if (st.mode === 'results') break;
    const a = pick(st), j = slow ? 30 : 0;
    if (a) await press(Math.max(1, Math.min(W - 1, a[0] + (Math.random() - 0.5) * j)), Math.max(1, Math.min(H - 1, a[1] + (Math.random() - 0.5) * j)));
    else await lift();
    await page.waitForTimeout(react || (slow ? 90 : 35));
  }
  st = await page.evaluate(() => window.stats());
  const res = { phone, done: st.mode === 'results', secs: Math.round((Date.now() - t0) / 1000), score: st.score, taken: st.taken, hurtBy: st.hurtBy, stall: st.stall, continues: st.continues, acc: Math.round(100 * st.hit / Math.max(1, st.fired)), kills: st.kills, weak: st.weakHits, specials: st.specials, rank: st.results && st.results.rank, errors };
  await ctx.close(); return res;
}
if (process.argv[1] && process.argv[1].endsWith('bot.mjs')) {
  const a = process.argv.slice(2), arg = (k, d) => a.includes(k) ? a[a.indexOf(k) + 1] : d;
  const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
  const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const browser = await chromium.launch({ executablePath: exe, args: gpu });
  for (let i = 0; i < +arg('--runs', 1); i++) console.log(JSON.stringify(await playRun(browser, { fast: +arg('--fast', 3), seed: +arg('--seed', 1) + i, slow: a.includes('--slow'), phone: a.includes('--phone'), react: +arg('--react', 0), log: console.log })));
  await browser.close();
}
