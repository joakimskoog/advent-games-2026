// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9.6 s in real time, with its own
// sound, and records itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). A gunner bot aims the real crosshair and fires under the game's own
// rules. Never the payoff: no wave of light, no fireworks, no results.
//   1. the yard: nutcrackers in a line, two headshots, then the fireworks crate takes the rest ("BOOM!")
//   2. Snowman Square: the Candy Cane Shotgun against snowmen and nutcrackers round the great tree
//   3. the storm: Krampus and his swinging lantern, coal shot out of the air, lightning
//   4. the title over the storm: "Day 7 / A Snowball's Chance"
// Each shot is set up with the screen black and a couple of seconds simulated off camera, so it opens mid-fight.
// &dry=1 plays the reel without recording (tools/trailer.mjs --stills screenshots it).
const TR = { veil: null, text: null, black: null, beat: '', t0: 0, aim: false, out: false };
const TR_LEN = 9.6, TR_FADE_IN = 0.25, TR_FADE_OUT = 0.5;
const TR_REEL = [
  { at: 0, fn: () => trBeat('yard') },
  { at: 2.8, fn: () => trBeat('square') },
  { at: 5.3, fn: () => trBeat('storm') },
  { at: 6.5, fn: () => { G.lightning = 0; } },
  { at: 7.4, fn: () => trTitle() },
];
const trNow = () => performance.now() / 1000;
// a fresh stage for each shot: nothing left over from the last one
function trClear() {
  for (const e of G.foes) e.alive = false;
  Object.assign(G, { foes: [], shots: [], debris: [], parts: [], pickups: [], mine: [], lights: [], active: [], threat: 0, boss: null, payoff: null,
    look: null, lookW: 0, slow: 1, shake: 0, hurt: 0, flashT: 0, gun: 0, powerT: 0, ammo: GUNS[0].mag, reloadT: 0, empty: 0, cool: 0, swapT: 0, invul: 0, reveal: 0, revealed: true });
  G.bossCam = undefined; $('boss').classList.remove('on'); spawnProps();
  for (const o of POPS) { o.life = 0; o.el.style.opacity = 0; }
}
// simulate off camera: the sound of it is muted and comes back as the shot opens
function trPreroll(secs) {
  const g = AU.ctx && AU.bus.gain, t = AU.ctx ? AU.ctx.currentTime : 0;
  if (g) { g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.setValueAtTime(0, t + 0.35); g.linearRampToValueAtTime(1, t + 0.5); }
  IN.fire = false;
  for (let i = 0; i < Math.round(secs * 60); i++) step(1 / 60);
}
function trBeat(name) {
  trClear(); TR.beat = name; TR.t0 = trNow(); TR.aim = true;
  if (name === 'yard') { const i = 2; G.s = ENCS[i].s - 0.5; G.encI = i; G.sec = 0; G.speed = 0.7; trPreroll(2.6); IN.ax = R.W * 0.5; IN.ay = R.H * 0.55; }
  if (name === 'square') {
    const i = ENCS.findIndex(e => e.focusW); G.s = ENCS[i].s - 0.5; G.encI = i; G.sec = 2; G.speed = 0.7; trPreroll(2.6);
    G.gun = 1; G.powerT = POWER_T; IN.ax = R.W * 0.45; IN.ay = R.H * 0.5;
  }
  if (name === 'storm') {
    G.s = RAIL.len; G.encI = ENCS.length; G.sec = 4; startBoss();
    Object.assign(G.boss, { rise: 1, state: 'fight', st: 0, horns: [0, 0], phase: 2, lantern_on: 1, atk: 0.4, summon: 99 }); G.bossCam = 1;
    trPreroll(1.2); G.lightning = 0.35; SFX.roar(1.4); IN.ax = R.W * 0.5; IN.ay = R.H * 0.4;
  }
  hud.dirty = true;
}
function trTitle() {
  TR.aim = false; IN.fire = false; $('cross').style.visibility = 'hidden'; $('hud').style.transition = 'opacity .5s'; $('hud').style.opacity = 0;
  if (G.boss) Object.assign(G.boss, { atk: 99, summon: 99, claw: 99, state: 'fight', arm: 0, throwing: false });
  for (const s of G.shots) endShot(s); G.shots = [];
  G.lightning = 0.6;
  TR.text.innerHTML = `<p class="day" style="margin:0 0 2.4vmin;font-size:3.6vmin;letter-spacing:.5em">Day 7</p>`
    + `<h1 style="margin:0;font:400 13vmin/1.02 Georgia,'Times New Roman',serif;color:#fff4e0;text-wrap:balance;max-width:92vw;text-shadow:0 0 34px rgba(155,60,255,.65),0 5px 0 #3a0a24">A Snowball's Chance</h1>`;
  TR.text.style.transition = 'opacity .7s, transform 2.2s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'scale(1)';
  // the storm stays behind the words, soft and dark, so they read at a glance
  TR.veil.style.transition = 'opacity .7s'; TR.veil.style.backdropFilter = 'blur(7px) brightness(.75)';
  TR.veil.style.background = 'radial-gradient(ellipse at 50% 50%, rgba(10,6,30,.5) 0%, rgba(5,3,16,.88) 80%)'; TR.veil.style.opacity = 1;
  SFX.thunder(); setTimeout(() => SFX.chime(), 280); setTimeout(() => SFX.star(), 120);
}
// the gunner: shoot down anything incoming, then what each shot is about; it eases onto a target and fires when close
function trPick() {
  const L = [], add = (p, pri) => { const q = project(p); if (q && q[0] > R.W * 0.04 && q[0] < R.W * 0.96 && q[1] > R.H * 0.06 && q[1] < R.H * 0.9) L.push({ x: q[0], y: q[1], pri }); };
  const t = trNow() - TR.t0;
  for (const s of G.shots) if (s.alive && s.t > 0.25) add(s.p, 0);
  if (TR.beat === 'yard') {
    for (const o of G.props) if (o.alive && o.type === 'crate' && o.hits.length && t > 1.1 && G.foes.filter(e => e.alive && V.dist(e.p, o.p) < 8).length >= 2) add(o.hits[0].c, 1);
    for (const e of G.foes) if (e.alive && e.hits.length) add(e.hits[0].c, 2);
  } else if (TR.beat === 'square') {
    for (const e of G.foes) if (e.alive && e.hits.length) add(e.hits[0].c, e.type === 'gin' ? 1 : 2);
    for (const o of G.props) if (o.alive && o.type === 'gift' && o.hits.length) add(o.hits[0].c, 3);
  } else if (TR.beat === 'storm') {
    for (const e of G.foes) if (e.alive && e.hits.length) add(e.hits[0].c, 1);
    if (G.boss) for (const h of G.boss.hits) if (h.weak) add(h.c, 2);
  }
  L.sort((a, b) => a.pri - b.pri || Math.hypot(a.x - IN.ax, a.y - IN.ay) - Math.hypot(b.x - IN.ax, b.y - IN.ay));
  return L[0];
}
function trGunner(dt) {
  if (!TR.aim) return;
  const T = trPick(); if (!T) { IN.fire = false; return; }
  IN.ax = damp(IN.ax, T.x, 15, dt); IN.ay = damp(IN.ay, T.y, 15, dt);
  const close = Math.hypot(T.x - IN.ax, T.y - IN.ay) < 18;
  if (close && !IN.fire) IN.fireEdge = true; IN.fire = close;
}
// plays the reel; resolves when it ends
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), queue = TR_REEL.slice(); let last = t0;
    queue.shift().fn();
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const n = trNow(), s = n - t0; trGunner(Math.min(0.05, n - last)); last = n;
      while (queue.length && queue[0].at <= s) queue.shift().fn();
      if (s >= TR_LEN - TR_FADE_OUT && !TR.out) {
        TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1;
        if (AU.ctx) { const c = AU.ctx.currentTime; AU.master.gain.setValueAtTime(AU.master.gain.value, c); AU.master.gain.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
      }
      if (s >= TR_LEN) return done();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function setupTrailer() {
  startGame(); rnd = mulberry32(1207); G.god = true; IN.touch = false; document.body.classList.remove('touch');
  // no words but the title: call-outs and stage banners stay quiet, and one song runs under every cut
  // a canvas resize mid-recording stalls the tab capture: hold the resolution steady
  adaptRes = () => {};
  callout = () => {}; banner = () => {}; const playSong = music; music('boss'); music = () => {}; void playSong;
  for (const id of ['call', 'banner', 'perf']) $(id).style.display = 'none';
  document.body.style.cursor = 'none';
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  TR.veil = layer('opacity:0', 20);
  TR.text = layer('display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;transform:scale(.94);padding:0 4vw', 21);
  TR.black = layer('background:#000;opacity:1', 22);
  trClear(); G.s = ENCS[2].s - 0.5; G.encI = 2;
  if (PARAMS.get('dry') === '1') { audioUnlock(); window.trailerReady = true; trPlay().then(() => { window.trailerDone = { dry: true }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#1a0e08;background:#ffc23d;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); audioUnlock();
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers, through a limiter so nothing clips
    const c = AU.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();
    lift.gain.value = 1.5; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    AU.master.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const t0 = trNow();
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop());
      const name = `trailer_${innerWidth > innerHeight ? '16x9_1080p' : innerWidth < innerHeight ? 'vertical_1080' : 'square_1080'}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, secs: +(trNow() - t0).toFixed(2) };
    };
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    await frames(20);
    rec.start(); await frames(6);
    await trPlay();
    await frames(3); rec.stop();
  };
}
