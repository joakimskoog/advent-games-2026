// =====================================================================================
//  Sound, all synthesised with WebAudio: footsteps by floor (with boards that always creak
//  in the same places), wind at the windows, the fire, the fridge, the hall clock, and the
//  radio playing "Silent Night" (Gruber, 1818) as a music box. Positioned sounds use
//  distance, the room they are heard from and a stereo pan. Unlocked from the start tap.
// =====================================================================================
// iPhone mutes WebAudio in Silent mode unless the page asks for the media playback route;
// older iOS without navigator.audioSession gets there by looping one second of silent PCM.
// In a frame (the claude.ai viewer) the audio session may belong to the page around it, so on iOS the silent loop plays too.
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000)));
  a.loop = true; return a;
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
// "Silent Night": [midi, beats]; bass roots one per bar of three beats
const SILENT = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
  [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3],
  [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]];
const SILENT_BASS = [48, 48, 48, 48, 43, 43, 48, 48, 41, 41, 48, 48, 41, 41, 48, 48, 43, 43, 48, 48, 48, 43, 48, 48];
const BELLS = [2650, 3150, 3720], BELL_LITE = [3150];
const ROOM_HEAR = [[1, .45, .4, .22], [.45, 1, .4, .22], [.4, .4, 1, .28], [.22, .22, .28, 1]];
const WIND_AT = [[2.5, 1.4, 0, 0], [10, 1.5, 2.2, 1], [7.85, 1.4, 7, 2], [5, 1.2, 7, 2]];
const Snd = {
  ctx: null, on: false, played: {}, route: null, beat: .56, radio: { on: false, next: 0, i: 0, bar: 0, barAt: 0 }, nextTick: 0, nextSob: 0, nextRing: 0, tock: false, nextCrackle: 0, fridgeOn: true, fridgeT: 30,
  unlock() {
    if (document.hidden) return;
    if (this.ctx) {
      if (this.route && this.route.paused) this.route.play().catch(e => { this.routeErr = e.name; });
      if (this.ctx.state !== 'running') { this.ctx.resume().catch(() => {}); this.kick(); }   // suspended, or interrupted by a call
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.route = playbackRoute(); if (this.route) this.route.play().catch(e => { this.routeErr = e.name; });
    const c = this.ctx = new AC(); if (c.state !== 'running') c.resume().catch(() => {});
    this.kick();
    const o = c.createOscillator(), g0 = c.createGain(); g0.gain.value = 0; o.connect(g0); g0.connect(c.destination); o.start(); o.stop(c.currentTime + .05);
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = this.out = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    // positioned buses: gain then pan
    this.bus = {};
    for (const k of ['wind', 'fire', 'fridge', 'clock', 'radio', 'tap', 'oven', 'cry', 'phone']) {
      const g = c.createGain(); g.gain.value = 0; let p = null;
      if (c.createStereoPanner) { p = c.createStereoPanner(); g.connect(p); p.connect(this.master); } else g.connect(this.master);
      this.bus[k] = { g, p };
    }
    // wind: a low rush and a howl that breathes
    this.loop('lowpass', 320, .7, .9, this.bus.wind.g); this.windHowl = this.loop('bandpass', 620, 6, .35, this.bus.wind.g);
    // fire: hiss and rumble; crackles are scheduled
    this.loop('bandpass', 900, .6, .12, this.bus.fire.g); this.loop('lowpass', 140, .7, .6, this.bus.fire.g);
    // fridge: a mains hum
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 240; this.fridgeG = c.createGain(); this.fridgeG.gain.value = 1;
    for (const [f, type, v] of [[50, 'sawtooth', .5], [100, 'sine', .4], [150, 'sine', .12]]) { const os = c.createOscillator(), og = c.createGain(); os.type = type; os.frequency.value = f; og.gain.value = v; os.connect(og); og.connect(fl); os.start(); }
    fl.connect(this.fridgeG); this.fridgeG.connect(this.bus.fridge.g);
    // the oven: a fan rush and a low element hum while it bakes; the timer ticks are scheduled
    this.loop('bandpass', 420, 1.2, .25, this.bus.oven.g);
    { const os = c.createOscillator(), og = c.createGain(); os.type = 'triangle'; os.frequency.value = 100; og.gain.value = .08; os.connect(og); og.connect(this.bus.oven.g); os.start(); }
    // the radio: a band-limited channel with faint static
    const rh = c.createBiquadFilter(); rh.type = 'highpass'; rh.frequency.value = 280; const rl = c.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 2600;
    this.radioIn = c.createGain(); this.radioIn.connect(rh); rh.connect(rl); rl.connect(this.bus.radio.g);
    this.radioStatic = this.loop('bandpass', 1800, .8, 0, this.radioIn);
    // the crying in the hall: a dry voice and its echo down the hall
    this.cryIn = c.createGain(); this.cryIn.connect(this.bus.cry.g);
    { const dl = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(); dl.delayTime.value = .19; fb.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 1800; this.cryIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.bus.cry.g); }
    this.master.gain.setTargetAtTime(.9, c.currentTime + .1, .8);
    this.nextTick = c.currentTime + .5;
    this.on = true;
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.ctx.resume().catch(() => {}); });
  },
  // one silent sample straight to the output, inside the tap: what wakes WebAudio on older iPhones
  kick() { try { const c = this.ctx, s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(); } catch (e) {} },
  loop(type, f, q, vol, dest) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(0, Math.random() * 2); return { fl, g };
  },
  // gain and pan of a positioned source for the listener L = { x, z, yaw, room }
  place(bus, x, z, room, vol, ref, L, now) {
    const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz) + .01, gain = vol * ROOM_HEAR[room][L.room] / (1 + (d / ref) * (d / ref));
    bus.g.gain.setTargetAtTime(gain, now, .06);
    if (bus.p) bus.p.pan.setTargetAtTime(clamp((dx * Math.cos(L.yaw) + dz * Math.sin(L.yaw)) / d, -1, 1) * .75, now, .06);
  },
  update(t, dt, L, S) {
    if (!this.on) return; const c = this.ctx, now = c.currentTime;
    // wind from the nearest window or door, gusting
    let wv = 0, wx = 0, wz = 0;
    for (const [x, , z, room] of WIND_AT) { const d = Math.hypot(x - L.x, z - L.z), v = ROOM_HEAR[room][L.room] / (1 + d * d / 5); if (v > wv) { wv = v; wx = x; wz = z; } }
    const gust = .6 + .4 * Math.sin(t * .31) * Math.sin(t * .113 + 2);
    this.place(this.bus.wind, wx, wz, 3, .05 + .09 * wv * gust, 3, L, now);
    this.bus.wind.g.gain.setTargetAtTime((.035 + .09 * wv) * gust * (S.hush ? 0 : 1), now, S.hush ? .4 : .3);
    this.windHowl.fl.frequency.setTargetAtTime(520 + 260 * Math.sin(t * .23) * gust, now, .5);
    const ember = S.ember === undefined ? 1 : S.ember;   // the fire burning down to embers
    this.place(this.bus.fire, .5, 2.3, 0, S.fire ? .32 * (.35 + .65 * ember) : 0, 1.6, L, now);
    if (S.fire && t > this.nextCrackle && Math.random() < .3 + .7 * ember) { this.nextCrackle = t + .05 + Math.random() ** 2 * .5; this.burst(.015 + Math.random() * .04, 'highpass', 1800 + Math.random() * 3000, 1500, .12 + Math.random() * .25, 1, 0, this.bus.fire.g); }
    // the fridge compressor runs for a while, then stops with a clunk
    this.fridgeT -= dt; if (this.fridgeT < 0) { this.fridgeOn = !this.fridgeOn; this.fridgeT = this.fridgeOn ? 40 + Math.random() * 20 : 18 + Math.random() * 10; this.fridgeG.gain.setTargetAtTime(this.fridgeOn ? 1 : 0, now, this.fridgeOn ? .4 : .05); if (!this.fridgeOn) this.burst(.12, 'lowpass', 300, 80, .5, 1, 0, this.bus.fridge.g); }
    this.place(this.bus.fridge, 6.5, .5, 1, S.fridge ? .05 : 0, 1.4, L, now);
    // the hall clock: tick, tock
    this.place(this.bus.clock, 6.22, 4.8, 2, S.clock ? .5 : 0, 1.8, L, now);
    while (S.clock && this.nextTick < now + .25) { this.tick(this.nextTick - now, this.tock); this.tock = !this.tock; this.nextTick += 1; }
    if (!S.clock) this.nextTick = now + .5;
    // the oven while it bakes, with a quick kitchen-timer tick
    this.place(this.bus.oven, 7.9, .6, 1, S.oven ? .5 : 0, 1.5, L, now);
    if (S.oven && t > (this.nextOven || 0)) { this.nextOven = t + .5; this.burst(.012, 'bandpass', 4200, 3800, .25, 6, 0, this.bus.oven.g); }
    // an old man crying at the far end of the dim hall, in ragged sobs; it stops dead when he is gone
    this.place(this.bus.cry, 9.45, 5.8, 2, S.cry ? 2 : 0, 3.5, L, now);
    if (!S.cry) { this.bus.cry.g.gain.setTargetAtTime(0, now, .015); this.nextSob = now + .6; }
    else if (now >= this.nextSob) this.nextSob = now + this.sob() + .5 + Math.random() * 1.4;
    // the old phone in the hall, ringing; cut off mid-ring when it stops
    this.place(this.bus.phone, 7.15, 4.9, 2, S.ring ? 1.4 : 0, 3, L, now);
    if (!S.ring) { this.bus.phone.g.gain.setTargetAtTime(0, now, .008); this.nextRing = now + .2; }
    else if (now >= this.nextRing) { this.ring(); this.nextRing = now + 4.2; }
    // the radio
    this.place(this.bus.radio, 3.85, 4.3, 0, S.radio ? .55 : 0, 2.2, L, now);
    if (!S.radio) this.bus.radio.g.gain.setTargetAtTime(0, now, .02);   // switched off (or cut off): at once
    this.radioStatic.g.gain.setTargetAtTime(S.radio ? .05 + (S.warp || 0) * .3 : 0, now, .2);
    const R = this.radio;
    if (S.radio && !R.on) { R.on = true; R.i = 0; R.next = now + .4; R.bar = 0; R.barAt = R.next; }
    if (!S.radio) R.on = false;
    while (R.on && R.next < now + .3) {
      // warped from the start, worse as w climbs to 1: slower, flatter, each note bent sour and sagging, a hollow
      // octave under it, a clashing note beside it, notes dropping out, more static
      const w = S.warp || 0, [n, len] = SILENT[R.i], wob = (1 - w * .12) * (1 + w * Math.sin(R.i * 1.7) * .06), slow = 1 + w * .8;
      if (Math.random() >= Math.max(0, w - .5) * .4) this.radioNote(midi(n + 12) * wob, R.next - now, .16, w);
      while (R.barAt <= R.next + 1e-6) { this.pluck(midi(SILENT_BASS[R.bar % SILENT_BASS.length]) * wob, R.barAt - now, .1, this.radioIn); R.bar++; R.barAt += 3 * this.beat * slow; }
      R.next += len * this.beat * slow; R.i++;
      if (R.i >= SILENT.length) { R.i = 0; R.next += 3 * this.beat * slow; R.bar = 0; R.barAt = R.next; }
    }
  },
  radioNote(f, t0, vol, w) {
    const d = this.radioIn, sag = f * (1 - w * .05);
    this.tone(f, 1.5, vol, 'sine', t0, sag, d); this.tone(f * 3, .35, vol * .22, 'sine', t0, sag * 3, d); this.tone(f * 5.04, .12, vol * .08, 'sine', t0, null, d);
    this.tone(f * .497, 2.2, vol * .7 * w, 'triangle', t0, sag * .48, d);           // the hollow octave under it
    if (w > .6) this.tone(f * 1.06, 1.1, vol * (w - .6) * 1.2, 'sine', t0, null, d);  // a semitone off, rubbing against it
  },
  pluck(f, t0, vol, dest) { this.tone(f, 1.5, vol, 'sine', t0, null, dest); this.tone(f * 3, .35, vol * .22, 'sine', t0, null, dest); this.tone(f * 5.04, .12, vol * .08, 'sine', t0, null, dest); },
  tick(t0, tock) { this.burst(.03, 'bandpass', tock ? 2400 : 3200, tock ? 2000 : 2800, .5, 5, t0, this.bus.clock.g); this.tone(tock ? 1400 : 1800, .03, .12, 'sine', t0, null, this.bus.clock.g); },
  burst(dur, type, f0, f1, vol, q = 1, t0 = 0, dest) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime + Math.max(0, t0), s = c.createBufferSource(); s.buffer = this.noise;
    const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.008, dur * .2)); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || this.master); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
  },
  tone(f, dur, vol, type = 'sine', t0 = 0, f1, dest) {
    if (!this.on) return; const c = this.ctx, t = c.currentTime + Math.max(0, t0), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + .05);
  },
  // a footfall: wood thumps (some boards creak, always the same ones), tiles click, rugs hush
  step(surface, k, x, z, run) {
    if (!this.on) return; const v = (.7 + .3 * k) * (run ? 1.4 : 1) * (.85 + Math.random() * .3), p = .92 + Math.random() * .16;
    if (surface === 'wood') {
      this.burst(.1, 'lowpass', 520 * p, 140, .5 * v, 1); this.tone(85 * p, .07, .22 * v, 'sine');
      if (hash2(Math.floor(x / .5), Math.floor(z / .5), 77) > .82) { this.tone(310 * p, .32, .035 * v, 'sawtooth', .02, 255 * p); this.burst(.3, 'bandpass', 900, 700, .05 * v, 8, .02); }
    } else if (surface === 'tile') { this.burst(.05, 'bandpass', 2600 * p, 1800, .38 * v, 1.5); this.tone(1100 * p, .025, .05 * v, 'triangle'); this.burst(.08, 'lowpass', 400, 120, .25 * v, 1); }
    else this.burst(.11, 'lowpass', 700 * p, 200, .3 * v, .7);
  },
  click() { this.burst(.025, 'highpass', 3000, 2000, .35, 1); this.tone(900, .02, .12, 'square'); },
  rattle() { for (let i = 0; i < 4; i++) { this.burst(.05, 'bandpass', 700 + i * 60, 500, .4, 3, i * .07); this.tone(180 + i * 9, .04, .08, 'square', i * .07); } },
  creak() { this.tone(220, .6, .05, 'sawtooth', 0, 160); this.burst(.6, 'bandpass', 700, 500, .06, 9); },
  paper() { this.burst(.18, 'highpass', 2500, 4000, .18, .7); this.burst(.12, 'highpass', 3000, 3500, .12, .7, .15); },
  phone() { this.click(); this.tone(140, .25, .03, 'sine', .15); },
  plug() { this.burst(.04, 'lowpass', 900, 300, .4, 1); this.tone(60, .3, .05, 'sawtooth', .02); },
  knob() { this.burst(.03, 'bandpass', 1500, 1200, .3, 2); },
  fadeOut() { if (this.on) this.master.gain.setTargetAtTime(0, this.ctx.currentTime, .7); },
  // sleigh bells, far off in the snow: a few soft shakes, muffled, with a faint echo, panned toward him
  jingle(pan = 0) {
    this.played.jingle = (this.played.jingle || 0) + 1;
    if (!this.on) return; const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(), dl = c.createDelay(1), fb = c.createGain(); let dest = g;
    g.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 2400; dl.delayTime.value = .21; fb.gain.value = .3;
    g.connect(lp); lp.connect(dl); dl.connect(fb); fb.connect(lp);
    const out = c.createGain(); out.gain.value = 1; lp.connect(out); dl.connect(out);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * .7; out.connect(p); p.connect(this.master); } else out.connect(this.master);
    for (let i = 0; i < 12; i++) {
      const t = i * .12 + Math.random() * .04, v = .04 * Math.sin(PI * (i + .5) / 12) + .006;
      for (const f of [2650, 3150, 3720]) { const ff = f * (.97 + Math.random() * .06); this.tone(ff, .22, v * (.5 + Math.random() * .5), 'sine', t, null, dest); this.tone(ff * 2.43, .08, v * .3, 'sine', t, null, dest); }
      this.burst(.03, 'highpass', 7000, 6000, v * .5, 1, t, dest);
    }
  },
  // a few soft shakes of sleigh bells into dest: n shakes gap seconds apart, swelling and fading
  // (lite: one bell per shake and no shimmer, for the steps that come several times a second)
  shake(n, gap, vol, dest, lite = false) {
    for (let i = 0; i < n; i++) {
      const t = i * gap + Math.random() * .04, v = vol * Math.sin(PI * (i + .5) / n) + vol * .15;
      for (const f of lite ? BELL_LITE : BELLS) { const ff = f * (.97 + Math.random() * .06); this.tone(ff, .2, v * (.5 + Math.random() * .5) * (lite ? 1.6 : 1), 'sine', t, null, dest); if (!lite) this.tone(ff * 2.43, .07, v * .3, 'sine', t, null, dest); }
      if (!lite) this.burst(.03, 'highpass', 7000, 6000, v * .5, 1, t, dest);
    }
  },
  // one of his steps in the chase: a heavy boot on the boards and a hard rattle of bells
  santaStep(pan = 0, vol = 1) {
    this.played.santaStep = (this.played.santaStep || 0) + 1;
    if (!this.on || vol < .01) return; const c = this.ctx, g = c.createGain(); g.gain.value = Math.min(1.6, vol);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * .8; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    this.burst(.16, 'lowpass', 420, 70, .9, 1, 0, g); this.tone(58, .16, .4, 'sine', 0, 40, g);
    this.shake(2, .05, .07, g, true);
  },
  // the cut to black: silence at once
  cut() {
    this.played.cut = (this.played.cut || 0) + 1;
    if (!this.on) return; const g = this.master.gain, now = this.ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + .012);
  },
  // a voice: a low sawtooth (with a detuned twin and an octave below for weight) through vowel formants,
  // gritted by soft clipping. f0 glides to f1 over dur; vib wobbles the pitch; F: formant [freq, q, gain]s
  voice(t0, dur, f0, f1, F, vol, out, vib = 0) {
    const c = this.ctx, t = c.currentTime + Math.max(0, t0), g = c.createGain(), mix = c.createGain(); mix.gain.value = 1;
    if (!this.grit) { const n = 1024, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; cv[i] = Math.tanh(x * 2.6); } this.grit = cv; }
    const ws = c.createWaveShaper(); ws.curve = this.grit; mix.connect(ws);
    for (const [f, q, fg] of F) { const bp = c.createBiquadFilter(), bg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; bg.gain.value = fg; ws.connect(bp); bp.connect(bg); bg.connect(g); }
    let lfo = null; if (vib) { lfo = c.createOscillator(); lfo.frequency.value = 5.5; }
    for (const [mul, v] of [[1, .5], [1.012, .3], [.5, .45]]) {
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * mul, t); o.frequency.exponentialRampToValueAtTime(f1 * mul, t + dur); og.gain.value = v;
      if (lfo) { const lg = c.createGain(); lg.gain.value = f0 * mul * vib; lfo.connect(lg); lg.connect(o.frequency); }
      o.connect(og); og.connect(mix); o.start(t); o.stop(t + dur + .1);
    }
    if (lfo) { lfo.start(t); lfo.stop(t + dur + .1); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .04); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    g.connect(out);
  },
  // where a voice goes: a gain, a pan, and a short room echo
  voiceOut(pan, vol, echo = .25) {
    const c = this.ctx, g = c.createGain(), dl = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(); g.gain.value = vol;
    dl.delayTime.value = .17; fb.gain.value = echo; lp.type = 'lowpass'; lp.frequency.value = 2200; g.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl);
    let dest = this.master; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * .8; p.connect(this.master); dest = p; }
    g.connect(dest); lp.connect(dest); g.nodes = [g, dl, fb, lp, dest]; return g;
  },
  // his laugh, but wrong: three slow, low "ho"s falling in pitch, the last one drawn out and shaking
  hoho(pan = 0, vol = 1) {
    this.played.hoho = (this.played.hoho || 0) + 1;
    if (!this.on) return; const out = this.voiceOut(pan, Math.min(1.6, vol), .3), O = [[420, 5, 1], [780, 6, .55], [2500, 8, .12]];
    [[0, .42, 96, 84], [.6, .42, 88, 76], [1.2, 1.15, 80, 52]].forEach(([t, d, f0, f1], i) => {
      this.burst(.09, 'bandpass', 1300, 900, .3, .8, t, out);   // the breath of the "h"
      this.voice(t + .05, d, f0, f1, O, .9, out, i === 2 ? .035 : .008);
    });
  },
  // a scream as he comes: a raw "aah" that rises and wavers, with a hiss of breath, from where he is
  scream(pan = 0, vol = 1) {
    this.played.scream = (this.played.scream || 0) + 1;
    if (!this.on) return; const out = this.voiceOut(pan, Math.min(1.6, vol), .2);
    this.voice(0, 1.4, 330, 640, [[850, 4, 1], [1250, 5, .7], [2700, 6, .35]], .8, out, .05);
    this.burst(1.3, 'bandpass', 2200, 1600, .35, 1, 0, out);
  },
  // in the dark, after the cut: his laugh once more, close
  lastLaugh() {
    this.played.lastLaugh = (this.played.lastLaugh || 0) + 1;
    if (!this.on) return; const g = this.master.gain, now = this.ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(.9, now);
    this.hoho(0, 1.1);
  },
  // pounding on the front door, from its direction, as if to break in: n blows, g (0 to 1) how far it has grown. Each blow
  // is a heavy thud and a deep boom through the door, the door rattling in its frame after it; as it grows, the blows
  // come faster and heavier, some doubled, and the frame starts to creak and crack. Returns when each blow lands.
  knock(pan = 0, vol = 1, n = 3, g = 0) {
    this.played.knock = (this.played.knock || 0) + 1;
    const ts = []; let t = 0;
    for (let i = 0; i < n; i++) { ts.push(t); if (g > .5 && Math.random() < (g - .5) * .8) ts.push(t + .13); t += .48 - .22 * g + (Math.random() - .5) * .08; }
    if (!this.on || vol < .01) return ts; const c = this.ctx, out = c.createGain(); out.gain.value = Math.min(2, vol);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * .7; out.connect(p); p.connect(this.master); } else out.connect(this.master);
    for (const t of ts) {
      const k = .92 + Math.random() * .16;
      this.burst(.012, 'highpass', 2500, 2000, .5 * (1 - g * .6), 1, t, out);                  // knuckles at first
      this.burst(.14, 'bandpass', 760 * k, 300, 1.0, 2, t, out);                               // the door's hollow body
      this.burst(.3, 'lowpass', 400 * k, 55, .6 + g, 1, t, out);                                // the thud of a fist, a shoulder
      this.tone(82 * k, .28, .35 + .5 * g, 'sine', t, 42, out);                                 // the boom through the house
      for (let r = 0; r < 2; r++) this.burst(.03, 'bandpass', 1500 + Math.random() * 1000, 1200, .15 + .35 * g, 4, t + .035 + r * .05, out);   // rattling in its frame
      if (g > .6 && Math.random() < .3) { this.burst(.03, 'highpass', 1800, 1200, .45 * g, 1, t + .01, out); this.tone(150 + Math.random() * 30, .3, .05, 'sawtooth', t + .05, 105, out); }   // the frame cracks, creaks
    }
    return ts;
  },
  // an old man crying: ragged sobs, a long shaking wail or a thin whimper, each with its breath; returns how long it lasts
  sob() {
    this.played.sob = (this.played.sob || 0) + 1;
    if (!this.on) return 2; const out = this.cryIn, k = .92 + Math.random() * .16, r = Math.random();
    if (r < .45) {   // catching sobs, "uh-huh-huh-huh", each a little lower, then a ragged breath in
      const U = [[520, 6, 1], [900, 7, .45], [2500, 9, .1]], n = 3 + (Math.random() * 2 | 0); let t = 0;
      for (let i = 0; i < n; i++) { const d = .13 + Math.random() * .07; this.voice(t, d, 150 * k * (1 - i * .04), 128 * k * (1 - i * .05), U, 1, out, .03); this.burst(.07, 'bandpass', 1400, 1000, .2, 1, t, out); t += d + .1 + Math.random() * .08; }
      this.burst(.55, 'bandpass', 1300, 2600, .26, 2, t + .15, out); return t + .7;
    }
    if (r < .8) {    // a long wail that shakes and falls away, "ohhhh"
      const d = 1.2 + Math.random() * .5; this.burst(.12, 'bandpass', 1200, 800, .22, 1, 0, out); this.voice(.06, d, 168 * k, 98 * k, [[430, 6, 1], [760, 7, .5], [2600, 9, .08]], 1.1, out, .07);
      this.burst(.5, 'bandpass', 1500, 2400, .2, 2, d + .35, out); return d + .9;
    }
    const d = .7 + Math.random() * .3;   // a thin whimper through the nose, then a sniff
    this.voice(0, d, 205 * k, 165 * k, [[310, 5, 1], [2300, 8, .12]], .7, out, .05);
    this.burst(.18, 'highpass', 3000, 2500, .22, 1, d + .3, out); return d + .55;
  },
  // an old phone's bell: two bells struck twenty times a second, for a second and a bit
  ring() {
    this.played.ring = (this.played.ring || 0) + 1;
    if (!this.on) return; const c = this.ctx, t = c.currentTime, g = c.createGain(), am = c.createGain(), lfo = c.createOscillator(), dep = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .02); g.gain.setValueAtTime(.32, t + 1.15); g.gain.exponentialRampToValueAtTime(.001, t + 1.5);
    lfo.type = 'square'; lfo.frequency.value = 20; dep.gain.value = .5; am.gain.value = .5; lfo.connect(dep); dep.connect(am.gain);
    for (const [f, v] of [[1180, .5], [1440, .4], [1180 * 2.76, .12], [1440 * 2.76, .08]]) { const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f; og.gain.value = v; o.connect(og); og.connect(am); o.start(t); o.stop(t + 1.55); }
    am.connect(g); g.connect(this.bus.phone.g); lfo.start(t); lfo.stop(t + 1.55);
  },
  // somewhere to put a one-off sound: gain, pan and a short echo
  oneOff(pan, vol, echo = .2, secs = 6) { const g = this.voiceOut(pan, vol, echo); setTimeout(() => { for (const n of g.nodes) if (n !== this.master) try { n.disconnect(); } catch (e) {} }, secs * 1000); return g; },   // taken apart once it has rung out
  // the front door opens on its own: the latch, a long creaking swing, then the storm rushing in
  doorOpen(pan = 0, vol = 1) {
    this.played.doorOpen = (this.played.doorOpen || 0) + 1;
    if (!this.on || vol < .01) return; const c = this.ctx, out = this.oneOff(pan, Math.min(1.6, vol), .25), t = c.currentTime;
    this.burst(.02, 'highpass', 3000, 2500, .5, 1, 0, out); this.tone(900, .03, .2, 'square', 0, 700, out); this.tone(620, .03, .15, 'square', .06, 500, out);
    this.voice(.2, 1.7, 190, 128, [[920, 9, 1], [1850, 11, .4]], .35, out, .09);                // the hinges
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true;   // the gust
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(400, t + .6); fl.frequency.linearRampToValueAtTime(1400, t + 1.4); fl.frequency.linearRampToValueAtTime(500, t + 4.2);
    g.gain.setValueAtTime(0, t + .6); g.gain.linearRampToValueAtTime(.9, t + 1.3); g.gain.setValueAtTime(.9, t + 2.6); g.gain.linearRampToValueAtTime(0, t + 4.4);
    s.connect(fl); fl.connect(g); g.connect(out); s.start(t + .6); s.stop(t + 4.5);
    this.burst(3, 'bandpass', 640, 480, .25, 5, .9, out);                                      // the storm's howl
  },
  // the front door slams shut: a heavy wooden boom, the frame and windows rattling, its echo down the hall
  doorSlam(pan = 0, vol = 1) {
    this.played.doorSlam = (this.played.doorSlam || 0) + 1;
    if (!this.on || vol < .01) return; const out = this.oneOff(pan, Math.min(1.8, vol), .35);
    this.burst(.02, 'highpass', 2200, 1500, .6, 1, 0, out); this.burst(.45, 'lowpass', 320, 50, 1.3, 1, 0, out); this.tone(70, .45, .7, 'sine', 0, 38, out);
    for (let r = 0; r < 5; r++) this.burst(.03, 'bandpass', 1400 + Math.random() * 1400, 1100, .25 - r * .03, 4, .05 + r * .045, out);
  },
  // the handle of your locked door, rattled hard from the other side, the door knocking in its frame; then nothing
  bedroomRattle(pan = 0, vol = 1) {
    this.played.bedroomRattle = (this.played.bedroomRattle || 0) + 1;
    if (!this.on || vol < .01) return; const out = this.oneOff(pan, Math.min(1.6, vol), .15); let t = 0;
    for (let i = 0; i < 16; i++) {
      this.burst(.025, 'bandpass', 2600 + Math.random() * 900, 2200, .5, 8, t, out); this.tone(1100 + Math.random() * 200, .02, .08, 'square', t, null, out);
      if (i % 2) this.burst(.08, 'lowpass', 520, 120, .7, 1, t + .01, out);
      t += .085 + Math.random() * .05;
    }
    this.burst(.25, 'lowpass', 380, 60, 1.1, 1, t + .12, out); this.tone(80, .25, .4, 'sine', t + .12, 45, out);
  },
  // a heavy step on the roof, heard from below: a dull thud through the boards, the snow on top, now and then a rafter creaks
  roofStep(pan = 0, vol = 1) {
    this.played.roofStep = (this.played.roofStep || 0) + 1;
    if (!this.on || vol < .01) return; const c = this.ctx, g = c.createGain(); g.gain.value = Math.min(1.5, vol);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * .6; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    const k = .9 + Math.random() * .2;
    this.burst(.22, 'lowpass', 260 * k, 55, .9, 1, 0, g); this.tone(64 * k, .2, .35, 'sine', 0, 44, g); this.burst(.14, 'bandpass', 800 * k, 450, .12, 1, .01, g);
    if (Math.random() < .35) this.tone(170 + Math.random() * 40, .45, .025, 'sawtooth', .05, 130, g);
  },
  // something coming down the chimney: a long scrape of soot and brick, a heavy settle, soot pattering into the fire
  chimney(pan = 0, vol = 1) {
    this.played.chimney = (this.played.chimney || 0) + 1;
    if (!this.on || vol < .01) return; const c = this.ctx, g = c.createGain(); g.gain.value = Math.min(1.5, vol);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan * .8; g.connect(p); p.connect(this.master); } else g.connect(this.master);
    this.burst(1.3, 'bandpass', 700, 160, .35, 1.6, 0, g); this.burst(.9, 'lowpass', 300, 80, .3, 1, .2, g);
    this.burst(.3, 'lowpass', 220, 45, .8, 1, 1.25, g); this.tone(48, .3, .3, 'sine', 1.25, 36, g);
    for (let i = 0; i < 10; i++) this.burst(.015, 'highpass', 2500, 2000, .12, 1, 1.4 + i * .09 + Math.random() * .06, g);
  },
  // the lights failing for a moment: a few faint electrical ticks and a soft drop
  flicker() { for (let i = 0; i < 5; i++) { this.burst(.025, 'bandpass', 3000 + Math.random() * 2000, 2000, .08, 3, i * .08 + Math.random() * .03); this.tone(120, .04, .015, 'square', i * .08); } },
  lightsOut() { this.burst(.18, 'lowpass', 700, 90, .18, 1); },
  radioDie() { this.burst(.5, 'bandpass', 1800, 600, .25, 1.2); this.tone(440, .6, .04, 'sawtooth', 0, 70); },
  clockStop() { this.burst(.06, 'bandpass', 1700, 1200, .35, 4, 0, this.bus.clock.g); this.tone(900, .09, .08, 'sine', 0, 600, this.bus.clock.g); },
  pickup() { this.burst(.07, 'bandpass', 1200, 700, .25, 1.5); this.tone(240, .06, .05, 'triangle', .02); },
  putDown() { this.burst(.05, 'lowpass', 1400, 300, .35, 1); this.tone(520, .05, .04, 'sine', .01); },
  pour() { this.burst(1.1, 'bandpass', 900, 1700, .14, 3); this.burst(.9, 'lowpass', 500, 900, .08, 1, .1); this.tone(330, .2, .03, 'sine', .9, 660); },
  oven() { this.burst(.12, 'lowpass', 600, 120, .5, 1); this.tone(70, .2, .12, 'sine', .05); this.burst(.06, 'bandpass', 2400, 2000, .2, 4, .3); },
  ding() { for (const [f, d] of [[1568, 0], [1568, .35]]) { this.tone(f, 1.6, .12, 'sine', d); this.tone(f * 2.76, .5, .03, 'sine', d); } },
  chime() { this.tone(midi(79), 1.4, .06, 'sine', 0); this.tone(midi(84), 1.8, .05, 'sine', .14); this.tone(midi(91), .6, .012, 'sine', .14); },
};
