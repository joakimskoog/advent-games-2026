// =====================================================================================
//  Dev links (dev.html only; the release build leaves this file out and sets DEV = false).
//  ?skip=1  ?canes=N  ?build=pad:type[:1],...  ?parade=0  ?imps=N  ?speed=K  ?t=seconds
//  ?ring=pad  ?hud=1  ?sheet=cast|payoff  ?lit=0..1  ?still=1 (freeze the sim, keep the bounce)
// =====================================================================================
function devBoot() {
  const q = new URLSearchParams(location.search), num = (k, d) => q.has(k) ? +q.get(k) : d;
  G = makeGame({ canes: num('canes', NIGHT.canes), waves: q.get('waves') !== '0' && q.get('parade') !== '0', prep: num('prep', NIGHT.prep) });
  // ?wave=N: start the night at wave N (the clock and the banner follow); ?lost=K: K presents already gone
  if (q.has('wave')) { G.wave = num('wave', 1) - 1; G.nextAt = 0; }
  if (q.has('lost')) for (let i = 0; i < num('lost', 0); i++) { G.presents[PRESENTS - 1 - i] = 'lost'; G.lost++; }
  SPEED = num('speed', 1); PERF_HUD = q.get('hud') === '1'; $('perf').classList.toggle('on', PERF_HUD);
  if (q.has('lit')) U.treeLit = num('lit', 0);
  for (const b of (q.get('build') || '').split(',').filter(Boolean)) { const [p, type, lv] = b.split(':'); G.canes += 999; build(G, +p, type); if (lv === '1') upgrade(G, +p); G.canes -= 999 + 0; G.pads[+p].tower.built = 1; }
  if (q.has('build')) { G.canes = num('canes', NIGHT.canes); G.ev.length = 0; }
  // ?enemies=imp,brute,goblin,ball: one of each spread along the road (?carry=1: each holding a present, on its way back)
  if (q.has('enemies')) { const ks = q.get('enemies').split(','), span = PATH.total - PATH.edge - 160; ks.forEach((k, i) => { const e = spawnEnemy(G, k, ENEMY[k].hp, PATH.edge + 60 + span * (i + .5) / ks.length); if (q.get('carry') === '1') { for (let n = 0; n < ENEMY[k].carry; n++) { const idx = G.presents.indexOf('pile'); if (idx >= 0) { G.presents[idx] = 'carried'; e.loot.push(idx); } } e.dir = -1; } e.run = i * 1.3; placeEnemy(e); }); }
  // ?midnight=1: the night is over (the end card shows after the strike)
  if (q.get('midnight') === '1') { G.wave = WAVES.length; G.nextAt = Infinity; }
  if (q.has('imps')) { const n = num('imps', 8), span = PATH.total - PATH.edge - 120; for (let i = 0; i < n; i++) { const e = spawnImp(G, 58, PATH.edge + 40 + span * i / n); e.run = i * 1.3; } }
  if (q.get('skip') === '1') { MODE = 'play'; $('card').classList.add('hide'); $('next').classList.add('on'); }
  if (q.has('t')) { const T = num('t', 0); for (let k = 0; k < T * 60; k++) { step(G, 1 / 60, k % 24 === 0); vfxStep(1 / 60); } G.ev.length = 0; }
  if (q.get('still') === '1') SPEED = 0;
  if (q.has('ring')) setTimeout(() => openRing(num('ring', 0)), 50);
  if (q.has('sheet')) sheet(q.get('sheet'));
  window.dev = { G: () => G, U, VFX, LAY, R, Snd, startWave: () => startWave(G), spawnEnemy: (k, s, hp) => spawnEnemy(G, k, hp ?? ENEMY[k].hp, s), restart, showEnd, step: (n = 60, dt = 1 / 60) => { for (let i = 0; i < n; i++) { step(G, dt, i % 24 === 0); } handleEvents(); }, openRing, closeRing, build: (p, t) => build(G, p, t), upgrade: p => upgrade(G, p), spawnImp: (hp, s) => spawnImp(G, hp, s), bench, setSpeed: k => { SPEED = k; } };
}
// render n frames back to back (CPU and GPU pipelined, as in play), then wait for the GPU once: ms per frame
function bench(n = 60) {
  const px = new Uint8Array(4); R.gl.readPixels(0, 0, 1, 1, R.gl.RGBA, R.gl.UNSIGNED_BYTE, px); const t0 = performance.now();
  for (let i = 0; i < n; i++) { drawScene(G, U); glFrame(CLEAR); R.gl.flush(); }
  R.gl.readPixels(0, 0, 1, 1, R.gl.RGBA, R.gl.UNSIGNED_BYTE, px);
  return +((performance.now() - t0) / n).toFixed(2);
}
// ---- reference sheets drawn by the game's own renderer (tech/reference/concepts)
let SHEET = null;
function sheet(kind) {
  SHEET = kind; MODE = 'sheet'; $('card').classList.add('hide'); $('next').classList.remove('on'); $('hudRow').style.display = 'none'; $('tag').style.display = 'none';
  const t = $('sheetTitle'); t.classList.add('on');
  t.textContent = kind === 'cast' ? 'Yule Shall Not Pass · the cast (locked)' : 'Yule Shall Not Pass · the payoff (locked)';
  const orig = drawScene;
  drawScene = function (G2, U2) {
    if (SHEET === 'cast') return drawCast();
    if (SHEET === 'payoff') return drawPayoff();
    return orig(G2, U2);
  };
}
function drawCast() {
  R.b = R.dyn; R.dyn.reset(); gident(); R.boil = Math.floor(ANIM.t * 12);
  const W = LAY.W, H = LAY.H, s = Math.min(W / 1280, H / 760) * 1.0;
  R.stat.gpuNi = 0;
  rect(0, 0, W, H, C.paper);
  const row = (y) => H * y;
  const at = (x, y, sc, f) => { gsave(); gtrans(W * x, row(y)); gscale(s * sc); ellipse(0, 2, 34, 8, C.shadow); f(); grestore(); };
  // towers, base and upgraded
  const tw = (type, lv) => () => { drawPad(false, false, false); DRAW_TOWER[type]({ type, lv, fire: (ANIM.t % 2) < .3 ? 1 - (ANIM.t % 2) / .3 : 0, swing: 1, twin: 0, id: 1 }, -.2); };
  TKEYS.forEach((k, i) => { at(.09 + i * .23, .43, 1.25, tw(k, 0)); at(.2 + i * .23, .43, 1.25, tw(k, 1)); });
  // the coal imp: walking, hit, popping
  const imp = (o) => () => drawImp(Object.assign({ id: 5, run: ANIM.t * 3.5, die: 0, hit: 0, hop: 0, hp: 58, max: 58, slow: 0, loot: [] }, o));
  at(.1, .86, 1.6, imp({})); at(.2, .86, 1.6, imp({ hit: .9, hop: .5, hp: 30 })); at(.3, .86, 1.6, imp({ slow: 1, hp: 44 })); at(.4, .86, 1.6, imp({ die: .14 }));
  // planned for milestone 2, as reference: the snowman brute and the gift-bag goblin; the Krampus float
  const en = (k, o) => () => DRAW_ENEMY[k](Object.assign({ id: 7, run: ANIM.t * 3, die: 0, hit: 0, hop: 0, hp: 50, max: 50, slow: 0, loot: [], turn: 0 }, o));
  at(.5, .86, 1.3, en('brute', {})); at(.58, .86, 1.3, en('brute', { loot: [2] })); at(.655, .86, 1.5, en('ball', { run: ANIM.t * 6 })); at(.72, .86, 1.5, en('goblin', {})); at(.79, .86, 1.5, en('goblin', { loot: [0, 5] }));
  at(.92, .9, .75, () => drawFloatRef());
  at(.45, .65, 1.5, imp({ loot: [1] }));
}
function drawSnowmanRef() {
  R.seed = 21; const b = ANIM.hop * 3;
  noodle(-8, -14, -10, -8, -12, -4, -11, -2, 5, C.ink, 0); noodle(8, -14, 10, -8, 12, -4, 11, -2, 5, C.ink, 0); shoe(-10, -2, 9, 5, C.ink); shoe(13, -2, 9, 5, C.ink);
  lumpy(0, -26 - b, 26, 22, C.snow, 21, .08); lumpy(0, -60 - b, 22, 18, C.snow, 22, .08);
  noodle(-18, -64 - b, -32, -70, -40, -60, -42, -48, 4, C.woodDark); glove(-42, -48, 6); noodle(18, -64 - b, 32, -72, 40, -64, 44, -52, 4, C.woodDark); glove(44, -52, 6);
  lumpy(0, -88 - b, 15, 13, C.snow, 23, .08);
  pieEye(-5, -91 - b, 3.4, 4.2, 1, 0); pieEye(6, -91 - b, 3.4, 4.2, 1, 0); line(-10, -98 - b, -1, -95 - b, 2.4, C.ink); line(2, -95 - b, 11, -98 - b, 2.4, C.ink);
  P[0] = 0; P[1] = -88 - b; P[2] = 14; P[3] = -85 - b; P[4] = 0; P[5] = -84 - b; inkPoly(P, 3, col('#e07a2a'), R.ink * .7);
  inkRRect(-12, -118 - b, 24, 20, 2, C.ink); inkRRect(-17, -101 - b, 34, 4, 2, C.ink); rect(-12, -106 - b, 24, 4, C.red);
  for (const y of [-55, -45, -32]) inkEllipse(0, y - b, 2.6, 2.6, C.coal, R.ink * .5);
}
function drawGoblinRef() {
  R.seed = 31; const b = ANIM.hop * 4;
  noodle(-5, -14, -8, -8, -9, -4, -8, -2, 3.6, C.ink, 0); noodle(5, -14, 8, -8, 10, -4, 9, -2, 3.6, C.ink, 0); shoe(-7, -2, 7, 4, C.red); shoe(11, -2, 7, 4, C.red);
  lumpy(-16, -34 - b, 16, 18, col('#b89a6a'), 31, .1); line(-20, -50 - b, -12, -48 - b, 2, C.ink);
  inkEllipse(2, -26 - b, 11, 12, C.green);
  P[0] = -6; P[1] = -44 - b; P[2] = -20; P[3] = -52 - b; P[4] = -7; P[5] = -38 - b; inkPoly(P, 3, C.green, R.ink * .8); P[0] = 10; P[1] = -44 - b; P[2] = 24; P[3] = -52 - b; P[4] = 11; P[5] = -38 - b; inkPoly(P, 3, C.green, R.ink * .8);
  inkEllipse(2, -42 - b, 11, 10, C.green); pieEye(-2, -44 - b, 3, 3.8, 1, 0); pieEye(6, -44 - b, 3, 3.8, 1, 0); grin(3, -37 - b, 5, 2.5);
  P[0] = -6; P[1] = -50 - b; P[2] = 12; P[3] = -50 - b; P[4] = 2; P[5] = -66 - b; inkPoly(P, 3, C.red, R.ink * .8); inkEllipse(2, -66 - b, 3, 3, C.cream, R.ink * .6);
  noodle(-6, -28 - b, -12, -32, -14, -40, -14, -44 - b, 3.4, C.green); glove(-14, -44 - b, 4); noodle(10, -28 - b, 16, -26, 18, -20, 16, -16 - b, 3.4, C.green); glove(16, -16 - b, 4);
}
function drawFloatRef() {
  R.seed = 41; const b = ANIM.hop * 5;
  for (const x of [-70, 70]) { inkEllipse(x, -14, 16, 16, C.red); ellipse(x, -14, 5, 5, C.gold); }
  inkRRect(-95, -46, 190, 30, 6, C.green); for (let i = 0; i < 8; i++) inkEllipse(-84 + i * 24, -46, 9, 6, C.gold, R.ink * .6);
  lumpy(0, -110 - b, 66, 60, C.coal, 41, .08);
  P[0] = -40; P[1] = -150 - b; P[2] = -76; P[3] = -205 - b; P[4] = -22; P[5] = -162 - b; inkPoly(P, 3, C.woodDark); P[0] = 40; P[1] = -150 - b; P[2] = 76; P[3] = -205 - b; P[4] = 22; P[5] = -162 - b; inkPoly(P, 3, C.woodDark);
  pieEye(-20, -124 - b, 10, 13, 1, 0); pieEye(20, -124 - b, 10, 13, 1, 0); grin(0, -92 - b, 38, 18, ANIM.sq * 6);
  P[0] = -6; P[1] = -86 - b; P[2] = 6; P[3] = -86 - b; P[4] = 0; P[5] = -50 - b; inkPoly(P, 3, C.red, R.ink);
}
// the payoff, planned: the tree lights bottom to top, the sleigh crosses the moon, an iris closes on The End
function drawPayoff() {
  R.b = R.dyn; R.dyn.reset(); gident(); R.boil = Math.floor(ANIM.t * 12); R.stat.gpuNi = 0;
  const W = LAY.W, H = LAY.H, s = Math.min(W / 1280, H / 760);
  vgrad(0, 0, W, H * .62, C.sky, C.skyLow); rect(0, H * .62, W, H * .38, C.snow);
  const mx = W * .68, my = H * .24, mr = 110 * s; ellipse(mx, my, mr * 2.4, mr * 2.4, glow(PAL.moon, .18), 0); inkEllipse(mx, my, mr, mr, C.moon, R.ink * s * 1.4);
  // the sleigh and reindeer in silhouette across the moon
  gsave(); gtrans(mx - 70 * s, my + 30 * s); gscale(s * 1.2);
  for (let i = 0; i < 3; i++) { const x = 60 + i * 42, y = -10 - i * 8; ellipse(x, y, 16, 7, C.ink); noodle(x + 12, y - 2, x + 18, y - 10, x + 20, y - 14, x + 24, y - 18, 3, C.ink, 0); ellipse(x + 26, y - 20, 6, 4.4, C.ink);
    line(x + 26, y - 24, x + 22, y - 34, 1.6, C.ink); line(x + 27, y - 24, x + 32, y - 33, 1.6, C.ink); for (const lx of [-10, -4, 6, 12]) line(x + lx, y + 4, x + lx + 4, y + 14, 2, C.ink); }
  line(30, 0, 150, -26, 1.4, C.ink);
  rrect(-40, -12, 62, 22, 8, C.ink); P[0] = -40; P[1] = -12; P[2] = -54; P[3] = -30; P[4] = -36; P[5] = -6; poly(P, 3, C.ink); line(-44, 14, 30, 14, 2.6, C.ink); line(30, 14, 36, 8, 2.6, C.ink);
  ellipse(-14, -22, 8, 10, C.ink); ellipse(-14, -34, 5, 5, C.ink); lumpy(8, -16, 12, 8, C.ink, 3, .2, 0);
  grestore();
  // houses and the lit tree in front
  for (const [x, k] of [[.1, 0], [.86, 1], [.98, 2]]) { gsave(); gtrans(W * x, H * .7); gscale(s * 1.3); drawHouse({ seed: 3 + k, k }); grestore(); }
  gsave(); gtrans(W * .4, H * .93); gscale(s * 2.1); R.seed = 900; drawTree(1); gtrans(0, 8); drawPresents(8); grestore();
  for (const x of [.25, .58]) { gsave(); gtrans(W * x, H * .86); gscale(s * 1.4); drawLamp({ seed: 2 }); grestore(); }
  const F = R.film; F.irisX = W * .4; F.irisY = H * .42; F.iris = Math.max(W, H) * (.32 + .04 * Math.sin(ANIM.t));
  $('endCard').classList.add('on'); $('endCard').style.top = '42%'; $('endCard').style.left = '40%';
}
