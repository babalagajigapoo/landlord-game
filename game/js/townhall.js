// Town Hall (Clover, 2026-12-24; notes/money/MONEY_AND_GOALS_PLAN.md "Tax Day" and "Gifts to the town", Kelly said yes to all of it).
// Numbers, Marlowe's words and the pieces' places: data/town.json. The pieces: assets/map/town.png (Mabel's sheet, as she made it).
//
// Tax Day, once a year. What you made in the year (money in; for a house you sold only what you made on it; never what the bank
// lent you or Grandma gave you) is added up on day 8 of spring: the first $30,000 is free, then 5%. A letter that morning says how
// much, and the bill comes a week later, on day 15 of spring: "Pay it", or "Get creative" (a coin flip: half off, or caught and half
// as much again). Nobody answers in three days: it's paid as written. Not enough cash: four weekly parts by themselves, no fee; a
// part you can't cover waits a week. No letter in a year you owe nothing. Nothing is owed for the first year of a save: a new
// game's first real bill is about day 295 (day 183 is the first Tax Day but only a year's worth counts), and an old save gets its
// first a year from the day it's loaded, never a surprise. While you owe Grandma, the bill (and its parts) wait till she's paid.
//
// Gifts to the town, Level 14 on: one letter at a time, four weeks apart at least, cheapest first, the statue last, only when the
// money's there and you don't owe Grandma. "Pay for it" or "Not now" (asked again four weeks on). It pays nothing back and says so.
// Once paid it's fixed on the map for good (Mabel's pieces, every season; the clock's hands show the time of day), a front page the
// next morning, Town Hall's grumble about two weeks after, and the first time you're on that map after paying the camera goes there
// for a few seconds (a tap skips it). The swan boat and the Grand Theater look fine till their letter comes: from that morning they're
// broken on the map, till paid for. After the sixth: milestones hit('all_gifts').
//
// Every letter goes through Fern's js/letters.js (one at a time; the bill is "must", the week-ahead letter and the gifts wait their turn).
//   S.town = { v, start, made, ly: last year added up, tax: { y, amt, note, bill, pick, outcome, owe, paid }, parts: [{ y, day, amt }],
//              gifts: { k: day paid }, broke: { k: day }, next: day the next gift letter may come, ask: { k, day, id },
//              seen: { k: 1 }, front: [{ k, day }], gripe: [{ k, day }], open: { id: { kind, day, k } }, did: { id: 1 } }
import { S, D } from './game.js';
import * as G from './game.js';
import * as LV from './levels.js';
import * as HD from './hoods.js';
import * as MK from './market.js';
import * as MS from './milestones.js';
import * as BK from './bank.js';
import * as letters from './letters.js';
import { yearOf, hash } from './clock.js';

let T = null, UIo = null, MAPo = null, ART = null;
const FROM = 'townhall';

