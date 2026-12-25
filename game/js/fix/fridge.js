// Humming Fridge. It shakes so hard it walks across the kitchen. Raise and lower its four feet until the bubble sits in the middle. (The game without pictures is fridge_sim.js)
import { Job, art, put, BEST, STRIP, clamp, INK, Snd, buzz, text, box } from './repair.js';
import { disc, rim, poly, line } from './pix.js';
import { Sim } from './fridge_sim.js';
export { Sim } from './fridge_sim.js';
export const SOUNDS = ['fridge_hum', 'bump', 'bump2', 'bump3', 'clunk', 'plates_1', 'thump2', 'fridge_rattle_1', 'fridge_rattle_2', 'fridge_rattle_3', 'fridge_rattle_4', 'fridge_shut_1', 'fridge_shut_2', 'fridge_shut_3', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'fridge', title: 'Humming Fridge', kind: 'day', go: 'Get down there', done: 'It stays put', ghost: true, best: BEST,
  blurb: 'It hums so hard it walks. Yesterday it was by the other wall.',
  steps: ['Slide a foot up to raise that corner, down to lower it.', 'Get the bubble in the middle before everything slides off the top.'],
  pause: 'The fridge waits. It could use the rest.',
};
const TOP = {
  cereal: art(['.########.', '#yyyyyyyy#', '#yrrrrrry#', '#yrwwwwry#', '#yrrrrrry#', '#yyyyyyyy#', '#yyoooyyy#', '#yowwwoyy#', '#yyoooyyy#', '#yyyyyyyy#', '#########.'], { '#': INK, y: '#ffd84a', r: '#e0483a', w: '#fff', o: '#c08a2a' }),
  plant: art(['...##.##...', '..#gg#gg#..', '.#gGg#gGg#.', '.#ggg#ggg#.', '..#gg#gg#..', '...#####...', '..#rrrrr#..', '..#rrrrd#..', '...#rrd#...', '...#####...'], { '#': INK, g: '#4fa850', G: '#9ae07a', r: '#d8784a', d: '#a85030' }),
  bowl: art(['##..........##', '#w##########b#', '#bwbbbbbbbbbb#', '.#bwbbbbbbbd#.', '..#bbbbbbdd#..', '...########...'], { '#': INK, b: '#5a9af0', w: '#d0e6ff', d: '#3a6ac0' }),
  radio: art(['.........#....', '........#.....', '.############.', '#kkkkkkkkkkkk#', '#kwgwgkkyyyyk#', '#kgwgwkkkkkkk#', '#kwgwgkkrkbkk#', '#kkkkkkkkkkkk#', '.############.'], { '#': INK, k: '#7a5a8a', w: '#e8dcf4', g: '#4a3458', y: '#ffe9a0', r: '#f0705a', b: '#6ad0c0' }),
  cookies: art(['...####...', '..#rrrr#..', '.########.', '#wwwwwwww#', '#wboobowb#', '#wobboobw#', '#wbobbobw#', '#wwwwwwww#', '.########.'], { '#': INK, r: '#e0483a', w: '#d8f0f4', b: '#a86a3a', o: '#7a4a24' }),
};
const REACH = 26;      // art pixels of thumb from all the way in to all the way out, each way

