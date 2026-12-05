// =====================================================================================
//  Input and the build ring. Mouse: click a pad for the ring, click a tower to build;
//  click a built tower to upgrade or sell. Keys 1-4 build on the selected pad, Space sends
//  the next wave, Esc closes the ring. Touch: the same with taps, a big Next wave button,
//  no drag or pinch. The ring's discs and tower icons are drawn on the canvas (06_scene);
//  the DOM buttons on top carry the names, the prices and the taps.
// =====================================================================================
const U = { hover: -1, ringT: 0, touch: false, ring: { open: false, pad: -1, cx: 0, cy: 0, R: 0, opts: [], hoverType: null, hoverUp: false, hoverKey: null }, treeLit: 0, hour: 11, min: 0 };
const $ = id => document.getElementById(id);
const CANE_SVG = '<svg viewBox="0 0 10 14"><path d="M3 13 V5 a2.5 2.5 0 0 1 5 0" fill="none" stroke="#1c130d" stroke-width="3.6" stroke-linecap="round"/><path d="M3 13 V5 a2.5 2.5 0 0 1 5 0" fill="none" stroke="#c43a2c" stroke-width="1.8" stroke-linecap="round"/></svg>';
const TIPS = { nut: 'one big walnut at a time', gram: 'fast snowballs', mint: 'lobs a peppermint that splashes', bell: 'rings on the beat and slows them down' };

function padAt(x, y) {
  let best = -1, bd = 1e9; const hr = Math.max(48 * LAY.s, 30);
  for (const p of G.pads) { toScr(p.x, p.y); const d = Math.hypot((x - SX) * .9, (y - SY + (p.tower ? 30 * LAY.s : 0)) * (p.tower ? .6 : 1.4)); if (d < hr && d < bd) { bd = d; best = p.i; } }
  return best;
}
function openRing(pi) {
  if (MODE !== 'play') return;
  const pad = G.pads[pi], g = U.ring; toScr(pad.x, pad.y);
  g.open = true; g.pad = pi; g.hoverType = null; g.hoverUp = false; g.hoverKey = null; U.ringT = 0;
  const Rr = 64, mx = Rr + 46, myT = Rr + 54, myB = Rr + 72;
  g.R = Rr; g.cx = clamp(SX, mx, LAY.W - mx); g.cy = clamp(SY - (pad.tower ? 30 * LAY.s : 0), myT, LAY.H - myB);
  g.opts = [];
  if (!pad.tower) {
    TKEYS.forEach((type, i) => { const dx = i % 2 ? 1 : -1, dy = i < 2 ? -1 : 1; g.opts.push({ key: String(i + 1), kind: 'build', type, x: g.cx + dx * Rr * .78, y: g.cy + dy * Rr * .78, enabled: G.canes >= TOWERS[type].cost, cost: TOWERS[type].cost, name: TOWERS[type].short }); });
  } else {
    const t = pad.tower, uc = upgradeCost(t);
    g.opts.push({ key: 'up', kind: 'up', x: g.cx, y: g.cy - Rr, enabled: t.lv === 0 && G.canes >= uc, cost: t.lv === 0 ? uc : 0, name: t.lv === 0 ? 'Upgrade' : 'Top of the line' });
    g.opts.push({ key: 'sell', kind: 'sell', x: g.cx, y: g.cy + Rr, enabled: true, cost: sellValue(t), name: 'Sell', plus: true });
  }
  renderRingDom(); tipFor(null); $('toast').classList.remove('on');
  Snd.sfx('open');
}
function closeRing(sound = true) { if (!U.ring.open) return; U.ring.open = false; U.ring.pad = -1; $('ringUI').classList.remove('on'); $('ringUI').innerHTML = ''; $('tip').classList.remove('on'); if (sound) Snd.sfx('close'); }
function renderRingDom() {
  const el = $('ringUI'); el.innerHTML = '';
  for (const o of U.ring.opts) {
    const b = document.createElement('button'); b.className = 'opt' + (o.enabled ? '' : ' off'); b.style.left = o.x + 'px'; b.style.top = o.y + 'px'; b.dataset.key = o.key;
    b.setAttribute('aria-label', o.name);
    const cost = o.kind === 'up' && !o.cost ? '' : `<span class="cost">${o.plus ? '+' : ''}${CANE_SVG}${o.cost}</span>`;
    b.innerHTML = `${o.kind === 'build' ? `<span class="k">${o.key}</span>` : ''}${cost}<span class="nm">${o.name}</span>`;
    b.addEventListener('click', ev => { ev.stopPropagation(); choose(o); });
    b.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') hoverOpt(o); });
    b.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') hoverOpt(null); });
    el.appendChild(b);
  }
  el.classList.add('on');
}
function hoverOpt(o) {
  const g = U.ring; g.hoverKey = o ? o.key : null; g.hoverType = o && o.kind === 'build' ? o.type : null; g.hoverUp = !!(o && o.kind === 'up'); tipFor(o);
}
function tipFor(o) {
  const tip = $('tip'), pad = G.pads[U.ring.pad];
  if (!U.ring.open) { tip.classList.remove('on'); return; }
  let html;
  if (o && o.kind === 'build') html = `<b>${TOWERS[o.type].name}</b>: ${TIPS[o.type]}`;
  else if (pad.tower) { const T = TOWERS[pad.tower.type]; html = `<b>${T.name}${pad.tower.lv ? ' ★' : ''}</b>: ${TIPS[pad.tower.type]}`; }
  else html = U.touch ? 'Tap a toy to build it' : 'Pick a toy to build it';
  tip.innerHTML = html; tip.classList.add('on');
}
function choose(o) {
  if (MODE !== 'play') return;
  const pi = U.ring.pad;
  if (!o.enabled) { Snd.sfx('nope'); toast(o.kind === 'up' && !o.cost ? 'Already the best!' : 'Not enough candy canes!'); return; }
  if (o.kind === 'build') build(G, pi, o.type);
  else if (o.kind === 'up') upgrade(G, pi);
  else if (o.kind === 'sell') sell(G, pi);
  closeRing(false);
}
function keyBuild(i) {
  if (!U.ring.open) return false; const o = U.ring.opts.find(q => q.key === String(i)); if (o) { choose(o); return true; } return false;
}
let toastTimer = 0;
function toast(msg, ms = 1300) { const el = $('toast'); el.textContent = msg; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), ms); }
function canesShown(n) { const el = $('canes'); if (el.textContent !== String(n)) { el.textContent = n; const h = $('hud'); h.classList.add('bump'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.remove('bump'), 120); } }

