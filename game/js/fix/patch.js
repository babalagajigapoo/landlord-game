// Patch the Wall. Fill the hole, then slide a lamp along the wall: every old bad patch throws a shadow. Bright toward the lamp is a bump, dark toward the lamp is a dip. (The game without pictures is patch_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, hud, spr, box, has, lasts } from './frame.js';
import { Lo, disc } from './pix.js';
import { sideTalk } from './side.js';
import { WALLS, wallFill, wallColor, wallName, bandOf, bandFill } from './walls.js';
import { Sim, load as pics } from './patch_sim.js';
export { Sim } from './patch_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['trowel', 'trowel2', 'scrape', 'scrape2', 'scrape3', 'hand_sand', 'switch', 'switch2', 'switch3', 'plop', 'plop2', 'setdown', 'setdown2', 'click', 'click2', 'click3', 'rubble', 'knife_scrape', 'pan_scoop', 'pan_scoop2', 'lamp_slide', 'tap_wall_1', 'tap_wall_2', 'tap_wall_3'];

export const info = {
  id: 'patch', title: 'Patch the Wall', kind: 'middle', go: 'Get the mud', done: "That's a wall", ghost: true,
  blurb: "There's a hole in it. There's also everything somebody fixed before you.",
  steps: ['Fill the hole.', 'Slide the lamp along the wall. Scrape the bumps and fill the dips.'],
  withKit: ['with a borrowed knife', 'with your own kit', 'with the good lamp'],
  next: ['The class and your own tools would get you a B.', 'The good tools and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: 'The mud can wait.',
};
const rnd = Math.round, UP = 24, MUD = '#eeeef0', FLOOR = 26;
// the light: what goes over the wall. dark: where the lamp doesn't reach
const DARK = [22, 16, 52, 148], LIT = [255, 234, 160, 42], LOW = [255, 234, 160, 14], HI = [255, 253, 236, 235], HI2 = [255, 246, 210, 130], SH = [24, 14, 50, 205], SH2 = [30, 20, 60, 105];

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.outro = 4; this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.says = null; this.hol = .8; this.cover = 0;
    const light = Object.keys(WALLS).filter(n => /^paint_/.test(n)); this.wall = F.o.wall || light[this.r.int(0, light.length - 1)]; this.band = bandOf(this.wall); this.layout();
    const G = this.G; this.W = Math.ceil(G.AW); this.H = this.ty - this.wy - FLOOR; const n = sim.hole === 'person' ? 44 : 40; sim.place(this.W, this.H, this.mask('hole_' + sim.hole, n), n); this.mudc = document.createElement('canvas'); this.mudc.width = this.mudc.height = n; this.scar = document.createElement('canvas'); this.scar.width = this.W; this.scar.height = this.H; this.shade = document.createElement('canvas'); this.shade.width = this.W; this.shade.height = this.H; this.hm = new Float32Array(this.W * this.H); this.dirty = true;
    this.f = F.left ? 1 : -1; this.lx = F.left ? 34 : this.W - 34; this.ly = 26;      // it starts on the thumb's own side, shining away from it, so the hand isn't in the light
  }
  layout() { const G = this.G; this.th = 42; this.ty = rnd(G.bottom - this.th); this.wy = Math.ceil(G.top + 17); }
  mir(x) { return this.F.left ? this.G.AW - x : x; }
  slot(k) { const w = this.sim.kit === 2; return [rnd(this.mir({ done: w ? 15 : 21, wide: w ? 68 : 76, pan: 112, scrape: w ? 54 : 66, mud: w ? 105 : 108 }[k])), this.ty + 9]; }      // the top middle of the knife
  pop(s, x, y, c = '#fff', d = 1.4) { this.pops = this.pops.filter(p => Math.abs(p.y - y) > 10); this.pops.push({ s, x, y, c, d, t: 0 }); }
  talk(s, d = lasts(s)) { if (s) this.says = { s, t: 0, d }; }
  mask(name, n) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); if (!spr(x, 'patch', name, 0, 0)) disc(x, n / 2, n / 2, n * .42, n * .42, '#000'); const d = x.getImageData(0, 0, n, n).data; return Array.from({ length: n * n }, (_, i) => d[i * 4 + 3] > 100); }
  // ---------------------------------------------------------------- the thumb
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over) { this.outro = Math.min(this.outro, .1); return; } if (s.phase === 'hole') { if (y > this.ty - 3) this.take('wide', x, y); return; } if (s.phase !== 'work') return;
    if (y > this.ty - 3) { const near = ['done', 'scrape', 'mud'].filter(k => k !== 'done' || this.can()).sort((a, b) => Math.abs(x - this.slot(a)[0]) - Math.abs(x - this.slot(b)[0]))[0]; if (near === 'done') { this.hold = { k: 'done' }; Snd.play('click2', { vol: .4 }); return; } this.take(near, x, y); return; }
    const [a, b] = this.body(); if (Math.abs(x - a) < 23 && Math.abs(y - b) < 25) { this.hold = { k: 'lamp', x, y, x0: x, y0: y, gx: this.lx - x, gy: this.ly - y, up: 0, t: 0, far: 0 }; Snd.play('click3', { vol: .35 }); buzz(6); } else { this.nudge = .5; Snd.play('lamp_slide', { vol: .25 }); }      // not the lamp: it gives a little shake so you know what to touch
  }
  // It stays where it was grabbed, a bit above the thumb. In the hand it's off the wall till you slow down or start to rub, so carrying it across doesn't scrape what's on the way
  take(k, x, y) { this.sim.fresh(); const [a, b] = this.slot(k), ox = clamp(a - x, -14, 14), oy = clamp(b - y, -UP - 4, -16); this.hold = { k, ox, oy, x: x + ox, y: y + oy, t: 0, live: k === 'wide', sx: x + ox, sy: y + oy, slow: 0, dx: 0, dy: 0 }; if (k === 'wide') this.sim.dip(); else Snd.play(k === 'mud' ? 'pan_scoop' : 'setdown', { vol: k === 'mud' ? .7 : .5 }); this.drain(); buzz(8); }
  move(x, y) {
    this.idle = 0; const h = this.hold, s = this.sim; if (!h || h.k === 'done') return; if (h.k === 'lamp') { h.far = Math.max(h.far, Math.hypot(x - h.x0, y - h.y0)); h.x = x; h.y = y; if (h.far > 2) this.moved = true; return; }
    const X = x + h.ox, Y = y + h.oy, l = Math.hypot(X - h.x, Y - h.y), n = Math.max(1, Math.ceil(l / 2)); if (!h.live && l > .4 && Y - this.wy > -4 && Y < this.ty - UP) { if (h.t > .1 && (X - h.x) * h.dx + (Y - h.y) * h.dy < -.2) this.touch(h); h.dx = X - h.x; h.dy = Y - h.y; } let px = h.x, py = h.y; for (let i = 1; i <= n; i++) { const a = lerp(h.x, X, i / n), b = lerp(h.y, Y, i / n), wx = a, wy = b - this.wy; if (h.k === 'wide') { if (s.phase === 'hole') { if (b > this.ty - 4) s.dip(); else { const put = s.wipe(wx, py - this.wy, wy); if (put > 0) { this.wet = true; Snd.grain('trowel', 1, { vol: 1, len: .24, gap: .09 }); } else if (wy > -4 && wy < this.H) Snd.grain(s.load > 0 ? 'trowel2' : 'knife_scrape', .4, { len: .18, gap: .09 }); } } } else if (h.live && wy > -4 && wy < this.H) { const w = s.work(h.k === 'mud' ? 1 : -1, wx, wy, l / n); this.rub(h.k, wx, wy, w); } px = a; py = b; } h.x = X; h.y = Y; this.drain();
    if (s.phase !== 'hole' && h.k === 'wide') this.hold = null;
  }
  up(x, y, lost) { const h = this.hold, s = this.sim; this.hold = null; if (!h) return; if (h.k === 'done') { const [a] = this.slot('done'); if (!lost && y > this.ty - 6 && Math.abs(x - a) < 24) { s.finish(); Snd.play('switch', { vol: .8 }); this.drain(); } } else if (h.k === 'lamp') { if (!lost && h.far < 3 && h.t < .4) this.flip(); else if (h.far > 3) Snd.play('setdown', { vol: .3 }); } else Snd.play('setdown', { vol: .35 }); }
  // Done only turns up once a knife's been on the wall, or after a good look round with the lamp, so a stray thumb can't end it before it starts
  can() { const s = this.sim; return !s.first && (this.worked || (this.moved && s.phase === 'work' && s.pt > 15)); }
  flip() { this.f = -this.f; this.lx = clamp(this.lx + this.f * 20, this.f < 0 ? 24 : 12, this.f > 0 ? this.W - 24 : this.W - 12); this.turned = true; Snd.play('click', { vol: .6 }); buzz(14); this.dirty = true; }
  touch(h) { h.live = true; this.worked = true; Snd.play('setdown2', { vol: .35 }); buzz(7); }
  // what the knife leaves: mud where you filled, a scuff and dust where you scraped
  rub(k, x, y, w) {
    const c = this.scar.getContext('2d'), kw = this.sim.hand.knife / 2; Snd.grain(k === 'mud' ? 'trowel2' : 'knife_scrape', w ? .95 : .4, { vol: 1, len: .2, gap: .08 }); if (!w) return; this.dirty = true; const d = w.d; if (this.r() < .5) buzz(5);
    c.fillStyle = k === 'mud' ? MUD : 'rgba(255,255,255,.35)'; for (let i = 0; i < (k === 'mud' ? 14 : 5); i++) { const a = rnd(x + this.r.span(-kw, kw)), b = rnd(y + this.r.span(-1, 2)), u = (a - d.x) / (d.rx + 2), v = (b - d.y) / (d.ry + 2); if (u * u + v * v < 1) c.fillRect(a, b, k === 'mud' ? 3 : 2, 1); }
    if (k !== 'mud' && this.r() < .6) this.bits.burst(1, x + this.r.span(-8, 8), y + this.wy, () => ({ vx: this.r.span(-10, 10), vy: this.r.span(-6, 6), c: '#f4f0e6', life: .7, g: 110 }));
  }
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; for (const [k, a, b] of E) {
      if (k === 'dip') { Snd.play('pan_scoop', { vol: .8 }); buzz(10); } else if (k === 'dry') { Snd.play('knife_scrape', { vol: .7 }); this.pop('Out of mud', this.hold ? this.hold.x : 60, this.hold ? this.hold.y - 6 : 90, '#ffe9a0', 1.2); buzz([12, 30, 12]); }
      else if (k === 'filled') { this.hold = null; this.wet = true; Snd.play('trowel', { vol: .9 }); buzz([12, 20, 24]); this.pop(b ? 'Thick, but filled' : 'Filled', s.hx + s.mw / 2, this.wy + s.hy + 10, '#ffe04a', 1.3); this.dirty = true; }
      else if (k === 'lamp') { Snd.play('switch', { vol: .9 }); buzz(20); this.lampl = 1.3; this.dirty = true; }
      else if (k === 'flat') { Snd.play(a.h0 > 0 ? 'knife_scrape' : 'trowel2', { vol: .7 }); Snd.play('tap_wall', { vol: .45, delay: .12 }); buzz([10, 16, 18]); this.pop('Flat', a.x, a.y + this.wy - 6, '#ffe04a', 1.1); this.dirty = true; }
      else if (k === 'worse') { Snd.play('scrape2', { vol: .7 }); buzz([26, 24, 26]); this.pop(b > 0 ? 'Bigger bump' : 'Deeper dip', a.x, a.y + this.wy - 8, '#ff9a8a', 1.7); }
      else if (k === 'made') { Snd.play('scrape3', { vol: .6 }); buzz([26, 24, 26]); this.pop(b > 0 ? "That's a new bump" : "That's a new dip", a.x, a.y + this.wy - 8, '#ff9a8a', 1.7); this.dirty = true; }
      else if (k === 'show') { this.hold = null; this.passed = {}; this.says = null; this.dirty = true; } else if (k === 'over') { this.endl = .5; this.outro = 4.2; } }
  }
  step(dt) {
    const s = this.sim, h = this.hold; this.t += dt; this.idle += dt; s.step(dt); this.drain(); if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); } if (h && h.t != null) h.t += dt;
    if (h && h.sx != null && h.k !== 'wide') { const v = Math.hypot(h.x - h.sx, h.y - h.sy) / dt; h.sx = h.x; h.sy = h.y; h.v = lerp(h.v == null ? 200 : h.v, v, Math.min(1, dt * 14)); if (h.v > 260) { h.live = false; h.slow = 0; } else if (!h.live && h.v < 45 && h.y > this.wy && h.y < this.ty - UP && (h.slow += dt) > .06) this.touch(h); }
    if (h && h.k === 'lamp') { const X = clamp(h.x + h.gx, 12, this.W - 12), Y = clamp(h.y + h.gy, 8, this.H - 8); if (Math.abs(X - this.lx) + Math.abs(Y - this.ly) > .2) { const k = Math.min(1, dt * 26); this.lx = lerp(this.lx, X, k); this.ly = lerp(this.ly, Y, k); this.dirty = true; Snd.grain('lamp_slide', clamp((Math.abs(X - this.lx) + Math.abs(Y - this.ly)) / 5, .15, .8), { vol: .7, len: .22, gap: .11 }); } if (h.far > 6 && ((this.f > 0 && this.lx > this.W - 17 && h.x > h.x0) || (this.f < 0 && this.lx < 17 && h.x < h.x0))) { this.f = -this.f; this.dirty = true; Snd.play('click', { vol: .5 }); buzz(12); } }
    if (s.phase === 'show') { this.cover = Math.min(1, this.cover + dt * 1.4); const x = this.sweep(); this.dirty = true; if (x > 0 && x < this.W + 8) Snd.grain('lamp_slide', .4, { vol: .6, len: .3, gap: .16 }); else if (x > 0 && !this.swept) { this.swept = true; if (!s.left().length) Snd.play('tap_wall', { vol: .5 }); } for (const d of s.left()) if (!this.passed[d.id] && x > d.x + d.rx) { this.passed[d.id] = 1; Snd.play('tap_wall', { vol: .7 }); buzz(24); this.pop(d.bad ? 'Worse' : d.mine ? 'That was the hole' : 'Missed it', d.x, d.y + this.wy - d.ry - 2, '#ff9a8a', 9); } }
    if (s.phase === 'work' && s.first && !s.left().length && !this.hold && (this.fin = (this.fin || 0) + dt) > .7) { s.finish(); this.drain(); } if (this.nudge > 0) this.nudge -= dt;
    const T = () => { const m = s.score().marks; return { bump: m.bump > 0, missed: m.missed > 0, worse: m.worse > 0, hole: m.hole > 0, clean: !m.left }; }, W = this.words, after = { hol: () => this.talk(W.hole && W.hole()), lampl: () => this.talk(W.lamp && W.lamp()), endl: () => this.talk(W.end && W.end(s.score().q >= 70, T()), 9) }; for (const k in after) if (this[k] > 0 && (this[k] -= dt) <= 0) after[k]();
    if (this.says && (this.says.t += dt) > this.says.d) this.says = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
  }
  sweep() { return clamp((this.sim.pt - .5) / 2.2, 0, 1) * (this.W + 8); }
  // ---------------------------------------------------------------- the hand that shows how. The very first round, all of it. After that how to hold the mud and the lamp, and the rest only for somebody who's stuck
  body() { return [this.lx - this.f * 12, this.ly + this.wy]; }
  inLight(d) { const dx = (d.x - this.lx) * this.f, dy = Math.abs(d.y - this.ly); return dx > 4 && Math.hypot(dx, dy) < this.sim.hand.light - 4 && dy < 9 + dx * .55; }
  lost() { const s = this.sim; return s.first || s.wrongs >= 2; }
  show() {
    const s = this.sim; if (this.hold) return null; if (s.phase === 'hole') { const [a, b] = this.slot('wide'), y = s.hy + this.wy + UP, n = s.mw, L = this.left1(); return { step: 'fill', id: 'h' + rnd(s.filled() * 12), path: [[a, b + UP], [L, y + n + 2], [L, y - 2], [L, y + n + 2]], sp: 80 }; } if (s.phase !== 'work') return null;
    const [bx, by] = this.body(); if (!this.lost()) return this.moved ? null : { step: 'lamp', id: 'l', path: [[bx, by], [bx + this.f * 40, by + 34]], sp: 45 };
    const L = s.left().sort((p, q) => (this.inLight(q) - this.inLight(p)) || Math.hypot(p.x - this.lx, p.y - this.ly) - Math.hypot(q.x - this.lx, q.y - this.ly)), d = L[0]; if (!d) return null;
    if (!this.inLight(d)) { const mx = d.x - this.f * (d.rx + 9); if (mx < 14 || mx > this.W - 14) return { step: 'flip', id: 'f' + d.id + this.f, path: [[bx, by]], tap: true }; return { step: 'lamp', id: 'l' + d.id, path: [[bx, by], [bx + mx - this.lx, by + clamp(d.y, 8, this.H - 8) - this.ly]], sp: 60, exact: true }; }
    const k = d.h > 0 ? 'scrape' : 'mud', [a, b] = this.slot(k), y = d.y + this.wy + UP, P = [[a, b + UP]]; for (let i = 0; i < 6; i++) P.push([d.x, y + (i % 2 ? -1 : 1) * d.ry]); return { step: k, id: k + d.id + rnd(d.h * 2), path: P, sp: 75, on: true };
  }
  left1() { const s = this.sim, n = s.mw; let best = 0, bx = n / 2; for (let x = 8; x < n - 7; x += 6) { let q = 0; for (let j = 0; j < n; j++) for (let i = Math.max(0, x - 15); i < Math.min(n, x + 15); i++) if (s.mask[j * n + i] && s.fill[j * n + i] < .95) q++; if (q > best) { best = q; bx = x; } } return s.hx + bx; }
  // ---------------------------------------------------------------- the light
  heights() { const { W, H, hm } = this, s = this.sim; hm.fill(0); for (const d of s.D) { if (!d.h) continue; for (let y = Math.max(0, Math.floor(d.y - d.ry * 1.15)); y < Math.min(H, d.y + d.ry * 1.15); y++) for (let x = Math.max(0, Math.floor(d.x - d.rx * 1.15)); x < Math.min(W, d.x + d.rx * 1.15); x++) hm[y * W + x] += d.h * s.part(d, x + .5, y + .5) * s.hand.see; } }
  light() {
    if (!this.dirty) return; this.dirty = false; const s = this.sim, { W, H, hm } = this, x = this.shade.getContext('2d'), I = this.img || (this.img = x.createImageData(W, H)), D = I.data, sun = s.phase === 'show', sw = this.sweep(), R = s.hand.light, f = this.f; this.heights(); let o = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++, o += 4) {
      let ux = 1, uy = 0, far = 0, on; if (sun) { on = i < sw; far = .2; } else { const dx = (i + .5 - this.lx) * f, dy = j + .5 - this.ly, d = Math.hypot(dx, dy), e = Math.abs(dy) - (8 + dx * .62); on = dx > 0 && d < R && e < 0; if (on && (d > R * .86 || e > -3)) on = (i + j) % 2 === 0; far = d / R; ux = f * dx / (d || 1); uy = dy / (d || 1); }
      let q = DARK; if (on) {
        const h = hm[j * W + i]; let sh = false; for (let t = 2; t < 22; t += 1.5) { const a = Math.floor(i + .5 - ux * t), b = Math.floor(j + .5 - uy * t); if (a < 0 || b < 0 || a >= W || b >= H) break; if (hm[b * W + a] - h > .18 + t * (h < -.3 ? .34 : .15)) { sh = true; break; } }
        const a1 = Math.min(W - 1, Math.max(0, Math.round(i + ux * 1.5))), b1 = Math.min(H - 1, Math.max(0, Math.round(j + uy * 1.5))), a0 = Math.min(W - 1, Math.max(0, Math.round(i - ux * 1.5))), b0 = Math.min(H - 1, Math.max(0, Math.round(j - uy * 1.5))), g = hm[b1 * W + a1] - hm[b0 * W + a0]; q = sh ? SH : g > .5 ? HI : g > .2 ? HI2 : g < -.45 ? SH : g < -.18 ? SH2 : far < .62 || ((i + j) % 2 === 0 && far < .8) ? LIT : LOW;
      }
      D[o] = q[0]; D[o + 1] = q[1]; D[o + 2] = q[2]; D[o + 3] = q[3];
    }
    x.putImageData(I, 0, 0);
  }
  // ---------------------------------------------------------------- pictures
  mud() { if (!this.wet) return; this.wet = false; const s = this.sim, n = s.mw, x = this.mudc.getContext('2d'); x.clearRect(0, 0, n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = s.fill[j * n + i]; if (!s.mask[j * n + i] || v <= 0) continue; if (v < 1 && (v < .5 ? (i + j) % 2 : (i % 2 && j % 2))) continue; x.fillStyle = v < 1 ? '#d6d5dc' : (i * 7 + j * 13) % 29 === 0 ? '#dcdbe2' : MUD; x.fillRect(i, j, 1, 1); } }
  draw(c0) {
    const G = this.G, s = this.sim, c = this.lo.start(Math.ceil(G.AW), Math.ceil(G.AH)), W = Math.ceil(G.AW), y0 = this.wy, fy = y0 + this.H, h = this.hold; if (!(/^wp_/.test(wallName(this.wall)) && has('patch', 'patch_plaster') && !WALLS[wallName(this.wall)]) && !wallFill(c, this.wall, 0, y0, W, this.H)) { c.fillStyle = '#ece4d0'; c.fillRect(0, y0, W, this.H); }
    if (s.phase === 'hole') { if (!spr(c, 'patch', 'hole_' + s.hole, s.hx, y0 + s.hy)) disc(c, s.hx + s.mw / 2, y0 + s.hy + s.mw / 2, s.mw * .42, s.mw * .42, '#3a2a30'); }
    this.mud(); c.globalAlpha = 1 - this.cover; c.drawImage(this.mudc, s.hx, y0 + s.hy); c.drawImage(this.scar, 0, y0); c.globalAlpha = 1;
    for (const q of s.junk) { const Z = { nail: [6, 6], stain: [18, 14], outlet: [12, 16], crayon: [20, 12] }[q.k]; if (!spr(c, 'patch', 'not_' + q.k, rnd(q.x - Z[0] / 2), y0 + rnd(q.y - Z[1] / 2))) { c.fillStyle = INK; c.fillRect(rnd(q.x - 2), y0 + rnd(q.y - 2), 4, 4); } }
    const lamp = s.phase === 'work' || s.phase === 'show'; if (lamp) { this.light(); c.drawImage(this.shade, 0, y0); }
    this.floor(c, fy, W, lamp && s.phase !== 'show'); if (s.phase === 'lamp') { c.fillStyle = `rgba(22,16,52,${(clamp(s.pt / .9, 0, 1) * .55).toFixed(2)})`; c.fillRect(0, y0, W, this.ty - y0); }
    if (s.phase === 'work') this.lamp(c); this.tray(c); if (h && h.k !== 'lamp' && h.k !== 'done') { const up = h.live ? 0 : 3; if (up) { const w = s.kit === 2 ? 44 : 30; c.fillStyle = 'rgba(16,8,30,.4)'; c.fillRect(rnd(h.x - w / 2) + 3, rnd(h.y) + 5, w, 7); } this.knife(c, h.k, h.x, h.y - up); } this.bits.draw(c); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.letters(c0);
  }
  floor(c, y, W, dim) { let b = y; if (this.band) b += bandFill(c, this.band, 0, y, W); else { for (const [k, h] of [['#fcf8f0', 2], ['#e2dace', 4], ['#a89c92', 1]]) { c.fillStyle = k; c.fillRect(0, b, W, h); b += h; } } c.fillStyle = '#a9794f'; c.fillRect(0, b, W, this.ty - b); c.fillStyle = '#946642'; for (let j = b + 4; j < this.ty; j += 6) c.fillRect(0, j, W, 1); if (dim) { c.fillStyle = 'rgba(22,16,52,.4)'; c.fillRect(0, y, W, this.ty - y); } }
  lamp(c) {
    const k = this.sim.kit === 2 ? 'lamp_good' : 'lamp_clamp', w = k === 'lamp_good' ? 26 : 24, hh = k === 'lamp_good' ? 30 : 28, sh = this.nudge > 0 && !this.rm ? rnd(Math.sin(this.nudge * 40) * 2) : 0, x = rnd(this.f > 0 ? this.lx - w : this.lx) + sh, y = rnd(this.ly + this.wy - hh / 2); if (!spr(c, 'patch', k, x, y, { flip: this.f < 0 })) { c.fillStyle = INK; c.fillRect(x, y + 6, w, 16); c.fillStyle = '#e2574c'; c.fillRect(x + 1, y + 7, w - 2, 14); c.fillStyle = '#ffe9a0'; c.fillRect(this.f > 0 ? x + w - 4 : x + 1, y + 8, 3, 12); }
  }
  // x, y: the middle of its edge
  knife(c, k, x, y) {
    const wide = this.sim.kit === 2, w = wide ? 48 : 34, a = rnd(x - w / 2), b = rnd(y); if (!spr(c, 'patch', wide ? 'patch_knife_wide' : 'patch_knife', a, b)) { c.fillStyle = INK; c.fillRect(a, b, w, 9); c.fillStyle = '#c4ccd8'; c.fillRect(a + 1, b + 1, w - 2, 7); c.fillStyle = '#c2413a'; c.fillRect(rnd(x) - 3, b + 9, 6, 16); }
    const m = k === 'mud' ? 1 : k === 'wide' && this.hold && this.hold.k === 'wide' ? this.sim.load / this.sim.hand.load : 0; if (m > 0) { const hh = Math.max(1, rnd(m * 6)); for (let i = 2; i < w - 2; i++) { const z = hh + ((i * 5) % 7 < 3 ? 1 : 0); c.fillStyle = MUD; c.fillRect(a + i, b - 1, 1, z); c.fillStyle = '#c9c8d2'; c.fillRect(a + i, b - 1 + z, 1, 1); } }
  }
  tray(c) {
    const G = this.G, s = this.sim, ty = this.ty, h = this.hold; c.fillStyle = INK; c.fillRect(0, ty - 1, G.AW, G.AH); c.fillStyle = '#5b4a5e'; c.fillRect(0, ty, G.AW, G.AH); c.fillStyle = '#6d5a70'; c.fillRect(0, ty, G.AW, 2); const pan = (x, y) => { if (!spr(c, 'patch', 'patch_mud', rnd(x - 13), y)) { c.fillStyle = INK; c.fillRect(rnd(x - 13), y, 26, 14); c.fillStyle = MUD; c.fillRect(rnd(x - 12), y + 1, 24, 9); } };
    if (s.phase === 'hole') { const [a, b] = this.slot('pan'); pan(a, b + 6); if (!h) this.knife(c, 'wide', ...this.slot('wide')); return; } if (s.phase !== 'work') return; for (const k of ['scrape', 'mud']) if (!h || h.k !== k) this.knife(c, k, ...this.slot(k));
    if (this.can()) { const [a, b] = this.slot('done'), dn = h && h.k === 'done' ? 1 : 0; const w = s.kit === 2 ? 26 : 34; box(c, a - w / 2, b + 2 + dn, w, 17, '#5fb04c'); c.fillStyle = '#7ccb66'; c.fillRect(a - w / 2 + 1, b + 3 + dn, w - 2, 2); if (!dn) { c.fillStyle = INK; c.fillRect(a - w / 2, b + 19, w, 2); } }
  }
  letters(c0) {
    const G = this.G, s = this.sim, h = this.hold; if (s.phase === 'work') { const lab = (k, t) => { const [a, b] = this.slot(k); if (!h || h.k !== k) text(c0, t, a, b + 32, { px: 7, align: 'center', color: '#fff', edge: '#5b4a5e' }); }; lab('scrape', 'Scrape'); lab('mud', 'Fill'); if (this.can()) { const [a, b] = this.slot('done'); text(c0, 'Done', a, b + 14 + (h && h.k === 'done' ? 1 : 0), { px: 7, align: 'center', color: '#fff' }); } }
    sideTalk(c0, this);
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, Math.max(l, G.AW - l)), Math.max(G.top + 38, p.y) - (this.rm ? 0 : ease.out(Math.min(1, p.t / 1.4)) * 6), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    const lit = s.phase === 'work' && s.left().filter(d => this.inLight(d)).sort((p, q) => Math.hypot(p.x - this.lx, p.y - this.ly) - Math.hypot(q.x - this.lx, q.y - this.ly))[0], tip = lit && (lit.h > 0 ? 'Bright toward the lamp. A bump.' : 'Dark toward the lamp. A dip.');
    const hint = s.phase === 'hole' ? (h && s.load <= 0 ? 'Back to the pan for more.' : !h ? 'Drag the mud over the hole.' : '') : s.phase !== 'work' ? '' : !this.moved ? 'Slide the lamp along the wall.' : h && h.k === 'lamp' && !s.first ? '' : lit && (s.first || (s.kit === 0 && s.level < 2 && this.idle > 3)) ? tip : this.idle > 4 ? (this.turned ? 'Done when it all looks flat.' : 'Tap the lamp to turn it around.') : '';
    this._low = hint ? 13 : 0; if (hint) { c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = G.top + 17; c0.fillStyle = 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' }); }
    hud(c0, this.F, info.title, s.over ? 3 : { hole: 0, lamp: 1, work: 1, show: 2 }[s.phase], 3);
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
