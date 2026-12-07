// =====================================================================================
//  Sound: Web Audio synth, no files. Snowball thumps, candy-cane shotgun booms, wooden clacks,
//  glass pops, FM bells, explosions, Krampus's roar and thunder; and a small step sequencer for
//  the music (a driving D-minor sleigh ride, a storm, the boss, and a D-major bell finale).
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS and in frames, a looping silent clip. Same rules as days 1 to 6.
// =====================================================================================
const AU = { ctx: null, bus: null, mus: null, master: null, noise: null, route: null, routeErr: '', muted: false };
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
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.connect(ctx.destination);
    const master = AU.master = ctx.createGain(); master.gain.value = 0.8; master.connect(comp);
    const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 2.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.2; rev.connect(wet); wet.connect(master);
    AU.bus = ctx.createGain(); AU.bus.connect(master); AU.bus.connect(rev);
    AU.mus = ctx.createGain(); AU.mus.gain.value = 0.42; AU.mus.connect(master); const mw = ctx.createGain(); mw.gain.value = 0.5; AU.mus.connect(mw); mw.connect(rev);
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
function fmBell(f, vol, t, decay = 1.6, out) {
  const g = env(t, vol, 0.002, decay, out), car = AU.ctx.createOscillator(), mod = AU.ctx.createOscillator(), mg = AU.ctx.createGain();
  car.frequency.value = f; mod.frequency.value = f * 3.5; mg.gain.setValueAtTime(f * 2.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.1, t + decay);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g); car.start(t); mod.start(t); car.stop(t + decay + 0.1); mod.stop(t + decay + 0.1);
  osc('sine', f * 2.76, f * 2.76, t, decay * 0.4, env(t, vol * 0.25, 0.002, decay * 0.35, out));
}
const SFX = {
  blaster() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.07, 'bandpass', 1500, 500, 1.2, env(t, 0.32, 0.002, 0.07)); osc('sine', 340, 110, t, 0.07, env(t, 0.38, 0.002, 0.07)); },
  shotgun() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.35, 'lowpass', 4200, 260, 0.8, env(t, 0.7, 0.002, 0.33)); osc('sine', 120, 38, t, 0.26, env(t, 0.9, 0.002, 0.26)); noise(t + 0.03, 0.12, 'highpass', 5000, 5000, 0.7, env(t + 0.03, 0.12, 0.002, 0.1)); },
  click(d = 0, f = 3800, v = 0.18) { if (!live()) return; const t = AU.ctx.currentTime + d; noise(t, 0.025, 'bandpass', f, f, 4, env(t, v, 0.001, 0.025)); osc('square', f / 4, f / 6, t, 0.02, env(t, v * 0.25, 0.001, 0.02)); },
  reload(dur) { SFX.click(0, 2600); SFX.click(dur * 0.45, 3400); SFX.click(dur * 0.95, 2000, 0.26); },
  empty() { SFX.click(0, 1500, 0.2); },
  hit() { if (!live()) return; const t = AU.ctx.currentTime; osc('triangle', 980, 760, t, 0.05, env(t, 0.16, 0.001, 0.05)); },
  tink() { if (!live()) return; const t = AU.ctx.currentTime; osc('square', 2200, 1900, t, 0.03, env(t, 0.06, 0.001, 0.04)); },
  weak() { if (!live()) return; const t = AU.ctx.currentTime; fmBell(1568, 0.22, t, 0.5); osc('triangle', 2093, 2093, t + 0.04, 0.12, env(t + 0.04, 0.1, 0.001, 0.12)); },
  clack() { if (!live()) return; const t = AU.ctx.currentTime; for (let i = 0; i < 4; i++) noise(t + i * 0.045, 0.04, 'bandpass', 1800 + i * 300, 1500, 5, env(t + i * 0.045, 0.3 - i * 0.05, 0.001, 0.04)); osc('square', 220, 90, t, 0.12, env(t, 0.12, 0.002, 0.12)); },
  crumble() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.3, 'lowpass', 2400, 400, 1, env(t, 0.35, 0.003, 0.28)); for (let i = 0; i < 5; i++) noise(t + i * 0.035, 0.02, 'bandpass', 3000, 3000, 3, env(t + i * 0.035, 0.12, 0.001, 0.02)); },
  poof() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.45, 'lowpass', 1400, 160, 0.7, env(t, 0.55, 0.005, 0.42)); osc('sine', 160, 50, t, 0.3, env(t, 0.4, 0.003, 0.3)); },
  glass() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.16, 'highpass', 4500, 6000, 0.8, env(t, 0.28, 0.001, 0.14)); for (let i = 0; i < 4; i++) osc('sine', 2600 + Math.random() * 3000, 2600, t + i * 0.03, 0.15, env(t + i * 0.03, 0.06, 0.001, 0.15)); },
  bell() { if (!live()) return; const t = AU.ctx.currentTime, f = [784, 880, 988, 1175][Math.floor(Math.random() * 4)]; fmBell(f, 0.3, t, 2.2); fmBell(f * 1.5, 0.12, t + 0.02, 1.4); },
  gift() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.08, 'bandpass', 900, 300, 1, env(t, 0.3, 0.002, 0.08)); [72, 76, 79].forEach((m, i) => osc('triangle', mtof(m), mtof(m), t + 0.05 + i * 0.05, 0.12, env(t + 0.05 + i * 0.05, 0.12, 0.002, 0.12))); },
  spark() { if (!live()) return; const t = AU.ctx.currentTime; osc('sawtooth', 2400, 180, t, 0.18, env(t, 0.12, 0.001, 0.18)); noise(t, 0.2, 'highpass', 3000, 8000, 1, env(t, 0.2, 0.001, 0.2)); },
  boom(v = 1) { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.9, 'lowpass', 1600, 90, 0.7, env(t, 0.85 * v, 0.004, 0.85)); osc('sine', 80, 30, t, 0.6, env(t, 0.9 * v, 0.003, 0.6)); noise(t + 0.05, 0.5, 'highpass', 2000, 900, 0.5, env(t + 0.05, 0.15 * v, 0.01, 0.4)); },
  warn() { if (!live()) return; const t = AU.ctx.currentTime; osc('sine', 660, 1180, t, 0.16, env(t, 0.07, 0.01, 0.16)); },
  throw() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.3, 'bandpass', 500, 1600, 2, env(t, 0.12, 0.05, 0.25)); },
  pop() { if (!live()) return; const t = AU.ctx.currentTime; osc('sine', 520, 260, t, 0.06, env(t, 0.2, 0.001, 0.06)); noise(t, 0.05, 'bandpass', 2000, 900, 1, env(t, 0.12, 0.001, 0.05)); },
  hurt() { if (!live()) return; const t = AU.ctx.currentTime; osc('sine', 140, 50, t, 0.35, env(t, 0.8, 0.003, 0.35)); noise(t, 0.3, 'lowpass', 900, 200, 1, env(t, 0.5, 0.003, 0.3)); [55, 58].forEach(m => osc('sawtooth', mtof(m), mtof(m - 2), t, 0.4, env(t, 0.06, 0.01, 0.4))); },
  pickup() { if (!live()) return; const t = AU.ctx.currentTime; [72, 76, 79, 84].forEach((m, i) => fmBell(mtof(m), 0.12, t + i * 0.06, 0.6)); },
  star() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 1.2, 'bandpass', 300, 6000, 1.5, env(t, 0.3, 0.3, 0.9)); [62, 66, 69, 74, 78].forEach((m, i) => fmBell(mtof(m + 12), 0.14, t + 0.25 + i * 0.04, 1.8)); setTimeout(() => SFX.boom(0.8), 300); },
  roar(d = 1.6) { if (!live()) return; const t = AU.ctx.currentTime, g = env(t, 0.5, 0.15, d), f = AU.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1100, t + d * 0.4); f.frequency.linearRampToValueAtTime(300, t + d); f.Q.value = 4; f.connect(g);
    for (const det of [0, 7, -5]) { const o = osc('sawtooth', 70 + det, 52 + det, t, d, f), lfo = AU.ctx.createOscillator(), lg = AU.ctx.createGain(); lfo.frequency.value = 9; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + d); }
    noise(t, d, 'bandpass', 600, 300, 2, env(t, 0.25, 0.1, d)); },
  thunder() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 0.15, 'highpass', 1500, 1500, 0.5, env(t, 0.3, 0.001, 0.15)); noise(t + 0.08, 2.6, 'lowpass', 500, 60, 0.6, env(t + 0.08, 0.7, 0.05, 2.5)); },
  whoosh() { if (!live()) return; const t = AU.ctx.currentTime; noise(t, 1.0, 'bandpass', 300, 2400, 1.5, env(t, 0.35, 0.4, 0.6)); },
  chime() { if (!live()) return; const t = AU.ctx.currentTime; [74, 78, 81, 86].forEach((m, i) => fmBell(mtof(m), 0.16, t + i * 0.09, 1.4)); },
  ignite(i) { if (!live()) return; const t = AU.ctx.currentTime, sc = [62, 66, 69, 71, 74, 76, 78, 81, 83, 86]; fmBell(mtof(sc[i % sc.length] + 12), 0.1, t, 1.2); },
};

