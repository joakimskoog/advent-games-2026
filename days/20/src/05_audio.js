// =====================================================================================
//  Sound: Web Audio synth, no files. Paper rustles as you pick a present up and turn it, a cardboard thump (deeper for
//  bigger presents) as one lands in the sack, a "nuh-uh" when it doesn't fit, sleigh bells for the stuffer, a zip and a
//  pop as the drawstring pulls tight, a kitten's mew, and a quiet music box playing Good King Wenceslas (public domain)
//  with rests between plays; M turns the music off.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 16.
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
// a rustle of wrapping paper: a few soft noise crackles
function rustle(t, v, out, n = 4, f = 3200) { for (let i = 0; i < n; i++) { const d = i * 0.018 + Math.random() * 0.012; noise(t + d, 0.035, 'bandpass', f + Math.random() * 1800, f * 0.8, 1.2, env(t + d, v * (0.6 + Math.random() * 0.4), 0.002, 0.035, out)); } }
const SFX = {
  // picking a present up: paper and a little lift
  pick(t) { rustle(t, 0.05, AU.bus, 3); osc('sine', 520, 700, t, 0.07, env(t, 0.03, 0.004, 0.07)); },
  // a present lands in the sack: a soft cardboard thump, deeper for bigger ones, and the burlap settling
  place(t, size = 4, stuffer = false) {
    const f = 190 - size * 18;
    osc('sine', f, f * 0.55, t, 0.16, env(t, 0.16, 0.003, 0.16)); noise(t, 0.09, 'lowpass', 900, 350, 0.8, env(t, 0.09, 0.002, 0.09)); rustle(t + 0.03, 0.025, AU.bus, 2, 2200);
    if (stuffer) { jingle(t + 0.02, 0.05, AU.bus, 6); [84, 88, 91, 96].forEach((m, k) => bellNote(t + 0.05 + k * 0.06, m, 0.55, AU.bus, 0.7)); }
  },
  // back onto the bench
  back(t) { noise(t, 0.14, 'bandpass', 2400, 1200, 1.2, env(t, 0.035, 0.03, 0.11)); osc('sine', 600, 420, t, 0.1, env(t, 0.02, 0.005, 0.1)); },
  // a quarter turn: a papery flick
  turn(t) { osc('triangle', 880, 1180, t, 0.05, env(t, 0.035, 0.002, 0.05)); rustle(t, 0.03, AU.bus, 2, 4200); },
  // it doesn't fit there: a little "nuh-uh"
  nope(t) { osc('triangle', 330, 300, t, 0.05, env(t, 0.05, 0.003, 0.05)); osc('triangle', 250, 230, t + 0.08, 0.07, env(t + 0.08, 0.05, 0.003, 0.07)); },
  // emptying the sack: everything tumbles back out
  empty(t) { for (let i = 0; i < 5; i++) { const d = i * 0.05; osc('sine', 160 - i * 8, 90, t + d, 0.1, env(t + d, 0.07, 0.003, 0.1)); } rustle(t, 0.04, AU.bus, 6, 2600); },
  // a new sack drops onto the snow
  arrive(t) { osc('sine', 130, 60, t + 0.32, 0.2, env(t + 0.32, 0.14, 0.004, 0.2)); noise(t + 0.32, 0.12, 'lowpass', 800, 300, 0.7, env(t + 0.32, 0.1, 0.004, 0.12)); jingle(t + 0.34, 0.02, AU.bus, 3); },
  // everything that has to go in is in: a rising chime
  packed(t) { [67, 71, 74, 79].forEach((m, k) => tine(t + k * 0.07, m, 0.05, AU.bus, 0.9)); },
  // the flaps close
  rustle(t) { rustle(t, 0.06, AU.bus, 10, 1800); noise(t, 0.5, 'bandpass', 700, 1400, 0.8, env(t, 0.04, 0.2, 0.3)); },
  // the drawstring pulls tight: a zip, a pop
  tie(t) { noise(t, 0.22, 'bandpass', 900, 4200, 2, env(t, 0.06, 0.18, 0.04)); osc('sine', 700, 1200, t + 0.2, 0.06, env(t + 0.2, 0.06, 0.002, 0.06)); },
  // the sack hops: a heavy soft thump and a jingle of the presents inside
  thump(t, v = 1) { osc('sine', 110, 48, t, 0.2, env(t, 0.18 * v, 0.004, 0.2)); noise(t, 0.08, 'lowpass', 600, 250, 0.7, env(t, 0.1 * v, 0.003, 0.08)); jingle(t + 0.02, 0.025 * v, AU.bus, 3); },
  // the kitten, woken up: a small "mew" (a sine that rises and falls, with a little vibrato)
  mew(t) {
    const o = AU.ctx.createOscillator(), g = env(t, 0.07, 0.03, 0.32), lfo = AU.ctx.createOscillator(), lg = AU.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(1150, t + 0.09); o.frequency.exponentialRampToValueAtTime(620, t + 0.34);
    lfo.frequency.value = 28; lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
    const f = AU.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.2;
    o.connect(f); f.connect(g); o.start(t); o.stop(t + 0.4); lfo.start(t); lfo.stop(t + 0.4);
  },
  // a sack tied up: bells and a music-box flourish (a bigger one for a perfect pack)
  win(t, perfect) {
    jingle(t, 0.05, AU.bus, 8);
    const run = perfect ? [67, 71, 74, 79, 83, 86, 91] : [67, 71, 74, 79, 83];
    run.forEach((m, k) => tine(t + 0.08 + k * 0.07, m, 0.05, AU.bus, 1.2));
    for (const m of [55, 59, 62]) osc('triangle', mtof(m), mtof(m), t + 0.08, 1.3, env(t + 0.08, 0.04, 0.02, 1.3));
  },
  // a tied sack whisked up to the sleigh
  whoosh(t, k = 0) { noise(t, 0.4, 'bandpass', 500, 3600, 1.2, env(t, 0.05, 0.15, 0.25)); tine(t + 0.45, 86 + k * 2, 0.035, AU.bus, 0.9); },
  // the sleigh crossing the moon: sleigh bells all the way across
  sleigh(t, dur) { for (let i = 0; i < dur * 7; i++) { const d = i / 7; jingle(t + d, 0.022 * Math.sin(PI * (d / dur)) + 0.004, AU.bus, 2); } },
  click(t) { osc('triangle', 900, 700, t, 0.03, env(t, 0.03, 0.001, 0.03)); },
  // Merry Christmas: a big chord, a rising gliss of bells, a shimmer
  finale(t) {
    osc('triangle', mtof(43), mtof(43), t, 3, env(t, 0.16, 0.01, 3)); osc('triangle', mtof(55), mtof(55), t, 2.5, env(t, 0.08, 0.01, 2.5));
    for (const m of [67, 71, 74, 79, 83, 86, 91]) tine(t, m, 0.05, AU.bus, 3.2);
    for (let i = 0; i < 24; i++) jingle(t + i * 0.06, 0.03 + i * 0.002, AU.bus, 2);
    noise(t, 2.4, 'bandpass', 400, 5000, 0.9, env(t, 0.06, 0.8, 1.6));
  },
  sparkle(t) { for (let i = 0; i < 10; i++) { const d = i * 0.04, f = 2600 + Math.random() * 2600; osc('sine', f, f, t + d, 0.16, env(t + d, 0.02, 0.002, 0.16)); } },
};

