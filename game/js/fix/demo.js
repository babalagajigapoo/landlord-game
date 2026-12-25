// Fix It Up: Demolition Day. The hammer wanders over the wall by itself. Tap when it lines up. Posts and anything with tape on it stay. (The game without pictures is demo_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, wrap, box, bubble, hud, spr, tile, person, lasts } from './frame.js';
import { Lo, disc, line, glow } from './pix.js';
import { Sim, W, CW, COLS, UP, LOW, RH, FALL, BONK, MISS } from './demo_sim.js';
export { Sim, load } from './demo_sim.js';

export const info = {
  ghost: true,
  id: 'demolition', title: 'Demolition Day', kind: 'middle', go: 'Get the hammer', done: 'The kitchen is out',
  blurb: 'The old kitchen has to come out before a new one goes in.',
  steps: ['The hammer goes where it likes. Tap when it lines up.', 'Bare posts stay, and so does anything with tape on it.'],
  withKit: ['with a borrowed hammer', 'with your own kit', 'with the good kit'],
  next: ['The class and your own kit would get you a B.', 'The good kit and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: "Nobody's touching the hammer until you're back.",
};
const DUST = ['#f4ead2', '#e6d8b8', '#d3c39c', '#fff8e6'], WOOD = ['#c98f4a', '#8a5a30', '#e0ae6a', '#5a3a26'];
// where the head and the grip are in each hammer picture (assets/fix/demo.json, notes)
const HEAD = { rest: [[21, 28], [21, 22], [21, 16]], back: [[26, 32], [27, 27], [27, 22]], swing: [[19, 30], [18, 24], [19, 19]], hit: [[16, 35], [15, 30], [14, 25]] };

const GRIP = { rest: [[24, 51], [25, 51], [26, 51]], back: [[14, 52], [12, 52], [9, 52]], swing: [[27, 51], [29, 51], [32, 51]], hit: [[31, 52], [34, 52], [37, 52]] };

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.bits = new Bits(F.rm, true); this.lo = new Lo(); this.lo2 = new Lo(); this.t = 0; this.shake = 0; this.drop = 0; this.dropTo = 0; this.dropV = 0; this.pops = []; this.puffs = []; this.wob = new Map(); this.idle = 0; this.cap = null; this.says = null; this.done = null; this.outro = 1.6; this.flash = null; this.slide = 0; this.pick = []; this.side = 1; this.hop = null; this.on = null; this.fresh = 0; this.gAt = null; this.floorThing = sim.r.pick(['clock', 'phone']);
    this.words = F.o.words || {}; this.look = F.o.sprite || (sim.who === 'dez' ? 'bailey_dez' : sim.who); if (!person(this.lo2.start(8, 8), this.look, 'idle', 0, 0, 0)) sim.turned = true;      // no picture of them, no turn: nobody invisible swings a hammer
    this.layout(); this.ham = sim.mark.slice(); this.art();
  }
  layout() { const G = this.G, s = this.sim; this.x0 = Math.round((G.AW - W) / 2); this.cy = Math.floor(G.top) + 17; this.y0 = this.cy + 14; this.H = s.H; this.floor = this.y0 + s.H; s.leftHanded = this.F.left; s.floorH = G.bottom - this.floor; s.mouth = { x: this.F.left ? 12 : W - 12, y: s.H + s.floorH - 38, w: 13 }; this.barY = Math.floor(G.bottom) - 14; }
  // the wall is painted once, and then holes get knocked in it
  art() {
    const s = this.sim, B = this.backC = document.createElement('canvas'), P = this.frontC = document.createElement('canvas'); B.width = P.width = W; B.height = P.height = this.H; const b = B.getContext('2d'), p = P.getContext('2d'), band = s.rows * RH, inside = s.older == null ? 'demo_lath' : 'demo_older_' + s.older;
    if (!tile(b, 'demo', 'demo_lath', 0, 0, W, this.H)) { b.fillStyle = '#5a4030'; b.fillRect(0, 0, W, this.H); } if (s.older != null) tile(b, 'demo', inside, 0, UP, W, band); b.fillStyle = 'rgba(35,24,52,.28)'; b.fillRect(0, 0, W, this.H); if (s.older != null) { b.fillStyle = 'rgba(255,240,200,.10)'; b.fillRect(0, UP, W, band); }
    for (const c of s.beams) { b.fillStyle = 'rgba(35,24,52,.5)'; b.fillRect(c * CW - 1, 0, 13, this.H); if (!tile(b, 'demo', 'demo_beam', c * CW, 0, CW, this.H)) { b.fillStyle = '#8a5a30'; b.fillRect(c * CW, 0, CW, this.H); } }
    if (!tile(p, 'demo', 'demo_plaster', 0, 0, W, this.H)) { p.fillStyle = '#f0e0a8'; p.fillRect(0, 0, W, this.H); } const th = Math.min(20, band - 20); tile(p, 'demo', 'demo_tiles', 0, UP, W, th); p.fillStyle = 'rgba(52,36,56,.18)'; p.fillRect(0, UP + th, W, 1); p.clearRect(0, 0, W, UP); p.clearRect(0, this.H - LOW, W, LOW);
    for (const q of s.cells) { p.fillStyle = 'rgba(82,58,56,.34)'; if (!s.beams.includes(q.c - 1) && q.c > 0) for (let y = q.y; y < q.y + q.h; y++) p.fillRect(q.x + ((y * 7) % 5 < 2 ? 1 : 0), y, 1, 1); if (q.j) for (let x = q.x; x < q.x + q.w; x++) p.fillRect(x, q.y + ((x * 3) % 7 < 3 ? 1 : 0), 1, 1); }
    for (const c of s.beams) { p.clearRect(c * CW, UP, CW, band); for (let y = UP; y < UP + band; y++) { const a = (y * 5) % 7 < 3 ? 1 : 0; p.fillStyle = '#a08a62'; if (c) p.fillRect(c * CW - 1, y, 1, 1); if (c < COLS - 1) p.fillRect(c * CW + CW, y, 1, 1); p.fillStyle = 'rgba(35,24,52,.35)'; p.fillRect(c * CW, y, 1 + a, 1); } }
    this.p = p;
  }
  // knock one piece of plaster out, with a ragged edge that never eats into a post
  hole(c) {
    const p = this.p, r = this.r, s = this.sim, L = !s.beams.includes(c.c - 1) && c.c > 0, R = !s.beams.includes(c.c + c.n) && c.c + c.n < COLS; for (let j = 0; j < c.h; j++) { const a = L ? r.int(0, 2) : 0, b = R ? r.int(0, 2) : 0; p.clearRect(c.x - a, c.y + j, c.w + a + b, 1); }
    const id = p.getImageData(0, UP, W, s.rows * RH), D = id.data, w = W, h = s.rows * RH, on = (x, y) => x >= 0 && x < w && y >= 0 && y < h && D[(y * w + x) * 4 + 3] > 0, edge = []; for (let y = Math.max(0, c.y - UP - 2); y < Math.min(h, c.y - UP + c.h + 2); y++) for (let x = Math.max(0, c.x - 4); x < Math.min(w, c.x + c.w + 4); x++) if (on(x, y) && ((x > 0 && !on(x - 1, y)) || (x < w - 1 && !on(x + 1, y)) || (y > 0 && !on(x, y - 1)) || (y < h - 1 && !on(x, y + 1)))) edge.push([x, y]);
    for (const [x, y] of edge) { p.fillStyle = (x * 7 + y * 3) % 4 ? '#a08a62' : '#fff3cf'; p.fillRect(x, y + UP, 1, 1); }
  }
  pop(t, x, y, c = '#ffe9a0', d = .8, px = 10.667) { this.pops.push({ t: 0, d, s: t, x, y, c, px }); }
  caption(s, d = 4.2) { if (s) this.cap = { s, t: 0, d }; }
  say(line, side) { if (line) this.says = { line, t: 0, side }; }
  puff(x, y, n, spread) { if (this.rm) n = Math.min(n, 1); for (let i = 0; i < n; i++) this.puffs.push({ x: x + this.r.span(-spread, spread), y: y + this.r.span(-spread, spread) * .7, t: -i * .025, d: this.r.span(.45, .8), vx: this.r.span(-16, 16), vy: this.r.span(-14, -2) }); if (this.puffs.length > 40) this.puffs.splice(0, this.puffs.length - 40); }
  // ---------------------------------------------------------------- the thumb
  begin() { Snd.play('step', { vol: .5 }); Snd.play('concrete_drop', { vol: .5, delay: .25 }); }
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over) return; const on = q => q && x > q[0] - 4 && x < q[0] + q[2] + 4 && y > q[1] - 4 && y < q[1] + q[3] + 4;
    if (s.turn && s.turn.s === 'ask' && on(this.sureBox)) { s.sure(); Snd.play('tap_wall'); this.drain(); return; } if (on(this.leaveBox)) { Snd.play('tap_wall'); s.enough(); this.drain(); return; }
    if (s.tap()) this.side = s.sw.x > W / 2 ? -1 : 1; else if (s.phase === 'swing') Snd.play('tap_wall', { vol: .2 }); this.drain();
  }
  move() {}
  up() {}
  drain() { const E = this.sim.ev; this.sim.ev = []; for (const e of E) this.hear(e); }
  hear([k, a, b, c, d, d2]) {
    const X = this.x0, Y = this.y0, B = this.bits, s = this.sim, r = this.r, spray = (n, x, y, col, sp) => B.burst(n, X + x, Y + y, () => ({ vx: r.span(-sp, sp), vy: r.span(-sp * 1.1, sp * .3), w: r.int(1, 3), h: r.int(1, 2), vr: r.span(-14, 14), r: 1, c: r.pick(col), life: r.span(.5, 1), g: 240 }));
    if (k === 'swing') { this.from = this.ham.slice(); buzz(8); Snd.play('swing', { vol: 1 }); }
    else if (k === 'beat') { if (s.ready() && !this.rmT) this.rmT = 1; }
    else if (k === 'hit') { const w = d2, air = w && w.k === 'gone'; this.hitAt = [a, b, c, !!d]; if (d && this.tp) { const P = this.tp, q = this.body('hit', this.x0 + a, this.y0 + b, P.side); P.x = q[0]; P.y = q[1]; P.pose = 'hit'; P.walk = 0; P.v = 0; } if (!d) this.ham = [a, b]; if (air) { Snd.play('wall_hit', { vol: .2 }); return; } this.flash = [a, b, c]; const u = s.unitAt(a, b); if (!u) Snd.play('wall_hit', { vol: .5 + c * .5 });      /* a cabinet, the stove and the window have their own, right after this */ buzz([30 + Math.round(c * 40)]); this.shake = 0; this.shakeNext = .12 + c * .26; if (s.sw && s.sw.big && !d) this.pop('BIG ONE', X + clamp(a, 28, 92), Y + Math.max(b - 16, 8), '#ffb04a', 1); }
    else if (k === 'miss') { Snd.play('swing', { vol: .7 }); this.hop = { t: 0, d: MISS, x: a, y: b, miss: 1 }; this.pop('Missed', X + a, Y + b - 10, '#fff', .8, 7.111); spray(4, a, b, WOOD, 30); if (s.misses === 1) this.missT = 2.6; }
    else if (k === 'clean') { this.hop = { t: 0, d: s.hand.rest, x: b, y: c }; if (s.pips === s.hand.big) { Snd.play('ting_pipe', { vol: .35, delay: .12 }); this.fresh = .5; } }
    else if (k === 'cab') { this.wob.set(a, .4); spray(a.hp ? 12 : 30, b, c, WOOD, a.hp ? 70 : 120); this.puff(b, c, a.hp ? 2 : 6, a.hp ? 5 : 15); Snd.play('wood_snap', { vol: 1 }); if (!a.hp) { Snd.play('rubble', { vol: .8, delay: .04 }); this.pop('CRASH', X + a.x + 20, Y + a.y + 16, '#ffe9a0', .9); buzz([50, 30, 40]); this.shake = Math.max(this.shakeNext, .34); } }
    else if (k === 'wall') { for (const q of s.cells) if (q.gone && !q.cut) { q.cut = 1; this.hole(q); this.puff(q.x + 5, q.y + 10, 1, 5); } spray(16 + c * 4, a, b, DUST, 90); this.puff(a, b, 3 + Math.min(4, c), 9); Snd.play('rubble', { vol: .5 + Math.min(.5, c * .12) }); }
    else if (k === 'hurt') { this.wob.set(a, .35); this.hop = { t: 0, d: BONK, x: b, y: c, bonk: 1 }; this.shake = .42; this.shakeNext = 0; this.pop('BONK', X + clamp(b, 16, 104), Y + Math.max(c - 12, 10), '#fff', .9); this.pop('That was staying!', X + clamp(a.x + 20, 42, 78), Y + a.y + (c < a.y + 26 ? 32 : 10), '#fff', 1.4, 7.111); if (a.kind === 'stove') Snd.play('clang', { vol: .8, rate: .6 }); else Snd.play(a.kind === 'window' ? 'glass' : 'wood_snap', { vol: .8 }); buzz([20, 30, 20]); }
    else if (k === 'beam') { for (const q of s.cells) if (q.gone && !q.cut) { q.cut = 1; this.hole(q); } this.hop = { t: 0, d: BONK, x: b, y: c, bonk: 1 }; this.dropTo = a > 1 ? 11 : 4; this.dropV = 0; this.shake = .5; spray(24, b, c, WOOD, 90); this.puff(b, c, 4, 8); Snd.play('wood_crack'); Snd.play('concrete_drop', { delay: .3 }); buzz([60, 40, 90]); this.pop('THAT WAS A BEAM', 65, Y + 62, '#ff9a8a', 1.6); for (let i = 0; i < 14; i++) B.add({ x: r.span(6, 124), y: this.y0 + 1, vx: r.span(-4, 4), vy: r.span(0, 20), c: r.pick(DUST), life: r.span(.8, 1.6), g: 90, w: r.int(1, 2) }); this.puff(60, 4, 6, 40); if (a < 2) this.later = { t: .7, side: r() < .5 ? -1 : 1 }; }
    else if (k === 'jack') { this.done = 0; this.outro = 4.6; this.caption(this.words.jack, 9); Snd.play('wood_crack', { delay: .5 }); Snd.play('clang', { delay: 1.15, rate: .6 }); }
    else if (k === 'find') { Snd.play('ting_pipe', { vol: .45, delay: .1 }); buzz([10, 30, 10]); this.caption((this.words.find || {})[a.kind], 5); }
    else if (k === 'older') { const L = this.words.older ? this.words.older(a) : null; if (L) { this.bulb = /light on/i.test(L); this.pick.push(L); } }
    else if (k === 'fall') { if (r() < .5) Snd.play('concrete_drop', { vol: .25 }); B.burst(2, X + a.x, Y + a.y + 3, () => ({ vx: r.span(-14, 14), vy: r.span(-10, 0), c: r.pick(DUST), life: .4, g: 40 })); }
    else if (k === 'ask') { this.say(this.words.ask, 0); for (let i = 0; i < 3; i++) Snd.play('walk', { vol: .4, delay: i * .28 }); }
    else if (k === 'sure') { this.says = null; buzz(10); } else if (k === 'theirs') { const L = this.words.go && this.words.go.length ? r.pick(this.words.go) : null; this.say(L, 0); this.their = { t: 0, at: b }; Snd.play('swing', { vol: 1, delay: .5 }); }
    else if (k === 'after') this.say(this.words.after, 0); else if (k === 'shrug') { this.says = null; for (let i = 0; i < 3; i++) Snd.play('walk', { vol: 0.3, delay: 0 + i * 0.32 }); }
    else if (k === 'clear') { this.slide = 0; Snd.play('chute', { vol: .5 }); this.idle = 0; }
    else if (k === 'in') { Snd.play('chute', { vol: .45 + Math.min(.5, a * .1) }); if (a > 2) Snd.play('rubble', { vol: .35, delay: .12 }); buzz(12); this.gulp = .25; B.burst(5 + a, X + s.mouth.x, Y + s.mouth.y, () => ({ vx: r.span(-24, 24), vy: r.span(-46, -10), c: r.pick(DUST), life: .6, g: 90 })); }
    else if (k === 'over') { this.done = 0; Snd.play('brush', { vol: .8 }); if (!s.jack && !s.beamHits && !s.misses && !s.units.some(u => u.hurt)) { this.pop('NICE AND TIDY', 65, Y + 60, '#b8f0a8', 1.5); } }
  }
  step(dt) {
    const s = this.sim, fz = s.freeze > 0; s.step(dt); this.drain(); if (this.flash && !s.freeze) this.flash = null; if (this.shakeNext && !(s.freeze > 0)) { this.shake = Math.max(this.shake, this.shakeNext); this.shakeNext = 0; } if (fz && s.freeze > 0) return;      // the pause when it lands: nothing moves at all
    this.t += dt; this.idle += dt; if (this.shake > 0) this.shake -= dt; if (this.done != null) this.done += dt; if (this.fresh > 0) this.fresh -= dt; if (this.missT > 0) this.missT -= dt; if (this.hop) { this.hop.t += dt; if (this.hop.t >= this.hop.d) this.hop = null; } if (this.gulp > 0) this.gulp -= dt; if (this.their) this.their.t += dt; if (s.phase === 'clear') this.slide = Math.min(1, this.slide + dt * 2.6);
    if (this.later && (this.later.t -= dt) <= 0) { if (!s.over) this.say(this.words.beam, this.later.side); this.later = null; }
    if (this.drop !== this.dropTo) { this.dropV += 160 * dt; this.drop = Math.min(this.dropTo, this.drop + this.dropV * dt); if (this.drop === this.dropTo) { this.shake = .3; Snd.play('concrete_drop'); this.puff(60, 6, 4, 45); } }
    if (s.turn) this.tenantStep(dt);
    // the hammer. Its head is right over the spot it would hit. After a swing it takes a moment to catch up
    const sw = s.sw, H = this.ham, M = s.mark; if (sw) { const k = ease.in(clamp(sw.t / FALL, 0, 1)); H[0] = lerp(this.from[0], sw.x, k); H[1] = lerp(this.from[1], sw.y, k); } else if (this.hop) { const h = this.hop, u = h.t / h.d, k = ease.io(clamp((u - .25) / .75, 0, 1)); H[0] = lerp(h.x + (h.bonk ? this.side * 13 * Math.min(1, u * 5) : 0), M[0], k); H[1] = lerp(h.y - (h.bonk ? Math.sin(Math.min(1, u * 2) * Math.PI) * 20 : 0) + (h.miss ? 6 * Math.min(1, u * 4) : 0), M[1], k); } else { H[0] = M[0]; H[1] = M[1]; }
    for (const [u, t] of this.wob) { if (t - dt <= 0) this.wob.delete(u); else this.wob.set(u, t - dt); } for (const L of [this.pops, this.puffs]) for (const p of L) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.puffs = this.puffs.filter(p => p.t < p.d); for (const p of this.puffs) if (p.t > 0) { p.x += p.vx * dt; p.y += p.vy * dt; }
    if (this.cap) { this.cap.t += dt; if (this.cap.t > this.cap.d) this.cap = null; } else if (this.pick.length && !this.says) this.caption(this.pick.shift(), 5); if (this.says) { this.says.t += dt; if (this.says.t > (s.turn && s.turn.s === 'ask' ? 8 : lasts(this.says.line))) this.says = null; } this.bits.step(dt);
  }
  // ---------------------------------------------------------------- pictures: one small canvas on whole pixels, blown up
  draw(m) {
    const G = this.G, s = this.sim, X = this.x0, Y = this.y0, H = this.H, full = Math.ceil(G.AW), c = this.lo.start(G.AW, G.AH), sk = this.shake > 0 && !this.rm ? this.shake : 0, sx = Math.round(Math.sin(this.t * 91) * sk * 7), sy = Math.round(Math.cos(this.t * 77) * sk * 5);
    m.fillStyle = '#2a2438'; m.fillRect(0, 0, G.AW, G.AH); c.save(); c.translate(sx, sy); c.fillStyle = '#c9b78c'; c.fillRect(-9, Y, full + 18, H); c.fillStyle = 'rgba(52,36,56,.3)'; c.fillRect(X - 2, Y, 2, H); c.fillRect(X + W, Y, 2, H);
    c.drawImage(this.backC, X, Y); if (this.bulb && s.seenOlder) { const q = s.cells.find(z => z.gone && !z.beam); if (q) { const bx = X + q.x + 5, by = Y + q.y + 7; glow(c, bx, by, 15, 13, '255,226,140', .34); c.fillStyle = INK; c.fillRect(bx, by - 7, 1, 5); disc(c, bx + .5, by, 2.6, 2.6, '#fff3b0'); } } c.drawImage(this.frontC, X, Y);
    this.floorArt(c, full); for (const u of s.units) this.unit(c, u); for (const [b, y] of s.bites || []) spr(c, 'demo', 'demo_beam_hit', X + b * CW, Y + y - 8); 
    this.ceiling(c, full); if (s.jack && this.done > .6) this.jackUp(c); this.finds(c);
    if (s.phase === 'clear' || this.slide) this.chute(c, 0); for (const p of s.rub) if (!p.held) this.rubble(c, p); if (s.phase === 'clear' || this.slide) this.chute(c, 1); for (const p of s.rub) if (p.held) this.rubble(c, p);
    const mine = s.phase === 'swing' && !s.over && !(s.turn && s.turn.s === 'go') && !this.gAt; if (mine) this.pieceMark(c); if (s.turn) this.tenant(c); if (mine) { this.hammer(c); this.target(c); } for (const p of this.puffs) this.dust(c, p); this.bits.draw(c); if (this.flash) this.burst(c); c.restore(); this.lo.onto(m); this.words2(m);
  }
  floorArt(c, full) { const y = this.floor, h = Math.ceil(this.G.AH - y) + 6; c.fillStyle = '#c9a878'; c.fillRect(-9, y, full + 18, h); for (let j = 0; j * 10 < h; j++) for (let i = 0; i * 14 < full + 28; i++) if ((i + j) % 2) { c.fillStyle = '#b89562'; c.fillRect(-9 + i * 14, y + j * 10, 14, 10); } c.fillStyle = INK; c.fillRect(-9, y, full + 18, 1); c.fillStyle = 'rgba(52,36,56,.28)'; c.fillRect(-9, y + 1, full + 18, 3); c.fillStyle = 'rgba(52,36,56,.12)'; c.fillRect(-9, y + 4, full + 18, 3); const n = 'demo_' + this.floorThing; spr(c, 'demo', n, this.F.left ? this.G.AW - 17 : 4, y + 5); }
  unit(c, u) {
    if (u.hp <= 0) return; const t = this.wob.get(u) || 0, dx = t && !this.rm ? Math.round(Math.sin(t * 70) * t * 7) : 0, x = this.x0 + u.x + dx, y = this.y0 + u.y, name = u.kind === 'window' || u.kind === 'stove' ? 'demo_' + u.kind + (u.hurt ? '_hit' : '') : `demo_${u.kind}_${u.look}_${u.stays ? (u.hurt ? 1 : 0) : 3 - u.hp}`; c.fillStyle = 'rgba(35,24,52,.3)'; if (u.hp === 3 || u.stays) c.fillRect(x + 2, y + u.h, 38, 2);
    if (!spr(c, 'demo', name, x, y)) box(c, x + 1, y + 1, 38, u.h - 2, u.stays ? '#e8e4da' : ['', '#7a5030', '#a8703a', '#c98f4a'][u.hp]); if (u.stays && !spr(c, 'demo', 'demo_tape' + (u.hurt ? '_hit' : ''), x + 1, y + (u.kind === 'stove' ? 30 : 13))) { c.fillStyle = '#5aa0e0'; c.fillRect(x + 4, y + 14, 32, 7); }
  }
  ceiling(c, full) { const y = this.cy + Math.round(this.drop), n = this.sim.beamHits; if (this.drop) { c.fillStyle = '#5a4a48'; c.fillRect(-9, this.cy - 6, full + 18, Math.round(this.drop) + 6); } if (!tile(c, 'demo', 'demo_ceiling', -9, y, full + 18, 14)) box(c, -9, y, full + 18, 14, '#efe9dc'); if (n) for (let i = 0; i < 3; i++) spr(c, 'demo', 'demo_ceiling_crack_' + (n > 1 ? 1 : i % 2), 8 + i * 42, y); c.fillStyle = 'rgba(35,24,52,.22)'; c.fillRect(-9, y + 14, full + 18, 3); }
  jackUp(c) { const k = ease.back(clamp((this.done - .6) / .5, 0, 1)), top = this.cy + 14 + this.drop, base = this.floor + 16, h = Math.round((base - top) * Math.min(1, k)); if (h < 4) return; const x = 58; c.fillStyle = 'rgba(35,24,52,.3)'; c.fillRect(x - 3, base - 1, 22, 3); c.save(); c.beginPath(); c.rect(0, base - h, 200, h); c.clip(); if (!tile(c, 'demo', 'demo_jack', x, base - h, 14, h)) box(c, x + 4, base - h, 6, h, '#aeb6c0'); c.restore(); box(c, x - 5, base - h, 24, 4, '#c98f4a'); box(c, x - 3, base - 4, 20, 5, '#8a92a0'); }
  finds(c) { for (const f of this.sim.finds) if (f.out) { const w = { news: 18, pail: 16, shoe: 14, bottle: 8, plate: 14, spoon: 14 }[f.kind], h = { news: 12, pail: 14, shoe: 10, bottle: 14, plate: 14, spoon: 6 }[f.kind], x = Math.round(this.x0 + f.x - w / 2), y = Math.round(this.y0 + f.y - h + 2); c.fillStyle = 'rgba(35,24,52,.25)'; if (f.y >= f.fy) c.fillRect(x + 1, y + h, w - 1, 1); if (!spr(c, 'demo', 'demo_find_' + f.kind, x, y)) box(c, x, y, w, h, '#9ab0c4'); if (!this.rm && (this.t * 1.3 + f.x) % 2 < .16) { c.fillStyle = '#fff'; c.fillRect(x + w - 3, y + 1, 3, 1); c.fillRect(x + w - 2, y, 1, 3); } } }
  rubble(c, p) { const x = Math.round(this.x0 + p.x), y = Math.round(this.y0 + p.y); if (p.held || p.y >= p.fy - 1) { c.fillStyle = 'rgba(35,24,52,.22)'; c.fillRect(x - 5 + (p.held ? 2 : 0), y + (p.held ? 8 : 4), 11, 2); } const n = typeof p.k === 'number' ? 'demo_rubble_' + p.k : p.k === 'door' ? 'demo_doorbit' : 'demo_plank_' + p.k[1], [w, h] = typeof p.k === 'number' ? [12, 10] : p.k === 'door' ? [16, 18] : [22, 8]; if (!spr(c, 'demo', n, x - (w >> 1), y - h + 5, { flip: p.a % 2 === 1 })) box(c, x - 5, y - 4, 10, 8, '#e6d8b8'); }
  chute(c, front) { const s = this.sim, k = this.rm ? 1 : ease.back(this.slide), left = this.F.left, x = Math.round(left ? lerp(-34, -3, k) : lerp(this.G.AW + 4, this.G.AW - 27, k)), y = this.y0 + s.mouth.y - 8 + (this.gulp > 0 && !this.rm ? 1 : 0); if (!front) { spr(c, 'demo', 'demo_chute', x, y, { flip: left }) || box(c, x, y, 30, 46, '#f08a3c'); return; } c.save(); c.beginPath(); c.rect(x - 1, y + 10, 32, 40); c.clip(); spr(c, 'demo', 'demo_chute', x, y, { flip: left }); c.restore(); }
  // where somebody's hand is, from the frame with that arm out. side: -1 their hand on the left of the screen, 1 on the right. Drawn twice as big, measured from their feet
  hand(side) {
    const H = this.hands = this.hands || {}; if (H[side]) return H[side]; const k = side < 0 ? 'point_left' : 'point_right', c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); let fr = null; for (const f of ['people', 'legends', 'town']) if (spr(x, f, `${this.look}_${k}_0`, 0, 0)) { fr = [f, `${this.look}_${k}_0`]; break; } if (!fr) person(x, this.look, 'idle', 0, 12, 23);
    const D = x.getImageData(0, 0, 24, 24).data, skin = (i, j) => { const q = (j * 24 + i) * 4; return D[q + 3] > 200 && D[q] + D[q + 1] + D[q + 2] > 230; }; let at = null; for (let n = 0; n < 12 && !at; n++) { const i = side < 0 ? n : 23 - n; for (let j = 12; j < 20; j++) if (skin(i, j)) { at = [i, j]; break; } } at = at || [side < 0 ? 5 : 18, 16]; return H[side] = { fr, x: (at[0] - 11.5) * 2, y: (at[1] - 23) * 2 + 1 };
  }
  // their body goes wherever the grip needs it to be
  body(pose, x, y, side) { const k = this.sim.kit, h = HEAD[pose][k], g = GRIP[pose][k], o = this.hand(side); return [x - side * (g[0] - h[0]) - o.x, y + g[1] - h[1] - o.y]; }
  tenantStep(dt) {
    const s = this.sim, T = s.turn, L = this.F.left ? -1 : 1, off = L > 0 ? -26 : this.G.AW + 26, home = L > 0 ? 38 : this.G.AW - 38, y0 = this.floor + 24, P = this.tp = this.tp && this.tp.T === T ? this.tp : { T, x: off, y: y0, side: L, pose: 'rest', an: 'idle', air: 0 }, near = this.floor + 17; P.walk = 0; P.ham = T.s === 'go';
    if (T.s === 'ask') { const k = clamp(T.t / .9, 0, 1), x = lerp(off, home, ease.out(k)); P.walk = k < 1 ? L : 0; P.x = x; P.y = y0; P.an = 'talk'; }
    else if (T.s === 'go') {
      if (T.aim) { const u = clamp(1 - (1.1 - T.t) / .75, 0, 1), ax = this.x0 + T.aim[0], ay = this.y0 + T.aim[1]; if (P.n !== T.n) { P.n = T.n; P.from = [P.x, P.y]; P.side = T.aim[0] > W / 2 ? 1 : -1; } const [bx, by] = this.body('hit', ax, ay, P.side), k = ease.io(clamp(u / .62, 0, 1)), up = clamp((u - .62) / .38, 0, 1); P.x = lerp(P.from[0], bx, k); P.walk = k < 1 && Math.abs(bx - P.from[0]) > 5 ? Math.sign(bx - P.from[0]) : 0; const g = Math.max(near, Math.min(by, near + 12)); P.g = g; P.y = lerp(lerp(P.from[1], g, k), by, by < g - 3 ? ease.out(up) : up); P.pose = u < .45 ? 'rest' : u < .88 ? 'back' : 'swing'; P.v = 0; }
      else { const g = P.g || near; if (P.y < g) { P.v = (P.v || 0) + 620 * dt; P.y = Math.min(g, P.y + P.v * dt); if (P.y === g && P.v > 90) { Snd.play('step', { vol: .8 }); this.puff(P.x - this.x0, g - this.y0, 2, 7); } P.pose = 'hit'; } else P.pose = 'rest'; }
    } else { const go = T.t > 1.9; if (!P.after) P.after = [P.x, P.y]; const k = go ? ease.in(clamp((T.t - 1.9) / 1.1, 0, 1)) : ease.io(clamp(T.t / .5, 0, 1)); P.x = go ? lerp(home, off, k) : lerp(P.after[0], home, k); P.y = lerp(P.after[1], y0, clamp(T.t / .5, 0, 1)); P.walk = go ? -L : k < 1 && Math.abs(P.after[0] - home) > 4 ? Math.sign(home - P.after[0]) : 0; P.an = 'talk'; }
    this.px = P.x;
  }
  tenant(c) {
    const P = this.tp; if (!P || P.T !== this.sim.turn) return; const x = Math.round(P.x), y = Math.round(P.y), g = Math.round(Math.max(y, P.ham ? P.g || y : y)), o = this.hand(P.side), d = this.lo2.start(96, 96); d.save(); d.translate(48, 88); d.scale(2, 2); if (P.ham && o.fr) spr(d, o.fr[0], o.fr[1], -12, -23); else person(d, this.look, P.walk && !P.ham ? 'walk_' + (P.walk > 0 ? 'right' : 'left') : P.an, this.t, 0, 0); d.restore();
    c.fillStyle = 'rgba(35,24,52,.25)'; const w = y < g - 6 ? 14 : 22; c.fillRect(x - w / 2, g, w, 2); const bob = P.walk && P.ham && !this.rm ? Math.floor(this.t * 12) % 2 : 0, ham = () => { const k = this.sim.kit, h = HEAD[P.pose][k], q = GRIP[P.pose][k]; this.hamAt(c, P.pose, x + o.x + P.side * (q[0] - h[0]), y - bob + o.y - (q[1] - h[1]), P.side > 0); }; if (P.ham && P.pose === 'back') ham(); c.drawImage(this.lo2.c, x - 48, y - bob - 88); if (P.ham && P.pose !== 'back') { ham(); }
    if (P.ham) { const hx = Math.round(x + o.x), hy = Math.round(y - bob + o.y); c.drawImage(this.lo2.c, Math.round(48 + o.x) - 2, Math.round(88 + o.y) - 2, 4, 4, hx - 2, hy - 2, 4, 4); }      // their fingers go round the handle
  }
  // --- where it would land. The piece it's over gets a yellow line all the way round. A post or tape gets a big X, a hole gets a small empty ring, so it's never only the color
  round(c, q, col) { const x = this.x0 + q.x, y = this.y0 + q.y, w = q.w, h = q.h; for (const [C, o] of [[INK, 1], [col, 0]]) { c.fillStyle = C; const t = 2 + o * 2; c.fillRect(x - o, y - o, w + o * 2, t); c.fillRect(x - o, y + h - 2 - o, w + o * 2, t); c.fillRect(x - o, y - o, t, h + o * 2); c.fillRect(x + w - 2 - o, y - o, t, h + o * 2); } }
  pieceMark(c) { const s = this.sim; if (!s.ready() || this.hop) return; const w = s.where(...s.mark); if (w.k === 'piece') this.round(c, w.p, s.pips >= s.hand.big ? '#ffa03c' : '#ffe04a'); }
  target(c) {
    const s = this.sim; if (s.sw || s.freeze > 0) return; const rd = s.ready() && !this.hop, [mx, my] = s.mark, X = Math.round(this.x0 + mx), Y = Math.round(this.y0 + my), w = s.where(mx, my); if (this.rm && rd) { const [a, b] = s.next, x = Math.round(this.x0 + a), y = Math.round(this.y0 + b); for (const [col, o] of [[INK, 1], ['#fff', 0]]) { c.fillStyle = col; for (const [i, j] of [[-5, 0], [5, 0], [0, -5], [0, 5]]) c.fillRect(x + i - 1 - o, y + j - 1 - o, 2 + o * 2, 2 + o * 2); } }
    if (!rd) { c.fillStyle = 'rgba(255,255,255,.55)'; for (const [i, j] of [[-6, 0], [6, 0], [0, -6], [0, 6]]) c.fillRect(X + i, Y + j, 1, 1); return; }
    if (w.k === 'piece') return;
    if (w.k === 'gone') { for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; c.fillStyle = i % 2 ? INK : '#fff'; c.fillRect(Math.round(X + Math.cos(a) * 13) - 1, Math.round(Y + Math.sin(a) * 13) - 1, 2, 2); } }
    else for (const [col, o] of [[INK, 1], ['#ff5a4a', 0]]) { c.fillStyle = col; for (let i = -8; i <= 8; i++) for (const j of [i, -i]) c.fillRect(X + i - 1 - o, Y + j - 1 - o, 3 + o * 2, 3 + o * 2); }
  }
  hamAt(c, pose, x, y, flip) { const k = this.sim.kit, [hx, hy] = HEAD[pose][k]; x = Math.round(x); y = Math.round(y); if (!spr(c, 'demo', `demo_hammer_${k}_${pose}`, flip ? x - (44 - hx) : x - hx, y - hy, { flip })) { box(c, x - 8, y - 5, 16, 10, '#6a7078'); line(c, [[x, y + 5], [x + (flip ? -14 : 14), y + 30]], '#a0703e'); } }
  // the art swings from right to left, so on the right half of the wall it's turned around
  hammer(c) { const s = this.sim, H = this.ham, X = this.x0, Y = this.y0, u = this.hop ? this.hop.t / this.hop.d : 1, fl = this.side < 0 && (s.sw || u < .3); let pose = 'rest'; if (s.freeze > 0 || u < .16) pose = 'hit'; else if (s.sw) pose = s.sw.t < FALL * .5 ? 'back' : 'swing'; if (pose === 'rest') { const k = this.sim.kit, [hx, hy] = HEAD.rest[k]; c.fillStyle = 'rgba(35,24,52,.28)'; c.fillRect(Math.round(X + H[0]) - 6, Math.round(Y + H[1]) + 1, 17, 9); } this.hamAt(c, pose, X + H[0], Y + H[1], fl); }
  dust(c, p) { if (p.t < 0) return; const n = Math.min(3, Math.floor(p.t / p.d * 4)); spr(c, 'demo', 'demo_dust_' + n, Math.round(this.x0 + p.x) - 10, Math.round(this.y0 + p.y) - 8) || disc(c, this.x0 + p.x, this.y0 + p.y, 3 + n * 2, 3 + n, `rgba(240,228,200,${.7 - n * .18})`); }
  burst(c) { const [x, y, p] = this.flash, X = Math.round(this.x0 + x), Y = Math.round(this.y0 + y), R = 6 + p * 12; for (let i = 0; i < 8; i++) { const a = i * .7854 + .3, r0 = R * .55; line(c, [[X + Math.cos(a) * r0, Y + Math.sin(a) * r0], [X + Math.cos(a) * R * (i % 2 ? 1 : 1.35), Y + Math.sin(a) * R * (i % 2 ? 1 : 1.35)]], '#fff8d8'); } }
  // everything with letters in it, drawn sharp
  words2(m) {
    const s = this.sim, G = this.G; for (const p of this.pops) { const k = p.t / p.d, z = this.rm ? 1 : k < .18 ? ease.back(k / .18) : 1; m.save(); m.translate(clamp(p.x, 14, G.AW - 14), p.y - (this.rm ? 0 : ease.out(k) * 8)); m.scale(z, z); m.globalAlpha = clamp((1 - k) * 4, 0, 1); text(m, p.s, 0, 0, { px: p.px, align: 'center', color: p.c, edge: INK }); m.restore(); }
    if (s.jack && this.done > 1.4) { m.save(); m.globalAlpha = clamp((this.done - 1.4) * 4, 0, 1); text(m, "THAT'S ENOUGH FOR TODAY", 65, this.floor + 52, { px: 10.667, align: 'center', color: '#fff', edge: INK }); m.restore(); }
    if (this.says) { const q = this.says, z = this.rm ? 1 : ease.back(clamp(q.t / .2, .05, 1)); if (q.side) bubble(m, q.line, q.side < 0 ? 40 : 90, this.floor - 10, 112, { tx: q.side < 0 ? 1 : G.AW - 1, ty: this.floor + 2, px: 7.111, z, top: this.y0 }); else if (s.turn) { const ty = Math.max(this.y0 + 24, Math.round((this.tp ? this.tp.y : this.floor + 24) - 41)); bubble(m, q.line, this.px || 30, ty - 9, 116, { tx: clamp(this.px || 30, 6, 124), ty, px: 7.111, z, top: this.y0 }); } }
    this.sureBox = null; if (s.turn && s.turn.s === 'ask' && s.turn.t > .8) { const w = 58, x = this.F.left ? 8 : G.AW - w - 8, y = this.floor + 6, k = this.rm ? 0 : Math.max(0, Math.sin(this.t * 5)); box(m, x, y - k, w, 17, '#4fb35a'); m.fillStyle = '#8ad88a'; m.fillRect(x + 1, y + 1 - k, w - 2, 2); text(m, 'Go on, then', x + w / 2, y + 11.2 - k, { px: 7.111, align: 'center', color: '#fff', edge: '#1f5a2c' }); this.sureBox = [x, y, w, 17]; }
    this.bar(m); this.hints(m); hud(m, this.F, 'Demolition Day', s.phase === 'clear' || s.over ? 3 : Math.min(2, Math.floor(s.done() * 3)), 3);
  }
  // good ones in a row. When they're all lit, the next one's a big one
  bar(m) {
    const s = this.sim, G = this.G, n = s.hand.big; this.leaveBox = null; if (s.over || s.phase !== 'swing') return; const full = s.pips >= n, w = n * 13 - 2, x = Math.round((G.AW - w) / 2), y = this.barY; for (let i = 0; i < n; i++) { const on = i < s.pips; box(m, x + i * 13, y - (full && !this.rm ? Math.max(0, Math.round(Math.sin(this.t * 9 - i))) : 0), 11, 8, on ? full ? '#ffa03c' : '#f5c542' : '#3b4280'); }
    text(m, full ? 'The next one\'s a big one' : 'Good ones in a row', G.AW / 2, y - 4, { px: 7.111, align: 'center', color: full ? '#ffe04a' : '#fff', edge: INK });
    if (!s.turn && (this.idle > 9 || s.t > 80) && s.done() > .6) this.leave(m, "That's enough", this.F.left ? 6 : G.AW - 64, 58, this.barY - 32);
  }
  leave(m, t, x, w = 44, y = this.G.bottom - 19) { box(m, x, y, w, 16, '#fdf3d8'); text(m, t, x + w / 2, y + 10.6, { px: 7.111, align: 'center' }); this.leaveBox = [x, y, w, 16]; }
  hints(m) {
    const s = this.sim, G = this.G, px = 7.111; if (this.cap) { const q = this.cap, k = this.rm ? 1 : ease.out(clamp(q.t / .2, 0, 1)), L = wrap(m, q.s, 116, px), h = L.length * 7 + 7, y = this.cy + 2 - (1 - k) * 12; m.save(); m.globalAlpha = Math.min(k, clamp((q.d - q.t) * 4, 0, 1)); box(m, 4, y, G.AW - 8, h, '#fdf3d8'); L.forEach((l, i) => text(m, l, G.AW / 2, y + 9 + i * 7, { px, align: 'center', color: INK })); m.restore(); return; }
    if (s.over || s.phase !== 'swing' || s.turn && s.turn.s !== 'after') return; const t = !s.swings ? 'Tap when it lines up.' : this.missT > 0 ? 'Nothing there. Wait for it.' : this.idle > 6 ? 'Posts stay. So does anything with tape.' : ''; if (!t) return;
    m.font = px + 'px "KP", monospace'; const w = m.measureText(t).width + 10, hy = this.cy + 2; m.fillStyle = 'rgba(34,40,90,.95)'; m.fillRect((G.AW - w) / 2, hy, w, 11); text(m, t, G.AW / 2, hy + 8, { px, align: 'center', color: '#fff' });
  }
  // ---------------------------------------------------------------- the ghost hand. It waits, and taps when the hammer lines up
  show() {
    const s = this.sim; if (!s.ready() || this.hop || s.turn && s.turn.s !== 'after') return null; const good = d => { const w = s.where(...(s.rm ? s.mark : s.peek(d))); return w.k === 'piece'; }; // its finger lands .15 s after it stops waiting, and somebody copying it is a little behind that, so it looks ahead. If that takes too long a shorter moment will do
    const T = this.gw == null || s.t - this.gw > 12 ? (this.gw = s.t, 0) : s.t - this.gw, hold = !(T > 7 ? [.18, .22] : T > 3.5 ? [.15, .2, .24] : [.15, .19, .24, .29]).every(good); if (!hold) this.gw = null; return { step: 'swing', tap: true, live: true, hold, path: [[this.G.AW / 2, this.floor + 27]] };
  }
  trace(c, q) { const g = this.F.ghost, s = this.sim, pr = this.rm ? !q.hold : g.taps()[2]; if (this.rm) return; if (!pr) { this.gAt = null; return; } if (!this.gAt) { const [x, y] = s.mark; this.gAt = { x, y, p: s.where(x, y).p, side: x > W / 2 ? -1 : 1 }; } const G = this.gAt; if (G.p && G.p.w) this.round(c, G.p, '#ffe04a'); this.hamAt(c, 'hit', this.x0 + G.x, this.y0 + G.y, G.side < 0); const X = this.x0 + G.x, Y = this.y0 + G.y; for (let i = 0; i < 8; i++) { const a = i * .7854 + .3; line(c, [[X + Math.cos(a) * 9, Y + Math.sin(a) * 9], [X + Math.cos(a) * 16, Y + Math.sin(a) * 16]], '#fff8d8'); } }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
