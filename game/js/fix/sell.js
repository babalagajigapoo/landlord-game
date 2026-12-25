// Kip, round 5 (honor) step 3: selling a house (notes/round5/HONOR.md, section 4).
// Empty houses only, never in the first few days you own it. Put it up (a little energy) and three buyers come on the days after,
// each with a reason and an offer: the one who loves it, the careful one, the one who wants it for less (Moss's buyers.json).
// Take one or say no. Whoever buys it moves in: tap the house on the map and they say hello, and if you sold it with a bad
// part they'll bring it up. Rules: fix_rules.json honor.sell. State: S.honor.sell[lot] (up for sale), S.honor.sold[lot] (gone).
import * as G from '../game.js';
import * as FX from './fixup.js';
import * as P from './parts.js';
import * as NC from '../newcomers.js';
import * as LV from '../levels.js';
import * as MK from '../market.js';

const S = () => G.S;
let LINES = null;
export function setLines(j) { LINES = j || null; }
export const lines = () => LINES;
const R = () => ((FX.rules() || {}).honor || {}).sell || null;
export const on = () => !!(R() && LINES && FX.rules() && FX.rules().honor && FX.rules().honor.on !== false);
const pick = (a, r = Math.random()) => a && a.length ? a[Math.floor(r * a.length) % a.length] : '';
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const H = () => { const s = S(); s.honor = s.honor || {}; s.honor.sell = s.honor.sell || {}; s.honor.sold = s.honor.sold || {}; s.honor.since = s.honor.since || {}; s.honor.bought = s.honor.bought || {}; return s.honor; };
const gradeNow = id => { const l = G.lot(id), h = FX.rec(id) || P.peek(S(), l); return P.average(l, h); };   // the whole house, in grade steps (not rounded)
// a small steady random number for a lot and a day (so a reload gives the same buyers and offers)
const rnd = (key, n = 0) => P.hash(String(key) + '~' + n, 3);   // steady for a key and a number

// how long you've owned it: noted the first time we look (the house panel opens right after buying; old saves count as long owned)
// and how it was when you got it (the grade), so buyers pay for the fixing you did, not for buying and selling straight back
function note(id, d) { const h = H(); if (h.since[id] == null) h.since[id] = d; if (h.bought[id] == null && FX.isHouse(id)) h.bought[id] = gradeNow(id); }
export function ownedDays(id) { note(id, S().day); return S().day - H().since[id]; }
export function noteOwned(d) { const h = H(); for (const id of S().owned) note(id, d); for (const id of Object.keys(h.since)) if (!G.owned(id)) { delete h.since[id]; delete h.bought[id]; } }
export function fixedSteps(id) { note(id, S().day); return Math.max(0, gradeNow(id) - H().bought[id]); }
export function markOld() { const h = H(); for (const id of S().owned) if (h.since[id] == null) h.since[id] = -999; }

// may this house go up for sale? { ok } or { ok: false, why: 'tenants' | 'early' | 'squatter' | 'home' | 'crew' | 'again' | 'off' }
// a squatter in it? (read straight from the save, so no caller can forget to ask; squat.js keeps S.honor.squat)
export const squatIn = id => { const q = S().honor && S().honor.squat; return !!(q && q.lot === id); };
export function canSell(id, squatted) {
  squatted = squatted || squatIn(id);
  if (!on() || !G.owned(id) || !FX.isHouse(id)) return { ok: false, why: 'off' };
  if (id === (G.D.game.story_lots || {}).grandma) return { ok: false, why: 'home' };
  if (G.tenantsIn(id).length) return { ok: false, why: 'tenants' };
  if (squatted) return { ok: false, why: 'squatter' };
  if (H().first === id && firstRange()) return { ok: true };      // Grandma's old place, the first sale: always, even with a job half done (putUp drops it), so nobody gets stuck
  const d = ownedDays(id); if (d < R().min_days && H().first !== id) return { ok: false, why: 'early', left: R().min_days - d };   // (the opening's first sale needn't wait)
  const h = FX.rec(id); if (h && (Object.keys(h.booked || {}).length || Object.keys(h.work || {}).length)) return { ok: false, why: 'crew' }; if (G.EXTRA.busy(id)) return { ok: false, why: 'crew' };
  const o = H().sell[id]; if (o && o.again && S().day < o.again) return { ok: false, why: 'again', left: o.again - S().day };
  return { ok: true };
}
export const selling = id => { const o = H().sell[id]; return o && !o.again ? o : null; };

