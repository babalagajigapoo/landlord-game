// Owning a business: who owns it, who works there and when, what's broken, and (once a day) what it made.
// Saved in S.biz.<id>, which isn't there until the player owns something, so an old save is the same as ever.
//   S.biz.diner = { own: true, day, paid, staff: [{ id, job: 'cook'|'counter', when: 'am'|'pm', skill, pay, since, days }], broken: ['toaster'], log: [last 14 days] }
// The rules (jobs, shifts, pay, prices) are in data/biz/<id>.json under "own". Nothing in here draws anything.
import { D, S } from '../game.js';
import * as G from '../game.js';
import * as F from '../folk.js';
import * as SH from './shelf.js';
import * as DL from './deals.js';
import * as SG from './signs.js';
import * as PG from './program.js';
import * as UP from './ups.js';
import { say } from '../words.js';

const RULES = {};                                  // id -> data/biz/<id>.json, loaded once at the start (atWork is asked for every person, every second)
export const LIST = ['diner', 'store', 'laundry', 'wash', 'club'];
export async function load(base = 'data/biz/') { await Promise.all(LIST.map(async id => { try { const r = await fetch(base + id + '.json'); if (r.ok) RULES[id] = await r.json(); } catch (e) { console.warn('business rules', id, e); } }));
  for (const id in RULES) { const B = O(RULES[id]).buy; if (B && B.from_name && G.TEXTERS) G.TEXTERS[B.from] = B.from_name; }   // the name on the owner's texts when their id isn't it (the store: hyunwoo is Mr. Baek)
  return RULES; }
export const rules = id => RULES[id] || null;
export const setRules = (id, R) => { RULES[id] = R; };
const O = R => (R && R.own) || {};

// ---------------------------------------------------------------- the save
export const rec = id => (S && S.biz && S.biz[id]) || null;
export const owns = id => !!(rec(id) || {}).own;
export function start(id, paid) {                  // the player gets it: the people who already work there come with it, at their own pay
  const R = RULES[id], h = G.hour(); if (!S.biz) S.biz = {};
  S.biz[id] = { own: true, day: S.day, paid: paid || 0, staff: (O(R).comes_with || []).filter(w => here(R, w.id)).map(w => ({ id: w.id, job: w.job, when: w.when, skill: crewOf(R, w.id).skill, pay: w.pay, since: S.day, days: 0, from: h > shift(R, w.when).hours[0] ? [S.day, h] : null })), broken: [], log: [] };
  return S.biz[id];
}
// somebody with other jobs isn't in every day (the Squeegee Kid: about two days in three, always the same days in the same game). Not in, not paid
export const showsUp = (R, id, d = S.day) => { const c = crewOf(R, id); return !c || !c.shows || num(id + '|' + d + '|' + (S.seed || 1)) < c.shows; };
// what somebody will do there. Dave only ever takes the vacuum job
export const jobFor = (R, id, job) => { const c = crewOf(R, id); return c && c.only && !c.only.includes(job) ? c.only[0] : job; };
const crewOf = (R, id) => ((R && R.crew) || []).find(w => w.id === id) || null;
// somebody from the business itself (Hal, Mags) always counts as in town; a tenant has to live somewhere
// (Kip 2026-12-23) crew who retire when it's sold (Hal) are gone once it's yours: never on the staff, the roster or the hiring list again
const gone = (R, id) => !!(R && owns(R.id) && (crewOf(R, id) || {}).retires);
const here = (R, id) => (S.tenants || {})[id] ? !!S.tenants[id].house : !!crewOf(R, id) && !gone(R, id);
export function staff(id) { const b = rec(id), R = RULES[id]; return b && Array.isArray(b.staff) ? b.staff.filter(w => w && here(R, w.id)) : []; }

