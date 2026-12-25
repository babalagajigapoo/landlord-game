// The bank and Grandma (Fern, 2026-12-24; notes/money/MONEY_AND_GOALS_PLAN.md). Always together. Numbers, texts and lines said out loud: data/money.json (Marlowe's, Juniper's).
// From Level 10 the bank texts with an amount already picked (up to 3 weeks of your rent). Borrow it, and ten payments go out by themselves on Mondays.
// Short on a Monday? It takes it the minute you have it, all that day. Still short the next morning: one more week. Short a second time running, and Grandma
// covers it (you can put a house up for sale instead, for two more weeks): a quarter of the rent goes to her till she's paid back, and nothing big gets bought.
// Your cash never goes under zero, and nobody ever takes a house.
//   S.bank = { loan: { amt, owe, pay, next: day of the next payment, due: the Monday it's waiting on today, run: misses in a row, bad: misses in all, sold: the house you put up, day } | null,
//              gran: { owe, day } | null, broke: day Grandma asked | null, k: how much of an ordinary loan the last one was (your score, js/credit.js), last: 'clean' | 'missed' | null, offer: day of the next offer, n: loans had, said: times asked }
import { S } from './game.js';
import * as G from './game.js';
import * as LV from './levels.js';
import * as MS from './milestones.js';
import * as SELL from './fix/sell.js';
import * as OWN from './biz/own.js';
import * as CR from './commerce.js';
import * as FX from './fix/fixup.js';
import * as ME from './me.js';
import * as letters from './letters.js';
import { momentWant, M as moments } from './fix/opening.js';
import { hash, weekdayOf } from './clock.js';
import { W } from './words.js';

let N = null, T = {}, V = {}, UI1 = null, busy = false;
export const AT = [who => (who === 'bank' && S.bank && S.bank.look && S.bank.look.day === S.day && G.owned(S.bank.look.house) ? S.bank.look.house : null)];      // the house somebody's at today (the phone's "Go to house")
export const numbers = () => N;
export const words = () => T;
const pick = l => l[Math.floor(Math.random() * l.length)];
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const st = () => S.bank || (S.bank = { loan: null, gran: null, broke: null, last: null, offer: 0, n: 0, said: 0 });
export const mondayFrom = d => d + (8 - (((d - 1) % 7) + 1)) % 7;                        // this day if it's a Monday, else the next one (day 1 is a Monday)

// ---------------------------------------------------------------- the words
export const away = () => !!(S && S.home && S.home.id && S.home.id !== 'basement');      // in a place of your own (js/homes.js): Grandma pays all the same, but nobody goes downstairs
const fill = (s, v) => String((away() && N && N.away && N.away[s]) || s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m));
const up1 = s => s.replace(/(^|[.!?] )the landlord/g, '$1The landlord');
export function say(id, v, which) {
  v = Object.assign({ name: (S.me && S.me.made && S.me.look && S.me.look.name !== 'You' && S.me.look.name) || 'the landlord' }, v);
  const L = T[id] || [], x = L.length ? L[which != null ? which % L.length : Math.floor(hash(S.seed || 1, S.day * 7 + id.length) * L.length)] : ''; if (!x) return [];
  return x.head ? { head: fill(x.head, v).toUpperCase(), sub: up1(fill(x.sub, v)) } : [].concat(x).map(s => up1(fill(s, v)));
}
const text = (from, id, v, which, at) => { const b = say(id, v, which); if (b.length) G.dynText(from, 'money', b, [], at || 'morning'); };
const paper = (id, v) => { const h = say(id, v); if (h.head) (S.lgHeads = S.lgHeads || []).unshift({ day: S.day, head: h.head, sub: h.sub, bank: true }); };      // (the paper's own queue: this morning's news)

// ---------------------------------------------------------------- what you could borrow
export const rentWeek = () => OWN.rentWeek() + G.ROW.ids().reduce((a, id) => a + CR.now(id), 0);
const deal = () => G.CREDIT.lend() || { k: 1, most: N.loan.most, added: N.loan.added_on_top };      // your score with him (js/credit.js); without it, the plain loan
export function amount() {
  const L = N.loan, K = deal(), n = Math.min(K.most, rentWeek() * L.weeks_of_rent * K.k), a = Math.floor(n / L.round_to) * L.round_to;
  return a >= L.least ? a : 0;
}
const added = () => deal().added;
const terms = amt => { const total = Math.round(amt * (1 + added())); return { amount: money(amt), total: money(total), pay: money(Math.ceil(total / N.loan.payments)), n: N.loan.payments }; };
const LEFT = l => ({ pay: money(Math.min(l.pay, l.owe)), left: money(l.owe) });

