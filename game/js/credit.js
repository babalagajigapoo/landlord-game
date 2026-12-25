// Credit checks, the old landlord's call, deposits, and your own score at Purvis Savings (Fern, 2026-12-24; notes/tenants/BUILD.md part 1).
// Numbers, Marlowe's texts and Juniper's calls: data/credit.json.
//
// The score on somebody's file: a hidden number from the save's seed and who they are (nothing else about them), and how their personality pays anyway.
// It moves how often the rent is late (everybody together: as often as before), what they offer, how soon they complain, and whether they mind a shabby
// house. Nobody who moved in before starts_day has any of it till their first lease is renewed, so a new game's first two weeks are as they were. People who
// already lived in an old save have no file at all; check one (checkTenant) and theirs counts from their next lease.
// "Vouched for" (no file, no call, no deposit): Phil, the Baileys, the old friends and every other legend, houses with children, and the five who came with the houses.
// A deposit is never your money: it's kept here, not in S.cash, goes with the tenant wherever they live, and when they leave a letter asks what happens
// to it. Nobody answers: the cleaning comes out of it and they get the rest. None of it is ever income (townhall.js notIncome).
//   S.credit = { me: your score, told: what the bank last told you it was, toldDay, kept: [days you kept a deposit], wages,
//                f: { household: { on: day moved in, wait: true till their lease is renewed, seen: { s, w: whose file it was, l: [lines] }, call: { id, says, truth }, up: points earned, dep, wk: weeks of it, clr, aft, proud } },
//                q: [deposits waiting to be settled], out: the one in the letter, used: { line: when } }
import { S } from './game.js';
import * as G from './game.js';
import * as N from './newcomers.js';
import * as F from './folk.js';
import * as R from './rep.js';
import * as P from './fix/parts.js';
import * as FX from './fix/fixup.js';
import * as SPK from './speech.js';
import * as BANK from './bank.js';
import * as TH from './townhall.js';
import * as OWN from './biz/own.js';
import * as LV from './levels.js';
import * as letters from './letters.js';
import * as uk from './uikit.js';
import { hash } from './clock.js';
import { W } from './words.js';

let C = null, T = {}, V = {};
export const numbers = () => C;
const $ = id => document.getElementById(id), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const st = () => { const c = S.credit || (S.credit = {}); if (c.me == null) c.me = fromBefore(); if (c.told == null) c.told = c.me; for (const k of ['f', 'used']) if (!c[k]) c[k] = {}; if (!c.q) c.q = []; return c; };
const file = hid => { const f = st().f; return f[hid] || (f[hid] = {}); }, peek = hid => (S && S.credit && S.credit.f && S.credit.f[hid]) || null;
const code = s => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);
const roll = (hid, n) => hash((S.seed || 1) + n * 7919, code(hid));                       // steady for a person and a question: loading again changes nothing
const hidOf = t => (S.tenants[t] || {}).hh || null;

