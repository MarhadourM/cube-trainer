#!/usr/bin/env node
// Chooses the password of the dev preview (…/dev/). It is typed twice without being shown, and only its SHA-256 is
// written to js/dev-password.js (the salt must match DEV_LOCK_SALT in js/dev-lock.js). Then commit and push dev.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import readline from 'node:readline';

const SALT = 'cube-trainer-dev:';
const OUT = new URL('../js/dev-password.js', import.meta.url);

function askHidden(prompt) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(prompt)) process.stdout.write(prompt); };
    rl.question(prompt, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
  });
}

const a = await askHidden('Mot de passe de la préversion dev : ');
if (a.length < 6) { console.error('Au moins 6 caractères.'); process.exit(1); }
const b = await askHidden('Confirme le mot de passe : ');
if (a !== b) { console.error('Les deux saisies sont différentes, rien n\'a été changé.'); process.exit(1); }
const hash = createHash('sha256').update(SALT + a).digest('hex');
writeFileSync(OUT, `'use strict';
/* SHA-256 fingerprint of the dev preview password — written by tools/set-dev-password.mjs, never edit by hand.
   Empty = no password chosen yet (the preview stays closed). */
const DEV_PASSWORD_SHA256 = '${hash}';
`);
console.log('Mot de passe enregistré (seule son empreinte est dans js/dev-password.js).');
