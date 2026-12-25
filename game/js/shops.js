// Shops you rent out (Level 8): the plain shops on Main Street and in the other neighborhoods (Maple 2026-12-24; Patty's money, data/shops.json).
// You buy the building and the shop in it pays you rent once a week. It never needs energy and it can all be left alone.
//  - Midtown's have their own people. They stay for good, and owning the building does one small real thing for you (helps in the data).
//  - The other neighborhoods' are one trade under the painted sign: a lease runs some weeks, then they sign again or move out, and a few days
//    later three others in the same trade want it and you pick one.
//  - Something breaks now and then: a crew fixes it; after four days without one that shop stops paying.
//  - At most once a fortnight in the whole game a shop asks for something small (letters.js, so one letter at a time). Yes: you pay a little, it's on
//    the map from then on and the rent goes up a hair. No, or no answer: nothing happens.
//  - A few are for sale at a time in each neighborhood, and they take turns. That's worked out from the day, never saved.
// The card's parts are Commerce Row's (commerce.js CARD). Like its buildings, a shop is never in S.owned or anything that goes over your houses.
// Saved in S.shops (made when you buy the first one, so an old save just hasn't got it):
//   own:  { id: { day, price, rday, due, name, until, stays, wk, going, pay, last, or free, offers; yes: [wants], bad: { k, day, cost } | null } }
//   was:  { id: { name, yes } } sold again: who's in there and what's out front      ask: { id, k } the letter that's out      asked: its day      had: the last wants
//   step: { id: day } when a shop last did its small thing
import { D, S } from './game.js';
import * as G from './game.js';
import * as HD from './hoods.js';
import * as LV from './levels.js';
import * as LK from './fix/looks.js';
import * as SO from './social.js';
import * as CR from './commerce.js';
import { seasonOf } from './clock.js';
import * as uk from './uikit.js';

let LET = null;                                      // letters.js, fetched in init: calm.js brings this file in even where the game itself never starts
export let T = null;                                 // data/shops.json
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n), r5 = n => Math.round(n / 5) * 5, span = ([a, b]) => a + Math.random() * (b - a), any = l => l[Math.floor(Math.random() * l.length)];
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : ''));
const W = (k, o) => fill(T && T.words[k], o), Wn = (k, n) => W(n <= 1 ? k + '_1' : k, { n });
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- setting up (main.js, after Commerce Row)
export async function init(base = '') {
  T = await fetch(base + 'data/shops.json').then(r => r.ok ? r.json() : null).catch(() => null); if (!T) return false;
  for (const id in T.shops) if (T.shops[id].on === false || !G.lot(id)) { (T.off = T.off || {})[id] = T.shops[id]; delete T.shops[id]; }
  if (init.on) return true; init.on = true; LET = await import('./letters.js');
  const R = G.ROW, ids = R.ids, due = R.due, take = R.take;
  R.ids = () => ids().concat(mineIds()); R.due = id => (isShop(id) ? (rec(id) || {}).due || 0 : due(id));
  R.take = id => { if (!isShop(id)) return take(id); const b = rec(id), n = (b && b.due) || 0; if (n) b.due = 0; return n; };
  const own = HD.hooks.own, art = HD.hooks.art; HD.hooks.own = h => !!(own && own(h)) || mineIds().some(id => T.shops[id].hood === h);
  HD.hooks.art = (id, hs) => { const q = isShop(id) && T.shops[id].pic; return q ? { sx: q[0], sy: q[1], w: q[2], h: q[3], x: q[4], y: q[5] } : art ? art(id, hs) : null; };
  G.OWNSHOP.parts = () => Math.max(T.parts_floor, mineIds().reduce((a, id) => a * (help(id).parts_k || 1), 1));
  G.OWNSHOP.price = m => (m.price && m.shop === 'thrift' && has('thrift') ? Math.round(m.price * T.helps.thrift.furniture_k) : m.price);
  G.OWNSHOP.line = tab => (tab === 'thrift' && has('thrift') ? W('thrift_line') : '');
  G.OWNSHOP.hang = x => (x.where === 'bar' && has('bar') ? 0 : x.cost || 0);
  const U = LV.UNLOCKS, nx = Object.keys(T.may_own).map(Number).sort((a, b) => a - b); (U[T.level] = U[T.level] || []).push(['shops', W('unlock')]);
  for (const l of nx) if (l > T.level) (U[l] = U[l] || []).push(['shops' + T.may_own[l], W('unlock_more', { n: W('n' + T.may_own[l]) })]);
  for (const id in T.shops) { const q = T.shops[id]; if (q.who) G.TEXTERS[q.id] = q.who; } for (const t in T.names) T.names[t].forEach((n, i) => { G.TEXTERS[from(t, i)] = n; });
  G.mornings.push(morning); LET.on('shop', answered);
  return true;
}
const from = (trade, i) => 'shb_' + trade.toLowerCase().replace(/\W/g, '') + '_' + i;
export const isShop = id => !!(T && T.shops[id]);
export const open = () => !!T && LV.level() >= T.level;
export const mineIds = () => Object.keys((S && S.shops && S.shops.own) || {}).filter(isShop);
export const rec = id => (S && S.shops && S.shops.own[id]) || null;
export const mine = id => isShop(id) && !!rec(id);
const st = () => S.shops || (S.shops = { own: {}, was: {}, ask: null, asked: 0, had: [], step: {} });
const help = id => T.helps[T.shops[id].help] || {}, has = k => mineIds().some(id => T.shops[id].help === k);
export const price = id => T.shops[id].price;
export const slots = () => { let n = 0; for (const l in T.may_own) if (LV.level() >= +l) n = Math.max(n, T.may_own[l]); return n; };
const nextSlot = () => Object.keys(T.may_own).map(Number).sort((a, b) => a - b).find(l => l > LV.level());