function offer() {
  const b = st(), a = N.loan.on !== false && LV.level() >= N.loan.opens_level && !b.loan && !b.gran && S.day >= b.offer ? amount() : 0;
  if (!a || !letters.ask('loan', { isNew: !b.said, days: N.loan.answer_days })) return;
  const v = terms(a), by = deal().k / (b.k || 1), id = !b.said ? 'bank_offer' : b.last === 'clean' && by > 1.02 ? 'bank_offer_bigger' : b.last && by < .98 ? 'bank_offer_smaller' : 'bank_offer_again'; b.said++;
 
  letters.send('loan', { from: 'bank', say: say(id, v, id === 'bank_offer_again' ? (b.nos > 1 || b.last ? 1 : 0) : id === 'bank_offer_smaller' ? (by < .6 ? 0 : 1) : null).concat(G.CREDIT.line() || []), days: N.loan.answer_days, replies: [
    { label: W.bankYes, then: say('bank_yes', v), do: 'yes:' + a + ':' + added(), effects: { cash: a } }, { label: W.bankNo, then: say('bank_no', v), do: 'no' }] });
}
letters.on('loan', what => {
  const b = st(), amt = +String(what).split(':')[1] || 0, on = String(what).split(':')[2]; if (!amt || b.loan) { b.nos = (b.nos || 0) + 1; b.offer = S.day + (b.nos > 1 ? N.loan.after_second_not_now_days : N.loan.after_not_now_days); return; }      // ("it's been two weeks" the first time; after that he only says it's the same deal)
  const owe = Math.round(amt * (1 + (on == null ? N.loan.added_on_top : +on))); b.n++; b.k = deal().k; delete b.size;
  b.loan = { amt, owe, pay: Math.ceil(owe / N.loan.payments), next: mondayFrom(S.day + N.loan.every_days), due: null, run: 0, bad: 0, sold: null, day: S.day };
  if (b.n === 1) { const L = S.owned.filter(id => FX.isHouse(id)), id = L.sort((x, y) => FX.valueOf(y) - FX.valueOf(x))[0]; if (id) b.look = { house: id, day: S.day + 1, i: 0 }; }      // tomorrow he comes to see what he's lending on
});

