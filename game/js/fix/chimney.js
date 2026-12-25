// chimney: one file (Kip, thirteen repairs): Sawyer's chimney_sim.js (the rules) then chimney.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly, line } from './pix.js';
// Straight Up, the game itself with no pictures: bricks go back on a chimney one at a time. They swing while you carry them, they land with one end high, and the mortar dries while you're knocking them level.
// (Finch) longer, and it changes on the way up: the first row is calm, over the roof line the wind gets hold of whatever you're carrying (the weather vane swings round first),
// a pigeon likes to sit on a wet brick and tip it, and the last thing up is the cap, wide and heavy.
export const BH = 11, GAP = 1;
const A = [26, 26], B = [13, 26, 13], CAP = 60, LV = [{ rows: [A, B, A, B], dry: 6.5, tip: 3, swing: 2.4, par: 45, off: 3, blow: 800, calm: [1.2, 2.4], birds: 2 }, { rows: [A, B, A, B, A], dry: 5.8, tip: 3, swing: 2.8, par: 54, off: 3, blow: 880, calm: [1, 2.2], birds: 3 }, { rows: [B, A, B, A, B], dry: 5.2, tip: 3, swing: 3.1, par: 58, off: 3, blow: 950, calm: [.9, 2], birds: 3 }];
export const WARN = .8, BLOW = 1.2;

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.first = !!o.first; const q = this.q = LV[L], G = o.G || { AW: 130, AH: 281, top: 0, bottom: 281 }; this.G = G; this.t = 0; this.ev = []; this.over = false; this.m = Math.round(G.AW / 2); this.base = Math.round(G.bottom - 104); this.tray = [this.m, G.bottom - 54]; this.slots = [];
    // where every brick goes: middle x, middle y, how wide
    q.rows.forEach((R, j) => { const w = R.reduce((a, v) => a + v, 0) + GAP * (R.length - 1); let x = this.m - w / 2; const row = R.map(v => { const s = { x: x + v / 2, y: this.base - j * BH - BH / 2, w: v, row: j }; x += v + GAP; return s; }); this.slots.push(...(r() < .5 ? row : row.reverse())); }); this.bricks = this.slots.length; this.slots.push({ x: this.m, y: this.base - q.rows.length * BH - BH / 2, w: CAP, row: q.rows.length, cap: true });
    // the wind: d is which way, t runs up to WARN + BLOW. The birds: after which brick each one comes
    this.wind = null; this.nw = r.span(.4, 1); this.shoos = 0; this.birdAt = Array.from({ length: q.birds }, (_, i) => Math.min(this.bricks - 1, 2 + Math.floor((i + r.span(.2, .9)) * (this.bricks - 2) / q.birds))); this.bird = null; this.n = 0; this.set = []; this.c = null; this.wait = 0;
  }
  say(...e) { this.ev.push(e); }
  // the screen got shorter or taller: the board stays the same way off the bottom, and the chimney comes along as far as there's sky for it
  refit() { const G = this.G, top = this.slots[this.slots.length - 1].y - 20, d = Math.round(Math.max(G.bottom - 104 - this.base, Math.min(0, G.top + 38 - top))); this.tray[1] = G.bottom - 54; if (!d) return; this.base += d; for (const s of this.slots) s.y += d; if (this.c) this.c.y += d; }
  slot() { return this.slots[this.n]; }
  // carrying: the brick follows (x, y), a little behind, and swings
  take(x, y) { if (this.over || this.c || !this.slot() || this.wait > 0) return false; this.c = { x: this.tray[0], y: this.tray[1], vx: 0, tx: x, ty: y }; this.say('take'); return true; }
  carry(x, y) { if (this.c) { this.c.tx = x; this.c.ty = y; } }
  near() { const c = this.c, s = this.slot(); return c && s && Math.abs(c.x - s.x) < 11 && Math.abs(c.y - s.y) < 13; }
  drop() {
    const c = this.c, s = this.slot(); if (!c) return; if (!this.near()) { this.c = null; this.say('back'); return; } let e = c.x - s.x; if (Math.abs(e) < 1) e = 0; const T = this.q.tip, tilt = this.r.int(1, T) * (this.r() < .5 ? -1 : 1); this.set.push({ s, e: clamp(e, -9, 9), tilt, t: 0, dry: false, n: this.n }); this.n++; this.c = null; this.wait = .22; this.say('set', Math.abs(e), this.n - 1); if (this.birdAt.length && this.n >= this.birdAt[0] && !this.bird) { this.birdAt.shift(); this.bird = { st: 'in', t: 0, b: this.set[this.n - 1], side: this.r() < .5 ? -1 : 1 }; }
  }
  // off it goes. Nobody touches it, it just doesn't care for tapping
  shoo(self) { const B = this.bird; if (!B || B.st === 'off') return false; B.st = 'off'; B.t = 0; if (!self) this.shoos++; this.say('shoo', self ? 1 : 0); return true; }
  // knock an end down. side: -1 left, 1 right. tilt over 0 means the right end is high
  knock(b, side) { if (this.over || b.dry) return false; b.tilt = clamp(b.tilt - side, -4, 4); this.say('knock', b.tilt === 0 ? 1 : 0, b.n); return true; }
  step(dt) {
    if (this.over) return; this.t += dt; this.wait -= dt; const c = this.c; if (c) { const a = (c.tx - c.x) * 190 - c.vx * (30 - this.q.swing * 5.4); c.vx += a * dt; c.x += c.vx * dt; c.y += (c.ty - c.y) * Math.min(1, dt * 18); }
    // over the roof line it's windy. The vane turns first, then it blows, and it only matters if you've got something in your hands
    const w = this.wind, up = this.slot() && this.slot().row > 0; if (w) { const was = w.t; w.t += dt; if (was < WARN && w.t >= WARN) this.say('blow', w.d); if (c && w.t > WARN) c.vx += w.d * this.q.blow * (this.slot().cap ? .7 : 1) * Math.sin(Math.min(1, (w.t - WARN) / BLOW) * Math.PI) * dt; if (w.t > WARN + BLOW) { this.wind = null; this.nw = this.r.span(...this.q.calm); } } else if (up && (this.nw -= dt) < 0) { this.wind = { d: this.r() < .5 ? -1 : 1, t: 0 }; this.say('vane', this.wind.d); }
    // the pigeon: flies in to the brick you just set, sits on one end, and that end goes down a notch at a time
    const B = this.bird; if (B) { B.t += dt; if (B.st === 'in' && B.t > .9) { if (B.b.dry) this.shoo(true); else { B.st = 'sit'; B.t = 0; this.say('lands', B.b.n); } } else if (B.st === 'sit') { if (B.b.dry) this.shoo(true); else if (B.t > 1.3) { B.t = 0; if (Math.abs(B.b.tilt - B.side) < 4) B.b.tilt -= B.side; this.say('sinks', B.b.n); } } else if (B.st === 'off' && B.t > 1.2) this.bird = null; }
    for (const b of this.set) if (!b.dry) { b.t += dt; if (b.t > this.q.dry) { b.dry = true; if (b.tilt) this.say('dried', b.n); } }
    if (this.n >= this.slots.length && this.set.every(b => b.dry || !b.tilt)) { if ((this.end = (this.end || 0) + dt) > .5) { this.over = true; this.say('good'); } } else this.end = 0; if (this.t > this.q.par * 2 + 15 && !this.over) { this.over = true; this.c = null; this.say('bad'); }
  }
  score() {
    const n = this.slots.length, all = this.set.length === n, off = this.set.filter(b => Math.abs(b.e) > 1.6), tip = this.set.filter(b => b.tilt), slow = Math.max(0, this.t - this.q.par); let q = 100 - off.length * 3 - this.set.reduce((a, b) => a + Math.max(0, Math.abs(b.e) - 1.6) * this.q.off + Math.abs(b.tilt) * (b.dry || this.over ? 7 : 0), 0) - slow * 1.6; q = all ? Math.max(28, q) : this.set.length / n * 20;
    return done(q, this.level, 'The chimney', [['Bricks back up', Math.min(this.set.length, this.bricks) + ' of ' + this.bricks + (all ? ', and the cap' : '')], ['Sticking out', off.length ? '' + off.length : 'None'], ['Dried with an end up', tip.length ? '' + tip.length : 'None'], ['How long it took', Math.round(this.t) + ' seconds']], off.length + tip.length, { marks: { off: all && off.length > 0, tilt: all && tip.length > 0, slow: all && slow > 5, clean: all && !off.length && !tip.length } });
  }
}
// Straight Up. Brick, knock, brick, knock, before the mortar goes. (The game without pictures is chimney_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['brick_set_1', 'brick_set_2', 'brick_knock_1', 'brick_knock_2', 'scrape', 'setdown', 'birds_loop', 'wind_loop', 'pigeon_coo', 'flap', 'concrete_1', 'concrete_2', 'concrete_3', 'concrete_4', 'furnace_light_1', 'furnace_light_2', 'furnace_light_3'];
const PIGEON = art(['...##.....', '..#gg#....', '..#gwo#...', '..#vv#....', '.#gggg##..', '#ggggggg#.', '#gddddggd#', '.#gddgg##.', '..#####...', '...r.r....'], { '#': INK, g: '#8f96a8', d: '#6a7086', w: '#ffffff', o: '#f0a030', v: '#7a9a86', r: '#e0605a' });
const FLY = [art(['#d#....#d#', '#gd#..#dg#', '.#gd##dg#.', '..#gggg#..', '...#gg#...', '....#.....'], { '#': INK, g: '#8f96a8', d: '#6a7086' }), art(['....#.....', '..##gg##..', '.#gggggg#.', '#gd#gg#dg#', '#d#.##.#d#', '##......##'], { '#': INK, g: '#8f96a8', d: '#6a7086' })];      // the same pigeon as on the AC
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'chimney', title: 'Straight Up', kind: 'day', go: 'Pick up a brick', done: 'Straight as it gets', undone: 'Still a pile', ghost: true, best: BEST,
  blurb: 'The top of the chimney is a pile. It used to be a chimney.',
  steps: ['Drag each brick up to its spot. Let it stop swinging first.', 'Tap the high end to knock it level, before the mortar dries.', 'It gets windy up top. The cap goes on last.'],
  pause: "The mortar isn't drying while you're gone.",
};
const mix = (a, b, k) => { const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const RED = [['#c8664c', '#e08468', '#a04a3a'], ['#b85a48', '#d07860', '#904236'], ['#d07858', '#e89878', '#a85842']];
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.pt = {}; this.kn = {}; this.at = {}; }
  layout() { this.sim.refit(); }
  begin() { this.tell('start'); }
  // the brick rides over your thumb
  up2(y) { return y - 22; }
  brick(x, y) { let b = null, d = 99; for (const q of this.sim.set) { if (q.dry) continue; const dx = Math.max(0, Math.abs(x - q.s.x) - q.s.w / 2), dy = Math.max(0, Math.abs(y - q.s.y) - BH / 2), z = Math.hypot(dx, dy) - (q.tilt ? 3 : 0); if (dx < 7 && dy < 8 && z < d) { d = z; b = q; } } return b; }
  down(x, y) {
    const s = this.sim, G = this.G; if (s.over || y < this.top) return; const [tx, ty] = s.tray; if (Math.abs(x - tx) < 34 && Math.abs(y - ty) < 20) { if (s.take(x, ty)) { this.hold = { x, y, dy: ty - y }; this.drain(); } return; }
    const B = s.bird, P = this.perch(); if (P && Math.abs(x - P[0]) < 13 && y > P[1] - 20 && y < P[1] + 6) { s.shoo(); this.drain(); return; }
    const b = this.brick(x, y); if (b && B && B.st === 'sit' && B.b === b) { s.shoo(); this.drain(); return; } if (b) { const side = b.s.w < 20 && b.tilt ? Math.sign(b.tilt) : x < b.s.x + b.e ? -1 : 1; s.knock(b, side); this.kn[b.n] = [this.t, side]; this.drain(); } else this.miss = this.t;
  }
  // where the pigeon's feet are, while it sits
  perch() { const B = this.sim.bird; if (!B || B.st !== 'sit') return null; const b = B.b, up = Math.sign(b.tilt) === B.side ? Math.abs(b.tilt) * 1.7 : 0; return [b.s.x + b.e + B.side * (b.s.w / 2 - 5), b.s.y - BH / 2 - 1 - up]; }
  move(x, y) { const h = this.hold; if (!h) return; h.dy += (-22 - h.dy) * .2; this.sim.carry(x, y + h.dy); h.x = x; h.y = y; }
  up() { if (!this.hold) return; this.hold = null; this.sim.drop(); this.drain(); }
  hear([k, a, b]) {
    const s = this.sim, m = this.G.AW / 2, S = b != null && s.set[b]; if (k === 'take') { Snd.play('scrape', { vol: .3 }); buzz(8); }
    else if (k === 'back') { Snd.play('setdown', { vol: .4 }); this.pop('Over the dotted spot.', m, s.tray[1] - 18, '#ffe9a0', 1); }
    else if (k === 'set') { this.at[b] = this.t; { const n = this.r.pick([1, 2]); Snd.play('brick_set_' + n, { vol: n > 1 ? 1.2 : .7 }); }; Snd.play('concrete', { vol: .3 }); buzz(16); this.bits.burst(4, S.s.x + S.e, S.s.y + 6, () => ({ vx: this.r.span(-24, 24), vy: -12, g: 130, w: 2, h: 1, c: '#a8a4b0', life: .5 })); this.pop(a < 1 ? 'Dead on.' : a > 1.6 ? 'Sticks out a bit.' : 'Good.', m, Math.max(this.top + 20, s.slots[s.slots.length - 1].y - 24), a > 1.6 ? '#ffe9a0' : '#b8f0a8', .7); }
    else if (k === 'knock') { const n = this.r.pick([1, 2]); Snd.play('brick_knock_' + n, { vol: n > 1 ? .6 : 1.05 }); buzz(a ? 20 : 10); if (a) { this.pop('Level.', S.s.x, S.s.y - 14, '#b8f0a8', .6); } }
    else if (k === 'blow') { if (s.c) buzz([8, 30, 8]); }
    else if (k === 'lands') { Snd.play('pigeon_coo', { vol: .5 }); buzz(12); }
    else if (k === 'sinks') { const q = s.set[a]; Snd.play('concrete', { vol: .35 }); this.kn[a] = [this.t, 0]; if (!this.sat) { this.sat = 1; this.pop("It's tipping that one!", m, q.s.y - 22, '#ffe9a0', 1.1); } }
    else if (k === 'shoo') Snd.play('flap', { vol: .8 });
    else if (k === 'dried') { const S2 = s.set[a]; buzz([20, 20, 20]); this.pop('Dried crooked.', m, S2.s.y - 14, '#ffb0a0', 1.1); this.tell('dried'); }
    else if (k === 'good' || k === 'bad') { this.hold = null; this.outro = 3; this.endT = this.t; if (k === 'good') { Snd.play('furnace_light', { vol: .4, delay: .5 }); buzz([20, 40, 60]); this.pop("That's the top!", m, this.top + 12, '#b8f0a8', 1.8); } else this.pop('Too late for the mortar.', m, this.top + 12, '#ffb0a0', 1.8); this.tell(ENDS[s.score().fix], { now: true, stay: 3 }); }
  }
  step(dt) { const s = this.sim; if (this.hold) this.move(this.hold.x, this.hold.y); this.tick(dt); s.step(dt); this.drain(); if (!this.half && s.n >= s.slots.length / 2) { this.half = 1; if (!s.over) this.tell('half'); } const w = s.wind; Snd.loop('birds_loop', .16); Snd.loop('wind_loop', w && w.t > WARN && !s.over ? .3 : s.slot() && s.slot().row > 0 ? .1 : .05); }
  // ---------------------------------------------------------------- pictures
  draw(c) { const G = this.G, s = this.sim; this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); this.scene(c); const wet = s.set.find(b => !b.dry && b.tilt), w = s.wind, hint = s.over ? '' : s.bird && s.bird.st === 'sit' ? 'Tap the pigeon. It tips the brick.' : s.c && w ? w.t < WARN ? 'Wind coming. Watch the vane.' : 'Let it blow by.' : s.c && s.slot().cap && !s.near() ? "Last one. It's a heavy one." : s.c ? s.near() ? Math.abs(s.c.x - s.slot().x) < 1.6 ? 'Now.' : 'Let it settle.' : s.t < 9 ? 'Up to the dotted spot.' : '' : wet ? 'Tap the high end down.' : this.miss && this.t - this.miss < 1.4 && s.slot() ? 'Drag the brick from the board.' : s.t < 5 || this.idle > 3 ? s.slot() ? 'Drag the brick up.' : '' : ''; this.front(c, 'Straight Up', s.over ? 3 : Math.min(2, Math.floor(s.n / s.slots.length * 3)), hint); }
  one(c, x, y, w, tilt, k, wet, i) {
    // one brick, one end higher than the other, on its bed of mortar. y is its middle
    const cap = w > 40, C = cap ? ['#c8c4cc', '#eceaf0', '#9a96a4'] : RED[i % 3], h = BH - 2, x0 = Math.round(x - w / 2), top = Math.round(y - BH / 2), W = Math.round(w), up = j => Math.round(tilt * (j / (W - 1) - .5) * 1.7 + Math.abs(tilt) * .85), P = (a, b, q, e, K) => { c.fillStyle = K; c.fillRect(a, b, q, e); };
    if (wet != null) { const M = mix('#5e5a6c', '#d4d0d4', wet); for (let j = 0; j < W; j++) P(x0 + j, top + h - up(j), 1, 2 + up(j), M); }
    for (let j = -1; j <= W; j++) { const u = up(clamp(j, 0, W - 1)); P(x0 + j, top - 1 - u, 1, h + 2, INK); } for (let j = 0; j < W; j++) { const u = up(j); P(x0 + j, top - u, 1, h, j > W - 3 ? C[2] : C[0]); P(x0 + j, top - u, 1, 1, C[1]); P(x0 + j, top - u + h - 1, 1, 1, C[2]); if ((j * 7 + i * 5) % 11 === 0) P(x0 + j, top - u + 3 + (j % 4), 1, 1, j % 2 ? C[1] : C[2]); }
    if (cap) { const u = up(W >> 1), X = Math.round(x), Y = top - 1 - u; P(X - 9, Y - 10, 18, 11, INK); P(X - 8, Y - 9, 16, 9, '#d88a68'); P(X - 8, Y - 9, 4, 9, '#eca888'); P(X + 4, Y - 9, 4, 9, '#b06a4c'); P(X - 10, Y - 12, 20, 4, INK); P(X - 9, Y - 11, 18, 2, '#e89a78'); }      // the cap, with its clay pot
  }
  scene(c) {
    const s = this.sim, T = this.t, G = this.G, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, n = s.slot();
    for (const b of s.set) { const q = this.kn[b.n], a = q && T - q[0] < .09 ? 1 : 0, l = this.at[b.n] != null ? Math.max(0, 1 - (T - this.at[b.n]) / .09) * 3 : 0; this.one(c, b.s.x + b.e, b.s.y + a - l, b.s.w, b.tilt, 0, clamp(b.t / s.q.dry, 0, 1), b.n); }
    // the weather vane on the ridge: it swings round before the wind comes, and points where it will push. Then the wind itself
    const w = s.wind, V = this.F.left ? G.AW - 15 : 15, vy = s.base + 22, dir = w ? w.d : this.vd || 1; if (w) this.vd = w.d; const sh = w && !this.rm ? Math.round(Math.sin(T * 40)) : 0; r(V - 1, vy - 34, 3, 35, INK); r(V, vy - 33, 1, 34, '#9a98b0'); r(V - 4, vy - 2, 9, 3, INK); const K = w ? '#ffd84a' : '#c8c6d8'; for (const [o, k] of [[1, INK], [0, K]]) { r(V - 9 - o, vy - 31 + sh - o, 19 + 2 * o, 2 + 2 * o, k); poly(c, [[V + dir * (13 + o * 2), vy - 30 + sh], [V + dir * (7 - o), vy - 35 - o * 1.5 + sh], [V + dir * (7 - o), vy - 25 + o * 1.5 + sh]], k); } r(V - dir * 9 - 1, vy - 34 + sh, 3, 8, INK); r(V - dir * 9, vy - 33 + sh, 1, 6, K); disc(c, V + .5, vy - 37, 3, 3, INK); disc(c, V + .5, vy - 37, 2, 2, K);
    if (w && w.t > WARN && !s.over) for (let i = 0; i < 9; i++) { const q = this.rm ? (i * 47) % 130 : ((T * 170 + i * 53) % (G.AW + 50)) - 25, x = w.d > 0 ? q : G.AW - q, y = this.top + 14 + (i * 31) % Math.max(20, s.base - this.top - 4); r(x, y, 14 - i % 3 * 3, 1, '#ffffff'); if (i % 3 === 0) { r(x + (w.d > 0 ? 18 : -8), y + 5, 3, 2, '#8ab45a'); r(x + (w.d > 0 ? 19 : -7), y + 4, 1, 1, '#c8dc8a'); } }
    // which end is up, and how long the mortar has
    if (!s.over) for (const b of s.set) if (!b.dry && b.tilt) { const x = b.s.x + b.e + Math.sign(b.tilt) * (b.s.w / 2 - 3), y = b.s.y - BH / 2 - Math.abs(b.tilt) * 1.7 - 4 - (this.rm ? 0 : Math.floor(T * 6) % 3), hot = b.t > s.q.dry - 1.6, K = hot && (this.rm || Math.floor(T * 8) % 2) ? '#ff6a50' : '#ffe04a'; poly(c, [[x, y + 2], [x - 6, y - 6], [x + 6, y - 6]], INK); poly(c, [[x, y], [x - 4, y - 5], [x + 4, y - 5]], K); }
    if (n && !s.over) { const near = s.near() && Math.abs(s.c.x - n.x) < 1.6, x0 = Math.round(n.x - n.w / 2), y0 = Math.round(n.y - BH / 2), K = near ? '#8ae07a' : this.rm || Math.floor(T * 3) % 2 ? '#ffffff' : '#ffe04a'; r(x0, y0 + BH - 3, n.w, 2, '#5e5a6c'); for (let i = 0; i < n.w; i += 4) { r(x0 + i, y0 - 1, 2, 1, K); r(x0 + i, y0 + BH - 2, 2, 1, K); } for (let i = 0; i < BH - 1; i += 4) { r(x0 - 1, y0 + i, 1, 2, K); r(x0 + n.w, y0 + i, 1, 2, K); } }
    // the board with the next brick on it, and how many more
    const [tx, ty] = s.tray; r(tx - 34, ty + 8, 68, 7, INK); r(tx - 33, ty + 9, 66, 5, '#c8925a'); r(tx - 33, ty + 9, 66, 1, '#e8b884'); r(tx - 26, ty + 15, 4, 8, INK); r(tx + 22, ty + 15, 4, 8, INK); if (n && !s.over && !s.c) this.one(c, tx, ty + 2, n.w, 0, 0, null, s.n); for (let i = s.n + 1, k = 0; i < s.slots.length; i++, k++) { if (s.slots[i].cap) { r(tx + 20, ty + 1, 13, 7, INK); r(tx + 21, ty + 2, 11, 5, '#c8c4cc'); r(tx + 24, ty - 5, 6, 7, INK); r(tx + 25, ty - 4, 4, 5, '#d88a68'); continue; } const w = s.slots[i].w > 20 ? 8 : 4; r(tx - 32 + (k % 3) * 7, ty + 4 - Math.floor(k / 3) * 5, w > 5 ? 6 : 4, 4, INK); r(tx - 31 + (k % 3) * 7, ty + 5 - Math.floor(k / 3) * 5, w > 5 ? 4 : 2, 2, RED[i % 3][0]); }
    const B = s.bird; if (B) { const f = FLY[this.rm ? 0 : Math.floor(T * 9) % 2], b = B.b, X = b.s.x + b.e + B.side * (b.s.w / 2 - 5), Y = b.s.y - BH / 2; if (B.st === 'in') { const k = clamp(B.t / .9, 0, 1); put(c, f, X - 5 + (1 - k) * 80 * B.side, Y - 9 - (1 - k * k) * 46, B.side > 0); } else if (B.st === 'sit') { const p = this.perch(); put(c, PIGEON, p[0] - 5, p[1] - 9 - (!this.rm && T * 1.5 % 2 < .3 ? 1 : 0), B.side > 0); } else put(c, f, X - 5 + B.t * 60 * B.side, Y - 12 - B.t * 70, B.side < 0); }
    if (s.c && n) { const q = s.c, a = clamp(q.vx * .02, -3, 3); line(c, [[q.x, q.y + 6], [this.hold ? this.hold.x : q.x, (this.hold ? this.hold.y : q.y + 20) - 4]], INK); this.one(c, q.x, q.y, n.w, this.rm ? 0 : a, 0, null, s.n); }
    if (s.over && this.endT && s.set.length === s.slots.length) { const e = T - this.endT, y = s.slots[s.slots.length - 1].y - BH / 2 - 2, sx = s.set[s.set.length - 1].e; if (e > .4) { if (!this.rm) for (let i = 0; i < 5; i++) { const q = ((e * .5 + i / 5) % 1); c.globalAlpha = (1 - q) * .8; disc(c, s.m + sx + Math.sin(q * 7 + i) * 5 + q * 12, y - 14 - q * 46, 3 + q * 6, 3 + q * 5, '#f0eef6'); } else disc(c, s.m + 4, y - 24, 6, 5, '#f0eef6'); c.globalAlpha = 1; } }
  }
  back(c) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), L = s.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, B = s.base, m = s.m, rf = B + 22, S = [['#9ad4ec', '#c4e8f4'], ['#a8c8e8', '#c8dcf0'], ['#a0a8c8', '#bcc0d8']][L];
    r(0, 0, Wd, Hh, S[0]); r(0, rf - 44, Wd, 44, S[1]); for (const [x, y] of [[22, t + 26], [108, t + 48]]) { disc(c, x, y, 14, 5, '#ffffff'); disc(c, x + 5, y - 4, 7, 5, '#ffffff'); } for (let i = 0; i < 6; i++) { const x = i * 26 + 4; disc(c, x, rf + 4, 16, 14 + (i % 3) * 5, i % 2 ? '#6aa06a' : '#5a9060'); }
    r(0, rf - 1, Wd, Hh, INK); r(0, rf, Wd, Hh, '#7a5a78'); for (let j = 0, y = rf; y < Hh; y += 9, j++) { r(0, y + 8, Wd, 1, '#54405c'); for (let x = (j % 2) * 8 - 8; x < Wd; x += 16) { r(x, y, 1, 8, '#54405c'); r(x + 1, y, 15, 1, '#8e6c8c'); if ((x * 3 + j * 7) % 7 < 1 + L) r(x + 2, y + 1, 12, 6, '#6c4e6c'); } }
    // what's left standing, and the bits that came off
    for (let j = 0; j < 3; j++) { const R = j % 2 ? [26, 26] : [13, 26, 13], w = R.reduce((a, v) => a + v, 0) + R.length - 1; let x = m - w / 2; r(m - w / 2 - 1, B + j * BH - 1, w + 2, BH + 1, '#b4b0b8'); for (const v of R) { this.one(c, x + v / 2, B + j * BH + BH / 2, v, 0, 0, null, j * 2 + v); x += v + 1; } } r(m - 30, B + 3 * BH - 1, 60, 4, INK); r(m - 29, B + 3 * BH, 58, 2, '#9a98a8'); r(m - 28, B - 2, 55, 2, '#5e5a6c'); for (let i = 0; i < 5 + L * 4; i++) { const x = (i * 41 + 8) % (Wd - 6), y = rf + 30 + (i * 17) % 46; if (Math.abs(x - m) > 38) { r(x - 1, y - 1, 6, 4, INK); r(x, y, 4, 2, RED[i % 3][0]); } }
  }
  show() { const s = this.sim; if (s.over || this.hold) return null; const P = this.perch(); if (P) return { step: 'shoo', id: 'bird', tap: true, wait: 1.2, path: [[P[0], P[1] - 4]] }; const w = s.set.find(b => !b.dry && b.tilt); if (w) return { step: 'knock', id: 'k' + w.n + w.tilt, tap: true, wait: 1.2, path: [[w.s.x + w.e + Math.sign(w.tilt) * (w.s.w / 2 - 3), w.s.y]] }; const n = s.slot(); if (!n) return null; return { step: 'brick', id: 'b' + s.n, wait: s.n ? 3 : 1, path: [[s.tray[0], s.tray[1]], [n.x, n.y + 22]] }; }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
