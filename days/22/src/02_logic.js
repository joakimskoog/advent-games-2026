// =====================================================================================
//  The rules, with no DOM (the tests run them in Node). An evening is four hours at the stall, 16:00 to 20:00; each
//  hour is a round with a coin goal and its own customers (the same ones every time you play that hour).
//  Customers come to the three places at the counter, each with an order: one, two or three gifts, each a toy in a
//  paper with a ribbon. Their patience runs down while they wait. You tap what the elf should do next (up to three
//  things ahead): fetch a toy, a paper or a ribbon to the wrapping table, hand the finished gift to a customer, or bin
//  it. Laying paper on a toy starts the fold: three taps while the marker is in the green. Two misses, mashing or
//  dawdling crumple it into a lumpy gift that only the bin will take.
//  step(S, dt, inp) is the whole of the rules; inp = { acts: [{ k, v }], tap: n, undo: bool }.
// =====================================================================================
const TUNE = {
  speed: 76,                 // the elf's walk, px/s
  tGrab: 0.22,               // take a toy, a paper or a ribbon off its rack
  tPlace: 0.2,               // set a toy on the table (or put a gift back)
  tPaper: 0.3,               // lay the paper out
  tTie: 0.4,                 // tie the ribbon and the bow
  tLift: 0.16,               // pick the gift up off the table
  tHand: 0.3,                // hand it over the counter
  tBin: 0.22,
  queue: 3,                  // things the elf remembers after the one it's doing
  fold: { period: 1.3, zone: 0.3, hits: 3, misses: 3, mash: 0.18, idle: 2, late: 0.1 },  // idle: sweeps with no tap count as a miss; late: the most a tap is back-dated
  coin: { gift: 5, heart: 1, neat: 1, order: 2, santa: 10 },
  reject: 0.25,              // patience lost when you hand over the wrong gift
  refill: 0.2,               // patience regained with each right one
  walkIn: 0.8, walkOut: 0.9, // a customer stepping up to the counter, and away
  line: 3,                   // people who will wait in line behind the counter; more walk on by
  kidPat: 0.65, kidTip: 2,   // children: less patient, tip double
};
const TOYS = ['teddy', 'train', 'horse'], PAPERS = ['stripes', 'dots', 'stars'], RIBBONS = ['gold', 'silver', 'plum'];
const NAMES = { teddy: 'teddy bear', train: 'wooden train', horse: 'Dala horse', stripes: 'candy-stripe paper', dots: 'green dotted paper', stars: 'blue starry paper', gold: 'gold ribbon', silver: 'silver ribbon', plum: 'plum ribbon' };
// the hours: what's on the racks, how often people come, how big their orders are (1, 2 or 3 gifts), their patience
// (seconds, plus more for each extra gift), the goal and the coins for two and three stars
const HOURS = [
  { h: 16, name: 'Opening time', len: 70, toys: 2, papers: 2, ribbons: 1, gap: [11, 14], first: 1.2, size: [1, 0, 0], pat: [42, 0], kids: 0, goal: 28, stars: [28, 40, 46],
    news: 'Two toys, two papers, gold ribbon.' },
  { h: 17, name: 'After work', len: 75, toys: 3, papers: 3, ribbons: 2, gap: [9.5, 12.5], first: 1.2, size: [0.65, 0.35, 0], pat: [36, 16], kids: 0, goal: 40, stars: [40, 54, 68],
    news: 'New: the Dala horse, starry paper and silver ribbon. Some people want two gifts.' },
  { h: 18, name: 'Little ones', len: 75, toys: 3, papers: 3, ribbons: 3, gap: [8.5, 11.5], first: 1, size: [0.6, 0.4, 0], pat: [38, 16], kids: 0.4, goal: 46, stars: [46, 62, 76],
    news: 'New: plum ribbon. Children are in a hurry, but they tip double.' },
  { h: 19, name: 'The last rush', len: 90, toys: 3, papers: 3, ribbons: 3, gap: [8.5, 11.5], first: 1, size: [0.45, 0.4, 0.15], pat: [36, 15], kids: 0.25, goal: 60, stars: [60, 75, 90],
    rush: [14, 34, 5.5], quiet: 40.5, santa: 52.5, news: 'The crowd is out, and some want three gifts. Then, at 19:35, Santa comes for three gifts of his own.' },
];
const LAST_CALL = 9;         // no new customers this many seconds before the hour ends

