// =====================================================================================
//  Santa: too tall (2.05 m), blocky, still, two dark hollows for eyes. The evening eases into
//  him, one stage per beat, never obvious, more a feeling of being watched: a figure by the
//  street lamp while the oven bakes; a figure at the forest edge while you bring the cookies;
//  the radio (switched on by itself when you read the note) gets more wrong with every task and
//  every sighting; when you go back into the hall for your stocking, no figure at all: the clock
//  stops and heavy footsteps cross the roof to the chimney, then something scrapes down it.
//  When you go for your present the hall is dim and a shadow of him stands at its far end for a
//  second, then the lights flicker and it is gone (sooner if you walk up to it). He is never seen moving: once seen,
//  he is gone when you look away, and if you look at him too long the lights flicker and in the
//  dip he is gone. Pure logic (no DOM, GL or sound): the look-away
//  test is the camera frustum plus a sight line through the walls' openings, and it runs in
//  node for the data tests. The game turns the returned events into sound and light.
// =====================================================================================
const SANTA_SPOTS = { tree: [3.95, .75], lamp: [21.2, 3.4], forest: [3.25, -12.5], fence: [1.85, -8.0], hallEnd: [9.45, 5.8] };
// RADIO_EERIE: how wrong the carol is after n tasks (plus a little for each sighting); it is already wrong when it first
// switches itself on, and creeps on from there slowly
// KNOCK: someone at the front door while the cookies bake, pounding as if to break in, and silence the moment they are
// done. Times are fractions of the bake (20 s: first blows at 2.5 s, volleys every 6 s down to every 2.2 s); over the
// bake the volume grows vol0 to vol1 and three blows become seven, at full force as the timer runs out
const KNOCK = { first: .125, gap0: .3, gap1: .11, vol0: 1.1, vol1: 2.4 };
// PHONE: the hall phone rings a while after you read the note, and stops as you reach it (or gives up, or the cookies go in)
const PHONE = { after: 7, near: 1.7, giveUp: 40, x: 7.15, z: 4.9 };
// DOOR: the stocking hung, the front door opens; it slams this long after. BEDROOM: on your way back with the present,
// west of this x in the hall, the handle of your locked door rattles from inside
const DOOR = { slam: 4.5 }, BEDROOM = { x: 2.6 };
const _win = [2.5, 1.45, 0];   // the middle of the living room window
const SEEN_SECS = .35, AWAY_SECS = .55, RADIO_EERIE = [.45, .52, .59, .66, .73, .8, .87, .94, 1], RADIO_SIGHT = .05, RADIO_CREEP = .05;
// looking too long: after STARE_SECS the nearby lights flicker (BLACK_FLICKER), then dip (BLACK_DARK); in the dip he is gone
const STARE_SECS = 1.5, BLACK_FLICKER = .4, BLACK_DARK = .14;
// the walk on the roof: heavy steps from above the far end of the hall to the chimney over the fireplace, then a scrape down it
const ROOF_WALK = { start: 1.2, x0: 9.2, z0: 5.6, x1: .75, z1: 2.3, speed: .9, stride: .75, chimney: 1.5, eat: 3.0 };
ROOF_WALK.dur = Math.hypot(ROOF_WALK.x1 - ROOF_WALK.x0, ROOF_WALK.z1 - ROOF_WALK.z0) / ROOF_WALK.speed;
// start(E, inHall): the roof walk begins when you step back into the hall for your stocking
// shadow: drawn as a dark silhouette, no jingle, it stays while you look and is gone if you come within near metres
const SANTA_STAGES = [
  { id: 'lamp', spots: ['lamp'], start: E => E.oven !== 0 || E.baked, stop: E => E.out },
  { id: 'forest', spots: ['forest'], start: E => E.out, stop: E => E.carry === 'stocking' || E.stocking },
  { id: 'roof', spots: [], start: (E, h) => (E.placed && h) || E.carry === 'stocking' || E.stocking, stop: E => E.stocking },
  { id: 'hall', spots: ['hallEnd'], shadow: true, near: 3.2, show: 1.0, start: E => E.stocking, stop: E => E.carry === 'present' || E.present },
];
const FEET = {};   // where his feet are at each spot (cached: shared, never changed by callers)
function santaFeet(id) { if (!FEET[id]) { const p = SANTA_SPOTS[id], r = roomAt(p[0], p[1]); FEET[id] = [p[0], r === 3 ? groundH(p[0], p[1]) : 0, p[1]]; } return FEET[id]; }

