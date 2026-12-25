// The little-world stage (Clover, 2026-12-23). One scene file = one short funny bit, played on a 128 x 96 set
// drawn with the game's own sheets (sprites.js, me.js, house.png, bits_*), so the same scene files can later play
// inside the real houses. Nothing here draws a page: play.html and strip.html do that.
//
//   import * as ST from './stage.js';
//   await ST.ready();                       // the game's sheets
//   const def = await ST.loadScene(32);     // ../scenes/032.js (+ its art folders)
//   const s = ST.makeScene(def, seed);      // a fresh run: same seed = same pictures
//   s.step(1 / 60); ST.draw(ctx, s, 3);     // advance, then draw at 3x
//
// Time only moves in fixed steps (STEP), never by the clock, and every "random" is s.rnd(), so a scene plays the
// same on the strip, the play page and later in the houses.
//
// What a scene gets (on top of the brief's list):
//   header: set, cast, art, look: n (a room's look, 0-4), front: n (house front 0-7), season: 'fall', close: true | [x, y]
//   people: a.at a.face a.pose a.walk a.hop a.hold a.drop a.lean a.squash a.hide a.show a.look a.blink a.z a.fade a.shadow(false)
//           a.hand('high'|'left'|'right') a.head()   s.person('roll:7', x, y) adds one mid-scene   s.pet('dog_mid_gold', x, y)
//   things: s.prop(name, x, y): .frame .to .toss .spin .shake .z .face('left') .mirror .fade .remove   s.cord(from, to, {color, sag, z})
//   set:    s.set.furniture(name|role, x, y, {z, flip, layer}) s.set.remove(role) s.set.get(role)  roles: couch tv fridge counter sink upper
//           chair lamp picture bed basin toilet plant tree bush flowerbed lamp_post bench mailbox hydrant fence_wood fence_white chimney vent
//   world:  s.night(on, darkness 0-1, 0.5) s.cut(set, {look}) s.rain() s.wind(dir) s.season(name) s.fall() s.dark(a, secs) s.cam(x, secs) s.zoom(k, secs, x, y) s.shake(px, secs)
//   fx:     s.glow(color, a, x, y, r) s.pic(who, [pictures], secs, {cross}) s.say(who, text, secs) s.sfx(name) s.puff(x, y) s.sparks(x, y) s.icon('exclaim'|'question'|'heart'|'anger'|'sweat'|'zzz'|'note', x, y, secs)
//   time:   yield secs, yield* s.all(g1, g2), s.go(gen) runs alongside, yield* s.wait(thread), s.rnd()
//   LINES has every set's floor and street lines.
import { SP, loadSprites, drawKit, kitSize, tileKit, drawFx, fxAnim } from '../sprites.js';
import * as ME from '../me.js';
import { drawBubble, FONT, INK } from '../pixel.js';

export const W = 128, H = 96, STEP = 1 / 60;
const SHADOW = a => `rgba(43,35,64,${a.toFixed(3)})`;
const BASE = new URL('./', import.meta.url);

// ------------------------------------------------------------------------------------------------ loading
let _ready = null; const EXTRA = { town: null, stage: null };
export function ready() {
  return _ready || (_ready = (async () => {
    if (!SP.house) await loadSprites();
    EXTRA.town = SP.town || await sheet(new URL('../../assets/sprites/town.json', BASE), new URL('../../assets/sprites/', BASE));
    try { await document.fonts.load('16px SlumPixel'); } catch (e) { }
    return SP;
  })());
}
// (Clover, in the game) the scenes' art comes in packs (one sheet per group): addPack(json, img) makes each kit in it loadable
export function addPack(P, im) {
  for (const [name, k] of Object.entries(P.kits)) { for (const sh of ['me', 'people', 'props']) if (k[sh]) k[sh].img = im; ARTS.set(name, Promise.resolve({ name, me: k.me || null, people: k.people || null, props: k.props || null })); }
  if (P.stage && !EXTRA.stage) { P.stage.img = im; EXTRA.stage = P.stage; }
}
function img(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function sheet(url, dir) {
  try { const r = await fetch(url); if (!r.ok) return null; const j = await r.json(); j.img = await img(new URL(j.image || String(url).split('/').pop().replace('.json', '.png'), dir)); return j; }
  catch (e) { return null; }
}
// an animator's art folder: W/art/<name>/out/ bits_me, bits_people, bits_props (only their NEW frames)
const ARTS = new Map();
export function loadArt(name) { return ARTS.get(name) || Promise.resolve({ name, me: null, people: null, props: null }); }
export const pad3 = n => String(n).padStart(3, '0');
export async function prepDef(def) { def._art = await Promise.all((def.art || []).map(loadArt)); return def; }
export async function loadScene(n, dir = 'scenes') {
  const mod = await import(new URL(`../${dir === 'test' ? 'stage/test' : 'scenes'}/${pad3(n)}.js`, BASE).href);
  const def = mod.default; def.n = def.n || n;
  def._art = await Promise.all((def.art || []).map(loadArt));
  return def;
}

// ------------------------------------------------------------------------------------------------ randomness
export function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ease = { linear: t => t, in: t => t * t, out: t => 1 - (1 - t) * (1 - t), inout: t => t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t), back: t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2) };
const easeOf = e => typeof e === 'function' ? e : ease[e || 'inout'] || ease.inout;

// ------------------------------------------------------------------------------------------------ the sheets a scene can use
// people sheets (sets like dot, roni, phil, bob): the scene's art first, then the game's own, then the town walkers
const peopleSheets = sc => [...sc.art.map(a => a.people), SP.people, SP.legends, SP.bitsPeople, SP.bitsLegends, SP.bitsReal, EXTRA.town].filter(Boolean);
const dollSheets = sc => [...sc.art.map(a => a.me), SP.bitsMe].filter(Boolean);
const propSheets = sc => [...sc.art.map(a => a.props), SP.bitsProps].filter(Boolean);
// the game's stand-ins (bits.js): a pose nobody drew yet falls back to one everybody has
const STANDIN = {
  dance: ['jump', 'talk'], freeze: ['idle@0'], slide: ['walk_D@0'], strum: ['talk'], phone: ['talk'], vacuum: ['walk_D', 'cook'], sweep: ['walk_D', 'cook'],
  swing: ['point_D', 'cook'], eat_stand: ['fridge'], eat_sit: ['sit'], taste: ['fridge'], reach_up: ['point_D'], point_thumb: ['hi5_ask', 'point_D'], smack: ['point_D'], tug: ['point_D'], push: ['point_D'],
  crouch: ['land'], kneel: ['land'], squat: ['land'], lie_couch: ['sleep'], stuck: ['shiver'], fan: ['shiver'], stand_on: ['freeze', 'idle'], blanket_walk: ['walk_D'], blanket_sit: ['sit'],
  carry_walk: ['walk_D'], peek: ['idle@0'], hug_sway: ['idle'], flex: ['jump', 'point_D'], wave: ['hi5_ask', 'wave', 'point_D'], reach_sit: ['sit'], fold: ['cook'], brush: ['cook'], read: ['sit'],
  drum: ['cook'], wipe: ['cook'], jumpback: ['freeze', 'shiver'], hi5_ask: ['wave', 'point_D'], hi5_self: ['wave', 'jump', 'point_D'], look: ['idle@0'], still: ['idle@0']
};
const sideOf = sc => { if (sc._side) return sc._side; const s = new Set(['crouch']); for (const sh of [...dollSheets(sc), ...peopleSheets(sc)]) for (const n of (sh && sh.side_view) || []) s.add(n); return (sc._side = s); };
// the frame of anim a at time t (fps / loop / once / a fixed frame)
function pick(a, t, o) {
  const n = a.frames.length; if (o.frame != null) return a.frames[Math.max(0, Math.min(n - 1, o.frame))];
  let i = Math.floor(Math.max(0, t) * (o.hz || a.fps || 4) + 1e-6);
  return a.frames[(o.once || a.loop === false) ? Math.min(i, n - 1) : i % n];
}
// a look's frames from a bits_me-shaped sheet, composed the way bits.js composes them (no bare, no towel: always dressed)
const OUTLINE = [52, 36, 56], PICK = { skin: 'skin', hair: 'hair_color', top: 'top_color', bottom: 'bottom_color', shoes: 'shoes_color', scarf: 'scarf_color', hat: 'hat_color', glasses: 'glasses_color', extra: 'extra_color' };
function dollPrep(M) {
  if (M._src) return true; if (!M || !M.img) return false;
  const c = document.createElement('canvas'); c.width = M.img.width; c.height = M.img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(M.img, 0, 0);
  M._src = x.getImageData(0, 0, c.width, c.height); M._keys = {}; for (const [k, v] of Object.entries(M.recolor.keys)) M._keys[v.join(',')] = k; M._cells = new Map(); return true;
}
function dollCell(M, ci, pk) {
  const key = ci + '|' + (pk ? pk.join(',') : ''); let c = M._cells.get(key); if (c) return c;
  const [x0, y0, w, h] = M.cells[ci], d = new Uint8ClampedArray(w * h * 4), Sd = M._src.data, SW = M._src.width, rp = pk && ME.ramp(pk, M.recolor.ramp);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y0 + y) * SW + x0 + x) * 4, o = (y * w + x) * 4; let r = Sd[i], g = Sd[i + 1], b = Sd[i + 2]; const a = Sd[i + 3]; if (a && rp) { const k = M._keys[r + ',' + g + ',' + b]; if (k) [r, g, b] = rp[k]; } d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a; }
  c = { w, h, d }; M._cells.set(key, c); if (M._cells.size > 4000) M._cells.delete(M._cells.keys().next().value); return c;
}
function dollOver(buf, c, ox, oy) {
  for (let y = 0; y < c.h; y++) { const Y = oy + y; if (Y < 0 || Y >= 24) continue;
    for (let x = 0; x < c.w; x++) { const X = ox + x; if (X < 0 || X >= 24) continue; const s = (y * c.w + x) * 4, sa = c.d[s + 3]; if (!sa) continue; const o = (Y * 24 + X) * 4;
      if (sa === 255 || !buf[o + 3]) { buf[o] = c.d[s]; buf[o + 1] = c.d[s + 1]; buf[o + 2] = c.d[s + 2]; buf[o + 3] = sa; continue; }
      const a = sa / 255, da = buf[o + 3] / 255, oa = a + da * (1 - a); for (let k = 0; k < 3; k++) buf[o + k] = Math.round((c.d[s + k] * a + buf[o + k] * da * (1 - a)) / oa); buf[o + 3] = Math.round(oa * 255); } }
}
function dollFrame(M, look, i) {
  const body = look.body, buf = new Uint8ClampedArray(24 * 24 * 4);
  const hp = M.layers.hat && M.layers.hat.parts[look.hat], cut = look.hat && look.hat !== 'none' && !(hp && hp.keeps_hair);
  const tp = M.layers.top && M.layers.top.parts[look.top], covered = new Set(tp ? tp.covers || [] : []);
  for (const layer of M.order) {
    if (covered.has(layer) || layer === 'bits' || layer === 'towel' || layer === 'over') continue;
    const ch = layer === 'hair' || layer === 'hair_back' ? look.hair : layer === 'body' ? 'body' : layer === 'prop' ? 'prop' : look[layer];
    if (!ch || ch === 'none') continue;
    const L = M.layers[layer], part = L && L.parts[ch]; if (!part) continue;
    const cells = (layer === 'hair' && cut && part.cells_hat) ? part.cells_hat : part.cells, arr = cells && cells[body]; if (!arr) continue;
    const ci = arr[i * 3]; if (ci == null || ci < 0) continue;
    dollOver(buf, dollCell(M, ci, L.recolor ? look[PICK[L.recolor]] : null), arr[i * 3 + 1], arr[i * 3 + 2]);
  }
  const ring = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { if (buf[(y * 24 + x) * 4 + 3]) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && X < 24 && Y >= 0 && Y < 24 && buf[(Y * 24 + X) * 4 + 3]) { ring.push((y * 24 + x) * 4); break; } } }
  for (const o of ring) { buf[o] = OUTLINE[0]; buf[o + 1] = OUTLINE[1]; buf[o + 2] = OUTLINE[2]; buf[o + 3] = 255; }
  const ov = M.layers.over && M.layers.over.parts.over && (M.layers.over.parts.over.cells || {})[body]; if (ov && ov[i * 3] >= 0) dollOver(buf, dollCell(M, ov[i * 3], null), ov[i * 3 + 1], ov[i * 3 + 2]);
  return buf;
}
// one strip per look per sheet, in rows of SROW frames (a phone may not draw a picture wider than about 16,000), each frame composed the first time it's drawn
const SROW = 64;
function dollStrip(actor, M) {
  if (!dollPrep(M)) return null;
  const m = actor._strips || (actor._strips = new Map()); let b = m.get(M);
  if (!b) { b = document.createElement('canvas'); b.width = 24 * Math.min(SROW, M.frames.length); b.height = 24 * Math.ceil(M.frames.length / SROW); b._done = new Set(); m.set(M, b); }
  return b;
}
function dollStripFrame(actor, M, fi) { const b = dollStrip(actor, M); if (!b) return null; if (!b._done.has(fi)) { b._done.add(fi); b.getContext('2d').putImageData(new ImageData(dollFrame(M, actor.lk, fi), 24, 24), fi % SROW * 24, Math.floor(fi / SROW) * 24); } return b; }

