// The trailer, recorded by the browser itself (no ffmpeg): the game renders three short scenes in real time,
// each frame is copied onto a 2D canvas with the title and captions drawn in the start card's style, and the
// page's own MediaRecorder records that canvas together with the band (WebAudio). About 9.6 s:
//   0.0  title over a busy board        2.4  "Wind up the toys!"            4.6  iris cut to the Krampus float
//   4.8  "Save the presents!"           7.0  iris cut: the clock strikes midnight, the tree lights up
//   8.3  iris closes on the tree        8.7  title card on black, the band swells (no sleigh, no "The End": no spoilers)
// Writes tech/trailer-16x9.<mp4|webm> (1920x1080) and tech/trailer-1x1.<mp4|webm> (1080x1080).
// Usage: node tools/trailer.mjs [16x9|1x1]
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const want = process.argv.slice(2).find(a => !a.startsWith('--')), webm = process.argv.includes('--webm');
for (const [name, vw, vh] of [['16x9', 1280, 720], ['1x1', 720, 720]]) {
  if (want && want !== name) continue;
  const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1.5 })).newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(pathToFileURL(resolve('dev.html')).href + '?skip=1&waves=0');
  await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  await page.evaluate(() => Snd.unlock());
  if (webm) await page.evaluate(() => window.__mimes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']);
  await page.waitForTimeout(3300);   // past the band's drum intro, so the tune is playing when we start
  const res = await page.evaluate(TRAILER);
  if (!res.ok) { console.log('FAIL', name, res.err, errors.join(' | ')); continue; }
  const ext = res.mime.includes('mp4') ? 'mp4' : 'webm', file = `tech/trailer-${name}.${ext}`;
  writeFileSync(file, Buffer.from(res.data, 'base64'));
  console.log(`${file}: ${res.w}x${res.h}, ${(res.data.length * .75 / 1e6).toFixed(1)} MB, ${res.mime}, ${res.frames} frames in ${res.secs} s, longest frame gap ${res.gap} ms ${errors.length ? 'errors: ' + errors.join(' | ') : ''}`);
}
await browser.close();

