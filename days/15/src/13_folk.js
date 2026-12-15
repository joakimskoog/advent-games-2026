// =====================================================================================
//  The folk: everyone else on and round the pond, and the birds.
//  On the ice: a couple skating slow laps round the island (she tries a jump now and then), a
//  dad with a little one wobbling after him, two kids playing tag, and four teenagers playing
//  pond hockey (two blues, a skater and a goalie, against one red, who's a player short) who chase their puck wherever it goes, even if you've
//  kicked it across the pond. They skate with the same blades as you (and leave marks).
//  On the banks: families eating at the picnic tables by the fire, a kid patting a snowman,
//  two old men ice fishing (who catch a perch now and then, and don't like being sprayed).
//  Birds feed round the picnic, under the Christmas tree, by the fishermen and the woodpile;
//  come close and they scatter, the faster you come the further off they go; creep up slowly
//  and you can get quite near. Little speech bubbles for what people say.
//  For the evening: the little one starts out lost and crying far from her papa (who searches up by
//  the village); three bullfinches are lost out on the ice (not a favour, just for fun: shoo them
//  home to the tree; they hop away from you, and fly off if you rush them); the red team passes to you once you've joined;
//  the kids try a jump after you've shown them; and for the lighting everyone gathers at the tree.
//  Everyone is drawn in one batch: each part's vertices are moved on the CPU into one buffer.
// =====================================================================================
const Crowd = {
  tpls: [], data: null, n: 0, mesh: null, mir: null,
  tpl(fn) { const b = new Builder(); fn(b); this.tpls.push(b.out()); return this.tpls.length - 1; },
  init() { this.data = new Float32Array(VSTRIDE * 30000); this.mesh = G.mesh(this.data, true); this.mesh.count = 0; this.mir = Object.assign({}, this.mesh, { model: MIR, tint: MIR_TINT, moonK: .8 }); },
  begin() { this.n = 0; },
  // add a part: its template's vertices moved by m (positions, face normals and outline normals)
  put(id, m) {
    const s = this.tpls[id]; let d = this.data, o = this.n;
    if (o + s.length > d.length) { const nd = new Float32Array(Math.max(d.length * 2, o + s.length)); nd.set(d.subarray(0, o)); d = this.data = nd; }
    const a = m[0], b = m[1], c = m[2], e = m[4], f = m[5], g = m[6], h = m[8], i = m[9], j = m[10], tx = m[12], ty = m[13], tz = m[14];
    for (let k = 0; k < s.length; k += VSTRIDE, o += VSTRIDE) {
      const x = s[k], y = s[k + 1], z = s[k + 2], nx = s[k + 3], ny = s[k + 4], nz = s[k + 5], sx = s[k + 10], sy = s[k + 11], sz = s[k + 12];
      d[o] = a * x + e * y + h * z + tx; d[o + 1] = b * x + f * y + i * z + ty; d[o + 2] = c * x + g * y + j * z + tz;
      d[o + 3] = a * nx + e * ny + h * nz; d[o + 4] = b * nx + f * ny + i * nz; d[o + 5] = c * nx + g * ny + j * nz;
      d[o + 6] = s[k + 6]; d[o + 7] = s[k + 7]; d[o + 8] = s[k + 8]; d[o + 9] = s[k + 9];
      d[o + 10] = a * sx + e * sy + h * sz; d[o + 11] = b * sx + f * sy + i * sz; d[o + 12] = c * sx + g * sy + j * sz;
    }
    this.n = o;
  },
  end() { G.update(this.mesh, this.data, this.n); this.mir.count = this.mesh.count; },
};
const TMPM = new Float32Array(16);
function rel(o, root, x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) { M4.trs(TMPM, x, y, z, yaw, pitch, roll, s); return M4.mul(o, root, TMPM); }
const RIG_PARTS = ['root', 'body', 'head', 'pom', 'mitL', 'mitR', 'skL', 'skR', 'scarf', 'legs', 'stick', 'rod', 'line', 'fish', 'wingL', 'wingR', 'mug'];
const makeRig = () => { const R = {}; for (const k of RIG_PARTS) R[k] = new Float32Array(16); return R; };

// ---- a skater's parts, posed from its state (the hero uses this too). p.k scales the whole skater (kids are small);
// p.tall stretches the coat; p.fall sits them down on the ice; p.cheer throws the arms up; p.hold: a hockey stick
function poseSkater(p, R, t) {
  const k = p.k || 1, T = p.tall || 1, h = p.heading, rx = Math.cos(h), rz = Math.sin(h), bx = -Math.sin(h), bz = Math.cos(h), base = p.y + p.h;
  const speedK = sat(p.speed / SK.max), lean = p.lean, cr = p.crouch, land = p.land, fall = p.fall || 0, cheer = sat((p.cheer || 0) * 3);
  p.legs.forEach((g, i) => {
    let lx = g.x, lz = g.z, ly = g.y, pt = 0;
    if (fall > 0) { lx = lerp(lx, i ? .14 : -.14, fall); lz = lerp(lz, -.42, fall); ly = lerp(ly, .02, fall); pt = 1.1 * fall; }
    M4.trs(i ? R.skR : R.skL, p.x + (rx * lx + bx * lz) * k, base + ly * k, p.z + (rz * lx + bz * lz) * k, h + g.yaw, pt, lean * .5 * (1 - fall), k);
  });
  const sway = Math.sin(p.stroke * PI) * .05 * p.pushing;   // the hips shift over the gliding blade
  const off = (-Math.sin(lean) * .32 + sway) * k, drop = (cr * .13 + land * .08 + fall * .13) * k;
  const pitch = -(.14 * p.pushing + .08 * speedK) - cr * .3 - land * .2 + (p.stop ? .12 : 0) + fall * .4 - (p.hold ? .14 : 0);
  const roll = lean + Math.sin(t * 7) * .03 * p.carve + (p.wobble || 0);
  M4.trs(R.root, p.x + rx * off, base + .11 * k - drop, p.z + rz * off, h, pitch, roll, k);
  rel(R.body, R.root, 0, 0, 0);
  const look = p.lookYaw !== undefined ? p.lookYaw : p.stop ? -p.stopSide * .5 : clamp(p.vang * .15, -.4, .4);
  rel(R.head, R.root, 0, .64 * T, 0, look, pitch * -.6 + (p.air ? .15 : 0) + cheer * .25, 0, p.headK || 1);
  if (p.pomV) {   // the hero's pom bobs on a spring
    const sp = p.pomV; sp[0] = damp(sp[0], Math.min(.14, p.speed * .025) + (p.air ? -.05 : 0), 10, 1 / 60); sp[1] = damp(sp[1], p.air ? (p.vy > 0 ? -.06 : .06) : -land * .06, 14, 1 / 60);
    M4.trs(TMPM, 0, .44 + sp[1], .02 + sp[0], 0, 0, 0); M4.mul(R.pom, R.head, TMPM);
  }
  // arms: swing with the strokes, out for balance in a carve or a stop, tucked in for a spin
  const bal = sat(speedK * 1.2 * (1 - p.pushing * .7) + p.carve * 1.5);
  for (const [m, side] of [[R.mitL, -1], [R.mitR, 1]]) {
    const swing = Math.sin(p.stroke * PI) * side * p.pushing;
    let mx = side * (.3 + .16 * bal), my = .3 + .22 * bal, mz = swing * .2;
    if (p.stop) { mx = side * .46; my = .5; mz = 0; }
    if (p.air) { const q = sat(p.airT * 6); mx = lerp(mx, side * .13, q); my = lerp(my, .45, q); mz = lerp(mz, -.16, q); }
    else if (cr > .05) { mx = lerp(mx, side * .22, cr); my = lerp(my, .34, cr); mz = lerp(mz, -.22, cr); }
    if (p.wave) { const q = sat(p.wave * 3); if (side > 0) { mx = lerp(mx, .32, q); my = lerp(my, (.88 + Math.sin(t * 13) * .06) * T, q); mz = lerp(mz, -.08 + Math.sin(t * 13) * .08, q); } }
    if (cheer > 0) { mx = lerp(mx, side * .3, cheer); my = lerp(my, (.92 + Math.sin(t * 14 + side) * .07) * T, cheer); mz = lerp(mz, -.05, cheer); }
    if (fall > 0) { mx = lerp(mx, side * .36, fall); my = lerp(my, .06, fall); mz = lerp(mz, .22, fall); }
    rel(m, R.root, mx, my, mz);
  }
  if (p.scarfOn) rel(R.scarf, R.root, .11, .62, .17, 0, .25 + Math.min(.9, p.speed * .14) + Math.sin(t * 9) * .06 * speedK, Math.sin(t * 3) * .1 + lean * .5);
  if (p.hold) {
    // a hockey stick in both hands, blade on the ice ahead and to the right; a shot winds up and swings through
    const sh = p.shoot || 0; let yaw = .32, sp = -.36;
    if (sh > .55) { const u = sstep(0, 1, (1 - sh) / .45); yaw = lerp(.32, 1.15, u); sp = lerp(-.36, .3, u); }
    else if (sh > 0) { const u = sstep(0, .4, (.55 - sh) / .55); yaw = lerp(1.15, -.45, u); sp = lerp(.3, -.3, u); }
    if (cheer > 0) { sp = lerp(sp, 1.2, cheer); yaw = lerp(yaw, .1, cheer); }
    if (fall > 0) sp = lerp(sp, -.1, fall);
    const gx = .12, gy = .38 * T, gz = -.12;
    rel(R.stick, R.root, gx, gy, gz, yaw, sp, 0);
    const F = [Math.sin(yaw) * Math.cos(sp), Math.sin(sp), -Math.cos(yaw) * Math.cos(sp)];
    rel(R.mitR, R.root, gx, gy, gz); rel(R.mitL, R.root, gx + F[0] * .34, gy + F[1] * .34, gz + F[2] * .34);
    const m = R.stick, bl = [.1, 0, -.95]; p.blade = [m[0] * bl[0] + m[8] * bl[2] + m[12], m[2] * bl[0] + m[10] * bl[2] + m[14]];
  }
}
// someone sitting (on a bench, on a bucket): hips at the seat, legs to the ground, hands on the table or busy
function poseSitter(f, R, t) {
  const k = f.k, T = f.tall, cheer = sat(f.cheer * 3);
  M4.trs(R.root, f.x, f.y + f.seat - .1 * k + cheer * .04 * Math.abs(Math.sin(t * 9)) * k, f.z, f.h, -.06 + cheer * .1, 0, k);
  rel(R.body, R.root, 0, 0, 0); rel(R.legs, R.root, 0, .1, 0);
  rel(R.head, R.root, 0, .64 * T, 0, f.yaw, f.nod + cheer * .2, 0, f.headK);
  for (const [m, side] of [[R.mitL, -1], [R.mitR, 1]]) {
    let mx = side * .2, my = f.rest, mz = -.3;
    if (f.eat > 0 && side === f.hand) { const q = Math.sin(f.eat * PI); mx = lerp(mx, side * .06, q); my = lerp(my, .66 * T, q); mz = lerp(mz, -.22, q); }
    if (f.wave > 0 && side > 0) { const q = sat(f.wave * 3); mx = lerp(mx, .32, q); my = lerp(my, (.9 + Math.sin(t * 13) * .06) * T, q); mz = lerp(mz, -.06 + Math.sin(t * 13) * .08, q); }
    if (f.fist > 0 && side < 0) { const q = sat(f.fist * 3); mx = lerp(mx, -.28, q); my = lerp(my, (.86 + Math.sin(t * 22) * .05) * T, q); mz = lerp(mz, -.12, q); }
    if (cheer > 0) { mx = lerp(mx, side * .3, cheer); my = lerp(my, (.92 + Math.sin(t * 14 + side) * .07) * T, cheer); mz = lerp(mz, -.06, cheer); }
    rel(m, R.root, mx, my, mz);
  }
}
function poseStander(f, R, t) {
  const k = f.k, T = f.tall;
  M4.trs(R.root, f.x, f.y + .02 * k, f.z, f.h, -.08, 0, k);
  rel(R.body, R.root, 0, 0, 0); rel(R.legs, R.root, 0, 0, 0);
  rel(R.head, R.root, 0, .64 * T, 0, f.yaw, f.nod, 0, f.headK);
  const pat = Math.max(0, Math.sin(t * 5)) * f.busy;
  rel(R.mitL, R.root, -.22, .38 + pat * .1, -.3 - pat * .05);
  rel(R.mitR, R.root, f.wave > 0 ? .32 : .22, f.wave > 0 ? (.88 + Math.sin(t * 13) * .06) * T : .38 + pat * .12, f.wave > 0 ? -.08 : -.3);
}