// ------------------------------------------------------------------------------------------------ who's who
const MAIN5 = ['dot', 'roni', 'gerald', 'lonnie', 'feather'];
const hasSet = (sc, set) => peopleSheets(sc).some(sh => sh.anims[set + '_idle']);
const REDDISH = c => c && c[0] > 150 && c[1] < 110 && c[2] < 110;
// a rolled grown-up: any body, skin, clothes; never a red cap (only Dot wears one)
export function rollLook(n) {
  const r = rng(n * 7919 + 17), lk = ME.randomLook({}, r);
  if (lk.hat !== 'none' && REDDISH(lk.hat_color)) lk.hat_color = [70, 110, 170];
  if (lk.bottom === 'boxers') lk.bottom = 'pants';
  lk.dressed = true; lk.name = 'Roll ' + n; return lk;
}
function castOne(sc, c) {
  if (typeof c === 'object') return { look: Object.assign({}, c, { dressed: true }) };
  const s = String(c);
  if (s.startsWith('roll:')) return { look: rollLook(+s.slice(5) || 1) };
  if (s.startsWith('pet:')) return { pet: s.slice(4) };
  if (s === 'grandma') return { look: Object.assign({}, ME.GRANDMA_LOOK, { dressed: true }) };
  if (s === 'me') return { look: Object.assign(ME.defaultLook(), { dressed: true }) };
  if (hasSet(sc, s)) return { set: s };
  return { look: rollLook(s.length * 31 + s.charCodeAt(0)) };
}

// ------------------------------------------------------------------------------------------------ people (and pets)
class Actor {
  constructor(sc, spec, id) {
    this.sc = sc; this.id = id; this.set = spec.set || null; this.lk = spec.look || null; this.petSet = spec.pet || null;
    this.x = 64; this.y = 74; this.dir = 'down'; this.pn = 'idle'; this.po = {}; this.pt = 0; this.walking = null;
    this.lift = 0; this._lean = 0; this._squash = 0; this.hidden = false; this.held = null; this.zv = 0; this.blinkAt = -9; this.alpha = 1;
  }
  get isPet() { return !!this.petSet; }
  at(x, y = this.y) { this.x = x; this.y = y; return this; }
  face(d) { this.dir = d; return this; }
  pose(name, o = {}) { this.pn = name || 'idle'; this.po = o; this.pt = 0; return this; }
  z(n) { this.zv = n; return this; }
  lean(px = 0) { this._lean = px; return this; }
  squash(px = 0) { this._squash = px; return this; }
  hide() { this.hidden = true; return this; }
  show() { this.hidden = false; return this; }
  fade(a) { this.alpha = a; return this; }
  shadow(on = true) { this.noShadow = !on; return this; }
  // the deadpan: face the player, stand still, blink
  look() { this.dir = 'down'; this.pose('idle', { frame: 0 }); this.blinkAt = this.sc.t + 0.35; return this; }
  blink() { this.blinkAt = this.sc.t; return this; }
  // change a rolled/doll look mid-scene (a haircut, a hat on): a.relook({ hair: 'mullet' })
  relook(o) { if (this.lk) { Object.assign(this.lk, o); this._strips = null; this._me = null; } return this; }
  *walk(x, y = this.y, o = {}) {
    const sp = o.speed || (this.isPet ? 30 : 22), keep = this.pn === 'walk' ? 'idle' : this.pn, keepO = this.po;
    const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy); if (d < 0.01) return;
    if (!o.keepFace) this.dir = Math.abs(dx) >= Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    this.pose(o.pose || 'walk', o.hz ? { hz: o.hz } : {});
    const x0 = this.x, y0 = this.y, T = d / sp; let t = 0;
    while (t < T) { t = Math.min(T, t + STEP); this.x = x0 + dx * t / T; this.y = y0 + dy * t / T; yield 0; }
    this.x = x; this.y = y;
    if (o.end !== false) this.pose(o.then || keep, o.then ? {} : keepO);
  }
  *hop(h = 4, secs = 0.4) {
    let t = 0; while (t < secs) { t += STEP; const k = Math.min(1, t / secs); this.lift = 4 * h * k * (1 - k); this._squash = k < 0.25 ? -1 : 0; yield 0; }
    this.lift = 0; this._squash = 1; yield 0.08; this._squash = 0;
  }
  hold(prop, o = {}) { if (prop.heldBy && prop.heldBy !== this) prop.heldBy.held = null; if (this.held && this.held !== prop) this.held.heldBy = null; this.held = prop; prop.heldBy = this; prop.hand = o.hand || 'high'; prop._move = null; return this; }
  drop(x, y) { const p = this.held; if (!p) return null; const h = this.hand(p.hand); p.heldBy = null; this.held = null; p.x = x != null ? x : (h ? h[0] : this.x); p.y = y != null ? y : this.y + 1; p.flip = this.dir === 'left'; return p; }
  // what's drawn now: { img, r:[sx,sy,w,h], ax, flip, hands }
  frame() { return this.isPet ? petFrame(this) : this.set ? sheetFrame(this) : dollFrameNow(this); }
  // the hand point in the world (higher / left / right hand), or null
  hand(which = 'high') {
    const f = this._f || this.frame(); if (!f) return null;
    const hs = f.hands && f.hands.length ? f.hands : [[f.ax + (f.flip ? -4 : 4), Math.round(f.r[3] * 0.58)]];
    const top = Math.round(this.y - this.lift) - f.r[3] + 1, X = Math.round(this.x);
    const pts = hs.map(k => [f.flip ? X + (f.r[2] - f.ax) - 1 - k[0] : X - f.ax + k[0], top + k[1]]);
    if (which === 'left') return pts.reduce((a, b) => b[0] < a[0] ? b : a);
    if (which === 'right') return pts.reduce((a, b) => b[0] > a[0] ? b : a);
    return pts.reduce((a, b) => b[1] < a[1] ? b : a);
  }
  head() { const f = this._f || this.frame(); return [Math.round(this.x), Math.round(this.y - this.lift) - (f ? f.r[3] : 24) + 4]; }
}
// facing turns a pose name into its direction version (walk -> walk_left), or says to mirror a side pose
const dirPose = (n, dir) => n === 'walk' ? 'walk_' + dir : n.replace('_D', '_' + dir);
function cands(a) {
  const n = a.pn, out = [[n, false]];
  if (n === 'walk' || /_D$/.test(n)) out[0] = [dirPose(n, a.dir), false];
  if (n === 'idle' && a.dir !== 'down') out.unshift(['walk_' + a.dir, true]);
  for (const c of STANDIN[n] || []) { const [n0, still] = c.split('@'); out.push([dirPose(n0, a.dir), still != null]); }
  out.push(['idle', false]); return out;
}
function sheetFrame(a) {
  const sc = a.sc, sheets = peopleSheets(sc), side = sideOf(sc), blink = sc.t >= a.blinkAt && sc.t < a.blinkAt + 0.14;
  for (const [n0, still] of blink ? [['blink', false], ...cands(a)] : cands(a)) {
    let n = n0, mirror = false;
    if (n === 'point_down' || n === 'point_up') n = 'point_right';
    for (const sh of sheets) {
      let an = sh.anims[a.set + '_' + n];
      if (!an && n === 'walk_left' && sh.anims[a.set + '_walk_right']) { an = sh.anims[a.set + '_walk_right']; mirror = true; }
      if (!an) continue;
      const fr = pick(an, still ? 0 : a.pt, still ? { frame: 0 } : a.po), r = sh.frames[fr]; if (!r) continue;
      const flip = mirror || (side.has(n) && a.dir === 'left');
      return { img: sh.img, r, ax: r[4] != null ? r[4] : r[2] / 2, flip, hands: sh.hands && sh.hands[fr], name: n };
    }
  }
  return null;
}
function dollFrameNow(a) {
  const sc = a.sc, side = sideOf(sc), blink = sc.t >= a.blinkAt && sc.t < a.blinkAt + 0.14;
  for (const [n, still] of blink ? [['blink', false], ...cands(a)] : cands(a)) {
    for (const M of dollSheets(sc)) {
      const an = M.anims[n]; if (!an) continue;
      const f0 = pick(an, still ? 0 : a.pt, still ? { frame: 0 } : a.po), fi = typeof f0 === 'number' ? f0 : M.frames.indexOf(f0); if (fi < 0) continue;
      const strip = dollStripFrame(a, M, fi); if (!strip) continue;
      const hh = M.hands && M.hands[a.lk.body];
      return { img: strip, r: [fi % SROW * 24, Math.floor(fi / SROW) * 24, 24, 24], ax: 12, flip: side.has(n) && a.dir === 'left', hands: hh && hh[fi], name: n };
    }
    if (ME.hasMeAnim(n) && ME.ready()) {
      const strip = a._me || (a._me = ME.bake(a.lk, false)); if (!strip) continue;
      const A = SP.me.anims[n]; let fi; let mir = !!A.mirror_of;
      if (still) fi = A.frames[0]; else { const f = pick(A, a.pt, a.po); fi = typeof f === 'number' ? f : SP.me.frames.indexOf(f); }
      if (typeof fi !== 'number') fi = SP.me.frames.indexOf(fi);
      return { img: strip, r: [fi * 24, 0, 24, 24], ax: 12, flip: mir, hands: null, name: n };
    }
  }
  return null;
}
function petFrame(a) {
  const P = SP.pets; if (!P) return null; const s = a.petSet;
  let n = a.pn === 'walk' ? 'walk_' + a.dir : a.pn, mirror = false;
  let an = P.anims[s + '_' + n];
  if (!an && a.pn === 'idle' && (a.dir === 'left' || a.dir === 'right')) { an = P.anims[s + '_walk_' + a.dir]; if (an) { const r = P.frames[an.frames[0]]; return { img: P.img, r, ax: r[4] != null ? r[4] : r[2] / 2, flip: false, hands: [[Math.round(r[2] / 2) + (a.dir === 'left' ? -5 : 5), r[3] - 9]] }; } }
  if (!an) an = P.anims[s + '_idle'];
  if (!an) return null;
  const fr = pick(an, a.pt, a.po), r = P.frames[fr];
  mirror = a.dir === 'left' && !/_left$/.test(n) && a.pn !== 'walk';
  return { img: P.img, r, ax: r[4] != null ? r[4] : r[2] / 2, flip: mirror, hands: [[Math.round(r[2] / 2) + (mirror ? -5 : 5), r[3] - 9]] };
}

