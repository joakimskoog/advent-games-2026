// =====================================================================================
//  Main: cards, the frame loop, light, characters, your mittens, being caught, the ending.
// =====================================================================================
const $ = id => document.getElementById(id), params = new URLSearchParams(DEV ? location.search : '');
let S, mode = 'card', modeT = 0, T0 = 0, last = 0, acc = 0, houseF, nights = 0, house, panes, roof, fk, beamM, del = {}, frames = [], slow = 0, bob = 0, sway = [0, 0], lift = 0, reach = 0, turnV = 0, dogUp = 0, gUp = 0, wake = 0, kUp = 0, lampK = 0, camEnd = null, seed = +(params.get('seed') || 0);
const lights = LIGHTS.map(l => ({ ...l, p: l.p.slice(), on: 1, k: 1 })), LI = Object.fromEntries(lights.map(l => [l.id, l]));
const MOON_D = (v => { const l = Math.hypot(...v); return v.map(q => q / l); })([-.62, -.62, -.74]);
const scene = { lights, sky: [.03, .045, .12], fade: 0, exp: 1.5, t: 0, alarm: 0, moonD: MOON_D, moonC: [.95, 1.25, 2.1], torchP: [0, 0, 0], torchD: [0, 0, -1], torchC: [0, 0, 0], grp: new Float32Array(24), amb: new Float32Array([.10, .06, .085, .065, .06, .115, .062, .058, .105, .075, .07, .135, .07, .06, .1, .2, .25, .48]) };
const cam = { x: 1, y: 1.5, z: 6.7, yaw: PI / 2, pitch: 0, roll: 0, zoom: 1 };
const card = html => { $('patch').innerHTML = html; $('card').classList.add('on'); const b = $('patch').querySelector('.go'); if (b && !IN.touch) b.focus({ preventScroll: true }); };
const KEYS = `<div class="keys d"><b>W A S D</b><span>walk, with the mouse to look</span><b>Arrow keys</b><span>walk and turn, without a mouse</span><b>Hold Shift</b><span>tiptoe (C switches it on and off)</span><b>Hold E</b><span>deliver</span></div><div class="keys m"><b>Left thumb</b><span>walk</span><b>Right thumb</b><span>look around</span><b>Tiptoe</b><span>switches tiptoe on and off</span><b>Hold</b><span>deliver</span></div>`;
function startCard() { card(`<div class="day">Day 23</div><h1>Not a Creature Was Stirring</h1><p>You're Santa, and everyone is asleep. Fill four stockings, leave the big present under the tree, and get back up the chimney before the alarm rings. Don't wake anyone, and don't be seen. They left you cookies and milk by the window: a bonus, if you dare.</p>${KEYS}<p style="font-size:14.5px">One house, about 3 minutes. Best with sound.</p><button class="go">Down the chimney</button>`); }
function setMode(m) { mode = m; modeT = 0; IN.on = m === 'play'; document.body.classList.toggle('play', m === 'play'); if (m !== 'play') { IN.clear(); if (document.exitPointerLock && IN.locked) { IN.locked = false; document.exitPointerLock(); } } }
function begin() {
  Snd.unlock(); $('card').classList.remove('on'); if (document.activeElement) document.activeElement.blur(); nights++; S = newNight(seed || (Date.now() % 1e6) + nights); acc = 0; wake = dogUp = gUp = kUp = lampK = 0; camEnd = null; Hud.rips = []; Hud.toastT = 0; IN.setTip(false); lights.forEach(l => { l.on = 1; }); LI.wake.gain = 0; cam.zoom = 1; cam.roll = 0;
  setMode('play'); IN.lock($('gl')); scene.fade = 0; if (nights === 1) setTimeout(() => { if (mode === 'play') Hud.say('start', 'The bar shows your noise. If it reaches a face, that sleeper hears you.', 7); }, 2200);
}
function pause() { if (mode !== 'play') return; setMode('pause'); card(`<h1>Shh. Paused.</h1>${KEYS}<button class="go">Tiptoe on</button>`); }
function resume() { Snd.unlock(); $('card').classList.remove('on'); setMode('play'); IN.lock($('gl')); }
const WHO = { dog: ['Woof!', 'The dog heard'], dad: ["Who's there?", 'Dad heard'], kid: ['Santa!', 'Elsa saw you in her torch light.'], dawn: ['Rrring!', 'Six o’clock. The alarm woke the whole house.'] };
const TIPS = {
  step: 'Walking carries about four metres. Hold Shift to tiptoe near a sleeper.', creak: 'Loose boards are pale, crooked and have shiny nails. Step round them.', toy: 'Yellow ducks squeak. Step round them.', deliver: 'Rustling makes a little noise too. Let them settle, then go on.', snack: 'Cookies crunch. Eat when nobody is near.',
  kid: 'Slippers and humming mean Elsa is up. Get out of her line of sight, or stand dead still by the tree: she takes you for a decoration.', dawn: 'Walk where nobody can hear you, and save the tiptoeing for the sleepers.',
};
function caughtCard() { const o = S.out, w = WHO[o.who], tip = TIPS[o.who === 'kid' || o.who === 'dawn' ? o.who : o.why].replace('Hold Shift to tiptoe', IN.touch ? 'Switch on Tiptoe' : 'Hold Shift to tiptoe'); const left = SPOTS.length - S.count; card(`<div class="day">${left ? `${S.count} of 5 delivered` : 'All 5 delivered, so close!'}</div><h1 class="big">${w[0]}</h1><p>${o.who === 'dog' || o.who === 'dad' ? `${w[1]} ${WHY[o.why]}.` : w[1]}</p><p class="tip">${tip}</p><button class="go">Try again</button>`); }
function winCard() { const s = stars(S), row = (y, t) => `<div class="${y ? 'y' : ''}"><i>★</i>${t}</div>`; card(`<div class="day">Up the chimney at ${nightClock(S)}</div><h1 class="big">Not a creature stirred</h1><div class="stars">${row(1, 'Every present delivered')}${row(s.quiet, s.quiet ? 'Nobody so much as turned over' : 'Someone nearly woke')}${row(s.snack, s.snack ? 'Bonus: cookie and milk, all gone' : `Bonus for next time: ${S.snack ? 'drink the milk' : S.milk ? 'eat a cookie' : 'the cookies and milk'} by the window`)}</div><p>One house done. There's a whole world left to do tomorrow.</p><button class="go">Do it again</button>`); }