// ---------------------------------------------------------------- who's in there
const signOf = id => T.shops[id].name || T.shops[id].trade;                        // what the page is called: the shop's own name, or the word on its sign
function ghost(id) {                                                                 // before you own it: worked out from its id and the day, nothing saved
  const q = T.shops[id], r = CR.dice(id), was = S.shops && S.shops.was[id], [a, b] = T.lease.weeks, L = Math.round(a + r() * (b - a)) * 7, gone = Math.floor(r() * L), n = T.names[q.trade];
  return { name: (was && was.name) || q.name || n[Math.floor(r() * n.length)], until: S.day + L - ((gone + S.day) % L), stays: T.lease.stays, wk: 1, pay: q.rent, yes: (was && was.yes) || [] };
}
export const info = id => rec(id) || ghost(id);
const stopped = b => !!(b.bad && S.day - b.bad.day >= T.repairs.stops_after);
export const full = (id, b = info(id)) => Math.round((b.pay || T.shops[id].rent) * Math.min(T.asks.most, Math.pow(T.asks.rent_k, b.yes.length)));
export const now = id => { const b = info(id); return b.name && !stopped(b) ? full(id, b) : 0; };
const weeksLeft = b => Math.max(1, Math.ceil((b.until - S.day) / 7));
const place = id => { const l = G.lot(id), m = HD.meta(T.shops[id].hood); return (l.street ? HD.streetLabel(l.street) + ', ' : '') + (m ? m.name : ''); };

// ---------------------------------------------------------------- what's for sale: they take turns, three weeks each
const ORDER = {};
function order(h) { const k = (S.seed || 1) + h; return ORDER[k] || (ORDER[k] = Object.keys(T.shops).filter(id => T.shops[id].hood === h).map(id => [CR.dice(k + id)(), id]).sort((a, b) => a[0] - b[0]).map(x => x[1])); }
const turn = () => Math.floor((S.day - 1) / T.for_sale.days);
const upIn = (h, p) => { const L = order(h), n = T.for_sale[h] || T.for_sale.other, out = []; for (let i = 0; i < n; i++) out.push(L[(p * n + i) % L.length]); return out; };
export const forSale = id => isShop(id) && !!S && open() && HD.isOpen(T.shops[id].hood) && !mine(id) && upIn(T.shops[id].hood, turn()).includes(id);
export const listed = h => (open() ? [...new Set(upIn(h, turn()))].filter(forSale).sort((a, b) => price(a) - price(b)) : []);
export function weeksTill(id) { const p = turn(); for (let i = 1; i < 60; i++) if (upIn(T.shops[id].hood, p + i).includes(id)) return Math.max(1, Math.ceil(((p + i) * T.for_sale.days + 1 - S.day) / 7)); return 1; }