// ------------------------------------------------------------------------------------------------ things
// a prop: from the art folders' bits_props, then the game's bits_props, then any house.png piece
class Prop {
  constructor(sc, name, x, y) { this.sc = sc; this.name = name; this.x = x; this.y = y; this.lift = 0; this.fi = null; this.t0 = sc.t; this.rate = 0; this.ang = 0; this.shakeT = -9; this.zv = 0; this.flip = false; this.heldBy = null; this.hand = 'high'; this.gone = false; this.alpha = 1; this.shadow = false; this.find(); }
  find() {
    for (const P of propSheets(this.sc)) { const d = P.props && P.props[this.name]; if (d) { this.P = P; this.d = d; return; } }
    const kn = KIT[this.name] || this.name; if (pieceRect(kn)) { this.kit = kn; return; }
    this.sc.warn(`no prop called "${this.name}"`);
  }
  frame(i) { this.fi = i; return this; }
  spin(rate = 1) { this.rate = rate; return this; }
  shake(secs = 0.4) { this.shakeT = this.sc.t + secs; return this; }
  z(n) { this.zv = n; return this; }
  face(d) { this.flip = d === 'left'; return this; }
  mirror(b = true) { this.flip = !!b; return this; }
  remove() { this.gone = true; if (this.heldBy) { this.heldBy.held = null; this.heldBy = null; } return this; }
  fade(a) { this.alpha = a; return this; }
  *to(x, y, secs = 0.5, e) { const f = easeOf(e), x0 = this.x, y0 = this.y; let t = 0; while (t < secs) { t += STEP; const k = f(Math.min(1, t / secs)); this.x = x0 + (x - x0) * k; this.y = y0 + (y - y0) * k; yield 0; } this.x = x; this.y = y; }
  *toss(x, y, h = 12, secs = 0.6) { if (this.heldBy) { const p = this.heldBy.hand(this.hand); this.heldBy.held = null; this.heldBy = null; if (p) { this.x = p[0]; this.y = p[1] + 0; this.lift = 0; } } const x0 = this.x, y0 = this.y; this.shadow = true; let t = 0; while (t < secs) { t += STEP; const k = Math.min(1, t / secs); this.x = x0 + (x - x0) * k; this.y = y0 + (y - y0) * k; this.lift = 4 * h * k * (1 - k); yield 0; } this.x = x; this.y = y; this.lift = 0; this.shadow = false; }
  size() { if (this.kit) return pieceSize(this.kit); const r = this.P && this.P.frames[this.curFrame()]; return r ? [r[2], r[3]] : [0, 0]; }
  curFrame() { const d = this.d; if (!d) return null; if (typeof this.fi === 'number') return d.frames[Math.max(0, Math.min(d.frames.length - 1, this.fi))]; if (typeof this.fi === 'string') return this.fi; return d.frames[Math.floor((this.sc.t - this.t0) * (d.fps || 1) + 1e-6) % d.frames.length]; }
  // the grip in the world (for cords): where the hand holds it, or its foot
  grip() { const a = this.anchorPt(this.heldBy ? 'grip' : 'grip'); const [w] = this.size(); const pos = this.pos(); return [pos[0], pos[1]]; }
  anchorPt(kind) { if (this.kit) { const [w, h] = pieceSize(this.kit); return [w >> 1, h - 1]; } const r = this.P.frames[this.curFrame()], d = this.d; return (kind === 'grip' ? d.grip : d.foot) || d.foot || [r[2] >> 1, r[3] - 1]; }
  pos() { if (this.heldBy) { const p = this.heldBy.hand(this.hand); if (p) return p; } return [this.x, this.y - this.lift]; }
  draw(ctx) {
    if (this.gone) return; const held = !!this.heldBy && !!this.heldBy.hand(this.hand);
    const [px, py] = this.pos(), flip = held ? this.heldBy.dir === 'left' : this.flip;
    let X = Math.round(px), Y = Math.round(py);
    if (this.sc.t < this.shakeT) X += Math.round(Math.sin(this.sc.t * 70)) ;
    if (this.shadow && this.lift > 1) { ctx.fillStyle = SHADOW(0.22); ctx.beginPath(); ctx.ellipse(Math.round(this.x), Math.round(this.y) + 0.5, 3, 1.2, 0, 0, 7); ctx.fill(); }
    if (this.alpha < 1) ctx.globalAlpha = this.alpha;
    let img, r, a;
    if (this.kit) { const pr = pieceRect(this.kit); img = pr.img; r = pr.r; a = pr.foot || [r[2] >> 1, r[3] - 1]; }
    else if (this.P) { img = this.P.img; r = this.P.frames[this.curFrame()]; if (!r) return; const d = this.d; a = (held ? d.grip : d.foot) || d.foot || [r[2] >> 1, r[3] - 1]; }
    else return;
    const q = this.rate ? Math.floor((this.sc.t - this.t0) * this.rate * 4 + 1e-6) % 4 : 0;   // a spin turns in quarter steps: no blurred pixels
    ctx.save(); ctx.translate(X, Y);
    if (q) { const cx = r[2] / 2 - a[0], cy = r[3] / 2 - a[1]; ctx.translate(cx, cy); ctx.rotate(q * Math.PI / 2); ctx.translate(-cx, -cy); }
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, r[0], r[1], r[2], r[3], -a[0], -a[1], r[2], r[3]);
    ctx.restore(); if (this.alpha < 1) ctx.globalAlpha = 1;
  }
}
// a 1 px string between two moving points (a leash, a kite string): ends are people (their hand), props (their grip) or [x, y]
class Cord {
  constructor(sc, a, b, o = {}) { this.sc = sc; this.a = a; this.b = b; this.color = o.color || '#3c3446'; this.sag = o.sag ?? 3; this.zv = o.z; this.gone = false; }
  from(a) { this.a = a; return this; } to(b) { this.b = b; return this; } remove() { this.gone = true; return this; }
  static pt(e) { if (Array.isArray(e)) return e; if (e instanceof Actor) return e.hand() || [e.x, e.y - 12]; if (e instanceof Prop) return e.pos(); return [0, 0]; }
  depth() { if (this.zv != null) return this.zv; const ya = this.a && this.a.y != null && !Array.isArray(this.a) ? this.a.y : 0, yb = this.b && this.b.y != null && !Array.isArray(this.b) ? this.b.y : 0; return Math.max(ya, yb) + 0.5; }
  draw(ctx) {
    if (this.gone) return; const [x0, y0] = Cord.pt(this.a), [x1, y1] = Cord.pt(this.b), n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    ctx.fillStyle = this.color; let lx = null, ly = null;
    for (let i = 0; i <= n; i++) { const k = i / n, x = Math.round(x0 + (x1 - x0) * k), y = Math.round(y0 + (y1 - y0) * k + this.sag * 4 * k * (1 - k)); if (x === lx && y === ly) continue; ctx.fillRect(x, y, 1, 1); lx = x; ly = y; }
  }
}

