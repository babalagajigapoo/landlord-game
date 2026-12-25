// Cold Shower. Broken knob off, new one on, then hot and cold until it's just right, with somebody behind the door who's waiting for it.
// You turn a knob by going round it with your thumb. Right closes, left opens. (The game without pictures is shower_sim.js)
import { Job, BEST, STRIP, clamp, INK, Snd, buzz, text, box } from './repair.js';
import { disc, rim, poly, line } from './pix.js';
import { Sim } from './shower_sim.js';
export { Sim } from './shower_sim.js';
export const SOUNDS = ['shower_loop', 'shower_on', 'shower_off', 'steam', 'flush_B', 'wrench', 'wrench2', 'wrench3', 'clang', 'clunk', 'drip', 'gurgle', 'set_down_1', 'cheer_small_B', 'tap_squeak_1', 'tap_squeak_2', 'tap_squeak_3', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'shower', title: 'Cold Shower', kind: 'day', go: 'Get the new knob', done: 'Just right', ghost: true, best: BEST,
  blurb: 'The hot knob broke off, and somebody wants a shower.',
  steps: ['Old knob off to the left. New one on to the right.', 'Keep it just right. The water keeps changing its mind.'],
  pause: 'The water waits for you.',
};
const R0 = 16, mixc = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const water = T => T < .5 ? mixc('#4a7af0', '#8fdcf4', clamp((T - .15) / .35, 0, 1)) : T < .56 ? '#8fdcf4' : mixc('#ffd8c0', '#ff6a4a', clamp((T - .56) / .3, 0, 1));

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.pud = 0; this.rip = []; this.rat = 0; this.ang = { h: 0, c: 0 }; this.drops = []; this.nx = 0; this.fall = null; this.layout(); this.lastTalk = 0; }
  layout() { const G = this.G, x = Math.max(0, G.bottom - G.top - 226); this.top = G.top + 17 + STRIP; this.ky = G.bottom - 52 - Math.round(x * .3); this.tub = this.ky + 21; this.fl = G.bottom - 13; this.kx = { h: 34, c: G.AW - 34 }; this.head = [Math.round(G.AW / 2), this.top + 40 + Math.round(x * .1)]; }      // tub: the back edge of the tub. fl: its floor, where the water lands
  begin() { Snd.play('drip'); this.tell('start'); }
  down(x, y) {
    const s = this.sim; if (s.over) return; let k = null; for (const q of ['h', 'c']) if (Math.hypot(x - this.kx[q], y - this.ky) < R0 + 11) k = q; if (!k) return; if (s.ph !== 'mix' && k === 'c') { this.pop('Not that one yet.', this.kx.c, this.ky - 24); Snd.play('clunk', { vol: .3 }); return; }
    this.hold = { k, x, y, last: null, sum: 0 }; const d = Math.hypot(x - this.kx[k], y - this.ky); if (d > 5) this.hold.last = Math.atan2(y - this.ky, x - this.kx[k]); buzz(6);
  }
  move(x, y) {
    const h = this.hold; if (!h) return; const dx = x - this.kx[h.k], dy = y - this.ky; if (Math.hypot(dx, dy) < 5) { h.last = null; return; } const a = Math.atan2(dy, dx); if (h.last == null) { h.last = a; return; } let d = a - h.last; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; h.last = a; d = clamp(d, -.9, .9); const s = this.sim, ph = s.ph, was = ph === 'mix' ? s[h.k] : s.a; s.twist(h.k, d / (2 * Math.PI)); const now = s.ph !== ph ? 9 : ph === 'mix' ? s[h.k] : s.a;
    if (now !== was) { this.ang[h.k] += d; h.sum += Math.abs(d); if (h.sum > .5) { h.sum = 0; Snd.play(ph === 'mix' ? 'tap_squeak' : this.r.pick(['wrench', 'wrench2', 'wrench3']), { vol: ph === 'mix' ? .22 : .5 }); buzz(5); } } this.drain();
  }
  up() { this.hold = null; }
  hear([k, a, b]) {
    const s = this.sim; if (k === 'wrong') { Snd.play('clunk', { vol: .5 }); buzz([15, 20, 15]); this.jam = .3; this.pop('Lefty loosy.', this.kx.h, this.ky - 26); }
    else if (k === 'loose') { this.hold = null; this.fall = { x: this.kx.h, y: this.ky, vx: this.F.left ? 26 : -14, vy: -70 }; this.ang.h = 0; this.fresh = .4; Snd.play('clang'); buzz([20, 20, 30]); this.pop("It's off!", this.kx.h, this.ky - 28, '#b8f0a8'); }
    else if (k === 'snug') { this.hold = null; Snd.play('ting_metal'); Snd.play('clunk', { vol: .7 }); buzz(35); this.pop('Snug!', this.kx.h, this.ky - 28, '#b8f0a8'); this.ang.h = 0; }
    else if (k === 'stop') { Snd.play('clunk', { vol: .5 }); buzz(16); this.pop(b ? 'All the way open' : 'Off', this.kx[a], this.ky - 26, '#dfe5ff', .8); if (!b && s.flow() < .05) Snd.play('shower_off'); }
    else if (k === 'water') { if (s.flow() < .12) Snd.play('shower_on', { vol: .7 }); }
    else if (k === 'in') { if (this.t > (this.dinged || 0)) { Snd.play('ting_metal', { vol: .6 }); this.dinged = this.t + 1.5; } this.due = this.t + .35; this.dueKey = 'right'; }
    else if (k === 'out') { buzz(14); this.due = this.t + .3; this.dueKey = a > .5 ? 'hot' : 'cold'; }
    else if (k === 'knock') { this.rat = s.q.knock; this.side = a; Snd.play('clunk', { vol: .3 }); buzz(8); }
    else if (k === 'flush') { Snd.play('flush_B', { vol: .9 }); Snd.play('gurgle', { vol: .5, delay: .4 }); buzz([30, 40, 30]); this.shake = .35; this.pop('SOMEBODY FLUSHED!', this.G.AW / 2, this.head[1] + 40, '#ffb0a0', 1.6); this.tell('flush', { now: true }); this.due = null; }
    else if (k === 'done') { this.outro = 2.4; Snd.play('cheer_small_B', { vol: .3 }); Snd.play('ting_metal'); this.tell(s.hot + s.cold > 5 ? 'okay' : 'done', { now: true, stay: 2.4 }); }
    else if (k === 'quit') { this.outro = 2.4; this.tell('bad', { now: true, stay: 2.4 }); }
  }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); if (this.jam > 0) this.jam -= dt; if (this.fresh > 0) this.fresh -= dt; if (this.due && this.t > this.due && !s.over) { if (this.tell(this.dueKey)) this.due = null; else if (this.t > this.due + 1) this.due = null; }
    if (this.fall) { const f = this.fall; f.vy += 420 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.y > this.G.bottom + 20) { this.fall = null; Snd.play('set_down_1', { vol: .5 }); } }
    const fl = s.flow(); Snd.loop('shower_loop', s.ph === 'mix' && !s.over ? clamp(fl, 0, 1) * .5 : 0); if (s.T > .7 && s.ph === 'mix' && fl > .2 && this.t > (this.hiss || 0)) { this.hiss = this.t + 1.6; Snd.play('steam', { vol: .3 }); }
    if (s.ph === 'mix' && fl > .05 && !this.rm) { this.nx += dt * 150 * Math.min(1, fl); const r = this.r; while (this.nx > 1) { this.nx--; this.drops.push([this.head[0] + r.span(-13, 13), this.head[1] + 6, r.span(-6, 6), r.span(110, 150), r.span(-3, 4)]); } } if (this.rat > 0) this.rat -= dt; for (const d of this.drops) { d[3] += 240 * dt; d[0] += d[2] * dt * .8; d[1] += d[3] * dt; if (d[1] > this.fl + d[4]) { d[5] = 1; if (this.r() < .4) this.rip.push([d[0], this.fl + d[4], 0]); } } this.drops = this.drops.filter(d => !d[5]); for (const p of this.rip) p[2] += dt * 5; this.rip = this.rip.filter(p => p[2] < 1);
    const wet = s.ph === 'mix' ? clamp(fl * 1.2, 0, 1) : 0; this.pud += (wet - this.pud) * Math.min(1, dt * (wet > this.pud ? 1.1 : .5));
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(), mx = s.ph === 'mix', fl = s.flow(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy); const [hx, hy] = this.head, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
    if (this.pud > .04) this.puddle(c, mx && s.T < .44 ? '#7ab4f4' : '#8fdcf4');
    if (mx && fl > .05) { const col = water(s.T), W = 6 + Math.min(1, fl) * 9, B = this.fl; if (this.rm) for (let i = -2; i < 3; i++) r(hx + i * W / 2, hy + 6, 1, B - hy - 6 + (i % 2 ? 2 : -1), col); for (const d of this.drops) { r(d[0], d[1], 1, 8, col); r(d[0], d[1] + 6, 1, 2, '#ffffff'); } for (const p of this.rip) { const h = Math.round(Math.sin(p[2] * 3.1) * 4), w = 1 + Math.round(p[2] * 3); r(p[0] - w - 1, p[1] - h, 1, 1, '#ffffff'); r(p[0] + w, p[1] - h + 1, 1, 1, '#ffffff'); if (p[2] < .4) r(p[0], p[1] - 2, 1, 2, '#ffffff'); } }
    // hot steams, cold has ice in it, so you can tell without the colors
    if (mx && fl > .1 && s.T > .56) for (let i = 0; i < Math.min(6, (s.T - .5) * 26); i++) { const k = (this.t * .45 + i * .37) % 1, x = hx + Math.sin(i * 2.4 + this.t * 1.3) * 26, y = this.fl - 14 - k * (this.fl - hy - 30); c.globalAlpha = .75 * (1 - k); disc(c, x, y, 4 + k * 5, 3 + k * 3, '#ffffff'); c.globalAlpha = 1; }
    if (mx && fl > .1 && s.T < .44) for (let i = 0; i < Math.min(5, (.5 - s.T) * 24); i++) { const x = hx - 26 + i * 13, y = hy + 26 + (i * 17 % 30) + Math.sin(this.t * 2 + i) * 2; for (const [a, b] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, 1], [1, -1], [-1, 1]]) r(x + a, y + b, 1, 1, '#ffffff'); }
    if (this.rat > 0 && mx) { const j = this.rm ? 0 : Math.round(Math.sin(this.t * 70) * 1.4), hot = this.side > 0; this.pipes(c, hot ? j : 0, hot ? 0 : j); }
    for (const k of ['h', 'c']) this.knob(c, k); if (this.rat > 0 && mx) { const hot = this.side > 0, x = this.kx[hot ? 'h' : 'c'], y = this.ky; for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { const e = 22 + i * 4 + (this.rm ? 0 : Math.floor(this.t * 12) % 2); for (const [o, k] of [[1, INK], [0, hot ? '#ff8a70' : '#7ab4ff']]) line(c, [[x + q * e + o, y - 5 - i], [x + q * (e + 2) + o, y], [x + q * e + o, y + 5 + i]], k); } } if (this.fall) { const f = this.fall; c.save(); c.translate(Math.round(f.x), Math.round(f.y)); this.cross(c, 0, 0, f.y / 9, '#b0a890', true); c.restore(); } c.restore(); this.gauge(c);
    const h = this.hold, hint = s.over ? '' : s.ph === 'off' ? 'Turn the broken knob to the left.' : s.ph === 'on' ? 'New one. Turn it right until it stops.' : fl < .55 && !s.started ? 'Turn left to open. Try some of each.' : fl < .55 ? "That's only a dribble. Open them up." : s.flushT > 0 && s.T > .5 + s.q.w ? 'Less hot, or more cold.' : s.started && s.swings < 4 && s.flushT <= 0 ? 'It knocks before it changes. Keep after it.' : ''; this.front(c, 'Cold Shower', s.over && s.fill >= 1 ? 3 : mx ? 2 : s.ph === 'on' ? 1 : 0, hint);
  }
  back(c) {
    const G = this.G, W = Math.ceil(G.AW) + 1, H = Math.ceil(G.AH) + 1, L = this.sim.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, [hx, hy] = this.head, T = this.top; r(0, 0, W, H, '#8fc4cc'); for (let y = T; y < H; y += 12) for (let x = 0; x < W; x += 12) { r(x, y, 11, 11, '#c4e4e8'); r(x, y, 11, 1, '#e4f6f8'); r(x + 10, y, 1, 11, '#a8d2d8'); }
    if (L) { for (const [a, b] of [[24, 60], [100, 84], [12, 108], [112, 40]].slice(0, L * 2)) { line(c, [[a, T + b], [a + 3, T + b + 4], [a + 2, T + b + 8]], '#6aa0a8'); } if (L === 2) { r(84, T + 60, 11, 11, '#b0a48a'); r(85, T + 61, 9, 9, '#9a8e76'); } }
    // the curtain, pulled back to one side
    const cx = this.F.left ? W - 22 : 0; r(0, T + 26, W, 3, INK); r(0, T + 26, W, 2, '#d0d4e0'); for (let i = 0; i < 5; i++) { r(cx + i * 4.4, T + 29, 4, this.ky - 40 - T - 29, i % 2 ? '#f0a0c0' : '#e080a8'); r(cx + i * 4.4, T + 29, 1, this.ky - 40 - T - 29, '#ffc4d8'); } r(cx + (this.F.left ? -1 : 22), T + 29, 1, this.ky - 40 - T - 29, INK); r(cx, this.ky - 41, 22, 1, INK);
    // one pipe across between the knobs, one up to the head
    const y = this.ky, pipe = (a, b, w, h) => { r(a - 1, b - 1, w + 2, h + 2, INK); r(a, b, w, h, '#a5a8b8'); if (w > h) { r(a, b, w, 1, '#e8ecf4'); r(a, b + h - 1, w, 1, '#8a8c9c'); } else r(a, b, 1, h, '#e8ecf4'); }; pipe(hx - 2, hy - 14, 4, y - hy + 14); this.pipes(c, 0, 0); r(hx - 2, hy - 14, 4, 6, '#a5a8b8'); poly(c, [[hx - 6, hy - 6], [hx + 6, hy - 6], [hx + 17, hy + 4], [hx + 17, hy + 6], [hx - 17, hy + 6], [hx - 17, hy + 4]], INK); poly(c, [[hx - 5, hy - 5], [hx + 5, hy - 5], [hx + 15, hy + 4], [hx - 15, hy + 4]], '#c8ccd8'); poly(c, [[hx - 5, hy - 5], [hx - 2, hy - 5], [hx - 9, hy + 4], [hx - 15, hy + 4]], '#f0f4fc'); r(hx - 15, hy + 4, 30, 1, '#8a8c9c');
    // the tub, with its near side cut away so you can see the water land: back edge, inside wall, floor, drain
    const t = this.tub, f = this.fl, B = G.bottom; r(0, t, W, H - t, INK); r(0, t + 1, W, 4, '#ffffff'); r(0, t + 4, W, 1, '#c8d2e2'); r(0, t + 5, W, H, '#dfe7f1'); r(0, t + 5, W, 2, '#b9c5d8'); for (let i = 0; i < 5; i++) r(0, f - 9 + i, W, 1, i % 2 ? '#dfe7f1' : '#d0dae8'); r(0, f - 4, W, H, '#eef3f9'); r(0, f - 5, W, 1, '#b9c5d8'); disc(c, hx + (this.F.left ? -38 : 38), f - 1, 5, 2, '#8a8c9c'); disc(c, hx + (this.F.left ? -38 : 38), f - 1, 4, 1.4, '#4a4658');
    if (L) for (let i = 0; i < L * 7; i++) r(4 + (i * 41) % (W - 10), t + 6 + (i * 7) % 5, 2 + i % 3, 1, '#c09a6a'); r(0, B - 4, W, 1, INK); r(0, B - 3, W, H, '#ffffff'); r(0, B - 1, W, H, '#dde4ee');
  }
  // from the riser out to each knob. dh, dc: how much that side is shaking
  pipes(c, dh, dc) { const y = this.ky, m = this.head[0]; for (const [k, d] of [['h', dh], ['c', dc]]) { const a = Math.min(m, this.kx[k]), w = Math.abs(this.kx[k] - m); c.fillStyle = INK; c.fillRect(a, y - 4 + d, w, 7); c.fillStyle = '#a5a8b8'; c.fillRect(a, y - 3 + d, w, 5); c.fillStyle = '#e8ecf4'; c.fillRect(a, y - 3 + d, w, 1); c.fillStyle = '#8a8c9c'; c.fillRect(a, y + 1 + d, w, 1); } c.fillStyle = INK; c.fillRect(m - 5, y - 6, 10, 11); c.fillStyle = '#c8ccd8'; c.fillRect(m - 4, y - 5, 8, 9); c.fillStyle = '#ffffff'; c.fillRect(m - 4, y - 5, 8, 1); }
  // the puddle lies flat on the floor of the tub and runs to the drain
  puddle(c, col) { const x = this.head[0], y = this.fl, w = 12 + this.pud * 30, d = this.F.left ? -1 : 1, dark = mixc(col, '#2a5a90', .35); disc(c, x + d * 4, y + .5, w + 1, 4.6 * Math.sqrt(this.pud) + 1, dark); disc(c, x + d * 4, y + .5, w, 4.6 * Math.sqrt(this.pud), col); const s = this.rm ? 0 : Math.round(Math.sin(this.t * 3) * 2); c.fillStyle = mixc(col, '#ffffff', .6); c.fillRect(Math.round(x - w * .5) + s, Math.round(y - 1), Math.round(w * .4), 1); c.fillRect(Math.round(x + w * .3) - s, Math.round(y + 2), Math.round(w * .3), 1); disc(c, x + d * 38, y - 1, 4, 1.4, '#4a4658'); }
  cross(c, x, y, a, col, broken) {      // a cross-shaped knob, turned
    const dark = mixc(col, '#342438', .3), lite = mixc(col, '#ffffff', .5); for (let i = 0; i < 4; i++) { if (broken && i === 1) continue; const q = a + i * Math.PI / 2, ux = Math.cos(q), uy = Math.sin(q), e = broken && i === 2 ? 8 : R0 - 3; for (const [w, k, l] of [[4.2, INK, e + 1], [3.1, i % 2 ? dark : col, e]]) poly(c, [[x - uy * w, y + ux * w], [x + ux * l - uy * w, y + uy * l + ux * w], [x + ux * l + uy * w, y + uy * l - ux * w], [x + uy * w, y - ux * w]], k); disc(c, x + ux * e, y + uy * e, 4.4, 4.4, INK); disc(c, x + ux * e, y + uy * e, 3.4, 3.4, broken && i === 2 ? dark : col); c.fillStyle = lite; c.fillRect(Math.round(x + ux * e) - 2, Math.round(y + uy * e) - 2, 2, 1); }
    disc(c, x, y, 7.4, 7.4, INK); disc(c, x, y, 6.4, 6.4, '#ffffff');
  }
  plate(c, k) { const s = this.sim, x = this.kx[k], y = this.ky; disc(c, x, y + 1, 19, 19, INK); disc(c, x, y + 1, 18, 18, '#dfe4ee'); disc(c, x, y + 2, 18, 17, '#b8c0d0'); disc(c, x, y + .5, 17.4, 17.2, '#e8edf5'); if (s.level) for (let i = 0; i < s.level * 4; i++) { c.fillStyle = '#c09a6a'; c.fillRect(Math.round(x + Math.cos(i * 2.1 + 1) * 15), Math.round(y + Math.sin(i * 2.1 + 1) * 15), 2, 1); } disc(c, x + 1, y + 3, 9, 9, '#a8b0c4'); }
  knob(c, k) {
    const s = this.sim, x = this.kx[k], y = this.ky, j = k === 'h' && this.jam > 0 && !this.rm ? Math.round(Math.sin(this.t * 80)) : 0; this.plate(c, k); if (k === 'h' && s.ph === 'on' && this.fresh > 0) { disc(c, x, y, 5, 5, INK); disc(c, x, y, 4, 4, '#8a8c9c'); return; }
    const old = k === 'h' && s.ph === 'off', up = k === 'h' && s.ph === 'on' ? Math.round((1 - s.a) * 5) : 0; if (up) { for (let i = 0; i < up + 3; i++) { c.fillStyle = i % 2 ? '#8a8c9c' : '#e8ecf4'; c.fillRect(x - 3, y + 7 - i, 6, 1); } } this.cross(c, x + j, y - up, this.ang[k] + .5, old ? '#b0a890' : k === 'h' ? '#f0705a' : '#5a9af0', old); text(c, k === 'h' ? 'H' : 'C', x + j + .5, y - up + 3, { px: 8.9, align: 'center', color: k === 'h' ? '#c03828' : '#2a5ac0' });
    if (s.ph === 'mix') { const n = 9, v = s[k]; for (let i = 0; i < n; i++) { const a = -Math.PI * .5 - (i - 4) * .3, on = i / (n - 1) <= v + .01 && v > .01; c.fillStyle = on ? (k === 'h' ? '#f0705a' : '#5a9af0') : '#9aa2b4'; c.fillRect(Math.round(x - 13 + i * 3), y - 25, 2, 3); } }
    // which way it goes
    if (s.ph !== 'mix' && k === 'h' && !(this.hold && !this.rm && this.t % .6 > .45)) { const d = s.ph === 'off' ? -1 : 1, off = this.rm ? 0 : this.t * 2 * d; for (const [o, col] of [[1, INK], [0, '#ffe04a']]) { for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + d * (i / 12 - .5) * 2.1; c.fillStyle = col; c.fillRect(Math.round(x + Math.cos(a) * 24) - 1 - o, Math.round(y + Math.sin(a) * 24) - 1 - o, 2 + 2 * o, 2 + 2 * o); } const a = -Math.PI / 2 + d * 1.15, ex = x + Math.cos(a) * 24, ey = y + Math.sin(a) * 24; poly(c, [[ex - 5 - o, ey - 1 - o], [ex + 5 + o, ey - 1 - o], [ex + d, ey + 5 + o * 2]], col); } }
  }
  gauge(c) {
    const s = this.sim, G = this.G, y = this.top + 7, x = 5, w = G.AW - 10, X = T => x + clamp((T - .08) / .84, 0, 1) * w, a = Math.round(X(.5 - s.q.w)), b = Math.round(X(.5 + s.q.w)), r = (p, q, e, f, k) => { c.fillStyle = k; c.fillRect(Math.round(p), Math.round(q), Math.round(e), Math.round(f)); };
    box(c, x - 1, y, w + 2, 11, '#fff'); r(x, y + 1, a - x, 9, '#7aa4f0'); r(b, y + 1, x + w - b, 9, '#f08a78'); r(a, y + 1, b - a, 9, '#c4e8b8'); r(a, y + 1, (b - a) * s.fill, 9, '#4fb35a'); r(a - 1, y + 1, 1, 9, INK); r(b, y + 1, 1, 9, INK); text(c, 'Cold', x + 4, y + 8, { px: 7.111, color: '#1a3070' }); text(c, 'Hot', x + w - 4, y + 8, { px: 7.111, align: 'right', color: '#701a10' }); { const m = Math.round((a + b) / 2), n = Math.ceil(c.measureText('Just right').width) + 6; box(c, m - Math.round(n / 2), y + 10, n, 12, '#eefae4'); text(c, 'Just right', m, y + 19, { px: 7.111, align: 'center', color: '#1f5a2c' }); }
    if (s.ph === 'mix') { const p = X(s.T); poly(c, [[p - 5, y - 4], [p + 5, y - 4], [p + 1, y + 3], [p - 1, y + 3]], INK); poly(c, [[p - 3, y - 3], [p + 3, y - 3], [p, y + 2]], '#ffe04a'); r(p - 1, y + 2, 2, 9, INK); }
  }
  show() {
    const s = this.sim; if (s.over || this.hold) return null; const arc = (k, d, n = 1) => { const P = [], x = this.kx[k], y = this.ky; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + d * i / 12 * Math.PI * 1.3 * n; P.push([x + Math.cos(a) * 13, y + Math.sin(a) * 13]); } return P; };
    if (s.ph === 'off') return { step: 'left', path: arc('h', -1), on: true }; if (s.ph === 'on') return { step: 'right', path: arc('h', 1), on: true }; if (s.flow() < .55 && !s.started) return { step: 'open', path: arc(s.h < .3 ? 'h' : 'c', -1), on: true }; return null;
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
