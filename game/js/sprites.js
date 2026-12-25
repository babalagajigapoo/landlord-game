// Mabel's sheets: people (24x24 frames, feet at bottom-centre), fx (centre anchor), house kit (top-left),
// and the home sheet for decorating (assets/home/home.png, top-left) with its data (data/home.json).
export const SP = { people: null, fx: null, house: null, me: null, spark: null, home: null, homeData: null, icons: null, layouts: null, quirks: null, legends: null, pets: null, bitsPeople: null, bitsLegends: null, bitsMe: null, bitsProps: null, bitsReal: null, bitsAlexis: null };

function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function sheet(name) {
  try {
    const j = await (await fetch('assets/sprites/' + name + '.json')).json();
    j.img = await loadImg('assets/sprites/' + (j.image || name + '.png'));
    return j;
  } catch (e) { return null; }
}
async function json(u) { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } }
async function homeSheet() {
  // Mabel's home.png wins as soon as it is drawn; while it still says PLACEHOLDER, Clover's stand-in drawings are used
  let j = await json('assets/home/home.json');
  if (!j || /^PLACEHOLDER/i.test(j.about || '')) { const s = await json('assets/home/standin.json'); if (s) j = s; }
  if (!j) return null;
  try { j.img = await loadImg('assets/home/' + (j.image || 'home.png')); } catch (e) { return null; }
  return j;
}
async function iconSheet() {
  const j = await json('assets/home/icons.json'); if (!j) return null;
  try { j.img = await loadImg('assets/home/' + (j.image || 'icons.png')); } catch (e) { return null; }
  return j;
}
// pets.json only when Mabel has put it in (no 404 asked for before then: a HEAD first)
async function petSheet() { try { const r = await fetch('assets/sprites/pets.json', { method: 'HEAD' }); if (!r.ok) return null; } catch (e) { return null; } return sheet('pets'); }
export async function loadSprites() {
  [SP.people, SP.fx, SP.house, SP.me, SP.spark, SP.home, SP.homeData, SP.icons, SP.layouts, SP.quirks] = await Promise.all([sheet('people'), sheet('fx'), sheet('house'), sheet('me'), sheet('spark'), homeSheet(), json('data/home.json'), iconSheet(), json('data/layouts.json'), json('data/quirks.json')]);
  SP.legends = await sheet('legends');   // Mabel's legends (Phil, the Baileys and the rest): same shape as people.json
  SP.pets = await petSheet();            // Mabel's cats and dogs (pets.js draws stand-ins until it's there)
  // the home bits (round 6): Mabel's extra poses for the main tenants, the legends and the doll tenants, and the bits' props
  [SP.bitsPeople, SP.bitsLegends, SP.bitsMe, SP.bitsProps, SP.bitsReal, SP.bitsAlexis] = await Promise.all(['bits_people', 'bits_legends', 'bits_me', 'bits_props', 'bits_real', 'alexis_blunt'].map(n => sheet(n)));   // (bits_real: Dani's own bit poses, Clover 12-23; alexis_blunt: bit 79, his porch, the cloud and his red eyes, Tansy 12-23)
  return SP;
}
// the game's own sheets first (a legend's own pose wins), then the home bits' extra poses
const PSHEETS = () => [SP.people, SP.legends, SP.bitsPeople, SP.bitsLegends, SP.bitsReal, SP.bitsAlexis];
const sheetOfAnim = name => PSHEETS().find(sh => sh && sh.anims[name]) || null;
export const sheetOfFrame = frame => PSHEETS().find(sh => sh && sh.frames[frame]) || null;
export function hasAnim(name) { return !!sheetOfAnim(name); }
// pick the frame of an animation at time t (seconds since it started)
export function animFrame(name, t) {
  const sh = sheetOfAnim(name), a = sh && sh.anims[name];
  if (!a) return null;
  let i = Math.floor(t * (a.fps || 4));
  i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length;
  return a.frames[i];
}
// draw a person frame with its feet at (x, y)
export function drawPersonFrame(ctx, frame, x, y, sx = 1, sy = 1) {
  const sh = sheetOfFrame(frame);
  const r = sh && sh.frames[frame];
  if (!r) return;
  // wider frames (Phil's hair, up to 48 px) stay centred on the body; a frame may say where its feet are: [x, y, w, h, footX]
  const w = r[2] * sx, h = r[3] * sy, ax = r[4] != null ? r[4] * sx : w / 2;
  ctx.drawImage(sh.img, r[0], r[1], r[2], r[3], Math.round(x - ax), Math.round(y - h + 1), Math.round(w), Math.round(h));
}
export function drawFx(ctx, name, x, y, alpha = 1) {
  if (!SP.fx) return;
  const r = SP.fx.frames[name]; if (!r) return;
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.drawImage(SP.fx.img, r[0], r[1], r[2], r[3], Math.round(x - r[2] / 2), Math.round(y - r[3] / 2), r[2], r[3]);
  if (alpha < 1) ctx.globalAlpha = 1;
}
export function fxAnim(name, t) {
  const a = SP.fx && SP.fx.anims[name]; if (!a) return name + '_0';
  let i = Math.floor(t * a.fps); i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length;
  return a.frames[i];
}
export function drawKit(ctx, name, x, y) {
  if (!SP.house) return [0, 0];
  const r = SP.house.frames[name]; if (!r) return [0, 0];
  ctx.drawImage(SP.house.img, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), r[2], r[3]);
  return [r[2], r[3]];
}
// a kit piece with its fabric recolored to a palette color (tenants' own bedding, couches, rugs): the piece's main hue
// (the most common colorful one) is swapped for the color's three shades, keeping light and dark
const TINTS = new Map();
function hexRgb(h) { return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); }
function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
export function tintedKit(name, color) {
  const key = name + '|' + color; if (TINTS.has(key)) return TINTS.get(key);
  const r = SP.house && SP.house.frames[name], pal = SP.homeData && SP.homeData.palette && SP.homeData.palette[color];
  if (!r || !pal) { TINTS.set(key, null); return null; }
  const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3];
  const x = c.getContext('2d'); x.drawImage(SP.house.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  const im = x.getImageData(0, 0, r[2], r[3]), d = im.data, bins = new Array(12).fill(0);
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const [h, s, l] = hsl(d[i], d[i + 1], d[i + 2]); if (s > 0.25 && l > 0.15 && l < 0.92) bins[Math.floor(h / 30) % 12]++; }
  const top = bins.indexOf(Math.max(...bins)), hue = top * 30 + 15;
  const sh = pal.map(hexRgb), near = h => Math.min(Math.abs(h - hue), 360 - Math.abs(h - hue)) <= 32;
  let lo = 1, hi = 0; const hit = [];
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) continue; const [h, s, l] = hsl(d[i], d[i + 1], d[i + 2]); if (s > 0.2 && near(h)) { hit.push([i, l]); lo = Math.min(lo, l); hi = Math.max(hi, l); } }
  const mix = (a, b, t) => a.map((v, k) => Math.round(v + (b[k] - v) * t));
  for (const [i, l] of hit) { const t = hi > lo ? (l - lo) / (hi - lo) : 0.5, rgb = t > 0.5 ? mix(sh[1], sh[0], (t - 0.5) * 2) : mix(sh[2], sh[1], t * 2); d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; }
  x.putImageData(im, 0, 0); TINTS.set(key, c); return c;
}
export function drawKitTint(ctx, name, x, y, color) { const c = color && tintedKit(name, color); if (!c) return drawKit(ctx, name, x, y); ctx.drawImage(c, Math.round(x), Math.round(y)); return [c.width, c.height]; }
export function kitSize(name) { const r = SP.house && SP.house.frames[name]; return r ? [r[2], r[3]] : [0, 0]; }
export function tileKit(ctx, name, x, y, w, h) {
  const r = SP.house && SP.house.frames[name]; if (!r) return;
  for (let yy = y; yy < y + h; yy += r[3]) for (let xx = x; xx < x + w; xx += r[2]) {
    const cw = Math.min(r[2], x + w - xx), ch = Math.min(r[3], y + h - yy);
    ctx.drawImage(SP.house.img, r[0], r[1], cw, ch, xx, yy, cw, ch);
  }
}
// a portrait canvas from a person's idle frame (head and shoulders)
export function spritePortrait(id, size) {
  const name = id + '_idle_0';
  if (!SP.people || !SP.people.frames[name]) return null;
  const r = SP.people.frames[name];
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#bfe0f2'; ctx.fillRect(0, 0, size, size);
  const s = Math.max(1, Math.floor(size / 12));
  ctx.drawImage(SP.people.img, r[0] + 5, r[1] + 7, 14, 14, Math.round((size - 14 * s) / 2), Math.round(size - 14 * s + s), 14 * s, 14 * s);
  return c;
}

