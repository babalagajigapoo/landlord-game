// Landlord stuff (Marnie): one plain row on a tenant's page, and one list behind it. Be nice, or be a pain; people remember, it shows on
// their face, and they get you back. Numbers and words: data/stuff.json. The scenes: js/world/w4.js (Pip), played in their own small window.
// Nice: anybody. Pain, paybacks, petitions, strikes: never the real people or a house with children (notice.js kindly()). The main five
// can be annoyed and get you back, but never leave over it. Nobody who's left alone is ever annoyed: only a pain raises a temper.
//   addStuff((lot, lead) => [{ id, kind, text, sub, energy, off: why not today, go: ui => {} }])    more rows from other files. energy is only drawn: spend it in go(ui)
//     kind: 'nice', 'pain', 'trick' (Mess with the house), 'snoop' (Snoop around), 'know' (About them), 'rules' (plain rows, no heading). Shown in that order; an empty one isn't
//   used(lot): they've had their one thing today. did(lot, id, { temper, pts }): something of yours was it (false: they'd had it, or it's no thing for that house)
//   askBack('knock', lot): they get you back for it, if my limits allow (true or false). sendNote(ui, lot, { text, after }): your snippy note, scene and all (true or false)
//   ui.stList(lot): the list again
// Save, made the first time you do something (an old save without it plays on as it was): S.stuff = {
//   h: { <lot>: { who: lead then, t: temper, hot: days it's been boiling, day: last day you did one, last: last pain, did: { id: day }, nice: day, pain: day, off, fee: on their next rent, back: day they last got you back } },
//   doors: { <lot or 'me'>: { day } }, things: { <lot>: thing }, note: { <lot>: day }, mown: { <lot or 'me'>: day }, mower: { <lot>: day it's back },
//   me: [{ k, day, who: [ids], until, seen, card: what was in it }], back: day of the last payback, thank: day of the last thank-you, cards: { <lot>: day of its last card with money }, go: { <lot>: day }, ps: { <street>: { day, until quiet } }, strike: { street, day, until, lots, held: { id: sum }, talk } }
import { D, S } from './game.js';
import * as G from './game.js';
import * as N from './newcomers.js';
import * as F from './folk.js';
import * as FX from './fix/fixup.js';
import * as OP from './fix/opening.js';
import * as SQ from './fix/squat.js';
import * as SL from './fix/sell.js';
import * as HD from './hoods.js';
import * as R from './rep.js';
import * as MM from './match.js';
import * as NT from './notice.js';
import * as PK from './perks.js'; import * as CR from './credit.js'; import { W as WD } from './words.js'; import * as TX from './texting.js';
import * as SPK from './speech.js';
import * as ST from './world/stage.js';
import * as letters from './letters.js';
import { names as streetNames } from './streetname.js';
import { addTodo } from './calm.js';
import * as uk from './uikit.js';

