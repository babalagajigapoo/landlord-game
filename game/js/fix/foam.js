// Drafty Window. A can of foam, a window full of cracks, and wind that comes back. (The game without pictures is foam_sim.js)
// (Finch) it used to be one strip of foam pulled round the frame. Now the wind does something to you: you see which side it's going for, and what's about to blow away.
import { Job, BEST, STRIP, clamp, INK, Snd, buzz, text, box } from './repair.js';
import { disc, poly, line } from './pix.js';
import { Sim, OVER, FULL } from './foam_sim.js';
export { Sim } from './foam_sim.js';
const ENDS = { fixed: 'good', soon: 'bad', broken: 'bad' };
export const SOUNDS = ['wind_loop', 'peel', 'peel2', 'puff', 'flop', 'creak', 'can_spray', 'can_shake', 'tap'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'foam', title: 'Drafty Window', kind: 'day', go: 'Shake the can', done: 'No more draft', ghost: true, best: BEST,
  blurb: "The wind comes in through the cracks. There's one can of foam.",
  steps: ['Hold to spray, and slide along a crack. Let go to stop.', 'Go easy. Foam keeps growing after you let go.', "Watch where the wind's headed, and get there first."],
  pause: "The wind's waiting too.",
};
// the tree outside goes by the season (o.season, the names in clock.js). f: the leaves, dark and light. blow: what the wind brings past. g: the grass
const TREE = { fall: { f: ['#e8883a', '#ffb45a'], blow: ['#f0a83a', '#e0683a', '#c8d04a'], g: ['#b8a04a', '#d8c86a'] }, winter: { f: null, blow: ['#ffffff', '#ffffff', '#e4f0fa'], g: ['#e8f0f8', '#ffffff'] }, spring: { f: ['#f0a0c0', '#ffd0e0'], blow: ['#ffc4d8', '#ffe4ee', '#a8d878'], g: ['#7ab85a', '#a4d878'] }, summer: { f: ['#4a9a4a', '#7cc862'], blow: ['#7cc862', '#4a9a4a', '#c8e08a'], g: ['#6aa848', '#94cc62'] } };
const WHERE = { left: 'on the left', right: 'on the right', top: 'up top', bottom: 'down low' };

