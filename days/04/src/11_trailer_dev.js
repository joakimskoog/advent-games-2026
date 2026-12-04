// =====================================================================================
//  Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 12 s
//  in real time, with its own sound, and records itself: tab capture for the picture, the
//  game's audio graph for the sound, MediaRecorder for the file (tools/trailer.mjs drives it).
//  The radio that will not switch off, the lights failing, and a slow zoom on the family photo with him standing behind
//  them (he is not in it when the game starts: players should catch that). The carol more wrong in each shot; his laugh from the zoom on into the dark, and the title. Never the ending.
//  ?trailer=1&still=<shot>,<0..1> holds one frame of one shot, for framing (tools/trailer.mjs --stills).
// =====================================================================================
const TR = { i: -1, t0: 0, warp: .45, cry: false, ring: false, ember: 1, radioVol: null, hold: null, fired: null };
const trEase = u => u * u * (3 - 2 * u);
// a slow push from mark a to mark b, each [x, z, yaw degrees, pitch degrees]
const trPush = (a, b) => (s, dur) => { const e = trEase(clamp(s / dur, 0, 1)); return a.map((v, k) => lerp(v, b[k], e)); };
// the house at a point in the evening: everything before task done, lights and radio on, nothing pending
function trWorld(task, dead = true) {
  const secs = EV.ovenSecs; Object.assign(EV, makeEvening()); EV.ovenSecs = secs; if (task) evSkipTo(EV, task);
  Object.assign(SA, makeSanta()); Object.assign(CH, makeChase()); santaFixed = null;
  game.jolts.length = 0; game.dip = game.gutter = 0; game.chaseAt = 0;
  game.bulbT.length = 0; if (dead) for (let k = 1; k <= 7; k++) game.bulbT[k] = -9;   // dead already, or (false) sputtering out on camera
  Object.assign(S, { tree: true, lampL: true, lampK: true, lampH: true, radio: true, fire: true, fridge: true, clock: true, porch: true, hush: false, cry: false, ring: false });
  if (EV.stocking) { SA.clockStopped = SA.stutter = SA.prints = SA.slammed = SA.hands = true; S.clock = false; }
  TR.ember = EV.stocking ? .22 : 1; TR.cry = false; TR.dy = 0;
}
const trOnce = (k, cond, fn) => { if (cond && !TR.fired[k]) { TR.fired[k] = true; fn(); } };
function trKnock(n, loud, g) { SA.knockN = n; SA.knockLoud = loud; SA.knockG = g; santaEvents(['knock']); }

// the reel, about 12 s and five shots: the radio, the lights, the photo with him in it, and his laugh in the dark. Never the ending, and never
// him in the house: the trailer must not give the game away. The carol gets more wrong from shot to shot.
// (card: black, with a line of text; the camera stays where it was)
const trFlicker = () => { SA.black = BLACK_FLICKER + BLACK_DARK; Snd.flicker(); };
const TR_SHOTS = [
  // the radio on the sideboard, playing its music box carol by itself, already a little wrong
  { dur: 2.2, cam: trPush([3.85, 3.3, 180, -24], [3.85, 3.55, 180, -27]), set() { trWorld('note'); TR.dy = -.35; TR.warp = .55; TR.radioVol = .6; } },
  // the living room, the tree lit; the lamps stutter
  { dur: 1.5, cam: trPush([1.3, 4.45, 40, -2], [1.6, 4.2, 44, -1]), set() { trWorld('tree'); TR.warp = .72; },
    tick(s) { trOnce('dip', s > .6, () => { game.dip = .4; Snd.flicker(); }); } },
  // the hall: its light stuttering, the far end dark
  { dur: 1.4, cam: trPush([1.2, 5.8, 90, 0], [1.6, 5.8, 90, 0]), set() { trWorld('stocking'); TR.warp = .86; TR.radioVol = .45; },
    tick(s) { trOnce('flicker', s > .65, trFlicker); } },
  // a slow zoom on the family photo above the fireplace: he is in it, standing behind them (in the game he is not, at
  // first: players should catch that); halfway in he starts to laugh, then the lights flicker and go out and the radio dies
  { dur: 3.2, cam: trPush([2.5, 2.3, -90, 4], [1.3, 2.3, -90, 8]), set() { trWorld('stocking'); SA.eaten = true; S.clock = true; SA.stutter = false; TR.ember = 1; TR.warp = 1; TR.radioVol = .55; },
    tick(s) {
      trOnce('flicker', s > 2.3, trFlicker);
      trOnce('out', s > 2.3 + BLACK_FLICKER, () => { Object.assign(S, { tree: false, lampL: false, lampK: false, lampH: false, radio: false, fire: false }); TR.ember = 0; Snd.lightsOut(); Snd.radioDie(); });
      trOnce('laugh', s > 1.5, () => Snd.hoho(0, 1.2));   // ho... ho... hoooo, running on into the black
      if (s > 2.3 + BLACK_FLICKER) SA.black = BLACK_DARK;   // and they stay out
    } },
  // black, and silent but for his laugh: once more, closer, to the end; the title comes on its last long hoooo
  { card: '', dur: 3.9, set() {
      Object.assign(S, { fire: false, clock: false, oven: false, radio: false, fridge: false, hush: true, tree: false, lampL: false, lampK: false, lampH: false });
      TR.radioVol = .5;
    },
    tick(s) { trOnce('laugh', s > .9, () => Snd.hoho(0, 1.5)); trOnce('title', s > 2.1, () => trTitle('Santa Claws', 'Day 4', true)); } },
];
const TR_FADE_OUT = .35, TR_FADE_IN = .3;