// ---- who's here
const F = { skaters: [], sitters: [], birds: [], t: 0, sayT: 0, bubbles: [], puck: null, score: [0, 0], cool: {}, join: false, gather: false };
const PLS = { get p() { return pl; }, dir: 1, fallT: 0, role: 'you', cool: 0, team: 0 };   // you, as someone a skater can follow (hand in hand)
const TPL = new Map();
const tplOf = (key, fn) => { if (!TPL.has(key)) TPL.set(key, Crowd.tpl(fn)); return TPL.get(key); };
function makeLook(o) {
  const L = { k: o.k || 1, tall: o.tall || 1, headK: o.headK || 1 };
  L.body = tplOf('b' + [o.coat, o.trim, o.scarf, o.tall, o.wide, o.stripe], b => buildPersonBody(b, o));
  L.head = tplOf('h' + [o.skin, o.hair, o.hat, o.hatC, o.hatT, o.beard], b => buildPersonHead(b, o));
  L.mit = tplOf('m' + o.mit, b => buildMittenC(b, o.mit));
  if (o.skate) L.skate = tplOf('s' + o.skate, b => buildSkateC(b, o.skate, o.skate === PAL.skate ? PAL.lace : PAL.iron));
  if (o.seat) L.legs = tplOf('l' + [o.legs, o.boots, o.seat, L.k], b => buildSeatLegs(b, { legs: o.legs, boots: o.boots, seat: o.seat / L.k }));
  if (o.boots && !o.seat) L.legs = tplOf('o' + o.boots, b => buildBoots(b, o.boots));
  if (o.stick) L.stick = tplOf('k' + o.stick, b => buildStick(b, o.stick));
  return L;
}
const C = { blue: '#3f6fb0', teal: '#3f9c98', pink: '#e47fa2', plum: '#7a4f86', moss: '#5f7a3a', olive: '#6d6a52', brown: '#7a4a36', grey: '#6a6c7c', navy: '#2f3f6e', jerseyR: '#c8463a', jerseyB: '#3a64b0', white: '#f4ead2' };
const LOOK = {
  her:   { coat: C.blue, trim: PAL.cream, scarf: PAL.red, hat: 'beanie', hatC: PAL.cream, hatT: PAL.red, mit: PAL.red, skate: PAL.skate, tall: 1.14, k: 1.04 },
  him:   { coat: C.moss, trim: '#e9e2cf', scarf: PAL.mustard, hat: 'cap', hatC: C.grey, hair: '#5a3a2a', mit: C.grey, skate: '#3a3a46', tall: 1.18, k: 1.08 },
  dad:   { coat: PAL.mustard, trim: PAL.cream, scarf: C.navy, hat: 'tomte', hatC: PAL.red, hatT: PAL.cream, mit: C.navy, skate: '#3a3a46', tall: 1.16, k: 1.06 },
  tot:   { coat: C.pink, trim: PAL.cream, scarf: PAL.cream, hat: 'beanie', hatC: C.plum, hatT: PAL.cream, mit: C.plum, skate: PAL.skate, k: .66, headK: 1.18 },
  kidA:  { coat: C.teal, trim: PAL.cream, scarf: PAL.mustard, hat: 'beanie', hatC: '#ef7d2e', hatT: PAL.cream, mit: '#ef7d2e', skate: PAL.skate, k: .72, headK: 1.14 },
  kidB:  { coat: '#e3c33a', trim: PAL.cream, scarf: PAL.red, hat: 'muffs', hatC: PAL.red, hair: '#8a5a2a', mit: PAL.red, skate: PAL.skate, k: .7, headK: 1.15 },
  teen:  (red, i) => ({ coat: red ? C.jerseyR : C.jerseyB, trim: C.white, stripe: true, scarf: red ? C.white : C.navy, hat: i ? 'beanie' : 'helmet', hatC: i ? (red ? C.white : C.navy) : '#2a2a36', hatT: red ? C.jerseyR : C.white,
    hair: i ? null : null, mit: '#2a2a36', skate: '#2a2a36', stick: i ? PAL.woodL : '#d9d4c4', tall: 1.06, k: .92 }),
  oldA:  { coat: C.olive, trim: '#c9b98f', scarf: PAL.red, hat: 'ushanka', hatC: '#6b5040', hatT: '#4a3a30', beard: '#eef0f4', mit: '#4a3a30', legs: '#3a3a4a', boots: '#2a2a32', seat: .38, tall: 1.1, k: 1.06, wide: 1.08 },
  oldB:  { coat: C.brown, trim: '#d8c8a0', scarf: '#3a6a5a', hat: 'cap', hatC: '#4a4a56', hair: '#d8dbe2', beard: '#d8dbe2', mit: PAL.red, legs: '#4a4a5a', boots: '#2a2a32', seat: .38, tall: 1.08, k: 1.04, wide: 1.06 },
};
const SITLOOKS = [   // round the picnic tables: [table, side, slot, look]
  [0, 1, -1, { coat: C.navy, trim: PAL.cream, scarf: PAL.mustard, hat: 'beanie', hatC: PAL.mustard, hatT: C.navy, mit: PAL.mustard, legs: '#3a3a4a', boots: '#5a3a2a', seat: .45, tall: 1.15, k: 1.05 }],
  [0, 1, 1, { coat: '#b04a6a', trim: PAL.cream, scarf: PAL.cream, hat: 'muffs', hatC: PAL.cream, hair: '#3a2a22', mit: PAL.cream, legs: '#2f3f6e', boots: '#7a4a36', seat: .45, tall: 1.12, k: 1 }],
  [0, -1, -1, { coat: '#4aa36a', trim: PAL.cream, scarf: PAL.red, hat: 'tomte', hatC: PAL.red, hatT: PAL.cream, mit: PAL.red, legs: '#3a3a4a', boots: '#2a2a32', seat: .45, k: .72, headK: 1.15 }],
  [0, -1, 1, { coat: '#e3c33a', trim: PAL.cream, scarf: C.blue, hat: 'beanie', hatC: C.blue, hatT: PAL.cream, mit: C.blue, legs: '#3a3a4a', boots: '#b04a3a', seat: .45, k: .68, headK: 1.18 }],
  [1, 1, 0, { coat: C.plum, trim: '#e9e2cf', scarf: PAL.cream, hat: 'muffs', hatC: '#b8b0d0', hair: '#e8e8ee', mit: PAL.cream, legs: '#3a3a4a', boots: '#2a2a32', seat: .45, tall: 1.1, k: 1.02, wide: 1.05 }],
  [1, -1, -1, { coat: C.grey, trim: '#e9e2cf', scarf: PAL.red, hat: 'cap', hatC: '#7a4a36', hair: '#e8e8ee', mit: '#7a4a36', legs: '#2a2a3a', boots: '#2a2a32', seat: .45, tall: 1.12, k: 1.04 }],
  [1, -1, 1, { coat: C.pink, trim: PAL.cream, scarf: PAL.cream, hat: 'beanie', hatC: PAL.cream, hatT: C.pink, mit: C.pink, legs: '#3a3a4a', boots: '#5a3a2a', seat: .45, k: .7, headK: 1.16 }],
  [2, 1, -1, { coat: '#3f9c98', trim: PAL.cream, scarf: '#ef7d2e', hat: 'beanie', hatC: '#ef7d2e', hatT: PAL.cream, mit: '#ef7d2e', legs: '#3a3a4a', boots: '#2a2a32', seat: .45, tall: 1.14, k: 1.04 }],
  [2, 1, 1, { coat: PAL.red, trim: PAL.cream, scarf: PAL.cream, hat: 'tomte', hatC: PAL.cream, hatT: PAL.red, mit: PAL.cream, legs: '#2f3f6e', boots: '#5a3a2a', seat: .45, tall: 1.1, k: 1 }],
];