// ---------------------------------------------------------------- shifts
export const shift = (R, when) => (O(R).shifts || {})[when] || null;
// the shifts there are to work. Nights only once the Open All Night sign is up (shifts.night.needs)
export const shiftsOf = R => Object.keys(O(R).shifts || {}).filter(k => { const n = O(R).shifts[k].needs; return !n || (owns(R.id) && UP.has(rec(R.id), n)); });
export const whenIs = (R, h) => shiftsOf(R).find(k => { const [a, b] = O(R).shifts[k].hours; return h >= a && h < b; }) || null;
// somebody on nights has one night off a week (w.off, 'mon'), a quiet one, and not the same one as anybody else there. So they're home one night like they always were
const wd3 = d => String(G.weekday(d || 1)).toLowerCase().slice(0, 3), late = (R, when) => !!(shift(R, when) || {}).needs;
const comesIn = (R, w, d = S.day) => showsUp(R, w.id, d) && !(w.off && late(R, w.when) && w.off === wd3(d));
const nightOff = (b, who) => { const used = b.staff.filter(w => w.id !== who && w.off).map(w => w.off), L = ['mon', 'tue', 'sun', 'wed', 'thu'].filter(k => k !== wd3(S.day)); return L.find(k => !used.includes(k)) || L[0]; };
const onNights = (R, b, w) => { if (late(R, w.when)) { w.off = nightOff(b, w.id); w.nights = S.day; } else { delete w.off; delete w.nights; } return w; };
// when it shuts: 21, or 30 (six in the morning) on a night somebody's working
export function closes(id) { const R = RULES[id], b = rec(id); if (!R) return 24; const k = b && b.own && Object.keys(O(R).shifts || {}).find(q => late(R, q) && UP.has(b, shift(R, q).needs)); return k && !shutToday(id) && staff(id).some(w => w.when === k && comesIn(R, w)) ? shift(R, k).hours[1] : R.hours[1]; }
// who's at work at this hour. Before the player owns it: the business's own people, at the hours they keep
export function rosterAt(id, h = G.hour()) {
  const R = RULES[id]; if (!R || shutToday(id)) return [];
  if (!owns(id)) return (R.crew || []).filter(w => here(R, w.id) && showsUp(R, w.id) && (!w.hours || (h >= w.hours[0] && h < w.hours[1]))).map(w => Object.assign({}, w));
  const now = whenIs(R, h); return staff(id).filter(w => w.when === now && comesIn(R, w)).map(w => worker(R, w));
}
// is there anybody to open up with, at an hour it would be open?
export function isOn(id, h = G.hour()) { const R = RULES[id]; return !R || h < R.hours[0] || h >= closes(id) || rosterAt(id, h).length > 0; }
function worker(R, w) {
  const c = crewOf(R, w.id), J = O(R).jobs[w.job] || {}; if (c) return Object.assign({}, c, { skill: w.skill, roles: c.lead && J.roles ? [c.lead, ...J.roles.filter(r => r !== c.lead)] : J.roles || c.roles });
  return { id: w.id, name: firstName(w.id), voice: 'staff', hush: true, roles: J.roles || ['*'], skill: w.skill };
}
// one place at a time: is this person at work right now? (the houses, the map and the line at the counter all ask)
export function atWork(who, h = G.hour()) {
  if (!S || !(S.tenants || {})[who]) return null; const n = G.isNight();
  for (const id in RULES) { const R = RULES[id], z = closes(id); if (h < R.hours[0] || h >= z || (n && z <= R.hours[1])) continue; if (rosterAt(id, h).some(w => w.id === who)) return id; }
  return ext.also ? ext.also(who, h) : null;                 // (Ziggy at the prize counter: js/arcade/room.js)
}
// somebody who works nights: 'over' = on the way home (they hand over in the morning and they're back by eight), 'asleep' = in bed in the daytime,
// 'off' = the evening of their night off, when they're still up. null = their day's their own, and so is everybody else's
export const HOME_BY = 8, UP_TILL = 26;
export function nightState(who, h = G.hour()) {
  if (!S || !S.biz) return null;
  for (const id in S.biz) { const R = RULES[id], w = R && owns(id) && (S.biz[id].staff || []).find(q => q.id === who); if (!w || !w.off || !late(R, w.when)) continue;
    if (h >= shift(R, w.when).hours[0]) return comesIn(R, w) ? null : 'off'; const [a, z] = shift(R, w.when).sleep; return w.nights < S.day && comesIn(R, w, S.day - 1) && h >= a && h < z ? (h < HOME_BY ? 'over' : 'asleep') : null; }
  return null;
}
// who worked last night
export const lastNight = id => { const R = RULES[id]; return staff(id).filter(w => w.off && late(R, w.when) && w.nights < S.day && comesIn(R, w, S.day - 1)).map(w => w.id); };
// want: where their own day has them right now
export function dayUse(who, want, h = G.hour()) { const k = nightState(who, h); return k === 'over' ? 'away' : k === 'asleep' ? 'bed' : k === 'off' && want === 'bed' && h < UP_TILL ? 'couch' : want; }
export const placeName = id => (RULES[id] || {}).name || '';

