// =====================================================================================
//  The rules, DOM-free (tests load this file in Node): the sequence, its playback rhythm,
//  presses, rounds, the goal, the score and the best, plus the bot players that keep the
//  exploits honest and play the dev demo. Events go to S.ev for the game to turn into light and sound.
// =====================================================================================
const NB = 6;                 // bulbs on the tree
const GOAL = 12;              // repeat a sequence this long to light the whole tree: one strand a round (tools/test.mjs checks the players against it)
const PERFECT = 24;           // keep going past the goal, a golden ball a round, to this for a perfect tree
const SPEED_EVERY = 4;        // the playback gets quicker every this many rounds
const BULB_NAMES = ['GOLD', 'RED', 'GREEN', 'BLUE', 'SILVER', 'PINK'];

// phases: idle (no run yet), show (the tree plays the sequence), input (your turn), clear (round done, the next one comes), over (a wrong bulb)
const S = { seq: [], step: 0, phase: 'idle', score: 0, best: 0, bestAtStart: 0, newBest: false, seed: 1, rnd: Math.random, ev: [], presses: 0 };

function newRun(seed) {
  S.rnd = mulberry32(seed * 7919 + 13); S.seed = seed;
  S.seq = []; S.step = 0; S.phase = 'idle'; S.score = 0; S.bestAtStart = S.best; S.newBest = false; S.presses = 0;
  S.ev.length = 0;
}
// the next light: any bulb, but never the same one three times running (two flashes in a row are fine, three blur together)
function nextBulb() {
  const n = S.seq.length;
  for (;;) { const b = Math.floor(S.rnd() * NB); if (!(n >= 2 && S.seq[n - 1] === b && S.seq[n - 2] === b)) return b; }
}
// add one light to the end and play the whole sequence again
function nextRound() {
  if (S.phase === 'over' || S.phase === 'show' || S.phase === 'input') return false;
  S.seq.push(nextBulb()); S.step = 0; S.phase = 'show';
  S.ev.push({ k: 'round', n: S.seq.length });
  return true;
}
// the playback is over: your turn
function beginInput() {
  if (S.phase !== 'show') return false;
  S.phase = 'input'; S.step = 0; S.ev.push({ k: 'input', n: S.seq.length });
  return true;
}
// press bulb b. Returns null when ignored (not your turn), else 'ok', 'clear' (the whole sequence repeated),
// 'goal' (the clear that lights the tree), 'perfect' (the clear that hangs the last golden ball) or 'wrong' (the run is over).
function press(b) {
  if (S.phase !== 'input' || !(b >= 0 && b < NB)) return null;
  S.presses++;
  const want = S.seq[S.step];
  if (b !== want) { S.phase = 'over'; S.ev.push({ k: 'wrong', b, want, step: S.step, n: S.seq.length }); return 'wrong'; }
  S.step++;
  S.ev.push({ k: 'ok', b, step: S.step, n: S.seq.length });
  if (S.step < S.seq.length) return 'ok';
  S.score = S.seq.length; S.phase = 'clear';
  if (S.score > S.best) S.best = S.score;
  // the moment this run first beats the best you had when it started (not on a first ever run)
  if (S.score > S.bestAtStart && !S.newBest) { S.newBest = true; if (S.bestAtStart > 0) S.ev.push({ k: 'best', n: S.score }); }
  const goal = S.score === GOAL, perfect = S.score === PERFECT;
  S.ev.push({ k: 'clear', n: S.score, goal, perfect });
  return goal ? 'goal' : perfect ? 'perfect' : 'clear';
}
// the playback rhythm for a sequence of n lights (seconds): how long each light is on, the dark gap between two,
// and the pause before the first. A step quicker every SPEED_EVERY rounds (rounds 5, 9, 13, 17, 21), then steady.
const SPEED_ON = [0.44, 0.37, 0.31, 0.27, 0.24, 0.22], SPEED_GAP = [0.17, 0.145, 0.125, 0.11, 0.1, 0.09];
const speedTier = n => Math.min(SPEED_ON.length - 1, Math.floor(Math.max(0, n - 1) / SPEED_EVERY));
function showTiming(n) {
  const k = speedTier(n);
  return { on: SPEED_ON[k], gap: SPEED_GAP[k], lead: 0.6 };
}
const showLength = n => { const t = showTiming(n); return t.lead + n * t.on + (n - 1) * t.gap; };

// ---- players. 'perfect' is always right; 'span' holds `span` lights easily and slips more for every light past that
// (a person); 'masher' presses any bulb; 'spam' presses bulb 1 every time; with early: true a player also presses
// during playback (those presses must do nothing).
function makeBot(kind, seed, span = 7) { return { kind, span, rnd: mulberry32(seed * 31 + 7) }; }
function botPick(bot) {
  const want = S.seq[S.step], r = bot.rnd;
  if (bot.kind === 'perfect') return want;
  if (bot.kind === 'spam') return 0;
  if (bot.kind === 'masher') return Math.floor(r() * NB);
  // span: nearly always right inside the span, then 12% more likely to slip for each light past it
  const slip = S.step < bot.span ? 0.003 : 0.12 + 0.08 * (S.step - bot.span);
  return r() < slip ? (want + 1 + Math.floor(r() * (NB - 1))) % NB : want;
}
// a whole run as fast as the rules allow (tests). max caps endless runs.
function botRun(kind, seed, opt = {}) {
  newRun(seed); const bot = makeBot(kind, seed, opt.span), max = opt.max || 40;
  while (S.seq.length < max) {
    nextRound();
    if (opt.early) for (let i = 0; i < 3; i++) press(Math.floor(bot.rnd() * NB));
    beginInput();
    while (S.phase === 'input') press(botPick(bot));
    if (S.phase === 'over') break;
  }
  return { score: S.score, goal: S.score >= GOAL, perfect: S.score >= PERFECT, presses: S.presses };
}
