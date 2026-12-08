'use strict';
/* Provides: tile, levelSummary, renderHome, openCase, openTiers, openCaseMenu, altAlgs, startLesson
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
  // review = training on the due cases only; in OLL+PLL the due OLL first, then the due PLL
  const review = () => {
    const dO = due.filter((id) => BYID[id].set === 'OLL'), dP = due.filter((id) => BYID[id].set === 'PLL');
    if (dO.length) trainOn('OLL', dO, dP.length ? () => trainOn('PLL', dP) : null); else trainOn('PLL', dP);
  };
  const bar = h('div', { class: 'toolbar' }, catSeg(cat, true), grow(),
    due.length ? h('button', { class: 'btn primary', title: 'Entraînement sur les cas appris pas travaillés depuis un moment', onclick: review }, 'Réviser ', h('b', { class: 'n' }, due.length)) : null,
    h('button', { class: 'btn', onclick: () => openTiers() }, 'Paliers'));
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
// case page (Bronze or better): big rank next to the case, gauges, the training history. The full-width arrow bar on top
// (pointing down) folds the page away and the lesson drops in under it; in the lesson the same bar points up and brings
// the page back (start / end of the lesson). One button per direction, no « Commencer » duplicate.
// Below Bronze the lesson opens directly. opts.unfold: open from the bar (grows back from it)
const CHEVRON_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const CHEVRON_UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
function openCase(id, opts) {
  const m = mastery(id);
  if (m.lv < 2) { startLesson(id); return; }
  stopRun();
  const L = LEVELS[m.lv], T = m.lv < 5 ? crit()[m.lv - 1] : null;
  let page = null;
  const start = () => {
    page.style.maxHeight = page.scrollHeight + 'px';
    void page.offsetHeight;
    page.classList.add('closing');
    open.classList.add('flip');
    setTimeout(() => { if (RUN === run) startLesson(id, { drop: true }); }, 340);
  };
  const run = { onEnter: start };
  RUN = run;
  const top = backBar(caseName(id));
  const open = h('button', { class: 'case-return case-open', 'aria-label': 'Commencer la leçon', title: 'Commencer la leçon', html: CHEVRON_DOWN, onclick: start });
  open.style.setProperty('--lc', L.col);
  const rank = h('button', { class: 'rank', style: '--lc:' + L.col, title: 'Voir les paliers', onclick: () => openTiers(id) },
    h('span', { class: 'rank-k' }, 'Rang'), h('span', { class: 'rank-name' }, L.name), meter(m.lv));
  const stats = gauges(m);
  const runs = csr(id).runs || [];
  const len = prep(id).len;
  const when = (d) => new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const hist = h('div', { class: 'case-hist' }, h('h3', null, 'Historique d\'entraînement'),
    h('div', { class: 'hist-row head' }, h('span', null, 'Date'), h('span', null, 'Exécution'), h('span', null, 'Reconnaissance'), h('span', null, 'tps')),
    runs.map((x, k) => h('div', { class: 'hist-row' + (k >= runs.length - WINDOW ? ' win' : ''), title: k >= runs.length - WINDOW ? 'Compte pour le rang' : '' },
      h('span', null, x.d ? when(x.d) : '—'), h('span', null, fmtT(x.t)), h('span', null, x.r == null ? '—' : fmtT(x.r)), h('span', null, (len / (x.t / 1000)).toFixed(1)))).reverse());
  page = h('div', { class: 'case-page' },
    h('div', { class: 'case-hero' }, rank, h('div', { class: 'case-prev' }, caseDiagram(id), h('div', { class: 'alg' }, algOf(id)))),
    stats, hist);
  page.style.setProperty('--lc', L.col);
  mount(h('div', null, top, open, page));
  window.scrollTo({ top: 0 });
  if (opts && opts.unfold) {
    page.style.maxHeight = '0px';
    page.classList.add('closing');
    void page.offsetHeight; // start folded under the bar, then grow back
    page.classList.remove('closing');
    page.style.maxHeight = page.scrollHeight + 'px';
    setTimeout(() => (page.style.maxHeight = ''), 380);
  }
}
// stats of a case as gauges towards the next rank (Maîtrisé: its own thresholds): the marker is the threshold,
// the bar how far the case is (full = reached); then the mean and the number of repetitions
function gauges(m) {
  const k = Math.min(m.lv - 1, 3), T = crit()[k], goal = LEVELS[k + 2];
  const rows = [];
  const row = (label, ratio, val, goalTxt, ok) => {
    const fill = h('i', { style: 'width:' + Math.round(Math.max(0, Math.min(1, ratio)) * 100) + '%' + (ok ? ';background:' + goal.col : '') });
    rows.push(h('span', { class: 'g-k' }, label), h('span', { class: 'g-bar' }, fill, h('b')),
      h('span', { class: 'g-v' }, val, h('span', { class: 'muted' }, ' / ' + goalTxt)),
      h('span', { class: 'g-ok ' + (ok ? 'ok' : 'miss'), 'aria-label': ok ? 'atteint' : 'pas encore atteint' }, ok ? '✓' : '✕'));
  };
  row('Vitesse', m.tps / T.tps, m.tps.toFixed(1), T.tps + ' tps', m.tps >= T.tps);
  if (T.rec != null) row('Reconnaissance', m.rec == null ? 0 : T.rec / m.rec, m.rec == null ? '—' : m.rec.toFixed(2), T.rec + ' s', m.rec != null && m.rec <= T.rec);
  if (T.dev != null) row('Écart', m.dev ? T.dev / m.dev : 1, String(Math.round(m.dev)), T.dev + ' %', m.dev <= T.dev);
  if (k === 3) row('Répétitions', m.n / MASTER_MIN, String(m.n), String(MASTER_MIN), m.n >= MASTER_MIN);
  const box = h('div', { class: 'gauges' },
    h('div', { class: 'g-head' }, h('span', { class: 'muted small' }, m.lv >= 5 ? 'Palier' : 'Prochain palier'), lvChip(k + 2)),
    h('div', { class: 'g-grid' }, rows),
    h('div', { class: 'g-foot' }, h('span', null, 'Moyenne ', h('b', null, fmtT(m.avg) + ' s')), k === 3 ? null : h('span', null, 'Répétitions ', h('b', null, String(m.n)))));
  box.style.setProperty('--lc', LEVELS[m.lv].col);
  box.style.setProperty('--gc', goal.col);
  return box;
}
// thresholds of every rank ("paliers"); with a case: its own figures, each criterion green / red
function openTiers(id) {
  const m = id ? mastery(id) : null, has = m && m.n >= MIN_RUNS;
  const cell = (txt, ok) => h('span', { class: ok == null ? '' : ok ? 'ok' : 'miss' }, txt);
  const rows = crit().map((T, k) => {
    const lv = k + 2, need = k === 3 ? MASTER_MIN : MIN_RUNS;
    const row = h('div', { class: 'tier' + (m && m.lv === lv ? ' cur' : '') },
      lvChip(lv),
      cell('≥ ' + T.tps + ' tps', has ? m.tps >= T.tps : null),
      cell(T.rec == null ? '—' : '≤ ' + T.rec + ' s', has && T.rec != null ? m.rec != null && m.rec <= T.rec : null),
      cell(T.dev == null ? '—' : '≤ ' + T.dev + ' %', has && T.dev != null ? m.dev <= T.dev : null),
      cell(String(need), m ? m.n >= need : null));
    row.style.setProperty('--lc', LEVELS[lv].col);
    return row;
  }).reverse();
  modal(h('div', null,
    h('h2', null, id ? 'Paliers · ' + caseName(id) : 'Paliers'),
    h('div', { class: 'tiers' },
      h('div', { class: 'tier head' }, h('span'), h('span', null, 'Vitesse'), h('span', null, 'Reco.'), h('span', null, 'Écart'), h('span', null, 'Répét.')),
      rows,
      has ? h('div', { class: 'tier mine' }, h('span', null, 'Ce cas'), h('span', null, m.tps.toFixed(1) + ' tps'), h('span', null, m.rec == null ? '—' : m.rec.toFixed(2) + ' s'), h('span', null, Math.round(m.dev) + ' %'), h('span', null, String(m.n))) : null),
    h('p', { class: 'muted small', style: 'margin-top:12px' }, 'Mesurés en entraînement sur les ' + WINDOW + ' dernières répétitions comptées. Un cas est appris à partir de ' + LEVELS[APPRIS].name + '. Modifiables dans Réglages.')));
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
    c.tip ? h('p', { class: 'muted' }, c.tip) : null,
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
  const top = backBar(caseName(id));
  // Bronze or better: full-width arrow bar back to the case page, shown before and after the lesson only
  const backCase = m0.lv >= 2 ? h('button', { class: 'case-return', 'aria-label': 'Revenir au rang et à l\'historique', title: 'Rang et historique', html: CHEVRON_UP, onclick: () => openCase(id, { unfold: true }) }) : null;
  if (backCase) backCase.style.setProperty('--lc', LEVELS[m0.lv].col);
  const view = bench(top, [h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, diag, h('div', null, dots, label)), tapeHost), actions]);
  if (backCase) view.insertBefore(backCase, view.children[1]);
  if (opts.drop) view.classList.add('drop-in');
  mount(view);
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
    if (backCase) backCase.hidden = false;
    actions.append(h('button', { class: 'btn primary', onclick: () => prepare() }, 'Commencer'),
      h('button', { class: 'btn ghost', onclick: () => openCaseMenu(id, refreshCase) }, altAlgs(id).length ? 'Autres formules' : 'Formule et note'));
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
    if (backCase) backCase.hidden = true;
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
    if (backCase) backCase.hidden = false;
    actions.innerHTML = '';
    actions.append(
      h('button', { class: 'btn primary', onclick: train }, 'S\'entraîner sur ce cas'),
      nextNew ? h('button', { class: 'btn', onclick: () => startLesson(nextNew) }, 'Cas suivant') : null);
    run.onEnter = train;
  }
  run.stop = () => { run.onMove = null; };
  observe();
}
