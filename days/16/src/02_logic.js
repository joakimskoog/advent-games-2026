// =====================================================================================
//  The rules, DOM-free (tests load this file in Node): the song (Jingle Bells, traditional, public
//  domain), its chart (the bells you ring, built from the melody), judging presses against the song
//  clock, harmony, combo, score and grade, plus the players that keep the exploits honest and play
//  the dev demo. Times are in seconds on the song clock (0 = the first beat of the intro bar).
//  Events go to S.ev for the game to turn into light and sound.
// =====================================================================================
const BPM = 128, SPB = 60 / BPM;
const TUNE = {
  perfect: 0.06,       // |press - note| within this is Perfect (s)
  good: 0.13,          // within this is Good; later is a Miss
  offset: 0,           // added to every press time (s): calibration if presses feel late (positive) or early
  harmony0: 0.5,       // harmony at the start
  gainPerfect: 0.022, gainGood: 0.01,
  lossMiss: 0.09,      // a bell that slid past
  lossOops: 0.06,      // a press with no bell near it, or in the wrong lane (the anti-mash)
  floor: 0.2,          // harmony can't drop below this before graceEnd
  scoreOops: 20,       // points a stumble costs
};
const LANES = 3;
const STAR2 = 0.7, STAR3 = 0.9;   // grade thresholds (score / a perfect run's score)

// ---- the song: [midi, beats] per bar, in C. Chorus: "Jingle bells, jingle bells, jingle all the way..."
const E5 = 76, D5 = 74, C5 = 72, F5 = 77, G5 = 79, A5 = 81, G4 = 67, A4 = 69, B4 = 71;
const CH = [
  [[E5, 1], [E5, 1], [E5, 2]], [[E5, 1], [E5, 1], [E5, 2]], [[E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5]], [[E5, 4]],
  [[F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5]], [[F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5]], [[E5, 1], [D5, 1], [D5, 1], [E5, 1]], [[D5, 2], [G5, 2]],
  [[E5, 1], [E5, 1], [E5, 2]], [[E5, 1], [E5, 1], [E5, 2]], [[E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5]], [[E5, 4]],
  [[F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5]], [[F5, 1], [E5, 1], [E5, 1], [E5, 0.5], [E5, 0.5]], [[G5, 1], [G5, 1], [F5, 1], [D5, 1]], [[C5, 4]],
];
// Verse: "Dashing through the snow, in a one-horse open sleigh..."
const VS = [
  [[G4, 1], [E5, 1], [D5, 1], [C5, 1]], [[G4, 3], [G4, 0.5], [G4, 0.5]], [[G4, 1], [E5, 1], [D5, 1], [C5, 1]], [[A4, 4]],
  [[A4, 1], [F5, 1], [E5, 1], [D5, 1]], [[B4, 4]], [[G5, 1], [G5, 1], [F5, 1], [D5, 1]], [[E5, 4]],
  [[G4, 1], [E5, 1], [D5, 1], [C5, 1]], [[G4, 3], [G4, 0.5], [G4, 0.5]], [[G4, 1], [E5, 1], [D5, 1], [C5, 1]], [[A4, 4]],
  [[A4, 1], [F5, 1], [E5, 1], [D5, 1]], [[G5, 1], [G5, 1], [G5, 1], [G5, 1]], [[A5, 1], [G5, 1], [F5, 1], [D5, 1]], [[C5, 2], [G5, 2]],
];
const CH_CHORDS = ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'];
const VS_CHORDS = ['C', 'C', 'C', 'Am', 'F', 'G', 'G7', 'C', 'C', 'C', 'C', 'Am', 'F', 'G', 'G7', 'C'];
// chord -> [bass root, chord tones]
const CHORD = { C: [48, [60, 64, 67]], F: [41, [60, 65, 69]], G: [43, [59, 62, 67]], G7: [43, [59, 62, 65]], Am: [45, [60, 64, 69]], D7: [50, [60, 62, 66]] };
// the song's shape in beats: a bar of sleigh bells, a count-in bar, chorus (gentle), verse (every note), chorus (doubles and echoes), a two-bar take-off
const INTRO = 8, SECTIONS = [
  { name: 'Chorus', kind: 'easy', bars: CH, chords: CH_CHORDS, at: INTRO, bands: [D5, E5] },
  { name: 'Verse', kind: 'all', bars: VS, chords: VS_CHORDS, at: INTRO + 64, bands: [B4, E5] },
  { name: 'Last chorus', kind: 'hard', bars: CH, chords: CH_CHORDS, at: INTRO + 128, bands: [D5, E5] },
];
const SONG_END = INTRO + 192;          // the beat of the take-off chord
const SONG_BEATS = SONG_END + 8;       // the take-off rings out for two bars
const GRACE_END = (INTRO + 8) * SPB;   // the first two bars of the first chorus are forgiving
const beatT = b => b * SPB;