function folkInit(W) {
  Crowd.init();
  const rng = new RNG(1515);
  F.rng = rng;
  const addSkater = (look, x, z, h, role, extra) => {
    const L = makeLook(look), p = makeSkater(W, x, z, h);
    Object.assign(p, { k: L.k, tall: L.tall, headK: L.headK, hold: !!L.stick, fall: 0, cheer: 0, wobble: 0 });
    const s = Object.assign({ p, L, R: makeRig(), role, blades: [null, null], t: rng.next() * 10, fallT: 0, id: F.skaters.length }, extra);
    F.skaters.push(s); return s;
  };
  // the couple, round the island; the dad and the little one, further out the other way
  const lap = (R, a) => ({ x: Math.cos(a) * R, z: Math.sin(a) * R });
  { const q = lap(7, .5); const her = addSkater(LOOK.her, q.x, q.z, 0, 'lap', { rad: 7, dir: 1, want: 2.7, jumpT: 12 }); const r = lap(7, .2); addSkater(LOOK.him, r.x, r.z, 0, 'pair', { lead: her, want: 3.2 }); }
  { const q = toW(...SPOT.dad); const dad = addSkater(LOOK.dad, q.x, q.z, 0, 'search', { rad: 11.5, dir: -1, want: 1.9, home: q }); const r = toW(...SPOT.tot);
    const tot = addSkater(LOOK.tot, r.x, r.z, -PI / 4, 'lost', { lead: dad, want: 2.4, wob: 1, fallT: 99 }); tot.p.fall = 1; F.dad = dad; F.tot = tot; }
  // two kids playing tag near the picnic side
  { const c = toW(...SPOT.kids); const a = addSkater(LOOK.kidA, c.x + 1, c.z, 0, 'tag', { it: false, wob: .5 }), b = addSkater(LOOK.kidB, c.x - 1.5, c.z + 1, 0, 'tag', { it: true, wob: .5 }); a.other = b; b.other = a; F.tagC = c; }
  // pond hockey, two against one: team 0 (red, shooting at the goal on the right) is a player short, which is where you come in
  for (const [team, goalie] of [[0, false], [1, false], [1, true]]) {
    const R = RINK, side = team ? -1 : 1, x = R.x - R.u[0] * side * (goalie ? 3.6 : 1.2) + R.v[0] * (goalie ? 0 : .6), z = R.z - R.u[1] * side * (goalie ? 3.6 : 1.2) + R.v[1] * (goalie ? 0 : .6);
    addSkater(LOOK.teen(team === 0, goalie ? 1 : 0), x, z, faceTo(x, z, R.x, R.z), 'hockey', { team, cool: 0, want: 4.2, goalie });
  }
  F.kids = F.skaters.filter(s => s.role === 'tag'); F.her = F.skaters[0]; F.him = F.skaters[1];
  F.puck = { x: RINK.x, z: RINK.z, vx: 0, vz: 0, owner: null, cool: 0, goalT: 0, last: null, depth: [-1, -1], lat: [0, 0], inNet: [false, false], R: makeRig(), tpl: tplOf('puck', buildPuck) };
  // the picnic
  for (const [ti, side, slot, look] of SITLOOKS) {
    const t = W.tables[ti], L = makeLook(look), lx = slot * .45, lz = side * .66, c = Math.cos(t.h), s = Math.sin(t.h);
    const x = t.x + lx * c - lz * s, z = t.z + lx * s + lz * c, h = side > 0 ? t.h : t.h + PI;
    F.sitters.push({ kind: 'sit', x, z, y: groundAt(W, x, z), h, L, k: L.k, tall: L.tall, headK: L.headK, seat: look.seat, rest: (.72 - look.seat + .1 * L.k) / L.k + .02, table: ti, R: makeRig(),
      yaw: 0, nod: 0, eat: 0, wave: 0, fist: 0, cheer: 0, hand: rng.next() < .5 ? -1 : 1, t: rng.next() * 6, act: rng.next() * 4 });
  }
  // a kid patting the snowman
  { const s = W.snowmen[0], a = Math.atan2(s.z - W.fire.z, s.x - W.fire.x) + .9, x = s.x + Math.cos(a) * .72, z = s.z + Math.sin(a) * .72, L = makeLook({ coat: '#d04a8a', trim: PAL.cream, scarf: PAL.cream, hat: 'tomte', hatC: '#3f8f5e', hatT: PAL.cream, mit: '#3f8f5e', boots: '#b04a3a', k: .7, headK: 1.16 });
    F.sitters.push({ kind: 'stand', x, z, y: groundAt(W, x, z), h: faceTo(x, z, s.x, s.z), L, k: L.k, tall: L.tall, headK: L.headK, R: makeRig(), yaw: 0, nod: 0, wave: 0, cheer: 0, busy: 1, t: 0, act: 3 });
    W.circles.push({ x, z, r: .3, kind: 'kid' }); }
  // the two old men on their buckets
  W.fishers.forEach((w, i) => { const look = i ? LOOK.oldB : LOOK.oldA, L = makeLook(look);
    F.sitters.push({ kind: 'fish', x: w.x, z: w.z, y: ICE.y, h: w.h, hole: w.hole, L, k: L.k, tall: L.tall, headK: L.headK, seat: .38, rest: .3, R: makeRig(), yaw: 0, nod: .15, eat: 0, wave: 0, fist: 0, cheer: 0, hand: 1,
      t: rng.next() * 6, act: 0, jig: 0, catchT: 0, nextCatch: 25 + rng.next() * 30 + i * 20, rodTpl: tplOf('rod', buildRod), lineTpl: tplOf('line', buildLine), fishTpl: tplOf('fish', buildFish) }); });
  // birds: bullfinches under the tree, sparrows by the tables and the woodpile, crows by the fishermen
  const BIRD = {
    finch: { s: 1.15, back: '#6a6e82', belly: '#e0584a', head: '#e0584a', cap: '#24202c', beak: '#2a2630', tail: '#24202c', wing: '#3a3a4a', tip: '#f0f0f4' },
    sparrow: { s: 1, back: '#8a6a4a', belly: '#d8ccb4', head: '#9a7a58', cap: '#7a6a62', beak: '#3a3030', tail: '#6a5038', wing: '#7a5a3a', tip: '#3a2a22' },
    tit: { s: .95, back: '#7a9a5a', belly: '#f2d24a', head: '#f4f4f4', cap: '#26303a', beak: '#2a2630', tail: '#4a6a8a', wing: '#5a7a9a', tip: '#2a3a4a' },
    crow: { s: 2, back: '#2c2a36', belly: '#5a5866', head: '#3a3844', cap: null, beak: '#2a2630', tail: '#24222c', wing: '#2c2a36', tip: '#1c1a24' },
  };
  const kinds = { picnic: ['sparrow', 'tit', 'sparrow'], isle: ['finch'], fish: ['crow'], village: ['sparrow', 'tit'] };
  const groups = {}; for (const s of W.birdSpots) (groups[s.grp] = groups[s.grp] || []).push(s);
  F.spots = W.birdSpots; F.groups = groups;
  for (const [g, list] of Object.entries(groups)) {
    const n = g === 'fish' ? 3 : g === 'isle' ? 5 : g === 'picnic' ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const sp = list[i % list.length], kind = kinds[g][i % kinds[g].length], o = BIRD[kind];
      const tpl = { body: tplOf('bb' + kind, b => buildBirdBody(b, o)), wl: tplOf('bl' + kind, b => buildBirdWing(b, o, -1)), wr: tplOf('br' + kind, b => buildBirdWing(b, o, 1)), s: o.s };
      const x = sp.x + (rng.next() - .5) * .8, z = sp.z + (rng.next() - .5) * .8;
      F.birds.push({ kind, tpl, x, z, y: heightAt(W, x, z), h: rng.next() * TAU, vx: 0, vy: 0, vz: 0, st: 'feed', spot: sp, grp: g, hop: 0, hopT: rng.next() * 2, hx: x, hz: z, h0x: x, h0z: z,
        peck: 0, flap: rng.next() * 10, t: 0, delay: 0, R: makeRig(), from: null });
    }
  }
  // three bullfinches lost out on the ice
  { const c = toW(...SPOT.finch), o = BIRD.finch, tpl = { body: tplOf('bbfinch', b => buildBirdBody(b, o)), wl: tplOf('blfinch', b => buildBirdWing(b, o, -1)), wr: tplOf('brfinch', b => buildBirdWing(b, o, 1)), s: o.s };
    for (let i = 0; i < 3; i++) { const x = c.x + (i - 1) * .5, z = c.z + (i & 1) * .4;
      F.birds.push({ kind: 'finch', tpl, x, z, y: ICE.y, h: rng.next() * TAU, vx: 0, vy: 0, vz: 0, st: 'feed', spot: { x: c.x, z: c.z, grp: 'lost' }, grp: 'lost', lost: true, hop: 0, hopT: rng.next(), hx: x, hz: z, h0x: x, h0z: z,
        peck: 0, flap: 0, t: 0, delay: 0, R: makeRig(), from: null }); } }
  // speech bubbles
  const hud = document.getElementById('hud');
  for (let i = 0; i < 4; i++) { const e = document.createElement('div'); e.className = 'say'; hud.appendChild(e); F.bubbles.push({ e, t: 0, x: 0, y: 0, z: 0 }); }
}

