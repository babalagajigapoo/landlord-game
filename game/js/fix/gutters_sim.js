// Gutters, the game itself with no pictures. A hose runs into a gutter that hangs on hooks. Water goes downhill and stays where it's low, so every hook has to be a bit lower than the one before it, all the way to the pipe.
// Lengths are art pixels. h is how low something hangs: 0 is the top of a hook's reach, REACH the bottom. More h is lower down.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('gutters', 'assets/fix/gutters');
export const REACH = 24, DEEP = 12, CELL = 2, DAM = 9, OUT = REACH + 2, FLAT = .6;
// slip: how far a hook drops after you let go. bubble: a level on every piece
export const HAND = [{ slip: 2 }, { slip: 0 }, { slip: 0, bubble: 1 }];
// The two gutters of a round, the front of the house and then the back. n: hooks. rust: hooks that won't move, so the others have to fit in between. mid: how often the pipe is in the middle with a hose at both ends. clump: how often leaves are in the way
const FIRST = [{ n: 3 }, { n: 4, soft: 1 }], LEVELS = [[{ n: 4 }, { n: 5, rust: 1 }], [{ n: 5, rust: 1 }, { n: 5, rust: 1, clump: 1 }], [{ n: 5, rust: 1, mid: .6, clump: .5 }, { n: 5, rust: 2, clump: 1 }]];
const GAP = 3;

