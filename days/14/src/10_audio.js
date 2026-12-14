// =====================================================================================
//  Sound, all synthesised with WebAudio: wind, footsteps (snow crunch, packed path, ice
//  ticks, wooden boards), the bell, the robin's chirp, snowball pats, the rabbit, the fire
//  (a whoosh, then crackles over a low rumble), plinks for baubles and bulbs, a light
//  switch, and the music: a music box playing Silent Night (Franz Gruber, 1818: public
//  domain), with a soft pad once the fire is lit and bells and a bass at the payoff.
//  The carol plays inside the cabin (and at the ending); outside there is a slow, airy
//  ambient piece instead (pad chords, a few glassy notes, a wide open reverb) with the
//  sounds of a night in the woods: the wind, an owl, snow sliding off a branch, a chime.
//  Unlocked from a released tap or a key (iPhone Safari only plays after one).
// =====================================================================================
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000)));
  a.loop = true; return a;
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
// Silent Night in C, 3/4: [midi, beats]; chords one per bar
const SILENT = {
  mel: [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3],
    [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
    [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3],
    [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3],
    [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3],
    [72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]],
  chords: 'C C C C G G C C F F C C F F C C G G C C C G C C',
};
const CH = { C: [48, 52, 55], F: [53, 57, 60], G: [43, 50, 55, 59] };
// outside: four slow chords (Cmaj9, Am9, Fmaj7#11, G6sus), 8 s each, and notes from the C pentatonic over them
const AMB = { len: 8, chords: [[48, 55, 59, 62, 64], [45, 52, 55, 59, 60], [41, 48, 52, 57, 59], [43, 50, 52, 55, 60]],
  mel: [[76, 79, 83, 86, 88], [76, 79, 81, 84, 88], [76, 79, 81, 84, 88], [74, 76, 79, 84, 86]] };
