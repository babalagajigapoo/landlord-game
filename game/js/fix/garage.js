// garage: one file (Kip, thirteen repairs): Sawyer's garage_sim.js (the rules) then garage.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly, line } from './pix.js';
// Hold That Door, the game itself with no pictures: pull the chain down and the door goes up. Let go to get a new grip and it sinks. The car goes when there's room for the next bit of it, and it's got things on the roof.
export const MAX = 66, LEN = 86, K = .17;      // K: how much door you get for a pull. (Finch) shorter lifts, and it drops faster (sink, grow), by Kelly's note
const LV = [{ sink: 14, grow: 43, tire: 5, car: 6.5, stops: 0, par: 25, load: 0 }, { sink: 14.5, grow: 44, tire: 5, car: 6.8, stops: 1, par: 29, load: 1 }, { sink: 15, grow: 45, tire: 5, car: 7, stops: 2, par: 32, load: 2 }];
// things people tie on a roof: how long, how tall
export const LOADS = { boxes: [18, 14], lamp: [7, 24], couch: [30, 16], chair: [13, 18], mattress: [38, 8], plant: [9, 21], rug: [36, 6], trunk: [20, 10] };

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.first = !!o.first; const q = this.q = LV[L]; this.t = 0; this.ev = []; this.over = false; this.h = 3; this.v = 0; this.held = false; this.pull = 0; this.gone = 0; this.x = 0; this.wait = 0; this.go = false; this.bonks = 0; this.cool = 0; this.slip = 0; this.rope = 0; this.st = 'up';
    // the car, tail to nose, with what's tied on top
    this.load = q.load === 2 ? r.pick([['chair', 'mattress'], ['couch', 'lamp'], ['lamp', 'trunk', 'plant'], ['boxes', 'couch'], ['plant', 'mattress']]) : q.load ? r.pick([['mattress'], ['boxes', 'trunk'], ['couch'], ['rug', 'lamp'], ['chair', 'boxes']]) : [r.pick(['rug', 'trunk'])]; if (r() < .5) this.load.reverse(); const w = this.load.reduce((a, k) => a + LOADS[k][0], 0), gap = this.load.length > 1 ? Math.min(9, (54 - w) / (this.load.length - 1)) : 0; let x = 10 + Math.max(0, (52 - w - gap * (this.load.length - 1)) / 2); this.on = this.load.map(k => { const e = { k, x: Math.round(x), w: LOADS[k][0], h: LOADS[k][1] }; x += e.w + gap; return e; });
    this.H = Array.from({ length: LEN }, (_, i) => { let h = i < 12 ? 21 : i < 17 ? 21 + (i - 12) * 2 : i < 52 ? 31 : i < 62 ? 31 - (i - 52) * 1.1 : i < LEN - 3 ? 20 : 16; for (const e of this.on) if (i >= e.x && i < e.x + e.w) h = Math.max(h, 32 + e.h); return h; });
    this.stops = Array.from({ length: q.stops }, (_, i) => LEN * (.25 + (i + r()) * .55 / Math.max(1, q.stops)));
  }
  say(...e) { this.ev.push(e); }
  // how high the bit of car from a to b (px from the nose) stands
  need(a, b) { let m = 0; for (let i = Math.floor(a); i <= b; i++) { const k = LEN - 1 - i; if (k >= 0 && k < LEN) m = Math.max(m, this.H[k]); } return m; }
  grab(on) { if (this.over) on = false; if (on && !this.held) this.say('grab'); if (!on && this.held) this.say('drop'); this.held = on; if (on) this.v = 0; }
  // d: how far the chain was pulled down
  tug(d) { if (this.held && d > 0) this.pull += d; }
  step(dt) {
    if (this.over) return; const q = this.q; this.t += dt; this.cool -= dt; const h0 = this.h; if (this.held) { const m = 210 * dt, d = Math.min(this.pull, m); if (this.pull > m * 2.4) { this.slip += dt; if (this.slip > .12) { this.slip = -1.2; this.say('slip'); } } else this.slip = Math.min(this.slip + dt * .2, 0); this.pull = Math.max(0, Math.min(this.pull - d, m)); this.h += d * K; this.rope += d; if (d < .02) this.h -= q.tire * dt; this.v = 0; } else { this.pull = 0; this.v = Math.min(this.v + q.grow * dt, 42); this.h -= (q.sink + this.v) * dt; } this.h = clamp(this.h, 0, MAX); if (this.h <= 0 && h0 > .5) this.say('floor');
    const on = this.need(this.x - 3, this.x + 2), next = this.need(this.x - 2, this.x + 8); this.next = next;
    if (this.h < on) { if (this.cool <= 0 && this.x > 0) { this.bonks++; this.cool = 1.1; this.v = 0; this.say('bonk', this.bonks); } this.h = Math.max(this.h, on - 1); }
    if (this.stops.length && this.x > this.stops[0]) { this.stops.shift(); this.wait = this.r.span(1.1, 1.9); this.say('wait'); } if (this.wait > 0) { this.wait -= dt; this.go = false; if (this.wait <= 0) this.say('ready'); }
    else { const ok = this.h >= next + (this.go ? 1.5 : 4) && this.t > .8; if (ok && !this.go) this.say(this.x ? 'roll' : 'start'); if (!ok && this.go) this.say('brake'); this.go = ok; if (ok) this.x += q.car * dt; }
    if (this.x > LEN + 6) { this.over = true; this.say(this.bonks > 2 ? 'okay' : 'good'); } else if (this.t > 70) { this.over = true; this.say('bad'); }
  }
  score() { const out = this.x > LEN + 5, slow = Math.max(0, this.t - this.q.par); let q = out ? Math.max(29, 100 - this.bonks * 13 - slow * 2) : this.x / LEN * 16; return done(q, this.level, 'The garage door', [['The car', out ? 'Out' : 'Still in there'], ['Times the door came down on it', this.bonks ? '' + this.bonks : 'None'], ['How long it took', Math.round(this.t) + ' seconds']], this.bonks, { marks: { bonks: out && this.bonks > 0, slow: out && slow > 5, clean: out && !this.bonks } }); }
}
// Hold That Door. One chain, one heavy door, one car with a lot on it. (The game without pictures is garage_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['garage_loop', 'thump', 'clunk_deep', 'latch', 'car_idle', 'car_pass', 'van', 'bump', 'swing', 'tap', 'chain_pull_1', 'chain_pull_2', 'gate_1', 'gate_2', 'gate_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'garage', title: 'Hold That Door', kind: 'day', go: 'Grab the chain', done: 'And the car is out', undone: 'Still parked', ghost: true, best: BEST,
  blurb: "The spring's gone. For now, you're the spring.",
  steps: ['Pull the chain down, nice and long. The door goes up.', 'It sinks when you let go. Keep it over the car till the car is out.'],
  pause: 'You are still holding it. Somehow.',
};
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); const G = this.G; this.top = G.top + 17 + STRIP; this.gy = G.bottom - 58; this.lin = this.gy - 70; this.py = this.top + 13; this.dx = 50; this.rx = G.AW - 24; this.pt = {}; this.hy = Math.round((this.py + this.gy) / 2) - 14; }
  X(x) { return this.F.left ? this.G.AW - x : x; }
  begin() { this.tell('start'); }
  down(x, y) { const s = this.sim; if (s.over || y < this.top) return; if (Math.abs(x - this.X(this.rx)) > 30) { this.miss = this.t; return; } this.hold = { x, y, ly: y }; this.hy = y; s.grab(true); this.drain(); }
  move(x, y) { const h = this.hold, s = this.sim; if (!h) return; const d = y - h.ly; if (d > 0) s.tug(d); h.ly = y; this.hy = y; }
  up() { if (!this.hold) return; this.hold = null; this.sim.grab(false); this.drain(); }
  hear([k, a]) {
    const s = this.sim, m = this.G.AW / 2; if (k === 'grab') { Snd.play('latch', { vol: .3 }); buzz(10); } else if (k === 'drop') Snd.play('swing', { vol: .2 });
    else if (k === 'slip') { this.pop('Slow and long.', m, this.lin - 14, '#ffe9a0', .9); }
    else if (k === 'floor') { Snd.play('thump', { vol: .5 }); buzz(12); }
    else if (k === 'bonk') { Snd.play('clunk_deep', { vol: .8 }); Snd.play('bump', { vol: .6 }); buzz([40, 30, 40]); this.jolt && this.jolt(3); this.bk = this.t; this.pop('Clunk!', this.X(this.dx + 22), this.lin + 22, '#ffb0a0', 1); if (a < 4) this.tell('bonk'); }
    else if (k === 'start') { Snd.play('van', { vol: .5 }); this.pop('Room to go!', m, this.lin - 14, '#b8f0a8', 1); this.tell('go'); }
    else if (k === 'brake') { this.pop('Higher!', m, this.lin - 14, '#ffe9a0', .8); } else if (k === 'wait') { this.pop('Mirrors...', m, this.lin - 14, '#ffe9a0', 1.1); this.tell('wait'); }
    else if (k === 'good' || k === 'okay' || k === 'bad') { this.hold = null; this.outro = 2.8; this.endT = this.t; if (k !== 'bad') { Snd.play('car_pass', { vol: .5 }); buzz([20, 40, 60]); this.pop('Clear! Let it down.', m, this.lin - 14, '#b8f0a8', 1.4); } this.tell(ENDS[s.score().fix], { now: true, stay: 2.8 }); }
  }
  step(dt) {
    const s = this.sim, r0 = s.rope; this.tick(dt); s.step(dt); this.drain(); if (s.over && s.h > 0) s.h = Math.max(0, s.h - dt * 26); const mv = s.rope - r0 > .05; this.pt.r = (this.pt.r || 0) + s.rope - r0; if (this.pt.r > 34) { this.pt.r = 0; Snd.play('chain_pull', { vol: .5 }); Snd.play('gate', { vol: .16 }); } Snd.loop('garage_loop', mv && !s.over ? .35 : 0); // nobody sits behind a shut door with the engine on: it starts once there's room to go, and stops if the round is lost
    const run = s.x > 0 && !s.over; Snd.loop('car_idle', !run ? 0 : s.go ? .3 : .18);
    if (s.go && run && !this.rm && this.r() < dt * 6) { const x = this.X(this.dx + s.x - LEN - 2); this.bits.burst(1, x, this.gy - 5, () => ({ vx: (this.F.left ? 1 : -1) * 8, vy: -5, g: -4, w: 2, h: 2, c: '#8a86a8', life: .7 })); }
  }
  // ---------------------------------------------------------------- pictures
  draw(c) { const G = this.G, s = this.sim; this.keep.draw(c, G.AW + '|' + G.AH + this.F.left, G.AW + 1, G.AH + 1, d => { if (this.F.left) { d.translate(Math.round(G.AW), 0); d.scale(-1, 1); } this.back(d); }); c.save(); if (this.F.left) { c.translate(Math.round(G.AW), 0); c.scale(-1, 1); } this.scene(c); c.restore(); const hint = s.over ? '' : this.miss && this.t - this.miss < 1.6 ? 'Grab the chain.' : this.hold && this.hold.ly > this.gy + 14 ? 'Let go, and grab it higher.' : s.x === 0 ? s.t < 9 || this.idle > 2 ? 'Pull the chain down. Long pulls.' : '' : s.go ? '' : 'Get it over the yellow line.'; this.front(c, 'Hold That Door', s.over ? 3 : s.x > LEN * .5 ? 2 : s.x > 0 ? 1 : 0, hint); }
  car(c, x) {
    const s = this.sim, L = this.lv = s.level, C = [['#e07a5a', '#c05a44', '#f09c78'], ['#6a9ad0', '#4a78b0', '#8ab8e8'], ['#e0b850', '#c09438', '#f0d078']][L], y = this.gy, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(x + a), Math.round(y - b), Math.round(w), Math.round(h)); }, bob = s.go && !(s.over && s.x <= LEN) && !this.rm && Math.floor(this.t * 12) % 2 ? 1 : 0; y;
    for (let i = 0; i < LEN; i++) { const h = Math.round(i < 12 ? 21 : i < 17 ? 21 + (i - 12) * 2 : i < 52 ? 31 : i < 62 ? 31 - (i - 52) * 1.1 : i < LEN - 3 ? 20 : 16) + 0; r(i, h - bob + 1, 1, h - 4, INK); } for (let i = 1; i < LEN - 1; i++) { const h = Math.round(i < 13 ? 20 : i < 18 ? 20 + (i - 13) * 2 : i < 52 ? 30 : i < 61 ? 30 - (i - 52) * 1.1 : i < LEN - 3 ? 19 : 15); r(i, h - bob + 1, 1, h - 6, C[0]); r(i, h - bob + 1, 1, 1, C[2]); } r(1, 9 - bob, LEN - 2, 4, C[1]); r(18, 27 - bob, 15, 8, INK); r(36, 27 - bob, 17, 8, INK); r(19, 26 - bob, 13, 6, '#8ac4dc'); r(37, 26 - bob, 14, 6, '#8ac4dc'); r(38, 26 - bob, 3, 6, '#c4e6f0'); r(34, 18 - bob, 1, 12, C[1]); r(37, 15 - bob, 4, 1, INK); r(LEN - 5, 16 - bob, 3, 4, '#fff0b0'); r(1, 17 - bob, 3, 4, s.go ? '#a83a3a' : '#ff5a4a'); r(0, 8 - bob, LEN, 2, '#5a5a70');
    for (const w of [16, 69]) { disc(c, x + w, y - 5, 7, 7, INK); disc(c, x + w, y - 5, 4, 4, '#9a9ab0'); const a = this.rm ? 0 : s.x * .25; for (const q of [0, 2.1, 4.2]) c.fillStyle = INK, c.fillRect(Math.round(x + w + Math.cos(a + q) * 2.5), Math.round(y - 5 + Math.sin(a + q) * 2.5), 1, 1); }
    for (const e of s.on) this.thing(c, x + e.x, y - 32 + 1 - bob, e); const a = s.on[0].x, b = s.on[s.on.length - 1]; c; r(a, 33 - bob, b.x + b.w - a, 1, INK);
  }
  thing(c, x, y, e) {
    const r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(x + a), Math.round(y - b), Math.round(w), Math.round(h)); }, W = e.w, H = e.h, B = (a, b, w, h, k, l) => { r(a, b, w, h, INK); r(a + 1, b - 1, w - 2, h - 2, k); if (l) r(a + 1, b - 1, w - 2, 1, l); };
    if (e.k === 'boxes') { B(0, H, 11, 8, '#d8a468', '#ecc088'); B(0, 7, 18, 7, '#c8925a', '#e0b07a'); r(8, 6, 2, 5, '#f0dcae'); r(5, H - 1, 2, 6, '#f0dcae'); } else if (e.k === 'trunk') { B(0, H, W, H, '#7a5a8a', '#987aa8'); r(W / 2 - 1, H - 4, 3, 3, '#ffd84a'); r(4, H, 1, H, INK); r(W - 5, H, 1, H, INK); }
    else if (e.k === 'lamp') { B(0, H, 7, 9, '#ffe08a', '#fff4c0'); r(3, H - 9, 1, H - 9, INK); r(1, 2, 5, 2, INK); } else if (e.k === 'plant') { B(1, 8, 7, 8, '#c86a4a', '#e08a68'); for (const [a, b] of [[0, 13], [4, 13], [2, 17], [1, H], [5, H - 2], [4, 10]]) { r(a - 1, b, 5, 5, INK); r(a, b - 1, 3, 3, '#5aa850'); } }
    else if (e.k === 'couch') { B(0, 11, W, 9, '#5a9a8a', '#78b8a6'); B(2, H, W - 4, 9, '#5a9a8a', '#78b8a6'); r(W / 2, H - 1, 1, 7, INK); B(0, 11, 5, 9, '#4a8274'); B(W - 5, 11, 5, 9, '#4a8274'); r(2, 2, 2, 2, INK); r(W - 4, 2, 2, 2, INK); } else if (e.k === 'chair') { B(0, H, 4, H, '#b87848'); B(0, 9, W, 4, '#d09660'); r(W - 2, 6, 2, 6, INK); r(1, 14, 2, 1, INK); } else if (e.k === 'mattress') { B(0, H, W, H, '#e8ecf8', '#ffffff'); for (let i = 5; i < W - 3; i += 6) r(i, H - 3, 1, 2, '#a8b0d0'); r(9, H, 1, H, INK); r(W - 10, H, 1, H, INK); } else { B(0, H, W, H, '#c85a78', '#e07a94'); r(1, H - 3, 3, 3, '#8a3a54'); r(10, H, 1, H, INK); r(W - 9, H, 1, H, INK); }
  }
  // a chain along P, link by link, every other one turned on edge. at: how far it has moved
  chain(c, P, at) {
    const r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(a, b, w, h); }, Q = [[], []]; let left = ((at % 8) + 8) % 8, n = 0; for (let i = 1; i < P.length; i++) { const [a, b] = P[i - 1], [x, y] = P[i], l = Math.hypot(x - a, y - b); let d = left; for (; d < l; d += 4, n++) Q[n & 1].push([Math.round(a + (x - a) * d / l), Math.round(b + (y - b) * d / l), x !== a && Math.abs(y - b) < 9 && y !== b ? 2 : Math.abs(y - b) >= Math.abs(x - a) ? 1 : 0]); left = d - l; }
    const one = (x, y, up, w, l, k) => up === 1 ? r(x - w, y - l, w * 2, l * 2 + 1, k) : r(x - l, y - w, l * 2 + 1, w * 2, k);
    for (const A of Q) for (const [x, y, up] of A) if (up === 2) { disc(c, x, y, 3.5, 3.5, INK); disc(c, x, y, 2.5, 2.5, '#e4e2f0'); if (A === Q[0]) r(x - 1, y - 1, 2, 2, INK); }      // round the bottom of the loop
    for (const [x, y, up] of Q[0]) if (up < 2) { one(x, y, up, 3, 3, INK); one(x, y, up, 2, 2, '#c4c2d6'); up ? r(x - 2, y - 2, 1, 5, '#f6f4fc') : r(x - 2, y - 2, 5, 1, '#f6f4fc'); one(x, y, up, 1, 1, INK); } for (const [x, y, up] of Q[1]) if (up < 2) { one(x, y, up, 1, 3, '#a4a2bc'); up ? r(x - 1, y - 3, 1, 7, '#e4e2f0') : r(x - 3, y - 1, 7, 1, '#e4e2f0'); }
  }
  scene(c) {
    const s = this.sim, T = this.t, G = this.G, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, gy = this.gy, dx = this.dx, ex = s.over && s.x > LEN ? Math.min(90, (T - this.endT) * 60) : 0; this.car(c, dx + s.x + ex - LEN);
    // the wall over the door, then the door, seen from the side
    const db = gy - s.h, dt_ = db - 70; r(dx - 4, this.lin - 68, 9, 68, '#2a2238'); const hot = this.bk && T - this.bk < .35; r(dx - 3, Math.max(dt_, this.lin - 67), 7, db - Math.max(dt_, this.lin - 67), INK); for (let i = 0; i < 5; i++) { const y = dt_ + i * 14; if (y + 13 < this.lin - 66) continue; const a = Math.max(y + 1, this.lin - 66); r(dx - 2, a, 5, y + 13 - a, hot ? '#ff9a7a' : '#f0e8d8'); r(dx + 1, a, 2, y + 13 - a, hot ? '#e07a5a' : s.level === 2 ? '#c09070' : '#c8bcac'); } r(dx - 3, db - 2, 7, 2, INK); r(dx - 6, this.lin - 1, 13, 3, INK); r(dx - 7, this.lin - 68, 3, 70, '#6e6a80'); r(dx + 5, this.lin - 68, 3, 70, '#6e6a80'); r(dx + 6, this.lin - 68, 1, 70, '#9a96ac');
    // how high it has to be for the next bit
    if (!s.over) { const n = Math.min(MAX, (s.next || 20) + 4), ok = s.h >= n - 2, y = gy - n; for (let i = -14; i < 16; i += 5) r(dx + i, y, 3, 2, ok ? '#8ae07a' : this.rm || Math.floor(T * 5) % 2 ? '#ffe04a' : '#ffb03a'); if (!ok) { r(dx + 17, y - 2, 1, 5, '#ffe04a'); r(dx + 18, y - 1, 1, 3, '#ffe04a'); r(dx + 19, y, 1, 1, '#ffe04a'); } }
    // the chain hoist: one chain from the door up over two wheels, and the loop you pull, down one side and back up the other
    const rx = this.rx, py = this.py, w = this.hold || this.rm ? 0 : Math.sin(T * 2.2) * 1.5, lo = G.bottom - 34, hy = clamp(this.hy, py + 16, lo - 2), sy = Math.max(dt_, py); this.chain(c, [[rx + 5, py], [rx + 5 + w, lo], [rx + 3 + w, lo + 4], [rx + w, lo + 6], [rx - 3 + w, lo + 4], [rx - 5 + w, lo], [rx - 5, py]], s.rope); this.chain(c, [[dx + 1, sy], [dx + 1, py - 4], [rx, py - 4]], dt_ - sy); for (const x of [dx + 3, rx]) { disc(c, x, py, 7, 7, INK); disc(c, x, py, 6, 6, '#8a88a0'); disc(c, x, py, 3, 3, '#c8c6d8'); const a = s.rope * .16; r(x + Math.cos(a) * 4 - 1, py + Math.sin(a) * 4 - 1, 2, 2, INK); r(x - Math.cos(a) * 4 - 1, py - Math.sin(a) * 4 - 1, 2, 2, INK); }
    if (this.hold) for (const [o, k] of [[1, INK], [0, '#ffd8a8']]) { disc(c, rx + 5, hy - 3, 6 + o, 4 + o, k); disc(c, rx + 5, hy + 5, 6 + o, 4 + o, k); } else if (!s.over) { const y = clamp(this.py + 34, 0, gy); disc(c, rx + 5, y, 5, 5, INK); disc(c, rx + 5, y, 4, 4, '#ffe04a'); disc(c, rx + 5, y, 2, 2, '#8e8ca6'); }
    if (this.hold && !s.over && !this.rm && s.t < 6) { const y = hy + 14 + Math.floor(T * 6) % 4; poly(c, [[rx + 5, y + 6], [rx, y], [rx + 11, y]], '#ffe04a'); }
  }
  back(c) {
    const G = this.G, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), dx = this.dx, gy = this.gy, lin = this.lin, L = this.sim.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
    r(0, 0, Wd, Hh, '#a4d8ee'); disc(c, 98, t + 44, 13, 5, '#e8f6ff'); disc(c, 91, t + 40, 7, 5, '#e8f6ff'); disc(c, 82, gy - 6, 14, 18, '#5a9a4c'); disc(c, 118, gy - 4, 17, 24, '#4a8a44'); r(dx + 8, gy - 12, Wd, 12, '#fff4e0'); for (let x = dx + 10; x < Wd; x += 7) r(x, gy - 18, 5, 18, INK), r(x + 1, gy - 17, 3, 17, '#fff4e0'); r(dx, gy - 1, Wd, Hh, INK); r(dx, gy, Wd, Hh, '#b4b0b8'); for (let i = 0; i < 40; i++) r(dx + 8 + (i * 31) % 80, gy + 4 + (i * 17) % 54, 2, 1, i % 2 ? '#a09ca8' : '#c8c4cc'); r(dx + 40, gy, 1, Hh, '#8e8a98');
    // inside, cut open
    r(0, t, dx, gy - t, '#5a4e6a'); for (let y = t + 8; y < gy; y += 9) r(0, y, dx, 1, '#4e4360'); r(0, t, dx + 8, 6, INK); r(0, t + 1, dx + 7, 4, '#8a5a40'); for (const y of [lin - 34, lin + 2]) { r(2, y, 36, 4, INK); r(3, y + 1, 34, 2, '#b07848'); } const jar = (x, y, w, h, k) => { r(x, y - h, w, h, INK); r(x + 1, y - h + 1, w - 2, h - 1, k); }; jar(4, lin - 34, 9, 10, '#d8a468'); jar(15, lin - 34, 6, 8, '#6ab0a0'); jar(23, lin - 34, 12, 13, '#c86a5a'); jar(6, lin + 2, 7, 11, '#e0c060'); jar(16, lin + 2, 14, 8, '#7a8ac0'); r(6, lin + 14, 1, 14, INK); r(4, lin + 14, 5, 3, INK); r(22, lin + 12, 2, 16, '#b07848'); r(19, lin + 26, 8, 6, '#9a98b0'); r(0, gy - 1, dx, Hh, INK); r(0, gy, dx, Hh, '#8a8496'); for (let i = 0; i < 8 + L * 6; i++) { r((i * 23) % (dx - 6), gy + 6 + (i * 13) % 44, 4, 1, '#746e82'); }
    r(dx - 7, t + 6, 15, lin - t - 6, INK); r(dx - 6, t + 6, 13, lin - t - 7, L === 2 ? '#b89a88' : '#e8c89a'); for (let y = t + 10; y < lin - 1; y += 6) r(dx - 6, y, 13, 1, L === 2 ? '#9a7e70' : '#ccaa7c');
  }
  show() { const s = this.sim; if (s.over || this.hold) return null; const x = this.X(this.rx + 5), a = this.py + 34; return { step: 'pull', live: false, wait: s.x || s.t > 8 ? 2.5 : 1, path: [[x, a], [x, this.gy + 6]] }; }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
