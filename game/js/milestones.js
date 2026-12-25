// Milestones (Fern, 2026-12-24; notes/money/MONEY_AND_GOALS_PLAN.md). 24 big moments, once ever in a save. Each is the TOP story in the next
// morning's paper (two on one day: the second waits a day, never two in one paper), and then a front page you keep: they sit under the level
// list, and any of them can hang on your wall at home. No money, no badge, no popup.
//   S.miles = { v, got: { id: { d: day (null: from before this update), v: which version, n: your name, s: street, b: business, l: lot } },
//               q: [{ id, on: first paper it may be in }], front: { day, id }, morning: last day the paper was settled, pages: [id, ...] oldest first,
//               lots: { lot: what an empty lot cost } (Cedarvale: building on it forgets the price, and what you're worth shouldn't drop for that) }
// The words are Marlowe's: data/milestones.json { id: [{ head, story }, ...] }, one version picked by the save.
// For whoever builds the bank and the town's gifts: call hit('loan_paid'), hit('grandma_paid'), hit('all_gifts'), and hit('out_of_basement') /
// hit('mansion') when homes to move to exist. Calling twice does nothing.
import { S, D } from './game.js';
import * as G from './game.js';
import * as LV from './levels.js';
import * as HD from './hoods.js';
import * as MK from './market.js';
import * as FX from './fix/fixup.js';
import * as SQ from './fix/squat.js';
import * as OWN from './biz/own.js';
import * as CV from './cedarvale.js';
import * as CR from './commerce.js';
import * as DE from './decorate.js';
import * as uk from './uikit.js';
import { names as streetNames } from './streetname.js';
import { hash } from './clock.js';
import { W } from './words.js';

export const IDS = ['first_tenant', 'first_rent', 'squatter_gone', 'first_flip', 'first_good_house', 'out_of_basement', 'houses_3', 'houses_10', 'houses_25', 'every_hood', 'street_named', 'street_top',
  'first_business', 'businesses_3', 'businesses_5', 'first_build', 'first_row', 'row_full', 'mansion', 'loan_paid', 'grandma_paid', 'million', 'level_14', 'all_gifts'];
let WORDS = {};
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');

// ---------------------------------------------------------------- net worth: cash, plus what everything you own cost you, less what you owe
export const OWED = { loan: () => 0 };                 // the bank plugs in here: what's still owed, as a plain number
export const EXTRA = { owed: () => [] };                // and says it in words: one line each, under net worth
export function netWorth() {
  const paid = S.paidFor || {}, was = (S.miles || {}).lots || {}; let n = S.cash;
  for (const id of S.owned) n += (paid[id] != null ? paid[id] : MK.basePrice(id)) + (was[id] || 0);        // (never bought, or bought before that was kept: today's market price, as selling does)
  for (const b of Object.values(S.biz || {})) if (b && b.own) n += b.paid || 0;
  const c = S.cv || {}, r = S.cr || {};
  for (const l of Object.values(c.lots || {})) n += l.paid || 0;                        // Cedarvale: a lot, and a home going up (a finished one is a house)
  for (const [id, j] of Object.entries(c.jobs || {})) n += (j.cost || 0) + (was[id] || 0);
  for (const b of Object.values(r.own || {})) n += (b.price || 0) + (b.up || 0);        // Commerce Row
  for (const b of Object.values((S.shops || {}).own || {})) n += b.price || 0;          // shops (js/shops.js)
  n += (S.home && S.home.paid) || 0;                                                    // your own home, once there's one to buy
  for (const k in OWED) n -= OWED[k]() || 0;
  return Math.round(n);
}

