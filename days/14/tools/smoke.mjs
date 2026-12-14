// Browser smoke: the title and start card (Click / Tap to start), sound unlocked by the start, the release build ignoring
// dev links, keyboard walking (screen-relative, prints and steps), interacting (the bell: a moment, a caption, Esc closes
// it; Esc pauses and resumes), the cabin (walking in opens the cutaway), the tasks (fire, tree, lights) and the whole
// payoff to the end card, Keep wandering and Start again, touch (the floating stick, the action button appearing and
// ringing the bell, the pause button), the HUD and cards fitting at 1280x720, 390x844 and 844x390 without overlapping,
// no console errors, screenshots in shots/ and stats().perf.
// Usage: node tools/smoke.mjs [--out shots]   (PW_EXE=path/to/chrome when Chrome is elsewhere)
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2), out = resolve(args.includes('--out') ? args[args.indexOf('--out') + 1] : 'shots'); mkdirSync(out, { recursive: true });
const rel = pathToFileURL(resolve('index.html')).href, dev = pathToFileURL(resolve('dev.html')).href;
const exe = process.env.PW_EXE || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const gpu = process.platform === 'win32' && !process.env.SMOKE_SOFTWARE ? ['--use-angle=d3d11', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ executablePath: exe, args: [...gpu, '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const DESK = { viewport: { width: 1280, height: 720 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
const LAND = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
async function open(url, opts) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0, null, { timeout: 20000 });
  return { ctx, page, errs, st: () => page.evaluate(() => window.stats()) };
}
const hold = async (page, keys, ms) => { for (const k of keys) await page.keyboard.down(k); await wait(ms); for (const k of keys) await page.keyboard.up(k); };
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });
// every visible box inside the viewport; the listed boxes must not overlap each other
async function layout(page, sel) {
  return page.evaluate(sel => {
    const W = innerWidth, H = innerHeight, bad = [], boxes = [];
    for (const el of document.querySelectorAll(sel)) {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (!r.width || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < .05) continue;
      let p = el.parentElement, hidden = false; while (p) { const ps = getComputedStyle(p); if (ps.display === 'none' || +ps.opacity < .05) hidden = true; p = p.parentElement; } if (hidden) continue;
      const n = el.id || el.className;
      if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${n} off screen ${r.left | 0},${r.top | 0},${r.right | 0},${r.bottom | 0}`);
      boxes.push([n, r]);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const [a, A] = boxes[i], [b, B] = boxes[j];
      if (A.left < B.right - 1 && A.right > B.left + 1 && A.top < B.bottom - 1 && A.bottom > B.top + 1) bad.push(`${a} overlaps ${b}`); }
    return bad;
  }, sel);
}
const HUD = '#task, #moments, #prompt, #caption, #toast, #b-act, #b-pause';
const place = (page, id, back = 1.1) => page.evaluate(([id, back]) => { const it = dev.W.inter[id], p = dev.pl; const a = Math.atan2(-1, 1); dev.devPlace(it.x + back * .7, it.z + back * .7, Math.atan2(it.x - (it.x + back * .7), -(it.z - (it.z + back * .7)))); }, [id, back]);
// touch pointer events, one pointer id per finger
async function finger(page, id, type, x, y) {
  await page.evaluate(([id, type, x, y]) => {
    const target = type === 'pointerdown' ? document.elementFromPoint(x, y) || document.getElementById('pad') : window;
    target.dispatchEvent(new PointerEvent(type, { pointerId: 10 + id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 }));
  }, [id, type, x, y]);
}

// ---- desktop, release build
{
  const { ctx, page, errs, st } = await open(rel + '?at=end&bot=full', DESK);
  ok(await page.title() === 'Day 14: Silent Light', 'page title');
  ok((await page.textContent('#card h1')).includes('Silent Light') && (await page.textContent('#card .day')).includes('Day 14'), 'start card shows Day 14 and the title');
  ok((await page.textContent('#go')) === 'Click to start', 'desktop card says Click to start');
  ok((await layout(page, '#card .page')).length === 0, 'the start card fits at 1280x720');
  await shot(page, 'smoke-card');
  let s = await st(); ok(s.mode === 'card', 'release build ignores dev links (?at=end stays on the card)');
  await page.click('#go'); await wait(700); s = await st();
  ok(s.mode === 'play', 'click starts the game'); ok(s.audio === 'running', `sound is unlocked by the start (${s.audio})`);
  const x0 = s.player.x, z0 = s.player.z; await hold(page, ['KeyW'], 1300); s = await st();
  const dmy = (-(s.player.x + s.player.z) + (x0 + z0)) * Math.SQRT1_2;
  ok(dmy > 1.5, `W walks up the screen (${dmy.toFixed(2)} m)`); ok(s.player.steps >= 4 && s.prints >= 3, `footsteps and prints in the snow (${s.player.steps} steps, ${s.prints} prints)`);
  ok(s.hint === 'Light the lanterns on your way up to the cabin', 'the hint line says what to do on the way');
  ok(errs.length === 0, 'no console errors (release) ' + errs.join(' | '));
  await ctx.close();
}
// ---- desktop, dev build: the bell, captions, pause; the cabin; the whole story and payoff
{
  const { ctx, page, errs, st } = await open(dev + '?skip=1', DESK);
  await place(page, 'bell'); await wait(400);
  let s = await st(); ok(s.music && s.music.song < .05 && s.music.base > .3, `outside, the ambient piece plays, not the carol (mix ${s.music && s.music.song})`); ok(s.pick === 'Ring the bell' && await page.isVisible('#prompt'), `near the bell: the prompt says "Ring the bell" (${s.pick})`);
  await page.keyboard.press('KeyE'); await wait(600); s = await st();
  ok(s.story.moments.bell && s.story.found === 1, 'E rings the bell: a little moment'); ok(s.caption.length > 10 && await page.isVisible('#caption'), 'a caption tells you about it');
  ok((await page.textContent('#toast')).includes('1 of 8'), 'a toast counts the moment (1 of 8)');
  await shot(page, 'smoke-bell');
  await page.keyboard.press('Escape'); await wait(200); s = await st(); ok(s.caption === '' && s.mode === 'play', 'Esc closes the caption');
  await page.keyboard.press('Escape'); await wait(300); s = await st(); ok(s.mode === 'pause' && await page.isVisible('#pause h2'), 'Esc pauses');
  const tp = s.t; await wait(400); s = await st(); ok(s.t === tp, 'the game stands still while paused');
  await page.keyboard.press('Escape'); await wait(300); s = await st(); ok(s.mode === 'play', 'Esc resumes');
  // the snowman: three presses
  await place(page, 'snowman', 1.2);
  for (let k = 0; k < 3; k++) { await wait(900); await page.keyboard.press('KeyE'); }
  await wait(900); s = await st(); ok(s.story.snow === 3 && s.story.moments.snowman, 'three presses build the snowman');
  await shot(page, 'smoke-snowman');
  // the cabin: walk in through the door
  await page.evaluate(() => { const W = dev.W; dev.devPlace(W.door.x, W.porch.z1 + 1.2, 0); });
  await hold(page, ['KeyW', 'KeyD'], 1500); await wait(900); s = await st();   // north is up and right on screen
  ok(s.player.inside && s.cut > .9, `walking in through the door opens the cutaway (inside ${s.player.inside}, cut ${s.cut}, at ${s.player.x},${s.player.z} ${s.mode})`);
  ok(s.story.visited && s.hint.startsWith('Find firewood'), 'inside: the hint asks for firewood and decorations');
  await wait(2500); s = await st(); ok(s.music && s.music.song > .8, `inside, the carol plays (mix ${s.music && s.music.song})`);
  await shot(page, 'smoke-inside');
  // fetch both, light the fire, decorate, switch on
  await place(page, 'wood'); await wait(300); await page.keyboard.press('KeyE'); await wait(400);
  await place(page, 'box'); await wait(300); await page.keyboard.press('KeyE'); await wait(400);
  s = await st(); ok(s.story.wood && s.story.box && await page.isVisible('#iWood') && await page.isVisible('#iBox'), 'firewood and the box ride on the pack (HUD icons)');
  await page.evaluate(() => { const f = dev.W.inter.fire; dev.devPlace(f.x, f.z + .9, 0); dev.game.cut = 1; }); await wait(400);
  await page.keyboard.press('KeyE'); await wait(1200); s = await st(); ok(s.story.fire, 'E at the fireplace lights the fire');
  await page.evaluate(() => { const t = dev.W.inter.tree; dev.devPlace(t.x + .9, t.z + .5, -Math.PI / 2); }); await wait(400);
  await page.keyboard.press('KeyE'); await wait(1900); s = await st(); ok(s.story.tree && s.pick === 'Look at the tree', 'decorate the tree; the lights still wait');
  await page.keyboard.press('KeyE'); await wait(300); s = await st(); ok(s.caption.includes('Still to do') && s.caption.includes('ornaments'), `the tree says what is left (${s.caption})`);
  // a lantern and an ornament, the real way
  await page.evaluate(() => { const l = dev.W.lanterns[0]; dev.devPlace(l.x + .9, l.z + .9, Math.atan2(-.9, .9)); dev.game.cut = 0; }); await wait(400);
  s = await st(); ok(s.pick === 'Light the lantern', `by a lantern: "Light the lantern" (${s.pick})`);
  await page.keyboard.press('KeyE'); await wait(700); s = await st(); ok(s.story.lanterns === 1 && s.perf.lights >= 2, `E lights it, and it glows (${s.perf.lights} lights)`);
  await place(page, 'cane', 1); await wait(300); s = await st(); ok(s.pick === 'Pick up the pine cone star' || s.pick.startsWith('Pick up'), `by an ornament: "${s.pick}"`);
  await page.keyboard.press('KeyE'); await wait(500); s = await st(); ok(s.story.orn.cane === 1 && await page.isVisible('#iOrn') && (await page.textContent('#iOrnN')) === '1', 'the ornament rides along (HUD chip, 1)');
  // the cocoa: kettle, snow, fire, whistle, pour, armchair
  await page.evaluate(() => { const k = dev.W.inter.kettle; dev.devPlace(k.x, k.z + .8, 0); dev.game.cut = 1; }); await wait(400);
  s = await st(); ok(s.pick === 'Take the kettle', `by the hearth: "Take the kettle" (${s.pick})`);
  await page.keyboard.press('KeyE'); await wait(500); s = await st(); ok(s.story.kettle === 1 && await page.isVisible('#iKettle'), 'the kettle in hand (HUD)');
  await page.evaluate(() => dev.act('drift')); await page.evaluate(() => { const k = dev.W.inter.kettle; dev.devPlace(k.x, k.z + .8, 0); }); await wait(500);
  await page.keyboard.press('KeyE'); await wait(500); s = await st(); ok(s.story.kettle === 3, 'filled with snow and hung over the fire');
  await shot(page, 'smoke-kettle');
  await page.evaluate(() => { dev.st.kettleT = 6.9; }); await wait(500); s = await st(); ok(s.story.kettle === 4 && s.caption.includes('whistles'), 'the kettle whistles');
  await page.keyboard.press('KeyE'); await wait(500); s = await st(); ok(s.story.mug && await page.isVisible('#iMug'), 'pour a mug (HUD)');
  await page.evaluate(() => { const c = dev.W.room.chair; dev.devPlace(c.x + Math.sin(c.face) * .9, c.z - Math.cos(c.face) * .9, c.face + Math.PI); }); await wait(400);
  await page.keyboard.press('KeyE'); await wait(1500); s = await st(); ok(s.pose === 'chair', `sit in the armchair with it (pose ${s.pose})`);
  await shot(page, 'smoke-chair');
  await hold(page, ['KeyW'], 500); s = await st(); ok(s.pose === 'chair', 'sitting holds you a while');
  await wait(6000); s = await st(); ok(s.story.cocoa && s.pose === '', 'the cocoa is drunk, and you stand up');
  // the rest by hand, then switch on
  await page.evaluate(() => { for (const k of ['bow', 'bauble']) dev.act(k); for (let i = 1; i < 5; i++) dev.act('lant' + i); const t = dev.W.inter.tree; dev.devPlace(t.x + .9, t.z + .5, -Math.PI / 2); }); await wait(500);
  s = await st(); ok(s.pick === 'Hang the ornaments', `with ornaments, at the tree: "${s.pick}"`);
  await page.keyboard.press('KeyE'); await wait(1200); s = await st(); ok(s.story.hung === 3 && s.pick === 'Switch on the lights', `all three hung; then "Switch on the lights" (${s.pick})`);
  await shot(page, 'smoke-ready');
  await page.keyboard.press('KeyE'); await wait(400); s = await st(); ok(s.mode === 'payoff' && s.story.lights, 'switching on the lights starts the payoff');
  await wait(3000); await shot(page, 'smoke-payoff-tree');
  await wait(4000); s = await st(); ok(!s.player.inside, `the traveler walks out onto the porch (${s.player.x}, ${s.player.z})`); await shot(page, 'smoke-payoff-porch');
  await wait(4000); await shot(page, 'smoke-payoff-crane');
  await page.waitForFunction(() => stats().mode === 'end', null, { timeout: 12000 }).catch(() => {}); await wait(1700);
  s = await st(); ok(s.mode === 'end' && await page.isVisible('#end h2'), 'the end card: Merry Christmas');
  ok((await page.textContent('#endSub')).includes('2 of 8'), `the end card counts the little moments (${await page.textContent('#endSub')})`);
  ok((await layout(page, '#end > div')).length === 0, 'the end card fits at 1280x720');
  await shot(page, 'smoke-end');
  await page.click('#keep'); await wait(400); s = await st(); ok(s.mode === 'free' && s.story.lights, 'Keep wandering: walk about with the lights on');
  await hold(page, ['KeyS'], 600); s = await st(); ok(s.player.speed > 0 || s.player.odo > 0, 'and you can walk');
  await page.evaluate(() => { dev.game.mode = 'end'; document.getElementById('end').classList.add('on'); }); await wait(300);
  await page.click('#again'); await wait(500); s = await st(); ok(s.mode === 'play' && !s.story.lights && !s.story.visited && s.story.found === 0, 'Start again resets the story');
  { const bad = await page.evaluate(() => { const out = [], check = (name, v) => { let n = 0; for (let t = 0; t < v.length / VSTRIDE; t += 3) { let z = 0; for (let q = 0; q < 3; q++) { const i = (t + q) * VSTRIDE; if (v[i + 10] ** 2 + v[i + 11] ** 2 + v[i + 12] ** 2 < .01) z++; } if (z && z < 3) n++; } if (n) out.push(name + ' ' + n); };
      for (const [k, m] of Object.entries(dev.M)) if (m && m.src) check(k, m.src); for (const k of ['world', 'back', 'front', 'roof', 'gardenDeco']) if (dev.SC[k]) check(k, dev.SC[k]); return out; });
    ok(bad.length === 0, `no outline triangle has a dropped corner (they smear across the screen on some GPUs) ${bad.join(', ')}`); }
  ok(errs.length === 0, 'no console errors (dev desktop) ' + errs.join(' | '));
  s = await st(); console.log('     stats().perf desktop', JSON.stringify(s.perf));
  await ctx.close();
}
// ---- phone portrait and landscape: tap to start, the stick, the action button, pause, layout
for (const [name, opts] of [['portrait', PHONE], ['landscape', LAND]]) {
  const { ctx, page, errs, st } = await open(dev, opts);
  ok((await page.textContent('#go')) === 'Tap to start', `${name}: the card says Tap to start`);
  ok((await layout(page, '#card .page')).length === 0, `${name}: the start card fits`);
  await shot(page, `smoke-${name}-card`);
  await page.tap('#go'); await wait(700); let s = await st(); ok(s.mode === 'play' && s.touch, `${name}: a tap starts`); ok(s.audio === 'running', `${name}: sound unlocked by the tap (${s.audio})`);
  ok(s.intro && !(await page.isVisible('#pad')) && !(await page.isVisible('#hud.on')), `${name}: the camera descends into the globe first, the controls hidden`);
  await page.waitForFunction(() => !stats().intro, null, { timeout: 9000 }).catch(() => {}); await wait(300); s = await st();
  ok(!s.intro && await page.isVisible('#pad') && await page.isVisible('#hud.on'), `${name}: then the controls and the HUD come in`);
  const W = opts.viewport.width, H = opts.viewport.height, x = W * .2, y = H * .75;
  const p0 = s.player; await finger(page, 1, 'pointerdown', x, y); await wait(60);
  for (let k = 1; k <= 6; k++) { await finger(page, 1, 'pointermove', x, y - k * 9); await wait(16); }
  await wait(900); s = await st(); ok(s.player.speed > 2, `${name}: dragging the stick up walks (${s.player.speed} m/s)`);
  const dmy = (-(s.player.x + s.player.z) + (p0.x + p0.z)) * Math.SQRT1_2; ok(dmy > 1, `${name}: up on the stick is up the screen (${dmy.toFixed(2)} m)`);
  ok(await page.isVisible('#stick.on'), `${name}: the stick shows under the thumb`);
  await finger(page, 1, 'pointerup', x, y - 54); await wait(400); s = await st(); ok(s.player.speed < .2, `${name}: lifting the thumb stops`);
  await place(page, 'bell'); await wait(500);
  ok(await page.isVisible('#b-act.on') && (await page.textContent('#b-act')) === 'Ring the bell', `${name}: the action button appears and says "Ring the bell"`);
  const r = await page.evaluate(() => { const b = document.getElementById('b-act').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await finger(page, 2, 'pointerdown', r[0], r[1]); await finger(page, 2, 'pointerup', r[0], r[1]); await wait(500);
  s = await st(); ok(s.story.moments.bell, `${name}: tapping it rings the bell`);
  const bad = await layout(page, HUD); ok(bad.length === 0, `${name}: the HUD fits with no overlaps ${bad.join('; ')}`);
  await shot(page, `smoke-${name}-play`);
  const pr = await page.evaluate(() => { const b = document.getElementById('b-pause').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await finger(page, 3, 'pointerdown', pr[0], pr[1]); await wait(300); s = await st(); ok(s.mode === 'pause', `${name}: the pause button pauses`);
  await page.tap('#resume'); await wait(300); s = await st(); ok(s.mode === 'play', `${name}: Continue resumes`);
  await page.evaluate(() => { dev.game.payT = 14; dev.st.lights = true; dev.game.mode = 'payoff'; }); await wait(1600);
  const be = await layout(page, '#end > div'); ok(be.length === 0, `${name}: the end card fits ${be.join('; ')}`);
  await shot(page, `smoke-${name}-end`);
  ok(errs.length === 0, `${name}: no console errors ` + errs.join(' | '));
  s = await st(); console.log(`     stats().perf ${name}`, JSON.stringify(s.perf));
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
