// =====================================================================================
//  Sound: Web Audio synth, no files. The crane's clack as a present lets go, cardboard thumps (deeper for
//  bigger presents, a wooden knock on the deck), the crinkle of foil, the boing of a jack-in-the-box,
//  a whistle and a plop for a present lost in the snow, a chime above the line and a ticking hold, sleigh
//  bells and hooves, gusts of wind, the take-off, and a music box playing "Deck the Halls" (Welsh,
//  traditional, public domain) with rests between; M turns the music off.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 18.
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
const SFX = {
  // the hook lets go: a metal clack and a little swish
  drop(t) { osc('square', 900, 500, t, 0.03, env(t, 0.025, 0.001, 0.03)); osc('triangle', 420, 260, t, 0.05, env(t, 0.05, 0.001, 0.05)); noise(t + 0.02, 0.18, 'bandpass', 1200, 500, 1, env(t + 0.02, 0.025, 0.04, 0.14)); },
  // a present reaches the hook: a clink and a shake of bells
  hook(t) { osc('triangle', 1400, 1300, t, 0.05, env(t, 0.03, 0.001, 0.05)); jingle(t + 0.03, 0.02, AU.bus, 3); },
  // a present lands: a cardboard thump, deeper for a big one (size 0 small .. 1 big), harder when faster (v 0..1); a knock on the deck
  thunk(t, v, size, deck) {
    const f = lerp(210, 120, size);
    osc('sine', f, f * 0.45, t, 0.12, env(t, 0.05 + 0.13 * v, 0.002, 0.12));
    noise(t, 0.07, 'lowpass', 700 + 900 * v, 300, 0.8, env(t, 0.04 + 0.08 * v, 0.002, 0.07));
    if (deck) osc('triangle', 330, 240, t, 0.06, env(t, 0.04 * (0.5 + v), 0.001, 0.06));
  },
  // foil: a crinkle
  crinkle(t) { for (let i = 0; i < 6; i++) { const d = i * 0.025 + Math.random() * 0.02; noise(t + d, 0.03, 'highpass', 4000 + Math.random() * 3000, 5000, 1.2, env(t + d, 0.03, 0.001, 0.03)); } },
  // a jack-in-the-box: boing!
  boing(t, v) { const f = 170 + 60 * v; osc('triangle', f, f * 2.4, t, 0.3, env(t, 0.1, 0.004, 0.3)); osc('sine', f / 2, f * 1.6, t, 0.26, env(t, 0.08, 0.003, 0.26)); tine(t + 0.12, 84, 0.025, AU.bus, 0.3); },
  // lost in the snow: a falling whistle, a soft plop, two sad little notes
  lost(t) { osc('sine', 1000, 300, t, 0.4, env(t, 0.035, 0.02, 0.38)); noise(t + 0.38, 0.22, 'lowpass', 900, 200, 0.7, env(t + 0.38, 0.12, 0.004, 0.22)); osc('sine', 90, 45, t + 0.38, 0.2, env(t + 0.38, 0.1, 0.004, 0.2)); tine(t + 0.6, 71, 0.03, AU.bus, 0.5); tine(t + 0.78, 67, 0.03, AU.bus, 0.8); },
  // over the line: a bright chime
  above(t) { bellNote(t, 84, 0.8, AU.bus, 1.2); tine(t + 0.05, 91, 0.025, AU.bus, 0.9); },
  // the hold counting: a tick each second, climbing
  tick(t, n) { bellNote(t, [79, 83, 86][clamp(n, 0, 2)], 0.6, AU.bus, 0.5); },
  // the pile moved: the count starts over
  wobble(t) { osc('triangle', 300, 220, t, 0.18, env(t, 0.04, 0.01, 0.17)); },
  // the reindeer stamping
  stamp(t, v) { stomp(t, 0.05 * v, AU.bus); jingle(t + 0.01, 0.008 * v, AU.bus, 2); },
  // a sleigh trots in: hooves and bells
  arrive(t) { for (let i = 0; i < 6; i++) { stomp(t + i * 0.16, 0.04 + 0.01 * (i % 2), AU.bus); jingle(t + i * 0.16, 0.025, AU.bus, 3); } },
  // the windsock swings round: a rising whoosh; the gust itself is the wind bed (windLevel)
  windWarn(t) { noise(t, 1.3, 'bandpass', 300, 900, 0.8, env(t, 0.05, 0.6, 0.7)); },
  // the sleigh is loaded: sleigh bells and a music-box flourish
  win(t) {
    jingle(t, 0.05, AU.bus, 8);
    [67, 71, 74, 79, 83, 86].forEach((m, k) => tine(t + 0.1 + k * 0.07, m, 0.05, AU.bus, 1.2));
    for (const m of [55, 59, 62]) osc('triangle', mtof(m), mtof(m), t + 0.1, 1.4, env(t + 0.1, 0.04, 0.02, 1.4));
  },
  // up and away: a rising shimmer of bells and a whoosh
  takeoff(t) {
    noise(t, 1.6, 'bandpass', 400, 2400, 0.7, env(t, 0.06, 0.4, 1.2));
    for (let i = 0; i < 18; i++) jingle(t + i * 0.07, 0.035 - i * 0.0012, AU.bus, 2);
    [74, 79, 83, 86, 91].forEach((m, k) => tine(t + 0.3 + k * 0.1, m, 0.035, AU.bus, 1));
  },
  // three presents in the snow
  fail(t) { [72, 67, 64, 60].forEach((m, k) => tine(t + k * 0.18, m, 0.045, AU.bus, 0.9)); osc('triangle', mtof(48), mtof(43), t + 0.5, 0.9, env(t + 0.5, 0.05, 0.02, 0.9)); },
  click(t) { osc('triangle', 900, 700, t, 0.03, env(t, 0.03, 0.001, 0.03)); },
  // the last sleigh away: a big chord, a cascade of bells
  finale(t) {
    osc('triangle', mtof(43), mtof(43), t, 3, env(t, 0.14, 0.01, 3)); osc('triangle', mtof(55), mtof(55), t, 2.5, env(t, 0.07, 0.01, 2.5));
    for (const m of [67, 71, 74, 79, 83, 86, 91]) tine(t, m, 0.05, AU.bus, 3.2);
    for (let i = 0; i < 24; i++) jingle(t + i * 0.06, 0.03 + i * 0.002, AU.bus, 2);
  },
  sparkle(t) { for (let i = 0; i < 10; i++) { const d = i * 0.04, f = 2600 + Math.random() * 2600; osc('sine', f, f, t + d, 0.16, env(t + d, 0.02, 0.002, 0.16)); } },
};

