'use strict';
/* Provides: RUN, World, centerMove, setWorldState, pathHome, Gan, macProvider, virtualMove, keyboard input
   Uses: util, store, cases, fx, ui (at runtime) */

// the running screen (lesson, training, timer…): receives cube moves through RUN.onMove
let RUN = null;

/* ================= world: cube state + inputs ================= */
const World = {
  state: SOLVED,
  anchor: { state: SOLVED, moves: [] }, // last LL-known state + moves since (blocks)
  cube3d: null,
};
function updateAnchor(m) {
  if (LLT[World.state]) World.anchor = { state: World.state, moves: [] };
  else if (World.anchor) { C.pushMove(World.anchor.moves, m); if (World.anchor.moves.length > 80) World.anchor = null; }
}
// moves (center frame) from current state to SOLVED, or null when unknown
function pathHome(st) {
  st = st || World.state;
  if (LLT[st]) return LLT[st].slice();
  if (World.anchor && st === World.state) return C.simplify(C.invertMoves(C.blocksToMoves(World.anchor.moves)).concat(LLT[World.anchor.state]));
  return null;
}
function centerMove(m, t) {
  World.state = C.applyFace(World.state, m.f, m.a);
  updateAnchor(m);
  World.cube3d.push(m, World.state);
  if (RUN && RUN.onMove) RUN.onMove(m, t || now());
}
function setWorldState(st, why) {
  World.state = st;
  World.anchor = LLT[st] ? { state: st, moves: [] } : null;
  World.cube3d.set(st);
  if (RUN && RUN.onSync) RUN.onSync(why);
}

