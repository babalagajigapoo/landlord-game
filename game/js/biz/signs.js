// The one choice at the car wash: "What's the weather going to do?" There's a forecast for the next three days, and one sign to put on the board.
//   rain: a free wash if it's wet the next day. More cars today; if it does rain, most of them come back for the free one
//   sat: two dollars more on Saturdays. Hardly anybody minds when it's dry. When it's wet, half of them drive on
//   pollen: a half-price rinse. On a pollen day nearly everybody wants one. On any other day it's only cheaper
// It goes up the next morning and stays up till it's changed. Saved in S.biz.wash.sign = { now: 'rain', next: 'sat' or null (coming down) }, and
// S.biz.wash.last = { day, k, fed } (what was up yesterday, and how many got washed: that's who comes back). The numbers are in data/biz/wash.json
// under own.signs. Nothing in here draws anything.
import { S } from '../game.js';
import * as G from '../game.js';
import * as C from '../clock.js';

const O = R => ((R && R.own) || {}).signs || null, WET = new Set(['rain', 'snow']);
export const hasSigns = R => !!O(R);
export const kinds = R => Object.keys((O(R) || {}).kinds || {});
export const wet = d => d >= 1 && WET.has(G.weatherOn(d));
const wd = d => String(G.weekday(d)).toLowerCase().slice(0, 3), rnd = (d, k) => C.hash(((S && S.seed) || 1) * 31 + k, d * 7 + 77 + k);
// some dry days in spring there's pollen all over everything. Always the same days in the same game
export const pollen = d => d >= 1 && C.seasonOf(d) === 'spring' && !wet(d) && rnd(d, 3) < .45;
// what the car wash cares about: 'rain', 'snow', 'pollen', or the plain weather
export const kindOf = d => pollen(d) ? 'pollen' : G.weatherOn(d);
// the three days after d: [{ day, w }]. Tomorrow's is right. After that they're guessing, and sometimes they say dry when it's wet, or the other way round
export function forecast(R, d = S.day) {
  return (O(R) || { sure: [1] }).sure.map((p, i) => { const day = d + 1 + i, w = kindOf(day); if (p >= 1 || rnd(d * 3 + i, 11 + i) < p) return { day, w }; return { day, w: WET.has(w) ? (rnd(day, 5) < .5 ? 'clear' : 'overcast') : C.seasonOf(day) === 'winter' ? 'snow' : 'rain' }; });
}
export const now = b => (b && b.sign && b.sign.now) || null;
// what'll be up tomorrow
export const next = b => !b || !b.sign ? null : b.sign.next !== undefined ? b.sign.next : b.sign.now || null;
export function pick(R, b, k) { if (k && !(O(R).kinds || {})[k]) return false; const s = b.sign = b.sign || { now: null }; if ((s.now || null) === (k || null)) delete s.next; else s.next = k || null; return true; }
// what a sign does on day d: how many come, what they pay, how much soap a car takes, how many the crew can get through (each next to an ordinary day)
const plain = { draw: 1, price: 1, soap: 1, quick: 1 };
export function does(R, k, d) {
  const q = k && O(R) && O(R).kinds[k]; if (!q) return plain; if (q.day) return wd(d) !== q.day ? plain : Object.assign({}, plain, wet(d) ? q.wet : q.dry); if (q.on) return Object.assign({}, plain, pollen(d) ? q.on : q.off); return Object.assign({}, plain, { draw: q.draw });
}
export const effect = (R, b, d) => does(R, now(b), d);
// it's wet, and yesterday's sign promised: this many come back
export function back(R, b, d) { const l = b && b.last, q = l && l.day === d - 1 && l.k && O(R).kinds[l.k]; return q && q.back && wet(d) ? Math.round(l.fed * q.back) : 0; }
export const crowd = R => (O(R).kinds.rain || {}).crowd || 0;
// a new day d. fed: how many got washed the day before
export function morning(R, b, d, fed) { b.last = { day: d - 1, k: now(b), fed }; const s = b.sign; if (s && s.next !== undefined) { s.now = s.next; delete s.next; } }
// for the picture: what's on the board, and what's on the wall upstairs
export function today(R, b, came) { const d = S.day, f = back(R, b, d); return { now: now(b), today: wd(d), wet: wet(d), pollen: pollen(d), free: f ? Math.min(.6, f / Math.max(1, f + came)) : 0, next3: forecast(R).map(q => q.w) }; }