function events() {
  for (const e of S.ev) {
    const K = S.kid; switch (e.k) {
      case 'step': Snd.step(e.tip, e.rug); break;
      case 'creak': Snd.creak(e.tip); Hud.rip(S.P.x + Math.sin(S.P.yaw) * .9, .5, S.P.z - Math.cos(S.P.yaw) * .9, e.tip ? 'creak' : 'CREAK!', '#ffb27a', e.tip ? .8 : 1.2, 1); break;
      case 'toy': Snd.toy(e.tip); Hud.rip(S.P.x + Math.sin(S.P.yaw) * .9, .5, S.P.z - Math.cos(S.P.yaw) * .9, e.tip ? 'squeak' : 'SQUEAK!', '#ffe07a', e.tip ? .8 : 1.2, 1); break;
      case 'rustle': if (e.id === 'snack') Snd.crunch(); else if (e.id === 'milk') Snd.gulp(); else Snd.rustle(); break;
      case 'deliver': Snd.chime(S.count); { const left = e.left; Hud.say(null, left ? `${SPOTS.find(s => s.id === e.id).name}: done. ${left} to go.` : S.snack && S.milk ? 'All delivered! Back to the fireplace and up the chimney.' : 'All delivered! Go up the chimney whenever you like. The cookies and milk are only a bonus.', left ? 3.2 : 6); } break;
      case 'snack': Snd.chime(-2); Hud.say(null, S.milk ? 'Mm. Ginger. Bonus star!' : 'Mm. Ginger. Now the milk?', 2.4); break;
      case 'milk': Snd.chime(-2); Hud.say(null, S.snack ? 'Aah. Bonus star!' : 'Aah. That wants a cookie.', 2.4); break;
      case 'snore': Snd.snore(); Hud.rip(DAD_AT.x - .1, 1.25, DAD_AT.z, 'Zzzz', '#cfe0ff', 1.15, 1.9, 7.5); if (Math.hypot(S.P.x - 8, S.P.z - 7.4) < 2) Hud.say('snore', 'Mum has earplugs, but Dad can hear you. Cross the loose boards while he snores.', 7); break;
      case 'pat': Snd.pat(e.x, e.z); Hud.rip(e.x, .35, e.z, 'pat', '#ffd2dc', .85, .7, 6.5); break;
      // Elsa: restless, lamp and yawn, feet on the floor and torch; then back to bed
      case 'restless': Snd.toss(e.n); Hud.rip(K.x, 1.15, K.z, e.n ? 'creak, rustle' : 'Mmm… Santa…', '#ffd2dc', 1, 2.2, 20); Hud.say('kid', "Elsa is tossing and turning. When her lamp goes on, she's getting up: find a place to hide!", 6.5); break;
      case 'yawn': Snd.yawn(); Hud.rip(K.x, 1.2, K.z, 'Yaaawn', '#ffd2dc', 1.1, 2, 20); break;
      case 'lamp': Snd.lamp(e.on); if (e.on) Hud.rip(11.2, 1.75, .3, 'click', '#ffe9ad', 1, 1, 20); break;
      case 'say': { const L = { santa: 'Is Santa here yet?', thirsty: "I'm thirsty…", bed: 'Back to bed…' }; Snd.say(e.what, K.x, K.z); Hud.rip(K.x, 1.45, K.z, L[e.what], '#ffe9ad', 1.1, 2.6, 20); if (e.what === 'thirsty') Hud.say('thirsty', "Elsa is thirsty: she's off to the kitchen.", 4.5); else if (e.what === 'santa') Hud.say('santa', "She's off to look by the tree.", 4.5); break; }
      case 'feet': Snd.feet(); Hud.rip(K.x, .4, K.z, 'thump', '#ffd2dc', 1.1, 1, 20); break;
      case 'settle': Snd.settle(); Hud.rip(K.x, 1.15, K.z, 'zzz…', '#cfe0ff', 1, 1.8, 20); break;
      case 'sigh': Snd.sigh(); Hud.rip(K.x, 1.15, K.z, 'Aaah… zzz', '#cfe0ff', 1, 2.2, 20); Hud.say('asleep', 'Lamp out: Elsa is back in bed. For now.', 4.5); break;
      case 'torch': Snd.click(K.x, K.z); if (e.on) Hud.rip(K.x, 1.2, K.z, 'click', '#ffe9ad', 1, 1, 12); if (e.on) Hud.say('torch', 'Keep out of the torch light, or stand dead still by the tree.', 6); break;
      case 'huh': Snd.voice('huh', K.x, K.z); Hud.rip(K.x, 1.5, K.z, 'Santa?', '#ffe07a', 1.1, 1.3, 14); break;
      case 'what': Snd.voice('what', K.x, K.z); Hud.rip(K.x, 1.4, K.z, "What's that?", '#ffe07a', 1, 1.8, 14); break;
      case 'stir': if (e.who === 'dog') Snd.whine(); else if (e.who === 'dad') { Snd.grunt(); Hud.rip(DAD_AT.x, 1.3, DAD_AT.z, 'Hrm?', '#cfe0ff', 1, 1.2, 9); } else { Snd.huh(); Hud.rip(K.x, 1.2, K.z, 'Huh?', '#ffe07a', 1.1, 1.6, 20); Hud.say('stir', 'Elsa half woke. Freeze, and she goes back to sleep.', 4.5); } break;
      case 'caught': { setMode('caught'); Snd.sting(); const w = e.who; if (w === 'dog') Snd.bark(); else if (w === 'dad') Snd.harrumph(); else if (w === 'kid') Snd.voice('santa', K.x, K.z); else Snd.alarm(); const A = w === 'dog' ? [DOG_AT.x, .75, DOG_AT.z] : w === 'kid' ? [K.x, 1.45, K.z] : w === 'dad' ? [DAD_AT.x, 1.55, DAD_AT.z] : [11.6, 1, 5.75]; camEnd = A; Hud.rip(A[0], A[1] + .1, A[2], WHO[w][0], '#ffe07a', 1.7, 2.4, 30); break; }
      case 'win': setMode('win'); Snd.fanfare(); break;
    }
  }
  S.ev.length = 0;
}
// contextual first-time hints
function hints() {
  const P = S.P; if (Hud.toastT > 0 || S.t < 9) return; const fx = Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  if (Math.hypot(P.x - DOG_AT.x, P.z - DOG_AT.z) < 3.2 && P.z < 4.4) Hud.say('dog', 'The dog sleeps lightly. Tiptoe, and mind the ducks.');
  for (const b of BOARDS) { const x = (b.x0 + b.x1) / 2 - P.x, z = (b.z0 + b.z1) / 2 - P.z, d = Math.hypot(x, z); if (d < 1.7 && (x * fx + z * fz) / d > .7) Hud.say('board', 'Pale, crooked boards with shiny nails creak. Step round them.'); }
}
function update(dt, t) {
  modeT += dt; if (mode === 'play') {
    const I = IN.read(), [lx, ly] = IN.takeLook(), P = S.P; turnV = damp(turnV, clamp(I.turn + (I.edge || 0), -1, 1) * 2.1, 12, dt); P.yaw = angNorm(P.yaw + lx + turnV * dt); P.pitch = clamp(P.pitch - ly, -1.25, 1.1); if (I.turn || (IN.k.ArrowUp && !lx)) P.pitch = damp(P.pitch, -.1, 1.5, dt);
    acc = Math.min(acc + dt, .1); const go = S.t < 1.3 ? { mx: 0, my: 0, tip: false, act: false } : I; while (acc >= 1 / 60 && !S.out) { step(S, go, 1 / 60); acc -= 1 / 60; } events(); if (mode === 'play') hints(); cam.roll = 0;
  } else if (mode === 'caught') { const P = S.P, A = camEnd, yaw = Math.atan2(A[0] - P.x, -(A[2] - P.z)), d = Math.hypot(A[0] - P.x, A[2] - P.z); P.yaw += angNorm(yaw - P.yaw) * (1 - Math.exp(-7 * dt)); P.pitch = damp(P.pitch, Math.atan2(A[1] - 1.5, d), 7, dt); cam.zoom = damp(cam.zoom, clamp(1.5 / Math.max(d, 1.2), .42, 1), 3, dt); wake = damp(wake, 1, 5, dt); if (modeT > 2.1 && !$('card').classList.contains('on')) caughtCard(); }
  else if (mode === 'win' && modeT > 9.4 && !$('card').classList.contains('on')) winCard();
  Snd.update(S.P, S, mode, t);
}
// ---- the take-off: a run along the ridge, then up in a curve across the moon
const teamX = u => { const v = Math.max(0, u - 1.5); return 5.4 + (v < 2.8 ? 1.6 * v * v : 12.54 + (v - 2.8) * 8.96); };
const trail = x => { const h = Math.max(0, x - 10.5), k = Math.max(0, x - 12); return [x, ROOF_Y + 2.05 + h * h * .0232, 4.5 - k * k * .037]; };
let hoofT = 0, lifted = 0;
function drawTeam(u, t) {
  const X = teamX(u), run = sat((u - 1.5) * 2), ph = X * 2.4; if (u < .3) lifted = 0; if (u > 1.2 && !lifted) { lifted = 1; Snd.lift(); } if (run && X < 12 && t > hoofT) { hoofT = t + .09; Snd.hoof(.6); }
  const at = (m, x, side, up, fwd, rx = 0) => { const a = trail(x - .05), b = trail(x + .05), yaw = Math.atan2(b[0] - a[0], -(b[2] - a[2])), tilt = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])), c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), g = up * -st + fwd * ct; M4.trs(m.model, a[0] + c * side + s * g, a[1] + up * ct + fwd * st, a[2] + s * side - c * g, -yaw, tilt + rx, 1); m.room = 5; G.draw(m); };
  at(fk.sleigh, X, 0, 0, 0); for (let i = 0; i < 4; i++) for (const q of [-.42, .42]) { const x = X + 1.8 + i * 1.15, p = ph + i * .9 + (q > 0 ? .7 : 0), air = sat((x - 10.5) / 3), y = -.02 - .18 * (1 - air) + Math.abs(Math.sin(p)) * .07 * run + Math.sin(t * 2.3 + i * 2 + q) * .008; at(i === 3 && q > 0 ? fk.rudolph : fk.deer, x, q, y, 0); for (const l of [-.1, .1]) for (const z of [-.24, .24]) at(fk.deerLeg, x, q + l, y + .62, -z, run * Math.sin(p + (z < 0 ? 0 : 2.4) + (l > 0 ? .5 : 0)) * .75 + (run ? 0 : (i + (q > 0) + (l > 0)) % 3 === 0 && z < 0 ? Math.max(0, Math.sin(t * 3 + i)) * .4 : 0)); }
}
const view = m => { const V = G.V; return [[V[0], V[4], V[8]], [V[1], V[5], V[9]], [-V[2], -V[6], -V[10]]]; };
// place a mesh in front of your eyes: right, up, forward metres, with a turn, tilt and roll
const _a = new Float32Array(16), _b = new Float32Array(16), _r = new Float32Array(16);
function held(m, r, u, f, yaw, tilt, roll = 0, s = 1) {
  const [R, U, F] = view(); _a.set([...R, 0, ...U, 0, -F[0], -F[1], -F[2], 0, cam.x, cam.y, cam.z, 1]); r *= cam.zoom; u *= cam.zoom; s *= lerp(1, cam.zoom, .8); M4.trs(_b, r, u, -f, yaw, tilt, s); const c = Math.cos(roll), q = Math.sin(roll); _r.set([c, q, 0, 0, -q, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); M4.mul(m.model, _a, _b); _b.set(m.model); M4.mul(m.model, _b, _r); m.room = mode === 'win' ? 5 : roomAt(S.P.x, S.P.z); G.draw(m);
}
const put = (m, x, y, z, ry = 0, rx = 0, s = 1) => { M4.trs(m.model, x, y, z, ry, rx, s); m.room = roomAt(x, z); return m; };
function render(dt, t) {
  const P = S.P, K = S.kid, g = scene.grp, win = mode === 'win' || mode === 'result', title = mode === 'card'; scene.t = t;
  // light
  const fl = .86 + .1 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + .08 * Math.sin(t * 13.7); LI.fire.k = fl; LI.fire.p[2] = 6.7 + Math.sin(t * 5.1) * .03; LI.stove.k = .9 + .1 * Math.sin(t * 5.7) * Math.sin(t * 2.3); for (let i = 0; i < 4; i++) g[GRP.treeA + i] = 1.1 + 1.5 * sstep(-.3, 1, Math.sin(t * 1.3 + i * 1.57)); LI.tree.k = .85 + .15 * Math.sin(t * 1.3);
  g[GRP.ember] = 1.5 * fl; g[GRP.star] = 1.9; g[GRP.night] = 1.8; g[GRP.lampG] = 1.1; g[GRP.stove] = 1.7 * LI.stove.k; g[GRP.shiny] = .5 + .5 * Math.max(0, Math.sin(t * 2.2)); g[GRP.moonlit] = .1; g[GRP.torch] = K.torch ? 5 : .1; g[GRP.roofwin] = 2.2; g[GRP.alarm] = .7; g[GRP.eye] = .5; g[GRP.sky] = .7;
  lampK = damp(lampK, K.st === 'bed' ? 0 : 1, 14, dt); LI.lampK.k = LI.spill.k = lampK; g[GRP.lampK] = .06 + 2 * lampK;
  LI.wake.gain = wake * 2.6; if (camEnd) { LI.wake.p[0] = camEnd[0] - .3; LI.wake.p[2] = camEnd[2] + .2; } LI.me.p = [P.x + Math.sin(P.yaw) * .1, 1.75, P.z - Math.cos(P.yaw) * .1];
  const danger = Math.max(S.dog.m, S.dad.m, K.seen); scene.alarm = mode === 'play' ? sat((danger - .3) * 1.3) * (.75 + .25 * Math.sin(t * 7)) : 0;
  // camera
  if (win) {
    const up = modeT < 1.1; if (up) { cam.x = damp(cam.x, .35, 4, dt); cam.z = damp(cam.z, 6.7, 4, dt); cam.y += dt * (.6 + modeT * 4); cam.pitch = damp(cam.pitch, 1.2, 4, dt); scene.fade = sat(1 - (modeT - .5) / .5); }
    else { const u = modeT - 1.1, e = sstep(0, 5, u); cam.x = 2.65 - e * .1; cam.y = ROOF_Y + 3.15 + e * 1.35; cam.z = 5.6 + e * 3.6; cam.yaw = lerp(G.aspect < 1 ? 1.25 : 1.5, G.aspect < 1 ? .62 : .9, e); cam.pitch = lerp(.02, -.2, e); cam.zoom = 1; { const [x, y, z] = trail(Math.min(38, teamX(u))), f = sstep(2.2, 3.6, u), dx = x - cam.x, dz = z - cam.z; cam.yaw = lerp(cam.yaw, Math.atan2(dx, -dz), f); cam.pitch = lerp(cam.pitch, Math.atan2(y + .8 - cam.y, Math.hypot(dx, dz)) - .03, f); cam.zoom = lerp(1, .62, sstep(3.6, 6.2, u)); } scene.fade = sat(u / .8); }
  } else if (title) { const a = t * .11; cam.x = 1.55 + Math.sin(a) * .25; cam.y = 1.35; cam.z = 5.65 + Math.cos(a * .8) * .15; cam.yaw = 2.03 + Math.sin(a * 1.3) * .1; cam.pitch = -.06; scene.fade = Math.min(1, scene.fade + dt * 1.2); }
  else {
    const sp = sat(P.speed / (P.tip ? TUNE.TIPTOE : TUNE.WALK)); bob += dt * (P.tip ? 5.4 : 7.0) * sp; const rise = mode === 'play' ? sstep(.1, 1.3, S.t) : 1; cam.x = P.x + Math.cos(P.yaw) * Math.sin(bob) * .02 * sp - (1 - rise) * .45; cam.z = P.z + Math.sin(P.yaw) * Math.sin(bob) * .02 * sp; cam.y = lerp(.62, 1.5 + lift * .05, rise) - Math.abs(Math.cos(bob)) * (P.tip ? .02 : .035) * sp; cam.yaw = P.yaw; cam.pitch = P.pitch; cam.roll = Math.sin(bob) * (P.tip ? .012 : .006) * sp; scene.fade = Math.min(1, scene.fade + dt * 1.4);
  }
  // people
  dogUp = damp(dogUp, S.dog.m > .35 || (mode === 'caught' && S.out.who === 'dog') ? 1 : 0, 9, dt); const gA = mode === 'caught' && S.out.who === 'dad' ? 1 : S.dad.m > .5 ? .28 : 0; gUp = damp(gUp, gA, 8, dt);
  const cast = [], hx = DOG_AT.x + .15, hz = DOG_AT.z - .16, dy = .24 + dogUp * .2 + Math.sin(t * 1.7) * .006 * (1 - dogUp), dyaw = lerp(-.5, -Math.atan2(P.x - hx, -(P.z - hz)), dogUp), dt2 = lerp(-.35, .1, dogUp); cast.push(put(fk.basket, DOG_AT.x, 0, DOG_AT.z), put(fk.dogHead, hx, dy, hz, dyaw, dt2)); const cs = Math.cos(dyaw), sn = Math.sin(dyaw);
  for (const [i, s] of [[0, -1], [1, 1]]) { const m = i ? fk.dogEar2 : fk.dogEar; put(m, hx + s * .1 * cs, dy + .17 + dogUp * .035, hz - s * .1 * sn, dyaw + (s < 0 ? PI : 0), dogUp * 2.4 * (s < 0 ? -1 : 1)); cast.push(m); } cast.push(put(dogUp > .3 ? fk.dogOpen : fk.dogShut, hx, dy, hz, dyaw, dt2));
  const br = S.dad.snoring ? 1 : 0, bre = Math.sin(clamp((S.dad.ph % TUNE.SNORE) / TUNE.SNORE, 0, 1) * PI); put(fk.gQuilt, 11.08, .57, 7); fk.gQuilt.model[5] = 1 + bre * .22; cast.push(fk.gQuilt); const gx = 11.43 - gUp * .2, gy = .86 + gUp * .5 + bre * .02, look = Math.atan2(P.x - gx, -(P.z - DAD_AT.z)), gr = [lerp(PI / 2, -look, gUp > .5 ? 1 : 0), lerp(1.05, 0, gUp > .5 ? sat(gUp * 1.6 - .5) : gUp * .5)]; void br; cast.push(put(fk.gHead, gx, gy, DAD_AT.z, gr[0], gr[1]), put(gUp > .15 ? fk.gOpen : fk.gShut, gx, gy, DAD_AT.z, gr[0], gr[1]), put(fk.mHead, 11.43, .86 + Math.sin(t * 1.3) * .006, 7.38, PI / 2, 1.05));
  if (gUp > .15) cast.push(put(fk.gBody, gx, gy, DAD_AT.z, -look));
  // Elsa: lying (turning over when restless or half awake), sitting up, then climbing out, and the same way back
  const kv = K.torch ? 0 : K.st === 'rise' ? K.tm : K.st === 'tuck' ? 2.9 - K.tm : 9, inBed = kv > 2.9, kp = kidPose(kv), out = !inBed; kUp = out ? 1 : damp(kUp, K.st === 'rise' ? 1 : 0, 3.6, dt);
  const toss = K.st === 'bed' && mode === 'play' ? Math.max(sat((K.m - .4) * 3), K.tm < TUNE.KID_RESTLESS ? .45 + .55 * Math.abs(Math.sin(K.tm * 2.1)) : 0) : 0, tw = Math.sin(t * 5.5) * toss; const quilt = inBed ? fk.kQuilt : fk.kFlat; put(quilt, 11.12, .51, .65, tw * .06); if (inBed) quilt.model[5] = 1 + toss * .5 + tw * .25; cast.push(quilt);
  if (inBed) { const e = kUp, hx2 = 11.38 - e * .3, hy = .72 + e * .34; cast.push(put(e > .6 ? fk.kHead : fk.kSleep, hx2, hy + Math.sin(t * 1.5) * .008, .65 + tw * .05, PI / 2 + tw * .5, lerp(1, 0, e))); if (e > .4) cast.push(put(fk.kSit, hx2, hy, .65, PI / 2)); }
  else if (!K.torch) { const y = -K.yaw, c = Math.cos(K.yaw), s = Math.sin(K.yaw), sw = kp.w > 0 && kp.w < 1 ? Math.sin(kp.w * PI * 2) * .5 : 0; cast.push(put(fk.kBody, K.x, kp.y, K.z, y)); for (const [m, q] of [[fk.kLeg, -1], [fk.kLeg2, 1]]) cast.push(put(m, K.x + c * q * .07, .37 + kp.y, K.z + s * q * .07, y, kp.leg + sw * q)); }
  scene.torchC[0] = 0; if (K.torch) {
    const wk = K.st === 'walk' && K.seen < .12 && mode === 'play', ph = K.dist / .42 * PI, by = wk ? Math.abs(Math.sin(ph)) * .02 : 0, y = -K.yaw, c = Math.cos(K.yaw), s = Math.sin(K.yaw), sw = wk ? Math.sin(ph) * .5 : 0; cast.push(put(fk.kBody, K.x, by, K.z, y)); for (const [m, q] of [[fk.kLeg, -1], [fk.kLeg2, 1]]) cast.push(put(m, K.x + c * q * .07, .37 + by, K.z + s * q * .07, y, sw * q));
    const fx = s, fz = -c, tx = K.x + c * .13 + fx * .5, tz = K.z + s * .13 + fz * .5; scene.torchP = [tx, .62 + by, tz]; const dy2 = K.seen > .05 && mode !== 'card' ? .28 : .06, l = Math.hypot(1, dy2); scene.torchD = [fx / l, dy2 / l, fz / l]; scene.torchC = [5.2, 4.5, 3.1];
    M4.persp(G.torch.P, .62, 1, .06, 9); M4.look(G.torch.V, scene.torchP, scene.torchD); M4.trs(beamM.model, tx, .62 + by, tz, y, Math.atan(dy2));
  } else scene.torchC = [0, 0, 0];
  // shadows: embers every frame, torch when lit
  if (!win) { M4.trs(fk.shadow.model, P.x, 0, P.z, -P.yaw); const near = cast; G.cast(G.fire, title ? near : [fk.shadow, ...near], G.fire0); if (K.torch) G.cast(G.torch, [house, ...near.filter(m => m !== fk.kBody && m !== fk.kLeg && m !== fk.kLeg2)]); }
  G.begin(cam, scene); if (win && modeT > 1.1) { G.draw(roof); drawTeam(modeT - 1.1, t); } else {
    G.draw(house); G.draw(panes); for (const m of cast) G.draw(m); for (const s of SPOTS) { const k = s.id + (S.done[s.id] ? 1 : 0); if (del[k]) G.draw(del[k]); } G.draw(del['snack' + (S.snack ? 1 : 0)]); { const h = mode === 'play' && !S.milk && spotHere(S); if (!(h && h.id === 'milk' && reach > .05)) G.draw(del['milk' + (S.milk ? 1 : 0)]); }   // in your hand, so not on the table
  }
  // halos: tree lights, lamps, the torch; a twinkle on what is still to do
  const gl = []; if (!(win && modeT > 1.1)) {
    for (const [x, y, z, q] of TREE_BULBS) { const k = g[GRP.treeA + q] * .11, c = [[1, .3, .2], [1, .75, .3], [.3, .9, .5], [.4, .6, 1]][q]; gl.push([x, y, z, .2, c[0] * k, c[1] * k, c[2] * k, 0]); } gl.push([TREE_AT.x, 2.1, TREE_AT.z, .7, .5, .36, .12, 0], [.45, .92, 8.5, .8, .3, .17, .06, 0], [7.25, 1.07, 5.5, .75, .32, .2, .08, 0], [8.15, 1.93, .28, .7, .3, .14, .17, 0], [11.2, 1.53, .3, 1.3, .6 * lampK, .4 * lampK, .17 * lampK, 0], [.35, .2, 6.7, .9, .34 * fl, .13 * fl, .03, 0], [.8, .46, .7, .6, .3, .1, .02, 0]);
    if (K.torch) { const away = -(scene.torchD[0] * (cam.x - scene.torchP[0]) + scene.torchD[2] * (cam.z - scene.torchP[2])) / Math.max(.3, Math.hypot(cam.x - scene.torchP[0], cam.z - scene.torchP[2])), f = .25 + 1.1 * sat(-away * 1.5 - .3); gl.push([...scene.torchP, .9, f, f * .85, f * .55, 0]); }
    G.glows(gl, scene.fade); if (mode === 'play') { const tw = []; const list = S.count === SPOTS.length ? [HOME] : SPOTS.filter(s => !S.done[s.id]); for (const s of list) { const d = Math.hypot(s.sx - P.x, s.sz - P.z), see = clearLine(P.x, P.z, s.x, s.z), k = (see ? .85 : .22) * (.7 + .3 * Math.sin(t * 3 + s.x)); tw.push([s.sx, s.sy + (s.id === 'home' ? 0 : .1), s.sz, see ? .22 : .3 + d * .02, 1 * k, .82 * k, .4 * k, 1]); } G.glows(tw, scene.fade, true); }
    if (K.torch) G.cone(beamM, cam, [.12 * scene.fade, .1 * scene.fade, .06 * scene.fade]);
  } else { for (let i = 0; i < 90; i++) { const a = hash2(i, 3, 8) * TAU, e = .12 + hash2(i, 4, 8) * 1.1, r = 45; gl.push([5 + Math.cos(a) * Math.cos(e) * r, ROOF_Y + Math.sin(e) * r, 4 + Math.sin(a) * Math.cos(e) * r, .5 + hash2(i, 5, 8) * .5, .5, .55, .75, i % 7 ? 0 : 1]); } gl.push([38, ROOF_Y + 19, -20, 9, .5, .52, .6, 0], [38, ROOF_Y + 19, -20, 5, 1, .98, .9, 0], (() => { const [x, y, z] = trail(teamX(modeT - 1.1) + 5.9); return [x, y + 1.15, z + .42, .5, .8, .16, .1, 0]; })());
    { const u = modeT - 1.1, X = teamX(u); for (let i = 0; i < 44; i++) { const x = X - 1 - i * .32 - hash2(i, 2, 5) * .3; if (x < 10) break; const [a, b, c] = trail(x), k = (1 - i / 44) * (.5 + .5 * Math.sin(t * 9 + i * 2.1)); gl.push([a, b + .3 + (hash2(i, 3, 5) - .5) * .7 - i * .012, c + (hash2(i, 4, 5) - .5) * .9, .16 + .12 * hash2(i, 5, 5), k, .78 * k, .36 * k, i % 3 ? 0 : 1]); } }
    for (let i = 0; i < 50; i++) { const f = (hash2(i, 6, 8) + t * (.05 + .05 * hash2(i, 7, 8))) % 1; gl.push([cam.x + (hash2(i, 8, 8) - .5) * 9 + Math.sin(t + i) * .2 + 2.5, ROOF_Y + 6 - f * 5, cam.z - 1 - hash2(i, 9, 8) * 6, .05, .6, .65, .8, 0]); } G.glows(gl, scene.fade); }
  // your hands, last, over everything
  if (mode === 'play' || mode === 'caught') {
    G.gl.clear(G.gl.DEPTH_BUFFER_BIT); G.gl.useProgram(G.main.p); const sp = sat(P.speed / (P.tip ? TUNE.TIPTOE : TUNE.WALK)), here = spotHere(S), nar = clamp(G.aspect * G.tanV / .75, .52, 1); lift = damp(lift, P.tip && mode === 'play' ? 1 : 0, 9, dt); reach = damp(reach, here && here.id !== 'home' && mode === 'play' ? 1 : 0, 8, dt); const up = mode === 'caught' ? sstep(.1, .4, modeT) : 0, sw = Math.sin(bob), ho = S.hold;
    const yb = -.33 * (G.tanV / .6) ** .6 - (1 - Math.min(1, S.t / 1.6)) * .3; for (const s of [-1, 1]) held(s > 0 ? fk.handR : fk.handL, s * (lerp(.27, .2, lift) - reach * .06 + up * .05) * nar, yb + lift * .1 + reach * .06 + up * .24 + s * sw * .018 * sp + Math.abs(sw) * .012 * sp, .56 + s * sw * lerp(.07, .035, lift) * sp + reach * (.05 + ho * .12), -s * (.12 + reach * .25), .15 + lift * .5 + up * .9 - reach * .1, s * (-.1 - lift * .15), .92);
    if (reach > .05) held(here && here.id === 'snack' ? fk.cookie : here && here.id === 'milk' ? fk.milk : fk.gift, 0, yb + .13 * reach + ho * .05 + .03 * Math.sin(t * 14) * (ho > 0 ? .3 : 0), .66 + ho * .16, .3 + ho * .4, .12, 0, .6 * reach);
  }
}
function frame(now) {
  requestAnimationFrame(frame); const t = now / 1000, dt = Math.min(.05, Math.max(.001, t - (last || t - .016))), raw = now - last * 1000; last = t; G.calls = 0; G.tris = 0; update(mode === 'pause' ? 0 : dt, t); if (mode !== 'pause') render(dt, t); Hud.draw(S, mode, dt, t);
  if (raw < 200) { frames.push(raw); if (frames.length > 120) frames.shift(); }
  if (mode === 'pause' || document.hidden) pace.skip(); else pace.tick(raw);
}
const pace = new Pace(.4, .82, q => { G.q = q; G.resize(innerWidth, innerHeight); });
function resize() { G.resize(innerWidth, innerHeight); Hud.resize(innerWidth, innerHeight); }
function boot() {
  G.init($('gl')); G.textures(makeTextures()); { const d = buildHouse(), o = []; house = G.mesh(d, 1.6); for (let i = 0; i < d.length; i += VSTRIDE * 3) if ((d[i] < 8 && d[i + 2] > 3.9) || d[i + 1] > CEIL + .05) for (let j = 0; j < VSTRIDE * 3; j++) o.push(d[i + j]); houseF = G.mesh(new Float32Array(o)); } panes = G.mesh(buildPanes()); roof = G.mesh(buildRoof()); const D = buildDeliveries(); for (const k in D) del[k] = G.mesh(D[k]); fk = {}; const F = buildFolk(); for (const k in F) fk[k] = G.mesh(F[k]); { const W = buildTeam(); for (const k in W) fk[k] = G.mesh(W[k]); } fk.kLeg2 = G.mesh(F.kLeg); fk.dogEar2 = G.mesh(F.dogEar); beamM = fk.beam;
  M4.look(G.moon.V, [6 - MOON_D[0] * 18, 1.3 - MOON_D[1] * 18, 4.5 - MOON_D[2] * 18], MOON_D); M4.ortho(G.moon.P, 8.2, 2, 34); G.cast(G.moon, [house]); M4.persp(G.fire.P, 2.1, 1, .12, 11); M4.look(G.fire.V, LIGHTS[0].p, [1, .1, 0]); G.fire0.P = G.fire.P; G.fire0.V = G.fire.V; G.cast(G.fire0, [houseF]);
  Hud.init($('hud')); IN.init($('gl')); S = newNight(1); resize(); addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
  const go = () => { if (mode === 'pause') resume(); else if (mode === 'card' || ((mode === 'caught' || mode === 'win') && $('card').classList.contains('on'))) begin(); }; $('patch').addEventListener('click', e => { if (e.target.closest('.go')) go(); }); IN.onKey = c => { if ((c === 'Enter' || c === 'Space') && $('card').classList.contains('on') && document.activeElement !== $('patch').querySelector('.go')) go(); if ((c === 'Escape' || c === 'KeyP') && mode === 'play') pause(); }; IN.onUnlock = () => pause(); IN.onBlur = () => pause(); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  for (const e of ['pointerdown', 'touchend', 'keydown']) addEventListener(e, () => { if (Snd.ctx || mode !== 'card') Snd.unlock(); }); G.gl.canvas.addEventListener('webglcontextlost', () => location.reload()); startCard(); requestAnimationFrame(frame);
}
window.stats = () => ({ mode, t: S.t, clock: nightClock(S), pos: { x: S.P.x, z: S.P.z }, yaw: S.P.yaw, tip: S.P.tip, noise: S.noise, done: Object.keys(S.done), count: S.count, out: S.out, kid: S.kid.st, dog: S.dog.m, dad: S.dad.m, seen: S.kid.seen, audio: Snd.ctx ? Snd.ctx.state : 'none', perf: { fps: frames.length ? 1000 / (frames.reduce((a, b) => a + b) / frames.length) : 0, drawCalls: G.calls, tris: Math.round(G.tris), canvas: [G.w, G.h], q: G.q } });