// the melody (every note, played by the band where it isn't a bell) and the chart (the bells). Lanes follow pitch like a
// piano: each section splits its notes into low (left), middle and high (right) by its bands (the highest note of each).
// A double is two lanes at once (never three: two thumbs); the last chorus adds echo bells in the other lanes.
function buildSong() {
  const melody = [], chart = [];
  const add = (o, sec) => chart.push(Object.assign({ m: null, dbl: false, echo: false, sec: sec.name }, o));
  for (const sec of SECTIONS) {
    sec.bars.forEach((bar, bi) => {
      let b = sec.at + bi * 4;
      bar.forEach(([m, d], ni) => {
        const lane = m <= sec.bands[0] ? 0 : m <= sec.bands[1] ? 1 : 2;
        const note = { beat: b, m, d, lane, bell: false };
        melody.push(note);
        const onBeat = Math.abs(b - Math.round(b)) < 1e-6;
        if (sec.kind !== 'easy' || (d >= 1 && onBeat)) {
          note.bell = true;
          const hard = sec.kind === 'hard', last = hard && bi === 15;
          if (hard && (d >= 4 || (bi === 7 && ni === 1))) {
            // a double: the note's lane and one more (the outer pair when the note is in the middle)
            const pair = lane === 1 ? [0, 2] : [lane, 1];
            for (const l of pair) add({ beat: b, lane: l, m, dbl: true, pair: pair.slice() }, sec);
          } else add({ beat: b, lane, m }, sec);
          if (hard && !last) {
            if (d === 2) add({ beat: b + 1, lane: (lane + 1 + (bi % 2)) % 3, echo: true }, sec);
            if (d >= 4) { add({ beat: b + 2, lane: (lane + 1) % 3, echo: true }, sec); add({ beat: b + 3, lane: (lane + 2) % 3, echo: true }, sec); }
          }
        }
        b += d;
      });
    });
  }
  chart.sort((a, b) => a.beat - b.beat || a.lane - b.lane);
  chart.forEach((n, i) => { n.i = i; n.t = beatT(n.beat); });
  return { melody, chart };
}
const SONG = buildSong();

// ---- a play of the song
// phase: idle, play, fail (harmony ran out), done (the take-off)
const S = { notes: [], phase: 'idle', harmony: 0, combo: 0, maxCombo: 0, score: 0, max: 0, counts: null, next: 0, ev: [], best: 0, newBest: false, failT: 0 };
const comboBonus = c => Math.min(0.5, Math.floor(c / 10) * 0.05);
function newSong() {
  S.notes = SONG.chart.map(n => Object.assign({}, n, { res: null }));
  S.phase = 'play'; S.harmony = TUNE.harmony0; S.combo = 0; S.maxCombo = 0; S.score = 0; S.next = 0; S.failT = 0; S.newBest = false;
  S.counts = { perfect: 0, good: 0, miss: 0, oops: 0 };
  S.ev.length = 0;
  // a perfect run's score (the grade is measured against it)
  let c = 0; S.max = 0; for (let i = 0; i < S.notes.length; i++) { c++; S.max += Math.round(100 * (1 + comboBonus(c))); }
}
// presses before the first bell is near (the intro and count-in) and after the last are free
const firstT = () => SONG.chart[0].t - SPB, lastT = () => SONG.chart[SONG.chart.length - 1].t + TUNE.good;
// press lane at song time t. Returns null when ignored, else the result: 'perfect', 'good' or 'oops'
function press(lane, t) {
  if (S.phase !== 'play' || !(lane >= 0 && lane < LANES)) return null;
  t += TUNE.offset;
  update(t);
  if (S.phase !== 'play' || t < firstT() || t > lastT()) return null;
  // the nearest bell in this lane inside the Good window
  let best = null, bd = 1e9;
  for (let i = S.next; i < S.notes.length; i++) {
    const n = S.notes[i]; if (n.t - t > TUNE.good) break;
    if (n.res || n.lane !== lane) continue;
    const d = Math.abs(n.t - t); if (d <= TUNE.good && d < bd) { bd = d; best = n; }
  }
  if (!best) {
    S.counts.oops++; S.combo = 0; S.score = Math.max(0, S.score - TUNE.scoreOops); hurt(TUNE.lossOops, t);
    S.ev.push({ k: 'oops', lane, t });
    return 'oops';
  }
  const res = bd <= TUNE.perfect ? 'perfect' : 'good';
  best.res = res; best.dt = t - best.t; S.counts[res]++;
  S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
  S.score += Math.round((res === 'perfect' ? 100 : 50) * (1 + comboBonus(S.combo)));
  S.harmony = Math.min(1, S.harmony + (res === 'perfect' ? TUNE.gainPerfect : TUNE.gainGood));
  S.ev.push({ k: 'hit', lane, res, n: best, dt: best.dt, combo: S.combo, t });
  return res;
}
function hurt(v, t) {
  S.harmony -= v;
  if (t < GRACE_END) S.harmony = Math.max(S.harmony, TUNE.floor);
  if (S.harmony <= 0) { S.harmony = 0; S.phase = 'fail'; S.failT = t; S.ev.push({ k: 'fail', t }); }
}
// advance to song time t: bells that slid past are missed; after the last bell, the take-off
function update(t) {
  if (S.phase !== 'play') return;
  while (S.next < S.notes.length && S.notes[S.next].res) S.next++;
  for (let i = S.next; i < S.notes.length; i++) {
    const n = S.notes[i]; if (t - n.t <= TUNE.good) break;
    if (n.res) continue;
    n.res = 'miss'; S.counts.miss++; S.combo = 0; hurt(TUNE.lossMiss, n.t + TUNE.good);
    S.ev.push({ k: 'miss', lane: n.lane, n, t });
    if (S.phase !== 'play') return;
  }
  while (S.next < S.notes.length && S.notes[S.next].res) S.next++;
  if (S.next >= S.notes.length && t >= beatT(SONG_END)) {
    S.phase = 'done';
    if (S.score > S.best) { S.best = S.score; S.newBest = true; }
    S.ev.push({ k: 'done', t });
  }
}
const pct = () => S.max ? S.score / S.max : 0;
const stars = () => S.phase !== 'done' ? 0 : pct() >= STAR3 ? 3 : pct() >= STAR2 ? 2 : 1;
const fullCombo = () => S.phase === 'done' && S.counts.miss === 0 && S.counts.oops === 0;
// where in the song a time is: the section's name, or '' in the intro and take-off
function sectionAt(t) { const b = t / SPB; let s = ''; for (const x of SECTIONS) if (b >= x.at - 1) s = x.name; return b >= SONG_END ? '' : s; }

