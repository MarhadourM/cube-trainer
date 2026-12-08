'use strict';
/* Provides: LEVELS, tpsSteps, mastery, lvChip, meter, nextStep, levelTitle
   Uses: util, store, cases (prep), router (caseName) */

/* ================= execution levels (from training times) ================= */
const LEVELS = [
  { name: 'Nouveau', col: 'var(--s-off)' },
  { name: 'Découvert', col: '#6EA8FF' },
  { name: 'Bronze', col: '#D08A4E' },
  { name: 'Argent', col: '#B4BFCC' },
  { name: 'Or', col: '#F5C518' },
  { name: 'Maîtrisé', col: '#B794F6' },
];
const TPS_DEF = [2.5, 4, 5.5, 7];
const MASTER_MIN = 8; // solves needed for the last level
const tpsSteps = () => { const v = Store.d.settings.tps; return Array.isArray(v) && v.length === 4 && v.every((x) => x > 0) ? v : TPS_DEF; };
// level of a case: 0 never seen, 1 seen / fewer than 3 timed solves or slow, 2-5 from the TPS over the last 5 training solves
function mastery(id) {
  const st = csr(id), n = st.times.length;
  if (n < 3) return { lv: st.lvl > 0 || n ? 1 : 0, n, tps: null };
  const last = st.times.slice(-5), avg = last.reduce((a, b) => a + b, 0) / last.length;
  const tps = prep(id).len / (avg / 1000), T = tpsSteps();
  let lv = 1;
  for (let k = 0; k < 4; k++) if (tps >= T[k]) lv = k + 2;
  if (lv === 5 && n < MASTER_MIN) lv = 4;
  return { lv, n, tps, avg };
}
function lvChip(lv, extra) {
  const L = LEVELS[lv];
  const el = h('span', { class: 'lvchip lv' + lv }, L.name, extra);
  el.style.setProperty('--lc', L.col);
  return el;
}
function meter(lv) {
  const el = h('span', { class: 'meter', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((k) => h('i', { class: k <= lv ? 'on' : '' })));
  el.style.setProperty('--lc', LEVELS[lv].col);
  return el;
}
// what is missing for the next level, in words
function nextStep(m) {
  if (m.lv === 0) return 'Fais la leçon pour commencer';
  if (m.n < 3) return 'Encore ' + (3 - m.n) + ' passage' + (3 - m.n > 1 ? 's' : '') + ' chronométré' + (3 - m.n > 1 ? 's' : '') + ' en entraînement';
  if (m.lv >= 5) return 'Niveau maximum';
  const T = tpsSteps(), goal = T[m.lv - 1];
  if (m.lv === 4 && m.tps >= T[3]) return 'Encore ' + (MASTER_MIN - m.n) + ' passage' + (MASTER_MIN - m.n > 1 ? 's' : '') + ' pour ' + LEVELS[5].name;
  return LEVELS[m.lv + 1].name + ' à ' + goal + ' tps';
}
function levelTitle(id) {
  const m = mastery(id);
  return caseName(id) + ' · ' + LEVELS[m.lv].name + (m.tps ? ' · ' + m.tps.toFixed(1) + ' tps (moy. ' + fmtT(m.avg) + ')' : '') + ' · ' + nextStep(m);
}
