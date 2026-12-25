// Clogged Toilet. Push the plunger down slow, pull it up hard, and wait for the water to go down before it goes over. (The game without pictures is plunger_sim.js)
import { Job, art, put, BEST, STRIP, clamp, ease, INK, Snd, buzz, text, box } from './repair.js';
import { lerp } from './frame.js';
import { disc, poly } from './pix.js';
import { Sim, TOUCH, THINGS } from './plunger_sim.js';
export { Sim } from './plunger_sim.js';
export const SOUNDS = ['gurgle', 'plop2', 'squirt', 'squirt2', 'flush_B', 'toilet_lid_1', 'pop_A_1', 'pop_A_2', 'drip', 'plunge_down', 'plunge_pull', 'splash_floor', 'rubber_1', 'rubber_2', 'rubber_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'plunger', title: 'Clogged Toilet', kind: 'day', go: 'Get the plunger', done: 'It goes down now', ghost: true, best: BEST,
  blurb: 'Something went down there that was not supposed to.',
  steps: ["Push down slow. Pull up hard. It's way down there.", 'Every pull brings the water up. Let it drain before it goes over.'],
  pause: 'The water waits for you.',
};
const ITEM = {
  duck: art(['...###....', '..#yyy#...', '..#y#y#o#.', '..#yyy#oo#', '#..#yy###.', '##yyyyyy#.', '#yyyddyy#.', '#yyyyyyy#.', '.#######..'], { '#': INK, y: '#ffd84a', d: '#e0a020', o: '#f2813a' }),
  remote: art(['.#####.', '#ddrdd#', '#ddddd#', '#dgdgd#', '#ddddd#', '#dgdgd#', '#ddddd#', '#dgdgd#', '#ddddd#', '#dbdbd#', '.#####.'], { '#': INK, d: '#4a4658', r: '#e0382c', g: '#c8ccd8', b: '#4a90e0' }),
  spoon: art(['.###........', '#www#.......', '#wgw########', '#wgwwwwwwww#', '#wgw########', '.###........'], { '#': INK, w: '#e8ecf4', g: '#a5a8b8' }),
  sponge: art(['.#########.', '#yyyyyyyyy#', '#yoyyyoyyy#', '#yyyoyyyoy#', '#ggggggggg#', '#ggggggggg#', '.#########.'], { '#': INK, y: '#ffd86a', o: '#d8a02a', g: '#4a9a58' }),
  glasses: art(['.####....####.', '#bbbb####bbbb#', '#bwbb#..#bwbb#', '#bbbb#..#bbbb#', '.####....####.'], { '#': INK, b: '#a8d8f0', w: '#ffffff' }),
  potato: art(['...#####..', '..#ttttt#.', '.#tttdttt#', '#ttttttttt', '#tdtttttd#', '#ttttttt#.', '.##ttt##..', '...###....'], { '#': INK, t: '#c89a5a', d: '#8a6234' }),
}, HINT = { duck: '#ffd84a', remote: '#8a8c9c', spoon: '#e8ecf4', sponge: '#4a9a58', glasses: '#a8d8f0', potato: '#c89a5a' };
export const TRAVEL = 40;

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.at = 0; this.wave = 0; this.wv = 0; this.puddle = 0; this.layout(); }
  layout() { const G = this.G, x = Math.max(0, G.bottom - G.top - 226); this.top = G.top + 17 + STRIP; this.floor = G.bottom - 38 - Math.round(x * .3); this.deep = G.bottom - 12;      // deep: the middle of the pipe under the floor, where it goes off to the side
    this.cx = Math.round(G.AW / 2) - (this.F.left ? -8 : 8); this.rimY = this.floor - 64; this.bot = this.rimY + 42; this.gripY = this.rimY - 74 - Math.round(Math.min(10, x * .2)); }
  // where the thing is: 0 in the pipe under the floor, 1 at the bottom of the bowl
  spot(k) { const L = 15, top = this.bot - 3, n = L + this.deep - top, u = clamp(k, 0, 1) * n, d = this.F.left ? -1 : 1; return u < L ? [this.cx + d * (L - u), this.deep] : [this.cx, this.deep - (u - L)]; }
  // the rubber cup: where its bottom edge is, and how squashed it is
  cup() { const p = this.sim.p; return [this.bot - 1 - clamp((TOUCH - p) / TOUCH, 0, 1) * 20, clamp((p - TOUCH) / (1 - TOUCH), 0, 1)]; }
  shaft() { return this.gripY + this.sim.p * TRAVEL; }
  waterY(l = this.sim.high()) { return this.bot - 4 - clamp(l, 0, 1.05) * (this.bot - 4 - this.rimY); }
  half(y) { const k = clamp((y - this.rimY) / (this.bot - this.rimY), 0, 1); return 33 - 19 * Math.pow(k, 2.2); }      // half the bowl's width at a height
  begin() { Snd.play('toilet_lid_1', { vol: .7 }); Snd.play('gurgle', { vol: .4, delay: .3 }); this.tell('start'); }
  down(x, y) { const s = this.sim; if (s.over || s.out || Math.abs(x - this.cx) > 22 || y < this.top || y > this.bot + 6) return; this.hold = { y0: y, p0: s.p }; s.held = true; buzz(6); Snd.play('rubber', { vol: .25 }); }
  move(x, y) { const h = this.hold; if (h) this.sim.set(h.p0 + (y - h.y0) / TRAVEL); }
  up() { if (this.hold) { this.hold = null; this.sim.held = false; } }      // it stays wherever you left it
  hear([k, a, b]) {
    const s = this.sim;
    if (k === 'touch') { Snd.play('plunge_down', { vol: .6 }); Snd.play('rubber', { vol: .5 }); this.wv += 8; }
    else if (k === 'splash') { Snd.play('squirt', { vol: .7 }); Snd.play('plop2', { vol: .6 }); buzz([20, 30, 30]); this.shake = .2; this.wv += 30; this.splash(14, 90); this.pop('Too fast!', this.cx, this.rimY - 14, '#ffb0a0'); if (s.splashes === 1 || s.splashes === 3) this.tell('splash'); }
    else if (k === 'pull') { const good = a > .55; Snd.play('plunge_pull', { vol: .4 + .5 * a }); Snd.play(good ? 'pop_A_1' : 'plop2', { vol: .35 + .4 * a }); buzz(good ? [30, 20, 50] : 14); this.wv -= 16 + 26 * a; this.splash(Math.round(3 + a * 7), 34 + a * 40); if (good) { this.shake = .16; this.jog = 1; if (s.loose < 1) this.pop(['It moved!', 'Coming up!', 'Almost!'][Math.min(2, Math.floor(s.loose * 3))], this.cx, this.rimY - 14, '#b8f0a8'); } else this.pop(b < .5 ? 'Pull harder!' : 'Push it all the way.', this.cx, this.rimY - 14); Snd.play('gurgle', { vol: .35, delay: .2 }); }
    else if (k === 'spill') { Snd.play('splash_floor', { vol: 1 }); Snd.play('squirt2', { vol: .8 }); buzz([60, 40, 60]); this.puddle = a; this.pour = .9; this.pop('OVER THE TOP!', this.cx, this.rimY - 20, '#a8dcff', 1.4); this.tell('spill', { now: true }); }
    else if (k === 'out') { this.hold = null; this.end = 0; this.fly = { x: this.cx, y: this.rimY + 14, vx: this.F.left ? 34 : -34, vy: -165, r: 0, b: 0 }; Snd.play('plunge_pull', { vol: 1 }); Snd.play('pop_A_2'); Snd.play('flush_B', { vol: .7, delay: .45 }); buzz([40, 20, 90]); this.shake = .3; this.splash(22, 110); this.pop(THINGS[a].toUpperCase() + '!', this.cx, this.rimY - 40, '#ffe9a0', 2); }
    else if (k === 'flood' || k === 'quit') { this.outro = 2.8; this.tell('stuck', { now: true, stay: 2.6 }); }
  }
  splash(n, v) { const y = this.waterY(), r = this.r; this.bits.burst(n, this.cx, y, () => ({ x: this.cx + r.span(-14, 14), vx: r.span(-46, 46), vy: r.span(-v, -v * .4), g: 230, w: 2, h: 2, c: r.pick(['#8fd0f0', '#c8ecff', '#5ab0e0']), life: .9 })); }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); this.wv += (-this.wave * 90 - this.wv * 5) * dt; this.wave = clamp(this.wave + this.wv * dt, -5, 5); this.at += (s.loose - this.at) * Math.min(1, dt * 9); if (this.pour > 0) this.pour -= dt; if (this.jog > 0) this.jog -= dt * 3;
    const v = Math.abs(s.v); if (s.p > TOUCH && v > .15) Snd.grain('rubber', clamp(v / 2, .1, .6), { vol: .5, len: .14, gap: .09 }); if (s.high() > .86 && !s.out && !s.over && this.t > (this.warned || 0)) { this.warned = this.t + 1.2; Snd.play('drip', { vol: .6 }); buzz(10); }
    if (this.end == null) return; this.end += dt; const f = this.fly;
    if (f.b < 3) { f.vy += 420 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (!this.rm) f.r += dt * 6; if (f.y > this.floor + 6) { f.y = this.floor + 6; f.b++; f.vy *= -.35; f.vx *= .5; buzz(10); } } else f.r = 0;
    if (this.end > .9 && !this.told) { this.told = 1; this.tell(s.spills ? 'wet' : 'out', { now: true, stay: 2.6 }); } if (this.end > .5) s.water = Math.max(.22, s.water - dt * .8); if (this.end > 1.2 && !s.over) { s.finish(); this.outro = 2; } s.want = Math.max(0, s.want - dt * 2);
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy);
    for (let i = 0; i < this.puddle; i++) { const w = 34 + i * 13, x = this.cx + [0, 16, -14][i]; disc(c, x, this.floor + 5, w, 5, '#3a88b8'); disc(c, x, this.floor + 4.5, w - 2, 4, '#8fd0f0'); c.fillStyle = '#d8f2ff'; c.fillRect(x - 14, this.floor + 3, 12, 1); }
    this.bowl(c); this.plunge(c); this.fore(c); c.restore(); if (this.fly) this.thing(c);
    const l = s.high(), hint = s.out || s.over ? '' : l > .84 ? "That's high. Wait for it to go down." : !s.plunges && s.p < TOUCH ? 'Push the plunger down, nice and slow.' : s.seal > .9 ? 'Now pull up hard!' : s.seal > .3 && s.p > TOUCH ? 'All the way down.' : s.plunges === 1 && s.back > 0 ? 'It slides back a bit. Keep going.' : this.idle > 4 ? 'Down slow, up hard.' : ''; this.front(c, 'Clogged Toilet', s.out ? 3 : Math.min(2, Math.floor(s.loose * 3)), hint);
  }
  back(c) {
    const G = this.G, W = Math.ceil(G.AW) + 1, H = Math.ceil(G.AH) + 1, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, L = this.sim.level, F = this.floor, m = F - 46, left = this.F.left; r(0, 0, W, H, '#bfe0dc');
    r(0, this.top, W, m - this.top, '#f0e6cc'); for (let x = 6; x < W; x += 12) r(x, this.top, 5, m - this.top, '#f7efda');
    r(0, m, W, F - m, '#a8d4d0'); for (let y = m; y < F; y += 10) for (let x = -(((y - m) / 10) % 2) * 6; x < W; x += 12) { r(x + 1, y + 1, 11, 9, '#c4e8e2'); r(x + 1, y + 1, 11, 1, '#e2f6f2'); r(x + 1, y + 9, 11, 1, '#8fc0bc'); } r(0, m - 3, W, 1, INK); r(0, m - 2, W, 3, '#f7f7f0'); r(0, m + 1, W, 1, '#6a9a98');
    r(0, F, W, 1, INK); r(0, F + 1, W, H, '#d8dce4'); for (let y = F + 1, k = 0; y < H; y += 8, k++) for (let x = k % 2 ? 0 : 12; x < W; x += 24) r(x, y, 12, 8, '#7a86a0'); r(0, F + 1, W, 1, '#f4f6fa'); r(0, F + 10, W, H, INK); r(0, F + 11, W, 4, '#c89058'); r(0, F + 11, W, 1, '#e8b474'); r(0, F + 15, W, 1, INK); r(0, F + 16, W, H, '#5a4a5e'); for (let i = 0; i < 26; i++) r((i * 37) % W, F + 18 + (i * 23) % Math.max(4, H - F - 18), 3, 1, i % 2 ? '#6e5c70' : '#4a3c4e');
    const px = left ? 6 : W - 32; box(c, px, this.top + 10, 24, 20, '#c89050'); r(px + 3, this.top + 13, 18, 14, '#9ad0f0'); r(px + 3, this.top + 21, 18, 6, '#6aa8d0'); poly(c, [[px + 8, this.top + 21], [px + 12, this.top + 15], [px + 12, this.top + 21]], '#fff'); r(px + 7, this.top + 21, 9, 2, '#a05030');      // a picture of a boat
    const tx = left ? W - 24 : 3; r(tx, m - 24, 20, 2, INK); r(tx + 1, m - 24, 18, 1, '#c8ccd8'); r(tx + 3, m - 23, 13, 22, INK); r(tx + 4, m - 23, 11, 21, '#f08ab0'); r(tx + 4, m - 8, 11, 2, '#ffc4d8'); r(tx + 4, m - 5, 11, 1, '#ffc4d8');
    if (L) for (const [a, b] of [[12, 34], [W - 14, 6], [W - 12, 38]].slice(0, L + 1)) { r(a, m + b, 1, 4, '#6aa09c'); r(a + 1, m + b + 3, 3, 1, '#6aa09c'); } if (L === 2) { r(W - 30, this.top + 60, 14, 5, '#e0d0a4'); r(W - 26, this.top + 58, 8, 9, '#e0d0a4'); }
    const x = this.cx, T = this.rimY - 46; box(c, x - 30, T, 60, 44, '#f4f6fa'); r(x - 29, T + 1, 58, 2, '#ffffff'); r(x + 23, T + 3, 6, 40, '#d4dae6'); box(c, x - 33, T - 6, 66, 8, '#ffffff'); r(x - 32, T, 64, 1, '#c8d0de'); r(x - 25, T + 8, 9, 3, INK); r(x - 24, T + 8, 7, 2, '#c8ccd8');
  }
  // the bowl, cut in half so you can see what you're doing
  bowl(c) {
    const x = this.cx, R = this.rimY, B = this.bot, F = this.floor, s = this.sim, d = this.F.left ? -1 : 1, X = q => x + d * q, side = (g, o) => { const P = []; for (let y = R; y <= B; y += 2) P.push([x + g * (this.half(y) + o), y]); return P; };
    poly(c, [...side(-1, 7), [x - 22, F + 1], [x + 22, F + 1], ...side(1, 7).reverse()], INK); poly(c, [...side(-1, 6), [x - 20, F], [x + 20, F], ...side(1, 6).reverse()], '#f4f6fa');
    box(c, x - 41, R - 5, 82, 6, '#ffffff'); c.fillStyle = '#c8d0de'; c.fillRect(x - 40, R - 1, 80, 1); poly(c, [...side(-1, 0), ...side(1, 0).reverse()], '#5a6a86'); poly(c, [...side(-1, -1), ...side(1, -1).reverse()], '#c4d0e2');
    // the way out: straight down through the floor, then off to the side. The thing's stuck way down in there and has to come all the way up
    const E = this.deep, W = d > 0 ? this.G.AW + 2 - x : x + 2, pipe = (o, k) => { c.fillStyle = k; c.fillRect(x - 8 - o, B - 1, 16 + o * 2, E - B + 9 + o); c.fillRect(d > 0 ? x - 8 - o : x - W, E - 8 - o, W + 8 + o, 16 + o * 2); }; pipe(2, INK); pipe(1, '#a5b0c4'); pipe(-1, '#26304a'); c.fillStyle = '#e8ecf4'; c.fillRect(x - 9, B + 1, 1, E - B); for (const y of [B + 10, this.floor + 13]) { c.fillStyle = INK; c.fillRect(x - 11, y, 3, 6); c.fillRect(x + 8, y, 3, 6); c.fillStyle = '#c8d0de'; c.fillRect(x - 10, y + 1, 1, 4); c.fillRect(x + 9, y + 1, 1, 4); }
    const wl = this.waterY(), [tx, ty] = this.spot(this.at); c.fillStyle = '#5ab0e0'; if (s.out) { if (wl < B) { c.fillRect(x - 7, B - 1, 14, E - B + 8); c.fillRect(d > 0 ? x - 7 : x - W, E - 7, W + 7, 14); } } else { c.fillRect(x - 7, B - 1, 14, Math.max(0, Math.min(ty, E + 7) - B + 1)); if (tx !== x) { c.fillRect(x - 7, E - 7, 14, 14); c.fillRect(Math.min(x, tx), E - 7, Math.abs(tx - x), 14); } } c.fillStyle = '#8fd0f0'; if (!this.rm && !s.out) for (let i = 0; i < 4; i++) { const k = (this.t * .5 + i * .27) % 1, y = ty - 6 - k * (ty - B); if (y > B) c.fillRect(Math.round(x - 4 + (i * 5) % 9), Math.round(y), 1, 1); }
    if (!s.out) { const j = this.jog > 0 && !this.rm ? Math.round(Math.sin(this.jog * 20) * 1.5) : 0, X = Math.round(tx) + j, Y = Math.round(ty), k = this.at; for (const [o, k2] of [[1, INK], [0, '#5a4870']]) for (const [a, b, z] of [[0, 0, 5.4], [-3, 1, 3.6], [3, -1, 3.6]]) disc(c, X + a, Y + b, Math.min(7, z + o), z + o - .4, k2); c.fillStyle = '#7a669a'; c.fillRect(X - 3, Y - 4, 4, 1); if (k > .4) { c.fillStyle = HINT[s.thing]; c.fillRect(X - 6, Y - 2, 3, 2); if (k > .7) c.fillRect(X + 3, Y + 2, 3, 2); } text(c, '?', X + .5, Y + 3, { px: 7.111, align: 'center', color: '#fff' }); if (s.back > .004 && !this.rm) { c.fillStyle = '#d8f2ff'; for (const g of [-1, 1]) for (let i = 0; i < 2; i++) c.fillRect(X + g * 6 - (g < 0 ? 0 : 1), Y - 7 - i * 3 - Math.floor(this.t * 14) % 2, 1, 2); } }
    // the water
    for (let y = Math.max(R - 2, Math.round(wl) - 5); y < B; y++) { const h = Math.floor(this.half(y)) - 1; for (let a = -h; a < h; a++) { const wv = this.rm ? 0 : Math.round(Math.sin(a * .22 + this.t * 5) * Math.min(3, Math.abs(this.wave)) * .5 + this.wave * Math.cos(a * .1) * .4), dy = y - (wl - wv); if (dy < 0) continue; c.fillStyle = dy < 1 ? '#e0f6ff' : dy < 3 ? '#9adcf8' : (y + a) % 9 === 0 && y % 3 === 0 ? '#7cc8ee' : '#5ab0e0'; c.fillRect(x + a, y, 1, 1); } }
    if (s.high() > .8 && !s.out && !s.over && (this.rm || this.t * 5 % 2 < 1)) { c.fillStyle = '#e0382c'; for (const g of [-1, 1]) for (let i = 0; i < 3; i++) c.fillRect(x + g * (29 - i * 4) - 1, R + 1, 3, 2); }
    if (this.pour > 0) for (const g of [-1, 1]) { c.fillStyle = '#8fd0f0'; c.fillRect(x + g * 38 - 3, R - 5, 6, F - R + 8); c.fillStyle = '#d8f2ff'; c.fillRect(x + g * 38 - 1 + Math.round(Math.sin(this.t * 30)), R - 5, 1, F - R + 8); }
  }
  plunge(c) {
    const s = this.sim, x = this.cx, [cy, sq] = this.cup(), top = Math.round(this.shaft()), B = Math.round(cy), w = 10 + sq * 4, h = 13 - sq * 6, r = (a, b, e, f, k) => { c.fillStyle = k; c.fillRect(a, b, e, f); }, T = Math.round(B - h);
    r(x - 3, top, 6, T - top + 1, INK); r(x - 2, top + 1, 4, T - top, '#c88a4a'); r(x - 2, top + 1, 1, T - top, '#e8b474'); r(x - 5, top - 2, 10, 13, INK); r(x - 4, top - 1, 8, 11, '#e8b474'); r(x + 1, top - 1, 3, 11, '#c88a4a');
    const cap = (o, k) => poly(c, [[x - 4 - o, T - o], [x + 4 + o, T - o], [x + w + o, B - 3], [x + w + o, B + o], [x - w - o, B + o], [x - w - o, B - 3]], k); cap(1, INK); cap(0, '#d8483a'); poly(c, [[x - 3, T + 1], [x - 1, T + 1], [x - w + 5, B - 3], [x - w + 2, B - 3]], '#ff8a76'); r(Math.round(x - w), B - 2, Math.round(w * 2), 2, '#a82e2a');
    if (!this.hold && !s.out && !s.over && s.p < .1) { const k = this.rm ? 0 : Math.round(Math.sin(this.t * 4) * 1.5); for (const [o, col] of [[1, INK], [0, '#ffe04a']]) for (let i = 0; i < 5; i++) r(x + 11 - (4 - i) - o, top + 2 + i + k - o, (4 - i) * 2 + 1 + 2 * o, 1 + 2 * o, col); }
  }
  // the water in front of the cup, so the cup's under it and not over it
  fore(c) { const wl = Math.round(this.waterY()), x = this.cx; c.globalAlpha = .45; c.fillStyle = '#5ab0e0'; for (let y = Math.max(this.rimY, wl + 1); y < this.bot; y++) { const h = Math.floor(this.half(y)) - 1; c.fillRect(x - h, y, h * 2, 1); } c.globalAlpha = 1; }
  thing(c) { const f = this.fly, I = ITEM[this.sim.thing]; c.save(); c.translate(Math.round(f.x), Math.round(f.y - I.height / 2)); c.rotate(Math.round(f.r / (Math.PI / 4)) * Math.PI / 4); c.drawImage(I, -Math.floor(I.width / 2), -Math.floor(I.height / 2)); c.restore(); }
  show() { const s = this.sim; if (s.over || s.out || this.hold || s.high() > .72) return null; const x = this.cx, y = this.shaft() + 4; return s.p < .85 ? { step: 'push', sp: 24, path: [[x, y], [x, y + TRAVEL * (1 - s.p)]] } : { step: 'pull', sp: 160, path: [[x, y], [x, y - TRAVEL * s.p]] }; }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
