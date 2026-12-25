// House rules and snooping (Basil, 2026-12-24; notes/tenants/BUILD.md part 4). Up to three rules a house; by personality they're followed, bent or broken, and you see it in the
// house. Ask next door, the trash on the curb, the outside of the mailbox. Rows go in the "Landlord stuff" list (stuff.js addStuff). Nothing ever starts by itself.
// Protected people and houses with children: no rows at all, no rules, nobody talks about them. Numbers, rules, little scenes and words: data/rules.json; art: assets/sprites/rules.
//   S.rules = { h: { lot: { r: rules, set: day, from: day, who: for whom, saw: { rule: how }, seen: { rule: day }, done: { rule: day }, fix: { rule: { till, how } }, let: day, sn: day, know: [] } },
//               n: snoops so far, spy: { who, lot, day, till, lid, got }, nx: { lot: [week, points] }, call: { lot: day } }
import { S, D } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as N1 from './newcomers.js';
import * as SO from './social.js';
import * as MM from './match.js';
import * as SPK from './speech.js';
import * as ST from './stuff.js';
import * as PK from './perks.js';
import * as HD from './hoods.js';
import * as ME from './me.js';
import * as BITS from './bits.js';
import * as uk from './uikit.js';
import { SP, drawKit, drawHome, homeSize, kitSize } from './sprites.js';

let Q = null, RU = {}, T = {}, ART = null, rev = 0;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (s, o = {}) => String(s == null ? '' : s).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const W = (k, o) => fill(T.ui[k], o);
const st = () => S.rules || (S.rules = { h: {}, n: 0, spy: null, nx: {}, call: {} });
// the same answer to the same question, always
const num = s => { let a = 2166136261; for (const c of 'rul:' + s) { a ^= c.charCodeAt(0); a = Math.imul(a, 16777619); } a ^= a >>> 15; a = Math.imul(a, 0x2c1b3c6d); a ^= a >>> 12; return (a >>> 0) / 4294967296; };
const any = (key, L) => (L && L.length ? SPK.freshest('rul:' + key, L, y => 'rul|' + String(y).slice(0, 30)) : '') || '';
const FIVE = ['dot', 'gerald', 'roni', 'lonnie', 'feather'], ORDER = ['loud', 'quiet', 'careful', 'talkers', 'dreamers'];
const grown = lot => G.tenantsIn(lot).filter(t => !F.isMinor(t)), nm = t => G.senderName(t), quirks = t => ((F.person(t) || {}).quirks || []).map(q => q.id || q);
// somebody the writers' ordinary lines are for: not one of the main five, not a legend, nobody real, no house with children
const plain = t => !!t && !FIVE.includes(t) && !/^lg_/.test(t) && !G.realOf(t) && !F.isProtected(t) && !F.isMinor(t) && !ST.kindly((S.tenants[t] || {}).house);
export const groupOf = t => Q.five[t] || MM.groupOf(t) || ORDER[Math.floor(num('g' + t) * 5)];

// ---------------------------------------------------------------- who takes a rule how
const rec = lot => (S && S.rules && S.rules.h[lot]) || null, mk = lot => st().h[lot] || (st().h[lot] = { r: [] });
const may = lot => !!Q && !!lot && G.owned(lot) && (G.lot(lot) || {}).kind !== 'shop' && !ST.kindly(lot);
const free = t => { const g = ORDER.indexOf(groupOf(t)), q = quirks(t); return id => { const r = RU[id]; for (const x of q) if (r.q[x]) return r.q[x]; return r.g[g]; }; };      // left to themselves: 'f' follow, 'b' bend, 'x' break
export function take(lot, id) {
  const h = rec(lot), t = ST.lead(lot), x = h && h.fix && h.fix[id]; if (x && x.till > S.day) return x.how; if (!t) return 'f';
  const a = free(t)(id); return a === 'x' && G.hearts(t) >= Q.bend_from_hearts ? 'b' : a;
}
export const active = lot => { const h = rec(lot); return h && h.r.length && S.day >= h.from && may(lot) && ST.lead(lot) ? h.r : []; };
let memo = {}, memoAt = '';
// what you'd see there today: { rule: 'kept' | 'bent' | 'broken' | null }. A broken one only shows some days
export function state(lot) {
  const k = S.day + '|' + rev; if (k !== memoAt) { memo = {}; memoAt = k; } if (memo[lot]) return memo[lot];
  const o = {}; for (const id of active(lot)) { const a = take(lot, id); o[id] = a === 'f' ? 'kept' : a === 'b' ? 'bent' : num(lot + id + S.day) < Q.breaking_shows ? 'broken' : null; } return memo[lot] = o;
}
const share = (lot, id) => { const a = take(lot, id); return a === 'f' ? 1 : a === 'b' ? Q.bend_worth : 0; };
export const total = (lot, good) => active(lot).reduce((a, id) => a + (RU[id].good.includes(good) ? share(lot, id) : 0), 0);
// the first time you see one for yourself, the house says which rule it is and how they take it: one a day for each house, a broken one first (Tansy)
let NEWS = null; const LOUD = ['kept', 'bent', 'broken'];
function tell(lot, id, how) {
  const ui = window.__ui, h = mk(lot); if (!ui || ui.screen !== 'house' || ui.houseId !== lot || ui.atHome || h.told === S.day) return;
  if (NEWS && NEWS.lot === lot) { if (LOUD.indexOf(how) > LOUD.indexOf(NEWS.how)) { NEWS.id = id; NEWS.how = how; } return; }
  const N0 = NEWS = { lot, id, how }; setTimeout(() => { if (NEWS === N0) NEWS = null; if (ui.screen === 'house' && ui.houseId === lot && !ui.atHome && mk(lot).told !== S.day) { mk(lot).told = S.day; ui.toast(T.rule[N0.id].name + ': ' + W('how_' + N0.how), N0.how === 'broken' ? '' : 'good'); } }, 900);
}
// you've seen it, in the house or from what somebody told you
function saw(lot, id, how) {
  const h = mk(lot); let ch = 0; if (!h.saw) h.saw = {}; if (h.saw[id] !== how) { h.saw[id] = how; ch = 1; tell(lot, id, how); }
  if (how === 'broken') { if (!h.seen) h.seen = {}; const d = h.done && h.done[id]; if (h.seen[id] == null && (d == null || S.day - d >= Q.about_days)) { h.seen[id] = S.day; ch = 1; } } if (ch) G.save();
}
export const about = lot => { const h = rec(lot); return h && h.seen ? active(lot).filter(id => h.seen[id] != null && S.day - h.seen[id] < Q.about_days) : []; };
const doneWith = (lot, id) => { const h = mk(lot); if (h.seen) delete h.seen[id]; (h.done = h.done || {})[id] = S.day; rev++; };
// other people live there now: what you knew and what was going on is over; the rules stay on the wall
function sync(lot) { const h = rec(lot), t = ST.lead(lot); if (!h || !t || h.who === t) return; if (h.who) for (const k of ['saw', 'seen', 'done', 'fix', 'know', 'sn', 'let']) delete h[k]; if (h.from != null && h.from < S.day) h.from = S.day; h.who = t; rev++; }