export function buy(id) {
  const p = price(id); if (!forSale(id) || G.MONEY.stop() || S.cash < p || mineIds().length >= slots()) return false;
  const c = st(), g = ghost(id); G.addCash(-p);
  c.own[id] = Object.assign(g, { day: S.day, price: p, rday: S.day % 7, due: 0, going: null, yes: g.yes.slice(), bad: null }); delete c.was[id]; if (!c.asked) c.asked = S.day;
  c.step[id] = S.day; G.did('bought_shop', { house: id }); G.save(); G.emit('change'); return true;
}
export const sellFor = id => Math.round(rec(id).price * T.sell_back / 50) * 50;
export function sell(id) {
  const c = st(), b = rec(id); if (!b) return 0; const p = sellFor(id), rent = b.due || 0;
  c.was[id] = { name: b.name || '', yes: b.yes }; delete c.own[id]; delete c.step[id];
  const L = S.letters && S.letters.out.shop; if (c.ask && c.ask.id === id && L) L.until = S.day;      // its question goes away overnight
  G.addCash(p + rent); G.did('sold_shop', { house: id, price: p, cost: b.price }); G.save(); G.emit('change'); return p;
}
export function crew(id) { const b = rec(id), q = b && b.bad; if (!q || S.cash < q.cost) return false; G.addCash(-q.cost); b.bad = null; G.save(); G.emit('change'); return true; }
export function pick(id, k) {
  const b = rec(id), o = b && (b.offers || []).find(x => x.k === k); if (!o) return null;
  Object.assign(b, { name: o.name, pay: o.pay, until: S.day + o.weeks * 7, stays: o.stays, wk: o.wk, going: null, rday: S.day % 7 }); delete b.offers; delete b.free; G.save(); G.emit('change'); return o;
}
function offers(id, b) {
  const q = T.shops[id], P = CR.T.lease.pick, L = T.names[q.trade].filter(n => n !== b.last).sort(() => Math.random() - .5);
  return Object.keys(P).map((k, i) => ({ k, name: L[i], pay: r5(q.rent * P[k].rent), weeks: Math.max(2, Math.round(span(T.lease.weeks) * P[k].weeks)), stays: P[k].stays, wk: P[k].weeks }));
}

// ---------------------------------------------------------------- every morning (nothing at all until you own one)
function morning(d, news) {
  if (!T || !S.shops || G.SHOW.on || !mineIds().length) return;
  const say = (k, o, t) => news.push({ t: t || 'good', text: W(k, o) });
  for (const id of mineIds()) {
    const b = rec(id), q = T.shops[id], name = () => b.name || signOf(id);
    if (!b.bad && b.name && Math.random() < T.repairs.a_day) breaks(id, b, say);
    else if (b.bad && d - b.bad.day === T.repairs.stops_after) say('news_stop', { name: name() }, 'bad');
    if (b.name) {
      if (q.trade && b.going == null && b.until - d <= T.lease.told_weeks_before * 7) { b.going = Math.random() >= b.stays ? 1 : 0; if (b.going) say('news_leave', { name: b.name, n: weeksLeft(b) }, 'bad'); }
      if (d >= b.until) {
        if (b.going) { say('news_left', { name: b.name }, 'bad'); b.last = b.name; b.name = ''; b.going = null; b.free = d + Math.round(span(T.lease.empty_days)); }
        else { b.until = d + Math.max(2, Math.round(span(T.lease.weeks) * (b.wk || 1))) * 7; b.going = null; say('news_stay', { name: b.name }); }
      }
    } else if (!b.offers && d >= b.free) { b.offers = offers(id, b); say('news_names', { place: place(id) }); }
    if (d % 7 === b.rday && now(id)) { b.due = (b.due || 0) + now(id); say('news_rent', { name: b.name, money: money(now(id)) }, 'rent'); }
    if (help(id).every && d - (st().step[id] || b.day) >= help(id).every) small(id, d, news);
  }
  wish(d);
}
function breaks(id, b, say) {
  const se = seasonOf(S.day), K = T.repairs.kinds.map(k => [k, CR.T.repairs.kinds[k]]).filter(([, x]) => x && (!x.season || x.season === se)); if (!K.length) return;
  let r = Math.random() * K.reduce((a, x) => a + x[1].w, 0); const [k, x] = K.find(q => (r -= q[1].w) <= 0) || K[0], [lo, hi] = T.repairs.weeks_of_rent;
  b.bad = { k, day: S.day, cost: Math.max(10, r5(full(id, b) * Math.max(lo, Math.min(hi, x.cost)))) }; say('news_bad', { name: b.name, what: x.say }, 'bad');
}
// the small things that turn up by themselves: something on your step, a movie at one of your houses (ordinary tenants only)
const plain = t => !/^lg_/.test(t) && !G.realOf(t);
function small(id, d, news) {
  const h = help(id), s = st().step;
  if (h.items) { if (S.step.length >= 3) return; const it = h.items.filter(i => SO.item(i)), x = it[Math.floor(d / h.every) % it.length]; if (x) S.step.push({ who: null, item: x, line: h.note, energy: 0, day: d }); s[id] = d; return; }
  const L = S.owned.filter(l => { const ts = G.tenantsIn(l); return ts.length && ts.every(plain); }); if (!L.length) return;
  const at = any(L); for (const t of G.tenantsIn(at)) G.addPts(t, h.pts); news.push({ t: 'good', text: fill(h.news, { address: G.lot(at).address, tape: h.tapes[Math.floor(d / h.every) % h.tapes.length] }) }); s[id] = d;
}

