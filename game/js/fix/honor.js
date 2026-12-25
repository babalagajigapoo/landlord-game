// Honor and the street steps (round 5 step 1, Kip): notes/round5/HONOR.md sections 1 to 3, the rules half. No pictures here.
// Every number is in data/fix_rules.json "honor".
//
//   Your honor: one standing, all over town, in two halves. Liked: the hearts of everybody renting from you, the rap sheet
//   (repairs done fast, promises kept, fair rents), how people left (happy or fed up) and helping neighbors out. Houses: how
//   your houses are, against how they were when the map made them and against a plain good house.
//   The street: every street you own on sits on one of six steps, -2 to +3. Its score is half liked, half your houses there,
//   plus a push from recent work there (repairs, upgrades, a Saturday clean-up). Then the limits:
//     - how many houses you own there caps how far it goes (one house one step, three two, five all the way)
//     - one step at most every two weeks, and the paper says so a few days ahead. Nothing moves without a warning
//     - a street you own nothing on stays where it is
//     - there's always a way back: at the bottom, work and hearts count for more, and a clean-up is a push you can call
//   What it changes: a house's value and rent (rent half as far), how many people apply, and whether the good ones stay to wait.
//   It never touches tenants: nobody's hearts, nobody's mood, nobody's lease. The real five can't be moved by it at all.
//
//   setup(rules) / setLines(paper)     once, from fixup.setup (Moss's street_paper.json for the warnings)
//   ensure()                           S.honor made; an old save starts every street at 0, or higher if its houses earn it
//   daily(d, news)                     each morning, from fixup.daily: warnings, steps, who waits to apply
//   stepOf(street) / mult(lot, kind)   the step, and what value / rent / apps are multiplied by
//   honor() / streetInfo(street)       the numbers (the Me page and the robots read these)
//   cleanupCan(street) / cleanupGo(street)   the Saturday clean-up
//   fixed(lot) / work(lot, before, after) / left(ids, why, hearts)   what fixup tells it
import * as G from '../game.js';
import * as R from '../rep.js';
import * as P from './parts.js';
import { names as streetNames } from '../streetname.js';

let RU = null, OFF = false, LINES = null;
const HO = () => (RU && RU.honor) || null;
export const on = () => !OFF && !!HO() && HO().on !== false;
export function setOff(v) { OFF = !!v; }                // the robots compare a town with honor and one without
export function setup(rules) { RU = rules; P.setStreetFn((lot, kind) => mult(lot, kind)); }
export function setLines(paper) { LINES = paper || null; }
const S = () => G.S;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isHouse = l => !!(l && l.kind !== 'shop' && l.type !== 'business' && l.kind !== 'land');
export const isHouseLot = isHouse;
const rnd = (str, n) => P.hash(String(str), n);

// ---------------------------------------------------------------- the save
//   S.honor = { v, from: first day it ran, st: { street: { step, last, warn: {dir, day} | null, push: [[day, v, why]], clean, best } },
//               left: [[day, 1 happy | -1 fed up]], help: [day], log: [[day, street, from, to]], oldSave: day | undefined }
export function ensure() {
  const s = S(); if (!s || !HO()) return null;
  if (s.honor && s.honor.v) return s.honor;
  const old = (s.day || 1) > 1 && (s.owned || []).length > 0;
  const H = s.honor = { v: 1, from: s.day || 1, st: {}, left: [], help: [], log: [], treat: [], marks: Object.assign({}, R.rep().marks), scan: s.day || 1 };
  // an old save: every street starts at 0, or better if the houses there already earn it (never below, never with a warning)
  for (const st of ownedStreets()) { const o = state(st); if (!old) continue;
    const t = stepFor(HO().halves.houses * housesOf(st), 0); o.step = clamp(Math.min(t, gateOf(liked().v, housesOf(st), 0).top), 0, capOf(st)); o.best = o.step; o.last = s.day; if (o.step) H.log.push([s.day, st, 0, o.step, 'old save']); }
  if (old) H.oldSave = s.day;
  return H;
}
function state(st) { const H = S().honor; return H.st[st] || (H.st[st] = { step: 0, last: H.from || 1, warn: null, push: [], clean: -99, best: 0 }); }
export const stepOf = st => { const H = S() && S().honor; const o = H && H.st[st]; return on() && o ? o.step : 0; };
const STEP = k => HO().steps[String(k)] || HO().steps['0'];
export const stepName = k => STEP(k).name;

