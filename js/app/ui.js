'use strict';
/* Provides: App, setPill, modal, closeModal, openCubePanel, moveTokens, chunkSteps, kc, Tape, say, tapeSay
   Uses: util, store, world, fx */

/* ================= header / status ================= */
const App = { mode: 'learn', cat: 'OLL' };
function setPill(txt) {
  const p = $('#cube-pill'); if (!p) return;
  p.classList.toggle('on', Gan.ok);
  $('.lbl', p).textContent = txt || (Gan.ok ? (Gan.battery != null ? Gan.battery + ' %' : 'GAN') : 'Connecter');
}

/* ================= modal ================= */
let modalClose = null;
function modal(content, onClose) {
  closeModal(true);
  const sc = h('div', { class: 'scrim', onclick: (e) => { if (e.target === sc) closeModal(); } },
    h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('button', { class: 'x', 'aria-label': 'Fermer', onclick: () => closeModal() }, '×'), content));
  document.body.append(sc);
  modalClose = onClose || null;
  return sc;
}
function closeModal(silent) {
  const sc = $('.scrim'); if (sc) sc.remove();
  const f = modalClose; modalClose = null;
  if (f && !silent) f();
}

function openCubePanel(errMsg) {
  const bt = !!navigator.bluetooth;
  const pad = h('div', { class: 'pad' });
  const keys = ['U', 'D', 'R', 'L', 'F', 'B', 'M', 'r'];
  keys.forEach((b) => pad.append(h('button', { onclick: () => virtualMove(b, 1) }, b)));
  keys.forEach((b) => pad.append(h('button', { onclick: () => virtualMove(b, 3) }, b + "'")));
  modal(h('div', null,
    h('h2', null, 'Cube'),
    errMsg ? h('p', { class: 'msg bad' }, errMsg) : null,
    Gan.ok
      ? h('div', null,
        h('p', null, Gan.name + (Gan.battery != null ? ' · batterie ' + Gan.battery + ' %' : '') + (Gan.qT ? ' · gyroscope actif' : ' · pas de gyroscope détecté')),
        h('div', { class: 'stack' },
          h('button', { class: 'btn primary', onclick: () => { Gan.reset(); closeModal(); toast('Cube recalé'); } }, 'Mon cube est résolu'),
          h('button', { class: 'btn', onclick: () => { Gan.cmd('REQUEST_FACELETS'); closeModal(); } }, 'Resynchroniser'),
          h('button', { class: 'btn ghost', onclick: () => { Gan.disconnect(); closeModal(); } }, 'Déconnecter')))
      : h('div', null,
        h('p', null, bt ? 'Tourne une face pour réveiller ton GAN, puis :' : 'Bluetooth indisponible ici. Ouvre le fichier dans Chrome ou Edge.'),
        h('div', { class: 'stack' },
          h('button', { class: 'btn primary', onclick: () => Gan.connect(), disabled: !bt }, 'Connecter le GAN'),
          h('button', { class: 'btn ghost', onclick: () => { setWorldState(SOLVED, 'reset'); closeModal(); } }, 'Réinitialiser le cube virtuel'))),
    h('details', { class: 'fold' },
      h('summary', null, 'Sans cube'),
      h('p', { class: 'muted' }, 'Clavier : U R F D L B M, Maj pour l\'inverse.'),
      pad)));
}

/* ================= tape (follows an alg on the cube) ================= */
function moveTokens(moves) { return moves.map((m) => ({ base: m.f, amt: m.a, group: 0, txt: C.fmt(m.f, m.a) })); }
function chunkSteps(steps) {
  const chunks = [];
  steps.forEach((st, i) => {
    const last = chunks[chunks.length - 1];
    const g = st.tok.part + ':' + st.tok.group;
    if (last && last.g === g) last.idx.push(i); else chunks.push({ g, idx: [i], auf: st.tok.auf, part: st.tok.part });
  });
  const out = [];
  for (const ch of chunks) {
    if (ch.idx.length > 7) { const n = Math.ceil(ch.idx.length / 4); const sz = Math.ceil(ch.idx.length / n); for (let k = 0; k < ch.idx.length; k += sz) out.push({ g: ch.g + k, idx: ch.idx.slice(k, k + sz), part: ch.part }); }
    else out.push(ch);
  }
  out.forEach((ch) => {
    const txt = ch.idx.map((i) => steps[i].tok.txt).join(' ');
    const tr = C.TRIGGERS.find((t) => t[0] === txt);
    ch.label = ch.auf ? 'AUF' : tr ? tr[1] : '';
  });
  return out;
}
const FACE_OF_TOKEN = { r: 'L', l: 'R', u: 'D', d: 'U', f: 'B', b: 'F', M: 'L', E: 'D', S: 'F' };
function tokenColorFace(st) {
  const b = st.tok.base;
  if ('URFDLB'.includes(b)) return st.Obefore[b];
  if (b === 'r' || b === 'l' || b === 'u' || b === 'd' || b === 'f' || b === 'b') return st.Obefore[b.toUpperCase()];
  if (FACE_OF_TOKEN[b]) return st.Obefore[FACE_OF_TOKEN[b]];
  return null;
}
function kc(txt, face, extra) {
  const el = h('span', { class: 'kc ' + (extra || '') }, txt);
  if (face) { const sw = h('i', { class: 'sw' }); sw.style.setProperty('--c', 'var(--s-' + face + ')'); el.append(sw); }
  return el;
}

