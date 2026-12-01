import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { driving } from './drive-test.mjs';

const record = process.argv.includes('--record');
const drawn = record || process.argv.includes('--drawn');
const evidence = process.argv.find(arg => arg.startsWith('--evidence='))?.slice(11);
if (record && !evidence) throw new Error('--record requires --evidence and a 1280×720 X11 display.');
const browser = await chromium.launch({ headless: !record, executablePath: process.env.PW_EXE || '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', ...(record ? ['--kiosk'] : [])] });
const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
if (record) {
  const session = await context.newCDPSession(page);
  const { windowId } = await session.send('Browser.getWindowForTarget');
  await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
  await session.detach();
}
const errors = [], external = [];
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
const file = suffix => new URL(`../${suffix ? "dev" : "index"}.html`, import.meta.url).href;
const state = () => page.evaluate(() => window.__snowplow.state);
const height = (x, z) => page.evaluate(([x, z]) => window.__snowplow.height(x, z), [x, z]);
const { step, wait, until } = driving(page, drawn);
const screenshot = async name => {
  if (!evidence) return;
  if (!drawn) await page.evaluate(() => window.__dev.draw());
  return page.screenshot({ path: resolve(evidence, name + '.png') });
};
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hold = async (keys, ms) => {
  for (const key of keys) await page.keyboard.down(key);
  await wait(ms);
  for (const key of keys) await page.keyboard.up(key);
};
const coastToStop = async () => {
  await page.evaluate(windowDrawn => {
    const game = window.__dev;
    for (let i = 0; i < 18 && game.state.speed >= .12; i++) {
      const error = game.fast(20, { draw: windowDrawn });
      if (error) throw new Error(error);
    }
  }, drawn);
  const stopped = (await state()).speed;
  if (drawn) await page.evaluate(() => window.__dev.resume());
  assert.ok(stopped < .12, `Released throttle brings the truck to rest within six simulated seconds: ${stopped}`);
};
let recorder;

async function startRecording(name) {
  if (!record) return;
  recorder = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'warning', '-y', '-probesize', '32M', '-video_size', '1280x720',
    '-framerate', '30', '-f', 'x11grab', '-draw_mouse', '0', '-i', process.env.DISPLAY || ':0',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20', '-threads', '2', '-pix_fmt', 'yuv420p',
    '-movflags', 'faststart', resolve(evidence, name + '.mp4')], { stdio: ['pipe', 'ignore', 'inherit'] });
  await page.waitForTimeout(650);
}

async function stopRecording() {
  if (!recorder) return;
  const child = recorder;
  recorder = null;
  child.stdin.end('q\n');
  const [code] = await once(child, 'exit');
  assert.equal(code, 0, 'ffmpeg recording completed');
}

