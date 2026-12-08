'use strict';
/* Provides: LEVELS, APPRIS, CRIT_DEF, crit, caseStats, mastery, isDue, lvChip, meter, nextStep, levelTitle
   Uses: util, store (csr, DAY), cases (prep), router (caseName) — all at runtime */

/* ================= execution levels (from training runs) =================
   A case is "appris" (learned) when it reaches APPRIS (Argent) in training: fast, recognised quickly and regular.
   Each level needs every criterion of its row, measured on the last WINDOW timed runs without help. */
const LEVELS = [
  { name: 'Nouveau', col: 'var(--s-off)' },
  { name: 'Découvert', col: '#6EA8FF' },
  { name: 'Bronze', col: '#D08A4E' },
  { name: 'Argent', col: '#B4BFCC' },
  { name: 'Or', col: '#F5C518' },
  { name: 'Maîtrisé', col: '#B794F6' },
];
const APPRIS = 3;
const WINDOW = 5;
const MIN_RUNS = 3;
const MASTER_MIN = 8; // runs needed for the last level
// per level Bronze..Maîtrisé: tps >=, recognition (s) <=, deviation from the mean (%) <= ; null = no requirement
const CRIT_DEF = [
  { tps: 2.5, rec: null, dev: null },
  { tps: 4, rec: 2, dev: 20 },
  { tps: 5.5, rec: 1.2, dev: 15 },
  { tps: 7, rec: 1.2, dev: 10 },
];
// days without training before a learned case is due again, by level (Argent, Or, Maîtrisé)
const DUE_DAYS = { 3: 3, 4: 7, 5: 14 };

function crit() {
  const c = Store.d.settings.crit;
  if (Array.isArray(c) && c.length === 4) return c;
  const old = Store.d.settings.tps; // thresholds of the first version (tps only)
  return CRIT_DEF.map((r, k) => Object.assign({}, r, Array.isArray(old) && old[k] > 0 ? { tps: old[k] } : {}));
}
// figures of a case over its last runs (t = execution ms, r = recognition ms)
function caseStats(id) {
  const runs = csr(id).runs || [];
  const last = runs.slice(-WINDOW);
  if (!last.length) return { n: 0 };
  const avg = last.reduce((a, x) => a + x.t, 0) / last.length;
  const dev = last.reduce((a, x) => a + Math.abs(x.t - avg), 0) / last.length / avg * 100;
  const rs = last.filter((x) => x.r != null);
  const rec = rs.length >= MIN_RUNS ? rs.reduce((a, x) => a + x.r, 0) / rs.length / 1000 : null;
  return { n: runs.length, avg, tps: prep(id).len / (avg / 1000), dev, rec, last: runs[runs.length - 1] };
}
// what is still missing for level index k (0 = Bronze … 3 = Maîtrisé), as short texts; empty = reached
function missingFor(s, k) {
  const T = crit()[k], out = [];
  if (s.tps < T.tps) out.push('tps ' + s.tps.toFixed(1) + ' / ' + T.tps);
  if (T.rec != null) {
    if (s.rec == null) out.push('reconnaissance pas encore mesurée');
    else if (s.rec > T.rec) out.push('reconnaissance ' + s.rec.toFixed(2) + ' s / ' + T.rec + ' s');
  }
  if (T.dev != null && s.dev > T.dev) out.push('régularité ' + Math.round(s.dev) + ' % / ' + T.dev + ' %');
  if (k === 3 && s.n < MASTER_MIN) out.push('encore ' + (MASTER_MIN - s.n) + ' répétition' + (MASTER_MIN - s.n > 1 ? 's' : ''));
  return out;
}
// 0 Nouveau (no lesson, no run) · 1 Découvert (lesson done or not enough runs / too slow) · 2-5 from the criteria
function mastery(id) {
  const st = csr(id), s = caseStats(id);
  if (s.n < MIN_RUNS) return Object.assign({ lv: st.lvl > 0 || s.n ? 1 : 0 }, s);
  let lv = 1;
  for (let k = 0; k < 4; k++) { if (missingFor(s, k).length) break; lv = k + 2; }
  return Object.assign({ lv }, s);
}
function isDue(id) {
  const m = mastery(id);
  if (m.lv < APPRIS || !m.last) return false;
  return Date.now() - (m.last.d || 0) > DUE_DAYS[m.lv] * DAY;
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
  if (m.n < MIN_RUNS) { const k = MIN_RUNS - m.n; return 'Encore ' + k + ' répétition' + (k > 1 ? 's' : '') + ' chronométrée' + (k > 1 ? 's' : '') + ' en entraînement'; }
  if (m.lv >= 5) return 'Niveau maximum';
  return LEVELS[m.lv + 1].name + ' : ' + missingFor(m, m.lv - 1).join(' · ');
}
function levelTitle(id) {
  const m = mastery(id);
  return caseName(id) + ' · ' + LEVELS[m.lv].name + (m.tps ? ' · ' + m.tps.toFixed(1) + ' tps' : '') + (isDue(id) ? ' · à réviser' : '') + ' · ' + nextStep(m);
}
