// Browser smoke: start card, keyboard walk, mouse look, collision, every kind of interaction, the note,
// the whole evening (tasks, carrying, the oven), Santa's sightings, the payoff and the chase (escaped and caught, the cut
// to black, the end card, Play again, the Run button on phones), touch stick / swipe look / Interact button,
// card fit on phones, screenshots and stats().perf.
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
const DESK = { viewport: { width: 1280, height: 720 } }, PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, LAND = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
async function open(url, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), errors = [], external = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.stack || e.message));
  page.on('request', r => { if (/^https?:/.test(r.url())) external.push(r.url()); });
  await page.goto(url); await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  return { ctx, page, errors, external };
}
const S = page => page.evaluate(() => window.stats());
const fits = async (page, sel = '#card .page') => { const b = await page.locator(sel).boundingBox(), v = page.viewportSize(); return b && b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + .5 && b.y + b.height <= v.height + .5; };
const hold = async (page, key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
const perfs = {};

// ---- desktop, release build: title, card, start, walk, look, collision; dev links are ignored
{
  const { ctx, page, errors, external } = await open(rel, DESK);
  ok(await page.title() === 'Day 4: Santa Claws', 'page title is "Day 4: Santa Claws"');
  ok((await page.textContent('#card .day')) === 'Day 4' && (await page.textContent('#card h1')) === 'Santa Claws', 'start card shows Day 4 and the title');
  ok(/W A S D/.test(await page.textContent('#ctl')) && /E/.test(await page.textContent('#ctl')) && (await page.textContent('#go')) === 'Click to start', 'desktop controls and "Click to start" on the card');
  ok(await fits(page), 'card fits 1280x720');
  await wait(400); await page.screenshot({ path: `${out}/desktop-start.png` });
  await page.click('#go'); await wait(500);
  let st = await S(page); ok(st.mode === 'play' && st.audio !== 'none', `click starts the game and the sound (${st.mode}, audio ${st.audio})`);
  const p0 = st.pos; await hold(page, 'KeyW', 1000); await wait(250); st = await S(page);
  const d = Math.hypot(st.pos.x - p0.x, st.pos.z - p0.z); ok(d > 1.0 && d < 1.8 && st.steps >= 2, `W walks forward ${d.toFixed(2)} m in 1 s with ${st.steps} footsteps`);
  const y0 = st.yaw; await page.mouse.move(640, 360); await page.mouse.down(); for (let i = 1; i <= 10; i++) { await page.mouse.move(640 + i * 20, 360); await wait(16); } await page.mouse.up(); await wait(100);
  st = await S(page); ok(Math.abs(st.yaw - y0) > .2, `the mouse turns the view (${y0} -> ${st.yaw})`);
  await hold(page, 'KeyA', 400); ok((await S(page)).pos.x !== st.pos.x || (await S(page)).pos.z !== st.pos.z, 'A strafes');
  await page.screenshot({ path: `${out}/desktop-play.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); ok(external.length === 0, 'no network requests from file://');
  perfs.desktop = (await S(page)).perf; await ctx.close();
}
{
  const { ctx, page } = await open(rel + '?skip=1&room=kitchen', DESK); await wait(300);
  const st = await S(page); ok(st.mode === 'card' && st.room === 'hall', 'the release build ignores dev links'); await ctx.close();
}
// ---- desktop mouse look under pointer lock: a normal move turns you; the first move after locking and a bogus jump do not
{
  const { ctx, page } = await open(dev + '?skip=1', DESK); await wait(300);
  const r = await page.evaluate(() => {
    const IN = dev.IN, mv = x => { const e = new MouseEvent('mousemove', { movementX: x, movementY: 0 }); dispatchEvent(e); const v = IN.lookX; IN.takeLook(); return v; };
    IN.takeLook(); IN.locked = true; IN.skip = 1; IN.touch = false; IN.enabled = true;
    const first = mv(40), normal = mv(40), spike = mv(900); IN.locked = false;
    return { first, normal, spike, per: IN.MOUSE };
  });
  ok(r.first === 0 && Math.abs(r.normal - 40 * r.per) < 1e-9 && r.spike === 0, `mouse look: first move after lock dropped (${r.first}), 40 px turns ${r.normal.toFixed(3)} rad, a 900 px jump is dropped (${r.spike})`);
  await ctx.close();
}
// ---- desktop, dev build: interactions, the note, collision, doorways, key-moment screenshots
{
  const { ctx, page, errors } = await open(dev + '?skip=1&at=3.85,3.5,180,-15', DESK);
  const go = async (x, z, yaw, pitch = 0) => { await page.evaluate(([x, z, yaw, pitch]) => { dev.P = dev.makePlayer(x, z, yaw * Math.PI / 180, pitch * Math.PI / 180); }, [x, z, yaw, pitch]); await wait(150); };
  let st = await S(page); ok(st.target === 'radio', `looking at the radio targets it (${st.target})`);
  ok(await page.isVisible('#prompt.on') && /radio/i.test(await page.textContent('#prompt')), 'the prompt shows "E The radio"');
  await page.keyboard.press('KeyE'); await wait(150); st = await S(page); ok(st.state.radio === true && st.acts === 1, 'E turns the radio on');
  await go(4.6, 2.6, 30, -20); st = await S(page); ok(st.target === 'tree', `looking at the tree targets its lights (${st.target})`);
  await page.keyboard.press('KeyE'); await wait(600); st = await S(page); ok(st.state.tree === true && /tree lights/.test(st.toast), 'E lights the tree');
  await go(1.5, 4.3, 46); await wait(300); await page.screenshot({ path: `${out}/living-tree-lit.png` });
  await go(2.2, 3.7, 180, -25); st = await S(page); ok(st.target === 'switchL', `the switch by the doorway (${st.target})`);
  await page.keyboard.press('KeyE'); await wait(400); st = await S(page); ok(st.state.lampL === false, 'the switch turns the floor lamp off');
  await page.keyboard.press('KeyE'); await wait(100); ok((await S(page)).state.lampL === true, 'and on again');
  await go(6.45, 1.6, 0, -5); st = await S(page); ok(st.target === 'note', `the note on the fridge (${st.target})`);
  await page.keyboard.press('KeyE'); await wait(200); st = await S(page); ok(st.mode === 'note' && await page.isVisible('#note .paper'), 'E opens the note');
  ok(/airport/.test(await page.textContent('#note')) && /radio is acting up/.test(await page.textContent('#note')), 'the note says why you are alone, and that the radio is acting up');
  await page.screenshot({ path: `${out}/note.png` });
  const n0 = (await S(page)).pos; await hold(page, 'KeyW', 300); ok((await S(page)).pos.z === n0.z, 'you do not walk while reading');
  await page.keyboard.press('KeyE'); await wait(150); ok((await S(page)).mode === 'play', 'E puts the note back');
  await go(3.85, 3.5, 180, -15); await page.keyboard.press('KeyE'); await wait(200); st = await S(page);
  ok(st.state.radio && /won't turn off/.test(st.toast), `after the note, the radio will not switch off ("${st.toast}")`);
  await go(5.0, 6.3, 180); st = await S(page); ok(st.target === 'frontDoor', `the front door (${st.target})`);
  await page.keyboard.press('KeyE'); await wait(150); ok(/snowing too hard/.test((await S(page)).toast), 'the front door stays shut: "It\'s snowing too hard to go out."');
  await go(7.15, 5.6, 0, -42); st = await S(page); ok(st.target === 'phone', `the phone (${st.target})`);
  await page.keyboard.press('KeyE'); await wait(150); ok(/dial tone/.test((await S(page)).toast), 'the phone is dead');
  await go(8.6, 2.6, 90, 5); await wait(300); await page.screenshot({ path: `${out}/kitchen-window.png` });
  await go(2.5, 1.1, 0, 0); await wait(300); await page.screenshot({ path: `${out}/living-window.png` });
  await go(7.4, 6.0, -78); await wait(300); await page.screenshot({ path: `${out}/hall.png` });
  await go(6.5, 4.0, 60); await wait(300); await page.screenshot({ path: `${out}/kitchen.png` });
  // collision and doorways
  await go(2.4, 1.0, 0); await hold(page, 'KeyW', 2500); st = await S(page); ok(st.pos.z > .3 && st.pos.z < .5, `the window wall stops you (z ${st.pos.z})`);
  await go(1.5, 5.8, 0); await hold(page, 'KeyW', 1800); st = await S(page); ok(st.room === 'living', `walk through the doorway into the living room (${st.room})`);
  await go(4.6, 2.2, 90); await hold(page, 'KeyW', 1800); st = await S(page); ok(st.room === 'kitchen', `and on into the kitchen (${st.room})`);
  ok((await S(page)).steps > 4, 'footsteps play while walking');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- desktop, dev: the whole evening with real E presses, from the note to the present (oven shortened to 1 s)
{
  const { ctx, page, errors } = await open(dev + '?skip=1&quiet=1&oven=1&at=6.45,1.6,0,-5', DESK);
  // stand at (x, z) and look at the middle of a thing's box
  const aim = async (id, x, z) => { await page.evaluate(([id, x, z]) => { const b = dev.TH[id].box, cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2, d = Math.hypot(cx - x, cz - z);
    dev.P = dev.makePlayer(x, z, Math.atan2(cx - x, -(cz - z)), Math.atan2(cy - 1.6, d)); }, [id, x, z]); await wait(160); };
  const use = async (id, x, z, check, msg) => { await aim(id, x, z); const t = (await S(page)).target; await page.keyboard.press('KeyE'); await wait(220); const st = await S(page); ok(t === id && check(st), `${msg} (target ${t}, task ${st.task}, carrying ${st.carry})`); return st; };
  let st;
  await wait(2800); ok(await page.isVisible('#task.on') && /note on the fridge/.test(await page.textContent('#taskTxt')), 'the corner shows the first task: read the note');
  await page.screenshot({ path: `${out}/evening-task.png` });
  ok(!(await S(page)).state.radio, 'the radio is off before the note');
  await use('note', 6.45, 1.6, st => st.mode === 'note' && st.task === 'tree' && st.state.radio, 'E reads the note, the next task is the tree, and the radio in the living room switches itself on');
  await wait(600); { const g = await page.evaluate(() => Snd.bus.radio.g.gain.value); ok(g > .003, `you hear it from the kitchen while you read (gain ${g.toFixed(4)})`); const w = (await S(page)).state.warp; ok(w >= .4, `already out of tune from the first note (warp ${w})`); }
  await page.keyboard.press('KeyE'); await wait(150);
  await use('tree', 4.6, 2.6, st => st.state.tree && st.state.radio && st.task === 'bake', 'lighting the tree moves on to the cookies; the radio plays on');
  { const g = await page.evaluate(() => [Snd.bus.fire.g.gain.value, Snd.bus.radio.g.gain.value]); ok(g[0] > .01 && g[1] > .01, `the fire and the radio are audible in the living room (gains ${g[0].toFixed(3)}, ${g[1].toFixed(3)})`); }
  await use('radio', 3.85, 3.5, st => st.state.radio && /won't turn off/.test(st.toast), 'the radio will not switch off');
  await page.waitForFunction(() => stats().santa.ringing, null, { timeout: 9000 }); await wait(400);
  { const g = await page.evaluate(() => Snd.bus.phone.g.gain.value); ok(g > .003 && (await page.evaluate(() => Snd.played.ring)) >= 1, `the phone rings in the hall, heard from the living room (gain ${g.toFixed(4)})`); }
  await aim('phone', 7.15, 5.6); await wait(250); st = await S(page);
  ok(!st.santa.ringing && st.santa.rang && (await page.evaluate(() => Snd.bus.phone.g.gain.value)) < .003, 'you reach it and it stops, mid-ring');
  await use('phone', 7.15, 5.6, st => /dial tone/.test(st.toast), 'nobody there: not even a dial tone');
  await aim('tray', 8.7, 1.3); ok(/Take the cookies/.test(await page.textContent('#prompt')), `the tray's prompt says what E will do ("${await page.textContent('#promptName')}")`);
  await use('tray', 8.7, 1.3, st => st.carry === 'tray', 'E picks up the tray of cookie dough');
  ok(await page.isVisible('#carry.on') && /cookie tray/.test(await page.textContent('#carry')), 'the corner says what you carry');
  await aim('oven', 7.9, 1.5); await page.screenshot({ path: `${out}/evening-carry-tray.png` });
  await use('fridge', 6.5, 1.6, st => st.carry === 'tray' && st.task === 'bake', 'the fridge does nothing for the evening while the cookies wait');
  await use('oven', 7.9, 1.5, st => st.carry === null && st.oven > 0 && st.task === 'milk', 'E puts the cookies in the oven and the timer starts');
  await page.waitForFunction(() => stats().santa.knocks >= 1, null, { timeout: 3000 }); st = await S(page);
  ok(st.santa.knocks >= 1 && (await page.evaluate(() => Snd.played.knock)) === st.santa.knocks && !st.santa.knockDone, `while the cookies bake, someone pounds on the front door (${st.santa.knocks})`);
  await use('fridge', 6.5, 1.6, st => st.task === 'cookies', 'E pours the milk');
  await wait(1200); st = await S(page); ok(st.oven === -1 && /cookies are ready/.test(st.toast), `the oven rings when the cookies are ready ("${st.toast}")`);
  ok(st.santa.knockDone, 'and the pounding stops');
  { const k = await page.evaluate(() => Snd.played.knock); await wait(1500); ok((await page.evaluate(() => Snd.played.knock)) === k, 'no more knocking'); }
  await use('oven', 7.9, 1.5, st => st.task === 'fire', 'E takes the cookies out of the oven');
  await aim('kitchenTable', 8.7, 2.95); await page.screenshot({ path: `${out}/evening-kitchen-table.png` });
  await use('kitchenTable', 8.7, 2.95, st => st.carry === 'plate', 'E picks up the cookies and milk');
  await use('coffeeTable', 2.0, 3.6, st => st.carry === null && st.task === 'stocking', 'E leaves them on the table by the fire');
  await use('closet', 3.75, 6.0, st => st.carry === 'stocking', 'the hall closet gives you your stocking');
  ok((await S(page)).santa.hands, 'in the hall with the cookies by the fire: handprints on its window');
  await use('mantel', 1.6, 2.3, st => st.carry === null && st.task === 'present', 'E hangs the stocking on the mantel');
  await wait(200); st = await S(page); ok(st.santa.door === 'open' && st.santa.prints && (await page.evaluate(() => Snd.played.doorOpen)) === 1, 'the front door opens by itself, and boot prints lead in');
  await page.waitForFunction(() => stats().santa.door === 'slammed', null, { timeout: 7000 }); ok((await page.evaluate(() => Snd.played.doorSlam)) === 1, 'then it slams');
  await page.evaluate(() => { dev.P = dev.makePlayer(3.6, 3.5, -60 * Math.PI / 180, -18 * Math.PI / 180); }); await wait(300); await page.screenshot({ path: `${out}/evening-fire.png` });
  await use('closet', 3.75, 6.0, st => st.carry === 'present', 'the closet gives you the present');
  await use('bedroom', .6, 5.8, st => st.carry === 'present' && /hands are full/.test(st.toast), 'one thing at a time: your hands are full');
  st = await S(page); ok(st.santa.rattled && (await page.evaluate(() => Snd.played.bedroomRattle)) === 1, 'back down the hall: the handle of your locked bedroom door rattles hard, from inside');
  ok(st.santa.ember < .9 && st.santa.bulbsDead >= 6, `the fire burns down (${st.santa.ember}), the tree lights die (${st.santa.bulbsDead} out)`);
  st = await S(page); ok(st.task === 'present' && /present under the tree/.test(st.taskText) && st.chase.phase === 'off', `the last task: the present under the tree, and nobody is there yet (${st.chase.phase})`);
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- desktop, dev: Santa's sightings with a real camera (seen, looked away from or looked at too long, gone), the walk outside, what they do to the house
{
  const { ctx, page, errors } = await open(dev + '?skip=1&quiet=1&task=milk&oven=99&at=5,5.8,0', DESK);
  const look = async (x, z, t) => { await page.evaluate(([x, z, t]) => { const d = Math.hypot(t[0] - x, t[2] - z); dev.P = dev.makePlayer(x, z, Math.atan2(t[0] - x, -(t[2] - z)), Math.atan2(t[1] - 1.6, d)); }, [x, z, t]); };
  const head = id => page.evaluate(id => { const f = santaFeet(id); return [f[0], f[1] + 1.5, f[2]]; }, id);
  const act = async (x, z, id) => { await page.evaluate(([x, z, id]) => { const b = dev.TH[id].box, cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2, d = Math.hypot(cx - x, cz - z); dev.P = dev.makePlayer(x, z, Math.atan2(cx - x, -(cz - z)), Math.atan2(cy - 1.6, d)); }, [x, z, id]); await wait(150); await page.keyboard.press('KeyE'); await wait(200); return S(page); };
  const sa = async () => (await S(page)).santa;
  await wait(400); let s = await sa(); ok(s.stage === 'lamp' && s.at === 'lamp' && !s.visible && s.sightings === 0, `with the cookies in the oven he stands by the street lamp, unseen (${s.at})`);
  const w0 = (await sa()).warp;
  await look(9, 2.2, await head('lamp')); await wait(700); s = await sa(); ok(s.visible && s.sightings === 1 && s.events.includes('jingle'), 'seen through the kitchen window, with a jingle');
  await page.screenshot({ path: `${out}/santa-lamp.png` });
  await look(9, 2.2, [9, 1.6, 6]); await wait(900); s = await sa(); ok(s.at === null && s.events.includes('vanish'), 'look away: gone');
  await look(9, 2.2, await head('lamp')); await wait(1200); s = await sa(); ok(s.at === null && s.sightings === 1, 'he does not come back in the kitchen');
  await page.evaluate(() => { Object.assign(dev.EV, { oven: -1, baked: true, out: true, milk: true }); }); await wait(300); s = await sa(); ok(s.at === 'forest', 'cookies out: the edge of the forest');
  await look(2.5, 1.0, await head('forest')); await wait(700); s = await sa(); ok(s.sightings === 2 && s.warp > 0 && (await page.evaluate(() => Snd.played.jingle)) === 2, `seen from the living room window, a faint jingle; the carol starts to warp (${s.warp})`);
  await page.screenshot({ path: `${out}/santa-forest.png` });
  await page.waitForFunction(() => stats().santa.events.includes('stare'), null, { timeout: 4000 }); await wait(100); s = await sa();
  ok(s.blackouts === 1 && s.at === 'forest' && s.dark > 0, `keep looking: the lights flicker (${s.dark})`); await page.screenshot({ path: `${out}/santa-stare.png` });
  await page.waitForFunction(() => stats().santa.events.includes('lightsBack'), null, { timeout: 3000 }); await wait(300); s = await sa();
  ok(s.at === null && s.dark === 0 && !s.events.includes('step'), 'the lights steady and he is gone, not closer');
  let st = await S(page); ok(st.santa.warp > w0 && Math.abs(st.state.warp - st.santa.warp) < .01, `the carol has crept further out of tune (${w0} to ${st.santa.warp})`);
  await page.evaluate(() => { dev.EV.placed = true; }); await wait(300); st = await S(page); ok(!st.santa.clockStopped, 'cookies by the fire: the hall clock still ticks while you are in the living room');
  await look(1.5, 5.4, [5, 1.6, 6.2]); await wait(300); st = await S(page);
  ok(st.santa.at === null && st.santa.clockStopped && !st.state.clock, 'you step into the hall for your stocking: the clock stops, and there is nobody to see');
  await page.waitForFunction(() => Snd.played.roofStep >= 3, null, { timeout: 6000 }); st = await S(page); ok(st.santa.walk && st.santa.walk[0] > 6, `heavy footsteps on the roof (${st.santa.walk})`);
  await page.screenshot({ path: `${out}/santa-roof.png` });
  await page.waitForFunction(() => Snd.played.chimney === 1, null, { timeout: 14000 }); ok((await S(page)).santa.events.includes('chimney'), 'they cross to the chimney, and something comes down it');
  await page.evaluate(() => { dev.P = dev.makePlayer(6, 5.6, 0, 0); }); await page.waitForFunction(() => stats().santa.eaten, null, { timeout: 6000 }); st = await S(page);
  ok(st.santa.eaten && st.santa.sightings === 2, 'then, out of sight, the cookies are eaten; you never saw him');
  st = await act(5.6, 5.3, 'clock'); ok(/stopped/.test(st.toast), `the clock has stopped ("${st.toast}")`);
  await page.evaluate(() => { dev.EV.stocking = true; dev.P = dev.makePlayer(1.6, 2.3, -Math.PI / 2, 0); }); await wait(400); st = await S(page);
  ok(st.santa.hallDim && st.santa.at === 'hallEnd', 'the stocking hung: the hall goes dim, and out of sight something stands at the end of it');
  await page.waitForFunction(() => Snd.played.sob >= 1, null, { timeout: 4000 }); st = await S(page);
  ok(st.state.cry && (await page.evaluate(() => Snd.bus.cry.g.gain.value)) > .001, `an old man crying, faintly, from the end of the hall (gain ${(await page.evaluate(() => Snd.bus.cry.g.gain.value)).toFixed(4)})`);
  await look(1.6, 5.8, [9.45, 1.4, 5.8]); await wait(450); st = await S(page);
  ok(st.santa.shadowSeen && st.santa.at === 'hallEnd' && st.santa.blackouts === 1, 'from the hall: his shadow at the far end');
  await page.screenshot({ path: `${out}/santa-hall-shadow.png` });
  await page.waitForFunction(() => stats().santa.blackouts === 2, null, { timeout: 2000 }); await wait(700); st = await S(page);
  ok(st.santa.at === null && st.santa.dark === 0, 'a second later the lights flicker and it is gone');
  ok(!st.state.cry && (await page.evaluate(() => Snd.bus.cry.g.gain.value)) < .001, 'and the crying stops dead');
  await page.evaluate(() => { dev.EV.carry = null; }); st = await act(2.0, 3.6, 'coffeeTable'); ok(/Crumbs/.test(st.toast), 'only crumbs on the plate by the fire');
  await page.evaluate(() => { dev.P = dev.makePlayer(3.6, 3.5, -60 * Math.PI / 180, -18 * Math.PI / 180); }); await wait(300); await page.screenshot({ path: `${out}/santa-eaten.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- desktop, dev: the payoff. Carry the present to the tree (nobody there), put it down; an evil laugh behind you;
// turn round: he is there; he screams and sprints; caught; black; his laugh in the dark; the end card; Play again
{
  const { ctx, page, errors } = await open(dev + '?skip=1&quiet=1&task=present&at=3.75,6.0,0,0', DESK);
  const face = async (x, z, t) => page.evaluate(([x, z, t]) => { const d = Math.hypot(t[0] - x, t[2] - z); dev.P = dev.makePlayer(x, z, Math.atan2(t[0] - x, -(t[2] - z)), Math.atan2(t[1] - 1.6, d)); }, [x, z, t]);
  await wait(300); await page.keyboard.press('KeyE'); await wait(300); let st = await S(page);
  ok(st.carry === 'present' && st.chase.phase === 'off', `the present from the closet; nobody by the tree (${st.chase.phase})`);
  await face(4.3, 2.6, [5, 1.0, 1.0]); await wait(300); st = await S(page); ok(st.target === 'tree' && st.chase.phase === 'off', 'at the tree, nobody there');
  await page.screenshot({ path: `${out}/payoff-tree.png` });
  await page.keyboard.press('KeyE'); await wait(200); st = await S(page); ok(st.carry === null && st.tasksDone === 8 && st.chase.phase === 'set', 'E puts the present under the tree: everything is ready');
  await page.waitForFunction(() => stats().chase.phase === 'wait', null, { timeout: 3000 }); st = await S(page);
  ok((await page.evaluate(() => Snd.played.hoho)) === 1 && !st.state.radio && st.state.hush && !(await page.isVisible('#task.on')), 'a moment later: a laugh behind you, the radio cut off, the house silent');
  ok(st.target === null, 'nothing can be used now');
  await face(4.3, 2.6, [st.chase.x, 1.4, st.chase.z]); await wait(150); st = await S(page);
  ok(st.chase.phase === 'pause' && st.chase.events.includes('payoff'), 'turn round: he is there');
  await page.screenshot({ path: `${out}/payoff-behind.png` });
  await page.waitForFunction(() => stats().chase.phase === 'chase', null, { timeout: 2000 }); ok((await page.evaluate(() => Snd.played.scream)) === 1, 'he screams and comes');
  await wait(220); await page.screenshot({ path: `${out}/chase-coming.png` });
  await page.waitForFunction(() => stats().mode === 'end', null, { timeout: 3000 }); st = await S(page);
  ok(st.chase.outcome === 'caught' && await page.isVisible('#cut.on') && (await page.evaluate(() => Snd.played.cut)) === 1, `caught: cut to black and silence (${st.chase.t} s into his sprint)`);
  await page.waitForFunction(() => Snd.played.lastLaugh === 1, null, { timeout: 3000 }); ok(true, 'his laugh again, in the dark');
  await page.waitForSelector('#end.on', { timeout: 5000 }); ok(/Merry Christmas/.test(await page.textContent('#endTitle')) && await page.isVisible('#again'), 'the end card: "Merry Christmas." and Play again');
  ok(await fits(page, '#end > div'), 'the end card fits 1280x720'); await wait(2500); await page.screenshot({ path: `${out}/end-card.png` });
  await page.click('#again'); await page.waitForFunction(() => window.stats && window.stats().mode !== 'end' && window.stats().chase.phase === 'off');
  { const st = await S(page); ok(st.carry === null && st.chase.events.length === 0 && !(await page.isVisible('#end.on')) && !(await page.isVisible('#cut.on')), 'Play again starts over (the page reloads)'); }
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- desktop, dev: run for the front door: there is no way out
{
  const { ctx, page, errors } = await open(dev + '?skip=1&quiet=1&payoff=1', DESK);
  await page.waitForFunction(() => stats().chase.phase === 'wait', null, { timeout: 3000 }); let st = await S(page);
  await page.evaluate(([x, z]) => { dev.P = dev.makePlayer(dev.P.x, dev.P.z, Math.atan2(x - dev.P.x, -(z - dev.P.z))); }, [st.chase.x, st.chase.z]);
  await page.waitForFunction(() => stats().chase.phase === 'chase', null, { timeout: 2000 });
  await page.evaluate(() => { dev.P = dev.makePlayer(dev.P.x, dev.P.z, Math.atan2(1.5 - dev.P.x, -(5.0 - dev.P.z))); }); await page.keyboard.down('Shift'); await page.keyboard.down('KeyW');
  await page.waitForFunction(() => stats().mode === 'end', null, { timeout: 4000 }); await page.keyboard.up('KeyW'); await page.keyboard.up('Shift'); st = await S(page);
  ok(st.chase.outcome === 'caught' && st.room === 'living', `run and he is on you before you leave the room (${st.chase.t} s)`);
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- desktop, dev: never turn round: he comes anyway
{
  const { ctx, page, errors } = await open(dev + '?skip=1&quiet=1&payoff=1', DESK);
  await page.waitForFunction(() => stats().chase.phase === 'chase', null, { timeout: 9000 }); let st = await S(page);
  ok(!st.chase.events.includes('payoff') && st.chase.events.includes('appear'), 'facing the tree, you never see him; after the laugh he comes anyway');
  await page.waitForFunction(() => stats().mode === 'end', null, { timeout: 3000 }); ok((await S(page)).chase.outcome === 'caught', 'and gets you');
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- phone, dev: no Run button, ever; the end card fits
{
  const { ctx, page, errors } = await open(dev + '?skip=1&quiet=1&payoff=1', PHONE);
  await page.waitForFunction(() => stats().chase.phase === 'wait', null, { timeout: 3000 }); let st = await S(page);
  await page.evaluate(([x, z]) => { dev.P = dev.makePlayer(dev.P.x, dev.P.z, Math.atan2(x - dev.P.x, -(z - dev.P.z))); }, [st.chase.x, st.chase.z]);
  await page.waitForFunction(() => stats().chase.phase === 'chase', null, { timeout: 2000 }); await wait(150); await page.screenshot({ path: `${out}/phone-chase.png` });
  ok(!(await page.isVisible('#run.on')), 'no Run button: there is nowhere to run');
  await page.waitForFunction(() => stats().mode === 'end', null, { timeout: 3000 });
  await page.waitForSelector('#end.on', { timeout: 6000 }); ok(await fits(page, '#end > div'), 'the end card fits 390x844'); await wait(2500); await page.screenshot({ path: `${out}/phone-end.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- phone portrait, release: card, tap to start, the stick walks, a swipe looks
{
  const { ctx, page, errors } = await open(rel, PHONE);
  ok((await page.textContent('#go')) === 'Tap to start' && /Left thumb/.test(await page.textContent('#ctl')), 'phone card says "Tap to start" and shows touch controls');
  ok(await fits(page), 'card fits 390x844'); await page.screenshot({ path: `${out}/phone-start.png` });
  await page.tap('#go'); await wait(500); let st = await S(page); ok(st.mode === 'play' && st.touch, 'a tap starts the game in touch mode');
  const ptr = (type, id, x, y) => page.evaluate(([type, id, x, y]) => document.getElementById('touch').dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 1 })), [type, id, x, y]);
  const p0 = st.pos; await ptr('pointerdown', 1, 90, 700); for (let i = 1; i <= 6; i++) { await ptr('pointermove', 1, 90, 700 - i * 10); await wait(16); }
  ok(await page.isVisible('#stick.on'), 'the stick appears under the thumb'); await wait(900); await ptr('pointerup', 1, 90, 640); await wait(200);
  st = await S(page); const d = Math.hypot(st.pos.x - p0.x, st.pos.z - p0.z); ok(d > .8, `the stick walks you forward (${d.toFixed(2)} m)`);
  const y0 = st.yaw; await ptr('pointerdown', 2, 300, 400); for (let i = 1; i <= 8; i++) { await ptr('pointermove', 2, 300 - i * 12, 400); await wait(16); } await ptr('pointerup', 2, 204, 400); await wait(100);
  st = await S(page); ok(st.yaw < y0 - .3, `a swipe on the right turns the view (${y0} -> ${st.yaw})`);
  ok(!(await page.isVisible('#run.on')), 'no Run button outside the chase');
  await page.screenshot({ path: `${out}/phone-play.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); perfs.phone = st.perf; await ctx.close();
}
// ---- phone, dev: the contextual Interact button
{
  const { ctx, page, errors } = await open(dev + '?skip=1&at=3.85,3.5,180,-15', PHONE); await wait(300);
  ok(await page.isVisible('#act.on') && /radio/i.test(await page.textContent('#act')), 'the Interact button appears with the thing\'s name');
  const b = await page.locator('#act').boundingBox(); ok(b.width >= 100 && b.height >= 60 && b.x + b.width <= 390 && b.y + b.height <= 844, `it is thumb-sized and on screen (${Math.round(b.width)}x${Math.round(b.height)})`);
  await page.tap('#act'); await wait(150); ok((await S(page)).state.radio === true, 'tapping it turns the radio on');
  await page.evaluate(() => { dev.P = dev.makePlayer(5, 5.8, 0, .4); }); await wait(150); ok(!(await page.isVisible('#act.on')), 'it hides when there is nothing to use');
  await page.evaluate(() => { dev.P = dev.makePlayer(6.45, 1.6, 0, -5 * Math.PI / 180); }); await wait(150); await page.tap('#act'); await wait(200);
  ok((await S(page)).mode === 'note' && await fits(page, '#note .paper'), 'the note opens and fits the phone'); await page.screenshot({ path: `${out}/phone-note.png` });
  await page.tap('#note'); await wait(150); ok((await S(page)).mode === 'play', 'a tap puts the note back');
  await wait(2600); { const b = await page.locator('#task').boundingBox(); ok(await page.isVisible('#task.on') && b.x >= 0 && b.y >= 0 && b.x + b.width <= 390, `the task line fits the phone (${Math.round(b.width)} px wide)`); }
  await page.screenshot({ path: `${out}/phone-task.png` });
  ok(errors.length === 0, `no console errors ${errors.join(' | ')}`); await ctx.close();
}
// ---- phone landscape: the card fits and the game runs
{
  const { ctx, page, errors } = await open(rel, LAND);
  ok(await fits(page), 'card fits 844x390'); await page.screenshot({ path: `${out}/landscape-start.png` });
  await page.tap('#go'); await wait(1500); await page.screenshot({ path: `${out}/landscape-play.png` });
  ok((await S(page)).mode === 'play', 'landscape starts'); ok(errors.length === 0, `no console errors ${errors.join(' | ')}`);
  perfs.landscape = (await S(page)).perf; await ctx.close();
}
// ---- phone, with the browser's real rule that sound needs a tap (the other runs switch it off): sound starts from the
// start tap, and the first-time coaching shows walk, look and use, each until you have done it once
{
  const strict = await chromium.launch({ executablePath: exe, args: [...gpu, '--no-sandbox', '--autoplay-policy=user-gesture-required'] });
  const ctx = await strict.newContext(PHONE), page = await ctx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(rel); await page.waitForFunction(() => window.stats && window.stats().perf.drawCalls > 0);
  ok(/tap to put it back/.test(await page.textContent('#note .tap')), 'on a phone the note says how to put it back with a tap');
  await page.locator('#go').tap(); await wait(2200); let st = await S(page);
  ok(st.audio === 'running', `the start tap turns the sound on, under the tap-to-play rule (${st.audio})`);
  ok(st.coach.walk && st.coach.look && !st.coach.use, `a moment in: "drag here to walk" and "swipe here to look" (${JSON.stringify(st.coach)})`);
  await page.screenshot({ path: `${out}/phone-coach.png` });
  const cdp = await ctx.newCDPSession(page), tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  await tp('touchStart', [{ x: 80, y: 700, id: 1 }]); for (let i = 0; i < 20; i++) { await tp('touchMove', [{ x: 80, y: 640, id: 1 }]); await wait(80); } await tp('touchEnd', []); await wait(300);
  st = await S(page); ok(!st.coach.walk && st.coach.look, 'walk with the left thumb: the walk hint goes, the look hint stays');
  await tp('touchStart', [{ x: 300, y: 400, id: 2 }]); for (let i = 1; i <= 15; i++) { await tp('touchMove', [{ x: 300 - i * 12, y: 400, id: 2 }]); await wait(30); } await tp('touchEnd', []); await wait(300);
  st = await S(page); ok(!st.coach.look, 'swipe on the right: the look hint goes');
  ok(errors.length === 0, `no page errors ${errors.join(' | ')}`); await ctx.close(); await strict.close();
}
for (const [k, v] of Object.entries(perfs)) console.log(`perf ${k}`, JSON.stringify(v));
await browser.close();
console.log(`\n${fails ? fails + ' FAILED' : 'all passed'}`);
process.exit(fails ? 1 : 0);