// what the street does to one house: value, rent or apps (1 for anything not on a street, or with honor off)
export function mult(lot, kind) {
  if (!on() || !lot || !lot.street || !S() || !S().honor) return 1;
  const v = STEP(stepOf(lot.street))[kind]; return v == null ? 1 : v;
}
export const appsMult = lotId => mult(G.lot(lotId), 'apps');

// ---------------------------------------------------------------- the two halves
const ownedOn = st => (S().owned || []).filter(id => { const l = G.lot(id); return l && l.street === st && isHouse(l); });
function ownedStreets() { const out = new Set(); for (const id of S().owned || []) { const l = G.lot(id); if (l && l.street && isHouse(l)) out.add(l.street); } return [...out]; }
const tenantsOfMine = () => (S().owned || []).filter(id => isHouse(G.lot(id))).flatMap(id => G.tenantsIn(id));
// liked, -1 to 1, with its pieces. cb: at the bottom, the good pieces count for more
export function liked(cb = 1) {
  const L = HO().liked, s = S(), d = s.day, ts = tenantsOfMine();
  const avgH = ts.length ? ts.reduce((a, t) => a + G.hearts(t), 0) / ts.length : L.hearts_mid;
  let hearts = clamp((avgH - L.hearts_mid) / L.hearts_span, -1, 1); if (hearts > 0) hearts = Math.min(1, hearts * cb);
  const rap = clamp(R.score() / L.rap_full, -1, 1);
  const lf = (s.honor.left || []).filter(x => d - x[0] <= L.leave_days); const happy = lf.filter(x => x[1] > 0).length, fed = lf.filter(x => x[1] < 0).length;
  const leaves = clamp((happy - L.fed_weight * fed) / L.leave_norm, -1, 1);
  const help = clamp((s.honor.help || []).filter(x => d - x <= L.help_days).length / L.help_norm, 0, 1);
  const T = L.treat || {}, tr = (s.honor.treat || []).filter(x => d - x[0] <= (T.days || 28)).reduce((a, x) => a + x[1], 0);
  let treat = clamp(tr / (T.norm || 6), -1, 1); if (treat > 0) treat = Math.min(1, treat * cb);
  const W = L.weights, v = clamp(W.hearts * hearts + W.rap * rap + W.leaves * leaves + W.help * help + (W.treat || 0) * treat, -1, 1);
  return { v, hearts, avgHearts: avgH, rap, leaves, help, treat };
}
// houses, -1 to 1: against how they were when the map made them (rel) and against a plain good house (abs)
export function housesOf(st, cb = 1) {
  const Hh = HO().houses, ids = st ? ownedOn(st) : (S().owned || []).filter(id => isHouse(G.lot(id)));
  if (!ids.length) return 0;
  let sum = 0;
  for (const id of ids) { const l = G.lot(id), h = P.peek(S(), l), cur = P.average(l, h), base = P.gi(P.condGrade(l));
    let rel = (cur - base) / Hh.rel_span; if (rel > 0) rel *= cb; const abs = (cur - Hh.abs_pivot) / Hh.abs_span;
    sum += clamp(Hh.rel_w * rel + Hh.abs_w * abs, -1, 1); }
  return clamp(sum / ids.length, -1, 1);
}
// recent work on the street: each bit fades out over push.days
export function pushOf(st) { const o = (S().honor.st || {})[st], d = S().day, N = HO().push.days; if (!o) return 0; let v = 0; for (const [day, x] of o.push) v += x * Math.max(0, 1 - (d - day) / N); return Math.min(v, HO().push.max); }
const comeback = step => (HO().comeback || {})[String(step)] || 1;
// one number for you all over town (the Me page)
export function honor() { if (!on() || !S().honor) return { liked: 0, houses: 0, total: 0 }; const l = liked(), h = housesOf(null), W = HO().halves; return { liked: l.v, houses: h, total: clamp(W.liked * l.v + W.houses * h, -1, 1), parts: l }; }
// the street's score and where it's headed
export function streetInfo(st) {
  const o = state(st), cb = comeback(o.step), W = HO().halves, l = liked(cb), h = housesOf(st, cb), push = pushOf(st) * cb;
  const score = clamp(W.liked * l.v + W.houses * h + push, -1, 1), cap = capOf(st), byScore = stepFor(score, o.step), g = gateOf(l.v, h, o.step);
  const want = clamp(byScore, g.low, g.top), keep = G.MONEY.tidy(st), target = Math.max(clamp(want, -Math.min(cap, 2), cap), keep === false ? -2 : Math.min(o.step, keep));      // (Estelle's street doesn't slide, up to the first good step; the ones above it need you. Fern)
  // what stands between the street and its next step up, in plain terms: 'liked', 'houses', 'both', 'owned' (buy more there), 'time' or null
  const next = o.step >= 3 ? null : nextNeed(o.step + 1, l.v, h, score, cap);
  return { street: st, step: o.step, score, liked: l.v, hearts: l.avgHearts, rap: l.rap, treat: l.treat, houses: h, push, cap, want, target, byScore, gateTop: g.top, gateLow: g.low, next, warn: o.warn, last: o.last, owned: ownedOn(st).length };
}
// the good steps need both halves: +2 a fair liked half (and houses not rundown), +3 both properly good. Really disliked drags a
// street to 0 at best, and good houses hold it at 0 at worst. Each gate holds once reached until it's missed by 'give'
function gateOf(lv, h, cur) {
  const Gt = HO().gates || {}, give = HO().thresholds.give; let top = 3, low = -2;
  for (const k of [2, 3]) { const q = Gt[String(k)]; if (!q) continue; const gv = cur >= k ? give : 0; if (lv < q.liked - gv || h < q.houses - gv) { top = k - 1; break; } }
  if (Gt.drag_liked != null && lv <= Gt.drag_liked) top = Math.min(top, 0);
  if (Gt.floor_houses != null && h >= Gt.floor_houses) low = 0;
  return { top, low };
}
function nextNeed(k, lv, h, score, cap) {
  const Gt = HO().gates || {}, q = Gt[String(k)], T = HO().thresholds, edge = T.up[k - 1];
  const dragged = Gt.drag_liked != null && lv <= Gt.drag_liked && k > 0;
  let lk = dragged || (q && lv < q.liked), hs = !!(q && h < q.houses);
  if (!lk && !hs && edge != null && score < edge) { const W = HO().halves; if (W.liked * lv < W.houses * h) lk = true; else hs = true; }   // short on score: the weaker half
  if (lk && hs) return 'both'; if (lk) return 'liked'; if (hs) return 'houses';
  if (k > cap) return 'owned';
  return 'time';
}
// how many houses you own there caps how far it goes
export function capOf(st) { const n = ownedOn(st).length; let c = 0; for (const [k, v] of HO().cap_by_owned) if (n >= k) c = v; return c; }
// a score to a step, with a little give so it doesn't flicker at the edge
function rawStep(x) { const T = HO().thresholds; let t = 0; T.up.forEach((u, i) => { if (x >= u) t = i + 1; }); T.down.forEach((u, i) => { if (x <= u) t = -(i + 1); }); return t; }
export function stepFor(score, cur) {
  const g = HO().thresholds.give, t = rawStep(score);
  if (t > cur) return Math.max(cur, rawStep(score - g));
  if (t < cur) return Math.min(cur, rawStep(score + g));
  return t;
}

