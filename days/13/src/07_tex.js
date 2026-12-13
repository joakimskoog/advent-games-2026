// =====================================================================================
//  Texture atlas: 8 x 8 tiles of 32 x 32 texels (32 texels a metre), every texel computed
//  here from hash noise and simple rules. No image files. Tiles with a white base take
//  their colour from the vertex colour (house paint, coats, the van).
// =====================================================================================
const T = {
  flat: 0, snow: 1, road: 2, bark: 3, needles: 4, plank: 5, shingle: 6, window: 7, door: 8, stone: 9, logs: 10, paint: 11,
  grille: 12, tire: 13, hub: 14, envelope: 15, ice: 16, felt: 17, fur: 18, skin: 19, cap: 20, glass: 21, lamp: 22, metal: 23,
  candy: 24, bigWindow: 25, star: 26, wrap: 27, ribbon: 28, knit: 29, tail: 30, head: 31, brick: 32, picket: 33, trail: 34, lights: 35,
};
function makeAtlas() {
  const px = new Uint8Array(ATLAS * ATLAS * 4);
  const put = (tile, x, y, c) => { const ox = (tile % 8) * TILE_PX, oy = Math.floor(tile / 8) * TILE_PX, i = ((oy + y) * ATLAS + ox + x) * 4; px[i] = clamp(c[0], 0, 255); px[i + 1] = clamp(c[1], 0, 255); px[i + 2] = clamp(c[2], 0, 255); px[i + 3] = 255; };
  const n = (x, y, s, f = 1) => vnoise(x * f, y * f, s, 32 * f);      // tileable value noise
  const sh = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const W = [255, 255, 255];
  const gen = {
    flat: (x, y) => sh(W, .96 + .04 * hash2(x, y, 1)),
    snow: (x, y) => { const k = .86 + .1 * n(x, y, 2, .25) + .05 * hash2(x, y, 3); return hash2(x, y, 4) > .988 ? [255, 255, 255] : sh([226, 234, 248], k); },
    road: (x, y) => { // packed snow: grey-blue, wheel-worn streaks along both axes, specks of grit
      const k = .78 + .14 * n(x, y, 5, .5) + .06 * n(x * .25, y * 2, 6, .25) + .05 * hash2(x, y, 7);
      return hash2(x, y, 8) > .97 ? [110, 104, 100] : sh([196, 200, 214], k);
    },
    trail: (x, y) => { const k = .75 + .2 * n(x, y, 9, .5) + .06 * hash2(x, y, 10); return hash2(x, y, 11) > .93 ? [120, 100, 80] : sh([205, 205, 210], k); },
    bark: (x, y) => sh([86, 58, 40], .65 + .5 * n(x * 4, y * .5, 12, .25)),
    needles: (x, y) => { const k = .62 + .45 * hash2(x, y, 13) + .2 * n(x, y, 14, .5); return sh([46, 92, 66], k); },
    plank: (x, y) => { // painted horizontal boards, 4 a metre, a dark seam under each
      const row = y >> 3, seam = (y & 7) === 7, k = .9 + .08 * hash2(row, 1, 15) + .06 * (n(x * .25, y * 2, 16, .25) - .5) + .03 * hash2(x, y, 17);
      return sh(W, seam ? .62 : (y & 7) === 0 ? 1.04 * k : k);
    },
    shingle: (x, y) => { const row = y >> 2, off = (row & 1) * 4, edge = (y & 3) === 3 || ((x + off) & 7) === 0; return sh([140, 110, 100], (edge ? .55 : .85 + .2 * hash2((x + off) >> 3, row, 18)) * (.95 + .05 * hash2(x, y, 19))); },
    window: (x, y) => { // warm pane with a cross of muntins and a frame
      const fr = x < 3 || x > 28 || y < 3 || y > 28, mu = (x >= 15 && x <= 16) || (y >= 15 && y <= 16);
      if (fr) return [236, 228, 210]; if (mu) return [70, 50, 40];
      const g = .8 + .2 * (1 - Math.hypot(x - 16, y - 20) / 22), cur = (x < 8 || x > 23) && y > 6 ? .75 : 1;
      return sh([255, 196, 110], g * cur);
    },
    bigWindow: (x, y) => { // the workshop: tall arched pane, small square panes
      const dx = x - 15.5, top = y < 12 && dx * dx + (y - 12) * (y - 12) > 13 * 13;
      if (top || x < 2 || x > 29 || y > 30) return [120, 80, 50];
      if ((x % 8) === 1 || (y % 8) === 3) return [60, 40, 28];
      return sh([255, 200, 120], .85 + .15 * hash2(x >> 3, y >> 3, 20));
    },
    door: (x, y) => {
      const inP = x > 5 && x < 26 && ((y > 4 && y < 14) || (y > 17 && y < 28)), rim = inP && (x === 6 || x === 25 || y === 5 || y === 13 || y === 18 || y === 27);
      if (x > 21 && x < 24 && y > 14 && y < 17) return [220, 190, 90];
      return sh([150, 64, 48], (.85 + .1 * n(x * .3, y * 3, 21, .25)) * (rim ? .6 : inP ? .92 : 1));
    },
    stone: (x, y) => { const cx = (x + ((y >> 3) & 1) * 5) >> 3, m = (y & 7) === 7 || ((x + ((y >> 3) & 1) * 5) & 7) === 7; return m ? [70, 72, 80] : sh([150, 150, 160], .75 + .3 * hash2(cx, y >> 3, 22) + .06 * hash2(x, y, 23)); },
    brick: (x, y) => { const row = y >> 2, bx = (x + (row & 1) * 4) >> 3, m = (y & 3) === 3 || ((x + (row & 1) * 4) & 7) === 7; return m ? [150, 140, 130] : sh([150, 60, 46], .78 + .3 * hash2(bx, row, 24)); },
    logs: (x, y) => { // horizontal round logs, 5 a metre, with ends darker
      const r = y % 7, sh_ = r === 6 ? .45 : .7 + .35 * Math.sin((r + .5) / 6 * PI);
      return sh([150, 96, 58], sh_ * (.9 + .15 * n(x * .3, y, 25, .25) + .05 * hash2(x, y, 26)));
    },
    paint: (x, y) => sh(W, .93 + .05 * n(x, y, 27, .5) + .02 * hash2(x, y, 28)),
    grille: (x, y) => (y & 3) < 2 && x > 1 && x < 30 ? [40, 40, 46] : [200, 200, 205],
    tire: (x, y) => sh([40, 40, 44], (x & 3) === 0 ? .6 : 1 + .1 * hash2(x, y, 29)),
    hub: (x, y) => { const d = Math.hypot(x - 15.5, y - 15.5); return d < 4 ? [120, 120, 130] : d < 11 ? sh([210, 212, 220], .9 + .1 * hash2(x, y, 30)) : [40, 40, 44]; },
    envelope: (x, y) => {
      const flap = Math.abs(x - 15.5) < (y - 4) * 1.1 + .5 && y < 18 && Math.abs(Math.abs(x - 15.5) - (y - 4) * 1.1) < 1.2;
      if (x > 22 && x < 28 && y > 4 && y < 11) return (x + y) & 1 ? [200, 40, 40] : [230, 60, 50];   // a stamp
      if (flap) return [200, 180, 150];
      return sh([250, 240, 220], .95 + .05 * hash2(x, y, 31));
    },
    ice: (x, y) => {
      const crack = Math.abs(n(x, y, 32, .25) - .5) < .025 || Math.abs(n(x + 9, y, 33, .125) - .5) < .02;
      return crack ? [235, 245, 255] : sh([150, 190, 225], .82 + .15 * n(x, y, 34, .5) + .04 * hash2(x, y, 35));
    },
    felt: (x, y) => sh(W, .82 + .1 * n(x, y, 36, .5) + .08 * hash2(x, y, 37)),
    fur: (x, y) => sh([250, 248, 244], .82 + .18 * hash2(x, y, 38) + .05 * n(x, y, 39, .5)),
    skin: (x, y) => sh([240, 196, 168], .96 + .04 * hash2(x, y, 40)),
    cap: (x, y) => sh([240, 245, 255], .92 + .06 * n(x, y, 41, .5) + .03 * hash2(x, y, 42)),
    glass: (x, y) => { const streak = Math.abs((x - y * .7) % 16 - 4) < 1.5; return streak ? [120, 140, 170] : sh([40, 52, 78], .9 + .1 * hash2(x, y, 43)); },
    lamp: (x, y) => sh([255, 220, 150], .9 + .1 * hash2(x, y, 44)),
    metal: (x, y) => sh([170, 175, 185], .8 + .15 * n(x, y * 4, 45, .5) + .05 * hash2(x, y, 46)),
    candy: (x, y) => ((x + y) & 15) < 7 ? [220, 40, 40] : [250, 245, 240],
    star: (x, y) => sh([255, 214, 90], .9 + .1 * hash2(x, y, 47)),
    wrap: (x, y) => { const s = Math.abs(x - 15.5) < 3 || Math.abs(y - 15.5) < 3; return s ? [240, 200, 80] : sh(W, .9 + .08 * hash2(x >> 2, y >> 2, 48)); },
    ribbon: (x, y) => sh([210, 30, 40], .85 + .15 * hash2(x, y, 49)),
    knit: (x, y) => { const v = Math.abs((x & 3) - 1.5) + ((y & 3) < 2 ? 0 : 1); return sh(W, .72 + .09 * v + .05 * hash2(x, y, 50)); },
    tail: (x, y) => sh([255, 60, 50], (x === 0 || y === 0 || x === 31 || y === 31) ? .4 : .9 + .1 * hash2(x, y, 51)),
    head: (x, y) => { const d = Math.hypot(x - 15.5, y - 15.5); return d < 11 ? sh([255, 250, 225], 1 - d / 40) : [60, 60, 64]; },
    picket: (x, y) => { const gap = (x & 7) > 5, top = y < 4 && Math.abs((x & 7) - 2.5) > 4 - y; return gap || top ? [30, 34, 46] : sh([230, 226, 214], .85 + .1 * hash2(x >> 3, 1, 52)); },
    lights: (x, y) => sh(W, .95 + .05 * hash2(x, y, 53)),
  };
  for (const name in T) { const g = gen[name]; for (let y = 0; y < TILE_PX; y++) for (let x = 0; x < TILE_PX; x++) put(T[name], x, y, g(x, y)); }
  return px;
}