function setupInput() {
  const cv = $('gl'); let down = null;
  cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; if (e.pointerType !== 'mouse') U.touch = true; });
  cv.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 14) { down = null; return; } down = null;
    if (MODE === 'payoff') { payoffSkip(); return; }
    if (MODE !== 'play') return;
    const pi = padAt(e.clientX, e.clientY);
    if (pi >= 0 && !(U.ring.open && U.ring.pad === pi)) openRing(pi); else closeRing();
  });
  cv.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || MODE !== 'play') return; U.hover = padAt(e.clientX, e.clientY); cv.classList.toggle('hot', U.hover >= 0); });
  cv.addEventListener('pointerleave', () => { U.hover = -1; });
  window.addEventListener('keydown', e => {
    document.body.classList.add('keys');
    if (MODE === 'card') { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); start(); } return; }
    if (e.repeat && MODE !== 'play') { e.preventDefault(); return; }
    if (MODE === 'payoff') { if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') { e.preventDefault(); payoffSkip(); } return; }
    if (MODE === 'end') { if ((e.code === 'Enter' || e.code === 'Space') && performance.now() - endAt > 900) { e.preventDefault(); restart(); } return; }
    if (MODE !== 'play') return;
    if (e.code === 'Space') { e.preventDefault(); nextWave(); }
    else if (e.code === 'Escape') closeRing();
    else if (/^Digit[1-4]$/.test(e.code) || /^Numpad[1-4]$/.test(e.code)) keyBuild(+e.code.slice(-1));
  });
  const nx = $('next');
  nx.addEventListener('click', e => { e.stopPropagation(); nextWave(); });
  $('go').addEventListener('click', e => { e.stopPropagation(); start(); });
  $('again').addEventListener('click', e => { e.stopPropagation(); if (MODE === 'end') restart(); });
  // sound starts from a released tap or a key, caught before any button can stop it, and is retried until it runs
  for (const k of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(k, () => { if (MODE !== 'card' || k === 'keydown') Snd.unlock(); }, { capture: true, passive: true });
  if (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window) { U.touch = true; document.body.classList.add('touch'); } else document.body.classList.add('keys');
}
function nextWave() {
  if (MODE !== 'play') return;
  const n = callNext(G);
  if (n < 0) { if (!G.over && G.wave < WAVES.length) { Snd.sfx('nope'); toast('This wave is still on its way!', 1200); } return; }
  $('next').classList.add('down'); setTimeout(() => $('next').classList.remove('down'), 120);
}
