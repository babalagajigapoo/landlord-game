// Houses coming up for sale. Every morning the bank tops up the listings on the streets you can buy on,
// up to your level's cap. A listing stays about two weeks; now and then one is "today only" at 60%.
import { D, S } from './game.js';
import * as G from './game.js';
import * as LV from './levels.js';
import { hash } from './clock.js';
import * as HD from './hoods.js';

const div = () => (D.game && D.game.price_div) || 20;
export const basePrice = id => Math.round((G.lot(id).price || 30000) / div() / 50) * 50;
// a house you've sold (Patty 2026-12-23; the rule is fix/sell.js): it stays off the list for eight weeks (back_days), and when it does
// come back it's at what it's worth in the shape you left it, never at the price it had before you fixed it up, and never a deal
let SOLD = null;
export function setSold(o) { SOLD = o; }
const sold = id => !!(SOLD && SOLD.was(id));
export const listPrice = id => (sold(id) ? SOLD.worth(id) : 0) || basePrice(id);
// one that's already on the list in an old save: off it if the eight weeks aren't up, else at the right price
export function fixSold() {
  if (!SOLD || !S || !S.sale) return;
  for (const id of forSale()) {
    if (!sold(id)) continue; const today = S.today && S.today[id] != null;
    if (SOLD.resting(id)) { delete S.sale[id]; if (S.saleUntil) delete S.saleUntil[id]; if (today) delete S.today[id]; continue; }
    S.sale[id] = listPrice(id); if (today) { delete S.today[id]; (S.saleUntil = S.saleUntil || {})[id] = S.day; }
  }
}
export const forSale = () => Object.keys(S.sale).filter(id => !G.owned(id));
// the lots of the homes you can live in are never for sale as houses (js/homes.js fills this in). One that comes up in the draw is left out and
// the next one goes up instead, so everything else is listed as it always was
export const KEEP = { lot: () => false };
const drawn = (c, k) => { let l = c.splice(k, 1)[0]; while (l && KEEP.lot(l.id)) l = c.length ? c.splice(Math.min(k, c.length - 1), 1)[0] : null; return l; };
// (each neighborhood keeps its own listings: hood = which one; Midtown's are as they always were)
function candidates(hood = 'midtown') {
  const story = new Set(Object.values((D.game && D.game.story_lots) || {}));
  const taken = new Set(Object.values(D.week1.tenants).map(t => t.house));
  return HD.lotsOf(hood).filter(l => (l.kind === 'house' || l.kind === 'apartment') && !G.owned(l.id) && S.sale[l.id] == null && !story.has(l.id) && !(SOLD && SOLD.resting(l.id))
    && !taken.has(l.address) && LV.streetOpen(l.street) && (l.price || 0) > 0);
}
export function morning(d, news, first) {
  if (first) return;
  S.saleUntil = S.saleUntil || {};
  // old listings go away (the starting ones stay until bought)
  for (const id of forSale()) if (S.saleUntil[id] && S.saleUntil[id] < d && S.today[id] == null) { delete S.sale[id]; delete S.saleUntil[id]; }
  const cap = LV.listingCap();
  let have = forSale().filter(id => HD.hoodOf(id) === 'midtown').length, added = 0;
  const c = candidates('midtown');
  // the first week's push: on day 4, if you still only have what you started with, somebody on Elm St wants out fast
  if (d === 4 && S.owned.length <= 2 && !S.flags.MOTIVATED) {
    const elm = c.filter(l => l.street === 'Elm St').sort((a, b) => (a.price || 0) - (b.price || 0))[0];
    if (elm) {
      S.flags.MOTIVATED = 1; c.splice(c.indexOf(elm), 1);
      S.sale[elm.id] = Math.round(basePrice(elm.id) * 0.7 / 50) * 50; S.saleUntil[elm.id] = d + 4;
      news.push({ t: 'sale', lot: elm.id, text: `Motivated seller: ${elm.address}, ${elm.beds} bed, ${G.fmtMoney(S.sale[elm.id])}. Gone after ${G.weekday(d + 4)}.` });
      have++; added++;
    }
  }
  // a new house about every other morning, while there's room under the cap
  const want = Math.min(cap - have, hash(d * 5 + 1, S.seed % 89) < 0.45 ? 1 : 0);
  for (let i = 0; i < want && c.length; i++) {
    // cheaper houses on the street you're on come up more often
    const w = c.map(l => (l.street === 'Elm St' ? 2 : 1) * (1 / Math.sqrt(1 + (l.price || 30000) / 30000)));
    let r = hash(d * 11 + i, S.seed % 991) * w.reduce((a, b) => a + b, 0), k = 0;
    for (; k < c.length - 1; k++) { r -= w[k]; if (r <= 0) break; }
    const l = drawn(c, k); if (!l) break;
    const deal = !sold(l.id) && hash(d * 3 + i, l.id.length) < 0.15;
    S.sale[l.id] = deal ? Math.round(basePrice(l.id) * 0.6 / 50) * 50 : listPrice(l.id);
    if (deal) S.today[l.id] = d; else S.saleUntil[l.id] = d + 12 + Math.floor(hash(d, l.id.length * 7) * 5);
    news.push({ t: 'sale', lot: l.id, text: `For sale: ${l.address}, ${l.beds} bed, ${G.fmtMoney(S.sale[l.id])}${deal ? '. TODAY ONLY' : ''}.` });
    added++;
  }
  added += others(d, news);
  return added;
}
// the other open neighborhoods: a few listings each, so a new one has something to buy without burying the player.
// The day one opens, it starts with its full few; after that one now and then, like Midtown.
function others(d, news) {
  S.hoodSeen = S.hoodSeen || {}; let added = 0;
  for (const h of HD.openList()) {
    if (h.id === 'midtown') continue;
    const [a, b] = h.listings || [2, 3], cap = LV.level() >= (h.listings_more_at || 99) ? b : a;
    const first = !S.hoodSeen[h.id]; S.hoodSeen[h.id] = S.hoodSeen[h.id] || d;
    const have = forSale().filter(id => HD.hoodOf(id) === h.id && id !== S.cheapNS).length;   // (Northside's cheap one is on top of the few)
    const want = first ? cap - have : Math.min(cap - have, hash(d * 7 + h.id.length * 13, S.seed % 97) < 0.45 ? 1 : 0);
    const c = candidates(h.id); let n = 0;
    for (let i = 0; i < want && c.length; i++) {
      const w = c.map(l => 1 / Math.sqrt(1 + (l.price || 30000) / 30000));
      let r = hash(d * 17 + i + h.id.length, S.seed % 883) * w.reduce((x, y) => x + y, 0), k = 0;
      for (; k < c.length - 1; k++) { r -= w[k]; if (r <= 0) break; }
      const l = drawn(c, k); if (!l) break;
      S.sale[l.id] = listPrice(l.id); S.saleUntil[l.id] = d + 12 + Math.floor(hash(d, l.id.length * 7) * 5); n++; added++;
      if (!first) news.push({ t: 'sale', lot: l.id, text: `For sale in ${h.name}: ${l.address}, ${l.beds} bed, ${G.fmtMoney(S.sale[l.id])}.` });
    }
    if (first && n) news.push({ t: 'sale', text: `${h.name} is open. ${n} house${n > 1 ? 's are' : ' is'} for sale there.` });
  }
  return added + cheapNorth(d, news);
}
// Northside always has one cheap, ugly house for sale (Kelly's yes, 2026-12-23): a wreck or a rough one from the cheapest quarter
// of its houses. It never runs out; when it's bought, another is up by the next morning. It's priced at what it's worth like any
// other (no deal), and it's never one you've owned or sold before, so buying it and selling it back makes nothing (fix/sell.js).
export function cheapNorth(d, news) {
  if (!HD.openList().some(h => h.id === 'northside')) return 0;
  if (S.cheapNS && S.sale[S.cheapNS] != null && !G.owned(S.cheapNS)) { if (S.saleUntil) delete S.saleUntil[S.cheapNS]; delete S.today[S.cheapNS]; return 0; }
  const houses = HD.lotsOf('northside').filter(l => l.kind === 'house' && (l.price || 0) > 0).map(l => l.price).sort((a, b) => a - b);
  const cut = houses[Math.floor(houses.length / 4)] || 0, hon = S.honor || {}, had = id => (hon.since && hon.since[id] != null) || (hon.sold && hon.sold[id]) || (S.paidFor && S.paidFor[id] != null);
  const ugly = { wreck: 0, rough: 1 }, c = candidates('northside').filter(l => l.kind === 'house' && l.price <= cut && ugly[l.condition] != null && !had(l.id))
    .sort((a, b) => ugly[a.condition] - ugly[b.condition] || a.price - b.price);
  S.cheapNS = null; if (!c.length) return 0;
  const l = c[Math.floor(hash(d * 13 + 5, S.seed % 331) * Math.min(4, c.length))];   // one of the four ugliest and cheapest
  S.sale[l.id] = basePrice(l.id); S.cheapNS = l.id; S.saleUntil = S.saleUntil || {}; delete S.saleUntil[l.id];
  if (news) news.push({ t: 'sale', lot: l.id, text: `For sale in Northside: ${l.address}, ${l.beds} bed, ${G.fmtMoney(S.sale[l.id])}.` });
  return 1;
}
// a neighborhood that just opened (a level-up): its first listings now, not tomorrow
export function opened(d, news) { S.saleUntil = S.saleUntil || {}; return others(d, news || (S.news = S.news || [])); }
