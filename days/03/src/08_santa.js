// =====================================================================================
//  Santa: the only figure with all four tells (white beard, red coat with white trim, round
//  belly, sack). On each page he hides at one of that page's spots, showing less of himself
//  at the harder ones. Found, he hops out, chuckles and vanishes in a puff of snow.
// =====================================================================================
const SANTA_S = 1;   // no bigger than anyone else in the crowd
// mode: full (whole figure, maybe half covered), head (peeks round something), door (in a doorway),
// boots (only his boots show), cap (only his cap shows). reveal is where he hops out when found.
// z: his depth (just behind whatever covers him). diff: 1 easy .. 3 hard.
// move(t) -> [x, y, flip] for a spot where he goes about with the crowd; pose(t) and pre(b, t) dress him for it.
const VILLAGE_SPOTS = [
  { id: 'market', mode: 'full', x: 510, y: 748, flip: 1, diff: 1, hint: 'in the market crowd', reveal: [510, 748] },
  { id: 'goat', mode: 'full', x: 790, y: 756, flip: 1, diff: 1, hint: 'behind the Yule goat', reveal: [776, 794] },
  { id: 'door', mode: 'door', host: 'cE', diff: 3, hint: 'in a cottage doorway', reveal: [214, 930] },
  { id: 'chimney', mode: 'head', host: 'cC', flip: 1, diff: 2, hint: 'up on a roof', reveal: [1062, 372] },
  { id: 'boots', mode: 'boots', x: 1030, y: 716.4, z: 717.8, flip: 1, diff: 3, hint: 'under a market stall', reveal: [1062, 744] },
  { id: 'woodpile', mode: 'cap', x: 1517, y: 899.5, z: 914.9, flip: 1, diff: 3, hint: 'behind the woodpile', reveal: [1532, 938] },
  { id: 'snowman', mode: 'head', x: 1100.5, y: 852, z: 879.9, flip: -1, diff: 2, hint: 'behind the snowman', reveal: [1088, 902] },
];
const SANTA_IDLE = [{}, { look: 1 }, { blink: 1 }, { ra: .4, look: -1 }];
const SANTA_WAVE = [{ ra: 2.9, la: .4, mouth: 1, bob: 1 }, { ra: 2.4, la: .3, mouth: 1, wink: 1 }];
const Santa = { obj: null, spots: VILLAGE_SPOTS, spot: null, state: 'gone', t0: 0, found: 0, last: null, flip: 1, rng: new RNG(1224) };
// world rect where a tap finds him, for each mode (relative to his anchor, before mirroring)
const SANTA_HIT = { full: [-9, -41, 10, 1], head: [-7, -9, 7, 9], door: [-9, -30, 7, -4], boots: [-6, -4.5, 9, 1.5], cap: [-12, -12, 5, -1] };
function santaAnchor(sp, t = Scene.t || 0) {
  if (sp.move) return sp.move(t);
  if (sp.mode === 'door') { const c = Scene.byId[sp.host]; return [c.x + c.door, c.y - 4, 1]; }
  if (sp.host && sp.mode === 'head') { const ch = Scene.byId[sp.host].chim; return [ch.x + 5.5, ch.y - 17, sp.flip || 1]; }
  return [sp.x, sp.y, sp.flip || 1];
}
function santaHitRect() {
  const sp = Santa.spot; if (!sp || Santa.state !== 'hide') return null;
  const o = Santa.obj, r = SANTA_HIT[sp.mode], f = sp.mode === 'door' ? 1 : Santa.flip;
  return f > 0 ? [o.x + r[0], o.y + r[1], o.x + r[2], o.y + r[3]] : [o.x - r[2], o.y + r[1], o.x - r[0], o.y + r[3]];
}
function drawSantaPeek(b, t, mode, x, y, flip) {
  b.flags = FIG_FLAGS;
  if (mode === 'head') {
    const duck = poseAt(t, .8, 5) === 3 ? 2.2 : 0, q = SANTA_IDLE[poseAt(t, 1.2, 4)];
    b.at(x, y + duck, SANTA_S, flip);
    b.box(-1, 7.5, 6.8, 3.6, 3, P.red); b.box(-1, 5.6, 6.4, 1.2, .8, P.white);
    drawHead(b, SANTA_F, 0, 0, 4.3, q);
  } else if (mode === 'boots') {
    const tap = poseAt(t, 2.5, 8);
    b.at(x, y, SANTA_S, flip);
    for (const [bx, lift] of [[-1.6, tap === 1 || tap === 3 ? 1 : 0], [3.6, 0]]) { b.ell(bx + .9, -1.2 - lift, 2.7, 1.55, P.black); b.box(bx, -3.2 - lift, 2.1, .8, .5, P.white, .7); }
  } else if (mode === 'cap') {
    const bob = poseAt(t, .7, 4) === 2 ? -1.6 : 0;
    b.at(x, y + bob, SANTA_S, flip);
    drawHat(b, SANTA_F, 0, 0, 4.3, {});
  }
  b.reset();
}
// drawn by a building between its dark doorway and the door leaf, when he hides in that doorway
function drawSantaInDoor(b, x, y, open, t, host) {
  if (Santa.state !== 'hide' || Santa.spot?.mode !== 'door' || Santa.spot.host !== host.id) return;
  const lean = poseAt(t, .8, 5) === 2 ? 1.4 : 0, q = SANTA_IDLE[poseAt(t, 1.2, 4)];
  b.flags = FIG_FLAGS; b.at(x + 1 + lean, y, .95, -1);
  b.trap(0, -9, 7.4, 4.6, 8, P.red); b.ell(-1, -9, 6.6, 6, P.red); b.box(-1.5, -9, 1, 7.5, .8, P.white, .8); b.box(0, -9.5, 6.4, 1.2, .4, P.black);
  b.seg(4, -15, 7.5, -14, 1.7, 1.5, P.red); b.dot(8, -14.2, 1.6, P.white);
  drawHead(b, SANTA_F, 0, -20.6, 4.3, q);
  b.reset();
}
function drawSantaObj(b, t, o) {
  const sp = Santa.spot;
  if (Santa.state === 'reveal') {
    const k = (t - Santa.t0), q = SANTA_WAVE[poseAt(t, 3, 2)], hop = Math.max(0, Math.sin(Math.min(1, k * 2.5) * PI)) * 8;
    b.shadow(o.x + 4, o.y + .5, 8.5, 2.4, .5);
    b.at(o.x, o.y - hop, SANTA_S, Santa.flip); drawPerson(b, SANTA_F, q); b.reset();
    return;
  }
  if (Santa.state !== 'hide' || !sp) return;
  if (sp.mode === 'full') {
    const q = sp.pose ? sp.pose(t) : SANTA_IDLE[poseAt(t, 1.2, 4)];
    b.shadow(o.x + 4 * Santa.flip, o.y + .5, 8.5, 2.4, .5); b.at(o.x, o.y, SANTA_S, Santa.flip);
    if (sp.pre) sp.pre(b, t, q);
    drawPerson(b, SANTA_F, q); b.reset();
  } else if (sp.mode !== 'door') drawSantaPeek(b, t, sp.mode, o.x, o.y, Santa.flip);
}
// a new page: its spots, his object, and his first hiding place (maxDiff keeps page 1 gentle)
function santaInit(spots, spotId, maxDiff = 9) {
  Santa.spots = spots; Santa.state = 'gone'; Santa.spot = null; Santa.stay = false;
  // every doorway he might use stands ajar, so an open door gives nothing away
  for (const s of spots) if (s.mode === 'door') { const c = Scene.byId[s.host]; c.ajar = .5; c.doorIn = drawSantaInDoor; rebake(c); }
  Santa.obj = addObj({ id: 'santa', x: 0, y: 0, anim: true, draw: drawSantaObj });
  Santa.last = null;
  santaHide(spotId, 0, maxDiff);
}
function santaHide(spotId, t = 0, maxDiff = 9) {
  const spots = Santa.spots;
  let sp = spots.find(s => s.id === spotId);
  if (!sp) { let pool = spots.filter(s => s.id !== Santa.last && (s.diff || 1) <= maxDiff); if (!pool.length) pool = spots; sp = pool[Math.floor(Santa.rng.next() * pool.length)]; }
  Santa.spot = sp; Santa.state = 'hide'; Santa.t0 = t;
  for (const s of spots) if (s.host) Scene.byId[s.host].live = false;
  if (sp.host) Scene.byId[sp.host].live = true;
  const [x, y, f] = santaAnchor(sp, t), o = Santa.obj;
  o.x = x; o.y = y; o.hidden = sp.mode === 'door'; Santa.flip = f;
  o.z = sp.z != null ? sp.z : sp.mode === 'head' && sp.host ? Scene.byId[sp.host].y + .4 : y;
  o.rel = [-40, -60, 40, 20];
}
// returns true when the tap found him
function santaTap(wx, wy, tol, t) {
  const r = santaHitRect(); if (!r) return false;
  if (wx < r[0] - tol || wx > r[2] + tol || wy < r[1] - tol || wy > r[3] + tol) return false;
  const sp = Santa.spot, o = Santa.obj;
  Santa.state = 'reveal'; Santa.t0 = t; Santa.found++; Santa.last = sp.id;
  if (sp.host) Scene.byId[sp.host].live = false;
  puff(o.x, o.y - 8, 10, { r: 3, speed: 24 });
  if (sp.reveal) { o.x = sp.reveal[0]; o.y = sp.reveal[1]; }
  o.z = 5000; o.hidden = false;
  say(o.x, o.y - 44, 'Ho ho ho! You found me!', 'santa', 1.7);
  return true;
}
// hiding: follow the crowd when he moves with it. reveal -> puff -> gone; with rehide he then hides
// again on the same page (the tests use this), else the game turns the page. On the last page
// (Santa.stay) he does not puff away: he stays for the payoff. cues: 'puff', 'hide', 'stay'
function santaStep(t, cue, rehide = true) {
  const sp = Santa.spot, o = Santa.obj;
  if (Santa.state === 'hide' && sp && sp.move) { const [x, y, f] = sp.move(t); o.x = x; o.y = y; o.z = sp.z != null ? sp.z : y; Santa.flip = f; }
  if (Santa.state === 'reveal' && t - Santa.t0 > 1.8 && Santa.stay) { Santa.state = 'stay'; Santa.t0 = t; o.hidden = true; cue('stay'); }
  else if (Santa.state === 'reveal' && t - Santa.t0 > 1.8) {
    Santa.state = 'gone'; Santa.t0 = t; o.hidden = true;
    puff(o.x, o.y - 18, 34, { r: 5, spread: 9, speed: 46, vy: -18, g: 10, life: 1.4, grow: 1.6 });
    puff(o.x, o.y - 18, 10, { r: 1.4, spread: 6, speed: 70, vy: -30, g: 20, life: 1.1, c: P.ochre, grow: 0 });
    cue('puff');
  } else if (rehide && Santa.state === 'gone' && t - Santa.t0 > 1.6) { santaHide(null, t); cue('hide'); }
}