// ------------------------------------------------------------------------------------------------ sets
// A piece by name: house.png first, then the home sheet (home.png), then the stage's outdoor sheet (stage.png).
// Short names are roles: the room's look (or the season, or the night) says which piece is drawn.
const KIT = { couch: 'couch_front', tv: 'tv_on', fridge: 'fridge_closed', bed: 'bed_double', lamp: 'lamp_floor_on', sink: 'counter_sink', shower: 'shower_closed', door: 'door_closed', rug: 'rug_rect', picture: 'wall_picture_a', shelf: 'bookshelf', chair: 'chair', counter: 'counter', upper: 'upper_cabinet', toilet: 'toilet', basin: 'sink_bath', recliner: 'recliner' };
const SEASONAL = new Set(['tree', 'bush', 'flowerbed']);
const WALL_LAYER = /^(window|wall_picture|clock|mirror|calendar|poster|upper|curtain_rod|wall_shelf|wall_hooks|dreamcatcher|plant_hanging|plant_top|towel_rack|crack_wall|hole_wall|mold_patch|door_closed|door_open|smoke_alarm|bath_mirror|shelf_long|shelf_small|pegboard|window_high)/;
const FLOOR_LAYER = /^(rug_|stain_floor|light_pool|floor_(?!lamp)|threshold|pet_bed)/;
const sheetOf = n => SP.house && SP.house.frames[n] ? 'house' : SP.home && SP.home.frames[n] ? 'home' : EXTRA.stage && EXTRA.stage.frames[n] ? 'stage' : null;
function pieceRect(n) { const k = sheetOf(n); if (!k) return null; const S = k === 'house' ? SP.house : k === 'home' ? SP.home : EXTRA.stage; return { img: S.img, r: S.frames[n], foot: k === 'stage' && EXTRA.stage.foot ? EXTRA.stage.foot[n] : null }; }
export const pieceSize = n => { const p = pieceRect(n); return p ? [p.r[2], p.r[3]] : [0, 0]; };
function tileAny(ctx, n, x, y, w, h) { const p = pieceRect(n); if (!p) return; const r = p.r; for (let yy = y; yy < y + h; yy += r[3]) for (let xx = x; xx < x + w; xx += r[2]) { const cw = Math.min(r[2], x + w - xx), ch = Math.min(r[3], y + h - yy); ctx.drawImage(p.img, r[0], r[1], cw, ch, xx, yy, cw, ch); } }
// a room: wall face from y 8 to 56 (the wall tile's 28 px at the bottom, its top rows carried up), floor 56 to 92
const ROOM = { top: 8, face: 56, bottom: 92 };
// each room: its pieces by role, and its looks (wall, floor, and which piece plays each role); a scene asks with look: n, or gets one by its number
const ROOMS = {
  living: { items: [['window', 86, 40], ['picture', 40, 34], ['lamp', 14, 64], ['couch', 42, 66], ['rug', 42, 84], ['plant', 118, 64], ['tv', 96, 66]],
    looks: [{ wall: 'wall_living', floor: 'floor_wood' },
      { wall: 'wall_wp_stripes_mint_and_cream', floor: 'floor_wood_honey', couch: 'couch_saggy_mustard_front', tv: 'tv_crt_gray_front_on', lamp: 'floor_lamp_standard_teal_front_on', picture: 'wall_picture_b', plant: 'plant_floor_snake' },
      { wall: 'wall_paneling_70s', floor: 'floor_shag_orange', couch: 'couch_saggy_avocado_front', tv: 'tv_crt_black_front_on', lamp: 'floor_lamp_standard_mustard_front_on', rug: 'rug_round', plant: 'plant_big_pot_rust_front' },
      { wall: 'wall_wp_floral_rose', floor: 'floor_carpet_berber', couch: 'fancy_couch_loveseat_plastic_floral_front', tv: 'tv_flat_black_front_on', lamp: 'floor_lamp_standard_rose_front_on', picture: 'wall_picture_c', plant: 'plant_floor_monstera' },
      { wall: 'wall_wp_damask_navy', floor: 'floor_wood_walnut', couch: 'couch_saggy_plaid_brown_front', tv: 'tv_flat_white_front_on', lamp: 'floor_lamp_standard_cream_front_on', plant: 'plant_floor_fiddle' }] },
  kitchen: { items: [['upper', 30, 32], ['upper', 46, 32], ['window', 84, 40], ['clock', 108, 26], ['counter', 14, 63], ['sink', 26, 63], ['counter', 38, 63], ['stove', 54, 63], ['counter', 70, 63], ['fridge', 112, 63], ['table', 72, 84], ['chair', 58, 82], ['chair', 86, 82]],
    looks: [{ wall: 'wall_kitchen_wainscot', floor: 'floor_kitchen_check' },
      { wall: 'wall_wainscot_tile_mint', floor: 'floor_checker_bw', counter: 'counter_std_laminate_white-mint_paint_front', fridge: 'fridge_standard_almond_front', upper: 'upper_std_mint_paint_front', chair: 'dining_chair_mismatched_teal_front' },
      { wall: 'wall_wp_cherries_cream', floor: 'floor_lino_harvest', counter: 'counter_std_laminate_harvest_gold-oak_front', fridge: 'fridge_standard_harvest_gold_front', upper: 'upper_std_oak_front', chair: 'dining_chair_mismatched_pine_front' },
      { wall: 'wall_brick_white', floor: 'floor_terracotta', counter: 'counter_std_laminate_white-walnut_front', fridge: 'fridge_standard_steel_front', upper: 'upper_glass_std_walnut_front', chair: 'dining_chair_mismatched_red_front' },
      { wall: 'wall_wainscot_wood_butter', floor: 'floor_lino_avocado', counter: 'counter_std_laminate_white-white_paint_front', fridge: 'fridge_standard_avocado_enamel_front', upper: 'upper_std_white_paint_front', chair: 'dining_chair_mismatched_white_paint_front' }] },
  bedroom: { items: [['window', 26, 40], ['picture', 66, 32], ['bed', 66, 80], ['nightstand', 38, 64], ['lamp_table_on', 38, 54], ['nightstand', 94, 64], ['dresser', 104, 64], ['rug_round', 66, 88]],
    looks: [{ wall: 'wall_bedroom', floor: 'floor_carpet' },
      { wall: 'wall_wp_stars_navy', floor: 'floor_carpet_navy', picture: 'poster_band', lamp_table_on: 'table_lamp_standard_teal_front_on' },
      { wall: 'wall_wp_polka_sky', floor: 'floor_wood_white', picture: 'wall_picture_c', lamp_table_on: 'table_lamp_porcelain_sky_front_on' },
      { wall: 'wall_paneling_knotty', floor: 'floor_carpet_berber', picture: 'dreamcatcher', lamp_table_on: 'table_lamp_standard_mustard_front_on' },
      { wall: 'wall_wp_stripes_rose_and_cream', floor: 'floor_carpet_rose', picture: 'wall_picture_a', lamp_table_on: 'table_lamp_porcelain_rose_front_on' }] },
  bath: { items: [['mirror', 30, 34], ['towel_rack', 70, 40], ['basin', 30, 64], ['toilet', 54, 64], ['bathtub', 98, 66], ['rug_rect', 54, 84]],
    looks: [{ wall: 'wall_bath_wainscot', floor: 'floor_bath_tile' },
      { wall: 'wall_wainscot_bath_mint', floor: 'floor_hex_white', toilet: 'toilet_standard_sky_front', basin: 'bath_sink_pedestal_white_front', mirror: 'bath_mirror_plain_chrome_front' },
      { wall: 'wall_wainscot_bath_rose', floor: 'floor_tile_bath', toilet: 'toilet_standard_rose_front', basin: 'bath_sink_pedestal_rose_front', mirror: 'bath_mirror_plain_oak_front' },
      { wall: 'wall_wainscot_bath_harvest_gold', floor: 'floor_lino_avocado', toilet: 'toilet_standard_almond_front', basin: 'bath_sink_pedestal_almond_front' },
      { wall: 'wall_wainscot_tile_navy', floor: 'floor_marble', basin: 'bath_sink_pedestal_white_front', mirror: 'bath_mirror_plain_chrome_front' }] },
  hall: { items: [['door_closed', 64, 56], ['wall_hooks_coats', 30, 36], ['picture', 98, 34], ['coat_rack', 14, 64], ['shoe_pile', 34, 64], ['plant_big', 114, 64], ['rug_rect', 64, 82]],
    looks: [{ wall: 'wall_living', floor: 'floor_wood_light', picture: 'wall_picture_c' },
      { wall: 'wall_wp_damask_navy', floor: 'floor_wood_parquet', picture: 'wall_picture_a', plant_big: 'plant_floor_palm' },
      { wall: 'wall_beadboard', floor: 'floor_wood_barn', picture: 'calendar', plant_big: 'plant_floor_bird' },
      { wall: 'wall_wp_atomic_butter', floor: 'floor_terrazzo', picture: 'wall_picture_b', plant_big: 'plant_floor_cactus' }] },
  desk: { items: [['window', 96, 40], ['poster_band', 30, 32], ['calendar', 60, 34], ['desk', 40, 64], ['computer', 40, 52], ['desk_chair', 40, 74], ['bookshelf', 112, 64], ['lamp', 72, 64]],
    looks: [{ wall: 'wall_bedroom', floor: 'floor_wood' },
      { wall: 'wall_cork_wall', floor: 'floor_concrete_painted', lamp: 'floor_lamp_standard_teal_front_on' },
      { wall: 'wall_paint_sage', floor: 'floor_wood_walnut', lamp: 'floor_lamp_standard_cream_front_on', poster_band: 'wall_picture_b' },
      { wall: 'wall_wp_plaid_navy', floor: 'floor_carpet_rose', lamp: 'floor_lamp_standard_mustard_front_on' }] }
};
// outside: world width and the pieces standing in it (a scene can remove or add any)
const OUTSIDE = {
  street: { w: 384, items: [['lamp_post', 40, 79], ['lamp_post', 168, 79], ['lamp_post', 296, 79], ['hydrant', 110, 80], ['tree', 236, 95], ['bush', 20, 95], ['bush', 340, 95]] },
  yard: { w: 128, items: [['tree', 112, 62], ['flowerbed', 26, 54], ['bush', 8, 56]] },
  porch: { w: 128, items: [['flowerbed', 20, 80], ['flowerbed', 108, 80], ['mailbox', 120, 94], ['bush', 6, 94]] },
  park: { w: 256, items: [['tree', 30, 62], ['tree', 120, 60], ['tree', 236, 62], ['bench', 76, 64], ['lamp_post', 160, 65], ['bush', 56, 63], ['bush', 182, 64], ['flowerbed', 100, 88], ['bush', 10, 94], ['bush', 214, 95]] },
  rooftops: { w: 192, items: [['chimney', 150, 68], ['vent', 22, 69], ['vent', 108, 70]] }
};
export const SETS = [...Object.keys(ROOMS), ...Object.keys(OUTSIDE)];
export const SEASONS = ['spring', 'summer', 'fall', 'winter'];
// the map's colours (map.png): grass, its speckles, road, road edge, curb, sidewalk, yellow line
const MC = { grass: '#8abe5c', grass2: '#70cc62', speck: ['#80ba5a', '#5eb24e', '#96c86a', '#a6d278'], road: '#5e647c', roadD: '#545a70', edge: '#342438', curb: '#9698a2', curbL: '#b0b2bc', walk: '#e6dece', walkD: '#d2c8b6', line: '#f0c848', sky: '#9fd4f0', skyL: '#c8e8f8' };
const GRASS = { spring: ['#8abe5c', ['#80ba5a', '#5eb24e', '#96c86a', '#f4b8d0']], summer: ['#8abe5c', ['#80ba5a', '#5eb24e', '#96c86a', '#a6d278']], fall: ['#a2b65c', ['#b2b464', '#96a862', '#ecb048', '#d6743c']], winter: ['#e8eef4', ['#d4dce8', '#ffffff', '#c4ccdc', '#dfe6f0']] };
// house fronts at person size, coloured like the map's houses: siding, its board line, roof, roof shade, trim, door, shutters (+ a home.png wall instead of boards)
const FRONTS = [
  ['#ece2c4', '#d4c8a4', '#4b373d', '#342430', '#fffaf0', '#b8433a', '#47557e'], ['#7c8ab0', '#66739a', '#3e3848', '#2c2836', '#fffaf0', '#e8c060', '#ece2c4'],
  ['#e6a8c0', '#cc8ea8', '#47557e', '#343e60', '#fffaf0', '#6ebeb4', '#9a6ac0'], ['#c9a878', '#b08e60', '#645857', '#4a4044', '#ece2c4', '#4e7a52', '#7a5a3a'],
  ['#a8443c', '#8c3630', '#3e3436', '#2c2428', '#ece2c4', '#2e3a5c', '#ece2c4', 'wall_brick_red'], ['#8a9a5a', '#748448', '#4b373d', '#342430', '#fffaf0', '#b8433a', '#4b5a34'],
  ['#f2f0ea', '#d8d4ca', '#5a6a8a', '#43506c', '#ffffff', '#3c6ab0', '#5a6a8a'], ['#967a60', '#7e644c', '#3e3436', '#2c2428', '#ece2c4', '#e8c060', '#4e3a2c']
];
class SetAPI {
  constructor(sc, name, def) {
    this.sc = sc; this.name = name; this.items = []; const R = ROOMS[name], O = OUTSIDE[name];
    this.room = R ? { name } : null; this.w = R ? W : (O || { w: W }).w; this._bg = null;
    const n = def.n || 0, pickN = (k, len) => ((def[k] != null ? def[k] : n) % len + len) % len;
    if (R) { this.lookN = pickN('look', R.looks.length); this.L = Object.assign({}, R.looks[0], R.looks[this.lookN]); }
    else this.L = {};
    this.season = SEASONS.includes(def.season) ? def.season : 'summer'; this.frontN = pickN('front', FRONTS.length); this.front = FRONTS[this.frontN];
    for (const [k, x, y] of (R ? R.items : O ? O.items : [])) this.add(k, x, y, true);
  }
  // the piece a role or name means here
  resolve(k) { if (SEASONAL.has(k)) return k + '_' + this.season; if (k === 'lamp_post') return 'lamp'; if (this.L[k]) return this.L[k]; return KIT[k] || k; }
  setSeason(se) { if (!SEASONS.includes(se)) return; this.season = se; for (const it of this.items) if (SEASONAL.has(it.role)) it.name = this.resolve(it.role); this._bg = null; }
  // a piece with its foot (bottom-centre) at (x, y); wall pieces hang with their bottom at y
  furniture(name, x, y, o = {}) { return this.add(name, x, y, false, o); }
  add(role, x, y, isDefault, o = {}) {
    const k = this.resolve(role); if (!sheetOf(k)) { this.sc.warn(`no furniture called "${role}"`); return null; }
    const it = { role, name: k, x, y, layer: o.layer || (WALL_LAYER.test(k) ? 'wall' : FLOOR_LAYER.test(k) ? 'floor' : 'stand'), zv: o.z || 0, gone: false, flip: !!o.flip, isDefault };
    it.remove = () => { it.gone = true; this._bg = null; return it; }; it.frame = n => { it.name = this.resolve(n); this._bg = null; return it; }; it.z = n => { it.zv = n; return it; };
    this.items.push(it); this._bg = null; return it;
  }
  // take default pieces away (by role or name, or all of them with no name)
  remove(name) { for (const it of this.items) if (it.isDefault && (!name || it.role === name || it.name === this.resolve(name))) it.gone = true; this._bg = null; return this; }
  clear() { return this.remove(); }
  get(name) { return this.items.find(it => !it.gone && (it.role === name || it.name === this.resolve(name))) || null; }
}
function drawItem(ctx, it, sc) {
  const name = it.role === 'lamp_post' && sc ? (sc.isNight ? 'lamp_on' : 'lamp') : it.name, p = pieceRect(name); if (!p) return;
  const [, , w, h] = p.r, fx = p.foot ? p.foot[0] : Math.floor(w / 2), fy = p.foot ? p.foot[1] : h - 1;
  const x = Math.round(it.x - fx), y = Math.round(it.y - fy);
  if (!it.flip) ctx.drawImage(p.img, p.r[0], p.r[1], w, h, x, y, w, h);
  else { ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); ctx.drawImage(p.img, p.r[0], p.r[1], w, h, 0, 0, w, h); ctx.restore(); }
}
// the room's still picture: walls, floor, shading, wall and floor pieces (redrawn only when a piece changes)
function roomBg(set, night) {
  const L = set.L, c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const F = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
  F(0, 0, W, H, INK);
  const x0 = 4, x1 = W - 4, top = ROOM.top, fb = ROOM.face, bot = ROOM.bottom;
  tileAny(ctx, L.floor, x0, fb, x1 - x0, bot - fb);
  // wall: the tile at the bottom, its top 3 rows stretched up to the ceiling line
  const wp = pieceRect(L.wall) || pieceRect('wall_living'), wr = wp.r, wh = wr[3];
  tileAny(ctx, pieceRect(L.wall) ? L.wall : 'wall_living', x0, fb - wh, x1 - x0, wh);
  for (let xx = x0; xx < x1; xx += wr[2]) { const cw = Math.min(wr[2], x1 - xx); ctx.drawImage(wp.img, wr[0], wr[1], cw, 3, xx, top, cw, fb - wh - top); }
  F(x0, fb - 1, x1 - x0, 1, 'rgba(43,35,64,.35)');
  tileKit(ctx, 'floor_ao_v', x0, fb, 6, bot - fb); tileKit(ctx, 'floor_ao_v_r', x1 - 6, fb, 6, bot - fb); tileKit(ctx, 'floor_ao_h', x0, fb, x1 - x0, 6);
  // the cut walls (top, sides, front) like the house view
  F(0, top - 5, W, 5, INK); tileKit(ctx, 'wall_top_h', 0, top - 4, W, 4);
  F(0, top - 5, x0, H, INK); tileKit(ctx, 'wall_top_v', 0, top - 4, x0, H); F(x1, top - 5, W - x1, H, INK); tileKit(ctx, 'wall_top_v', x1, top - 4, W - x1, H);
  F(0, bot, W, H - bot, INK); tileKit(ctx, 'wall_top_h', 0, bot, W, 4);
  if (!night) for (const it of set.items) if (!it.gone && it.name === 'window') { const [w] = pieceSize('window'); if (SP.house.frames.light_pool) drawKit(ctx, 'light_pool', Math.round(it.x - w / 2) - 2, fb + 1); }
  for (const it of set.items) if (!it.gone && (it.layer === 'floor' || it.layer === 'wall')) drawItem(ctx, it);
  return c;
}
const hash = (i, k) => { let h = (i * 374761393 + k * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function grass(ctx, x, y, w, h, seed = 1, season = 'summer') { const [g, sp] = GRASS[season] || GRASS.summer; ctx.fillStyle = g; ctx.fillRect(x, y, w, h); const n = Math.floor(w * h / 14); for (let i = 0; i < n; i++) { ctx.fillStyle = sp[i % 4]; ctx.fillRect(x + Math.floor(hash(i, seed) * w), y + Math.floor(hash(i, seed + 7) * h), 1, 1 + (i % 3 === 0)); } }
function mapHouse(ctx, i, x, baseY) { const D = SP._mapHouses; if (!D) return; const h = D.d[D.keys[i % D.keys.length]]; ctx.drawImage(D.img, h.sx, h.sy, h.w, h.h, Math.round(x - h.w / 2), baseY - h.h, h.w, h.h); }
async function mapHouses() {
  if (SP._mapHouses !== undefined) return; SP._mapHouses = null;
  try { const j = await (await fetch(new URL('../../assets/map/houses_new.json', BASE))).json(), im = await img(new URL('../../assets/map/houses_new.png', BASE)); const keys = Object.keys(j.houses).filter(k => j.houses[k].h >= 47).sort(); SP._mapHouses = { d: j.houses, keys, img: im }; } catch (e) { }
}
// a house front at person size: siding (boards or a home.png wall), a roof edge on top, windows with shutters, a door
function houseFront(ctx, P, x0, x1, top, base, o = {}) {
  const F = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }, [sid, sidL, roof, roofD, trim, door, shut, tex] = P;
  if (tex && pieceRect(tex)) tileAny(ctx, tex, x0, top, x1 - x0, base - top);
  else { F(x0, top, x1 - x0, base - top, sid); for (let y = top + 3; y < base; y += 4) F(x0, y, x1 - x0, 1, sidL); }
  // roof edge with shingles, its shadow on the wall
  F(x0, top, x1 - x0, 7, INK); F(x0, top, x1 - x0, 6, roof); for (let x = x0 + 2; x < x1; x += 6) F(x, top + 3, 1, 3, roofD); F(x0, top + 6, x1 - x0, 1, trim); F(x0, top + 7, x1 - x0, 2, 'rgba(43,35,64,.25)');
  for (const wx of o.windows || []) {
    const lit = o.night, gl = lit ? '#ffe08a' : '#a0d6ff', glL = lit ? '#fff4c8' : '#d4eeff';
    F(wx - 13, top + 13, 4, 18, INK); F(wx - 12, top + 14, 2, 16, shut); F(wx + 9, top + 13, 4, 18, INK); F(wx + 10, top + 14, 2, 16, shut);
    F(wx - 10, top + 12, 20, 20, INK); F(wx - 9, top + 13, 18, 18, trim); F(wx - 8, top + 14, 16, 16, gl); F(wx - 8, top + 14, 7, 3, glL); F(wx - 1, top + 14, 2, 16, trim); F(wx - 8, top + 21, 16, 2, trim); F(wx - 10, top + 31, 20, 2, INK); F(wx - 11, top + 30, 22, 2, trim);
  }
  if (o.door != null) {
    const dx = o.door, dy = base - 27;
    F(dx - 10, dy - 2, 20, 29, INK); F(dx - 9, dy - 1, 18, 28, trim); F(dx - 8, dy, 16, 27, INK); F(dx - 7, dy + 1, 14, 26, door);
    F(dx - 5, dy + 3, 10, 6, 'rgba(255,255,255,.18)'); F(dx - 5, dy + 12, 4, 10, 'rgba(0,0,0,.12)'); F(dx + 1, dy + 12, 4, 10, 'rgba(0,0,0,.12)'); F(dx + 4, dy + 14, 2, 2, '#f0c848');
    if (o.light) { F(dx + 12, dy + 2, 5, 6, INK); F(dx + 13, dy + 3, 3, 4, o.night ? '#fff2b0' : '#d8d8c8'); }
  }
}
// street (384 wide): far lawn + map houses (base y 45), far walk 46-51, curb 52, road 53-75, curb 76, near walk 77-86, near lawn 87-96
const STREET = { houseBase: 45, farWalk: 46, farCurb: 52, road0: 53, road1: 75, nearCurb: 76, walk0: 77, walk1: 86, lawn: 87, lamps: [40, 168, 296] };
export const LINES = { room: ROOM, street: STREET, yard: { wall: 50, lawn: 52, path0: 70, path1: 76 }, porch: { deck0: 58, deck1: 73, steps: [44, 84] }, park: { path0: 66, path1: 74 } };
function outsideBg(set, night) {
  const c = document.createElement('canvas'); c.width = set.w; c.height = H; const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false; const w = set.w, se = set.season;
  const F = (x, y, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, ww, hh); };
  const n = set.name, sky = se === 'winter' ? ['#d8e4f0', '#eef4fa'] : [MC.sky, MC.skyL];
  if (n === 'street') {
    const S = STREET;
    grass(ctx, 0, 0, w, S.farWalk, 3, se);
    for (let i = 0, x = 26; x < w; i++, x += 47) mapHouse(ctx, (i * 5 + 2 + set.frontN), x, S.houseBase);
    F(0, S.farWalk, w, S.farCurb - S.farWalk, MC.walk); for (let x = 0; x < w; x += 12) F(x, S.farWalk, 1, S.farCurb - S.farWalk, MC.walkD);
    F(0, S.farCurb, w, 1, MC.curbL);
    F(0, S.road0, w, S.road1 - S.road0 + 1, MC.road); F(0, S.road0, w, 1, MC.edge); F(0, S.road1, w, 1, MC.roadD);
    for (let x = 4; x < w; x += 16) F(x, 64, 8, 1, MC.line);
    F(0, S.nearCurb, w, 1, MC.curb);
    F(0, S.walk0, w, S.walk1 - S.walk0 + 1, MC.walk); for (let x = 0; x < w; x += 16) F(x, S.walk0, 1, S.walk1 - S.walk0 + 1, MC.walkD); F(0, S.walk0, w, 1, MC.curbL);
    grass(ctx, 0, S.lawn, w, H - S.lawn, 5, se); F(0, S.lawn, w, 1, 'rgba(43,35,64,.15)');
  } else if (n === 'yard') {
    // the back of the house on the left (back door, a window), the fence on the right, lawn, stepping stones
    F(0, 0, w, 50, sky[0]); F(0, 0, w, 14, sky[1]);
    houseFront(ctx, set.front, 0, 84, 1, 50, { door: 58, windows: [22], night, light: true });
    for (let x = 84; x < w; x += 16) drawItem(ctx, { name: set.frontN % 2 ? 'fence_white' : 'fence_wood', x: x + 8, y: 50 });
    grass(ctx, 0, 50, w, H - 50, 9, se); F(0, 50, w, 1, 'rgba(43,35,64,.25)');
    F(48, 50, 20, 4, '#b0a698'); F(48, 53, 20, 1, INK);   // the back step
    for (let i = 0, x = 6; x < w; i++, x += 15) { F(x, 71, 11, 5, INK); F(x + 1, 71, 9, 4, i % 2 ? '#d2c8b6' : '#e6dece'); }
  } else if (n === 'porch') {
    houseFront(ctx, set.front, 0, w, 2, 58, { door: 64, windows: [24, 104], night, light: true });
    tileAny(ctx, 'floor_wood_oak', 0, 58, w, 15); F(0, 58, w, 1, 'rgba(43,35,64,.35)'); F(0, 72, w, 1, INK);
    const tr = set.front[4];
    for (const px of [2, 38, 90, 125]) { F(px - 1, 46, 3, 27, INK); F(px, 47, 1, 25, tr); }
    F(0, 46, 38, 2, INK); F(0, 46, 38, 1, tr); F(90, 46, 38, 2, INK); F(90, 46, 38, 1, tr);
    for (let x = 6; x < 37; x += 4) F(x, 48, 1, 24, tr); for (let x = 94; x < 124; x += 4) F(x, 48, 1, 24, tr);
    grass(ctx, 0, 73, w, H - 73, 11, se);
    F(44, 73, 40, 5, INK); F(45, 73, 38, 3, '#b48a58'); F(40, 78, 48, 5, INK); F(41, 78, 46, 3, '#a0784c');
    F(52, 83, 24, H - 83, MC.walk); F(52, 83, 1, H - 83, MC.walkD); F(75, 83, 1, H - 83, MC.walkD);
  } else if (n === 'park') {
    F(0, 0, w, 22, sky[0]); F(0, 0, w, 8, sky[1]);
    for (let i = 0, x = 0; x < w; i++, x += 13) drawItem(ctx, { name: 'bush_' + se, x: x + 6 + (i % 2), y: 24 + (i % 3) });
    grass(ctx, 0, 24, w, H - 24, 21, se);
    F(0, 66, w, 9, MC.walk); F(0, 66, w, 1, MC.walkD); F(0, 74, w, 1, MC.walkD); for (let x = 10; x < w; x += 18) F(x, 67, 1, 7, MC.walkD);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(204, 40, 31, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = se === 'winter' ? '#c8dcec' : '#5caaec'; ctx.beginPath(); ctx.ellipse(204, 40, 30, 8, 0, 0, 7); ctx.fill(); F(184, 37, 8, 1, '#8ccaf6'); F(212, 43, 6, 1, '#8ccaf6');
  } else if (n === 'rooftops') {
    const g = ctx.createLinearGradient(0, 0, 0, 60); g.addColorStop(0, sky[1]); g.addColorStop(1, sky[0]); ctx.fillStyle = g; ctx.fillRect(0, 0, w, 60);
    for (let i = 0; i < 5; i++) { const cx = (i * 53 + 20) % w, cy = 10 + (i % 3) * 7; F(cx, cy, 18, 3, '#eef8fc'); F(cx + 4, cy - 2, 9, 2, '#eef8fc'); }
    const D = SP._mapHouses; if (D) for (let i = 0, x = 14; x < w + 30; i++, x += 41) { const h = D.d[D.keys[(i * 3 + 1 + set.frontN) % D.keys.length]]; ctx.drawImage(D.img, h.sx, h.sy, h.w, 26, Math.round(x - h.w / 2), 58 - 26 + (i % 2) * 3, h.w, 26); }
    F(0, 56, w, 8, '#a89a8a'); F(0, 56, w, 1, INK); F(0, 57, w, 1, '#c8baa8'); F(0, 63, w, 1, INK);
    F(0, 64, w, H - 64, '#6a6478'); for (let i = 0; i < 360; i++) F(Math.floor(hash(i, 5) * w), 64 + Math.floor(hash(i, 6) * 32), 1, 1, i % 2 ? '#7a7488' : '#5a5468');
    F(0, 64, w, 2, 'rgba(43,35,64,.3)'); F(0, 90, w, 6, '#a89a8a'); F(0, 89, w, 1, INK); F(0, 90, w, 1, '#c8baa8');
  }
  return c;
}

// ------------------------------------------------------------------------------------------------ a run of one scene
export function makeScene(def, seed = 1) { return new Scene(def, seed); }
class Scene {
  constructor(def, seed) {
    this.def = def; this.seed = seed; this.t = 0; this.rnd = rng(seed * 2654435761 + (def.n || 0)); this.art = def._art || [];
    this.threads = []; this.actors = []; this.props = []; this.cords = []; this.fx = []; this.bubbles = []; this.sounds = []; this.warnings = [];
    this.isNight = false; this.rainOn = 0; this.windDir = 0; this.camX = 0; this.zoomK = 1; this.zoomAt = [W / 2, H / 2]; this.shakeT = -9; this.shakePx = 0; this.darkA = 0; this.moves = [];
    this.set = new SetAPI(this, def.set || 'living', def);
    const letters = 'abcdefghij';
    (def.cast || []).forEach((c, i) => { const sp = castOne(this, c); const a = new Actor(this, sp, letters[i]); this.actors.push(a); this[letters[i]] = a; });
    this.cast = this.actors.slice();
    this.main = this.go(def.play(this)); this.done = false; this.end = null;
    this.run(STEP);   // the scene's own start (up to its first wait) before the first picture
    // close: start framed in on one person (96 x 72 of the 128 x 96), on a point or on the first of the cast
    if (def.close) { const c = Array.isArray(def.close) ? def.close : this.a ? [this.a.x, this.a.y - 14] : [W / 2, H / 2]; this.zoom(4 / 3, 0, c[0], c[1]); }
  }
  warn(m) { if (this.warnings.length < 20 && !this.warnings.includes(m)) this.warnings.push(m); }
  // start something running alongside (returns its thread); yield* s.wait(th) waits for it
  go(gen) { const th = { g: gen, wake: this.t, done: false }; this.threads.push(th); return th; }
  *all(...gens) { const ths = gens.map(g => this.go(g)); while (ths.some(t => !t.done)) yield 0; }
  *wait(...ths) { while (ths.some(t => !t.done)) yield 0; }
  person(c, x, y) { const a = new Actor(this, castOne(this, c), 'p' + this.actors.length); this.actors.push(a); if (x != null) a.at(x, y); return a; }
  pet(set, x, y) { const a = new Actor(this, { pet: set }, 'pet' + this.actors.length); this.actors.push(a); if (x != null) a.at(x, y); return a; }
  prop(name, x = 64, y = 74) { const p = new Prop(this, name, x, y); this.props.push(p); return p; }
  cord(a, b, o) { const c = new Cord(this, a, b, o); this.cords.push(c); return c; }
  say(who, text, secs = 1.4) { this.bubbles = this.bubbles.filter(b => b.who !== who); this.bubbles.push({ who, text: String(text), until: this.t + secs }); }
  sfx(name) { this.sounds.push({ t: this.t, name }); if (this.onSound) this.onSound(name); }
  // a sound that goes on till it's told to stop: s.loop('treadmill'), s.loop('treadmill', false). Whoever shows the scene plays what's in s.loops (Bram)
  loop(name, on = true) { const L = this.loops || (this.loops = new Set()); if (L.has(name) === !!on) return; if (on) { L.add(name); this.sounds.push({ t: this.t, name, loop: true }); } else L.delete(name); if (this.onLoop) this.onLoop([...L]); }
  puff(x, y) { this.fx.push({ kind: 'puff', x, y, t0: this.t, dur: 0.5 }); }
  sparks(x, y) { this.fx.push({ kind: 'sparks', x, y, t0: this.t, dur: 0.6, seed: Math.floor(this.rnd() * 1e6) }); }
  icon(name, x, y, secs = 1) { this.fx.push({ kind: 'icon', name: name.startsWith('fx_') ? name : 'fx_' + name, x, y, t0: this.t, dur: secs }); }
  shake(px = 2, secs = 0.3) { this.shakePx = px; this.shakeT = this.t + secs; }
  night(on = true, a = 0.5) { this.isNight = !!on; this.nightA = a; this.set._bg = null; }
  // a coloured light that stays until changed (a TV's flicker on a face): const g = s.glow('#80b0ff', 0.3, x, y, r); g.set(color, a); g.remove()
  glow(color, a = 0.3, x = W / 2, y = H / 2, r = 30) { const gl = { color, a, x, y, r, gone: false }; gl.set = (c, aa) => { if (c) gl.color = c; if (aa != null) gl.a = aa; return gl; }; gl.remove = () => { gl.gone = true; return gl; }; (this.glows || (this.glows = [])).push(gl); return gl; }
  // a picture bubble (no words): s.pic(who, ['fx_heart', 'teacup', '+', ...], secs, {cross, below}) shows little pictures over the head.
  // names are fx icons (fx_...) or props; '+' '=' '>' '<' '^' 'v' '?' '!' are drawn as small signs; who may be a point [x, y] (a note on the fridge); cross: true draws a red X over the pictures (a 'no')
  pic(who, items, secs = 1.4, o = {}) { if (Array.isArray(who)) { const p = who; who = { head: () => p, hidden: false }; } (this.pics || (this.pics = [])).filter(b => b.who === who).forEach(b => b.until = -1); const ims = items.map(n => typeof n === 'string' && /^[+=>?!<^v]$/.test(n) ? { sign: n } : typeof n === 'string' && n.startsWith('fx_') ? { fx: n } : { prop: new Prop(this, n.name || n, 0, 0), fi: n.frame }); for (const q of ims) if (q.prop) { this.props = this.props.filter(p => p !== q.prop); if (q.fi != null) q.prop.frame(q.fi); } this.pics.push({ who, ims, until: this.t + secs, t0: this.t, cross: !!o.cross, below: !!o.below }); }
  // a cut to another set (people and things stay; put them where they belong): s.cut('hall', { look: 2 })
  cut(name, o = {}) { const n = this.isNight; this.set = new SetAPI(this, name, Object.assign({}, this.def, { look: undefined, front: undefined }, o)); this.camX = 0; this.moves = this.moves.filter(m => m.key !== 'camX'); this.isNight = n; }
  // the season outside (trees, bushes, flower beds, grass): 'spring' 'summer' 'fall' 'winter'; s.fall() = s.season('fall')
  season(se) { this.set.setSeason(se); }
  fall(on = true) { this.set.setSeason(on ? 'fall' : 'summer'); }
  rain(on = true) { this.rainOn = on ? 1 : 0; }
  wind(dir = 1) { this.windDir = dir === 'left' ? -1 : dir === 'right' ? 1 : +dir || 0; }
  dark(a = 1, secs = 0) { this.ease('darkA', a, secs); }
  cam(x, secs = 0) { this.ease('camX', Math.max(0, Math.min(this.set.w - W, x)), secs); }
  zoom(k = 1, secs = 0, x = W / 2, y = H / 2) { this.zoomAt = [x, y]; this.ease('zoomK', Math.max(1, k), secs); }
  ease(key, to, secs) { this.moves = this.moves.filter(m => m.key !== key); if (!secs) { this[key] = to; return; } this.moves.push({ key, from: this[key], to, t0: this.t, secs }); }
  step(dt = STEP) {
    // whole fixed steps only
    this.t += dt;
    for (const a of this.actors) a.pt += dt;
    for (const m of this.moves) { const k = Math.min(1, (this.t - m.t0) / m.secs), e = ease.inout(k); this[m.key] = m.from + (m.to - m.from) * e; if (k >= 1) m.done = true; }
    this.moves = this.moves.filter(m => !m.done);
    this.run(dt);
    this.fx = this.fx.filter(f => this.t < f.t0 + f.dur);
    this.bubbles = this.bubbles.filter(b => this.t < b.until);
  }
  run(dt) {
    for (let i = 0; i < this.threads.length; i++) {
      const th = this.threads[i]; let guard = 0;
      while (!th.done && th.wake <= this.t + 1e-9 && guard++ < 1000) {
        let r; try { r = th.g.next(); } catch (e) { th.done = true; this.warn('scene error: ' + (e && e.message)); console.error(e); break; }
        if (r.done) { th.done = true; break; }
        const v = +r.value || 0; th.wake = v > 0 ? this.t + v - 1e-9 : this.t + dt * 0.5;
      }
    }
    this.threads = this.threads.filter(t => !t.done || t === this.main);
    if (this.main.done && !this.done) { this.done = true; this.end = this.t; }
  }
}

// ------------------------------------------------------------------------------------------------ drawing
function blit(ctx, f, x, y, lean, sq) {
  const [sx, sy, w, h] = f.r, X = Math.round(x), Y = Math.round(y);
  ctx.save(); ctx.translate(X, 0); if (f.flip) ctx.scale(-1, 1);
  const ax = f.ax;
  if (!lean && !sq) ctx.drawImage(f.img, sx, sy, w, h, -ax, Y - h + 1, w, h);
  else if (!lean) { const hh = h - sq, ww = w + sq; ctx.drawImage(f.img, sx, sy, w, h, Math.round(-ax - sq / 2), Y - hh + 1, ww, hh); }
  else { const L = f.flip ? -lean : lean; for (let j = 0; j < h; j++) { const o = Math.round(L * (h - 1 - j) / (h - 1)); ctx.drawImage(f.img, sx, sy + j, w, 1, -ax + o, Y - h + 1 + j, w, 1); } }
  ctx.restore();
}
// every sound a scene can make, by name (to have them loaded before it starts)
export const soundsOf = def => [...new Set([...String(def && def.play).matchAll(/\bs\.(?:sfx|loop)\('([^']+)'/g)].map(m => m[1]))];
function drawActor(ctx, a) {
  if (a.hidden) return; const f = a._f = a.frame(); if (!f) return;
  if (a.alpha < 1) ctx.globalAlpha = a.alpha;
  const lift = a.lift, big = a.isPet ? 0.8 : 1;
  if (!a.noShadow) { ctx.fillStyle = SHADOW(Math.max(0.1, 0.3 - lift * 0.025)); ctx.beginPath(); ctx.ellipse(Math.round(a.x), Math.round(a.y) + 0.5, Math.max(3, (6 - lift * 0.35) * big), Math.max(1.2, 2.2 - lift * 0.08), 0, 0, 7); ctx.fill(); }
  blit(ctx, f, a.x, a.y - lift, a._lean, a._squash);
  if (a.alpha < 1) ctx.globalAlpha = 1;
  if (a.after) a.after(ctx, a);   // (something drawn over just this one, in their own place in the order: the funny squares)
}
function drawFxItem(ctx, sc, f) {
  const k = (sc.t - f.t0) / f.dur;
  if (f.kind === 'puff') { const n = fxAnim('fx_dust', sc.t - f.t0); drawFx(ctx, n, f.x, f.y, 1 - k * 0.5); }
  else if (f.kind === 'icon') drawFx(ctx, f.name, f.x, f.y - Math.min(3, (sc.t - f.t0) * 8));
  else if (f.kind === 'sparks') { const r = rng(f.seed); for (let i = 0; i < 7; i++) { const ang = r() * 6.28, sp = 8 + r() * 10, d = sp * k * 1.6, x = f.x + Math.cos(ang) * d, y = f.y + Math.sin(ang) * d - 6 * k + 10 * k * k; ctx.fillStyle = i % 2 ? '#fff2a0' : '#ffd040'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); } if (k < 0.3) drawFx(ctx, 'fx_spark', f.x, f.y); }
}
// a picture bubble, in world pixels: white box, ink edge, a tail down to the head; pictures side by side
const SIGNS = { '<': ['..#', '.#.', '#..', '.#.', '..#'], '^': ['..#..', '.###.', '#.#.#', '..#..', '..#..'], 'v': ['..#..', '..#..', '#.#.#', '.###.', '..#..'], '+': ['.#.', '###', '.#.'], '=': ['###', '...', '###'], '>': ['#..', '.#.', '#..'], '?': ['##.', '..#', '.#.', '...', '.#.'], '!': ['#', '#', '#', '.', '#'] };
function drawPic(g, sc, pb) {
  const sz = pb.ims.map(q => q.sign ? [SIGNS[q.sign][0].length, SIGNS[q.sign].length] : q.fx ? ((SP.fx && SP.fx.frames[q.fx]) || [0, 0, 7, 7]).slice(2, 4) : q.prop.size());
  const w = sz.reduce((a, b) => a + b[0], 0) + 2 * (sz.length - 1) + 6, h = Math.max(...sz.map(z => z[1])) + 6;
  const [hx, hy] = pb.who.head(), pop = Math.min(1, (sc.t - pb.t0) * 10);
  let bx = Math.round(hx - w / 2), by = pb.below ? hy + 26 : Math.round(hy - h - 5 + (1 - pop) * 2);
  const zk = sc.zoomK || 1, vw = W / zk, vh = H / zk; let vx0 = Math.round(sc.camX), vy0 = 0;
  if (zk > 1) { vx0 = Math.max(0, Math.min(sc.set.w - vw, Math.round(sc.camX) + sc.zoomAt[0] - vw / 2)); vy0 = Math.max(0, Math.min(H - vh, sc.zoomAt[1] - vh / 2)); }
  bx = Math.round(Math.max(vx0 + 1, Math.min(vx0 + vw - w - 1, bx))); by = Math.round(Math.max(vy0 + 1, by));
  g.fillStyle = INK; g.fillRect(bx + 1, by, w - 2, h); g.fillRect(bx, by + 1, w, h - 2);
  g.fillStyle = '#fbfaf4'; g.fillRect(bx + 1, by + 1, w - 2, h - 2);
  const tx = Math.max(bx + 3, Math.min(bx + w - 5, Math.round(hx) - 1));
  if (!pb.below) { g.fillStyle = INK; g.fillRect(tx, by + h, 3, 1); g.fillRect(tx + 1, by + h + 1, 1, 1); g.fillStyle = '#fbfaf4'; g.fillRect(tx + 1, by + h - 1, 1, 1); }
  else { g.fillStyle = INK; g.fillRect(tx, by - 1, 3, 1); g.fillRect(tx + 1, by - 2, 1, 1); g.fillStyle = '#fbfaf4'; g.fillRect(tx + 1, by, 1, 1); }
  let x = bx + 3; const cy = by + Math.round(h / 2);
  pb.ims.forEach((q, i) => { const [iw, ih] = sz[i];
    if (q.sign) { g.fillStyle = INK; SIGNS[q.sign].forEach((row, yy) => { for (let xx = 0; xx < row.length; xx++) if (row[xx] === '#') g.fillRect(x + xx, cy - (ih >> 1) + yy, 1, 1); }); }
    else if (q.fx) drawFx(g, q.fx, x + iw / 2, cy);
    else { const p = q.prop, an = p.anchorPt('foot'); p.x = x + an[0]; p.y = cy - (ih >> 1) + an[1]; p.draw(g); }
    x += iw + 2; });
  if (pb.cross) { g.fillStyle = '#e04848'; const n = Math.min(w, h) - 4; for (let j = 0; j < n; j++) { const xa = bx + Math.round((w - n) / 2) + j; g.fillRect(xa, by + 2 + j, 1, 1); g.fillRect(xa, by + 1 + n - j, 1, 1); } }
}
// draw the scene into ctx at scale k (the canvas is W*k x H*k)
export function draw(ctx, sc, k = 3) {
  const set = sc.set;
  if (!set._bg || set._bgNight !== sc.isNight) { set._bg = set.room ? roomBg(set, sc.isNight) : outsideBg(set, sc.isNight); set._bgNight = sc.isNight; }
  // the world into its own small canvas (whole pixels), then scaled up
  const wc = sc._wc || (sc._wc = document.createElement('canvas')); if (wc.width !== set.w) { wc.width = set.w; wc.height = H; }
  const g = wc.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, wc.width, H);
  g.drawImage(set._bg, 0, 0);
  // everything standing, sorted by foot (lower = in front); z moves something forward (+) or back (-)
  const items = [];
  for (const it of set.items) if (!it.gone && it.layer === 'stand') items.push({ y: it.y + it.zv, f: () => drawItem(g, it, sc) });
  for (const a of sc.actors) a._f = a.hidden ? null : a.frame();
  for (const a of sc.actors) if (!a.hidden) items.push({ y: a.y + a.zv, f: () => drawActor(g, a) });
  for (const p of sc.props) if (!p.gone) { if (p.heldBy) { const h = p.heldBy, back = h.dir === 'up'; items.push({ y: h.y + h.zv + (back ? -0.01 : 0.01) + p.zv, f: () => p.draw(g) }); } else items.push({ y: p.y + p.zv, f: () => p.draw(g) }); }
  for (const c of sc.cords) if (!c.gone) items.push({ y: c.depth(), f: () => c.draw(g) });
  items.sort((a, b) => a.y - b.y); for (const it of items) it.f();
  for (const f of sc.fx) drawFxItem(g, sc, f);
  // weather and light
  if (sc.rainOn) { g.fillStyle = 'rgba(200,220,255,.55)'; for (let i = 0; i < 60; i++) { const x = (hash(i, 1) * (set.w + 40) + sc.t * 30) % (set.w + 40) - 20, y = (hash(i, 2) * (H + 20) + sc.t * 140) % (H + 20) - 10; g.fillRect(Math.round(x), Math.round(y), 1, 3); } }
  if (sc.windDir) { g.fillStyle = '#8cb84a'; for (let i = 0; i < 6; i++) { const x = ((hash(i, 3) * set.w) + sc.t * 40 * sc.windDir) % set.w, y = 20 + hash(i, 4) * 60 + Math.sin(sc.t * 4 + i) * 3; g.fillRect(Math.round((x + set.w) % set.w), Math.round(y), 2, 1); } }
  if (sc.isNight) {
    g.fillStyle = `rgba(20,18,60,${(sc.nightA ?? 0.5).toFixed(3)})`; g.fillRect(0, 0, set.w, H);
    g.globalCompositeOperation = 'lighter';
    const glow = (x, y, r) => { const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, 'rgba(255,220,140,.35)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
    for (const it of set.items) if (!it.gone && /_on$/.test(it.name) && /lamp/.test(it.name)) glow(it.x, it.y - pieceSize(it.name)[1] + 3, 22);
    for (const it of set.items) if (!it.gone && it.role === 'lamp_post') { glow(it.x, it.y - 37, 10); glow(it.x, it.y + 2, 18); }
    g.globalCompositeOperation = 'source-over';
  }
  for (const gl of sc.glows || []) { if (gl.gone || gl.a <= 0) continue; const [r0, g0, b0] = ME.rgb(gl.color); const gr = g.createRadialGradient(gl.x, gl.y, 1, gl.x, gl.y, gl.r); gr.addColorStop(0, `rgba(${r0},${g0},${b0},${gl.a})`); gr.addColorStop(1, `rgba(${r0},${g0},${b0},0)`); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(gl.x - gl.r, gl.y - gl.r, gl.r * 2, gl.r * 2); g.globalCompositeOperation = 'source-over'; }
  if (sc.darkA > 0) { g.fillStyle = `rgba(14,10,24,${Math.min(1, sc.darkA).toFixed(3)})`; g.fillRect(0, 0, set.w, H); }
  for (const pb of sc.pics || []) if (sc.t < pb.until && pb.who && !pb.who.hidden) drawPic(g, sc, pb);
  // camera: pan, zoom, shake; whole world pixels when it's still
  let cx = sc.camX, zk = sc.zoomK; const moving = sc.moves.some(m => m.key === 'camX' || m.key === 'zoomK');
  if (!moving) cx = Math.round(cx);
  let sx = 0, sy = 0; if (sc.t < sc.shakeT) { sx = Math.round(Math.sin(sc.t * 61) * sc.shakePx); sy = Math.round(Math.cos(sc.t * 47) * sc.shakePx * 0.5); }
  const vw = W / zk, vh = H / zk; let vx = cx + (sc.zoomAt[0] - W / 2) * (1 - 1 / zk) + (W - vw) / 2 * 0, vy = (sc.zoomAt[1]) * (1 - 1 / zk);
  if (zk > 1) { vx = cx + sc.zoomAt[0] - vw / 2; vy = sc.zoomAt[1] - vh / 2; vx = Math.max(0, Math.min(set.w - vw, vx)); vy = Math.max(0, Math.min(H - vh, vy)); if (!moving) { vx = Math.round(vx); vy = Math.round(vy); } }
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W * k, H * k);
  ctx.drawImage(wc, vx, vy, vw, vh, sx * k, sy * k, W * k, H * k);
  // speech bubbles over the top, in screen pixels
  for (const b of sc.bubbles) { const a = b.who; if (!a || a.hidden) continue; const [hx, hy] = a.head(); const X = (hx - vx) / vw * W * k, Y = (hy - vy) / vh * H * k; drawBubble(ctx, X, Y, b.text, k / 3, { below: Y + 26 * k }); }
}
// end of the scene (seconds), found by running a copy: for the strip and the loop
export function lengthOf(def, seed = 1, cap = 30) { const s = makeScene(def, seed); while (!s.done && s.t < cap) s.step(STEP); return s.done ? s.end : cap; }

// ------------------------------------------------------------------------------------------------ checks (the strip prints these)
// people cut off at the edge of the view, people standing in furniture (feet inside a piece's foot box), far off the floor
export function check(sc) {
  const out = [], set = sc.set, vx = Math.round(sc.camX);
  for (const a of sc.actors) {
    if (a.hidden || !a._f) continue; const f = a._f, l = Math.round(a.x) - (f.flip ? f.r[2] - f.ax : f.ax), r = l + f.r[2], X0 = vx, X1 = vx + W;
    const vis = r > X0 && l < X1; if (vis && (l < X0 - 2 || r > X1 + 2) && Math.abs(a.x - X0) > 6 && Math.abs(a.x - X1) > 6) out.push(`${a.id} cut at the edge`);
    if (set.room && !a.isPet && a.lift < 1 && (a.y < ROOM.face + 2 || a.y > ROOM.bottom - 1)) out.push(`${a.id} feet off the floor (y ${Math.round(a.y)})`);
  }
  for (const a of sc.actors) {
    if (a.hidden || a.lift > 1 || a.isPet) continue;
    for (const it of set.items) { if (it.gone || it.layer !== 'stand' || /^(tree|lamp|bush|flowerbed)/.test(it.name)) continue; const [w, h] = pieceSize(it.name); if (Math.abs(a.x - it.x) < w / 2 - 2 && a.y < it.y - 1 && a.y > it.y - Math.min(10, h * 0.6) && a.zv <= 0) { out.push(`${a.id} standing inside the ${it.name}`); break; } }
  }
  return out;
}
await mapHouses().catch(() => { });


// ------------------------------------------------------------------------------------------------ in a real house (Clover, 12-23)
// T = { dx, dy, mir, c }: a stage point (x, y) is drawn at (x + dx, y + dy), or mirrored about stage x = c first.
// drawInto adds everything standing to the house's own sorted list (items: { y, f }); drawOver draws the puffs, icons and
// picture bubbles on top. No set, no camera, no night, no rain: the house has its own.
export function worldX(T, x) { return (T.mir ? 2 * T.c - x : x) + T.dx; }
function wrap(ctx, T, fn) { return () => { ctx.save(); ctx.translate(T.dx, T.dy); if (T.mir) { ctx.translate(2 * T.c, 0); ctx.scale(-1, 1); } try { fn(); } finally { ctx.restore(); } }; }
export function drawInto(ctx, sc, T, items, o = {}) {
  for (const a of sc.actors) a._f = a.hidden ? null : a.frame();
  for (const a of sc.actors) if (!a.hidden && !(o.skip && o.skip(a))) items.push({ y: a.y + a.zv + T.dy, f: wrap(ctx, T, () => drawActor(ctx, a)), scene: a });
  for (const p of sc.props) if (!p.gone && !(o.skipProp && o.skipProp.has(p.name))) { if (p.heldBy) { const h = p.heldBy, back = h.dir === 'up'; items.push({ y: h.y + h.zv + (back ? -0.01 : 0.01) + p.zv + T.dy, f: wrap(ctx, T, () => p.draw(ctx)) }); } else items.push({ y: p.y + p.zv + T.dy, f: wrap(ctx, T, () => p.draw(ctx)) }); }
  for (const c of sc.cords) if (!c.gone) items.push({ y: c.depth() + T.dy, f: wrap(ctx, T, () => c.draw(ctx)) });
}
export function drawPropNow(ctx, T, p) { wrap(ctx, T, () => p.draw(ctx))(); }
export function drawSetItemNow(ctx, sc, T, it) { wrap(ctx, T, () => drawItem(ctx, it, sc))(); }
export function drawSet(ctx, sc, T, items, roles) { for (const it of sc.set.items) if (!it.gone && roles.includes(it.role)) items.push({ y: it.y + it.zv + T.dy, f: wrap(ctx, T, () => drawItem(ctx, it, sc)) }); }
export function drawProps(ctx, props, T, items) { for (const p of props) if (!p.gone && !p.heldBy) items.push({ y: p.y + p.zv + T.dy, f: wrap(ctx, T, () => p.draw(ctx)) }); }
export function drawOver(ctx, sc, T) {
  wrap(ctx, T, () => {
    for (const f of sc.fx) drawFxItem(ctx, sc, f);
    for (const gl of sc.glows || []) { if (gl.gone || gl.a <= 0) continue; const [r0, g0, b0] = ME.rgb(gl.color); const gr = ctx.createRadialGradient(gl.x, gl.y, 1, gl.x, gl.y, gl.r); gr.addColorStop(0, `rgba(${r0},${g0},${b0},${gl.a})`); gr.addColorStop(1, `rgba(${r0},${g0},${b0},0)`); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.fillRect(gl.x - gl.r, gl.y - gl.r, gl.r * 2, gl.r * 2); ctx.globalCompositeOperation = 'source-over'; }
    const z = sc.zoomK; sc.zoomK = 1; try { for (const pb of sc.pics || []) if (sc.t < pb.until && pb.who && !pb.who.hidden) drawPic(ctx, sc, pb); } finally { sc.zoomK = z; }
  })();
}
export const actorFrame = a => a._f || (a.hidden ? null : a.frame());
