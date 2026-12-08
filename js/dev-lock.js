'use strict';
/* Provides: devUnlock(then) — password screen of the dev preview (…/dev/)
   Uses: util (h), store (KEY), dev-password (DEV_PASSWORD_SHA256)

   Keeps casual visitors out of the preview, nothing more: the site and its code are public. Only the SHA-256 of the
   password is in the code (see tools/set-dev-password.mjs); a device that entered it once stays unlocked. */
const DEV_LOCK_SALT = 'cube-trainer-dev:';
async function sha256Hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function devUnlock(then) {
  const want = DEV_PASSWORD_SHA256;
  let saved = null;
  try { saved = localStorage.getItem(KEY + '-unlock'); } catch (e) { /* storage off */ }
  if (want && saved === want) { then(); return; }
  const inp = h('input', { type: 'password', id: 'dev-pw', autocomplete: 'current-password', placeholder: 'Mot de passe', 'aria-label': 'Mot de passe' });
  const msg = h('div', { class: 'msg bad', role: 'alert' });
  const go = async () => {
    const got = await sha256Hex(DEV_LOCK_SALT + inp.value);
    if (got !== want) { msg.textContent = 'Mot de passe incorrect'; inp.select(); return; }
    try { localStorage.setItem(KEY + '-unlock', got); } catch (e) { /* storage off */ }
    box.remove();
    then();
  };
  const box = h('div', { class: 'devlock' }, h('form', { class: 'devlock-card', onsubmit: (e) => { e.preventDefault(); go(); } },
    h('span', { class: 'dev-badge' }, 'DEV'),
    h('h2', null, 'Préversion privée'),
    h('p', { class: 'muted' }, want ? 'Entre le mot de passe pour accéder à la version en développement.' : 'Aucun mot de passe n\'est encore défini pour cette préversion.'),
    want ? inp : null, msg,
    want ? h('button', { class: 'btn primary', type: 'submit' }, 'Entrer') : null,
    h('a', { class: 'small muted', href: '../' }, 'Aller au site principal')));
  document.body.append(box);
  if (want) setTimeout(() => inp.focus(), 50);
}
