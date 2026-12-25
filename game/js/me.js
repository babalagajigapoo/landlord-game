// Your own little person: Mabel's paper-doll kit (me.png + me.json) and your spark (spark.png + spark.json).
// compose() follows me.json "compose" exactly like notes/art-build/me/me_compose.py: layers in order, recolour
// by exact key colours, outline, then the "over" layer. A look's ~62 frames are baked once into one strip and cached.
import { SP } from './sprites.js';

const OUTLINE = [52, 36, 56];
const PICK = { skin: 'skin', hair: 'hair_color', top: 'top_color', bottom: 'bottom_color', shoes: 'shoes_color', scarf: 'scarf_color', hat: 'hat_color', glasses: 'glasses_color', extra: 'extra_color' };
const COLOURS = ['skin', 'hair_color', 'top_color', 'bottom_color', 'shoes_color', 'hat_color', 'glasses_color', 'scarf_color', 'extra_color', 'spark'];
const OPTIONAL = new Set(['brows', 'beard', 'shoes', 'hat', 'glasses', 'scarf', 'tattoo', 'extra']);
let src = null, keyMap = null;
const cellCache = new Map(), bakeCache = new Map(), oneCache = new Map(), sparkCache = new Map();

export const ready = () => !!(SP.me && prep());
function pixels(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height); }
function prep() {
  if (src) return true;
  if (!SP.me || !SP.me.img) return false;
  src = pixels(SP.me.img);
  keyMap = {}; for (const [k, v] of Object.entries(SP.me.recolor.keys)) keyMap[v.join(',')] = k;
  return true;
}
function limit(map, n) { while (map.size > n) map.delete(map.keys().next().value); }

// ---------------------------------------------------------------- colours
export const hex = c => '#' + c.slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
export const rgb = h => { const s = String(h).replace('#', ''); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) || 0); };
export function ramp(pick, R) {
  const out = {};
  for (const [k, r] of Object.entries(R)) {
    const m = r.mix_with, t = r.amount;
    if (m === 'pick') { out[k] = pick.slice(0, 3); continue; }
    const w = m === 'white' ? [255, 255, 255] : m === 'outline' ? OUTLINE : m;
    out[k] = [0, 1, 2].map(i => Math.trunc(pick[i] * (1 - t) + w[i] * t));
  }
  return out;
}

// ---------------------------------------------------------------- looks
const clone = o => JSON.parse(JSON.stringify(o));
export function defaultLook() { return clone(SP.me.default_look); }
// fill gaps and drop anything the kit doesn't have, so an old or hand-edited save always draws
export function fixLook(l) {
  const M = SP.me, d = M.default_look, o = Object.assign(clone(d), l || {});
  if (!M.bodies[o.body]) o.body = d.body;
  if (o.bits !== 'a' && o.bits !== 'b') o.bits = d.bits;
  for (const k of ['hair', 'brows', 'eyes', 'face', 'beard', 'top', 'bottom', 'shoes', 'hat', 'glasses', 'scarf', 'tattoo', 'extra']) {
    const parts = (M.layers[k] || {}).parts || {};
    if (o[k] === 'none' && OPTIONAL.has(k)) continue;
    if (!parts[o[k]]) o[k] = d[k];
  }
  for (const k of COLOURS) if (!Array.isArray(o[k]) || o[k].length < 3) o[k] = (d[k] || [46, 42, 52]).slice();
  o.name = String(o.name || 'You').slice(0, 14);
  return o;
}
export function randomLook(keep = {}, rnd = Math.random) {
  const M = SP.me, P = M.palettes, L = M.layers;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const col = n => pick(P[n])[1].slice();
  const parts = n => Object.keys(L[n].parts);
  const lk = {
    body: pick(Object.keys(M.bodies)), bits: pick(['a', 'b']), skin: col('skin'),
    hair: pick(parts('hair')), hair_color: col('hair'),
    brows: pick(['none', 'none', 'none', ...parts('brows')]), eyes: pick(parts('eyes')), face: pick(parts('face')),
    beard: pick([...Array(4).fill('none'), ...parts('beard')]),
    top: pick(parts('top')), top_color: col('cloth'), bottom: pick(parts('bottom')), bottom_color: col('cloth'),
    shoes: pick([...parts('shoes'), 'none']), shoes_color: col('cloth'),
    hat: pick([...Array(4).fill('none'), ...parts('hat')]), hat_color: col('cloth'),
    glasses: pick([...Array(3).fill('none'), ...parts('glasses')]), glasses_color: col('cloth'),
    scarf: pick([...Array(5).fill('none'), ...parts('scarf')]), scarf_color: col('cloth'),
    extra: L.extra ? pick([...Array(8).fill('none'), ...parts('extra')]) : 'none', extra_color: col('cloth'),
    tattoo: pick([...Array(5).fill('none'), ...parts('tattoo')]), spark: col('spark'), name: 'You'
  };
  if (lk.bottom === 'boxers' && rnd() < 0.6) lk.bottom = 'pants';
  return Object.assign(lk, keep);
}
// Grandma, from the same kit: gray bun, glasses, a purple cardigan, slippers, a round older body
export const GRANDMA_LOOK = {
  body: 'round', bits: 'a', skin: [246, 194, 168], hair: 'bun', hair_color: [170, 170, 182], brows: 'none', eyes: 'tired', face: 'blush', beard: 'none',
  top: 'cardigan', top_color: [154, 106, 192], bottom: 'long_skirt', bottom_color: [106, 74, 138], shoes: 'slippers', shoes_color: [240, 130, 170],
  hat: 'none', hat_color: [220, 64, 70], glasses: 'specs', glasses_color: [140, 90, 60], scarf: 'none', scarf_color: [250, 206, 70], tattoo: 'none', spark: [255, 110, 180], name: 'Grandma'
};

