// New tenants: list an empty house at a rent you pick, applicants turn up, you pick or pass,
// they move in, live there, text, pay, and leave when their lease runs out (or sooner if they're miserable).
import { D, S } from './game.js';
import * as G from './game.js';
import * as R from './rep.js';
import { hash } from './clock.js';
import * as LV from './levels.js';
import * as F from './folk.js';
import * as FX from './fix/fixup.js';
import * as LG from './legends.js';

export const LEVELS = { low: { k: 0.85, name: 'Low', apps: [2, 3] }, fair: { k: 1, name: 'Fair', apps: [1, 3] }, greedy: { k: 1.3, name: 'Greedy', apps: [0, 2] } };
const COND = { loved: 1.1, decent: 1, tired: 0.92, rough: 0.8, wreck: 0.62 };
export const households = () => (D.people && D.people.households) || [];
export const hhDef = id => households().find(h => h.id === id) || G.NOTICE.hh(id);   // (notice.js: one of the five, asking to come back)

// a fair weekly rent for a house: what the street pays, by its condition, rounded to $5
export function fairRent(lotId) {
  if (FX.on && FX.isHouse(lotId)) return FX.rentFor(lotId);      // Fix It Up: the house as it is today (an untouched one: as before, give or take its parts)
  const l = G.lot(lotId);
  return Math.max(60, Math.round((l.rent || 300) * 0.66 * (COND[l.condition] || 0.92) / 5) * 5);
}
export const asking = (lotId, level) => Math.round(fairRent(lotId) * LEVELS[level || 'fair'].k / 5) * 5;
export function isEmpty(lotId) { return G.owned(lotId) && !G.tenantsIn(lotId).length && G.lot(lotId).kind !== 'shop' && !(S.weekly && S.weekly.at && S.weekly.at[lotId]); }      // (rented by the week isn't empty, Delia)

function st() {
  if (!S.listed) S.listed = {};
  if (!S.apps) S.apps = [];
  if (!S.hh) S.hh = {};
  if (!S.hhGone) S.hhGone = {};
  return S;
}
// how many empty houses can be listed at once: 2, then 3 at Level 3, 4 at Level 6 (LV.listSlots)
export const listedCount = () => Object.keys(st().listed).filter(id => isEmpty(id) && !st().listed[id].friend).length;   // a house a leaving tenant's friend already wants doesn't use up a listing
export const canList = lotId => !!st().listed[lotId] || listedCount() < LV.listSlots();
export function list(lotId, level) {
  st(); const was = S.listed[lotId];
  if (!was && !canList(lotId)) return false;
  S.listed[lotId] = { level, day: S.day };
  dropApps(a => a.lot === lotId && a.rentLevel !== level);
  if (!was || was.level !== level) {
    if (level === 'low') R.add(2, 'kind', `Listed ${G.lot(lotId).address} cheap`);
    else if (level === 'fair') R.add(1, 'fair', `Listed ${G.lot(lotId).address} at a fair rent`);
    else R.add(-3, 'gouger', `Listed ${G.lot(lotId).address} at a greedy rent`);
  }
  // the first applicant turns up the same day, so listing feels like something happened
  if (!S.apps.some(a => a.lot === lotId)) addApplicants(lotId, 1);
  G.save(); G.emit('change');
  return true;
}
export function unlist(lotId) { st(); delete S.listed[lotId]; dropApps(a => a.lot === lotId); G.save(); G.emit('change'); }
// applications that end without a house: a made household's record goes with them (F.appEnded)
function dropApps(test) { const gone = S.apps.filter(test); S.apps = S.apps.filter(a => !test(a)); for (const a of gone) F.appEnded(a.hh); return gone; }
export const appsFor = lotId => st().apps.filter(a => a.lot === lotId);

