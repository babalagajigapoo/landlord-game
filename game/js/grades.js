// The yearly report card (Fern): once a year every grown-up who rents from you gives you four letters, from what really happened in their own house that year.
// Numbers and words: data/ghost.json (rules.card, quotes, remark). It moves next year's applicants a little (G.APPS_K) and nothing else.
//   S.grade = { from: the day it began watching, year: the last year graded, seen: { what was true last time it looked },
//     h: { <lot>: { who, fast, worse, bad, patch, trick, pain, caught, snoop, raise, fee, late, off, same, party, want, mow, sour } }, dep: [[day, lot, kept]], ntc: [[day, lot]],
//     card: { day, big, l: [4 letters], n, best: [who, what they said], worst: [...], remark, new: 1 until you've read it } }
// An old save starts counting the day it's loaded: nothing from before is held against anybody.
// Other files: being caught snooping is read from S.rules.spy (js/rules.js); HOOK.bothers = (tenant) => how many of the house's rules bother them (set in main.js)
import { S } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as MM from './match.js';
import * as NT from './notice.js';
import * as SPK from './speech.js';
import * as uk from './uikit.js';
import * as GH from './ghost.js';
import { yearOf } from './clock.js';

const FIVE = ['dot', 'gerald', 'roni', 'lonnie', 'feather'], INK = '#2b2340', PARTS = ['fixing', 'alone', 'fair', 'vibes'];
const PAIN = ['note', 'knock', 'paint', 'mower', 'spot', 'fee'], NICE = { fee: 'fee', late: 'late', dayoff: 'off', housewarming: 'party', want: 'want', mow: 'mow' };
const { esc, W, fill } = GH, $ = id => document.getElementById(id), Q = () => GH.D.rules.card, ids = lot => G.tenantsIn(lot), street = lot => (G.lot(lot) || {}).street;
export const HOOK = { bothers: () => 0 };
const doy = d => (Math.max(1, d) - 1) % 112 + 1;

// ---------------------------------------------------------------- watching. Looks after every change and every morning, and counts what's new since last time
const EMPTY = { h: {}, dep: [], ntc: [] };
const st = () => { if (!S.grade) S.grade = { from: S.day, year: 0 }; const s = S.grade; for (const k in EMPTY) if (!s[k]) s[k] = Array.isArray(EMPTY[k]) ? [] : {}; return s; };
const rec = lot => { const s = st(), h = s.h[lot]; return h && ids(lot).includes(h.who) ? h : (s.h[lot] = { who: ids(lot).find(t => !F.isMinor(t)) || ids(lot)[0] }); };
const add = (lot, k, n = 1) => { if (lot && G.owned(lot) && ids(lot).length) { const h = rec(lot); h[k] = (h[k] || 0) + n; } };
const seenNow = () => ({
  p: Object.fromEntries(S.problems.filter(p => G.owned(p.house) && !G.storyProblem(p)).map(p => [p.id, [p.house, p.opened, p.stage || 1]])),
  r: Object.fromEntries(Object.entries(S.hh || {}).map(([k, i]) => [k, [i.rent, i.until, i.lot]])),
  d: Object.fromEntries(Object.entries((S.stuff || {}).h || {}).filter(([, h]) => h.day === S.day).map(([l, h]) => [l, Object.keys(h.did || {}).filter(k => h.did[k] === S.day)])),
  n: Object.keys((S.notice || {}).on || {}),
  y: ((S.rules || {}).spy || {}).lot ? S.rules.spy.lot + '|' + S.rules.spy.day : ''
});
let busy = false;
export function look() {
  if (!GH.D || !S || busy) return; busy = true;
  try {
    const s = st(), was = s.seen, now = seenNow(); s.seen = Object.assign(now, { day: S.day }); if (!was) return;
    for (const id in was.p) if (!now.p[id]) { const [l, from, stage] = was.p[id]; if (stage >= 3) add(l, 'bad'); else if (stage === 2) add(l, 'worse'); else if (S.day - from <= 1) add(l, 'fast'); else add(l, 'ok'); }
    for (const id in now.p) { if (was.p[id]) continue; const p = S.problems.find(q => q.id === id); if (p && p.why === "Bob's patch gave up") add(p.house, 'patch'); }
    for (const id in now.r) { const a = was.r[id], b = now.r[id]; if (!a || a[2] !== b[2]) { b[3] = b[0]; continue; } b[3] = a[3] == null ? a[0] : a[3]; if (b[0] > a[0]) add(b[2], 'raise'); if (b[1] > a[1]) { if (b[0] <= b[3]) add(b[2], 'same'); b[3] = b[0]; } }
    for (const l in now.d) for (const k of now.d[l]) if (!(was.day === S.day && (was.d[l] || []).includes(k))) { if (PAIN.includes(k)) add(l, 'pain'); if (NICE[k]) add(l, NICE[k]); }
    if (now.y && now.y !== was.y) add(S.rules.spy.lot, 'snoop');
    for (const l of now.n) if (!was.n.includes(l)) s.ntc.push([S.day, l]);
  } catch (e) { console.error('grades', e); } finally { busy = false; }
}
// what's still broken counts as it stands on the day
const open = lot => S.problems.filter(p => p.house === lot && !p.fixAt && !G.storyProblem(p) && (p.stage || 1) >= 2);