// ---- music: 16th-note steps; chords per bar; parts per song
const SONGS = {
  // D minor: Dm Bb Gm A
  ride: { bpm: 148, chords: [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]], kick: 'x...x...x...x...', snare: '....x.......x..x', bells: 'x.x.x.x.x.x.x.x.', arp: [0, 1, 2, 1, 0, 1, 2, 3, 0, 1, 2, 1, 3, 2, 1, 0],
    lead: [[0, 81, 3], [4, 86, 2], [6, 84, 2], [8, 81, 4], [12, 77, 2], [14, 79, 2], [16, 82, 3], [20, 81, 2], [22, 77, 2], [24, 74, 6], [32, 79, 3], [36, 82, 2], [38, 81, 2], [40, 79, 4], [44, 74, 2], [46, 77, 2], [48, 76, 4], [52, 73, 2], [54, 76, 2], [56, 81, 8]] },
  storm: { bpm: 112, chords: [[50, 53, 57], [49, 52, 57], [48, 51, 55], [46, 50, 53]], kick: 'x.......x.....x.', snare: '................', bells: '..x...x...x...x.', arp: [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2], pad: true, lead: [] },
  boss: { bpm: 166, chords: [[50, 53, 57], [51, 55, 58], [48, 51, 55], [49, 52, 57]], kick: 'x..x..x.x..x..x.', snare: '....x.......x.xx', bells: 'xxxxxxxxxxxxxxxx', arp: [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 3, 2, 1, 2, 3], saw: true,
    lead: [[0, 86, 2], [2, 84, 2], [4, 81, 4], [8, 86, 2], [10, 87, 2], [12, 86, 4], [16, 84, 2], [18, 82, 2], [20, 79, 4], [24, 81, 2], [26, 82, 2], [28, 81, 4]] },
  // D major: D G Bm A
  win: { bpm: 96, chords: [[50, 54, 57], [43, 47, 50], [47, 50, 54], [45, 49, 52]], kick: 'x.......x.......', snare: '................', bells: 'x...x...x...x...', arp: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 4, 3, 2, 1], pad: true, major: true,
    lead: [[0, 78, 4], [4, 81, 4], [8, 86, 8], [16, 83, 4], [20, 81, 4], [24, 79, 8], [32, 78, 4], [36, 83, 4], [40, 86, 6], [46, 85, 2], [48, 88, 8], [56, 86, 8]] },
};
const MUS = { song: null, name: '', step: 0, next: 0, vol: 1 };
function music(name) {
  if (MUS.name === name) return;
  MUS.name = name; MUS.song = SONGS[name] || null; MUS.step = 0;
  if (AU.ctx) MUS.next = AU.ctx.currentTime + 0.08;
}
function musicTick() {
  if (!live() || !MUS.song) return;
  const S = MUS.song, dt = 60 / S.bpm / 4, out = AU.mus;
  if (MUS.next < AU.ctx.currentTime) MUS.next = AU.ctx.currentTime + 0.02;
  while (MUS.next < AU.ctx.currentTime + 0.14) {
    const t = MUS.next, st = MUS.step, i = st % 16, bar = Math.floor(st / 16) % 4, ch = S.chords[bar];
    if (S.kick[i] === 'x') osc('sine', 130, 42, t, 0.16, env(t, 0.7, 0.002, 0.16, out));
    if (S.snare[i] === 'x') { noise(t, 0.12, 'bandpass', 1900, 1200, 0.9, env(t, 0.24, 0.001, 0.12, out)); osc('triangle', 220, 160, t, 0.06, env(t, 0.12, 0.001, 0.06, out)); }
    if (S.bells[i] === 'x') noise(t, 0.04, 'highpass', 7500, 7500, 1, env(t, (i % 4 === 2 ? 0.1 : 0.05), 0.001, 0.04, out));
    // bass on eighths
    if (i % 2 === 0) { const m = ch[0] - 12 + (i % 8 === 6 ? 12 : 0); osc(S.saw ? 'sawtooth' : 'triangle', mtof(m), mtof(m), t, dt * 1.6, env(t, S.saw ? 0.16 : 0.32, 0.004, dt * 1.6, out)); }
    // plucked arpeggio
    const ai = S.arp[i], tone = ai < 3 ? ch[ai] + 24 : ch[0] + 36;
    if (!(S.pad && i % 2)) osc('triangle', mtof(tone), mtof(tone), t, dt * 1.4, env(t, S.pad ? 0.09 : 0.11, 0.002, dt * 1.4, out));
    if (S.pad && i === 0) for (const n of ch) { const f = mtof(n + 12), lp = AU.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = S.major ? 1400 : 700; lp.connect(env(t, 0.035, dt * 4, dt * 12, out)); for (const det of [-4, 4]) osc('sawtooth', f, f, t, dt * 16, lp).detune.value = det; }
    // lead over 4 bars (64 steps)
    const li = st % 64;
    for (const [s0, m, len] of S.lead) if (s0 === li) fmBell(mtof(m), 0.07, t, dt * len * 1.6, out);
    MUS.next += dt; MUS.step++;
  }
}
