// What's in the wash (Spin Cycle). Every piece is a small picture lying flat, face down (back), and the front of it for when it's turned over. The shirts are made in cloth.js, the rest are Mabel's (assets/fix/laundry_items.json).
// sq: how big the blue square is. at: where the square sits on the piece, in the piece's own pixels. That's what makes each one fold its own way. par: the folds it takes. full: how much of the square it covers, folded right
import { data } from './frame.js';
import { shirt } from './cloth.js';
export const K = 1.18;
export const KIND = {
  shirt: { sleeve: 17, sq: [30, 38], par: 3, full: 0.99 }, long: { sleeve: 28, sq: [30, 38], par: 4, full: 0.99 },
  jeans: { sq: [26, 30], at: [-3, 27], par: 3, full: 0.87 }, shorts: { sq: [30, 26], at: [-3, -4], par: 2, full: 0.76 },
  boxers_hearts: { sq: [24, 22], at: [-2, -3], par: 2, full: 0.79 }, boxers_ducks: { sq: [24, 22], at: [-2, -3], par: 2, full: 0.79 }, boxers_pizza: { sq: [24, 22], at: [-2, -3], par: 2, full: 0.79 },
  briefs_big: { sq: [20, 22], at: [15, -1], par: 3, full: 0.95 }, bloomers: { sq: [28, 24], at: [26, 19], par: 4, full: 1 },
  towel: { sq: [30, 28], at: [28, -2], par: 3, full: 0.92 }, pillowcase: { sq: [36, 24], at: [-3, -3], par: 2, full: 0.8 },
};
export const BOXERS = ['boxers_hearts', 'boxers_ducks', 'boxers_pizza'], UNDER = [...BOXERS, 'briefs_big', 'bloomers'], isShirt = k => k === 'shirt' || k === 'long';
// the shirts' colors. The first four are One Shirt's, then the plain blue one and the plain black one
export const SHIRTS = [{ a: '#f2ead8', b: '#6fa8dc', c: '#3d6fa8', in: '#d6cdb8' }, { a: '#f7d26a', b: '#ffffff', c: '#d89a2c', in: '#d8b24e' }, { a: '#8fcf9a', b: '#f4f4e4', c: '#3f8a58', in: '#6fb07c' }, { a: '#e9a0b8', b: '#fff2f4', c: '#b45a78', in: '#c98098' }, { a: '#5f8fd0', b: '#6d9bd8', c: '#33588f', in: '#4d78b4' }, { a: '#4a4656', b: '#555064', c: '#2c2838', in: '#615c70' }];
// the same piece in other colors, so a pile isn't four of one thing: [turn the color round by, how strong, how light]. Number 0 is as Mabel drew it
export const DYE = { jeans: [0, [0, .2, .55], [0, .75, 1.32]], shorts: [0, [250, 1, 1], [110, .95, 1]], towel: [0, [190, .95, 1.02], [60, .6, 1.05], [285, .9, 1.04]], pillowcase: [0, [140, 1, 1], [300, 1.1, 1]] }, BLACKJEANS = 1;
const dye = (h, D) => { if (!D) return h; const n = parseInt(h.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo; let H = 0, S = d ? d / (1 - Math.abs(2 * l - 1)) : 0; if (d) H = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4); H = (H + D[0]) % 360; S = Math.min(1, S * D[1]); const L = Math.min(.97, l * D[2]), C = (1 - Math.abs(2 * L - 1)) * S, m = L - C / 2, f = k => { const t = (H / 60 + k) % 6; return m + C * Math.max(0, Math.min(1, Math.abs(t - 3) - 1)); }; return '#' + [f(0), f(4), f(2)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); };
let I = null; const cache = {};
export async function load() { if (!I) I = ((await data('assets/fix/laundry_items.json')) || {}).items || {}; }
export const has = k => isShirt(k) || !!(I && I[k]);
// the piece: { back, front, col: { in }, chip: the color it is in a pile }
export function tex(kind, n = 0) {
  const id = kind + n; if (cache[id]) return cache[id]; if (isShirt(kind)) { const c = SHIRTS[n], T = shirt(c, { sleeve: KIND[kind].sleeve, k: K }); return (cache[id] = { back: T.back, front: T.front, col: c, chip: c.a }); }
  const q = I[kind], D = (DYE[kind] || [])[n], pal = {}; for (const k in q.palette) pal[k] = dye(q.palette[k], D); const up = R => R.map(r => [...r].map(ch => ch === '.' ? null : pal[ch])), back = up(q.back), N = {}; for (const r of back) for (const c of r) if (c) N[c] = (N[c] || 0) + 1; return (cache[id] = { back, front: up(q.front), col: { in: dye(q.inside, D) }, chip: Object.entries(N).sort((a, b) => b[1] - a[1])[0][0] });
}
// where the piece and the square go on the table. The shirt's exactly where One Shirt has it. Everything else lies in the middle, and flip puts the square on its other side
export function lay(kind, T, flip) { const Z = KIND[kind], w = T.back[0].length, h = T.back.length; if (isShirt(kind)) return { x: -w / 2, y: -30, q: { x: -15, y: -30, w: 30, h: 38 } }; const x = -Math.round(w / 2), y = -Math.round(h / 2), ax = flip ? w - Z.at[0] - Z.sq[0] : Z.at[0]; return { x, y, q: { x: x + ax, y: y + Z.at[1], w: Z.sq[0], h: Z.sq[1] } }; }