// ---- speech: a bubble over someone's head (only near you, and not too many at once)
function say(x, y, z, text, dur = 2.4, force) {
  if (!force && (F.sayT > 0 || Math.hypot(x - pl.x, z - pl.z) > 13)) return false;
  let b = F.bubbles.find(b => b.t <= 0) || F.bubbles.reduce((a, b) => a.t < b.t ? a : b);
  b.t = dur; b.x = x; b.y = y; b.z = z; b.e.textContent = text; b.e.classList.add('on'); F.sayT = .7; return true;
}
const sayAbove = (o, text, dur, force) => say(o.x, o.y + (o.k || 1) * 1.55 * (o.tall || 1), o.z, text, dur, force);
function bubblesPlace(dt) {
  for (const b of F.bubbles) {
    if (b.t <= 0) continue;
    b.t -= dt; if (b.t <= 0) { b.e.classList.remove('on'); continue; }
    const p = G.project(b.x, b.y, b.z), w = G.cssW || innerWidth, h = G.cssH || innerHeight, off = Math.abs(p[0]) > 1.05 || p[1] > 1.15 || p[1] < -1;
    b.e.classList.toggle('on', !off); if (off) continue;
    const half = b.e.offsetWidth / 2 + 6;
    b.e.style.left = clamp((p[0] * .5 + .5) * w, half, w - half).toFixed(1) + 'px'; b.e.style.top = Math.max(b.e.offsetHeight + 16, (-p[1] * .5 + .5) * h).toFixed(1) + 'px';
  }
}
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---- the folk on skates: each wants to go somewhere at some speed; keep clear of each other, of you, of the shore
function steerTo(s, tx, tz, want, stopNear = 0) {
  const p = s.p; let dx = tx - p.x, dz = tz - p.z; const d = Math.hypot(dx, dz);
  if (d < stopNear) return { sx: 0, sy: 0 };
  dx /= d || 1; dz /= d || 1;
  let ax = 0, az = 0;
  // pushed off things (and round them: a sideways nudge the way we're going, so nothing in the way is a dead end)
  const away = (ox, oz, r, w, slide) => { const ex = p.x - ox, ez = p.z - oz, e = Math.hypot(ex, ez); if (e < r && e > 1e-3) { const q = (r - e) / r * w; ax += ex / e * q; az += ez / e * q;
    if (slide) { let tx = -ez / e, tz = ex / e; if (tx * dx + tz * dz < 0) { tx = -tx; tz = -tz; } ax += tx * q * 1.2; az += tz * q * 1.2; } } };
  for (const o of F.skaters) if (o !== s && o !== s.lead && o.lead !== s && o !== s.other && !(s.role === 'hockey' && o.role === 'hockey')) away(o.p.x, o.p.z, 1.5, 1.4);
  if (s.lead !== PLS && (s.role !== 'hockey' || Math.hypot(pl.x - p.x, pl.z - p.z) > 1)) away(pl.x, pl.z, F.gather ? 1.1 : 1.8, 1.8);
  for (const c of F.obst) away(c.x, c.z, c.r + (s.role === 'hockey' && c.kind === 'goal' ? .45 : c.kind === 'thin' || c.kind === 'isle' && F.gather ? .2 : 1.1), 2.2, true);
  const e = iceE(p.x, p.z); if (e > .84) { const l = Math.hypot(p.x, p.z) || 1; ax -= p.x / l * (e - .84) * 12; az -= p.z / l * (e - .84) * 12; }
  let vx = dx + ax, vz = dz + az; const l = Math.hypot(vx, vz) || 1; vx /= l; vz /= l;
  if (s.wob) { const a = Math.sin(F.t * 2.3 + s.id * 3) * .35 * s.wob, c = Math.cos(a), sn = Math.sin(a); [vx, vz] = [vx * c - vz * sn, vx * sn + vz * c]; }
  const [sx, sy] = worldToStick(vx, vz);
  return { sx, sy, coast: p.speed > want };
}
function lapInput(s) { const p = s.p, a = Math.atan2(p.z, p.x) + s.dir * .55, r = s.rad + Math.sin(F.t * .13 + s.id) * .8; return steerTo(s, Math.cos(a) * r, Math.sin(a) * r, s.want); }
function skaterAI(s, dt) {
  const p = s.p;
  if (s.fallT > 0) { s.fallT -= dt; return { sx: 0, sy: 0 }; }
  if (F.gather && s.slot) return gatherInput(s, dt);
  switch (s.role) {
    case 'lost': s.fallT = 99; return { sx: 0, sy: 0 };
    case 'search': {   // her papa, looking for her up by the village: slow loops, stopping to look round
      const a = F.t * .35 + s.id, h = s.home; return steerTo(s, h.x + Math.cos(a) * 2.2, h.z + Math.sin(a) * 2.2, 1.3);
    }
    case 'wait': { const h = s.home; return steerTo(s, h.x, h.z, 1, 1.2); }
    case 'lap': {
      const inp = lapInput(s);
      // now and then she tries a jump on a straight bit
      if (s.jumpT !== undefined) { s.jumpT -= dt; if (s.jumpT < 0 && p.speed > 2.2 && iceE(p.x, p.z) < .7) { s.hold = (s.hold || 0) + dt; inp.jump = s.hold < .38; if (!inp.jump) { s.jumpT = 14 + Math.random() * 12; s.hold = 0; } } }
      return inp;
    }
    case 'pair': case 'follow': {   // beside (or just behind) the one they skate with
      const q = s.lead.p, f = [Math.sin(q.heading), -Math.cos(q.heading)], r = [Math.cos(q.heading), Math.sin(q.heading)];
      if (s.lead === PLS) {   // hand in hand with you: just beside and a little behind, as fast as her little legs go
        const tx = q.x - f[0] * .45 + r[0] * .5, tz = q.z - f[1] * .45 + r[1] * .5, d = Math.hypot(tx - p.x, tz - p.z);
        return d < .2 ? { sx: 0, sy: 0 } : steerTo(s, tx + f[0] * .8, tz + f[1] * .8, clamp(d * 1.6 + q.speed * .8, 0, 2.6));
      }
      const side = s.role === 'pair' ? .75 : .4, back = s.role === 'pair' ? .15 : 1.3;
      const tx = q.x - f[0] * back + r[0] * side * (s.role === 'pair' ? -s.lead.dir : 1), tz = q.z - f[1] * back + r[1] * side * (s.role === 'pair' ? -s.lead.dir : 1);
      const d = Math.hypot(tx - p.x, tz - p.z), inp = steerTo(s, tx + f[0] * 1.5, tz + f[1] * 1.5, d > 1 ? s.want : q.speed);
      if (s.lead.fallT > 0) return { sx: 0, sy: 0 };
      return inp;
    }
    case 'tag': {
      const o = s.other.p, c = F.tagC;
      if (s.freeze > 0) { s.freeze -= dt; return { sx: 0, sy: 0 }; }
      if (s.tryJ > 0) {   // having a go at a spin, like you showed them: run up, crouch, jump
        s.tryJ -= dt; const f = [Math.sin(p.heading), -Math.cos(p.heading)], inp = steerTo(s, p.x + f[0] * 4, p.z + f[1] * 4, 3.4);
        if (s.tryJ < .75 && s.tryJ > .2) inp.jump = true;
        if (s.tryJ <= 0) s.tried = true;
        return inp;
      }
      if (s.it) {
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (d < .75 && s.other.fallT <= 0) { s.it = false; s.other.it = true; s.other.freeze = 1.4; sayAbove(p, pick(['Tag!', "You're it!", 'Got you!'])); Snd.tag(near(p.x, p.z)); }
        return steerTo(s, o.x + o.vx * .5, o.z + o.vz * .5, 3);
      }
      // run from it, but stay round the play area
      const ex = p.x - o.x, ez = p.z - o.z, e = Math.hypot(ex, ez) || 1, back = Math.hypot(p.x - c.x, p.z - c.z);
      let tx = p.x + ex / e * 3, tz = p.z + ez / e * 3; if (back > 4) { tx = lerp(tx, c.x, sat((back - 4) / 3)); tz = lerp(tz, c.z, sat((back - 4) / 3)); }
      if (e > 4) { s.wander = s.wander || 0; s.wander -= dt; if (s.wander < 0) { s.wander = 2; s.wx = c.x + (Math.random() - .5) * 6; s.wz = c.z + (Math.random() - .5) * 6; } tx = s.wx; tz = s.wz; }
      return steerTo(s, tx, tz, e < 2.5 ? 2.8 : 1.6);
    }
    case 'hockey': return hockeyAI(s, dt);
  }
  return { sx: 0, sy: 0 };
}

// ---- the tree lighting: everyone to a place round the island, stopped there, facing the tree
function folkGather() {
  F.gather = true; F.join = false; const P = F.puck; if (P.owner) P.owner = null;
  const list = F.skaters.slice().sort((a, b) => Math.atan2(a.p.z, a.p.x) - Math.atan2(b.p.z, b.p.x));
  list.forEach((s, i) => { const a = PI / 4 - 1.7 + (i + .5) / list.length * 3.4, r = ISLE.r + 1 + (i % 2) * .9; s.slot = { x: ISLE.x + Math.cos(a) * r, z: ISLE.z + Math.sin(a) * r };
    if (s.role === 'lost') { s.role = 'follow'; s.lead = F.dad; } s.fallT = Math.min(s.fallT, .5); s.tryJ = 0; s.shoot = 0; s.p.hold = s.p.hold; });
}
function gatherInput(s, dt) {
  const p = s.p, q = s.slot, d = Math.hypot(q.x - p.x, q.z - p.z);
  if (d < 1.3) { s.brake = 2.2; s.faceTo = faceTo(p.x, p.z, W.xmas.x, W.xmas.z); return { sx: 0, sy: 0 }; }
  s.faceTo = undefined; return steerTo(s, q.x, q.z, Math.min(3, d * .8 + .6));
}