const Snd = {
  ctx: null, on: false, route: null, layer: 0, inside: 0, calm: 0, fire: 0, songMix: 0, musBase: 0, amb: { next: 0, i: 0 }, owlT: 14, flumpT: 7, chimeT: 9,
  mus: { t0: 0, i: 0, next: 0, beat: 60 / 76, on: false },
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
    // a small room: two feedback delays through a low-pass, for the music and the bells
    this.verb = c.createGain(); this.verb.gain.value = 1;
    for (const [dt, fb] of [[.113, .42], [.171, .38], [.237, .3]]) {
      const dl = c.createDelay(.5), f = c.createGain(), lp = c.createBiquadFilter(); dl.delayTime.value = dt; f.gain.value = fb; lp.type = 'lowpass'; lp.frequency.value = 2400;
      this.verb.connect(dl); dl.connect(lp); lp.connect(f); f.connect(dl); const o = c.createGain(); o.gain.value = .32; lp.connect(o); o.connect(this.master);
    }
    this.musG = c.createGain(); this.musG.gain.value = 0; this.musG.connect(this.master); this.musG.connect(this.verb);
    // outside: a wide open reverb (long feedback delays, darker), the ambient music and the night's sounds
    this.air = c.createGain(); this.air.gain.value = 1;
    for (const [dt, fb] of [[.29, .5], [.43, .46], [.61, .42], [.83, .36]]) {
      const dl = c.createDelay(1), f = c.createGain(), lp = c.createBiquadFilter(); dl.delayTime.value = dt; f.gain.value = fb; lp.type = 'lowpass'; lp.frequency.value = 1700;
      this.air.connect(dl); dl.connect(lp); lp.connect(f); f.connect(dl); const o = c.createGain(); o.gain.value = .26; lp.connect(o); o.connect(this.master);
    }
    this.ambG = c.createGain(); this.ambG.gain.value = 0; this.ambLP = c.createBiquadFilter(); this.ambLP.type = 'lowpass'; this.ambLP.frequency.value = 1500;
    this.ambLP.connect(this.ambG); this.ambG.connect(this.master); this.ambG.connect(this.air);
    this.outG = c.createGain(); this.outG.gain.value = 1; this.outG.connect(this.master); this.outG.connect(this.air);
    this.sfx = c.createGain(); this.sfx.gain.value = 1; this.sfx.connect(this.master);
    this.wind = this.loop('lowpass', 420, .7, 0); this.wind2 = this.loop('bandpass', 1400, 1.8, 0);
    this.rumble = this.loop('lowpass', 180, .8, 0);
    this.master.gain.setTargetAtTime(.9, c.currentTime + .05, .4);
    this.on = true; this.crackleT = 0;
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
  // a bell strike: inharmonic partials
  bell(t, f, v, dur = 1, dest) { for (const [m, k] of [[1, 1], [2.0, .5], [2.76, .35], [5.4, .18], [8.9, .08]]) this.tone(t, f * m, v * k, dur / (1 + m * .35), 'sine', dest || this.sfx); },
  // a music-box tine: a bright attack, a sine with a soft octave
  tine(t, n, v = .2, dest) { const f = midi(n); this.tone(t, f, v, 1.6, 'sine', dest); this.tone(t, f * 2, v * .3, .5, 'sine', dest); this.tone(t, f * 4.2, v * .12, .12, 'sine', dest); },
  // ---- the world
  step(surface, k = 1) {
    if (!this.on) return; const t = this.ctx.currentTime, r = Math.random();
    if (surface === 'snow') { this.burst(t, 'bandpass', 900 + r * 700, .16 * k, .11, 1.4); this.burst(t, 'lowpass', 300, .1 * k, .08); this.burst(t + .02, 'highpass', 3500, .04 * k, .05); }
    else if (surface === 'path') { this.burst(t, 'bandpass', 1300 + r * 500, .11 * k, .07, 1.6); this.burst(t, 'lowpass', 260, .08 * k, .06); }
    else if (surface === 'ice') { this.burst(t, 'highpass', 4000, .05 * k, .04); this.tone(t, 1700 + r * 400, .03 * k, .06, 'triangle'); }
    else { this.burst(t, 'lowpass', 500, .18 * k, .07); this.tone(t, 140 + r * 30, .14 * k, .09, 'sine'); }
  },
  bellRing() {
    if (!this.on) return; const t = this.ctx.currentTime;
    this.burst(t, 'bandpass', 2600, .12, .06, 2);
    this.bell(t, midi(67), .22, 4.5, this.verb); this.bell(t, midi(67), .22, 4.5);
    this.bell(t + .55, midi(67), .12, 3.5, this.verb); this.bell(t + .55, midi(67), .1, 3.5);
    this.burst(t + .3, 'lowpass', 800, .12, .7);   // snow slipping off its roof
  },
  chirp() {
    if (!this.on) return; const c = this.ctx, t0 = c.currentTime;
    for (let k = 0; k < 4; k++) {
      const t = t0 + k * .11 + (k > 1 ? .12 : 0), o = c.createOscillator(), g = c.createGain(), f = 3400 + Math.random() * 600;
      o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (k & 1 ? .75 : 1.35), t + .07);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.08, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .09);
      o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + .1);
    }
  },
  flutter() { if (!this.on) return; const t = this.ctx.currentTime; for (let k = 0; k < 6; k++) this.burst(t + k * .045, 'bandpass', 900, .05, .04, 1.2); },
  pat(stage) { if (!this.on) return; const t = this.ctx.currentTime; for (let k = 0; k < 3; k++) { this.burst(t + k * .14, 'lowpass', 500 + k * 60, .25, .12); this.burst(t + k * .14, 'bandpass', 1500, .06, .06); } this.tine(t + .5, [72, 76, 79][stage - 1] || 72, .12); },
  nibble() { if (!this.on) return; const t = this.ctx.currentTime; for (let k = 0; k < 8; k++) this.burst(t + k * .09 + Math.random() * .03, 'bandpass', 2800 + Math.random() * 1200, .06, .025, 3); },
  thump() { if (!this.on) return; const t = this.ctx.currentTime; this.tone(t, 80, .25, .18); this.burst(t, 'lowpass', 300, .2, .12); },
  // a little moment found: a soft music-box arpeggio
  moment(n) { if (!this.on) return; const t = this.ctx.currentTime + .15; [72, 76, 79, 84].slice(0, 2 + n % 3).forEach((m, i) => this.tine(t + i * .12, m + 7, .1, this.verb)); },
  take(kind) {
    if (!this.on) return; const t = this.ctx.currentTime;
    if (kind === 'orn') { [84, 88, 91].forEach((n, i) => this.tine(t + i * .08, n, .08, this.verb)); this.burst(t, 'highpass', 6000, .04, .4); return; }
    if (kind === 'wood') { for (let k = 0; k < 3; k++) { this.burst(t + k * .1, 'lowpass', 700, .3, .1); this.tone(t + k * .1, 200 - k * 20, .15, .12); } }
    else { for (let k = 0; k < 6; k++) this.tone(t + k * .03, 2600 + Math.random() * 1500, .03, .12, 'square'); this.burst(t, 'bandpass', 2000, .06, .2); }
    this.tine(t + .25, 79, .1, this.verb); this.tine(t + .37, 84, .1, this.verb);
  },
  // the evening's extras
  lantern(i) { if (!this.on) return; const t = this.ctx.currentTime; this.burst(t, 'highpass', 3000, .12, .05); this.burst(t + .03, 'bandpass', 1200, .1, .35, 1).frequency.exponentialRampToValueAtTime(500, t + .35); this.tine(t + .2, [76, 79, 81, 84, 88][i % 5], .09, this.verb); },
  clank() { if (!this.on) return; const t = this.ctx.currentTime; this.tone(t, 620, .06, .25, 'triangle'); this.tone(t, 1460, .03, .18, 'triangle'); this.burst(t, 'bandpass', 2400, .06, .05, 3); },
  fill() { if (!this.on) return; const t = this.ctx.currentTime; for (let k = 0; k < 4; k++) this.burst(t + k * .12, 'bandpass', 900 + k * 120, .16, .1, 1.4); this.clank(); },
  whistle() {
    if (!this.on) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), vg = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2250, t + .6); v.frequency.value = 7; vg.gain.value = 25; v.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .3); g.gain.setValueAtTime(.06, t + 1.3); g.gain.exponentialRampToValueAtTime(.0001, t + 1.8);
    o.connect(g); g.connect(this.sfx); o.start(t); v.start(t); o.stop(t + 1.9); v.stop(t + 1.9); this.burst(t, 'highpass', 5000, .03, 1.6);
  },
  pour() { if (!this.on) return; const t = this.ctx.currentTime; const f = this.burst(t, 'bandpass', 700, .12, .9, 2); f.frequency.linearRampToValueAtTime(1400, t + .8); this.tone(t + .95, 3000, .03, .05); this.tine(t + 1.1, 79, .08, this.verb); },
  sip() { if (!this.on) return; const t = this.ctx.currentTime; this.burst(t, 'bandpass', 1800, .05, .25, 4); this.tine(t + .4, 72, .05, this.verb); },
  swish(k = 0) { if (!this.on) return; const t = this.ctx.currentTime; const f = this.burst(t, 'bandpass', 700 + k * 80, .14, .35, 1.2); f.frequency.exponentialRampToValueAtTime(1600, t + .3); },
  shootingStar() { if (!this.on) return; const t = this.ctx.currentTime; [96, 93, 91, 88, 86, 84].forEach((n, i) => this.tine(t + i * .07, n, .06, this.verb)); const f = this.burst(t, 'highpass', 9000, .05, 1); f.frequency.exponentialRampToValueAtTime(3000, t + .9); },
  seeds() { if (!this.on) return; const t = this.ctx.currentTime; for (let k = 0; k < 14; k++) this.burst(t + k * .035 + Math.random() * .02, 'highpass', 5000 + Math.random() * 3000, .05, .02); },
  birds() { if (!this.on) return; this.chirp(); setTimeout(() => this.chirp(), 350); setTimeout(() => this.chirp(), 900); },
  look() { if (!this.on) return; this.tine(this.ctx.currentTime, 67, .06); },
  door() { if (!this.on) return; const t = this.ctx.currentTime, f = this.burst(t, 'bandpass', 400, .08, .5, 8); f.frequency.exponentialRampToValueAtTime(900, t + .4); },
  fireStart() {
    if (!this.on) return; const t = this.ctx.currentTime;
    this.burst(t, 'bandpass', 600, .2, .4, 1).frequency.exponentialRampToValueAtTime(2200, t + .35);
    this.burst(t + .25, 'lowpass', 400, .35, 1.2);
    this.fire = 1;
  },
  plink(k) { if (!this.on) return; this.tine(this.ctx.currentTime, [72, 74, 76, 79, 81, 84, 86, 88][k % 8], .1, this.verb); },
  click() { if (!this.on) return; const t = this.ctx.currentTime; this.burst(t, 'highpass', 2500, .2, .03); this.tone(t, 900, .06, .03, 'square'); },
  pop(k) { if (!this.on) return; const t = this.ctx.currentTime; this.tone(t, midi(84 + (k % 12)), .05, .25, 'sine', this.verb); this.burst(t, 'highpass', 6000, .03, .03); },
  glassIn() { if (!this.on) return; const t = this.ctx.currentTime; [96, 91, 88, 84, 79].forEach((n, i) => this.tine(t + i * .11, n, .05, this.air)); const f = this.burst(t, 'bandpass', 5200, .04, 1.4, 2, this.air); f.frequency.exponentialRampToValueAtTime(1800, t + 1.3); },
  starShine() { if (!this.on) return; const t = this.ctx.currentTime; [84, 88, 91, 96].forEach((n, i) => this.tine(t + i * .06, n, .08, this.verb)); this.burst(t, 'highpass', 7000, .05, 1); },
  // ---- every frame: wind, the fire, the ice, the music
  tick(dt, st) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime;
    this.inside = damp(this.inside, st.inside ? 1 : 0, 3, dt);
    const gust = .6 + .4 * Math.sin(t * .23) * Math.sin(t * .071 + 1);
    const w = (.09 * gust) * (1 - this.inside * .7) * (1 - st.calm * .6);
    this.wind.g.gain.setTargetAtTime(w, t, .3); this.wind2.g.gain.setTargetAtTime(w * .15, t, .3); this.wind.fl.frequency.setTargetAtTime(320 + gust * 240, t, .5);
    const fireNear = this.fire * (st.fireNear || 0);
    this.rumble.g.gain.setTargetAtTime(.05 * fireNear, t, .3);
    if (this.fire && (this.crackleT -= dt) < 0) { this.crackleT = .05 + Math.random() * .35; if (fireNear > .05) { this.burst(t, 'highpass', 1800 + Math.random() * 3000, (.04 + Math.random() * .07) * fireNear, .02 + Math.random() * .03); if (Math.random() < .2) this.burst(t, 'bandpass', 900, .08 * fireNear, .06, 2); } }
    if (!this.iceS) this.iceS = this.loop('bandpass', 3200, 2, 0);
    this.iceS.g.gain.setTargetAtTime(st.slide * .035, t, .08);
    // the night outside, quieter from indoors and at the ending
    const out = (1 - this.inside * .85) * (1 - st.calm * .7);
    this.outG.gain.setTargetAtTime(out, t, .3);
    if (dt > 0 && out > .1) {
      if ((this.owlT -= dt) < 0) { this.owlT = 28 + Math.random() * 30; this.owl(t + .1); }
      if ((this.flumpT -= dt) < 0) { this.flumpT = 10 + Math.random() * 16; this.flump(t + .05); }
      if ((this.chimeT -= dt) < 0 && gust > .78) { this.chimeT = 14 + Math.random() * 18; this.chime(t + .05); }
    }
    // music: the carol inside (and at the ending), the ambient piece outside, crossfading at the door
    const m = this.mus;
    if (!m.on) return;
    const songOn = st.song || st.inside;
    if (songOn && this.songMix < .02) { m.i = 0; m.next = t + .5; }   // come in from the cold: the carol starts from the top
    this.songMix = damp(this.songMix, songOn ? 1 : 0, 1.4, dt);
    this.mixApply(.15);
    if (this.songMix < .01 && !songOn) m.next = t + 1;   // silent: don't schedule the carol
    if (this.songMix < .99) {   // the ambient piece
      const a = this.amb; if (a.next < t - 1) a.next = t + .1;
      while (a.next < t + .3) { this.ambChord(a.next, a.i); a.next += AMB.len; a.i = (a.i + 1) % AMB.chords.length; }
    }
    if (m.next < t - .5) m.next = t + .05;   // back from a hidden tab: don't play the missed notes
    while (m.next < t + .25) { const d = this.seq[m.i].d; this.note(m.next, m.i); m.next += d * m.beat; if (++m.i >= this.seq.length) { m.i = 0; m.next += m.beat * 3; } }
  },
  musicStart(vol = .5) {
    if (!this.on) return;
    if (!this.seq) { this.seq = []; let bar = 0, beat = 0; const ch = SILENT.chords.split(' ');
      for (const [n, b] of SILENT.mel) { this.seq.push({ n, d: b, bar, beat, chord: ch[bar] }); beat += b; while (beat >= 3 - 1e-6) { beat -= 3; bar++; } } }
    const t = this.ctx.currentTime, m = this.mus; if (!m.on) { m.on = true; m.i = 0; m.next = t + .6; this.amb.next = t + .3; }
    this.musBase = vol; this.mixApply(.8);
  },
  musicVol(v, tc = 1) { if (!this.on) return; this.musBase = v; this.mixApply(tc); },
  mixApply(tc) { const t = this.ctx.currentTime, k = this.songMix; this.musG.gain.setTargetAtTime(this.musBase * k, t, tc); this.ambG.gain.setTargetAtTime(this.musBase * .7 * (1 - k), t, tc); },
  // ---- outside: one slow chord of the ambient piece, a low root, and a few glassy notes drifting over it
  ambChord(t, i) {
    const c = this.ctx, ch = AMB.chords[i], L = AMB.len, rise = 2.6, fall = 3.2;
    for (const [k, n] of ch.entries()) for (const [type, det, v] of [['sine', 0, .02], ['triangle', 4, .009]]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = midi(n + (k ? 12 : 0)); o.detune.value = det * (k & 1 ? 1 : -1);
      const vv = v * (k ? 1 : 1.5);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vv, t + rise); g.gain.setValueAtTime(vv, t + L - .4); g.gain.linearRampToValueAtTime(0, t + L + fall);
      o.connect(g); g.connect(this.ambLP); o.start(t); o.stop(t + L + fall + .1);
    }
    this.tone(t, midi(ch[0] - 12), .05, L + 1, 'sine', this.ambLP, 1.8);   // the low root, felt more than heard
    // two to four notes, somewhere in the bar, soft glass
    const mel = AMB.mel[i], nN = 2 + Math.floor(Math.random() * 3); let at = .6 + Math.random() * 1.2;
    for (let k = 0; k < nN && at < L - .5; k++) { const n = mel[Math.floor(Math.random() * mel.length)];
      this.tone(t + at, midi(n), .045, 3.2, 'sine', this.ambG, .01); this.tone(t + at, midi(n) * 2, .01, 1.2, 'sine', this.ambG, .005);
      at += 1 + Math.random() * 2.4; }
  },
  // ---- the night's sounds, each from somewhere off in the trees
  pan(p) { const c = this.ctx; if (!c.createStereoPanner) return this.outG; const s = c.createStereoPanner(); s.pan.value = p; s.connect(this.outG); return s; },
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
  chime(t) {   // the wind finds a chime on the porch
    const dest = this.pan(.3 + Math.random() * .3), notes = [84, 86, 88, 91, 93, 96], n = 3 + Math.floor(Math.random() * 4); let at = 0;
    for (let k = 0; k < n; k++) { this.bell(t + at, midi(notes[Math.floor(Math.random() * notes.length)]), .012, 2.2, dest); at += .12 + Math.random() * .35; }
  },
  note(t, i) {
    const e = this.seq[i], L = this.layer, b = this.mus.beat;
    this.tine(t, e.n + 12, .16, this.musG);
    if (e.beat === 0) {   // a new bar: the chord
      const ch = CH[e.chord];
      if (L >= 1) for (const n of ch) { const o = this.tone(t, midi(n + 12), .025, b * 3.2, 'triangle', this.musG, .25); }
      if (L >= 2) { this.tone(t, midi(ch[0] - 12), .14, b * 2.6, 'sine', this.musG, .02); this.bell(t, midi(ch[0] + 24), .04, 2.4, this.musG); }
      else this.tine(t, ch[0] + 12, .07, this.musG);
    } else if (L >= 2 && Math.abs(e.beat - 1) < .01) this.tine(t, CH[e.chord][1] + 12, .05, this.musG);
    if (L >= 2 && Math.random() < .5) for (let k = 0; k < 3; k++) this.tone(t + k * .02, 5000 + Math.random() * 2500, .012, .05, 'square', this.musG);
  },
};
