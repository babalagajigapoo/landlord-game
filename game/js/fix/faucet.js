// Dripping Faucet. Take it apart onto a towel, find the washer that matches the old one, and put it back the way it was. Sometimes a cat helps.
// (The game without pictures is faucet_sim.js)
import { Job, art, put, BEST, STRIP, clamp, ease, INK, Snd, buzz, text, box, spr } from './repair.js';
import { lerp, sheet } from './frame.js';
import { disc, rim, poly, line } from './pix.js';
import { Sim } from './faucet_sim.js';
export { Sim } from './faucet_sim.js';
export const SOUNDS = ['drip', 'drip2', 'drip3', 'wrench', 'wrench2', 'set_down_1', 'press', 'click', 'clunk', 'tapwater', 'squirt', 'squirt2', 'meow_B', 'plop', 'cutlery_1', 'tap_metal_1', 'tap_metal_2', 'tap_metal_3', 'ting_ceramic_1', 'ting_ceramic_2', 'ting_ceramic_3', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); await sheet('pets', 'assets/sprites/pets'); };
export const info = {
  id: 'faucet', title: 'Dripping Faucet', kind: 'day', go: 'Take it apart', done: 'No more drip', ghost: true, best: BEST,
  blurb: "The washer's worn out, and it's under everything else.",
  steps: ['Take it apart. Remember the order: the round ones roll.', 'New washer, same size as the old one. Then put it all back.'],
  pause: 'The towel stays where it is.',
};
// how tall each piece is on the faucet, and its picture
const P1 = { '#': INK, a: '#e8ecf4', b: '#c8ccd8', c: '#8a8c9c', y: '#f0c04a', Y: '#fff0a0', o: '#c08a2a', r: '#e0483a', R: '#ff8a76', d: '#a82e2a', k: '#4a4658', w: '#ffffff', g: '#6a6c7c' };
const PIC = {
  handle: art(['....##########....', '..##aaaaaaaaaa##..', '.#aaaaabbbbbbbcc#.', '#aaRRbbbbbbbbbccc#', '#aRrrrbbbbbbbbccc#', '#abrrbbbbbbbbbccc#', '.##bbbbbbbbbbcc##.', '...##bbbbbbcc##...', '.....#bbbbcc#.....', '.....#bbbbcc#.....', '.....########.....'], P1),
  nut: art(['.##############.', '#YYyyyyyyyyyyoo#', '#Yyy#yyyyyy#yoo#', '#Yyy#yyyyyy#yoo#', '#Yyy#yyyyyy#yoo#', '#yyy#yyyyyy#ooo#', '.##############.'], P1),
  // the second one of each: the nut with a slot across it instead of four lines, the ring with a light stripe round it
  nut2: art(['.##############.', '#YYyyyyyyyyyyoo#', '#Yyyyyy##yyyyoo#', '#Yyy########yoo#', '#Yyyyyy##yyyyoo#', '#yyyyyyyyyyyooo#', '.##############.'], P1),
  ring: art(['.############.', '#RrrrrrrrrrDd#', '#rrrrrrrrrrdd#', '#rrrrrrrrrddd#', '.############.'], Object.assign({ D: '#c03828' }, P1)),
  ring2: art(['.############.', '#RrrrrrrrrrDd#', '#wwwwwwwwwwaa#', '#rrrrrrrrrddd#', '.############.'], Object.assign({ D: '#c03828' }, P1)),
  cap: art(['.############.', '#BbbbbbbbbbEe#', '#bbbbbbbbbbee#', '#bbbbbbbbbeee#', '.############.'], { '#': INK, B: '#a8d0ff', b: '#5a9af0', E: '#4a80d0', e: '#3a6ac0' }),
  stem: art(['....####....', '....#ac#....', '....#ac#....', '..###ac###..', '..#aabbcc#..', '..########..', '..#aabbcc#..', '..########..', '..#aabbcc#..', '..########..', '..#aabbcc#..', '.##########.', '.#aabbbbcc#.', '.##########.'], P1),
  spring: art(['.##########.', '#aabbbbbbcc#', '.#########..', '...#######..', '#aabbbbbbcc#', '.#########..', '...#######..', '#aabbbbbbcc#', '.##########.'], P1),
};
const TALL = { washer: 4, handle: 10, nut: 6, nut2: 6, ring: 4, ring2: 4, cap: 4, stem: 13, spring: 8 }, WIDE = [[7.5, 9, 10.5], [8, 9, 10], [8, 9, 10]], CHECK = .85;      // CHECK: hold a piece still over the faucet this long and you can see whether it sits

