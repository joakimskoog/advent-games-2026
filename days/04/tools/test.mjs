// Headless data tests: the texture atlas, the house and outside meshes, lights and room masks,
// collision, the room loop, every interactable reachable and pickable, footsteps by floor,
// the evening's tasks (order, carrying one thing, the oven timer) and its props, Santa's sight lines and sightings,
// the payoff and the chase (behind you after the present, the sprint, never a way out).
// Runs the game's own source in node (no GL, no audio, no DOM).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const files = ['01_core', '02_gl', '03_tex', '04_mesh', '05_house', '06_outside', '07_player', '09c_tasks', '09d_santa', '09e_chase'];
const src = files.map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const ctx = { console, performance: { now: () => 0 } };
vm.createContext(ctx);
vm.runInContext(src + `
  this.api = { makeAtlas, buildHouse, buildOutside, buildPendulum, ROOMS, LIGHTS, GRP, VIEWS, WINDOWS, roomAt, surfaceAt, makePlayer, playerStep, collide, pickThing, wallHit, eyeOf,
    VSTRIDE, MAXL, MAXG, ATLAS, TILE_PX, T, RADIUS, WALK, CEIL,
    buildProps, PROP_AT, makeEvening, evAct, evTask, evText, evTick, evLit, evLabel, evSkipTo, TASKS, OVEN_SECS, CARRY_NAME,
    makeSanta, santaUpdate, sightClear, inView, seesSpot, santaFeet, buildSanta, SANTA_STAGES, santaDark,
    makeChase, chaseUpdate, navBuild, navField, navCell, PAYOFF, CHASE, SANTA_SPOTS, seesFeet, RADIO_EERIE, TREE_DIE, TREE_DIE_COL, buildFrontDoor, PHONE, DOOR, BEDROOM, buildBootprints, buildHandprints, buildPhoto2 };`, ctx);
const A = ctx.api;
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const t0 = Date.now();

// ---- texture atlas
const atlas = A.makeAtlas();
ok(atlas.length === A.ATLAS * A.ATLAS * 4, `atlas is ${A.ATLAS}x${A.ATLAS} RGBA`);
const tiles = Object.values(A.T); ok(Math.max(...tiles) < 64 && new Set(tiles).size === tiles.length, `${tiles.length} distinct tiles fit the 8x8 atlas`);
{ let bad = 0; for (const t of tiles) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = (((t >> 3) * 32 + y) * A.ATLAS + (t & 7) * 32 + x) * 4; if (atlas[i + 3] !== 255) bad++; } ok(bad === 0, 'every texel of every tile is drawn'); }

// ---- meshes
const H = A.buildHouse(), O = A.buildOutside(), Pd = A.buildPendulum();
const checkMesh = (name, d, bounds) => {
  ok(d.length % (A.VSTRIDE * 3) === 0 && d.length > 0, `${name}: ${d.length / A.VSTRIDE / 3} whole triangles`);
  let nan = 0, badTile = 0, badRoom = 0, badEmis = 0, badN = 0, out = 0;
  for (let i = 0; i < d.length; i += A.VSTRIDE) {
    for (let k = 0; k < A.VSTRIDE; k++) if (!Number.isFinite(d[i + k])) nan++;
    if (d[i + 11] < 0 || d[i + 11] > 63 || d[i + 11] % 1) badTile++;
    if (![0, 1, 2, 3].includes(d[i + 12])) badRoom++;
    if (d[i + 13] < 0 || d[i + 13] >= A.MAXG || d[i + 13] % 1) badEmis++;
    if (Math.abs(Math.hypot(d[i + 3], d[i + 4], d[i + 5]) - 1) > 1e-3) badN++;
    if (bounds && (d[i] < bounds[0] || d[i] > bounds[3] || d[i + 1] < bounds[1] || d[i + 1] > bounds[4] || d[i + 2] < bounds[2] || d[i + 2] > bounds[5])) out++;
  }
  ok(nan === 0, `${name}: no NaN or infinite values`); ok(badTile === 0, `${name}: every vertex uses a real tile`);
  ok(badRoom === 0, `${name}: every vertex has a room 0..3`); ok(badEmis === 0, `${name}: emissive groups within ${A.MAXG}`); ok(badN === 0, `${name}: unit normals`);
  if (bounds) ok(out === 0, `${name}: all vertices inside ${bounds.join(',')} (${out} outside)`);
  // a face is lit by one room only: all three vertices of each triangle share it
  let mixed = 0; for (let i = 0; i < d.length; i += A.VSTRIDE * 3) if (d[i + 12] !== d[i + 12 + A.VSTRIDE] || d[i + 12] !== d[i + 12 + 2 * A.VSTRIDE]) mixed++;
  ok(mixed === 0, `${name}: no triangle mixes two rooms (${mixed})`);
};
checkMesh('house', H.data, [-.3, -.15, -.3, 10.3, A.CEIL + .15, 7.3]);
checkMesh('outside', O, [-41, -1, -51, 51, 12, 43]);
checkMesh('pendulum', Pd);
checkMesh('santa', A.buildSanta(3), [-.6, 0, -.3, .6, 2.4, .3]);
{ const tris = (H.data.length + O.length) / A.VSTRIDE / 3; ok(tris < 30000, `static scene is ${Math.round(tris)} triangles (budget 30,000)`); }
{ let ins = 0; for (let i = 0; i < H.data.length; i += A.VSTRIDE) if (H.data[i + 12] === 3 && H.data[i] > .1 && H.data[i] < 9.9 && H.data[i + 2] > .1 && H.data[i + 2] < 6.9) ins++; ok(ins === 0, 'no face inside the rooms is lit as outside'); }
{ let inHouse = 0; for (let i = 0; i < O.length; i += A.VSTRIDE) { const x = O[i], y = O[i + 1], z = O[i + 2]; if (x > .2 && x < 9.8 && z > .2 && z < 6.8 && y > -.05 && y < 2.4) inHouse++; } ok(inHouse === 0, 'nothing outside pokes into the rooms'); }