// who could apply: not living here, not applying already, not gone in the last 4 weeks, fits the beds
function candidates(lotId) {
  const l = G.lot(lotId), busy = new Set(Object.keys(S.hh)), applying = new Set(S.apps.map(a => a.hh));
  return households().filter(h => !h.made && !busy.has(h.id) && !applying.has(h.id) && !(S.hhGone[h.id] && S.day - S.hhGone[h.id] < 28) && (h.beds || 1) <= (l.beds || 1)
    && h.people.every(p => !(S.tenants[p.id] && S.tenants[p.id].house)));
}
// a happy tenant's friend: someone who could live here and isn't busy
export function friendFor(t) {
  const c = households().filter(h => !h.made && !S.hh[h.id] && !S.apps.some(a => a.hh === h.id) && !(S.hhGone[h.id] && S.day - S.hhGone[h.id] < 28) && !(S.refs || []).some(r => r.hh === h.id)
    && h.people.every(p => !(S.tenants[p.id] && S.tenants[p.id].house)));
  // about half the time somebody brand new (made when you list a house), or when nobody written is free
  if (F.on() && (!c.length || hash(S.day * 13, t.length + t.charCodeAt(0)) < 0.5)) return 'new';
  return c.length ? c[Math.floor(hash(S.day, t.length) * c.length)].id : null;
}
function addRefs(lotId) {
  const lv = S.listed[lotId], l = G.lot(lotId); let n = 0;
  for (const r of (S.refs || []).slice()) {
    const h = r.hh === 'new' ? F.friendHousehold(lotId) : hhDef(r.hh); if (!h || (h.beds || 1) > (l.beds || 1) || S.apps.some(a => a.hh === h.id)) continue;
    const rent = Math.round(asking(lotId, lv.level) * (h.rent || 1) * G.CREDIT.rentK(h) / 5) * 5;
    S.apps.push({ id: 'a' + Math.random().toString(36).slice(2, 7), hh: h.id, lot: lotId, day: S.day, until: S.day + 4, rent, rentLevel: lv.level, ref: r.from });
    S.refs = S.refs.filter(x => x !== r); n++;
  }
  return n;
}
// a legend with rent_fixed pays that, whatever the house (Clem, 9); everybody else the asking rent times their own leaning
function rentFor(h, lotId, level) {
  const fr = F.PM.fixedRent ? F.PM.fixedRent(h, S.flags) : null;
  if (fr) return Object.values(fr).reduce((a, b) => a + b, 0);       // never rounded, raised or split
  const k = G.PERK.on(lotId, 'light'), r = asking(lotId, level) * (h.rent || 1) * G.CREDIT.rentK(h) * G.RULES.offer(h, lotId);      // (house rules that suit them, a swept walk; natural light: they offer a bit more, Basil)
  return Math.max(5, k ? Math.ceil(r * k / 5) * 5 : Math.round(r / 5) * 5);
}
function addApplicants(lotId, n) {
  const lv = S.listed[lotId]; if (!lv) return 0;
  let added = G.NOTICE.apply(lotId) + addRefs(lotId);
  for (let i = 0; i < n; i++) {
    const c = candidates(lotId);
    let pick = null;
    if (c.length) {
      const w = c.map(h => R.likesWeight(h.likes) * (lv.level === 'greedy' ? (h.rent >= 1.05 ? 1.6 : 0.7) : 1));
      let r = Math.random() * w.reduce((a, b) => a + b, 0); pick = c[0];
      for (let j = 0; j < c.length; j++) { r -= w[j]; if (r <= 0) { pick = c[j]; break; } }
    }
    // about a third named people, a third the hand-written ones, a third brand new (peoplemaker.js dials)
    pick = F.nextApplicant(lotId, pick);
    if (!pick) break;
    const rent = rentFor(pick, lotId, lv.level);
    S.apps.push({ id: 'a' + Math.random().toString(36).slice(2, 7), hh: pick.id, lot: lotId, day: S.day, until: S.day + 2 + (Math.random() < 0.5 ? 1 : 0), rent, rentLevel: lv.level });
    added++;
  }
  // an old friend who's due is first in line, above a tenant's friend
  const isFriend = a => a.lot === lotId && !!(hhDef(a.hh) || {}).friend;
  if (S.apps.some(isFriend)) S.apps = S.apps.filter(isFriend).concat(S.apps.filter(a => !isFriend(a)));
  return added;
}
// every morning: old applicants move on, new ones turn up for each listed house
export function morning(news) {
  st();
  const gone = dropApps(a => a.until < S.day);
  for (const lotId of Object.keys(S.listed)) {
    if (!isEmpty(lotId)) { delete S.listed[lotId]; continue; }
    const lv = LEVELS[S.listed[lotId].level] || LEVELS.fair;
    let n = lv.apps[0] + Math.floor(Math.random() * (lv.apps[1] - lv.apps[0] + 1));
    if (R.score() <= -60) n = Math.max(0, n - 1);
    { const k = Math.max(.35, G.APPS_K.reduce((a, f) => a * (f(lotId) || 1), 1)); if (k !== 1) { const x = n * k; n = Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0); } }   // deposits you kept, house rules, last year's report card: one limit for them all
    if (FX.on) { const k = FX.appsK(lotId); if (k !== 1) { const x = n * k; n = Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0); } }   // Fix It Up: how the house looks
    n = Math.max(0, n - appsFor(lotId).length + 1);
    const got = addApplicants(lotId, n);
    for (const a of S.apps.filter(x => x.lot === lotId && x.day === S.day)) { const h = hhDef(a.hh); if (h && h.legend && !a.told) { a.told = 1; news.push({ t: 'good', lot: lotId, text: `${G.names(h.people.map(p => p.id))} asked about ${G.lot(lotId).address}. Not your usual applicant.` }); } }
    if (got) news.push({ t: 'apps', lot: lotId, text: `${got} new applicant${got > 1 ? 's' : ''} for ${G.lot(lotId).address}.` });
  }
  if (gone.length && news) news.push({ t: 'apps', text: `${gone.length} applicant${gone.length > 1 ? 's' : ''} found somewhere else.` });
  leases(news);
}
export function pass(appId) { st(); const b = S.apps.find(a => a.id === appId && a.back); if (b) G.NOTICE.passed(b.back); dropApps(a => a.id === appId); G.save(); G.emit('change'); }

