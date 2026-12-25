// Pipes. Two or three of them wind over and under each other. Follow the rusty ring's pipe back to its red wheel, shut that one, new ring on till it's snug, open it again. The wrench goes round with your thumb. Righty tighty, lefty loosey, every time.
// (The game without pictures is pipes_sim.js, the mazes come from pipes_maze.js, and how they're drawn is in pipes_look.js)
import { clamp, ease, dice, INK, Snd, buzz, Bits, text, box, bubble, hud, spr, tile, person, lasts } from './frame.js';
import { Lo, disc, poly, line } from './pix.js';
import { Sim, OK, load as pics } from './pipes_sim.js';
import { grid, corners, pipes, end, ring, wheel, tag } from './pipes_look.js';
export { Sim } from './pipes_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['wrench', 'wrench2', 'wrench3', 'creak', 'creak2', 'clang', 'clunk', 'click', 'drip', 'drip2', 'drip3', 'squirt', 'squirt2', 'spray', 'setdown', 'tapwater', 'drain', 'hum', 'washer_loop', 'washer_pump_loop', 'gate_1', 'gate_2', 'gate_3', 'tap_metal_1', 'tap_metal_2', 'tap_metal_3', 'tap_squeak_1', 'tap_squeak_2', 'tap_squeak_3'];

export const info = {
  id: 'pipes', title: 'Pipes', kind: 'middle', go: 'Get the wrench', done: "Water's on", ghost: true,
  blurb: 'Whoever put these pipes in got paid by the corner.',
  steps: ['Follow a rusty ring\'s pipe to its red wheel. Shut only that one.', "Old ring off, new one on till it's snug. Then open the wheel."],
  withKit: ['with a borrowed wrench', 'with your own wrench', 'with the good wrench'],
  next: ['The class and your own tools would get you a B.', 'The good tools and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: "The drip's not going anywhere.",
};
const rnd = Math.round, TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU), REACH = 24, RIDGE = 4;
// what everybody calls the thing at the end, and what it sounds like while it's running
const CALL = { tap: 'tap', washer: 'washer', hose: 'hose', radiator: 'radiator', dishwasher: 'dishwasher' }, HUMS = { tap: ['tapwater', .12], washer: ['washer_loop', .22], hose: ['spray', .07], radiator: ['hum', .14], dishwasher: ['washer_pump_loop', .14] };

