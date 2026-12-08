'use strict';
/* Provides: openSolve, WO, whiteTop, startTimer
   Uses: app/*, views/timer-analysis */

function openSolve(i, onChange) {
  const solves = Store.d.solves, sv = solves[i];
  if (!sv) return;
  const an = sv.mv ? analyze(sv) : null;
  const N = an ? an.toks.length : 0;
  const title = h('h2');
  const meta = h('p', { class: 'muted small', style: 'margin:16px 0 0' });
  const head = () => {
    title.textContent = 'Solve ' + (i + 1) + ' · ' + fmtSolve(sv);
    meta.textContent = new Date(sv.d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
  };
  head();
  const pen = h('div', { class: 'seg', role: 'group', 'aria-label': 'Pénalité' });
  const drawPen = () => { pen.innerHTML = ''; [['OK', 0], ['+2', 1], ['DNF', 2]].forEach(([l, v]) => pen.append(h('button', { 'aria-pressed': String((sv.p || 0) === v), onclick: () => { sv.p = v; Store.save(); drawPen(); head(); } }, l))); };
  drawPen();
  const del = h('button', { class: 'btn small ghost danger', onclick: () => { if (del.dataset.sure) { solves.splice(i, 1); Store.save(); closeModal(); } else { del.dataset.sure = '1'; del.textContent = 'Confirmer la suppression'; } } }, 'Supprimer');
  const body = h('div', null, title,
    h('div', { class: 'scr' }, sv.scr ? whiteTop(sv.scr) : '—'),
    h('div', { class: 'row', style: 'margin-top:12px' }, pen, grow(), del));
  let timer = null, cleanup = null;
  if (an) {
    const cube = new Cube3D();
    const oriAt = (p) => an.ors[Math.min(p, N - 1)] || WO;
    // inspection: whole-cube rotations (keyboard) while paused; Recentrer = back to the solver's hold
    let insp = null;
    const resetBtn = h('button', { class: 'btn small ghost rc-reset', hidden: true, onclick: () => resetView() }, 'Recentrer');
    const resetView = () => { insp = null; cube.setO(oriAt(pos)); resetBtn.hidden = true; };
    const turn = (ax, a) => { stop(); insp = C.rotateO(insp || oriAt(pos), ax, a); cube.setO(insp); resetBtn.hidden = false; };
    const stage = h('div', { class: 'table mini' }, cube.el, resetBtn);
    const kcs = [];
    const clockEl = h('span', { class: 'rc-t' }, '0.00');
    const slider = h('input', { type: 'range', min: 0, max: N, value: 0, step: 1, 'aria-label': 'Position dans la solve', oninput: () => { stop(); go(+slider.value); } });
    const playBtn = h('button', { class: 'btn small primary', onclick: () => (timer ? stop() : play()) }, 'Lire');
    let pos = 0, speed = 1;
    const speedBtn = h('button', { class: 'btn small ghost', 'aria-label': 'Vitesse', onclick: () => { speed = speed === 1 ? .5 : speed === .5 ? 2 : 1; speedBtn.textContent = '×' + speed; } }, '×1');
    const paint = () => {
      kcs.forEach((el, k) => { el.classList.toggle('done', k < pos); el.classList.toggle('cur', k === pos); });
      slider.value = pos; clockEl.textContent = pos >= N ? fmtT(sv.t) : fmtT(pos ? an.toks[pos - 1].t : 0);
    };
    const go = (p, anim) => {
      p = Math.max(0, Math.min(N, p));
      if (anim && p === pos + 1) cube.push(an.toks[pos], an.states[p]); else cube.set(an.states[p]);
      cube.setO(insp || oriAt(p));
      pos = p; paint();
    };
    const stop = () => { clearTimeout(timer); timer = null; playBtn.textContent = 'Lire'; };
    const play = () => {
      resetView();
      if (pos >= N) go(0);
      playBtn.textContent = 'Pause';
      const step = () => {
        if (pos >= N) { stop(); return; }
        const d = Math.min(1500, an.toks[pos].t - (pos ? an.toks[pos - 1].t : 0)) / speed;
        timer = setTimeout(() => { go(pos + 1, true); step(); }, Math.max(60, d));
      };
      step();
    };
    const list = h('div', { class: 'rc' }, an.phases.map((p) => h('div', { class: 'rc-ph' },
      h('div', { class: 'ph' }, h('i', { style: 'background:' + p.col }), h('span', { class: 'pn' }, p.name + (p.cs ? ' ' + p.cs : '')),
        h('span', null, p.to === p.from ? 'skip' : fmtT(p.t1 - p.t0)), h('span', { class: 'muted' }, (p.to - p.from) + ' mvt'),
        h('span', { class: 'muted' }, p.to === p.from ? '' : tpsOf(p.to - p.from, p.t1 - p.t0) + ' tps')),
      h('div', { class: 'rc-keys' }, an.toks.slice(p.from, p.to).map((m, k) => {
        const idx = p.from + k;
        const el = kc(an.txt(m, idx), m.f);
        el.title = fmtT(m.t);
        el.addEventListener('click', () => { stop(); go(idx + 1); });
        kcs[idx] = el;
        if (!an.rots[idx]) return el;
        const r = kc(an.rots[idx], null, 'rot');
        r.title = 'rotation du cube';
        return [r, el];
      })))));
    const stat = (v, k) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k));
    body.append(
      h('div', { style: 'margin-top:16px' }, phaseBar(an, sv.t)),
      h('div', { class: 'rc-grid' },
        h('div', null,
          stage,
          h('div', { class: 'row rc-ctl' },
            h('button', { class: 'btn small', 'aria-label': 'Début', onclick: () => { stop(); go(0); } }, '⏮'),
            h('button', { class: 'btn small', 'aria-label': 'Mouvement précédent', onclick: () => { stop(); go(pos - 1); } }, '◀'),
            playBtn,
            h('button', { class: 'btn small', 'aria-label': 'Mouvement suivant', onclick: () => { stop(); go(pos + 1, true); } }, '▶'),
            speedBtn, grow(), clockEl),
          slider,
          h('div', { class: 'statgrid' },
            stat(String(N), 'mouvements'), stat(tpsOf(N, sv.t), 'tps'))),
        h('div', null, list,
          h('button', { class: 'btn small ghost', style: 'margin-top:10px', onclick: () => {
            const txt = whiteTop(sv.scr) + '\n\n' + an.phases.map((p) => an.toks.slice(p.from, p.to).map((m, k) => (an.rots[p.from + k] ? an.rots[p.from + k] + ' ' : '') + an.txt(m, p.from + k)).join(' ') + ' // ' + p.name + (p.cs ? ' ' + p.cs : '') + (p.to === p.from ? ' (skip)' : ' ' + fmtT(p.t1 - p.t0))).join('\n');
            try { navigator.clipboard.writeText(txt).then(() => toast('Reconstruction copiée'), () => toast('Copie impossible')); } catch (e) { toast('Copie impossible'); }
          } }, 'Copier la reconstruction'))));
    cube.set(an.states[0]);
    paint();
    const onKey = (e) => {
      if (!document.body.contains(body)) { document.removeEventListener('keydown', onKey); return; }
      const t = e.target;
      if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range'))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = normKey(e.key), b = binds(), act = Object.keys(b).find((a) => b[a] === k);
      if (!act) return;
      e.preventDefault();
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      if (act === 'play') { if (timer) stop(); else play(); }
      else if (act === 'prev') { stop(); go(pos - 1); }
      else if (act === 'next') { stop(); go(pos + 1, true); }
      else if (act === 'start') { stop(); go(0); }
      else if (act === 'end') { stop(); go(N); }
      else if (act === 'reset') resetView();
      else turn(act[0], act[1] === "'" ? 3 : 1);
    };
    document.addEventListener('keydown', onKey);
    cleanup = () => document.removeEventListener('keydown', onKey);
  }
  body.append(meta);
  const sc = modal(body, () => { clearTimeout(timer); if (cleanup) cleanup(); onChange && onChange(); });
  if (an) sc.firstChild.classList.add('wide');
}