export let T = null;
const FIVE = ['dot', 'gerald', 'roni', 'lonnie', 'feather'], INK = '#2b2340', ME_ = 'me', MUSTARD = ['#c9a227', '#e0c050', '#97761a'];      // (always mustard: the lines say so)
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o && o[k] != null ? o[k] : '');
const W = (k, o) => fill(T.words[k], o), Q = () => T.rules, money = n => G.fmtMoney(n), pl = n => (n === 1 ? '' : 's');
const EMPTY = { h: {}, doors: {}, things: {}, note: {}, mown: {}, mower: {}, me: [], go: {}, ps: {} };
const peek = () => (S && S.stuff) || EMPTY;
const st = () => { if (!S.stuff) S.stuff = {}; for (const k in EMPTY) if (S.stuff[k] == null) S.stuff[k] = Array.isArray(EMPTY[k]) ? [] : {}; return S.stuff; };
const hash = s => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
const rnd = s => { let t = (hash((S.seed || 1) + '|' + s) + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const addr = lot => (G.lot(lot) || {}).address || '', street = lot => (G.lot(lot) || {}).street, short = k => streetNames(k).short;
const granny = () => D.game.story_lots.grandma;

export async function init() { const r = await fetch('data/stuff.json'); if (!r.ok) throw new Error('data/stuff.json ' + r.status); T = await r.json(); }

// ---------------------------------------------------------------- who, and how they feel
const ids = lot => G.tenantsIn(lot);
export const kindly = lot => NT.kindly(lot);                                      // the nice half only
const grown = lot => ids(lot).filter(t => !F.isMinor(t));
export const lead = lot => { const L = ids(lot), r = L.find(G.realOf); return r ? G.realWriter(r) : grown(lot)[0] || L[0]; };
const names = lot => G.names(ids(lot));
const liked = lot => { const L = ids(lot); return L.length ? L.reduce((a, t) => a + G.hearts(t), 0) / L.length : 0; };
// what's kept about a house belongs to whoever lives there now: somebody new starts fresh
const rec = lot => { const h = peek().h[lot]; return h && ids(lot).includes(h.who) ? h : null; };
const mk = lot => { const s = st(); return rec(lot) || (s.h[lot] = { who: lead(lot), t: 0, hot: 0, did: {} }); };
export const temper = lot => { const h = rec(lot); return h && !kindly(lot) ? h.t : 0; };
export const mood = lot => { if (!T || !lot) return null; const t = temper(lot); return t >= Q().temper.fuming ? 'fuming' : t >= Q().temper.annoyed ? 'annoyed' : null; };
const bump = (lot, n) => { const h = mk(lot); h.t = kindly(lot) ? 0 : Math.max(0, Math.min(100, h.t + n)); };
const annoyedOn = (k, at) => S.owned.filter(l => street(l) === k && ids(l).length && !kindly(l) && !NT.active(l) && temper(l) >= at);

// ---------------------------------------------------------------- what fits right now
export function open(lot) { return !!(T && lot && G.owned(lot) && ids(lot).length && (G.lot(lot) || {}).kind !== 'shop' && !SQ.at(lot) && !OP.early() && !G.SHOW.on && !SL.selling(lot) && !G.DATE.on(lot)); }
const snowy = () => { try { return G.weatherToday() === 'snow' || G.seasonNow() === 'winter'; } catch (e) { return false; } };
const since = (lot, id) => { const h = rec(lot), d = h && h.did[id]; return d == null ? 9999 : S.day - d; };
const lateOne = lot => ids(lot).find(t => S.tenants[t].late);
const payer = lot => ids(lot).filter(t => (G.tdef(t) || {}).rent_day).sort((a, b) => G.rentOf(b) - G.rentOf(a))[0];
const movedIn = lot => Math.max(...ids(lot).map(t => (S.tenants[t].since || 0)));
export function wantOf(lot) {
  for (const t of ids(lot)) { if (T.own[t]) return T.own[t]; const p = ((S.tst || {}).ppl || {})[t], w = p && p.wants && T.wants[p.wants.id]; if (w) return w; }
  const t = lead(lot), L = T.groups[MM.groupOf(t)] || Object.values(T.groups)[hash(t) % 5]; return L[hash(t + 'w') % L.length];
}
const wantName = lot => W('th_' + wantOf(lot));
const seventh = lot => { const t = payer(lot); return t ? Math.round(G.rentOf(t) / 7) : 0; };
// one act's numbers. Days 1 to 14 keep the old ones (its first_days in stuff.json), so a new game's start is the same
const num = id => { const r = Q().acts[id] || {}; return r.first_days && S.day < Q().from_day ? Object.assign({}, r, r.first_days) : r; };
// every row: when it's there, the small words, and what happens. o.names etc. are filled by do_()
const ACTS = {
  late: { kind: 'nice', when: l => !!lateOne(l), sub: l => ({ money: money(S.tenants[lateOne(l)].late.amt) }), run: l => { const t = lateOne(l), x = S.tenants[t]; x.late = null; R.add(0, 'kind', W('log_late', { names: G.names([t]) })); }, scene: { k: 'slip', o: { kind: 'late' } } },
  housewarming: { kind: 'nice', when: l => S.tenants[lead(l)].hh && movedIn(l) > 1 && S.day - movedIn(l) <= Q().acts.housewarming.within && since(l, 'housewarming') > 900, scene: { k: 'party' } },
  want: { kind: 'nice', when: l => !peek().things[l], o: l => ({ thing: wantName(l) }), run: l => { st().things[l] = wantOf(l); }, scene: { k: 'gift', o: l => ({ thing: wantOf(l) }) } },
  mow: { kind: 'nice', when: l => !snowy() && !peek().mower[l] && since(l, 'mow') >= Q().acts.mow.every, run: l => { st().mown[l] = S.day; }, scene: { k: 'mow' } },
  dayoff: { kind: 'nice', when: l => seventh(l) > 0 && since(l, 'dayoff') >= Q().acts.dayoff.every, sub: l => ({ money: money(seventh(l)) }), run: l => { const h = mk(l); h.off = (h.off || 0) + seventh(l); }, scene: { k: 'slip', o: { kind: 'dayoff' } } },
  unpaint: { kind: 'nice', free: true, when: l => !!peek().doors[l], run: l => { delete st().doors[l]; bump(l, -10); } },
  note: { kind: 'pain', run: l => { st().note[l] = S.day; }, scene: { k: 'note' } },
  knock: { kind: 'pain', scene: { k: 'knock' } },
  paint: { kind: 'pain', when: l => !peek().doors[l], run: l => { st().doors[l] = { day: S.day }; }, scene: { k: 'paint', o: { color: 'mustard' } } },
  mower: { kind: 'pain', when: l => !snowy() && Object.keys(peek().mower).length < Q().mowers_out && since(l, 'mower') >= Q().acts.mower.every, sub: () => ({ n: Q().mower_days }), run: l => { st().mower[l] = S.day + Q().mower_days; }, scene: { k: 'mower' } },
  spot: { kind: 'pain', scene: { k: 'spot' } },
  fee: { kind: 'pain', when: l => !!payer(l) && !lateOne(l) && since(l, 'fee') >= num('fee').every, sub: () => ({ money: money(num('fee').fee) }), run: l => { const h = mk(l); h.fee = (h.fee || 0) + num('fee').fee; R.add(0, 'gouger', W('log_fee', { names: names(l) })); }, scene: { k: 'slip', o: { kind: 'fee' } } }
};
export const TRICKS = Object.keys(ACTS);
const SOURCES = [];
export function addStuff(f) { if (typeof f === 'function' && !SOURCES.includes(f)) SOURCES.push(f); return () => { const i = SOURCES.indexOf(f); if (i >= 0) SOURCES.splice(i, 1); }; }
const quiet = lot => { const p = peek().ps[street(lot)]; return !!(p && p.quiet > S.day); };
addStuff(lot => TRICKS.filter(id => { const a = ACTS[id]; return !(a.kind === 'pain' && (kindly(lot) || NT.active(lot) || quiet(lot))) && (!a.when || a.when(lot)); }).map(id => {
  const a = ACTS[id], r = num(id), h = rec(lot), cost = r.cash < 0 ? -r.cash : 0, m = cost ? money(cost) : r.cash ? money(r.cash) : '';
  const off = a.free ? '' : h && h.day === S.day ? W('done') : S.energy < Q().energy ? W('noenergy') : S.cash < cost ? W('nocash', { money: money(cost) }) : '';
  const same = a.kind === 'pain' && h && h.last === id, o = Object.assign({ money: m }, a.o && a.o(lot), a.sub && a.sub(lot));
  return { id, kind: a.kind, text: W('a_' + id, o), sub: off || (same ? W('again') : W('s_' + id, o)), energy: a.free ? 0 : Q().energy, off, go: ui => run(ui, lot, id) };
}));
// a credit check on somebody who already lives there (Fern's js/credit.js): nobody vouched for, and only once each
export const unchecked = lot => { const f = (S.credit || {}).f || {}, L = [...new Set(ids(lot).map(t => (S.tenants[t] || {}).hh).filter(Boolean))]; return CR.numbers() ? L.filter(x => { const h = N.hhDef(x); return h && !CR.vouched(h) && !(f[x] && f[x].seen); }) : []; };
addStuff(lot => { const L = unchecked(lot), c = (CR.numbers() || { check: {} }).check.price, no = S.cash < c; return L.map(x => { const h = N.hhDef(x), who = G.names(h.people.map(p => p.id)); return { id: 'credit_' + x, kind: 'know', text: WD.crCheck, sub: (no ? W('nocash', { money: money(c) }) : money(c)) + (L.length > 1 ? ' \u2022 ' + who : ''), off: no ? 1 : '', go: ui => credit(ui, h, who) }; }); });
function credit(ui, h, who) {
  const t = h.people.map(p => p.id).find(p => (S.tenants[p] || {}).hh === h.id), f = t && CR.checkTenant(t); if (!f) return; uk.sfx('flip', { vol: .6 });
  ui.modal(`<h2>${esc(who)}</h2><div class="card crfile"><div class="row"><b class="grow">${esc(WD.crFile)}</b><b class="crnum">${f.s}</b></div>${CR.barHtml(f.s)}${f.l.map(x => `<div class="crline">${esc(x)}</div>`).join('')}</div><button class="btn green wide" id="mYes" style="min-height:44px">${esc(W('ok'))}</button>`); const b = document.getElementById('mYes'); if (b) b.onclick = () => ui.closeModal();
}
export function rows(lot) { const who = lead(lot), out = []; if (!who) return out; for (const f of SOURCES) { try { for (const x of f(lot, who) || []) if (x && x.text && x.go) out.push(x); } catch (e) { console.error('stuff', e); } } return out; }

// ---------------------------------------------------------------- doing one
export function act(lot, id) {
  const a = ACTS[id], r = num(id); if (!open(lot) || !a || (a.when && !a.when(lot)) || (a.kind === 'pain' && (kindly(lot) || NT.active(lot) || quiet(lot)))) return null;
  if (a.free) { a.run(lot); G.save(); G.emit('change'); return { id, lot }; }
  if ((rec(lot) || {}).day === S.day || S.cash < -(r.cash || 0) || S.energy < Q().energy || !G.spendEnergy(Q().energy)) return null;
  const h = mk(lot), same = a.kind === 'pain' && h.last === id, k = same ? Q().repeat : 1;
  if (r.cash && !(same && r.cash > 0)) G.addCash(r.cash);
  if (a.run) a.run(lot);
  if (r.temper) bump(lot, r.temper * k);
  for (const t of ids(lot)) G.addPts(t, r.pts < 0 ? Math.min(0, Math.max(Q().pain_floor_pts - (S.tenants[t].pts || 0), Math.round(r.pts * k))) : r.pts || 0);
  if (r.rep) R.add(r.rep * k);
  const twice = same || (a.kind === 'nice' && h.lastn === id);
  h.day = S.day; h.did[id] = S.day; h[a.kind] = S.day; if (a.kind === 'pain') { h.last = id; if (rnd('pap' + lot + S.day) < Q().paper_chance) paper(id); } else h.lastn = id;
  if (peek().go[lot] && h.t < Q().leave.calm) { delete st().go[lot]; S.news.push({ t: 'good', text: W('n_stay', { names: names(lot), address: addr(lot) }) }); }
  G.save(); G.emit('change'); return { id, lot, same, twice };
}
// something from another file that was today's one thing at a house (messing with the house): temper up and hearts down by the same rules as mine
export const used = lot => (rec(lot) || {}).day === S.day;
export function did(lot, id, o = {}) {
  const pain = (o.temper || 0) > 0 || (o.pts || 0) < 0; if (!open(lot) || used(lot) || (pain && (kindly(lot) || NT.active(lot) || quiet(lot)))) return false;
  const h = mk(lot); if (o.temper) bump(lot, o.temper); for (const t of ids(lot)) if (o.pts) G.addPts(t, o.pts < 0 ? Math.min(0, Math.max(Q().pain_floor_pts - (S.tenants[t].pts || 0), Math.round(o.pts))) : o.pts);
  h.day = S.day; h.did[id] = S.day; if (pain) h.pain = S.day; else if (o.temper || o.pts) h.nice = S.day; G.save(); G.emit('change'); return true;
}
export function sendNote(ui, lot, o = {}) { return run(ui, lot, 'note', o); }
// ---------------------------------------------------------------- words. Nobody real and no house with children ever says one of these
const fresh = (key, L, f = x => x) => (L && L.length ? SPK.freshest('stf:' + key, L, y => 'stf|' + String(f(y)).slice(0, 30)) : null) || null;
const clean = (who, L) => (F.isClean(who) ? L.filter(F.lineOk) : L).filter(x => FIVE.includes(who) || G.NOTICE.ok(x));
const lately = (lot, k) => { const h = rec(lot), d = h && h.did[k]; return d != null && S.day - d <= Q().lately; };
const landlord = () => { const y = SPK.youName(); return /^(boss|you)$/i.test(y) ? 'the landlord' : y; };
const cap = s => s.replace(/^./, c => c.toUpperCase());
// out loud (Juniper): what = an act's id, 'back_note', 'strike' or 'making_up'. The five have their own; without one they say nothing
// (some of the five's lines are about each other: only while it's still so)
const still = (who, l, y) => !(who === 'lonnie' && /\b(van|cymbal|drums?|snare|sticks)\b/i.test(y) && !ids(l).includes('feather')) && !(who === 'feather' && /\bdrums?\b/i.test(y) && !ids(l).includes('lonnie')) && ![['dot', /GERALD/, 'gerald'], ['gerald', /\bDot\b/, 'dot']].some(([a, re, b]) => who === a && re.test(y) && !G.owned((S.tenants[b] || {}).house));
export function said(who, what, o = {}) {
  const l = (S.tenants[who] || {}).house; if (!who || !l || G.realOf(who) || kindly(l)) return null; const J = T.said || {}; let L = [];
  if (FIVE.includes(who)) L = (((J.main || {})[who] || {})[o.twice ? 'again' : what] || []).filter(y => still(who, l, y));
  else if (o.twice) L = (J.again || {})[ACTS[what].kind] || [];
  else { const A = J[what]; L = Array.isArray(A) ? A : A ? A[o.mood || takes(who, l, what)] || [] : []; }
  return fresh(who + what, clean(who, L));
}
// pleased, annoyed or odd: how they are that day, and how they feel about you
const takes = (who, l, what) => { const nice = (ACTS[what] || {}).kind === 'nice', x = rnd('tk' + who + what + S.day), cross = !!mood(l); return nice ? (x < .55 && !cross ? 'pleased' : x < .75 ? 'odd' : 'annoyed') : x < (cross ? .85 : .55) ? 'annoyed' : x < .8 || cross ? 'odd' : 'pleased'; };
// the paper: a few lines about it, by name (yours)
function paper(about, names2) { const x = fresh('paper' + about, ((T.paper || {})[about] || []), y => y.head); if (!x) return false; const n = landlord(); (S.lgHeads = S.lgHeads || []).push({ day: S.day, head: x.head, sub: cap(fill(x.sub, { name: n })).replace(/([.?!] )the landlord/g, '$1The landlord'), stf: about }); return true; }
const lookOf = id => { const c = G.cast(id) || {}; return FIVE.includes(id) ? id : c.look ? Object.assign({}, c.look, { dressed: true }) : id; };
function run(ui, lot, id, x = {}) {
  const a = ACTS[id], who = lead(lot), r = act(lot, id); if (!r) { uk.sfx('nope'); return false; }
  const line = said(who, id, { twice: r.twice }), slip = id === 'note' && !G.realOf(who) ? x.text || fresh('mynote', T.text.note) : null;
  const after = () => { ui.setMood(who, a.kind === 'nice' ? 'happy' : 'grumpy', 15); if (line || slip) says(ui, who, line, slip); else { ui.closeModal(); ui.toast(W('did'), a.kind === 'nice' ? 'good' : ''); } redraw(ui); if (x.after) x.after(); };
  if (!a.scene) { after(); return true; }
  const o = typeof a.scene.o === 'function' ? a.scene.o(lot) : a.scene.o || {}, two = kindly(lot) ? null : ids(lot).find(t => t !== who && !F.isMinor(t));
  play(a.scene.k, id === 'housewarming' && two ? [ME_, who, two] : [ME_, who], Object.assign({ two: id === 'housewarming' && !!two }, o), W('a_' + id, { thing: wantName(lot) }), after); return true;
}
const redraw = ui => { if (ui.refresh) ui.refresh(); if (ui.screen === 'house' && ui.houseId) ui.renderHousePanel(); };
// a note on a bit of paper, and what somebody says. Either one alone is fine
const slipHtml = t => `<div style="margin:2px 6px 12px;padding:14px 12px;background:#fff6a8;border:3px solid ${INK};box-shadow:0 3px 0 rgba(0,0,0,.25);color:${INK};text-align:center;transform:rotate(-1.2deg);line-height:1.35">${esc(t)}</div>`;
function says(ui, who, line, slip, more) {
  ui.modal(`${slip ? slipHtml(slip) : ''}${line ? `<div class="row" style="gap:10px"><span data-portrait="${who}"></span><div class="grow"><div class="name">${esc(G.senderName(who))}</div><div class="opsay" style="margin:4px 0 0">"${esc(line)}"</div></div></div>` : ''}${more ? `<div class="stcard" style="margin:10px 6px 4px;text-align:center">${esc(more)}</div>` : ''}<button class="btn green wide" id="mNo" style="margin-top:8px">${esc(W('ok'))}</button>`);
  ui.faces($('overlay'), 56, 52); $('mNo').onclick = () => ui.closeModal();
}

// ---------------------------------------------------------------- every morning (game.js mornings: after rent day)
const say = (news, t, k, o) => { if (news) news.push({ t, text: W(k, o) }); };
// something for you to go and look at: { k, day, who, until, seen, text: the note, at: their house (else Grandma's) }
const mine = (k, who, days, more) => { const s = st(); s.me = s.me.filter(x => x.k !== k); const m = Object.assign({ k, day: S.day, who, until: S.day + days, seen: 0 }, more); s.me.push(m); return m; };
export function morning(d, news) {
  if (!T || !S.stuff) return; const s = st(), t = Q().temper;
  s.me = s.me.filter(x => x.until > d); if (s.doors.me && d - s.doors.me.day >= Q().back.stay_days) delete s.doors.me;
  for (const l of Object.keys(s.h)) { const h = rec(l); if (!h || !G.owned(l)) { delete s.h[l]; delete s.go[l]; continue; } h.t = Math.max(0, h.t - (liked(l) >= t.fade_liked_hearts ? t.fade_liked : t.fade)); if (h.t && s.doors[l]) h.t = Math.min(100, h.t + t.door); h.hot = h.t >= Q().leave.at ? h.hot + 1 : Math.max(0, h.hot - 1); }
  for (const l of Object.keys(s.note)) if (d > s.note[l]) delete s.note[l];
  for (const l of Object.keys(s.mown)) if (d - s.mown[l] >= Q().stripe_days) delete s.mown[l];
  for (const l of Object.keys(s.mower)) if (d >= s.mower[l]) delete s.mower[l];
  for (const l of Object.keys(s.doors)) if (l !== ME_ && d - s.doors[l].day >= Q().door_days) { delete s.doors[l]; if (ids(l).length) say(news, 'good', 'n_unpaint', { names: names(l), address: addr(l) }); }
  leaving(d, news); strikes(d, news); petition(d); grateful(d);
  if (!s.strike && !back(d, news)) thanks(d, news);
}
// somebody who's had enough packs up by themselves (never the main five): they say so, three days, and out the way people leave now
function leaving(d, news) {
  const s = st(), V = Q().leave;
  for (const l of Object.keys(s.go)) {
    if (!rec(l) || kindly(l) || NT.active(l)) { delete s.go[l]; continue; }
    if (temper(l) < V.calm) { delete s.go[l]; say(news, 'good', 'n_stay', { names: names(l), address: addr(l) }); continue; }
    if (d < s.go[l] || (s.strike && s.strike.lots.includes(l))) continue; const n = names(l), H = [...new Set(ids(l).map(t => S.tenants[t].hh))].filter(h => h && S.hh[h]); delete s.go[l];
    const due = cents(ids(l).reduce((a, t) => a + (S.tenants[t].due || 0), 0)); if (due > 0) G.addCash(due - G.MONEY.share(due));      // (they pay what they owe on the way out)
    release(l, news); for (const h of H.sort((a, b) => !!S.hh[b].with - !!S.hh[a].with)) if (S.hh[h]) N.moveOut(h, 'unhappy', null); delete s.h[l]; say(news, 'bad', 'n_go', { names: n, address: addr(l) });
  }
  for (const l of Object.keys(s.h)) {
    const h = rec(l); if (!h || h.hot < V.days || s.go[l] || kindly(l) || NT.active(l) || (s.strike && s.strike.lots.includes(l)) || ids(l).some(t => FIVE.includes(t) || !S.tenants[t].hh || (S.hh[S.tenants[t].hh] || {}).leaving) || G.DATE.on(l)) continue;
    if (rnd('go' + l + d) >= V.chance) continue; s.go[l] = d + V.in; const L = G.lifeOf(lead(l), 'notice'); if (L && L.say) G.dynText(lead(l), 'stuff', G.bubsOf(L.say[hash(l + d) % L.say.length]), [], 'morning');
  }
}
// ---- getting you back: one a day in the whole town at most, and a few days between
function back(d, news) {
  const s = st(), B = Q().back; if (s.back != null && d - s.back < B.town_gap) return false;
  const L = Object.keys(s.h).filter(l => ids(l).length && !kindly(l) && temper(l) >= B.small && !NT.active(l) && !((rec(l).back || -99) > d - B.house_gap)).sort((a, b) => temper(b) - temper(a)); if (!L.length || rnd('back' + d) >= B.chance) return false;
  const l = L[0], h = rec(l), mid = temper(l) >= B.middle && rnd('mid' + d) < B.middle_share;
  let K = mid ? ['forks', 'mailbox'].concat(lately(l, 'paint') ? ['paint'] : []) : ['note', 'knock']; if (snowy()) K = K.filter(k => k !== 'forks'); if (K.length > 1) K = K.filter(k => k !== h.got); const k = K[hash(l + d) % K.length];
  payback(k, l, news); return k;
}
// one asked for by another file (messing with the house): still one of mine, so the same houses and the same days between
export function askBack(k, l) {
  const s = st(), B = Q().back; if (!['note', 'knock'].includes(k) || !G.owned(l) || !ids(l).length || kindly(l) || NT.active(l) || (s.strike && s.strike.lots.includes(l)) || (s.back != null && S.day - s.back < B.town_gap) || (rec(l) && (rec(l).back || -99) > S.day - B.house_gap)) return false;
  payback(k, l); G.save(); G.emit('change'); return true;
}
export function payback(k, l, news) {
  if (kindly(l)) return; const s = st(), h = mk(l), who = grown(l), n = G.names(who); s.back = S.day; h.back = S.day; h.got = k; h.t = Math.max(0, h.t - Q().back.relief);        // (they feel better after)
  if (k === 'paint') s.doors.me = { day: S.day };
  let text = null; if (k === 'note' && !FIVE.includes(lead(l))) { const A = T.text.door, about = A.filter(x => x.after !== 'any' && lately(l, x.after)), x = fresh('door', about.length && rnd('dn' + S.day) < .6 ? about : A.filter(q => q.after === 'any'), y => y.text); text = x && x.text; }
  mine(k, who, k === 'note' || k === 'knock' ? 1 : Q().back.stay_days, text ? { text } : null); say(news || S.news, 'bad', 'b_' + k, { names: n }); if (rnd('papb' + S.day) < Q().paper_chance) paper(k);
}
// ---- and the ones who like you (only somebody you've been nice to lately, so nothing changes by itself)
const written = (l, after) => { const w = lead(l); if (kindly(l) || FIVE.includes(w)) return null; const x = fresh('ty' + after, T.text.thanks.filter(y => y.after === after && (!F.isClean(w) || F.lineOk(y.text))), y => y.text); return x && x.text; };
const thankText = (l, after) => { const x = written(l, after); if (x) G.dynText(lead(l), 'stuff', [x], [], 'midday'); };
// the day after something nice, now and then: a word about it
function grateful(d) { for (const l of Object.keys(peek().h)) { const h = rec(l); if (h && h.nice === d - 1 && h.lastn && !(h.ty || {})[h.lastn] && !mood(l) && rnd('ty' + l + d) < Q().thanks.text_chance) { h.ty = Object.assign({}, h.ty, { [h.lastn]: 1 }); thankText(l, h.lastn); } } }
function thanks(d, news) {
  const s = st(), H = Q().thanks; if (d < H.from_day || (s.thank != null && d - s.thank < H.gap) || rnd('th' + d) >= H.chance) return;
  const L = Object.keys(s.h).filter(l => { const h = rec(l); return h && liked(l) >= H.hearts && h.t < 5 && h.nice != null && d - h.nice <= H.nice_within && (h.pain == null || d - h.pain > H.clean_days) && !NT.active(l); }); if (!L.length) return;
  const l = L[hash('tl' + d) % L.length], p = S.problems.find(q => q.house === l && H.small.includes(q.type) && (q.stage || 1) < 2 && !q.fixAt && !G.storyProblem(q));
  if (kindly(l) && rnd('th' + d) >= H.chance_kind) return;      // (theirs come as often as they always did)
  const K = kindly(l) ? ['step'] : ['step'].concat(p ? ['fixed', 'fixed'] : [], snowy() ? [] : ['lawn'], R.score() < H.paper_under ? ['paper'] : []); thank(K[hash('tk' + d) % K.length], l, news, p);
}
// a card with a little money in it, along with the thank-you: once in a while from each house, never from the real people or a house with children
function card(l) { const s = st(), H = Q().thanks, C = s.cards || (s.cards = {}); if (kindly(l) || !H.cash || (C[l] != null && S.day - C[l] < H.card_every)) return {}; C[l] = S.day; G.addCash(H.cash); return { card: H.cash }; }
const cardLine = m => (m && m.card ? W('t_card', { money: money(m.card) }) : '');
export function thank(k, l, news, p) {
  if (kindly(l) && k !== 'step') return; const s = st(), who = grown(l), n = { names: G.names(who) }, H = Q().thanks; s.thank = S.day; news = news || S.news;
  const told = (w, m, o) => { if (news) news.push({ t: 'good', text: [W(w, Object.assign({}, o, n)), cardLine(m)].filter(Boolean).join(' ') }); };
  if (k === 'step') { if (kindly(l)) { S.tenants[lead(l)].giftAt = S.day + 1; return; } told('t_step', mine('step', who, 2, Object.assign({ text: written(l, 'step') }, card(l)))); }      // (the protected: the step gift there already is, a little sooner)
  if (k === 'lawn') { s.mown.me = S.day; told('t_lawn', mine('lawn', who, Q().stripe_days, card(l))); if (rnd('tt' + S.day) < H.text_chance) thankText(l, 'lawn'); }
  if (k === 'fixed' && p) { const c = S.cash, title = D.game.problems[p.type].title.toLowerCase(); G.okayFix(p); if (S.cash < c) G.addCash(c - S.cash); told('t_fixed', mine('fixed', who, 2, Object.assign({ at: l }, card(l))), { problem: title, address: addr(l) }); if (rnd('tt' + S.day) < H.text_chance) thankText(l, 'fixed'); }
  if (k === 'paper' && paper('stands_up')) { R.add(H.rep, 'kind', W('log_paper', n)); told('t_paper', mine('paper', who, 2, card(l))); }
}

// ---------------------------------------------------------------- the petition (one letter, js/letters.js) and the strike
const cool = (L, n) => { for (const l of L) if (rec(l)) bump(l, n); };
function petition(d) {
  const s = st(), P = Q().petition; if (s.strike || letters.isOut('petition')) return;
  const by = [...new Set(Object.keys(s.h).map(street))], k = by.find(x => { const o = s.ps[x]; return !(o && (d - o.day < P.every || o.quiet > d)) && annoyedOn(x, P.at).length >= P.houses; }); if (!k) { if (s.wait) { s.wait = 0; letters.drop('petition'); } return; }
  if (s.wait || rnd('pet' + d) < P.chance) { s.wait = 1; if (letters.ask('petition', { isNew: !s.pn, days: P.answer_days })) { s.wait = 0; send(k); } }
}
export function send(k) {
  const s = st(), P = Q().petition, L = annoyedOn(k, P.at), who = L.map(lead); if (!who.length) return null; s.pn = (s.pn || 0) + 1; s.ps[k] = { day: S.day, lots: L, who }; s.pet = k;
  const did = T.text.petition.filter(x => x.about && L.some(l => lately(l, x.about))), x = fresh('pet', did.length && rnd('pw' + S.day) < .7 ? did : T.text.petition.filter(y => !y.about), y => y.title);
  const R0 = ['talk', 'promise', L.some(l => s.doors[l]) ? 'paint' : 'dayoff', 'leave'].map(a => ({ label: W('r_' + a), do: a, then: [] }));
  const from = who.find(w => !FIVE.includes(w)) || who[0], say = [x.title, x.demand, W('signed', { names: G.names(who) })]; letters.send('petition', { from, say, replies: R0, days: P.answer_days, at: 'midday' }); const e = S.msgs.dyn[(S.letters.out.petition || {}).dyn]; if (e) { e.bubbles = say; e.tries = 9; const p = F.person(from); if (p && TX.noPhone(p)) { e.note = true; e.lead = `A note under your door from ${p.name}.`; } }      // (it's from everybody: written out plainly, never in one person's typing. tries: texting.js leaves it as it is)
  mine('petition', [from], 2, { all: [from].concat(who.filter(w => w !== from)).slice(0, 3), text: x.title + '. ' + x.demand }); paper('petition'); return who;
}
letters.on('petition', what => {
  const s = st(), P = Q().petition, k = s.pet, o = s.ps[k]; if (!o || !o.lots) return; const L = o.lots.filter(l => rec(l));
  if (what === 'talk') { G.spendEnergy(1, true); cool(L, P.talk); o.ok = 1; } else if (L.length && give(what, L)) { cool(L, P[what]); o.ok = 1; }
  G.save(); G.emit('change'); if (!o.ok) return; const x = fresh('give', T.text.giving_in.filter(y => !/\bsigns?\b|chant|marching|standing/.test(y))); return x ? [x] : undefined;
});
// giving in on one thing
function give(what, L) {
  if (what === 'paint') { for (const l of L) delete st().doors[l]; return true; }
  if (what === 'dayoff') { for (const l of L) { const h = mk(l); h.off = (h.off || 0) + seventh(l); } return true; }
  if (what === 'promise') { const k = street(L[0]), o = st().ps[k] || (st().ps[k] = { day: S.day, lots: L }); o.quiet = S.day + Q().petition.promise_days; return true; } return false;
}
function strikes(d, news) {
  const s = st(), V = Q().strike, x = s.strike;
  if (x) { x.lots = x.lots.filter(l => { if (rec(l) && G.owned(l)) return true; release(l, news); return false; }); if (d >= x.until || x.lots.length < 2) over(news); return; }
  if (s.struck != null && d - s.struck < V.every) return;
  for (const k in s.ps) { const o = s.ps[k]; if (!o.lots || o.ok || o.struck || letters.isOut('petition') || d < o.day + V.after) continue; o.struck = 1; if (d > o.day + 14) continue; const L = o.lots.filter(l => rec(l) && !kindly(l) && !NT.active(l) && temper(l) >= V.at); if (L.length >= Q().petition.houses) { strike(k, L, news); return; } }
}
export function strike(k, L, news) {
  const s = st(), pool = T.text.signs.filter(x => !x.about || L.some(l => lately(l, x.about))), i = hash(k + S.day); s.strike = { street: k, day: S.day, until: S.day + Math.min(7, Q().strike.days), lots: L, held: {}, from: {}, signs: L.map((l, j) => pool[(i + j) % pool.length].text), talk: 0, seen: 0 }; s.struck = S.day;
  R.add(Q().strike.rep, null, W('log_strike', { street: short(k) })); say(news || S.news, 'bad', 'n_strike', { names: G.names(L.map(lead)), street: short(k) }); paper('strike');
}
const onStrike = t => { const x = peek().strike, l = (S.tenants[t] || {}).house; return x && l && x.lots.includes(l) ? x : null; };
const cents = n => Math.round(n * 100) / 100;
export const strikeHeld = () => { const x = peek().strike; return x ? cents(Object.values(x.held).reduce((a, b) => a + b, 0)) : 0; };
// a house that drops out of it (moved out, sold): what it held still comes to you
function release(l, news) { const x = peek().strike; if (!x) return; let sum = 0; for (const t in x.held) if (x.from[t] === l) { sum += x.held[t]; delete x.held[t]; delete x.from[t]; } if (sum > 0) { G.addCash(cents(sum - G.MONEY.share(sum))); say(news, 'rent', 'n_strike_out', { address: addr(l), money: money(cents(sum)) }); } }
// all of it comes in when it's over: onto what they owe you, like any rent
export function over(news) {
  const s = st(), x = s.strike; if (!x) return 0; const sum = strikeHeld(); delete s.strike;
  for (const t in x.held) { const q = S.tenants[t]; if (q && q.house === x.from[t]) q.due = cents((q.due || 0) + x.held[t]); else G.addCash(cents(x.held[t] - G.MONEY.share(x.held[t]))); }
  cool(x.lots, Q().strike.over); (s.ps[x.street] = s.ps[x.street] || {}).day = S.day; say(news || S.news, 'rent', sum ? 'n_strike_over' : 'n_strike_over0', { street: short(x.street), money: money(sum) }); paper('settled'); return sum;
}
// talking: they come round, or think about it until tomorrow. Giving in always works
export function settle(what) {
  const s = st(), x = s.strike, V = Q().strike; if (!x) return null; const L = x.lots.slice();
  if (what === 'talk') { if (x.talk === S.day || !G.spendEnergy(1)) return null; x.talk = S.day; cool(L, V.talk); if (rnd('talk' + S.day) >= V.talk_ok && !x.tried) { x.tried = 1; G.save(); return 'no'; } }
  else if (!give(what, L)) return null; else cool(L, V.give);
  over(S.news); G.save(); G.emit('change'); return 'yes';
}
// rent day asks here (game.js): what they owe this week, with a day off or the pointless fee in it; and whether it's being held
function due(t, amt) { const l = (S.tenants[t] || {}).house, h = S.stuff && l && rec(l); if (!h || (!h.off && !h.fee) || payer(l) !== t) return amt; const n = Math.max(0, cents(amt - (h.off || 0) + (h.fee || 0))); h.off = 0; h.fee = 0; return n; }
function hold(t, amt) { const x = onStrike(t); if (!x) return false; x.held[t] = cents((x.held[t] || 0) + amt); x.from[t] = S.tenants[t].house; S.news.push({ t: 'bad', text: W('n_held', { names: G.senderName(t), money: money(amt) }) }); return true; }
Object.assign(G.STUFF, { due, hold, on: t => !!onStrike(t) }); G.mornings.push(morning);
addTodo(() => { const x = T && peek().strike; return x ? [{ id: 'strike', text: W('strike'), sub: short(x.street), urgent: true, rank: 8, lot: x.lots[0], go: ui => ui.stStrike() }] : []; });

// ================================================================ the scenes, in their own small window (like the eye scenes)
let PACK = null, PIECES = null; const DEFS = {};
export function scenes() {
  return PACK || (PACK = (async () => {
    await ST.ready(); let mod = null; try { mod = await import('./world/w4.js'); } catch (e) { mod = null; } if (!mod) return DEFS;
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'assets/world/w4.png'; }); ST.addPack(mod.ART, im); PIECES = { im, F: mod.PIECES };
    for (const [k, f] of Object.entries(mod.SCENES)) { const def = f(); def.n = def.n || 900; await ST.prepDef(def); DEFS[k] = def; } return DEFS;
  })().catch(e => { console.warn('stuff scenes', e); return DEFS; }));
}
// when a scene isn't drawn (yet): the two of them at the door, plainly
const PLAIN = () => ({ n: 899, name: '', set: 'porch', cast: [], art: [], *play(s) { const [a, b] = s.actors; a.at(62, 122).face('up'); if (b) b.at(74, 69).face('down'); for (const c of s.actors.slice(2)) c.at(88, 70).face('down'); yield* a.walk(60, 86, { speed: 34, end: false }); yield* a.walk(55, 76, { speed: 34 }); a.face('right').pose('talk'); if (b) b.face('left'); yield 1.4; a.pose('idle'); if (b) b.pose('talk'); yield 1.4; } });
let WIN = null;
export const playing = () => WIN;
const SEASON = () => { try { return G.seasonNow(); } catch (e) { return null; } };
export async function play(k, who, o, title, after) {
  if (WIN) WIN.close(true); await scenes(); let def = DEFS[k]; if (!def) { def = PLAIN(); await ST.prepDef(def); }
  const cast = who.map(w => (w === ME_ ? Object.assign({}, (S.me || {}).look || {}, { dressed: true }) : lookOf(w))), d = Object.assign({}, def, { cast: cast.concat((def.cast || []).slice(cast.length)), o: o || {} }); if (SEASON()) d.season = SEASON();
  const s = ST.makeScene(d, 1 + hash(k + S.day) % 97); s.onSound = () => {};
  const back = document.createElement('div'); back.id = 'stuffWin'; back.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(20,16,32,.6);touch-action:none;user-select:none;-webkit-user-select:none';
  back.innerHTML = `<div style="position:relative;width:min(94vw,460px);box-sizing:border-box;padding:4px;background:${INK};box-shadow:0 0 0 3px #fdf3d8,0 0 0 6px ${INK},0 8px 0 6px rgba(0,0,0,.35)"><canvas width="384" height="288" style="display:block;width:100%;height:auto;image-rendering:pixelated;background:${INK}"></canvas><button aria-label="Close" style="position:absolute;right:-12px;top:-16px;width:44px;height:44px;padding:0;border:0;background:transparent"><canvas width="11" height="11" style="width:33px;height:33px;image-rendering:pixelated;display:block;margin:auto"></canvas></button></div><div style="margin-top:16px;font:20px SlumPixel,monospace;color:#fdf3d8;text-shadow:0 2px 0 ${INK};text-align:center;max-width:90vw;pointer-events:none">${esc(title || '')}</div>`;
  { const g = back.querySelector('button canvas').getContext('2d'), r = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(a, b, w, h); }; r(INK, 0, 0, 11, 11); r('#fdf3d8', 1, 1, 9, 9); r('#c0392b', 2, 2, 7, 7); for (let i = 0; i < 5; i++) { r('#fdf3d8', 3 + i, 3 + i, 1, 1); r('#fdf3d8', 7 - i, 3 + i, 1, 1); } }
  document.body.appendChild(back); const g = back.querySelector('canvas').getContext('2d'); g.imageSmoothingEnabled = false; const me = WIN = { k, s, back };
  me.close = now => { if (WIN !== me) return; WIN = null; clearTimeout(me.raf); cancelAnimationFrame(me.raf); back.remove(); if (!now && after) after(); };
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click']) back.addEventListener(t, e => e.stopPropagation());
  back.addEventListener('click', e => { if (e.target === back) me.close(); }); back.querySelector('button').onclick = () => me.close();
  const tick = /[?&]test=/.test(location.search) ? f => setTimeout(f, 16) : requestAnimationFrame.bind(window); let last = performance.now(), acc = 0, end = 0;
  me.stepTo = t => { while (!s.done && s.t < t) s.step(ST.STEP); ST.draw(g, s, 3); };
  const loop = () => { if (WIN !== me || me.held) return; const now = performance.now(); acc += Math.max(0, Math.min(.1, (now - last) / 1000)); last = now; try { while (acc >= ST.STEP - 1e-9 && !s.done) { s.step(ST.STEP); acc -= ST.STEP; } ST.draw(g, s, 3); } catch (e) { console.warn('stuff scene', k, e); return me.close(); } if (s.done && !end) end = now + 900; if ((end && now >= end) || s.t > 20) return me.close(); me.raf = tick(loop); };
  me.raf = tick(loop); return me;
}
// going to look at what somebody did: the scene, then what they say, or the note itself
const NICE = ['lawn', 'step', 'paper', 'fixed'];
export function see(ui, m) {
  m.seen = 1; G.save(); const w = m.who[0], both = m.k === 'note' || m.k === 'petition', line = m.text && !both ? null : said(w, m.k === 'petition' ? 'petition' : (NICE.includes(m.k) ? 'favor_' : 'back_') + m.k);
  play(m.k === 'lawn' ? 'mow' : m.k, m.k === 'petition' ? [ME_].concat(m.all || m.who) : ['step', 'paper'].includes(m.k) ? [w, ME_] : [ME_, w], { back: true, color: 'mustard' }, W('home_' + m.k), () => { if (ui.atHome) ui.renderHousePanel(); if (line || m.text || m.card) says(ui, w, line, m.text, cardLine(m)); });
}