// ---------------------------------------------------------------- one person's four numbers, out of 100, and what they'd tell a reporter
export const letter = n => { const L = Q().letters; return n >= L.A ? 'A' : n >= L.B ? 'B' : n >= L.C ? 'C' : n >= L.D ? 'D' : 'F'; };
const clamp = n => Math.max(0, Math.min(100, n));
export function scoresOf(t) {
  const lot = S.tenants[t].house, h = Object.assign({}, rec(lot)), q = Q(), s = st(), n = k => h[k] || 0, kind = NT.kindly(lot) || F.isProtected(t) || !!G.realOf(t), info = (S.hh || {})[S.tenants[t].hh] || {}, ghost = GH.ghostOf(lot), stay = S.tenants[t].since || 0, year = S.day - 112;
  const near = L => L.filter(x => x[0] > year && x[0] >= stay && x[1] !== lot && street(x[1]) === street(lot)), kept = near(s.dep.filter(x => x[2])).length, back = near(s.dep.filter(x => !x[2])).length, ntc = near(s.ntc).length, lv = info.level, still = open(lot), a = q.alone, f = q.fair, v = q.vibes, x = q.fixing, bother = kind ? 0 : HOOK.bothers(t) || 0;
  const bad = n('bad') + still.filter(p => p.stage >= 3).length, worse = n('worse') + still.filter(p => p.stage === 2).length, cond = (G.lot(lot) || {}).condition, rough = G.condition(lot) < 58 && !still.length || ['rough', 'wreck'].includes(cond) && G.condition(lot) < 58;
  const lean = kind || FIVE.includes(t) ? 0 : q.group_lean[MM.groupOf(t)] || 0;
  const P = {
    fixing: x.start + x.within_a_day * n('fast') + x.got_worse * worse + x.as_bad_as_it_gets * bad + x.patch_gave_up * n('patch'),
    alone: a.start + a.trick * n('trick') + a.pain * n('pain') + a.caught_too * n('caught') + a.snoop_caught * n('snoop') + a.rule_that_bothers * bother,
    fair: f.start + (lv === 'low' ? f.cheap_rent : lv === 'greedy' ? f.greedy_rent : 0) + f.raise * n('raise') + f.pointless_fee * n('fee') + f.late_let_go * n('late') + f.day_off * n('off') + Math.min(f.renewed_most, f.renewed_same_rent * n('same')) + Math.min(f.deposit_back_most, f.deposit_back_near * back) + Math.max(f.deposit_kept_most, f.deposit_kept_near * kept) + Math.max(f.notice_most, f.notice_on_street * ntc),
    vibes: v.base + v.each_heart * G.hearts(t) + v.housewarming * n('party') + v.wanted_thing * n('want') + Math.min(v.mown_most, v.mown_lawn * n('mow')) + (ghost ? v.ghost : 0) + Math.max(v.sour_most, v.sour_week * n('sour')) + (rough ? v.rough_house : 0)
  };
  for (const k of PARTS) P[k] = Math.max(kind ? q.protected_least : 0, clamp(P[k] + lean));
  // what a quote may be about: only what's so
  const good = [[n('fast') >= 2 && !bad && !worse, 'fast', 3], [ghost, 'ghost', 3.5], [n('late') + n('off') + n('party') + n('want') > 0, 'kind', 2.5], [(lv === 'low' || lv === 'fair') && !n('raise') && !n('fee'), 'fair', lv === 'low' ? 2.8 : 1], [!n('trick') && !n('pain') && !n('snoop') && !bother, 'quiet', 1.2]].filter(y => y[0]);
  const ill = [[bad, 'waited', 3], [worse, 'waited', 2], [kept, 'deposit', 2.8], [lv === 'greedy', 'greedy', 2.4], [n('raise'), 'raise', 2.3], [n('trick') + n('pain') > 1, 'trick', 2.2], [P.vibes < q.letters.C, 'vibes', 1]].filter(y => y[0]);
  return { t, P, avg: PARTS.reduce((m, k) => m + P[k], 0) / 4, kind, ghost, good: good.sort((m, z) => z[2] - m[2]).map(y => y[1]), ill: ill.sort((m, z) => z[2] - m[2]).map(y => y[1]) };
}
export const graders = () => Object.keys(S.tenants).filter(t => { const x = S.tenants[t], l = x.house; return l && G.owned(l) && (G.lot(l) || {}).kind !== 'shop' && !F.isMinor(t) && S.day - (x.since || 0) >= Q().lived_days; });
// never a protected person, nobody from a house with children
function quote(L, side) {
  for (const x of L) {
    if (x.kind || F.isMinor(x.t)) continue; const M = GH.D.quotes.main[x.t], T = M ? [side] : side === 'good' ? x.good : x.ill; if (M && !(side === 'good' ? x.good : x.ill).length) continue;
    for (const k of T) { const q = GH.pick('card' + k, GH.speakable(x.t, M ? M[k] : GH.D.quotes[side][k])); if (q) return [G.senderName(x.t), fill(q, { ghost: x.ghost })]; }
  }
  return null;
}
export function make() {
  const L = graders().map(scoresOf); if (L.length < Q().grown_ups) return null; const avg = k => L.reduce((a, x) => a + (k ? x.P[k] : x.avg), 0) / L.length, up = L.slice().sort((a, b) => b.avg - a.avg), l = PARTS.map(k => letter(avg(k))), big = letter(avg());
  const best = quote(up, 'good'), worst = quote(up.slice().reverse().filter(x => !best || G.senderName(x.t) !== best[0]), 'bad'); return { day: S.day, big, l, n: L.length, best, worst, remark: GH.pick('remark' + big, GH.D.remark[big]), new: 1 };
}
function paper(c) {
  const all = c.l.every(x => x === 'A'), w = GH.pick('papercard', GH.D.paper.card[c.big].filter(x => all || !/^STRAIGHT/.test(x.head)), y => y.head), q = x => (x ? ` ${x[0]}: "${x[1]}"` : '');
  (S.lgHeads = S.lgHeads || []).unshift({ day: S.day, head: fill(w.head), sub: fill(w.sub) + q(c.best) + q(c.worst), grade: 1 });
}
export function morning(d, news) {
  if (!GH.D) return; look(); const s = st(), year = yearOf(d), q = Q();
  for (const l of S.owned) { const L = ids(l); if (L.length && d % 7 === 0 && L.some(t => (S.tenants[t].sour || 0) > 0)) add(l, 'sour'); }
  if (doy(d) < q.day_of_year || doy(d) > q.day_of_year + 5 || s.year === year || d - s.from < q.watched_days) return;
  const c = make(); if (!c) return; s.year = year; s.card = c; paper(c); news.push({ t: 'good', text: W('card_news') }); s.h = {}; s.dep = s.dep.filter(x => x[0] > d - 112); s.ntc = s.ntc.filter(x => x[0] > d - 112);
}
export const appsK = () => { const c = GH.D && S && S.grade && S.grade.card, n = GH.D && GH.D.rules.next_year; return c && S.day - c.day < n.days ? n.apps_k[c.big] || 1 : 1; };