export class View extends Job {
  constructor(sim, F) { super(sim, F, 2); this.layout(); this.fallen = []; this.mess = []; this.ang = 0; this.jit = 0; this.lvl = [0, 0]; }
  layout() { const G = this.G, x = Math.max(0, G.bottom - G.top - 226); this.top = G.top + 17 + STRIP; this.pan = G.bottom - 92 - Math.round(x * .3); this.floor = this.pan - 9; this.cx = G.AW / 2; this.feet = [[20, this.pan + 66 + x * .3], [G.AW - 20, this.pan + 66 + x * .3], [20, this.pan + 25 + x * .08], [G.AW - 20, this.pan + 25 + x * .08]].map(p => p.map(Math.round)); this.lv = [Math.round(G.AW / 2), Math.round(this.pan + 45 + x * .18)]; this.half = 24; this.tall = Math.min(70, this.floor - this.top - 26); }
  begin() { Snd.play('fridge_hum', { vol: .5 }); this.tell('start'); }
  footAt(i) { const [x, y] = this.feet[i]; return [x, y - this.sim.f[i] * 9]; }
  down(x, y) { const s = this.sim; if (s.over || y < this.pan) return; let b = null, d = 24; for (let i = 0; i < 4; i++) { const [a, e] = this.footAt(i), q = Math.hypot(x - a, y - e); if (q < d) { d = q; b = i; } } if (b == null) return; this.hold = { i: b, y, f: s.f[b], n: 0 }; s.held = b; buzz(6); Snd.play('fridge_rattle', { vol: .3 }); }
  move(x, y) { const h = this.hold, s = this.sim; if (!h || s.over) return; if (h.f == null) { h.f = s.f[h.i]; h.y = y; } const was = s.f[h.i]; s.turn(h.i, h.f + (h.y - y) / REACH - was); const d = Math.abs(s.f[h.i] - was); h.n += d; if (h.n > .12) { h.n = 0; buzz(5); } this.drain(); }
  up() { this.hold = null; this.sim.held = null; }
  hear([k, a, b]) {
    const s = this.sim; if (k === 'stop') { if (this.t > (this.stopT || 0)) { this.stopT = this.t + .5; Snd.play('clunk', { vol: .5 }); buzz(14); } if (this.hold) { this.hold.f = s.f[a]; } }
    else if (k === 'bump') { this.shake = .3; Snd.play('fridge_shut', { vol: .9 }); Snd.play('plates_1', { vol: .5 }); buzz([40, 30, 40]); this.pop('BUMP!', this.X() + a * 30, this.floor - 40, '#ffb0a0'); this.tell('walk', { now: true }); }
    else if (k === 'kick') { this.shake = .22; Snd.play('fridge_shut', { vol: .8 }); Snd.play('clunk', { vol: .5 }); buzz([30, 20, 30]); this.pop('It kicked!', this.X(), this.floor - this.tall - 26, '#ffe9a0'); if (this.hold) { this.hold.f = null; } }
    else if (k === 'fall') { const I = TOP[a]; this.fallen.push({ id: a, x: this.X() + b * this.half, y: this.floor - this.tall - 6, vx: b * 24, vy: -30, r: 0 }); this.tell('fall', { now: s.fell === 1 }); buzz(16); }
    else if (k === 'level') { this.outro = 2.4; Snd.play('ting_metal'); this.pop('Level.', this.lv[0], this.lv[1] - 20, '#b8f0a8', 1.6); this.tell('good', { now: true, stay: 2.4 }); }
    else if (k === 'quit') { this.outro = 2.4; this.tell('bad', { now: true, stay: 2.4 }); }
  }
  X() { return this.cx + this.sim.pos * (this.cx - this.half - 15); }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); const sh = s.over && s.ok > 0 ? 0 : s.shaking(); this.jit += dt * 34; Snd.loop('fridge_hum', s.over ? 0 : .15 + sh * .5); const T = s.tilt(); for (const i of [0, 1]) this.lvl[i] += (T[i] - this.lvl[i]) * Math.min(1, dt * 9); if (sh > .3 && !s.over) { if (this.t > (this.kn || 0)) { this.kn = this.t + .34 - sh * .12; Snd.play('fridge_rattle', { vol: .12 + sh * .16 }); } if (!this.told && s.walked > .12) { this.told = 1; this.tell('walk'); } }
    for (const f of this.fallen) { f.vy += 380 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += dt * 5; if (f.y > this.floor + 2) { f.y = this.floor + 2; this.mess.push(f); Snd.play(f.id === 'bowl' ? 'plates_1' : 'thump2', { vol: .7 }); buzz(18); this.bits.burst(8, f.x, f.y, () => ({ vx: this.r.span(-50, 50), vy: this.r.span(-70, -20), g: 240, w: 2, h: 2, c: { cereal: '#ffd84a', plant: '#7a5234', bowl: '#5a9af0', radio: '#7a5a8a', cookies: '#a86a3a' }[f.id], life: .7 })); } } this.fallen = this.fallen.filter(f => !this.mess.includes(f));
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy); this.fridge(c); for (const f of this.mess) { const I = TOP[f.id]; c.save(); c.translate(Math.round(f.x), Math.round(f.y - I.width / 2 + 4)); c.rotate(Math.PI / 2); put(c, I, -I.width / 2, -I.height / 2); c.restore(); } for (const f of this.fallen) { const I = TOP[f.id]; c.save(); c.translate(Math.round(f.x), Math.round(f.y - 5)); c.rotate(Math.round(f.r / (Math.PI / 4)) * Math.PI / 4); put(c, I, -I.width / 2, -I.height / 2); c.restore(); } c.restore(); this.panel(c);
    const near = s.top.some(o => !o.out && Math.abs(o.x) > .78), r = s.q.rock < 5 && s.rock() > s.q.rock, hint = s.over ? '' : !s.touched ? 'Slide a foot up or down.' : near ? "Something's about to slide off." : Math.hypot(...s.tilt()) < s.q.ring && r ? "One foot isn't touching the floor." : s.level_() ? 'Keep it there.' : this.idle > 3 ? 'The bubble goes to the high side.' : ''; this.front(c, 'Humming Fridge', s.over && s.ok ? 2 : s.touched ? 1 : 0, hint);
  }
  back(c) {
    const G = this.G, W = Math.ceil(G.AW) + 1, H = Math.ceil(G.AH) + 1, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, T = this.top, F = this.floor, L = this.sim.level; r(0, 0, W, H, '#bcd8b0'); for (let y = T; y < F; y += 8) for (let x = (y - T) / 8 % 2 * 8; x < W; x += 16) { r(x + 3, y + 3, 2, 2, '#d8ecc8'); }
    r(0, F - 6, W, 6, INK); r(0, F - 5, W, 5, '#fbf7ee'); r(0, F, W, H, '#e8c890'); for (let x = 0; x < W; x += 16) r(x, F + 1, 8, 9, '#d0a868'); r(0, F, W, 1, INK);
    // a cabinet on one side, the table on the other. That's what it walks into
    box(c, -2, F - 34, 13, 35, '#d89a5a'); r(-2, F - 36, 15, 4, INK); r(-2, F - 35, 14, 2, '#f4f0e4'); r(7, F - 24, 2, 5, INK); const t = G.AW - 12; r(t, F - 30, 14, 4, INK); r(t + 1, F - 29, 14, 2, '#f0a860'); r(t + 4, F - 26, 4, 27, INK); r(t + 5, F - 26, 2, 26, '#c07a40');
    // where it's supposed to be
    r(this.cx - 26, F - 6 - this.tall * .0 - 66 < T ? T + 4 : F - 72, 0, 0, INK); if (L) { for (let i = 0; i < 6 + L * 5; i++) r(this.cx - 40 + i * 6, F + 5 + i % 3, 5, 1, '#8a6238'); }
    // the picture on the wall, crooked by now
    { const w = L * .08, P = (a, b, k) => poly(c, [[-a, -b], [a, -b], [a, b], [-a, b]].map(([e, f]) => [24 + e * Math.cos(w) - f * Math.sin(w), T + 18 + e * Math.sin(w) + f * Math.cos(w)]), k); P(12, 10, INK); P(11, 9, '#f0c04a'); P(8, 6, '#f4a0b8'); disc(c, 24, T + 19, 4, 4, '#ffe9a0'); }
    // the board you work on: a look underneath
    const P = this.pan; r(0, P, W, H, INK); r(0, P + 1, W, H, '#3a4478'); r(0, P + 1, W, 1, '#6a76b0'); const q = this.feet; r(q[0][0], q[2][1] - 1, q[1][0] - q[0][0], 2, '#2a3260'); r(q[0][0], q[0][1] - 1, q[1][0] - q[0][0], 2, '#2a3260');
  }
  fridge(c) {
    const s = this.sim, sh = s.over && s.ok > 0 ? 0 : s.shaking(), F = this.floor, j = this.rm ? 0 : Math.round(Math.sin(this.jit) * sh * 2.4), h = this.half, H = this.tall, lean = this.lvl[0] * -7, back = this.lvl[1] * 2, x = Math.round(this.X()) + j, r = (a, b, w, q, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(q)); }, Y = a => -a / h * lean * -1 * .5;      // the high side is drawn higher
    const at = (a, b) => [x + a - (lean * b / H) * -.5, F - 5 - b + a / h * lean * .5]; const P = (A, k) => poly(c, A.map(([a, b]) => at(a, b)), k); disc(c, x, F + 2, h + 3, 3, '#a8804c');
    for (const g of [-1, 1]) { const [a, b] = at(g * (h - 6), 0), i = g < 0 ? 0 : 1, f = s.f[i], up = s.q.rock < 5 && s.rock() > s.q.rock && s.loose() === i; r(a - 2, b, 4, F + 1 - b - (up ? 2 : 0), INK); r(a - 4, F - (up ? 2 : 0), 8, 2, INK); r(a - 3, F - (up ? 2 : 0), 6, 1, '#c8ccd8'); }
    P([[-h - 1, -1], [h + 1, -1], [h + 1, H + 1], [-h - 1, H + 1]], INK); P([[-h, 0], [h, 0], [h, H], [-h, H]], '#7ab8a8'); P([[-h, 0], [-h + 3, 0], [-h + 3, H], [-h, H]], '#b8e4d4'); P([[h - 5, 0], [h, 0], [h, H], [h - 5, H]], '#5a9a8c'); P([[-h, H * .66], [h, H * .66], [h, H * .66 + 1.6], [-h, H * .66 + 1.6]], INK); for (const [a, b, q] of [[h - 10, H * .72, 10], [h - 10, H * .4, 14]]) { P([[a - 1, b - 1], [a + 3, b - 1], [a + 3, b + q + 1], [a - 1, b + q + 1]], INK); P([[a, b], [a + 2, b], [a + 2, b + q], [a, b + q]], '#e8ecf4'); }
    for (const [a, b, k] of [[-13, H * .5, '#ffd84a'], [-6, H * .34, '#f0705a'], [-15, H * .24, '#6aa8f0'], [-9, H * .82, '#ffc4d8']]) P([[a, b], [a + 6, b], [a + 6, b + 5], [a, b + 5]], k); if (s.level > 0) P([[-h + 1, 2], [-h + 9, 2], [-h + 5, 7], [-h + 1, 11]], '#a87048'); if (s.level > 1) P([[4, 2], [h - 6, 2], [h - 9, 6], [9, 5]], '#a87048');
    for (const o of s.top) { if (o.out) continue; const I = TOP[o.id], [a, b] = at(o.x * (h - 2), H), n = Math.abs(o.x) > .78 && !this.rm ? Math.round(Math.sin(this.t * 24)) : 0; put(c, I, a - I.width / 2 + n, b - I.height); }
    if (sh > .25 && !s.over) for (const g of [-1, 1]) for (let i = 0; i < Math.ceil(sh * 3); i++) { const q = this.rm ? 0 : Math.round(Math.sin(this.jit * .5 + i)); r(x + g * (h + 5 + i * 3) + q, F - 40 - i * 3, 1, 10 + i * 4, '#ffffff'); }
  }
  panel(c) {
    text(c, 'Back', this.G.AW / 2, this.pan + 10, { px: 7.111, align: 'center', color: '#aab4e8' }); text(c, 'Front', this.G.AW / 2, this.G.bottom - 5, { px: 7.111, align: 'center', color: '#aab4e8' });
    const s = this.sim, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, [lx, ly] = this.lv, R = 21, up = s.q.rock < 5 && s.rock() > s.q.rock ? s.loose() : -1; disc(c, lx, ly, R + 3, R + 3, INK); disc(c, lx, ly, R + 2, R + 2, '#d8a83a'); disc(c, lx, ly, R, R, INK); disc(c, lx, ly, R - 1, R - 1, '#a8e060'); rim(c, lx, ly, R - 1, R - 1, 2, 3, '#d4f490'); const q = Math.max(4, s.q.ring * 20 + 5.5), on = s.level_(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; c.fillStyle = on ? '#ffffff' : '#2a5a20'; c.fillRect(Math.round(lx + Math.cos(a) * q), Math.round(ly + Math.sin(a) * q), 1, 1); } const j = this.rm || s.over ? 0 : Math.sin(this.jit) * s.shaking(), m = Math.hypot(...this.lvl), k = Math.min(1, m) / (m || 1) * 16.5, bx = lx + this.lvl[0] * k + j, by = ly - this.lvl[1] * k; disc(c, bx, by, 4.6, 4.6, '#5a9a30'); disc(c, bx, by, 3.8, 3.8, '#f4ffd8'); r(bx - 2, by - 2, 2, 1, '#ffffff');
    if (s.ok > 0 && !s.over) { const n = Math.round(clamp(s.ok / s.q.stay, 0, 1) * 24); for (let i = 0; i < n; i++) { const a = -1.571 + i / 24 * 6.283; r(lx + Math.cos(a) * (R + 1) - 1, ly + Math.sin(a) * (R + 1) - 1, 2, 2, '#ffffff'); } }
    for (let i = 0; i < 4; i++) { const [x, y0] = this.feet[i], [, y] = this.footAt(i), h = this.hold && this.hold.i === i, sp = Math.round(s.f[i] * 30); r(x - 3, y0 - 17, 6, 34, INK); for (let k2 = 0; k2 < 32; k2++) r(x - 2, y0 - 16 + k2, 4, 1, (k2 + sp + 90) % 3 ? '#a5a8b8' : '#6a6c7c'); box(c, x - 12, y - 6, 24, 12, h ? '#ffe04a' : '#f0a83a'); r(x - 11, y - 5, 22, 2, '#ffe9a0'); r(x - 11, y + 3, 22, 2, '#c07a20'); for (let k2 = 0; k2 < 5; k2++) { const a = ((k2 * 5 + sp * .6) % 22 + 22) % 22; r(x - 11 + a, y - 5, 1, 10, '#c07a20'); } if (!h) { for (let k2 = 0; k2 < 3; k2++) { r(x - k2, y - 11 + k2, 1 + 2 * k2, 1, '#ffffff'); r(x - k2, y + 10 - k2, 1 + 2 * k2, 1, '#ffffff'); } } if (up === i && (this.rm || this.t * 4 % 2 < 1.2)) { r(x - 13, y0 + 18, 26, 1, '#ff8a76'); text(c, 'Loose', x, y0 + (i > 1 ? 24.5 : 24.5), { px: 7.111, align: 'center', color: '#ffb0a0' }); } }
  }
  show() { const s = this.sim; if (s.over || this.hold) return null; const [x, y] = s.tilt(), i = [0, 1, 2, 3].map(k => [k, (k % 2 ? -x : x) + (k > 1 ? -y : y)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0], [a, b] = this.footAt(i[0]); return { step: 'foot', path: [[a, b], [a, clamp(b - Math.sign(i[1]) * 14, this.feet[i[0]][1] - 14, this.feet[i[0]][1] + 14)]] }; }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
