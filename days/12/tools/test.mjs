// Data and rules tests (Node, no browser): prices, clicks (the rate cap, the doubling), ovens, elves, snowmen and reindeer,
// cards discovered as you bake (??? until then), purchases (never
// below zero, the price grows), the bakery's stages, the lights, the goal (once, counted on cookies baked, so spending never
// loses progress), golden cookies (when they come, frenzy and lucky), number formats, and whole games by players over 24
// seeds each. The exploit players come first because they are what a lazy player tries: mashing without buying, mashing
// and buying whatever lights up, one card only. None of them may deliver quickly; a thinking player is fastest.
// Loads the DOM-free sources (core, logic) into one sandbox.   Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_logic.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { E, GOAL, UPS, STAGES, LIGHTS, GOLD, FRENZY_MUL, FRENZY_T, CLICK_RATE, CLICK_BURST, OVEN_CPS, ELF_BOOST, SEE, newGame, click, buy, tick, bake, catchGold, cost, canBuy, cps, clickPower, ovenRate, stageFor, fmt, fmtS, fmtRate, fmtTime, commas, makeBot, botPick, botStep, botRun, PAL };`, ctx);
const T = ctx.T, E = T.E;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const evs = k => E.ev.filter(e => e.k === k);

// ---- data
ok(T.GOAL === 1000000, 'the delivery is a million cookies');
ok(T.UPS.length === 5 && T.UPS.map(u => u.id).join() === 'cane,oven,elf,snowman,deer', 'five upgrades: candy cane, oven, elves, snowmen, reindeer');
ok(Object.keys(T.PAL).every(k => /^#[0-9a-f]{6}$/.test(T.PAL[k])), 'palette entries are #rrggbb');
ok(T.STAGES.every((s, i) => i === 0 || s > T.STAGES[i - 1]) && T.LIGHTS.every((s, i) => s > 0 && s < 1 && (i === 0 || s > T.LIGHTS[i - 1])), 'stages and lights rise');

// ---- clicks
T.newGame(1);
ok(T.click() === 1 && E.cookies === 1 && E.baked === 1, 'a click bakes one cookie');
T.newGame(1); let got = 0; for (let k = 0; k < 100; k++) got += T.click();
ok(got === T.CLICK_BURST, `100 clicks at the same instant count only ${T.CLICK_BURST} (an autoclicker gets nothing extra)`);
T.newGame(1); got = 0; for (let k = 0; k < 600; k++) { T.tick(1 / 30); got += T.click(); }
ok(Math.abs(got - 20 * 20) <= T.CLICK_BURST + 1, `30 clicks a second for 20 s count about ${T.CLICK_RATE} a second (${got})`);
T.newGame(1); got = 0; for (let k = 0; k < 120; k++) { T.tick(1 / 12); got += T.click(); }
ok(got === 120, 'a fast person (12 a second, both thumbs) never loses a click');

// ---- prices and purchases
T.newGame(1);
ok(T.cost(0) === 15 && T.cost(1) === 15 && T.cost(2) === 120 && T.cost(3) === 150 && T.cost(4) === 2000, 'first prices: 15, 15, 120, 150, 2,000');
ok(!T.buy(1) && E.lv[1] === 0 && E.cookies === 0, 'nothing is bought without the cookies');
T.bake(15); ok(T.buy(1) && E.lv[1] === 1 && E.cookies === 0 && evs('buy').length === 1, 'buying an oven spends exactly its price');
ok(T.cost(1) === Math.ceil(15 * 1.15), 'the next oven costs 15% more');
T.bake(1e9); const c0 = T.cost(0); T.buy(0); ok(T.cost(0) === Math.ceil(15 * 6) && c0 === 15, 'every candy cane costs 6 times the last');
ok(T.clickPower() === 2, 'a candy cane doubles your clicks');
T.buy(0); ok(T.clickPower() === 4, 'two double them again');
T.newGame(1); T.bake(1e9);
for (let k = 0; k < 10; k++) T.buy(1);
ok(Math.abs(T.cps() - 10 * T.OVEN_CPS) < 1e-9, `ten ovens bake ${10 * T.OVEN_CPS} a second`);
T.buy(2); ok(Math.abs(T.cps() - 10 * T.OVEN_CPS * 1.3) < 1e-9, 'an elf makes them 30% faster');
T.buy(2); ok(Math.abs(T.cps() - 10 * T.OVEN_CPS * 1.69) < 1e-9, 'two elves: 69% (it compounds)');
let cheap = true, bought = 0; T.newGame(2); T.bake(1e9); for (let k = 0; k < 300; k++) { const i = k % 5; const before = E.cookies, c = T.cost(i), did = T.buy(i); bought += did; if ((did ? Math.abs(E.cookies - (before - c)) > 1e-6 * before : E.cookies !== before) || E.cookies < 0) cheap = false; }
ok(cheap && bought > 50 && bought < 300, `every purchase spends exactly its price, one it can't afford spends nothing, and the jar never goes below zero (${bought} bought)`);

// ---- ovens bake over time
T.newGame(1); T.bake(1e6); E.cookies = 0; E.baked = 0; E.lv = [0, 4, 0, 0, 0];
for (let k = 0; k < 600; k++) T.tick(1 / 60);
ok(Math.abs(E.baked - 4 * T.OVEN_CPS * 10) < 0.01, `four ovens bake ${4 * T.OVEN_CPS * 10} in 10 s (${E.baked.toFixed(2)})`);

// ---- snowmen and reindeer bake on their own; elves only speed up ovens
T.newGame(1); E.lv = [0, 0, 0, 3, 2]; ok(Math.abs(T.cps() - (3 * 10 + 2 * 120)) < 1e-9, 'three snowmen and two reindeer bake 270 a second');
E.lv = [0, 2, 3, 3, 2]; ok(Math.abs(T.cps() - (2 * T.OVEN_CPS * Math.pow(1.3, 3) + 270)) < 1e-9, 'elves make ovens faster, not snowmen or reindeer');
// ---- cards are discovered as you bake: ??? until you have baked their first price, then a NEW moment, once
T.newGame(1);
ok(E.seen.join() === 'true,true,true,false,false', 'the first three cards show from the start; snowmen and reindeer are ???');
E.cookies = 1e6; ok(!T.canBuy(3) && !T.buy(3) && !T.buy(4) && E.lv[3] === 0, 'a card not discovered yet cannot be bought, even with cookies in the jar');
T.newGame(1); T.bake(149); ok(!E.seen[3] && evs('see').length === 0, 'snowmen stay hidden at 149 baked');
T.bake(1); ok(E.seen[3] && !E.seen[4] && evs('see').map(e => e.i).join() === '3', 'and show at 150 baked (their price)');
T.bake(5000); T.bake(5000); ok(E.seen[4] && evs('see').map(e => e.i).join() === '3,4', 'reindeer show at 2,000; each card is discovered once');
ok(T.buy(4) && E.lv[4] === 1, 'then they can be bought');

// ---- the bakery's stages
T.newGame(1); T.bake(1e12); E.ev.length = 0;
for (let k = 0; k < 50; k++) T.buy(1);
ok(evs('stage').map(e => e.n).join() === '1,2,3,4', 'the bakery grows at 3, 10, 25 and 45 ovens, one stage at a time');

// ---- the lights and the goal
T.newGame(1); T.bake(T.GOAL * 0.3);
ok(evs('lights').map(e => e.n).join() === '1,2', 'the first two strings light at 10% and 25%');
E.ev.length = 0; E.cookies = 0; T.bake(T.GOAL * 0.69);
ok(evs('lights').length === 2 && evs('goal').length === 0, 'then 50% and 75%, and spending does not undo progress');
T.bake(T.GOAL * 0.01 + 1); T.bake(5e6);
ok(evs('goal').length === 1 && E.goalAt != null, 'the goal fires once');

// ---- golden cookies
T.newGame(3); let first = null, gaps = [], last = null;
for (let k = 0; k < 20 * 60 * 30; k++) { T.tick(1 / 30); for (const e of evs('gold')) { if (first == null) first = E.t; else gaps.push(E.t - last); last = E.t; } E.ev.length = 0; }
ok(first >= T.GOLD.first[0] && first <= T.GOLD.first[1] + 0.05, `the first golden cookie comes after ${first.toFixed(1)} s`);
ok(gaps.every(g => g >= T.GOLD.every[0] - 0.05 && g <= T.GOLD.every[1] + 0.05), `then every ${Math.min(...gaps).toFixed(0)}-${Math.max(...gaps).toFixed(0)} s`);
T.newGame(1); T.tick(100, false); ok(evs('gold').length === 0, 'no golden cookie while they are switched off (the payoff)');
let kinds = { frenzy: 0, lucky: 0 };
for (let s = 1; s <= 400; s++) { T.newGame(s); T.bake(1e9); for (let k = 0; k < 10; k++) T.buy(1); kinds[T.catchGold().kind]++; }
ok(kinds.frenzy > 200 && kinds.lucky > 120, `golden cookies: ${kinds.frenzy} frenzies, ${kinds.lucky} lucky batches in 400`);
T.newGame(1); E.lv = [2, 10, 0, 0, 0]; E.ev.length = 0; E.rnd = () => 0.1; T.catchGold();
ok(E.frenzy === T.FRENZY_T && T.clickPower() === 4 * T.FRENZY_MUL && Math.abs(T.cps() - 10 * T.OVEN_CPS * T.FRENZY_MUL) < 1e-9, `a frenzy: clicks and ovens x${T.FRENZY_MUL} for ${T.FRENZY_T} s`);
const b0 = E.baked; for (let k = 0; k < T.FRENZY_T * 10 + 20; k++) T.tick(0.1);
ok(E.frenzy === 0 && evs('frenzyEnd').length === 1, 'and then it ends');
ok(Math.abs(E.baked - b0 - (10 * T.OVEN_CPS * (T.FRENZY_T * T.FRENZY_MUL + 2))) < 0.5, 'the frenzy baked exactly its share');
T.newGame(1); E.lv = [0, 10, 0, 0, 0]; E.rnd = () => 0.9; const lk = T.catchGold();
ok(lk.kind === 'lucky' && lk.n === Math.round(10 * T.OVEN_CPS * 60 + 60), `a lucky batch is about a minute of baking (${lk.n})`);
T.newGame(1); E.rnd = () => 0.9; ok(T.catchGold().n === 77 + 0 || T.E.baked >= 77, 'and never less than 77');

// ---- numbers
ok(T.fmt(0) === '0' && T.fmt(999) === '999' && T.fmt(1234) === '1,234' && T.fmt(999999.7) === '999,999', 'counts below a million have commas');
ok(T.fmt(1e6) === '1.000 million' && T.fmt(12345678) === '12.34 million' && T.fmt(2.5e9) === '2.500 billion', 'then millions and billions');
ok(T.fmtS(7) === '7' && T.fmtS(1500) === '1.5K' && T.fmtS(25000) === '25K' && T.fmtS(3.2e6) === '3.2M', 'short numbers for pops');
ok(T.fmtRate(1.5) === '1.5' && T.fmtRate(12.4) === '12' && T.fmtRate(4791.2) === '4,791', 'rates');
ok(T.fmtTime(272.9) === '4:32' && T.fmtTime(59) === '0:59', 'times');

// ---- players: whole games to the delivery, 24 seeds each (rate: clicks a second; grab: golden cookies caught)
const players = [
  ['mashing, never buys', 'none', 10, 0], ['mashing + one candy cane only', 'canes', 8, 0.6], ['mashing + ovens only', 'ovens', 8, 0.6],
  ['mash + buy what lights up', 'cheap', 8, 0.6], ['lazy, slow clicks', 'cheap', 3, 0.5], ['idle (1 click/s)', 'cheap', 1, 0.3],
  ['thinking (5 clicks/s)', 'smart', 5, 0.9], ['thinking, idle', 'smart', 1, 0.6],
];
const rep = {};
for (const [name, pol, rate, grab] of players) {
  const ts = []; for (let s = 1; s <= 24; s++) ts.push(T.botRun(pol, rate, grab, s, 3600));
  ts.sort((a, b) => a - b);
  rep[name] = { min: ts[0], med: ts[12], max: ts[23] };
}
const m = t => t === Infinity ? ' never' : (t / 60).toFixed(1).padStart(5);
console.log('Players (minutes to deliver a million cookies; 24 games each, capped at 60 min):');
for (const [k, r] of Object.entries(rep)) console.log(`  ${k.padEnd(30)} fastest ${m(r.min)}  median ${m(r.med)}  slowest ${m(r.max)}`);
const P = rep;
ok(P['mashing, never buys'].min === Infinity, 'mashing without buying never delivers within an hour');
ok(P['mashing + ovens only'].min === Infinity, 'ovens without elves or canes never deliver within an hour');
ok(P['mashing + one candy cane only'].min > 15 * 60, `candy canes alone take over 15 minutes (${m(P['mashing + one candy cane only'].min)})`);
ok(P['mash + buy what lights up'].min > 3 * 60 && P['mash + buy what lights up'].med < 6 * 60, `mashing and buying whatever lights up: never under 3 min, typically under 6 (median ${m(P['mash + buy what lights up'].med)})`);
ok(P['thinking (5 clicks/s)'].med < P['mash + buy what lights up'].med * 0.75, 'thinking clearly beats mashing and buying whatever lights up');
ok(P['thinking (5 clicks/s)'].min > 2 * 60 && P['thinking (5 clicks/s)'].med < 4 * 60, `a thinking player delivers in about ${m(P['thinking (5 clicks/s)'].med)} min (never under 2)`);
ok(P['lazy, slow clicks'].med < 6.5 * 60, `a lazy player gets there in ${m(P['lazy, slow clicks'].med)} min`);
ok(P['idle (1 click/s)'].med < 10 * 60, `even an idle player gets there (median ${m(P['idle (1 click/s)'].med)} min)`);

// ---- pace: never a long wait with nothing to buy, and the new things keep coming (lazy player, 3 clicks a second)
{
  const waits = [], snow = [], deer = [], stage4 = [];
  for (let s = 1; s <= 24; s++) {
    T.newGame(s); const b = T.makeBot('cheap', 3, 0.5); let last = 0, wait = 0, fs = null, fd = null, st = null;
    while (E.goalAt == null && E.t < 3600) {
      T.botStep(b, 0.1);
      for (const e of E.ev) { if (e.k === 'buy') { wait = Math.max(wait, E.t - last); last = E.t; if (e.i === 3 && fs == null) fs = E.t; if (e.i === 4 && fd == null) fd = E.t; } if (e.k === 'stage' && e.n === 4) st = E.t / E.goalAt; }
      E.ev.length = 0;
    }
    waits.push(wait); snow.push(fs); deer.push(fd); stage4.push(E.lv[1] >= T.STAGES[3] ? 1 : 0);
  }
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  console.log(`Pace (lazy player): longest wait between purchases median ${med(waits).toFixed(0)} s (worst ${Math.max(...waits).toFixed(0)} s); first snowman ${med(snow).toFixed(0)} s; first reindeer ${med(deer).toFixed(0)} s`);
  ok(Math.max(...waits) <= 25, `never more than 25 s without something to buy (worst ${Math.max(...waits).toFixed(0)} s)`);
  ok(snow.every(t => t != null && t < 120) && deer.every(t => t != null && t < 240), 'every game buys a snowman within 2 min and a reindeer within 4');
  ok(stage4.every(Boolean), 'and grows the bakery all the way to the factory');
}

console.log(fails ? `${fails}/${n} FAILED` : `all ${n} tests passed`);
process.exit(fails ? 1 : 0);
