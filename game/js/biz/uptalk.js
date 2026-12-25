// What people at the diner say about what you've bought for it, the menu board, and nights (lines: Juniper, 2026-12-23, in diner_lines.txt). Who, when, and how often.
// It only listens to the room (sim.js tells it things) and never changes the money. With nothing bought there isn't one, and the diner is as it was.
// Kept in the save as S.biz.diner.talk, and only once somebody has said something: told = the ones that play once, seen / hal = what's been noticed, ask = who wanted a dish that isn't up, hung = the last new board.
// Hannah, Alexis, Pablo, Phil and the Baileys never say any of it: customers are only ever people from around town, and nobody real works here. may() is the last word on that.
import { dice } from './sim.js';
import { readLines } from './data.js';
import * as UP from './ups.js';
import * as F from '../folk.js';

const GAP = 35, AGAIN = 80, NEW_DAYS = 14;      // seconds between two of these, between two that can come round again, and how many days something stays new
const OWN_WAY = ['dot', 'gerald', 'roni', 'feather'];      // they've got their own way of talking here, so they never get somebody else's line
export const real = id => /^lg_/.test(id) || F.isProtected(id) || F.dressed(id);
export const plainVoice = id => !real(id) && !OWN_WAY.includes(id) && !['hal', 'lonnie', 'mags'].includes(id);
const MACHINES = ['waffle', 'pie', 'lamp', 'long', 'basket', 'mixer', 'soup'];

export class UpTalk {
  // o: { R, own() -> S.biz.diner, day(), hour(), save(), sees(p) }
  constructor(S, o) { this.S = S; this.o = o; this.r = dice((S.o.seed || 1) ^ 0x2545f491); this.last = S.t - GAP + 8; this.rep = S.t - AGAIN + 30; this.t = 0; this.once = new Set(); this.said = []; this.back = null; this.on = true; }      // on: somebody's watching (screen.js)
  get b() { return this.o.own() || {}; }
  get k() { return this.b.talk || {}; }
  keep(f) { const b = this.o.own(); if (!b) return; const k = b.talk || (b.talk = {}); f(k); if (this.o.save) this.o.save(); }
  told(key) { return (this.k.told || {})[key] != null; }
  has(k) { return UP.has(this.b, k); }
  pick(L) { return L[Math.floor(this.r() * L.length)]; }
  mix(L) { return L.map(x => [this.r(), x]).sort((a, c) => a[0] - c[0]).map(x => x[1]); }
  may(p) { return !!p && !p.polite && !p.kidOf && !p.you && !p.gone && !real(p.id); }
  // ---- who's there
  crew() { return this.S.staff.filter(w => this.may(w) && !w.desk && !w.off && !w.leaving && !w.bubble && !(w.act && w.act.hold)); }
  town(f) { const S = this.S; return S.cust.filter(c => c.town && this.may(c) && !c.out && !c.by && !c.turned && !c.mad && !c.bubble && (c.seat2 || S.queue.includes(c) && c.st === 'stand' && S.queue.indexOf(c) < (S.B.line_inside || 7)) && (!f || f(c))); }
  // the group somebody says: their own if they're Lonnie, Mags or Dot, the plain one if you hired them, or nothing
  mine(w, g) { const n = ['lonnie', 'mags', 'dot'].includes(w.id) ? g + '_' + w.id : plainVoice(w.id) ? g : null; return n && (this.S.lines[n] || []).length ? n : null; }
  say(p, key, o = {}) {
    if (!key || !this.on || !this.may(p) || (this.o.sees && !this.o.sees(p))) return false; const h = p.hush; p.hush = false; const ok = this.S.say(p, key, { now: !!o.now }); p.hush = h; if (!ok) return false;
    this.last = this.S.t; if (!o.one && !o.now) this.rep = this.S.t; this.said.push([p.id, key, p.bubble.text]); if (o.one) this.keep(k => { (k.told = k.told || {})[o.one] = this.o.day(); }); return true;
  }
  // somebody from a list says their own group once, ever (or once for the name in as)
  each(L, g, as) { for (const w of this.mix(L)) { const n = this.mine(w, g); if (n && !this.told((as || '') + n) && this.say(w, n, { one: (as || '') + n })) return true; } return false; }
  // somebody answers when the first one's done talking
  answer(p, f) { this.back = { p, f, t: 0 }; }

