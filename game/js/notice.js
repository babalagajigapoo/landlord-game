// Giving notice (Marnie). From a tenant's own page: a button, a card that says what it costs, and seven days. Everybody in the
// house goes together. Real people and houses with children get the kind version: no paper on the door, no headline, warm words.
// The five who came with the houses (Dot, Gerald, Roni, Lonnie, Feather) ask to come back after a few weeks, hearts and stories kept.
// Numbers and words: data/notice.json. Not "evicted": in this game that's somebody who left unhappy (game.js moods).
// Save, made the first time it's needed: S.notice = {
//   on: { <lot>: { lot, ids, hids, lead, day, due, kind, g, tone, rep, clean, refund, hold: { hid: { until, asked, renew } }, ran, from, yours, i, four } },
//   days: [day given], ever, gone: [{ id, day, g }], away: { <one of the five>: { day, rent, pend } }, ask: { <group>: { want, next, told } },
//   rents: { id: rent }, back: { id: day }, put: { <legend>: { day, pts } }, talk, cx: { day, n } }
import { D, S } from './game.js';
import * as G from './game.js';
import * as C from './clock.js';
import * as N from './newcomers.js';
import * as F from './folk.js';
import * as FX from './fix/fixup.js';
import * as SQ from './fix/squat.js';
import * as SL from './fix/sell.js';
import * as OP from './fix/opening.js';
import * as SPK from './speech.js';
import * as LV from './levels.js';
import * as HD from './hoods.js';
import * as R from './rep.js';
import * as MM from './match.js';
import * as uk from './uikit.js';

