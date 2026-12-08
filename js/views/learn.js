'use strict';
/* Provides: tile, levelSummary, renderHome, openCaseMenu, altAlgs, startReview, startLesson, startChain
   Uses: app/* */

/* ---------- learn home ---------- */
function tile(id, i) {
  const m = mastery(id);
  const b = h('button', { class: 'tile' + (m.lv ? ' lvl' : ''), style: 'animation-delay:' + Math.min(i * 12, 400) + 'ms;--lc:' + LEVELS[m.lv].col, onclick: () => startLesson(id), 'aria-label': levelTitle(id), title: levelTitle(id) },
    isDue(id) ? h('span', { class: 'due', title: 'À réviser' }) : null,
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
  const sets = catSets(App.cat);
  const ids = sets.flatMap((s) => casesOf(s).map((c) => c.id));
  const due = ids.filter(isDue).sort((a, b) => cs(a).due - cs(b).due);
  const nextNew = sets.flatMap((s) => ORDER[s]).find((id) => csr(id).lvl === 0);
  const bar = h('div', { class: 'toolbar' }, catSeg(), grow(),
    due.length ? h('button', { class: 'btn primary', onclick: () => startReview(due) }, 'Réviser ', h('b', { class: 'n' }, due.length)) : null,
    App.cat === 'LL' ? h('button', { class: 'btn' + (due.length ? '' : ' primary'), onclick: () => startChain() }, 'Enchaîner')
      : nextNew ? h('button', { class: 'btn' + (due.length ? '' : ' primary'), onclick: () => startLesson(nextNew) }, 'Nouveau cas') : null);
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

function startReview(queue) { startLesson(queue[0], { review: true, queue: queue.slice(1) }); }

function startLesson(id, opts) {
  stopRun();
  opts = opts || {};
  const reps = opts.review ? [2] : csr(id).lvl >= 2 ? [1, 2] : [0, 1, 2];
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
    if (opts.review) setLevel(id, perfect ? st.lvl + 1 : Math.max(1, st.lvl - 1));
    else setLevel(id, perfect ? Math.max(st.lvl + 1, 2) : Math.max(st.lvl, 1));
    st.reps = (st.reps || 0) + 1; Store.save();
    Snd.win(); if (perfect) confetti(90);
    setLabel('Niveau ' + st.lvl + ' · révision dans ' + INTERVALS[st.lvl] + ' j');
    const nextQ = opts.queue && opts.queue.length ? opts.queue : null;
    const nextNew = !opts.review && ORDER[BYID[id].set].find((x) => csr(x).lvl === 0 && x !== id);
    const goNext = nextQ ? () => startLesson(nextQ[0], { review: true, queue: nextQ.slice(1) }) : nextNew ? () => startLesson(nextNew) : null;
    actions.innerHTML = '';
    actions.append(
      goNext ? h('button', { class: 'btn primary', onclick: goNext }, nextQ ? 'Suivant (' + nextQ.length + ')' : 'Cas suivant') : null,
      h('button', { class: goNext ? 'btn' : 'btn primary', onclick: () => startLesson(id) }, 'Encore'),
      h('button', { class: 'btn ghost', onclick: () => render() }, 'Terminer'));
    run.onEnter = goNext || (() => startLesson(id));
  }
  run.stop = () => { run.onMove = null; };
  if (opts.review) prepare(); else observe();
}

/* ---------- chain (OLL then PLL, guided) ---------- */
function startChain() {
  stopRun();
  const pick = (set) => {
    const all = casesOf(set).map((c) => c.id);
    const known = all.filter((id) => csr(id).lvl >= 1);
    const pool = known.length ? known : all;
    return pool[rand(pool.length)];
  };
  const oId = pick('OLL');
  const pAll = casesOf('PLL').map((c) => c.id), pKnown = pAll.filter((id) => csr(id).lvl >= 1);
  let ll = llCase(oId, pKnown.length ? pKnown : pAll), fresh = true;
  const pId = ll ? ll.pl : pick('PLL');
  const run = { phase: 'setup' };
  RUN = run;
  const tapeHost = h('div');
  const label = h('div', { class: 'muted small' }, 'Mise en place');
  const actions = h('div', { class: 'row' });
  run.ui = { tape: tapeHost };
  mount(bench(backBar(caseName(oId) + ' + ' + caseName(pId)), [h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('div', { class: 'diag' }, caseDiagram(oId)), label), tapeHost), actions]));
  const po = prep(oId), pp = prep(pId);
  run.gen = () => {
    if (!fresh) ll = llCase(oId, [pId]); // cube moved since: same cases, new setup from where it is now
    fresh = false;
    run.from = ll ? ll.from : null;
    run.target = ll ? ll.setup : C.simplify(pp.setup.concat(po.setup));
  };
  run.restart = () => prepare();
  function prepare() { label.textContent = 'Mise en place'; if (!setupTape(run, tapeHost, () => setTimeout(solve, 300))) needHome(run, prepare); }
  function solve() {
    label.textContent = 'OLL puis PLL';
    const e1 = C.expand(ll ? ll.solO : po.tokens.map((t) => Object.assign({ part: 1 }, t)));
    const e2 = C.expand(ll ? ll.solP : pp.tokens.map((t) => Object.assign({ part: 2 }, t)), e1.O);
    run.tape = new Tape({ steps: e1.steps.concat(e2.steps), start: World.state, mask: 0, host: tapeHost, partLabels: { 1: caseName(oId), 2: caseName(pId) }, onUpdate: (tp) => tapeSay(tp), onDone: () => {
      Snd.win(); confetti(60);
      say('good', h('span', null, 'Résolu'));
      actions.append(h('button', { class: 'btn primary', onclick: () => startChain() }, 'Un autre'), h('button', { class: 'btn ghost', onclick: () => render() }, 'Terminer'));
      run.onEnter = () => startChain();
    } });
    run.onMove = (m) => run.tape.feed(m, World.state);
    run.onSync = () => { if (!run.tape.tr.resync(World.state)) prepare(); else run.tape.update(); };
  }
  run.stop = () => { run.onMove = null; };
  prepare();
}