// GAN — cube frame is white U / green F. Our frame is yellow U / green F (z2).
const GAN_MAP = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' };
const Z2 = (() => {
  const out = [];
  for (const s of C.STICKERS) {
    const p = [-s.pos[0], -s.pos[1], s.pos[2]], n = [-s.n[0], -s.n[1], s.n[2]];
    out[s.i] = C.STICKER_INDEX[p.join(',') + '|' + n.join(',')];
  }
  return out;
})();
function ganToState(fl) {
  if (!fl || fl.length !== 54) return null;
  let s = '';
  for (let j = 0; j < 54; j++) { const c = GAN_MAP[fl[Z2[j]]]; if (!c) return null; s += c; }
  for (const f of FACES) if (s.split(f).length - 1 !== 9) return null;
  if (!C.centersOk(s)) return null;
  return s;
}
const Gan = {
  conn: null, sub: null, name: '', battery: null, lastFacelets: 0,
  get ok() { return !!this.conn; },
  async connect() {
    if (!navigator.bluetooth) { openCubePanel('Web Bluetooth n\'est pas disponible dans ce navigateur ou dans cette fenêtre.'); return; }
    if (!window.GanBT) { toast('Module Bluetooth absent.'); return; }
    Snd.ensure();
    try {
      setPill('…');
      const conn = await window.GanBT.connectGanCube(macProvider);
      this.conn = conn;
      this.name = conn.deviceName || 'GAN';
      this.sub = conn.events$.subscribe((ev) => this.onEvent(ev));
      Store.d.macs[this.name] = conn.deviceMAC || Store.d.macs[this.name]; Store.save();
      setPill();
      toast('Cube connecté : ' + this.name);
      await this.cmd('REQUEST_HARDWARE');
      await this.cmd('REQUEST_FACELETS');
      await this.cmd('REQUEST_BATTERY');
      setTimeout(() => { if (this.conn && !this.lastFacelets) this.cmd('REQUEST_FACELETS'); }, 2500);
      closeModal();
    } catch (e) {
      this.conn = null; setPill();
      const msg = String(e && e.message || e);
      if (/cancel/i.test(msg) || (e && e.name === 'NotFoundError')) return;
      if (e && e.name === 'SecurityError') openCubePanel('Le navigateur bloque le Bluetooth dans cette fenêtre. Ouvre le fichier HTML directement dans Chrome ou Edge.');
      else openCubePanel('Connexion impossible : ' + msg);
    }
  },
  async cmd(type) { try { if (this.conn) await this.conn.sendCubeCommand({ type }); } catch (e) { /* ignore */ } },
  onEvent(ev) {
    if (ev.type === 'MOVE') {
      const f = GAN_MAP['URFDLB'[ev.face]];
      if (!f) return;
      centerMove({ f, a: ev.direction ? 3 : 1 }, now());
    } else if (ev.type === 'FACELETS') {
      this.lastFacelets = Date.now();
      const st = ganToState(ev.facelets);
      if (!st) { toast('État du cube illisible : vérifie l\'adresse MAC dans le panneau Cube.', 4000); return; }
      if (st !== World.state) setWorldState(st, 'sync');
    } else if (ev.type === 'GYRO') { const q = ev.quaternion; if (q) { this.q = [q.w, q.x, q.y, q.z]; this.qT = Date.now(); } }
    else if (ev.type === 'BATTERY') { this.battery = ev.batteryLevel; setPill(); }
    else if (ev.type === 'DISCONNECT') { this.conn = null; if (this.sub) this.sub.unsubscribe(); setPill(); toast('Cube déconnecté'); }
  },
  async reset() { await this.cmd('REQUEST_RESET'); setWorldState(SOLVED, 'reset'); setTimeout(() => this.cmd('REQUEST_FACELETS'), 400); },
  disconnect() { try { if (this.conn) this.conn.disconnect(); } catch (e) { /* ignore */ } this.conn = null; setPill(); },
};
function macProvider(device, isFallback) {
  const saved = Store.d.macs[device.name];
  if (!isFallback) return Promise.resolve(saved || null);
  return new Promise((resolve) => {
    const inp = h('input', { type: 'text', id: 'mac-in', placeholder: 'AB:12:CD:34:EF:56', value: saved || '', autocomplete: 'off', spellcheck: 'false' });
    const err = h('div', { class: 'msg bad' });
    const ok = () => {
      const v = inp.value.trim().toUpperCase().replace(/-/g, ':');
      if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(v)) { err.textContent = 'Format attendu : six paires séparées par « : ».'; return; }
      Store.d.macs[device.name] = v; Store.save(); closeModal(); resolve(v);
    };
    modal(h('div', null,
      h('h2', null, 'Adresse MAC du cube'),
      h('p', { class: 'muted' }, 'Chrome ne l\'a pas lue. Elle est visible dans l\'app GAN. Pour qu\'elle soit lue seule, active chrome://flags/#enable-experimental-web-platform-features.'),
      inp, err,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: ok }, 'Connecter'), h('button', { class: 'btn ghost', onclick: () => { closeModal(); resolve(null); } }, 'Annuler'))
    ), () => resolve(null));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
    setTimeout(() => inp.focus(), 50);
  });
}

// virtual input (keyboard / pad) in the user's current view frame
const SLICES = { M: [['R', 1], ['L', -1]], E: [['U', 1], ['D', -1]], S: [['F', -1], ['B', 1]] };
const WIDES = { r: 'L', l: 'R', u: 'D', d: 'U', f: 'B', b: 'F' };
function virtualMove(base, amt) {
  const O = World.cube3d.O;
  Snd.ensure();
  if ('URFDLB'.includes(base)) centerMove({ f: O[base], a: amt });
  else if (WIDES[base]) centerMove({ f: O[WIDES[base]], a: amt });
  else if (SLICES[base]) SLICES[base].forEach(([f, s]) => centerMove({ f: O[f], a: (s * amt + 8) % 4 }));
  setPill();
}
document.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && $('.scrim')) { closeModal(); return; }
  if ($('.scrim')) return;
  const k = e.key.toUpperCase();
  if ('URFDLBMES'.includes(k) && k.length === 1) { e.preventDefault(); virtualMove(k, e.shiftKey ? 3 : 1); return; }
  if (e.key === 'Enter' && RUN && RUN.onEnter) { e.preventDefault(); RUN.onEnter(); }
  if (e.key === ' ' && RUN && RUN.onSpace) { e.preventDefault(); RUN.onSpace(); }
});
