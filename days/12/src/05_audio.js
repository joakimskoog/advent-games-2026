// =====================================================================================
//  Sound: Web Audio synth, no files. A crunchy bite for every click with a wooden "tock" that
//  climbs a pentatonic scale while you keep clicking, chimes for every purchase, a shimmer for a
//  golden cookie, a crackling fire, a quiet winter wind and a music box now and then, and
//  Jingle Bells (James Lord Pierpont, 1857, public domain) when Santa arrives.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 11.
// =====================================================================================
const AU = { ctx: null, bus: null, master: null, noise: null, route: null, routeErr: '', last: {}, song: null, wind: null };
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
    // a soft snowy-square echo for the bells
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
// every sound has a minimum gap so mashing doesn't pile up voices
function sfx(name, gap = 0.03, ...a) {
  if (!live()) return;
  const t = AU.ctx.currentTime; if ((AU.last[name] || 0) + gap > t) return; AU.last[name] = t;
  SFX[name](t, ...a);
}
// the click's "tock" climbs this pentatonic run while you keep clicking (C D E G A, two octaves)
const COMBO = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
const SFX = {
  // a click: a crunchy bite (filtered noise), a soft low thump and a wooden tock on the combo's note; golden in a frenzy
  crunch(t, combo, frenzy) {
    noise(t, 0.05, 'bandpass', 2600 + Math.random() * 600, 1100, 1.3, env(t, 0.1, 0.001, 0.05));
    noise(t + 0.012, 0.03, 'highpass', 4800, 4800, 1, env(t + 0.012, 0.035, 0.001, 0.03));
    osc('sine', 200, 85, t, 0.09, env(t, 0.17, 0.002, 0.09));
    const m = COMBO[Math.min(COMBO.length - 1, combo)] + (frenzy ? 12 : 0), f = mtof(m);
    osc('triangle', f, f * 0.985, t, 0.09, env(t, frenzy ? 0.05 : 0.045, 0.002, 0.09));
    if (frenzy) osc('sine', f * 2, f * 2, t, 0.15, env(t, 0.03, 0.002, 0.15));
  },
  // a card you can't afford yet: a soft muted tick
  nope(t) { osc('triangle', 260, 230, t, 0.06, env(t, 0.05, 0.002, 0.06)); noise(t, 0.03, 'lowpass', 600, 400, 1, env(t, 0.03, 0.001, 0.03)); },
  // purchases: a candy cane (sparkly rising tines), an oven (a warm whoomp of fire and a ding), an elf (a little "hup!" and bells)
  buy0(t, n) { const up = Math.min(12, n * 2); [79, 84, 88, 91].forEach((m, k) => tine(t + k * 0.045, m + up % 5, 0.07, AU.bus, 0.7)); SFX.bells(t + 0.04, 0.03); },
  buy1(t, n) { noise(t, 0.35, 'lowpass', 220, 1400, 0.8, env(t, 0.12, 0.03, 0.32)); osc('sine', 90, 140, t, 0.25, env(t, 0.1, 0.02, 0.22)); tine(t + 0.08, 72 + (n % 5) * 2, 0.07, AU.bus, 0.8); tine(t + 0.14, 79 + (n % 5) * 2, 0.05, AU.bus, 0.7); },
  buy2(t) { osc('square', 700, 1250, t, 0.08, env(t, 0.03, 0.004, 0.08)); osc('triangle', 1250, 1500, t + 0.08, 0.07, env(t + 0.08, 0.04, 0.004, 0.07)); SFX.bells(t + 0.05, 0.045); tine(t + 0.1, 86, 0.05, AU.bus, 0.6); },
  // a snowman: a soft crunch of packed snow and a low wooden "plonk" (the rolling pin); a reindeer: hoof clops and sleigh bells
  buy3(t, n) { noise(t, 0.16, 'bandpass', 900, 500, 1.2, env(t, 0.09, 0.004, 0.15)); noise(t + 0.09, 0.12, 'bandpass', 1100, 600, 1.2, env(t + 0.09, 0.07, 0.004, 0.11)); tine(t + 0.18, 67 + (n % 5) * 2, 0.07, AU.bus, 0.7); tine(t + 0.26, 74 + (n % 5) * 2, 0.05, AU.bus, 0.6); },
  buy4(t) { for (let k = 0; k < 4; k++) { const d = k * 0.11; osc('sine', 520, 300, t + d, 0.05, env(t + d, 0.06, 0.002, 0.05)); noise(t + d, 0.03, 'bandpass', 1800, 1500, 2, env(t + d, 0.04, 0.001, 0.03)); } SFX.bells(t + 0.1, 0.07); SFX.bells(t + 0.35, 0.05); },
  // a new card discovered: a rising sparkly arpeggio
  unlock(t) { [72, 76, 79, 84, 88, 91].forEach((m, k) => tine(t + k * 0.07, m, 0.07, AU.bus, 1.1)); SFX.bells(t + 0.3, 0.05); },
  bells(t, v = 0.05) { for (let i = 0; i < 9; i++) { const d = i * 0.028 + Math.random() * 0.01; noise(t + d, 0.04, 'highpass', 6500 + Math.random() * 2500, 7000, 1, env(t + d, v * (1 - i / 12), 0.001, 0.05)); } },
  // the bakery grows: a soft poof of snow and the opening of Deck the Halls on the music box
  grow(t) {
    noise(t, 0.4, 'lowpass', 1800, 300, 0.7, env(t, 0.1, 0.01, 0.38));
    [79, 77, 76, 74, 72, 74, 76, 72].forEach((m, k) => tine(t + 0.15 + k * 0.16 * (k === 2 ? 1 : 1), m, 0.09, AU.bus, 0.9));
    SFX.bells(t + 0.15, 0.04);
  },
  // a string of lights switching on: a rising run of tiny pops
  lights(t, n) { for (let k = 0; k < 10; k++) { const m = 79 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][k] + (n % 2) * 2; osc('sine', mtof(m), mtof(m), t + k * 0.05, 0.12, env(t + k * 0.05, 0.04, 0.002, 0.12)); } },
  pop(t, m) { osc('sine', mtof(m), mtof(m), t, 0.12, env(t, 0.045, 0.002, 0.12)); osc('square', mtof(m) * 2, mtof(m) * 2, t, 0.02, env(t, 0.008, 0.001, 0.02)); },
  // a golden cookie appears: a high glassy shimmer; caught: a bright magic chord and a sparkle
  goldIn(t) { for (let i = 0; i < 6; i++) tine(t + i * 0.05, 91 + [0, 4, 7, 12, 7, 16][i], 0.04, AU.bus, 0.5); },
  goldGet(t) {
    for (const m of [72, 76, 79, 84, 88]) tine(t, m, 0.08, AU.bus, 1.6);
    for (let i = 0; i < 16; i++) { const d = i * 0.03, f = 2600 + Math.random() * 3500; osc('sine', f, f, t + d, 0.15, env(t + d, 0.02, 0.002, 0.15)); }
    SFX.bells(t, 0.06);
  },
  frenzyEnd(t) { [84, 79, 76, 72].forEach((m, k) => tine(t + k * 0.07, m, 0.045, AU.bus, 0.5)); },
  sparkle(t) { for (let i = 0; i < 7; i++) { const d = i * 0.035, f = 2600 + Math.random() * 2400; osc('sine', f, f, t + d, 0.14, env(t + d, 0.022, 0.002, 0.14)); } },
  whoosh(t) { noise(t, 0.5, 'bandpass', 500, 2600, 1.2, env(t, 0.06, 0.15, 0.35)); },
  // the goal: a bright chord, a shimmer and a low swell
  ignite(t) {
    for (const m of [72, 76, 79, 84, 88]) tine(t, m, 0.08, AU.bus, 2.6);
    for (let i = 0; i < 26; i++) { const d = i * 0.03 + Math.random() * 0.02, f = 3000 + Math.random() * 3500; osc('sine', f, f, t + d, 0.2, env(t + d, 0.018, 0.002, 0.2)); }
    osc('sine', 65, 65, t, 2.2, env(t, 0.2, 0.3, 1.9)); noise(t, 1.2, 'bandpass', 3000, 9000, 0.8, env(t, 0.04, 0.4, 0.8));
  },
  // "ho ho ho": three low, warm, falling hums
  ho(t) { for (let k = 0; k < 3; k++) { const tk = t + k * 0.22; osc('sawtooth', 150 - k * 6, 120 - k * 6, tk, 0.16, env(tk, 0.05, 0.02, 0.15)); osc('sine', 150 - k * 6, 120 - k * 6, tk, 0.16, env(tk, 0.12, 0.02, 0.15)); noise(tk, 0.06, 'bandpass', 900, 700, 2, env(tk, 0.03, 0.005, 0.05)); } },
  // a crackle of the fire (ambient)
  crackle(t) { const n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) { const d = i * (0.01 + Math.random() * 0.03); noise(t + d, 0.012, 'bandpass', 1500 + Math.random() * 3000, 1200, 2, env(t + d, 0.012 + Math.random() * 0.016, 0.001, 0.012)); } },
  // a music-box note now and then (ambient), on the same pentatonic scale
  chime(t) { const m = [72, 74, 76, 79, 81, 84][(Math.random() * 6) | 0]; tine(t, m, 0.03, AU.bus, 1.6); if (Math.random() < 0.5) tine(t + 0.3, m + [3, 5, -3][(Math.random() * 3) | 0], 0.022, AU.bus, 1.4); },
};

