'use strict';
/* Provides: tile, levelSummary, renderHome, openCase, caseSheet, openCaseMenu, altAlgs, startLesson
   Uses: app/* */

/* ---------- learn home ---------- */
function tile(id, i) {
  const m = mastery(id);
  const b = h('button', { class: 'tile' + (m.lv ? ' lvl' : ''), style: 'animation-delay:' + Math.min(i * 12, 400) + 'ms;--lc:' + LEVELS[m.lv].col, onclick: () => openCase(id), 'aria-label': levelTitle(id), title: levelTitle(id) },
    isDue(id) ? h('span', { class: 'due', title: 'À réviser en entraînement' }) : null,
    caseDiagram(id), h('span', { class: 'nm' }, BYID[id].set === 'PLL' ? BYID[id].nick : BYID[id].num), m.lv ? lvChip(m.lv) : null, m.lv ? meter(m.lv) : null);
  return b;
}
function levelSummary(ids) {
  const cnt = [0, 0, 0, 0, 0, 0];
  ids.forEach((id) => cnt[mastery(id).lv]++);
  const bar = h('div', { class: 'stackbar', role: 'img', 'aria-label': LEVELS.map((L, k) => L.name + ' ' + cnt[k]).join(', ') });
  for (let k = 5; k >= 0; k--) if (cnt[k]) { const i = h('i', { title: LEVELS[k].name + ' : ' + cnt[k] }); i.style.cssText = 'flex-grow:' + cnt[k] + ';--lc:' + LEVELS[k].col; bar.append(i); }
  return h('div', { class: 'lvsum' }, bar, h('div', { class: 'legend' }, LEVELS.map((L, k) => lvChip(k, h('b', null, cnt[k]))).reverse()));
}
function renderHome() {
  const cat = App.cat === 'LL' ? 'OLL' : App.cat; // no OLL+PLL in Apprendre
  const sets = [cat];
  const ids = sets.flatMap((s) => casesOf(s).map((c) => c.id));
  const due = ids.filter(isDue);
  const nextNew = sets.flatMap((s) => ORDER[s]).find((id) => csr(id).lvl === 0);
  // review = training on the due cases only; in OLL+PLL the due OLL first, then the due PLL
  const review = () => {
    const dO = due.filter((id) => BYID[id].set === 'OLL'), dP = due.filter((id) => BYID[id].set === 'PLL');
    if (dO.length) trainOn('OLL', dO, dP.length ? () => trainOn('PLL', dP) : null); else trainOn('PLL', dP);
  };
  const bar = h('div', { class: 'toolbar' }, catSeg(cat, true), grow(),
    due.length ? h('button', { class: 'btn primary', title: 'Entraînement sur les cas appris pas travaillés depuis un moment', onclick: review }, 'Réviser ', h('b', { class: 'n' }, due.length)) : null,
    nextNew ? h('button', { class: 'btn' + (due.length ? '' : ' primary'), onclick: () => startLesson(nextNew) }, 'Nouveau cas') : null);
  const view = h('div', null, bar, levelSummary(ids));
  let ti = 0;
  for (const set of sets) {
    for (const g of Object.keys(groupsOf(set))) {
      const gids = caseIdsInGroup(set, g);
      view.append(h('section', { class: 'group' }, h('h3', null, g), h('div', { class: 'tiles' }, gids.map((id) => tile(id, ti++)))));
    }
  }
  mount(view);
}

