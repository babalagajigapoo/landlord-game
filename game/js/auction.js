// The auctions on the Town Hall steps (Etta, 2026-12-24; notes/eight/BUILD.md section 3). Every two weeks or so, from Level 6, the bank sells one house that has stood
// empty for years. You see a picture with two honest hints in it, then go and hold up a paddle against three of five regulars. Inside comes after the gavel.
//   S.auction = { next: day of the next one, n: how many so far, quiet: how many in a row nobody answered, cur: { id, seed, day, until, limit, found: [hint], shown }, gone: { lot: day }, silly: { lot: { k, n } }, log: [...last 12] }
// The rules (what's inside, what the regulars will pay, the bidding) are plain functions with no pictures in them, so a robot can play them: roll(), Round.
// Numbers, words, looks: data/auction.json. Art: assets/sprites/auction. It hooks in from outside: G.mornings, letters, calm.js addTodo, and wraps of openHouse, the map's tap and G.PERK.yard/tap.
import { S } from './game.js';
import * as G from './game.js';
import * as HD from './hoods.js';
import * as LV from './levels.js';
import * as MK from './market.js';
import * as FX from './fix/fixup.js';
import * as P from './fix/parts.js';
import * as SQ from './fix/squat.js';
import * as PERKS from './perks.js';
import * as letters from './letters.js';
import * as CALM from './calm.js';
import * as uk from './uikit.js';
import * as ME from './me.js';
import { bitsStrip } from './bits.js';
import { SP } from './sprites.js';
import { drawBubble } from './pixel.js';

let T = null, N = null, W = null, ART = null, BASE = '';
const LETTER = 'auction', HOST = 'auction_host';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const money = n => G.fmtMoney(n), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fill = (s, o = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] == null ? m : o[k]));
const theUi = () => window.__ui || null;
function st() { const a = S.auction || (S.auction = {}); a.gone = a.gone || {}; a.silly = a.silly || {}; a.log = a.log || []; a.n = a.n || 0; a.quiet = a.quiet || 0; return a; }
const between = ([a, b], r = Math.random()) => a + Math.floor(r * (b - a + 1));

// ================================================================ the house
export const listPrice = id => MK.listPrice(id);
export function weekRents() { let n = 0; for (const t in S.tenants) { const h = S.tenants[t].house; if (h && G.owned(h) && FX.isHouse(h)) n += FX.rentFor(h) / G.tenantsIn(h).length; } return n; }
let KEEP = null;
function never(l) {      // the opening's houses, story houses and the street the game starts on
  if (!KEEP) { const g = G.D.game, o = ((FX.rules() || {}).honor || {}).open || {}, s = g.start || {}; KEEP = new Set([...Object.values(g.story_lots || {}), ...(s.owned || []), ...(s.sale || []), ...(s.today || []), ...(o.then || []), ...Object.keys(o.price || {}), o.house, o.today, ...Object.values(G.D.week1.tenants || {}).map(t => t.house)]); }
  return !!l.story || ['me', 'sale', 'today'].includes(l.start) || l.street === 'Elm St' || KEEP.has(l.id) || KEEP.has(l.address);
}
export function canSell(l) {
  return l.kind === 'house' && N.conditions.includes(l.condition) && !!T.spots[l.type] && !!l.door && (l.windows || []).length > 0 && (l.price || 0) > 0 && !never(l) && !MK.KEEP.lot(l.id) && !G.owned(l.id) && S.sale[l.id] == null && (S.today || {})[l.id] == null
    && !st().gone[l.id] && !FX.rec(l.id) && !((S.honor || {}).sold || {})[l.id] && !G.tenantsIn(l.id).length && LV.streetOpen(l.street);
}
export function pool() { const out = []; for (const h of HD.openList()) for (const l of HD.lotsOf(h.id)) if (canSell(l)) out.push(l); return out; }
export function choose(seed, cash = S.cash, rents = weekRents()) {
  const all = pool(); if (!all.length) return null; const want = clamp(rents * N.size, N.least, N.most), [a, b] = N.band;
  const near = all.filter(l => { const p = listPrice(l.id); return p >= want * a && p <= want * b; }), can = L => L.filter(l => listPrice(l.id) * N.guess[0] <= cash * .95);
  let L = can(near); if (L.length < 8) L = can(all).sort((x, y) => Math.abs(listPrice(x.id) - want) - Math.abs(listPrice(y.id) - want)).slice(0, 14); if (!L.length) L = all.sort((x, y) => listPrice(x.id) - listPrice(y.id)).slice(0, 6);
  return L[Math.floor(P.hash('auc' + seed, 5) * L.length)];
}
// what the empty years did to it, all from the seed. Nothing is saved until it's yours
export function roll(id, seed) {
  const lot = G.lot(id), r = n => P.hash('auc:' + id, seed * 37 + n), h0 = P.newHouse(lot), L = listPrice(id), ps = P.partsOf(lot).sort((a, b) => P.hash(id + a, seed) - P.hash(id + b, seed));
  let x = r(1), kind = 'worn'; for (const k in N.kinds) { if ((x -= N.kinds[k]) < 0) { kind = k; break; } }
  const flag = r(2), squat = flag < N.squatter && kind !== 'gem', silly = !squat && flag > 1 - N.silly ? T.silly[Math.floor(r(3) * T.silly.length)] : null;
  const g0 = {}, g = {}; for (const k of ps) g0[k] = g[k] = P.gi(P.gradeAt(h0, k));
  const nDown = { worn: 2 + (r(4) < .5 ? 1 : 0), rough: 4 + (r(4) < .5 ? 1 : 0), fine: 1, gem: 1 }[kind], nUp = { gem: 2, fine: 1 }[kind] || 0, up = [], down = [];
  for (const k of ps) { if (up.length < nUp && hintsFor(k, 1).length) { g[k] = Math.min(P.gi('A'), g0[k] + (kind === 'gem' ? 2 : 1)); if (g[k] > g0[k]) up.push(k); } else if (down.length < nDown && g0[k] > 0 && !(kind === 'fine' && P.shares(lot)[k] > .1)) { g[k] = Math.max(0, g0[k] - (r(20 + down.length) < .35 ? 2 : 1)); down.push(k); } }
  const rec = P.newHouse(lot); for (const k of ps) if (g[k] !== g0[k]) rec.p[k] = rec.top[k] = P.pointsFor(P.gAt(g[k]));
  const cost = {}; for (const k of ps) cost[k] = P.steveBase(lot, k); down.sort((a, b) => cost[b] - cost[a]); up.sort((a, b) => cost[b] - cost[a]);
  let gem = null; if (kind === 'gem') { const K = PERKS.kinds(id).filter(k => !PERKS.numbers().parts[k] && k !== 'switch' && k !== 'knob'), own = PERKS.of(id); gem = own && K.includes(own) ? own : K[Math.floor(r(6) * K.length)] || null; }
  const o = { id, seed, L, kind, squat, silly, gem, rec, up, down, was: g0, now: g, cost }; o.hints = hintsOf(o, lot, r); return o;
}
const hintsFor = (part, good) => Object.keys(T.hints).filter(k => T.hints[k].part === part && !!T.hints[k].good === !!good);
function hintsOf(o, lot, r) {
  const want = [], add = k => { if (k) want.push(k); }, one = (part, good, n) => { const L = hintsFor(part, good); return L[Math.floor(r(n) * L.length)]; };
  if (o.squat) add('chair'); if (o.silly) add('peek');
  if (o.kind === 'gem') { if (o.gem && r(9) < .55) add('glint'); else add(one(o.up[0], 1, 10)); add(one(o.down[0], 0, 11)); add(one(o.up[0], 1, 10)); add(one(o.up[1], 1, 12)); }
  else if (o.kind === 'fine') { add(one(o.up[0], 1, 10)); add(one(o.down[0], 0, 11)); }
  else o.down.forEach((k, i) => add(one(k, 0, 11 + i)));
  const out = [], used = {}, wins = (lot.windows || []).length; if (new Set(want).size < 5) { o.down.forEach(k => hintsFor(k, 0).forEach(add)); o.up.forEach(k => hintsFor(k, 1).forEach(add)); } for (const k of want) { const at = T.hints[k].at, most = at === 'window' ? Math.min(2, wins) : 1; if (out.length < 2 && !out.includes(k) && (used[at] || 0) < most) { used[at] = (used[at] || 0) + 1; out.push(k); } }
  return out;
}
export const guess = (id, seed) => { const L = listPrice(id), j = (P.hash(id + 'g', seed) - .5) * .06, r50 = v => Math.round(v / 50) * 50; return [r50(L * (N.guess[0] + j)), r50(L * (N.guess[1] + j))]; };
// the honest sum afterwards, for the tests: what it's worth put right, and what putting it right costs
export function sums(o) {
  const lot = G.lot(o.id), h = { p: Object.assign({}, o.rec.p) }; let fix = 0; for (const k of o.down) { h.p[k] = Math.max(P.pointsFor('B'), P.pointsFor(P.gAt(o.was[k]))); fix += o.cost[k]; }
  const asIs = P.value(lot, o.rec), good = P.value(lot, h) * (1 + (o.gem ? PERKS.numbers().sale[o.gem] || 0 : 0)), out = o.squat ? asIs * .08 : 0; return { asIs, good, fix, out, fair: good - fix - out };
}