// ---- lights and room masks
ok(A.LIGHTS.length <= A.MAXL, `${A.LIGHTS.length} lights within the shader's ${A.MAXL}`);
ok(A.LIGHTS.every(l => l.w.length === 4 && l.w.every(v => v >= 0 && v <= 1) && l.r > 0 && l.c.every(v => v >= 0 && v <= 1.01)), 'light weights, radii and colours are in range');
ok(A.LIGHTS.every(l => l.w[A.roomAt(l.p[0], l.p[2])] === 1), 'every light is at full weight in the room it hangs in');
ok(A.LIGHTS.filter(l => A.roomAt(l.p[0], l.p[2]) !== 3).every(l => l.w[3] === 0), 'no inside light reaches the snow outside (window glow does that)');
ok(new Set(A.LIGHTS.map(l => l.id)).size === A.LIGHTS.length, 'light ids are unique');

// ---- rooms and floors
ok(A.roomAt(3, 2) === 0 && A.roomAt(8, 2) === 1 && A.roomAt(5, 6) === 2 && A.roomAt(-2, 3) === 3 && A.roomAt(12, 3) === 3, 'roomAt: living, kitchen, hall, outside');
ok(A.surfaceAt(8, 1.2) === 'tile' && A.surfaceAt(2.5, 2.4) === 'rug' && A.surfaceAt(.6, 4.2) === 'wood' && A.surfaceAt(5, 5.8) === 'rug' && A.surfaceAt(9.6, 6.6) === 'wood', 'footstep surfaces: tile, rug, wood, runner');

// ---- collision: start views are free, walls stop you, nothing lets you leave the house
const free = (x, z) => { const P = A.makePlayer(x, z, 0); A.collide(P, H.colliders); return Math.hypot(P.x - x, P.z - z) < 1e-6; };
for (const [k, v] of Object.entries(A.VIEWS)) ok(free(v[0], v[1]), `view "${k}" starts in free space`);
// the walkways between furniture are at least shoulder-wide (a player squeezing by is not a route)
{ const gaps = [['fireplace and coffee table', 1.05, 1.73], ['coffee table and sofa', 2.27, 2.98]]; for (const [n, a, b] of gaps) ok(b - a >= .65, `walkway between ${n}: ${(b - a).toFixed(2)} m`); }
const walk = (x, z, yaw, sec, mx = 0, my = 1) => { const P = A.makePlayer(x, z, yaw); let steps = 0; for (let t = 0; t < sec; t += 1 / 60) A.playerStep(P, mx, my, false, 1 / 60, H.colliders, () => steps++); P.steps = steps; return P; };
{ const P = walk(2.4, 1.0, 0, 4); ok(P.z >= .08 + A.RADIUS - .01 && P.z < .5, `walking into the window wall stops at it (z ${P.z.toFixed(3)})`); }
{ const P = walk(2.5, 5.8, Math.PI, 4); ok(P.z <= 7 - .08 - A.RADIUS + .01, `walking at the front door does not pass it (z ${P.z.toFixed(3)})`); }
{ const P = walk(1.5, 5.8, 0, 3); ok(A.roomAt(P.x, P.z) === 0, `the hall doorway leads into the living room (${P.x.toFixed(2)}, ${P.z.toFixed(2)})`); }
{ const P = walk(8.7, 5.8, 0, 3); ok(A.roomAt(P.x, P.z) === 2, 'one way into the hall: the wall stops you going straight into the kitchen'); }
{ const P = walk(4.6, 2.2, Math.PI / 2, 3); ok(A.roomAt(P.x, P.z) === 1, `the living room opens into the kitchen (${P.x.toFixed(2)}, ${P.z.toFixed(2)})`); }
{ const P = walk(5, 5.8, Math.PI / 2, 2); ok(P.steps >= 3 && Math.hypot(P.x - 5, P.z - 5.8) > 1.0, `two seconds of walking covers ${Math.hypot(P.x - 5, P.z - 5.8).toFixed(2)} m with ${P.steps} footsteps`); }
{ const P = walk(5, 5.8, Math.PI / 2, 2); ok(Math.abs(P.bobY) < .05 && Math.abs(P.roll) < .05, 'head bob and roll stay small'); }
// flood fill over a 10 cm grid: every free cell of the house connects, and the house is sealed
{
  const N = 0.1, cells = new Map(), key = (i, j) => i + ',' + j;
  for (let i = -5; i <= 105; i++) for (let j = -5; j <= 75; j++) cells.set(key(i, j), free(i * N, j * N));
  const seen = new Set([key(50, 58)]), q = [[50, 58]];
  while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + di, j + dj); if (!seen.has(k) && cells.get(k)) { seen.add(k); q.push([i + di, j + dj]); } } }
  const leaked = [...seen].some(k => { const [i, j] = k.split(',').map(Number); return i < 0 || i > 100 || j < 0 || j > 70; });
  ok(!leaked, 'the house is sealed: no way out through walls, windows or doors');
  const has = (x, z) => seen.has(key(Math.round(x / N), Math.round(z / N)));
  ok(has(2.5, .5) && has(9.0, 2.2) && has(7.85, 6.5) && has(5, 6.5), 'you can walk up to every window and the front door');
  const reach = r => [...seen].some(k => { const [i, j] = k.split(',').map(Number); return A.roomAt(i * N, j * N) === r; });
  ok(reach(0) && reach(1) && reach(2), 'living room, kitchen and hallway are connected');
  const freeCount = [...cells.values()].filter(Boolean).length, inside = [...cells.entries()].filter(([k, v]) => { const [i, j] = k.split(',').map(Number); return v && i > 0 && i < 100 && j > 0 && j < 70; }).length;
  ok(seen.size >= inside * .9, `${seen.size} of ${inside} free cells inside are reachable (${freeCount} free in all)`);
  globalThis.reachable = seen;
}

// ---- interactables: unique, and each one can be picked from somewhere you can stand
ok(new Set(H.things.map(t => t.id)).size === H.things.length, `${H.things.length} interactables with unique ids`);
ok(H.things.every(t => t.name && (t.act || t.say)), 'every interactable has a name and does something');
ok(H.things.every(t => !t.hi || (t.hi[0] >= 0 && t.hi[1] > t.hi[0] && t.hi[1] <= H.data.length / A.VSTRIDE)), 'highlight ranges lie inside the house mesh');
for (const th of H.things) {
  const b = th.box, cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2; let found = null;
  for (const k of reachable) {
    const [i, j] = k.split(',').map(Number), x = i / 10, z = j / 10, d = Math.hypot(x - cx, z - cz);
    if (d > 1.7 || d < .35) continue;
    const P = A.makePlayer(x, z, Math.atan2(cx - x, -(cz - z))), e = A.eyeOf(P); P.pitch = Math.atan2(cy - e[1], d);
    if (A.pickThing(P, H.things, H.colliders) === th) { found = [x, z]; break; }
  }
  ok(!!found, `"${th.id}" can be looked at and used${found ? ` (from ${found[0].toFixed(1)}, ${found[1].toFixed(1)})` : ''}`);
}
{ const P = A.makePlayer(5, 5.8, 0); P.pitch = .3; ok(A.pickThing(P, H.things, H.colliders) === null, 'looking at an empty wall picks nothing'); }
{ const P = A.makePlayer(3.85, 1.9, Math.PI); P.pitch = -.25; ok(A.pickThing(P, H.things, H.colliders) === null, 'the radio is out of reach from across the room'); }