// ---------------------------------------------------------------- moving in
const DAYTIMES = [
  { r: ['bed', 'shower', 'toilet', 'table', 'away', 'couch', 'stove', 'tv', 'bed'], h: [0, 7, 7.3, 7.7, 9, 17, 18.5, 19.5, 23] },
  { r: ['bed', 'shower', 'table', 'couch', 'away', 'stove', 'table', 'tv', 'bed'], h: [0, 8, 8.5, 9, 11, 16, 17, 19, 22.5] },
  { r: ['bed', 'toilet', 'shower', 'stove', 'table', 'couch', 'tv', 'fridge', 'couch', 'bed'], h: [0, 9, 9.3, 10, 10.5, 12, 14, 16, 17, 23.5] }
];
const NIGHT = { r: ['bed', 'shower', 'stove', 'table', 'couch', 'tv', 'away', 'couch'], h: [4, 13, 14, 15, 17, 20, 22, 2] };
function routineFor(p, i) {
  const rt = (p.traits || []).some(t => /night|owl/i.test(t)) ? NIGHT : DAYTIMES[Math.floor(hash(p.id.length * 7 + i, p.id.charCodeAt(0)) * DAYTIMES.length)];
  if (!F.dressed(p.id) && !F.dressed(p.hh)) return rt;                          // Phil, the Baileys and the three old friends
  // Phil and the Baileys: no shower, bath or toilet in their day, ever (the time goes to the spot before it)
  const keep = rt.r.map(u => !/^(shower|toilet|bath)/.test(u));
  // Phil, Dani and Madi never go to bed (no sleep frames): the couch instead
  const r = rt.r.filter((_, j) => keep[j]).map(u => (F.noBed(p.id) && /^bed/.test(u) ? 'couch' : u));
  return { r, h: rt.h.filter((_, j) => keep[j]) };
}
// the game keeps the people of moved-in households in D (not saved), so put them back on every load
export function register() {
  st();
  for (const hid in S.hh) { const h = hhDef(hid), info = S.hh[hid]; if (h) h.people.forEach((p, i) => registerPerson(h, p, i, info)); }
}
// each one's share of the rent, in whole dollars that add up to it: $125 between two is 63 and 62 (split: from here on; anybody already
// living there keeps the share they have, till a new lease changes it, Fern)
export function shareOf(info, n, i) { if (!info.split) return Math.round(info.rent / n); const low = Math.floor(info.rent / n); return low + (i < info.rent - low * n ? 1 : 0); }
function registerPerson(h, p, i, info) {
  const fr = F.PM.fixedRent ? F.PM.fixedRent(h, S.flags) : null;
  const lot = G.lot(info.lot), share = fr ? (fr[p.id] || 0) : shareOf(info, h.people.length, i);
  const rt = routineFor(Object.assign({ hh: h.id }, p), i);
  D.week1.tenants[p.id] = { name: p.full || p.name, house: lot.address, rent: share, rent_day: info.rentDay, traits: p.traits || [], voice: p.voice, routine: rt.r, routine_hours: rt.h, household: h.id, newcomer: true };
  D.game.cast[p.id] = Object.assign({}, D.game.cast[p.id] || {}, { name: p.name, full: p.full || p.name, sex: p.sex, look: p.look, voice: p.voice, bio: p.bio, job: p.job, newcomer: true, hh: h.id, made: !!h.made, legend: h.legend || undefined,
    protected: F.isProtected(p.id) || F.isProtected(h.id) || undefined, child: p.minor || F.isMinor(p.id) || undefined, age: p.age || undefined });
}
// rent days spread over the week: a new household pays on the day with the fewest envelopes
export function quietDay() {
  const n = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const t in S.tenants) { const td = G.tdef(t); if (td && S.tenants[t].house && G.owned(S.tenants[t].house)) n[td.rent_day] = (n[td.rent_day] || 0) + 1; }
  let best = 1; for (let d = 1; d <= 7; d++) if (n[d] < n[best] || (n[d] === n[best] && hash(S.day, d) > 0.5)) best = d;
  return best;
}
export function pick(appId) {
  st();
  const a = S.apps.find(x => x.id === appId); if (!a) return null;
  const h = hhDef(a.hh); if (!h || !isEmpty(a.lot)) return null;
  if (a.back) { S.apps = S.apps.filter(x => x !== a); dropApps(x => x.lot === a.lot); delete S.listed[a.lot]; return G.NOTICE.moveBack(a, h); }
  const others = appsFor(a.lot).filter(x => x !== a);
  const stay = h.stay || [6, 12];
  const closets = G.PERK.on(a.lot, 'closets'), weeks = stay[0] + Math.floor(Math.random() * (stay[1] - stay[0] + 1)) + closets;      // (big closets: a longer lease, Basil)
  const info = { lot: a.lot, rent: a.rent, day: S.day, until: S.day + weeks * 7, rentDay: quietDay(), level: a.rentLevel, weeks, ref: a.ref || null }; if (S.day >= G.D.game.halves.from_day) info.split = 1; if (closets) info.closets = 1;
  F.movedIn(h, info);
  S.hh[h.id] = info;
  h.people.forEach((p, i) => {
    registerPerson(h, p, i, info);
    S.tenants[p.id] = { house: a.lot, pts: a.ref ? 40 : 20, due: 0, paid: 0, chatDay: 0, pick: { day: 0, gain: 0 }, hh: h.id, since: S.day };
  });
  S.apps = S.apps.filter(x => x !== a); dropApps(x => x.lot === a.lot);
  delete S.listed[a.lot];
  if (others.some(o => o.rent > a.rent + 4)) R.add(2, 'fair', `Picked ${h.people[0].name} over a richer offer`);
  S.stats.hired = (S.stats.hired || 0) + 1;
  G.did('new_tenant', { who: h.people[0].id, house: a.lot, ref: a.ref || null });
  G.NOTICE.movedIn(h); G.CREDIT.picked(h, info);
  if (h.legend) LG.arrived(h.legend);
  LV.addXP(30, 'leases');
  if (a.ref && !a.sent) G.addPts(a.ref, 4);
  G.welcome(h, a.lot);
  try { FX.movingOffer(a.lot, h); } catch (e) { console.warn('moving day', e); }   // round 9: now and then, Moving Day
  G.save(); G.emit('change');
  return h;
}

