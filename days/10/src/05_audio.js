// =====================================================================================
//  Sound: Web Audio synth, no files. Music-box tines (sine with a quick overtone and a tick),
//  paper card flips, a soft wooden "bonk" for a miss, glass tinks as ornaments land, a fire
//  crackling in the grate, and Jingle Bells (James Lord Pierpont, 1857, public domain): each
//  pair found plays the next phrase of the chorus, and the payoff plays it whole with bass,
//  chords and sleigh bells while the tree lights up on the beat.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 9.
// =====================================================================================
const AU = { ctx: null, bus: null, master: null, noise: null, route: null, routeErr: '', last: {}, phrase: null, song: null, crackT: 0, hum: null };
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
    AU.master = ctx.createGain(); AU.master.gain.value = 0.8; AU.master.connect(comp);
    // a soft room: a short feedback delay for the tines
    const dl = ctx.createDelay(0.5); dl.delayTime.value = 0.23; const fb = ctx.createGain(); fb.gain.value = 0.3; const wet = ctx.createGain(); wet.gain.value = 0.24;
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
const SFX = {
  // paper fwip as a card turns over, a little lower when it turns back
  flip(t, back) {
    noise(t, 0.07, 'bandpass', back ? 1400 : 2000, back ? 2600 : 4200, 1.6, env(t, back ? 0.1 : 0.14, 0.004, 0.07));
    osc('triangle', back ? 520 : 700, back ? 380 : 520, t, 0.04, env(t, 0.05, 0.002, 0.04));
  },
  back(t) { SFX.flip(t, true); },
  tick(t, k = 0) { noise(t, 0.025, 'highpass', 3000, 3000, 1, env(t, 0.07, 0.001, 0.03)); osc('triangle', 900 + k * 25, 600, t, 0.03, env(t, 0.035, 0.001, 0.03)); },
  riffle(t) { for (let i = 0; i < 14; i++) { const d = i * 0.022 + Math.random() * 0.006; noise(t + d, 0.02, 'bandpass', 2600 + i * 60, 2000, 2, env(t + d, 0.06, 0.001, 0.02)); } },
  // a soft wooden two-note "hmm" (never a buzzer)
  miss(t) { osc('triangle', 330, 318, t, 0.14, env(t, 0.1, 0.004, 0.14)); osc('triangle', 262, 250, t + 0.13, 0.18, env(t + 0.13, 0.09, 0.004, 0.18)); noise(t, 0.03, 'bandpass', 900, 900, 3, env(t, 0.05, 0.001, 0.03)); },
  nope(t) { osc('triangle', 300, 280, t, 0.05, env(t, 0.03, 0.002, 0.05)); },
  // ornaments landing on the tree: glassy tinks
  tink(t, k = 0) { const f = 2093 * Math.pow(2, (k % 5) / 12); osc('sine', f, f, t, 0.3, env(t, 0.05, 0.001, 0.3)); osc('sine', f * 1.5, f * 1.5, t, 0.15, env(t, 0.025, 0.001, 0.15)); },
  thud(t) { osc('sine', 160, 90, t, 0.12, env(t, 0.12, 0.002, 0.12)); noise(t, 0.06, 'lowpass', 900, 300, 1, env(t, 0.06, 0.002, 0.06)); },
  sparkle(t) { for (let i = 0; i < 7; i++) { const d = i * 0.035, f = 2600 + Math.random() * 2400; osc('sine', f, f, t + d, 0.14, env(t + d, 0.025, 0.002, 0.14)); } },
  // a bulb switching on: a tiny pitched pop
  bulb(t, m) { osc('sine', mtof(m), mtof(m), t, 0.12, env(t, 0.04, 0.002, 0.12)); osc('square', mtof(m) * 2, mtof(m) * 2, t, 0.02, env(t, 0.008, 0.001, 0.02)); },
  // the star igniting: a bright chord, a shimmer and a low swell
  ignite(t) {
    for (const m of [72, 76, 79, 84, 88]) tine(t, m, 0.09, AU.bus, 2.6);
    for (let i = 0; i < 26; i++) { const d = i * 0.03 + Math.random() * 0.02, f = 3000 + Math.random() * 3500; osc('sine', f, f, t + d, 0.2, env(t + d, 0.02, 0.002, 0.2)); }
    osc('sine', 65, 65, t, 2.2, env(t, 0.22, 0.3, 1.9)); noise(t, 1.2, 'bandpass', 3000, 9000, 0.8, env(t, 0.05, 0.4, 0.8));
  },
  whoosh(t) { noise(t, 0.4, 'bandpass', 600, 2400, 1.2, env(t, 0.06, 0.12, 0.28)); },
};

