// Data and rules tests (Node, no browser): the sequence (fair, seeded, never three of a kind), rounds that add exactly one
// light, presses (right, wrong, ignored while the tree plays), the goal (12) and the perfect tree (24), the score and the
// best, the playback speeding up every 4 rounds, and whole runs by players. The exploit players come first because they
// are what a lazy player tries: mashing, pressing one bulb, pressing during playback. None of them may ever light the
// tree; a perfect player always does; a good memory needs a few tries, an ordinary one practice.
// Loads the DOM-free sources (core, logic) into one sandbox.   Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { S, NB, GOAL, PERFECT, SPEED_EVERY, speedTier, BULB_NAMES, newRun, nextRound, beginInput, press, showTiming, showLength, makeBot, botPick, botRun, PAL };`, ctx);
const T = ctx.T, S = T.S;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const playRound = () => { T.nextRound(); T.beginInput(); let r; for (const b of S.seq) r = T.press(b); return r; };

// ---- data
ok(T.NB === 6 && T.BULB_NAMES.length === 6, 'six bulbs, six names');
ok(T.GOAL === 12 && T.PERFECT === 24, 'the tree lights at 12, a perfect tree at 24');
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
ok(new Set([0, 1, 2, 3, 4, 5].map(i => T.PAL['b' + i])).size === 6, 'six distinct bulb colours');

// ---- the sequence
T.newRun(7); const seqOf = (seed, len) => { T.newRun(seed); for (let k = 0; k < len; k++) { T.nextRound(); T.beginInput(); for (const b of S.seq) T.press(b); } return S.seq.join(''); };
ok(seqOf(7, 12) === seqOf(7, 12), 'the same seed gives the same sequence');
const seqs = new Set(); for (let s = 1; s <= 200; s++) seqs.add(seqOf(s, 8)); ok(seqs.size === 200, '200 seeds give 200 different sequences');
let triples = 0, counts = [0, 0, 0, 0, 0, 0], total = 0, doubles = 0;
for (let s = 1; s <= 2000; s++) { const q = seqOf(s, 20); for (let i = 0; i < q.length; i++) { counts[+q[i]]++; total++; if (i >= 2 && q[i] === q[i - 1] && q[i] === q[i - 2]) triples++; if (i >= 1 && q[i] === q[i - 1]) doubles++; } }
ok(triples === 0, 'never the same bulb three times running');
ok(doubles > 0, 'a bulb can come twice in a row (the gap between flashes keeps them apart)');
ok(counts.every(c => Math.abs(c / total - 1 / 6) < 0.01), 'every bulb comes up about a sixth of the time ' + JSON.stringify(counts.map(c => (c / total).toFixed(3))));
// a round keeps the old lights and adds exactly one
T.newRun(3); T.nextRound(); const a1 = S.seq.slice(); T.beginInput(); T.press(a1[0]); T.nextRound(); const a2 = S.seq.slice();
ok(a1.length === 1 && a2.length === 2 && a2[0] === a1[0], 'each round keeps the sequence and adds one light at the end');

// ---- presses
T.newRun(11); T.nextRound(); T.nextRound();
ok(S.seq.length === 1 && S.phase === 'show', 'a second nextRound during playback does nothing');
ok(T.press(S.seq[0]) === null && S.presses === 0 && S.phase === 'show', 'a press while the tree plays is ignored, even the right bulb');
ok(T.press((S.seq[0] + 1) % 6) === null && S.phase === 'show', 'a wrong press while the tree plays is ignored too');
T.beginInput(); ok(S.phase === 'input' && S.step === 0, 'after playback it is your turn');
ok(T.press(-1) === null && T.press(6) === null && T.press('x') === null && S.phase === 'input', 'presses outside 0..5 are ignored');
ok(T.press(S.seq[0]) === 'clear' && S.score === 1 && S.phase === 'clear', 'repeating the whole sequence clears the round');
ok(T.press(S.seq[0]) === null, 'presses after a clear (before the next round) are ignored');
T.nextRound(); T.beginInput();
ok(T.press(S.seq[0]) === 'ok' && S.step === 1, 'a right press moves on');
const wrongB = (S.seq[1] + 1) % 6;
ok(T.press(wrongB) === 'wrong' && S.phase === 'over' && S.score === 1, 'a wrong press ends the run; the score is the last full repeat');
const we = S.ev.find(e => e.k === 'wrong'); ok(we && we.b === wrongB && we.want === S.seq[1] && we.step === 1, 'the wrong event says what was pressed and what it should have been');
ok(T.press(S.seq[1]) === null && !T.nextRound() && !T.beginInput(), 'nothing works after the run is over');

