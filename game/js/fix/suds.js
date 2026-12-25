// suds: one file (Kip, thirteen repairs): Sawyer's suds_sim.js (the rules) then suds.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, Keep, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, rim, poly, line } from './pix.js';
// Too Much Soap, the game itself with no pictures: somebody put dish soap in the dishwasher. Foam pours out of the door and piles up on the kitchen floor.
// It hiccups giant bubbles that drift off and splat somewhere, and a rubber duck that likes the drain and plugs it.
// The foam is a grid of heaps. A squeegee pushes what's in front of it. What reaches the drain goes down it. What reaches the rug, the outlet strip or the edge is a mess
export const C = 6, PI = Math.PI;
// rate: how fast it foams. time: how long before it runs dry. gap: seconds between hiccups. bub: giant bubbles a hiccup. ducks: when each one comes out, as a part of the time
const LV = [{ rate: 490, amt: 36, time: 30, w: 14, drain: 12, gap: 3, bub: [2, 4], ducks: [.22, .62], grace: 5, cost: 2.6 }, { rate: 540, amt: 38, time: 33, w: 14, drain: 12, gap: 3, bub: [2, 4], ducks: [.2, .55], grace: 6, cost: 2.6 }, { rate: 590, amt: 40, time: 36, w: 14, drain: 12, gap: 2.8, bub: [2, 4], ducks: [.18, .5], grace: 7, cost: 2.6 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; this.q = LV[L];
    this.t = 0; this.ev = []; this.over = false; this.x0 = Math.round((G.AW - 114) / 2); this.y0 = Math.round(G.top + 37 + Math.max(58, (G.bottom - G.top) * .27)); this.nx = 19; this.ny = Math.floor((G.bottom - 48 - this.y0) / C); this.W = this.nx * C; this.H = this.ny * C;
    this.f = new Float32Array(this.nx * this.ny); this.door = [this.W * (o.left ? .62 : .38) + r.span(-6, 6), 0]; this.drain = [this.W * (o.left ? r.span(.22, .42) : r.span(.58, .78)), this.H * r.span(.5, .66)]; this.out = 0; this.gone = 0; this.lost = 0; this.wet = { l: 0, r: 0, b: 0 }; this.S = null; this.peak = 0; this.bubs = []; this.ducks = []; this.plug = false; this.popped = 0; this.next = 3.2; this.hic = 0; this.off = false; this.big = 0;
  }
  say(...e) { this.ev.push(e); }
  // the screen got shorter or taller: the same floor and the same suds, squeezed or stretched to fit
  fit(G) {
    this.x0 = Math.round((G.AW - 114) / 2); this.y0 = Math.round(G.top + 37 + Math.max(58, (G.bottom - G.top) * .27)); const n = this.nx, m0 = this.ny, m = Math.max(8, Math.floor((G.bottom - 48 - this.y0) / C)); if (m === m0) return; const f = new Float32Array(n * m), k = m / m0;
    for (let j = 0; j < m0; j++) for (let q = 0; q < 8; q++) { const J = Math.min(m - 1, Math.floor((j + (q + .5) / 8) * k)); for (let i = 0; i < n; i++) f[J * n + i] += this.f[j * n + i] / 8; }
    this.f = f; this.ny = m; this.H = m * C; this.drain[1] *= k; for (const d of this.ducks) d.y *= k; for (const b of this.bubs) { b.y *= k; b.y0 *= k; b.y1 *= k; }
  }
  at(x, y) { const i = Math.floor(x / C), j = Math.floor(y / C); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? 0 : this.f[j * this.nx + i]; }
  grab(x, y) { if (this.over) return false; this.S = { x: x - this.x0, y: y - this.y0, tx: x - this.x0, ty: y - this.y0, a: PI / 2, push: 0 }; return true; }
  to(x, y) { if (this.S) { this.S.tx = x - this.x0; this.S.ty = y - this.y0; } }
  drop() { this.S = null; }
  // everything under the blade moves on ahead of it
  shove(x, y, ux, uy) {
    const w = this.q.w, n = this.nx, m = this.ny, i0 = Math.floor((x - w - 6) / C), i1 = Math.ceil((x + w + 6) / C), j0 = Math.floor((y - w - 6) / C), j1 = Math.ceil((y + w + 6) / C); let moved = 0; const L = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= n || j >= m) continue; const k = j * n + i; if (this.f[k] < .02) continue; const dx = (i + .5) * C - x, dy = (j + .5) * C - y, a = dx * ux + dy * uy, b = Math.abs(-dx * uy + dy * ux); if (a > -5 && a < 5 && b < w) L.push([k, i, j, this.f[k] * .8]); }
    for (const [k, i, j, v] of L) { this.f[k] -= v; moved += v; const X = (i + .5) * C + ux * 8, Y = (j + .5) * C + uy * 8; this.put(X, Y, v); } return moved;
  }
  put(x, y, v) { const D = this.drain; if (!this.plug && Math.hypot(x - D[0], y - D[1]) < this.q.drain + 2) { this.gone += v; this.gulp = (this.gulp || 0) + v; return; } const X = x / C - .5, Y = y / C - .5, i = Math.floor(X), j = Math.floor(Y), u = X - i, w = Y - j; for (const [a, b, q] of [[i, j, (1 - u) * (1 - w)], [i + 1, j, u * (1 - w)], [i, j + 1, (1 - u) * w], [i + 1, j + 1, u * w]]) { if (b < 0) { this.f[clamp(a, 0, this.nx - 1)] += v * q; continue; } if (a < 0) this.spill('l', v * q); else if (a >= this.nx) this.spill('r', v * q); else if (b >= this.ny) this.spill('b', v * q); else this.f[b * this.nx + a] += v * q; } }
  spill(s, v) { this.lost += v; this.wet[s] += v; if ((this.sp = (this.sp || 0) + v) > 14) { this.sp = 0; this.say('spill', s); } }
  step(dt) {
    if (this.over) return; this.t += dt; const q = this.q, S = this.S, n = this.nx, m = this.ny, f = this.f;
    this.float(dt); if (S) { const dx = S.tx - S.x, dy = S.ty - S.y, d = Math.hypot(dx, dy); S.push = 0; if (d > .3) { const full = S.load || 0, v = Math.min(d, (230 - Math.min(110, full * 1.5)) * dt), ux = dx / d, uy = dy / d, k = Math.max(1, Math.ceil(v / 2)); let got = 0; for (let i = 0; i < k; i++) { S.x += ux * v / k; S.y += uy * v / k; got += this.shove(S.x, S.y, ux, uy); this.nudge(S.x, S.y, ux, uy); } S.x = clamp(S.x, -2, this.W + 2); S.y = clamp(S.y, 0, this.H + 2); let da = Math.atan2(uy, ux) - S.a; da -= Math.round(da / PI / 2) * PI * 2; S.a += da * Math.min(1, dt * 16); S.push = got / k; } S.load = (S.load || 0) * .9 + S.push * .1; }
    // the machine keeps burping it out till it runs dry
    if (this.t < q.time) {
      const u = this.t / q.time; let v = q.rate * dt * (.72 + .55 * u) * (.75 + .5 * Math.sin(this.t * 2.3) ** 2) * Math.min(1, this.t / 1.2); if ((this.next -= dt) < 0) { this.next = q.gap * this.r.span(.8, 1.2); this.hic++; this.big = .5; v += q.rate * .3; const n = this.hic < 2 ? 0 : u > .6 ? q.bub[1] : q.bub[0]; for (let i = 0; i < n; i++) this.blow(i); this.say('burp', n); }
      while (this.ducks.length < q.ducks.length && u > q.ducks[this.ducks.length]) { this.ducks.push({ x: this.door[0], y: 8, vx: (this.W / 2 - this.door[0]) * .5, vy: 34, tired: 1.6, plug: false, gone: false, face: 1 }); this.say('duck', this.ducks.length); }
      this.out += v; for (let i = 0; i < 5; i++) this.put(this.door[0] + (i - 2) * 6, 3, v / 5); } else if (!this.off) { this.off = true; this.say('off'); } this.big = Math.max(0, this.big - dt);
    // foam settles: high heaps slide outwards, slowly
    for (let e = 0; e < 2; e++) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = f[k]; for (const [p, b] of [[i + 1 < n ? k + 1 : -1, 0], [j + 1 < m ? k + n : -1, 1]]) { if (p < 0) continue; const d = a - f[p]; if (Math.abs(d) > 1.6) { const z = (d - Math.sign(d) * 1.6) * Math.min(.24, dt * 3.4); f[k] -= z; f[p] += z; } } }
    for (let i = 0; i < n; i++) { const k = (m - 1) * n + i; if (f[k] > 2.2) { this.spill('b', f[k] - 2.2); f[k] = 2.2; } } for (let j = 0; j < m; j++) for (const [k, s] of [[j * n, 'l'], [j * n + n - 1, 'r']]) if (f[k] > 2.6) { this.spill(s, f[k] - 2.6); f[k] = 2.6; }
    const D = this.drain, R = q.drain + 7; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (f[k] <= 0) continue; const d = Math.hypot((i + .5) * C - D[0], (j + .5) * C - D[1]); if (d < R && !this.plug) { const z = Math.min(f[k], f[k] * dt * 7 + dt * .8); f[k] -= z; this.gone += z; this.gulp = (this.gulp || 0) + z; } else if (f[k] < (this.off ? .7 : .25)) f[k] = Math.max(0, f[k] - dt * (this.off ? .22 : .05)); }
    if (this.gulp > 22) { this.gulp = 0; this.say('gulp'); } let left = 0; for (const v of f) left += v; this.left = left; this.peak = Math.max(this.peak, left); this.full = this.cover();
    if (this.off && left < 9) { this.over = true; this.say('good'); } else if (this.t > q.time + 20) { this.over = true; this.say('late'); }
  }
  // a giant bubble: off it goes, and its shadow shows where it's coming down
  blow(i) { const r = this.r, D = this.drain; let x, y, n = 0; do { x = r.span(10, this.W - 10); y = r.span(this.H * .34, this.H - 8); } while (Math.hypot(x - D[0], y - D[1]) < 24 && ++n < 20); const R = r.span(7, 10); this.bubs.push({ x: this.door[0], y: 0, x0: this.door[0], y0: 0, x1: x, y1: y, t: -i * .35, T: r.span(2.8, 3.8), R, amt: R * (this.q.amt || 7), q: r() * 6 }); }
  splat(x, y, R, v) { for (let i = 0; i < 14; i++) { const a = this.r() * PI * 2, d = R * Math.sqrt(this.r()); this.put(clamp(x + Math.cos(a) * d, 3, this.W - 3), clamp(y + Math.sin(a) * d, 3, this.H - 3), v / 14); } this.out += v; }
  // bubbles drift, ducks drift. A duck goes where the foam pushes it, and down the slope of the floor to the drain
  float(dt) {
    const S = this.S, D = this.drain; for (const b of this.bubs) { b.t += dt; if (b.t < 0) continue; const k = b.t / b.T; b.x = b.x0 + (b.x1 - b.x0) * k + Math.sin(b.t * 2.6 + b.q) * 7 * Math.sin(k * PI); b.y = b.y0 + (b.y1 - b.y0) * k; b.h = Math.sin(Math.min(1, k) * PI) * 16 + (1 - k) * 8; if (S && b.t > .35 && Math.hypot(S.x - b.x, S.y - b.y) < b.R + 7) { b.dead = 1; this.popped++; this.splat(b.x, b.y, 5, b.amt * .15); this.say('pop', b.x, b.y - b.h); } else if (k >= 1) { b.dead = 1; this.splat(b.x, b.y, b.R + 4, b.amt); this.say('splat', b.x, b.y); } } this.bubs = this.bubs.filter(b => !b.dead);
    this.plug = false; for (const k of this.ducks) { if (k.gone) continue; k.tired = Math.max(0, k.tired - dt); const e = 7, gx = this.at(k.x + e, k.y) - this.at(k.x - e, k.y), gy = this.at(k.x, k.y + e) - this.at(k.x, k.y - e), dx = D[0] - k.x, dy = D[1] - k.y, d = Math.hypot(dx, dy) || 1, pull = k.tired ? 0 : d < 7 ? 0 : 42; k.vx += (clamp(-gx * 16, -40, 40) + dx / d * pull - k.vx * 1.6) * dt; k.vy += (clamp(-gy * 16, -40, 40) + dy / d * pull - k.vy * 1.6) * dt; if (d < 7 && !k.tired) { k.vx *= .8; k.vy *= .8; } k.x += k.vx * dt; k.y += k.vy * dt; if (!k.shoved) { k.x = clamp(k.x, 7, this.W - 7); k.y = clamp(k.y, 7, this.H - 6); } if (Math.abs(k.vx) > 3) k.face = k.vx < 0 ? -1 : 1; k.shoved = Math.max(0, (k.shoved || 0) - dt); if (k.x < 0 || k.x > this.W || k.y > this.H) { k.gone = true; k.plug = false; this.say('duckout', k); continue; } const was = k.plug; k.plug = d < 9 && !k.tired; if (k.plug && !was) this.say('plug'); if (k.plug) this.plug = true; }
  }
  // the blade takes a duck along. Off the edge of the floor and it's out of the way for good
  nudge(x, y, ux, uy) { for (const k of this.ducks) { if (k.gone) continue; const dx = k.x - x, dy = k.y - y, a = dx * ux + dy * uy, b = -dx * uy + dy * ux; if (a > -4 && a < 9 && Math.abs(b) < this.q.w + 3) { const go = 9.2 - a; k.x += ux * go; k.y += uy * go; k.vx = ux * 60; k.vy = uy * 60; k.shoved = .15; if (!k.tired) this.say('quack'); k.tired = 2.6; k.plug = false; } } }
  cover() { let n = 0; for (const v of this.f) if (v > .5) n++; return n / this.f.length; }
  score() {
    const all = this.over && this.off && this.left < 9.01, part = this.lost / Math.max(1, this.out), lf = (this.left || 0) / Math.max(1, this.out), slow = Math.max(0, this.t - this.q.time - (this.q.grace || 3)); let q = 100 - part * 170 - slow * (this.q.cost || 3.4); if (all) q = Math.max(q, part < .3 ? 26 : 13); else q = this.over ? Math.min(q - lf * 120, 40) : 0;
    const w = part < .015 ? 'None' : part < .08 ? 'A little' : part < .2 ? 'Some' : 'A lot', m = part < .015 ? 0 : part < .08 ? 1 : 2;
    return done(q, this.level, 'The dishwasher', [['Suds down the drain', Math.round(this.gone / Math.max(1, this.out) * 20) * 5 + '%'], ['Got past you', w], ['Left on the floor', lf < .04 ? all ? 'None' : 'A little' : lf < .15 ? 'A little' : 'Plenty'], ['Mopped up in', Math.round(this.t) + ' seconds']], m, { marks: { rug: this.wet.b > this.out * .03, wall: this.wet.l + this.wet.r > this.out * .03, slow: slow > 2, clean: all && part < .015, left: !all } });
  }
}
// Too Much Soap. The dishwasher's foaming at the mouth. Push it all down the floor drain. (The game without pictures is suds_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['washer_loop', 'gurgle', 'drain', 'plop', 'plop2', 'splash_floor', 'squeak', 'squeak2', 'click', 'sponge_1', 'sponge_2', 'suds_1', 'suds_2', 'suds_3', 'suds_wash_1', 'suds_wash_2'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'suds', title: 'Too Much Soap', kind: 'day', go: 'Grab the squeegee', done: 'The floor is dry', undone: 'Still foaming', ghost: true, best: BEST,
  blurb: 'Somebody put dish soap in the dishwasher. A lot of it.',
  steps: ['Push the suds to the drain. Pop the big bubbles before they land.', 'If the duck plugs the drain, shove it off the floor.'],
  pause: 'The suds hold still for you.',
};
// one bubble heap of every size, drawn once
const HEAP = []; const heap = k => { if (!HEAP[k]) { const R = 3 + k, q = document.createElement('canvas'); q.width = q.height = R * 2 + 3; const c = q.getContext('2d'), m = R + 1; disc(c, m, m, R, R, '#c6dcf2'); disc(c, m, m + 1, R - .6, R - 1, '#e6f1fc'); disc(c, m - .5, m + .8, R - 1.8, R - 1.8, '#ffffff'); if (R > 5) { disc(c, m + R * .35, m + R * .3, 2, 2, '#c4dcf4'); disc(c, m + R * .35, m + R * .3, 1, 1, '#f4faff'); } HEAP[k] = q; } return HEAP[k]; };
const DUCK = art(['....####.....', '...#yyyy#....', '..#yy#yyy#...', '..#yyyyyooo#.', '..#yyyyy##o#.', '#..#yyyy#.#..', '##yyyyyyy#...', '#yyyyyyyyy#..', '#yydddyyyy#..', '.#yyyyyyy#...', '..#######....'], { '#': INK, y: '#ffd84a', d: '#e0a020', o: '#f2813a' });
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.jit = Array.from({ length: sim.f.length }, () => [this.r.span(-1.8, 1.8), this.r.span(-1.8, 1.8), this.r()]); this.gl = 0; this.hump = null; this.wild = 0; this.outs = []; this.fl = []; this.up_ = 12; this.trail = []; }
  layout() { const s = this.sim, y = s.y0, H = s.H; this.hold = null; s.drop(); s.fit(this.G); this.top = this.G.top + 17 + STRIP; while (this.jit.length < s.f.length) this.jit.push([this.r.span(-1.8, 1.8), this.r.span(-1.8, 1.8), this.r()]); for (const o of this.outs) o.y += s.y0 + s.H - y - H; if (this.hump) this.hump[1] *= s.H / H; }
  begin() { this.tell('start'); }
  down(x, y) { const s = this.sim; if (s.over || y < this.top) return; s.grab(x, y - this.up_); this.hold = { x, y }; this.dist = 0; Snd.play('suds', { vol: .3 }); buzz(6); }
  move(x, y) { const h = this.hold; if (!h) return; this.dist += Math.hypot(x - h.x, y - h.y); h.x = x; h.y = y; this.sim.to(x, y - this.up_); if (this.dist > 34) { this.dist = 0; if (this.t - (this.mp || 0) > .28) { this.mp = this.t; Snd.play('sponge', { vol: .35 }); } } }
  up() { if (!this.hold) return; this.hold = null; this.sim.drop(); }
  burst(x, y, n) { this.bits.burst(n, x, y, () => ({ vx: this.r.span(-50, 50), vy: this.r.span(-50, 10), g: 60, w: this.r.pick([1, 2]), h: this.r.pick([1, 2]), c: this.r.pick(['#ffffff', '#c6dcf2', '#ffd0ec', '#c8f4e0']), life: .5 })); }
  hear([k, a, b]) {
    const s = this.sim, D = [s.x0 + s.drain[0], s.y0 + s.drain[1]]; if (k === 'gulp') { this.gl = .5; Snd.play('gurgle', { vol: .4 }); buzz(10); if (this.hold && this.t - (this.gp || -9) > 5) { this.gp = this.t; this.pop('Down it goes!', D[0], D[1] - 16, '#ffffff', .9); } }
    else if (k === 'pop') { Snd.play('plop', { vol: .35 }); buzz(12); this.burst(s.x0 + a, s.y0 + b, 12); if (s.popped === 1) this.pop('Pop!', s.x0 + a, s.y0 + b - 6, '#ffffff', .7); }
    else if (k === 'splat') { Snd.play('splash_floor', { vol: .4 }); buzz([10, 20, 20]); this.burst(s.x0 + a, s.y0 + b, 9); this.pop(['Splat!', 'Oh, come on.', 'Splat.'][this.r.int(0, 2)], s.x0 + a, s.y0 + b - 10, '#ffe9a0', .8); }
    else if (k === 'duck') { Snd.play('squeak2', { vol: .5 }); this.pop(a > 1 ? 'Another duck?' : 'Is that a duck?', this.G.AW / 2, s.y0 + 20, '#ffe04a', 1.6); }
    else if (k === 'plug') { Snd.play('squeak', { vol: .5 }); buzz([20, 30, 20]); this.pop('The duck plugged the drain!', this.G.AW / 2, D[1] - 16, '#ffb0a0', 1.5); }
    else if (k === 'quack') { Snd.play('squeak2', { vol: .4 }); buzz(8); }
    else if (k === 'duckout') { Snd.play('squeak', { vol: .5 }); this.outs.push({ x: clamp(s.x0 + a.x, 9, this.G.AW - 9), y: s.y0 + (a.y > s.H ? s.H + 14 : a.y), f: a.face }); this.pop('Bye, duck.', clamp(s.x0 + a.x, 30, this.G.AW - 30), s.y0 + Math.min(a.y, s.H - 14), '#b8f0a8', 1.2); }
    else if (k === 'burp') { Snd.play('suds_wash', { vol: .7 }); this.shake = .12 + Math.min(.2, s.hic * .025); buzz(16); if (!this.told) { this.told = 1; this.tell('burp'); } }
    else if (k === 'spill') { Snd.play('splash_floor', { vol: .5 }); buzz([20, 30, 20]); if (this.t - (this.sp || -9) > 1.6) { this.sp = this.t; const u = a === 'b'; this.pop(u ? 'The rug!' : 'Up the wall!', u ? s.x0 + s.W / 2 : a === 'l' ? 10 : this.G.AW - 10, u ? s.y0 + s.H - 8 : s.y0 + s.H * .5, '#ffb0a0'); this.tell('spill'); } }
    else if (k === 'off') { Snd.play('click', { vol: .7 }); this.pop("It's empty. Get the rest!", this.G.AW / 2, s.y0 + 16, '#ffe9a0', 1.8); }
    else if (k === 'good') { this.hold = null; this.outro = 2.8; Snd.play('drain', { vol: .7 }); buzz([20, 30, 60]); for (let q = 0; q < s.f.length; q++) if (s.f[q] > .12) this.burst(s.x0 + (q % s.nx + .5) * C, s.y0 + (Math.floor(q / s.nx) + .5) * C, 2); s.f.fill(0); this.pop(s.lost < s.out * .015 ? 'Not a bubble left.' : 'The floor is clean, anyway.', this.G.AW / 2, s.y0 + s.H / 2, '#b8f0a8', 1.9); this.tell(ENDS[s.score().fix], { now: true, stay: 2.8 }); }
    else if (k === 'late') { this.hold = null; this.outro = 3; this.lostT = this.t; this.shake = .2; this.pop('It lives here now.', this.G.AW / 2, s.y0 + 14, '#ffe9a0', 2.4); this.tell(ENDS[s.score().fix], { now: true, stay: 2.5 }); }
  }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); this.gl = Math.max(0, this.gl - dt); const on = !s.over && !s.off; Snd.loop('washer_loop', on ? .22 : 0); if (!s.over && (s.full || 0) > .06 && this.t > (this.sq || 0)) { this.sq = this.t + 1.5 - Math.min(.8, s.full); Snd.play('suds', { vol: clamp(s.full * .5, .05, .25) }); }
    // when it gets out of hand it piles up: one big heap, wherever there's the most
    const wild = s.over ? this.lostT != null : s.full > .4; this.wild = clamp(this.wild + (wild ? dt * 1.4 : -dt * 2), 0, 1); if (wild || this.hump) { const f = s.f, n = s.nx; let bx = 0, by = 0, w = 0; for (let j = 1; j < s.ny - 1; j++) for (let i = 1; i < n - 1; i++) { const v = Math.max(0, f[j * n + i] - .7) ** 2; bx += v * i; by += v * j; w += v; } if (w > 0) { const x = clamp((bx / w + .5) * C, 14, s.W - 14), y = clamp((by / w + .5) * C, 14, s.H - 14); if (!this.hump) this.hump = [x, y]; const k = Math.min(1, dt * 2.2); this.hump[0] += (x - this.hump[0]) * k; this.hump[1] += (y - this.hump[1]) * k; } if (this.wild <= 0) this.hump = null; }
    if (!this.rm) { if (on && this.r() < dt * 3 && this.fl.length < 14) this.fl.push({ x: s.x0 + s.door[0] + this.r.span(-14, 14), y: s.y0 - 4, r: this.r.pick([1, 2, 2, 3]), t: 0, l: this.r.span(1.5, 3), v: this.r.span(5, 12), q: this.r() * 6 }); if (s.S && s.S.load > .5 && this.r() < dt * 7) this.fl.push({ x: s.x0 + s.S.x + this.r.span(-10, 10), y: s.y0 + s.S.y - 4, r: this.r.pick([1, 1, 2]), t: 0, l: this.r.span(.6, 1.2), v: this.r.span(8, 16), q: this.r() * 6 }); } for (const b of this.fl) { b.t += dt; b.y -= b.v * dt; b.x += Math.sin(b.t * 3 + b.q) * 5 * dt; } this.fl = this.fl.filter(b => b.t < b.l);
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, 0); this.machine(c, jy); c.restore(); this.floor(c);
    const e = s.wet, hint = s.over ? '' : s.t < 4 && !this.hold ? 'Push the suds to the drain.' : s.plug ? 'Shove the duck off the drain!' : s.off ? 'Get what\'s left.' : s.bubs.length && s.popped < 2 && s.t < 16 ? 'Pop the big bubbles before they land.' : ''; this.front(c, 'Too Much Soap', s.over ? 3 : s.off ? 2 : s.t > s.q.time / 2 ? 1 : 0, hint === 'Get what is left.' ? "Get what's left." : hint);
  }
  machine(c, jy) {
    const s = this.sim, x = Math.round(s.x0 + s.door[0]), y = s.y0, T = this.t, on = !s.off && !s.over, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, w = 46, h = 48, m = clamp(s.t / s.q.time, 0, 1), hop = on && !this.rm ? Math.round(Math.abs(Math.sin(T * (7 + m * 5))) * m * 3 + s.big * 5) : 0, o = on && !this.rm ? Math.round(Math.sin(T * 31) * (.5 + m)) * .7 + jy : 0, X = x - w / 2 + Math.round(o), Y = y - h - 1 - hop;
    if (hop) r(X + 2, y - 3, w - 4, 3, '#1a1628');
    box(c, X, Y, w, h, '#dfe4ee'); r(X + 1, Y + 1, w - 2, 9, '#a8b0c4'); r(X + 1, Y + 10, w - 2, 1, INK); for (let i = 0; i < 3; i++) { r(X + 5 + i * 6, Y + 4, 4, 3, INK); r(X + 6 + i * 6, Y + 5, 2, 1, on && Math.floor(T * 3) % 3 === i ? '#6ae07a' : '#4a5070'); } r(X + w - 18, Y + 4, 13, 3, '#f8faff'); r(X + 3, Y + 13, 2, h - 18, '#f8faff'); r(X + w - 5, Y + 13, 3, h - 16, '#b4bccc');
    r(X + 3, Y + h - 6, w - 6, 6, '#1a1628');      // the gap it's all coming out of
    // the more there is, the higher the foam climbs up its front
    const bd = clamp((s.full || 0) * 2.6 - .5, 0, 1); if (bd > 0) { for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { const z = Math.round((3.5 - Math.abs(i - 3) * .5 - j * .4) * bd + 1), q = heap(clamp(z, 0, 5)); c.drawImage(q, Math.round(X + 5 + i * 6 - q.width / 2 + (j % 2) * 2), Math.round(Y + h - 9 - j * 5 * bd - q.height / 2)); } }
    const k = on ? 1 : .35; for (let i = 0; i < 9; i++) { const z = k * (5 + 2.4 * Math.sin(i * 2.1 + (this.rm ? 0 : T * 5))) + s.big * 7, q = heap(clamp(Math.round(z - 2), 0, 11)); c.drawImage(q, Math.round(X + 4 + i * 4.8 - q.width / 2), Math.round(Y + h - 1 - q.height / 2 - (i % 2) * 2 - s.big * 6)); } if (on) for (const [a, b] of [[-w / 2, -14], [w / 2 - 2, -20]]) { const q = heap(1 + (Math.sin(T * 3 + a) > 0 && !this.rm ? 1 : 0)); c.drawImage(q, Math.round(x + a - 3), Math.round(y + b)); }
  }
  floor(c) {
    const s = this.sim, X = s.x0, Y = s.y0, n = s.nx, m = s.ny, T = this.t, D = s.drain, dx = X + D[0], dy = Y + D[1], r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
    // where it got to
    const rug = clamp(s.wet.b / 90, 0, 1); if (rug > .02) for (let i = 0; i < 26; i++) if (i / 26 < rug * 1.2) { const a = 10 + (i * 47) % (this.G.AW - 20), b = Y + s.H + 5 + (i * 11) % 18; disc(c, a, b, 6, 3, '#7a4a5a'); } for (const [k, a] of [['l', 2], ['r', this.G.AW - 4]]) { const v = clamp(s.wet[k] / 50, 0, 1); for (let i = 0; i < v * 12; i++) { const q = heap((i * 5) % 3); c.drawImage(q, Math.round(a - 4 + (i % 2) * 3), Math.round(Y + s.H - 8 - i * (s.H - 10) / 12 * 1.35 - (i % 3))); } }
    if (this.gl > 0 && !this.rm) for (let i = 0; i < 3; i++) { const a = T * 9 + i * 2.1; line(c, [[dx + Math.cos(a) * 11, dy + Math.sin(a) * 9], [dx + Math.cos(a + .7) * 7, dy + Math.sin(a + .7) * 6]], '#ffffff'); }
    const f = s.f, show = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = f[j * n + i]; if (v < .16) continue; const J = this.jit[j * n + i], k = clamp(Math.round(v * 1.25 + J[2] * 1.6 - .4), 0, 8); show.push([X + (i + .5) * C + J[0], Y + (j + .5) * C + J[1], k]); }
    c.globalAlpha = .28; for (const [x, y, k] of show) r(x - k - 2, y + 2, k * 2 + 5, k + 3, '#2a3458'); c.globalAlpha = 1; for (const [x, y, k] of show) { const q = heap(k); c.drawImage(q, Math.round(x - q.width / 2), Math.round(y - q.height / 2 - k * .5)); }
    for (const k of this.outs) put(c, DUCK, k.x - 6, k.y - 8, k.f < 0); for (const k of s.ducks) { if (k.gone) continue; const x = X + k.x, y = Y + k.y, bob = this.rm ? 0 : Math.round(Math.sin(T * 5 + k.x * .1)); if (k.plug && !this.rm) for (const [o, q] of [[1, INK], [0, '#ff7a5a']]) for (const g of [-1, 1]) line(c, [[x + g * 10 + o, y - 8], [x + g * 13 + o, y - 11]], q); put(c, DUCK, x - 6, y - 8 + bob, k.face < 0); if (s.at(k.x, k.y) > .5) for (let i = 0; i < 3; i++) { const q = heap(1 + i % 2); c.drawImage(q, Math.round(x - 9 + i * 5), Math.round(y - 1)); } }
    if (this.hump && this.wild > .05) { const z = this.wild, x = X + this.hump[0], y = Y + this.hump[1], K = this.lostT != null ? 11 : 9; for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2, q = heap(Math.round(3 + z * 3)); c.drawImage(q, Math.round(x + Math.cos(a) * 11 * z - q.width / 2), Math.round(y + 3 + Math.sin(a) * 7 * z - q.height / 2)); } const q = heap(K); c.drawImage(q, Math.round(x - q.width / 2), Math.round(y - 1 - q.height / 2)); }
    for (const b of s.bubs) { if (b.t < 0) continue; const k = clamp(b.t / b.T, 0, 1), w = b.R * (.4 + .6 * k); c.globalAlpha = .3; disc(c, X + b.x1, Y + b.y1, b.R * (.5 + .5 * k), b.R * .5 * (.5 + .5 * k), '#2a3458'); c.globalAlpha = 1; if (k > .5) for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; r(X + b.x1 + Math.cos(a) * b.R * 1.1 - .5, Y + b.y1 + Math.sin(a) * b.R * .6 - .5, 1, 1, '#ffffff'); } const x = X + b.x, y = Y + b.y - b.h, z = Math.min(1, b.t * 3) * b.R, sq = this.rm ? 0 : Math.sin(T * 7 + b.q) * .7; disc(c, x, y, z + 1 + sq, z + 1 - sq, INK); disc(c, x, y, z + sq, z - sq, '#a8dcf8'); c.globalAlpha = .9; rim(c, x, y, z + sq, z - sq, 2, 2, '#ffc4ea'); rim(c, x, y, z + sq, z - sq, -2, -2, '#c8f4d8'); c.globalAlpha = 1; disc(c, x - z * .35, y - z * .4, z * .26, z * .2, '#ffffff'); }
    for (const b of this.fl) { const a = 1 - b.t / b.l; if (a < .12) continue; disc(c, b.x, b.y, b.r + 1, b.r + 1, '#8ab4dc'); disc(c, b.x, b.y, b.r, b.r, '#e8f4ff'); }
    if (!s.over || this.hold) this.squeegee(c); if (!s.S && s.t < 3.5 && !this.rm && Math.floor(T * 3) % 2 || this.rm && !s.S && s.t < 3.5) for (const [o, k] of [[1, INK], [0, '#ffe04a']]) poly(c, [[dx, dy - 12 + o], [dx - 5 - o, dy - 18 - o], [dx + 5 + o, dy - 18 - o]], k);
  }
  squeegee(c) {
    const s = this.sim, S = s.S, w = s.q.w; const x = S ? s.x0 + S.x : this.F.left ? 24 : this.G.AW - 24, y = S ? s.y0 + S.y : s.y0 + s.H - 14, a = S ? S.a : -PI / 2, ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux, bar = (d, e, k) => poly(c, [[x + px * (w + e) + ux * (d + e), y + py * (w + e) + uy * (d + e)], [x - px * (w + e) + ux * (d + e), y - py * (w + e) + uy * (d + e)], [x - px * (w + e) - ux * (e + 1.5), y - py * (w + e) - uy * (e + 1.5)], [x + px * (w + e) - ux * (e + 1.5), y + py * (w + e) - uy * (e + 1.5)]], k);
    const hx = x + (this.F.left ? -7 : 7), hy = y + 40; for (const [o, k] of [[2, INK], [1, '#e8b050']]) poly(c, [[x - o, y], [x + o, y], [hx + o, hy], [hx - o, hy]], k); bar(2.5, 1, INK); bar(2.5, 0, '#e0483a'); poly(c, [[x + px * w + ux * 2.5, y + py * w + uy * 2.5], [x - px * w + ux * 2.5, y - py * w + uy * 2.5], [x - px * w + ux * .8, y - py * w + uy * .8], [x + px * w + ux * .8, y + py * w + uy * .8]], '#3a3f5c');
  }
  back(c) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), Y = s.y0, L = s.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, cy = Y - 56;
    r(0, 0, Wd, Hh, '#f2d9a0'); for (let x = 0; x < Wd; x += 10) r(x, t, 5, Hh, '#f7e3b4');
    // counter, cupboards
    r(0, cy, Wd, 7, INK); r(0, cy + 1, Wd, 5, '#c87850'); r(0, cy + 1, Wd, 2, '#e29a6c'); r(0, cy + 7, Wd, Y - cy - 7, '#4a9a98'); for (let x = -8; x < Wd; x += 31) { box(c, x, cy + 10, 29, Y - cy - 16, '#5fb4ae'); r(x + 3, cy + 13, 23, 1, '#86d0c8'); r(x + 3, cy + 13, 1, Y - cy - 22, '#86d0c8'); r(x + 23, cy + 24, 2, 6, '#f8e8b8'); } r(0, Y - 5, Wd, 5, '#2f6a70');
    // plates that never got clean, and the bottle that did it. No name on it, just a drop
    if (cy - t > 16) { const bx = this.F.left ? 18 : G.AW - 30; box(c, bx, cy - 15, 9, 15, '#58c070'); r(bx + 1, cy - 14, 2, 13, '#8ae09a'); box(c, bx + 2, cy - 20, 5, 5, '#fff6dc'); disc(c, bx + 4.5, cy - 6, 2, 2, '#ffffff'); r(bx + 4, cy - 10, 1, 3, '#ffffff'); for (let i = 0; i < 4 + L; i++) { const px = this.F.left ? G.AW - 44 : 16; r(px - 1 + (i % 2), cy - 3 - i * 3, 24, 3, INK); r(px + (i % 2), cy - 2 - i * 3, 22, 1, i % 2 ? '#ffffff' : '#dbe4f4'); } }
    // the floor: tiles, the drain, the rug
    for (let j = 0; j * 14 < Hh - Y; j++) for (let i = -1; i < Wd / 14 + 1; i++) r(i * 14, Y + j * 14, 14, 14, (i + j) % 2 ? '#8fb0c8' : '#a4c2d6'); r(0, Y, Wd, 1, INK); r(0, Y + 1, Wd, 3, '#6a8aa8'); const dx = s.x0 + s.drain[0], dy = s.y0 + s.drain[1], R = s.q.drain; disc(c, dx, dy, R + 3, R + 1, '#7898b4'); disc(c, dx, dy, R + 1, R - 1, INK); disc(c, dx, dy, R, R - 2, '#c8d0e0'); disc(c, dx, dy, R - 2, R - 4, '#22203a'); for (let i = -2; i <= 2; i++) r(dx + i * 4 - 1, dy - R + 3 + Math.abs(i), 2, R * 2 - 6 - Math.abs(i) * 2, '#a4aec4');
    const ry = s.y0 + s.H + 3; r(4, ry - 1, Wd - 9, 30, INK); r(5, ry, Wd - 11, 28, '#c86a7a'); r(8, ry + 3, Wd - 17, 22, '#e08a92'); for (let i = 0; i * 12 < Wd - 34; i++) { r(14 + i * 12, ry + 12, 6, 4, '#ffd8b0'); r(16 + i * 12, ry + 10, 2, 8, '#ffd8b0'); } for (let i = 0; i < (Wd - 9) / 3; i++) { r(5 + i * 3, ry - 3, 1, 3, '#ffe9c8'); r(5 + i * 3, ry + 29, 1, 3, '#ffe9c8'); }
  }
  show() {
    const s = this.sim; if (s.over || this.hold || s.t < 1.4) return null; const h = push(s); if (!h) return null; const U = this.up_; return { step: 'push', wait: 2.5, live: true, path: [[s.x0 + h[0], Math.min(s.y0 + h[1] + U, this.G.bottom - 46)], [s.x0 + s.drain[0], s.y0 + s.drain[1] + U]], sp: 75 };
  }
}
// where to start a push: behind the biggest pile, on the far side from the drain
export function push(s, near = 0) {
  const n = s.nx, m = s.ny, D = s.drain; let best = null, bv = 1.5; for (let j = 1; j < m; j += 2) for (let i = 1; i < n; i += 2) { let v = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) v += (s.f[clamp(j + b, 0, m - 1) * n + clamp(i + a, 0, n - 1)]); const x = (i + .5) * C, y = (j + .5) * C, d = Math.hypot(x - D[0], y - D[1]); if (d < 20) continue; v *= 1 + Math.max(0, (y - s.H * .6) / s.H) + Math.max(0, Math.abs(x - s.W / 2) / s.W - .3) - near * d * .002; if (v > bv) { bv = v; const u = (x - D[0]) / d, w = (y - D[1]) / d; best = [clamp(x + u * 15, 4, s.W - 4), clamp(y + w * 15, 4, s.H - 4)]; } } return best;
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