// a sight line from e to p: walls block it except through windows and open doorways
// (closed doors, the floor and the ceiling block it too)
function sightClear(e, p) {
  for (const [axis, at, from, to, holes] of WALLS) {
    const k = axis === 'z' ? 2 : 0, ea = e[k], pa = p[k];
    if ((ea - at) * (pa - at) > 0 || ea === pa) continue;
    const t = (at - ea) / (pa - ea), u = axis === 'z' ? e[0] + (p[0] - e[0]) * t : e[2] + (p[2] - e[2]) * t, y = e[1] + (p[1] - e[1]) * t;
    if (u < from || u > to) continue;
    if (y < 0 || y > CEIL) return false;
    let open = false;
    for (const [a, b, y0, y1, pass] of holes) if (u > a && u < b && y > y0 && y < y1 && (pass || y0 > 0)) { open = true; break; }
    if (!open) return false;
  }
  return true;
}
// is point p inside the camera's view (k shrinks the frustum so the edges do not count) and in sight
function inView(eye, yaw, pitch, view, p, k = .85) {
  const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2], cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const z = dx * sy * cp + dy * sp - dz * cy * cp; if (z < .1) return false;
  const x = dx * cy + dz * sy, y = -dx * sy * sp + dy * cp + dz * cy * sp;
  if (Math.abs(x) > z * view.tanV * view.aspect * k || Math.abs(y) > z * view.tanV * k) return false;
  return sightClear(eye, p);
}
// two tests with different frustums: "seen" counts only well inside the screen (a strict k, his middle);
// "near the screen" spans his whole width and height and a little past the edges. He is seen with the first
// and only ever moves when the second says no, so nobody sees him appear, step or vanish.
const SEEN_H = [1.8, 1.2, .5], WIDE_H = [2.15, 1.5, .8, .1];
const _sp = [0, 0, 0], NO_EVENTS = Object.freeze([]);
function seesSpot(id, eye, yaw, pitch, view, wide = false) { return seesFeet(santaFeet(id), eye, yaw, pitch, view, wide); }
// the same for a figure whose feet are at f = [x, y, z]
function seesFeet(f, eye, yaw, pitch, view, wide = false) {
  const k = wide ? 1.1 : .85; let sx = 0, sz = 0;
  if (wide) { const dx = f[0] - eye[0], dz = f[2] - eye[2], d = Math.hypot(dx, dz) + 1e-6; sx = -dz / d * .5; sz = dx / d * .5; }
  for (let c = wide ? -1 : 0; c <= (wide ? 1 : 0); c++) for (const h of wide ? WIDE_H : SEEN_H) {
    _sp[0] = f[0] + sx * c; _sp[1] = f[1] + h; _sp[2] = f[2] + sz * c; if (inView(eye, yaw, pitch, view, _sp, k)) return true;
  }
  return false;
}

