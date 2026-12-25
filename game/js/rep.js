// The Rap Sheet: one score, -100 (slumlord) to +100 (saint), and the marks that built it.
// Both ends are playable. A saint gets steady, fussy tenants and lower rent; a slumlord gets cash,
// tougher tenants who expect nothing, and a town that talks about it.
import { S } from './game.js';

export const MARKS = {
  fast: { name: 'Fixes Fast', good: true },
  fair: { name: 'Fair', good: true },
  kind: { name: 'Kind', good: true },
  gouger: { name: 'Gouger', good: false },
  ignores: { name: 'Ignores Problems', good: false },
  liar: { name: 'Liar', good: false }
};
export function rep() {
  if (!S.rep) S.rep = { score: 0, marks: {}, log: [] };
  return S.rep;
}
export const score = () => rep().score;
// a change: n points, maybe a mark, and a line for the sheet
export function add(n, mark, text) {
  const r = rep();
  const before = r.score;
  r.score = Math.max(-100, Math.min(100, Math.round((r.score + n) * 10) / 10));
  if (mark) r.marks[mark] = (r.marks[mark] || 0) + 1;
  if (text) { r.log.push([S.day, text, n]); if (r.log.length > 14) r.log.splice(0, r.log.length - 14); }
  const t0 = titleOf(before), t1 = titleOf(r.score);
  if (t0 !== t1) { r.news = r.news || []; r.news.push({ day: S.day, from: t0, to: t1 }); if (r.news.length > 4) r.news.shift(); }
  return r.score;
}
export function titleOf(s) {
  if (s <= -60) return 'Slumlord';
  if (s <= -20) return 'Shady';
  if (s < 20) return 'Landlord';
  if (s < 60) return 'Decent Sort';
  return 'Saint';
}
export const title = () => titleOf(score());
// the marks that show on the sheet, biggest first
export function topMarks(n = 6) {
  const m = rep().marks;
  return Object.keys(m).filter(k => m[k] > 0).sort((a, b) => m[b] - m[a]).slice(0, n).map(k => ({ k, n: m[k], name: MARKS[k] ? MARKS[k].name : k, good: MARKS[k] ? MARKS[k].good : true }));
}
// who applies: households that like a fair landlord come to saints, the ones who like it strict come to slumlords
export function likesWeight(likes) {
  const s = score();
  if (likes === 'fair') return s >= 20 ? 3 : s <= -40 ? 0.15 : s <= -20 ? 0.5 : 1;
  if (likes === 'strict') return s <= -20 ? 3 : s >= 40 ? 0.25 : s >= 20 ? 0.6 : 1;
  return 1;
}
// how forgiving tenants are: the ones who expect a strict landlord don't sulk about it
export function patience(likes) {
  const s = score();
  if (likes === 'strict') return s <= -20 ? 0.5 : 1;
  if (likes === 'fair') return s <= -20 ? 1.4 : 1;
  return 1;
}
// a headline for the paper when the title changes
export function headline() {
  const r = rep(); const n = (r.news || []).find(x => x.day === S.day - 1 || x.day === S.day);
  if (!n) return null;
  const up = ['Slumlord', 'Shady', 'Landlord', 'Decent Sort', 'Saint'].indexOf(n.to) > ['Slumlord', 'Shady', 'Landlord', 'Decent Sort', 'Saint'].indexOf(n.from);
  const H = {
    Saint: "LOCAL LANDLORD 'ACTUALLY NICE'; NEIGHBORS DEMAND PROOF",
    'Decent Sort': "LANDLORD FIXES THINGS, RETURNS CALLS; EXPERTS 'BAFFLED'",
    Landlord: up ? 'LANDLORD NO LONGER WORST ON STREET, SAYS STREET' : "LANDLORD'S HALO 'SLIPPING,' SAY TENANTS",
    Shady: "TENANTS TRADE TIPS ON 'HOW TO REACH YOUR LANDLORD' (YOU CAN'T)",
    Slumlord: "IT'S OFFICIAL: MIDTOWN HAS A SLUMLORD; SLUMLORD 'FINE WITH IT'"
  };
  return H[n.to];
}
