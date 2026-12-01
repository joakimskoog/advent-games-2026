#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { gameplayPlan } from './gameplay-selection.mjs';

const [file, ...args] = process.argv.slice(2);
const has = name => args.includes('--' + name);
const opt = (name, fallback) => has(name) ? args[args.indexOf('--' + name) + 1] : fallback;
if (!file || file.startsWith('--')) {
  console.error('Usage: node tools/smoke.mjs <dev.html|index.html|url> [--level 1 --complete] [--soak 1,1,1,1] [--policy json] [--shots-at ids] [--release [--wait 20]] [--gameplay [--changed-from ref [--repeat-changed] | --gameplay-runs 3]]');
  process.exit(2);
}
const url = /^(https?|file):/.test(file) ? file : pathToFileURL(resolve(file)).href;
const out = resolve(opt('out', 'shots'));
const release = has('release'), complete = has('complete');
const gameplay = has('gameplay'), changedFrom = opt('changed-from');
const repeatChanged = has('repeat-changed'), gameplayRuns = Number(opt('gameplay-runs', 1));
assert.ok(!has('changed-from') || (gameplay && changedFrom && !changedFrom.startsWith('-')), '--changed-from requires --gameplay and a git ref');
assert.ok(!repeatChanged || changedFrom, '--repeat-changed requires --changed-from');
assert.ok(!has('gameplay-runs') || (gameplay && !changedFrom && [1, 3].includes(gameplayRuns)),
  '--gameplay-runs requires full --gameplay and accepts 1 or 3');