// ---------------------------------------------------------------- Mondays
function take(news) {
  const b = st(), l = b.loan, p = Math.min(l.pay, l.owe); if (S.cash < p) return false;
  busy = true; G.addCash(-p); busy = false; l.owe = Math.round((l.owe - p) * 100) / 100; l.run = 0; l.due = null; l.sold = null; l.next = mondayFrom(S.day + N.loan.every_days); G.CREDIT.mine('loan_paid');
  const line = l.owe > 0 ? W.bankTook(money(p), money(l.owe)) : W.bankTookLast(money(p));
  if (news) news.push({ t: 'rent', text: line }); else if (UI1) UI1.toast(line, '', 'coin');
  if (!l.half && l.owe > 0 && l.owe <= l.pay * N.loan.payments / 2) { l.half = true; text('bank', 'loan_halfway', { left: money(l.owe) }, null, 'midday'); }
  if (l.owe <= 0) {
    const clean = !l.bad, L = N.loan; b.loan = null; if (clean) G.CREDIT.mine('loan_done_clean'); b.last = clean ? 'clean' : 'missed'; b.offer = S.day + L.next_offer_after_days;
    text('bank', 'bank_paid_off', {}, clean ? null : 0); if (clean) MS.hit('loan_paid');                   // (the front page says "on time", so only a loan that was)
  }
  return true;
}
function missed(news) {
  const b = st(), l = b.loan; if (l.run && l.sold == null && Object.values((S.letters || {}).out || {}).some(x => !x.fun)) return;      // Grandma waits till the other letter is answered (an invitation doesn't count); it tries your cash again tomorrow
  l.due = null; l.run++; l.bad++; G.CREDIT.mine('loan_missed');
  if (l.run === 1) { l.next = mondayFrom(S.day); text('bank', 'bank_missed', LEFT(l)); paper('paper_missed', LEFT(l)); news.push({ t: 'bad', text: W.bankMissed(money(Math.min(l.pay, l.owe))) }); return; }
  if (l.sold != null) return cover(true);                                               // you had your two weeks
  l.next = null; b.broke = S.day; letters.ask('gran', { must: true, days: N.grandma.answer_days });
  const L = houses(); letters.send('gran', { from: 'grandma', say: say('gran_choice', LEFT(l)), days: N.grandma.answer_days, replies: [{ label: W.granYes, then: say('gran_let', LEFT(l)), do: 'let' }]
    .concat(L.map(id => ({ label: W.granSell(G.lot(id).address), then: say('gran_sell', Object.assign({ address: G.lot(id).address }, LEFT(l))), do: 'sell:' + id }))) });
}
// the houses you could put up right now, the ones worth most first (one that's up already counts too)
const houses = () => S.owned.filter(id => SELL.selling(id) || SELL.canSell(id).ok).sort((a, b) => FX.valueOf(b) - FX.valueOf(a)).slice(0, N.grandma.houses_offered);
letters.on('gran', what => {
  const b = st(), l = b.loan, id = String(what).split(':')[1]; if (!l || b.broke == null) return; b.broke = null;
  if (id && G.owned(id)) {
    if (!SELL.selling(id)) { const e = S.energy, d = S.debt; S.energy = 99; const r = SELL.putUp(id); S.energy = e; S.debt = d; if (!r.ok) { cover(); return say('gran_let', LEFT(l)); } }      // (she drives you to the bank: no energy for it)
    l.sold = id; l.next = mondayFrom(S.day + N.grandma.sell_gives_days); return;
  }
  cover(what === 'none');
});
function cover(byHerself) {
  const b = st(), l = b.loan, p = Math.min(l.pay, l.owe), top = Math.max(0, Math.round(N.grandma.leaves_you - S.cash)); b.broke = null;
  l.owe = Math.round((l.owe - p) * 100) / 100; l.run = 0; l.due = null; l.sold = null; l.next = mondayFrom(S.day + N.grandma.loan_waits_days);
  b.gran = { owe: Math.round(((b.gran ? b.gran.owe : 0) + p + top) * 100) / 100, day: S.day }; b.falls = (b.falls || 0) + 1; G.CREDIT.mine('gran_covered');
  if (l.owe <= 0) { b.loan = null; b.last = 'missed'; }
  if (top) { busy = true; G.addCash(top); busy = false; }
  if (byHerself) text('grandma', 'gran_covered', { left: money(b.gran.owe) });
  paper('paper_gran', { left: money(b.gran.owe) });
  const m = moments(), G1 = V.grandma_covers, ab = (S.seed + b.falls) % 2 ? 'a' : 'b';
  if (away()) return; if (m) { delete m.seen.going_broke; m.q = m.q.filter(x => x.k !== 'going_broke'); } momentWant('going_broke', { lines: b.falls > 1 ? [G1.second_time].concat(G1[ab].slice(1)) : G1[ab] });      // Mabel's scene: down her stairs, clean sheets on the bed
}

// ---------------------------------------------------------------- Grandma's quarter: out of every rent you collect (game.js collectAll, collectAt), before it's in your wallet
export function herShare(sum) {
  const b = S.bank, g = b && b.gran; if (!g || !(sum > 0)) return 0;
  if (!g.took) { g.took = S.day; text('grandma', 'grandma_owed', {}, 4, 'evening'); }      // ("a share of your rent came to me today")
  const c = Math.min(Math.ceil(g.owe), Math.round(sum * N.grandma.of_rent));      // whole dollars
  g.owe = Math.max(0, Math.round((g.owe - c) * 100) / 100);
  const told = g.owe > 0 ? W.granTook(G.fmtMoney(c), money(g.owe)) : W.granTookLast(G.fmtMoney(c));
  if (S._night) S.news.push({ t: 'rent', text: told }); else if (UI1) UI1.toast(told, '', 'heart');      // (collected overnight by Estelle: it's in the paper)
  if (g.owe <= 0) { b.gran = null; G.CREDIT.mine('gran_square'); b.offer = Math.max(b.offer, S.day + N.loan.next_offer_after_days); text('grandma', 'gran_paid', {}); S.msgs.queue[S.msgs.queue.length - 1].day = S.day + 1; b.square = S.day + 1; MS.hit('grandma_paid'); if (UI1) UI1.peek('grandma', pick(V.grandma_paid_back)); }
  return c;
}
export const grounded = () => !!(S && S.bank && S.bank.gran);
// under net worth, in the level list
export function owedLines() {
  const b = S.bank || {}, out = [], l = b.loan;
  if (l) out.push(W.oweBank(money(l.owe), money(Math.min(l.pay, l.owe)))); if (b.gran) out.push(W.oweGran(money(b.gran.owe))); return out;
}

