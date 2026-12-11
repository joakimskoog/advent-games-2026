// =====================================================================================
//  Sound: Web Audio synth, no files. Every bulb sings its own note (glass-bell tones on a
//  pentatonic scale, higher up the tree), strand bulbs pop on in rising runs, a soft wooden
//  two-note "bonk" for a wrong bulb (never a buzzer), lights fizzing out, a quiet winter wind,
//  and O Tannenbaum (traditional, public domain) for the payoff: the strands, windows and the star
//  light on its notes.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 10.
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
// the six bulbs' notes, top of the tree highest: A5 G5 E5 D5 C5 A4 (a pentatonic scale, so any order is a tune)
const BULB_NOTE = [81, 79, 76, 74, 72, 69];
// every sound has a minimum gap so mashing doesn't pile up voices
function sfx(name, gap = 0.03, ...a) {
  if (!live()) return;
  const t = AU.ctx.currentTime; if ((AU.last[name] || 0) + gap > t) return; AU.last[name] = t;
  SFX[name](t, ...a);
}
const SFX = {
  // a bulb's note: a warm glass bell (sine body, a bell partial, a soft triangle for small speakers)
  bulb(t, i, vol = 1) {
    const f = mtof(BULB_NOTE[i]), v = 0.17 * vol;
    osc('sine', f, f, t, 0.9, env(t, v, 0.005, 0.9));
    osc('triangle', f, f, t, 0.35, env(t, v * 0.35, 0.005, 0.3));
    osc('sine', f * 2.76, f * 2.76, t, 0.25, env(t, v * 0.16, 0.002, 0.22));
    osc('sine', f * 2, f * 2, t, 0.4, env(t, v * 0.18, 0.003, 0.35));
  },
  // a press while the tree is still playing: a tiny dull tick, nothing else
  nope(t) { osc('triangle', 300, 260, t, 0.05, env(t, 0.035, 0.002, 0.05)); },
  // a wrong bulb: a soft wooden two-note "bonk", low and gentle, plus a glassy thunk
  wrong(t) {
    osc('triangle', 220, 208, t, 0.18, env(t, 0.13, 0.004, 0.18)); osc('sine', 110, 104, t, 0.2, env(t, 0.1, 0.004, 0.2));
    osc('triangle', 165, 152, t + 0.17, 0.36, env(t + 0.17, 0.12, 0.004, 0.36)); osc('sine', 82, 78, t + 0.17, 0.4, env(t + 0.17, 0.1, 0.004, 0.4));
    noise(t, 0.05, 'bandpass', 700, 500, 2, env(t, 0.06, 0.001, 0.05));
  },
  // a strand bulb going out: a tiny fizz and a dropping pop
  fizz(t, k = 0) { noise(t, 0.05, 'highpass', 5000 - k * 200, 2000, 1, env(t, 0.03, 0.001, 0.05)); osc('sine', 900 - k * 40, 300, t, 0.06, env(t, 0.025, 0.001, 0.06)); },
  // a strand bulb switching on: a tiny pitched pop
  pop(t, m) { osc('sine', mtof(m), mtof(m), t, 0.12, env(t, 0.045, 0.002, 0.12)); osc('square', mtof(m) * 2, mtof(m) * 2, t, 0.02, env(t, 0.008, 0.001, 0.02)); },
  // a round repeated: a rising three-note chime and a shake of sleigh bells
  clear(t, n) {
    const base = [72, 76, 79, 84], up = (n % 3) * 2;
    base.forEach((m, k) => tine(t + k * 0.07, m + up, 0.07, AU.bus, 0.8));
    SFX.bells(t + 0.05, 0.035);
  },
  bells(t, v = 0.05) { for (let i = 0; i < 9; i++) { const d = i * 0.028 + Math.random() * 0.01; noise(t + d, 0.04, 'highpass', 6500 + Math.random() * 2500, 7000, 1, env(t + d, v * (1 - i / 12), 0.001, 0.05)); } },
  // a new personal best: two bright dings
  best(t) { tine(t, 88, 0.08, AU.bus, 1); tine(t + 0.12, 93, 0.08, AU.bus, 1.2); },
  sparkle(t) { for (let i = 0; i < 7; i++) { const d = i * 0.035, f = 2600 + Math.random() * 2400; osc('sine', f, f, t + d, 0.14, env(t + d, 0.022, 0.002, 0.14)); } },
  whoosh(t) { noise(t, 0.4, 'bandpass', 600, 2400, 1.2, env(t, 0.05, 0.12, 0.28)); },
  // the star igniting: a bright chord, a shimmer and a low swell
  ignite(t) {
    for (const m of [72, 76, 79, 84, 88]) tine(t, m, 0.08, AU.bus, 2.6);
    for (let i = 0; i < 26; i++) { const d = i * 0.03 + Math.random() * 0.02, f = 3000 + Math.random() * 3500; osc('sine', f, f, t + d, 0.2, env(t + d, 0.018, 0.002, 0.2)); }
    osc('sine', 65, 65, t, 2.2, env(t, 0.2, 0.3, 1.9)); noise(t, 1.2, 'bandpass', 3000, 9000, 0.8, env(t, 0.04, 0.4, 0.8));
  },
  // a window lighting: a soft warm "thup"
  window(t, k) { tine(t, [60, 64, 67, 72, 76, 79, 84][k % 7], 0.035, AU.bus, 0.5); },
};

