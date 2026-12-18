// =====================================================================================
//  Sound: Web Audio synth, no files. Soft snow crunches for footsteps, a hop for each jump and a thump
//  for each landing (heavier from higher up), the hiss of an icy skid, a whoosh of smoke, the boing of
//  an awning, the crack and tinkle of icicles, a crumbling cornice, a present tumbling down a chimney
//  to a bell, a plop into a snowdrift, the church bell, and a music box playing "Up on the Housetop"
//  (Benjamin Hanby, 1864, public domain) with rests between; M turns the music off.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 17.
// =====================================================================================
const AU = { ctx: null, bus: null, master: null, noise: null, route: null, routeErr: '', last: {}, music: null, wind: null, musicOn: true };
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + String.fromCharCode(128).repeat(8000)));
  a.loop = true; return a;
}
const playRoute = () => { if (AU.route && AU.route.paused) AU.route.play().catch(e => { AU.routeErr = e.name; }); };
function audioUnlock() {
  if (document.hidden || (AU.ctx && AU.ctx.state === 'running' && !(AU.route && AU.route.paused))) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!AU.ctx) {
    AU.route = playbackRoute();
    const ctx = AU.ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.connect(ctx.destination);
    AU.master = ctx.createGain(); AU.master.gain.value = 0.85; AU.master.connect(comp);
    // a soft outdoor echo for the bells and the music box
    const dl = ctx.createDelay(0.6); dl.delayTime.value = 0.27; const fb = ctx.createGain(); fb.gain.value = 0.28; const wet = ctx.createGain(); wet.gain.value = 0.22;
    dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(AU.master);
    AU.bus = ctx.createGain(); AU.bus.gain.value = 0.9; AU.bus.connect(AU.master); AU.bus.connect(dl);
    const nb = AU.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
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
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(t, peak, a, d, out) { const g = AU.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out || AU.bus); return g; }
function osc(type, f0, f1, t, dur, out) { const o = AU.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); o.connect(out); o.start(t); o.stop(t + dur + 0.05); return o; }
function noise(t, dur, type, f0, f1, q, out) {
  const s = AU.ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = AU.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); f.Q.value = q;
  s.connect(f); f.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s;
}
// a music-box tine: a sine with a short octave overtone and a metallic tick
function tine(t, m, vol, out, dur = 1.3) {
  const f = mtof(m);
  osc('sine', f, f, t, dur, env(t, vol, 0.004, dur, out));
  osc('sine', f * 2, f * 2, t, dur * 0.35, env(t, vol * 0.22, 0.002, dur * 0.3, out));
  osc('sine', f * 3.98, f * 3.98, t, 0.12, env(t, vol * 0.1, 0.001, 0.1, out));
}
// a glockenspiel bell (the melody you play): a sine body, a bell partial, a soft triangle for small speakers
function bellNote(t, m, vol, out, dur = 0.9) {
  const f = mtof(m), v = 0.17 * vol;
  osc('sine', f, f, t, dur, env(t, v, 0.004, dur, out));
  osc('triangle', f, f, t, 0.35, env(t, v * 0.4, 0.004, 0.3, out));
  osc('sine', f * 2.76, f * 2.76, t, 0.25, env(t, v * 0.18, 0.002, 0.22, out));
  osc('sine', f * 2, f * 2, t, 0.45, env(t, v * 0.2, 0.003, 0.4, out));
}
// a shake of sleigh bells: a few bright noise ticks
function jingle(t, v, out, n = 3) { for (let i = 0; i < n; i++) { const d = i * 0.022 + Math.random() * 0.008; noise(t + d, 0.04, 'highpass', 6500 + Math.random() * 2500, 7000, 1, env(t + d, v * (1 - i / (n + 2)), 0.001, 0.05, out)); } }
// a hoof stomp: a soft low thump with a little snow crunch
function stomp(t, v, out) { osc('sine', 120, 48, t, 0.16, env(t, v, 0.003, 0.16, out)); noise(t, 0.05, 'lowpass', 900, 400, 0.7, env(t, v * 0.35, 0.002, 0.05, out)); }
function clap(t, v, out) { for (const d of [0, 0.012, 0.024]) noise(t + d, 0.06, 'bandpass', 1300, 1100, 1.4, env(t + d, v, 0.001, 0.06, out)); }

