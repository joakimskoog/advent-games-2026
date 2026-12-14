// =====================================================================================
//  Dev only (dev.html): jump links and tools. The release build leaves this file out.
//  ?skip=1  start at once      ?at=cabin  by the porch     ?at=inside  inside, cold and dark
//  ?at=ready  inside with firewood and decorations     ?at=lights  fire lit, tree done, by the tree
//  ?at=payoff  switch the lights on now   ?at=end  the end card   ?at=sheet  the reference line-up
//  ?at=pond  on the ice    ?moments=N  N little moments already found
//  ?at=bench|angel|chair  start a pose    ?at=friends  the payoff with every friend    ?done=1  all tasks but the lights done
//  ?bot=full|speed|masher  the autopilot plays    ?fast=N  time scale    ?hud=1  perf overlay
//  ?trailer=1  the trailer (src/15_trailer_dev.js, tools/trailer.mjs)
// =====================================================================================
function devPlace(x, z, heading = PI) { Object.assign(pl, makePlayer(W, x, z, heading)); placeCamera(1, true); }
function devSetup() {
  if (params.get('trailer') === '1') return setupTrailer();
  const at = params.get('at') || '';
  if (params.get('fast')) game.scale = +params.get('fast');
  if (params.get('bot')) bot = makeBot(params.get('bot'));
  if (params.get('hud') === '1') $('devhud').classList.add('on');
  const nm = +(params.get('moments') || 0); for (const k of MOMENTS.slice(0, nm)) { st.moments[k] = true; if (k === 'snowman') st.snow = 3; }
  const allDone = () => { for (const k of ORN) { if (st.orn[k] !== 2) st.hungOrder.push(k); st.orn[k] = 2; } st.hangT = 9; st.lant.fill(true); st.cocoa = true; st.kettle = 5; };
  const C = CABIN, inside = [C.x + .6, C.z + .6];
  if (at === 'cabin') devPlace(W.door.x, W.porch.z1 + 2.2, 0);
  if (at === 'pond') devPlace(POND.x + 3, POND.z, -PI / 2);
  if (params.get('done') === '1') allDone();
  if (at === 'friends') { for (const k of ['robin', 'rabbit', 'birds']) st.moments[k] = true; st.seeds = 2; birdsArrive(); for (const b of game.birds) b.t = 9; }
  if (at === 'inside' || at === 'ready' || at === 'lights' || at === 'payoff' || at === 'end' || at === 'friends') {
    st.visited = true; devPlace(...inside, PI * 1.25); game.cut = 1;
    if (at === 'ready') { st.wood = true; st.box = true; }
    if (at === 'lights' || at === 'payoff' || at === 'end' || at === 'friends') { allDone(); st.fire = true; st.fireT = 9; st.tree = true; st.treeT = 9; Snd.fire = 1; devPlace(W.inter.tree.x + 1, W.inter.tree.z + .6, -PI / 2); }
  }
  if (at === 'sheet') sheet();
  game.noIntro = params.has('skip') || params.has('at') || params.has('bot');   // dev starts skip the opening descent
  if (params.get('skip') === '1' || (at && at !== 'sheet')) start();
  if (at === 'bench') { devPlace(W.bench.stand.x, W.bench.stand.z, W.bench.heading); start(); storyAct(st, W, 'bench'); pl.lock = st.lockNext; for (const e of st.events) onStory(e); st.events.length = 0; }
  if (at === 'angel') { const a = W.inter.angel; devPlace(a.x, a.z + 1, 0); start(); storyAct(st, W, 'angel'); pl.lock = st.lockNext; for (const e of st.events) onStory(e); st.events.length = 0; }
  if (at === 'chair') { st.visited = true; st.fire = true; st.fireT = 9; st.mug = true; st.kettle = 5; Snd.fire = 1; const c = W.room.chair; devPlace(c.x + Math.sin(c.face) * .9, c.z - Math.cos(c.face) * .9, c.face); game.cut = 1; start(); storyAct(st, W, 'chair'); pl.lock = st.lockNext; for (const e of st.events) onStory(e); st.events.length = 0; }
  if (at === 'payoff' || at === 'end' || at === 'friends') { storyAct(st, W, 'tree'); for (const e of st.events) onStory(e); st.events.length = 0; if (at === 'end') { game.payT = PAY.end - .3; st.lightsT = game.payT; devPlace(W.door.x, W.porch.z1 + 1.7, 0); } }
}
// the locked reference: the traveler, robin, rabbit, snowman, a pine and the cabin in the game's own light
function sheet() {
  const c = W.spots.snowman; st.snow = 3; st.snowT = 9; st.moments.rabbit = true; st.rabbitT = 99;
  game.free = true; start(); game.mode = 'free'; IN.enabled = false; $('hud').classList.remove('on'); document.body.classList.add('nopad');
  devPlace(c.x + 1.6, c.z + .4, PI * .8);
  game.sheet = true;
}
let devT = 0;
function devFrame(dt) {
  if (game.cover) Object.assign(cam, game.cover);   // tools/cover.mjs holds the camera still
  if (game.sheet) { cam.tx = W.snowmanAt.x - 1.2; cam.tz = W.snowmanAt.z - 1.5; cam.ty = .8; cam.halfH = viewHalfH(70, 6.5); }
  devT -= dt; if (devT > 0 || !$('devhud').classList.contains('on')) return; devT = .5;
  const s = stats(), p = s.perf;
  $('devhud').textContent = `${p.fps} fps  p95 ${p.frameMs.p95} ms  cpu ${p.cpuMs.p50}/${p.cpuMs.p95} ms\n${p.drawCalls} draws  ${p.tris} tris  ${p.lights} lights  ${p.canvas.join('x')} q${p.quality}\n${s.player.x},${s.player.z} ${s.player.surface} ${s.player.speed} m/s  ${s.mode}`;
}
// render cost of one frame, waited for on the GPU (n frames, mean ms)
function bench(n = 60) {
  const gl = G.gl, px = new Uint8Array(4);
  render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t0 = performance.now(); for (let i = 0; i < n; i++) { render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  return +((performance.now() - t0) / n).toFixed(3);
}
window.dev = { get W() { return W; }, get pl() { return pl; }, get st() { return st; }, game, cam, G, get SC() { return SC; }, bench, devPlace, storyAct, onStory, scene, M, act: id => { if (storyAct(st, W, id)) { pl.lock = st.lockNext || STORY_T.lockShort; for (const e of st.events) onStory(e); st.events.length = 0; return true; } return false; } };
