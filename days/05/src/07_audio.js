// =====================================================================================
//  Sound, all synthesised with WebAudio: a small swing band playing "Deck the Halls"
//  (traditional, public domain) at 150 bpm with swung eighths: walking bass, ride and
//  brushes, piano comping, and a lead that switches between clarinet and muted trumpet
//  every chorus. Through an old-record filter with a little crackle. The beat clock
//  drives every bounce on screen. Effects are tuned to the band's current chord.
//  iPhone: unlocked from the start tap, media playback route so Silent mode does not mute it
//  (the same rules as days 1 to 4).
// =====================================================================================
function playbackRoute() {
  if (navigator.audioSession) { try { navigator.audioSession.type = 'playback'; } catch (e) {} }
  if (!(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))) return null;
  const head = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA='), a = new Audio('data:audio/wav;base64,' + btoa(head + '\x80'.repeat(8000)));
  a.loop = true; return a;
}
const midiHz = n => 440 * Math.pow(2, (n - 69) / 12);
const BPM = 150, BEAT = 60 / BPM, KEY = 5;   // in F: the tune is written in C below and moved up a fourth
// the melody, bar by bar, [midi in C, beats]
const DECK = [
  [67, 1.5], [65, .5], [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [60, 1], [62, .5], [64, .5], [65, .5], [62, .5], [64, 1.5], [62, .5], [60, 1], [59, 1], [60, 2],
  [67, 1.5], [65, .5], [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [60, 1], [62, .5], [64, .5], [65, .5], [62, .5], [64, 1.5], [62, .5], [60, 1], [59, 1], [60, 2],
  [62, 1.5], [64, .5], [65, 1], [62, 1], [64, 1.5], [65, .5], [67, 1], [62, 1], [64, .5], [66, .5], [67, 1], [69, .5], [71, .5], [72, 1], [71, 1], [69, 1], [67, 2],
  [67, 1.5], [65, .5], [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [60, 1], [69, .5], [69, .5], [69, .5], [69, .5], [67, 1.5], [65, .5], [64, 1], [62, 1], [60, 2],
];
// chords per half bar: [root (C = 0), quality]
const CH = { C: [0, 'maj'], F: [5, 'maj'], G: [7, 'maj'], G7: [7, 'dom'], D7: [2, 'dom'], Am: [9, 'min'] };
const BARS = ['C C', 'C C', 'G7 C', 'G7 C', 'C C', 'C C', 'G7 C', 'G7 C', 'G7 G7', 'C G', 'Am D7', 'D7 G', 'C C', 'C C', 'F C', 'G7 C'].map(b => b.split(' ').map(k => CH[k]));
const TONES = { maj: [0, 4, 7, 12], dom: [0, 4, 7, 10], min: [0, 3, 7, 12] };
const MEL = (() => { const out = []; let b = 0; for (const [m, d] of DECK) { out.push({ b, d, m }); b += d; } return out; })();
const swing = b => { const i = Math.floor(b), f = b - i; return i + (Math.abs(f - .5) < 1e-6 ? 2 / 3 : f); };

// minor mode for the Krampus float: E, A and the upper B fall a half step (C minor), major chords turn minor
const minorize = m => { const pc = ((m % 12) + 12) % 12; return pc === 4 || pc === 9 || (pc === 11 && m > 62) ? m - 1 : m; };
const Snd = {
  ctx: null, on: false, route: null, played: {}, t0: 0, nextBeat: 0, beatN: 0, last: {}, minor: false, bandOff: false,
  unlock() {
    if (document.hidden) return;
    if (this.ctx) {
      if (this.route && this.route.paused) this.route.play().catch(e => { this.routeErr = e.name; });
      if (this.ctx.state !== 'running') { this.ctx.resume().catch(() => {}); this.kick(); }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.route = playbackRoute(); if (this.route) this.route.play().catch(e => { this.routeErr = e.name; });
    const c = this.ctx = new AC(); if (c.state !== 'running') c.resume().catch(() => {});
    this.kick();
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; this.master.connect(comp); comp.connect(c.destination);
    // the old record: band-limited music with crackle
    this.music = c.createGain(); this.music.gain.value = .5;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    this.music.connect(hp); hp.connect(lp); lp.connect(this.master);
    this.fx = c.createGain(); this.fx.gain.value = .8; this.fx.connect(this.master);
    const len = c.sampleRate * 2, nb = c.createBuffer(1, len, c.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
    const cb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), cd = cb.getChannelData(0);
    for (let i = 0; i < cd.length; i++) cd[i] = Math.random() < .0009 ? (Math.random() - .5) * 1.6 : (Math.random() - .5) * .012;
    const cs = c.createBufferSource(); cs.buffer = cb; cs.loop = true; const cg = c.createGain(); cg.gain.value = .22; const cf = c.createBiquadFilter(); cf.type = 'highpass'; cf.frequency.value = 900;
    cs.connect(cf); cf.connect(cg); cg.connect(this.master); cs.start();
    this.master.gain.setTargetAtTime(.85, c.currentTime + .05, .4);
    this.t0 = c.currentTime + .15; this.nextBeat = this.t0; this.beatN = 0;
    this.on = true;
    this.timer = setInterval(() => this.schedule(), 60);
    document.addEventListener('visibilitychange', () => { if (!this.ctx) return; if (document.hidden) this.ctx.suspend(); else this.ctx.resume().catch(() => {}); });
  },
  kick() { try { const c = this.ctx, s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(); } catch (e) {} },
  state() { return this.ctx ? this.ctx.state : 'none'; },
  // the beat the listener hears now (output latency taken off), as [beat count, phase]
  heard() {
    if (!this.on || this.ctx.state !== 'running') return null;
    const t = this.ctx.currentTime - (this.ctx.outputLatency || 0) - (this.ctx.baseLatency || 0) - this.t0;
    const b = t / BEAT; return b < 0 ? [0, 0] : [Math.floor(b), b - Math.floor(b)];
  },
  chordAt(beat) { const bar = Math.floor(beat / 4) % 16, half = Math.floor((beat % 4) / 2), c = BARS[bar][half]; return this.minor && c[1] === 'maj' ? [c[0] === 4 ? 3 : c[0] === 9 ? 8 : c[0], 'min'] : c; },
  // ---- the band
  schedule() {
    if (!this.on || this.ctx.state !== 'running') return;
    const c = this.ctx;
    if (this.nextBeat < c.currentTime - .5) { const skip = Math.ceil((c.currentTime - this.nextBeat) / BEAT); this.nextBeat += skip * BEAT; this.beatN += skip; }
    while (this.nextBeat < c.currentTime + .25) { if (!this.bandOff) this.playBeat(this.beatN, this.nextBeat); this.beatN++; this.nextBeat += BEAT; }
  },
  playBeat(n, t) {
    const intro = 8, b = n - intro, inBar = ((n % 4) + 4) % 4, chorus = Math.floor(b / 64);
    // drums: ride "ding, ding-a, ding, ding-a", feathered kick, hat on 2 and 4, brush ghosts
    this.ride(t, inBar === 1 || inBar === 3 ? .55 : .42);
    if (inBar === 1 || inBar === 3) { this.ride(t + BEAT * 2 / 3, .3); this.hat(t); }
    this.kickDrum(t, inBar === 0 ? .5 : .28);
    if ((inBar === 1 || inBar === 3) && n % 8 > 3) this.brush(t + BEAT * 2 / 3, .25);
    if (b < 0) { if (n === intro - 1) { this.brush(t, .5); this.brush(t + BEAT / 3, .4); this.brush(t + BEAT * 2 / 3, .6); } return; }
    const beatInTune = b % 64, ch = this.chordAt(beatInTune), root = 36 + KEY + ch[0], tones = TONES[ch[1]];
    // walking bass: root, third, fifth, then a half step into the next chord
    let bn = root + tones[[0, 1, 2, 3][inBar]]; if (inBar === 3) { const nx = this.chordAt(beatInTune + 1); bn = 36 + KEY + nx[0] + (n % 8 < 4 ? -1 : 1); }
    if (inBar === 2 && bn > 50) bn -= 12;
    this.bass(t, midiHz(bn));
    // piano: a short chord on 1 and a pushed one on the "and" of 2 (Charleston)
    if (inBar === 0) this.piano(t, ch, .22); if (inBar === 1) this.piano(t + BEAT * 2 / 3, ch, .3);
    // the lead
    const voice = this.minor ? 1 : chorus % 2;
    for (const m of MEL) {
      if (m.b >= beatInTune && m.b < beatInTune + 1) {
        const st = swing(m.b) - beatInTune, en = swing(m.b + m.d) - beatInTune;
        this.lead(t + st * BEAT, (en - st) * BEAT * .92, midiHz((this.minor ? minorize(m.m) : m.m) + KEY), voice);
      }
    }
  },
  env(g, t, a, peak, dec, sus = 0, rel = .05, dur = 0) {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    if (dur > 0) { g.gain.setTargetAtTime(peak * sus, t + a, dec); g.gain.setTargetAtTime(0, t + dur, rel); }
    else g.gain.setTargetAtTime(0, t + a, dec);
  },
  osc(type, f, t, dur, dest) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(dest); o.start(t); o.stop(t + dur); return o; },
  nz(t, dur, dest, off = 0) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.connect(dest); s.start(t, off || Math.random() * 1.5); s.stop(t + dur); return s; },
  filt(type, f, q, dest) { const fl = this.ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; fl.connect(dest); return fl; },
  gain(dest, v = 0) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(dest); return g; },
  ride(t, v) { const g = this.gain(this.music), f = this.filt('highpass', 6500, .7, g); this.env(g, t, .002, v * .22, .09); this.nz(t, .5, f);
    const g2 = this.gain(this.music); this.env(g2, t, .002, v * .03, .2); this.osc('square', 5180, t, .5, this.filt('bandpass', 5200, 8, g2)); },
  hat(t) { const g = this.gain(this.music), f = this.filt('highpass', 7500, .7, g); this.env(g, t, .001, .1, .018); this.nz(t, .12, f); },
  brush(t, v) { const g = this.gain(this.music), f = this.filt('bandpass', 2600, .6, g); this.env(g, t, .004, v * .2, .05); this.nz(t, .25, f); },
  kickDrum(t, v) { const g = this.gain(this.music); this.env(g, t, .002, v * .55, .07); const o = this.osc('sine', 120, t, .3, g); o.frequency.exponentialRampToValueAtTime(48, t + .12); },
  bass(t, f) { const g = this.gain(this.music), lp = this.filt('lowpass', 700, 1.2, g); this.env(g, t, .006, .55, .22); this.osc('triangle', f, t, .5, lp); this.osc('sine', f, t, .5, lp); },
  piano(t, ch, v) {
    const g = this.gain(this.music), hp = this.filt('highpass', 220, .7, g); this.env(g, t, .004, v * .5, .12);
    const r = 60 + KEY + ch[0] - (ch[0] > 6 ? 12 : 0);
    for (const k of TONES[ch[1]].slice(0, 3).concat([ch[1] === 'dom' ? 10 : 11])) { const f = midiHz(r + k); this.osc('triangle', f, t, .35, hp); this.osc('sine', f * 2.002, t, .25, hp); }
  },
  lead(t, dur, f, voice) {
    const c = this.ctx, g = this.gain(this.music);
    if (voice === 0) {   // clarinet: a square, warm, a little breath
      const lp = this.filt('lowpass', 2100, .9, g); this.env(g, t, .03, .2, .3, .8, .06, dur);
      const o = this.osc('square', f, t, dur + .3, lp), vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .006, t + .25);
      vib.connect(vg); vg.connect(o.frequency); vib.start(t); vib.stop(t + dur + .3);
    } else {             // muted trumpet: a saw through a closing and opening "wah"
      const bp = this.filt('bandpass', 900, 2.6, g); this.env(g, t, .02, .3, .3, .75, .05, dur);
      bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(1700, t + Math.min(dur, .18)); bp.frequency.setTargetAtTime(1100, t + .18, .2);
      this.osc('sawtooth', f, t, dur + .3, bp);
    }
  },
  // ---- the payoff: the band hushes for the twelve strikes of midnight, then swells into the last "fa la la"
  hush(on) { this.bandOff = on; },
  bong(i) {
    if (!this.on || this.ctx.state !== 'running') return; const t = this.ctx.currentTime + .005, f0 = midiHz(41 + KEY), F = this.fx;
    for (const [m, a2, d] of [[1, .42, 1.8], [2, .16, 1.1], [2.4, .12, .8], [3, .07, .5], [4.2, .05, .3]]) { const g = this.gain(F); this.env(g, t, .004, a2 * (i === 11 ? 1.3 : 1), d); this.osc('sine', f0 * m, t, 2.6, g); }
    const g = this.gain(F), f = this.filt('bandpass', 2400, 3, g); this.env(g, t, .001, .12, .03); this.nz(t, .06, f);
    this.played.bong = (this.played.bong || 0) + 1;
  },
  finale() {
    if (!this.on || this.ctx.state !== 'running') return; const c = this.ctx, t0 = c.currentTime + .05, M = this.music, B = BEAT * .9;
    // the last line of the tune, the whole band, brass in three parts: fa la la la la, la la la la
    const line = [[69, .5], [69, .5], [69, .5], [69, .5], [67, 1.5], [65, .5], [64, 1], [62, 1], [60, 4]];
    const chords = [CH.F, CH.F, CH.F, CH.F, CH.C, CH.C, CH.G7, CH.G7, CH.C];
    let b = 0;
    line.forEach(([m, d], i) => {
      const t = t0 + swing(b) * B, dur = (swing(b + d) - swing(b)) * B * (i === line.length - 1 ? 1 : .9), ch = chords[i];
      for (const [k, v] of [[0, 1], [-3, .7], [-8, .55]]) {      // melody, a third below, a sixth below
        const g = this.gain(M), bp = this.filt('bandpass', 1300, 1.3, g); this.env(g, t, .02, .24 * v, .3, .8, .12, dur);
        this.osc('sawtooth', midiHz(m + KEY + (k === 0 ? 0 : k)), t, dur + .4, bp);
      }
      this.lead(t, dur, midiHz(m + KEY + 12), 0);                  // the clarinet an octave up
      this.bass(t, midiHz(36 + KEY + ch[0])); this.piano(t, ch, .32); this.kickDrum(t, .6); this.ride(t, .6);
      b += d;
    });
    // a cymbal swell into the last chord, and the last chord held with a tremolo
    const tEnd = t0 + swing(b - 4) * B, g = this.gain(M), f = this.filt('highpass', 5000, .7, g);
    g.gain.setValueAtTime(0, tEnd - 1.2); g.gain.linearRampToValueAtTime(.32, tEnd); g.gain.setTargetAtTime(0, tEnd + .1, .9); this.nz(tEnd - 1.2, 4, f);
    for (const k of [0, 4, 7, 12, 16]) { const g2 = this.gain(M); this.env(g2, tEnd, .05, .09, .6, .8, .6, 2.6); const o = this.osc(k > 7 ? 'sawtooth' : 'triangle', midiHz(60 + KEY + k), tEnd, 3.6, this.filt('lowpass', 2200, .7, g2));
      const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 5.5; lg.gain.value = 3; lf.connect(lg); lg.connect(o.frequency); lf.start(tEnd); lf.stop(tEnd + 3.6); }
    this.played.finale = (this.played.finale || 0) + 1;
    return tEnd - c.currentTime + 3;                                  // seconds until the band can come back
  },
  // ---- effects (each throttled so a busy board does not turn to mush)
  ok(k, gap) { const n = this.ctx.currentTime; if (this.last[k] && n - this.last[k] < gap) return false; this.last[k] = n; this.played[k] = (this.played[k] || 0) + 1; return true; },
  sfx(k, arg) {
    if (!this.on || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime + .005, F = this.fx;
    const chord = this.chordAt(Math.max(0, this.beatN - 8) % 64), root = 60 + KEY + chord[0];
    if (k === 'walnut' && this.ok(k, .04)) { const g = this.gain(F); this.env(g, t, .002, .5, .05); const o = this.osc('sine', 280, t, .2, g); o.frequency.exponentialRampToValueAtTime(100, t + .09);
      const g2 = this.gain(F), f2 = this.filt('bandpass', 1800, 2, g2); this.env(g2, t, .001, .25, .02); this.nz(t, .05, f2); }
    else if (k === 'bonk' && this.ok(k, .04)) { const g = this.gain(F); this.env(g, t, .001, .35, .045); this.osc('sine', 880 * (.9 + Math.random() * .25), t, .2, g); this.osc('triangle', 1330, t, .1, g); }
    else if (k === 'snow' && this.ok(k, .05)) { const g = this.gain(F), f = this.filt('bandpass', 1500, 1.2, g); this.env(g, t, .003, .22, .03); this.nz(t, .1, f); }
    else if (k === 'splut' && this.ok(k, .05)) { const g = this.gain(F), f = this.filt('lowpass', 1100, .8, g); this.env(g, t, .002, .3, .05); this.nz(t, .15, f); }
    else if (k === 'mint' && this.ok(k, .1)) { const g = this.gain(F); this.env(g, t, .003, .55, .08); const o = this.osc('sine', 150, t, .3, g); o.frequency.exponentialRampToValueAtTime(55, t + .14);
      const g2 = this.gain(F); this.env(g2, t + .04, .03, .09, .25, .8, .1, .45); const w = this.osc('sine', 600, t + .04, .7, g2); w.frequency.exponentialRampToValueAtTime(1500, t + .5); }
    else if (k === 'boom' && this.ok(k, .08)) { const g = this.gain(F), f = this.filt('lowpass', 520, .7, g); this.env(g, t, .004, .9, .16); this.nz(t, .6, f);
      const g2 = this.gain(F); this.env(g2, t, .003, .6, .12); const o = this.osc('sine', 85, t, .5, g2); o.frequency.exponentialRampToValueAtTime(38, t + .3); }
    else if (k === 'bell' && this.ok(k, .06)) { const f0 = midiHz(root + 12 + (arg ? 7 : 0));
      for (const [m, a, d] of [[1, .26, .9], [2, .12, .6], [2.76, .08, .4], [4.07, .05, .25], [5.4, .03, .15]]) { const g = this.gain(F); this.env(g, t, .002, a, d); this.osc('sine', f0 * m, t, 2.5, g); } }
    else if (k === 'squeak' && this.ok(k, .06)) { const g = this.gain(F); this.env(g, t, .004, .12, .03); const f0 = 800 + Math.random() * 500, o = this.osc('sine', f0, t, .12, g); o.frequency.exponentialRampToValueAtTime(f0 * 1.7, t + .06); }
    else if (k === 'pop' && this.ok(k, .05)) { const g = this.gain(F); this.env(g, t, .001, .45, .035); const o = this.osc('sine', 320, t, .12, g); o.frequency.exponentialRampToValueAtTime(1300, t + .045);
      const g2 = this.gain(F); this.env(g2, t + .05, .02, .07, .15, .8, .08, .25); const w = this.osc('sine', 1500, t + .05, .5, g2); w.frequency.exponentialRampToValueAtTime(450, t + .32); }
    else if (k === 'ding' && this.ok(k, .07)) { for (const [f, a] of [[midiHz(root + 24), .12], [midiHz(root + 31), .08]]) { const g = this.gain(F); this.env(g, t, .002, a, .12); this.osc('sine', f, t, .6, g); } }
    else if (k === 'build') { const g = this.gain(F), f = this.filt('highpass', 2500, .7, g); for (let i = 0; i < 10; i++) { g.gain.setValueAtTime(.32, t + i * .035); g.gain.setTargetAtTime(0, t + i * .035 + .004, .006); } this.nz(t, .4, f);
      const g2 = this.gain(F); this.env(g2, t + .38, .005, .35, .25); const o = this.osc('sine', 330, t + .38, .8, g2), lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 17; lg.gain.setValueAtTime(70, t + .38); lg.gain.setTargetAtTime(0, t + .4, .15); lf.connect(lg); lg.connect(o.frequency); lf.start(t + .38); lf.stop(t + 1.2); this.played.build = (this.played.build || 0) + 1; }
    else if (k === 'upgrade') { [0, 4, 7, 12].forEach((m, i) => { const g = this.gain(F), bp = this.filt('bandpass', 1400, 1.4, g); this.env(g, t + i * .09, .01, .28, .2, .6, .06, i === 3 ? .35 : .08); this.osc('sawtooth', midiHz(root + m), t + i * .09, .6, bp); }); this.played.upgrade = (this.played.upgrade || 0) + 1; }
    else if (k === 'sell') { const g = this.gain(F); this.env(g, t, .02, .12, .2, .8, .1, .4); const w = this.osc('sine', 1400, t, .6, g); w.frequency.exponentialRampToValueAtTime(350, t + .45); this.played.sell = (this.played.sell || 0) + 1; }
    else if (k === 'open' && this.ok(k, .05)) { const g = this.gain(F); this.env(g, t, .001, .25, .02); this.osc('triangle', 1250, t, .08, g); }
    else if (k === 'close' && this.ok(k, .05)) { const g = this.gain(F); this.env(g, t, .001, .18, .02); this.osc('triangle', 820, t, .08, g); }
    else if (k === 'nope' && this.ok(k, .1)) { const g = this.gain(F); this.env(g, t, .005, .2, .08); const o = this.osc('square', 180, t, .2, this.filt('lowpass', 900, 1, g)); o.frequency.linearRampToValueAtTime(140, t + .15); }
    else if (k === 'laugh' && this.ok(k, .4)) { [560, 500, 600].forEach((f, i) => { const g = this.gain(F), bp = this.filt('bandpass', 1300, 5, g); this.env(g, t + i * .09, .005, .3, .03); this.osc('sawtooth', f, t + i * .09, .1, bp); }); }
    else if (k === 'chime') {   // the clock tower: a deep bell, then a higher one as the night wears on
      const f0 = midiHz(48 + KEY);
      for (const [m, a2, d] of [[1, .32, 1.6], [2, .14, 1], [2.4, .1, .7], [3, .06, .5], [4.2, .04, .3]]) { const g = this.gain(F); this.env(g, t, .004, a2, d); this.osc('sine', f0 * m, t, 3, g); }
      this.played.chime = (this.played.chime || 0) + 1; }
    else if (k === 'thud' && this.ok(k, .05)) { const g = this.gain(F), f = this.filt('lowpass', 700, .8, g); this.env(g, t, .002, .45, .06); this.nz(t, .12, f); const g2 = this.gain(F); this.env(g2, t, .002, .3, .08); const o = this.osc('sine', 160, t, .2, g2); o.frequency.exponentialRampToValueAtTime(70, t + .1); }
    else if (k === 'split' && this.ok(k, .1)) { [0, 4, 7].forEach((m, i) => { const g = this.gain(F); this.env(g, t + .06 + i * .07, .002, .16, .06); this.osc('triangle', midiHz(root + 12 + m), t + .06 + i * .07, .2, g); }); this.played.split = (this.played.split || 0) + 1; }
    else if (k === 'yoink' && this.ok(k, .15)) { const g = this.gain(F); this.env(g, t, .01, .16, .2, .8, .05, .22); const w = this.osc('sine', 500, t, .4, g); w.frequency.exponentialRampToValueAtTime(1900, t + .2); this.played.yoink = (this.played.yoink || 0) + 1; }
    else if (k === 'saved' && this.ok(k, .1)) { [0, 7, 12, 16].forEach((m, i) => { const g = this.gain(F); this.env(g, t + i * .06, .002, .14, .15); this.osc('sine', midiHz(root + 12 + m), t + i * .06, .5, g); this.osc('triangle', midiHz(root + 24 + m), t + i * .06, .2, g); }); this.played.saved = (this.played.saved || 0) + 1; }
    else if (k === 'wahwah' && this.ok(k, .8)) {   // the sad trombone: four falling notes, the last one wobbling
      [0, -1, -2, -3].forEach((m, i) => { const g = this.gain(F), bp = this.filt('bandpass', 700, 2, g), st = t + i * .32, d = i === 3 ? .8 : .26;
        this.env(g, st, .03, .26, .2, .8, .08, d); const o = this.osc('sawtooth', midiHz(root - 12 + m), st, d + .2, bp);
        bp.frequency.setValueAtTime(400, st); bp.frequency.linearRampToValueAtTime(1100, st + .12);
        if (i === 3) { const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 6; lg.gain.value = 4; lf.connect(lg); lg.connect(o.frequency); lf.start(st); lf.stop(st + d + .2); } });
      this.played.wahwah = (this.played.wahwah || 0) + 1; }
    else if (k === 'midnight') {   // two strikes of the clock and a brass flourish
      const f0 = midiHz(41 + KEY);
      for (let n = 0; n < 2; n++) for (const [m, a2, d] of [[1, .4, 1.8], [2, .16, 1.1], [2.4, .12, .8], [3, .07, .5]]) { const g = this.gain(F); this.env(g, t + n * .7, .004, a2, d); this.osc('sine', f0 * m, t + n * .7, 3, g); }
      [0, 4, 7, 12, 7, 12, 16].forEach((m, i) => { const g = this.gain(F), bp = this.filt('bandpass', 1500, 1.4, g), st = t + 1.5 + i * .12; this.env(g, st, .01, .25, .2, .7, .08, i === 6 ? .9 : .1); this.osc('sawtooth', midiHz(60 + KEY + m), st, 1.4, bp); });
      this.played.midnight = (this.played.midnight || 0) + 1; }
    else if (k === 'boss') {   // a brass stinger, minor, low
      [0, 3, 6, -12].forEach((m, i) => { const g = this.gain(F), bp = this.filt('bandpass', 900, 1.6, g), st = t + i * .16; this.env(g, st, .02, .32, .3, .8, .1, i === 3 ? .9 : .14); this.osc('sawtooth', midiHz(48 + KEY + m), st, 1.4, bp); });
      this.played.boss = (this.played.boss || 0) + 1; }
    else if (k === 'spit' && this.ok(k, .3)) { const g = this.gain(F), f = this.filt('lowpass', 900, 1, g); this.env(g, t, .005, .4, .1); this.nz(t, .2, f); const g2 = this.gain(F); this.env(g2, t, .005, .2, .1); const o = this.osc('square', 140, t, .25, this.filt('lowpass', 600, 1, g2)); o.frequency.exponentialRampToValueAtTime(70, t + .2); }
    else if (k === 'bossdown') { const g = this.gain(F), f = this.filt('lowpass', 800, .7, g); this.env(g, t, .004, 1, .5); this.nz(t, 1.6, f);
      [0, 4, 7, 12].forEach((m, i) => { const g2 = this.gain(F), st = t + .3 + i * .08; this.env(g2, st, .01, .18, .4); this.osc('triangle', midiHz(72 + KEY + m), st, .8, g2); }); this.played.bossdown = (this.played.bossdown || 0) + 1; }
    else if (k === 'next') { [0, 0, 7, 12].forEach((m, i) => { const g = this.gain(F), bp = this.filt('bandpass', 1500, 1.6, g); const st = t + [0, .12, .24, .4][i]; this.env(g, st, .01, .3, .2, .6, .05, i === 3 ? .4 : .07); this.osc('sawtooth', midiHz(root + m), st, .7, bp); }); this.played.next = (this.played.next || 0) + 1; }
  },
};
