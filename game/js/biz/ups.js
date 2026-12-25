// Things you can buy for the diner: a waffle iron, a pie case, a bigger heat lamp, the long griddle, a second fryer basket, a shake mixer, a soup pot,
// a jukebox, and the Open All Night sign. And the menu board: once there are more than eight dishes to choose from, you pick the eight.
// Saved in S.biz.diner as ups: { waffle: the day you bought it }, off: { mixer: 1 } (shakes or soup switched off) and menu: [the eight]. None of the three is
// there until you buy something, and with nothing bought the diner makes exactly what it always has. The numbers are in data/biz/diner.json under own.ups.
// Everything is measured next to the seven dishes the diner starts with: what a board brings in, and how long it keeps the kitchen. Nothing in here draws anything.
import { S } from '../game.js';
import * as G from '../game.js';
import * as C from '../clock.js';

const U = R => ((R && R.own) || {}).ups || null, WET = new Set(['rain', 'snow']), SEASON = { summer: 's', winter: 'w', fall: 'f' };
const wd = d => String(G.weekday(d || 1)).toLowerCase().slice(0, 3), rnd = (d, k) => C.hash(((S && S.seed) || 1) * 17 + k, d * 11 + 53 + k);
export const hasUps = R => !!U(R);
export const list = R => Object.keys((U(R) || {}).things || {});
export const thing = (R, k) => ((U(R) || {}).things || {})[k] || null;
export const has = (b, k) => !!(b && b.ups && b.ups[k] != null);
export const count = b => Object.keys((b && b.ups) || {}).length;
export const any = b => count(b) > 0;
// the shakes and the soup don't take a line on the board: each has its own sign, and a switch
export const on = (b, k) => has(b, k) && !((b.off || {})[k]);
export function flip(R, b, k) { if (!has(b, k) || !(thing(R, k) || {}).own) return false; b.off = b.off || {}; if (b.off[k]) delete b.off[k]; else b.off[k] = 1; if (!Object.keys(b.off).length) delete b.off; return true; }
// the all-night sign pays off once there's more to sell under it
export const early = (R, b, k) => { const n = (thing(R, k) || {}).after || 0; return !!n && Object.keys((b && b.ups) || {}).filter(x => x !== k).length < n; };
export const cost = (R, k) => (thing(R, k) || {}).price || 0;
// a machine that something you bought took the place of (things.<k>.replaces): it can't break any more
export const replaced = (R, b, m) => !!U(R) && list(R).some(k => has(b, k) && thing(R, k).replaces === m);
// A business with no menu (every one but the diner): each thing just leaves so much a day (things.<k>.day, Patty's numbers), not through how many come or how quick anybody is.
// own.js dayOf adds it times how many regulars you've got, on a day somebody worked. Nothing bought: 0. The diner's things have no day, so it's 0 there too
export const plain = R => !!U(R) && !U(R).dishes;
export const perDay = (R, b) => U(R) && any(b) ? list(R).reduce((a, k) => a + (has(b, k) ? +thing(R, k).day || 0 : 0), 0) : 0;
export function buy(R, b, k) {
  if (!b || !thing(R, k) || has(b, k) || S.cash < cost(R, k)) return false; const was = board(R, b), n = known(R, b).length;
  G.addCash(-cost(R, k)); (b.ups = b.ups || {})[k] = S.day; b.spent = (b.spent || 0) + cost(R, k); if (thing(R, k).replaces && b.broken) b.broken = b.broken.filter(m => m !== thing(R, k).replaces); const K = known(R, b), pick = K.length > n && boardOpen(R, b); if (pick && !b.menu) b.menu = was.concat(K.filter(d => !was.includes(d))).slice(0, size(R)); G.did('bought_up', { biz: R.id, up: k }); return pick ? 'board' : 'ok';      // 'board': there's something new to find room for
}

// ---------------------------------------------------------------- the board
export const dish = (R, d) => ((U(R) || {}).dishes || {})[d] || null;
export const size = R => (U(R) || {}).board || 8;
const starts = R => Object.keys((U(R) || {}).dishes || {}).filter(d => !dish(R, d).up);
export const known = (R, b) => Object.keys((U(R) || {}).dishes || {}).filter(d => !dish(R, d).up || has(b, dish(R, d).up));
export const boardOpen = (R, b) => !!U(R) && !plain(R) && known(R, b).length > size(R);
// what's up there now. Before there's anything to choose: everything you've got
export function board(R, b) { const K = known(R, b); if (K.length <= size(R)) return K; const m = (b.menu || []).filter((d, i, a) => K.includes(d) && a.indexOf(d) === i).slice(0, size(R)); return m.length ? m : K.slice(0, size(R)); }
export const isMeal = (R, d) => (dish(R, d) || {}).k === 'main';
export function setBoard(R, b, L) { const K = known(R, b), m = L.filter((d, i) => d && K.includes(d) && L.indexOf(d) === i).slice(0, size(R)); if (!m.some(d => isMeal(R, d))) return false; b.menu = m; return true; }
// a dish people are asking for, now and then: a few days at a time, and always the same days in the same game
export function asked(R, b, d = S.day) { const A = (U(R) || {}).asked; if (!A || !boardOpen(R, b) || (d % A.every) >= A.days) return null; const p = Math.floor(d / A.every); if (rnd(p, 41) >= A.chance) return null; const K = known(R, b); return K[Math.floor(rnd(p, 43) * K.length)] || null; }

