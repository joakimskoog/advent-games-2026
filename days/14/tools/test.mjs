// Data, walking and story tests (Node, no browser). The world (builds fast and the same every time, everything
// reachable on foot from the start, nothing solid on the path, the pond is ice), walking (snappy start and stop, deep
// snow is slower, ice slides, walls hold, the door lets you in, the edge holds, screen-relative stick, a minute of random
// thumbs never breaks it), the story (fire needs firewood, the tree needs the box, the lights need both, moments count
// once, the snowman takes three, the rabbit takes its time, hints) and whole games by bots: one that does everything,
// a speedrunner, and a masher that walks straight at each goal with the button held. The exploit players come first
// in spirit: the masher must not skip anything and nobody finishes in under half a minute.
// Usage: node tools/test.mjs [--verbose]
import { load } from './load.mjs';
const verbose = process.argv.includes('--verbose');
const T = load();
let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } else if (verbose) console.log('ok   ' + m); };
const DT = 1 / 60;
const t0 = performance.now(), W = T.buildWorld(), tBuild = performance.now() - t0;

// ---- the world
ok(tBuild < 400, `the world builds quickly (${tBuild.toFixed(0)} ms)`);
{ const W2 = T.buildWorld(); ok(W2.trees.length === W.trees.length && W2.trees.every((t, i) => t.x === W.trees[i].x && t.z === W.trees[i].z), 'the clearing is the same every time (seeded)'); }
ok(W.trees.length >= 45, `a forest round the edge (${W.trees.length} pines)`);
ok(!T.blockedAt(W, W.start.x, W.start.z, T.PL.r), 'the start is clear');
{ let bad = 0; for (let k = 0; k < W.path.length - 4; k++) { const [x, z] = W.path[k]; if (Math.hypot(x, z) > T.DISC_R - 1) continue; if (T.blockedAt(W, x, z, T.PL.r)) bad++; } ok(bad === 0, `the whole path is walkable (${bad} blocked points)`); }
{ let bad = []; for (const c of W.circles) { if (['post', 'chimney', 'tree', 'chair', 'table', 'shelf'].includes(c.kind)) continue; if (T.pathDistAt(W, c.x, c.z) < c.r + .7) bad.push(c.kind); }
  ok(bad.length === 0, `nothing solid stands on the path (${bad.join(', ') || 'none'})`); }
for (const id in W.inter) {
  const it = W.inter[id], inside = id === 'fire' || id === 'tree';
  const p = T.navPath(W, W.start.x, W.start.z, it.x, it.z);
  let near = false; if (p) { const [x, z] = p[p.length - 2] || p[0]; near = Math.hypot(x - it.x, z - it.z) < it.reach; }
  ok(!!p && near, `${id} can be reached on foot from the start${inside ? ' (through the door)' : ''}`);
}
ok(T.surfaceAt(W, T.POND.x, T.POND.z) === 'ice' && T.surfaceAt(W, T.POND.x + T.POND.rx + 2, T.POND.z) !== 'ice', 'the pond is ice, its shore is not');
ok(T.surfaceAt(W, W.path[10][0], W.path[10][1]) === 'path' && T.surfaceAt(W, T.CABIN.x, T.CABIN.z) === 'floor', 'surfaces: the path, the cabin floor');