/* ---------- lesson ---------- */
// case page (Bronze or better): big rank next to the case, a stats strip, the training history; « Commencer » folds it
// away and opens the lesson. Below Bronze the lesson opens directly.
function openCase(id) {
  const m = mastery(id);
  if (m.lv < 2) { startLesson(id); return; }
  stopRun();
  const L = LEVELS[m.lv], T = m.lv < 5 ? crit()[m.lv - 1] : null;
  let page = null;
  const start = () => {
    page.style.maxHeight = page.scrollHeight + 'px';
    void page.offsetHeight;
    page.classList.add('closing');
    setTimeout(() => { if (RUN === run) startLesson(id); }, 320);
  };
  const run = { onEnter: start };
  RUN = run;
  const top = backBar(caseName(id),
    h('button', { class: 'btn ghost small', 'aria-label': 'Options du cas', onclick: () => openCaseMenu(id, () => openCase(id)) }, '⋯'),
    h('button', { class: 'btn primary', onclick: start }, 'Commencer'));
  const big = meter(m.lv);
  const rank = h('div', { class: 'rank', style: '--lc:' + L.col },
    h('div', { class: 'rank-k' }, 'Rang'), h('div', { class: 'rank-name' }, L.name), big,
    h('div', { class: 'rank-next' }, nextStep(m)), isDue(id) ? h('div', { class: 'muted small' }, 'À réviser en entraînement') : null);
  const stat = (v, k, ok) => h('div', null, h('div', { class: 'v' + (ok == null ? '' : ok ? ' ok' : ' miss') }, v), h('div', { class: 'k' }, k));
  const runs = csr(id).runs || [];
  const best = runs.reduce((b, x) => Math.min(b, x.t), Infinity);
  const stats = h('div', { class: 'case-stats' },
    stat(m.tps.toFixed(1) + ' tps', 'vitesse' + (T ? ' · ' + LEVELS[m.lv + 1].name + ' ≥ ' + T.tps : ''), T ? m.tps >= T.tps : null),
    stat(m.rec == null ? '—' : m.rec.toFixed(2) + ' s', 'reconnaissance' + (T && T.rec != null ? ' · ≤ ' + T.rec + ' s' : ''), T && T.rec != null ? m.rec != null && m.rec <= T.rec : null),
    stat(Math.round(m.dev) + ' %', 'écart' + (T && T.dev != null ? ' · ≤ ' + T.dev + ' %' : ''), T && T.dev != null ? m.dev <= T.dev : null),
    stat(fmtT(m.avg), 'moyenne (' + Math.min(WINDOW, m.n) + ')', null),
    stat(fmtT(best), 'meilleur', null),
    stat(String(m.n), 'passages', null));
  const len = prep(id).len;
  const when = (d) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const hist = h('div', { class: 'case-hist' }, h('h3', null, 'Historique d\'entraînement'),
    h('div', { class: 'hist-row head' }, h('span', null, 'Date'), h('span', null, 'Exécution'), h('span', null, 'Reconnaissance'), h('span', null, 'tps')),
    runs.map((x, k) => h('div', { class: 'hist-row' + (k >= runs.length - WINDOW ? ' win' : ''), title: k >= runs.length - WINDOW ? 'Compte pour le rang' : '' },
      h('span', null, x.d ? when(x.d) : '—'), h('span', null, fmtT(x.t)), h('span', null, x.r == null ? '—' : fmtT(x.r)), h('span', null, (len / (x.t / 1000)).toFixed(1)))).reverse());
  page = h('div', { class: 'case-page' },
    h('div', { class: 'case-hero' }, rank, h('div', { class: 'case-prev' }, caseDiagram(id), h('div', { class: 'alg' }, algOf(id)))),
    stats, hist);
  mount(h('div', null, top, page));
  window.scrollTo({ top: 0 });
}
// figures of a case vs the next level (tps, recognition, regularity, last times)
function caseSheet(id) {
  const m = mastery(id);
  const T = m.lv >= 1 && m.lv < 5 ? crit()[Math.max(0, m.lv - 1)] : null;
  const row = (label, val, goal, ok) => [h('span', null, label), h('span', { class: 'v' + (ok == null ? '' : ok ? ' ok' : ' miss') }, val), h('span', { class: 'muted small' }, goal || '')];
  const next = T ? LEVELS[m.lv + 1].name + ' : ' : '';
  return h('div', null,
    h('div', { class: 'lvinfo', style: 'margin-bottom:8px' }, lvChip(m.lv), meter(m.lv), h('span', { class: 'muted' }, nextStep(m))),
    m.n ? h('div', { class: 'fiche' },
      row('Vitesse', m.tps.toFixed(1) + ' tps', T && next + '≥ ' + T.tps, T ? m.tps >= T.tps : null),
      row('Reconnaissance', m.rec == null ? '—' : m.rec.toFixed(2) + ' s', T && T.rec != null && next + '≤ ' + T.rec + ' s', T && T.rec != null ? m.rec != null && m.rec <= T.rec : null),
      row('Régularité', Math.round(m.dev) + ' %', T && T.dev != null && next + '≤ ' + T.dev + ' %', T && T.dev != null ? m.dev <= T.dev : null),
      row('Passages', String(m.n), '', null),
      row('Derniers temps', csr(id).runs.slice(-WINDOW).map((x) => fmtT(x.t)).join('  '), '', null)) : null);
}
function openCaseMenu(id, onAlgChange) {
  const st = cs(id), c = BYID[id];
  const note = h('textarea', { class: 'note-area', id: 'note-' + id, placeholder: 'Ton repère pour retenir ce cas' });
  note.value = st.note || '';
  note.addEventListener('input', () => { st.note = note.value; Store.save(); });
  const inp = h('input', { type: 'text', id: 'alg-' + id, spellcheck: 'false', autocomplete: 'off' });
  inp.value = algOf(id);
  const msg = h('div', { class: 'msg' });
  const save = () => {
    const v = inp.value.trim();
    const err = validateAlg(id, v);
    if (err) { msg.className = 'msg bad'; msg.textContent = err; return; }
    st.alg = v === c.alg ? null : v; Store.save();
    msg.className = 'msg ok'; msg.textContent = 'Enregistré';
    onAlgChange && onAlgChange();
  };
  const alts = altAlgs(id);
  modal(h('div', null,
    h('h2', null, caseName(id)),
    caseSheet(id),
    c.tip ? h('p', { class: 'muted', style: 'margin-top:12px' }, c.tip) : null,
    h('label', { class: 'lbl', for: 'note-' + id }, 'Note'), note,
    h('label', { class: 'lbl', for: 'alg-' + id }, 'Algorithme'),
    h('div', { class: 'row' }, inp, h('button', { class: 'btn small', onclick: save }, 'Valider'),
      st.alg ? h('button', { class: 'btn small ghost', onclick: () => { st.alg = null; Store.save(); inp.value = c.alg; msg.className = 'msg ok'; msg.textContent = 'Algo d\'origine'; onAlgChange && onAlgChange(); } }, 'Par défaut') : null),
    msg,
    alts.length ? h('label', { class: 'lbl' }, 'Autres formules (clique pour l\'utiliser)') : null,
    alts.length ? h('div', { class: 'stack' }, [c.alg].concat(alts).map((a) => h('button', { class: 'btn small ghost', style: 'text-align:left;font-family:inherit;word-spacing:.45em', onclick: () => { inp.value = a; save(); } }, a))) : null));
}
function altAlgs(id) { return (A.ALTS[id] || []).filter((a) => !validateAlg(id, a)); }

