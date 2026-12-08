'use strict';
/* Provides: Session, selected, openSelection, openStats, startTrain, trainOn
   Uses: app/*, views/learn (startLesson) */

/* ---------- training ---------- */
const Session = { OLL: [], PLL: [], LL: [] };
function selected(set) { return Store.d.sel[set].filter((id) => BYID[id]); }
function openSelection(onChange) {
  const sets = catSets(App.cat);
  const body = h('div');
  const count = h('p', { class: 'muted small' });
  const refresh = () => { count.textContent = sets.map((st) => selected(st).length + ' ' + st).join(' · ') + ' sélectionnés. Couleur : niveau d\'exécution.'; };
  const toggle = (set, id, on) => { const L = Store.d.sel[set]; const i = L.indexOf(id); if (on && i < 0) L.push(id); if (!on && i >= 0) L.splice(i, 1); Store.save(); };
  for (const set of sets) {
    const groups = h('div');
    const pickBtn = (label, title, keep) => h('button', { class: 'btn small ghost', title, onclick: () => { Store.d.sel[set] = casesOf(set).map((c) => c.id).filter(keep); Store.save(); draw(); } }, label);
    const draw = () => {
      groups.innerHTML = '';
      for (const g of Object.keys(groupsOf(set))) {
        const ids = caseIdsInGroup(set, g);
        const all = ids.every((id) => Store.d.sel[set].includes(id));
        refresh();
        groups.append(h('div', { class: 'sel-group' },
          h('button', { class: 'sel-name', onclick: () => { ids.forEach((id) => toggle(set, id, !all)); draw(); } }, g),
          h('div', { class: 'sel-tiles' }, ids.map((id) => {
            const lv = mastery(id).lv;
            const b = h('button', { class: lv ? 'lvl' : '', style: '--lc:' + LEVELS[lv].col, title: levelTitle(id), 'aria-pressed': String(Store.d.sel[set].includes(id)), 'aria-label': levelTitle(id), onclick: () => { const on = b.getAttribute('aria-pressed') !== 'true'; toggle(set, id, on); b.setAttribute('aria-pressed', String(on)); refresh(); } }, caseDiagram(id), h('span', { class: 'sl' }, set === 'PLL' ? BYID[id].nick : BYID[id].num));
            return b;
          }))));
      }
    };
    body.append(h('div', { class: 'row', style: 'margin-top:14px' }, h('b', null, set), grow(),
      h('button', { class: 'btn small ghost', onclick: () => { Store.d.sel[set] = casesOf(set).map((c) => c.id); Store.save(); draw(); } }, 'Tous'),
      pickBtn('Appris', 'Cas ' + LEVELS[APPRIS].name + ' ou mieux', (id) => mastery(id).lv >= APPRIS),
      pickBtn('À améliorer', 'Cas Découvert ou Bronze', (id) => { const lv = mastery(id).lv; return lv >= 1 && lv < APPRIS; }),
      pickBtn('À réviser', 'Cas appris pas travaillés depuis un moment', isDue),
      h('button', { class: 'btn small ghost', onclick: () => { Store.d.sel[set] = []; Store.save(); draw(); } }, 'Aucun')), groups);
    draw();
  }
  refresh();
  modal(h('div', null, h('h2', null, 'Cas à travailler'), count, body), onChange);
}
function openStats(cat) {
  const ids = catSets(cat).flatMap((s) => casesOf(s).map((c) => c.id)).filter((id) => csr(id).runs.length);
  const avg = (id) => caseStats(id).avg;
  const top = ids.sort((a, b) => avg(b) - avg(a)).slice(0, 6);
  modal(h('div', null,
    h('h2', null, 'Cas les plus lents'),
    top.length ? null : h('p', { class: 'muted' }, 'Pas encore de répétition comptée.'),
    top.length ? h('div', { class: 'slow' }, top.map((id) => h('button', { onclick: () => { closeModal(true); App.mode = 'learn'; document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.mode === 'learn'))); startLesson(id); } },
      caseDiagram(id), h('span', { class: 'row', style: 'gap:8px' }, caseName(id), lvChip(mastery(id).lv)), h('span', { class: 't' }, fmtT(avg(id)))))) : null));
}