// three buyers, one of each kind, steady for the lot and the day it went up
function buyersFor(id, day) {
  const B = LINES.buyers, out = [], used = new Set(Object.values(H().sold).map(x => x.buyer));
  ['love', 'careful', 'bargain'].forEach((kind, i) => {
    let ids = Object.keys(B).filter(k => B[k].offers === kind && !used.has(k)); if (!ids.length) ids = Object.keys(B).filter(k => B[k].offers === kind);
    const b = ids[Math.floor(rnd(id + ':' + day, i) * ids.length)];
    const [a, z] = R().offer_days[i]; out.push({ buyer: b, kind, day: day + a + Math.floor(rnd(id + ':' + day, 10 + i) * (z - a + 1)), r: rnd(id + ':' + day, 20 + i) });
  });
  return out;
}
export function putUp(id) {
  const c = canSell(id); if (!c.ok) return c;
  const first = H().first === id && firstRange();
  if (!first && S().energy < R().energy) return { ok: false, why: 'energy' };
  if (!first) G.spendEnergy(R().energy);
  if ((S().listed || {})[id]) NC.unlist(id);
  if (first) { const h = FX.rec(id); if (h) { for (const k in h.work || {}) G.addCash(h.work[k].paid || 0); h.work = {}; h.booked = {}; } }      // whatever was started there goes with it; your materials money comes back
  // the opening's first sale (Grandma's old place, once the squatter's gone): all three offers today, at set prices, no energy
  const offs = buyersFor(id, S().day);
  if (first) { const [lo, hi] = first, band = (hi - lo) / 3; offs.forEach((x, i) => { x.day = S().day; x.fixed = Math.round((hi - band * i - band * x.r) / 50) * 50; }); }
  H().sell[id] = { from: S().day, offers: offs, first: !!first };
  G.save(); G.emit('change');
  return { ok: true };
}
// the opening's first sale: which house, and the price range of its three offers (fix_rules.json honor.open.first_sale)
export function firstSale(id) { H().first = id; G.save(); }
export const isFirst = id => H().first === id && !!firstRange();      // all three offers the same day (ui_honor.js says so)
const firstRange = () => (((FX.rules() || {}).honor || {}).open || {}).first_sale || null;
export function stop(id) { delete H().sell[id]; G.save(); G.emit('change'); }
// slower flipping (Kelly's yes, 2026-12-23): every house you've sold in the last crowd_days (four weeks) makes the next offers lower,
// crowd: the share of the full offer after one, two, three or more. It's back to full once they're four weeks behind you.
// Grandma's old place never counts, however it was sold
const lately = () => { const r = R() || {}, d = H().sold, own = (((FX.rules() || {}).honor || {}).open || {}).house; return r.crowd ? Object.keys(d).filter(id => id !== own && S().day - (d[id].day || 0) < (r.crowd_days || 28)).map(id => d[id].day || 0) : []; };
export const crowd = () => { const n = lately().length, c = (R() || {}).crowd; return n ? c[Math.min(n, c.length) - 1] : 1; };
// why the offers are low, and when they're back: one plain line for the sell page ('' when they aren't)
export function crowdLine() {
  const l = lately(); if (!l.length) return ''; const d = Math.max(...l) + ((R() || {}).crowd_days || 28) - S().day;
  return `Buyers are offering less because you sold ${l.length === 1 ? 'another house' : l.length + ' other houses'} lately. Full price again ${d <= 1 ? 'tomorrow' : d < 11 ? `in ${d} days` : `in about ${Math.round(d / 7)} weeks`}.`;
}
// an offer, priced now from what the house is worth, plus something for the work you did (fix_extra at the most), less the crowd
export function priceOf(id, o) { if (o.fixed != null) return o.fixed;
  if (o.pct != null) return Math.round(FX.valueOf(id) * o.pct / 50) * 50;   // the opening's as-it-stands offers
  const [a, b] = R().pct[o.kind], r = R(), fix = Math.min(r.fix_extra ?? Infinity, FX.rentFor(id, true) * Math.min(r.fix_max || 0, (r.fix_weeks || 0) * fixedSteps(id))); return Math.round((FX.valueOf(id) * (r.k || 1) + fix) * crowd() * (a + (b - a) * o.r) / 50) * 50; }
// the offers you can see today (they've come in and you haven't said no)
export function offers(id) { const o = selling(id); if (!o) return []; return o.offers.filter(x => x.day <= S().day && !x.no).map(x => Object.assign({ price: priceOf(id, x), b: LINES.buyers[x.buyer] }, x)); }
export function waiting(id) { const o = selling(id); return o ? o.offers.filter(x => x.day > S().day).length : 0; }
export const lineOf = (x, key) => fill(pick(x.b[key], rnd(x.buyer + key, S().day)), { price: money(x.price) });