// ---- the goal, the perfect tree and the best
S.best = 0; T.newRun(5);
for (let k = 1; k < T.GOAL; k++) ok(playRound() === 'clear', `round ${k} clears`);
ok(playRound() === 'goal' && S.score === T.GOAL, `round ${T.GOAL} is the goal`);
ok(S.ev.filter(e => e.k === 'clear' && e.goal).length === 1, 'exactly one goal event');
ok(playRound() === 'clear' && S.score === T.GOAL + 1, 'after the goal the same sequence keeps growing (keep going)');
let rs = []; while (S.score < T.PERFECT - 1) rs.push(playRound());
ok(rs.every(r => r === 'clear'), `rounds ${T.GOAL + 2} to ${T.PERFECT - 1} clear`);
ok(playRound() === 'perfect' && S.score === T.PERFECT, `round ${T.PERFECT} is a perfect tree`);
ok(S.ev.filter(e => e.k === 'clear' && e.perfect).length === 1 && S.ev.filter(e => e.k === 'clear' && e.goal).length === 1, 'exactly one perfect event, and still one goal');
ok(playRound() === 'clear' && S.score === T.PERFECT + 1, 'and past it the run keeps going');
ok(S.best === T.PERFECT + 1, 'the best follows the score');
ok(!S.ev.some(e => e.k === 'best'), 'no "new best" on a first ever run');
const B0 = S.best; S.ev.length = 0; T.newRun(6); for (let k = 0; k < B0; k++) playRound();
ok(!S.ev.some(e => e.k === 'best') && !S.newBest, 'matching your best is not a new best');
playRound(); ok(S.ev.filter(e => e.k === 'best').length === 1 && S.newBest && S.best === B0 + 1, 'beating it is, once per run');
playRound(); ok(S.ev.filter(e => e.k === 'best').length === 1, 'and only once');
T.newRun(8); T.nextRound(); T.beginInput(); T.press((S.seq[0] + 1) % 6); ok(S.best === B0 + 2 && S.score === 0, 'a failed run keeps the best');

// ---- the rhythm: a step quicker every 4 rounds (5, 9, 13, 17, 21), then steady
const tm = Array.from({ length: 41 }, (_, i) => T.showTiming(Math.max(1, i)));
const steps = []; for (let k = 2; k <= 40; k++) if (tm[k].on !== tm[k - 1].on || tm[k].gap !== tm[k - 1].gap) steps.push(k);
ok(steps.join() === '5,9,13,17,21', `it speeds up at rounds ${steps.join(', ')}`);
ok(steps.every(k => T.speedTier(k) === T.speedTier(k - 1) + 1), 'speedTier counts the steps (the game says "Faster!" on each)');
ok(tm.slice(2).every((t, i) => t.on <= tm[i + 1].on && t.gap <= tm[i + 1].gap), 'it never slows down');
ok(tm[1].on >= 0.4 && tm[1].gap >= 0.15, `the first rounds are gentle (${tm[1].on} s on, ${tm[1].gap} s gap)`);
ok(tm[40].on >= 0.22 && tm[40].gap >= 0.09, `it never gets too quick to read (${tm[40].on} s on, ${tm[40].gap} s gap from round 21)`);
ok(steps.filter(k => k <= T.GOAL).length === 2, 'two speed-ups before the tree lights (rounds 5 and 9)');
console.log('Playback: ' + [1, 5, 9, 13, 17, 21].map(k => `round ${k}+ ${tm[k].on}/${tm[k].gap} s`).join(', '));
const runTime = to => { let w = 0, p = 0; for (let k = 1; k <= to; k++) { w += T.showLength(k) + (T.speedTier(k) > T.speedTier(k - 1) && k > 1 ? 0.55 : 0); p += k * 0.4; } return { w, p, b: to * 1.25, all: w + p + to * 1.25 }; };
const rt = runTime(T.GOAL), rp = runTime(T.PERFECT);
console.log(`A perfect run to the tree: about ${Math.round(rt.all)} s (${rt.w.toFixed(0)} s watching, ~${rt.p.toFixed(0)} s pressing, ${rt.b.toFixed(0)} s between rounds); to a perfect tree about ${Math.round(rp.all / 60 * 2) / 2} min`);
ok(rt.all < 120, 'a perfect run lights the tree in under two minutes');

