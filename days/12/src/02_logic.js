// =====================================================================================
//  The rules, DOM-free (tests load this file in Node): cookies, clicks, the five upgrades and
//  their prices, production, golden cookies, the bakery's growth, the North Pole's lights and
//  Santa's delivery, plus the bot players that keep the balance honest and play the dev demo.
//  Events go to E.ev for the game to turn into light and sound.
// =====================================================================================
const GOAL = 1000000;           // cookies baked for Santa's delivery (tools/test.mjs checks the players against it)
const FRENZY_MUL = 5, FRENZY_T = 12;   // a golden cookie's frenzy: everything bakes this many times faster for this long
const CLICK_RATE = 20, CLICK_BURST = 8; // at most this many clicks a second count (two thumbs, not autoclickers)
const OVEN_CPS = 1.5;           // cookies a second from one oven
const ELF_BOOST = 0.3;          // every elf makes every oven 30% faster (it compounds)
// the five upgrades: the price of the next one is base * grow ^ owned; cps: what one bakes a second on its own
const UPS = [
  { id: 'cane', name: 'Candy Cane Clicker', base: 15, grow: 6 },                 // every one doubles your clicks
  { id: 'oven', name: 'Gingerbread Oven', base: 15, grow: 1.15, cps: OVEN_CPS }, // bakes on its own; elves make it faster
  { id: 'elf', name: 'Elf Helpers', base: 120, grow: 1.5 },                      // ovens bake faster
  { id: 'snowman', name: 'Snowman Bakers', base: 150, grow: 1.16, cps: 10 },     // bake on their own, out in the snow
  { id: 'deer', name: 'Reindeer Express', base: 2000, grow: 1.16, cps: 120 },    // big batches, flown in from all over the North Pole
];
const SEE = 1;                  // a card shows what it is once you have baked this much of its first price (until then: ???)
const STAGES = [3, 10, 25, 45];          // ovens that grow the bakery: a brick oven, the shop, a second floor, the factory
const LIGHTS = [0.1, 0.25, 0.5, 0.75];   // parts of the goal that light the North Pole, string by string
const GOLD = { first: [25, 40], every: [40, 75], life: 10 };   // seconds: the first golden cookie, then between them, and how long one stays

const E = { cookies: 0, baked: 0, t: 0, lv: UPS.map(() => 0), seen: UPS.map((u, i) => i < 3), clicks: 0, counted: 0, frenzy: 0, goldAt: 0, golds: 0, caught: 0, goalAt: null, stage: 0, lights: 0, bucket: CLICK_BURST, rnd: Math.random, ev: [] };

function newGame(seed = 1) {
  const r = mulberry32(seed * 7919 + 13);
  Object.assign(E, { cookies: 0, baked: 0, t: 0, lv: UPS.map(() => 0), seen: UPS.map((u, i) => i < 3), clicks: 0, counted: 0, frenzy: 0, golds: 0, caught: 0, goalAt: null, stage: 0, lights: 0, bucket: CLICK_BURST, rnd: r, ev: [] });
  E.goldAt = lerp(GOLD.first[0], GOLD.first[1], r());
}
const fmul = () => E.frenzy > 0 ? FRENZY_MUL : 1;
const clickPower = () => Math.pow(2, E.lv[0]) * fmul();
const ovenRate = () => OVEN_CPS * Math.pow(1 + ELF_BOOST, E.lv[2]);
// what one of upgrade i bakes a second (0 for the candy canes and the elves)
const rateOf = i => i === 1 ? ovenRate() : UPS[i].cps || 0;
const baseCps = () => { let s = 0; for (let i = 0; i < UPS.length; i++) s += E.lv[i] * rateOf(i); return s; };
const cps = () => baseCps() * fmul();
const cost = i => Math.ceil(UPS[i].base * Math.pow(UPS[i].grow, E.lv[i]));
const canBuy = i => E.seen[i] && E.cookies >= cost(i);
const stageFor = ovens => STAGES.filter(n => ovens >= n).length;