// ---------------------------------------------------------------- buying one (Kelly 2026-12-23; switched on one at a time with own.buy.on: the laundromat first, Kip 12-23)
// Each is on offer from its level (own.buy.level), and opens when your houses bring in its rent step a week (own.buy.rent_week): laundromat 2,000, store 5,000, diner 8,500, car wash 12,000, the club 16,000.
// You own it whole, and nobody buys it back off you (Lonnie: "No, it's mine"). The scenes (Hal retires, Inez sits down, the car wash note) are Moss's: own.buy.text (the owner's texts, the morning
// it's first on offer), own.buy.paper (the next morning's headline), and in <id>_lines.txt the menu's buy_notyet and what they say when you walk in ([<who>_walkin])
export const ext = { rent: null };                 // a test can say what the houses bring in
export const rentWeek = () => ext.rent != null ? ext.rent : Math.round((S && S.owned || []).reduce((a, id) => { const r = G.rentFor(id) || 0; return a + (r ? Math.max(0, r - G.EXTRA.asks(id)) : 0); }, 0));      // (what the extras add doesn't count, Patty)
const lvl = () => Math.max(1, (S && S.level) || 1);
export function buyGate(id) {
  const R = RULES[id], B = O(R).buy || {}, need = +B.rent_week || 0, price = +B.price || 0, have = rentWeek();
  if (!R || !B.on || owns(id) || lvl() < (+B.level || 0)) return { on: false, open: false, need, have, price, line: '' };
  const open = have >= need;
  return { on: true, open, need, have, price, poor: S.cash < price, line: open ? '' : say('bizNeeds', G.fmtMoney(need), G.fmtMoney(have)) };
}
// you buy it: the money, the people who work there come with it, and tomorrow's paper. null if you can't yet
export function buy(id) {
  const g = buyGate(id), R = RULES[id], B = O(R).buy || {}; if (!g.on || !g.open || S.cash < g.price || G.MONEY.stop()) return null;
  G.addCash(-g.price); const b = start(id, g.price); b.bought = S.day;
  if (B.paper && B.paper.head) { if (!S.lgHeads) S.lgHeads = []; S.lgHeads.push({ day: S.day, head: B.paper.head, sub: B.paper.sub || '' }); }      // (the legends' paper queue: it's the front page tomorrow)
  (S.bizOffer = S.bizOffer || {})[id] = (S.bizOffer || {})[id] || S.day; G.did('bought_biz', { biz: id }); return b;
}
// the morning it's first on offer, its owner texts you (once a game)
function offers(d) {
  for (const id of LIST) {
    const R = RULES[id], B = O(R).buy; if (!R || !B || !B.on || owns(id) || lvl() < (+B.level || 0) || (S.bizOffer || {})[id]) continue;
    (S.bizOffer = S.bizOffer || {})[id] = d; if (B.from && (B.text || []).length && G.bizText) G.bizText(B.from, B.text, B.lead);   // (lead: the car wash's is a note under your door)
  }
}
// the ones you could buy, in their rent order
export const forSale = () => LIST.filter(id => buyGate(id).on).sort((a, b) => buyGate(a).need - buyGate(b).need);
export const jobOf = who => { for (const id in RULES) { const w = owns(id) && staff(id).find(q => q.id === who); if (w) return Object.assign({ biz: id }, w); } return null; };

