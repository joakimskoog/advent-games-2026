// =====================================================================================
//  Sound: Web Audio synth, no files. The board's hiss on the snow (louder and brighter as you
//  carve), wind that grows with speed and in the air, pops, landings by grade, spin swishes,
//  bails, the combo bank chime, the crowd, a drum roll, confetti and fireworks; and a small step
//  sequencer for the music (a sunny C-major ride with sleigh bells, a drum-roll build for the
//  Big One, and a fanfare). iPhone Safari: unlock inside the start tap; Silent mode needs the
//  media playback route (navigator.audioSession) or, on older iOS and in frames, a looping silent
//  clip. Same rules as days 1 to 8.
// =====================================================================================
const AU = { ctx: null, bus: null, mus: null, master: null, noise: null, route: null, routeErr: '', carve: null, wind: null };
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + String.fromCharCode(128).repeat(8000)));
  a.loop = true; return a;
}
const playRoute = () => { if (AU.route && AU.route.paused) AU.route.play().catch(e => { AU.routeErr = e.name; }); };
function loopNoise(type, f, q, out) {
  const ctx = AU.ctx, s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out); s.start();
  return { f: fl, g };
}
function audioUnlock() {
  if (document.hidden || (AU.ctx && AU.ctx.state === 'running' && !(AU.route && AU.route.paused))) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!AU.ctx) {
    AU.route = playbackRoute();
    const ctx = AU.ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.connect(ctx.destination);
    const master = AU.master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp);
    const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5); }
    rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.16; rev.connect(wet); wet.connect(master);
    AU.bus = ctx.createGain(); AU.bus.connect(master); AU.bus.connect(rev);
    AU.mus = ctx.createGain(); AU.mus.gain.value = 0.36; AU.mus.connect(master); const mw = ctx.createGain(); mw.gain.value = 0.4; AU.mus.connect(mw); mw.connect(rev);
    const nb = AU.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    AU.carve = loopNoise('bandpass', 1600, 0.8, master); AU.hiss = loopNoise('highpass', 5200, 0.5, master); AU.wind = loopNoise('lowpass', 420, 0.7, master);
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
// the continuous ride sounds: speed m/s, carve 0..1, on the snow or in the air
function audioRide(speed, carve, ground, on) {
  if (!live() || !AU.carve) return;
  const t = AU.ctx.currentTime, k = on ? 1 : 0, sp = sat(speed / 20);
  AU.carve.g.gain.setTargetAtTime(k * (ground ? 0.05 + sp * 0.16 + carve * 0.22 : 0), t, 0.06);
  AU.carve.f.frequency.setTargetAtTime(900 + sp * 900 + carve * 1500, t, 0.08);
  AU.hiss.g.gain.setTargetAtTime(k * (ground ? carve * sp * 0.07 : 0), t, 0.05);
  AU.wind.g.gain.setTargetAtTime(k * (0.02 + sp * sp * (ground ? 0.12 : 0.26)), t, 0.2);
  AU.wind.f.frequency.setTargetAtTime(300 + sp * 700 + (ground ? 0 : 300), t, 0.2);
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function env(t, peak, a, d, out) { const g = AU.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out || AU.bus); return g; }
function osc(type, f0, f1, t, dur, out) { const o = AU.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur); o.connect(out); o.start(t); o.stop(t + dur + 0.05); return o; }
function noise(t, dur, type, f0, f1, q, out) {
  const s = AU.ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true;
  const f = AU.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); f.Q.value = q;
  s.connect(f); f.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s;
}
function fmBell(f, vol, t, decay = 1.6, out) {
  const g = env(t, vol, 0.002, decay, out), car = AU.ctx.createOscillator(), mod = AU.ctx.createOscillator(), mg = AU.ctx.createGain();
  car.frequency.value = f; mod.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.1, t + decay);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g); car.start(t); mod.start(t); car.stop(t + decay + 0.1); mod.stop(t + decay + 0.1);
}
function cheer(t, dur, vol, sad) {
  for (const [f, q] of sad ? [[420, 4], [900, 5]] : [[750, 3], [1250, 4], [2600, 5]]) {
    const g = AU.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.25); g.gain.setTargetAtTime(0.0001, t + dur * 0.6, dur * 0.25); g.connect(AU.bus);
    const trem = AU.ctx.createOscillator(), tg = AU.ctx.createGain(); trem.frequency.value = 7 + Math.random() * 5; tg.gain.value = vol * 0.4; trem.connect(tg); tg.connect(g.gain); trem.start(t); trem.stop(t + dur + 0.5);
    noise(t, dur + 0.5, 'bandpass', sad ? f * 1.2 : f, sad ? f * 0.7 : f * 1.1, q, g);
  }
  if (!sad) for (let i = 0; i < 3; i++) { const w = t + 0.2 + Math.random() * dur * 0.6; osc('sine', 1900, 2900, w, 0.25, env(w, 0.05, 0.02, 0.25)); osc('sine', 2900, 2100, w + 0.27, 0.3, env(w + 0.27, 0.05, 0.02, 0.3)); }
}
const SFX = {
  pop(k = 0.5) { if (!live()) return; const t = AU.ctx.currentTime; osc('sine', 180 + k * 80, 70, t, 0.12, env(t, 0.45, 0.002, 0.12)); noise(t, 0.18, 'bandpass', 900, 2600, 1.2, env(t, 0.16 + k * 0.1, 0.005, 0.17)); },
  perfect() { if (!live()) return; const t = AU.ctx.currentTime; [84, 88, 91].forEach((m, i) => osc('triangle', mtof(m), mtof(m), t + i * 0.04, 0.12, env(t + i * 0.04, 0.09, 0.002, 0.14))); },
  swish(k = 1) { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.2, 'bandpass', 700, 1900, 2.5, env(t, 0.1 * k, 0.04, 0.16)); },
  land(grade) {
    if (!live()) return; const t = AU.ctx.currentTime;
    osc('sine', 110, 45, t, 0.2, env(t, grade === 'bail' ? 0.9 : 0.6, 0.002, 0.2)); noise(t, 0.25, 'lowpass', 2600, 500, 0.8, env(t, 0.45, 0.002, 0.24));
    if (grade === 'stomp') { fmBell(mtof(84), 0.16, t + 0.03, 0.8); fmBell(mtof(91), 0.1, t + 0.08, 0.9); }
    else if (grade === 'clean') fmBell(mtof(79), 0.13, t + 0.03, 0.6);
    else if (grade === 'sketchy') { noise(t + 0.05, 0.4, 'bandpass', 2400, 1200, 3, env(t + 0.05, 0.22, 0.02, 0.38)); osc('triangle', 300, 220, t + 0.1, 0.3, env(t + 0.1, 0.06, 0.02, 0.3)); }
  },
  bail() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.7, 'lowpass', 1800, 200, 0.7, env(t, 0.7, 0.003, 0.65)); osc('sine', 90, 40, t, 0.35, env(t, 0.8, 0.002, 0.35));
    for (let i = 1; i < 4; i++) noise(t + i * 0.22, 0.2, 'lowpass', 1400, 300, 0.7, env(t + i * 0.22, 0.35 / i, 0.003, 0.2));
    osc('sawtooth', 330, 190, t + 0.05, 0.3, env(t + 0.05, 0.05, 0.02, 0.3)); },
  bonk() { if (!live()) return; const t = AU.ctx.currentTime; osc('square', 160, 80, t, 0.12, env(t, 0.22, 0.002, 0.12)); noise(t, 0.3, 'bandpass', 700, 300, 2, env(t, 0.4, 0.002, 0.3)); },
  trick(n) { if (!live()) return; const t = AU.ctx.currentTime; for (let i = 0; i < Math.min(5, n); i++) osc('triangle', mtof(76 + i * 4), mtof(76 + i * 4), t + i * 0.05, 0.1, env(t + i * 0.05, 0.07, 0.002, 0.1)); },
  bank(mult) { if (!live()) return; const t = AU.ctx.currentTime, sc = [72, 76, 79, 84, 88, 91, 96];
    for (let i = 0; i < Math.min(7, 2 + mult); i++) fmBell(mtof(sc[i]), 0.13, t + i * 0.06, 0.9);
    noise(t, 0.4, 'highpass', 6000, 9000, 0.7, env(t, 0.08, 0.01, 0.38)); },
  lost() { if (!live()) return; const t = AU.ctx.currentTime; [67, 63, 60].forEach((m, i) => osc('triangle', mtof(m), mtof(m - 1), t + i * 0.12, 0.16, env(t + i * 0.12, 0.08, 0.005, 0.16))); },
  blip() { if (!live()) return; const t = AU.ctx.currentTime; osc('triangle', 1320, 1320, t, 0.06, env(t, 0.06, 0.002, 0.06)); },
  start() { if (!live()) return; const t = AU.ctx.currentTime; [72, 79, 84].forEach((m, i) => fmBell(mtof(m), 0.12, t + i * 0.07, 1)); },
  cheer(v = 0.12) { if (!live()) return; cheer(AU.ctx.currentTime, 2.6, v, false); },
  aww() { if (!live()) return; cheer(AU.ctx.currentTime, 1.6, 0.1, true); },
  confetti() { if (!live()) return; const t = AU.ctx.currentTime; osc('sine', 120, 40, t, 0.3, env(t, 0.8, 0.002, 0.3)); noise(t, 0.5, 'highpass', 3000, 1200, 0.7, env(t, 0.35, 0.002, 0.45)); },
  firework() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.5, 'lowpass', 1400, 120, 0.7, env(t, 0.5, 0.003, 0.48)); for (let i = 0; i < 6; i++) { const c = t + 0.15 + Math.random() * 0.5; noise(c, 0.03, 'highpass', 5000, 5000, 1, env(c, 0.08, 0.001, 0.03)); } },
  fanfare() { if (!live()) return; const t = AU.ctx.currentTime; [[60, 64, 67], [72, 76, 79]].forEach((ch, j) => ch.forEach(m => { const g = env(t + j * 0.18, 0.06, 0.01, 1.4); osc('sawtooth', mtof(m), mtof(m), t + j * 0.18, 1.5, g); }));
    fmBell(mtof(84), 0.2, t + 0.18, 1.8); fmBell(mtof(88), 0.14, t + 0.24, 1.8); },
};

