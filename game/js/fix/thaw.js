// thaw: one file (Kip, thirteen repairs): Sawyer's thaw_sim.js (the rules) then thaw.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly, line } from './pix.js';
// Nice and Slow, the game itself with no pictures: a frozen pipe and a hair dryer. Keep it moving. A spot that gets hot next to a spot that's still ice cracks the pipe a little.
// (Finch) harder, and it's still about going slow: frost creeps back onto a cold bit from the ice beside it, so you work along instead of hopping about,
// and there's a hole in the wall (one, two, three of them) that puffs cold air at the pipe now and then. You see it coming, and you go hold that bit warm.
export const N = 24;
const LV = [{ ice: 1, heat: 1.5, r: 2.7, cool: .2, crack: .74, bends: 1, par: 31, drafts: 1, calm: [4.5, 7], creep: .022 }, { ice: .95, heat: 1.65, r: 3.1, cool: .2, crack: .82, bends: 2, par: 40, drafts: 2, calm: [7, 11], creep: .012 }, { ice: .85, heat: 1.9, r: 3.2, cool: .2, crack: .97, bends: 3, par: 48, drafts: 3, calm: [10, 15], creep: .01 }];
export const PUFF = 1.1, BLOW = 2.2;      // a puff: this long you see it coming, this long it blows

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.first = !!o.first; const q = this.q = LV[L], G = o.G || { AW: 130, AH: 281, top: 0, bottom: 281 }; this.G = G; this.t = 0; this.ev = []; this.over = false; this.cracks = []; this.hot = 0; this.flow = 0; this.on = false; this.hx = G.AW / 2; this.hy = G.bottom - 60;
    // the pipe: across and back, down the wall. P is N spots along it
    const x0 = 24, x1 = G.AW - 24, y0 = G.top + 37 + 34, y1 = G.bottom - 92, k = q.bends, way = []; let left = r() < .5; for (let i = 0; i <= k; i++) { const y = y0 + (y1 - y0) * (k ? i / k : .5); way.push([left ? x0 : x1, y], [left ? x1 : x0, y]); left = !left; } this.way = way; let len = 0; const seg = way.slice(1).map((p, i) => { const l = Math.hypot(p[0] - way[i][0], p[1] - way[i][1]); len += l; return l; }); this.P = Array.from({ length: N }, (_, i) => { let d = (i + .5) / N * len, j = 0; while (j < seg.length - 1 && d > seg[j]) d -= seg[j++]; const f = d / seg[j]; return [way[j][0] + (way[j + 1][0] - way[j][0]) * f, way[j][1] + (way[j + 1][1] - way[j][1]) * f]; });
    // how much ice in each spot, and how warm it is
    const a = r() * 6, b = r.span(.5, .9); this.I0 = this.P.map((_, i) => q.ice * (.75 + .35 * Math.sin(i * b + a))); this.I = this.I0.slice(); this.T = this.P.map(() => 0); this.C = this.P.map(() => 0);
    // the holes in the wall, spread along the pipe, never on a bend. t < 0: quiet. Then it runs up to PUFF + BLOW
    const flat = this.P.map((p, i) => i).filter(i => i > 1 && i < N - 2 && Math.abs(this.P[i - 2][1] - this.P[i + 2][1]) < 1 && this.P[i][0] > 30 && this.P[i][0] < G.AW - 30), used = []; for (let n = 0; n < q.drafts; n++) { const Z = flat.filter(i => used.every(u => Math.abs(u - i) > 5)), lo = N * n / q.drafts, hi = N * (n + 1) / q.drafts, z = Z.filter(i => i >= lo && i < hi); used.push(r.pick(z.length ? z : Z)); } this.D = used.map((i, n) => ({ i, t: -r.span(3, 5) - n * 3 })); this.back = 0;
  }
  say(...e) { this.ev.push(e); }
  // the screen got shorter or taller: the pipe squeezes up or lets out, so the dryer still reaches all of it
  refit() { const Y = this.way.map(p => p[1]), a = Math.min(...Y), o = Math.max(...Y), n = this.G.bottom - 92; if (n === o || o === a) return; const f = y => a + (y - a) * (n - a) / (o - a); for (const p of this.way) p[1] = f(p[1]); for (const p of this.P) p[1] = f(p[1]); }
  point(on, x, y) { if (this.over) on = false; if (on !== this.on) this.say(on ? 'on' : 'off'); this.on = on; if (on) { this.hx = x; this.hy = y; } }
  // how badly spot i is being pulled at: how much hotter than the coldest spot beside it
  strain(i) { const T = this.T; return T[i] - Math.min(i ? T[i - 1] : T[i], i < N - 1 ? T[i + 1] : T[i]) * .55; }
  frost(i, a, top) { const was = this.I[i], m = this.q.ice * top; if (was >= m) return; this.I[i] = Math.min(m, was + a); if (was <= 0) { this.back++; this.say('frost', i); } }
  melted() { return this.I.filter(v => v <= 0).length / N; }
  step(dt) {
    if (this.over) return; this.t += dt; const q = this.q, T = this.T, R = q.r * 5; if (this.on) for (let i = 0; i < N; i++) { const d = Math.hypot(this.P[i][0] - this.hx, this.P[i][1] - this.hy); if (d < R * 1.6) T[i] += q.heat * Math.exp(-((d / R) ** 2) * 1.3) * dt; }
    const O = T.slice(); for (let i = 0; i < N; i++) { T[i] += ((i ? O[i - 1] : O[i]) + (i < N - 1 ? O[i + 1] : O[i]) - 2 * O[i]) * .5 * dt; T[i] = Math.max(0, T[i] - q.cool * dt * (.4 + T[i])); if (this.I[i] > 0 && T[i] > .12) { const m = Math.min(T[i], .75) * .62 * dt; this.I[i] -= m; if (this.I[i] <= 0) { this.I[i] = 0; this.say('melt', i); } } }
    // the holes: cold on the four or five spots under one. Heat on it wins, if you're there
    for (const D of this.D) { const was = D.t; D.t += dt; if (was < 0 && D.t >= 0) this.say('puff', D.i); if (was < PUFF && D.t >= PUFF) this.say('blow', D.i); if (D.t > PUFF + BLOW) D.t = -this.r.span(...q.calm); if (D.t > PUFF) for (let i = Math.max(0, D.i - 2); i <= Math.min(N - 1, D.i + 2); i++) { if (Math.hypot(this.P[i][0] - this.P[D.i][0], this.P[i][1] - this.P[D.i][1]) > 18) continue; T[i] = Math.max(0, T[i] - dt * (.25 + T[i] * .7)); if (T[i] < .12) this.frost(i, .22 * dt, .5); } }
    // and it creeps back from the ice next door, onto anything you let go cold
    for (let i = 0; i < N; i++) if (T[i] < .1 && this.I[i] < q.ice * .4 && ((i && this.I[i - 1] > .3) || (i < N - 1 && this.I[i + 1] > .3))) this.frost(i, q.creep * dt, .4);
    let worst = 0; for (let i = 0; i < N; i++) { this.C[i] -= dt; const s = this.strain(i) / q.crack; if (s > worst) { worst = s; this.at = i; } if (s > 1 && this.C[i] <= 0) { for (let j = Math.max(0, i - 4); j <= Math.min(N - 1, i + 4); j++) { this.C[j] = 2.2; T[j] *= .55; } this.cracks.push(i); this.say('crack', i, this.cracks.length); } } this.worst = worst; if (worst > .72 && !this.warn) { this.warn = 1; this.say('hot'); } if (worst < .5) this.warn = 0;
    const m = this.melted(); if (m >= .5 && !this.half) { this.half = 1; this.say('half'); } if (this.cracks.length >= 5) { this.over = true; this.say('bad'); } else if (m >= 1) { this.over = true; this.say('good'); } else if (this.t > q.par * 2 + 15) { this.over = true; this.say('bad'); }
  }
  score() { const m = this.melted(), all = m >= 1, n = this.cracks.length, slow = Math.max(0, this.t - this.q.par); let q = all ? Math.max(28, 100 - n * (this.level > 1 ? 22 : 16) - slow * 2.1) : Math.min(24, m * 24); return done(q, this.level, 'The pipe', [['How much is thawed', Math.round(m * 100) + '%'], ['Little cracks', n ? '' + n : 'None'], ['How long it took', Math.round(this.t) + ' seconds']], n, { marks: { cracks: all && n > 0, slow: all && slow > 5, clean: all && !n, burst: n >= 5 } }); }
}
// Nice and Slow. A hair dryer, a frozen pipe, no hurry. (The game without pictures is thaw_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['dryer_loop', 'drip', 'drip2', 'drip3', 'tapwater', 'switch', 'switch2', 'gurgle', 'tap', 'wind_loop', 'ice_break_1', 'ice_break_2', 'ice_break_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'thaw', title: 'Nice and Slow', kind: 'day', go: 'Plug it in', done: 'The water is back', undone: 'Still frozen', ghost: true, best: BEST,
  blurb: "The pipe's frozen. You have a hair dryer and all day.",
  steps: ['Hold and move the dryer along the pipe. White ice melts.', 'Keep moving. Red means too hot in one spot, and that cracks it.', 'Cold air puffs in through the wall. Keep that bit warm or it freezes back.'],
  pause: 'The dryer is off.',
};
const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); const G = this.G; this.top = G.top + 17 + STRIP; this.pt = {}; this.px = G.AW / 2; this.py = G.bottom - 58; this.nx = this.px; this.ny = this.py - 40; this.drops = 0; }
  // the dryer sits below the thumb's spot, and blows up at the pipe over it, so you can always see what you're heating
  aim(x, y) { return [clamp(x, 18, this.G.AW - 18), clamp(y - 34, this.top + 26, this.G.bottom - 80)]; }
  layout() { this.sim.refit(); if (!this.hold) { this.py = this.G.bottom - 58; this.ny = this.py - 40; } }
  // where a hole in the wall goes: over its bit of pipe, or squeezed in halfway when the next run up is close. [x, y, how tall]
  hole(D) { const [x, y] = this.sim.P[D.i], up = Math.max(-99, ...this.sim.way.map(p => p[1]).filter(q => q < y - 3)), g = y - up; return g < 32 ? [x, y - g / 2, clamp((g - 13) / 13, .4, 1)] : [x, y - 17, 1]; }
  begin() { this.tell('start'); }
  down(x, y) { const s = this.sim; if (s.over || y < this.top) return; this.hold = { x, y }; [this.nx, this.ny] = this.aim(x, y); s.point(true, this.nx, this.ny); this.drain(); }
  move(x, y) { if (!this.hold) return; [this.nx, this.ny] = this.aim(x, y); this.sim.point(true, this.nx, this.ny); }
  up() { if (!this.hold) return; this.hold = null; this.sim.point(false); this.drain(); }
  hear([k, a, b]) {
    const s = this.sim, m = this.G.AW / 2, P = a != null && s.P[a]; if (k === 'on') Snd.play('switch', { vol: .4 }); else if (k === 'off') Snd.play('switch2', { vol: .3 });
    else if (k === 'melt') { Snd.play(this.r.pick(['drip', 'drip2', 'drip3']), { vol: .5 }); buzz(6); this.bits.burst(3, P[0], P[1] + 5, () => ({ vx: this.r.span(-8, 8), vy: 5, g: 120, w: 1, h: 2, c: '#8ad8ff', life: .6 })); }
    else if (k === 'hot') { buzz([12, 20, 12]); const p = s.P[s.at]; this.pop('Too hot! Move!', clamp(p[0], 36, this.G.AW - 36), p[1] - 14, '#ffb0a0', .9); }
    else if (k === 'crack') { Snd.play('ice_break', { vol: .8 }); buzz([40, 20, 30]); this.jolt && this.jolt(3); this.pop('Crack!', clamp(P[0], 24, this.G.AW - 24), P[1] - 14, '#ffb0a0', 1.1); if (b < 5) this.tell('crack'); }
    else if (k === 'puff') { buzz(10); }
    else if (k === 'frost') { if (!this.fz || this.t - this.fz > 5) { this.fz = this.t; this.pop('Freezing back!', clamp(P[0], 40, this.G.AW - 40), P[1] - 14, '#c8ecff', 1); } }
    else if (k === 'half') { Snd.play('gurgle', { vol: .4 }); this.tell('half'); }
    else if (k === 'good' || k === 'bad') { this.hold = null; this.outro = 2.8; this.endT = this.t; const ok = k === 'good'; Snd.play(ok ? 'tapwater' : 'gurgle', { vol: .7 }); if (ok) { buzz([20, 40, 60]); } this.pop(ok ? 'Water!' : s.cracks.length > 4 ? "Better stop. It won't take more." : 'Still frozen.', m, this.top + 16, ok ? '#b8f0a8' : '#ffb0a0', 1.8); this.tell(ENDS[s.score().fix], { now: true, stay: 2.8 }); }
  }
  step(dt) { const s = this.sim; this.tick(dt); s.step(dt); this.drain(); this.px += (this.nx - this.px) * Math.min(1, dt * 24); this.py += (this.ny - this.py) * Math.min(1, dt * 24); Snd.loop('dryer_loop', s.on && !s.over ? .35 : 0); Snd.loop('wind_loop', s.over ? 0 : s.D.some(D => D.t > PUFF) ? .4 : s.D.some(D => D.t > 0) ? .18 : .03); s.flow = s.over && s.melted() >= 1 ? 1 : s.melted() * .35; }
  // ---------------------------------------------------------------- pictures
  draw(c) { const G = this.G, s = this.sim, m = s.melted(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); this.scene(c); const hint = s.over ? '' : s.worst > .72 ? 'Too hot in one spot. Keep moving.' : s.D.some(D => D.t > 0 && s.t > 1) ? 'Cold air! Keep that bit warm.' : !this.hold ? s.t < 6 || this.idle > 2 ? 'Hold, and sweep back and forth.' : '' : ''; this.front(c, 'Nice and Slow', s.over && m >= 1 ? 3 : Math.min(2, Math.floor(m * 3)), hint); }
  scene(c) {
    const s = this.sim, T = this.t, G = this.G, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, W = s.way;
    // the pipe, drawn in little steps, each its own color
    const col = i => { const h = clamp(s.strain(i) / s.q.crack, 0, 1.1), t = clamp(s.T[i] * 1.2, 0, 1); return h > .72 ? (this.rm || Math.floor(T * 9) % 2 ? '#ff4a30' : '#ff8a50') : h > .4 ? mix('#e8a868', '#ff7a40', (h - .4) / .32) : mix('#b87a50', '#e8a868', Math.max(t * .8, h / .4 * .9)); };
    let d = 0; const pts = []; for (let j = 1; j < W.length; j++) { const [a, b] = W[j - 1], [x, y] = W[j], n = Math.round(Math.hypot(x - a, y - b)); for (let i = 0; i < n; i++) pts.push([a + (x - a) * i / n, b + (y - b) * i / n]); } pts.push(W[W.length - 1]); d = pts.length; const at = i => clamp(Math.floor(i / d * N), 0, N - 1); for (const p of pts) disc(c, p[0], p[1], 6, 6, INK); pts.forEach((p, i) => disc(c, p[0], p[1], 5, 5, mix(col(at(i)), '#5a3040', .3))); pts.forEach((p, i) => disc(c, p[0], p[1] - 1, 3.4, 3.4, col(at(i)))); pts.forEach((p, i) => { if (i % 2 === 0) r(p[0] - 1, p[1] - 3, 1, 1, '#ffe0b8'); });
    for (const p of W.slice(1, -1)) { disc(c, p[0], p[1], 8, 8, INK); disc(c, p[0], p[1], 7, 7, '#9a5e40'); disc(c, p[0] - 1, p[1] - 1, 4, 4, '#c88a60'); }
    // the ice sitting on it
    s.P.forEach(([x, y], i) => { const k = s.I[i] / s.q.ice; if (k <= 0) return; const n = Math.ceil(k * 5) + 2; for (let j = 0; j < n; j++) { const a = i * 2.7 + j * 2.4, q = 2 + (j * 5) % 5; disc(c, x + Math.cos(a) * q, y + Math.sin(a) * q * .9, 1.5 + k * 1.8, 1.4 + k * 1.6, j % 3 === 2 ? '#a8dcf8' : '#e4f6ff'); } r(x - 1, y - 3, 2, 1, '#ffffff'); if (k > .55 && i % 2) { const l = Math.round(k * 9); r(x - 2, y + 5, 4, 2, '#c8ecff'); r(x - 1, y + 7, 2, l - 3, '#c8ecff'); r(x - 1, y + 7, 1, l - 1, '#ffffff'); } });
    for (const i of s.cracks) { const [x, y] = s.P[i]; line(c, [[x - 5, y - 5], [x - 1, y - 1], [x - 3, y + 2], [x + 3, y + 5]], INK); line(c, [[x - 1, y - 1], [x + 4, y - 3]], INK); r(x + 4, y + 4, 2, 2, '#ffffff'); if (!this.rm) { const q = (T * 1.4 + i * .37) % 1; r(x + 1, y + 6 + q * q * 26, 1, 3, '#8ad8ff'); } }
    // the cold coming in: a few flakes at the hole first, then it blows down across the pipe
    for (const D of s.D) { if (D.t < 0 || s.over) continue; const [x, hy] = this.hole(D), go = D.t > PUFF; if (!go) { const n = Math.ceil(D.t / PUFF * 4); for (let i = 0; i < n; i++) { const a = i * 1.7 + (this.rm ? 0 : T * 5), w = 7 + i % 2 * 3; this.flake(c, x + Math.cos(a) * w, hy + Math.sin(a) * w * .6); } if (this.rm || Math.floor(T * 8) % 2) for (const q of [-1, 1]) r(x + q * 11 - 1, hy - 4, 2, 7, '#ffffff'); } else for (let i = 0; i < 9; i++) { const q = this.rm ? (i + .5) / 9 : (T * 1.9 + i / 9) % 1, w = (i % 3 - 1) * (4 + q * 11); if (i % 2) this.flake(c, x + w, hy + 3 + q * 26); else { r(x + w, hy + 2 + q * 24, 1, 6, '#e8f8ff'); } } }
    // the end of it, over the bucket
    const [ex, ey] = W[W.length - 1], by = G.bottom - 44, f = s.flow, rgt = ex > G.AW / 2; const sx = ex + (rgt ? 6 : -6); r(sx - 4, ey - 5, 8, 14, INK); r(sx - 3, ey - 4, 6, 12, '#8a88a0'); r(sx - 2, ey - 4, 1, 12, '#c8c6d8'); if (f >= 1) { r(sx - 2, ey + 9, 4, by - ey - 9, '#8ad8ff'); r(sx - 1, ey + 9, 1, by - ey - 9, '#ffffff'); } else if (f > .02 && !this.rm) { const q = (T * (.5 + f * 4)) % 1; r(sx - 1, ey + 9 + q * q * (by - ey - 9), 2, 3, '#8ad8ff'); } this.pail(c, sx, by, f);
    if (s.over) return;
    // the dryer, blowing up
    const x = Math.round(this.px), y = Math.round(this.py) + 20, on = s.on; if (on && !this.rm) for (let i = 0; i < 6; i++) { const q = (T * 2.6 + i / 6) % 1, w = 3 + q * 9; r(x + Math.sin(i * 2.4 + T * 8) * w * .5 - 1, y - q * 20, 2, 2, q < .5 ? '#ffd070' : '#ff9a60'); } else if (on) for (const q of [-5, 0, 5]) r(x + q, y - 14, 1, 8, '#ffd070');
    r(x - 8, y - 2, 16, 6, INK); r(x - 7, y - 1, 14, 4, '#5a5870'); r(x - 10, y + 3, 20, 20, INK); r(x - 9, y + 4, 18, 18, '#d86a90'); r(x - 9, y + 4, 4, 18, '#f090b0'); r(x + 5, y + 4, 4, 18, '#a84a70'); disc(c, x, y + 13, 5, 5, INK); disc(c, x, y + 13, 4, 4, '#f4c0d0'); for (const q of [-2, 0, 2]) r(x - 3, y + 13 + q, 7, 1, '#a84a70'); r(x - 5, y + 22, 10, 18, INK); r(x - 4, y + 23, 8, 16, '#c05a80'); r(x - 4, y + 23, 2, 16, '#e880a0'); r(x - 1, y + 27, 3, 4, on ? '#ffe04a' : INK); let cx = x, cy = y + 40; while (cy < G.bottom + 2) { r(cx, cy, 2, 2, INK); cy += 2; cx += Math.sin(cy * .15) * .8; }
  }
  flake(c, x, y) { x = Math.round(x); y = Math.round(y); c.fillStyle = '#ffffff'; c.fillRect(x - 1, y, 3, 1); c.fillRect(x, y - 1, 1, 3); }
  pail(c, x, y, f) { const r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }; for (let j = 0; j < 22; j++) { const w = 12 - j * .16; r(x - w - 1, y + j, w * 2 + 2, 1, INK); r(x - w, y + j, w * 2, 1, j < 2 ? '#c8c6d8' : '#8a9ab8'); r(x - w, y + j, 3, 1, '#b0c0d8'); } r(x - 12, y + 22, 24, 1, INK); if (f > .1) r(x - 10, y + 1, 20, 1, '#8ad8ff'); }
  back(c) {
    const G = this.G, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), L = this.sim.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, P = [['#7088a8', '#6078a0', '#8098b8'], ['#5c7098', '#4e6290', '#6e82a8'], ['#4a5a84', '#3e4c78', '#5c6c96']][L], fl = G.bottom - 34;
    r(0, 0, Wd, Hh, P[0]); for (let j = 0, y = t; y < fl; y += 11, j++) { r(0, y, Wd, 1, P[1]); for (let x = (j % 2) * 11; x < Wd; x += 22) { r(x, y, 1, 11, P[1]); if ((x * 7 + j * 13) % 5 === 0) r(x + 2, y + 2, 18, 8, P[2]); } } r(0, fl, Wd, Hh, INK); r(0, fl + 1, Wd, Hh, '#54506e'); for (let i = 0; i < 30; i++) r((i * 37) % Wd, fl + 5 + (i * 11) % 28, 4, 1, '#46425e');
    // frost in the corners, more of it the worse it is
    for (const [cx, d] of [[0, 1], [Wd - 1, -1]]) for (let i = 0; i < 26 + L * 22; i++) { const a = (i * 13) % (18 + L * 10), b = (i * 29) % (22 + L * 12); if (a / (18 + L * 10) + b / (22 + L * 12) < 1) r(cx + d * a, t + b, 2, 1, i % 2 ? '#d8f0ff' : '#a8ccec'); } for (const [x, y] of this.sim.way) { r(x - 8, y - 2, 2, 4, P[1]); }
    // the holes: a stone with the corner gone, daylight behind it, frost all round
    for (const D of this.sim.D) { const [hx, hy, k] = this.hole(D), x = Math.round(hx), y = Math.round(hy), P2 = Q => Q.map(([u, v]) => [x + u, y + v * k]); poly(c, P2([[-11, -5], [-4, -7], [9, -6], [11, 1], [8, 7], [-7, 6], [-11, 2]]), '#d8f0ff'); poly(c, P2([[-9, -4], [-3, -5], [7, -4], [9, 1], [6, 5], [-6, 4], [-9, 1]]), INK); poly(c, P2([[-7, -3], [-2, -4], [6, -3], [7, 1], [5, 4], [-5, 3], [-7, 0]]), '#a8d4f0'); r(x - 5, y + k, 10, k < .8 ? 1 : 2, '#ffffff'); r(x - 3, y - 2 * k, 1, 1, '#ffffff'); }
  }
  show() { const s = this.sim; if (s.over || this.hold) return null; let i = s.I.findIndex(v => v > 0); if (i < 0) return null; const a = s.P[i], j = Math.min(N - 1, i + 6), b = s.P[j]; return { step: 'dry', id: 'd' + (s.t < 8 ? 0 : i), live: true, wait: s.first ? 1 : 2.5, path: [[a[0], a[1] + 34], [b[0], b[1] + 34], [a[0], a[1] + 34]] }; }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
