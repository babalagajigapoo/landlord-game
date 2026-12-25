// Somebody standing on the tray with their bubble beside them, so it never covers what you're working on. For the four of batch 3
import { INK, aside, person } from './frame.js';
import { poly } from './pix.js';
export function sideTalk(c, v) {
  if (!v.says) return; const G = v.G, L = v.F.left, x = L ? G.AW - 13 : 13, y = v.ty - 2, s = v.says.s; person(c, v.look, v.says.t < 1.6 ? 'talk' : 'idle', v.t, x, y);
  c.font = '7px "KP", monospace'; const l = Math.min(100, c.measureText(s).width + 9) / 2 + 16, m = L ? x - l : x + l, b = aside(c, v, v.says, s, m, y - 4, 100, { tx: m, ty: y - 11, top: G.top + 16, max: L ? G.AW - 26 : G.AW }); if (!b) return; const e = L ? b.x + b.w : b.x, d = L ? 1 : -1, t = b.y + b.h / 2; for (const [g, k] of [[1, INK], [0, '#fff']]) poly(c, [[e - d * 2, t - 3 - g], [e + d * (4 + g), t], [e - d * 2, t + 3 + g]], k);
}
