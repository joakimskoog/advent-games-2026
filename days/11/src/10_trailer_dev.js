// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9.4 s in real time, with its own
// sound, and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). Everything on screen is the real game. The script picks the moment
// (round 12, eleven strands lit), plays the tree's flashes and the presses quicker than a person would, plays
// O Tannenbaum a little quicker, and puts the title in the clear space once the tree starts to light.
//   0.0  fade in from black as the tree flashes the last lights of round 12 ("Watch")
//   ~0.9 "Your turn": all twelve lights repeated in a quick run, each with its note and sparkles
//   ~2.8 the twelfth strand lights and the payoff starts; the title card "Day 11 / Fir-get Me Not" rises
//   ~3.3 O Tannenbaum: the strands flare, the cottage windows light house by house
//   ~8.1 the star bursts alight on the downbeat; a moment on the lit tree, then fade to black (picture and sound)
// &dry=1 plays the reel without recording (tools/trailer.mjs --stills screenshots it).
const TR = { veil: null, text: null, black: null, out: false };
const TR_FADE_IN = 0.3, TR_FADE_OUT = 0.5, TR_HOLD = 0.75, TR_TITLE_AFTER = 0.35, TR_MAX = 12;
const TR_SEED = 11, TR_SHOW = { on: 0.13, gap: 0.055, lead: 0 }, TR_TAIL = 3, TR_PRESS = 0.14, TR_BPM = 164;
const trNow = () => performance.now() / 1000;
// round 12 with eleven strands lit, the tree part-way through playing it
function trBoard() {
  S.seed = TR_SEED; jumpTo(GOAL); G.q = [];
  beginShow();
  const Q = G.seq, skip = Q.n - TR_TAIL, step = TR_SHOW.on + TR_SHOW.gap;
  Q.tm = { ...TR_SHOW }; Q.i = skip; Q.t = skip * step - TR_FADE_IN; G.played = S.seq.slice(0, skip);
  setStatus('watch', 'Watch');
  POPS.length = 0; PARTS.length = 0;
}
// where the title goes: the sky above the star when there is room for it (square, vertical), else beside the tree
// (16:9, where the results card goes too). One line or two, whichever sets it bigger.
function trTitle() {
  const sky = { x: LAY.safe.l + 4, y: LAY.safe.t + 4, w: LAY.safe.r - LAY.safe.l - 8, h: LAY.tree[1] + TREE.star[1] - 24 - LAY.safe.t - 4 };
  const side = { x: LAY.tree[0] + 64, y: LAY.oy + 8, w: LAY.safe.r - 6 - LAY.tree[0] - 64, h: LAY.hor - LAY.oy - 6 };
  let best = null;
  for (const q of LAY.portrait ? [sky] : [sky, side]) for (const two of [false, true]) {
    if (q.w <= 0 || q.h <= 0) continue;
    const f = Math.min(q.w * R.px / (two ? 4.3 : 7.6), q.h * R.px / (two ? 2.9 : 1.85));
    if (!best || f > best.f) best = { q, two, f };
  }
  const { q, two } = best, f = Math.min(best.f, 150), [x, y] = toCss(q.x, q.y), w = q.w * R.px, h = q.h * R.px;
  Object.assign(TR.text.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: f * 0.3 + 'px' });
  TR.text.innerHTML = `<p style="margin:0 0 ${f * 0.16}px;font-weight:800;font-size:${f * 0.3}px;letter-spacing:.4em;padding-left:.4em;color:#ffcc4d">DAY 11</p>`
    + `<h1 style="margin:0;font-weight:900;font-size:${f}px;line-height:.98;color:#fff4dc;letter-spacing:.01em;white-space:nowrap;text-shadow:0 ${f * 0.045}px 0 #8e1c2b,0 ${f * 0.09}px 0 #140c24,0 0 ${f * 0.4}px rgba(255,204,77,.45)">Fir-get${two ? '<br>' : ' '}Me Not</h1>`;
  TR.text.style.transition = 'opacity .5s, transform 1.4s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'scale(1)';
  $('status').style.transition = 'opacity .3s'; $('status').style.opacity = 0;
  sfx('sparkle', 0);
}
// plays the reel; resolves when it ends. window.trailerCuts logs when each beat of it happened (s)
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), cuts = window.trailerCuts = [['watch', 0]];
    let turnT = 0, next = 0, winT = 0, titled = false, starT = 0, end = TR_MAX;
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const s = trNow() - t0;
      if (!turnT && S.phase === 'input') { turnT = s; next = s + 0.12; cuts.push(['turn', +s.toFixed(2)]); }
      // the player: every light in order, quick and sure, each held a moment like a tap
      if (turnT && S.phase === 'input' && s >= next) {
        const b = S.seq[S.step]; next += TR_PRESS;
        if (pressBulb(b)) { BL[b].hold++; later(0.09, () => { BL[b].hold = Math.max(0, BL[b].hold - 1); }); }
      }
      if (!winT && G.pay) { winT = s; cuts.push(['win', +s.toFixed(2)]); }
      if (winT && !titled && s >= winT + TR_TITLE_AFTER) { titled = true; trTitle(); cuts.push(['title', +s.toFixed(2)]); }
      if (!starT && G.pay && G.pay.star) { starT = s; end = s + TR_HOLD + TR_FADE_OUT; cuts.push(['star', +s.toFixed(2)]); }
      if (s >= end - TR_FADE_OUT && !TR.out) {
        TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1;
        if (AU.ctx) { const c = AU.ctx.currentTime; AU.master.gain.setValueAtTime(AU.master.gain.value, c); AU.master.gain.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
      }
      if (s >= end) { cuts.push(['end', +s.toFixed(2)]); return done(); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
function setupTrailer() {
  IN.touch = false;
  OT_BPM = TR_BPM; Object.assign(PAY, { chase: 1, dimAt: 0.35, lead: 0.5 });
  showResults = () => {};   // the reel ends on the lit tree, before the results card
  startGame(); G.showKeys = false; trBoard();
  for (const id of ['hud', 'card', 'res', 'perf']) $(id).style.display = 'none';
  document.body.style.cursor = 'none'; $('gl').style.cursor = 'none';
  const layer = (css, z) => { const e = document.createElement('div'); e.style.cssText = `position:fixed;pointer-events:none;z-index:${z};` + css; document.body.append(e); return e; };
  TR.text = layer('box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;transform:scale(.9);'
    + 'font-family:"Trebuchet MS",sans-serif;background:rgba(20,12,36,.78);box-shadow:0 0 0 .5vmin #140c24,0 0 0 1vmin rgba(255,204,77,.55),0 1.5vmin 6vmin rgba(0,0,0,.5);backdrop-filter:blur(3px)', 21);
  TR.black = layer('inset:0;background:#000;opacity:1', 22);
  // hold the scene still (and black) until the reel starts
  const hold = G.fast; G.fast = 0;
  const start = () => { G.fast = hold; return trPlay(); };
  if (PARAMS.get('dry') === '1') { audioUnlock(); window.trailerReady = true; start().then(() => { window.trailerDone = { dry: true }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#1a1030;background:#ffcc4d;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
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
      const name = `fir-get-me-not_trailer_${innerWidth > innerHeight ? '16x9' : innerWidth < innerHeight ? 'vertical' : 'square'}_${settings.width}x${settings.height}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, secs: +(trNow() - t0).toFixed(2), cuts: window.trailerCuts };
    };
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    await frames(20);
    rec.start(); await frames(6);
    await start();
    await frames(3); rec.stop();
  };
}
