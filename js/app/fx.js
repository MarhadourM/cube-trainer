'use strict';
/* Provides: Snd, confetti
   Uses: util, store */

/* ================= sound ================= */
const Snd = {
  ctx: null,
  get on() { return Store.d.settings.sound; },
  ensure() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return this.ctx; },
  tone(f, d, type, vol, delay) {
    if (!this.on) return;
    const ctx = this.ensure(); if (!ctx) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .05, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + d + .02);
  },
  tick() { this.tone(1320, .05, 'triangle', .03); },
  step() { this.tone(880, .07, 'sine', .045); },
  bad() { this.tone(180, .16, 'square', .035); this.tone(140, .2, 'square', .03, .09); },
  good() { this.tone(660, .08, 'sine', .05); this.tone(990, .12, 'sine', .05, .07); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .22, 'triangle', .05, i * .08)); },
  go() { this.tone(740, .1, 'square', .03); },
};

/* ================= confetti ================= */
function confetti(n) {
  if (reduced()) return;
  const cv = $('#fx'); const ctx = cv.getContext('2d');
  const W = (cv.width = innerWidth * devicePixelRatio), H = (cv.height = innerHeight * devicePixelRatio);
  const cols = ['#FFD21F', '#0FA05A', '#FF6B12', '#D8262E', '#1A55CC', '#F7F7F2'];
  const ps = [];
  for (let i = 0; i < (n || 90); i++) ps.push({ x: W / 2 + (Math.random() - .5) * W * .3, y: H * .45, vx: (Math.random() - .5) * 26 * devicePixelRatio, vy: (-Math.random() * 24 - 8) * devicePixelRatio, s: (6 + Math.random() * 8) * devicePixelRatio, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % 6] });
  const t0 = now();
  (function frame() {
    const t = now() - t0;
    ctx.clearRect(0, 0, W, H);
    ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += 1.1 * devicePixelRatio; p.vx *= .985; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - t / 1700); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-p.s / 2, -p.s / 2, p.s, p.s, p.s * .2) : ctx.rect(-p.s / 2, -p.s / 2, p.s, p.s); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore(); });
    if (t < 1700) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
  })();
}
