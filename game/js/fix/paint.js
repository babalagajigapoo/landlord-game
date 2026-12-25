// Paint. One long wet line over the whole wall, block by block, round whatever's in the way, without boxing yourself in. And somebody always wants to lean on it. (The game without pictures is paint_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, hud, spr, pic, box, bubble, person, wrap, lasts, aside } from './frame.js';
import { Lo } from './pix.js';
import { sideTalk } from './side.js';
import { WALLS, wallFill, wallColor, wallName, bandOf, bandFill } from './walls.js';
import { Sim, B, COLS, DRY, NO, WET, DIRS, load as pics } from './paint_sim.js';
export { Sim } from './paint_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
// the roller itself is silent till there's a real recording of one
export const SOUNDS = ['setdown', 'setdown2', 'plop', 'plop2', 'click', 'click2', 'click3', 'tape', 'tape2', 'step', 'press', 'squeak', 'squeak2', 'puff', 'switch', 'walk', 'walk2', 'walk3'];

export const info = {
  id: 'paint', title: 'Paint a Room', kind: 'easy', go: 'Open the can', done: 'Painted', ghost: true,
  blurb: 'Every inch of it, and no walking back over the wet.',
  steps: ["Cover the whole wall. You can't go back over wet paint.", "Tap anybody who's about to lean on it."],
  withKit: ['with a borrowed roller', 'with your own kit', 'with the good roller'],
  next: ['The class and your own tools would get you an A.', 'The good tools and some practice would get you an S.', 'The advanced class would get you an S+.'],
  pause: "It's not drying any faster.",
};
const rnd = Math.round, FLOOR = 26, TAPE = '#4f9fd8', RED = '#ff4a4a', YEL = '#ffd84a';
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => clamp(rnd(v), 0, 255).toString(16).padStart(2, '0')).join(''), mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => lerp(v, q[i], k))); }, lum = h => { const [r, g, b] = rgb(h); return (r * .3 + g * .59 + b * .11) / 255; };

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.outro = 4; this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.says = null; this.prints = []; this.trav = 0; this.side = 0; this.fresh = null; this.colt = 0;
    const N = Object.keys(WALLS).filter(n => /^paint_/.test(n)); this.wall = F.o.wall || this.r.pick(N.slice(0, 8)); this.band = bandOf(this.wall); const c = F.o.color ? 'paint_' + String(F.o.color).replace(/^(wall_)?(paint_)?/, '') : null; this.color = c && WALLS[c] ? c : this.r.pick(N.filter(n => n !== wallName(this.wall) && n !== 'paint_white'));
    // wet paint is a bit deeper than dry. Marks go lighter on a dark color and darker on a light one, so they always show
    const k = this.dry = wallColor(this.color), dk = lum(k) < .45; this.wet = mix(k, dk ? '#ffffff' : '#3a2050', dk ? .1 : .17); this.shine = mix(k, '#ffffff', dk ? .34 : .5); this.ridge = mix(k, dk ? '#ffffff' : '#3a2050', dk ? .22 : .28); this.mark = mix(k, dk ? '#ffffff' : '#3a2050', dk ? .26 : .3); this.layout(); this.X = {}; this.tint();
  }
  layout() { const G = this.G; this.th = 42; this.ty = rnd(G.bottom - this.th); this.wy = Math.ceil(G.top + 17); this.fy = this.ty - FLOOR; this.W = Math.ceil(G.AW); this.x0 = rnd((G.AW - COLS * B) / 2); }
  mir(x) { return this.F.left ? this.G.AW - x : x; }
  top(n = this.sim.n) { return this.fy - this.sim.walls[n].R * B; }
  at(c, r) { return [this.x0 + c * B + B / 2, this.top() + r * B + B / 2]; }
  head() { const s = this.sim, [x, y] = this.at(s.c, s.y); return [x + s.ox, y + s.oy]; }
  pop(s, x, y, c = '#fff', d = 1.4) { this.pops = this.pops.filter(p => Math.abs(p.y - y) > 10); this.pops.push({ s, x, y, c, d, t: 0 }); }
  talk(s, d = lasts(s)) { if (s) this.says = { s, t: 0, d }; }
  // the wet paint in the art is plain gray. It gets the color the player picked
  tint() { const k = rgb(this.dry); for (const n of ['paint_roller', 'paint_tray', 'paint_can']) { const c = pic('paint', n, 1); if (!c) continue; const x = c.getContext('2d'), I = x.getImageData(0, 0, c.width, c.height), D = I.data; for (let i = 0; i < D.length; i += 4) if (D[i + 3] && D[i] === D[i + 1] && D[i] === D[i + 2]) { const v = D[i] / 255; for (let j = 0; j < 3; j++) D[i + j] = k[j] * v; } x.putImageData(I, 0, 0); this.X[n] = c; }
    for (const n of ['paint_hand', 'paint_shoulder']) { const c = pic('paint', n, 1); if (!c) continue; const x = c.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = mix(this.mark, lum(this.dry) < .45 ? '#ffffff' : '#3a2050', .22); x.fillRect(0, 0, c.width, c.height); this.X[n] = c; } }
  // ---------------------------------------------------------------- the thumb. It never moves the roller by touching, only by moving, so it can be anywhere
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over) { this.outro = Math.min(this.outro, .1); return; } const L = s.lean; if (L && (L.st === 'walk' || L.st === 'lean') && Math.abs(x - this.x0 - L.x) < 15 && y > this.fy - 22 && y < this.ty + 4) { s.stop(); this.drain(); return; }
    if (s.phase !== 'roll') return; s.touch(); this.hold = { x, y, x0: x, y0: y, t: 0, far: 0 };
  }
  move(x, y) { this.idle = 0; const h = this.hold, s = this.sim; if (!h) return; h.far = Math.max(h.far, Math.hypot(x - h.x0, y - h.y0)); const a = this.head(); s.push(x - h.x, y - h.y); h.x = x; h.y = y; const b = this.head(), d = Math.hypot(b[0] - a[0], b[1] - a[1]); this.trav += d; if (d > .05 && s.phase === 'roll') {} if (h.far > 6) this.moved = true; this.drain(); }
  up(x, y, lost) { const h = this.hold, s = this.sim; this.hold = null; if (!h || lost || h.far > 5 || h.t > .6 || s.phase !== 'roll') return; const c = Math.floor((x - this.x0) / B), r = Math.floor((y - this.top()) / B); if (s.stuck && s.w.get(c, r) === DRY) { s.lift(c, r); this.drain(); } else if (y < this.fy) { this.shake = .4; Snd.play('setdown', { vol: .25 }); } }
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; const W = this.words; for (const [k, a, b] of E) { const p = k === 'dry' || k === 'about' || k === 'stopped' || a == null || typeof a !== 'number' ? null : this.at(a, b);
      if (k === 'block') { this.fresh = { c: a, r: b, d: s.dir, t: 0, f: s.from }; buzz(6); if (!this.rm && this.r() < .5) this.bits.burst(2, p[0] + this.r.span(-8, 8), p[1] + 4, () => ({ vx: this.r.span(-14, 14), vy: this.r.span(-8, 4), c: this.dry, life: .5, g: 130 })); if (++this.colt === 5) this.talk(W[s.n ? 'color2' : 'color'] && W[s.n ? 'color2' : 'color']()); }
      else if (k === 'boxed') { this.hold = null; Snd.play('press', { vol: .7 }); buzz([24, 30, 24]); const q = this.at(s.c, s.y); this.pop('Boxed in', q[0], q[1] - 12, '#ff9a8a', 1.8); }
      else if (k === 'stripe') { Snd.play('squeak', { vol: .4 }); buzz([18, 20, 18]); this.pop("That'll leave a stripe", p[0], p[1] - 12, '#ff9a8a', 1.6); }
      else if (k === 'forgiven') { buzz(10); this.pop('That one blends in', p[0], p[1] - 12, '#ffe04a', 1.6); }
      else if (k === 'lift' || k === 'clean') { this.fresh = { c: a, r: b, d: -1, t: 0 }; Snd.play('setdown2', { vol: .6 }); buzz(14); this.pop(k === 'lift' ? "That'll leave a mark" : "Good roller. You can't tell", p[0], p[1] - 12, k === 'lift' ? '#ff9a8a' : '#ffe04a', 1.6); }
      else if (k === 'last') { buzz([10, 16, 18]); }
      else if (k === 'dry') { this.hold = null; this.says = null; Snd.play('tape', { vol: .7 }); buzz(16); if (!s.stripes && !s.lifts && !s.leaned) this.pop('Not a mark on it', this.G.AW / 2, this.top() + s.w.R * B / 2, '#ffe04a', 1.6); this.puffs(); }
      else if (k === 'next') { this.prints = []; this.fresh = null; this.colt = 0; this.says = null; this.hold = null; }
      else if (k === 'about') { this.says = null; this.lsay = { s: W.about && W.about(), t: 0, d: 5 }; }
      else if (k === 'stopped') { this.lsay = null; const L = s.lean; buzz([10, 16, 22]); this.pop('Got them', this.x0 + L.x, this.fy - 12, '#ffe04a', 1.4); }
      else if (k === 'leaned') { this.prints.push({ k: a.kind, x: a.c * B + B / 2 }); const w = W.leaned && W.leaned(); this.lsay = { s: w, t: 0, d: Math.max(3, lasts(w)) }; Snd.play('press', { vol: .9 }); buzz([30, 30, 40]); this.pop(a.kind === 'hand' ? 'Handprint' : 'Shoulder print', this.x0 + a.c * B + B / 2, this.fy - 22, '#ff9a8a', 2); }
      else if (k === 'forgiven') {} else if (k === 'next') { Snd.play('setdown', { vol: .5 }); for (let i = 0; i < 3; i++) Snd.play('walk', { vol: .35, delay: .15 + i * .3 }); }
      else if (k === 'over') { Snd.play('setdown2', { vol: .5 }); this.endl = .3; this.outro = 4.2; } }
  }
  puffs() { if (this.rm) return; const y = this.top(); this.bits.burst(16, this.G.AW / 2, y + 30, () => ({ x: this.r.span(4, this.G.AW - 4), y: this.r.span(y, this.fy - 10), vx: this.r.span(-6, 6), vy: this.r.span(-14, -2), c: this.shine, life: .9, g: 20 })); }
  step(dt) {
    const s = this.sim, h = this.hold; this.t += dt; this.idle += dt; s.step(dt); this.drain(); { const L = s.lean, go = L && (L.st === 'walk' || L.st === 'go'); if (go && (this.foot = (this.foot || 0) - dt) <= 0) { this.foot = .36; Snd.play('walk', { vol: L.st === 'go' ? .3 : .4 }); } } if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); } if (h) h.t += dt; if (this.fresh) this.fresh.t += dt; if (this.shake > 0) this.shake -= dt;
    // the little map keeps away from the thumb
    const want = h ? (h.x < 48 ? 1 : h.x > 82 ? 0 : this.side) : this.F.left ? 1 : 0; if (want !== this.side) this.side = want; if (this.endl > 0 && (this.endl -= dt) <= 0) { const m = s.score().marks, W = this.words; this.talk(W.end && W.end(s.score().q >= 70, { stripe: m.stripe > 0, nostripe: !m.stripe && !m.lifted, lifted: m.lifted > 0, missed: false, leaned: m.leaned > 0 }), 9); }
    if (this.says && (this.says.t += dt) > this.says.d) this.says = null; if (this.lsay && (this.lsay.t += dt) > this.lsay.d) this.lsay = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
  }
  // ---------------------------------------------------------------- the hand that shows how. The very first round, the whole way round the wall. After that just that you drag it, and what to do about somebody who's leaning or when you're boxed in
  way() { const s = this.sim, k = s.n + '|' + s.w.line.length; if (this.wk !== k) { this.wk = k; this.wv = s.w.solve(s.c, s.y); } return this.wv; }
  show() {
    const s = this.sim, L = s.lean; if (this.hold || s.phase !== 'roll') return null; if (L && (L.st === 'walk' || L.st === 'lean') && L.x > 4 && L.x < COLS * B - 4) return { step: 'lean', id: 'lean', path: [[this.x0 + L.x, this.fy + 3]], tap: true, live: true, wait: 1.6 };
    if (s.stuck) { const D = []; for (let r = 0; r < s.w.R; r++) for (let c = 0; c < COLS; c++) if (s.w.get(c, r) === DRY) D.push([c, r, s.w.solve(c, r) ? 0 : 1]); D.sort((a, b) => a[2] - b[2]); return D.length ? { step: 'lift', id: 'x' + s.w.line.length, path: [this.at(D[0][0], D[0][1])], tap: true } : null; }
    if (!s.first && this.moved) return null; if (!s.w.count()) return null; const w = this.way() || s.w.open(s.c, s.y).slice(0, 1), P = [this.head()]; for (const p of w.slice(0, s.first ? 6 : 1)) P.push(this.at(...p)); return { step: 'roll', id: 'r' + s.n + '|' + s.w.line.length, path: P.map(p => [p[0], p[1] + 7]), sp: 55, exact: true };
  }
  // ---------------------------------------------------------------- pictures
  block(c, x, y, w, h, wet) { if (w <= 0 || h <= 0) return; c.fillStyle = wet ? this.wet : this.dry; c.fillRect(x, y, w, h); }
  // the wall: the old one, a bit grubby, then the new paint on it. sweep: how far across it's dried
  paintWall(c, n, dx, sweep) {
    const s = this.sim, w = s.walls[n], y0 = this.top(n), x0 = this.x0 + dx, W = this.W, H = w.R * B, cur = n === s.n && s.phase === 'roll', f = cur ? this.fresh : null, sx = dx + rnd(sweep * (W + 6));
    c.save(); c.beginPath(); c.rect(dx, this.wy, W, this.fy - this.wy); c.clip(); if (y0 - this.wy >= 6) { c.fillStyle = '#f3eef4'; c.fillRect(dx, this.wy, W, y0 - this.wy); c.fillStyle = '#ded5e2'; for (let j = this.wy + 9; j < y0 - 8; j += 14) c.fillRect(dx, j, W, 1); for (const [k, q] of [['#a89c92', 5], ['#fcf8f0', 4], ['#e2dace', 2]]) { c.fillStyle = k; c.fillRect(dx, y0 - q, W, q === 4 ? 2 : q === 5 ? 1 : 2); } } else if (!wallFill(c, this.wall, dx, this.wy, W, y0 - this.wy, dx, y0)) { c.fillStyle = '#ece4d0'; c.fillRect(dx, this.wy, W, y0 - this.wy); }
    if (!wallFill(c, this.wall, dx, y0, W, H, dx, y0)) { c.fillStyle = '#ece4d0'; c.fillRect(dx, y0, W, H); } c.fillStyle = 'rgba(70,48,58,.17)'; c.fillRect(dx, y0, W, H); const R = dice(n * 77 + 5); c.fillStyle = 'rgba(70,48,58,.16)'; for (let i = 0; i < 16; i++) c.fillRect(dx + R.int(0, W - 8), y0 + R.int(0, H - 3), R.int(2, 8), 1);
    if (sweep > 0) { c.save(); c.beginPath(); c.rect(dx, y0, sx - dx, H); c.clip(); wallFill(c, this.color, dx, y0, W, H, dx, y0); c.restore(); }
    for (let r = 0; r < w.R; r++) for (let k = 0; k < COLS; k++) { if (w.get(k, r) !== WET) continue; const x = x0 + k * B, y = y0 + r * B; if (x + B <= sx) continue; let a = x, b = y, ww = B, hh = B; if (f && f.c === k && f.r === r && f.d >= 0 && s.c === k && s.y === r) { const rel = f.d % 2 ? s.oy * (f.d === 1 ? 1 : -1) : s.ox * (f.d === 0 ? 1 : -1), d = rnd(clamp(Math.max(rel + 17, 8 + 90 * f.t), 0, B)); if (f.d === 0) ww = d; else if (f.d === 2) { a = x + B - d; ww = d; } else if (f.d === 1) hh = d; else { b = y + B - d; hh = d; } } this.block(c, a, b, ww, hh, true); }
    if (sweep < 1) this.track(c, w, x0, y0, sx, f);
    for (const k in w.stripes) { const q = +k, x = x0 + (q % COLS) * B, y = y0 + Math.floor(q / COLS) * B; c.fillStyle = this.mark; for (const o of [4, 5, 11, 17, 18]) w.stripes[k] === 1 ? c.fillRect(x, y + o, B, 1) : c.fillRect(x + o, y, 1, B); }
    for (const k in w.laps) { const q = +k, x = x0 + (q % COLS) * B, y = y0 + Math.floor(q / COLS) * B; c.fillStyle = this.mark; for (let i = 0; i < B; i++) { const j = (i * 7) % 5 < 2 ? 1 : 0; c.fillRect(x + i, y + j, 1, 2); c.fillRect(x + i, y + B - 2 - j, 1, 2); c.fillRect(x + j, y + i, 2, 1); c.fillRect(x + B - 2 - j, y + i, 2, 1); } }
    for (const t of w.things) { const x = x0 + t.c * B + (t.k === 'window' ? 4 : 2), y = y0 + t.r * B + (t.k === 'window' ? 4 : 2), z = t.k === 'window' ? 40 : 20; if (!spr(c, 'paint', 'paint_' + t.k, x, y)) box(c, x, y, z, z, t.k === 'window' ? '#bcdcf4' : '#fff'); }
    if (n === s.n) for (const p of this.prints) { const im = this.X['paint_' + p.k]; if (im) c.drawImage(im, rnd(x0 + p.x - im.width / 2), this.fy - 4 - im.height); else { c.fillStyle = this.mark; c.fillRect(rnd(x0 + p.x - 5), this.fy - 15, 10, 10); } }
    if (!sweep) { const m = this.x0; c.fillStyle = TAPE; c.fillRect(dx, y0, m, H); c.fillRect(dx + m + COLS * B, y0, W, H); c.fillStyle = '#7fc0ea'; for (let j = y0 + 3; j < y0 + H; j += 9) { c.fillRect(dx, j, m, 1); c.fillRect(dx + m + COLS * B, j + 4, W, 1); } }
    c.restore();
  }
  // where the roller's been, so the wet line reads as one line: a shine down the middle of it, and an edge where two passes lie side by side
  track(c, w, x0, y0, sx, f) {
    const L = w.line, link = new Set(); for (let i = 1; i < L.length; i++) if (L[i] && L[i - 1]) { const a = w.at(...L[i - 1]), b = w.at(...L[i]); link.add(a < b ? a + '|' + b : b + '|' + a); }
    c.fillStyle = this.ridge; for (let r = 0; r < w.R; r++) for (let k = 0; k < COLS; k++) { if (w.get(k, r) !== WET) continue; const a = w.at(k, r), x = x0 + k * B, y = y0 + r * B; if (x < sx) continue; if (w.get(k + 1, r) === WET && !link.has(a + '|' + (a + 1))) for (let i = 0; i < B; i += 1) if (i % 6 !== 5) c.fillRect(x + B - 1, y + i, 1, 1); if (w.get(k, r + 1) === WET && !link.has(a + '|' + (a + COLS))) for (let i = 0; i < B; i++) if (i % 6 !== 5) c.fillRect(x + i, y + B - 1, 1, 1); }
    c.fillStyle = this.shine; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (!a || !b) continue; const n = i === L.length - 1 && f && f.t < .2 ? 12 : B; for (let q = 0; q < n; q++) { if (q % 6 > 3) continue; const x = rnd(x0 + lerp(a[0], b[0], q / B) * B + B / 2), y = rnd(y0 + lerp(a[1], b[1], q / B) * B + B / 2); if (x >= sx) a[0] === b[0] ? c.fillRect(x - 6, y, 1, 1) : c.fillRect(x, y - 6, 1, 1); } }
  }
  // a dashed box round a block
  dash(c, x, y, col, z = B, k = 1) { c.fillStyle = INK; const q = (o, g) => { for (let i = g; i < z - g - 1; i += 6) { const n = Math.min(4, z - g - i); c.fillRect(x + i - o, y - o + g, n + o * 2, 1 + o * 2); c.fillRect(x + i - o, y + z - 1 - o - g, n + o * 2, 1 + o * 2); c.fillRect(x - o + g, y + i - o, 1 + o * 2, n + o * 2); c.fillRect(x + z - 1 - o - g, y + i - o, 1 + o * 2, n + o * 2); } }; q(1, k); c.fillStyle = col; q(0, k); }
  marks(c) {
    const s = this.sim, w = s.w, p = this.rm ? 1 : .5 + .5 * Math.sin(this.t * 6), P = (a, b) => [this.x0 + a * B, this.top() + b * B]; if (s.phase !== 'roll') return; const help = s.first || s.level === 0 || s.kit === 2; c.globalAlpha = .55 + .45 * p; for (const q of s.shut()) this.dash(c, ...P(...q), RED, B, 2); if (help && !s.stuck) { c.globalAlpha = .6 + .3 * p; const E = s.ends(); if (E.length) for (const q of E) this.dash(c, ...P(...q), YEL, B, 2); } c.globalAlpha = 1;
    // where it can still go: little arrows out of the block it's on
    for (let i = 0; i < 4; i++) { const d = DIRS[i], k = s.can(d); if (!k) continue; const [x, y] = this.at(s.c, s.y), g = 17 + (this.rm ? 0 : rnd(p * 2)), a = rnd(x + d[0] * g), b = rnd(y + d[1] * g); for (const [e, col] of [[1, INK], [0, k === 1 ? '#fff' : RED]]) for (let j = -e; j < 4 + e; j++) { const n = 3 - j + e; if (n < 0) continue; c.fillStyle = col; d[0] ? c.fillRect(a + d[0] * j - (d[0] < 0 ? 0 : 0), b - n, 1, n * 2 + 1) : c.fillRect(a - n, b + d[1] * j, n * 2 + 1, 1); } }
    if (s.stuck) { c.globalAlpha = .55 + .45 * p; for (let r = 0; r < w.R; r++) for (let k = 0; k < COLS; k++) if (w.get(k, r) === DRY) this.dash(c, ...P(k, r), RED, B, 2); c.globalAlpha = 1; }
  }
  roller(c) {
    const s = this.sim, [hx, hy] = this.head(), im = this.X.paint_roller, d = s.dir, sh = this.shake > 0 && !this.rm ? rnd(Math.sin(this.shake * 40) * 2) : 0, x = rnd(hx) + sh, y = rnd(hy), ph = Math.floor(this.trav / 2) % 5; c.save(); c.translate(x, y); if (d === 2) c.transform(0, -1, 1, 0, 0, 0); else if (d === 0) c.transform(0, -1, -1, 0, 0, 0); if (im) c.drawImage(im, -15, -8); else { c.fillStyle = INK; c.fillRect(-13, -6, 26, 11); c.fillStyle = this.dry; c.fillRect(-12, -5, 24, 9); } c.fillStyle = this.ridge; for (let i = 0; i < 4; i++) { const v = -3 + (ph + i * 2) % 6; c.fillRect(-9 + i * 5, v, 3, 1); } c.restore();
  }
  // the whole wall, small, down where the thumb isn't: what's wet, the way you came, what's still to do, and where you can go from here
  map(c) {
    const s = this.sim, w = s.w, z = 5, mw = COLS * z + 4, mh = w.R * z + 4, x = this.side ? this.W - mw - 4 : 4, y = this.ty + rnd((this.th - mh) / 2), bl = this.rm || this.t % .7 < .42, old = mix(wallColor(this.wall), '#46303a', .22); box(c, x, y, mw, mh, '#fff8e8'); const P = (a, b) => [x + 2 + a * z, y + 2 + b * z], open = s.stuck ? [] : w.open(s.c, s.y), shut = s.shut();
    for (let r = 0; r < w.R; r++) for (let k = 0; k < COLS; k++) { const v = w.get(k, r), [a, b] = P(k, r); c.fillStyle = v === NO ? '#5b4a5e' : v === WET ? this.wet : old; c.fillRect(a, b, z, z); if (v === DRY) { const nx = open.some(q => q[0] === k && q[1] === r), bad = s.stuck || shut.some(q => q[0] === k && q[1] === r); if ((nx || bad) && bl) { c.fillStyle = bad ? RED : '#fff'; c.fillRect(a, b, z, z); } c.fillStyle = INK; c.fillRect(a + 2, b + 2, 1, 1); } }
    c.fillStyle = lum(this.dry) < .5 ? '#fff' : INK; const L = w.line; for (let i = 1; i < L.length; i++) if (L[i] && L[i - 1]) { const [a, b] = P(...L[i - 1]), [e, g] = P(...L[i]); c.fillRect(Math.min(a, e) + 2, Math.min(b, g) + 2, Math.abs(a - e) + 1, Math.abs(b - g) + 1); } const [a, b] = P(s.c, s.y); c.fillStyle = INK; c.fillRect(a - 1, b - 1, z + 2, z + 2); c.fillStyle = YEL; c.fillRect(a, b, z, z);
  }
  floor(c) { const y = this.fy, W = this.W; let b = y; if (this.band) b += bandFill(c, this.band, 0, y, W); else for (const [k, h] of [['#fcf8f0', 2], ['#e2dace', 4], ['#a89c92', 1]]) { c.fillStyle = k; c.fillRect(0, b, W, h); b += h; } c.fillStyle = '#a9794f'; c.fillRect(0, b, W, this.ty - b); for (let i = 0; i < W; i += 24) if (!spr(c, 'paint', 'paint_cloth', i, this.ty - 12)) { c.fillStyle = '#e8dfc8'; c.fillRect(i, this.ty - 12, 24, 12); } }
  tray(c) { const G = this.G, ty = this.ty, s = this.sim, d = this.side ? -1 : 1, m = rnd(G.AW / 2) + d * 4; c.fillStyle = INK; c.fillRect(0, ty - 1, this.W, G.AH); c.fillStyle = '#5b4a5e'; c.fillRect(0, ty, this.W, G.AH); c.fillStyle = '#6d5a70'; c.fillRect(0, ty, this.W, 2); const put = (n, x, y, w, h) => { if (this.X[n]) c.drawImage(this.X[n], rnd(x), y); else box(c, rnd(x), y, w, h, this.dry); }; put('paint_tray', m - 20, ty + 14, 40, 18); put('paint_can', m + d * 38 - 9, ty + 12, 18, 20); this.map(c); }
  draw(c0) {
    const G = this.G, s = this.sim, c = this.lo.start(this.W, Math.ceil(G.AH)); if (s.phase === 'next') { const k = this.rm ? 1 : ease.io(clamp(s.pt / .55, 0, 1)), d = rnd(k * this.W); this.paintWall(c, s.n - 1, -d, 1); this.paintWall(c, s.n, this.W - d, 0); } else this.paintWall(c, s.n, 0, s.phase === 'dry' ? (this.rm ? 1 : clamp(s.pt / .9, 0, 1)) : 0);
    this.floor(c); this.marks(c); if (s.phase === 'roll') this.roller(c); this.warn(c); this.tray(c); this.bits.draw(c); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.leaner(c0); this.letters(c0);
  }
  // the place they're going to lean on
  warn(c) { const L = this.sim.lean; if (!L || (L.st !== 'walk' && L.st !== 'lean')) return; const p = this.rm ? 1 : .5 + .5 * Math.sin(this.t * 9); c.globalAlpha = .5 + .5 * p; this.dash(c, this.x0 + rnd(L.x) - 10, this.fy - 10, RED, 22, 0); c.globalAlpha = 1; }
  leaner(c0) {
    const L = this.sim.lean; if (!L || L.st === 'gone') return; const x = this.x0 + L.x, y = this.fy + 10, R = L.st === 'walk' ? L.tx > L.x : L.side > 0, wk = L.st === 'walk' || L.st === 'go', an = wk ? 'walk_' + (R ? 'right' : 'left') : L.st === 'lean' ? (L.kind === 'hand' && L.t > L.wait * .5 ? 'point_' + (L.side > 0 ? 'left' : 'right') : 'idle') : 'talk'; person(c0, this.look, an, this.rm && wk ? 0 : this.t, x, y);
    if (this.lsay && this.lsay.s) aside(c0, this, this.lsay, this.lsay.s, x, this.ty - 11, 122, { tx: x, ty: this.fy + 11, up: true, max: this.G.AW });
  }
  letters(c0) {
    const G = this.G, s = this.sim; sideTalk(c0, this);
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, Math.max(l, G.AW - l)), Math.max(G.top + 38, p.y) - (this.rm ? 0 : ease.out(Math.min(1, p.t / 1.4)) * 6), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    const L = s.lean, near = L && (L.st === 'walk' || L.st === 'lean'), help = s.first || s.level === 0 || s.kit === 2, hint = s.phase !== 'roll' ? '' : near ? 'Tap them before they lean.' : this.hold ? '' : s.stuck ? 'Push over the wet, or tap a dry spot.' : !this.moved ? 'Drag. The roller goes where you go.' : this.idle > 3 && help && s.ends().length ? 'Yellow has one way in. Do it last.' : this.idle > 6 ? "Don't leave a dry spot behind." : '';
    this._low = hint ? 13 : 0; if (hint) { c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = G.top + 17; c0.fillStyle = 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' }); }
    hud(c0, this.F, info.title, s.over ? s.walls.length : s.phase === 'dry' ? s.n + 1 : s.n, s.walls.length);
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
