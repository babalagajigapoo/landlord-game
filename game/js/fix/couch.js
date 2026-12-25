// Fix It Up: Haul the Couch. One end at a time, round the corner, through a door it was never going to fit, down the steps and into the van. (The game without pictures is couch_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, wrap, box, bubble, hud, spr, part, tile, person, pic } from './frame.js';
import * as YOU from './you.js';
import { Lo } from './pix.js';
import { THIN, hit } from './couch_sim.js';
export { Sim, load } from './couch_sim.js';

export const info = {
  id: 'couch', title: 'Haul the Couch', kind: 'easy', go: 'Grab an end', done: "It's out",
  blurb: 'Somebody new is moving in, and this was here first.',
  steps: ['Grab an end and swing it. The other end follows.', 'Tip it up to get it through the door.', 'Go slow on the steps, then up the ramp.'],
  ghost: true,
  withKit: ['with your own two hands', 'with straps', 'with the hand truck'],
  next: ['The class and some straps would get you an A.', 'The good kit and some practice would get you an S.', 'The advanced class would get you an S+.'],
  pause: "It's heavy. Put it down a minute.",
};
const CW = 72, CH = 30, R = 44, ART = { couch: [46, 18], piano: [38, 16], tub: [38, 18], fridge: [30, 17] };

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.bits = new Bits(F.rm, true); this.lo = new Lo(); this.t = 0; this.idle = 0; this.pops = []; this.talk = []; this.now = null; this.shake = 0; this.stop = 0; this.outro = 2.6; const w = F.o.words; this.words = (typeof w === 'function' ? w(sim.kind) : w) || {}; this.look = F.o.sprite || (sim.who === 'dez' ? 'bailey_dez' : sim.who === 'neighbor' ? null : sim.who); this.lastBump = -9;
    const mk = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; return x; }; this.src = mk(CW, CH); this.dst = mk(R * 2, R * 2); this.shd = mk(R * 2, R * 2); this.d1 = this.dst.createImageData(R * 2, R * 2); this.d2 = this.shd.createImageData(R * 2, R * 2); this.layout(); this.tell(0, this.words.thing); this.tell(1, this.words.start);
  }
  layout() { this.x0 = Math.round((this.G.AW - 130) / 2); this.y0 = Math.floor(this.G.top) + 17; this.back = null; }
  // one thing said at a time: 0 is a note at the edge, 1 is whoever's waiting outside
  tell(own, line, now) { if (!line) return; const q = { own, line, t: 0, d: 1.5 + line.length * .035 }; if (now) { this.now = q; this.talk = []; } else if (this.talk.length < 2) this.talk.push(q); }
  pop(t, x, y, c = '#ffe9a0', d = .8, px = 10.667) { this.pops.push({ t: 0, d, s: t, x, y, c, px }); }
  begin() { Snd.play('step'); Snd.play('squeak', { vol: .4, delay: .3 }); }
  btnBox() { const w = 44; return [this.F.left ? 4 : 126 - w, this.sim.M.CURB + 15, w, 21]; }
  down(x, y) { const s = this.sim, a = x - this.x0, b = y - this.y0, q = this.btnBox(); this.idle = 0; if (s.over || s.phase === 'load') return; if (a > q[0] - 4 && a < q[0] + q[2] + 4 && b > q[1] - 4) { this.press = this.t; s.flip_(); this.drain(); return; } if (s.grab(a, b)) { this.held = 1; this.grabbed = 1; } else this.miss = this.t; this.drain(); }
  move(x, y) { this.idle = 0; if (this.held) this.sim.pull(x - this.x0, y - this.y0); }
  up() { if (this.held) { this.held = 0; this.sim.letGo(); this.drain(); } }
  drain() { const E = this.sim.ev; this.sim.ev = []; for (const e of E) this.hear(e); }
  puff(x, y, n, cols, sp = 26) { const r = this.r; this.bits.burst(n, x, y, () => ({ vx: r.span(-sp, sp), vy: r.span(-sp, sp * .4), w: r.int(1, 2), h: r.int(1, 2), c: r.pick(cols), life: r.span(.3, .6), g: 60 })); }
  hear([k, a, b, c]) {
    const X = this.x0, Y = this.y0, s = this.sim, r = this.r, w = this.words, p = s.p;
    if (k === 'grab') { Snd.play('setdown', { vol: .35 }); buzz(8); this.gt = this.t; } else if (k === 'drop') Snd.play('setdown', { vol: .5 });
    else if (k === 'touch') { Snd.play('setdown', { vol: clamp(a / 60, .15, .5) }); buzz(6); }
    else if (k === 'bump') { const big = a > s.hand.lim * 1.5; Snd.play(s.kind === 'tub' ? 'clang' : 'wall_hit', { vol: big ? 1 : .8 }); if (s.kind === 'couch') Snd.play('tipup', { vol: .4 }); buzz(big ? [30, 20, 30] : 25); this.shake = big ? .26 : .18; this.stop = this.rm ? 0 : big ? .07 : .045; this.puff(X + b.x, Y + b.y, big ? 14 : 9, ['#d7dbe8', '#aab2c8', '#8790ac', '#fff']); this.pop(big ? 'BONK' : 'bonk', X + b.x + b.n[0] * 8, Y + b.y + b.n[1] * 8 - 4, '#ffb27a', .7, big ? 14 : 10.667); if (s.kind === 'piano') for (let i = 0; i < 3; i++) this.notes = (this.notes || []).concat({ x: X + p.x + r.span(-10, 10), y: Y + p.y, t: -i * .12 }); if (this.t - this.lastBump > 7 && c.k === 'wall') { this.lastBump = this.t; this.tell(1, w.bump && w.bump()); } }
    else if (k === 'stair') { Snd.play('stair', { vol: a ? 1 : .4 }); buzz(a ? 20 : 6); if (a) { this.shake = .14; this.pop('thud', X + b[0], Y + b[1] - 6, '#ffb27a', .6); } }
    else if (k === 'tip') { Snd.play('tipup'); Snd.play('squeak', { vol: .5 }); buzz(12); } else if (k === 'up') { this.shake = .06; Snd.play('setdown', { vol: .7 }); } else if (k === 'flat') Snd.play('tipup', { vol: .6 }); else if (k === 'down') { Snd.play('bump', { vol: .6 }); buzz(22); this.shake = .14; this.puff(X + p.x, Y + p.y, 10, ['#e8dcc0', '#cbbfa6']); }
    else if (k === 'noroom') { Snd.play('setdown', { vol: .5 }); buzz([10, 30, 10]); this.wob = .3; this.pop('No room', X + p.x, Y + p.y - 10, '#fff', .8); } else if (k === 'find') { Snd.play('screws', { vol: .5, delay: .15 }); this.tell(0, w.find && w.find(a.k)); }
    else if (k === 'door') { this.tell(0, w.door, 1); this.atDoor = 1; } else if (k === 'stuck') { this.tell(1, w.stuck && w.stuck()); this.wasStuck = this.t; } else if (k === 'outside') { for (let i = 0; i < 2; i++) Snd.play('path', { vol: 0.6, delay: 0 + i * .32 }); } if (k === 'outside') this.pop('OUTSIDE', X + 65, Y + s.M.HB + 34, '#ffe9a0', 1.1); else if (k === 'van') { this.held = 0; Snd.play('drag', { vol: .9 }); Snd.play('van', { delay: 1.05 }); this.tell(1, w.out, 1); if (this.now) this.now.d = 9; } else if (k === 'over') { this.shake = .16; buzz(30); this.puff(X + s.M.rampX, Y + s.M.CURB + 14, 14, ['#e8dcc0', '#cbbfa6', '#fff']); this.pop('GOT IT', X + s.M.rampX, Y + s.M.CURB + 34, '#b8f0a8', 1.4, 14); }
  }
  step(dt) {
    if (this.F.left !== this.wasLeft) { this.wasLeft = this.F.left; if (this.sim.side(this.F.left)) this.back = null; }
    this.t += dt; this.idle += dt; if (this.shake > 0) this.shake -= dt; if (this.wob > 0) this.wob -= dt; if (this.stop > 0) this.stop -= dt; else this.sim.step(dt); this.drain(); const s = this.sim; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); if (this.now && (this.now.t += dt) > this.now.d) this.now = null; if (!this.now && this.talk.length) this.now = this.talk.shift(); if (this.notes) { for (const q of this.notes) q.t += dt; this.notes = this.notes.filter(q => q.t < 1); }
    if (s.sp > 5) { Snd.grain('drag', clamp(s.sp / 80, .1, .9) * (s.rub ? 1 : .7), { len: .16 }); if (!this.rm && this.r() < dt * s.sp * .16) { const e = s.end(s.h ? 1 - s.h.i : 0); this.bits.add({ x: this.x0 + e[0] + this.r.span(-6, 6), y: this.y0 + e[1] + this.r.span(-3, 5), vx: this.r.span(-6, 6), vy: this.r.span(-8, 0), w: 1, h: 1, c: this.r.pick(['#e8dcc0', '#cbbfa6']), life: .5, g: 0 }); } } this.bits.step(dt);
  }
  // ---------------------------------------------------------------- the house never moves, so it's drawn once and kept
  house() {
    const M = this.sim.M, c = document.createElement('canvas'), w = Math.ceil(this.G.AW) + 6, h = Math.ceil(this.G.AH); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.translate(3 + this.x0, this.y0); const X0 = -3 - this.x0, T = { wood: 'haul_wood', carpet: 'haul_carpet', lino: 'haul_lino' };
    tile(x, 'drive', 'drive_grass', X0, 0, w, M.CURB) || box(x, X0, 0, w, M.CURB, '#7fb050'); tile(x, 'drive', 'drive_walk', M.dc - 12, M.HB + 22, 24, M.CURB - M.HB - 22); x.fillStyle = 'rgba(52,36,56,.35)'; x.fillRect(M.dc - 13, M.HB + 22, 1, M.CURB - M.HB - 22); x.fillRect(M.dc + 12, M.HB + 22, 1, M.CURB - M.HB - 22); tile(x, 'drive', 'drive_walk', X0, M.CURB - 2, w, 15); x.fillStyle = INK; x.fillRect(X0, M.CURB - 3, w, 1); x.fillRect(X0, M.CURB + 13, w, 1); tile(x, 'drive', 'drive_street', X0, M.CURB + 14, w, h);
    x.fillStyle = 'rgba(35,24,52,.3)'; x.fillRect(5, M.HB + 1, 125, 3); x.fillStyle = INK; x.fillRect(2, 0, 126, M.HB + 1); tile(x, 'haul', 'haul_wall', 3, 0, 124, M.HB) || (x.fillStyle = '#8790ac', x.fillRect(3, 0, 124, M.HB)); const O = M.shut.concat(M.floors, [[M.dc - 8, M.HB - 5, 16, 6, 'wood']]); x.fillStyle = INK; for (const f of O) x.fillRect(f[0] - 1, f[1] - 1, f[2] + 2, f[3] + (f[1] + f[3] > M.HB ? 0 : 2)); for (const f of O) { x.save(); x.beginPath(); x.rect(f[0], f[1], f[2], f[3]); x.clip(); tile(x, 'haul', T[f[4]], f[0] - f[0] % 24, f[1] - f[1] % 24, f[2] + 24, f[3] + 24) || (x.fillStyle = '#c98f4a', x.fillRect(...f)); x.restore(); }
    x.fillStyle = 'rgba(35,24,52,.42)'; for (const f of M.shut) x.fillRect(f[0], f[1], f[2], f[3]); x.fillStyle = 'rgba(35,24,52,.22)'; for (const f of M.floors) { x.fillRect(f[0], f[1], f[2], 2); x.fillRect(f[0], f[1], 1, f[3]); } for (const f of M.floors) for (const g of M.floors) if (f !== g && g[1] + g[3] === f[1]) { const a = Math.max(f[0], g[0]), b = Math.min(f[0] + f[2], g[0] + g[2]); if (b > a) { x.save(); x.beginPath(); x.rect(a, f[1], b - a, 2); x.clip(); tile(x, 'haul', T[f[4]], f[0] - f[0] % 24, f[1] - f[1] % 24, f[2] + 24, 24); x.restore(); } }
    for (const b of M.blocks) { x.fillStyle = 'rgba(35,24,52,.22)'; x.fillRect(b[0] + 1, b[1] + b[3], b[2], 3); x.fillStyle = INK; x.fillRect(b[0] - 1, b[1] - 1, b[2] + 2, b[3] + 2); tile(x, 'haul', 'haul_wall', b[0], b[1], b[2], b[3]) || (x.fillStyle = '#8790ac', x.fillRect(...b)); }
    spr(x, 'haul', 'haul_steps', M.dc - 20, M.HB + 1); spr(x, 'haul', 'haul_doorframe', M.dc - 16, M.HB - 7); spr(x, 'haul', 'haul_doorframe', M.dc + 8, M.HB - 7, { flip: 1 }); for (const q of [M.dc - 23, M.dc + 20]) { x.fillStyle = INK; x.fillRect(q - 1, M.HB, 5, 23); x.fillStyle = '#fdf3d8'; x.fillRect(q, M.HB + 1, 3, 21); x.fillStyle = '#cbbfa6'; x.fillRect(q + 2, M.HB + 1, 1, 21); } spr(x, 'haul', 'haul_van', M.rampX - 28, M.CURB); this.back = c;
  }
  // the thing, put together flat and then turned by hand, one whole pixel at a time
  thing(c) {
    const s = this.sim, x = this.src, [w, h] = ART[s.kind], n = s.look(); let p = s.p; x.clearRect(0, 0, CW, CH); const mx = CW / 2, my = CH / 2, up = s.tk > .5, hh = Math.max(4, Math.round(s.hw * 2)), i = s.h ? s.h.i : -1;
    if (s.phase === 'load' || s.over) { const k = ease.io(clamp(s.load / 1.1, 0, 1)), q = s.into ? 1 : -1, A = q > 0 ? Math.PI / 2 : -Math.PI / 2; let d = A - s.from.a; d -= Math.round(d / Math.PI / 2) * Math.PI * 2; p = { x: lerp(s.from.x, s.M.rampX, Math.min(1, k * 1.8)), y: lerp(s.from.y, s.M.CURB + 16 + s.hl, k), a: s.from.a + d * Math.min(1, k * 1.6) }; }
    if (s.kit === 2) { const e = i === 0 ? 1 : i === 1 ? 0 : this.truck || 0; this.truck = e; x.save(); x.translate(mx + (e ? 1 : -1) * (s.hl - 2), my); x.rotate(e ? -Math.PI / 2 : Math.PI / 2); spr(x, 'haul', 'haul_dolly', -7, -7); x.restore(); }
    spr(x, 'haul', `haul_${s.kind}_${up ? 'tip_' : ''}${n}`, mx - w / 2, my - (hh >> 1), { h: hh }) || box(x, mx - w / 2, my - (hh >> 1), w, hh, '#a8623a'); if (s.kit) for (const e of [-1, 1]) spr(x, 'haul', 'haul_strap', mx + e * Math.round(w * .27) - 3, my - (hh >> 1), { h: hh }); if (i >= 0) { const e = i ? 1 : -1, gx = mx + e * (w / 2 + 1), sp = up ? 5 : 6; for (const [g, o] of [['l', -sp], ['r', sp]]) { x.save(); x.translate(gx, my + (e > 0 ? o : -o)); x.rotate(e > 0 ? Math.PI / 2 : -Math.PI / 2); x.drawImage(YOU.tint(() => pic('haul', 'haul_glove_' + g, 1), 'haul' + g, YOU.look(this.F), YOU.cuff), -5, -5); x.restore(); } }
    const S = x.getImageData(0, 0, CW, CH).data, a = this.d1.data, b = this.d2.data, wob = this.wob > 0 && !this.rm ? Math.sin(this.wob * 50) * .05 : 0, u = Math.cos(p.a + wob), v = Math.sin(p.a + wob); for (let j = 0; j < R * 2; j++) for (let k = 0; k < R * 2; k++) { const dx = k - R + .5, dy = j - R + .5, sx = Math.floor(dx * u + dy * v + mx), sy = Math.floor(-dx * v + dy * u + my), o = (j * R * 2 + k) * 4, q = (sy * CW + sx) * 4; if (sx < 0 || sy < 0 || sx >= CW || sy >= CH || S[q + 3] < 128) { a[o + 3] = b[o + 3] = 0; continue; } a[o] = S[q]; a[o + 1] = S[q + 1]; a[o + 2] = S[q + 2]; a[o + 3] = 255; b[o] = 35; b[o + 1] = 24; b[o + 2] = 52; b[o + 3] = 76; }
    this.dst.putImageData(this.d1, 0, 0); this.shd.putImageData(this.d2, 0, 0); const px = Math.round(this.x0 + p.x) - R, py = Math.round(this.y0 + p.y) - R, lift = Math.round(lerp(2, 4, s.tk)) + (s.tt > 0 ? 1 : 0); c.drawImage(this.shd.canvas, px + lift - 1, py + lift); c.drawImage(this.dst.canvas, px, py - (this.gt && this.t - this.gt < .1 && !this.rm ? 1 : 0));
  }
  draw(m) {
    const G = this.G, s = this.sim, M = s.M, X = this.x0, Y = this.y0, c = this.lo.start(G.AW, G.AH), a = this.shake > 0 && !this.rm ? this.shake * 11 : 0, sx = Math.round(Math.sin(this.t * 95) * a), sy = Math.round(Math.cos(this.t * 80) * a * .7); if (!this.back) this.house(); m.fillStyle = '#7fb050'; m.fillRect(0, 0, G.AW, G.AH); c.save(); c.translate(sx, sy); c.drawImage(this.back, -3, 0);
    for (const d of s.dents) { if (d.k === 'edge') continue; c.save(); c.translate(X + Math.round(d.x), Y + Math.round(d.y)); c.rotate(Math.round((Math.atan2(d.n[1], d.n[0]) - Math.PI / 2) / (Math.PI / 2)) * Math.PI / 2); spr(c, 'haul', 'haul_dent', -4, -5); c.restore(); }
    for (const q of s.finds) { const k = Math.min(1, (this.sim.t - q.t) / .45), e = ease.out(k), [fw, fh] = { remote: [10, 5], sock: [9, 9], spoon: [12, 4], button: [5, 5], cards: [10, 9] }[q.k]; const fx = lerp(q.x, q.fx, e), fy = lerp(q.y, q.fy, e); spr(c, 'haul', 'haul_find_' + q.k, X + Math.round(fx - fw / 2), Y + Math.round(fy - fh / 2 - (this.rm ? 0 : Math.sin(k * Math.PI) * 12))); }
    if (s.phase === 'out' && (this.rm || this.t % .8 < .5)) { c.fillStyle = '#ffe878'; for (let i = 0; i < 4; i++) { const y = Y + M.CURB - 6 - i * 4; c.fillRect(X + M.rampX - 3 + i % 2, y, 2, 2); c.fillRect(X + M.rampX + 1 - i % 2, y, 2, 2); } }
    this.thing(c); if (s.phase === 'load' || s.over) part(c, 'haul', 'haul_van', 0, 14, 56, 26, X + M.rampX - 28, Y + M.CURB + 14);
    if (!this.grabbed && s.phase === 'in') for (const e of [0, 1]) { const [x, y] = s.end(e), q = this.rm ? 0 : Math.round(Math.sin(this.t * 5) * 1.5), o = e ? 1 : -1, gx = Math.round(X + x + Math.cos(s.p.a) * o * (9 + q)), gy = Y + Math.round(y); c.fillStyle = INK; c.fillRect(gx - 3, gy - 3, 6, 7); c.fillStyle = '#ffe878'; for (let i = 0; i < 3; i++) c.fillRect(gx + (o > 0 ? 1 - i : i - 2), gy - 2 + i, 1, 5 - i * 2 > 0 ? 5 - i * 2 : 1), c.fillRect(gx + (o > 0 ? -2 + i : 1 - i), gy - 2 + i, 1, 5 - i * 2); }
    this.bits.draw(c); if (this.notes) for (const q of this.notes) if (q.t > 0) { const x = Math.round(q.x + Math.sin(q.t * 7) * 3), y = Math.round(q.y - q.t * 24); c.fillStyle = INK; c.fillRect(x, y - 7, 2, 7); c.fillRect(x, y - 7, 5, 2); c.fillRect(x - 2, y - 2, 4, 3); }
    if (this.look) { const x = X + this.ox(), y = Y + M.CURB + 12; c.fillStyle = 'rgba(35,24,52,.25)'; c.fillRect(x - 6, y, 12, 2); person(c, this.look, this.now && this.now.own ? 'talk' : 'idle', this.t, x, y); } c.restore(); this.lo.onto(m); this.letters(m);
  }
  ox() { return this.F.left ? 58 : 72; }
  letters(m) {
    const s = this.sim, G = this.G, M = s.M, X = this.x0, Y = this.y0, px = 7.111; if (s.phase !== 'load' && !s.over) { const [x, y, w, h] = this.btnBox(), hot = this.press && this.t - this.press < .12, want = this.atDoor && !s.tip && this.sim.phase === 'in', d = hot ? 2 : want && !this.rm ? -Math.max(0, Math.round(Math.sin(this.t * 6) * 1.5)) : 0; box(m, X + x, Y + y + d, w, h, want ? '#4fb35a' : '#fdf3d8'); text(m, s.tip ? 'Set it down' : 'Tip it up', X + x + w / 2, Y + y + d + 13, { px, align: 'center', color: want ? '#fff' : INK, edge: want ? '#1f5a2c' : null }); }
    for (const p of this.pops) { const k = p.t / p.d, z = this.rm ? 1 : k < .18 ? ease.back(k / .18) : 1; m.save(); m.translate(clamp(p.x, 14, G.AW - 14), Math.max(Y + 10, p.y) - (this.rm ? 0 : ease.out(k) * 7)); m.scale(z, z); m.globalAlpha = clamp((1 - k) * 4, 0, 1); text(m, p.s, 0, 0, { px: p.px, align: 'center', color: p.c, edge: INK }); m.restore(); }
    const q = this.now, low = Math.max(s.end(0)[1], s.end(1)[1]) < M.HB + 8; if (q && q.own) bubble(m, q.line, X + this.ox(), Y + M.CURB - 10, 122, { tx: X + this.ox(), ty: Y + M.CURB - 5, px, z: this.rm ? 1 : ease.back(clamp(q.t / .2, .05, 1)), top: Y + M.HB + 2 });
    else if (q) { const k = this.rm ? 1 : ease.out(clamp(q.t / .2, 0, 1)), L = wrap(m, q.line, 116, px), h = L.length * 7 + 7, y = low ? Y + M.CURB - 5 - h + (1 - k) * 10 : Y + 2 - (1 - k) * 10; m.save(); m.globalAlpha = Math.min(k, clamp((q.d - q.t) * 4, 0, 1)); box(m, X + 4, y, 122, h, '#fdf3d8'); L.forEach((l, i) => text(m, l, G.AW / 2, y + 9 + i * 7, { px, align: 'center' })); m.restore(); }
    else { const t = this.hint(); if (t) { m.font = px + 'px "KP", monospace'; const w = m.measureText(t).width + 10, y = low ? Y + M.CURB - 17 : Y + 3; m.fillStyle = 'rgba(34,40,90,.95)'; m.fillRect((G.AW - w) / 2, y, w, 11); text(m, t, G.AW / 2, y + 8, { px, align: 'center', color: '#fff' }); } }
    hud(m, this.F, 'Haul the Couch', s.over ? 3 : { in: 0, out: 1, load: 2 }[s.phase], 3);
  }
  // ---------------------------------------------------------------- what the ghost hand does: how to grab it, tip it and load it. Which way round the corner is up to them
  show() {
    const s = this.sim, M = s.M, X = this.x0, Y = this.y0; if (s.over || s.phase === 'load' || this.held || s.tt > 0) return null;
    if (this.atDoor && !s.tip && s.phase === 'in') { const [x, y, w, h] = this.btnBox(); return { step: 'tip', tap: true, path: [[X + x + w / 2, Y + y + h / 2]] }; }
    if (s.phase === 'out') { const e = [0, 1].sort((a, b) => Math.hypot(s.end(a)[0] - M.rampX, s.end(a)[1] - M.CURB) - Math.hypot(s.end(b)[0] - M.rampX, s.end(b)[1] - M.CURB))[0], [x, y] = this.hold_(e); return { step: 'van', path: [[X + x, Y + y], [X + M.rampX, Y + M.CURB + 2]] }; }
    if (Math.hypot(s.p.x - M.start.x, s.p.y - M.start.y) > 12) return null; if (!this.first) this.first = this.way1(); return this.first;
  }
  hold_(e) { const p = this.sim.p, [x, y] = this.sim.end(e); return [p.x + (x - p.x) * .8, p.y + (y - p.y) * .8]; }
  // the first pull: whichever end, whichever way, that has clear floor and gets it nearer the door
  way1() {
    const s = this.sim, M = s.M; let best = null, d = 1e9; for (const e of [0, 1]) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, A = s.end(e), B = s.end(1 - e), g = e ? 1 : -1; let ok = true, T; for (let q = 6; q <= 24 && ok; q += 6) { T = [A[0] + Math.cos(a) * q, A[1] + Math.sin(a) * q]; const an = Math.atan2((T[1] - B[1]) * g, (T[0] - B[0]) * g), p = { a: an, x: T[0] - Math.cos(an) * s.hl * g, y: T[1] - Math.sin(an) * s.hl * g }; if (M.solid.some(w => hit(p, s.hl + .5, s.hw + .5, w.r))) ok = false; } const u = ok ? Math.hypot(T[0] - M.dc, T[1] - M.HB) : 1e9; if (u < d) { d = u; best = [e, a]; } }
    if (!best) return null; const [x, y] = this.hold_(best[0]), X = this.x0, Y = this.y0; return { step: 'end', path: [[X + x, Y + y], [X + x + Math.cos(best[1]) * 24, Y + y + Math.sin(best[1]) * 24]] };
  }
  hint() {
    const s = this.sim; if (s.phase === 'load' || s.over) return ''; if (!this.grabbed) return 'Grab an end and pull.'; if (this.atDoor && !s.tip && s.phase === 'in') return 'Tip it up for the door.'; if (this.wasStuck && this.t - this.wasStuck < 5 || s.stk > .9) return 'Let go, and pull the other end.'; if (s.phase === 'in' && Math.max(s.end(0)[1], s.end(1)[1]) > s.M.HB) return 'Slow on the steps.'; if (s.phase === 'out') return 'Get an end onto the ramp.'; return this.idle > 4 ? 'The door is at the bottom.' : '';
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
