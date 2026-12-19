// Rules and balance tests (Node, no browser). The sleighs (well formed, each one new thing), the physics case by case
// (a present comes to rest on the deck, keeps the crane's swing, is lost in the snow, three lost fail the sleigh; the line,
// the hold and the lock on dropping over it; wind on falling presents only; foil slides, jacks bounce; the bobbing sleigh
// keeps its load; the take-off carries the load), the presents' order, determinism, and the bots:
//   masher (drops the moment a present reaches the hook) and center (drops whenever the hook is over the middle)
//   must never load a sleigh; a casual aimer loads the first sleigh most tries; a good aimer loads every sleigh some of
//   the time and the first four most of the time.
// Usage: node tools/test.mjs [--verbose] [--seeds N]
import { T, makeBot, rate } from './sim.mjs';
const args = process.argv.slice(2), verbose = args.includes('--verbose'), SEEDS = args.includes('--seeds') ? +args[args.indexOf('--seeds') + 1] : 20;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const { LEVELS, SHAPES, TUNE, DT, SLEIGH_X, DECK_TOP } = T;
const run = (W, sec, drop = () => false) => { const ev = []; for (let f = 0; f < sec / DT; f++) { T.stepWorld(W, drop(W)); ev.push(...W.ev); W.ev.length = 0; } return ev; };
const toPlay = W => { while (W.state !== 'play' || !W.held) { T.stepWorld(W, false); W.ev.length = 0; } return W; };
// drop when a present would land at x (the player bot's prediction)
const aimAt = x => W => T.canDrop(W) && Math.abs(landX(W) - x) < 0.05;
const landX = W => { const p = W.held, y0 = T.HOOK_Y + T.ROPE + 2 * p.hh, d = DECK_TOP - y0, t = Math.sqrt(2 * d / TUNE.gravity); return W.hookX + W.hookVx * TUNE.inherit * t; };
const firstDrop = W => { let done = false; return w => { if (done || !T.canDrop(w)) return false; done = aimAt(SLEIGH_X)(w); return done; }; };

// ---- the sleighs
ok(LEVELS.length === 8, `eight sleighs (${LEVELS.length})`);
ok(new Set(LEVELS.map(l => l.name)).size === LEVELS.length, 'sleigh names are all different');
for (const [i, L] of LEVELS.entries()) {
  const tag = `${i + 1} ${L.name}`;
  ok(L.tip && !/\{(?!drop\})/.test(L.tip), `${tag}: has a tip, using only {drop}`);
  ok(L.line > 7.5 && L.line < 10, `${tag}: the line is above the deck and below the hook (${L.line})`);
  ok(L.bag.split(' ').every(s => SHAPES[s]), `${tag}: every shape in its bag exists`);
  ok(L.deck >= 2 && L.deck <= 3.5 && L.deer >= 1, `${tag}: a deck and reindeer`);
}
// each sleigh after the first two brings one new thing (bob, wind, foil, little sled, jack); the last has them all
const feat = L => [L.bob ? 'bob' : '', L.wind ? 'wind' : '', L.foil ? 'foil' : '', L.deck < 2.5 ? 'little' : '', L.jack ? 'jack' : ''].filter(Boolean);
ok(LEVELS.slice(2, 7).every(L => feat(L).length === 1) && new Set(LEVELS.slice(2, 7).map(L => feat(L)[0])).size === 5, 'sleighs 3 to 7 each bring one different new thing');
ok(['bob', 'wind', 'foil', 'jack'].every(f => feat(LEVELS[7]).includes(f)), 'the last sleigh mixes them');