// ---------------------------------------------------------------- every morning (game.js mornings), before the day's texts go out
function morning(d, news) {
  const b = st(), l = b.loan; if (S.lgHeads) S.lgHeads = S.lgHeads.filter(h => !h.bank || h.day >= d - 1);      // (old news if you never opened the paper)
  if (l && l.sold != null && !G.owned(l.sold)) l.sold = 'gone';                          // sold it: she still doesn't have to ask twice
  else if (l && l.sold != null && l.sold !== 'gone' && !SELL.selling(l.sold)) l.next = Math.min(l.next, mondayFrom(d));      // you took it off the market
  if (l && l.due != null && d > l.due) { if (!take(news)) missed(news); }
  else if (l && l.next != null && d >= l.next) { if (!take(news)) { l.due = d; news.push({ t: 'bad', text: W.bankDue(money(Math.min(l.pay, l.owe))) }); } }
  const k = b.loan; if (k && k.next === d + 7 && !k.run && S.cash + G.rentReady() < Math.min(k.pay, k.owe)) paper('paper_short', LEFT(k));      // a week ahead
  if (b.gran && d - (b.gran.last || b.gran.day) >= N.grandma.texts_every_days) { b.gran.last = d; const R = [0, 2, 3, 5, 1]; text('grandma', 'grandma_owed', {}, R[(b.txt = (b.txt || 0) + 1) % R.length], 'midday'); }
  if (b.square != null && d >= b.square) { b.square = null; if (b.falls > 1) paper('paper_out_again', {}); }      // (the first time has its own front page: milestones.js)
  if (b.look && b.look.day === d) text('bank', 'loan_look', {}, 0); else if (b.look && d > b.look.day) b.look = null;
  offer();
}
// ---------------------------------------------------------------- somebody at the house for the day: they stand inside the front door, say their lines in order, and go. Milton (the bank), Estelle (js/manager.js)
// GUESTS: f(lotId) gives { who: a name in FACES, i: the line they're on, lines, said(i), pace, out: true to stand on the step outside } or null. Tap them for the next line. They can't be picked up.
export const GUESTS = [];
GUESTS.push(id => { const k = (S.bank || {}).look; if (!k || k.house !== id || k.day !== S.day) return null; const tall = ['victorian', 'colonial', 'capecod', 'rowhouse', 'apartment', 'splitlevel', 'duplex'].includes((G.lot(id) || {}).type);
  return { who: 'bank', i: k.i, lines: V.bank_man_visit.filter(l => tall || !/upstairs/.test(l)), said: i => { k.i = i; if (i >= 99) S.bank.look = null; } }; });
