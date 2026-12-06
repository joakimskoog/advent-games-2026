// Dev screenshots for eyeballing art and timing: node tools/peek.mjs <outdir> <name>=<dev query>@<WxH>[:ms1,ms2,...][!Key] ...
// e.g. node tools/peek.mjs shots/peek pay=at=near@390x844:1300,5500!ArrowLeft   (EVAL="js" prints a value from the page)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const [out, ...jobs] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const dev = pathToFileURL(resolve('dev.html')).href;
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--autoplay-policy=no-user-gesture-required'] });
for (const job of jobs) {
  const m = job.match(/^(\w+)=([^@]*)@(\d+)x(\d+)(?::([\d,]+))?(?:!(\w+))?$/);
  const [, name, q, w, h, waits = '600', key] = m, mobile = +w < 1000;
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: mobile ? 3 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage(); page.on('pageerror', e => console.log('ERR', e.message)); page.on('console', m => m.type() === 'error' && console.log('CONSOLE', m.text()));
  await page.goto(dev + '?' + q); await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  await page.waitForTimeout(300);
  if (key) await page.keyboard.press(key);
  let last = 0;
  for (const [i, ms] of waits.split(',').map(Number).entries()) { await page.waitForTimeout(ms - last); last = ms; await page.screenshot({ path: `${out}/${name}-${i}.png` }); }
  console.log(name, JSON.stringify((await page.evaluate(() => stats())).tree));
  if (process.env.EVAL) console.log(await page.evaluate(process.env.EVAL));
  await ctx.close();
}
await browser.close();
