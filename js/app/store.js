'use strict';
/* Provides: KEY, Store, cs, csr, pushRun, DAY
   Uses: util */

/* ================= storage ================= */
const KEY = 'derniere-couche-v1';
const Store = {
  d: null,
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    this.d = Object.assign({ cases: {}, sel: null, settings: {}, history: [], macs: {}, solves: [] }, d || {});
    this.d.settings = Object.assign({ sound: true, fromFirstMove: false }, this.d.settings);
    if (!Array.isArray(this.d.solves)) this.d.solves = [];
    if (!this.d.sel || (this.d.selV || 0) < 2) {
      const learned = (set) => A.CASES.filter((c) => c.set === set && this.d.cases[c.id] && this.d.cases[c.id].lvl >= 1).map((c) => c.id);
      this.d.sel = { OLL: learned('OLL'), PLL: learned('PLL') };
      this.d.selV = 2;
    }
    this.migrateRuns();
  },
  // v1 kept only execution times per case: turn them into runs {t, r, d}, taking recognition and date from the history
  migrateRuns() {
    const now0 = Date.now();
    for (const [id, c] of Object.entries(this.d.cases)) {
      if (Array.isArray(c.runs)) continue;
      const set = id.slice(0, 3), used = new Set();
      c.runs = (c.times || []).map((t) => {
        const i = this.d.history.findIndex((e, k) => !used.has(k) && e.cat === set && e.ids && e.ids[0] === id && e.t === t);
        if (i < 0) return { t, r: null, d: now0 };
        used.add(i);
        return { t, r: this.d.history[i].r != null ? this.d.history[i].r : null, d: this.d.history[i].d || now0 };
      });
      delete c.times; delete c.due; delete c.reps;
    }
  },
  save() {
    clearTimeout(this._t);
    this._t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* storage off */ } }, 150);
  },
};
// lvl: 1 once the lesson has been done (the level itself comes from the training runs, see levels.js)
function cs(id) { return Store.d.cases[id] || (Store.d.cases[id] = { lvl: 0, runs: [], note: '', alg: null }); }
const EMPTY = Object.freeze({ lvl: 0, runs: Object.freeze([]), note: '', alg: null });
function csr(id) { return Store.d.cases[id] || EMPTY; }
const DAY = 86400000;
// one timed training run of a case: t = execution (first move -> done), r = recognition (case shown -> first move), in ms
function pushRun(id, t, r) {
  const c = cs(id);
  if (!Array.isArray(c.runs)) c.runs = [];
  c.runs.push({ t: Math.round(t), r: r == null ? null : Math.round(r), d: Date.now() });
  if (c.runs.length > 12) c.runs.shift();
}