const files = args => execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
const selection = gameplay && gameplayPlan(changedFrom ? [
  ...files(['diff', '--relative', '--name-only', '--no-renames', '-z', changedFrom, '--']),
  ...files(['ls-files', '--others', '--exclude-standard', '-z'])
] : null, { repeatChanged, runs: gameplayRuns });
const policy = JSON.parse(opt('policy', '{}'));
const levels = has('soak') ? opt('soak').split(',').map(Number) : [Number(opt('level', complete ? 1 : 0))];
const scenarios = ['plow', 'ramp', 'delivery', 'festival'];
const shotsAt = opt('shots-at', '').split(',').filter(Boolean);
const maxTicks = Math.ceil(Number(opt('max-seconds', 30)) * 60), ticks = Number(opt('ticks', 600));
const [width, height] = opt('size', '1280x720').split('x').map(Number);
await mkdir(out, { recursive: true });
const channel = process.env.PW_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome');
const browser = await chromium.launch({
  executablePath: process.env.PW_EXE,
  channel: process.env.PW_EXE || channel === 'chromium' ? undefined : channel,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']
});
const page = await browser.newPage({ viewport: { width, height }, offline: url.startsWith('file:') });
if (release) await page.addInitScript(() => {
  const gl = WebGL2RenderingContext.prototype;
  for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = gl[method];
    gl[method] = function (...args) {
      const result = draw.apply(this, args);
      if (this.canvas.id === 'yard') window.__smokeFirstFrame = true;
      return result;
    };
  }
});
const report = { url, release, policy, runs: [], consoleErrors: [], external: [] };
page.on('console', msg => { if (msg.type() === 'error') report.consoleErrors.push(msg.text()); });
page.on('pageerror', error => report.consoleErrors.push(error.message));
page.on('request', request => { if (url.startsWith('file:') && /^https?:/.test(request.url())) report.external.push(request.url()); });
const stats = () => page.evaluate(() => window.__dev.stats());
const fast = n => page.evaluate(n => window.__dev.fast(n), n);
const shot = async name => {
  const path = resolve(out, name + '.png');
  const frame = await page.screenshot({ path });
  const opaqueColors = await page.evaluate(async png => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const thumbnail = document.createElement('canvas');
    thumbnail.width = thumbnail.height = 16;
    const ctx = thumbnail.getContext('2d');
    ctx.drawImage(img, img.width * .25, img.height * .25, img.width * .5, img.height * .5, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    const colors = new Set();
    for (let i = 0; i < data.length; i += 4) colors.add(data[i] * 65536 + data[i + 1] * 256 + data[i + 2]);
    return colors.size;
  }, frame.toString('base64'));
  assert.ok(opaqueColors > 12, 'the driving view is not blank');
  return path;
};
try {
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('#yard')?.width > 300 || document.querySelector('#fatal')?.textContent);
  assert.equal(await page.locator('#fatal').textContent(), '');
  if (release) {
    await page.waitForFunction(() => window.__smokeFirstFrame || document.querySelector('#fatal')?.textContent);
    if (has('wait')) await page.waitForTimeout(Number(opt('wait')) * 1000);
    assert.equal(await page.locator('#fatal').textContent(), '');
    assert.equal(await page.evaluate(() => !!(window.__dev || window.__snowplow)), false, 'dev hooks must not ship');
    report.runs.push({ shots: [await shot('release')] });
  } else {
    await page.waitForFunction(() => window.__dev?.bot && window.__dev.stats().perf.drawCalls > 0);
    if (has('context-loss')) {
      const before = await stats();
      await page.evaluate(() => { window.__dev.fast(0); return window.__dev.loseContext(); });
      assert.equal(await fast(0), null);
      const after = await stats();
      assert.equal(after.perf.drawCalls, before.perf.drawCalls);
      report.contextRestored = await shot('context-restored');
      await page.evaluate(() => window.__dev.script({ throttle: 1 }));
      assert.equal(await fast(30), null);
      assert.ok((await stats()).truck.speed > 1, 'scripted input drives the actual truck');
      await page.evaluate(() => window.__dev.script({ throttle: 0 }));
      assert.equal(await fast(120), null);
      assert.ok((await stats()).truck.speed < .12, 'released throttle stops the actual truck');
      await page.evaluate(() => window.__dev.script(null));
    }
    for (const [index, level] of levels.entries()) {
      const scenario = policy.scenario || (has('soak') ? scenarios[index % scenarios.length] : 'plow');
      if (level) await page.evaluate(({ level, policy }) => window.__dev.go(level, { policy }), { level, policy: { ...policy, scenario } });
      let state = await stats(), advanced = 0;
      const shots = [], captured = new Set();
      const capture = async () => {
        if (shotsAt.includes(state.goal) && !captured.has(state.goal)) {
          captured.add(state.goal);
          shots.push(await shot(`${index + 1}-${scenario}-${state.goal}`));
        }
      };
      await capture();
      const total = complete ? maxTicks : ticks;
      const nShots = Number(opt('shots', 1));
      while (advanced < total && (!complete || !state.complete)) {
        const interval = complete ? 6 : Math.ceil(total / Math.max(1, nShots));
        const n = Math.min(interval, total - advanced, 3600);
        assert.equal(await fast(n), null);
        advanced += n;
        state = await stats();
        await capture();
        if (!complete && nShots > 1) shots.push(await shot(`${index + 1}-${advanced}`));
      }
      if (complete) assert.ok(state.complete, `STALL ${scenario}: ${state.goal} after ${advanced} ticks`);
      assert.deepEqual(state.errors, []);
      if (shots.length === 0) shots.push(await shot(`${index + 1}-${level ? scenario : 'boot'}`));
      report.runs.push({ level, scenario, advanced, stats: state, shots });
    }
  }
  assert.deepEqual(report.consoleErrors, []);
  assert.deepEqual(report.external, []);
} catch (error) {
  report.failure = String(error.stack || error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
if (gameplay && !process.exitCode) {
  assert.equal(url, pathToFileURL(resolve('dev.html')).href, '--gameplay uses the root dev.html/index.html builds');
  report.gameplaySelection = selection;
  for (const { suite, runs } of selection) {
    const runSuite = evidence => {
      const started = performance.now();
      const run = spawnSync(process.execPath, [new URL(suite + '.mjs', import.meta.url).pathname,
        ...(evidence ? ['--evidence=' + out] : [])], { encoding: 'utf8' });
      return { status: run.status, stdout: run.stdout, stderr: run.stderr,
        ...(run.error && { error: String(run.error) }), seconds: (performance.now() - started) / 1000 };
    };
    const attempts = [];
    for (let i = 0; i < runs; i++) {
      const result = runSuite(i === 0);
      attempts.push(result);
      if (result.status !== 0) {
        attempts.push({ ...runSuite(false), retry: true });
        process.exitCode = 1;
        break;
      }
    }
    report[suite] = { ...attempts[0], status: attempts.some(run => run.status !== 0) ? 1 : 0, attempts };
  }
}
console.log(JSON.stringify(report, null, 2));
