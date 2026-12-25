// Helping out at Hal's Diner: the waitress round. One long room, left to right: the door, the booths, the counter, the kitchen window. It's wider than the phone, and you drag it. The people and the plates are drawn by the side view's own code (biz/view.js) with Mabel's pieces.
// Whoever needs you where you can't see them is a face at that side of the screen (needs, chips). Tapping it takes the room there, and only that
// The round without pictures is waitress_sim.js. What people say is the diner's own (data/biz/diner_lines.txt), the labels are data/shift/waitress.json
import { Job, STRIP, art, clamp, INK, Snd, buzz, box, text, wrap } from './repair.js';
import { Sim } from './waitress_sim.js';
import { line as told, load as wordsFor } from './words_shift.js';
import { BizView } from '../biz/view.js';
import { loadBiz, backdrop } from '../biz/data.js';
import { looksOf } from '../biz/town.js';
import { SP } from '../sprites.js';
import * as YOU from './you.js';
export { Sim } from './waitress_sim.js';
// real recordings, at their own speed
export const SOUNDS = ['shop_bell', 'pen_1', 'pen_2', 'plates_1', 'plates_2', 'plates_3', 'cutlery_1', 'cutlery_2', 'cutlery_3', 'coffee', 'mug_down', 'register', 'coin_drop_1', 'coin_drop_2', 'coin_drop_3', 'diner_loop', 'ting'];
const turn = {}, play = (k, vol, delay) => { const n = SOUNDS.filter(q => q === k || q.replace(/_\d$/, '') === k); if (!n.length) return; turn[k] = ((turn[k] == null ? Math.floor(Math.random() * n.length) : turn[k]) + 1) % n.length; Snd.play(n[turn[k]], { vol, delay }); };
let Z = null, card = 0; const H = k => told('waitress', 'hints', k), J = async u => (await fetch(u)).json();
export const info = { id: 'waitress', title: "Hal's Diner", kind: 'day', ghost: true, plain: true, steps: [] };
const fill = () => { const s = k => told('waitress', 'start', k); Object.assign(info, { blurb: s('blurb'), pause: s('pause'), done: s('done'), undone: s('done'), best: s('best'), go: s('go'), steps: [s('steps0'), s('steps1'), s('steps2'), s('steps3')] }); };
export const cardFor = level => { card = level; fill(); };
const pics = async n => { const j = await J('assets/sprites/' + n + '.json'), i = new Image(); i.src = 'assets/sprites/' + (j.image || n + '.png'); await i.decode(); j.img = i; return j; };
export const load = async () => { Snd.load(SOUNDS); await Promise.all([loadBiz('diner').then(z => { Z = z; }), wordsFor(['waitress']), YOU.load(), ...['people', 'legends'].map(async n => { if (!SP[n]) SP[n] = await pics(n); })]); await backdrop(Z.R).ready({ season: 'fall', time: 'day' }); fill(); };
const ZOOM = 1.5, FLOOR = 97, DOOR = 22, Q = [54, 22], SKY = 24;      // how much bigger than the side view everything is, the line people walk along, the door, where the people in line stand, and how far the painted wall goes up over 0
const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], PIN = ['...##', '..###', '.####', '#####', '.####', '..###', '...##'];
const heart = {}, hearts1 = (a, b) => heart[a + b] || (heart[a + b] = art(HEART.map(r => [...r].map((k, i) => k === '#' ? b === 1 || b && i < 4 ? 'a' : 'b' : '.').join('')), { a, b: '#d9cbd3' }));      // b: 1 a whole one, .5 the left half, 0 none
export class View extends Job {
  constructor(sim, F) {
    super(sim, F, 0); this.outro = 1.6; this.z = ZOOM; this.season = F.o.season || 'fall'; this.q = []; this.lines = null; this.heads = new Map(); this.mc = document.createElement('canvas').getContext('2d'); const R = this.R = sim.room;
    this.cam = 0; this.vel = 0; this.to = null; this.touched = -9; this.pick = null; this.side = [];
    for (const T of sim.tables) { const x = T.x = R.at[T.id][0]; T.seats = T.cap > 1 ? [{ x: x - 10, y: 82, face: 'right', plate: [x - 4, 76] }, { x: x + 10, y: 82, face: 'left', plate: [x + 4, 76] }] : [{ x, y: 89, face: 'up', plate: [x, 73] }]; }
    // what you look like. The only place it's read, the same way as in every other game (you.js)
    const me = YOU.look(F);
    const looks = looksOf(F.o.house || null, Z.art), V = this.V = Object.create(BizView.prototype); Object.assign(V, { B: Z.B, pic: Z.B.layout.picture, t: 0, tagged: null, words() {}, over: null, o: { art: Z.art, looks: p => p.you ? { look: Object.assign({}, me, { dressed: true }) } : looks(p) } });
    this.you = { id: 'me', you: true, worker: true, t: 0, x: sim.me.x, y: 75, dir: 'down', st: 'idle' }; this.cook = Object.assign({ worker: true, t: 0, x: R.win[0], y: 59, dir: 'down', st: 'idle' }, F.o.cook && F.o.cook.id !== 'hal' ? F.o.cook : { id: 'lonnie' }); V.sim = { t: 0 };
    for (const g of sim.groups) g.P = g.who.map((w, i) => Object.assign({ t: i * 1.7, x: DOOR, y: 68 - i * .1, dir: 'down', st: 'idle', g }, w)); this.layout(); this.cam = Math.min(22, this.far()); this.back = this.paint();
  }
  layout() { const G = this.G, z = this.z; this.ry = G.top + 17 + STRIP; this.by = Math.floor(G.bottom - 90 / G.k); this.h = (this.by - this.ry) / z; this.y1 = 104 + clamp((this.h - 107) / 5, 0, 2); this.y0 = this.y1 - this.h; }
  wide() { return this.G.AW / this.z; }
  far() { return Math.max(0, this.R.w - this.wide()); }
  // the room's own pixels <-> the screen's
  X(x) { return (x - this.cam) * this.z; }
  Y(y) { return this.ry + (y - this.y0) * this.z; }
  world(x, y) { return [this.cam + x / this.z, this.y0 + (y - this.ry) / this.z]; }
  slot(i) { return [this.R.win[0] + (i - 1.5) * 18, 57]; }      // where a plate stands in the kitchen window
  seen(x, m = 10) { return x >= this.cam + m && x <= this.cam + this.wide() - m; }
  // take the room there. near: only as far as it has to go
  slide(x, near) { const W = this.wide(), m = 26; let c = x - W / 2; if (near) c = x < this.cam + m ? x - m : x > this.cam + W - m ? x - W + m : this.cam; c = clamp(c, 0, this.far()); this.vel = 0; if (Math.abs(c - this.cam) < .5) { this.to = null; return; } if (this.rm) { this.cam = c; this.to = null; } else this.to = c; }
  // ---------------------------------------------------------------- the thumb. A touch that has gone 5 pixels is a drag and never a tap; one that hasn't is a tap and never moves the room
  queueAt(i) { return [Q[i], FLOOR]; }
  near(wx) { let b = null, d = 1e9; for (const T of this.sim.tables) { const z = Math.abs(T.x - wx); if (z < (T.cap > 1 ? 26 : 17) && z < d) { d = z; b = T; } } return b; }
  hitAt(x, y) {
    const s = this.sim, R = this.R, [wx, wy] = this.world(x, y); for (const q of this.side) if (x >= q.x - 1 && x <= q.x + q.w + 1 && y >= q.y - 2 && y <= q.y + q.h + 3) return { k: 'side', x: q.at };
    if (wy > 38) { const i = [0, 1].find(i => s.waiting()[i] && Math.abs(wx - Q[i]) < 14); if (i != null) return { k: 'party', g: s.waiting()[i] }; }
    if (wy < 70) { let b = -1, d = 9.5; s.pass.forEach((p, i) => { const z = Math.abs(this.slot(i)[0] - wx); if (p && z < d) { d = z; b = i; } }); if (b >= 0) return { k: 'plate', id: s.pass[b].key }; }
    if (wx > R.win[0] - 38) return { k: 'window', id: 0 }; if (s.pots && Math.abs(wx - R.pot[0]) < 15) return { k: 'pot', id: 0 }; const T = this.near(wx); return T ? { k: 'table', id: T.id } : null;
  }
  down(x, y) { if (this.sim.over || y > this.by + 1 || y < this.ry) return; const fast = Math.abs(this.vel) > 70; this.hold = { x, y, x0: x, y0: y, fast, hit: fast ? null : this.hitAt(x, y) }; this.vel = 0; this.touched = this.t; }      // a room that's still gliding stops under your thumb, and that's all that touch does
  move(x, y) {
    const h = this.hold; if (!h) return; h.x = x; h.y = y; if (!h.go && Math.hypot(x - h.x0, y - h.y0) <= 5) return;
    if (!h.go) { this.to = null; if (h.hit && h.hit.k === 'party' && h.hit.g.st === 'door') { h.go = 'party'; h.g = h.hit.g; h.g.held = true; this.pick = null; buzz(8); } else { h.go = 'room'; h.ax = x; h.c0 = this.cam; } }
    if (h.go === 'room') { const c = h.c0 - (x - h.ax) / this.z, e = clamp(c, 0, this.far()); this.cam = e; if (e !== c) { h.ax = x; h.c0 = e; } } else this.above();
  }
  above() { const h = this.hold, T = h.y < this.by ? this.near(this.world(h.x, h.y)[0]) : null; if (T !== h.T && T && !this.sim.fits(h.g, T)) buzz(8); h.T = T; }
  up(x, y, lost) {
    const h = this.hold, s = this.sim; this.hold = null; this.touched = this.t; if (!h) return; if (h.go === 'room') { this.vel = this.rm || lost ? 0 : clamp(this.vel, -520, 520); return; } this.vel = 0;
    if (h.go === 'party') { const g = h.g; g.held = false; const [wx] = this.world(h.x, h.y); g.P.forEach((p, i) => { p.x = clamp(wx + (i * 2 - (g.n - 1)) * 6, 12, this.R.w - 12); p.y = FLOOR; }); if (h.T && !lost && g.st === 'door' && s.sit(g, h.T)) this.slide(h.T.x, true); this.drain(); return; }
    if (!lost && !h.fast) this.tap(h.hit);
  }
  // a tap. Somebody at the door: they're picked, and the next free table you tap is theirs
  tap(q) {
    const s = this.sim, g = this.pick; if (!q) { this.pick = null; return; } if (q.k === 'side') return this.slide(q.x); if (q.k === 'party') { this.pick = g === q.g ? null : q.g; buzz(6); if (this.pick) { const F = s.tables.filter(T => !s.fits(q.g, T)), T = F.find(T => T.cap === q.g.n) || F[0]; if (T && !F.some(T => this.seen(T.x, 20))) this.slide(T.x); } return; }
    if (q.k === 'table') { const T = s.table(q.id), w = s.wants(T); if (g && g.st === 'door' && !T.g && !T.dirty) { if (s.sit(g, T)) { this.pick = null; buzz(8); } this.drain(); return; } if (!(w || T.g && ['menu', 'eat', 'toseat', 'told'].includes(T.g.st))) return; }
    this.pick = null; const x = this.placeX(q); if (s.tap(q.k, q.id)) buzz(6); this.slide(x, true); this.drain();
  }
  placeX(q) { const i = q.k === 'plate' ? this.sim.pass.findIndex(p => p && p.key === q.id) : -1; return i >= 0 ? this.slot(i)[0] : this.sim.place(q)[0]; }
  // the room: your thumb first, then wherever it was asked to go, then the last of a push. Both ends are a wall
  camera(dt) {
    const h = this.hold, s = this.sim, far = this.far(); if (h && h.go === 'room') { const v = (this.cam - (h.cp == null ? this.cam : h.cp)) / dt; h.cp = this.cam; this.vel = this.vel * .55 + v * .45; return; }
    if (h && h.go === 'party') { const e = 24, d = h.x > this.G.AW - e && h.x > h.x0 + 5 ? 1 - (this.G.AW - h.x) / e : h.x < e && h.x < h.x0 - 5 ? h.x / e - 1 : 0; if (d) { this.cam = clamp(this.cam + clamp(d * 1.6, -1, 1) * 150 * dt, 0, far); this.above(); } return; }
    if (h) return; if (s.job && s.job !== this.was) { this.was = s.job; this.follow = true; } if (this.follow && this.t - this.touched > 1.2) { this.follow = false; if (s.job && !this.seen(s.place(s.job)[0], 14)) this.slide(s.place(s.job)[0]); }      // on to the next thing on your list, and you haven't touched anything: the room comes along
    if (this.carry && this.t - this.touched > .35) { const T = s.tables.find(T => T.g === this.carry); this.carry = null; if (T && !s.todo.length && !this.pick && !this.seen(T.x, 14)) this.slide(T.x); }      // and when you've picked up a plate, to whoever it's for
    if (this.to != null) { const d = this.to - this.cam; if (Math.abs(d) < .4) { this.cam = this.to; this.to = null; } else this.cam += d * (1 - Math.exp(-dt * 10)); return; }
    if (this.vel) { this.cam += this.vel * dt; this.vel *= Math.exp(-dt * 3.2); if (this.cam <= 0 || this.cam >= far) { this.cam = clamp(this.cam, 0, far); this.vel = 0; } if (Math.abs(this.vel) < 5) this.vel = 0; }
  }
  // ---------------------------------------------------------------- everybody who needs you, and where. h: how upset, 5 is fine
  needs() {
    const s = this.sim, R = this.R, N = [], up = s.pass.filter(p => p), hand = f => s.hands.some(q => q.f === f), pot = s.hands.some(q => q.k === 'pot'), dirty = s.hands.some(q => q.k === 'dirty');
    s.waiting().forEach((g, i) => { if (!g.held) N.push({ x: Q[i], who: g.P[0], icon: 'stool_down', h: g.h, up: g.up }); });
    for (const T of s.tables) {
      const g = T.g, w = s.wants(T); if (!g) { if (w && s.waiting().length && !s.tables.some(t => !t.g && !t.dirty)) N.push({ x: T.x, icon: 'plate_dirty', h: 5, last: 1 }); continue; } if (g.st === 'toseat') continue;
      const f = g.food.find(f => f.st !== 'served'), mine = w === 'wait' && g.food.find(f => hand(f) || f.st === 'pour' && pot); if (!g.up && !(w === 'ask' || w === 'pay' || mine || w === 'wait' && (g.h < 2.6 || f && f.st === 'pour'))) continue;
      N.push({ x: T.x, who: g.P[0], h: g.h, up: g.up, ok: !!mine, icon: w === 'ask' ? 'ticket_new' : w === 'pay' ? '$' : f ? f.d === 'coffee' ? 'mug' : 'plate_' + (mine || f).d : null });
    }
    if (up.length) { const b = up.reduce((a, p) => p.f.g.h < a.f.g.h ? p : a); N.push({ x: R.win[0], bell: true, icon: 'plate_' + b.d, h: Math.max(1.9, b.f.g.h) }); } else if (dirty) N.push({ x: R.win[0], bell: true, icon: 'plate_dirty', h: 5, last: 1 });
    return N;
  }
  // the ones you can't see, three at a side at the most, whoever's worst off first
  chips() {
    const N = this.needs().filter(q => !this.seen(q.x)), W = 19, y = this.ry + 3, out = [], v = q => q.up ? -1 : q.ok ? 1.5 : q.h + (q.last ? 1 : 0), mid = this.cam + this.wide() / 2;
    for (const right of [false, true]) { const L = N.filter(q => q.x > mid === right).sort((a, b) => v(a) - v(b)).slice(0, 3).sort((a, b) => a.x - b.x); L.forEach((q, i) => out.push(Object.assign(q, { at: q.x, x: right ? this.G.AW - 4 - (L.length - i) * (W + 1) : 5 + i * (W + 1), y, w: W, h1: q.h, h: 28, right }))); }
    return (this.side = out);
  }
  // ---------------------------------------------------------------- what happened
  later(t, f) { this.q.push([this.t + t, f]); }
  say(k, who, i) { const L = Z.say[k]; if (!L || this.talking() || this.lines && this.lines.length) return; const n = i != null ? i[Math.floor(this.r() * i.length)] : Math.floor(this.r() * L.length); if (this.used === k + n) return; this.used = k + n; this.lines = []; const G = this.G, W = q => wrap(this.mc, q, G.AW - 31, 7.111); let cur = ''; for (const q of String(L[n]).match(/[^.?!]+[.?!]+\s*|[^.?!]+$/g) || [L[n]]) { const z = (cur + q).trim(); if (cur && W(z).length > 2) { this.lines.push(cur.trim()); cur = q; } else cur += q; } this.lines.push(cur.trim()); this.who1 = who; this.page(); }
  page() { const s = this.lines.shift(); if (!s) { this.talk = null; return; } this.face = this.head(this.who1); this.talk = { s, key: this.who1, t0: this.t, end: this.t + 1.1 + s.length * .036 }; }
  head(p) { if (this.heads.has(p)) return this.heads.get(p); const k = p.lk || (p.lk = this.V.o.looks(p)), q = k && this.V.shot(k, 'idle', 0); let c = null; if (q) { c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(q[0], q[1] + q[6] - 8, q[2] + q[4] - 19, 16, 16, 0, 0, 16, 16); this.heads.set(p, c); } return c; }
  hear([k, a]) {
    const s = this.sim, where = g => [this.X(g.table ? g.table.x : Q[0]), this.Y(56)];
    if (k === 'door') { play('shop_bell', .5); if (a.id === 'dot') this.say('dot', a.P[0], [0, 1]); if (a.id === 'gerald') this.say('gerald', a.P[0], [0, 3]); if (a.id === 'roni') this.say('roni', a.P[0], [0]); }
    if (k === 'no') { this.note = [a, this.t + 1.9]; buzz([12, 40, 12]); } if (k === 'order') { play('pen', .7); if (a.id === 'feather') this.say('feather', a.P[0], [0]); if (a.id === 'roni') this.say('roni', a.P[0], [1]); this.later(.7, () => { if (s.kitchen.length > 3) this.cook.id === 'lonnie' && this.say('lonnie_cook', this.cook, [0, 1, 2]); }); }
    if (k === 'plateup') { play('ting', .5); this.ding = .5; if (this.r() < .3) this.say(this.cook.id === 'lonnie' ? 'lonnie_call' : 'staff_call', this.cook); } if (k === 'plate') { play('plates', .5); if (s.hands.length > 1 || !s.pass.some(p => p)) this.carry = a.f.g; } if (k === 'give') { play('plates', .6); play('cutlery', .5, .2); if (a.g.id === 'gerald') this.say('gerald', a.g.P[0], [1]); else if (!a.g.id && this.r() < .2) this.later(3, () => a.g.st === 'eat' && this.say('eating', a.g.P[0])); }
    if (k === 'pour') { play('coffee', .6); play('mug_down', .4, .7); } if (k === 'clear') play('plates', .6); if (k === 'washed') play('plates', .7); if (k === 'pot' || k === 'potback') play('mug_down', .5);
    if (k === 'pay') { play('register', .5); play('coin_drop', .4, .5); const [x, y] = where(a.g); this.bits.burst(5 + a.tip, x, y + 12, i => ({ vx: (i - 4) * 8, vy: -34 - (i % 3) * 9, g: 95, life: .7, c: i % 2 ? '#ffd23c' : '#ffe9a0' })); if (a.g.id === 'dot') this.say('dot', a.g.P[0], [0]); }
    if (k === 'row') { const g = a.what && (a.what.table || a.what), T = g && (g.row != null ? g : g.table), x = this.X(T && T.x || s.me.x), y = this.Y(40); this.pop('x' + a.n + '  +$' + a.extra, x, Math.max(y, this.ry + 44), '#a8f08c', 1.2); this.rowT = .5; }
    if (k === 'up') { this.note = ['going', this.t + 2.4]; buzz([30, 40, 30]); if (!a.real) this.say(a.st === 'wait' ? 'wait' : 'wait', a.P[0]); } if (k === 'walk') { this.lines = null; this.talk = null; this.say('walk_out', a.P[0]); } if (k === 'bye' && !a.id && a.low > 3 && this.r() < .4) this.say('bye', a.P[0], [1, 2, 3]);
  }
  // ---------------------------------------------------------------- time
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); this.V.t += dt; this.V.sim.t += dt; this.camera(dt); if (this.pick && this.pick.st !== 'door') this.pick = null; if (this.ding > 0) this.ding -= dt; for (const e of this.q) if (this.t >= e[0]) { e[2] = 1; e[1](); } this.q = this.q.filter(e => !e[2]); if (this.lines && this.t > (this.talk ? this.talk.end : 0)) this.page(); if (this.rowT > 0) this.rowT -= dt; Snd.loop('diner_loop', s.over ? 0 : .16, null, .4);
    const m = s.me, u = this.you, H = s.hands, held = H.find(h => h.k === 'plate') || H.find(h => h.k === 'pot') || H[0]; u.t += dt; u.x = m.x; u.y = m.y; u.dir = m.dir; u.st = m.st; u.carry = !held ? null : held.k === 'plate' ? 'plate:' + held.d : held.k; u.doing = null; this.cook.t += dt; { const on = s.kitchen.some(k => k.on); this.cook.dir = on ? 'up' : 'down'; }
    const D = s.waiting(); for (const g of s.groups) {
      if (g.st === 'off') continue; const slot = D.indexOf(g), quick = g.st === 'door' && g.P[0].x > Q[0] + 30 ? 190 : 60; let here = true; g.P.forEach((p, i) => {
        p.t += dt; if (p.gone || g.held) return; const T = g.table, seat = T && T.seats[T.cap > 1 && g.n === 1 ? 0 : i];
        if (g.st === 'door') { const [x, y] = this.queueAt(slot); here = this.go(p, x + (i * 2 - (g.n - 1)) * 5, y, quick * dt) && here; if (p.st === 'idle') p.dir = 'down'; }
        else if (g.st === 'leave') { if (p.seat2) { p.seat2 = null; p.plate = null; p.eating = false; p.coffeeOn = false; p.y = FLOOR; } if (!g.happy) p.emote = { k: 'mad' }; if (p.out) { if (this.go(p, DOOR, 68, 50 * dt)) p.gone = true; } else if (this.go(p, DOOR, FLOOR, 90 * dt)) p.out = true; }
        else if (g.up) { if (p.seat2) { p.seat2 = null; p.x = seat.x; p.y = seat.face === 'up' ? 95 : 90; } p.st = 'idle'; p.dir = 'down'; p.emote = { k: 'mad' }; }
        else { p.emote = null; if (!p.seat2) { if (Math.abs(p.x - seat.x) > .5 || p.y !== FLOOR) here = this.go(p, seat.x, FLOOR, 140 * dt) && here; if (Math.abs(p.x - seat.x) <= .5 && p.y === FLOOR || g.st !== 'toseat') { p.x = seat.x; p.y = seat.y; p.st = 'idle'; p.seat2 = seat; } else here = false; } const f = g.food[Math.min(i, g.food.length - 1)]; p.plate = f.st === 'served' && f.d !== 'coffee' ? { dish: f.d } : null; p.eating = g.st === 'eat' && (g.id !== 'roni' || g.t < g.eat * .4 || g.t > g.eat * .85); p.useT0 = 1; p.useT = g.st === 'eat' ? 1 - g.t / g.eat : 1; p.ate = g.st === 'pay' || g.st === 'paid'; p.coffeeOn = g.cup; }
      }); if (g.st === 'toseat' && here && g.P.every(p => p.seat2)) s.seated(g);
    }
  }
  go(p, x, y, v) { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d <= v) { p.x = x; p.y = y; p.st = 'idle'; return true; } p.x += dx / d * v; p.y += dy / d * v; p.st = 'walk'; p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; return false; }
  // ---------------------------------------------------------------- the pointing hand, once for each thing. When the thing is off the screen, it points at the face at the side
  show() {
    const s = this.sim, R = this.R; if (s.over || this.hold || this.to != null || this.vel || s.todo.length || s.job) return null; const T = f => s.tables.find(f), W = s.waiting()[0], up = s.pass.findIndex(p => p), hand = s.hands.find(h => h.k === 'plate');
    const tap = (step, x, y, id) => { if (this.seen(x)) return { step, id: step + id, tap: true, path: [[this.X(x), this.Y(y)]] }; const q = this.side.find(q => q.at === x); return q ? { step: 'side', id: 'side' + x, tap: true, path: [[q.x + 9, q.y + 14]] } : null; }, at = (step, t, id) => tap(step, t.x, t.cap > 1 ? 74 : 78, id);
    let t; const cup = s.pots && T(t => t.g && t.g.food.some(f => f.st === 'pour')); if (cup) { if (s.hands.some(h => h.k === 'pot')) return at('bring', cup, 'c' + cup.g.i); if (s.hands.length < 2) return tap('cup', R.pot[0], 50, cup.g.i); }
    if (hand && (t = T(t => t.g && t.g.st === 'wait' && t.g.food.includes(hand.f)))) return at('bring', t, t.g.i); if ((t = T(t => t.g && t.g.st === 'pay'))) return at('pay', t, t.g.i); if ((t = T(t => t.g && t.g.st === 'ask'))) return at('ask', t, t.g.i);
    if (up >= 0 && s.hands.length < 2) { const x = this.slot(up)[0]; return tap('plate', this.seen(x) ? x : R.win[0], 54, s.pass[up].key); }
    if (W && W.P[0].st === 'idle') { const F = s.tables.filter(t => !s.fits(W, t)), t = F.find(t => this.seen(t.x) && (W.n > 1 || t.cap < 2)) || F.find(t => this.seen(t.x)); if (t && this.seen(Q[0])) return { step: 'seat', id: 's' + W.i, path: [[this.X(Q[0]), this.Y(86)], [this.X(t.x), this.Y(86)]] }; if (F.length && !this.seen(Q[0])) return tap('seat', Q[0], 86, W.i); }
    if ((t = T(t => t.dirty)) && s.hands.length < 2 && this.seen(t.x)) return at('clear', t, t.id); if (s.hands.some(h => h.k === 'dirty')) return tap('drop', R.win[0], 72, 0);
    if (s.did && this.far() > 40) { const y = this.ry + 52, L = this.cam < this.far() / 2, A = this.G.AW; return { step: 'look', id: 'look', wait: 40, path: L ? [[A * .72, y], [A * .3, y]] : [[A * .3, y], [A * .72, y]] }; } return null;
  }
  hint() { if (this.sim.closed) return H('closed'); const n = this.note; if (n && this.t < n[1]) return H(n[0]); if (this.pick) return H('pick'); if (this.hold && this.hold.go === 'party') return ''; const q = this.F.ghost && this.F.ghost.on() ? this.F.ghost.q : null; if (q) return H(q.step); if (this.sim.pots && this.sim.hands.some(h => h.k === 'pot')) return H('pot'); return ''; }
  // ---------------------------------------------------------------- pictures. The room is drawn small, in Mabel's own pixels, and put on the screen half again as big, so every pixel in it stays square
  long(c, n, x, y, w) { const A = Z.art, r = A.frames[n], e = 12; let at = e; const put = (sx, sw, dx) => c.drawImage(A.img, r[0] + sx, r[1], sw, r[3], x + dx, y, sw, r[3]); put(0, e, 0); while (at < w - e) { const k = Math.min(r[2] - 2 * e, w - e - at); put(e, k, at); at += k; } put(r[2] - e, e, w - e); }
  // what hangs by the door: a clock, the specials (drawn, there's nothing to read) and three pictures. Paler than anything you can use
  wall(c) {
    const F = (x, y, w, h, k) => { c.fillStyle = k; c.fillRect(x, y, w, h); }, D = (x, y, m, q) => c.drawImage(art(m, q), x, y), I = '#6f6078';
    D(16, 17, ['....kkkkk....', '..kkrrrrrkk..', '.krrwwwwwrrk.', '.krwwwkwwwrk.', 'krwwwwkwwwwrk', 'krwwwwkwwwwrk', 'krwkwwkkkwkrk', 'krwwwwwwwwwrk', 'krwwwwwwwwwrk', '.krwwwwwwwrk.', '.krrwwkwwrrk.', '..kkrrrrrkk..', '....kkkkk....'], { k: I, r: '#e59a94', w: '#fffaf0' });
    F(40, 9, 30, 27, I); F(41, 10, 28, 25, '#c9a27c'); F(43, 12, 24, 21, '#5d6a72'); D(45, 14, ['..ww....', '.wwwww..', 'wwyywwww', 'wwyywww.', '.wwwww..'], { w: '#e6ebe6', y: '#f0d278' }); for (const [y, w] of [[14, 9], [16, 6]]) F(56, y + 1, w, 1, '#aab6b8'); D(45, 24, ['w.w....', '.w.w...', 'wwwwww.', 'wwwww.w', 'wwwwww.', '.www...'], { w: '#e6ebe6' }); D(56, 24, ['.pppp...', 'pppppppp', 'oooooooo', '.oooooo.', '..ooo...'], { p: '#e8b4c0', o: '#d8b888' });
    const P = (x, y, w, h, f) => { F(x, y, w, h, I); F(x + 1, y + 1, w - 2, h - 2, '#e8d9b8'); F(x + 2, y + 2, w - 4, h - 4, '#cfe6ee'); f(x + 2, y + 2); };
    P(76, 8, 20, 15, (x, y) => { F(x + 11, y + 2, 3, 3, '#f6e0a0'); F(x, y + 7, 16, 4, '#a9cf9c'); F(x + 2, y + 5, 7, 2, '#a9cf9c'); F(x + 5, y + 6, 1, 5, '#e6dcc4'); }); P(75, 27, 11, 13, (x, y) => { F(x, y, 7, 9, '#f2e4cc'); F(x + 1, y + 4, 5, 3, '#d8a070'); F(x + 1, y + 3, 5, 1, '#e8b4c0'); F(x + 3, y + 2, 1, 1, '#d87078'); }); P(89, 26, 11, 12, (x, y) => { F(x, y, 7, 8, '#dcd2e6'); F(x + 2, y + 1, 3, 3, '#e8c4a0'); F(x + 1, y + 4, 5, 4, '#90b0c8'); F(x + 1, y + 1, 5, 1, '#fffaf0'); });
  }
  // everything that never moves, once. Quieter than the side view on purpose: paler checks, washed-out windows, nothing on the walls
  paint() {
    const R = this.R, W = R.w, q = document.createElement('canvas'); q.width = W; q.height = SKY + 112; const c = q.getContext('2d'), F = (x, y, w, h, k) => { c.fillStyle = k; c.fillRect(x, y, w, h); }, bg = backdrop(Z.R)({ season: this.season, time: 'day' }), top = Math.floor(this.y0); c.imageSmoothingEnabled = false; c.translate(0, SKY);
    F(0, -SKY, W, 80, '#bce6d5'); for (let x = 10; x < W; x += 12) F(x, -SKY, 1, 80, '#cbeee0'); if (bg) for (const p of Object.values(R.at)) if (p[1] > 84) { const x = p[0] + 12; c.drawImage(bg, 64, 32 + 84, 28, 22, x + 1, 24, 28, 22); c.globalAlpha = .42; F(x + 2, 25, 26, 20, '#cfe9de'); c.globalAlpha = 1; }
    F(0, top, W, 1, INK); F(0, top + 1, W, 2, '#fff7e2'); F(0, top + 3, W, 1, '#e8787a'); F(0, top + 4, W, 1, '#8cc6b4');
    F(0, 48, W, 2, '#e8787a'); F(0, 50, W, 1, '#a8aebe'); F(0, 51, W, 1, '#e2e6ee'); F(0, 52, W, 12, '#fbf3df'); for (let i = 0; i * 3 < W; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) F(i * 3, 52 + j * 3, 3, 3, '#f2e9d5'); F(0, 64, W, 1, '#a8aebe'); F(0, 65, W, 1, INK);
    F(0, 66, W, 32, '#f4eddc'); for (let i = 0; i * 8 < W; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) F(i * 8, 66 + j * 8, 8, 8, '#c3c7d6'); c.globalAlpha = .16; F(0, 66, W, 2, INK); c.globalAlpha = 1; F(0, 98, W, 1, INK); F(0, 99, W, 1, '#ccc6c2'); F(0, 100, W, 3, '#b2aca8'); F(0, 103, W, 1, '#96908c'); F(0, 104, W, 8, '#e0d6c4');
    this.wall(c);
    const V = this.V; V.ctx = c; this.long(c, 'back_bar', R.bar, 52, W - 4 - R.bar); if (this.sim.pots) V.piece('coffee_ok', R.pot[0] - 8, 33);
    // the kitchen, through the window in the wall
    { const x = R.win[0] - 38, y = 20; F(x, y, 76, 40, INK); F(x + 1, y + 1, 74, 38, '#a8aebe'); F(x + 3, y + 3, 70, 36, '#7f8aa6'); c.save(); c.beginPath(); c.rect(x + 3, y + 3, 70, 36); c.clip(); for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) F(x + 3 + i * 6 - (j % 2) * 3, y + 3 + j * 6, 5, 5, '#94a0ba'); V.piece('hood', R.win[0] - 25, 18); c.restore(); }
    if (bg) for (let y = top; y < 98; y += 40) { const h = Math.min(40, 98 - y); c.drawImage(bg, 0, 24 + 84, 4, h, 0, y, 4, h); c.drawImage(bg, 380, 24 + 84, 4, h, W - 4, y, 4, h); }
    return q;
  }
  room(c) {
    const s = this.sim, R = this.R, V = this.V, W = Math.ceil(this.wide()) + 2, Ht = Math.ceil(this.h) + 1, cx = Math.floor(this.cam), y0 = Math.floor(this.y0); let q = this.off; if (!q || q.width !== W || q.height !== Ht) { q = this.off = document.createElement('canvas'); q.width = W; q.height = Ht; } const d = V.ctx = q.getContext('2d'); d.imageSmoothingEnabled = false; d.setTransform(1, 0, 0, 1, -cx, -y0);
    d.fillStyle = INK; d.fillRect(cx, y0, W, Ht); d.drawImage(this.back, 0, -SKY); const vis = x => x > cx - 40 && x < cx + W + 40, by = s.groups.flatMap(g => g.st === 'off' || g.held ? [] : g.P.filter(p => !p.gone));
    V.piece(by.some(p => p.y < 90 && Math.abs(p.x - DOOR) < 8) ? 'door_open' : 'door_closed', DOOR - 11, 33); if (s.pots && !s.hands.some(h => h.k === 'pot')) V.piece('pot_half', R.pot[0] - 7, 41);
    if (vis(R.win[0])) { d.save(); d.beginPath(); d.rect(R.win[0] - 35, 23, 70, 36); d.clip(); V.person(this.cook); d.restore(); this.long(d, 'pass_shelf', R.win[0] - 38, 57, 76); V.piece('ticket_rail', R.win[0] - 19, 22); s.kitchen.slice(0, 5).forEach((k, i) => V.piece(k.on ? 'ticket_up' : 'ticket_new', R.win[0] - 17 + i * 7, 23)); s.pass.forEach((p, i) => { if (p) V.dish(p.d, ...this.slot(i)); }); }
    const L = [], add = (z, f) => L.push([z, L.length, f]);
    for (const T of s.tables) {
      if (!vis(T.x)) continue; const g = T.g, x = T.x, booth = T.cap > 1, D = T.dirty; if (booth) { add(81, () => { V.piece('booth_bench_l', x - 17, 64); V.piece('booth_bench_r', x + 8, 64); }); add(83, () => V.piece(D ? 'booth_table_dirty' : 'booth_table_clean', x - 8, 73)); } else add(88.9, () => V.piece('stool_down', x - 4, 82));
      T.seats.forEach((q, i) => { const zp = booth ? 83.5 : 84.3, c = g && g.P.find(p => p.seat2 === q), [px, py] = q.plate; if (c && c.plate) add(zp, () => V.dish(c.plate.dish, px, py, c.ate ? 1 : c.eating ? 1 - c.useT : 0)); else if (D && !i) add(zp, () => D.wiping ? V.piece('cloth', px - 3 + (this.rm ? 0 : Math.round(Math.sin(this.t * 9) * 3)), py - 4) : V.dish(D.dish, px, py, 1)); if (c && c.coffeeOn || D && !i && D.cup && !D.wiping) add(zp + .1, () => V.piece(D || c.ate ? 'mug_empty' : 'mug', px + (q.face === 'left' ? -8 : 4), py - 7)); });
    }
    add(84, () => { this.long(d, 'counter', R.bar, 71, R.w - 4 - R.bar); V.piece('register_shut', R.w - 20, 62); V.piece(this.ding > 0 ? 'bell_hit' : 'bell_still', R.win[0] + 12, 66); }); for (const p of by) if (vis(p.x)) add(p.seat2 && p.seat2.face !== 'up' ? 81.5 : p.y + .2, () => V.person(p)); add(this.you.y + .2, () => V.person(this.you)); L.sort((a, b) => a[0] - b[0] || a[1] - b[1]); for (const e of L) e[2]();
    for (const p of by) if (vis(p.x) && p.g.st === 'leave') V.emote(p); const h = this.hold; if (h && h.g) { const [x, y] = this.world(h.x, h.y); h.g.P.forEach((p, i) => { const k = { x: p.x, y: p.y, st: p.st, held: p.held, dir: p.dir }; Object.assign(p, { x: x + (i * 2 - (h.g.n - 1)) * 6, y: Math.min(100, y + 6), st: 'walk', held: true, dir: 'down' }); V.person(p); Object.assign(p, k); }); }
    const G = this.G; c.save(); c.beginPath(); c.rect(0, this.ry, G.AW, this.by - this.ry); c.clip(); c.drawImage(q, (cx - this.cam) * this.z, this.ry + (y0 - this.y0) * this.z, W * this.z, Ht * this.z); c.restore();
  }
  icon(c, n, x, y, z = 1) { const A = Z.art, r = A.frames[n]; if (r) c.drawImage(A.img, r[0], r[1], r[2], r[3], Math.round(x - r[2] * z / 2), Math.round(y - r[3] * z / 2), r[2] * z, r[3] * z); }
  bubble(c, x, y, w, h, fill, tail) { x = Math.round(x); y = Math.round(y); const T = tail == null ? null : Math.round(clamp(tail, x + 5, x + w - 5)); c.fillStyle = INK; c.fillRect(x + 1, y, w - 2, h); c.fillRect(x, y + 1, w, h - 2); if (T != null) { c.fillRect(T - 4, y + h - 1, 8, 2); c.fillRect(T - 2, y + h, 4, 4); } c.fillStyle = fill; c.fillRect(x + 1, y + 1, w - 2, h - 2); if (T != null) { c.fillRect(T - 3, y + h - 2, 6, 2); c.fillRect(T - 1, y + h - 2, 2, 5); } }
  hearts(c, x, y, h) { const n = Math.ceil(h * 2) / 2, col = h < 1.6 ? !this.rm && Math.floor(this.t * 5) % 2 ? '#ff9a8a' : '#f0392e' : h < 3 ? '#f58a3c' : '#e8506e'; for (let i = 0; i < 5; i++) c.drawImage(hearts1(col, n >= i + 1 ? 1 : n > i ? .5 : 0), Math.round(x) - 19 + i * 8, Math.round(y)); }
  badge(c, n, x, y) { x = Math.round(x); y = Math.round(y); c.fillStyle = INK; c.fillRect(x - 6, y - 6, 12, 12); c.fillStyle = n === 1 ? '#a8dc6e' : '#ffd23f'; c.fillRect(x - 5, y - 5, 10, 10); text(c, '' + n, x + .5, y + 3.4, { px: 8.9, align: 'center' }); }
  num(k, id) { const s = this.sim, L = (s.job ? [s.job] : []).concat(s.todo), i = L.findIndex(q => q.k === k && q.id === id); return i + 1; }
  // one bubble for one table: what they want on top, how they feel underneath
  ask(c, T, x, y) {
    const s = this.sim, g = T.g, w = s.wants(T), G = this.G, n = this.num('table', T.id), F = w === 'wait' ? g.food.filter(f => f.st !== 'served') : []; if (!w && !(g && g.up)) { if (n) this.badge(c, n, clamp(x, 8, G.AW - 8), y - 8); return; }
    const b = this.rm || n || !(w === 'ask' || w === 'pay' || w === 'clear') ? 0 : Math.round(Math.sin(this.t * 4 + T.x) * .8), W = w === 'clear' ? 30 : Math.max(46, F.length * 25 + 5), h = w === 'clear' ? 18 : 29, X = Math.round(clamp(x - W / 2, 2, G.AW - W - 2)), Y = Math.round(y - h - 3 + b), m = X + W / 2; this.bubble(c, X, Y, W, h, g && g.up ? '#ffb0a4' : w === 'pay' ? '#dcf6bd' : w === 'clear' ? '#e4ecff' : '#fffdf6', x);
    if (w === 'clear') this.icon(c, 'plate_dirty', m, Y + 9, 2); else if (g.up) { text(c, '!', X + 6, Y + 16, { px: 14.222, color: '#d8281e', align: 'center' }); c.fillStyle = INK; c.fillRect(X + 4, Y + 20, W - 8, 6); c.fillStyle = '#d8281e'; c.fillRect(X + 5, Y + 21, Math.round((W - 10) * clamp(g.up / 6, 0, 1)), 4); } else this.hearts(c, m, Y + 20, g.h);
    if (w === 'ask') this.icon(c, 'ticket_new', m, Y + 10.5, 2); else if (w === 'pay') text(c, '$', m + .5, Y + 16.5, { px: 16, align: 'center', color: '#2f7a35' });
    F.forEach((f, i) => { const fx = Math.round(m - (F.length - 1) * 12.5 + i * 25), got = s.hands.some(q => q.f === f || q.k === 'plate' && q.d === f.d) || f.st === 'pour' && s.hands.some(q => q.k === 'pot'), up = f.st === 'up'; if (got || up) { c.fillStyle = got ? '#a9e08a' : '#ffe38a'; c.fillRect(fx - 12, Y + 2, 24, 16); } this.icon(c, f.d === 'coffee' ? 'mug' : 'plate_' + f.d, fx, Y + 10, 2); }); if (n) this.badge(c, n, X + W - 1, Y + 2);
  }
  // a face at the side: somebody you can't see
  chip(c, q) {
    const { x, y, w, h } = q, blink = q.up && !this.rm && Math.floor(this.t * 5) % 2, f = q.up ? blink ? '#ffd0c8' : '#ff6a5a' : q.ok ? '#bdeb9e' : q.last || q.h1 > 3 ? '#fffdf6' : q.h1 > 1.6 ? '#ffd98a' : '#ff9a7a'; this.bubble(c, x, y, w, h, f); if (q.who) { const k = this.head(q.who); if (k) c.drawImage(k, 0, 0, 16, 14, x + 1.5, y + 2, 16, 14); } else if (q.bell) this.icon(c, 'bell_still', x + w / 2, y + 9, 2);
    if (q.up) text(c, '!', x + w / 2, y + 25, { px: 10.667, align: 'center', color: '#8a140c' }); else if (q.icon === '$') text(c, '$', x + w / 2, y + 25.5, { px: 10.667, align: 'center', color: '#2f7a35' }); else if (q.icon) this.icon(c, q.icon, x + w / 2, q.who || q.bell ? y + 21.5 : y + 13);
  }
  pin(right) { return right ? this.pinR || (this.pinR = art(PIN.map(r => [...r].reverse().join('')), { '#': INK })) : this.pinL || (this.pinL = art(PIN, { '#': INK })); }
  draw(c) {
    const s = this.sim, G = this.G, R = this.R, X = x => this.X(x); c.fillStyle = INK; c.fillRect(0, 0, G.AW, G.AH); this.room(c); const pk = this.hold && this.hold.g || this.pick, hot = this.hold && this.hold.T;
    // where they could sit
    if (pk) for (const T of s.tables) { const no = s.fits(pk, T); if (no && hot !== T) continue; const w = (T.cap > 1 ? 38 : 24) * this.z; const x = Math.round(X(T.x) - w / 2), y = Math.round(this.Y(T.cap > 1 ? 58 : 64)), H = Math.round((T.cap > 1 ? 40 : 35) * this.z); c.fillStyle = no ? 'rgba(255,90,70,.3)' : hot === T ? 'rgba(110,210,90,.45)' : 'rgba(255,215,60,.3)'; c.fillRect(x, y, w, H); this.dash(c, x, y, w, H, no ? '#d8281e' : hot === T ? '#2f8a35' : '#c87a10'); this.dash(c, x + 1, y + 1, w - 2, H - 2, no ? '#d8281e' : hot === T ? '#2f8a35' : '#c87a10'); }
    // the kitchen window: whose plate it is stands over it
    s.pass.forEach((p, i) => { if (!p) return; const x = X(this.slot(i)[0]), y = this.Y(47), n = this.num('plate', p.key), k = this.head(p.f.g.P[Math.max(0, Math.min(p.f.g.n - 1, p.f.g.food.indexOf(p.f)))]); if (x < -12 || x > G.AW + 12) return; this.bubble(c, x - 10, y - 21, 20, 19, n ? '#dcf6bd' : '#fffdf6', x); if (k) c.drawImage(k, Math.round(x - 8), Math.round(y - 20)); if (n) this.badge(c, n, x + 8, y - 20); });
    if (s.pots) { const n = this.num('pot', 0), x = X(R.pot[0]); if (!s.hands.some(h => h.k === 'pot') && s.tables.some(T => T.g && T.g.food.some(f => f.st === 'pour'))) this.dash(c, x - 16, this.Y(31), 32, 36, '#c87a10'); if (n) this.badge(c, n, x + 13, this.Y(33)); } { const n = this.num('window', 0), x = X(R.win[0]); if (n) this.badge(c, n, x, this.Y(66)); if (s.hands.some(h => h.k === 'dirty') && !s.job) this.dash(c, x - 57, this.Y(19), 114, 63, '#ffe14a'); }
    for (const T of s.tables) if (this.seen(T.x) && (!T.g || T.g.P.some(p => p.seat2 || T.g.up))) this.ask(c, T, X(T.x), this.Y(T.cap > 1 ? 58 : 50));
    s.waiting().forEach((g, i) => { if (g.held || !this.seen(Q[i]) || Math.abs(g.P[0].x - Q[i]) > 16) return; const x = X(Q[i]), W = 44, px = Math.round(clamp(x - W / 2, 2, G.AW)), y = Math.round(this.Y(73)), on = this.pick === g; this.bubble(c, px, y - 14, W, 11, g.up ? '#ffb0a4' : on ? '#ffe14a' : '#fffdf6', x); if (g.up) { c.fillStyle = '#d8281e'; c.fillRect(px + 3, y - 11, Math.round((W - 6) * clamp(g.up / 6, 0, 1)), 5); } else this.hearts(c, px + W / 2, y - 11.5, g.h); });
    const L = this.chips(); for (const q of L) this.chip(c, q); for (const right of [false, true]) if (L.some(q => q.right === right)) c.drawImage(this.pin(right), right ? G.AW - 5 : 0, this.ry + 13);
    if (hot && s.fits(pk, hot)) this.note = [s.fits(pk, hot), this.t + .2]; this.tray(c); const hint = this.hint(); this.noStripTalk = !!(this.note && this.t < this.note[1]) || !!this.pick; this.front(c, info.title, 0, hint); this.count(c);
  }
  count(c) { const G = this.G, s = this.sim, t = G.top; text(c, s.done + ' / ' + s.n, G.AW - 5, t + 11.5, { px: 8.9, align: 'right', color: '#fff' }); }
  dash(c, x, y, w, h, col) { x = Math.round(x); y = Math.round(y); const o = this.rm ? 0 : Math.floor(this.t * 9) % 6, P = 2 * (w + h); c.fillStyle = col; for (let i = 0; i < P; i++) { if ((i + o) % 6 > 3) continue; const a = i < w ? [i, 0] : i < w + h ? [w - 1, i - w] : i < 2 * w + h ? [2 * w + h - 1 - i, h - 1] : [0, P - 1 - i]; c.fillRect(x + a[0], y + a[1], 1, 1); } }
  // your two hands, what you've made, and how many of the same thing in a row. Nothing here is for touching
  tray(c) {
    const G = this.G, s = this.sim, y = this.by; c.fillStyle = '#22285a'; c.fillRect(0, y, G.AW, G.AH - y); c.fillStyle = INK; c.fillRect(0, y, G.AW, 1);
    for (let i = 0; i < 2; i++) { const x = this.F.left ? G.AW - 4 - 28 - i * 31 : 4 + i * 31, h = s.hands[i]; box(c, x, y + 4, 28, 20, h ? '#fffdf6' : '#3b4280'); if (h) this.icon(c, h.k === 'plate' ? 'plate_' + h.d : h.k === 'pot' ? 'pot_half' : 'plate_dirty', x + 14, y + 14, h.k === 'pot' ? 1.5 : 2); else { c.fillStyle = '#6a72b8'; for (const [a, b, w, q] of [[8, 9, 6, 6], [8, 6, 1, 3], [10, 5, 1, 4], [12, 6, 1, 3], [6, 10, 2, 2]]) c.fillRect(x + a + 3, y + 4 + b, w, q); } }
    const X = this.F.left ? 6 : G.AW - 6, al = this.F.left ? 'left' : 'right', n = s.chain.n; text(c, H('tips') + ' $' + s.tips, X, y + 12, { px: 8.9, align: al, color: '#ffe9a0' }); if (n > 1) text(c, n + ' ' + H('row'), X, y + 22, { px: 7.111, align: al, color: this.rowT > 0 ? '#fff' : '#a8f08c' });
  }
}
// the tips aren't yours to keep: they go to whoever's on the shift
export const closing = () => ({ who: null, face: null, text: told('waitress', 'told', 'jar') });
