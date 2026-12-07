// =====================================================================================
//  Models: every character, prop and the gun in your hands, built from MB primitives.
//  Characters face +z and are split into parts that the game animates (legs, arms, head...).
//  Corruption reads as glowing purple / acid green (eyes, horn tips, the lantern, the heart).
// =====================================================================================
const OL = 0.05;     // ink outline for characters and props (metres)
const M = {};

// ---- Nutcracker soldier (2.3 m). Origin at the hips.
M.nut = {
  body: mk(b => {
    b.line(OL);
    b.col('red').at(0, 0.42, 0, 0, 0, 0, () => b.box(0.74, 0.8, 0.48, 0.9, 0.95));
    b.col('redD').at(0, -0.04, 0, 0, 0, 0, () => b.box(0.8, 0.22, 0.52));
    b.col('black').at(0, 0.1, 0, 0, 0, 0, () => b.box(0.78, 0.12, 0.52));
    b.col('gold', 0.3).at(0, 0.1, 0.27, 0, 0, 0, () => b.box(0.18, 0.12, 0.05));
    b.line(0);
    b.col('white').at(0, 0.45, 0.245, 0, 0, 0.62, () => b.box(0.09, 0.86, 0.03));
    b.col('white').at(0, 0.45, 0.25, 0, 0, -0.62, () => b.box(0.09, 0.86, 0.03));
    b.line(OL).col('gold', 0.25);
    for (const s of [-1, 1]) b.at(s * 0.43, 0.8, 0, 0, 0, 0, () => b.box(0.26, 0.09, 0.42));
    b.at(0, 0.87, 0, 0, 0, 0, () => b.box(0.48, 0.1, 0.4));
  }),
  head: mk(b => {
    b.line(OL);
    b.col('skin').at(0, 0.3, 0, 0, 0, 0, () => b.box(0.48, 0.5, 0.44));
    b.col('white').at(0, 0.1, 0.03, 0, 0, 0, () => b.box(0.54, 0.2, 0.46));
    b.col('black').at(0, 0.62, 0, 0, 0, 0, () => b.cyl(0.27, 0.3, 0.66, 8));
    b.col('gold', 0.3).at(0, 0.66, 0, 0, 0, 0, () => b.cyl(0.31, 0.31, 0.09, 8));
    b.col('red', 0.1).at(0, 1.38, 0, 0, 0, 0, () => b.sph(0.09, 0.2, 0.09, 6, 4));
    b.col('gold', 0.4).at(0, 0.98, 0.29, 0, 0, 0, () => b.box(0.14, 0.14, 0.04));
    b.line(0);
    b.col('black').at(0, 0.21, 0.225, 0, 0, 0, () => b.box(0.3, 0.05, 0.03));
    b.col('white').at(0, 0.165, 0.232, 0, 0, 0, () => b.box(0.26, 0.06, 0.03));
    b.col('bad', 1.4); for (const s of [-1, 1]) b.at(s * 0.11, 0.38, 0.225, 0, 0, 0, () => b.box(0.09, 0.08, 0.03));
    b.col('black'); for (const s of [-1, 1]) b.at(s * 0.11, 0.45, 0.225, 0, 0, s * 0.3, () => b.box(0.13, 0.04, 0.03));
    b.col('#ff8a8a'); for (const s of [-1, 1]) b.at(s * 0.17, 0.27, 0.224, 0, 0, 0, () => b.box(0.08, 0.06, 0.02));
    b.col('skin').at(0, 0.3, 0.25, 0, 0, 0, () => b.box(0.08, 0.13, 0.08));
  }),
  leg: mk(b => {
    b.line(OL);
    b.col('white').at(0, -0.25, 0, 0, 0, 0, () => b.box(0.27, 0.5, 0.3));
    b.col('black').at(0, -0.72, 0, 0, 0, 0, () => b.box(0.3, 0.46, 0.34));
    b.at(0, -0.9, 0.14, 0, 0, 0, () => b.box(0.3, 0.12, 0.2));
  }),
  arm: mk(b => {
    b.line(OL);
    b.col('red').at(0, -0.26, 0, 0, 0, 0, () => b.box(0.2, 0.55, 0.22));
    b.col('gold', 0.2).at(0, -0.54, 0, 0, 0, 0, () => b.box(0.23, 0.08, 0.25));
    b.col('white').at(0, -0.66, 0, 0, 0, 0, () => b.box(0.18, 0.16, 0.18));
  }),
  rifle: mk(b => {
    b.line(0.035);
    b.col('wood').at(0, 0, -0.12, 0, 0, 0, () => b.box(0.1, 0.14, 0.45));
    b.col('black').at(0, 0.03, 0.08, 0, PI / 2, 0, () => b.cyl(0.045, 0.045, 0.8, 6));
    b.col('gold', 0.3).at(0, 0.03, 0.82, 0, PI / 2, 0, () => b.cyl(0.06, 0.06, 0.08, 6));
  }),
};
// ---- Gingerbread runner (1.45 m). Origin at the hips.
M.gin = {
  body: mk(b => {
    b.line(OL);
    b.col('ginger').at(0, 0.3, 0, 0, 0, 0, () => b.box(0.58, 0.64, 0.24, 0.82, 1));
    b.line(0).col('icing');
    for (let i = 0; i < 5; i++) b.at(-0.22 + i * 0.11, 0.02, 0.125, 0, 0, i % 2 ? 0.7 : -0.7, () => b.box(0.11, 0.035, 0.02));
    const gum = ['red', 'green', 'red'];
    gum.forEach((g, i) => b.col(g, 0.25).at(0, 0.16 + i * 0.15, 0.13, 0, 0, 0, () => b.sph(0.06, 0.06, 0.04, 6, 4)));
  }),
  head: mk(b => {
    b.line(OL);
    b.col('ginger').at(0, 0.3, -0.12, 0, PI / 2, 0, () => b.cyl(0.33, 0.33, 0.24, 10));
    b.line(0);
    b.col('icing').at(0, 0.3, 0.125, 0, PI / 2, 0, () => b.torus(0.3, 0.025, 14, 3));
    b.col('icing'); for (const s of [-1, 1]) b.at(s * 0.11, 0.38, 0.13, 0, 0, 0, () => b.sph(0.075, 0.075, 0.03, 6, 4));
    b.col('badG', 1.6); for (const s of [-1, 1]) b.at(s * 0.11, 0.37, 0.155, 0, 0, 0, () => b.sph(0.035, 0.035, 0.02, 5, 3));
    b.col('icing'); for (let i = 0; i < 5; i++) { const x = -0.12 + i * 0.06; b.at(x, 0.2 - Math.cos((i - 2) / 2 * 1.2) * 0.04 + 0.04, 0.13, 0, 0, 0, () => b.box(0.05, 0.03, 0.02)); }
    b.col('black'); for (const s of [-1, 1]) b.at(s * 0.11, 0.48, 0.13, 0, 0, -s * 0.5, () => b.box(0.1, 0.03, 0.02));
  }),
  leg: mk(b => {
    b.line(OL);
    b.col('ginger').at(0, -0.24, 0, 0, 0, 0, () => b.box(0.2, 0.5, 0.22));
    b.line(0).col('icing').at(0, -0.4, 0, 0, 0, 0, () => b.box(0.22, 0.04, 0.24));
  }),
  arm: mk(b => {
    b.line(OL);
    b.col('ginger').at(0, -0.2, 0, 0, 0, 0, () => b.box(0.18, 0.44, 0.2));
    b.line(0).col('icing').at(0, -0.34, 0, 0, 0, 0, () => b.box(0.2, 0.04, 0.22));
  }),
};
// ---- Possessed snowman (3.3 m). Base at the ground; mid and head stack on it.
M.snow = {
  base: mk(b => {
    b.line(OL * 1.3).col('snow').at(0, 0.82, 0, 0, 0, 0, () => b.sph(0.95, 0.85, 0.95, 10, 6));
    b.line(0).col('coal'); for (let i = 0; i < 2; i++) b.at(0, 0.95 + i * 0.3, 0.9 - i * 0.06, 0, 0, 0, () => b.sph(0.08, 0.08, 0.06, 5, 3));
  }),
  mid: mk(b => {
    b.line(OL * 1.3).col('snow').at(0, 0.25, 0, 0, 0, 0, () => b.sph(0.66, 0.6, 0.66, 10, 6));
    b.col('red').at(0, 0.72, 0, 0, 0, 0, () => b.torus(0.4, 0.11, 10, 4));
    b.at(0.26, 0.42, 0.42, 0, 0.25, 0.15, () => b.box(0.2, 0.55, 0.08));
    b.line(0).col('white'); for (let i = 0; i < 2; i++) b.at(0.25 + i * 0.03, 0.33 + i * 0.17, 0.465 - i * 0.04, 0, 0.25, 0.15, () => b.box(0.21, 0.05, 0.02));
    b.col('coal'); for (let i = 0; i < 2; i++) b.at(0, 0.18 + i * 0.22, 0.64 - i * 0.04, 0, 0, 0, () => b.sph(0.07, 0.07, 0.05, 5, 3));
  }),
  head: mk(b => {
    b.line(OL * 1.3).col('snow').at(0, 0.38, 0, 0, 0, 0, () => b.sph(0.46, 0.44, 0.46, 10, 6));
    b.col('black').at(0, 0.74, 0, 0, 0, 0, () => b.cyl(0.38, 0.38, 0.06, 10));
    b.at(0, 0.78, 0, 0, 0, 0, () => b.cyl(0.26, 0.29, 0.52, 10));
    b.col('bad', 0.5).at(0, 0.83, 0, 0, 0, 0, () => b.cyl(0.3, 0.3, 0.09, 10));
    b.col('#ff8a1e').at(0, 0.36, 0.38, 0, PI / 2, 0, () => b.cyl(0.075, 0, 0.5, 6));
    b.line(0);
    b.col('bad', 2.2); for (const s of [-1, 1]) b.at(s * 0.16, 0.5, 0.39, 0, 0, 0, () => b.sph(0.085, 0.085, 0.06, 6, 4));
    b.col('black'); for (const s of [-1, 1]) b.at(s * 0.16, 0.62, 0.38, 0, -0.3, s * 0.5, () => b.box(0.18, 0.05, 0.04));
    b.col('coal'); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.32; b.at(Math.sin(a) * 0.2, 0.22 + Math.cos(a) * 0.05 - 0.05 + Math.abs(i - 2) * 0.03, 0.41, 0, 0, 0, () => b.sph(0.04, 0.04, 0.03, 4, 3)); }
  }),
  arm: mk(b => {
    b.line(0.035).col('woodD').at(0, -0.45, 0, 0, 0, 0, () => b.box(0.07, 0.9, 0.07));
    for (const s of [-1, 1]) b.at(s * 0.08, -0.82, 0, 0, 0, s * 0.6, () => b.box(0.05, 0.25, 0.05));
  }),
};
// ---- Krampus (about 11 m). Origin at the hips.
const KOL = 0.12;
M.kr = {
  torso: mk(b => {
    b.line(KOL);
    b.col('fur').at(0, 0.9, 0, 0, 0, 0, () => b.box(2.6, 1.9, 1.8, 1.05, 1));
    b.col('fur').at(0, 2.8, 0, 0, 0, 0, () => b.box(3.6, 2.3, 2.2, 0.82, 0.9));
    b.col('furD');
    for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; b.at(Math.sin(a) * 1.7, 3.85 + Math.cos(a) * 0.15, -0.1, 0, 0, -a * 0.9, () => b.cyl(0.42, 0, 1.2, 5)); }
    b.col('wood').at(0, 3.3, -1.7, 0, 0, 0, () => b.box(2.5, 2.5, 1.2, 1.1, 1));
    b.col('#e8e2d0'); for (let i = 0; i < 7; i++) b.at(-1.0 + i * 0.33, 4.4, -1.7 + (i % 2) * 0.3, 0, 0.1 * (i % 3 - 1), (i - 3) * 0.08, () => b.cyl(0.07, 0.05, 1.8, 5));
      b.line(0.06).col('#6a6a7a');
    for (let i = 0; i < 9; i++) { const t = i / 8; b.at(-1.4 + t * 2.8, 3.7 - t * 1.9, 1.12, 0, 0, 0.6, () => b.torus(0.18, 0.06, 6, 3)); }
    b.col('gold', 0.4); for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4; b.at(-1.4 + t * 2.8, 3.55 - t * 1.9, 1.3, 0, 0, 0, () => b.sph(0.22, 0.22, 0.22, 6, 4)); }
    b.line(0).col('furD').at(0, 2.8, 0.2, 0, 0, 0, () => b.box(1.6, 1.6, 1.8));
  }),
  plate: mk(b => { b.line(KOL).col('furD').at(0.8, 0, 0, 0, 0, 0, () => b.box(1.6, 1.8, 0.35)); b.line(0).col('fur'); for (let i = 0; i < 3; i++) b.at(0.3 + i * 0.5, 0.95, 0.05, 0, 0, 0, () => b.cyl(0.18, 0, 0.5, 4)); }),
  heart: mk(b => {
    b.line(0.08).col('coal', 0.2).sph(0.75, 0.7, 0.55, 8, 5);
    b.line(0).col('ember', 2.4); for (let i = 0; i < 6; i++) { const a = i * 1.05; b.at(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.46, 0, 0, a, () => b.box(0.32, 0.07, 0.06)); }
    b.col('bad', 2.2).at(0, 0, 0.5, 0, 0, 0, () => b.sph(0.22, 0.22, 0.1, 6, 4));
  }),
  head: mk(b => {
    b.line(KOL);
    b.col('fur').at(0, 0.6, 0, 0, 0, 0, () => b.box(1.4, 1.35, 1.4));
    b.col('fur').at(0, 0.38, 0.95, 0, 0, 0, () => b.box(0.95, 0.72, 1.2, 0.85, 1));
    b.col('black').at(0, 0.55, 1.58, 0, 0, 0, () => b.box(0.52, 0.32, 0.18));
    b.col('furD').at(0, 1.07, 0.66, 0, 0, 0, () => b.box(1.55, 0.26, 0.32));
    for (const s of [-1, 1]) b.col('fur').at(s * 0.9, 0.85, 0, 0, 0, s * -0.9, () => b.box(0.25, 0.75, 0.4, 0.4, 1));
    b.col('furD').at(0, -0.12, 0.8, 0, PI, 0, () => b.cyl(0.35, 0, 1.1, 5));
    b.col('#e0303a', 0.15).at(0, 0.05, 1.55, 0, 0.9, 0, () => b.box(0.28, 0.06, 1.1));
    b.line(0);
    b.col('#ff2020', 2.6); for (const s of [-1, 1]) b.at(s * 0.38, 0.85, 0.71, 0, 0, s * -0.25, () => b.box(0.3, 0.13, 0.08));
    b.col('#f4ecd6'); for (let i = 0; i < 4; i++) b.at(-0.3 + i * 0.2, 0.2, 1.45, 0, PI, 0, () => b.cyl(0.05, 0, 0.18, 4));
  }),
  horn: [-1, 1].map(side => mk(b => {
    b.line(KOL * 0.8).col('horn');
    let r = 0.36, len = 0.75;
    for (let i = 0; i < 5; i++) {
      const nr = r * 0.78;
      if (i === 4) b.col('bad', 2.4);
      b.cyl(r, i === 4 ? 0 : nr, len, 6);
      b.t(0, len * 0.95, 0).r(0, -0.28, -0.32 * side);
      r = nr; len *= 0.92;
    }
  })),
  arm: mk(b => {
    b.line(KOL);
    b.col('fur').at(0, -1.0, 0, 0, 0, 0, () => b.box(1.0, 2.1, 1.0));
    b.col('furD').at(0, -2.9, 0.3, 0, -0.35, 0, () => b.box(0.85, 1.9, 0.85));
    b.col('#1a121a').at(0, -4.0, 0.75, 0, -0.35, 0, () => b.box(0.95, 0.6, 0.95));
    b.col('#f0e4c4'); for (let i = 0; i < 4; i++) b.at(-0.33 + i * 0.22, -4.3, 1.05, 0, -2.2, 0, () => b.cyl(0.1, 0, 0.75, 4));
  }),
  leg: mk(b => {
    b.line(KOL);
    b.col('fur').at(0, -1.0, 0.3, 0, -0.35, 0, () => b.box(1.15, 2.2, 1.2, 0.85, 1));
    b.col('furD').at(0, -2.75, -0.15, 0, 0.45, 0, () => b.box(0.8, 1.9, 0.8));
    b.col('#120c12').at(0, -3.95, 0.15, 0, 0, 0, () => b.box(0.9, 0.5, 1.15));
  }),
  lantern: mk(b => {
    b.line(0.05).col('#6a6a7a').at(0, -1.0, 0, 0, 0, 0, () => b.box(0.08, 2.0, 0.08));
    b.line(0.08).col('black').at(0, -2.15, 0, 0, 0, 0, () => b.box(0.95, 0.12, 0.95));
    b.at(0, -3.35, 0, 0, 0, 0, () => b.box(0.95, 0.12, 0.95));
    b.at(0, -2.0, 0, 0, 0, 0, () => b.cyl(0.35, 0, 0.35, 4, PI / 4));
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * 0.42, -2.75, z * 0.42, 0, 0, 0, () => b.box(0.08, 1.15, 0.08));
    b.line(0).col('badG', 2.2).at(0, -2.75, 0, 0, 0, 0, () => b.sph(0.38, 0.5, 0.38, 6, 4));
  }),
};
// ---- flying corrupted ornament (enemy)
M.orn = mk(b => {
  b.line(OL).col('bad', 0.55).sph(0.5, 0.5, 0.5, 9, 6);
  b.col('gold', 0.2).at(0, 0.45, 0, 0, 0, 0, () => b.cyl(0.16, 0.16, 0.18, 6));
  b.col('badG', 1.0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.at(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42, -a + PI / 2, 0, -PI / 2, () => b.cyl(0.12, 0, 0.42, 4)); }
  b.line(0).col('badG', 2.0); for (const s of [-1, 1]) b.at(s * 0.17, 0.08, 0.47, 0, 0, s * 0.3, () => b.box(0.15, 0.06, 0.04));
});
// ---- enemy projectiles
M.cork = mk(b => { b.line(0.03).col('#d8b07a').at(0, 0, -0.15, 0, PI / 2, 0, () => b.cyl(0.13, 0.1, 0.3, 7)); });
M.ball = mk(b => { b.line(0.05).col('snow').sph(0.55, 0.55, 0.55, 8, 5); b.line(0).col('snowB'); for (let i = 0; i < 5; i++) b.at(Math.cos(i * 1.3) * 0.45, Math.sin(i * 2.1) * 0.35, Math.sin(i * 1.3) * 0.45, 0, 0, 0, () => b.sph(0.16, 0.12, 0.16, 5, 3)); });
M.coal = mk(b => { b.line(0.05).col('coal').sph(0.42, 0.36, 0.4, 6, 4); b.line(0).col('ember', 2.0); for (let i = 0; i < 4; i++) b.at(Math.cos(i * 1.6) * 0.3, Math.sin(i * 2.3) * 0.25, Math.sin(i * 1.6) * 0.32, i, i, 0, () => b.box(0.22, 0.05, 0.05)); });
// your snowball
M.mine = mk(b => b.col('white', 0.35).sph(0.13, 0.13, 0.13, 6, 4));

