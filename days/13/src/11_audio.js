// =====================================================================================
//  Sound, all synthesised with WebAudio: the engine (two saws through a low-pass, pitch from
//  fake gears), tyres (skid squeal on packed snow and ice, crunch in deep snow), wind, the
//  van's sleigh bells (they ring with speed and on every bump), knocks and landings, the
//  pickup chime with a guitar stab, and the music: Christmas punk. Fast, loud original
//  arrangements of two public-domain carols, Jingle Bells (James Lord Pierpont, 1857; verse and
//  chorus) and Deck the Halls (traditional Welsh), on drums, a driving bass, distorted power
//  chords, a lead with a glockenspiel on top, sleigh bells, and a "Hey!" in the breaks.
//  Unlocked from a released tap or a key (iPhone Safari only plays after one).
// =====================================================================================
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000)));
  a.loop = true; return a;
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
// ---- the songs: [midi, beats] melodies, one chord per bar ('C/D' splits the bar), and the bar where the
// drums switch from a rock beat with chugged guitar to the fast skate beat with open chords
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, Bb: 10, B: 11 };
const JINGLE = {   // Jingle Bells in G: the verse, then the chorus
  mel: [[62, 1], [71, 1], [69, 1], [67, 1], [62, 3], [62, .5], [62, .5], [62, 1], [71, 1], [69, 1], [67, 1], [64, 4],
    [64, 1], [72, 1], [71, 1], [69, 1], [66, 4], [74, 1], [74, 1], [72, 1], [69, 1], [71, 4],
    [62, 1], [71, 1], [69, 1], [67, 1], [62, 3], [62, .5], [62, .5], [62, 1], [71, 1], [69, 1], [67, 1], [64, 3], [64, 1],
    [64, 1], [72, 1], [71, 1], [69, 1], [74, 1], [74, 1], [74, 1], [74, 1], [76, 1], [74, 1], [72, 1], [69, 1], [67, 2], [74, 2],
    [71, 1], [71, 1], [71, 2], [71, 1], [71, 1], [71, 2], [71, 1], [74, 1], [67, 1.5], [69, .5], [71, 4],
    [72, 1], [72, 1], [72, 1.5], [72, .5], [72, 1], [71, 1], [71, 1], [71, .5], [71, .5], [71, 1], [69, 1], [69, 1], [71, 1], [69, 2], [74, 2],
    [71, 1], [71, 1], [71, 2], [71, 1], [71, 1], [71, 2], [71, 1], [74, 1], [67, 1.5], [69, .5], [71, 4],
    [72, 1], [72, 1], [72, 1.5], [72, .5], [72, 1], [71, 1], [71, 1], [71, .5], [71, .5], [74, 1], [74, 1], [72, 1], [69, 1], [67, 4]],
  chords: 'G G G C C D D G G G G C C D D G/D G G G G C G A D G G G G C G D G', skate: 16,
};
const DECK = {     // Deck the Halls in F (played a tone up, in G)
  mel: [[72, 1.5], [70, .5], [69, 1], [67, 1], [65, 1], [67, 1], [69, 1], [65, 1], [67, .5], [69, .5], [70, .5], [67, .5], [69, 1.5], [67, .5], [65, 1], [64, 1], [65, 2],
    [72, 1.5], [70, .5], [69, 1], [67, 1], [65, 1], [67, 1], [69, 1], [65, 1], [67, .5], [69, .5], [70, .5], [67, .5], [69, 1.5], [67, .5], [65, 1], [64, 1], [65, 2],
    [67, 1.5], [69, .5], [70, 1], [67, 1], [69, 1.5], [70, .5], [72, 1], [67, 1], [69, .5], [71, .5], [72, 1], [74, .5], [76, .5], [77, 1], [76, 1], [74, 1], [72, 2],
    [72, 1.5], [70, .5], [69, 1], [67, 1], [65, 1], [67, 1], [69, 1], [65, 1], [74, .5], [74, .5], [74, .5], [74, .5], [72, 1.5], [70, .5], [69, 1], [67, 1], [65, 2]],
  chords: 'F F C C/F F F C C/F C C F/G C F F Bb C/F', skate: 8, shift: 2,
};
// one entry per eighth note: two passes (the second a tone up), each a riff, Jingle Bells, a riff, Deck the Halls
function buildMusic() {
  const seq = [], marks = {};
  const bass = (name, k) => 28 + ((PC[name] + k - 4) % 12 + 12) % 12;      // E1 .. D#2
  const riff = key => {   // two bars of power chords: G G G G Bb Bb C C | G G G G F F D D, a fill and a "Hey!"
    const off = [0, 0, 0, 0, 3, 3, 5, 5, 0, 0, 0, 0, -2, -2, -5, -5];
    off.forEach((o, i) => seq.push({ root: bass('G', key) + o, bar: i >> 3, i: i & 7, skate: true, gtr: 'open', crash: i === 0, fill: i >= 12, hey: i === 12 }));
  };
  const song = (S, key, name) => {
    const k = key + (S.shift || 0), chords = S.chords.split(' '), mel = [];
    let st = 0; for (const [n, b] of S.mel) { mel[st] = [n + k, Math.round(b * 2)]; st += Math.round(b * 2); }
    if (st !== chords.length * 8) throw new Error(`${name}: the melody fills ${st / 8} bars, the chords ${chords.length}`);
    marks[name + key] = seq.length;
    chords.forEach((ch, bar) => { const [c1, c2] = ch.split('/'), skate = bar >= S.skate;
      for (let i = 0; i < 8; i++) seq.push({ root: bass(i >= 4 && c2 ? c2 : c1, k), mel: mel[bar * 8 + i] || null, bar, i, skate, gtr: skate ? 'open' : 'chug',
        crash: i === 0 && (bar === 0 || bar === S.skate || bar % 8 === 0), fill: bar === chords.length - 1 && i >= 6 }); });
    if (name === 'jingle') marks['chorus' + key] = marks[name + key] + S.skate * 8;
  };
  for (const key of [0, 2]) { riff(key); song(JINGLE, key, 'jingle'); riff(key); song(DECK, key, 'deck'); }
  return { seq, marks };
}
const MUSIC = buildMusic();
const Snd = {
  ctx: null, on: false, route: null, nextBell: 0, music: { on: false, beat: .4, t0: 0, i: 0, next: 0, bar: 0, vol: 0, loopGap: 2 },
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
  // the whole graph, on a live context or an offline one (tools/music.mjs renders the music to a file)
  setup(c) {
    this.ctx = c;
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; this.master.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    // engine: two detuned saws and a sub square through a low-pass
    this.engG = c.createGain(); this.engG.gain.value = 0; this.engF = c.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.Q.value = 2.5;
    this.engF.connect(this.engG); this.engG.connect(this.master);
    this.eng = [['sawtooth', 1, .5], ['sawtooth', 1.012, .4], ['square', .5, .3]].map(([type, m, v]) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = 60 * m; g.gain.value = v; o.connect(g); g.connect(this.engF); o.start(); return { o, m }; });
    // tyres, crunch and wind: filtered noise loops
    this.skid = this.loop('bandpass', 1250, 4, 0); this.crunch = this.loop('lowpass', 420, 1.2, 0); this.wind = this.loop('lowpass', 700, .6, 0);
    this.idle = this.loop('lowpass', 160, 1, 0);
    // music bus, with a distorted guitar amp and a lead amp on it; a second guitar amp for the stabs on pickups and the delivery
    this.musG = c.createGain(); this.musG.gain.value = 0; this.musG.connect(this.master);
    this.gtrIn = this.amp(9, 3400, .5, this.musG); this.leadIn = this.amp(3, 3000, .55, this.musG); this.stabIn = this.amp(9, 3600, .45, this.master);
    this.master.gain.setTargetAtTime(.85, c.currentTime + .05, .4);
    this.on = true;
  },
  // an amp: a soft clipper (drive k), a cabinet low-pass and a little high-pass to keep the mud out
  amp(k, cab, vol, dest) {
    const c = this.ctx, inp = c.createGain(), sh = c.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(k * x) / Math.tanh(k); }
    sh.curve = curve; sh.oversample = '2x';
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cab; lp.Q.value = .9;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 85;
    const g = c.createGain(); g.gain.value = vol;
    inp.connect(sh); sh.connect(hp); hp.connect(lp); lp.connect(g); g.connect(dest); return inp;
  },
  kick() { try { const c = this.ctx, s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(); } catch (e) {} },
  loop(type, f, q, vol) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(this.master); s.start(0, Math.random() * 2); return { fl, g };
  },
  // one bell strike: inharmonic sine partials with a fast decay (and a little noise for the jingle)
  bell(t, f, v, dur = .5, dest) {
    const c = this.ctx;
    for (const [m, k] of [[1, 1], [2.76, .45], [5.4, .25], [8.9, .12]]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur / (1 + m * .4));
      o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + .05);
    }
  },
  jingle(v, n = 5) {   // the sleigh bells on the van's mirror
    if (!this.on) return; const c = this.ctx, t = c.currentTime;
    for (let k = 0; k < n; k++) {
      const tt = t + k * (.025 + Math.random() * .03), f = 2400 + Math.random() * 1400;
      const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(v * .05, tt); g.gain.exponentialRampToValueAtTime(.0001, tt + .09);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2000; o.connect(hp); hp.connect(g); g.connect(this.master); o.start(tt); o.stop(tt + .1);
      this.burst(tt, 'highpass', 6000, v * .08, .05);
    }
  },
  burst(t, type, f, v, dur, q = 1, dest) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || this.master); s.start(t, Math.random()); s.stop(t + dur + .02);
    return fl;
  },
  thud(v) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime;
    this.burst(t, 'lowpass', 260, Math.min(1, v) * .9, .3);
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(38, t + .25);
    g.gain.setValueAtTime(Math.min(1, v) * .6, t); g.gain.exponentialRampToValueAtTime(.0001, t + .3); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + .32);
  },
  poof(v) { if (!this.on) return; const t = this.ctx.currentTime; this.burst(t, 'lowpass', 900, .5 * v, .45); this.burst(t, 'bandpass', 2500, .15 * v, .25, .7); },
  // the pickup: a paper whoosh and a rising two-note chime (higher with each list)
  pickup(n) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime;
    const f = this.burst(t, 'bandpass', 800, .35, .45, 1.5); f.frequency.exponentialRampToValueAtTime(3200, t + .4);
    const base = [72, 74, 76, 77, 79, 81][Math.min(5, n - 1)];
    this.bell(t + .32, midi(base), .3, .9); this.bell(t + .5, midi(base + 7), .32, 1.3);
    this.jingle(.8, 6);
    this.gtr(t + .05, 45, .1, true, .8, this.stabIn); this.gtr(t + .2, 50, .55, true, .9, this.stabIn); this.crash(t + .2, .6, this.master);   // ta-daa
  },
  // a tree going over: a sharp crack, splintering, and the snow coming off it in a soft whump
  crack(v, size = 1) {
    if (!this.on) return; const t = this.ctx.currentTime;
    this.burst(t, 'bandpass', 1400, .7 * v, .07, 1.2); this.burst(t + .02, 'highpass', 3000, .35 * v, .05);
    for (let k = 0; k < 5; k++) this.burst(t + .05 + k * (.03 + Math.random() * .04), 'bandpass', 900 + Math.random() * 1500, .25 * v, .04, 2);
    this.burst(t + .08, 'lowpass', 500, .5 * v * size, .6); this.burst(t + .1, 'bandpass', 2400, .12 * v, .5, .6);
  },
  // a lamp: a clang of the post, the glass going, a fizz
  smash(v) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime;
    this.bell(t, 180, .4 * v, .9); this.bell(t, 410, .25 * v, .6);
    for (let k = 0; k < 7; k++) this.bell(t + .03 + Math.random() * .12, 2600 + Math.random() * 3000, .1 * v, .25);
    this.burst(t + .02, 'highpass', 5000, .35 * v, .3); this.burst(t + .05, 'bandpass', 3500, .12 * v, .5, 3);
  },
  tooFast() { if (!this.on) return; const t = this.ctx.currentTime; this.bell(t, midi(64), .15, .3); this.bell(t + .12, midi(60), .15, .4); },
  deliver() {
    if (!this.on) return; const t = this.ctx.currentTime; [72, 76, 79, 84].forEach((n, i) => this.bell(t + i * .12, midi(n), .35, 1.6)); this.jingle(1, 10);
    [38, 40, 41, 43].forEach((r, k) => this.gtr(t + k * .12, r, k === 3 ? 2.2 : .1, true, .9, this.stabIn)); this.crash(t + .36, 1, this.master);
  },
  plink(k) { if (!this.on) return; const t = this.ctx.currentTime; this.bell(t, midi([67, 71, 74, 79, 83, 86, 91, 95][k % 8]), .28, 1.2); },
  starBurst() { if (!this.on) return; const t = this.ctx.currentTime; [79, 83, 86, 91].forEach(n => this.bell(t, midi(n), .25, 2.6)); this.jingle(1, 14); this.burst(t, 'highpass', 5000, .25, 1.2); },
  // ---- the band. A power chord: root, fifth and octave on detuned saws, palm-muted (dark and short) or open
  gtr(t, root, dur, open, v = 1, dest = this.gtrIn) {
    const c = this.ctx, pre = c.createBiquadFilter(), g = c.createGain();
    pre.type = 'lowpass'; pre.frequency.value = open ? 3800 : 700; pre.Q.value = open ? .7 : 1.8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * v, t + .004);
    g.gain.exponentialRampToValueAtTime((open ? .14 : .03) * v, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur);
    for (const [iv, det] of [[0, -7], [7, 5], [12, 9]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(root + iv); o.detune.value = det; o.connect(pre); o.start(t); o.stop(t + dur + .03); }
    pre.connect(g); g.connect(dest);
  },
  // the lead: square and saw through a gentler amp, sliding up into long notes like a guitar bend, a glockenspiel an octave up
  lead(t, n, dur) {
    const c = this.ctx, g = c.createGain(), f = midi(n);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .008); g.gain.exponentialRampToValueAtTime(.11, t + Math.min(dur, .5)); g.gain.linearRampToValueAtTime(0, t + dur);
    for (const [type, det] of [['square', 0], ['sawtooth', 9]]) {
      const o = c.createOscillator(); o.type = type; o.detune.value = det;
      if (dur > .3) { o.frequency.setValueAtTime(f * .944, t); o.frequency.exponentialRampToValueAtTime(f, t + .06); } else o.frequency.value = f;
      o.connect(g); o.start(t); o.stop(t + dur + .02);
    }
    g.connect(this.leadIn);
    this.bell(t, midi(n + 12), .09, .7, this.musG);
  },
  kickD(t, v = 1) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .11);
    g.gain.setValueAtTime(.95 * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .3); o.connect(g); g.connect(this.musG); o.start(t); o.stop(t + .32);
    this.burst(t, 'lowpass', 3500, .18 * v, .02, 1, this.musG);
  },
  snareD(t, v = 1) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(150, t + .08);
    g.gain.setValueAtTime(.3 * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .1); o.connect(g); g.connect(this.musG); o.start(t); o.stop(t + .12);
    this.burst(t, 'bandpass', 1900, .55 * v, .17, .6, this.musG); this.burst(t, 'highpass', 6000, .14 * v, .1, 1, this.musG);
  },
  bassD(t, n, dur) {
    const c = this.ctx, fl = c.createBiquadFilter(), g = c.createGain();
    fl.type = 'lowpass'; fl.Q.value = 3; fl.frequency.setValueAtTime(1500, t); fl.frequency.exponentialRampToValueAtTime(380, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .005); g.gain.exponentialRampToValueAtTime(.12, t + dur * .9); g.gain.linearRampToValueAtTime(0, t + dur);
    for (const [type, m, k] of [['sawtooth', 1, 1], ['sine', 1, 1.4]]) { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = midi(n) * m; og.gain.value = k; o.connect(og); og.connect(fl); o.start(t); o.stop(t + dur + .02); }
    fl.connect(g); g.connect(this.musG);
  },
  // a gang shout: three voices through "eh" formants, sliding down, with a breath in front
  hey(t, v = 1) {
    const c = this.ctx, g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5 * v, t + .025); g.gain.setValueAtTime(.5 * v, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + .3);
    for (const [fq, q, k] of [[650, 6, 1], [1850, 9, .6], [2600, 10, .25]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = q; bg.gain.value = k; g.connect(b); b.connect(bg); bg.connect(this.musG); }
    for (const f0 of [175, 210, 248]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * 1.06, t); o.frequency.exponentialRampToValueAtTime(f0 * .86, t + .3); o.connect(g); o.start(t); o.stop(t + .32); }
    this.burst(t - .03, 'bandpass', 1600, .25 * v, .08, 1, this.musG);
  },
  crash(t, v = 1, dest = this.musG) { this.burst(t, 'highpass', 4200, .3 * v, 1.5, 1, dest); this.burst(t, 'bandpass', 7500, .2 * v, .9, 1.5, dest); },
  // one eighth note of the band
  playStep(s, t, d) {
    const i = s.i;
    if (s.fill) { this.snareD(t, .8); this.snareD(t + d / 2, .65); if (i % 2 === 0) this.kickD(t, .8); }
    else if (s.skate) { if (i % 2 === 0) this.kickD(t); else this.snareD(t); }        // the skate beat: kick on the beat, snare between
    else { if (i === 0 || i === 4 || i === 5) this.kickD(t); if (i === 2 || i === 6) this.snareD(t); }   // a rock beat
    this.burst(t, 'highpass', 8500, i % 2 ? .05 : .09, .035, 1, this.musG);                                 // hats
    if (s.skate ? i % 2 === 0 : i === 2 || i === 6) this.burst(t, 'highpass', 6500, .07, .14, 1, this.musG); // sleigh bells
    if (s.crash) this.crash(t);
    if (s.hey) this.hey(t);
    this.bassD(t, s.root, d * .95);
    if (s.gtr === 'open') this.gtr(t, s.root + 12, d * .95, true, i % 2 ? .8 : 1);
    else this.gtr(t, s.root + 12, i === 0 ? d * 1.9 : d * .7, i === 0, i === 0 ? 1 : .8);
    if (s.mel) this.lead(t, s.mel[0], s.mel[1] * d * .95);
  },
  // vol, tempo, and where in the song to start ('chorus' for the payoff)
  musicStart(vol, bpm, from) {
    const m = this.music; m.on = true; m.vol = vol; m.beat = 60 / bpm; m.i = from ? MUSIC.marks[from] || 0 : 0;
    m.next = this.ctx ? this.ctx.currentTime + .15 : 0; if (this.ctx) this.musG.gain.setTargetAtTime(vol, this.ctx.currentTime, .3);
  },
  musicStop() { const m = this.music; m.on = false; if (this.ctx) this.musG.gain.setTargetAtTime(0, this.ctx.currentTime, .3); },
  musicTick(until) {
    const m = this.music, c = this.ctx; if (!m.on || !c) return;
    if (until === undefined) { until = c.currentTime + .2; if (m.next < c.currentTime - .1) m.next = c.currentTime + .05; }   // back from a pause: pick up from now
    while (m.next < until) { this.playStep(MUSIC.seq[m.i], m.next, m.beat / 2); m.next += m.beat / 2; m.i = (m.i + 1) % MUSIC.seq.length; }
  },
  // every frame while driving
  drive(van, dt, playing) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime;
    const on = playing ? 1 : 0, rpm = van.rpm, thr = van.throttle;
    const f = 42 + rpm * 120;
    for (const e of this.eng) e.o.frequency.setTargetAtTime(f * e.m, t, .04);
    this.engF.frequency.setTargetAtTime(220 + rpm * 900 + thr * 700, t, .05);
    this.engG.gain.setTargetAtTime(on * (.06 + .05 * rpm + .06 * thr), t, .05);
    this.idle.g.gain.setTargetAtTime(on * .12, t, .1);
    const slipAmt = sat((Math.abs(van.slip) - .12) / .35) * sat(van.speed / 6) * (van.air ? 0 : 1);
    const hard = van.surface === 'road' || van.surface === 'ice' || van.surface === 'trail';
    this.skid.g.gain.setTargetAtTime(on * (hard ? slipAmt * .32 : slipAmt * .08) + (van.braking && van.speed > 3 && !van.air ? .06 : 0) * on, t, .05);
    this.skid.fl.frequency.setTargetAtTime(van.surface === 'ice' ? 1900 : 1150 + van.speed * 10, t, .1);
    const soft = van.surface === 'snow' ? 1 : van.surface === 'trail' ? .5 : .12;
    this.crunch.g.gain.setTargetAtTime(on * soft * sat(van.speed / 10) * (van.air ? 0 : .55) + on * slipAmt * (van.surface === 'snow' ? .3 : 0), t, .06);
    this.wind.g.gain.setTargetAtTime(on * Math.pow(sat(van.speed / 26), 2) * .35 + (van.air ? .1 * on : 0), t, .2);
    // the bells on the mirror ring with speed
    if (playing && van.speed > 3 && t > this.nextBell) { this.jingle(.25 + .4 * sat(van.speed / 25), 2 + Math.floor(van.speed / 8)); this.nextBell = t + .55 + Math.random() * .5 - sat(van.speed / 25) * .3; }
    this.musicTick();
  },
};
