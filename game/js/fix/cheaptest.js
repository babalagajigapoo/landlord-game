// Northside's cheap house (Kip, Kelly's yes 2026-12-23): ?test=fixcheap
// One cheap, ugly house is always for sale in Northside; when it's bought another is up by the next morning; it never runs out
// and never expires; it doesn't crowd out Northside's other listings; and buying it and selling it straight back, over and over,
// makes less than renting it out would in the same days (no money machine).
import * as G from '../game.js';
import * as LV from '../levels.js';
import * as HD from '../hoods.js';
import * as MK from '../market.js';
import * as SL from './sell.js';
import * as FX from './fixup.js';

const S = () => G.S;
const toLevel = n => { const need = LV.XP_AT[n] - (S().xp || 0); if (need > 0) LV.addXP(need + 1, 'test'); };

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  S().cash = 1e6; S().energy = 99; toLevel(2); MK.opened(S().day); G.nextDay();
  const houses = HD.lotsOf('northside').filter(l => l.kind === 'house' && l.price > 0).map(l => l.price).sort((a, b) => a - b), cut = houses[Math.floor(houses.length / 4)];
  const ok = id => id && S().sale[id] != null && !G.owned(id) && HD.hoodOf(id) === 'northside' && G.lot(id).kind === 'house' && G.lot(id).price <= cut && /wreck|rough/.test(G.lot(id).condition);
  chk(ok(S().cheapNS), `no cheap ugly house in Northside after it opened: ${S().cheapNS}`);
  { const l = G.lot(S().cheapNS); say(`1. Northside's cheap one: ${l.address}, ${l.condition}, ${G.fmtMoney(S().sale[l.id])} (the cheapest quarter of Northside's houses goes up to ${G.fmtMoney(Math.round(cut / ((G.D.game && G.D.game.price_div) || 20) / 50) * 50)})`); }
  // it never expires, and the others still come and go
  const first = S().cheapNS; for (let d = 0; d < 30; d++) G.nextDay();
  const others = MK.forSale().filter(id => HD.hoodOf(id) === 'northside' && id !== S().cheapNS).length;
  chk(S().cheapNS === first && ok(first), `the cheap one went away in 30 days: ${first} -> ${S().cheapNS}`);
  chk(others >= 1, 'no other houses for sale in Northside');
  say(`2. after 30 days the same cheap one is still for sale, and ${others} other Northside house${others === 1 ? ' is' : 's are'} too`);
  // buy it and sell it straight back, ten times: a new one every morning, never one you've had, and less than its rent would bring
  const seen = new Set(); let spent = 0, got = 0, days = 0, rentDays = 0, n = 0, kept = 0;
  for (let i = 0; i < 10; i++) {
    const id = S().cheapNS; if (!chk(ok(id), `round ${i + 1}: no cheap house for sale (${id})`)) break;
    chk(!seen.has(id), `round ${i + 1}: ${id} came back after you sold it`); seen.add(id);
    const p = G.priceOf(id), d0 = S().day; S().energy = 99;
    if (!chk(G.buy(id) !== false && G.owned(id), `round ${i + 1}: could not buy ${id}`)) break;
    spent += p; SL.ownedDays(id);
    G.nextDay(); chk(ok(S().cheapNS) && S().cheapNS !== id, `round ${i + 1}: no new cheap one the next morning`);
    if (G.tenantsIn(id).length) { kept++; G.nextDay(); continue; }   // it came with tenants: a rental, not a flip
    while (!SL.canSell(id).ok && S().day < d0 + 20) G.nextDay();
    S().energy = 99; const r = SL.putUp(id); if (!chk(r && r.ok !== false, `round ${i + 1}: could not put ${id} up: ${JSON.stringify(r)}`)) break;
    let best = null; for (let k = 0; k < 8 && !best; k++) { G.nextDay(); const o = SL.offers(id); if (SL.waiting(id) === 0 && o.length) best = o.sort((a, b) => b.price - a.price)[0]; }
    if (!chk(best, `round ${i + 1}: no offers on ${id}`)) break;
    const t = SL.take(id, best.buyer); if (!chk(t, `round ${i + 1}: the sale did not go through`)) break;
    got += t.price; days += S().day - d0; rentDays += FX.rentFor(id) / 7 * (S().day - d0); n++;
  }
  chk(n >= 5, `only ${n} flips to judge by`);
  chk(got - spent <= rentDays, `flipping it straight back made ${G.fmtMoney(got - spent)} in ${days} days, more than renting it (${G.fmtMoney(rentDays)})`);
  say(`3. bought and sold straight back ${n} times over ${days} days (${kept} more came with tenants, kept as rentals): paid ${G.fmtMoney(spent)}, got ${G.fmtMoney(got)} (${G.fmtMoney(got - spent)}); renting the same houses those days: ${G.fmtMoney(Math.round(rentDays))}`);
}
