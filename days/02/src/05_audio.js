// =====================================================================================
//  Sound: all synthesised with WebAudio. Unlocked from a tap release (iPhone rule).
// =====================================================================================
// iPhone mutes WebAudio in Silent mode unless the page asks for the media playback route;
// older iOS without navigator.audioSession gets there by looping one second of silent PCM.
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; return null; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000)));
  a.loop = true; return a;
}
const Snd = {
  ctx: null, on: false, route: null,
  unlock() {
    if (document.hidden) return;
    if (this.ctx) {
      if (this.route && this.route.paused) this.route.play().catch(() => {});
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.route = playbackRoute(); if (this.route) this.route.play().catch(() => {});
    const c = this.ctx = new AC(); if (c.state !== 'running') c.resume().catch(() => {});
    const o = c.createOscillator(), g0 = c.createGain(); g0.gain.value = 0; o.connect(g0); g0.connect(c.destination); o.start(); o.stop(c.currentTime + .05);
    this.master = c.createGain(); this.master.gain.value = .8;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.master); s.start(); return { fl, g }; };
    this.hiss = loop('bandpass', 1400, .7); this.wind = loop('lowpass', 500, .4);
    this.on = true;
  },
  // continuous layers follow the sled every frame
  update(s, dt, live = true) {
    if (!this.on) return; const t = this.ctx.currentTime, sp = Math.hypot(s.vx, s.vy);
    if (!live) { this.hiss.g.gain.setTargetAtTime(0, t, .05); this.wind.g.gain.setTargetAtTime(0, t, .2); return; }
    const v = Math.min(1.2, sp / TUNE.maxSpeed), hg = s.grounded && !s.stopped && !s.falling ? .03 + v * v * .32 : 0;
    this.hiss.g.gain.setTargetAtTime(hg, t, .05); this.hiss.fl.frequency.setTargetAtTime(600 + v * 2600, t, .1);
    this.wind.g.gain.setTargetAtTime(.04 + (s.grounded ? 0 : .1 + v * .14) + v * .06, t, .2); this.wind.fl.frequency.setTargetAtTime(250 + v * 700 + (s.grounded ? 0 : 300), t, .3);
  },
  burst(dur, type, f0, f1, vol, q = 1) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  tone(f, dur, vol, type = 'sine', t0 = 0, f1) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
  },
  bell(f, t0 = 0, vol = .12) { this.tone(f, 1.4, vol, 'sine', t0); this.tone(f * 2.76, .5, vol * .35, 'sine', t0); this.tone(f * 5.4, .25, vol * .15, 'sine', t0); },
  jump() { this.burst(.35, 'bandpass', 600, 2600, .35, 1.5); this.tone(220, .12, .08, 'triangle', 0, 330); },
  land(q, vn) {
    const v = Math.min(1, vn / 14);
    this.burst(.18 + v * .25, 'lowpass', 900 + v * 600, 120, .25 + v * .5);
    this.tone(110, .25, .15 + v * .25, 'sine', 0, 45);
    const PENT = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
    if (q === 'perfect') { this.bell(PENT[3]); this.bell(PENT[5], .09); }
    else if (q === 'smooth') this.bell(PENT[(Math.random() * 3) | 0], 0, .09);
  },
  whoosh() { this.burst(.45, 'bandpass', 400, 3200, .35, 2); },
  thud(vn) { const v = Math.min(1, vn / 14); this.tone(80, .3, .3 + v * .3, 'sine', 0, 35); this.burst(.15, 'lowpass', 500, 80, .4 + v * .3); },
  catch() { this.tone(1567.98, .08, .08, 'square', 0, 2093);  [783.99, 1046.5, 1318.5].forEach((f, i) => this.bell(f, i * .06, .1)); },
  fall() { this.burst(.5, 'lowpass', 1800, 90, .55); this.tone(300, .6, .15, 'triangle', 0, 70); },
  lose() { this.tone(520, .35, .14, 'triangle', .04, 160); this.burst(.12, 'highpass', 3000, 1500, .15); },
  cheer(vol = .08) {
    this.burst(.55, 'bandpass', 910, 1400, vol, .75);
    [280, 370, 520].forEach((f, i) => this.tone(f, .22 + i * .06, vol * .29, 'triangle', i * .045, f * 1.47));
  },
  finish() {
    this.burst(.55, 'lowpass', 1000, 85, .28);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.bell(f, i * .13, .12));
  },
  gift(i) {
    const f = [659.25, 783.99, 880, 1046.5][i % 4];
    this.cheer(.065); this.bell(f, 0, .09); this.bell(f * 1.5, .09, .07);
  },
  finale() {
    this.cheer(.12); this.burst(.8, 'lowpass', 1500, 105, .3);
    [523.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => this.bell(f, i * .085, .1));
  },
};