// ---------------------------------------------------------------- the home sheet (decorating)
// colour names to frame names: "plaid brown" -> plaid_brown, "butter+white" -> butter_and_white
export const slug = c => String(c).toLowerCase().replace(/\+/g, '_and_').replace(/ /g, '_');
export const homeHas = name => !!(SP.home && SP.home.frames[name]);
export function homeSize(name) { const r = SP.home && SP.home.frames[name]; return r ? [r[2], r[3]] : null; }
export function drawHome(ctx, name, x, y, flip = false) {
  const r = SP.home && SP.home.frames[name]; if (!r) return false;
  const im = r[4] || SP.home.img;      // (r[4]: a frame from another picture, js/homes.js)
  if (!flip) ctx.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), r[2], r[3]);
  else { ctx.save(); ctx.translate(Math.round(x) + r[2], Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(im, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); ctx.restore(); }
  return true;
}
export function tileHome(ctx, name, x, y, w, h) {
  const r = SP.home && SP.home.frames[name]; if (!r) return false;
  for (let yy = y; yy < y + h; yy += r[3]) for (let xx = x; xx < x + w; xx += r[2]) {
    const cw = Math.min(r[2], x + w - xx), ch = Math.min(r[3], y + h - yy);
    ctx.drawImage(r[4] || SP.home.img, r[0], r[1], cw, ch, xx, yy, cw, ch);
  }
  return true;
}
// one of Mabel's 24 px shop icons (assets/home/icons.png) as a canvas, or null
export function iconCanvas(name, scale = 2) {
  const r = SP.icons && name && SP.icons.frames[name]; if (!r) return null;
  const c = document.createElement('canvas'); c.width = r[2] * scale; c.height = r[3] * scale;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(SP.icons.img, r[0], r[1], r[2], r[3], 0, 0, r[2] * scale, r[3] * scale);
  return c;
}
// a small canvas of one home or kit frame (shop and storage-box cards)
export function frameCanvas(name, kitName, scale = 2) {
  const src = name && homeHas(name) ? SP.home : (kitName && SP.house && SP.house.frames[kitName] ? SP.house : null);
  const r = src && src.frames[src === SP.home ? name : kitName]; if (!r) return null;
  const c = document.createElement('canvas'); c.width = r[2] * scale; c.height = r[3] * scale;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  x.drawImage(r[4] || src.img, r[0], r[1], r[2], r[3], 0, 0, r[2] * scale, r[3] * scale);
  return c;
}
