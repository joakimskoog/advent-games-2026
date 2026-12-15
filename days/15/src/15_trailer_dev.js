// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9.6 s in real time, with its own
// sound, and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). Everything on screen is the real game: a scripted skater sends the
// same stick a player would, and the game's own cameras frame it. The evening's music plays under every cut.
//   0.0  the whole valley: the pond in its ring of mountains, the fjord, the lighthouse's beams turning; easing in
//   2.5  racing across the pond, a double jump, the landing cracks the ice in a spray
//   4.5  down the channel, under the footbridge, the beam sweeping over, a hockey stop at the pressure ridge
//   6.4  the tree lighting: everyone round the island, the star, fireworks; "Day 15 / O Holy Ice" rises
// Each shot is set up off camera with a short pre-roll, so it opens mid-action. &dry=1 plays it without recording
// (tools/trailer.mjs --stills screenshots it).
const TR = { text: null, veil: null, black: null, out: false };
const TR_LEN = 9.6, TR_FADE_IN = .3, TR_FADE_OUT = .5, TR_MUSIC = .55;
const trNow = () => performance.now() / 1000;
// a clean stage for each shot
function trStage() {
  game.parts.length = 0; game.drive = null; game.shoot = null; game.auto = null; game.shake = 0;
  B.prints.count = 0; game.prints = 0; G.clearMarks(); oldCracks(); game.blades = [null, null];
}
// run the scene off camera for a moment (no sound), so a shot opens mid-action
function trSim(secs) {
  const on = Snd.on; Snd.on = false; const dt = 1 / 60;
  for (let i = 0; i < Math.round(secs * 60); i++) {
    game.t += dt; scene.t = game.t;
    const inp = game.drive ? game.drive(dt) : game.auto ? autoInput(game.auto, dt) : { sx: 0, sy: 0 };
    skaterUpdate(pl, W, inp, dt); for (const e of pl.events) onEvent(e);
    folkUpdate(dt); villageStep(dt); evUpdate(dt);
    bladeMarks(pl, game.blades, 1); flushMarks(); partsStep(dt);
  }
  Snd.on = on; placeCamera(1, true); if (game.shoot) game.shoot(0);
}
// a scripted stick: a fixed direction, the button held between two times (s into the drive)
function trDrive(sx, sy, jumpFrom = -1, jumpTo = -1, then) {
  let t = 0; return dt => { t += dt; if (then && t > then.at) return then.inp; return { sx, sy, jump: t > jumpFrom && t < jumpTo }; };
}
const TR_SHOTS = {
  // the whole valley from above, the autopilot skater going round, easing in toward the fjord
  over() {
    trStage(); devPlace(W.start.x, W.start.z, W.start.heading); game.auto = makeAuto(); trSim(2.5);
    overviewCamera(0); const hh = cam.halfH, t0 = trNow();
    game.shoot = () => { const k = sstep(0, 2.6, trNow() - t0); cam.tx = lerp(0, 2.2, k); cam.tz = lerp(0, 2.2, k); cam.ty = 0; cam.yaw = lerp(-.22, .04, k); cam.halfH = hh * lerp(1.04, .8, k); };
    game.shoot();
  },
  // across the pond, flat out, left to right on screen: a double, and the landing cracks the ice
  skate() {
    trStage(); const a = toW(-8.6, -5.3), [dx, dz] = stickToWorld(1, 0);
    devPlace(a.x, a.z, Math.atan2(dx, -dz)); pl.vx = dx * 5.8; pl.vz = dz * 5.8;
    game.drive = trDrive(1, .03, .45, 1.08); trSim(.45);
    game.shoot = () => { cam.halfH = Math.max(cam.halfH, 7.4); }; game.shoot();   // (a little wider: the tree and the crowd go by)
  },
  // down the channel, under the bridge, to a hockey stop in a spray by the boat and the ridge; the beam sweeping over
  channel() {
    trStage(); const s = 18.2, l = .9, x = (s + l) * SQ2, z = (s - l) * SQ2;
    devPlace(x, z, 3 * PI / 4); pl.vx = SQ2 * 6.2; pl.vz = SQ2 * 6.2;
    game.t += BEAM.period - (game.t % BEAM.period) + 5.9;   // (the beams swing toward the ridge as you come in)
    game.drive = trDrive(0, -1, -1, -1, { at: 1.35, inp: { sx: 0, sy: 1 } }); trSim(.2);
  },
  // the tree lighting: every favour done, everyone gathered round the island, the star, then fireworks
  lights() {
    trStage();
    const on = Snd.on; Snd.on = false;
    for (const f of EV.favs) f.st = 'done'; EV.lit = BANDS; EV.tier.fill(1); EV.tierT.fill(-1); EV.cur = null; EV.t = EV.T; EV.night = 1;
    folkGather(); for (const s of F.skaters) { s.p.x = s.slot.x; s.p.z = s.slot.z; s.p.vx = s.p.vz = 0; s.p.heading = faceTo(s.p.x, s.p.z, W.xmas.x, W.xmas.z); }
    const a = PI / 4 + .25, r = ISLE.r + 2.2; devPlace(ISLE.x + Math.cos(a) * r, ISLE.z + Math.sin(a) * r, faceTo(ISLE.x + Math.cos(a) * r, ISLE.z + Math.sin(a) * r, W.xmas.x, W.xmas.z));
    EV.phase = 'count'; EV.pt = 0; EV.cnt = 3; EV.camK = 1;
    Snd.on = on; trSim(.7); EV.pt = 3.45;   // the star in a moment
    TR.at(.45, () => {   // the fireworks start at once (the first two a little way up already)
      EV.pt = 1.65; EV.fwT = .7;
      [[-7, 4.2, 6.2], [6.5, 3.4, 7.4], [-3, 5, 8.6], [8, 2.6, 9], [-8.5, 3, 9.6]].forEach(([o, y, vy]) => {   // either side of the tree, bursting one after another
        launch(); const q = EV.rockets[EV.rockets.length - 1]; q.x = W.xmas.x - SQ2 * 3 + SCR_R[0] * o; q.z = W.xmas.z - SQ2 * 3 + SCR_R[1] * o; q.y = ICE.y + y; q.vy = vy; q.vx = q.vz = 0; });
    });
  },
};
const TR_REEL = [[0, 'over'], [2.5, 'skate'], [4.5, 'channel'], [6.4, 'lights']], TR_TITLE = 7.05;
function trTitle() {
  TR.text.innerHTML = `<p style="margin:0 0 1.2vmin;font-weight:700;font-size:min(3.6vmin,4.2vw);letter-spacing:.42em;padding-left:.42em;color:#ffcf7a;text-shadow:0 2px 0 #23193f">DAY 15</p>`
    + `<h1 style="margin:0;font:700 min(12vmin,13vw)/1 Georgia,'Times New Roman',serif;color:#fff7e8;text-wrap:balance;text-shadow:0 0 30px rgba(255,190,100,.6),0 .06em 0 #23193f">O Holy Ice</h1>`;
  TR.text.style.transition = 'opacity .6s, transform 1.6s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'none';
  TR.veil.style.transition = 'opacity .8s'; TR.veil.style.opacity = 1;
}
// plays the reel; resolves when it ends. window.trailerCuts logs when each beat happened (s)
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), queue = TR_REEL.slice(), cuts = window.trailerCuts = [], timers = [];
    TR.at = (s, f) => timers.push([trNow() - t0 + s, f]);
    let titled = false;
    const sum = () => ({ x: +pl.x.toFixed(1), z: +pl.z.toFixed(1), surface: pl.surface, speed: +pl.speed.toFixed(1), air: pl.air, ev: EV.phase, cam: +cam.halfH.toFixed(1) });
    const cut = () => { if (cuts.length) cuts[cuts.length - 1].push(sum()); const [, name] = queue.shift(); TR_SHOTS[name](); cuts.push([name, +(trNow() - t0).toFixed(2)]); };
    cut();
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const s = trNow() - t0;
      while (queue.length && queue[0][0] <= s) cut();
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i][0] <= s) { const [, f] = timers.splice(i, 1)[0]; f(); }
      if (!titled && s >= TR_TITLE) { titled = true; trTitle(); cuts.push(['title', +s.toFixed(2)]); }
      if (s >= TR_LEN - TR_FADE_OUT && !TR.out) {
        TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1;
        if (Snd.ctx) { const c = Snd.ctx.currentTime; Snd.master.gain.cancelScheduledValues(c); Snd.master.gain.setValueAtTime(Snd.master.gain.value, c); Snd.master.gain.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
      }
      if (s >= TR_LEN) { cuts.push(['end', +s.toFixed(2), sum()]); return done(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function setupTrailer() {
  IN.touch = false; document.body.classList.remove('touch'); document.body.style.cursor = 'none';
  $('card').style.display = 'none';     // the start card fades on its own clock: take it away before the take
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  // a soft dark sky behind the title, so it reads at a glance
  TR.veil = layer('left:0;right:0;top:0;height:46%;opacity:0;background:linear-gradient(rgba(10,12,36,.72),rgba(10,12,36,.35) 60%,rgba(10,12,36,0))', 60);
  TR.text = layer('left:0;right:0;top:7%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 4vw;opacity:0;transform:translateY(-2vmin) scale(.92);font-family:"Trebuchet MS",sans-serif', 61);
  TR.black = layer('inset:0;background:#000;opacity:1', 62);
  const style = document.createElement('style'); style.textContent = '#hud,#toast,#ev,#pad,#stickHint,#hint,#end,#devhud,#pause{display:none!important}'; document.head.append(style);
  const begin = () => {
    start(); EV.t = 150; game.trailer = true; Snd.musicVol(TR_MUSIC, .05);
    return trPlay();
  };
  if (params.get('dry') === '1') { window.trailerReady = true; begin().then(() => { window.trailerDone = { dry: true, cuts: window.trailerCuts }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:63;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#23193f;background:#ffcf7a;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async e => {
    e.stopPropagation(); btn.remove(); Snd.unlock();
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers, through a limiter so nothing clips
    const c = Snd.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();
    lift.gain.value = 1.6; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12;
    Snd.master.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const t0 = trNow();
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop());
      const name = `o-holy-ice_trailer_${innerWidth > innerHeight ? '16x9' : innerWidth < innerHeight ? 'vertical' : 'square'}_${settings.width}x${settings.height}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, secs: +(trNow() - t0).toFixed(2), cuts: window.trailerCuts };
    };
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    await frames(20);
    rec.start(); await frames(6);
    await begin();
    await frames(3); rec.stop();
  };
}
