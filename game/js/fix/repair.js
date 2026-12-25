// What the eight small repairs share (round 8): how a round turns into fixed, fixed for now or still broken, one message at a time in the strip under
// the title, and small pictures made from letters. The games themselves are burner, tv, shower, faucet, plunger, fridge, foam and stickdoor.
import { clamp, dice, ease, INK, Snd, buzz, Bits, text, wrap, box, hud, spr, face, lasts } from './frame.js';

// how it went. A good round is fixed. A so-so one is fixed, but it may be back. A bad one is still broken. Kip: R.fix on the result says which
// at a disaster (level 2) it takes an A to stay fixed, a B is only fixed for now (Rook, 2026-12-22: doing it yourself is never a sure thing). 68 and 45 are frame.js DROP
export const outcome = (q, level = 0) => q >= (level > 1 ? 68 : 45) ? 'fixed' : q >= 25 ? 'soon' : 'broken';
const SAYS = { fixed: 'Fixed', soon: 'Fixed for now', broken: 'Still broken' };
export const done = (q, level, what, rows, mistakes, more) => { q = Math.round(clamp(q, 0, 100)); const fix = outcome(q, level); return Object.assign({ q, fix, mistakes, rows: [[what, SAYS[fix]], ...rows] }, more); };
export const BEST = level => level > 1 ? 'This bad, it takes an A to stay fixed. Anything less can come back.' : 'A good job stays fixed. A so-so one can come back.';

// small pictures from rows of letters. '.' is nothing
export function art(rows, pal) { const w = Math.max(...rows.map(r => r.length)), c = document.createElement('canvas'); c.width = w; c.height = rows.length; const x = c.getContext('2d'); rows.forEach((r, j) => [...r].forEach((k, i) => { if (pal[k]) { x.fillStyle = pal[k]; x.fillRect(i, j, 1, 1); } })); return c; }
export const put = (c, a, x, y, flip) => { x = Math.round(x); y = Math.round(y); if (!flip) return c.drawImage(a, x, y); c.save(); c.translate(x + a.width, y); c.scale(-1, 1); c.drawImage(a, 0, 0); c.restore(); };
// something drawn once and kept: key says when it has to be drawn again
export class Keep { constructor() { this.k = null; } draw(c, key, w, h, f, x = 0, y = 0) { if (this.k !== key) { this.k = key; const q = this.c = document.createElement('canvas'); q.width = Math.ceil(w); q.height = Math.ceil(h); const d = q.getContext('2d'); d.imageSmoothingEnabled = false; f(d); } c.drawImage(this.c, Math.round(x), Math.round(y)); } }

export const STRIP = 20;      // the strip under the title, in art pixels: somebody talking, or a short hint, never both
export class Job {
  constructor(sim, F, parts = 3) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.bits = new Bits(F.rm, true); this.t = 0; this.shake = 0; this.idle = 0; this.hold = null; this.pops = []; this.talk = null; this.parts = parts; this.outro = 2.2; this.keep = new Keep();
    this.words = F.o.words || {}; this.who = F.o.who || null; this.face = this.who ? face(F.o.sprite || (this.who === 'dez' ? 'bailey_dez' : this.who)) : null; this.said = 0;
  }
  // ---------------------------------------------------------------- somebody talking. One at a time: a new one waits unless it matters more
  tell(key, o = {}) { if (this.talk && !o.now && this.t < this.talk.end) return false; const s = this.words.say && this.words.say(key, o.vars); if (!s) return false; this.talk = { s, key, t0: this.t, end: this.t + Math.max(o.stay || 0, lasts(s)) }; this.said = this.t; return true; }
  talking() { return this.talk && this.t < this.talk.end; }
  pop(s, x, y, c = '#ffe9a0', d = 1.1) { this.pops = [{ t: 0, d, s, x, y, c }]; }
  drain() { const E = this.sim.ev; this.sim.ev = []; for (const e of E) this.hear(e); }
  tick(dt) { this.t += dt; this.idle = this.hold ? 0 : this.idle + dt; if (this.shake > 0) this.shake -= dt; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt); }
  jolt(k = 1) { return this.shake > 0 && !this.rm ? [Math.round(Math.sin(this.t * 95) * this.shake * 7 * k), Math.round(Math.cos(this.t * 80) * this.shake * 4 * k)] : [0, 0]; }
  // ---------------------------------------------------------------- pictures
  strip(c, hint) {
    const G = this.G, y = G.top + 17; c.fillStyle = '#2c3266'; c.fillRect(0, y, G.AW, STRIP); c.fillStyle = '#1b2050'; c.fillRect(0, y + STRIP - 1, G.AW, 1);
    if (this.talking() && !this.noStripTalk) {
      const q = this.talk, x = this.face ? 19 : 2, w = G.AW - x - 2, L = wrap(c, q.s, w - 8, 7.111); if (this.face) { c.fillStyle = INK; c.fillRect(1, y + 1, 18, 18); c.fillStyle = '#bfe0f2'; c.fillRect(2, y + 2, 16, 16); c.drawImage(this.face, 2, y + 2); }
      c.fillStyle = '#fff'; c.fillRect(x + 2, y + 1, w - 2, STRIP - 3); c.fillRect(x, y + 8, 2, 3); L.slice(0, 2).forEach((l, i) => text(c, l, x + 5, y + (L.length > 1 ? 8 : 12) + i * 7.6, { px: 7.111 })); return;
    }
    if (!hint) return; const L = wrap(c, hint, G.AW - 8, 7.111); L.slice(0, 2).forEach((l, i) => text(c, l, G.AW / 2, y + (L.length > 1 ? 8 : 12.4) + i * 7.8, { px: 7.111, align: 'center', color: '#dfe5ff' }));
  }
  front(c, title, n, hint) {
    this.bits.draw(c); for (const p of this.pops) { const k = p.t / p.d, z = this.rm ? 1 : k < .2 ? ease.back(k / .2) : 1, w = (c.font = '10.667px "KP", monospace', c.measureText(p.s).width / 2 + 3); c.save(); c.translate(clamp(p.x, w, this.G.AW - w), p.y - (this.rm ? 0 : Math.round(ease.out(k) * 7))); c.scale(z, z); c.globalAlpha = clamp((1 - k) * 4, 0, 1); text(c, p.s, 0, 0, { px: 10.667, align: 'center', color: p.c, edge: INK }); c.restore(); }
    this.strip(c, hint); hud(c, this.F, title, n, this.parts);
  }
  button(c, s, x, y, w, h, o = {}) { const p = o.off ? 0 : this.rm ? 0 : Math.round(Math.max(0, Math.sin(this.t * 5)) * 1.2) * (o.beat ? 1 : 0), f = o.off ? ['#8a8794', '#a5a2ae', '#5a5766'] : ['#4fb35a', '#8ad88a', '#1f5a2c']; box(c, x, y - p, w, h, f[0]); c.fillStyle = f[1]; c.fillRect(x + 1, y + 1 - p, w - 2, 2); text(c, s, x + w / 2, y + h / 2 + 3.6 - p, { px: o.px || 8.9, align: 'center', color: '#fff', edge: f[2] }); }
}
export { clamp, dice, ease, INK, Snd, buzz, text, wrap, box, spr };
