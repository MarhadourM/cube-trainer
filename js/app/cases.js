'use strict';
/* Provides: BYID, ORDER, algOf, prep, validateAlg, LLT, PLLCASE, fitAuf, mergeAuf, appendAuf, scramble, caseSetup, llCase, MAX_SETUP
   Uses: util, store, world (World, at runtime) */

/* ================= cases ================= */
const BYID = {};
A.CASES.forEach((c) => (BYID[c.id] = c));
const ORDER = {
  OLL: [27, 26, 21, 22, 23, 24, 25, 45, 44, 33, 43, 31, 32, 5, 6, 7, 8, 11, 12, 39, 40, 34, 46, 36, 38, 9, 10, 35, 37, 47, 48, 49, 50, 53, 54, 51, 52, 55, 56, 13, 14, 15, 16, 29, 30, 41, 42, 28, 57, 1, 2, 3, 4, 17, 18, 19, 20].map((n) => 'OLL' + n),
  PLL: ['Ua', 'Ub', 'H', 'Z', 'Aa', 'Ab', 'T', 'Jb', 'Ja', 'Y', 'F', 'Ra', 'Rb', 'V', 'E', 'Na', 'Nb', 'Ga', 'Gb', 'Gc', 'Gd'].map((n) => 'PLL' + n),
};
const algOf = (id) => csr(id).alg || BYID[id].alg;
const PREP = {};
function prep(id) {
  const alg = algOf(id);
  const key = id + '|' + alg;
  if (PREP[key]) return PREP[key];
  const c = BYID[id];
  const toks = C.parseAlg(alg);
  let setup, pre = 0, post = 0;
  if (c.set === 'PLL') { const n = C.normalizePLL(alg); setup = n.setup; pre = n.pre; post = n.post; }
  else setup = C.simplify(C.invertMoves(C.algMoves(alg)));
  const tokens = [];
  if (pre) tokens.push({ base: 'U', amt: pre, group: -1, auf: true, txt: C.fmt('U', pre) });
  toks.forEach((t) => tokens.push(Object.assign({}, t)));
  if (post) tokens.push({ base: 'U', amt: post, group: 999, auf: true, txt: C.fmt('U', post) });
  const state = C.applyMoves(SOLVED, setup);
  const len = C.simplify(C.algMoves(alg)).length;
  return (PREP[key] = { id, alg, tokens, setup, state, len });
}
function validateAlg(id, alg) {
  const toks = C.parseAlg(alg);
  if (!toks.length) return 'Aucun mouvement reconnu.';
  const leftover = alg.replace(/[\s()\[\]'’2-9w]|[UDRLFBudrlfbMESxyz]/g, '');
  if (leftover.length) return 'Caractères inconnus : ' + leftover.slice(0, 8);
  const c = BYID[id];
  const def = prep(id).state; // current case state (with default/current alg)
  const base = C.applyMoves(SOLVED, c.set === 'PLL' ? C.normalizePLL(BYID[id].alg).setup : C.simplify(C.invertMoves(C.algMoves(BYID[id].alg))));
  const mv = C.algMoves(alg);
  for (let a = 0; a < 4; a++) {
    const st = C.applyMoves(C.applyFace(base, 'U', a), mv);
    if (c.set === 'OLL' && C.ollDone(st)) return null;
    if (c.set === 'PLL') for (let b = 0; b < 4; b++) if (C.applyFace(st, 'U', b) === SOLVED) return null;
  }
  void def;
  return c.set === 'OLL' ? "Cet algo n'oriente pas ce cas (face jaune pas faite ou F2L cassé)." : "Cet algo ne résout pas ce cas.";
}

/* ---- training runs: was the case solved with one of its formulas? ---- */
function editDist(a, b) {
  const eq = (x, y) => x.f === y.f && x.a === y.a;
  let prev = b.map((_, j) => j + 1); prev.unshift(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (eq(a[i - 1], b[j - 1]) ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// moves (centre frame) done on a case vs its formulas (yours, the default one, the alternatives), in any y hold, U turns at both
// ends ignored. Counted only if at most ~15 % of the moves differ and it is not more than 3 moves longer than the formula
function runCheck(id, moves) {
  const strip = (a) => { let i = 0, j = a.length; while (i < j && a[i].f === 'U') i++; while (j > i && a[j - 1].f === 'U') j--; return a.slice(i, j); };
  const ex = strip(C.simplify(moves));
  // moves really made: two identical quarter turns = one half turn, but a turn undone (R R') still counts twice
  const made = [];
  for (const m of moves) { const l = made[made.length - 1]; if (l && l.f === m.f && l.a === m.a && m.a !== 2 && !l.merged) { l.a = 2; l.merged = true; } else made.push({ f: m.f, a: m.a }); }
  const done = strip(made);
  let best = null;
  for (const alg of new Set([algOf(id), BYID[id].alg].concat(A.ALTS[id] || []))) for (let k = 0; k < 4; k++) {
    const ref = strip(C.simplify([].concat(...C.expand(C.parseAlg(alg), C.rotateO(C.ID_O, 'y', k)).steps.map((s) => s.moves))));
    const d = editDist(ex, ref);
    if (!best || d < best.d || (d === best.d && ref.length < best.len)) best = { d, len: ref.length };
  }
  if (done.length > best.len + 3) return { ok: false, why: 'trop de mouvements' };
  if (best.d > Math.max(1, Math.round(best.len * .15))) return { ok: false, why: 'formule non reconnue' };
  return { ok: true };
}

/* ---- LL lookup: any oriented-LL state -> moves to solved ---- */
const LLT = {};
(function buildLL() {
  const add = (X) => {
    const st = C.applyMoves(SOLVED, C.simplify(X));
    const sol = C.simplify(C.invertMoves(X));
    if (!LLT[st] || LLT[st].length > sol.length) LLT[st] = sol;
  };
  for (let a = 0; a < 4; a++) add(nz([uMove(a)]));
  for (const n of Object.keys(A.PLL_ALGS)) {
    const iv = C.invertMoves(C.algMoves(A.PLL_ALGS[n]));
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) add(nz([uMove(a)]).concat(iv, nz([uMove(b)])));
  }
})();

/* ---- scrambles that hide the case: chain other LL algs (inverted) until the state is the wanted case ---- */
const permOf = (mv) => { let s = [...Array(54).keys()]; for (const m of mv) for (let k = 0; k < m.a; k++) { const p = C.PERM[m.f]; s = p.map((i) => s[i]); } return s; };
const thenP = (s, p) => p.map((i) => s[i]);
const UP = [0, 1, 2, 3].map((a) => permOf(nz([uMove(a)])));
const COMP = {};
for (const set of ['OLL', 'PLL']) COMP[set] = Object.entries(A[set + '_ALGS']).map(([n, alg]) => { const mv = C.invertMoves(C.algMoves(alg)); return { id: set + n, mv, p: permOf(mv) }; });
const PLLCASE = {}; // oriented LL state -> PLL case id
for (const c of COMP.PLL) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) PLLCASE[C.applyMoves(SOLVED, nz([uMove(a)]).concat(c.mv, nz([uMove(b)])))] = c.id;
const movesOf = (toks) => [].concat(...C.expand(toks).steps.map((s) => s.moves));
function aufTok(a, part) { return a ? [{ base: 'U', amt: a, group: -5, auf: true, part, txt: C.fmt('U', a) }] : []; }
function mergeAuf(extra, toks, part) {
  const t = toks.map((x) => Object.assign({}, x, { part }));
  if (t[0] && t[0].auf) { const a = (t[0].amt + extra) % 4; t.shift(); return aufTok(a, part).concat(t); }
  return aufTok(extra % 4, part).concat(t);
}
function appendAuf(toks, extra, part) {
  const t = toks.slice();
  const last = t[t.length - 1];
  if (last && last.auf && last.group === 999) { const a = (last.amt + extra) % 4; t.pop(); return t.concat(aufTok(a, part)); }
  return t.concat(aufTok(extra % 4, part));
}
// solution tokens (AUFs added) taking state st to the case goal (OLL: yellow face, PLL: solved); a = pre-AUF used
function fitAuf(id, st, part) {
  const toks = prep(id).tokens, mv = movesOf(toks), pll = BYID[id].set === 'PLL';
  for (let a = 0; a < 4; a++) {
    const s1 = C.applyMoves(C.applyFace(st, 'U', a), mv);
    for (let b = 0; b < (pll ? 4 : 1); b++) {
      if (pll ? C.applyFace(s1, 'U', b) === SOLVED : C.ollDone(s1)) return { a, toks: appendAuf(mergeAuf(a, toks, part), b, part) };
    }
  }
  return null;
}
// pieces for scrambles: every known LL alg (default + alternatives), forwards and inverted
const PIECES = [];
for (const c of A.CASES) for (const alg of [c.alg].concat(A.ALTS[c.id] || [])) {
  const fw = C.simplify(C.algMoves(alg));
  for (const mv of [fw, C.invertMoves(fw)]) PIECES.push({ id: c.id, mv, p: permOf(mv) });
}
const MAX_SETUP = 20;
const shuffle = (L) => { for (let i = L.length - 1; i > 0; i--) { const j = rand(i + 1); [L[i], L[j]] = [L[j], L[i]]; } return L; };
const NO_PIECE = { mv: [], p: [...Array(54).keys()] };
// moves (<= MAX_SETUP) taking state `from` (F2L solved) to a state of case id: one or two other algs with U turns,
// tried in random order; the case's own algs are used only if nothing else fits. null if none found
function scramble(id, accept, from, allowSame) {
  const set = BYID[id].set, key = set === 'OLL' ? C.ollKey(prep(id).state) : null;
  const pool = PIECES.filter((c) => allowSame || c.id !== id);
  const As = shuffle([NO_PIECE].concat(pool)), Bs = shuffle(pool.slice());
  const u0 = rand(4), u2 = rand(4);
  const start = thenP((from || SOLVED).split(''), UP[u0]);
  for (const a of As) {
    const sa = thenP(start, a.p);
    for (const u of shuffle([0, 1, 2, 3])) {
      const sau = thenP(sa, UP[u]);
      for (const b of Bs) {
        if (a.mv.length + b.mv.length > MAX_SETUP + 4) continue;
        const st = thenP(sau, b.p).join(''); // the final U (u2) does not change the case
        if (set === 'OLL' ? C.ollKey(st) !== key || !C.f2lSolved(st) : PLLCASE[st] !== id) continue;
        if (accept && !accept(C.applyFace(st, 'U', u2))) continue;
        const body = nz([uMove(u0)]).concat(a.mv, nz([uMove(u)]), b.mv);
        let out = C.simplify(body.concat(nz([uMove(u2)])));
        if (out.length > MAX_SETUP) out = C.simplify(body);
        if (out.length <= MAX_SETUP) return out;
      }
    }
  }
  return allowSame ? null : scramble(id, accept, from, true);
}
// setup for case id from the current cube state when possible (no "finish the cube" first), else from solved
function caseSetup(id, accept) {
  const here = C.f2lSolved(World.state) ? World.state : null;
  const s = here && scramble(id, accept, here);
  if (s) return { from: here, setup: s };
  const s2 = scramble(id, accept, SOLVED);
  return s2 ? { from: SOLVED, setup: s2 } : null;
}
// full OLL+PLL case: OLL o, then whichever PLL of `pool` appears after it
function llCase(o, pool) {
  const after = (st) => C.applyMoves(st, movesOf(fitAuf(o, st, 1).toks));
  const cs0 = caseSetup(o, (st) => pool.includes(PLLCASE[after(st)]));
  if (!cs0) return null;
  const target = C.applyMoves(cs0.from, cs0.setup), mid = after(target), pl = PLLCASE[mid];
  return { from: cs0.from, setup: cs0.setup, target, o, pl, solO: fitAuf(o, target, 1).toks, solP: fitAuf(pl, mid, 2).toks };
}