// ---------------------------------------------------------------- compose
function cell(ci, pick) {
  const key = ci + '|' + (pick ? pick.join(',') : '');
  let c = cellCache.get(key); if (c) return c;
  const [x0, y0, w, h] = SP.me.cells[ci], d = new Uint8ClampedArray(w * h * 4), S = src.data, SW = src.width;
  const rp = pick && ramp(pick, SP.me.recolor.ramp);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((y0 + y) * SW + x0 + x) * 4, o = (y * w + x) * 4;
    let r = S[i], g = S[i + 1], b = S[i + 2]; const a = S[i + 3];
    if (a && rp) { const k = keyMap[r + ',' + g + ',' + b]; if (k) [r, g, b] = rp[k]; }
    d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a;
  }
  c = { w, h, d }; cellCache.set(key, c); limit(cellCache, 4000);
  return c;
}
function over(buf, c, ox, oy) {
  for (let y = 0; y < c.h; y++) {
    const Y = oy + y; if (Y < 0 || Y >= 24) continue;
    for (let x = 0; x < c.w; x++) {
      const X = ox + x; if (X < 0 || X >= 24) continue;
      const s = (y * c.w + x) * 4, sa = c.d[s + 3]; if (!sa) continue;
      const o = (Y * 24 + X) * 4;
      if (sa === 255 || !buf[o + 3]) { buf[o] = c.d[s]; buf[o + 1] = c.d[s + 1]; buf[o + 2] = c.d[s + 2]; buf[o + 3] = sa; continue; }
      const a = sa / 255, da = buf[o + 3] / 255, oa = a + da * (1 - a);
      for (let k = 0; k < 3; k++) buf[o + k] = Math.round((c.d[s + k] * a + buf[o + k] * da * (1 - a)) / oa);
      buf[o + 3] = Math.round(oa * 255);
    }
  }
}
function choice(layer, look, kind, crude) {
  if (layer === 'hair' || layer === 'hair_back') return look.hair;
  if (layer === 'body') return 'body';
  if (layer === 'bits') return /*[full*/(kind === 'bare' && crude) ? look.bits : /*full]*/'none';
  if (layer === 'towel') return (kind === 'bare' && !crude) ? (look.bits === 'a' ? 'chest' : 'waist') : 'none';
  if (layer === 'prop') return 'prop';
  if (layer === 'over') return 'over';
  return look[layer] == null ? 'none' : look[layer];
}
// Phil and the Baileys (Kelly's real family) carry look.dressed: their bare and shower frames are the standing one, in clothes.
// Hard rule, no setting turns it off. frameBuf and bake both go through this, so a strip records what it really holds.
export const frameKind = i => SP.me.frame_kind[i];
export const animNames = () => Object.keys(SP.me.anims);
const UNDRESSED = /^(bare|shower)$/;
export const shownIndex = (look, i) => (look && look.dressed && UNDRESSED.test(SP.me.frame_kind[i])) ? SP.me.frames.indexOf('idle_0') : i;
function frameBuf(look, i, crude) {
  if (look.dressed && /^(bare|shower)$/.test(SP.me.frame_kind[i])) i = SP.me.frames.indexOf('idle_0');
  if (look.dressed) crude = false;
  const M = SP.me, kind = M.frame_kind[i], body = look.body, buf = new Uint8ClampedArray(24 * 24 * 4);
  // a sweatband, visor or party hat keeps the hair whole; overalls, scrubs and waders cover what's under them
  const hp = M.layers.hat && M.layers.hat.parts[look.hat], cut = look.hat && look.hat !== 'none' && !(hp && hp.keeps_hair);
  const tp = M.layers.top && M.layers.top.parts[look.top], covered = new Set(tp && kind === 'dressed' ? tp.covers || [] : []);
  for (const layer of M.order) {
    if (covered.has(layer)) continue;
    const ch = choice(layer, look, kind, crude);
    if (!ch || ch === 'none') continue;
    const L = M.layers[layer], part = L.parts[ch]; if (!part) continue;
    const cells = (layer === 'hair' && cut && part.cells_hat) ? part.cells_hat : part.cells;
    const arr = cells && cells[body]; if (!arr) continue;
    const ci = arr[i * 3]; if (ci == null || ci < 0) continue;
    over(buf, cell(ci, L.recolor ? look[PICK[L.recolor]] : null), arr[i * 3 + 1], arr[i * 3 + 2]);
  }
  const ring = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    if (buf[(y * 24 + x) * 4 + 3]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && X < 24 && Y >= 0 && Y < 24 && buf[(Y * 24 + X) * 4 + 3]) { ring.push((y * 24 + x) * 4); break; } }
  }
  for (const o of ring) { buf[o] = OUTLINE[0]; buf[o + 1] = OUTLINE[1]; buf[o + 2] = OUTLINE[2]; buf[o + 3] = 255; }
  const ov = (M.layers.over.parts.over.cells || {})[body];
  if (ov && ov[i * 3] >= 0) over(buf, cell(ov[i * 3], null), ov[i * 3 + 1], ov[i * 3 + 2]);
  return buf;
}
const lookKey = (look, crude) => COLOURS.concat(['body', 'bits', 'hair', 'brows', 'eyes', 'face', 'beard', 'top', 'bottom', 'shoes', 'hat', 'glasses', 'scarf', 'tattoo', 'extra', 'dressed']).map(k => String(look[k])).join('/') + (crude ? '!' : '');
// all frames of a look in one 24-high strip (frame i at x = i*24)
export function bake(look, crude = true) {
  if (!ready()) return null;
  const key = lookKey(look, crude);
  let b = bakeCache.get(key); if (b) return b;
  const n = SP.me.frames.length;
  b = document.createElement('canvas'); b.width = 24 * n; b.height = 24;
  const ctx = b.getContext('2d');
  for (let i = 0; i < n; i++) ctx.putImageData(new ImageData(frameBuf(look, i, crude), 24, 24), i * 24, 0);
  b._kinds = SP.me.frames.map((_, i) => SP.me.frame_kind[shownIndex(look, i)]); b._crude = !!crude && !look.dressed;   // what each frame really shows (the protected test reads it)
  bakeCache.set(key, b); limit(bakeCache, 10);
  return b;
}
// one frame on its own (creator tiles, portraits)
export function oneFrame(look, fname = 'idle_0', crude = false) {
  if (!ready()) return null;
  const i = SP.me.frames.indexOf(fname), key = lookKey(look, crude) + '#' + i;
  let c = oneCache.get(key); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 24;
  c.getContext('2d').putImageData(new ImageData(frameBuf(look, Math.max(0, i), crude), 24, 24), 0, 0);
  c._kind = SP.me.frame_kind[shownIndex(look, Math.max(0, i))];                // what it really shows (the protected test reads it)
  oneCache.set(key, c); limit(oneCache, 400);
  return c;
}
// frame index (into the strip) and mirror flag of an anim at time t
export function meFrame(anim, t) {
  const A = SP.me.anims, a = A[anim] || A.idle;
  let i = Math.floor(Math.max(0, t) * (a.fps || 4));
  i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length;
  return [a.frames[i], !!a.mirror_of];
}
export const hasMeAnim = n => !!(SP.me && SP.me.anims[n]);
// feet (bottom-centre) at (x, y), like people.png
export function drawMeFrame(ctx, strip, fi, flip, x, y) {
  if (!strip) return;
  if (window.__meSpy) window.__meSpy(strip, fi);
  const X = Math.round(x), Y = Math.round(y - 23);
  if (!flip) { ctx.drawImage(strip, fi * 24, 0, 24, 24, X - 12, Y, 24, 24); return; }
  ctx.save(); ctx.translate(X, 0); ctx.scale(-1, 1); ctx.drawImage(strip, fi * 24, 0, 24, 24, -12, Y, 24, 24); ctx.restore();
}
// head-and-shoulders portrait, cropped exactly like the tenants' (spritePortrait)
export function lookPortrait(look, size = 56, blink = false, bg = '#bfe0f2') {
  const fr = oneFrame(look, blink ? 'blink_0' : 'idle_0');
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size); }
  if (!fr) return c;
  // tenants are cropped from row 7; tall hair (a bun, an afro, a top hat) starts higher, so start at the hair
  const d = fr.getContext('2d').getImageData(5, 0, 14, 8).data; let top = 7;
  for (let y = 0; y < 8 && top === 7; y++) for (let x = 0; x < 14; x++) if (d[(y * 14 + x) * 4 + 3]) { top = Math.max(3, Math.min(7, y - 1)); break; }
  const s = Math.max(1, Math.floor(size / 12));
  ctx.drawImage(fr, 5, top, 14, 14, Math.round((size - 14 * s) / 2), Math.round(size - 14 * s + s), 14 * s, 14 * s);
  return c;
}

