'use strict';
/* Provides: diagram, caseDiagram
   Uses: util, cases */

/* ================= diagrams ================= */
const SVGNS = 'http://www.w3.org/2000/svg';
function diagram(state, set) {
  const v = C.llView(state);
  const pll = set === 'PLL';
  const col = (c) => (pll ? 'var(--s-' + c + ')' : c === 'U' ? 'var(--s-U)' : 'var(--s-off)');
  const parts = [];
  const cell = 21, g = 2.5, o = 17;
  const cx = (c) => o + c * (cell + g);
  parts.push('<rect x="13" y="13" width="74" height="74" rx="7" fill="var(--plastic)"/>');
  v.top.forEach((c, i) => { const r = Math.floor(i / 3), k = i % 3; parts.push(`<rect x="${cx(k)}" y="${cx(r)}" width="${cell}" height="${cell}" rx="3.5" fill="${col(c)}"/>`); });
  const side = (arr, pos) => arr.forEach((c, k) => {
    const fill = pll ? col(c) : c === 'U' ? 'var(--s-U)' : 'none';
    const st = pll || c === 'U' ? '' : ' stroke="var(--hair)" stroke-width="1.2"';
    let x, y, w, hh;
    if (pos === 'B') { x = cx(k); y = 3; w = cell; hh = 7; }
    if (pos === 'F') { x = cx(k); y = 90; w = cell; hh = 7; }
    if (pos === 'L') { x = 3; y = cx(k); w = 7; hh = cell; }
    if (pos === 'R') { x = 90; y = cx(k); w = 7; hh = cell; }
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="2.5" fill="${fill}"${st}/>`);
  });
  side(v.B, 'B'); side(v.F, 'F'); side(v.L, 'L'); side(v.R, 'R');
  if (pll) {
    const arrows = C.pllArrows(state);
    const seen = new Set();
    const ctr = (rc) => [cx(rc[1]) + cell / 2, cx(rc[0]) + cell / 2];
    arrows.forEach((a) => {
      const k1 = a.from.join() + '>' + a.to.join(), k2 = a.to.join() + '>' + a.from.join();
      if (seen.has(k2)) return;
      seen.add(k1);
      const both = arrows.some((b) => b.from.join() === a.to.join() && b.to.join() === a.from.join());
      const [x1, y1] = ctr(a.from), [x2, y2] = ctr(a.to);
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, sh = 6;
      const ax = x1 + ux * sh, ay = y1 + uy * sh, bx = x2 - ux * sh, by = y2 - uy * sh;
      parts.push(`<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="var(--plastic)" stroke-width="4.6" stroke-linecap="round"/>`);
      parts.push(`<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`);
      const head = (px, py, qx, qy) => {
        const hx = qx - px, hy = qy - py, l = Math.hypot(hx, hy), nx = hx / l, ny = hy / l, s = 5.5;
        const p1 = [qx - nx * s - ny * s * .7, qy - ny * s + nx * s * .7], p2 = [qx - nx * s + ny * s * .7, qy - ny * s - nx * s * .7];
        parts.push(`<path d="M${p1} L${qx},${qy} L${p2}" fill="none" stroke="var(--plastic)" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>`);
        parts.push(`<path d="M${p1} L${qx},${qy} L${p2}" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`);
      };
      head(ax, ay, bx, by);
      if (both) head(bx, by, ax, ay);
    });
  }
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 100 100');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = parts.join('');
  return s;
}
const caseDiagram = (id) => diagram(prep(id).state, BYID[id].set);
