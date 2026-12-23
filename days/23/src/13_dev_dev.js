// dev.html only: ?skip=1 starts at once; &at=x,z,yawDeg,pitchDeg; &kid=x,z,yawDeg puts Elsa there; &freeze=1 stops the rules
function devStart() {
  window.dev = { get S() { return S; }, IN, Hud, G, begin, step, setMode, R: { RNG, angNorm, clamp, hearDist, navPath, spotHere, SPOTS, HOME, SNACK, MILK, BOARDS, TOYS, clearLine, DAD_AT, COLL } };
  if (!params.get('skip')) return; begin(); S.t = 1.4; Hud.shown.start = 1; const a = params.get('at'); if (a) { const [x, z, y, p] = a.split(',').map(Number); Object.assign(S.P, { x, z, yaw: y * PI / 180, pitch: (p || 0) * PI / 180 }); }
  const k = params.get('kid'); if (k) { const [x, z, y] = k.split(',').map(Number); Object.assign(S.kid, { x, z, yaw: y * PI / 180, torch: true, st: 'look', tm: 99, base: y * PI / 180 }); } if (params.get('done')) for (const s of SPOTS) if (params.get('done') === 'all' || params.get('done').includes(s.id)) { S.done[s.id] = true; S.count++; } if (params.get('freeze')) { const d = S.t; setInterval(() => { S.t = d; }, 10); } if (params.get('win')) { S.out = { win: true }; S.ev.push({ k: 'win' }); }
}
// milliseconds a frame really costs (drawn n times, then the GPU is waited for), from fixed spots in the house
const BENCH = { fireplace: [1.05, 6.7, 90], tree: [2.6, 6.4, 125], kitchen: [4.4, 3.4, 300], hall: [6.4, 7.6, 0], hallEnd: [6.4, 1.0, 180], elsa: [8.2, 3.9, 60], parents: [8.3, 7.4, 85] };
window.bench = (n = 40) => {
  if (mode !== 'play') begin(); const gl = G.gl, px = new Uint8Array(4), o = {}; S.t = 5; Object.assign(S.kid, { torch: true, st: 'look', tm: 99 }); const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (const k in BENCH) { const [x, z, y] = BENCH[k]; Object.assign(S.P, { x, z, yaw: y * PI / 180, pitch: 0 }); S.kid.x = 6.4; S.kid.z = 4.4; S.kid.yaw = -PI / 2; for (let i = 0; i < 6; i++) render(1 / 60, 5); wait(); const a = performance.now(); let c = 0; for (let i = 0; i < n; i++) { const b = performance.now(); G.calls = G.tris = 0; render(1 / 60, 5 + i / 60); c += performance.now() - b; } wait(); o[k] = { ms: +((performance.now() - a) / n).toFixed(2), js: +(c / n).toFixed(2), calls: G.calls, ktris: Math.round(G.tris / 1000) }; }
  const a = performance.now(); for (let i = 0; i < n; i++) Hud.draw(S, 'play', 1 / 60, 5); o.hudJs = +((performance.now() - a) / n).toFixed(2); o.canvas = [G.w, G.h]; return o;
};
