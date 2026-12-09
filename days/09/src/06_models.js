// =====================================================================================
//  Santa on his snowboard and the crowd of elves, as part meshes posed each frame.
//  Rider frame: +x toe side (where the rider faces), +y up, +z the board's tail (nose is -z).
//  Regular stance: the left (front) foot is at the nose. Legs are two-bone IK from the bindings to
//  the hips, the upper body leans, twists and swings its arms; the head turns to look where it goes.
// =====================================================================================
const RIG = { shin: 0.27, thigh: 0.28, ankleY: 0.1, footZ: 0.21, hipZ: 0.085, ua: 0.19, fa: 0.17, ol: 0.016 };
const M = {};
function buildModels() {
  const ol = RIG.ol;
  M.board = mk(b => {
    b.line(ol);
    b.at(0, 0.02, 0, 0, 0, 0, () => b.col('board').box(0.27, 0.03, 0.92));
    for (const s of [-1, 1]) b.at(0, 0.035, s * 0.5, 0, s * -0.32, 0, () => b.col('board').box(0.27, 0.03, 0.18, 0.8, 1));
    b.line(0);
    b.at(0, 0.037, 0, 0, 0, 0, () => b.col('stripe').box(0.2, 0.005, 0.06));
    for (const s of [-1, 1]) b.at(0, 0.037, s * 0.33, 0, 0, 0, () => b.col('stripe').box(0.24, 0.005, 0.04));
    b.at(0, 0.004, 0, 0, 0, 0, () => b.col('base').box(0.25, 0.008, 0.9));
    // bindings and boots (the boots point across the board, toes to +x)
    b.line(ol);
    for (const s of [-1, 1]) b.at(0.02, 0.1, s * RIG.footZ, 0, 0, 0, () => { b.col('boot').box(0.27, 0.13, 0.12); b.at(-0.11, 0.06, 0, 0, 0, 0, () => b.col('ink').box(0.05, 0.16, 0.13)); });
  });
  M.shin = mk(b => b.line(ol).col('pants').cyl(0.068, 0.078, RIG.shin, 7));
  M.thigh = mk(b => b.line(ol).col('pants').cyl(0.082, 0.09, RIG.thigh, 7));
  M.pelvis = mk(b => b.line(ol).col('pantsD').box(0.2, 0.15, 0.3));
  M.torso = mk(b => {
    b.line(ol);
    b.at(0, 0.18, 0, 0, 0, 0, () => b.col('jacket').sph(0.17, 0.2, 0.19, 8, 5));            // a round Santa tummy
    b.at(0, 0.0, 0, 0, 0, 0, () => b.col('white').cyl(0.16, 0.172, 0.08, 8));              // white fur hem
    b.line(0);
    b.at(0, 0.1, 0, 0, 0, 0, () => b.col('ink').cyl(0.174, 0.172, 0.055, 8));              // the black belt
    b.at(0.176, 0.127, 0, 0, 0, 0, () => b.col('gold').box(0.024, 0.075, 0.085));          // and its gold buckle
    b.line(ol).at(0, 0.33, 0, 0, 0, 0, () => b.col('white').cyl(0.105, 0.09, 0.075, 7));   // fur collar
  });
  M.head = mk(b => {
    b.line(ol);
    b.at(0, 0.13, 0, 0, 0, 0, () => b.col('skin').sph(0.15, 0.15, 0.15, 8, 6));
    b.at(0.07, 0.02, 0, 0, 0, 0, () => b.col('white').sph(0.105, 0.118, 0.142, 7, 5));       // the beard
    // the Santa hat: a fur brim, then a red cone flopping back to a pom-pom
    b.at(0, 0.19, 0, 0, 0, 0, () => b.col('white').cyl(0.165, 0.165, 0.06, 8));
    b.at(-0.01, 0.245, 0, 0, 0, 0.75, () => { b.col('beanie').cyl(0.148, 0.016, 0.32, 8); b.at(0, 0.32, 0, 0, 0, 0, () => b.col('white').sph(0.058, 0.058, 0.058, 6, 4)); });
    b.line(0);
    b.at(0.158, 0.088, 0, 0, 0, 0, () => b.col('white').box(0.05, 0.036, 0.17));            // moustache
    b.at(0.16, 0.112, 0, 0, 0, 0, () => b.col('cheek').sph(0.034, 0.03, 0.034, 5, 3));     // a rosy nose
    b.at(0.1, 0.152, 0, 0, 0, 0, () => b.col('goggle').box(0.1, 0.062, 0.24));
    b.at(0.152, 0.152, 0, 0, 0, 0, () => b.col('lens', 0.35).box(0.012, 0.045, 0.2));
  });
  M.uarm = mk(b => b.line(ol).col('jacket').cyl(0.058, 0.06, RIG.ua, 6));
  M.farm = mk(b => {
    b.line(ol).col('jacket').cyl(0.052, 0.056, RIG.fa - 0.04, 6);
    b.at(0, RIG.fa - 0.045, 0, 0, 0, 0, () => b.col('white').cyl(0.066, 0.066, 0.05, 6));    // fur cuff
    b.at(0, RIG.fa + 0.03, 0, 0, 0, 0, () => b.col('mitt').sph(0.062, 0.062, 0.062, 6, 4));
  });
  // the crowd: elves in coats and pointy hats, with pointy ears, and arms that wave. A near model with ink outlines,
  // and a bare low-poly one for fans more than FAN_NEAR metres from the camera.
  M.fan = {}; M.fanFar = {};
  for (const c of ['red', 'blue', 'green', 'purple', 'orange', 'teal']) {
    const hat = c === 'green' || c === 'teal' ? 'red' : 'green';
    M.fan[c] = mk(b => {
      b.line(0.025);
      b.at(0, 0.275, 0, 0, 0, 0, () => b.col('boot').box(0.3, 0.55, 0.15));
      b.at(0, 0.5, 0, 0, 0, 0, () => b.col(c).cyl(0.2, 0.16, 0.55, 6));
      b.at(0, 1.2, 0, 0, 0, 0, () => b.col('skin').sph(0.15, 0.16, 0.15, 5, 3));
      b.line(0).at(0, 1.29, 0, 0, 0, 0, () => b.col('white').cyl(0.165, 0.165, 0.06, 6));
      b.line(0.02).at(0, 1.33, 0, 0, -0.25, 0, () => { b.col(hat).cyl(0.14, 0, 0.4, 5); b.line(0).at(0, 0.4, 0, 0, 0, 0, () => b.col('gold').box(0.08, 0.08, 0.08)); });
      for (const s of [-1, 1]) b.at(s * 0.14, 1.21, 0, 0, 0, s * -(PI / 2 - 0.55), () => b.col('skin').cyl(0.045, 0, 0.13, 4));   // pointy ears
      b.line(0).at(0, 1.27, 0.13, 0, 0, 0, () => b.col('ink').box(0.12, 0.03, 0.02));
    });
    M.fanFar[c] = mk(b => {
      b.at(0, 0.275, 0, 0, 0, 0, () => b.col('boot').box(0.3, 0.55, 0.14));
      b.at(0, 0.5, 0, 0, 0, 0, () => b.col(c).cyl(0.2, 0.16, 0.55, 4));
      b.at(0, 1.2, 0, 0, 0, 0, () => b.col('skin').box(0.28, 0.3, 0.28));
      b.at(0, 1.33, 0, 0, 0, 0, () => b.col(hat).cyl(0.15, 0, 0.4, 4));
    });
  }
  M.fanArm = mk(b => { b.line(0.02).col('ink').box(0.08, 0.42, 0.08); b.line(0).at(0, 0.25, 0, 0, 0, 0, () => b.col('mitt').box(0.12, 0.12, 0.12)); });
  M.fanArmFar = mk(b => { b.col('ink').box(0.09, 0.42, 0.09); b.at(0, 0.25, 0, 0, 0, 0, () => b.col('mitt').box(0.13, 0.13, 0.13)); });
  M.confetti = mk(b => b.col('white').box(0.1, 0.004, 0.06));
}