// switch to S'entraîner on some cases only (review, or one case after its lesson); then: the next review step
function trainOn(cat, ids, then) { App.mode = 'train'; App.cat = cat; render({ only: ids.slice(), then }); }

// opts.only: train only these cases, each until done once without help (review); opts.then: run after that
function startTrain(opts) {
  stopRun();
  const cat = App.cat;
  let only = opts && opts.only && opts.only.length ? opts.only.filter((id) => catSets(cat).includes(BYID[id].set)) : null;
  const run = { phase: 'idle', last: null };
  RUN = run;
  const clock = h('div', { class: 'clock idle' }, '0.00');
  const sub = h('div', { class: 'clock-sub' });
  const tapeHost = h('div');
  const label = h('div', { class: 'muted small' }, 'Mise en place');
  const helpBtn = h('button', { class: 'btn small ghost', hidden: true, onclick: () => help() }, 'Aide');
  const skipBtn = h('button', { class: 'btn small ghost', onclick: () => next(true) }, 'Passer');
  const reveal = h('div', { class: 'reveal' });
  const selBtn = h('button', { class: 'btn', onclick: () => openSelection(() => { only = null; drawSel(); next(true); }) });
  const top = h('div', { class: 'toolbar' }, catSeg(), grow(), selBtn, h('button', { class: 'btn ghost', onclick: () => openStats(cat) }, 'Stats'));
  run.ui = { tape: tapeHost };
  mount(bench(top, [
    h('div', { class: 'panel clock-panel' }, clock, sub, reveal),
    h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, label, grow(), helpBtn, skipBtn), tapeHost)], { say: false, cls: 'train' }));
  World.cube3d.setO(C.ID_O, true);

  function drawSel() {
    selBtn.textContent = only ? 'Révision · ' + only.length + ' restant' + (only.length > 1 ? 's' : '') : 'Cas (' + catSets(cat).map((s) => selected(s).length).join(' + ') + ')';
    selBtn.classList.toggle('primary', !!only);
  }
  drawSel();

  function pickCase(set) {
    const pool = only ? only.filter((id) => BYID[id].set === set) : selected(set);
    if (!pool.length) return null;
    let id = pool[rand(pool.length)];
    if (pool.length > 2) for (let k = 0; k < 4 && run.last && run.last.includes(id); k++) id = pool[rand(pool.length)];
    return id;
  }
  // keep: case ids to rebuild the setup for (from the cube's current state)
  function buildCase(keep) {
    if (cat === 'OLL' || cat === 'PLL') {
      const id = keep ? keep[0] : pickCase(cat); if (!id) return null;
      const p = prep(id);
      const r = rand(4), a = cat === 'PLL' ? rand(4) : 0;
      const c0 = caseSetup(id) || { from: SOLVED, setup: C.simplify(nz([uMove(a)]).concat(p.setup, nz([uMove(r)]))) };
      const target = C.applyMoves(c0.from, c0.setup);
      return { ids: [id], from: c0.from, setup: c0.setup, sol: fitAuf(id, target, 1).toks, parts: {}, target };
    }
    const o = keep ? keep[0] : pickCase('OLL'), pl = pickCase('PLL');
    if (!o || !pl) return null;
    const ll = llCase(o, selected('PLL'));
    if (ll) return { ids: [o, ll.pl], from: ll.from, setup: ll.setup, solO: ll.solO, solP: ll.solP, parts: { 1: caseName(o), 2: caseName(ll.pl) }, target: ll.target };
    const po = prep(o), pp = prep(pl);
    const r1 = rand(4), r2 = rand(4), a = rand(4);
    const setup = C.simplify(nz([uMove(a)]).concat(pp.setup, nz([uMove(r2)]), po.setup, nz([uMove(r1)])));
    return { ids: [o, pl], from: SOLVED, setup, solO: mergeAuf((4 - r1) % 4, po.tokens, 1), solP: appendAuf(mergeAuf((4 - r2) % 4, pp.tokens, 2), (4 - a) % 4, 2), parts: { 1: caseName(o), 2: caseName(pl) }, target: C.applyMoves(SOLVED, setup) };
  }
  function solSteps(c) {
    if (c.sol) return C.expand(c.sol).steps;
    const e1 = C.expand(c.solO);
    return e1.steps.concat(C.expand(c.solP, e1.O).steps);
  }
  function next(skipped) {
    stopClock();
    helpBtn.hidden = true; skipBtn.hidden = false;
    if (skipped) { clock.className = 'clock idle'; clock.textContent = '0.00'; sub.textContent = ''; reveal.innerHTML = ''; }
    if (only && !only.length) {
      only = null;
      if (opts && opts.then) { opts.then(); return; }
      toast('Révision terminée', 3000); drawSel();
    }
    const c = buildCase();
    if (!c) {
      run.phase = 'idle'; tapeHost.innerHTML = ''; skipBtn.hidden = true;
      label.textContent = cat === 'LL' ? 'Choisis au moins une OLL et une PLL' : 'Choisis les cas à travailler';
      tapeHost.append(h('button', { class: 'btn primary', onclick: () => openSelection(() => { drawSel(); next(); }) }, 'Choisir les cas'));
      say('', h('span', { class: 'muted' }, 'Aucun cas sélectionné'));
      return;
    }
    run.case = c; run.last = c.ids; run.fresh = true;
    prepare();
  }
  run.gen = () => {
    if (!run.fresh) run.case = buildCase(run.case.ids) || run.case; // cube moved since: new setup from where it is now
    run.fresh = false;
    run.from = run.case.from; run.target = run.case.setup;
  };
  run.restart = () => prepare();
  function prepare() {
    run.phase = 'setup';
    label.textContent = 'Mise en place';
    if (!setupTape(run, tapeHost, () => ready())) needHome(run, prepare);
  }
  function ready() {
    if (World.state !== run.case.target) { prepare(); return; }
    run.phase = 'ready'; run.tReady = now(); run.tFirst = null; run.split = null; run.tPll = null; run.mv = []; run.splitIdx = null; run.trail = []; run.helped = false; run.warned = false;
    World.cube3d.highlight(null);
    clock.className = 'clock idle'; clock.textContent = '0.00'; sub.textContent = ''; sub.classList.remove('bad'); reveal.innerHTML = '';
    tapeHost.innerHTML = ''; label.textContent = cat === 'OLL' ? 'Objectif : face jaune' : 'Objectif : cube résolu';
    helpBtn.hidden = false;
    say('', h('span', null, 'Prêt'), h('span', { class: 'muted' }, 'le chrono part au premier mouvement'));
    Snd.go();
    run.onMove = (m, t) => onSolveMove(m, t);
    run.onSync = () => checkDone(now());
  }
  function startClock(t0) {
    clock.className = 'clock run';
    run.clockT0 = t0;
    cancelAnimationFrame(run.raf);
    const tick = () => { if (RUN !== run || !run.clockT0) return; clock.textContent = fmtT(now() - run.clockT0); run.raf = requestAnimationFrame(tick); };
    tick();
  }
  function stopClock() { run.clockT0 = null; cancelAnimationFrame(run.raf); }
  function onSolveMove(m, t) {
    if (run.phase === 'ready') {
      run.phase = 'live'; run.tFirst = t;
      say('', h('span', { class: 'muted' }, '…'));
      startClock(t);
    }
    if (run.split != null && run.tPll == null) run.tPll = t; // first PLL move (OLL+PLL): ends the PLL recognition
    C.pushMove(run.trail, m);
    if (run.phase === 'live') run.mv.push(m);
    checkDone(t);
    if (run.phase === 'live' && !run.warned && C.blocksToMoves(run.trail).length > Math.max(24, solSteps(run.case).length * 2.2)) {
      run.warned = true; sub.textContent = 'Bloqué ? Utilise Aide';
    }
  }
  function checkDone(t) {
    const s = World.state;
    const start = run.tFirst;
    if (cat === 'LL' && run.split == null && C.ollDone(s) && start != null) { run.split = t; run.splitIdx = run.mv.length; sub.textContent = 'OLL ' + fmtT(t - start); Snd.good(); }
    if (cat === 'OLL' ? C.ollDone(s) : s === SOLVED) finish(t);
  }
  function finish(t) {
    const c = run.case;
    run.phase = 'done'; run.onMove = null; stopClock();
    const start = run.tFirst || t;
    const total = t - start;
    const recog = run.tFirst ? run.tFirst - run.tReady : 0;
    clock.textContent = fmtT(total); clock.className = 'clock fin';
    const sess = Session[cat];
    const prevBest = sess.filter((x) => !x.help).reduce((b, x) => Math.min(b, x.t), Infinity);
    const split = run.split ? run.split - start : null;
    sess.push({ ids: c.ids, t: total, help: run.helped });
    const notes = [];
    if (!run.helped) {
      const before = c.ids.map((id) => mastery(id).lv);
      // [case, moves done, execution, recognition] — a run counts only if it was done with one of the case's formulas
      const parts = cat !== 'LL' ? [[c.ids[0], run.mv, total, recog]]
        : split == null ? [] : [[c.ids[0], run.mv.slice(0, run.splitIdx), split, recog], run.tPll != null ? [c.ids[1], run.mv.slice(run.splitIdx), t - run.tPll, run.tPll - run.split] : null];
      const counted = [];
      parts.filter(Boolean).forEach(([id, moves, te, re]) => {
        const ck = runCheck(id, moves);
        if (ck.ok) { pushRun(id, te, re); counted.push(id); } else notes.push(caseName(id) + ' : ' + ck.why + ', non compté');
      });
      if (counted.length) {
        Store.d.history.push({ cat, ids: c.ids, t: Math.round(total), r: Math.round(recog), d: Date.now() });
        if (Store.d.history.length > 1000) Store.d.history.splice(0, Store.d.history.length - 1000);
      }
      if (only) { only = only.filter((id) => !counted.includes(id)); drawSel(); }
      Store.save();
      c.ids.forEach((id, k) => {
        const now2 = mastery(id).lv;
        if (now2 > before[k]) { toast(caseName(id) + ' passe ' + LEVELS[now2].name, 3200); if (now2 >= 4) confetti(50); }
        else if (now2 < before[k]) toast(caseName(id) + ' redescend ' + LEVELS[now2].name, 3200);
      });
    }
    sub.textContent = [split != null ? 'OLL ' + fmtT(split) + ' · PLL ' + fmtT(total - split) : '', run.helped ? 'résolu avec aide' : ''].concat(notes).filter(Boolean).join(' · ');
    sub.classList.toggle('bad', notes.length > 0);
    reveal.innerHTML = '';
    reveal.append(...c.ids.map((id) => h('span', { class: 'rv' }, caseDiagram(id), h('span', null, caseName(id), ' ', lvChip(mastery(id).lv), h('br'), h('span', { class: 'muted' }, algOf(id))))));
    const pb = !run.helped && total < prevBest && sess.filter((x) => !x.help).length > 1;
    if (pb) { Snd.win(); confetti(90); } else Snd.good();
    setTimeout(() => { if (RUN === run && run.phase === 'done') next(); }, 700);
  }
  function help() {
    if (run.phase !== 'ready' && run.phase !== 'live') return;
    run.helped = true; run.warned = true; helpBtn.hidden = true;
    if (!run.tFirst) run.tFirst = now();
    const back = C.simplify(C.invertMoves(C.blocksToMoves(run.trail || [])));
    const backSteps = C.expand(moveTokens(back).map((t) => Object.assign({ part: 0 }, t))).steps;
    label.textContent = 'Solution';
    run.tape = new Tape({ steps: backSteps.concat(solSteps(run.case)), start: World.state, mask: 0, host: tapeHost, partLabels: Object.assign({ 0: back.length ? 'Retour au cas' : '' }, run.case.parts), onUpdate: (tp) => tapeSay(tp), onDone: () => checkDone(now()) });
    run.onMove = (m, t) => { C.pushMove(run.trail, m); run.tape.feed(m, World.state); if (run.phase !== 'done') checkDone(t); };
  }
  run.stop = () => { stopClock(); run.onMove = null; };
  next();
}
