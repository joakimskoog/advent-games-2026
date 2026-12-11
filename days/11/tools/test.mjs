// Data and rules tests (Node, no browser): the sequence (fair, seeded, never three of a kind), rounds that add exactly one
// light, presses (right, wrong, ignored while the tree plays), the goal, the score and the best, the playback rhythm,
// and whole runs by players. The exploit players come first because they are what a lazy player tries: mashing, pressing
// one bulb, pressing during playback. None of them may ever light the tree; a perfect player always does, and a person
// with an ordinary memory span usually does within a few tries.
// Loads the DOM-free sources (core, logic) into one sandbox.   Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { S, NB, GOAL, BULB_NAMES, newRun, nextRound, beginInput, press, showTiming, showLength, makeBot, botPick, botRun, PAL };`, ctx);
const T = ctx.T, S = T.S;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const playRound = () => { T.nextRound(); T.beginInput(); let r; for (const b of S.seq) r = T.press(b); return r; };

// ---- data
ok(T.NB === 6 && T.BULB_NAMES.length === 6, 'six bulbs, six names');
ok(T.GOAL === 8, 'the tree lights at 8');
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

// ---- the goal and the best
S.best = 0; T.newRun(5);
for (let k = 1; k < 8; k++) ok(playRound() === 'clear', `round ${k} clears`);
ok(playRound() === 'goal' && S.score === 8, 'round 8 is the goal');
ok(S.ev.filter(e => e.k === 'clear' && e.goal).length === 1, 'exactly one goal event');
ok(playRound() === 'clear' && S.score === 9, 'after the goal the same sequence keeps growing (keep going)');
ok(S.best === 9, 'the best follows the score');
ok(!S.ev.some(e => e.k === 'best'), 'no "new best" on a first ever run');
S.ev.length = 0; T.newRun(6); for (let k = 0; k < 9; k++) playRound();
ok(!S.ev.some(e => e.k === 'best') && !S.newBest, 'matching your best is not a new best');
playRound(); ok(S.ev.filter(e => e.k === 'best').length === 1 && S.newBest && S.best === 10, 'beating it is, once per run');
playRound(); ok(S.ev.filter(e => e.k === 'best').length === 1, 'and only once');
T.newRun(8); T.nextRound(); T.beginInput(); T.press((S.seq[0] + 1) % 6); ok(S.best === 11 && S.score === 0, 'a failed run keeps the best');

// ---- the rhythm
const t1 = T.showTiming(1), t8 = T.showTiming(8), t20 = T.showTiming(20), t60 = T.showTiming(60);
ok(t1.on === t8.on && t1.gap === t8.gap, 'the rhythm is steady up to the goal');
ok(t20.on < t8.on && t20.gap < t8.gap, 'past the goal it gets a little quicker');
ok(t60.on >= 0.26 && t60.gap >= 0.1, `it never gets too quick to read (${t60.on}s on, ${t60.gap}s gap at 60)`);
ok(t8.on >= 0.4 && t8.gap >= 0.15, `before the goal each light is on ${t8.on}s with a ${t8.gap}s gap`);
let showTotal = 0; for (let k = 1; k <= 8; k++) showTotal += T.showLength(k);
const pressTotal = 36 * 0.4, between = 8 * 1.3;
console.log(`A perfect run to the tree: about ${Math.round(showTotal + pressTotal + between)} s (${showTotal.toFixed(1)} s watching, ~${pressTotal.toFixed(0)} s pressing, ${between.toFixed(0)} s between rounds)`);
ok(showTotal + pressTotal + between < 75, 'a perfect run lights the tree in about a minute');

// ---- players (lazy and exploit players first)
const N = 20000, report = {};
for (const [name, kind, opt] of [['mashing', 'masher', {}], ['one bulb only', 'spam', {}], ['mashing early too', 'masher', { early: true }],
  ['perfect', 'perfect', { max: 40 }], ['span 9', 'span', { span: 9 }], ['span 7', 'span', { span: 7 }], ['span 6', 'span', { span: 6 }], ['span 5', 'span', { span: 5 }], ['span 4', 'span', { span: 4 }]]) {
  const runs = name === 'perfect' ? 200 : N, sc = [];
  let goals = 0;
  for (let s = 1; s <= runs; s++) { const r = T.botRun(kind, s, opt); sc.push(r.score); if (r.goal) goals++; }
  sc.sort((x, y) => x - y);
  report[name] = { goal: goals / runs, avg: sc.reduce((x, y) => x + y, 0) / runs, med: sc[runs >> 1], max: sc[runs - 1], ge3: sc.filter(v => v >= 3).length / runs };
}
console.log(`Players (score = lights repeated; share that light the tree; ${N} runs each):`);
for (const [k, r] of Object.entries(report)) console.log(`  ${k.padEnd(18)} avg ${r.avg.toFixed(2).padStart(5)}  median ${String(r.med).padStart(2)}  best ${String(r.max).padStart(2)}  3+ ${(r.ge3 * 100).toFixed(2).padStart(6)}%  tree ${(r.goal * 100).toFixed(1).padStart(5)}%`);
const M = report['mashing'], O = report['one bulb only'], E = report['mashing early too'], P = report['perfect'];
ok(M.goal === 0 && M.max < 5, `mashing never lights the tree (best ${M.max} in ${N} runs)`);
ok(M.ge3 < 0.001, `mashing almost never repeats 3 (${(M.ge3 * 100).toFixed(3)}%)`);
ok(O.goal === 0 && O.max <= 2, `pressing one bulb every time never gets past 2 (best ${O.max}): the same bulb never comes 3 times running`);
ok(E.goal === 0 && E.max < 5, 'pressing during playback as well does not help mashing');
ok(P.goal === 1 && P.max === 40, 'a perfect memory lights the tree every time and keeps going');
ok(report['span 9'].goal > 0.85, `a strong memory (9) lights the tree in most runs (${(report['span 9'].goal * 100).toFixed(0)}%)`);
ok(report['span 7'].goal > 0.6, `an ordinary memory (7) lights it in most runs (${(report['span 7'].goal * 100).toFixed(0)}%)`);
ok(report['span 5'].goal > 0.1 && report['span 5'].goal < 0.6, `a short memory (5) lights it now and then: a few tries (${(report['span 5'].goal * 100).toFixed(0)}%)`);
ok(report['span 4'].goal < report['span 5'].goal && report['span 5'].goal < report['span 7'].goal, 'more memory always means more lit trees');

console.log(fails ? `${fails}/${n} FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