// timer page: scramble shown white on top, green in front (user face -> center face; its own inverse)
const WO = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' };
const whiteTop = (scr) => C.movesToStr(C.algMoves(scr || '').map((m) => ({ f: WO[m.f], a: m.a })));
function startTimer() {
  stopRun();
  const run = { phase: 'idle' };
  RUN = run;
  const solves = Store.d.solves;
  const clock = h('div', { class: 'clock idle', onclick: () => manual() }, '0.00');
  const sub = h('div', { class: 'clock-sub' });
  const tapeHost = h('div');
  const prevBtn = h('button', { class: 'icon', 'aria-label': 'Mélange précédent', onclick: () => { if (run.idx > 0) { run.idx--; useScramble(); } } }, '‹');
  const nextBtn = h('button', { class: 'icon', 'aria-label': 'Mélange suivant', onclick: () => { if (run.idx < run.list.length - 1) { run.idx++; useScramble(); } else newScramble(); } }, '›');
  run.list = []; run.idx = -1;
  const giveUp = h('button', { class: 'btn small ghost danger', hidden: true, onclick: () => abandon() }, 'Abandonner');
  const count = h('span', { class: 'muted count' });
  const lastHost = h('div'), statsHost = h('div'), histHost = h('div');
  const view = h('div', { class: 'tm' },
    h('div', { class: 'toolbar' }, h('h1', { class: 'title' }, 'Timer'), grow(), count),
    h('div', { class: 'panel tm-scr' }, prevBtn, tapeHost, nextBtn),
    h('div', { class: 'panel tm-main' }, h('div', { class: 'table' }, World.cube3d.el), h('div', { class: 'tm-clock' }, clock, sub, giveUp)),
    lastHost, statsHost, histHost);
  run.ui = { tape: tapeHost };
  mount(view);
  World.cube3d.setO(WO, true);
  const focus = (on) => view.classList.toggle('focus', on);

  function drawAll() {
    const n = solves.length;
    count.textContent = n + (n > 1 ? ' solves' : ' solve');
    lastHost.innerHTML = '';
    const last = solves[n - 1];
    if (last && last.mv) {
      const an = analyze(last);
      lastHost.append(h('div', { class: 'panel' },
        h('div', { class: 'tm-head' }, h('span', null, 'Dernière solve'), h('span', { class: 'muted small' }, fmtSolve(last) + ' · ' + an.toks.length + ' mvt · ' + tpsOf(an.toks.length, last.t) + ' tps'), grow(),
          h('button', { class: 'btn small', onclick: () => openSolve(n - 1, drawAll) }, 'Reconstruction')),
        phaseBar(an, last.t)));
    }
    statsHost.innerHTML = '';
    histHost.innerHTML = '';
    if (!n) return;
    const ok = solves.filter((s) => s.p !== 2);
    const best = ok.reduce((b, s) => Math.min(b, solveT(s)), Infinity);
    const mean = ok.length ? ok.reduce((a, s) => a + solveT(s), 0) / ok.length : null;
    const stat = (v, k, b) => h('div', { class: 'stat' }, h('div', { class: 'v' }, v), h('div', { class: 'k' }, k), b != null ? h('div', { class: 'k' }, 'record ' + fmtAvg(b)) : null);
    const av = (k, m) => stat(fmtAvg(avgOf(solves, m)), k, bestAvg(solves, m));
    statsHost.append(h('div', { class: 'panel' }, h('div', { class: 'tm-head' }, 'Moyennes'),
      h('div', { class: 'statgrid' }, stat(isFinite(best) ? fmtT(best) : '—', 'meilleur temps'), stat(fmtAvg(mean), 'moyenne globale'), av('mo3', 3), av('ao5', 5), av('ao12', 12), av('ao50', 50), av('ao100', 100), stat(String(n), 'solves'))));
    const rows = [];
    for (let i = n - 1; i >= Math.max(0, n - 200); i--) {
      const s = solves[i];
      const mv = s.mv ? s.mv.split(' ').length : null;
      rows.push(h('button', { class: 'hrow', title: new Date(s.d).toLocaleString('fr-FR'), onclick: () => openSolve(i, drawAll) },
        h('span', { class: 'muted' }, i + 1), h('b', { class: solveT(s) === best ? 'pb' : '' }, fmtSolve(s)),
        h('span', { class: 'muted' }, 'ao5 ' + fmtAvg(avgOf(solves, 5, i + 1))),
        h('span', { class: 'muted' }, mv ? mv + ' mvt' : 'manuel')));
    }
    histHost.append(h('div', { class: 'panel' }, h('div', { class: 'tm-head' }, 'Historique', n > 200 ? h('span', { class: 'muted small' }, '200 dernières') : null), h('div', { class: 'hist' }, rows)));
  }

  function startClock(t0) {
    clock.className = 'clock run';
    run.clockT0 = t0;
    cancelAnimationFrame(run.raf);
    const tick = () => { if (RUN !== run || !run.clockT0) return; clock.textContent = fmtT(now() - run.clockT0); run.raf = requestAnimationFrame(tick); };
    tick();
  }
  function stopClock() { run.clockT0 = null; cancelAnimationFrame(run.raf); }
  function newScramble() { run.list.push(randomScramble(20)); run.idx = run.list.length - 1; useScramble(); }
  function useScramble() {
    run.scr = run.list[run.idx];
    prevBtn.disabled = run.idx === 0;
    run.scrStr = C.movesToStr(run.scr);
    run.goal = C.applyMoves(SOLVED, run.scr);
    prepare();
  }
  // like setupTape, but the moves are written for a cube held white on top
  function setup(onDone) {
    const home = World.state === SOLVED ? [] : pathHome();
    if (!home) return false;
    const seq = C.simplify(home.concat(run.scr));
    if (!seq.length) { onDone(); return true; }
    const steps = C.expand(seq.map((m) => ({ base: WO[m.f], amt: m.a, group: 0, part: 0, txt: C.fmt(WO[m.f], m.a) })), WO).steps;
    run.tape = new Tape({ steps, start: World.state, mask: 0, host: tapeHost, onUpdate: (tp) => tapeSay(tp), onDone });
    run.onMove = (m) => { if (run.tape.feed(m, World.state) === 'error' && LLT[World.state]) setup(onDone); };
    run.onSync = () => { if (!run.tape.tr.resync(World.state)) prepare(); else run.tape.update(); };
    return true;
  }
  function prepare() {
    stopClock();
    run.phase = 'scramble'; run.manualInsp = false;
    focus(false);
    giveUp.hidden = true;
    if (clock.classList.contains('insp')) { clock.className = 'clock idle'; clock.textContent = '0.00'; sub.textContent = ''; }
    if (!setup(() => ready())) needHome(run, prepare);
  }
  // 15 s inspection: countdown, beeps at 8 s and 12 s, +2 after 15 s, DNF after 17 s
  function inspect() {
    run.phase = 'ready'; run.tReady = now(); run.moves = []; run.t0 = null;
    run.q0 = Gan.ok && Gan.q ? Gan.q.slice() : null; run.gq = [];
    let beeps = 0;
    World.cube3d.highlight(null);
    focus(true);
    giveUp.hidden = false; giveUp.textContent = 'Annuler';
    sub.textContent = 'inspection';
    clock.className = 'clock insp';
    cancelAnimationFrame(run.raf);
    const tick = () => {
      if (RUN !== run || run.phase !== 'ready') return;
      const e = now() - run.tReady;
      clock.textContent = e >= 17000 ? 'DNF' : e >= 15000 ? '+2' : String(Math.ceil((15000 - e) / 1000));
      clock.classList.toggle('late', e >= 15000);
      if (beeps < 1 && e >= 8000) { beeps = 1; Snd.tone(880, .12, 'sine', .05); }
      if (beeps < 2 && e >= 12000) { beeps = 2; Snd.tone(880, .1, 'sine', .05); Snd.tone(880, .1, 'sine', .05, .18); }
      run.raf = requestAnimationFrame(tick);
    };
    tick();
  }
  const inspPen = (t) => { const e = t - run.tReady; return e > 17000 ? 2 : e > 15000 ? 1 : 0; };
  function ready() {
    if (World.state !== run.goal) { prepare(); return; }
    Snd.go();
    inspect();
    run.onMove = (m, t) => onSolveMove(m, t);
    run.onSync = () => { if (run.phase === 'live' && World.state === SOLVED) finish(now()); else if (run.phase === 'ready' && World.state !== run.goal) prepare(); };
  }
  function goLive(t) {
    run.pen = inspPen(t); run.t0 = t;
    giveUp.textContent = 'Abandonner'; sub.textContent = '';
    startClock(t);
  }
  function onSolveMove(m, t) {
    if (run.phase === 'ready') { run.phase = 'live'; goLive(t); }
    if (run.phase !== 'live') return;
    run.moves.push(m.f + m.a + Math.max(0, Math.round(t - run.t0)));
    run.gq.push(Gan.ok && Gan.q ? Gan.q.slice() : null);
    if (World.state === SOLVED) finish(t);
  }
  function record(total, mv, info, gy) {
    const prevBest = solves.reduce((b, s) => Math.min(b, solveT(s)), Infinity);
    const sv = { d: Date.now(), t: Math.round(total), scr: run.scrStr, mv, p: run.pen || 0 };
    if (gy) sv.gy = gy;
    solves.push(sv);
    if (solves.length > 1000) solves.splice(0, solves.length - 1000);
    Store.save();
    focus(false);
    clock.textContent = fmtSolve(sv); clock.className = 'clock fin';
    const pb = solves.length > 1 && solveT(sv) < prevBest;
    sub.textContent = [pb ? 'record' : '', info, sv.p === 1 ? 'inspection dépassée : +2' : sv.p === 2 ? 'inspection dépassée : DNF (' + fmtT(sv.t) + ')' : ''].filter(Boolean).join(' · ');
    if (pb) { Snd.win(); confetti(90); } else Snd.good();
    giveUp.hidden = true;
    drawAll();
    run.tStop = now();
    setTimeout(() => { if (RUN === run && run.phase === 'done') newScramble(); }, 1200);
  }
  function finish(t) {
    run.phase = 'done'; run.onMove = null; run.onSync = null; stopClock();
    const total = t - run.t0, n = run.moves.length;
    const gy = run.q0 && run.gq.length === n && run.gq.every(Boolean) ? [run.q0].concat(run.gq).map((q) => q.map((v) => Math.round(v * 100)).join(',')).join(';') : null;
    record(total, run.moves.join(' '), n + ' mouvements · ' + tpsOf(n, total) + ' tps', gy);
  }
  // no smart cube: Space / click on the clock = inspection, then start, then stop (no reconstruction)
  function manual() {
    if (Gan.ok) return;
    const t = now();
    if (run.phase === 'scramble') {
      if (run.tStop && t - run.tStop < 800) return;
      run.onMove = null; run.onSync = null; run.manualInsp = true;
      if (run.tape) run.tape.cleanup();
      inspect();
    } else if (run.phase === 'ready') {
      if (t - run.tReady < 300) return;
      run.phase = 'manual'; run.onMove = null; run.onSync = null;
      goLive(t);
    } else if (run.phase === 'manual') {
      if (t - run.t0 < 300) return;
      run.phase = 'done'; stopClock();
      setWorldState(SOLVED, 'reset');
      record(t - run.t0, null, 'chrono manuel');
    }
  }
  function abandon() {
    stopClock();
    const reset = run.phase === 'manual' || run.manualInsp;
    run.phase = 'idle'; run.onMove = null; run.onSync = null;
    clock.className = 'clock idle'; clock.textContent = '0.00'; sub.textContent = '';
    if (reset) setWorldState(SOLVED, 'reset');
    newScramble();
  }
  run.onSpace = () => manual();
  run.stop = () => { stopClock(); run.onMove = null; run.onSync = null; };
  drawAll();
  newScramble();
}