// ---- the presents' order
{
  // the dealer, through stepping: drop everything as it comes, record what reached the hook
  const W = T.makeWorld(1, 3), got = []; W.lives = 999;
  run(W, 120, w => { if (w.held && !got.includes(w.held)) got.push(w.held); return T.canDrop(w); });
  const bag = LEVELS[1].bag.split(' ');
  ok(got.length >= 10 && got.every(p => bag.includes(p.shape)), `presents come from the sleigh's bag (${got.length} dealt)`);
  ok(got.every((p, k) => k === 0 || p.shape !== got[k - 1].shape), 'never the same shape twice in a row');
  ok(got[0].kind === 'plain', 'the first present is plain');
  const W5 = T.makeWorld(4, 3), W7 = T.makeWorld(6, 3);
  ok(W5.queue[1].kind === 'foil' && W7.queue[1].kind === 'jack', 'the second present shows the new kind (foil, jack)');
}

// ---- the crane and a single present
{
  const W = toPlay(T.makeWorld(0, 1));
  ok(W.state === 'play' && W.offX === 0, 'the sleigh trots in and stops under the crane');
  ok(Math.abs(W.hookX - SLEIGH_X) <= TUNE.swingAmp + 1e-6, 'the crane swings either side of the sleigh');
  const ev = run(W, 6, firstDrop(W));
  const b = T.onBoard(W)[0];
  ok(ev.some(e => e.k === 'drop') && b && Math.abs(b.x - SLEIGH_X) < 0.6 && b.asleep, `aimed at the middle, a present lands there and comes to rest (x ${b && b.x.toFixed(2)})`);
  ok(ev.some(e => e.k === 'thunk'), 'landing makes a thunk event');
  ok(!W.held || W.queue.length === 2, 'the next present comes out to the hook, and one waits on the sill');
}
{
  // dropped right over the middle, moving fast, it keeps the swing and lands well to the side
  const W = toPlay(T.makeWorld(0, 1));
  let side = 0;
  run(W, 5, w => { if (side || !T.canDrop(w) || Math.abs(w.hookX - SLEIGH_X) > 0.05) return false; side = Math.sign(w.hookVx); return true; });
  const b = T.presents(W)[0];
  ok(b && (b.x - SLEIGH_X) * side > 1.4, `dropped over the middle it carries on with the swing (${b && (b.x - SLEIGH_X).toFixed(2)} m)`);
}
{
  // dropped at the far end of the swing it misses the sleigh: a present lost, then three lost fail the sleigh
  const W = toPlay(T.makeWorld(0, 1));
  const ev = run(W, 30, w => T.canDrop(w) && w.hookX < 5.6);   // (a present still falling after the third doesn't count)
  ok(ev.filter(e => e.k === 'lost').length === 3 && W.state === 'fail' && W.lives === 0 && W.lost === 3, `three presents in the snow fail the sleigh (${W.lost} lost, ${W.state})`);
  ok(ev.some(e => e.k === 'fail') && !T.canDrop(W), 'after failing, no more drops');
}
{
  // determinism: the same seed and drops play out the same
  const a = T.makeWorld(2, 7), b = T.makeWorld(2, 7), bot1 = makeBot('player', 3), bot2 = makeBot('player', 3);
  run(a, 25, bot1); run(b, 25, bot2);
  const sig = W => T.presents(W).map(x => `${x.x.toFixed(6)},${x.y.toFixed(6)},${x.a.toFixed(6)}`).join('|');
  ok(sig(a) === sig(b) && T.presents(a).length > 2, 'the same seed and drops give the same pile');
}

