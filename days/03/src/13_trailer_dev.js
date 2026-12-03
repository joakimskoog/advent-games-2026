// =====================================================================================
//  Dev only: the trailer (dev.html?trailer=1). The game plays a scripted ~10 s reel in
//  real time with its own sound, and records itself: tab capture for the picture (canvas
//  and the HTML on top), the game's audio graph for the sound, MediaRecorder for the file.
//  Santa stays off screen on the pages; he only shows tiny in the framed night ending.
// =====================================================================================
function setupTrailer() {
  const veil = document.createElement('div'), btn = document.createElement('button');
  veil.style.cssText = 'position:fixed;inset:0;z-index:20;background:#000;opacity:1;pointer-events:none';
  btn.textContent = '● Record trailer';
  btn.style.cssText = 'position:fixed;z-index:21;left:50%;top:50%;transform:translate(-50%,-50%);font:600 italic 28px Georgia,serif;color:#fbf6ea;background:#a8483a;border:0;border-radius:999px;padding:.4em 1.2em;cursor:pointer';
  document.body.append(veil, btn);
  $('toast').style.display = 'none'; $('card').classList.add('hide');
  const noop = () => {}, real = { whistle: Snd.whistle, hoho: Snd.hoho, musicBox: Snd.musicBox };
  const mute = on => { for (const k of ['whistle', 'hoho']) Snd[k] = on ? noop : real[k]; }, seen = new Set();
  // a slow pan at reading zoom; a look-alike near the middle is poked a moment in
  const pan = (level, from, to, z, dur, pokeAt) => ({
    dur, enter() { enterLevel(level); $('hud').classList.add('on'); this.poked = false; },
    step(u, s) {
      const e = u * u * (3 - 2 * u); Cam.x = lerp(from[0], to[0], e); Cam.y = lerp(from[1], to[1], e); Cam.z = z; Cam.vx = Cam.vy = 0; Cam.tz = 0;
      // the point of the reel: Santa never in frame on a page
      const r = santaHitRect();
      if (r) { const [x0, y0] = worldToScreen(r[0], r[1]), [x1, y1] = worldToScreen(r[2], r[3]); if (x1 > 0 && x0 < Cam.w && y1 > 0 && y0 < Cam.h) seen.add(LEVELS[level].id); }
      if (!this.poked && s >= pokeAt) {
        this.poked = true;
        const f = Scene.objs.filter(o => o.look && o.spec && o.id !== 'santa').sort((a, b) => Math.hypot(a.x - Cam.x, a.y - Cam.y) - Math.hypot(b.x - Cam.x, b.y - Cam.y))[0];
        if (f) Input.onTap(...worldToScreen(f.x, f.y - 16), false);
      }
    },
  });
  const SHOTS = [
    pan(0, [1120, 790], [1240, 770], 2.5, 2.4, .3),
    // the lake's right side, the bandy rink: Santa skates a loop that never comes past x 1070
    pan(1, [1360, 640], [1330, 640], 2.8, 2.2, .25),
    pan(2, [1060, 700], [1160, 690], 2.4, 2.0, .2),
    pan(3, [600, 700], [500, 700], 2.4, 2.0, .2),
    // the night ending from just before lift-off: set up behind the veil, the whistle and ho-ho muted
    { dur: 3.2, enter() { enterLevel(4); mute(true); dev.findSanta(); Santa.t0 -= 1.8; this.jumped = false; },
      step() { if (!this.jumped && Payoff.on) { dev.payoffAt(7.3); this.jumped = true; mute(false); } } },
    { dur: 3.0, enter() { enterLevel(0); game.mode = 'card'; Input.enabled = false; $('hud').classList.remove('on'); for (const id of ['ctl', 'goal', 'go']) $(id).style.display = 'none'; $('card').classList.remove('hide'); }, step() {} },
  ];
  const total = SHOTS.reduce((a, s) => a + s.dur, 0), DIP = .14, OUT = .6;
  btn.onclick = async () => {
    btn.remove(); document.body.style.cursor = 'none'; start(); $('toast').style.display = 'none';
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers do
    const tap = Snd.ctx.createMediaStreamDestination(), lift = Snd.ctx.createGain(); lift.gain.value = 2; Snd.out.connect(lift); lift.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 160e3 }), parts = [];
    rec.ondataavailable = e => e.data.size && parts.push(e.data);
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings();
      cap.getTracks().forEach(t => t.stop());
      const name = `trailer_${innerWidth > innerHeight ? '16x9_1080p' : 'square_1080'}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type })); a.download = name; a.click();
      window.trailerDone = { name, type, settings, santaSeen: [...seen] };
    };
    // visit every page once behind the veil so first-draw GPU stalls don't freeze the capture
    const frames = n => new Promise(r => { const f = () => --n ? requestAnimationFrame(f) : r(); requestAnimationFrame(f); });
    for (const s of SHOTS.slice(0, 4)) { s.enter(); s.step(0, 0); await frames(20); s.step(1, s.dur); await frames(20); }
    enterLevel(4); await frames(20);
    let k = -1, t0 = 0, began = 0;
    SHOTS[0].enter(); SHOTS[0].step(0, 0);
    // start once the capture shows frames, then play the reel on the game clock
    setTimeout(() => {
      rec.start(); began = 1; t0 = game.t;
      Snd.musicBox = real.musicBox; Snd.musicBox(.09); Snd.musicBox = noop;
      game.hook = t => {
        const s = t - t0;
        let i = 0, at = 0; while (i < SHOTS.length - 1 && s >= at + SHOTS[i].dur) at += SHOTS[i++].dur;
        if (i !== k) { if (k >= 0) { SHOTS[i].enter(); Snd.page(); } k = i; }
        SHOTS[i].step(clamp((s - at) / SHOTS[i].dur, 0, 1), s - at);
        // fade in from black, dip at each cut, fade out to black
        const toCut = at + SHOTS[i].dur - s, fromCut = s - at;
        veil.style.background = s < .5 || s > total - OUT - .1 ? '#000' : '#f4ecdc';
        veil.style.opacity = s < .3 ? 1 - s / .3 : s > total - OUT ? Math.min(1, (s - total + OUT) / OUT) : i > 0 && fromCut < DIP ? 1 - fromCut / DIP : i < SHOTS.length - 1 && toCut < DIP ? 1 - toCut / DIP : 0;
        if (s > total + .15 && began) { began = 0; game.hook = null; rec.stop(); }
      };
    }, 400);
  };
}
