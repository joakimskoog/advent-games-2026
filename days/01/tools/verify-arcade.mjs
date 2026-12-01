import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { driving } from './drive-test.mjs';

const evidence = process.argv.find(arg => arg.startsWith('--evidence='))?.slice(11);
const record = process.argv.includes('--record');
const drawn = record || process.argv.includes('--drawn');
const audioSource = process.argv.find(arg => arg.startsWith('--audio-source='))?.slice(15);
if (record && !evidence) throw new Error('--record requires --evidence and a 1280×720 X11 display.');
const browser = await chromium.launch({ headless: !record, executablePath: process.env.PW_EXE || '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const context = await browser.newContext({ offline: true, viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const errors = [], external = [];
function monitor(p) {
  p.on('pageerror', error => errors.push(error.message));
  p.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  p.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
}
monitor(page);
const url = new URL('../dev.html', import.meta.url).href;
const state = () => page.evaluate(() => window.__snowplow.state);
const arcade = () => page.evaluate(() => window.__snowplow.arcade);
const { step, wait, until } = driving(page, drawn);
const screenshot = async name => {
  if (!evidence) return;
  if (!drawn) await page.evaluate(() => window.__dev.draw());
  return page.screenshot({ path: resolve(evidence, name + '.png') });
};

let recorder;

async function begin(name) {
  if (!record) return;
  recorder = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'warning', '-y', '-probesize', '32M',
    '-video_size', '1280x720', '-framerate', '30', '-f', 'x11grab', '-draw_mouse', '0', '-i', process.env.DISPLAY || ':0',
    ...(audioSource ? ['-f', 'pulse', '-i', audioSource, '-c:a', 'aac'] : []),
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '20', '-threads', '2', '-pix_fmt', 'yuv420p',
    '-movflags', 'faststart', resolve(evidence, name + '.mp4')], { stdio: ['pipe', 'ignore', 'inherit'] });
  await page.waitForTimeout(650);
}

async function end() {
  if (!recorder) return;
  const child = recorder;
  recorder = null;
  child.stdin.end('q\n');
  assert.equal((await once(child, 'exit'))[0], 0, 'recording completed');
}

async function coastToStop() {
  await until(() => window.__snowplow.state.speed < .12, null, { timeout: 15_000 });
}

async function stage(pose) {
  await page.evaluate(pose => window.__dev.stage(pose), pose);
  if (!drawn) await step(0);
}

