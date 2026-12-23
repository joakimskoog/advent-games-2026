// Dev only: staged moments for the cover (tools/cover.mjs) and the trailer (dev.html?trailer=1, tools/trailer.mjs).
const TR = { cam: null, cuts: [] };
// the night n houses in, with the sky at sky seconds, everything already standing (nothing pops up or fades in)
function trStage(lit, sky) {
  startGame(); const N = G.N; R.pop = 99; G.hintT = 0; hint('');
  for (const i of lit) { N.done[i] = true; N.count++; G.pu[i] = 9; G.lit[i] = LIT[i] = PU[i] = POOL[i] = 1; ALIVE.T[i] = 9; ALIVE.said[i] = true; }
  N.t = N.sky = sky; G.k = G.kShow = sky / TUNE.DAWN; G.S = stormAt(sky); G.A = auroraAt(sky); G.W = N.count / HOUSES.length;
  for (let j = 0; j < 6; j++) LIT[14 + j] = N.count >= (j + 1) * 2 ? 1 : 0;
  return N;
}
// the ending, with the lanterns already lan seconds into their rise
function trFinale(lan) {
  const N = trStage(HOUSES.map(H => H.i), 112); G.N.over = 'win'; G.mode = 'end'; G.end0 = G.kShow = G.k = 1; G.endT = 2; ALIVE.lan = lan; ALIVE.glow = 1;
  document.body.classList.remove('play'); document.body.classList.add('end'); return N;
}
{ const cam0 = camera; camera = function (dt) { if (TR.cam) TR.cam(dt); else cam0(dt); }; }
// look from eye to at; the sleigh is drawn at p
function trLook(eye, at, fov, fly) { G.cut = true; if (G.mode === 'end') G.endT = 3; if (fly) G.fly = fly; const fw = V.norm(V.sub(at, eye)), rt = V.norm(V.cross(fw, [0, 1, 0])); setCamera(eye, fw, V.cross(rt, fw), fov * DEG); return [fw, rt, V.cross(rt, fw)]; }
// a spot in the picture: x right and y up as parts of half the picture (-1..1), d metres away
function trSpot(eye, B, fov, x, y, d) { const h = Math.tan(fov * DEG / 2) * d; return V.mad(V.mad(V.mad(eye, B[0], d), B[1], x * h * R.aspect), B[2], y * h); }
// big lanterns close to the eye: [x, y, metres away, size]
function trNear(eye, B, fov, L) { for (const [x, y, d, s] of L) { const p = trSpot(eye, B, fov, x, y + Math.sin(G.t * .6 + d) * .02, d); M4.trs(_T, p[0], p[1], p[2], d, 0, Math.sin(G.t + d) * .08, s); putMesh(R.dyn, M.lantern, _T); spr([p[0], p[1] + .7 * s, p[2]], 3.2 * s, .5, .22, .06, 0, 10); } }
{ const lan0 = lanterns; lanterns = function (dt) { lan0(dt); if (TR.near) TR.near(); }; }
// ---- the cover: Santa under the moon, the lanterns rising round him
function trCover() {
  const eye = [36, 40, -175], fov = 54; trFinale(20); let B;
  TR.cam = () => { B = trLook(eye, [-20, 46, 20], fov); G.fly = { p: trSpot(eye, B, fov, .10, .20, 42), h: Math.atan2(B[1][0], B[1][2]) - .42, pitch: .17, bank: -.1 }; };
  TR.near = () => trNear(eye, B, fov, [[.80, -.12, 24, 1.25], [-.58, .66, 26, 1.2], [.62, .80, 34, 1.2], [-.86, .10, 30, 1.1]]);
}
// ---- the trailer: 9.6 s in real time, with the game's own sound. Everything is the real game: a test pilot steers with
// the same stick and drop button as a player. The HUD is hidden; the carol plays with every layer in.
//   0.0  a calm night: down over the fjord, a present into a chimney, the family comes out
//   2.7  the northern lights and the whale
//   4.5  the snowstorm: another chimney
//   6.4  the lanterns: Santa crosses the moon, "Day 24 / Merry Christmas"
const TR_LEN = 9.8, TR_TITLE = 7.0, TR_IN = .35, TR_OUT = .55, trNow = () => performance.now() / 1000;
function trFly(lit, sky, p, h, pitch, target) { const N = trStage(lit, sky); TR.cam = null; Object.assign(N, { p, h, pitch, v: 27, target }); G.bot = newBot('good', 5); G.cam = { h, p: pitch, d: 1.05, r: 0, f: .4 }; return N; }
const TR_REEL = [
  [0, () => trFly([4, 5, 9, 11], 6, [14.5, 25, -107], -.26, -.14, 1)],
  [2.7, () => { const N = trFly([0, 1, 2, 3, 4], 45, [150, 15, -78], .1, 0, 7); G.bot = newBot('idle', 5); const h = N.h, d = 74; ALIVE.whale = { x: N.p[0] + Math.sin(h) * d, z: N.p[2] + Math.cos(h) * d, h: h - 1.25, t: .75, s: 0 }; ALIVE.whaleN = 1; SFX.whale(); }],
  [4.5, () => { trFly([0, 1, 2, 3, 4, 5, 9, 10], 86, [67.5, 23, -172], -.22, -.12, 12); ALIVE.eyeT = 0; }],
  [6.4, () => { trFinale(15); SFX.lanterns(); const t0 = trNow(), port = R.aspect < .8, sq = R.aspect < 1.3, fov = port ? 66 : sq ? 60 : 52; let B, eye;
    TR.cam = () => { const t = trNow() - t0; eye = [36 - t * 1.6, 40 + t * .7, -175]; B = trLook(eye, [-20, port ? 50 : sq ? 66 : 74, 20], fov); G.fly = { p: trSpot(eye, B, fov, (port ? -1.0 : -.75) + t * (port ? .36 : .27), (port ? -.02 : -.24) + t * .03, port ? 50 : 44), h: Math.atan2(B[1][0], B[1][2]) - .2, pitch: .1, bank: Math.sin(t) * .08 }; };
    TR.near = () => { const u = (trNow() - t0) * .05; trNear(eye, B, fov, [[.88, -.5 + u, 26, 1.1], [-.9, -.3 + u, 28, 1.1], [-.7, -.95 + u, 24, 1.1], [.6, -1.0 + u, 26, 1]]); }; }],
];
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), queue = TR_REEL.slice(), cuts = window.trailerCuts = []; let titled = false, out = false;
    const cut = () => { TR.near = null; $('pop').className = ''; $('pop').innerHTML = ''; queue.shift()[1](); if (AU.ctx) { MUS.count = HOUSES.length; MUS.lay.fill(1); } cuts.push(['cut', +(trNow() - t0).toFixed(2)]); };
    // the carol keeps going across the cuts: only the first shot starts it
    const music0 = music; let first = true; music = (on, bpm) => { if (first) { first = false; music0(on, bpm); } };
    cut(); TR.black.style.transition = `opacity ${TR_IN}s`; TR.black.style.opacity = 0;
    const ev0 = events; events = N => { for (const e of N.ev) if (e.k !== 'act') cuts.push([e.k, +(trNow() - t0).toFixed(2)]); if (N.ev.some(e => e.k === 'deliver')) G.bot = newBot('idle', 5); N.ev = N.ev.filter(e => e.k !== 'act'); ev0(N); };
    const tick = () => {
      const s = trNow() - t0; while (queue.length && queue[0][0] <= s) cut();
      MUS.count = HOUSES.length;
      if (!titled && s >= TR_TITLE) { titled = true; TR.text.style.transition = 'opacity .9s, transform 2s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'none'; cuts.push(['title', +s.toFixed(2)]); }
      if (!out && s >= TR_LEN - TR_OUT) { out = true; TR.black.style.transition = `opacity ${TR_OUT}s`; TR.black.style.opacity = 1; if (AU.ctx) { const c = AU.ctx.currentTime, g = AU.master.gain; g.cancelScheduledValues(c); g.setValueAtTime(g.value, c); g.linearRampToValueAtTime(0, c + TR_OUT); } }
      if (s >= TR_LEN) { cuts.push(['end', +s.toFixed(2)]); return done(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function setupTrailer() {
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  TR.text = layer(`left:0;right:0;top:${innerHeight > innerWidth ? 7 : 4}%;text-align:center;padding:0 5vw;opacity:0;transform:translateY(-2vmin) scale(.95)`, 61);
  TR.text.innerHTML = `<p style="margin:0 0 1vmin;font-size:min(4.6vmin,5.6vw);letter-spacing:.34em;padding-left:.34em;color:#ffd98a;text-shadow:0 0 18px rgba(4,8,30,.9),0 2px 8px rgba(4,8,30,.8)">DAY 24</p>`
    + `<h1 style="margin:0;font-weight:500;font-size:${innerHeight > innerWidth ? '15vw' : 'min(16vmin,11.8vw)'};line-height:.98;color:#fff6e4;text-wrap:balance;text-shadow:0 0 44px rgba(255,190,100,.65),0 3px 18px rgba(4,8,30,.85)">Merry Christmas</h1>`;
  TR.black = layer('inset:0;background:#000;opacity:1', 62);
  const st = document.createElement('style'); st.textContent = '#hud,#hint,#arrow,#touch,#mute,.cardx{display:none!important}body.end #pop{display:none}'; document.head.append(st); document.body.style.cursor = 'none';
  pace.tick = () => {};                                                     // full sharpness throughout
  if (PARAMS.get('dry') === '1') { window.trailerReady = true; trPlay().then(() => { window.trailerDone = { dry: true, cuts: window.trailerCuts }; }); return; }
  const btn = document.createElement('button'); btn.textContent = 'Record trailer'; btn.className = 'big'; btn.style.cssText = 'position:fixed;z-index:63;left:50%;top:50%;transform:translate(-50%,-50%)'; document.body.append(btn);
  btn.onclick = async e => {
    e.stopPropagation(); btn.remove(); audioUnlock();
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    const c = AU.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();      // the mix a little louder, through a limiter
    lift.gain.value = 1.5; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; AU.master.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]), type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 14e6, audioBitsPerSecond: 192e3 }), chunks = []; rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data); const t0 = trNow();
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop()); const name = `merry-christmas_trailer_${innerWidth > innerHeight ? '16x9' : innerWidth < innerHeight ? 'vertical' : 'square'}_${settings.width}x${settings.height}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = name; a.click(); window.trailerDone = { name, type, settings, secs: +(trNow() - t0).toFixed(2), cuts: window.trailerCuts };
    };
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    await frames(20); rec.start(); await frames(6); await trPlay(); await frames(3); rec.stop();
  };
}
{ const hook0 = window.devHook; window.devHook = () => { hook0(); if (PARAMS.get('trailer') === '1') setupTrailer(); }; }