  // ---- what the room tells it
  // a customer's ordering. true: they're only having coffee and a roll
  order(c, w) {
    if (!this.on || !c.town || !this.may(c) || c.bubble || this.S.quietT > 0 || this.S.t - this.last < GAP) return false; const R = this.o.R, b = this.b, d = this.o.day(), up = UP.board(R, b), a = UP.asked(R, b, d), H = this.k.hung;
    const crew = () => this.crew().filter(q => plainVoice(q.id)), ans = g => () => { const L = crew(), q = L.find(x => x === w) || L[0]; return q && this.say(q, g, { now: true }); };
    if (a && !up.includes(a)) { const K = this.k.ask, mine = !K || K.dish !== a; if ((mine || this.r() < .25) && this.say(c, 'board_ask')) { if (mine) this.keep(k => { k.ask = { dish: a, id: c.id, look: c.lookId, day: d }; }); return false; } }
    if (H && H.off.length && d - H.day <= 2 && (H.gone || 0) < 2 && H.off.some(x => !up.includes(x) && UP.known(R, b).includes(x)) && this.r() < .5 && this.say(c, 'board_gone')) { this.keep(k => { k.hung.gone = (k.hung.gone || 0) + 1; }); return false; }
    if (this.S.t - this.rep < AGAIN) return false;
    for (const [m, g] of [['mixer', 'shake_off'], ['soup', 'soup_off']]) if (this.has(m) && !UP.on(b, m) && this.r() < .3 && this.say(c, g)) { this.answer(c, ans(g + '_crew')); return false; }
    return UP.boardOpen(R, b) && this.S.canMake('toast') && !c.togo && this.r() < .12 && this.say(c, 'board_coffee');
  }
  tell(what, p) {
    const S = this.S; if (what === 'help') { this.helped = S.t; return; } if (!this.on) return; if (S.quietT > 0 || S.t - this.last < GAP) return;
    if (what === 'quarter' && p.town && this.r() < .7) this.say(p, 'juke_play');
    if (what === 'song_over' && this.r() < .5) { const L = this.town(c => c.seat2); if (L.length) this.say(this.pick(L), 'juke_done'); }
  }

  // somebody just used one of the things you bought: the first one ever says [first_<k>] (once), and after that somebody says [use_<k>] now and then. true: they said something
  used(k, c) {
    if (!this.on || !this.may(c) || !c.town || c.bubble || this.S.quietT > 0) return false; const f = 'first_' + k; if (!this.told(f) && (this.S.lines[f] || []).length) return this.say(c, f, { one: f });
    return this.S.t - this.last >= GAP && this.S.t - this.rep >= AGAIN && this.r() < .6 && this.say(c, 'use_' + k);
  }