// ================================================================ what stays: on the map and in the house
const R_ = (c, k, a, b, w, h) => { c.fillStyle = k; c.fillRect(a, b, w, h); };
// one of Pip's pieces (js/world/w4.js PIECES): m_... on the map, h_... on the house's lawn. foot at x, y
export function piece(c, name, x, y) { const p = PIECES && PIECES.F[name]; if (!p) return false; const [a, b, w, h] = p.r; c.drawImage(PIECES.im, a, b, w, h, Math.round(x) - p.foot[0], Math.round(y) - p.foot[1], w, h); return true; }
// Where they stand was worked out from the real map pictures (T.spots: plain grass on the lot's own ground, never a path, a door or a driveway):
// g and p a gift, l the lights, s the sign, t the mown stripes [x, y, w, h], f and m Grandma's forks and mailbox, d the front door [x, y, w, h]. No room: not drawn
const POSTS = (c, x, y, w, h) => { for (const a of [x - w, x + w]) { R_(c, INK, a - 1, y - h, 3, h + 1); R_(c, '#a0643a', a, y - h + 1, 1, h - 1); } };
const thingAt = { lights: 'l', swing: 'g', garden: 'p', bench: 'p', feeder: 'n', shelf: 'n' };
export function spotOf(id, k) { const o = (T.spots || {})[id] || {}; return o[k] || (k === 'p' && (o.g || o.l)) || (k === 'g' && o.l) || (k === 'n' && (o.p || o.g || o.l || o.s)) || null; }      // (n: a narrow one, which also fits where a sign does)
// the strike sign beside a gift, never on it: its own spot, or another that's free. None: the sign stands and the gift waits
const BOX = { l: [13, 14], g: [8, 16], p: [6, 12] };
function signAt(id, k) {
  const o = (T.spots || {})[id] || {}; if (!o.s) return null; const w = k && thingAt[k], a = w && spotOf(id, w); if (!a) return { at: o.s };
  const [b, h] = BOX[w] || BOX.p, at = ['s', 'p', 'g', 'l'].map(n => o[n]).find(q => q && (Math.abs(q[0] - a[0]) > b + 5 || q[1] < a[1] - h - 1 || q[1] - 11 > a[1])); return at ? { at } : { at: o.s, alone: true };
}
function gift(c, id, k) {
  const at = spotOf(id, thingAt[k]); if (!at) return; const [x, y] = at;
  if (k === 'lights') { POSTS(c, x, y, 12, 12); piece(c, 'm_lights', x, y - 12); } else if (k === 'swing') { POSTS(c, x, y, 7, 15); R_(c, INK, x - 8, y - 16, 17, 3); R_(c, '#a0643a', x - 7, y - 15, 15, 1); piece(c, 'm_swing', x, y - 14); } else piece(c, 'm_' + k, x, y);
}
function stripes(c, [x, y, w, h]) { if (SEASON() === 'winter') return; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.globalAlpha = .55; for (let a = x; a < x + w; a += 24) for (let b = y; b < y + h; b += 8) piece(c, 'm_stripes', a + 12, b + 7); c.restore(); }
function paintDoor(c, l) { const [x, y, w, h] = spotOf(l.id, 'd') || (l.site && l.spot ? (l.facing === 'back' ? [l.door[0] - 2, l.door[1] - 9, 5, 9] : [l.door[0] - (l.flip ? 2 : 3), l.door[1] - 10, 6, 10]) : [l.door[0] - 3, l.door[1] - 11, 6, 10]), [a, b, k] = MUSTARD;      // (a home you built in Cedarvale: by its own door)
  R_(c, a, x, y, w, h); R_(c, b, x, y, w, 1); R_(c, b, x, y, 1, h); R_(c, k, x + w - 1, y + 1, 1, h - 1); R_(c, k, x + 1, y + Math.floor(h / 2), w - 2, 1); R_(c, INK, x + w - 2, y + Math.ceil(h / 2) + 1, 1, 1); }