// ================================================================ the bidding: step(dt) and me(), nothing else. ev holds what just happened, for the picture
export const stepOf = L => { const v = L * N.step; for (const s of [25, 50, 100, 200, 250, 500, 1000]) if (v <= s * 1.45) return s; return 1000; };
export class Round {
  constructor(o, who, rnd = Math.random) {
    const f = sums(o).fair / o.L - N.worth_mean, g = () => rnd() + rnd() + rnd() - 1.5, L = o.L;      // g: about -1.5 to 1.5, mostly near 0
    this.o = o; this.L = L; this.inc = stepOf(L); this.ask = Math.round(L * N.open / this.inc) * this.inc; this.price = null; this.high = null; this.rnd = rnd; this.mode = 'start'; this.t = 0; this.time = 0; this.ev = []; this.bids = 0; this.mine = 0;
    this.who = who.map(k => ({ k, out: false, told: 0, w: null, limit: L * (N.limits[k] + f * (k === 'inspector' ? 1 : N.notice) + g() * N.noise), at: L * (N.open + rnd() * .25), jumps: k === 'bluff' ? 1 + Math.floor(rnd() * 2) : 0 }));
    for (const r of this.who) if (r.k === 'inspector' && f < -.04) r.limit = L * (N.open + .05 + rnd() * .12);
  }
  say(t, o) { this.ev.push(Object.assign({ t }, o)); }
  top(r) { return r.k === 'rival' && this.high === 'me' ? r.limit * (1 + N.spite) : r.limit; }
  plan() {      // who answers this price, and when
    const [a, b] = N.react;
    for (const r of this.who) {
      r.w = null; if (r.out || this.high === r.k) continue;
      const far = r.k === 'rival' ? r.limit * (1 + N.spite) : r.limit;
      if (this.ask > far) { r.w = .4 + this.rnd() * 1.2; r.does = 'out'; continue; }
      if (this.ask > this.top(r)) continue;                                   // Bernadette, when somebody else is ahead: only watching
      if (r.k === 'once' && this.ask < r.at) continue;
      r.does = 'bid'; r.w = a + this.rnd() * (b - a) + (this.rnd() < N.last_second && this.bids ? N.patter_s : 0);
      if (!r.told && r.k !== 'rival' && this.ask + this.inc * (r.k === 'ear' ? 2 : 1) > r.limit && r.k !== 'once') { r.told = 1; this.say('tell', { who: r.k }); r.w += .9; }
    }
  }
  raise(who, jump = 0) {
    const late = this.high === 'me' && who === 'rival' && this.ask > (this.who.find(r => r.k === 'rival') || {}).limit;
    this.ask += jump * this.inc; this.price = this.ask; this.high = who; this.ask += this.inc; this.bids++; if (who === 'me') this.mine++; this.mode = 'patter'; this.t = 0; this.say('bid', { who, price: this.price, spite: late, jump }); this.plan();
  }
  me(cash, limit) { if (!this.can(cash, limit)) return false; this.raise('me'); return true; }
  can(cash, limit) { return ['patter', 'once', 'twice'].includes(this.mode) && this.high !== 'me' && this.ask <= cash && !(limit && this.ask > limit); }
  step(dt) {
    if (this.mode === 'over') return; this.t += dt; this.time += dt;
    if (this.mode === 'start') { if (this.t > 1.8) { this.mode = 'patter'; this.t = 0; this.say('open'); this.plan(); } return; }
    if (this.mode === 'sold') { if (this.t > N.sold_s) this.mode = 'over'; return; }
    for (const r of this.who) {
      if (r.w == null || r.out) continue; if ((r.w -= dt) > 0) continue; r.w = null;
      if (r.does === 'out') { r.out = true; this.say('out', { who: r.k }); continue; }
      if (r.k === 'once') { r.out = true; this.raise(r.k); this.say('once_done', { who: r.k }); return; }
      let j = 0; if (r.jumps && this.ask + this.inc * 2 <= r.limit) { r.jumps--; j = 2; } this.raise(r.k, j); return;
    }
    const wait = this.who.some(r => r.w != null && !r.out && r.does === 'bid');
    if (this.mode === 'patter' && this.t > N.patter_s + (wait && this.t < N.patter_s * 1.6 ? .6 : 0)) { this.mode = 'once'; this.t = 0; this.say('once', { price: this.price }); }
    else if (this.mode === 'once' && this.t > N.once_s) { this.mode = 'twice'; this.t = 0; this.say('twice', { price: this.price }); }
    else if (this.mode === 'twice' && this.t > N.twice_s) { this.mode = 'sold'; this.t = 0; this.say(this.high ? 'sold' : 'nobody', { who: this.high, price: this.price }); }
  }
}
export function regulars(seed) { return ['ear', 'once', 'rival', 'inspector', 'bluff'].sort((a, b) => P.hash('who' + a, seed) - P.hash('who' + b, seed)).slice(0, 3); }

// ================================================================ yours: everything the house turned out to be goes in the save, then it's bought like any other
export function win(c, price) {
  const o = roll(c.id, c.seed), id = c.id, lot = G.lot(id); if (S.cash < price || G.owned(id)) return null;
  S.fix.houses[id] = Object.assign(o.rec, { redo: {} }); if (S.saleUntil) delete S.saleUntil[id]; delete S.today[id]; S.sale[id] = price;
  const seen = S.legends && S.legends.seen, had = seen && seen.clem; if (seen && !had) seen.clem = 1;            // nobody "comes with" a house that stood empty
  let ok = false; try { ok = G.buy(id); } finally { if (seen && !had) delete seen.clem; }
  if (!ok) { delete S.sale[id]; delete S.fix.houses[id]; return null; }
  const H = S.honor || (S.honor = {}); H.bought = H.bought || {}; H.bought[id] = Math.max(P.average(lot, o.rec), P.average(lot, P.newHouse(lot)));     // putting back what the empty years took isn't a flip
  if (o.gem) { PERKS.of(id); (S.perk = S.perk || { at: {}, next: S.day, step: {} }).at[id] = { k: o.gem, day: S.day, card: 1 }; }
  if (o.squat && SQ.on() && !SQ.active()) { const q = SQ.moveIn(id, null, S.day, null); o.who = q && q.who; }
  if (o.silly) st().silly[id] = { k: o.silly, n: 23 + Math.floor(P.hash(id + 'n', c.seed) * 60) };
  G.save(); return o;
}
function log(e) { const a = st(); a.log.push(e); if (a.log.length > 12) a.log.shift(); }
function over(c, res) { const a = st(); a.gone[c.id] = S.day; if (a.cur && a.cur.id === c.id) a.cur = null; plan(); log(Object.assign({ id: c.id, day: S.day }, res)); G.save(); CALM.todoChanged(); }
function plan() { const a = st(); a.next = S.day + between(a.quiet >= N.ignored_slow_after ? N.slow_every : N.every); }