export function sayNo(id, buyer) {
  const o = selling(id); if (!o) return null; const x = o.offers.find(q => q.buyer === buyer); if (!x) return null; x.no = S().day;
  if (o.offers.every(q => q.no)) { o.again = S().day + R().again_days; }
  G.save(); G.emit('change');
  return lineOf(Object.assign({ b: LINES.buyers[buyer], price: priceOf(id, x) }, x), 'you_said_no');
}
// the parts a buyer will bring up: anything at weak (D) or worse
export function weakParts(id) { const h = FX.rec(id); if (!h) return []; const w = P.gi(R().weak || 'D'); return P.partsOf(G.lot(id)).filter(k => h.p[k] != null && P.gi(P.gradeAt(h, k)) <= w); }
export function take(id, buyer, news) {
  const o = selling(id); if (!o || squatIn(id)) return null;   // (never with a squatter inside)
  const x = o.offers.find(q => q.buyer === buyer && q.day <= S().day && !q.no); if (!x) return null;
  const price = priceOf(id, x), b = LINES.buyers[buyer];
  G.addCash(price);
  // selling at a profit is XP, as in the original (min(80, max(5, profit / 800)); prices here are 17 times smaller). The opening's
  // as-it-stands sale gives none: that house was a gift. A house bought before paidFor existed counts as bought at today's market price.
  const cost = (S().paidFor || {})[id] != null ? S().paidFor[id] : MK.basePrice(id), profit = price - cost;
  if (x.fixed != null) LV.addXP(R().first_xp ?? 20, 'sales');   // the opening's first sale: Grandma's old place, sold
  if (x.pct == null && x.fixed == null && profit > 0) LV.addXP(Math.min(80, Math.max(5, Math.round(profit / 47))), 'sales');
  if (S().paidFor) delete S().paidFor[id];
  const s = S(); s.owned = s.owned.filter(q => q !== id);
  if ((s.listed || {})[id]) NC.unlist(id); if (s.apps) s.apps = s.apps.filter(a => a.lot !== id);
  s.problems = (s.problems || []).filter(p => p.house !== id);
  delete H().sell[id]; delete H().since[id]; delete H().bought[id]; if (H().first === id) delete H().first;
  H().sold[id] = { buyer, day: s.day, price, weak: weakParts(id) };
  G.did('sold_house', { house: id, price, flip: x.pct == null && x.fixed == null && profit > 0 });   // (flip: sold ahead, Fern)
  const msg = `${b.name} bought ${G.lot(id).address} for ${money(price)} and moved in.`;
  if (news) news.push({ t: 'good', text: msg }); else { s.news = s.news || []; }
  G.save(); G.emit('change');
  return { price, line: lineOf(Object.assign({ b, price }, x), 'you_said_yes'), text: msg };
}
// the buyer, living there now: a neighbor's hello, or the part you didn't fix (only a part the house has, and only one that was weak)
export function neighborLine(id, r = Math.random()) {
  const o = H().sold[id]; if (!o || !LINES) return null; const b = LINES.buyers[o.buyer]; if (!b) return null;
  if (o.weak && o.weak.length && r < 0.4) { const part = FX.partLow(pick(o.weak, r * 7)); return { who: b.name, line: fill(pick(LINES.not_fixed, r * 13), { part }) }; }
  return { who: b.name, line: pick(b.neighbor, r * 11) };
}
export const soldTo = id => { const o = H().sold[id]; return o && LINES ? Object.assign({ name: (LINES.buyers[o.buyer] || {}).name }, o) : null; };
// a house you've sold can be for sale again after back_days, at what it's worth as you left it (market.js asks)
const SOLD = {
  was: id => { const h = S() && S().honor; return !!(h && h.sold && h.sold[id]); },
  resting: id => { const h = S() && S().honor, o = h && h.sold && h.sold[id]; return !!o && S().day - (o.day || 0) < ((R() || {}).back_days ?? 56); },
  worth: id => FX.on && FX.isHouse(id) ? Math.max(50, FX.valueOf(id)) : 0,
};
export function ensureSold() { MK.setSold(SOLD); MK.fixSold(); }   // every load, new game and buy (fixup.js ensure)
// each morning: new owners noted; an offer that came in today goes in the paper's small print
export function daily(d, news) {
  if (!on()) return; noteOwned(d);
  for (const id of Object.keys(H().sell)) {
    const o = H().sell[id];
    if (!G.owned(id) || G.tenantsIn(id).length) { delete H().sell[id]; continue; }
    if (o.again) { if (d >= o.again) delete H().sell[id]; continue; }
    for (const x of o.offers) if (x.day === d && !x.no) news.push({ t: 'good', text: `${LINES.buyers[x.buyer].name} made an offer on ${G.lot(id).address}: ${money(priceOf(id, x))}.` });
  }
}