// ---------------------------------------------------------------- the card
const COL = { A: '#2f7f3a', B: '#3c6fb0', C: '#a8780c', D: '#c05a1c', F: '#c0362f' };
export function show(ui, after) {
  const c = S.grade && S.grade.card; if (!c) return; if (c.new) { delete c.new; G.save(); } uk.sfx('flip', { vol: .6 });
  const L = x => `<b class="gc-l" style="color:${COL[x]}">${x}</b>`, q = (k, x) => (x ? `<div class="gc-q"><span class="sub">${esc(W(k))}</span><div>"${esc(x[1])}"</div><div class="sub gc-by">${esc(x[0])}</div></div>` : '');
  ui.modal(`<div class="gc"><div class="gc-top"><div class="grow"><div class="name">${esc(W('card'))}</div><div class="sub">${esc(W('card_from', { n: c.n }))}</div></div><b class="gc-big" style="color:${COL[c.big]};border-color:${COL[c.big]}">${c.big}</b></div>
    ${PARTS.map((k, i) => `<div class="gc-row"><span class="grow">${esc(W('g_' + k))}</span>${L(c.l[i])}</div>`).join('')}<div class="gc-r">${esc(c.remark || '')}</div>${q('card_best', c.best)}${q('card_worst', c.worst)}</div><button class="btn green wide" id="gcOk" style="min-height:48px">${esc(W('card_ok'))}</button>`);
  $('gcOk').onclick = () => { ui.closeModal(); if (after) after(); };
}
const CSS = `.gc{background:#fffdf2;border:3px solid ${INK};padding:10px 12px;margin:2px 2px 10px;color:${INK}}.gc-top{display:flex;align-items:center;gap:8px;border-bottom:3px solid ${INK};padding-bottom:8px}.gc-big{font-size:34px;line-height:46px;width:46px;height:46px;text-align:center;border:3px solid;border-radius:50%;flex:none;transform:rotate(-7deg)}.gc-row{display:flex;align-items:center;min-height:30px;border-bottom:1px solid #c9c2d6}.gc-l{font-size:22px;width:28px;text-align:center}.gc-r{padding:8px 0 4px;color:#3c6fb0;line-height:1.3}.gc-q{border-top:1px solid #c9c2d6;padding:6px 0 4px;line-height:1.3;overflow-wrap:anywhere}.gc-by{text-align:right}`;

