// =====================================================================================
//  The book: its pages in order, loading a page, and the robin who shows the way when a
//  page has gone a minute without a find.
// =====================================================================================
const LEVELS = [
  { id: 'village', name: 'The Village', intro: 'Santa has slipped off into the picture, and the reindeer can\'t leave without him.',
    build: () => buildVillage(), backdrop: b => buildBackdrop(b), spots: VILLAGE_SPOTS, santa: 'market', cam: [800, 650] },
  { id: 'lake', name: 'The Frozen Lake', intro: 'Ho ho! Off he went, across the snow to the frozen lake. Can you find him there?',
    build: () => buildLake(), backdrop: b => buildLakeBackdrop(b), spots: LAKE_SPOTS, santa: 'skaters', cam: [800, 640], ask: 'Where is Santa hiding on the lake?' },
      // pages 3 to 5 each define their own entry in their file
      FOREST_PAGE, FARM_PAGE, HILL_PAGE,
];
// build page i and hide Santa on it. He always hides at the page's own spot (L.santa), the same for
// every reader, so those who found him can help others. spotId overrides it, for tests and dev links.
function loadLevel(i, spotId, easy = true) {
  const L = LEVELS[i];
  L.build();
  Scene.backdrop = L.backdrop(new Brush(4096));
  Scene.level = i;
  santaInit(L.spots, spotId || L.santa, easy && L.maxDiff || 9);
  hintInit();
  return L;
}
// ---- the robin hint: after a while it flies to a perch just beside Santa and chirps there
const HINT_AFTER = 60;
const Hint = { obj: null, state: 'off', t0: 0, dur: 1, from: [0, 0], to: [0, 0], chirpT: 0, side: 1 };
function hintInit() {
  Hint.state = 'off';
  Hint.obj = addObj({ id: 'hintRobin', kind: 'bird', x: -200, y: -200, z: 99999, anim: true, hidden: true, draw: drawHintRobin, dur: .8,
    poke: (o) => { say(o.x, o.y - 12, 'Tweet! Look here!'); return 'chirp'; } });
  Hint.obj.rel = [-10, -14, 10, 4];
}
// where the robin perches: beside the part of him that shows (by a doorway, at the door's middle)
function hintPerch(out) {
  const r = santaHitRect(); if (!r) return null;
  const side = Hint.side, y = Santa.spot.mode === 'door' ? (r[1] + r[3]) / 2 + 6 : r[1] - 3;
  out[0] = clamp(r[side > 0 ? 2 : 0] + side * 7, 20, WORLD.w - 20); out[1] = clamp(y, 40, WORLD.h - 10);
  return out;
}
// the robin flies in from just above the view to its perch
function hintStart(t, from) {
  const r = santaHitRect(); if (!r) return false;
  Hint.side = (r[0] + r[2]) / 2 < WORLD.w / 2 ? 1 : -1;
  const to = hintPerch([0, 0]);
  Hint.state = 'fly'; Hint.t0 = t; Hint.from = from; Hint.to = to;
  Hint.dur = clamp(Math.hypot(to[0] - from[0], to[1] - from[1]) / 230, 1.8, 4.5);
  const o = Hint.obj; o.hidden = false; o.x = from[0]; o.y = from[1];
  return true;
}
function hintStep(t, dt) {
  const o = Hint.obj; if (!o || Hint.state === 'off') return;
  if (Santa.state !== 'hide') { if (Hint.state !== 'leave') { Hint.state = 'leave'; Hint.t0 = t; } }
  if (Hint.state === 'fly') {
    // keep aiming for him (he may be skating round)
    hintPerch(Hint.to);
    const k = Math.min(1, (t - Hint.t0) / Hint.dur), e = sstep(0, 1, k), [ax, ay] = Hint.from, [bx, by] = Hint.to;
    const arc = Math.min(140, Math.hypot(bx - ax, by - ay) * .3) * Math.sin(k * PI);
    const nx = lerp(ax, bx, e), ny = lerp(ay, by, e) - arc;
    o.flip = nx >= o.x ? 1 : -1; o.x = nx; o.y = ny;
    if (k >= 1) { Hint.state = 'perch'; Hint.chirpT = t + .3; }
  } else if (Hint.state === 'perch') {
    // stay by him, easing along if he moves, facing him
    if (hintPerch(Hint.to)) { o.x = damp(o.x, Hint.to[0], 6, dt); o.y = damp(o.y, Hint.to[1], 6, dt); o.flip = -Hint.side; }
  } else if (Hint.state === 'leave') {
    const k = (t - Hint.t0) / 1.6; o.x += o.flip * 160 * dt; o.y -= 120 * dt; if (k > 1) { Hint.state = 'off'; o.hidden = true; }
  }
}
function drawHintRobin(b, t, o) {
  const flying = Hint.state === 'fly' || Hint.state === 'leave', s = 1.5;
  if (!flying) b.glow(o.x, o.y - 3, 16, P.sun, .35 + .15 * Math.sin(t * 4));
  b.at(o.x, o.y, s, o.flip || 1);
  const q = flying ? { fly: t, bob: 0 } : [{}, { bob: .8 }, {}, { peck: 1 }][poseAt(t, 3, 4)];
  drawBird(b, q, true);
  b.reset();
}
