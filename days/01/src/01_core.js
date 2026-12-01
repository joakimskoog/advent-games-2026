const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, f) => a + (b - a) * f;
const smooth = v => { const f = clamp(v, 0, 1); return f * f * (3 - 2 * f); };
const damp = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt));
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const get = id => document.getElementById(id);

function RNG(seed) {
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
  random.int = (low, high) => low + Math.floor(random() * (high - low + 1));
  return random;
}
