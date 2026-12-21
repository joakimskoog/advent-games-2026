// =====================================================================================
//  Sound: Web Audio synth, no files. Two beds that never stop: the wind (it rises in a gust, howls in a storm, and is
//  muffled when you're indoors) and the fire (a low roar and crackles, loud by the stove, faint outside, quieter as the
//  fuel runs down). Over them: footsteps crunching in snow (knocking on the floorboards indoors), twigs snapping as you
//  pick them up, the axe, a tree creaking over and crashing into the snow, wood going into the stove with a whoomp,
//  a heartbeat when you're freezing, the cat calling when the fire is low, an owl, wolves at midnight, church bells at
//  dawn, and a quiet music box playing The First Noel (traditional; public domain) with long rests between plays.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 20.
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
const SFX = {
  // a step: snow crunching outside, a knock on the floorboards inside
  step(t, ins = false, v = 1) {
    if (ins) { osc('sine', 180 + Math.random() * 30, 120, t, 0.05, env(t, 0.05 * v, 0.002, 0.05)); noise(t, 0.03, 'bandpass', 700, 500, 1.5, env(t, 0.02 * v, 0.001, 0.03)); return; }
    noise(t, 0.09, 'bandpass', 1100 + Math.random() * 700, 600, 0.9, env(t, 0.045 * v, 0.006, 0.08));
    crackle(t + 0.01, 0.012 * v, AU.bus, 2);
  },
  // a branch picked up: a dry twig snap
  pick(t) { noise(t, 0.02, 'highpass', 2500, 2500, 1, env(t, 0.09, 0.001, 0.02)); noise(t + 0.035, 0.02, 'bandpass', 1800, 1800, 2, env(t + 0.035, 0.05, 0.001, 0.025)); osc('triangle', 420, 380, t, 0.05, env(t, 0.02, 0.002, 0.05)); },
  // the axe biting into dead wood
  chop(t) { osc('sine', 150, 70, t, 0.12, env(t, 0.2, 0.002, 0.12)); noise(t, 0.06, 'bandpass', 1400, 600, 1.2, env(t, 0.14, 0.001, 0.06)); noise(t + 0.01, 0.15, 'bandpass', 3200, 2400, 3, env(t + 0.01, 0.025, 0.002, 0.15)); },
  // a tree goes over: a creak, then the crash into the snow
  fell(t) {
    const o = AU.ctx.createOscillator(), g = env(t, 0.045, 0.1, 0.5), f = AU.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600; f.Q.value = 4;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(140, t + 0.3); o.frequency.linearRampToValueAtTime(80, t + 0.55); o.connect(f); f.connect(g); o.start(t); o.stop(t + 0.7);
    noise(t + 0.5, 0.6, 'lowpass', 1800, 300, 0.7, env(t + 0.5, 0.2, 0.004, 0.55)); osc('sine', 90, 40, t + 0.5, 0.35, env(t + 0.5, 0.25, 0.003, 0.35));
    noise(t + 0.55, 0.8, 'bandpass', 3000, 1500, 0.8, env(t + 0.55, 0.04, 0.05, 0.7));
  },
  // wood into the stove: a soft whoomp and a burst of crackles (bigger for a log)
  feed(t, log = false) { noise(t, 0.35, 'lowpass', 200, 900, 0.8, env(t, log ? 0.2 : 0.12, 0.06, 0.3)); osc('sine', log ? 70 : 100, 50, t, 0.18, env(t, log ? 0.12 : 0.07, 0.003, 0.18)); crackle(t + 0.1, 0.05, AU.bus, log ? 8 : 4); },
  // wood stacked in the wood box: a hollow clunk
  stack(t) { osc('triangle', 240, 180, t, 0.08, env(t, 0.08, 0.002, 0.08)); osc('sine', 120, 100, t, 0.12, env(t, 0.08, 0.002, 0.12)); },
  // your arms are full, or the box is: a soft "nuh-uh"
  nope(t) { osc('triangle', 330, 300, t, 0.05, env(t, 0.04, 0.003, 0.05)); osc('triangle', 250, 230, t + 0.08, 0.07, env(t + 0.08, 0.04, 0.003, 0.07)); },
  // a gust: a swell of wind
  gust(t) { noise(t, 2.4, 'bandpass', 300, 900, 0.7, env(t, 0.09, 0.8, 1.6)); },
  // a storm is coming: a low bell, twice, and the wind starting to rise
  warn(t) { bell(t, 196, 0.06, AU.bus, 3); bell(t + 0.9, 165, 0.06, AU.bus, 3.5); noise(t, 4, 'bandpass', 250, 700, 0.6, env(t, 0.05, 2, 2)); },
  // you collapse: a heavy heartbeat, everything muffled
  collapse(t) { for (let i = 0; i < 2; i++) osc('sine', 60, 38, t + i * 0.32, 0.25, env(t + i * 0.32, 0.25, 0.005, 0.25)); noise(t, 0.4, 'lowpass', 500, 150, 0.7, env(t, 0.12, 0.01, 0.4)); },
  wake(t) { osc('sine', 330, 392, t, 0.8, env(t, 0.03, 0.2, 0.6)); osc('sine', 494, 494, t + 0.2, 0.8, env(t + 0.2, 0.02, 0.2, 0.6)); },
  // a heartbeat when you're freezing
  heart(t, v = 1) { osc('sine', 62, 40, t, 0.14, env(t, 0.16 * v, 0.004, 0.14)); osc('sine', 58, 38, t + 0.24, 0.12, env(t + 0.24, 0.11 * v, 0.004, 0.12)); },
  // the cat calls: "mrrow?" (louder when you're near it)
  meow(t, v = 1) {
    const o = AU.ctx.createOscillator(), g = env(t, 0.07 * v, 0.04, 0.42), lfo = AU.ctx.createOscillator(), lg = AU.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(900, t + 0.14); o.frequency.exponentialRampToValueAtTime(560, t + 0.45);
    lfo.frequency.value = 26; lg.gain.value = 14; lfo.connect(lg); lg.connect(o.frequency);
    const f = AU.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.3;
    o.connect(f); f.connect(g); o.start(t); o.stop(t + 0.5); lfo.start(t); lfo.stop(t + 0.5);
  },
  // an owl, far off: hoo, hoo-hoo
  owl(t) { for (const [d, f, l] of [[0, 380, 0.4], [0.7, 400, 0.18], [0.92, 360, 0.5]]) { const o = osc('sine', f, f * 0.93, t + d, l, env(t + d, 0.05, 0.05, l)); void o; } },
  // wolves at midnight: two long howls, far away
  wolves(t) {
    for (const [d, f0, f1, v] of [[0, 380, 520, 0.05], [1.3, 440, 600, 0.04]]) {
      const o = AU.ctx.createOscillator(), g = env(t + d, v, 0.5, 2.2), lfo = AU.ctx.createOscillator(), lg = AU.ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f0, t + d); o.frequency.linearRampToValueAtTime(f1, t + d + 0.7); o.frequency.linearRampToValueAtTime(f1 * 0.95, t + d + 1.8); o.frequency.linearRampToValueAtTime(f0 * 0.8, t + d + 2.7);
      lfo.frequency.value = 5; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency);
      o.connect(g); o.start(t + d); o.stop(t + d + 2.8); lfo.start(t + d); lfo.stop(t + d + 2.8);
    }
  },
  // the hours: a soft chime from the clock on the wall (indoors) or the bells of the far church (at the turn of a watch)
  hour(t) { tine(t, 79, 0.03, AU.bus, 1.6); },
  watch(t) { bell(t, 262, 0.04, AU.bus, 3); bell(t + 0.7, 330, 0.035, AU.bus, 3); },
  // dawn: the church bells ring the morning in, and the birds wake
  bells(t) { [392, 330, 294, 262, 392, 294, 330, 262].forEach((f, i) => bell(t + i * 0.7, f / 2, 0.06, AU.bus, 4)); },
  chirp(t) { for (let i = 0; i < 3; i++) { const d = i * 0.13 + Math.random() * 0.04, f = 2600 + Math.random() * 900; osc('sine', f, f * 1.25, t + d, 0.07, env(t + d, 0.025, 0.004, 0.07)); } },
  // the sun returns: a big warm chord and a rising run of tines
  dawn(t) {
    osc('triangle', mtof(38), mtof(38), t, 4, env(t, 0.14, 0.4, 3.6)); osc('triangle', mtof(50), mtof(50), t, 3.5, env(t, 0.08, 0.4, 3.1));
    for (const [k, m] of [62, 66, 69, 74, 78, 81, 86].entries()) tine(t + 0.2 + k * 0.12, m, 0.05, AU.bus, 2.6);
    noise(t, 3, 'bandpass', 400, 4000, 0.8, env(t, 0.04, 1.2, 1.8));
  },
  // the night lost: a low falling tone
  lose(t) { osc('triangle', 196, 98, t, 1.4, env(t, 0.1, 0.02, 1.4)); osc('sine', 147, 73, t + 0.15, 1.4, env(t + 0.15, 0.07, 0.02, 1.3)); },
  click(t) { osc('triangle', 900, 700, t, 0.03, env(t, 0.03, 0.001, 0.03)); },
};