export let T = null;                                  // data/notice.json
let LET = null;                                       // one letter at a time (Fern, js/letters.js), once it's there
const NB = 'neighbor', FIVE = ['dot', 'gerald', 'roni', 'lonnie', 'feather'], rents0 = {};
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o && o[k] != null ? o[k] : '');
const W = (k, o) => fill(T.words[k], o), Q = () => T.rules;
const money = n => G.fmtMoney(n), addr = lot => (G.lot(lot) || {}).address || '', nm = id => G.senderName(id), pl = n => (n === 1 ? '' : 's');
const EMPTY = { on: {}, days: [], gone: [], away: {}, ask: {}, rents: {}, back: {}, put: {}, cx: {} };
const peek = () => (S && S.notice) || EMPTY;
const st = () => { if (!S.notice) S.notice = {}; const n = S.notice; for (const k in EMPTY) if (n[k] == null) n[k] = Array.isArray(EMPTY[k]) ? [] : {}; if (n.ever == null) n.ever = 0; return n; };
const hash = s => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const rnd = s => { let t = (hash(s) + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const byWeight = (o, r) => { const L = Object.entries(o); r *= L.reduce((a, x) => a + x[1], 0); for (const [k, w] of L) { r -= w; if (r < 0) return k; } return L[0][0]; };

export async function init() {
  const r = await fetch('data/notice.json'); if (!r.ok) throw new Error('data/notice.json ' + r.status); T = await r.json();
  for (const id of FIVE) rents0[id] = (D.week1.tenants[id] || {}).rent;
  G.TEXTERS[NB] = T.words.neighbor;
}

// ---------------------------------------------------------------- who
const five = id => FIVE.includes(id);
const hidOf = id => (S.tenants[id] || {}).hh || null;
const person = id => { const h = hidOf(id) && N.hhDef(hidOf(id)); return F.person(id) || (h ? (h.people || []).find(p => p.id === id) : null) || null; };
const young = id => { const p = person(id) || {}; return F.isMinor(id) || !!p.minor || !!p.child || !!(D.game.cast[id] || {}).child || (p.age > 0 && p.age < 18); };
const kidsAt = lot => G.tenantsIn(lot).some(t => young(t) || !!((hidOf(t) && N.hhDef(hidOf(t))) || {}).kids);
const realAt = lot => G.tenantsIn(lot).some(t => G.realOf(t) || F.isProtected(t));
export const kindly = lot => realAt(lot) || kidsAt(lot);
const legendOf = id => { const m = String(id).match(/^lg_([a-z]+)/); return m ? m[1] : null; };
// their way of talking (match.json's five groups); somebody written by hand without one always gets the same one
const groupOf = id => { const l = legendOf(id); if (l) return T.legends[l] || null; if (five(id)) return 'quiet'; const L = Object.keys(T.tones); return MM.groupOf(id) || L[hash(id) % L.length]; };
const silent = id => T.silent.includes(legendOf(id));
const leadOf = lot => { const ids = G.tenantsIn(lot), r = ids.find(G.realOf); return r ? G.realWriter(r) : ids.find(t => !young(t)) || ids[0]; };
export const active = lot => peek().on[lot] || null;
export const on = id => { const h = (S.tenants[id] || {}).house; return !!(h && peek().on[h]); };
export const left = n => Math.max(0, n.due - S.day);
export const away = id => { const a = peek().away; return !!a[id]; };
const anyAway = () => { for (const k in peek().away) return true; return false; };

// can it be done today? null: yes. 'none': no button at all. 'date' and 'sale': the button says why not
export function blocked(lot) {
  if (!T || !lot || !G.owned(lot) || !G.tenantsIn(lot).length || (G.lot(lot) || {}).kind === 'shop' || SQ.at(lot) || OP.early() || G.SHOW.on) return 'none';
  if (SL.selling(lot)) return 'sale';
  const d = (S.mm || {}).date, ids = G.tenantsIn(lot);
  return G.DATE.on(lot) || (d && (ids.includes(d.a) || ids.includes(d.b) || d.lot === lot)) ? 'date' : null;
}
// ---------------------------------------------------------------- what it costs, the same on the card and on the day
const lately = () => peek().days.filter(d => S.day - d < Q().rep_days).length;
export function costs(lot) {
  const ids = G.tenantsIn(lot), due = S.day + Q().days, house = FX.on && FX.isHouse(lot), more = lately();
  const early = ids.filter(t => { const I = S.hh[hidOf(t)]; return I && I.until > due && I.until < 900000; });
  return { ids, due, more, rep: Q().rep + Q().rep_more * more, clean: house ? Math.round(FX.P.goodPrice(G.lot(lot)) * FX.rules().moveout.cleaning_k / 5) * 5 : 0, refund: Math.round(early.reduce((a, t) => a + G.rentOf(t), 0)) };
}

// ---------------------------------------------------------------- the words
const KIN = /\b(sister|brother|cousin|mom|aunt|uncle|buddy)\b/i;
const pickLine = (id, L, key) => {
  let l = (L || []).filter(x => ok(x, five(id) ? groupIds(groupKey(id)) : null)); if (!five(id) && (!F.isMade(id) || MM.written(id))) l = l.filter(x => !KIN.test(x));   // nobody written by hand gets a brother nobody gave them
  if (F.isClean(id)) l = l.filter(F.lineOk);
  return l.length ? SPK.freshest('ntc:' + id, l, x => 'ntc|' + key + '|' + x.slice(0, 26)) : null;
};
// said out loud: what: hearing_it, the_seven_days, taken_back, at_the_door
function spoken(id, what, n) {
  const A = T.said, r = G.realOf(id); if (silent(id)) return null;
  if (r) return what === 'at_the_door' ? pickLine(id, A.real[r === 'baileys' ? id.split('_').pop() : r], r) : null;      // the real people only ever say their own
  if (n.kids) return what === 'taken_back' ? null : pickLine(id, A.children, 'kids');
  if (five(id)) { const L = A.five[id], k = { hearing_it: 'hearing_it', the_seven_days: 'going', at_the_door: 'going', asking_back: 'asking_back', back_home: 'back_home' }[what]; if (k) return pickLine(id, L[k].filter(x => x !== n.said4), k);   // (the day-four one isn't their goodbye too)
    const l = pickLine(id, (A[what] || {}).quiet, what); return !l || id === 'gerald' ? l : id === 'dot' ? l.toUpperCase() : l.toLowerCase().replace(/\.$/, ''); }
  return pickLine(id, (A[what] || {})[groupOf(id)], what);
}
// a text or a knock. o.said: out loud, so nobody's phone types it; o.lead: a line above it
function text(from, lines, replies, at, o = {}) {
  const id = G.dynText(from, 'ntc', lines, replies || [], at || 'evening'), e = S.msgs.dyn[id];
  if (o.said) { e.bubbles = lines; e.visit = true; } if (o.lead) e.lead = o.lead; if (o.pic) e.ntcPic = o.pic; return id;
}
// a letter that waits its turn (Fern's calm rule) goes out through js/letters.js, so it's on the to do list and tidies up after itself
function letter(k, from, line, replies, o = {}) {
  if (!LET) return text(from, [line], replies, 'midday', { said: true, lead: o.lead });
  LET.send(k, { from, say: [line], replies: replies.map(r => Object.assign({ do: r.effects.nt.do }, r)), at: 'midday' });
  const x = S.letters.out[k], e = x && S.msgs.dyn[x.dyn]; if (!e) return null; e.bubbles = [line]; e.visit = true; if (o.lead) e.lead = o.lead; return e.id;
}
const MINE = /^dyn_(ntc|letter_(back_|notice))/;
const written = k => T.text[k] || [];
function paper(k) {                                   // tomorrow's front page
  const L = T.paper[k], x = SPK.freshest('ntcpaper', L, y => 'ntcp|' + y.head); if (!x) return; if (!S.lgHeads) S.lgHeads = [];
  let you = SPK.youName(); if (/^(boss|you)$/i.test(you)) you = 'the landlord'; S.lgHeads.push({ day: S.day, head: x.head, sub: fill(x.story, { name: you }).replace(/^the/, 'The'), ntc: k });
}

// ---------------------------------------------------------------- giving it, and taking it back
export function give(lot, o = {}) {
  if (blocked(lot) || active(lot)) return null;
  const s = st(), c = costs(lot), lead = leadOf(lot), kind = kindly(lot), kids = kidsAt(lot), g = groupOf(lead), hold = {};
  const hids = [...new Set(c.ids.map(hidOf).filter(h => h && S.hh[h]))];
  for (const h of hids) { const I = S.hh[h]; hold[h] = { until: I.until, asked: I.asked || 0, renew: !!I.renew }; I.ending = S.day; }
  const n = s.on[lot] = { lot, ids: c.ids, hids, lead, day: S.day, due: c.due, kind, kids, g, rep: c.rep, clean: c.clean, refund: c.refund, hold,
    tone: legendOf(lead) || !T.tones[g] ? 'takes_it_well' : byWeight(T.tones[g], rnd(lead + S.day)), from: o.from || null, yours: !!o.yours, i: o.i };
  for (const id of c.ids) drop(id, e => /^dyn_(mm|lease_|welcome_)/.test(e));                // nobody's asking to move in together, or about the lease, or saying hello
  const w = !kind && five(lead) ? null : pickLine(lead, written(kind ? 'kind_leaving' : n.tone), 'give'); if (w && !silent(lead)) text(lead, [w]);
  if (!kind) { const k = !s.ever ? 'first' : s.days.filter(d => S.day - d < Q().rep_days).length + 1 >= Q().many ? 'many' : 'again'; s.ever++; n.ran = k; paper(k); s.talk = S.day; }
  s.days.push(S.day);
  G.remember('gave_notice', { who: lead, house: lot }); G.save(); G.emit('change'); return n;
}
export function takeBack(lot, o = {}) {
  const s = st(), n = s.on[lot]; if (!n) return null; delete s.on[lot];
  for (const h in n.hold) { const I = S.hh[h], H = n.hold[h]; if (!I) continue; delete I.ending; Object.assign(I, H); if (I.until < S.day + 4) { I.until = S.day + 4; if (!I.renew) I.asked = 0; } }
  const i = s.days.indexOf(n.day); if (i >= 0) s.days.splice(i, 1);
  if (!n.kind) {
    for (const t of G.tenantsIn(lot)) if (S.tenants[t].pts > 20) S.tenants[t].pts = Math.max(20, S.tenants[t].pts - Q().back_pts);
    const j = (S.lgHeads || []).findIndex(h => h.ntc === n.ran && h.day === n.day);
    if (j >= 0) { S.lgHeads.splice(j, 1); if (n.ran === 'first') s.ever = 0; } else paper('taken_back');
    s.talk = null;
  }
  for (const id of n.ids) drop(id, e => /^dyn_ntc/.test(e));
  if (n.from) { const x = s.cx; x.kept = S.day; }
  G.remember('took_notice_back', { who: n.lead, house: lot }); if (!o.quiet) G.save(); G.emit('change'); return n;
}
// texts from somebody that shouldn't come any more, or wait for an answer any more
function drop(id, test) {
  const m = S.msgs; if (m.pending[id]) { m.pending[id] = m.pending[id].filter(e => !test(e)); if (!m.pending[id].length) delete m.pending[id]; }
  m.queue = m.queue.filter(q => { const e = G.findEvent(q.id); return !(e && e.from === id && test(q.id)); });
}

// ---------------------------------------------------------------- the day they go
function go(n, news) {
  const s = st(), lot = n.lot, ids = G.tenantsIn(lot), lead = ids.includes(n.lead) ? n.lead : leadOf(lot), names = G.names(ids), wasFive = ids.filter(five), o = { names, address: addr(lot) };
  const others = new Set(); for (const [k, v] of Object.entries((S.mm || {}).pairs || {})) if (['friends', 'seeing', 'couple'].includes(v.st)) { const [a, b] = k.split('|'); if (ids.includes(a) !== ids.includes(b)) others.add(ids.includes(a) ? b : a); }
  for (const h of n.hids) { const r = (S.hh[h] || {}).ref; if (r && !ids.includes(r)) others.add(r); } for (const id of wasFive) for (const f of T.friends[id] || []) if (!ids.includes(f)) others.add(f);
  // the last words, before anybody's gone: at your door
  const last = realAt(lot) && G.realOf(lead) === 'baileys' ? ['lg_baileys_kelly', 'lg_baileys_dez'].filter(t => ids.includes(t)) : [lead], say = last.map(t => [t, spoken(t, 'at_the_door', n)]).filter(x => x[1]);
  const pts = {}; for (const t of ids) pts[t] = S.tenants[t].pts;
  // what they owe comes in, and a week goes back
  const owed = Math.round(ids.reduce((a, t) => a + (S.tenants[t].due || 0), 0) * 100) / 100;
  if (owed > 0) { G.addCash(owed - G.MONEY.share(owed));      // (Grandma's share, if you owe her)
    news.push({ t: 'rent', text: W('rent_in', { names, money: money(owed) }) }); }
  for (const t of ids) { S.tenants[t].due = 0; S.tenants[t].late = null; S.tenants[t].leaving = 0; }
  for (const t of ids) if (!five(t)) { drop(t, () => true); S.msgs.follow = S.msgs.follow.filter(f => (G.findEvent(f.id) || {}).from !== t); }
  if (wasFive.length) {
    for (const t of wasFive) { s.away[t] = { day: S.day, rent: (G.tdef(t) || {}).rent, pend: S.msgs.pending[t] || [] }; delete S.msgs.pending[t]; delete s.back[t]; }
    try { FX.movedOut('five', lot, wasFive, 'notice', news); } catch (e) { console.warn('notice', e); }
    for (const t of wasFive) Object.assign(S.tenants[t], { house: null, left: S.day, due: 0, late: null, warn: 0, sour: 0, early: 0 });
    S.msgs.queue = S.msgs.queue.filter(q => { const e = G.findEvent(q.id); if (!e || !wasFive.includes(e.from)) return true; if (!skip(e)) return true; if (!q.sp) S.msgs.follow.push({ id: q.id, day: S.day + 1 }); return false; });   // the story waits; small talk doesn't
    G.did('moved_out', { who: wasFive[0], house: lot, why: 'notice' }); news.push({ t: 'rent', text: W('gone', o) });
    for (const t of wasFive) s.ask[groupKey(t)] = { want: false, next: S.day + Q().back_after };
  }
  const heads0 = (S.lgHeads || []).length;
  for (const h of n.hids.slice().sort((a, b) => !!(S.hh[a] || {}).with - !!(S.hh[b] || {}).with)) {     // of a couple, the one with the lease first: the other goes along
    const I = S.hh[h]; if (!I) continue; const l = legendOf(h); delete I.ending; N.moveOut(h, 'notice', news); if (l) s.put[l] = { day: S.day, pts };
  }
  if ((S.lgHeads || []).length > heads0) S.lgHeads.length = heads0;       // a legend's own goodbye headline is for when it was their idea
  const back = Math.min(n.refund, Math.max(0, S.cash));                   // never takes your last dollar and then some
  if (back > 0) { G.addCash(-back); news.push({ t: 'rent', text: W('refund_in', { names, money: money(back) }) }); }
  R.add(-n.rep, null, W(n.kind ? 'log_kind' : 'log', { names }));
  if (!n.kind) for (const t of others) { const x = S.tenants[t]; if (x && x.house) x.pts = Math.max(0, (x.pts || 0) - Q().friend_pts); }
  delete s.on[lot];
  if (say.length) text(say[0][0], say.map(([t, l], i) => (i ? nm(t) + ': ' : '') + l), [], 'morning', { said: true, lead: W('door', { name: say.length > 1 ? G.names(say.map(x => x[0])) : nm(say[0][0]) }) });
  if (!n.kind && !five(lead) && !silent(lead)) s.gone.push({ id: lead, day: S.day + Q().nicer_from + Math.floor(rnd(lead + S.day + 'n') * Q().nicer_over), g: n.g });
  if (n.yours && n.from) { const t = T.complaint_opens[n.i]; if (t) G.openProblem(lot, t, 'text'); news.push({ t: 'bad', text: W('after', o) }); }
}

// ---------------------------------------------------------------- every morning (game.js NOTICE), before the legends' stories and the leases
function morning(d, news) {
  if (!T) return; const s = peek();
  if (s !== EMPTY) {
    for (const lot of Object.keys(s.on)) {
      const n = s.on[lot], ids = G.tenantsIn(lot);
      if (!ids.length || !G.owned(lot) || !n.ids.some(t => ids.includes(t))) { delete s.on[lot]; continue; }     // gone some other way
      if (d >= n.due) { try { go(n, news); } catch (e) { console.error('notice', e); delete s.on[lot]; } continue; }
      if (!n.kind && !n.four && d >= n.day + Q().day_four) { n.four = d; fourth(n); }
    }
    for (const x of s.gone.slice()) if (d >= x.day) {
      s.gone.splice(s.gone.indexOf(x), 1); if (!S.tenants[x.id] || S.tenants[x.id].house) continue;
      const l = pickLine(x.id, written('moved_nicer'), 'nicer'); if (l) text(x.id, [l], [], 'midday', { pic: /has a pool/.test(l) ? 'pool' : /new porch/.test(l) ? 'porch' : null });
    }
    follows(d); asks(d);
  }
  complain(d);
}
function fourth(n) {
  const id = n.lead, l = five(id) ? spoken(id, 'the_seven_days', n) : pickLine(id, written('day_four'), 'four'); if (!l || silent(id)) return;
  n.said4 = l; const say = five(id) ? spoken(id, 'taken_back', n) : pickLine(id, written('taken_back'), 'back');
  text(id, [l], [{ label: W('take'), effects: { nt: { do: 'take', lot: n.lot, day: n.day } }, then: say ? [say] : [] }, { label: W('still'), then: [] }], 'midday', { said: five(id) });
}

// ---------------------------------------------------------------- the five who came with the houses: gone for a while, never for good
const groupKey = id => (T.together.find(L => L.includes(id)) || [id])[0], groupIds = k => T.together.find(L => L[0] === k) || [k];
const names5 = () => Object.keys(peek().away);
const saysName = not => { const L = names5().filter(x => !not || !not.includes(x)); return L.length ? new RegExp('\\b(' + L.join('|') + ')\\b', 'i') : null; };
const blobs = new WeakMap(), blob = x => { if (typeof x !== 'object' || !x) return String(x); let b = blobs.get(x); if (b == null) blobs.set(x, b = JSON.stringify(x)); return b; };
// may this be said, printed or played today? Not when it's about one of the five who isn't here
export function ok(x, not) { const r = saysName(not); return !r || !r.test(blob(x)); }
// a story text from them or about them waits (follow) or skips (the week's own days). Texts this file writes always go
export function skip(e) { if (!anyAway() || !e || MINE.test(e.id)) return false; return away(e.from) || (!/^dyn_/.test(e.id) && !ok({ b: e.bubbles, r: e.replies })); }
const lostHouse = e => { const p = (D.game.event_problems || {})[e.id], h = (S.tenants[e.from] || {}).house; return !!p && !!h && p.house !== h; };    // about something broken in a house that isn't theirs any more
function follows(d) {
  if (!anyAway() && !peek().stag) return;
  S.msgs.follow = S.msgs.follow.filter(f => { const e = G.findEvent(f.id); return !e || !lostHouse(e); });
  if (anyAway()) for (const f of S.msgs.follow) if (f.day <= d && skip(G.findEvent(f.id))) f.day = d + 1;
}
function asks(d) {
  const s = peek();
  for (const k of T.together.map(L => L[0])) {
    if (!groupIds(k).some(away)) continue; const a = s.ask[k] || (s.ask[k] = { want: false, next: d }); if (a.want || d < a.next) continue;
    if (LET && !LET.ask('back_' + k, {})) continue;
    const ids = groupIds(k), who = ids[Math.floor(rnd(k + d) * ids.length)], l = pickLine(who, written('asking_back_' + who), 'ask' + who); if (!l) continue;
    a.want = true; a.asked = d;
    letter('back_' + k, who, l, [{ label: W('yes_back'), effects: { nt: { do: 'back', k } }, then: [] }, { label: W('not_now'), effects: { nt: { do: 'later', k } }, then: [] }]);
  }
}
const later = k => { if (LET) LET.done('back_' + k); const a = st().ask[k]; if (a) { a.want = false; a.next = S.day + Q().back_again; } S.apps = (S.apps || []).filter(x => x.back !== k); };
// the household the applicant card shows for them: never one of people.json's, so nothing else ever picks it
export function hh(id) {
  const k = T && String(id).startsWith('back_') ? String(id).slice(5) : null; if (!k || !FIVE.includes(k)) return undefined;
  const ids = groupIds(k), said = ids.map(t => [t, T.said.five[t].asking_back[S.day % T.said.five[t].asking_back.length]]);
  return { id, back: k, kind: ids.length > 1 ? 'roommates' : 'single', people: ids.map(t => ({ id: t, name: D.game.cast[t].name, full: D.game.cast[t].full, sex: D.game.cast[t].sex, voice: (D.week1.tenants[t] || {}).voice, traits: (D.week1.tenants[t] || {}).traits || [], job: '', bio: D.game.cast[t].bio })),
    pitch: said.map(x => x[1]), pitch_who: said.map(x => x[0]), good: W('good'), red_flag: W('flag'), beds: T.back_beds[T.together.findIndex(L => L[0] === k)], rent: 1, likes: 'any', open_ended: true };
}
// first in line for any empty house you list, once they've asked
function apply(lot) {
  let n = 0; if (!T) return 0;
  for (const L of T.together) {
    const k = L[0], a = peek().ask[k]; if (!L.some(away) || !a || !a.want || S.apps.some(x => x.back === k)) continue;
    const h = hh('back_' + k), li = S.listed[lot]; if (!li || h.beds > (G.lot(lot).beds || 1)) continue;
    S.apps.unshift({ id: 'a' + Math.random().toString(36).slice(2, 7), hh: h.id, back: k, lot, day: S.day, until: S.day + 60, rent: N.asking(lot, li.level), rentLevel: li.level }); n++;
    S.news.push({ t: 'good', lot, text: W('asks', { names: G.names(L), address: addr(lot) }) });
  }
  return n;
}
function moveBack(a, h) {
  const s = st(), ids = h.people.map(p => p.id), each = Math.round(a.rent / ids.length); let wait = S.day + 1;
  for (const t of ids) {
    const v = s.away[t] || {}, x = S.tenants[t]; delete s.away[t]; s.back[t] = S.day; s.rents[t] = each; D.week1.tenants[t].rent = each;
    Object.assign(x, { house: a.lot, since: S.day, due: 0, late: null, early: 0, warn: 0, sour: 0 }); delete x.left; FX.rentK(t);
    const pend = (v.pend || []).filter(e => { const q = G.findEvent(e); return q && !lostHouse(q); }); if (pend.length) S.msgs.pending[t] = pend.concat(S.msgs.pending[t] || []);
  }
  delete s.ask[h.back]; for (const t of ids) drop(t, e => MINE.test(e)); if (LET) LET.done('back_' + h.back);
  for (const f of S.msgs.follow) { const e = G.findEvent(f.id); if (e && f.day <= S.day + 1 && ids.includes(e.from)) f.day = ++wait; }      // what waited comes a day apart
  G.did('new_tenant', { who: ids[0], house: a.lot }); LV.addXP(30, 'leases'); G.save(); G.emit('change'); return h;
}
// the rent they pay now is the new house's: week1.json's numbers go back first, then this save's
function loaded() { if (!T) return; for (const id of FIVE) if (D.week1.tenants[id] && rents0[id] != null) { const r = peek().rents[id]; D.week1.tenants[id].rent = r != null ? r : rents0[id]; } }

// ---------------------------------------------------------------- the real people and other legends you asked to go
// a real one can come back the way they came the first time, a few weeks later: the pick reads this copy, never the save's own record
function legends(L) {
  if (!T) return L; const P = peek().put; let out = null;
  for (const k in P) { if (!G.realOf('lg_' + k) || S.day - P[k].day < Q().legend_back_after || (L.lived || {})[k] > P[k].day) continue; out = out || Object.assign({}, L, { lived: { ...L.lived }, gone: { ...L.gone } }); delete out.lived[k]; delete out.gone[k]; }
  return out || L;
}
function movedIn(h) { const s = peek(), k = h.legend, p = k && s.put[k]; if (!p) return; for (const x of h.people) if (S.tenants[x.id] && p.pts[x.id] != null && G.realOf(x.id)) S.tenants[x.id].pts = Math.max(S.tenants[x.id].pts, p.pts[x.id]); delete s.put[k]; }

// ---------------------------------------------------------------- a neighbor complains (Level 6)
function targets(d) {
  return S.owned.filter(lot => { const ids = G.tenantsIn(lot); return ids.length && !blocked(lot) && !active(lot) && !kindly(lot) && !F.cleanLot(lot)
    && ids.every(t => !five(t) && !legendOf(t) && !S.tenants[t].late && !(S.tenants[t].due > 0) && !S.tenants[t].leaving && d - (S.tenants[t].since || 0) >= Q().complaint_lived && !G.realOf(t)); });
}
export function complain(d, o = {}) {
  if (!T || G.SHOW.on || !o.now && (LV.level() < Q().complaint_level || OP.on())) return null; const x = peek().cx || {};
  if (!o.now && (d - (x.day == null ? -99 : x.day) < Q().complaint_every || Object.keys(peek().on).length || (rnd('cx' + d + (S.seed || 0)) > Q().complaint_chance && !x.line))) return null;
  const L = o.lot ? [o.lot] : targets(d); if (!L.length) return null;
  const s = st(); s.cx.line = 1; if (LET && !o.now && !LET.ask('notice', { isNew: !s.cx.n })) return null;
  const lot = L[Math.floor(rnd('cl' + d) * L.length)], i = o.i != null ? o.i : (s.cx.i == null ? hash('ci' + S.seed) : s.cx.i + 1) % written('complaint').length, yours = o.yours != null ? o.yours : rnd('cy' + d + S.seed) < Q().complaint_yours;
  s.cx = { day: d, n: (s.cx.n || 0) + 1, i, lot, yours, ids: G.tenantsIn(lot) }; const nt = k => ({ nt: { do: k, lot, i } });
  return letter('notice', NB, written('complaint')[i], [{ label: W('talk'), effects: { energy: -1, ...nt('talk') }, then: [] }, { label: W('notice'), effects: nt('give'), then: [] }, { label: W('leave'), effects: nt('leave'), then: [] }], { lead: W('about', { names: G.names(G.tenantsIn(lot)), address: addr(lot) }) });
}
// ---------------------------------------------------------------- answers to texts (effects: { nt: { do } })
function reply(x) {
  if (!T || !x) return; const s = st(), c = s.cx;
  if (x.do === 'take') { const n = s.on[x.lot]; if (n && n.day === x.day) takeBack(x.lot, { quiet: 1 }); return; }
  if (x.do === 'back' || x.do === 'later') { if (x.do === 'later') later(x.k); else for (const lot in S.listed || {}) if (N.isEmpty(lot)) apply(lot); return; }
  const here = c.lot === x.lot && G.tenantsIn(x.lot).some(t => (c.ids || []).includes(t)); if (!here) return;
  if (x.do === 'talk') { const t = c.yours && T.complaint_opens[c.i]; if (t) G.openProblem(x.lot, t, 'text'); setTimeout(() => G.emit('noticed', { lot: x.lot, card: 'found', yours: c.yours, i: c.i, type: t || null }), 350); }
  if (x.do === 'give') setTimeout(() => G.emit('noticed', { lot: x.lot, card: 'ask', from: 'neighbor', yours: c.yours, i: c.i }), 350);
}
// ---------------------------------------------------------------- what they say when you tap them
function poke(id) {
  if (!T || !S || !S.notice || !S.tenants[id]) return null; const s = S.notice, x = S.tenants[id], n = x.house && s.on[x.house], r = Math.random();
  if (n) return young(id) || G.realOf(id) || r > Q().poke ? null : spoken(id, 'the_seven_days', n);
  if (five(id)) return s.back[id] != null && S.day - s.back[id] < 4 && r < Q().poke ? spoken(id, 'back_home', {}) : null;
  if (s.talk == null || S.day - s.talk > Q().neighbors_days || r > Q().neighbor_poke || !x.house || legendOf(id) || young(id) || kindly(x.house) || F.isClean(id)) return null;
  return pickLine(id, T.said.neighbors, 'nb');
}

Object.assign(G.NOTICE, { morning, loaded, reply, skip, apply, hh, moveBack, movedIn, legends, passed: later, on: id => !!T && on(id), holds: hid => !!T && Object.values(peek().on).some(n => n.hids.includes(hid)), rests: k => !!peek().put[k], away: id => anyAway() && away(id), any: anyAway, ok: x => !anyAway() || ok(x), poke: id => { try { return poke(id); } catch (e) { console.warn('notice', e); return null; } } });

// ================================================================ the screens
// two small pictures for the texts that send one: whoever's in the pool, and the porch swing
function cutOut(face) {                               // their portrait without the sky behind it
  const c = document.createElement('canvas'), w = c.width = face.width, h = c.height = face.height, x = c.getContext('2d'); x.drawImage(face, 0, 0); const d = x.getImageData(0, 0, w, h), at = (i, j) => (j * w + i) * 4, k = o => d.data[o] << 16 | d.data[o + 1] << 8 | d.data[o + 2];
  const sky = new Set(), seen = new Uint8Array(w * h), q = []; for (let i = 0; i < w; i++) { sky.add(k(at(i, 0))); q.push([i, 0]); } for (let j = 0; j < h * .6; j++) { sky.add(k(at(0, j))); q.push([0, j], [w - 1, j]); }
  while (q.length) { const [i, j] = q.pop(); if (i < 0 || j < 0 || i >= w || j >= h || seen[j * w + i] || !sky.has(k(at(i, j)))) continue; seen[j * w + i] = 1; d.data[at(i, j) + 3] = 0; q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  x.putImageData(d, 0, 0); return c;
}
function snap(kind, face) {
  const c = document.createElement('canvas'); c.width = 96; c.height = 64; const x = c.getContext('2d'), r = (a, b, w, h, k) => { x.fillStyle = k; x.fillRect(a, b, w, h); };
  if (kind === 'pool') {
    r(0, 0, 96, 64, '#7cc86a'); for (let i = 0; i < 40; i++) r((i * 37) % 96, (i * 23) % 64, 2, 1, '#68b458'); r(6, 12, 84, 46, '#efe6d2'); r(6, 57, 84, 1, '#cbbf9f'); r(10, 16, 76, 38, '#2b2340'); r(11, 17, 74, 36, '#3fa9e0'); r(11, 17, 74, 3, '#2f8cc4');
    for (let i = 0; i < 16; i++) r(14 + (i * 29) % 64, 22 + (i * 11) % 29, 5, 1, i % 3 ? '#7fd0f4' : '#d6f2ff'); for (let i = 0; i < 9; i++) r(12 + i * 8, 13, 1, 3, '#d8ccb0');
    r(70, 2, 2, 12, '#8a6a4a'); r(62, 1, 18, 3, '#e8564f'); r(65, 0, 4, 4, '#fff'); r(73, 0, 4, 4, '#fff'); r(16, 3, 16, 6, '#fff'); r(16, 3, 4, 6, '#f6c945'); r(16, 9, 2, 2, '#8a6a4a'); r(30, 9, 2, 2, '#8a6a4a');
    if (face) { face = cutOut(face); x.imageSmoothingEnabled = false; r(33, 42, 30, 7, '#f28ab0'); r(33, 42, 30, 1, '#ffc0d8'); r(36, 48, 24, 1, '#c8608a'); const w = Math.min(face.width, face.height); x.drawImage(face, 0, 0, face.width, face.height * .86, 48 - 11, 23, 22, Math.round(22 * face.height * .86 / w)); r(33, 43, 30, 4, '#f28ab0'); r(38, 43, 4, 4, '#fff'); r(54, 43, 4, 4, '#fff'); }
  } else {
    r(0, 0, 96, 64, '#bfe4f6'); r(0, 8, 96, 44, '#f2e2b8'); for (let y = 12; y < 52; y += 5) r(0, y, 96, 1, '#dcc890'); r(0, 0, 96, 8, '#a8493e'); r(0, 7, 96, 2, '#2b2340'); r(0, 52, 96, 12, '#b98a5a'); for (let i = 0; i < 96; i += 12) r(i, 52, 1, 12, '#9a6e42'); r(0, 52, 96, 1, '#2b2340');
    r(8, 16, 16, 36, '#2b2340'); r(9, 17, 14, 35, '#3f8f6a'); r(12, 20, 8, 10, '#a8dcf0'); r(20, 35, 2, 2, '#f6c945'); r(2, 9, 4, 43, '#fff'); r(90, 9, 4, 43, '#fff'); r(6, 9, 1, 43, '#c8b88a'); r(89, 9, 1, 43, '#c8b88a');
    r(37, 9, 1, 24, '#6a6484'); r(80, 9, 1, 24, '#6a6484'); r(35, 26, 48, 9, '#2b2340'); r(36, 27, 46, 7, '#c98f52'); for (let i = 40; i < 80; i += 7) r(i, 27, 1, 7, '#8a5a30'); r(35, 36, 48, 5, '#2b2340'); r(36, 37, 46, 3, '#e0a868'); r(42, 29, 9, 7, '#e8564f'); r(68, 29, 9, 7, '#4f8fe0'); r(28, 43, 7, 9, '#c0623a'); r(26, 36, 11, 8, '#4f9a4a'); r(29, 34, 3, 3, '#f28ab0');
  }
  return c;
}
export function installHouse(HV) {
  const P = HV.prototype; if (P.__ntc) return; P.__ntc = true;
  const bands = P.drawBands; P.drawBands = function (ctx, outer, sides) {     // a paper on the front door while notice is on (never the kind version)
    const r = bands.apply(this, arguments), n = outer === false && !sides && T && !this.me && active(this.lotId), f = n && !n.kind && this.plan && (this.plan.front || [])[0];
    if (f) drawPaper(ctx, Math.round(f.x) - 4, Math.round(this.bottom) - 7); return r;
  };
}
function drawPaper(ctx, x, y) { const r = (a, b, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(x + a, y + b, w, h); }; r(0, 0, 9, 11, '#2b2340'); r(1, 1, 7, 9, '#fffdf2'); r(2, 2, 5, 1, '#e0483e'); r(2, 4, 5, 1, '#8a84a0'); r(2, 6, 4, 1, '#8a84a0'); r(2, 8, 3, 1, '#8a84a0'); r(3, -1, 3, 2, '#f6d95a'); }

// a tenant walking the map only where they live: the three with a walker of their own (mapview.js puts them at their first house)
export function installMap(MV) {
  const P = MV.prototype; if (P.__ntc) return; P.__ntc = true;
  const sync = P.syncNewcomers; P.syncNewcomers = function () {
    const r = sync.apply(this, arguments); if (!S || !S.notice && !this._ntc) return r; const keep = this._ntc || (this._ntc = {});
    for (const id of ['gerald', 'dot', 'roni']) {
      const x = S.tenants[id] || {}, first = (D.game.story_lots || {})[id], moved = away(id) || (x.house && x.house !== first && peek().back[id] != null), mine = this.walkers.filter(w => w.who === id && !w.temp);
      if (!moved) { this.walkers = this.walkers.filter(w => !(w.who === id && w.ntc)); if (keep[id] && HD.current() === 'midtown' && !this.walkers.some(w => w.who === id && !w.temp)) this.walkers.push(keep[id]); if (HD.current() === 'midtown') delete keep[id]; continue; }
      for (const w of mine) if (!w.ntc) keep[id] = w; const l = !away(id) && G.lot(x.house), here = l && l.door && HD.hoodOf(l.id) === HD.current();
      this.walkers = this.walkers.filter(w => w.who !== id || (here && w.ntc === l.id));
      if (here && !this.walkers.some(w => w.who === id)) this.walkers.push({ who: id, x: l.door[0] + 6, y: l.door[1] + 5, a: l.door[0] + 4, b: l.door[0] + 8, sp: 0, dir: 1, day: id !== 'roni', night: id === 'roni', ntc: l.id });
    }
    return r;
  };
}
// the house panel is drawn again whenever anything changes, and rows added after that (ours) made it too short to stay scrolled for a moment: it jumped to the top,
// with the last row down in the bottom strip of the screen. This keeps it where it was, on the same page of the same house
export const keepScroll = (ui, draw) => { const at = () => { const e = $('housePanel'), p = e && e.querySelector('.spage:not(.hidden)'); return e && [ui.atHome, ui.houseId, p ? p.dataset.page : ''].join(); }, a = at(), y = a && $('housePanel').scrollTop, r = draw(); if (y && at() === a) $('housePanel').scrollTop = y; return r; };
export function install(UI, HV, MV) {
  installHouse(HV); if (MV) installMap(MV); const P = UI.prototype;
  // ---- one plain row on paper: near the bottom of a tenant's own page (from the map), and under the people in the house menu (their page there)
  const rowHtml = lot => {
    if (!T || !lot || !G.owned(lot) || !G.tenantsIn(lot).length) return ''; const n = active(lot), b = n ? null : blocked(lot); if (b === 'none') return '';
    const sub = n ? W(n.kind ? 'on_kind' : 'on', { n: left(n), s: pl(left(n)) }) : b ? W('blocked_' + b) : '';
    return `<div class="cl-paper" style="margin:8px 0 6px"><button class="cl-row" id="${n ? 'ntBack' : 'ntGo'}" ${b ? 'disabled' : ''}><span class="t"><span class="name">${esc(n ? W('take') : W(kindly(lot) ? 'kind' : 'give'))}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span>${b ? '' : '<span class="go">&#9654;</span>'}</button></div>`;
  };
  const wire = (ui, box, lot, t) => { const g = box.querySelector('#ntGo'), k = box.querySelector('#ntBack'); if (k) k.onclick = () => ui.ntTake(lot); if (g && !g.disabled) g.onclick = () => ui.ntAsk(lot, t ? { t } : {}); };
  const sheet = P.personSheet; P.personSheet = function (t) {
    const r = sheet.apply(this, arguments), no = $('mNo'), lot = (S.tenants[t] || {}).house, h = no && rowHtml(lot); if (!h) return r;
    const old = $('housePanel') && $('housePanel').querySelector('.ntrow'); if (old) old.remove();      // (one of it at a time)
    no.insertAdjacentHTML('beforebegin', h); wire(this, $('overlay'), lot, t); return r;
  };
  const panel = P.renderHousePanel; P.renderHousePanel = function () { return keepScroll(this, () => {
    const r = panel.apply(this, arguments), el = $('housePanel'), pg = !this.atHome && this.houseId && el && el.querySelector('.spage[data-page="people"]'), h = pg && !pg.querySelector('#ntGo, #ntBack') && rowHtml(this.houseId); if (!h) return r;
    const d = document.createElement('div'); d.className = 'ntrow'; d.style.paddingBottom = '76px'; d.innerHTML = h;      // (nothing to touch at the very bottom of the screen)
    pg.appendChild(d); wire(this, d, this.houseId); return r;
  }); };
  const status = P.tenantStatus; P.tenantStatus = function (t) {
    const r = status.apply(this, arguments), n = T && active((S.tenants[t] || {}).house); if (!n) return r; const d = left(n), tag = `<span class="tag ${n.kind ? '' : 'alarm'}">${esc(W(n.kind ? 'tag_kind' : 'tag', { n: d, s: pl(d) }))}</span>`;
    const x = r.replace(/<span class="tag">(Lease:|No lease|Here to stay)[^<]*<\/span>/, tag); return x !== r ? x : r + `<div class="tags">${tag}</div>`;
  };
  // ---- what it costs, before you say yes
  P.ntAsk = function (lot, o = {}) {
    const b = blocked(lot); if (b || active(lot)) { uk.sfx('nope'); if (b && b !== 'none') this.toast(W('blocked_' + b)); return this.closeModal(); }
    const c = costs(lot), kind = kindly(lot), names = G.names(c.ids), row = (a, v, s) => `<div class="row" style="margin:5px 0;align-items:baseline"><div class="grow"><div class="name">${esc(a)}</div>${s ? `<div class="sub">${esc(s)}</div>` : ''}</div><div class="name" style="color:#c0362f">${esc(v)}</div></div>`;
    const sour = c.ids.some(t => G.hearts(t) < 2), pals = !kind; uk.sfx('flip', { vol: .6 });
    this.modal(`<h2>${esc(W(kind ? 'kind' : 'give'))}</h2><div class="row wrap" style="gap:8px">${c.ids.map(t => `<span data-portrait="${t}"></span>`).join('')}</div><div class="sub" style="margin-top:6px">${esc(W('who', { names, address: addr(lot) }))}</div>
      <div class="card warm" style="margin-top:6px"><div class="sub">${esc(W('when', { weekday: C.weekdayOf(c.due), n: Q().days }))}</div>${c.clean ? row(W('clean'), '−' + money(c.clean)) : ''}${c.refund ? row(W('refund'), '−' + money(c.refund), W('refund_why')) : ''}${row(W('rep'), '−' + c.rep, c.more ? W('rep_more', { n: c.more, s: pl(c.more) }) : '')}${pals ? `<div class="sub" style="margin-top:4px">${esc(W('friends'))}</div>` : ''}${sour && !kind ? `<div class="sub" style="margin-top:4px">${esc(W('mess'))}</div>` : ''}</div>
      <div class="sub" style="margin-top:6px">${esc(W('back_note'))}</div><button class="btn ${kind ? 'orange' : 'red'} wide" id="mYes" style="margin-top:8px">${esc(W(kind ? 'kind' : 'give'))}</button><button class="btn small gray wide" id="mNo" style="margin-top:6px">${esc(W('no'))}</button>`);
    this.faces($('overlay'), 56, 52); $('mNo').onclick = () => (o.t && S.tenants[o.t] ? this.personSheet(o.t) : this.closeModal());
    $('mYes').onclick = () => { const n = give(lot, o); if (!n) { uk.sfx('nope'); return this.closeModal(); } this.ntSay(n, spoken(n.lead, 'hearing_it', n), W('done', { weekday: C.weekdayOf(n.due) }), n.tone === 'storms_off' && !n.kind ? 'door_slam' : 'pop'); };
  };
  P.ntTake = function (lot) { const n = active(lot), l = n && spoken(n.lead, 'taken_back', n); if (!takeBack(lot)) return this.closeModal(); this.ntSay(n, l, W('stay'), 'cheer_small_B'); };
  // their face, what they said, and what happens now
  P.ntSay = function (n, line, note, sfx) {
    uk.sfx(sfx); this.modal(`<div class="row" style="gap:10px"><span data-portrait="${n.lead}"></span><div class="grow"><div class="name">${esc(nm(n.lead))}</div>${line ? `<div class="opsay" style="margin:4px 0 0">"${esc(line)}"</div>` : `<div class="sub">${esc(note)}</div>`}</div></div>${line ? `<div class="sub" style="margin-top:8px;text-align:center">${esc(note)}</div>` : ''}<button class="btn green wide" id="mNo" style="margin-top:8px">${esc(W('ok'))}</button>`);
    this.faces($('overlay'), 56, 52); $('mNo').onclick = () => { this.closeModal(); if (this.screen === 'house' && this.houseId && this.renderHousePanel) this.renderHousePanel(); };
  };
  P.ntFound = function (o) {
    const ids = G.tenantsIn(o.lot), names = G.names(ids), t = o.type && D.game.problems[o.type]; uk.sfx('flip', { vol: .6 });
    this.modal(`<div class="row" style="gap:8px">${ids.map(x => `<span data-portrait="${x}"></span>`).join('')}<div class="grow"><div class="sub">${esc(W('found', { names }))}</div></div></div><div class="sub" style="margin-top:8px">${esc(o.yours ? written('your_fault')[o.i] : W('found_ok', { names }))}</div>${o.yours && t ? `<div class="card problem" style="margin-top:8px"><span class="name" style="color:#c0362f">${esc(W('found_card', { problem: t.title }))}</span></div>` : ''}<button class="btn green wide" id="mNo" style="margin-top:8px">${esc(W('ok'))}</button>`);
    this.faces($('overlay'), 56, 52); $('mNo').onclick = () => this.closeModal();
  };
  // ---- a picture under the text that came with one
  const th = P.renderThread; P.renderThread = function () {
    const r = th.apply(this, arguments), L = S.msgs.threads[this.thread] || [], el = $('listPanel'); if (!T || !el || !S.notice) return r;
    L.forEach((m, i) => { if (!m.pic) return; const b = el.querySelectorAll('.chat .bub')[i]; if (!b) return; const f = this.portrait(this.thread, 56), k = snap(m.pic, f && f.getContext ? f : null); k.style.cssText = 'display:block;width:192px;height:128px;image-rendering:pixelated;border:2px solid var(--ink);border-radius:6px;margin-top:6px'; b.appendChild(k); if (i === L.length - 1) { const s = el.querySelector('.scroll'); if (s) requestAnimationFrame(() => { s.scrollTop = s.scrollHeight; }); } }); return r;
  };
  G.on((w, x) => {
    if (w === 'texts') for (const e of x || []) if (e.ntcPic) { const L = S.msgs.threads[e.from] || [], m = L[L.length - 1]; if (m) m.pic = e.ntcPic; }
    if (w !== 'noticed') return; const ui = window.__ui; if (!ui || !x) return; if (x.card === 'found') ui.ntFound(x); else if (!active(x.lot)) ui.ntAsk(x.lot, x);
  });
}
// js/letters.js isn't in every copy yet: without it, everything goes when it's ready
export async function letters() { try { LET = await import('./letters.js'); } catch (e) { LET = null; } }
