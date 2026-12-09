// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9.4 s in real time, with its own
// sound, and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). Every shot is the real ride: physics, the bot, the landing judge and
// the trick names run under their own rules; the script only picks the kicker, the trick and the camera.
// Never the payoff: no Big One, no fireworks, no results.
//   1. Kicker Garden, side on: Santa pops a backflip and stomps it
//   2. Pine Glade, the game's chase camera: a 720 between the trees
//   3. The Chute, from behind his shoulder looking down the run: a spin and a backflip in one air
//   4. the title over his ride-out: "Day 9 / Deck the Hills"
// Each shot starts with a stretch ridden off camera (no sound, tracks or sparks from it), so it opens just before a lip,
// and cuts a moment after the landing, with the game's trick call on screen; the title follows the last landing.
// So the length follows the ride: about 9.5 s.
// &dry=1 plays the reel without recording (tools/trailer.mjs --stills screenshots it).
const TR = { veil: null, text: null, black: null, cam: {}, out: false };
const TR_TITLE = 2.0, TR_FADE_IN = 0.25, TR_FADE_OUT = 0.5, TR_MAX = 12;
// each shot: the kicker (by its lip z), where the ride starts and how fast, how far before the lip the shot opens (m),
// how long it holds after the landing (s), the bot's trick, and the camera (null: the game's own chase camera)
const TR_SHOTS = [
  { name: 'flip', z: 578, from: 548, v: 15, lead: 4, hold: 0.45, skill: { max: 0, fmax: 1, flipP: 1, fdir: 1 }, cam: { side: 4.6, along: -0.8, up: 1.0, rise: 0.4, ahead: 1.0, lookUp: 0.6 } },
  { name: 'glade', z: 1035, from: 1005, v: 16, lead: 2, hold: 0.45, skill: { max: 4, fmax: 0, dir: -1 }, cam: null },
  { name: 'combo', z: 1345, from: 1312, v: 16, lead: 2, hold: 0.5, skill: { max: 3, fmax: 1, bothP: 1, fdir: 1, dir: 1 }, cam: { side: 5.5, along: -2.5, up: 1.6, rise: 0.35, ahead: 2, lookUp: 0.8 } },
];
const trNow = () => performance.now() / 1000;
// a tracking camera beside the rider, on the side he faces (his toe side, which is also the flip's axis): it glides
// along at a height above the snow and only partly rises with him, so the air reads
function trSideCam(o) {
  return (P, d) => {
    const c = TR.cam, now = trNow(), dt = Math.min(0.05, c.t ? now - c.t : 0); c.t = now;
    const toe = [-d[2], 0, d[0]], gy = groundH(P.p[0], P.p[2]);
    c.gy = c.gy == null ? gy : damp(c.gy, gy, 4, dt);
    const y = c.gy + (P.p[1] - c.gy) * o.rise + o.up;
    const eyeT = [P.p[0] + toe[0] * o.side + d[0] * o.along, y, P.p[2] + toe[2] * o.side + d[2] * o.along];
    const lookT = [P.p[0] + d[0] * o.ahead, P.p[1] + o.lookUp, P.p[2] + d[2] * o.ahead];
    c.eye = c.eye ? V.lerp(c.eye, eyeT, 1 - Math.exp(-6 * dt)) : eyeT; c.look = c.look ? V.lerp(c.look, lookT, 1 - Math.exp(-10 * dt)) : lookT;
    c.eye[1] = Math.max(c.eye[1], groundH(c.eye[0], c.eye[2]) + 0.8);
    return { eye: c.eye, look: c.look };
  };
}
function trShot(s) {
  const k = KICKERS.find(q => q.z === s.z);
  startAt(s.from, k.u, s.v);
  const b = IN.bot = newBot('good', 9); b.skill = { ...SKILLS.good, flipP: 0, bothP: 0, safety: 0.06, ...s.skill };
  // off camera: ride on to just before the ramp
  const P = G.P, dt = PHYS.dt;
  for (let i = 0; i < 900 && P.p[2] < k.z - s.lead; i++) { botThink(P, b, dt); riderStep(P, { steer: b.steer, flip: b.flip, jump: b.jump }, dt); b.was = b.jump; }
  P.events.length = 0; FX.parts.length = 0; FX.trail.length = 0; G.sec = sectionAt(P.p[2]).id;
  // a hard cut: the last shot's trick call goes at once, not with its fade
  for (const id of ['trick', 'burst']) { const e = $(id); e.style.transition = 'none'; e.classList.remove('on', 'pop'); void e.offsetWidth; e.style.transition = ''; }
  G.cam = null; TR.cam = {}; G.camFix = s.cam ? trSideCam(s.cam) : null;
}
function trTitle() {
  for (const id of ['trick', 'burst']) $(id).style.visibility = 'hidden';
  const port = innerHeight > innerWidth * 1.2;   // stories: the title on two big lines
  TR.text.innerHTML = `<p class="day" style="margin:0 0 2.8vmin;font-size:5.2vmin">Day 9</p>`
    + `<h1 style="margin:0;font-weight:800;font-style:italic;font-size:${port ? '19vw' : '14vmin'};line-height:.95;color:#fff;text-wrap:balance;max-width:92vw;transform:rotate(-3deg);text-shadow:0 .7vmin 0 #ff3d8b,0 1.4vmin 0 #1a1430,0 0 5vmin rgba(255,255,255,.35)">Deck the Hills</h1>`;
  TR.text.style.transition = 'opacity .6s, transform 2s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'scale(1)';
  // the ride goes on behind the words, soft and dark, so they read at a glance
  TR.veil.style.transition = 'opacity .6s'; TR.veil.style.backdropFilter = 'blur(5px) brightness(.75)';
  TR.veil.style.background = 'radial-gradient(ellipse at 50% 50%, rgba(26,20,48,.35) 0%, rgba(14,10,36,.8) 80%)'; TR.veil.style.opacity = 1;
  SFX.start(); setTimeout(() => SFX.perfect(), 260);
}
// plays the reel; resolves when it ends. window.trailerCuts logs when each shot and the title began (s)
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), cuts = window.trailerCuts = [];
    let i = 0, landT = 0, end = TR_MAX;
    const next = s => {
      if (i < TR_SHOTS.length) { trShot(TR_SHOTS[i]); cuts.push([TR_SHOTS[i].name, +s.toFixed(2)]); landT = 0; }
      else { trTitle(); cuts.push(['title', +s.toFixed(2)]); end = s + TR_TITLE; }
    };
    next(0);
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const s = trNow() - t0, P = G.P;
      if (i < TR_SHOTS.length) {
        if (!landT && P.lastLand && P.ground) landT = s;
        if (landT && s - landT >= TR_SHOTS[i].hold) { i++; next(s); }
      }
      if (s >= end - TR_FADE_OUT && !TR.out) {
        TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1;
        if (AU.ctx) { const c = AU.ctx.currentTime; AU.master.gain.setValueAtTime(AU.master.gain.value, c); AU.master.gain.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
      }
      if (s >= end) return done();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function setupTrailer() {
  rnd = mulberry32(909); IN.touch = false;
  startGame(); document.body.className = 'play';
  // no words but the title and the game's own trick calls: banners, call-outs and the HUD stay out of frame
  banner = () => {}; callout = () => {};
  callTrick = (orig => (name, ...a) => { if (name !== 'Perfect Pop') orig(name, ...a); })(callTrick);   // its chime stays
  adaptRes = () => {};   // a capture can slow a frame now and then: never drop the resolution for it
  for (const id of ['hud', 'call', 'banner', 'charge', 'touch', 'perf', 'card', 'res']) $(id).style.display = 'none';
  document.body.style.cursor = 'none';
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  TR.veil = layer('opacity:0', 20);
  TR.text = layer('display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;transform:scale(.94);padding:0 4vw', 21);
  TR.black = layer('background:#000;opacity:1', 22);
  trShot(TR_SHOTS[0]);
  if (PARAMS.get('dry') === '1') { audioUnlock(); window.trailerReady = true; MUS.name = ''; music('ride'); trPlay().then(() => { window.trailerDone = { dry: true }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#1a1430;background:#ffd23d;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); audioUnlock(); MUS.name = ''; music('ride');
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