// ---------------------------------------------------------------- what's true right now
const FULL = 3;                                        // the top step of a street (honor)
const good = () => S.owned.find(id => {
  const h = FX.on && FX.isHouse(id) && FX.rec(id); if (!h || G.problemsAt(id).length || SQ.at(id)) return false;
  return FX.P.partsOf(G.lot(id)).every(k => FX.P.gi(FX.P.gradeAt(h, k)) >= FX.P.gi('B'));
});
const homes = () => HD.LIST.filter(h => !h.listings || h.listings.some(n => n > 0)).map(h => h.id);   // the neighborhoods with houses to own (Commerce Row has none)
const topStreet = () => { const st = (S.honor || {}).st || {}; return Object.keys(st).find(k => (st[k].step || 0) >= FULL); };
const bizzes = () => OWN.LIST.filter(OWN.owns);
const away = () => !!(S.home && S.home.id && S.home.id !== 'basement');
// each says yes with what its story needs, or null
const NOW = {
  first_build: () => { const k = Object.keys((S.cv || {}).built || {})[0]; return k ? { l: k } : null; },
  first_good_house: () => { const l = good(); return l ? { l } : null; },
  out_of_basement: () => (away() ? {} : null), mansion: () => (away() && S.home.id === 'mansion' ? {} : null),
  houses_3: () => (S.owned.length >= 3 ? { l: S.owned[2] } : null), houses_10: () => (S.owned.length >= 10 ? { l: S.owned[S.owned.length - 1] } : null), houses_25: () => (S.owned.length >= 25 ? { l: S.owned[S.owned.length - 1] } : null),
  every_hood: () => { const H = homes(); if (H.length < 2) return null; const mine = new Set(S.owned.map(HD.hoodOf)); return H.every(h => mine.has(h)) ? { l: S.owned[S.owned.length - 1] } : null; },
  street_named: () => { const k = Object.keys(S.streetNames || {})[0]; return k ? { st: k } : null; },
  street_top: () => { const k = topStreet(); return k ? { st: k } : null; },
  first_business: () => { const b = bizzes()[0]; return b ? { b } : null; }, businesses_3: () => (bizzes().length >= 3 ? {} : null), businesses_5: () => (bizzes().length >= OWN.LIST.length ? {} : null),
  first_row: () => (Object.keys((S.cr || {}).own || {}).length ? {} : null),
  row_full: () => (Object.keys((S.cr || {}).own || {}).some(id => CR.isRow(id) && CR.letCount(id) === CR.units(id).length) ? {} : null),
  million: () => (netWorth() >= 1e6 ? {} : null), level_14: () => (LV.level() >= 14 ? {} : null)
};
// an old save: what it did before anybody was keeping count
function before() {
  const did = S.did || {}, xp = S.xpLog || {}, hon = S.honor || {}, out = [], T = Object.values(S.tenants || {});
  if (did.new_tenant != null || xp.leases || Object.keys(S.hh || {}).length || Object.keys(S.hhGone || {}).length) out.push('first_tenant');
  if (did.rent_day != null || xp.rent || T.some(t => t.paid > 0)) out.push('first_rent');
  if (did.squatter_gone != null || Object.keys(hon.squatLast || {}).length > (hon.squat ? 1 : 0)) out.push('squatter_gone');
  const first = ((FX.rules() || {}).honor || {}).sell || {};                              // (selling Grandma's old place gives a little XP too, and that one was a gift)
  if ((xp.sales || 0) > (hon.open && hon.sold && Object.keys(hon.sold).length ? first.first_xp || 20 : 0)) out.push('first_flip');
  if (did.built_home != null) out.push('first_build');
  if ((S.cr || {}).n > 0) out.push('first_row');
  return out;
}

// ---------------------------------------------------------------- one happens
const fresh = () => ({ v: 1, got: {}, q: [], front: null, morning: S.day, pages: [], lots: {} });
const M = () => S.miles;
export const has = id => !!(S && S.miles && S.miles.got[id]);
function keep(id, o, quiet) {
  const L = WORDS[id] || [], me = S.me && S.me.made && S.me.look && S.me.look.name;
  const g = { d: quiet ? null : S.day, v: L.length > 1 ? Math.floor(hash(S.seed || 1, IDS.indexOf(id) * 13 + 5) * L.length) : 0 };
  if (me) g.n = me; if (o.st) g.s = streetNames(o.st).short; if (o.b) g.b = OWN.placeName(o.b); if (o.l) g.l = o.l;
  M().got[id] = g;
}
// it happened: tomorrow's paper has it (or this morning's, for something that happened overnight)
export function hit(id, o = {}) {
  if (!S || G.SHOW.on || !IDS.includes(id)) return false;
  if (!M()) loaded(); if (M().got[id]) return false;
  keep(id, o); M().q.push({ id, on: M().morning === S.day ? S.day + 1 : S.day });
  return true;
}
export function check() {
  if (!S || G.SHOW.on) return; if (!M()) loaded();
  let n = 0; for (const id in NOW) if (!M().got[id]) { const o = NOW[id](); if (o && hit(id, o)) n++; }
  if (n) G.save();
}
// what you did (game.js did()): the ones that are a thing you do, not a thing that's so
function did(k, info) {
  if (!S || !S.miles || G.SHOW.on) return; const i = info || {};
  if (k === 'new_tenant') hit('first_tenant', { l: i.house });
  else if (k === 'rent_day') hit('first_rent', i.house ? { l: i.house } : {});
  else if (k === 'squatter_gone') hit('squatter_gone', { l: i.house });
  else if (k === 'sold_house') { delete S.miles.lots[i.house]; if (i.flip) hit('first_flip', { l: i.house }); }
  else if (k === 'bought_lot') S.miles.lots[i.house] = ((S.cv || {}).lots[i.house] || {}).paid || 0;
  else if (k === 'bought_biz') { for (const id of ['first_business', 'businesses_3', 'businesses_5']) { const o = NOW[id](); if (o) hit(id, id === 'first_business' ? { b: i.biz } : o); } }
}
// a game just started or loaded. The first time (a new game, or a save from before this): anything already so counts as done, with its page in the
// collection, and nothing in the paper
function loaded() {
  if (!S) return;
  if (S.miles && S.miles.v) { for (const [k, v] of Object.entries(fresh())) if (S.miles[k] === undefined) S.miles[k] = v; return; }
  S.miles = fresh(); for (const [id, l] of Object.entries((S.cv || {}).lots || {})) S.miles.lots[id] = l.paid || 0;
  for (const id of before()) if (!M().got[id]) { keep(id, {}, true); M().pages.push(id); }
  for (const id in NOW) if (!M().got[id]) { let o = null; try { o = NOW[id](); } catch (e) { console.warn('milestone', id, e); } if (o) { keep(id, o, true); M().pages.push(id); } }
}
// the end of the night (game.js nextDay): what happened overnight counts, then this morning's top story, one at most
function morning() {
  if (!S || G.SHOW.on) return; if (!M()) loaded(); check();
  const m = M(), i = m.q.findIndex(x => x.on <= S.day);
  if (i >= 0) { const id = m.q.splice(i, 1)[0].id; m.front = { day: S.day, id }; if (!m.pages.includes(id)) m.pages.push(id); } else m.front = null;
  m.morning = S.day; G.save();
}

