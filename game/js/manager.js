// The street manager: Estelle Tibbs (Fern, 2026-12-24; notes/money/MONEY_AND_GOALS_PLAN.md). Numbers and words: data/money.json (manager, words boss_*, manager_weekly, said).
// From Level 7, once you own 3 houses on a street and ran out of energy on 3 of the last 7 nights, she texts about that street. Hired, she collects its rent every
// morning for 8% of it and does the repairs the morning after they turn up (you pay the parts), texted about or not. Her repairs are only okay: the problem's gone, the part gets
// no better. The yards there don't wear and the street doesn't slide (the steps above the first good one still need you). She never touches: furnaces, roofs,
// chimneys, a problem that's reached its worst, stories, leases, new tenants, Commerce Row. One card on the Crew board: let her go, take a street back, or give
// her another (three at most).
//   S.boss = { on: { street key: day she started }, zeros: the days you ran out of energy, the last 7, said: times she's asked, offer: ask again from this day,
//              text: day of her last weekly text, sent: { which text: day }, did: the problems she's fixed since, worked: has she collected since, at: { house, key, bye } where she is today }
import { S } from './game.js';
import * as G from './game.js';
import * as LV from './levels.js';
import * as FX from './fix/fixup.js';
import * as uk from './uikit.js';
import * as BANK from './bank.js';
import * as letters from './letters.js';
import { names } from './streetname.js';
import { hash } from './clock.js';
import { W } from './words.js';

let N = null, V = {}, UI1 = null;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US'), st = () => S.boss || (S.boss = { on: {}, zeros: [], said: 0, offer: 0, text: null, worked: false, at: null });
const streetOf = id => (G.lot(id) || {}).street;
export const hers = () => Object.keys((S && S.boss && S.boss.on) || {});
export const housesOn = key => S.owned.filter(id => FX.isHouse(id) && streetOf(id) === key);
// is it hers to fix (on her street, not a furnace, roof or chimney, not gone too far, not part of a story)
export const small = p => !!G.D.game.problems[p.type] && !N.never.includes(p.type) && (p.stage || 1) <= N.worst_stage && !p.fixAt && !G.storyProblem(p);
export const willFix = p => !!N && hers().includes(streetOf(p.house)) && small(p);
// streets you could give her: three of your houses on it, the ones with most first
export const streets = () => { const n = {}; for (const id of S.owned) if (FX.isHouse(id)) { const k = streetOf(id); if (k && !st().on[k]) n[k] = (n[k] || 0) + 1; } return Object.keys(n).filter(k => n[k] >= N.houses_on_street).sort((a, b) => n[b] - n[a] || (a < b ? -1 : 1)); };
export const keeps = key => housesOn(key).reduce((a, id) => a + (G.rentFor(id) || 0), 0) * N.cut;
// how many of the last 7 nights you ran out of energy
export const tired = () => ((S.boss || {}).zeros || []).filter(d => d < S.day && S.day - d <= N.tired_out_of).length;
const say = (id, v, which) => BANK.say(id, v, which);

export function give(key) { const b = st(); if (b.on[key] || hers().length >= N.streets_most || housesOn(key).length < N.houses_on_street) return false; if (!hers().length) { b.text = S.day; b.worked = false; } b.on[key] = S.day; b.zeros = []; b.offer = S.day + N.another_after_days; G.save(); G.emit('change'); return true; }
export function letGo(key) {      // one street, or all of them
  const b = st(); if (key) delete b.on[key]; else b.on = {};
  if (!hers().length) { b.at = null; b.zeros = []; b.offer = S.day + N.after_not_now_days; G.dynText('boss', 'boss', say('boss_let_go'), [], 'morning'); G.deliver(); } G.save(); G.emit('change');
}
letters.on('boss', what => { const b = st(), key = String(what).split('|')[1]; if (key && give(key)) return; b.zeros = []; b.offer = S.day + N.after_not_now_days; });
function offer() {
  const b = st(), on = hers(); if (N.on === false || LV.level() < N.opens_level || on.length >= N.streets_most || tired() < N.tired_nights || S.day < b.offer) return; const key = streets()[0]; if (!key) return;
  if (!letters.ask('boss', { isNew: !b.said, days: N.answer_days })) return; b.said++;
  const v = { street: names(key).short, cut: Math.round(N.cut * 100) + '%' }, more = on.length > 0, yes = more ? [] : say('boss_yes', v);
  letters.send('boss', { from: 'boss', say: say(more ? 'boss_more' : 'boss_offer', v), days: N.answer_days, replies: [{ label: more ? W.bossMore(v.street) : W.bossYes, then: yes, do: 'yes|' + key }, { label: W.bankNo, then: say('boss_no', v), do: 'no' }] });
}

