'use strict';
/* Provides: BIND_DEFS, binds, normKey, keyName, bindsPanel, levelsPanel, openSettings
   Uses: util, store, levels, ui, router (render) */

/* ---- keyboard shortcuts of the reconstruction (editable in Réglages) ---- */
const BIND_DEFS = [
  ['play', 'Lecture / pause', ' '], ['prev', 'Mouvement précédent', 'ArrowLeft'], ['next', 'Mouvement suivant', 'ArrowRight'],
  ['start', 'Début', 'Home'], ['end', 'Fin', 'End'],
  ['y', 'Rotation y', 'd'], ["y'", "Rotation y'", 'q'], ['x', 'Rotation x', 'z'], ["x'", "Rotation x'", 's'],
  ['z', 'Rotation z', 'e'], ["z'", "Rotation z'", 'a'], ['reset', 'Recentrer', 'c'],
];
const binds = () => Object.assign(Object.fromEntries(BIND_DEFS.map((b) => [b[0], b[2]])), Store.d.settings.binds || {});
const normKey = (k) => (k.length === 1 ? k.toLowerCase() : k);
const KEYNAME = { ' ': 'Espace', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Home: 'Début', End: 'Fin', PageUp: 'Pg ↑', PageDown: 'Pg ↓', Enter: 'Entrée', Backspace: 'Retour', Delete: 'Suppr', Tab: 'Tab' };
const keyName = (k) => (!k ? '—' : KEYNAME[k] || (k.length === 1 ? k.toUpperCase() : k));
function bindsPanel() {
  const box = h('div', { class: 'binds' });
  let listen = null;
  const stopListen = () => { if (listen) document.removeEventListener('keydown', listen, true); listen = null; };
  const draw = () => {
    box.innerHTML = '';
    const b = binds();
    BIND_DEFS.forEach(([id, label]) => {
      const btn = h('button', { class: 'kc bind-key', onclick: () => {
        stopListen(); draw();
        const me = box.querySelector('[data-bind="' + id + '"]');
        me.textContent = '…'; me.classList.add('cur');
        listen = (e) => {
          e.preventDefault(); e.stopPropagation();
          if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
          stopListen();
          if (e.key !== 'Escape') {
            const k = normKey(e.key), cur = binds(), other = Object.keys(cur).find((a) => a !== id && cur[a] === k);
            if (other) cur[other] = cur[id]; // the key was used elsewhere: the two actions swap their keys
            cur[id] = k; Store.d.settings.binds = cur; Store.save();
          }
          draw();
        };
        document.addEventListener('keydown', listen, true);
      } }, keyName(b[id]));
      btn.dataset.bind = id;
      box.append(h('div', { class: 'bind' }, h('span', null, label), btn));
    });
  };
  draw();
  return h('details', { class: 'fold' },
    h('summary', null, 'Raccourcis de la reconstruction'),
    h('p', { class: 'muted small' }, 'Clique sur une touche puis appuie sur la nouvelle. Échap pour annuler.'),
    box,
    h('button', { class: 'btn small ghost', style: 'margin-top:10px', onclick: () => { stopListen(); delete Store.d.settings.binds; Store.save(); draw(); } }, 'Touches par défaut'));
}
function levelsPanel() {
  const C0 = crit();
  const msg = h('div', { class: 'msg' });
  const KEYS = [['tps', 'tps ≥', '0.5'], ['rec', 'reco. ≤ s', '0.1'], ['dev', 'écart ≤ %', '1']];
  const inputs = C0.map((row, k) => KEYS.map(([key, , step]) => h('input', { type: 'number', min: '0', step, value: row[key] == null ? '' : String(row[key]), placeholder: '—', 'aria-label': LEVELS[k + 2].name + ' ' + key })));
  const fill = (rows) => rows.forEach((row, k) => KEYS.forEach(([key], j) => (inputs[k][j].value = row[key] == null ? '' : String(row[key]))));
  const save = () => {
    const rows = inputs.map((r) => { const o = {}; KEYS.forEach(([key], j) => { const v = r[j].value.trim(); o[key] = v === '' ? null : parseFloat(v); }); return o; });
    if (rows.some((o) => !(o.tps > 0) || [o.rec, o.dev].some((v) => v != null && !(v > 0))) || rows.some((o, k) => k && o.tps <= rows[k - 1].tps)) {
      msg.className = 'msg bad'; msg.textContent = 'Valeurs positives, et un tps plus élevé à chaque niveau (case vide = pas d\'exigence).'; return;
    }
    Store.d.settings.crit = rows; Store.save(); msg.className = 'msg ok'; msg.textContent = 'Enregistré';
  };
  inputs.flat().forEach((i) => i.addEventListener('change', save));
  return h('details', { class: 'fold' },
    h('summary', null, 'Niveaux d\'exécution'),
    h('p', { class: 'muted small' }, 'Calculés en entraînement sur les ' + WINDOW + ' dernières répétitions chronométrées sans aide : vitesse (tps), reconnaissance (temps avant le premier mouvement) et régularité (écart moyen à la moyenne). Un cas est appris à partir de ' + LEVELS[APPRIS].name + '. Il faut ' + MIN_RUNS + ' répétitions pour être classé et ' + MASTER_MIN + ' pour ' + LEVELS[5].name + '. Case vide : pas d\'exigence.'),
    h('div', { class: 'crit-grid' }, h('span'), KEYS.map(([, label]) => h('span', { class: 'muted small' }, label)),
      inputs.map((row, k) => [lvChip(k + 2), row])),
    msg,
    h('button', { class: 'btn small ghost', style: 'margin-top:8px', onclick: () => { delete Store.d.settings.crit; delete Store.d.settings.tps; Store.save(); fill(CRIT_DEF); msg.className = 'msg ok'; msg.textContent = 'Seuils par défaut'; } }, 'Seuils par défaut'));
}
function openSettings() {
  const s = Store.d.settings;
  const ta = h('textarea', { id: 'backup', spellcheck: 'false' });
  const msg = h('div', { class: 'msg' });
  const confirmBox = h('div', { class: 'row', hidden: true },
    h('button', { class: 'btn small danger', onclick: () => { Store.d.cases = {}; Store.d.history = []; Store.d.solves = []; Store.save(); closeModal(); render(); } }, 'Confirmer'),
    h('button', { class: 'btn small ghost', onclick: () => (confirmBox.hidden = true) }, 'Annuler'));
  const chk = (id, label, val, on) => h('label', { class: 'check' }, h('input', { type: 'checkbox', id, checked: val, onchange: (e) => on(e.target.checked) }), label);
  modal(h('div', null,
    h('h2', null, 'Réglages'),
    chk('set-sound', 'Sons', s.sound, (v) => { s.sound = v; Store.save(); }),
    levelsPanel(),
    bindsPanel(),
    IS_DEV ? demoPanel() : null,
    h('details', { class: 'fold' },
      h('summary', null, 'Sauvegarde'),
      ta, msg,
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: () => { ta.value = JSON.stringify(Store.d); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => (msg.textContent = 'Copié'), () => (msg.textContent = 'Sélectionné, copie-le')); } catch (e) { msg.textContent = 'Sélectionné, copie-le'; } } }, 'Exporter'),
        h('button', { class: 'btn small', onclick: () => { try { const d = JSON.parse(ta.value); if (!d || typeof d !== 'object' || !d.cases) throw 0; localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { msg.className = 'msg bad'; msg.textContent = 'Texte illisible'; return; } Store.load(); closeModal(); render(); } }, 'Importer'),
        h('button', { class: 'btn small ghost', onclick: () => (confirmBox.hidden = false) }, 'Tout effacer')),
      confirmBox)));
}
