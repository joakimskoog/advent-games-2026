// Web Audio synth, no files: FM bells pitched up a pentatonic ladder per tier, sleigh-bell jingles, whoosh and thud,
// all through a small generated room reverb. iPhone Safari needs unlock() inside a tap.
// iPhone mutes WebAudio in Silent mode unless the page asks for the media playback route; older iOS without
// navigator.audioSession gets there by looping one second of silent PCM. In a frame (the claude.ai viewer) the audio
// session may belong to the page around it, so on iOS the silent loop plays too. (The same rules as days 1 to 5.)
const AU = { ctx: null, bus: null, noise: null, master: null, muted: false, route: null, routeErr: '' };
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + ''.repeat(8000)));
  a.loop = true; return a;
}
const playRoute = () => { if (AU.route && AU.route.paused) AU.route.play().catch(e => { AU.routeErr = e.name; }); };
// Also re-run on every tap after iOS interruptions (lock screen, app switch, call); it does nothing once sound runs.
function audioUnlock() {
  if (document.hidden || (AU.ctx && AU.ctx.state === 'running' && !(AU.route && AU.route.paused))) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!AU.ctx) {
    AU.route = playbackRoute();
    const ctx = AU.ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    const master = AU.master = ctx.createGain(); master.gain.value = AU.muted ? 0 : .7; master.connect(comp);
    const rev = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    rev.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .22; rev.connect(wet); wet.connect(master);
    const bus = AU.bus = ctx.createGain(); bus.connect(master); bus.connect(rev);
    const nb = AU.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  playRoute();
  if (AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {});
  // one silent sample straight to the output, inside the tap: what wakes WebAudio on older iPhones
  const s = AU.ctx.createBufferSource(); s.buffer = AU.ctx.createBuffer(1, 1, 22050); s.connect(AU.ctx.destination); s.start(0);
}
const audioState = () => AU.ctx ? AU.ctx.state : 'none';
const routeState = () => AU.route ? (AU.route.paused ? 'paused' : 'playing') + (AU.routeErr ? ' (' + AU.routeErr + ')' : '') : 'none';
// Mute (this session only) and silence while the tab is hidden.
function setMuted(m) { AU.muted = m; if (AU.master) AU.master.gain.setTargetAtTime(m ? 0 : .7, AU.ctx.currentTime, .03); }
document.addEventListener('visibilitychange', () => {
  if (!AU.ctx) return;
  if (document.hidden) { AU.ctx.suspend().catch(() => {}); if (AU.route) AU.route.pause(); }
  else { AU.ctx.resume().catch(() => {}); playRoute(); }
});
const live = () => AU.ctx && AU.ctx.state === 'running';

function env(t, peak, attack, decay) {
  const g = AU.ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
  g.connect(AU.bus); return g;
}
function osc(type, f, t, dur, out) { const o = AU.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(out); o.start(t); o.stop(t + dur + .05); return o; }

const PENT = [0, 2, 4, 7, 9];
// Tier 1 (2) .. 11 (2048) -> G4 upward on a major pentatonic ladder.
const tierFreq = tier => { const s = Math.max(0, tier - 1); return 392 * 2 ** ((12 * Math.floor(s / 5) + PENT[s % 5]) / 12); };

function bell(f, vol, delay = 0, decay = 1.5) {
  if (!live()) return;
  const t = AU.ctx.currentTime + delay, out = env(t, vol, .003, decay);
  const car = osc('sine', f, t, decay, out), mg = AU.ctx.createGain();
  mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + decay * .7); mg.connect(car.frequency);
  osc('sine', f * 3.5, t, decay, mg);
  osc('sine', f * 2.76, t, decay * .35, env(t, vol * .22, .002, decay * .35));
  osc('sine', f * 5.4, t, .2, env(t, vol * .08, .001, .2));
}
function jingle(vol, delay = 0, n = 4) {
  if (!live()) return;
  const t0 = AU.ctx.currentTime + delay;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * .028 + Math.random() * .012, f = 2600 + Math.random() * 1900;
    osc('sine', f, t, .14, env(t, vol * (1 - i / (n + 1)), .001, .12));
    osc('sine', f * 1.51, t, .08, env(t, vol * .4, .001, .07));
  }
  const s = AU.ctx.createBufferSource(), hp = AU.ctx.createBiquadFilter(); s.buffer = AU.noise;
  hp.type = 'highpass'; hp.frequency.value = 6500; s.connect(hp); hp.connect(env(t0, vol * .5, .001, .06)); s.start(t0, Math.random() * .5, .1);
}
function whoosh(vol = .05) {
  if (!live()) return;
  const t = AU.ctx.currentTime, s = AU.ctx.createBufferSource(), bp = AU.ctx.createBiquadFilter();
  s.buffer = AU.noise; bp.type = 'bandpass'; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(1600, t + .09);
  s.connect(bp); bp.connect(env(t, vol, .015, .09)); s.start(t, Math.random() * .5, .14);
}
function thud() {
  if (!live()) return;
  const t = AU.ctx.currentTime, o = osc('sine', 150, t, .14, env(t, .16, .004, .12)); o.frequency.exponentialRampToValueAtTime(80, t + .12);
}
function tick() { if (live()) { const t = AU.ctx.currentTime + .01; osc('triangle', 1760, t, .05, env(t, .025, .001, .04)); } }
function sfxMerge(tiers) {
  tiers.sort((a, b) => b - a);
  const top = tiers[0];
  bell(tierFreq(top), .16 + top * .012, 0, 1 + top * .08);
  if (top >= 4) bell(tierFreq(top) / 2, .07, .0, 1.4);
  tiers.slice(1, 3).forEach((t, i) => bell(tierFreq(t), .07, .045 * (i + 1), .9));
  jingle(.05 + top * .006, .01, 3 + Math.min(6, top >> 1));
}
function sfxStar() {
  [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => bell(523.25 * 2 ** (s / 12), .13, i * .09, 2.2));
  for (let i = 0; i < 6; i++) jingle(.07, .1 + i * .16, 5);
}
function sfxOver() { [7, 4, 2, 0].forEach((s, i) => bell(392 * 2 ** (s / 12), .1, i * .22, 1.6)); }
// Milestone 2: a treasure reaching the tree, the star lifting off, landing on the tree top, and each strand of lights.
function sfxDeco(tier) { bell(tierFreq(tier) * 2, .06, 0, .9); jingle(.03, .02, 3); }
function sfxLift() {
  [0, 2, 4, 7, 9, 12, 14, 16].forEach((s, i) => bell(587.33 * 2 ** (s / 12), .045, i * .1, .9));
  if (!live()) return;
  const t = AU.ctx.currentTime, s = AU.ctx.createBufferSource(), bp = AU.ctx.createBiquadFilter();
  s.buffer = AU.noise; bp.type = 'bandpass'; bp.Q.value = 2;
  bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 1.1);
  s.connect(bp); bp.connect(env(t, .05, .4, .7)); s.start(t, 0, 1.2);
}
function sfxLand() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, .1, i * .012, 2.8));
  bell(261.63, .11, 0, 3); thud();
  for (let i = 0; i < 5; i++) jingle(.06, i * .12, 6);
}
function sfxStrand(k, n) {
  for (let i = 0; i < n; i++) bell(tierFreq(4 + k * 2 + i), .035, i * .04, .7);
  bell(tierFreq(6 + k * 2) / 2, .05, 0, 1.6);
}