// ---------------------------------------------------------------- the words
// {name} is you ("the landlord" till you've made yourself), {street} and {business} as they were that day; headlines are in capitals
function fill(t, g, caps) {
  const s = String(t || '').replace(/\{(\w+)\}/g, (m, k, at) => {
    if (k === 'street') return caps && g.s ? streetLong(g.s) : g.s || 'the street'; if (k === 'business') return g.b || 'a business';
    if (k !== 'name') return m; if (g.n && g.n !== 'You') return g.n; return at === 0 || /[.!?]["']?\s+$/.test(t.slice(0, at)) ? 'The landlord' : 'the landlord';
  });
  return caps ? s.toUpperCase() : s;
}
const streetLong = s => s.replace(/ St$/, ' Street').replace(/ Rd$/, ' Road').replace(/ Ave$/, ' Avenue').replace(/ Ln$/, ' Lane').replace(/ Blvd$/, ' Boulevard').replace(/ Dr$/, ' Drive').replace(/ Ct$/, ' Court').replace(/ Pl$/, ' Place');
export function page(id) {
  const g = (S.miles || { got: {} }).got[id] || {}, L = WORDS[id] || [], v = id === 'squatter_gone' && g.l && !G.owned(g.l) ? 1 : g.v || 0, w = L[Math.min(v, L.length - 1)] ||      // (sold since: the story that doesn't say it's yours again)
     { head: W.pageNoWords, story: '' };
  return { id, day: g.d, lot: g.l && G.lot(g.l) ? g.l : null, head: fill(w.head, g, true), story: fill(w.story, g) };
}
export const pages = () => ((S.miles || {}).pages || []).slice().reverse();      // newest first
const front = () => { const f = S && S.miles && S.miles.front; return f && f.day === S.day ? page(f.id) : null; };

// ---------------------------------------------------------------- a front page in a frame, 13 x 16: the name of the paper, a fat headline, a picture, small print
const PICS = [['#7fb2d9', '#4f7d3a'], ['#e3a94b', '#8a4b2d'], ['#b9a3d6', '#5d3796'], ['#8fc7b6', '#2f6f63'], ['#e79a8c', '#9c2a26'], ['#c9c2ae', '#5b5266']];
function draw(ctx, h, x, y) {
  const R = (a, b, w, t, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x) + a, Math.round(y) + b, w, t); }, n = Math.max(0, IDS.indexOf(String(h.k).slice(5))), [sky, thing] = PICS[n % PICS.length];
  R(0, 0, 13, 16, '#2b2340'); R(1, 1, 11, 14, '#9a6236'); R(1, 1, 11, 1, '#c98d55'); R(1, 1, 1, 14, '#b87a45');
  R(2, 2, 9, 12, '#2b2340'); R(3, 3, 7, 10, '#f7f1e1');
  R(4, 3, 5, 1, '#8b8296');                                                               // the paper's name
  R(3, 5, 7, 1, '#2b2340'); R(3 + n % 2, 6, 5 + (n % 3 ? 1 : 0), 1, '#2b2340');           // the headline
  R(3, 8, 4, 4, sky); R(4, 9 + n % 2, 2, 3 - n % 2, thing);                               // the picture
  for (const [k, w] of [[8, 2], [10, 2], [12, 3]]) R(8, k, Math.min(w, 2), 1, '#a59c8c');
}
export function icon(id, scale = 2) { const c = document.createElement('canvas'); c.width = 13 * scale; c.height = 16 * scale; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.scale(scale, scale); draw(x, { k: 'page_' + id }, 0, 0); return c; }
const hung = id => ((S.home || {}).items || []).some(h => h.k === 'page_' + id);

