// ---- start: paint the art, lay out the bakery, the cookie bouncing behind the start card
function boot() {
  initGL(); buildArt(); uploadAtlas();
  buildStrings(); buildPile();
  // the card icons and the little cookie beside every price, painted by the same code as the scene
  [ICON.cane, ICON.oven, ICON.elf].forEach((p, i) => $('i' + i).getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.d.buffer.slice(0)), p.w, p.h), 0, 0));
  const ck = toCanvas(SPR.mini[0].pix).toDataURL();
  for (const el of document.querySelectorAll('.ck')) el.style.backgroundImage = `url(${ck})`;
  loadBest();
  newGame(1); G.built = { hut: -9 };
  resize(); layout();
  snowInit(G.snow);
  initInput();
  cardsUpdate(true);
  const relayout = () => { resize(); layout(); PARTS.length = 0; POPS.length = 0; buildPile(); };
  window.addEventListener('resize', () => { relayout(); setTimeout(relayout, 250); });
  if (DEV && window.devHook) window.devHook();
  requestAnimationFrame(frame);
}
boot();