// ---------------------------------------------------------------- what a rule does (all of it small)
const offerK = (h, lot) => {
  const x = Q && rec(lot); if (!x || !x.r.length || h.legend || h.kids || h.friend) return 1; const f = free(h.people[0].id);
  return 1 + (x.r.filter(id => f(id) === 'f').length >= Q.pleased_from ? Q.pleased_offer_more : 0) + (x.r.includes('walk') ? Q.offer_more_swept_walk : 0);
};
// how many people ask about a house with these rules: whoever would break two or more is put off some of the time (one shared limit, in newcomers.js)
const appsK = lot => { const h = Q && rec(lot); if (!h || !h.r.length) return 1; return 1 - ORDER.reduce((a, g, i) => { const n = h.r.filter(id => RU[id].g[i] === 'x').length; return a + (n >= Q.put_off_from ? Math.min(Q.put_off_most, Q.put_off_each * n) : 0); }, 0) / ORDER.length; };
// today's repair: a followed rule can keep it away (a quiet day then, never another one instead); damp plants; tape
function roll(lot, type) {
  if (!Q || !type || !active(lot).length) return type; const r = num('w' + lot + S.day);
  if (r < Math.min(Q.repairs_less_most, Q.repairs_less * total(lot, 'wear'))) return null; if (total(lot, 'leak') && r > 1 - Q.plants_leaks_more) return Q.leak_type;
  if (total(lot, 'call') && num('c' + lot + S.day) < Q.tape_small_calls_more) st().call[lot] = S.day + 2; return type;
}
const hold = p => { if (!Q || p.rlHeld || !total(p.house, 'time')) return false; p.rlHeld = 1; p.opened += Q.tape_days_more; return true; };      // told early: one more day before it gets worse, once
const early = t => (Q ? Q.early_more_lights * total((S.tenants[t] || {}).house, 'early') : 0);
const clean = (lot, t) => { const h = Q && rec(lot); if (!h || !h.r.includes('hang') || !t || F.isProtected(t)) return 1; const a = free(t)('hang'); return 1 - Q.cleaning_less_hang * (a === 'f' ? 1 : a === 'b' ? Q.bend_worth : 0); };
export function nextDoor(lot, n = 2) {      // the nearest houses on the same street
  const l = G.lot(lot); if (!l) return []; const hood = l.hood || 'midtown', L = HD.allLots().filter(x => x.id !== lot && x.street === l.street && (x.hood || 'midtown') === hood && !/^shop/.test(x.id) && x.kind !== 'shop');
  return L.sort((a, b) => Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y)).slice(0, n).map(x => x.id);
}
const down = (t, v) => { const p = S.tenants[t].pts || 0; if (v < 0 && p > Q.bothers_floor_pts) G.addPts(t, Math.max(Q.bothers_floor_pts - p, v)); };      // (never under one heart over a rule)
function morning(d) {
  if (!Q || !S.rules) return; const s = st(); rev++;
  for (const lot of Object.keys(s.h)) {
    const h = s.h[lot]; if (!G.owned(lot)) { delete s.h[lot]; delete s.call[lot]; continue; } sync(lot);
    for (const id in h.fix || {}) if (h.fix[id].till <= d) delete h.fix[id]; for (const id in h.seen || {}) if (d - h.seen[id] >= Q.about_days) delete h.seen[id];
    if (s.call[lot] <= d) { delete s.call[lot]; if (total(lot, 'call') && !G.problemsAt(lot).length) G.openProblem(lot, Q.call_type, 'new'); }
    if (!active(lot).length || d <= h.from || (d - h.from) % 7) continue;
    const g = groupOf(ST.lead(lot)), v = Math.floor(total(lot, 'them') * Q.suits_pts_week) + active(lot).filter(id => RU[id].bad.includes(g)).length * Q.bothers_pts_week;
    for (const t of grown(lot)) if (v > 0) G.addPts(t, v); else down(t, v);
    const n = Math.floor(total(lot, 'next') * Q.next_door_pts_week), wk = Math.floor(d / 7); if (n > 0) for (const x of nextDoor(lot)) {
      if (!may(x) || !ST.lead(x)) continue; const a = s.nx[x] && s.nx[x][0] === wk ? s.nx[x][1] : 0, k = Math.min(n, Q.next_door_most - a); if (k <= 0) continue; s.nx[x] = [wk, a + k]; for (const t of grown(x)) G.addPts(t, k);
    }
  }
  if (s.spy && (s.spy.till <= d || !(S.tenants[s.spy.who] || {}).house || !G.owned(s.spy.lot))) s.spy = null;
}
// setting them. In an empty house they're there right away; with people in it, from the next morning, and they text you once what they think
export const locked = lot => { const h = rec(lot); return !h || h.set == null || h.set === S.day || !ST.lead(lot) ? 0 : Math.max(0, Q.days_between_changes - (S.day - h.set)); };
export function setRules(lot, L) {
  if (!may(lot) || locked(lot)) return false; const h = mk(lot), t = ST.lead(lot), was = h.r.join(), again = h.set === S.day; L = L.filter(id => RU[id]).slice(0, Q.rules_each_house); if (L.join() === was) return true;
  h.r = L; h.who = t || null; h.set = S.day; h.from = t ? S.day + 1 : S.day; h.saw = {}; h.seen = {}; h.done = {}; h.fix = {}; rev++;
  if (t && L.length && !again && plain(t)) {
    const f = free(t), g = groupOf(t), up = L.filter(id => f(id) === 'f' && !RU[id].bad.includes(g)), no = L.filter(id => RU[id].bad.includes(g) || f(id) === 'x'), bad = no.length > up.length, id = (bad ? no : up)[0] || L[0];
    G.dynText(t, 'rules', [fill(any('text' + g + bad, T.text[g][bad ? 'bothers' : 'suits']), { rule: T.rule[id].name })], [], 'midday');
  }
  G.save(); G.emit('change'); return true;
}

// ---------------------------------------------------------------- a broken rule, once you know
export function letGo(lot, id) {
  const h = mk(lot), t = ST.lead(lot); if (!t || (h.let != null && S.day - h.let < Q.let_it_go_every)) return null; h.let = S.day; doneWith(lot, id); for (const p of grown(lot)) G.addPts(p, Q.let_it_go_pts); G.save(); G.emit('change'); return { who: t, line: plain(t) ? any('let' + groupOf(t), T.letgo[groupOf(t)]) : '' };
}
export function mention(lot, id) {
  const h = mk(lot), t = ST.lead(lot), g = groupOf(t); if (!t) return null; doneWith(lot, id);
  if (g === 'loud') for (const p of grown(lot)) down(p, Q.mention_pts_loud); else (h.fix = h.fix || {})[id] = { till: S.day + Q.mention_kept_days, how: g === 'careful' || g === 'quiet' ? 'f' : 'b' };
  rev++; G.save(); G.emit('change'); return { who: t, line: plain(t) ? any('say' + g, T.mention[g]) : '' };
}
export function noted(lot, id) { const h = mk(lot); doneWith(lot, id); (h.fix = h.fix || {})[id] = { till: S.day + Q.note_kept_days, how: 'f' }; rev++; G.save(); }