// ---------------------------------------------------------------- the save
function town() {
  if (!S) return null;
  if (!S.town) S.town = { v: 1, start: S.day || 1, made: 0, ly: yearOf(S.day || 1) - (dayOfYear(S.day || 1) >= letterDOY() ? 0 : 1), tax: null, parts: [], gifts: {}, broke: {}, next: 0, ask: null, seen: {}, front: [], gripe: [], open: {}, did: {} };
  const t = S.town; for (const k of ['gifts', 'broke', 'seen', 'open', 'did']) if (!t[k]) t[k] = {}; for (const k of ['front', 'gripe', 'parts']) if (!Array.isArray(t[k])) t[k] = [];
  return t;
}
const YD = () => (T ? T.tax.year_days : 112);
const letterDOY = () => (T ? T.tax.letter_day : 64);
const dayOfYear = d => ((Math.max(1, d) - 1) % YD()) + 1;
const letterDay = y => (y - 1) * YD() + T.tax.letter_day;
const dueDay = y => (y - 1) * YD() + T.tax.due_day;
export const owedOn = made => Math.max(0, Math.round((made - T.tax.free_each_year) * T.tax.rate));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const pickW = (key, salt = 0) => { const L = (T.words || {})[key] || []; return L.length ? L[Math.floor(hash(S.seed || 1, salt * 31 + key.length) * L.length) % L.length] : null; };
const fill = (s, o = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const youName = () => (S.me && S.me.made && S.me.look && S.me.look.name !== 'You' && S.me.look.name) || null;
const owesGran = () => { try { return BK.grounded(); } catch (e) { return false; } };

// ---------------------------------------------------------------- what you made this year
// Money in counts, but not money borrowed: what you owe the bank and Grandma is looked at when it comes in and again just after
// (a loan's money lands a moment before the loan is written down); if what you owe went up by it, it wasn't made.
let paidSnap = {}, waiting = [], lastOwed = 0;
const owedNow = () => { const b = (S && S.bank) || {}; return ((b.loan && b.loan.owe) || 0) + ((b.gran && b.gran.owe) || 0); };
function onCash(n) {
  const t = town(); if (!t || !(n > 0) || (G.SHOW && G.SHOW.on)) return;
  paidSnap = Object.assign({}, S.paidFor || {});   // (a sale's money comes in before the house is off the books)
  waiting.push({ n, before: lastOwed });            // (what was owed before anything happened: Grandma writes hers down first)
}
function settle() {
  const t = S && S.town; if (!t || !waiting.length) { if (S) lastOwed = owedNow(); return; }
  const now = owedNow(); lastOwed = now;
  for (const w of waiting) { const lent = Math.min(w.n, Math.max(0, now - w.before)); t.made = Math.round(((t.made || 0) + w.n - lent) * 100) / 100; }
  waiting = [];
}
function onDid(k, i) {
  const t = town(); if (!t || (k !== 'sold_house' && k !== 'sold_shop' && k !== 'sold_building') || !i || !(i.price > 0)) return; settle();
  const cost = i.cost != null ? i.cost : paidSnap[i.house] != null ? paidSnap[i.house] : (MK.basePrice ? MK.basePrice(i.house) : i.price);
  t.made = Math.max(0, (t.made || 0) - i.price + Math.max(0, i.price - (cost || 0)));   // a sale: only what you made on it
}
// anyone else with money in that isn't made (a gift from a story, a refund): notIncome(amount)
export function notIncome(n) { settle(); if (S && S.town && n > 0) S.town.made = Math.max(0, (S.town.made || 0) - n); }

// ---------------------------------------------------------------- letters
function send(id, o, kind, k) {
  const t = town(); if (o.replies && o.replies.length) t.open[id] = { kind, day: S.day, k };
  letters.on(id, what => answered(id, what));
  letters.send(id, { from: FROM, say: o.say.filter(Boolean), replies: o.replies || [], days: o.days });
}
// a note with nothing to answer (a thank you, what the bill came to): through the calm rule like everything else
function note(id, say, must) { if (letters.ask(id, { must: !!must })) { letters.send(id, { from: FROM, say: say.filter(Boolean) }); return true; } return false; }
function answered(id, what) {
  const t = town(); const o = t.open[id]; if (!o || t.did[id]) return; t.did[id] = 1; delete t.open[id];
  let say = null;
  if (o.kind === 'bill') say = billAnswered(what);
  else if (o.kind === 'gift') say = giftAnswered(o.k, what);
  G.save(); G.emit('change');
  if (what === 'none' && say && say.length) note(id + '_after', say, true);   // nobody answered: still told what happened
  return say && say.length ? say : undefined;                                // (said as the answer's own reply)
}

// ---------------------------------------------------------------- Tax Day
function taxMorning(d) {
  const t = town(), X = T.tax; settle();
  // the year's sums, on the letter's day (a year a save skipped over owes nothing: it wasn't watched)
  const y = yearOf(d);
  if (d >= letterDay(y) && (t.ly || 0) < y) {
    const amt = dueDay(y) >= (t.start || 1) + X.first_after_days && (t.ly || 0) === y - 1 ? owedOn(t.made || 0) : 0;
    t.ly = y; t.made = 0;
    if (amt > 0) t.tax = { y, amt, note: 0, bill: 0 };
  }
  if (owesGran()) return;                                                     // while you owe Grandma it all waits
  // the weekly parts (any year's: a new year never drops an old one)
  for (const p of t.parts.slice().sort((a, b) => a.day - b.day)) {
    if (p.day > d) continue;
    if (S.cash >= p.amt) { G.addCash(-p.amt); G.CREDIT.mine('tax_part'); t.parts = t.parts.filter(q => q !== p); } else { p.day = d + X.part_every; if (!p.told) { p.told = 1; note('tax_part_' + p.y + '_' + d, [pickW('tax_part', d)]); } }   // can't cover it: next week, no fee
  }
  if (t.tax && t.tax.bill === 2 && !t.tax.paid && !t.parts.some(p => p.y === t.tax.y)) t.tax.paid = d;
  const x = t.tax; if (!x || x.paid) return;
  // a week ahead: how much (it waits its turn; once it's the day itself the bill says so instead)
  const ahead = 'tax_ahead_' + x.y;
  if (!x.note && d < dueDay(x.y)) { if (letters.ask(ahead, { isNew: !t.did.taxNoteEver, days: 1 })) { x.note = 1; t.did.taxNoteEver = 1; send(ahead, { say: [fill(pickW('tax_ahead', x.y), { amount: money(x.amt) })] }, 'note'); } }
  else if (!x.note) { letters.drop(ahead); x.note = 2; }
  // the day: the bill, with its two buttons (it can't wait)
  if (!x.bill && d >= dueDay(x.y)) {
    const id = 'tax_day_' + x.y;
    if (letters.ask(id, { must: true, isNew: !t.did.taxBillEver, days: X.answer_days })) {
      x.bill = 1; x.sent = d; t.did.taxBillEver = 1;
      send(id, { say: [fill(pickW('tax_day', x.y), { amount: money(x.amt) })], days: X.answer_days,
        replies: [{ label: T.buttons.tax_pay, do: 'pay', shows: x.amt }, { label: T.buttons.tax_creative, do: 'creative' }] }, 'bill');
    }
  }
}
function billAnswered(what) {
  const t = town(), x = t.tax, X = T.tax; if (!x || x.paid) return null;
  x.pick = what === 'creative' ? 'creative' : 'pay'; x.bill = 2;
  let amt = x.amt, say = null;
  if (x.pick === 'creative') {
    const lucky = hash(S.seed || 1, x.y * 977 + 13) < X.creative.chance_half_off;
    x.outcome = lucky ? 'half' : 'caught'; if (!lucky) G.CREDIT.mine('tax_caught');      // (Fern)
    amt = Math.round(lucky ? x.amt * X.creative.half_off : x.amt * (1 + X.creative.caught_adds));
    say = pickW(lucky ? 'tax_creative_win' : 'tax_creative_lose', x.y);
  }
  x.owe = amt;
  const lines = say ? [fill(say, { amount: money(amt) })] : [];
  if (S.cash >= amt) { G.addCash(-amt); if (x.outcome !== 'caught') G.CREDIT.mine('tax_paid'); x.paid = S.day; if (!say) lines.push(pickW('tax_paid', x.y)); }
  else {
    const n = X.parts, part = Math.floor(amt / n), last = amt - part * (n - 1);
    const ps = Array.from({ length: n }, (_, i) => ({ y: x.y, day: S.day + i * X.part_every, amt: i === n - 1 ? last : part }));
    lines.push(fill(pickW('tax_split', x.y), { part: money(part) }));
    if (S.cash >= ps[0].amt) { G.addCash(-ps[0].amt); ps.shift(); } else ps[0].day = S.day + X.part_every;   // the first part today if it's there
    t.parts.push(...ps);
  }
  return lines.filter(Boolean);
}

// ---------------------------------------------------------------- the gifts
export const giftList = () => (T ? T.gifts.list : []);
export const giftPaid = k => !!(S && S.town && S.town.gifts[k]);
function giftMorning(d) {
  const t = town(), Gf = T.gifts;
  // Town Hall's grumble, about two weeks after the thanks (waits its turn)
  for (const g of t.gripe.slice()) if (g.day <= d && note('gift_gripe_' + g.k, [pickW('gift_' + g.k + '_gripe', 3)])) t.gripe = t.gripe.filter(q => q !== g);
  if (LV.level() < Gf.opens_level || owesGran()) return;                     // (owing Grandma: nothing big)
  if (t.ask && t.open[t.ask.id]) return;                                      // still waiting for an answer
  const g = Gf.list.find(q => !t.gifts[q.k]); if (!g) return;
  if (d < (t.next || 0) || S.cash < g.price) return;                         // four weeks apart; and only when you could
  const id = 'gift_' + g.k + '_' + (t.ask && t.ask.k === g.k && t.ask.wait ? t.ask.day : d);
  if (!letters.ask(id, { isNew: !t.did.giftEver, days: 10 })) { t.ask = { k: g.k, day: t.ask && t.ask.wait && t.ask.k === g.k ? t.ask.day : d, id, wait: 1 }; return; }
  t.did.giftEver = 1; t.ask = { k: g.k, day: d, id }; t.next = d + Gf.days_apart;
  if (g.broken_from_letter && !t.broke[g.k]) t.broke[g.k] = d;             // the letter is the news: from this morning it's broken
  send(id, { say: [fill(pickW('gift_' + g.k + ((t.asked = t.asked || {})[g.k] ? '_ask_again' : '_ask'), 1), { price: money(g.price) })], days: 10,
    replies: [{ label: T.buttons.gift_yes, do: 'yes', shows: g.price }, { label: T.buttons.gift_no, do: 'no' }] }, 'gift', g.k); t.asked[g.k] = 1;
}
function giftAnswered(k, what) {
  const t = town(), g = giftList().find(q => q.k === k); if (!g || t.gifts[k]) return null;
  t.ask = null;
  if (what !== 'yes') return null;                                            // "Not now", or no answer: asked again four weeks on
  if (S.cash < g.price) { t.next = S.day + 7; return pickW('gift_short', S.day); }                  // (spent it since the letter: nothing taken, asked again in a week)
  G.addCash(-g.price); t.gifts[k] = S.day; delete t.broke[k];
  t.front.push({ k, day: S.day + 1 }); t.gripe.push({ k, day: S.day + T.gifts.gripe_after });
  if (giftList().every(q => t.gifts[q.k])) MS.hit('all_gifts');
  return [pickW('gift_' + k + '_thanks', 2)];
}
// the paper: our front page goes on top when there's no milestone that morning (G.MILES.front, wrapped)
function myFront() {
  const t = S && S.town; if (!t) return null;
  if (t.frontNow && t.frontNow.day === S.day) return t.frontNow.p;
  t.front = t.front.filter(f => f.day >= S.day - 3);                          // (news goes stale: a missed one isn't a front page weeks later)
  const i = t.front.findIndex(f => f.day <= S.day); if (i < 0) return null;
  const f = t.front.splice(i, 1)[0], P = pickW('gift_' + f.k + '_paper', 4) || {};
  const n = youName(), p = { head: fill(P.head, { name: n || 'THE LANDLORD' }), story: fill(P.story, { name: n || 'the landlord' }).replace(/^the landlord/, 'The landlord'), lot: null };
  t.frontNow = { day: S.day, p }; return p;
}

// Mabel's sheet (data/town.json art.pieces: { k, st: after|broken, part, season (or all), lit, x, y, w, h, fps, f: [[sx, sy], ...] })
function piecesFor(hood, season, lit) {
  const t = S && S.town; if (!t || !T) return [];
  const out = [];
  for (const g of giftList()) {
    if (g.hood !== hood) continue;
    const st = t.gifts[g.k] ? 'after' : t.broke[g.k] ? 'broken' : null; if (!st) continue;
    for (const q of (T.art && T.art.pieces) || []) {
      if (q.k !== g.k || q.st !== st || !!q.lit !== !!lit) continue;
      if (q.season !== 'all' && q.season !== season) continue;
      out.push({ g, q });
    }
  }
  return out;
}
const frameOf = q => (q.f.length < 2 || !q.fps ? 0 : Math.floor(performance.now() / 1000 * q.fps) % q.f.length);
function put(ctx, img, q) { const [sx, sy] = q.f[frameOf(q)]; ctx.drawImage(img, sx, sy, q.w, q.h, q.x, q.y, q.w, q.h); }
function drawTown(ctx) {
  if (!S || !S.town || !T || !ART) return;
  const hood = HD.current(), season = (D.map && D.map.season) || G.seasonNow();
  const c = giftList().find(g => g.k === 'clock'), clock = c && c.hood === hood && S.town.gifts.clock;
  if (clock) { ctx.fillStyle = c.face; for (const [x, y] of c.cover || []) ctx.fillRect(x, y, 1, 1); }   // the map's own stuck hands, painted out
  for (const { q } of piecesFor(hood, season, false)) put(ctx, q.k === 'clock' && CLOCK ? CLOCK : ART, q);
  if (clock) hands(ctx, c.hands[0], c.hands[1], c.ink);
}
function drawLit(ctx, night) {
  if (!S || !S.town || !T || !ART || !night) return;
  const hood = HD.current(), season = (D.map && D.map.season) || G.seasonNow();
  const L = piecesFor(hood, season, true); if (!L.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
  for (const { q } of L) put(ctx, ART, q);
  ctx.restore();
}
// the clock face: Mabel's rim, with the hands she drew taken off (in a copy made at load; her sheet stays as it is), so the real
// ones can show the time of day. Her face is see-through (the map's own face shows), her hands are the light pixels in the middle.
let CLOCK = null;
function clockCopy() {
  const c = giftList().find(g => g.k === 'clock'); if (!c) return;
  const cv = document.createElement('canvas'); cv.width = ART.width; cv.height = ART.height;
  const x = cv.getContext('2d'); x.drawImage(ART, 0, 0);
  for (const q of T.art.pieces) {
    if (q.part !== 'clock_after') continue;
    const cx = c.hands[0] - q.x, cy = c.hands[1] - q.y;
    for (const [sx, sy] of q.f) {
      const d = x.getImageData(sx, sy, q.w, q.h), P = d.data;
      for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) {
        if (Math.hypot(i - cx, j - cy) > 7.5) continue;
        const k = (j * q.w + i) * 4; if (P[k + 3] && P[k] + P[k + 1] + P[k + 2] > 520) P[k + 3] = 0;
      }
      x.putImageData(d, sx, sy);
    }
  }
  CLOCK = cv;
}
// the clock tower's hands at the time of day (the map's own ink)
function hands(ctx, cx, cy, ink) {
  const h = G.hour() % 12, m = (G.hour() % 1) * 60;
  const line = (ang, len) => { for (let i = 1; i <= len; i++) ctx.fillRect(Math.round(cx + Math.sin(ang) * i), Math.round(cy - Math.cos(ang) * i), 1, 1); };
  ctx.fillStyle = ink || '#342438'; line((h + m / 60) / 12 * Math.PI * 2, 4); line(m / 60 * Math.PI * 2, 6);
  ctx.fillStyle = '#be2c34'; ctx.fillRect(cx, cy, 1, 1);
}
// the first time you're on that map after paying: the camera goes there for a few seconds, a tap skips it
let moment = null;
function busy() { const ui = UIo || window.__ui; return !ui || ui.screen !== 'map' || ui.quiet || ui.sleeping || ui.inShift || document.hidden || window.__freeze || document.body.classList.contains('dp-on') || !(document.getElementById('overlay') || { classList: { contains: () => true } }).classList.contains('hidden'); }
function lookCheck() {
  const t = S && S.town; if (!t || !T || moment || !MAPo || busy()) return;
  const hood = HD.current(), g = giftList().find(q => q.hood === hood && t.gifts[q.k] && !t.seen[q.k]); if (!g) return;
  t.seen[g.k] = 1; G.save(); playMoment(g);
}
export function playMoment(g) {
  const v = MAPo.v, M = T.gifts.moment, from = { x: v.cx, y: v.cy, z: v.z }, [bx, by, bw, bh] = g.box;
  const cover = document.createElement('div'); cover.id = 'townLook';
  cover.style.cssText = 'position:fixed;inset:0;z-index:9000;background:transparent;touch-action:none';
  document.body.appendChild(cover);
  const T0 = performance.now();
  moment = { g, cover, T0, end: () => { if (!moment) return; clearTimeout(moment.tm); moment = null; cover.remove(); v.flyTo(from.x, from.y, from.z, M.fly_ms); } };
  cover.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); if (moment) moment.end(); });
  v.flyTo(bx + bw / 2, by + bh / 2, Math.max(from.z, M.zoom), M.fly_ms);
  moment.tm = setTimeout(() => moment && moment.end(), M.fly_ms + M.hold_ms);
  return moment;
}
export const momentNow = () => moment;
// ---------------------------------------------------------------- the morning, and starting up
function morning(d) {
  if (!S || !T || (G.SHOW && G.SHOW.on)) return;
  town(); d = S.day;
  // a letter whose answer got lost (closed with it waiting, before 12-24): the same as no answer, so the tax gets settled and the gifts go on
  for (const id in S.town.open) if (!letters.isOut(id)) { try { answered(id, 'none'); } catch (e) { console.warn('town letter', e); } delete S.town.open[id]; }
  try { taxMorning(d); } catch (e) { console.warn('town tax', e); }
  try { giftMorning(d); } catch (e) { console.warn('town gifts', e); }
}
export const data = () => T;
export const state = () => { settle(); return town(); };
export const _test = { morning, answered, myFront, piecesFor, settle, letterDay: y => letterDay(y), dueDay: y => dueDay(y) };

