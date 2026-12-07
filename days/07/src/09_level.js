// =====================================================================================
//  The level script: encounters along the rail. Each fires when the sleigh reaches its s,
//  spawns toys on a timeline and, while any of them are alive, slows the sleigh to a crawl and
//  turns the camera toward the fight (Time Crisis style "stops" that never fully stop).
//  Spawn positions: at / from = [metres ahead, metres right] of the rail at the encounter;
//  sq = [towards the camera, sideways] around the great tree; air = [ahead, right, up] for fliers.
// =====================================================================================
const ENCS = [
  { s: 3, call: '<b>Click</b> the toys to shoot! Pop the presents for goodies', touchCall: '<b>Tap</b> the toys to shoot! Pop the presents for goodies', callT: 4, speed: 6, max: 5 },
  { s: sAt(2, -8), focus: [24, 0, 1.2], max: 26, call: 'Nutcrackers! <b>Headshots</b> hit harder', callT: 3, spawns: [
    [0.2, 'nut', { from: [24, -15], at: [24, -4.5] }], [0.7, 'nut', { from: [26, 15], at: [26, 4] }], [1.5, 'nut', { from: [30, -15], at: [30, 0] }],
    [4, 'nut', { from: [33, 15], at: [31, 2] }], [4.4, 'nut', { from: [33, -15], at: [32, -3] }]] },
  { s: sAt(3, 2), focus: [27, -1, 1.2], max: 30, call: 'Shoot the <b>fireworks crate</b>!', callT: 3.2, spawns: [
    [0, 'nut', { from: [30, -14], at: [27, -5.5] }], [0.3, 'nut', { from: [30, -14], at: [28.5, -1.8] }], [0.6, 'nut', { from: [31, 14], at: [29, 2.5] }],
    [4.5, 'nut', { from: [34, 14], at: [31, 5] }], [5, 'nut', { from: [34, -14], at: [32, -1] }],
    [8, 'nut', { from: [36, -14], at: [33, -3] }], [8.4, 'nut', { from: [36, 14], at: [33, 3] }]] },
  { s: sAt(5, 30), call: 'Presents hide a <b>shotgun</b> and <b>star blasts</b>', callT: 3.5 },
  // the gingerbread woods
  { s: sAt(6, 8), focus: [20, 0, 1], max: 24, call: 'Runners! Shoot them <b>before they leap</b>', callT: 3, spawns: [
    [0.3, 'gin', { from: [30, -16], at: [11, -2.5] }], [1.1, 'gin', { from: [32, 16], at: [12, 2.5] }], [2.0, 'gin', { from: [36, -16], at: [12, 0] }], [2.8, 'gin', { from: [34, 16], at: [11, 3] }],
    [5.0, 'gin', { from: [40, -18], at: [12, -2] }], [5.5, 'gin', { from: [40, 18], at: [12, 2] }], [6.2, 'gin', { from: [44, 0], at: [13, 0] }],
    [8.5, 'gin', { from: [44, -18], at: [12, -1] }], [8.9, 'gin', { from: [44, 18], at: [12, 1] }], [9.3, 'gin', { from: [46, 0], at: [13, 0.5] }]] },
  { s: sAt(8, 2), focus: [27, 0, 1.2], max: 32, spawns: [
    [0, 'nut', { from: [28, -14], at: [27, -4] }], [0.3, 'nut', { from: [30, 14], at: [28, 3.5] }], [0.6, 'nut', { from: [31, 14], at: [30, 0.5] }],
    [2.5, 'gin', { from: [38, -16], at: [12, -2] }], [3.4, 'gin', { from: [38, 16], at: [12, 2] }], [6, 'gin', { from: [40, -16], at: [12, 0] }], [6.5, 'nut', { from: [36, -14], at: [31, -2.5] }],
    [9, 'nut', { from: [36, 14], at: [32, 2] }], [9.5, 'gin', { from: [44, 0], at: [12, 0] }], [9.9, 'gin', { from: [44, -16], at: [12, -2] }]] },
  { s: sAt(9, 30), focus: [25, 0, 1.2], max: 34, spawns: [
    [0, 'gin', { from: [34, -16], at: [11, -3] }], [0.5, 'gin', { from: [34, 16], at: [11, 3] }], [1, 'nut', { from: [30, 14], at: [26, 3] }], [1.3, 'nut', { from: [30, -14], at: [27, -3] }],
    [3.5, 'gin', { from: [40, -16], at: [12, 0] }], [4, 'gin', { from: [40, 16], at: [12, -1.5] }], [4.5, 'nut', { from: [34, 14], at: [29, 0] }], [7, 'gin', { from: [44, 16], at: [12, 1.5] }], [7.4, 'gin', { from: [44, -16], at: [13, -1] }],
    [10, 'nut', { from: [36, -14], at: [31, -2] }], [10.3, 'nut', { from: [36, 14], at: [31, 2.5] }]] },
  // snowman square
  { s: sAt(12, -2), focus: [24, 0, 2], max: 28, call: 'A possessed snowman! Hit the <b>glowing eyes</b>', callT: 3.4, spawns: [
    [0.3, 'snow', { at: [24, 0], wait: 1.5 }], [3.5, 'gin', { from: [32, -16], at: [11, -2] }], [4.2, 'gin', { from: [32, 16], at: [11, 2] }],
    [6.5, 'nut', { from: [30, -14], at: [27, -3.5] }], [7, 'nut', { from: [30, 14], at: [27, 3.5] }]] },
  { s: sAt(14, -10), focusW: [SQUARE[0], 4, SQUARE[2]], max: 40, call: 'They have taken the <b>village square</b>!', callT: 3, spawns: [
    [0.2, 'snow', { sq: [12, -6], wait: 1.4 }], [0.9, 'snow', { sq: [13, 6.5], wait: 3 }], [1.5, 'nut', { sqFrom: [9, -24], sq: [10, -10] }], [1.8, 'nut', { sqFrom: [9, 24], sq: [10, 10.5] }],
    [5, 'gin', { from: [34, -14], at: [11, -2] }], [5.6, 'gin', { from: [34, 14], at: [11, 2] }], [8, 'snow', { sq: [16, 0], wait: 1.2 }], [9, 'nut', { sqFrom: [14, -24], sq: [14, -4] }], [10, 'gin', { from: [36, 0], at: [12, 0] }],
    [12, 'snow', { sq: [14, 7], wait: 1 }], [13, 'gin', { from: [36, -14], at: [11, -1] }], [13.4, 'gin', { from: [36, 14], at: [11, 1] }]] },
  { s: sAt(16, 4), focus: [25, 0, 1.6], max: 36, spawns: [
    [0, 'snow', { at: [27, -4.5], wait: 1.2 }], [0.6, 'snow', { at: [28, 4.5], wait: 3 }], [1.4, 'nut', { from: [26, -14], at: [24, -1] }],
    [3, 'gin', { from: [34, 16], at: [11, 2] }], [3.6, 'gin', { from: [34, -16], at: [11, -2] }], [6, 'nut', { from: [30, 14], at: [26, 2] }], [7, 'gin', { from: [38, -16], at: [12, 0] }], [7.5, 'gin', { from: [38, 16], at: [12, 1] }],
    [9.5, 'snow', { at: [29, 0], wait: 1 }], [10, 'nut', { from: [30, -14], at: [26, -2] }]] },
  // into the storm: corrupted ornaments swarm the sleigh
  { s: sAt(20, -6), focus: [26, 0, 'cam'], speed: 1.4, max: 26, call: 'Corrupted <b>ornaments</b>! Shoot them as they dive', callT: 3, spawns: [
    [0, 'orn', { air: [24, -5, 1], wait: 1.5 }], [0.4, 'orn', { air: [26, 5, 2], wait: 3 }], [0.8, 'orn', { air: [28, 0, 4], wait: 4.5 }], [1.6, 'orn', { air: [25, -8, 3], wait: 4 }],
    [2.4, 'orn', { air: [27, 8, 0], wait: 4.5 }], [3.2, 'orn', { air: [30, 2, 2], wait: 5 }], [5, 'orn', { air: [28, -4, 2], wait: 1.5 }], [5.3, 'orn', { air: [28, 4, 2], wait: 2 }], [1, 'giftAir', { air: [18, 4, 0] }], [1.2, 'giftAir', { air: [20, -4, 1.5] }]] },
  { s: sAt(22, 0), focus: [26, 0, 'cam'], speed: 1.4, max: 28, spawns: [
    [0, 'orn', { air: [24, -6, 2], wait: 1.2 }], [0.3, 'orn', { air: [24, 6, 2], wait: 2.4 }], [0.6, 'orn', { air: [28, -2, 5], wait: 3.6 }], [0.9, 'orn', { air: [28, 2, -1], wait: 4.2 }],
    [3, 'orn', { air: [26, -8, 1], wait: 2 }], [3.3, 'orn', { air: [26, 8, 1], wait: 3 }], [3.6, 'orn', { air: [30, 0, 3], wait: 4 }], [4, 'orn', { air: [32, 0, 0], wait: 5 }], [6, 'orn', { air: [27, -6, 3], wait: 1.5 }], [6.3, 'orn', { air: [27, 6, 0], wait: 2 }], [6.6, 'orn', { air: [30, 0, 1], wait: 2.5 }], [0.5, 'giftAir', { air: [17, 0, 2] }]] },
];

