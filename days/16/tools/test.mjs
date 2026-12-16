// Data and rules tests (Node, no browser): the song and its chart (lanes, sections, doubles, echoes, playable spacing),
// judging (Perfect / Good / Miss / oops windows, one press rings one bell, free presses in the intro), harmony, the grace
// bars, failing, the take-off, score, combo bonus and grade, and whole songs by players. The exploit players come first
// because they are what a lazy player tries: mashing, both buttons on every beat, one lane only, both on every bell.
// None of them may ever finish the song; a perfect player always gets three stars; ordinary timing finishes, sloppy fails.
// Loads the DOM-free sources (core, logic) into one sandbox.   Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { S, TUNE, SONG, SECTIONS, SPB, BPM, INTRO, SONG_END, SONG_BEATS, GRACE_END, STAR2, STAR3, beatT, newSong, press, update, pct, stars, fullCombo, sectionAt, playerPresses, playSongWith, PAL };`, ctx);
const T = ctx.T, S = T.S, chart = T.SONG.chart;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };

// ---- data
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
ok(T.SECTIONS.every(s => s.bars.length === 16 && s.bars.every(b => Math.abs(b.reduce((a, [, d]) => a + d, 0) - 4) < 1e-9)), 'every section is 16 bars of exactly 4 beats');
const songS = T.beatT(T.SONG_BEATS);
ok(songS > 80 && songS < 110, `the song lasts about a minute and a half (${songS.toFixed(1)} s at ${T.BPM} bpm)`);
ok(chart.every(c => c.lane >= 0 && c.lane <= 2), 'every bell is in lane 0, 1 or 2');
const bySec = name => chart.filter(c => c.sec === name);
const A = bySec('Chorus'), V = bySec('Verse'), H = bySec('Last chorus');
console.log(`Chart: ${chart.length} bells (chorus ${A.length}, verse ${V.length}, last chorus ${H.length}); left ${chart.filter(c => c.lane === 0).length}, middle ${chart.filter(c => c.lane === 1).length}, right ${chart.filter(c => c.lane === 2).length}`);
ok(A.length < V.length && V.length < H.length, 'each section has more bells than the one before');
ok(A.every((c, i) => i === 0 || c.beat - A[i - 1].beat >= 1), 'the first chorus never has two bells in a beat');
ok(A.every(c => !c.dbl && !c.echo) && V.every(c => !c.dbl && !c.echo), 'doubles and echoes only in the last chorus');
ok(H.some(c => c.dbl) && H.some(c => c.echo), 'the last chorus has doubles and echoes');
ok(V.some((c, i) => i > 0 && c.beat - V[i - 1].beat === 0.5), 'the verse has quick pairs (eighths)');
// same lane: never closer than an eighth; never more than two bells at once (a double)
const lanes = [0, 1, 2].map(l => chart.filter(c => c.lane === l));
ok(lanes.every(L => L.every((c, i) => i === 0 || c.beat - L[i - 1].beat >= 0.5 - 1e-9)), 'bells in one lane are at least an eighth apart');
const at = new Map(); for (const c of chart) at.set(c.beat, (at.get(c.beat) || 0) + 1);
ok([...at.values()].every(v => v <= 2), 'never more than two bells at the same time (two thumbs)');
ok([...at.entries()].every(([b, v]) => v === 1 || chart.filter(c => c.beat === b).every(c => c.dbl)), 'two at once only as a marked double');
const share = [0, 1, 2].map(l => chart.filter(c => c.lane === l).length / chart.length);
ok(share.every(v => v > 0.2 && v < 0.5), `all three lanes are well used (${share.map(v => (v * 100).toFixed(0) + '%').join(' / ')})`);
for (const sec of T.SECTIONS) { const sh = [0, 1, 2].map(l => chart.filter(c => c.sec === sec.name && c.lane === l).length); ok(sh.every(v => v >= 6), `${sec.name}: every lane has bells (${sh.join(' / ')})`); }
let run = 1, maxRun = 1; for (let i = 1; i < chart.length; i++) { run = chart[i].lane === chart[i - 1].lane ? run + 1 : 1; maxRun = Math.max(maxRun, run); }
ok(maxRun <= 10, `no more than 10 bells in a row in one lane (${maxRun})`);
ok(chart.every(c => c.echo ? c.m === null : c.m > 0), 'every bell but the echoes is a note of the tune');
ok(T.sectionAt(T.beatT(2)) === '' && T.sectionAt(T.beatT(T.INTRO + 1)) === 'Chorus' && T.sectionAt(T.beatT(T.INTRO + 70)) === 'Verse' && T.sectionAt(T.beatT(T.INTRO + 130)) === 'Last chorus', 'sectionAt names the parts');