// ================================================================ the mornings
export const cur = () => (S && S.auction && S.auction.cur) || null;
export const isOn = () => { const c = cur(); return !!(c && S.day <= c.until && !G.owned(c.id)); };
const open = () => !!T && LV.level() >= N.level && S.day >= N.from_day && !(G.SHOW && G.SHOW.on);
// the plain yes and the plain no are always there; after the first letter one smart-ass answer comes along, a yes one time and a no the next
function answers(n) {
  const r = (k, i) => ({ label: W[k][i], then: W[k + '_say'][i], do: k }), L = [r('yes', 0), r('no', 0)], i = 1 + (n >> 1) % 4;
  if (n) L.splice(1 + n % 2, 0, r(n % 2 ? 'no' : 'yes', i)); return L;
}
function keepOff(news) {      // the house on the block is never on the ordinary list, and neither is one somebody else just took
  const a = st(), ids = Object.keys(a.gone).concat(a.cur ? [a.cur.id] : []);
  for (const id in a.gone) if (S.day - a.gone[id] > N.keep_off_days) delete a.gone[id];
  for (const id of ids) if (S.sale[id] != null && !G.owned(id)) { delete S.sale[id]; if (S.saleUntil) delete S.saleUntil[id]; if (S.today) delete S.today[id]; const ad = G.lot(id).address; for (let i = (news || []).length - 1; i >= 0; i--) if (String(news[i].text || '').includes(ad)) news.splice(i, 1); }
}
export function morning(d, news) {
  if (!T || !S) return; if (S.auction) keepOff(news); if (!open()) return; const a = st();
  if (a.cur && (S.day > a.cur.until || G.owned(a.cur.id))) { if (!a.cur.seen) a.quiet++; over(a.cur, { by: null, passed: 1 }); }
  if (a.next == null) a.next = S.day + between(N.old_save_first);                                                    // an old save, or Level 6 just now: one letter, in a few days
  if (a.cur || S.day < a.next || G.MONEY.stop() || letters.isOut(LETTER)) return;
  const first = !a.n; if (!letters.ask(LETTER, { fun: true, isNew: first, days: N.stays_days })) return;
  const seed = ((S.seed || 1) % 9973) * 7 + a.n * 101 + 3, l = choose(seed); if (!l) { letters.done(LETTER); a.next = S.day + 7; return; }
  a.n++; a.cur = { id: l.id, seed, day: S.day, until: S.day + N.stays_days, limit: null, found: [] };
  const say = first ? W.first : W.again[(a.n - 2 + ((S.seed || 0) % W.again.length)) % W.again.length];
  letters.send(LETTER, { from: HOST, say: say.map(s => fill(s, { address: l.address })), replies: answers(first ? 0 : a.n + (S.seed || 0) % 8), days: N.stays_days, at: 'morning' });
  CALM.todoChanged();
}
let wantOpen = false;
function answered(what) {
  const a = st(); if (!a.cur) return; if (what === 'yes') { a.quiet = 0; a.cur.seen = 1; wantOpen = true; setTimeout(peekOpen, 1300); }
  if (what === 'no') { a.quiet++; over(a.cur, { by: null, no: 1 }); }
}
function clear() { const ui = theUi(), o = $('overlay'); return ui && !ui.quiet && !ui.sleeping && !ui.inShift && o && o.classList.contains('hidden') && !window.__freeze && !document.hidden && !$('auction') && !document.querySelector('.banner, #textbox, .lvl, .opintro'); }
function peekOpen(n = 0) { if (!wantOpen) return; if (!isOn()) { wantOpen = false; return; } if (clear()) { wantOpen = false; openListing(theUi()); } else if (n < 40) setTimeout(() => peekOpen(n + 1), 500); else wantOpen = false; }      // (they said yes: the picture comes up as soon as the text is put away)
function todo() {
  if (!isOn() || letters.isOut(LETTER) || !cur().seen) return []; const c = cur(), n = c.until - S.day;
  return [{ id: 'auction', text: W.todo, sub: fill(W.todo_sub, { address: G.lot(c.id).address, left: n < 1 ? W.left_last : fill(W.left, { n: n + 1 }) }), rank: 60, go: ui => openListing(ui) }];
}

// ================================================================ pictures
const fr = n => ART && ART.frames[n];
function pic(ctx, n, x, y, flip) { const f = fr(n); if (!f) return; x = Math.round(x); y = Math.round(y); if (!flip) return ctx.drawImage(ART.img, f[0], f[1], f[2], f[3], x, y, f[2], f[3]); ctx.save(); ctx.translate(x + f[2], y); ctx.scale(-1, 1); ctx.drawImage(ART.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); ctx.restore(); }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
const maps = {}; function mapPic(hood) { const f = HD.seasonFile(hood, G.seasonNow()); return maps[hood] && maps[hood].f === f ? maps[hood].p : (maps[hood] = { f, p: new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = f; }) }).p; }
export const PW = 60, PH = 56;
// where a hint goes, in the picture's own pixels: [x, y] of its top left
export function placeOf(o, k, lot, ox, oy) {
  const h = T.hints[k], n = artOf(k, o), f = fr(n) || [0, 0, 6, 6], w = f[2], q = f[3];
  if (h.at === 'window') { const inside = (lot.windows || []).filter(z => z[0] > ox + 1 && z[0] + z[2] < ox + PW - 1 && z[1] > oy + 1), W0 = (inside.length ? inside : lot.windows).slice().sort((a, b) => b[2] * b[3] - a[2] * a[3]), i = o.hints.filter(x => T.hints[x].at === 'window').indexOf(k), z = W0[Math.min(i, W0.length - 1)]; return { x: z[0] - ox + Math.floor((z[2] - w) / 2), y: k === 'peek' ? z[1] - oy + z[3] - Math.min(q, z[3] - 1) : z[1] - oy + Math.floor((z[3] - q) / 2), clip: k === 'peek' || k === 'crack' ? [z[0] - ox, z[1] - oy, z[2], z[3]] : null, n, w, h: q }; }
  if (h.at === 'over') { const z = (lot.windows || []).slice().sort((a, b) => b[1] - a[1])[0]; return { x: z[0] - ox + Math.floor((z[2] - w) / 2), y: z[1] - oy - q + 1, n, w, h: q }; }
  if (/^wall/.test(h.at)) {      // the clearest bit of wall: off the glass and the door
    const L = (lot.windows || []).map(z => [z[0] - 2, z[1] - 2, z[0] + z[2] + 2, z[1] + z[3] + 2]).concat([[lot.door[0] - 4, lot.door[1] - 14, lot.door[0] + 5, lot.door[1] + 2]]), low = Math.max(...L.slice(0, -1).map(z => z[1])); let best = null;
    for (let y = low - 1; y <= lot.y + lot.h - q - 2; y++) for (let x = lot.x + 4; x <= lot.x + lot.w - w - 4; x++) { const s = L.reduce((a, z) => a + Math.max(0, Math.min(x + w, z[2]) - Math.max(x, z[0])) * Math.max(0, Math.min(y + q, z[3]) - Math.max(y, z[1])), 0) * 10 + Math.abs(x + w / 2 - (lot.x + lot.w * { wall: .3, wall2: .62, wall3: .88 }[h.at])) * .5 + (y - low) * .3; if (!best || s < best.s) best = { s, x, y }; }
    if (best) return { x: best.x - ox, y: best.y - oy, n, w, h: q };
  }
  const [a, b] = T.spots[lot.type][h.at] || [.5, .5], ground = ['yard', 'curb', 'step', 'low'].includes(h.at); let x = lot.x - ox + Math.round(a * lot.w), y = lot.y - oy + Math.round(b * lot.h) - (ground ? q : 0);
  if (h.at === 'step') { x = lot.door[0] - ox - Math.floor(w / 2); y = lot.door[1] - oy - 1; }
  return { x: clamp(x, 0, PW - w), y: clamp(y, 0, PH - q), n, w, h: q };
}
const artOf = (k, o, t = 0) => (k === 'peek' ? 's_' + o.silly : k === 'nest' || k === 'glint' ? 'h_' + k + '_' + (uk.still() ? 0 : Math.floor(t * (k === 'nest' ? 4 : 2)) % 2) : 'h_' + k);
export async function listing(o) {      // the photo: the street this season, the house as it stands
  const lot = G.lot(o.id), im = await mapPic(HD.hoodOf(o.id)), [c, x] = canvas(PW, PH), ox = Math.round(lot.x + lot.w / 2 - PW / 2), oy = lot.y + lot.h + 9 - PH;
  if (im) x.drawImage(im, ox, oy, PW, PH, 0, 0, PW, PH); return { base: c, ox, oy, lot, spots: o.hints.map(k => Object.assign({ k }, placeOf(o, k, lot, ox, oy))) };
}
export function drawListing(x, o, L, t, found = []) {
  x.drawImage(L.base, 0, 0);
  for (const s of L.spots) { x.save(); if (s.clip) { x.beginPath(); x.rect(...s.clip); x.clip(); } pic(x, artOf(s.k, o, t), s.x, s.y); x.restore(); if (s.k === 'chair') pic(x, 'h_steam_' + (uk.still() ? 0 : Math.floor(t * 2) % 2), s.x + 12, s.y + 4); }
}

