import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { gameplayPlan } from './gameplay-selection.mjs';

assert.deepEqual(gameplayPlan([]), []);
assert.deepEqual(gameplayPlan(['PROGRESS.md', 'art/landscape.png'], { repeatChanged: true }), []);
assert.deepEqual(gameplayPlan(['tools/verify-arcade.mjs'], { repeatChanged: true }), [{ suite: 'verify-arcade', runs: 5 }]);
assert.deepEqual(gameplayPlan(['tools/drive-test.mjs', 'src/16_game.js'], { repeatChanged: true }), [
  { suite: 'verify', runs: 5 }, { suite: 'verify-arcade', runs: 5 }, { suite: 'verify-progression', runs: 1 }
]);
assert.deepEqual(gameplayPlan(['assets/update.js']).map(({ runs }) => runs), [1, 1, 1]);
assert.deepEqual(gameplayPlan(null, { runs: 3 }).map(({ runs }) => runs), [3, 3, 3]);
console.log('ok: gameplay selection, targeted flake repeats and full verification');

const sources = ['01_core', '03_snow', '05_plow', '06_arcade', '14_radio']
  .map(file => readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8'));
runInNewContext(sources.join('\n') + `
  assert.equal(grid % 2, 1);
  assert.ok(inland(startX, startZ) > 0);
  assert.equal(jumpRamps.length, 4);
  const widths = [3.20, 3.55, 2.70, 4.35], oldHeights = [1.38, 1.65, .98, 1.39];
  for (const [i, { x, z, half, run, height, drop }] of jumpRamps.entries()) {
    assert.equal(half, widths[i]);
    assert.ok(height > oldHeights[i] && drop > 0 && run > 0);
    assert.equal(rampRise(x,z), height);
    assert.ok(rampRise(x,z - run) < 1e-9);
    assert.equal(rampRise(x + half + .01,z), 0);
    assert.ok(inland(x,z + drop) > 0 && inland(x,z - run) > 0);
  }
  console.log('ok: snow grid, four taller ramps with original widths');

  assert.equal(baubles.length, 24);
  assert.equal(new Set(baubles.map(([name]) => name)).size, 24);
  assert.equal(rampBaubles.size, jumpRamps.length);
  assert.equal(new Set(rampBaubles.values()).size, rampBaubles.size);
  assert.equal(rampBaubles.get(baubles.findIndex(([name]) => name === 'Frost silver')), 0);
  for (const [id, ramp] of rampBaubles) assert.ok(baubles[id] && jumpRamps[ramp]);
  console.log('ok: 24 unique baubles, one per jump ramp, Frost silver on the first');

  for (const { meter, chords, bars } of Object.values(carols)) {
    assert.equal(chords.length, bars.length);
    for (const bar of bars) assert.equal(bar.reduce((sum, [, duration]) => sum + duration, 0), meter);
  }
  const scores = carolPlaylist();
  assert.equal(scores.length, 3);
  assert.equal(new Set(scores.map(score => score.title)).size, scores.length);
  for (const { notes, beats, beat } of scores) {
    assert.ok(notes.length > 0 && beat > 0);
    assert.ok(notes.every((n,i) => n.dur > 0 && n.gain > 0 && n.at >= (notes[i - 1]?.at ?? 0) && n.at < beats));
  }
  const param = { setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const node = () => ({ connect() {}, start() {}, stop() {}, gain: { ...param }, frequency: { ...param }, Q: {} });
  const ctx = { currentTime: 0, state: 'running', createGain: node, createBiquadFilter: node,
    createOscillator: node, createBufferSource: node };
  const player = carolPlayer(ctx);
  assert.equal(player.tick(false), '', 'muting before interaction does not start the playlist');
  assert.equal(player.tick(true), '', 'lookahead does not announce a song before it starts');
  let boundary = .04;
  for (const { title, beats, beat } of [...scores, scores[0]]) {
    ctx.currentTime = boundary + .01;
    const before = player.state.notes;
    assert.equal(player.tick(true), title);
    assert.ok(player.state.notes >= before && player.state.notes > 0);
    boundary += beats * beat;
    ctx.currentTime = boundary - .01;
    assert.equal(player.tick(true), title, 'scheduling ahead does not advance the displayed title');
  }
  console.log('ok: three valid carol scores play in order and loop automatically');
`, { assert, console, PLOW_DEV: false });
