// Tile. Lay the floor around whatever's in the way with exactly enough tiles. What you cut off one gap has to do for another. (The game without pictures is tile_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, hud, spr, part, has, tile, lasts } from './frame.js';
import { Lo, disc } from './pix.js';
import { sideTalk } from './side.js';
import { Sim, N, T, Q, ALL, cells, turn, box, kind, load as pics } from './tile_sim.js';
export { Sim } from './tile_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['tiles', 'trowel', 'trowel2', 'click', 'click2', 'click3', 'glassdown', 'setdown', 'setdown2', 'walk', 'walk2', 'walk3', 'tile_down_1', 'tile_down_2', 'tile_down_3', 'tile_grind_1', 'tile_grind_2', 'ting_ceramic_1', 'ting_ceramic_2', 'ting_ceramic_3'];

export const info = {
  id: 'tile', title: 'Tile', kind: 'middle', go: 'Mix the mortar', done: "That's a floor", ghost: true,
  blurb: "You've got exactly enough tiles. Exactly.",
  steps: ['Lay the whole ones, then cut one to fit a gap.', "What's left over fits another gap. Turn it."],
  withKit: ['with a borrowed cutter', 'with your own cutter', 'with the good cutter'],
  next: ['The class and your own tools would get you a B.', 'The good tools and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: "Nobody's allowed to walk on it.",
};
const TURN = ['..###.#', '.#...##', '#...###', '#......', '#.....#', '.#...#.', '..###..'];      // the little arrow that says this one turns
const rnd = Math.round, UP = 23, W = N * T, PLAIN = { bath: ['#e8f1f7', '#c9d8e4'], kitchen: ['#f0e8d9', '#d9ccb6'], checker: ['#f2f0ec', '#2c2b38'], terracotta: ['#d2744a', '#b05a36'], hex: ['#f2f1f4', '#cfd0da'], terrazzo: ['#efe6da', '#d8ccba'], marble: ['#f4f1f7', '#d3cddd'] };

export class View {
  constructor(sim, F) { this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.back = []; this.fly = []; this.outro = 3.6; this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.says = null; this.pic = {}; this.land = {}; this.ang = {}; this.sayl = 2.4; this.layout(); }
  layout() { const G = this.G; this.th = 42; this.ty = rnd(G.bottom - this.th); this.x0 = rnd((G.AW - W) / 2); const top = G.top + 17 + 12, room = this.ty - top - 12 - W - 27; this.y0 = rnd(top + 12 + Math.max(0, room) * .5); }
  mir(x) { return this.F.left ? this.G.AW - x : x; }
  stack() { return [rnd(this.mir(17)), this.ty + 22]; }
  slot(i) { return [rnd(this.mir(this.sim.pieces.length > 3 ? 42 + i * 25 : 48 + i * 32)), this.ty + 22]; }
  pop(s, x, y, c = '#fff', d = 1.4) { this.pops = this.pops.filter(p => Math.abs(p.y - y) > 10); this.pops.push({ s, x, y, c, d, t: 0 }); }
  talk(s, d = lasts(s)) { if (s) this.says = { s, t: 0, d }; }
  // ---------------------------------------------------------------- the thumb. In the tray: around a piece turns it, a tap is a quarter turn, up and out picks it up
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over) { this.outro = Math.min(this.outro, .1); return; } if (s.phase !== 'work' || y < this.ty - 3) return; const [a] = this.stack(); let q = -1, d = Math.abs(x - a) - 4; s.pieces.forEach((p, i) => { const e = Math.abs(x - this.slot(i)[0]); if (e < d) { d = e; q = i; } });
    if (q < 0) { if (s.whole && Math.abs(x - a) < 24) this.take(null, x, y, a, this.ty + 21); return; } if (d > 16) return; const p = s.pieces[q], S = this.slot(q); this.hold = { tray: 1, p, q: p.q, x, y, cx: S[0], cy: S[1], a: null, acc: 0, far: 0, t: 0 }; Snd.play('click2', { vol: .3 }); buzz(6);
  }
  take(p, x, y, fx, fy) { this.hold = { p, x: fx, y: fy, tx: x, ty: y, over: null, ot: 0, still: 0 }; Snd.play('setdown', { vol: .5 }); buzz(8); }
  move(x, y) {
    this.idle = 0; const h = this.hold, s = this.sim; if (!h) return; if (!h.tray) { if (Math.hypot(x - h.tx, y - h.ty) > .8) h.still = 0; h.tx = x; h.ty = y; return; }
    h.far = Math.max(h.far, Math.hypot(x - h.x, y - h.y)); if (y < this.ty - 2 && y < h.y - 9) { if (h.t < .5) h.p.q = h.q; delete this.ang[h.p.id]; this.take(h.p, x, y, h.cx, h.cy); return; }
    const dx = x - h.cx, dy = y - h.cy; if (Math.hypot(dx, dy) < 5) { h.a = null; return; } const a = Math.atan2(dy, dx); if (h.a != null) { let d = a - h.a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; h.acc += clamp(d, -.7, .7); } h.a = a; while (Math.abs(h.acc) > 1.15) { const k = Math.sign(h.acc); h.acc -= k * Math.PI / 2; s.spin(h.p, k); } this.ang[h.p.id] = h.acc; this.drain();
  }
  up(x, y, lost) {
    const h = this.hold, s = this.sim; if (!h) return; this.hold = null; if (h.tray) { if (!lost && h.far < 4 && h.t < .4) { s.spin(h.p, 1); this.ang[h.p.id] = -Math.PI / 2; } this.drain(); return; }
    if (!lost && h.over && h.ot > .1) { const [px, py] = this.at(h.p, h.x, h.y, h.over), ok = s.put(h.p, h.over, px, py); this.drain(); if (ok) return; } if (h.p || s.whole) Snd.play('setdown2', { vol: .4 }); if (h.p || s.whole) this.back.push({ p: h.p, x: h.x, y: h.y, t: 0 });
  }
  frameAt(p, x, y) { if (!p) return [x - T / 2, y - T / 2]; const b = box(this.sim.shape(p)); return [x - (b[0] + b[2]) / 2 * Q, y - (b[1] + b[3]) / 2 * Q]; }      // the top left of its 20 by 20, when its middle is at x, y
  at(p, x, y, c) { const f = this.frameAt(p, x, y); return [(f[0] - this.x0 - c.i * T) / Q, (f[1] - this.y0 - c.j * T) / Q]; }      // where it's held, in quarters of a tile from the corner of this gap's square
  mid(c) { const b = box(c.m); return [this.x0 + c.i * T + (b[0] + b[2]) / 2 * Q, this.y0 + c.j * T + (b[1] + b[3]) / 2 * Q]; }
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; for (const [k, a, b, c, d, e] of E) {
      if (k === 'turned') { Snd.play('click', { vol: .6 }); buzz(12); }
      else if (k === 'laid') {
        const [x, y] = this.mid(a); this.land[a.i + ',' + a.j] = this.t; Snd.play('tile_down', { vol: .9 }); buzz(d ? [12, 14, 20] : 12);
        if (d) { Snd.play('tile_grind', { vol: .35 }); this.bits.burst(10, x, y, () => ({ vx: this.r.span(-30, 30), vy: this.r.span(-34, 6), c: '#e8e0d4', life: .45, g: 120 })); b.forEach(p => this.fly.push({ p, x, y, t: 0 })); if (b.length) Snd.play('tile_down', { vol: .35, delay: .45 }); } else this.bits.burst(4, x, y, () => ({ vx: this.r.span(-22, 22), vy: this.r.span(-18, 14), c: '#cfc8bc', life: .3 }));
        if (c) this.pop('Wrong color', x, y - 6, '#ff9a8a', 1.6); else if (e && !d) this.pop('Fits', x, y - 6, '#ffe04a', 1);
      } else if (k === 'chip') { const [x, y] = this.mid(a); Snd.play('ting_ceramic', { vol: .7 }); buzz([24, 20, 24]); this.pop(b ? "Doesn't fit that way" : 'Too small for that', x, y - 8, '#ff9a8a', 1.6); this.bits.burst(5, x, y, () => ({ vx: this.r.span(-20, 20), vy: this.r.span(-40, -10), c: '#fff', life: .5, g: 160 })); }
      else if (k === 'short') { Snd.play('tiles', { vol: .6 }); this.hold = null; this.pop("That's all the tile there is", this.G.AW / 2, this.y0 + W / 2, '#ff9a8a', 2); buzz([40, 40, 40]); }
      else if (k === 'odd') { this.land[a.i + ',' + a.j] = this.t; Snd.play('glassdown', { vol: .8 }); buzz(20); if (s.short === 1) this.lidl = .35; } else if (k === 'done') { this.shine = 0; Snd.play('trowel', { vol: .7 }); } else if (k === 'over') { for (let i = 0; i < 2; i++) Snd.play('walk', { vol: .35, delay: .3 + i * .32 }); this.endl = this.says && s.short ? 1.6 : .2; this.outro = this.endl + 3.2; } }
  }
  step(dt) {
    const s = this.sim, h = this.hold; this.t += dt; this.idle += dt; s.step(dt); this.drain(); if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
    if (h && h.tray) h.t += dt; else if (h && this.hold === h) this.carry(h, dt);
    for (const id in this.ang) if (!(h && h.tray && h.p.id === +id)) { this.ang[id] *= Math.exp(-18 * dt); if (Math.abs(this.ang[id]) < .03) delete this.ang[id]; }
    const after = { sayl: () => this.talk(this.words.count && this.words.count()), lidl: () => this.talk(this.words.lid && this.words.lid()), endl: () => this.talk(this.words.end && this.words.end(s.score().q >= 70, { wrongcolor: s.odd > 0, rightcolor: !s.odd, short: s.short > 0, nowaste: !s.pieces.length }), 9) }; for (const k in after) if (this[k] > 0 && (this[k] -= dt) <= 0) after[k]();
    if (this.shine != null) this.shine += dt; for (const b of this.back) b.t += dt * 5; this.back = this.back.filter(b => b.t < 1); for (const f of this.fly) f.t += dt * 2.2; this.fly = this.fly.filter(f => f.t < 1); if (this.says && (this.says.t += dt) > this.says.d) this.says = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
  }
  // a tile in the hand: whole ones go down as they pass over a bare spot; over a gap it snaps to where it would sit
  carry(h, dt) {
    const s = this.sim, wx = h.tx, wy = h.ty - UP, k = Math.min(1, dt * 28), X = Math.floor((wx - this.x0) / T), Y = Math.floor((wy - this.y0) / T); h.still += dt; const full = !h.p && s.C.find(c => c.open && !c.gap && c.i === X && c.j === Y);
    if (full) { s.put(null, full, 0, 0); this.drain(); h.over = null; if (!s.whole || s.phase !== 'work') this.hold = null; h.x = wx; h.y = wy; return; }
    let best = null, bd = 15; for (const c of s.C) if (c.open && c.gap) { const [a, b] = this.mid(c), d = Math.hypot(wx - a, wy - b); if (d < bd) { bd = d; best = c; } } if (best !== h.over) { h.over = best; h.ot = 0; if (best) { buzz(6); Snd.play('click3', { vol: .3 }); } } h.ot += dt; h.fit = null; let gx = wx, gy = wy;
    if (best) { const f = s.try(h.p, best, ...this.at(h.p, wx, wy, best)); if (f) { const m = this.frameAt(h.p, 0, 0); gx = this.x0 + best.i * T + f.dx * Q - m[0]; gy = this.y0 + best.j * T + f.dy * Q - m[1]; h.fit = f; } } h.x = lerp(h.x, gx, k); h.y = lerp(h.y, gy, k);
  }
  // ---------------------------------------------------------------- the hand that shows how. The very first round, all of it; after that only how to lay
  show() {
    const s = this.sim; if (this.hold || s.phase !== 'work' || this.fly.length) return null; const S = this.stack(), O = s.open(), F = O.filter(c => !c.gap), G = O.filter(c => c.gap), pt = c => { const m = this.mid(c); return [m[0], m[1] + UP]; };
    if (F.length) { if (!s.first && s.laid) return null; const P = [[S[0], S[1] + 4]], L = F.slice(); let a = P[0]; const far = p => Math.hypot(pt(p)[0] - a[0], pt(p)[1] - a[1]); while (L.length) { L.sort((p, q) => far(p) - far(q)); a = pt(L.shift()); P.push(a); } return { step: 'lay', id: 'l' + F.length, path: P, sp: 75 }; }
    if (!s.first) return null;
    for (let i = 0; i < s.pieces.length; i++) {
      const p = s.pieces[i], c = G.find(c => kind(c.m) === kind(p.src)); if (!c) continue; const [a, b] = this.slot(i); if (s.try(p, c)) return { step: 'fit', id: 'f' + p.id, path: [[a, b + 4], pt(c)], sp: 75, exact: true };
      let q = 1; for (; q < 4; q++) { p.q += q; const ok = s.try(p, c); p.q -= q; if (ok) break; } const d = q === 3 ? -1 : 1, P = []; for (let k = 0; k <= 10 * (q === 2 ? 2 : 1); k++) { const u = (d > 0 ? -2.6 : -.5) + d * k * .172; P.push([a + Math.cos(u) * 12, b + Math.sin(u) * 12 + 3]); } return { step: 'turn', id: 't' + p.id + p.q, path: P, sp: 26, on: true };
    }
    const c = G[0]; return c && s.whole ? { step: 'cut', id: 'c' + s.laid, path: [[S[0], S[1] + 4], pt(c)], sp: 75, exact: true } : null;
  }
  // ---------------------------------------------------------------- pictures
  tex(a) { const k = this.sim.look + (this.sim.pat ? '_' + 'ab'[a] : ''); if (!this.pic[k]) { const c = this.pic[k] = document.createElement('canvas'); c.width = c.height = T; const x = c.getContext('2d'); if (has('tile', 'tile_' + k)) for (const [u, U] of [[0, 0], [8, 12]]) for (const [v, V] of [[0, 0], [8, 12]]) part(x, 'tile', 'tile_' + k, u, v, 12, 12, U, V); else { const P = PLAIN[this.sim.look]; x.fillStyle = this.sim.pat ? P[a] : P[0]; x.fillRect(0, 0, T, T); x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(T - 1, 0, 1, T); x.fillRect(0, T - 1, T, 1); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(2, 2, 4, 1); x.fillRect(2, 2, 1, 4); } } return this.pic[k]; }
  // a piece as a picture, 20 by 20: the bit of tile it came from, turned
  cut(src, q, a) {
    const k = src + '_' + q + '_' + a; if (this.pic[k]) return this.pic[k]; const m = document.createElement('canvas'); m.width = m.height = T; const x = m.getContext('2d'); for (const [i, j] of cells(src)) x.drawImage(this.tex(a), i * Q, j * Q, Q, Q, i * Q, j * Q, Q, Q); if (!q) return (this.pic[k] = m);
    const o = document.createElement('canvas'); o.width = o.height = T; const y = o.getContext('2d'); y.imageSmoothingEnabled = false; y.translate(T / 2, T / 2); y.rotate(q * Math.PI / 2); y.drawImage(m, -T / 2, -T / 2); return (this.pic[k] = o);
  }
  rim(c, m, x, y, col, w = 1, dash) {
    c.fillStyle = col; const has = (a, b) => a >= 0 && b >= 0 && a < 3 && b < 3 && (m >> (b * 3 + a)) & 1, go = this.rm ? 0 : rnd(this.t * 8), bar = (a, b, l, h) => { if (!dash) return c.fillRect(a, b, l, h); const wide = l > h; for (let i = 0; i < Math.max(l, h); i++) if ((i + (wide ? a : b) + go) % 4 < 2) c.fillRect(a + (wide ? i : 0), b + (wide ? 0 : i), wide ? 1 : l, wide ? h : 1); };
    for (const [i, j] of cells(m)) { const a = x + i * Q, b = y + j * Q; if (!has(i, j - 1)) bar(a, b, Q, w); if (!has(i, j + 1)) bar(a, b + Q - w, Q, w); if (!has(i - 1, j)) bar(a, b, w, Q); if (!has(i + 1, j)) bar(a + Q - w, b, w, Q); }
  }
  piece(c, p, x, y, o = {}) {      // x, y: the top left of its square. ang: part of a turn
    const m = p ? this.sim.shape(p) : ALL, P = this.cut(p ? p.src : ALL, p ? p.q : 0, p ? p.a : o.a || 0); x = rnd(x); y = rnd(y); if (o.ang) { const b = box(m), cx = x + (b[0] + b[2]) / 2 * Q, cy = y + (b[1] + b[3]) / 2 * Q; c.save(); c.translate(cx, cy); c.rotate(o.ang); c.translate(-cx, -cy); }
    if (o.shadow) { c.fillStyle = 'rgba(24,16,34,.35)'; for (const [i, j] of cells(m)) c.fillRect(x + i * Q + 2, y + j * Q + 4, Q, Q); } c.fillStyle = INK; for (const [i, j] of cells(m)) c.fillRect(x + i * Q - 1, y + j * Q - 1, Q + 2, Q + 2); c.drawImage(P, x, y); if (o.ang) c.restore();
  }
  draw(c0) {
    const G = this.G, s = this.sim, c = this.lo.start(Math.ceil(G.AW), Math.ceil(G.AH)), h = this.hold; c.fillStyle = '#cfc3a6'; c.fillRect(0, 0, G.AW, G.AH); c.fillStyle = '#c3b697'; for (let y = 0; y < G.AH; y += 8) c.fillRect(0, y, G.AW, 1); this.room(c); this.tray(c); if (h && !h.tray) this.held(c, h);
    for (const f of this.fly) { const i = s.pieces.indexOf(f.p); if (i < 0) continue; const k = ease.io(clamp(f.t, 0, 1)), [a, b] = this.slot(i), z = this.frameAt(f.p, lerp(f.x, a, k), lerp(f.y, b, k) - Math.sin(k * Math.PI) * 14); this.piece(c, f.p, z[0], z[1], { shadow: true }); }
    this.bits.draw(c); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.letters(c0);
  }
  room(c) {
    const s = this.sim, X = this.x0, Y = this.y0, { L, R, B } = s.edge, x = X + L * Q, w = W - (L + R) * Q, hh = W - B * Q; c.fillStyle = INK; c.fillRect(x - 2, Y - 13, w + 4, hh + 15); if (!tile(c, 'tile', 'tile_mortar', x, Y, w, hh)) { c.fillStyle = '#9b948a'; c.fillRect(x, Y, w, hh); c.fillStyle = '#8a8379'; for (let j = 2; j < hh; j += 4) for (let i = (j % 8) / 2; i < w; i += 7) c.fillRect(x + i, Y + j, 4, 1); }
    if (!tile(c, 'tile', 'tile_wall', x, Y - 12, w, 12)) { c.fillStyle = '#ddd7c8'; c.fillRect(x, Y - 12, w, 12); c.fillStyle = '#fff'; c.fillRect(x, Y - 5, w, 4); c.fillStyle = INK; c.fillRect(x, Y - 6, w, 1); c.fillRect(x, Y - 1, w, 1); }
    for (const q of s.O) for (let j = 0; j < q.h; j++) for (let i = 0; i < q.w; i++) { const a = q.x + i, b = q.y + j; c.drawImage(this.tex((((a / 3) | 0) + ((b / 3) | 0)) & 1), (a % 3) * Q, (b % 3) * Q, Q, Q, X + a * Q, Y + b * Q, Q, Q); }      // floor under the round corners
    for (const k of s.C) { if (k.open || k.odd) continue; const l = this.land[k.i + ',' + k.j], z = l != null && !this.rm ? rnd(Math.max(0, 1 - (this.t - l) * 9) * 3) : 0, P = k.by || { src: ALL, q: 0, dx: 0, dy: 0, a: k.a }, pic = this.cut(P.src, P.q, P.a); for (const [i, j] of cells(k.m)) c.drawImage(pic, (i - P.dx) * Q, (j - P.dy) * Q, Q, Q, X + k.i * T + i * Q, Y + k.j * T + j * Q - z, Q, Q); }
    for (const q of s.O) { const a = X + q.x * Q, b = Y + q.y * Q; if (!spr(c, 'tile', 'tile_' + q.k, a + (q.k === 'tub' ? (q.right ? 4 : 0) : q.k === 'toilet' ? -1 : 1), q.k === 'pipe' ? b + 1 : b)) { c.fillStyle = INK; c.fillRect(a, b, q.w * Q, q.h * Q); c.fillStyle = '#fbfbfd'; c.fillRect(a + 1, b + 1, q.w * Q - 2, q.h * Q - 2); if (q.k === 'tub') { c.fillStyle = '#bcd0e0'; c.fillRect(a + 5, b + 5, q.w * Q - 10, q.h * Q - 10); } } }
    for (const k of s.C) if (k.odd) { const [a, b] = this.mid(k); if (!spr(c, 'tile', 'tile_' + k.odd, rnd(a - 10), rnd(b - 10))) { disc(c, a, b, 10, 10, INK); disc(c, a, b, 9, 9, { lid: '#c4ccd8', coaster: '#b98a52', wrong: '#8fb04a' }[k.odd]); disc(c, a, b, 6, 6, { lid: '#e2574c', coaster: '#d3a86a', wrong: '#f0a04a' }[k.odd]); } }
    if (s.phase === 'work') { const lit = this.rm || Math.sin(this.t * 5) > -.5, h = this.hold, over = h && h.over, lift = s.lit && h && !h.tray && (h.p || !s.C.some(c => c.open && !c.gap)); for (const k of s.C) if (k.open) { const a = X + k.i * T, b = Y + k.j * T; if (k.gap) { if (s.pat) { c.globalAlpha = .5; c.fillStyle = PLAIN[s.look][k.a]; for (const [i, j] of cells(k.m)) c.fillRect(a + i * Q, b + j * Q, Q, Q); c.globalAlpha = 1; } if (lift && s.could(h.p, k)) { c.globalAlpha = this.rm || lit ? .75 : .45; c.fillStyle = '#ffd84a'; for (const [i, j] of cells(k.m)) c.fillRect(a + i * Q, b + j * Q, Q, Q); c.globalAlpha = 1; } this.rim(c, k.m, a, b, INK, 2); this.rim(c, k.m, a, b, k === over ? '#ffd84a' : lit ? '#fff' : '#d8ccb0', 1);  } else { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(a + 10, b + 12, 5, 1); c.fillRect(a + 12, b + 10, 1, 5); } } }
    if (this.shine != null && !this.rm && this.shine < 1.1) { const k = this.shine / 1.1 * (w + hh); c.fillStyle = 'rgba(255,255,255,.35)'; for (let j = 0; j < hh; j++) { const a = clamp(rnd(k - j), 0, w), b = clamp(rnd(k - j - 16), 0, w); if (a > b) c.fillRect(x + b, Y + j, a - b, 1); } }
  }
  held(c, h) {      // over a gap you see which side stays and which side comes off
    const s = this.sim, g = h.over, f = g && h.fit, p = h.p, a = p ? p.a : g ? g.a : 0, z = this.frameAt(p, h.x, h.y), X = rnd(z[0]), Y = rnd(z[1]) - (f ? 1 : 3), m = p ? s.shape(p) : ALL; this.piece(c, p, X, Y, { shadow: !f, a }); if (g && !f && h.ot > .1) { this.rim(c, m, X, Y, '#ff5a4a', 2); return; } if (!f) return; if (p && s.pat && p.a !== g.a) { this.rim(c, m & ~f.left, X, Y, '#ff5a4a', 2); return; } if (!f.left) { this.rim(c, m, X, Y, '#8fe07a', 1); return; }
    const see = s.first || s.hand.see === 2 || (s.hand.see === 1 && h.still > .35); if (h.ot < .06) return; this.rim(c, m & ~f.left, X, Y, INK, 1); this.rim(c, m & ~f.left, X, Y, '#fff', 1, true); if (!see) return;
    for (const [i, j] of cells(f.left)) { c.fillStyle = 'rgba(226,87,76,.5)'; c.fillRect(X + i * Q, Y + j * Q, Q, Q); c.fillStyle = '#ff5a4a'; for (let q = 0; q < Q; q++) c.fillRect(X + i * Q + q, Y + j * Q + Q - 1 - q, 1, 1); }
    if (s.first || s.hand.see === 2) { const n = s.pieces.length - (p ? 1 : 0); if (n < 4) { const q = p ? p.q : 0, k = { src: turn(f.left, -q), q, a }, [u, v] = this.slot(n), y = this.frameAt(k, u, v); this.rim(c, f.left, rnd(y[0]), rnd(y[1]), '#ffd84a', 1, true); } }
  }
  tray(c) {
    const G = this.G, s = this.sim, ty = this.ty, h = this.hold; c.fillStyle = INK; c.fillRect(0, ty - 1, G.AW, G.AH); c.fillStyle = '#5b4a5e'; c.fillRect(0, ty, G.AW, G.AH); c.fillStyle = '#6d5a70'; c.fillRect(0, ty, G.AW, 2); const [a, b] = this.stack(), n = s.whole - (h && !h.tray && !h.p ? 1 : 0); c.fillStyle = '#493a4e'; c.fillRect(rnd(a) - 15, b - 18, 30, 34); for (let i = 0; i < Math.min(3, n); i++) this.piece(c, null, a - 12, b - 11 - i * 2, { a: i & 1 });
    s.pieces.forEach((p, i) => {
      if ((h && !h.tray && h.p === p) || this.fly.some(f => f.p === p)) return; let [x, y] = this.slot(i); const k = this.back.find(q => q.p === p); if (k) { const e = ease.out(clamp(k.t, 0, 1)); x = lerp(k.x, x, e); y = lerp(k.y, y, e); } const f = this.frameAt(p, x, y); this.piece(c, p, f[0], f[1], { ang: this.rm ? 0 : this.ang[p.id] || 0 });
      const on = h && h.tray && h.p === p; this.arrow(c, rnd(x) + 5, rnd(y) - 20, on ? '#ffd84a' : '#d9c4dc'); });      // little arrows: these turn
    for (const k of this.back) if (!k.p) { const e = ease.out(clamp(k.t, 0, 1)); this.piece(c, null, lerp(k.x, a, e) - T / 2, lerp(k.y, b, e) - T / 2); }
  }
  arrow(c, x, y, col) { for (const [g, k] of [[1, INK], [0, col]]) { c.fillStyle = k; TURN.forEach((r, j) => { for (let i = 0; i < 7; i++) if (r[i] === '#') c.fillRect(x + i - g, y + j - g, 1 + 2 * g, 1 + 2 * g); }); } }
  // how many are left is the whole joke, so it's the biggest thing on the tray, and it jumps when one goes
  count(c, n, x, y) { if (n !== this.cn) { this.cn = n; this.ct = this.t; } const k = this.rm ? 1 : 1 + Math.max(0, 1 - (this.t - this.ct) * 6) * .35; c.save(); c.translate(x, y + 6); c.scale(k, k); for (const [a, b] of [[-1.4, 0], [1.4, 0], [0, -1.4], [0, 1.4], [1, 1.6], [-1, 1.6]]) text(c, '' + n, a, b, { px: 17.8, align: 'center', color: INK }); text(c, '' + n, 0, 0, { px: 17.8, align: 'center', color: n > 1 ? '#ffe04a' : '#ff9a8a' }); c.restore(); text(c, 'left', x, y + 17, { px: 7, align: 'center', color: '#fff' }); }
  letters(c0) {
    const G = this.G, s = this.sim, h = this.hold, [a, b] = this.stack(), n = s.whole; this.count(c0, n, a, b);
    sideTalk(c0, this);
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, Math.max(l, G.AW - l)), p.y - (this.rm ? 0 : ease.out(k) * 6), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    const F = s.C.some(c => c.open && !c.gap), off = h && h.p && h.over && h.fit && s.pat && h.p.a !== h.over.a, cutting = h && h.over && h.fit && h.fit.left, hint = s.phase !== 'work' ? '' : h && h.tray ? 'Turn it, or lift it out.' : off ? (h.over.a ? 'That gap wants a dark one.' : 'That gap wants a light one.') : cutting ? (s.first || s.hand.see === 2 ? 'Red comes off and goes in the tray.' : 'Let go to cut it there.') : h && !h.p && F ? 'Slide over the bare spots.' : h ? '' : !s.laid ? 'Drag the tiles over the bare spots.' : this.idle > 3 ? (s.pieces.length ? 'Which gap is that shape?' : 'Cut one to fit a gap.') : '';
    this._low = hint ? 13 : 0; if (hint) { c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = G.top + 17; c0.fillStyle = 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' }); }
    hud(c0, this.F, info.title, s.over ? 3 : F ? 0 : s.phase === 'work' ? 1 : 2, 3);
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
