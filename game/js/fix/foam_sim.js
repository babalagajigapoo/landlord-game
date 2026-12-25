// Drafty Window, the game itself with no pictures. (Finch) a can of foam and a window that leaks in plain sight: spray it into the cracks before the next gust,
// and don't lay it on thick, because it keeps growing after you let go. The wind picks a side, you see it coming, and it works on whatever hangs by a crack that's still open.
// f: how much is in a bit of crack. 1 is just right, under FULL the wind still gets through, over FAT it bulges out
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
export const CELL = 4, FULL = .7, FAT = 1.65, REACH = 5.5, OVER = 28;
const LV = [{ start: 5, late: 3, things: 5, rate: 5.8, can: 1.36, gusts: 4, gap: 2.9, warn: 1.45, pull: .72 }, { start: 6, late: 2, things: 6, rate: 6.4, can: 1.32, gusts: 4, gap: 2.9, warn: 1.35, pull: .68 }, { start: 6, late: 2, things: 6, rate: 7, can: 1.26, gusts: 5, gap: 2.6, warn: 1.25, pull: .72 }];
export const NAMES = { hat: 'the hat', cal: 'the calendar', mail: 'the mail', draw: 'the drawing', scarf: 'the scarf', photo: 'the photo' };

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), q = this.q = LV[L], G = this.G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; this.t = 0; this.ev = []; this.over = false; this.going = false;
    const x0 = 31, x1 = G.AW - 31, y0 = G.top + 66, y1 = G.bottom - 74, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, l = 28; this.rect = [x0, y0, x1, y1];
    // the eight places it can leak: two to a side
    const S = [['left', x0, y0 + 9, 0, 1], ['left', x0, y1 - 9 - l, 0, 1], ['right', x1, y0 + 9, 0, 1], ['right', x1, y1 - 9 - l, 0, 1], ['top', x0 + 4, y0, 1, 0], ['top', x1 - 4 - l, y0, 1, 0], ['bottom', x0 + 4, y1, 1, 0], ['bottom', x1 - 4 - l, y1, 1, 0]];
    this.T = r.mix([['hat', 11, y0 + 14], ['cal', G.AW - 11, y0 + 14], ['draw', 11, my + 22], ['scarf', G.AW - 11, my + 20], ['mail', x0 - 5, y1 + 8], ['photo', x1 + 5, y1 + 8]]).slice(0, q.things).map(([id, x, y]) => ({ id, x, y, hold: 1, gone: 0 }));
    const a = [], b = []; for (const k of [0, 2, 4, 6]) { const h = r.int(0, 1); a.push(S[k + h]); b.push(S[k + 1 - h]); } const all = [...a, ...r.mix(b)].slice(0, q.start + q.late);
    this.K = all.map(([side, x, y, dx, dy], n) => { const c = []; for (let i = 0; i <= l / CELL; i++) { const j = i && i < l / CELL ? r.int(-1, 1) : 0; c.push({ x: x + dx * i * CELL + dy * j, y: y + dy * i * CELL + dx * j, f: 0, g: 0 }); } const m = [x + dx * l / 2, y + dy * l / 2], th = this.T.slice().sort((p, z) => Math.hypot(p.x - m[0], p.y - m[1]) - Math.hypot(z.x - m[0], z.y - m[1]))[0]; return { n, side, c, m, d: dx ? [0, side === 'top' ? -1 : 1] : [side === 'left' ? -1 : 1, 0], open: n < q.start, o: n < q.start ? 1 : 0, th }; });
    this.can = this.full = Math.round(all.length * (l / CELL + 1) * q.can); this.blobs = []; this.on = false; this.x = G.AW / 2; this.y = G.bottom - 70; this.ax = this.x; this.ay = this.y; this.near = 0; this.fly = false;
    this.ph = 'calm'; this.gt = 3.6; this.gi = 0; this.side = null; this.big = false; this.lost = 0; this.nextLate = q.start;
  }
  say(...e) { this.ev.push(e); }
  // the screen got shorter or taller: the bottom of the window goes with it, and everything on it moves along
  refit() { const [x0, y0, x1, o] = this.rect, n = this.G.bottom - 74; if (n === o) return; const f = y => y <= y0 ? y : y >= o ? y + n - o : y0 + (y - y0) * (n - y0) / (o - y0); this.rect = [x0, y0, x1, n]; for (const K of this.K) { K.m[1] = f(K.m[1]); for (const c of K.c) c.y = f(c.y); } for (const T of this.T) T.y = f(T.y); for (const b of this.blobs) b.y = f(b.y); this.y = f(this.y); this.ay = f(this.ay); }
  // the tip of the can goes where the thumb says, a bit above it. Nothing comes out till it gets there
  point(on, x, y) { if (this.over) on = false; if (on && !this.on) this.near = 0; this.on = on; if (on) { this.ax = x; this.ay = y; } else { this.fly = false; this.near = 0; } }
  leak(K) { return K.open ? K.c.reduce((a, c) => a + clamp(1 - c.f / FULL, 0, 1), 0) / K.c.length : 0; }
  shut(K) { return K.open && this.leak(K) < .13; }
  fat(K) { return K.c.filter(c => c.f > FAT).length > 1; }
  hits(K) { return this.big || K.side === this.side; }
  open1() { return this.K.filter(K => K.open && !this.shut(K)); }
  spray(dt) {
    const a = Math.min(this.can, this.q.rate * dt); this.can -= a; if (this.can <= 0) { this.can = 0; this.fly = false; this.say('empty'); return; } let W = 0; const N = []; for (const K of this.K) if (K.open) for (const c of K.c) { const d = Math.hypot(c.x - this.x, c.y - this.y); if (d < REACH) { const w = 1 - d / REACH; W += w; N.push([c, w, K]); } }
    if (!N.length) { const l = this.blobs[this.blobs.length - 1]; if (l && Math.hypot(l.x - this.x, l.y - this.y) < 5) l.f = Math.min(2.2, l.f + a); else this.blobs.push({ x: this.x, y: this.y, f: .3 + a, g: 0 }); return; }
    const back = this.ph === 'blow' && this.hits(N[0][2]); if (back) this.say('spit'); for (const [c, w] of N) c.f = Math.min(2.6, c.f + a * w / W * (back ? .35 : 1));
  }
  step(dt) {
    if (this.over) return; this.t += dt; const q = this.q; if (this.on) { const k = Math.min(1, dt * 20); this.x += (this.ax - this.x) * k; this.y += (this.ay - this.y) * k; if (!this.fly && Math.hypot(this.ax - this.x, this.ay - this.y) < 3 && (this.near += dt) > .1 && this.can > 0) { this.fly = true; if (!this.going) { this.going = true; this.say('go'); } } if (this.fly) this.spray(dt); }
    for (const K of this.K) { if (K.open && K.o < 1) K.o = Math.min(1, K.o + dt * 3); for (const c of K.c) c.g += (c.f - c.g) * Math.min(1, dt * 1.5); } for (const b of this.blobs) b.g += (b.f - b.g) * Math.min(1, dt * 1.5);
    if (!this.going) { if (this.t > 7) this.going = true; else return; }
    this.gt -= dt; const more = this.nextLate < this.K.length;
    if (this.ph === 'calm') {
      // old putty lets go in between the gusts. When there's nothing left to do, the big one doesn't keep you waiting
      if (more && this.gi > 0 && this.gt < q.gap * .7 && !this.popped) { this.popped = true; const K = this.K[this.nextLate++]; K.open = true; this.say('pop', K.n); if (this.gi >= q.gusts && this.nextLate < this.K.length) { const Z = this.K[this.nextLate++]; Z.open = true; this.say('pop', Z.n); } }
      if (!more && !this.open1().length && this.gt > 1.1) { this.gi = q.gusts; this.gt = 1.1; }
      if (this.gt <= 0) { this.big = this.gi >= q.gusts; if (!this.big) { const O = this.open1(), last = this.side, Z = O.filter(K => K.side !== last), P = Z.length ? Z : O.length ? O : this.K; this.side = this.r.pick(P).side; } this.ph = 'warn'; this.gt = q.warn + (this.big ? .6 : 0); this.say('warn', this.big ? 1 : 0); }
    } else if (this.ph === 'warn') { if (this.gt <= 0) { this.ph = 'blow'; this.gt = this.big ? 2.4 : 1.7; this.gi++; this.say('blow', this.big ? 1 : 0); } }
    else {
      for (const K of this.K) if (K.open && this.hits(K)) { const k = this.leak(K), T = K.th; if (k > .13 && T.hold > 0) { T.hold -= dt * k * q.pull * (this.big ? 1.25 : 1); if (T.hold <= 0) { T.hold = 0; T.gone = .001; T.d = K.d; this.lost++; this.say('lost', this.T.indexOf(T)); } } }
      if (this.gt <= 0) { if (this.big) { this.over = true; this.on = this.fly = false; const f = this.score().fix; this.say(f === 'fixed' ? 'good' : 'bad'); } else { this.ph = 'calm'; this.gt = q.gap; this.popped = false; this.say('calm'); } }
    }
  }
  score() {
    const n = this.K.length, shut = this.K.filter(K => this.shut(K)).length, thru = n - shut, fat = this.K.filter(K => this.fat(K)).length, mess = this.blobs.filter(b => b.f > .5).length; let q = 100 - this.lost * 14 - thru * 9 - fat * 5 - Math.min(5, Math.max(0, mess - 1)) * 3; if (shut < n / 2) q = Math.min(q, 6 + shut / n * 36); else q = Math.max(q, 26);
    const G = this.T.filter(T => T.gone).map(T => NAMES[T.id]), cap = s => s[0].toUpperCase() + s.slice(1), rows = [['Cracks sealed', shut + ' of ' + n], ['Blew away', G.length ? G.length > 2 ? G.length + ' things' : cap(G.join(' and ')) : 'Nothing'], ['Too much foam', fat ? fat + (fat > 1 ? ' cracks' : ' crack') : 'Nowhere']]; if (mess > 1) rows.push(['Foam on the wall', mess + ' blobs']); else rows.push(['Left in the can', Math.round(this.can / this.full * 100) + '%']);
    return done(q, this.level, 'The window', rows, this.lost + thru, { marks: { lost: this.lost > 0, leak: thru > 0, fat: fat > 0 || mess > 2, clean: !this.lost && !thru && !fat } });
  }
}