// ---- players: lists of presses [{t, lane}] for a whole song. 'human' rings each bell with a timing error of sigma (s),
// now and then the wrong lane (laneErr) or not at all (skip), and sometimes a stray extra press (extra).
// The exploit players: 'masher' (random lanes at rate presses a second), 'both' (every lane on every beat or eighth),
// 'oneLane' (every bell on time, but always the middle lane), 'bothOnBells' (every lane on time for every bell),
// 'rhythm' (every bell on time in a random lane: the rhythm without reading the lanes), 'alternate' (lanes in turn).
function playerPresses(kind, seed = 1, o = {}) {
  const r = mulberry32(seed * 977 + 3), out = [], gauss = () => { let u = 0; for (let k = 0; k < 6; k++) u += r(); return (u - 3) / Math.sqrt(0.5); };
  const t0 = 0, t1 = beatT(SONG_END) + 0.2, chart = SONG.chart;
  if (kind === 'perfect') for (const n of chart) out.push({ t: n.t, lane: n.lane });
  else if (kind === 'human') {
    const sig = o.sigma ?? 0.04, laneErr = o.laneErr ?? 0, skip = o.skip ?? 0, extra = o.extra ?? 0;
    for (const n of chart) {
      if (r() < skip) continue;
      const lane = r() < laneErr ? (n.lane + 1 + (r() < 0.5 ? 0 : 1)) % 3 : n.lane;
      out.push({ t: n.t + gauss() * sig, lane });
      if (r() < extra) out.push({ t: n.t + (0.2 + r() * 0.15) * (r() < 0.5 ? -1 : 1), lane: Math.floor(r() * 3) });
    }
  } else if (kind === 'masher') { const rate = o.rate ?? 8; for (let t = t0; t < t1; t += 1 / rate) out.push({ t: t + r() * 0.02, lane: Math.floor(r() * 3) }); }
  else if (kind === 'both') { const step = SPB * (o.eighths ? 0.5 : 1); for (let b = 0; b * step < t1; b++) for (let l = 0; l < 3; l++) out.push({ t: b * step, lane: l }); }
  else if (kind === 'oneLane') for (const n of chart) out.push({ t: n.t, lane: 1 });
  else if (kind === 'bothOnBells') { const seen = new Set(); for (const n of chart) { if (seen.has(n.beat)) continue; seen.add(n.beat); for (let l = 0; l < 3; l++) out.push({ t: n.t, lane: l }); } }
  else if (kind === 'rhythm') { const seen = new Set(); for (const n of chart) { if (seen.has(n.beat)) continue; seen.add(n.beat); out.push({ t: n.t, lane: Math.floor(r() * 3) }); } }
  else if (kind === 'alternate') { const rate = o.rate ?? 6; let l = 0; for (let t = t0; t < t1; t += 1 / rate) { out.push({ t, lane: l }); l = (l + 1) % 3; } }
  out.sort((a, b) => a.t - b.t);
  return out;
}
// play a whole song with a list of presses (tests); returns the outcome
function playSongWith(presses) {
  newSong();
  for (const p of presses) { if (S.phase !== 'play') break; press(p.lane, p.t - TUNE.offset); }
  update(beatT(SONG_BEATS));
  return { phase: S.phase, done: S.phase === 'done', score: S.score, pct: pct(), stars: stars(), fc: fullCombo(), counts: Object.assign({}, S.counts), maxCombo: S.maxCombo, failT: S.failT, harmony: S.harmony };
}
