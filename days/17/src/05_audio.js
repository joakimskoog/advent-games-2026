// =====================================================================================
//  Sound: Web Audio synth, no files. Ice sounds for every slide (the elf's skates hiss, a present
//  scrapes), a knock on the boards, a soft thump on a snowman, a crunch on snow, a bell when a present
//  lands on a star (higher for each star filled), and a quiet music box playing two carols (both
//  traditional, public domain) with long rests between them; M turns the music off.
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
// the star bells climb a G major arpeggio, one step per present delivered in the level
const STAR_NOTES = [79, 83, 86, 91, 95];
const SFX = {
  // the elf's skates on the ice: a hiss that falls as it slows, as long as the slide (s)
  skate(t, dur) {
    const d = Math.max(0.08, dur);
    noise(t, d + 0.08, 'bandpass', 5200, 2600, 1.6, env(t, 0.05, 0.02, d + 0.06));
    noise(t, d * 0.6 + 0.05, 'highpass', 7000, 6000, 0.8, env(t, 0.018, 0.01, d * 0.6));
  },
  // a present sliding: a lower cardboard scrape
  scrape(t, dur) { const d = Math.max(0.08, dur); noise(t, d + 0.06, 'bandpass', 1500, 900, 1.2, env(t, 0.07, 0.015, d + 0.04)); },
  // the elf bumps a present: a papery thump with a jingle of the bow
  push(t) { osc('sine', 150, 80, t, 0.12, env(t, 0.14, 0.003, 0.12)); noise(t, 0.05, 'lowpass', 1600, 500, 0.8, env(t, 0.08, 0.002, 0.05)); jingle(t + 0.01, 0.018, AU.bus, 2); },
  // stopped by the rink boards: a hollow wooden knock
  knock(t, v = 1) { osc('sine', 210, 150, t, 0.09, env(t, 0.11 * v, 0.002, 0.09)); osc('triangle', 420, 330, t, 0.04, env(t, 0.04 * v, 0.001, 0.04)); noise(t, 0.03, 'bandpass', 1900, 1400, 2, env(t, 0.05 * v, 0.001, 0.03)); },
  // stopped by a snowman: a soft snowy thump
  bonk(t) { osc('sine', 110, 70, t, 0.14, env(t, 0.12, 0.004, 0.14)); noise(t, 0.12, 'lowpass', 700, 300, 0.7, env(t, 0.1, 0.004, 0.12)); },
  // caught by a snow patch: a crunch of a few grains
  crunch(t) { for (let i = 0; i < 4; i++) { const d = i * 0.025 + Math.random() * 0.01; noise(t + d, 0.04, 'bandpass', 1300 + Math.random() * 900, 900, 1.5, env(t + d, 0.06, 0.002, 0.04)); } },
  // a present lands on a star: a glockenspiel bell, higher for each star filled
  star(t, n) { const m = STAR_NOTES[clamp(n, 0, STAR_NOTES.length - 1)]; bellNote(t, m, 0.9, AU.bus, 1.2); tine(t + 0.06, m + 12, 0.025, AU.bus, 0.8); },
  // a present slides off a star again
  unstar(t) { bellNote(t, 74, 0.35, AU.bus, 0.3); },
  // nothing moves: a little "nuh-uh"
  blocked(t) { osc('triangle', 330, 300, t, 0.05, env(t, 0.04, 0.003, 0.05)); osc('triangle', 260, 240, t + 0.07, 0.06, env(t + 0.07, 0.04, 0.003, 0.06)); },
  // undo: a quick rising swish (time running backwards)
  undo(t) { noise(t, 0.16, 'bandpass', 900, 3600, 1.4, env(t, 0.05, 0.1, 0.06)); osc('sine', 520, 700, t, 0.1, env(t, 0.02, 0.05, 0.05)); },
  restart(t) { noise(t, 0.35, 'bandpass', 3000, 600, 1.1, env(t, 0.06, 0.05, 0.3)); [79, 74, 67].forEach((m, k) => tine(t + k * 0.06, m, 0.03, AU.bus, 0.4)); },
  hint(t) { [86, 91, 98].forEach((m, k) => tine(t + k * 0.07, m, 0.04, AU.bus, 0.5)); },
  // stuck: two soft low notes, a little sigh
  stuck(t) { tine(t, 64, 0.045, AU.bus, 0.6); tine(t + 0.18, 60, 0.045, AU.bus, 0.9); },
  // the level is done: bells and a music-box flourish
  win(t) {
    jingle(t, 0.05, AU.bus, 8);
    [67, 71, 74, 79, 83, 86].forEach((m, k) => tine(t + 0.1 + k * 0.07, m, 0.05, AU.bus, 1.2));
    for (const m of [55, 59, 62]) osc('triangle', mtof(m), mtof(m), t + 0.1, 1.4, env(t + 0.1, 0.04, 0.02, 1.4));
  },
  // a present lifts off into the sky: a rising whistle and a high bell
  lift(t, k) { osc('sine', 440 + k * 60, 1050 + k * 90, t, 0.26, env(t, 0.05, 0.02, 0.26)); tine(t + 0.5, 86 + k * 3, 0.035, AU.bus, 1); },
  click(t) { osc('triangle', 900, 700, t, 0.03, env(t, 0.03, 0.001, 0.03)); },
  // the star on the tree: a big chord, a rising gliss of bells, a shimmer
  finale(t) {
    osc('triangle', mtof(43), mtof(43), t, 3, env(t, 0.16, 0.01, 3)); osc('triangle', mtof(55), mtof(55), t, 2.5, env(t, 0.08, 0.01, 2.5));
    for (const m of [67, 71, 74, 79, 83, 86, 91]) tine(t, m, 0.05, AU.bus, 3.2);
    for (let i = 0; i < 24; i++) jingle(t + i * 0.06, 0.03 + i * 0.002, AU.bus, 2);
    noise(t, 2.4, 'bandpass', 400, 5000, 0.9, env(t, 0.06, 0.8, 1.6));
  },
  sparkle(t) { for (let i = 0; i < 10; i++) { const d = i * 0.04, f = 2600 + Math.random() * 2600; osc('sine', f, f, t + d, 0.16, env(t + d, 0.02, 0.002, 0.16)); } },
};