// ---------------------------------------------------------------- a shop wants something small
const want = k => T.wants.find(w => w.k === k);
const sender = id => { const q = T.shops[id], b = rec(id); return q.id || from(q.trade, T.names[q.trade].indexOf(b.name)); };
function wish(d) {
  const c = st(), A = T.asks; if (c.ask && !LET.isOut('shop')) c.ask = null; if (c.ask || d - c.asked < A.apart || (!c.line && Math.random() >= A.a_day)) return;
  const L = mineIds().filter(id => { const b = rec(id); return b.name && !b.going && !b.bad && d - b.day >= 7 && b.yes.length < 5 && !(T.shops[id].only || [0]).every(k => b.yes.includes(k)); }); if (!L.length) { if (c.line) { c.line = 0; LET.drop('shop'); } return; }
  c.line = 1; if (!LET.ask('shop', { isNew: !c.had.length, days: A.answer_days })) return;      // not today: it keeps its place and asks again tomorrow
  const id = any(L), b = rec(id), K = T.wants.filter(w => !b.yes.includes(w.k) && (!T.shops[id].only || T.shops[id].only.includes(w.k))), F = K.filter(x => !c.had.includes(x.k)), w = any(F.length ? F : K);
  c.line = 0; c.asked = d; c.ask = { id, k: w.k }; c.had = c.had.concat(w.k).slice(-6);
  const ways = [w.say].concat((w.more || []).map(x => [].concat(x)));   // (more = other ways to ask for the same thing)
  LET.send('shop', { from: sender(id), say: ways[(S.day + id.length) % ways.length], days: A.answer_days, at: 'midday', replies: [{ label: W('yes', { money: money(yesCost(id)) }), then: [], do: 'yes' }, { label: W('no'), then: [], do: 'no' }] });
}
export const yesCost = id => Math.max(10, r5(full(id) * T.asks.cost));
function answered(what) {
  const c = S.shops, a = c && c.ask; if (!a) return null; c.ask = null; if (what === 'none') return null; if (what !== 'yes') return T.words.nope;
  const b = rec(a.id); if (!b) return T.words.gone; const p = yesCost(a.id); if (S.cash < p) return T.words.broke;
  G.addCash(-p); if (!b.yes.includes(a.k)) b.yes.push(a.k); return T.words.thanks;
}

// ---------------------------------------------------------------- what owning it tells you, for its page
export function helpLine(id) {
  const h = help(id), k = T.shops[id].help; if (k === 'gas') { const w = G.weatherOn(S.day + 1); return fill(h.say, { w: h.weather[w] || w }); }
  if (k !== 'hair') return ''; const L = S.owned.flatMap(l => G.tenantsIn(l)).filter(t => plain(t) && !minor(t)), end = t => { const x = S.hh && S.hh[(G.tdef(t) || {}).household]; return x && x.until ? x.until - S.day : 999; };
  const a = L.filter(t => end(t) <= 21).sort((x, y) => end(x) - end(y))[0]; if (a) return fill(h.lease, { name: G.cast(a).name });
  const b = L.sort((x, y) => G.hearts(x) - G.hearts(y))[0]; return b && G.hearts(b) < 1.5 ? fill(h.sad, { name: G.cast(b).name }) : h.fine;
}
const minor = t => { const p = G.tdef(t) || {}; return !!(p.minor || p.child || (p.age > 0 && p.age < 18)); };

