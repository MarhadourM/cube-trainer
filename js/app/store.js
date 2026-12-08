'use strict';
/* Provides: KEY, Store, cs, csr, isDue, setLevel, INTERVALS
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
  },
  save() {
    clearTimeout(this._t);
    this._t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* storage off */ } }, 150);
  },
};
function cs(id) { return Store.d.cases[id] || (Store.d.cases[id] = { lvl: 0, due: 0, reps: 0, times: [], note: '', alg: null }); }
const EMPTY = Object.freeze({ lvl: 0, due: 0, reps: 0, times: Object.freeze([]), note: '', alg: null });
function csr(id) { return Store.d.cases[id] || EMPTY; }
const DAY = 86400000;
const INTERVALS = [0, 1, 2, 4, 7, 15, 30];
function isDue(id) { const c = Store.d.cases[id]; return c && c.lvl > 0 && c.due <= Date.now(); }
function setLevel(id, lvl) { const c = cs(id); c.lvl = Math.max(0, Math.min(6, lvl)); c.due = Date.now() + INTERVALS[c.lvl] * DAY - 3600000; Store.save(); }