// ---- judging
const c0 = chart[0];
T.newSong(); ok(S.phase === 'play' && S.harmony === T.TUNE.harmony0, 'a new song starts at half harmony');
ok(T.press(0, 0.5) === null && T.press(1, 1.0) === null && S.counts.oops === 0, 'presses in the intro and count-in are free');
ok(T.press(c0.lane, c0.t + 0.03) === 'perfect', 'a press 30 ms late is Perfect');
const c1 = chart[1]; ok(T.press(c1.lane, c1.t - 0.1) === 'good', 'a press 100 ms early is Good');
ok(S.combo === 2 && S.counts.perfect === 1 && S.counts.good === 1, 'two hits, a combo of 2');
const c2 = chart[2]; ok(T.press(c2.lane, c1.t - 0.1) === 'oops', 'pressing again does not ring the same bell twice: a stumble');
ok(S.combo === 0 && S.counts.oops === 1, 'a stumble breaks the combo');
ok(T.press((c2.lane + 1) % 3, c2.t) === 'oops', 'the right time in the wrong lane is a stumble');
ok(T.press(3, c2.t) === null && T.press(-1, c2.t) === null, 'lanes outside 0..2 are ignored');
ok(T.press(c2.lane, c2.t - 0.2) === 'oops' && S.notes[2].res === null, 'too early is a stumble and the bell is still there');
T.update(c2.t + 0.25); ok(S.notes[2].res === 'miss' && S.counts.miss === 1, 'a bell that slid past the Good window is a Miss');
T.newSong(); const h0 = S.harmony; T.press(0, chart[0].t + 0.5); T.press(0, chart[0].t + 0.55); T.press(0, chart[0].t + 0.6);
ok(S.harmony >= T.TUNE.floor - 1e-9 && S.phase === 'play', 'in the first two bars harmony stops at the floor');
T.newSong(); let t = T.GRACE_END + 0.01, k = 0; while (S.phase === 'play' && k++ < 100) { T.press(1, t); t += 0.011; }
ok(S.phase === 'fail' && k <= Math.ceil(T.TUNE.harmony0 / T.TUNE.lossOops) + 2, `after the grace bars, a burst of stumbles runs out of harmony (${k} presses)`);
ok(T.press(0, t) === null, 'nothing counts after a fail');
// a perfect run: three stars, a full combo, the take-off
const P = T.playSongWith(T.playerPresses('perfect'));
ok(P.done && P.stars === 3 && P.fc && Math.abs(P.pct - 1) < 1e-9 && P.counts.perfect === chart.length, `a perfect run: three stars and a full combo (${P.score} points)`);
ok(S.best === P.score && S.newBest, 'the best follows the score');
const P2 = T.playSongWith(T.playerPresses('perfect')); ok(!S.newBest, 'matching the best is not a new best');
// the combo bonus grows with the combo
T.newSong(); T.press(chart[0].lane, chart[0].t); const s1 = S.score; for (let i = 1; i < 20; i++) T.press(chart[i].lane, chart[i].t); const s20 = S.score; T.press(chart[20].lane, chart[20].t);
ok(s1 === 100 && S.score - s20 === 110, 'the combo bonus: 100 for the first bell, 110 for the 21st in a row');

