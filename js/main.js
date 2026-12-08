'use strict';
/* Provides: window.__dc (debug), boot()
   Uses: everything */

window.__dc = { centerMove, virtualMove, get state() { return World.state; }, get run() { return RUN; }, C, scramble, fitAuf, llCase, altAlgs, PLLCASE, prep, PIECES, analyze, ORIENTS };

/* ================= boot ================= */
function boot() {
  Store.load();
  try { const ui = JSON.parse(localStorage.getItem(KEY + '-ui') || 'null'); if (ui) { App.mode = ['train', 'timer'].includes(ui.mode) ? ui.mode : 'learn'; App.cat = ['OLL', 'PLL', 'LL'].includes(ui.cat) ? ui.cat : 'OLL'; } } catch (e) { /* ignore */ }
  World.cube3d = new Cube3D();
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { App.mode = b.dataset.mode; render(); }));
  $('#cube-pill').addEventListener('click', () => openCubePanel());
  $('#settings-btn').addEventListener('click', () => openSettings());
  setPill();
  render();
}
boot();
