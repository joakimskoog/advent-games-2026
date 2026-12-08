// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9 s in real time, with its own
// sound, and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). Every shot is the real battle sim running under its own rules; the
// script only sets the stage. Never the payoff: no collapse, no presents, no results.
//   1. the clash: Santa's army meets a frost wave mid-lane, a reindeer charges in
//   2. "call Santa": the sleigh crosses the sky, he drops onto the lane, HO HO HO, the sack swing
//   3. the push: troops pounding the cracked Frost Workshop while its three cannons fire back
//   4. the title over the lane: "Day 8 / Ho Ho Hold the Line"
// Each shot is staged with the screen black and a moment simulated off camera, so it opens mid-fight.
// &dry=1 plays the reel without recording (tools/trailer.mjs --stills screenshots it).
const TR = { veil: null, text: null, black: null, beat: '', out: false, keepFoe: 0 };
const TR_LEN = 9.1, TR_FADE_IN = 0.25, TR_FADE_OUT = 0.5;
const TR_REEL = [
  { at: 0, fn: () => trBeat('clash') },
  { at: 2.6, fn: () => trBeat('santa') },
  { at: 5.5, fn: () => trBeat('push') },
  { at: 7.1, fn: () => trTitle() },
];
const trNow = () => performance.now() / 1000;
// a fresh stage for each shot: no troops, shots, sparks or words left over, and Jack sends nothing of his own
function trClear() {
  G.units.length = 0; G.shots.length = 0; G.ev.length = 0; PARTS.length = 0; POPS.length = 0; G.sleighs.length = 0;
  for (const s of G.side) { s.hero = null; s.santa = 0; s.hp = BASE.hp; s.hitAt = -9; }
  Object.assign(G.ai, { nextWave: 1e9, defT: 1e9, guard: 0, queue: [], fury: false });
  TR.keepFoe = 0; CAM.vx = 0; CAM.shake = 0; G.flash = 0;
}
const trPut = (team, type, x, y) => { const u = spawn(team, type); u.x = x; u.y = y != null ? y : rr(0, FIELD.depth); return u; };
// simulate off camera (its events are dropped, so no sound or sparks from it)
function trPreroll(secs) { for (let i = 0; i < Math.round(secs * 60); i++) { stepBattle(STEP); G.ev.length = 0; } }
const trLook = x => { CAM.x = camClamp(x - R.Vw / 2); };
function trBeat(name) {
  trClear(); TR.beat = name;
  if (name === 'clash') {
    [['elf', 236, 2], ['elf', 246, 7], ['snowman', 214, 4], ['snowman', 200, 1], ['elf', 226, 5]].forEach(([t, x, y]) => trPut(0, t, x, y));
    const r = trPut(0, 'reindeer', 170, 6); r.charged = true;
    [['elf', 322, 3], ['reindeer', 336, 6], ['elf', 330, 1], ['snowman', 372, 4], ['snowman', 386, 8], ['elf', 350, 7]].forEach(([t, x, y]) => trPut(1, t, x, y));
    trPreroll(0.9); trLook(290);
  }
  if (name === 'santa') {
    [['elf', 150, 3], ['snowman', 128, 6], ['elf', 140, 8]].forEach(([t, x, y]) => trPut(0, t, x, y));
    [['elf', 214, 2], ['elf', 226, 7], ['reindeer', 240, 4], ['elf', 252, 5], ['snowman', 280, 1], ['snowman', 292, 8], ['elf', 266, 3]].forEach(([t, x, y]) => trPut(1, t, x, y));
    trPreroll(0.3);
    G.side[0].santa = SANTA.full; callSanta(0);
    trLook(G.side[0].hero.x + R.Vw * 0.06);
  }
  if (name === 'push') {
    const s1 = G.side[1]; s1.hp = 150; TR.keepFoe = 110;
    while (s1.cannons.length < CANNON.max) s1.cannons.push({ cd: 0.2 + s1.cannons.length * 0.35 });
    [['elf', 520, 2], ['reindeer', 512, 6], ['elf', 524, 8], ['snowman', 470, 4], ['snowman', 458, 1], ['elf', 506, 5], ['reindeer', 490, 3]].forEach(([t, x, y]) => trPut(0, t, x, y));
    trPut(1, 'elf', 532, 4);
    trPreroll(0.4); CAM.x = camClamp(FIELD.W);
  }
}
function trTitle() {
  TR.text.innerHTML = `<p class="day" style="margin:0 0 2.2vmin;font-size:4vmin;letter-spacing:.5em">Day 8</p>`
    + `<h1 style="margin:0;font-weight:900;font-size:13vmin;line-height:.95;color:#fff6e6;text-wrap:balance;max-width:92vw;text-shadow:0 .5vmin 0 #8e1c2b,0 1vmin 0 #1a1030,0 0 4vmin rgba(255,204,77,.45)">Ho Ho Hold the Line</h1>`;
  TR.text.style.transition = 'opacity .6s, transform 2s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'scale(1)';
  // the battle keeps going behind the words, soft and dark, so they read at a glance
  TR.veil.style.transition = 'opacity .6s'; TR.veil.style.backdropFilter = 'blur(5px) brightness(.7)';
  TR.veil.style.background = 'radial-gradient(ellipse at 50% 50%, rgba(10,8,40,.45) 0%, rgba(6,4,24,.85) 80%)'; TR.veil.style.opacity = 1;
  sfx('sleigh', 0); setTimeout(() => sfx('ready', 0), 350);
}
// plays the reel; resolves when it ends
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), queue = TR_REEL.slice();
    queue.shift().fn();
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const s = trNow() - t0;
      while (queue.length && queue[0].at <= s) queue.shift().fn();
      if (TR.keepFoe) G.side[1].hp = Math.max(G.side[1].hp, TR.keepFoe);   // cracked and shaking, but it doesn't fall on camera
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
  startGame(); rnd = mulberry32(808); G.god = true; G.noMap = true; IN.touch = false; document.body.classList.remove('touch');
  // no words but the title and the game's own pops: banners, tips and the HUD stay out of frame
  banner = () => {}; tip = () => {};
  for (const id of ['hud', 'tip', 'banner', 'perf']) $(id).style.display = 'none';
  R.baseH = 128; R.baseW = 140; resize();   // closer than the game: bigger pixels so the troops read in a 1080p frame
  layout = (orig => () => { orig(); LAY.gy = Math.round(R.Vh * (LAY.portrait ? 0.62 : 0.8)); LAY.hor = LAY.gy - 8; })(layout); layout();
  document.body.style.cursor = 'none';
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  TR.veil = layer('opacity:0', 20);
  TR.text = layer('display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;transform:scale(.94);padding:0 4vw', 21);
  TR.black = layer('background:#000;opacity:1', 22);
  trClear();
  if (PARAMS.get('dry') === '1') { audioUnlock(); window.trailerReady = true; trPlay().then(() => { window.trailerDone = { dry: true }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#1a1030;background:#ffcc4d;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); audioUnlock(); music(true);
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
