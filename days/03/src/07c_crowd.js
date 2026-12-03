// =====================================================================================
//  The crowd: fills a page's free ground with small groups each doing something (chatting,
//  carrying parcels, singing, queueing, snowball fights, skating pairs...), extra look-alikes
//  and tomtar, and little props. Groups keep clear of buildings, of the page's moving traffic
//  (reserved rects) and of Santa's hiding spots, so every spot stays findable.
// =====================================================================================
// red and white turn up all over the page (as in any good hunt-the-hero book), so his colours alone never give him away
const CROWD_COATS = [P.blue, P.green, P.mustard, P.plum, P.teal, P.brown, P.greyDk, P.moss, P.rose, P.ochre, P.blueDk, P.greyLt, P.woodLt, P.red, P.red, P.redDk, P.red];
const CROWD_HATC = [P.red, P.blue, P.green, P.mustard, P.cream, P.plum, P.greyDk, P.brown, P.teal, P.ochre, P.blueDk, P.red, P.red, P.redDk];
const CROWD_HATS = ['stocking', 'kerchief', 'bonnet', 'cap', 'fur', 'hair', 'stocking', 'kerchief', 'stocking'];
const CROWD_SPECS = [];   // every spec the crowd made, for the tests
// an ordinary passer-by: shares at most one of Santa's tells
function crowdSpec(rng, kid) {
  const long = rng.next() < .45, hat = rng.pick(CROWD_HATS), f = {
    coat: rng.pick(CROWD_COATS), long, hat, hatC: rng.pick(CROWD_HATC), hatTrim: rng.pick([P.white, P.white, P.cream, P.ochre]),
    hair: rng.pick([P.brown, P.ochre, P.woodDk, P.black, P.woodLt]), legs: rng.pick([P.greyDk, P.blueDk, P.brown, P.black, P.redDk]),
    boots: rng.pick([P.black, P.black, P.brown, P.woodDk]), mitt: rng.pick([P.red, P.ochre, P.cream, P.green, P.blue, P.mustard, P.white]),
  };
  if (f.coat === P.red && rng.next() < .5) f.trim = P.white;
  if (rng.next() < .35) f.scarf = rng.pick([P.red, P.mustard, P.green, P.blue, P.cream, P.white]);
  if (kid) { f.head = 1.2; if (hat === 'hair' && rng.next() < .5) f.braids = true; }
  else {
    // old folk with white beards, but never in a red coat as well
    if (!long && rng.next() < .4) f.beard = !f.trim && rng.next() < .45 ? P.white : rng.pick([P.wood, P.brown, P.greyLt, P.woodDk]);
    if (f.beard === P.white) f.hair = P.greyLt;
    if (rng.next() < .25) f.belly = rng.range(.2, .6);
    if (long && rng.next() < .3) f.apron = rng.pick([P.cream, P.white]);
  }
  CROWD_SPECS.push(f);
  return f;
}
// a look-alike from the crowd: usually two of Santa's four tells (beard, red coat, round belly, sack), sometimes one
const LOOK_TELLS = [
  [f => { f.beard = P.white; f.hair = P.greyLt; }, 'beard'],
  [f => { f.coat = P.red; f.trim = P.white; }, 'coat'],
  [(f, rng) => { f.belly = rng.range(.9, 1.2); }, 'belly'],
  [(f, rng) => { f.sack = true; f.sackC = rng.pick([P.woodLt, P.cream, P.wood]); }, 'sack'],
];
const LOOK_LINES = {
  beard: 'White beard, wrong coat!', coat: 'Red coat, but no beard!', belly: 'Just a big tummy, dear!', sack: 'Only firewood in this sack!',
  'beard coat': 'No sack, no tummy. Not him!', 'beard belly': 'Round and bearded, but not red!', 'beard sack': 'No red coat! Look again!',
  'coat belly': 'Ho ho? No, no beard!', 'coat sack': 'Not a whisker on my chin!', 'belly sack': 'Turnips, not presents!',
};
function crowdLook(rng) {
  const f = crowdSpec(rng, false), k = rng.next() < .7 ? 2 : 1, pick = LOOK_TELLS.slice();
  for (let i = pick.length - 1; i > 0; i--) { const j = rng.int(0, i); [pick[i], pick[j]] = [pick[j], pick[i]]; }
  delete f.beard; delete f.belly; delete f.sack; delete f.trim; delete f.apron;
  if (f.coat === P.red) f.coat = P.redDk;
  const use = pick.slice(0, k).sort((a, b) => LOOK_TELLS.indexOf(a) - LOOK_TELLS.indexOf(b));
  for (const [apply] of use) apply(f, rng);
  if (rng.next() < .5) { f.hat = 'stocking'; f.hatC = P.red; f.hatTrim = P.white; }
  return [f, LOOK_LINES[use.map(u => u[1]).join(' ')]];
}
// someone dressed up as Santa for the children tonight: hat, coat and all, but each costume misses two of his four tells
const COSTUMES = [
  [{ beard: P.white, hair: P.greyLt }, 'Ho ho... it\'s only me, Uncle Bengt!'],
  [{ sack: true, sackC: P.cream }, 'No beard yet, it\'s in my pocket!'],
  [{ belly: 1.05, beard: P.cream }, 'A costume! Wrong Santa, ha ha!'],
  [{ beard: P.white, hair: P.greyLt, belly: .4 }, 'Shh! I\'m the tomte for the children tonight!'],
];
function crowdCostume(rng) {
  const [add, line] = rng.pick(COSTUMES);
  const f = Object.assign({ coat: P.red, trim: P.white, hat: 'santa', hatC: P.red, belt: rng.next() < .6, boots: rng.pick([P.black, P.brown]), bootTrim: P.white,
    legs: rng.pick([P.redDk, P.redDk, P.blueDk, P.greyDk]), mitt: rng.pick([P.white, P.ochre, P.red]), hair: rng.pick([P.brown, P.ochre, P.woodDk]) }, add);
  CROWD_SPECS.push(f);
  return [f, line];
}
const CROWD_LINES = {
  chat: ['Did you hear the sleigh bells?', 'God jul to you too!', 'The ham is in the oven!', 'Such snow this year!', 'Have you seen Santa?', 'Glögg later?', 'My feet are frozen!', 'Lovely to see you!'],
  walk: ['Off to the market!', 'Last-minute presents!', 'Hurry, hurry!', 'Brr, keep moving!', 'Mind the ice!', 'Almost home!'],
  kid: ['Snow!', 'Wheee!', 'Catch me!', 'Is it Christmas yet?', 'Hihi!', 'One more time!', 'I want a pony!'],
  sing: ['Natten går tunga fjät...', 'Tip-tapp, tip-tapp!', 'Hosianna!', 'Joy to the world!', 'Fa la la la la!'],
  queue: ['Is this the queue?', 'Two cups, please!', 'Are we nearly there?', 'I was here first!'],
  skate: ['Wheee!', 'Look, backwards!', 'Hold my hand!', 'Whoops!', 'Faster!'],
  tomte: ['I\'m a tomte, not Santa!', 'Busy, busy!', 'Porridge first!', 'Shh, don\'t tell!'],
};
const TALK = [{ ra: 1.2, mouth: 1 }, { ra: .4 }, { ra: .8, mouth: 1, bob: .3 }, { ra: .3, blink: 1 }];
const LISTEN = [{ ra: .3 }, { ra: .3, look: 1 }, { ra: .4, blink: 1 }, { ra: .3, mouth: 1 }];
const WAVE = [{ ra: 2.8, mouth: 1 }, { ra: 2.3 }];
const HOP = [{ bob: 2.6, la: 2.2, ra: 2.2, mouth: 1 }, { bob: 0, la: .4, ra: .4 }, { bob: 0, blink: 1 }];
const CARRY = [{ lf: 2, rf: -2, ra: 1.3, la: -.3, bob: .4 }, { lf: -2, rf: 2, ra: 1.4, la: .3 }];
const THROW = [{ ra: 3, la: .5, lean: -.5 }, { ra: 1.3, la: -.3, lean: .7, mouth: 1 }, { ra: .4 }, { ra: .2, la: .2, blink: 1 }];
const IDLE = [{ ra: .3 }, { ra: .4, bob: .3 }, { ra: .3, blink: 1 }];
// things carried in the front hand
const CARRY_ITEM = [
  (b, x, y) => { b.box(x + 1, y - 1, 2.8, 2.4, .4, P.red, .5); b.box(x + 1, y - 1, .4, 2.4, 0, P.ochre, 0); b.box(x + 1, y - 1, 2.8, .4, 0, P.ochre, 0); },
  (b, x, y) => { b.box(x + 1, y - 1, 2.8, 2.4, .4, P.green, .5); b.box(x + 1, y - 4.2, 2, 1.6, .3, P.blue, .5); b.box(x + 1, y - 4.2, .3, 1.6, 0, P.white, 0); },
  (b, x, y) => { b.seg(x - 2, y + 1, x, y - 2, .25, .25, P.woodDk, 0); b.trap(x, y + 2.8, 3, 3.8, 2.2, P.woodLt, .6); b.dot(x - 1, y + .6, 1, P.red); },
  (b, x, y) => { b.seg(x, y, x + .5, y + 2, .15, .15, P.ink, 0); b.box(x + .5, y + 3.6, 1.2, 1.6, .4, P.ochre, .5); },
  (b, x, y) => { for (let i = 0; i < 3; i++) b.seg(x - 3, y - .5 - i * 1.4, x + 4, y - 1.5 - i * 1.4, .7, .7, i % 2 ? P.wood : P.bark, .4); },
  (b, x, y) => { b.ring(x + 1, y + 1, 3, 3, 1, P.spruce, .5); b.box(x + 1, y + 4, .9, .7, .2, P.red, .3); },
  (b, x, y) => { b.ell(x + 1.5, y - .5, 3.4, 1.4, P.ochre, .5); for (let i = 0; i < 3; i++) b.dot(x + i * 1.6, y - 1.4, .7, P.strawDk); },
  (b, x, y) => { b.seg(x, y, x + 1, y - 14, .3, .3, P.woodDk, 0); b.tri(x + 1, y - 15.4, 3, 3, .2, P.straw, .5); b.tri(x + 1, y - 13.4, 3, 3, .2, P.straw, .5, PI); },
];
// build the crowd for a page. o: { seed, zones:[[x0,y0,x1,y1]], ice?:[[..]], reserved:[[..]], spots, groups, iceGroups, props, propKinds, tomtar, looks }
function crowd(o) {
  const rng = new RNG(o.seed), taken = [];
  const foot = [];
  for (const q of Scene.objs) {
    if (q.hidden || q.update) continue;
    const bb = objBB(q), flat = q.z < q.y - 20;
    foot.push([bb[0] - 2, flat ? bb[1] : q.y - 8, bb[2] + 2, q.y + 4]);
  }
  // keep only a thin margin round each still hiding spot, so the part of him that shows is never
  // drawn over, but no empty ring gives the spot away. Standing in full, folk may crowd in front of
  // him up to his shoulders.
  const near = [];
  for (const sp of o.spots || []) {
    if (sp.move) continue;
    const [x, y, f] = santaAnchor(sp), r = SANTA_HIT[sp.mode], full = sp.mode === 'full', m = full ? 3 : 8;
    const [r0, r2] = f > 0 || sp.mode === 'door' ? [x + r[0], x + r[2]] : [x - r[2], x - r[0]];
    foot.push([r0 - m, y + r[1] - m, r2 + m, y + r[3] + m + (full ? 20 : 6)]);
    near.push([x, y, sp.id]);
  }
  const inR = (x, y, R, pad = 0) => R.some(r => x > r[0] - pad && x < r[2] + pad && y > r[1] - pad && y < r[3] + pad);
  // is a group footprint [x0, x1] at base y free?
  const free = (x0, x1, y, dy = 5) => {
    for (let x = x0; x <= x1 + .1; x += Math.max(4, (x1 - x0) / 6)) { if (inR(x, y, foot, 3) || inR(x, y, o.reserved || [], 2)) return false; }
    for (const t of taken) if (x1 > t[0] - 6 && x0 < t[2] + 6 && Math.abs(y - t[1]) < dy + t[3]) return false;
    return true;
  };
  const place = (zones, w, check, tries = 60) => {
    for (let i = 0; i < tries; i++) {
      const z = rng.pick(zones), x = rng.range(z[0], z[2] - w), y = rng.range(z[1], z[3]);
      if ((!check || check(x, y) && check(x + w, y)) && free(x, x + w, y)) { taken.push([x, y, x + w, 7]); return [x, y]; }
    }
    return null;
  };
  let n = 0; const id = () => `${o.seed}c${n++}`;
  const person = (x, y, poses, extra = {}) => {
    const kid = extra.kind === 'kid', spec = extra.spec || crowdSpec(rng, kid);
    return fig(Object.assign({ id: id(), x, y, spec, fps: rng.range(1.2, 2.2), phase: rng.range(0, 4), poses, lines: CROWD_LINES[kid ? 'kid' : 'chat'] }, extra));
  };
  const walkPath = (x, y, w) => pacer(x, x + w, y, rng.range(7, 13));
  const G = {
    chat: () => { const p = place(o.zones, 30); if (!p) return; const [x, y] = p, k = rng.int(2, 3);
      for (let i = 0; i < k; i++) { const kid = rng.next() < .25; person(x + (i === 2 ? 15 : i * 30), y + (i === 2 ? 7 : 0), i === 1 ? LISTEN : TALK, { flip: i === 1 ? -1 : 1, kind: kid ? 'kid' : 'person' }); } },
    walker: () => { const w = rng.range(50, 150), p = place(o.zones, w); if (!p) return; const [x, y] = p, item = rng.pick(CARRY_ITEM), kid = rng.next() < .2;
      person(x, y, CARRY, { update: walkPath(x, y, w), fps: 3, kind: kid ? 'kid' : 'person', lines: CROWD_LINES.walk, post: (b, t, f, q, r) => item(b, r.hf[0], r.hf[1]) }); },
    dogWalk: () => { const w = rng.range(60, 140), p = place(o.zones, w); if (!p) return; const [x, y] = p, sp = rng.range(7, 11);
      person(x, y, WALK, { update: pacer(x, x + w, y, sp), fps: 3, lines: CROWD_LINES.walk });
      fig({ id: id(), kind: 'dog', x: x + 14, y: y + 3, col: rng.pick([P.ochre, P.brown, P.greyLt, P.black]), s: rng.range(.7, .9), update: pacer(x + 14, x + w + 14, y + 3, sp), fps: 5, poses: [{ pose: 0, wag: 0 }, { pose: 1, wag: 2, mouth: 1 }], lines: ['Woof!', 'Woof woof!'], sound: 'bark' }); },
    kids: () => { const p = place(o.zones, 26); if (!p) return; const [x, y] = p;
      for (let i = 0; i < rng.int(2, 3); i++) person(x + i * 13, y + (i % 2) * 5, HOP, { kind: 'kid', fps: rng.range(1.6, 2.6), flip: rng.next() < .5 ? 1 : -1 }); },
    snowballs: () => { const p = place(o.zones, 70); if (!p) return; const [x, y] = p;
      addObj({ x: x + 14, y: y + 2, w: 10, draw: drawSnowWall, poke: (q) => { puff(q.x, q.y - 6, 8, { r: 2, speed: 14 }); return 'crunch'; }, dur: .5 });
      person(x + 8, y, THROW, { kind: 'kid', fps: 1.25 }); person(x + 66, y + 4, THROW, { kind: 'kid', fps: 1.25, phase: 2, flip: -1 }); },
    sing: () => { const k = rng.int(4, 6), p = place(o.zones, k * 11); if (!p) return; const [x, y] = p;
      for (let i = 0; i < k; i++) person(x + i * 11, y + (i % 2) * 3, SING, { kind: i % 3 === 2 ? 'kid' : 'person', fps: 2, phase: i % 2, lines: CROWD_LINES.sing, sound: 'hum',
        post: i === 0 ? (b, t, f, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 1, r.hf[1] - 16, .35, .35, P.woodDk, .4); const sx = r.hf[0] + 1, sy = r.hf[1] - 18; b.tri(sx, sy - 1.2, 3.6, 3.6, .2, P.straw, .5); b.tri(sx, sy + 1.2, 3.6, 3.6, .2, P.straw, .5, PI); } : null }); },
    queue: () => { const k = rng.int(3, 5), p = place(o.zones, k * 13); if (!p) return; const [x, y] = p;
      for (let i = 0; i < k; i++) person(x + i * 13, y, i === k - 1 ? TALK : IDLE, { flip: -1, kind: rng.next() < .25 ? 'kid' : 'person', lines: CROWD_LINES.queue }); },
    sledPull: () => { const w = rng.range(60, 140), p = place(o.zones, w + 30); if (!p) return; const [x, y] = p, tod = crowdSpec(rng, true);
      person(x + 30, y, WALK, { update: pacer(x + 30, x + 30 + w, y, rng.range(8, 11)), fps: 3, lines: ['Hold on tight!', 'Off we go!'],
        pre: (b, t, f, q) => { b.seg(-3.2, -12.5, -15, -3.6, .2, .2, P.woodDk, 0); b.at(f.x - 22 * f.flip, f.y, .72, f.flip); drawSled(b); drawPerson(b, tod, { bob: 3.5, ll: 3, rl: 3, lf: 3, rf: 4.5, ra: 2.6, la: 1.6, mouth: 1 }); b.at(f.x, f.y, f.s, f.flip); } }); },
    wave: () => { const p = place(o.zones, 10); if (!p) return; person(p[0], p[1], WAVE, { kind: rng.next() < .4 ? 'kid' : 'person', lines: ['Yoo-hoo!', 'Over here!', 'Hej hej!'] }); },
    shovel: () => { const p = place(o.zones, 16); if (!p) return; const [x, y] = p;
      person(x, y, [{ ra: .6, la: .9, lean: .6 }, { ra: 2.2, la: 2.5, lean: -.2 }], { fps: 1.6, lines: ['So much snow!', 'Phew!'],
        post: (b, t, f, q, r) => { const [hx, hy] = r.hf, up = q.ra > 2; b.seg(r.hb[0], r.hb[1], hx + (up ? 3 : 4), hy + (up ? -4 : 6), .4, .4, P.woodDk, .4); b.box(hx + (up ? 4 : 5.5), hy + (up ? -5 : 7.5), 2.2, 1.4, .3, P.greyDk, .5, up ? -.5 : .3); } });
      addObj({ x: x + 18, y: y + 2, w: 8, draw: drawSnowWall, poke: (q) => { puff(q.x, q.y - 6, 8, { r: 2, speed: 14 }); return 'crunch'; }, dur: .5 }); },
    snowman: () => { const p = place(o.zones, 34); if (!p) return; const [x, y] = p;
      addObj({ x: x + 10, y, draw: drawSnowman, poke: () => 'boing', dur: 1 }); person(x + 30, y + 3, [{ ra: 1.6, la: 1.4 }, { ra: 1.9, la: 1.2, bob: .3 }], { kind: 'kid', flip: -1 }); },
    look: (zones = o.zones, check) => { const p = place(zones, 12, check); if (!p) return; const [spec, line] = crowdLook(rng), w = rng.range(40, 110), walk = rng.next() < .5 && free(p[0], p[0] + w, p[1]);
      person(p[0], p[1], walk ? WALK : IDLE, { spec, look: 'crowd', lines: [line, 'Not me, I\'m afraid!'], update: walk ? walkPath(p[0], p[1], w) : null, fps: walk ? 3 : 1.5 }); },
    costume: (zones = o.zones, check) => { const p = place(zones, 12, check); if (!p) return; const [spec, line] = crowdCostume(rng), w = rng.range(40, 100), walk = rng.next() < .4 && free(p[0], p[0] + w, p[1]);
      person(p[0], p[1], walk ? WALK : SANTA_IDLE, { spec, look: 'costume', lines: [line, 'Ho ho h... oh, not me!'], update: walk ? walkPath(p[0], p[1], w) : null, fps: walk ? 3 : 1.2 }); },
    tomte: () => { const w = rng.range(30, 90), p = place(o.zones, w); if (!p) return; const item = rng.pick(CARRY_ITEM), walk = rng.next() < .6;
      fig({ id: id(), kind: 'tomte', x: p[0], y: p[1], spec: TOMTE, update: walk ? pacer(p[0], p[0] + w, p[1], rng.range(6, 9)) : null, fps: walk ? 3 : 1.4, poses: walk ? [{ lf: 1, rf: -1, ra: 1.4 }, { lf: -1, rf: 1, ra: 1.4, bob: .3 }] : [{ ra: 1.4 }, { ra: 1.6, blink: 1 }], lines: CROWD_LINES.tomte,
        post: (b, t, f, q, r) => item(b, r.hf[0], r.hf[1]) }); },
    birds: () => { const p = place(o.zones, 20); if (!p) return; const crow = rng.next() < .3;
      for (let i = 0; i < rng.int(3, 5); i++) fig({ id: id(), kind: crow ? 'crow' : 'bird', x: p[0] + i * 5 + rng.range(-1, 1), y: p[1] + rng.range(-2, 2), s: crow ? 1 : .8, flip: rng.next() < .5 ? 1 : -1, fps: 3, phase: i * 1.3, poses: [{}, { peck: 1 }, { bob: 1 }, { peck: 1 }], lines: crow ? ['Caw!'] : ['Cheep!'], sound: crow ? 'caw' : 'chirp', shadow: false }); },
    cat: () => { const p = place(o.zones, 8); if (!p) return; fig({ id: id(), kind: 'cat', x: p[0], y: p[1], col: rng.pick([P.black, P.ochre, P.greyDk, P.greyLt]), fps: .8, poses: [{}, { mouth: 1 }, {}], lines: ['Mrrow?', 'Purr...'], sound: 'meow' }); },
  };
  // on the ice: skating pairs going round little loops, skaters chatting, a new fishing hole
  const IG = {
    pair: () => { const p = place(o.ice, 60, onIce); if (!p) return; const cx = p[0] + 30, cy = p[1] - 4, w = rng.range(.35, .6) * (rng.next() < .5 ? 1 : -1), rx = rng.range(20, 30);
      for (let i = 0; i < 2; i++) { const a0 = i * .5, kid = rng.next() < .3;
        person(cx, cy, SKATE, { kind: kid ? 'kid' : 'person', fps: 1.4, lines: CROWD_LINES.skate, sound: 'swish', ice: true,
          update: (f, dt, t) => { const a = a0 - t * w; f.x = cx + Math.cos(a) * rx; f.y = cy + Math.sin(a) * 7; f.z = f.y; f.flip = Math.sin(a) * w > 0 ? 1 : -1; },
          pre: (b, t, f, q) => skateBlades(b, q, f.spec) }); } },
    chat: () => { const p = place(o.ice, 26, onIce); if (!p) return;
      for (let i = 0; i < 2; i++) person(p[0] + i * 24, p[1], i ? LISTEN : TALK, { flip: i ? -1 : 1, kind: rng.next() < .3 ? 'kid' : 'person', ice: true, lines: CROWD_LINES.skate, pre: (b, t, f, q) => skateBlades(b, q, f.spec) }); },
    glide: () => { const w = rng.range(80, 200), p = place(o.ice, w, onIce); if (!p) return;
      person(p[0], p[1], SKATE, { update: pacer(p[0], p[0] + w, p[1], rng.range(18, 30)), fps: 1.4, kind: rng.next() < .35 ? 'kid' : 'person', lines: CROWD_LINES.skate, sound: 'swish', ice: true, pre: (b, t, f, q) => skateBlades(b, q, f.spec) }); },
    fish: () => { const p = place(o.ice, 20, onIce); if (!p) return; const [x, y] = p;
      addObj({ x: x + 12, y: y + 4, w: 6, draw: drawIceHole, poke: () => 'plop', dur: 1.1 });
      person(x, y, [{ ra: 1.2, lean: .7 }, { ra: 1.4, lean: .7, blink: 1 }, { ra: 1.2, lean: .7 }], { fps: 1, lines: ['Shh, a bite!', 'Fish for Christmas Eve!'],
        post: (b, t, f, q, r) => { b.seg(r.hf[0], r.hf[1], r.hf[0] + 5, r.hf[1] - 1, .3, .3, P.woodDk, 0); b.seg(r.hf[0] + 5, r.hf[1] - 1, 11, 4, .12, .12, P.inkSoft, 0); } }); },
    costume: () => { const p = place(o.ice, 12, onIce); if (!p) return; const [spec, line] = crowdCostume(rng);
      person(p[0], p[1], SKATE, { spec, look: 'costume', fps: 1.4, lines: [line, 'Ho ho h... oh, not me!'], ice: true, pre: (b, t, f, q) => skateBlades(b, q, f.spec) }); },
    look: () => { const p = place(o.ice, 12, onIce); if (!p) return; const [spec, line] = crowdLook(rng);
      person(p[0], p[1], SKATE, { spec, look: 'crowd', fps: 1.4, lines: [line, 'Not me, I\'m afraid!'], ice: true, pre: (b, t, f, q) => skateBlades(b, q, f.spec) }); },
  };
  // red herrings first: a look-alike or two (and now and then a costume Santa) close by every spot,
  // and a few more round the spot he really uses on this page, so that crowd is a real search
  const inZones = (x, y) => inR(x, y, o.zones);
  const home = (typeof LEVELS !== 'undefined' && LEVELS.find(L => L.spots === o.spots) || {}).santa;
  for (const [x, y, id] of near) for (let i = 0; i < (o.nearSpot ?? 2) + (id === home ? 3 : 0); i++) {
    const z = [[x - 130, y - 30, x + 130, y + 36]];
    (i % 3 === 0 && rng.next() < .5 ? G.costume : G.look)(z, inZones);
  }
  for (const [k, m] of Object.entries(o.groups || {})) for (let i = 0; i < m; i++) G[k]();
  for (const [k, m] of Object.entries(o.iceGroups || {})) for (let i = 0; i < m; i++) IG[k]();
  // little props in what space is left
  for (let i = 0; i < (o.props || 0); i++) {
    const kind = rng.pick(o.propKinds || ['tree', 'bush', 'sled', 'barrel', 'lantern']), p = place(o.zones, kind === 'tree' ? 16 : 10); if (!p) continue; const [x, y] = p;
    if (kind === 'tree') tree(x + 8, y, rng.range(34, 60));
    else if (kind === 'bush') bush(x + 5, y, rng.range(8, 12));
    else if (kind === 'barrel') addObj({ x: x + 5, y, draw: drawBarrel, poke: () => 'clack', dur: .4 });
    else if (kind === 'lantern') addObj({ x: x + 5, y, draw: drawLantern, poke: () => 'jingle', dur: 1.2 });
    else if (kind === 'birch') birch(x + 5, y, rng.range(50, 80), rng.range(-.04, .04));
    else if (kind === 'snowlantern') addObj({ x: x + 5, y, anim: true, draw: drawSnowLantern, poke: () => 'jingle', dur: .8, kind: 'lantern' });
    else addObj({ x: x + 5, y, flip: rng.next() < .5 ? 1 : -1, draw: (b, t, q) => { b.shadow(q.x, q.y + 1, 12, 2.4, .4); b.at(q.x, q.y, 1, q.flip); drawSled(b); b.reset(); }, poke: () => 'clack', dur: .4 });
  }
  return n;
}