// ---- the line and the hold
{
  // stack until over the line with a good bot, and watch the hold
  const W = T.makeWorld(0, 2), bot = makeBot('player', 2, { sigma: 0.05 });
  let ticks = 0, aboveEv = false, winEv = null;
  for (let f = 0; f < 90 / DT && !W.won; f++) {
    T.stepWorld(W, bot(W));
    for (const e of W.ev) { if (e.k === 'tick') ticks++; if (e.k === 'above') aboveEv = true; if (e.k === 'win') winEv = e; }
    W.ev.length = 0;
  }
  ok(W.won && aboveEv && winEv, 'over the line and held still: the sleigh is loaded');
  ok(ticks >= 2, `the hold ticks each second (${ticks})`);
  ok(W.top < W.L.line, 'the pile ends above the line');
  ok(winEv && winEv.stars === T.starsFor(W.lost), 'stars come from presents lost');
  // the take-off carries the load
  const rel = W.carry.map(c => [c.b.x - W.sleigh[0].x, c.b.y - W.sleigh[0].y]);
  const ev = run(W, TUNE.takeoff + 0.2);
  ok(ev.some(e => e.k === 'gone') && W.sleigh[0].y < DECK_TOP - 3, 'the sleigh takes off and is gone');
  ok(W.carry.every((c, k) => Math.hypot(c.b.x - W.sleigh[0].x, c.b.y - W.sleigh[0].y) - Math.hypot(...rel[k]) < 1e-6), 'every present rides along in its place');
}
ok(T.starsFor(0) === 3 && T.starsFor(1) === 2 && T.starsFor(2) === 1, 'three stars for none lost, two for one, one for two');
{
  // the lock: over the line, a still pile can't take another drop
  const W = T.makeWorld(0, 2); W.state = 'play'; W.above = true; W.held = W.queue[0]; W.wobT = 0;
  ok(!T.canDrop(W), 'no dropping while the pile is over the line');
  W.wobT = 6; ok(T.canDrop(W), 'unless it has wobbled there for a long while (no getting stuck)');
}

// ---- wind: pushes presents in the air, not ones at rest
{
  const W = toPlay(T.makeWorld(3, 1));
  run(W, 6, firstDrop(W));
  const rest = T.onBoard(W)[0], x0 = rest.x;
  W.wind = 1.8; W.wph = 'gust'; W.windTo = 1.8; W.windT = 99;
  const W2 = toPlay(T.makeWorld(3, 1)); W2.wind = 1.8; W2.wph = 'gust'; W2.windTo = 1.8; W2.windT = 99;
  const W3 = toPlay(T.makeWorld(3, 1));
  run(W, 4);
  let d2 = null, d3 = null;
  run(W2, 4, w => { if (d2 == null && T.canDrop(w) && Math.abs(w.hookX - SLEIGH_X) < 0.05) { d2 = Math.sign(w.hookVx); return true; } return false; });
  run(W3, 4, w => { if (d3 == null && T.canDrop(w) && Math.abs(w.hookX - SLEIGH_X) < 0.05 && Math.sign(w.hookVx) === d2) { d3 = 1; return true; } return false; });
  const a = T.presents(W2)[0], b = T.presents(W3)[0];
  ok(a && b && a.x - b.x > 0.6, `a gust carries a falling present downwind (${a && b && (a.x - b.x).toFixed(2)} m)`);
  ok(Math.abs(rest.x - x0) < 0.02, 'a present at rest stays put in a gust');
  const ev = run(T.makeWorld(3, 2), 40, () => false);
  ok(ev.some(e => e.k === 'windWarn') && ev.findIndex(e => e.k === 'windWarn') < ev.findIndex(e => e.k === 'gust'), 'the windsock warns before each gust');
}

