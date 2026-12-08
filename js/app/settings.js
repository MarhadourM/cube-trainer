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
  const T = tpsSteps().slice();
  const msg = h('div', { class: 'msg' });
  const inputs = T.map((v, k) => h('input', { type: 'number', min: '0.5', max: '20', step: '0.5', value: String(v), id: 'tps-' + k }));
  const save = () => {
    const v = inputs.map((i) => parseFloat(i.value));
    if (v.some((x) => !(x > 0)) || v.some((x, k) => k && x <= v[k - 1])) { msg.className = 'msg bad'; msg.textContent = 'Chaque seuil doit être plus grand que le précédent.'; return; }
    Store.d.settings.tps = v; Store.save(); msg.className = 'msg ok'; msg.textContent = 'Enregistré';
  };
  inputs.forEach((i) => i.addEventListener('change', save));
  return h('details', { class: 'fold' },
    h('summary', null, 'Niveaux d\'exécution'),
    h('p', { class: 'muted small' }, 'Le niveau d\'un cas vient de sa vitesse d\'exécution en entraînement : mouvements par seconde (tps) sur les 5 derniers passages chronométrés sans aide. Il faut 3 passages pour être classé, et ' + MASTER_MIN + ' pour ' + LEVELS[5].name + '.'),
    h('div', { class: 'tps-grid' }, inputs.map((inp, k) => { const lab = h('label', { for: 'tps-' + k }, lvChip(k + 2), inp); return lab; })),
    msg,
    h('button', { class: 'btn small ghost', style: 'margin-top:8px', onclick: () => { delete Store.d.settings.tps; Store.save(); TPS_DEF.forEach((v, k) => (inputs[k].value = String(v))); msg.className = 'msg ok'; msg.textContent = 'Seuils par défaut'; } }, 'Seuils par défaut'));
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
    h('details', { class: 'fold' },
      h('summary', null, 'Sauvegarde'),
      ta, msg,
      h('div', { class: 'row' },
        h('button', { class: 'btn small', onclick: () => { ta.value = JSON.stringify(Store.d); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => (msg.textContent = 'Copié'), () => (msg.textContent = 'Sélectionné, copie-le')); } catch (e) { msg.textContent = 'Sélectionné, copie-le'; } } }, 'Exporter'),
        h('button', { class: 'btn small', onclick: () => { try { const d = JSON.parse(ta.value); if (!d || typeof d !== 'object' || !d.cases) throw 0; localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { msg.className = 'msg bad'; msg.textContent = 'Texte illisible'; return; } Store.load(); closeModal(); render(); } }, 'Importer'),
        h('button', { class: 'btn small ghost', onclick: () => (confirmBox.hidden = false) }, 'Tout effacer')),
      confirmBox)));
}