// ---- props
const ORN_COLS = ['red', 'gold', 'blue', 'green', 'pink', 'teal'];
M.ornP = ORN_COLS.map(c => mk(b => {
  b.line(0).col('#888898').at(0, 0.35, 0, 0, 0, 0, () => b.box(0.025, 0.7, 0.025));
  b.line(0.04).col(c, 0.25).sph(0.36, 0.36, 0.36, 9, 6);
  b.col('gold', 0.3).at(0, 0.32, 0, 0, 0, 0, () => b.cyl(0.11, 0.11, 0.12, 6));
  b.line(0).col(c === 'gold' ? 'red' : 'cream', 0.3).torus(0.365, 0.035, 12, 3);
}));
M.bell = mk(b => {
  b.line(0).col('#888898').at(0, 0.4, 0, 0, 0, 0, () => b.box(0.03, 0.6, 0.03));
  b.line(0.04).col('gold', 0.25).at(0, -0.55, 0, 0, 0, 0, () => b.cyl(0.48, 0.2, 0.6, 10));
  b.at(0, 0.05, 0, 0, 0, 0, () => b.sph(0.2, 0.12, 0.2, 8, 4));
  b.col('goldD').at(0, -0.6, 0, 0, 0, 0, () => b.sph(0.12, 0.12, 0.12, 6, 4));
  b.col('red'); for (const s of [-1, 1]) b.at(s * 0.16, 0.12, 0.05, 0, 0, s * 0.5, () => b.box(0.26, 0.12, 0.08));
});
const GIFT_COLS = [['red', 'gold'], ['green', 'red'], ['blue', 'cream'], ['gold', 'green'], ['pink', 'white']];
M.gift = GIFT_COLS.map(([c1, c2]) => mk(b => {
  b.line(OL).col(c1, 0.05).at(0, 0.4, 0, 0, 0, 0, () => b.box(0.9, 0.8, 0.9));
  b.line(0).col(c2, 0.15);
  b.at(0, 0.4, 0, 0, 0, 0, () => b.box(0.18, 0.82, 0.92)); b.at(0, 0.4, 0, 0, 0, 0, () => b.box(0.92, 0.82, 0.18));
  b.line(0.03); for (const s of [-1, 1]) b.at(s * 0.16, 0.9, 0, 0, 0, s * 0.6, () => b.torus(0.14, 0.05, 8, 3));
}));
M.crate = mk(b => {
  b.line(OL).col('#b02028').at(0, 0.4, 0, 0, 0, 0, () => b.box(1.2, 0.8, 0.9));
  b.line(0).col('#ffd23d', 0.4); for (const y of [0.15, 0.65]) b.at(0, y, 0, 0, 0, 0, () => b.box(1.22, 0.1, 0.92));
  b.col('#ffd23d', 0.6).at(0, 0.4, 0.46, 0, 0, 0, () => b.box(0.32, 0.32, 0.02));
  b.col('black').at(0, 0.4, 0.47, 0, 0, 0, () => b.box(0.06, 0.2, 0.02));
  const rc = ['red', 'blue', 'green', 'gold', 'pink'];
  b.line(0.03);
  for (let i = 0; i < 5; i++) { const x = -0.42 + i * 0.21; b.col(rc[i], 0.2).at(x, 0.8, (i % 2) * 0.15 - 0.07, 0, 0, 0, () => b.cyl(0.08, 0.08, 0.55, 6)); b.col('white').at(x, 1.35, (i % 2) * 0.15 - 0.07, 0, 0, 0, () => b.cyl(0.1, 0, 0.2, 6)); }
});
// a short swag of corrupted lights between two posts (bulbs are drawn as glow sprites on top)
M.swag = mk(b => {
  b.line(0.03).col('#2a2a38');
  for (const s of [-1, 1]) b.at(s * 2.2, -3.2, 0, 0, 0, 0, () => b.cyl(0.08, 0.08, 3.4, 6));
  b.line(0);
  for (let i = 0; i < 8; i++) { const x0 = -2.2 + i * 0.55, x1 = x0 + 0.55, sag = x => -0.5 * (1 - (x / 2.2) ** 2); const y0 = sag(x0), y1 = sag(x1);
    b.at((x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.atan2(y1 - y0, 0.55), () => b.box(0.58, 0.03, 0.03)); }
});
const SWAG_BULBS = []; for (let i = 0; i < 7; i++) { const x = -1.65 + i * 0.55; SWAG_BULBS.push([x, -0.5 * (1 - (x / 2.2) ** 2) - 0.12, 0]); }
M.swagBulb = mk(b => b.col('#ffffff', 0.2).sph(0.11, 0.15, 0.11, 5, 3));

// ---- pickups
M.cocoa = mk(b => { b.line(0.04).col('red', 0.3).cyl(0.22, 0.24, 0.42, 8); b.col('white', 0.3).at(0, 0.42, 0, 0, 0, 0, () => b.cyl(0.22, 0.25, 0.08, 8)); b.col('red').at(0.27, 0.22, 0, 0, PI / 2, 0, () => b.torus(0.1, 0.04, 6, 3)); });
M.starP = mk(b => {
  b.line(0.04).col('gold', 1.2);
  for (let i = 0; i < 5; i++) b.at(0, 0, 0, 0, 0, i / 5 * TAU, () => b.at(0, 0.2, 0, 0, 0, 0, () => b.box(0.24, 0.4, 0.14, 0.1, 0.5)));
});
M.candy = mk(b => { b.line(0.04).col('white', 0.2).at(0, -0.3, 0, 0, 0, 0, () => b.cyl(0.07, 0.07, 0.6, 6)); b.col('red', 0.2).at(0.12, 0.3, 0, 0, PI / 2, 0, () => b.torus(0.12, 0.07, 8, 4, PI)); });

// ---- debris chunks
M.chip = { wood: mk(b => b.line(0.02).col('red').box(0.22, 0.14, 0.12)), black: mk(b => b.line(0.02).col('black').box(0.22, 0.16, 0.14)), gold: mk(b => b.col('gold', 0.3).box(0.16, 0.08, 0.16)),
  skin: mk(b => b.line(0.02).col('skin').box(0.2, 0.2, 0.16)), white: mk(b => b.line(0.02).col('white').box(0.2, 0.16, 0.14)),
  cookie: mk(b => b.line(0.02).col('ginger').box(0.2, 0.16, 0.12, 0.6, 1)), icing: mk(b => b.col('icing').box(0.12, 0.05, 0.05)),
  snow: mk(b => b.line(0.03).col('snow').sph(0.3, 0.24, 0.3, 5, 3)), coal: mk(b => b.col('coal', 0.3).sph(0.12, 0.1, 0.12, 4, 3)),
  carrot: mk(b => b.col('#ff8a1e').cyl(0.06, 0, 0.36, 5)), hat: mk(b => { b.line(0.03).col('black').cyl(0.36, 0.36, 0.06, 8); b.at(0, 0.04, 0, 0, 0, 0, () => b.cyl(0.25, 0.28, 0.48, 8)); }),
  fur: mk(b => b.line(0.05).col('fur').box(0.8, 0.5, 0.6)), horn: mk(b => b.line(0.05).col('horn').cyl(0.25, 0.1, 0.8, 5)),
  glass: ORN_COLS.map(c => mk(b => b.col(c, 0.4).box(0.16, 0.03, 0.12, 0.2, 1))),
  paper: GIFT_COLS.map(([c]) => mk(b => b.col(c).box(0.3, 0.02, 0.22))),
  purple: mk(b => b.col('bad', 1.4).box(0.14, 0.14, 0.14)),
};

// ---- in your hands. Guns point along -z; the sleigh and Santa sit around the bottom of the view.
const VOL = 0.012;
M.blaster = mk(b => {
  b.line(VOL);
  b.col('#7ec8ff', 0.05).at(0, 0, 0, 0, 0, 0, () => b.box(0.15, 0.13, 0.42));
  b.col('#4a8ad8').at(0, -0.04, 0.12, 0, 0, 0, () => b.box(0.155, 0.06, 0.2));
  b.col('white', 0.1).at(0, 0.02, -0.2, 0, -PI / 2, 0, () => b.cyl(0.05, 0.045, 0.24, 8));
  b.col('red'); for (let i = 0; i < 3; i++) b.at(0, 0.02, -0.25 - i * 0.065, 0, PI / 2, 0, () => b.torus(0.05, 0.012, 8, 3));
  b.col('white', 0.15).at(0, 0.13, 0.04, 0, 0, 0, () => b.sph(0.085, 0.085, 0.085, 7, 5));
  b.col('#7ec8ff').at(0, 0.075, 0.04, 0, 0, 0, () => b.cyl(0.07, 0.07, 0.03, 8));
  b.col('red').at(0, -0.12, 0.13, 0, 0.35, 0, () => b.box(0.07, 0.15, 0.09));
  b.col('red').at(0.01, -0.13, 0.16, 0, 0.35, 0, () => b.box(0.12, 0.13, 0.14));
  b.col('white').at(0.01, -0.21, 0.19, 0, 0.35, 0, () => b.box(0.13, 0.05, 0.15));
});
M.shotgun = mk(b => {
  b.line(VOL);
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) b.col(i % 2 ? 'white' : 'red', 0.08).at(s * 0.042, 0.03, -0.12 - i * 0.07, 0, -PI / 2, 0, () => b.cyl(0.04, 0.04, 0.07, 7));
  b.col('green').at(0, -0.02, -0.24, 0, 0, 0, () => b.box(0.11, 0.07, 0.16));
  b.col('wood').at(0, 0, 0.05, 0, 0, 0, () => b.box(0.13, 0.12, 0.28));
  for (let i = 0; i < 6; i++) b.col(i % 2 ? 'white' : 'red', 0.08).at(0, -0.06 - Math.sin(i / 5 * PI) * 0.12, 0.2 + Math.cos(i / 5 * PI) * -0.09 + 0.09, 0, 0, 0, () => b.box(0.06, 0.06, 0.06));
  b.col('red').at(0.01, -0.12, 0.08, 0, 0.35, 0, () => b.box(0.12, 0.13, 0.14));
  b.col('white').at(0.01, -0.2, 0.11, 0, 0.35, 0, () => b.box(0.13, 0.05, 0.15));
});
M.sleighL = mk(b => {
  b.line(VOL * 2);
  b.col('red', 0.05).at(0, 0, 0, 0, 0, 0, () => b.box(0.14, 0.32, 1.7));
  b.col('gold', 0.35).at(0.02, 0.17, 0, 0, 0, 0, () => b.box(0.18, 0.05, 1.72));
  b.col('gold', 0.35); for (let i = 0; i < 4; i++) b.at(0.075, 0.0, -0.7 + i * 0.45, 0, 0, PI / 2, () => b.torus(0.07, 0.015, 8, 3));
});
M.santa = mk(b => {
  b.line(VOL * 2);
  b.col('red').at(0, 0, 0, 0, 0, 0, () => b.box(0.62, 0.5, 0.42, 0.85, 1));
  b.col('white').at(0, 0.27, 0, 0, 0, 0, () => b.box(0.56, 0.1, 0.44));
  b.col('skin').at(0, 0.36, -0.02, 0, 0, 0, () => b.box(0.24, 0.12, 0.22));
  b.col('white').at(0, 0.42, 0, 0, 0, 0, () => b.cyl(0.19, 0.19, 0.08, 8));
  b.col('red').at(0, 0.48, 0, 0, 0.25, 0, () => b.cyl(0.17, 0, 0.42, 8));
  b.col('white', 0.1).at(0, 0.86, 0.1, 0, 0, 0, () => b.sph(0.07, 0.07, 0.07, 6, 4));
  b.col('white').at(0, 0.18, -0.22, 0, 0, 0, () => b.box(0.2, 0.2, 0.05));
});