export class View extends Job {
  constructor(sim, F) { super(sim, F, 4); const G = this.G; this.top = G.top + 17 + STRIP; this.tree = TREE[F.o.season] || TREE.fall; this.leaf = []; this.wisp = []; this.cur = 0; this.nw = 0; this.floor = G.bottom - 14; }
  layout() { const G = this.G; this.sim.refit(); this.floor = G.bottom - 14; for (const T of this.sim.T) if (T.down) T.py = this.floor - 1; }
  begin() { Snd.play('creak', { vol: .4 }); this.tell('start'); }
  aim(x, y) { const G = this.G; return [clamp(x, 14, G.AW - 14), clamp(y - OVER, this.top + 8, G.bottom - 62)]; }
  down(x, y) { const s = this.sim; if (s.over || y < this.top) return; this.hold = { x, y }; s.point(true, ...this.aim(x, y)); if (!s.can) this.dry = this.t; else if (!this.shook) { this.shook = 1; Snd.play('can_shake', { vol: .4 }); } }
  move(x, y) { if (!this.hold) return; this.hold.x = x; this.hold.y = y; this.sim.point(true, ...this.aim(x, y)); }
  up() { this.hold = null; this.sim.point(false); }
  hear([k, a]) {
    const s = this.sim, m = this.G.AW / 2, [x0, y0, x1, y1] = s.rect, my = (y0 + y1) / 2; if (k === 'warn') { Snd.play('puff', { vol: .5 }); buzz(12); if (a) this.pop('Here comes a big one!', m, my, '#ffffff', 1.5); }
    else if (k === 'blow') { Snd.play('puff', { vol: .9 }); buzz([20, 30, 20, 30, 20]); this.shake = a ? .5 : .3; if (s.gi === 1) this.tell('gust'); }
    else if (k === 'pop') { const K = s.K[a]; Snd.play('tap', { vol: .7 }); Snd.play('creak', { vol: .3 }); buzz([20, 20]); this.pop('There goes the putty.', m, my, '#ffe9a0', 1.1); this.bits.burst(7, K.m[0], K.m[1], () => ({ vx: this.r.span(-40, 40), vy: this.r.span(-50, 0), g: 170, w: 2, h: 2, c: '#cfc0a0', life: .8 })); }
    else if (k === 'lost') { const T = s.T[a]; T.vx = T.x < m ? this.r.span(26, 44) : -this.r.span(26, 44); T.vy = -58; T.px = T.x; T.py = T.y; Snd.play(this.r.pick(['peel', 'peel2']), { vol: .8 }); Snd.play('flop', { vol: .5, delay: .5 }); buzz([40, 20, 40]); this.pop({ hat: 'There goes the hat!', cal: 'There goes the calendar!', mail: 'There goes the mail!', draw: 'There goes the drawing!', scarf: 'There goes the scarf!', photo: 'There goes the photo!' }[T.id], m, T.y < my ? T.y - 6 : my + 18, '#ffb0a0', 1.2); if (s.lost === 1) this.tell('lost'); }
    else if (k === 'spit') { if (!this.rm && this.r() < .35) this.bits.burst(1, s.x, s.y, () => ({ vx: this.r.span(-50, 50), vy: this.r.span(10, 60), g: 120, w: 2, h: 2, c: '#fff4cc', life: .6 })); if (!this.spat || this.t - this.spat > 4) { this.spat = this.t; this.pop("It's blowing right back!", m, my, '#ffe9a0', 1); } }
    else if (k === 'empty') { buzz([10, 30, 10]); this.pop("That's the end of the can.", m, my, '#ffb0a0', 1.4); }
    else if (k === 'good' || k === 'bad') { this.hold = null; this.outro = 2.7; Snd.loop('wind_loop', 0); const f = s.score(); if (k === 'good') { buzz([20, 40, 60]); } this.pop(f.marks.clean ? 'Not a whisper.' : k === 'good' ? 'It held.' : 'Still breezy.', m, my, k === 'good' ? '#b8f0a8' : '#ffb0a0', 1.8); this.tell(ENDS[f.fix], { now: true, stay: 2.7 }); }
  }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); const blow = s.over ? 0 : s.ph === 'blow' ? s.big ? 1.3 : 1 : s.ph === 'warn' ? .45 : 0; this.cur += (blow - this.cur) * Math.min(1, dt * 6); const open = s.K.reduce((a, K) => a + s.leak(K), 0) / s.K.length; Snd.loop('wind_loop', s.over ? 0 : .04 + open * .16 + blow * .3); Snd.loop('can_spray', s.fly ? .4 : 0);
    // it comes in wherever there's still a hole, and hardest where it's headed
    if (!s.over) { for (const K of s.K) { const k = s.leak(K); if (k < .1) continue; const h = s.ph !== 'calm' && s.hits(K); this.nw += dt * k * (h ? s.ph === 'blow' ? 26 : 13 : 2.2) * (this.rm ? .4 : 1); while (this.nw > 1) { this.nw--; const C = K.c.filter(c => c.f < FULL); if (C.length) { const c = this.r.pick(C); this.wisp.push({ x: c.x, y: c.y, d: K.d, t: 0, h }); } } } }
    for (const w of this.wisp) w.t += dt; this.wisp = this.wisp.filter(w => w.t < .7);
    for (const T of s.T) if (T.gone) { T.gone += dt; if (!T.down) { T.vy += 120 * dt; T.vx *= 1 - dt * .5; T.px = clamp(T.px + T.vx * dt, 10, this.G.AW - 10); T.py += T.vy * dt; if (T.py > this.floor - 1) { T.py = this.floor - 1; T.down = 1; } } }
    if (!this.rm) { if (this.r() < dt * (.8 + blow * 14)) this.leaf.push({ x: -6, y: this.r.span(s.rect[1] + 8, s.rect[3] - 10), v: this.r.span(50, 90) * (1 + blow), c: this.r.pick(this.tree.blow) }); for (const l of this.leaf) { l.x += l.v * dt; l.y += Math.sin(this.t * 7 + l.v) * dt * 24; } this.leaf = this.leaf.filter(l => l.x < 140); }
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [x0, y0, x1, y1] = s.rect, T = this.t, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }; this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d));
    // outside, blowing past behind the glass
    c.save(); c.beginPath(); c.rect(x0 + 8, y0 + 8, x1 - x0 - 16, y1 - y0 - 16); c.clip(); const tx = this.F.left ? x0 + 24 : x1 - 24, b = Math.round(this.cur * 5 + (this.rm ? 0 : Math.sin(T * (2 + this.cur * 14)) * (1 + this.cur))), ty = y1 - 20; r(tx - 2, ty - 26, 5, 30, INK); r(tx - 1, ty - 26, 3, 30, '#8a5a34'); const F = this.tree.f, B = [[0, -34, 12], [-8, -28, 8], [8, -27, 8]]; if (F) { for (const [a, q, w] of B) disc(c, tx + a + b, ty + q, w + 1, w - 1, INK); for (const [a, q, w] of B) { disc(c, tx + a + b, ty + q, w, w - 2, F[0]); disc(c, tx + a + b - 2, ty + q - 2, w - 4, w - 6, F[1]); } } else for (const [a, q] of [[-12, -38], [-6, -45], [2, -48], [9, -42], [14, -34]]) { const e = [tx + a + b, ty + q], m = [tx + a * .3, ty - 22]; line(c, [m, e], INK); line(c, [[m[0] + 1, m[1]], [e[0] + 1, e[1]]], '#8a5a34'); r(e[0] - 1, e[1] - 1, 3, 1, '#ffffff'); } for (const l of this.leaf) { r(l.x, l.y, 3, 2, l.c); r(l.x + 1, l.y - 1, 1, 1, l.c); } if (this.cur > .3) for (let i = 0; i < 6; i++) { const q = this.rm ? i * 18 : (T * 190 + i * 41) % 130; r(q, y0 + 14 + i * (y1 - y0 - 30) / 6, 22, 1, '#ffffff'); } c.restore();
    const mx = Math.round((x0 + x1) / 2), my = Math.round((y0 + y1) / 2); r(mx - 2, y0 + 8, 5, y1 - y0 - 16, INK); r(mx - 1, y0 + 8, 3, y1 - y0 - 16, '#f4ead0'); r(x0 + 8, my - 2, x1 - x0 - 16, 5, INK); r(x0 + 8, my - 1, x1 - x0 - 16, 3, '#f4ead0');
    this.curtain(c); for (const K of s.K) this.crack(c, K); for (const b2 of s.blobs) this.foam(c, [b2]); for (const K of s.K) if (K.open) this.foam(c, K.c.filter(a => a.f > .04));
    for (const Z of s.T) this.thing(c, Z);
    for (const w of this.wisp) { const k = w.t / .7, q = 3 + k * (w.h ? 24 : 13), [dx, dy] = w.d; c.globalAlpha = 1 - k; c.fillStyle = '#ffffff'; for (let i = 0; i < (w.h ? 10 : 6); i++) { const o = Math.sin(i * .9 + w.t * 9) * 1.5; c.fillRect(Math.round(w.x + dx * (q + i) + dy * o), Math.round(w.y + dy * (q + i) + dx * o), 1, 1); } c.globalAlpha = 1; }
    // which side it's headed for: arrows that shove at the frame from outside
    if (s.ph === 'warn' && !s.over) for (const [sd, x, y, dx, dy] of [['left', x0 + 15, my, -1, 0], ['right', x1 - 15, my, 1, 0], ['top', mx, y0 + 15, 0, -1], ['bottom', mx, y1 - 15, 0, 1]]) if (s.big || sd === s.side) { const o = this.rm ? 0 : Math.floor(T * 7) % 3 * 2, X = x + dx * o, Y = y + dy * o; for (const [e, col] of [[1.6, INK], [0, '#ffffff']]) poly(c, [[X + dx * (6 + e), Y + dy * (6 + e)], [X - dx * (3 + e) + dy * (7 + e), Y - dy * (3 + e) + dx * (7 + e)], [X - dx * (3 + e) - dy * (7 + e), Y - dy * (3 + e) - dx * (7 + e)]], col); }
    if (!s.over) this.spray(c); this.gauge(c);
    const hint = s.over ? '' : s.ph === 'warn' ? s.big ? 'A big one, all the way around!' : 'Wind coming ' + WHERE[s.side] + '!' : !s.can ? "The can's empty." : !s.going ? 'Hold, and slide along a crack.' : !this.hold && this.idle > 2.5 && s.open1().length ? 'Hold to spray. Let go to stop.' : ''; this.front(c, 'Drafty Window', s.over ? 4 : Math.min(3, Math.floor(s.K.filter(K => s.shut(K)).length / s.K.length * 4)), hint);
  }
  back(c) {
    const G = this.G, W = Math.ceil(G.AW) + 1, H = Math.ceil(G.AH) + 1, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, [x0, y0, x1, y1] = this.sim.rect, L = this.sim.level, fl = this.floor; r(0, 0, W, H, '#c8a8d0'); for (let x = 0; x < W; x += 10) { r(x, this.top, 4, H, '#d8bce0'); for (let y = this.top + 5 + (x % 20 ? 8 : 0); y < H - 14; y += 16) { r(x + 5, y, 3, 3, '#f0d8a0'); r(x + 6, y + 3, 1, 3, '#8ab07a'); } }
    r(0, fl - 12, W, 12, INK); r(0, fl - 11, W, 10, '#fbf0d8'); r(0, fl - 4, W, 1, '#d8c8a0'); r(0, fl, W, H, '#b07a4a'); for (let i = 0; i < 7; i++) r(i * 21 + 4, fl + 4 + (i % 2) * 5, 14, 1, '#8e5e38');
    r(x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 18, INK); r(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16, '#f8efd8'); r(x0 - 8, y0 - 8, x1 - x0 + 16, 1, '#ffffff'); r(x0 - 14, y1 + 8, x1 - x0 + 28, 7, INK); r(x0 - 13, y1 + 9, x1 - x0 + 26, 5, '#fff8e4'); r(x0 - 13, y1 + 13, x1 - x0 + 26, 1, '#d0bf98');
    // the seam it leaks at, with putty in it wherever it hasn't let go yet
    r(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4, '#b8a47a'); r(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2, '#d8c8a0'); r(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4, '#e8dcbc'); r(x0 + 7, y0 + 7, x1 - x0 - 14, y1 - y0 - 14, INK);
    const g = ['#7ab0dc', '#94c4e6', '#b4d8ee', '#d4e8f0'], h = (y1 - y0 - 16) / 4; g.forEach((k, i) => r(x0 + 8, y0 + 8 + i * h, x1 - x0 - 16, h + 1, k)); r(x0 + 8, y1 - 20, x1 - x0 - 16, 12, this.tree.g[0]); r(x0 + 8, y1 - 20, x1 - x0 - 16, 2, this.tree.g[1]); if (L) for (let i = 0; i < L * 7; i++) { const q = (i * 53) % (x1 - x0 + 14); r(x0 - 7 + q, i % 2 ? y0 - 6 + i % 3 : y1 + 4 + i % 3, 3, 1, '#b8a47a'); }
  }
  crack(c, K) { if (!K.open) return; const s = this.sim, sh = s.ph !== 'calm' && s.hits(K) && s.leak(K) > .13 && !this.rm ? Math.round(Math.sin(this.t * 70)) : 0, w = Math.max(1, Math.round(K.o * 2.6)); for (const [e, k] of [[1, '#8a7452'], [0, '#1a1026']]) for (const a of K.c) { c.fillStyle = k; const v = K.d[0] ? 1 : 0; c.fillRect(Math.round(a.x - (v ? w + e : 2.5) + sh * v), Math.round(a.y - (v ? 2.5 : w + e) + sh * (1 - v)), v ? (w + e) * 2 : 5, v ? 5 : (w + e) * 2); } }
  // foam, as big as it is now, with a pale edge out to where it's going to be
  foam(c, C) { const R = f => .8 + f * 3.1, now = a => R(.5 * a.f + .5 * a.g); for (const a of C) { c.globalAlpha = .6; disc(c, a.x, a.y, R(a.f) + .6, R(a.f) + .6, '#fff6d0'); } c.globalAlpha = 1; for (const a of C) disc(c, a.x, a.y, now(a) + 1, now(a) + 1, INK); C.forEach(a => disc(c, a.x, a.y, now(a), now(a), '#f0d890')); C.forEach((a, i) => { const q = now(a); disc(c, a.x - q * .2, a.y - q * .25, q * .62, q * .55, '#fff2c0'); if (i % 2) { c.fillStyle = '#d8b868'; c.fillRect(Math.round(a.x + q * .3), Math.round(a.y + q * .35), 1, 1); } }); }
  thing(c, Z) {
    const T = this.t, s = this.sim, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, hit = !Z.gone && s.ph === 'blow' && s.K.some(K => K.th === Z && s.hits(K) && s.leak(K) > .13), loose = 1 - Z.hold, a = this.rm || Z.gone ? (Z.gone ? 0 : loose * 3) : Math.sin(T * (hit ? 24 : 3)) * (hit ? 2.2 : loose * 1.4) + loose * (hit ? 3 : 1.2); let x = Z.gone ? Z.px : Z.x, y = Z.gone ? Z.py - 8 : Z.y; const spin = Z.gone && !Z.down && !this.rm ? Math.sin(Z.gone * 13) * 4 : 0, far = Z.x < this.G.AW / 2 ? 1 : -1; x = Math.round(x); y = Math.round(y);
    // hung things swing from the top, so each row down goes further over
    const rows = (h, f) => { for (let j = 0; j < h; j++) f(j, Math.round((a * far + spin) * (j / h))); };
    if (Z.id === 'hat') { if (!Z.gone) { r(x - 1, y - 10, 3, 4, INK); r(x, y - 10, 1, 3, '#c8c6d8'); } rows(13, (j, o) => { const w = j < 8 ? 5 : 9 - (j > 11 ? 1 : 0); r(x + o - w - 1, y - 7 + j, w * 2 + 2, 1, INK); if (j && j < 12) r(x + o - w, y - 7 + j, w * 2, 1, j > 5 && j < 8 ? '#e0485a' : j < 3 ? '#8a6ad0' : '#7454b8'); }); }
    else if (Z.id === 'scarf') { if (!Z.gone) { r(x - 1, y - 12, 3, 4, INK); r(x, y - 12, 1, 3, '#c8c6d8'); } rows(24, (j, o) => { for (const d of [-4, 1]) { const l = d < 0 ? 24 : 19; if (j < l) { r(x + o + d - 1, y - 9 + j, 6, 1, INK); if (j < l - 1) r(x + o + d, y - 9 + j, 4, 1, j % 6 < 3 ? '#f0a03a' : '#fff0d0'); } } }); }
    else if (Z.id === 'cal') { if (!Z.gone) r(x, y - 11, 1, 2, INK); rows(20, (j, o) => { r(x + o - 8, y - 9 + j, 16, 1, INK); if (j && j < 19) { r(x + o - 7, y - 9 + j, 14, 1, j < 5 ? '#e0685a' : '#fffaf0'); if (j > 6 && j % 3 === 1) for (let i = 0; i < 4; i++) r(x + o - 5 + i * 3, y - 9 + j, 2, 1, '#8a94c0'); } }); }
    else if (Z.id === 'draw') { rows(17, (j, o) => { r(x + o - 9, y - 8 + j, 18, 1, INK); if (j && j < 16) { r(x + o - 8, y - 8 + j, 16, 1, j > 11 ? '#8ad07a' : '#fffaf0'); if (j > 5 && j < 12) r(x + o - 4, y - 8 + j, 8, 1, j < 8 ? '#e0685a' : '#f0c85a'); if (j > 1 && j < 5) r(x + o + 4, y - 8 + j, 3, 1, '#ffd040'); } }); if (!Z.gone) { r(x - 9, y - 9, 5, 3, '#d8e4f0'); r(x + 4, y - 9, 5, 3, '#d8e4f0'); } }
    else if (Z.id === 'mail') { const o = Math.round(a * .8 + spin); for (let i = 0; i < 3; i++) { const X = x - 8 + (i - 1) * 2 + o * (i + 1) * .4, Y = y - 5 - i * 4 - Math.abs(o) * i * .4 + (Z.gone ? 8 : 0); r(X - 1, Y - 1, 17, 7, INK); r(X, Y, 15, 5, ['#e8dcc0', '#fffaf0', '#dfe8f8'][i]); r(X + 11, Y + 1, 2, 2, '#e0685a'); r(X + 2, Y + 2, 6, 1, '#8a94c0'); } }
    else { const o = Math.round(a * .8 + spin), Y = y - 15 + (Z.gone ? 8 : 0); rows(15, j => { const q = Math.round(o * (1 - j / 15)); r(x - 8 + q, Y + j, 16, 1, INK); if (j && j < 14) { r(x - 7 + q, Y + j, 14, 1, '#d8a03a'); if (j > 1 && j < 12) { r(x - 5 + q, Y + j, 10, 1, j > 8 ? '#6aa868' : '#bfe0f2'); if (j > 4) r(x - 2 + q, Y + j, 4, 1, j < 8 ? '#f0c0a0' : '#4a6ac0'); } } }); }
  }
  spray(c) {
    const s = this.sim, T = this.t, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, x = Math.round(s.x), y = Math.round(s.y), j = s.fly && !this.rm ? Math.round(Math.sin(T * 60) * .6) : 0; if (s.fly) for (let i = 0; i < 4; i++) { const q = this.rm ? i / 4 : (T * 9 + i / 4) % 1; r(x + Math.sin(i * 9 + T * 30) * (1 - q) * 2, y + 5 - q * 6, 2, 2, i % 2 ? '#fff6d0' : '#f0d890'); }
    // the straw, the cap, then the can itself. The thumb goes on the can
    r(x - 1, y + 4, 3, 10, INK); r(x, y + 4, 1, 10, '#ff6a50'); const Y = y + 13 + j; r(x - 5, Y, 11, 6, INK); r(x - 4, Y + 1, 9, 4, s.fly ? '#d8d4e4' : '#f4f0fa'); r(x - 8, Y + 5, 17, 27, INK); r(x - 7, Y + 6, 15, 25, '#f0a03a'); r(x - 7, Y + 6, 3, 25, '#ffc870'); r(x + 5, Y + 6, 3, 25, '#c0762a'); r(x - 7, Y + 6, 15, 2, '#c8c6d8'); r(x - 7, Y + 29, 15, 2, '#c8c6d8'); r(x - 7, Y + 13, 15, 10, '#fffaf0'); for (const [a, b, q] of [[-3, 19, 2.6], [1, 17.5, 3], [4, 19.5, 2]]) disc(c, x + a, Y + b, q, q, '#f0d890');
  }
  curtain(c) {      // a short one over the top, and it lifts when the wind's coming
    const s = this.sim, [x0, y0, x1] = s.rect, y = y0 - 24, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, wide = x1 - x0 + 24, X = x0 - 12, l = this.cur * 5; r(X - 4, y - 1, wide + 8, 4, INK); r(X - 3, y, wide + 6, 2, '#d8a03a'); for (let i = 0; i < wide; i += 2) { const h = 11 + (i % 12 < 6 ? 1 : 0) - l + (this.rm ? 0 : Math.sin(this.t * (3 + this.cur * 12) + i * .35) * (.6 + this.cur * 2)); r(X + i, y + 3, 2, h, i % 12 < 2 ? '#c84a5a' : '#f0788a'); r(X + i, y + 2 + h, 2, 1, INK); }
  }
  gauge(c) { const G = this.G, s = this.sim, x = this.F.left ? 4 : G.AW - 43, y = this.floor - 13 + 15, k = s.can / s.full; box(c, x, y, 39, 10, '#fffaf0'); r2(c, x + 2, y + 2, 35, 6, '#d8d0c0'); r2(c, x + 2, y + 2, Math.round(35 * k), 6, k < .2 ? '#e0685a' : '#f0a03a'); }
  show() { const s = this.sim; if (s.over || this.hold || !s.can) return null; const K = s.open1()[0]; if (!K) return null; const P = K.c.filter(c => c.f < FULL).map(c => [c.x, c.y + OVER]); return P.length < 2 ? null : { step: 'spray', id: 'k' + K.n, wait: s.going ? 3.5 : 1, path: P, sp: 20 }; }
}
const r2 = (c, x, y, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(x), Math.round(y), w, h); };
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
