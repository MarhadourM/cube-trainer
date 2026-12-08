'use strict';
/* Provides: Cube3D
   Uses: util */

/* ================= 3D cube ================= */
const ROT3 = { R: ['X', 90], L: ['X', -90], U: ['Y', -90], D: ['Y', 90], F: ['Z', 90], B: ['Z', -90] };
const BASEVIEW = 'rotateX(-27deg) rotateY(-36deg)';
class Cube3D {
  constructor() {
    this.el = h('div', { class: 'stage' });
    this.orient = h('div', { class: 'orient' });
    this.cube = h('div', { class: 'cube3' });
    this.orient.append(this.cube); this.el.append(this.orient);
    this.cubies = []; this.stk = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (!x && !y && !z) continue;
      const pos = [x, y, z];
      const el = h('div', { class: 'cubie' });
      el.style.transform = this.base(pos);
      for (const f of FACES) {
        const n = C.NORM[f];
        const face = h('div', { class: 'cf ' + f });
        if (n[0] * x + n[1] * y + n[2] * z === 1) {
          const idx = C.STICKER_INDEX[pos.join(',') + '|' + n.join(',')];
          const s = h('div', { class: 'stk' });
          this.stk[idx] = s;
          face.append(s);
        }
        el.append(face);
      }
      this.cube.append(el);
      this.cubies.push({ el, pos });
    }
    this.queue = []; this.busy = false; this.state = SOLVED; this.O = C.ID_O;
    this.paint(SOLVED); this.setO(C.ID_O, true);
  }
  base(p) { return `translate3d(calc(var(--u) * ${p[0]}), calc(var(--u) * ${-p[1]}), calc(var(--u) * ${p[2]}))`; }
  paint(s) { for (let i = 0; i < 54; i++) if (this.stk[i].dataset.c !== s[i]) this.stk[i].dataset.c = s[i]; }
  set(s) { this.state = s; this.queue = []; if (!this.busy) this.paint(s); else this.pending = s; }
  push(m, s) { this.state = s; this.queue.push({ m, s }); if (!this.busy) this.next(); }
  next() {
    if (this.pending) { const p = this.pending; this.pending = null; if (!this.queue.length) { this.paint(p); } }
    const it = this.queue.shift();
    if (!it) { this.busy = false; return; }
    const tbl = this.el.parentNode; if (tbl && tbl.style) { this.spin = (this.spin || 0) + (it.m.a === 3 ? -6 : 6); tbl.style.setProperty('--spin', this.spin + 'deg'); }
    this.busy = true;
    const dur = reduced() ? 0 : this.queue.length > 2 ? 0 : this.queue.length ? 70 : 140;
    if (!dur) { this.paint(it.s); this.busy = false; this.next(); return; }
    const [ax, deg] = ROT3[it.m.f];
    const a = it.m.a === 3 ? -1 : it.m.a;
    const n = C.NORM[it.m.f];
    const layer = this.cubies.filter((c) => c.pos[0] * n[0] + c.pos[1] * n[1] + c.pos[2] * n[2] === 1);
    layer.forEach((c) => { c.el.style.transition = `transform ${dur}ms cubic-bezier(.25,.75,.35,1)`; c.el.style.transform = `rotate${ax}(${deg * a}deg) ${this.base(c.pos)}`; });
    setTimeout(() => {
      layer.forEach((c) => { c.el.style.transition = 'none'; c.el.style.transform = this.base(c.pos); });
      this.paint(it.s);
      void this.cube.offsetWidth;
      this.next();
    }, dur + 10);
  }
  setO(O, instant) {
    this.O = O;
    const iv = C.invO(O);
    const cols = [C.NORM[iv.R], C.NORM[iv.U], C.NORM[iv.F]];
    const P = [1, -1, 1];
    const m = (i, j) => P[i] * cols[j][i] * P[j] + 0;
    const mat = `matrix3d(${m(0, 0)},${m(1, 0)},${m(2, 0)},0,${m(0, 1)},${m(1, 1)},${m(2, 1)},0,${m(0, 2)},${m(1, 2)},${m(2, 2)},0,0,0,0,1)`;
    if (instant) this.orient.style.transition = 'none';
    this.orient.style.transform = `${BASEVIEW} ${mat}`;
    if (instant) { void this.orient.offsetWidth; this.orient.style.transition = ''; }
  }
  highlight(face) {
    for (const s of this.stk) s.classList.remove('hl');
    if (!face) return;
    const n = C.NORM[face];
    C.STICKERS.forEach((st) => { if (st.pos[0] * n[0] + st.pos[1] * n[1] + st.pos[2] * n[2] === 1) this.stk[st.i].classList.add('hl'); });
  }
}
