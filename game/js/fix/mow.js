// Mow. Drag the mower. The grass always flies out its right side, so which way round you go past things is the whole job. (The game without pictures is mow_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, text, bubble, hud, spr, tile, part, person, box, pic, lasts } from './frame.js';
import { Lo } from './pix.js';
import { Sim, CELL, STICK, load as pics } from './mow_sim.js';
export { Sim } from './mow_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['mower_start', 'mower_loop', 'step_grass_1', 'step_grass_2', 'step_grass_3', 'flop', 'plop', 'plop2', 'clang', 'clunk', 'click', 'birds_loop', 'tap_wall_1', 'tap_wall_2', 'tap_wall_3'];

export const info = {
  id: 'mow', title: 'Mow', kind: 'easy', go: 'Start it up', done: 'You can see the ground', ghost: true,
  blurb: 'The grass flies out the right side. Always the right side.',
  steps: ['Drag the mower. It turns the way you go.', 'Go past clean things with the right side pointing away.'],
  withKit: ['with a borrowed mower', 'with your own mower', 'with the good mower'],
  next: ['The class and your own tools would get you an A.', 'The good tools and some practice would get you an S.', 'The advanced class would get you an S+.'],
  pause: 'The grass is still growing. Slowly.',
};
const rnd = Math.round, FLECK = ['#e6f5a0', '#b5e27a', '#8ccc58', '#6fa83e'], ART = { line: 'mow_line', car: 'mow_car', bike: 'mow_bike' }, ROUTE = [[9, 31], [53, 31], [53, 9], [71, 9], [71, 91], [26, 91], [26, 48], [54, 48], [54, 74], [41, 74], [41, 60]];
const whiteOf = n => { const c = pic('mow', n, 1); if (!c) return null; const x = c.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, 60, 60); return c; };

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.pops = []; this.hold = null; this.outro = 2.6; this.words = F.o.words || {}; this.dez = F.o.who === 'dez'; this.look = F.o.sprite || (this.dez ? 'bailey_dez' : F.o.who || 'dot'); this.f = F.left ? -1 : 1;
    this.says = null; this.said = {}; this.shake = 0; this.fl = []; this.specks = new Set(); this.tone = new Uint8Array(sim.g.length); this.rust = 0; this.pat = 0; this.wp = 0; this.sweep = []; this.lit = {}; for (const k in ART) this.lit[k] = whiteOf(ART[k] + '_clean'); this.birds = [0, 1, 2, 3].map(i => ({ d: .5 + i * .28, x: 0, y: 0, p: this.r() * 6 })); this.lawn = null; this.layout(); this.drain();
  }
  layout() { const G = this.G, s = this.sim, room = G.bottom - 48 - s.H; this.x0 = rnd((G.AW - s.W) / 2); this.y0 = rnd(G.top + 48 + Math.max(0, s.first ? room * .38 : (room - 18) * .45)); this.wall = this.y0 - 5; this.win = { x: this.f > 0 ? 8 : G.AW - 32, y: this.wall - 24, w: 24, h: 20 }; this.tag = { w: 50, h: 13, x: rnd(G.AW / 2 - 25), y: rnd(Math.min(G.bottom - 16, this.y0 + s.H + 4)) }; }
  pop(s, x, y, c = '#fff', d = 1.4) { this.pops = [{ s, x, y, c, d, t: 0 }]; }      // only ever one at a time: the newest wins
  talk(s) { if (s) this.says = { s, t: 0 }; return !!s; }
  can() { const s = this.sim; return s.phase === 'work' && !s.first && s.done() > .7; }
  on(x, y, m) { const T = this.tag; return x > T.x - m && x < T.x + T.w + m && y > T.y - m && y < T.y + T.h + m; }
  // ---------------------------------------------------------------- the thumb. It doesn't have to be on the mower: wherever it goes down, the mower goes the way it goes, so you can see what you're doing
  down(x, y) { this.idle = 0; const s = this.sim; if (s.over || s.phase !== 'work') return; if (this.can() && this.on(x, y, 3)) { this.hold = { tag: 1 }; Snd.play('click', { vol: .4 }); return; } if (y < this.wall || !s.grab()) return; this.hold = { x, y }; buzz(6); }
  move(x, y) { this.idle = 0; const h = this.hold; if (!h || h.tag) return; this.sim.drag(x - h.x, y - h.y); h.x = x; h.y = y; }
  up(x, y, lost) { const h = this.hold; this.hold = null; if (!h) return; if (h.tag) { if (!lost && this.on(x, y, 6)) { this.sim.finish(); this.drain(); } } else this.sim.drop(); }
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; for (const [k, a, b, quiet] of E) {
      if (k === 'cut') { this.paint(a, b); continue; } const x = this.x0 + a, y = this.y0 + b, mx = this.x0 + s.x, my = this.y0 + s.y - 18;
      if (k === 'green') { const o = s.O[a]; Snd.play('flop', { vol: .8 }); buzz([30, 25, 30]); this.shake = .12; this.pop({ line: 'The wash is green', car: 'The car is green', bike: 'The bike is green' }[o.k], this.x0 + o.x + o.w / 2, this.y0 + o.y + o.h / 2, '#d8ff9a', 1.8); const w = { line: 'laundry', car: 'car' }[o.k]; if (w) this.talk(this.words[w] && this.words[w]()); }
      else if (k === 'warn') this.pop("That's the part you've cut", mx, my, '#ffe9a0', 1.8); else if (k === 'clump') { this.gather(a, b, 24); Snd.play('plop', { vol: .5 }); if (!this.said.clump) { this.said.clump = 1; this.pop('A clump. Go over it', x, y - 6, '#ffe9a0', 1.8); } } else if (k === 'swept') { Snd.play('plop2', { vol: .5 }); buzz(10); this.sweep.push({ x: a, y: b, t: 0 }); }
      else if (k === 'clank') { Snd.play('clang', { vol: .8 }); buzz([40, 20, 40]); this.shake = .18; this.pop('Clank', mx, my, '#fff', 1.4); const o = s.lostOne; tile(this.lawn.getContext('2d'), 'mow', 'mow_short_b', o.x, o.y, o.w, o.h); this.talk(this.words.second && this.words.second()); }
      else if (k === 'end') { this.hold = null; this.gather(0, 0, 999); this.says = null; Snd.play('clunk', { vol: .5 }); const m = s.score().marks, ok = !m.green && !m.clumps && !m.missed; this.pop(ok ? 'Look at that' : m.green && !m.missed ? 'It all got mowed' : 'Good enough', this.G.AW / 2, this.y0 + s.H / 2, ok ? '#ffe04a' : '#ffe9a0', 2.4); if (ok) {} this.place(); }
      else if (k === 'over') { const m = s.score().marks, bad = m.green || m.clumps || m.missed; this.talk(bad ? this.words.bad && this.words.bad({ clumps: m.clumps > 0, missed: m.missed > 0, green: m.green > 0, notgreen: !m.green }) : this.words.good && this.words.good()); this.end = 1; }
    }
  }
  // where they stand when they come out to look, clear of everything
  place() { const s = this.sim, ok = (x, y) => s.free(x, y) && s.free(x, y - 12) && Math.hypot(x - s.x, y - s.y) > 22, L = []; for (let y = 30; y < s.H - 20; y += 8) for (let x = 14; x < s.W - 12; x += 8) if (ok(x, y)) L.push([x, y]); const d = p => Math.hypot(p[0] - s.W / 2, p[1] - 36); L.sort((a, b) => d(a) - d(b)); this.out = L[0] || [s.W / 2, 30]; const far = L.filter(p => Math.hypot(p[0] - this.out[0], p[1] - this.out[1]) > 26); this.bear = far.length ? far[0] : null; for (const b of this.birds) [b.x, b.y] = far.length ? this.r.pick(far) : [20, 40]; }
  // the lawn is one picture, and cutting paints on it. Which way you were going makes the stripe
  paint(L, a) {
    const s = this.sim; if (!this.lawn) { this.lawn = document.createElement('canvas'); this.lawn.width = s.W; this.lawn.height = s.H; const c = this.lawn.getContext('2d'); if (!tile(c, 'mow', 'mow_long', 0, 0, s.W, s.H)) { c.fillStyle = '#4f9a3c'; c.fillRect(0, 0, s.W, s.H); } for (const o of s.O) tile(c, 'mow', 'mow_short_b', o.x, o.y, o.w, o.h); }
    const c = this.lawn.getContext('2d'), dx = Math.cos(a), dy = Math.sin(a), n = (Math.abs(dy) > Math.abs(dx) ? dy < 0 : dx > 0) ? 'mow_short_a' : 'mow_short_b'; for (const k of L) { const x = k % s.cols * CELL, y = Math.floor(k / s.cols) * CELL; if (!part(c, 'mow', n, x % 26, y % 26, CELL, CELL, x, y)) { c.fillStyle = n === 'mow_short_a' ? '#b3e27c' : '#95cf62'; c.fillRect(x, y, CELL, CELL); } this.specks.delete(k); this.tone[k] = n === 'mow_short_a' ? 1 : 0; }
  }
  step(dt) {
    const s = this.sim, w = s.phase === 'work'; this.t += dt; this.idle += dt; s.step(dt); this.drain(); if (this.shake > 0) this.shake -= dt; if (!this.said.on) { this.said.on = 1; Snd.play('mower_start', { vol: .5 }); } if (!this.said.watch && s.t > 4) { this.said.watch = 1; this.talk(this.words.watch && this.words.watch()); }
    // the engine runs till it's done. Cutting has its own sound, and so has grass on something clean
    Snd.loop('mower_loop', w ? clamp((s.t - .9) * .6, 0, 1) * (s.v > 8 ? .5 : .3) : 0); Snd.loop('birds_loop', w ? .03 : .45); const A = s.A || { d: 20 }, go = s.spray > 0 && w; if (go && (this.rust -= dt) <= 0) { this.rust = .15; Snd.play('step_grass_' + this.r.int(1, 3), { vol: .32 }); }
    const hit = go && A.b && A.b.clean ? A.b : null; if (hit && (this.pat -= dt) <= 0) { this.pat = .1; Snd.play('tap_wall', { vol: .4 }); buzz(5); }
    const [rx, ry] = s.right(); if (go) for (let i = this.rm ? 0 : 3; i-- > 0;) { const u = this.r.span(-.24, .24), v = this.r.span(80, 130); this.fl.push({ x: s.x + rx * 9, y: s.y + ry * 9, vx: (rx - ry * u) * v, vy: (ry + rx * u) * v, t: 0, d: Math.max(.03, (A.d - 9) / v * this.r.span(.55, 1)), c: this.r.pick(FLECK) }); }
    for (const f of this.fl) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.t >= f.d) this.land(f); } this.fl = this.fl.filter(f => f.t < f.d); if (this.specks.size && s.v > 5) this.clean();
    for (const p of this.sweep) p.t += dt; this.sweep = this.sweep.filter(p => p.t < .3); if (this.says && (this.says.t += dt) > (this.end ? 9 : lasts(this.says.s))) this.says = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); if (s.first) while (this.wp < ROUTE.length && Math.hypot(ROUTE[this.wp][0] - s.x, ROUTE[this.wp][1] - s.y) < 6) this.wp++;
    if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
  }
  // cut grass stays where it lands, on the part that's done, till you go over it
  land(f) { const s = this.sim, x = Math.floor(f.x), y = Math.floor(f.y); if (s.at(x, y) !== 1 || this.r() < .45) return; const k = Math.floor(y / CELL) * s.cols + Math.floor(x / CELL); if (this.specks.has(k)) return; this.specks.add(k); const c = this.lawn.getContext('2d'); c.fillStyle = '#4f8a34'; c.fillRect(x, y, 2, 1); c.fillStyle = '#e6f5a0'; c.fillRect(x, y - 1, 1, 1); }
  clean() { this.gather(this.sim.x, this.sim.y, 8); }
  gather(x, y, d) { const s = this.sim, up = [], dn = []; for (const k of this.specks) if (Math.hypot(k % s.cols * CELL + 1 - x, Math.floor(k / s.cols) * CELL + 1 - y) < d) (this.tone[k] ? up : dn).push(k); if (d < 9) { up.push(...dn); dn.length = 0; if (up.length) this.paint(up, s.a); return; } if (up.length) this.paint(up, -1.57); if (dn.length) this.paint(dn, 1.57); }
  // ---------------------------------------------------------------- the hand that shows how. The first time it mows the whole little yard, after that it only shows how to start
  show() {
    const s = this.sim; if (s.phase !== 'work' || this.hold) return null; let q = s.first && ROUTE[this.wp]; if (!q) { let d = 1e9; for (const c of s.C) { const e = Math.hypot(c.x - s.x, c.y - s.y); if (e < d) { d = e; q = [c.x, c.y]; } } if (!q) for (let k = 0; k < s.g.length; k++) if (s.g[k] === 0) { const x = k % s.cols * CELL + 1, y = Math.floor(k / s.cols) * CELL + 1, e = Math.hypot(x - s.x, y - s.y); if (e < d) { d = e; q = [x, y]; } } if (!q) return null; if (!s.first) { const e = Math.max(1, d); q = [s.x + (q[0] - s.x) / e * 18, s.y + (q[1] - s.y) / e * 18]; } }
    const a = [this.x0 + s.x, this.y0 + s.y]; return { step: 'drive', id: 'drive' + (s.first ? this.wp : ''), path: [a, [this.x0 + q[0], this.y0 + q[1]]], exact: true, sp: 50 };
  }
  // ---------------------------------------------------------------- pictures
  draw(c0) {
    const G = this.G, s = this.sim, W = Math.ceil(G.AW), H = Math.ceil(G.AH), c = this.lo.start(W, H), sh = this.shake > 0 && !this.rm ? rnd(Math.sin(this.t * 80) * this.shake * 12) : 0, X = this.x0, Y = this.y0; c.save(); c.translate(sh, 0);
    c.fillStyle = '#d6c6a2'; c.fillRect(0, 0, W, H); c.fillStyle = '#c7b58e'; for (let i = 0; i < 70; i++) c.fillRect((i * 41) % W, this.wall + (i * 29) % Math.max(1, H - this.wall), 2, 1); this.house(c, W); c.fillStyle = INK; c.fillRect(X - 3, Y - 3, s.W + 6, s.H + 6); c.fillStyle = '#a87848'; c.fillRect(X - 2, Y - 2, s.W + 4, s.H + 4); if (this.lawn) c.drawImage(this.lawn, X, Y); this.glint(c);
    for (const o of s.O) this.thing(c, o); const L = s.lostOne; if (L && !L.hid) spr(c, 'mow', 'mow_second', X + L.x - 2, Y + L.y - 3); else if (L && s.phase === 'work') this.tuft(c, L);
    for (const q of s.C) { spr(c, 'mow', 'mow_clump', X + rnd(q.x) - 5, Y + rnd(q.y) - 4); if (s.done() > .85 && (this.rm || Math.sin(this.t * 6) > 0)) { c.fillStyle = '#fff'; c.fillRect(X + rnd(q.x) - 6, Y + rnd(q.y) - 5, 12, 1); c.fillRect(X + rnd(q.x) - 6, Y + rnd(q.y) + 4, 12, 1); } } this.last(c); for (const p of this.sweep) { c.fillStyle = '#e6f5a0'; for (let i = 0; i < 6; i++) c.fillRect(X + rnd(p.x + Math.cos(i) * p.t * 40), Y + rnd(p.y + Math.sin(i) * p.t * 40), 2, 1); }
    this.mower(c); if (s.phase === 'end' || s.over) this.after(c); c.restore(); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.speak(c0); hud(c0, this.F, info.title, s.phase === 'work' ? Math.floor(s.done() * 5) : 5, 5);
  }
  house(c, W) { const t = this.G.top + 17, w = this.win, b = this.wall; c.fillStyle = '#efe3c8'; c.fillRect(0, t, W, b - t); c.fillStyle = '#d9c9a6'; for (let y = t + 4; y < b; y += 6) c.fillRect(0, y, W, 1); c.fillStyle = '#8f7a5c'; c.fillRect(0, b - 3, W, 3); c.fillStyle = INK; c.fillRect(0, b, W, 1); box(c, w.x - 2, w.y - 2, w.w + 4, w.h + 4, '#fff'); box(c, w.x, w.y, w.w, w.h, '#6f86ad'); if (!this.out) { c.save(); c.beginPath(); c.rect(w.x + 1, w.y + 1, w.w - 2, w.h - 2); c.clip(); const S = this.says; person(c, this.look, S && S.t < 1.6 ? 'talk' : 'idle', this.t, w.x + w.w / 2, w.y + w.h + 5); c.restore(); } }
  // clean things get a white edge as soon as the chute points at them, and bits stick the longer it goes on
  thing(c, o) {
    const x = this.x0 + o.x, y = this.y0 + o.y; if (o.k === 'bed') { spr(c, 'mow', 'mow_bed', x, y); return; } const im = this.lit[o.k], k = clamp(o.hot / STICK[o.k], 0, 1); if (o.near && !o.green && im && (this.rm || k < .1 || Math.sin(this.t * (14 + k * 26)) > -.4)) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) c.drawImage(im, x + a, y + b); spr(c, 'mow', ART[o.k] + (o.green ? '_green' : '_clean'), x, y); if (k > 0 && !o.green) for (let i = 0; i < k * 14; i++) { c.fillStyle = FLECK[i % 4]; c.fillRect(x + 3 + (i * 17) % (o.w - 6), y + 4 + (i * 11) % (o.h - 7), 2, 1); }
  }
  // something's in the long grass there: it stands up a bit higher
  tuft(c, L) { const x = this.x0 + L.x + 6, y = this.y0 + L.y + 9; c.fillStyle = '#2f6a2a'; for (let i = 0; i < 5; i++) c.fillRect(x + i * 2, y - (i % 3), 1, 4); c.fillStyle = '#9fd66a'; for (let i = 0; i < 4; i++) c.fillRect(x + 1 + i * 2, y - 2 + (i % 2), 1, 2); }
  // the last of the long grass gets a dashed box, so nobody has to hunt for it
  last(c) { const s = this.sim; if (s.phase !== 'work' || s.done() < .93 || !s.left) return; let k = this.lk; if (k == null || s.g[k] !== 0) k = this.lk = s.g.indexOf(0); if (k < 0) return; const x = this.x0 + k % s.cols * CELL, y = this.y0 + Math.floor(k / s.cols) * CELL; c.fillStyle = `rgba(255,232,140,${this.rm ? .9 : (.6 + .4 * Math.sin(this.t * 6)).toFixed(2)})`; for (let i = 0; i < 18; i += 5) { c.fillRect(x - 8 + i, y - 7, 3, 1); c.fillRect(x - 8 + i, y + 10, 3, 1); c.fillRect(x - 8, y - 7 + i, 1, 3); c.fillRect(x + 9, y - 7 + i, 1, 3); } }
  mower(c) {
    const s = this.sim, X = this.x0, Y = this.y0, w = s.phase === 'work', [rx, ry] = s.right(), A = s.A || { d: 10 }, i = ((Math.round((s.a + Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8, j = w && !this.rm ? Math.floor(this.t * 22) % 2 : 0; if (w) { const on = A.b && A.b.clean && !A.b.green; for (let d = 13; d < A.d; d += 4) { const o = this.rm ? 0 : (this.t * 14) % 4, e = d + o; if (e > A.d) break; const x = X + rnd(s.x + rx * e), y = Y + rnd(s.y + ry * e); c.fillStyle = 'rgba(40,30,50,.45)'; c.fillRect(x, y + 1, 2, 1); c.fillStyle = on ? '#fff' : 'rgba(255,246,190,.9)'; c.fillRect(x, y, 2, 1); } }
    for (const f of this.fl) { c.fillStyle = f.c; c.fillRect(X + rnd(f.x), Y + rnd(f.y), 2, 1); } if (this.rm && s.spray > 0) for (let q = 0; q < 9; q++) { const d = 11 + q * (A.d - 11) / 9, u = ((q * 7) % 9 - 4) * d / 34; c.fillStyle = FLECK[q % 4]; c.fillRect(X + rnd(s.x + rx * d - ry * u), Y + rnd(s.y + ry * d + rx * u), 2, 1); }
    spr(c, 'mow', 'mow_mower_' + i, X + rnd(s.x) - 12, Y + rnd(s.y) - 14 - j);
  }
  // it's quiet. The light goes over the stripes, the birds come down, and somebody walks out to look
  glint(c) { const s = this.sim; if (s.phase === 'work' || this.rm || s.over) return; const k = s.et / 1.5; if (k > 1.3) return; const X = this.x0, Y = this.y0; c.save(); c.beginPath(); c.rect(X, Y, s.W, s.H); c.clip(); c.fillStyle = 'rgba(255,255,220,.3)'; for (let y = 0; y < s.H; y += 2) { const x = k * (s.W + s.H * .5 + 40) - 30 - y * .5; c.fillRect(X + rnd(x), Y + y, 18, 2); c.fillRect(X + rnd(x) + 23, Y + y, 4, 2); } c.restore(); }
  after(c) {
    const s = this.sim, t = s.over ? 9 : s.et, X = this.x0, Y = this.y0, k = clamp((t - .3) / 1.3, 0, 1), at = [lerp(this.win.x + 12, X + this.out[0], k), lerp(this.wall + 10, Y + this.out[1], k)], S = this.says; for (const b of this.birds) { const u = this.rm ? 1 : clamp((t - b.d) / .7, 0, 1); if (!u) continue; const x = rnd(X + b.x + (1 - u) * 40), y = rnd(Y + b.y - (1 - ease.out(u)) * 60), h = u < 1 ? Math.floor(this.t * 16) % 2 : !this.rm && Math.sin(this.t * 3 + b.p) > .8 ? 1 : 0; const S = (px, py, w, q, col) => { c.fillStyle = col; c.fillRect(x + px, y + py, w, q); }, e = u < 1 ? 0 : h * 2; S(1, 6, 1, 2, INK); S(4, 6, 1, 2, INK); S(0, 1, 8, 5, INK); S(-3, -2 + e, 6, 5, INK); S(1, 2, 6, 3, '#7a5236'); S(2, 4, 4, 1, '#d98a5a'); S(7, 1, 3, 2, INK); S(-2, -1 + e, 4, 3, '#8f6444'); S(-1, e, 1, 1, '#fff'); S(-5, e, 2, 1, '#f0b040'); if (u < 1) { S(2, h ? -4 : 3, 5, 5, INK); S(3, h ? -3 : 4, 3, 3, '#a87a56'); } }
    if (this.dez && this.bear) { const b = clamp((t - .8) / 1.3, 0, 1); if (b) spr(c, 'pets', b < 1 ? (this.bear[0] < this.out[0] ? 'bear_walk_left_' : 'bear_walk_right_') + Math.floor(this.t * 8) % 4 : 'bear_sit_' + Math.floor(this.t * 1.5) % 2, Math.round(lerp(X + this.out[0], X + this.bear[0], b)) - 16, Math.round(lerp(this.wall + 14, Y + this.bear[1], b)) - 23); } if (t > .3) person(c, this.look, k < 1 ? 'walk' : S && S.t < 1.6 ? 'talk' : 'idle', this.t, at[0], at[1]); this.px = at;
  }
  speak(c0) {
    const G = this.G, s = this.sim, S = this.says, w = this.win, T = this.tag; if (S && this.out && this.px) { const [x, y] = this.px, up = y - 40 > this.y0 + 10; if (up) bubble(c0, S.s, x, y - 25, 104, { tx: x, ty: y - 20, top: G.top + 18, max: G.AW }); else bubble(c0, S.s, x, y + 16, 104, { up: 1, tx: x, ty: y + 2, max: G.AW }); } else if (S) { const x = this.f > 0 ? w.x + w.w + 47 : w.x - 47; bubble(c0, S.s, x, this.wall - 5, 84, { tx: this.f > 0 ? w.x + w.w - 2 : w.x + 2, ty: w.y + 9, top: G.top + 18, max: G.AW }); }
    if (this.can()) { box(c0, T.x, T.y, T.w, T.h, this.hold && this.hold.tag ? '#3e9a4c' : '#4fb35f'); text(c0, "That'll do", G.AW / 2, T.y + 9, { align: 'center', color: '#fff' }); }
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, G.AW - l), Math.max(this.y0 + 8, p.y) - (this.rm ? 0 : ease.out(k) * 5), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    if (s.phase !== 'work' || this.idle < 8 || this.pops.length || S) return; const hint = s.C.length && s.done() > .95 ? 'Go over the clumps.' : 'Drag the mower.'; c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = this.y0 + 4; c0.fillStyle = 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' });
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
