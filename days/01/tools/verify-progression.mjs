import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, devices } from 'playwright-core';

const evidence = process.argv.find(arg => arg.startsWith('--evidence='))?.slice(11);
const record = process.argv.includes('--record');
if (record && !evidence) throw new Error('--record requires --evidence');
const chrome = await chromium.launch({headless: !record, executablePath: process.env.PW_EXE || '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox',...(record ? ['--kiosk'] : [])]});
const url = new URL('../dev.html',import.meta.url).href;
const design = readFileSync(new URL('../DESIGN.md',import.meta.url), 'utf8');
const [, designTitle, designGoal] = design.match(/browser title both say \*\*(.+)\*\*\.\s+The card's goal reads “([^”]+)”/);
const page = await chrome.newPage({offline:true,viewport:{width:1280,height:720}});
const read = () => page.evaluate(() => window.__snowplow.arcade);
const ready = p => p.waitForFunction(() => {
  if (document.querySelector('#fatal')?.textContent.trim()) throw new Error(document.querySelector('#fatal').textContent);
  return window.__snowplow?.state.camera;
}, null, { timeout: 60_000, polling: 100 });
const shot = (p,name) => evidence && p.screenshot({path:resolve(evidence,name + '.png')});
let recorder;
async function checkIntro(p, viewport, name, { touch = false } = {}) {
  await p.setViewportSize(viewport);
  assert.equal(await p.title(), designTitle);
  const heading = p.locator('header h1');
  assert.equal(await heading.textContent(), designTitle);
  assert.ok(await heading.getByText('Day 1:', { exact: true }).isVisible());
  assert.ok(await p.locator('header').getByText(designGoal.replace(/\s+/g, ' '), { exact: true }).isVisible());
  const title = await p.locator('header').boundingBox();
  if (touch) {
    assert.deepEqual(await p.locator('#start-screen').boundingBox(), {x:0,y:0,...viewport});
    const start = p.getByRole('button', {name:'Tap to start'}), cta = await start.boundingBox();
    assert.ok(title.x >= 0 && title.y >= 0 && title.x + title.width <= viewport.width &&
      title.y + title.height <= viewport.height, 'the touch title fits inside the viewport');
    assert.ok(await start.isEnabled() && cta.height >= 48 && cta.x >= title.x && cta.y >= title.y &&
      cta.x + cta.width <= title.x + title.width && cta.y + cta.height <= title.y + title.height,
    'the large start button fits inside the touch title card');
  } else {
    const hud = await p.locator('#gauges').boundingBox();
    assert.ok(title.x + title.width <= hud.x || title.y + title.height <= hud.y ||
      hud.x + hud.width <= title.x || hud.y + hud.height <= title.y,
    `intro title does not overlap the HUD at ${viewport.width}×${viewport.height}`);
  }
  await shot(p,name);
}

async function tick(p, ticks) {
  const error = await p.evaluate(ticks => window.__dev.fast(ticks), ticks);
  assert.equal(error, null);
}

async function checkCompass(p, { width, height }, minSize) {
  const marker = await p.locator('#last-bauble').boundingBox();
  assert.ok(marker && marker.width >= minSize && marker.height >= minSize, 'compass is large enough to read');
  assert.ok(marker.x >= 0 && marker.y >= 0 && marker.x + marker.width <= width && marker.y + marker.height <= height);
  assert.ok(Math.min(marker.x, marker.y, width - marker.x - marker.width, height - marker.y - marker.height) <= 24,
    'off-screen compass stays inside the viewport edge');
  for (const selector of ['#gauges', '#stick', '#now-playing']) {
    const hud = await p.locator(selector).boundingBox();
    assert.ok(!hud || marker.x >= hud.x + hud.width || marker.x + marker.width <= hud.x ||
      marker.y >= hud.y + hud.height || marker.y + marker.height <= hud.y, `compass clears ${selector}`);
  }
}

async function compassShot(p, name) {
  if (!evidence) return;
  await p.waitForFunction(() => Number(getComputedStyle(document.querySelector('#last-bauble svg')).opacity) >= .8);
  await shot(p, name);
}
async function stage(p, pose, changes) {
  await p.evaluate(({ pose, changes }) => window.__dev.stage(pose, changes), { pose, changes });
}
function approach(p,token,length) {
  return p.evaluate(({token,length}) => {
    const g = window.__snowplow;
    for (let i = 0; i < 12; i++) {
      const yaw = i * Math.PI / 6, fx = Math.sin(yaw), fz = Math.cos(yaw);
      if ([length,2.2,1.3,.5,0].some(d => g.blocked(token.x - fx*d,token.z - fz*d,yaw))) continue;
      if (fz > 0 && g.jumpRamps.some(r => {
        const delta = (token.z - r.z) / fz;
        return delta >= 0 && delta <= length && Math.abs(token.x - fx * delta - r.x) < r.half;
      })) continue;
      return { x:token.x - fx*length,z:token.z - fz*length,yaw };
    }
    return null;
  },{token,length});
}
async function stepUntil(test, arg, limit) {
  const reached = await page.evaluate(({ test, arg, limit }) => {
    const predicate = Function('return (' + test + ')')();
    const game = window.__dev;
    for (let i = 0; i < limit; i += 6) {
      if (predicate(game, arg)) return true;
      const error = game.fast(6);
      if (error) throw new Error(error);
    }
    return predicate(game, arg);
  }, { test: String(test), arg, limit });
  assert.ok(reached, `milestone for ${JSON.stringify(arg)} within ${limit} ticks`);
}
try {
  await page.goto(url + '?at=23');
  await ready(page);
  assert.equal(await page.locator('#gauges b').innerText(), '23/24');
  assert.deepEqual(await page.evaluate(() => window.__dev.arcade.tokens.filter(t =>
    !window.__dev.arcade.collected.includes(t.id)).map(t => t.id)), [4]);
  assert.ok(await page.locator('#last-bauble').isHidden(), 'the jump link starts a fresh compass timer');
  await tick(page, 2640);
  assert.ok(await page.locator('#last-bauble').isHidden(), 'no compass in the first 44 seconds');
  await tick(page, 60);
  assert.ok(await page.locator('#last-bauble').isVisible(), 'the jump link compass appears at 45 seconds');
  await page.goto(url + '?at=24');
  await ready(page);
  assert.equal(await page.locator('#gauges b').innerText(), '24/24');
  await tick(page, 120);
  assert.deepEqual(await page.evaluate(() => {
    const { pending, delivering, active, mounted, treeLit } = window.__dev.festival;
    return { pending, delivering, active, mounted, treeLit };
  }), { pending: true, delivering: false, active: false, mounted: 0, treeLit: false },
    'the jump link waits outside the plaza until the player drives in');
  assert.ok(await page.locator('#festival-return').isVisible());
  await shot(page,'at24-before-driving');
  await page.keyboard.down('KeyW');
  await stepUntil(game => game.festival.delivering, 'drive into the plaza from the jump link', 180);
  await page.keyboard.up('KeyW');
  assert.ok(await page.locator('#festival-return').isHidden());
  await shot(page,'at24-delivery');
  await stepUntil(game => game.festival.active, 'jump link festival', 480);
  assert.deepEqual(await page.evaluate(() => [window.__dev.festival.mounted, window.__dev.festival.treeLit]), [24, true]);
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#festival')).opacity) > .95);
  await shot(page,'at24-festival');
  await page.goto(url + '?at=0');
  await ready(page);
  await checkIntro(page,{width:1280,height:720},'desktop-intro');
  assert.ok(await page.locator('#stick').isHidden(), 'desktop keyboard layout hides the touch stick');
  assert.ok(await page.locator('.keyboard-instructions').isVisible());
  assert.ok(await page.locator('#tap-to-start').isHidden(), 'desktop needs no tap prompt');
  await tick(page, 2700);
  assert.ok(await page.locator('#last-bauble').isHidden(), 'no compass when multiple baubles remain');
  const {tokens: baubles} = await read();
  const tree = await page.evaluate(() => window.__dev.treeSpot);
  const ramps = await page.evaluate(() => window.__dev.jumpRamps);
  assert.equal(baubles.length, 24);
  assert.equal(await page.locator('#bauble-slots i').count(), 24);
  assert.equal(await page.locator('#bauble-slots [data-filled]').count(), 0);
  await page.evaluate(() => window.__dev.fast(0));
  const treeLit = () => page.evaluate(() => window.__dev.festival.treeLit);
  assert.equal(await treeLit(), false, 'the tree lights and topper are off at 0/24');
  await shot(page,'tree-unlit');
  const last = baubles[4];
  const compass = page.locator('#last-bauble');
  const far = await approach(page, {x:-25,z:-25}, 2);
  assert.ok(far, 'clear compass fixture across the island');
  for (const token of [...baubles.filter(t => t !== last), last]) {
    const ramp = ramps[token.ramp];
    const pose = ramp ? {x:ramp.x,z:ramp.z - ramp.run - 3.4,yaw:0} : await approach(page,token,3.4);
    assert.ok(pose, `stock approach to bauble ${token.id}`);
    if (token === last) {
      await stage(page, far);
      await tick(page, 2600);
      assert.ok(await compass.isHidden(), 'no compass before 45 seconds with one left');
      await tick(page, 100);
      assert.ok(await compass.isVisible(), 'compass appears at 45 seconds with one left');
      await checkCompass(page, { width: 1280, height: 720 }, 90);
      const point = await compass.boundingBox();
      const pointsDown = await compass.locator('.direction').evaluate(arrow => new DOMMatrix(getComputedStyle(arrow).transform).b > .9);
      assert.ok(point.y + point.height > 690 && pointsDown, 'compass points down the screen toward the off-screen bauble');
      const opacities = await compass.locator('svg').evaluate(svg => svg.getAnimations()[0].effect.getKeyframes().map(k => Number(k.opacity)));
      assert.deepEqual(opacities, [.45, .9], 'compass pulses softly without disappearing');
      await compassShot(page,'last-bauble-compass');
    }
    if (ramp) {
      await stage(page,{x:token.x + 3,z:token.z,yaw:-Math.PI / 2});
      await page.keyboard.down('KeyW');
      await stepUntil((game,token) => game.state.x < token.x - .35,token,130);
      await page.keyboard.up('KeyW');
      assert.ok(!(await read()).collected.includes(token.id), 'driving under an airborne bauble does not collect it');
    }
    await stage(page,pose);
    await page.keyboard.down('KeyW');
    if (ramp && token.ramp === 0) {
      await stepUntil((game,z) => game.state.z > z - 3,ramp.z,240);
      assert.ok(await page.getByText('Jump the ramp!').isVisible());
      await shot(page,'ramp-arc-and-bauble');
      await shot(page,'frost-silver-ramp');
    }
    await stepUntil((game,id) => game.arcade.collected.includes(id),token.id,300);
    await page.keyboard.up('KeyW');
    await stepUntil(game => !game.arcade.revealing,token.id,60);
    const progress = await read();
    assert.equal(await page.locator('#bauble-slots [data-filled]').count(),progress.baubles);
    assert.ok(await page.locator(`#bauble-slots i:nth-child(${token.id + 1})`).getAttribute('data-filled') !== null);
    assert.equal(await page.evaluate(() => window.__dev.festival.mounted),0,'the tree remains undecorated');
    if (progress.baubles === 6) await shot(page,'slots-partly-filled');
  }
  assert.equal(await page.locator('#gauges b').innerText(),'24/24');
  assert.ok(await compass.isHidden(), 'compass clears on the last pickup');
  assert.ok(await page.locator('#festival-return').isVisible());
  assert.match(await page.locator('#festival-return').textContent(), /Drive to the Christmas tree/);
  await shot(page,'return-to-christmas-tree');
  if (record) {
    recorder = spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-thread_queue_size','128',
      '-video_size','1280x720','-framerate','30','-f','x11grab','-draw_mouse','0','-i',process.env.DISPLAY || ':0',
      '-c:v','libx264','-preset','ultrafast','-threads','2','-pix_fmt','yuv420p',resolve(evidence,'festival.mp4')],{stdio:['pipe','ignore','inherit']});
    await page.waitForTimeout(600);
  }
  const yaw = Math.atan2(tree.x - last.x,tree.z - last.z);
  await stage(page,{x:last.x,z:last.z,yaw});
  await page.keyboard.down('KeyW');
  await stepUntil(game => game.festival.delivering,'enter the square',360);
  await page.keyboard.up('KeyW');
  await stepUntil(game => game.festival.mounted >= 5,'tree delivery',180);
  assert.equal(await page.locator('.flying-bauble').count(),1,'one ornament is in flight');
  assert.ok(await page.locator('#bauble-slots [data-filled]').count() < 24,'slots empty as ornaments launch');
  assert.equal(await page.evaluate(() => window.__dev.festival.active),false,'the festival waits for delivery');
  assert.equal(await treeLit(), false, 'the tree remains unlit during delivery');
  await shot(page,'tree-delivery');
  if (record) {
    await page.evaluate(() => window.__dev.resume());
    await page.waitForFunction(() => window.__dev.festival.active);
  } else {
    await stepUntil(game => game.festival.active,'finish delivery',420);
  }
  assert.equal(await page.evaluate(() => window.__dev.festival.mounted),24);
  assert.equal(await treeLit(), true, 'the tree lights and topper turn on with the festival');
  assert.equal(await page.locator('#bauble-slots [data-filled]').count(),0);
  await page.evaluate(() => window.__dev.resume());
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#festival')).opacity) > .95);
  await shot(page,'festival');
  if (recorder) {
    recorder.stdin.end('q\n');
    assert.equal((await once(recorder,'exit'))[0],0);
    recorder = null;
  }
  await page.reload();
  await ready(page);
  assert.equal(await page.locator('#bauble-slots [data-filled]').count(),0,'reload empties the slots');
  console.log('Dev jump links: 0/24 fresh, 23/24 with the 45-second Frost silver compass, 24/24 outside the plaza until driving in triggers delivery and a lit festival.');
  console.log('All 24 baubles collected with the stock truck, including Frost silver and three other ramp pickups. All 24 flew to the tree before the festival started.');

  const phone = await chrome.newContext({...devices['iPhone 13'],offline:true});
  const mobile = await phone.newPage(), cdp = await phone.newCDPSession(mobile);
  await mobile.addInitScript(() => {
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } });
  });
  await mobile.goto(url);
  await ready(mobile);
  const startScreen = mobile.locator('#start-screen');
  for (const viewport of [{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:844,height:390}]) {
    await checkIntro(mobile,viewport,`phone-intro-${viewport.width}`,{touch:true});
    assert.ok(await mobile.locator('.touch-instructions').isVisible());
    assert.equal(await mobile.locator('.touch-instructions').textContent(), 'Push the stick where you want to go.');
    assert.equal(await mobile.locator('#tap-to-start').textContent(), 'Tap to start');
    assert.ok(await mobile.locator('#tap-to-start').isVisible());
  }
  await mobile.setViewportSize({width:390,height:844});
  const touch = (type,touchPoints) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const stickBox = await mobile.locator('#stick').boundingBox();
  const firstPoint = {x:stickBox.x + stickBox.width / 2,y:stickBox.y + stickBox.height / 2,id:1};
  assert.equal(await mobile.evaluate(() => window.__dev.music), undefined, 'music waits for a gesture');
  await tick(mobile,0);
  await touch('touchStart',[firstPoint]);
  assert.equal(await mobile.evaluate(() => window.__dev.music), undefined, 'touch start does not attempt to unlock audio');
  await touch('touchMove',[{...firstPoint,x:firstPoint.x + stickBox.width * .35}]);
  await tick(mobile,60);
  assert.equal(await mobile.evaluate(() => window.__dev.state.speed), 0, 'the stick cannot drive before a tap');
  await mobile.waitForTimeout(550);
  await touch('touchEnd',[]);
  assert.equal(await mobile.evaluate(() => window.__dev.music), undefined, 'releasing a held drag does not unlock audio');
  assert.ok(await mobile.locator('#tap-to-start').isVisible());
  await touch('touchStart',[firstPoint]);
  await mobile.waitForTimeout(550);
  await touch('touchEnd',[]);
  assert.equal(await mobile.evaluate(() => window.__dev.music), undefined, 'a stationary long press is not a tap');
  assert.ok(await mobile.locator('#tap-to-start').isVisible());
  await mobile.evaluate(() => window.__dev.resume());
  await mobile.touchscreen.tap(firstPoint.x,firstPoint.y);
  await mobile.locator('#tap-to-start').waitFor({state:'hidden'});
  assert.ok(await startScreen.isHidden(), 'the start overlay fades away after the tap');
  await mobile.waitForFunction(() => {
    const music = window.__dev.music;
    return music?.active && music.notes > 0 && music.level > .001;
  }, null, {timeout:20_000,polling:100});
  assert.equal(await mobile.evaluate(() => navigator.audioSession.type), 'playback');
  await shot(mobile,'phone-intro-dismissed-390');
  console.log('Mobile start card: holding or dragging the stick does not start the game; a quick tap starts the carols and enables steering.');
  const revealing = await mobile.evaluate(async () => {
    const game = window.__dev;
    await game.go(1, {policy:{scenario:'plow'}});
    try {
      for (let i = 0; i < 300 && !game.arcade.revealing; i++) {
        const error = game.fast(1, {draw:false});
        if (error) throw new Error(error);
      }
      return game.arcade.revealing;
    } finally {
      game.bot.stop();
    }
  });
  assert.ok(revealing, 'the stock plow reaches its first reveal within 300 fixed ticks');
  const pickup = mobile.locator('#bauble-banner');
  assert.ok(await pickup.isVisible(), 'the first reveal shows its banner');
  await pickup.evaluate(e => Promise.all(e.getAnimations().map(a => a.finished)));
  const pickupBox = await pickup.boundingBox(), pickupHud = await mobile.locator('#gauges').boundingBox();
  assert.ok(await startScreen.isHidden() && pickupBox && pickupHud && pickupBox.x >= 0 && pickupBox.y >= 0 &&
    pickupBox.x + pickupBox.width <= 390 && pickupBox.y + pickupBox.height <= pickupHud.y,
  'the first pickup banner fits above the portrait HUD after the start card is dismissed');
  await shot(mobile,'phone-first-pickup-390');
  console.log('Portrait first-pickup banner: reached the reveal in fixed ticks and verified it fits above the HUD.');
  const mobileState = () => mobile.evaluate(() => window.__dev.state);
  for (const viewport of [{width:390,height:664},{width:664,height:390}]) {
    await mobile.setViewportSize(viewport);
    const portrait = viewport.width < viewport.height;
    const label = portrait ? 'portrait' : 'landscape';
    const heading = portrait ? Math.PI * .75 : Math.PI * .25;
    const lane = await mobile.evaluate(heading => {
      const game = window.__dev;
      for (const x of [-22, 22, -15, 15]) for (const z of [18, -18, 12, -12, 24, -24]) {
        const roomToTurn = Array.from({length: 12}, (_, i) => i * Math.PI / 6).every(yaw =>
          [0, 1.5, 3].every(d => !game.blocked(x + d * Math.sin(yaw), z + d * Math.cos(yaw), yaw)));
        const lane = Array.from({length: 14}, (_, i) => i * .5).every(d =>
          !game.blocked(x + d * Math.sin(heading), z + d * Math.cos(heading), heading));
        if (roomToTurn && lane) return {x,z};
      }
    },heading);
    assert.ok(lane, `open space to test touch driving in ${label}`);
    await stage(mobile,{...lane,yaw:heading},{collected:[0,1,2,3,4,5]});
    const stick = await mobile.locator('#stick').boundingBox();
    const hud = await mobile.locator('#gauges').boundingBox();
    assert.ok(hud.x >= 0 && hud.y >= 0 && hud.y + hud.height < stick.y &&
      hud.x + hud.width <= viewport.width, `the collection is visible above the ${label} stick`);
    const point = power => ({
      x:stick.x + stick.width * (.5 + (portrait ? power : 0) * .38),
      y:stick.y + stick.height * (.5 + (portrait ? 0 : power) * .38),
      id:1
    });
    await tick(mobile,0);
    await touch('touchStart',[point(.05)]);
    const music = mobile.locator('#now-playing');
    await mobile.evaluate(() => window.__dev.resume());
    await music.waitFor({ state: 'visible' });
    await tick(mobile,18);
    assert.ok((await mobileState()).speed < .05, 'the center deadzone prevents drift');
    await touch('touchMove',[point(.45)]);
    await tick(mobile,24);
    const slow = (await mobileState()).speed;
    await touch('touchEnd',[]);
    await stage(mobile,{...lane,yaw:heading});
    await touch('touchStart',[point(.98)]);
    await tick(mobile,24);
    assert.ok(slow > .2 && (await mobileState()).speed > slow * 1.5, 'pushing farther drives faster');
    await touch('touchEnd',[]);

    await stage(mobile,{...lane,yaw:heading + Math.PI - .08});
    await touch('touchStart',[point(.98)]);
    await tick(mobile,210);
    const {yaw,vx,vz,direction:[cx,cy,cz]} = await mobileState();
    assert.ok(Math.cos(yaw - heading) > .96, `the truck turns around to face the stick direction in ${label}`);
    assert.ok(vx * Math.sin(yaw) + vz * Math.cos(yaw) > 1, 'the truck drives forward rather than reversing');
    const screenX = -cz * vx + cx * vz, screenY = -cy * (-cx * vx - cz * vz);
    assert.ok(portrait ? screenX > Math.abs(screenY) * 3 : screenY > Math.abs(screenX) * 3,
      `the truck travels in the pushed screen direction in ${label}`);
    await music.waitFor({ state: 'visible' });
    assert.equal(await music.textContent(),'Silent Night');
    const song = await music.boundingBox();
    assert.ok(song.x >= 0 && song.y >= 0 && song.x + song.width <= viewport.width && song.y + song.height < hud.y,
      `now playing fits above the ${label} controls`);
    assert.equal(await mobile.locator('#touch-controls button').count(),0,'touch has no pause button');
    await shot(mobile,`phone-${label}`);
    await touch('touchEnd',[]);
    await tick(mobile,120);
    assert.ok((await mobileState()).speed < .12, 'the truck coasts to a stop after release');
  }
  await stage(mobile, far, {collected: baubles.filter(t => t !== last).map(t => t.id)});
  for (const viewport of [{width:320,height:568},{width:844,height:390}]) {
    await mobile.setViewportSize(viewport);
    await tick(mobile, 2700);
    await checkCompass(mobile, viewport, 60);
    await compassShot(mobile,`phone-compass-${viewport.width}`);
  }
  await phone.close();
  console.log('Chrome iPhone 13 emulation: screen-relative steering, forward U-turns, proportional throttle, deadzone, coasting and now-playing HUD verified in portrait and landscape.');
  console.log('The last-bauble compass appeared after 45 seconds, pointed toward the last pickup and cleared on collection; it fit both phone orientations.');
  await page.setViewportSize({width:640,height:281});
  await stage(page,{ x: tree.x + 4, z: tree.z + 4, yaw: 0 },{ collected: baubles.map(t => t.id) });
  await stepUntil(game => game.festival.active, 'short viewport festival', 480);
  const shortFestival = page.locator('#festival');
  assert.ok(await shortFestival.isVisible(), 'the festival card is visible after delivery');
  const card = await shortFestival.boundingBox(), hud = await page.locator('#gauges').boundingBox();
  assert.ok(card.y + card.height < hud.y && card.y + card.height <= 281, 'the festival card clears the HUD at 640×281');
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#festival')).opacity) > .95);
  await shot(page,'festival-short');
  console.log('Tree lights and topper stayed off at 0/24 and during delivery; they switched on at the festival.');
  console.log('Desktop intro/HUD separation: 1280×720. Touch title fits: 320×568, 390×844, 568×320 and 844×390. Festival/HUD separation: 640×281.');
} finally {
  if (recorder) recorder.stdin.end('q\n');
  await chrome.close();
}