export function drawMap(M, c) {
  if (!T || !S || !S.stuff) return; const s = peek(), g = granny(), L = new Set([].concat(Object.keys(s.doors), Object.keys(s.things), Object.keys(s.mown), s.strike ? s.strike.lots : [], s.me.length ? [ME_] : [])); if (!L.size) return; if (!PIECES) scenes();
  for (const k of L) {
    const id = k === ME_ ? g : k, l = D.map.lots.find(q => q.id === id); if (!l || !l.door || (k !== ME_ && !G.owned(k))) continue; const p = n => spotOf(id, n);
    if (s.mown[k] != null && p('t')) stripes(c, p('t')); if (s.doors[k]) paintDoor(c, l); const sign = k !== ME_ && s.strike && s.strike.lots.includes(k) && signAt(id, s.things[k]); if (s.things[k] && !(sign && sign.alone)) gift(c, id, s.things[k]);
    if (k === ME_) { if (s.me.some(x => x.k === 'forks') && p('f')) piece(c, 'm_forks', ...p('f')); if (s.me.some(x => x.k === 'mailbox') && p('m')) piece(c, 'm_mailbox', ...p('m')); } else if (sign) piece(c, 'm_sign_' + (hash(k) % 2), ...sign.at);
  }
}
// and on the lawn you see from inside: one side of the front walk, on the grass
// (clear of every path, and of the apple tree, porch swing, cat, birdbath or marker a house may have out there: js/perks.js)
const WIDE = { apple: 32, swing: 30, cat: 16, famous: 12, quiet: 14 };
const SIZE = { lights: 62, swing: 28, garden: 32, bench: 32, feeder: 14, shelf: 18 };
const perkAt = H => { const q = (() => { try { return PK.seen(H); } catch (e) { return null; } })(), at = q && WIDE[q.k] && q.o.at; return at ? [at.x - 3, at.x + WIDE[q.k] + 3] : null; };
// the freest stretch of grass, out toward its far end, away from the front walk: the walk stays open, and a street scene (js/world/run.js) has the middle
export function lawnAt(H, w) {
  const at = perkAt(H), P = H.plan.front.map(f => f.x), no = P.map(x => [x - 11, x + 11]).concat(at ? [at] : []).sort((a, b) => a[0] - b[0]), L = []; let a = 5;
  for (const [b, c] of no.concat([[H.ww - 5, 0]])) { if (b - a >= w) L.push([a, b]); a = Math.max(a, c); } if (!L.length) return null;
  const [p, q] = L.sort((x, y) => y[1] - y[0] - x[1] + x[0])[0], end = Math.min(14, (q - p - w) / 2), left = !P.some(x => x < p), right = !P.some(x => x > q); return Math.round(left === right ? (p + q) / 2 : left ? p + end + w / 2 : q - end - w / 2);
}
// what stands out front already, as [left, right]: a gift, and one of Basil's things (js/world/run.js keeps its scenes clear of them)
function taken(H) { const L = [perkAt(H)], k = T && S && S.stuff && H.lotId && !H.home && peek().things[H.lotId], x = k ? lawnAt(H, SIZE[k]) : null; if (x != null) L.push([x - SIZE[k] / 2 - 2, x + SIZE[k] / 2 + 2]); return L.filter(Boolean); }
function houseLawn(H, c, s, l, f, y) {
  const q = s.things[l]; if (!q && s.mown[l] == null) return; if (!PIECES) { scenes(); return; }
  if (s.mown[l] != null) { let a = 4; for (const x of H.plan.front.map(z => z.x).sort((p, r) => p - r).concat([H.ww + 7])) { if (x - 11 - a > 12) stripes(c, [a, y + 14, x - 11 - a, 16]); a = x + 11; } }
  const x = q && lawnAt(H, SIZE[q]); if (!q) return; if (x == null) { if (q === 'lights') piece(c, 'h_lights', H.ww / 2, y + 5); return; }      // (no room for the posts: along the wall)
  if (q === 'lights') { POSTS(c, x, y + 38, 29, 30); piece(c, 'h_lights', x, y + 9); } else if (q === 'swing') { POSTS(c, x, y + 47, 12, 37); R_(c, INK, x - 13, y + 9, 27, 3); R_(c, '#a0643a', x - 12, y + 10, 25, 1); piece(c, 'h_swing', x, y + 44); } else piece(c, 'h_' + q, x, y + 38);
}
// a small eye over the spot when there's something to see (the same eye as the street's scenes): Grandma's after a payback, the street on strike
export function eyes() {
  const s = peek(), out = [], at = id => D.map.lots.find(l => l.id === id); if (!T || !S.stuff || OP.early()) return out;
  for (const w of [ME_, 'at']) { const m = s.me.find(x => !x.seen && !!x.at === (w === 'at') && x.day >= S.day - 1), g = m && at(m.at || granny()); if (g) out.push({ x: g.door[0], y: g.y - 8, go: ui => see(ui, m) }); }
  const k = s.strike, l = k && k.seen !== S.day && at(k.lots[0]); if (l) out.push({ x: l.door[0], y: l.y - 8, go: ui => { k.seen = S.day; const who = k.lots.map(lead), line = said(who[0], 'strike'); play('strike', [ME_].concat(who.slice(0, 3)), {}, W('strike'), () => { if (line) says(ui, who[0], line); }); } }); return out;
}
const EYE = ['..XXXXX..', '.XWWWWWX.', 'XWWIIIWWX', 'XWWIPIWWX', 'XWWIIIWWX', '.XWWWWWX.', '..XXXXX..'];
function drawEye(c, sx, sy, k, t) {
  const u = 2 * k, cy = sy * k + Math.round(Math.sin(t * 2.2) * 1.5) * k, cx = sx * k, dot = (r, col, dy) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy + (dy || 0), r, 0, Math.PI * 2); c.fill(); }; dot(8.5 * u, 'rgba(20,16,32,.35)', u); dot(8.5 * u, INK); dot(7.5 * u, '#5a3f9a');
  const X = Math.round(cx - 4.5 * u), Y = Math.round(cy - 3.5 * u); if (t % 4.3 > 4.12) R_(c, INK, X, Y + 3 * u, 9 * u, u); else EYE.forEach((r, j) => [...r].forEach((h, i) => { if (h !== '.') R_(c, h === 'W' ? '#fdf3d8' : h === 'I' ? '#3f8fd0' : INK, X + i * u, Y + j * u, u, u); }));
}
const CROSS = [[0, 0], [1, 1], [3, 1], [4, 0], [1, 3], [0, 4], [3, 3], [4, 4]];      // the little cross mark over somebody annoyed