// ---------------------------------------------------------------- snooping: what there is to find
const spying = () => { const s = S && S.rules && S.rules.spy; return s && !s.got && s.till > S.day ? s : null; };
const know = lot => (rec(lot) || {}).know || [], has = (lot, k, x, t) => know(lot).some(y => y.k === k && y.x === x && y.t === t);
const neighborLines = id => (((F.PM.PM.quirks || {})[id] || {}).neighbor || []).filter(y => typeof y === 'string');
export function clues(lot, via) {
  const L = [], ask = via === 'ask', A = ask ? T.nb : T[via];
  for (const t of grown(lot)) {
    const known = S.tenants[t].known || {}, p = F.person(t);
    for (const i of SO.items()) if (A.gift[i.id] && !known[i.id] && !has(lot, 'gift', i.id, t) && SO.taste(t, i.id) === 'love') L.push({ k: 'gift', x: i.id, t });
    if (!plain(t) || !p) continue;
    for (const q of p.quirks || []) { const id = q.id || q; if (!q.known && !has(lot, 'habit', id, t) && !Q.no_habits.includes(id) && (ask ? neighborLines(id).length : A.habit[id])) L.push({ k: 'habit', x: id, t }); }
    const s = (((S.tst || {}).ppl || {})[t] || {}).secrets; if (s && !s.end && Q.secrets.includes(s.id) && !has(lot, 'secret', s.id, t) && A.secret[s.id] && !(s.id === 'secret_roommate' && !ask && grown(lot).length > 1)) L.push({ k: 'secret', x: s.id, t });
  }
  if (via === 'trash' && !L.length) for (const t of grown(lot)) { const known = S.tenants[t].known || {}; for (const i of SO.items()) if (A.gift[i.id] && !known[i.id] && !has(lot, 'gift', i.id, t) && SO.taste(t, i.id) === 'like') L.push({ k: 'gift', x: i.id, t, like: 1 }); }      // (Rook 2026-12-24: it came up empty too often)
  if (A.rule) for (const id of active(lot)) if (take(lot, id) === 'x' && (rec(lot).seen || {})[id] == null && !((rec(lot).done || {})[id] > S.day - Q.about_days) && A.rule[id]) L.push({ k: 'rule', x: id, t: ST.lead(lot) });
  return L;
}
const thing = id => (SO.item(id) || {}).name || id;
function choose(L, key) { const kinds = [...new Set(L.map(c => c.k))], k = kinds[Math.floor(num(key + 'k') * kinds.length)], M = L.filter(c => c.k === k); return M[Math.floor(num(key) * M.length)] || null; }      // a kind first, so it isn't always presents
function learn(lot, c, by) {
  const h = mk(lot); (h.know = h.know || []).push(Object.assign({ k: c.k, x: c.x, t: c.t, d: S.day, by }, c.bad ? { bad: 1 } : {}, c.like ? { like: 1 } : {})); if (c.bad) return;
  if (c.k === 'gift' && (by === 'trash' || by === 'mail')) (S.tenants[c.t].known = S.tenants[c.t].known || {})[c.x] = c.like ? 'like' : 'love';      // (what a neighbor says isn't marked on the gift screen: it might be wrong)
  if (c.k === 'rule') saw(lot, c.x, 'broken');
  if (c.k === 'habit') { const p = F.person(c.t), q = p && (p.quirks || []).find(z => z.id === c.x); if (q) { q.known = true; const hh = D.people.households.find(z => z.people.includes(p)); if (hh) F.keep(hh); } }
}
// next door: your own tenant there if there's one who may talk (never one of the main five), else one of the five regulars, the same one all over that part of town
export function neighbor(lot) {
  for (const x of nextDoor(lot)) { const t = G.owned(x) && !ST.kindly(x) && ST.lead(x); if (t && plain(t)) return { id: t, by: 't:' + t, name: nm(t), g: groupOf(t) }; }
  const i = Math.max(0, HD.LIST.findIndex(h => h.id === ((G.lot(lot) || {}).hood || 'midtown'))) % 5; return { i, by: 'nb' + i, name: T.nb.names[i], g: ORDER[i] };
}
const snooped = lot => (rec(lot) || {}).sn === S.day;
const pay = lot => { if (S.energy < Q.snoop_energy || snooped(lot) || !may(lot) || !G.spendEnergy(Q.snoop_energy)) return false; sync(lot); mk(lot).sn = S.day; st().n++; return true; };
export function ask(lot) {
  const L = clues(lot, 'ask'), b = neighbor(lot); if (!L.length || !pay(lot)) return null; const key = 'a' + lot + S.day; let c = null;
  if (Q.wrong_slants.includes(b.g) && num(key + 'w') < Q.neighbor_wrong) { const t = L[0].t, kn = S.tenants[t].known || {}, M = SO.items().filter(i => T.nb.gift[i.id] && !kn[i.id] && SO.taste(t, i.id) === 'ok' && !has(lot, 'gift', i.id, t)); if (M.length) c = { k: 'gift', x: M[Math.floor(num(key) * M.length)].id, t, bad: 1 }; }
  if (!c && b.g === 'careful') c = L.find(x => x.k === 'rule') || null; if (!c) c = choose(L, key);
  const say = c.k === 'habit' ? F.PM.fillIn(any('q' + c.x, neighborLines(c.x)), F.person(c.t)) : fill(T.nb[c.k][c.x], { name: nm(c.t) });
  learn(lot, c, b.by); G.save(); G.emit('change'); return { by: b, start: any('st' + b.by, b.i != null ? T.nb.own[b.g] : T.nb.start[b.g]), say, c };
}
// the curb: three things, one of them a clue. While they're onto you: three things with labels on, and no clue (that one's free)
const LOOKS = ['round', 'long', 'soft', 'box', 'paper', 'jar', 'cloth', 'odd'];
const onto = lot => { const s = spying(); return !!(s && s.lot === lot); };
export function trash(lot) {
  if (onto(lot)) { if (snooped(lot)) return null; mk(lot).sn = S.day; G.save(); return { onto: 1, things: T.labels.slice().sort((a, b) => num(a + S.day) - num(b + S.day)).slice(0, 3).map((x, i) => ({ look: LOOKS[(Math.floor(num('l' + S.day) * 8) + i * 3) % 8], label: x })) }; }
  const L = clues(lot, 'trash'); if (!L.length || !pay(lot)) return null; const key = 't' + lot + S.day, c = choose(L, key), w = T.trash[c.k][c.x];
  const things = T.ordinary.slice().sort((a, b) => num(a.name + key) - num(b.name + key)).slice(0, 2).map(x => ({ look: x.look, name: x.name, line: x.line })); things.splice(Math.floor(num(key + 'p') * 3), 0, { look: w.look, line: w.line, clue: 1 });
  learn(lot, c, 'trash'); const got = caught(lot, key); G.save(); G.emit('change'); return { things, c, got };
}
export function mail(lot) {
  const L = clues(lot, 'mail'); if (!L.length || !pay(lot)) return null; const key = 'm' + lot + S.day, c = choose(L, key), w = T.mail[c.k][c.x]; learn(lot, c, 'mail'); const got = caught(lot, key); G.save(); G.emit('change'); return { end: w.look, line: w.line, c, got };
}
// at the window. Never on your first, never two at a time in town
function caught(lot, key) {
  const s = st(), L = grown(lot), t = L[Math.floor(num(key + 'c') * L.length)], w = Q.watchful; if (s.n <= 1 || spying() || !t) return null;
  if (num(key + 'x') >= (w.packs.includes((F.person(t) || {}).pack) || quirks(t).some(q => w.quirks.includes(q)) ? Q.caught_watchful : Q.caught)) return null; return catchYou(lot, t);
}
export function catchYou(lot, t) { G.addPts(t, Math.max(-(S.tenants[t].pts || 0), Q.caught_pts)); st().spy = { who: t, lot, day: S.day, till: S.day + Q.onto_you_days + 1 }; G.save(); return { who: t, line: plain(t) ? any('got' + groupOf(t), T.caught[groupOf(t)]) : '' }; }
const wrong = y => { const k = ((S.tenants[y.t] || {}).known || {})[y.x]; return !!(y.bad && k && k !== 'love'); };      // you gave them one, and it wasn't