// ---- the evening: props
{ const PR = A.buildProps(); for (const [k, d] of Object.entries(PR)) checkMesh(`prop ${k}`, d, [-.4, -.6, -.4, .4, .4, .4]); }
{
  const at = A.PROP_AT, rm = k => A.roomAt(at[k][0], at[k][2]);
  ok(rm('doughCounter') === 1 && rm('plateTable') === 1 && rm('glassTable') === 1, 'the dough, the plate and the glass start in the kitchen');
  ok(rm('plateFire') === 0 && rm('glassFire') === 0 && rm('stocking') === 0 && rm('present') === 0, 'they end up in the living room: table, mantel, tree');
  const inBox = (k, id) => { const b = H.things.find(t => t.id === id).box, p = at[k]; return p[0] >= b[0] - .05 && p[0] <= b[3] + .05 && p[2] >= b[2] - .05 && p[2] <= b[5] + .05; };
  ok(inBox('doughCounter', 'tray') && inBox('plateTable', 'kitchenTable') && inBox('glassTable', 'kitchenTable') && inBox('plateFire', 'coffeeTable') && inBox('glassFire', 'coffeeTable') && inBox('stocking', 'mantel'),
    'each prop sits where you use it');
}
// ---- the evening: one task at a time, in order, carrying one thing
const sounds = new Set();
{
  const need = { note: 'note', tray: 'tray', oven: 'oven', fridge: 'fridge', kitchenTable: 'table', coffeeTable: 'coffee', closet: 'closet', mantel: 'mantel', tree: 'tree', bedroom: 'bedroom' };
  ok(Object.entries(need).every(([id, act]) => H.things.some(t => t.id === id && t.act === act)), 'every task has its interactable in the house');
  const E = A.makeEvening(), act = a => { const r = A.evAct(E, a); if (r.sound) sounds.add(r.sound); return r; };
  const step = (a, expect) => { const r = act(a); ok(expect(r), `${a}: ${r.say || "(the thing's own action)"}`); return r; };
  ok(A.evTask(E) === 'note' && /note/.test(A.evText(E)), `the first task: "${A.evText(E)}"`);
  ok(!act('closet').spent && !act('mantel').spent && !act('coffee').spent, 'things for later tasks do nothing for the evening yet');
  step('note', r => r.done && !r.spent); ok(A.evTask(E) === 'tree', 'reading the note moves on to the tree');
  ok(A.evLit(E, true) && A.evTask(E) === 'bake' && !A.evLit(E, true), 'lighting the tree completes it once');
  ok(A.evLabel(E, 'tray') === 'Take the cookies', 'the tray offers "Take the cookies"');
  step('tray', r => r.spent && E.carry === 'tray'); ok(/cookie tray/.test(A.CARRY_NAME[E.carry]), 'you carry the cookie tray');
  ok(A.evLabel(E, 'oven') === 'Put the cookies in', 'the oven offers "Put the cookies in"');
  step('oven', r => r.done && E.carry === null && E.oven === A.OVEN_SECS); ok(A.evTask(E) === 'milk', 'with the cookies in, pour the milk');
  step('oven', r => r.spent && /not ready/i.test(r.say)); step('fridge', r => r.done && E.milk);
  ok(/Wait for the cookies \(20\)/.test(A.evText(E)), `the corner counts down: "${A.evText(E)}"`);
  ok(!A.evTick(E, A.OVEN_SECS - .1) && E.oven > 0 && A.evTick(E, .2) && E.baked && !A.evTick(E, 1), 'the oven timer rings once, when it reaches zero');
  ok(A.evText(E) === 'Take the cookies out of the oven', 'then: take them out');
  step('oven', r => r.done && E.out); ok(A.evTask(E) === 'fire', 'cookies and milk are both on the kitchen table');
  step('table', r => r.spent && E.carry === 'plate'); step('closet', r => !r.spent);
  ok(/table by the fire/.test(A.evText(E)), `carrying them changes the line: "${A.evText(E)}"`);
  step('coffee', r => r.done && E.placed && E.carry === null); ok(A.evTask(E) === 'stocking', 'next: the stocking');
  step('closet', r => r.spent && E.carry === 'stocking');
  step('tree', r => !r.spent); ok(E.carry === 'stocking', 'the tree lights still toggle while you hold the stocking');
  step('mantel', r => r.done && E.stocking && E.carry === null);
  step('closet', r => r.spent && E.carry === 'present');
  step('closet', r => r.spent && /hands are full/.test(r.say)); step('mantel', r => /hands are full/.test(r.say)); step('bedroom', r => r.spent && /hands are full/.test(r.say));
  ok(E.carry === 'present', 'one thing at a time: the present stays in your hands');
  ok(A.evLabel(E, 'tree') === 'Put the present under the tree', 'the tree offers to take the present');
  step('tree', r => r.done && E.present && E.done); ok(A.evTask(E) === null && E.n === A.TASKS.length, `all ${A.TASKS.length} tasks done, the evening is over`);
}
{
  const bad = []; for (const id of A.TASKS) { const E = A.makeEvening(); A.evSkipTo(E, id); if (A.evTask(E) !== id || E.n !== A.TASKS.indexOf(id)) bad.push(id); }
  ok(bad.length === 0, `dev links can start at every task ${bad.join(',')}`);
  const E = A.makeEvening(); A.evSkipTo(E, 'bake'); ok(A.evAct(E, 'fridge').spent === false && !E.milk, 'the milk waits until the cookies are in');
  const F = A.makeEvening(); A.evSkipTo(F, 'milk'); F.oven = 0; F.baked = true; ok(A.evAct(F, 'oven').done && /milk/.test(A.evAct(F, 'table').say), 'cookies out before the milk: the table asks for milk first');
}

