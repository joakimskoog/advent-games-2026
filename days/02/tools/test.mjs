// Headless rules tests: slope shape and sled physics, run in node without a browser.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = ['01_core', '03_world', '04_sim', '05_celebration'].map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const ctx = {}; vm.createContext(ctx); vm.runInContext(src + '\nthis.api = { PICKUPS, gapAt, SLOPE, SECTIONS, groundY, groundSlope, newSim, simStep, simJump, botWants, TUNE, DT, newCelebration, stepCelebration, activeGift };', ctx);
const { PICKUPS, gapAt, SLOPE, groundY, groundSlope, newSim, simStep, simJump, botWants, TUNE, newCelebration, stepCelebration, activeGift } = ctx.api;
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const run = (policy, maxT = 300) => { const s = newSim(0); let i = 0; while (!s.stopped && s.t < maxT) { if (policy(s, i)) simJump(s); simStep(s); i++; } return s; };

let maxUp = -9, steepest = 9; for (let x = 0; x < SLOPE.len; x += .5) { if (gapAt(x, 1)) continue; const k = groundSlope(x); maxUp = Math.max(maxUp, k); steepest = Math.min(steepest, k); }
ok(groundY(0) - groundY(SLOPE.finish) > 300, `slope drops ${(groundY(0) - groundY(SLOPE.finish)).toFixed(0)} m summit to village`);
ok(maxUp < .5 && steepest > -1.1, `slope stays rideable (grade ${steepest.toFixed(2)}..${maxUp.toFixed(2)})`);
ok(Math.abs(groundSlope(SLOPE.finish + 60)) < .02, 'village square is flat');

ok(SLOPE.gaps.length >= 5 && SLOPE.gaps.every(g => g.far > g.lip - 4 && g.bottom < g.lip - 5), `${SLOPE.gaps.length} frozen creeks, far bank no higher than the lip`);
ok(PICKUPS.length >= 8 && PICKUPS.every(p => p.y - (gapAt(p.x) ? gapAt(p.x).lip : groundY(p.x)) > 2.3), `${PICKUPS.length} presents hang out of reach of a sled that does not jump`);

const idle = run(() => false);
ok(idle.stopped && idle.x > SLOPE.finish, `no input still reaches the village and stops (${idle.t.toFixed(0)} s)`);
ok(idle.falls === SLOPE.gaps.length && idle.presents === 0 && idle.caught === 0, `riding without jumping falls into every creek (${idle.falls}) and delivers nothing`);

const bot = run(s => botWants(s));
ok(bot.stopped && bot.falls === 0, 'skilled jumping clears every creek');
ok(bot.presents >= TUNE.presents && bot.caught >= 3, `skilled run catches ${bot.caught} presents and delivers ${bot.presents}`);
ok(bot.presents <= TUNE.capacity, `the sled holds at most ${TUNE.capacity}`);
ok(bot.landings.perfect >= 2 && bot.jumps >= 10, `skilled run lands ${bot.landings.perfect} perfect of ${bot.jumps} jumps`);
ok(bot.t < idle.t, `good jumps are faster than riding (${bot.t.toFixed(1)} s vs ${idle.t.toFixed(1)} s)`);

const spam = run((s, i) => i % 73 === 0);
ok(spam.presents < TUNE.presents, `careless jumping loses presents (${spam.presents} left)`);
ok(spam.stopped, 'careless run still reaches the village');
// one jump at the lip of each creek clears it
for (const g of SLOPE.gaps) { const c = newSim(g.x0 - 30); while (c.x < g.x0 - .5) simStep(c); simJump(c); let fell = false; for (let i = 0; i < 400 && !c.grounded || i < 2; i++) { simStep(c); if (c.falling) fell = true; } if (fell) ok(false, `a jump at the lip clears the creek at ${g.x0} m`); }
ok(true, 'a jump at the lip clears every creek');
// a coyote jump pressed just after the lip still lifts the sled clear
for (const g of SLOPE.gaps) { const c = newSim(g.x0 - 30); while (c.x < g.x0 + .3) simStep(c); const y0 = c.y; simJump(c); let fell = false, top = -1e9; for (let i = 0; i < 400 && (!c.grounded || i < 2); i++) { simStep(c); top = Math.max(top, c.y); if (c.falling) fell = true; } if (fell || top <= y0) ok(false, `a coyote jump just past the ${g.x0} m lip fell in`); }
ok(true, 'a coyote jump just past the lip still clears every creek');
// a creek fall climbs out smoothly: no jump in position between steps
{ const c = newSim(SLOPE.gaps[0].x0 - 30); let maxStep = 0, px = c.x, py = c.y, fell = false, out = false;
  for (let i = 0; i < 1200 && !out; i++) { simStep(c); if (c.falling) fell = true; for (const e of c.events) if (e.k === 'out') out = true; c.events.length = 0; maxStep = Math.max(maxStep, Math.hypot(c.x - px, c.y - py)); px = c.x; py = c.y; }
  ok(fell && out && maxStep < .5, `creek fall climbs out without teleporting (largest step ${maxStep.toFixed(2)} m)`); }
