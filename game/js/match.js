// Matchmaking: set two of your tenants up on a date (Marnie 2026-12-24; Patty's numbers, notes/dating; data/match.json).
// From a tenant's card or page you pick somebody who fits, hear what each says about the other, and pick whose house. Go and watch
// (you can help twice with what's in the room) or hear about it by text that night. How it ends is only ever: how the two get along + a habit
// they share or can't stand + the house + your help + the one thing that happens that night. Nobody's told the odds.
// Two who are seeing each other ask to move in together two weeks later. They share the one lease and keep everything else of their own.
//
// Saved in S.mm (made the first time it's needed, so an old save just hasn't got one):
//   last: day of the last date    know: day of the last "do you know anybody?"
//   date: { a, b, host, guest, lot, la, lb, day, seed, ev, meds: [{k, v}], step, watch }     la, lb: where each lived when it was set up
//   pairs: { 'a|b': { st: nothing|friends|enemies|seeing|couple|split, day, n: dates so far, asked, breakDay, fixN } }
// The two in a date carry p.scene, and the house has a quiet talk going (H.talk), so no home bit, little scene or story step starts there.
import { D, S } from './game.js';
import * as G from './game.js';
import * as N from './newcomers.js';
import * as F from './folk.js';
import * as FX from './fix/fixup.js';
import * as SQ from './fix/squat.js';
import * as LV from './levels.js';
import * as PETS from './pets.js';
import * as WR from './world/run.js';
import { atWork, nightState } from './biz/own.js';
import { SP, drawFx, kitSize } from './sprites.js';
import * as FU from './furnish.js';
import * as ME from './me.js';
import * as uk from './uikit.js';

