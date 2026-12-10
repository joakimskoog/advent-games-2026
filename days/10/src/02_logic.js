// =====================================================================================
//  The rules, DOM-free (tests load this file in Node): deal, flip, match, miss, moves and
//  stars, plus the bot players that keep the star thresholds honest and play the dev demo.
//  Events go to B.ev for the game to turn into motion, sparkle and sound.
// =====================================================================================
const ICONS = ['bell', 'star', 'mitten', 'cane', 'bauble', 'gift', 'ginger', 'stocking'];
const NAMES = { bell: 'BELLS', star: 'STARS', mitten: 'MITTENS', cane: 'CANDY CANES', bauble: 'BAUBLES', gift: 'PRESENTS', ginger: 'GINGERBREAD', stocking: 'STOCKINGS' };
const COLS = 4, ROWS = 4, NPAIRS = ICONS.length;
const STARS = { three: 16, two: 24 };          // moves for 3 and 2 stars (tools/test.mjs checks the players land where they should)
const MISS_HOLD = 0.9;                         // seconds a miss stays face up before it turns back

const B = { cards: [], open: [], moves: 0, pairs: 0, streak: 0, bestStreak: 0, misses: 0, done: false, seed: 1, order: [], ev: [] };

function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function deal(seed) {
  const rnd = mulberry32(seed * 7919 + 13);
  const icons = shuffle(ICONS.flatMap(k => [k, k]), rnd);
  B.cards = icons.map((icon, i) => ({ i, icon, up: false, matched: false }));
  Object.assign(B, { open: [], moves: 0, pairs: 0, streak: 0, bestStreak: 0, misses: 0, done: false, seed, order: [] });
  B.ev.length = 0;
}
// Turn card i face up. Returns null when it turned, else why not ('done', 'none', 'matched', 'up').
function flip(i) {
  const c = B.cards[i];
  if (B.done) return 'done';
  if (!c) return 'none';
  if (c.matched) return 'matched';
  if (B.open.length === 2) hideOpen();          // a tap during a miss's beat turns that pair back at once
  if (c.up) return 'up';
  c.up = true; B.open.push(i); B.ev.push({ k: 'flip', i });
  if (B.open.length === 2) {
    const a = B.cards[B.open[0]], b = B.cards[B.open[1]];
    B.moves++;
    if (a.icon === b.icon) {
      a.matched = b.matched = true; B.pairs++; B.streak++; B.bestStreak = Math.max(B.bestStreak, B.streak);
      B.order.push(a.icon); B.open = [];
      B.ev.push({ k: 'match', a: a.i, b: b.i, icon: a.icon, n: B.pairs, streak: B.streak });
      if (B.pairs === NPAIRS) { B.done = true; B.ev.push({ k: 'win', moves: B.moves }); }
    } else {
      B.streak = 0; B.misses++;
      B.ev.push({ k: 'miss', a: a.i, b: b.i });
    }
  }
  return null;
}
// a miss turns back (after MISS_HOLD, or at once on the next tap)
function hideOpen() {
  if (B.open.length < 2) return false;
  for (const j of B.open) B.cards[j].up = false;
  B.ev.push({ k: 'hide', a: B.open[0], b: B.open[1] });
  B.open = [];
  return true;
}
const starsFor = moves => moves <= STARS.three ? 3 : moves <= STARS.two ? 2 : 1;

// ---- players. kind: 'perfect' remembers every card it has seen; 'goldfish' only the last few;
// 'random' remembers nothing and flips any face-down card; 'masher' taps anywhere, even on open and matched cards.
function makeBot(kind, seed, mem) {
  return { kind, mem: mem != null ? mem : kind === 'perfect' ? 99 : kind === 'goldfish' ? 4 : 0, seen: [], rnd: mulberry32(seed * 31 + 7) };
}
function botSee(bot, i) {
  if (!bot.mem) return;
  const k = bot.seen.indexOf(i); if (k >= 0) bot.seen.splice(k, 1);
  bot.seen.push(i); if (bot.seen.length > bot.mem) bot.seen.shift();
}
function botPick(bot) {
  const pick = a => a[Math.floor(bot.rnd() * a.length)];
  if (bot.kind === 'masher') return Math.floor(bot.rnd() * B.cards.length);
  const one = B.open.length === 1 ? B.open[0] : -1;
  const hidden = B.cards.filter(c => !c.matched && c.i !== one).map(c => c.i);
  if (bot.kind === 'random') return pick(hidden);
  const known = bot.seen.filter(j => !B.cards[j].matched && j !== one);
  const fresh = hidden.filter(j => known.indexOf(j) < 0);
  if (one >= 0) {
    const mate = known.find(j => B.cards[j].icon === B.cards[one].icon);
    if (mate != null) return mate;
    return pick(fresh.length ? fresh : hidden);
  }
  for (let x = 0; x < known.length; x++) for (let y = x + 1; y < known.length; y++) if (B.cards[known[x]].icon === B.cards[known[y]].icon) return known[x];
  return pick(fresh.length ? fresh : hidden);
}
// one bot turn (one card); returns the index it tried
function botStep(bot) {
  const i = botPick(bot);
  if (!flip(i)) botSee(bot, i);
  return i;
}
// a whole round, as fast as the rules allow (tests)
function botGame(kind, seed, mem) {
  deal(seed); const bot = makeBot(kind, seed, mem); let taps = 0;
  while (!B.done && taps < 5000) { botStep(bot); taps++; }
  return { moves: B.moves, stars: starsFor(B.moves), taps, bestStreak: B.bestStreak };
}