// ---------------------------------------------------------------- the rows
const shown = lot => ((rec(lot) || {}).r || []).length > 0 || (S.day >= Q.starts_day && (S.stats.hired > 0 || Object.values(S.tenants).some(t => t.hh)));      // a first applicant picked, and day 15
export function rows(lot) {
  if (!may(lot) || !ST.open(lot)) return []; sync(lot); const n = ((rec(lot) || {}).r || []).length, why = v => (snooped(lot) ? W('done') : S.energy < Q.snoop_energy ? W('noenergy') : !clues(lot, v).length ? W(v === 'trash' ? 'justtrash' : 'nothing') : '');
  const sn = (id, text, sub, off, go, e = Q.snoop_energy) => ({ id, kind: 'snoop', text, sub: off || sub, energy: e, off, go }), o = onto(lot) && !snooped(lot), K = know(lot).length;
  return about(lot).map(id => ({ id: 'about_' + id, kind: 'rules', text: T.rule[id].about, sub: T.rule[id].broken, go: ui => ui.rlAbout(lot, id) })).concat(shown(lot) ? [{ id: 'rules', kind: 'rules', text: W('rules'), sub: n ? W('rules_n', { n, max: Q.rules_each_house }) : W('rules_none'), go: ui => ui.rlPage(lot) }] : [], [
    sn('ask', W('ask'), neighbor(lot).name, why('ask'), ui => ui.rlAsk(lot)), sn('trash', W('trash'), '', o ? '' : why('trash'), ui => ui.rlTrash(lot), o ? 0 : Q.snoop_energy)], clues(lot, 'mail').length ? [sn('mail', W('mail'), W('mail_s'), why('mail'), ui => ui.rlMail(lot))] : [], K ? [{ id: 'know', kind: 'know', text: W('know'), sub: W('know_s', { n: K }), go: ui => ui.rlKnow(lot) }] : []);
}

// ---------------------------------------------------------------- what you see in the house
const fr = n => ART && ART.frames[n], sz = n => (fr(n) ? fr(n).slice(2) : [0, 0]);
function put(c, n, x, y) { const f = fr(n); if (f) c.drawImage(ART.img, f[0], f[1], f[2], f[3], Math.round(x), Math.round(y), f[2], f[3]); }
function prop(c, n, x, y) { const P = SP.bitsProps, f = P && P.frames[n]; if (f) c.drawImage(P.img, f[0], f[1], f[2], f[3], Math.round(x - f[2] / 2), Math.round(y - f[3]), f[2], f[3]); }
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1], BATH = /bath|shower|toilet/i;
const HOME = { pot: 'plant_small_pot_rust_front', pot2: 'plant_small_pot_teal_front', couch: 'couch_saggy_mustard_front', sill: 'plant_top_pothos' }, KIT = { bag: 'beanbag', can: 'trash_can', shoes: 'shoe_pile', pic1: 'wall_picture_a', pic2: 'wall_picture_b', pic3: 'wall_picture_c' };
const size = n => (HOME[n] ? homeSize(HOME[n]) || [0, 0] : KIT[n] ? kitSize(KIT[n]) : sz(n)), paint = (c, n, x, y) => (HOME[n] ? drawHome(c, HOME[n], x, y) : KIT[n] ? drawKit(c, KIT[n], x, y) : put(c, n, x, y));
// out front, one after the other from the door; and on the walls. Never on a path, a door, furniture or anything else that's there; no room, not drawn
const LAWN = { plants: { broken: ['pot'] }, couch: { bent: ['bag'], broken: ['couch'] }, bins: { kept: ['can'], bent: ['can'], broken: ['can_down'] }, gnomes: { kept: ['gnome_0'], bent: ['gnome_0', 'flamingo'], broken: ['gnome_0', 'gnome_1', 'flamingo', 'gnome_0', 'gnome_1'] },
  carts: { bent: ['cart_flowers'], broken: ['cart'] }, walk: { bent: ['leaves_walk'] }, hose: { kept: ['hose_coil'], bent: ['hose_coil', 'hose_coil'], broken: ['hose_loose'] }, squirrel: { kept: ['sq'], bent: ['sq'], broken: ['sq'] } };
