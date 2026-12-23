// =====================================================================================
//  The night on screen: modes (card, play, end, results), the chase camera, the light from dusk violet to
//  deep blue, the drop marker, effects and the HUD.
// =====================================================================================
const G = { mode: 'card', N: null, t: 0, acc: 0, bot: null, fast: 1, cam: null, k: 0, kShow: 0, bits: [], hop: HOUSES.map(() => 9), lit: HOUSES.map(() => 0), pu: HOUSES.map(() => -1), S: 0, A: 0, W: 0, skimT: 0, wave: 0, shake: 0, flash: 0, endT: 0, lock: -1, sunk: 0, hist: [] };
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOON = V.norm([-.42, .46, .66]), MOON_AT = V.norm([-.30, .27, .95]);
const LOOKS = [       // two moods of the night: deep blue, and violet under the lights and the storm. top, hor, fog are painted colours; light, sky, ground are linear light
  { at: 0, top: '#070c22', hor: '#223a63', light: [.50, .60, .84], sky: [.044, .066, .158], ground: [.034, .034, .092], fog: '#3a5679' },
  { at: .55, top: '#0d1131', hor: '#443f74', light: [.46, .48, .72], sky: [.064, .072, .176], ground: [.050, .040, .112], fog: '#635b86' },
];
function look(k) {
  k = k < .6 ? Math.min(k, .55) : .55 * (1 - sstep(.72, .84, k));        // when the storm is over the sky clears to the deepest blue, for the lanterns
  const a = LOOKS[0], b = LOOKS[1], t = sat(k / .55), m = q => V.lerp(typeof a[q] === 'string' ? hexc(a[q]) : a[q], typeof b[q] === 'string' ? hexc(b[q]) : b[q], t);
  return { top: m('top'), hor: m('hor'), light: m('light'), sky: m('sky'), ground: m('ground'), fog: m('fog'), fogD: lerp(.00150, .00115, k), moon: MOON_AT, sun: [0, -1, 0], dir: MOON, glow: [0, 0, 0], k: 0, moonA: 1, stars: 1, lamp: 1.5, wind: 0, mist: lerp(.0150, .0100, k), tone: [1.02, 1.02, 1.06] };
}
// the acts and the waking village tint the moment: storm S, northern lights A, houses lit W (each 0..1)
const STORM = { top: [.10, .14, .28], hor: [.24, .32, .52], fog: [.33, .42, .62], light: .34, sky: [.16, .22, .42], ground: [.09, .12, .26] };
function weather(e, S, A, W) {
  const m = (a, b, t) => t > 0 ? V.lerp(a, b, t) : a;
  e.top = m(e.top, [.03, .11, .20], A * .30); e.hor = V.mul(e.hor, 1 - .30 * A); e.fog = V.mul(e.fog, 1 - .30 * A); e.sky = V.mul(e.sky, 1 - .22 * A); e.light = V.mul(e.light, 1 - .52 * A); e.aurL = A * (1 - S); e.top = m(e.top, STORM.top, S); e.hor = m(e.hor, STORM.hor, S); e.fog = m(e.fog, STORM.fog, S);
  e.sky = m(e.sky, STORM.sky, S); e.ground = m(e.ground, STORM.ground, S); e.light = V.mul(e.light, 1 - S * (1 - STORM.light)); e.fogD = lerp(e.fogD, TUNE.STORM_FOG * .80, S); e.moonA *= 1 - S * .94; e.stars *= 1 - S; e.wind = S * 1.6; e.mist *= 1 - S * .7;
  if (G.bolt > .01) { const f = G.bolt * S * .75; e.top = m(e.top, [.42, .50, .74], f); e.hor = m(e.hor, [.66, .72, .92], f); e.fog = m(e.fog, [.62, .70, .92], f); e.sky = m(e.sky, [.6, .7, 1.0], f); e.fogD = lerp(e.fogD, .0052, f); }   // sheet lightning behind the snow: for a moment you see the village
  { const q = ALIVE.eye; if (q > .01) { e.light = V.add(e.light, V.mul([.42, .52, .74], q)); e.moonA = Math.max(e.moonA, q); e.stars = Math.max(e.stars, q * .7); } }   // the storm opens: moonlight
  e.ground = m(e.ground, [.30, .17, .13], W * .35 * (1 - .5 * A)); e.fog = m(e.fog, [.52, .42, .56], W * .16); R.aur = (.42 + .75 * A + .35 * ALIVE.glow) * (1 - S); e.ground = m(e.ground, [.20, .11, .07], .45 * ALIVE.glow); return e;
}
const setT = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
function say(a, b, cls = '') { const e = $('pop'); e.className = cls; e.innerHTML = `<div class="a">${a}</div>${b ? `<div class="b">${b}</div>` : ''}`; placePop(); void e.offsetWidth; e.classList.add('on'); }
// the big word goes below the hint card where the two would meet
function placePop() { const p = $('pop'), h = $('hint'); p.style.top = ''; if (h.classList.contains('on') && !p.classList.contains('huge') && h.offsetTop < p.offsetTop + p.offsetHeight) p.style.top = Math.max(p.offsetTop, h.offsetTop + h.offsetHeight + 10) + 'px'; }
function hint(s, t = 3) { if (s) $('hint').innerHTML = s; $('hint').classList.toggle('on', !!s); G.hintT = t; if (s) placePop(); }

