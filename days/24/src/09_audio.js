// =====================================================================================
//  Sound: Web Audio synth, no files. Wind that rises with speed, harness bells in step with the reindeer,
//  a chime that climbs with the chain, paper thumps, and a music box playing "Ding Dong Merrily on High"
//  (a 16th-century dance tune) that gains a layer every couple of houses, from a few bells to the full band.
//  iPhone: unlock inside the first touch and take the media playback route (as days 1 to 22).
// =====================================================================================
const AU = { ctx: null, bus: null, mus: null, master: null, noise: null, route: null, routeErr: '', wind: null };
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + String.fromCharCode(128).repeat(8000)));
  a.loop = true; return a;
}
const playRoute = () => { if (AU.route && AU.route.paused) AU.route.play().catch(e => { AU.routeErr = e.name; }); };
function loopNoise(type, f, q, out) {
  const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out); s.start();
  return { f: fl, g };
}
function audioUnlock() {
  if (document.hidden || (AU.ctx && AU.ctx.state === 'running' && !(AU.route && AU.route.paused))) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!AU.ctx) {
    AU.route = playbackRoute();
    const ctx = AU.ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.connect(ctx.destination);
    const master = AU.master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp);
    const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5); }
    rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.16; rev.connect(wet); wet.connect(master);
    AU.bus = ctx.createGain(); AU.bus.connect(master); AU.bus.connect(rev);
    AU.mus = ctx.createGain(); AU.mus.gain.value = 0.36; const mf = AU.musF = ctx.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 16000; AU.mus.connect(mf); mf.connect(master); const mw = ctx.createGain(); mw.gain.value = 0.4; mf.connect(mw); mw.connect(rev);
    const nb = AU.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    AU.wind = loopNoise('bandpass', 420, 0.6, master); AU.air = loopNoise('highpass', 3800, 0.5, master);
  }
  playRoute();
  if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {});
  const s = AU.ctx.createBufferSource(); s.buffer = AU.ctx.createBuffer(1, 1, 22050); s.connect(AU.ctx.destination); s.start(0);
}
const audioState = () => AU.ctx ? AU.ctx.state : 'none';
const routeState = () => AU.route ? (AU.route.paused ? 'paused' : 'playing') + (AU.routeErr ? ' (' + AU.routeErr + ')' : '') : 'none';
const live = () => AU.ctx && AU.ctx.state === 'running';
document.addEventListener('visibilitychange', () => {
  if (!AU.ctx) return;
  if (document.hidden) { AU.ctx.suspend().catch(() => {}); if (AU.route) AU.route.pause(); }
  else { AU.ctx.resume().catch(() => {}); playRoute(); }
});
function audioFly(v, on, dive, storm = 0, gust = 0) {
  if (!live() || !AU.wind) return; const t = AU.ctx.currentTime, k = on ? 1 : 0, s = sat((v - 14) / 30);
  AU.wind.g.gain.setTargetAtTime(k * (.05 + s * s * .5 + storm * .24 + gust * .4), t, .15); AU.wind.f.frequency.setTargetAtTime(260 + s * 900 + storm * 160 + gust * 420, t, .15);
  AU.air.g.gain.setTargetAtTime(k * (s * s * .05 + dive * .02 + storm * .06 + gust * .07), t, .15); AU.musF.frequency.setTargetAtTime(16000 - storm * 14600, t, .4);   // the storm muffles the music
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(t, peak, a, d, out) { const g = AU.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out || AU.bus); return g; }
function osc(type, f0, f1, t, dur, out) { const o = AU.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); o.connect(out); o.start(t); o.stop(t + dur + 0.05); return o; }
function noise(t, dur, type, f0, f1, q, out) {
  const s = AU.ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = AU.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); f.Q.value = q;
  s.connect(f); f.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s;
}
function fmBell(f, vol, t, decay = 1.6, out) {
  const g = env(t, vol, 0.002, decay, out), car = AU.ctx.createOscillator(), mod = AU.ctx.createOscillator(), mg = AU.ctx.createGain();
  car.frequency.value = f; mod.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.1, t + decay);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g); car.start(t); mod.start(t); car.stop(t + decay + 0.1); mod.stop(t + decay + 0.1);
}
const PENT = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91, 93, 95, 98];
const now = () => AU.ctx.currentTime;
const SFX = {
  start() { if (!live()) return; [67, 74, 79, 83].forEach((m, i) => fmBell(mtof(m), .12, now() + i * .08, 1.2)); },
  jingle(v) { if (!live()) return; const t = now(); for (const f of [5200, 6700, 7900]) osc('triangle', f, f * .99, t, .06, env(t, .011 * v, .001, .07)); noise(t, .04, 'highpass', 8000, 8000, 1, env(t, .02 * v, .001, .05)); },
  drop() { if (!live()) return; const t = now(); noise(t, .16, 'bandpass', 1500, 500, 1.4, env(t, .22, .003, .16)); osc('sine', 620, 240, t, .3, env(t, .07, .01, .3)); },
  deliver(chain, low) {
    if (!live()) return; const t = now(), b = Math.min(chain - 1, 9); osc('sine', 150, 60, t, .16, env(t, .4, .002, .16));
    for (let i = 0; i < 4; i++) fmBell(mtof(PENT[Math.min(b + i, 13)]), .17 - i * .02, t + .03 + i * .075, 1.3); noise(t + .05, .5, 'highpass', 5000, 9000, .7, env(t + .05, .05, .05, .45));
    if (low) [91, 95, 98].forEach((m, i) => fmBell(mtof(m), .07, t + .36 + i * .05, .8));
  },
  miss() { if (!live()) return; const t = now(); noise(t, .25, 'lowpass', 1200, 260, .8, env(t, .35, .003, .24)); osc('triangle', 300, 200, t + .04, .22, env(t + .04, .08, .01, .22)); },
  splash() { if (!live()) return; const t = now(); noise(t, .5, 'bandpass', 900, 2600, .8, env(t, .25, .01, .45)); },
  bump() { if (!live()) return; const t = now(); osc('sine', 130, 45, t, .25, env(t, .8, .002, .25)); noise(t, .35, 'bandpass', 900, 300, .9, env(t, .6, .002, .33)); for (let i = 0; i < 4; i++) SFX.jingle(3); },
  lock() { if (!live()) return; const t = now(); osc('sine', 1568, 1568, t, .05, env(t, .045, .002, .07)); },
  unfold() { if (!live()) return; const t = now(); for (let i = 0; i < 16; i++) { const c = t + i * .075 + Math.random() * .05; noise(c, .07, 'bandpass', 1200 + Math.random() * 2600, 700, 1.6, env(c, .13, .002, .07)); } },
  finale() { if (!live()) return; const t = now(); [43, 55, 62, 67, 71, 74].forEach((m, i) => { const f = mtof(m), lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(2600, t + 3); lp.connect(env(t, .05, 2.6, 5)); osc('sawtooth', f, f, t, 8, lp).detune.value = i * 3 - 7; }); for (let i = 0; i < 10; i++) fmBell(mtof(PENT[(i * 3) % 10]), .08, t + 1.5 + i * .22, 2); },
  trick(kind, f) { if (!live()) return; const t = now(), v = .35 + .65 * f, base = { beam: 79, bridge: 74, gate: 76, spray: 72 }[kind];
    [0, 4, 7, 12].forEach((m, i) => fmBell(mtof(base + m), .13 * v, t + i * .06, 1.0));
    if (kind === 'spray') noise(t, .45, 'bandpass', 1200, 3200, .8, env(t, .2 * v, .01, .4)); else if (kind === 'bridge') noise(t, .5, 'bandpass', 500, 1500, 1.2, env(t, .12 * v, .1, .4)); else osc('triangle', 600, 1500, t, .3, env(t, .05 * v, .01, .3)); },
  bolt() { if (!live()) return; const t = now(); noise(t, .35, 'highpass', 1800, 900, .5, env(t, .05, .01, .3)); noise(t + .2, 2.6, 'lowpass', 190, 60, .6, env(t + .2, .55, .12, 2.4)); noise(t + .55, 1.8, 'lowpass', 120, 50, .6, env(t + .55, .45, .25, 1.5)); },
  act(a) { if (!live()) return; const t = now(); if (a === 1) for (let i = 0; i < 7; i++) fmBell(mtof(PENT[i + 4]), .07, t + i * .12, 1.6);
    else if (a === 2) { noise(t, 2.2, 'lowpass', 300, 1400, .8, env(t, .22, 1.2, 1.2)); osc('sawtooth', 98, 110, t, 2.4, env(t, .03, 1.2, 1.2)); } else for (let i = 0; i < 6; i++) fmBell(mtof(PENT[i * 2 % 10] + 5), .09, t + i * .14, 1.8); },
  skim() { if (!live()) return; const t = now(); noise(t, .4, 'bandpass', 1500, 3500, .7, env(t, .1, .02, .35)); },
  layer(i) { if (!live()) return; const t = now(); [67, 71, 74, 79].forEach((m, k) => fmBell(mtof(m + (i > 3 ? 12 : 0)), .1, t + k * .07, 1.1)); },
  star(i) { if (!live()) return; fmBell(mtof([79, 83, 86][i]), .18, now(), 1.6); },
};
// ---- the tune, in G: [midi, eighths]; chords per bar as [root, third, fifth]
const VERSE = [[67, 2], [67, 2], [69, 1], [67, 1], [66, 1], [64, 1], [62, 6], [62, 2], [64, 2], [67, 2], [67, 2], [66, 2], [67, 4], [67, 4]];
const GLORIA = [[74, 3], [72, 1], [71, 1], [72, 1], [74, 1], [71, 1], [72, 3], [71, 1], [69, 1], [71, 1], [72, 1], [69, 1], [71, 3], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [69, 3], [67, 1], [66, 1], [67, 1], [69, 1], [66, 1],
  [67, 3], [66, 1], [64, 1], [66, 1], [67, 1], [64, 1], [66, 3], [64, 1], [62, 2], [62, 2], [64, 2], [67, 2], [67, 2], [66, 2], [67, 4], [67, 4]];
