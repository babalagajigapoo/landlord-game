// The one choice at Baek's: what goes on the two shelves you pick. You pay for a case today and it comes in tomorrow morning, so it's
// a bet on the weather, the time of year, and what people have been asking for. A case gets a week. What's left after that goes back for half.
// Saved in S.biz.store.slots = { endcap: { k, n, day } } and .coming = { endcap: 'umbrellas' }. The things themselves are in data/biz/store.json under own.shelf.
import { S } from '../game.js';
import * as G from '../game.js';
import { hash, seasonOf, holidayOn } from '../clock.js';

const O = R => ((R && R.own) || {}).shelf || null;
export const hasShelf = R => !!O(R);
export const slotsOf = R => (O(R) || {}).slots || [];
export const thing = (R, k) => ((O(R) || {}).things || {})[k] || null;
export const caseCost = (R, k) => { const t = thing(R, k); return t ? Math.round(t.case * t.cost) : 0; };
const num = (d, k, z) => hash((S.seed || 1) * 31 + z, d * 13 + [...String(k)].reduce((a, c) => a * 33 + c.charCodeAt(0) | 0, 7));

// every so often the whole street wants the same thing for a few days
export function craving(R, d) {
  const c = O(R).crave, W = Object.keys(O(R).things).filter(k => O(R).things[k].asked), b = Math.floor(d / c.every), at = b * c.every + Math.floor(num(b, 'at', 1) * 4), len = c.days[0] + Math.floor(num(b, 'len', 2) * (c.days[1] - c.days[0] + 1));
  return d >= at && d < at + len ? W[Math.floor(num(b, 'what', 3) * W.length)] : null;
}
// what people asked for on day d: { k, n }. A craving is three or more people. One or two is just somebody
export function asked(R, d) {
  const k = craving(R, d); if (k) return { k, n: 3 + Math.floor(num(d, 'n', 4) * 4) }; if (num(d, 'one', 5) > .45) return null; const W = Object.keys(O(R).things).filter(x => O(R).things[x].asked); return { k: W[Math.floor(num(d, 'who', 6) * W.length)], n: 1 + Math.floor(num(d, 'n', 4) * 2) };
}
// how many people would buy one on day d. busy = how full the shop is that day (1 = ordinary)
export function wanted(R, k, d, busy = 1, b = null) {
  const t = thing(R, k); if (!t) return 0; const w = G.weatherOn(d), s = seasonOf(d), sl = t.sells;
  let n = sl[s + ' ' + w] != null ? sl[s + ' ' + w] : sl[w] != null ? sl[w] : sl[s] != null ? sl[s] : sl.any || 0;
  if (t.holiday && [1, 2, 3].some(i => holidayOn(d + i))) n = t.holiday; if (craving(R, d) === k) n += O(R).crave.more;
  const had = ((b && b.had) || {})[k] || 0;      // sell a lot of one thing and after a while everybody's got one. It wears off
  return Math.max(0, Math.round(n * busy / (1 + had / t.case) * (.6 + .8 * num(d, k, 7))));
}
// ---- the save
// everybody's got one by now: hardly any point in another case
export const plenty = (R, b, k) => ((b && b.had) || {})[k] >= thing(R, k).case * .8;
export const daysLeft = (R, q, d) => Math.max(0, ((thing(R, q.k) || {}).fresh || O(R).stays) - (d - q.day));
export const slots = b => (b && b.slots) || {};
export const here = (b, s) => { const q = slots(b)[s]; return q && q.k && q.n > 0 ? q : null; };
export const backFor = (R, q) => { const t = q && thing(R, q.k); return t && !t.fresh ? Math.floor(q.n * t.cost * (O(R).back || .5)) : 0; };
export function order(R, b, s, k) {
  if (!slotsOf(R).includes(s) || !thing(R, k)) return { ok: false, why: 'what' }; const was = (b.coming || {})[s], c = caseCost(R, k) - (was ? caseCost(R, was) : 0); if (was === k) return { ok: false, why: 'same' }; if (S.cash < c) return { ok: false, why: 'cash' };
  G.addCash(-c); (b.coming = b.coming || {})[s] = k; return { ok: true };
}
export function cancel(R, b, s) { const k = (b.coming || {})[s]; if (!k) return false; G.addCash(caseCost(R, k)); delete b.coming[s]; return true; }
export function takeDown(R, b, s) { const q = here(b, s); if (!q) return false; const c = backFor(R, q); if (c) G.addCash(c); delete b.slots[s]; return c; }
// what sells in a day: { endcap: 5 }. share = how many of the people who came in got rung up
export function sells(R, b, d, busy, share) { const o = {}; for (const s of slotsOf(R)) { const q = here(b, s); if (q) o[s] = Math.min(q.n, Math.round(wanted(R, q.k, d, busy, b) * share)); } return o; }
export const money = (R, b, sold) => Object.keys(sold).reduce((a, s) => a + sold[s] * thing(R, slots(b)[s].k).price, 0);
// the end of day d - 1: take what sold off the shelf, throw out what's gone bad, and put out what came in
export function morning(R, b, d, sold) {
  const out = {}, H = b.had = b.had || {}; b.slots = b.slots || {}; for (const k in H) if ((H[k] = Math.round(H[k] * (O(R).fades || .92) * 10) / 10) < .5) delete H[k];
  for (const s of slotsOf(R)) {
    const q = b.slots[s]; if (q && sold && sold[s]) { q.n -= sold[s]; H[q.k] = (H[q.k] || 0) + sold[s]; } const t = q && thing(R, q.k); if (q && (q.n <= 0 || !t)) { if (t) out[s] = 'gone'; delete b.slots[s]; } else if (q && t.fresh && d - q.day >= t.fresh) { out[s] = 'bad'; b.tossed = (b.tossed || 0) + q.n; delete b.slots[s]; } else if (q && d - q.day >= O(R).stays) { out[s] = 'back'; b.sent = (b.sent || 0) + q.n; takeDown(R, b, s); }
    const k = (b.coming || {})[s]; if (!k || !thing(R, k)) continue; const left = b.slots[s]; if (left && left.k === k && !thing(R, k).fresh) { left.n += thing(R, k).case; left.day = d; } else { if (left) takeDown(R, b, s); b.slots[s] = { k, n: thing(R, k).case, day: d }; } delete b.coming[s]; out[s] = 'in';
  }
  return out;
}