// ---------------------------------------------------------------- on the screens
// under the level list (ui_life.js openLevels): what you're worth, and the front pages you have. Nothing about the ones you don't
export const worthHtml = () => `<div class="sub worth">${esc(W.netWorth(money(netWorth())))}${EXTRA.owed().map(x => `<br>${esc(x)}`).join('')}</div>`;
export const pagesHtml = () => { const L = pages(); return L.length ? `<div class="name pgh">${esc(W.pagesTitle)}</div><div class="pglist">${L.map(id => { const p = page(id); return `<button class="pgrow" data-page="${id}"><span class="pgi" data-pgi="${id}"></span><span class="grow"><span class="pghead">${esc(p.head)}</span>${p.day ? `<span class="sub">Day ${p.day}</span>` : ''}</span></button>`; }).join('')}</div>` : ''; };
export function bindPages(ui, root) {
  root.querySelectorAll('[data-pgi]').forEach(el => el.appendChild(icon(el.dataset.pgi)));
  root.querySelectorAll('[data-page]').forEach(b => b.onclick = () => ui.openPage(b.dataset.page));
}
function install(UI) {
  const P = UI.prototype;
  // one of them, to read: it looks like the paper it was in
  P.openPage = function (id) {
    const p = page(id), ov = $('overlay'), up = hung(id); ov.className = ''; ov.onpointerdown = null;
    ov.innerHTML = `<div class="paper in-pop oldpage"><div class="mast">The Midtown Morning</div><div class="dateline"><span>${p.day ? 'Day ' + p.day : ''}</span><span>25¢</span></div>
      <div class="head1">${esc(p.head)}</div>${p.lot ? '<div class="pic" data-pic="1"></div>' : ''}<div class="pgstory">${esc(p.story)}</div>
      <button class="btn ${up ? 'gray' : 'green'} wide" id="pgHang" ${up ? 'disabled' : ''}>${esc(up ? W.pageUp : W.pageHang)}</button><button class="btn gray wide" id="mNo">Back</button></div>`;
    ov.classList.remove('hidden');
    if (p.lot) { const c = this.thumb(p.lot, 150, 60); c.style.cssText = 'width:100%;height:100%;display:block'; ov.querySelector('[data-pic]').appendChild(c); }
    $('mNo').onclick = () => this.openLevels();
    $('pgHang').onclick = () => { this.closeModal(); this.hangPage(id); };
  };
  // to your place, with Decorate open and the page already up on a wall: drag it where you want it, then Done
  P.hangPage = function (id) {
    const h = DE.ensureHome(); if (!h) return; const k = 'page_' + id;
    if (!h.items.concat(h.box).some(x => x.k === k)) { h.box.push({ uid: 'h' + h.nextId++, k, m: 'page', c: '' }); G.save(); }
    if (!this.atHome || this.screen !== 'house') this.goHome();
    const t0 = Date.now(), go = () => {
      const dc = this.house && this.house.decor; if (Date.now() - t0 > 15000 || !dc) return;
      if (this.atHome && this.screen === 'house' && !dc.on) dc.open('box');
      if (dc.on) return dc.hang(k); setTimeout(go, 150);
    };
    if (S.me && S.me.made) setTimeout(go, 150);          // (no you yet: you make yourself first, and it's in your box when you get home)
  };
}

// the words, and everybody who asks (main.js, before a save is loaded)
export async function init(UI, base = '') {
  WORDS = await fetch(base + 'data/milestones.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  Object.assign(G.MILES, { did, loaded, morning, front }); Object.assign(DE.PAGE, { draw, icon, head: k => page(String(k).slice(5)).head });
  if (!init.hooked) { init.hooked = true; G.on(w => { if (w === 'change') check(); else if (w === 'level' && LV.level() >= 14 && hit('level_14')) G.save(); }); if (UI) install(UI); }
}