function makeSanta() {
  return { stage: -1, spot: 0, at: null, want: null, visible: false, seenT: 0, awayT: 0, jingled: false, sightings: 0, warp: RADIO_EERIE[0],
    clockStopped: false, stutter: false, hallDim: false, shadowSeen: false, eatPending: false, eaten: false, stageDone: -1, stareT: 0, black: 0, blackouts: 0,
    roofT: -1, walkX: null, walkZ: null, steps: 0, chimney: false, walkDone: false, knockT: -1, knockNext: 0, knockLoud: 0, knockN: 0, knockG: 0, knocks: 0, knockDone: false,
    phoneT: 0, ringing: false, rang: false, doorT: -1, slammed: false, prints: false, hands: false, rattled: false };
}
// one frame: E is the evening, the camera is eye/yaw/pitch with view = { tanV, aspect }.
// Returns the events of this frame: appear, jingle, step, vanish, clockStops, eaten,
// stare (the lights start to flicker), dark (the dip), lightsBack, footstep (on the roof, at SA.walkX/walkZ),
// chimney, hallDim, shadowSeen.
// The story and the look-away test decide where he should be (want); he only gets there (at) while
// neither spot is anywhere near the screen.
function santaUpdate(SA, E, eye, yaw, pitch, view, dt) {
  let ev = NO_EVENTS; const push = e => { if (ev === NO_EVENTS) ev = []; ev.push(e); };
  // byStory: the next task has begun (not just: seen and gone)
  const endStage = byStory => {
    const st = SANTA_STAGES[SA.stage]; SA.stageDone = SA.stage; if (!st) return;
    SA.want = null;
  };
  const inHall = roomAt(eye[0], eye[2]) === 2;
  // the story moves him on: a later stage's start replaces the current one, a stage's stop ends it
  if (SA.stage >= 0 && SA.stageDone !== SA.stage && SANTA_STAGES[SA.stage].stop(E)) endStage(true);
  while (SANTA_STAGES[SA.stage + 1] && SANTA_STAGES[SA.stage + 1].start(E, inHall)) {
    if (SA.stageDone !== SA.stage) endStage(true);
    const st = SANTA_STAGES[++SA.stage]; SA.spot = 0;
    if (st.id === 'roof' && !SA.clockStopped) { SA.clockStopped = SA.stutter = true; SA.roofT = 0; push('clockStops'); }
    if (st.id === 'hall' && !SA.hallDim) { SA.hallDim = true; push('hallDim'); }
    if (st.id === 'roof' && st.stop(E)) { SA.walkDone = true; SA.eatPending = true; }   // skipped past (dev links): no walk
    if (st.stop(E)) endStage(true); else SA.want = st.spots[0] || null;
  }
  // seen, then looked away from (or looked at too long): gone
  const moveOn = () => { const next = SANTA_STAGES[SA.stage].spots[SA.spot + 1]; if (next) { SA.spot++; SA.want = next; } else endStage(false); };
  SA.visible = !!SA.at && SA.black <= 0 && seesSpot(SA.at, eye, yaw, pitch, view);
  if (SA.at && SA.at === SA.want && SA.black <= 0) {
    const st = SANTA_STAGES[SA.stage];
    const fail = () => { SA.black = BLACK_FLICKER + BLACK_DARK; SA.blackouts++; SA.stareT = 0; moveOn(); push('stare'); };
    if (st.shadow) {   // the shadow at the end of the hall: silent; a second after you see it (or when you come close) the lights fail and it is gone
      if (SA.visible && !SA.shadowSeen) { SA.shadowSeen = true; push('shadowSeen'); }
      if (SA.visible) SA.seenT += dt;
      const f = santaFeet(SA.at); if (SA.seenT >= st.show || Math.hypot(eye[0] - f[0], eye[2] - f[2]) < st.near) fail();
    } else if (SA.visible) {
      if (!SA.jingled) { SA.jingled = true; SA.sightings++; push('jingle'); }
      SA.seenT += dt; SA.awayT = 0;
      if ((SA.stareT += dt) >= STARE_SECS) fail();
    } else {
      SA.stareT = 0;
      if (SA.seenT >= SEEN_SECS && (SA.awayT += dt) >= AWAY_SECS) moveOn();
    }
  }
  // the lights fail: a flicker, then dark; in the dark he moves on, then the lights come back
  let dark = false;
  if (SA.black > 0) {
    const was = SA.black; SA.black = Math.max(0, SA.black - dt); dark = SA.black > 0 && SA.black <= BLACK_DARK;
    if (was > BLACK_DARK && SA.black <= BLACK_DARK) push('dark');
    if (SA.black === 0) push('lightsBack');
  }
  // he changes place only in the dark, or while neither where he is nor where he goes is near the screen
  if (SA.want !== SA.at && (SA.black <= 0 || dark) && (dark || (!(SA.at && seesSpot(SA.at, eye, yaw, pitch, view, true)) && !(SA.want && seesSpot(SA.want, eye, yaw, pitch, view, true))))) {
    const from = SA.at; SA.at = SA.want; SA.seenT = SA.awayT = 0; SA.jingled = false; SA.visible = false;
    push(from && SA.at ? 'step' : SA.at ? 'appear' : 'vanish');
  }
  // the carol gets more wrong as the evening goes on: with every task done and every time you saw him, creeping there slowly
  const want = Math.min(1, RADIO_EERIE[Math.min(E.n, RADIO_EERIE.length - 1)] + SA.sightings * RADIO_SIGHT);
  if (SA.warp < want) SA.warp = Math.min(want, SA.warp + RADIO_CREEP * dt);
  // someone at the front door: from the cookies going in until you take your stocking, louder, heavier and more often
  if (!SA.knockDone) {
    const bake = E.ovenSecs;
    if (E.baked || E.stocking || E.present) { if (SA.knockT >= 0) push('knockStop'); SA.knockDone = true; SA.knockT = -1; }
    else if (E.oven > 0) {
      if (SA.knockT < 0) { SA.knockT = 0; SA.knockNext = KNOCK.first * bake; }
      SA.knockT += dt;
      if (SA.knockT >= SA.knockNext) {
        const g = Math.min(1, (SA.knockT - KNOCK.first * bake) / (bake * .75));   // from the first blows to full force near the end
        SA.knockLoud = KNOCK.vol0 + (KNOCK.vol1 - KNOCK.vol0) * g; SA.knockN = Math.round(3 + 4 * g); SA.knockG = g; SA.knocks++;
        SA.knockNext = SA.knockT + (KNOCK.gap0 + (KNOCK.gap1 - KNOCK.gap0) * g) * bake; push('knock');
      }
    }
  }
  // the phone in the hall rings a while after you read the note, and stops as you reach it
  if (!SA.rang && E.note) {
    SA.phoneT += dt;
    if (!SA.ringing && SA.phoneT >= PHONE.after) { SA.ringing = true; push('ring'); }
    if (SA.ringing && ((inHall && Math.hypot(eye[0] - PHONE.x, eye[2] - PHONE.z) < PHONE.near) || SA.phoneT >= PHONE.after + PHONE.giveUp || E.oven !== 0 || E.baked)) { SA.ringing = false; SA.rang = true; push('ringStop'); }
  }
  // the cookies by the fire: once you are out of the living room, handprints are on its window
  if (!SA.hands && E.placed && roomAt(eye[0], eye[2]) !== 0 && !inView(eye, yaw, pitch, view, _win, 1.1)) { SA.hands = true; push('hands'); }
  // the stocking hung: the front door opens (he is inside now), a gust, wet boot prints down the hall; then it slams
  if (E.stocking && SA.doorT < 0 && !SA.slammed) { SA.doorT = 0; SA.prints = true; push('doorOpen'); }
  else if (SA.doorT >= 0) { SA.doorT += dt; if (SA.doorT >= DOOR.slam) { SA.doorT = -1; SA.slammed = true; push('doorSlam'); } }
  // back down the hall with the present: the handle of your locked bedroom door rattles hard, from inside, once
  if (!SA.rattled && E.carry === 'present' && inHall && eye[0] < BEDROOM.x) { SA.rattled = true; push('bedroomRattle'); }
  // the walk on the roof: heavy steps toward the chimney, a scrape down it, then the cookies. Once begun it plays out,
  // unless you already carry the present (then it stops, and the cookies are eaten while you are away)
  if (SA.roofT >= 0 && !SA.walkDone) {
    if (E.carry === 'present' || E.present) { SA.walkDone = true; SA.walkX = SA.walkZ = null; SA.eatPending = true; }
    else {
      SA.roofT += dt; const W = ROOF_WALK, w = SA.roofT - W.start;
      if (w >= 0 && w <= W.dur) {
        const f = w / W.dur; SA.walkX = W.x0 + (W.x1 - W.x0) * f; SA.walkZ = W.z0 + (W.z1 - W.z0) * f;
        const n = Math.floor(w * W.speed / W.stride); if (n >= SA.steps) { SA.steps = n + 1; push('footstep'); }
      } else SA.walkX = SA.walkZ = null;
      if (!SA.chimney && w >= W.dur + W.chimney) { SA.chimney = true; push('chimney'); }
      if (w >= W.dur + W.chimney + W.eat) { SA.eatPending = true; SA.walkDone = true; }
    }
  }
  // while you are not looking, the cookies are eaten and the milk drunk
  if (SA.eatPending && !SA.eaten && E.placed) {
    const a = PROP_AT.plateFire; _sp[0] = a[0]; _sp[1] = a[1] + .05; _sp[2] = a[2];
    if (!inView(eye, yaw, pitch, view, _sp, 1.1)) { SA.eaten = true; push('eaten'); }
  }
  return ev;
}

