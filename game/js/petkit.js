// Cats and dogs for the shelter, the tap menu and your pet's card: the pictures, the words, and one place that
// changes the save. Olive, 2026-12-21. The rules themselves are Patty's (peoplemaker.js), the words Moss's
// (data/speech/shelter.json), the art Mabel's (assets/sprites/pets.png + pets.json).
import * as G from './game.js';
import { S } from './game.js';
import * as F from './folk.js';
import * as uk from './uikit.js';
import { drawFx } from './sprites.js';

export const PK = { sheet: null, words: null, shelter: null };
async function json(u) { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } }
const image = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
let loading = null;
export function load() {
  if (loading) return loading;
  return (loading = (async () => {
    const [sheet, words, shelter] = await Promise.all([json('assets/sprites/pets.json'), json('data/speech/shelter.json'), json('assets/shelter/shelter.json')]);
    PK.words = words;
    if (shelter) { shelter.img = await image('assets/shelter/' + (shelter.image || 'shelter.png')); if (shelter.img) PK.shelter = shelter; }
    if (sheet) { sheet.img = await image('assets/sprites/' + (sheet.image || 'pets.png')); if (sheet.img) PK.sheet = sheet; }
    return PK;
  })());
}

// ---------------------------------------------------------------- the save
const own = n => (F.PM && typeof F.PM[n] === 'function' ? F.PM[n] : null);
const DIALS = { pet_fee: 50, treat_bag_price: 5, treat_bag_size: 6, my_pets_max: 1 };
export const dial = k => { const d = ((F.PM && F.PM.PM && F.PM.PM.parts) || {}).dials || {}; return typeof d[k] === 'number' ? d[k] : DIALS[k]; };
export const myPets = () => (Array.isArray(S.myPets) ? S.myPets : (S.myPets = []));
export const treats = () => Math.max(0, Math.floor(+S.treats || 0));
export const roomForPet = () => myPets().length < dial('my_pets_max');
export const isMine = pet => !!pet && myPets().some(p => p.id === pet.id);
export const MAX_NAME = 14;
// what somebody typed, made safe to show anywhere: no tags, no {fill-ins}, no *stars* (those mean an action in this game)
export const cut = s => { let o = ''; for (const c of String(s)) { if (o.length + c.length > MAX_NAME) break; o += c; } return o; };   // the same 14 as Patty's rule, never half an emoji
export const cleanName = s => cut(String(s == null ? '' : s).replace(/[<>{}*\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim()).trim();

// STAND-IN rules, used only for a function Patty's peoplemaker.js doesn't have yet. Same names, same answers.
const STANDIN = {
  adopt({ kind, look, name, sex }) {
    if (!roomForPet()) return { ok: false, why: 'full' };
    const fee = dial('pet_fee'); if (S.cash < fee) return { ok: false, why: 'cash' };
    const pet = { id: 'my_pet_' + (myPets().reduce((n, p) => Math.max(n, +String(p.id).replace(/\D/g, '') || 0), 0) + 1), kind, look, name, sex, day: S.day };
    G.addCash(-fee); myPets().push(pet); return { ok: true, pet };
  },
  buyTreats() {
    const price = dial('treat_bag_price'); if (S.cash < price) return { ok: false, why: 'cash' };
    G.addCash(-price); S.treats = treats() + dial('treat_bag_size'); return { ok: true, left: S.treats };
  },
  giveTreat() { if (treats() < 1) return { ok: false, why: 'none', left: 0, hearts: 0, who: [] }; S.treats = treats() - 1; return { ok: true, left: S.treats, hearts: 0, who: [] }; }
};
export const usingStandins = () => Object.keys(STANDIN).filter(k => !own(k));
const run = (k, ...a) => { const r = (own(k) || STANDIN[k])(...a) || { ok: false }; if (r.ok) { G.save(); G.emit('change'); } return r; };
export const adopt = o => run('adopt', o);
export const buyTreats = () => run('buyTreats');
export const giveTreat = pet => run('giveTreat', pet);
export function rename(id, name) {
  const p = myPets().find(x => x.id === id), n = cleanName(name); if (!p || !n) return false;
  p.name = n; G.save(); G.emit('change'); return true;
}

// ---------------------------------------------------------------- the words (Moss). [Square brackets] are placeholders until the file lands
const last = {};
export function pickNew(key, list) {
  if (!list || !list.length) return ''; if (list.length < 2) return list[0];
  let i; do i = Math.floor(Math.random() * list.length); while (i === last[key]); last[key] = i; return list[i];
}
const at = path => path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : null), PK.words);
// some of the dog lines are only for one size: {line, size}
export function words(path, size) { const v = at(path); return (Array.isArray(v) ? v : v ? [v] : []).filter(x => !(x && x.size) || x.size === size).map(x => (typeof x === 'string' ? x : x && x.line)).filter(x => typeof x === 'string' && x); }
export function fill(s, pet, o = {}) {
  if (pet && own('fillPet')) s = own('fillPet')(s, pet);
  const g = { f: ['she', 'her', 'her'], m: ['he', 'him', 'his'] }[pet && pet.sex] || ['it', 'it', 'its'];
  const v = { pet: pet && pet.name, he: g[0], him: g[1], his: g[2], kind: pet && pet.kind, fee: G.fmtMoney(dial('pet_fee')), n: o.n };
  return String(s).replace(/\{(\w+)\}/g, (m, k, i, all) => { const w = v[k.toLowerCase()]; if (w == null) return m; const b = all.slice(0, i), up = !/[\w}]/.test(b) || /[.!?…*]["')\]]?\s*["'(]?$/.test(b); return up ? String(w)[0].toUpperCase() + String(w).slice(1) : String(w); });
}
// a line that needs something we don't know yet (a name, he or she) is left out, so a {fill-in} never shows
export function speak(path, pet, o) {
  const list = words(path, pet && (String(pet.look).match(/^dog_(\w+?)_/) || [])[1]).map(x => fill(x, pet, o)).filter(x => !/\{\w+\}/.test(x));
  return list.length ? pickNew(path, list) : `[${path}]`;
}
export const keeper = () => { const k = (PK.words && PK.words.keeper) || {}; return { id: k.id || 'shelter', name: k.name || '[keeper]' }; };
export const placeName = () => ((PK.words && PK.words.place) || {}).name || 'The animal shelter';
export const nameIdeas = (kind, sex) => { const n = words(`names.${kind}.${sex}`).concat(words(`names.${kind}.any`)); return n.length ? n : ['[name 1]', '[name 2]', '[name 3]', '[name 4]']; };

// ---------------------------------------------------------------- the looks
const LISTS = { cat: ['calico', 'black', 'gray', 'orange', 'white', 'tuxedo', 'siamese', 'brown'], small: ['tan', 'white', 'black', 'brown'], mid: ['gold', 'black', 'brown', 'spotted'], big: ['gray', 'brown'] };
export function looksOf(kind, size) {
  const PMx = F.PM || {};
  if (kind === 'cat') return PMx.CATS && PMx.CATS.length ? PMx.CATS.slice() : LISTS.cat.map(c => 'cat_' + c);
  return ((PMx.DOGS && PMx.DOGS[size]) || LISTS[size]).map(c => `dog_${size}_${c}`);
}
export const colorName = look => { const c = look.split('_').pop(); return c[0].toUpperCase() + c.slice(1); };
export const SIZES = [['small', 'Small'], ['mid', 'Middle'], ['big', 'Big']];

// ---------------------------------------------------------------- drawing
// plain boxes, the right names and about the right size, for any look Mabel's sheet doesn't have yet
const BOX = { cat: [16, 13], small: [15, 12], mid: [20, 17], big: [26, 23], bear: [34, 30] };
const COAT = { calico: '#d98a4a', black: '#3a3640', gray: '#9a98a4', orange: '#e8923a', white: '#f3efe6', tuxedo: '#55505e', siamese: '#e2cfae', brown: '#8a5a38', tan: '#d8b07a', gold: '#e3b04e', spotted: '#e8e2d6', cat: '#a5784a', bear: '#c79a5e' };
const boxOf = look => BOX[look === 'bear' ? 'bear' : /cat/.test(look) ? 'cat' : look.split('_')[1]] || BOX.mid;
export const hasArt = (look, anim = 'idle') => !!(PK.sheet && PK.sheet.anims[look + '_' + anim]);
// how long an animation takes, in seconds
export function animLen(look, anim) { const a = PK.sheet && PK.sheet.anims[look + '_' + anim]; return a ? a.frames.length / (a.fps || 4) : 1; }
export function frameAt(look, anim, t) {
  const A = PK.sheet && PK.sheet.anims, a = A && (A[look + '_' + anim] || A[look + '_idle']); if (!a) return null;
  let i = Math.floor(Math.max(0, t) * (a.fps || 4)); i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length;
  return PK.sheet.frames[a.frames[i]] || null;
}
export function petSize(look) { const r = frameAt(look, 'idle', 0); return r ? [r[2], r[3]] : boxOf(look); }
// feet (bottom-center) at x, y; z: how many times bigger
export function drawPet(ctx, look, anim, t, x, y, z = 1) {
  const r = frameAt(look, anim, t);
  if (r) { ctx.drawImage(PK.sheet.img, r[0], r[1], r[2], r[3], Math.round(x - r[2] * z / 2), Math.round(y - r[3] * z + z), r[2] * z, r[3] * z); return; }
  const [w, h] = boxOf(look), hop = /happy|zoom|tailchase|beg/.test(anim) ? Math.abs(Math.sin(t * 9)) * 3 : 0, sq = /sleep|land/.test(anim) ? .6 : /eat/.test(anim) ? .85 + .1 * Math.sin(t * 14) : 1 + .04 * Math.sin(t * 3);
  const H = Math.round(h * sq) * z, X = Math.round(x - w * z / 2), Y = Math.round(y - H - hop * z + z);
  ctx.fillStyle = '#2b2340'; ctx.fillRect(X, Y, w * z, H); ctx.fillStyle = COAT[look === 'bear' ? 'bear' : look.split('_').pop()] || '#c8a070'; ctx.fillRect(X + z, Y + z, (w - 2) * z, H - 2 * z);
}
// a piece of Mabel's shelter sheet (shelter_inside, treat, treat_bag) as a canvas, or null
export function shelterArt(name) { const r = PK.shelter && PK.shelter.frames[name]; if (!r) return null; const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(PK.shelter.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); return c; }
// just the animal, cropped to what's really drawn, on a canvas of size x size (swatches and small pictures)
const crops = new Map();
function crop(look) {
  if (crops.has(look)) return crops.get(look);
  const [w, h] = petSize(look), c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; drawPet(x, look, 'idle', 0, c.width / 2, h);
  const d = x.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, e = 0, f = 0;
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3]) { a = Math.min(a, i); b = Math.min(b, j); e = Math.max(e, i); f = Math.max(f, j); }
  const r = { c, x: a, y: b, w: Math.max(1, e - a + 1), h: Math.max(1, f - b + 1) }; crops.set(look, r); return r;
}
export function petPicture(look, w = 76, h = 48) {   // as big as fits at whole pixels, standing at the bottom
  const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingEnabled = false;
  const r = crop(look), z = Math.max(1, Math.min(3, Math.floor(Math.min(w / r.w, h / r.h))));
  x.drawImage(r.c, r.x, r.y, r.w, r.h, Math.round((w - r.w * z) / 2), h - r.h * z, r.w * z, r.h * z); return o;
}

