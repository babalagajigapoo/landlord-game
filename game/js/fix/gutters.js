// Gutters. Water sits where the gutter sags. Slide the hooks up or down till every one is a bit lower than the last, all the way to the pipe. (The game without pictures is gutters_sim.js)
import { clamp, ease, dice, INK, Snd, buzz, Bits, text, bubble, hud, spr, part, tile, person, box, pic, lasts } from './frame.js';
import { Lo, poly, line } from './pix.js';
import { Sim, REACH, DEEP, OUT, CELL, load as pics } from './gutters_sim.js';
export { Sim } from './gutters_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['gurgle', 'drip', 'drip2', 'drip3', 'click', 'drain', 'tapwater', 'leaf_scoop_1', 'leaf_scoop_2', 'leaf_scoop_3', 'plop', 'plop2', 'birds_loop', 'switch', 'gate_1', 'gate_2', 'gate_3', 'hose_loop', 'ladder_1', 'ladder_2', 'ladder_3', 'ladder_4', 'tap_metal_1', 'tap_metal_2', 'tap_metal_3'];

export const info = {
  id: 'gutters', title: 'Gutters', kind: 'easy', go: 'Get the ladder', done: 'Down the pipe', ghost: true,
  blurb: "Water goes in one end. That's as far as it's got.",
  steps: ['Slide the hooks up and down. The gutter goes with them.', 'Make it lean toward the pipe all the way, before it runs over.'],
  withKit: ['with a borrowed ladder', 'with your own ladder', 'with the good level'],
  next: ['The class and your own tools would get you an A.', 'The good tools and some practice would get you an S.', 'The advanced class would get you an S+.'],
  pause: "Somebody's holding the hose.",
};
// the same hook, rusted
const rustOf = () => { const c = pic('gutters', 'gut_hook', 1); if (!c) return null; const x = c.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(168,84,38,.72)'; x.fillRect(0, 0, 12, 22); x.fillStyle = '#7a3a1e'; for (const [a, b, w] of [[4, 2, 2], [7, 4, 2], [5, 9, 1], [6, 15, 1], [2, 17, 1], [8, 18, 2]]) x.fillRect(a, b, w, 1); x.globalCompositeOperation = 'destination-over'; return c; };
const rnd = Math.round, W1 = '#eef1f5', W2 = '#c3cad6', W3 = '#8f98ab', IN = '#5b6478', IN2 = '#4a5268', WA = '#4f9fd6', WA2 = '#a9dcf6', WA3 = '#3b84bd';

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.outro = 2.6; this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.dry = F.o.who === 'dez';      // nobody gets dripped on at the Baileys'
    this.says = null; this.said = {}; this.shake = 0; this.flip = sim.mid ? false : this.r() < .5; this.slide = 0; this.rusty = rustOf(); this.clk = 0; this.leaf = null; this.wob = 0; this.ran = 0; this.layout();
  }
  layout() { const G = this.G, tall = G.AH - 231; this.x0 = rnd((G.AW - this.sim.wide) / 2); this.eave = rnd(G.top + 34 + tall * .3); this.y0 = this.eave + 34; this.ground = G.bottom - 24; this.win = { w: 34, h: 26, y: rnd(Math.min(this.ground - 38, this.y0 + 62 + tall * .25)) }; const p = this.X(this.sim.px); this.win.x = this.sim.mid ? 14 : clamp(rnd(G.AW - p) - 12, 12, G.AW - 48); this.tag = { w: 46, h: 17, y: rnd(G.AH - Math.max(20, 95 / (G.k || 3) + 17)), x: this.sim.mid ? (this.F.left ? 6 : G.AW - 52) : p > G.AW / 2 ? 6 : G.AW - 52 }; }
  X(x) { return this.flip ? this.x0 + this.sim.wide - x : this.x0 + x; }
  at(q) { return [this.X(q.x), this.y0 + q.h]; }
  pop(s, x, y, c = '#fff', d = 1.3) { this.pops.push({ s, x, y, c, d, t: 0 }); }
  talk(s) { if (s) this.says = { s, t: 0 }; return !!s; }
  // ---------------------------------------------------------------- the thumb. Take hold of a hook anywhere above or below it, so the thumb doesn't have to be on the water
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over || s.phase !== 'work') return; if (this.slide) return; const T = this.tag; if (this.can() && x > T.x - 5 && x < T.x + T.w + 5 && y > T.y - 5 && y < T.y + T.h + 8) { this.hold = { done: 1 }; Snd.play('click', { vol: .4 }); return; }
    if (y < this.eave - 8 || y > this.y0 + REACH + 46) return; const C = s.clump, q = s.H.map(q => [Math.abs(x - this.X(q.x)), q]).sort((a, b) => a[0] - b[0])[0]; if (C && C.on) { const a = this.X(C.x), b = this.y0 + s.bare(C.x) - 6; if (Math.hypot(x - a, y - b) < 13 && Math.abs(x - a) < q[0]) { this.hold = { leaf: 1, x, y, dx: a - x, dy: b - y }; this.leaf = { x: a, y: b, held: 1 }; Snd.play('leaf_scoop_1', { vol: .5 }); buzz(8); return; } }
    if (s.tomato != null) { const a = this.X(s.tomato); if (Math.abs(x - a) < 9 && Math.abs(x - a) < q[0] && y < this.y0 + s.bare(s.tomato) + 2) { this.wob = .8; Snd.play('leaf_scoop_2', { vol: .35 }); if (!this.said.tomato) { this.said.tomato = 1; this.talk(this.words.tomato && this.words.tomato()); } return; } }
    if (q[0] > 15) return; if (!s.grab(q[1])) { this.drain(); return; } this.hold = { q: q[1], x, y }; Snd.play('click', { vol: .5 }); buzz(8);
  }
  move(x, y) {
    this.idle = 0; const h = this.hold, s = this.sim; if (!h || h.done) return; if (h.leaf) { this.leaf.x = x + h.dx; this.leaf.y = y + h.dy; const a = this.X(s.clump.x), b = this.y0 + s.bare(s.clump.x) - 6; if (s.clump.on && Math.hypot(this.leaf.x - a, this.leaf.y - b) > 11) { s.scoop(); this.drain(); } return; }
    const a = h.q.h; s.pull(h.q, y - h.y); h.y = y; const d = Math.abs(h.q.h - a); if (d) { this.clk += d; this.moved = true; if (this.clk > 3) { this.clk = 0; Snd.play('ladder', { vol: .22 }); buzz(4); } } this.drain();
  }
  up(x, y, lost) { const h = this.hold, s = this.sim; this.hold = null; if (!h) return; if (h.done) { const T = this.tag; if (!lost && x > T.x - 8 && x < T.x + T.w + 8 && y > T.y - 8 && y < T.y + T.h + 12) s.finish(); } else if (h.leaf) { if (s.clump.on) this.leaf = null; else { this.leaf.held = 0; this.leaf.vy = -30; this.leaf.vx = this.r.span(-14, 14); } } else s.let(); this.drain(); }
  can() { return !this.sim.first && this.moved && this.sim.phase === 'work'; }
  // round to the back of the house: this wall slides away and the next one comes in
  carry(dt) { const s = this.sim, a = this.slide; this.slide += dt * (this.rm ? 9 : 2.2); if (a < .5 && this.slide >= .5) { s.build(s.side + 1); this.flip = s.mid ? false : this.r() < .5; this.leaf = null; this.moved = false; this.ran = 0; this.bits.a = []; this.layout(); this.idle = 0; } if (this.slide >= 1) this.slide = 0; }
  over(x) { const w = this.win; return x > w.x - 4 && x < w.x + w.w + 4; }      // is somebody under this bit?
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; for (const [k, i, a] of E) {
      if (k === 'rust') { Snd.play('gate', { vol: .6 }); buzz([12, 25, 12]); this.stuck = { i, t: .3 }; const p = this.at(s.H[i]); this.pop('Rusted solid', p[0], p[1] + 16, '#f0b48a', 1.2); } else if (k === 'next') this.slide = .001;
      else if (k === 'stop') { Snd.play('tap_metal', { vol: .4 }); buzz(18); } else if (k === 'set') { Snd.play(a > 0 ? 'gate' : 'click', { vol: .55 }); buzz(12); if (a > 0 && !this.said.slip) { this.said.slip = 1; const p = this.at(s.H[i]); this.pop('It drops a hair', p[0], p[1] + 16, '#ffe9a0', 1.7); } } else if (k === 'scoop') { Snd.play('leaf_scoop_3', { vol: .9 }); Snd.play('plop', { vol: .5 }); buzz([15, 20, 25]); const p = [this.X(s.clump.x), this.y0 + s.bare(s.clump.x) - 8]; this.bits.burst(9, p[0], p[1], () => ({ vx: this.r.span(-35, 35), vy: this.r.span(-45, 0), c: this.r.pick(['#8a5a2e', '#c98a3a', '#6f9a3e']), life: .8, g: 130, w: 2 })); }
      else if (k === 'drip') { Snd.play('drip', { vol: .7 }); buzz(10); } else if (k === 'pour') { buzz([30, 20, 30]); this.shake = .15; if (!this.dry && !this.said.drip) { this.said.drip = 1; this.talk(this.words.drip && this.words.drip()); } }
      else if (k === 'hose') { Snd.play('switch', { vol: .7 }); Snd.play('drain', { vol: .8, delay: .15 }); buzz([20, 30, 60]); this.pop('Hose off', this.G.AW / 2, this.eave - 4, '#bfe0f2', 1.2); } else if (k === 'over') { const bad = s.sags().length > 0; this.pop(bad ? 'It still sags' : 'All the way down', this.G.AW / 2, this.y0 + REACH + 26, bad ? '#bfe0f2' : '#ffe04a', 2.4); this.talk(bad ? this.words.sag && this.words.sag() : this.words.gush && this.words.gush()); this.end = 1; }
    }
  }
  step(dt) {
    const s = this.sim; this.t += dt; this.idle += dt; s.step(dt); this.drain(); if (this.shake > 0) this.shake -= dt; if (this.wob > 0) this.wob -= dt; if (this.stuck && (this.stuck.t -= dt) <= 0) this.stuck = null; if (this.slide) this.carry(dt); if (this.says && (this.says.t += dt) > (this.end ? 9 : lasts(this.says.s))) this.says = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
    if (!this.said.start && s.t > 1.2) { this.said.start = 1; this.talk(this.words.start && this.words.start()); } if (s.tomato != null && !this.said.tomato && !this.says && s.t > 9 && s.pour === 0) { this.said.tomato = 1; if (this.talk(this.words.tomato && this.words.tomato())) this.wob = .6; } if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
    const L = this.leaf; if (L && !L.held) { L.vy += 260 * dt; L.x += L.vx * dt; L.y += L.vy * dt; if (L.y > this.ground + 6) { this.leaf = null; Snd.play('plop2', { vol: .5 }); } }
    // water you can see is water you can hear, for as long as it runs
    const out = clamp(s.out / 60, 0, 1.4); if (out > .3 && !this.ran) { this.ran = 1; Snd.play('gurgle', { vol: .6 }); } const sp = clamp(s.pour * 1.2, 0, 1); Snd.loop('hose_loop', s.hose ? .1 + sp * .16 : 0); Snd.loop('tapwater', Math.min(1, out * .55 + sp * .4)); Snd.loop('birds_loop', .12);
    if (s.brim > 0) { if (this.r() < dt * (s.brim > 1 ? 45 : 7)) this.fall(this.X(s.sx) + this.r.span(-3, 3), this.y0 + s.bare(s.sx) - DEEP + 2, s.brim > 1); if (s.brim <= 1 && this.r() < dt * 3) Snd.play(['drip', 'drip2', 'drip3'][this.r.int(0, 2)], { vol: .4 }); }
  }
  fall(x, y, hard) { this.bits.add({ x, y, vx: this.r.span(-4, 4), vy: hard ? this.r.span(-8, 20) : 0, c: this.r() < .35 ? '#fff' : WA2, w: hard ? 2 : 1, h: 2, life: .9, g: 230 }); }
  // ---------------------------------------------------------------- the hand that shows how. It starts at the pipe and works its way back
  next() {
    const s = this.sim, P = s.pieces(); let best = null; for (const k of [true, false]) { let m = OUT; for (const p of P.filter(p => (p.a.x < s.px) === k).reverse()) { if (!p.ok && !best) { const q = !p.a.rust && Math.abs(p.a.h - p.a.good) > .9 ? p.a : P.filter(z => (z.a.x < s.px) === k).reverse().map(z => z.a).find(z => !z.rust && Math.abs(z.h - z.good) > .9); if (q) best = { q, to: this.aim(q) }; } m = Math.min(m, p.a.h); } } return best;
  }
  aim(q) { return Math.max(0, q.good - this.sim.hand.slip); }      // where to let go, so it ends up right
  show() {
    const s = this.sim; if (this.slide || s.phase !== 'work' || this.hold || s.H.some(q => q.slip > 0)) return null; if (s.clump && s.clump.on && (s.pour > 0 || !this.next())) { const x = this.X(s.clump.x), y = this.y0 + s.bare(s.clump.x) - 6; return { step: 'leaves', path: [[x, y], [x, y - 26]], exact: true, wait: 6 }; }
    const n = this.next(); if (!n || s.clear()) return null; const [x, y] = this.at(n.q); if (!s.first) n.to = n.q.h + clamp(n.to - n.q.h, -7, 7);      /* after the first time it only says which one, and which way */ return { step: 'hook', id: 'hook' + n.q.i, path: [[x, y + 6], [x, y + 6 + n.to - n.q.h]], exact: true, sp: 22 };
  }
  // ---------------------------------------------------------------- pictures
  draw(c0) {
    const G = this.G, s = this.sim, W = Math.ceil(G.AW), H = Math.ceil(G.AH), c = this.lo.start(W, H), t = this.rm ? 0 : this.t, sh = this.shake > 0 && !this.rm ? rnd(Math.sin(this.t * 80) * 1.4) : 0; c.save(); c.translate(this.slide ? rnd((this.slide < .5 ? -ease.in(this.slide * 2) : 1 - ease.out(this.slide * 2 - 1)) * (W + 4)) : 0, sh);
    c.fillStyle = '#a9d3f2'; c.fillRect(0, 0, W, this.eave); c.fillStyle = '#c8e4f8'; for (const [x, y, w] of [[12, 24, 22], [80, 21, 30]]) { c.fillRect(x, G.top + y - 6, w, 3); c.fillRect(x + 4, G.top + y - 9, w - 10, 3); }
    tile(c, 'gutters', 'gut_wall', 0, this.eave, W, this.ground - this.eave); tile(c, 'gutters', 'gut_eave', 0, this.eave - 12, W, 14); c.fillStyle = 'rgba(52,36,56,.28)'; c.fillRect(0, this.eave + 2, W, 3); this.window(c); c.fillStyle = INK; c.fillRect(0, this.ground, W, 1); c.fillStyle = '#6fa047'; c.fillRect(0, this.ground + 1, W, H); c.fillStyle = '#86b957'; c.fillRect(0, this.ground + 1, W, 2); c.fillStyle = '#5a8a3c'; for (let i = 0; i < 16; i++) c.fillRect((i * 37 + 5) % W, this.ground + 6 + (i * 13) % 15, 3, 1);
    this.pipe(c, t); for (const q of s.H) this.strap(c, q); this.gutter(c, t); this.hoses(c, t); if (s.tomato != null) this.tomato(c, t); if (s.clump && s.clump.on && !this.leaf) spr(c, 'gutters', 'gut_clump', rnd(this.X(s.clump.x)) - 9, rnd(this.y0 + s.bare(s.clump.x)) - 11); for (const q of s.H) this.cradle(c, q); if (s.hand.bubble) this.levels(c);
    if (this.leaf) spr(c, 'gutters', 'gut_clump', rnd(this.leaf.x) - 9, rnd(this.leaf.y) - 6); if (this.can() && !this.slide) this.button(c); c.restore(); this.bits.draw(c); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); if (this.can() && !this.slide) { const T = this.tag; text(c0, 'Hose off', T.x + T.w / 2, T.y + 11, { align: 'center', color: '#fff' }); }
    this.speak(c0); hud(c0, this.F, info.title, s.side + (s.phase === 'over' || s.phase === 'next' ? 1 : 0), s.sides);
  }
  window(c) {
    const w = this.win, x = w.x, y = w.y; box(c, x - 3, y - 3, w.w + 6, w.h + 6, W1); box(c, x, y, w.w, w.h, '#39406a'); c.fillStyle = '#4a527f'; c.fillRect(x + 1, y + 1, w.w - 2, 9); c.save(); c.beginPath(); c.rect(x + 1, y + 1, w.w - 2, w.h - 2); c.clip(); const wet = !this.dry && this.sim.brim > 1 && this.sim.sx != null && this.over(this.X(this.sim.sx)), sp = this.says && this.says.t < 1.6; person(c, this.look, sp ? 'talk' : 'idle', this.t, rnd(x + w.w / 2 + (wet ? (this.X(this.sim.sx) > x + w.w / 2 ? -7 : 7) : 0)), y + w.h + 3); c.restore();
    c.fillStyle = this.dry ? '#e9edf4' : '#fff'; if (this.dry) { c.fillRect(x + 1, y + 6, w.w - 2, 2); c.fillStyle = 'rgba(200,230,255,.6)'; for (let i = 0; i < 6; i++) c.fillRect(x + 7 - i, y + 11 + i, 2, 1); } box(c, x - 6, y + w.h + 1, w.w + 12, 6, W1); c.fillStyle = W2; c.fillRect(x - 5, y + w.h + 5, w.w + 10, 1);
  }
  pipe(c, t) { const s = this.sim, x = rnd(this.X(s.px)), y = this.y0 + OUT + 2, f = x > this.G.AW / 2, e = this.ground - 15; tile(c, 'gutters', 'gut_pipe', x - 5, y + 14, 10, e - y - 12); spr(c, 'gutters', 'gut_pipe_top', x - 8, y - 1); const on = s.out > 8; spr(c, 'gutters', 'gut_pipe_end_' + (on ? 1 : 0), f ? x - 19 : x - 5, e, { flip: f }); if (on && s.out > 60 && this.r() < .5 && !this.rm) { const a = f ? x - 18 : x + 18; this.bits.add({ x: a, y: e + 9, vx: (f ? -1 : 1) * this.r.span(14, 50), vy: this.r.span(-40, 0), c: this.r() < .4 ? '#fff' : WA2, w: 2, h: 2, life: .6, g: 200 }); } }
  // the plate stays on the board, the strap gets as long as it has to
  strap(c, q) { const [x, y] = this.at(q); if (q.rust && this.rusty) { const j = this.stuck && this.stuck.i === q.i && !this.rm ? rnd(Math.sin(this.stuck.t * 70)) : 0, a = rnd(x) - 6 + j, p = this.eave - 4; c.drawImage(this.rusty, 4, 8, 4, 4, a + 4, p + 6, 4, rnd(y) - p - 6); c.drawImage(this.rusty, 0, 0, 12, 7, a, p, 12, 7); return; } const n = this.hold && this.hold.q === q ? 'gut_hook_held' : 'gut_hook', a = rnd(x) - 6, p = this.eave - 4; part(c, 'gutters', n, 4, 8, 4, 4, a + 4, p + 6, 4, rnd(y) - p - 6); part(c, 'gutters', n, 0, 0, 12, 7, a, p); }
  cradle(c, q) { const [x, y] = this.at(q); if (q.rust && this.rusty) { c.drawImage(this.rusty, 0, 13, 12, 9, rnd(x) - 6, rnd(y) - 6, 12, 9); return; } part(c, 'gutters', this.hold && this.hold.q === q ? 'gut_hook_held' : 'gut_hook', 0, 13, 12, 9, rnd(x) - 6, rnd(y) - 6); }
  // cut open, so you see in: the back wall, the water, the floor, and what's left of the front
  gutter(c, t) {
    const s = this.sim, a = rnd(this.X(0)), b = rnd(this.X(s.wide)), x0 = Math.min(a, b), x1 = Math.max(a, b), Y = x => { const u = this.flip ? s.wide - (x - this.x0) : x - this.x0; return [rnd(this.y0 + s.bare(u)), u]; };
    for (let x = x0 - 1; x <= x1; x++) { const [y, u0] = Y(clamp(x, x0, x1 - 1)), u = clamp(u0, 0, s.wide - .01), T = y - DEEP - 2; if (x === x0 - 1 || x === x1) { c.fillStyle = INK; c.fillRect(x, T, 1, DEEP + 7); continue; } c.fillStyle = INK; c.fillRect(x, T - 1, 1, DEEP + 9); c.fillStyle = W1; c.fillRect(x, T, 1, 1); c.fillStyle = IN; c.fillRect(x, T + 1, 1, DEEP + 1); c.fillStyle = IN2; c.fillRect(x, T + 1, 1, 2);
      const i = Math.floor(u / CELL), k = clamp(u / CELL - .5, 0, s.N - 1), i0 = Math.floor(k), f = k - i0, dp = s.d[i0] * (1 - f) + s.d[Math.min(s.N - 1, i0 + 1)] * f, dam = s.dam(u), d = dam ? 0 : dp > .25 ? Math.max(1, rnd(Math.min(dp, DEEP + 1.6))) : 0; if (d > 0) { c.fillStyle = WA; c.fillRect(x, y - d, 1, d); c.fillStyle = WA3; if (d > 4) c.fillRect(x, y - 2, 1, 2); const go = s.q[i] * (this.flip ? -1 : 1); c.fillStyle = Math.abs(go) > 14 && ((x - rnd(t * Math.sign(go) * 34)) % 7 + 7) % 7 < 3 ? '#fff' : WA2; c.fillRect(x, y - d, 1, 1); if (d > 6 && (x * 7 + 3) % 11 === 0) { c.fillStyle = WA2; c.fillRect(x, y - d + 3 + (x % 3), 1, 1); } }
      c.fillStyle = W1; c.fillRect(x, y, 1, 3); c.fillStyle = W2; c.fillRect(x, y + 3, 1, 2); c.fillStyle = W3; c.fillRect(x, y + 4, 1, 1); if (Math.abs(u - s.px) < 5) { c.fillStyle = IN2; c.fillRect(x, y, 1, 5); if (d > 0 || s.out > 8) { c.fillStyle = (x + rnd(t * 22)) % 3 ? WA : WA2; c.fillRect(x, y, 1, 6); } } }
    // over the lip and down the wall
    if (s.brim > 0) { const x = rnd(this.X(s.sx)), y = rnd(this.y0 + s.bare(s.sx)) - DEEP - 2, w = s.brim > 1 ? clamp(rnd(s.pour * 5) + 5, 6, 13) : 3, h = s.brim > 1 ? this.ground - y : 9; for (let k = 0; k < w; k++) { const a = x - (w >> 1) + k, o = Math.abs(k - w / 2 + .5) < 2 ? 0 : 2; c.fillStyle = (k + rnd(t * 9)) % 3 ? WA : WA2; c.fillRect(a, y + o, 1, h - o); } if (s.brim > 1) { c.fillStyle = '#fff'; for (let j = 0; j < h; j += 13) c.fillRect(x - 1 + ((j / 13) % 3), y + (j + rnd(t * 90)) % h, 1, 4); } }
  }
  hoses(c, t) { const s = this.sim, one = (x, d) => { const y = rnd(this.y0 + s.bare(x)), X = rnd(this.X(x)), f = this.flip ? d > 0 : d < 0, a = y - DEEP - 20; spr(c, 'gutters', 'gut_hose', f ? X - 4 : X - 21, a, { flip: f }); c.fillStyle = '#a9d3f2'; if (!s.hose) return; const i = Math.floor(x / CELL), e = y - rnd(s.d[i]); for (let k = 0; k < 3; k++) { c.fillStyle = (k + rnd(t * 16)) % 3 ? WA2 : '#fff'; c.fillRect(X - 1 + k, a + 15, 1, Math.max(1, e - a - 14)); } }; one(7, 1); if (s.mid) one(s.wide - 7, -1); }
  tomato(c, t) { const s = this.sim, x = rnd(this.X(s.tomato)), y = rnd(this.y0 + s.bare(s.tomato)); c.save(); c.translate(x, y); if (this.wob > 0 && !this.rm) { const k = Math.sin(this.wob * 26) * this.wob * .2; c.transform(1, 0, k, 1, 0, 0); } spr(c, 'gutters', 'gut_tomato', -10, -25); c.restore(); }
  levels(c) { for (const p of this.sim.pieces()) { const x = rnd((this.X(p.a.x) + this.X(p.b.x)) / 2), y = rnd(this.y0 + (p.a.h + p.b.h) / 2) + 7, up = this.X(p.a.x) < this.X(p.b.x) ? -1 : 1, k = clamp((p.b.h - p.a.h) * .7, -4, 4); part(c, 'gutters', 'gut_bubble', 0, 0, 12, 7, x - 6, y); c.fillStyle = p.ok ? '#b9e06a' : '#ff9a8a'; c.fillRect(x - 5, y + 2, 10, 3); c.fillStyle = '#fff'; c.fillRect(rnd(x + up * k) - 1, y + 2, 3, 3); } }
  button(c) { const T = this.tag, d = this.hold && this.hold.done ? 1 : 0; box(c, T.x, T.y + d, T.w, T.h, d ? '#22285a' : '#313a7c'); if (!d) { c.fillStyle = '#4a55a5'; c.fillRect(T.x + 1, T.y + 1, T.w - 2, 1); } }
  speak(c0) {
    const G = this.G, s = this.sim, S = this.says, w = this.win; if (S) { const x = w.x + w.w / 2; bubble(c0, S.s, clamp(x, 40, G.AW - 40), w.y - 1, 104, { tx: x, ty: w.y + 6, top: G.top + 18, max: G.AW }); }
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, G.AW - l), p.y - (this.rm ? 0 : ease.out(k) * 6), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    if (s.phase !== 'work') return; const over = s.brim > 0, hint = over ? (s.brim > 1 ? "It's going over! Lift that bit!" : "It's nearly over the edge.") : this.idle > 8 && !s.clear() ? (this.next() ? 'Water sits where the gutter sags.' : 'Something is in the way.') : ''; if (!hint) return; c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = G.top + 18; c0.fillStyle = over ? 'rgba(178,58,40,.95)' : 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' });
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
