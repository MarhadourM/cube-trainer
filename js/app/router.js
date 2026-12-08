'use strict';
/* Provides: stopRun, catSets, casesOf, groupsOf, caseIdsInGroup, caseName, render, mount, catSeg, grow, bench, backBar, needHome, setupTape, staticTape
   Uses: everything above; views (renderHome, startTrain, startTimer) */

/* ================= views ================= */
function stopRun() { if (RUN && RUN.stop) RUN.stop(); RUN = null; if (World.cube3d) { World.cube3d.highlight(null); World.cube3d.setO(C.ID_O); } }
const catSets = (cat) => (cat === 'LL' ? ['OLL', 'PLL'] : [cat]);
const casesOf = (set) => A.CASES.filter((c) => c.set === set);
const groupsOf = (set) => (set === 'OLL' ? A.OLL_GROUPS : A.PLL_GROUPS);
function caseIdsInGroup(set, g) { return set === 'OLL' ? A.OLL_GROUPS[g].map((n) => 'OLL' + n) : A.PLL_GROUPS[g].map((n) => 'PLL' + n); }
const caseName = (id) => (BYID[id].set === 'PLL' ? 'PLL ' + BYID[id].nick : 'OLL ' + BYID[id].num);

// opts: passed to startTrain (e.g. { only: [...] } for a review)
function render(opts) {
  stopRun();
  closeModal(true);
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.mode === App.mode)));
  try { localStorage.setItem(KEY + '-ui', JSON.stringify({ mode: App.mode, cat: App.cat })); } catch (e) { /* ignore */ }
  if (App.mode === 'learn') renderHome(); else if (App.mode === 'timer') startTimer(); else startTrain(opts);
  window.scrollTo({ top: 0 });
}
function mount(node) { const m = $('#main'); m.innerHTML = ''; node.classList.add('view'); m.append(node); }
// cur: the category shown as selected; noLL: hide OLL+PLL (Apprendre)
function catSeg(cur, noLL) {
  cur = cur || App.cat;
  return h('div', { class: 'seg', role: 'group', 'aria-label': 'Catégorie' },
    [['OLL', 'OLL'], ['PLL', 'PLL'], ['LL', 'OLL+PLL']].filter(([k]) => !(noLL && k === 'LL')).map(([k, l]) => h('button', { 'aria-pressed': String(cur === k), onclick: () => { App.cat = k; render(); } }, l)));
}
const grow = () => h('span', { class: 'grow' });

/* ---------- bench scaffold ---------- */
// opts.say: false = no instruction line; opts.cls: extra class on the two-column grid
function bench(top, rightNodes, opts) {
  opts = opts || {};
  const table = h('div', { class: 'table' }, World.cube3d.el);
  const sayEl = h('div', { id: 'say', class: 'say', 'aria-live': 'polite' });
  const left = h('div', { class: 'bench-left' }, table);
  const nodes = rightNodes.flat();
  const at = nodes.indexOf('SAY');
  if (at >= 0) nodes[at] = sayEl; else if (opts.say !== false) nodes.unshift(sayEl);
  const right = h('div', { class: 'bench-right' }, nodes);
  return h('div', null, top, h('div', { class: 'bench' + (opts.cls ? ' ' + opts.cls : '') }, left, right));
}
function backBar(title, ...extra) {
  return h('div', { class: 'toolbar' }, h('button', { class: 'back', 'aria-label': 'Retour', onclick: () => render() }, '←'), h('h1', { class: 'title' }, title), grow(), extra);
}

function needHome(run, retry) {
  say('bad', h('span', null, 'Cube désynchronisé'));
  const host = run.ui.tape;
  host.innerHTML = '';
  host.append(h('p', { class: 'muted' }, 'Résous ton cube, puis :'), h('button', { class: 'btn primary', onclick: () => { if (Gan.ok) Gan.reset(); else setWorldState(SOLVED, 'reset'); setTimeout(retry, 60); } }, 'Mon cube est résolu'));
  run.onMove = () => { if (pathHome()) retry(); };
  run.onSync = () => { if (pathHome()) retry(); };
}
function setupTape(run, host, onDone) {
  if (run.gen) run.gen(); // fresh setup (run.from -> run.target) from the cube's current state
  const home = run.from === World.state ? [] : pathHome();
  if (!home) return false;
  const seq = C.simplify(home.concat(run.target));
  if (!seq.length) { onDone(); return true; }
  const steps = C.expand(moveTokens(seq).map((t) => Object.assign({ part: 0 }, t))).steps;
  run.tape = new Tape({ steps, start: World.state, mask: 0, host, onUpdate: (tp) => tapeSay(tp), onDone });
  // off the tape but the cube reached a known LL state (e.g. solved by hand): rebuild instead of listing undo moves
  run.onMove = (m) => { if (run.tape.feed(m, World.state) === 'error' && LLT[World.state]) setupTape(run, host, onDone); };
  run.onSync = () => { if (!run.tape.tr.resync(World.state)) run.restart(); else run.tape.update(); };
  return true;
}
function staticTape(tokens) {
  const steps = C.expand(tokens.map((t) => Object.assign({ part: 0 }, t))).steps;
  const tape = h('div', { class: 'tape' });
  chunkSteps(steps).forEach((ch) => tape.append(h('div', { class: 'chunk' },
    h('div', { class: 'keys' }, ch.idx.map((i) => kc(steps[i].tok.txt, steps[i].moves.length ? tokenColorFace(steps[i]) : null, steps[i].moves.length ? '' : 'rot'))),
    h('div', { class: 'tag' }, ch.label || ' '))));
  return tape;
}
