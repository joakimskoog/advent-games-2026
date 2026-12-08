// =====================================================================================
//  Sound: Web Audio synth, no files. Chiptune voices (square, triangle, noise) for a jaunty
//  original march, plus thwacks, snowball whumps, glassy ice, cannon booms, Santa's sleigh bells and stomp,
//  wave horns, the collapse and the fireworks.
//  iPhone Safari: unlock inside the start tap; Silent mode needs the media playback route
//  (navigator.audioSession) or, on older iOS, a looping silent clip. Same rules as days 1 to 7.
// =====================================================================================
const AU = { ctx: null, bus: null, mus: null, master: null, noise: null, route: null, routeErr: '', last: {}, song: null, step: 0, next: 0, wind: null };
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
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    AU.master = ctx.createGain(); AU.master.gain.value = 0.75; AU.master.connect(comp);
    const dl = ctx.createDelay(0.5); dl.delayTime.value = 0.19; const fb = ctx.createGain(); fb.gain.value = 0.28; const wet = ctx.createGain(); wet.gain.value = 0.22;
    dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(AU.master);
    AU.bus = ctx.createGain(); AU.bus.gain.value = 0.9; AU.bus.connect(AU.master); AU.bus.connect(dl);
    AU.mus = ctx.createGain(); AU.mus.gain.value = 0.3; AU.mus.connect(AU.master); const mw = ctx.createGain(); mw.gain.value = 0.35; AU.mus.connect(mw); mw.connect(dl);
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
// every sound has a minimum gap so a big brawl doesn't pile up hundreds of voices
function sfx(name, gap = 0.04, ...a) {
  if (!live()) return;
  const t = AU.ctx.currentTime; if ((AU.last[name] || 0) + gap > t) return; AU.last[name] = t;
  SFX[name](t, ...a);
}
const SFX = {
  deploy(t, type) {
    const base = { elf: 76, snowman: 67, reindeer: 72 }[type] || 72;
    [0, 4, 7].forEach((s, i) => osc('square', mtof(base + s), mtof(base + s), t + i * 0.045, 0.07, env(t + i * 0.045, 0.06, 0.004, 0.07)));
    if (type === 'reindeer') for (let i = 0; i < 3; i++) osc('triangle', 2400, 2400, t + 0.05 + i * 0.06, 0.15, env(t + 0.05 + i * 0.06, 0.05, 0.002, 0.15));
  },
  enemy(t) { osc('square', 330, 220, t, 0.12, env(t, 0.025, 0.004, 0.11)); },
  nope(t) { osc('square', 150, 110, t, 0.14, env(t, 0.07, 0.004, 0.14)); },
  melee(t, hard) { noise(t, 0.06, 'bandpass', hard ? 900 : 1500, 400, 1.4, env(t, hard ? 0.22 : 0.13, 0.002, 0.07)); osc('triangle', 200, 90, t, 0.07, env(t, 0.1, 0.002, 0.07)); },
  charge(t) { noise(t, 0.2, 'lowpass', 1200, 200, 1, env(t, 0.35, 0.004, 0.22)); osc('square', 140, 50, t, 0.2, env(t, 0.12, 0.003, 0.2)); },
  super(t) { osc('square', mtof(84), mtof(91), t, 0.08, env(t, 0.05, 0.002, 0.09)); },
  throw(t) { noise(t, 0.12, 'bandpass', 2400, 900, 2, env(t, 0.06, 0.01, 0.1)); },
  splash(t, ice) {
    if (ice) { osc('sine', 2600, 1800, t, 0.12, env(t, 0.06, 0.002, 0.12)); osc('sine', 3900, 3100, t, 0.1, env(t, 0.03, 0.002, 0.08)); }
    noise(t, 0.09, 'lowpass', 1800, 300, 1, env(t, 0.16, 0.002, 0.09));
  },
  die(t, team) { if (team) { osc('sine', 1800, 3400, t, 0.15, env(t, 0.06, 0.002, 0.16)); noise(t, 0.15, 'highpass', 3000, 6000, 1, env(t, 0.07, 0.002, 0.15)); } else osc('square', 520, 160, t, 0.18, env(t, 0.05, 0.003, 0.18)); },
  candy(t) { osc('square', mtof(88), mtof(88), t, 0.04, env(t, 0.03, 0.002, 0.05)); osc('square', mtof(95), mtof(95), t + 0.045, 0.06, env(t + 0.045, 0.03, 0.002, 0.08)); },
  cannon(t) { osc('sine', 160, 45, t, 0.25, env(t, 0.22, 0.003, 0.25)); noise(t, 0.12, 'lowpass', 800, 150, 1, env(t, 0.12, 0.002, 0.12)); },
  base(t) { osc('triangle', 90, 40, t, 0.3, env(t, 0.3, 0.003, 0.3)); noise(t, 0.2, 'lowpass', 600, 100, 1, env(t, 0.2, 0.003, 0.2)); },
  wave(t) { for (const [s, d] of [[0, 0], [7, 0.22]]) { osc('sawtooth', mtof(45 + s), mtof(45 + s), t + d, 0.35, env(t + d, 0.07, 0.03, 0.35)); osc('square', mtof(57 + s), mtof(57 + s), t + d, 0.3, env(t + d, 0.03, 0.03, 0.3)); } },
  fury(t) { for (let i = 0; i < 3; i++) osc('sawtooth', mtof(43 + i), mtof(43 + i), t + i * 0.18, 0.4, env(t + i * 0.18, 0.08, 0.02, 0.4)); },
  // sleigh bells: a shimmer of little jingles, then a bright run up
  sleigh(t) {
    for (let i = 0; i < 14; i++) { const d = i * 0.075 + Math.random() * 0.02, f = 2600 + Math.random() * 1400; osc('triangle', f, f, t + d, 0.12, env(t + d, 0.04, 0.002, 0.12)); osc('sine', f * 1.5, f * 1.5, t + d, 0.08, env(t + d, 0.02, 0.002, 0.08)); noise(t + d, 0.05, 'highpass', 6000, 6000, 1, env(t + d, 0.03, 0.001, 0.05)); }
    [72, 76, 79, 84].forEach((m, i) => osc('square', mtof(m), mtof(m), t + 0.2 + i * 0.08, 0.14, env(t + 0.2 + i * 0.08, 0.04, 0.004, 0.14)));
  },
  // the landing thump and three low "ho"s
  stomp(t) {
    osc('sine', 130, 35, t, 0.45, env(t, 0.5, 0.003, 0.45)); noise(t, 0.35, 'lowpass', 1200, 120, 1, env(t, 0.35, 0.003, 0.35));
    for (let i = 0; i < 3; i++) { const d = 0.25 + i * 0.2; osc('triangle', 165, 135, t + d, 0.15, env(t + d, 0.22, 0.01, 0.15)); osc('square', 82, 68, t + d, 0.14, env(t + d, 0.05, 0.01, 0.13)); }
  },
  sack(t) { noise(t, 0.12, 'lowpass', 900, 150, 1, env(t, 0.3, 0.003, 0.12)); osc('triangle', 150, 60, t, 0.12, env(t, 0.18, 0.003, 0.12)); },
  build(t) { for (let i = 0; i < 3; i++) { noise(t + i * 0.09, 0.04, 'bandpass', 2600, 2600, 3, env(t + i * 0.09, 0.2, 0.001, 0.05)); osc('square', 900, 700, t + i * 0.09, 0.04, env(t + i * 0.09, 0.04, 0.001, 0.04)); } [72, 76, 79].forEach((m, i) => osc('square', mtof(m), mtof(m), t + 0.3 + i * 0.06, 0.1, env(t + 0.3 + i * 0.06, 0.05, 0.003, 0.1))); },
  ready(t) { [84, 88, 91, 96].forEach((m, i) => osc('triangle', mtof(m), mtof(m), t + i * 0.06, 0.25, env(t + i * 0.06, 0.06, 0.003, 0.25))); },
  rumble(t, dur = 2) { noise(t, dur, 'lowpass', 300, 60, 1, env(t, 0.5, 0.15, dur)); osc('sine', 55, 30, t, dur, env(t, 0.35, 0.1, dur)); },
  crash(t) { noise(t, 0.5, 'lowpass', 2400, 120, 0.8, env(t, 0.45, 0.003, 0.5)); osc('sine', 120, 35, t, 0.45, env(t, 0.4, 0.003, 0.45)); },
  pop(t) { osc('square', 900 + Math.random() * 500, 300, t, 0.05, env(t, 0.03, 0.002, 0.05)); },
  launch(t) { noise(t, 0.5, 'bandpass', 900, 3200, 4, env(t, 0.05, 0.05, 0.45)); },
  bang(t) { noise(t, 0.45, 'lowpass', 2600, 200, 0.7, env(t, 0.32, 0.002, 0.45)); for (let i = 0; i < 6; i++) noise(t + 0.15 + i * 0.05 + Math.random() * 0.05, 0.03, 'highpass', 4000, 4000, 1, env(t + 0.15 + i * 0.05, 0.05, 0.001, 0.03)); },
  fanfare(t) {
    const seq = [[67, 0, 0.16], [72, 0.16, 0.16], [76, 0.32, 0.16], [79, 0.48, 0.5], [76, 1.0, 0.16], [79, 1.16, 0.9]];
    for (const [m, d, l] of seq) { osc('square', mtof(m), mtof(m), t + d, l, env(t + d, 0.07, 0.01, l)); osc('triangle', mtof(m - 12), mtof(m - 12), t + d, l, env(t + d, 0.1, 0.01, l)); }
    for (const m of [60, 64, 67, 72]) osc('triangle', mtof(m), mtof(m), t + 1.16, 1.6, env(t + 1.16, 0.06, 0.02, 1.6));
  },
  lose(t) { [[67, 0], [63, 0.3], [60, 0.6], [55, 0.9]].forEach(([m, d]) => osc('triangle', mtof(m), mtof(m), t + d, 0.5, env(t + d, 0.1, 0.02, 0.5))); },
};