// ---- pond hockey
const goalOf = sgn => W.goals.find(g => g.sgn === sgn);
function hockeyAI(s, dt) {
  const p = s.p, P = F.puck, R = RINK, atk = goalOf(s.team ? -1 : 1), own = goalOf(s.team ? 1 : -1);
  s.cool = Math.max(0, s.cool - dt);
  if (s.shoot > 0) { s.shoot -= dt; if (s.shoot <= .2 && !s.shot) shotGo(s); if (s.shoot <= 0) s.shoot = 0; }
  p.shoot = (s.shoot || 0) / .45;
  // a teammate: the reds have none of their own, so it's you once you've joined (and they hang back in goal while you go for it)
  const mate = F.skaters.find(o => o.role === 'hockey' && o.team === s.team && o !== s) || (s.team === 0 && F.join ? PLS : null);
  const dPuck = o => Math.hypot(P.x - o.p.x, P.z - o.p.z);
  if (P.goalT > 0) {   // a goal: the scorers celebrate, everyone drifts back
    if (P.scorer === s.team) { p.cheer = 1; const a = F.t * 1.3 + s.id; return steerTo(s, R.x + Math.cos(a) * 1.6, R.z + Math.sin(a) * 1.6, 2.4); }
    return steerTo(s, own.x + Math.sin(own.h) * 2.5, own.z - Math.cos(own.h) * 2.5, 2, .6);
  }
  const chaser = P.owner && P.owner.team === s.team ? P.owner : !mate || dPuck(s) <= dPuck(mate) ? s : mate;
  // one short: they say so when you come by
  if (s.team === 0 && !F.join && EV.phase === 'play' && Math.hypot(pl.x - p.x, pl.z - p.z) < 7 && !(F.cool.short > F.t)) { F.cool.short = F.t + 9; sayAbove(p, pick(["Two against one, it's not fair!", 'We need one more!', "We're a player short!"])); }
  const fx = Math.sin(atk.h), fz = -Math.cos(atk.h);   // out of the goal we attack, toward the rink
  if (chaser === s) {
    if (P.owner === s) {
      const gx = atk.x + fx * .2, gz = atk.z + fz * .2, d = Math.hypot(gx - p.x, gz - p.z), facing = Math.cos(angNorm(faceTo(p.x, p.z, gx, gz) - p.heading));
      if (!s.shoot && d < 4.4 && facing > .75) { s.shoot = .45; s.shot = false; }
      else if (!s.shoot && F.join && s.team === 0 && Math.random() < dt * 1.2 && Math.hypot(pl.x - p.x, pl.z - p.z) < 9 && Math.hypot(pl.x - p.x, pl.z - p.z) > 1.5 && !pl.air) { s.pass = PLS; s.shoot = .45; s.shot = false; F.passes = (F.passes || 0) + 1; if (Math.random() < .5) sayAbove(p, pick(['Yours!', 'Go go go!', 'Shoot!', 'Take it!'])); }
      else if (!s.shoot && mate && mate !== PLS && Math.random() < dt * .25 && Math.hypot(mate.p.x - atk.x, mate.p.z - atk.z) < d - 1) { s.pass = mate; s.shoot = .45; s.shot = false; }
      return steerTo(s, atk.x + fx * 1.4, atk.z + fz * 1.4, 3.6);
    }
    // go get it: to where it's going
    return steerTo(s, P.x + P.vx * .35, P.z + P.vz * .35, 4.6);
  }
  if (P.owner && P.owner.team === s.team) {   // our puck: get open ahead of it
    const off = (s.id & 1 ? 1 : -1) * 1.5; return steerTo(s, R.x + R.u[0] * (s.team ? -2 : 2) + R.v[0] * off, R.z + R.u[1] * (s.team ? -2 : 2) + R.v[1] * off, 3.2, .5);
  }
  // in goal: on the line between the puck and the middle of our goal
  const gx = Math.sin(own.h), gz = -Math.cos(own.h), lat = clamp((P.x - own.x) * Math.cos(own.h) + (P.z - own.z) * Math.sin(own.h), -.5, .5);
  const tx = own.x + gx * .8 + Math.cos(own.h) * lat, tz = own.z + gz * .8 + Math.sin(own.h) * lat;
  if (Math.hypot(tx - p.x, tz - p.z) < .35) { s.wait = 0; const [sx, sy] = worldToStick(P.x - p.x, P.z - p.z), l = Math.hypot(sx, sy) || 1; return { sx: sx / l * .3, sy: sy / l * .3, coast: true }; }
  return steerTo(s, tx, tz, 2.4);
}
function playerShoot() {
  const P = F.puck; if (P.owner !== PLS) return false;
  let fx = Math.sin(pl.heading), fz = -Math.cos(pl.heading); const v = 7 + pl.speed * .5;
  // roughly at a net? then it goes for the side the goalie isn't on
  for (const g of W.goals) {
    const d = Math.hypot(g.x - P.x, g.z - P.z); if (d > 9 || Math.abs(angNorm(faceTo(P.x, P.z, g.x, g.z) - pl.heading)) > .55) continue;
    const rx = Math.cos(g.h), rz = Math.sin(g.h), ox = Math.sin(g.h), oz = -Math.cos(g.h), gl = F.skaters.find(s => s.goalie && goalOf(s.team ? 1 : -1) === g);
    const glat = gl ? (gl.p.x - g.x) * rx + (gl.p.z - g.z) * rz : 0, lat = glat > 0 ? -.4 : .4, tx = g.x + rx * lat - ox * .25, tz = g.z + rz * lat - oz * .25, l = Math.hypot(tx - P.x, tz - P.z) || 1;
    fx = (tx - P.x) / l; fz = (tz - P.z) / l; break;
  }
  P.owner = null; P.vx = fx * v; P.vz = fz * v; P.cool = .3; PLS.cool = .6; P.last = 'you'; pl.shootT = .3;
  Snd.puck(.9, 0); spray(P.x, P.z, 4, .6, false); return true;
}
function shotGo(s) {
  const P = F.puck, atk = goalOf(s.team ? -1 : 1); s.shot = true; if (P.owner !== s) return;
  let tx, tz, v;
  if (s.pass) { tx = s.pass.p.x + s.pass.p.vx * .4; tz = s.pass.p.z + s.pass.p.vz * .4; v = 5.5; s.pass = null; }
  else { const lat = (Math.random() - .5) * 2.1; tx = atk.x + Math.cos(atk.h) * lat; tz = atk.z + Math.sin(atk.h) * lat; v = 6.5 + Math.random() * 2.5; }
  const dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz) || 1;
  P.vx = dx / d * v; P.vz = dz / d * v; P.owner = null; P.cool = .3; s.cool = .6; P.last = s;
  Snd.puck(.8 * near(P.x, P.z), panOf(P.x, P.z));
}
function puckStep(dt) {
  const P = F.puck;
  P.cool = Math.max(0, P.cool - dt); PLS.cool = Math.max(0, PLS.cool - dt);
  // on the team, you carry it on your skates, just ahead of you (and shoot with the jump button)
  pl.blade = F.join && !pl.air && PS.st !== 'ride' ? [pl.x + Math.sin(pl.heading) * .42, pl.z - Math.cos(pl.heading) * .42] : null;
  if (P.owner === PLS && !F.join) P.owner = null;
  if (P.goalT > 0) { P.goalT -= dt; if (P.goalT <= 0) { P.x = RINK.x; P.z = RINK.z; P.vx = P.vz = 0; P.owner = null; } }
  // carried on a stick
  if (P.owner) {
    const o = P.owner, b = o.p.blade; if (!b || o.fallT > 0) { P.owner = null; }
    else { P.vx = o.p.vx; P.vz = o.p.vz; P.x = damp(P.x, b[0], 18, dt); P.z = damp(P.z, b[1], 18, dt); }
  }
  if (!P.owner) {
    const s = Math.hypot(P.vx, P.vz);
    if (s > 0) { const ns = Math.max(0, s - (.35 + .015 * s * s) * dt); P.vx *= ns / s; P.vz *= ns / s; }
    P.x += P.vx * dt; P.z += P.vz * dt;
    const bounce = (nx, nz, e) => { const vn = P.vx * nx + P.vz * nz; if (vn < 0) { P.vx -= (1 + e) * vn * nx; P.vz -= (1 + e) * vn * nz; if (vn < -1) Snd.puck(sat(-vn / 6) * .6 * near(P.x, P.z), panOf(P.x, P.z)); } };
    for (const c of W.circles) { if (c.kind === 'goal' && c.r > .1) continue; const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz), m = c.r + .06; if (d < m && d > 1e-4) { P.x = c.x + dx / d * m; P.z = c.z + dz / d * m; bounce(dx / d, dz / d, .5); } }
    if (iceE(P.x, P.z) > .985) { const l = Math.hypot(P.x, P.z), a = Math.atan2(P.z, P.x), r = iceRad(a) * .985; P.x = Math.cos(a) * r; P.z = Math.sin(a) * r; bounce(-P.x / l, -P.z / l, .3); }
    // the teenagers pick it up with their sticks
    if (P.goalT <= 0 && pl.blade && PLS.cool <= 0 && P.cool <= 0 && Math.hypot(P.x - pl.blade[0], P.z - pl.blade[1]) < .5) { P.owner = PLS; P.last = 'you'; Snd.puck(.4, 0); }
    if (P.goalT <= 0 && !P.owner) for (const o of F.skaters) {
      if (o.role !== 'hockey' || !o.p.blade || o.cool > 0 || o.fallT > 0 || P.cool > 0) continue;
      const yours = P.last === 'you' && o.goalie && Math.hypot(P.vx, P.vz) > 2.5, kb = yours ? .22 : .38, kp = yours ? .36 : .62;   // a goalie's a beat slow on your shots
      if (Math.hypot(P.x - o.p.blade[0], P.z - o.p.blade[1]) < kb || Math.hypot(P.x - o.p.x, P.z - o.p.z) < kp) { P.owner = o; Snd.puck(.35 * near(P.x, P.z), panOf(P.x, P.z)); break; }
    }
  } else if (P.owner.cool <= 0) {   // a steal: an opponent's blade on it for long enough
    for (const o of F.skaters) if (o.role === 'hockey' && o.team !== P.owner.team && o.p.blade && Math.hypot(P.x - o.p.blade[0], P.z - o.p.blade[1]) < .4 && Math.random() < dt * 1.6) { P.owner.cool = .8; P.owner = o; o.cool = .3; Snd.puck(.4 * near(P.x, P.z), panOf(P.x, P.z)); break; }
  }
  // skates without sticks just knock it (that's you, mostly)
  for (const q of [pl, ...F.skaters.filter(o => o.role !== 'hockey').map(o => o.p)]) {
    if (q.air || q === pl && F.join) continue;
    const dx = P.x - q.x, dz = P.z - q.z, d = Math.hypot(dx, dz), m = .3 * (q.k || 1) + .07;
    if (d < m && d > 1e-4) {
      const nx = dx / d, nz = dz / d; P.x = q.x + nx * m; P.z = q.z + nz * m;
      const kick = 1 + .5 * q.speed; P.vx = q.vx * 1.15 + nx * kick; P.vz = q.vz * 1.15 + nz * kick;
      if (P.owner) { P.owner.cool = 1; P.owner = null; }
      P.cool = .25;
      if (q === pl) { P.last = 'you'; Snd.puck(.7, 0); if (!F.join && Math.hypot(P.x - RINK.x, P.z - RINK.z) < 9) { const t = F.skaters.find(o => o.role === 'hockey' && !o.shoot); if (t) sayAbove(t.p, pick(['Hey! Our puck!', 'Give it back!', 'Pass it!', 'Over here!'])); } }
    }
  }
  // the nets: over the line between the posts is a goal; inside, the net holds it; from behind or the side, it's solid
  W.goals.forEach((g, i) => {
    const fx = Math.sin(g.h), fz = -Math.cos(g.h), rx = Math.cos(g.h), rz = Math.sin(g.h), ox = P.x - g.x, oz = P.z - g.z;
    let depth = -(ox * fx + oz * fz), lat = ox * rx + oz * rz;
    const inBox = depth >= 0 && depth < .6 && Math.abs(lat) < .7;
    if (inBox) {
      if (!P.inNet[i] && P.depth[i] <= 0 && Math.abs(P.lat[i]) < .6 && P.goalT <= 0) {
        P.goalT = 2.6; P.scorer = g.sgn > 0 ? 0 : 1; if (P.owner) P.owner = null;
        F.score[P.scorer]++;
        if (P.last === 'you') { toast('Goal!', 'right past their goalie'); Snd.goal(1); const t = F.skaters.find(o => o.role === 'hockey' && o.team !== P.scorer); if (t) sayAbove(t.p, pick(['No fair!', 'Hey!', 'Nice shot...']), 2.4, true); game.goals = (game.goals || 0) + 1; }
        else { const t = P.last && P.last.p ? P.last.p : null; if (t) sayAbove(t, pick(['Goal!', 'Yesss!', 'Score!'])); Snd.goal(.5 * near(P.x, P.z)); }
      }
      let vd = -(P.vx * fx + P.vz * fz), vl = P.vx * rx + P.vz * rz;
      if (P.inNet[i] || P.depth[i] <= 0 && Math.abs(P.lat[i]) < .6) {   // in the net
        P.inNet[i] = true;
        if (depth > .45) { depth = .45; if (vd > 0) vd *= -.15; }
        if (Math.abs(lat) > .55) { lat = Math.sign(lat) * .55; vl *= -.2; }
        if (depth < 0) P.inNet[i] = false;
      } else {   // solid from outside: out the nearest way (not the front)
        const back = .6 - depth, side = .7 - Math.abs(lat);
        if (back < side) { depth = .6; if (vd < 0) vd *= -.4; } else { lat = Math.sign(lat) * .7; if (vl * lat < 0) vl *= -.4; }
      }
      P.x = g.x - fx * depth + rx * lat; P.z = g.z - fz * depth + rz * lat; P.vx = -fx * vd + rx * vl; P.vz = -fz * vd + rz * vl;
    } else P.inNet[i] = false;
    P.depth[i] = depth; P.lat[i] = lat;
  });
}