// ---------------------------------------------------------------- the first screen: the picture, the price, your limit
let live = null;      // whatever is running, so it stops when it's closed
function shut(more) { if (!live) return; cancelAnimationFrame(live.raf); live.stop = true; live.root.remove(); live = null; const ui = theUi(); if (!ui) return; ui.inShift = false; ui.quiet = false; if (more !== true && ui.textQueue && ui.textQueue.length) { const q = ui.textQueue.splice(0); setTimeout(() => ui.showTexts(q), 600); } }      // (texts that came meanwhile)
function mount(ui, html, cls) {
  shut(true); style(); const root = document.createElement('div'); root.id = 'auction'; root.className = cls; root.innerHTML = html; ui.app.appendChild(root); ui.inShift = true; ui.quiet = true; live = { root, raf: 0 }; const L = live;
  L.loop = f => { let last = performance.now(); const go = now => { if (L.stop) return; const dt = Math.min(.1, (now - last) / 1000); last = now; if (!window.__freeze || L.once) { try { f(document.hidden ? 0 : dt); } catch (e) { console.error('auction', e); } } L.raf = requestAnimationFrame(go); }; L.raf = requestAnimationFrame(go); };
  L.q = s => root.querySelector(s); return L;
}
function tap(el, f) { if (el) el.onclick = e => { e.stopPropagation(); f(e); }; }
export async function openListing(ui) {
  if (!ui || !isOn() || $('auction')) return; const c = cur(), o = roll(c.id, c.seed), lot = G.lot(c.id), [lo, hi] = guess(c.id, c.seed), inc = stepOf(o.L); c.seen = 1; c.found = c.found || [];
  const L = mount(ui, `<div class="au-head"><b>${esc(W.list_head)}</b><span>${esc(lot.address)}</span><em>${esc(W.list_empty)}</em></div><div class="au-pic"><canvas></canvas></div><div class="au-say"></div>
    <div class="au-rows"><div><span>${esc(W.list_price)}</span><b>${money(o.L)}</b></div><div><span>${esc(W.list_guess)}</span><b>${money(lo)} - ${money(hi)}</b></div><div><span>${esc(W.list_cash)}</span><b>${money(S.cash)}</b></div></div>
    <div class="au-lim"><span>${esc(W.limit)}</span><button class="btn navy" data-l="-1">&#8722;</button><b></b><button class="btn navy" data-l="1">+</button></div>
    <button class="btn green au-go"><span class="is is-bolt"></span>${N.energy} &nbsp;${esc(W.go)}</button><div class="au-two"><button class="btn navy" data-a="later">${esc(W.later)}</button><button class="btn navy" data-a="pass">${esc(W.pass)}</button></div>`, 'list');
  const P0 = await listing(o); if (L.stop) return; const cv = L.q('canvas'), say = L.q('.au-say'), [b, bx] = canvas(PW, PH), box = L.q('.au-pic');
  const k = Math.max(3, Math.min(6, Math.floor(box.clientWidth / PW), Math.floor((L.root.clientHeight - 94 - 352) / PH))); cv.width = PW * k; cv.height = PH * k; cv.style.width = PW * k + 'px'; cv.style.height = PH * k + 'px'; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; let t = 0, misses = 0;
  const words = () => { const n = c.found.length; say.innerHTML = c.found.map(h => `<p>${esc(hintText(o, h, lot))}</p>`).join('') || `<p>${esc(W.look)}</p>`; if (n) say.innerHTML += `<p class="sm">${esc(n < o.hints.length ? W.look_one : W.look_two)}</p>`; };
  const lim = () => { L.q('.au-lim b').textContent = c.limit ? money(c.limit) : W.limit_none; };
  words(); lim(); L.spots = P0.spots; L.k = k; L.cv = cv;
  L.loop(dt => { t += dt; drawListing(bx, o, P0, t); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(b, 0, 0, PW * k, PH * k); x.lineWidth = 3; for (const s of P0.spots) if (c.found.includes(s.k)) { x.strokeStyle = '#2b2340'; ring(x, s, k, 5); x.strokeStyle = '#ffd23f'; ring(x, s, k, 3); } });
  cv.onclick = e => {
    const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / k, py = (e.clientY - r.top) / k, pad = 24 / k;      // a finger's width around each thing
    const s = P0.spots.map(s => ({ s, d: Math.max(0, s.x - px, px - s.x - s.w) + Math.max(0, s.y - py, py - s.y - s.h) })).filter(q => q.d <= Math.max(3, pad - Math.min(s0(q.s), pad) / 2)).sort((a, z) => a.d - z.d)[0];
    if (!s) { uk.sfx('tap', { vol: .4 }); if (!c.found.length || misses++ % 2 === 0) { const n = W.look_none[misses % W.look_none.length]; const p = say.querySelector('.miss') || say.appendChild(document.createElement('p')); p.className = 'sm miss'; p.textContent = n; } return; }
    if (!c.found.includes(s.s.k)) { c.found.push(s.s.k); uk.sfx('pop'); G.save(); } words();
  };
  for (const q of L.root.querySelectorAll('[data-l]')) tap(q, () => { const d = +q.dataset.l; let v = c.limit; if (!v) v = d > 0 ? Math.round(lo / inc) * inc : null; else v += d * inc; if (v && v < Math.round(o.L * N.open / inc) * inc) v = null; if (v && v > S.cash) v = Math.floor(S.cash / inc) * inc; c.limit = v; uk.sfx('tap'); lim(); G.save(); });
  tap(L.q('.au-go'), () => { if (S.energy < N.energy || !G.spendEnergy(N.energy)) { uk.sfx('nope'); ui.toast(W.tired, 'bad'); return; } G.passTime(N.minutes); uk.sfx('step_stairs'); steps(ui, c, o); });
  tap(L.q('[data-a=later]'), () => { G.save(); shut(); CALM.todoChanged(); ui.setScreen && ui.setScreen(ui.screen || 'map'); });
  tap(L.q('[data-a=pass]'), () => { shut(); over(c, { by: null, no: 1 }); ui.setScreen && ui.setScreen(ui.screen || 'map'); });
  return L;
}
const s0 = s => Math.min(s.w, s.h) / 2;
function ring(x, s, k, g) { x.beginPath(); x.ellipse((s.x + s.w / 2) * k, (s.y + s.h / 2) * k, (s.w / 2 + 2) * k + g - 4, (s.h / 2 + 2) * k + g - 4, 0, 0, Math.PI * 2); x.stroke(); }
export const hintText = (o, h, lot = G.lot(o.id)) => fill(W.hint[h], { cost: T.hints[h].part ? money(Math.round(P.steveBase(lot, T.hints[h].part) / 10) * 10) : '', thing: W.thing[o.silly] || '' });

