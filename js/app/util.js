'use strict';
/* Provides: C, A, SOLVED, FACES, $, h, now, fmtT, rand, reduced, uMove, nz, toast
   Uses: window.Cube, window.Algs */

const C = window.Cube, A = window.Algs;
const SOLVED = C.SOLVED;
const FACES = C.FACES;

/* ================= utils ================= */
const $ = (s, el) => (el || document).querySelector(s);
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(3)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
const now = () => performance.now();
function fmtT(ms) {
  if (ms == null || !isFinite(ms)) return '—';
  const s = ms / 1000;
  if (s < 60) return s.toFixed(2);
  const m = Math.floor(s / 60);
  return m + ':' + (s - m * 60).toFixed(2).padStart(5, '0');
}
const rand = (n) => Math.floor(Math.random() * n);
const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const uMove = (a) => ({ f: 'U', a: ((a % 4) + 4) % 4 });
const nz = (arr) => arr.filter((m) => m.a);
function toast(msg, ms) {
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), ms || 2600);
}
