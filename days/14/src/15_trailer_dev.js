// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9.6 s in real time, with its own
// sound, and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). Everything on screen is the real game: a scripted walker sends the
// same stick a player would, and the game's own cameras frame it. The Silent Night music box plays under every cut.
//   0.0  the whole snow globe, turning; the camera sinks through the glass to the traveler lighting a lantern
//   3.3  gliding across the frozen pond, skates leaving their marks
//   5.0  in the armchair by the fire with a mug of cocoa
//   6.6  the lights: the eaves bulb by bulb, the windows, the friends at the porch; "Day 14 / Silent Light" rises
// Each shot is set up off camera with a short pre-roll, so it opens mid-action. &dry=1 plays it without recording
// (tools/trailer.mjs --stills screenshots it).
const TR = { text: null, veil: null, black: null, out: false, t0: 0 };
const TR_LEN = 9.6, TR_FADE_IN = .3, TR_FADE_OUT = .5, TR_MUSIC = .55;
const trNow = () => performance.now() / 1000;
// do what pressing the button would, at once
function trAct(id) { if (!storyAct(st, W, id)) return false; pl.lock = st.lockNext || STORY_T.lockShort; for (const e of st.events) onStory(e); st.events.length = 0; return true; }
// a clean stage for each shot
function trStage() {
  game.parts.length = 0; game.drive = null; game.shoot = null; game.pose = null; st.caption = ''; st.captionT = 0;
  B.prints.count = 0; game.prints = 0;
}
// walk the scene off camera for a moment (no sound), so a shot opens mid-action
function trSim(secs) {
  const on = Snd.on; Snd.on = false;
  for (let i = 0; i < Math.round(secs * 60); i++) {
    game.t += 1 / 60; playerUpdate(pl, W, game.drive ? game.drive(1 / 60) : { sx: 0, sy: 0 }, 1 / 60); pl.events.length = 0;
    skateMarks(); storyTick(st, W, pl, 1 / 60); st.events.length = 0;
  }
  Snd.on = on; placeCamera(1, true);
}
const TR_SHOTS = {
  // the whole globe, slowly turning, then down through the glass to the first lantern, which the traveler lights
  globe() {
    trStage(); const l = W.lanterns[0], a = PI * .75 - .6;
    devPlace(l.x + Math.sin(a) * 1.3, l.z - Math.cos(a) * 1.3, a + PI); game.cut = 0;
    overviewCamera(2.5); game.intro = { t: 0, hold: .5, dur: 2.5, from: { tx: cam.tx, tz: cam.tz, ty: cam.ty, yaw: cam.yaw, hh: cam.halfH }, chimed: false };
    game.drive = () => ({ sx: 0, sy: 0 });
    TR.at(2.35, () => trAct('lant0'));
  },
  // out on the ice, sliding left to right across the pond past the bauble
  skate() {
    trStage(); game.intro = null;
    // the longest line across the pond that runs roughly left to right on screen
    let best = null;
    for (let k = -6; k <= 6; k++) {
      const ang = Math.atan2(SCR_R[0], -SCR_R[1]) + k * .12, ux = Math.sin(ang), uz = -Math.cos(ang);
      let ok = true; for (let s = -5; s <= 4.5; s += .5) if (surfaceAt(W, POND.x + ux * s, POND.z + uz * s) !== 'ice') { ok = false; break; }
      if (ok && (!best || Math.abs(k) < Math.abs(best.k))) best = { k, ux, uz };
    }
    const { ux, uz } = best || { ux: SCR_R[0], uz: SCR_R[1] }, [sx, sy] = worldToStick(ux, uz), l = Math.hypot(sx, sy);
    devPlace(POND.x - ux * 5, POND.z - uz * 5, Math.atan2(ux, -uz));
    game.drive = () => ({ sx: sx / l, sy: sy / l });
    trSim(.7);
    const hh = cam.halfH * .6; game.shoot = () => { cam.halfH = hh; }; game.shoot(); placeCamera(1, true); game.shoot();   // closer: the skates and their marks
  },
  // the armchair by the fire, a mug of cocoa, the tree done up behind
  cocoa() {
    trStage();
    st.visited = true; st.fire = true; st.fireT = 9; Snd.fire = 1; st.tree = true; st.treeT = 9; st.box = false; st.wood = false;
    for (const k of ORN) { if (st.orn[k] !== 2) st.hungOrder.push(k); st.orn[k] = 2; } st.hangT = 9; st.kettle = 5; st.mug = true;
    const c = W.room.chair; devPlace(c.x + Math.sin(c.face) * .9, c.z - Math.cos(c.face) * .9, c.face); game.cut = 1;
    trAct('chair'); game.pose.t = .9; game.drive = () => ({ sx: 0, sy: 0 }); placeCamera(1, true);
    const f = W.room.fire, tx = lerp(c.x, f.x, .4), tz = lerp(c.z, f.z, .4), hh = cam.halfH * .62;
    game.shoot = dt => { cam.tx = tx; cam.tz = tz; cam.ty = CABIN.floor + .7; cam.halfH = hh * (1 - .04 * Math.min(1, game.pose ? game.pose.t / 3 : 1)); };   // close on the chair and the fire, easing in
  },
  // the lights: out on the porch as the eaves light up, the robin, the rabbit and the birds coming to watch
  lights() {
    trStage();
    st.lant.fill(true); st.cocoa = true; st.mug = false; st.sipping = false; st.lantT = 9;
    for (const k of ['robin', 'rabbit', 'birds']) st.moments[k] = true; st.seeds = 2; birdsArrive(); for (const b of game.birds) b.t = 9;
    const tr = W.inter.tree; devPlace(tr.x + 1, tr.z + .6, -PI / 2);
    trAct('tree');                                               // the switch: the payoff starts
    game.payT = 5.05; st.lightsT = game.payT; game.decoK = 99;
    devPlace(W.door.x, W.porch.z1 + 1.55, 0); game.walkPts = [[pl.x, pl.z]]; game.walkI = 0; game.cut = 0;
    payoffCamera(9);
  },
};
const TR_REEL = [[0, 'globe'], [3.3, 'skate'], [5.0, 'cocoa'], [6.6, 'lights']], TR_TITLE = 7.45;
function trTitle() {
  TR.text.innerHTML = `<p style="margin:0 0 1.2vmin;font-weight:700;font-size:min(3.6vmin,4.2vw);letter-spacing:.42em;padding-left:.42em;color:#ffcf7a;text-shadow:0 2px 0 #23193f">DAY 14</p>`
    + `<h1 style="margin:0;font:700 min(12vmin,13vw)/1 Georgia,'Times New Roman',serif;color:#fff7e8;text-wrap:balance;text-shadow:0 0 30px rgba(255,190,100,.6),0 .06em 0 #23193f">Silent Light</h1>`;
  TR.text.style.transition = 'opacity .6s, transform 1.6s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'none';
  TR.veil.style.transition = 'opacity .8s'; TR.veil.style.opacity = 1;
  if (Snd.on) Snd.starShine();
}
// plays the reel; resolves when it ends. window.trailerCuts logs when each beat happened (s)
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), queue = TR_REEL.slice(), cuts = window.trailerCuts = [], timers = [];
    TR.at = (s, f) => timers.push([trNow() - t0 + s, f]);
    let titled = false;
    const sum = () => ({ mode: game.mode, x: +pl.x.toFixed(1), z: +pl.z.toFixed(1), surface: pl.surface, speed: +pl.speed.toFixed(1), pose: game.pose ? game.pose.kind : '', lant: lantLit(st), skate: game.skateN, cam: +cam.halfH.toFixed(1) });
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
        if (Snd.ctx) { const c = Snd.ctx.currentTime; Snd.master.gain.setValueAtTime(Snd.master.gain.value, c); Snd.master.gain.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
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
  TR.veil = layer('left:0;right:0;top:0;height:46%;opacity:0;background:linear-gradient(rgba(10,12,36,.72),rgba(10,12,36,.35) 60%,rgba(10,12,36,0))', 20);
  TR.text = layer('left:0;right:0;top:7%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 4vw;opacity:0;transform:translateY(-2vmin) scale(.92);font-family:"Trebuchet MS",sans-serif', 21);
  TR.black = layer('inset:0;background:#000;opacity:1', 22);
  const begin = () => {
    game.noIntro = true; start(); game.trailerSong = true; Snd.songMix = 1; Snd.layer = 1; Snd.musicVol(TR_MUSIC, .05);
    for (const id of ['hud', 'toast', 'pad', 'prompt', 'caption', 'devhud']) { const e = $(id); if (e) e.style.display = 'none'; }
    return trPlay();
  };
  if (params.get('dry') === '1') { window.trailerReady = true; begin().then(() => { window.trailerDone = { dry: true, cuts: window.trailerCuts }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#23193f;background:#ffcf7a;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); Snd.unlock();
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
      const name = `silent-light_trailer_${innerWidth > innerHeight ? '16x9' : innerWidth < innerHeight ? 'vertical' : 'square'}_${settings.width}x${settings.height}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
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
