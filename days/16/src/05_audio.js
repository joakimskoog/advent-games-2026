// =====================================================================================
//  Sound: Web Audio synth, no files. The band (bass, chord stabs, sleigh bells, hoof stomps, a
//  clap from the verse on) is scheduled ahead on the audio clock; the melody is yours: a ringing
//  bell note sounds when you hit its bell (melody notes that aren't bells play by themselves).
//  The song clock reads the audio output timestamp, so presses are judged against what you hear.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 15.
// =====================================================================================
const AU = { ctx: null, bus: null, master: null, noise: null, route: null, routeErr: '', last: {}, band: null, wind: null };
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
const SFX = {
  // your bell: the melody note (a Good is a touch softer), an echo bell rings the chord's top note with a jingle
  bell(t, m, res) { bellNote(t, m, res === 'perfect' ? 1 : 0.8, AU.bus); },
  echo(t, m) { bellNote(t, m, 0.55, AU.bus, 0.5); jingle(t, 0.04, AU.bus, 3); },
  // a press with no bell: a soft reindeer snort and a scuff, never a buzzer
  oops(t) { noise(t, 0.16, 'bandpass', 900, 380, 2.2, env(t, 0.09, 0.01, 0.15)); osc('triangle', 150, 105, t, 0.12, env(t, 0.06, 0.004, 0.12)); },
  // a bell that slid past: a tiny dull tick (the missing note is the real feedback)
  miss(t) { osc('triangle', 260, 230, t, 0.04, env(t, 0.03, 0.002, 0.04)); },
  combo(t, n) { const up = Math.min(4, Math.floor(n / 25)) * 2; [84, 88, 91].forEach((m, k) => tine(t + k * 0.05, m + up, 0.05, AU.bus, 0.6)); },
  // the team trips: the band winds down, a slide and a soft crash into the snow
  trip(t) {
    osc('triangle', 520, 90, t, 0.7, env(t, 0.1, 0.01, 0.7)); osc('sine', 260, 45, t, 0.8, env(t, 0.08, 0.01, 0.8));
    noise(t + 0.55, 0.5, 'lowpass', 1400, 200, 0.8, env(t + 0.55, 0.16, 0.005, 0.5)); stomp(t + 0.55, 0.22, AU.bus);
  },
  whoosh(t) { noise(t, 0.9, 'bandpass', 500, 3200, 1.1, env(t, 0.07, 0.35, 0.55)); },
  sparkle(t) { for (let i = 0; i < 10; i++) { const d = i * 0.04, f = 2600 + Math.random() * 2600; osc('sine', f, f, t + d, 0.16, env(t + d, 0.02, 0.002, 0.16)); } },
  count(t, hi) { osc('square', hi ? 1320 : 990, hi ? 1320 : 990, t, 0.04, env(t, 0.035, 0.001, 0.05)); osc('sine', hi ? 660 : 495, hi ? 660 : 495, t, 0.08, env(t, 0.05, 0.002, 0.08)); },
  bells(t, v = 0.05) { jingle(t, v, AU.bus, 9); },
};

SFX.bell0 = SFX.bell1 = SFX.bell2 = SFX.bell; SFX.echo0 = SFX.echo1 = SFX.echo2 = SFX.echo;   // one per lane, so a double rings both

