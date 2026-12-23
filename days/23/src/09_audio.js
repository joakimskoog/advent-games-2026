// =====================================================================================
//  Sound, all synthesised: your steps, boards, ducks, the snore, the dog, Elsa's slippers
//  and humming, the hall clock, and a tiptoeing "Up on the House Top" (B. Hanby, 1864).
//  Everything in the house is placed: panned to where it is, quieter and duller behind walls.
// =====================================================================================
// iPhone mutes WebAudio in Silent mode unless the page asks for the media playback route
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000))); a.loop = true; return a;
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const TUNE_A = [[67, 1], [67, .5], [69, .5], [67, 1], [64, 1], [60, 1], [64, 1], [67, 2], [69, 1], [69, 1], [67, 1], [64, 1], [62, 2], [67, 2], [67, 1], [67, .5], [69, .5], [67, 1], [64, 1], [60, 1], [64, 1], [67, 2], [69, 1], [69, 1], [67, 1], [64, 1], [62, 1], [67, 1], [60, 2],
  [65, 1], [65, 1], [69, 2], [67, 1], [67, 1], [64, 2], [62, 1], [62, 1], [65, 2], [64, 1], [64, 1], [60, 2], [67, 1], [67, .5], [69, .5], [67, 1], [65, 1], [65, 1], [65, 1], [69, 2], [67, 1], [67, 1], [65, 1], [62, 1], [60, 2], [0, 6]];