// ---- the music box: Good King Wenceslas in G (the tune from Piae Cantiones, 1582; words by J. M. Neale, 1853; public
// domain), [midi, beats], a soft bass note on each bar's first beat. It plays, rests, plays again.
// Scheduled a little ahead on the audio clock, a note at a time.
const TUNES = [
  { name: 'Good King Wenceslas', bpm: 108, bar: 4, pickup: 0, bass: [43, 43, 50, 43, 43, 43, 50, 43, 50, 43, 50, 43, 50, 50, 43, 48, 43],
    notes: [
      [67, 1], [67, 1], [67, 1], [69, 1], [67, 1], [67, 1], [62, 2], [64, 1], [62, 1], [64, 1], [66, 1], [67, 2], [67, 2],
      [67, 1], [67, 1], [67, 1], [69, 1], [67, 1], [67, 1], [62, 2], [64, 1], [62, 1], [64, 1], [66, 1], [67, 2], [67, 2],
      [74, 1], [72, 1], [71, 1], [69, 1], [71, 1], [69, 1], [67, 2], [64, 1], [62, 1], [64, 1], [66, 1], [67, 2], [67, 2],
      [62, 1], [62, 1], [64, 1], [66, 1], [67, 1], [67, 1], [69, 2], [74, 1], [72, 1], [71, 1], [69, 1], [67, 2], [72, 2], [67, 4]] },
];
const MUSIC_REST = 12;   // seconds between plays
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
function musicPump() {
  const M = AU.music; if (!M || !live()) return;
  const horizon = AU.ctx.currentTime + 0.5;
  for (;;) {
    const T = TUNES[M.tune], spb = 60 / T.bpm;
    if (M.i >= T.notes.length) {
      // a rest, then the other carol
      const end = M.t0 + M.beat * spb;
      M.tune = (M.tune + 1) % TUNES.length; M.i = 0; M.beat = 0; M.t0 = end + MUSIC_REST; continue;
    }
    const t = M.t0 + M.beat * spb; if (t > horizon) break;
    const [m, d] = T.notes[M.i];
    tine(t, m, 0.03, M.g, Math.min(2.2, d * spb * 2.2));
    // a soft bass note at the start of each bar (after the pickup)
    const b = M.beat - T.pickup;
    if (b >= 0 && Math.abs(b / T.bar - Math.round(b / T.bar)) < 1e-6) { const bm = T.bass[Math.round(b / T.bar) % T.bass.length]; osc('triangle', mtof(bm), mtof(bm), t, spb * T.bar * 0.9, env(t, 0.05, 0.01, spb * T.bar * 0.9, M.g)); }
    M.beat += d; M.i++;
  }
}
function musicToggle(on) {
  AU.musicOn = on;
  try { localStorage.setItem('advent26-day20-music', on ? '1' : '0'); } catch (e) {}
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
