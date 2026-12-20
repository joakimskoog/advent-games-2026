// =====================================================================================
//  The sack's art. Presents are drawn a cell at a time from tiles (16 px in the sack, 10 px on the bench), one tile
//  for each of the 16 ways a cell's neighbours can be part of the same present, so a present's outline, highlight
//  and shadow follow its shape. Nine wrapping papers (the ninth is the stuffer's gold foil), each with its ribbon
//  colour; the ribbons and the concave corners are drawn over the tiles at run time. Then the burlap inside of the
//  sack, the drawstring bow and its tag, a tied-up sack, the napping kitten, and Santa's sleigh as a silhouette.
// =====================================================================================
const TS = 16, TC = 10;         // a cell in the sack, and on the bench
// paper: base colour, ribbon colour, pattern
const PAPERS = [
  { base: 'pR', rib: 'gold', pat: 'sheen' },
  { base: 'pG', rib: 'red', pat: 'dots' },
  { base: 'pB', rib: 'white', pat: 'flakes' },
  { base: 'pV', rib: 'gold', pat: 'stars' },
  { base: 'pO', rib: 'green', pat: 'stripes' },
  { base: 'pT', rib: 'red', pat: 'checks' },
  { base: 'pP', rib: 'white', pat: 'pin' },
  { base: 'pW', rib: 'green', pat: 'candy' },
  { base: 'gold', rib: 'red', pat: 'foil' },
];
const STUFFER_PAPER = 8;
const RIB = {};                 // ribbon colours, packed: [ribbon, its shadow]
// one pixel of paper k's pattern at (x, y) on a 16 px grid: null for the plain paper, else a colour
function paperPx(P, x, y) {
  const b = C[P.base];
  switch (P.pat) {
    case 'sheen': return (x + y) % 8 === 0 ? shade(b, 1.14) : null;
    case 'dots': { const ox = (y >> 3) % 2 ? 4 : 0, xx = (x + ox) % 8, yy = y % 8; return xx >= 2 && xx <= 3 && yy >= 2 && yy <= 3 ? shade(b, 1.7) : null; }
    case 'flakes': { const xx = x % 8, yy = y % 8; return (xx === 4 && yy >= 3 && yy <= 5) || (yy === 4 && xx >= 3 && xx <= 5) ? shade(b, 1.55) : null; }
    case 'stars': { const xx = (x + ((y >> 3) % 2 ? 4 : 0)) % 8, yy = y % 8; return (xx === 3 && yy >= 2 && yy <= 4) || (yy === 3 && xx >= 2 && xx <= 4) ? C.gold : null; }
    case 'stripes': return (x + y) % 6 < 2 ? shade(b, 1.22) : null;
    case 'checks': return ((x >> 2) + (y >> 2)) % 2 ? shade(b, 0.88) : null;
    case 'pin': return x % 4 === 1 && y % 4 === 1 ? shade(b, 1.5) : null;
    case 'candy': return ((x - y) % 8 + 8) % 8 < 3 ? C.red : null;
    case 'foil': return (x + y) % 10 < 2 ? C.goldL : (x * 7 + y * 3) % 23 === 0 ? WHITE : null;
  }
  return null;
}
// a tile: paper k, neighbour mask m (1 up, 2 right, 4 down, 8 left are the same present), size s (16 or 10)
function paintTile(k, m, s) {
  const P = PAPERS[k], p = new Pix(s, s), b = C[P.base], hi = shade(b, 1.3), lo = shade(b, 0.68);
  const U = !(m & 1), Rt = !(m & 2), D = !(m & 4), Lf = !(m & 8), f = 16 / s, e = s - 1;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    let c = paperPx(P, Math.floor(x * f), Math.floor(y * f)) ?? b;
    if ((U && y === 1) || (Lf && x === 1)) c = hi;
    if ((D && y === e - 1) || (Rt && x === e - 1)) c = lo;
    if ((U && y === 0) || (D && y === e) || (Lf && x === 0) || (Rt && x === e)) c = C.ink;
    p.px(x, y, c);
  }
  // round the outer corners
  const corner = (cx, cy, ix, iy) => { p.px(cx, cy, 0); p.px(ix, iy, C.ink); };
  if (U && Lf) corner(0, 0, 1, 1); if (U && Rt) corner(e, 0, e - 1, 1);
  if (D && Lf) corner(0, e, 1, e - 1); if (D && Rt) corner(e, e, e - 1, e - 1);
  return addSpr(p, 0, 0);
}
// a bow, centred on its cell: two loops and two tails (16 px cells), or a little knot (10 px)
function paintBow(rib, s) {
  const c = C[rib], d = shade(c, 0.7), l = shade(c, 1.3);
  if (s !== 16) {
    const p = new Pix(7, 5);
    p.rect(0, 0, 3, 2, c); p.rect(4, 0, 3, 2, c); p.rect(2, 1, 3, 2, d); p.px(3, 1, l); p.px(1, 3, c); p.px(5, 3, c); p.px(0, 4, d); p.px(6, 4, d);
    return addSpr(p.outline(C.ink), 3, 2);
  }
  const p = new Pix(13, 10);
  p.ell(3.4, 3.3, 3.1, 2.4, c); p.ell(9.6, 3.3, 3.1, 2.4, c);
  p.px(2, 3, d); p.px(3, 3, d); p.px(10, 3, d); p.px(9, 3, d); p.px(2, 2, l); p.px(9, 2, l);
  p.line(5, 5, 2, 9, c, 1); p.line(7, 5, 10, 9, c, 1); p.px(2, 9, d); p.px(10, 9, d);
  p.rect(5, 2, 3, 4, d); p.px(6, 3, c);
  return addSpr(p.outline(C.ink), 6, 4);
}
// the inside of the sack, a cell of shadowed burlap: a weave of little blocks, a seam on the top and left edges, specks
// cover: the outside of the sack instead (lighter, no seams), for the flaps that close over a packed sack
function paintBurlap(v, cover = false) {
  const p = new Pix(TS, TS), [a, l, d] = cover ? [C.burlap, C.burlapL, C.burlapD] : [C.sackIn, C.sackInL, C.sackInD];
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    let c = ((x >> 1) + (y >> 1)) % 2 ? a : (y % 2 ? l : a);
    if (hash2(x, y, v * 3.7 + (cover ? 9 : 0)) > 0.93) c = d;
    if (!cover && (x === 0 || y === 0)) c = d;
    p.px(x, y, c);
  }
  return addSpr(p, 0, 0);
}
// a plank of the bench, 16 x 8: wood grain and a dark seam at the bottom
function paintPlank(v) {
  const p = new Pix(16, 8);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) {
    let c = y === 7 ? C.benchDD : y === 0 ? C.benchL : C.bench;
    if (y > 0 && y < 7 && Math.sin(x * 0.7 + y * 2.3 + v * 1.9) > 0.92) c = C.benchD;
    if (x === (v * 5 + 3) % 16 && y < 7) c = C.benchD;
    p.px(x, y, c);
  }
  return addSpr(p, 0, 0);
}
// the drawstring's bow on the rim, and the tag hanging from it (the street's number)
function paintSackBow() {
  const p = new Pix(19, 11), c = C.rope, d = C.ropeD;
  p.ell(4.5, 4, 4.2, 3, c); p.ell(14.5, 4, 4.2, 3, c); p.ell(4.5, 4, 2, 1.2, d); p.ell(14.5, 4, 2, 1.2, d);
  p.line(8, 6, 4, 10, c, 2); p.line(11, 6, 15, 10, c, 2);
  p.rect(8, 2, 3, 5, d); p.px(9, 3, c);
  SPR.sackBow = addSpr(p.outline(C.ink), 9, 4);
  const t = new Pix(14, 9);
  t.poly([[0, 4.5], [3, 0.5], [13.5, 0.5], [13.5, 8.5], [3, 8.5]], C.tag); t.rect(3, 7, 11, 1, C.tagD); t.px(2, 4, C.tagD); t.px(2, 4, C.ink);
  SPR.tag = addSpr(t.outline(C.ink), 0, 4);
}
// a tied-up sack, 26 x 28: a round burlap belly, a gathered neck, a red tie and bow
function paintClosedSack() {
  const p = new Pix(26, 28);
  p.ell(13, 18.5, 11.5, 9, C.burlap);
  p.poly([[8, 12], [18, 12], [16, 7], [10, 7]], C.burlap);
  p.poly([[9, 7], [17, 7], [20, 1], [14, 4], [12, 1], [6, 1]], C.burlapL);
  for (let y = 0; y < 28; y++) for (let x = 0; x < 26; x++) {
    if (!p.get(x, y)) continue;
    const dx = x - 13, dy = y - 19;
    if (dx + dy > 8) p.px(x, y, C.burlapD);
    else if (dx + dy < -12 && y > 10) p.px(x, y, C.burlapL);
    if (((x + (y >> 1)) % 5 === 0) && y > 12 && hash2(x, y) > 0.5) p.px(x, y, C.burlapD);
  }
  // folds from the neck
  p.line(11, 10, 8, 16, C.burlapD, 1); p.line(15, 10, 18, 15, C.burlapD, 1);
  p.rect(8, 6, 10, 2, C.rope); p.rect(8, 7, 10, 1, C.ropeD);
  p.ell(7, 5, 2.5, 1.6, C.rope); p.ell(19, 5, 2.5, 1.6, C.rope); p.px(13, 6, C.ropeD);
  SPR.closedSack = addSpr(p.outline(C.ink), 13, 27);
}
// the kitten, curled up asleep across two cells (32 x 16), and sitting up (14 x 17)
function paintKitten() {
  let p = new Pix(32, 16);
  // the tail wraps round the front
  p.line(4, 13, 14, 14, C.cat, 2); p.line(2, 10, 4, 13, C.cat, 2); p.px(2, 9, C.catD); p.px(3, 9, C.catD);
  p.ell(15, 9, 11.5, 5.4, C.cat);
  // the head, tucked in at the right, ears up
  p.ell(25, 8.5, 5, 4.3, C.cat);
  p.poly([[21, 6], [22, 1], [25, 5]], C.cat); p.poly([[26, 5], [29, 1], [30, 6]], C.cat);
  p.px(22, 3, C.catN); p.px(29, 3, C.catN);
  // tabby stripes on the back, a light belly and muzzle
  for (const x of [8, 12, 16, 20]) { p.px(x, 5, C.catD); p.px(x, 6, C.catD); p.px(x + 1, 7, C.catD); }
  p.ell(15, 12.5, 7, 1.6, C.catL); p.ell(26, 10.5, 2.6, 1.6, C.catL);
  // closed eyes, a pink nose
  p.px(23, 8, C.ink); p.px(24, 8, C.ink); p.px(27, 8, C.ink); p.px(28, 8, C.ink); p.px(26, 9, C.catN);
  // paws in front
  p.ell(21, 13.5, 2, 1.2, C.catL);
  SPR.kitten = addSpr(p.outline(C.ink), 0, 0);
  // sitting: from the side, head up, the tail curled round the feet
  p = new Pix(14, 17);
  p.ell(6, 12, 4.5, 4.4, C.cat); p.rect(3, 13, 7, 3, C.cat);
  p.ell(7, 5.5, 4, 3.6, C.cat); p.poly([[3, 4], [4, 0], [6, 3]], C.cat); p.poly([[8, 3], [10, 0], [11, 4]], C.cat);
  p.px(4, 2, C.catN); p.px(10, 2, C.catN);
  p.line(10, 15, 13, 13, C.cat, 2); p.px(13, 11, C.cat);
  p.rect(5, 14, 2, 2, C.catL); p.rect(8, 14, 2, 2, C.catL);
  p.px(4, 9, C.catD); p.px(3, 11, C.catD); p.px(9, 10, C.catD);
  p.ell(7, 7, 2, 1.2, C.catL);
  SPR.kittenEyes = [5, 5, 9, 5];
  p.px(5, 5, C.ink); p.px(9, 5, C.ink); p.px(7, 6, C.catN);
  SPR.kittenSit = addSpr(p.outline(C.ink), 7, 16);
}
// Santa's sleigh and four reindeer in flight, a silhouette against the moon (70 x 24), facing right
function paintSleigh() {
  const p = new Pix(72, 24), k = C.ink;
  // the sleigh: a curled runner, the body, Santa with his sack
  p.line(1, 21, 20, 21, k, 2); p.ell(21, 19, 2, 2, k); p.px(0, 19, k); p.px(0, 20, k);
  p.poly([[3, 19], [18, 19], [21, 13], [17, 15], [6, 15], [2, 11]], k);
  p.ell(11, 11, 3.5, 3.8, k); p.ell(11, 6.5, 2.2, 2.2, k); p.poly([[9, 5], [13, 5], [14, 2]], k);
  p.ell(5, 12, 3.4, 3, k);
  // the reins
  p.line(19, 14, 62, 12, k, 1);
  // four reindeer, each a little galloping shape with antlers
  for (let i = 0; i < 4; i++) {
    const x = 28 + i * 11, y = 13 - (i % 2);
    p.ell(x, y, 4, 1.8, k);
    p.line(x + 3, y - 1, x + 5, y - 4, k, 1); p.ell(x + 6, y - 4, 1.5, 1.1, k);
    p.line(x + 5, y - 5, x + 4, y - 8, k, 1); p.line(x + 6, y - 5, x + 8, y - 8, k, 1); p.px(x + 3, y - 7, k); p.px(x + 9, y - 7, k);
    p.line(x - 3, y + 1, x - 6, y + 3, k, 1); p.line(x - 2, y + 1, x - 4, y + 4, k, 1);
    p.line(x + 2, y + 1, x + 5, y + 3, k, 1); p.line(x + 3, y + 1, x + 4, y + 4, k, 1);
  }
  SPR.sleigh = addSpr(p, 36, 12);
}

function buildArt() {
  ATL.pix = new Pix(ATL.W, ATL.H);
  paintProps(); paintFont();
  paintLantern();
  for (const r of ['gold', 'red', 'white', 'green']) RIB[r] = [C[r], shade(C[r], 0.72)];
  SPR.tile = { 16: [], [TC]: [] }; SPR.bow = { 16: {}, [TC]: {} };
  for (const s of [16, TC]) {
    for (let k = 0; k < PAPERS.length; k++) { const row = []; for (let m = 0; m < 16; m++) row.push(paintTile(k, m, s)); SPR.tile[s].push(row); }
    for (const r of Object.keys(RIB)) SPR.bow[s][r] = paintBow(r, s);
  }
  SPR.burlap = [0, 1, 2, 3].map(v => paintBurlap(v)); SPR.cover = [0, 1, 2, 3].map(v => paintBurlap(v, true));
  SPR.plank = [0, 1, 2].map(paintPlank);
  paintSackBow(); paintClosedSack(); paintKitten(); paintSleigh();
}