// ---------------------------------------------------------------- who can be hired
export const firstName = id => { for (const b in RULES) { const w = crewOf(RULES[b], id); if (w) return w.name; } const p = (F.person && F.person(id)) || {}, c = (D.game.cast || {})[id] || {}; return String(c.name || p.name || (G.tdef(id) || {}).name || id).split(' ')[0]; };
// Nobody under 18 ever works anywhere. Somebody counts as a grown-up only if the game knows it: an age of 18 or more, or a name on the
// list in the rules file (the people written by hand, all read and checked). Not sure means no.
export function grownUp(R, id) {
  const c = (D.game.cast || {})[id] || {}, p = (F.person && F.person(id)) || {};
  if (F.isMinor(id) || c.child || p.minor) return false;
  const age = [c.age, p.age].filter(a => a != null); if (age.length) return age.every(a => +a >= 18);
  return (O(R).grown || []).includes(id);
}
// legends never work here: Phil, the Baileys, Hannah, Alexis and Pablo by name, and the rest because they come and go (and one's a monkey)
const legend = id => /^lg_/.test(id) || !!((D.game.cast || {})[id] || {}).legend || F.isProtected(id) || F.dressed(id);
export function mayWork(R, id) { const st = (S.tenants || {})[id]; return !!st && !!st.house && !!G.tdef(id) && !legend(id) && grownUp(R, id) && !(ext.bars && ext.bars(R, id)); }      // (ext.bars: js/hiretenants.js, Sutton)
// which shifts fit around the day they already have (their own job, their sleep)
const overlap = (id, uses, a, b) => {
  const t = G.tdef(id); if (!t || !t.routine) return 0; const H = t.routine_hours || t.routine.map((_, i) => i * 24 / t.routine.length); let n = 0;
  for (let h = a; h < b; h += .25) { let bi = -1, bh = -1, mi = 0, mh = -1; H.forEach((v, i) => { if (v <= h && v > bh) { bh = v; bi = i; } if (v > mh) { mh = v; mi = i; } }); if (uses.includes(t.routine[bi >= 0 ? bi : mi])) n += .25; } return n;
};
// is there a kid at home? They aren't left on their own all night, so nobody they live with works nights
export function kidsAt(id) { const st = (S.tenants || {})[id]; return !!st && !!st.house && Object.keys(S.tenants).some(t => S.tenants[t] && S.tenants[t].house === st.house && (F.isClean(t) || F.isMinor(t) || !!((D.game.cast || {})[t] || {}).child || !!((F.person && F.person(t)) || {}).minor)); }
export function freeFor(R, id) {
  const c = crewOf(R, id), all = shiftsOf(R); if (c && c.hours) return all.filter(k => shift(R, k).hours[0] >= c.hours[0] - .1 && shift(R, k).hours[0] < c.hours[1]);
  const kids = kidsAt(id); return all.filter(k => { const [a, b] = shift(R, k).hours; return !(kids && late(R, k)) && overlap(id, ['away'], a, b) <= 2.5 && (late(R, k) ? overlap(id, ['away'], ...shift(R, k).sleep) <= 2.5 : overlap(id, ['bed'], a, b) <= 3); });      // (nights: they'll sleep in the daytime, so that has to be free too)
}
// how good somebody is at a job: their own number for each job (always the same), a bit more if they already do something like it.
// Only that. Looks, size, age and anything else about a person never count
const num = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const tagsOf = id => { const p = (F.person && F.person(id)) || {}, J = p.jobId && F.PM && F.PM.PM && (F.PM.PM.jobs || {})[p.jobId]; return ((J && J.tags) || []).join(' ') + ' ' + String(((D.game.cast || {})[id] || {}).job || '').toLowerCase(); };
export function skillAt(R, id, job) {
  const c = crewOf(R, id); if (c) return c.skill; const J = O(R).jobs[job] || {};
  return Math.round(Math.min(.85, .4 + .28 * num(id + '|' + job + '|' + (S.seed || 1)) + (J.like && new RegExp(J.like).test(tagsOf(id)) ? .15 : 0)) * 100) / 100;
}
export const stars = s => Math.max(1, Math.min(5, Math.round((s - .3) / .14)));
// the least they'd do it for. Better at it, a bit more. The same for everybody, however well you get on
export function asks(R, id, job, when) { const n = (shift(R, when) || {}).pay || 1, c = ((O(R).comes_with || []).find(w => w.id === id)) || null; if (c && c.job === job) return n > 1 ? Math.round((c.least || c.pay) * n / 2) * 2 : c.least || c.pay; const J = O(R).jobs[job]; return Math.round((J.pay + (stars(skillAt(R, id, job)) - 3) * (O(R).per_star || 4)) * n / 2) * 2; }      // (nights pay a bit more)
export function payRange(R, id, job, when) { const a = asks(R, id, job, when); return [a, Math.round(a * (O(R).pay_top || 1.4) / 2) * 2]; }
// why somebody can't, in a word the menu has a line for: 'busy' (their own day), 'asleep' (they sleep through it), 'both' (some of each)
export function whyNot(R, id) {
  if (freeFor(R, id).length) return null; const w = shiftsOf(R).map(k => { const [a, b] = shift(R, k).hours; return overlap(id, ['away'], a, b) > 2.5 || late(R, k) ? 'busy' : 'asleep'; }); return w.every(x => x === w[0]) ? w[0] : 'both';
}
// everybody who could be asked: tenants in your own houses, and whoever came with the place and was let go. Not free = shown, with why
export function canHire(id) {
  const R = RULES[id], out = []; if (O(R).fixed) return out;                    // the dance club: they came with it, and they stay
  const on = new Set(LIST.flatMap(b => (owns(b) ? staff(b) : []).map(w => w.id)));
  for (const t of Object.keys(S.tenants || {})) if (!on.has(t) && mayWork(R, t) && (G.owned(S.tenants[t].house) || crewOf(R, t))) out.push({ id: t, free: freeFor(R, t), why: whyNot(R, t) });
  for (const w of R.crew || []) if (!on.has(w.id) && !(S.tenants || {})[w.id] && !w.retires) out.push({ id: w.id, free: shiftsOf(R) });
  return out;
}
export const mostOn = (R, when) => (shift(R, when) || {}).most || O(R).per_shift || 3;
export const roomOn = (id, when, but) => staff(id).filter(w => w.when === when && w.id !== but).length < mostOn(RULES[id], when);
// hire(biz, who, { job, when, pay }) -> { ok } or { ok: false, why }. Also how somebody already there changes job, shift or pay
export function hire(id, who, o) {
  const R = RULES[id], b = rec(id); if (!owns(id)) return { ok: false, why: 'owner' };
  const old = b.staff.find(w => w.id === who), c = crewOf(R, who);
  if (!old && (O(R).fixed || !(c && !(S.tenants || {})[who]) && !mayWork(R, who))) return { ok: false, why: 'who' };
  if (!old && c && c.retires) return { ok: false, why: 'who' };      // Hal retired
  if (!old && jobOf(who)) return { ok: false, why: 'busy' };
  if (!O(R).jobs[o.job] || !shiftsOf(R).includes(o.when) || jobFor(R, who, o.job) !== o.job) return { ok: false, why: 'job' };
  if (!(c && !(S.tenants || {})[who]) && !freeFor(R, who).includes(o.when)) return { ok: false, why: 'hours' };
  if (!roomOn(id, o.when, who)) return { ok: false, why: 'full' }; const h = G.hour(), begun = k => h > shift(R, k).hours[0];
  const [lo, hi] = payRange(R, who, o.job, o.when), pay = Math.round(+o.pay); if (!(pay >= lo)) return { ok: false, why: 'pay', least: lo };
  // a shift already begun today is paid as it was agreed, whatever changes now
  if (old && begun(old.when)) { if (old.when !== o.when) owe(b, wageToday(R, old)); else if (pay < old.pay) owe(b, wageToday(R, old) - wageToday(R, Object.assign({}, old, { pay }))); }
  if (old && old.when !== o.when) { old.from = begun(o.when) ? [S.day, h] : null; old.when = o.when; onNights(R, b, old); }
  if (old) { if (old.job !== o.job) old.skill = skillAt(R, who, o.job); Object.assign(old, { job: o.job, when: o.when, pay: Math.min(pay, hi) }); }
  else { const w = { id: who, job: o.job, when: o.when, skill: skillAt(R, who, o.job), pay: Math.min(pay, hi), since: S.day, days: 0, from: begun(o.when) ? [S.day, h] : null }; b.staff.push(late(R, o.when) ? onNights(R, b, w) : w); }
  return { ok: true };
}
export function letGo(id, who) { const b = rec(id), R = RULES[id]; if (!b || O(R).fixed) return false; const w = b.staff.find(q => q.id === who); if (w && G.hour() > shift(R, w.when).hours[0]) owe(b, wageToday(R, w)); const n = b.staff.length; b.staff = b.staff.filter(w => w.id !== who); return b.staff.length < n; }