// ---- players (lazy and exploit players first)
const N = 300, report = {};
const players = [
  ['mashing 8/s', 'masher', { rate: 8 }], ['mashing 4/s', 'masher', { rate: 4 }], ['alternating 6/s', 'alternate', { rate: 6 }],
  ['all lanes every beat', 'both', {}], ['all lanes every eighth', 'both', { eighths: true }], ['middle lane, on time', 'oneLane', {}], ['all lanes on every bell', 'bothOnBells', {}], ['rhythm, random lane', 'rhythm', {}],
  ['perfect', 'perfect', {}],
  ['sharp (20 ms)', 'human', { sigma: 0.02 }], ['good (35 ms)', 'human', { sigma: 0.035, laneErr: 0.015 }], ['ok (50 ms)', 'human', { sigma: 0.05, laneErr: 0.03, extra: 0.02 }],
  ['shaky (65 ms)', 'human', { sigma: 0.065, laneErr: 0.05, extra: 0.03 }], ['sloppy (85 ms)', 'human', { sigma: 0.085, laneErr: 0.07, extra: 0.05 }],
  ['lost (110 ms)', 'human', { sigma: 0.11, laneErr: 0.08, skip: 0.05, extra: 0.05 }],
];
for (const [name, kind, o] of players) {
  let done = 0, s3 = 0, s2 = 0, pc = 0, fc = 0, failAt = 0;
  for (let s = 1; s <= N; s++) { const r = T.playSongWith(T.playerPresses(kind, s, o)); if (r.done) { done++; pc += r.pct; if (r.stars >= 2) s2++; if (r.stars === 3) s3++; if (r.fc) fc++; } else failAt += r.failT; }
  report[name] = { done: done / N, s2: s2 / N, s3: s3 / N, fc: fc / N, pct: done ? pc / done : 0, failAt: N - done ? failAt / (N - done) : 0 };
}
console.log(`Players (${N} songs each):`);
for (const [k, r] of Object.entries(report)) console.log(`  ${k.padEnd(22)} finish ${(r.done * 100).toFixed(0).padStart(3)}%  2+ stars ${(r.s2 * 100).toFixed(0).padStart(3)}%  3 stars ${(r.s3 * 100).toFixed(0).padStart(3)}%  full combo ${(r.fc * 100).toFixed(0).padStart(3)}%  avg grade ${(r.pct * 100).toFixed(0).padStart(3)}%${r.failAt ? `  fails at ${r.failAt.toFixed(0)} s` : ''}`);
const R = k => report[k];
for (const k of ['mashing 8/s', 'mashing 4/s', 'alternating 6/s', 'all lanes every beat', 'all lanes every eighth', 'middle lane, on time', 'all lanes on every bell', 'rhythm, random lane']) ok(R(k).done === 0, `${k} never finishes the song`);
ok(R('mashing 8/s').failAt < 25, `mashing runs out of harmony early (about ${R('mashing 8/s').failAt.toFixed(0)} s in)`);
ok(R('perfect').s3 === 1, 'a perfect player always gets three stars');
ok(R('sharp (20 ms)').s3 > 0.9, 'sharp timing gets three stars');
ok(R('good (35 ms)').done === 1 && R('good (35 ms)').s2 > 0.9, 'good timing always finishes, with two stars or more');
ok(R('ok (50 ms)').done > 0.9, `ordinary timing finishes (${(R('ok (50 ms)').done * 100).toFixed(0)}%)`);
ok(R('shaky (65 ms)').done > 0.4 && R('shaky (65 ms)').done < 0.9, `shaky timing finishes some runs, not all (${(R('shaky (65 ms)').done * 100).toFixed(0)}%)`);
ok(R('sloppy (85 ms)').done < 0.2, `sloppy timing needs practice (${(R('sloppy (85 ms)').done * 100).toFixed(0)}% finish)`);
ok(R('lost (110 ms)').done < 0.1, 'a lost player does not finish');
ok(R('good (35 ms)').s3 < R('sharp (20 ms)').s3 && R('good (35 ms)').s3 < 0.9, 'three stars ask for sharp timing');

console.log(fails ? `${fails}/${n} FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