// ---------------------------------------------------------------- what a board is worth
const part = h => h >= 21 ? 'n' : h < 11 ? 'b' : 'l';
const want = (q, p, s, wet) => q[p] * (q[SEASON[s]] || 1) * (wet ? q.cold || 1 : 1);
// what one person spends, how long they keep the kitchen (1 = plain eggs), and how many of each thing that comes to
function order(R, L, p, s, wet, ask, extra) {
  const N = U(R).rules, D = U(R).dishes, A = {}; let W = N.settle, pay = N.settle * N.settle_price, slow = 0; const kind = { side: [0, 0, 0], sweet: [0, 0, 0] }, n = {};
  for (const k of L) { const q = D[k], a = A[k] = want(q, p, s, wet) * (k === ask ? N.asked : 1); if (q.k === 'main') { W += a; pay += a * q.price; slow += a * (q.slow || 0); } else { const z = kind[q.k]; z[0] += a; z[1] += a * q.price; z[2] += a * q.slow; } }
  pay /= W; slow = 1 + slow / W; const P = { side: N.side * kind.side[0] / (kind.side[0] + N.side_c), sweet: N.sweet * kind.sweet[0] / (kind.sweet[0] + N.sweet_c) };
  for (const k in kind) if (kind[k][0]) { pay += P[k] * kind[k][1] / kind[k][0]; slow += P[k] * kind[k][2] / kind[k][0]; }
  for (const k of L) n[k] = D[k].k === 'main' ? A[k] / W : P[D[k].k] * A[k] / kind[D[k].k][0];
  for (const k of extra) { const q = U(R).extras[k], a = want(q, p, s, wet), z = N.extra * a / (a + 1); pay += z * q.price; slow += z * q.slow; n[k] = z; }
  return { pay, slow, n, none: N.settle / W };
}
export const extras = (R, b) => Object.keys((U(R) || {}).extras || {}).filter(k => on(b, U(R).extras[k].up));
// everything the day's money needs to know, or null with nothing bought (own.js dayOf). at(h): this half hour's board next to the seven it started with
export function forDay(R, b, d) {
  if (!U(R) || plain(R) || !any(b)) return null; const s = C.seasonOf(d), wet = WET.has(G.weatherOn(d)), L = board(R, b), ask = asked(R, b, d), X = extras(R, b), T = starts(R), kept = {}, day = order(R, T, 'l', 'fall', false, null, []).pay;
  let quick = 1; for (const k of list(R)) if (has(b, k)) quick *= thing(R, k).quick || 1; const J = has(b, 'juke') ? thing(R, 'juke') : null;
  const at = h => { const p = part(h); if (kept[p]) return kept[p]; const o = order(R, L, p, s, wet, ask, X), z = order(R, T, p, s, wet, null, []); return (kept[p] = { k: o.pay / (p === 'n' ? day : z.pay), slow: o.slow / z.slow, n: o.n, none: o.none }); };
  return { quick, at, wait: J ? J.wait : 0, quarters: J ? J.share * J.each : 0 };
}

// ---------------------------------------------------------------- all night
export const nights = b => has(b, 'sign');
// how busy an hour of the night is (21 to 30; 26 is two in the morning). d: the day it started on
export function busyNight(R, h, d) { const q = U(R).night, w = ['fri', 'sat'].includes(wd(d)) ? q.weekend : 1; return (q.base + (h < 23 ? q.evening : 0) + q.two_am * w * Math.exp(-((h - 26) * (h - 26)) / (2 * 1.1 * 1.1))) * (WET.has(G.weatherOn(d)) ? q.wet : 1); }
export const nightBills = R => U(R).night.bills;
// for the picture: what's in, what comes from the counter and not the kitchen, what the kitchen makes, and the board once you're the one picking it
export function forView(R, b) {
  if (plain(R)) return { has: list(R).filter(k => has(b, k)), cooked: null, extras: [], board: null };      // (always there once it's yours, so nothing's left standing from somebody else's save)
  if (!U(R) || !any(b)) return null; const L = board(R, b), D = U(R).dishes;
  return { has: Object.keys(b.ups), cooked: L.filter(d => D[d].k !== 'sweet'), extras: L.filter(d => D[d].k === 'sweet').concat(extras(R, b)), board: boardOpen(R, b) ? L : null };
}
