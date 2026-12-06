// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9 s in real time, with its own
// sound, and records itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it). Never the payoff: no Christmas Star tile, no star on the tree, no lights.
//   1. mid game: a chain of merges along the top row up to the Ornament, whose baubles fly to the tree
//   2. late game: Stocking, Present, Reindeer, Santa Hat in four moves; the hat lands on the tree top under the
//      faint star outline (the tease)
//   3. the title over the dimmed, snowy scene
// &dry=1 plays the reel without recording (tools/trailer.mjs --stills screenshots it).
const TR = { veil: null, text: null };
// Each chain: the top row climbs one tier per move (Up merges the right column, then Left three times), small tiles
// below for a lived-in board. Spawns only land where they cannot break the chain.
const TR_BOARDS = {
  mid: { score: 1460, grid: [5, 4, 3, 2, 1, 2, 0, 2, 0, 1, 0, 1, 0, 0, 0, 0] },
  late: { score: 9836, grid: [9, 8, 7, 6, 2, 3, 1, 6, 1, 2, 0, 1, 0, 1, 0, 0] },
};
const TR_MOVES = ['up', 'left', 'left', 'left'];
const TR_REEL = [
  { at: 0, fn: () => trBoard('mid') },
  ...TR_MOVES.map((d, i) => ({ at: .45 + i * .5, fn: () => doMove(d) })),
  { at: 3.2, fn: () => trBoard('late') },
  ...TR_MOVES.map((d, i) => ({ at: 3.55 + i * .5, fn: () => doMove(d) })),
  { at: 6.4, fn: () => trTitle() },
  { at: 6.5, fn: () => { [0, 4, 7, 12].forEach((s, i) => bell(392 * 2 ** (s / 12), .08, i * .11, 2.4)); jingle(.06, .05, 6); jingle(.05, .5, 5); } },
];
const TR_LEN = 9.3, TR_FADE_IN = .3, TR_FADE_OUT = .45;

function trBoard(name) {
  const b = TR_BOARDS[name];
  setGrid(b.grid); G.score = b.score; G.best = Math.max(G.best, b.score);
  $('score').textContent = G.score; $('best').textContent = G.best;
  parts.length = rings.length = popups.length = 0; G.shake = G.flash = 0;
}
function trTitle() {
  TR.text.innerHTML = `<p class="day" style="margin:0 0 1.6vmin">Day 6</p><h1 style="margin:0;font-size:13vmin">Mergy Christmas</h1>`;
  TR.text.style.opacity = 1; TR.veil.style.transition = TR.text.style.transition = 'opacity .7s';
  TR.veil.style.background = 'radial-gradient(ellipse at 50% 50%, rgba(20,10,6,.74) 0%, rgba(10,5,3,.93) 75%)'; TR.veil.style.opacity = 1;
}
// plays the reel; resolves when it ends
function trPlay() {
  return new Promise(done => {
    const t0 = now(), queue = TR_REEL.slice();
    TR.veil.style.transition = `opacity ${TR_FADE_IN}s`; TR.veil.style.opacity = 0;
    const step = () => {
      const s = now() - t0;
      while (queue.length && queue[0].at <= s) queue.shift().fn();
      if (s >= TR_LEN - TR_FADE_OUT && !TR.out) { TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1; }
      if (s >= TR_LEN) return done();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
function setupTrailer() {
  for (const id of ['toast', 'mute', 'perf', 'card', 'over']) $(id).style.display = 'none';
  G.mode = 'play'; $('hud').classList.add('on'); $('hud').style.transition = 'none';
  G.rng = mulberry32(1225);
  const layer = css => { const e = document.createElement('div'); e.style.cssText = 'position:fixed;inset:0;pointer-events:none;' + css; document.body.append(e); return e; };
  TR.veil = layer('z-index:20;background:#000;opacity:1');
  TR.text = layer('z-index:21;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0');
  TR.text.className = 'card'; TR.text.style.background = 'none';
  TR.black = layer('z-index:22;background:#000;opacity:0');
  trBoard('mid');
  if (PARAMS.get('dry') === '1') { audioUnlock(); window.trailerReady = true; trPlay().then(() => { window.trailerDone = { dry: true }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:700 28px "Trebuchet MS",sans-serif;color:#1a0e08;background:#ffcf7a;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); document.body.style.cursor = 'none'; audioUnlock();
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers, through a limiter so nothing clips
    const c = AU.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();
    lift.gain.value = 1.5; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12;
    AU.master.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const t0 = now();
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop());
      const name = `trailer_${innerWidth > innerHeight ? '16x9_1080p' : 'square_1080'}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, secs: +(now() - t0).toFixed(2) };
    };
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    await frames(20);
    rec.start(); await frames(6);
    await trPlay();
    await frames(3); rec.stop();
  };
}