export function install(UI, HouseView) {
  const P = UI.prototype, H = HouseView.prototype, wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { return f.call(this, was, a); }; }, card = () => (GH.D && S && S.grade && S.grade.card) || null; const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css);
  G.on((w, a) => { if (w === 'change') look(); if (w === 'trick' && a && !a.ghost) { add(a.lot, 'trick'); if (a.caught) add(a.lot, 'caught'); } if (w === 'deposit' && a && a.lot) st().dep.push([S.day, a.lot, a.kept ? 1 : 0]); });
  G.mornings.push(morning); if (G.APPS_K) G.APPS_K.push(appsK);
  // at home: the card on the fridge. New: a tap on the fridge reads it, and a line says so
  wrap(H, 'drawItem', function (was, a) { const r = was.apply(this, a), [c, it] = a; if (this.home && card() && /fridge/.test(it.k + (it.hk || '')) && it.layer !== 'wall') { const x = Math.round(it.x + it.w / 2 - 4), y = Math.round(it.y + Math.min(9, it.h * .3)); for (const [k, a0, b, w, h] of [[INK, 0, 0, 9, 10], ['#fffdf2', 1, 1, 7, 8], [COL[card().big], 3, 2, 3, 3], ['#8a84a0', 2, 6, 5, 1], ['#d6453f', 4, -1, 2, 2]]) { c.fillStyle = k; c.fillRect(x + a0, y + b, w, h); } } return r; });
  wrap(H, 'homeTap', function (was, a) { const it = card() && card().new && this.itemAt(a[0], a[1]); if (it && /fridge/.test(it.k + (it.hk || ''))) { show(this.ui, () => { if (this.ui.atHome) this.ui.renderHousePanel(); }); return; } return was.apply(this, a); });
  wrap(P, 'renderHomePanel', function (was, a) {
    const r = was.apply(this, a), el = $('housePanel'), at = card() && card().new && el && el.querySelector('.mecard'); if (!at) return r; const d = document.createElement('div'); d.className = 'card';
    d.innerHTML = `<div class="row"><div class="grow"><div class="name">${esc(W('card'))}</div><div class="sub">${esc(W('fridge'))}</div></div><button class="btn small plain" id="gcSee" style="min-height:44px">${esc(W('card_see'))}</button></div>`; at.after(d); $('gcSee').onclick = () => show(this, () => { if (this.atHome) this.renderHousePanel(); }); return r;
  });
  // and one row under your Rap Sheet
  wrap(P, 'renderMe', function (was, a) { const r = was.apply(this, a), at = $('bRap'); if (!card() || !at || $('bCard')) return r; const b = document.createElement('button'); b.className = 'cl-row'; b.id = 'bCard'; b.innerHTML = `<span class="t">${esc(W('card_last'))}</span><span class="go">&#9654;</span>`; b.onclick = () => show(this); at.after(b); return r; });
}