export async function init(base = '') {
  T = await fetch(base + 'data/town.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!T) return;
  if (G.TEXTERS) G.TEXTERS[FROM] = T.from || 'Town Hall';
  if (T.art && T.art.image && (T.art.pieces || []).length) {
    const im = new Image(); im.onload = () => { ART = im; try { clockCopy(); } catch (e) { CLOCK = null; } }; im.src = base + T.art.image;
  }
  if (init.hooked) return; init.hooked = true;
  G.onReset.push(() => { waiting = []; if (S) { town(); lastOwed = owedNow(); } });
  G.on((w, a) => { if (w === 'cash') onCash(a); else settle(); });
  letters.onAny(id => (S && S.town && S.town.open && S.town.open[id] ? what => answered(id, what) : null));      // answered after closing the game: still counts
  G.mornings.push(d => morning(d));
  const d0 = G.MILES.did; G.MILES.did = (k, i) => { try { d0 && d0(k, i); } finally { onDid(k, i); } };
  const f0 = G.MILES.front; G.MILES.front = () => (f0 && f0()) || myFront();
  setInterval(lookCheck, 800);
}
// the map (main.js, after every other map hook, so the town's pieces go on whichever map it is)
export function install(MapView) {
  const M = MapView.prototype; if (M.__town) return; M.__town = true;
  const ds = M.drawShelter, bl = M.bulbs;
  M.drawShelter = function (ctx) { const r = ds.call(this, ctx); MAPo = this; UIo = this.ui || UIo; try { drawTown(ctx); } catch (e) { /* never stops the map */ } return r; };
  M.bulbs = function (ctx, night) { const r = bl.call(this, ctx, night); try { drawLit(ctx, night); } catch (e) { /* never stops the map */ } return r; };
}