// ---------------------------------------------------------------- leases: three days' warning, then renew or go
function leases(news) {
  for (const hid of Object.keys(S.hh)) {
    const info = S.hh[hid], h = hhDef(hid);
    if (!h) continue;
    const lead = h.people[0].id;
    if (!S.tenants[lead] || !S.tenants[lead].house) { delete S.hh[hid]; continue; }
    if (G.NOTICE.holds(hid)) continue;                                    // given notice: their day is notice.js's
    if (G.DATE.follows(hid)) continue;                                    // moved in with somebody: theirs is the lease that counts (match.js)
    if (F.noLease(h)) continue;                                           // Clem: no lease to run out
    if (info.until - S.day === 3 && !info.asked && !info.leaving && !F.noRenewal(h)) { info.asked = S.day; G.leaseText(h, info); }
    // the Baileys (the one real family with a lease): no answer is a yes at the same rent, the day before it runs out; only "Time to move on" ends it
    if (G.realOf(lead) && !F.noRenewal(h) && !info.ending && S.day >= info.until - 1) { info.weeks = FX.leaseWeeks(h.people.map(p => p.id), info); info.until = S.day + 1 + info.weeks * 7; info.asked = 0; info.renew = false; FX.renewed(h.people.map(p => p.id), news); news.push({ t: 'good', text: `${G.names(h.people.map(p => p.id))} signed on for another ${info.weeks} weeks.` }); continue; }
    if (G.realOf(lead) && info.ending && S.day === info.until) continue;      // their goodbye scene gets the day; they go the morning after if it didn't take them
    if (S.day >= info.until) {
      if (info.renew && !info.leaving && !F.noRenewal(h)) { info.weeks = FX.leaseWeeks(h.people.map(p => p.id), info); info.until = S.day + info.weeks * 7; info.asked = 0; info.renew = false; FX.renewed(h.people.map(p => p.id), news); G.CREDIT.renewed(hid); news.push({ t: 'good', text: `${G.names(h.people.map(p => p.id))} signed on for another ${info.weeks} weeks.` }); LV.addXP(20, 'leases'); G.remember('renewed', { who: lead, house: info.lot }); }
      else moveOut(hid, 'lease', news);
    }
  }
}
export function moveOut(hid, why, news) {
  const info = S.hh[hid], h = hhDef(hid);
  if (!info || !h) return;
  if (h.legend) LG.left(h.legend);
  const ids = h.people.map(p => p.id).concat(G.DATE.leaves(hid));
  let fee = null;
  try { fee = FX.movedOut(hid, info.lot, ids.filter(t => S.tenants[t] && S.tenants[t].house === info.lot), why, news); } catch (e) { console.warn('fix move-out', e); }   // Fix It Up: the cleaning bill, and what they left
  for (const id of ids) if (S.tenants[id]) { S.tenants[id].house = null; S.tenants[id].left = S.day; S.tenants[id].due = 0; }
  S.hhGone[hid] = S.day;
  delete S.hh[hid];
  G.CREDIT.left(hid, ids, fee && fee.cleaning, info.lot);                           // (Fern) the deposit, if there was one
  F.movedOut(h);
  G.did('moved_out', { who: ids[0], house: info.lot, why });
  // a household that's gone for good takes its story flags with it (Moss's note)
  const pfx = h.people.map(p => (p.name || p.id).toUpperCase() + '_');
  for (const f of Object.keys(S.flags)) if (pfx.some(x => f.startsWith(x))) delete S.flags[f];
  const addr = G.lot(info.lot).address;
  if (news) news.push(why === 'notice' ? { t: 'rent', text: `${G.names(ids)} moved out of ${addr}. The house is empty now.` } : { t: why === 'lease' ? 'rent' : 'bad', text: why === 'lease' ? `The lease was up, and ${G.names(ids)} moved out of ${addr}. The house is empty now.` : `${G.names(ids)} moved out of ${addr}. They weren't happy there.` });
}

// someone already living in a house you just bought (Clem): no application, no lease to run out
export function settleIn(h, lotId) {
  st();
  const rent = rentFor(h, lotId, 'fair');
  const info = { lot: lotId, rent, day: S.day, until: 999999, rentDay: quietDay(), level: 'fair', weeks: 0, ref: null, came: 'house' };
  F.movedIn(h, info);
  S.hh[h.id] = info;
  h.people.forEach((p, i) => {
    registerPerson(h, p, i, info);
    S.tenants[p.id] = { house: lotId, pts: 20, due: 0, paid: 0, chatDay: 0, pick: { day: 0, gain: 0 }, hh: h.id, since: S.day };
  });
  if (h.legend) LG.arrived(h.legend);
  return h;
}

// one more person joining a household that already lives here (a legend's joiner)
export function addPerson(h, p, lotId) {
  const info = S.hh[h.id]; if (!info) return;
  registerPerson(h, p, h.people.indexOf(p), info);
  S.tenants[p.id] = { house: lotId, pts: 20, due: 0, paid: 0, chatDay: 0, pick: { day: 0, gain: 0 }, hh: h.id, since: S.day };
}
