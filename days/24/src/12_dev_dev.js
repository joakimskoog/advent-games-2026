// dev.html only: ?bot=good|average|clumsy|idle|spam|tricks|farm  &fast=3  &t=80 (start late)  &lit=9  &freeze=1 &at=x,y,z,heading,pitch  &chain=3
window.devHook = () => {
  if (PARAMS.get('bot')) G.bot = newBot(PARAMS.get('bot'), 5); if (PARAMS.get('fast')) G.fast = +PARAMS.get('fast');
  const s0 = startGame; startGame = function () { s0(); const N = G.N; if (PARAMS.get('t')) N.t = N.sky = +PARAMS.get('t'); for (let i = 0; i < +(PARAMS.get('lit') || 0); i++) { N.done[i] = true; N.count++; }
    if (PARAMS.get('at')) { const [x, y, z, h, pt] = PARAMS.get('at').split(',').map(Number); N.p = [x, y, z]; N.h = h || 0; N.pitch = pt || 0; } if (PARAMS.get('chain')) { N.chain = +PARAMS.get('chain'); N.chainT = TUNE.CHAIN_TIME * .6; } };
  if (PARAMS.get('freeze')) simStep = () => {};        // &freeze=1 &at=x,y,z,heading,pitch: stand still for a picture
  window.G = G; window.TUNE = TUNE; window.HOUSES = HOUSES;
};
// milliseconds a frame really costs (drawn n times, then the GPU is waited for), from fixed spots in the air
const BENCH = { high: [0, 38, -90, 0, -.2], low: [0, 12, -50, 0, 0], among: [20, 10, 10, 2.2, 0], out: [60, 25, 60, .8, 0] };
// opt: { lit: houses lit (with their pop-ups and light), storm: 0..1, aur: 0..1 } for the worst moments of the night
window.bench = (n = 40, k0 = .5, opt = {}) => {
  const gl = R.gl, px = new Uint8Array(4), o = {}, wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (G.mode !== 'play') startGame(); R.pop = 99;
  for (let i = 0; i < (opt.lit || 0); i++) { G.N.done[i] = true; G.pu[i] = 5; G.lit[i] = LIT[i] = PU[i] = POOL[i] = 1; } G.S = opt.storm || 0; G.N.gust = G.S; G.boltT = G.S * .9; G.boltX = 0; G.boltS = 1; G.A = opt.aur || 0; G.W = (opt.lit || 0) / HOUSES.length; G.kShow = k0; G.N.count = opt.lit || 0;
  for (const k in BENCH) { const [x, y, z, h, p] = BENCH[k]; Object.assign(G.N, { p: [x, y, z], h, pitch: p }); const one = () => { camera(1 / 60); const env = weather(look(k0), G.S, G.A, G.W); R.air = lin(env.fog); scene(1 / 60); const f = V.mad(G.N.p, [Math.sin(G.N.h), 0, Math.cos(G.N.h)], 50); f[1] = 10; setShadow(f, env.dir); renderFrame(env, G.t); }; for (let i = 0; i < 60; i++) { camera(1 / 60); } for (let i = 0; i < 6; i++) one(); wait(); const a = performance.now(); let c = 0; for (let i = 0; i < n; i++) { const b = performance.now(); one(); c += performance.now() - b; } wait(); o[k] = { ms: +((performance.now() - a) / n).toFixed(2), js: +(c / n).toFixed(2), calls: R.draws, ktris: Math.round(R.tris / 1000) }; }
  o.canvas = [R.cv.width, R.cv.height]; return o;
};