const HUM = [64, 64, 64, 64, 64, 64, 64, 67, 60, 62, 64, 0];
const Snd = {
  ctx: null, on: false, L: { x: 1, z: 6.7, yaw: 0 }, music: { i: 0, next: 0, beat: 0 }, humI: 0, nextHum: 0, nextTick: 0, nextCrackle: 0, tock: 0, calls: {},
  unlock() {
    if (document.hidden) return; if (this.ctx) { if (this.route && this.route.paused) this.route.play().catch(() => {}); if (this.ctx.state !== 'running') { this.ctx.resume().catch(() => {}); this.kick(); } return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.route = playbackRoute(); if (this.route) this.route.play().catch(() => {});
    const c = this.ctx = new AC(); if (c.state !== 'running') c.resume().catch(() => {}); this.kick(); this.master = c.createGain(); this.master.gain.value = 0; const cp = c.createDynamicsCompressor(); this.master.connect(cp); cp.connect(c.destination);
    const n = c.sampleRate * 2, b = this.noise = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.mus = c.createGain(); this.mus.gain.value = .5; this.mus.connect(this.master);
    const w = c.createBufferSource(), wf = c.createBiquadFilter(), wg = c.createGain(); w.buffer = b; w.loop = true; wf.type = 'lowpass'; wf.frequency.value = 260; wg.gain.value = .035; w.connect(wf); wf.connect(wg); wg.connect(this.master); w.start();
    this.master.gain.setTargetAtTime(.95, c.currentTime, .3); this.on = true; document.addEventListener('visibilitychange', () => { if (document.hidden) this.ctx.suspend(); else this.ctx.resume().catch(() => {}); });
  },
  kick() { try { const c = this.ctx, s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(); } catch (e) {} },
  // a placed channel: gain by distance, dull behind walls, panned to where it is
  at(x, z, vol = 1, ref = 2.2) {
    const c = this.ctx, L = this.L, dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz), open = clearLine(x, z, L.x, L.z, 1), g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = vol * (open ? 1 : .55) / (1 + (d / ref) ** 1.6); f.type = 'lowpass'; f.frequency.value = open ? 9000 : 1300; f.connect(g);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp((dx * Math.cos(L.yaw) + dz * Math.sin(L.yaw)) / Math.max(d, .4), -1, 1) * .85; g.connect(p); p.connect(this.master); } else g.connect(this.master); return f;
  },
  burst(dur, type, f0, f1, vol, q = 1, t0 = 0, dest, atk = .006) { if (!this.on) return; const c = this.ctx, t = c.currentTime + Math.max(0, t0), s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(atk, dur * .6)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(fl); fl.connect(g); g.connect(dest || this.master); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05); },
  tone(f, dur, vol, type = 'sine', t0 = 0, f1, dest, atk = .006) { if (!this.on) return; const c = this.ctx, t = c.currentTime + Math.max(0, t0), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0005, t + dur); o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + .05); },
  step(tip, rug) { if (!this.on) return; const p = .9 + Math.random() * .2, v = tip ? .14 : .55; if (rug) this.burst(.12, 'lowpass', 500 * p, 160, v * .7, .7); else { this.burst(.09, 'lowpass', 640 * p, 150, v, 1); this.tone(92 * p, .08, v * .5); } if (!tip) for (const f of [4200, 5300]) this.tone(f * p, .06, .008, 'sine', .02); },
  creak(tip) { if (!this.on) return; const v = tip ? .1 : .26, c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(), d = tip ? .55 : .42; o.type = 'sawtooth'; o.frequency.setValueAtTime(130, t); o.frequency.linearRampToValueAtTime(210, t + d * .4); o.frequency.linearRampToValueAtTime(150, t + d); f.type = 'bandpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + d * .5); f.frequency.linearRampToValueAtTime(800, t + d); f.Q.value = 6; g.gain.setValueAtTime(0, t); for (let i = 0; i < 9; i++) g.gain.linearRampToValueAtTime(v * (i & 1 ? .4 : 1.6) * Math.sin(PI * (i + .5) / 9), t + d * (i + 1) / 9); g.gain.linearRampToValueAtTime(0, t + d + .04); o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + .08); },
  toy(tip) { const v = tip ? .1 : .28; this.tone(620, .13, v, 'square', 0, 1250); this.tone(1200, .16, v * .8, 'square', .13, 560); },
  rustle() { for (let i = 0; i < 6; i++) this.burst(.07 + Math.random() * .08, 'highpass', 2200 + Math.random() * 2000, 3200, .05 + Math.random() * .05, .8, i * .24 + Math.random() * .1); },
  crunch() { for (let i = 0; i < 5; i++) this.burst(.05, 'bandpass', 1500 + Math.random() * 1500, 900, .3, 1.5, i * .3 + Math.random() * .06); },
  gulp() { for (let i = 0; i < 4; i++) { this.tone(190 + i * 14, .11, .16, 'sine', .12 + i * .38); this.tone(330 + i * 20, .06, .07, 'sine', .2 + i * .38); } },
  hoof(k = 1) { this.burst(.05, 'lowpass', 500, 160, .3 * k, 1); },
  lift() { this.burst(1.6, 'bandpass', 300, 1500, .16, .8); this.jingle(0, 26); [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(midi(n + 12), 1.6, .07, 'sine', .25 + i * .13)); },
  chime(n = 0) { [0, 4, 7, 12].forEach((s, i) => { const f = midi(72 + n * 2 + s); this.tone(f, .9, .1, 'sine', i * .08); this.tone(f * 3, .25, .02, 'sine', i * .08); }); },
  snore() { if (!this.on) return; const d = this.at(DAD_AT.x, DAD_AT.z, 1.25, 3), c = this.ctx, t = c.currentTime, o = c.createOscillator(), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(94, t + 1.5); l.type = 'square'; l.frequency.setValueAtTime(19, t); l.frequency.linearRampToValueAtTime(27, t + 1.6); lg.gain.value = .45; am.gain.value = .55; l.connect(lg); lg.connect(am.gain); f.type = 'bandpass'; f.frequency.setValueAtTime(330, t); f.frequency.linearRampToValueAtTime(720, t + 1.5); f.Q.value = 1.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.75, t + .5); g.gain.linearRampToValueAtTime(.9, t + 1.55); g.gain.linearRampToValueAtTime(0, t + 1.85); o.connect(f); f.connect(am); am.connect(g); g.connect(d); o.start(t); l.start(t); o.stop(t + 1.95); l.stop(t + 1.95); this.burst(1.7, 'bandpass', 500, 1100, .22, 1.2, 0, d, .7); this.tone(1050, .9, .035, 'sine', 2.5, 700, d, .2); this.burst(1, 'bandpass', 1800, 900, .07, 1, 2.45, d, .3); },
  pat(x, z) { if (!this.on) return; const d = this.at(x, z, 1.1, 2.4); this.burst(.08, 'lowpass', 900, 220, .5, 1, 0, d); this.burst(.05, 'bandpass', 2300, 1700, .12, 2, .05, d); },
  // Elsa talking, near enough: syllables [start, length, pitch from, pitch to, mouth from, mouth to]. It carries through
  // the house (ref 9), because it is the warning
  talk(syl, vol = 1, x = KID_BED.x, z = KID_BED.z) {
    if (!this.on) return; const c = this.ctx, d = this.at(x, z, 1.5 * vol, 9); for (const [s, l, p0, p1, m0, m1] of syl) {
      const t = c.currentTime + s, o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(p0, t); o.frequency.linearRampToValueAtTime(p1, t + l); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + Math.min(.05, l * .3)); g.gain.setValueAtTime(1, t + l * .6); g.gain.linearRampToValueAtTime(0, t + l);
      for (const [k, q, v] of [[1, 5, .55], [2.6, 8, .2]]) { const f = c.createBiquadFilter(), a = c.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(m0 * k, t); f.frequency.linearRampToValueAtTime(m1 * k, t + l); a.gain.value = v; o.connect(f); f.connect(a); a.connect(g); } g.connect(d); o.start(t); o.stop(t + l + .02);
    }
  },
  say(what, x, z) {
    if (what === 'santa') this.talk([[0, .13, 330, 340, 420, 420], [.16, .2, 350, 380, 700, 850], [.38, .14, 340, 330, 700, 600], [.56, .22, 350, 370, 450, 480], [.84, .3, 380, 540, 520, 480]], .8, x, z);
    else if (what === 'thirsty') this.talk([[0, .22, 340, 330, 800, 420], [.3, .3, 390, 350, 520, 500], [.64, .45, 340, 260, 420, 380]], 1, x, z);
    else this.talk([[0, .2, 300, 310, 750, 650], [.24, .14, 300, 290, 380, 380], [.42, .5, 290, 215, 560, 480]], .8, x, z);
  },
  // turning over in bed: the bed frame groans and the quilt rustles
  toss(n = 0) { if (!this.on) return; const c = this.ctx, d = this.at(KID_BED.x, KID_BED.z, 1.4, 9); for (const [s, f0, f1] of [[0, 210, 300], [.42, 290, 190]]) { const t = c.currentTime + s, l = .34, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + l); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 5; g.gain.setValueAtTime(0, t); for (let i = 0; i < 7; i++) g.gain.linearRampToValueAtTime(.5 * (i & 1 ? .35 : 1) * Math.sin(PI * (i + .5) / 7), t + l * (i + 1) / 7); g.gain.linearRampToValueAtTime(0, t + l + .04); o.connect(f); f.connect(g); g.connect(d); o.start(t); o.stop(t + l + .08); } for (let i = 0; i < 4; i++) this.burst(.22, 'bandpass', 900 + 300 * (i & 1), 600, .3, .7, .05 + i * .19, d, .08); if (!n) this.talk([[.95, .5, 290, 270, 300, 320], [1.6, .2, 300, 320, 700, 850], [1.84, .4, 300, 230, 700, 560]], .75); else this.talk([[.9, .55, 280, 330, 300, 340]], .7); },
  huh() { this.toss(1); this.talk([[0, .32, 330, 520, 480, 620]], 1.1); },
  settle() { this.talk([[0, .7, 300, 200, 320, 280]], .7); },
  sigh() { if (!this.on) return; const d = this.at(KID_BED.x, KID_BED.z, 1.4, 9); this.burst(1.1, 'bandpass', 1200, 500, .3, 1.2, .1, d, .25); this.talk([[.2, .8, 330, 190, 700, 380]], .6); },
  lamp(on) { if (!this.on) return; const d = this.at(KID_BED.x, KID_BED.z, 2.3, 9); for (const t of [0, .07]) { this.burst(.03, 'bandpass', on ? 1500 : 1100, 900, 1, 1.5, t, d); this.tone(on ? 760 : 560, .05, .3, 'triangle', t, null, d, .002); } },
  feet() { if (!this.on) return; const d = this.at(KID_BED.x, 1.5, 1.6, 9); for (const t of [0, .11]) { this.burst(.12, 'lowpass', 420, 90, .9, 1, t, d); this.tone(105, .13, .6, 'sine', t, 62, d, .003); } },
  yawn() { if (!this.on) return; const K = KID_BED, d = this.at(K.x, K.z, 1.9, 9); this.tone(420, 1.1, .16, 'triangle', 0, 760, d, .3); this.tone(740, .9, .14, 'triangle', .85, 330, d, .1); this.burst(1.5, 'bandpass', 1100, 700, .08, 2, .2, d, .4); },
  voice(kind, x, z) { if (!this.on) return; const d = this.at(x, z, 1.3, 4); if (kind === 'huh') { this.tone(430, .28, .24, 'triangle', 0, 690, d, .05); } else if (kind === 'what') { this.tone(480, .16, .22, 'triangle', 0, 520, d, .03); this.tone(500, .3, .22, 'triangle', .22, 780, d, .05); } else { this.tone(560, .16, .4, 'triangle', 0, 620, d); this.tone(640, .7, .42, 'triangle', .2, 880, d); } },
  click(x, z) { if (this.on) this.burst(.03, 'highpass', 2600, 1800, .5, 1, 0, this.at(x, z, 1, 4)); },
  whine() { if (this.on) { const d = this.at(DOG_AT.x, DOG_AT.z, 1.2, 3); this.tone(520, .3, .16, 'triangle', 0, 780, d, .06); this.tone(700, .28, .13, 'triangle', .3, 480, d, .04); } },
  grunt() { if (this.on) { const d = this.at(DAD_AT.x, DAD_AT.z, 1.4, 3); this.tone(130, .35, .4, 'sawtooth', 0, 90, d, .04); this.burst(.35, 'bandpass', 600, 380, .3, 2, 0, d); } },
  bark() { if (this.on) { const d = this.at(DOG_AT.x, DOG_AT.z, 1.7, 5); for (const t of [0, .28, .7]) { this.tone(330, .14, .6, 'sawtooth', t, 170, d); this.burst(.13, 'bandpass', 1000, 520, .9, 1.4, t, d); } } },
  harrumph() { if (this.on) { const d = this.at(DAD_AT.x, DAD_AT.z, 1.7, 5); this.tone(110, .3, .7, 'sawtooth', 0, 180, d, .05); this.tone(210, .6, .7, 'sawtooth', .35, 130, d, .05); this.burst(.7, 'bandpass', 700, 450, .5, 1.5, .1, d); } },
  alarm() { if (this.on) { const d = this.at(11.6, 5.75, 1.6, 6); for (let i = 0; i < 26; i++) this.tone(i & 1 ? 2100 : 1750, .07, .3, 'square', i * .065, null, d); } },
  sting() { [57, 60, 63, 66].forEach((n, i) => this.tone(midi(n), .5, .13, 'triangle', i * .09)); },
  fanfare() { [[60, 0], [64, .16], [67, .32], [72, .48], [76, .72], [79, .96]].forEach(([n, t]) => { this.tone(midi(n + 12), 1.4, .12, 'sine', t); this.tone(midi(n), .5, .1, 'triangle', t); }); this.jingle(.4, 14); },
  jingle(t0 = 0, n = 8) { for (let i = 0; i < n; i++) for (const f of [2650, 3150, 3720]) this.tone(f * (.97 + Math.random() * .06), .2, .022, 'sine', t0 + i * .15 + Math.random() * .03); },
  // each frame: where you are, what is going on, the clock, the embers, the tune
  update(P, S, mode, t) {
    if (!this.on) return; const c = this.ctx, now = c.currentTime; this.L.x = P.x; this.L.z = P.z; this.L.yaw = P.yaw;
    if (now > this.nextTick) { this.nextTick = now + 1; if (mode === 'play') { const d = this.at(5.5, 8.2, .55, 1.8); this.tock ^= 1; this.burst(.03, 'bandpass', this.tock ? 2400 : 3100, 2000, .5, 5, 0, d); } }
    if (mode !== 'win' && now > this.nextCrackle) { this.nextCrackle = now + .15 + Math.random() * .7; this.burst(.03, 'highpass', 1800 + Math.random() * 2500, 1500, .16, 1, 0, this.at(.4, 6.7, .8, 1.5)); }
    const K = S.kid; if (mode === 'play' && K.torch && K.seen < .05 && now > this.nextHum) { this.nextHum = now + .42; const n = HUM[this.humI++ % HUM.length]; if (n) this.tone(midi(n + 8), .36, .13, 'triangle', 0, null, this.at(K.x, K.z, 1, 2.6), .05); }
    const M = this.music; if (mode === 'caught') { M.next = now + .5; M.i = 0; return; } if (M.next < now) M.next = now + .1;
    this.mus.gain.setTargetAtTime(mode === 'play' ? .36 : .75, now, .5);
    while (M.next < now + .25) { const [n, l] = TUNE_A[M.i], T0 = M.next - now, b = mode === 'play' ? .43 : .34; if (n) { const f = midi(n + 5); this.tone(f, .24, .13, 'triangle', T0, null, this.mus, .003); this.tone(f * 2, .1, .04, 'sine', T0, null, this.mus, .002); } if (M.beat >= 0 && Math.abs(M.beat % 2) < .01) this.tone(midi((n % 12 === 2 || n % 12 === 7) && (M.beat % 4) ? 43 + 5 - 12 : 48 + 5 - 12), .28, .17, 'triangle', T0, null, this.mus, .004); M.beat += l; M.next += l * b; M.i = (M.i + 1) % TUNE_A.length; if (!M.i) M.beat = 0; }
  },
};