// ---------------------------------------------------------------- the spark (any colour, same ramp rule)
function sparkSheet(col) {
  const key = hex(col);
  let c = sparkCache.get(key); if (c) return c;
  const J = SP.spark, px = pixels(J.img), d = px.data, km = {};
  for (const [k, v] of Object.entries(J.recolor.keys)) km[v.join(',')] = k;
  const rp = ramp(col, J.recolor.ramp);
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const k = km[d[i] + ',' + d[i + 1] + ',' + d[i + 2]]; if (k) [d[i], d[i + 1], d[i + 2]] = rp[k]; }
  c = document.createElement('canvas'); c.width = px.width; c.height = px.height; c.getContext('2d').putImageData(px, 0, 0);
  sparkCache.set(key, c); limit(sparkCache, 8);
  return c;
}
export const sparkReady = () => !!(SP.spark && SP.spark.img);
export function sparkFrame(anim, t) {
  const a = SP.spark.anims[anim]; if (!a) return anim;
  let i = Math.floor(Math.max(0, t) * a.fps);
  i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length;
  return a.frames[i];
}
export const sparkLen = anim => { const a = SP.spark.anims[anim]; return a ? a.frames.length / a.fps : 0; };
// draw a spark piece by its anchor (bottom-centre / top-centre / centre / tile = top-left)
export function drawSpark(ctx, col, name, x, y, alpha = 1) {
  if (!sparkReady()) return;
  const r = SP.spark.frames[name]; if (!r) return;
  const an = SP.spark.anchors[name] || 'center', [sx, sy, w, h] = r;
  let X = x - w / 2, Y = y - h / 2;
  if (an === 'bottom-center') Y = y - h + 1; else if (an === 'top-center') Y = y; else if (an === 'tile') { X = x; Y = y; }
  if (alpha < 1) ctx.globalAlpha = Math.max(0, alpha);
  ctx.drawImage(sparkSheet(col), sx, sy, w, h, Math.round(X), Math.round(Y), w, h);
  if (alpha < 1) ctx.globalAlpha = 1;
}
export const sparkSize = name => { const r = SP.spark && SP.spark.frames[name]; return r ? [r[2], r[3]] : [0, 0]; };