// ---- every frame
function folkUpdate(dt) {
  F.t += dt; F.sayT = Math.max(0, F.sayT - dt);
  if (!F.obst) F.obst = W.circles.filter(c => ['fisher', 'hole', 'sled', 'goal', 'xmas'].includes(c.kind) || (c.kind !== 'tree' && iceE(c.x, c.z) < 1.05)).concat([{ x: ISLE.x, z: ISLE.z, r: ISLE.r, kind: 'isle' }, { x: W.thin.x, z: W.thin.z, r: W.thin.r, kind: 'thin' }]);
  for (const s of F.skaters) {
    const p = s.p;
    // stuck against something (pushing, going nowhere)? take a little detour somewhere open
    let inp = s.detour > 0 ? steerTo(s, s.dtx, s.dtz, 2.6) : skaterAI(s, dt);
    if (s.detour > 0) s.detour -= dt;
    s.stuckT = Math.hypot(inp.sx, inp.sy) > .5 && !inp.coast && p.speed < .5 && s.fallT <= 0 ? (s.stuckT || 0) + dt : 0;
    if (s.stuckT > 1.3) { s.stuckT = 0; for (let k = 0; k < 12; k++) { const a = Math.random() * TAU, tx = p.x + Math.cos(a) * 3, tz = p.z + Math.sin(a) * 3; if (iceE(tx, tz) < .85 && onIce(tx, tz) && !blockedAt(W, tx, tz, .5)) { s.detour = 1.3; s.dtx = tx; s.dtz = tz; break; } } }
    skaterUpdate(p, W, inp, dt);
    if (s.fallT > 0) { const k = Math.exp(-3.5 * dt); p.vx *= k; p.vz *= k; p.speed *= k; }
    p.fall = damp(p.fall, s.fallT > .25 ? 1 : 0, s.fallT > .25 ? 14 : 6, dt);
    if (s.brake) { const k = Math.exp(-s.brake * dt); p.vx *= k; p.vz *= k; p.speed *= k; s.brake = 0; }
    if (s.faceTo !== undefined && p.speed < .4) p.heading += angNorm(s.faceTo - p.heading) * (1 - Math.exp(-3 * dt));
    p.cheer = Math.max(0, (p.cheer || 0) - dt);
    p.wobble = s.wob ? Math.sin(F.t * 4.1 + s.id) * .07 * s.wob * sat(p.speed / 2) : 0;
    p.lookYaw = undefined;
    // little ones fall over now and then (and get up again)
    if (s.wob && s.fallT <= 0 && s.lead !== PLS && !F.gather && p.speed > 1.4 && Math.random() < dt / 38) fallDown(s, pick(['Oops!', 'Whoa!', 'Ow...', 'Again!']));
    for (const e of p.events) if (e.type === 'land' && e.clean) { markDisc(e.x, e.z, .16, [.15, .45, 0]); spray(e.x, e.z, 10, 1.2, false, p); Snd.land(.4 * near(e.x, e.z), true);
        if (s.tried) { s.tried = false; if (Math.random() < .5 || e.spins < 1) fallDown(s, pick(['Oof! Almost!', 'Ow... again!'])); else { p.cheer = 1.5; sayAbove(p, pick(['I did it!!', 'Look! I did it!']), 2.4, true); Snd.clap(near(p.x, p.z) * .6); } } }
      else if (e.type === 'stroke' && near(p.x, p.z) > .4) Snd.stroke(.25 * near(p.x, p.z), panOf(p.x, p.z));
      else if (e.type === 'stopStart' && near(p.x, p.z) > .3) Snd.stopStart(.5 * near(p.x, p.z));
    bladeMarks(p, s.blades, s.role === 'hockey' ? .8 : .7);
  }
  puckStep(dt);
  bumps();
  for (const f of F.sitters) sitterStep(f, dt);
  birdsStep(dt);
}
function fallDown(s, line) { s.fallT = 2 + Math.random(); spray(s.p.x, s.p.z, 8, .8, false, s.p); markDisc(s.p.x, s.p.z, .16, [.2, .4, 0]); Snd.flop(near(s.p.x, s.p.z)); if (line) sayAbove(s.p, line); if (F.puck.owner === s) F.puck.owner = null; }
const near = (x, z) => sat(1 - Math.hypot(x - pl.x, z - pl.z) / 14);
const panOf = (x, z) => clamp(toM(x - pl.x, z - pl.z).mx / 8, -1, 1);
// you and the folk on skates push each other apart; hit one hard and they go down (or tell you off)
function bumps() {
  const all = [{ p: pl, me: true }, ...F.skaters];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i].p, b = all[j].p; if (a.air || b.air) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = .27 * (a.k || 1) + .27 * (b.k || 1);
    if (d >= m || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d, ma = a.k || 1, mb = b.k || 1, wa = mb / (ma + mb), wb = ma / (ma + mb);
    a.x -= nx * (m - d) * wa; a.z -= nz * (m - d) * wa; b.x += nx * (m - d) * wb; b.z += nz * (m - d) * wb;
    const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (vn >= 0) continue;
    const j2 = -1.3 * vn; a.vx -= nx * j2 * wa; a.vz -= nz * j2 * wa; b.vx += nx * j2 * wb; b.vz += nz * j2 * wb;
    a.speed = Math.hypot(a.vx, a.vz); b.speed = Math.hypot(b.vx, b.vz);
    if (all[i].me && -vn > 1.2) {
      const o = all[j]; Snd.bump(sat(-vn / 4));
      if (-vn > 2.4 && o.fallT <= 0 && (o.wob || o.p.k < .8 || -vn > 3.6)) fallDown(o, pick(['Hey!', 'Ow!', 'Oof!']));
      else sayAbove(o.p, pick(o.role === 'hockey' ? ['Watch it!', 'Hey!', 'Oi!'] : ['Whoa!', 'Careful!', 'Oops, sorry!', 'Hey!']));
    }
  }
}
// people on benches and buckets: eat, chat, look at you, wave, clap; the fishermen jig and now and then land one
function sitterStep(f, dt) {
  f.t += dt; f.cheer = Math.max(0, f.cheer - dt); f.wave = Math.max(0, f.wave - dt); f.fist = Math.max(0, (f.fist || 0) - dt);
  const dx = pl.x - f.x, dz = pl.z - f.z, d = Math.hypot(dx, dz);
  // look at you when you're near, otherwise at the table, the hole, a neighbour
  let want = 0; f.act -= dt;
  if (f.act < 0) { f.act = 2 + Math.random() * 4; f.lookAt = Math.random() < .5 ? (Math.random() - .5) * 1.6 : 0; if (f.kind === 'sit' && Math.random() < .45) f.eat = .001; }
  want = f.lookAt || 0;
  if (d < 7) want = clamp(angNorm(faceTo(f.x, f.z, pl.x, pl.z) - f.h), -1.3, 1.3);
  f.yaw = damp(f.yaw, want, 4, dt);
  if (f.eat > 0) { f.eat += dt / 1.3; if (f.eat >= 1) f.eat = 0; }
  if (f.kind === 'stand') { f.busy = d < 4 ? 0 : 1; f.nod = d < 4 ? 0 : .3; }
  // say hello when you come by slowly
  if (d < 3.6 && pl.speed < 2.2 && !(F.cool[f.table + f.kind] > F.t)) { F.cool[f.table + f.kind] = F.t + 14; f.wave = 1.6; sayAbove(f, f.kind === 'fish' ? pick(['Evening.', 'Biting slow tonight.', 'Mind the holes!']) : f.k < .8 ? pick(['Hi!', 'Can you do a spin?', 'Look, a skater!']) : pick(['Hello there!', 'Merry Christmas!', 'Cocoa?', 'Lovely ice tonight!'])); }
  if (f.kind !== 'fish') return;
  // the old men: a little jig of the rod, a bite, a perch
  f.jig += dt; f.nextCatch -= dt;
  if (f.catchT > 0) { f.catchT -= dt; if (f.catchT <= 0) Snd.plop(.5 * near(f.x, f.z)); }
  else if (f.nextCatch < 0) { f.catchT = 2.6; f.nextCatch = 30 + Math.random() * 40; Snd.splash(near(f.x, f.z), panOf(f.x, f.z)); const h = f.hole; spray(h.x, h.z, 6, .5, false, { vx: 0, vz: 0, speed: 0 }); sayAbove(f, pick(['A perch!', 'Got one!', 'Ha! Dinner.']), 2.4); }
  // and they don't like being sprayed, or skated at
  if (d < 2.8 && ((pl.stop && pl.speed > 2) || pl.speed > 4.5) && !(F.cool['grump' + f.h] > F.t)) { F.cool['grump' + f.h] = F.t + 10; f.fist = 1.8; sayAbove(f, pick(["You'll scare the fish!", 'Hey! Slow down!', 'Kids these days...', 'Watch the holes!']), 2.6, true); }
}
// when you land a jump, the folk round about clap and cheer
function folkCheer(x, z, spins) {
  let said = false;
  for (const f of F.sitters) if (Math.hypot(f.x - x, f.z - z) < 10) { f.cheer = 1.4 + Math.random() * .4; if (!said && Math.random() < .6) said = sayAbove(f, f.kind === 'fish' ? pick(['Not bad!', 'Show-off.', 'Hmph. Nice.']) : spins >= 2 ? pick(['A double!', 'Wow!!', 'Bravo!']) : pick(['Bravo!', 'Wow!', 'Again!', 'Yay!'])); }
  for (const s of F.skaters) if (Math.hypot(s.p.x - x, s.p.z - z) < 8 && s.fallT <= 0) { s.p.cheer = 1.2; if (!said && s.p.k < .8 && Math.random() < .7) said = sayAbove(s.p, pick(['Cool!', 'Teach me!', 'Again!'])); }
  if (said || F.sitters.some(f => f.cheer > 0)) Snd.clap(near(x, z));
}