// one animal that's alive on a canvas: it does its own things, and act() makes it do something right now
export class LivePet {
  constructor(look) { this.t0 = performance.now(); this.hearts = []; this.queue = []; this.show(look); }
  now() { return (performance.now() - this.t0) / 1000; }
  show(look) { if (this.look === look) return; this.look = look; this.queue = []; this.start('idle', 2.5); }
  start(anim, secs) { this.anim = anim; this.at = this.now(); this.until = this.at + secs; }
  act(...anims) { this.queue = anims.slice(); this.next(); }
  heart() { if (hasArt(this.look, 'happy')) return;   // Mabel's happy pose has its own heart
    this.hearts.push({ t0: this.now(), dx: (Math.random() - .5) * 14 }); if (this.hearts.length > 6) this.hearts.shift(); }
  next() {
    if (this.queue.length) { const a = this.queue.shift(); return this.start(a, Math.max(1.1, animLen(this.look, a))); }
    if (uk.still()) return this.start('idle', 5);
    const cat = /cat/.test(this.look), more = this.look === 'bear' ? ['sit'] : cat ? ['sit', 'wash', 'stretch', 'stare'] : ['sit', 'beg', 'tailchase'];
    const ok = more.filter(a => !PK.sheet || hasArt(this.look, a));
    if (this.anim !== 'idle' || !ok.length) return this.start('idle', 2 + Math.random() * 2.5);
    const a = ok[Math.floor(Math.random() * ok.length)]; this.start(a, Math.max(1.6, Math.min(3.2, animLen(this.look, a) * 2)));
  }
  draw(ctx, x, y, z = 1) {
    const t = this.now(); if (t > this.until) this.next();
    const calm = uk.still() && this.anim === 'idle';
    drawPet(ctx, this.look, this.anim, calm ? 0 : t - this.at, x, y, z);
    const top = petSize(this.look)[1] * z; this.hearts = this.hearts.filter(h => t - h.t0 < 1.2);
    for (const h of this.hearts) { const k = (t - h.t0) / 1.2; drawFx(ctx, 'fx_heart', x + h.dx * z / 2, y - top * .8 - k * 12, k > .7 ? 1 - (k - .7) / .3 : 1); }
  }
}