function startGame() {
  audioUnlock(); const first = !G.played; G.played = true; G.N = newNight(); G.mode = 'play'; G.acc = 0; G.k = 0; G.kShow = 0; G.bits = []; G.lit.fill(0); G.hop.fill(9); G.pu.fill(-1); G.S = G.A = G.bolt = G.boltT = G.W = G.skimT = 0; G.trickHint = G.skim = 0; POOL.fill(0); PU.fill(0); MUS.lay.fill(0); MUS.count = 0; MUS.aur = MUS.storm = 0; document.body.classList.remove('storm'); G.endT = 0; G.sunk = 0; G.flash = 0; G.lock = -1; G.cam = null; aliveReset(); G.lead = 0; IN.drop = 0; IN.moved = 0; IN.mode = 'keys'; R.pop = CALM ? 99 : 0; G.hist = [];
  if (G.bot) G.bot = newBot(G.bot.kind, 5); $('card').classList.add('hide'); $('res').classList.add('hide'); document.body.className = document.body.className.replace(/\b(card|results|end)\b/g, '').trim() + ' play';
  SFX.start(); SFX.unfold(); MUS.on = false; music(true); hint(first ? 'Fly at a <b>gold star</b>. When the ring turns gold, <b>drop</b>!' : '', 7); hud(true);
}
function endGame() {
  const N = G.N; G.mode = 'end'; G.endT = 0; G.end0 = G.kShow; document.body.classList.remove('play'); document.body.classList.add('end'); hint(''); $('pop').className = '';
  SFX.finale(); music(true, 132); say('Merry Christmas!', 'Every house is lit', 'huge');
}
function results() {
  const N = G.N, st = starsOf(N); G.mode = 'results'; document.body.classList.remove('end'); document.body.classList.add('results');
  let best = 0; try { best = +localStorage.getItem('d24-best') || 0; if (N.score > best) localStorage.setItem('d24-best', N.score); } catch (e) {}
  setT('resT', ['', 'Good night, Santa', 'What a night!', 'A perfect Christmas!'][st]);
  setT('resS', st < 3 ? `The whole village is awake. A chain of ${st === 1 ? TUNE.STAR2 : TUNE.STAR3} gives ${st === 1 ? 'two' : 'three'} stars` : 'The whole village woke to presents');
  $('stars').innerHTML = [0, 1, 2].map(i => `<i class="${i < st ? 'on' : ''}" style="animation-delay:${.25 + i * .28}s">★</i>`).join(''); for (let i = 0; i < st; i++) setTimeout(() => G.mode === 'results' && SFX.star(i), 350 + i * 280);
  $('tab').innerHTML = [['Best chain', N.best], ['Low passes', N.low], ['Tricks', N.nt], ['Top speed', Math.round(N.top * 3.6) + ' km/h'], ['Score', N.score + (N.score > best && best ? ' · best!' : '')]].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
  setT('again', IN.touch ? 'Fly again' : 'Space: fly again'); $('res').classList.remove('hide');
}
function burst(p, n, cols, up = 9, sp = 7) { for (let i = 0; i < n && G.bits.length < 380; i++) { const a = rr(0, TAU), s = rr(.3, 1) * sp; G.bits.push({ p: p.slice(), v: [Math.cos(a) * s, rr(.5, 1) * up, Math.sin(a) * s], c: P[cols[i % cols.length]], r: [rr(0, 6), rr(0, 6), rr(-7, 7), rr(-7, 7)], t: 0, T: rr(1.2, 2.4), s: rr(.8, 1.5) }); } }
function events(N) {
  for (const e of N.ev) {
    if (e.k === 'drop') { SFX.drop(); G.wave = 1; }
    else if (e.k === 'deliver') { const H = HOUSES[e.i], p = [H.mx, H.my, H.mz]; SFX.deliver(e.chain, e.low); G.hop[e.i] = 0; burst(p, 34, ['gold', 'red', 'white', 'green', 'pink'], 15, 8); G.glow = 1; if (navigator.vibrate) try { navigator.vibrate(18); } catch (x) {}
      say(e.chain > 1 ? `Chain ×${e.chain}${e.low ? ' · low pass!' : ''}` : e.low ? 'Low pass!' : 'Delivered!', LIFE[e.i][1], (e.chain > 1 ? 'gold ' : '') + 'life'); if (N.count === 1 && G.hintT > 0) hint(''); }
    else if (e.k === 'miss') { e.sea ? SFX.splash() : SFX.miss(); burst(e.p, 10, e.sea ? ['foam', 'sea2'] : ['snow', 'snow3'], 7, 5); if (e.had > 1) say('Chain lost', '', 'bad'); else if (!e.sea) say('Missed', '', 'bad'); }
    else if (e.k === 'bump') { SFX.bump(); G.shake = 1; burst([N.p[0], N.p[1] - 1, N.p[2]], 18, ['snow', 'roof', 'white'], 9, 8); say('Mind the roof!', '', 'bad'); }
    else if (e.k === 'trick') { const W = { beam: 'Through the beam!', bridge: 'Under the bridge!', gate: 'Between the trees!', spray: 'Wave spray!' }[e.kind];
      SFX.trick(e.kind, e.f); burst(e.p, e.kind === 'spray' ? 20 : 26, e.kind === 'spray' ? ['foam', 'white', 'sea2'] : ['green', 'pink', 'gold', 'white'], 10, 9); G.shake = Math.max(G.shake, .25);
      say(W, e.f > .05 ? `+${e.pts}${N.chain > 0 ? ' · chain kept' : ''}` : 'Done that one lately', 'trick'); }
    else if (e.k === 'bolt') { G.boltT = 1; G.boltX = rr(-.5, .5); G.boltS = Math.random() * 99; SFX.bolt(); }
    else if (e.k === 'act') { if (e.a === 1) { hint('<b>Northern lights!</b> Look around you', 5); SFX.act(1); } else if (e.a === 2) { hint('<b>Snowstorm!</b> Lightning means a gust is coming. Steer for the gold stars', 5); SFX.act(2); } else if (e.a === 3) { say('The clouds part', '', 'gold'); SFX.act(3); } }
    else if (e.k === 'chainEnd') { if (e.chain > 1) say('Chain over', '', 'bad'); }
  }
  N.ev.length = 0;
}
// ---- one frame of rules
function tick(dt) {
  const N = G.N;
  if (G.mode === 'play') {
    G.acc += Math.min(dt, .1) * G.fast; const c = readInput(); G.in = c; let first = true;
    while (G.acc >= 1 / 60 && !N.over) { G.acc -= 1 / 60; const u = G.bot ? botThink(N, G.bot, 1 / 60) : { x: c.x, y: c.y, drop: first && c.drop }; first = false; simStep(N, u, 1 / 60); events(N); }
    if (first && c.drop) IN.drop = 1;                                  // no step this frame: keep the press
    G.k = N.sky / TUNE.DAWN; const l = catchNow(N); if (l >= 0 && l !== G.lock) SFX.lock(); G.lock = l;
    if (N.skim && !G.skim) SFX.skim(); G.skim = N.skim;
    if (!G.trickHint && N.t > 17 && N.nt === 0 && !G.hintT) { G.trickHint = 1; hint('Try a trick: fly <b>under a bridge</b> or <b>between two trees</b>', 6); }
    if (N.over) endGame();
  } else if (G.mode === 'end') {
    G.endT += dt; const win = N.over === 'win'; G.k = win ? lerp(G.end0, 1, sstep(0, 3.2, G.endT)) : G.end0;
    if (win) { N.h = wrapA(N.h - dt * .1); N.pitch = damp(N.pitch, .1, 1.5, dt); N.bank = damp(N.bank, .16, 2, dt); N.v = damp(N.v, 22, 1, dt); if (G.endT > .8) for (let i = 0; i < HOUSES.length; i++) if (G.lit[i] < 1 && G.endT > .8 + i * .16) { if (!N.done[i]) { N.done[i] = true; G.hop[i] = 0; } } }
    else { N.pitch = damp(N.pitch, -.16, 2, dt); N.bank = damp(N.bank, 0, 2, dt); N.v = damp(N.v, 14, 1.4, dt); }
    const f = fwdOf(N); for (let i = 0; i < 3; i++) N.p[i] += f[i] * N.v * dt; N.p[1] = Math.max(N.p[1], groundH(N.p[0], N.p[2]) + 2);
    N.ev.length = 0; if (G.endT > 9.5) results();
  }
  G.kShow = damp(G.kShow, G.k, 3, dt); G.t += dt; R.pop += dt;
  G.wave = damp(G.wave, 0, 4, dt); G.shake = damp(G.shake, 0, 5, dt); G.glow = damp(G.glow || 0, 0, 3, dt); G.lead = damp(G.lead || 0, N ? N.sx : 0, 3, dt);
  for (let i = 0; i < HOUSES.length; i++) { G.lit[i] = damp(G.lit[i], N && N.done[i] ? 1 : G.mode === 'card' ? (i * 7 % 3 ? 1 : 0) : 0, 7, dt); G.hop[i] += dt; const h = G.hop[i]; HOP[i] = h < 1.4 && !CALM ? Math.sin(h * 15) * Math.exp(-h * 4) * -.2 : 0; LIT[i] = G.lit[i]; }
  // the village wakes: pop-ups stand up, light spreads over the snow, the music gains a layer, the acts move in
  const tn = N && G.mode !== 'card' ? N.t : 0, tk = G.kShow * TUNE.DAWN; G.raw = G.mode === 'card' ? 0 : stormAt(tk); G.S = damp(G.S, stormEye(dt, G.raw), 6, dt); G.A = G.mode === 'card' ? 0 : auroraAt(tk); G.W = damp(G.W, (N && G.mode !== 'card' ? N.count : 5) / HOUSES.length, 1.5, dt);
  for (let i = 0; i < HOUSES.length; i++) { const on = G.mode === 'card' ? !!(i * 7 % 3) : N && N.done[i]; if (G.mode === 'card') G.pu[i] = on ? 4 : -1; else if (on && G.pu[i] < 0) G.pu[i] = 0; if (G.pu[i] >= 0 && G.mode !== 'card') G.pu[i] += dt;
    const q = (G.pu[i] - .3) / .9; PU[i] = G.pu[i] < 0 ? 0 : CALM ? 1 : q <= 0 ? 0 : q >= 1 ? 1 : Math.max(0, 1 - Math.exp(-5 * q) * Math.cos(9 * q)); const w = sat((G.pu[i] - .2) / 2.2); POOL[i] = G.pu[i] < 0 ? 0 : CALM ? 1 : 1 - Math.pow(1 - w, 3); }
  if (N) { const q = Math.sin(N.gustA) * R.right[0] + Math.cos(N.gustA) * R.right[2]; G.wx = damp(G.wx || 0, (q < 0 ? -1 : 1) * (.35 + .65 * Math.abs(q)) * (.55 + N.gust * .75), 2.5, dt); }   // which way the snow drives across the screen
  G.boltT = Math.max(0, (G.boltT || 0) - dt / .9); { const q = 1 - G.boltT; G.bolt = G.boltT ? sat(q / .08) * Math.pow(G.boltT, 1.6) * (CALM ? .3 : .9) : 0; }   // one soft flash, seconds apart: never a flicker
  MUS.storm = G.S; MUS.aur = G.A; if (G.mode === 'play' || G.mode === 'end') { const n = G.mode === 'end' && N.over === 'win' ? HOUSES.length : N.count; if (n > MUS.count) { const was = MUS.lay.filter((_, j) => MUS.count >= LAYER_AT[j]).length; MUS.count = n; if (MUS.lay.filter((_, j) => n >= LAYER_AT[j]).length > was) SFX.layer(was); } }
  for (let j = 0; j < LAYER_AT.length; j++) MUS.lay[j] = damp(MUS.lay[j], MUS.count >= LAYER_AT[j] ? 1 : 0, 1.4, dt);
  document.body.classList.toggle('storm', G.S > .12); document.body.style.setProperty('--storm', G.S.toFixed(2));
  const c = N && G.mode !== 'card' ? N.count : 11; for (let j = 0; j < 6; j++) LIT[14 + j] = damp(LIT[14 + j], G.mode === 'end' && N.over === 'win' && G.endT > 1.2 || c >= (j + 1) * 2 ? 1 : 0, 4, dt);
  for (const b of G.bits) { b.t += dt; b.v[1] -= 13 * dt; const k = Math.exp(-1.6 * dt); b.v[0] *= k; b.v[2] *= k; b.v[1] = Math.max(b.v[1], -4); for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt; b.p[0] += Math.sin(b.t * 5 + b.r[0]) * dt * 1.6; }
  G.bits = G.bits.filter(b => b.t < b.T); if (G.hintT > 0) { G.hintT -= dt; if (G.hintT <= 0) hint(''); }
}
// where the gust blows, as long as it is strong
const windOf = N => [Math.sin(N.gustA) * N.gust, 0, Math.cos(N.gustA) * N.gust];
// ---- camera
// the top of the snowy firs near a spot, so that the camera rises over them and does not fly through
function treeTop(x, z) { let y = 0; for (const p of PLANTS) { const dx = p[0] - x, dz = p[1] - z; if (dx > 7 || dx < -7 || dz > 7 || dz < -7) continue; const r = 4.6 * p[3] + 1.2, d = Math.hypot(dx, dz); if (d < r) y = Math.max(y, p[2] + 11.5 * p[3] * (1 - d / r)); } return y; }
function camera(dt) {
  const port = R.aspect < .8, N = G.N; let eye, at, fov, roll = 0;
  if (G.mode === 'card') { const a = G.t * .06 + 2.4, r = port ? 190 : 150; eye = [Math.sin(a) * r, port ? 74 : 58, Math.cos(a) * r]; at = [0, port ? 22 : 10, 0]; fov = port ? 66 : 48; }
  else if ((G.mode === 'end' && G.endT > 1.4 && N.over === 'win') || (G.mode === 'results' && N.over === 'win')) {
    // the last house is lit: stand off and look across the village at the moon and the lanterns, with the sleigh crossing
    const t = G.endT - 1.4 + (G.mode === 'results' ? (G.resT = (G.resT || 0) + dt) : (G.resT = 0)), a = Math.atan2(MOON_AT[0], MOON_AT[2]) + PI + .32 - t * .02; eye = [Math.sin(a) * (port ? 205 : 170), 46 + t * .8, Math.cos(a) * (port ? 205 : 170)]; at = [-22, port ? 40 : 38, 18]; fov = port ? 74 : 54; G.cut = true;
    const q = Math.min(1, t / 9), fd = V.norm(V.sub(at, eye)), rd = V.norm(V.cross(fd, [0, 1, 0])), s = V.add(V.mad(V.mad(eye, fd, port ? 52 : 46), rd, lerp(-34, port ? 22 : 46, q)), [0, 5 + 6 * q, 0]); G.fly = { p: s, h: Math.atan2(rd[0], rd[2]) + .35, pitch: .08 + Math.sin(t) * .04, bank: Math.sin(t * .7) * .12 };
  } else {
    G.cut = false; const f = fwdOf(N), sp = sat((N.v - TUNE.VMIN) / (TUNE.VMAX - TUNE.VMIN)); let c = G.cam; if (!c) c = G.cam = { h: N.h, p: N.pitch, d: 1.6, r: 0, f: 0 };
    c.h = wrapA(c.h + wrapA(N.h - c.h) * (1 - Math.exp(-4.6 * dt))); c.p = damp(c.p, N.pitch, 3.4, dt); c.d = damp(c.d, 1 + sp * .16, 1.6, dt); c.r = damp(c.r, N.bank * (CALM ? .1 : .3), 5, dt); c.f = damp(c.f, sp, 2.5, dt);
    const alt = N.p[1] - Math.max(WATER, groundH(N.p[0], N.p[2])); c.a = damp(c.a === undefined ? sat((alt - 5) / 34) : c.a, sat((alt - 5) / 34), 1.3, dt); const hi = c.a * c.a * (3 - 2 * c.a), D = (port ? lerp(15.5, 24, hi) : lerp(12.5, 22, hi)) * c.d, cp = c.p * .72 - lerp(.13, .36, hi), cc = Math.cos(cp); const back = [Math.sin(c.h) * cc, Math.sin(cp), Math.cos(c.h) * cc];
    eye = V.mad(V.add(N.p, [0, lerp(3.0, 4.2, hi), 0]), back, -D); { const need = Math.max(0, treeTop(eye[0], eye[2]) + .8 - eye[1]); c.lift = damp(c.lift || 0, need, need > (c.lift || 0) ? 7 : 1.6, dt); eye[1] += c.lift; }
    eye[1] = Math.max(eye[1], groundH(eye[0], eye[2]) + 1.8, 1.9); at = V.add(V.mad(N.p, [Math.sin(N.h), 0, Math.cos(N.h)], 18), [0, lerp(3.4, 2.0, hi) + Math.sin(c.p) * 9, 0]); fov = (port ? 76 : 65) + c.f * (CALM ? 5 : 17); roll = c.r;
    if (G.shake > .02 && !CALM) { eye[0] += Math.sin(G.t * 61) * G.shake * .5; eye[1] += Math.sin(G.t * 73) * G.shake * .5; }
    if (G.S > .05 && !CALM) { const g = N.gust || 0; roll += Math.sin(G.t * 1.3) * .04 * G.S + V.dot(windOf(N), R.right) * .13; eye[1] += Math.sin(G.t * 17) * .16 * g; eye[0] += Math.sin(G.t * 23) * .16 * g; eye[1] += Math.sin(G.t * 2.1) * .35 * G.S; eye[0] += Math.sin(G.t * 8.3) * .12 * G.S; }
  }
  const fw = V.norm(V.sub(at, eye)), rt = V.norm(V.cross(fw, [0, 1, 0])), up = V.cross(rt, fw); setCamera(eye, fw, V.add(V.mul(up, Math.cos(roll)), V.mul(rt, Math.sin(roll))), fov * DEG);
}
// ---- everything that moves
const _T = M4.make(), _U = M4.make(), SNOW = Array.from({ length: 260 }, () => [rr(0, 60), rr(0, 40), rr(0, 60), rr(0, 6)]), DUST = [];
// mist lying in the sounds between the islands
const MIST = []; for (let i = 0; i < 400 && MIST.length < 42; i++) { const a = i * 2.39996, r = 60 + (i * 37 % 230), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(snowH(x, z), snowH(x + 9, z), snowH(x - 9, z), snowH(x, z + 9), snowH(x, z - 9)) < 0) MIST.push([x, 0, z, 26 + hash2(i, 3) * 9, .5 + .45 * hash2(i, 8)]); }
function scene(dt) {
  const N = G.N, D = R.dyn; D.reset(); R.sb.reset(); R.instN = 0; const play = G.mode === 'play', t = G.t, e = R.eye;
  // ---- first the lights that also shine in the water
  const farL = q => sat((V.dist(q, e) - 5) / 14);
  for (const q of LAMPS) { const l = q[7] < 0 ? 1 : q[7] > 399 ? PU[q[7] - 400] : LIT[q[7]]; if (l < .05) continue; const k = l * .5 * farL(q); spr(q, q[3] * (1 + .5 * sat(V.dist(q, e) / 250)), q[4] * k, q[5] * k, q[6] * k, 0, 10); }
  for (const H of HOUSES) { const l = LIT[H.i]; if (l < .05) continue; const p = [H.x, H.base + 5, H.z], far = sat((V.dist(p, e) - 22) / 70); spr(p, 26, .50 * l * far, .215 * l * far, .058 * l * far, 0, 10); spr([H.x, H.base + 3, H.z], 11, .34 * l * far, .16 * l * far, .05 * l * far, 0, 10); }
  { let l = 0; for (let j = 14; j < 20; j++) l += LIT[j] / 6; if (l > .02) { const p = [TREE.x, groundH(TREE.x, TREE.z) + 9, TREE.z], far = sat((V.dist(p, e) - 16) / 50); spr(p, 23, .42 * l * far, .22 * l * far, .08 * l * far, 0, 10); spr([TREE.x, p[1] + 13, TREE.z], 5, .9 * l, .55 * l, .2 * l, 0, 10); } }
  { const a = BEAM.ang(play || G.mode === 'end' ? N.t : t), k = .07; for (let i = 0; i < 22; i++) { const u = 2 + i / 21 * (BEAM.len + 18), z = .3 + u * .0865; spr([LIGHTHOUSE.x + Math.cos(a) * u, BEAM.y, LIGHTHOUSE.z - Math.sin(a) * u], 1.0 + z * 1.7, k * (1.05 - i / 24), k * .72 * (1.05 - i / 24), k * .34 * (1.05 - i / 24), 0, 10); } }
  if (N && play) {
    // a gold star over every house still to do, with a column of light above the chimney
    for (const H of HOUSES) { if (N.done[H.i]) continue; const aim = H.i === N.target, y = H.my + 5.2 + Math.sin(t * 1.5 + H.i) * .5, near = sat((V.dist([H.mx, H.my, H.mz], e) - 9) / 32), z = R.pop > 1.6 ? 1 : sat(R.pop - .6), k = (aim ? 1.2 : .8) * z * (1 + .5 * G.S); M4.trs(_T, H.mx, y, H.mz, t * .9 + H.i, 0, 0, k); putMesh(D, M.star, _T); spr([H.mx, y, H.mz], (aim ? 9 : 5.5) * (1 + .4 * G.S), .55 * z * near, .30 * z * near, .09 * z * near, 0, 10);
      const pk = (.10 + .24 * G.S) * (aim ? 1.9 : 1) * z * near; spr([H.mx, H.my + 22, H.mz], 2.0, pk, pk * .62, pk * .24, 0, 16, PI / 2, 11); spr([H.mx, H.my + .8, H.mz], 4.5, .5 * z * near, .24 * z * near, .06 * z * near, 0, 0);
      for (let j = 0; j < 3; j++) { const q = (t * .22 + j / 3 + H.i * .13) % 1; spr([H.mx + Math.sin(q * 5 + H.i) * .7, H.my + q * 5, H.mz], .42, 1.0 * (1 - q) * z * near, .55 * (1 - q) * z * near, .16 * (1 - q) * z * near, 0, 0); } }
  }
  let s; if (G.mode === 'card') { const a = t * .12, r = 92; s = { p: [Math.sin(a) * r, 34 + Math.sin(t * .4) * 4, Math.cos(a) * r], h: a + PI / 2, pitch: Math.cos(t * .4) * .05, bank: -.2, v: 22, presents: 6, wave: 0, lead: -.3 }; }
  else if (G.cut) s = { ...G.fly, v: 22, presents: 6, wave: .5 + .5 * Math.sin(t), lead: 0 }; else s = { p: N.p, h: N.h, pitch: N.pitch, bank: N.bank + (play ? V.dot(windOf(N), R.right) * .4 + Math.sin(t * 5.3) * .07 * G.S : 0), v: N.v, presents: 6, wave: G.wave, lead: G.lead };
  s.t = t; const seen = !(play && N.safe > 0 && Math.sin(t * 40) > .3); if (seen) drawSleigh(s);
  { const f = [Math.sin(s.h), 0, Math.cos(s.h)], on = G.mode !== 'card'; R.nose = [s.p[0] + f[0] * 32, s.p[1] - 12, s.p[2] + f[2] * 32]; R.noseA = on ? G.S * 1.3 : 0; spr(NOSE, 1.0 + 2.2 * G.S, .85, .12, .05, 0, 0);     // Rudolph's nose: a glow, and light on the snow ahead
    // stardust: it falls off the runners and hangs in the air behind the sleigh
    if (!CALM) { G.dustT = (G.dustT || 0) + dt * 46; while (G.dustT > 1) { G.dustT--; if (DUST.length < 150) { const sd = rnd() < .5 ? -1 : 1, bk = rr(1.5, 4.5); DUST.push({ p: [s.p[0] - f[0] * bk + f[2] * sd * rr(.4, 1.3), s.p[1] + rr(-.5, .5), s.p[2] - f[2] * bk - f[0] * sd * rr(.4, 1.3)], v: [f[0] * s.v * .12 + rr(-.8, .8), rr(-1.3, .1), f[2] * s.v * .12 + rr(-.8, .8)], t: 0, T: rr(1.0, 2.6), s: rr(.10, .24), k: rr(0, 6) }); } } } }
  for (let i = DUST.length - 1; i >= 0; i--) { const q = DUST[i]; q.t += dt; if (q.t > q.T) { DUST[i] = DUST[DUST.length - 1]; DUST.pop(); continue; } for (let j = 0; j < 3; j++) q.p[j] += q.v[j] * dt; const u = q.t / q.T, k = Math.min(1, q.t * 5) * (1 - u) * (.65 + .35 * Math.sin(t * 13 + q.k)); spr(q.p, q.s * 2.4, .42 * k, .23 * k, .07 * k, 0, 0); spr(q.p, q.s * .42, 1.7 * k, 1.05 * k, .45 * k, 0, 1); }
  lanterns(dt); drawLife(dt); if (play) { whale(dt); }
  R.sprMark = R.sb.n;
  // ---- mist
  for (const q of MIST) { const x = q[0] + Math.sin(t * .021 + q[4] * 9) * 9, z = q[2] + Math.cos(t * .017 + q[4] * 7) * 9, d = Math.hypot(x - e[0], z - e[2]), k = sat((d - q[3] * .9) / 45) * .40, c = R.air || [.2, .3, .5]; if (k > .004) { const mw = Math.pow(Math.max(0, ((x - e[0]) * MOON_AT[0] + (z - e[2]) * MOON_AT[2]) / d), 3) * .5; spr([x, WATER + q[3] * .20, z], q[3] * .25, c[0] * (1.05 + mw), c[1] * (1.05 + mw), c[2] * (1.08 + mw), k * (.7 + .3 * q[4]), 7, 0, 4.6); }; }
  if (N && G.mode !== 'card') {
    for (const d of N.drops) { M4.trs(_T, d.p[0], d.p[1], d.p[2], d.t * 3, d.t * 4, 0, 1.4); putMesh(D, M['gift' + d.c], _T); spr(d.p, 2.6, .7, .38, .12, 0, 0); }
    if (play) {
      // the drop marker: a ring of light where a present would land; gold round the chimney when it would go in
      if (R.pop > 1.4) { const on = G.lock >= 0, H = on ? HOUSES[G.lock] : null, q = on ? [H.mx, H.my + .9, H.mz] : landPoint(N), sc = on ? 1.15 + Math.sin(t * 10) * .08 : .8, n = 8; if (!on) q[1] = Math.max(q[1], .8) + .5;
        for (let i = 0; i < n; i++) { M4.trs(_T, q[0], q[1], q[2], i / n * TAU + t * (on ? 1.8 : .4), 0, 0, sc); putMesh(D, M.ringBit, _T, on ? [3.0, 1.45, .32] : null); } if (on) spr(q, 10, .8, .42, .12, 0, 0);
        const T = on ? fallTo(N, H.my)[0] : Math.max(.3, Math.hypot(q[0] - N.p[0], q[2] - N.p[2]) / Math.max(1, flatV(N))), vy = Math.sin(N.pitch) * N.v * .6 - TUNE.DROP_V; for (let i = 2; i < 9; i++) { const u = i / 9; spr([lerp(N.p[0], q[0], u), N.p[1] - 1 + vy * u * T - .5 * TUNE.FALL * u * u * T * T, lerp(N.p[2], q[2], u)], .22 + u * .1, on ? 1.1 : .7, on ? .72 : .8, on ? .26 : 1, .7, 1); } }
    }
    for (const b of G.bits) { const k = b.s * Math.min(1, (b.T - b.t) * 3); M4.trs(_T, b.p[0], b.p[1], b.p[2], b.r[0] + b.r[2] * b.t, b.r[1] + b.r[3] * b.t, 0, k * 1.2); putMesh(D, M.bit, _T, b.c, 0); }
  }
  for (let i = 0; i < 7; i++) { const a = t * (.10 + i * .008) + i * 1.9, r = 60 + i * 22, x = Math.sin(a) * r + (i % 2 ? 40 : -50), z = Math.cos(a) * r, fl = Math.sin(t * 4 + i) * .5; M4.trs(_T, x, 20 + i * 4, z, a + PI / 2, 0, -.2, .9); putMesh(D, M.bird, _T); M4child(_U, _T, 0, .05, 0, 0, 0, fl); putMesh(D, M.wing, _U); M4child(_U, _T, 0, .05, 0, PI, 0, fl); putMesh(D, M.wing, _U); }
  // slow soft snow round the camera
  const md = (a, m) => ((a % m) + m) % m; for (const f of SNOW) { const x = md(f[0] + Math.sin(t * .5 + f[3]) * 1.6 - e[0], 60) - 30, y = md(f[1] - t * 1.5 - e[1], 40) - 20, z = md(f[2] + Math.cos(t * .4 + f[3]) * 1.2 - e[2], 60) - 30, d = Math.hypot(x, y, z); if (d < 4 || (x * R.fwd[0] + y * R.fwd[1] + z * R.fwd[2]) < 2) continue; const k = sat((d - 4) / 5) * sat((30 - d) / 8); spr([e[0] + x, e[1] + y, e[2] + z], .07 + .05 * Math.sin(f[3] * 7) ** 2, .75, .85, 1, .75 * k, 1); }
  // a lit house: smoke from the chimney, children waving, a fire that flickers
  for (const H of HOUSES) { const l = LIT[H.i]; if (l < .5) continue; const pu = PU[H.i], c = R.air || [.3, .4, .6];
    for (let j = 0; j < 6; j++) { const q = (t * .09 + j / 6 + H.i * .17) % 1, k = sat(q * 6) * (1 - q) * l * sat(V.dist([H.mx, H.my, H.mz], e) / 16 - .4); spr([H.mx + q * 7 + Math.sin(q * 5 + H.i) * .9, H.my + .4 + q * 13, H.mz + q * 2], .8 + q * 3.4, c[0] * 1.5 + .45 * (1 - q) * .4, c[1] * 1.5 + .2 * (1 - q) * .4, c[2] * 1.5, .34 * k, 4); }
    if (pu > .8 && POPS[H.i] === 'bonfire') { const sp = popSpot(H), f = .8 + .2 * Math.sin(t * 17 + H.i) * Math.sin(t * 11), y = snowH(sp.x, sp.z); spr([sp.x, y + 2.6, sp.z], 9 * f, .9, .38, .10, 0, 0); for (let j = 0; j < 8; j++) { const q = (t * .5 + j / 8) % 1; spr([sp.x + Math.sin(j * 2.4 + q * 4) * (.5 + q), y + 2.5 + q * 6, sp.z + Math.cos(j * 2.4 + q * 3) * (.5 + q)], .22, 1.6 * (1 - q), .7 * (1 - q), .2 * (1 - q), 0, 1); } } }
  for (const w of POPW) if (PU[w.i] > .85) for (const [j, x0, z0, sh, dir] of [[0, -.95, .05, 2.35, -1], [1, 1.6, .3, 2.0, 1]]) { const a = w.ry, ca = Math.cos(a), sa = Math.sin(a), q = G.t * 6 + j * 2 + w.i; M4.trs(_T, w.p[0] + x0 * 1.7 * ca + z0 * sa, w.p[1] + sh, w.p[2] - x0 * 1.7 * sa + z0 * ca, a + (dir > 0 ? 0 : PI), 0, .9 + Math.sin(q) * .4, 1.3); putMesh(D, M.wave, _T, null, 0); }
  if (play) {
    if (G.S > .02) blizzard(N, e, t);
    if (N.skim && !CALM) for (let i = 0; i < 26; i++) { const q = (t * 1.9 + i * .117) % 1, side = i % 2 ? 1 : -1, f = [Math.sin(N.h), 0, Math.cos(N.h)], rx = [Math.cos(N.h), 0, -Math.sin(N.h)], d = 2 + q * 13;
      spr([N.p[0] - f[0] * d + rx[0] * side * (1.2 + q * 3.8), .7 + Math.sin(q * PI) * (1.6 + (i % 3) * .8), N.p[2] - f[2] * d + rx[2] * side * (1.2 + q * 3.8)], .8 + q * 1.7, .55, .72, .95, .42 * (1 - q), 4); } }
}
// the storm: heavy snow driving past and sheets of it blowing through
function blizzard(N, e, t) {
  const S = G.S, wx = G.wx, at = (z, x, y) => V.add(V.add(V.mad(e, R.fwd, z), V.mul(R.right, x)), V.mul(R.up, y)), c = R.air || [.3, .4, .6];
  if (G.bolt > .02) { const k = G.bolt * S; spr(at(340, G.boltX * 300, 70), 150, .30 * k, .36 * k, .60 * k, 0, 10); spr(at(330, G.boltX * 300 + 30, 50), 60, .5 * k, .55 * k, .8 * k, 0, 10); }
  if (CALM) return;
  const n = Math.round(900 * S);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, r = 1.8 + (i * 7 % 23) * 1.35, q = (t * (.62 + (i % 5) * .08) + i * .377) % 1, z = lerp(46, 3, q), x = Math.cos(a) * r + (q - .5) * wx * 40, y = Math.sin(a) * r * .8 - (q - .5) * 6, fade = S * Math.min(1, Math.sin(q * PI) * 1.3);
    if (i % 5 < 2) { const vx = Math.cos(a) * r / z * 7 + wx * 14, vy = Math.sin(a) * r * .8 / z * 7 - 3; spr(at(z, x, y), .07 + .03 * q, .62, .72, .95, fade * .55, 6, Math.atan2(vy, vx), 4 + 8 * q); }
    else spr(at(z, x, y), .09 + .15 * q * q, .70, .80, 1, fade * .85, 1);
  }
  for (let i = 0; i < 14; i++) { const q = (t * (.24 + (i % 3) * .05) + i * .291) % 1, z = lerp(75, 14, q), sd = (i * 5 % 14) / 13 * 2 - 1; spr(at(z, sd * 42 + (q - .5) * wx * 60, (i * 7 % 5 - 2) * 6 - 2), 7 + (i % 3) * 2, c[0] * 1.35, c[1] * 1.35, c[2] * 1.35, .42 * S * Math.sin(q * PI), 7, 0, 3); }
}
// ---- HUD
function hud(force) {
  const N = G.N; if (!N) return; setT('cntV', String(N.count)); setT('cntN', '/' + HOUSES.length); $('cnt').classList.toggle('ok', N.count === HOUSES.length);
  const sp = $('sp'), on = N.chain >= 1 && G.mode === 'play'; sp.classList.toggle('chain', on); if (on) { setT('chainV', 'Chain ×' + N.chain); $('chainF').style.transform = `scaleX(${sat(N.chainT / TUNE.CHAIN_TIME)})`; sp.classList.toggle('chainlow', N.chainT < 4); }
  $('drop').classList.toggle('lock', G.lock >= 0);
  // an arrow at the edge of the screen when the target is out of sight
  const a = $('arrow'); let q = null; if (N.target >= 0) { const H = HOUSES[N.target]; q = [H.mx, H.my + 4, H.mz]; }
  if (!q || G.mode !== 'play' || R.pop < 1.6) { a.classList.remove('on'); return; }
  const s = project(q), m = 46, w = R.W, h = R.H; if (s && s[0] > m && s[0] < w - m && s[1] > 40 && s[1] < h - 40) { a.classList.remove('on'); return; }
  const d = V.sub(q, R.eye); let x = V.dot(d, R.right), y = V.dot(d, R.up); const z = V.dot(d, R.fwd); if (z < 0) { y = Math.min(y, 0) - 2; x *= 3; } const l = Math.hypot(x, y) || 1, sx = x / l, sy = -y / l, mx = w / 2 - m, my = h / 2 - 120, r = Math.min(mx / Math.max(.001, Math.abs(sx)), my / Math.max(.001, Math.abs(sy)));
  a.classList.add('on'); a.style.transform = `translate(${w / 2 + sx * r}px,${h / 2 + sy * r}px)`; $('arrowI').style.transform = `rotate(${Math.atan2(sy, sx)}rad)`;
}
let last = 0; const FT = [], pace = new Pace(.6, .9, q => { R.scale = q; resize(); });
function frame(ts) {
  const raw = (ts - last) / 1000, dt = clamp(raw || 0, .001, .05); last = ts; if (raw < .5) { FT.push(raw); if (FT.length > 90) FT.shift(); }
  if (document.hidden) pace.skip(); else pace.tick(raw * 1000);   // slow phone: fewer pixels
  tick(dt); camera(dt); const env = weather(look(G.kShow), G.S, G.A, G.W); R.air = lin(env.fog); scene(dt);
  const f = G.mode === 'card' || G.cut ? [0, 0, 0] : V.mad(G.N.p, [Math.sin(G.N.h), 0, Math.cos(G.N.h)], 50); f[1] = 10; setShadow(f, env.dir); renderFrame(env, G.t);
  hud(); audioFly(G.N && G.mode !== 'card' ? G.N.v : 20, G.mode === 'play' || G.mode === 'end', G.N ? Math.max(0, -G.N.pitch) : 0, G.S, G.N && G.mode === 'play' ? G.N.gust : 0); musicTick(); requestAnimationFrame(frame);
}
window.stats = () => { const N = G.N, a = FT.slice().sort((x, y) => x - y)[FT.length >> 1] || 0; return { mode: G.mode, touch: IN.touch, x: G.in ? +G.in.x.toFixed(2) : 0, y: G.in ? +G.in.y.toFixed(2) : 0, audio: audioState(), route: routeState(), session: navigator.audioSession && navigator.audioSession.type, lock: G.lock, k: +G.k.toFixed(2),
  n: N && { p: N.p.map(v => +v.toFixed(1)), h: +N.h.toFixed(3), sx: N.sx, pitch: N.pitch, v: +N.v.toFixed(1), count: N.count, chain: N.chain, thrown: N.thrown, over: N.over, t: +N.t.toFixed(1), bumps: N.bumps, miss: N.miss, target: N.target, sky: +N.sky.toFixed(1), act: N.act, chainT: +N.chainT.toFixed(1), tricks: N.tricks, nt: N.nt }, storm: +(G.raw || 0).toFixed(2), eye: +ALIVE.eye.toFixed(2), whale: ALIVE.whaleN, lanterns: ALIVE.lan > 0, aurora: +G.A.toFixed(2), perf: { ms: +(a * 1000).toFixed(1), drawCalls: R.draws, tris: Math.round(R.tris), scale: R.scale } }; };