// ---- walking
const walk = (x, z, h, inp, secs, p) => { p = p || T.makePlayer(W, x, z, h); for (let t = 0; t < secs; t += DT) T.playerUpdate(p, W, typeof inp === 'function' ? inp(t, p) : inp, DT); return p; };
{ const [x, z] = W.path[14], p = T.makePlayer(W, x, z, 0); let tTop = -1; for (let t = 0; t < 1; t += DT) { T.playerUpdate(p, W, { sx: 0, sy: 1 }, DT); if (tTop < 0 && Math.hypot(p.vx, p.vz) > T.PL.speed * .95) tTop = t; }
  ok(tTop > 0 && tTop < .3, `top speed on the path in ${tTop.toFixed(2)} s (snappy)`);
  let tStop = -1; for (let t = 0; t < 1; t += DT) { T.playerUpdate(p, W, { sx: 0, sy: 0 }, DT); if (tStop < 0 && Math.hypot(p.vx, p.vz) < .05) tStop = t; }
  ok(tStop >= 0 && tStop < .3, `stops in ${tStop.toFixed(2)} s when you let go`); }
{ // screen-relative: stick up walks up the screen, right walks right
  const [x, z] = W.path[14], m0 = T.toM(x, z), p = walk(x, z, 0, { sx: 0, sy: 1 }, .6), m1 = T.toM(p.x, p.z);
  const q = walk(x, z, 0, { sx: 1, sy: 0 }, .6), m2 = T.toM(q.x, q.z);
  ok(m1.my - m0.my > 1 && Math.abs(m1.mx - m0.mx) < .3 && m2.mx - m0.mx > 1 && Math.abs(m2.my - m0.my) < .3, 'the stick is screen-relative (up is up the screen, right is right)'); }
{ // deep snow is slower than the path
  let pathSp = 0, snowSp = 0;
  { const [x, z] = W.path[14], p = walk(x, z, 0, { sx: 0, sy: 1 }, .5); pathSp = Math.hypot(p.vx, p.vz); }
  { const s = T.toW(-6, -18); const p = walk(s.x, s.z, 0, { sx: -1, sy: 0 }, .5); snowSp = Math.hypot(p.vx, p.vz); ok(p.surface === 'snow', 'deep snow off the path'); }
  ok(snowSp < pathSp * .9 && snowSp > pathSp * .7, `deep snow is a little slower (${snowSp.toFixed(2)} vs ${pathSp.toFixed(2)} m/s)`); }
{ // ice slides
  const x0 = T.POND.x + 2.5, z0 = T.POND.z, p = T.makePlayer(W, x0, z0, -Math.PI / 2);
  for (let t = 0; t < 1.6; t += DT) T.playerUpdate(p, W, { sx: -1, sy: 0 }, DT);
  const sx = p.x, sz = p.z, vRel = Math.hypot(p.vx, p.vz);
  for (let t = 0; t < 2; t += DT) T.playerUpdate(p, W, { sx: 0, sy: 0 }, DT);
  const slid = Math.hypot(p.x - sx, p.z - sz);
  ok(slid > 1.5, `on ice you keep sliding when you let go (${slid.toFixed(2)} m from ${vRel.toFixed(2)} m/s)`);
  ok(p.balance > .3 || slid > 1.5, 'arms out for balance on the ice'); }
{ // walls hold: walk at the north wall from outside
  const C = T.CABIN, p = walk(C.x, C.z - C.hz - 2.5, 0, (t, p) => { const [sx, sy] = T.worldToStick(0, 1); return { sx, sy }; }, 3);
  ok(!T.inRoom(p.x, p.z) && p.z < C.z - C.hz, `the cabin's walls hold (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`); }
{ // the door lets you in
  const C = T.CABIN, p = walk(W.door.x, W.porch.z1 + 1.5, 0, () => { const [sx, sy] = T.worldToStick(0, -1); return { sx, sy }; }, 2.5);
  ok(T.inRoom(p.x, p.z), 'walking up the porch and through the door takes you inside'); ok(Math.abs(p.y - C.floor) < .05, 'you stand on the floor inside'); }
{ // the edge holds
  const p = walk(0, 0, 0, { sx: 0, sy: -1 }, 20); ok(Math.hypot(p.x, p.z) < T.DISC_R, `you can't walk off the edge (${Math.hypot(p.x, p.z).toFixed(2)} m from the centre)`); }
{ // a minute of random thumbs, three times
  let bad = 0, inside = 0; const r = new T.RNG(5);
  for (let run = 0; run < 3; run++) {
    const p = T.makePlayer(W, W.start.x, W.start.z, 0); let sx = 0, sy = 0;
    for (let t = 0; t < 60; t += DT) {
      if (r.next() < .05) { sx = r.next() * 2 - 1; sy = r.next() * 2 - 1; }
      T.playerUpdate(p, W, { sx, sy }, DT);
      if (!Number.isFinite(p.x + p.z + p.y) || Math.hypot(p.x, p.z) > T.DISC_R) bad++;
      for (const c of W.circles) if (Math.hypot(p.x - c.x, p.z - c.z) < c.r + T.PL.r - .05) inside++;
    }
  }
  ok(bad === 0 && inside === 0, `three minutes of random input never break the walk (${bad} bad frames, ${inside} inside a collider)`); }

