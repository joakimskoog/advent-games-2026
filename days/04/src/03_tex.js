// =====================================================================================
//  Texture atlas: 8 x 8 tiles of 32 x 32 texels (32 texels a metre), every texel computed
//  here from hash noise and simple rules. No image files. Tiles with a white base are
//  coloured by the vertex colour (wrapping paper, knit, curtains).
// =====================================================================================
const T = {
  flat: 0, plank: 1, tile: 2, wallpaper: 3, rug: 4, brick: 5, panel: 6, ceil: 7, snow: 8, bark: 9, needles: 10, wood: 11, fabric: 12,
  counter: 13, enamel: 14, door: 15, frost: 16, note: 17, clock: 18, tilewall: 19, runner: 20, road: 21, wrap: 22, knit: 23, photo: 24,
  calendar: 25, curtain: 26, grille: 27, soot: 28, woodLight: 29, glass: 30, fence: 31, carpetDark: 32, photo2: 33,
};
function makeAtlas() {
  const px = new Uint8Array(ATLAS * ATLAS * 4);
  const put = (tile, x, y, c) => { const ox = (tile % 8) * TILE_PX, oy = Math.floor(tile / 8) * TILE_PX, i = ((oy + y) * ATLAS + ox + x) * 4; px[i] = clamp(c[0], 0, 255); px[i + 1] = clamp(c[1], 0, 255); px[i + 2] = clamp(c[2], 0, 255); px[i + 3] = 255; };
  const n = (x, y, s, f = 1) => vnoise(x * f, y * f, s, 32 * f);      // tileable value noise
  const sh = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const gen = {
    flat: (x, y) => sh([255, 255, 255], .96 + .04 * hash2(x, y, 1)),
    plank: (x, y) => { // 4 boards a metre along v, staggered seams, grain
      const b = x >> 3, seam = (y + b * 11) % 32, k = .78 + .3 * hash2(b, 0, 3) + .12 * (n(x * .5, y * 4, 5, .25) - .5) + .07 * hash2(x, y, 4);
      const edge = (x & 7) === 0 || seam === 0 ? .55 : 1; return sh([112, 76, 46], k * edge);
    },
    woodLight: (x, y) => { const b = x >> 3, k = .85 + .2 * hash2(b, 9, 3) + .1 * (n(x * .5, y * 4, 6, .25) - .5); return sh([150, 112, 72], k * ((x & 7) === 0 ? .7 : 1)); },
    tile: (x, y) => { // 4 x 4 checks a metre
      const g = (x & 7) === 7 || (y & 7) === 7, c = ((x >> 3) + (y >> 3)) & 1 ? [62, 104, 104] : [218, 208, 182];
      return g ? [128, 122, 108] : sh(c, .94 + .08 * hash2(x, y, 7));
    },
    wallpaper: (x, y) => {
      const s = (x & 15) === 7 || (x & 15) === 8, dx = Math.abs((x & 15) - 0), dy = Math.abs(((y + ((x >> 4) & 1) * 8) & 15) - 8);
      const dot = (x & 15) > 2 && (x & 15) < 14 && Math.abs((x & 15) - 8) + dy <= 2 && !s;
      const c = s ? [112, 128, 100] : dot ? [128, 70, 60] : [80, 106, 84];
      return sh(c, .92 + .1 * n(x, y, 8, .5) + .03 * hash2(x, y, 9) + 0 * dx);
    },
    rug: (x, y) => { // burgundy with gold lozenges
      const u = (x + 8) & 15, v = (y + 8) & 15, d = Math.abs(u - 8) + Math.abs(v - 8);
      const c = d === 6 || d === 7 ? [190, 150, 70] : d < 3 ? [40, 30, 50] : d < 6 ? [140, 46, 52] : [104, 30, 38];
      return sh(c, .9 + .14 * hash2(x, y, 10));
    },
    runner: (x, y) => { const e = x < 3 || x > 28 ? [150, 40, 40] : x < 5 || x > 26 ? [200, 170, 90] : [36, 62, 48]; return sh(e, .88 + .16 * hash2(x, y >> 1, 11)); },
    carpetDark: (x, y) => sh([60, 52, 50], .85 + .2 * hash2(x, y, 12)),
    brick: (x, y) => {
      const row = y >> 3, bx = (x + (row & 1) * 8) >> 4, m = (y & 7) === 7 || ((x + (row & 1) * 8) & 15) === 15;
      return m ? sh([88, 80, 72], .9 + .2 * hash2(x, y, 13)) : sh([126, 54, 40], .78 + .3 * hash2(bx, row, 14) + .08 * hash2(x, y, 15));
    },
    soot: (x, y) => sh([30, 24, 22], .7 + .5 * n(x, y, 16, .25)),
    panel: (x, y) => { const b = x >> 3; return sh([88, 58, 36], (.8 + .2 * hash2(b, 1, 17) + .1 * (n(x, y * 3, 18, .25) - .5)) * ((x & 7) === 0 ? .5 : (x & 7) === 1 ? 1.15 : 1)); },
    ceil: (x, y) => sh([204, 198, 182], .93 + .06 * n(x, y, 19, .5) + .02 * hash2(x, y, 20)),
    snow: (x, y) => { const k = .86 + .12 * n(x, y, 21, .25) + .05 * hash2(x, y, 22); return hash2(x, y, 23) > .985 ? [255, 255, 255] : sh([206, 216, 232], k); },
    road: (x, y) => { const tr = (x > 5 && x < 10) || (x > 21 && x < 26); return sh(tr ? [120, 124, 134] : [176, 184, 200], .85 + .15 * n(x, y, 24, .5)); },
    bark: (x, y) => sh([70, 48, 34], .7 + .5 * n(x * 4, y * .5, 25, .25)),
    needles: (x, y) => { const k = .7 + .45 * hash2(x, y, 26) + .2 * n(x, y, 27, .5); return sh([34, 70, 44], k); },
    wood: (x, y) => sh([118, 78, 48], .82 + .22 * n(x * .3, y * 3, 28, .25) + .06 * hash2(x, y, 29)),
    fabric: (x, y) => sh([116, 86, 62], .86 + .1 * ((x + y) & 1) + .1 * n(x, y, 30, .5)),
    counter: (x, y) => sh([196, 188, 166], .92 + .06 * hash2(x, y, 31) - (hash2(x, y, 32) > .93 ? .2 : 0)),
    enamel: (x, y) => sh([214, 212, 204], .95 + .05 * n(x, y * .2, 33, .5)),
    door: (x, y) => { // 1 x 2 m door uses two tiles in v; panels as grooves
      const yy = y & 31, inP = x > 5 && x < 26 && yy > 4 && yy < 28, rim = inP && (x === 6 || x === 25 || yy === 5 || yy === 27);
      return sh([120, 80, 50], (.85 + .1 * n(x * .3, y * 3, 34, .25)) * (rim ? .55 : inP ? .92 : 1));
    },
    frost: (x, y) => sh([196, 210, 226], .8 + .25 * n(x, y, 35, .5) + .1 * hash2(x, y, 36)),
    glass: (x, y) => sh([120, 140, 170], .9 + .1 * hash2(x, y, 37)),
    note: (x, y) => { // paper with handwriting and a heart
      const line = y > 4 && y < 24 && (y % 4) === 1 && x > 3 && x < 28 - (y > 18 ? 10 : 0) && hash2(x >> 1, y, 38) > .3;
      const hx = x - 22, hy = y - 25, heart = y > 22 && ((hx * hx + (hy - Math.abs(hx) * .9) ** 2) < 7);
      return heart ? [200, 40, 50] : line ? [40, 60, 140] : sh([238, 232, 210], .95 + .05 * hash2(x, y, 39));
    },
    clock: (x, y) => {
      const dx = x - 15.5, dy = y - 15.5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (r > 14.5) return [60, 40, 26]; if (r > 13) return [190, 160, 90];
      const tick = r > 10.5 && r < 12.5 && Math.abs(((a / TAU * 12) % 1 + 1) % 1 - .5) > .42;
      return tick ? [30, 26, 24] : sh([230, 220, 196], .95 + .05 * hash2(x, y, 40));
    },
    tilewall: (x, y) => ((x & 7) === 7 || (y & 7) === 7) ? [150, 150, 140] : sh([214, 222, 216], .93 + .07 * hash2(x >> 3, y >> 3, 41)),
    wrap: (x, y) => { const s = ((x + y) & 15) < 3; const st = hash2(x >> 2, y >> 2, 42) > .9 && ((x & 3) === 1) && ((y & 3) === 1); return st ? [255, 236, 160] : s ? [230, 230, 230] : [190, 190, 190]; },
    knit: (x, y) => { const v = Math.abs((x & 3) - 1.5) + ((y & 3) < 2 ? 0 : 1); return sh([235, 235, 235], .7 + .1 * v + .05 * hash2(x, y, 43)); },
    photo: (x, y) => { // a family of three, blurry, in a frame
      if (x < 3 || x > 28 || y < 3 || y > 28) return [150, 112, 60];
      const f = (cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
      if (f(10, 11, 3) || f(21, 11, 3) || f(16, 16, 2.4)) return [220, 180, 150];
      if ((x > 6 && x < 14 && y > 14) || (x > 17 && x < 25 && y > 14)) return [60, 70, 110];
      if (x > 13 && x < 19 && y > 18) return [170, 50, 50];
      return sh([120, 150, 170], .9 + .1 * n(x, y, 44, .25));
    },
    photo2: (x, y) => { // the same photo, and behind the family a tall figure: pointed red hat, white beard, two dark holes for eyes
      const base = gen.photo(x, y); if (x < 3 || x > 28 || y < 3 || y > 28) return base;
      const f = (cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
      if (f(10, 11, 3) || f(21, 11, 3) || f(16, 16, 2.4) || (x > 6 && x < 14 && y > 14) || (x > 17 && x < 25 && y > 14) || (x > 13 && x < 19 && y > 18)) return base;
      if (y >= 3 && y < 7 && Math.abs(x - 16) <= (y - 3) * .9 + .5) return [235, 30, 25];                 // hat
      if (y === 7 && x >= 12 && x <= 20) return [255, 255, 250];                                            // its trim
      if (y >= 8 && y < 10 && x >= 13 && x <= 19) return (x === 14 || x === 15 || x === 17 || x === 18) ? [0, 0, 0] : [240, 200, 180];   // face, two black holes
      if (y >= 10 && y < 16 && Math.abs(x - 16) <= 3.6 - (y - 10) * .4) return [255, 255, 250];            // beard
      if (y >= 10 && x >= 11 && x <= 21) return [200, 25, 25];                                              // coat
      return base;
    },
    calendar: (x, y) => {
      if (y < 9) return [170, 40, 40];
      const g = (x % 4) === 3 || ((y - 9) % 4) === 3, c24 = x >= 12 && x < 16 && y >= 25 && y < 29;
      return c24 ? [200, 50, 50] : g ? [150, 150, 150] : [236, 234, 226];
    },
    curtain: (x, y) => sh([230, 230, 230], .72 + .28 * (.5 + .5 * Math.sin(x / 32 * TAU * 4)) + .04 * hash2(x, y, 45)),
    grille: (x, y) => ((x & 1) && (y & 1)) ? [24, 20, 18] : [70, 56, 40],
    fence: (x, y) => { const b = x >> 3, gap = (x & 7) === 7; return gap ? [20, 22, 28] : sh([98, 82, 66], .8 + .2 * hash2(b, 2, 46) + .1 * n(x, y * 3, 47, .25)); },
  };
  for (const name in T) { const g = gen[name]; for (let y = 0; y < TILE_PX; y++) for (let x = 0; x < TILE_PX; x++) put(T[name], x, y, g(x, y)); }
  return px;
}
