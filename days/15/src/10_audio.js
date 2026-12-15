// =====================================================================================
//  Sound, all synthesised with WebAudio. The blades: a hiss that rises with speed, a bright
//  edge when you carve, a "shhk" with every push, a scrape for a hockey stop, a toe-pick tick
//  and a whoosh to jump, a clack to land. The ice: it sings now and then (the long falling
//  "pew" of a frozen lake, and a low boom), and cracks under a big landing. The folk: a puck
//  off a stick, a goal, clapping, a kid sitting down hard, a perch out of a hole, birds
//  taking off (sparrows' wings and chirps, crows' caws), the fire crackling. Around it: the
//  wind, an owl, snow sliding off a branch, and the slow, airy ambient piece from Day 14.
//  The evening: a church bell, chimes as the tree's lights come on, the chatter and laughter
//  round the picnic, a dog barking, thin ice groaning, a little one crying, kids on sleds,
//  cocoa sloshing, fireworks.
//  Unlocked from a released tap or a key (iPhone Safari only plays after one).
// =====================================================================================
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000)));
  a.loop = true; return a;
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
// four slow chords (Cmaj9, Am9, Fmaj7#11, G6sus), 8 s each, and notes from the C pentatonic over them
const AMB = { len: 8, chords: [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 48, 52, 57, 59], [43, 50, 52, 55, 60]],
  mel: [[76, 79, 83, 86, 88], [76, 79, 81, 84, 88], [76, 79, 81, 84, 88], [74, 76, 79, 84, 86]] };