export class View {
  constructor(sim, F) { this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.pl = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.outro = 2.8; this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.shake = 0; this.says = null; this.fall = []; this.fresh = sim.J.map(() => 1); this.clk = 0; this.va = sim.V.map(v => v.a); this.bump = sim.V.map(() => 0); this.glow = null; this.shuts = 0; this.layout(); }
  layout() { const G = this.G; this.y0 = G.top + 15; this.H = G.bottom - this.y0; const g = this.g = grid(G); this.P = this.sim.J.map(j => [g.X(j.gx), g.Y(j.gy)]); this.W = this.sim.V.map(v => [g.X(v.gx), g.Y(8)]); this.E = this.sim.m.pipes.map(P => [g.X(P[P.length - 1][0]), g.Y(0) - 3]); }
  pop(s, x, y, c = '#fff', d = 1.3) { this.pops.push({ s, x: clamp(x, 28, this.G.AW - 28), y, c, d, t: 0 }); }
  shout(s, i) { if (s) this.says = { s, t: 0, at: i }; return !!s; }      // from the thing at the end of pipe i
  // ---------------------------------------------------------------- the thumb goes round, and so does the wrench
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over || s.phase !== 'work') return; let q = null, p = null, d = 30; s.J.forEach((j, i) => { const e = Math.hypot(x - this.P[i][0], y - this.P[i][1]); if (e <= d) { d = e; q = j; p = this.P[i]; } });
    s.V.forEach((v, i) => { const e = Math.hypot(x - this.W[i][0], y - this.W[i][1]); if (e <= 27 && e - 3 <= (q && q.v ? d - 3 : d)) { d = e; q = v; p = this.W[i]; } }); if (!q || q.state === 'gone') return;
    this.hold = { q, p, a: null, lx: x, ly: y }; s.grab(q); this.aim(x, y); if (q.v) { if (s.hand.glow) this.glow = { i: q.i, t: 1.1 }; } else Snd.play('click', { vol: .5 });
  }
  aim(x, y) { const h = this.hold, dx = x - h.p[0], dy = y - h.p[1], R = Math.hypot(dx, dy), v = h.q.v; if (R < (v ? 10 : 5)) { if (v) h.a = null; return 0; } this.grip = Math.min(1, R / 18); const a = Math.atan2(dy, dx); if (h.a == null) { h.a = a; if (h.base == null) { h.base = a; h.ja = h.q.a; } return 0; } const d = wrap(a - h.a); h.a = a; return clamp(d, -1, 1); }
  move(x, y) { this.idle = 0; const h = this.hold; if (!h) return; const d = this.aim(x, y), v = h.q, a0 = v.a; if (d) { this.sim.turn(d, this.grip); this.drain(); if (v.v && (this.clk += Math.abs(v.a - a0)) > .5) { this.clk = 0; Snd.play('tap_squeak', { vol: .25 }); buzz(5); } } }
  up() { if (!this.hold) return; this.hold = null; this.sim.let(); this.drain(); }
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; for (const [k, i, a] of E) {
      const p = this.P[i], w = this.W[i];
      if (k === 'shut') { this.pop("Water's off", w[0], w[1] - 20); Snd.play('clunk'); Snd.play('drain', { vol: .5, delay: .1 }); buzz([20, 20, 30]); const v = s.V[i]; v.told = this.shout(this.words.stop && this.words.stop(v.what), i); this.shuts++; }
      else if (k === 'stop') { Snd.play('clunk', { vol: .6 }); buzz(25); this.bump[i] = .16; }
      else if (k === 'opening') { this.pop("Water's on", w[0], w[1] - 20, '#bfe0f2'); Snd.play('tap_squeak', { vol: .5 }); Snd.play('squirt', { vol: .5, delay: .08 }); buzz([15, 15, 40]); if (!s.gaps().length && this.r() < .55) this.shout(this.words.back && this.words.back(), i); }
      else if (k === 'dark') { this.pop("Everything's off", this.G.AW / 2, this.y0 + this.H * .5, '#ff9a8a', 2.2); Snd.play('tap_metal', { vol: .6 }); buzz([40, 20, 40]); }
      else if (k === 'extra' && !s.dark) { this.pop(`The ${CALL[s.V[i].what]}'s still off`, this.G.AW / 2, this.y0 + this.H * .5, '#ff9a8a', 1.8); Snd.play('tap_metal', { vol: .5 }); buzz([30, 20, 30]); }
      else if (k === 'gives') { Snd.play('gate', { vol: .7 }); buzz(25); this.chips(p, '#a0532c', 6); } else if (k === 'off') { Snd.play('clang', { vol: .6 }); buzz(18); this.fall.push({ x: p[0], y: p[1], vx: this.r.span(-20, 20), vy: -50, a: 0 }); this.fresh[i] = 0; this.hold = null; }
      else if (k === 'spray') { this.shake = .3; Snd.play('squirt'); buzz([60, 30, 60]); const j = s.J[i]; if (!this.shout(this.words.spray && this.words.spray(s.spare(j).length > 0), j.pipe)) this.pop(a ? "That one isn't on yet!" : 'The water!', p[0], p[1] - 18, '#bfe0f2', 1.8); } else if (k === 'tighter') { this.pop("That's tighter", p[0], p[1] - 17, '#ffe9a0'); Snd.play('gate'); buzz([30, 20, 30]); this.shake = .12; this.sq = i; } else if (k === 'wrong') { this.pop('Righty tighty', p[0], p[1] - 17, '#ffe9a0'); this.sq = i; }
      else if (k === 'touch') { Snd.play('tap_metal', { vol: .5 }); buzz(8); } else if (k === 'near') buzz(8); else if (k === 'snug') { if (s.hand.say) { Snd.play('click'); buzz(20); this.pop('Snug', p[0], p[1] - 17, '#b8f0a0'); } } else if (k === 'creak') { Snd.play('gate'); buzz([15, 15, 15, 15, 15]); this.chips(p, '#e2574c', 4); } else if (k === 'crack') { this.pop('Crack!', p[0], p[1] - 17, '#ff9a8a', 1.7); Snd.play('clang'); buzz([70, 30, 30]); this.shake = .3; this.chips(p, '#d8dde6', 12); this.hold = null; this.shout(this.words.crack && this.words.crack(), s.J[i].pipe); }
      else if (k === 'on') { this.hold = null; Snd.play('tapwater', { vol: .7 }); buzz(20); } else if (k === 'over') { const bad = s.J.some(j => j.res !== 'snug' && j.res !== 'tight'); this.pop(bad ? 'It still leaks' : 'Dry as a bone', this.G.AW / 2, this.y0 + this.H * .42, bad ? '#bfe0f2' : '#ffe04a', 2.4); const l = this.words.after && this.words.after(!bad); if (l) this.says = { s: l, t: 0, end: 1 }; } }
  }
  chips(p, c, n) { this.bits.burst(n, p[0], p[1], () => ({ vx: this.r.span(-45, 45), vy: this.r.span(-50, 10), c, life: .5, g: 160 })); }
  drop(p, n, hard) { for (let i = 0; i < n; i++) { const a = this.r() * TAU, v = hard ? this.r.span(50, 120) : 4; this.bits.add({ x: p[0] + Math.cos(a) * 7, y: p[1] + (hard ? Math.sin(a) * 7 : 9), vx: Math.cos(a) * v, vy: hard ? Math.sin(a) * v - 30 : 10, c: this.r() < .4 ? '#fff' : '#6db4e8', w: 2, h: 2, life: hard ? .6 : .9, g: 190 }); } }
  step(dt) {
    const s = this.sim; this.t += dt; this.idle += dt; const h = this.hold, a0 = h && !h.q.v ? h.q.a : 0; s.step(dt); this.drain(); if (h && this.hold === h && !h.q.v) { const go = Math.abs(h.q.a - a0); this.clk += go; const k = s.tight(h.q); if (this.clk > (k > 0 ? .22 : .5)) { this.clk = 0; Snd.play(['wrench', 'wrench2', 'wrench3'][this.r.int(0, 2)], { vol: k > 0 ? .5 : .3 }); buzz(k > 0 ? 6 + k * 9 : 4); } }
    s.V.forEach((v, i) => { const g = v.a - this.va[i], m = dt * 14; this.va[i] += clamp(g, -m, m); if (this.bump[i] > 0) this.bump[i] -= dt; }); if (this.glow && (this.glow.t -= dt) <= 0) this.glow = null;
    if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
    for (let i = 0; i < this.fresh.length; i++) if (this.fresh[i] < 1) this.fresh[i] = Math.min(1, this.fresh[i] + dt * 3.4); if (this.shake > 0) this.shake -= dt; if (this.says && (this.says.t += dt) > (this.says.end ? 9 : lasts(this.says.s))) this.says = null; for (const f of this.fall) { f.vy += 330 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += dt * 9; } this.fall = this.fall.filter(f => f.y < this.G.bottom + 20); for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
    // everything that's running can be heard, and so can water that's coming out where it shouldn't
    const L = {}, gush = s.phase === 'work' ? s.gaps() : s.J.filter(j => j.res === 'spray'); for (const v of s.V) { const [n, vol] = HUMS[v.what]; L[n] = (L[n] || 0) + (v.on ? vol * (.4 + .6 * v.open) : 0); } if (gush.length) L.spray = (L.spray || 0) + .6; else if (L.spray == null && this.gushed) L.spray = 0; this.gushed = this.gushed || gush.length > 0; for (const n in L) Snd.loop(n, L[n]);
    if (s.phase === 'on') s.J.forEach((j, i) => { if (s.ot < .3 + i * .25) return; if (j.res === 'spray' && this.r() < dt * 40) this.drop(this.P[i], 1, true); if ((j.res === 'drip' && this.r() < dt * 5) || (j.res === 'towel' && this.r() < dt * 12)) { this.drop(this.P[i], 1); if (this.r() < .3) Snd.play('drip', { vol: .4 }); } });
    else { for (const j of gush) if (this.r() < dt * 60 * (.4 + .6 * s.V[j.pipe].open)) this.drop(this.P[j.i], 1, true); s.J.forEach((j, i) => { if (!s.V[j.pipe].on) return; const k = s.tight(j), n = j.state === 'old' ? 1.1 + 12 * clamp(j.off / j.need, 0, 1) : j.state === 'new' && k > 0 && k < 1 - OK ? 4 : j.state === 'gone' ? 2 : 0; if (this.r() < dt * n) { this.drop(this.P[i], 1); Snd.play(['drip', 'drip2', 'drip3'][this.r.int(0, 2)], { vol: .25 }); } }); }      // off means off: with the tag on OFF nothing on that pipe makes a drop
  }
  // ---------------------------------------------------------------- the hand that shows how
  round(p, dir, rad = 20, part = .9) { const L = this.F.left, P = []; for (let i = 0; i <= 14; i++) { const a = (L ? Math.PI : 0) + .5 + dir * i / 14 * TAU * part; P.push([p[0] + Math.cos(a) * rad, p[1] + Math.sin(a) * rad]); } return P; }
  // the ring to do next: one that's open, then one on the pipe that's shut already, then whichever comes first
  next() { const s = this.sim, J = s.J, off = i => !s.V[i].on; return J.find(j => j.state === 'new' && s.tight(j) < (s.first ? .8 : 0)) || J.find(j => j.state === 'old' && off(j.pipe)) || J.find(j => j.state === 'old') || null; }
  // in the very first round the hand turns each ring all the way to snug. After that it only gets one started, and stops when it touches: judging the rest is the game
  show() {
    const s = this.sim; if (s.phase !== 'work' || this.hold) return null; const g = s.gaps(), W = (i, d, step) => ({ step, id: step + i, path: this.round(this.W[i], d, 19, .84), sp: 62, on: 1 }); if (g.length) return W(g[0].pipe, 1, 'shut'); const j = this.next(), done = s.V.find(v => !v.on && !s.rest(v.i)); if (done && !(j && j.state === 'new') && (s.first || this.idle > 2)) return W(done.i, -1, 'open'); if (!j) return null;
    if (j.state === 'new') { const left = s.first ? clamp((j.free + j.long - j.on + j.hard * 1.05) / TAU, .12, .9) : clamp((j.free - j.on) / TAU + .12, .2, .9); return { step: 'on', id: 'on' + j.i, path: this.round(this.P[j.i], 1, 20, left), sp: 62, on: 1 }; } if (s.V[j.pipe].on) return W(j.pipe, 1, 'shut'); return { step: 'off', id: 'off' + j.i, path: this.round(this.P[j.i], -1), sp: 62, on: 1 };
  }
  // ---------------------------------------------------------------- pictures
  draw(c0) {
    const G = this.G, s = this.sim, W = Math.ceil(G.AW), H = Math.ceil(G.AH), c = this.lo.start(W, H), sh = this.shake > 0 && !this.rm ? rnd(Math.sin(this.t * 90) * this.shake * 8) : 0; c.save(); c.translate(sh, 0); if (!tile(c, 'pipes', 'pipes_back', -4, 0, W + 8, H)) { c.fillStyle = '#6a4a3a'; c.fillRect(-4, 0, W + 8, H); }
    if (s.wet > .02) { const h = rnd(3 + s.wet * 20); c.fillStyle = INK; c.fillRect(-4, G.bottom - h - 1, W + 8, 1); c.fillStyle = '#5a9fd0'; c.fillRect(-4, G.bottom - h, W + 8, h + 4 + rnd(G.AH - G.bottom)); c.fillStyle = '#a8d8f4'; for (let i = 0; i < 6; i++) c.fillRect(rnd((i * 27 + (this.rm ? 0 : this.t * 6)) % G.AW), G.bottom - h + 1, 9, 1); }
    const t = this.rm ? 0 : this.t, l = this.pl.start(W, H); pipes(l, s.m, G, { on: s.V.map(v => v.on), t, glow: this.glow ? this.glow.i : -1 }); this.lead(l); this.pl.onto(c); s.V.forEach((v, i) => end(c, v.what, this.E[i][0], this.E[i][1], v.on, t)); s.J.forEach((j, i) => this.joint(c, j, i)); s.V.forEach((v, i) => this.valve(c, v, i));
    if (this.hold && !this.hold.q.v) this.wrench(c); this.closeup(c); for (const f of this.fall) ring(c, f.x, f.y, f.a, 7, '#a0532c', '#c9774a'); c.restore(); this.bits.draw(c); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); s.V.forEach((v, i) => tag(c0, this.W[i][0], this.W[i][1] + 17, v.on)); this.talk(c0);
    hud(c0, this.F, info.title, s.phase === 'on' ? s.J.length + 1 : s.J.filter(j => s.set(j)).length, s.J.length + 1);
  }
  // the very first time: little lights run down the pipe from the ring to its wheel, so you see which one it is
  lead(c) {
    const s = this.sim; if (!s.first || this.shuts || s.phase !== 'work') return; const j = this.next(); if (!j) return; const P = s.m.pipes[j.pipe], k = P.findIndex(p => p[0] === j.gx && p[1] === j.gy), L = corners(P.slice(0, k + 1).map((p, i, A) => i === A.length - 1 ? p : p), this.g); L[L.length - 1] = this.P[j.i]; L.reverse(); let far = 0; c.fillStyle = '#ffe04a';
    for (let i = 1; i < L.length; i++) { const [ax, ay] = L[i - 1], [bx, by] = L[i], l = Math.abs(bx - ax) + Math.abs(by - ay); for (let d = (24 - (far - (this.rm ? 0 : this.t * 34)) % 24 + 24) % 24; d < l; d += 24) { const x = rnd(ax + (bx - ax) * d / l), y = rnd(ay + (by - ay) * d / l); if (s.m.over.some(o => o.under === j.pipe && Math.abs(this.g.X(o.x) - x) < 8 && Math.abs(this.g.Y(o.y) - y) < 8)) continue; ax === bx ? c.fillRect(x - 3, y - 3, 7, 7) : c.fillRect(x - 3, y - 3, 7, 7); } far += l; }
  }
  joint(c, j, i) {
    const s = this.sim, [x, y] = this.P[i], k = s.tight(j), rub = '#e2574c'; disc(c, x, y, 11, 11, INK); disc(c, x, y, 10, 10, '#4c3a3e'); this.arrows(c, x, y, j, i); if (j.state === 'gone' || j.res === 'towel') { if (!spr(c, 'pipes', 'pipes_towel', x - 11, y - 9)) { box(c, x - 11, y - 7, 22, 14, '#fdf3d8'); c.fillStyle = '#e59aa8'; c.fillRect(x - 7, y - 6, 2, 12); c.fillRect(x + 5, y - 6, 2, 12); c.fillStyle = INK; c.fillRect(x - 11, y - 1, 22, 1); } return; }
    if (j.state === 'old') { const up = clamp(j.off / j.need, 0, 1) * 3; disc(c, x, y, 9, 9, '#3a2e3e'); ring(c, x, y - up, j.a, 8 + up * .5, '#8a4526', '#b9683c'); c.fillStyle = '#d98a50'; for (let q = 0; q < 4; q++) c.fillRect(rnd(x + Math.cos(q * 1.9 + i) * 5), rnd(y - up + Math.sin(q * 1.9 + i) * 5), 1, 1); return; }
    // the new one: up off the seat while it's loose, then the red rubber shows: a thin even line is snug, fat and lumpy is too much
    const f = this.fresh[i], up = k < 0 ? 5 * Math.min(1, -k * j.long / j.free) : 0; disc(c, x, y, 9, 9, '#2c2434'); if (k > 0) { const g = 8.6 + clamp(k, 0, 1) * 1.6 + Math.max(0, k - 1) * 3.4; for (const [o, col] of [[1, INK], [0, rub]]) for (let q = 0; q < 72; q++) { if (k < .68 && (q % 24) / 24 > .25 + k) continue; const a = q / 72 * TAU, lump = k > 1 + OK * .6 ? Math.sin(a * 7 + i) * (k - 1) * 2 : 0, r = g + o + lump; for (let z = 7; z <= r; z++) { c.fillStyle = col; c.fillRect(rnd(x + Math.cos(a) * z), rnd(y + Math.sin(a) * z), 1, 1); } } }
    if (up > .5) { c.fillStyle = 'rgba(24,16,34,.55)'; disc(c, x + up, y + up, 9, 9, '#3f4656'); } if (f < 1 && f < .35) return; const dy = f < 1 && !this.rm ? -(1 - f) * 26 : 0; ring(c, x - up * .4, y - up + dy, j.a, 8 + up * .35, '#a8b2c4', '#e8edf4'); if (k > 1 + OK) { line(c, [[x - 6, y - 3], [x - 4, y], [x - 5, y + 3]], INK); if (k > 1.6) line(c, [[x + 4, y - 5], [x + 6, y - 1], [x + 4, y + 2]], INK); }
  }
  arrows(c, x, y, j, i) {      // only on the one in your hand, or once its water's off: the way it needs to go right now: left on an old ring, right on a new one, nothing once it's snug, back a bit if it's too tight
    const s = this.sim, k = s.tight(j), d = s.phase !== 'work' || (s.V[j.pipe].on && j.state === 'old' && !(this.hold && this.hold.q === j)) || j.state === 'gone' ? 0 : j.state === 'old' ? -1 : k < 1 - OK ? 1 : k > 1 + OK ? -1 : 0, hot = this.sq === i && !this.rm && Math.sin(this.t * 9) > 0; if (d) this.curl(c, x, y, 14, d, hot ? '#fff' : '#ffd84a'); }
  curl(c, x, y, R, d, col) { for (const o of [0, Math.PI]) { const a0 = -2.2 + o; for (const [g, cc] of [[1, INK], [0, col]]) { for (let q = 0; q <= 16; q++) { const a = a0 + d * q / 16 * 1.25 + (d < 0 ? 1.25 : 0); c.fillStyle = cc; c.fillRect(rnd(x + Math.cos(a) * R) - g, rnd(y + Math.sin(a) * R) - g, 1 + g * 2, 1 + g * 2); } const e = a0 + (d > 0 ? 1.25 : 0), px = x + Math.cos(e) * R, py = y + Math.sin(e) * R, tx = -Math.sin(e) * d, ty = Math.cos(e) * d, nx = Math.cos(e), ny = Math.sin(e), z = 3.2 + g; poly(c, [[px + tx * (z + 1.5), py + ty * (z + 1.5)], [px + nx * z - tx * g, py + ny * z - ty * g], [px - nx * z - tx * g, py - ny * z - ty * g]], cc); } }
  }
  // The same ring from the side, up where no thumb is, the whole time it's turning. The ring winds down the threads: fewer show under it with every turn, till there's none, and the rubber is one even red line. That's snug. Past that it bulges, then it splits. An old one goes the other way
  closeup(c) {
    const h = this.hold, s = this.sim; if (!h || h.q.v || !['new', 'old'].includes(h.q.state)) return; const j = h.q, old = j.state === 'old', k = old ? 1 : s.tight(j), [px, py] = h.p, W = 64, H = 52, up = py - 32 - H >= this.y0, x = rnd(up ? clamp(px - 32, 2, this.G.AW - W - 2) : px < this.G.AW / 2 ? this.G.AW - W - 2 : 2), y = rnd(up ? py - 31 - H : Math.max(this.y0 + 6, py - 40)), ok = !old && k >= 1 - OK && k <= 1 + OK, bad = !old && k > 1 + OK, sh = bad && !this.rm ? rnd(Math.sin(this.t * 70)) : 0;
    c.fillStyle = INK; c.fillRect(x - 3, y - 3, W + 6, H + 6); c.fillStyle = bad ? '#ff5a4a' : ok && s.first ? '#7be05e' : '#fdf3d8'; c.fillRect(x - 2, y - 2, W + 4, H + 4); if (up) { c.fillStyle = INK; c.fillRect(px - 1, y + H + 3, 2, 4); }
    if (!spr(c, 'pipes_side', 'side_back', x, y)) { c.fillStyle = '#3a2e2c'; c.fillRect(x, y, W, H); } if (!spr(c, 'pipes_side', 'pipe_thread' + (old ? '_rust' : ''), x + 21, y)) { c.fillStyle = '#5a6478'; c.fillRect(x + 21, y, 22, H); c.fillStyle = '#d8dfea'; for (let q = 0; q < H; q += 4) c.fillRect(x + 21, y + q, 22, 2); } if (!spr(c, 'pipes_side', 'pipe_seat', x + 9, y + 40)) box(c, x + 9, y + 40, 46, 12, '#8c97a8');
    const g = old ? 'snug' : k < 0 ? 'loose' : k < 1 - OK ? 'touch' : ok ? 'snug' : k < 1.65 ? 'bulge' : 'split', top = rnd(old ? 23 - clamp(j.off / j.need, 0, 1) * 22 : k < 0 ? 20 - clamp(-k * j.long / j.free, 0, 1) * 19 : k < 1 - OK ? 21 : ok ? 23 : 24);
    if (!spr(c, 'pipes_side', 'gasket_' + g, x + 10, y + 33)) { c.fillStyle = '#e2574c'; c.fillRect(x + 18, y + 37, 28, 3); }
    // the ridges slide with the wrench: turned to the right, the near side comes around to the left
    const n = ((Math.floor(j.a * RIDGE) % 4) + 4) % 4; if (!spr(c, 'pipes_side', 'pipe_ring_side_' + (old ? 'rust_' : '') + n, x + 13 + sh, y + top)) box(c, x + 13 + sh, y + top, 38, 14, old ? '#b9683c' : '#e8edf4');
  }
  valve(c, v, i) {
    const s = this.sim, [x, y] = this.W[i], b = this.bump[i] > 0 && !this.rm ? Math.sin(this.bump[i] * 60) * .06 : 0, held = this.hold && this.hold.q === v, d = s.phase !== 'work' ? 0 : !v.on && !s.rest(i) ? -1 : held && v.on && v.open > 0 && s.rest(i) ? 1 : 0; if (d) this.curl(c, x, y, 18.5, d, '#ffd84a'); wheel(c, x, y, this.va[i] + b);      // it only asks for you once its rings are done
  }
  talk(c0) {
    const G = this.G, s = this.sim, S = this.says, h = this.hold; if (S && S.end) { const x = this.F.left ? 14 : G.AW - 14, y = G.bottom - 2; person(c0, this.look, S.t < 1.6 ? 'talk' : 'idle', this.t, x, y); bubble(c0, S.s, x, y - 26, 104, { tx: x, ty: y - 24, top: this.y0 + 2, max: G.AW }); } else if (S) { const [x, y] = this.E[S.at]; bubble(c0, S.s, x, y - 25, 112, { tx: x, ty: y - 22, top: G.top + 18, max: G.AW }); }
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, Math.max(l, G.AW - l)), p.y - (this.rm ? 0 : ease.out(k) * 6), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    if (s.phase !== 'work' || (S && S.t < 1.8 && !(h && !h.q.v))) return; const gap = s.gaps().length, sp = h && !h.q.v && h.q.state === 'old' ? s.spare(h.q)[0] : null, back = s.V.find(v => !v.on && !s.rest(v.i)), drip = s.J.find(j => s.V[j.pipe].on && j.state === 'new' && s.tight(j) > 0 && s.drips(j)), hint = gap ? 'Shut it off! Follow the pipe!' : sp ? `The ${CALL[sp.what]}'s still off.` : back && !(h && !h.q.v) ? `Turn the ${CALL[back.what]} back on.` : drip && s.ready() ? 'That one drips. A bit tighter.' : this.idle > 8 ? (s.V.every(v => v.on) ? "Follow a ring's pipe to its wheel." : 'Righty tighty, lefty loosey.') : ''; if (!hint) return;
    c0.font = '7px "KP", monospace'; const w = c0.measureText(hint).width + 10, y = G.top + 19; c0.fillStyle = gap || sp ? 'rgba(178,58,40,.95)' : 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - w / 2, y, w, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' });
  }
  wrench(c) {      // the jaws are on the ring, the far end is under your thumb, and it bends when the ring won't follow
    const h = this.hold, j = h.q, [x, y] = h.p; if (h.base == null) return; const a = h.base + (j.a - h.ja), b = clamp(j.lead, -.9, .9) * .62, P = []; for (let i = 0; i <= 10; i++) { const k = i / 10, q = a + b * k * k; P.push([x + Math.cos(q) * (8 + k * (REACH + 3)), y + Math.sin(q) * (8 + k * (REACH + 3))]); } for (const [g, col] of [[3, INK], [2, '#e2574c'], [0, '#ff8a7a']]) for (const p of P.slice(2)) for (let u = 0; u < 1; u += .5) { c.fillStyle = col; c.fillRect(rnd(p[0]) - g, rnd(p[1]) - g, g * 2 + 1, g * 2 + 1); }
    for (const [g, col] of [[2.6, INK], [1.5, '#c4ccd8']]) for (const o of [-1, 1]) for (let i = 0; i <= 12; i++) { const q = a + o * i / 12 * 1.05, r = 11; c.fillStyle = col; c.fillRect(rnd(x + Math.cos(q) * r - g), rnd(y + Math.sin(q) * r - g), rnd(g * 2), rnd(g * 2)); }
    if (Math.abs(b) > .2) { const n = Math.abs(b) > .4 ? 3 : 2; for (let i = 0; i < n; i++) { const q = a + b + (b > 0 ? 1 : -1) * (.28 + i * .2); c.fillStyle = '#fff'; c.fillRect(rnd(x + Math.cos(q) * (REACH + 6)), rnd(y + Math.sin(q) * (REACH + 6)), 2, 2); } }
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