// ---- Santa: sight lines through the walls, the look-away test, and the evening's stages
const view = { tanV: Math.tan(Math.PI / 6), aspect: 16 / 9 }, head = id => { const f = A.santaFeet(id); return [f[0], f[1] + 1.8, f[2]]; };
// a camera at (x, z) looking at point p; away = the same spot looking at p2
const cam = (x, z, p) => { const P = A.makePlayer(x, z, Math.atan2(p[0] - x, -(p[2] - z))), e = A.eyeOf(P); return { e, yaw: P.yaw, pitch: Math.atan2(p[1] - e[1], Math.hypot(p[0] - x, p[2] - z)) }; };
const runner = (SA, E, evs) => (c, sec) => { const out = []; for (let t = 0; t < sec; t += 1 / 30) for (const e of A.santaUpdate(SA, E, c.e, c.yaw, c.pitch, view, 1 / 30)) out.push(e); if (evs) evs.push(...out); return out; };
{
  ok(A.sightClear([9, 1.6, 2.2], head('lamp')) && A.sightClear([2.5, 1.6, 1.0], head('forest')), 'the street lamp shows through the kitchen window, the forest edge through the living room window');
  ok(!A.sightClear([5, 1.6, 5.8], head('lamp')) && !A.sightClear([8, 1.6, 6], head('forest')), 'the hall walls hide them');
  ok(!A.sightClear([1, 1.6, 5.8], [-3, 1.6, 5.8]) && !A.sightClear([5, 1.6, 6.5], [5, 1.0, 9]), 'closed doors block the view (your room, the front door)');
  ok(A.sightClear([1.5, 1.6, 6], [1.5, 1.6, 3]) && !A.sightClear([3, 1.6, 6], [3, 1.6, 3]), 'open doorways let you see through; the wall beside them does not');
  ok(!A.sightClear([2.5, 2.4, 1.0], [2.5, 3.2, -3]), 'the ceiling hides the sky');
  { const c = cam(9, 2.2, head('lamp')); ok(A.inView(c.e, c.yaw, c.pitch, view, head('lamp')) && !A.inView(c.e, c.yaw + Math.PI, c.pitch, view, head('lamp')), 'the look-away test: in front of the camera, not behind it'); }
  { const c = cam(9, 2.2, head('lamp')), yaw = c.yaw + Math.atan(view.tanV * view.aspect) * .95;
    ok(!A.seesSpot('lamp', c.e, yaw, c.pitch, view) && A.seesSpot('lamp', c.e, yaw, c.pitch, view, true), 'at the edge of the screen he does not count as seen, and he still cannot move'); }
}
{
  // the whole evening with a simulated camera
  const E = A.makeEvening(), SA = A.makeSanta(), evs = [], run = runner(SA, E, evs);
  const hall = cam(5, 5.8, [5, 1.6, 4]), kAway = cam(9, 2.2, [9, 1.6, 6]), kLamp = cam(9, 2.2, head('lamp'));
  A.evSkipTo(E, 'bake'); run(hall, .5); ok(SA.at === null, 'no Santa before the cookies go in the oven');
  E.oven = 20; let o = run(hall, .5); ok(SA.at === 'lamp' && o.includes('appear') && !o.includes('jingle'), 'cookies in the oven: he stands by the street lamp, unseen');
  run(hall, 3); ok(SA.at === 'lamp', 'he waits there until you look');
  o = run(kLamp, .6); ok(o.filter(e => e === 'jingle').length === 1 && SA.visible, 'seen through the kitchen window: one faint jingle');
  o = run(kLamp, .6); ok(SA.at === 'lamp' && !o.includes('vanish'), 'he never goes while you watch (short of looking too long)');
  o = run(kAway, .8); ok(SA.at === null && o.includes('vanish'), 'look away: gone');
  o = run(kLamp, 2); ok(SA.at === null && !o.includes('appear'), 'and in the kitchen he does not come back');
  E.oven = -1; E.baked = E.out = true; E.milk = true; o = run(hall, .2); ok(SA.at === 'forest', 'cookies out: he is at the edge of the forest');
  const win = cam(2.5, 1.0, head('forest')), wAway = cam(2.5, 1.0, [2.5, 1.6, 4]);
  o = run(win, .6); ok(o.includes('jingle'), 'seen at the forest: a faint jingle');
  o = run(wAway, .8); ok(SA.at === null && o.includes('vanish') && !o.includes('step') && !SA.radioDead, 'look away: gone, not closer; the carol is still warping');
  o = run(wAway, 10); ok(SA.at === null && !o.includes('appear'), 'and he does not come back');
  ok(evs.filter(e => e === 'jingle').length === 2 && SA.sightings === 2, 'two sightings, each with its jingle');
  // back into the hall for the stocking: no figure, only the clock stopping and heavy footsteps across the roof to the chimney
  E.placed = true; o = run(cam(1.5, 3.6, [1.5, 1.6, 6]), .3); ok(SA.roofT < 0 && !SA.clockStopped, 'cookies by the fire: nothing yet while you are in the living room');
  const hallIn = cam(1.5, 5.4, [5, 1.6, 6]); o = run(hallIn, .2);
  ok(SA.at === null && SA.want === null && SA.clockStopped && SA.stutter && o.includes('clockStops') && SA.roofT >= 0, 'you step into the hall: the clock stops, the hall light stutters; nobody to see');
  const all = []; const ws = []; for (let t = 0; t < 18; t += 1 / 30) { for (const e of A.santaUpdate(SA, E, hallIn.e, hallIn.yaw, hallIn.pitch, view, 1 / 30)) all.push(e); if (SA.walkX !== null) ws.push([SA.walkX, SA.walkZ]); }
  const steps = all.filter(e => e === 'footstep').length, ci = all.indexOf('chimney');
  ok(steps >= 10 && steps <= 15, `footsteps on the roof (${steps})`);
  ok(ws.length > 0 && ws[0][0] > 8.5 && Math.hypot(ws[ws.length - 1][0] - .75, ws[ws.length - 1][1] - 2.3) < .4 && ws.every(w => w[0] > 0 && w[0] < 10 && w[1] > 0 && w[1] < 7), `they cross over the house from the far end of the hall to the chimney (${ws[0].map(v => v.toFixed(1))} to ${ws[ws.length - 1].map(v => v.toFixed(1))})`);
  ok(ci > all.lastIndexOf('footstep') && all.filter(e => e === 'chimney').length === 1, 'then something comes down the chimney, once');
  ok(SA.eaten && all.indexOf('eaten') > ci, 'after that, while you are away from the fire, the cookies are eaten');
  ok(SA.sightings === 2, 'and you never saw him');
  // the present: the hall goes dim and his shadow stands at its far end; it stays while you look, until you come close
  E.carry = 'stocking'; run(hallIn, .1); E.carry = null; E.stocking = true; o = run(cam(1.6, 2.3, [0, 1.2, 2.3]), .2);
  ok(SA.hallDim && o.includes('hallDim') && SA.at === 'hallEnd' && o.includes('appear'), 'the stocking hung: the hall is dim and, out of sight, his shadow is at the end of it');
  const end = cam(1.6, 5.8, A.santaFeet('hallEnd').map((v, i) => i === 1 ? 1.4 : v)); o = run(end, 3);
  const si = o.indexOf('shadowSeen'), fi = o.indexOf('stare');
  ok(si >= 0 && fi > si && o.includes('vanish') && SA.at === null && !o.includes('jingle'), 'seen from the hall: silent; a second later the lights flicker and it is gone');
  { const F = A.makeEvening(), SB = A.makeSanta(); A.evSkipTo(F, 'present'); const aw = cam(1.6, 5.8, [0, 1.6, 5.8]); A.santaUpdate(SB, F, aw.e, aw.yaw, aw.pitch, view, 1 / 30);
    const lg = []; let t = 0; for (; t < 1.5 && !lg.includes('stare'); t += 1 / 30) lg.push(...A.santaUpdate(SB, F, end.e, end.yaw, end.pitch, view, 1 / 30));
    ok(lg.includes('stare') && t > .9 && t < 1.2, `the shadow shows for about a second (${t.toFixed(2)} s)`);
    const SC = A.makeSanta(); A.santaUpdate(SC, F, aw.e, aw.yaw, aw.pitch, view, 1 / 30); const near = cam(6.6, 5.8, [9.45, 1.4, 5.8]);
    const l2 = A.santaUpdate(SC, F, near.e, near.yaw, near.pitch, view, 1 / 30); ok(l2.includes('stare'), 'come close and it goes at once'); }
  ok(SA.sightings === 2, 'the shadow is not a sighting with bells');
}
{
  // the shadow you never walk up to goes when you take the present, once you look away
  const E = A.makeEvening(), SA = A.makeSanta(); A.evSkipTo(E, 'present'); const away = cam(1.6, 5.8, [0, 1.6, 5.8]), end = cam(3.75, 5.6, [9.45, 1.4, 5.8]);
  A.santaUpdate(SA, E, away.e, away.yaw, away.pitch, view, 1 / 30); ok(SA.at === 'hallEnd' && SA.hallDim, 'straight to the present: dim hall, the shadow at the end');
  E.carry = 'present'; for (let i = 0; i < 30; i++) A.santaUpdate(SA, E, end.e, end.yaw, end.pitch, view, 1 / 30); ok(SA.at === 'hallEnd', 'take the present while looking at it: it stays');
  for (let i = 0; i < 5; i++) A.santaUpdate(SA, E, away.e, away.yaw, away.pitch, view, 1 / 30); ok(SA.at === null, 'look away: gone');
}
{
  // nobody looks: each stage still ends with the story, and what it does to the house still happens
  const E = A.makeEvening(), SA = A.makeSanta(), evs = [], hall = cam(5, 5.8, [5, 1.6, 4]), tick = () => evs.push(...A.santaUpdate(SA, E, hall.e, hall.yaw, hall.pitch, view, 1 / 30));
  A.evSkipTo(E, 'milk'); tick(); E.oven = -1; E.baked = E.out = E.milk = true; tick(); ok(SA.at === 'forest', 'a missed sighting ends when its task does');
  const lr = cam(1.5, 3.6, [0, 1.6, 2.3]); E.placed = true; evs.push(...A.santaUpdate(SA, E, lr.e, lr.yaw, lr.pitch, view, 1 / 30)); ok(!SA.clockStopped && SA.roofT < 0, 'the cookies by the fire: nothing more until you go into the hall');
  E.carry = 'stocking'; tick(); ok(SA.clockStopped && SA.at === null, 'you take the stocking: the clock stops even if you never looked out');
  E.carry = null; E.stocking = true; E.carry = 'present'; tick(); ok(SA.walkX === null && SA.walkDone && SA.eaten, 'carry the present early: the walk on the roof stops and the cookies are eaten');
  ok(evs.filter(e => e === 'jingle').length === 0, 'no jingle for sightings you never saw');
  const F = A.makeEvening(), SB = A.makeSanta(); A.evSkipTo(F, 'present'); A.santaUpdate(SB, F, hall.e, hall.yaw, hall.pitch, view, 1 / 30);
  ok(SB.clockStopped && SB.hallDim, 'a dev link straight to the present runs the earlier stages');
}
{
  // he does not appear, or leave with the story, while you look at his spot
  const T = A.makeSanta(), F = A.makeEvening(), kLamp = cam(9, 2.2, head('lamp')), kAway = cam(9, 2.2, [9, 1.6, 6]); A.evSkipTo(F, 'bake'); F.oven = 20;
  A.santaUpdate(T, F, kLamp.e, kLamp.yaw, kLamp.pitch, view, 1 / 30); ok(T.at === null && T.want === 'lamp', 'cookies in while you look at the street lamp: he waits until you look away');
  const run = runner(T, F); run(kAway, .1); run(kLamp, .5); F.oven = -1; F.baked = F.out = true; run(kLamp, .5);
  ok(T.at === 'lamp', 'the cookies come out while you watch him: he stays until you look away');
  const o = run(kAway, .5); ok(T.at === 'forest' && o.includes('step'), 'look away: gone from the lamp, out at the forest');
}
{
  // looking too long: a flicker, then a dip of the lights; in the dip he is gone
  const E = A.makeEvening(), SA = A.makeSanta(); A.evSkipTo(E, 'milk'); const k = cam(9, 2.2, head('lamp')), away = cam(9, 2.2, [9, 1.6, 6]);
  A.santaUpdate(SA, E, away.e, away.yaw, away.pitch, view, 1 / 30);
  const log = [], at = []; for (let t = 0; t < 3; t += 1 / 30) { log.push(...A.santaUpdate(SA, E, k.e, k.yaw, k.pitch, view, 1 / 30)); at.push([SA.at, A.santaDark(SA, t)]); }
  const si = log.indexOf('stare'), di = log.indexOf('dark'), vi = log.indexOf('vanish'), li = log.indexOf('lightsBack');
  ok(si >= 0 && si < di && di < vi && vi < li && SA.at === null && SA.blackouts === 1, `look too long: the lights flicker, dip, he is gone, the lights steady (${log.join(' ')})`);
  const gone = at.findIndex(r => r[0] === null);
  ok(gone > 0 && at[gone][1] > .8 && at.slice(0, gone).filter(r => r[1] > 0 && r[1] < .8).length > 3, 'first a flicker with him still there, then the dip when he goes');
  ok(at.every(r => r[1] < .9), 'the lights dip, they do not black out');
  const F = A.makeEvening(), SB = A.makeSanta(); A.evSkipTo(F, 'fire'); const fa = cam(2.5, 1.0, head('forest')), aw = cam(2.5, 1.0, [2.5, 1.6, 4]);
  A.santaUpdate(SB, F, aw.e, aw.yaw, aw.pitch, view, 1 / 30); const l2 = []; for (let t = 0; t < 3; t += 1 / 30) l2.push(...A.santaUpdate(SB, F, fa.e, fa.yaw, fa.pitch, view, 1 / 30));
  ok(SB.at === null && l2.includes('stare') && !l2.includes('step'), 'at the forest too: gone, never closer');
}

