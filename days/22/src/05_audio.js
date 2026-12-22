// =====================================================================================
//  Sound: Web Audio synth, no files. One bed that never stops: the market (a murmur of voices that swells with the
//  crowd, a sleigh's bells passing now and then). Over it: the shop bell as someone steps up, the clack of a toy off
//  the shelf, paper rustling and creasing (a rising note for each good fold, a dull bonk for a miss, a crunch when it
//  crumples), the zip of a ribbon, coins for a gift handed over, a "hmph" for a wrong one, the church clock striking
//  the hour, Santa's ho ho ho, and a music box playing Joy to the World (Lowell Mason's 1839 tune; public domain).
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 21.
// =====================================================================================
const AU = { ctx: null, bus: null, master: null, noise: null, route: null, routeErr: '', last: {}, music: null, bed: null, musicOn: true };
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
// every sound has a minimum gap so mashing doesn't pile up voices
function sfx(name, gap = 0.03, ...a) {
  if (!live()) return;
  const t = AU.ctx.currentTime; if ((AU.last[name] || 0) + gap > t) return; AU.last[name] = t;
  SFX[name](t, ...a);
}
// a bell: a struck partial series (church bells at dawn, the warning chime)
function bell(t, f, v, out, dur = 3) {
  for (const [k, a, d] of [[0.5, 0.5, 1.4], [1, 1, 1], [1.19, 0.45, 0.7], [1.5, 0.35, 0.6], [2, 0.3, 0.5], [2.74, 0.15, 0.3]]) osc('sine', f * k, f * k, t, dur * d, env(t, v * a, 0.004, dur * d, out));
}
// a crackle: a few sharp ticks of noise
function crackle(t, v, out, n = 3) { for (let i = 0; i < n; i++) { const d = Math.random() * 0.08; noise(t + d, 0.012, 'highpass', 2000 + Math.random() * 3000, 2500, 0.7, env(t + d, v * (0.5 + Math.random() * 0.5), 0.0005, 0.012, out)); } }
// a voice-like grunt: a buzzy tone through two vowel formants (the customers' "hmph", Santa's "ho")
function voice(t, f0, f1, dur, v, formants = [600, 1000], out) {
  const o = AU.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = env(t, v, 0.02, dur, out);
  for (const f of formants) { const b = AU.ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 6; o.connect(b); b.connect(g); }
  o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  click(t) { osc('triangle', 900, 700, t, 0.03, env(t, 0.03, 0.001, 0.03)); },
  // the shop bell on the counter as someone steps up
  ding(t) { tine(t, 88, 0.05, AU.bus, 1.2); tine(t + 0.09, 93, 0.035, AU.bus, 1); },
  // a toy off the shelf: a wooden clack
  grabToy(t) { osc('triangle', 520, 380, t, 0.05, env(t, 0.06, 0.002, 0.05)); noise(t, 0.02, 'bandpass', 2400, 2400, 2, env(t, 0.05, 0.001, 0.02)); },
  // paper off the roll, a ribbon off its spool
  grabPaper(t) { noise(t, 0.16, 'highpass', 2600, 4200, 0.8, env(t, 0.06, 0.01, 0.15)); noise(t + 0.05, 0.05, 'bandpass', 5000, 5000, 3, env(t + 0.05, 0.03, 0.002, 0.04)); },
  grabRibbon(t) { noise(t, 0.12, 'bandpass', 1500, 5000, 2, env(t, 0.05, 0.02, 0.1)); },
  // set down on the table
  place(t) { osc('sine', 200, 140, t, 0.07, env(t, 0.09, 0.002, 0.07)); noise(t, 0.03, 'bandpass', 900, 700, 1.5, env(t, 0.03, 0.001, 0.03)); },
  layPaper(t) { noise(t, 0.3, 'bandpass', 3000, 1800, 0.9, env(t, 0.06, 0.03, 0.26)); },
  // a fold: the crease, and a note that climbs with each good one
  foldHit(t, n = 1) { noise(t, 0.06, 'highpass', 3500, 2500, 1, env(t, 0.08, 0.002, 0.06)); tine(t + 0.01, [79, 83, 86][clamp(n - 1, 0, 2)], 0.06, AU.bus, 0.8); },
  foldMiss(t) { osc('sine', 150, 90, t, 0.12, env(t, 0.12, 0.003, 0.12)); noise(t, 0.12, 'lowpass', 1200, 400, 0.8, env(t, 0.05, 0.003, 0.11)); },
  folded(t, neat) { for (const [k, m] of (neat ? [83, 88, 91, 95] : [83, 88]).entries()) tine(t + k * 0.06, m, 0.045, AU.bus, 1); },
  // crumpled: a long crunch of paper
  crumple(t) { for (let i = 0; i < 14; i++) { const d = i * 0.03 + Math.random() * 0.02; noise(t + d, 0.03, 'bandpass', 1500 + Math.random() * 3000, 1800, 1.2, env(t + d, 0.06 * (1 - i / 16), 0.001, 0.03)); } osc('sine', 120, 70, t, 0.2, env(t, 0.06, 0.004, 0.2)); },
  // a ribbon tied: a zip and a pluck
  tie(t) { noise(t, 0.16, 'bandpass', 1200, 4500, 3, env(t, 0.05, 0.03, 0.12)); osc('triangle', 660, 660, t + 0.17, 0.2, env(t + 0.17, 0.05, 0.002, 0.2)); },
  lift(t) { noise(t, 0.12, 'bandpass', 700, 1600, 1, env(t, 0.03, 0.03, 0.09)); },
  // a gift handed over: coins into the tin, a happy little "mm!"
  coins(t, n = 2) { for (let i = 0; i < n; i++) { const d = i * 0.07; tine(t + d, 96 + (i % 3) * 3, 0.03, AU.bus, 0.4); noise(t + d, 0.02, 'highpass', 7000, 7000, 1, env(t + d, 0.04, 0.001, 0.02)); } },
  thanks(t) { voice(t, 260, 330, 0.16, 0.05, [700, 1200]); voice(t + 0.17, 340, 300, 0.2, 0.045, [600, 1400]); },
  order(t) { tine(t, 84, 0.05, AU.bus, 0.9); tine(t + 0.1, 88, 0.05, AU.bus, 0.9); tine(t + 0.2, 91, 0.05, AU.bus, 1.2); jingle(t + 0.2, 0.05, AU.bus, 4); },
  // a wrong gift: "hmph"; someone walks off: a grumble
  hmph(t) { voice(t, 190, 140, 0.24, 0.07, [500, 900]); },
  grumble(t) { voice(t, 140, 100, 0.4, 0.06, [450, 800]); voice(t + 0.3, 120, 95, 0.3, 0.04, [400, 750]); },
  bin(t) { osc('sine', 110, 60, t, 0.14, env(t, 0.12, 0.003, 0.14)); noise(t, 0.12, 'bandpass', 1200, 600, 1, env(t, 0.05, 0.003, 0.12)); },
  nope(t) { osc('triangle', 330, 300, t, 0.05, env(t, 0.04, 0.003, 0.05)); osc('triangle', 250, 230, t + 0.08, 0.07, env(t + 0.08, 0.04, 0.003, 0.07)); },
  // the church clock strikes the hour (n strikes), the hour's end: a fanfare of bells, or a falling tone
  strike(t, n = 4) { for (let i = 0; i < n; i++) bell(t + i * 0.9, 220, 0.05, AU.bus, 2.4); },
  win(t) { [72, 76, 79, 84].forEach((m, i) => bellNote(t + i * 0.12, m, 1, AU.bus, 1.2)); jingle(t + 0.4, 0.06, AU.bus, 6); },
  lose(t) { osc('triangle', 196, 98, t, 1.4, env(t, 0.1, 0.02, 1.4)); osc('sine', 147, 73, t + 0.15, 1.4, env(t + 0.15, 0.07, 0.02, 1.3)); },
  tick(t) { osc('triangle', 1500, 1500, t, 0.02, env(t, 0.025, 0.001, 0.02)); },
  rush(t) { jingle(t, 0.08, AU.bus, 8); [76, 79, 83].forEach((m, i) => tine(t + i * 0.08, m, 0.04, AU.bus, 0.8)); },
  // Santa: ho, ho, ho, and sleigh bells
  santa(t) { for (let i = 0; i < 3; i++) voice(t + i * 0.32, 120, 100, 0.24, 0.09, [500, 800]); jingle(t + 1, 0.07, AU.bus, 10); },
  sleigh(t) { for (let i = 0; i < 10; i++) jingle(t + i * 0.18 + Math.random() * 0.03, 0.025 * Math.sin(i / 10 * PI + 0.2), AU.bus, 3); },
};

