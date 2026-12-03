// Headless data tests for every page of the book: layout, hit areas, pokes, look-alike tells, hiding
// spots, finding Santa, the robin hint, and the camera limits. Runs the game's own source in node.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const files = ['01_core', '02_gl', '03_brush', '04_scene', '05_kit', '06_folk', '07_village', '07b_lake', '07c_crowd', '07d_forest', '07e_farm', '07f_hill', '08_santa', '08b_levels', '08c_payoff', '10_input'];
const src = files.map(f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')).join('\n');
const said = [];
const ctx = { console, performance: { now: () => 0 }, addEventListener() {}, document: { getElementById: () => null, addEventListener() {} } };
vm.createContext(ctx);
vm.runInContext(src + `
  say = (x, y, text) => __said.push(text);
  this.api = { WORLD, Scene, Santa, LOOK, SANTA_F, FOLK, KIDS, TOMTE, LAKE_FOLK, FOREST_FOLK, LEVELS, loadLevel, onIce, Hint, hintStart, hintStep, santaHide, santaHitRect, santaTap, santaStep, pickObj, pokeObj, objHit, objBB, Brush, Cam, camLimits, camClampPos, P };`, Object.assign(ctx, { __said: said }));
const A = ctx.api;
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const W = A.WORLD.w, H = A.WORLD.h;
const SOUNDS = new Set(['rustle', 'slide', 'door', 'knock', 'nope', 'hum', 'giggle', 'tomte', 'bark', 'meow', 'chirp', 'jingle', 'clack', 'straw', 'bucket', 'boing', 'snort', 'moose', 'neigh', 'oink', 'crunch',
  'swish', 'splash', 'plop', 'crackle', 'thock', 'caw', 'yip', 'moo', 'baa', 'cluck']);
const ANIMALS = ['dog', 'cat', 'bird', 'hare', 'pig', 'horse', 'reindeer', 'moose', 'crow', 'fox', 'cow', 'sheep', 'goat', 'hen', 'goose'];
const tells = f => [f.beard && f.beard === A.P.white, f.coat === A.P.red && f.trim === A.P.white, (f.belly || 0) >= .8, !!f.sack].filter(Boolean).length;
const centre = r => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
// ---- the book
ok(A.LEVELS.length >= 2 && new Set(A.LEVELS.map(L => L.id)).size === A.LEVELS.length, `${A.LEVELS.length} pages: ${A.LEVELS.map(L => L.id).join(', ')}`);
ok(A.LEVELS.every(L => L.name && L.intro && L.cam && L.spots.length >= 6), 'every page has a name, an intro line, a start view and at least 6 hiding spots');
for (let li = 0; li < A.LEVELS.length; li++) {
  const L = A.LEVELS[li], P = L.id;
  A.loadLevel(li, L.spots[0].id);
  const objs = A.Scene.objs;
  // ---- layout
  const figs = objs.filter(o => o.spec || ANIMALS.includes(o.kind));
  ok(figs.length >= 150, `${P}: ${figs.length} figures (people, tomtar, animals)`);
  const lookTells = figs.filter(o => o.spec && o.kind !== 'tomte').filter(o => o.look ? tells(o.spec) < 1 || tells(o.spec) > 2 : tells(o.spec) > 1);
  ok(lookTells.length === 0, `${P}: look-alikes share one or two tells, everyone else at most one ${lookTells.map(o => o.id).join(' ')}`);
  ok(objs.length >= 110, `${P}: ${objs.length} objects in the picture`);
  const outside = objs.filter(o => o.id !== 'hintRobin' && (b => b[0] < -80 || b[2] > W + 80 || b[1] < 0 || b[3] > H + 60)(A.objBB(o)));
  ok(outside.length === 0, `${P}: every object lies on the page ${outside.map(o => o.id || o.kind).join(' ')}`);
  ok(objs.filter(o => !o.anim).every(o => o.chunk && o.chunk.length % 16 === 0 && o.chunk.length > 0), `${P}: every still object is baked to whole instances`);
  ok(A.Scene.backdrop.length / 16 > 300 && A.Scene.backdrop.length / 16 < 3000, `${P}: backdrop is ${A.Scene.backdrop.length / 16} instances`);
  const ids = objs.filter(o => o.id).map(o => o.id); ok(new Set(ids).size === ids.length, `${P}: object ids are unique`);
  // ---- everything answers a poke with a known sound; nothing costs anything
  const pokeable = objs.filter(o => o.poke && o.id !== 'santa');
  const bad = [];
  for (const o of pokeable) { const h = A.objHit(o), r = A.pokeObj(o, (h[0] + h[2]) / 2, (h[1] + h[3]) / 2, 5); if (!SOUNDS.has(r)) bad.push(`${o.id || o.kind}:${r}`); }
  ok(bad.length === 0, `${P}: all ${pokeable.length} pokeable objects answer with a sound ${bad.join(' ')}`);
  const still = objs.filter(o => !o.poke && !o.anim); ok(still.length === 0, `${P}: nothing still is unpokeable ${still.map(o => o.id || o.kind).join(' ')}`);
  // ---- houses are hit by their outline: the air beside a sloped roof belongs to whoever stands there
  const houses = objs.filter(o => o.shape);
  const roofMiss = houses.filter(o => { const h = A.objHit(o), top = o.y - o.h; return !o.shape(o, o.x, top - 4, 0) || o.shape(o, h[0] + 1, h[1] + 1, 0); });
  ok(houses.length > 0 && roofMiss.length === 0, `${P}: ${houses.length} houses are hit on the roof but not in the air beside it ${roofMiss.map(o => o.id).join(' ')}`);
  { const c = houses[0], h = A.objHit(c), wx = h[0] + 2, wy = h[1] + 4, f = { id: 'testBehind', x: wx, y: c.y - 30, z: c.y - 30, rel: [-6, -40, 6, 0], anim: true, poke: () => 'hum' };
    const all = objs.splice(0, objs.length, c, f);
    ok(A.pickObj(wx, wy, 2) === f, `${P}: a figure just behind ${c.id}, beside its roof, can be poked`); objs.splice(0, objs.length, ...all); }
  const lookFigs = objs.filter(o => o.look || o.kind === 'tomte'); ok(lookFigs.length >= 35, `${P}: ${lookFigs.length} look-alikes and tomtar to fool the eye`);
  // ---- harder to find: his colours are everywhere, costume Santas walk about, and red herrings stand by every spot
  const costumes = figs.filter(o => o.look === 'costume'); ok(costumes.length >= 4 && costumes.every(o => o.spec.hat === 'santa' && tells(o.spec) === 2), `${P}: ${costumes.length} people in Santa costumes, each missing two of his tells`);
  const reds = figs.filter(o => o.spec && (o.spec.coat === A.P.red || o.spec.coat === A.P.redDk)); const folk = figs.filter(o => o.spec).length; ok(reds.length >= folk * .15, `${P}: ${reds.length} of ${folk} people in red coats`);
  const lonely = L.spots.filter(sp => !sp.move && !sp.host).filter(sp => !figs.some(o => o.look && Math.hypot(o.x - sp.x, o.y - sp.y) < 140));
  ok(lonely.length === 0, `${P}: a look-alike stands near every open spot ${lonely.map(s => s.id).join(' ')}`);
  // ---- hiding spots: each one is on the page, and a tap on him there finds him
  ok(new Set(L.spots.map(s => s.id)).size === L.spots.length, `${P}: ${L.spots.length} distinct hiding spots`);
  for (const sp of L.spots) {
    A.santaHide(sp.id, 0); const r = A.santaHitRect();
    ok(r && r[2] > r[0] && r[3] > r[1] && r[0] > 0 && r[2] < W && r[1] > 200 && r[3] < H, `${P} spot ${sp.id}: hit area ${r && r.map(v => v.toFixed(0)).join(',')} on the page`);
    ok(!!(sp.reveal || sp.move), `${P} spot ${sp.id}: has a place to hop out to`);
    const [cx, cy] = centre(r);
    ok(A.santaTap(cx, cy, 1, 1) === true && A.Santa.state === 'reveal', `${P} spot ${sp.id}: a tap on him finds him`);
  }
  A.santaHide(L.spots[1].id, 0); { const r = A.santaHitRect(); ok(A.santaTap(r[2] + 40, r[3] + 40, 2, 1) === false && A.Santa.state === 'hide', `${P}: a tap well away from him does not find him`); }
  ok(L.spots.filter(s => s.mode === 'cap' || s.mode === 'boots' || s.mode === 'door').length >= 2, `${P}: at least two hard spots (cap, boots or doorway)`);
  const seen = new Set(); for (let i = 0; i < 80; i++) { A.santaHide(null); seen.add(A.Santa.spot.id); A.Santa.last = A.Santa.spot.id; }
  ok(seen.size === L.spots.length, `${P}: over many readings he uses every spot`);
  // ---- found: he puffs away and stays gone, so the page can turn
  { A.santaHide(L.spots[0].id, 10); const cues = []; A.santaTap(...centre(A.santaHitRect()), 1, 10);
    for (let t = 10; t < 16; t += .05) A.santaStep(t, k => cues.push(k), false);
    ok(cues.join() === 'puff' && A.Santa.state === 'gone', `${P}: after a find he puffs away and the page is done (${cues.join()})`); }
  // ---- the robin flies to a perch right beside him and waits there
  for (const sp of L.spots) {
    A.loadLevel(li, sp.id);
    ok(A.hintStart(0, [800, 200]) && A.Hint.state === 'fly', `${P} robin for ${sp.id}: takes off`);
    for (let t = 0; t < A.Hint.dur + .2; t += 1 / 30) { A.santaStep(t, () => {}, false); A.hintStep(t, 1 / 30); }
    const o = A.Hint.obj, r = A.santaHitRect(), d = Math.max(r[0] - o.x, o.x - r[2], 0) + Math.max(r[1] - o.y, o.y - r[3], 0);
    ok(A.Hint.state === 'perch' && d < 16 && o.x > 0 && o.x < W && o.y > 0 && o.y < H, `${P} robin for ${sp.id}: perches ${d.toFixed(1)} from him`);
  }
  { const r = A.santaHitRect(); A.santaTap(...centre(r), 1, 9); A.hintStep(9.1, .05); ok(A.Hint.state === 'leave', `${P}: the robin flies off once he is found`); }
}
// ---- the village in detail: roofs, doors, windows, look-alikes
A.loadLevel(0, 'market');
const cA = A.Scene.byId.cA;
ok(A.pokeObj(cA, cA.x - 20, cA.y - 4 - cA.h - 10, 20) === 'slide' && cA.part === 'roof', 'village: poking a roof slides the snow off');
ok(A.pokeObj(cA, cA.x + cA.door, cA.y - 15, 40) === 'door' && cA.part === 'door', 'village: poking a door opens it');
ok(A.pokeObj(cA, cA.x + cA.windows[0], cA.y - 4 - cA.h * .55, 50) === 'knock' && cA.part === 'window', 'village: poking a window brings a face to it');
const baker = A.Scene.byId.baker, bh = A.objHit(baker);
ok(A.pickObj((bh[0] + bh[2]) / 2, bh[1] + 4, 1) === baker, 'village: a tap on the baker picks the baker');
for (let li = 0; li < A.LEVELS.length; li++) { const L = A.LEVELS[li], got = [0, 1].map(() => (A.loadLevel(li), A.Santa.spot.id));
  ok(L.spots.some(s => s.id === L.santa) && got.every(id => id === L.santa), `${L.id}: Santa always hides at the same spot (${got.join(', ')})`);
  // his page spot shows all of him (beard, coat, belly and sack), so the look-alikes' tells matter, among plenty of them
  const sp = L.spots.find(s => s.id === L.santa), alike = A.Scene.objs.filter(o => o.look && o.spec && (sp.move ? o.ice || Math.abs(o.y - A.Santa.obj.y) < 200 : Math.hypot(o.x - sp.x, o.y - sp.y) < 140)).length;
  ok(sp.mode === 'full' && alike >= 4, `${L.id}: he stands in full view at his spot (${sp.mode}) with ${alike} look-alikes round him`); }
// ---- the lake in detail: everyone skating stays on the ice; Santa skating with the crowd can still be found
A.loadLevel(1, 'skaters');
const skaters = A.Scene.objs.filter(o => o.ice || /^(skate\d|bandy\d|train\d|speedSkater|kickGrandpa|chairKid|chairMum|spinner|iceYacht|bandyDog|ball)/.test(o.id || ''));
let offIce = [];
for (let t = 0; t < 60; t += .5) for (const o of skaters) { if (o.update) o.update(o, .5, t); if (!A.onIce(o.x, o.y)) offIce.push(`${o.id}@${t}`); }
ok(skaters.length >= 60 && offIce.length === 0, `lake: ${skaters.length} skaters and players stay on the ice ${offIce.slice(0, 5).join(' ')}`);
{ A.santaStep(0, () => {}, false); const r0 = A.santaHitRect(); A.santaStep(6, () => {}, false); const r1 = A.santaHitRect();
  ok(Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) > 40 && A.onIce(A.Santa.obj.x, A.Santa.obj.y), 'lake: Santa skates round with the crowd');
  ok(A.santaTap(...centre(r1), 1, 6), 'lake: a tap where he is now finds him'); }