class Tape {
  // o: {steps, start, mask, host, onDone, onUpdate, kind, labels:{part:index->label}}
  constructor(o) {
    this.o = o;
    this.tr = new C.Tracker(o.steps, o.start);
    this.revealed = new Set();
    this.hints = 0; this.errors = 0; this.status = 'ok';
    this.t0 = now(); this.lastMove = now(); this.moves = 0;
    this.build();
    this.update(true);
  }
  build() {
    const host = this.o.host; host.innerHTML = '';
    this.kcs = []; this.chunkOf = [];
    this.chunks = chunkSteps(this.o.steps);
    const tape = h('div', { class: 'tape' });
    let lastPart = null;
    this.chunks.forEach((ch, ci) => {
      if (this.o.partLabels && ch.part !== lastPart && this.o.partLabels[ch.part]) {
        tape.append(h('div', { class: 'chunk', style: 'flex-basis:100%' }, h('div', { class: 'part' }, this.o.partLabels[ch.part])));
      }
      lastPart = ch.part;
      const keys = h('div', { class: 'keys' });
      ch.idx.forEach((i) => {
        const st = this.o.steps[i];
        const el = kc(st.tok.txt, st.moves.length ? tokenColorFace(st) : null, st.moves.length ? '' : 'rot');
        this.kcs[i] = el; keys.append(el);
      });
      ch.ci = ci;
      ch.el = h('div', { class: 'chunk' }, keys, h('div', { class: 'tag' + (ch.label ? ' named' : '') }, ch.label || '\u00a0'));
      ch.idx.forEach((i) => (this.chunkOf[i] = ch));
      tape.append(ch.el);
    });
    this.tapeEl = tape;
    this.fixEl = h('div', { class: 'fix', hidden: true, role: 'alert' });
    host.append(tape);
    this.maskSet = new Set();
    const m = this.o.mask || 0;
    this.chunks.forEach((ch, ci) => { if (m === 2 || (m === 1 && ci % 2 === 1)) ch.idx.forEach((i) => this.maskSet.add(i)); });
  }
  masked(i) { return this.maskSet.has(i) && !this.revealed.has(i) && i >= this.tr.k; }
  cur() { return this.tr.k; }
  feed(m, state) {
    const prevK = this.tr.k;
    this.moves++; this.lastMove = now();
    const st = this.tr.feed(m, state);
    this.status = st;
    if (st === 'error' && this.tr.lastStatus === 'error') {
      // reveal the expected token once; counts as a hint when hidden
      const k = this.tr.k;
      if (this.maskSet.has(k) && !this.revealed.has(k)) { this.revealed.add(k); this.hints++; }
    }
    if (st === 'error' && this._lastErrK !== this.tr.k + ':' + this.tr.errors) { this.errors++; this._lastErrK = this.tr.k + ':' + this.tr.errors; Snd.bad(); this.shake(); }
    else if (st === 'advance' || st === 'done') Snd.step();
    else if (st === 'recovered') Snd.good();
    else if (st === 'partial') Snd.tick();
    for (let i = prevK; i < this.tr.k; i++) if (this.kcs[i]) { this.kcs[i].classList.remove('pop'); void this.kcs[i].offsetWidth; this.kcs[i].classList.add('pop'); }
    this.rotNote = null;
    for (let i = prevK; i < this.tr.k; i++) if (!this.o.steps[i].moves.length) this.rotNote = this.o.steps[i].tok.txt;
    this.update();
    if (st === 'done') { this.cleanup(); this.o.onDone && this.o.onDone(this); }
    return st;
  }
  shake() { const t = $('.table'); if (t) { t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); } }
  hint() { const k = this.tr.k; if (!this.revealed.has(k) && this.maskSet.has(k)) { this.revealed.add(k); this.hints++; } this.update(); }
  update(first) {
    const k = this.tr.k;
    this.kcs.forEach((el, i) => {
      el.classList.toggle('done', i < k);
      el.classList.toggle('cur', i === k && !this.tr.done);
      el.classList.toggle('half', i === k && this.status === 'partial');
      el.classList.toggle('masked', this.masked(i));
      el.classList.toggle('wrong', i === k && this.status === 'error');
    });
    // correction shown right under the current step's row
    if (this.status === 'error' && !this.tr.done) {
      this.fixEl.innerHTML = '';
      this.fixEl.append(h('span', null, 'Annule d\'abord'), h('span', { class: 'moves' }, this.undoKeys()));
      if (this.fixEl.parentNode) this.fixEl.remove();
      const ch = this.chunkOf[k];
      let anchor = ch ? ch.el : this.tapeEl.lastElementChild;
      if (anchor) {
        const top = anchor.offsetTop;
        let n = anchor.nextElementSibling;
        while (n && n.offsetTop === top) { anchor = n; n = n.nextElementSibling; }
        this.tapeEl.insertBefore(this.fixEl, anchor.nextElementSibling);
      } else this.tapeEl.append(this.fixEl);
      this.fixEl.hidden = false;
    } else if (this.fixEl) this.fixEl.hidden = true;
    const O = this.tr.currentO();
    World.cube3d.setO(O);
    // highlight
    let hlFace = null;
    if (this.status === 'error') { const u = this.tr.undoMoves(); hlFace = u.length ? u[0].f : null; }
    else if (!this.tr.done && !this.masked(k)) { const st = this.o.steps[k]; if (st && st.moves.length) hlFace = (this.status === 'partial' ? (this.remainingPartial() || st.moves)[0] : st.moves[0]).f; }
    World.cube3d.highlight(hlFace);
    this.o.onUpdate && this.o.onUpdate(this);
  }
  remainingPartial() {
    // for a partially done token, what is left (center moves)
    const nb = this.tr.dev[0]; const st = this.o.steps[this.tr.k];
    if (!nb || !st) return null;
    const left = [];
    st.moves.forEach((m) => { const have = nb.amts[m.f] || 0; const rem = (m.a - have + 4) % 4; if (rem) left.push({ f: m.f, a: rem }); });
    return left.length ? left : null;
  }
  userFace(f) { return C.invO(this.tr.currentO())[f]; }
  undoKeys() { return this.tr.undoMoves().map((m) => kc(C.fmt(this.userFace(m.f), m.a), m.f, 'inv')); }
  nextKey() {
    const k = this.tr.k; const st = this.o.steps[k];
    if (!st) return null;
    if (this.masked(k)) return kc('?', null, 'masked cur');
    if (this.status === 'partial') {
      const rem = this.remainingPartial();
      if (rem) return h('span', { class: 'moves' }, rem.map((m) => kc(C.fmt(this.userFace(m.f), m.a), m.f, 'cur')));
    }
    return kc(st.tok.txt, st.moves.length ? tokenColorFace(st) : null, 'cur');
  }
  cleanup() { World.cube3d.highlight(null); }
}


/* ================= say (one instruction line) ================= */
function say(kind, ...content) {
  const el = $('#say'); if (!el) return;
  el.className = 'say' + (kind ? ' ' + kind : '');
  el.innerHTML = '';
  el.append(...content.filter(Boolean));
}
function tapeSay(tape) {
  const tr = tape.tr;
  if (tr.done) return;
  if (tape.status === 'error') {
    say('bad', h('span', null, 'Mauvais mouvement'), h('span', { class: 'muted', style: 'color:inherit;opacity:.85' }, 'corrige juste en dessous'));
    return;
  }
  const nk = tape.nextKey();
  say(tape.status === 'recovered' ? 'good' : '',
    tape.rotNote ? h('span', null, 'Tourne le cube (' + tape.rotNote + ')') : null,
    nk,
    tape.masked(tr.k) ? h('span', { class: 'muted' }, 'Espace : indice') : null);
}
