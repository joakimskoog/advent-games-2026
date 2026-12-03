// =====================================================================================
//  Dev only: the code-drawn reference sheet (dev.html?sheet=1). Santa, every look-alike,
//  the folk, children, tomtar, animals and the palette, drawn by the game's own renderer.
// =====================================================================================
function setupSheet() {
  game.mode = 'sheet'; $('card').classList.add('hide');
  Scene.objs.length = 0; Scene.later.length = 0;
  const b = new Brush(256); b.box(500, 300, 700, 500, 0, P.paper, 0); Scene.backdrop = b.bake();
  const labels = [], row = (y, items) => items.forEach(([name, o], i) => { o.x = 70 + i * 92; o.y = y; labels.push([name, o.x, y + 8]); fig(o); });
  const still = { poses: [{}], fps: 1 };
  row(70, [['Santa', { spec: SANTA_F, s: SANTA_S, ...still }], ['baker', { spec: LOOK.baker, ...still }], ['red-coat lady', { spec: LOOK.redLady, ...still }], ['miller', { spec: LOOK.miller, ...still }],
    ['old man in blue', { spec: LOOK.oldBlue, ...still }], ['boy as Santa', { kind: 'kid', spec: LOOK.santaBoy, ...still }], ['postman', { spec: LOOK.postman, ...still }], ['tomte', { kind: 'tomte', spec: TOMTE, ...still }]]);
  row(140, Object.entries(FOLK).slice(0, 9).map(([k, f]) => [k, { spec: f, ...still }]));
  row(200, [...KIDS.map((f, i) => ['child ' + (i + 1), { kind: 'kid', spec: f, ...still }]), ['dog', { kind: 'dog', ...still }], ['cat', { kind: 'cat', ...still }], ['robin', { kind: 'bird', robin: true, s: 1.6, ...still }]]);
  row(262, [['hare', { kind: 'hare', ...still }], ['walk A', { spec: FOLK.basket, poses: [WALK[0]], fps: 1 }], ['walk B', { spec: FOLK.basket, poses: [WALK[1]], fps: 1 }], ['sing', { kind: 'kid', spec: KIDS[1], poses: [SING[0]], fps: 1 }],
    ['Santa wave', { spec: SANTA_F, s: SANTA_S, poses: [SANTA_WAVE[0]], fps: 1 }], ['Santa wink', { spec: SANTA_F, s: SANTA_S, poses: [SANTA_WAVE[1]], fps: 1 }]]);
  const sw = Object.entries(P).filter(([k]) => !/sky|hill|sun|glass/.test(k));
  addObj({ x: 0, y: 300, draw: (bb) => sw.forEach(([k, c], i) => bb.box(30 + (i % 16) * 46, 300 + Math.floor(i / 16) * 34, 18, 12, 2, c, 1)) });
  sw.forEach(([k], i) => labels.push([k, 30 + (i % 16) * 46, 300 + Math.floor(i / 16) * 34 + 14]));
  Cam.x = 400; Cam.y = 230; Cam.z = Math.min(G.w / 820, G.h / 420);
  Input.enabled = false; Cam.w = G.w; Cam.h = G.h;
  const host = $('sheet'); host.style.display = 'block';
  const place = () => { host.innerHTML = ''; for (const [n, x, y] of labels) { const d = document.createElement('div'); const [sx, sy] = worldToScreen(x, y); d.style.left = sx + 'px'; d.style.top = sy + 'px'; d.textContent = n; host.appendChild(d); } };
  setTimeout(place, 50);
}