// ---- birds: feed, hop, peck; scatter when something comes at them; fly off somewhere else and land
function birdsStep(dt) {
  let scared = [];
  for (const b of F.birds) {
    b.t += dt; b.flap += dt;
    if (b.st === 'feed' || b.st === 'alarm') {
      // hop about the spot, peck
      if (b.hop > 0) { b.hop += dt / .22; const u = Math.min(1, b.hop); b.x = lerp(b.h0x, b.hx, u); b.z = lerp(b.h0z, b.hz, u); if (b.hop >= 1) b.hop = 0; }
      else if ((b.hopT -= dt) < 0) {
        b.hopT = .4 + Math.random() * 1.8; b.h0x = b.x; b.h0z = b.z;
        let tx = b.x + (Math.random() - .5) * .9, tz = b.z + (Math.random() - .5) * .9; if (Math.hypot(tx - b.spot.x, tz - b.spot.z) > 1.1) { tx = lerp(tx, b.spot.x, .6); tz = lerp(tz, b.spot.z, .6); }
        if (!blockedAt(W, tx, tz, .1)) { b.hx = tx; b.hz = tz; b.hop = .001; b.h = faceTo(b.x, b.z, tx, tz); }
        if (Math.random() < .5) b.peck = .001;
      }
      if (b.peck > 0) { b.peck += dt / .35; if (b.peck >= 1) b.peck = 0; }
      b.y = heightAt(W, b.x, b.z) + (b.hop > 0 ? Math.sin(b.hop * PI) * .1 : 0);
      if (b.st === 'alarm') { b.delay -= dt; if (b.delay < 0) flee(b, b.from); continue; }
      if (b.lost) { herdStep(b, dt); continue; }
      { const d = V.dog; if (d && Math.hypot(d.vx, d.vz) > 1.5 && Math.hypot(d.x - b.x, d.z - b.z) < 1.2 + Math.hypot(d.vx, d.vz) * .4) { scared.push(b); flee(b, d); continue; } }
      // what scares them: you (the faster, the further off), and the folk skating fast
      const dp = Math.hypot(pl.x - b.x, pl.z - b.z), r = (b.kind === 'crow' ? 1.3 : .95) + pl.speed * .6;
      if (dp < r && !(pl.air && pl.h > 1.2)) { scared.push(b); flee(b, pl); continue; }
      for (const s of F.skaters) { const q = s.p; if (q.speed > 2.6 && Math.hypot(q.x - b.x, q.z - b.z) < .6 + q.speed * .22) { scared.push(b); flee(b, q); break; } }
      if (F.puck && Math.hypot(F.puck.x - b.x, F.puck.z - b.z) < 1 && Math.hypot(F.puck.vx, F.puck.vz) > 2) { scared.push(b); flee(b, F.puck); }
    } else if (b.st === 'flee') {
      b.vy = Math.max(b.vy - 2 * dt, 1); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vx *= Math.exp(-.6 * dt); b.vz *= Math.exp(-.6 * dt);
      if (b.t > .8) { b.st = 'fly'; b.t = 0; b.alt = 2.6 + Math.random() * 2; }
    } else if (b.st === 'fly' || b.st === 'land') {
      const T = b.to, dx = T.x - b.x, dz = T.z - b.z, d = Math.hypot(dx, dz), sp = b.kind === 'crow' ? 3.6 : 4.4;
      const gy = heightAt(W, T.x, T.z);
      if (b.st === 'fly') {
        const k = 1 - Math.exp(-2 * dt); b.vx += (dx / (d || 1) * sp - b.vx) * k; b.vz += (dz / (d || 1) * sp - b.vz) * k; b.vy += ((b.alt + gy - b.y) * 1.5 - b.vy) * k;
        if (d < 3) b.st = 'land';
        // if you're waiting where they meant to land, go somewhere else
        if (Math.hypot(pl.x - T.x, pl.z - T.z) < 2.5 + pl.speed * .5) b.to = b.lost ? lostSpot(b, Math.atan2(b.vz, b.vx)) : landSpot(b);
      } else {
        const k = 1 - Math.exp(-3 * dt), s = Math.min(sp, d * 1.6 + .3);
        b.vx += (dx / (d || 1) * s - b.vx) * k; b.vz += (dz / (d || 1) * s - b.vz) * k; b.vy += ((gy - b.y) * 1.8 - .2 - b.vy) * k;
        if (b.y <= gy + .02 && d < .4) { b.y = gy; b.st = 'feed'; b.spot = T.spot || T; b.grp = (T.spot || T).grp; b.vx = b.vy = b.vz = 0; b.hopT = .5; b.hop = 0; }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (Math.hypot(b.vx, b.vz) > .2) b.h = Math.atan2(b.vx, -b.vz);
    }
  }
  if (scared.length) {
    // the rest of the flock goes too, one after another
    for (const s of scared) for (const b of F.birds) if (b.st === 'feed' && !b.lost && b.grp === s.grp && Math.hypot(b.x - s.x, b.z - s.z) < 3.5) { b.st = 'alarm'; b.delay = .05 + Math.random() * .3; b.from = s.from; }
    const b = scared[0], n = F.birds.filter(o => o.st === 'alarm' || o.st === 'flee' && o.t < .1).length;
    if (!(F.cool.flutter > F.t)) { F.cool.flutter = F.t + .5; Snd.flutter(n, near(b.x, b.z), panOf(b.x, b.z), b.kind === 'crow'); game.scared = (game.scared || 0) + n; }
  }
}
// the lost bullfinches: they hop away from you if you come gently (so you can walk them along), fly off somewhere
// else on the ice if you rush them, and once they're by the tree they flutter up onto the island and stay
function herdStep(b, dt) {
  const dp = Math.hypot(pl.x - b.x, pl.z - b.z), scare = .5 + pl.speed * .75;
  if (Math.hypot(b.x - ISLE.x, b.z - ISLE.z) < ISLE.r + 1.3) { b.lost = false; b.homed = true; b.st = 'fly'; b.t = 0; b.alt = 1; b.vy = 1.5; const sp = pick(F.spots.filter(s => s.grp === 'isle')); b.to = { x: sp.x, z: sp.z, spot: sp, grp: 'isle' }; Snd.flutter(1, near(b.x, b.z) * .7, panOf(b.x, b.z)); return; }
  if (dp < scare && !(pl.air && pl.h > 1.2)) {   // too fast: off they go, somewhere else out on the ice
    b.st = 'flee'; b.t = 0; b.hop = 0; b.from = pl; const a = Math.atan2(b.z - pl.z, b.x - pl.x) + (Math.random() - .5) * 1.4, sp = 3;
    b.vx = Math.cos(a) * sp; b.vz = Math.sin(a) * sp; b.vy = 2.8;
    b.to = lostSpot(b, a);
    for (const o of F.birds) if (o.lost && o !== b && o.st === 'feed') { o.st = 'flee'; o.t = -Math.random() * .2; o.vx = b.vx + (Math.random() - .5); o.vz = b.vz + (Math.random() - .5); o.vy = 2.6; o.from = pl; o.to = { x: b.to.x + (Math.random() - .5), z: b.to.z + (Math.random() - .5), spot: b.to.spot, grp: 'lost' }; }
    Snd.flutter(3, near(b.x, b.z), panOf(b.x, b.z)); game.scared = (game.scared || 0) + 3; F.lostFled = (F.lostFled || 0) + 1; return;
  }
  if (b.hop > 0 || (b.hw = (b.hw || 0) - dt) > 0) return;
  // gently: hop away from you (and keep together)
  if (dp < 3.4) {
    let ax = (b.x - pl.x) / dp, az = (b.z - pl.z) / dp; const mates = F.birds.filter(o => o.lost && o !== b && o.st === 'feed');
    if (mates.length) { const cx = mates.reduce((a, o) => a + o.x, 0) / mates.length, cz = mates.reduce((a, o) => a + o.z, 0) / mates.length, dc = Math.hypot(cx - b.x, cz - b.z); if (dc > .9) { ax += (cx - b.x) / dc * .5; az += (cz - b.z) / dc * .5; } }
    const l = Math.hypot(ax, az) || 1; b.spot = { x: b.x, z: b.z, grp: 'lost' }; const step = .22 + Math.random() * .12; let tx = b.x + ax / l * step + (Math.random() - .5) * .12, tz = b.z + az / l * step + (Math.random() - .5) * .12;
    if (iceE(tx, tz) > .9) { const k = .9 / iceE(tx, tz); tx *= k; tz *= k; }
    if (!blockedAt(W, tx, tz, .1) || isleD(tx, tz) < 1.2) { b.h0x = b.x; b.h0z = b.z; b.hx = tx; b.hz = tz; b.hop = .001; b.h = faceTo(b.x, b.z, tx, tz); b.hopT = .5; b.hw = .08 + Math.random() * .22; }
  }
}
// somewhere else out on the open ice, 6-10 m on (roughly the way a is), not by the island
function lostSpot(b, a) {
  let tx = b.x, tz = b.z;
  for (let k = 0; k < 30; k++) { const r = 6 + Math.random() * 4, aa = a + (Math.random() - .5) * (1.6 + k * .2); tx = b.x + Math.cos(aa) * r; tz = b.z + Math.sin(aa) * r;
    if (iceE(tx, tz) < .85 && onIce(tx, tz) && isleD(tx, tz) > 1.8 && !blockedAt(W, tx, tz, .3) && Math.hypot(tx - pl.x, tz - pl.z) > 4) break; tx = b.x; tz = b.z; }
  return { x: tx, z: tz, spot: { x: tx, z: tz, grp: 'lost' }, grp: 'lost' };
}
function flee(b, from) {
  const fx = from.x, fz = from.z; let ex = b.x - fx, ez = b.z - fz; const e = Math.hypot(ex, ez) || 1; ex /= e; ez /= e;
  const fvx = from.vx || 0, fvz = from.vz || 0, a = (Math.random() - .5) * 1.2, c = Math.cos(a), s = Math.sin(a), sp = 2.6 + Math.random() * 1.4;
  b.vx = (ex * c - ez * s) * sp + fvx * .3; b.vz = (ex * s + ez * c) * sp + fvz * .3; b.vy = 2.6 + Math.random() * 1.2;
  b.st = 'flee'; b.t = 0; b.hop = 0; b.peck = 0; b.to = landSpot(b); b.from = from;
}
// somewhere to land: another feeding spot, well away from you
function landSpot(b) {
  const ok = F.spots.filter(s => Math.hypot(s.x - pl.x, s.z - pl.z) > 7 && Math.hypot(s.x - b.x, s.z - b.z) > 3 && (b.kind === 'crow') === (s.grp === 'fish'));
  const s = ok.length ? pick(ok) : pick(F.spots);
  return { x: s.x + (Math.random() - .5) * .8, z: s.z + (Math.random() - .5) * .8, spot: s, grp: s.grp };
}

// ---- drawing: everyone's parts into the batch (skipping what's well off screen), blob shadows
function folkVisible(x, z, pad = 3) {
  const m = toM(x - cam.tx, z - cam.tz), hw = cam.halfH * G.aspect + pad, hh = cam.halfH / Math.sin(cam.pitch) + pad + 2;
  return Math.abs(m.mx) < hw && m.my > -hh - 3 && m.my < hh;
}
function folkRender(t) {
  Crowd.begin();
  for (const s of F.skaters) {
    const p = s.p, R = s.R, L = s.L;
    if (!folkVisible(p.x, p.z)) { if (p.hold) { p.blade = [p.x + Math.sin(p.heading) * .85 * p.k + Math.cos(p.heading) * .3, p.z - Math.cos(p.heading) * .85 * p.k + Math.sin(p.heading) * .3]; } continue; }
    poseSkater(p, R, t);
    Crowd.put(L.body, R.body); Crowd.put(L.head, R.head); Crowd.put(L.mit, R.mitL); Crowd.put(L.mit, R.mitR); Crowd.put(L.skate, R.skL); Crowd.put(L.skate, R.skR);
    if (L.stick) Crowd.put(L.stick, R.stick);
  }
  { const P = F.puck; if (folkVisible(P.x, P.z)) { M4.trs(P.R.root, P.x, ICE.y, P.z, 0, 0, 0); Crowd.put(P.tpl, P.R.root); } }
  for (const f of F.sitters) {
    if (!folkVisible(f.x, f.z)) continue;
    const R = f.R, L = f.L;
    if (f.kind === 'stand') poseStander(f, R, t); else poseSitter(f, R, t);
    Crowd.put(L.body, R.body); Crowd.put(L.head, R.head); Crowd.put(L.mit, R.mitL); Crowd.put(L.mit, R.mitR); Crowd.put(L.legs, R.legs);
    if (f.kind === 'fish') {
      // the rod in the right hand, jigging; the line hangs from its tip into the hole; a perch on the end when one bites
      const c = f.catchT > 0, lift = c ? sstep(2.6, 2.2, f.catchT) * (1 - sstep(.5, 0, f.catchT)) : 0, jig = Math.max(0, Math.sin(f.jig * 2.2)) * .12 * (Math.sin(f.jig * .37) > 0 ? 1 : 0);
      rel(R.rod, R.root, .16, f.rest + .1, -.3, -.15, -.35 + jig + lift * .9, 0);
      rel(R.mitR, R.root, .16, f.rest + .1, -.3);
      Crowd.put(f.rodTpl, R.rod);
      const m = R.rod, tip = [m[8] * -.53 + m[12], m[9] * -.53 + m[13], m[10] * -.53 + m[14]];
      const len = c ? .3 + (1 - lift) * Math.max(0, tip[1] - ICE.y - .3) : Math.max(.05, tip[1] - ICE.y + .1);
      M4.trs(R.line, tip[0], tip[1], tip[2], 0, 0, 0); for (let i = 0; i < 3; i++) R.line[4 + i] *= len; Crowd.put(f.lineTpl, R.line);
      if (c && f.catchT > .45) { M4.trs(R.fish, tip[0], tip[1] - len - .02, tip[2], f.jig * 9, PI / 2 - .2, Math.sin(f.jig * 30) * .6); Crowd.put(f.fishTpl, R.fish); }
      if (f.mug) { const sip = Math.max(0, Math.sin(f.t * .7 + f.h)) > .97 ? 1 : 0; rel(R.mitL, R.root, -.14, f.rest + .12 + sip * .45, -.28 + sip * .1); rel(R.mug, R.mitL, 0, -.03, 0); Crowd.put(L.mit, R.mitL); Crowd.put(tplOf('mug', buildMug), R.mug); }
    }
  }
  for (const b of F.birds) {
    if (!folkVisible(b.x, b.z, 2)) continue;
    const R = b.R, s = b.tpl.s, air = b.st === 'flee' || b.st === 'fly' || b.st === 'land';
    const pitch = air ? .15 : b.peck > 0 ? -Math.sin(b.peck * PI) * .7 : 0;
    M4.trs(R.root, b.x, b.y, b.z, b.h, pitch, 0);
    Crowd.put(b.tpl.body, R.root);
    let yaw = PI / 2 - .2, roll = -.15;   // folded along the back
    if (air) { const rate = b.kind === 'crow' ? 11 : 24, gliding = b.st === 'fly' && Math.sin(b.flap * 1.3) > .6; yaw = 0; roll = gliding ? .1 : Math.sin(b.flap * rate) * 1.05; }
    rel(R.wingR, R.root, .06 * s, .15 * s, -.01 * s, yaw, 0, roll); rel(R.wingL, R.root, -.06 * s, .15 * s, -.01 * s, -yaw, 0, -roll);
    Crowd.put(b.tpl.wr, R.wingR); Crowd.put(b.tpl.wl, R.wingL);
  }
  villageRender(t);
  Crowd.end();
}
// blob shadows under the folk (and the birds when they're down)
function folkBlobs(add) {
  for (const s of F.skaters) { const p = s.p; if (folkVisible(p.x, p.z)) add(p.x, p.z, ICE.y, .4 * p.k * (1 - sat(p.h / 1.2) * .45), .36); }
  for (const f of F.sitters) if (f.kind !== 'sit' && folkVisible(f.x, f.z)) add(f.x, f.z, f.y, .38 * f.k, .34);
  for (const b of F.birds) if (b.st === 'feed' && folkVisible(b.x, b.z)) add(b.x, b.z, heightAt(W, b.x, b.z), .09 * b.tpl.s, .3);
  { const P = F.puck; if (folkVisible(P.x, P.z)) add(P.x, P.z, ICE.y, .08, .3); }
  villageBlobs(add);
}