// her text for the week she's had: one that names a repair she did, else a plain one, the one she's sent longest ago. None that fits: she doesn't write (-1)
function weekly() {
  const b = st(), L = BANK.words().manager_weekly || [], F = N.weekly_for || [], sent = b.sent || (b.sent = {}), did = b.did || [], ago = i => (sent[i] == null ? 999 : S.day - sent[i]);
  const best = a => a.sort((x, y) => ago(y) - ago(x) || x - y)[0], all = L.map((x, i) => i), named = best(all.filter(i => (F[i] || []).some(t => did.includes(t)))), plain = best(all.filter(i => (!(F[i] || []).length || (F[i][0] === '_quiet' && !did.length)) && ago(i) >= N.plain_again_days));
  const i = named != null && (plain == null || ago(named) >= N.plain_again_days) ? named : plain; if (i == null) return -1; sent[i] = S.day; return i;
}
function work(news) {
  const b = st(); b.at = null; let where = null;
  for (const key of hers()) {
    const H = housesOn(key); if (!H.length) { delete b.on[key]; continue; } let sum = 0;
    for (const id of H) { if (G.bearOn(id)) continue; for (const t of G.tenantsIn(id)) { const s = S.tenants[t]; if (s.due) { sum += s.due; s.paid++; s.due = 0; where = where || id; } } }
    if (sum) { const cut = Math.round(sum * N.cut); news.push({ t: 'rent', text: W.bossRent(G.fmtMoney(sum), names(key).short, G.fmtMoney(cut)) }); G.addCash(Math.max(0, sum - cut - G.MONEY.share(sum))); LV.addXP(sum / 20, 'rent'); G.did('rent_day', { amt: sum, by: 'boss' }); b.worked = true; }
    for (const p of S.problems.filter(p => H.includes(p.house) && p.opened < S.day && small(p))) {
      const c = G.partsCost(p), t = G.D.game.problems[p.type].title.toLowerCase(), a = G.lot(p.house).address; if (S.cash < c) { news.push({ t: 'bad', text: W.bossNoParts(t, a, money(c)) }); continue; }
      G.okayFix(p, W.bossOnIt); (b.did = b.did || []).push(p.type); news.push({ t: 'fix', text: W.bossFixed(t, a, money(c)) }); where = p.house;
    }
  }
  if (where && hers().length) { const r = i => Math.floor(hash(S.seed || 1, S.day * 13 + i) * 1000); b.at = { house: where, key: r(1) % V.street_manager_keys.length, bye: r(2) % V.street_manager_passing.length }; }
  if (hers().length && b.worked && b.text != null && S.day - b.text >= N.text_every_days) { const i = weekly(); if (i >= 0) G.dynText('boss', 'boss', say('manager_weekly', {}, i), [], 'evening'); b.text = S.day; b.worked = false; b.did = []; }
}
function morning(d, news) {
  work(news); offer();
}
// she's on the step of a house she's been to that morning, with the keys
BANK.GUESTS.push(id => { const a = S.boss && S.boss.at; if (!a || a.house !== id || !hers().length) return null; return { who: 'boss', i: 0, out: true, lines: [V.street_manager_keys[a.key], V.street_manager_passing[a.bye]], said: i => { if (i >= 1) st().at = null; } }; });
BANK.AT.push(who => (who === 'boss' && S.boss && S.boss.at && G.owned(S.boss.at.house) ? S.boss.at.house : null));