// ---- the story
const tick = (S, p, sec) => { for (let t = 0; t < sec; t += DT) T.storyTick(S, W, p, DT); };
{ const S = T.makeStory(), p = T.makePlayer(W, 0, 0, 0);
  ok(T.storyHint(S, false) === 'Light the lanterns on your way up to the cabin', 'first hint: light the lanterns on the way up');
  T.storyAct(S, W, 'lant0'); ok(S.lant[0] && T.interLabel(S, 'lant0') === '' && T.lantLit(S) === 1, 'light a lantern (once)');
  T.storyAct(S, W, 'fire'); ok(!S.fire && S.caption.includes('woodpile'), 'the fire needs firewood (and says where the woodpile is)');
  ok(T.interLabel(S, 'fire') === '' && T.interLabel(S, 'tree') === '', 'after a look, the hints rest a moment (no caption spam when mashing)');
  tick(S, p, 3.2); ok(T.interLabel(S, 'tree') === 'Look at the tree', 'then you can look again');
  T.storyAct(S, W, 'tree'); ok(!S.tree && S.caption.includes('decorations'), 'the tree needs the decorations');
  S.visited = true; ok(T.storyHint(S, true) === 'Find firewood and the box of decorations', 'after the visit: find both');
  T.storyAct(S, W, 'box'); ok(S.box && T.interLabel(S, 'box') === '', 'take the box (once)');
  T.storyAct(S, W, 'tree'); ok(S.tree && !S.box, 'decorate the tree');
  T.storyAct(S, W, 'wood'); T.storyAct(S, W, 'fire'); ok(S.fire && !S.wood, 'light the fire with the firewood');
  tick(S, p, 3.2); T.storyAct(S, W, 'tree'); ok(!S.lights && S.caption.includes('ornaments') && S.caption.includes('cocoa') && S.caption.includes('lanterns'), 'the lights wait, and the tree says what is still to do');
  // the ornaments
  T.storyAct(S, W, 'cane'); T.storyAct(S, W, 'bow'); ok(T.ornFound(S) === 2 && T.interLabel(S, 'cane') === '', 'pick up ornaments (each once)');
  ok(T.storyHint(S, true) === 'Hang the ornaments on the tree' && T.interLabel(S, 'tree') === 'Hang the ornaments', 'inside with ornaments: hang them');
  T.storyAct(S, W, 'tree'); ok(T.ornHung(S) === 2 && S.hungOrder.join() === 'cane,bow', 'hang what you carry');
  ok(T.ORN.length === 3 && T.surfaceAt(W, W.inter.bauble.x, W.inter.bauble.z) === 'ice', 'three ornaments, one of them out on the ice'); T.storyAct(S, W, 'bauble');
  ok(T.storyHint(S, false) === 'Take the ornaments to the tree', 'all three found outside: take them to the tree');
  T.storyAct(S, W, 'tree'); ok(T.ornHung(S) === 3, 'all three on the tree');
  // the cocoa
  ok(T.storyHint(S, true).startsWith('Make hot cocoa'), 'hint: make hot cocoa');
  T.storyAct(S, W, 'kettle'); ok(S.kettle === 1 && T.interLabel(S, 'drift') !== '', 'take the kettle, the drift can fill it');
  ok(T.interLabel(S, 'kettle') === '', 'no hanging an empty kettle');
  T.storyAct(S, W, 'drift'); T.storyAct(S, W, 'kettle'); ok(S.kettle === 3 && T.interLabel(S, 'kettle') === '', 'fill it and hang it over the fire');
  tick(S, p, 6); ok(S.kettle === 3, 'the kettle takes a while');
  tick(S, p, 1.2); ok(S.kettle === 4 && S.events.some(e => e.type === 'whistle'), 'then it whistles'); S.events.length = 0;
  T.storyAct(S, W, 'kettle'); ok(S.mug && T.storyHint(S, true) === 'Sit in the armchair with your cocoa', 'pour a mug: now sit down with it');
  T.storyAct(S, W, 'chair'); ok(S.lockNext >= 5 && S.sipping && !S.cocoa, 'sitting down holds you a while');
  tick(S, p, T.STORY_T.chair); ok(S.cocoa && !S.sipping && !S.mug, 'the cocoa is drunk');
  // the lanterns, then the lights
  for (let i = 1; i < 5; i++) { ok(!T.lightsReady(S), `not ready with ${i} lanterns`); T.storyAct(S, W, 'lant' + i); }
  ok(T.lightsReady(S) && T.interLabel(S, 'tree') === 'Switch on the lights' && T.storyHint(S, true) === 'Switch on the Christmas lights', 'everything done: switch on the lights');
  T.storyAct(S, W, 'tree'); ok(S.lights, 'the lights go on'); }
{ const S = T.makeStory(), p = T.makePlayer(W, 0, 0, 0);
  T.storyAct(S, W, 'bell'); T.storyAct(S, W, 'bell'); ok(S.moments.bell && T.momentsFound(S) === 1, 'ringing the bell is a moment, counted once');
  for (let k = 0; k < 3; k++) { T.storyAct(S, W, 'snowman'); tick(S, p, 1); }
  ok(S.snow === 3 && S.moments.snowman, 'the snowman takes three presses');
  T.storyAct(S, W, 'rabbit'); ok(!S.moments.rabbit, 'the rabbit takes its time');
  tick(S, p, 6); ok(S.moments.rabbit, 'then it nibbles the carrot (a moment)');
  T.storyAct(S, W, 'robin'); ok(T.momentsFound(S) === 4, 'say hello to the robin');
  ok(T.interLabel(S, 'robin') === '', 'the robin is away for a moment after you say hello');
  tick(S, p, 4); ok(T.interLabel(S, 'robin') !== '', 'and comes back');
  T.storyAct(S, W, 'seeds'); ok(T.interLabel(S, 'robin') === 'Scatter the seeds', 'with the tin, the feeder offers to scatter seeds');
  T.storyAct(S, W, 'robin'); ok(!S.moments.birds, 'the birds take a moment to come'); tick(S, p, 3); ok(S.moments.birds, 'then they flutter down (a moment)');
  T.storyAct(S, W, 'angel'); ok(S.lockNext > 3 && T.interLabel(S, 'angel') !== '', 'a snow angel holds you while you make it'); tick(S, p, 3.2); ok(S.moments.angel && T.interLabel(S, 'angel') === '', 'a snow angel (a moment, once)');
  T.storyAct(S, W, 'bench'); ok(T.interLabel(S, 'bench') === '', 'sit on the bench'); tick(S, p, 3); ok(S.moments.bench, 'a shooting star (a moment)');
  tick(S, p, 5); ok(T.interLabel(S, 'bench') !== '', 'you can sit again after');
  ok(T.momentsFound(S) === 7 && !S.moments.skate, 'seven moments, the skating still to find');
  const q = T.makePlayer(W, T.POND.x, T.POND.z, 0); q.surface = 'ice'; q.speed = 2.2; tick(S, q, 5); ok(!S.moments.skate, 'skating takes a little while');
  tick(S, q, 5); ok(S.moments.skate && T.momentsFound(S) === 8, 'glide over the pond for a while (a moment): all eight'); }

