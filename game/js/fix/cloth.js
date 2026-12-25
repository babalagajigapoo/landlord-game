// A piece of cloth that really folds. Take hold of an edge, pull it over, and it creases halfway between where you took it and where your thumb is: a true fold, at any
// angle. The cloth is a small picture (rows of colors, null = no cloth). Every fold cuts each layer along the crease and turns one side over on top.
// A layer: { H: the crease lines it's kept inside of, M: from the table back to the picture, up: right side up }. The last one is on top.
import { clamp } from './frame.js';
const keep = (H, x, y) => { for (const h of H) if (h[0] * x + h[1] * y < h[2]) return false; return true; };
export class Cloth {
  constructor(tex, x, y, turn = 0) { const A = Math.cos(turn), Z = Math.sin(turn), mx = tex[0].length / 2, my = tex.length / 2; this.tex = tex; this.w = tex[0].length; this.h = tex.length; this.x0 = x; this.y0 = y; this.L = [{ H: [], M: [A, Z, mx - A * (x + mx) - Z * (y + my), -Z, A, my + Z * (x + mx) - A * (y + my)], up: true }]; this.past = []; this.folds = 0; this.area = tex.reduce((a, r) => a + r.filter(Boolean).length, 0); }
  texel(l, x, y) { const m = l.M, u = Math.floor(m[0] * x + m[1] * y + m[2]), v = Math.floor(m[3] * x + m[4] * y + m[5]); return u >= 0 && v >= 0 && u < this.w && v < this.h ? this.tex[v][u] : null; }
  top(x, y, L = this.L) { for (let i = L.length - 1; i >= 0; i--) { const l = L[i]; if (!keep(l.H, x, y)) continue; const c = this.texel(l, x, y); if (c) return [i, c, l.up]; } return null; }
  // from underneath: what shows once the whole thing is turned over
  under(x, y, tex) { for (const l of this.L) { if (!keep(l.H, x, y)) continue; const m = l.M, u = Math.floor(m[0] * x + m[1] * y + m[2]), v = Math.floor(m[3] * x + m[4] * y + m[5]); if (u >= 0 && v >= 0 && u < this.w && v < this.h && tex[v][u]) return [tex[v][u], l.up]; } return null; }
  // the crease between where it was taken (g) and where the thumb is (t). Everything on g's side turns over
  crease(g, t) { const dx = t[0] - g[0], dy = t[1] - g[1], d = Math.hypot(dx, dy); if (d < 1) return null; const nx = dx / d, ny = dy / d; return [nx, ny, nx * (g[0] + t[0]) / 2 + ny * (g[1] + t[1]) / 2]; }
  folded(k) {      // what it looks like folded along k = [nx, ny, d]: the side where n·p < d comes over
    const [a, b, d] = k, stay = [], over = []; const R = [1 - 2 * a * a, -2 * a * b, 2 * d * a, -2 * a * b, 1 - 2 * b * b, 2 * d * b];
    for (const l of this.L) {
      stay.push({ H: [...l.H, k], M: l.M, up: l.up });
      const H = l.H.map(h => { const n = [h[0] * R[0] + h[1] * R[3], h[0] * R[1] + h[1] * R[4]]; return [n[0], n[1], h[2] - (h[0] * R[2] + h[1] * R[5])]; }), m = l.M;
      over.unshift({ H: [...H, k], M: [m[0] * R[0] + m[1] * R[3], m[0] * R[1] + m[1] * R[4], m[0] * R[2] + m[1] * R[5] + m[2], m[3] * R[0] + m[4] * R[3], m[3] * R[1] + m[4] * R[4], m[3] * R[2] + m[4] * R[5] + m[5]], up: !l.up, now: true });
    }
    return [...stay, ...over];
  }
  fold(k) { const L = this.folded(k).map(l => ({ H: l.H, M: l.M, up: l.up })), B = this.box(); const live = L.filter(l => { for (let y = B.y0 - 90; y < B.y1 + 90; y += 1) for (let x = B.x0 - 90; x < B.x1 + 90; x += 1) if (keep(l.H, x + .5, y + .5) && this.texel(l, x + .5, y + .5)) return true; return false; }); this.past.push(this.L); this.L = live; this.folds++; this.bb = null; }
  undo() { if (!this.past.length) return false; this.L = this.past.pop(); this.folds--; this.bb = null; return true; }
  box() { if (this.bb) return this.bb; const c = [this.x0 + this.w / 2, this.y0 + this.h / 2], b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, n: 0, P: [] }; for (let y = Math.floor(c[1] - 110); y < c[1] + 110; y++) for (let x = Math.floor(c[0] - 110); x < c[0] + 110; x++) if (this.top(x + .5, y + .5)) { b.n++; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x + 1); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y + 1); b.P.push([x, y]); } return (this.bb = b); }
  // where a thumb takes it: the nearest bit of edge, so a pull always has something in its fingers. The corners pull hardest
  take(x, y, reach = 13) { const B = this.box(), S = new Set(B.P.map(p => p[0] + ',' + p[1])); let best = null, d = 1e9; for (const [a, b] of B.P) { let n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!S.has((a + i) + ',' + (b + j))) n++; if (!n) continue; const z = Math.hypot(a + .5 - x, b + .5 - y) - (n > 1 ? 1.5 : 0); if (z < d) { d = z; best = [a + .5, b + .5]; } } const on = S.has(Math.floor(x) + ',' + Math.floor(y)); return d <= reach ? best : on ? [x, y] : null; }
  // how much of what you see is on the square, and how much of the square is covered
  fit(q) { const B = this.box(); let on = 0; for (const [x, y] of B.P) if (x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) on++; return { out: B.n - on, in: on / B.n, full: on / (q.w * q.h) }; }
}
// a shirt from above, face down, and the front of it for when it's turned over. o: { sleeve: how far they stick out, k: how big }
export function shirt(col, o = {}) {
  const k = o.k || 1, sl = o.sleeve || 17, half = 20.5 + sl, W = Math.ceil(half * 2 * k) + 2, H = Math.ceil(56 * k), c = W / 2, mk = front => { const T = Array.from({ length: H }, () => Array(W).fill(null));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = Math.abs(x + .5 - c) / k, v = (y + .5) / k, sh = Math.max(0, u - 7) * .2, long = sl > 24, cuff = long ? 9 : 13; let on = u < 20.5 && v >= sh; const a = u >= 17 && u < half && v >= sh && v < sh + cuff + (half - u) * (long ? .16 : .24); on = on || a; if (!on) continue;
      let q = col.a; if (u < 20.5) { if (v > 8 && (v - 9) % 9 < 3) q = col.b; } else if ((u - 20) % 9 < 3 && u > 23) q = col.b; if (v > 53.6 || u > half - 2.2) q = col.c; const n = front ? v < 9 - u * 1.15 : v < 2.2 && u < 6.5; if (n) q = front && v < 6.4 - u * 1.15 ? col.in : col.c; if (!front && u < 1.6 && v >= 3 && v < 5.6) q = '#ffffff'; T[y][x] = q;
    } return T; }; return { back: mk(false), front: mk(true) };
}