const WALL = { hang: { kept: [['pic1', 0], ['pic2', 0]], bent: [['pic1', 6]], broken: [['pic1', 4], ['pic2', 10], ['pic3', 6], ['pic1', 12]] }, tape: { bent: [['tape_0', 9]], broken: [['tape_0', 9], ['tape_1', 14], ['tape_2', 7], ['tape_1', 11]] }, plants: { kept: [['pot', 0], ['pot2', 0]] } };
const GIFTW = { lights: 62, swing: 28, garden: 32, bench: 32, feeder: 14, shelf: 18 };
function plan(H) {
  const o = state(H.lotId), gift = ((S.stuff || {}).things || {})[H.lotId], key = JSON.stringify(o) + H.plan.items.length + gift; if (H._rl && H._rl.plan === H.plan && H._rl.key === key) return H._rl;
  const P = H._rl = { plan: H.plan, key, o, lawn: [], wall: [], card: null, shoes: null, mud: null }, w0 = H.bottom + 5, f0 = H.plan.front[0], no = H.plan.front.map(f => [f.x - 11, f.x + 11]), pk = PK.seen(H), at = pk && pk.o.at;
  if (at && ['apple', 'swing', 'cat', 'famous', 'quiet'].includes(pk.k)) no.push([at.x - 3, at.x + 36]); const gx = GIFTW[gift] && ST.lawnAt(H, GIFTW[gift]); if (gx != null) no.push([gx - GIFTW[gift] / 2 - 3, gx + GIFTW[gift] / 2 + 3]);
  const fx = f0 ? f0.x : H.ww / 2, spot = w => { let b = null; for (let x = 5; x + w <= H.ww - 5; x++) if (!no.some(q => x < q[1] && x + w > q[0])) { const d = Math.abs(x + w / 2 - fx); if (!b || d < b[1]) b = [x, d]; } if (b) no.push([b[0] - 3, b[0] + w + 3]); return b && b[0]; };
  for (const id in o) { const L = o[id] && LAWN[id] && LAWN[id][o[id]]; if (!L) continue; const names = L.map(n => (n === 'sq' ? 'squirrel_sit_0' : n)), over = id === 'hose' && L.length > 1 ? -8 : 2; let x = spot(names.reduce((a, n) => a + size(n)[0] + over, -over)); if (x == null) continue; names.forEach((n, i) => { P.lawn.push({ id, n: L[i], x, y: w0 + 34 + (i % 2) * 2 }); x += size(n)[0] + over; }); }
  if (o.walk === 'broken' && f0) P.leaves = [f0.x - 10, w0 + 9]; if (o.plants === 'bent') { const g = (H.plan.glass || [])[0]; if (g) P.sill = [g.x + (g.w || 12) / 2 - size('sill')[0] / 2, H.bottom + 7]; }
  // inside: everything that's already there
  const Z = H.keepZones(); for (const i of H.plan.items) if (i.layer !== 'floor' && !(i.mess && i.layer === 'wall')) Z.push([i.x, i.y, i.x + (i.w || 12), i.y + (i.h || 12)]); if (H.bitThermo) Z.push([H.bitThermo.x - 6, H.bitThermo.y - 8, H.bitThermo.x + 6, H.bitThermo.y + 8]); for (const z of H.bitHoles || []) Z.push([z.x - 4, z.y - 5, z.x + 4, z.y]);
  if (at && ['closets', 'warm', 'switch'].includes(pk.k)) Z.push([at.x - 1, at.y, at.x + 26, at.y + 40]);
  const R = H.rooms.filter(r => r.face && !BATH.test(r.id)).sort((a, b) => (f0 && f0.r === b) - (f0 && f0.r === a) || b.w * b.h - a.w * a.h);
  const wall = (w, h, up, k) => { for (const r of R.slice(k % R.length).concat(R)) { const y = up ? r.y + up : r.y + r.face - h + 1, mid = r.x + (r.w - w) / 2; for (let d = 0; d < r.w / 2 - w / 2 - 2; d += 2) for (const x of [mid - d, mid + d]) { const b = [Math.round(x), y, Math.round(x) + w, y + h]; if (!Z.some(q => hit([b[0] - 1, b[1], b[2] + 1, b[3]], q))) { Z.push([b[0] - 2, b[1], b[2] + 2, b[3]]); return { x: b[0], y }; } } } return null; };
  if (R.length) { const [cw, ch] = sz('rules_card'); P.card = cw ? wall(cw, ch, 5, 0) : null; let k = 0; for (const id in o) for (const [n, up] of (o[id] && WALL[id] && WALL[id][o[id]]) || []) { const s = size(n), a = s[0] && wall(s[0], s[1], up, o[id] === 'broken' ? k++ : 0); if (a) P.wall.push({ id, n, x: a.x, y: a.y }); } }
  if (f0 && f0.r && o.shoes === 'broken') P.mud = [f0.x - 6, H.bottom];
  if (f0 && f0.r && (o.shoes === 'kept' || o.shoes === 'bent')) { const s = o.shoes === 'kept' ? size('shoes') : [6, 4]; for (const dx of [10, -10 - s[0], 14, -14 - s[0], 20, -20 - s[0], 28, -28 - s[0]]) { const b = [f0.x + dx, H.bottom - 3 - s[1], f0.x + dx + s[0], H.bottom - 3]; if (b[0] > f0.r.x + 1 && b[2] < f0.r.x + f0.r.w - 1 && !Z.some(q => hit(b, q))) { P.shoes = b; break; } } }
  return P;
}
const mine = H => (ART && Q && H.lotId && !H.home && S && S.rules && H.plan && active(H.lotId).length ? plan(H) : null);
function floor(H, c) { const P = mine(H); if (!P || !P.mud) return; const [x, y] = P.mud; put(c, 'mud_0', x, y - 9); put(c, 'mud_1', x + 1, y - 18); put(c, 'mud_0', x - 1, y - 27); saw(H.lotId, 'shoes', 'broken'); }
function draw(H, c) { const P = mine(H); if (!P) return; if (P.card) put(c, 'rules_card', P.card.x, P.card.y); for (const w of P.wall) { paint(c, w.n, w.x, w.y); saw(H.lotId, w.id, P.o[w.id]); } }
function yard(H, c, items) {
  const P = mine(H); if (!P) return; look(H, P); const y0 = H.bottom + 5 - 0.25, t = uk.still() ? 0 : H.t, l = H.lotId;
  if (P.leaves) { items.push({ y: y0, f: () => { put(c, 'leaves_walk', P.leaves[0], P.leaves[1]); put(c, 'leaves_walk', P.leaves[0] + 2, P.leaves[1] + 11); } }); saw(l, 'walk', 'broken'); }
  if (P.sill) { items.push({ y: y0, f: () => paint(c, 'sill', P.sill[0], P.sill[1] - size('sill')[1]) }); saw(l, 'plants', 'bent'); }
  for (const w of P.lawn) { const n = w.n === 'sq' ? 'squirrel_' + (P.o.squirrel === 'kept' ? 'sit_' : 'look_') + (Math.floor(t * 1.5) % 4 === 0 ? 1 : 0) : w.n; items.push({ y: y0, f: () => paint(c, n, w.x, w.y - size(n)[1]) }); if (w.id !== 'squirrel' || P.o.squirrel === 'kept') saw(l, w.id, P.o[w.id]); }
  if (P.shoes) { const b = P.shoes; items.push({ y: b[3], f: () => { if (P.o.shoes === 'kept') paint(c, 'shoes', b[0], b[1]); else { c.fillStyle = '#2b2340'; c.fillRect(b[0], b[1], 6, 4); c.fillStyle = '#d0503c'; c.fillRect(b[0] + 1, b[1] + 1, 4, 2); } } }); saw(l, 'shoes', P.o.shoes); }
  // what somebody's up to about a rule right now, and the thing they're drumming on, the ball
  for (const p of H.people) {
    const b = p.bit && p.bit.b.when && p.bit.b.when.rule && p.bit; if (!b) continue; const { rule, how } = b.b.when, d = p.dir === 'left' ? -1 : 1; if (b.i > 0) saw(l, rule, how); if (p.state !== 'act') continue;
    if (rule === 'drums' && b.pose === 'drum') items.push({ y: p.y + 0.3, f: () => prop(c, how === 'bent' ? 'pillow' : 'bowl', p.x + d * 6, p.y - 3) });
    if (rule === 'ball' && b.pose) items.push({ y: p.y + 0.3, f: () => prop(c, 'ball', p.x + d * (how === 'bent' ? 8 + Math.round(Math.sin(t * 1.2) * 3) : 7), p.y - (how === 'bent' ? 0 : Math.round(Math.abs(Math.sin(t * 5)) * 12))) });
  }
}
// lamps: off where nobody is; off behind them but one; or the whole house, all the time
function lit(H, it, night) {
  if (!Q || !S.rules || H.home || !rec(H.lotId)) return null; const how = state(H.lotId).lights; if (!how) return null; if (how === 'broken') { saw(H.lotId, 'lights', how); return true; } if (!night) return null;
  const r = H.roomAt(it.x + (it.w || 8) / 2, it.y + (it.h || 8) - 1); if (!r) return null; saw(H.lotId, 'lights', how); if (H.people.some(p => !p.hidden && H.roomAt(p.x, p.y) === r)) return true; return how === 'bent' && H.plan.items.find(i => i.lamp || /^lamp_/.test(i.k)) === it;
}
// once a frame, looking in: a rule that's kept with nothing to show for it (no second couch) counts as seen after two days, and one with a little scene you haven't seen can come first (scene_first: how often; 0 is never)
const QUIETLY = (P, id) => P.o[id] === 'kept' && !(id === 'shoes' ? P.shoes : id === 'lights' || Object.values(BITS.BD.data ? BITS.BD.data.bits : {}).some(b => b.when && b.when.rule === id && b.when.how === 'kept') || P.lawn.some(x => x.id === id) || P.wall.some(x => x.id === id));
function look(H, P) {
  const l = H.lotId, h = rec(l); if (!h || !BITS.BD.data) return; const known = h.saw || {}; if (P.t0 == null) P.t0 = H.t; const t = H.t - P.t0;
  if (t > 4 && !P.q) { P.q = 1; if (S.day > h.from) for (const id in P.o) if (known[id] !== 'kept' && QUIETLY(P, id)) saw(l, id, 'kept'); }
  if (!Q.scene_first || P.sc || t < 3) return; if (P.go == null) P.go = Math.random() < Q.scene_first; if (!P.go || t > 20) { P.sc = 1; return; }
  const ids = Object.values(BITS.BD.data.bits).filter(b => b.when && b.when.rule && P.o[b.when.rule] === b.when.how && known[b.when.rule] !== b.when.how).map(b => b.id); if (!ids.length || BITS.beginOne(H, ids)) P.sc = 1;
}
export const seen = H => mine(H);      // (for the test page)