function startLesson(id, opts) {
  stopRun();
  opts = opts || {};
  const reps = csr(id).lvl >= 1 ? [1, 2] : [0, 1, 2];
  const run = { id, reps, rep: 0, results: [], phase: 'observe', opts };
  RUN = run;
  const dots = h('div', { class: 'dots', 'aria-label': 'passages' });
  const label = h('div', { class: 'muted small' });
  const tapeHost = h('div');
  const actions = h('div', { class: 'row' });
  const diag = h('div', { class: 'diag' }, caseDiagram(id));
  run.ui = { tape: tapeHost };
  const refreshCase = () => { diag.innerHTML = ''; diag.append(caseDiagram(id)); if (run.phase === 'observe') observe(); };
  const m0 = mastery(id);
  const top = backBar(caseName(id), h('span', { class: 'lvinfo', title: nextStep(m0) }, lvChip(m0.lv), meter(m0.lv), m0.tps ? h('span', { class: 'muted' }, m0.tps.toFixed(1) + ' tps') : null), h('button', { class: 'btn ghost small', 'aria-label': 'Options du cas', onclick: () => openCaseMenu(id, refreshCase) }, '⋯'));
  mount(bench(top, [h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, diag, h('div', null, dots, label)), tapeHost), actions]));
  World.cube3d.setO(C.ID_O, true);

  function drawDots() {
    dots.innerHTML = '';
    reps.forEach((m, i) => dots.append(h('i', { class: i < run.rep ? 'ok' : i === run.rep && run.phase === 'solve' ? 'on' : '' })));
  }
  function setLabel(t) { label.textContent = t; drawDots(); }
  function observe() {
    run.phase = 'observe';
    setLabel('Algorithme');
    tapeHost.innerHTML = '';
    tapeHost.append(staticTape(prep(id).tokens));
    actions.innerHTML = '';
    actions.append(h('button', { class: 'btn primary', onclick: () => prepare() }, 'Commencer'),
      altAlgs(id).length ? h('button', { class: 'btn ghost', onclick: () => openCaseMenu(id, refreshCase) }, 'Autres formules') : null);
    say('', h('span', { class: 'muted' }, 'Lis l\'algo, puis commence.'));
    run.onMove = null; run.onEnter = () => prepare();
  }
  run.restart = () => prepare();
  run.gen = () => {
    const c0 = caseSetup(id) || { from: SOLVED, setup: prep(id).setup };
    // final U so the alg starts without pre-AUF, like the diagram (unless it breaks the 20-move limit)
    const al = C.simplify(c0.setup.concat(nz([uMove(fitAuf(id, C.applyMoves(c0.from, c0.setup), 0).a)])));
    run.from = c0.from; run.target = al.length <= MAX_SETUP ? al : c0.setup;
    run.goal = C.applyMoves(run.from, run.target);
  };
  function prepare() {
    run.phase = 'setup'; run.onEnter = null; run.onSpace = null;
    actions.innerHTML = '';
    setLabel('Mise en place');
    if (!setupTape(run, tapeHost, () => { Snd.good(); setTimeout(solve, 300); })) { needHome(run, prepare); return; }
  }
  function solve() {
    if (World.state !== run.goal) { prepare(); return; }
    run.phase = 'solve';
    const mask = reps[run.rep];
    setLabel(['Guidé', 'À trous', 'De mémoire'][mask]);
    const steps = C.expand(fitAuf(id, run.goal, 0).toks).steps;
    run.tape = new Tape({ steps, start: World.state, mask, host: tapeHost, onUpdate: (tp) => tapeSay(tp), onDone: (tp) => done(tp) });
    run.t0 = now();
    run.onMove = (m) => run.tape.feed(m, World.state);
    run.onSync = () => { if (!run.tape.tr.resync(World.state)) prepare(); else run.tape.update(); };
    run.onSpace = () => { if (run.tape) { run.tape.hint(); tapeSay(run.tape); } };
    actions.innerHTML = '';
    if (mask) actions.append(h('button', { class: 'btn ghost', onclick: () => run.onSpace() }, 'Indice'));
    Snd.go();
  }
  function done(tp) {
    run.onMove = null; run.onSpace = null;
    run.results.push({ errors: tp.errors, hints: tp.hints });
    const t = $('.table'); if (t) { t.classList.remove('win'); void t.offsetWidth; t.classList.add('win'); }
    say('good', h('span', null, tp.errors || tp.hints ? 'Résolu' : 'Sans faute'));
    run.rep++;
    drawDots();
    if (run.rep < reps.length) { Snd.good(); setTimeout(() => { if (RUN === run) prepare(); }, 900); }
    else finish();
  }
  function finish() {
    run.phase = 'result';
    const last = run.results[run.results.length - 1];
    const perfect = last.errors === 0 && last.hints === 0;
    const st = cs(id);
    st.lvl = Math.max(st.lvl, 1); Store.save(); // lesson done: the level now comes from training
    Snd.win(); if (perfect) confetti(90);
    setLabel('Leçon terminée · ' + nextStep(mastery(id)));
    const nextNew = ORDER[BYID[id].set].find((x) => csr(x).lvl === 0 && x !== id);
    const train = () => trainOn(BYID[id].set, [id]);
    actions.innerHTML = '';
    actions.append(
      h('button', { class: 'btn primary', onclick: train }, 'S\'entraîner sur ce cas'),
      nextNew ? h('button', { class: 'btn', onclick: () => startLesson(nextNew) }, 'Cas suivant') : null);
    run.onEnter = train;
  }
  run.stop = () => { run.onMove = null; };
  observe();
}
