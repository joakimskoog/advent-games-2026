// =====================================================================================
//  The autopilot (tests, perf runs, dev.html?bot=1): A* on a 0.5 m grid around the colliders,
//  then a stick pointed at the next waypoint. 'full' does every little moment on the way;
//  'speed' only the tasks, as directly as it can (the speedrunner); 'masher' walks straight at
//  each goal with the action held down. DOM-free.
// =====================================================================================
const NAV = { s: .35, x0: -27 };
NAV.n = Math.ceil(-2 * NAV.x0 / NAV.s);
function navGrid(W) {
  if (W.nav) return W.nav;
  const n = NAV.n, g = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = NAV.x0 + (i + .5) * NAV.s, z = NAV.x0 + (j + .5) * NAV.s; g[j * n + i] = blockedAt(W, x, z, PL.r + .03) ? 1 : 0; }
  return (W.nav = g);
}
const navCell = (x, z) => [clamp(Math.floor((x - NAV.x0) / NAV.s), 0, NAV.n - 1), clamp(Math.floor((z - NAV.x0) / NAV.s), 0, NAV.n - 1)];
const navPos = (i, j) => [NAV.x0 + (i + .5) * NAV.s, NAV.x0 + (j + .5) * NAV.s];
function navFree(g, i, j) { return i >= 0 && j >= 0 && i < NAV.n && j < NAV.n && !g[j * NAV.n + i]; }
function navNearestFree(g, i, j) {
  if (navFree(g, i, j)) return [i, j];
  for (let r = 1; r < 8; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) if (Math.max(Math.abs(di), Math.abs(dj)) === r && navFree(g, i + di, j + dj)) return [i + di, j + dj];
  return [i, j];
}
// A* from (x0, z0) to (x1, z1); a list of [x, z] waypoints, or null
function navPath(W, x0, z0, x1, z1) {
  const g = navGrid(W), n = NAV.n;
  const [si, sj] = navNearestFree(g, ...navCell(x0, z0)), [ti, tj] = navNearestFree(g, ...navCell(x1, z1));
  const N = n * n, cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const h = (i, j) => Math.hypot(i - ti, j - tj);
  const s = sj * n + si, t = tj * n + ti; cost[s] = 0; push(s, h(si, sj));
  while (heap.length) {
    const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === t) break;
    const i = k % n, j = (k / n) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const a = i + di, b = j + dj; if (!navFree(g, a, b)) continue;
      if (di && dj && (!navFree(g, i + di, j) || !navFree(g, i, j + dj))) continue;
      const kk = b * n + a, c = cost[k] + (di && dj ? 1.4142 : 1);
      if (c < cost[kk]) { cost[kk] = c; from[kk] = k; push(kk, c + h(a, b)); }
    }
  }
  if (from[t] < 0 && s !== t) return null;
  const out = []; for (let k = t; k >= 0; k = from[k]) { out.push(navPos(k % n, (k / n) | 0)); if (k === s) break; }
  out.reverse();
  // drop waypoints you can see past (a straight walk between them stays clear)
  const clear = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(L / .25); for (let q = 1; q < m; q++) { const [ci, cj] = navCell(a[0] + (b[0] - a[0]) * q / m, a[1] + (b[1] - a[1]) * q / m); if (!navFree(g, ci, cj)) return false; } return true; };
  const sm = [out[0]]; for (let k = 1; k < out.length; k++) if (k === out.length - 1 || !clear(sm[sm.length - 1], out[k + 1])) sm.push(out[k]);
  sm.push([x1, z1]);
  return sm;
}
function botPlan(kind) {
  // the tasks in a sensible order round the clearing; 'full' adds every little moment on the way
  if (kind === 'full') return ['sign', 'lant0', 'angel', 'bell', 'lant1', 'cane', 'robin', 'rabbit', 'bow', 'lant2', 'snowman', 'snowman', 'snowman', 'box', 'bench', 'lant3', 'lant4',
    'enter', 'kettle', 'drift', 'seeds', 'wood', 'bauble', 'skate', 'robin', 'enter', 'fire', 'kettle', 'tree', 'tree', 'kettle', 'chair', 'tree'];
  return ['lant0', 'lant1', 'cane', 'lant2', 'bow', 'box', 'lant3', 'lant4', 'enter', 'kettle', 'drift', 'wood', 'bauble', 'enter', 'fire', 'kettle', 'tree', 'tree', 'kettle', 'chair', 'tree'];
}
const BOT_WAITS = { kettle: 1, tree: 1, chair: 1, robin: 1, snowman: 1, rabbit: 1, bench: 1, bell: 1, fire: 1 };   // things that come back after a moment
function makeBot(kind = 'full') { return { kind, plan: botPlan(kind), i: 0, path: null, wp: 0, wait: 0, stuck: 0, lastD: 1e9, done: false, repath: 0, mash: 0 }; }
// one frame of the bot: a stick and whether to press the button
function botInput(bot, W, S, p, dt) {
  const out = { sx: 0, sy: 0, act: false };
  if (bot.done || bot.i >= bot.plan.length) { bot.done = true; return out; }
  if (bot.wait > 0) { bot.wait -= dt; return out; }
  const task = bot.plan[bot.i];
  let goal, reach;
  if (task === 'enter') { goal = { x: CABIN.x + .6, z: CABIN.z + .2 }; reach = .6; }
  else if (task === 'skate') {   // glide round the pond until it counts as a moment (or give up after a while)
    bot.skateT = (bot.skateT || 0) + dt;
    if (S.moments.skate || bot.skateT > 25) { bot.i++; bot.path = null; return out; }
    if (p.surface === 'ice') { const dx = p.x - POND.x, dz = p.z - POND.z, d = Math.hypot(dx, dz) || 1, tx = -dz / d + dx / d * (2.6 - d) * .4, tz = dx / d + dz / d * (2.6 - d) * .4, [sx, sy] = worldToStick(tx, tz), l = Math.hypot(sx, sy) || 1; out.sx = sx / l; out.sy = sy / l; return out; }
    goal = { x: POND.x + 2.6, z: POND.z }; reach = .3;
  }
  else { const it = W.inter[task]; goal = it; reach = Math.min(it.reach - .35, 1.1); }
  const d = Math.hypot(goal.x - p.x, goal.z - p.z);
  if (task === 'enter' && inRoom(p.x, p.z, .6)) { bot.i++; bot.path = null; return out; }
  if (task !== 'enter' && task !== 'skate' && d <= reach + .25) {
    const pick = pickInter(W, S, p);
    if (pick && pick.id === task) { out.act = true; bot.i++; bot.path = null; bot.wait = task === 'snowman' ? .8 : task === 'rabbit' ? 1.0 : task === 'angel' ? STORY_T.angel + .2 : task === 'bench' ? STORY_T.bench + .2 : task === 'chair' ? STORY_T.chair + .2 : .35; return out; }
    if (!interLabel(S, task) && !BOT_WAITS[task]) { bot.i++; bot.path = null; return out; }   // already done on the way
    if (!interLabel(S, task)) { bot.wait = .3; if (bot.waited = (bot.waited || 0) + 1, bot.waited > 40) { bot.i++; bot.waited = 0; } return out; }
    // face it
    const [sx, sy] = worldToStick(goal.x - p.x, goal.z - p.z), l = Math.hypot(sx, sy) || 1; out.sx = sx / l * .2; out.sy = sy / l * .2; return out;
  }
  if (bot.kind === 'masher') { bot.mash += dt; out.act = (bot.mash % .2) < .1; }
  bot.repath -= dt;
  if (!bot.path || bot.repath <= 0) { bot.path = navPath(W, p.x, p.z, goal.x, goal.z) || [[goal.x, goal.z]]; bot.wp = 0; bot.repath = 6; }
  let w = bot.path[Math.min(bot.wp, bot.path.length - 1)];
  while (bot.wp < bot.path.length - 1 && Math.hypot(w[0] - p.x, w[1] - p.z) < .45) w = bot.path[++bot.wp];
  const [sx, sy] = worldToStick(w[0] - p.x, w[1] - p.z), l = Math.hypot(sx, sy) || 1;
  const slow = Math.min(1, .45 + Math.hypot(w[0] - p.x, w[1] - p.z) * .6);
  out.sx = sx / l * slow; out.sy = sy / l * slow;
  if (p.speed < .2) { bot.stuck += dt; if (bot.stuck > 1.2) { bot.path = null; bot.stuck = 0; } } else bot.stuck = 0;
  return out;
}
// a whole game without rendering (tests): returns the time and what happened
function simulateGame(W, kind, maxT = 900, dt = 1 / 60) {
  const p = makePlayer(W, W.start.x, W.start.z, W.start.heading), S = makeStory(), bot = makeBot(kind);
  let t = 0, maxSp = 0, presses = 0;
  while (t < maxT && !S.lights) {
    const i = botInput(bot, W, S, p, dt);
    if (i.act && p.lock <= 0) { presses++; const pick = pickInter(W, S, p); if (pick && storyAct(S, W, pick.id)) p.lock = S.lockNext || STORY_T.lockShort; }
    playerUpdate(p, W, i, dt); storyTick(S, W, p, dt); S.events.length = 0;
    maxSp = Math.max(maxSp, Math.hypot(p.vx, p.vz)); t += dt;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) break;
  }
  return { t, S, p, maxSp, presses, bot };
}