// ---------------------------------------------------------------- each morning
export function daily(d, news) {
  if (!on()) return; const H = ensure(); if (!H) return; const T = HO().timing;
  helpYesterday(d); treatSince(d);
  for (const st of new Set([...ownedStreets(), ...Object.keys(H.st)])) {
    const o = state(st);
    if (!ownedOn(st).length) { o.warn = null; continue; }                 // a street you own nothing on stays as it is
    const I = streetInfo(st), dir = Math.sign(I.target - o.step), since = d - o.last;
    if (!dir) { o.warn = null; continue; }
    if (o.warn && o.warn.dir !== dir) o.warn = null;
    if (o.warn) {
      if (d - o.warn.day >= T.warn_days && since >= T.every_days) {
        const from = o.step; o.step += dir; o.last = d; o.warn = null; o.best = Math.max(o.best || 0, o.step);
        H.log.push([d, st, from, o.step]); if (H.log.length > 60) H.log.shift();
        paper(news, st, String(o.step), dir > 0 ? 'from_below' : 'from_above', d, { step: o.step, from });
      }
    } else if (since >= T.every_days - T.warn_days) { o.warn = { dir, day: d }; paper(news, st, dir < 0 ? 'warn_down' : 'warn_up', null, d, { warn: dir }); }
  }
  for (const st in H.st) { const o = H.st[st], N = HO().push.days; o.push = o.push.filter(x => d - x[0] < N); }
  H.left = (H.left || []).filter(x => d - x[0] <= HO().liked.leave_days); H.help = (H.help || []).filter(x => d - x <= HO().liked.help_days);
  applicants(d);
}
// a line in the paper: Moss's, picked steadily by the day (warm-weather ones only when it's warm; prop ones wait for the map)
function paper(news, st, key, sub, d, info) {
  if (!news) return;
  const pool0 = LINES ? (sub ? (LINES[key] || {})[sub] : LINES[key]) || [] : [], warm = !(G.seasonNow && G.seasonNow() === 'winter');
  const pool = pool0.filter(x => !x.only && (!x.season || (x.season === 'warm' ? warm : !warm)));
  const name = streetNames(st), x = pool.length ? pool[Math.floor(rnd(st + key, d) * pool.length)] : null;
  const head = x ? x.head.replace(/\{street\}/g, name.upper) : (info.warn ? `PEOPLE ARE TALKING ABOUT ${name.upper}` : `${name.upper}: ${STEP(info.step).name.toUpperCase()}`);
  const sub2 = x && x.sub ? x.sub.replace(/\{street\}/g, name.long) : '';
  news.push(Object.assign({ t: 'street', street: st, head, sub: sub2, text: head + (sub2 ? ' ' + sub2 : '') }, info));
}
// how you treat them: new rap sheet marks since yesterday (kind, fair; gouger, liar, ignores) and snapping at someone in a text
function treatSince(d) {
  const H = S().honor, T = HO().liked.treat; if (!T) return; const rp = R.rep(), m0 = H.marks || {}, w = T.marks || {};
  let v = 0; for (const k in w) v += w[k] * Math.max(0, (rp.marks[k] || 0) - (m0[k] || 0));
  const from = H.scan || d - 1; for (const x of rp.log || []) if (x[0] >= from && x[0] < d && (T.snapped_prefix && String(x[1]).startsWith(T.snapped_prefix))) v += T.snapped || 0;
  H.marks = Object.assign({}, rp.marks); H.scan = d; H.treat = (H.treat || []).filter(x => d - x[0] <= (T.days || 28)); if (v) H.treat.push([d, v]);
}
// helping neighbors out yesterday (odd jobs, a hangout, a gift) counts toward liked
function helpYesterday(d) { const H = S().honor, did = S().did || {}; if ((HO().liked.help_did || []).some(k => did[k] === d - 1) && !H.help.includes(d - 1)) H.help.push(d - 1); }
// who applies: on a slipping street the better applicants look elsewhere sooner; on a nice one they wait a day or two longer
function applicants(d) {
  const A = HO().apps, hhs = (G.D.people && G.D.people.households) || [];
  for (const a of S().apps || []) {
    if (a.hs) continue; a.hs = 1; const l = G.lot(a.lot), stp = l ? stepOf(l.street) : 0; if (!stp) continue;
    const h = hhs.find(x => x.id === a.hh); if (!h || h.legend || h.friend) continue;           // legends and old friends aren't put off by a street
    const good = (h.rent || 1) >= A.good_rent || (A.good_likes || []).includes(h.likes); if (!good) continue;
    const sp = STEP(stp);
    if (stp < 0 && rnd(a.id, d) < (sp.good_leave || 0)) a.until = Math.min(a.until, d - 1);
    if (stp > 0) a.until += sp.good_stay || 0;
  }
}

