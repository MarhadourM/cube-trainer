'use strict';
/* Provides: solveT, fmtSolve, avgOf, bestAvg, randomScramble, STAGE, ORIENTS, rotBetween, analyze, phaseBar, tpsOf
   Uses: app/*, views/timer (WO) */

/* ---------- timer (full solves: scramble, reconstruction, history, averages) ---------- */
const solveT = (s) => (s.p === 2 ? Infinity : s.t + (s.p === 1 ? 2000 : 0));
const fmtSolve = (s) => (s.p === 2 ? 'DNF' : fmtT(solveT(s)) + (s.p === 1 ? '+' : ''));
const fmtAvg = (v) => (v == null ? '—' : v === Infinity ? 'DNF' : fmtT(v));
// average of the n solves ending at `end` (exclusive): best and worst 5 % dropped (mo3: plain mean), DNF = worst
function avgOf(list, n, end) {
  end = end == null ? list.length : end;
  if (end < n) return null;
  const xs = list.slice(end - n, end).map(solveT).sort((a, b) => a - b);
  const trim = n < 5 ? 0 : Math.ceil(n * .05);
  const mid = xs.slice(trim, n - trim);
  if (mid[mid.length - 1] === Infinity) return Infinity;
  return mid.reduce((a, b) => a + b, 0) / mid.length;
}
function bestAvg(list, n) {
  let b = null;
  for (let e = n; e <= list.length; e++) { const v = avgOf(list, n, e); if (b == null || v < b) b = v; }
  return b;
}
function randomScramble(n) {
  const out = [];
  while (out.length < (n || 20)) {
    const f = FACES[rand(6)], l = out[out.length - 1], l2 = out[out.length - 2];
    if (l && l.f === f) continue;
    if (l && l2 && C.AXIS[l.f] === C.AXIS[f] && C.AXIS[l2.f] === C.AXIS[f]) continue;
    out.push({ f, a: 1 + rand(3) });
  }
  return out;
}
// CFOP stage of a state for a cross on face X: 0 nothing, 1 cross, 2-5 cross + 1-4 pairs, 6 OLL done, 7 solved
const CUBIES = {};
C.STICKERS.forEach((s) => { const k = s.pos.join(','); (CUBIES[k] = CUBIES[k] || { pos: s.pos, st: [] }).st.push(s.i); });
const cubieOk = (s, c) => c.st.every((i) => s[i] === FACES[(i / 9) | 0]);
const STAGE = {};
FACES.forEach((X) => {
  const n = C.NORM[X], all = Object.values(CUBIES);
  const dot = (p) => p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
  const kind = (c) => c.pos.filter(Boolean).length;
  const cross = all.filter((c) => kind(c) === 2 && dot(c.pos) === 1);
  const pairs = all.filter((c) => kind(c) === 3 && dot(c.pos) === 1).map((c) => [c, CUBIES[c.pos.map((v, i) => (n[i] ? 0 : v)).join(',')]]);
  const top = C.STICKERS.filter((s) => s.face === C.OPP[X]).map((s) => s.i);
  STAGE[X] = (s) => {
    if (!cross.every((c) => cubieOk(s, c))) return 0;
    const k = pairs.filter((p) => cubieOk(s, p[0]) && cubieOk(s, p[1])).length;
    if (k < 4) return 1 + k;
    if (s === SOLVED) return 7;
    return top.every((i) => s[i] === C.OPP[X]) ? 6 : 5;
  };
});
const ORIENTS = (() => {
  const seen = {}, q = [C.ID_O], out = [];
  while (q.length) { const o = q.shift(), k = FACES.map((f) => o[f]).join(''); if (seen[k]) continue; seen[k] = 1; out.push(o); for (const ax of 'xyz') q.push(C.rotateO(o, ax, 1)); }
  return out;
})();
const orientFor = (X) => { const keep = (o) => FACES.filter((f) => o[f] === f).length; return ORIENTS.filter((o) => o.D === X).sort((a, b) => keep(b) - keep(a))[0]; };
const PHASES = [['Croix', 'var(--s-B)'], ['F2L 1', 'var(--s-F)'], ['F2L 2', 'var(--s-F)'], ['F2L 3', 'var(--s-F)'], ['F2L 4', 'var(--s-F)'], ['OLL', 'var(--s-U)'], ['PLL', 'var(--s-R)']];
const OBY = {};
ORIENTS.forEach((o) => (OBY[o.U + o.F] = o));
const PAIRS = {};
FACES.forEach((X) => {
  const n = C.NORM[X], dot = (p) => p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
  PAIRS[X] = Object.values(CUBIES).filter((c) => c.pos.filter(Boolean).length === 3 && dot(c.pos) === 1).map((c) => [c, CUBIES[c.pos.map((v, i) => (n[i] ? 0 : v)).join(',')]]);
});
const solvedPairs = (X, s) => PAIRS[X].filter((p) => cubieOk(s, p[0]) && cubieOk(s, p[1]));
// whole-cube rotations between two holds, as notation (y, x2, z' y...)
const ROTS = [];
for (const ax of 'yxz') for (const a of [1, 3, 2]) ROTS.push([ax, a]);
function rotBetween(a, b) {
  if (C.sameO(a, b)) return '';
  for (const [x, n] of ROTS) if (C.sameO(C.rotateO(a, x, n), b)) return C.fmt(x, n);
  for (const [x, n] of ROTS) for (const [y, m] of ROTS) if (x !== y && C.sameO(C.rotateO(C.rotateO(a, x, n), y, m), b)) return C.fmt(x, n) + ' ' + C.fmt(y, m);
  return '';
}
// state seen from hold o, recoloured so that the face on top is called U (to name OLL / PLL cases)
function viewState(s, o) {
  const iv = C.invO(o), cx = C.NORM[o.R], cy = C.NORM[o.U], cz = C.NORM[o.F];
  const A = (v) => [0, 1, 2].map((i) => v[0] * cx[i] + v[1] * cy[i] + v[2] * cz[i] + 0);
  let out = '';
  for (const st of C.STICKERS) out += iv[s[C.STICKER_INDEX[A(st.pos).join(',') + '|' + A(st.n).join(',')]]];
  return out;
}
let OLLKEY = null;
const ollKeyMap = () => OLLKEY || (OLLKEY = Object.fromEntries(A.CASES.filter((c) => c.set === 'OLL').map((c) => [C.ollKey(prep(c.id).state), c.id])));
// how awkward a move is for the hand (R and U are the easy ones)
const ERGO = { U: 0, R: 0, L: .3, F: 1, D: 1.2, B: 2 };
const ergo = (o, m) => ERGO[C.invO(o)[m.f]];
// no gyroscope: per CFOP step, the hold (cross face down) that makes the moves easiest and puts the inserted pair in front
function deduceOrients(toks, phases, X, states, cfop) {
  if (!cfop) return toks.map(() => C.ID_O);
  const ors = [];
  let prev = orientFor(X);
  phases.forEach((p, pi) => {
    if (p.to === p.from) return;
    const ms = toks.slice(p.from, p.to);
    let fresh = null;
    if (pi >= 1 && pi <= 4) { const was = solvedPairs(X, states[p.from]); fresh = solvedPairs(X, states[p.to]).filter((q) => !was.includes(q)); }
    const cands = [prev].concat(ORIENTS.filter((o) => o.D === X && !C.sameO(o, prev)));
    let best = prev, bc = Infinity;
    for (const o of cands) {
      const r = rotBetween(prev, o);
      let c = ms.reduce((a, m) => a + ergo(o, m), 0) + (!r ? 0 : r.includes('2') ? 1.6 : 1.2);
      if (fresh && fresh.length) c += Math.min(...fresh.map((q) => {
        const k = q[0].pos.join(','), d = C.NORM[o.D], f = C.NORM[o.F];
        const at = (s) => [0, 1, 2].map((i) => d[i] + f[i] + C.NORM[o[s]][i]).join(',');
        return k === at('R') ? 0 : k === at('L') ? .3 : 2.5;
      }));
      if (c < bc - 1e-9) { bc = c; best = o; }
    }
    for (let k = p.from; k < p.to; k++) ors[k] = best;
    prev = best;
  });
  for (let k = 0; k < toks.length; k++) if (!ors[k]) ors[k] = k ? ors[k - 1] : orientFor(X);
  return ors;
}
// gyroscope: quaternions [w,x,y,z] at the end of the scramble (cube held white on top, green in front) and at each move
const qmat = (q) => {
  const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1, w = q[0] / n, x = q[1] / n, y = q[2] / n, z = q[3] / n;
  return [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]];
};
const mm = (P, Q) => P.map((r) => [0, 1, 2].map((j) => r[0] * Q[0][j] + r[1] * Q[1][j] + r[2] * Q[2][j]));
const tr = (P) => [0, 1, 2].map((i) => P.map((r) => r[i]));
const OMAT = ORIENTS.map((o) => { const c = [C.NORM[o.R], C.NORM[o.U], C.NORM[o.F]]; return [0, 1, 2].map((i) => [c[0][i], c[1][i], c[2][i]]); });
// direction of each centre (x right, y up, z towards you) in the scramble hold
const VIEW0 = { D: [0, 1, 0], U: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1], L: [1, 0, 0], R: [-1, 0, 0] };
function orientOfMat(D) {
  const v = (c) => [0, 1, 2].map((i) => D[i][0] * VIEW0[c][0] + D[i][1] * VIEW0[c][1] + D[i][2] * VIEW0[c][2]);
  let U = null, uy = -9, F = null, fz = -9;
  for (const c of FACES) { const y = v(c)[1]; if (y > uy) { uy = y; U = c; } }
  for (const c of FACES) if (c !== U && c !== C.OPP[U]) { const z = v(c)[2]; if (z > fz) { fz = z; F = c; } }
  return OBY[U + F];
}
function parseGyro(sv, n) {
  if (!sv.gy) return null;
  const qs = sv.gy.split(';').map((p) => p.split(',').map((v) => +v / 100));
  return qs.length === n + 1 ? { q0: qs[0], q: qs.slice(1) } : null;
}
// the cube's axes and the sign conventions of the sensor are not documented: every variant is tried, and kept only
// if it keeps the cross face down during cross + F2L (otherwise the solve falls back to the deduction)
function gyroOrients(gy, toks, X, cfop, phases) {
  const Q0t = tr(qmat(gy.q0));
  const Ms = toks.map((m) => { const Qk = qmat(gy.q[m.ri]), a = mm(Q0t, Qk), b = mm(Qk, Q0t); return [a, tr(a), b, tr(b)]; });
  const f2lEnd = cfop ? phases[4].to : 0;
  let best = null, bs = -Infinity, bcons = 0;
  for (let v = 0; v < 4; v++) for (let bi = 0; bi < OMAT.length; bi++) {
    const Bm = OMAT[bi], Bt = tr(Bm);
    const inner = Ms.map((M) => mm(mm(Bt, M[v]), Bm));
    for (let ri = 0; ri < OMAT.length; ri++) {
      const ors = inner.map((I) => orientOfMat(mm(OMAT[ri], I)));
      let cons = 0, sc = ri ? -8 : 0;
      ors.forEach((o, k) => { if (k < f2lEnd && o.D === X) cons++; sc -= ergo(o, toks[k]); if (k && !C.sameO(o, ors[k - 1])) sc -= .5; });
      sc += 3 * cons;
      if (sc > bs + 1e-9) { bs = sc; best = ors; bcons = cons; }
    }
  }
  if (cfop && bcons < f2lEnd * .6) return null;
  for (let k = 1; k < best.length - 1; k++) if (C.sameO(best[k - 1], best[k + 1]) && !C.sameO(best[k], best[k - 1])) best[k] = best[k - 1];
  return best;
}
// reconstruction of a stored solve: merged moves, state after each, CFOP phases (cross face detected)
function analyze(sv) {
  const raw = sv.mv ? sv.mv.split(' ').map((x) => ({ f: x[0], a: +x[1], t: +x.slice(2) })) : [];
  const toks = [];
  raw.forEach((m, ri) => {
    const l = toks[toks.length - 1];
    if (l && l.f === m.f && l.a === m.a && l.a !== 2 && m.t - l.t < 350) { l.a = 2; l.t = m.t; } else toks.push({ f: m.f, a: m.a, t: m.t, ri });
  });
  const states = [C.applyMoves(SOLVED, C.algMoves(sv.scr || ''))];
  toks.forEach((m) => states.push(C.applyFace(states[states.length - 1], m.f, m.a)));
  const N = toks.length;
  let best = null;
  for (const X of FACES) {
    const ends = [];
    let L = 1;
    for (let j = 0; j <= N && L <= 7; j++) { const lv = STAGE[X](states[j]); while (L <= lv) ends[L++] = j; }
    if (L <= 7) continue;
    if (!best || ends[5] < best.ends[5] || (ends[5] === best.ends[5] && ends[1] < best.ends[1])) best = { X, ends };
  }
  const cfop = !!(best && N && best.ends[5] < N && best.ends[1] < best.ends[5]);
  const X = cfop ? best.X : 'D';
  let from = 0, t0 = 0;
  const mk = (name, col, to, last) => { const t1 = last ? sv.t : to > from ? toks[to - 1].t : t0; const p = { name, col, from, to, t0, t1 }; from = to; t0 = t1; return p; };
  const phases = cfop ? PHASES.map(([name, col], i) => mk(name, col, best.ends[i + 1], i === 6)) : [mk('Résolution', 'var(--accent)', N, true)];
  let ors = null, src = 'deduced';
  const gy = parseGyro(sv, raw.length);
  if (gy && N) { ors = gyroOrients(gy, toks, X, cfop, phases); src = ors ? 'gyro' : 'gyro-bad'; }
  if (!ors) ors = deduceOrients(toks, phases, X, states, cfop);
  const rots = toks.map((m, k) => rotBetween(k ? ors[k - 1] : WO, ors[k]));
  if (cfop) {
    const v = orientFor(X), ol = phases[5], pl = phases[6];
    if (ol.to > ol.from) { const id = ollKeyMap()[C.ollKey(viewState(states[ol.from], v))]; if (id) ol.cs = BYID[id].num; }
    if (pl.to > pl.from) { const id = PLLCASE[viewState(states[pl.from], v)]; if (id) pl.cs = BYID[id].nick; }
  }
  const invs = ors.map((o) => C.invO(o));
  return { toks, states, phases, X, cfop, ors, rots, src, txt: (m, k) => C.fmt(invs[k][m.f], m.a) };
}
const tpsOf = (n, ms) => (ms > 0 ? (n / (ms / 1000)).toFixed(1) : '—');
function phaseRows(an) {
  return h('div', { class: 'phs' }, an.phases.map((p) => h('div', { class: 'ph' },
    h('i', { style: 'background:' + p.col }), h('span', { class: 'pn' }, p.name),
    h('span', null, p.to === p.from ? 'skip' : fmtT(p.t1 - p.t0)),
    h('span', { class: 'muted' }, (p.to - p.from) + ' mvt'),
    h('span', { class: 'muted' }, p.to === p.from ? '' : tpsOf(p.to - p.from, p.t1 - p.t0) + ' tps'))));
}
function phaseBar(an, total) {
  return h('div', { class: 'tl' }, an.phases.filter((p) => p.t1 > p.t0).map((p) => h('div', { class: 'tl-s', title: p.name + ' ' + fmtT(p.t1 - p.t0), style: 'flex:' + ((p.t1 - p.t0) / (total || 1)).toFixed(4) + ' 1 0px' }, h('span', null, p.name), h('i', { style: 'background:' + p.col }))));
}
