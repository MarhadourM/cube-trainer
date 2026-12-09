'use strict';
/* Provides: demoPanel() — dev preview only: fills a few cases with made-up training runs so every rank can be seen
   Uses: util (h, rand), store (Store, DAY), levels (crit, LEVELS, mastery), cases (ORDER, prep), ui (closeModal), router (render)

   The real cases are saved first (Store.d.demoBackup) and put back by « Retirer la démo ». The dev preview keeps its own
   data (see store.js), so this never touches the main site. */
function demoRuns(id, rank) {
  const now0 = Date.now(), len = prep(id).len, T = crit();
  // [runs, tps factor over the threshold, recognition ms, spread of the times, days since the last run]
  const plan = {
    1: [1, null, null, 0, 1],
    2: [4, T[0].tps * 1.1, 2600, .25, 1],
    3: [5, T[1].tps * 1.08, (T[1].rec || 2) * 700, (T[1].dev || 20) / 200, 4], // last run 4 days ago: due for review
    4: [6, T[2].tps * 1.06, (T[2].rec || 1.2) * 750, (T[2].dev || 15) / 200, 1],
    5: [10, T[3].tps * 1.05, (T[3].rec || 1.2) * 650, (T[3].dev || 10) / 200, 1],
  }[rank];
  const [n, tps, r, spread, lastDays] = plan;
  const base = tps ? len / tps * 1000 : 4000;
  const runs = [];
  for (let k = 0; k < n; k++) {
    const wiggle = 1 + spread * ([0, 1, -1, .5, -.5][k % 5]);
    runs.push({ t: Math.round(base * wiggle), r: r == null ? null : Math.round(r * (1 + (k % 3 - 1) * .1)), d: now0 - (lastDays + n - 1 - k) * DAY });
  }
  return runs;
}
function demoPanel() {
  const msg = h('div', { class: 'msg' });
  const apply = () => {
    if (!Store.d.demoBackup) Store.d.demoBackup = JSON.parse(JSON.stringify(Store.d.cases));
    for (const set of ['OLL', 'PLL']) ORDER[set].slice(0, 5).forEach((id, k) => {
      const rank = k + 1;
      Store.d.cases[id] = { lvl: 1, runs: demoRuns(id, rank), note: '', alg: (Store.d.cases[id] || {}).alg || null };
    });
    Store.save();
    msg.className = 'msg ok';
    msg.textContent = ['OLL', 'PLL'].map((set) => ORDER[set].slice(0, 5).map((id) => caseName(id) + ' ' + LEVELS[mastery(id).lv].name).join(', ')).join(' · ');
  };
  const remove = () => {
    if (!Store.d.demoBackup) { msg.className = 'msg'; msg.textContent = 'Pas de démo en cours'; return; }
    Store.d.cases = Store.d.demoBackup; delete Store.d.demoBackup; Store.save();
    msg.className = 'msg ok'; msg.textContent = 'Démo retirée';
  };
  return h('details', { class: 'fold' },
    h('summary', null, 'Démo des rangs (préversion)'),
    h('p', { class: 'muted small' }, 'Donne de faux entraînements aux 5 premiers cas OLL et PLL : un cas par rang, de Découvert à Maîtrisé (l\'Argent est à réviser). Tes vrais cas sont gardés et reviennent avec « Retirer la démo ».'),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', onclick: () => { apply(); render(); } }, 'Montrer tous les rangs'),
      h('button', { class: 'btn small ghost', onclick: () => { remove(); render(); } }, 'Retirer la démo')),
    msg);
}