export class Sim {
  constructor(o) {
    this.r = dice(o.seed); const first = this.first = !!o.first; this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.L = first ? FIRST : LEVELS[this.level]; this.kit = o.kit; this.hand = HAND[o.kit]; this.t = 0; this.ev = []; this.over = false; this.wide = 106; this.sides = this.L.length; this.spilt = this.moves = 0; this.done = []; this.act = null; this.build(0);
  }
  // hang the next one
  build(k) {
    const r = this.r, first = this.first, L = this.L[k]; this.side = k; this.phase = 'work'; this.st = 0; this.mid = r() < (L.mid || 0); const n = this.mid ? 4 : L.n; this.px = this.mid ? this.wide / 2 : this.wide - 7;      // where the pipe is
    const a = 9, e = this.wide - 9; this.H = Array.from({ length: n }, (_, i) => ({ i, x: this.mid ? (i < 2 ? [a, a + 25][i] : [e - 25, e][i - 2]) : a + (this.px - 15 - a) * i / (n - 1), h: 0, slip: 0, good: 0 })); this.clump = null;
    // one way it can hang right (good), then the hooks that aren't rusted get knocked about
    const G = m => { for (;;) { const A = Array.from({ length: m }, () => r.span(1, REACH - 1)).sort((p, q) => p - q); if (A.every((v, i) => !i || v - A[i - 1] >= GAP)) return A; } }, side = k => this.pieces().some(p => !p.ok && (p.a.x < this.px) === k);
    for (let t = 0; t < 6000; t++) { if (this.mid) { const A = G(2), B = G(2); this.H.forEach((q, i) => { q.good = i < 2 ? A[i] : B[3 - i]; }); } else G(n).forEach((g, i) => { this.H[i].good = g; }); const R = r.mix(this.H.map((_, i) => i)).slice(0, this.mid ? 1 : L.rust || 0); this.H.forEach((q, i) => { q.rust = R.includes(i); q.h = q.rust ? q.good : r.span(1, REACH - 1); });
      if (first && !k) { [3, 20, 11].forEach((h, i) => { this.H[i].h = h; }); [3, 7, 11].forEach((h, i) => { this.H[i].good = h; }); break; } const bad = this.pieces().filter(p => !p.ok).length, w = this.worst(); if (L.soft ? bad === 1 && w > 6 && w < 11 : bad >= (L.n > 4 ? 2 : 1) && w > (L.n > 4 ? 13 : 11) && w < 20 && (!this.mid || (side(true) && side(false)))) break; }
    this.N = this.wide / CELL; this.d = new Float32Array(this.N); this.q = new Float32Array(this.N + 1); this.f = new Float32Array(this.N); this.pc = [Math.floor((this.px - 5) / CELL), Math.floor((this.px + 5) / CELL)];
    if (r() < (L.clump || 0)) { const P = this.pieces().filter(p => Math.abs(p.b.x - p.a.x) > 18), p = r.pick(P.length ? P : this.pieces()); this.clump = { x: Math.round((p.a.x + p.b.x) / 2), on: true }; }
    this.floors(); const T = this.traps(); for (let i = 0; i < this.N; i++) this.d[i] = Math.min(T[i], DEEP) * .25;      // it rained last week
    // the tomato grows in the middle of a piece the leaves aren't in
    const S = this.pieces().map(p => (p.a.x + p.b.x) / 2).filter(x => Math.abs(x - this.px) > 14 && (!this.clump || Math.abs(x - this.clump.x) > 8)); this.tomato = !first && k === this.tom() && S.length ? r.pick(S) : null;
    this.rate = first ? 24 : 30 + this.level * 2; this.hose = 1; this.gone = this.out = this.pour = this.still = this.brim = 0; this.sx = null; this.dripping = this.pouring = 0;
  }
  tom() { return this.ts == null ? (this.ts = this.r() < .8 ? this.r.int(0, 1) : 9) : this.ts; }      // which of the two it's in, if it's there
  say(...e) { this.ev.push(e); }
  // the pieces of gutter, each from its far end (a) to the end that's nearer the pipe (b). ok: no water stays in it
  pieces() { const P = { x: this.px, h: OUT, pipe: 1 }, L = this.H.filter(q => q.x < this.px).sort((a, b) => a.x - b.x), R = this.H.filter(q => q.x > this.px).sort((a, b) => b.x - a.x), out = []; for (const S of [L, R]) S.forEach((q, i) => { const b = S[i + 1] || P; out.push({ a: q, b, ok: true }); }); for (const S of [out.filter(p => p.a.x < this.px), out.filter(p => p.a.x > this.px)]) { let m = OUT; for (const p of S.reverse()) { p.ok = p.a.h - m <= FLAT; m = Math.min(m, p.a.h); } } return out; }
  bare(x) { const A = [...this.H, { x: this.px, h: OUT }].sort((a, b) => a.x - b.x); if (x <= A[0].x) return A[0].h; for (let i = 1; i < A.length; i++) if (x <= A[i].x) return A[i - 1].h + (A[i].h - A[i - 1].h) * (x - A[i - 1].x) / (A[i].x - A[i - 1].x); return A[A.length - 1].h; }
  dam(x) { return this.clump && this.clump.on && Math.abs(x - this.clump.x) < 5 ? DAM : 0; }
  // how low the floor of the gutter is, leaves and all
  floors() { for (let i = 0; i < this.N; i++) { const x = (i + .5) * CELL; this.f[i] = this.bare(x) - this.dam(x); } }
  // how deep the water would stand everywhere once it stops moving
  traps() { const T = new Float32Array(this.N), [a, b] = this.pc; let m = OUT; for (let i = a; i >= 0; i--) { m = Math.min(m, this.f[i]); T[i] = Math.max(0, this.f[i] - m); } m = OUT; for (let i = b; i < this.N; i++) { m = Math.min(m, this.f[i]); T[i] = Math.max(0, this.f[i] - m); } return T; }
  worst() { let w = 0; for (const k of [true, false]) { let m = OUT; for (const p of this.pieces().filter(p => (p.a.x < this.px) === k).reverse()) { w = Math.max(w, p.a.h - m); m = Math.min(m, p.a.h); } } return w; }
  sags() { const T = this.traps(), out = []; let c = null; for (let i = 0; i < this.N; i++) { if (T[i] > FLAT) { if (!c) out.push(c = { x: 0, d: 0 }); if (T[i] > c.d) { c.d = T[i]; c.x = (i + .5) * CELL; } } else c = null; } return out; }
  clear() { return !this.sags().length; }
  // ---------------------------------------------------------------- a hook in your hand. It goes where your thumb goes, from where it was
  grab(q) { if (q.rust) { this.say('rust', q.i); return false; } this.act = q; q.slip = 0; this.still = 0; q.from = q.h; return true; }
  pull(q, d) { if (this.phase !== 'work' || this.over || this.act !== q) return; const a = q.h; q.h = clamp(q.h + d, 0, REACH); if (q.h !== a) { this.floors(); if ((q.h === 0 || q.h === REACH) && !q.stop) { q.stop = 1; this.say('stop', q.i); } else if (q.h > .5 && q.h < REACH - .5) q.stop = 0; } }
  let() { const q = this.act; this.act = null; if (!q) return; if (Math.abs(q.h - q.from) > .25) { this.moves++; q.slip = Math.min(this.hand.slip, REACH - q.h); this.say('set', q.i, q.slip); } this.still = 0; }
  scoop() { if (this.clump && this.clump.on) { this.clump.on = false; this.floors(); this.still = 0; this.say('scoop'); } }
  finish() { if (this.phase !== 'work') return; for (const q of this.H) { q.h = clamp(q.h + q.slip, 0, REACH); q.slip = 0; } this.floors(); this.phase = 'end'; this.hose = 0; this.et = 0; this.act = null; this.say('hose'); }
  step(dt) {
    if (this.over) return; this.t += dt; this.st += dt; let s = false; for (const q of this.H) if (q.slip > 0 && this.act !== q) { const g = Math.min(q.slip, dt * 5); q.slip -= g; q.h = clamp(q.h + g, 0, REACH); s = true; } if (s) this.floors();
    this.pour = 0; for (let k = 0; k < 4; k++) this.flow(dt / 4);
    if (this.phase === 'work') { if (!this.act && this.H.every(q => q.slip <= 0) && this.clear()) { this.still += dt; if (this.still > 1.6) this.finish(); } else this.still = 0; }
    else if (this.phase === 'end') { this.et += dt; const last = this.side === this.sides - 1; if (this.et > (last ? 3.6 : 2.6)) { this.done.push(this.side1()); if (last) { this.over = true; this.phase = 'over'; this.say('over'); } else { this.phase = 'next'; this.say('next'); } } }
  }
  flow(dt) {
    const { d, q, f, N } = this, [a, b] = this.pc; if (this.hose) { const v = this.rate * Math.min(1, .3 + this.st * .14) * dt / CELL; if (this.mid) { d[3] += v / 2; d[N - 4] += v / 2; } else d[3] += v; }
    // each bit of water is pushed by how much higher it stands than the bit next to it
    for (let i = 1; i < N; i++) { const s = (d[i - 1] - f[i - 1]) - (d[i] - f[i]), up = s > 0 ? d[i - 1] : d[i]; q[i] = up > .02 ? (q[i] + 450 * dt * s / CELL * Math.min(up, 8)) * Math.exp(-3.2 * dt) : 0; const m = (q[i] > 0 ? d[i - 1] : d[i]) * CELL * .24 / dt; q[i] = clamp(q[i], -m, m); }
    for (let i = 1; i < N; i++) { const v = q[i] * dt / CELL; d[i - 1] -= v; d[i] += v; } let o = 0; for (let i = a; i <= b; i++) { const v = Math.min(d[i], d[i] * dt * 14 + dt * 3); d[i] -= v; o += v * CELL; } this.gone += o; this.out += (o / dt - this.out) * Math.min(1, dt * 5);
    // over the front. A hair over only drips, more than that pours
    let hi = 0, at = 0; for (let i = 0; i < N; i++) { const x = d[i] - DEEP + this.dam((i + .5) * CELL); if (x > hi) { hi = x; at = i; } if (x > 0) { const v = Math.min(x, x * dt * (x > 1 ? 9 : 1.5)); d[i] -= v; this.spilt += v * CELL; this.pour += v * CELL; } } if (hi > 0) this.sx = (at + .5) * CELL;
    this.brim = hi; if (hi > 0 && !this.dripping) { this.dripping = 1; this.say('drip', this.sx); } if (hi > 1 && !this.pouring) { this.pouring = 1; this.say('pour', this.sx); } if (hi <= .6) this.pouring = 0; if (hi <= 0) this.dripping = 0;
  }
  side1() { const P = this.pieces(); return { S: this.sags(), good: P.filter(p => p.ok).length, of: P.length, dam: this.clump && this.clump.on ? 1 : 0 }; }
  score() {
    const D = this.done.length > this.side ? this.done : [...this.done, this.side1()], S = D.flatMap(d => d.S), good = D.reduce((a, d) => a + d.good, 0), all = D.reduce((a, d) => a + d.of, 0), dam = D.reduce((a, d) => a + d.dam, 0), sp = this.spilt;
    return { mistakes: S.length + (sp > 8 ? 1 : 0), q: clamp(Math.round(100 - S.reduce((a, s) => a + 30 + Math.min(14, s.d * 1.6), 0) - Math.min(60, Math.max(0, sp - 5) * .3)), 0, 100), marks: { puddles: S.length, spilt: Math.round(sp), dam }, rows: [['Runs to the pipe', `${good} of ${all}`], ['Spilled over', sp < 3 ? 'Nothing' : sp < 60 ? 'A splash' : sp < 160 ? 'A bucket' : 'Most of it'], ['Puddles left', S.length ? String(S.length) : 'None']] };
  }
}