// ---------------------------------------------------------------- the money, once a day (never from watching)
// morning() works out the day that just ended: how many people came, how many the staff could feed, food, bills, wages, and what's left.
// Everybody who worked gets paid, always: out of the till first, then out of your wallet. If neither covers it the rest is owed, it's paid
// before anything else, and the place stays shut till it is, so nobody ever works for nothing. Your money never goes below zero.
const M = R => O(R).money || {};
const owe = (b, n) => { b.owed = Math.round((b.owed || 0) + Math.max(0, n)); };
// how much of today's shift somebody is there for (hired halfway through = half of it, for half the pay)
const share = (R, w, d) => { if (!comesIn(R, w, d)) return 0; const [a, z] = shift(R, w.when).hours, f = w.from && w.from[0] === d ? w.from[1] : a; return Math.max(0, Math.min(1, (z - f) / (z - a))); };
const wageToday = (R, w) => shutToday(R.id) ? 0 : Math.round(w.pay * share(R, w, S.day));
// how busy an hour is (1 = an ordinary one). The view uses the same numbers, so a day that looks busy is one
export function busyAt(h, d = S.day, R = null) {
  if (h >= 21 && R && UP.hasUps(R) && UP.nights(rec(R.id))) return UP.busyNight(R, h, d);
  const C = M(R).curve; if (C) return curve(C, h, d) * (SG.hasSigns(R) ? SG.effect(R, rec(R.id), d).draw : 1); const wd = String(G.weekday(d || 1)).toLowerCase(), w = G.weatherOn(d || 1), at = (c, s) => Math.exp(-((h - c) * (h - c)) / (2 * s * s));
  let b = .45 + 1.1 * at(8.5, 1.3) + 1.3 * at(12.5, 1.1) + .75 * at(18, 1.4); if (/^sun/.test(wd)) b += .9 * at(11.75, .8); if (/^sat/.test(wd)) b *= 1.2; if (w === 'rain' || w === 'snow') b *= .7;
  const lv = (S.diner && S.diner.level) || 1; return Math.max(.3, b * (1 + Math.min(.4, (lv - 1) * .05)));
}
// a business with its own hours of the day: base, and the rushes as [hour, how long, how much]
function curve(C, h, d) { const wd = String(G.weekday(d || 1)).toLowerCase().slice(0, 3), w = G.weatherOn(d || 1); let b = C.base; for (const [c, s, k] of C.rush) b += k * Math.exp(-((h - c) * (h - c)) / (2 * s * s)); return Math.max(.3, b * ((C.days || {})[wd] || 1) * ((C.weather || {})[w] || 1) * (C.after && SG.wet(d - 1) && !SG.wet(d) ? C.after : 1) * (C.pollen && SG.pollen(d) ? C.pollen : 1)); }
// most customers are your own tenants, so full houses fill the place
export function regularsK(R) { const m = M(R), n = Object.keys(S.tenants || {}).filter(t => S.tenants[t].house && G.owned(S.tenants[t].house)).length; return Math.min(m.most, m.town + m.per_tenant * n); }
// how much a shift can handle, in ordinary hours' worth of customers. Measured from the view itself (test/cap.html), so it matches what you see
const CAN = [[0, 0], [.24, .07], [.42, .28], [.68, .3]];
export function canServe(list, R = null) { const T = O(R).can || CAN, n = Math.min(T.length - 1, list.length); if (!n) return 0; const s = list.reduce((a, w) => a + w.skill, 0) / list.length; return T[n][0] + T[n][1] * s; }
// how full a whole day is, next to an ordinary one (1). For what sells off the shelf you pick
export function busyDay(R, d) { let a = 0, n = 0; for (let h = R.hours[0]; h < R.hours[1]; h++, n++) a += busyAt(h + .5, d, R); return regularsK(R) * a / n; }
// one day, worked out without changing anything
export function dayOf(id, d = S.day, crew = staff(id)) {
  const R = RULES[id], m = M(R), b = rec(id), k = regularsK(R) * Math.pow(m.broken_k || .92, (b.broken || []).length), P = DL.hasDeals(R) ? DL.pile(R, b, d) : null, E = SG.hasSigns(R) ? SG.effect(R, b, d) : null, N = PG.hasProgram(R) ? PG.effect(R, b, d) : null, Q = UP.forDay(R, b, d); let fed = 0, came = 0, wages = 0, till = 0; const by = {}, sold = {};
  for (const when of shiftsOf(R)) {
    const [a, z] = shift(R, when).hours, on = crew.filter(w => w.when === when && comesIn(R, w, d)); let c = 0, f = 0, wait = 0; if (late(R, when) && !on.length) { by[when] = { came: 0, fed: 0, wages: 0 }; continue; }      // (the sign's up and nobody's on: it shuts at nine)
    for (let h = a; h < z; h += .5) { const here = on.filter(w => !w.from || w.from[0] !== d || w.from[1] <= h), want = busyAt(h + .25, d, R) * k * .5 * (N ? N.draw : 1); c += want;
      if (Q) { const q = Q.at(h), w = (want + wait) * .97, g = Math.max(0, Math.min(w, canServe(here, R) * .5 * Q.quick / q.slow)), n = g * m.per_hour; wait = (w - g) * Q.wait; f += g; till += n * m.spend * q.k; for (const k in q.n) sold[k] = (sold[k] || 0) + n * q.n[k]; sold._ = (sold._ || 0) + n * q.none; continue; }      // what you've bought: a better board, a quicker kitchen, and people who don't mind the wait (ups.js)
      const jobs = P && when === 'am' ? DL.work(R, P, here, m.per_hour, want * 2) : 0; f += Math.max(0, Math.min(want * .97, canServe(here, R) * .5 * (E ? E.quick : 1)) - jobs); }
    by[when] = { came: Math.round(c * m.per_hour), fed: Math.round(f * m.per_hour), wages: on.reduce((q, w) => q + Math.round(w.pay * share(R, w, d)), 0) }; came += by[when].came; fed += by[when].fed; wages += by[when].wages;
  }
  if (b.help && b.help.day === d && crew.length) { const q = by[b.help.when]; q.fed += b.help.fed; fed += b.help.fed; if (q.fed > q.came) { came += q.fed - q.came; q.came = q.fed; } }      // you helped out: a few more got fed
  const free = E && crew.length ? SG.back(R, b, d) : 0; if (free) fed -= Math.round(Math.min(fed, free * SG.crowd(R)));      // it rained, so they're back for the free one, and in line ahead of somebody who'd pay
  if (Q && b.help && b.help.day === d && crew.length) till += b.help.fed * m.spend; const took = Math.round(Q ? till : fed * m.spend * (E ? E.price : N ? N.price : 1)), food = E ? Math.round((fed * E.soap + free) * m.spend * m.food) : Math.round(took * m.food), bills = crew.length ? m.bills : 0, r = { day: d, came, fed, took, food, bills, wages, net: took - food - bills - wages, by };
  if (Q) { if (by.night && by.night.fed) { r.night = by.night.fed; r.bills += UP.nightBills(R); r.net -= UP.nightBills(R); } if (Q.quarters) { r.juke = Math.round(fed * Q.quarters); r.net += r.juke; } r.dishes = {}; for (const k in sold) r.dishes[k] = Math.round(sold[k]); }
  if (m.machines) { const L = Object.keys(R.machines || {}).filter(x => R.machines[x].good); r.mach = crew.length ? Math.round(m.machines * regularsK(R) * L.filter(x => !(b.broken || []).includes(x)).length / Math.max(1, L.length)) : 0; r.net += r.mach; }      // the ones outside, after what goes in them
  { const u = crew.length ? UP.perDay(R, b) : 0; if (u) { r.ups = Math.round(u * regularsK(R)); r.net += r.ups; } }      // what you've bought for it, all of it together (ups.js perDay)
  if (SH.hasShelf(R)) { r.sold = SH.sells(R, b, d, busyDay(R, d), came ? Math.min(1, fed / came) : 0); r.shelf = SH.money(R, b, r.sold); r.net += r.shelf; }
  if (free) r.free = free;
  if (N) { r.fog = crew.length ? N.cost : 0; r.net -= r.fog; }      // "Atmosphere"
  if (P && P.length) { const j = DL.money(R, P); r.jobs = j.jobs; r.paid = j.paid; r.food += j.soap; r.net += j.paid - j.soap; }      // the standing jobs, for what got done by the end of the morning
  return r;
}
// ---------------------------------------------------------------- helping out (help.js): once a day, a short round on the floor
export const helpRules = R => O(R).help || null;
// '' = go ahead, 'done' = already today, 'tired' = no energy left, null = not on offer (not yours, shut, or nearly closing)
export function canHelp(id) {
  const R = RULES[id], q = R && O(R).help, b = rec(id); if (!q || !owns(id) || G.isNight() || G.hour() > R.hours[1] - .5 || !rosterAt(id).length) return null;
  return b.help && b.help.day === S.day ? 'done' : S.energy < q.energy ? 'tired' : '';
}
// what a round did: n things done -> more people fed today, and the people on this shift get a bit quicker, for good
export function helped(id, n) {
  const R = RULES[id], q = O(R).help, b = rec(id), when = whenIs(R, G.hour()), fed = Math.min(q.most, Math.round(n * q.each)), crew = [];
  if (canHelp(id) == null || (b.help && b.help.day === S.day)) return { fed: 0, crew, names: [] }; b.help = { day: S.day, when, n, fed };
  for (const w of staff(id)) if (w.when === when && w.skill < .95 && (!q.who || q.who.includes(w.id))) { w.skill = Math.round(Math.min(.95, w.skill + q.learn * Math.min(1, n / q.full)) * 1000) / 1000; crew.push(w.id); }
  return { fed, crew, names: crew.map(firstName) };
}
// the start of a new day d: settle yesterday, then see who's coming in today. Adds a line to the morning's news
export function morning(d, news, rnd = Math.random) {
  offers(d);
  for (const id of LIST) {
    const R = RULES[id], b = rec(id); if (!R || !b || !b.own || b.done >= d - 1) continue; b.done = d - 1; const m = M(R);
    let owed = b.owed || 0, r = { day: d - 1, came: 0, fed: 0, took: 0, food: 0, bills: 0, wages: 0, net: 0 };
    if (b.shut !== d - 1) r = dayOf(id, d - 1, b.staff); if (b.day === d - 1) { r.net += r.bills; r.bills = 0; }   // (Hal had paid the bills the day you got it)
    const all = r.net - owed, pay = Math.max(all, -Math.max(0, S.cash)); if (pay) G.addCash(pay); b.owed = Math.round(pay - all);
    const by = {}; for (const x in r.sold || {}) if (r.sold[x]) by[b.slots[x].k] = (by[b.slots[x].k] || 0) + r.sold[x]; const put = SH.hasShelf(R) ? SH.morning(R, b, d, r.sold) : null; if (DL.hasDeals(R)) DL.morning(R, b, d); if (SG.hasSigns(R)) SG.morning(R, b, d, r.fed); if (PG.hasProgram(R)) PG.morning(R, b, d); if (r.sold) r.sold = by;
    r.wages += owed; r.net = Math.round(pay); delete r.by; for (const q of b.log || []) delete q.dishes; b.log = (b.log || []).concat(r).slice(-14);
    const ran = b.shut !== d - 1; b.staff = staff(id);                // (somebody who moved away yesterday was still paid for it, above)
    if (ran) for (const w of b.staff) {                 // they get a little better at it, quicker on good money, and they like having the job
      const glad = Math.min(1, Math.max(0, w.pay / Math.max(1, asks(R, w.id, w.job, w.when)) - 1) / .3); w.days = (w.days || 0) + 1; w.from = null; w.skill = Math.round(Math.min(.95, w.skill + m.learn * (1 + glad)) * 1000) / 1000;
      if ((S.tenants || {})[w.id] && G.owned(S.tenants[w.id].house)) G.addPts(w.id, glad >= .6 ? 2 : 1);
    }
    // something breaks now and then
    if (ran && rnd() < m.break_a_day) { const L = Object.keys(R.machines || {}).filter(x => !(b.broken || []).includes(x) && !UP.replaced(R, b, x)); if (L.length > 2) (b.broken = b.broken || []).push(L[Math.floor(rnd() * L.length)]); }
    // can today's wages be paid even if hardly anybody comes in? If not, it stays shut today and nobody's asked to work
    const bill = b.staff.reduce((a, w) => a + w.pay, 0) + m.bills; b.shut = b.owed > 0 || S.cash < bill * (m.cushion || .5) ? d : null;
    if (news && (r.took || r.wages)) news.push({ t: r.net >= 0 ? 'good' : 'bad', biz: id, text: `${R.name}: ${r.fed} ${m.did || 'fed'}, ${r.net < 0 ? 'down ' + G.fmtMoney(-r.net) : G.fmtMoney(r.net) + ' for you'} after wages.` });
    if (put) b.put = Object.assign({ day: d }, put);
  }
}
export const shutToday = id => !!(rec(id) || {}).shut && rec(id).shut === S.day;
// it stayed shut because there wasn't enough for wages: once there is, it can open for the rest of the day (and only that part is paid)
export const toOpen = id => { const R = RULES[id], b = rec(id); return (b.owed || 0) + Math.ceil((b.staff.reduce((a, w) => a + w.pay, 0) + M(R).bills) * (M(R).cushion || .5)); };
export function reopen(id) {
  const R = RULES[id], b = rec(id), h = G.hour(); if (!shutToday(id) || S.cash < toOpen(id)) return false; if (b.owed) { G.addCash(-b.owed); b.owed = 0; }
  b.shut = null; for (const w of b.staff) w.from = h > shift(R, w.when).hours[0] ? [S.day, h] : null; return true;
}
export const fixCost = (R, m) => ((M(R).fix || {})[m]) || 40;
export function fixIt(id, m) { const R = RULES[id], b = rec(id), c = fixCost(R, m); if (!b || !(b.broken || []).includes(m) || S.cash < c) return false; G.addCash(-c); b.broken = b.broken.filter(x => x !== m); b.spent = (b.spent || 0) + c; return true; }