// ---------------------------------------------------------------- what's out front, on the map and on the card
const COL = { K: '#2b2340', W: '#f7f1e0', L: '#c98a4a', G: '#4a9a4a', P: '#f08ab8', Y: '#ffd23f', B: '#5a96dc', T: '#2f9a96' };
function stamp(x, art, px, py) { art.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (COL[r[i]]) { x.fillStyle = COL[r[i]]; x.fillRect(px + i, py + j, 1, 1); } }); }
export function drawFront(x, id, ox = 0, oy = 0) {
  const l = G.lot(id), q = T.shops[id], b = rec(id) || (S.shops && S.shops.was[id]); if (!b) return;
  const [dx, foot] = q.door || [l.x + l.w - 8, l.y + l.h], n = { floor: 0, wall: 0 }, sd = q.side || -1, gap = q.step || 8;
  for (const k of b.yes || []) {
    const w = want(k); if (!w) continue; const aw = w.art[0].length, ah = w.art.length;
    if (w.at === 'mat') stamp(x, w.art, dx - (aw >> 1) - ox, foot - oy); else if (w.at === 'wall') stamp(x, w.art, dx + sd * (9 + n.wall++ * gap) - (aw >> 1) - ox, foot - 13 - (ah >> 1) - oy);
    else stamp(x, w.art, dx + sd * ((sd > 0 ? 18 : 9) + n.floor++ * gap) - (aw >> 1) - ox, foot + 1 - ah - oy);
  }
  if (rec(id) && !b.name) { const fx = dx - 32 - ox, fy = foot - 12 - oy; x.fillStyle = COL.K; x.fillRect(fx - 1, fy - 1, 25, 11); x.fillStyle = COL.W; x.fillRect(fx, fy, 23, 9); CR.letter(x, 'LEASE', [fx, fy, 23, 9, '#b02830'], 0, 0); }
}
function portrait(id) {
  const a = HD.houseArt(id); if (!a) return null; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = a.w; c.height = a.h; x.imageSmoothingEnabled = false;
  x.drawImage(a.img, a.sx, a.sy, a.w, a.h, 0, 0, a.w, a.h); drawFront(x, id, a.x, a.y); return { c, w: a.w, h: a.h };
}

// ---------------------------------------------------------------- the To do list (calm.js asks; nothing is shown anywhere else)
export function todo() {
  const out = []; if (!T || !S.shops) return out;
  for (const id of mineIds()) {
    const b = rec(id), go = ui => ui.shCard(id), sub = (b.name || signOf(id)) + (T.shops[id].hood !== HD.current() ? ' · ' + HD.meta(T.shops[id].hood).name : '');
    if (b.bad) out.push({ id: 'shop_' + id, text: cap(CR.T.repairs.kinds[b.bad.k].say), sub, urgent: true, rank: 20 + Math.max(0, T.repairs.stops_after - (S.day - b.bad.day)), lot: id, go });
    if (b.offers) out.push({ id: 'shopn_' + id, text: 'Names to pick from', sub, rank: 33, lot: id, go });
  }
  return out;
}