// ---- music: a tiny step sequencer, 8th notes. An original march in G, two voices, bass and sleigh bells.
const SONG = {
  bpm: 138,
  lead: [67, 0, 71, 74, 74, 0, 71, 67, 69, 71, 72, 69, 71, 0, 67, 0, 76, 0, 74, 72, 71, 0, 69, 67, 69, 0, 62, 0, 69, 71, 69, 0,
         67, 0, 71, 74, 79, 0, 78, 76, 74, 0, 71, 67, 72, 0, 69, 0, 71, 72, 74, 71, 69, 0, 66, 69, 67, 0, 62, 0, 67, 0, 0, 0],
  bass: [43, 50, 43, 50, 38, 45, 43, 50, 48, 43, 43, 50, 38, 45, 38, 42, 43, 50, 40, 47, 43, 50, 48, 45, 43, 47, 38, 50, 43, 50, 43, 0],
};
function music(on) { AU.song = on ? SONG : null; if (on && live()) { AU.next = AU.ctx.currentTime + 0.08; AU.step = 0; } }
function musicTick(fury) {
  if (!AU.song || !live()) return;
  const sp = 60 / (AU.song.bpm * (fury ? 1.12 : 1)) / 2, ahead = AU.ctx.currentTime + 0.15;
  if (AU.next < AU.ctx.currentTime - 0.3) AU.next = AU.ctx.currentTime + 0.05;
  while (AU.next < ahead) {
    const i = AU.step % 64, t = AU.next, m = AU.song.lead[i];
    if (m) { osc('square', mtof(m), mtof(m), t, sp * 0.8, env(t, 0.05, 0.005, sp * 0.85, AU.mus)); osc('square', mtof(m) * 1.005, mtof(m) * 1.005, t, sp * 0.8, env(t, 0.02, 0.005, sp * 0.7, AU.mus)); }
    if (i % 2 === 0) { const b = AU.song.bass[i >> 1]; if (b) osc('triangle', mtof(b), mtof(b), t, sp * 1.7, env(t, 0.22, 0.005, sp * 1.7, AU.mus)); }
    noise(t, 0.04, 'highpass', 7000, 7000, 1, env(t, i % 2 ? 0.035 : 0.06, 0.001, 0.04, AU.mus));
    if (i % 4 === 0) osc('sine', 120, 45, t, 0.12, env(t, 0.25, 0.002, 0.12, AU.mus));
    if (i % 8 === 4) noise(t, 0.1, 'bandpass', 1800, 900, 1, env(t, 0.1, 0.002, 0.1, AU.mus));
    AU.step++; AU.next += sp;
  }
}