// ---------------------------------------------------------------- her card on the Crew board (after Bob, Steve and Pete)
export function cardHtml() {
  const on = hers(); if (!on.length) return ''; const more = streets(), full = on.length >= N.streets_most;
  const row = k => `<div class="row" style="margin-top:6px"><div class="grow"><b>${esc(names(k).short)}</b><div class="sub">${esc(W.bossKeeps(housesOn(k).length, keeps(k) >= 1 ? money(keeps(k)) : ''))}</div></div>${on.length > 1 ? `<button class="btn small gray" data-bossback="${esc(k)}" style="min-height:44px">${esc(W.bossBack)}</button>` : ''}</div>`;
  return `<div class="card" id="bossCard"><div class="row" style="gap:8px"><span data-portrait="boss"></span><div class="grow"><div class="name">${esc(G.senderName('boss'))}</div><div class="sub">${esc(W.bossCard)}</div></div></div>
    <div class="sub" style="margin-top:4px">${esc(W.bossNever)}</div>${on.map(row).join('')}
    ${full ? `<div class="sub" style="margin-top:6px">${esc(W.bossFull)}</div>` : more.length ? more.slice(0, 3).map(k => `<button class="btn green wide" data-bossgive="${esc(k)}" style="margin-top:6px;min-height:44px">${esc(W.bossMore(names(k).short))}</button>`).join('') : `<div class="sub" style="margin-top:6px">${esc(W.bossNone)}</div>`}
    <button class="btn gray wide" id="bossGo" style="margin-top:6px;min-height:44px">${esc(W.bossGo)}</button></div>`;
}
function put(ui) {
  const at = document.querySelector('#listPanel .crewrow'), h = at && N ? cardHtml() : ''; if (!h) return; at.insertAdjacentHTML('afterend', h); const c = document.getElementById('bossCard'); ui.faces(c, 40, 36);
  c.querySelectorAll('[data-bossgive]').forEach(b => b.onclick = () => { if (give(b.dataset.bossgive)) { uk.sfx('pop'); ui.renderCrew(); } });
  const sure = (head, text, yes, key) => {
    ui.modal(`<h2>${esc(head)}</h2>${text ? `<div>${esc(text)}</div>` : ''}<div class="btns"><button class="btn gray" id="mNo">${esc(W.bankNo)}</button><button class="btn red" id="mYes">${esc(yes)}</button></div>`);
    document.getElementById('mNo').onclick = () => ui.closeModal(); document.getElementById('mYes').onclick = () => { ui.closeModal(); letGo(key); ui.renderCrew(); };
  };
  document.getElementById('bossGo').onclick = () => sure(W.bossGo + '?', W.bossSure, W.bossGo);
  c.querySelectorAll('[data-bossback]').forEach(b => b.onclick = () => sure(W.bossBackSure(names(b.dataset.bossback).short), '', W.bossBack, b.dataset.bossback));
}
export async function init(UI) {
  const J = BANK.numbers(); if (!J || !J.manager || N) return; N = J.manager; V = J.said; G.mornings.push(morning);
  G.on(w => { if (w === 'energy' && !G.SHOW.on && S && S.energy <= 0) { const b = st(), z = b.zeros = (b.zeros || []).filter(d => S.day - d < N.tired_out_of); if (!z.includes(S.day)) z.push(S.day); } });
  G.MONEY.tidy = key => (key && hers().includes(key) ? N.street_holds_at : false);
  if (UI) { const P = UI.prototype, draw = P.renderCrew; P.renderCrew = function () { const r = draw.apply(this, arguments); try { put(this); } catch (e) { console.error('manager', e); } return r; }; }
}