// ---------------------------------------------------------------- the steps
const LOOK = {}; const lookOf = k => LOOK[k] || (LOOK[k] = Object.assign(ME.fixLook(T.looks[k]), { dressed: true }));
function one(ctx, k, f, x, y, flip) {      // one of the game's own dolls: a frame by name (me.png) or by number (Mabel's extra poses), feet at x, y
  const look = lookOf(k), X = Math.round(x), Y = Math.round(y) - 23; let im, sx = 0; if (typeof f === 'number') { im = bitsStrip(look, f); sx = f * 24; } else im = ME.oneFrame(look, f); if (!im) return;
  if (!flip) ctx.drawImage(im, sx, 0, 24, 24, X - 12, Y, 24, 24); else { ctx.save(); ctx.translate(X, 0); ctx.scale(-1, 1); ctx.drawImage(im, sx, 0, 24, 24, -12, Y, 24, 24); ctx.restore(); }
}
const hand = (k, f) => { const h = (((SP.bitsMe || {}).hands || {})[lookOf(k).body] || [])[f] || [[17, 9]]; return h.reduce((a, b) => (b[1] < a[1] ? b : a)); };
const SPOT = [{ x: 63, y: 160, flip: false }, { x: 158, y: 160, flip: true }, { x: 142, y: 146, flip: true }], PADS = { ear: 'green', once: 'blue', rival: 'purple', inspector: 'gold', bluff: 'red' };
export function drawPeople(ctx, sc) {
  const t = sc.t, still = uk.still(), R = sc.R, A = sc.act;
  pic(ctx, 'easel', 78, 102);
  // Barnaby, behind the stand: talking, the arm up on once and twice, down at sold
  const h = A.host || {}, up = h.k === 'up', bang = h.k === 'bang', talk = sc.bub && sc.bub.who === 'host' && !still, bob = talk && Math.floor(t * 8) % 2 ? -1 : 0, f = up ? 27 : bang ? 'point_right_0' : talk ? 'talk_' + Math.floor(t * 9) % 2 : (Math.floor(t * 1.3) % 9 === 8 ? 'blink_0' : 'idle_0');
  one(ctx, 'host', f, 110, 123 + bob); if (up) { const q = hand('host', 27); pic(ctx, 'gavel_up', 110 - 12 + q[0] - 2, 100 + q[1] - 7); }
  pic(ctx, 'lectern', 101, 119); if (bang) pic(ctx, 'gavel_down', 114, 114 - (h.t < .12 && !still ? 2 : 0)); else if (!up) pic(ctx, 'gavel_down', 113, 114);
  const L = R.who.map((r, i) => ({ r, s: SPOT[i] })).sort((a, b) => a.s.y - b.s.y);
  for (const { r, s } of L) {
    const a = A[r.k] || {}, n = a.k, tt = a.t || 0; let f = 'walk_right_0', flip = s.flip, y = s.y;
    if (n === 'bid') { f = still || tt > .12 ? 28 : 27; flip = false; if (r.k === 'once' && !still) y -= [0, 2, 3, 2, 0, 0][Math.floor(tt * 10) % 6]; }
    else if (n === 'ear') { f = still ? 38 : 37 + Math.floor(tt * 5) % 2; flip = false; }
    else if (n === 'phone') { f = 2 + (still ? 0 : Math.floor(tt * 3) % 2); flip = false; }
    else if (n === 'book') { f = 43; flip = false; }
    else if (n === 'talk') { f = 'talk_' + (still ? 0 : Math.floor(tt * 8) % 2); flip = false; }
    else if (n === 'stomp') { f = !still && Math.floor(tt * 6) % 2 && tt < 1.2 ? 'jump_0' : 54; flip = false; }
    else if (r.out) { f = Math.floor(t * 1.1 + s.x) % 7 === 6 ? 'blink_0' : 'idle_0'; flip = false; }
    ctx.globalAlpha = .22; ctx.fillStyle = '#2b2340'; ctx.fillRect(s.x - 6, s.y, 12, 1); ctx.fillRect(s.x - 4, s.y + 1, 8, 1); ctx.globalAlpha = 1;
    one(ctx, r.k, f, s.x, y, flip);
    if (n === 'bid') { const q = hand(r.k, f); pic(ctx, 'pad_' + PADS[r.k], s.x - 12 + q[0] - 4, y - 23 + q[1] - 12); }
    if (R.high === r.k && n !== 'bid') { ctx.fillStyle = '#2b2340'; ctx.fillRect(s.x - 3, s.y - 31, 7, 4); ctx.fillRect(s.x - 2, s.y - 27, 5, 1); ctx.fillRect(s.x - 1, s.y - 26, 3, 1); ctx.fillStyle = '#ffd23f'; ctx.fillRect(s.x - 2, s.y - 30, 5, 2); ctx.fillRect(s.x - 1, s.y - 28, 3, 1); ctx.fillRect(s.x, s.y - 27, 1, 1); }
  }
  // the pigeon that comes to every one of these
  const p = (t * .35) % 6, px = 84 + (still ? 0 : p < 3 ? Math.floor(p * 4) * 2 : Math.floor((6 - p) * 4) * 2); pic(ctx, 'pigeon_' + (!still && Math.floor(t * 3) % 5 === 4 ? 1 : 0), px, 147, p < 3 && !still);
}
function backdrop(ctx, w, h, y0) {
  const x0 = Math.floor((w - 220) / 2), n = 'hall_' + G.seasonNow(), f = fr(n) || fr('hall_summer'); ctx.fillStyle = '#ece0c2'; ctx.fillRect(0, 0, w, h); if (y0 > 0) { ctx.fillStyle = '#f4eee2'; ctx.fillRect(x0 + 31, 0, 158, y0); ctx.fillStyle = '#342438'; ctx.fillRect(x0 + 30, 0, 1, y0); ctx.fillRect(x0 + 189, 0, 1, y0); }
  ctx.drawImage(ART.img, f[0], f[1], f[2], f[3], x0, y0, f[2], f[3]); for (let y = y0 + 200; y < h; y += 20) ctx.drawImage(ART.img, f[0], f[1] + 180, f[2], 20, x0, y, f[2], 20);
  return x0;
}
function dusk(ctx, w, h, x0, y0) {      // evening is warm and low, night is blue; the windows and the porch come on
  const H = G.hour(), night = H >= 20 || H < 5, eve = !night && H >= 17.5; if (!night && !eve) return;
  const [m, g] = canvas(w, h); g.fillStyle = night ? '#6a70b8' : '#ffe4cc'; g.fillRect(0, 0, w, h);      // the light itself is multiplied in, so faces stay clear
  if (night) for (const [r, k] of [[84, '#8280b8'], [66, '#a898b4'], [46, '#d2b8a8']]) { g.fillStyle = k; for (let y = -r; y < r; y += 4) { const q = Math.round(Math.sqrt(r * r - y * y) * .62) * 2, y1 = Math.round(y * .72); g.fillRect(x0 + 110 - q, y0 + 116 + y1, q * 2, Math.round((y + 4) * .72) - y1); } }
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(m, 0, 0); ctx.globalCompositeOperation = 'lighter'; pic(ctx, 'hall_lit', x0, y0);
  ctx.restore();
}
function steps(ui, c, o) {
  const L = mount(ui, `<canvas class="au-cv"></canvas><div class="au-board"><div><small>${esc(W.board)}</small><b class="p">-</b></div><div class="w"><small>${esc(G.lot(c.id).address)}</small><b class="h">${esc(W.board_none)}</b></div><div><small>${esc(W.board_next)}</small><b class="n"></b></div></div>
    <div class="au-who hidden"></div><button class="au-paddle" aria-label="${esc(W.paddle_go)}"><small></small><b></b></button><button class="btn navy au-done">${esc(W.done)}</button><button class="btn navy au-free hidden">${esc(W.paddle_free)}</button>`, 'steps');
  const cv = L.q('.au-cv'), x = cv.getContext('2d'), R = new Round(o, regulars(c.seed)), sc = L.sc = { R, t: 0, act: {}, bub: null, up: 0, held: false, askT: 0, out: false, quietT: 1.5, o, c }; L.R = R; let lo = null, lx = null, fit = {}, said = {}; const who = W.people;
  const layout = () => {
    const cw = L.root.clientWidth, ch = L.root.clientHeight, k = 3, dpr = Math.max(1, Math.min(3, Math.round(window.devicePixelRatio || 1))); if (fit.cw === cw && fit.ch === ch && fit.dpr === dpr) return; const w = Math.ceil(cw / k), h = Math.ceil(ch / k);
    cv.width = cw * dpr; cv.height = ch * dpr; cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; [lo, lx] = canvas(w, h); const py = Math.floor((ch - 90) / k) - 62; fit = { cw, ch, k, dpr, w, h, py, px: Math.floor((w - 66) / 2), y0: Math.min(24, py - 166) };
    const b = L.q('.au-paddle'); b.style.left = fit.px * k + 'px'; b.style.top = py * k + 'px'; b.style.width = 66 * k + 'px'; b.style.height = 62 * k + 'px';
  };
  const next = (key, L0) => { said[key] = said[key] == null ? Math.floor(Math.random() * L0.length) : (said[key] + 1) % L0.length; return L0[said[key]]; };
  const talk = (w, text, ms, hard) => { if (!text || (!hard && sc.bub && sc.bub.left > .5)) return false; sc.bub = { who: w, text: fill(text, { price: money(R.price || 0), ask: money(R.ask), address: G.lot(c.id).address, name: R.high && who[R.high] ? who[R.high].name : '' }), left: ms || Math.max(1.5, text.length * .045) }; return true; };
  const act = (k, n, s) => { sc.act[k] = { k: n, t: 0, s }; };
  const lim = () => (c.limit && !sc.free ? c.limit : null);
  L.bid = () => {
    if (!sc.held) { sc.held = true; uk.sfx('pickup'); paint(); return 'held'; }      // the first touch only picks it up
    if (sc.out || performance.now() - sc.askT < 350) return 'wait';                   // the price changed under your finger: that one doesn't count
    if (!R.me(S.cash, lim())) { if (R.high !== 'me' && !['start', 'sold', 'over'].includes(R.mode)) { uk.sfx('nope', { vol: .5 }); uk.bump(L.q('.au-paddle'), 'wig'); } return 'no'; } return 'bid';
  };
  const paint = () => {
    const b = L.q('.au-paddle'), s = b.querySelector('small'), v = b.querySelector('b'), can = R.can(S.cash, lim()), done = ['sold', 'over'].includes(R.mode); L.q('.p').textContent = R.price ? money(R.price) : '-'; L.q('.n').textContent = done ? '-' : money(R.ask);
    L.q('.h').textContent = R.high ? (R.high === 'me' ? W.board_me : who[R.high].name) : W.board_none; L.q('.au-board').classList.toggle('mine', R.high === 'me'); const past = lim() && R.ask > lim();
    s.textContent = sc.out ? W.done_wait : !sc.held ? W.paddle_pick : R.high === 'me' ? W.paddle_yours : R.ask > S.cash ? W.paddle_cash : past ? W.paddle_limit : W.paddle_go; v.textContent = sc.out || !sc.held ? '' : R.high === 'me' ? money(R.price) : money(R.ask); b.classList.toggle('off', sc.held && !can); b.classList.toggle('down', !sc.held || sc.out);
    L.q('.au-free').classList.toggle('hidden', !(past && R.high !== 'me' && !sc.out && !done && R.ask <= S.cash)); L.q('.au-done').classList.toggle('hidden', done || sc.out);
  };
  const event = e => {
    if (e.t === 'bid') {
      sc.askT = performance.now(); uk.sfx('towel_whoosh', { vol: .5 });
      if (e.who === 'me') { sc.up = .7; talk('host', next('me', W.me_bid), 1.7, true); uk.buzz && uk.buzz(20); } else { act(e.who, 'bid', 1.3); const p = who[e.who]; talk(e.who, next(e.who + (e.spite ? 's' : 'i'), e.spite ? p.spite : p.in), 1.5, true); }
    }
    if (e.t === 'tell') { act(e.who, { ear: 'ear', bluff: 'phone', inspector: 'book' }[e.who] || 'talk', 1.8); talk(e.who, next(e.who + 't', who[e.who].tell), 1.4); }
    if (e.t === 'out') { act(e.who, { ear: 'ear', bluff: 'phone', rival: 'stomp', inspector: 'talk' }[e.who] || 'talk', 1.6); talk(e.who, next(e.who + 'o', who[e.who].out), 1.8, !sc.bub || sc.bub.who === 'host'); }
    if (e.t === 'open') talk('host', W.patter[0], 1.8, true);
    if (e.t === 'once' || e.t === 'twice') { act('host', 'up', 9); talk('host', e.price ? next(e.t, W[e.t]) : W.nobody[1], 1.9, true); uk.sfx('drum_tap', { vol: .5 }); }
    if (e.t === 'sold') { act('host', 'bang', 9); uk.sfx('hammer_tap'); talk('host', next('sold', e.who === 'me' ? W.sold_me : W.sold_them), 4, true); if (e.who === 'me') { uk.sfx('cheer_small_B', { vol: .7 }); uk.confetti(L.root); } else if (e.who === 'rival') act('rival', 'bid', 9); }
    if (e.t === 'nobody') { act('host', 'bang', 9); talk('host', next('nob', W.nobody), 4, true); }
    if (e.t !== 'bid' && (e.t === 'once' || e.t === 'twice' || e.t === 'sold')) { /* the paddle keeps its price: nothing changed */ } else if (R.mode === 'patter' && (sc.act.host || {}).k === 'up') delete sc.act.host;
    paint();
  };
  L.draw = () => {
    layout(); const { w, h, k, dpr, y0 } = fit; lx.imageSmoothingEnabled = false; const x0 = backdrop(lx, w, h, y0); lx.save(); lx.translate(x0, y0); drawPeople(lx, sc); lx.restore(); dusk(lx, w, h, x0, y0);
    const lift = sc.end ? 100 : sc.held && !sc.out ? (sc.up > 0 && !uk.still() ? -Math.round(Math.sin(clamp(sc.up / .7, 0, 1) * Math.PI) * 9) : 0) : 24, y = fit.py + lift; { const g = fr('paddle'); for (let j = y + 80; j < h; j += 20) lx.drawImage(ART.img, g[0], g[1] + 70, 66, 20, fit.px, j, 66, 20); } pic(lx, 'paddle', fit.px, y); { const b = L.q('.au-paddle').style; b.transform = `translateY(${lift * k}px)`; b.height = Math.max(0, 62 - Math.max(0, lift)) * k + 'px'; }      // (held low, only the part above the bottom 90 px can be touched)
    x.imageSmoothingEnabled = false; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(lo, 0, 0, w * k * dpr, h * k * dpr);
    if (sc.bub) { const s = sc.bub.who === 'host' ? { x: 110, y: 123 } : SPOT[R.who.findIndex(r => r.k === sc.bub.who)] || SPOT[0]; drawBubble(x, (x0 + s.x) * k * dpr, (y0 + s.y - 27) * k * dpr, sc.bub.text, dpr, { maxW: 200 }); }
  };
  L.tick = dt => {
    sc.t += dt; for (const n in sc.act) { const a = sc.act[n]; a.t += dt; if (a.t > a.s) delete sc.act[n]; } if (sc.up > 0) sc.up -= dt; if (sc.bub && (sc.bub.left -= dt) <= 0) sc.bub = null;
    if (sc.held || sc.out) R.step(dt * (sc.out ? 2 : 1)); else if (!sc.bub && sc.t > .4 && !sc.hello) { sc.hello = 1; talk('host', W.start[c.seed % W.start.length].replace(/\{ask\}/g, ''), 4, true); }      // he waits for you to pick up the paddle
    for (const e of R.ev.splice(0)) event(e); if (R.mode === 'patter' && !sc.bub && (sc.quietT -= dt) <= 0) { sc.quietT = .5 + Math.random() * .6; const p = next('pat', W.patter); if (R.price || !p.includes('{price}')) talk('host', p, 2); }
    if (R.mode === 'over' && !sc.end) { sc.end = 1; setTimeout(() => !L.stop && end(ui, c, o, R, L), 900); }
  };
  L.loop(dt => { L.tick(dt); L.draw(); }); L.paint = paint; layout(); paint();
  L.q('.au-paddle').onpointerdown = e => { e.preventDefault(); e.stopPropagation(); L.bid(); };
  cv.onclick = e => {      // tap somebody: who that is, and the habit to watch for
    const r = cv.getBoundingClientRect(), x1 = (e.clientX - r.left) / fit.k - Math.floor((fit.w - 220) / 2), y1 = (e.clientY - r.top) / fit.k - fit.y0, i = R.who.map((q, i) => ({ i, d: Math.hypot(SPOT[i].x - x1, SPOT[i].y - 10 - y1) })).sort((a, b) => a.d - b.d)[0]; if (!i || i.d > 15) return;
    const p = who[R.who[i.i].k], w = L.q('.au-who'); w.innerHTML = `<b>${esc(p.name)}</b> ${esc(p.about)}`; w.classList.remove('hidden'); clearTimeout(L.whoT); L.whoT = setTimeout(() => w.classList.add('hidden'), 3600); uk.sfx('tap', { vol: .5 });
  };
  tap(L.q('.au-done'), () => { if (R.high === 'me') { ui.toast(W.paddle_yours); return; } sc.held = true; sc.out = true; uk.sfx('set_down'); paint(); });
  tap(L.q('.au-free'), () => { sc.free = true; uk.sfx('tap'); paint(); });
  return L;
}
export const _steps = steps;
function end(ui, c, o, R, L) {
  const mine = R.high === 'me', price = R.price; let got = null; if (mine) got = win(c, price); over(c, { by: R.high, price, L: o.L }); const box = document.createElement('div'); box.className = 'au-end';
  const name = R.high && W.people[R.high] ? W.people[R.high].name : ''; box.innerHTML = got ? `<h2>${esc(W.won)}</h2><p>${esc(fill(W.won_sub, { address: G.lot(c.id).address, price: money(price) }))}</p><button class="btn green">${esc(W.open_door)}</button>` : `<p>${esc(R.high && !mine ? fill(W.lost[0], { name, price: money(price) }) : W.none_sub)}</p><p class="sm">${esc(R.high && !mine ? W.lost_sub : '')}</p><button class="btn navy">${esc(W.leave)}</button>`;
  L.root.appendChild(box); L.q('.au-paddle').classList.add('hidden'); L.sc.bub = null; if (got) { L.sc.got = got; }
  tap(box.querySelector('button'), () => { if (!got) { shut(); ui.setScreen && ui.setScreen('map'); return; } uk.sfx('key'); shut(); uk.sfx('door_open_B'); ui.openHouse(c.id); setTimeout(() => inside(ui, got, price), 700); });
}
// ---------------------------------------------------------------- inside
export function insideHtml(o, price) {
  const lot = G.lot(o.id), kind = o.squat ? 'worn' : o.kind, L0 = W['in_' + kind], pn = k => cap(FX.partLow(k)), cost = k => money(Math.round(o.cost[k] / 10) * 10), rows = [];
  for (const k of o.up) rows.push(['g', fill(W.in_better, { part: pn(k), now: P.gAt(o.now[k]) })]); for (const k of o.down) rows.push(['b', fill(W.in_worse, { part: pn(k), was: P.gAt(o.was[k]), now: P.gAt(o.now[k]), cost: cost(k) })]);
  if (o.who) rows.push(['s', fill(W.in_squat, { who: SQ.nameOf(o.who) })]); if (o.silly) rows.push(['s', fill(W.in_silly, { room: roomName(o.id), things: W.things[o.silly] })]);
  return `<h2>${esc(W.inside)}</h2><p>${esc(L0[o.seed % L0.length])}</p><div class="au-in">${rows.map(r => `<p class="${r[0]}">${esc(r[1])}</p>`).join('')}</div><p class="sm">${esc(fill(W.in_paid, { price: money(price), worth: money(FX.valueOf(o.id)) }))}</p><button class="btn green" id="auOk">${esc(W.in_ok)}</button>`;
}
function inside(ui, o, price) { style(); ui.modal(insideHtml(o, price)); const m = $('overlay').querySelector('.modal'); m.classList.add('au-modal'); uk.sfx(o.kind === 'gem' ? 'cheer_small_B' : 'paper_rustle', { vol: .6 }); $('auOk').onclick = () => ui.closeModal(); }
export const _inside = inside;

