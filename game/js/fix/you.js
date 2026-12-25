// You: the one person every mini-game draws the same way, in the look the player made (js/me.js). Any game that shows you, your arms or your hands asks here, so nobody draws a stranger.
//   1. In load():   await YOU.load();                        the kit's pictures (skip it if all you need is skin and sleeve colors)
//   2. Who you are: const L = YOU.look(this.F);              F.o.look if the caller hands one over, else the saved one, else the same plain person the rest of the game starts with
//   3. Colors:      YOU.colors(L).skin / .hair / .top / .bottom / .shoes / .hat / .sleeve, each [color, light, dark]. .long: 2 long sleeves, 1 short, 0 bare arms
//   4. Pictures:    YOU.frame(L, 'walk_up_0') is any of the kit's own 24 x 24 pictures; YOU.head(L) your head from behind at twice the size (.neck: the row it ends on); YOU.above(...) you from straight above
//   5. A hand or a glove that's already drawn: YOU.tint(canvas or () => canvas, key, L, (r, g, b) => 'skin' | 'sleeve' | null) gives it back in your skin and your sleeve. Kept, so ask every frame
import { SP } from '../sprites.js';
import * as ME from '../me.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DARK = [52, 36, 56], INK = '#342438', WHITE = [255, 255, 255];
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = a => '#' + a.slice(0, 3).map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const three = a => [css(a), css(mix(a, WHITE, .28)), css(mix(a, DARK, .32))];
// what the maker starts everybody with (me.json's default_look), for when the kit's pictures aren't there
const PLAIN = { body: 'small', skin: [255, 214, 176], hair: 'curly', hair_color: [84, 52, 36], brows: 'none', eyes: 'dots', face: 'blush', beard: 'none', top: 'tee', top_color: [60, 100, 200], bottom: 'pants', bottom_color: [44, 52, 100], shoes: 'sneakers', shoes_color: [220, 64, 70], hat: 'none', hat_color: [220, 64, 70], glasses: 'none', glasses_color: [46, 42, 52], scarf: 'none', scarf_color: [250, 206, 70], tattoo: 'none', extra: 'none', extra_color: [46, 42, 52] };
let kit = null;
export const load = () => SP.me ? Promise.resolve() : (kit = kit || (async () => { try { const u = p => new URL('../../assets/sprites/' + p, import.meta.url).href, j = await (await fetch(u('me.json'))).json(), i = new Image(); i.src = u(j.image || 'me.png'); await i.decode(); j.img = i; if (!SP.me) SP.me = j; } catch (e) { kit = null; } })());
// ---------------------------------------------------------------- who
const keep = new Map(), hold = (k, f) => { if (keep.has(k)) return keep.get(k); const v = f(); if (v) keep.set(k, v); if (keep.size > 160) keep.delete(keep.keys().next().value); return v; };
let lastRaw, lastKit, last = null;
export function look(F) {
  let raw = F && F.o && F.o.look; if (!raw) try { raw = globalThis.SlumYou ? globalThis.SlumYou() : null; } catch (e) {} const ok = ME.ready(); if (last && raw === lastRaw && ok === lastKit) return last; lastRaw = raw; lastKit = ok;
  last = ok ? ME.fixLook(raw || ME.defaultLook()) : Object.assign({}, PLAIN, raw || {}); if (last.dressed == null) last.dressed = true; last.key = JSON.stringify(last); return last;
}
// ---------------------------------------------------------------- colors, and how far down the sleeves come
const LONG = new Set(['hoodie', 'shirt', 'cardigan', 'jacket', 'suit', 'robe', 'turtleneck', 'holiday', 'labcoat', 'waders']), BARE = new Set(['tank', 'overalls', 'vest']);
export const colors = L => hold('c' + L.key, () => { const top = L.top === 'labcoat' ? [250, 250, 252] : L.top_color, long = LONG.has(L.top) ? 2 : BARE.has(L.top) ? 0 : 1, arm = L.top === 'waders' ? [200, 60, 60] : long ? top : L.skin; return { skin: three(L.skin), hair: three(L.hair_color), top: three(top), bottom: three(L.top === 'overalls' || L.top === 'waders' || L.top === 'scrubs' ? L.top_color : L.bottom_color), shoes: three(L.shoes === 'none' ? L.skin : L.shoes_color), hat: three(L.hat_color), sleeve: three(arm), long, raw: { skin: L.skin, sleeve: long > 1 ? arm : L.skin } }; });
export const frame = (L, n) => { if (!ME.ready()) return null; return ME.oneFrame(L, n); };
// ---------------------------------------------------------------- a hand somebody already drew, in your skin and your sleeve. Its light and dark spots stay where they are
export const tint = (from, key, L, part) => hold('t' + key + L.skin + '|' + L.top + L.top_color, () => {
  const pic = typeof from === 'function' ? from() : from; if (!pic) return null; const w = pic.width, h = pic.height, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(pic, 0, 0); const D = x.getImageData(0, 0, w, h), d = D.data, n = { skin: {}, sleeve: {} }, of = i => d[i + 3] && !(d[i] === DARK[0] && d[i + 1] === DARK[1] && d[i + 2] === DARK[2]) ? part(d[i], d[i + 1], d[i + 2]) : null, base = {}, to = colors(L).raw;
  for (let i = 0; i < d.length; i += 4) { const p = of(i); if (p) { const k = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; n[p][k] = (n[p][k] || 0) + 1; } } for (const p in n) { const b = Object.entries(n[p]).sort((a, b) => b[1] - a[1])[0]; if (b) base[p] = b[0].split(',').map(Number); }
  const lum = a => a[0] * .3 + a[1] * .59 + a[2] * .11; for (let i = 0; i < d.length; i += 4) { const p = of(i); if (!p) continue; const b = lum(base[p]), v = lum([d[i], d[i + 1], d[i + 2]]), t = to[p], q = v >= b ? mix(t, WHITE, (v - b) / (256 - b) * .8) : mix(t, DARK, (b - v) / b * 1.1); for (let e = 0; e < 3; e++) d[i + e] = Math.round(q[e]); } x.putImageData(D, 0, 0); return c;
});
export const allSkin = (r, g, b) => r === 255 && g === 200 && b === 70 ? null : 'skin';      // the pointing hand: everything but the little yellow sparks
export const cuff = (r, g, b) => b > r ? 'sleeve' : null;      // a work glove with a blue cuff: the glove stays, the cuff's yours
// ---------------------------------------------------------------- the back of your head at twice the size: hair, hat, straps and all. The corners are smoothed and the outline goes back to one dot
const num = k => (k[0] << 16 | k[1] << 8 | k[2]) + 1;
export const head = L => ME.ready() ? hold('h' + L.key, () => {
  const px = l => ME.oneFrame(l, 'walk_up_0').getContext('2d').getImageData(0, 0, 24, 24).data, none = { hair: 'bald', hat: 'none', extra: 'none', scarf: 'none', glasses: 'none', tattoo: 'none', top: 'tee', top_color: [0, 255, 0] }, A = px(L), B = px(Object.assign({}, L, none)), at = (d, x, y) => { const i = (y * 24 + x) * 4; return x < 0 || y < 0 || x > 23 || y > 23 || !d[i + 3] ? 0 : (d[i] << 16 | d[i + 1] << 8 | d[i + 2]) + 1; };
  let n = 23; for (let y = 0; y < 24; y++) { const i = (y * 24 + 11) * 4; if (B[i + 3] && B[i + 1] > B[i] + 60 && B[i + 1] > B[i + 2] + 60) { n = y; break; } }      // the first row of the shirt
  // under the neck only what hangs down over the shirt comes along: hair, and the scarf
  const R = SP.me.recolor.ramp, tone = [L.hair_color, L.scarf !== 'none' ? L.scarf_color : null].filter(Boolean).flatMap(k => Object.values(ME.ramp(k, R)).map(num)), same = px(Object.assign({}, L, { hair: 'bald', scarf: 'none' })), S = (x, y) => { const v = at(A, x, y); return y < n ? v : y < n + 4 && v !== at(same, x, y) && tone.includes(v) ? v : 0; }, ink = num(DARK);
  const g2 = Array.from({ length: 48 }, () => new Array(48).fill(0)); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const P = S(x, y), a = S(x, y - 1), b = S(x + 1, y), c = S(x - 1, y), d = S(x, y + 1); g2[y * 2][x * 2] = c === a && c !== d && a !== b ? a : P; g2[y * 2][x * 2 + 1] = a === b && a !== c && b !== d ? b : P; g2[y * 2 + 1][x * 2] = d === c && d !== b && c !== a ? c : P; g2[y * 2 + 1][x * 2 + 1] = b === d && b !== a && d !== c ? d : P; }
  const g = (x, y) => x < 0 || y < 0 || x > 47 || y > 47 ? 0 : g2[y][x], cv = document.createElement('canvas'); cv.width = cv.height = 48; const o = cv.getContext('2d'); for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const v = g(x, y); if (!v || v === ink && y < n * 2 - 1 && (!g(x - 1, y) || !g(x + 1, y) || !g(x, y - 1))) continue; o.fillStyle = '#' + (v - 1).toString(16).padStart(6, '0'); o.fillRect(x, y, 1, 1); } cv.neck = n * 2; return cv;
}) : null;
// ---------------------------------------------------------------- you from straight above, a head about seven dots across. x, y: where you stand. C, N: the way you face (cos, sin). st: how far apart your feet are, -3 to 3. arms: draws your arms, if they show. It's called after your shoulders and before your head
export function above(c, L, x, y, C, N, st, arms) {
  const K = colors(L), D = (X, Y, r, q) => { c.fillStyle = q; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r + r * .6 - j * j)); c.fillRect(Math.round(X) - w, Math.round(Y) + j, w * 2 + 1, 1); } }, P = (f, s) => [x + C * f - N * s, y + N * f + C * s], dot = (f, s, q, w = 1, h = w) => { const [X, Y] = P(f, s); c.fillStyle = q; c.fillRect(Math.round(X), Math.round(Y), w, h); }, at = (f, s, r, q) => { const [X, Y] = P(f, s); D(X, Y, r, q); };
  for (const q of [-1, 1]) { at(-(3 - st * q), q * 3, 2, INK); at(-(3 - st * q), q * 3, 1, K.shoes[0]); } const skirt = L.top === 'dress' || L.top === 'robe', wide = L.body === 'round' || L.body === 'big' ? 5 : 4; for (const r of [4, 3]) for (const q of [-1, 0, 1]) at(skirt ? -1 : 0, q * wide, r, r > 3 ? INK : /overalls|waders|tank/.test(L.top) ? (q ? K.sleeve[0] : K.top[0]) : K.top[0]); if (/overalls|waders|tank/.test(L.top)) for (const q of [-2.5, 0, 2.5]) at(-1, q, 2, K.top[0]); if (L.top === 'stripes' || L.top === 'jersey') for (const q of [-5, -4, 4, 5]) dot(0, q, '#fff4e0');
  if (arms) arms(K);
  const H = L.hair, bald = H === 'bald', col = bald ? K.skin : H === 'buzz' ? three(mix(L.hair_color, L.skin, .35)) : K.hair, big = H === 'afro' || H === 'eighties' ? 1 : 0, hat = L.hat || 'none', B = K.hat, over = hat !== 'none' && !['sweatband', 'visor', 'party'].includes(hat);
  // what hangs down your back, or sticks out
  if (['long', 'dreads', 'mullet', 'slick'].includes(H)) { for (const r of [3, 2]) for (const q of [-1, 1]) at(-3, q * 1.5, r, r > 2 ? INK : K.hair[0]); } if (H === 'ponytail') { at(-5, 0, 2, INK); at(-5, 0, 1, K.hair[0]); at(-7, 0, 1, K.hair[0]); } if (H === 'bun' && !over) { at(-3, 0, 3, INK); at(-3, 0, 2, K.hair[1]); } if (H === 'twobuns' && !over) for (const q of [-1, 1]) { at(-1, q * 4, 2, INK); at(-1, q * 4, 1, K.hair[1]); }
  if (L.scarf === 'scarf') { at(-3, 1, 2, INK); at(-3, 1, 1, css(L.scarf_color)); }
  if (['cowboy', 'sunhat', 'bucket', 'fishing', 'tophat', 'hardhat'].includes(hat)) { const r = hat === 'cowboy' || hat === 'sunhat' ? 6 : 5; at(1, 0, r, INK); at(1, 0, r - 1, B[0]); at(1, 0, 3, B[2]); at(1, 0, 2, hat === 'tophat' ? B[0] : B[1]); }
  else if (hat === 'cap' || hat === 'visor') { at(4, 0, 3, INK); at(4, 0, 2, B[2]); at(1, 0, 4, INK); at(1, 0, 3, hat === 'cap' ? B[0] : col[0]); dot(1, 0, hat === 'cap' ? B[1] : col[1]); }
  else if (over) { const w = hat === 'chef' ? three([250, 250, 246]) : B, r = hat === 'chef' || hat === 'beret' ? 5 : 4; at(1, 0, r, INK); at(1, 0, r - 1, w[0]); at(1, 0, 1, hat === 'beanie' ? '#ffffff' : w[1]); if (hat === 'knight') for (const f of [-1, 0, 2, 3]) dot(f, 0, w[2]); }
  else {
    at(1, 0, 4 + big, INK); at(1, 0, 3 + big, col[0]); const [X, Y] = P(1, 0); dot(1, -1, col[1]);
    if (H === 'mohawk') { at(1, 0, 3, K.skin[0]); for (let f = -2; f < 5; f++) dot(f, 0, K.hair[0], 2); } if (H === 'combover' || H === 'strands') { at(1, 0, 3, K.skin[0]); for (const s of [-2, 0, 2]) for (let f = -1; f < 3; f++) dot(f, s, K.hair[0]); } if (H === 'spiky') for (let i = 0; i < 6; i++) { c.fillStyle = K.hair[0]; c.fillRect(Math.round(X + Math.cos(i * 1.05) * 4.4), Math.round(Y + Math.sin(i * 1.05) * 4.4), 1, 1); }
    if (hat === 'sweatband') for (let i = 0; i < 14; i++) { c.fillStyle = B[0]; c.fillRect(Math.round(X + Math.cos(i * .45) * 3), Math.round(Y + Math.sin(i * .45) * 3), 1, 1); } if (hat === 'party') { at(1, 0, 2, B[0]); dot(1, 0, '#ffffff'); }
  }
  if (L.extra === 'headphones') { for (let s = -4; s < 5; s++) dot(1, s, css(L.extra_color)); for (const q of [-4, 4]) at(1, q, 1, css(L.extra_color)); } if (L.glasses === 'eyepatch' || L.glasses === 'sleepmask') { if (!over) for (let s = -3; s < 4; s++) dot(s > 0 ? 0 : 2, s, css(L.glasses_color)); dot(4, L.glasses === 'eyepatch' ? 2 : 0, css(L.glasses_color), 2); } else if (L.glasses !== 'none' && !(over && hat !== 'beanie')) for (const q of [-2, 2]) dot(5, q, css(L.glasses_color));
}