// ---- the bed: the market's murmur (it swells with the crowd), set every frame
function bedsOn() {
  if (!live() || AU.bed) return;
  const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true; s.start(0, Math.random() * 1.5);
  const b1 = ctx.createBiquadFilter(), b2 = ctx.createBiquadFilter(), g = ctx.createGain();
  b1.type = 'bandpass'; b1.frequency.value = 520; b1.Q.value = 1.4; b2.type = 'bandpass'; b2.frequency.value = 1300; b2.Q.value = 2; g.gain.value = 0;
  s.connect(b1); s.connect(b2); b1.connect(g); b2.connect(g); g.connect(AU.master);
  AU.bed = { g, b1, b2, sw: 0, sleighT: 14 };
}
// crowd 0..1 (how busy it is), dt
function bedsSet(crowd, dt) {
  const B = AU.bed; if (!B || !live()) return;
  const t = AU.ctx.currentTime; B.sw += dt;
  B.g.gain.setTargetAtTime(0.008 + 0.016 * crowd * (0.75 + 0.25 * Math.sin(B.sw * 0.7) * Math.sin(B.sw * 1.9)), t, 0.3);
  B.b1.frequency.setTargetAtTime(480 + 90 * Math.sin(B.sw * 1.3), t, 0.2);
  B.sleighT -= dt; if (B.sleighT <= 0) { B.sleighT = 22 + Math.random() * 20; sfx('sleigh', 1); }
}