// ---------------------------------------------------------------- the number
export const vouched = h => !h || !!h.back || !!h.legend || !!h.kids || F.isProtected(h.id) || F.dressed(h.id) || (h.people || []).some(p => p.minor || p.child || F.isMinor(p.id) || F.isProtected(p.id) || F.dressed(p.id));
const lean = hid => roll(hid, 1) + roll(hid, 11) - 1;
// [[score, value], ...]: a straight line between, flat past the ends
const line = (L, s) => { if (s <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (s <= L[i][0]) { const [a, x] = L[i - 1], [b, y] = L[i]; return x + (y - x) * (s - a) / (b - a); } return L.at(-1)[1]; };
const points = (h, z) => { const s = C.score; return s.middle + s.spread * z + ((h.pays == null ? .95 : h.pays) - s.pays_middle) * s.pays_points; };
const whole = n => Math.round(clamp(n, C.score.min, C.score.max));
export const score = h => whole(points(h, lean(h.id)) + ((peek(h.id) || {}).up || 0));
const band = n => (n < C.score.low_under ? 'low' : n >= C.score.high_from ? 'high' : 'middle');
const started = () => !!C && S.day >= C.starts_day;
// the score of somebody living here, if it counts yet, or null
const live = t => { const hid = hidOf(t), f = hid && started() && peek(hid), h = f && f.on != null && !f.wait && N.hhDef(hid); return h ? score(h) : null; };
const odds = (t, p) => { const s = live(t); return s == null ? p : 1 - Math.min(C.score.late_most, Math.max(0, 1 - p) * line(C.score.late_x, s) * (C.score.late_k || 1)); };
const fuss = t => { const s = live(t), K = C && C.score; return s == null ? 1 : 1 + K.fuss_swing * (s - K.middle) / (s > K.middle ? K.max - K.middle : K.middle - K.min); };
const offerK = h => { if (!started() || vouched(h)) return 1; const K = C.score, b = band(score(h)), r = roll(h.id, 2); return b === 'low' && r < K.low_offers_more ? K.low_offer_k : b === 'high' && r < K.high_offers_less ? K.high_offer_k : 1; };

// ---------------------------------------------------------------- the words: the ones heard longest ago
const KIN = /\b(sister|brother|cousin|mom|mother|aunt|uncle)('s)?\b/i;
function fresh(key, list, ok) {
  const u = st().used, L = list.map((x, i) => i).filter(i => !ok || ok(list[i])); if (!L.length) return -1; const least = Math.min(...L.map(i => u[key + i] || 0)), of = L.filter(i => (u[key + i] || 0) === least);
  const n = u.n = (u.n || 0) + 1, i = of[Math.floor(hash((S.seed || 1) + n, code(key)) * of.length)]; u[key + i] = n; return i;
}
const written = h => !h.made || !!h.named;                                              // written by hand: nobody gives them a sister nobody gave them
const words = (key, h) => { const L = T[key] || [], i = fresh(key, L, h && written(h) ? x => !KIN.test([].concat(x).join(' ')) : null); return i < 0 ? [] : [].concat(L[i]); };
const text = (from, bubbles, at, later) => { if (!bubbles.length) return null; const id = G.dynText(from, 'credit', bubbles, [], at || 'midday'); if (later) S.msgs.queue[S.msgs.queue.length - 1].day = S.day + later; return S.msgs.dyn[id]; };
const lead = h => h.people[0].id, call1 = h => (h.people.length > 1 ? G.names(h.people.map(p => p.name)) : h.people[0].name);

// somebody else's: a score well away from theirs
const other = h => { const s = score(h), K = C.score; return whole(s > K.middle ? s - 150 - 100 * roll(h.id, 12) : s + 150 + 100 * roll(h.id, 12)); };

// ---------------------------------------------------------------- the two buttons on an applicant's card
export function check(h) {
  if (vouched(h) || S.cash < C.check.price) return null; const f = file(h.id); if (f.seen) return f.seen; G.addCash(-C.check.price);
  const wrong = roll(h.id, 3) < C.check.wrong_person, w = wrong ? Math.floor(roll(h.id, 4) * T.wrong_person.length) : null, s = wrong ? other(h) : score(h);
  const [a, b] = C.check.lines, n = a + Math.floor(roll(h.id, 5) * (b - a + 1)), k = band(s), no = written(h) ? x => !KIN.test(x) : null, l = [];
  if (wrong) l.push(T.wrong_person[w]); while (l.length < n - 1) { const i = fresh(k, T.file_lines[k], no); l.push(T.file_lines[k][i]); } l.push(T.file_lines.any[fresh('any', T.file_lines.any, no)]);
  f.seen = { s, l }; if (wrong) f.seen.w = w; G.save(); G.emit('change'); return f.seen;
}
const HE = /\b(fella|he|his|him)\b/i;
export function call(h) {
  if (vouched(h)) return null; const f = file(h.id); if (f.call) return f.call;
  const truth = score(h) >= C.score.middle ? 'good' : 'bad', lie = roll(h.id, 6) < C.call.lies, says = lie ? (truth === 'good' ? 'bad' : 'good') : truth, all = V.calls || [], man = h.people.length === 1 && h.people[0].sex === 'm';
  const L = all.filter(c => c.truth === truth && c.says === says && (man || !c.bubbles.some(b => HE.test(b))) && (!written(h) || !c.bubbles.some(b => KIN.test(b))));
  const tell = roll(h.id, 8) < C.call.faint ? 'faint' : 'strong', i = fresh(truth + says, L, lie && L.some(c => c.tell === tell) ? c => c.tell === tell : null); if (i < 0) return null;      // (a lie you can only just smell, as often as an easy one)
  f.call = { id: L[i].id, says, truth }; G.save(); return f.call;
}
const callLines = (h, c) => (((V.calls || []).find(x => x.id === c.id) || {}).bubbles || []).map(b => (h.people.length > 1 ? b.replace('{name} was wonderful', '{name} were wonderful') : b).replace(/\{name\}/g, call1(h)));
// somebody who already lived here in an old save: from now on their score counts (for the "Landlord stuff" list)
export function checkTenant(t) { const h = N.hhDef(hidOf(t)); if (!h || vouched(h)) return null; const r = check(h); if (r) { const f = file(h.id); if (f.on == null) { f.on = S.day; f.wait = true; } } return r; }

// ---------------------------------------------------------------- moving in, paying, moving out (newcomers.js and game.js call these)
let want = 0;
function picked(h, info) { const w = want; want = 0; if (vouched(h)) return; const f = file(h.id); f.on = S.day; if (S.day < C.starts_day) f.wait = true; if (w) { f.dep = info.rent * w; f.wk = w; text(lead(h), words('deposit_ask', h), 'midday', 1); } }
// signed on again: from now on it counts, whenever they came (whoever moved in with them too)
function renewed(hid) { for (const x of [hid, (S.hh[hid] || {}).mate]) { const f = x && peek(x); if (f) delete f.wait; } }
function paid(t, ok) {
  const hid = hidOf(t), f = hid && peek(hid), h = f && f.on != null && N.hhDef(hid); if (!h || lead(h) !== t || !S.hh[hid]) return;
  f.up = (f.up || 0) + (ok ? C.score.week_on_time : C.score.week_late);
  if (f.up >= C.score.proud_rise && !f.proud && score(h) - f.up < C.score.proud_under) { f.proud = S.day; text(t, words('score_up', h), 'evening'); for (const p of h.people) G.addPts(p.id, C.score.proud_pts); R.add(C.score.proud_rep, 'fair', `${G.names(h.people.map(p => p.id))} has better credit now, from paying you`); }
}
// everybody in ids has gone: whatever was held for them waits for your answer
function left(hid, ids, clean, lot) {
  const c = st(), L = [...new Set([hid, ...ids.map(hidOf)])].filter(x => x && c.f[x]), amt = L.reduce((a, x) => a + (c.f[x].dep || 0), 0), wk = Math.max(0, ...L.map(x => c.f[x].wk || 0)); for (const x of L) delete c.f[x];
  if (amt > 0) c.q.push({ hid, id: ids[0], ids: ids.slice(0, 4), amt, wk, lot, clean: Math.max(0, Math.round(clean || 0)), day: S.day });
}
export const held = t => { const f = peek(hidOf(t)); return (f && f.dep) || 0; };

// ---------------------------------------------------------------- word gets around: every deposit you kept lately means fewer people asking, and more of them who won't hand you one
const kept = () => ((S.credit || {}).kept || []).filter(d => S.day - d < C.deposit.word_days);
const appsK = () => { const k = kept().length; return k ? Math.max(C.deposit.word_apps_least, C.deposit.word_apps_k ** k) : 1; };

// ---------------------------------------------------------------- the deposit letter, one at a time
function ask() {
  const c = st(); if (c.out || !c.q.length || !letters.ask('deposit')) return; const q = c.out = c.q.shift(), h = N.hhDef(q.hid), cut = Math.min(q.clean, q.amt), rest = q.amt - cut;
  letters.send('deposit', { from: q.id, say: words('deposit_question', h).map(b => b.replace(/\{amount\}/g, money(q.amt))), days: C.deposit.answer_days, at: 'midday', replies: [{ label: W.depBack(money(q.amt)), do: 'back' }]
    .concat(cut ? [{ label: rest ? W.depFair(money(cut), money(rest)) : W.depFairAll(money(cut)), do: 'fair' }] : [], cut && !rest ? [] : [{ label: W.depKeep(money(q.amt)), do: 'keep' }]) });      // (the cleaning eats all of it: that's the same as keeping it, so there's just the one)
}
letters.on('deposit', what => {
  const c = st(), q = c.out; if (!q) return; c.out = null; const h = N.hhDef(q.hid) || { id: q.hid, people: [{ id: q.id }] }, who = G.names(q.ids), cut = Math.min(q.clean, q.amt), mine = n => { if (n > 0) { G.addCash(n); TH.notIncome(n); } }; if (what === 'keep' || what === 'back' || !cut) G.emit('deposit', { lot: q.lot, kept: what === 'keep' });      // (the street hears: js/grades.js)
 
  if (what === 'keep') {
    mine(q.amt); R.add(C.deposit.keep_rep_each_week * (q.wk || 1), 'gouger', `Kept all of ${who}'s deposit`); c.kept = kept().concat(S.day);
    const i = fresh('paper', T.deposit_paper), p = T.deposit_paper[i], you = (S.me && S.me.made && S.me.look && S.me.look.name !== 'You' && S.me.look.name) || 'the landlord', put = s => s.replace(/\{name\}/g, you).replace(/(^|[.!?] )the landlord/g, '$1The landlord');
    (S.lgHeads = S.lgHeads || []).unshift({ day: S.day, head: put(p.head).toUpperCase(), sub: put(p.sub), bank: true }); return words('deposit_kept', h);
  }
  if (what === 'back' || !cut) { if (what === 'back') R.add(C.deposit.give_all_back_rep, 'fair', `Gave ${who} the whole deposit back`); const b = words('deposit_given_back', h); if (what === 'none') { text(q.id, b); return; } return b; }
  if (cut >= q.amt) {      // nothing left to give back: 'deposit_all_cleaning' in credit.json is what they say then (none written yet: they say nothing, and the paper tells you)
    mine(cut); if (what === 'none') S.news.push({ t: 'rent', text: W.depAllGone(who, money(cut)) }); const b = words('deposit_all_cleaning', h); if (what === 'none') { text(q.id, b); return; } return b;
  }
  mine(cut); const b = words('deposit_fair', h); if (what === 'none') { text(q.id, b); return; } return b;      // (nobody answered: this one)
});

// ---------------------------------------------------------------- every morning
const sameGrade = id => { const l = G.lot(id), h = FX.rec(id); return h ? P.average(l, h) : null; };
function morning(d, news) {
  const c = st(), apps = new Set((S.apps || []).map(a => a.hh));
  for (const hid in c.f) {
    const f = c.f[hid], I = S.hh[hid], h = I && N.hhDef(hid);
    if (!I) { if (f.on == null) { if (!apps.has(hid)) delete c.f[hid]; } else left(hid, [...Object.keys(S.tenants).filter(t => hidOf(t) === hid), hid].slice(0, 2).filter(t => S.tenants[t]), 0); continue; }      // passed on; or gone some way nobody told us
    if (!h || f.on == null) continue;
    if (f.dep && !G.owned(I.lot)) { news.push({ t: 'rent', lot: I.lot, text: W.depSold(G.names(h.people.map(p => p.id)), money(f.dep), G.lot(I.lot).address) }); delete f.dep; }      // sold with them in it: it goes with them
    if (!G.owned(I.lot) || G.NOTICE.on(lead(h))) continue;
    if (f.seen && f.seen.w != null && !f.clr && d >= f.on + C.check.cleared_after_days) { f.clr = d; f.seen.s = score(h); text(lead(h), T.cleared_up[f.seen.w] || []); }
    else if (f.call && !f.aft && d >= f.on + C.call.truth_after_days) {
      f.aft = d; const k = f.call, A = V.after || {}, L = ((k.says === k.truth ? A.they_told_you_the_truth : A.you_were_lied_to) || {})[`told_${k.says}_really_${k.truth}`] || [], i = fresh('aft' + k.says + k.truth, L);
      if (i >= 0) { const e = text(lead(h), [L[i]], 'evening'); if (e) { e.visit = true; e.lead = W.stepBy(G.senderName(lead(h))); e.bubbles = [L[i]]; } }
    }
    if (live(lead(h)) >= C.score.picky_from && I.rentDay === ((d - 1) % 7) + 1) { const g = sameGrade(I.lot); if (g != null && g < P.gi(C.score.picky_grade)) { for (const p of h.people) G.addPts(p.id, C.score.picky_hearts); news.push({ t: 'bad', lot: I.lot, text: W.picky(G.names(h.people.map(p => p.id)), G.lot(I.lot).address) }); } }
  }
  if (c.kept) { c.kept = kept(); if (!c.kept.length) delete c.kept; }
  wages(d); told(d); ask();
}

// ---------------------------------------------------------------- your own score
function mine(k) { if (!C || !S || !C.you.moves[k]) return; const c = st(); c.me = Math.round(clamp(c.me + C.you.moves[k], C.you.min, C.you.max)); }
// what it means at the bank (js/bank.js): how much of today's loan, the most there is, and what's added on top. 600 is the loan there always was
const lend = () => { const s = st().me, Y = C.you; return { k: line(Y.loan_size_k, s), most: line(Y.loan_most, s), added: Math.round(line(Y.loan_added_on_top, s) * 1000) / 1000 }; };
// an old save's first score: what the bank already thought of you (it used to keep a size for your next loan)
function fromBefore() { const z = (S.bank || {}).size, L = C.you.loan_size_k.slice(1); if (z == null || z === 1) return C.you.start; return Math.round(line(L.map(([s, k]) => [k, s]), z)); }
// a business's wages: every Monday, a week they were all paid, or not
function wages(d) { const c = st(), own = OWN.LIST.filter(id => OWN.owns(id)); if (!own.length) { c.wages = null; return; } if (own.some(id => (OWN.rec(id) || {}).owed > 0)) { if (c.wages !== 'short') mine('wages_short'); c.wages = 'short'; } if ((d - 1) % 7 === 0) { if (c.wages === 'ok') mine('wages_paid'); c.wages = 'ok'; } }
// Milton writes when it's moved a good bit since he last said (only once you've borrowed from him)
function told(d) {
  const c = st(), by = c.me - c.told; if (!((S.bank || {}).n > 0)) { c.told = c.me; return; }
  if (Math.abs(by) < C.you.text_change || d - (c.toldDay || -99) < C.you.text_every_days) return; c.toldDay = d; c.told = c.me; text('bank', words(by > 0 ? 'bank_score_up' : 'bank_score_down').concat(W.bankScore(c.me)));
}
export const mineNow = () => st().me;

// ---------------------------------------------------------------- the card
let pickW = 0;
export function barHtml(s) { const a = C.score, x = (s - a.min) / (a.max - a.min) * 100; return `<div class="crbar"><i class="${band(s)}" style="width:${x.toFixed(1)}%"></i></div><div class="crends sub"><span>${a.min}</span><span>${a.max}</span></div>`; }
const fileHtml = f => `<div class="card crfile"><div class="row"><b class="grow">${esc(W.crFile)}</b><b class="crnum">${f.seen.s}</b></div>${barHtml(f.seen.s)}${f.seen.l.map(x => `<div class="crline">${esc(x)}</div>`).join('')}</div>`;
function cardHtml(h, rent) {
  if (vouched(h)) return `<div class="card crfile">${esc(T.vouched[h.back ? 1 : Math.floor(roll(h.id, 9) * T.vouched.length)]).replace(/vouched for/i, x => `<b>${x}</b>`)}</div>`;
  const f = peek(h.id) || {}, D = C.deposit, n = D.weeks;
  return (f.seen ? fileHtml(f) : '') + (f.call ? `<div class="chat" style="margin:6px 0">${callLines(h, f.call).map((b, i) => `<div class="bub">${i ? '' : `<b>${esc(W.crOld)}:</b> `}${esc(b)}</div>`).join('')}</div>` : '')
    + (f.seen && f.call ? '' : `<div class="crask">${f.seen ? '' : `<button class="btn plain" id="crCheck" ${S.cash < C.check.price ? 'disabled' : ''}>${esc(W.crCheck)}<br><small>${money(C.check.price)}</small></button>`}${f.call ? '' : `<button class="btn plain" id="crCall">${esc(W.crCall)}<br><small>${esc(W.crFree)}</small></button>`}</div>`)
    + `<div class="crdep"><div class="sub">${esc(W.depHead)}</div><div class="btns3">${n.map((w, i) => `<button class="btn ${i === pickW ? 'teal' : 'plain'}" data-dep="${i}" aria-pressed="${i === pickW}">${esc(W.depWeeks[i])}${w ? '<br>' : ''}<small>${w ? money(rent * w) : ''}</small></button>`).join('')}</div>${pickW ? `<div class="sub">${esc(W.depScares(kept().length > 0, pickW))}</div>` : ''}</div>`;
}
function wire(ui, aid, h, rent) {
  const box = $('crdBox'); if (!box) return; const again = () => { box.innerHTML = cardHtml(h, rent); wire(ui, aid, h, rent); };
  if ($('crCheck')) $('crCheck').onclick = () => { if (check(h)) { uk.sfx('flip', { vol: .6 }); again(); } else uk.sfx('nope'); };
  if ($('crCall')) $('crCall').onclick = () => { const c = call(h); if (!c) return; uk.sfx('pop'); again(); callLines(h, c).slice(0, 1).forEach(t => G.emit('say', { who: 'oldlandlord_' + c.id, text: t })); };
  box.querySelectorAll('[data-dep]').forEach(b => b.onclick = () => { pickW = +b.dataset.dep; uk.sfx('pop', { vol: .5 }); again(); });
}
// picked with a deposit: they may say no thank you (always the same answer from the same person, unless word's got around since)
export const scares = w => (w ? Math.min(C.deposit.scares_most, C.deposit.scares[w] + C.deposit.word_scares_more * kept().length) : 0);
export const says_no = (h, w) => roll(h.id, 7) < scares(w);
export function pick(aid, w = 0) {
  const a = (S.apps || []).find(x => x.id === aid), h = a && N.hhDef(a.hh); if (!h) return null; if (vouched(h)) w = 0;
  if (w && says_no(h, w)) { const name = call1(h), line = words('deposit_scared_off', h).join(' '); N.pass(aid); return { no: true, name, line }; }
  want = C.deposit.weeks[w] || 0; try { return N.pick(aid); } finally { want = 0; }
}

export async function init(UI, base = '') {
  const J = await fetch(base + 'data/credit.json').then(r => (r.ok ? r.json() : null)).catch(() => null); if (!J || C) return; C = J.numbers; T = J.words; V = J.said;
  Object.assign(G.CREDIT, { odds, fuss, rentK: offerK, picked, paid, renewed, left, mine, lend, line: () => W.bankScore(st().me) }); G.APPS_K.push(appsK); G.mornings.push(morning);
  if (!UI) return; const P1 = UI.prototype, open = P1.openApplicant, me = P1.renderMe, status = P1.tenantStatus;
  P1.openApplicant = function (aid) {
    const r = open.apply(this, arguments), a = (S.apps || []).find(x => x.id === aid), h = a && N.hhDef(a.hh), yes = $('mYes'); if (!h || !yes) return r;
    try {
      pickW = 0; const go = yes.onclick, at = yes.closest('.btns').previousElementSibling; at.insertAdjacentHTML('beforebegin', `<div id="crdBox">${cardHtml(h, a.rent)}</div>`); wire(this, aid, h, a.rent);
      yes.onclick = () => {
        const w = pickW; if (w && !vouched(h) && says_no(h, w)) { const x = pick(aid, w); uk.sfx('nope'); this.modal(`<h2>${esc(W.depNo(x.name))}</h2><div class="chat"><div class="bub">${esc(x.line)}</div></div><button class="btn plain wide" id="mBack" style="margin-top:8px;min-height:44px">${esc(W.crOk)}</button>`); $('mBack').onclick = () => this.closeModal(); this.renderHousePanel(); return; }
        want = vouched(h) ? 0 : C.deposit.weeks[w] || 0; try { go(); } finally { want = 0; }
      };
    } catch (e) { console.error('credit', e); }
    return r;
  };
  // one line on your license, once the bank's in your life
  P1.renderMe = function () { const r = me.apply(this, arguments); try { if (this.mePage !== 'settings' && (LV.level() >= C.you.shown_from_level || (S.bank || {}).n > 0)) { const g = document.querySelector('#bLevel .body .grow'); if (g) g.insertAdjacentHTML('beforeend', `<div class="sub crme">${esc(W.myScore(st().me))}</div>`); } } catch (e) { console.error('credit', e); } return r; };
  // on a tenant's own card: what you hold for them, and the score once you've seen it
  P1.tenantStatus = function (t) {
    const s = status.apply(this, arguments), hid = hidOf(t), f = hid && peek(hid), h = f && f.on != null && N.hhDef(hid); if (!h || lead(h) !== t) return s;
    const b = (f.seen ? `<span class="tag">${esc(W.tagScore(f.seen.w != null && !f.clr ? f.seen.s : score(h)))}</span>` : '') + (f.dep ? ` <span class="tag">${esc(W.tagDep(money(f.dep)))}</span>` : ''); return !b ? s : s ? s.replace(/<\/div>$/, ' ' + b + '</div>') : `<div class="tags">${b}</div>`;
  };
}