// the overlay: a veil (black between shots) and the text on it
let trVeil, trText;
function trTitle(text, day = '', flicker = false) {
  trText.innerHTML = (day ? `<div style="font:500 3.2vmin/1 Georgia,serif;letter-spacing:.5em;color:#d9a35a;text-transform:uppercase;margin-bottom:2.2vmin">${day}</div>` : '') +
    `<div style="font:400 ${day ? 11 : 7}vmin/1.05 Georgia,'Times New Roman',serif;color:#f3ead8;letter-spacing:${day ? '.01em' : '.04em'};text-shadow:0 .5vmin 0 #5a0d10">${text}</div>`;
  trText.dataset.flicker = flicker ? '1' : ''; trText.dataset.at = game.t;
}
function trEnter(i) {
  const sh = TR_SHOTS[i]; TR.i = i; TR.t0 = game.t; TR.fired = {}; sh.end = false;
  if (sh.set) sh.set();
  // a card parks the camera where the next shot starts, so the cut is clean
  TR.cam = sh.cam || (TR_SHOTS.slice(i + 1).find(n => n.cam) || {}).cam; trText.innerHTML = ''; if (sh.card) trTitle(sh.card);
}
function trHook(t, dt) {
  const sh = TR_SHOTS[TR.i]; if (!sh) return;
  const s = TR.hold !== null ? TR.hold : t - TR.t0;
  if (sh.tick && TR.hold === null) sh.tick(s, dt);
  if (TR.cam) {
    const [x, z, yaw, pitch] = TR.cam(sh.card !== undefined ? 0 : s, sh.dur);
    P.x = x; P.z = z; P.yaw = (yaw + .35 * Math.sin(t * .63) + .2 * Math.sin(t * 1.7)) * PI / 180; P.pitch = (pitch + .25 * Math.sin(t * .51 + 1)) * PI / 180;
    P.bobX = P.roll = P.vx = P.vz = 0; P.bobY = TR.dy || 0;
  }
  // the lights failing (the game only runs this while you play)
  if (SA.black > 0) SA.black = Math.max(0, SA.black - dt);
  S.warp = TR.warp; S.cry = TR.cry; S.ring = TR.ring; game.ember = S.ember = TR.ember;
  // the veil: black on cards, a fade in at the start, a fade out at the very end
  const last = TR.i === TR_SHOTS.length - 1;
  trVeil.style.opacity = sh.card !== undefined ? 1 : TR.i === 0 ? 1 - clamp(s / TR_FADE_IN, 0, 1) : 0;
  if (last && s > sh.dur - TR_FADE_OUT) trText.style.opacity = clamp((sh.dur - s) / TR_FADE_OUT, 0, 1);
  else if (trText.dataset.at) {
    const u = t - +trText.dataset.at, k = sh.card !== undefined && !last ? clamp((sh.dur - s) / .35, 0, 1) : 1;
    const flick = trText.dataset.flicker && u < .55 ? (hash2(Math.floor(t * 18), 3, 9) > .45 ? 1 : .15) : 1;
    trText.style.opacity = clamp(u / .2, 0, 1) * k * flick;
  }
  if (TR.hold === null && (s >= sh.dur || sh.end)) { if (TR.i + 1 < TR_SHOTS.length) trEnter(TR.i + 1); else TR.done(); }
}