// the climb stays in front of the far wall: no runner point is ever drawn inside the far bank
for (const g of SLOPE.gaps) { const c = newSim(g.x0 - 30); let worst = 0, out = false;
  for (let i = 0; i < 1500 && !out; i++) { simStep(c); for (const e of c.events) if (e.k === 'out') out = true; c.events.length = 0;
    if (c.falling) for (const lx of [-1.15, 0, .85, 1.28]) { const x = c.x + lx * Math.cos(c.ang), y = c.y + lx * Math.sin(c.ang); if (x > g.x1) worst = Math.max(worst, groundY(x) - y); } }
  if (worst > .1) ok(false, `climbing out of the ${g.x0} m creek, the sled sinks ${worst.toFixed(2)} m into the far bank`); }
ok(true, 'climbing out never draws the sled inside the far bank');

// a single jump on flat-ish ground: airtime and height feel
const s = newSim(10); simJump(s); let peak = s.y, steps = 0; do { simStep(s); peak = Math.max(peak, s.y); steps++; } while (!s.grounded && steps < 1000);
const air = steps / 120; ok(air > .7 && air < 1.6, `one jump hangs ${air.toFixed(2)} s`);
// coyote time: a press just after leaving the ground still jumps; a second press in the air does not
const c = newSim(10); simJump(c); simStep(c); const j = c.jumps; simJump(c); for (let i = 0; i < 30; i++) simStep(c); ok(c.jumps === j, 'no double jump in the air');
// input buffer: a press shortly before landing jumps on touchdown
const b = newSim(10); simJump(b); simStep(b); for (let i = 0; i < 600 && !b.grounded; i++) { simStep(b); if (!b.grounded && b.vy < 0 && b.y - groundY(b.x) < .8 && b.buf === 0) simJump(b); }
for (let i = 0; i < 4; i++) simStep(b); ok(b.jumps === 2, 'a press just before landing jumps on touchdown');

const arrival = newCelebration(), cues = [], cue = k => cues.push(k);
stepCelebration(arrival, { x: SLOPE.finish + 5, presents: 3 }, 1, cue);
ok(cues.length === 0, 'the tree waits until the sled slides into the square');
stepCelebration(arrival, { x: SLOPE.finish + 14, presents: 3 }, 1, cue);
stepCelebration(arrival, { x: SLOPE.finish + 20, presents: 3 }, 2, cue);
ok(cues.join() === 'light' && !activeGift(arrival) && !arrival.done, 'tree lights on approach; handoffs wait for the sled to stop');
for (const rider of [idle, { ...bot, presents: 3 }, bot]) {
  const celebration = newCelebration(), beats = [], flights = new Set();
  for (let i = 0; i < 720; i++) {
    stepCelebration(celebration, rider, 1 / 60, (k, n) => beats.push([k, n]));
    const gift = activeGift(celebration);
    if (gift) flights.add(gift.i);
  }
  const n = rider.presents, expected = [['light', undefined], ...Array.from({ length: n }, (_, i) => ['gift', i]), ['finale', n]];
  ok(celebration.done && celebration.delivered === n && flights.size === n && JSON.stringify(beats) === JSON.stringify(expected),
    `arrival with ${n} presents: tree lights, one handoff and cheer per gift, then the finale`);
}
if (fails) { console.log(`${fails} failing`); process.exit(1); } else console.log('all rules tests pass');