// ---- Jingle Bells (refrain), in C, as [midi, beats]: "Jin-gle bells, jin-gle bells, jin-gle all the way, oh what fun it is
// to ride in a one-horse o-pen sleigh". Eight bars of 4/4.
const JB = [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
  [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4]];
const JB_BARS = [[48, [64, 67, 72]], [48, [64, 67, 72]], [48, [64, 67, 72]], [48, [64, 67, 72]], [53, [65, 69, 72]], [48, [64, 67, 72]], [43, [65, 67, 71]], [48, [64, 67, 72]]];
let JB_BPM = 156;
// the band: melody on bells and the music box, oom-pah bass and chords, sleigh bells on every beat
function playSong(delay = 0.05) {
  if (!live()) return null;
  const ctx = AU.ctx, beat = 60 / JB_BPM, t0 = ctx.currentTime + delay, g = ctx.createGain();
  g.gain.value = 1; g.connect(AU.bus);
  let b = 0;
  for (const [m, len] of JB) { const tn = t0 + b * beat; tine(tn, m, 0.16, g, Math.max(0.4, len * beat * 1.3)); tine(tn, m + 12, 0.04, g, 0.4); b += len; }
  JB_BARS.forEach(([root, tri], bar) => {
    for (let k = 0; k < 4; k++) {
      const tb = t0 + (bar * 4 + k) * beat;
      if (k % 2 === 0) osc('triangle', mtof(root - (k === 2 ? 5 : 0)), mtof(root - (k === 2 ? 5 : 0)), tb, beat * 0.9, env(tb, 0.12, 0.006, beat * 0.9, g));
      else for (const m of tri) tine(tb, m, 0.028, g, beat * 0.7);
      noise(tb, 0.06, 'highpass', 6800, 6800, 1, env(tb, k % 2 ? 0.03 : 0.045, 0.001, 0.07, g));
      noise(tb + beat / 2, 0.04, 'highpass', 7500, 7500, 1, env(tb + beat / 2, 0.02, 0.001, 0.05, g));
    }
  });
  const te = t0 + 32 * beat;
  osc('triangle', mtof(36), mtof(36), te, 2, env(te, 0.12, 0.01, 2, g));
  for (const m of [60, 64, 67, 72]) tine(te, m, 0.05, g, 2.4);
  return { g, t0, beat };
}
function fadeOut(h, s = 0.12) { if (!h || !live()) return; const t = AU.ctx.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0.0001, t + s); setTimeout(() => { try { h.g.disconnect(); } catch (e) {} }, s * 1000 + 300); }
function stopSong() { fadeOut(AU.song, 0.4); AU.song = null; }
// a quiet winter wind under everything, swelling and settling
function windOn() {
  if (!live() || AU.wind) return;
  const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.03, ctx.currentTime + 2);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = 0.018; lfo.connect(lg); lg.connect(g.gain);
  const lf2 = ctx.createOscillator(); lf2.frequency.value = 0.13; const l2 = ctx.createGain(); l2.gain.value = 160; lf2.connect(l2); l2.connect(f.frequency);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(); lfo.start(); lf2.start();
  AU.wind = { s, g };
}