const bather = A.Scene.byId.bather; ok(bather && tells(A.LOOK.bather) === 2, 'lake: the bather in the ice hole shares two tells');
// ---- look-alikes share one or two of Santa's four tells; Santa has all four; ordinary folk at most one
ok(tells(A.SANTA_F) === 4, 'Santa shows all four tells: white beard, red coat with white trim, round belly, sack');
for (const [k, f] of Object.entries(A.LOOK)) ok(tells(f) >= 1 && tells(f) <= 2, `look-alike ${k} shares ${tells(f)} of Santa's tells`);
ok(tells(A.TOMTE) === 1 && A.TOMTE.hatC === A.P.red, 'tomtar share the white beard and the red cap');
const crowd = [...Object.values(A.FOLK), ...A.KIDS, ...Object.values(A.LAKE_FOLK), ...Object.values(A.FOREST_FOLK)]; ok(crowd.every(f => tells(f) < 2), 'ordinary folk share at most one tell');
{ const s = A.Scene, L = A.LEVELS.findIndex(l => l.id === 'forest'); A.loadLevel(L); const h = s.byId.fHorse, x0 = h.x; s.objs.forEach(o => o.update && o.update(o, .5, 1)); ok(h.x !== x0 && Math.abs(h.y - (586 + Math.sin(h.x * .004) * 8 - 3)) < .01, 'forest: the log horse follows the road'); }
// ---- the sledding hill in detail: sledders slide down and trudge back up forever; Santa sledding can still be found
{ const hi = A.LEVELS.findIndex(L => L.id === 'hill'), H5 = vm.runInContext('({ hillBigY, HILL_FOLK })', ctx);
  A.loadLevel(hi, 'sledding');
  const sleds = A.Scene.objs.filter(o => /^hill(Sled[A-C]\d|TomteSled\d|Family)$/.test(o.id || ''));
  const at = (o, t) => (o.update(o, .1, t), [o.x, o.y]);
  let off = [], drift = [];
  for (let t = 0; t < 60; t += .25) for (const o of sleds) { const [x, y] = at(o, t); if (y < H5.hillBigY(x) - 2 || y > 860) off.push(`${o.id}@${t}`); }
  for (const o of sleds) for (const t of [1, 4.5, 9, 20]) { const a = at(o, t), b = at(o, t + 308); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > .01) drift.push(o.id); }
  ok(sleds.length >= 10 && off.length === 0, `hill: ${sleds.length} sledders stay on the hill ${off.slice(0, 5).join(' ')}`);
  ok(drift.length === 0, `hill: the sledders go round and round for ever ${drift.join(' ')}`);
  A.santaStep(0, () => {}, false); const r0 = A.santaHitRect(); A.santaStep(6, () => {}, false); const r1 = A.santaHitRect();
  ok(Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) > 40, 'hill: Santa trudges up the hill with his sled');
  ok(A.santaTap(...centre(r1), 1, 6), 'hill: a tap where he is now finds him');
  ok(Object.values(H5.HILL_FOLK).every(f => tells(f) < 2), 'hill: ordinary hill folk share at most one tell'); }