// every sound has a minimum gap so mashing doesn't pile up voices
function sfx(name, gap = 0.03, ...a) {
  if (!live()) return;
  const t = AU.ctx.currentTime; if ((AU.last[name] || 0) + gap > t) return; AU.last[name] = t;
  SFX[name](t, ...a);
}
// a present delivered climbs a G major arpeggio, one step per present in the street
const GIFT_NOTES = [79, 83, 86, 91, 95];
// a church bell: inharmonic partials (hum, prime, tierce, quint, nominal) with long tails
function churchBell(t, m, v, out) {
  const f = mtof(m);
  for (const [r, a, d] of [[0.5, 0.5, 4.5], [1, 0.8, 3.2], [1.2, 0.45, 2.4], [1.5, 0.3, 2], [2, 0.5, 1.8], [2.6, 0.18, 1], [3.2, 0.1, 0.7]])
    osc('sine', f * r, f * r, t, d, env(t, v * a * 0.18, 0.003, d, out));
  noise(t, 0.04, 'bandpass', 3000, 2000, 2, env(t, v * 0.05, 0.001, 0.04, out));
}
const SFX = {
  // a footstep in snow: a tiny crunch (alternating pitch)
  step(t, k) { noise(t, 0.035, 'bandpass', k ? 1500 : 1150, 900, 1.6, env(t, 0.035, 0.002, 0.035)); },
  // a jump: a soft hop with a shake of the sack's bells
  jump(t) { osc('sine', 300, 520, t, 0.1, env(t, 0.05, 0.004, 0.1)); noise(t, 0.08, 'bandpass', 900, 2200, 1.2, env(t, 0.025, 0.01, 0.07)); jingle(t + 0.02, 0.012, AU.bus, 2); },
  // a landing: a thump and a crunch, heavier from higher up (v 0..1)
  land(t, v) { osc('sine', 130, 55, t, 0.13, env(t, 0.06 + 0.12 * v, 0.003, 0.13)); noise(t, 0.08, 'lowpass', 1200 + 800 * v, 400, 0.8, env(t, 0.04 + 0.08 * v, 0.002, 0.08)); },
  // landing on a chimney's stone cap: a knock
  knock(t) { osc('sine', 260, 170, t, 0.08, env(t, 0.09, 0.002, 0.08)); noise(t, 0.03, 'bandpass', 2200, 1600, 2, env(t, 0.05, 0.001, 0.03)); },
  // sliding on ice: a hiss
  skid(t) { noise(t, 0.22, 'bandpass', 4800, 2600, 1.4, env(t, 0.04, 0.03, 0.18)); },
  // the bump of a ceiling
  bonk(t) { osc('triangle', 200, 120, t, 0.08, env(t, 0.06, 0.002, 0.08)); },
  // into chimney smoke: a soft rising whoosh
  smoke(t) { noise(t, 0.5, 'bandpass', 500, 1400, 0.8, env(t, 0.05, 0.15, 0.35)); },
  // an awning: a springy boing, higher for a big bounce
  bounce(t, big) { const f = big ? 220 : 180; osc('triangle', f, f * 2.6, t, 0.22, env(t, 0.1, 0.004, 0.22)); osc('sine', f / 2, f * 1.3, t, 0.18, env(t, 0.08, 0.003, 0.18)); noise(t, 0.05, 'lowpass', 900, 400, 0.7, env(t, 0.05, 0.002, 0.05)); },
  // a cornice starts to give: a creak; then the crumble
  shake(t) { noise(t, 0.3, 'bandpass', 700, 500, 3, env(t, 0.04, 0.05, 0.25)); },
  crumble(t) { for (let i = 0; i < 7; i++) { const d = i * 0.035 + Math.random() * 0.02; noise(t + d, 0.06, 'bandpass', 800 + Math.random() * 1200, 500, 1.3, env(t + d, 0.06, 0.002, 0.06)); } },
  // icicles: a crack as one shakes loose, a whistle as it falls, a tinkle as it breaks
  iceshake(t) { for (let i = 0; i < 3; i++) osc('triangle', 2400 + i * 300, 2200, t + i * 0.05, 0.03, env(t + i * 0.05, 0.025, 0.001, 0.03)); },
  icefall(t) { osc('sine', 1800, 700, t, 0.3, env(t, 0.02, 0.02, 0.28)); },
  icebreak(t) { for (let i = 0; i < 6; i++) { const d = i * 0.03 + Math.random() * 0.02, f = 2600 + Math.random() * 3000; osc('sine', f, f * 0.9, t + d, 0.08, env(t + d, 0.03, 0.001, 0.08)); } noise(t, 0.05, 'highpass', 5000, 5000, 0.7, env(t, 0.04, 0.001, 0.05)); },
  // a present goes down the chimney: tumbling knocks going down, then a bell climbing the arpeggio
  deliver(t, n) {
    for (let i = 0; i < 4; i++) osc('sine', 340 - i * 50, 200 - i * 30, t + i * 0.07, 0.06, env(t + i * 0.07, 0.07 - i * 0.012, 0.002, 0.06));
    const m = GIFT_NOTES[clamp(n, 0, GIFT_NOTES.length - 1)];
    bellNote(t + 0.3, m, 0.9, AU.bus, 1.1); tine(t + 0.36, m + 12, 0.025, AU.bus, 0.8); jingle(t + 0.3, 0.03, AU.bus, 4);
  },
  // the last present in a street: a little flourish
  allDone(t) { [67, 71, 74, 79].forEach((m, k) => tine(t + 0.7 + k * 0.08, m + 12, 0.04, AU.bus, 0.9)); },
  // a checkpoint lantern lights
  cp(t) { tine(t, 86, 0.04, AU.bus, 0.6); tine(t + 0.07, 91, 0.03, AU.bus, 0.6); },
  // a fall into the snow below: a falling whistle, then a soft plop
  fall(t) { osc('sine', 900, 250, t, 0.45, env(t, 0.04, 0.02, 0.43)); noise(t + 0.45, 0.25, 'lowpass', 900, 200, 0.7, env(t + 0.45, 0.12, 0.004, 0.25)); osc('sine', 90, 45, t + 0.45, 0.2, env(t + 0.45, 0.12, 0.004, 0.2)); },
  // an icicle on the head: a bonk and little stars
  hit(t) { osc('square', 600, 200, t, 0.12, env(t, 0.04, 0.002, 0.12)); [96, 100, 103].forEach((m, k) => tine(t + 0.1 + k * 0.06, m, 0.025, AU.bus, 0.3)); },
  // back at the checkpoint: a sparkle of bells
  respawn(t) { [79, 86, 91].forEach((m, k) => tine(t + k * 0.05, m, 0.025, AU.bus, 0.4)); },
  // "not yet": the goal reached with presents still waiting
  missed(t) { tine(t, 76, 0.045, AU.bus, 0.5); tine(t + 0.16, 72, 0.045, AU.bus, 0.7); },
  // the street is done: sleigh bells and a music-box flourish
  win(t) {
    jingle(t, 0.05, AU.bus, 8);
    [67, 71, 74, 79, 83, 86].forEach((m, k) => tine(t + 0.1 + k * 0.07, m, 0.05, AU.bus, 1.2));
    for (const m of [55, 59, 62]) osc('triangle', mtof(m), mtof(m), t + 0.1, 1.4, env(t + 0.1, 0.04, 0.02, 1.4));
  },
  bell(t, k) { churchBell(t, k % 2 ? 48 : 43, 1, AU.bus); },
  click(t) { osc('triangle', 900, 700, t, 0.03, env(t, 0.03, 0.001, 0.03)); },
  finale(t) {
    osc('triangle', mtof(43), mtof(43), t, 3, env(t, 0.14, 0.01, 3)); osc('triangle', mtof(55), mtof(55), t, 2.5, env(t, 0.07, 0.01, 2.5));
    for (const m of [67, 71, 74, 79, 83, 86, 91]) tine(t, m, 0.05, AU.bus, 3.2);
    for (let i = 0; i < 24; i++) jingle(t + i * 0.06, 0.03 + i * 0.002, AU.bus, 2);
  },
  sparkle(t) { for (let i = 0; i < 10; i++) { const d = i * 0.04, f = 2600 + Math.random() * 2600; osc('sine', f, f, t + d, 0.16, env(t + d, 0.02, 0.002, 0.16)); } },
};