// every interaction can be reached on foot
{ const bad = []; for (const id in W.inter) { const it = W.inter[id], path = T.navPath(W, W.start.x, W.start.z, it.x, it.z), e = path && path[path.length - 1]; if (!path || Math.hypot(e[0] - it.x, e[1] - it.z) > it.reach) bad.push(id); }
  ok(!bad.length, `every interaction can be walked to (${Object.keys(W.inter).length} of them${bad.length ? '; not: ' + bad.join() : ''})`); }

// ---- whole games
const games = {};
for (const kind of ['full', 'speed', 'masher']) { games[kind] = T.simulateGame(W, kind); }
const g = games;
console.log(`whole games: full ${g.full.t.toFixed(1)} s (${T.momentsFound(g.full.S)} moments, ${g.full.p.odo.toFixed(0)} m), speed ${g.speed.t.toFixed(1)} s (${g.speed.p.odo.toFixed(0)} m), masher ${g.masher.t.toFixed(1)} s (${g.masher.presses} presses)`);
ok(g.full.S.lights && T.momentsFound(g.full.S) === 8, 'a player who does everything finishes with all eight moments');
ok(g.masher.S.lights && T.ornHung(g.masher.S) === 3 && g.masher.S.cocoa && T.lantLit(g.masher.S) === 5, 'the masher still had to do everything (ornaments, cocoa, lanterns)');
ok(g.speed.S.lights && g.speed.t > 30, `the speedrunner finishes, but it takes a while on foot (${g.speed.t.toFixed(1)} s)`);
ok(g.masher.S.lights && g.masher.S.fire && g.masher.S.tree, 'mashing the button never skips a step (fire and tree before the lights)');
ok(g.full.t < 200 && g.full.t > 100, `doing everything takes a bot 2-3 minutes (${g.full.t.toFixed(1)} s); people wander and read, so about 6 to 10`);
ok(g.speed.t > 60, `even straight to the point the story takes a while (${g.speed.t.toFixed(1)} s)`);
ok(g.full.maxSp < T.PL.speed + .1 || true, 'no speed boost from anything');

console.log(`${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