// ---- the payoff on the last page: he stays (no puff), the sleigh flies in, lands by him and leaves across the moon
{ const li = A.LEVELS.length - 1, L = A.LEVELS[li], X = vm.runInContext('({ Payoff, PAY, sleighAt, payLand, payMoon, addNightLights, figPose })', ctx);
  A.loadLevel(li); const cues = []; A.santaTap(...centre(A.santaHitRect()), 1, 10); A.Santa.stay = true;
  for (let t = 10; t < 16; t += .05) A.santaStep(t, k => cues.push(k), false);
  ok(cues.join() === 'stay' && A.Santa.state === 'stay', `${L.id}: found on the last page he stays for the payoff (${cues.join()})`);
  Object.assign(X.Payoff, { sx: A.Santa.obj.x, sy: A.Santa.obj.y, page: L, night: 1 });
  const P2 = X.PAY, land = X.payLand(), moon = X.payMoon(), at = p => X.sleighAt(p);
  ok(at(P2.arrive - .1) === null && at(P2.arrive + .01)[0] > W, 'payoff: the sleigh flies in from off the page');
  ok(Math.hypot(at(P2.land)[0] - land[0], at(P2.land)[1] - land[1]) < .5 && !at(P2.board)[3] && Math.abs(land[0] - X.Payoff.sx) < 60, 'payoff: it lands right beside him and waits');
  let jump = 0; for (let p = P2.arrive; p < P2.gone; p += .02) { const a = at(p), b = at(p + .02); jump = Math.max(jump, Math.hypot(b[0] - a[0], b[1] - a[1])); }
  ok(jump < 30, `payoff: its flight never jumps (${jump.toFixed(1)} per frame at most)`);
  let near = 1e9; for (let p = P2.lift; p < P2.gone; p += .02) near = Math.min(near, Math.hypot(at(p)[0] - moon[0], at(p)[1] - moon[1]));
  ok(near < 10, `payoff: it crosses the moon (${near.toFixed(1)} from its centre)`);
  ok(at(P2.gone)[0] < -100 && P2.card > P2.gone && P2.seat > P2.board && P2.lift > P2.seat, 'payoff: it is gone off the page before the end card');
  ok(moon[1] < 200 && moon[0] > 60 && moon[0] < W - 60, 'payoff: the moon rises in the open sky');
  const n0 = A.Scene.objs.length; X.addNightLights(); const lights = A.Scene.objs.length - n0;
  ok(lights >= 12, `${L.id}: ${lights} windows, lamps and fires light up at night`);
  const kid = A.Scene.objs.find(o => o.kind === 'kid'); Object.assign(X.Payoff, { wave: 1, p: P2.wave + 2 });
  ok(X.figPose(kid, 3).ra > 2, 'payoff: everyone looks up and waves'); Object.assign(X.Payoff, { wave: 0, p: 0, night: 0, page: null }); }// ---- camera
for (const [w, h] of [[1280, 720], [390, 844], [844, 390]]) {
  A.Cam.w = w; A.Cam.h = h; const [zmin, zmax] = A.camLimits();
  ok(zmin * W >= w - 1e-6 && zmin * H >= h - 1e-6 && zmax >= 4, `${w}x${h}: zoom ${zmin.toFixed(2)}..${zmax.toFixed(2)} never shows past the page`);
  const [cx, cy] = A.camClampPos(-500, 5000, zmin * 1.5);
  ok(cx - w / 2 / (zmin * 1.5) >= -1e-6 && cy + h / 2 / (zmin * 1.5) <= H + 1e-6, `${w}x${h}: panning stops at the page edge`);
  ok(18 * zmin >= 12, `${w}x${h}: a child is at least ${(18 * zmin).toFixed(0)} px tall fully zoomed out`);
}
if (fails) { console.log(`${fails} failing`); process.exit(1); } else console.log('all data tests pass');