export function install(UI, HV, MV) {
  const P = UI.prototype, M = MV.prototype, H = HV.prototype;
  // ---- the map
  const shelter = M.drawShelter; M.drawShelter = function (c) { try { drawMap(this, c); } catch (e) { console.warn('stuff map', e); } return shelter.apply(this, arguments); };
  const draw = M.draw; M.draw = function () {
    const r = draw.apply(this, arguments); if (!T || !S || !S.stuff || this.v.z < 1.1) return r; const v = this.v, c = v.ctx, k = v.dpr;
    for (const w of this.walkers) { const l = (S.tenants[w.who] || {}).house, m = !w.temp && l && G.owned(l) && mood(l); if (!m || (S.energy <= 0) !== !!w.night || (m === 'annoyed' && (this.t + w.x) % 9 > 2.5)) continue; const [sx, sy] = v.ws(w.x + 6, w.y - 21), u = 2 * k; for (const [a, b] of CROSS) { R_(c, INK, Math.round(sx * k) + a * u, Math.round(sy * k) + b * u + u, u, u); R_(c, '#f0483e', Math.round(sx * k) + a * u, Math.round(sy * k) + b * u, u, u); } }
    for (const e of eyes()) { const [sx, sy] = v.ws(e.x, e.y); drawEye(c, sx, sy, k, this.t); } return r;
  };
  const tap = M.tap; M.tap = function (x, y) { if (T && S && S.stuff && this.v.z >= 1.1) for (const e of eyes()) { const [a, b] = this.v.ws(x, y), [c, d] = this.v.ws(e.x, e.y); if (Math.hypot(a - c, b - d) <= 26) { e.go(this.ui); return; } } return tap.apply(this, arguments); };
  // ---- the house: the door, a snippy note, and what you put in out front
  const bands = H.drawBands; H.drawBands = function (c, outer, sides) {
    const r = bands.apply(this, arguments); if (outer !== false || sides || !T || !S || !S.stuff || this.me || !this.plan) return r; const s = peek(), l = this.lotId, f = (this.plan.front || [])[0]; if (!f || !G.owned(l)) return r; const y = Math.round(this.bottom);
    if (s.doors[l]) { const [a, b, k] = MUSTARD; R_(c, INK, f.x - 8, y - 9, 16, 11); R_(c, a, f.x - 7, y - 8, 14, 10); R_(c, b, f.x - 7, y - 8, 14, 1); R_(c, k, f.x - 7, y - 3, 14, 1); R_(c, INK, f.x + 4, y - 2, 2, 2); }
    if (s.note[l] != null && !NT.active(l)) { R_(c, INK, f.x - 4, y - 7, 9, 9); R_(c, '#fff6a8', f.x - 3, y - 6, 7, 7); R_(c, '#8a84a0', f.x - 2, y - 4, 5, 1); R_(c, '#8a84a0', f.x - 2, y - 2, 4, 1); }
    houseLawn(this, c, s, l, f, y); return r;
  };
  HV.prototype.lawnTaken = function () { return taken(this); };
  // ---- the face on their page
  const mo = P.moodOf; P.moodOf = function (t) { return mo.apply(this, arguments) || (mood((S.tenants[t] || {}).house) ? 'grumpy' : null); };
  const status = P.tenantStatus; P.tenantStatus = function (t) { const r = status.apply(this, arguments), l = (S.tenants[t] || {}).house, d = T && l && peek().go[l]; if (!d) return r; const n = Math.max(0, d - S.day); return r + `<div class="tags"><span class="tag alarm">${esc(W('tag_go', { n, s: pl(n) }))}</span></div>`; };
  // ---- the row, just above "Give them notice" and on the same piece of paper
  const rowIn = (ui, box, lot, before) => {
    if (!box || !open(lot) || box.querySelector('#stRow')) return; const b = document.createElement('button'); b.className = 'cl-row'; b.id = 'stRow'; b.style.minHeight = '46px'; b.innerHTML = `<span class="t"><span class="name">${esc(W('row'))}</span></span><span class="go">&#9654;</span>`; b.onclick = () => ui.stList(lot);
    const n = box.querySelector('#ntGo, #ntBack'); if (n) { n.before(b); return; } const d = document.createElement('div'); d.className = 'ntrow'; if (!before) d.style.paddingBottom = '76px'; d.innerHTML = '<div class="cl-paper" style="margin:8px 0 6px"></div>'; d.firstChild.appendChild(b); if (before) before.before(d); else box.appendChild(d);
  };
  const sheet = P.personSheet; P.personSheet = function (t) { const r = sheet.apply(this, arguments), no = $('mNo'); if (no) { const o = $('housePanel') && $('housePanel').querySelector('#stRow'); if (o) o.remove(); rowIn(this, $('overlay').querySelector('.modal'), (S.tenants[t] || {}).house, no); } return r; };
  const panel = P.renderHousePanel; P.renderHousePanel = function () { return NT.keepScroll(this, () => { const r = panel.apply(this, arguments), el = $('housePanel'); if (!this.atHome && this.houseId && el) rowIn(this, el.querySelector('.spage[data-page="people"]'), this.houseId); return r; }); };
  // the People page: the menu grows a little so the last row is well up from the bottom of the screen the moment it opens. Too much to fit: it's a little
  // shorter instead, so that row starts out of sight and is well up once you scroll to it. Never down in the bottom strip
  const CLEAR = 90, GROW = 80, roomy = ui => {
    const sh = $('houseSheet'), el = $('housePanel'); if (!sh || !el) return; const was = sh.style.maxHeight; sh.style.maxHeight = '';
    const pg = !ui.atHome && ui.sheetOpen && el.querySelector('.spage[data-page="people"]:not(.hidden)'), row = pg && [...pg.querySelectorAll('.ntrow .cl-row')].pop();
    if (row) { const r = row.getBoundingClientRect(), y = r.bottom - el.getBoundingClientRect().top + el.scrollTop, left = el.clientHeight - y, over = el.scrollHeight - el.clientHeight, h = sh.offsetHeight; if (left < CLEAR && over > 0) { if (over <= GROW) sh.style.maxHeight = h + over + 'px'; else if (left > -r.height) sh.style.maxHeight = Math.floor(h - left - r.height) + 'px'; } }
    if (sh.style.maxHeight !== was) ui.sheetLayout();
  };
  const sheetTo = P.setSheet; P.setSheet = function () { const r = sheetTo.apply(this, arguments); roomy(this); return r; };
  const drawn = P.renderHousePanel; P.renderHousePanel = function () { const e = $('housePanel'), y = e ? e.scrollTop : 0, r = drawn.apply(this, arguments); roomy(this); if (e && y && e.scrollTop && e.scrollTop !== y) e.scrollTop = y; return r; };
  // ---- the list
  P.stList = function (lot) {
    const L = rows(lot), sec = (k, h) => { const X = L.filter(x => x.kind === k); return X.length ? `${h ? `<div class="sub" style="margin:8px 4px 0">${esc(h)}</div>` : ''}<div class="cl-paper" style="margin:${h ? 4 : 10}px 0 4px">${X.map(x => `<button class="cl-row" style="min-height:50px" data-st="${L.indexOf(x)}" ${x.off ? 'disabled' : ''}><span class="t"><span class="name">${esc(x.text)}</span>${x.sub ? `<span class="sub">${esc(x.sub)}</span>` : ''}</span>${x.energy ? `<span class="cost" style="white-space:nowrap;flex:none">${x.energy}${uk.icon('bolt', 1)}</span>` : ''}</button>`).join('')}</div>` : ''; };
    uk.sfx('flip', { vol: .6 }); this.modal(`<h2>${esc(W('head'))}</h2><div class="sub">${esc(names(lot))}</div><div class="hlist">${[...new Set(['nice', 'pain', 'trick', 'snoop', 'know', 'rules'].concat(L.map(x => x.kind)))].map(k => sec(k, k === 'rules' ? '' : W(k) || '')).join('')}</div><button class="btn small gray wide" id="mNo" style="margin-top:6px;min-height:44px">${esc(W('close'))}</button>`);
    $('mNo').onclick = () => this.closeModal(); $('overlay').querySelectorAll('[data-st]').forEach(b => { if (!b.disabled) b.onclick = () => { this.closeModal(); L[+b.dataset.st].go(this); }; }); scenes();
  };
  // ---- the strike: talk, give in on one thing, or wait
  P.stStrike = function (note) {
    const x = peek().strike; if (!x) return this.closeModal(); const n = Math.max(0, x.until - S.day), who = x.lots.map(lead), btn = (k, l, off) => `<button class="cl-row" style="min-height:50px" data-sk="${k}" ${off ? 'disabled' : ''}><span class="t"><span class="name">${esc(l)}</span>${off ? `<span class="sub">${esc(off)}</span>` : ''}</span>${k === 'talk' ? `<span class="cost">1${uk.icon('bolt', 1)}</span>` : ''}</button>`;
    const sign = i => `<div style="text-align:center;width:100px"><div style="background:#fffdf2;border:3px solid ${INK};padding:6px 3px;color:#c0392b;font-size:18px;line-height:1.1;min-height:68px;display:flex;align-items:center;justify-content:center;box-sizing:border-box">${esc((x.signs || [])[i] || '')}</div><div style="width:5px;height:9px;margin:0 auto;background:#8a5a30"></div><span data-portrait="${who[i]}"></span></div>`;
    this.modal(`<h2>${esc(W('strike_on', { street: short(x.street) }))}</h2><div class="row wrap" style="gap:10px;justify-content:center;align-items:flex-end">${who.slice(0, 3).map((t, i) => sign(i)).join('')}</div><div class="sub" style="margin-top:8px">${esc(W(strikeHeld() ? 'strike_who' : 'strike_who0', { names: G.names(who), money: money(strikeHeld()) }))}</div><div class="sub" style="margin-top:4px">${esc(note || W('strike_left', { n, s: pl(n) }))}</div>
      <div class="cl-paper" style="margin:8px 0 4px">${btn('talk', W('strike_talk'), x.talk === S.day ? W('strike_no') : S.energy < 1 ? W('noenergy') : '')}${btn('promise', W('r_promise'))}${x.lots.some(l => peek().doors[l]) ? btn('paint', W('r_paint')) : btn('dayoff', W('r_dayoff'))}</div><button class="btn small gray wide" id="mNo" style="min-height:44px">${esc(W('strike_wait'))}</button>`);
    this.faces($('overlay'), 56, 52); $('mNo').onclick = () => this.closeModal();
    $('overlay').querySelectorAll('[data-sk]').forEach(b => { if (!b.disabled) b.onclick = () => { const k = b.dataset.sk, r = settle(k); if (r === 'yes') { const line = said(who[0], 'making_up'), slip = k === 'talk' ? null : fresh('give', T.text.giving_in); this.closeModal(); play('strike', [ME_].concat(who.slice(0, 3)), { settled: true }, W('strike_done'), () => { if (line || slip) says(this, who[0], line, slip); redraw(this); }); } else { uk.sfx('nope'); if (r === 'no') this.stStrike(W('strike_no')); } }; });
  };
  // ---- at home: what somebody left you
  const home = P.renderHomePanel; P.renderHomePanel = function () {
    const r = home.apply(this, arguments), el = $('housePanel'), L = T && S.stuff ? peek().me.filter(x => !x.at) : []; if (!L.length || !el) return r; const at = el.querySelector('.mecard'); if (!at) return r;
    for (const m of L) { const d = document.createElement('div'); d.className = 'card sthome'; d.innerHTML = `<div class="row"><div class="grow"><div class="name">${esc(W('home_' + m.k))}</div><div class="sub">${esc(W('from', { names: G.names(m.who) }))}</div></div><button class="btn small plain" data-see style="min-height:44px">${esc(W('see'))}</button></div>${m.k === 'forks' ? `<button class="btn small plain wide" data-pick style="min-height:44px;margin-top:6px" ${S.energy < 1 ? 'disabled' : ''}>${esc(W('pick'))} <span class="cost">1</span>${uk.icon('bolt', 1)}</button>` : ''}`; at.after(d); d.querySelector('[data-see]').onclick = () => see(this, m); const p = d.querySelector('[data-pick]'); if (p) p.onclick = () => { if (!G.spendEnergy(1)) return uk.sfx('nope'); st().me = st().me.filter(x => x !== m); uk.sfx('pop'); G.save(); this.renderHousePanel(); }; } return r;
  };
}