// ---- the music box: "Deck the Halls" in G (Welsh, traditional, public domain), [midi, beats], with a soft bass
// note every half bar. A rest, then again. Scheduled a little ahead on the audio clock.
const A_LINE = [[74, 1.5], [72, .5], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [69, .5], [71, .5], [72, .5], [69, .5], [71, 1.5], [69, .5], [67, 1], [66, 1], [67, 2]];
const TUNE_DECK = { bpm: 112, half: 2,
  notes: [...A_LINE, ...A_LINE,
    [69, 1.5], [71, .5], [72, 1], [69, 1], [71, 1.5], [72, .5], [74, 1], [69, 1], [71, .5], [73, .5], [74, 1], [76, .5], [78, .5], [79, 1], [78, 1], [76, 1], [74, 2],
    [74, 1.5], [72, .5], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [76, .5], [76, .5], [76, .5], [76, .5], [74, 1.5], [72, .5], [71, 1], [69, 1], [67, 2]],
  bass: [43, 43, 43, 43, 38, 43, 38, 43, 43, 43, 43, 43, 38, 43, 38, 43, 38, 38, 38, 38, 45, 45, 38, 38, 43, 43, 43, 43, 48, 38, 38, 43] };
const MUSIC_REST = 12;   // seconds between plays
function musicStart(delay = 1.2) {
  if (!live() || AU.music || !AU.musicOn) return;
  const g = AU.ctx.createGain(); g.gain.value = 1; g.connect(AU.bus);
  AU.music = { g, i: 0, beat: 0, t0: AU.ctx.currentTime + delay };
}
function musicStop(s = 0.4) {
  const Mu = AU.music; AU.music = null; if (!Mu || !live()) return;
  const t = AU.ctx.currentTime; Mu.g.gain.cancelScheduledValues(t); Mu.g.gain.setValueAtTime(Mu.g.gain.value, t); Mu.g.gain.linearRampToValueAtTime(0.0001, t + s);
  setTimeout(() => { try { Mu.g.disconnect(); } catch (e) {} }, s * 1000 + 300);
}
function musicPump() {
  const Mu = AU.music; if (!Mu || !live()) return;
  const horizon = AU.ctx.currentTime + 0.5, T = TUNE_DECK, spb = 60 / T.bpm;
  for (;;) {
    if (Mu.i >= T.notes.length) { Mu.t0 = Mu.t0 + Mu.beat * spb + MUSIC_REST; Mu.i = 0; Mu.beat = 0; continue; }
    const t = Mu.t0 + Mu.beat * spb; if (t > horizon) break;
    const [m, d] = T.notes[Mu.i];
    tine(t, m, 0.03, Mu.g, Math.min(2, d * spb * 2.2));
    const hb = Mu.beat / T.half;
    if (Math.abs(hb - Math.round(hb)) < 1e-6) { const bm = T.bass[Math.round(hb) % T.bass.length]; osc('triangle', mtof(bm), mtof(bm), t, spb * T.half * 0.85, env(t, 0.045, 0.01, spb * T.half * 0.85, Mu.g)); }
    Mu.beat += d; Mu.i++;
  }
}
function musicToggle(on) {
  AU.musicOn = on;
  try { localStorage.setItem('advent26-day19-music', on ? '1' : '0'); } catch (e) {}
  if (on) musicStart(0.3); else musicStop();
}
// a quiet winter wind under everything; windLevel(k) swells it for a gust (k 0..1)
function windOn() {
  if (!live() || AU.wind) return;
  const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.02, ctx.currentTime + 2);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09; const lg = ctx.createGain(); lg.gain.value = 0.011; lfo.connect(lg); lg.connect(g.gain);
  s.connect(f); f.connect(g); g.connect(AU.master); s.start(); lfo.start();
  AU.wind = { s, g, f, k: 0 };
}
function windLevel(k) {
  const w = AU.wind; if (!w || !live() || Math.abs(k - w.k) < 0.02) return;
  w.k = k; const t = AU.ctx.currentTime;
  w.g.gain.setTargetAtTime(0.02 + 0.07 * k, t, 0.3); w.f.frequency.setTargetAtTime(420 + 500 * k, t, 0.3);
}