const s_drip = v => v.sim.ph !== 'water' && !(v.sim.over && v.sim.leak < 0) && v.dy == null && v.dripT < .8 && !v.w1;      // the next drop is getting fat
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.layout(); this.pos = {}; this.where = []; this.wet = 0; this.dripT = 1; this.lift = 0; this.slide = this.sim.towel.map(() => [0, 0]); this.cat = null; this.squirts = []; }
  layout() {
    const G = this.G, x = Math.max(0, G.bottom - G.top - 226); this.top = G.top + 17 + STRIP; this.tw = [4, G.bottom - 57 - Math.round(x * .25), G.AW - 8, 42]; this.sink = this.tw[1] - 27 - Math.round(x * .2); this.cx = this.F.left ? 84 : 46; this.base = this.sink - 22 - Math.round(x * .1); this.land = this.sink + 18; this.tray = [this.F.left ? 4 : G.AW - 46, this.top + 24 + Math.round(x * .2), 42, 66];
  }
  rows() { return this.sim.n - 1 > 6 ? 2 : 1; }
  slot(i) { const [x, y, w] = this.tw, n = this.sim.n - 1, R = this.rows(), m = Math.ceil(n / R), j = Math.floor(i / m); return [x + (i % m + .5) * w / m, R > 1 ? y + 16 + j * 16 : y + 31]; }      // middle of the bottom of a piece
  up_(i) { let y = this.base; for (let k = 0; k < i; k++) y -= TALL[this.sim.stack[k]] + this.gap(k); return y; }      // the bottom of the i'th piece on the faucet
  gap(k) { const s = this.sim; if (s.ph === 'apart') return 0; return s.stack[k] && s.stack[k] !== s.order[k] ? 3 : 0; }      // the wrong piece doesn't go down all the way
  newAt(i) { const [x, y, w] = this.tray; return [x + w / 2, y + 23 + i * 18]; }
  begin() { Snd.play('drip'); this.tell('start'); }
  onBtn() { const [x, y, w] = this.tray; return [x - 2, y + 22, w + 4, 24]; }
  down(x, y) {
    const s = this.sim; if (s.over || s.ph === 'water') return; if (s.full()) { const [a, b, w, h] = this.onBtn(); if (x > a - 3 && x < a + w + 3 && y > b - 4 && y < b + h + 4) { this.hold = { btn: true }; Snd.play('tap_metal', { vol: .7 }); return; } }
    const T = this.up_(s.stack.length); if (s.stack.length && Math.abs(x - this.cx) < 18 && y > T - 10 && y < this.base + 8) { const p = s.top(); this.hold = { p, from: 'stack', x0: x, y0: y, dx: this.cx - x, dy: this.up_(s.stack.length - 1) - y, x, y }; Snd.play(p === 'nut' || p === 'stem' ? 'wrench' : 'click', { vol: .5 }); buzz(8); return; }
    if (s.ph !== 'build') return; const [tx, ty, tw, th] = this.tw; if (y > ty - 6) { let best = null, d = 16; s.towel.forEach((p, i) => { if (!p) return; const [a, b] = this.slot(i), q = Math.hypot(x - a, this.rows() > 1 ? (y - b + 7) * 1.2 : 0); if (q < d) { d = q; best = i; } }); if (best != null) { const [a, b] = this.slot(best); this.hold = { p: s.towel[best], from: 'towel', i: best, x0: x, y0: y, dx: a - x, dy: b - y, x, y }; Snd.play('press', { vol: .4 }); buzz(6); } return; }
    if (s.used == null && !s.stack.length) for (let i = 0; i < 3; i++) { const [a, b] = this.newAt(i); if (Math.abs(x - a) < 22 && Math.abs(y - b) < 10) { this.hold = { p: 'washer', from: 'new', i, x0: x, y0: y, dx: a - x, dy: b + 2 - y, x, y }; Snd.play('press', { vol: .4 }); buzz(6); } }
  }
  move(x, y) { const h = this.hold; if (!h || h.btn) return; h.x = x; h.y = y; if (Math.hypot(x - h.x0, y - h.y0) > 5) h.moved = true; const o = this.over_(); if (o !== h.over) { h.over = o; h.ot = 0; h.oy = y; if (o) { buzz(6); Snd.play('click', { vol: .25 }); } } }
  // near enough to the top of the faucet to go on
  over_() { const h = this.hold; if (!h || h.btn || h.from === 'stack' || !h.moved) return false; const x = h.x + h.dx, y = h.y + h.dy - 8, T = this.up_(this.sim.stack.length); return Math.abs(x - this.cx) < 19 && y > T - 34 && y < this.base + 6; }
  up(x, y, lost) {
    const h = this.hold, s = this.sim; if (!h) return; const o = this.over_(); this.hold = null; if (h.btn) { const [a, b, w, q] = this.onBtn(); if (!lost && x > a - 5 && x < a + w + 5 && y > b - 6 && y < b + q + 6) { s.water(); this.drain(); } return; }
    if (lost || !h.moved) return; if (h.from === 'stack') { if (Math.hypot(x - h.x0, y - h.y0) > 12) { s.off(); this.fly = { p: h.p, x: h.x + h.dx, y: h.y + h.dy, t: 0 }; } this.drain(); return; }
    if (o) { s.on(h.p, h.i); this.drain(); } else if (h.from === 'new') Snd.play('set_down_1', { vol: .3 });
  }
  // two places on the towel trade what's on them, and each piece slides over from where it was
  trade(a, b, rolls) { const [x1, y1] = this.slot(a), [x2, y2] = this.slot(b), s = this.sim; this.slide[b] = [x1 - x2, y1 - y2, rolls]; this.slide[a] = s.towel[a] ? [x2 - x1, y2 - y1, 0] : [0, 0]; if (this.fly && rolls) this.fly = null; }
  hear([k, a, b]) {
    const s = this.sim; if (k === 'off') { Snd.play('set_down_1', { vol: .6 }); this.flyTo = this.slot(b); buzz(10); }
    else if (k === 'old') { Snd.play('plop', { vol: .5 }); this.flyTo = null; buzz(10); this.pop('There it is. All worn out.', this.cx, this.base - 26, '#ffe9a0', 1.5); }
    else if (k === 'back') { Snd.play('set_down_1', { vol: .5 }); this.flyTo = null; }
    else if (k === 'on') { if (b) { Snd.play('clunk', { vol: .5 }); Snd.play('ting_ceramic', { vol: .3 }); buzz(14); } else { Snd.play('cutlery_1', { vol: .5 }); buzz([12, 30, 12]); if (!this.toldGap && s.level < 2) { this.toldGap = 1; this.pop('It sits up a bit.', this.cx, this.up_(s.stack.length) - 8, '#ffb0a0', 1.5); } } }
    else if (k === 'cat') { this.cat = { t: 0 }; Snd.play('meow_B', { vol: .7 }); this.tell('cat', { now: true }); }
    else if (k === 'paw') { Snd.play('cutlery_1', { vol: .6 }); buzz([12, 20, 12]); this.trade(a, b, 0); if (this.hold && this.hold.from === 'towel') { this.hold = null; } }
    else if (k === 'roll') { this.trade(a, b, 1); Snd.play('cutlery_1', { vol: .35 }); buzz(8); if (!this.toldRoll) { this.toldRoll = 1; const [x, y] = this.slot(b); this.pop('It rolled!', x, y - 14, '#ffe9a0', 1); } }
    else if (k === 'catgone') this.cat = null;
    else if (k === 'water') { this.w1 = this.w0 = this.wv = 0; Snd.play('tapwater', { vol: .8 }); if (a >= 0) { Snd.play('squirt', { vol: .8, delay: .35 }); Snd.play('squirt2', { vol: .7, delay: .8 }); } }
    else if (k === 'leak') { this.shake = .15; buzz([30, 30, 30]); this.pop(a === 0 && s.bad() < 0 ? 'Wrong size washer.' : 'It came out right there.', this.cx, this.top + 16, '#ffb0a0', 1.8); this.tell('leak', { now: true }); }
    else if (k === 'dry') { this.outro = 2.8; this.dryT = this.t + .5; Snd.play('ting_metal'); this.pop('No drip.', this.cx + (this.F.left ? -30 : 30), this.sink - 30, '#b8f0a8', 1.6); this.tell('good', { now: true, stay: 2.4 }); }
    else if (k === 'flood' || k === 'quit') { this.outro = 2.4; this.tell('bad', { now: true, stay: 2.4 }); }
  }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); for (const q of this.slide) { const k = Math.pow(q[2] ? .012 : .02, dt); q[0] *= k; q[1] *= k; if (Math.abs(q[0]) + Math.abs(q[1]) < .6) q[0] = q[1] = 0; } if (this.hold && this.hold.over) { const h = this.hold, was = h.ot; h.ot += dt; if (was < CHECK && h.ot >= CHECK) { const ok = h.p === 'washer' || s.fits(h.p); Snd.play(ok ? 'click' : 'cutlery_1', { vol: .35 }); buzz(ok ? 10 : [8, 20, 8]); } } if (this.fly) { this.fly.t += dt * 5; if (this.fly.t >= 1) this.fly = null; } if (s.catAt != null && s.catAt > 0) { this.cs = (this.cs || 0) + dt; if (this.cs > .3) { this.cs = 0; } }
    // it drips until it doesn't: a bead swells at the spout, lets go, and rings where it lands
    const fallTo = this.land - this.spout()[1]; if (s.ph !== 'water' && !(s.over && s.leak < 0)) { this.dripT -= dt; if (this.dripT < 0 && this.dy == null) { this.dy = 0; this.dv = 0; this.dripT = 1.5; } if (this.dy != null) { this.dv += 300 * dt; this.dy += this.dv * dt; if (this.dy > fallTo) { this.dy = null; this.ring = 0; Snd.play(this.r.pick(['drip', 'drip2', 'drip3']), { vol: .3 }); } } } else this.dy = null; if (this.ring != null && (this.ring += dt * 2.4) > 1) this.ring = null;
    // the front end of the water falls, and so does its tail when it's shut off
    const run = s.ph === 'water' && s.wt < 1.75 || s.over && s.leak === -1 && this.t < (this.dryT || 0); if (run) { this.wv = (this.wv || 40) + 320 * dt; this.w1 = Math.min(fallTo, (this.w1 || 0) + this.wv * dt); this.w0 = 0; this.tv = 40; } else if (this.w1) { this.tv = (this.tv || 40) + 320 * dt; this.w0 = (this.w0 || 0) + this.tv * dt; if (this.w0 >= this.w1) { this.w1 = 0; this.w0 = 0; this.wv = 0; } }
    const hits = this.w1 >= fallTo && this.w0 < fallTo; this.pool = clamp((this.pool || 0) + (hits ? dt * 2 : -dt * .7), 0, 1); if (hits) { const r = this.r; if (r() < dt * 46) this.bits.add({ x: this.spout()[0] + r.span(-2, 2), y: this.land - 1, vx: r.span(12, 38) * r.pick([-1, 1]), vy: r.span(-46, -18), g: 230, w: r.pick([1, 1, 2]), h: 1, c: r.pick(['#ffffff', '#d8f2ff', '#8fd0f0']), life: .38 }); }
    if (s.ph === 'water' && s.leak >= 0 && s.wt > .3) { const y = this.up_(s.leak) + 1; this.bits.burst(3, this.cx, y, () => { const r = this.r; return { vx: r.span(40, 120) * r.pick([-1, 1]), vy: r.span(-90, 10), g: 260, w: 2, h: 1, c: r.pick(['#8fd0f0', '#d8f2ff', '#5ab0e0']), life: .7 }; }); }
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(), h = this.hold; this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy); this.body(c); const on = h && h.over && !h.btn, N = s.stack.length;
    s.stack.forEach((p, i) => { if (h && h.from === 'stack' && i === N - 1 && h.moved) return; this.piece(c, p, this.cx, this.up_(i), { size: s.ph === 'apart' ? s.size : s.used, old: s.ph === 'apart', tilt: this.gap(i) }); });
    this.water(c);
    this.counter(c); s.towel.forEach((p, i) => { if (!p || (h && h.from === 'towel' && h.i === i && h.moved)) return; const [x, y] = this.slot(i); if (this.fly && this.fly.p === p) return; const q = this.slide[i], [u, w] = this.rm ? [0, 0] : q, far = Math.abs(u) + Math.abs(w); this.piece(c, p, x + u, y + w - (q[2] ? 0 : far * .15), { roll: q[2] && far > 2 && !this.rm ? u / 5 : 0 }); });
    if (this.fly) { const f = this.fly, k = ease.out(f.t), to = this.flyTo || (f.p === 'washer' && s.old ? this.oldAt() : [f.x, f.y]); this.piece(c, f.p, lerp(f.x, to[0], k), lerp(f.y, to[1], k) - Math.sin(k * Math.PI) * 8, { size: s.size, old: f.p === 'washer' }); }
    if (this.cat && s.catAt >= 0) { const d = this.F.left ? -1 : 1, x = lerp(d > 0 ? -26 : G.AW + 2, d > 0 ? G.AW + 2 : -26, clamp(s.catAt, 0, 1)), y = this.tw[1] - 2; c.save(); spr(c, 'pets', `${this.who === 'hannah' ? 'hannah_cat' : 'cat_black'}_walk_${d > 0 ? 'right' : 'left'}_` + Math.floor(this.t * 6) % 2, Math.round(x), y, { w: 36, h: 36 }); c.restore(); }
    if (on) {      // held over the faucet: this is how it would sit
      const T = this.up_(N), set = h.ot >= CHECK, ok = !set || h.p === 'washer' || s.fits(h.p), t = ok ? 0 : 3; this.piece(c, h.p, this.cx + (ok || this.rm ? 0 : Math.round(Math.sin(this.t * 22) * .8)), T - (set ? 0 : 3), { size: h.from === 'new' ? s.news[h.i] : s.used, tilt: t }); if (!ok) { c.fillStyle = '#e0382c'; for (const g of [-1, 1]) for (let i = 0; i < 3; i++) c.fillRect(this.cx + g * (11 + i * 3) - 1, T - 2, 2, 1); }
    } else if (h && h.moved && !h.btn) { this.piece(c, h.p, h.x + h.dx, h.y + h.dy - 8, { size: h.from === 'new' ? s.news[h.i] : s.ph === 'apart' ? s.size : s.used, old: s.ph === 'apart' }); }
    c.restore(); if (s.full() && !s.over && s.ph !== 'water') this.button(c, 'Water on', ...this.onBtn(), { beat: true, px: 8.9 });
    const hint = s.over ? '' : h && h.p && h.moved ? (on && h.ot >= CHECK && !(h.p === 'washer' || s.fits(h.p)) ? 'It rocks. That one goes somewhere else.' : on && s.stack.length < 3 ? 'Hold it still a second to see if it sits.' : '') : s.ph === 'apart' ? s.stack.length === s.n ? 'Pull the top piece off, onto the towel.' : s.stack.length > 2 ? 'Next one. Remember the order.' : 'Down to the bottom of it.' : s.full() ? s.level === 0 && s.bad() >= 0 ? 'Something sits up a bit.' : 'Try the water.' : s.used == null && !s.stack.length ? 'Which new washer matches the old one?' : 'Put it back the way it was.'; this.front(c, 'Dripping Faucet', s.over && s.leak < 0 ? 3 : s.full() || s.ph === 'water' ? 2 : s.ph === 'build' ? 1 : 0, hint);
  }
  spout() { return [this.cx + (this.F.left ? -31 : 31), this.base + 7]; }
  // water out of a tap: a smooth rope at the top that thins as it speeds up, then goes ragged and comes apart, and splashes where it lands
  water(c) {
    const [x, y] = this.spout(), L = this.land, n = L - y, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), w, h); }, T = this.rm ? 0 : this.t;
    if (this.pool > .05) { const w = 6 + this.pool * 17; disc(c, x, L, w + 1, 1 + this.pool * 2.6, '#5aa8d8'); disc(c, x, L, w, this.pool * 2.6, '#a8dcf4'); if (!this.rm) for (let i = 0; i < 2; i++) { const k = (T * 1.7 + i * .5) % 1; c.globalAlpha = 1 - k; r(x - 4 - k * (w - 6), L, 3, 1, '#ffffff'); r(x + 2 + k * (w - 6), L, 3, 1, '#ffffff'); c.globalAlpha = 1; } }
    if (this.w1 > 0) for (let j = Math.floor(this.w0); j < this.w1; j++) {
      const u = j / n, s = j - Math.floor(T * 95), h = v => { const q = Math.sin(v * 12.9898) * 43758.5453; return q - Math.floor(q); };
      if (u < .55) { const w = u < .16 ? 6 : 5; r(x - 3, y + j, w, 1, '#4a9ed4'); r(x - 2, y + j, w - 2, 1, '#8fd0f0'); r(x - 1, y + j, 1, 1, h(Math.floor(s / 5)) > .3 ? '#ffffff' : '#d8f2ff'); }
      else { const g = Math.floor(s / 3), o = Math.round((h(g) - .5) * 3 * (u - .4) * 2), gap = h(g + .5) < (u - .55) * .9; if (!gap) { r(x - 3 + o, y + j, 5, 1, '#6ab8e4'); r(x - 2 + o, y + j, 3, 1, '#c4eafa'); } const e = Math.round(3 + (u - .5) * 5); if (h(g + .2) > .62) r(x - e - 1, y + j, 1, 1, '#a8dcf4'); if (h(g + .8) > .62) r(x + e - 1, y + j, 1, 1, '#a8dcf4'); } }
    if (this.w1 >= n && this.w0 < n) { const w = this.rm ? 1 : Math.floor(T * 14) % 2; r(x - 6 - w, L - 2, 3, 1, '#ffffff'); r(x + 3 + w, L - 2, 3, 1, '#ffffff'); r(x - 4, L - 3 - w, 2, 2, '#ffffff'); r(x + 2, L - 4 + w, 2, 2, '#ffffff'); r(x - 5, L - 1, 10, 2, '#ffffff'); }
    if (s_drip(this)) { const k = clamp(1 - this.dripT / .8, 0, 1), h = Math.round(1 + k * 3); r(x - 1.5, y, 3, h, '#4a9ed4'); r(x - .5, y, 1, Math.max(1, h - 1), '#d8f2ff'); } if (this.dy != null) { r(x - 1.5, y + this.dy, 3, 4, '#4a9ed4'); r(x - .5, y + this.dy - 1, 1, 4, '#d8f2ff'); } if (this.ring != null) { const w = 2 + this.ring * 7; c.globalAlpha = 1 - this.ring; r(x - w - 1, L, 3, 1, '#ffffff'); r(x + w - 1, L, 3, 1, '#ffffff'); r(x - w / 2, L - 1, Math.round(w), 1, '#ffffff'); r(x - w / 2, L + 1, Math.round(w), 1, '#8ab4d0'); c.globalAlpha = 1; }
  }
  oldAt() { const [x, y, w] = this.tray; return [x + w / 2, y + 9]; }
  washer(c, x, y, size, old) { const w = WIDE[this.sim.level][size == null ? 1 : size]; disc(c, x, y - 2, w + 1, 4.6, INK); disc(c, x, y - 2.5, w, 3.6, old ? '#5a5a66' : '#3f8a5a'); disc(c, x, y - 3, w - 1, 2.6, old ? '#7a7a86' : '#6ac088'); disc(c, x, y - 2.5, w - 4.5, 1.6, INK); if (old) { c.fillStyle = INK; c.fillRect(Math.round(x - w + 1), Math.round(y - 4), 2, 1); c.fillRect(Math.round(x + w - 4), Math.round(y - 2), 3, 1); c.fillRect(Math.round(x + 1), Math.round(y), 1, 1); } }
  piece(c, p, x, y, o = {}) { const t = o.tilt ? 3 : 0; if (t) { c.fillStyle = INK; c.fillRect(Math.round(x) - 3, Math.round(y) - 3, 6, 4); } if (p === 'washer') return this.washer(c, x, y - t, o.size, o.old); const I = PIC[p]; c.save(); if (o.roll) { c.translate(Math.round(x), Math.round(y - I.height / 2)); c.rotate(Math.round(o.roll / (Math.PI / 4)) * Math.PI / 4); c.drawImage(I, -Math.floor(I.width / 2), -Math.floor(I.height / 2)); c.restore(); return; } if (t && !this.rm) { c.translate(Math.round(x), Math.round(y - t)); c.transform(1, .09, 0, 1, 0, 0); put(c, I, -I.width / 2, -I.height + 1); } else put(c, I, x - I.width / 2, y - t - I.height + 1); c.restore(); }
  body(c) {      // the faucet itself, standing on the back of the sink
    const x = this.cx, y = this.base, d = this.F.left ? -1 : 1, X = q => x + d * q, P = (A, k) => poly(c, A.map(([a, b]) => [X(a), y + b]), k), f = this.sink - y + 2;
    // the spout: out of the body, over, and down. What you see at the end is the open mouth, and that's where the water comes from
    P([[8, 1], [12, -4], [30, -7], [36, -4], [37, 1], [37, 8], [25, 8], [25, 4], [14, 9], [8, 12]], INK); P([[8, 2], [12, -3], [30, -6], [35, -3], [36, 1], [36, 5], [26, 5], [26, 2], [14, 7], [8, 10]], '#c8ccd8'); P([[9, 1], [12, -3], [30, -6], [34, -3.5], [30, -4], [13, -1]], '#ffffff'); P([[33, -2], [35, -2], [36, 1], [36, 5], [33, 5]], '#9a9cac'); P([[25, 5], [37, 5], [37, 8], [25, 8]], INK); P([[26, 5], [36, 5], [36, 7], [26, 7]], '#e8ecf4');
    P([[-13, 0], [13, 0], [13, f], [-13, f]], INK); P([[-12, 1], [12, 1], [12, f], [-12, f]], '#c8ccd8'); P([[-10, 1], [-6, 1], [-6, f], [-10, f]], '#f0f4fc'); P([[8, 1], [12, 1], [12, f], [8, f]], '#9a9cac'); P([[-17, f - 4], [17, f - 4], [17, f], [-17, f]], INK); P([[-16, f - 3], [16, f - 3], [16, f - 1], [-16, f - 1]], '#dfe4ee'); disc(c, x, y, 12.5, 3, INK); disc(c, x, y, 11.5, 2.2, '#6a6c7c');
  }
  back(c) {
    const G = this.G, W = Math.ceil(G.AW) + 1, H = Math.ceil(G.AH) + 1, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, T = this.top, S = this.sink, L = this.sim.level; r(0, 0, W, H, '#f0dcb8'); for (let y = T, k = 0; y < S; y += 10, k++) for (let x = -(k % 2) * 8; x < W; x += 16) { r(x + 1, y + 1, 15, 9, '#fbeed0'); r(x + 1, y + 9, 15, 1, '#dcc49a'); }
    // the window over the sink. It's open, which is how the cat got in
    const wx = this.F.left ? G.AW - 52 : 8, wy = T + 3, wh = Math.min(38, this.base - 62 - T); if (wh > 16) { box(c, wx, wy, 44, wh, '#ffffff'); r(wx + 3, wy + 3, 38, wh - 6, '#9ad4f4'); r(wx + 3, wy + wh - 9, 38, 6, '#7ac06a'); r(wx + 8, wy + 7, 12, 3, '#ffffff'); r(wx + 21, wy + 3, 2, wh - 6, '#ffffff'); }
    if (L) { r(this.cx + 14, S - 3, 9, 2, '#b08a5a'); r(this.cx - 20, S - 2, 5, 1, '#b08a5a'); if (L === 2) { r(W - 24, S - 24, 15, 9, '#d8b888'); line(c, [[W - 20, S - 24], [W - 16, S - 18], [W - 17, S - 12]], '#8a6a44'); } }
    // the tray of new washers, with the old one on top to hold them against
    const [x, y, w, h] = this.tray; box(c, x, y, w, h + 6, '#e8b474'); r(x + 1, y + 1, w - 2, 1, '#fbd9a0'); r(x + 2, y + 13, w - 4, h - 9, '#fff6de');
    // the sink
    r(0, S, W, H, INK); r(0, S + 1, W, H, '#f4f6fa'); poly(c, [[14, S + 6], [G.AW - 14, S + 6], [G.AW - 22, S + 23], [22, S + 23]], '#a8b2c6'); poly(c, [[16, S + 8], [G.AW - 16, S + 8], [G.AW - 23, S + 23], [23, S + 23]], '#d4dae6'); r(G.AW / 2 - 5, S + 18, 10, 3, '#6a6c7c');
  }
  counter(c) {
    const [x, y, w, h] = this.tw, s = this.sim, H = Math.ceil(this.G.AH) + 1, r = (a, b, e, f, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(e), Math.round(f)); }; r(0, y - 5, 140, H, INK); r(0, y - 4, 140, H, '#b87a48'); r(0, y - 4, 140, 1, '#e0a870'); for (let i = 0; i < 4; i++) r(i * 37 + 9, y + h + 4 + i % 2 * 4, 20, 1, '#9a6238');
    box(c, x, y, w, h, '#7ec4e0'); r(x + 1, y + 1, w - 2, 1, '#c0ecfa'); r(x + 1, y + h - 5, w - 2, 2, '#ffffff'); r(x + 1, y + 4, w - 2, 1, '#ffffff'); const n = s.n - 1, R = this.rows(), m = Math.ceil(n / R); for (let i = 1; i < m; i++) for (let j = 8; j < h - 5; j += 3) r(x + i * w / m, y + j, 1, 1, '#4a94b4');
    if (s.ph !== 'apart') { const [a, b] = this.oldAt(); if (!(this.fly && this.fly.p === 'washer' && this.fly.t < 1 && !this.flyTo)) this.washer(c, a, b + 2, s.size, true); } if (s.used == null) for (let i = 0; i < 3; i++) { if (this.hold && this.hold.from === 'new' && this.hold.i === i && this.hold.moved) continue; const [a, b] = this.newAt(i); this.washer(c, a, b + 2, s.news[i]); }
  }
  show() {
    const s = this.sim; if (s.over || this.hold || s.ph === 'water') return null; if (s.full()) { const [a, b, w, h] = this.onBtn(); return { step: 'water', tap: true, wait: 4, path: [[a + w / 2, b + h / 2]] }; } const y = this.up_(s.stack.length) + 6; if (s.ph === 'apart') { const i = s.towel.indexOf(null), [a, b] = i < 0 ? this.oldAt() : this.slot(i); return { step: 'off', path: [[this.cx, y], [a, b - 8]] }; }
    return null;      // which washer and which piece is the whole game: the hand keeps out of it
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