// ---------------------------------------------------------------- on YOU: over Grandma's hedge, in the daytime
let peekT = 0, duck = 0;
const HEDGE = () => { const l = D.map.lots.find(x => x.id === D.game.story_lots.grandma); return l ? [l.x + Q.hedge_at[0], l.y + Q.hedge_at[1]] : null; };
const looking = t => !!spying() && spying().day < S.day && S.energy > 0 && (uk.still() || t % 17 < 9);
function drawPeek(M, c) {
  const s = Q && ART && S && S.rules && S.rules.spy, at = s && HEDGE(); if (!at) return; const t = M.t || 0; peekT = t;
  if (duck && t >= duck && t - duck < 1.6) { put(c, 'hedge_duck_' + (Math.floor(t * 8) % 2), at[0], at[1] + 2); put(c, 'leaf', at[0] + 5 + Math.sin(t * 5) * 3, at[1] - 4 + (t - duck) * 8); return; } if (!looking(t)) return;
  const h = ((G.cast(s.who) || {}).look || {}).hair_color || [90, 60, 40], v = (h[0] + h[1] + h[2]) / 3; put(c, 'hedge_peek_' + (v > 130 ? 'c' : v < 60 ? 'b' : 'a') + '_' + (uk.still() ? 0 : Math.floor(t * 1.3) % 2), at[0], at[1]);
}
export function tapPeek(ui) {
  const s = spying(); if (!s) return false; s.got = 1; duck = peekT || 0.01; G.addPts(s.who, Q.hedge_tap_pts); uk.sfx('pop'); G.save(); const line = plain(s.who) ? any('hedge', T.hedge) : '';
  if (line) says(ui, { id: s.who, name: nm(s.who) }, [line], () => ui.toast(W('settled'), 'good')); else ui.toast(W('settled'), 'good'); return true;
}

// ---------------------------------------------------------------- the pages
const pic = (n, k) => { const f = fr(n); return f ? `<i class="pk-pic" style="width:${f[2] * k}px;height:${f[3] * k}px;background:url(assets/sprites/rules.png) -${f[0] * k}px -${f[1] * k}px / ${ART.img.width * k}px auto"></i>` : ''; };
// one of the five regulars has no place in the cast: only while the picture is made
function faces(ui, who) { const k = who && who.id == null ? 'rl_nb' + who.i : null; if (k) { let n = 0; D.game.cast[k] = { name: who.name, look: ME.fixLook(ME.randomLook(Q.nb_looks[who.i], () => num('nb' + who.i + (n++)))) }; } try { ui.faces($('overlay'), 56, 52); } finally { if (k) delete D.game.cast[k]; } }
const sayHtml = (who, L) => `<div class="row" style="gap:10px;align-items:flex-start"><span data-portrait="${who.id != null ? who.id : 'rl_nb' + who.i}"></span><div class="grow"><div class="name">${esc(who.name)}</div>${L.map(x => `<div class="opsay" style="margin:4px 0 0">"${esc(x)}"</div>`).join('')}</div></div>`;
const okBtn = (id, t) => `<button class="btn green wide" id="${id}" style="margin-top:8px;min-height:46px">${esc(t)}</button>`, noBtn = `<button class="btn small gray wide" id="mNo" style="margin-top:6px;min-height:44px">`;
function says(ui, who, L, then) { ui.modal(sayHtml(who, L.filter(Boolean)) + okBtn('mYes', W('ok'))); faces(ui, who); $('mYes').onclick = () => { ui.closeModal(); if (then) then(); }; }
const back = ui => { if (ui.refresh) ui.refresh(); if (ui.screen === 'house' && ui.houseId) ui.renderHousePanel(); }, listAgain = (ui, lot) => { ui.closeModal(); if (ST.open(lot)) ui.stList(lot); else back(ui); };
function gotYou(ui, g) {
  ui.closeModal(); if (!g) return back(ui); uk.sfx('curtain_rustle'); ui.setMood(g.who, 'grumpy', 10);
  ui.modal(`<div class="sub" style="margin:2px 0 8px">${esc(W('caught'))}</div>${g.line ? sayHtml({ id: g.who, name: nm(g.who) }, [g.line]) : `<div class="row" style="gap:10px"><span data-portrait="${g.who}"></span><div class="name">${esc(nm(g.who))}</div></div>`}${okBtn('mYes', W('ok'))}`); faces(ui, null); $('mYes').onclick = () => { ui.closeModal(); back(ui); };
}