// ---- the payoff and the chase
{
  const N = A.navBuild(H.colliders), tree = A.SANTA_SPOTS.tree, door = [5, 6.6];
  ok(N.free[A.navCell(tree[0], tree[1])] === 1, 'his place beside the tree is open floor');
  A.navField(N, door[0], door[1]); let free = 0, reach = 0; for (let k = 0; k < N.free.length; k++) if (N.free[k]) { free++; if (N.dist[k] >= 0) reach++; }
  ok(N.dist[A.navCell(tree[0], tree[1])] > 0 && reach / free > .95, `from the tree he can reach the front door, and so can almost all the floor (${reach} of ${free} cells)`);
  for (const [rx, rz, name] of [[3, 3.6, 'living room'], [8.75, 2.1, 'kitchen'], [8.5, 5.8, 'hall']]) ok(N.dist[A.navCell(rx, rz)] >= 0, `the field reaches the ${name}`);
}
const evening = () => { const E = A.makeEvening(); A.evSkipTo(E, 'present'); E.present = E.done = true; E.n = 8; return E; };
// put the present under the tree from (start), then: turn round to look at him (look), or run for the front door (flee)
function payoff({ start = [4.3, 2.6, 24], look = true, flee = false, sec = 12 } = {}) {
  const E = evening(), C = A.makeChase(), P = A.makePlayer(start[0], start[1], start[2] * Math.PI / 180), dt = 1 / 60, evs = [], path = [], snaps = [];
  for (let t = 0; t < sec && !C.outcome; t += dt) {
    let my = 0;
    if (C.phase === 'wait' && look) P.yaw = Math.atan2(C.x - P.x, -(C.z - P.z));
    if (flee && (C.phase === 'pause' || C.phase === 'chase')) { const g = P.z < 4.75 ? [1.5, 5.0] : [5, 6.7]; P.yaw = Math.atan2(g[0] - P.x, -(g[1] - P.z)); my = 1; }
    A.playerStep(P, 0, my, flee, dt, H.colliders, null);
    const ox = C.x, oz = C.z, odx = C.dx;
    for (const e of A.chaseUpdate(C, E, A.eyeOf(P), P.yaw, P.pitch, view, P.x, P.z, dt, H.colliders)) evs.push([e, +t.toFixed(2), +Math.hypot(C.x - P.x, C.z - P.z).toFixed(2)]);
    if (C.phase === 'chase') { path.push([ox, oz, C.x, C.z]); snaps.push(C.dx !== odx); }
  }
  return { C, E, P, evs, path, snaps, at: n => evs.find(e => e[0] === n) };
}
{
  // nobody is by the tree while you carry the present; he comes only once it is under the tree
  const E = A.makeEvening(), C = A.makeChase(); A.evSkipTo(E, 'present'); E.carry = 'present';
  const tr = cam(4.3, 2.6, [5, 1.2, 1]); for (let i = 0; i < 120; i++) A.chaseUpdate(C, E, tr.e, tr.yaw, tr.pitch, view, 4.3, 2.6, 1 / 60, H.colliders);
  ok(C.phase === 'off', 'carrying the present to the tree: nobody there');
  const r = payoff({ look: false, sec: 1.6 }), ap = r.at('appear'), d = Math.hypot(r.C.x - r.P.x, r.C.z - r.P.z);
  ok(ap && Math.abs(ap[1] - A.PAYOFF.delay) < .05, `the present under the tree: ${A.PAYOFF.delay} s later he is there (${ap && ap[1]} s)`);
  const fwd = [Math.sin(r.P.yaw), -Math.cos(r.P.yaw)], dot = ((r.C.x - r.P.x) * fwd[0] + (r.C.z - r.P.z) * fwd[1]) / d;
  ok(d > 1.9 && d < 4.1 && dot < -.3 && A.roomAt(r.C.x, r.C.z) === 0, `behind you, ${d.toFixed(1)} m away, in the living room`);
  ok(!A.seesFeet([r.C.x, 0, r.C.z], r.P && A.eyeOf(r.P), r.P.yaw, r.P.pitch, view, true), 'nowhere near the screen when he appears');
  // from many places by the tree and facing many ways, he always finds somewhere behind you to stand
  let found = 0, tries = 0, bad = 0; const N = A.navBuild(H.colliders);
  for (const [x, z] of [[4.3, 2.6], [3.6, 2.0], [4.9, 2.4], [3.2, 1.4], [5.3, 2.9]]) for (let yd = -60; yd <= 80; yd += 20) {
    tries++; const E2 = evening(), C2 = A.makeChase(), P2 = A.makePlayer(x, z, yd * Math.PI / 180);
    for (let i = 0; i < 150 && C2.phase !== 'wait'; i++) A.chaseUpdate(C2, E2, A.eyeOf(P2), P2.yaw, 0, view, x, z, 1 / 60, H.colliders);
    if (C2.phase === 'wait') { found++; if (!N.free[A.navCell(C2.x, C2.z)] || !A.sightClear([x, 1.5, z], [C2.x, 1.5, C2.z])) bad++; }
  }
  ok(found === tries && bad === 0, `from anywhere you can reach the tree, he finds open floor behind you, in plain sight (${found} of ${tries})`);
}
{
  // turn round: he is there; a heartbeat; he screams and sprints; he always gets you
  const r = payoff(), p = r.at('payoff'), c = r.at('chase'), k = r.at('caught');
  ok(p && c && Math.abs(c[1] - p[1] - A.PAYOFF.pause) < .05, `you see him, and ${A.PAYOFF.pause} s later he comes (${p && c ? (c[1] - p[1]).toFixed(2) : '-'} s)`);
  ok(k && k[1] - c[1] < 1.2 && r.C.outcome === 'caught', `a sprint: he is on you ${(k[1] - c[1]).toFixed(2)} s later`);
  ok(Math.max(...r.path.map(q => Math.hypot(q[2] - q[0], q[3] - q[1]) * 60)) > 5, 'far faster than you can run');
  const u = payoff({ look: false }), uc = u.at('chase'), ua = u.at('appear');
  ok(!u.at('payoff') && uc && Math.abs(uc[1] - ua[1] - A.PAYOFF.unseen) < .05 && u.C.outcome === 'caught', `never turn round: ${A.PAYOFF.unseen} s after the laugh he comes anyway, and gets you`);
  for (const st of [[4.3, 2.6, 24], [3.4, 1.6, 60], [5.0, 2.8, -10]]) { const f = payoff({ start: st, flee: true }); ok(f.C.outcome === 'caught' && !f.evs.some(e => e[0] === 'escaped'), `run for the front door from (${st[0]}, ${st[1]}): caught all the same (${f.at('caught')[1]} s)`); }
  const snapRate = r.snaps.filter(Boolean).length / (r.snaps.length / 60); ok(r.snaps.length < 30 || (snapRate > 9 && snapRate < 14), `he is drawn in jerky snaps (${snapRate.toFixed(1)} a second)`);
}
{
  // his way through the house: never through a wall or furniture, and never stuck, wherever you stand
  let through = 0, inside = 0, worst = 0, stuck = 0; const spots = [[1.5, 6.2], [8.8, 6.0], [8.0, 1.2], [5.2, 3.6], [.7, 3.8], [9.4, 3.8], [3.0, 5.9], [6.6, 6.4]];
  const solid = H.colliders.filter(c => c.kind !== 'lintel' && c.y1 >= .25 && c.y0 <= 1.7);
  for (const [x, z] of spots) {
    const E = evening(), C = A.makeChase(), P = A.makePlayer(x, z, 0); C.phase = 'chase'; C.x = C.dx = 3.95; C.z = C.dz = .75; let t = 0;
    for (; t < 12 && !C.outcome; t += 1 / 60) {
      const ox = C.x, oz = C.z; A.chaseUpdate(C, E, A.eyeOf(P), 0, 0, view, P.x, P.z, 1 / 60, H.colliders);
      if (!A.sightClear([ox, .4, oz], [C.x, .4, C.z])) through++;
      if (solid.some(c => C.x > c.x0 + .05 && C.x < c.x1 - .05 && C.z > c.z0 + .05 && C.z < c.z1 - .05)) inside++;
    }
    if (!C.outcome) stuck++; else worst = Math.max(worst, t);
  }
  ok(through === 0, `he goes round by the doorways, never through a wall (${through} steps through)`);
  ok(inside === 0, `he never stands inside furniture or a wall (${inside})`);
  ok(stuck === 0 && worst < 4, `from the tree he reaches you anywhere in the house, within ${worst.toFixed(1)} s (${stuck} stuck)`);
  const E = evening(), C = A.makeChase(); C.phase = 'chase'; C.x = C.dx = 3.2; C.z = C.dz = 4.25;
  const ev = A.chaseUpdate(C, E, [3.2, 1.6, 4.95], 0, 0, view, 3.2, 4.95, 1 / 60, H.colliders);
  ok(!ev.includes('caught') && C.phase === 'chase', `0.7 m apart through the hall wall: not caught (${C.phase})`);
}
{
  // the radio: gets more wrong with every task, and a little with every sighting, creeping there
  const E = A.makeEvening(), SA = A.makeSanta(), c0 = cam(1.5, 3.6, [0, 1.6, 2.3]), w = [];
  for (let n = 0; n <= 8; n++) { E.n = n; for (let i = 0; i < 600; i++) A.santaUpdate(SA, E, c0.e, c0.yaw, c0.pitch, view, 1 / 30); w.push(+SA.warp.toFixed(2)); }
  ok(A.makeSanta().warp >= .4, `the carol is already wrong when it first comes on (${A.makeSanta().warp})`);
  ok(w[0] >= .4 && w.every((v, i) => i === 0 || v > w[i - 1]) && w[8] >= .95, `the carol gets more wrong task by task (${w.join(' ')})`);
  const F = A.makeEvening(), SB = A.makeSanta(), w0 = SB.warp; F.n = 2; A.santaUpdate(SB, F, c0.e, c0.yaw, c0.pitch, view, 1); ok(SB.warp - w0 < .1, 'creeping, not jumping');
}
{
  // knocking on the front door: while the cookies bake, louder, heavier and more often; silence when they are done
  const E = A.makeEvening(), SA = A.makeSanta(), c0 = cam(8, 3, [8, 1.6, 4.6]), K = [];
  const run = (sec, f) => { const all = []; for (let t = 0; t < sec; t += 1 / 30) { for (const e of A.santaUpdate(SA, E, c0.e, c0.yaw, c0.pitch, view, 1 / 30)) { all.push(e); if (e === 'knock' && f) f(t); } } return all; };
  E.note = E.tree = true; ok(!run(30).includes('knock'), 'no knocking before the cookies go in');
  E.oven = E.ovenSecs = 20; let first = -1; run(19.9, t => { if (first < 0) first = t; K.push([t, SA.knockLoud, SA.knockN]); });
  ok(first >= 2 && first <= 3.5, `the cookies go in: knocking at the front door ${first.toFixed(1)} s later`);
  const gaps = K.slice(1).map((k, i) => k[0] - K[i][0]);
  ok(K.every((k, i) => i === 0 || k[1] >= K[i - 1][1]) && K[K.length - 1][1] >= 2 * K[0][1] && K[0][2] === 3 && K[K.length - 1][2] === 7, `it only grows louder (${K[0][1].toFixed(2)} to ${K[K.length - 1][1].toFixed(2)}), three blows become seven`);
  ok(gaps.every((g, i) => i === 0 || g <= gaps[i - 1] + 1e-6) && gaps[0] > 5 && gaps[gaps.length - 1] < 3, `and comes more often (every ${gaps[0].toFixed(1)} s to every ${gaps[gaps.length - 1].toFixed(1)} s)`);
  ok(K[K.length - 1][0] > 17, `at full force as the timer runs out (last volley at ${K[K.length - 1][0].toFixed(1)} s of 20)`);
  E.oven = -1; E.baked = true; let o = run(.1); ok(o.includes('knockStop') && SA.knockDone, 'the cookies are done: it stops dead');
  E.out = E.milk = E.placed = true; ok(!run(40).includes('knock'), 'and never comes back');
}
{
  // the evening's other scares: the phone, the handprints, the front door, the bedroom door, the bulbs
  const E = A.makeEvening(), SA = A.makeSanta();
  const run = (c, sec) => { const all = []; for (let t = 0; t < sec; t += 1 / 30) for (const e of A.santaUpdate(SA, E, c.e, c.yaw, c.pitch, view, 1 / 30)) all.push(e); return all; };
  const tree = cam(4.6, 2.6, [5.15, 1.4, .95]), kitchenWall = cam(7.15, 4.35, [7.15, 1, 4.9]), byPhone = cam(7.15, 5.5, [7.15, .9, 4.9]);
  E.note = true; let o = run(tree, 6.5); ok(!o.includes('ring') && !SA.ringing, 'the phone is quiet right after the note');
  o = run(tree, 1); ok(o.includes('ring') && SA.ringing, 'a few seconds later it rings in the hall');
  o = run(kitchenWall, 2); ok(SA.ringing, 'it rings on while you stand on the kitchen side of its wall');
  o = run(byPhone, .2); ok(o.includes('ringStop') && !SA.ringing && SA.rang, 'it stops as you reach it');
  o = run(tree, 60); ok(!o.includes('ring'), 'and never rings again');
  { const F = A.makeEvening(), SB = A.makeSanta(); F.note = true; let all = []; for (let t = 0; t < 60; t += 1 / 30) for (const e of A.santaUpdate(SB, F, tree.e, tree.yaw, tree.pitch, view, 1 / 30)) all.push(e);
    ok(all.includes('ring') && all.includes('ringStop') && SB.rang, 'left alone, it gives up'); }
  { const F = A.makeEvening(), SB = A.makeSanta(); F.note = true; for (let t = 0; t < 8; t += 1 / 30) A.santaUpdate(SB, F, tree.e, tree.yaw, tree.pitch, view, 1 / 30); F.oven = 20; A.santaUpdate(SB, F, tree.e, tree.yaw, tree.pitch, view, 1 / 30);
    ok(!SB.ringing && SB.rang, 'it stops when the cookies go in (before the knocking)'); }
  E.tree = true; E.oven = -1; E.baked = E.out = E.milk = E.placed = true;
  const fire = cam(2.0, 3.4, [.5, 1, 2.3]), hallW = cam(3.4, 5.6, [9, 1.6, 5.8]);
  o = run(fire, 2); ok(!SA.hands, 'cookies by the fire: the window is clear while you are in the living room');
  o = run(cam(1.5, 4.9, [2.5, 1.45, 0]), 1); ok(!SA.hands, 'from the hall doorway, looking back at the window: still clear (nothing appears while you watch)');
  o = run(hallW, .1); ok(o.includes('hands') && SA.hands, 'out of the room and looking away: now there are handprints on it');
  E.stocking = true; o = run(fire, .1); ok(o.includes('doorOpen') && SA.prints && !SA.slammed, 'the stocking hung: the front door opens, and wet boot prints lead in');
  o = run(fire, A.DOOR.slam + .2); ok(o.includes('doorSlam') && SA.slammed, `${A.DOOR.slam} s later it slams`);
  o = run(fire, 10); ok(!o.includes('doorOpen') && !o.includes('doorSlam'), 'once');
  E.carry = 'present'; o = run(cam(3.8, 5.7, [1, 1.6, 5.7]), 1); ok(!SA.rattled, 'with the present at the closet: nothing yet');
  o = run(cam(2.3, 5.4, [1.5, 1.6, 4.6]), .1); ok(o.includes('bedroomRattle') && SA.rattled, 'down the hall toward the living room: your bedroom door handle rattles hard');
  o = run(cam(1.5, 5.2, [1.5, 1.6, 4]), 2); ok(!o.includes('bedroomRattle'), 'once');
  const die = Object.entries(A.TREE_DIE), per = {}; for (const [, k] of die) per[k] = (per[k] || 0) + 1;
  ok(die.length === 14 && Object.values(per).every(v => v === 2) && die.every(([i, k]) => +i >= 0 && +i < 36 && +i % 4 === A.TREE_DIE_COL[k]), 'two tree bulbs die with each task from the tree on, 14 of 36, each pair one colour (so it blinks with its own colour until it dies)');
  for (const [name, f, room] of [['the front door', A.buildFrontDoor, 2], ['boot prints', A.buildBootprints, 2], ['handprints', A.buildHandprints, 0], ['the photo', A.buildPhoto2, 0]]) {
    const d = f(); let okv = d.length > 0 && d.length % A.VSTRIDE === 0; for (let i = 0; i < d.length; i++) if (!Number.isFinite(d[i])) okv = false;
    ok(okv, `${name}: a mesh of ${d.length / A.VSTRIDE} vertices`);
  }
}
// ---- sound: the Snd object's methods are unique (a repeated key silently replaces the first), and every
// sound the evening asks for exists
{
  const src = readFileSync(new URL('../src/08_audio.js', import.meta.url), 'utf8'), names = [...src.matchAll(/^  (\w+)\(/gm)].map(m => m[1]);
  const dup = names.filter((n, i) => names.indexOf(n) !== i);
  ok(dup.length === 0, `Snd has ${names.length} methods, none defined twice ${dup.join(',')}`);
  const missing = [...sounds].filter(n => !names.includes(n));
  ok(sounds.size >= 4 && missing.length === 0, `the evening's sounds exist: ${[...sounds].join(', ')} ${missing.length ? 'missing ' + missing.join(',') : ''}`);
}

console.log(`\n${fails ? fails + ' FAILED' : 'all passed'} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(fails ? 1 : 0);