// ---- Jingle Bells, the chorus in C, as [midi, beats]. Eight two-bar phrases, one per pair; the eighth comes home to C.
const JB = {
  P1: [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2]],
  P2: [[76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4]],
  P3: [[77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5]],
  P4: [[76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2]],
  P8: [[79, 1], [79, 1], [77, 1], [74, 1], [72, 4]],
};
const PHRASES = [JB.P1, JB.P2, JB.P3, JB.P4, JB.P1, JB.P2, JB.P3, JB.P8];
// chord roots per bar (two bars a phrase) for the bass and the soft chords: C C | C C | F C | G G7 (D7 G in the tune, kept simple) | ... | G C
const CHORDS = { C: [48, [60, 64, 67]], F: [53, [60, 65, 69]], G: [43, [59, 62, 67]], D: [50, [57, 62, 66]] };
const PH_BARS = [['C', 'C'], ['C', 'C'], ['F', 'C'], ['D', 'G'], ['C', 'C'], ['C', 'C'], ['F', 'C'], ['G', 'C']];
// one phrase (or a run of them) through its own gain, so a newer phrase can fade the older one out
function playPhrases(list, bpm, opt = {}) {
  if (!live()) return 0;
  const ctx = AU.ctx, t0 = ctx.currentTime + (opt.delay || 0.02), beat = 60 / bpm, g = ctx.createGain();
  g.gain.value = 1; g.connect(AU.bus);
  let t = t0;
  for (const k of list) {
    const ph = PHRASES[k], bars = PH_BARS[k];
    let b = 0;
    for (const [m, len] of ph) {
      tine(t + b * beat, m, opt.lead || 0.16, g, Math.max(0.5, len * beat * 1.3));
      if (opt.octave) tine(t + b * beat, m + 12, opt.octave, g, 0.5);
      b += len;
    }
    for (let bar = 0; bar < 2; bar++) {
      const [root, tri] = CHORDS[bars[bar]], tb = t + bar * 4 * beat;
      osc('triangle', mtof(root), mtof(root), tb, beat * 1.6, env(tb, opt.bass || 0.09, 0.006, beat * 1.6, g));
      osc('triangle', mtof(root + 7), mtof(root + 7), tb + 2 * beat, beat * 1.6, env(tb + 2 * beat, (opt.bass || 0.09) * 0.8, 0.006, beat * 1.6, g));
      if (opt.chords) for (const off of [1, 3]) for (const m of tri) tine(tb + off * beat, m, opt.chords, g, beat * 0.9);
      if (opt.bells) for (let q = 0; q < 4; q++) { const tq = tb + q * beat; noise(tq, 0.05, 'highpass', 7000, 7000, 1, env(tq, q % 2 ? opt.bells * 0.6 : opt.bells, 0.001, 0.06, g)); noise(tq + beat / 2, 0.04, 'highpass', 8000, 8000, 1, env(tq + beat / 2, opt.bells * 0.4, 0.001, 0.04, g)); }
    }
    t += 8 * beat;
  }
  return { g, t0, end: t };
}
function fadeOut(h, s = 0.12) { if (!h || !live()) return; const t = AU.ctx.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0.0001, t + s); setTimeout(() => { try { h.g.disconnect(); } catch (e) {} }, s * 1000 + 300); }
// the phrase for the n-th pair (1..8): quick, a music box tinkling the tune
function pairPhrase(n) {
  fadeOut(AU.phrase, 0.15);
  AU.phrase = playPhrases([n - 1], 232, { lead: 0.15, bass: 0.07 });
}
// the payoff: the chorus whole, brighter, with chords and sleigh bells. Returns the beat length so the lights can follow it.
const SONG_BPM = 172;
function payoffSong() {
  fadeOut(AU.phrase, 0.3); AU.phrase = null;
  AU.song = playPhrases([0, 1, 2, 7], SONG_BPM, { lead: 0.17, octave: 0.05, bass: 0.13, chords: 0.035, bells: 0.05 });
  return 60 / SONG_BPM;
}
function stopSong() { fadeOut(AU.song, 0.4); AU.song = null; fadeOut(AU.phrase, 0.2); AU.phrase = null; }
// the fire: a low hum and random crackles while the room is in view
function fireTick(dt, on) {
  if (!live()) return;
  if (on && !AU.hum) {
    const s = AU.ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
    const f = AU.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 320; const g = AU.ctx.createGain(); g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.035, AU.ctx.currentTime + 1.5);
    s.connect(f); f.connect(g); g.connect(AU.master); s.start(); AU.hum = { s, g };
  }
  if (!on) return;
  AU.crackT -= dt;
  if (AU.crackT <= 0) {
    AU.crackT = vr(0.06, 0.45);
    const t = AU.ctx.currentTime, n = Math.random() < 0.25 ? 3 : 1;
    for (let i = 0; i < n; i++) { const d = i * vr(0.015, 0.04); noise(t + d, 0.012, 'bandpass', vr(1800, 5200), 2000, 2, env(t + d, vr(0.015, 0.05), 0.001, 0.012, AU.master)); }
  }
}