const Snd = {
  ctx: null, on: false, route: null, amb: { next: 0, i: 0, on: false }, owlT: 20, flumpT: 9, singT: 6, musBase: .4,
  unlock() {
    if (document.hidden) return;
    if (this.ctx) {
      if (this.route && this.route.paused) this.route.play().catch(() => {});
      if (this.ctx.state !== 'running') { this.ctx.resume().catch(() => {}); this.kick(); }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.route = playbackRoute(); if (this.route) this.route.play().catch(() => {});
    const c = new AC(); if (c.state !== 'running') c.resume().catch(() => {});
    this.setup(c); this.kick();
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.ctx.resume().catch(() => {}); });
  },
  kick() { try { const c = this.ctx, s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(); } catch (e) {} },
  setup(c) {
    this.ctx = c;
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; this.master.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    // a wide open reverb (long feedback delays, darker): the night, the music and the ice's voice
    this.air = c.createGain(); this.air.gain.value = 1;
    for (const [dt, fb] of [[.29, .5], [.43, .46], [.61, .42], [.83, .36]]) {
      const dl = c.createDelay(1), f = c.createGain(), lp = c.createBiquadFilter(); dl.delayTime.value = dt; f.gain.value = fb; lp.type = 'lowpass'; lp.frequency.value = 1700;
      this.air.connect(dl); dl.connect(lp); lp.connect(f); f.connect(dl); const o = c.createGain(); o.gain.value = .26; lp.connect(o); o.connect(this.master);
    }
    this.ambG = c.createGain(); this.ambG.gain.value = 0; this.ambLP = c.createBiquadFilter(); this.ambLP.type = 'lowpass'; this.ambLP.frequency.value = 1500;
    this.ambLP.connect(this.ambG); this.ambG.connect(this.master); this.ambG.connect(this.air);
    this.outG = c.createGain(); this.outG.gain.value = 1; this.outG.connect(this.master); this.outG.connect(this.air);
    this.sfx = c.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
    this.wet = c.createGain(); this.wet.gain.value = 1; this.wet.connect(this.master); this.wet.connect(this.air);   // dry and a little of the open air
    this.wind = this.loop('lowpass', 420, .7, 0); this.wind2 = this.loop('bandpass', 1400, 1.8, 0);
    // the blades, always running, their gains follow the skater
    this.glide = this.loop('bandpass', 3000, 1.4, 0); this.glideLo = this.loop('bandpass', 700, .9, 0);
    this.edge = this.loop('highpass', 5200, .7, 0); this.scrape = this.loop('bandpass', 1500, 1.1, 0);
    this.sled = this.loop('bandpass', 950, .8, 0);   // a sled's runners in the snow
    this.chat = this.loop('bandpass', 650, 2.4, 0); this.chat2 = this.loop('bandpass', 1500, 3.5, 0); this.sylT = 0;
    this.master.gain.setTargetAtTime(.9, c.currentTime + .05, .4);
    this.on = true;
  },
  loop(type, f, q, vol) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(0, Math.random() * 2); return { fl, g };
  },
  burst(t, type, f, v, dur, q = 1, dest) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || this.sfx); s.start(t, Math.random() * 1.5); s.stop(t + dur + .02);
    return fl;
  },
  tone(t, f, v, dur, type = 'sine', dest, att = .004) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + .05); return o;
  },
  // a music-box tine: a bright attack, a sine with a soft octave
  tine(t, n, v = .2, dest) { const f = midi(n); this.tone(t, f, v, 1.6, 'sine', dest); this.tone(t, f * 2, v * .3, .5, 'sine', dest); this.tone(t, f * 4.2, v * .12, .12, 'sine', dest); },
  pan(p, dest) { const c = this.ctx; if (!c.createStereoPanner) return dest || this.outG; const s = c.createStereoPanner(); s.pan.value = clamp(p, -1, 1); s.connect(dest || this.outG); return s; },
  // ---- the blades
  stroke(k, pan = 0) {   // a push: "shhk"
    if (!this.on) return; const t = this.ctx.currentTime, d = this.pan(pan * .4, this.sfx);
    const f = this.burst(t, 'bandpass', 2600 + Math.random() * 500, .09 * k, .2, 1.3, d); f.frequency.exponentialRampToValueAtTime(1300, t + .18);
    this.burst(t, 'highpass', 6000, .025 * k, .06, 1, d);
  },
  stopStart(k) { if (!this.on) return; const t = this.ctx.currentTime; this.burst(t, 'highpass', 3500, .12 * k, .08); },
  jump(k) {   // the toe pick, and the air
    if (!this.on) return; const t = this.ctx.currentTime;
    this.burst(t, 'highpass', 3000, .14, .03); this.tone(t, 2300, .04, .04, 'triangle');
    const f = this.burst(t + .02, 'bandpass', 500, .07 + .06 * k, .3 + .2 * k, 1.2); f.frequency.exponentialRampToValueAtTime(1300, t + .3);
  },
  land(k, clean) {   // a clack and a short scrape
    if (!this.on) return; const t = this.ctx.currentTime;
    this.burst(t, 'lowpass', 750, .22 + .12 * k, .13); this.tone(t, 150 + Math.random() * 30, .14 * k + .05, .12, 'sine');
    if (clean) { const f = this.burst(t + .01, 'bandpass', 2600, .09 + .05 * k, .35, 1.3); f.frequency.exponentialRampToValueAtTime(1200, t + .35); }
    else this.burst(t, 'lowpass', 420, .2, .4, .7);
  },
  trick(spins) {   // a little chime for a jump with turns in it
    if (!this.on || spins < 1) return; const t = this.ctx.currentTime + .08, notes = [79, 84, 88, 91, 96];
    notes.slice(0, Math.round(spins * 2) + 1).forEach((n, i) => this.tine(t + i * .08, n, .07, this.wet));
  },
  bump(k) { if (!this.on) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 380, .25 * k, .3, .7); this.burst(t, 'highpass', 4000, .04 * k, .12); },
  plough(k) { if (!this.on) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 500, .12 * k, .22, .8); this.burst(t, 'bandpass', 1500, .06 * k, .15, 1); },
  step() { if (!this.on) return; const t = this.ctx.currentTime, r = Math.random(); this.burst(t, 'bandpass', 900 + r * 700, .12, .1, 1.4); this.burst(t, 'lowpass', 300, .08, .08); },
  // ---- the ice's own voice
  sing(t, k = 1, p = (Math.random() - .5) * 1.6) {   // the long falling "pew" that a frozen lake makes
    if (!this.on) return; const c = this.ctx, dest = this.pan(p), n = 3 + Math.floor(Math.random() * 3);
    let at = 0;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), f0 = 2400 - i * 260 + Math.random() * 300, f1 = 160 + Math.random() * 90, len = .35 + Math.random() * .45;
      o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + len);
      g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(.022 * k, t + at + .006); g.gain.exponentialRampToValueAtTime(.0001, t + at + len + .15);
      o.connect(g); g.connect(dest); o.start(t + at); o.stop(t + at + len + .2);
      at += .05 + Math.random() * .1;
    }
    this.burst(t, 'lowpass', 90, .16 * k, 1.4, .7, dest);
  },
  crack(k) {   // a big landing: the ice cracks, then sings
    if (!this.on) return; const t = this.ctx.currentTime;
    this.burst(t, 'highpass', 1400, .26 * k, .05); this.burst(t, 'bandpass', 600, .2 * k, .25, .8);
    for (let i = 0; i < 6; i++) this.burst(t + .03 + i * (.02 + Math.random() * .04), 'highpass', 2500 + Math.random() * 3000, .08 * k, .02);
    this.sing(t + .12, 1.3 * k, 0); this.singT = Math.max(this.singT, 8);
  },
  fresh() {   // new ice: a soft sweep and a little run of tines
    if (!this.on) return; const t = this.ctx.currentTime, f = this.burst(t, 'bandpass', 600, .1, 1.1, 1.2, this.wet); f.frequency.exponentialRampToValueAtTime(3200, t + 1);
    [72, 76, 79, 84, 88].forEach((n, i) => this.tine(t + .15 + i * .09, n, .06, this.wet));
  },
  // ---- the folk
  puck(k, pan = 0) { if (!this.on || k < .02) return; const t = this.ctx.currentTime, d = this.pan(pan * .6, this.sfx); this.burst(t, 'bandpass', 2300, .32 * k, .045, 2.2, d); this.tone(t, 820 + Math.random() * 260, .07 * k, .05, 'triangle', d); },
  goal(k) { if (!this.on || k < .02) return; const t = this.ctx.currentTime + .05; [72, 76, 79, 84, 88].forEach((n, i) => this.tine(t + i * .07, n, .07 * k, this.wet)); this.clap(k * .7); },
  clap(k) {   // a few people clapping
    if (!this.on || k < .02) return; const t = this.ctx.currentTime, n = 28;
    for (let i = 0; i < n; i++) { const at = t + .05 + i / n * 1.3 + Math.random() * .05; this.burst(at, 'bandpass', 1000 + Math.random() * 1600, .1 * k * (1 - i / (n + 8)), .03, 1.3, this.wet); }
  },
  tag(k) { if (!this.on || k < .02) return; const t = this.ctx.currentTime; this.tine(t, 84, .05 * k, this.wet); this.tine(t + .09, 88, .05 * k, this.wet); },
  flop(k) { if (!this.on || k < .02) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 480, .24 * k, .22, .8); this.burst(t + .02, 'bandpass', 2300, .07 * k, .3, 1.2); },
  splash(k, pan = 0) {   // a fish out of the hole
    if (!this.on || k < .02) return; const t = this.ctx.currentTime, d = this.pan(pan * .6, this.sfx);
    const f = this.burst(t, 'bandpass', 900, .16 * k, .35, 1.1, d); f.frequency.exponentialRampToValueAtTime(2600, t + .3);
    for (let i = 0; i < 5; i++) this.burst(t + .05 + Math.random() * .3, 'highpass', 3000 + Math.random() * 2000, .03 * k, .04, 1, d);
  },
  plop(k) { if (!this.on || k < .02) return; const t = this.ctx.currentTime, o = this.tone(t, 520, .08 * k, .14, 'sine'); o.frequency.exponentialRampToValueAtTime(160, t + .12); },
  flutter(n, k, pan = 0, crow) {   // a flock taking off: wingbeats, and chirps (or caws)
    if (!this.on || k < .02) return; const c = this.ctx, t = c.currentTime, d = this.pan(pan * .7, this.sfx), m = Math.min(2.2, .8 + n * .2), beats = 9 + Math.min(10, n * 2);
    for (let i = 0; i < beats; i++) { const at = t + i * (crow ? .07 : .03) + Math.random() * .02; this.burst(at, 'bandpass', crow ? 500 + Math.random() * 300 : 1200 + Math.random() * 900, .07 * k * m * (1 - i / (beats + 4)), crow ? .06 : .03, 1.6, d); }
    if (crow) { for (let j = 0; j < 2; j++) { const at = t + .1 + j * .32, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(430, at); o.frequency.exponentialRampToValueAtTime(330, at + .2);
        bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 2; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.07 * k, at + .02); g.gain.exponentialRampToValueAtTime(.0001, at + .24);
        o.connect(bp); bp.connect(g); g.connect(this.wet); o.start(at); o.stop(at + .3); } return; }
    for (let j = 0; j < 2 + Math.min(4, n >> 1); j++) { const at = t + .05 + Math.random() * .5, o = c.createOscillator(), g = c.createGain(), f0 = 3600 + Math.random() * 1400;
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * 1.35, at + .03); o.frequency.exponentialRampToValueAtTime(f0 * .85, at + .07);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.025 * k, at + .008); g.gain.exponentialRampToValueAtTime(.0001, at + .08); o.connect(g); g.connect(this.wet); o.start(at); o.stop(at + .1); }
  },
  // ---- every frame: the wind, the blades, the ice, the music
  tick(dt, st) {
    if (!this.on) return; const t = this.ctx.currentTime;
    const gust = .6 + .4 * Math.sin(t * .23) * Math.sin(t * .071 + 1), w = .08 * gust;
    this.wind.g.gain.setTargetAtTime(w, t, .3); this.wind2.g.gain.setTargetAtTime(w * .15, t, .3); this.wind.fl.frequency.setTargetAtTime(320 + gust * 240, t, .5);
    const s = st.glide;   // 0..1: speed on the blades, 0 in the air or the snow
    this.glide.g.gain.setTargetAtTime(.075 * s * s + .02 * s, t, .06); this.glide.fl.frequency.setTargetAtTime(2200 + 2600 * s + 1800 * st.carve, t, .08);
    this.glideLo.g.gain.setTargetAtTime(.035 * s, t, .08);
    this.edge.g.gain.setTargetAtTime(.06 * st.carve * s, t, .05);
    this.scrape.g.gain.setTargetAtTime(st.stop * .32, t, .04); this.scrape.fl.frequency.setTargetAtTime(900 + 900 * st.stop, t, .05);
    this.sled.g.gain.setTargetAtTime(.1 * (st.sled || 0), t, .08); this.sled.fl.frequency.setTargetAtTime(700 + 600 * (st.sled || 0), t, .1);
    // voices round the picnic: syllables of murmur, and now and then a laugh
    const ch = st.chat || 0;
    if (dt > 0 && (this.sylT -= dt) < 0) { this.sylT = .07 + Math.random() * .16; const on = Math.random() < .72, v = on ? (.025 + Math.random() * .035) * ch : .003 * ch;
      this.chat.g.gain.setTargetAtTime(v, t, .03); this.chat.fl.frequency.setTargetAtTime(480 + Math.random() * 520, t, .03); this.chat2.g.gain.setTargetAtTime(v * .35, t, .03); }
    if (dt > 0 && ch > .15 && Math.random() < dt * .09 * ch) this.laugh(ch, (Math.random() - .5) * .8);
    if (dt > 0) {
      if (st.fire > .02 && Math.random() < dt * 16 * st.fire) this.burst(t, Math.random() < .3 ? 'bandpass' : 'highpass', 1800 + Math.random() * 3000, (.03 + Math.random() * .05) * st.fire, .015 + Math.random() * .02, 1.4);
      if ((this.owlT -= dt) < 0) { this.owlT = 30 + Math.random() * 30; this.owl(t + .1); }
      if ((this.flumpT -= dt) < 0) { this.flumpT = 12 + Math.random() * 16; this.flump(t + .05); }
      if ((this.singT -= dt) < 0) { this.singT = 9 + Math.random() * 16; this.sing(t + .05, .8); }
    }
    // the ambient piece
    const a = this.amb; if (!a.on) return;
    if (a.next < t - 1) a.next = t + .1;
    while (a.next < t + .3) { this.ambChord(a.next, a.i); a.next += AMB.len; a.i = (a.i + 1) % AMB.chords.length; }
  },
  musicStart(vol = .45) { if (!this.on) return; const a = this.amb; if (!a.on) { a.on = true; a.next = this.ctx.currentTime + .3; } this.musicVol(vol, .8); },
  musicVol(v, tc = 1) { if (!this.on) return; this.musBase = v; this.ambG.gain.setTargetAtTime(v * .7, this.ctx.currentTime, tc); },
  // one slow chord of the ambient piece, a low root, and a few glassy notes drifting over it
  ambChord(t, i) {
    const c = this.ctx, ch = AMB.chords[i], L = AMB.len, rise = 2.6, fall = 3.2;
    for (const [k, n] of ch.entries()) for (const [type, det, v] of [['sine', 0, .02], ['triangle', 4, .009]]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = midi(n + (k ? 12 : 0)); o.detune.value = det * (k & 1 ? 1 : -1);
      const vv = v * (k ? 1 : 1.5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vv, t + rise); g.gain.setValueAtTime(vv, t + L - .4); g.gain.linearRampToValueAtTime(0, t + L + fall);
      o.connect(g); g.connect(this.ambLP); o.start(t); o.stop(t + L + fall + .1);
    }
    this.tone(t, midi(ch[0] - 12), .05, L + 1, 'sine', this.ambLP, 1.8);
    const mel = AMB.mel[i], nN = 2 + Math.floor(Math.random() * 3); let at = .6 + Math.random() * 1.2;
    for (let k = 0; k < nN && at < L - .5; k++) { const n = mel[Math.floor(Math.random() * mel.length)];
      this.tone(t + at, midi(n), .045, 3.2, 'sine', this.ambG, .01); this.tone(t + at, midi(n) * 2, .01, 1.2, 'sine', this.ambG, .005);
      at += 1 + Math.random() * 2.4; }
  },
  owl(t) {   // a tawny owl, far off: hoo... hoo-hoo
    const c = this.ctx, dest = this.pan((Math.random() - .5) * 1.4), f = 360 + Math.random() * 50;
    for (const [d, len, v] of [[0, .5, .05], [.85, .22, .035], [1.12, .6, .045]]) {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      o.frequency.setValueAtTime(f * 1.06, t + d); o.frequency.exponentialRampToValueAtTime(f, t + d + len * .6);
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(v, t + d + .07); g.gain.setValueAtTime(v, t + d + len * .6); g.gain.exponentialRampToValueAtTime(.0001, t + d + len + .2);
      o.connect(lp); lp.connect(g); g.connect(dest); o.start(t + d); o.stop(t + d + len + .3);
    }
  },
  flump(t) {   // a clump of snow sliding off a branch, and a little sprinkle after
    const dest = this.pan((Math.random() - .5) * 1.6);
    this.burst(t, 'lowpass', 420 + Math.random() * 200, .1, .45, .7, dest);
    for (let k = 0; k < 5; k++) this.burst(t + .12 + Math.random() * .5, 'highpass', 4500 + Math.random() * 2500, .012, .08, 1, dest);
  },
  // ---- the evening
  bell(k = 1) {   // a church bell across the snow (struck twice)
    if (!this.on) return; const t = this.ctx.currentTime + .05;
    for (let j = 0; j < 2; j++) for (const [r, v, d] of [[.5, .09, 5], [1, .12, 3.6], [1.19, .06, 2.4], [1.5, .05, 2], [2, .05, 1.6], [2.52, .03, 1.1], [3.01, .02, .8]])
      this.tone(t + j * 1.4, midi(55) * r, v * k * (j ? .8 : 1), d, 'sine', this.wet, .006);
  },
  tier(i) {   // a band of the tree's lights comes on: a rising run, a little higher each time
    if (!this.on) return; const t = this.ctx.currentTime + .05, base = [72, 74, 76, 79, 81, 84, 86][clamp(i, 0, 6)];
    [0, 4, 7, 12].forEach((n, j) => this.tine(t + j * .09, base + n, .07, this.wet)); this.tone(t, midi(base - 24), .05, 2.2, 'sine', this.wet, .05);
  },
  star() {   // the star: a big shimmering chord
    if (!this.on) return; const t = this.ctx.currentTime + .05;
    [60, 64, 67, 72, 76, 79, 84, 88, 91].forEach((n, j) => this.tine(t + j * .06, n, .06, this.wet));
    for (const n of [36, 48, 55]) this.tone(t, midi(n), .06, 5, 'sine', this.wet, .4);
    const f = this.burst(t, 'bandpass', 500, .08, 2.6, 1.2, this.wet); f.frequency.exponentialRampToValueAtTime(5000, t + 2.4);
  },
  ding(up = true) {   // picked something up / handed it over
    if (!this.on) return; const t = this.ctx.currentTime; (up ? [79, 84] : [84, 79, 76]).forEach((n, i) => this.tine(t + i * .08, n, .06, this.wet));
  },
  nope() { if (!this.on) return; const t = this.ctx.currentTime; [67, 63].forEach((n, i) => this.tine(t + i * .12, n, .05, this.wet)); },
  slosh(k) { if (!this.on || k < .02) return; const t = this.ctx.currentTime, f = this.burst(t, 'bandpass', 700, .1 * k, .25, 2); f.frequency.exponentialRampToValueAtTime(1800, t + .2); },
  bark(k, pan = 0) {   // woof (twice, sometimes)
    if (!this.on || k < .02) return; const c = this.ctx, t = c.currentTime, d = this.pan(pan * .7, this.sfx), n = Math.random() < .5 ? 1 : 2;
    for (let j = 0; j < n; j++) { const at = t + j * .2, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(520, at); o.frequency.exponentialRampToValueAtTime(300, at + .1); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 1.4;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.14 * k, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + .13);
      o.connect(bp); bp.connect(g); g.connect(d); o.start(at); o.stop(at + .16); this.burst(at, 'bandpass', 1600, .06 * k, .08, 1.5, d); }
  },
  creak(k, pan = 0) {   // thin ice groaning under you, and a few ticks
    if (!this.on || k < .02) return; const c = this.ctx, t = c.currentTime, d = this.pan(pan * .5, this.wet), o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(90 + Math.random() * 40, t); o.frequency.linearRampToValueAtTime(60 + Math.random() * 30, t + .7);
    bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12 * k, t + .08); g.gain.exponentialRampToValueAtTime(.0001, t + .85);
    o.connect(bp); bp.connect(g); g.connect(d); o.start(t); o.stop(t + .9);
    for (let i = 0; i < 4; i++) this.burst(t + .1 + Math.random() * .5, 'highpass', 2600 + Math.random() * 2500, .05 * k, .02, 1, d);
  },
  voice(t, f0, f1, dur, k, form = 1100, pan = 0, type = 'triangle') {   // a little voice-ish sound: a pitch glide through a formant
    const c = this.ctx, d = this.pan(pan * .6, this.wet), o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); bp.type = 'bandpass'; bp.frequency.value = form; bp.Q.value = 1.6;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + .03); g.gain.setTargetAtTime(0, t + dur * .7, dur * .15);
    o.connect(bp); bp.connect(g); g.connect(d); o.start(t); o.stop(t + dur + .3);
  },
  cry(k, pan = 0) { if (!this.on || k < .02) return; const t = this.ctx.currentTime; this.voice(t, 620, 470, .6, .05 * k, 1300, pan, 'sawtooth'); this.voice(t + .75, 560, 430, .5, .04 * k, 1300, pan, 'sawtooth'); },
  laugh(k, pan = 0) { if (!this.on || k < .02) return; const t = this.ctx.currentTime, f = 200 + Math.random() * 120; for (let i = 0; i < 4 + (Math.random() * 3 | 0); i++) this.voice(t + i * .13, f * (1 - i * .03), f * .92, .1, .035 * k, 900, pan); },
  whee(k, pan = 0) { if (!this.on || k < .02) return; const t = this.ctx.currentTime; this.voice(t, 700, 1150, .55, .035 * k, 1800, pan, 'sine'); },
  launch() { if (!this.on) return; const t = this.ctx.currentTime, o = this.tone(t, 500, .025, 1.1, 'sine', this.wet, .1); o.frequency.exponentialRampToValueAtTime(1900, t + 1); this.burst(t, 'highpass', 3000, .03, .8, 1); },
  boom(k = 1, pan = 0) {
    if (!this.on) return; const t = this.ctx.currentTime, d = this.pan(pan * .6, this.wet);
    this.burst(t, 'lowpass', 140, .45 * k, 1.4, .7, d); this.burst(t, 'bandpass', 700, .1 * k, .3, 1, d);
    for (let i = 0; i < 14; i++) this.burst(t + .25 + Math.random() * 1, 'highpass', 3000 + Math.random() * 3000, .03 * k, .025, 1, d);
  },
};