// ---------------------------------------------------------------- a room full of something, till you clear it out
const roomOf = H => H.rooms.filter(r => r.face && !/bath|shower|toilet|hall|closet/i.test(r.id)).sort((a, b) => /liv/.test(b.id) - /liv/.test(a.id) || b.w * b.h - a.w * a.h)[0];
const roomName = () => W.room;
const heap = id => { const h = S && S.auction && S.auction.silly && S.auction.silly[id]; if (h && G.tenantsIn(id).length) { delete S.auction.silly[id]; return null; } return h && G.owned(id) ? h : null; };
export function pile(H) {
  const h = heap(H.lotId); if (!h || H.home) return null; const f = fr('s_' + h.k), r = roomOf(H); if (!f || !r) return null; if (H._au && H._au.plan === H.plan && H._au.k === h.k) return H._au;
  const out = [], keep = H.keepZones(), y1 = r.y + r.h - 3, y0 = r.y + r.face + 3; let i = 0;
  for (let y = y0; y <= y1; y += 5) for (let x = r.x + 2 + (i++ % 2) * 4; x + f[2] < r.x + r.w - 2; x += f[2] - 1) { const j = P.hash(H.lotId + 'j', i * 97 + x), b = [x, y - 6, x + f[2], y]; if (j < .12 || keep.some(z => b[0] < z[2] && b[2] > z[0] && b[1] < z[3] && b[3] > z[1])) continue; out.push({ x: x + Math.floor(j * 3) - 1, y, flip: j > .55 }); }
  return (H._au = { plan: H.plan, k: h.k, r, out, f });
}
function yard(H, ctx, items) { const p = pile(H); if (p) for (const q of p.out) items.push({ y: q.y, f: () => pic(ctx, 's_' + p.k, q.x, q.y - p.f[3], q.flip) }); }
function tapped(H, x, y) {
  const p = pile(H); if (!p || x < p.r.x || x > p.r.x + p.r.w || y < p.r.y + p.r.face - 6 || y > p.r.y + p.r.h || !p.out.some(q => x >= q.x - 2 && x <= q.x + p.f[2] + 2 && y >= q.y - p.f[3] - 2 && y <= q.y + 2)) return false;
  const ui = H.ui, h = heap(H.lotId), id = H.lotId, pay = Math.round(between(N.silly_pays, P.hash(id + 'pay', h.n)) / 5) * 5, o = { n: h.n, things: W.things[h.k], pay: money(pay) }; style(); uk.sfx('pop');
  ui.modal(`<h2>${esc(fill(W.clear, o))}</h2><p>${esc(fill(W.clear_sub, o))}</p><button class="btn green" id="auYes"><span class="is is-bolt"></span>${N.clear_energy} &nbsp;${esc(W.clear_yes)}</button><button class="btn navy" id="auNo">${esc(W.clear_no)}</button>`); $('overlay').querySelector('.modal').classList.add('au-modal');
  $('auNo').onclick = () => ui.closeModal(); $('auYes').onclick = () => { ui.closeModal(); if (!G.spendEnergy(N.clear_energy)) { uk.sfx('nope'); ui.toast(fill(W.clear_tired, o), 'bad'); return; } delete S.auction.silly[id]; H._au = null; G.addCash(pay); G.save(); uk.sfx('grocery_rustle'); ui.toast(fill(W.cleared, o), 'good', null, 4200); }; return true;
}