export function install(UI, MapView) {
  const P = UI.prototype, M = MapView.prototype, C = CR.CARD; if (P.__shops || !T) return; P.__shops = true;
  { const s = document.createElement('style'); s.textContent = '.shpg .btn { min-height: 44px; }'; document.head.appendChild(s); }
  const shelter = M.drawShelter; M.drawShelter = function (ctx) {
    const r = shelter.apply(this, arguments); if (!S || !S.shops) return r; const h = HD.current();
    try { for (const id of new Set(mineIds().concat(Object.keys(S.shops.was)))) if (isShop(id) && T.shops[id].hood === h) { drawFront(ctx, id); if (mine(id)) this.flag(ctx, G.lot(id)); } } catch (e) { console.error(e); }
    return r;
  };
  const tapLot = P.tapLot; P.tapLot = function (l) { if (l && isShop(l.id) && T.shops[l.id].tap !== 'keep' && (open() || mine(l.id)) && !(HD.looking() && HD.hoodOf(l.id) === HD.current())) { uk.sfx('pop'); return this.shCard(l.id); } return tapLot.apply(this, arguments); };
  const openHouse = P.openHouse; P.openHouse = function (id) { if (isShop(id)) return this.shCard(id); return openHouse.apply(this, arguments); };

  const wide = id => T.shops[id].pic[2] > T.shops[id].pic[3] * 1.5;
  const picture = (id, big = 3) => { const s = $('crPic'), a = portrait(id); if (!s) return; if (!a) { setTimeout(() => $('crPic') === s && picture(id, big), 200); return; } C.paint(s, a.c, a.w, a.h, Math.max(1, Math.min(big, Math.floor((wide(id) ? 330 : 170) / (a.w + 12)), Math.floor(170 / a.h)))); };
  const head = (id, more) => `<div class="crtop ${wide(id) ? 'wide' : ''}"><span id="crPic"></span><div class="grow"><h2 style="margin:0">${esc(signOf(id))}</h2><div class="sub">${esc(place(id))}</div>${more}</div></div>`;
  const line = (name, sub, right = '') => `<div class="cru"><div class="grow"><div class="name">${esc(name)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>${right}</div>`;
  P.shCard = function (id) {
    const q = T.shops[id], b = rec(id), i = info(id), up = forSale(id), off = b && stopped(b), at = mineIds().length, nx = nextSlot(), h = help(id);
    const lease = !i.name ? (i.offers ? '' : Wn('empty_in', Math.max(1, i.free - S.day))) : i.going ? Wn('leaving', weeksLeft(i)) : Wn('lease', weeksLeft(i)) + (q.trade ? '' : ' · ' + W('signs'));
    const bad = b && b.bad ? `<div class="crbad"><div class="grow">${esc(cap(CR.T.repairs.kinds[b.bad.k].say))}<br>${esc(off ? CR.T.words.stopped : fill(CR.T.words[T.repairs.stops_after - (S.day - b.bad.day) <= 1 ? 'stops_in_1' : 'stops_in'], { n: T.repairs.stops_after - (S.day - b.bad.day) }))}</div><button class="btn small orange" id="shCrew" ${S.cash < b.bad.cost ? 'disabled' : ''}>${esc(fill(CR.T.words.crew, { money: money(b.bad.cost) }))}</button></div>` : '';
    const who = i.name ? line(q.trade ? i.name : q.runs || W('runs', { who: q.who }), lease, `<span class="price ${off ? 'off' : ''}">${money(full(id, i))}/wk</span>`) : line(W('empty'), lease, i.offers ? `<button class="btn small gold" id="shPick">${esc(W('names'))}</button>` : `<span class="sub">${money(full(id, i))}/wk</span>`);
    const does = h.line ? line(W('helps'), h.line + (b && helpLine(id) ? ' ' + helpLine(id) : '')) : '', front = i.yes.length ? `<div class="crnote">${esc(W('has', { list: i.yes.map(k => (want(k) || {}).name).filter(Boolean).join(', ') }))}</div>` : '';
    const odd = b && q.help === 'pawn' ? `<button class="btn small gold" id="shOdd" style="margin-top:6px">${esc(W('sell_odd'))}</button>` : '';
    const no = `<button class="btn gray wide" id="crNo" style="margin-top:6px">${esc(CR.T.words.close)}</button>`; let act;
    if (b) act = `${b.due ? `<button class="btn gold wide" id="crCollect">${esc(fill(CR.T.words.collect, { money: money(b.due) }))}</button>` : ''}<div class="btns"><button class="btn gray" id="crSell">${esc(CR.T.words.sell)}</button><button class="btn navy" id="crNo">${esc(CR.T.words.close)}</button></div>`;
    else if (up) act = `${at >= slots() ? `<div class="crnote">${esc(nx ? W('full_next', { n: nx }) : W('full'))}</div>` : G.MONEY.stop() ? `<button class="btn green wide" disabled>${esc(G.MONEY.stop())}</button>` : C.holdBtn('crBuy', fill(CR.T.words.buy, { money: money(price(id)) }), price(id))}${no}`;
    else act = `<div class="crnote">${esc(Wn('not_now', weeksTill(id)))}</div>${no}`;
    C.show(this, `${head(id, (up ? `<div class="big">${money(price(id))}</div>` : '') + `<div class="sub">${esc(b ? fill(CR.T.words.rent_day, { day: G.weekday(b.rday || 7) }) : W('rent', { rent: money(full(id, i)) }))}</div>`)}<div class="crscroll shpg">${bad}${who}${does}${front}${odd}</div><div class="crpin shpg">${act}</div>`);
    picture(id); $('crNo').onclick = () => C.close(this);
    if ($('shCrew')) $('shCrew').onclick = () => { if (!crew(id)) return uk.sfx('nope'); uk.sfx('coin'); this.toast(CR.T.words.crew_done, 'good'); C.done(this); this.shCard(id); };
    if ($('shPick')) $('shPick').onclick = () => { uk.sfx('pop'); this.shPick(id); };
    if ($('shOdd')) $('shOdd').onclick = () => { uk.sfx('pop'); this.shOdd(id); };
    if ($('crSell')) $('crSell').onclick = () => { uk.sfx('pop'); this.shSell(id); };
    if ($('crCollect')) $('crCollect').onclick = () => { const k = $('crCollect'); this.cashLag++; const n = G.collectAt(id); if (!n) { this.cashLag--; return; } uk.flyTo(this.fx, k, $('walletIco'), { n: 5, onEach: j => { if (j % 2 === 0) uk.sfx('coin', { vol: .6 }); }, onDone: () => this.walletGulp(n) }); C.done(this); this.shCard(id); };
    C.wire(this, 'crBuy', () => { if (!buy(id)) return uk.sfx('nope'); uk.sfx('sold'); uk.buzz([30, 40, 60]); C.done(this); this.shCard(id); const m = document.querySelector('#overlay .modal'); if (m) { m.style.position = 'relative'; uk.stamp(m, 'SOLD'); } uk.confetti(this.fx, { n: 18 }); this.toast(W('bought', { name: signOf(id) }), 'good', 'house'); });
  };
  P.shPick = function (id) {
    const b = rec(id); if (!b || !b.offers) return this.shCard(id);
    C.show(this, `${head(id, '')}<div class="crnote">${esc(W('pick'))}</div><div class="crscroll shpg">${b.offers.map(o => `<div class="cru"><div class="grow"><div class="name">${esc(o.name)}</div><div class="sub">${esc(fill(CR.T.words.pick_line, { rent: money(full(id, Object.assign({}, b, { pay: o.pay }))), weeks: o.weeks }))}</div><div class="sub">${esc(CR.T.words[o.k])}</div></div><button class="btn small green" data-shsign="${o.k}">${esc(CR.T.words.sign)}</button></div>`).join('')}</div><div class="crpin shpg"><button class="btn gray wide" id="crNo">${esc(CR.T.words.back)}</button></div>`);
    picture(id, 2); $('crNo').onclick = () => { uk.sfx('pop'); this.shCard(id); };
    document.querySelectorAll('[data-shsign]').forEach(x => x.onclick = () => { const o = pick(id, x.dataset.shsign); if (!o) return uk.sfx('nope'); uk.sfx('flip'); this.toast(W('signed', o), 'good'); C.done(this); this.shCard(id); });
  };
  P.shSell = function (id) {
    const p = sellFor(id);
    C.show(this, `${head(id, `<div class="big">${money(p)}</div>`)}<div class="crnote">${esc(W('sell', { money: money(p) }))} ${esc(rec(id).name ? W('stays') : '')}</div><div class="crpin shpg">${C.holdBtn('crYes', fill(CR.T.words.sell_btn, { money: money(p) }), -1, 'orange')}<button class="btn gray wide" id="crNo" style="margin-top:6px">${esc(CR.T.words.back)}</button></div>`);
    picture(id); $('crNo').onclick = () => { uk.sfx('pop'); this.shCard(id); };
    C.wire(this, 'crYes', () => { const n = sell(id); if (!n) return uk.sfx('nope'); uk.sfx('sold'); uk.buzz([30, 40, 60]); C.close(this); C.done(this); this.toast(fill(CR.T.words.sold, { money: money(n) }), 'good', 'house'); }, 'hold_sell');
  };
  // Vinny (switched off in the data): things out of your bag
  P.shOdd = function (id) {
    const L = SO.bagList(), p = i => Math.max(1, Math.round((i.price || 0) * T.helps.pawn.buys_k));
    C.show(this, `${head(id, '')}<div class="crscroll shpg">${L.map(i => line(i.name + (i.n > 1 ? ' ×' + i.n : ''), '', `<button class="btn small gold" data-shodd="${i.id}">${money(p(i))}</button>`)).join('') || `<div class="crnote">${esc(W('sell_none'))}</div>`}</div><div class="crpin shpg"><button class="btn gray wide" id="crNo">${esc(CR.T.words.back)}</button></div>`);
    picture(id, 2); $('crNo').onclick = () => this.shCard(id);
    document.querySelectorAll('[data-shodd]').forEach(x => x.onclick = () => { const i = L.find(y => y.id === x.dataset.shodd); if (!i || !(S.bag[i.id] > 0)) return; if (!--S.bag[i.id]) delete S.bag[i.id]; G.addCash(p(i)); G.save(); G.emit('change'); uk.sfx('coin'); this.shOdd(id); });
  };

  // ---- For Sale: this neighborhood's shops under its houses
  const rowHtml = (id, last, needs) => { const b = info(id); return `<div class="lrow hrow ${needs ? 'needs' : ''}" data-shr="${id}"><span data-sht="${id}"></span><div class="grow"><div class="name">${esc(signOf(id))}</div><div class="sub">${esc(b.name ? (T.shops[id].trade ? b.name + ' · ' : '') + money(full(id, b)) + '/wk' : W('empty'))}</div>${last}</div><span class="go">&#9654;</span></div>`; };
  const add = (ui, sc, n, L, last) => { const d = document.createElement('div'); d.innerHTML = `<div class="hoodhead">${esc(W('heading'))} <span class="n">· ${esc(n)}</span></div>` + L.map(last).join(''); d.querySelectorAll('[data-sht]').forEach(s => s.replaceWith(ui.thumb(s.dataset.sht))); d.querySelectorAll('[data-shr]').forEach(x => x.onclick = () => { uk.bump(x); uk.sfx('pop'); ui.shCard(x.dataset.shr); }); sc.appendChild(d); };
  const estate = P.renderEstate; P.renderEstate = function () {
    const r = estate.apply(this, arguments), sc = document.querySelector('#listPanel .scroll'), h = this.saleHood || 'midtown'; if (!sc || !open()) return r;
    const L = listed(h), nx = nextSlot(); if (!L.length) return r; sc.querySelectorAll('.sub.hand').forEach(x => x.remove());
    add(this, sc, nx ? W('own_next', { n: mineIds().length, max: slots(), level: nx }) : W('own_of', { n: mineIds().length, max: slots() }), L, id => rowHtml(id, `<span class="price">${money(price(id))}</span>`)); return r;
  };
  // ---- My Houses: your shops under their own small heading, last
  const houses = P.renderHouses; P.renderHouses = function () {
    const r = houses.apply(this, arguments), el = $('listPanel'), all = mineIds(); if (!el || !all.length) return r;
    const on = el.querySelector('[data-ht].on'), tab = on ? on.dataset.ht : 'rented', sc = el.querySelector('.scroll'), inTab = (id, t) => !!rec(id).name === (t === 'rented'), L = all.filter(id => inTab(id, tab));
    el.querySelectorAll('[data-ht]').forEach(b => { const n = all.filter(id => inTab(id, b.dataset.ht)).length; if (n) b.textContent = b.textContent.replace(/\d+/, x => +x + n); });
    if (!L.length) return r; if (!sc.querySelector('.lrow, .hoodhead')) sc.innerHTML = '';
    add(this, sc, all.length + ' ' + W(all.length === 1 ? 'one' : 'many'), L, id => { const b = rec(id), N = []; if (b.bad) N.push(['prob', '1 problem']); if (b.due) N.push(['rent', money(b.due) + ' rent']); if (b.offers) N.push(['apps', W('names')]); return rowHtml(id, N.length ? `<div class="hneeds">${N.map(n => `<span class="nd nd-${n[0]}">${esc(n[1])}</span>`).join('')}</div>` : '', N.length > 0); }); return r;
  };
}