try {
  await page.goto(file('') + '?at=24');
  await page.waitForFunction(() => document.querySelector('canvas').width > 300);
  assert.equal(await page.getByText(/blade (up|down)|snow dumps/i).count(), 0);
  assert.equal(await page.evaluate(() => window.__snowplow), undefined);
  assert.equal(await page.locator('#gauges b').innerText(), '0/24', 'packed build ignores the QA jump link');
  assert.equal(await page.locator('#bauble-slots i').count(), 24);
  assert.equal(await page.locator('#bauble-slots [data-filled]').count(), 0);
  await page.goto(file('-dev'));
  await page.waitForFunction(() => window.__snowplow?.stats().perf.drawCalls > 0);
  if (!drawn) await step(0);
  const start = await state();
  const fx = Math.sin(start.yaw), fz = Math.cos(start.yaw);
  const x = start.x + fx * 5.3, z = start.z + fz * 5.3;
  const initialDepth = await height(x, z);
  const shoulderX = x + fz * 2.35, shoulderZ = z - fx * 2.35;
  const shoulderBefore = await height(shoulderX, shoulderZ);
  if (drawn) await wait(400);
  await screenshot('01-fresh-yard');
  await startRecording('snowplow-driving');
  await page.evaluate(() => window.__snowplow.resetPerf());
  await page.keyboard.press('KeyE');
  await page.keyboard.down('KeyW');
  await until(() => window.__snowplow.state.speed > 1.3);
  const rolling = await state();
  assert.ok(rolling.speed < 5 && distance(rolling, start) < 1.4, 'truck accelerates rather than snapping to speed');
  await until(start => {
    const { x, z, spray } = window.__snowplow.state;
    return spray > 14 && Math.hypot(x - start.x, z - start.z) > 4.25;
  }, start);
  await screenshot('02-plowing');
  await until(start => {
    const { x, z } = window.__snowplow.state;
    return Math.hypot(x - start.x, z - start.z) > 7;
  }, start);
  const cut = await state();
  assert.ok(cut.removed > 20, 'forward drive removes snow with no blade toggle');
  const cleared = await height(x, z);
  assert.ok(initialDepth > .10 && cleared < .001, `first pass exposes ground: ${initialDepth} → ${cleared}`);
  assert.equal(await height(shoulderX, shoulderZ), shoulderBefore, 'displaced snow does not accumulate on the shoulder');

  await page.keyboard.down('KeyD');
  await until(yaw => {
    const p = window.__snowplow.state;
    return Math.abs(p.yaw - yaw) > .62 && Math.abs(p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) > .16;
  }, cut.yaw, { timeout: 12_000 });
  await wait(100);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('KeyW');
  const corner = await state();
  assert.ok(Math.abs(corner.yaw - cut.yaw) > .58, 'the truck turns while moving');
  assert.ok(cut.direction.every((v, i) => Math.abs(v - corner.direction[i]) < 1e-10), 'camera has a fixed direction');
  await coastToStop();
  await screenshot('03-cleared-bend');
  await step(0);
  await page.keyboard.down('ArrowDown');
  const reversing = await page.evaluate(drawn => {
    const game = window.__dev;
    for (let i = 0; i < 24; i++) {
      const error = game.fast(5, { draw: drawn });
      if (error) throw new Error(error);
      const { vx, vz, yaw } = game.state;
      if (vx * Math.sin(yaw) + vz * Math.cos(yaw) < -1.8) return game.state;
    }
    return null;
  }, drawn);
  await page.keyboard.up('ArrowDown');
  assert.ok(reversing, 'the truck reverses within two simulated seconds');
  await step(13);
  const coasting = await state();
  if (drawn) await page.evaluate(() => window.__dev.resume());
  assert.ok(coasting.speed > .30 && coasting.speed < reversing.speed && distance(coasting, reversing) > .22,
    `released throttle coasts: ${reversing.speed} → ${coasting.speed}, traveled ${distance(coasting, reversing)}`);
  console.log(`Released throttle: ${reversing.speed.toFixed(3)} → ${coasting.speed.toFixed(3)}, traveled ${distance(coasting, reversing).toFixed(3)} in 13 ticks.`);
  await hold(['ArrowUp'], 1550);
  await coastToStop();
  if (drawn) {
    const perf = await page.evaluate(() => window.__snowplow.stats().perf);
    console.log('Wall-clock driving stats().perf:', JSON.stringify(perf));
  }
  await stopRecording();
  assert.ok(await height(x, z) < .001, 'the lane stays clear after driving elsewhere');
  await page.reload();
  await page.waitForFunction(() => window.__snowplow?.state.camera);
  assert.ok(distance(await state(), start) < .01 && Math.abs(await height(x, z) - initialDepth) < .001,
    'reload restores the starting pose and untouched snow');
  assert.equal((await state()).removed, 0);
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log('Offline release, weighted steering, coasting/reverse, fixed camera and snow spray verified; no external requests or browser errors.');
} finally {
  await stopRecording();
  await browser.close();
}