// ---- O Tannenbaum in C, 3/4, as [midi, beats] from the pickup "O". Phrase one is 12 beats: "O Christ-mas tree, O Christ-mas
// tree, how love-ly are your branch-es"; the second time ends on a held C.
const OT = [[67, 1], [72, 0.75], [72, 0.25], [72, 1.5], [74, 0.5], [76, 0.75], [76, 0.25], [76, 1.5], [76, 0.5], [74, 0.5], [76, 0.5], [77, 1], [71, 1], [74, 1], [72, 1]];
const OT_ON = (() => { let b = 0; return OT.map(([, l]) => { const o = b; b += l; return o; }); })();   // note onsets in beats (0 .. 11)
let OT_BPM = 116;            // (the dev trailer plays it quicker)
// bars start on beat 1 after the pickup: C | C | G7 | C
const OT_BARS = [[48, [64, 67, 72]], [48, [64, 67, 72]], [43, [65, 67, 71]], [48, [64, 67, 72]]];
// play the song: phrase one gentle (music box and a soft bass), phrase two with the full band (octave, oom-pah-pah, sleigh bells)
function playSong(delay = 0.05) {
  if (!live()) return null;
  const ctx = AU.ctx, beat = 60 / OT_BPM, t0 = ctx.currentTime + delay, g = ctx.createGain();
  g.gain.value = 1; g.connect(AU.bus);
  for (let ph = 0; ph < 2; ph++) {
    const tp = t0 + ph * 12 * beat, full = ph === 1;
    OT.forEach(([m, len], k) => {
      if (full && k === OT.length - 1) len = 2.5;
      const tn = tp + OT_ON[k] * beat;
      tine(tn, m, full ? 0.17 : 0.15, g, Math.max(0.5, len * beat * 1.35));
      if (full) tine(tn, m + 12, 0.045, g, 0.5);
    });
    OT_BARS.forEach(([root, tri], bar) => {
      const tb = tp + (1 + bar * 3) * beat;
      osc('triangle', mtof(root), mtof(root), tb, beat * 1.2, env(tb, full ? 0.12 : 0.08, 0.006, beat * 1.2, g));
      if (full) for (const off of [1, 2]) { for (const m of tri) tine(tb + off * beat, m, 0.03, g, beat * 0.8); noise(tb + off * beat, 0.05, 'highpass', 7000, 7000, 1, env(tb + off * beat, 0.035, 0.001, 0.06, g)); }
      if (full) noise(tb, 0.06, 'highpass', 6500, 6500, 1, env(tb, 0.05, 0.001, 0.07, g));
    });
  }
  // the last chord rings out
  const te = t0 + 23 * beat;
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
