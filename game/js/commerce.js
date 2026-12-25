// Commerce Row (Level 11): shops and offices to rent out (Marnie 2026-12-23; Wren's map, Patty's money, data/commerce.json).
// You buy a whole building and rent its spaces to businesses. One building at Level 11, a second at 13. Every lease runs some weeks;
// when one ends the business signs again or moves out, and a few days later three businesses want the space and you pick one.
// Rent comes in once a week for the whole building and waits like everybody's rent (game.js ROW). Something breaks now and then: you
// send a crew, and after four days without one that space stops paying (a roof or an elevator stops the whole building).
//
// These are NOT houses. They're never in S.owned, S.sale, S.tenants or S.problems, and on the map their lots are kind 'shop', so
// nothing that goes over your houses (honor, squatters, stories, pets, the market, the audit) ever sees them.
// Saved in S.cr (made the first time it's needed, so an old save just hasn't got one):
// The signs: the pictures show every space rented, with a blank board. The one word for whoever's in there (data names) is lettered here in the
// map kit's own letters, and an empty space gets its papered front with FOR LEASE from the bottom of looks_<season>.png. It's all drawn once
// onto one clear sheet over the map and kept until a business, a season or a look changes.
//   own:  { id: { day, price, up, shape, rday, due, work, units: [{ name, pay, until, stays, wk, going } or { free, offers }], bad: [{ k, u, all, day, cost }] } }
//   up:   { id: the day it comes down (0: stays up till it's bought) }     at: the day the next one goes up
//   done: { id: 1 } sold again after you did it up (it stays fixed up, and costs that much more)     was: { id: who was in there when you sold it }     n: buildings bought so far
import { D, S } from './game.js';
import * as G from './game.js';
import * as HD from './hoods.js';
import * as LV from './levels.js';
import * as LK from './fix/looks.js';
import { seasonOf } from './clock.js';
import * as uk from './uikit.js';