// ---------------------------------------------------------------- what fixup tells it
export function fixed(lotId) { pushAt(lotId, HO() && HO().push.repair, 'repair'); }
export function work(lotId, before, after) { if (before == null || after == null || !HO()) return; const n = P.gi(after) - P.gi(before); if (n > 0) pushAt(lotId, HO().push.upgrade * n, 'work'); }
export function left(ids, why, hearts) {
  if (!on() || !S().honor) return; const L = HO().liked, happy = why === 'lease' && hearts >= L.happy_hearts, fed = why === 'unhappy' || hearts < L.fed_hearts;
  if (happy || fed) S().honor.left.push([S().day, happy ? 1 : -1]);
}
function pushAt(lotId, v, why) { if (!on() || !v || !S().honor) return; const l = G.lot(lotId); if (!l || !l.street || !G.owned(lotId) || !isHouse(l)) return; state(l.street).push.push([S().day, v, why]); }

// ---------------------------------------------------------------- the Saturday clean-up
// you call it (energy and a few dollars), and the tenants on the street who like you turn up. It's a push you can always reach for
export const isSaturday = d => G.weekday(d) === 'Saturday';
export function cleanupCan(st) {
  if (!on()) return { ok: false, why: 'off' }; ensure(); const C = HO().cleanup, s = S(), o = state(st);
  if (!ownedOn(st).length) return { ok: false, why: 'none' };
  if (C.saturday_only && !isSaturday(s.day)) return { ok: false, why: 'saturday' };
  if (s.day - o.clean < C.every_days) return { ok: false, why: 'week' };
  if (s.energy < C.energy) return { ok: false, why: 'energy' };
  if (s.cash < C.cash) return { ok: false, why: 'cash' };
  return { ok: true, energy: C.energy, cash: C.cash, helpers: helpers(st) };
}
// who turns up: grown-ups renting from you on that street who like you. Never the real five (they're never used for anything) and never children
export function helpers(st) { const C = HO().cleanup; return ownedOn(st).flatMap(id => G.tenantsIn(id)).filter(t => !G.realOf(t) && !(G.cast(t) || {}).child && G.hearts(t) >= C.helper_hearts); }
export function cleanupGo(st) {
  const c = cleanupCan(st); if (!c.ok) return c; const C = HO().cleanup, s = S(), o = state(st);
  G.spendEnergy(C.energy); G.addCash(-C.cash); o.clean = s.day;
  const v = C.push + C.per_helper * Math.min(c.helpers.length, C.max_helpers); o.push.push([s.day, v, 'cleanup']);
  if (!s.honor.help.includes(s.day)) s.honor.help.push(s.day);
  G.save(); G.emit('change');
  return { ok: true, helpers: c.helpers, push: v };
}

// ---------------------------------------------------------------- the real five
// their lots stay tidy whatever the step (the map leaves them alone), and they never say a word about a street
export const protectedLot = lotId => G.tenantsIn(lotId).some(t => !!G.realOf(t));
export const mayTalkStreet = who => !G.realOf(who);