export let T = null;                                 // data/match.json
const TAG = { matchmaking: true };                   // p.scene of the two of them
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o && o[k] != null ? o[k] : '');
const word = (k, n) => { const w = T.words[k]; if (!w || !w.v.length) return ''; return w.v[Math.abs(Math.floor(n || 0)) % w.v.length]; };
// one couple's story: the couch and the lamp only get the blame twice, in everything they ever send or make the paper with (P.cl counts)
const BLAME = /couch|lamp/i;
const tale = (P, k, n, not) => { const v = T.words[k].v; let i = Math.abs(Math.floor(n || 0)) % v.length; for (let j = 0; j < v.length && (v[i] === not || (BLAME.test(v[i]) && (P.cl || 0) >= 2)); j++) i = (i + 1) % v.length; if (BLAME.test(v[i])) P.cl = (P.cl || 0) + 1; return v[i]; };
// what they say out loud. Nobody written by hand gets a brother or an aunt nobody gave them: ids = who says each half
const KIN = /\b(sister|brother|cousin|mom|aunt|uncle)\b/i, YOURS = /\byour (sister|brother|cousin|mom|aunt|uncle)\b/i;
export const written = id => !!T.five[id] || F.PM.PM.named.some(h => h.id === id || (h.people.length > 1 && String(id).startsWith(h.id + '_')));
const kinOk = (v, ids) => [].concat(v).every((t, i) => !KIN.test(t) || !written(YOURS.test(t) ? ids[1 - i] : ids[i]));
// the next version nobody's said tonight, and that these two haven't had before while there's another one
function fresh(M, k, n, ids) {
  const v = T.words[k].v, d = M.d, m = mm(), pk = key(d.a, d.b), had = ((m.said = m.said || {})[pk] = m.said[pk] || {}), now = (d.used = d.used || {})[k] = d.used[k] || [], L = v.map((_, i) => (i + Math.abs(Math.floor(n))) % v.length).filter(i => kinOk(v[i], ids));
  if (!L.length) return v[0]; let h = had[k] = had[k] || []; if (L.every(i => h.includes(i) || now.includes(i))) h = had[k] = now.slice();
  let i = L.find(x => !h.includes(x) && !now.includes(x)); if (i == null) i = L.find(x => !now.includes(x)); if (i == null) i = L[0];
  now.push(i); if (!h.includes(i)) h.push(i); return v[i];
}
const W = (k, o) => fill(word(k), o);
const nm = id => (G.cast(id) || {}).name || id;
const addr = lot => (G.lot(lot) || {}).address || '';
const rnd = n => { let t = (n + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = () => T.rules;
const mm = () => { if (!S.mm) S.mm = {}; const m = S.mm; if (!m.pairs) m.pairs = {}; if (m.last == null) m.last = -99; if (m.know == null) m.know = -99; return m; };
const peek = () => (S && S.mm) || { pairs: {} };
export const key = (a, b) => [a, b].sort().join('|');
export const pairOf = (a, b) => (peek().pairs || {})[key(a, b)] || null;
const pairsOf = id => Object.entries(peek().pairs || {}).filter(([k]) => k.split('|').includes(id)).map(([k, v]) => ({ k, v, o: k.split('|').find(x => x !== id) }));

export async function init() { const r = await fetch('data/match.json'); if (!r.ok) throw new Error('data/match.json ' + r.status); T = await r.json(); }

// ---------------------------------------------------------------- who
const person = id => { const st = S.tenants[id], h = st && st.hh && N.hhDef(st.hh); return h ? (h.people || []).find(p => p.id === id) || null : null; };
const packOf = id => ((T.five[id] || {}).pack) || (F.person(id) || person(id) || {}).pack || null;
export const ageOf = id => (T.five[id] || {}).age || (F.person(id) || person(id) || {}).age || 0;
const quirksOf = id => ((F.person(id) || person(id) || {}).quirks || []).map(q => q.id || q);
export const groupOf = id => { const p = packOf(id); return p ? Object.keys(T.groups).find(g => T.groups[g].includes(p)) || null : null; };
// nobody who could be taken for one of the real people: their names, or the same head on the same shoulders
const HEAD = ['body', 'skin', 'hair', 'hair_color', 'beard', 'glasses', 'hat'];
let realHeads = null;
function looksReal(p) {
  const w = String(p.name || '').toLowerCase().split(/\s+/)[0], l = String(p.last || p.full || '').toLowerCase().split(/\s+/).pop();
  if (T.real_names.includes(w) || T.real_last.includes(l)) return true;
  if (!realHeads) { realHeads = []; const Ls = F.PM.PM.legends || {}; for (const k in Ls) if (F.isProtected('lg_' + k) || F.dressed('lg_' + k)) for (const q of Ls[k].people || []) if (q.look) realHeads.push(JSON.stringify(HEAD.map(x => q.look[x]))); }
  return !!p.look && realHeads.includes(JSON.stringify(HEAD.map(x => p.look[x])));
}
// the BrAss pHole's stage: its five dancers by name, and anybody of yours who works on it
const onStage = id => { const n = nm(id).toLowerCase().split(' ')[0]; return T.stage.includes(id) || T.stage.includes(n) || ((((S.biz || {}).club || {}).staff) || []).some(q => q.id === id && q.job === 'dancer'); };
// could this person ever be set up? (who they are; nothing about today)
export function maySee(id) {
  const st = S.tenants[id], td = G.tdef(id); if (!st || !td || !td.newcomer || /^lg_/.test(id) || T.out.includes(id)) return false;
  if (G.realOf(id) || F.isProtected(id) || F.isMinor(id) || F.isClean(id) || F.dressed(id)) return false;
  const h = N.hhDef(st.hh), p = person(id); if (!h || !p || h.legend || h.kids || h.clean || (h.people || []).length !== 1 || p.minor) return false;
  return ageOf(id) >= R().age_from && !looksReal(p) && !onStage(id);
}
// and today: at home alone in a house of yours, two hearts, staying, not spoken for
export function free(id) {
  const st = S.tenants[id]; if (!maySee(id) || !st.house || !G.owned(st.house) || (G.lot(st.house) || {}).kind === 'shop') return false;
  const info = S.hh[st.hh]; if (!info || info.leaving || info.ending || st.leaving || G.hearts(id) < R().hearts) return false;
  if (G.tenantsIn(st.house).length !== 1 || SQ.at(st.house) || F.cleanLot(st.house)) return false;
  return !pairsOf(id).some(x => x.v.st === 'seeing' || x.v.st === 'couple');
}
const suits = (a, b) => { const x = ageOf(a), y = ageOf(b); return Math.abs(x - y) <= R().age_apart || (x > R().both_over && y > R().both_over); };
export function fits(a, b) {
  if (a === b || !free(a) || !free(b) || S.tenants[a].house === S.tenants[b].house || !suits(a, b)) return false;
  const p = pairOf(a, b); if (!p) return true;
  return p.st === 'friends' && (p.n || 1) < R().tries && S.day - p.day >= R().again_days;
}
export const others = a => Object.keys(S.tenants).filter(b => fits(a, b));
const ready = () => !!T && LV.level() >= R().level && !G.SHOW.on;
export const daysLeft = () => Math.max(0, R().every - (S.day - (peek().last == null ? -99 : peek().last)));
export const open = () => ready() && !peek().date && daysLeft() === 0;
export const canSet = a => { try { return open() && free(a) && others(a).length > 0; } catch (e) { console.warn('match', e); return false; } };
// the button: 'go', a gray one with why ('tonight', 'wait'), or null (nobody fits, or not Level 5 yet). Whoever was on the last date keeps the gray one too
export function button(a) {
  try { if (!ready() || !free(a)) return null; if (canSet(a)) return 'go'; const d = peek().date; if (!d && !daysLeft()) return null;
    if (!others(a).length && !(d && (d.a === a || d.b === a)) && !pairsOf(a).some(x => x.v.day === peek().last)) return null; return d ? 'tonight' : 'wait'; } catch (e) { console.warn('match', e); return null; }
}
const busyNow = id => atWork(id) ? 'work' : ['over', 'asleep'].includes(nightState(id)) ? 'asleep' : null;

// ---------------------------------------------------------------- how it goes
const inList = (L, a, b) => L.includes(a + '-' + b) || L.includes(b + '-' + a);
export function together(a, b) {                     // -1 .. +2
  const p = packOf(a), q = packOf(b), g = groupOf(a), h = groupOf(b); if (!g || !h) return 0;
  if (inList(T.spark, p, q)) return 2; if (inList(T.rub, p, q)) return -1;
  return T.table[g][Object.keys(T.groups).indexOf(h)];
}
export function habit(a, b) {                        // {v, k}: something they share, or one that bugs the other
  const x = quirksOf(a), y = quirksOf(b);
  for (const q of x) for (const z of y) if (inList(T.clash, q, z)) return { v: -1, k: 'clash' };
  for (const g in T.common) if (x.some(q => T.common[g].includes(q)) && y.some(q => T.common[g].includes(q))) return { v: 1, k: 'common_' + g };
  return { v: 0, k: null };
}
export function place(lot) { const c = G.condition(lot); return G.problemsAt(lot).some(p => p.stage >= 3) || c < R().rundown ? -1 : c >= R().nice ? 1 : 0; }
export function helped(k, a, b) { const L = T.likes[k], n = [a, b].filter(id => L.includes(groupOf(id))).length; return n - 1; }
export function night(seed) {                        // the one thing that happens
  const L = Object.entries(T.nights), all = L.reduce((s, x) => s + x[1][1], 0); let r = rnd(seed) * all;
  for (const [k, [v, w]] of L) { r -= w; if (r < 0) return { k, v }; } return { k: 'knock', v: 0 };
}
export function result(d) {
  const g = d.meds.map(m => m.v), n = together(d.a, d.b) + habit(d.a, d.b).v + place(d.lot) + Math.min(1, g.filter(v => v > 0).length) - g.filter(v => v < 0).length + d.ev.v, L = T.ladder;
  return n <= L.enemies ? 'enemies' : n >= L.seeing ? 'seeing' : n >= L.friends ? 'friends' : 'nothing';
}

// ---------------------------------------------------------------- setting one up, and what comes of it
export const dateNow = () => peek().date || null;
export const watching = lot => { const d = dateNow(); return !!(d && d.watch && (!lot || d.lot === lot)); };
export const inDate = id => { const d = dateNow(); return !!(d && d.watch && (d.a === id || d.b === id)); };
// still two people living where they lived, in houses of yours, nobody else moved in on them
export function holds(d = dateNow()) {
  if (!d) return false;
  for (const [id, lot] of [[d.a, d.la], [d.b, d.lb]]) { const st = S.tenants[id]; if (!st || st.house !== lot || !G.owned(lot) || !S.hh[st.hh] || G.tenantsIn(lot).length !== 1 || SQ.at(lot)) return false; }
  return true;
}
export function setUp(a, b, lot, watch, seed) {
  if (!open() || !fits(a, b)) return null;
  const cost = R().energy + (watch ? R().watch : 0); if (S.energy < cost) return null;
  if (watch && (busyNow(a) || busyNow(b))) return null;
  const host = S.tenants[a].house === lot ? a : S.tenants[b].house === lot ? b : null; if (!host || (watch && seatsIn(host, host === a ? b : a) === 'stand')) return null;
  const m = mm(); seed = seed == null ? Math.floor(Math.random() * 1e9) : seed;
  m.date = { a, b, host, guest: host === a ? b : a, lot, la: S.tenants[a].house, lb: S.tenants[b].house, day: S.day, cost, seed, ev: night(seed), meds: [], step: 0, watch: !!watch, late: S.energy <= cost ? 1 : 0 };
  m.last = S.day; G.spendEnergy(cost); G.did('set_up', { who: a, other: b, house: lot }); G.save(); G.emit('change'); return m.date;
}
function points(id, n) { const st = S.tenants[id]; if (!st) return; if (n < 0) { const lo = Math.min(st.pts || 0, R().floor_pts); st.pts = Math.max(lo, (st.pts || 0) + n); } else G.addPts(id, n); }
// what came of it goes on the books, once. tell: they text you (you weren't there)
export function finish(tell) {
  const m = mm(), d = m.date; if (!d) return null; m.date = null;
  if (!holds(d)) { m.date = d; callOff(); return null; }
  const r = result(d), k = key(d.a, d.b), was = m.pairs[k] || {};
  const P = m.pairs[k] = { st: r, day: S.day, n: (was.n || 0) + 1, cl: was.cl || 0 };
  if (r === 'enemies') { points(d.a, R().bad_pts); points(d.b, R().bad_pts); }
  G.remember('date', { who: d.a, other: d.b, house: d.lot, how: r });
  if (tell) { let one = null; for (const [i, id] of [d.a, d.b].entries()) { one = tale(P, 't_' + r, d.seed + i, one); text(id, 'mmtold', fill(one, { name: nm(id === d.a ? d.b : d.a) }), [], 'evening'); } }
  G.save(); G.emit('change'); return r;
}
// it never happened (a house sold, somebody gone, a squatter): the energy comes back, and you can set somebody else up
export function callOff() { const m = mm(), d = m.date; if (!d) return; m.date = null; m.last = S.day - R().every; if (d.day === S.day && d.cost) G.spendEnergy(-d.cost); G.save(); G.emit('change'); }
G.on(w => { if (w === 'change' && T && S && S.mm && S.mm.date && !holds()) callOff(); });
const text = (who, kind, line, replies, at) => G.dynText(who, kind, [line], replies || [], at || 'morning');

// ---------------------------------------------------------------- living together
export const mateOf = id => { const x = pairsOf(id).find(q => q.v.st === 'couple'); return x ? x.o : null; };
const nameBoth = k => { const [a, b] = k.split('|'); return { a: nm(a), b: nm(b) }; };
// one moves in with the other: both keep their own household, pets, rent owed and everything else; the lease is the one that was there
export function moveIn(k, to, news) {
  const m = mm(), P = m.pairs[k]; if (!P || P.st !== 'seeing') return false;
  const [a, b] = k.split('|'), stay = S.tenants[a].house === to ? a : S.tenants[b].house === to ? b : null; if (!stay || !together2(a, b)) return false;
  const go = stay === a ? b : a, hs = S.tenants[stay].hh, hg = S.tenants[go].hh, I = S.hh[hs], J = S.hh[hg], from = S.tenants[go].house, all = I.rent + R().couple_rent;
  I.rent = Math.ceil(all / 2); I.mate = hg;
  S.hh[hg] = Object.assign({}, J, { lot: to, rent: all - I.rent, until: I.until, rentDay: I.rentDay, level: I.level, weeks: I.weeks, asked: I.asked, renew: I.renew, with: hs });
  S.tenants[go].house = to; N.register();
  for (const id of [a, b]) { FX.rentK(id); points(id, R().couple_pts); }
  const r1 = rnd(S.day * 131 + S.seed % 9973 + k.length), r2 = rnd(S.day * 7 + k.length * 31 + S.seed % 7919);
  m.pairs[k] = { st: 'couple', day: S.day, n: P.n, cl: P.cl || 0, home: to, fixN: 0, breakDay: r1 < R().split_share ? S.day + R().split_from + Math.floor(r2 * R().split_over) : 0, go };
  if (S.tst) (S.tst.friends = S.tst.friends || []).push({ from: go, name: nm(go), id: 'match', hid: null, lot: from, rent: N.asking(from, 'fair'), day: S.day, soon: 1 });   // somebody they know asks for the house in the morning (wants.js)
  G.did('moved_in_together', { who: go, other: stay, house: to }); m.told = { k, day: S.day };
  G.save(); G.emit('change'); return true;
}
const together2 = (a, b) => [a, b].every(id => { const st = S.tenants[id]; return st && st.house && G.owned(st.house) && S.hh[st.hh] && !st.leaving && !G.NOTICE.on(id) && !S.hh[st.hh].leaving && G.tenantsIn(st.house).length === 1 && !SQ.at(st.house); });
// they've split up and one of them takes another house of yours
export function moveApart(k, lot) {
  const m = mm(), P = m.pairs[k]; if (!P || P.st !== 'couple' || !N.isEmpty(lot) || SQ.at(lot)) return false;
  const go = P.go, stay = k.split('|').find(x => x !== go), hg = S.tenants[go].hh, hs = S.tenants[stay].hh, J = S.hh[hg], I = S.hh[hs]; if (!J || !I) return false;
  I.rent = Math.max(60, I.rent + J.rent - R().couple_rent); delete I.mate; delete I.with;
  const w = 8, info = Object.assign({}, J, { lot, rent: N.asking(lot, 'fair'), day: S.day, until: S.day + w * 7, weeks: w, level: 'fair', rentDay: N.quietDay(), asked: 0, renew: false }); delete info.with; delete info.mate;
  S.hh[hg] = info; S.tenants[go].house = lot; N.unlist(lot); N.register(); for (const id of [go, stay]) FX.rentK(id);
  const Q = m.pairs[k] = { st: 'split', day: S.day, n: P.n, cl: P.cl || 0 }; G.did('split_up', { who: go, other: stay, house: lot });
  (m.news = m.news || []).push({ t: 'rent', text: fill(tale(Q, 'news_split', S.day), { a: nm(go), b: nm(stay), address: addr(lot) }) });
  G.save(); G.emit('change'); return true;
}
// newcomers.js asks these. A lease shared: the one who moved in goes by the other one's
const linked = hid => { const I = S.hh[hid], o = I && (I.with || I.mate), J = o && S.hh[o]; return J && J.lot === I.lot ? o : null; };
export function follows(hid) { const I = S.hh[hid]; if (!I || !I.with) return false; if (!linked(hid)) { delete I.with; return false; } const J = S.hh[I.with]; I.until = J.until; I.weeks = J.weeks; I.rentDay = J.rentDay; I.asked = J.asked; return true; }
// the household hid is moving out: the other one goes too (one cleaning bill, one line in the news). Hands back their names
export function leaves(hid) {
  const o = linked(hid); if (!o) return [];
  const h = N.hhDef(o), ids = h ? h.people.map(p => p.id) : []; delete S.hh[hid].with; delete S.hh[hid].mate;
  for (const id of ids) if (S.tenants[id]) { S.tenants[id].house = null; S.tenants[id].left = S.day; S.tenants[id].due = 0; }
  S.hhGone[o] = S.day; delete S.hh[o]; if (h) F.movedOut(h);
  return ids;
}

// ---------------------------------------------------------------- the day (game.js DATE)
G.DATE.on = lot => { try { return !!T && watching(lot); } catch (e) { return false; } };
G.DATE.person = id => { try { return !!T && inDate(id); } catch (e) { return false; } };
G.DATE.couple = id => { try { return !!T && !!mateOf(id); } catch (e) { return false; } };
G.DATE.follows = hid => { try { return !!T && follows(hid); } catch (e) { return false; } };
G.DATE.leaves = hid => { try { return T ? leaves(hid) : []; } catch (e) { console.warn('match', e); return []; } };
G.DATE.before = () => { if (T && peek().date) try { finish(true); } catch (e) { console.error('match', e); mm().date = null; } };
G.DATE.reply = fx => {
  if (!T || !fx) return; const P = mm().pairs[fx.k]; if (!P) return;
  if (fx.do === 'in') moveIn(fx.k, fx.to); else if (fx.do === 'wait') P.asked = S.day; else if (fx.do === 'apart') moveApart(fx.k, fx.to); else if (fx.do === 'stay') P.asked = S.day;
};
G.DATE.morning = (d, news) => {
  if (!T || !S.mm) { if (T) maybeKnow(d); return; }
  const m = mm();
  for (const x of m.news || []) news.push(x); m.news = []; for (const k in m.said || {}) if (!m.pairs[k]) delete m.said[k];
  if (m.told) { const t = m.told; m.told = null; if ((m.pairs[t.k] || {}).st === 'couple') news.push({ t: 'good', text: fill(tale(m.pairs[t.k], 'news_in', d), Object.assign(nameBoth(t.k), { address: addr(m.pairs[t.k].home) })) }); }
  for (const k of Object.keys(m.pairs)) {
    const P = m.pairs[k], [a, b] = k.split('|'), sa = S.tenants[a], sb = S.tenants[b];
    if (!sa || !sb || !sa.house || !sb.house || !G.owned(sa.house) || !G.owned(sb.house) || (P.st === 'couple' && sa.house !== sb.house)) { delete m.pairs[k]; continue; }   // one of them's gone
    if (G.NOTICE.on(a) || G.NOTICE.on(b)) continue;                            // nobody plans anything while there's a notice on the door
    if (P.st === 'seeing' && d - P.day >= R().move_after && (P.asked == null || d - P.asked >= R().ask_again) && together2(a, b) && !waiting(a, b)) askIn(k, P, d);
    if (P.st === 'couple') { chores(k, P, news); if (P.breakDay && d >= P.breakDay && (P.asked == null || d - P.asked >= 7) && !waiting(a, b)) askOut(k, P, d); }
  }
  maybeKnow(d);
};
const waiting = (...ids) => ids.some(id => (S.msgs.pending[id] || []).some(e => /^dyn_mm/.test(e)) || S.msgs.queue.some(q => /^dyn_mm/.test(q.id) && (S.msgs.dyn[q.id] || {}).from === id));
export function askIn(k, P, d) {
  const [a, b] = k.split('|'); let who = rnd(d + k.length) < .5 ? a : b, o = who === a ? b : a; const homes = [who, o].filter(id => bedsIn(S.tenants[id].house, [a, b]) >= 2);
  if (!homes.length) { P.asked = d - R().ask_again + 7; return; }   // neither house has a bed for each of them, or room for a double: they think about it another week
  P.asked = d; let n = P.asks = (P.asks == null ? Math.floor(rnd(d) * 99) : P.asks + 1);
  if (homes.length === 1) { o = homes[0]; who = o === a ? b : a; if (n % T.words.ask_in_one.v.length === 0 && packOf(who) === 'plantparent') n = P.asks = n + 1; }   // only one house will do: the one who'd be moving asks (and a plant parent doesn't get the line about plants)
  const yes = id => ({ label: W('yes_at', { address: addr(S.tenants[id].house) }), effects: { mm: { do: 'in', k, to: S.tenants[id].house } }, then: [tale(P, 'ask_in_yes', n)] });
  text(who, 'mmask', fill(tale(P, homes.length > 1 ? 'ask_in' : 'ask_in_one', n), { name: nm(o), address: addr(S.tenants[homes[0]].house) }), [...homes.map(yes), { label: W('not_yet'), effects: { mm: { do: 'wait', k } }, then: [tale(P, 'ask_in_no', n)] }], 'midday');
}
function askOut(k, P, d) {
  const L = S.owned.filter(id => N.isEmpty(id) && !SQ.at(id)).slice(0, 2); if (!L.length) return;   // they stay put until there's somewhere to go
  const o = k.split('|').find(x => x !== P.go); P.asked = d; const n = P.asks = (P.asks == null ? Math.floor(rnd(d) * 99) : P.asks + 1);
  text(P.go, 'mmout', fill(tale(P, 'leave_ask', n), { name: nm(o) }), L.map(id => ({ label: W('give', { address: addr(id) }), effects: { mm: { do: 'apart', k, to: id } }, then: [tale(P, 'leave_yes', n)] })).concat([{ label: W('not_now'), effects: { mm: { do: 'stay', k } }, then: [tale(P, 'leave_no', n)] }]), 'midday');
}
// a couple sorts out every other small problem on their own
function chores(k, P, news) {
  for (const p of G.problemsAt(P.home)) { if (p.mmSeen) continue; p.mmSeen = 1; if (p.stage > 1 || p.fixAt || P.fixN++ % 2) continue;
    const t = T.named[p.type] || D.game.problems[p.type].title.toLowerCase(); FX.cardFixed(p, false); G.solved(p); news.push({ t: 'fix', text: fill(tale(P, 'news_fix', P.fixN + (S.day >> 1)), Object.assign(nameBoth(k), { problem: t, address: addr(P.home) })) }); }
}
function maybeKnow(d) {
  if (!open() || d - (peek().know == null ? -99 : peek().know) < R().ask_every || rnd(d * 17 + (S.seed || 0) % 9973) > R().ask_chance) return;
  const L = Object.keys(S.tenants).filter(id => free(id) && others(id).length); if (!L.length) return;
  const m = mm(); m.know = d; m.knew = (m.knew == null ? Math.floor(rnd(d + 5) * 99) : m.knew + 1); text(L[Math.floor(rnd(d) * L.length)], 'mmknow', word('know', m.knew), [], 'afternoon');
}

// ================================================================ the date itself, in the house
// H.mm = { d, h, g, script, wait, until, ... }. A script (a generator) says what they do next; it yields seconds, or a test with a time limit,
// so whatever goes wrong it always gets to the end. Picked up: it waits until they're back down.
const settled = p => p.state === 'act' && !p.path.length;
const held = p => p.state === 'held' || p.state === 'fall' || p.state === 'land';
const COUCH = /couch/;
function begin(H) {
  const d = dateNow(); if (!d || !d.watch || d.lot !== H.lotId || H.home || H.mm) return;
  if (!holds(d)) { callOff(); return; }
  if (S.day !== d.day) return;
  WR.reset(H); H.wrVisit = { t: H.t, why: 'a date' };   // no little scene sets its things out in here tonight
  const f = H.plan.front[0], out = [f.x, H.bottom + 15], M = H.mm = { d, t: 0, wait: 0, looks: {}, seat: {}, drips: [], splash: [], dark: 0, fade: 0, n: 0 };
  let h = H.people.find(p => p.id === d.host); if (!h) { h = H.makePerson(d.host, ...H.clampIn(f.x, H.bottom - 12)); H.people.push(h); }
  const g = H.makePerson(d.guest, ...out); H.people = H.people.filter(p => p.id !== d.guest); H.people.push(g);
  M.h = h; M.g = g;
  for (const p of [h, g]) { p.scene = TAG; p.timer = 1e9; p.after = null; p.bubbles = []; p.bubble = null; p.wet = 0; p.anim = null; p.bit = null; p.path = []; p.state = 'act'; p.leaving = false; p.angry = 0; }
  if (['bed', 'shower', 'toilet'].includes(H.useOf(h)) || !H.grid.free(h.x, h.y)) { h.spot = null; }
  seats(H, M);
  H.talk = M.talk = { lines: [], i: 0, wait: 1e9, date: true };
  if (d.step >= 2) for (const p of [h, g]) sitNow(H, M, p);
  M.script = script(H, M);
  uk.SND.need && uk.SND.need(['radio_loop', 'slow_song_loop', 'knock', 'drip_1', 'cheer_small_B', 'chair_creak', 'door_open_B']);
}
// where they sit. The guest on the couch and the other one in an easy chair pulled up a way off; no floor for the chair and they take
// an end of the couch each; no couch that seats two and they pull up two kitchen chairs. M.mode: chair, ends, chairs (or stand)
const EASY = { k: 'recliner', m: 'plaid', c: 'corduroy tan', w: 19, h: 19, dx: 9, dy: 17, sort: 11, half: 10 }, WOOD = { k: 'recliner', m: 'mmwood', c: '', w: 20, h: 19, dx: 10, dy: 17, sort: 11, half: 10 };   // the kitchen chair's drawn from T.chair
function seats(H, M) {
  const solid = H.plan.items.filter(i => i.layer === 'solid' && !i.on), use = [...new Set(H.spots.filter(s => s.use === 'couch' && !s.bitOnly && s.item).map(s => s.item))];
  const free = it => { let n = 0; for (let x = it.x - 50; x < it.x + it.w + 50; x += 4) for (let y = it.y; y < it.y + 40; y += 4) if (H.grid.free(x, y)) n++; return n; };
  const L = use.filter(it => COUCH.test(it.k || '') && it.w >= 26 && !(it.home && (it.home.turn || 'front') !== 'front')).map(it => [it, free(it)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const add = (id, room, x, y, item, more) => { H.spots = H.spots.filter(s => s.id !== id); const s = Object.assign({ id, use: 'couch', act: 'sit', x, y, room, item, bitOnly: true }, more || {}); H.spots.push(s); return s; };
  const fits = (K, r, x, y) => { const L = x - K.dx, U = y - K.dy; return L - 1 > r.x && L + K.w + 1 < r.x + r.w && U > r.y + r.face - 8 && !solid.some(i => L < i.x + i.w + 1 && L + K.w > i.x - 1 && U + 5 < i.y + i.h && y + 2 > i.y) && [-K.half, 0, K.half].every(q => H.grid.free(x + q, y + 1) && H.grid.free(x + q, y + 5)); };
  const inDoor = (r, x, y) => H.doors.some(d => !d.v && ((d.Lo === r && Math.abs(d.x - x) < 17 && y < r.y + r.face + 34) || (d.U === r && Math.abs(d.x - x) < 17 && y > r.y + r.h - 16))) || H.plan.front.some(f => Math.abs(f.x - x) < 18 && y > r.y + r.h - 18 && r.y + r.h >= H.bottom - 12) ? 1 : 0;   // nobody pulls a chair up in a doorway
  const put = (K, uid, x, y) => { const it = { uid, hk: K.k, hm: K.m, k: 'h_' + K.k, frame: true, layer: 'solid', x: x - K.dx, y: y - K.dy, w: K.w, h: K.h, home: { k: K.k, m: K.m, c: K.c, turn: 'front' }, fur: 1, sort: y - K.dy + K.sort }; H.plan.items.push(it); return it; };
  H.plan.items = H.plan.items.filter(x => !/^mmchair/.test(x.uid || '')); M.floor = H.grid.walk.slice(); const done = k => M.d.meds.find(m => m.k === k);
  const couch = (c, gap) => { const s0 = H.spots.find(s => s.item === c && s.use === 'couch' && !s.bitOnly), mid = c.x + c.w / 2; M.couch = c; M.y = s0.y; M.left = add('mm_l', s0.room, Math.round(mid - gap / 2), s0.y, c); M.right = add('mm_r', s0.room, Math.round(mid + gap / 2), s0.y, c); return s0; };
  if (SP.home) for (const c of L) {
    const s0 = H.spots.find(s => s.item === c && s.use === 'couch' && !s.bitOnly), r = H.roomAt(s0.x, s0.y), mid = c.x + c.w / 2; let best = null;
    for (const side of [-1, 1]) for (let dx = 17; dx <= 46; dx += 3) for (let dy = -2; dy <= 28; dy += 3) { const x = Math.round(mid + side * (c.w / 2 + dx)), y = s0.y + dy; if (fits(EASY, r, x, y)) { const q = Math.abs(dx - 27) + dy * .7 + inDoor(r, x, y) * 40; if (!best || q < best.q) best = { x, y, side, q }; } }
    if (!best) continue;
    couch(c, Math.max(12, Math.min(16, Math.round(c.w * .4)))); M.mode = 'chair'; M.K = EASY; M.chair = put(EASY, 'mmchair', best.x, best.y); M.chairs = [M.chair]; M.side = best.side;
    M.chairSpot = add('mm_c', s0.room, best.x, best.y, M.chair); M.seat[M.g.id] = best.side < 0 ? M.left : M.right; M.seat[M.h.id] = M.chairSpot; chairBlock(H, M);
    if (done('couch')) onCouch(M, M.h); else if (done('chair')) closer(H, M, true);
    return;
  }
  if (L[0]) {   // an end each, and there's a middle to be dropped in if the couch is long enough
    const c = L.sort((a, b) => b.w - a.w)[0]; couch(c, c.w >= 32 ? c.w - 16 : c.w - 14); M.mode = 'ends'; M.wide = c.w >= 32; M.seat[M.g.id] = M.left; M.seat[M.h.id] = M.right;
    const q = done('couch'); if (q) toMiddle(H, M, q.who === M.g.id ? M.g : M.h); return;
  }
  if (SP.home) {   // two kitchen chairs, side by side out on the floor
    const main = (use[0] && H.roomAt(use[0].x + use[0].w / 2, use[0].y + use[0].h - 2)) || H.roomAt(H.plan.front[0].x, H.bottom - 4); let best = null;
    for (const r of H.rooms.filter(q => !/bath|bed/.test(q.id) || q === main)) for (const gap of [34, 30, 26, 24]) for (let x = r.x + 8 + gap / 2; x < r.x + r.w - 8 - gap / 2; x += 2) for (let y = r.y + r.face + 8; y < r.y + r.h - 6; y += 2) {
      if (!fits(WOOD, r, Math.round(x - gap / 2), y) || !fits(WOOD, r, Math.round(x + gap / 2), y)) continue; const q = (r === main ? 0 : 60) + (34 - gap) * 2 + Math.abs(x - r.x - r.w / 2) * .5 + Math.abs(y - r.y - r.face - (r.h - r.face) * .45) + (inDoor(r, x - gap / 2, y) + inDoor(r, x + gap / 2, y)) * 50; if (!best || q < best.q) best = { r, x, y, gap, q }; }
    if (best) {
      const x0 = Math.round(best.x - best.gap / 2), x1 = Math.round(best.x + best.gap / 2), y = best.y; M.mode = 'chairs'; M.K = WOOD; const a = put(WOOD, 'mmchair', x0, y), b = put(WOOD, 'mmchair2', x1, y); M.chairs = [a, b]; M.chair = b; M.side = 1; M.y = y;
      M.left = add('mm_l', best.r.id, x0, y, a); M.right = add('mm_r', best.r.id, x1, y, b); M.chairSpot = M.right; M.seat[M.g.id] = M.left; M.seat[M.h.id] = M.right; chairBlock(H, M); if (done('chair')) closer(H, M, true); return;
    }
  }
  const r = H.roomAt(M.h.x, M.h.y), [x, y] = H.clampIn(r.x + r.w / 2, r.y + r.h - 8); M.mode = 'stand'; M.y = y;   // nowhere at all: they stand and talk (no house is like that today)
  M.seat[M.g.id] = add('mm_l', r.id, x - 8, y, null, { act: 'idle', use: 'mmstand' }); M.seat[M.h.id] = add('mm_r', r.id, x + 8, y, null, { act: 'idle', use: 'mmstand' });
}
const onCouch = (M, p) => { const o = p === M.h ? M.g : M.h; M.seat[p.id] = M.seat[o.id] === M.left ? M.right : M.left; };
// dropped on the couch when they had an end each: in the middle now, right next to the other one
function toMiddle(H, M, p) { const o = M.seat[(p === M.h ? M.g : M.h).id], x = o.x + (o.x < M.couch.x + M.couch.w / 2 ? 11 : -11); H.spots = H.spots.filter(s => s.id !== 'mm_m'); const s = Object.assign({}, o, { id: 'mm_m', x }); H.spots.push(s); M.seat[p.id] = s; }
const onChair = M => M.mode === 'chair' && [M.h, M.g].find(p => M.seat[p.id] === M.chairSpot);
const canDrop = M => (M.mode === 'chair' ? !!onChair(M) : M.mode === 'ends' && M.wide) && !M.d.meds.some(m => m.k === 'couch');
// people walk round the chair, unless that would shut a way through
function chairBlock(H, M) { const g = H.grid, n = a => { let k = 0; for (let i = 0; i < a.length; i++) k += a[i] ? 1 : 0; return k; }; g.walk = M.floor.slice(); const was = n(H.reach()), w0 = n(g.walk); for (const c of M.chairs) g.block(c.x, c.y + c.h - (M.K === EASY ? 9 : 4), c.x + c.w, c.y + c.h - 1); if (was - n(H.reach()) > w0 - n(g.walk) + 2) g.walk = M.floor.slice(); }
function closer(H, M, now) {   // the chair slides up to the arm of the couch (or to the other chair), as far as the floor's clear
  const c = M.couch, it = M.chair, K = M.K, sp = M.chairSpot, half = K.w / 2, to = M.mode === 'chairs' ? M.left.x + 21 : M.side < 0 ? c.x - half - 1 : c.x + c.w + half + 1, y1 = M.mode === 'chairs' ? sp.y : Math.min(sp.y, M.left.y + 2); let x = sp.x, y = sp.y;
  const solid = H.plan.items.filter(i => i.layer === 'solid' && !i.on && i !== c && !M.chairs.includes(i));
  for (let k = 1; k <= 20; k++) { const nx = sp.x + (to - sp.x) * k / 20, ny = sp.y + (y1 - sp.y) * k / 20, L = nx - K.dx; if (solid.some(i => L < i.x + i.w && L + K.w > i.x && ny - 6 < i.y + i.h && ny + 1 > i.y)) break; x = nx; y = ny; }
  const set = (X, Y) => { X = Math.round(X); Y = Math.round(Y); sp.x = X; sp.y = Y; it.x = X - K.dx; it.y = Y - K.dy; it.sort = it.y + K.sort; for (const p of [M.h, M.g]) if (M.seat[p.id] === sp && p.spot === sp.id && !held(p)) { p.x = X; p.y = Y; } };
  if (now) { set(x, y); chairBlock(H, M); } else M.slide = { x0: sp.x, y0: sp.y, x, y, t: 0, set };
}
function sitNow(H, M, p) { const s = M.seat[p.id]; p.x = s.x; p.y = s.y; p.spot = s.id; p.state = 'act'; p.path = []; p.timer = 1e9; p.actT = 0; p.after = null; }
function walk(H, p, x, y, o = {}) { p.bit = null; p.anim = null; p.spot = null; p.target = o.spot || null; p.path = H.route(p.x, p.y, x, y); p.state = 'walk'; p.speed = o.speed || 30; p.forceT = 1e9; p.after = q => { q.state = 'act'; q.timer = 1e9; q.actT = 0; if (o.then) o.then(q); }; }
const sit = (H, M, p, speed) => { M.up = false; const s = M.seat[p.id]; if (p.spot === s.id && p.state === 'act') return; walk(H, p, s.x, s.y, { spot: s.id, speed, then: q => { q.x = s.x; q.y = s.y; } }); };
const both = M => [M.h, M.g];
const faceEach = M => { M.up = true; M.h.dir = M.h.x < M.g.x ? 'right' : 'left'; M.g.dir = M.g.x < M.h.x ? 'right' : 'left'; };
const pose = (M, p, ps, fx) => { p.actT = 0; p.anim = null; const o = p === M.h ? M.g : M.h; p.bit = ps ? { id: 'mm', b: { id: 'mm' }, steps: [], i: -1, step: fx ? { fx } : {}, pose: ps, face: p.x < o.x ? 'right' : 'left', role: 'lead', wrapping: false } : null; };
const say = (H, M, p, t) => { if (!t) return; for (const q of both(M)) { q.bubbles = []; q.bubble = null; } M.mine = true; M.turnT = H.t + secs(t) + .7; try { H.say(p, t, secs(t)); } finally { M.mine = false; } };
const secs = t => Math.min(5, 1.5 + String(t).length * .05);
const until = (f, max) => ({ f, max });
const there = M => until(() => both(M).every(settled), 16);

const other = (M, p) => p === M.h ? M.g : M.h;
// the lines for this bit, with the names in: p says the first, the other one the second
const lines = (M, p, k, n) => { const o = other(M, p); return [].concat(fresh(M, k, n, [p.id, o.id])).map((t, i) => fill(t, { name: nm(i ? p.id : o.id) })); };
function* line(H, M, p, k, n) { const t = lines(M, p, k, n)[0]; if (!t) return; p.actT = 0; say(H, M, p, t); yield secs(t) + .35; }
function* two(H, M, p, k, n) { const a = lines(M, p, k, n); for (let i = 0; i < a.length; i++) { say(H, M, i ? other(M, p) : p, a[i]); yield secs(a[i]) + .3; } }
const love = (H, M, p) => H.bitFx && H.bitFx.push({ k: 'heart', x: p.x, y: p.y - 26, t: 0 });
const step = (M, n) => { if (M.d.step < n) { M.d.step = n; G.save(); } };
const vary = (M, i) => Math.floor(rnd(M.d.seed + i * 101) * 1e4);
const lead = (M, i) => rnd(M.d.seed + i * 53) < .5 ? M.h : M.g;

// what you did to help, once they get a chance to say something about it
function* helps(H, M) {
  while (M.d.meds.some(m => !m.said)) {
    const m = M.d.meds.find(x => !x.said); m.said = 1; if (M.slide) yield until(() => !M.slide, 3);
    if (m.k === 'cat') yield until(() => !M.cat || M.cat.on, 7);
    for (const p of both(M)) { const y = T.likes[m.k].includes(groupOf(p.id)); if (y) love(H, M, p); else if (m.v < 0) p.angry = 2; yield* line(H, M, p, 'med_' + m.k + (y ? '_yes' : '_no'), vary(M, 7)); }
  }
}
function* script(H, M) {
  const d = M.d, { h, g } = M, f = H.plan.front[0], [ix, iy] = H.clampIn(f.x, H.bottom - 9), pv = together(d.a, d.b), hb = habit(d.a, d.b);
  if (d.step < 1) {
    H.zoomWhole(); uk.sfx('knock'); yield 1; H.ui.sound && 0;
    const [mx, my] = H.clampIn(ix + (h.x < ix ? -16 : 16), iy - 5); walk(H, h, mx, my, { speed: 34 }); yield until(() => settled(h), 12); uk.sfx('door_open_B');
    walk(H, g, ix, iy); yield there(M); faceEach(M); near(H, (h.x + g.x) / 2, h.y - 8);
    yield* two(H, M, h, 'hello', vary(M, 1)); step(M, 1);
  }
  if (d.step < 2) { sit(H, M, g); yield .5; sit(H, M, h); yield there(M); for (const p of both(M)) if (p.spot !== M.seat[p.id].id) sitNow(H, M, p); step(M, 2); H.ui.renderHousePanel && H.ui.renderHousePanel(); }
  zoomSeats(H, M);
  if (d.step < 3) { yield .6; yield* line(H, M, g, 'house_' + place(d.lot), vary(M, 2)); yield* helps(H, M); step(M, 3); }
  if (d.step < 4) { yield* two(H, M, lead(M, 3), 'pers_' + pv, vary(M, 3)); if (pv > 1) both(M).forEach(p => love(H, M, p)); if (pv < 0) lead(M, 3).angry = 1.6; yield* helps(H, M); step(M, 4); }
  if (d.step < 5) { if (hb.v) { yield* two(H, M, lead(M, 4), hb.k, vary(M, 4)); if (hb.v > 0) both(M).forEach(p => love(H, M, p)); else lead(M, 4).angry = 1.6; } yield* helps(H, M); step(M, 5); }
  if (d.step < 6) {   // a while to help them out, if you want to
    M.chatT = d.meds.length >= R().helps ? 2 : 13; let n = 0, next = 1; H.ui.renderHousePanel && H.ui.renderHousePanel();
    while (M.chatT > 0) { const a = d.meds.length; yield* helps(H, M); if (d.meds.length >= R().helps) M.chatT = Math.min(M.chatT, 1.5); M.chatT -= .25; next -= .25; if (next <= 0 && n < 2 && M.chatT > 4) { yield* two(H, M, lead(M, 5 + n), 'chat', vary(M, 5 + n)); n++; next = 3; M.chatT -= 3; } yield .25; if (a !== d.meds.length) next = 2; }
    step(M, 6);
  }
  M.over = true; H.ui.renderHousePanel && H.ui.renderHousePanel();
  if (d.step < 7) { yield* (NIGHTS[stand(H, M, d.ev.k)] || NIGHTS.knock)(H, M); for (const p of both(M)) { p.bit = null; p.anim = null; p.hz = 0; } M.drips = []; M.dark = 0; step(M, 7); yield .5; }
  yield* ENDS[result(d)](H, M);
  yield 'done';
}
// what can happen here: no cat, no stove or no TV and something else worth the same happens
function stand(H, M, k) {
  const cat = catOf(H), can = { burnt: H.spots.some(s => s.use === 'stove'), cat_host: cat, cat_guest: cat, snack: H.spots.some(s => s.use === 'fridge') };
  if (can[k] === undefined || can[k]) return k; const v = T.nights[k][0]; return Object.keys(T.nights).find(q => q !== k && T.nights[q][0] === v && (can[q] === undefined || can[q])) || 'knock';
}
const catOf = H => (H.pets || []).find(q => q.kind === 'cat' && !['held', 'out', 'fall'].includes(q.state)) || null;
function catTo(H, M, p) { const q = catOf(H); if (!q) return; if (M.cat && M.cat.q) letGo(H, M); M.cat = { q, p, on: false }; q.bitBy = p; q.perch = null; PETS.bitGo(H, q, p.x + (q.x < p.x ? -8 : 8), p.y + 5, 'sit', 99, 48, () => { if (!M.cat || M.cat.q !== q) return; M.cat.on = true; if (p.spot && M.seat[p.id].use === 'couch') PETS.bitLap(H, q, p); love(H, M, p); }); }
function letGo(H, M) { const c = M.cat; M.cat = null; if (!c) return; c.q.bitBy = null; try { PETS.bitFree(H, c.q); } catch (e) {} }

const NIGHTS = {
  *burnt(H, M) {
    const st = H.spots.find(s => s.use === 'stove'), it = st.item, r = H.roomAt(st.x, st.y); near(H, st.x, st.y - 4);
    const sm = { x: it ? it.x + it.w / 2 : st.x, y: it ? it.y + 3 : st.y - 12, ceil: r ? r.y + 3 : st.y - 26 }; pose(M, M.h, null); M.h.bit = { id: 'mm', b: { id: 'mm' }, steps: [], i: -1, step: {}, pose: null, smoke: sm }; const b = M.h.bit;
    const v = lines(M, M.g, 'ev_burnt', vary(M, 31)); yield 1.6; say(H, M, M.g, v[0]); yield secs(v[0]) + .35; walk(H, M.h, st.x, st.y, { speed: 60 }); M.h.bit = b; yield until(() => settled(M.h), 10); M.h.bit = Object.assign(b, { pose: 'fan', face: 'right' }); M.g.angry = 3; yield 2.6;
    say(H, M, M.h, v[1]); yield secs(v[1]) + .5; M.h.bit = null; sit(H, M, M.h); yield there(M); zoomSeats(H, M); M.g.angry = 2;
  },
  *burst(H, M) { yield* wet(H, M, 'ev_burst', 60); },
  *drip(H, M) { yield* wet(H, M, 'ev_drip', 9); },
  *phone(H, M) { const p = lead(M, 20), o = p === M.h ? M.g : M.h, v = lines(M, o, 'ev_phone', vary(M, 20)); M.phone = p; yield 2.6; say(H, M, o, v[0]); yield secs(v[0]) + 1; say(H, M, p, v[1]); yield secs(v[1]) + 1.6; o.angry = 2; yield 1; M.phone = null; },
  *yawn(H, M) { const p = lead(M, 21), o = p === M.h ? M.g : M.h, v = lines(M, o, 'ev_yawn', vary(M, 21)); M.zzz = p; yield 3.4; say(H, M, o, v[0]); yield secs(v[0]) + .8; M.zzz = null; say(H, M, p, v[1]); yield secs(v[1]) + .4; o.angry = 1.6; },
  *lights(H, M) { M.flick = H.t + 3.2; yield 1.4; yield* two(H, M, M.g, 'ev_lights', vary(M, 22)); M.flick = 0; },
  *cat_host(H, M) { catTo(H, M, M.h); yield until(() => !M.cat || M.cat.on, 8); yield .8; yield* two(H, M, M.g, 'ev_cat_host', vary(M, 23)); yield 1; },
  *cat_guest(H, M) { catTo(H, M, M.g); yield until(() => !M.cat || M.cat.on, 8); yield .8; yield* two(H, M, M.h, 'ev_cat_guest', vary(M, 24)); yield 1; },
  *knock(H, M) { uk.sfx('knock'); H.zoomWhole(); yield 1.1; const f = H.plan.front[0], [x, y] = H.clampIn(f.x, H.bottom - 7); walk(H, M.h, x, y, { speed: 40 }); yield until(() => settled(M.h), 12); M.h.dir = 'down'; yield 1.6; sit(H, M, M.h, 34); yield there(M); zoomSeats(H, M); yield* two(H, M, M.g, 'ev_knock', vary(M, 25)); },
  *snack(H, M) {
    const s = H.spots.filter(q => q.use === 'fridge').sort((a, b) => Math.hypot(a.x - M.h.x, a.y - M.h.y) - Math.hypot(b.x - M.h.x, b.y - M.h.y))[0]; H.zoomWhole();
    walk(H, M.h, s.x, s.y, { speed: 40, spot: s.id }); yield until(() => settled(M.h), 12); yield 1.4; sit(H, M, M.h, 34); yield there(M); zoomSeats(H, M);
    M.snack = true; yield* two(H, M, M.h, 'ev_snack', vary(M, 26)); both(M).forEach(p => love(H, M, p)); yield 1.8; M.snack = false;
  },
  *laugh(H, M) { M.bob = true; yield 1.4; yield* two(H, M, M.g, 'ev_laugh', vary(M, 27)); both(M).forEach(p => love(H, M, p)); yield 1.4; M.bob = false; both(M).forEach(p => { p.hz = 0; }); },
  *dance(H, M) { M.music = M.music || 1; M.slow = true; const v = lines(M, M.h, 'ev_dance', vary(M, 28)); say(H, M, M.h, v[0]); yield secs(v[0]) + .3; say(H, M, M.g, v[1]); yield secs(v[1]) + .2; yield* standUp(H, M, 11); pose(M, M.h, 'dance', 'heart'); pose(M, M.g, 'dance'); yield 6; both(M).forEach(p => pose(M, p, null)); both(M).forEach(p => sit(H, M, p)); yield there(M); },
  *power(H, M) { M.dark = .62; uk.sfx('chair_creak'); yield 1.4; yield* two(H, M, M.g, 'ev_power', vary(M, 29)); both(M).forEach(p => love(H, M, p)); yield 1; love(H, M, M.h); yield 1.6; M.dark = 0; yield .8; }
};
function* wet(H, M, k, n) { M.drops = n; yield 1.6; yield* two(H, M, M.g, k, vary(M, 30)); both(M).forEach(p => { p.angry = 2.4; }); if (n > 20) { yield* standUp(H, M, 26); yield 1; } M.drops = 0; yield .6; if (n > 20) { both(M).forEach(p => sit(H, M, p, 40)); yield there(M); } }
const near = (H, x, y) => H.v.flyTo(x, y, Math.max(H.closeZ(), 3.6), 420);
const zoomSeats = (H, M) => { const s = both(M).map(p => M.seat[p.id]); near(H, (s[0].x + s[1].x) / 2, (s[0].y + s[1].y) / 2 + 2); };
// up on their feet in front of the couch, that far apart
// where the two of them stand: on the floor of that same room
export function standAt(H, M, gap) {
  const s = both(M).map(p => M.seat[p.id]), cx = (s[0].x + s[1].x) / 2, cy = Math.max(s[0].y, s[1].y) + 14, r = H.roomAt(s[0].x, s[0].y); let best = null;
  if (r) for (const m of [8, 0]) { if (best) break; for (let y = r.y + r.face + 6; y <= r.y + r.h - 4; y += 2) for (let x = r.x + gap / 2 + 7; x <= r.x + r.w - gap / 2 - 7; x += 2) {
    const c = Math.abs(x - cx) + Math.abs(y - cy) * 1.3 + (y < cy - 12 ? 12 : 0); if (best && c >= best.c) continue;
    if ([-gap / 2 - m, -gap / 2, 0, gap / 2, gap / 2 + m].every(q => H.grid.free(x + q, y) && (!m || y + 7 > r.y + r.h - 4 || H.grid.free(x + q, y + 7)))) best = { x, y, c }; } }   // room for both, and not half behind the TV
  if (best) return [best.x, best.y, 1];
  const [x, y] = H.clampIn(cx, cy); return r ? [Math.max(r.x + 7 + gap / 2, Math.min(r.x + r.w - 7 - gap / 2, x)), Math.min(r.y + r.h - 4, y)] : [x, y];
}
function* standUp(H, M, gap) {
  const at = standAt(H, M, gap);
  const L = M.h.x <= M.g.x ? [M.h, M.g] : [M.g, M.h]; walk(H, L[0], at[0] - gap / 2, at[1]); walk(H, L[1], at[0] + gap / 2, at[1]); yield there(M);
  L[0].x = at[0] - gap / 2; L[1].x = at[0] + gap / 2; L[0].y = L[1].y = at[1]; faceEach(M);
}
const ENDS = {
  *enemies(H, M) { both(M).forEach(p => { p.angry = 6; }); yield* standUp(H, M, 26); yield* two(H, M, lead(M, 40), 'end_enemies', vary(M, 40)); both(M).forEach(p => { p.angry = 7; }); H.zoomWhole(); goHome(H, M, 50); M.h.dir = 'up'; yield until(() => !H.people.includes(M.g), 12); },
  *nothing(H, M) { yield* standUp(H, M, 22); yield* two(H, M, M.g, 'end_nothing', vary(M, 41)); H.zoomWhole(); goHome(H, M, 30); yield until(() => !H.people.includes(M.g), 14); },
  *friends(H, M) {
    yield* standUp(H, M, 13); yield* two(H, M, lead(M, 42), 'end_friends', vary(M, 42)); both(M).forEach(p => pose(M, p, 'hi5_ask')); yield .7; uk.sfx('high_five'); H.bitFx && H.bitFx.push({ k: 'spark', x: (M.h.x + M.g.x) / 2, y: M.h.y - 20, t: 0 }); yield 1.2;
    both(M).forEach(p => pose(M, p, null)); H.zoomWhole(); goHome(H, M, 30); yield until(() => !H.people.includes(M.g), 14);
  },
  *seeing(H, M) { M.music = M.music || 0; yield* standUp(H, M, 11); yield* two(H, M, lead(M, 43), 'end_seeing', vary(M, 43)); { const L = M.h.x < M.g.x ? [M.h, M.g] : [M.g, M.h], c = (L[0].x + L[1].x) / 2; H.easeTo(L[0], c - 4, L[0].y); H.easeTo(L[1], c + 4, L[1].y); } yield .4; pose(M, M.h, 'hug_sway', 'heart'); pose(M, M.g, 'hug_sway'); yield 3.4; M.fadeTo = 1; yield 1.3; H.people = H.people.filter(p => p !== M.g); pose(M, M.h, null); H.zoomWhole(); yield .5; M.fadeTo = 0; yield .9; }
};
function goHome(H, M, speed) { const g = M.g; M.up = false; g.bit = null; g.anim = null; g.scene = null; H.goDo(g, 'away', { speed }); g.scene = TAG; }

// every frame, before the house's own turn
function tick(H, dt) {
  const d = dateNow();
  if (!H.mm) { if (d && d.watch && H.lotId === d.lot && !H.home && S.day === d.day) begin(H); if (!H.mm) return; }
  const M = H.mm;
  if (d !== M.d || !holds(d) || S.day !== M.d.day) { const off = d === M.d; stop(H); if (off) callOff(); return; }
  M.t += dt; H.talkT = Math.max(H.talkT || 0, 5); if (H.talk !== M.talk) H.talk = M.talk; M.talk.wait = 1e9;
  for (const p of both(M)) if (H.people.includes(p) && !p.leaving) { p.scene = TAG; p.wet = 0; if (p.state === 'act') p.timer = 1e9; if (held(p)) p.bit = null; }
  if (M.slide) { const s = M.slide; s.t = Math.min(1, s.t + dt / .9); const e = s.t * s.t * (3 - 2 * s.t); s.set(s.x0 + (s.x - s.x0) * e, s.y0 + (s.y - s.y0) * e); if (s.t >= 1) { M.slide = null; chairBlock(H, M); } }
  M.pool = Math.max(0, Math.min(1, (M.pool || 0) + (M.drops > 20 ? dt / 4 : -dt / 5)));   // a pipe's worth: it spreads out on the floor, then dries
  if (M.drops) { M.dt = (M.dt || 0) - dt; if (M.dt <= 0) { M.dt = M.drops > 20 ? .018 : 1 / (M.drops / 3); const p = both(M)[Math.random() < .5 ? 0 : 1], r = H.roomAt(p.x, p.y), top = r ? r.y + 6 : p.y - 40; M.drips.push({ x: p.x + (M.drops > 20 ? Math.random() * 26 - 13 : (M.drip = !M.drip) ? 1 : -2), y: Math.max(top, p.y - 48), y1: p.y - 15 }); if (Math.random() < .5) uk.sfx('drip_' + (1 + Math.floor(Math.random() * 3)), { vol: .5 }); } }
  for (const q of M.drips) { q.y += dt * 110; if (q.y >= q.y1) { q.gone = 1; M.splash.push({ x: q.x, y: q.y1, t: 0 }); } } for (const q of M.splash) q.t += dt; M.splash = M.splash.filter(q => q.t < .3); M.drips = M.drips.filter(q => !q.gone);
  if (M.bob) both(M).forEach((p, i) => { p.hz = Math.abs(Math.sin(M.t * 9 + i)) * 1.6; });
  if (M.music && Math.random() < dt * 1.6) { const tv = tvOf(H); if (tv) H.addFx('note', tv.x + tv.w / 2 + (Math.random() * 10 - 5), tv.y - 4); }
  if (M.fadeTo != null) M.fade += Math.max(-dt, Math.min(dt, M.fadeTo - M.fade));
  const loop = M.slow ? 'slow_song_loop' : M.music ? 'radio_loop' : ''; if (loop !== M.loop) { M.loop = loop; try { uk.SND.scene('mm', loop ? { [loop]: .6 } : null); } catch (e) {} }
  for (const p of both(M)) if (p.mmBack && !held(p) && (p.mmBack += dt) > 14) { sitNow(H, M, p); p.mmBack = false; }
  if (both(M).some(p => held(p) || p.mmBack)) return;   // you've got one of them: everything waits
  M.wait -= dt; if (M.until) { if (M.until.f() || (M.until.left -= dt) <= 0) M.until = null; else return; } else if (M.wait > 0) return;
  let r; try { r = M.script.next(); } catch (e) { console.error('date', e); r = { value: 'done' }; }
  if (r.value === 'done' || r.done) return over(H);
  if (typeof r.value === 'number') M.wait = r.value; else { M.until = { f: r.value.f, left: r.value.max }; M.wait = 0; }
}
function over(H) { const d = H.mm.d, ui = H.ui; stop(H); const r = finish(false); if (r) ui.mmCard(d, r); }
// the house goes back to normal, however it ended
function stop(H) {
  const M = H.mm; if (!M) return; H.mm = null; letGo(H, M); try { uk.SND.scene('mm', null); } catch (e) {}
  if (H.talk === M.talk) H.talk = null;
  for (const p of both(M)) { p.scene = null; p.bit = null; p.anim = null; p.hz = held(p) ? p.hz : 0; p.mmBack = false; p.after = null; p.bubbles = []; if (p.state === 'act' || p.state === 'walk') { p.state = 'act'; p.path = []; p.spot = null; p.timer = .5; } }
  H.spots = H.spots.filter(s => !/^mm_/.test(s.id)); H.mmLooks = M.looks;   // the chair stays where it is, and they stay dressed, till you've left the house
  const g = M.g; if (H.people.includes(g) && H.lotId) { if (held(g)) { if (H.held === g) H.held = null; H.people = H.people.filter(p => p !== g); } else H.goDo(g, 'away', { speed: 40 }); }
}
// put down: on the couch counts as helping (once); anywhere else they go back to their seat
function landed(H, p) {
  const M = H.mm, sp = p.droppedSpot && H.spot(p.droppedSpot), c = M.couch, on = c && ((sp && sp.item === c) || (p.x > c.x - 6 && p.x < c.x + c.w + 6 && Math.abs(p.y - M.y) < 14));
  p.state = 'act'; p.timer = 1e9; p.spot = null; p.after = null; p.outside = false; p.wet = 0; p.hz = 0;
  if (M.d.step >= 2 && !M.over && on && canDrop(M) && (M.mode === 'ends' || onChair(M) === p) && help(H, 'couch', p)) { if (M.mode === 'ends') toMiddle(H, M, p); else onCouch(M, p); }
  const s = M.seat[p.id]; if (M.d.step < 2 || M.over && M.d.step >= 7) { p.mmBack = false; return; }
  p.mmBack = 1; walk(H, p, s.x, s.y, { spot: s.id, then: q => { q.x = s.x; q.y = s.y; q.mmBack = false; } });
}
// ---- your help
const tvOf = H => H.plan && H.plan.items.find(i => i.tvSet || i.k === 'tv');
export function choices(H) {
  const M = H && H.mm; if (!M || M.over || M.d.step < 2) return []; const did = new Set(M.d.meds.map(m => m.k)); if (M.d.meds.length >= R().helps) return [];
  return ['chair', 'music', 'cat'].filter(k => !did.has(k) && (k === 'chair' ? (onChair(M) || M.mode === 'chairs') && !did.has('couch') : k === 'music' ? tvOf(H) : catOf(H)));
}
export const canHelp = H => { const M = H && H.mm; return !!M && !M.over && M.d.step >= 2 && M.d.meds.length < R().helps && (canDrop(M) || choices(H).length > 0); };
export function help(H, k, p) {
  const M = H.mm, d = M && M.d; if (!M || M.over || d.step < 2 || d.meds.length >= R().helps || d.meds.some(m => m.k === k)) return false;
  if (k !== 'couch' && !choices(H).includes(k)) return false;
  d.meds.push(Object.assign({ k, v: helped(k, d.a, d.b) }, p ? { who: p.id } : {})); M.chatT = Math.max(M.chatT || 0, d.meds.length >= R().helps ? 1.5 : 7);
  if (k === 'chair') { closer(H, M); uk.sfx('chair_creak'); } if (k === 'music') { M.music = 1; uk.sfx('tick'); } if (k === 'cat') catTo(H, M, lead(M, 33));
  G.save(); H.ui.renderHousePanel && H.ui.renderHousePanel(); return true;
}

let WOODART = null; const tops = new WeakMap(), topRow = (c, i) => { const d = c.getContext('2d').getImageData(i * 24, 0, 24, 24).data; for (let k = 3; k < d.length; k += 4) if (d[k] > 40) return Math.floor(k / 96); return 0; };

// ---------------------------------------------------------------- a bed for two
// Two who've moved in and only the one single bed: it's a double the next time you walk in, if the bedroom has the floor for it
// the game's own couples: the other half of a household the data plainly calls a couple. Not two friends or family, not the divorced ones
// (T.apart), never a legend or a real person, and nobody who isn't grown
export function wedOf(id) {
  const st = S.tenants[id], h = st && st.hh && N.hhDef(st.hh); if (!h || h.kind !== 'couple' || (h.home && h.home !== 'couple') || h.people.length !== 2 || h.legend || h.protected || T.apart.includes(h.id)) return null;
  if (h.people.some(p => p.minor || p.legend || F.PM.isProtected(p.id) || T.real_names.includes(String(p.name).toLowerCase()) || T.real_last.includes(String(p.last || '').toLowerCase()) || !(p.age != null ? p.age >= 18 : D.people.households.some(x => x.id === h.id)))) return null;
  const o = h.people.find(p => p.id !== id), so = o && S.tenants[o.id]; return o && h.people.some(p => p.id === id) && so && so.house && so.house === st.house ? o.id : null;
}
// which bed is whose, when somebody in the house would be left on the couch: null = leave it to the game. The game puts the first person's
// name on every bed that's left over, so their own is the first one with their name on it and the rest are spare. Never where a real person or a child lives
const grown = id => { const st = S.tenants[id], h = st && st.hh && N.hhDef(st.hh), p = h && h.people.find(x => x.id === id); return !p || (!p.minor && (p.age == null || p.age >= 18)); };
export function bedFor(H, id) {
  const all = G.tenantsIn(H.lotId); if (all.length < 2 || !all.includes(id) || all.some(t => H.real(t) || !grown(t))) return null;
  const spots = H.spots.filter(s => s.use === 'bed' && !s.bitOnly && s.item), items = [...new Set(spots.map(s => s.item))], of = {}, wed = wedOf(id), sofa = t => H.seesOf(t).has('sleeps_on_couch');
  if (wed && all.length === 2) { const d = items.find(it => { const L = spots.filter(s => s.item === it); return L.length === 2 && it.k !== 'bunk_bed' && L.every(s => s.owner === id || s.owner === wed); }); if (d) return d; }
  for (const t of all) { const s = spots.find(x => x.owner === t); if (s) of[t] = s.item; }
  const lost = all.filter(t => !of[t] && !sofa(t)), spare = items.filter(it => !Object.values(of).includes(it)); if (!lost.length || !spare.length) return null;
  for (const t of lost) if (spare.length) of[t] = spare.shift();
  return of[id] || null;
}
const BEDS = { bed_double: 2, h_double_bed: 2, bunk_bed: 2, bed_single: 1, h_single_bed: 1, h_starter_bed: 1 };
const SMALL = /nightstand|side_table|box_fan/;   // what goes, if that's what it takes
const twoOf = lot => { const L = G.tenantsIn(lot); return L.length === 2 && L.every(id => { const I = (S.hh || {})[S.tenants[id].hh]; return I && (I.with || I.mate); }) || (L.length === 2 && wedOf(L[0]) === L[1] && wedOf(L[1]) === L[0]) ? L : null; };   // the two who moved in together, or a couple of the game's own
const places = H => H.spots.filter(q => q.use === 'bed' && !q.bitOnly).length;
// everywhere a double could stand in the room the single's in, nearest first; the last ones only fit without the nightstand
function bedSpots(plan) {
  const b = plan.items.find(i => BEDS[i.k]), r = b && plan.rooms.find(q => b.x + 11 >= q.x && b.x + 11 <= q.x + q.w && b.y + 20 >= q.y && b.y + 20 <= q.y + q.h), out = []; if (!r) return out;
  const W = 38, HH = 40, size = i => [i.w || kitSize(i.k)[0] || 12, i.h || kitSize(i.k)[1] || 12], stand = i => SMALL.test(i.k), rm = id => plan.rooms.find(q => q.id === id);
  const door = x => (plan.doors || []).some(d => { const A = rm(d.a), B = rm(d.b); if (!A || !B || (A !== r && B !== r)) return false;
    if (Math.abs(A.x + A.w - B.x) <= 6 || Math.abs(B.x + B.w - A.x) <= 6) { const L = B.x < A.x ? B : A; return b.y + HH > d.at - 12 && b.y + 14 < d.at + 8 && (L === r ? x + W > r.x + r.w - 10 : x < r.x + 10); }
    const U = B.y < A.y ? B : A; return x + W > d.at - 10 && x < d.at + 10 && (U === r ? b.y + HH > r.y + r.h - 12 : b.y < r.y + (r.face || 26) + 12); });
  if (b.y + HH > r.y + r.h - 4) return out;
  for (const drop of [false, true]) {
    const rest = plan.items.filter(i => i !== b && !i.on && !(drop && stand(i)) && !['wall', 'floor'].includes(i.layer) && !/^(rug|window|clock|curtain|wall_|picture|poster|upper|mirror|stain|crack|hole|mold|shoe_pile|laundry_pile|trash_bag|newspaper)/.test(i.k));
    const xs = []; for (let x = r.x; x + W <= r.x + r.w; x++) xs.push(x);
    for (const x of xs.sort((p, q) => Math.abs(p - b.x) - Math.abs(q - b.x))) if (!door(x) && !rest.some(i => { const [w, h] = size(i); return x < i.x + w && x + W > i.x && b.y < i.y + h && b.y + HH > i.y + Math.max(0, h - 16); })) out.push({ x, drop });
  }
  return out;
}
function doubleBed(plan, lot, at) {
  const two = twoOf(lot), b = plan.items.find(i => BEDS[i.k]), hit = i => at.x < i.x + 14 && at.x + 38 > i.x && b.y < i.y + 10 && b.y + 40 > i.y, stands = plan.items.filter(i => SMALL.test(i.k) && hit(i)).map(i => i.uid);
  plan.items = plan.items.filter(i => i !== b && !(at.drop && ((SMALL.test(i.k) && hit(i)) || (i.on && stands.includes(i.on)))) && !(/^(shoe_pile|laundry_pile|trash_bag|newspaper)/.test(i.k) && hit(i)));
  plan.items.push({ k: 'bed_double', x: at.x, y: b.y, w: 38, h: 40, owner: two[0], owners: two.slice(), fur: 1, uid: b.uid, tint: b.tint || FU.tintOf(FU.personOf(two[0], D, S)) || undefined });
}
let HOUSE = null;
const paper = lot => { const V = Object.create(HOUSE.prototype); Object.assign(V, { looks: {}, people: [], pets: [], fx: [], floaters: [], paints: {}, spots: [], rooms: [], marks: [], lotId: lot, home: false, me: null, t: 0 }); V.loadPlan(lot); return V; };
// where they'd sit if the date was at this one's house: 'stand' = there's nowhere for two
export function seatsIn(host, guest) {
  if (!HOUSE) return 'chair'; const lot = S.tenants[host].house, M = { d: { meds: [] }, h: { id: host, x: 0, y: 0 }, g: { id: guest, x: 0, y: 0 }, seat: {} };
  try { seats(paper(lot), M); return M.mode; } catch (e) { console.warn('match seats', lot, e); return 'chair'; }
}
// how many could sleep in bed there if these two lived in it, on paper (nothing's drawn, nothing's saved)
export function bedsIn(lot, ids) {
  if (!HOUSE) return 2; const keep = [];
  for (const id of ids) { const st = S.tenants[id], I = S.hh[st.hh]; keep.push([st, st.house, I, I.mate]); }
  try { for (const [st, , I] of keep) { st.house = lot; I.mate = I.mate || 'paper'; } return places(paper(lot)); }
  catch (e) { console.warn('match beds', lot, e); return 0; }
  finally { for (const [st, h, I, m] of keep) { st.house = h; if (m == null) delete I.mate; else I.mate = m; } }
}

// ================================================================ hooks into the house view
export function installHouse(HV) {
  const P = HV.prototype, wrap = (n, f) => { const o = P[n]; P[n] = function (...a) { return f.call(this, o, a); }; };
  wrap('open', function (o, a) { if (this.mm) stop(this); this.mmLooks = null; const r = o.apply(this, a); try { if (T) begin(this); } catch (e) { console.error('date', e); this.mm = null; } return r; });
  wrap('close', function (o, a) { if (this.mm) try { stop(this); } catch (e) { console.error('date', e); this.mm = null; } return o.apply(this, a); });
  wrap('update', function (o, a) { if (T && S && (this.mm || S.mm && S.mm.date)) try { tick(this, a[0]); } catch (e) { console.error('date', e); this.mm = null; if (S.mm) finish(true); } return o.apply(this, a); });
  HOUSE = HV; const bed = function (o, a) { const r = o.apply(this, a), at = this.mmBed; if (at) { if (at.list) at.list = bedSpots(a[0]); else doubleBed(a[0], a[1], at); } return r; };
  wrap('furnishPlan', bed); wrap('tintOwn', bed);
  wrap('loadPlan', function (o, a) {
    this.mmBed = null; let r = o.apply(this, a); if (!T || !S || this.home) return r;
    try {
      if (!twoOf(a[0]) || places(this) !== 1) return r;
      const far = q => { const [x, y] = this.clampIn(q.x, q.y); return Math.hypot(x - q.x, y - q.y); }, keep = () => this.spots.filter(q => q.use !== 'bed' && !(q.item && SMALL.test(q.item.k || ''))), was = keep().filter(q => q.use !== 'window').map(q => [q.use, far(q)]);
      this.mmBed = { list: [] }; o.apply(this, a); const L = this.mmBed.list;
      for (const at of L.filter((x, i) => i % 3 === 0 || i < 4).slice(0, 24)) {
        this.mmBed = at; r = o.apply(this, a);   // everything they used is still in reach, and so are both sides of the bed
        const now = keep(), view = now.filter(q => q.use === 'window' && far(q) <= 8), must = now.filter(q => q.use !== 'window');
        if (places(this) !== 2 || !view.length || must.length !== was.length || must.some((q, i) => q.use !== was[i][0] || far(q) > was[i][1] + 5)) continue;
        this.spots = this.spots.filter(q => q.use !== 'window' || view.includes(q));   // the bed's across the bedroom window: they look out of another one
        if (this.spots.filter(q => q.use === 'bed').every(q => far(q) <= 30)) return r;
      }
      this.mmBed = null; r = o.apply(this, a);
    } catch (e) { console.error('match bed', e); this.mmBed = null; r = o.apply(this, a); }
    return r;
  });
  // two who live together: either one's bed is fine, the other side of the double bed first (the game keeps one name to a bed, and the other person would be on the couch)
  wrap('spotFor', function (o, a) {
    const [p, use] = a; if (use !== 'bed' || !T || !S || !p || p.me || this.home || this.real(p.id)) return o.apply(this, a);
    const m = S.mm && mateOf(p.id);
    if (!m) {   // everybody else: a couple in their double, a side each, and anybody with no bed of their own in one that's going spare
      const it = bedFor(this, p.id), mine = it && this.spots.filter(s => s.use === 'bed' && !s.bitOnly && s.item === it && !this.people.some(x => x.id !== p.id && !x.me && (x.spot === s.id || (x.state === 'walk' && x.target === s.id))));
      return mine && mine.length ? mine.find(s => s.owner === p.id) || mine[0] : o.apply(this, a);
    }
    const q = this.people.find(x => x.id === m), it = q && ((this.spots.find(s => s.id === (q.spot || q.target)) || {}).item), n = s => (it && s.item === it ? 0 : s.owner === p.id ? 1 : s.owner === m ? 2 : 3);
    const L = this.spots.filter(s => s.use === 'bed' && !s.bitOnly && !this.busy(s, p)).sort((x, y) => n(x) - n(y)); return L[0] || o.apply(this, a);
  });
  wrap('think', function (o, a) { if (a[0].scene === TAG) { a[0].timer = 1e9; return; } return o.apply(this, a); });
  wrap('react', function (o, a) { if (a[0].scene === TAG && this.mm) return landed(this, a[0]); return o.apply(this, a); });
  wrap('say', function (o, a) { if (this.mm && !this.mm.mine && a[0] && a[0].scene === TAG && a[0].state !== 'held') return; return o.apply(this, a); });   // only the date's own lines
  wrap('routineSpot', function (o, a) { const d = S.mm && S.mm.date; return d && d.watch && !this.home && this.lotId !== d.lot && (a[0] === d.a || a[0] === d.b) ? 'away' : o.apply(this, a); });
  wrap('litOf', function (o, a) { return (this.mm && this.mm.music && (a[0].tvSet || a[0].k === 'tv')) || o.apply(this, a); });
  wrap('tap', function (o, a) { const p = this.mm && this.hitTenant(a[0], a[1]); if (p && p.scene === TAG) return; return o.apply(this, a); });
  // out on a date you get dressed
  wrap('lookOf', function (o, a) {
    const M = this.mm, id = a[0], L = o.apply(this, a); if (!M && this.mmLooks && this.mmLooks[id]) return this.mmLooks[id]; if (!M || !L || (id !== M.h.id && id !== M.g.id)) return L; if (M.looks[id]) return M.looks[id];
    const c = JSON.parse(JSON.stringify(L)), own = T.dress[id] || {}; for (const k of ['top', 'bottom', 'shoes']) c[k] = own[k] || (T.dress[k] || {})[c[k]] || c[k]; if (!c.top || c.top === 'none') c.top = 'shirt'; if (!c.bottom || c.bottom === 'none') c.bottom = 'pants';
    return (M.looks[id] = c);
  });
  // drops, snores and the dark go on after the house and before the speech bubbles (the picture turns to screen space there, its second time)
  // sat down and talking: they look at each other. The seated body as it is, with the side-on head from the same doll
  wrap('drawMe', function (o, a) {
    const M = this.mm, [ctx, p, strip] = a; if (!M || !strip || (p !== M.h && p !== M.g)) return o.apply(this, a);
    if (M.up && p.state !== 'walk' && !held(p) && !p.bit && !p.leaving && this.people.includes(other(M, p)) && !other(M, p).leaving && ['idle', 'talk'].includes(this.meAnim(p)[0])) {   // up and saying good night: side on, face to face
      const was = [p.state, p.actT]; p.state = 'walk'; p.actT = 0; p.dir = other(M, p).x < p.x ? 'left' : 'right'; try { return o.apply(this, a); } finally { p.state = was[0]; p.actT = was[1]; } }
    if (!(M.turnT > this.t) || M.zzz === p || M.phone === p || this.meAnim(p)[0] !== 'seat' || !this.people.includes(other(M, p))) return o.apply(this, a);
    const seat = ME.meFrame('seat', 0)[0], side = ME.meFrame('walk_right', 0)[0], up = this.seatUp(p) || 0, X = Math.round(p.x), Y = Math.round(p.y - (p.hz || 0) - up - 23), N = 16;
    let dy = tops.get(strip); if (dy == null) { dy = topRow(strip, side) - topRow(strip, seat); tops.set(strip, dy); }
    ctx.save(); ctx.beginPath(); ctx.rect(X - 14, Y + N, 28, 40); ctx.clip(); const r = o.apply(this, a); ctx.restore();
    ctx.save(); ctx.translate(X, 0); if (other(M, p).x < p.x) ctx.scale(-1, 1); ctx.drawImage(strip, side * 24, dy, 24, N, -12, Y, 24, N); ctx.restore(); return r;
  });
  wrap('drawHomeItem', function (o, a) {
    const it = a[1]; if (!it.home || it.home.m !== 'mmwood' || !T) return o.apply(this, a);
    if (!WOODART) { const c = WOODART = document.createElement('canvas'), A = T.chair; c.width = 20; c.height = A.rows.length; const x = c.getContext('2d'); A.rows.forEach((w, y) => [...w].forEach((k, i) => { if (A.pal[k]) { x.fillStyle = A.pal[k]; x.fillRect(i, y, 1, 1); } })); }
    a[0].drawImage(WOODART, it.x, it.y);
  });
  wrap('draw', function (o, a) {
    const M = this.mm; if (!M) return o.apply(this, a); const v = this.v, x = v.ctx, own = Object.prototype.hasOwnProperty.call(v, 'screen'), scr = v.screen; let n = 0;
    const full = c => { x.fillStyle = c; x.fillRect(0, 0, v.c.width, v.c.height); };
    v.screen = () => { scr.call(v); if (++n !== 2) return; v.apply();
      if (M.pool > 0) for (const p of both(M)) if (this.people.includes(p) && !held(p)) { x.fillStyle = 'rgba(96,170,232,.55)'; const w = 6 + M.pool * 13; for (let j = -3; j <= 3; j++) { const k = Math.round(w * Math.sqrt(1 - j * j / 16)); x.fillRect(Math.round(p.x) - k, Math.round(p.y) + j + 1, k * 2, 1); } x.fillStyle = 'rgba(200,232,255,.8)'; x.fillRect(Math.round(p.x - w * .5), Math.round(p.y), 4, 1); x.fillRect(Math.round(p.x + w * .3), Math.round(p.y) + 2, 3, 1); }
      for (const q of M.drips) drawFx(x, 'fx_drip_0', q.x, q.y);
      for (const q of M.splash) { x.fillStyle = '#8cc8f0'; const e = q.t / .3; for (const k of [-1, 1]) x.fillRect(Math.round(q.x + k * (1 + e * 4)), Math.round(q.y - Math.sin(e * 3.1) * 3), 1, 1); }
      if (M.zzz) drawFx(x, 'fx_zzz', M.zzz.x + 10, M.zzz.y - 27 - (Math.floor(this.t * 1.5) % 2) * 2);
      if (M.phone) { const X = Math.round(M.phone.x) - 2, Y = Math.round(M.phone.y - (M.phone.seatUp || 0)) - 9; x.fillStyle = '#2b2340'; x.fillRect(X, Y, 4, 6); x.fillStyle = Math.floor(this.t * 3) % 7 ? '#9fe0ff' : '#e6f8ff'; x.fillRect(X, Y - 1, 4, 1); x.fillStyle = '#6a6484'; x.fillRect(X + 1, Y + 1, 1, 1); }
      if (M.snack) for (const p of both(M)) { const X = Math.round(p.x) - 2, Y = Math.round(p.y) - 8; x.fillStyle = '#5a3a28'; x.fillRect(X - 1, Y - 1, 6, 4); x.fillStyle = '#e8b45a'; x.fillRect(X, Y, 4, 2); }
      scr.call(v); const dk = Math.max(M.flick > this.t ? [.55, 0, .5, .1, .6, 0, 0, .3][Math.floor(this.t * 9) % 8] : 0, M.dark); if (dk) full(`rgba(18,14,40,${dk})`); };
    let r; try { r = o.apply(this, a); } finally { if (own) v.screen = scr; else delete v.screen; }
    if (M.fade > 0) { scr.call(v); full(`rgba(20,14,34,${Math.min(1, M.fade).toFixed(3)})`); } return r;
  });
}

// ================================================================ the screens
export function install(UI, HV) {
  installHouse(HV); const P = UI.prototype;
  const panel = P.renderHousePanel; P.renderHousePanel = function () {
    const r = panel.apply(this, arguments), el = $('housePanel'); if (!T || this.atHome || !el || !this.houseId || !G.owned(this.houseId)) return r;
    el.querySelectorAll('.tcard .tbtns').forEach(x => { const c = x.querySelector('[data-chat]'), t = c && c.dataset.chat, b = t && !x.parentNode.querySelector('[data-mm]') && this.mmBtn(t); if (!b) return; x.insertAdjacentHTML('beforebegin', b); x.style.marginTop = '5px'; const y = x.parentNode.querySelector('[data-mm]'); if (!y.disabled) y.onclick = () => this.mmPick(t); });
    return r;
  };
  P.mmBtn = t => { const k = button(t); if (!k) return ''; const n = daysLeft();
    return k === 'go' ? `<button class="btn small gold wide" data-mm="${t}" style="margin-top:5px" ${S.energy < R().energy ? 'disabled' : ''}>${esc(W('set'))} <span class="cost">${R().energy}</span>${uk.icon('bolt', 1)}</button>`
      : `<button class="btn small gray wide" data-mm="${t}" style="margin-top:5px;display:flex;flex-direction:column;gap:0;opacity:1;color:#4a4258;text-shadow:none" disabled><span>${esc(W('set'))}</span><small style="line-height:15px">${esc(k === 'tonight' ? W('tonight') : W('wait', { n, s: n > 1 ? 's' : '' }))}</small></button>`; };
  const sheet = P.personSheet; P.personSheet = function (t) {
    const r = sheet.apply(this, arguments); const no = T && $('mNo'), b = no && this.mmBtn(t); if (!b) return r;
    no.insertAdjacentHTML('beforebegin', b); const y = $('overlay').querySelector('[data-mm]'); if (!y.disabled) y.onclick = () => this.mmPick(t); return r;
  };
  const status = P.tenantStatus; P.tenantStatus = function (t) {
    const r = status.apply(this, arguments); if (!T) return r;
    const L = pairsOf(t).filter(x => x.v.st === 'couple' || x.v.st === 'seeing' || (x.v.st === 'enemies' && S.day - x.v.day < R().enemies_days)).map(x => `<span class="tag ${x.v.st === 'enemies' ? 'bad' : ''}">${esc(W('tag_' + x.v.st, { name: nm(x.o) }))}</span>`);
    return r + (L.length ? `<div class="tags">${L.join(' ')}</div>` : '');
  };
  const up = t => t.charAt(0).toUpperCase() + t.slice(1);
  // ---- who with?
  P.mmPick = function (a) {
    if (!canSet(a)) return this.closeModal(); uk.sfx('flip', { vol: .6 });
    const L = others(a);
    this.modal(`<h2>${esc(W('title', { name: nm(a) }))}</h2><div class="sub">${esc(W('pick'))}</div><div class="hlist">${L.map(b => { const td = G.tdef(b), q = ((F.person(b) || person(b) || {}).quirks || []).find(x => x.known && x.card), p = person(b) || {};
      return `<button class="lrow" data-who="${b}" style="width:100%;text-align:left"><span data-portrait="${b}"></span><div class="grow"><div class="row wrap"><span class="name">${esc(nm(b))}</span>${this.heartsHtml(b)}</div><div class="tags">${(td.traits || []).map(x => `<span class="tag">${esc(x)}</span>`).join('')}</div><div class="sub">${esc(up(p.job || ''))}${q ? '. ' + esc(q.card) : ''}</div></div></button>`; }).join('')}</div><button class="btn small gray wide" id="mNo" style="margin-top:6px">${esc(W('no'))}</button>`);
    this.faces($('overlay'), 56, 52); uk.deal($('overlay'), '.hlist > *'); $('mNo').onclick = () => this.closeModal();
    $('overlay').querySelectorAll('[data-who]').forEach(b => b.onclick = () => { uk.sfx('pop'); this.mmPlan(a, b.dataset.who); });
  };
  // ---- what they say about each other, whose house, and are you going?
  const says = (a, b) => {   // the two of them never say the same sentence, and it's different again after a date
    const L = [a, b].sort(), h = habit(a, b).v, used = {}, out = {}, n = [...(L[0] + L[1])].reduce((s, c) => s + c.charCodeAt(0), 0) + ((pairOf(a, b) || {}).n || 0);
    L.forEach((x, j) => { const o = L[1 - j], one = k => { const v = T.words[k].v, i = v.map((_, q) => (n + j + q) % v.length).find(q => q !== used[k] && kinOk(v[q], [x, o])); used[k] = i; return fill(v[i], { name: nm(o) }); }; out[x] = one('about_' + together(a, b)) + (h ? ' ' + one(h > 0 ? 'about_common' : 'about_clash') : ''); });
    return out;
  };
  P.mmPlan = function (a, b, lot) {
    const sit = { [a]: seatsIn(a, b) !== 'stand', [b]: seatsIn(b, a) !== 'stand' }, none = !sit[a] && !sit[b]; lot = lot || S.tenants[!sit[a] && sit[b] ? b : a].house; const away = [a, b].find(id => busyNow(id)), need = R().energy + R().watch, told = says(a, b), say = x => `<div class="row" style="gap:8px;margin-top:6px"><span data-portrait="${x}"></span><div class="grow"><div class="sub">${esc(W('says', { name: nm(x) }))}</div><div class="opsay" style="margin:0">"${esc(told[x])}"</div></div></div>`;
    const cost = n => `<span class="cost">${n}</span>${uk.icon('bolt', 1)}`;
    this.modal(`<h2>${esc(nm(a))} &amp; ${esc(nm(b))}</h2>${say(a)}${say(b)}<div class="sub" style="margin-top:8px">${esc(W('where'))}</div>
      <div class="btns">${[a, b].map(id => { const l = S.tenants[id].house; return sit[id] ? `<button class="btn small ${l === lot ? 'teal' : 'gray'}" data-at="${l}" style="flex-direction:column;gap:0">${esc(W('at', { name: nm(id) }))}<small>${esc(addr(l))}</small></button>`
        : `<button class="btn small gray" style="display:flex;flex-direction:column;gap:0;opacity:1;color:#4a4258;text-shadow:none" disabled><span>${esc(W('at', { name: nm(id) }))}</span><small>${esc(W('noseat'))}</small></button>`; }).join('')}</div>
      <button class="btn green wide" id="mmGo" style="margin-top:8px" ${away || none || S.energy < need ? 'disabled' : ''}>${esc(away ? W(busyNow(away), { name: nm(away) }) : W('watch'))} ${away ? '' : cost(need)}</button>
      <button class="btn blue wide" id="mmLater" style="margin-top:6px" ${S.energy < R().energy ? 'disabled' : ''}>${esc(W('later'))} ${cost(R().energy)}</button><button class="btn small gray wide" id="mNo" style="margin-top:6px">${esc(W('back'))}</button>`);
    this.faces($('overlay'), 56, 52); $('mNo').onclick = () => this.mmPick(a);
    $('overlay').querySelectorAll('[data-at]').forEach(x => x.onclick = () => { uk.sfx('tick'); this.mmPlan(a, b, x.dataset.at); });
    $('mmGo').onclick = () => { if (!setUp(a, b, lot, true)) return uk.sfx('nope'); uk.sfx('pop'); this.closeModal(); this.openHouse(lot); };
    $('mmLater').onclick = () => { if (!setUp(a, b, lot, false)) return uk.sfx('nope'); uk.sfx('pop'); this.closeModal(); this.toast(W('later_ok'), 'good'); this.renderHousePanel && this.houseId && this.renderHousePanel(); };
  };
  // ---- while it's on, the house's menu is the date's
  const over = P.sheetOverride; P.sheetOverride = function () {
    if (!T || this.atHome || !watching(this.houseId)) return over ? over.apply(this, arguments) : false;
    const el = $('housePanel'), d = dateNow(), H = this.house, M = H.mm, L = choices(H), left = R().helps - d.meds.length; el.innerHTML = '';
    const note = !M || d.step < 2 ? W('soon') : M.over ? W('over') : left < 1 ? W('used') : W('left', { n: left, s: left > 1 ? 's' : '' });
    const x = document.createElement('div'); x.className = 'smain'; x.innerHTML = L.map(k => `<button class="sbtn" data-help="${k}"><span>${esc(W(k))}</span></button>`).join('') + (M && !M.over && left > 0 && d.step >= 2 && canDrop(M) ? `<div class="sub" style="margin-top:8px">${esc(M.mode === 'ends' ? W(L.length ? 'drop2' : 'drop3') : W('drop', { name: nm(onChair(M).id) }))}</div>` : '')
      + `<div class="row" style="gap:8px;margin-top:8px"><span data-portrait="${d.host}"></span><span data-portrait="${d.guest}"></span><div class="grow"><div class="name">${esc(nm(d.host))} &amp; ${esc(nm(d.guest))}</div><div class="sub">${esc(note)}</div></div></div>`;
    el.appendChild(x); this.faces(el, 56, 52);
    el.querySelectorAll('[data-help]').forEach(b => b.onclick = () => { if (help(H, b.dataset.help)) this.setSheet(false); else uk.sfx('nope'); });
    this.afterSheet(); return true;
  };
  const arrow = P.renderArrow; P.renderArrow = function () { const r = arrow.apply(this, arguments), ar = $('houseArrow'); if (ar && T && !this.atHome && watching(this.houseId)) ar.classList.toggle('lit', canHelp(this.house) && !this.sheetOpen); return r; };
  // ---- how it went
  P.mmCard = function (d, r) {
    const o = { a: nm(d.a), b: nm(d.b) }; uk.sfx(r === 'enemies' ? 'nope' : r === 'nothing' ? 'tick' : 'cheer_small_B');
    this.modal(`<div class="row" style="gap:10px;justify-content:center"><span data-portrait="${d.a}"></span><span data-portrait="${d.b}"></span></div><h2 style="text-align:center;margin-top:6px">${esc(W('r_' + r))}</h2><div class="sub" style="text-align:center">${esc(W('s_' + r, o))}</div><button class="btn green wide" id="mNo" style="margin-top:8px">${esc(W('ok'))}</button>`);
    this.faces($('overlay'), 56, 52); $('mNo').onclick = () => { this.closeModal(); if (this.houseId) this.renderHousePanel(); };
  };
}