const HOOD = 'commerce', FROM = 11;
export let T = null;                                 // data/commerce.json
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o[k] == null ? '' : o[k]);
const W = (k, o) => fill((T && T.words && T.words[k]) || '', o || {});
const Wn = (k, n, o) => W(n <= 1 ? k + '_1' : k, Object.assign({ n }, o));      // "1 week left", never "1 weeks left"
const r5 = n => Math.round(n / 5) * 5;
const span = ([a, b], r = Math.random()) => a + r * (b - a);
// the same numbers every time for the same words (what's in a building before you own it)
export function dice(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; const x = h ^ (h >>> 13); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- setting up (main.js, after the neighborhoods)
export async function init(base = '') {
  T = await fetch(base + 'data/commerce.json').then(r => r.ok ? r.json() : null).catch(() => null);
  if (!T || !HD.meta(HOOD)) { T = null; return false; }
  G.ROW.ids = crIds;
  G.ROW.due = id => (rec(id) || {}).due || 0;
  G.ROW.take = id => { const b = rec(id), n = (b && b.due) || 0; if (n) b.due = 0; return n; };
  HD.hooks.own = h => h === HOOD && crIds().length > 0;
  HD.hooks.sum = h => h === HOOD ? summary() : null;
  LK.ext.ids = () => fixedUp(); LK.ext.look = id => isRow(id) && fixedUp().includes(id) ? 'decent' : null;
  if (!G.onReset.includes(reset)) G.onReset.push(reset);
  if (!init.hooked) { init.hooked = true; G.on(w => { stale(); if (w === 'day') day(); if (w === 'level' && market()) G.save(); }); }
  market();
  return true;
}
function reset() { GH = {}; stale(); market(); }               // a new game, or a save loaded
export const isRow = id => !!(T && T.buildings[id]);
export const open = () => !!T && HD.isOpen(HOOD);
export function st() { if (!S) return null; if (!S.cr) S.cr = { own: {}, up: {}, at: 0, done: {}, n: 0 }; return S.cr; }
export const rec = id => (S && S.cr && S.cr.own[id]) || null;
export const mine = id => !!rec(id);
export const crIds = () => Object.keys((S && S.cr && S.cr.own) || {});      // only the Row's: G.ROW has your shops in it too (js/shops.js)
export const forSale = id => !!(S && S.cr && S.cr.up[id] != null);
const fixedUp = () => { const c = S && S.cr; return c ? Object.keys(c.own).filter(id => c.own[id].shape === 'good' && T.buildings[id].shape !== 'good').concat(Object.keys(c.done).filter(id => !c.own[id])) : []; };
const row = id => T.buildings[id];
export const full = id => row(id).units.reduce((a, u) => a + u[1], 0);
export const shape = id => { const b = rec(id); return b ? b.shape : S && S.cr && S.cr.done[id] ? 'good' : row(id).shape; };
export const price = id => row(id).price + (S && S.cr && S.cr.done[id] ? row(id).do_up || 0 : 0);
const rate = id => ({ good: 1, rough: T.rough_pays, wreck: 0 })[shape(id)];
export const slots = () => { let n = 0; for (const l in T.slots) if (LV.level() >= +l) n = Math.max(n, T.slots[l]); return n; };
const nextSlot = () => Object.keys(T.slots).map(Number).sort((a, b) => a - b).find(l => l > LV.level());

// ---------------------------------------------------------------- who's in there
// a business comes with the one word on its board, so one only moves in where its word fits; nobody's in two places while there's anyone else
let WORD = null; const LIST = {};
function names() { if (!WORD) { WORD = {}; for (const k of ['shop', 'office']) { LIST[k] = []; for (const w in T.names[k]) for (const n of T.names[k][w]) { WORD[n] = w; LIST[k].push(n); } } } return WORD; }
export const wordOf = n => names()[n] || '';
export const wordW = (w, big) => { const L = T.letters[big ? 'big' : 'small']; let n = -1; for (const c of w) n += (L[c] || '').split('/')[0].length + 1; return n; };
export const fits = (id, i, n) => { const q = row(id).board && row(id).board[i]; return !q || wordW(wordOf(n)) <= q; };
function freshName(id, i, taken, r) { names(); const all = LIST[row(id).units[i][0]].filter(n => fits(id, i, n) && !taken.has(n)), far = all.filter(n => !DAY1().has(n)), L = far.length ? far : all; return L[Math.floor(r() * L.length)]; }
let D1 = null; const DAY1 = () => D1 || (D1 = new Set(Object.values(T.buildings).flatMap(b => (b.sign || []).filter(n => n !== 'LEASE'))));
const takenNow = () => { const s = new Set(); if (S && S.cr) for (const id in S.cr.own) for (const u of S.cr.own[id].units) { if (u.name) s.add(u.name); for (const o of u.offers || []) s.add(o.name); } return s; };
// a building nobody's sold you yet: who the painted signs say, how long they've got. Worked out from its id and the day, so nothing's saved
let GH = {};
function ghost(id) {
  const k = id + (S.cr && S.cr.done[id] ? '+' : '');
  if (!GH[k]) {
    const B = row(id), r = dice(k), taken = new Set(), sh = S.cr && S.cr.done[id] ? 'good' : B.shape, was = S.cr && S.cr.was && S.cr.was[id];   // sold by you: whoever was in there still is
    GH[k] = B.units.map(([kind], i) => {
      const sign = (B.sign || [])[i], roll = r(), len = Math.round(span(T.lease[kind].weeks, r())), gone = Math.round(len * (0.1 + 0.8 * r())) * 7;
      if (was) return was[i] ? { name: was[i], len, gone } : { free: 0 };
      const empty = sh === 'wreck' || sign === 'LEASE' || (B.empty ? B.empty.includes(i) : !sign && roll >= T.let); if (empty) return { free: 0 };
      const name = sign || freshName(id, i, taken, r); taken.add(name); return { name, len, gone };
    });
  }
  return GH[k].map((u, i) => { if (!u.name) return { free: 0 }; const L = u.len * 7, left = L - (u.gone + S.day) % L; return { name: u.name, pay: row(id).units[i][1], until: S.day + left, stays: T.lease.stays, wk: 1 }; });
}
export const units = id => (rec(id) ? rec(id).units : ghost(id));
const stopped = (b, i) => b.bad.some(q => S.day - q.day >= 4 && (q.all || q.u === i));
// what one space pays on rent day now
const pays = (id, u, i) => { const b = rec(id); return u.name && !(b && stopped(b, i)) ? r5(u.pay * rate(id)) : 0; };
export const now = id => !isRow(id) ? 0 : units(id).reduce((a, u, i) => a + pays(id, u, i), 0);
export const letCount = id => units(id).filter(u => u.name).length;
export const weeksLeft = u => Math.max(1, Math.ceil((u.until - S.day) / 7));
const wants = id => (rec(id) ? rec(id).units.filter(u => u.offers).length : 0);

// ---------------------------------------------------------------- what's for sale
// The first building waits alone until somebody buys it. After that a few at a time, one always from the cheaper half
const atOnce = () => { const A = T.for_sale.at_once; let n = 0; for (const l in A) if (LV.level() >= +l) n = A[l]; return n || A[Object.keys(A)[0]]; };
export function market() {
  if (!T || !S || !open()) return false; const c = st(), F = T.for_sale; let ch = false;
  if (!c.n && F.alone_till_sold) { if (c.up[F.first] == null) { c.up = { [F.first]: 0 }; note('news_open', { address: G.lot(F.first).address, money: money(price(F.first)) }, 'good'); return true; } return false; }
  const was = [];
  for (const id of Object.keys(c.up)) if (c.up[id] && S.day >= c.up[id]) { was.push(id); delete c.up[id]; ch = true; }
  if (S.day < (c.at || 0)) return ch;
  const all = Object.keys(T.buildings).sort((a, b) => price(a) - price(b)), half = new Set(all.slice(0, all.length >> 1));
  for (let i = 0; Object.keys(c.up).length < atOnce() && i < 9; i++) {
    let L = all.filter(id => !c.own[id] && c.up[id] == null && !was.includes(id));
    if (F.cheap_half && !Object.keys(c.up).some(id => half.has(id))) L = L.filter(id => half.has(id));
    const id = L[Math.floor(Math.random() * L.length)]; if (!id) break;
    c.up[id] = S.day + F.days_up; ch = true; note('news_sale', { address: G.lot(id).address, money: money(price(id)) }, 'good');
  }
  return ch;
}
const note = (k, o, t) => { (S.news = S.news || []).push({ t: t || 'good', text: W(k, o) }); };
export function buy(id) {
  const c = st(), p = price(id); if (G.MONEY.stop() || !open() || !forSale(id) || mine(id) || S.cash < p || crIds().length >= slots()) return false;
  const us = units(id).map((u, i) => u.name ? Object.assign({}, u) : { free: S.day + Math.round(span(T.lease[row(id).units[i][0]].empty_days)) });
  G.addCash(-p); c.own[id] = { day: S.day, price: row(id).price, up: c.done[id] ? row(id).do_up || 0 : 0, shape: shape(id), rday: S.day % 7, due: 0, work: 0, units: us, bad: [] };
  delete c.up[id]; delete c.done[id]; c.n = (c.n || 0) + 1; c.at = S.day + 2;
  G.did('bought_building', { house: id }); G.save(); G.emit('change'); return true;
}
export const sellFor = id => { const b = rec(id); return Math.round((b.price + (b.up || 0)) * T.sell_back / 50) * 50; };
export function sell(id) {
  const c = st(), b = rec(id); if (!b || b.work) return 0; const p = sellFor(id), rent = b.due || 0;
  if (b.shape === 'good' && row(id).shape !== 'good') c.done[id] = 1;
  (c.was = c.was || {})[id] = b.units.map(u => u.name || 0); delete c.own[id]; c.at = Math.max(c.at || 0, S.day + 2); GH = {};
  G.addCash(p + rent); G.did('sold_building', { house: id, price: p, cost: b.price + (b.up || 0) }); G.save(); G.emit('change'); return p;      // (rent already waiting is yours)
}
export const canDoUp = id => { const b = rec(id); return !!b && b.shape !== 'good' && !b.work; };
export function doUp(id) {
  const b = rec(id), p = row(id).do_up; if (!canDoUp(id) || S.cash < p) return false;
  G.addCash(-p); b.up = p; b.work = S.day + row(id).do_up_days; G.save(); G.emit('change'); return true;
}
export function crew(id, i) { const b = rec(id), q = b && b.bad[i]; if (!q || S.cash < q.cost) return false; G.addCash(-q.cost); b.bad.splice(i, 1); G.save(); G.emit('change'); return true; }
// one of the three moves in
export function pick(id, i, k) {
  const b = rec(id), u = b && b.units[i], o = u && (u.offers || []).find(x => x.k === k); if (!o) return null;
  b.units[i] = { name: o.name, pay: o.pay, until: S.day + o.weeks * 7, stays: o.stays, wk: o.wk }; G.save(); G.emit('change'); return o;
}
function offers(id, i) {
  const [kind, rent] = row(id).units[i], taken = takenNow(), P = T.lease.pick;
  return Object.keys(P).map(k => { const name = freshName(id, i, taken, Math.random); taken.add(name); return { k, name, pay: r5(rent * P[k].rent), weeks: Math.max(2, Math.round(span(T.lease[kind].weeks) * P[k].weeks)), stays: P[k].stays, wk: P[k].weeks }; });
}

// ---------------------------------------------------------------- a new day
export function day() {
  if (!T || !S) return;
  for (const id of crIds()) dayAt(id, rec(id), G.lot(id).address);
  market(); if (S.cr) { G.save(); G.emit('change'); }
}
function dayAt(id, b, address) {
  if (b.work && S.day >= b.work) { b.work = 0; b.shape = 'good'; note('news_done', { address }); }
  if (!b.work && b.shape !== 'wreck' && Math.random() < T.repairs.a_day) breakOne(id, b, address);
  if (b.bad.some(q => S.day - q.day === 4)) note('news_stop', { address }, 'bad');
  b.units.forEach((u, i) => {
    const L = T.lease[row(id).units[i][0]];
    if (u.name) {
      // three weeks before the end they say if they're going
      if (u.going == null && u.until - S.day <= T.lease.told_weeks_before * 7) { u.going = Math.random() >= u.stays ? 1 : 0; if (u.going) note('news_leave', { name: u.name, address, n: weeksLeft(u) }, 'bad'); }
      if (S.day >= u.until) {
        if (u.going) { note('news_left', { name: u.name, address }, 'bad'); b.units[i] = u = { free: S.day + Math.round(span(L.empty_days)) }; }
        else { u.until = S.day + Math.max(2, Math.round(span(L.weeks) * (u.wk || 1))) * 7; u.going = null; note('news_stay', { name: u.name, address }); }
      }
    }
    if (!u.name && !u.offers && b.shape !== 'wreck' && S.day >= u.free) { u.offers = offers(id, i); note('news_names', { address }); }
  });
  if (S.day % 7 === b.rday) { const n = now(id); if (n) { b.due = (b.due || 0) + n; note('news_rent', { address, money: money(n) }, 'rent'); } }
}
function breakOne(id, b, address) {
  const l = G.lot(id), se = seasonOf(S.day);
  const K = Object.entries(T.repairs.kinds).filter(([k, x]) => (!x.only || x.only.includes(l.type)) && (!x.sizes || x.sizes.includes(l.size)) && (!x.season || x.season === se) && !b.bad.some(q => q.k === k));
  if (!K.length) return; let r = Math.random() * K.reduce((a, x) => a + x[1].w, 0); const [k, x] = K.find(q => (r -= q[1].w) <= 0) || K[0];
  const shops = b.units.map((u, i) => i).filter(i => row(id).units[i][0] === 'shop'), at = k === 'awning' ? shops : b.units.map((u, i) => i);   // only a shop has an awning
  b.bad.push({ k, day: S.day, all: x.all ? 1 : 0, u: at[Math.floor(Math.random() * at.length)], cost: r5(x.cost * full(id)) });
  note('news_bad', { address, what: x.say }, 'bad');
}
function summary() {
  const ids = crIds(), c = S && S.cr;
  return { mine: ids.length, probs: ids.reduce((a, id) => a + rec(id).bad.length, 0), apps: ids.reduce((a, id) => a + wants(id), 0), sale: c ? Object.keys(c.up).length : 0, rent: ids.filter(id => rec(id).due).length, word: W('one') };
}

// ---------------------------------------------------------------- on the map and the screens
const unitName = (id, i) => { const [kind] = row(id).units[i], t = G.lot(id).type, before = row(id).units.slice(0, i).filter(u => u[0] === kind).length + 1; return t === 'office_building' ? W('floor_n', { n: i + 1 }) : row(id).units.filter(u => u[0] === kind).length > 1 ? W(kind + '_n', { n: before }) : W(kind); };
const front = l => (l.facing === 'back' ? Object.assign({}, l, { door: [l.x + (l.w >> 1) - 4, l.y + l.h] }) : l);    // its door is round the other side: the sign goes where you can see it
// ---------------------------------------------------------------- the signs
// the word in the middle of its board, on whole pixels. The door of a shop with offices upstairs (door) stands a little in front of the board's
// right end: the word sits left of it where there's room, and a row higher where there isn't
export function letter(x, word, q, ox, oy, door) {
  const [bx, by, bw, bh, c] = q, big = bh >= 12 && wordW(word, true) <= bw - 2, L = T.letters[big ? 'big' : 'small']; const ww = wordW(word, big), left = door && ww <= bw - 12; let px = bx - ox + ((bw - (left ? 8 : 0) - ww) >> 1); const py = by - oy + ((bh - (big ? 8 : 5)) >> 1) + (big ? 1 : door && !left ? -1 : 0);
  x.fillStyle = c; for (const ch of word) { const g = (L[ch] || '').split('/'); g.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') x.fillRect(px + i, py + j, 1, 1); }); px += g[0].length + 1; }
}
// one building's boards: a word for everybody who's in, the empty front for everybody who isn't
function dress(x, id, J, sheet, y0, ox, oy) {
  const us = units(id), door = G.lot(id).type === 'mixed_use', low = LK.lookNow(id) !== J.lots[id].today ? J.bands.h : 0;
  (J.signs[id] || []).forEach((q, i) => { if (!q) return; if (us[i].name) letter(x, wordOf(us[i].name), q, ox, oy, door); else {
    x.drawImage(sheet, q[9], y0 + low + q[10], q[7], q[8], q[5] - ox, q[6] - oy, q[7], q[8]); if (G.lot(id).type !== 'office_building') letter(x, wordW('FOR LEASE') <= q[2] - 2 ? 'FOR LEASE' : 'LEASE', [...q.slice(0, 4), '#b02830'], ox, oy, door);   // (an office's is painted)
  } });
}
const signsOf = id => units(id).map(u => u.name || '').join('|') + LK.lookNow(id);
let SHEET = null, sheetAt = 0, sheetKey = ''; export let drawn = 0;
export const stale = () => { sheetAt = 0; };         // something changed: look again before the next picture
function signSheet() {
  const se = D.map.season || 'fall', t = performance.now(); if (SHEET && SHEET.season === se && sheetAt && t - sheetAt < 1000) return SHEET.c;
  const J = LK.facts(HOOD), pic = LK.sheet(HOOD, se); if (!J || !J.signs || !pic) return null;
  const k = se + S.day + Object.keys(J.signs).map(signsOf).join(); sheetAt = t; if (SHEET && k === sheetKey) return SHEET.c;
  const c = (SHEET && SHEET.c) || document.createElement('canvas'), x = c.getContext('2d'); c.width = D.map.w || D.map.img.width; c.height = D.map.h || D.map.img.height; x.imageSmoothingEnabled = false;
  for (const l of D.map.lots) if (J.signs[l.id] && l.facing !== 'back') dress(x, l.id, J, pic, J.bands[se], 0, 0);
  SHEET = { c, season: se }; sheetKey = k; drawn++; return c;
}
// a building's own picture with its signs on, for the cards and the lists: { c, w, h } or null while it's loading
const PIC = {};
function portrait(id) {
  const J = LK.facts(HOOD), a = LK.houseArtNow(id) || HD.houseArt(id), pic = LK.sheet(HOOD, 'houses'); if (!J || !a || !pic) return null;
  const k = signsOf(id); if (PIC[id] && PIC[id].k === k) return PIC[id];
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = a.w; c.height = a.h; x.imageSmoothingEnabled = false; x.drawImage(a.img, a.sx, a.sy, a.w, a.h, 0, 0, a.w, a.h);
  dress(x, id, J, pic, J.bands.houses, a.x, a.y); return (PIC[id] = { k, c, w: a.w, h: a.h });
}
// the glass of an empty shop is papered over: no light in it at night
const papered = (id, w) => { const mx = w[0] + w[2] / 2, my = w[1] + w[3] / 2; const J = LK.facts(HOOD), us = units(id); return ((J && J.signs[id]) || []).some((q, i) => q && !us[i].name && mx >= q[5] && mx < q[5] + q[7] && my >= q[6] && my < q[6] + q[8]); };

export const CARD = {};      // the card's own parts, for the shops' pages (js/shops.js): show, close, holdBtn, wire, paint, done
export function install(UI, MapView) {
  const P = UI.prototype, M = MapView.prototype; if (P.__cr) return; P.__cr = true;
  const here = () => T && D.map && D.map.hood === HOOD && S;
  if (!document.getElementById('crStyle')) { const s = document.createElement('style'); s.id = 'crStyle'; s.textContent = `
    #overlay.cron { padding-bottom: 100px; } #overlay.cron .modal { display: flex; flex-direction: column; overflow: hidden; }
    .crtop { display: flex; gap: 10px; align-items: flex-end; flex: none; } .crtop canvas { flex: none; border: 2px solid var(--ink); border-radius: 6px; } .crtop.wide { flex-direction: column; align-items: stretch; gap: 6px; } .crtop.wide canvas { align-self: center; max-width: 100%; }
    .crtop .big { font-size: var(--f3); color: #2f7f3a; line-height: 24px; } .crscroll { overflow-y: auto; flex: 1 1 auto; min-height: 0; margin-top: 6px; touch-action: pan-y; } .crpin { flex: none; padding-top: 6px; }
    .cru { display: flex; align-items: center; gap: 6px; padding: 5px 4px 4px; border-top: 2px dashed rgba(43,35,64,.18); } .cru:first-child { border-top: 0; } .cru .name { font-size: var(--f2); line-height: 20px; } .cru .sub { font-size: var(--f1); line-height: 17px; }
    .cru .price { font-size: var(--f2); color: #2f7f3a; white-space: nowrap; } .cru.none .name { color: #8b8494; } .cru .off { color: #9a2620; text-decoration: line-through; } .cru .btn { flex: none; white-space: nowrap; }
    .crbad { background: #f6d2cf; border: 2px solid #c98a84; border-radius: 6px; padding: 5px 6px 4px; margin: 0 0 4px; display: flex; align-items: center; gap: 6px; font-size: var(--f1); line-height: 17px; } .crbad .btn { flex: none; white-space: nowrap; }
    .crnote { font-size: var(--f1); line-height: 17px; color: #6a4a1a; margin-top: 4px; } .crpin .btns { margin-top: 6px; }
    .opintro[data-moment="arrive_commerce"] .opskip { background: #241c33; color: #e4dcf0; }   /* a white cloud stands behind it here: the see-through one looked empty */
    .hoodsw.many { flex-wrap: wrap; } .hoodsw.many button { flex: 1 1 auto; min-height: 34px; padding: 0 5px; white-space: nowrap; }`; document.head.appendChild(s); }

  // the map: your flag. Prices and what needs you are in Detective Tingle and the To do list, like the houses' (Basil, calm.js)
  const shelter = M.drawShelter; M.drawShelter = function (ctx) {
    const r = shelter.apply(this, arguments);
    if (here()) { try { const c = signSheet(); if (c) ctx.drawImage(c, 0, 0); } catch (e) { console.error(e); } }
    if (here() && S.cr) for (const l of D.map.lots) { if (mine(l.id)) this.flag(ctx, l); }
    return r;
  };
  // lights after dark: some of the panes, more of them the more of it is rented; an empty building stays dark
  const windows = M.windows; M.windows = function (ctx, night) {
    const r = windows.apply(this, arguments); if (!here()) return r;
    for (const l of D.map.lots) {
      if (!isRow(l.id)) continue; const share = letCount(l.id) / row(l.id).units.length; if (!share) continue;
      const seed = dice(l.id), late = G.hour() >= 22 ? 0.35 : 1; ctx.fillStyle = night ? 'rgba(255,214,140,0.7)' : 'rgba(255,214,140,0.4)';
      for (const w of LK.windowsOf(l) || l.windows || []) if (seed() < 0.6 * share * late && !papered(l.id, w)) ctx.fillRect(w[0], w[1], w[2], w[3]);
    }
    return r;
  };
  // arriving: your building in the middle of the screen, or the one that's for sale
  const onHood = M.onHood; if (onHood) M.onHood = function (a) {
    const r = onHood.apply(this, arguments);
    if (a && a.to === HOOD && S.cr) { const id = crIds()[0] || Object.keys(S.cr.up)[0], l = id && G.lot(id); if (l) { this.v.cx = l.x + l.w / 2; this.v.cy = l.y + l.h / 2; this.v.clamp && this.v.clamp(); } }
    return r;
  };
  const tapLot = P.tapLot; P.tapLot = function (l) { if (l && isRow(l.id) && open()) { uk.sfx('pop'); return this.crCard(l.id); } return tapLot.apply(this, arguments); };
  const openHouse = P.openHouse; P.openHouse = function (id) { if (isRow(id)) return this.crCard(id); return openHouse.apply(this, arguments); };   // there's no inside to walk into

  // ---- the cards. All of them stay clear of the bottom 90 px (the thumb rule)
  const close = ui => { ui.closeModal(); $('overlay').classList.remove('cron'); };
  const show = (ui, html) => { const o = $('overlay'), same = o.classList.contains('cron') && !o.classList.contains('hidden') && o.querySelector('.modal'); if (same) { const sc = o.querySelector('.crscroll'), top = sc ? sc.scrollTop : 0; same.innerHTML = html; const s2 = o.querySelector('.crscroll'); if (s2) s2.scrollTop = top; } else { ui.modal(html); o.classList.add('cron'); o.onpointerdown = e => { if (e.target === o) close(ui); }; } };
  const holdBtn = (id, label, cost, cls = 'green') => S.cash < cost ? `<button class="btn ${cls} wide" id="${id}" disabled>${esc(W('need_more', { money: money(cost - S.cash) }))}</button>`
    : `<button class="btn ${cls} wide holdbtn" id="${id}"><span class="ringhost">${uk.icon('coin', 1)}</span><span>${esc(label)}</span><span class="fillbar"></span></button>`;
  const wire = (ui, id, then, tip) => { const b = $(id); if (b && !b.disabled) uk.hold(b, 750, then, { ringAt: b.querySelector('.ringhost'), onTap: () => { uk.bump(b, 'wig'); uk.sfx('nope'); ui.toast(W(tip || 'hold')); } }); };
  // the building itself, whole pixels, standing on the Row's pavement; a row of shops is wide, so its picture goes across the top of the card
  const wide = id => { const l = G.lot(id); return l.w > l.h * 1.3; };
  const paint = (s, c0, w, h, k) => {      // s: the empty spot; c0: the building on its own canvas; k: how many times its size
    const c = document.createElement('canvas'), pad = 6; c.width = w + pad * 2; c.height = h + pad + 4; c.style.cssText = `width:${c.width * k}px;height:${c.height * k}px;image-rendering:pixelated`;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.fillStyle = '#b9dcef'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#cdbfae'; x.fillRect(0, c.height - 7, c.width, 7); x.fillStyle = '#a3958a'; x.fillRect(0, c.height - 7, c.width, 1); x.drawImage(c0, pad, pad); c.id = 'crPic'; s.replaceWith(c);
  };
  const picture = (id, big = 2) => {
    const s = $('crPic'), a = portrait(id); if (!s) return; if (!a) { setTimeout(() => $('crPic') === s && picture(id, big), 200); return; }
    paint(s, a.c, a.w, a.h, Math.max(1, Math.min(big, Math.floor((wide(id) ? 330 : 210) / (a.w + 12)), Math.floor(170 / a.h))));
  };
  const head = (id, more) => { const l = G.lot(id); return `<div class="crtop ${wide(id) ? 'wide' : ''}"><span id="crPic"></span><div class="grow"><h2 style="margin:0">${esc(l.address)}</h2><div class="sub">${esc(W('type_' + l.type))}</div>${more}</div></div>`; };
  const done = ui => { ui.refresh && ui.refresh(); ui.renderRentTray && ui.renderRentTray(); if (ui.screen === 'houses') ui.renderHouses(); if (ui.screen === 'estate') ui.renderEstate(); };
  Object.assign(CARD, { show, close, holdBtn, wire, paint, done });

  P.crCard = function (id) {
    const b = rec(id), up = forSale(id), us = units(id), sh = shape(id), B = row(id), nw = now(id), fl = full(id), r = rate(id);
    const line = u => { if (u.going) return Wn('leaving', weeksLeft(u)); return Wn('weeks_left', weeksLeft(u)); };
    const rows = us.map((u, i) => {
      const nm = unitName(id, i);
      if (u.name) { const off = b && stopped(b, i); return `<div class="cru"><div class="grow"><div class="name">${esc(u.name)}</div><div class="sub">${esc(nm)} · ${esc(line(u))}</div></div><span class="price ${off ? 'off' : ''}">${money(r5(u.pay * r))}/wk</span></div>`; }
      const sub = !b ? '' : sh === 'wreck' ? W('after_doup') : u.offers ? '' : Wn('names_in', u.free - S.day);
      return `<div class="cru none"><div class="grow"><div class="name">${esc(W('empty'))}</div><div class="sub">${esc(nm)}${sub ? ' · ' + esc(sub) : ''}</div></div>${u.offers ? `<button class="btn small gold" data-crpick="${i}">${esc(W('names'))}</button>` : `<span class="sub">${money(B.units[i][1])}/wk</span>`}</div>`;
    }).join('');
    const bad = b ? b.bad.map((q, i) => { const left = 4 - (S.day - q.day), say = T.repairs.kinds[q.k].say; return `<div class="crbad"><div class="grow">${esc(say.charAt(0).toUpperCase() + say.slice(1))} (${esc(q.all ? W('whole') : unitName(id, q.u))})<br>${esc(left > 0 ? Wn('stops_in', left) : W('stopped'))}</div><button class="btn small orange" data-crcrew="${i}" ${S.cash < q.cost ? 'disabled' : ''}>${esc(W('crew', { money: money(q.cost) }))}</button></div>`; }).join('') : '';
    const state = b && b.work ? Wn('working', b.work - S.day) : sh === 'rough' ? W('rough') : sh === 'wreck' ? W('wreck') : '';
    const top = up && !b ? `<div class="big">${money(price(id))}</div>` : '';
    const rent = `<div class="sub">${esc(nw === fl ? W('full_line', { full: money(fl) }) : W('rent_line', { now: money(nw), full: money(fl) }))}</div>`;
    const owned = crIds().length, max = slots(), nx = nextSlot();
    let act = '';
    if (b) act = `${b.due ? `<button class="btn gold wide" id="crCollect">${esc(W('collect', { money: money(b.due) }))}</button>` : ''}${canDoUp(id) ? `<div style="margin-top:6px">${holdBtn('crDoUp', W('doup_btn', { money: money(B.do_up) }), B.do_up)}</div><div class="crnote">${esc(W('doup_days', { n: B.do_up_days }))}</div>` : ''}<div class="btns"><button class="btn gray" id="crSell">${esc(W('sell'))}</button><button class="btn navy" id="crNo">${esc(W('close'))}</button></div>`;
    else if (up) act = `${owned >= max ? `<div class="crnote">${esc(max >= 2 || !nx ? W('place_2') : W('place_1', { n: nx }))}</div>` : G.MONEY.stop() ? `<button class="btn green wide" id="crBuy" disabled>${esc(G.MONEY.stop())}</button>` : holdBtn('crBuy', W('buy', { money: money(price(id)) }), price(id))}<button class="btn gray wide" id="crNo" style="margin-top:6px">${esc(W('close'))}</button>`;
    else act = `<div class="crnote">${esc(W('not_for_sale'))}</div><button class="btn gray wide" id="crNo" style="margin-top:6px">${esc(W('close'))}</button>`;
    show(this, `${head(id, top + rent + (b ? `<div class="sub">${esc(W('rent_day', { day: G.weekday(b.rday || 7) }))}</div>` : ''))}
      ${state ? `<div class="crnote">${esc(state)}${!b && B.do_up && sh !== 'good' ? '. ' + esc(W('doup', { money: money(B.do_up), n: B.do_up_days })) : ''}</div>` : ''}<div class="crscroll">${bad}${rows}</div><div class="crpin">${act}</div>`);
    picture(id); $('crNo').onclick = () => close(this);
    document.querySelectorAll('[data-crpick]').forEach(x => x.onclick = () => { uk.sfx('pop'); this.crPick(id, +x.dataset.crpick); });
    document.querySelectorAll('[data-crcrew]').forEach(x => x.onclick = () => { if (!crew(id, +x.dataset.crcrew)) return uk.sfx('nope'); uk.sfx('coin'); this.toast(W('crew_done'), 'good'); done(this); this.crCard(id); });
    if ($('crSell')) $('crSell').onclick = () => { if (b.work) { uk.sfx('nope'); return this.toast(W('sell_working')); } uk.sfx('pop'); this.crSell(id); };
    if ($('crCollect')) $('crCollect').onclick = () => { const q = $('crCollect'); this.cashLag++; const n = G.collectAt(id); if (!n) { this.cashLag--; return; } uk.flyTo(this.fx, q, $('walletIco'), { n: 5, onEach: i => { if (i % 2 === 0) uk.sfx('coin', { rate: 1 + i * .06, vol: .6 }); }, onDone: () => this.walletGulp(n) }); done(this); this.crCard(id); };
    wire(this, 'crBuy', () => { if (!buy(id)) return uk.sfx('nope'); uk.sfx('sold'); uk.buzz([30, 40, 60]); done(this); this.crCard(id); const m = document.querySelector('#overlay .modal'); if (m) { m.style.position = 'relative'; uk.stamp(m, 'SOLD'); } uk.confetti(this.fx, { n: 24 }); this.toast(W('bought', { address: G.lot(id).address }), 'good', 'house'); });
    wire(this, 'crDoUp', () => { if (!doUp(id)) return uk.sfx('nope'); uk.sfx('sold'); done(this); this.crCard(id); });
  };
  // three businesses want an empty space: pick one
  P.crPick = function (id, i) {
    const u = units(id)[i], r = rate(id); if (!u || !u.offers) return this.crCard(id);
    show(this, `${head(id, `<div class="sub">${esc(unitName(id, i))}</div>`)}<div class="crnote">${esc(W('pick_title'))}</div><div class="crscroll">${u.offers.map(o => `<div class="cru"><div class="grow"><div class="name">${esc(o.name)}</div><div class="sub">${esc(W('pick_line', { rent: money(r5(o.pay * r)), weeks: o.weeks }))}</div><div class="sub">${esc(W(o.k))}</div></div><button class="btn small green" data-crsign="${o.k}">${esc(W('sign'))}</button></div>`).join('')}</div>
      <div class="crpin"><button class="btn gray wide" id="crNo">${esc(W('back'))}</button></div>`);
    picture(id, 1); $('crNo').onclick = () => { uk.sfx('pop'); this.crCard(id); };
    document.querySelectorAll('[data-crsign]').forEach(b => b.onclick = () => { const o = pick(id, i, b.dataset.crsign); if (!o) return uk.sfx('nope'); uk.sfx('flip'); this.toast(W('signed', { name: o.name, weeks: o.weeks }), 'good'); done(this); this.crCard(id); });
  };
  P.crSell = function (id) {
    const p = sellFor(id);
    show(this, `${head(id, `<div class="big">${money(p)}</div>`)}<div class="crnote">${esc(W('sell_line', { money: money(p) }))} ${esc(letCount(id) ? W('sell_stay') : '')}</div><div class="crpin">${holdBtn('crYes', W('sell_btn', { money: money(p) }), -1, 'orange')}<button class="btn gray wide" id="crNo" style="margin-top:6px">${esc(W('back'))}</button></div>`);
    picture(id); $('crNo').onclick = () => { uk.sfx('pop'); this.crCard(id); };
    wire(this, 'crYes', () => { const n = sell(id); if (!n) return uk.sfx('nope'); uk.sfx('sold'); uk.buzz([30, 40, 60]); close(this); done(this); this.toast(W('sold', { money: money(n) }), 'good', 'house'); }, 'hold_sell');
  };

  // ---- For Sale: its page is the buildings; the switch along the top keeps two short rows once there are many neighborhoods
  const estate = P.renderEstate; P.renderEstate = function () {
    const r = estate.apply(this, arguments), el = $('listPanel'), sw = el && el.querySelector('.hoodsw'); if (!sw || !open()) return r;
    sw.classList.add('many'); const ids = Object.keys((S.cr || {}).up || {}).sort((a, b) => price(a) - price(b)), n = sw.querySelector(`[data-shood="${HOOD}"] span`); if (n) n.textContent = ids.length;
    if (this.saleHood !== HOOD) return r;
    const sc = el.querySelector('.scroll'), own = crIds().length, nx = nextSlot();
    sc.innerHTML = `<div class="sub" style="padding:6px 8px 2px">${esc(nx ? W('places_next', { n: own, max: slots(), level: nx }) : W('places', { n: own, max: slots() }))}</div>` + (ids.map(id => rowHtml(id, `<span class="price">${money(price(id))}</span>`)).join('') || `<div class="sub hand" style="padding:8px">${esc(W('none_up'))}</div>`);
    wireRows(this, sc); return r;
  };
  const rowHtml = (id, last, needs) => `<div class="lrow hrow ${needs ? 'needs' : ''}" data-crb="${id}"><span data-crt="${id}"></span><div class="grow"><div class="name">${esc(G.lot(id).address)}</div><div class="sub">${esc(W('row_line', { let: letCount(id), n: row(id).units.length, now: money(now(id)) }))}</div>${last}</div><span class="go">&#9654;</span></div>`;
  const small = (ui, id) => {
    const c = ui.thumb(id), go = n => { const a = portrait(id), x = c.getContext('2d'); if (!a) { if (n) setTimeout(() => go(n - 1), 150); return; } const s = Math.min((c.width - 4) / a.w, (c.height - 4) / a.h);
      x.imageSmoothingEnabled = false; x.fillStyle = '#b9dcef'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#cdbfae'; x.fillRect(0, c.height - 6, c.width, 6); x.drawImage(a.c, 0, 0, a.w, a.h, Math.round((c.width - a.w * s) / 2), Math.round(c.height - a.h * s - 3), Math.round(a.w * s), Math.round(a.h * s)); };
    go(40); return c;
  };
  const wireRows = (ui, el) => { el.querySelectorAll('[data-crt]').forEach(s => s.replaceWith(small(ui, s.dataset.crt))); el.querySelectorAll('[data-crb]').forEach(x => x.onclick = () => { uk.bump(x); uk.sfx('pop'); ui.crCard(x.dataset.crb); }); };
  // ---- My Houses: your buildings have their own heading at the end of the list
  const houses = P.renderHouses; P.renderHouses = function () {
    const r = houses.apply(this, arguments), el = $('listPanel'), ids = T ? crIds() : []; if (!el || !ids.length) return r;
    const on = el.querySelector('[data-ht].on'), tab = on ? on.dataset.ht : 'rented', sc = el.querySelector('.scroll'), L = ids.filter(id => (letCount(id) > 0) === (tab === 'rented'));
    el.querySelectorAll('[data-ht]').forEach(b => { const n = ids.filter(id => (letCount(id) > 0) === (b.dataset.ht === 'rented')).length; if (n) b.textContent = b.textContent.replace(/\d+/, x => +x + n); });
    if (!L.length) return r;
    if (!sc.querySelector('.lrow, .hoodhead')) sc.innerHTML = '';
    const d = document.createElement('div');
    d.innerHTML = `<div class="hoodhead">${esc(HD.meta(HOOD).name)} <span class="n">· ${ids.length} ${esc(W('one'))}${ids.length === 1 ? '' : 's'}</span></div>` + L.map(id => {
      const b = rec(id), N = []; if (b.bad.length) N.push(['prob', b.bad.length > 1 ? b.bad.length + ' problems' : '1 problem']); if (b.due) N.push(['rent', money(b.due) + ' rent']); if (wants(id)) N.push(['apps', W('names')]); if (b.work) N.push(['work', Wn('working', b.work - S.day)]);
      return rowHtml(id, N.length ? `<div class="hneeds">${N.map(n => `<span class="nd nd-${n[0]}">${esc(n[1])}</span>`).join('')}</div>` : '', N.length > 0);
    }).join('');
    wireRows(this, d); sc.appendChild(d); return r;
  };
}
