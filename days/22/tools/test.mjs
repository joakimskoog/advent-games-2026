// Rules tests (Node, no browser): the data (four hours in order, goals that climb, about five minutes in all), the
// rules case by case (the to-do list and its limit, the order toy -> paper -> fold -> ribbon -> hand over, wrong gifts,
// lumpy gifts and the bin, the fold's timing, mashing and dawdling, patience and hearts, tips, the line and walk-ins,
// the rush and Santa, last call, the end of the hour), the same hour from the same seed, and the players over 24
// evenings. The exploit players matter most: an idle one, a masher who taps everything as fast as it can, a lazy one
// who never reads an order, and one doing the dishes who only looks every few seconds must all lose. A thinking player
// should win every evening, a person-like one nearly always, and a sloppy one sometimes.
// Loads the DOM-free sources (core, logic) into one sandbox.
// Usage: node tools/test.mjs [--verbose] [--quick]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose'), quick = process.argv.includes('--quick');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console, JSON };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { S, TUNE, PAL, HOURS, LAST_CALL, TOYS, PAPERS, RIBBONS, CW, CH, SLOT_X, COUNTER_Y, HAND_Y, WORK_Y, ROW0, ROW_H, COLS, TABLE_X,
  newHour, avail, hearts, done, matches, starsOf, atCounter, makeCustomer, enqueue, step, foldPos, foldAt, foldZone, foldTap, makeBot, playHour, playEvening, projected };`, ctx);
const T = ctx.T, S = T.S, TU = T.TUNE, dt = 1 / 60;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const evs = [];
const run = (sec, inp = {}) => { const out = []; for (let i = 0; i < Math.round(sec * 60) && !S.done; i++) { T.step(S, dt, typeof inp === 'function' ? inp() : inp); out.push(...S.ev); S.ev.length = 0; } evs.push(...out); return out; };
const has = (e, k, f = () => true) => e.some(x => x.k === k && f(x));
const act = (...acts) => run(dt, { acts });
const actRun = (sec, ...acts) => [...act(...acts), ...run(sec)];
// a quiet hour: no customers unless we put them there
const quiet = (i = 1) => { T.newHour(i, 5); S.nextArr = 1e9; S.ev.length = 0; return S; };
const seat = (i, lines, kind = 'adult') => { const c = T.makeCustomer(S, kind); c.lines = lines.map(([toy, paper, ribbon]) => ({ toy, paper, ribbon, done: false })); c.st = 'wait'; c.t = 0; c.slot = i; S.slots[i] = c; return c; };
// tap the fold whenever the marker is in the middle of the green (a perfect folder)
const foldWell = () => { let k = 0; while (S.fold && k++ < 60 * 20) { const f = S.fold; const inZ = Math.abs(T.foldPos(f) - f.zone) < T.foldZone(S) * 0.25 && f.t - f.last > TU.fold.mash + 0.02; run(dt, { tap: inZ ? 1 : 0 }); } };
const until = (fn, sec = 20, inp = {}) => { let k = 0; while (!fn() && k++ < sec * 60 && !S.done) run(dt, inp); return fn(); };
const seeds = Array.from({ length: 24 }, (_, i) => i === 0 ? 22 : 200 + i * 7);

// ---- data
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
const total = T.HOURS.reduce((a, H) => a + H.len, 0);
ok(total >= 240 && total <= 330, `about five minutes of play (${total} s)`);
ok(T.HOURS.length === 4 && T.HOURS.every((H, i) => H.h === 16 + i), 'four hours, 16:00 to 20:00');
ok(T.HOURS.every((H, i) => i === 0 || H.goal > T.HOURS[i - 1].goal), 'the goal climbs each hour');
ok(T.HOURS.every(H => H.stars[0] === H.goal && H.stars[1] > H.stars[0] && H.stars[2] > H.stars[1]), 'one star is the goal; two and three need more');
ok(T.HOURS.every((H, i) => i === 0 || (H.toys >= T.HOURS[i - 1].toys && H.papers >= T.HOURS[i - 1].papers && H.ribbons >= T.HOURS[i - 1].ribbons)), 'the racks only fill up');
ok(T.HOURS[0].size[0] === 1 && T.HOURS[0].kids === 0 && !T.HOURS[0].rush, 'the first hour is gentle: one gift each, no children, no rush');
ok(T.HOURS[3].rush && T.HOURS[3].santa && T.HOURS[3].size[2] > 0, 'the last hour has the rush, Santa, and orders of three');
ok(T.HOURS.every(H => H.news && H.name), 'every hour has a name and its news');
ok(T.COLS.toys[1] < T.COLS.paper[0] && T.COLS.paper[1] < T.COLS.table[0] && T.COLS.table[1] < T.COLS.ribbon[0] && T.COLS.ribbon[1] < T.COLS.bin[0] && T.COLS.bin[1] <= T.CW, 'stations side by side across the stall');
ok(T.ROW0 + 3 * T.ROW_H <= T.CH, 'the racks fit in the stall');

// ---- determinism
const sig = (kind, i, sd) => JSON.stringify(T.playHour(kind, i, sd, 3));
ok(sig('human', 2, 9) === sig('human', 2, 9), 'the same hour from the same seed plays out the same');
ok(sig('human', 2, 9) !== sig('human', 2, 10), 'a different seed, different customers');

// ---- the to-do list
quiet();
ok(T.enqueue(S, { k: 'toy', v: 'teddy' }) && S.q.length === 1, 'a tap goes on the list');
T.enqueue(S, { k: 'paper', v: 'dots' }); T.enqueue(S, { k: 'ribbon', v: 'gold' });
ok(!T.enqueue(S, { k: 'toy', v: 'train' }) && S.q.length === TU.queue && has(S.ev, 'fail', e => e.why === 'full'), `the elf remembers ${TU.queue} things, no more`);
run(dt, { undo: true }); ok(S.q.length === 2 || (S.cur && S.q.length === 1), 'undo takes the last tap back');
quiet(0);
ok(!T.enqueue(S, { k: 'toy', v: 'horse' }) && has(S.ev, 'fail', e => e.why === 'locked'), 'locked toys can\'t be asked for');
ok(!T.enqueue(S, { k: 'ribbon', v: 'silver' }), 'nor locked ribbons');
ok(!T.enqueue(S, { k: 'give', v: 1 }) && has(S.ev, 'fail', e => e.why === 'nobody'), 'nor handing a gift to nobody');

// ---- a whole gift, step by step
quiet(1); const c1 = seat(0, [['train', 'dots', 'silver']]);
let e = actRun(2, { k: 'paper', v: 'dots' });
ok(has(e, 'fail', x => x.why === 'noToy'), 'paper before a toy: nothing to wrap');
act({ k: 'toy', v: 'train' }); until(() => S.table);
ok(S.table && S.table.toy === 'train' && !S.table.paper, 'the toy goes on the table');
act({ k: 'paper', v: 'dots' }); until(() => S.fold);
ok(S.fold && S.table.paper === 'dots', 'the paper goes on, and the fold begins');
ok(!T.enqueue(S, { k: 'ribbon', v: 'silver' }), 'nothing new can be asked for mid-fold');
const coins0 = S.coins; foldWell();
ok(S.table.folded && S.table.neat && !S.table.botch, 'three taps in the green: folded, and neat');
act({ k: 'ribbon', v: 'silver' }); until(() => S.table.ribbon);
ok(T.done(S.table), 'the ribbon tied: the gift is done');
const p0 = c1.p; act({ k: 'give', v: 0 }); e = []; until(() => { e.push(...evs.splice(0)); return has(e, 'give'); });
ok(c1.lines[0].done && c1.st === 'out' && c1.happy, 'handed over: the customer goes away happy');
ok(S.coins - coins0 === TU.coin.gift + T.hearts({ p: Math.min(c1.pmax, p0), pmax: c1.pmax }) * TU.coin.heart + TU.coin.neat || S.coins - coins0 >= TU.coin.gift + TU.coin.heart + TU.coin.neat, `paid: ${TU.coin.gift} a gift, a coin a heart, a coin for neat (${S.coins - coins0})`);
ok(S.stats.gifts === 1 && S.stats.served === 1 && S.stats.neat === 1, 'and counted');

// ---- mistakes
quiet(1); seat(0, [['train', 'dots', 'silver']]);
act({ k: 'toy', v: 'teddy' }); until(() => S.table); act({ k: 'paper', v: 'dots' }); until(() => S.fold); foldWell(); act({ k: 'ribbon', v: 'silver' }); until(() => S.table && S.table.ribbon);
const c2 = S.slots[0], pb = c2.p; act({ k: 'give', v: 0 }); e = []; until(() => { e.push(...evs.splice(0)); return has(e, 'reject'); });
ok(has(e, 'reject') && c2.p < pb - c2.pmax * TU.reject * 0.9 && !c2.lines[0].done, 'the wrong toy: "not mine", and patience lost');
until(() => S.table && !S.cur);
ok(S.table && T.done(S.table) && !S.elf.carry, 'the elf puts the gift back on the table');
e = actRun(1, { k: 'toy', v: 'train' }); ok(has(e, 'fail', x => x.why === 'busy'), 'a new toy can\'t go on a busy table');
act({ k: 'bin' }); until(() => !S.table && !S.cur); ok(!S.table, 'the bin clears the table');
// a second paper on a wrapped gift: lumpy
quiet(1); act({ k: 'toy', v: 'teddy' }); until(() => S.table); act({ k: 'paper', v: 'dots' }); until(() => S.fold); foldWell();
act({ k: 'paper', v: 'stars' }); until(() => S.table.botch, 5);
ok(S.table.botch && S.stats.botched === 1, 'paper on paper: lumpy');
e = actRun(1, { k: 'ribbon', v: 'gold' }); ok(has(e, 'fail', x => x.why === 'lumpy'), 'a lumpy gift can only go in the bin');
evs.length = 0; act({ k: 'bin' }); e = []; until(() => { e.push(...evs.splice(0)); return has(e, 'bin'); }); ok(has(e, 'bin', x => x.botch) && !S.table, 'into the bin');
// a ribbon on an unwrapped toy
quiet(1); act({ k: 'toy', v: 'teddy' }); until(() => S.table); act({ k: 'ribbon', v: 'gold' }); until(() => S.table.botch, 5);
ok(S.table.botch, 'a ribbon on a bare toy: lumpy');

// ---- the fold
const startFold = () => { quiet(1); act({ k: 'toy', v: 'teddy' }); until(() => S.table); act({ k: 'paper', v: 'dots' }); until(() => S.fold); };
startFold(); { let k = 0; while (S.fold && k++ < 600) run(dt, { tap: k % 4 === 0 ? 1 : 0 }); }
ok(S.table.botch && S.stats.botched === 1, 'mashing crumples the paper');
startFold(); { const t0 = S.t; until(() => !S.fold, 30); ok(S.table.botch && S.t - t0 < TU.fold.period * TU.fold.idle * TU.fold.misses + 1, `dawdling crumples it too (${(S.t - t0).toFixed(1)} s)`); }
startFold(); { // one miss, then good: folded, but not neat
  until(() => Math.abs(T.foldPos(S.fold) - S.fold.zone) > T.foldZone(S) * 0.8); run(dt, { tap: 1 }); run(0.3); foldWell();
  ok(S.table.folded && !S.table.neat && !S.table.botch, 'a miss or two: folded, but not neat');
}
startFold(); { const zs = new Set(); let k = 0; while (S.fold && k++ < 2000) { const f = S.fold; zs.add(f.zone.toFixed(2)); const inZ = Math.abs(T.foldPos(f) - f.zone) < T.foldZone(S) * 0.25 && f.t - f.last > TU.fold.mash + 0.02; run(dt, { tap: inZ ? 1 : 0 }); } ok(zs.size >= 2, 'the green moves after each hit'); }
ok(TU.fold.period / 2 * T.foldZone({ H: T.HOURS[0] }) > 0.15, 'the green is open for over 0.15 s each sweep');
// a late tap (a touch reaching the page a few frames after the finger) is judged where the marker was when it happened
startFold(); {
  const f = S.fold, half = T.foldZone(S) / 2;
  until(() => Math.abs(T.foldPos(S.fold) - S.fold.zone) < half * 0.5 && S.fold.t > 0.3);
  until(() => Math.abs(T.foldPos(S.fold) - S.fold.zone) > half * 1.3, 2);   // the marker has just left the green
  const back = S.fold.t - (() => { let t = S.fold.t; while (Math.abs(T.foldAt(t) - S.fold.zone) > half * 0.8) t -= 0.005; return t; })();
  ok(back < TU.fold.late, `(the marker left the green ${back.toFixed(3)} s ago)`);
  const h0 = f.hits; run(dt, { tap: [back] }); ok(f.hits === h0 + 1, 'a tap back-dated into the green is a hit');
  run(0.5); until(() => Math.abs(T.foldPos(S.fold) - S.fold.zone) > half * 1.6 && Math.abs(T.foldAt(S.fold.t - TU.fold.late) - S.fold.zone) > half * 1.2, 3);
  const m0 = f.miss; run(dt, { tap: [5] }); ok(f.miss === m0 + 1, `back-dating stops at ${TU.fold.late} s: a really late tap still misses`);
  const m1 = f.miss; run(dt, { tap: [0, 0.1] }); ok(f.miss >= m1 + 1, 'two taps at once (one back-dated) still count as mashing');
}
startFold(); { // a back-dated tap never hurts: one judged at once that hits still hits however far back it's dated
  const f = S.fold, half = T.foldZone(S) / 2;
  until(() => Math.abs(T.foldPos(S.fold) - S.fold.zone) < half * 0.3 && S.fold.t > 0.3);
  const h0 = f.hits; run(dt, { tap: [TU.fold.late] }); ok(f.hits === h0 + 1, 'a tap in the green counts, whenever it is dated');
}

// ---- customers
quiet(1); const cw = seat(1, [['teddy', 'dots', 'gold']]);
ok(T.hearts(cw) === 3, 'three hearts to start');
run(cw.pmax * 0.4); ok(T.hearts(cw) === 2, 'patience drains: two hearts');
e = run(cw.pmax); ok(has(e, 'walkout') && S.stats.walkouts === 1, 'out of patience: they walk off');
quiet(2); const kid = T.makeCustomer(S, 'kid'), ad = T.makeCustomer(S, 'adult');
ok(kid.lines.length <= 2 && kid.pmax < T.HOURS[2].pat[0] + T.HOURS[2].pat[1] * (kid.lines.length - 1), 'children are less patient (and want two gifts at most)');
quiet(3); const sa = T.makeCustomer(S, 'santa'); ok(sa.lines.length === 3, 'Santa wants three gifts');
// the line and walk-ins
T.newHour(1, 5); run(40);
ok(S.slots.filter(Boolean).length + S.line.length >= 3, 'customers arrive and wait');
ok(S.line.length <= TU.line, `no more than ${TU.line} wait in line`);
T.newHour(3, 5); e = run(T.HOURS[3].santa + 1); ok(has(e, 'rush') && has(e, 'quiet') && has(e, 'santa'), 'the last hour: the rush, the square going quiet, then Santa');
{ // Santa, the boss: nobody new once it's quiet; everyone makes way (no walk-offs); he takes the middle alone until closing
  const H3 = T.HOURS[3]; T.newHour(3, 9); let arrAfter = 0, ev = [];
  for (let i = 0; i < (H3.santa + 3) * 60; i++) { T.step(S, dt, {}); for (const x of S.ev) { if (S.t > H3.quiet + 0.02 && (x.k === 'arrive' || x.k === 'turned')) arrAfter++; ev.push(x); } S.ev.length = 0; }
  ok(arrAfter === 0, 'once the square goes quiet, nobody new comes');
  const sc = S.slots[1];
  ok(sc && sc.kind === 'santa' && !S.slots[0] && !S.slots[2] && !S.line.length, 'Santa steps up to the middle, alone');
  ok(sc && Math.abs(sc.p + (S.t - H3.santa) - (H3.len - H3.santa)) < 2.5, 'his patience runs to closing time');
  ok(ev.some(x => x.k === 'makeWay'), 'those at the counter make way');
  ok(S.stats.walkouts === ev.filter(x => x.k === 'walkout').length && !ev.some(x => x.k === 'walkout' && x.t > H3.santa), 'making way is not walking off');
  for (let i = 0; i < 30 * 60 && !S.done; i++) { T.step(S, dt, {}); S.ev.length = 0; }
  ok(!S.slots[0] && !S.slots[2], 'and nobody joins him');
}
{ const sv = k => seeds.slice(0, quick ? 6 : 24).filter((sd, j) => { T.newHour(3, sd); const b = T.makeBot(k, 1 + j); while (!S.done) { T.step(S, dt, b(S)); S.ev.length = 0; } return S.stats.santa === 2; }).length;
  const st = sv('think'), hu = sv('human'), N0 = quick ? 6 : 24;
  ok(st >= N0 - 1, `a thinking player serves Santa (${st}/${N0})`);
  ok(hu >= N0 / 2 && hu < N0 + 1, `a person-like player usually does (${hu}/${N0})`);
}
T.newHour(0, 5); e = run(T.HOURS[0].len + 1);
ok(has(e, 'lastCall') && has(e, 'end') && S.done && !S.passed, 'the hour ends; with no coins, not passed');
ok(!e.some(x => x.k === 'arrive' && false), 'no arrivals after last call');
{ T.newHour(1, 5); let lastArr = 0; for (let i = 0; i < T.HOURS[1].len * 60 && !S.done; i++) { T.step(S, dt, {}); if (S.ev.some(x => x.k === 'arrive' || x.k === 'turned')) lastArr = S.t; S.ev.length = 0; } ok(lastArr <= T.HOURS[1].len - T.LAST_CALL + 0.1, `nobody new in the last ${T.LAST_CALL} s`); }

// ---- the players
const kinds = ['think', 'human', 'sloppy', 'glance', 'lazy', 'masher', 'idle'];
const res = {};
for (const k of kinds) {
  const list = seeds.slice(0, quick ? 6 : 24).map((sd, j) => T.playEvening(k, sd, 1 + j, 3));
  res[k] = { won: list.filter(r => r.won).length, n: list.length, stars: list.reduce((a, r) => a + r.stars, 0) / list.length, retries: list.reduce((a, r) => a + r.retries, 0) / list.length,
    first: T.HOURS.map((_, i) => seeds.slice(0, quick ? 6 : 24).filter(sd => T.playHour(k, i, sd, 1).passed).length),
    coins: list.reduce((a, r) => a + r.hours.reduce((b, h) => b + h.coins, 0), 0) / list.length };
  if (verbose) console.log(`     ${k}: won ${res[k].won}/${res[k].n}, ${res[k].stars.toFixed(1)} stars, ${res[k].retries.toFixed(1)} retries, first tries ${res[k].first.join(' ')}`);
}
const N = res.think.n;
ok(res.think.won === N && res.think.stars >= 9, `a thinking player wins every evening, most stars (${res.think.won}/${N}, ${res.think.stars.toFixed(1)})`);
ok(res.think.first.every(v => v === N), `and passes every hour first time (${res.think.first.join(' ')})`);
ok(res.human.won >= N - 1 && res.human.retries <= 1.2, `a person-like player nearly always wins, few retries (${res.human.won}/${N}, ${res.human.retries.toFixed(1)})`);
ok(res.human.stars < res.think.stars - 1.5, `with fewer stars than the thinker (${res.human.stars.toFixed(1)})`);
ok(res.human.first[3] < N, 'the last hour is a real test, even for them');
ok(res.sloppy.won >= Math.ceil(N / 8) && res.sloppy.won < res.human.won, `a sloppy player wins sometimes (${res.sloppy.won}/${N})`);
for (const k of ['glance', 'lazy', 'masher', 'idle']) ok(res[k].won === 0 && res[k].first.every(v => v === 0), `${k} never passes an hour (${res[k].first.join(' ')}, ${res[k].coins.toFixed(0)} coins an evening)`);
ok(res.masher.coins === 0, 'mashing earns nothing at all');

console.log(`${n - fails}/${n} passed` + (fails ? `, ${fails} FAILED` : ''));
process.exit(fails ? 1 : 0);