// ---- the music box: "Up on the Housetop" in G (Hanby 1864, public domain), verse and chorus, [midi, beats],
// with a soft bass note every half bar. A rest, then again. Scheduled a little ahead on the audio clock.
const TUNE_HOUSETOP = { bpm: 128, half: 2,
  notes: [[74, 1], [74, .5], [76, .5], [74, 1], [71, .5], [69, .5], [67, 1], [71, 1], [74, 2], [76, 1], [76, 1], [74, 1], [71, 1], [69, 1], [74, 1], [74, 2],
    [74, 1], [74, .5], [76, .5], [74, 1], [71, .5], [69, .5], [67, 1], [71, 1], [74, 2], [76, 1], [76, .5], [76, .5], [74, 1], [71, .5], [71, .5], [69, 1], [74, 1], [67, 2],
    [72, 1], [72, 1], [76, 2], [74, 1], [74, .5], [74, .5], [71, 2], [69, 1], [72, 1], [72, 2], [71, 1], [74, .5], [74, .5], [67, 1], [71, 1],
    [74, 1], [74, .5], [76, .5], [74, 1], [71, 1], [72, 1], [74, 1], [76, 2], [74, 1], [74, .5], [76, .5], [74, 1], [71, .5], [71, .5], [69, 1], [74, 1], [67, 2]],
  bass: [43, 43, 43, 43, 48, 43, 38, 38, 43, 43, 43, 43, 48, 43, 38, 43, 48, 48, 43, 43, 38, 38, 43, 43, 43, 43, 48, 48, 43, 43, 38, 43] };