  // ---- once a second: is there something to say?
  step(dt) {
    const S = this.S; if (S.o.talk === false || !this.on) return;
    if (this.back) { const q = this.back; q.t += dt; if (!q.p.bubble && q.t > .5) { this.back = null; q.f(); } else if (q.t > 12) this.back = null; return; }
    if ((this.t += dt) < 1) return; this.t = 0; this.home(); if (S.quietT > 0) return;
    if (this.helped != null) { if (S.t - this.helped > 60) this.helped = null; else if (MACHINES.some(k => this.has(k)) && this.mix(this.crew()).some(w => { const n = this.mine(w, 'help_new'); return n && this.say(w, n); })) { this.helped = null; return; } }
    if (S.t - this.last < GAP) return; const h = this.o.hour(), d = this.o.day(); if (this.morning(h, d)) return;
    if (!S.open) return; if (this.firsts(h, d) || S.t - this.rep < AGAIN) return; this.again(h);
  }
  // the ones that play once
  firsts(h, d) {
    const S = this.S, b = this.b, U = b.ups || {}, W = this.crew(), young = k => U[k] != null && d - U[k] <= NEW_DAYS, one = (k, f) => !this.once.has(k) && f() && !!this.once.add(k);
    // the sign, the first evening it's lit. (Lonnie and Mags are only ever in when it's off, so theirs is the first shift after it goes up)
    if (this.has('sign') && young('sign') && one('sign', () => this.each(W.filter(w => ['lonnie', 'mags'].includes(w.id)), 'sign_first'))) return true;
    if (this.has('sign') && h >= 17.5 && (this.k.sign == null || this.k.sign === d)) { const L = W.filter(w => !['lonnie', 'mags'].includes(w.id)).concat(S.cust.filter(c => c.id === 'dot' && !c.bubble)); if (this.each(L, 'sign_first')) { if (this.k.sign == null) this.keep(k => { k.sign = d; }); return true; } }
    // everybody's first night
    if (h >= 21) for (const w of W) { const q = (b.staff || []).find(x => x.id === w.id); if (q && q.when === 'night' && plainVoice(w.id) && d - (q.nights || 0) <= 7 && !this.told('night_first:' + w.id) && this.say(w, 'night_first', { one: 'night_first:' + w.id })) return true; }
    // something new: whoever's on, once each. One about each thing while you're in
    for (const k of this.mix(Object.keys(U))) if (k !== 'sign' && young(k) && one('new_' + k, () => this.each(W, 'new_' + k))) return true;
    // Hal, in to eat
    { const hal = S.cust.find(c => c.id === 'hal' && !c.out && !c.bubble && (c.seat2 || S.queue.includes(c))), N = Object.keys(U).filter(k => !(this.k.hal || []).includes(k)); if (hal && N.length && this.say(hal, 'hal_new', { one: 'hal_new' })) { this.keep(k => { k.hal = Object.keys(U); }); return true; } }
    // somebody who's been in before sees one of them
    { const N = Object.keys(U).filter(k => young(k) && !(this.k.seen || []).includes(k)), L = N.length && !this.once.has('seen') && this.town(); if (L && L.length && this.say(this.pick(L), 'new_seen', { one: 'new_seen' })) { this.once.add('seen'); this.keep(k => { k.seen = (k.seen || []).concat(N[0]); }); return true; } }
    // the first slice, waffle, shake and bowl
    for (const c of this.town(q => q.eating)) { const g = c.extraOn ? 'first_' + c.extraOn : null, w = c.plate && c.plate.dish === 'waffle' ? 'first_waffle' : null; for (const n of [g, w]) if (n && !this.told(n) && this.say(c, n, { one: n })) return true; }
    // a new board, the day it goes up
    { const H = this.k.hung; if (H && H.day === d) for (const w of this.mix(W)) { const n = this.mine(w, 'board_new'); if (n && !(H.said || []).includes(n) && one('board_new', () => this.say(w, n))) { this.keep(k => { (k.hung.said = k.hung.said || []).push(n); }); return true; } } }
    // the one who asked for a dish comes back, and it's up
    { const K = this.k.ask; if (K && d - K.day > NEW_DAYS) this.keep(k => { delete k.ask; }); else if (K && UP.board(this.o.R, b).includes(K.dish)) { const c = S.cust.find(q => q.id === K.id && !q.by); if (!c) { if (!this.once.has('ask') && S.queue.length < 5) { this.once.add('ask'); S.arrive({ id: K.id, lookId: K.look, name: '', town: true, usual: K.dish, asked: K.dish }); } } else if (this.town(q => q === c).length && this.say(c, 'board_up', { one: 'board_up' })) { this.keep(k => { delete k.ask; }); return true; } } }
    return false;
  }
  // the ones that come round now and then
  again(h) {
    const S = this.S, W = this.crew(), G = S.B.machines.griddle, at = s => S.cooking[s] && W.find(w => w === S.cooking[s].by), a = S.cooking[G], c = S.cooking.griddle_2;
    if (a && c && a.by !== c.by && this.r() < .5) for (const w of this.mix([at(G), at('griddle_2')].filter(Boolean))) if (this.say(w, w.id === 'lonnie' ? 'long_two_lonnie' : plainVoice(w.id) ? 'long_two' : null)) return true;
    if (h >= 27 && !S.cust.some(q => !q.by && !q.out)) { const L = W.filter(w => plainVoice(w.id)); if (L.length && this.r() < .3) return this.say(this.pick(L), 'night_dead'); }
    if (h >= 25 && h < 27.2 && this.r() < .25) { const L = this.town(); if (L.length) return this.say(this.pick(L), 'night_late'); }
    return false;
  }
  // six in the morning is before you're up, so whoever hands over is still there when the day starts, and gone by eight. Once a day
  morning(h, d) {
    const S = this.S, o = this.o; if (h >= (o.homeBy || 8) || this.k.over === d || !o.over || this.once.has('over')) return false; const id = o.over(); if (!id || !plainVoice(id) || S.known(id) || !S.open || !this.crew().length) return false;
    const spot = ['line_5', 'line_6', 'line_7'].find(s => S.B.spots[s] && S.isFree(s)); if (!spot) return false; this.once.add('over'); const [x, y] = S.at(spot), p = S.person({ id, name: o.name ? o.name(id) : '', voice: 'staff', hush: true }, [x, y]); S.take(p, spot); p.out = p.going = true; p.dir = 'right'; p.leaveT = 0; this.leaver = p;
    if (this.say(p, 'night_over')) { this.keep(k => { k.over = d; }); this.answer(p, () => this.mix(this.crew()).some(w => { const n = plainVoice(w.id) ? 'night_over_day' : this.mine(w, 'night_over'); return n && this.say(w, n, { now: true }); })); } return true;
  }
  home() { const p = this.leaver, S = this.S; if (!p || p.bubble || this.back || ++p.leaveT < 4) return; this.leaver = null; S.drop(p); const [x, y] = S.end(); if (!S.walk(p, x, y, () => S.away(p))) S.away(p); }
}
// a new board went up: what came off and what's new on it (upsui.js)
export function hung(b, was, now, day) { const off = was.filter(x => !now.includes(x)), on = now.filter(x => !was.includes(x)); if (off.length || on.length) (b.talk = b.talk || {}).hung = { day, off, on }; }

// ---- away from the diner: saying yes to nights, and at home (houseview.js). The lines are read once, the first time somebody's on nights
let L0 = null, wait = null; const used = {};
export function load(R) { if (!wait && R) wait = fetch('data/biz/' + R.lines).then(r => r.ok ? r.text() : '').then(t => { L0 = readLines(t).say; }).catch(() => { wait = null; }); return wait; }
export function line(g, id, { L = L0, ok } = {}) { let A = (L && L[g]) || []; if (ok) A = A.filter(ok); if (!A.length || !plainVoice(id)) return null; const u = used[g] = used[g] || []; let c = A.filter(x => !u.includes(x)); if (!c.length) { u.length = 0; c = A; } const t = c[Math.floor(Math.random() * c.length)]; u.push(t); return t; }