// ---- the beds: wind and fire, set every frame
function bedsOn() {
  if (!live() || AU.wind) return;
  const ctx = AU.ctx, mk = () => { const s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true; s.start(0, Math.random() * 1.5); return s; };
  // the wind: noise through a moving band, then a lowpass that closes when you're indoors
  const ws = mk(), wb = ctx.createBiquadFilter(), wl = ctx.createBiquadFilter(), wg = ctx.createGain();
  wb.type = 'bandpass'; wb.frequency.value = 420; wb.Q.value = 0.7; wl.type = 'lowpass'; wl.frequency.value = 3000; wg.gain.value = 0;
  ws.connect(wb); wb.connect(wl); wl.connect(wg); wg.connect(AU.master);
  // the fire: a low roar
  const fs = mk(), fl = ctx.createBiquadFilter(), fg = ctx.createGain(); fl.type = 'lowpass'; fl.frequency.value = 320; fg.gain.value = 0;
  fs.connect(fl); fl.connect(fg); fg.connect(AU.master);
  AU.wind = { wb, wl, wg, fl, fg, crk: 0, swirl: 0 };
}
// wind 0..1 (calm 0.15, gust 0.5, storm 1), indoors 0/1, fire 0..1 (how loud the fire is where you are), dt
function bedsSet(wind, indoors, fire, dt) {
  const B = AU.wind; if (!B || !live()) return;
  const t = AU.ctx.currentTime; B.swirl += dt * (0.4 + wind);
  B.wg.gain.setTargetAtTime(0.012 + 0.13 * wind * (indoors ? 0.45 : 1), t, 0.25);
  B.wb.frequency.setTargetAtTime(320 + 500 * wind + 120 * Math.sin(B.swirl * 0.9) + 60 * Math.sin(B.swirl * 2.3), t, 0.2);
  B.wl.frequency.setTargetAtTime(indoors ? 700 : 4000, t, 0.15);
  B.fg.gain.setTargetAtTime(0.06 * fire, t, 0.2);
  B.crk -= dt;
  if (B.crk <= 0 && fire > 0.02) { B.crk = 0.06 + Math.random() * 0.5 / (0.3 + fire); crackle(t, 0.05 * fire, AU.bus, 1 + Math.floor(Math.random() * 3)); }
}

