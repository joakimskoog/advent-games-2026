// Dev only: the trailer (dev.html?trailer=1). The game plays a scripted reel of about 9.6 s in real time, with its own
// sound, and films itself: tab capture for the picture, the game's audio graph for the sound, MediaRecorder for the
// file (tools/trailer.mjs drives it; no ffmpeg). Everything on screen is the real game: a scripted driver sends the
// same inputs a player would, and four cameras frame it. The punk Jingle Bells chorus runs under every cut.
//   0.0  the village: down a lit street, through a snowman (chase camera)
//   2.4  the first hairpin: a drift round it, sparks off the outside wheel (a camera ahead, outside the bend)
//   4.6  off the road: through a lamp post and on into the pines (a low camera tracking alongside)
//   6.6  the last ramp: launched into Santa's yard; the title "Day 13 / Highway to Elf" rises over the sky
// Each shot is set up off camera with a short pre-roll, so it opens mid-action. &dry=1 plays it without recording
// (tools/trailer.mjs --stills screenshots it).
const TR = { text: null, veil: null, black: null, out: false, shot: null, t0: 0, cam: null };
const TR_LEN = 9.6, TR_FADE_IN = .25, TR_FADE_OUT = .5, TR_MUSIC = .4;
const trNow = () => performance.now() / 1000;
// pure pursuit along a road: aim a little ahead, `off` metres right of the centre line (of the direction of travel)
function trFollow(r, dir, off = 0, gain = 2.2) {
  const S = r.samples, n = S.length; let bi = 0, bd = 1e9;
  for (let i = 0; i < n; i++) { const d = (S[i].x - van.x) ** 2 + (S[i].z - van.z) ** 2; if (d < bd) { bd = d; bi = i; } }
  let j = bi + dir * Math.round((5 + van.speed * .45) / ROAD_STEP); j = r.closed ? ((j % n) + n) % n : clamp(j, 0, n - 1);
  const q = S[j], x = q.x - q.tz * dir * off, z = q.z + q.tx * dir * off;
  return clamp(angNorm(Math.atan2(x - van.x, -(z - van.z)) - van.heading) * gain, -1, 1);
}
const trAim = (x, z, gain = 2.5) => clamp(angNorm(Math.atan2(x - van.x, -(z - van.z)) - van.heading) * gain, -1, 1);
const trSample = (r, x, z) => r.samples.reduce((b, p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (b.x - x) ** 2 + (b.z - z) ** 2 ? p : b);
// simulate off camera: no sound, no sparks, just the van and the chase camera settling
function trSim(secs) {
  for (let i = 0; i < Math.round(secs * 60); i++) { vanUpdate(van, W, game.drive({}, 1 / 60), 1 / 60); van.events.length = 0; placeCamera(1 / 60, false); }
}
// a clean stage for each shot
function trStage(x, z, h, speed) {
  parts.p.length = 0; game.sparks.length = 0; game.fallen.length = 0; tracks.n = 0; tracks.head = 0; tracks.last = [null, null];
  for (const c of unbreakAll(W)) propShow(c, true);
  for (const m of W.snowmen) m.hit = false;
  devPlace(x, z, h, speed);
  game.shoot = null; cam.fixed = null; TR.cam = null;
}
// ---- the four shots. Each finds its spot in the world it is given, so they survive layout changes
const TR_SHOTS = {
  // a village snowman on a straight stretch with the most lit houses round it
  village() {
    let best = null;
    for (const m of W.snowmen) for (const r of W.list) {
      if (!r.village || r.ring) continue;
      const q = trSample(r, m.x, m.z); if (Math.hypot(q.x - m.x, q.z - m.z) > r.hw + 4) continue;
      if (FEATURES.some(f => W.roads[f.road] === r && Math.abs(f.s0 - q.s) < 60)) continue;    // no humps on the run-in: the van must be on the ground to aim
      for (const dir of [1, -1]) {
        const i = r.samples.indexOf(q), i0 = i - dir * 19; if (i0 < 0 || i0 >= r.samples.length) continue;
        const a = r.samples[i0]; if (a.cut || Math.abs(angNorm(Math.atan2(a.tx, -a.tz) - Math.atan2(q.tx, -q.tz))) > .35) continue;
        const score = W.houses.filter(h => Math.hypot(h.x - m.x, h.z - m.z) < 40).length;
        if (!best || score > best.score) best = { m, r, a, dir, score };
      }
    }
    const { m, r, a, dir } = best, h = Math.atan2(a.tx * dir, -a.tz * dir);
    trStage(a.x, a.z, h, 17);
    game.drive = () => { const d = Math.hypot(m.x - van.x, m.z - van.z); return { throttle: 1, brake: 0, steer: !m.hit && d < 30 ? trAim(m.x, m.z, 3) : trFollow(r, dir), hb: false }; };
    trSim(.6);
  },
  // into the first hairpin already sliding, a camera ahead of it on the outside of the bend
  drift() {
    const r = W.roads.mount, a = trSample(r, 74, -155);
    trStage(a.x, a.z, Math.atan2(a.tx, -a.tz), 17.5);
    game.drive = () => ({ throttle: 1, brake: 0, steer: trFollow(r, 1, 0, 2.6), hb: van.z > -205 && van.x > 66 });
    trSim(.45);
    // low in front of the van on the outside of the bend: it slides towards the lens, sparks off the far wheel
    const sideOf = () => -(van.drift || van.dd || 1);
    const want = () => { const sp = Math.max(van.speed, 1), ux = van.vx / sp, uz = van.vz / sp, o = sideOf(); return [van.x + ux * 11 - uz * o * 4, van.z + uz * 11 + ux * o * 4]; };
    const [x0, z0] = want(); TR.cam = { x: x0, z: z0 };
    game.shoot = dt => {
      const [wx, wz] = want(), k = 1 - Math.exp(-3 * dt); TR.cam.x += (wx - TR.cam.x) * k; TR.cam.z += (wz - TR.cam.z) * k;
      cam.fixed = { x: TR.cam.x, y: Math.max(heightAt(W, TR.cam.x, TR.cam.z), van.y) + 2.4, z: TR.cam.z, tx: van.x, ty: van.y + .9, tz: van.z };
    };
    game.shoot(1);
  },
  // a lamp at a road's edge with the most pines in line behind it, hit from along the road
  smash() {
    let best = null;
    for (const c of W.circles) {
      if (c.kind !== 'lamp' || c.lamp.yard || W.circles.some(o => o.kind === 'post' && Math.hypot(o.x - c.x, o.z - c.z) < 25)) continue;
      for (const r of W.list) {
        const q = trSample(r, c.x, c.z); if (Math.hypot(q.x - c.x, q.z - c.z) > r.hw + 3) continue;
        const i = r.samples.indexOf(q);
        for (const dir of [1, -1]) {
          const a = r.samples[i - dir * 13]; if (!a || a.cut) continue;
          const ux = (c.x - a.x) / Math.hypot(c.x - a.x, c.z - a.z), uz = (c.z - a.z) / Math.hypot(c.x - a.x, c.z - a.z);
          let clear = true, trees = 0;
          for (const o of W.circles) {
            if (o === c) continue;
            const along = (o.x - a.x) * ux + (o.z - a.z) * uz, side = Math.abs((o.x - a.x) * -uz + (o.z - a.z) * ux), dl = along - Math.hypot(c.x - a.x, c.z - a.z);
            if (side > 1.9) continue;
            if (along > -2 && dl < 0) clear = false; else if (dl > 0 && dl < 26) { if (o.kind === 'tree') trees++; else clear = false; }
          }
          if (clear && (!best || trees > best.trees)) best = { c, a, ux, uz, trees };
        }
      }
    }
    const { c, a, ux, uz } = best, h = Math.atan2(ux, -uz);
    trStage(a.x, a.z, h, 19);
    game.drive = () => ({ throttle: 1, brake: 0, steer: 0, hb: false });
    trSim(.25);
    const rx = -uz, rz = ux;           // the right of the line in
    TR.cam = { x: van.x + rx * 8 - ux * 3, z: van.z + rz * 8 - uz * 3 };
    game.shoot = dt => {
      const k = 1 - Math.exp(-4 * dt);
      TR.cam.x += (van.x + rx * 7.5 - ux * 2.5 - TR.cam.x) * k; TR.cam.z += (van.z + rz * 7.5 - uz * 2.5 - TR.cam.z) * k;
      cam.fixed = { x: TR.cam.x, y: Math.max(heightAt(W, TR.cam.x, TR.cam.z), van.y) + 1.8, z: TR.cam.z, tx: van.x + ux * 4, ty: van.y + 1.4, tz: van.z + uz * 4 };
    };
    game.shoot(1);
  },
  // flat out at the last ramp, into the yard under the workshop's lights; then a slide to a stop
  launch() {
    const R = W.ramps[W.ramps.length - 1], r = W.roads.mount, a = r.samples[Math.max(0, Math.round((R.f.s0 - 12) / ROAD_STEP))];
    trStage(a.x, a.z, Math.atan2(a.tx, -a.tz), 24);
    const t0 = trNow();
    game.drive = () => {
      const s = trNow() - t0, inYard = Math.hypot(van.x - W.workshop.x, van.z - W.workshop.z) < W.workshop.pad - 4;
      if (!inYard || van.air) return { throttle: 1, brake: 0, steer: van.air ? 0 : trFollow(r, 1), hb: false };
      return { throttle: s > 2.4 ? 0 : .6, brake: s > 2.4 ? 1 : 0, steer: -1, hb: s <= 2.4 };
    };
    trSim(.2);
  },
};
const TR_REEL = [[0, 'village'], [2.4, 'drift'], [4.6, 'smash'], [6.6, 'launch']], TR_TITLE = 7.05;
function trTitle() {
  TR.text.innerHTML = `<p style="margin:0 0 1.2vmin;font-weight:700;font-size:min(3.6vmin,4.2vw);letter-spacing:.42em;padding-left:.42em;color:#ffcf7a;text-shadow:0 2px 0 #2a0f08">DAY 13</p>`
    + `<h1 style="margin:0;font:700 min(12vmin,12.5vw)/1 Georgia,'Times New Roman',serif;color:#fff6e6;text-wrap:balance;text-shadow:0 0 30px rgba(255,190,100,.55),0 .06em 0 #8a1c1c,0 .11em 0 #1a0a10">Highway to Elf</h1>`;
  TR.text.style.transition = 'opacity .45s, transform 1.4s cubic-bezier(.2,.7,.2,1)'; TR.text.style.opacity = 1; TR.text.style.transform = 'none';
  TR.veil.style.transition = 'opacity .6s'; TR.veil.style.opacity = 1;
  if (Snd.on) Snd.crash(Snd.ctx.currentTime, 1, Snd.master);
}
// plays the reel; resolves when it ends. window.trailerCuts logs when each beat happened (s)
function trPlay() {
  return new Promise(done => {
    const t0 = trNow(), queue = TR_REEL.slice(), cuts = window.trailerCuts = [];
    let titled = false;
    const sum = () => ({ snowmen: W.snowmen.filter(m => m.hit).length, broken: W.circles.filter(c => c.broken).length, air: +van.airMax.toFixed(2), kmh: Math.round(van.speed * 3.6), x: Math.round(van.x), z: Math.round(van.z) });
    const cut = () => { if (cuts.length) cuts[cuts.length - 1].push(sum()); const [, name] = queue.shift(); TR.shot = name; TR_SHOTS[name](); cuts.push([name, +(trNow() - t0).toFixed(2)]); };
    cut(); Snd.musicStart(TR_MUSIC, 176, 'chorus0');
    TR.black.style.transition = `opacity ${TR_FADE_IN}s`; TR.black.style.opacity = 0;
    const tick = () => {
      const s = trNow() - t0;
      while (queue.length && queue[0][0] <= s) cut();
      if (!titled && s >= TR_TITLE) { titled = true; trTitle(); cuts.push(['title', +s.toFixed(2)]); }
      if (s >= TR_LEN - TR_FADE_OUT && !TR.out) {
        TR.out = true; TR.black.style.transition = `opacity ${TR_FADE_OUT}s`; TR.black.style.opacity = 1;
        if (Snd.ctx) { const c = Snd.ctx.currentTime; Snd.master.gain.setValueAtTime(Snd.master.gain.value, c); Snd.master.gain.linearRampToValueAtTime(0, c + TR_FADE_OUT); }
      }
      if (!TR.drifted && van.dk > .9) { TR.drifted = true; cuts.push(['drifting', +s.toFixed(2)]); }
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
  TR.veil = layer('left:0;right:0;top:0;height:46%;opacity:0;background:linear-gradient(rgba(6,8,24,.72),rgba(6,8,24,.35) 60%,rgba(6,8,24,0))', 20);
  TR.text = layer('left:0;right:0;top:7%;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 4vw;opacity:0;transform:translateY(-2vmin) scale(.92);font-family:"Trebuchet MS",sans-serif', 21);
  TR.black = layer('inset:0;background:#000;opacity:1', 22);
  const begin = () => {
    start(); devGot(W.pickups.length); game.noGoal = true;   // every list aboard; no beacon or ring across the title
    for (const id of ['hud', 'toast', 'pad', 'act']) { const e = $(id); if (e) e.style.display = 'none'; }
    return trPlay();
  };
  if (params.get('dry') === '1') { window.trailerReady = true; begin().then(() => { window.trailerDone = { dry: true, cuts: window.trailerCuts }; }); return; }
  const btn = document.createElement('button');
  btn.textContent = 'Record trailer';
  btn.style.cssText = 'position:fixed;z-index:23;left:50%;top:50%;transform:translate(-50%,-50%);font:800 28px "Trebuchet MS",sans-serif;color:#2a0f08;background:#ffcf7a;border:0;border-radius:999px;padding:.5em 1.4em;cursor:pointer';
  document.body.append(btn);
  btn.onclick = async () => {
    btn.remove(); Snd.unlock();
    const cap = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, width: { ideal: innerWidth * devicePixelRatio }, height: { ideal: innerHeight * devicePixelRatio }, cursor: 'never' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include', surfaceSwitching: 'exclude' });
    // the recording gets the mix a little louder than the speakers, through a limiter so nothing clips
    const c = Snd.ctx, tap = c.createMediaStreamDestination(), lift = c.createGain(), lim = c.createDynamicsCompressor();
    lift.gain.value = 1.5; lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12;
    Snd.master.connect(lift); lift.connect(lim); lim.connect(tap);
    const stream = new MediaStream([...cap.getVideoTracks(), ...tap.stream.getAudioTracks()]);
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus'].find(m => MediaRecorder.isTypeSupported(m));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6, audioBitsPerSecond: 192e3 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const t0 = trNow();
    rec.onstop = () => {
      const settings = cap.getVideoTracks()[0].getSettings(); cap.getTracks().forEach(t => t.stop());
      const name = `highway-to-elf_trailer_${innerWidth > innerHeight ? '16x9' : innerWidth < innerHeight ? 'vertical' : 'square'}_${settings.width}x${settings.height}.${type.includes('mp4') ? 'mp4' : 'webm'}`;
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