// ---- the stall, in core px (180x184). Customers stand behind the counter; the elf works on the floor in front of it.
const CW = 180, CH = 184;
const SLOT_X = [30, 90, 150];
const COUNTER_Y = 86;        // the counter's top edge
const HAND_Y = 104;          // where the elf stands to hand a gift over
const WORK_Y = 117;          // where the elf stands at a rack or the table
const ROW0 = 124, ROW_H = 20;  // the racks' rows
const COLS = { toys: [0, 34], paper: [36, 70], table: [72, 108], ribbon: [110, 144], bin: [146, 180] };
const colX = k => (COLS[k][0] + COLS[k][1]) / 2;
const TABLE_X = colX('table');
const rowY = i => ROW0 + i * ROW_H + ROW_H / 2;

// ---- random numbers: separate streams for the customers (fixed per hour), the fold's green zone, and the looks
function rnd(S, k = 'rc') { S[k] = S[k] + 0x6D2B79F5 | 0; let t = Math.imul(S[k] ^ S[k] >>> 15, 1 | S[k]); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const rr = (S, a, b, k) => a + (b - a) * rnd(S, k);
const pickOf = (S, a, n = a.length, k) => a[Math.floor(rnd(S, k) * n)];

const S = {};
function newHour(i, seed = 22) {
  const H = HOURS[i];
  for (const k in S) delete S[k];
  Object.assign(S, {
    hour: i, H, t: 0, coins: 0, rc: (seed * 1000 + i * 77) | 0, rf: (seed * 31 + i * 5 + 9) | 0, rl: (seed * 7 + i * 13) | 0,
    slots: [null, null, null], line: [], nextArr: H.first, rushOn: false, last: false, santa: 0, santaC: null, quiet: false,
    q: [], cur: null, elf: { x: TABLE_X, y: WORK_Y, face: 0, fx: 1, carry: null, walk: 0, work: 0 },
    table: null, fold: null, ev: [], done: false, passed: false, nid: 1,
    stats: { served: 0, gifts: 0, walkouts: 0, rejects: 0, botched: 0, neat: 0, turned: 0, tips: 0, fails: 0, folds: 0, santa: 0, madeWay: 0 },
  });
  return S;
}
const avail = (S0, k) => k === 'toy' ? TOYS.slice(0, S0.H.toys) : k === 'paper' ? PAPERS.slice(0, S0.H.papers) : RIBBONS.slice(0, S0.H.ribbons);
const hearts = c => c.p <= 0 ? 0 : Math.max(1, Math.ceil(3 * c.p / c.pmax - 1e-9));
const done = it => !!(it && !it.botch && it.paper && it.folded && it.ribbon);
const matches = (it, l) => !l.done && l.toy === it.toy && l.paper === it.paper && l.ribbon === it.ribbon;
const starsOf = S0 => S0.coins >= S0.H.stars[2] ? 3 : S0.coins >= S0.H.stars[1] ? 2 : S0.coins >= S0.H.stars[0] ? 1 : 0;
const atCounter = c => c && (c.st === 'wait' || c.st === 'in');

function makeCustomer(S0, kind) {
  const H = S0.H;
  let n = 1;
  if (kind === 'santa') n = 3;
  else { const r = rnd(S0); n = r < H.size[0] ? 1 : r < H.size[0] + H.size[1] ? 2 : 3; }
  if (!kind) kind = rnd(S0) < H.kids ? 'kid' : 'adult';
  if (kind === 'kid') n = Math.min(n, 2);
  const lines = [];
  for (let i = 0; i < n; i++) lines.push({ toy: pickOf(S0, TOYS, H.toys), paper: pickOf(S0, PAPERS, H.papers), ribbon: pickOf(S0, RIBBONS, H.ribbons), done: false });
  let pmax = H.pat[0] + H.pat[1] * (n - 1);
  if (kind === 'kid') pmax *= TUNE.kidPat;
  if (kind === 'santa') pmax = 70;
  const look = { skin: Math.floor(rnd(S0, 'rl') * 5), coat: Math.floor(rnd(S0, 'rl') * 8), hat: Math.floor(rnd(S0, 'rl') * 7), hair: Math.floor(rnd(S0, 'rl') * 4), scarf: Math.floor(rnd(S0, 'rl') * 5), from: rnd(S0, 'rl') < 0.5 ? -1 : 1 };
  return { id: S0.nid++, kind, lines, p: pmax, pmax, st: 'line', t: 0, look, happy: false, got: 0, mood: 0 };
}

// ---- the elf's to-do list. Each action is a few legs: walk somewhere, work a moment, then something happens.
const stationAt = (k, v) => k === 'toy' ? [colX('toys'), WORK_Y] : k === 'paper' ? [colX('paper'), WORK_Y] : k === 'ribbon' ? [colX('ribbon'), WORK_Y] : k === 'bin' ? [colX('bin'), WORK_Y] : k === 'give' ? [SLOT_X[v], HAND_Y] : [TABLE_X, WORK_Y];
function enqueue(S0, a) {
  if (S0.done) return false;
  const ev = (why) => { S0.ev.push({ k: 'fail', why, a }); S0.stats.fails++; return false; };
  if (S0.fold) return ev('folding');
  if (S0.q.length >= TUNE.queue) return ev('full');
  if (a.k === 'toy' || a.k === 'paper' || a.k === 'ribbon') { if (!avail(S0, a.k).includes(a.v)) return ev('locked'); }
  else if (a.k === 'give') { if (!atCounter(S0.slots[a.v])) return ev('nobody'); }
  else if (a.k !== 'bin') return false;
  S0.q.push({ k: a.k, v: a.v }); S0.ev.push({ k: 'queued', a });
  return true;
}
// when an action comes up: check it still makes sense, and lay out its legs
function begin(S0, a) {
  const T = S0.table, e = S0.elf, fail = why => { S0.ev.push({ k: 'fail', why, a }); S0.stats.fails++; return null; };
  const legs = [];
  const at = (k, v, t, fn) => { const [x, y] = stationAt(k, v); legs.push({ x, y, t, fn }); };
  if (a.k === 'toy') {
    if (T) return fail(T.botch ? 'lumpy' : 'busy');
    at('toy', a.v, TUNE.tGrab, () => { e.carry = { t: 'toy', v: a.v }; S0.ev.push({ k: 'grab', a }); });
    at('table', 0, TUNE.tPlace, () => { e.carry = null; S0.table = { toy: a.v, paper: null, folded: false, ribbon: null, botch: false, neat: false, fold: 0 }; S0.ev.push({ k: 'place', a }); });
  } else if (a.k === 'paper') {
    if (!T) return fail('noToy');
    if (T.botch) return fail('lumpy');
    at('paper', a.v, TUNE.tGrab, () => { e.carry = { t: 'paper', v: a.v }; S0.ev.push({ k: 'grab', a }); });
    at('table', 0, TUNE.tPaper, () => {
      e.carry = null; const T2 = S0.table;
      if (!T2 || T2.botch) { S0.ev.push({ k: 'fail', why: 'noToy', a }); return; }
      if (T2.paper) return botch(S0, 'double');
      T2.paper = a.v; S0.ev.push({ k: 'paper', a });
      S0.fold = { t: 0, hits: 0, miss: 0, zone: 0.5, last: -9, idle: 0 }; S0.stats.folds++;
      S0.ev.push({ k: 'foldStart' });
      return 'fold';
    });
  } else if (a.k === 'ribbon') {
    if (!T) return fail('noGift');
    if (T.botch) return fail('lumpy');
    at('ribbon', a.v, TUNE.tGrab, () => { e.carry = { t: 'ribbon', v: a.v }; S0.ev.push({ k: 'grab', a }); });
    at('table', 0, TUNE.tTie, () => {
      e.carry = null; const T2 = S0.table;
      if (!T2 || T2.botch) { S0.ev.push({ k: 'fail', why: 'noGift', a }); return; }
      if (!T2.paper || !T2.folded) return botch(S0, 'bare');
      if (T2.ribbon) return botch(S0, 'twice');
      T2.ribbon = a.v; S0.ev.push({ k: 'tie', a });
    });
  } else if (a.k === 'give') {
    if (!T) return fail('noGift');
    if (T.botch) return fail('lumpy');
    if (!done(T)) return fail('notReady');
    if (!atCounter(S0.slots[a.v])) return fail('nobody');
    at('table', 0, TUNE.tLift, () => { e.carry = { t: 'gift', item: S0.table }; S0.table = null; S0.ev.push({ k: 'lift' }); });
    at('give', a.v, TUNE.tHand, () => handOver(S0, a.v));
  } else if (a.k === 'bin') {
    if (!T) return fail('empty');
    at('table', 0, TUNE.tLift, () => { e.carry = { t: 'gift', item: S0.table }; S0.table = null; S0.ev.push({ k: 'lift' }); });
    at('bin', 0, TUNE.tBin, () => { const it = e.carry && e.carry.item; e.carry = null; S0.ev.push({ k: 'bin', botch: !!(it && it.botch) }); });
  } else if (a.k === 'back') {
    at('table', 0, TUNE.tPlace, () => { const it = e.carry && e.carry.item; e.carry = null; if (it && !S0.table) { S0.table = it; S0.ev.push({ k: 'back' }); } });
  }
  return { a, legs, li: 0, ph: 'walk', w: 0 };
}
function botch(S0, why) {
  const T = S0.table; T.botch = true; S0.fold = null; S0.stats.botched++;
  S0.ev.push({ k: 'botch', why });
}
function handOver(S0, i) {
  const e = S0.elf, it = e.carry && e.carry.item, c = S0.slots[i];
  if (!it) return;
  const line = atCounter(c) ? c.lines.find(l => matches(it, l)) : null;
  if (!line) {
    if (atCounter(c)) { c.p = Math.max(0.01, c.p - c.pmax * TUNE.reject); c.mood = -1; S0.stats.rejects++; S0.ev.push({ k: 'reject', i, cid: c.id }); }
    else S0.ev.push({ k: 'gone', i });
    S0.cur = null; const b = begin(S0, { k: 'back' }); S0.cur = b; e.work = 0;
    return 'back';
  }
  e.carry = null; line.done = true; c.got++;
  const h = hearts(c), tipK = c.kind === 'kid' ? TUNE.kidTip : 1;
  let gain = TUNE.coin.gift + h * TUNE.coin.heart * tipK + (it.neat ? TUNE.coin.neat : 0);
  const all = c.got === c.lines.length;
  if (all) gain += TUNE.coin.order * (c.lines.length - 1) + (c.kind === 'santa' ? TUNE.coin.santa : 0);
  S0.coins += gain; S0.stats.gifts++; S0.stats.tips += h * TUNE.coin.heart * tipK; if (it.neat) S0.stats.neat++;
  c.p = Math.min(c.pmax, c.p + c.pmax * TUNE.refill); c.mood = 1;
  S0.ev.push({ k: 'give', i, cid: c.id, gain, hearts: h, neat: it.neat, all, kind: c.kind });
  if (all) { c.st = 'out'; c.t = 0; c.happy = true; S0.stats.served++; if (c.kind === 'santa') S0.stats.santa = 2; }
}

// ---- the fold: a marker sweeps across the bar and back; tap while it's in the green
const foldAt = t => { const p = (Math.max(0, t) / TUNE.fold.period) % 1; return p < 0.5 ? p * 2 : 2 - p * 2; };
const foldPos = f => foldAt(f.t);
const foldZone = S0 => S0.H.zone || TUNE.fold.zone;
// back: how long ago the tap really happened (a touch reaches the game a frame or two after the finger). It only ever
// helps: the tap hits if the marker was in the green when it happened or when the game got it (or in between)
function foldTap(S0, back = 0) {
  const f = S0.fold; if (!f) return;
  const half = foldZone(S0) / 2, t0 = Math.max(f.last > 0 ? f.last : 0, f.t - Math.min(back, TUNE.fold.late));
  const m = foldPos(f), inZone = [f.t, (t0 + f.t) / 2, t0].some(x => Math.abs(foldAt(x) - f.zone) <= half);
  const mash = f.t - f.last < TUNE.fold.mash, hit = inZone && !mash;
  f.last = f.t; f.idle = 0;
  if (hit) {
    f.hits++; S0.table.fold = f.hits; S0.ev.push({ k: 'foldHit', n: f.hits, off: Math.abs(m - f.zone) });
    if (f.hits >= TUNE.fold.hits) { S0.table.folded = true; S0.table.neat = f.miss === 0; S0.fold = null; S0.ev.push({ k: 'folded', neat: S0.table.neat }); endFold(S0); return; }
    f.zone = 0.2 + rnd(S0, 'rf') * 0.6;
  } else {
    f.miss++; S0.ev.push({ k: 'foldMiss', n: f.miss, mash, early: m < f.zone });
    if (f.miss >= TUNE.fold.misses) { botch(S0, 'crumple'); endFold(S0); }
  }
}
function endFold(S0) { if (S0.cur && S0.cur.ph === 'fold') S0.cur = null; }

function step(S0, dt, inp = {}) {
  if (S0.done) return;
  S0.t += dt;
  const H = S0.H, e = S0.elf;
  // ---- what you asked for
  if (inp.undo && S0.q.length) { const a = S0.q.pop(); S0.ev.push({ k: 'undo', a }); }
  if (inp.acts) for (const a of inp.acts) enqueue(S0, a);
  if (Array.isArray(inp.tap)) for (const b of inp.tap) foldTap(S0, b);
  else for (let i = 0; i < (inp.tap || 0); i++) foldTap(S0);
  // ---- customers: arrivals (faster in the rush), Santa, the line, the counter
  const end = H.len - LAST_CALL;
  if (!S0.last && S0.t >= end) { S0.last = true; S0.ev.push({ k: 'lastCall' }); }
  if (H.rush && !S0.rushOn && S0.t >= H.rush[0] && S0.t < H.rush[1]) { S0.rushOn = true; S0.ev.push({ k: 'rush' }); }
  if (H.rush && S0.rushOn && S0.t >= H.rush[1]) S0.rushOn = false;
  // Santa, the evening's last guest: first the square goes quiet (nobody new comes) and his sleigh is seen; then he
  // lands, everyone at the counter makes way (no harm done), and he steps up to the middle, alone, until closing
  if (H.quiet && !S0.quiet && S0.t >= H.quiet) { S0.quiet = true; S0.ev.push({ k: 'quiet' }); }
  if (H.santa && !S0.santa && S0.t >= H.santa) {
    S0.santa = 1; S0.santaC = makeCustomer(S0, 'santa');
    for (let i = 0; i < 3; i++) { const c = S0.slots[i]; if (c && c.st !== 'out') { c.st = 'out'; c.t = 0; c.happy = true; c.away = true; S0.ev.push({ k: 'makeWay', i, cid: c.id }); } }
    S0.stats.madeWay = S0.line.length; S0.line = [];
    S0.ev.push({ k: 'santa' });
  }
  if (S0.santaC && !S0.slots[1]) {
    const n = S0.santaC; S0.santaC = null; n.st = 'in'; n.t = 0; n.slot = 1; S0.slots[1] = n;
    n.p = n.pmax = Math.max(12, H.len - S0.t); S0.stats.santa = 1;
    S0.ev.push({ k: 'step', i: 1, cid: n.id, kind: n.kind });
  }
  if (!S0.last && !S0.quiet) {
    S0.nextArr -= dt;
    if (S0.nextArr <= 0) {
      const g = S0.rushOn ? [H.rush[2], H.rush[2] + 1.5] : H.gap;
      S0.nextArr = rr(S0, g[0], g[1]);
      const c = makeCustomer(S0);
      if (S0.line.length < TUNE.line) { S0.line.push(c); S0.ev.push({ k: 'arrive', cid: c.id }); }
      else { S0.stats.turned++; S0.ev.push({ k: 'turned' }); }
    }
  }
  for (let i = 0; i < 3; i++) {
    const c = S0.slots[i];
    if (!c) {
      if (S0.line.length && !S0.santa) {
        const n = S0.line.shift(); n.st = 'in'; n.t = 0; n.slot = i; S0.slots[i] = n; S0.ev.push({ k: 'step', i, cid: n.id, kind: n.kind });
      }
      continue;
    }
    if (c.st === 'in') { c.t += dt / TUNE.walkIn; if (c.t >= 1) { c.st = 'wait'; c.t = 0; } }
    if (c.st === 'in' || c.st === 'wait') {
      c.p -= dt;
      if (c.p <= 0) { c.p = 0; c.st = 'out'; c.t = 0; c.happy = false; S0.stats.walkouts++; S0.ev.push({ k: 'walkout', i, cid: c.id }); }
    } else if (c.st === 'out') { c.t += dt / TUNE.walkOut; if (c.t >= 1) S0.slots[i] = null; }
  }
  // ---- the elf
  if (S0.fold) {
    const f = S0.fold; f.t += dt;
    // dawdling: every couple of sweeps with no tap counts as a miss
    if (f.t - Math.max(0, f.last) >= TUNE.fold.period * TUNE.fold.idle * (f.idle + 1)) { f.idle++; f.miss++; S0.ev.push({ k: 'foldMiss', n: f.miss, idle: true }); if (f.miss >= TUNE.fold.misses) { botch(S0, 'crumple'); endFold(S0); } }
    e.work += dt;
  } else {
    if (!S0.cur && S0.q.length) { const a = S0.q.shift(); S0.cur = begin(S0, a); if (S0.cur) S0.ev.push({ k: 'start', a }); }
    const A = S0.cur;
    if (A && A.ph !== 'fold') {
      const L = A.legs[A.li];
      if (A.ph === 'walk') {
        const dx = L.x - e.x, dy = L.y - e.y, d = Math.hypot(dx, dy), s = TUNE.speed * dt;
        if (Math.abs(dx) > 0.5) { e.fx = dx > 0 ? 1 : -1; }
        e.face = Math.abs(dx) > Math.abs(dy) * 0.6 ? 1 : dy < 0 ? 2 : 0;
        if (d <= s) { e.x = L.x; e.y = L.y; A.ph = 'work'; A.w = 0; e.face = L.y < WORK_Y - 4 ? 2 : 0; }
        else { e.x += dx / d * s; e.y += dy / d * s; e.walk += s; }
      } else if (A.ph === 'work') {
        A.w += dt; e.work += dt;
        if (A.w >= L.t) {
          const r = L.fn();
          if (r === 'fold') A.ph = 'fold';
          else if (r === 'back') { /* handOver swapped in the walk back to the table */ }
          else if (S0.cur === A) { A.li++; if (A.li >= A.legs.length) S0.cur = null; else { A.ph = 'walk'; } }
        }
      }
    } else if (!A) {
      e.face = e.y < WORK_Y - 4 ? 2 : 0;
    }
  }
  // ---- the hour ends
  if (S0.t >= H.len) {
    S0.done = true; S0.passed = S0.coins >= H.goal;
    S0.ev.push({ k: 'end', passed: S0.passed, stars: starsOf(S0) });
  }
}

// =====================================================================================
//  Players, for the tests, the balance sims and the dev links. They see what a player sees: the orders, the hearts,
//  the table, the bar. They differ in how quickly they act, how far ahead they plan, how well they time a fold, how
//  often they misread an order, and which customer they serve first.
//   think   the most urgent customer it can still serve in time, plans three ahead, sharp folds
//   human   one of the two most urgent, plans two ahead, slower, a fold now and then too early or late, a misread in 25
//   sloppy  leftmost first, slow, folds at a guess more often, a misread in 12
//   glance  plays well but only looks every five or six seconds (the dishes): everything else waits, folds crumple
//   lazy    doesn't read orders: first toy, first paper, first ribbon, to whoever
//   masher  taps everything as fast as it can
//   idle    does nothing
// =====================================================================================
const BOTS = {
  think: { delay: [0.22, 0.35], depth: 3, sigma: 0.045, react: 0.16, err: 0, pick: 'urgent' },
  human: { delay: [0.45, 0.85], depth: 2, sigma: 0.07, react: 0.22, err: 0.04, pick: 'top2' },
  sloppy: { delay: [0.6, 1.1], depth: 2, sigma: 0.095, react: 0.3, err: 0.06, pick: 'left' },
  glance: { delay: [0.3, 0.5], depth: 3, sigma: 0.07, react: 0.2, err: 0.03, pick: 'top2', look: [5, 7], lookFor: 1.2 },
  lazy: { delay: [0.3, 0.6], depth: 3, sigma: 0.07, react: 0.2, err: 0, pick: 'lazy' },
  masher: { mash: [0.08, 0.22] },
  idle: { idle: true },
};
function gauss(r) { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / Math.sqrt(0.5); }
// the table as it will be once the queue has run (assuming every fold lands), and the order lines already on their
// way (a gift being made or handed over for them)
function projected(S0) {
  let T = S0.table ? { ...S0.table } : null;
  const claims = new Set(), e = S0.elf, c = e.carry;
  const claim = (it, v) => { const cu = S0.slots[v]; if (!it || !atCounter(cu)) return; const k = cu.lines.findIndex((l, j) => matches(it, l) && !claims.has(cu.id + ':' + j)); if (k >= 0) claims.add(cu.id + ':' + k); };
  if (c && c.t === 'gift' && S0.cur) { if (S0.cur.a.k === 'back') T = { ...c.item }; else if (S0.cur.a.k === 'give') claim(c.item, S0.cur.a.v); }
  if (S0.fold && T) T.folded = true;
  const acts = (S0.cur && S0.cur.ph !== 'fold' && !(c && c.t === 'gift') ? [S0.cur.a] : []).concat(S0.q);
  for (const a of acts) {
    if (a.k === 'toy') { if (!T) T = { toy: a.v, paper: null, folded: false, ribbon: null, botch: false }; }
    else if (a.k === 'paper') { if (T && !T.paper) { T.paper = a.v; T.folded = true; } }
    else if (a.k === 'ribbon') { if (T && T.folded && !T.ribbon) T.ribbon = a.v; }
    else if (a.k === 'give') { claim(T, a.v); T = null; }
    else if (a.k === 'bin') T = null;
  }
  return { T, claims };
}
function makeBot(kind, seed = 1) {
  const P = BOTS[kind], r = mulberry32(seed * 7919 + 13);
  const B = { wait: 0.5, tapAt: null, job: null, look: P.look ? 1 + r() * 3 : 0, lookT: 0 };
  // how urgent a customer is: seconds to spare. Santa always comes first (he tips 10 and leaves at closing)
  const urg = (S0, c) => c.kind === 'santa' ? -1e3 : c.p - 7.5 * c.lines.filter(l => !l.done).length;
  const misread = (k, v, S0) => { if (r() >= P.err) return v; const o = avail(S0, k).filter(x => x !== v); return o.length ? o[Math.floor(r() * o.length)] : v; };
  function chooseJob(S0, claims) {
    const open = c => c.lines.map((l, j) => !l.done && !claims.has(c.id + ':' + j) ? j : -1).filter(j => j >= 0);
    const cs = S0.slots.map((c, i) => ({ c, i })).filter(o => atCounter(o.c) && open(o.c).length);
    if (!cs.length) return null;
    // Santa's about to land: no point starting a gift that won't be done by then (a careful player reads the warning)
    if (P.pick !== 'lazy' && S0.H.santa && !S0.santa && S0.t + P.delay[1] * 12 > S0.H.santa) return null;
    let o;
    if (P.pick === 'left') o = cs[0];
    else if (P.pick === 'lazy') o = cs[Math.floor(r() * cs.length)];
    else {
      // the most urgent customer that can still be served in time (else the most urgent)
      cs.sort((a, b) => urg(S0, a.c) - urg(S0, b.c));
      const ok = cs.filter(o => o.c.p > 9 || o.c.kind === 'santa');
      const pool = ok.length ? ok : cs;
      o = P.pick === 'top2' && pool.length > 1 && pool[0].c.kind !== 'santa' && r() < 0.35 ? pool[1] : pool[0];
    }
    const l = o.c.lines[open(o.c)[0]];
    if (P.pick === 'lazy') return { cid: o.c.id, slot: o.i, want: { toy: avail(S0, 'toy')[0], paper: avail(S0, 'paper')[0], ribbon: avail(S0, 'ribbon')[0] } };
    return { cid: o.c.id, slot: o.i, want: { toy: misread('toy', l.toy, S0), paper: misread('paper', l.paper, S0), ribbon: misread('ribbon', l.ribbon, S0) } };
  }
  function nextAction(S0) {
    const { T, claims } = projected(S0);
    if (T && T.botch) return { k: 'bin' };
    if (!T) { B.job = chooseJob(S0, claims); return B.job ? { k: 'toy', v: B.job.want.toy } : null; }
    if (!B.job) B.job = { cid: -1, slot: -1, want: { toy: T.toy, paper: T.paper || avail(S0, 'paper')[0], ribbon: avail(S0, 'ribbon')[0] } };
    if (!T.paper) return { k: 'paper', v: B.job.want.paper };
    if (!T.ribbon) return T.folded ? { k: 'ribbon', v: B.job.want.ribbon } : null;
    // finished: to the customer it was for, or anyone whose order it matches, or the bin
    if (P.pick === 'lazy') { const cs = S0.slots.map((c, i) => atCounter(c) ? i : -1).filter(i => i >= 0); return cs.length ? { k: 'give', v: cs[Math.floor(r() * cs.length)] } : { k: 'bin' }; }
    const fits = S0.slots.map((c, i) => atCounter(c) && c.lines.some((l, j) => matches(T, l) && !claims.has(c.id + ':' + j)) ? i : -1).filter(i => i >= 0);
    if (!fits.length) return S0.cur || S0.q.length ? null : { k: 'bin' };
    const own = fits.find(i => S0.slots[i].id === B.job.cid);
    return { k: 'give', v: own != null ? own : fits.sort((a, b) => S0.slots[a].p - S0.slots[b].p)[0] };
  }
  return S0 => {
    const inp = { acts: [], tap: 0 };
    if (P.idle || S0.done) return inp;
    if (P.mash) {
      B.wait -= 1 / 60; if (B.wait > 0) return inp;
      B.wait = P.mash[0] + r() * (P.mash[1] - P.mash[0]);
      if (S0.fold) { inp.tap = 1; return inp; }
      const all = [...avail(S0, 'toy').map(v => ({ k: 'toy', v })), ...avail(S0, 'paper').map(v => ({ k: 'paper', v })), ...avail(S0, 'ribbon').map(v => ({ k: 'ribbon', v })), { k: 'give', v: 0 }, { k: 'give', v: 1 }, { k: 'give', v: 2 }, { k: 'bin' }];
      inp.acts.push(all[Math.floor(r() * all.length)]);
      return inp;
    }
    // looking away (the glance player): nothing happens until it looks back
    if (P.look) {
      if (B.lookT > 0) B.lookT -= 1 / 60;
      else { B.look -= 1 / 60; if (B.look <= 0) { B.look = P.look[0] + r() * (P.look[1] - P.look[0]); B.lookT = P.lookFor; } else return inp; }
    }
    if (S0.fold) {
      const f = S0.fold;
      if (B.tapAt == null || B.zone !== f.zone || B.hits !== f.hits + f.miss) {
        // the next time the marker crosses the middle of the green, after a moment to react, give or take
        B.zone = f.zone; B.hits = f.hits + f.miss;
        let t = f.t + P.react; const m = tt => { const p = (tt / TUNE.fold.period) % 1; return p < 0.5 ? p * 2 : 2 - p * 2; };
        for (let k = 0; k < 400 && Math.abs(m(t) - f.zone) > 0.012; k++) t += 0.004;
        B.tapAt = t + gauss(r) * P.sigma;
      }
      if (f.t >= B.tapAt) { inp.tap = 1; B.tapAt = null; }
      return inp;
    }
    B.tapAt = null;
    B.wait -= 1 / 60; if (B.wait > 0) return inp;
    if ((S0.cur ? 1 : 0) + S0.q.length >= P.depth + 1 || S0.q.length >= TUNE.queue) return inp;
    const a = nextAction(S0);
    if (a) { inp.acts.push(a); B.wait = P.delay[0] + r() * (P.delay[1] - P.delay[0]); }
    return inp;
  };
}
// a whole hour with a player; tries: how many goes it gets at a failed hour
function playHour(kind, i, seed = 22, botSeed = 1) {
  newHour(i, seed); const b = makeBot(kind, botSeed);
  let n = 0; while (!S.done && n++ < 60 * 200) { step(S, 1 / 60, b(S)); S.ev.length = 0; }
  return { passed: S.passed, coins: S.coins, stars: starsOf(S), stats: { ...S.stats } };
}
function playEvening(kind, seed = 22, botSeed = 1, tries = 3) {
  const out = { hours: [], won: true, retries: 0, stars: 0 };
  for (let i = 0; i < HOURS.length; i++) {
    let r = null;
    for (let k = 0; k < tries; k++) { r = playHour(kind, i, seed, botSeed + k * 17 + i * 3); if (r.passed) break; out.retries++; }
    out.hours.push(r); out.stars += r.stars;
    if (!r.passed) { out.won = false; break; }
  }
  return out;
}
const HORIZON = 62, FLOOR_Y = COUNTER_Y + 14, POST_L = -6, POST_R = CW + 6;
