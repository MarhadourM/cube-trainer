/* ============================================================
   Cube core: facelet model, alg parsing, orientation, tracker
   Frame: "center frame" = yellow U, green F, orange R (user view)
   ============================================================ */
(function (root) {
  'use strict';
  const FACES = ['U', 'R', 'F', 'D', 'L', 'B'];
  const NORM = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
  const OPP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };
  const AXIS = { U: 'y', D: 'y', R: 'x', L: 'x', F: 'z', B: 'z' };
  // facelet layout (Kociemba order) : screen-up / screen-right vectors per face
  const LAYOUT = {
    U: { up: [0, 0, -1], right: [1, 0, 0] },
    R: { up: [0, 1, 0], right: [0, 0, -1] },
    F: { up: [0, 1, 0], right: [1, 0, 0] },
    D: { up: [0, 0, 1], right: [1, 0, 0] },
    L: { up: [0, 1, 0], right: [0, 0, 1] },
    B: { up: [0, 1, 0], right: [-1, 0, 0] },
  };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const key3 = (p) => p.join(',');

  const STICKERS = []; // {face, idx, pos, n}
  const STICKER_INDEX = {};
  FACES.forEach((f, fi) => {
    const L = LAYOUT[f];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const pos = add(add(NORM[f], mul(L.up, 1 - r)), mul(L.right, c - 1));
      const i = fi * 9 + r * 3 + c;
      STICKERS.push({ face: f, i, pos, n: NORM[f] });
      STICKER_INDEX[key3(pos) + '|' + key3(NORM[f])] = i;
    }
  });

  // rotation of a vector by quarter turn clockwise looking at face f (axis = NORM[f])
  function rotQ(v, f) {
    const [x, y, z] = v;
    switch (f) {
      case 'R': return [x, z, -y];   // F->U
      case 'L': return [x, -z, y];   // U->F
      case 'U': return [-z, y, x];   // F->L
      case 'D': return [z, y, -x];   // F->R
      case 'F': return [y, -x, z];   // U->R
      case 'B': return [-y, x, z];   // U->L
    }
  }
  function inLayer(pos, f) {
    const n = NORM[f];
    return pos[0] * n[0] + pos[1] * n[1] + pos[2] * n[2] === 1;
  }
  // permutation tables: perm[f][j] = source index i (new[j] = old[i])
  const PERM = {};
  FACES.forEach((f) => {
    const p = new Array(54);
    for (const s of STICKERS) {
      if (inLayer(s.pos, f)) {
        const np = rotQ(s.pos, f), nn = rotQ(s.n, f);
        p[STICKER_INDEX[key3(np) + '|' + key3(nn)]] = s.i;
      } else p[s.i] = s.i;
    }
    PERM[f] = p;
  });

  const SOLVED = FACES.map((f) => f.repeat(9)).join('');
  function applyFace(state, f, amt) {
    amt = ((amt % 4) + 4) % 4;
    let s = state;
    for (let k = 0; k < amt; k++) {
      const p = PERM[f];
      let out = '';
      for (let j = 0; j < 54; j++) out += s[p[j]];
      s = out;
    }
    return s;
  }
  // moves: [{f:'R', a:1}] in center frame
  function applyMoves(state, moves) {
    for (const m of moves) state = applyFace(state, m.f, m.a);
    return state;
  }

  /* ---------- orientation (user frame -> center frame) ---------- */
  // O maps user face letter -> center face letter
  const ID_O = { U: 'U', D: 'D', R: 'R', L: 'L', F: 'F', B: 'B' };
  const ROT_CYCLE = {
    // new O[k] = old O[CYCLE[k]]
    x: { U: 'F', F: 'D', D: 'B', B: 'U', R: 'R', L: 'L' },
    y: { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' },
    z: { U: 'L', L: 'D', D: 'R', R: 'U', F: 'F', B: 'B' },
  };
  function rotateO(O, axis, amt) {
    amt = ((amt % 4) + 4) % 4;
    let o = O;
    for (let k = 0; k < amt; k++) {
      const n = {};
      for (const f of FACES) n[f] = o[ROT_CYCLE[axis][f]];
      o = n;
    }
    return o;
  }
  function invO(O) { const r = {}; for (const f of FACES) r[O[f]] = f; return r; }
  function sameO(a, b) { return FACES.every((f) => a[f] === b[f]); }

  /* ---------- alg parsing ---------- */
  // token types: face (U..B), wide (u r f d l b / Uw..), slice (M E S), rot (x y z)
  const WIDE = { r: ['L', 'x', 1], l: ['R', 'x', -1], u: ['D', 'y', 1], d: ['U', 'y', -1], f: ['B', 'z', 1], b: ['F', 'z', -1] };
  // slice: list of [face, sign] + rotation
  const SLICE = { M: [[['R', 1], ['L', -1]], 'x', -1], E: [[['U', 1], ['D', -1]], 'y', -1], S: [[['F', -1], ['B', 1]], 'z', 1] };

  function parseAlg(str) {
    // returns tokens [{txt, base, amt, group}]
    const toks = [];
    let group = 0;
    const s = str.replace(/[’`´]/g, "'");
    const re = /([()\[\]])|([UDRLFBudrlfbMESxyz])(w?)(\d*)('?)(\d*)/g;
    let m;
    while ((m = re.exec(s))) {
      if (m[1]) { group++; continue; }
      let base = m[2];
      if (m[3] === 'w') base = base.toLowerCase();
      let n = parseInt(m[4] || m[6] || '1', 10);
      if (isNaN(n) || n === 0) n = 1;
      let amt = n % 4;
      if (m[5] === "'") amt = (4 - amt) % 4;
      if (amt === 0) continue;
      toks.push({ base, amt, group });
    }
    toks.forEach((t) => (t.txt = fmt(t.base, t.amt)));
    return toks;
  }
  function fmt(base, amt) { return base + (amt === 1 ? '' : amt === 2 ? '2' : "'"); }

  // Expand tokens -> center-frame face moves per token, tracking orientation
  function expand(tokens, O0) {
    let O = O0 || ID_O;
    const out = [];
    for (const t of tokens) {
      const b = t.base, a = t.amt;
      let moves = [], Obefore = O;
      if ('UDRLFB'.includes(b)) moves = [{ f: O[b], a }];
      else if ('xyz'.includes(b)) O = rotateO(O, b, a);
      else if (WIDE[b]) { const [opp, ax, sg] = WIDE[b]; moves = [{ f: O[opp], a }]; O = rotateO(O, ax, sg * a); }
      else if (SLICE[b]) { const [fs, ax, sg] = SLICE[b]; moves = fs.map(([f, s]) => ({ f: O[f], a: (s * a + 8) % 4 })); O = rotateO(O, ax, sg * a); }
      out.push({ tok: t, moves, Obefore, Oafter: O });
    }
    return { steps: out, O };
  }
  function algMoves(str) { return [].concat(...expand(parseAlg(str)).steps.map((s) => s.moves)); }

  /* ---------- canonical move lists (axis blocks) ---------- */
  // block: {axis, amts:{face:amt}} ; order within block irrelevant
  function pushMove(blocks, m) {
    const last = blocks[blocks.length - 1];
    if (last && last.axis === AXIS[m.f]) {
      last.amts[m.f] = (((last.amts[m.f] || 0) + m.a) % 4 + 4) % 4;
      if (!last.amts[m.f]) delete last.amts[m.f];
      if (!Object.keys(last.amts).length) blocks.pop();
    } else {
      const amts = {}; amts[m.f] = ((m.a % 4) + 4) % 4;
      if (amts[m.f]) blocks.push({ axis: AXIS[m.f], amts });
    }
    return blocks;
  }
  function blocksOf(moves) { const b = []; moves.forEach((m) => pushMove(b, m)); return b; }
  function cloneBlocks(b) { return b.map((x) => ({ axis: x.axis, amts: Object.assign({}, x.amts) })); }
  const FACE_ORDER = 'URFDLB';
  function blocksToMoves(blocks) {
    const out = [];
    for (const bl of blocks) Object.keys(bl.amts).sort((a, b) => FACE_ORDER.indexOf(a) - FACE_ORDER.indexOf(b)).forEach((f) => out.push({ f, a: bl.amts[f] }));
    return out;
  }
  function simplify(moves) { return blocksToMoves(blocksOf(moves)); }
  function invertMoves(moves) { return moves.slice().reverse().map((m) => ({ f: m.f, a: (4 - m.a) % 4 })); }
  function movesToStr(moves) { return moves.map((m) => fmt(m.f, m.a)).join(' '); }
  function countMoves(moves) { return moves.length; }

  /* ---------- state predicates ---------- */
  function f2lSolved(s) {
    // D face and middle+bottom rows of side faces
    for (let i = 27; i < 36; i++) if (s[i] !== 'D') return false;
    for (const fi of [1, 2, 4, 5]) for (let k = 3; k < 9; k++) if (s[fi * 9 + k] !== FACES[fi]) return false;
    return true;
  }
  function topOriented(s) { for (let i = 0; i < 9; i++) if (s[i] !== 'U') return false; return true; }
  function isSolved(s) { return s === SOLVED; }
  function ollDone(s) { return f2lSolved(s) && topOriented(s); }
  function centersOk(s) { return FACES.every((f, i) => s[i * 9 + 4] === f); }

  /* ---------- LL views for diagrams ---------- */
  // returns {top:[9 colors as face letter], sides:{B:[3], R:[3], F:[3], L:[3]}} viewed from top, B at top
  // side rows ordered left->right as seen from above (clockwise from top-left corner)
  function llView(s) {
    const top = s.slice(0, 9).split('');
    // B face row0: B1..B3 = UBR, UB, UBL  -> as seen from above left->right: UBL,UB,UBR
    const B = [s[47], s[46], s[45]];
    // R face row0: URF, UR, UBR -> from above (top->bottom on right side): UBR, UR, URF
    const R = [s[11], s[10], s[9]];
    // F face row0: UFL, UF, URF -> from above, left->right
    const F = [s[18], s[19], s[20]];
    // L face row0: ULB, UL, UFL -> from above top->bottom on left side
    const L = [s[36], s[37], s[38]];
    return { top, B, R, F, L };
  }

  /* ---------- pieces for PLL arrows ---------- */
  // LL corner positions & edges indexes in top 3x3 (row,col) and sticker sets
  const LL_PIECES = [
    { name: 'UBL', rc: [0, 0], st: [0, 36, 47] },
    { name: 'UB', rc: [0, 1], st: [1, 46] },
    { name: 'UBR', rc: [0, 2], st: [2, 45, 11] },
    { name: 'UL', rc: [1, 0], st: [3, 37] },
    { name: 'UR', rc: [1, 2], st: [5, 10] },
    { name: 'UFL', rc: [2, 0], st: [6, 18, 38] },
    { name: 'UF', rc: [2, 1], st: [7, 19] },
    { name: 'URF', rc: [2, 2], st: [8, 9, 20] },
  ];
  // for a PLL case state, find where each piece must go: piece at position P has color-set of home Q => arrow P->Q
  function pllArrows(s) {
    const sig = (st, src) => st.map((i) => src[i]).sort().join('');
    const homeOf = {};
    LL_PIECES.forEach((p) => (homeOf[sig(p.st, SOLVED)] = p));
    const arrows = [];
    LL_PIECES.forEach((p) => {
      const h = homeOf[sig(p.st, s)];
      if (h && h !== p) arrows.push({ from: p.rc, to: h.rc, corner: p.st.length === 3 });
    });
    return arrows;
  }

  /* ---------- AUF helpers ---------- */
  function ollKey(s) {
    // canonical orientation mask up to U rotations
    let best = null, cur = s;
    for (let k = 0; k < 4; k++) {
      const v = llView(cur);
      const m = [v.top, v.B, v.R, v.F, v.L].flat().map((c) => (c === 'U' ? 1 : 0)).join('');
      if (best === null || m < best) best = m;
      cur = applyFace(cur, 'U', 1);
    }
    return best;
  }

  // choose AUFs so the PLL case is displayed "pure" (fewest pieces moving)
  function normalizePLL(alg) {
    const iv = invertMoves(algMoves(alg));
    let best = null;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const setup = simplify([{ f: 'U', a }].filter((m) => m.a).concat(iv, [{ f: 'U', a: b }].filter((m) => m.a)));
      const st = applyMoves(SOLVED, setup);
      const moved = pllArrows(st).length;
      const cost = moved * 10 + (a ? 1 : 0) + (b ? 2 : 0);
      if (!best || cost < best.cost) best = { cost, a, b, setup };
    }
    // solve = U^-b  A  U^-a  (as tokens: pre-AUF, alg, post-AUF)
    const pre = (4 - best.b) % 4, post = (4 - best.a) % 4;
    const solve = [{ f: 'U', a: pre }].filter((m) => m.a).concat(algMoves(alg), [{ f: 'U', a: post }].filter((m) => m.a));
    return { pre, post, setup: best.setup, solve };
  }

  /* ---------- Tracker ---------- */
  // Follows a sequence of tokens (with center-frame moves) from start state
  class Tracker {
    constructor(steps, start, opts) {
      opts = opts || {};
      this.steps = steps; // [{tok, moves, Obefore, Oafter}]
      this.start = start;
      this.checkpoints = [start]; // state after k steps
      let s = start;
      for (const st of steps) { s = applyMoves(s, st.moves); this.checkpoints.push(s); }
      this.k = 0; // steps completed
      this.dev = []; // blocks since checkpoint k
      this.history = [];
      this.errors = 0;
      this.lastStatus = 'ok';
      this.skipRot();
    }
    get done() { return this.k >= this.steps.length; }
    get O() { return this.k > 0 ? this.steps[this.k - 1].Oafter : (this.steps[0] ? this.steps[0].Obefore : ID_O); }
    currentO() {
      // orientation the user should be holding now (after pending rotations)
      if (this.k >= this.steps.length) return this.steps.length ? this.steps[this.steps.length - 1].Oafter : ID_O;
      return this.steps[this.k].Obefore;
    }
    skipRot() {
      while (this.k < this.steps.length && this.steps[this.k].moves.length === 0) {
        this.checkpoints[this.k + 1] = this.checkpoints[this.k];
        this.k++;
      }
    }
    // expected blocks remaining from step k (merged by axis, lookahead limited)
    nextBlock() {
      // expected next center-frame block, merging consecutive same-axis tokens
      const blk = [];
      for (let j = this.k; j < this.steps.length && j < this.k + 3; j++) {
        const st = this.steps[j];
        if (!st.moves.length) { if (blk.length) break; continue; }
        if (blk.length && blk[0].axis !== AXIS[st.moves[0].f]) break;
        st.moves.forEach((m) => pushMove(blk, m));
        if (blk.length !== 1) return null;
      }
      return blk[0] || null;
    }
    isPartial() {
      if (this.dev.length !== 1) return false;
      const nb = this.nextBlock();
      if (!nb) return false;
      const d = this.dev[0];
      if (d.axis !== nb.axis) return false;
      const ok = (target, have) => {
        if (!have) return true;
        if (target === 2) return true;
        return have === target;
      };
      for (const f of Object.keys(d.amts)) if (!ok(nb.amts[f] || 0, d.amts[f]) || !nb.amts[f]) return false;
      return true;
    }
    // feed a center-frame move; state = cube state after move
    feed(m, state) {
      pushMove(this.dev, m);
      this.history.push(m);
      // forward checkpoints
      for (let j = Math.min(this.steps.length, this.k + 3); j > this.k; j--) {
        if (this.checkpoints[j] === state) {
          this.k = j; this.dev = []; this.skipRot();
          return (this.lastStatus = this.done ? 'done' : 'advance');
        }
      }
      if (this.checkpoints[this.k] === state) { this.dev = []; return (this.lastStatus = this.lastStatus === 'error' ? 'recovered' : 'ok'); }
      // backward
      for (let j = this.k - 1; j >= Math.max(0, this.k - 6); j--) {
        if (this.checkpoints[j] === state) {
          this.k = j; this.dev = [];
          // un-skip rotations : step back over rotation-only steps is fine
          return (this.lastStatus = 'back');
        }
      }
      if (this.isPartial()) return (this.lastStatus = 'partial');
      if (this.lastStatus !== 'error') this.errors++;
      return (this.lastStatus = 'error');
    }
    undoMoves() { return invertMoves(blocksToMoves(this.dev)); }
    devCount() { return blocksToMoves(this.dev).length; }
    // resync to an arbitrary state if it matches a checkpoint
    resync(state) {
      for (let j = this.checkpoints.length - 1; j >= 0; j--) if (this.checkpoints[j] === state) { this.k = j; this.dev = []; this.skipRot(); return true; }
      return false;
    }
  }

  /* ---------- trigger detection (memory chunks) ---------- */
  const TRIGGERS = [
    ["R U R' U'", 'sexy'],
    ["R' F R F'", 'sledge'],
    ["F R' F' R", 'hedge'],
  ];

  const api = {
    FACES, OPP, AXIS, SOLVED, STICKERS, PERM, applyFace, applyMoves, parseAlg, expand, algMoves, fmt,
    pushMove, blocksOf, blocksToMoves, simplify, invertMoves, movesToStr, cloneBlocks, countMoves,
    f2lSolved, topOriented, isSolved, ollDone, centersOk, llView, pllArrows, ollKey, LL_PIECES,
    ID_O, STICKER_INDEX, normalizePLL, rotateO, invO, sameO, Tracker, TRIGGERS, NORM, rotQ,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cube = api;
})(this);