// ---- foil slides, jacks bounce
{
  const slideOn = kind => {
    const W = T.makeWorld(0, 1); W.state = 'play'; W.offX = 0;
    for (let f = 0; f < 10; f++) T.stepWorld(W, false);
    W.state = 'play'; W.t = 10;
    // a present placed on the deck moving sideways at 1.5 m/s
    const p = { x: SLEIGH_X - 1.5, y: DECK_TOP - 0.5, hw: 0.5, hh: 0.5, mu: kind === 'foil' ? TUNE.foilFriction : TUNE.friction, rest: 0, present: true, kind };
    const pb = W.bodies[W.bodies.push(Object.assign({ a: 0, vx: 1.5, vy: 0, w: 0, dyn: true, asleep: false, sleepT: 0, lost: false, fade: 0, touch: true, id: W.nextId++ }, p)) - 1];
    const m = 4 * pb.hw * pb.hh; pb.invM = 1 / m; pb.invI = 12 / (m * (4 * pb.hw * pb.hw + 4 * pb.hh * pb.hh));
    for (let f = 0; f < 2 / DT; f++) { T.stepWorld(W, false); W.ev.length = 0; }
    return pb.x - (SLEIGH_X - 1.5);
  };
  const plain = slideOn('plain'), foil = slideOn('foil');
  ok(foil > plain * 2 && foil > 0.4, `foil slides much further than paper (${foil.toFixed(2)} m vs ${plain.toFixed(2)} m)`);
  // drop one of each from the same height straight onto the deck and measure the rebound
  const rebound = kind => {
    const W = T.makeWorld(0, 1); while (W.state !== 'play') { T.stepWorld(W, false); W.ev.length = 0; }
    const pb = W.bodies[W.bodies.push({ x: SLEIGH_X, y: 6, a: 0, vx: 0, vy: 0, w: 0, hw: 0.5, hh: 0.5, mu: 0.6, rest: kind === 'jack' ? TUNE.jackBounce : TUNE.bounce, dyn: true, kin: false, asleep: false, sleepT: 0, lost: false, fade: 0, touch: false, present: true, kind, id: W.nextId++ }) - 1];
    pb.invM = 1; pb.invI = 6;
    let hit = false, top = 99;
    for (let f = 0; f < 3 / DT; f++) { T.stepWorld(W, false); W.ev.length = 0; if (pb.touch) hit = true; if (hit && pb.vy < 0) top = Math.min(top, pb.y); }
    return DECK_TOP - 0.5 - top;
  };
  const rp = rebound('plain'), rj = rebound('jack');
  ok(rj > 0.4 && rj > rp + 0.3, `a jack-in-the-box bounces (${rj.toFixed(2)} m), paper doesn't (${Math.max(0, rp).toFixed(2)} m)`);
}

// ---- the bobbing sleigh keeps a present aboard
{
  const W = toPlay(T.makeWorld(2, 1));
  run(W, 6, firstDrop(W));
  const ev = run(W, 20);
  ok(T.onBoard(W).length === 1 && !ev.some(e => e.k === 'lost'), 'a present rides the bobbing sleigh without falling off');
  ok(W.offY !== 0 || W.vY !== 0, 'the sleigh bobs');
}

// ---- the bots: exploit players never win; aimers do
console.log(`bots: ${SEEDS} tries per sleigh each`);
const table = [];
for (let i = 0; i < LEVELS.length; i++) {
  const row = { level: `${i + 1} ${LEVELS[i].name}` };
  for (const b of ['masher', 'center', 'random', 'casual', 'good']) row[b] = rate(i, b, SEEDS, 120);
  table.push(row);
  const tag = row.level;
  ok(row.masher.win === 0, `${tag}: dropping every present at once never loads it`);
  ok(row.center.win <= 0.1, `${tag}: dropping over the middle never (or hardly ever) loads it (${Math.round(row.center.win * 100)}%)`);
  ok(row.random.win <= 0.1, `${tag}: dropping at random times hardly ever loads it (${Math.round(row.random.win * 100)}%)`);
  ok(row.good.win >= (i < 4 ? 0.7 : 0.3), `${tag}: a good aimer loads it (${Math.round(row.good.win * 100)}%)`);
  if (i === 0) ok(row.casual.win >= 0.7, `${tag}: a casual aimer loads the first sleigh most tries (${Math.round(row.casual.win * 100)}%)`);
  console.log(tag.padEnd(22) + ['masher', 'center', 'random', 'casual', 'good'].map(b => `${b} ${String(Math.round(row[b].win * 100)).padStart(3)}%${row[b].win ? ' ' + row[b].stars.toFixed(1) + '★' : '     '}`).join('  '));
}
console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