// ================================================================ looks of the screens (the game's own buttons and font)
function style() {
  if ($('auCss')) return; const s = document.createElement('style'); s.id = 'auCss'; s.textContent = `
#auction { position: absolute; inset: 0; z-index: 60; background: var(--cream); overflow: hidden; color: var(--ink); }
#auction .btn { min-height: 46px; margin: 0; }
#auction.list { display: flex; flex-direction: column; gap: 6px; padding: calc(8px + env(safe-area-inset-top)) 10px 94px; }
.au-head { display: grid; grid-template-columns: auto 1fr; column-gap: 10px; align-items: baseline; line-height: 1; } .au-head b { font-size: var(--f3); font-weight: normal; } .au-head span { font-size: var(--f2); text-align: right; } .au-head em { grid-column: 1 / 3; font-style: normal; font-size: var(--f1); color: #6a5f78; margin-top: 2px; }
.au-pic { display: flex; justify-content: center; } .au-pic canvas { image-rendering: pixelated; border: 3px solid var(--ink); border-radius: 4px; box-sizing: content-box; }
.au-say { flex: 1 1 auto; min-height: 66px; overflow-y: auto; touch-action: pan-y; line-height: 1; font-size: 19px; } .au-say p { margin: 0 0 4px; } #auction p.sm, .au-modal p.sm { font-size: var(--f1); color: #6a5f78; }
.au-rows div { display: flex; justify-content: space-between; line-height: 22px; } .au-rows b { font-weight: normal; }
.au-lim { display: flex; align-items: center; gap: 8px; } .au-lim span { flex: 1 1 auto; } .au-lim b { font-weight: normal; min-width: 86px; text-align: center; } .au-lim .btn { width: 52px; padding: 0; }
.au-go { width: 100%; } .au-two { display: flex; gap: 8px; } .au-two .btn { flex: 1 1 0; font-size: 19px; }
#auction .au-cv { position: absolute; left: 0; top: 0; image-rendering: pixelated; }
.au-board { position: absolute; left: 0; right: 0; top: 0; display: flex; justify-content: space-between; gap: 8px; padding: calc(6px + env(safe-area-inset-top)) 12px 6px; background: var(--navy); color: var(--cream); border-bottom: 3px solid var(--ink); line-height: 1; } .au-board div { min-width: 74px; } .au-board .w { text-align: center; flex: 1 1 auto; } .au-board div:last-child { text-align: right; } .au-board small { display: block; font-size: var(--f1); color: #b9c0ea; white-space: nowrap; } .au-board b { font-weight: normal; font-size: var(--f3); color: var(--gold); white-space: nowrap; } .au-board .w b { font-size: var(--f2); color: var(--cream); } .au-board.mine .w b { color: #8fe08a; }
.au-who { position: absolute; left: 10px; right: 10px; top: calc(66px + env(safe-area-inset-top)); background: var(--cream); border: 2px solid var(--ink); border-radius: 6px; padding: 7px 10px; font-size: 19px; line-height: 1; text-align: center; pointer-events: none; } .au-who b { font-weight: normal; color: #2f5fae; } .au-paddle { position: absolute; background: none; border: 0; padding: 50px 0 0; display: flex; flex-direction: column; justify-content: flex-start; align-items: center; text-align: center; line-height: 1; touch-action: none; } #auction .au-paddle.hidden { display: none; } .au-paddle small { display: block; width: 130px; margin: 0 auto; font-size: var(--f1); height: 30px; display: flex; align-items: center; justify-content: center; } .au-paddle b { font-weight: normal; font-size: var(--f4); display: block; color: #2f7f3a; height: 34px; } .au-paddle.off b { color: #8a8494; } .au-paddle.down { overflow: hidden; padding-top: 58px; } .au-paddle.down small { height: 62px; font-size: 19px; }
.au-done, .au-free { position: absolute; bottom: 94px; padding: 0 8px; font-size: 19px; line-height: 1; } .au-done { left: 8px; width: 84px; } .au-free { right: 8px; width: 84px; font-size: var(--f1); white-space: normal; }
.au-end { position: absolute; left: 16px; right: 16px; bottom: 100px; background: var(--cream); border: 3px solid var(--ink); border-radius: 8px; box-shadow: 0 4px 0 var(--ink); padding: 12px; text-align: center; line-height: 1.05; } .au-end h2 { margin: 0 0 4px; font-weight: normal; font-size: var(--f4); } .au-end p { margin: 0 0 8px; } .au-end .btn, .au-modal .btn { width: 100%; min-height: 48px; margin-top: 4px; }
.au-in p { margin: 0 0 6px; padding-left: 14px; position: relative; font-size: 19px; line-height: 1; } .au-in p::before { content: ''; position: absolute; left: 0; top: 5px; width: 8px; height: 8px; background: var(--gold); border: 2px solid var(--ink); box-sizing: border-box; } .au-in p.g::before { background: var(--green); } .au-in p.b::before { background: var(--orange); }`;
  document.head.appendChild(s);
}