// ---- players (lazy and exploit players first). The memory players model memory only: they ignore the speed-ups,
// which make it harder still for a person.
const N = 20000, report = {};
const players = [['mashing', 'masher', {}], ['one bulb only', 'spam', {}], ['mashing early too', 'masher', { early: true }], ['perfect', 'perfect', { max: 40 }]];
for (const sp of [12, 11, 10, 9, 8, 7, 6]) players.push([`remembers ${sp}`, 'span', { span: sp }]);
for (const [name, kind, opt] of players) {
  const runs = name === 'perfect' ? 200 : N, sc = [];
  let goals = 0, perf = 0;
  for (let s = 1; s <= runs; s++) { const r = T.botRun(kind, s, opt); sc.push(r.score); if (r.goal) goals++; if (r.perfect) perf++; }
  sc.sort((x, y) => x - y);
  report[name] = { goal: goals / runs, perfect: perf / runs, avg: sc.reduce((x, y) => x + y, 0) / runs, med: sc[runs >> 1], max: sc[runs - 1], ge3: sc.filter(v => v >= 3).length / runs };
}
console.log(`Players (score = lights repeated; ${N} runs each):`);
for (const [k, r] of Object.entries(report)) console.log(`  ${k.padEnd(18)} avg ${r.avg.toFixed(2).padStart(5)}  median ${String(r.med).padStart(2)}  best ${String(r.max).padStart(2)}  tree ${(r.goal * 100).toFixed(1).padStart(5)}%  perfect tree ${(r.perfect * 100).toFixed(2).padStart(6)}%`);
const M = report['mashing'], O = report['one bulb only'], E = report['mashing early too'], P = report['perfect'], sp = k => report[`remembers ${k}`];
ok(M.goal === 0 && M.max < 5, `mashing never lights the tree (best ${M.max} in ${N} runs)`);
ok(M.ge3 < 0.001, `mashing almost never repeats 3 (${(M.ge3 * 100).toFixed(3)}%)`);
ok(O.goal === 0 && O.max <= 2, `pressing one bulb every time never gets past 2 (best ${O.max}): the same bulb never comes 3 times running`);
ok(E.goal === 0 && E.max < 5, 'pressing during playback as well does not help mashing');
ok(P.goal === 1 && P.perfect === 1 && P.max === 40, 'a perfect memory lights the tree and makes a perfect tree every time');
ok(sp(11).goal > 0.6, `a great memory (11) lights the tree in most runs (${(sp(11).goal * 100).toFixed(0)}%)`);
ok(sp(9).goal > 0.15 && sp(9).goal < 0.45, `a good memory (9) needs a few tries (${(sp(9).goal * 100).toFixed(0)}% of runs)`);
ok(sp(7).goal < 0.06, `an ordinary memory (7) needs practice (${(sp(7).goal * 100).toFixed(1)}% of runs)`);
ok(sp(12).perfect < 0.01, `a perfect tree is for experts: even remembering 12 makes one in ${(sp(12).perfect * 100).toFixed(2)}% of runs`);
ok([12, 11, 10, 9, 8, 7].every(k => sp(k).goal >= sp(k - 1).goal) && sp(12).goal > sp(6).goal, 'more memory always means more lit trees');

console.log(fails ? `${fails}/${n} FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