// ---- runs in the page
async function TRAILER() {
  const TOTAL = 9.6, gl = document.getElementById('gl'), W = gl.width, H = gl.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const TITLE = getComputedStyle(document.documentElement).getPropertyValue('--title'), BODY = getComputedStyle(document.documentElement).getPropertyValue('--body');
  const k = Math.min(W, H * 1.6) / 1280, ink = '#1c130d';
  // ---- scenes: set the game up off screen, then let it play in real time
  const towers = (spec) => { for (const b of spec.split(',')) { const [p, t, up] = b.split(':'); G.canes += 9999; build(G, +p, t); if (up) upgrade(G, +p); G.pads[+p].tower.built = 1; } G.canes = 0; };
  const sim = (secs) => { for (let i = 0; i < secs * 60; i++) step(G, 1 / 60, i % 24 === 0); G.ev.length = 0; };
  const clean = () => { VFX.stars.length = 0; VFX.puffs.length = 0; VFX.notes.length = 0; VFX.canes.length = 0; G.shake = 0; G.ev.length = 0; };
  function scene(kind) {
    payoffReset(); U.treeLit = 0; MODE = 'play'; SPEED = 1;
    if (kind === 'battle') {
      G = makeGame({ prep: 0 }); towers('0:nut:1,3:gram:1,4:mint:1,5:bell:1,6:nut,2:mint:1,1:gram,7:nut:1'); G.wave = 5; G.nextAt = 0; sim(14);
      Snd.minor = false;
    } else if (kind === 'boss') {
      G = makeGame({ prep: 0 }); towers('3:gram:1,5:bell,6:nut:1,2:mint'); G.wave = 9; G.nextAt = 0; sim(1);
      const f = () => G.enemies.find(e => e.kind === 'float');
      for (let i = 0; i < 160 && !(f() && f().s > PATH.edge + 640); i++) sim(.5);
      // a few thieves already on their way home with presents, for the shot
      const near = G.enemies.filter(e => e.kind !== 'float' && e.dir > 0).sort((a, b) => b.s - a.s).slice(0, 3);
      for (const e of near) { e.s = PATH.total - 1; grab(G, e); e.s = PATH.total - 120 - Math.random() * 300; placeEnemy(e); }
      for (const e of G.enemies) if (e.kind === 'float') e.hp = Math.max(e.hp, e.max * .7);
      G.ev.length = 0; Snd.minor = true;
    } else {
      G = makeGame({ waves: false }); towers('0:nut:1,3:gram:1,4:mint:1,5:bell:1,6:nut,2:mint:1,1:gram,7:nut:1'); G.over = true; U.min = 59.9;
      Snd.minor = false; payoffStart(MAP.tree[0] - 90, MAP.tree[1] - 60);
      PAY.t = PT.first + 4 * PT.gap - .05; PAY.bongs = 4; U.treeLit = 4 / 12 * .93;
    }
    clean();
  }
  // ---- the overlays, in the start card's style
  function panel(x, y, w, h, r, fill, bw) { c.beginPath(); c.roundRect(x + bw * 1.6, y + bw * 1.6, w, h, r); c.fillStyle = ink; c.fill(); c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); c.lineWidth = bw; c.strokeStyle = ink; c.stroke(); }
  function titleCard(cx, cy, s, a) {
    c.save(); c.globalAlpha = a; c.translate(cx, cy); c.scale(s, s); c.rotate(-.02);
    c.font = `${92 * k}px ${TITLE}`; const tw = c.measureText('Yule Shall Not Pass').width, pw = tw + 90 * k, ph = 190 * k;
    panel(-pw / 2, -ph / 2, pw, ph, 26 * k, '#efe0bf', 5 * k);
    c.font = `${30 * k}px ${TITLE}`; const dw = c.measureText('Day 5').width + 44 * k;
    c.save(); c.rotate(-.04); panel(-dw / 2, -ph / 2 + 18 * k, dw, 46 * k, 8 * k, '#c43a2c', 4 * k); c.fillStyle = '#fbf2de'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Day 5', 0, -ph / 2 + 42 * k); c.restore();
    c.font = `${92 * k}px ${TITLE}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.fillStyle = ink; c.fillText('Yule Shall Not Pass', 5 * k, 38 * k + 5 * k); c.lineWidth = 7 * k; c.strokeStyle = ink; c.strokeText('Yule Shall Not Pass', 0, 38 * k); c.fillStyle = '#e2a82f'; c.fillText('Yule Shall Not Pass', 0, 38 * k);
    c.restore();
  }
  function caption(text, a, y) {
    c.save(); c.globalAlpha = a; c.font = `${46 * k}px ${TITLE}`; const tw = c.measureText(text).width, pw = tw + 56 * k, ph = 78 * k;
    c.translate(W / 2, y); c.rotate(-.015); panel(-pw / 2, -ph / 2, pw, ph, 16 * k, '#fbf2de', 4 * k);
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 3 * k); c.restore();
  }
  const pop = (t) => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
  // ---- the recorder
  const audio = Snd.ctx.createMediaStreamDestination(); Snd.master.connect(audio);
  const stream = new MediaStream([...cv.captureStream(60).getVideoTracks(), ...audio.stream.getAudioTracks()]);
  const mime = (window.__mimes || ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']).find(m => MediaRecorder.isTypeSupported(m));
  if (!mime) return { ok: false, err: 'no MediaRecorder format' };
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14e6, audioBitsPerSecond: 192e3 }), chunks = [];
  const warm = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14e6, audioBitsPerSecond: 192e3 });
  let recErr = ''; rec.onerror = e => { recErr = String(e.error || e); }; rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  scene('battle'); let seg = 'battle', w0 = 0, t0 = 0, last = 0, gap = 0, frames = 0, finale = false, faded = false;
  const F = R.film, cam = R.cam, scr = (u, v) => { toScr(u, v); return [(SX - cam.cx) * cam.z + cam.tx, (SY - cam.cy) * cam.z + cam.ty]; };
  const done = new Promise(res => {
    window.__afterFrame = () => {
      // a fresh capture gives the recorder no frames for its first few seconds (the file gets a frozen hole there),
      // so a throwaway recorder runs on the same stream for 4 s first; the real one starts once frames flow smoothly
      const now = performance.now() / 1000;
      if (!w0) { w0 = now; warm.start(); }
      if (!t0) { c.drawImage(gl, 0, 0, W, H); if (now - w0 < 4 || now - last > .05) { last = now; return; } warm.stop(); t0 = now; rec.start(500); }
      gap = Math.max(gap, now - last); last = now;
      const T = now - t0, Wc = LAY.W, Hc = LAY.H, diag = Math.hypot(Wc, Hc);
      // scene changes behind a quick iris, like an old cartoon
      if (seg === 'battle' && T >= 4.6) { seg = 'boss'; scene('boss'); }
      if (seg === 'boss' && T >= 7.0) { seg = 'midnight'; scene('midnight'); }
      let iris = -1;
      if (T < .45) iris = diag * T / .45;
      else if (T > 4.38 && T < 4.6) iris = diag * (4.6 - T) / .22; else if (T >= 4.6 && T < 4.85) iris = diag * (T - 4.6) / .25;
      else if (T > 6.78 && T < 7.0) iris = diag * (7.0 - T) / .22; else if (T >= 7.0 && T < 7.25) iris = diag * (T - 7.0) / .25;
      if (seg !== 'midnight') {
        // a slow push in on the action
        const p = seg === 'battle' ? Math.min(1, T / 4.6) : Math.min(1, (T - 4.6) / 2.4), f = G.enemies.find(e => e.kind === 'float');
        toScr(f ? f.x : MAP.W * .45, f ? f.y - 60 : MAP.H * .5); cam.cx = SX; cam.cy = SY; cam.z = 1 + .12 * p; cam.tx = SX; cam.ty = SY;
        F.irisX = Wc / 2; F.irisY = Hc / 2; F.iris = iris;
      } else if (T < 8.3) { F.irisX = Wc / 2; F.irisY = Hc / 2; F.iris = iris; }
      else { const [x, y] = scr(MAP.tree[0], MAP.tree[1] - 150); F.irisX = x; F.irisY = y; F.iris = Math.max(0, diag * .5 * (1 - (T - 8.3) / .4)); }
      if (!finale && T >= 8.5) { finale = true; Snd.finale(); }
      if (!faded && T >= 9.05) { faded = true; Snd.master.gain.setTargetAtTime(0, Snd.ctx.currentTime, .18); }
      // composite
      c.drawImage(gl, 0, 0, W, H); frames++;
      const s = W / Wc;
      if (T >= 8.7) { c.fillStyle = '#0d0907'; c.fillRect(0, 0, W, H); titleCard(W / 2, H * .44, pop((T - 8.7) / .35), 1);
        const a = Math.min(1, (T - 9.0) / .2); if (a > 0) { c.save(); c.globalAlpha = a; c.font = `700 ${30 * k}px ${BODY}`; c.fillStyle = '#efe0bf'; c.textAlign = 'center'; c.fillText('A 1930s cartoon tower defense · play it in your browser', W / 2, H * .44 + 150 * k); c.restore(); } }
      else {
        if (T < 2.5) titleCard(W / 2, H * .3, pop((T - .2) / .4), Math.min(1, (2.5 - T) / .25));
        if (T > 2.5 && T < 4.45) caption('Wind up the toys!', Math.min(1, (T - 2.5) / .15, (4.45 - T) / .15), H * .86);
        if (T > 4.95 && T < 6.85) caption('Save the presents from the thieves!', Math.min(1, (T - 4.95) / .15, (6.85 - T) / .15), H * .86);
        if (T > 7.3 && T < 8.35) caption('…until midnight!', Math.min(1, (T - 7.3) / .15, (8.35 - T) / .1), H * .86);
      }
      if (T >= TOTAL) { window.__afterFrame = null; rec.onstop = () => res(); rec.stop(); }
    };
  });
  await done;
  const blob = new Blob(chunks, { type: mime });
  const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result.slice(fr.result.indexOf(';base64,') + 8)); fr.readAsDataURL(blob); });
  Snd.master.gain.setTargetAtTime(.85, Snd.ctx.currentTime, .1);
  if (!blob.size) return { ok: false, err: 'recorder gave no data ' + recErr + ' (' + mime + ')' };
  return { ok: true, mime, data, w: W, h: H, frames, secs: TOTAL, gap: Math.round(gap * 1000) };
}
