// Lay a Floor, the game itself with no pictures: the room, the pile, which plank fits, the seams, the last cut, the score. Everything is in art pixels.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('floor', 'assets/fix/floor');
// Everything along the wall is counted in steps of U, so a plank's end is either exactly on a seam or at least 8 away from it. Nobody ever has to wonder
export const U = 8, RW = 112, PH = 15, LENS = [16, 24, 32, 40, 48], EASY = [24, 32, 40, 48], PILE = 4;
// wob: how much the pencil wanders. peek: you can see which plank comes next. bent: there's a bent one in the pile, in your way
export const HAND = [{ wob: 2.2, peek: false, bent: true }, { wob: .7, peek: true, bent: true }, { wob: .25, peek: true, bent: false }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.kit = o.kit; this.hand = HAND[o.kit]; this.t = 0; this.ev = []; this.over = false; this.phase = 'rug'; this.rug = 0; this.id = 0; const n = this.n = first ? 4 : lv < 2 ? 5 : 6;
    // the shape of the room: square, or with a corner taken out by a closet or a chimney
    const jut = lv === 0 ? 0 : r.pick([0, 16, 24]), side = r() < .5, from = r() < .5 ? 0 : n - 2, to = from + 2; this.rows = Array.from({ length: n }, (_, i) => { const c = jut && i >= from && i < to; return { a: c && side ? jut : 0, b: RW - (c && !side ? jut : 0), P: [], done: false }; }); this.jut = jut ? { side, from, to, w: jut } : null; this.row = 0; this.under = r.pick(['herring', 'checker', 'parquet']); this.wood = r.pick(['oak', 'cherry', 'walnut']);
    const z = dice((o.seed ^ 0x5a17) >>> 0), left = z() < .5; this.stains = [[left ? z.int(4, 34) : z.int(54, 86), z(), z() < .5]]; if (z() < .5) this.stains.push([left ? z.int(60, 86) : z.int(4, 28), z(), z() < .5]);      // somebody spilled something once, or twice
    this.lined = 0; this.squeaks = 0; this.laid = 0; this.deal(lv < 2 ? EASY : LENS, !first && this.hand.bent);
    // the last cut: a line across the board, up and over whatever is in the way
    const A = r.pick(first ? ['step'] : lv === 0 ? ['pipe', 'step'] : ['pipe', 'step', 'frame', 'two']), h = r.int(8, 13), m = r.span(.32, .62) * RW, w = r.int(12, 18); this.shape = A; const base = 22; this.want = A === 'step' ? [[0, base], [m, base], [m + 1, base - h], [RW, base - h]] : A === 'pipe' ? [[0, base], [m - w, base], [m - w * .7, base - h * .75], [m, base - h], [m + w * .7, base - h * .75], [m + w, base], [RW, base]] : A === 'frame' ? [[0, base], [m - w, base], [m - w + 1, base - h], [m + w, base - h], [m + w + 1, base - h * .4], [RW, base - h * .4]] : [[0, base], [m - 24, base], [m - 23, base - h], [m - 8, base - h], [m - 7, base], [m + 14, base], [m + 15, base - h * .7], [m + 27, base - h * .7], [m + 28, base], [RW, base]]; if (r() < .5) this.want = this.want.map(([x, y]) => [RW - x, y]).reverse(); this.cut = [];
  }
  say(...e) { this.ev.push(e); }
  height(x) { const W = this.want; for (let i = 1; i < W.length; i++) if (x <= W[i][0]) { const [a, b] = W[i - 1], [c, d] = W[i]; return b + (d - b) * clamp((x - a) / ((c - a) || 1), 0, 1); } return W[W.length - 1][1]; }
  end() { const R = this.rows[this.row]; return R ? R.P.length ? R.P[R.P.length - 1].x + R.P[R.P.length - 1].w : R.a : 0; }      // where the next one starts
  above() { const U = this.rows[this.row - 1]; return U ? U.P.slice(0, -1).map(p => p.x + p.w) : []; }
  // does this length end right on a seam above? The end at the wall never counts
  wrong(w) { const R = this.rows[this.row], e = this.end() + w; return e < R.b - 1 && this.above().some(x => Math.abs(x - e) < 1) ? 'seam' : null; }
  // The pile holds exactly the wood this room needs. A floor with no lined-up seams is worked out first and cut into planks, and they're dealt so that floor can always be laid. So it always can be done, and what you lay is what the next row has to get around
  plan(L) {
    const r = this.r, S = []; let up = []; for (const R of this.rows) { let P = null; for (let go = 0; go < 300 && !P; go++) { let x = R.a, Q = []; while (x < R.b) { const c = L.filter(w => x + w === R.b || (x + w <= R.b - L[0] && !up.includes(x + w))); if (!c.length) break; const w = r.pick(c); x += w; Q.push(w); } if (x === R.b) P = Q; } if (!P) return null; let x = R.a; up = P.slice(0, -1).map(w => (x += w)); S.push(...P); } return S;
  }
  deal(L, bent) {
    const r = this.r; let S = null; while (!S) S = this.plan(L); const cap = PILE - (bent ? 1 : 0), left = S.map((_, i) => i), hand = [], D = []; for (let k = 0; k < S.length; k++) { while (hand.length < cap && left.length) { const i = left.includes(k) && hand.length === cap - 1 ? 0 : r.int(0, Math.min(5, left.length) - 1), t = left.splice(i, 1)[0]; hand.push(t); D.push(S[t]); } hand.splice(hand.indexOf(k), 1); }
    const mk = (w, warp) => ({ id: this.id++, w, warp, tone: r.int(0, 2) }), Q = D.map(w => mk(w, false)), top = r.mix(Q.slice(0, cap)); this.deck = top.concat(Q.slice(cap)); if (bent) this.deck.splice(r.int(4, 7), 0, mk(r.pick(L.slice(1)), true)); this.pile = this.deck.splice(0, PILE);
  }
  pull(d) { if (this.phase !== 'rug') return; this.rug = clamp(this.rug + d, 0, 1); if (this.rug >= .93) { this.phase = 'lay'; this.say('under'); } }
  // one that still leaves a way to finish with nothing lined up. For the hand in the very first round, so it never leads anybody into a corner
  best() {
    const D = this.deck.map(p => p.w), R = this.rows; let left = 4000; const go = (row, x, E, up, H, d) => { if (row >= R.length) return true; if (--left < 0) return false; const b = R[row].b, seen = {}; for (let i = 0; i < H.length; i++) { const w = H[i]; if (seen[w]) continue; seen[w] = 1; const e = x + w, end = e >= b; if (!end && up.includes(e)) continue; const N = H.slice(); N.splice(i, 1); let q = d; if (e > b) N.push(e - b); else if (d < D.length) { N.push(D[d]); q++; } if (end ? go(row + 1, R[row + 1] ? R[row + 1].a : 0, [], E, N, q) : go(row, e, E.concat(e), up, N, q)) return true; } return false; };
    const ok = this.pile.map((p, i) => i).filter(i => !this.pile[i].warp && !this.wrong(this.pile[i].w)), E = R[this.row] ? R[this.row].P.map(p => p.x + p.w) : []; for (const i of ok) { const w = this.pile[i].w, e = this.end() + w, b = R[this.row].b, N = this.pile.filter((p, j) => j !== i && !p.warp).map(p => p.w); let q = 0; if (e > b) N.push(e - b); else if (D.length) { N.push(D[0]); q = 1; } if (e >= b ? go(this.row + 1, R[this.row + 1] ? R[this.row + 1].a : 0, [], E, N, q) : go(this.row, e, E.concat(e), this.above(), N, q)) return i; } return ok.length ? ok[0] : 0;
  }
  // it clicked in
  lay(i) {
    const p = this.pile[i], R = this.rows[this.row]; if (!p || !R || this.phase !== 'lay') return; const x = this.end(), bad = this.wrong(p.w); let w = p.w, left = 0; if (x + w > R.b) { left = x + w - R.b; w = R.b - x; } const q = { x, w, warp: p.warp, tone: p.tone, bad }; R.P.push(q); this.laid++; if (bad) this.lined++; if (p.warp) this.squeaks++;
    const last = x + w >= R.b - .5; if (last) { R.done = true; this.row++; } this.say('laid', this.row - (last ? 1 : 0), R.P.length - 1, bad, p.warp, left); if (left >= U) this.pile[i] = { id: this.id++, w: Math.round(left), warp: p.warp, tone: p.tone, off: true }; else if (this.deck.length) this.pile[i] = this.deck.shift(); else this.pile.splice(i, 1);
    if (this.row >= this.n) { this.phase = 'cut'; this.cut = [this.height(0)]; this.say('cut'); }
  }
  // the pencil goes to x, y. The line always starts where the shape starts, it's drawn a pixel at a time, and going back rubs it out
  draw(x, y) { if (this.phase !== 'cut') return; const C = this.cut; x = clamp(x, 0, RW); y = clamp(y, 2, 32); const a = C.length - 1, b = Math.round(x), y0 = C[a]; if (b < a) { C.length = b + 1; return; } for (let i = a + 1; i <= b; i++) { const k = (i - a) / (b - a); C.push(clamp(y0 + (y - y0) * k + (this.r() - .5) * this.hand.wob, 1, 33)); } if (C.length > RW) this.saw(); }
  off() { let s = 0; for (let i = 0; i < this.cut.length; i++) { let d = 99; for (const k of [-2, -1, 0, 1, 2]) d = Math.min(d, Math.hypot(this.cut[i] - this.height(clamp(i + k, 0, RW)), k * .7)); s += d; } return this.cut.length ? s / this.cut.length : 9; }
  saw() { this.phase = 'saw'; this.st = 0; this.dev = this.off(); this.say('saw'); }
  step(dt) { this.t += dt; if (this.phase === 'saw') { this.st += dt; if (this.st > 1.5 && !this.fit) { this.fit = 1; this.say('fit', this.dev); } if (this.st > 2.5 && !this.over) { this.over = true; this.say('over'); } } }
  score() {
    const c = clamp((this.dev == null ? 9 : this.dev) - .9, 0, 6) * 9; return { mistakes: this.lined + this.squeaks + (this.dev > 2 ? 1 : 0), q: clamp(Math.round(100 - this.lined * 17 - this.squeaks * 12 - c), 0, 100), marks: { squeaks: this.squeaks, gaps: this.dev > 2.2 ? 1 : 0, any: this.lined + this.squeaks + (this.dev > 2 ? 1 : 0) }, rows: [['Seams that line up', this.lined ? String(this.lined) : 'None'], ['Planks that squeak', this.squeaks ? 'One' : 'None'], ['The last cut', this.dev < 1.3 ? 'Like it grew there' : this.dev < 2.2 ? 'Pretty close' : this.dev < 4 ? 'You could lose a dime in it' : 'You could lose a shoe in it']] };
  }
}
