// =====================================================================================
//  Sound: all synthesised with WebAudio. Unlocked from the start tap (iPhone rule) and
//  re-unlocked on every touch, click and key. Mouth-made pokes, a soft wind, a music box.
// =====================================================================================
// iPhone mutes WebAudio in Silent mode unless the page asks for the media playback route;
// older iOS without navigator.audioSession gets there by looping one second of silent PCM.
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; return null; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000)));
  a.loop = true; return a;
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
// an original little waltz for the music box, [midi note, beats]
const TUNE = [[74, 1], [78, 1], [81, 1], [83, 2], [81, 1], [78, 1], [79, 1], [78, 1], [76, 3], [74, 1], [76, 1], [78, 1], [81, 2], [78, 1], [76, 1], [74, 1], [71, 1], [74, 3]];
const Snd = {
  ctx: null, on: false, route: null, nextTune: 6, nextBird: 3,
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
    this.master = c.createGain(); this.master.gain.value = .85;
    const comp = this.out = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 380; fl.Q.value = .5;
    const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.master); s.start();
    this.wind = { fl, g };
    this.on = true;
  },
  // ambience: wind that breathes, a music box now and then, a bird
  update(t, live) {
    if (!this.on) return; const c = this.ctx, now = c.currentTime;
    const w = live ? .035 + .025 * Math.sin(t * .23) * Math.sin(t * .071 + 1) : 0;
    this.wind.g.gain.setTargetAtTime(w, now, .5); this.wind.fl.frequency.setTargetAtTime(320 + 140 * Math.sin(t * .17), now, .8);
    if (!live) return;
    if (t > this.nextTune) { this.musicBox(); this.nextTune = t + 38 + Math.random() * 20; }
    if (t > this.nextBird) { if (Math.random() < .6) this.chirp(.03); this.nextBird = t + 5 + Math.random() * 9; }
  },
  musicBox(vol = .05) {
    let at = 0; const beat = .42;
    for (const [n, len] of TUNE) { this.pluck(midi(n), at, vol); at += len * beat; }
    for (let i = 0; i < 6; i++) this.pluck(midi([50, 45, 43, 50, 45, 50][i]), i * 3 * beat, vol * .55);
  },
  pluck(f, t0, vol) { this.tone(f, 1.6, vol, 'sine', t0); this.tone(f * 3, .4, vol * .25, 'sine', t0); this.tone(f * 5.02, .15, vol * .1, 'sine', t0); },
  burst(dur, type, f0, f1, vol, q = 1, t0 = 0) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + .05);
  },
  tone(f, dur, vol, type = 'sine', t0 = 0, f1) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
  },
  // a sung or hummed syllable: a buzzy source through two vowel formants
  voice(f0, f1, dur, vol, t0 = 0, fa = 500, fb = 900) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 5.5; vg.gain.value = f0 * .015; v.connect(vg); vg.connect(o.frequency);
    for (const [fq, k] of [[fa, 1], [fb, .5]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = 5; const bg = c.createGain(); bg.gain.value = k; o.connect(bp); bp.connect(bg); bg.connect(g); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .03); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    g.connect(this.master); o.start(t); o.stop(t + dur + .05); v.start(t); v.stop(t + dur + .05);
  },
  bell(f, t0 = 0, vol = .1) { this.tone(f, 1.3, vol, 'sine', t0); this.tone(f * 2.76, .45, vol * .35, 'sine', t0); this.tone(f * 5.4, .2, vol * .15, 'sine', t0); },
  jingle(vol = .05, n = 7) { for (let i = 0; i < n; i++) { const f = 2400 + Math.random() * 1800; this.tone(f, .12, vol, 'triangle', i * .045 + Math.random() * .02); this.tone(f * 1.48, .08, vol * .5, 'sine', i * .045); } },
  chirp(vol = .06) { for (let i = 0; i < 3; i++) this.tone(3200 + Math.random() * 600, .07, vol, 'sine', i * .09, 4300 + Math.random() * 500); },
  // Santa's two-finger whistle for the reindeer: a rising swoop, then a long high note
  whistle(vol = .07) {
    this.tone(1500, .22, vol, 'sine', 0, 2500); this.tone(2500, .55, vol, 'sine', .24, 2350);
    this.burst(.8, 'bandpass', 2400, 2300, .025, 6, 0);
  },
  // the sleigh's harness bells, shaken in time with the reindeer's gallop
  sleighBells(dur = 4, vol = .03) {
    for (let k = 0, n = Math.floor(dur / .23); k < n; k++) {
      const v = vol * (k < 3 ? (k + 1) / 3 : 1) * (k > n - 4 ? (n - k) / 4 : 1);
      for (let i = 0; i < 3; i++) { const f = 2600 + Math.random() * 1500; this.tone(f, .11, v, 'triangle', k * .23 + i * .035 + Math.random() * .015); }
    }
  },
  // pokes
  poke(kind, pitch = 1) {
    const P1 = pitch;
    switch (kind) {
      case 'rustle': for (let i = 0; i < 4; i++) this.burst(.12, 'bandpass', 3800, 1800, .1, 1.2, i * .06); this.burst(.5, 'lowpass', 1200, 200, .08, .7, .1); break;
      case 'slide': this.burst(.7, 'lowpass', 900, 160, .22, .6); this.tone(90, .3, .18, 'sine', .55, 45); this.burst(.25, 'lowpass', 500, 80, .2, .7, .55); break;
      case 'door': this.voice(180, 260, .45, .05, 0, 900, 2400); this.tone(140, .08, .12, 'triangle', .02); this.voice(220 * P1, 260 * P1, .22, .1, .3, 500, 1500); this.voice(260 * P1, 200 * P1, .3, .1, .52, 600, 1200); break;
      case 'knock': this.tone(180, .07, .25, 'triangle', 0, 120); this.tone(180, .07, .25, 'triangle', .14, 120); break;
      case 'nope': this.voice(200 * P1, 190 * P1, .17, .12, 0, 280, 900); this.voice(165 * P1, 140 * P1, .24, .12, .22, 280, 900); break;
      case 'hum': this.voice(230 * P1, 290 * P1, .18, .1, 0, 550, 1600); this.voice(300 * P1, 250 * P1, .26, .1, .2, 650, 1100); break;
      case 'giggle': for (let i = 0; i < 4; i++) this.voice((480 + (i % 2) * 90) * P1, (450 + (i % 2) * 80) * P1, .09, .07, i * .1, 800, 2200); break;
      case 'tomte': this.voice(330, 420, .12, .1, 0, 700, 1800); this.voice(420, 300, .2, .1, .14, 600, 1500); break;
      case 'bark': this.voice(380, 220, .09, .16, 0, 700, 1500); this.burst(.06, 'bandpass', 900, 600, .12, 2); this.voice(400, 230, .1, .16, .16, 700, 1500); break;
      case 'meow': this.voice(520, 760, .18, .09, 0, 900, 2000); this.voice(760, 430, .3, .09, .18, 800, 1800); break;
      case 'chirp': this.chirp(.08); break;
      case 'jingle': this.jingle(.05); break;
      case 'clack': this.tone(420, .05, .15, 'triangle', 0, 300); this.tone(320, .06, .12, 'triangle', .07, 240); break;
      case 'straw': for (let i = 0; i < 6; i++) this.burst(.05, 'bandpass', 2400 + i * 300, 1600, .1, 3, i * .035); this.voice(300, 260, .35, .06, .1, 600, 1700); break;
      case 'bucket': this.tone(300, .4, .1, 'triangle', 0, 220); this.burst(.3, 'bandpass', 1400, 400, .12, 1, .35); this.tone(160, .25, .12, 'sine', .35, 90); break;
      case 'boing': this.tone(260, .35, .14, 'triangle', 0, 520); this.burst(.15, 'lowpass', 1500, 300, .1); break;
      case 'snort': this.burst(.3, 'bandpass', 700, 300, .25, 1.5); this.jingle(.03, 4); break;
      case 'moose': this.voice(95, 80, .9, .18, 0, 300, 600); break;
      case 'neigh': this.voice(520, 700, .25, .08, 0, 900, 2000); this.voice(680, 380, .45, .08, .22, 800, 1800); this.jingle(.03, 5); break;
      case 'oink': this.voice(240, 200, .12, .12, 0, 600, 1300); this.voice(250, 190, .14, .12, .16, 600, 1300); break;
      case 'slip': this.tone(600, .3, .08, 'triangle', 0, 260); break;
      case 'swish': this.burst(.32, 'bandpass', 5200, 2600, .09, 2.5); this.burst(.3, 'bandpass', 4200, 2400, .07, 2.5, .3); this.voice(300 * P1, 380 * P1, .2, .07, .05, 650, 1700); break;
      case 'splash': this.burst(.5, 'lowpass', 2600, 300, .2, .7); this.burst(.15, 'bandpass', 1800, 900, .12, 2, .12); this.voice(180, 150, .35, .09, .1, 400, 900); break;
      case 'plop': this.tone(420, .12, .16, 'sine', 0, 900); this.tone(700, .1, .08, 'sine', .08, 1300); break;
      case 'crackle': for (let i = 0; i < 9; i++) this.burst(.03, 'highpass', 2600, 2000, .14, 1, i * .05 + Math.random() * .04); this.burst(.6, 'lowpass', 500, 150, .1, .6); break;
      case 'thock': this.tone(240, .08, .2, 'triangle', 0, 160); this.burst(.05, 'bandpass', 1400, 900, .12, 3); break;
      case 'caw': this.voice(520, 420, .2, .1, 0, 1000, 2200); this.voice(500, 400, .22, .1, .3, 1000, 2200); break;
      case 'yip': this.voice(700, 1000, .08, .1, 0, 1100, 2500); this.voice(760, 980, .08, .1, .14, 1100, 2500); break;
      case 'moo': this.voice(150, 120, .25, .14, 0, 400, 900); this.voice(170, 112, .8, .14, .2, 350, 750); break;
      case 'baa': for (let i = 0; i < 5; i++) this.voice(340 - i * 6, 320 - i * 8, .08, .1, i * .07, 700, 1900); break;
      case 'cluck': for (let i = 0; i < 3; i++) this.voice(620, 460, .06, .1, i * .12, 900, 2100); this.voice(560, 820, .22, .1, .4, 900, 2200); break;
      default: this.burst(.09, 'lowpass', 1300 + Math.random() * 600, 300, .12, .8); break; // snow crunch
    }
  },
  // Santa: a deep, merry ho-ho-ho with sleigh bells, then the puff
  hoho() {
    for (let i = 0; i < 3; i++) this.voice(118 - i * 6, 98 - i * 6, .26, .22, i * .3, 430, 760);
    this.jingle(.05, 10); this.bell(1318.5, .05, .05); this.bell(1568, .2, .05);
  },
  // a page turning: a papery swish
  page() { this.burst(.5, 'bandpass', 700, 3800, .14, .6); this.burst(.3, 'highpass', 4200, 2000, .05, .5, .25); },
  poof() { this.burst(.7, 'bandpass', 600, 3000, .22, .8); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.bell(f, .05 + i * .07, .06)); },
};