// ---- the music box: Joy to the World in D (Lowell Mason, 1839, after Handel; public domain), [midi, beats] in 2/4,
// a soft bass note on each bar's first beat. It plays, rests, plays again. Scheduled a little ahead, a note at a time.
const TUNES = [{ name: 'Joy to the World', bpm: 96, bar: 2, pickup: 0,
  bass: [50, 50, 55, 50, 57, 50, 57, 50, 50, 55, 57, 50, 50, 55, 57, 50, 50, 55, 57, 50, 50, 57, 50, 50],
  notes: [[74, 1], [73, 0.75], [71, 0.25], [69, 1.5], [67, 0.5], [66, 1], [64, 1], [62, 1.5], [69, 0.5],
    [71, 1.5], [71, 0.5], [73, 1.5], [73, 0.5], [74, 1.5], [74, 0.5],
    [74, 0.5], [73, 0.5], [71, 0.5], [69, 0.5], [69, 0.75], [67, 0.25], [66, 0.5], [74, 0.5],
    [74, 0.5], [73, 0.5], [71, 0.5], [69, 0.5], [69, 0.75], [67, 0.25], [66, 0.5], [66, 0.5],
    [66, 0.5], [66, 0.5], [66, 0.5], [66, 0.25], [67, 0.25], [69, 1.5], [67, 0.25], [66, 0.25],
    [64, 0.5], [64, 0.5], [64, 0.5], [64, 0.25], [66, 0.25], [67, 1.5], [66, 0.25], [64, 0.25],
    [62, 0.5], [74, 1], [71, 0.5], [69, 0.75], [67, 0.25], [66, 0.5], [67, 0.5], [66, 1], [64, 1], [62, 2]] }];
const MUSIC_REST = 16;   // seconds between plays
function musicStart(delay = 1.5) {
  if (!live() || AU.music || !AU.musicOn) return;
  const g = AU.ctx.createGain(); g.gain.value = 1; g.connect(AU.bus);
  AU.music = { g, tune: 0, i: 0, beat: 0, t0: AU.ctx.currentTime + delay };
}
function musicStop(s = 0.4) {
  const M = AU.music; AU.music = null; if (!M || !live()) return;
  const t = AU.ctx.currentTime; M.g.gain.cancelScheduledValues(t); M.g.gain.setValueAtTime(M.g.gain.value, t); M.g.gain.linearRampToValueAtTime(0.0001, t + s);
  setTimeout(() => { try { M.g.disconnect(); } catch (e) {} }, s * 1000 + 300);
}
// duck: 0..1, how far the music steps back (when the hour is lost)
function musicPump(duck = 0) {
  const M = AU.music; if (!M || !live()) return;
  M.g.gain.setTargetAtTime(1 - 0.8 * duck, AU.ctx.currentTime, 0.4);
  const horizon = AU.ctx.currentTime + 0.5;
  for (;;) {
    const T = TUNES[M.tune], spb = 60 / T.bpm;
    if (M.i >= T.notes.length) { const end = M.t0 + M.beat * spb; M.tune = (M.tune + 1) % TUNES.length; M.i = 0; M.beat = 0; M.t0 = end + MUSIC_REST; continue; }
    const t = M.t0 + M.beat * spb; if (t > horizon) break;
    const [m, d] = T.notes[M.i];
    tine(t, m, 0.024, M.g, Math.min(2.2, d * spb * 2.2));
    const b = M.beat - T.pickup;
    if (b >= 0 && Math.abs(b / T.bar - Math.round(b / T.bar)) < 1e-6) { const bm = T.bass[Math.round(b / T.bar) % T.bass.length]; osc('triangle', mtof(bm), mtof(bm), t, spb * T.bar * 0.9, env(t, 0.035, 0.01, spb * T.bar * 0.9, M.g)); }
    M.beat += d; M.i++;
  }
}
function musicToggle(on) {
  AU.musicOn = on;
  try { localStorage.setItem('advent26-day22-music', on ? '1' : '0'); } catch (e) {}
  if (on) musicStart(0.3); else musicStop();
}
