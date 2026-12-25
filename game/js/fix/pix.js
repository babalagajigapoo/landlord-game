// Shapes in real pixels. Everything here lands on whole pixels with hard edges, so what a game draws by hand sits with the pixel art instead of looking smooth.
// A Lo is a small canvas, one pixel to one art pixel, that gets blown up to the screen in one go.
export class Lo {
  constructor() { this.c = document.createElement('canvas'); this.x = this.c.getContext('2d'); }
  start(w, h) { w = Math.ceil(w); h = Math.ceil(h); if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; } else { this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.globalAlpha = 1; this.x.clearRect(0, 0, w, h); } this.x.imageSmoothingEnabled = false; return this.x; }
  onto(c, x = 0, y = 0) { c.imageSmoothingEnabled = false; c.drawImage(this.c, Math.round(x), Math.round(y)); }
}
const R = Math.round;
const span = (y, cy, ry, cx, rx) => { const k = (y + .5 - cy) / ry; if (k <= -1 || k >= 1) return null; const h = rx * Math.sqrt(1 - k * k); return [R(cx - h), R(cx + h)]; };
export function disc(c, x, y, rx, ry, col) { c.fillStyle = col; for (let j = Math.floor(y - ry); j <= y + ry; j++) { const s = span(j, y, ry, x, rx); if (s && s[1] > s[0]) c.fillRect(s[0], j, s[1] - s[0], 1); } }
// the part of a disc that a second one, moved by dx, dy, doesn't cover: the shaded side of something round
export function rim(c, x, y, rx, ry, dx, dy, col) { c.fillStyle = col; for (let j = Math.floor(y - ry); j <= y + ry; j++) { const a = span(j, y, ry, x, rx); if (!a) continue; const b = span(j, y + dy, ry, x + dx, rx); if (!b || b[1] <= a[0] || b[0] >= a[1]) { c.fillRect(a[0], j, a[1] - a[0], 1); continue; } if (b[0] > a[0]) c.fillRect(a[0], j, b[0] - a[0], 1); if (b[1] < a[1]) c.fillRect(b[1], j, a[1] - b[1], 1); } }
// a filled shape. Two that share an edge meet exactly, with no gap and no overlap
export function poly(c, P, col, row) {
  let lo = 1e9, hi = -1e9; for (const p of P) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; } if (col) c.fillStyle = col; const X = [];
  for (let j = Math.ceil(lo - .5), e = Math.ceil(hi - .5); j < e; j++) { const y = j + .5; X.length = 0; for (let i = 0, k = P.length - 1; i < P.length; k = i++) { const a = P[k], b = P[i]; if ((a[1] <= y) !== (b[1] <= y)) X.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) { const a = R(X[i]), w = R(X[i + 1]) - a; if (w > 0) { if (row) row(a, j, w); else c.fillRect(a, j, w, 1); } } }
}
export function line(c, P, col) { c.fillStyle = col; let last = null; for (let i = 0; i + 1 < P.length; i++) { let x = Math.floor(P[i][0]), y = Math.floor(P[i][1]); const X = Math.floor(P[i + 1][0]), Y = Math.floor(P[i + 1][1]), dx = Math.abs(X - x), dy = -Math.abs(Y - y), sx = x < X ? 1 : -1, sy = y < Y ? 1 : -1; let e = dx + dy; for (let g = 0; g < 900; g++) { const k = x + y * 4096; if (k !== last) { c.fillRect(x, y, 1, 1); last = k; } if (x === X && y === Y) break; const q = 2 * e; if (q >= dy) { e += dy; x += sx; } if (q <= dx) { e += dx; y += sy; } } } }
// light around a lamp or a window: a solid middle, then a checkerboard, then every fourth pixel
const G = {};
export function glow(c, x, y, rx, ry, rgb, a) {
  rx = R(rx); ry = R(ry); const k = rx + ',' + ry + ',' + rgb; let g = G[k]; if (!g) { g = G[k] = document.createElement('canvas'); g.width = rx * 2; g.height = ry * 2; const d = g.getContext('2d'); d.fillStyle = `rgb(${rgb})`; for (let j = 0; j < ry * 2; j++) for (let i = 0; i < rx * 2; i++) { const q = Math.hypot((i + .5 - rx) / rx, (j + .5 - ry) / ry); if (q < .62 || (q < .84 && (i + j) % 2 === 0) || (q < 1 && i % 2 === 0 && j % 2 === 0 && (i + j) % 4 === 0)) d.fillRect(i, j, 1, 1); } }
  const o = c.globalAlpha; c.globalAlpha = o * a; c.drawImage(g, R(x) - rx, R(y) - ry); c.globalAlpha = o;
}
