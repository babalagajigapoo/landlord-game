// The Bad Wheel: a round on the floor at Suds City, without pictures. badwheel.js draws it and listens to the thumb.
// One cart, seen from above, and one of its wheels always pulls left. Out of the washer, into a dryer, onto the folding table, and mind the corners: go round one too fast and a sock flies out.
// Every load is somebody's, and they're standing right there. Short a sock, they've got one bare foot until you roll over it.
// level 0 to 3: more loads and a worse wheel. The same things happen from the first round
import { clamp, dice } from './frame.js';
export const W = 130, H = 142, R = 8;      // the room, and how big around the cart is
export const WASH = [[8, 6], [34, 6], [60, 6]], DRY = [[34, 58], [55, 58], [76, 58]], MW = 20, MH = 24, TABLE = [76, 118, 46, 20], DOOR = 10;
const BOX = [...WASH, ...DRY].map(([x, y]) => [x, y, MW, MH]).concat([[0, 0, W, 28], TABLE, [0, 122, 66, 20]]);
const N = [5, 6, 7, 8], PULL = [1.1, 1.35, 1.6, 1.85], VMAX = 62, SPILL = [172, 164, 155, 147], SECS = [80, 80, 82, 85], CAP = 2, WASHT = 9, DRYT = 8;
export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1), L = this.level = clamp(o.level | 0, 0, 3); this.ev = []; this.t = 0; this.over = false; this.n = N[L]; this.left = SECS[L]; this.x = 100; this.y = 44; this.a = Math.PI; this.v = 0; this.turn = 0; this.stick = [0, 0]; this.bumps = 0; this.lost = 0; this.cart = []; this.socks = []; this.flung = 0; this.edge = 0; this.puddle = L ? [r.pick([18, 112]), r.span(56, 88)] : null; this.done = 0; this.waits = [];
    const col = r.mix([0, 1, 2, 3, 4]); this.loads = Array.from({ length: this.n }, (_, i) => ({ i, c: col[i % 5], st: 'home', socks: 2, out: 0, from: 0 })); this.wash = WASH.map(([x, y], i) => ({ kind: 'wash', i, x, y, load: null, t: 0, rest: 0 })); this.dry = DRY.map(([x, y], i) => ({ kind: 'dry', i, x, y, load: null, t: 0, rest: 0 }));
    r.mix([0, 1, 2]).forEach((k, i) => this.start(this.wash[k], this.loads[i], [2.2, 6.5, 12][i])); this.next = 3; this.doug = { x: 96 + r.span(-3, 1), y: 90, t: 0 };
  }
  say(k, a) { this.ev.push([k, a]); }
  start(m, l, t) { m.load = l; m.t = t; l.st = 'wash'; l.at = m; this.say('start', l); }
  push(x, y) { this.stick = [clamp(x, -1, 1), clamp(y, -1, 1)]; } letgo() { this.stick = [0, 0]; }
  get heavy() { return this.cart.length; }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; this.left -= dt; this.roll(dt); this.machines(dt); this.stops(dt); this.sweep(dt); if (this.doug.t > 0) this.doug.t -= dt;
    if (this.left < 15 && !this.warned) { this.warned = 1; this.say('late'); } if (this.left <= 0 || (this.done === this.n && !this.socks.length)) { this.over = true; this.say('end', this.done); }
  }
  // the wheel's always at it: hold it straight and it goes left, more the faster you go, so you lean a little to the right the whole way
  roll(dt) {
    const [sx, sy] = this.stick, m = Math.min(1, Math.hypot(sx, sy)), on = m > .12, wet = this.puddle && Math.hypot(this.x - this.puddle[0], this.y - this.puddle[1]) < 9, h = this.heavy; if (wet && !this.wasWet && this.v > 20) this.say('slip'); this.wasWet = wet;
    let da = 0; if (on) { let d = Math.atan2(sy, sx) - this.a; d = Math.atan2(Math.sin(d), Math.cos(d)); da = clamp(d * (5.4 - h * .5), -4.4, 4.4) * (wet ? .25 : 1); if (Math.abs(d) > 2.2 && this.v > 15) this.v -= 170 * dt; }
    da -= PULL[this.level] * (this.v / VMAX) * (wet ? 1.8 : 1); this.a += da * dt; this.turn = da; const goal = on ? VMAX * m * (1 - h * .06) : 0; this.v += clamp(goal - this.v, -(wet ? 50 : 150) * dt, (110 - h * 12) * dt); if (this.v < 0) this.v += Math.min(-this.v, 200 * dt);
    const side = Math.abs(da) * Math.abs(this.v); this.lean = side / SPILL[this.level]; if (this.edge < 0) this.edge = Math.min(0, this.edge + dt); else if (side > SPILL[this.level]) { this.edge += dt; if (this.edge > .13) { this.edge = -1.5; this.fling(da > 0 ? -1 : 1); } } else this.edge = Math.max(0, this.edge - dt);
    this.x += Math.cos(this.a) * this.v * dt; this.y += Math.sin(this.a) * this.v * dt; this.hit();
  }
  hit() {
    let nx = 0, ny = 0; const P = (dx, dy, d) => { this.x += dx * d; this.y += dy * d; nx += dx; ny += dy; }; for (const [x, y, w, h] of BOX) { const cx = clamp(this.x, x, x + w), cy = clamp(this.y, y, y + h), dx = this.x - cx, dy = this.y - cy, d = Math.hypot(dx, dy); if (d < R && d > 0) P(dx / d, dy / d, R - d); else if (d === 0) { const o = [this.x - x + R, x + w - this.x + R, this.y - y + R, y + h - this.y + R], k = o.indexOf(Math.min(...o)); P(k === 0 ? -1 : k === 1 ? 1 : 0, k === 2 ? -1 : k === 3 ? 1 : 0, o[k]); } }
    if (this.x < R) P(1, 0, R - this.x); if (this.x > W - R) P(-1, 0, this.x - W + R); if (this.y > H - R) P(0, -1, this.y - H + R); const q = this.doug, dx = this.x - q.x, dy = this.y - q.y, d = Math.hypot(dx, dy) || 1; let who = false; if (d < R + 4) { P(dx / d, dy / d, R + 4 - d); who = true; }
    const n = Math.hypot(nx, ny); if (!n) return; nx /= n; ny /= n; const into = -(Math.cos(this.a) * nx + Math.sin(this.a) * ny) * this.v; if (into > 34) { this.v *= -.28; this.bumps++; this.say(who ? 'doug' : 'bump', into); if (into > 50) this.fling(0, nx, ny); if (who) q.t = 1.5; } else if (into > 0) this.v *= .93;
  }
  // a sock goes over the side, the outside of the corner. Never into a machine
  fling(side, nx = 0, ny = 0) {
    const l = [...this.cart].reverse().find(l => l.socks > 1); if (!l) return; const r = this.r; let x, y, k = 0; do { const a = side ? this.a + side * 1.57 + r.span(-.5, .5) : Math.atan2(ny, nx) + r.span(-.9, .9), d = r.span(17, 26) + k; x = clamp(this.x + Math.cos(a) * d, 7, W - 7); y = clamp(this.y + Math.sin(a) * d, 34, H - 26); k -= 1; if (k < -16) { x = this.x; y = this.y; break; } } while (BOX.some(([X, Y, w, h]) => x > X - 6 && x < X + w + 6 && y > Y - 5 && y < Y + h + 5) || Math.hypot(x - this.doug.x, y - this.doug.y) < 9);
    l.socks--; l.out++; this.flung++; this.socks.push({ l, x, y, x0: this.x, y0: this.y, t: 0, c: l.c }); this.say('sock', l);
  }
  sweep(dt) { for (const s of this.socks) { s.t += dt; if (s.t > .7 && Math.hypot(s.x - this.x, s.y - this.y) < R + 4) { s.got = 1; s.l.socks++; s.l.out--; this.say('found', s); if (s.l.st === 'short') { s.l.st = 'off'; s.l.t = 0; this.say('whole', s.l); } } } this.socks = this.socks.filter(s => !s.got); for (const l of this.loads) if (l.t != null) l.t += dt; }
  machines(dt) {
    for (const m of [...this.wash, ...this.dry]) { if (m.rest > 0) m.rest -= dt; if (!m.load) { if (m.kind === 'wash' && m.rest <= 0 && this.next < this.n) this.start(m, this.loads[this.next++], WASHT); continue; } if (m.t > 0) { m.t -= dt; if (m.t <= 0) { m.t = 0; m.since = this.t; m.load.from = m.load.from || this.t; this.say('ding', m); } } }
  }
  // slow down in front of a door and it's done for you
  near(m) { return Math.abs(this.x - m.x - MW / 2) < 11 && this.y > m.y + MH && this.y < m.y + MH + 17; }
  stops(dt) {
    this.busy = Math.max(0, (this.busy || 0) - dt); if (this.busy > 0 || Math.abs(this.v) > 34) return; const wet = this.cart.find(l => l.st === 'wet'), dry = this.cart.find(l => l.st === 'dry');
    for (const m of this.wash) if (this.near(m) && m.load && m.t <= 0 && this.cart.length < CAP) { const l = m.load; m.load = null; m.rest = 1.6; l.st = 'wet'; this.cart.push(l); this.busy = .35; this.say('out', m); return; }
    for (const m of this.dry) if (this.near(m)) { const l = m.load; if (l && m.t > 0) continue; if (l && (this.cart.length < CAP || wet)) { m.load = null; l.st = 'dry'; this.cart.push(l); this.say('out', m); } else if (l) continue; if (wet) { this.cart.splice(this.cart.indexOf(wet), 1); wet.st = 'drying'; m.load = wet; m.t = DRYT; this.say('in', m); } if (l || wet) { this.busy = .35; return; } }
    if (dry && this.x > TABLE[0] - 8 && this.x < TABLE[0] + TABLE[2] + 8 && this.y > TABLE[1] - 17) { this.cart.splice(this.cart.indexOf(dry), 1); this.done++; this.busy = .35; this.waits.push(this.t - dry.from); dry.t = 0; dry.st = dry.out ? 'short' : 'off'; this.say(dry.out ? 'short' : 'folded', dry); }
  }
  // ---------------------------------------------------------------- how it went
  score() {
    const miss = this.socks.length, d = this.done, avg = this.waits.reduce((a, b) => a + b, 0) / Math.max(1, d), par = 19 + this.level * 2, quick = d ? clamp(1 - (avg - par) / 20, 0, 1) * d / this.n : 0, q = 74 * Math.pow(d / this.n, 1.35) + 26 * quick - 6 * miss - 1.2 * Math.max(0, this.bumps - 4);
    return { q: Math.round(clamp(q, 0, 100)), mistakes: this.n - d + miss, done: d, n: this.n, miss, bumps: this.bumps, avg, rows: [['Loads folded', d + ' of ' + this.n], ['Socks that flew off', '' + this.flung], ['People with one bare foot', miss ? '' + new Set(this.socks.map(s => s.l)).size : 'Nobody'], ['Things you hit', '' + this.bumps]] };
  }
}