// how dark the lights are while they fail: 0 normal, 1 out (a fast irregular flicker first)
function santaDark(SA, t) {
  if (SA.black <= 0) return 0;
  if (SA.black <= BLACK_DARK) return .85;
  return hash2(Math.floor(t * 20), 7, 3) > .5 ? .55 : .05;
}
// the shadow at the end of the hall: the same figure, every face near black
function buildSantaShadow(room) {
  const d = buildSanta(room);
  for (let i = 0; i < d.length; i += VSTRIDE) { d[i + 6] = .02; d[i + 7] = .018; d[i + 8] = .022; d[i + 13] = 0; }
  return d;
}
function buildSanta(room) {
  const b = new Builder(() => room, null), C = h => hex(h), trim = C('#d8d4cc'), blk = C('#141010');
  b.set({ room, tile: T.flat, uv: 1 });
  b.set({ col: blk }); b.box(-.24, 0, -.2, -.04, .16, .12); b.box(.04, 0, -.2, .24, .16, .12);           // boots
  b.set({ col: C('#7a1014') }); b.box(-.22, .16, -.1, -.05, .62, .1); b.box(.05, .16, -.1, .22, .62, .1);   // trousers
  b.set({ tile: T.fabric, col: [1.15, .14, .16] }); b.box(-.36, .55, -.24, .36, 1.42, .2);                 // the long coat
  b.box(-.3, 1.42, -.2, .3, 1.62, .17);
  b.set({ tile: T.knit, col: trim }); b.box(-.38, .5, -.26, .38, .62, .22); b.box(-.06, .62, -.26, .06, 1.6, -.24);   // hem and front trim
  b.set({ tile: T.flat, col: blk }); b.box(-.37, 1.0, -.25, .37, 1.1, .21); b.set({ col: C('#c8a040') }); b.box(-.08, .98, -.27, .08, 1.12, -.25);
  b.set({ tile: T.fabric, col: [1.15, .14, .16] }); b.box(-.52, .82, -.12, -.36, 1.58, .1); b.box(.36, .82, -.12, .52, 1.58, .1);   // arms, hanging
  b.set({ tile: T.knit, col: trim }); b.box(-.54, .8, -.14, -.34, .9, .12); b.box(.34, .8, -.14, .54, .9, .12);
  b.set({ tile: T.flat, col: blk }); b.box(-.52, .62, -.1, -.38, .8, .08); b.box(.38, .62, -.1, .52, .8, .08);   // mittens
  b.set({ col: C('#b4aca6') }); b.box(-.17, 1.62, -.17, .17, 1.95, .15);                                 // face, too pale
  b.set({ col: [0, 0, 0] }); b.box(-.145, 1.76, -.18, -.025, 1.9, -.17); b.box(.025, 1.76, -.18, .145, 1.9, -.17);   // the hollows, big and black
  b.set({ col: C('#a87060') }); b.box(-.03, 1.72, -.21, .03, 1.79, -.17);                                // nose
  b.set({ tile: T.knit, col: trim }); b.box(-.22, 1.2, -.24, .22, 1.74, -.08); b.box(-.18, 1.05, -.22, .18, 1.2, -.1); b.box(-.14, 1.71, -.2, .14, 1.75, -.17);   // beard, moustache
  b.set({ tile: T.flat, col: [0, 0, 0] }); b.box(-.08, 1.58, -.25, .08, 1.615, -.24);   // a black slit of a mouth in the beard
  b.box(-.2, 1.92, -.19, .2, 2.0, .17);                                                                   // brim
  b.set({ tile: T.fabric, col: [1.15, .14, .16] }); b.cyl(0, 2.0, 0, .2, 0, .32, 6, 'b');
  b.set({ tile: T.knit, col: trim }); b.cbox(0, 2.32, 0, .1, .1, .1);
  return b.out();
}