// cookies come in (clicks, ovens, a lucky golden cookie): the goal and the lights follow the total ever baked, so spending never loses progress
function bake(n) {
  if (!(n > 0)) return;
  E.cookies += n; E.baked += n;
  for (let i = 0; i < UPS.length; i++) if (!E.seen[i] && E.baked >= UPS[i].base * SEE) { E.seen[i] = true; E.ev.push({ k: 'see', i }); }
  while (E.lights < LIGHTS.length && E.baked >= LIGHTS[E.lights] * GOAL) E.ev.push({ k: 'lights', n: ++E.lights });
  if (E.goalAt == null && E.baked >= GOAL) { E.goalAt = E.t; E.ev.push({ k: 'goal', t: E.t }); }
}
// a click on the cookie: what it baked, or 0 when it came faster than a person can click
function click() {
  E.clicks++;
  if (E.bucket < 1) return 0;
  E.bucket -= 1; E.counted++;
  const n = clickPower(); bake(n);
  return n;
}
function buy(i) {
  if (i < 0 || i >= UPS.length || !canBuy(i)) return false;
  const c = cost(i);
  E.cookies -= c; E.lv[i]++;
  E.ev.push({ k: 'buy', i, n: E.lv[i], cost: c });
  const s = stageFor(E.lv[1]);
  if (s > E.stage) { E.stage = s; E.ev.push({ k: 'stage', n: s }); }
  return true;
}
// time passes: the ovens bake, a frenzy runs down, the click allowance refills, and a golden cookie is due now and then
// (gold: whether one may appear now; the game passes false during the payoff)
function tick(dt, gold = true) {
  E.t += dt;
  E.bucket = Math.min(CLICK_BURST, E.bucket + CLICK_RATE * dt);
  // a frenzy that ends part-way through the step bakes the rest of the step at the normal speed
  const fz = Math.min(dt, Math.max(0, E.frenzy));
  const base = baseCps();
  bake(base * (fz * FRENZY_MUL + (dt - fz)));
  if (E.frenzy > 0) { E.frenzy -= dt; if (E.frenzy <= 0) { E.frenzy = 0; E.ev.push({ k: 'frenzyEnd' }); } }
  if (E.t >= E.goldAt) {
    E.goldAt = E.t + lerp(GOLD.every[0], GOLD.every[1], E.rnd());
    if (gold) { E.golds++; E.ev.push({ k: 'gold', life: GOLD.life, u: E.rnd(), v: E.rnd() }); }
  }
}
// a golden cookie caught: a frenzy (6 in 10) or a lucky batch worth about a minute of baking
function catchGold() {
  E.caught++;
  if (E.rnd() < 0.6) { E.frenzy = FRENZY_T; E.ev.push({ k: 'frenzy', mul: FRENZY_MUL, t: FRENZY_T }); return { kind: 'frenzy' }; }
  const n = Math.max(77, Math.round(cps() * 60 + clickPower() * 60));
  bake(n); E.ev.push({ k: 'lucky', n });
  return { kind: 'lucky', n };
}

// ---- numbers as people read them: 1,234 / 12.5 million; short ones for pops: 1.2K, 3.4M
const commas = n => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function fmt(n) {
  n = Math.max(0, n);
  if (n < 1e6) return commas(n);
  const [d, w] = n < 1e9 ? [1e6, 'million'] : n < 1e12 ? [1e9, 'billion'] : [1e12, 'trillion'];
  const v = n / d; return (v < 10 ? (Math.floor(v * 1000) / 1000).toFixed(3) : v < 100 ? (Math.floor(v * 100) / 100).toFixed(2) : (Math.floor(v * 10) / 10).toFixed(1)) + ' ' + w;
}
function fmtS(n) {
  n = Math.max(0, n);
  if (n < 1000) return String(Math.round(n));
  const [d, w] = n < 1e6 ? [1e3, 'K'] : n < 1e9 ? [1e6, 'M'] : [1e9, 'B'];
  const v = n / d; return (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v))) + w;
}
const fmtRate = n => n < 10 ? (Math.round(n * 10) / 10).toFixed(1) : commas(Math.round(n));
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---- players (tests and the dev demo). policy: 'none' (never buys), 'cheap' (whichever card it can see lights up first),
// 'smart' (the quickest payback), 'canes' / 'ovens' (only that card). rate: clicks a second; grab: golden cookies caught.
function makeBot(policy, rate, grab = 0.9) { return { policy, rate, grab, acc: 0 }; }
// the upgrade a bot would buy next, or -1
function botPick(b) {
  if (b.policy === 'none') return -1;
  if (b.policy === 'canes') return 0;
  if (b.policy === 'ovens') return 1;
  if (b.policy === 'cheap') { let best = -1, bc = Infinity; for (let i = 0; i < UPS.length; i++) if (E.seen[i] && cost(i) < bc) { bc = cost(i); best = i; } return best; }
  // smart: the purchase that pays for itself soonest, counting the wait to afford it (only cards it can see)
  const base = baseCps(), cp = Math.pow(2, E.lv[0]), inc = base + cp * b.rate;
  let best = -1, bs = Infinity;
  for (let i = 0; i < UPS.length; i++) {
    if (!E.seen[i]) continue;
    const gain = i === 0 ? cp * b.rate : i === 2 ? E.lv[1] * ovenRate() * ELF_BOOST : rateOf(i);
    if (gain <= 0) continue;
    const s = cost(i) / gain + Math.max(0, cost(i) - E.cookies) / Math.max(0.001, inc);
    if (s < bs) { bs = s; best = i; }
  }
  return best;
}
// one step of a whole game for a bot: its clicks, its purchases, its golden cookies (events are left for the caller)
function botStep(b, dt) {
  b.acc += b.rate * dt;
  while (b.acc >= 1) { b.acc -= 1; click(); }
  for (let k = 0; k < 8; k++) { const i = botPick(b); if (i < 0 || !buy(i)) break; }
  tick(dt);
  for (const e of E.ev) if (e.k === 'gold' && E.rnd() < b.grab) catchGold();
}
// a whole game: seconds to the goal (Infinity past `cap`)
function botRun(policy, rate, grab, seed, cap = 3600) {
  newGame(seed); const b = makeBot(policy, rate, grab);
  while (E.goalAt == null && E.t < cap) { botStep(b, 0.1); E.ev.length = 0; }
  return E.goalAt == null ? Infinity : E.goalAt;
}
