// Tile, the game itself with no pictures: the room, the gaps, what's left of a tile once it's cut, and exactly enough tiles.
// A tile is 24 across and cut in thirds each way, so a piece is 9 squares, on or off, kept in one number. Bit y * 3 + x. No gap is ever narrower than a third.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('tile', 'assets/fix/tile');
export const N = 5, T = 24, Q = 8, S3 = N * 3, ALL = 0x1ff, LOOKS = ['bath', 'kitchen', 'checker', 'terracotta', 'hex', 'terrazzo', 'marble'], PATTERN = { kitchen: 1, checker: 1 };
const on = (m, x, y) => x >= 0 && y >= 0 && x < 3 && y < 3 && (m >> (y * 3 + x)) & 1, bit = (x, y) => 1 << (y * 3 + x);
export const cells = m => { const L = []; for (let i = 0; i < 9; i++) if ((m >> i) & 1) L.push([i % 3, (i / 3) | 0]); return L; };
export const size = m => cells(m).length;
export const turn = (m, q) => { for (q = ((q % 4) + 4) % 4; q > 0; q--) { let n = 0; for (const [x, y] of cells(m)) n |= bit(2 - y, x); m = n; } return m; };      // a quarter turn to the right, q times
const corner = m => { if (!m) return 0; while (!(m & 7)) m >>= 3; while (!(m & 73)) m >>= 1; return m; };
export const kind = m => Math.min(...[0, 1, 2, 3].map(q => corner(turn(m, q))));      // the same number for the same shape, whichever way round it is
export const lumps = m => { const out = []; let left = m; while (left) { let g = left & -left, was = 0; while (g !== was) { was = g; for (const [x, y] of cells(g)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (on(left, x + a, y + b)) g |= bit(x + a, y + b); } out.push(g); left &= ~g; } return out; };
export const box = m => { const C = cells(m), X = C.map(c => c[0]), Y = C.map(c => c[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X) + 1, Math.max(...Y) + 1]; };
// every way of sliding piece m so it covers all of gap g
export const covers = (m, g) => { const out = [], G = cells(g), a = box(m), b = box(g); if (a[2] - a[0] < b[2] - b[0] || a[3] - a[1] < b[3] - b[1]) return out; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (G.every(([x, y]) => on(m, x - dx, y - dy))) out.push([dx, dy]); return out; };
export const HAND = [{ chips: 1, see: 0 }, { chips: 1, see: 1 }, { chips: .5, see: 2 }];      // see: 1 the cut shows if you hold still, 2 it always shows, and so does what's left over

export class Sim {
  constructor(o) { const r = this.r = dice(o.seed), first = this.first = !!o.first; this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.kit = o.kit; this.hand = HAND[o.kit]; this.t = 0; this.ev = []; this.over = false; this.phase = 'work'; this.look = LOOKS.includes(o.tile) ? o.tile : r.pick(this.level > 1 ? LOOKS : LOOKS.filter(l => !PATTERN[l])); this.pat = !!PATTERN[this.look]; this.lit = this.kit > 0 || this.level < 2; this.id = 0; this.pieces = []; this.chips = 0; this.odd = 0; this.short = 0; this.laid = 0; this.cuts = 0; this.build(r, first); }
  say(...e) { this.ev.push(e); }
  // a room with something in the way, some of it done already, and gaps that come out of the same tile in twos (or threes)
  build(r, first) {
    const lv = this.level, np = first ? 1 : lv === 0 ? 3 : 4, n3 = lv;
    for (let go = 0; go < 1200; go++) {
      const easy = go > 800, L = r.int(0, 2), R = r.int(0, 2), B = r.int(0, 2), side = r() < .5 ? 0 : 1, O = [], tubL = r() < .5;
      if (first || r() < .75) O.push({ k: 'tub', x: tubL ? L : S3 - R - 8, y: 0, w: 8, h: 5, right: !tubL });
      if (!first && (!O.length || r() < .6)) { const lo = O.length && tubL ? L + 8 : L, hi = S3 - R - 3 - (O.length && !tubL ? 8 : 0); if (lo <= hi) O.push({ k: 'toilet', x: r.int(lo, hi), y: 0, w: 3, h: 4 }); }
      if (!first && r() < .8) O.push({ k: 'pipe', x: r.int(L + 1, S3 - R - 3), y: r.int(6, S3 - B - 3), w: 2, h: 2 });
      const C = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let m = 0; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const a = i * 3 + x, b = j * 3 + y; if (a >= L && a < S3 - R && b < S3 - B && !O.some(q => a >= q.x && a < q.x + q.w && b >= q.y && b < q.y + q.h)) m |= bit(x, y); } if (m) C.push({ i, j, m, a: (i + j) & 1, open: false, by: null }); }
      const G = C.filter(c => c.m !== ALL && size(c.m) > 1 && size(c.m) < 8 && (!this.pat || lv > 1 || c.a === side) && lumps(c.m).length === 1 && lumps(ALL & ~c.m).length === 1), used = new Set(), sets = [], seen = {};
      const mate = (A, B) => A !== B && !used.has(A) && !used.has(B) && (!this.pat || A.a === B.a);
      for (const A of r.mix(G)) {
        if (sets.length >= np) break; if (used.has(A)) continue; const rest = ALL & ~A.m, had3 = sets.filter(s => s.length > 2).length >= n3 - (go > 500 ? 1 : 0); let got = null;
        if (!had3) for (const B of r.mix(G)) { if (got) break; if (!mate(A, B)) continue; for (let q = 0; q < 4 && !got; q++) { const p = turn(rest, q); for (const [dx, dy] of covers(p, B.m)) { let left = p; for (const [x, y] of cells(B.m)) left &= ~bit(x - dx, y - dy); if (size(left) < 2 || lumps(left).length !== 1) continue; const k = kind(left), D = G.find(D => D !== B && mate(A, D) && kind(D.m) === k); if (D) { got = [A, B, D]; break; } } } }
        if (!got && (had3 || easy)) { const k = kind(rest), B = r.mix(G).find(B => mate(A, B) && kind(B.m) === k); if (B) got = [A, B]; }
        if (!got) continue; const key = got.map(c => kind(c.m)).sort((a, b) => a - b).join(); if ((seen[key] || 0) > (go > 250 ? 1 : 0) && !easy) continue; seen[key] = (seen[key] || 0) + 1; got.forEach(c => used.add(c)); sets.push(got);
      }
      if (sets.length < np) continue; const turns = sets.filter(s => !covers(ALL & ~s[0].m, s[1].m).length).length; if (!easy && (first ? turns < 1 || size(sets[0][0].m) < 3 : turns < Math.min(np, 2))) continue;
      // the open floor in the middle: some whole ones next to each other
      const F = C.filter(c => c.m === ALL), want = first ? 3 : 4; if (F.length < want) continue; const S = [r.pick(F)]; let k = 0; while (S.length < want && k++ < 200) { const a = r.pick(S), b = F.find(c => !S.includes(c) && Math.abs(c.i - a.i) + Math.abs(c.j - a.j) === 1 && r() < .7); if (b) S.push(b); } if (S.length < want) continue;
      this.O = O; this.C = C; this.edge = { L, R, B }; this.sets = sets; this.tries = go; for (const c of S) c.open = true; for (const s of sets) for (const c of s) { c.open = true; c.gap = true; } this.whole = S.length + np; this.holes = S.length + sets.reduce((n, s) => n + s.length, 0); return;
    }
    throw new Error('no room for tiles');
  }
  open() { return this.C.filter(c => c.open); }
  shape(p) { return turn(p.src, p.q); }      // the piece the way it's turned now
  // piece p (or null for a whole one) over gap c: how it would sit, and what would be left. px, py: where it's being held, in quarters, from the gap's own corner
  try(p, c, px = 0, py = 0) { const m = p ? this.shape(p) : ALL, L = p ? covers(m, c.m) : [[0, 0]]; let best = null, bd = 1e9; for (const [dx, dy] of L) { let left = m; for (const [x, y] of cells(c.m)) left &= ~bit(x - dx, y - dy); const d = Math.hypot(dx - px, dy - py) + (lumps(left).length > 1 ? 3 : 0); if (d < bd) { bd = d; best = { dx, dy, left }; } } return best; }
  // could it go here at all, turned any way?
  could(p, c) { return !p || [0, 1, 2, 3].some(q => covers(turn(p.src, q), c.m).length); }
  canTurn(p, c) { return !!p && [1, 2, 3].some(q => covers(turn(p.src, p.q + q), c.m).length); }
  spin(p, d) { p.q = (((p.q + d) % 4) + 4) % 4; this.say('turned'); }
  // put it down. Whatever hangs over is cut off and goes in the tray
  put(p, c, px, py) {
    if (this.phase !== 'work' || !c.open || (!p && !this.whole)) return false; const f = this.try(p, c, px, py); if (!f) { this.chips++; this.say('chip', c, this.canTurn(p, c)); return false; }
    const col = p ? p.a : c.a, q = p ? p.q : 0, off = this.pat && col !== c.a, made = []; c.open = false; c.by = { src: p ? p.src : ALL, q, dx: f.dx, dy: f.dy, a: col }; this.laid++; if (p) this.pieces = this.pieces.filter(k => k !== p); else this.whole--; if (off) this.odd++; if (f.left) this.cuts++;
    for (const m of lumps(f.left)) if (size(m) > 1) { const n = { id: ++this.id, src: turn(m, -q), q, a: col }; this.pieces.push(n); made.push(n); } while (this.pieces.length > 4) { let k = 0; this.pieces.forEach((n, i) => { if (size(n.src) < size(this.pieces[k].src)) k = i; }); this.pieces.splice(k, 1); }
    this.say('laid', c, made, off, !!f.left, !!p); this.check(); return true;
  }
  // is there anything left that could still go somewhere?
  check() { const O = this.open(); if (!O.length) { this.phase = 'done'; this.pt = 0; this.say('done'); return; } if (this.whole || this.pieces.some(p => O.some(c => this.could(p, c)))) return; this.phase = 'short'; this.pt = 0; this.say('short'); }
  step(dt) {
    this.t += dt; if (this.phase === 'work') return; this.pt += dt;
    if (this.phase === 'short' && this.pt > (this.short ? .55 : 1.3)) { this.pt = 0; const c = this.open()[0]; if (c) { c.open = false; c.odd = ['lid', 'coaster', 'wrong'][this.short % 3]; this.short++; this.say('odd', c); } else { this.phase = 'done'; this.say('done'); } }
    else if (this.phase === 'done' && this.pt > 1 && !this.over) { this.over = true; this.say('over'); }
  }
  cost() { return { short: this.short, chips: this.chips, odd: this.odd, tries: this.tries }; }
  score() {
    const waste = this.pieces.length; return { mistakes: this.short + this.odd + (this.chips > 0 ? 1 : 0), q: clamp(Math.round(100 - this.short * 20 - Math.min(9, this.chips) * 8 * this.hand.chips - this.odd * 17), 0, 100), marks: { short: this.short, wrongcolor: this.odd, waste, chips: this.chips },
      rows: [['Gaps with a real tile', this.short ? this.holes - this.short + ' of ' + this.holes : 'All of them'], ['Corners chipped', this.chips ? String(this.chips) : 'None'], ['Left in the tray', waste ? String(waste) : 'Nothing']].concat(this.pat ? [['In the wrong square', this.odd ? String(this.odd) : 'None']] : []) };
  }
}
