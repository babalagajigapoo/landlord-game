// The one choice at the dance club: tonight's program. Five numbers, in the order you put them, and how much the fog machine gets.
// Who's coming tonight changes (they've booked, so it's always right), and so does how long they stay. Each dancer's number leaves something
// behind for whoever's next: Diamond leaves fog, Raven's fan blows it out, Sunshine leaves everybody in a good mood. Nobody picks when Gary walks in.
//   S.biz.club.prog = { now: { order, fog } or missing (Norris draws it out of the bingo cage), next: the same for tomorrow, once tonight's begun }
//   S.biz.club.mood = { celestia: .6, ... } how they like working here. Good pay and a yes now and then bring it up; the least they'd take brings it down
//   S.biz.club.ask = { id, day } what somebody's asked for, S.biz.club.said = { id, yes, day } what came of it
// The numbers are in data/biz/club.json under own.program and own.asks, the words in club_menu.txt and club_lines.txt. Nothing in here draws anything.
import { S } from '../game.js';
import * as G from '../game.js';
import { dice, seedOf } from './sim.js';
import * as OWN from './own.js';

export const FIVE = ['celestia', 'raven', 'sunshine', 'mercedes', 'diamond'], CREW = ['norris', 'irene', 'harvey'];
const O = R => ((R && R.own) || {}).program || null, rnd = (d, k) => dice(seedOf(((S && S.seed) || 1) + '|club|' + k + '|' + d))();
export const hasProgram = R => !!O(R);
// ---------------------------------------------------------------- tonight
// who's booked for night d. A few nights in ten it's nobody special
export function party(R, d) { const q = O(R), K = Object.keys(q.parties).filter(k => k !== 'usual'); if (rnd(d, 'any') < q.quiet) return 'usual'; const k = K[Math.floor(rnd(d, 'who') * K.length)], p = K[Math.floor(rnd(d - 1, 'who') * K.length)]; return k === p ? K[(K.indexOf(k) + 1) % K.length] : k; }
// the order Norris gets when nobody's told him: out of the bingo cage. The same all night
export function drawn(d) { const r = dice(seedOf(((S && S.seed) || 1) + '|cage|' + d)), p = FIVE.slice(); for (let i = 4; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; }
export const real = p => !!p && Array.isArray(p.order) && p.order.length === 5 && FIVE.every(n => p.order.includes(n));
const saved = (b, k) => (b && b.prog && real(b.prog[k]) ? b.prog[k] : null);
// what's on on night d (today, or the one that just ended)
export function on(R, b, d = S.day) { const p = saved(b, 'now'), f = (b && b.prog && b.prog.fog) || 'mid'; return { order: p ? p.order : drawn(d), fog: O(R).fog[f] ? f : 'mid', yours: !!p }; }
// before the doors open you're picking tonight's. After that, tomorrow's
export const late = R => G.hour() >= R.hours[0] || G.isNight();
export const forDay = R => S.day + (late(R) ? 1 : 0);
export function picked(R, b) { const p = late(R) && b.prog && b.prog.next !== undefined ? (b.prog.next === null ? null : saved(b, 'next')) : saved(b, 'now'), f = b.prog && ((late(R) && b.prog.fogNext) || b.prog.fog) || 'mid'; return { order: p && p.order, fog: f }; }
export function pick(R, b, order) {      // null = let Norris draw it
  if (order && !real({ order })) return false; const g = b.prog = b.prog || {}, v = order ? { order: order.slice() } : null; if (late(R)) g.next = v; else { if (v) g.now = v; else delete g.now; delete g.next; } return true;
}
export function setFog(R, b, f) { if (!O(R).fog[f]) return false; const g = b.prog = b.prog || {}; if (late(R)) g.fogNext = f; else { g.fog = f; delete g.fogNext; } return true; }
export function swap(R, b, i, j) { const o = (picked(R, b).order || drawn(forDay(R))).slice(); if (!(o[i] && o[j])) return false; [o[i], o[j]] = [o[j], o[i]]; return pick(R, b, o); }

// ---------------------------------------------------------------- how good a program is, for the people who are in
// Gary walks in on Celestia, Sunshine or Mercedes, and never on the first number
export const garyOn = order => order.map((n, i) => i).filter(i => i > 0 && ['celestia', 'sunshine', 'mercedes'].includes(order[i]));
const glad = m => .6 + .8 * m;                                   // half happy = an ordinary number
export function score(R, order, fog, who, mood = {}) {
  const q = O(R), P = q.parties[who], F = q.fog[fog], m = n => glad(mood[n] == null ? .5 : mood[n]), L = garyOn(order); let s = 0;
  order.forEach((n, i) => {
    const was = order[i - 1], h = P.here[i]; let a = m(n); if ((P.like || []).includes(n)) a *= q.like;
    if (was === 'sunshine') a *= q.warm; if (n === 'diamond') { a *= F.act; if (was === 'raven') a *= q.cape; }
    if (was === 'diamond' && n !== 'raven') a *= F.next; if (P.no_fog && (n === 'diamond' || (was === 'diamond' && n !== 'raven'))) a *= P.no_fog;
    s += a * h; if (n === 'celestia') s += q.drinks[i] * (P.thirsty || 1) * h; if (L.includes(i)) s += q.gary * (P.gary || 1) * m('gary') * h / L.length;
  }); if (order[4] === 'diamond' && fog !== 'lo') s -= q.lost * F.act * Math.max(.5, P.here[4]); return s;
}
export const ALL = (() => { const out = [], go = (a, left) => { if (!left.length) out.push(a); left.forEach((n, i) => go(a.concat(n), left.filter((x, j) => j !== i))); }; go([], FIVE); return out; })();
const means = new Map();
const mean = (R, who) => { const q = O(R), k = who + JSON.stringify([q.parties[who], q.like, q.warm, q.cape, q.drinks, q.gary, q.lost, q.fog]); if (!means.has(k)) means.set(k, ALL.reduce((a, o) => a + score(R, o, 'mid', who), 0) / ALL.length); return means.get(k); };
// next to a night with everything middling: { price: what each of them spends, draw: how many come, cost: the fog }
export function effect(R, b, d) {
  const q = O(R), p = on(R, b, d), w = party(R, d), M = (b && b.mood) || {}, crew = CREW.reduce((a, n) => a + (M[n] == null ? .5 : M[n]), 0) / 3;
  return { price: (1 + q.swing * (score(R, p.order, p.fog, w, M) / mean(R, w) - 1)) * q.fog[p.fog].air * (1 + q.crew * (crew - .5)), draw: q.parties[w].draw || 1, cost: q.fog[p.fog].cost };
}
// what went right and wrong, for the morning after: [key, the one it's about, the one before her]. The thing that mattered most comes first
export function notes(R, order, fog, who) {
  const q = O(R), P = q.parties[who], out = [], big = Math.max(...P.here); order.forEach((n, i) => {
    const was = order[i - 1], h = P.here[i] / big, fan = (P.like || []).includes(n); if (was === 'diamond' && n !== 'raven' && q.fog[fog].next < 1) out.push([(1 - q.fog[fog].next) * h * (fan ? 1.5 : 1), 'fogged', n]); if (was === 'diamond' && n === 'raven' && fog !== 'lo') out.push([.3 * h, 'cleared', n]);
    if (fan && h < .55) out.push([.7, i < 2 ? 'early' : 'gone', n]); else if (fan && h > .85) out.push([.5, 'liked', n]); if (n === 'celestia') out.push(q.drinks[i] ? [.35 * h * (P.thirsty || 1), 'drinks', n] : [.3 * (P.thirsty || 1), i ? 'washed' : 'dry', n]);
    if (n === 'diamond' && fog === 'lo') out.push([.5 * h, 'bare', n]); if (n === 'diamond' && was === 'raven') out.push([.2 * h, 'cape', n]); if (n === 'diamond' && i === 4 && fog !== 'lo') out.push([.55, 'lost', n]); if (was === 'sunshine') out.push([.2 * h, 'warm', n]);
  }); return out.sort((a, b) => b[0] - a[0]).map(x => x.slice(1)).filter((x, i, L) => L.findIndex(y => y[1] === x[1]) === i);
}

// ---------------------------------------------------------------- how they like it here
export const moodOf = (b, id) => { const m = b && b.mood && b.mood[id]; return m == null ? .5 : m; };
export const face = m => m >= .74 ? 5 : m >= .58 ? 4 : m >= .42 ? 3 : m >= .28 ? 2 : 1;
// where it's heading, on this pay
export function heading(R, b, w) { const [lo, hi] = OWN.payRange(R, w.id, w.job), q = O(R).mood, f = (b.prog && b.prog.fog) || 'mid'; return Math.max(0, Math.min(1, q.least + (q.most - q.least) * Math.max(0, Math.min(1, (w.pay - lo) / (hi - lo))) + ((b.nice || {})[w.id] || 0) + (w.id === 'diamond' ? O(R).fog[f].mood : 0))); }
const move = (b, id, n) => { b.mood = b.mood || {}; b.mood[id] = Math.round(Math.max(0, Math.min(1, moodOf(b, id) + n)) * 1000) / 1000; };
// a new day d: last night's over, tomorrow's program is today's, and now and then somebody wants a word
export function morning(R, b, d) {
  const p = on(R, b, d - 1); b.last = { day: d - 1, order: p.order, fog: p.fog, who: party(R, d - 1) }; for (const w of b.staff) move(b, w.id, (heading(R, b, w) - moodOf(b, w.id)) * O(R).mood.speed);
  const g = b.prog; if (g) { if (g.next !== undefined) { if (g.next) g.now = g.next; else delete g.now; delete g.next; } if (g.fogNext) { g.fog = g.fogNext; delete g.fogNext; } }
  const A = R.own.asks; if (!A || b.ask || !b.staff.length) return; const first = (b.asked || []).length ? A.every : A.first; if (d - (b.askDay || b.day || 0) < first + Math.floor(rnd(d, 'wait') * 3)) return;
  const may = A.list.slice(), left = may.filter(q => !(b.asked || []).includes(q.id)), L = left.length ? left : may, not = (b.asked || []).length ? A.list.find(q => q.id === b.asked[b.asked.length - 1]) : null, C = L.filter(q => !not || q.who !== not.who), F = C.length ? C : L; if (!left.length) b.asked = []; b.ask = { id: F[Math.floor(rnd(d, 'ask') * F.length)].id, day: d };
}
export const askRule = (R, id) => ((R.own.asks || {}).list || []).find(q => q.id === id) || null;
export function answer(R, b, yes) {
  const q = b.ask && askRule(R, b.ask.id); if (!q) return false; const cost = yes ? q.cost || 0 : 0; if (cost > 0 && S.cash < cost) return false; if (cost) { G.addCash(-cost); b.spent = (b.spent || 0) + cost; }
  if (yes) for (const id of q.all ? FIVE.concat('gary') : [q.who]) { b.nice = b.nice || {}; b.nice[id] = Math.round(Math.min(R.own.asks.nice_most, (b.nice[id] || 0) + R.own.asks.nice) * 1000) / 1000; move(b, id, R.own.asks.yes); } else move(b, q.who, -(q.no == null ? R.own.asks.no : q.no));
  b.said = { id: q.id, yes: !!yes, day: S.day }; b.asked = (b.asked || []).concat(q.id).slice(-40); b.askDay = S.day; delete b.ask; return true;
}
// what they ask for, word for word from club_lines.txt: "WHO: ask | yes > what happens | no > what happens"
export function readAsks(txt, R) {
  const L = []; let sec = ''; for (const raw of String(txt || '').split(/\r?\n/)) { const l = raw.trim(); if (l.startsWith('## ')) { sec = l.slice(3); continue; } if (sec !== 'DEMANDS' || !l) continue; const m = /^(\* )?([A-Z]+): (.+)$/.exec(l.replace(/ \(o\*?\)$/, '')); if (!m) continue; const [ask, ...o] = m[3].split(' | '); L.push({ who: m[2].toLowerCase(), star: !!m[1], ask, opts: o.map(x => x.split(' > ')) }); }
  const out = {}; for (const q of (R.own.asks || {}).list || []) { const l = L.find(x => x.who === q.who && x.ask.startsWith(q.says)); if (l) out[q.id] = l; } return out;
}
// what they said when they were asked to work here
export function readHires(txt) { const out = {}; for (const m of String(txt || '').matchAll(/^HIRE ([A-Z]+): (.+?)(?: \(o\*?\))?\r?$/gm)) out[m[1].toLowerCase()] = m[2]; return out; }
// for the picture: the same program the money goes by
export function today(R, b, d = S.day) { const p = on(R, b, d), L = garyOn(p.order); return { order: p.order, fog: p.fog, gary: L[Math.floor(rnd(d, 'gary') * L.length)] }; }