function doorSpot(H) { const f = H.plan.front[0], [x, y] = H.clampIn(f.x + 13, H.bottom - 9); return Math.abs(x - f.x) > 5 ? [x, y] : H.clampIn(f.x - 13, H.bottom - 9); }
function gstep(H, p, dt) {
  p.actT += dt; if (p.bubble) { p.bubble.secs -= dt; if (p.bubble.secs <= 0) { p.bubble = null; p.wait = p.g.pace || 1.4; } }
  if (p.path.length) { const [tx, ty] = p.path[0], dx = tx - p.x, dy = ty - p.y, r = Math.hypot(dx, dy), s = p.speed * dt; if (r <= s) { p.x = tx; p.y = ty; p.path.shift(); } else { p.x += dx / r * s; p.y += dy / r * s; } p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; if (!p.path.length) { p.dir = 'down'; if (p.off) p.gone = true; } return; }
  if (p.bubble || (p.wait -= dt) > 0) return;
  if (p.i < p.g.lines.length) { const s = p.g.lines[p.i++]; p.bubble = { text: s, secs: Math.min(6, 2 + s.length * .055) }; p.actT = 0; p.g.said(p.i); return; }
  p.off = true; p.g.said(99); const f = H.plan.front[0]; p.path = p.g.out ? [[p.x, H.bottom + 26], [p.x - 70, H.bottom + 26]] : [[f.x, H.bottom - 6], [f.x, H.bottom + 26]];
}
export function wrapHouse(H) {
  if (!H || H._guests) return; H._guests = true; const open = H.open, update = H.update, draw = H.drawPerson, lift = H.lift, tap = H.tap;
  H.open = function (id) {
    const r = open.apply(this, arguments);
    try { if (!this.home && ME.ready() && this.plan && this.plan.front && this.plan.front[0]) for (const f of GUESTS) { const g = f(id); if (!g) continue; const [x, y] = g.out ? [this.plan.front[0].x, this.bottom + 15] : doorSpot(this), p = this.makePerson('guest_' + g.who, x, y); Object.assign(p, { g, i: g.i || 0, wait: 1.2, speed: 24 }); this.people.push(p); } } catch (e) { console.error('guest', e); }
    return r;
  };
  H.update = function (dt) {
    const L = this.people.filter(p => p.g); if (!L.length) return update.apply(this, arguments); this.people = this.people.filter(p => !p.g);
    try { return update.apply(this, arguments); } finally { if (!this.home) for (const p of L) { gstep(this, p, dt); if (!p.gone) this.people.push(p); } }
  };
  H.drawPerson = function (ctx, p) {
    if (!p || !p.g) return draw.apply(this, arguments);
    const look = ME.fixLook(G.FACES[p.g.who]), [fi, flip] = ME.meFrame(p.path.length ? 'walk_' + p.dir : p.bubble ? 'talk' : 'idle', p.actT); ctx.fillStyle = 'rgba(43,35,64,.3)'; ctx.beginPath(); ctx.ellipse(Math.round(p.x), Math.round(p.y) + .5, 6, 2.2, 0, 0, 7); ctx.fill();
    ME.drawMeFrame(ctx, ME.bake(look, false), fi, flip, p.x, p.y); p.hit = [p.x - 7, p.y - 16, p.x + 7, p.y + 1];
  };
  H.lift = function (p) { if (p && p.g) { this.held = null; return; } return lift.apply(this, arguments); };
  H.tap = function (x, y) { const p = !this.home && !this.decorating() && this.hitTenant(x, y); if (p && p.g) { p.bubble = null; p.wait = 0; return; } return tap.apply(this, arguments); };
}
export async function init(UI, base = '') {
  const J = f => fetch(base + f).then(r => (r.ok ? r.json() : null)).catch(() => null);
  N = await J('data/money.json'); if (!N || init.on) return; init.on = true; T = N.words; V = N.said;
  letters.RULE.apart = N.calm_rule.days_between_brand_new_things; for (const id in N.people) { G.TEXTERS[id] = N.people[id].name; G.FACES[id] = N.people[id].look; }
  G.MONEY.at = who => { for (const f of AT) { const h = f(who); if (h) return h; } return null; };
  G.mornings.push(morning); G.MONEY.share = herShare; G.MONEY.stop = () => (grounded() && S.owned.some(id => (G.lot(id) || {}).kind !== 'shop') ? W.granFirst : '');      // (no house left at all: you can buy, or she'd never be paid and you'd never be let go. Patty, Rook)
  MS.OWED.loan = () => ((S.bank || {}).loan || {}).owe || 0; MS.OWED.grandma = () => ((S.bank || {}).gran || {}).owe || 0; MS.EXTRA.owed = owedLines;
  G.on(w => { if (w === 'cash' && !busy && !G.SHOW.on && S && S.bank && S.bank.loan && S.bank.loan.due === S.day) take(null); });      // short this morning: the minute you have it
  if (UI) { const P = UI.prototype, at = P.attach; P.attach = function () {
    UI1 = this; const r = at.apply(this, arguments), h = this.house; wrapHouse(h);
    if (h && h.holler && !h._bankDoor) { h._bankDoor = true; const old = h.holler; h.holler = t => old.call(h, t || (grounded() && Math.random() < .7 ? pick(V.grandma_basement_door) : '')); }      // what she calls down the stairs while you owe her
    return r; }; }
}