const CH = { G: [43, 59, 62], D: [38, 57, 66], C: [36, 60, 64], A: [45, 60, 64], E: [40, 59, 67], B: [47, 62, 66] };
const TUNE_CH = ['G', 'D', 'C', 'G', 'G', 'D', 'C', 'G', 'G', 'A', 'G', 'D', 'E', 'D', 'C', 'G'].map(k => CH[k]);
const NOTES = []; { let s = 0; for (const [m, d] of [...VERSE, ...VERSE, ...GLORIA]) { NOTES.push([s, m, d]); s += d; } }
const LOOP = 128, LAYER_AT = [1, 3, 5, 7, 9, 11, 13], MUS = { on: false, step: 0, next: 0, bpm: 152, lay: LAYER_AT.map(() => 0), count: 0, aur: 0, storm: 0 };
function music(on, bpm = 152) { if (on && !MUS.on) { MUS.step = 0; MUS.next = AU.ctx ? AU.ctx.currentTime + .1 : 0; } MUS.on = on; MUS.bpm = bpm; }
// bells and a bass from the start; then, as houses light up: a soft pad (1), a lower voice (3), a gentle beat (5), plucked arpeggio (7), a bright double (9), a fuller pad and sparkles (11), high bells (13).
// Nothing here is a short bright click: hats and a steady sleigh jingle were heard as ticking
function musicTick() {
  if (!live() || !MUS.on) return; const dt = 60 / MUS.bpm / 2, out = AU.mus, Y = MUS.lay;
  if (MUS.next < now()) MUS.next = now() + .02;
  while (MUS.next < now() + .15) {
    const t = MUS.next, s = MUS.step % LOOP, bar = s >> 3, i = s & 7, c = TUNE_CH[bar];
    for (const n of NOTES) if (n[0] === s) { fmBell(mtof(n[1] + 12), .17, t, .5 + n[2] * dt * .8, out); if (Y[1] > .05) osc('triangle', mtof(n[1]), mtof(n[1]), t, n[2] * dt * .9, env(t, .1 * Y[1], .01, n[2] * dt * .95, out)); if (Y[4] > .05) osc('square', mtof(n[1] + 12), mtof(n[1] + 12), t, n[2] * dt * .8, env(t, .018 * Y[4], .01, n[2] * dt * .9, out)); if (Y[4] > .05) fmBell(mtof(n[1] + 16), .05 * Y[4], t + dt * .5, .4, out); }
    if (i === 0 || i === 4) osc('triangle', mtof(c[0] + (i ? 7 : 0)), mtof(c[0] + (i ? 7 : 0)), t, dt * 3.4, env(t, .34, .006, dt * 3.6, out));
    if (i % 2 === 1 || Y[2] > .5) for (const k of [1, 2]) osc('triangle', mtof(c[k]), mtof(c[k]), t, dt * .7, env(t, .05 + Y[2] * .03, .003, dt * .9, out));
    if (Y[0] > .05 && i === 0) for (const k of [1, 2]) osc('sine', mtof(c[k] + 12), mtof(c[k] + 12), t, dt * 8, env(t, .035 * Y[0], dt * 2, dt * 6, out));
    if (Y[2] > .05 && i % 4 === 0) osc('sine', 120, 45, t, .14, env(t, .22 * Y[2], .008, .16, out));
    if (Y[3] > .05) osc('sine', mtof(c[(i >> 1) % 3 + (i % 2 ? 0 : 0)] + 24), mtof(c[(i >> 1) % 3] + 24), t, dt * .5, env(t, .07 * Y[3], .002, dt * .6, out));
    if (Y[5] > .05) { if (i === 0) for (const k of [0, 1, 2]) { const lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(env(t, .035 * Y[5], .3, dt * 7, out)); osc('sawtooth', mtof(c[k] + 12), mtof(c[k] + 12), t, dt * 8, lp).detune.value = k * 5 - 5; } if (i % 4 === 3) fmBell(mtof(PENT[(bar + i) % 10] + 12), .05 * Y[5], t, .8, out); }
    if (Y[6] > .05 && i === 0) fmBell(mtof(c[2] + 24), .05 * Y[6], t, 1.8, out);
    if (MUS.aur > .3 && i === 2 && bar % 2 === 0) fmBell(mtof(PENT[(bar * 3) % 10] + 12), .05 * MUS.aur, t, 1.4, out);
    MUS.next += dt; MUS.step++;
  }
}