function setupTrailer() {
  for (const id of ['toast', 'task', 'prompt', 'act', 'run', 'dot', 'touch', 'hint', 'coachWalk', 'coachLook', 'coachUse', 'hud', 'note', 'pause', 'cut', 'end']) { const el = $(id); if (el) el.style.display = 'none'; }
  $('card').classList.add('hide');
  trVeil = document.createElement('div'); trVeil.style.cssText = 'position:fixed;inset:0;z-index:20;background:#000;opacity:1;pointer-events:none';
  trText = document.createElement('div'); trText.style.cssText = 'position:fixed;inset:0;z-index:21;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;pointer-events:none;opacity:0;padding:0 6vmin';
  document.body.append(trVeil, trText);
  game.mode = 'trailer'; IN.enabled = false;
  // the carol as the trailer's music: heard the same in every room (the payoff turns this off: there it is the radio again)
  const place = Snd.place;
  Snd.place = function (bus, x, z, room, vol, ref, L, now) {
    if (bus === this.bus.radio && TR.radioVol !== null) { bus.g.gain.setTargetAtTime(vol > 0 ? TR.radioVol : 0, now, .15); if (bus.p) bus.p.pan.setTargetAtTime(0, now, .1); return; }
    return place.call(this, bus, x, z, room, vol, ref, L, now);
  };
  game.hook = trHook;
  const still = params.get('still');
  if (still) {   // one frame of one shot, for framing
    const [i, u] = still.split(',').map(Number); trEnter(i); const sh = TR_SHOTS[i];
    for (let k = 0, s = 0; k < 120 && sh.tick; k++, s += 1 / 60) { TR.hold = null; TR.t0 = game.t - s; sh.tick(s, 1 / 60); if (s >= u * sh.dur) break; }
    TR.hold = u * sh.dur; window.trailerReady = true; return;
  }
  const btn = document.createElement('button');
  btn.textContent = '● Record trailer';
  btn.style.cssText = 'position:fixed;z-index:22;left:50%;top:50%;transform:translate(-50%,-50%);font:600 italic 28px Georgia,serif;color:#fbf6ea;background:#8a1418;border:0;border-radius:999px;padding:.4em 1.2em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); document.body.style.cursor = 'none';
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers, through a limiter so the knocks and the scream never clip
    const c = Snd.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();
    lift.gain.value = 1.6; lim.threshold.value = -7; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12;
    Snd.out.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), parts = [];
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop());
      const name = `trailer_${innerWidth > innerHeight ? '16x9_1080p' : 'square_1080'}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, secs: +(game.t - TR.start).toFixed(2) };
    };
    // visit every shot once behind the veil so first-draw stalls never land in the take
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    game.hook = null;
    for (let i = 0; i < TR_SHOTS.length; i++) if (TR_SHOTS[i].cam) { trEnter(i); for (const u of [0, .5, 1]) { trHook(game.t, 0); TR.hold = u * TR_SHOTS[i].dur; trHook(game.t, 0); await frames(6); } TR.hold = null; }
    trVeil.style.opacity = 1; trText.style.opacity = 0;
    Object.assign(CH, makeChase()); S.hush = true; await frames(30);
    TR.done = () => { game.hook = null; setTimeout(() => rec.stop(), 100); };
    rec.start(); await frames(10);
    TR.start = game.t; trEnter(0); game.hook = trHook;
  };
}
if (DEV && params.get('trailer') === '1') setupTrailer();
