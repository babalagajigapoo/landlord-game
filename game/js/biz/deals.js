// The one choice at Suds City: standing jobs. The motel, the gym and the bakery bring their wash every morning and pay by the load.
// They fill the washers on a slow day and crowd people out on a busy one, and somebody has to do them. Two at the most, a week at a time.
// Saved in S.biz.laundry.jobs = { motel: { from: 12, off: 18 } } (off = the last day, once you've told them to stop).
// What they bring and pay is in data/biz/laundry.json under own.deals. Nothing in here draws anything.
import { S } from '../game.js';
import * as G from '../game.js';

const O = R => ((R && R.own) || {}).deals || null;
export const hasDeals = R => !!O(R);
export const kinds = R => Object.keys((O(R) || {}).kinds || {});
export const kind = (R, k) => ((O(R) || {}).kinds || {})[k] || null;
const jobs = b => (b && b.jobs) || {};
export const job = (b, k) => jobs(b)[k] || null;
// signed and not over yet, started or not
export const signed = (R, b, d) => kinds(R).filter(k => job(b, k) && !(job(b, k).off < d));
// the ones that bring something on day d
export const on = (R, b, d) => signed(R, b, d).filter(k => job(b, k).from <= d);
export const brings = (R, k, d) => { const L = kind(R, k).loads, w = String(G.weekday(d)).toLowerCase().slice(0, 3); return L[w] != null ? L[w] : L.any || 0; };
// the last day of the week it's in, counting from the day it started
export const weekEnd = (R, q, d) => { const n = O(R).days, a = Math.max(d, q.from); return q.from + (Math.floor((a - q.from) / n) + 1) * n - 1; };
export const daysLeft = (R, q, d) => (q.off || weekEnd(R, q, d)) - d + 1;
export function sign(R, b, k, d = S.day) {
  if (!kind(R, k)) return { ok: false, why: 'what' }; const q = job(b, k); if (q && !(q.off < d)) { if (q.off == null) return { ok: false, why: 'same' }; delete q.off; return { ok: true }; }      // told them to stop, and changed your mind
  if (signed(R, b, d).length >= O(R).most) return { ok: false, why: 'full' }; (b.jobs = b.jobs || {})[k] = { from: d + 1 }; return { ok: true };
}
// before it's started it's just off. After that they get the week you promised
export function stop(R, b, k, d = S.day) { const q = job(b, k); if (!q || q.off != null) return false; if (q.from > d) delete b.jobs[k]; else q.off = weekEnd(R, q, d); return true; }
// how many of their loads this many people can get through in half an hour, next to an ordinary hour's customers
export function hands(R, list) { const T = O(R).hands, n = Math.min(T.length - 1, list.length); if (!n) return 0; return (T[n][0] + T[n][1] * list.reduce((a, w) => a + w.skill, 0) / list.length) * .5; }
// a day's jobs, to be worked through half hour by half hour (own.js): the pile, oldest promise first. work() says how many walk-ins that cost, which is more the busier it is
export function pile(R, b, d) { return on(R, b, d).map(k => ({ k, n: brings(R, k, d), done: 0 })).filter(q => q.n); }
export function work(R, P, here, per, busy) { let left = hands(R, here) * per, did = 0; for (const q of P) { const n = Math.min(left, q.n - q.done); q.done += n; left -= n; did += n; } return did * Math.min(O(R).eats[1], O(R).eats[0] * busy) / per; }
// what it comes to: { jobs: { motel: [done, of, paid] }, paid, soap }
export function money(R, P) { const jobs = {}; let paid = 0, soap = 0; for (const q of P) { const n = Math.floor(q.done + .001), full = n * kind(R, q.k).pays, c = Math.round(full * (n < q.n ? O(R).late : 1)); jobs[q.k] = [n, q.n, c]; paid += c; soap += full * O(R).soap; } return { jobs, paid, soap: Math.round(soap) }; }
// a new day: forget the ones that are over
export function morning(R, b, d) { for (const k in jobs(b)) if (!kind(R, k) || b.jobs[k].off < d) delete b.jobs[k]; }
// what's still in the pile at this hour, for the picture
export function left(R, b, h, d = S.day) { const [a, z] = R.own.shifts.am.hours, u = Math.max(0, Math.min(1, (z - h) / (z - a))); return on(R, b, d).map(k => ({ k, n: Math.min(9, Math.ceil(brings(R, k, d) * u)) })).filter(q => q.n > 0); }