const MUSIC_REST = 14;   // seconds between plays
function musicStart(delay = 1.2) {
  if (!live() || AU.music || !AU.musicOn) return;
  const g = AU.ctx.createGain(); g.gain.value = 1; g.connect(AU.bus);
  AU.music = { g, i: 0, beat: 0, t0: AU.ctx.currentTime + delay };
}
function musicStop(s = 0.4) {
  const M = AU.music; AU.music = null; if (!M || !live()) return;
  const t = AU.ctx.currentTime; M.g.gain.cancelScheduledValues(t); M.g.gain.setValueAtTime(M.g.gain.value, t); M.g.gain.linearRampToValueAtTime(0.0001, t + s);
  setTimeout(() => { try { M.g.disconnect(); } catch (e) {} }, s * 1000 + 300);
}
function musicPump() {
  const M = AU.music; if (!M || !live()) return;
  const horizon = AU.ctx.currentTime + 0.5, T = TUNE_HOUSETOP, spb = 60 / T.bpm;
  for (;;) {
    if (M.i >= T.notes.length) { M.t0 = M.t0 + M.beat * spb + MUSIC_REST; M.i = 0; M.beat = 0; continue; }
    const t = M.t0 + M.beat * spb; if (t > horizon) break;
    const [m, d] = T.notes[M.i];
    tine(t, m, 0.03, M.g, Math.min(2, d * spb * 2.2));
    const hb = M.beat / T.half;
    if (Math.abs(hb - Math.round(hb)) < 1e-6) { const bm = T.bass[Math.round(hb) % T.bass.length]; osc('triangle', mtof(bm), mtof(bm), t, spb * T.half * 0.85, env(t, 0.045, 0.01, spb * T.half * 0.85, M.g)); }
    M.beat += d; M.i++;
  }
}
function musicToggle(on) {
  AU.musicOn = on;
  try { localStorage.setItem('advent26-day18-music', on ? '1' : '0'); } catch (e) {}
  if (on) musicStart(0.3); else musicStop();
}
// a quiet winter wind under everything
function windOn() {
  if (!live() || AU.wind) return;
  const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.02, ctx.currentTime + 2);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = 0.011; lfo.connect(lg); lg.connect(g.gain);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(); lfo.start();
  AU.wind = { s, g };
}