// ---- music: 16th-note steps; chords per bar; parts per song
const SONGS = {
  // C major: C Am F G, a breezy ride with sleigh bells
  ride: { bpm: 126, chords: [[48, 52, 55], [45, 48, 52], [41, 45, 48], [43, 47, 50]], kick: 'x.......x.......', snare: '....x.......x...', bells: 'x.xxx.xxx.xxx.xx', arp: [0, 2, 1, 2, 0, 2, 1, 3, 0, 2, 1, 2, 0, 2, 1, 3],
    lead: [[0, 76, 2], [2, 79, 2], [4, 81, 4], [8, 79, 2], [10, 76, 2], [12, 74, 4], [16, 72, 2], [18, 76, 2], [20, 79, 3], [24, 77, 2], [26, 76, 2], [28, 74, 4],
      [32, 72, 2], [34, 74, 2], [36, 76, 4], [40, 81, 2], [42, 79, 2], [44, 76, 4], [48, 74, 2], [50, 76, 2], [52, 77, 2], [54, 79, 2], [56, 74, 6], [62, 71, 2]] },
  // the build to the Big One: a held dominant and a snare roll that grows
  big: { bpm: 126, chords: [[43, 47, 50], [43, 47, 50], [43, 47, 50], [43, 47, 50]], kick: 'x...x...x...x...', snare: 'xxxxxxxxxxxxxxxx', bells: 'x.x.x.x.x.x.x.x.', arp: [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3], pad: true, roll: true, lead: [] },
  // the fanfare after the Big One
  win: { bpm: 132, chords: [[48, 52, 55], [41, 45, 48], [45, 48, 52], [43, 47, 50]], kick: 'x...x...x...x...', snare: '....x.......x.x.', bells: 'xxxxxxxxxxxxxxxx', arp: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 4, 3, 2, 1],
    lead: [[0, 84, 3], [3, 83, 1], [4, 81, 2], [6, 79, 2], [8, 84, 8], [16, 81, 3], [19, 81, 1], [20, 84, 4], [24, 88, 8], [32, 86, 3], [35, 84, 1], [36, 83, 4], [40, 79, 4], [44, 83, 4], [48, 84, 12]] },
};
const MUS = { song: null, name: '', step: 0, next: 0 };
function music(name) {
  if (MUS.name === name) return;
  MUS.name = name; MUS.song = SONGS[name] || null; MUS.step = 0;
  if (AU.ctx) MUS.next = AU.ctx.currentTime + 0.06;
}
function musicTick() {
  if (!live() || !MUS.song) return;
  const S = MUS.song, dt = 60 / S.bpm / 4, out = AU.mus;
  if (MUS.next < AU.ctx.currentTime) MUS.next = AU.ctx.currentTime + 0.02;
  while (MUS.next < AU.ctx.currentTime + 0.14) {
    const t = MUS.next, st = MUS.step, i = st % 16, bar = Math.floor(st / 16) % 4, ch = S.chords[bar];
    const roll = S.roll ? Math.min(1, st / 96) : 0;
    if (S.kick[i] === 'x') osc('sine', 130, 42, t, 0.16, env(t, 0.6, 0.002, 0.16, out));
    if (S.snare[i] === 'x') {
      const v = S.roll ? 0.04 + roll * 0.22 : 0.2;
      noise(t, 0.09, 'bandpass', 2000, 1300, 0.9, env(t, v, 0.001, 0.09, out));
      if (S.roll && roll > 0.4) noise(t + dt / 2, 0.06, 'bandpass', 2000, 1300, 0.9, env(t + dt / 2, v * 0.8, 0.001, 0.06, out));
      if (!S.roll) osc('triangle', 230, 170, t, 0.05, env(t, 0.1, 0.001, 0.05, out));
    }
    if (S.bells[i] === 'x') { noise(t, 0.05, 'highpass', 7800, 7800, 1, env(t, i % 4 === 0 ? 0.07 : 0.035, 0.001, 0.05, out)); if (i % 4 === 2) osc('square', 4200, 4200, t, 0.02, env(t, 0.012, 0.001, 0.03, out)); }
    // bass on eighths, root and fifth
    if (i % 2 === 0 && !S.roll) { const m = ch[0] - 12 + (i % 8 === 4 ? 7 : 0); osc('triangle', mtof(m), mtof(m), t, dt * 1.7, env(t, 0.3, 0.004, dt * 1.7, out)); }
    if (S.roll && i % 4 === 0) osc('triangle', mtof(ch[0] - 12), mtof(ch[0] - 12), t, dt * 3.5, env(t, 0.22 + roll * 0.1, 0.004, dt * 3.5, out));
    // plucked arpeggio
    const ai = S.arp[i], tone = ai < 3 ? ch[ai] + 24 : ch[0] + 36;
    if (!(S.pad && i % 2)) osc('triangle', mtof(tone), mtof(tone), t, dt * 1.3, env(t, S.pad ? 0.05 + roll * 0.05 : 0.08, 0.002, dt * 1.3, out));
    if (S.pad && i === 0) for (const n of ch) { const f = mtof(n + 12), lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + roll * 1400; lp.connect(env(t, 0.03, dt * 4, dt * 12, out)); for (const det of [-5, 5]) osc('sawtooth', f, f, t, dt * 16, lp).detune.value = det; }
    // lead over 4 bars (64 steps)
    const li = st % 64;
    for (const [s0, m, len] of S.lead) if (s0 === li) { fmBell(mtof(m), 0.06, t, dt * len * 1.5, out); osc('square', mtof(m), mtof(m), t, dt * len * 0.9, env(t, 0.018, 0.005, dt * len * 0.9, out)); }
    MUS.next += dt; MUS.step++;
  }
}