// ---- the music box: The First Noel in D (traditional, first printed 1823; public domain), [midi, beats] in 3/4,
// a soft bass note on each bar's first beat. It plays, rests, plays again. Scheduled a little ahead, a note at a time.
const NOEL_LINE = [[66, 0.5], [64, 0.5], [62, 1.5], [64, 0.5], [66, 0.5], [67, 0.5], [69, 2], [71, 0.5], [73, 0.5], [74, 1], [73, 1], [71, 1], [69, 2], [71, 0.5], [73, 0.5], [74, 1], [73, 1], [71, 1], [69, 1], [71, 1], [73, 1], [74, 1], [69, 1], [67, 1], [66, 2]];
const TUNES = [{ name: 'The First Noel', bpm: 92, bar: 3, pickup: 1,
  bass: [50, 50, 55, 50, 55, 50, 45, 50, 50, 50, 55, 50, 55, 50, 45, 50, 50, 50, 55, 50, 55, 50, 45, 50],
  notes: [...NOEL_LINE, ...NOEL_LINE, [66, 0.5], [64, 0.5], [62, 1.5], [64, 0.5], [66, 0.5], [67, 0.5], [69, 2], [74, 0.5], [73, 0.5], [71, 2], [71, 1], [69, 3], [74, 1], [73, 1], [71, 1], [69, 1], [71, 1], [73, 1], [74, 1], [69, 1], [67, 1], [66, 3]] }];
const MUSIC_REST = 22;   // seconds between plays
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
// duck: 0..1, how far the music steps back (in a storm, on a lost night)
function musicPump(duck = 0) {
  const M = AU.music; if (!M || !live()) return;
  M.g.gain.setTargetAtTime(1 - 0.8 * duck, AU.ctx.currentTime, 0.4);
  const horizon = AU.ctx.currentTime + 0.5;
  for (;;) {
    const T = TUNES[M.tune], spb = 60 / T.bpm;
    if (M.i >= T.notes.length) { const end = M.t0 + M.beat * spb; M.tune = (M.tune + 1) % TUNES.length; M.i = 0; M.beat = 0; M.t0 = end + MUSIC_REST; continue; }
    const t = M.t0 + M.beat * spb; if (t > horizon) break;
    const [m, d] = T.notes[M.i];
    tine(t, m, 0.026, M.g, Math.min(2.4, d * spb * 2.2));
    const b = M.beat - T.pickup;
    if (b >= 0 && Math.abs(b / T.bar - Math.round(b / T.bar)) < 1e-6) { const bm = T.bass[Math.round(b / T.bar) % T.bass.length]; osc('triangle', mtof(bm), mtof(bm), t, spb * T.bar * 0.9, env(t, 0.04, 0.01, spb * T.bar * 0.9, M.g)); }
    M.beat += d; M.i++;
  }
}
function musicToggle(on) {
  AU.musicOn = on;
  try { localStorage.setItem('advent26-day21-music', on ? '1' : '0'); } catch (e) {}
  if (on) musicStart(0.3); else musicStop();
}