// ---- the band: scheduled half a second ahead of the audio clock, an eighth at a time. t0 is the audio time of beat 0.
const LOOKAHEAD = 0.6;
const CHORD_OF = b => { for (let k = SECTIONS.length - 1; k >= 0; k--) { const s = SECTIONS[k]; if (b >= s.at) return CHORD[s.chords[Math.min(15, Math.floor((b - s.at) / 4))]]; } return CHORD.C; };
const SEC_OF = b => { let s = null; for (const x of SECTIONS) if (b >= x.at) s = x; return s; };
// melody notes that aren't bells (the quick notes in the first chorus) play by themselves; index them by eighth
const AUTO = new Map(); for (const n of SONG.melody) if (!n.bell) AUTO.set(Math.round(n.beat * 2), n);
function bandStart(delay = 0.15) {
  if (!live()) return null;
  bandStop(0.05);
  const g = AU.ctx.createGain(); g.gain.value = 1; g.connect(AU.bus);
  AU.band = { g, t0: AU.ctx.currentTime + delay, e: 0 };
  bandPump();
  return AU.band;
}
function bandPump() {
  const B = AU.band; if (!B || !live()) return;
  const horizon = AU.ctx.currentTime + LOOKAHEAD;
  while (B.e < SONG_BEATS * 2 && B.t0 + B.e * SPB / 2 < horizon) { bandEighth(B, B.e); B.e++; }
}
function bandEighth(B, e) {
  const g = B.g, b = e / 2, t = B.t0 + b * SPB, on = e % 2 === 0, beat = Math.floor(b) % 4, sec = SEC_OF(b);
  if (b < INTRO) {
    // the intro bar: sleigh bells swell in, hooves on the beat; the count-in bar: four clicks
    jingle(t, 0.025 + 0.03 * b / INTRO + (on ? 0.02 : 0), g, on ? 4 : 2);
    if (on && b < 4) stomp(t, 0.12 + b * 0.02, g);
    if (on && b >= 4) SFX.count(t, b === 4);
    return;
  }
  if (b >= SONG_END) {
    // the take-off: a big C chord, a rising gliss of sleigh bells, a whoosh
    if (e === SONG_END * 2) {
      osc('triangle', mtof(36), mtof(36), t, 3, env(t, 0.16, 0.01, 3, g)); osc('triangle', mtof(48), mtof(48), t, 2.5, env(t, 0.08, 0.01, 2.5, g));
      for (const m of [60, 64, 67, 72, 76, 79, 84]) tine(t, m, 0.05, g, 3.2);
      for (let i = 0; i < 24; i++) jingle(t + i * 0.06, 0.03 + i * 0.002, g, 2);
      noise(t, 2.4, 'bandpass', 400, 5000, 0.9, env(t, 0.06, 0.8, 1.6, g));
    }
    return;
  }
  const [root, tri] = CHORD_OF(b), hard = sec.kind === 'hard', verse = sec.kind === 'all';
  // sleigh bells on every eighth, the beat accented
  jingle(t, on ? 0.05 : 0.026, g, on ? 3 : 2);
  if (on) {
    // oom-pah: the root on 1, the fifth on 3, chord stabs on 2 and 4
    if (beat === 0) osc('triangle', mtof(root), mtof(root), t, SPB * 1.3, env(t, 0.2, 0.006, SPB * 1.3, g));
    if (beat === 2) osc('triangle', mtof(root + 7), mtof(root + 7), t, SPB * 1.3, env(t, 0.17, 0.006, SPB * 1.3, g));
    if (beat === 1 || beat === 3) for (const m of tri) tine(t, m, hard ? 0.032 : 0.026, g, SPB * 0.7);
    // hooves: 1 and 3 (every beat in the last chorus); a clap on 2 and 4 from the verse on
    if (beat % 2 === 0 || hard) stomp(t, beat % 2 === 0 ? 0.2 : 0.12, g);
    if ((verse || hard) && beat % 2 === 1) clap(t, hard ? 0.05 : 0.035, g);
  }
  const auto = AUTO.get(e); if (auto) bellNote(t, auto.m, 0.62, g, 0.5);
}
function bandStop(s = 0.12) {
  const B = AU.band; if (!B || !live()) { AU.band = null; return; }
  const t = AU.ctx.currentTime; B.g.gain.cancelScheduledValues(t); B.g.gain.setValueAtTime(B.g.gain.value, t); B.g.gain.linearRampToValueAtTime(0.0001, t + s);
  setTimeout(() => { try { B.g.disconnect(); } catch (e) {} }, s * 1000 + 300);
  AU.band = null;
}
// what the listener hears right now, in audio-clock time: the output timestamp maps the audio clock to performance.now(),
// smoothed (a jump of more than 40 ms, after a pause, resets it). Times passed in are performance.now() ms.
const CLK = { off: null };
function heardAt(perfMs) {
  if (!live()) return null;
  const ctx = AU.ctx, now = performance.now();
  let est = null;
  if (ctx.getOutputTimestamp) { const ts = ctx.getOutputTimestamp(); if (ts && ts.contextTime > 0 && ts.performanceTime > 0) est = ts.contextTime - ts.performanceTime / 1000; }
  if (est == null) est = ctx.currentTime - (ctx.outputLatency || 0) - (ctx.baseLatency || 0) - now / 1000;
  if (CLK.off == null || Math.abs(est - CLK.off) > 0.04) CLK.off = est; else CLK.off += (est - CLK.off) * 0.05;
  return perfMs / 1000 + CLK.off;
}
// a quiet winter wind under everything
function windOn() {
  if (!live() || AU.wind) return;
  const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 2);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(); lfo.start();
  AU.wind = { s, g };
}