try {
  if (record) {
    const session = await context.newCDPSession(page);
    const { windowId } = await session.send('Browser.getWindowForTarget');
    await session.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
    await session.detach();
  }
  await page.goto(url);
  await page.waitForFunction(() => window.__snowplow?.state.camera);
  if (record) await page.waitForTimeout(3200);
  assert.equal(await page.locator('canvas').count(), 1, 'no screen-space aurora canvas remains');
  assert.equal((await arcade()).tokens.length, 24);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0, 'Escape does not open a pause menu');
  const song = page.locator('#now-playing');
  assert.ok(await song.isHidden(), 'music waits for an interaction');
  await page.locator('canvas').click();
  await song.waitFor({ state: 'visible' });
  await page.waitForFunction(() => {
    const music = window.__snowplow.music;
    return music?.active && music.notes > 0 && music.level > .001;
  }, null, { timeout: 20_000, polling: 20 });
  assert.equal(await song.textContent(), 'Silent Night');
  const label = await song.boundingBox();
  assert.ok(label.x > 0 && label.y > 0 && label.x + label.width <= 1280 && label.height < 34);
  await screenshot('now-playing');
  if (!drawn) await step(0);
  await begin('01-bauble');
  await page.evaluate(() => window.__snowplow.resetPerf());
  await page.keyboard.down('KeyW');
  await until(() => window.__snowplow.arcade.active.some(t => t.y > .92));
  await screenshot('01-bauble-pop');
  await until(() => window.__snowplow.arcade.revealing);
  const revealStart = await page.evaluate(() => window.__dev.stats().simTime);
  const reveal = page.getByText('Bauble 1 of 24', { exact: true });
  assert.ok(await reveal.isVisible());
  const moving = await state();
  await wait(140);
  const during = await state();
  assert.ok(Math.hypot(during.x - moving.x, during.z - moving.z) > .1 && await reveal.isVisible(),
    'the truck keeps driving during the ornament reveal');
  await screenshot('02-bauble-reveal');
  await until(() => !window.__snowplow.arcade.revealing);
  if (!drawn) {
    const revealSeconds = await page.evaluate(() => window.__dev.stats().simTime) - revealStart;
    assert.ok(Math.abs(revealSeconds - .8625) < 1 / 60, `Pickup reveal duration: ${revealSeconds} s`);
    console.log(`Pickup reveal: ${(revealSeconds * 1000).toFixed(1)} ms at 60 Hz; truck kept driving.`);
  }
  assert.ok(await reveal.isHidden());
  await page.keyboard.up('KeyW');
  await coastToStop();
  assert.equal((await arcade()).baubles, 1, 'the first bauble reaches a slot');
  assert.equal(await page.locator('#bauble-slots [data-filled]').count(), 1);
  assert.equal(await page.locator('#gauges b').innerText(), '1/24');
  await screenshot('slots-partly-filled');
  const firstPerf = await page.evaluate(() => window.__snowplow.perf);
  await end();
  await page.locator('header').waitFor({ state: 'hidden', timeout: 6_000 });

  const approach = await page.evaluate(() => {
    const { breakables, blocked } = window.__snowplow;
    for (const pine of breakables.filter(prop => prop.kind === 'pine' && prop.height >= 4 && !prop.smashed)
      .sort((a, b) => Math.abs(Math.hypot(a.x, a.z) - 22) - Math.abs(Math.hypot(b.x, b.z) - 22))) {
      for (let i = 0; i < 8; i++) {
        const yaw = i * Math.PI / 4, fx = Math.sin(yaw), fz = Math.cos(yaw);
        const pose = { x: pine.x - fx * 3.2, z: pine.z - fz * 3.2, yaw };
        const hits = d => blocked(pose.x + fx * d, pose.z + fz * d, yaw);
        if (!hits(0) && !hits(1) && hits(2)) {
          return { pose, fx, fz, pine };
        }
      }
    }
  });
  assert.ok(approach, 'a stock blade has an open approach to a large pine');
  await stage(approach.pose);
  await begin('05-wide-blade-tree');
  await screenshot('large-pine-before-impact');
  await page.keyboard.down('KeyW');
  await until(({ x, z }) => window.__dev.breakables.some(prop => prop.x === x && prop.z === z && prop.smashed),
    approach.pine, { timeout: 4500 });
  await screenshot('smashed-large-pine');
  await until(({ pose, fx, fz }) => {
    const p = window.__snowplow.state;
    return (p.x - pose.x) * fx + (p.z - pose.z) * fz > 3.2;
  }, approach, { timeout: 4500 });
  await screenshot('08-wide-blade-past-tree');
  await page.keyboard.up('KeyW');
  await coastToStop();
  await end();
  const edge = await page.evaluate(() => {
    const yaw = Math.PI / 2;
    const x = window.__snowplow.yardSize - 6.5;
    for (const z of [0, 4, -4, 8, -8, 12, -12, 16, -16]) {
      if ([0, .5, 1, 1.5].every(d => !window.__snowplow.blocked(x + d, z, yaw))) return { x, z, yaw };
    }
  });
  assert.ok(edge, 'the yard edge is reachable with the stock truck');
  await stage(edge);
  await page.keyboard.down('KeyW');
  await until(() => window.__snowplow.state.nudged > 0, null, { timeout: 5500 });
  await until(z => Math.abs(window.__snowplow.state.z - z) > .45, edge.z);
  await screenshot('09-aurora-shore');
  assert.ok(await page.evaluate(z => window.__snowplow.blocked(window.__snowplow.shoreEdge(z) + .5, z, Math.PI / 2), edge.z),
    'the sea is impassable');
  await page.keyboard.up('KeyW');
  await coastToStop();
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const lane = await page.evaluate(([sx, sz]) => {
      const yaw = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      for (const offset of [12, 15, 18, 20, 22, 24, 26, 28, 30]) for (const start of [11, 14, 17, 20]) {
        const x = sx * start, z = sz * offset;
        if (Array.from({ length: 15 }, (_, i) => i * .5).every(d => !window.__snowplow.blocked(x + sx * d, z, yaw))) {
          return { x, z, yaw };
        }
      }
    }, [sx, sz]);
    assert.ok(lane, `a stock lane is open in quadrant ${sx},${sz}`);
    await stage(lane);
    await page.keyboard.down('KeyW');
    const crossed = await page.evaluate(({ x, drawn }) => {
      const game = window.__dev;
      for (let i = 0; i < 20; i++) {
        const error = game.fast(15, { draw: drawn });
        if (error) throw new Error(error);
        if (Math.abs(game.state.x - x) > 6) return true;
      }
      return false;
    }, { x: lane.x, drawn });
    await page.keyboard.up('KeyW');
    if (drawn) await page.evaluate(() => window.__dev.resume());
    assert.ok(crossed, `the stock truck crosses quadrant ${sx},${sz} within five simulated seconds`);
    await coastToStop();
  }
  const filledLane = await page.evaluate(() => {
    const game = window.__snowplow;
    return [-18,-16,-14,0,1,15,17,20,24].find(x => game.height(x,12) > .19 &&
      Array.from({ length: 23 }, (_, i) => 7 + i * .5).every(z => !game.blocked(x,z,0)));
  });
  assert.notEqual(filledLane, undefined, 'normal snow and an open lane replace the channel');
  await stage({ x: filledLane, z: 7, yaw: 0 });
  await page.evaluate(() => window.__snowplow.resetPerf());
  await page.keyboard.down('KeyW');
  await until(() => window.__snowplow.state.z > 15.6, null, { timeout: 6500 });
  await page.keyboard.up('KeyW');
  await coastToStop();
  const crossPerf = await page.evaluate(() => window.__snowplow.perf);
  assert.ok(await page.evaluate(x => window.__snowplow.height(x,12) < .001,filledLane), 'the former channel plows clean in one pass');
  await screenshot('10-plowed-field');
  const ramps = await page.evaluate(() => window.__snowplow.jumpRamps);
  assert.equal(ramps.length,4);
  assert.ok(ramps.every((r,i) => r.height >= [2.10,2.40,1.65,2.18][i] && r.half === [3.20,3.55,2.70,4.35][i]));
  assert.ok(await page.evaluate(ramps => ramps.every(ramp =>
    Array.from({ length: 24 }, (_,i) => ramp.z - ramp.run - 3.4 + i * .5)
      .every(z => !window.__snowplow.blocked(ramp.x,z,0))),ramps), 'all four marked ramps have clear run-ups');
  const [ramp] = ramps;
  await stage({ x: ramp.x, z: ramp.z - ramp.run - 3.4, yaw: 0 });
  await screenshot('11-lantern-ramp');
  await begin('07-snow-ramp');
  await page.keyboard.down('KeyW');
  await until(() => window.__snowplow.state.exhaust >= 3);
  await screenshot('11-tailpipe-puffs');
  await until(() => window.__snowplow.state.air && window.__snowplow.state.bed > 2.5);
  await screenshot('11-airborne');
  await until(() => !window.__snowplow.state.air);
  await page.keyboard.up('KeyW');
  await coastToStop();
  await end();
  for (const ramp of ramps.slice(1)) {
    await stage({ x: ramp.x, z: ramp.z - ramp.run - 3.4, yaw: 0 });
    await page.keyboard.down('KeyW');
    await until(({ z }) => window.__snowplow.state.air && window.__snowplow.state.z >= z,ramp,{ timeout: 8000 });
    await until(() => !window.__snowplow.state.air);
    await page.keyboard.up('KeyW');
    await coastToStop();
  }
  await step(0);
  for (const kind of ['fence', 'lamp', 'bench', 'pine', 'utility pole']) {
    const fixture = await page.evaluate(kind => {
      const { breakables, blocked } = window.__dev;
      for (const prop of breakables.filter(p => p.kind === kind && !p.smashed && (kind !== 'pine' || p.height < 4))) {
        for (let i = 0; i < 8; i++) {
          const yaw = i * Math.PI / 4;
          const pose = { x: prop.x - Math.sin(yaw) * 3.2, z: prop.z - Math.cos(yaw) * 3.2, yaw };
          if (!blocked(pose.x, pose.z, yaw)) return { prop, pose };
        }
      }
    }, kind);
    assert.ok(fixture, `clear approach to ${kind}`);
    await stage(fixture.pose);
    const impact = await page.evaluate(({ prop, pose, drawn }) => {
      const game = window.__dev;
      const smashed = () => game.breakables.find(o => o.x === prop.x && o.z === prop.z).smashed;
      game.script({ throttle: 1 });
      let hit = false;
      for (let i = 0; i < 85 && !hit; i++) {
        const error = game.fast(1, { draw: drawn });
        if (error) throw new Error(error);
        hit = smashed();
      }
      game.script(null);
      if (drawn) game.resume();
      return hit && game.state.speed > 1 && game.state.yaw === pose.yaw;
    }, { ...fixture, drawn });
    assert.ok(impact, `truck smashes a ${kind} while driving through it`);
    if (kind === 'fence' || kind === 'lamp') await screenshot(`smashed-${kind}`);
  }
  assert.ok(await page.evaluate(() => {
    const game = window.__dev, { x, z } = game.treeSpot;
    return game.blocked(x, z, 0) && game.blocked(-10.4, 2.6, 0);
  }), 'the Christmas tree and houses remain solid');
  assert.ok(await page.evaluate(() => !window.__dev.blocked(17, -2.55, 0)),
    'the former garage side wall no longer blocks the truck');
  await page.reload();
  await page.waitForFunction(() => window.__dev?.state.camera);
  assert.ok(await song.isHidden(), 'reload waits for another sound-unlocking gesture');
  assert.ok(await page.evaluate(() => window.__dev.breakables.every(prop => !prop.smashed)), 'reload restores smashed props');
  assert.equal((await arcade()).baubles, 0, 'reload clears progress');
  assert.equal(await page.locator('#bauble-slots [data-filled]').count(), 0);
  await stage({ x: 25.5, z: 1.5, yaw: Math.PI / 2 });
  await page.keyboard.down('KeyW');
  await until(() => window.__snowplow.state.x > 29.15,null,{ timeout: 5000 });
  await page.keyboard.up('KeyW');
  await coastToStop();
  assert.ok(await page.evaluate(() => window.__snowplow.height(28.2,1.5) < .001), 'shore boardwalk plows down to wood');
  await screenshot('14-plowed-gravel-and-boardwalk');
  await stage({ x: 30.65, z: 8.15, yaw: Math.PI / 2 });
  await page.locator('canvas').click();
  const [life, moved] = await page.evaluate(drawn => {
    const game = window.__dev;
    const before = game.coastLife;
    const error = game.fast(120, { draw: drawn });
    if (error) throw new Error(error);
    const after = game.coastLife;
    if (drawn) game.resume();
    return [before, after];
  }, drawn);
  assert.equal(life.boats.length,6);
  assert.equal(life.gulls.length,15);
  assert.equal(life.seals,3);
  assert.equal(life.buoys,5);
  // The gull call uses the real audio context.
  if (!drawn) await page.evaluate(() => window.__dev.resume());
  await page.waitForFunction(() => window.__snowplow.coastLife.gullCalls > 0, null, { timeout: 6500 });
  assert.ok(moved.boats.every((boat,i) => Math.hypot(boat[0] - life.boats[i][0],boat[2] - life.boats[i][2]) > .1), 'all six boats move');
  assert.ok(moved.gulls.slice(0,life.flying).every((gull,i) => Math.hypot(gull[0] - life.gulls[i][0],gull[2] - life.gulls[i][2]) > .3), 'gulls glide on multiple shores');
  assert.ok(moved.beam > life.beam,'lighthouse beam sweeps');
  await screenshot('13-fishing-boats-and-gulls');
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log('Bauble reached its slot; the start card faded after driving.');
  if (drawn) console.log(`Arcade drive: ${firstPerf.fps.toFixed(1)} fps; p95 frame interval ${firstPerf.p95.toFixed(1)} ms.`);
  console.log('Verified six boats, distributed gull flocks, seals, buoys and a rotating lighthouse, plus bauble slots and fresh reload; no network requests or browser errors.');
  if (drawn) console.log(`Stock drive across the filled channel: ${crossPerf.fps.toFixed(1)} fps; p95 frame interval ${crossPerf.p95.toFixed(1)} ms.`);
  console.log('The former channel plowed clean in one pass.');
  console.log('The first carol played after a gesture and the desktop now-playing label fit.');
  console.log('Fences, lamps, benches, utility poles and both pine sizes smashed on impact; the Christmas tree and houses stayed solid. The former garage site is open.');
  console.log('Stock blade: drove through a large pine, nudged free at the yard edge and crossed all four quadrants with keyboard input.');
  console.log('Four marked ramps launched the truck and landed under gravity; acceleration emitted exhaust puffs.');
  console.log('The coast blocked the truck and kept it on the island.');
} finally {
  await end();
  await browser.close();
}
