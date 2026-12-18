// Loads the DOM-free sources (core, world) into one sandbox for the tests and the route finder, and the search that
// finds a fast route through a street: a time-layered breadth-first search over 0.1 s chunks of input (6 frames of one of
// six actions: nothing, left, right, each with or without jump held), keeping the most promising states in each layer.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../src/', import.meta.url);
const ctx = { location: { search: '' }, document: { getElementById: () => null }, URLSearchParams, Math, console };
vm.createContext(ctx);
vm.runInContext(['01_core.js', '02_world.js'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n') + `
;globalThis.T = { STREETS, TUNE, DT, Y_STREET, PW, PH, build, makeWorld, stepWorld, snap, restore, respawn, ACT, starsFor, silverOf, fmtTime, surfaceAt, roofY, slopeY, hintSpot, mulberry32 };`, ctx);
export const T = ctx.T;
export const K = 6;   // frames per search step

// run a list of actions (each held for K frames) from the start; returns the world afterwards
export function replay(i, route, k = K) {
  const W = T.makeWorld(i);
  for (const a of route) { for (let f = 0; f < k; f++) { T.stepWorld(W, T.ACT[a]); if (W.won) return W; } }
  return W;
}

function key(W) {
  const P = W.p;
  let ic = 0; W.ici.forEach((i, k) => { if (i.st >= 2) ic |= 1 << k; });
  let co = 0; W.led.forEach((l, k) => { if (l.st) co |= (l.st === 2 ? 2 : 1) << (2 * k); });
  let ch = 0; W.chim.forEach((c, k) => { if (c.done) ch |= 1 << k; });
  return `${Math.round(P.x / 3)},${Math.round(P.y / 3)},${Math.round(P.vx / 20)},${Math.round(P.vy / 45)},${P.grounded ? 1 : 0},${P.smoke ? 1 : 0},${ch},${ic},${co}`;
}
// the search: returns { route, time } or null. beam: states kept per layer; maxT: seconds
export function findRoute(i, { beam = 6000, maxT = 150 } = {}) {
  const W = T.makeWorld(i);
  let layer = [{ s: T.snap(W), r: [] }];
  const seen = new Set([key(W)]);
  const score = W => W.delivered * 4000 + W.p.x - (W.p.dead > 0 ? 1e6 : 0);
  let best = null;
  for (let step = 0; step * K * T.DT < maxT && layer.length; step++) {
    const next = [];
    for (const n of layer) {
      for (let a = 0; a < 6; a++) {
        T.restore(W, n.s);
        let dead = false;
        for (let f = 0; f < K; f++) { T.stepWorld(W, T.ACT[a]); if (W.p.dead > 0) { dead = true; break; } if (W.won) break; }
        if (dead) continue;
        const r = n.r.concat(a);
        if (W.won) return { route: r, time: W.time, steps: r.length };
        const k = key(W); if (seen.has(k)) continue; seen.add(k);
        const sc = score(W); next.push({ s: T.snap(W), r, sc });
        if (!best || sc > best.sc) best = { sc, x: Math.round(W.p.x), y: Math.round(W.p.y + T.PH), delivered: W.delivered, t: +(W.time.toFixed(1)) };
      }
    }
    if (next.length > beam) { next.sort((a, b) => b.sc - a.sc); next.length = beam; }
    layer = next;
  }
  findRoute.best = best;
  return null;
}
