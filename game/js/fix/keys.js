// The Key Ring. Spin the ring, drag a key up into the lock, turn it in a circle. (The game without pictures is keys_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, box, bubble, hud, spr, tile, person, lasts } from './frame.js';
import { Lo, disc, poly, line } from './pix.js';
import { Sim, tryKey, load as pics } from './keys_sim.js';
export { Sim } from './keys_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['keys', 'keys2', 'keys3', 'keyin', 'keyturn', 'click', 'latch', 'clunk', 'door', 'doorcreak', 'setdown', 'step', 'walk', 'walk2', 'walk3', 'key_slide_1', 'key_slide_2', 'key_stop_1', 'key_stop_2', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];

export const info = {
  id: 'keys', title: 'The Key Ring', kind: 'middle', go: 'Get the keys out', done: "They're in", ghost: true,
  blurb: "Somebody's locked out, and one of these is the right key.",
  steps: ['Spin the ring and find a key that looks right for the lock.', 'Drag it in and turn it. A wrong one still tells you something.'],
  withKit: ['with a ring nobody ever sorted', 'with your own ring', 'with the good ring'],
  next: ['The class and your own ring would get you a B.', 'The good ring and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: "They'll wait. They can't get in anyway.",
};
const MET = [['#f2c648', '#b67c1c', '#fff0a8'], ['#d3dbe6', '#7e8aa2', '#ffffff'], ['#686478', '#3f3b4c', '#a29db6']], RING = 88, GAP = 14.2, LONG = 42, BLADE = 28, TAU = Math.PI * 2, rnd = Math.round;
const TOOTH = [0, 2, 4, 7], topOf = i => 3 + i * 6;      // where a tooth starts, counted down from the tip

const HEART = [[2, 5], [1, 7], [0, 9], [0, 9], [0, 9], [0, 9], [0, 9], [0, 8], [0, 7], [0, 6], [0, 5], [0, 4], [0, 3], [0, 2], [0, 1]];
// twice as big with the corners kept: turning a picture this way keeps its edges hard
function twice(q) { const w = q.width, h = q.height, a = q.getContext('2d').getImageData(0, 0, w, h), S = new Uint32Array(a.data.buffer), o = document.createElement('canvas'); o.width = w * 2; o.height = h * 2; const b = new ImageData(w * 2, h * 2), D = new Uint32Array(b.data.buffer), g = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : S[y * w + x]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = g(x, y), B = g(x, y - 1), L = g(x - 1, y), R = g(x + 1, y), U = g(x, y + 1), ok = B !== U && L !== R, i = y * 2 * w * 2 + x * 2; D[i] = ok && L === B ? L : e; D[i + 1] = ok && B === R ? R : e; D[i + w * 2] = ok && L === U ? L : e; D[i + w * 2 + 1] = ok && U === R ? R : e; } o.getContext('2d').putImageData(b, 0, 0); return o; }
// one key, pointing up, the ring running through its top at 0, 0
export function drawKey(c, k, x, y, o = {}) {
  const f = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + a, y + b, w, h); };
  if (k.joke) { if (spr(c, 'keys', 'key_joke_' + k.joke, x - 8, y - LONG)) return; joke(c, k.joke, x, y, f); return; }
  const [m, d, l] = o.gray ? ['#b7ad98', '#7d735f', '#d8cfb8'] : MET[k.metal], tip = -LONG;
  if (!o.noStem) { const w = k.hole === 0 ? 3 : 5, a = -Math.floor(w / 2) - 1; f(a - 1, tip - 1 + (k.hole === 1 ? 1 : 0), w + 2, BLADE + 3, INK); f(a, tip + (k.hole === 1 ? 1 : 0), w, BLADE + 2, m); f(a + w - 1, tip + 1, 1, BLADE, d); f(a, tip + 1, 1, BLADE, l);
    if (k.hole === 0) { f(a - 1, tip + BLADE - 5, w + 2, 2, d); f(a - 1, tip + BLADE - 1, w + 2, 2, d); } else if (k.hole === 1) { f(a + 2, tip + 3, 1, BLADE - 4, d); f(a, tip, 2, 1, INK); } else { f(a + 1, tip, 3, 3, INK); f(a, tip, 1, 3, m); } }
  if (k.t) k.t.forEach((v, i) => { const w = TOOTH[v], b = tip + topOf(i), a = k.hole === 0 ? 1 : 2; if (!w) return; f(a, b - 1, w + 1, 7, INK); f(a - 1, b, w + 1, 5, m); f(a - 1, b + 4, w + 1, 1, d); });
  if (o.noHead) return; const h = k.head, cx = x - .5, cy = y - 5;
  if (h === 0) { disc(c, cx, cy, 8.5, 8.5, INK); disc(c, cx, cy, 7.5, 7.5, m); disc(c, cx + .5, cy + 1, 6, 6, d); disc(c, cx, cy, 6, 6, m); } else if (h === 1) { f(-9, -13, 17, 16, INK); f(-8, -12, 15, 14, m); f(-8, 1, 15, 1, d); f(6, -12, 1, 14, d); f(-8, -12, 15, 1, l); }
  else if (h === 2) { for (const [q, col] of [[1, INK], [0, m]]) { disc(c, cx, cy - 4, 4.5 + q, 4.5 + q, col); disc(c, cx - 5, cy + 3, 4.5 + q, 4.5 + q, col); disc(c, cx + 5, cy + 3, 4.5 + q, 4.5 + q, col); } f(-3, -9, 5, 9, m); } else { for (const [q, col] of [[1, INK], [0, m]]) { HEART.forEach(([a, w], i) => { c.fillStyle = col; if (i < 3) { c.fillRect(rnd(cx) - 1 - a - w - q, y - 14 + i - q, w + q * 2, 1 + q * 2); c.fillRect(rnd(cx) + a - q, y - 14 + i - q, w + q * 2, 1 + q * 2); } else c.fillRect(rnd(cx) - w - q, y - 14 + i - q, w * 2 + q * 2, 1 + q * 2); }); } f(-7, -4, 1, 3, l); }
  disc(c, cx, y - (h === 3 ? 6 : 4), 3.5, 3.5, INK); if (!o.solid) disc(c, cx, y - (h === 3 ? 6 : 4), 2.5, 2.5, o.hole || '#8d6a48');
}
function joke(c, j, x, y, f) {
  if (j === 'opener') { f(-4, -40, 8, 34, INK); f(-3, -39, 6, 32, '#c4343c'); f(-7, -42, 13, 13, INK); f(-6, -41, 11, 11, '#d3dbe6'); f(-3, -39, 5, 6, INK); } else if (j === 'whistle') { f(-6, -28, 13, 13, INK); f(-5, -27, 11, 11, '#d3dbe6'); f(-2, -24, 5, 5, INK); f(-3, -38, 6, 12, INK); f(-2, -37, 4, 11, '#d3dbe6'); f(-1, -15, 2, 12, INK); } else if (j === 'spoon') { f(-2, -30, 4, 27, INK); f(-1, -29, 2, 25, '#d3dbe6'); disc(c, x, y - 35, 6, 8, INK); disc(c, x, y - 35, 5, 7, '#d3dbe6'); disc(c, x + 1, y - 34, 3, 5, '#7e8aa2'); } else { disc(c, x, y - 28, 9, 11, INK); disc(c, x, y - 28, 8, 10, '#c4343c'); f(6, -27, 5, 8, INK); f(6, -26, 4, 6, '#c4343c'); f(-7, -20, 13, 6, INK); f(-6, -19, 11, 4, '#fdf3d8'); f(-1, -14, 2, 11, INK); }
  disc(c, x, y - 1, 3, 3, INK); disc(c, x, y - 1, 2, 2, '#8d6a48');
}
export function headIcon(c, h, x, y, no) { const col = '#7a6a80', k = { head: h, metal: 0, hole: 0 }; c.save(); drawKey(c, Object.assign(k, { t: null }), x, y + 4, { gray: 1, noStem: 1, hole: '#fff' }); if (no) for (const [w, q] of [[2, '#f0503c']]) for (let i = -8; i <= 8; i++) { c.fillStyle = q; c.fillRect(rnd(x + i - w / 2), rnd(y + i - 1 - w / 2), w, w); c.fillRect(rnd(x - i - w / 2), rnd(y + i - 1 - w / 2), w, w); } c.restore(); }

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.a = sim.start; this.v = 0; this.hold = null; this.inl = null; this.back = []; this.bits = new Bits(F.rm, true); this.pops = []; this.shake = 0; this.idle = 0; this.outro = 3.4; this.spun = 0; this.door = 0; this.lo = new Lo(); this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.says = null; this.told = 0; this.pic = sim.keys.map(k => { const q = document.createElement('canvas'); q.width = 26; q.height = 54; drawKey(q.getContext('2d'), k, 12, 47); return q; }); this.big = []; this.dull = []; this.grid = 0; this.layout();
  }
  layout() { const G = this.G, ex = Math.max(0, G.bottom - 231); this.cx = G.AW / 2; this.cy = G.bottom + 42 - Math.min(8, ex * .15); this.top = this.cy - RING; this.hy = rnd(this.top - LONG - 19 - Math.min(8, ex * .15)); this.hx = rnd(this.cx); this.sky = G.top + 17; this.floor = this.hy - 27; }
  begin() { Snd.play('keys', { vol: .8 }); }
  pop(s, x, y, c = '#fff', d = 1.5, px = 8.9) { this.pops.push({ s, x, y, c, d, t: 0, px }); }
  at(i) { let d = ((i - this.a) % this.sim.n + this.sim.n) % this.sim.n; if (d > this.sim.n / 2) d -= this.sim.n; return d * GAP / RING; }      // where a key hangs, as an angle from straight up
  spot(i) { const q = this.at(i), k = this.sim.keys[i], R = RING - (k.used ? 13 : 0); return [this.cx + Math.sin(q) * R, this.cy - Math.cos(q) * R, q]; }
  front() { return ((rnd(this.a) % this.sim.n) + this.sim.n) % this.sim.n; }
  // ---------------------------------------------------------------- the thumb
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over || this.won != null) return; if (this.quitBox && x > this.quitBox[0] && x < this.quitBox[0] + this.quitBox[2] && y > this.quitBox[1] && y < this.quitBox[1] + this.quitBox[3]) { this.shrug = 1; Snd.play('keys2', { vol: .5 }); for (let i = 0; i < 3; i++) Snd.play('walk', { vol: 0.35, delay: 0.3 + i * 0.32 }); s.leave(); this.drain(); return; }
    const L = this.inl; if (L) { if (L.phase === 'in' && Math.hypot(x - this.hx, y - this.hy) < 44) L.th = this.ang(x, y); L.grab = true; L.px = x; L.py = y; L.d0 = L.d; return; }
    this.v = 0; const u = Math.atan2(x - this.cx, this.cy - y) * RING / GAP, i = ((rnd(this.a + u) % this.sim.n) + this.sim.n) % this.sim.n; if (y < this.hy + 14) return; this.hold = { i, x0: x, y0: y, x, y, mode: null, lx: x, tm: this.t, vx: 0 };
  }
  ang(x, y) { return Math.atan2(-(x - this.hx), y - this.hy); }      // 0 is straight down, and it grows clockwise
  move(x, y) {
    this.idle = 0; const L = this.inl, h = this.hold; if (L) { if (!L.grab) return; if (L.phase === 'in') this.twist(x, y); else this.push(x, y); return; } if (!h) return; h.x = x; h.y = y;
    if (!h.mode) { const dx = Math.abs(x - h.x0), up = h.y0 - y; if (dx > 5 && dx > up * 1.1) { h.mode = 'spin'; h.lx = x; } else if (up > 6 && !this.sim.keys[h.i].used) { h.mode = 'pull'; const [kx, ky, q] = this.spot(h.i); h.kx = kx; h.ky = ky; h.q = q; h.ox = clamp(kx - x, -7, 7); h.oy = clamp(ky - y, -6, 10); Snd.play('keys3', { vol: .5 }); buzz(8); } else if (up > 6 && dx < 5) { h.mode = 'dead'; Snd.play('key_stop', { vol: .4 }); } return; }
    if (h.mode === 'spin') { const d = x - h.lx, was = rnd(this.a); this.a -= d / GAP; h.vx = lerp(h.vx, -d / GAP / Math.max(.008, this.t - h.tm + .008), .4); h.lx = x; h.tm = this.t; this.spun += Math.abs(d); if (rnd(this.a) !== was) this.tick(); return; }
    if (h.mode === 'pull') { h.kx = x + h.ox; h.ky = y + h.oy; if (Math.abs(h.kx - this.hx) < 13 && h.ky - LONG < this.hy + 6 && h.ky - LONG > this.hy - 22) this.enter(h); }
  }
  tick() { Snd.play('ting_metal', { vol: .16 }); if (this.t - (this.lastB || 0) > .05) { buzz(3); this.lastB = this.t; } }
  enter(h) { const s = this.sim, k = s.keys[h.i], o = tryKey(k, s.lock), max = o === 'no' ? 2 : o.startsWith('stuck') ? topOf(+o[5]) : BLADE; this.inl = { i: h.i, o, max, d: 0, phase: 'push', grab: true, px: h.x, py: h.y, d0: 0, phi: 0, over: 0 }; this.hold = null; Snd.play('click', { vol: .5 }); buzz(6); this.push(h.x, h.y); }
  push(x, y) {
    const L = this.inl; if (L.phase !== 'push') return; if (Math.abs(x - this.hx) > 26 || (y - L.py > 16 && !L.hit)) { this.pull(); return; } const want = L.d0 + (L.py - y), was = L.d; L.d = clamp(want, 0, L.max); L.over = Math.max(0, want - L.max); if (Math.abs(L.d - was) > .3) Snd.grain('key_slide', .25); for (let i = 0; i < 3; i++) { const q = topOf(i) + 5; if (was < q && L.d >= q) { Snd.play('click', { vol: .5 }); buzz(7); } }
    if (L.max === BLADE && L.d > BLADE - 3) { L.d = BLADE; L.phase = 'in'; L.th = null; Snd.play('keyin', { vol: .8 }); buzz(16); this.sim.attempt(L.i); this.drain(); if (Math.hypot(x - this.hx, y - this.hy) < 60) L.th = this.ang(x, y); }
    else if (L.over > 3 && !L.hit) { L.hit = 1; this.shake = .18; Snd.play('key_stop', { vol: .6 }); buzz([20, 20, 20]); this.sim.attempt(L.i); this.drain(); }
  }
  pull() { const L = this.inl; if (!L || L.phase === 'in') return; this.home(L.i, this.hx, this.hy + LONG - L.d, 0); this.inl = null; }
  home(i, x, y, q) { this.back.push({ i, x, y, q, t: 0 }); Snd.play('keys2', { vol: .45 }); }
  twist(x, y) {
    const L = this.inl; if (L.stop) return; const n = this.ang(x, y); if (Math.hypot(x - this.hx, y - this.hy) < 5) return; if (L.th == null) { L.th = n; return; } let d = n - L.th; d = Math.atan2(Math.sin(d), Math.cos(d)); L.th = n; const lim = L.o === 'open' ? TAU * .75 : (.3 + .42 * +L.o[4]), was = L.phi; L.phi = clamp(L.phi + clamp(d, -.6, .6), -lim, lim); const A = Math.abs(L.phi), B = Math.abs(was); if (Math.abs(d) > .03) Snd.grain('key_slide', .15);
    if (L.o === 'open') { for (let q = 1; q <= 3; q++) if (B < q * TAU / 4 - .02 && A >= q * TAU / 4 - .02) { Snd.play('keyturn', { vol: .7 }); Snd.play('clunk', { vol: .3 + q * .15 }); buzz([10, 10, 14 * q]); this.shake = .1; } if (A >= lim - .02) this.win(); }
    else if (A >= lim - .001) { L.stop = 1; this.shake = .16; this.grid = 1; Snd.play('clunk', { vol: .7 }); buzz([24, 20, 24]); const w = +L.o[4]; this.pop(w === 0 ? 'It hardly turns' : w === 1 ? 'It turns a little' : 'So close!', this.hx, this.hy + 31, '#ffe9a0', 1.8); }
  }
  up(x, y) {
    const L = this.inl, h = this.hold; if (L) { L.grab = false; if (L.phase === 'push') { if (L.hit || L.d < 3) this.pull(); } else if (L.stop) { this.home(L.i, this.hx, this.hy + LONG - BLADE, L.phi); this.inl = null; } return; } this.hold = null; if (!h) return;
    if (h.mode === 'spin') { this.v = this.t - h.tm > .08 ? 0 : clamp(h.vx, -46, 46); if (Math.abs(this.v) > 9) Snd.play('keys3', { vol: .35 }); } else if (h.mode === 'pull') this.home(h.i, h.kx, h.ky, h.q || 0); else if (!h.mode) { const d = this.at(h.i) * RING / GAP; if (Math.abs(d) > .4) this.goto = this.a + d; }      // a tap brings that one round to the front
  }
  win() { const L = this.inl; L.stop = 1; this.won = 0; if (this.words.inside) this.outro = Math.max(this.outro, 1.1 + lasts(this.words.inside)); Snd.play('latch'); Snd.play('keys', { vol: .6 }); buzz([20, 30, 60]); this.says = null; this.bits.burst(16, this.hx, this.hy, () => ({ vx: this.r.span(-60, 60), vy: this.r.span(-70, 10), c: this.r.pick(['#ffe9a0', '#fff', '#f5c542']), life: .6, g: 120 })); this.sim.opened(); this.drain(); }
  drain() { const E = this.sim.ev; this.sim.ev = []; for (const [k, i, o, n] of E) { if (k !== 'tried') continue; if (o === 'no') this.pop(this.sim.keys[i].joke ? "That's not a key" : "It won't go in", this.hx, this.hy + 31, '#ffe9a0', 1.6); else if (o.startsWith('stuck')) { this.grid = 1; this.pop(['The first tooth', 'The second tooth', 'The last tooth'][+o[5]] + "'s too long", this.hx, this.hy + 31, '#ffe9a0', 2); }
      const stage = Math.min(6, n); if (o !== 'open') { this.stage = stage; this.stT = 0; Snd.play('setdown', { vol: .4, delay: .5 }); const w = this.words.wrong && this.words.wrong(n, o); if (w) this.says = { s: w, t: -.5 }; } } }
  step(dt) {
    const s = this.sim; this.t += dt; this.idle += dt; if (this.won == null) s.step(dt); if (this.stT != null) this.stT += dt; if (this.shake > 0) this.shake -= dt; if (this.grid > 0) this.grid -= dt * .7; if (this.won != null) { this.won += dt; if (this.won > .5) { if (!this.door) { Snd.play('door'); Snd.play('doorcreak', { vol: .5 }); for (let i = 0; i < 3; i++) Snd.play('walk', { vol: 0.35, delay: 0.5 + i * 0.32 }); } this.door = this.rm ? 1 : Math.min(1, this.door + dt * 1.8); } }
    if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
    if (this.says && (this.says.t += dt) > lasts(this.says.s)) this.says = null;
    if (!(this.hold && this.hold.mode === 'spin')) { const was = rnd(this.a); if (this.goto != null) { this.a += (this.goto - this.a) * Math.min(1, dt * 12); if (Math.abs(this.goto - this.a) < .02) { this.a = rnd(this.goto); this.goto = null; } } else if (Math.abs(this.v) > 1.2) { this.a += this.v * dt; this.v *= Math.exp(-dt * 2.1); } else { this.v = 0; this.a += (rnd(this.a) - this.a) * Math.min(1, dt * 14); } if (rnd(this.a) !== was) this.tick(); if (!this.v && Math.abs(this.a) > this.sim.n * 3) this.a = ((this.a % this.sim.n) + this.sim.n) % this.sim.n; } else this.goto = null;
    const h = this.hold; if (h && h.mode === 'pull') h.q *= Math.exp(-dt * 14); const L = this.inl; if (L && L.phase === 'in' && !L.grab && !L.stop) L.phi *= Math.exp(-dt * 3);
    for (const b of this.back) b.t += dt / (this.rm ? .12 : .28); this.back = this.back.filter(b => b.t < 1); for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
  }
  // ---------------------------------------------------------------- the hand that shows how
  show() {
    const s = this.sim; if (s.over || this.won != null) return null; const L = this.inl; if (L) { if (L.phase === 'in' && !L.stop) { const P = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU * .8; P.push([this.hx - Math.sin(a) * 15, this.hy + Math.cos(a) * 15]); } return { step: 'turn', path: P, sp: 60 }; } return null; }
    if (this.hold || this.back.length || Math.abs(this.v) > 0) return null; const f = s.keys[this.front()], g = this.F.ghost; if (this.spun < 40 && !(g && g.seen('spin'))) return { step: 'spin', path: [[this.cx + 38, this.top + 6], [this.cx - 38, this.top + 6]] };
    if (f.used || f.hole !== s.lock.hole || f.metal !== s.lock.metal || s.first && !s.could(f)) { if (s.first) { let b = null; for (const k of s.keys) if (s.could(k) && (b == null || Math.abs(this.at(k.i)) < Math.abs(b))) b = this.at(k.i); if (b == null) return null; if (Math.abs(b) * RING < 46) { const k = s.keys.find(k => s.could(k) && this.at(k.i) === b), [kx, ky] = this.spot(k.i); return { step: 'spin', id: 'near' + k.i, path: [[kx, ky]], tap: true }; } const d = clamp(b * RING, -88, 88);      // close enough to see: a tap brings it round, and a flick can't coast past it
      return { step: 'spin', id: 'spin' + s.tries, path: [[this.cx + d / 2, this.top + 6], [this.cx - d / 2, this.top + 6]] }; } return g && !g.seen('spin') ? { step: 'spin', path: [[this.cx + 38, this.top + 6], [this.cx - 38, this.top + 6]] } : null; } return { step: 'pull', path: [[this.hx, this.top - 2], [this.hx, this.hy + 2]] };
  }
  // ---------------------------------------------------------------- pictures
  draw(c0) {
    const G = this.G, s = this.sim, c = this.lo.start(Math.ceil(G.AW), Math.ceil(G.AH)); this.scene(c); this.wood(c); const sh = this.shake > 0 && !this.rm ? rnd(Math.sin(this.t * 90) * this.shake * 9) : 0; c.save(); c.translate(sh, 0); this.lockPic(c); this.wanted(c); c.restore(); this.ring(c); this.held(c); this.bits.draw(c); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.talk(c0);
    this.quitBox = null; if (s.tries >= 9 && this.won == null && !s.over) { const b = this.quitBox = [rnd(this.cx) - 28, G.bottom - 31, 56, 14]; box(c0, ...b, '#fdf3d8'); text(c0, "That's enough", b[0] + 28, b[1] + 10, { align: 'center' }); }
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); text(c0, p.s, p.x, p.y - (this.rm ? 0 : ease.out(k) * 5), { px: p.px, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    const hint = s.over || this.won != null ? '' : this.inl ? (this.inl.phase === 'in' && !this.inl.stop && this.idle > 1 ? 'Turn it in a circle.' : '') : this.idle > 7 ? (s.tries ? 'What did the last one tell you?' : 'Look at the lock. Which ones match?') : ''; if (hint) { c0.fillStyle = 'rgba(34,40,90,.9)'; c0.font = '7px "KP", monospace'; const w = c0.measureText(hint).width + 10; c0.fillRect(this.cx - w / 2, G.bottom - 13, w, 11); text(c0, hint, this.cx, G.bottom - 5, { align: 'center', color: '#fff' }); }
    hud(c0, this.F, info.title, s.over ? 3 : s.tries ? 1 : 0, 3);
  }
  scene(c) {      // the porch, the door, and whoever's waiting
    const G = this.G, y0 = this.sky, F = this.floor, L = this.F.left, dx = L ? 18 : G.AW - 50, dh = 52; if (tile(c, 'keys', 'keys_wall', 0, y0, Math.ceil(G.AW), F - 9 - y0)) tile(c, 'keys', 'keys_floor', 0, F - 9, Math.ceil(G.AW), 9); else { c.fillStyle = '#93b7c9'; c.fillRect(0, y0, G.AW, F - y0); for (let y = F - 12; y > y0; y -= 6) { c.fillStyle = '#7ea4b8'; c.fillRect(0, y, G.AW, 1); } c.fillStyle = '#b98a5c'; c.fillRect(0, F - 9, G.AW, 9); c.fillStyle = '#94683f'; for (let x = 6; x < G.AW; x += 14) c.fillRect(x, F - 9, 1, 9); }
    const open = this.door; if (!spr(c, 'keys', open > 0 ? 'keys_inside' : 'keys_frame', dx - 3, F - 64)) { box(c, dx - 3, F - dh - 12, 38, dh + 5, '#fdf3d8'); c.fillStyle = '#2b2440'; c.fillRect(dx, F - dh - 9, 32, dh + 1); if (open > 0) { c.fillStyle = '#ffd884'; c.fillRect(dx + 1, F - dh - 8, 30, dh); c.fillStyle = '#e0a860'; c.fillRect(dx + 1, F - 18, 30, 10); } }
    const w = rnd(32 * (1 - open * .8)); if (!spr(c, 'keys', 'keys_door', dx, F - dh - 9, { w, h: dh + 1 })) { box(c, dx, F - dh - 9, w, dh + 1, '#a8483c'); if (w > 14) { box(c, dx + 4, F - dh - 5, w - 8, 14, '#c25c4c'); box(c, dx + 4, F - dh + 13, w - 8, dh - 28, '#c25c4c'); c.fillStyle = '#f5c542'; c.fillRect(dx + w - 6, F - 32, 3, 3); } }
    const st = this.stage || 0, px = L ? 88 : 40, d = L ? -1 : 1, P = (n, x, y, w, h, f) => { if (!spr(c, 'keys', 'wait_' + n, rnd(x - w / 2), y - h, { flip: L })) f(rnd(x - w / 2), y - h); };
    if (st >= 6) P('tent', px - 24 * d, F - 6, 28, 22, (x, y) => { poly(c, [[x, y + 22], [x + 14, y], [x + 28, y + 22]], INK); poly(c, [[x + 2, y + 21], [x + 14, y + 2], [x + 26, y + 21]], '#e08a3a'); poly(c, [[x + 10, y + 21], [x + 14, y + 7], [x + 18, y + 21]], '#5a3a20'); });
    if (st >= 3) P('chair', px, F - 4, 18, 18, (x, y) => { box(c, x, y, 16, 10, '#4fb35a'); box(c, x, y + 9, 18, 4, '#4fb35a'); c.fillStyle = INK; c.fillRect(x + 1, y + 13, 1, 5); c.fillRect(x + 15, y + 13, 1, 5); });
    if (this.won > 1.4 && !this.rm || this.won > 1.4) { const k = clamp((this.won - 1.4) / 1, 0, 1); if (k < 1) person(c, this.look, L ? 'walk_left' : 'walk_right', this.t, lerp(px, dx + 16, k), F - 4); } else person(c, this.look, st >= 2 ? 'sit' : this.says || this.t < 3 ? 'talk' : 'idle', this.t, px, F - 4 - (st >= 3 ? 2 : 0));
    if (st >= 1) P('bag', px + 15 * d, F - 3, 11, 13, (x, y) => { box(c, x, y + 3, 11, 10, '#c89a64'); c.fillStyle = '#4fb35a'; c.fillRect(x + 3, y, 2, 4); c.fillStyle = '#f0d890'; c.fillRect(x + 6, y - 1, 2, 5); }); if (st >= 4) P('radio', px - 14 * d, F - 3, 12, 9, (x, y) => { box(c, x, y, 12, 9, '#c4343c'); disc(c, x + 4, y + 5, 2.5, 2.5, INK); c.fillStyle = '#fff'; c.fillRect(x + 8, y + 3, 2, 1); });
    if (st >= 5) { const who = this.F.o.watcher; if (who) person(c, who, 'idle', this.t, px - 28 * d, F - 3); else P('lamp', px + 26 * d, F - 3, 9, 9, (x, y) => { disc(c, x + 4, y + 4, 4, 4, '#ffd86a'); }); }
  }
  wood(c) { const G = this.G, y = this.floor; if (tile(c, 'keys', 'keys_wood', 0, y, Math.ceil(G.AW), Math.ceil(G.AH - y))) return; c.fillStyle = '#8a3a34'; c.fillRect(0, y, G.AW, G.AH - y); c.fillStyle = INK; c.fillRect(0, y, G.AW, 1); c.fillStyle = '#a34a40'; c.fillRect(0, y + 1, G.AW, 1); c.fillStyle = '#7a302c'; for (let x = 9; x < G.AW; x += 23) c.fillRect(x, y + 2, 1, G.AH); }
  lockPic(c) {
    const s = this.sim, X = this.hx, Y = this.hy, l = s.lock, [m, d, h] = MET[l.metal]; if (!spr(c, 'keys', 'lock_plate_' + l.metal, X - 16, Y - 19)) { box(c, X - 16, Y - 19, 32, 38, m); c.fillStyle = h; c.fillRect(X - 15, Y - 18, 30, 1); c.fillRect(X - 15, Y - 18, 1, 36); c.fillStyle = d; c.fillRect(X - 15, Y + 17, 30, 1); c.fillRect(X + 14, Y - 18, 1, 36); for (const [a, b] of [[-13, -16], [11, -16], [-13, 14], [11, 14]]) { c.fillStyle = d; c.fillRect(X + a, Y + b, 2, 2); } }
    disc(c, X, Y, 12, 12, d); disc(c, X, Y, 11, 11, h); disc(c, X, Y + .5, 10, 10, m); const L = this.inl, q = L && L.phase === 'in' ? L.phi : 0;
    const cs = Math.cos(q), sn = Math.sin(q), T = P => P.map(([a, b]) => [X + a * cs - b * sn, Y + a * sn + b * cs]); if (l.hole === 0) { const o = T([[0, -3]])[0]; disc(c, o[0], o[1], 4, 4, INK); poly(c, T([[-1.5, -2], [1.5, -2], [3.5, 8], [-3.5, 8]]), INK); } else if (l.hole === 1) { if (q) poly(c, T([[-2, -8], [2, -8], [2, 8], [-2, 8]]), INK); else { c.fillStyle = INK; c.fillRect(X - 2, Y - 8, 4, 16); c.fillStyle = d; c.fillRect(X + 1, Y - 8, 1, 6); } } else { disc(c, X, Y, 6.5, 6.5, INK); disc(c, X, Y, 2, 2, h); }
  }
  wanted(c) {      // what you know about the one you're after, drawn the way a key looks
    const s = this.sim, L = this.F.left, x = L ? this.hx + 24 : this.hx - 55, y = this.hy - 22, on = this.grid > 0 && Math.sin(this.t * 16) > 0 && !this.rm; if (!spr(c, 'keys', 'keys_note', x, y)) { box(c, x, y, 31, 45, '#fff6dc'); c.fillStyle = '#e2d3a8'; c.fillRect(x + 1, y + 43, 29, 1); c.fillStyle = '#e2574c'; c.fillRect(x + 14, y - 2, 4, 4); }
    const kx = x + 8, ky = y + 46; c.save(); c.beginPath(); c.rect(x + 1, y + 2, 29, 41); c.clip(); drawKey(c, { hole: s.lock.hole, metal: s.lock.metal }, kx, ky, { noHead: 1 }); c.restore(); 
    for (let i = 0; i < 3; i++) { const n = [1, 2, 3].filter(v => !s.cant[i].has(v)); for (let v = 1; v < 4; v++) { const a = kx + 2 + (v - 1) * 6, b = y + 4 + topOf(i) - 3 + i * 3, no = s.cant[i].has(v), only = n.length === 1 && n[0] === v; c.fillStyle = INK; c.fillRect(a, b, 6, 8); c.fillStyle = no ? '#b9ad92' : only ? '#6cc46a' : '#fff'; c.fillRect(a + 1, b + 1, 5, 6); if (no) { c.fillStyle = on ? '#f0503c' : '#6d6352'; for (let q = 0; q < 5; q++) { c.fillRect(a + 1 + q, b + 1 + q, 1, 1); c.fillRect(a + 5 - q, b + 1 + q, 1, 1); } } else { c.fillStyle = only ? '#2f7f3a' : '#c8b88c'; c.fillRect(a + 1, b + 3, v === 3 ? 5 : 5, 2); } } }
  }
  ring(c) {
    const cx = this.cx, cy = this.cy, s = this.sim, busy = new Set(this.back.map(b => b.i)); if (this.hold && this.hold.mode === 'pull') busy.add(this.hold.i); if (this.inl) busy.add(this.inl.i); c.fillStyle = INK; for (let a = -.95; a < .95; a += .006) { const X = Math.sin(a), Y = -Math.cos(a); c.fillRect(rnd(cx + X * (RING - 1) - 2), rnd(cy + Y * (RING - 1) - 2), 4, 4); } c.fillStyle = '#aeb6c4'; for (let a = -.95; a < .95; a += .006) c.fillRect(rnd(cx + Math.sin(a) * (RING - 1) - 1), rnd(cy - Math.cos(a) * (RING - 1) - 1), 2, 2);
    const A = []; for (let i = 0; i < this.sim.n; i++) if (!busy.has(i) && Math.abs(this.at(i)) < .95) A.push(i); A.sort((a, b) => Math.abs(this.at(b)) - Math.abs(this.at(a))); for (const i of A) { const [x, y, q] = this.spot(i); this.stamp(c, i, x, y, q, s.keys[i].used); }
  }
  pick(i, used, big) {      // a key's picture: gone dull once it's been tried, and four times the size when it has to turn
    let p = this.pic[i]; if (used) { p = this.dull[i]; if (!p) { p = this.dull[i] = document.createElement('canvas'); p.width = 26; p.height = 54; const k = p.getContext('2d'); k.drawImage(this.pic[i], 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(92,58,62,.72)'; k.fillRect(0, 0, 26, 54); } } if (!big) return p; const n = i + (used ? this.sim.n : 0); return this.big[n] || (this.big[n] = twice(twice(p)));
  }
  stamp(c, i, x, y, q, used) { c.save(); c.imageSmoothingEnabled = false; c.translate(rnd(x), rnd(y)); if (Math.abs(q) > .02) { c.rotate(q); c.drawImage(this.pick(i, used, 1), -12, -47, 26, 54); } else c.drawImage(this.pick(i, used), -12, -47); c.restore(); }
  held(c) {
    for (const b of this.back) { const k = ease.io(clamp(b.t, 0, 1)), [x, y, q] = this.spot(b.i); this.stamp(c, b.i, lerp(b.x, x, k), lerp(b.y, y, k), lerp(Math.atan2(Math.sin(b.q), Math.cos(b.q)), q, k)); } const h = this.hold; if (h && h.mode === 'pull') this.stamp(c, h.i, h.kx, h.ky, h.q);
    const L = this.inl; if (!L) return; if (L.phase === 'in') { c.save(); c.translate(this.hx, this.hy); c.rotate(L.phi); c.beginPath(); c.rect(-14, 0, 28, 30); c.clip(); c.imageSmoothingEnabled = false; c.drawImage(this.pick(L.i, 0, Math.abs(L.phi) > .02), -12, -47 + LONG - BLADE, 26, 54); c.restore(); return; }
    c.save(); c.beginPath(); c.rect(0, this.hy, this.G.AW, 200); c.clip(); const wob = L.hit && !this.rm ? rnd(Math.sin(this.t * 60) * Math.max(0, this.shake) * 8) : 0; this.stamp(c, L.i, this.hx + 1 + wob, this.hy + LONG - L.d, 0); c.restore(); if (L.hit && L.o.startsWith('stuck')) { const k = this.sim.keys[L.i], w = TOOTH[k.t[+L.o[5]]]; c.fillStyle = Math.sin(this.t * 20) > 0 || this.rm ? '#f0503c' : '#ffe04a'; c.fillRect(this.hx + 2, this.hy, w + 2, 2); c.fillRect(this.hx + 2, this.hy + 5, w + 2, 2); c.fillRect(this.hx + w + 3, this.hy, 2, 7); }
  }
  talk(c) {
    const G = this.G, L = this.F.left, px = L ? 88 : 40, ty = this.floor - 27, s = this.sim, C = s.clue; if (this.won != null) { const w = this.words.inside; if (w && this.won > 1) bubble(c, w, px, ty, 100, { tx: px, ty, top: this.sky + 2, max: G.AW }); return; }
    if (this.says && this.says.t > 0) { bubble(c, this.says.s, px + (L ? -4 : 4), ty, 84, { tx: px, ty, top: this.sky + 2, max: G.AW }); return; }
    const w = this.words.clue ? this.words.clue(C) : '', n = C.heads ? C.heads.length : 1, bw = L ? 66 : 74; let y = ty; const gap = C.kind === 'either' ? 32 : 26, icons = (n - 1) * gap + 28, bh = 21; const bx = clamp(px - icons / 2, 3, G.AW - icons - 3), by = y - 6 - bh; box(c, bx, by, icons, bh, '#fff'); poly(c, [[px - 3, by + bh - 1], [px + 3, by + bh - 1], [px, ty]], INK); poly(c, [[px - 2, by + bh - 2], [px + 2, by + bh - 2], [px, ty - 3]], '#fff');
    if (C.heads) C.heads.forEach((h, i) => headIcon(c, h, bx + 14 + i * gap, by + 11, C.kind === 'wasnt')); else { c.save(); c.beginPath(); c.rect(bx + 1, by + 2, icons - 2, bh - 3); c.clip(); drawKey(c, { hole: s.lock.hole, metal: s.lock.metal, t: [C.tip, 0, 0] }, bx + 11, by + 4 + LONG, { noHead: 1, gray: 1 }); c.restore(); } if (C.kind === 'either') text(c, 'or', bx + icons / 2, by + 13, { align: 'center', px: 7 });
    if (w) bubble(c, w, px, by + 1, bw + 40, { tx: px, ty: by + 1, top: this.sky + 1, max: G.AW });
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