function encFrame(A) { return railFrame(A.def.s); }
function encPos(A, o, type) {
  const s0 = A.def.s, cam = railAt(s0);
  if (o.sq) {
    const d = V.norm([cam[0] - SQUARE[0], 0, cam[2] - SQUARE[2]]), pp = [-d[2], 0, d[0]];
    const at = [SQUARE[0] + d[0] * o.sq[0] + pp[0] * o.sq[1], 0, SQUARE[2] + d[2] * o.sq[0] + pp[2] * o.sq[1]];
    const fr = o.sqFrom ? [SQUARE[0] + d[0] * o.sqFrom[0] + pp[0] * o.sqFrom[1], 0, SQUARE[2] + d[2] * o.sqFrom[0] + pp[2] * o.sqFrom[1]] : at;
    return [fr, at];
  }
  if (o.air) { const q = railAt(s0 + o.air[0]), F = railFrame(s0 + o.air[0]); const p = [q[0] + F.r[0] * o.air[1], q[1] + o.air[2], q[2] + F.r[2] * o.air[1]]; return [p, p]; }
  // gingerbread leap points are relative to where the sleigh will be when they get there
  const at = type === 'gin' ? railPt(Math.max(s0, G.s), o.at[0] + 2, o.at[1]) : railPt(s0, o.at[0], o.at[1]), fr = o.from ? railPt(s0, o.from[0], o.from[1]) : at;
  return [fr, at];
}
function startEnc(def) {
  const A = { def, t: 0, next: 0, foes: [], done: false };
  G.active.push(A);
  if (def.call) callout(IN.touch && def.touchCall ? def.touchCall : def.call, def.callT || 3);
  return A;
}
function updateEncounters(dt) {
  while (G.encI < ENCS.length && G.s >= ENCS[G.encI].s) { startEnc(ENCS[G.encI]); G.encI++; }
  for (const A of G.active) {
    A.t += dt;
    const sp = A.def.spawns || [];
    while (A.next < sp.length && A.t >= sp[A.next][0]) {
      const [, type, o] = sp[A.next++];
      const [from, at] = encPos(A, o, type);
      if (type === 'giftAir') { G.props.push({ type: 'gift', p: from, y0: from[1], ry: 0, v: Math.floor(rr(0, 5)), hp: 1, alive: true, air: true, sw: 0, swv: 0, rings: 0, flash: 0, hits: [], t: 0 }); continue; }
      A.foes.push(spawnFoe(type, from, { ...o, dst: at, enc: A }));
    }
    // a toy that has been out of reach (off screen) for 6 s no longer holds the sleigh
    const alive = A.foes.some(e => e.alive && (e.offT || 0) < 6);
    // wave cleared early: bring the next one in now instead of waiting out the timeline
    if (A.next < sp.length && !alive && A.t > 0.3) A.t = Math.max(A.t, sp[A.next][0] - 0.3);
    if ((A.next >= sp.length && !alive && A.t > 0.5) || A.t > (A.def.max || 6)) A.done = true;
  }
  G.active = G.active.filter(A => !A.done);
}
// sleigh speed and the camera focus from the running encounters
function encounterPull() {
  let speed = 11, focus = null, w = 0, lost = null;
  for (const A of G.active) {
    // a toy standing off screen for a while: the camera turns to show it (narrow phones see less)
    for (const e of A.foes) if (e.alive && e.state !== 'enter' && (e.offT || 0) > 1 && (e.offT || 0) < 6 && inFront(e.p, 2) && (!lost || e.offT > lost.offT)) lost = e;
    const d = A.def, hasFoes = (d.spawns || []).length > 0;
    if (hasFoes) speed = Math.min(speed, d.speed ?? 0.7);
    else if (d.speed) speed = Math.min(speed, d.speed);
    if (d.focus || d.focusW) {
      if (d.focusW) focus = d.focusW;
      else { const p = railPt(d.s, d.focus[0], d.focus[1]); p[1] = d.focus[2] === 'cam' ? railAt(d.s + d.focus[0])[1] : d.focus[2]; focus = p; }
      w = 1;
    }
  }
  if (lost) { const p = V.add(lost.p, [0, 1.2, 0]); focus = focus ? V.lerp(focus, p, 0.7) : p; w = 1; }
  return { speed, focus, w };
}