// ================================================================ starting up
export const data = () => T;
export const _test = { morning, answered, st, over, shut, live: () => live, event: null };
export async function init(base = '') {
  BASE = base; const j = f => fetch(base + f).then(r => (r.ok ? r.json() : null)).catch(() => null); T = await j('data/auction.json'); if (!T) return; N = T.numbers; W = T.words; G.TEXTERS[HOST] = W.from;
  const a = await j('assets/sprites/auction.json'); if (a) { const im = new Image(); im.onload = () => { ART = { img: im, frames: a.frames }; }; im.src = base + 'assets/sprites/' + a.image; }
  if (init.hooked) return; init.hooked = true;
  letters.onAny(id => (id === LETTER ? answered : null)); G.mornings.push(morning); CALM.addTodo(todo); G.onReset.push(() => { shut(); wantOpen = false; });
  const y = G.PERK.yard, t = G.PERK.tap; G.PERK.yard = function (H, ctx, items) { const r = y ? y(H, ctx, items) : undefined; try { yard(H, ctx, items); } catch (e) { /* never stops the house */ } return r; }; G.PERK.tap = function (H, x, yy) { return (t && t(H, x, yy)) || tapped(H, x, yy); };
}
export function install(UI, MapView) {
  const U = UI.prototype; if (U.__auction) return; U.__auction = true; const open0 = U.openHouse;
  U.openHouse = function (id) { if (isOn() && cur().id === id) { openListing(this); return; } return open0.apply(this, arguments); };      // nobody gets a look inside before the gavel
  const kit0 = U.kitLook; U.kitLook = function (id) { return id === HOST ? lookOf('host') : kit0.apply(this, arguments); };      // Barnaby's own face on the phone
  const M = MapView.prototype, tap0 = M.tap;
  M.tap = function (x, y) { if (isOn() && HD.current() === 'midtown' && x >= 561 && x <= 673 && y >= 707 && y <= 755) { openListing(theUi()); return; } return tap0.apply(this, arguments); };      // the Town Hall itself, while something's on
}