// ---- the music box: two carols in G (traditional, public domain), [midi, beats], a soft bass note on each bar's first beat.
// One plays, a long rest, then the other. Scheduled a little ahead on the audio clock, a note at a time.
const TUNES = [
  { name: 'We Wish You a Merry Christmas', bpm: 92, bar: 3, pickup: 1, bass: [43, 48, 50, 40, 48, 43, 48, 43],
    notes: [[62, 1], [67, 1], [67, .5], [69, .5], [67, .5], [66, .5], [64, 1], [64, 1], [64, 1], [69, 1], [69, .5], [71, .5], [69, .5], [67, .5], [66, 1], [62, 1], [62, 1],
      [71, 1], [71, .5], [72, .5], [71, .5], [69, .5], [67, 1], [64, 1], [62, .5], [62, .5], [64, 1], [69, 1], [66, 1], [67, 3]] },
  { name: 'Deck the Halls', bpm: 104, bar: 4, pickup: 0, bass: [43, 43, 50, 43, 43, 43, 50, 43, 50, 50, 50, 50, 43, 43, 48, 43],
    notes: [[74, 1.5], [72, .5], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [69, .5], [71, .5], [72, .5], [69, .5], [71, 1.5], [69, .5], [67, 1], [66, 1], [67, 2],
      [74, 1.5], [72, .5], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [69, .5], [71, .5], [72, .5], [69, .5], [71, 1.5], [69, .5], [67, 1], [66, 1], [67, 2],
      [69, 1.5], [71, .5], [72, 1], [69, 1], [71, 1.5], [72, .5], [74, 1], [69, 1], [71, .5], [72, .5], [74, 1], [76, .5], [78, .5], [79, 1], [78, 1], [76, 1], [74, 2],
      [74, 1.5], [72, .5], [71, 1], [69, 1], [67, 1], [69, 1], [71, 1], [67, 1], [76, .5], [76, .5], [76, .5], [76, .5], [74, 1.5], [72, .5], [71, 1], [69, 1], [67, 2]] },
];
const MUSIC_REST = 16;   // seconds between the carols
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
  try { localStorage.setItem('advent26-day17-music', on ? '1' : '0'); } catch (e) {}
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