export function install(UI, HV, MV) {
  const P = UI.prototype, M = MV.prototype;
  P.rlPage = function (lot) {
    const h = rec(lot) || { r: [] }, wait = locked(lot), on = h.r.slice(), max = Q.rules_each_house, sees = h.saw || {}, who = ST.lead(lot);
    const row = id => { const w = T.rule[id], a = on.includes(id), s = who && a && sees[id]; return `<button class="cl-row rl-row${a ? ' on' : ''}" data-rl="${id}" aria-pressed="${a}" ${wait ? 'disabled' : ''}><i class="rl-box"></i><span class="t"><span class="name">${esc(w.name)}</span>${s ? `<span class="rl-how ${s}">${esc(W('how_' + s))}</span>` : ''}<span class="sub">${esc(s && s !== 'kept' ? w[s] : w.line)}</span></span></button>`; };
    const people = who ? `<div class="tags rl-who">${grown(lot).map(t => `<span class="tag">${esc(nm(t))}: ${esc(W('g_' + groupOf(t)))}</span>`).join(' ')}</div>` : '';
    uk.sfx('flip', { vol: .6 }); this.modal(`<h2>${esc(W('head'))}</h2><div class="sub">${esc(wait ? (wait === 1 ? W('wait1') : W('wait', { n: wait })) : W('sub'))}</div>${people}<div class="hlist"><div class="cl-paper" style="margin:6px 0">${(wait ? on : on.concat(Object.keys(RU).filter(id => !on.includes(id)))).map(row).join('') || `<div class="sub" style="padding:10px 6px">${esc(W('rules_none'))}</div>`}</div></div>${wait ? '' : okBtn('mYes', W('save'))}${noBtn}${esc(W('close'))}</button>`);
    $('mNo').onclick = () => listAgain(this, lot); if (wait) return; const count = () => { $('mYes').textContent = `${W('save')} (${W('rules_n', { n: on.length, max })})`; }; count();
    $('overlay').querySelectorAll('[data-rl]').forEach(b => { b.onclick = () => { const id = b.dataset.rl, i = on.indexOf(id); if (i >= 0) on.splice(i, 1); else if (on.length >= max) { uk.sfx('nope'); this.toast(W('full')); return; } else on.push(id); b.classList.toggle('on', i < 0); b.setAttribute('aria-pressed', i < 0); uk.sfx('pop', { vol: .5 }); count(); }; });
    $('mYes').onclick = () => { const was = ((rec(lot) || {}).r || []).join(); setRules(lot, on); uk.sfx('pop'); if (on.length && on.join() !== was) this.toast(W(who ? 'start' : 'card'), 'good'); this.closeModal(); back(this); };
  };
  P.rlAbout = function (lot, id) {
    const h = rec(lot) || {}, t = ST.lead(lot), w = T.rule[id], noLet = h.let != null && S.day - h.let < Q.let_it_go_every, noNote = ST.used(lot) ? W('done') : S.energy < 1 ? W('noenergy') : '';
    const btn = (k, a, off) => `<button class="cl-row" style="min-height:50px" data-ab="${k}" ${off ? 'disabled' : ''}><span class="t"><span class="name">${esc(a)}</span>${off ? `<span class="sub">${esc(off)}</span>` : ''}</span>${k === 'note' ? `<span class="cost" style="white-space:nowrap;flex:none">1${uk.icon('bolt', 1)}</span>` : ''}</button>`;
    this.modal(`<h2>${esc(w.name)}</h2><div class="row" style="gap:10px"><span data-portrait="${t}"></span><div class="grow"><div class="name">${esc(nm(t))}</div><div class="sub">${esc(w.broken)}</div></div></div><div class="cl-paper" style="margin:8px 0 4px">${btn('let', W('a_let'), noLet ? W('a_let_off') : '')}${btn('say', W('a_say'))}${btn('note', W('a_note'), noNote)}</div>${noBtn}${esc(W('close'))}</button>`);
    faces(this, null); $('mNo').onclick = () => listAgain(this, lot);
    $('overlay').querySelectorAll('[data-ab]').forEach(b => { if (!b.disabled) b.onclick = () => {
      const k = b.dataset.ab; this.closeModal(); if (k === 'note') { if (ST.sendNote(this, lot)) noted(lot, id); else uk.sfx('nope'); return; }
      const r = k === 'let' ? letGo(lot, id) : mention(lot, id); uk.sfx('pop'); if (r && r.line) says(this, { id: r.who, name: nm(r.who) }, [r.line], () => back(this)); else back(this);
    }; });
  };
  P.rlAsk = function (lot) { const r = ask(lot); if (!r) return uk.sfx('nope'); uk.sfx('pop'); says(this, r.by, [r.start, r.say], () => back(this)); };
  P.rlTrash = function (lot) {
    const r = trash(lot); if (!r) return uk.sfx('nope'); uk.sfx('flip', { vol: .6 });
    this.modal(`<h2>${esc(W('trash'))}</h2>${r.onto ? '' : `<div class="sub">${esc(W('trash_s'))}</div>`}<div class="rl-can${r.onto ? ' onto' : ''}"><div class="rl-things">${r.things.map((x, i) => `<button data-th="${i}" aria-label="${esc(x.label || W('trash_s'))}">${pic('thing_' + x.look, 3)}${r.onto ? `<span class="rl-tag">${esc(x.label)}</span>` : ''}</button>`).join('')}</div>${pic('can_big', 3)}</div>${r.onto ? '' : '<div class="rl-out" id="rlOut" aria-live="polite"></div>'}${okBtn('mYes', W('ok'))}`);
    if (!r.onto) $('overlay').querySelectorAll('[data-th]').forEach(b => { b.onclick = () => { const x = r.things[+b.dataset.th]; b.classList.add('over'); if (x.clue) b.classList.add('clue'); uk.sfx('pop', { vol: .5 }); $('overlay').querySelectorAll('.rl-things .now').forEach(z => z.classList.remove('now')); b.classList.add('now'); $('rlOut').innerHTML = (x.name ? `<b>${esc(x.name)}.</b> ` : '') + esc(x.line); }; });
    $('mYes').onclick = () => { this.toast(W('put')); gotYou(this, r.got); };
  };
  P.rlMail = function (lot) { const r = mail(lot); if (!r) return uk.sfx('nope'); uk.sfx('flip', { vol: .6 }); this.modal(`<h2>${esc(W('mail'))}</h2><div class="sub">${esc(W('mail_s'))}</div><div class="rl-mail"><span class="rl-end">${pic('end_' + r.end, 3)}</span>${pic('mailbox_big', 3)}</div><div class="rl-out">${esc(r.line)}</div>${okBtn('mYes', W('ok'))}`); $('mYes').onclick = () => gotYou(this, r.got); };
  P.rlKnow = function (lot) {
    const src = b => (b === 'trash' ? W('saw_trash') : b === 'mail' ? W('saw_mail') : W('says', { who: /^nb/.test(b) ? T.nb.names[+b.slice(2)] : nm(b.slice(2)) })), line = y => (y.k === 'gift' ? thing(y.x) : y.k === 'rule' ? T.rule[y.x].name : y.k === 'habit' ? ((F.PM.PM.quirks || {})[y.x] || {}).name || '' : /^nb|^t:/.test(y.by) ? fill(T.nb.secret[y.x], { name: nm(y.t) }) : (T[y.by].secret[y.x] || {}).line), many = grown(lot).length > 1;
    this.modal(`<h2>${esc(W('know'))}</h2><div class="hlist"><div class="cl-paper" style="margin:6px 0">${know(lot).slice().reverse().map(y => `<div class="cl-row rl-know${wrong(y) ? ' bad' : ''}"><span class="t"><span class="sub">${many ? esc(nm(y.t)) + '. ' : ''}${esc(W(y.like ? 'k_like' : 'k_' + y.k))}</span><span class="name">${esc(line(y))}</span><span class="sub">${esc(wrong(y) ? W('wrong') : src(y.by))}</span></span></div>`).join('')}</div></div>${noBtn}${esc(W('close'))}</button>`);
    $('mNo').onclick = () => listAgain(this, lot);
  };
  // an empty house: the rules go up before anybody moves in
  const list = P.listingHtml; P.listingHtml = function (id) { const r = list.apply(this, arguments); if (!may(id) || !shown(id)) return r; const n = ((rec(id) || {}).r || []).length; return r + `<div class="cl-paper" style="margin:8px 0"><button class="cl-row" data-rlset="${id}" style="min-height:46px"><span class="t"><span class="name">${esc(W('rules'))}</span><span class="sub">${esc(n ? W('rules_n', { n, max: Q.rules_each_house }) : W('rules_none'))}</span></span><span class="go">&#9654;</span></button></div>`; };
  const panel = P.renderHousePanel; P.renderHousePanel = function () { const r = panel.apply(this, arguments), el = $('housePanel'); if (el) el.querySelectorAll('[data-rlset]').forEach(b => { b.onclick = () => this.rlPage(b.dataset.rlset); }); return r; };
  // one short line on an applicant's card, when two or more of the rules suit them or would bother them
  const open = P.openApplicant; P.openApplicant = function (aid) {
    const r = open.apply(this, arguments), a = (S.apps || []).find(x => x.id === aid), h = a && N1.hhDef(a.hh), w = h && Q && rec(a.lot), no = $('mNo'); if (!w || !w.r.length || h.legend || h.kids || h.friend || h.back || !no || h.people.some(p => p.minor || F.isProtected(p.id) || FIVE.includes(p.id))) return r;
    const f = free(h.people[0].id), up = w.r.filter(id => f(id) === 'f').length, off = w.r.filter(id => f(id) === 'x').length, k = off >= Q.put_off_from ? 'minds' : up >= Q.pleased_from ? 'likes' : null; if (!k) return r;
    no.closest('.btns').previousElementSibling.insertAdjacentHTML('afterend', `<div class="sub rl-line">${esc(T.card[groupOf(h.people[0].id)][k])}</div>`); return r;
  };
  // at home: somebody's onto you, and there's a note on your own trash can
  const home = P.renderHomePanel; P.renderHomePanel = function () {
    const r = home.apply(this, arguments), s = Q && spying(), el = $('housePanel'), at = s && s.day < S.day && el && el.querySelector('.mecard'); if (!at) return r; if (s.lid == null) { s.lid = any('lid', T.lid); G.save(); }
    const d = document.createElement('div'); d.className = 'card rl-lid'; d.innerHTML = `<div class="row" style="gap:10px">${pic('lid_note', 2)}<div class="grow"><div class="name">${esc(W('watched'))}</div>${plain(s.who) ? `<div>"${esc(s.lid)}"</div>` : ''}<div class="sub">${esc(W('lid_s', { name: nm(s.who) }))}</div></div></div>`; at.after(d); return r;
  };
  // the map
  const shelter = M.drawShelter; M.drawShelter = function (c) { try { drawPeek(this, c); } catch (e) { console.warn('rules map', e); } return shelter.apply(this, arguments); };
  const tap = M.tap; M.tap = function (x, y) { const at = Q && S && S.rules && looking(this.t) && this.v.z >= 0.9 && HEDGE(); if (at) { const [a, b] = this.v.ws(at[0] + 6, at[1] + 4); if (Math.hypot(a - x, b - y) <= 26 && tapPeek(this.ui)) return; } return tap.apply(this, arguments); };
}
export async function init() {
  const j = await fetch('data/rules.json').then(r => (r.ok ? r.json() : null)).catch(() => null); if (!j) return; Q = j.numbers; RU = j.rules; T = j.words;
  const shows = (lot, id, how) => state(lot)[id] === how, bans = (lot, b) => { if (!S.rules || !S.rules.h[lot]) return false; const o = state(lot); for (const id in o) if (o[id] !== 'broken' && RU[id].ban.includes(b)) return true; return false; };
  Object.assign(G.RULES, { offer: offerK, roll, hold, early, clean, shows, bans, lit, floor, draw, yard, morning }); G.APPS_K.push(appsK); G.mornings.push(morning); G.onReset.push(() => { rev++; duck = 0; }); G.on(w => { if (w === 'change') rev++; }); ST.addStuff(rows);
  BITS.loaded.then(() => { if (BITS.BD.data) for (const id in j.bits) { BITS.BD.data.bits[id] = j.bits[id]; BITS.BD.data.live.push(id); } });
  try { const a = await fetch('assets/sprites/rules.json').then(r => (r.ok ? r.json() : null)); if (a) { a.img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'assets/sprites/rules.png'; }); ART = a; } } catch (e) { ART = null; }
}
export const numbers = () => Q, book = () => T, all = () => RU;
