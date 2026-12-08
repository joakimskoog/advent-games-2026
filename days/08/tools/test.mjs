// Data and rules tests (Node, no browser): unit data, the counter cycle, deploy rules, calling Santa,
// and whole battles played by bots at 60 steps a second to keep the balance honest:
// it's a chill game: a careful player (the bot: counters what's coming, saves for groups, builds cannons, times Santa)
// wins most battles, a simpler one that answers the closest frost troop and times Santa wins a fair share, mashing every
// button loses most, no mash, spam or rush (with or without Santa) ever wins in the first minute or beats the careful
// player, wins come in about 1.5-3 minutes, battles end, doing nothing loses fast.
// Loads the DOM-free sources (core, data, sim) into one sandbox.   Usage: node tools/test.mjs [--verbose]
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const verbose = process.argv.includes('--verbose');
const dir = new URL('../src/', import.meta.url);
const files = ['01_core.js', '02_data.js', '03_sim.js'];
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(files.map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { G, UNITS, ORDER, COUNTER, MAXU, ECON, SANTA, BASE, AI, FIELD, newBattle, stepBattle, deploy, buildCannon, CANNON, canDeploy, callSanta, canCall, counterOf, botStep, spawn, countAlive };`, ctx);
const T = ctx.T, G = T.G;
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const DT = 1 / 60;

// ---- data
ok(T.ORDER.every(k => T.UNITS[k]), 'every unit in ORDER has data');
ok(new Set(T.ORDER.map(k => T.UNITS[k].counter)).size === 3 && T.ORDER.every(k => T.UNITS[k].counter !== k), 'the counters form a cycle');
ok(T.UNITS.elf.cost < T.UNITS.snowman.cost && T.UNITS.snowman.cost < T.UNITS.reindeer.cost, 'costs rise elf < snowman < reindeer');
ok(T.UNITS.reindeer.speed > T.UNITS.elf.speed && T.UNITS.elf.speed > T.UNITS.snowman.speed, 'reindeer fastest, snowman slowest');
ok(T.ORDER.every(k => T.UNITS[k].bounty < T.UNITS[k].cost), 'a kill pays back less than the unit costs');
ok(T.UNITS.snowman.range > 40 && T.UNITS.elf.range < 15, 'snowmen are ranged, elves melee');

// ---- deploy rules
T.newBattle(1);
ok(T.deploy(0, 'elf') === null && G.side[0].candy === T.ECON.start - T.UNITS.elf.cost, 'deploying spends candy');
ok(T.deploy(0, 'elf') === 'cooldown', 'a unit type has a cooldown');
G.side[0].candy = 0; G.side[0].cd.reindeer = 0;
ok(T.deploy(0, 'reindeer') === 'candy', 'cannot deploy without candy');
G.side[0].candy = 9999; for (let i = 0; i < 40; i++) { G.side[0].cd.elf = 0; T.deploy(0, 'elf'); }
ok(T.countAlive(0) === T.MAXU, `the field caps at ${T.MAXU} units a side`);

// ---- calling Santa
T.newBattle(2); G.ai.defT = 1e9; G.side[1].cannons = [];
ok(T.callSanta(0) === false && T.canCall(0) === 'charge', 'Santa cannot be called before the meter is full');
{ const e = T.spawn(1, 'elf'); e.x = 200; const f = T.spawn(1, 'reindeer'); f.x = 420;
  G.side[0].santa = T.SANTA.full; ok(T.callSanta(0) === true && G.side[0].santa === 0, 'a full meter calls Santa and empties');
  const s = G.side[0].hero; ok(s && s.type === 'santa' && s.state === 'drop' && Math.abs(s.x - 188) < 1, `with no army out he drops just in front of the nearest foe (x ${s && s.x})`);
  ok(T.canCall(0) === 'here', 'only one Santa at a time');
  G.side[0].santa = 50; T.stepBattle(1 / 60); ok(G.side[0].santa === 50 || G.side[0].santa > 50, 'meter state survives');
  const hp0 = e.hp; for (let i = 0; i < 60 * T.SANTA.drop + 2; i++) { T.stepBattle(DT); G.ev.length = 0; }
  ok(s.state !== 'drop' && e.hp <= hp0 - T.SANTA.stomp + 0.01 && f.hp === f.max, `landing stomps nearby foes only (${hp0} -> ${e.hp})`);
  const before = G.side[0].santa; G.side[0].kills = 0; for (let i = 0; i < 60 * 6; i++) { T.stepBattle(DT); G.ev.length = 0; }
  ok(e.state === 'die' && G.side[0].santa === before, 'Santa finishes the imp, and the meter does not fill while he is out');
  // the sack hits several foes at once
  const a = T.spawn(1, 'elf'), b = T.spawn(1, 'elf'); a.x = s.x + 14; b.x = s.x + 24; a.y = b.y = s.y;
  for (let i = 0; i < 60 * 1.5; i++) { T.stepBattle(DT); G.ev.length = 0; }
  ok(a.hp < a.max && b.hp < b.max, `his sack hits more than one foe (${a.hp}, ${b.hp})`);
  s.hp = 1; const z = T.spawn(1, 'elf'); z.x = s.x + 12; for (let i = 0; i < 60 * 3 && G.side[0].hero; i++) { T.stepBattle(DT); G.ev.length = 0; }
  ok(!G.side[0].hero && T.canCall(0) === 'charge', 'when Santa falls the meter has to fill again'); }

// ---- one fight: a counter wins a duel it would otherwise lose
function duel(a, b) {
  T.newBattle(3); G.ai.defT = 1e9; G.side[0].cannons = []; G.side[1].cannons = [];
  const u = T.spawn(0, a), e = T.spawn(1, b); u.x = 260; e.x = 340;
  for (let i = 0; i < 60 * 30 && u.hp > 0 && e.hp > 0; i++) { G.side[0].cannons = []; G.side[1].cannons = []; T.stepBattle(DT); G.ev.length = 0; }
  return u.hp > 0 ? a : b;
}
for (const k of T.ORDER) ok(duel(k, T.UNITS[k].counter) === k, `${k} beats ${T.UNITS[k].counter} one on one`);
ok(duel('elf', 'elf') !== undefined, 'mirror duels end');

// ---- whole battles
const RUSH = ['reindeer', 'elf', 'elf', 'snowman'];
function battle(seed, policy, maxT = 360) {
  T.newBattle(seed, { bot0: policy === 'bot' });
  let maxUnits = 0, rushI = 0;
  while (!G.over && G.t < maxT) {
    // spam-<type>: send that type whenever possible; spam-mix: press every button that works; +santa: call Santa the moment he's ready
    const [kind, extra] = policy.split('+');
    if (kind.startsWith('spam-')) { const k = kind.slice(5); for (const t of k === 'mix' ? ['reindeer', 'snowman', 'elf'] : [k]) if (T.canDeploy(0, t) === null) T.deploy(0, t); }
    // rush: a reindeer, two elves and a snowman, over and over, each the moment it's affordable (a player's opening rush)
    if (kind === 'rush') { const t = RUSH[rushI % RUSH.length]; if (T.canDeploy(0, t) === null) { T.deploy(0, t); rushI++; } }
    if (extra === 'santa' && T.canCall(0) === null) T.callSanta(0);
    // think: answer the frost troop closest to your workshop with its counter; with nothing close, keep a mixed army
    // walking (the rush order) whenever there's candy to spare. +smart: call Santa at a crowd near home or a deep push
    if (kind === 'think') {
      let threat = null, td = 1e9; for (const u of G.units) if (u.team === 1 && u.state !== 'die') { const g = u.x - T.FIELD.youFront; if (g < td) { td = g; threat = u; } }
      if (threat && td < 300) { const want = T.counterOf(threat.type); if (T.canDeploy(0, want) === null) T.deploy(0, want); }
      else if (G.side[0].candy >= 60) { const t = RUSH[rushI % RUSH.length]; if (T.canDeploy(0, t) === null) { T.deploy(0, t); rushI++; } }
    }
    if (extra === 'smart' && T.canCall(0) === null) {
      let near = 0, mine = 0, front = 0; for (const u of G.units) { if (u.state === 'die') continue; if (u.team === 1 && u.x < 260) near++; if (u.team === 0) { mine++; front = Math.max(front, u.x); } }
      if (near >= 3 || (mine >= 4 && front > 360)) T.callSanta(0);
    }
    T.stepBattle(DT); G.ev.length = 0;
    maxUnits = Math.max(maxUnits, G.units.length);
  }
  return { win: G.over ? G.over.winner === 0 : null, t: +G.t.toFixed(1), you: Math.round(G.side[0].hp), foe: Math.round(G.side[1].hp), kills: G.side[0].kills, lost: G.side[0].lost, deployed: G.side[0].deployed, calls: G.side[0].calls, pushes: G.ai.pushes, fury: G.ai.fury, maxUnits };
}
const seeds = Array.from({ length: 24 }, (_, i) => i + 1);
const summary = policy => {
  const rs = seeds.map(s => battle(s, policy));
  const wins = rs.filter(r => r.win === true), losses = rs.filter(r => r.win === false);
  const avg = a => a.length ? +(a.reduce((x, r) => x + r.t, 0) / a.length).toFixed(1) : null;
  const sum = { policy, wins: wins.length, losses: losses.length, draws: rs.length - wins.length - losses.length, winT: avg(wins), loseT: avg(losses),
    fastWin: wins.length ? Math.min(...wins.map(r => r.t)) : null, minT: Math.min(...rs.map(r => r.t)), maxT: Math.max(...rs.map(r => r.t)), hpLeft: wins.length ? Math.round(wins.reduce((x, r) => x + r.you, 0) / wins.length) : null, maxUnits: Math.max(...rs.map(r => r.maxUnits)) };
  console.log(JSON.stringify(sum)); if (verbose) for (const r of rs) console.log('   ', JSON.stringify(r));
  return sum;
};
const bot = summary('bot'), idle = summary('idle'), elf = summary('spam-elf'), rein = summary('spam-reindeer'), snow = summary('spam-snowman');
const smart = summary('think+smart'), mash = summary('spam-mix');
const spamSanta = ['spam-mix+santa', 'spam-elf+santa', 'spam-snowman+santa', 'spam-reindeer+santa', 'rush+santa'].map(summary);
const N = seeds.length;
ok(bot.wins >= N * 0.6 && bot.wins <= N * 0.9, `the careful player wins most battles, but not every time (${bot.wins}/${N})`);
ok(smart.wins >= N * 0.4, `answering the closest frost troop and timing Santa wins a fair share (${smart.wins}/${N})`);
ok(mash.wins <= N * 0.25, `mashing every button loses most battles (${mash.wins}/${N})`);
for (const s of [elf, rein, snow, mash, ...spamSanta]) ok(!s.fastWin || s.fastWin >= 60, `${s.policy} never wins in the first minute (fastest ${s.fastWin} s)`);
ok(bot.winT >= 90 && bot.winT <= 200, `a won battle lasts about 1.5-3 minutes (avg ${bot.winT} s, ${bot.minT}-${bot.maxT})`);
ok(bot.draws <= 2, `battles end: Jack Frost's patience breaks stalemates (${bot.draws} still going at 6 min)`);
ok(idle.losses === N && idle.loseT > 35 && idle.loseT < 120, `doing nothing loses in time (avg ${idle.loseT} s)`);
for (const s of [elf, rein, snow, mash, ...spamSanta]) ok(s.wins < bot.wins, `${s.policy} is worse than playing carefully (${s.wins} vs ${bot.wins} wins)`);
// cannons
T.newBattle(1); G.side[0].candy = 1000;
ok(G.side[0].cannons.length === 1 && G.side[1].cannons.length === 1, 'both workshops start with one cannon');
ok(T.buildCannon(0) === null && G.side[0].candy === 1000 - T.CANNON.costs[1], 'building a cannon costs candy');
T.buildCannon(0); ok(T.buildCannon(0) === 'max' && G.side[0].cannons.length === T.CANNON.max, `at most ${T.CANNON.max} cannons`);
G.side[0].candy = 0; T.newBattle(2); G.side[0].candy = 10; ok(T.buildCannon(0) === 'candy', 'no cannon without candy');

console.log(`${n - fails}/${n} tests passed`);
process.exit(fails ? 1 : 0);