// two-bone IK: from root a toward target t with bones l1 (root side), l2; bend toward dir
function ik2(a, t, l1, l2, bend) {
  let d = V.sub(t, a), L = V.len(d); const max = (l1 + l2) * 0.999;
  if (L > max) { d = V.mul(d, max / L); L = max; }
  const u = V.mul(d, 1 / L), w0 = V.sub(bend, V.mul(u, V.dot(bend, u))), w = V.norm(w0);
  const cosA = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  return V.add(a, V.add(V.mul(u, l1 * cosA), V.mul(w, l1 * sinA)));
}
const _W = M4.make(), _P = M4.make(), _Q = M4.make(), _T = M4.make();
// a limb mesh from a to b (local rider coordinates) through the rider matrix W
function putLimb(mesh, W, a, b, hint) {
  const [X, Y, Z] = axisBasis(V.sub(b, a), hint || [1, 0, 0]);
  M4.basis(_P, a, X, Y, Z); M4.mul(_Q, W, _P); putMesh(R.dyn, mesh, _Q);
}
// pose: { c crouch 0..1, lean (rad, + toward toes), twist (rad), arms 'ride'|'out'|'flail'|'tuck'|'up', look (rad), t (time), swing }
function drawRider(W, pose) {
  putMesh(R.dyn, M.board, W);
  const c = pose.c, hy = lerp(0.62, 0.43, c), lean = pose.lean;
  const H = [-0.03 - c * 0.05 + Math.sin(lean) * hy * 0.9, hy * Math.cos(lean * 0.6), 0];
  const knees = [];
  for (const s of [-1, 1]) {
    const A = [0.02, RIG.ankleY, s * RIG.footZ], Hj = [H[0], H[1], s * RIG.hipZ];
    const K = ik2(A, Hj, RIG.shin, RIG.thigh, V.norm([1, 0.05, s * 0.35]));
    knees.push(K);
    putLimb(M.shin, W, A, K); putLimb(M.thigh, W, K, Hj);
  }
  // pelvis and torso: tilt toward the toes with the crouch and the lean, twist the shoulders
  const fwd = 0.16 + c * 0.42;
  M4.trs(_T, H[0], H[1], H[2], pose.twist, 0, -(fwd + lean * 0.5)); M4.mul(_P, W, _T);
  putMesh(R.dyn, M.pelvis, _P);
  M4child(_Q, _P, 0, 0.06, 0); putMesh(R.dyn, M.torso, _Q);
  const torso = _Q.slice();
  // head: looks along the board toward where the rider is going
  M4child(_P, torso, 0.01, 0.38, 0, pose.look - pose.twist, 0, (fwd + lean * 0.5) * 0.7); putMesh(R.dyn, M.head, _P);
  // arms in torso space
  const t = pose.t, sw = pose.swing || 0;
  for (const s of [-1, 1]) {
    const sh = [0, 0.31, s * 0.17];
    let ua, fa;
    if (pose.arms === 'out') { ua = [0.15, 0.3, s * 1]; fa = [0.25, 0.45, s * 1]; }
    else if (pose.arms === 'up') { ua = [0.1, 1, s * 0.35]; fa = [0, 1, s * 0.1]; }
    else if (pose.arms === 'flail') { const a = t * 13 + (s > 0 ? 0 : PI); ua = [Math.cos(a) * 0.7, Math.sin(a) * 0.8 + 0.2, s * 0.55]; fa = [Math.cos(a + 0.8), Math.sin(a + 0.8), s * 0.4]; }
    else if (pose.arms === 'tuck') { ua = [0.75, -0.5, s * 0.25]; fa = [0.6, -0.75, -s * 0.1]; }
    else { ua = s < 0 ? [0.35 + sw * 0.2, -0.55, -0.7] : [0.15 - sw * 0.2, -0.75 + sw * 0.4, 0.6]; fa = s < 0 ? [0.55, -0.35, -0.75] : [0.3, -0.6, 0.65]; }
    ua = V.norm(ua); fa = V.norm(fa);
    const e = V.mad(sh, ua, RIG.ua), h = V.mad(e, fa, RIG.fa);
    const [X1, Y1, Z1] = axisBasis(ua, [1, 0, 0]); M4.basis(_T, sh, X1, Y1, Z1); M4.mul(_W, torso, _T); putMesh(R.dyn, M.uarm, _W);
    const [X2, Y2, Z2] = axisBasis(fa, [1, 0, 0]); M4.basis(_T, e, X2, Y2, Z2); M4.mul(_W, torso, _T); putMesh(R.dyn, M.farm, _W);
  }
}
// one spectator: hype 0..1 makes them bounce and wave
const FAN_NEAR = 26;
function drawFan(f, t, hype, near) {
  const y = snowH(f.x, f.z) - 0.05, s = f.kid ? 0.72 : 1, ph = f.ph;
  const jump = hype > 0.5 ? Math.max(0, Math.sin(t * 9 + ph)) * 0.32 * (hype - 0.3) : Math.abs(Math.sin(t * 2 + ph)) * 0.03;
  const ry = Math.atan2(-f.side, -0.55);
  M4.trs(_W, f.x, y + jump, f.z, ry, 0, Math.sin(t * 1.5 + ph) * 0.04, s);
  putMesh(R.dyn, (near ? M.fan : M.fanFar)[f.col], _W);
  for (const a of [-1, 1]) {
    const up = hype > 0.2 ? 1 : (a > 0 ? 0.25 : 0), wave = Math.sin(t * (6 + hype * 6) + ph + a) * 0.5 * (0.3 + hype);
    const ang = lerp(PI - 0.25, 0.4, up) + wave;
    M4child(_P, _W, a * 0.22, 0.95, 0, 0, 0, -a * ang); M4child(_Q, _P, 0, 0.21, 0); putMesh(R.dyn, near ? M.fanArm : M.fanArmFar, _Q);
  }
}
