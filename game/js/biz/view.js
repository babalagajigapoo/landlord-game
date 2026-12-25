// Draws a business from the side: the room, everybody in it, and what they're carrying. sim.js decides what happens; this only looks.
// With Mabel's sheet (o.art) each piece is her drawing; anything she hasn't drawn yet is a plain box in the same place.
import { View } from '../camera.js';
import { SP, hasAnim, animFrame, sheetOfFrame } from '../sprites.js';
import * as ME from '../me.js';
import { bitsStrip } from '../bits.js';
import { drawBubble, INK } from '../pixel.js';

const COL = { egg: ['#fff8ea', '#ffce3c'], hash: ['#d99a45', '#b0702c'], toast: ['#e2a760', '#a86a34'], bacon: ['#c8443a', '#f2b09a'], pancake: ['#e8b060', '#c98438'], patty: ['#7a4630', '#f2c04a'], omelette: ['#ffd95c', '#8ac45a'], waffle: ['#e0a24a', '#a86a2c'], fries: ['#ffd44a', '#e0a030'], rings: ['#e8b45c', '#b87830'], burger: ['#c9824a', '#6ab04a'], club: ['#f0dcae', '#e05a4a'] };
const NONE = new Set();
const BOX = { coffee: '#5a5f78', soda: '#c8434a', pie_case: '#cfe6ee', back_bar: '#a8743f', counter: '#e8464c', register: '#4a5070', divider: '#b98a58', pass_shelf: '#c4cad6', ticket_rail: '#8f96aa', heat_lamp: '#e8a030', hood: '#b8bece', toaster: '#d4d8e2', griddle: '#6a7088', grill: '#50556a', fryer: '#8a90a4', sink: '#c4cad6', shelf_kitchen: '#a8743f', prep_table: '#d4d8e2',
  bench_wait: '#c8434a', menu_board: '#33405a', clock: '#ffffff', shelf_cups: '#a8743f', door: '#8c5632', restroom_door: '#a8743f', ladder: '#c98438', desk: '#8c5632', safe: '#50556a', bill_spike: '#d4d8e2', calendar: '#ffffff', shelves_stock: '#a8743f', sacks: '#e2cfa0', freezer: '#e4eef6', lockers: '#5f86a8', cot: '#6a9a78', hatch: '#50556a', bench_street: '#a8743f', menu_stand: '#33405a', bin: '#5a6a5a', cars: '#7a86b0', sign: '#e8464c', vent: '#8f96aa' };
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c.join()})`;

export class BizView {
  // o: { art: {img, frames}, env: () => ({hour, night, season, weather}), looks: p => ({set} or {look}), tag: p => 'text', onTap }
  constructor(canvas, B, o = {}) {
    const pic = B.layout.picture || { x: 0, y: 0, w: B.layout.size[0], h: B.layout.size[1] };
    this.B = B; this.o = o; this.pic = pic; this.c = canvas; this.t = 0; this.sim = null; this.tagged = null;
    this.v = new View(canvas, pic.w, pic.h, { cover: true, maxZ: 9, onTap: (x, y) => this.tap(x + pic.x, y + pic.y) });
    this.far = true;
  }
  world(x, y) { return [x - this.pic.x, y - this.pic.y]; }
  // where the camera starts: B.focus, close enough that B.open_on (top and bottom of the picture to show) fills the screen.
  // It keeps to that while the screen is still settling, until you touch it
  home() { this.fresh = performance.now(); this.v.tw = null; this.resize(); }
  resize() {
    const v = this.v, w = v.W; v.resize(); if (v.W < 11) return; if (v.ptr.size) this.fresh = null;
    if (this.fresh !== undefined && !(this.fresh && performance.now() - this.fresh < 1200)) { if (w !== v.W) v.clamp(); return; }
    if (this.fresh === undefined) this.fresh = performance.now(); const o = this.B.open_on, f = this.B.focus || [this.pic.x + this.pic.w / 2, this.pic.y + this.pic.h / 2];
    v.z = o ? Math.max(v.minZ, Math.min(v.H / (o[1] - o[0]), v.W / 70)) : v.minZ; [v.cx, v.cy] = this.world(f[0], f[1]); v.clamp();
  }
  isClose() { return this.v.z > this.v.minZ * 1.25; }
  zoomBtn() { this.fresh = null; const f = this.world(...(this.B.focus || [200, 60])); if (this.isClose()) this.v.flyTo(this.v.cx, this.v.cy, this.v.minZ); else this.v.flyTo(this.v.cx, f[1], this.v.minZ * 1.7); }
  sees(x, y) { const v = this.v, [a, b] = v.ws(...this.world(x, y)); return a > 0 && b > 0 && a < v.W && b < v.H; }
  near() { return Math.max(.35, Math.min(1, .35 + .65 * (this.v.z / this.v.minZ - 1) / .7)); }      // 1 close up, .35 with the whole place in view
  tap(x, y) {
    const all = this.sim ? [...this.sim.cust, ...this.sim.staff] : []; let best = null, bd = 12;
    for (const p of all) { const d = Math.hypot(p.x - x, (p.y - 8 - y) * .8); if (d < bd) { bd = d; best = p; } }
    this.tagged = best ? { p: best, t: 3.2 } : null; if (this.o.onTap) this.o.onTap(best);
  }
  update(dt) { dt = Math.max(0, Math.min(.1, +dt || 0)); this.t += dt; if (this.aim) this.aim(); else this.v.update(); if (this.sim) this.sim.step(dt); if (this.tagged && (this.tagged.t -= dt) <= 0) this.tagged = null; }

  // ---- pieces
  fr(n) { const A = this.o.art; return !A || !A.frames ? null : A.frames[n] ? A : A.ups && A.ups.frames[n] ? A.ups : null; }      // the sheet that has it: the diner's own, or the one with what you've bought
  has(n) { return !!this.fr(n); }
  piece(n, x, y) { const A = this.fr(n), r = A.frames[n]; if (x == null) [x, y] = (A.at && A.at[n]) || [0, 0]; this.ctx.drawImage(A.img, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), r[2], r[3]); }
  snow(n) { if (this.winter && this.has('snow_' + n)) this.piece('snow_' + n); }
  low(n, x, y) { const r = this.fr(n).frames[n]; this.piece(n, x - Math.floor(r[2] / 2), y - r[3]); }        // bottom-centre at x, y
  R(x, y, w, h, c) { this.ctx.fillStyle = c; this.ctx.fillRect(x, y, w, h); }
  bit(e) { this.piece(e.piece, ...(e.at || [])); this.snow(e.piece); }
  // one thing in the room, in the state it's in. Her piece when there is one (name_state, then name), or a box
  thing(name, state, at) {
    const T = this.B.layout.things[name], A = this.o.art;
    for (const n of [name + '_' + state, name]) if (this.has(n)) { const p = at || (A.at && A.at[n]) || (T && T.at); if (!p || !Array.isArray(p)) return; this.piece(n, p[0], p[1]); this.snow(n); if (state === 'broken' && n === name) this.outOfOrder(p[0] + A.frames[n][2] / 2, p[1]); return; }
    if (A && A.frames || !T && !at) return;          // (her sheet is in and has no such piece: it's painted into the backdrop)
    const [x, y] = at || T.at, [w, h] = (T && T.size) || [8, 8];
    const c = BOX[name] || '#b0a090'; this.R(x, y, w, h, INK); this.R(x + 1, y + 1, w - 2, h - 2, c); if (w > 4 && h > 4) { this.R(x + 1, y + 1, w - 2, 1, 'rgba(255,255,255,.35)'); this.R(x + 1, y + h - 2, w - 2, 1, 'rgba(0,0,0,.2)'); }
    if (state === 'broken') this.outOfOrder(x + w / 2, y);
  }
  // ---- what you've bought for the place (ups.js). Each one is Mabel's piece in the state it's in, or a plain box where own.ups.show says
  upName(k, state) {
    const T = still() ? 0 : this.t, f = (n, c, s) => n + '_' + Math.floor(T * s) % c;
    return ({ waffle: { off: 'waffle_off', on: 'waffle_hot', pour: f('waffle_pour', 2, 3), cook: f('waffle_cook', 3, 4), done: 'waffle_done' }, pie: { full: 'pie2_full', half: 'pie2_half', empty: 'pie2_empty', open: f('pie2_open', 2, 2) }, lamp: { on: f('lamp2_on', 2, 2), off: 'lamp2_off' },
      long: { off: 'long_griddle_off', hot: f('long_griddle_hot', 2, 2), cooking: f('long_griddle_cooking', 2, 5), smoking: 'long_griddle_smoking', broken: 'long_griddle_broken' }, basket: { off: 'fryer2_off', on: f('fryer2_bubbling', 2, 5), down: f('fryer2_down', 2, 5), up_fries: f('fryer2_up_fries', 3, 6), up_rings: f('fryer2_up_rings', 3, 6), broken: 'fryer2_broken' },
      mixer: { off: 'mixer_idle', on: f('mixer_run', 3, 12) }, soup: { off: 'soup_off', hot: f('soup_hot', 3, 2), on: f('soup_stir', 3, 4) }, juke: { off: f('juke_idle', 2, 1), on: f('juke_play', 4, 4), coin: f('juke_coin', 3, 3) }, sign: { off: 'allnight_off', dusk: f('allnight_lit', 2, 1), on: T % 90 > 89.4 ? f('allnight_flick', 2, 10) : f('allnight_lit', 2, 1) } }[k] || {})[state];
  }
  up(k, state) {
    const pc = this.upName(k, state); if (pc && this.has(pc)) return this.piece(pc); if (['pour', 'cook', 'done', 'coin', 'down', 'up_fries', 'up_rings', 'dusk'].includes(state)) state = 'on';
    const q = ((this.B.ups || {}).show || {})[k]; if (!q) return; const [x, y] = q.at, [w, h] = q.size, R = this.R.bind(this), T = still() ? 0 : this.t, box = (c, a = x, b = y, i = w, j = h) => { R(a, b, i, j, INK); R(a + 1, b + 1, i - 2, j - 2, c); };
    if (k === 'waffle') { box('#c4cad6'); R(x + 2, y + 2, w - 4, 2, state === 'on' ? '#ff7a4a' : '#6a7088'); R(x + w - 2, y + 3, 2, 1, INK); }
    else if (k === 'pie') { box('#cfe6ee'); const n = { full: 6, half: 3, empty: 0 }[state]; for (let i = 0; i < n; i++) { const a = x + 3 + (i % 3) * 12, b = y + 3 + (i > 2 ? 5 : 0); R(a, b, 9, 2, i % 2 ? '#d8a050' : '#c8443a'); R(a, b + 2, 9, 1, '#a86a34'); } R(x + 1, y + 6, w - 2, 1, '#8fb6c4'); }
    else if (k === 'lamp') { box('#8a90a4', x, y, w, 5); R(x + 2, y + 4, w - 4, 1, state === 'on' ? '#ffb03a' : '#5a5f78'); if (state === 'on') { this.ctx.globalAlpha = .28; R(x + 2, y + 5, w - 4, 8, '#ffb03a'); this.ctx.globalAlpha = 1; } }
    else if (k === 'long') { box('#9aa2b4'); R(x + 1, y + 1, w - 2, 5, state === 'off' ? '#50556a' : '#3a3444'); for (let i = 0; i < 6; i++) R(x + 5 + i * 6, y + 10, 2, 2, state === 'off' ? '#50556a' : '#ff9a3a'); }
    else if (k === 'basket') { const d = state === 'on' ? 5 : 0; R(x + 1, y + d, w - 2, h - 3, INK); R(x + 2, y + 1 + d, w - 4, h - 5, '#c4cad6'); for (let i = 0; i < 3; i++) R(x + 2 + i * 2, y + 1 + d, 1, h - 5, '#8a90a4'); R(x + w - 2, y + d, 3, 1, INK); }
    else if (k === 'mixer') { box('#6ac0b0', x, y, w, 5); R(x + 1, y + 5, 2, h - 7, '#4a9a8c'); box('#6ac0b0', x, y + h - 3, w, 3); const j = state === 'on' ? Math.round(Math.sin(T * 40)) : 0; R(x + 4 + j, y + 5, 4, 5, INK); R(x + 5 + j, y + 5, 2, 4, '#f4b8cc'); }
    else if (k === 'soup') { box('#50556a', x, y + 3, w, h - 3); R(x + 1, y + 2, w - 2, 2, INK); R(x + 3, y + 1, w - 6, 1, INK); this.steam(x + w / 2, y); }
    else if (k === 'juke') { box('#b8443c'); R(x + 2, y + 2, w - 4, 7, state === 'on' ? ['#ffd23c', '#7ad0ff', '#ff8ab0'][Math.floor(T * 3) % 3] : '#f0c878'); R(x + 3, y + 11, w - 6, 5, '#ffe9a0'); for (let i = 0; i < 3; i++) R(x + 4 + i * 2, y + 18, 1, 4, '#5a2a2a'); }
    else if (k === 'sign') { box(state === 'on' ? '#3a1440' : '#4a4658'); this.tiny('ALL NIGHT', x + 5, y + 4, state === 'on' ? '#7af0ff' : '#8a88a0'); }
  }
  steam(x, y) { if (still()) return; const c = this.ctx; for (let i = 0; i < 2; i++) { const u = (this.t * .5 + i / 2) % 1; c.globalAlpha = .5 * (1 - u); this.R(Math.round(x + Math.sin(u * 6 + i * 2) * 2), Math.round(y - u * 9), 1, 2, '#fff'); c.globalAlpha = 1; } }
  tiny(t, x, y, c) { const F = { A: '757755', L: '444447', N: '577755', I: '722227', G: '743557', H: '557555', T: '722222' }; for (const q of t) { const g = F[q]; if (g) [...g].slice(0, 5).forEach((r, j) => { for (let i = 0; i < 3; i++) if (+r & (4 >> i)) this.R(x + i, y + j, 1, 1, c); }); x += q === ' ' ? 3 : 5; } }
  // a slice, a shake or a bowl. Bottom-centre at x, y
  treat(k, x, y, done) {
    x = Math.round(x); y = Math.round(y); if (this.has('plate_' + k)) return this.low(!done ? 'plate_' + k : k === 'shake' ? 'mug_empty' : 'plate_dirty', x, y); const R = this.R.bind(this);
    if (k === 'shake') { R(x - 2, y - 7, 4, 7, INK); R(x - 1, y - 6, 2, 5, done ? '#fff' : '#f4b8cc'); if (!done) R(x - 1, y - 8, 2, 1, '#fff'); R(x + 1, y - 9, 1, 3, '#d83a3a'); }
    else if (k === 'soup') { R(x - 3, y - 3, 7, 3, INK); R(x - 2, y - 3, 5, 1, done ? '#fff' : '#e8843a'); R(x - 2, y - 2, 5, 1, '#fff'); if (!done) this.steam(x, y - 4); }
    else { R(x - 3, y - 2, 7, 2, INK); R(x - 2, y - 2, 5, 1, '#fff'); if (!done) { R(x - 2, y - 4, 5, 2, '#d8a050'); R(x - 2, y - 3, 4, 1, '#c8443a'); } }
  }
  // the board on the wall, once you're the one picking: a little picture of each of the eight
  wallBoard(L) {
    if (this.has('menu8_board')) { this.piece('menu8_board'); const A = this.fr('menu8_board'), [X, Y] = A.at.menu8_board, put = (n, x, y) => { const o = A.at[n] || [0, 0]; this.piece(n, x + o[0], y + o[1]); return A.frames[n][2] + o[0]; }; for (let i = 0; i < 8; i++) { const x = X + 2 + (i % 4) * 14, y = Y + 3 + (i > 3 ? 6 : 0), d = L[i]; if (!d || !A.frames['menu8_' + d]) { put('menu8_empty', x, y); continue; } put('menu8_' + d, x, y); let q = x + 8; for (const c of String(Math.round((((this.B.ups || {}).dishes || {})[d] || {}).price || 0))) q += put('menu8_num_' + c, q, y) + 1; } return; }
    const T = this.B.layout.things.menu_board; if (!T) return; const [x, y] = T.at, [w, h] = T.size; this.R(x, y, w, h, INK); this.R(x + 1, y + 1, w - 2, h - 2, '#2c3a38'); this.R(x, y, w, 1, '#a8743f'); L.slice(0, 8).forEach((d, i) => { const a = x + 7 + (i % 4) * 13, b = y + (i < 4 ? 8 : 16); if (d === 'pie') this.treat(d, a, b); else this.dish(d, a, b); }); }
  outOfOrder(x, y) { x = Math.round(x); this.R(x - 5, y + 1, 10, 8, INK); this.R(x - 4, y + 2, 8, 6, '#fff'); this.R(x - 3, y + 4, 6, 1, '#d83a3a'); this.R(x - 3, y + 6, 4, 1, '#d83a3a'); }
  dish(d, x, y, eaten = 0) {     // a plate with that dish on it, centre-bottom at x, y
    x = Math.round(x); y = Math.round(y); const n = eaten > .7 ? 'plate_dirty' : 'plate_' + d; if (this.has(n)) return this.low(n, x, y);
    this.R(x - 4, y - 2, 9, 2, INK); this.R(x - 3, y - 2, 7, 1, '#fff'); if (eaten > .7) return; const c = COL[d] || ['#c9a', '#a78'], w = eaten > .35 ? 3 : 5; this.R(x - 2, y - 4, w, 2, c[0]); this.R(x - 1, y - 4, Math.min(2, w), 1, c[1]);
  }
  bg(env) {
    const P = this.pic, b = this.B.layout.bands || {}, R = this.R.bind(this), x = P.x, w = P.w;
    const pic = this.o.bg && this.o.bg(env); this.bgHas = !!pic; if (pic) return void this.ctx.drawImage(pic, P.x, P.y); if (this.o.bg && this.o.bg.coming && this.o.bg.coming()) return;
    const sky = { day: ['#96cef6', '#c4e6fc'], morning: ['#ffd9b0', '#c4e6fc'], evening: ['#f29a6a', '#ffd08a'], night: ['#1c2350', '#34407c'] }[env.time] || ['#96cef6', '#c4e6fc'];
    const band = (k, c) => { const q = b[k]; if (q) R(x, q[0], w, q[1] - q[0], c); };
    R(x, P.y, w, P.h, sky[0]); R(x, P.y + 20, w, 30, sky[1]); band('roof', '#7a4a44'); band('upstairs_wall', '#e6d2a8'); band('upstairs_floor', '#b98a58'); band('floor_slab', '#6a4a40'); band('diner_ceiling', '#f0ead8'); band('diner_wall', '#b0e2ce'); band('diner_floor', '#f6f6f2');
    const f = b.diner_floor; if (f) for (let i = 0; i * 8 < w; i++) for (let j = 0; f[0] + j * 8 < f[1]; j++) if ((i + j) % 2) R(x + i * 8, f[0] + j * 8, 8, Math.min(8, f[1] - f[0] - j * 8), '#e2555a');
    if (b.diner_wall) R(x, b.diner_wall[1] - 12, w, 12, '#e8464c'); band('front_slab', '#6a4a40'); band('sidewalk', '#e6decc'); band('curb', '#b0a698'); band('street', '#5e647c');
    for (let i = 0; i < w; i += 24) R(x + i, 104, 1, 24, '#c8beac');
    for (const [a, c, d, e] of (this.B.points.windows || [])) { R(a - 1, c - 1, d + 2, e + 2, INK); R(a, c, d, e, sky[1]); R(a, c + e - 8, d, 8, env.season === 'winter' ? '#f2f6ff' : env.season === 'fall' ? '#d98a3a' : '#6ab45a'); R(a + d / 2, c, 1, e, INK); }
  }

  // ---- people
  pose(p) {     // [name, seconds, flip, lift]
    const T = p.t, S = this.sim, face = p.dir, carry = p.carry && p.carry !== 'ticket';
    if (p.st === 'walk') { if (p.on === 'ladder') return ['walk_up', p.held ? 0 : T, 0]; if (p.held) return ['idle', T, 0]; return ['walk_' + face, T, 0]; }
    if (p.st === 'hop') return ['idle', 0, 0, Math.sin(p.hopT * Math.PI) * 4];
    if (p.act) { const a = p.act.do; if (p.seat2 && a !== 'phone') return ['sit', T, 0]; if (a === 'nod') return ['idle', 0, 0, Math.sin(T * 9) > 0 ? -1 : 0]; if (a === 'phone' && p.seat2) return p.seat2.face === 'up' ? ['back', 0, 0] : ['sit', T, 0]; return [a, T, 0]; }
    if (p.seat2) { if (p.seat2.face === 'up') return ['back', 0, 0, 0]; return ['sit', T, 0]; }
    const sp = p.spot && this.B.spots[p.spot]; if (sp && sp.sit && !p.worker) return ['sit', T, 0];
    if (p.doing) {
      const d = p.doing, up = face === 'up', bob = Math.sin(T * 7) > 0 ? -1 : 0;
      if (d === 'cook' && up && p.lk && p.lk.tall) return ['cook', T, 0];
      if (d === 'talk') return ['talk', T, 0]; if (d === 'bills') return ['sit_' + face, T, 0]; if (d === 'rest') return ['sit', T, 0]; if (d === 'read') return ['point_left', 0, 0]; if (d === 'call') return ['point_left', 0, 0];
      if (d === 'reach' && !up) return ['reach_up', T, 0]; if (d === 'cook' && ['egg', 'omelette'].includes(p.task && p.task.order && p.task.order.dish)) return ['cook', T, 0]; if (up) return ['back', 0, 0, bob]; return ['point_' + (T % 1 < .5 ? 'right' : 'left'), 0, 0];
    }
    if (p.bubble) return [face === 'up' ? 'back' : 'talk', T, 0];
    if (face === 'up') return ['back', 0, 0]; if (face === 'left' || face === 'right') return ['side_' + face, 0, 0];
    return [T % 4.2 > 4.05 ? 'blink' : 'idle', T, 0];
  }
  // the picture for one pose: [image, x, y, w, h, mirrored, where the feet are]. k: { set } or { look }
  shot(k, a, t, flip) {
    const A = this.o.art, back = a === 'back', side = a.startsWith('side_') ? a.slice(5) : null; if (still()) t = 0;
    if (k.set && A && A.anims && A.anims[k.set + '_idle']) {          // Hal and Mags: Mabel's own frames, in this sheet
      const n = [a === 'talk' && !A.anims[k.set + '_talk'] && t % .34 > .17 ? 'talk_1' : '', back ? 'idle_back' : side ? 'idle_' + side : a, back ? 'walk_up' : side ? 'walk_' + side : a === 'sit' ? 'idle' : a === 'taste' ? 'eat' : 'idle', 'idle'].map(x => k.set + '_' + x).find(x => A.anims[x] || A.frames[x]);
      const q = A.anims[n], f = q ? q.frames[Math.floor(Math.max(0, t) * (q.fps || 4)) % q.frames.length] : n, r = A.frames[f] || A.frames[k.set + '_idle_0']; return r && [A.img, r[0], r[1], r[2], r[3], flip, r[2] / 2];
    }
    const [n, tt] = back ? ['walk_up', 0] : side ? ['walk_' + side, 0] : [a, t];
    if (k.set) { const m = hasAnim(k.set + '_' + n) ? k.set + '_' + n : k.set + '_idle', f = animFrame(m, tt), sh = f && sheetOfFrame(f), r = sh && sh.frames[f]; return r && [sh.img, r[0], r[1], r[2], r[3], flip, r[4] != null ? r[4] : r[2] / 2]; }
    if (!k.look || !ME.ready()) return null; const M = SP.bitsMe;
    if (!ME.hasMeAnim(n) && M && M.anims[n]) { const q = M.anims[n], i = q.frames[Math.floor(Math.max(0, tt) * (q.fps || 4)) % q.frames.length], c = bitsStrip(k.look, i); return c && [c, i * 24, 0, 24, 24, flip, 12]; }
    const [fi, m] = ME.meFrame(ME.hasMeAnim(n) ? n : 'idle', tt), c = ME.oneFrame(k.look, SP.me.frames[fi], false); return c && [c, 0, 0, 24, 24, !!(m || flip), 12];
  }
  put(s, x, y, rows) {      // draw it with the feet at x, y. rows: only the top that many
    const c = this.ctx, h = rows ? Math.min(rows, s[4]) : s[4], Y = y - s[4] + 1; if (!s[5]) return void c.drawImage(s[0], s[1], s[2], s[3], h, Math.round(x - s[6]), Y, s[3], h);
    c.save(); c.translate(x, 0); c.scale(-1, 1); c.drawImage(s[0], s[1], s[2], s[3], h, Math.round(-s[6]), Y, s[3], h); c.restore();
  }
  // somebody's own skin and trouser colours, read off their front frame, so a layer (legs on a stool, a hand with a fork) matches
  colours(k) {
    if (k.col) return k.col; const s = this.shot(k, 'idle', 0); if (!s) return [[230, 180, 140], [70, 60, 84]]; const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(s[0], s[1] + s[6] - 12, s[2] + s[4] - 24, 24, 24, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data, most = (y0, y1) => { const n = {}; for (let y = y0; y < y1; y++) for (let X = 9; X < 15; X++) { const i = (y * 24 + X) * 4; if (d[i + 3] > 200 && !(d[i] === 52 && d[i + 1] === 36 && d[i + 2] === 56)) { const q = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; n[q] = (n[q] || 0) + 1; } } const b = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return b ? b[0].split(',').map(Number) : null; };
    return (k.col = [most(11, 16) || [230, 180, 140], most(20, 22) || [70, 60, 84]]);
  }
  layer(k, n, x, y) {
    if (!this.has(n)) return false; const [sk, pt] = this.colours(k), key = n + sk + '|' + pt, L = this.tints || (this.tints = new Map()); let c = L.get(key);
    if (!c) { const A = this.fr(n), r = A.frames[n]; c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(A.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); const im = q.getImageData(0, 0, r[2], r[3]), d = im.data, dk = mix(pt, [52, 36, 56], .3);
      for (let i = 0; i < d.length; i += 4) { const to = d[i] === 255 && !d[i + 1] && d[i + 2] === 255 ? sk : !d[i] && d[i + 1] === 255 && d[i + 2] === 255 ? pt : !d[i] && d[i + 1] === 200 && d[i + 2] === 200 ? dk : null; if (to && d[i + 3]) [d[i], d[i + 1], d[i + 2]] = to; } q.putImageData(im, 0, 0); L.set(key, c); if (L.size > 300) L.delete(L.keys().next().value); }
    this.ctx.drawImage(c, x - 12, y - 23); return true;
  }
  person(p) {
    const k = p.lk || (p.lk = this.o.looks(p)) || {}, ctx = this.ctx; const [a, t, flip, dy] = this.pose(p), x = Math.round(p.x), y = Math.round(p.y - (dy || 0));
    if (!p.seat2 && p.st !== 'hop') { ctx.fillStyle = 'rgba(43,35,64,.26)'; ctx.beginPath(); ctx.ellipse(x, Math.round(p.y) + .5, 5.5, 2, 0, 0, 7); ctx.fill(); }
    // on a stool with their back to us, or side-on in a booth: their own top half, and legs that fit the seat
    if (p.seat2 && this.has('lay_sit_stool')) {
      const f = p.seat2.face, d = f === 'left' ? 'l' : 'r', st = f === 'up', s = this.shot(k, st ? 'back' : p.looking && !still() ? 'idle' : 'side_' + f, 0), e = p.eating && !still() ? Math.floor(p.t * 1.6) % 4 : -1;
      if (s) { const yy = y + (st ? 0 : 2); this.put(s, x, yy, 19); this.layer(k, st ? 'lay_sit_stool' : 'lay_sit_booth_' + d, x, y); if (e >= 0 && e < 3) this.layer(k, (st ? 'lay_eat_stool_' : 'lay_eat_' + d + '_') + (e === 1 ? 1 : 0), x, yy); if (p.act && p.act.do === 'phone' && !st) this.R(x + (d === 'r' ? 5 : -7), y - 10, 2, 4, INK); return; }
    }
    const own = this.ownCarry(p, k), s = own ? this.shot(k, own, p.st === 'walk' ? t : 0) : this.shot(k, a, t, flip); if (p.carry && p.dir === 'up') this.carried(p, k, x, y);
    if (s) this.put(s, x, y); else if (!this.o.art) { this.R(x - 5, y - 16, 10, 16, p.worker ? '#e8464c' : '#4a78c0'); this.R(x - 4, y - 20, 8, 7, '#e8b48c'); }
    if (p.worker && p.apron !== false && k.look && s) this.layer(k, 'lay_apron_' + ({ left: 'l', right: 'r' }[p.dir] || p.dir), x, y);
    if (p.carry && p.dir !== 'up') this.carried(p, k, x, y);
    if (p.spot === 'juke' && p.st === 'stand' && p.coinT > this.sim.t) this.layer(k, 'lay_coin_up_' + (p.coinT - this.sim.t > .7 ? 0 : 1), x, y);
  }
  // Hal and Mags have their own frames for carrying things sideways
  ownCarry(p, k) { if (!p.carry || !k.set || (p.dir !== 'left' && p.dir !== 'right')) return null; const q = p.carry.split(':')[0], n = 'carry_' + ({ pot: 'pot', bag: 'bag', plate: 'plate', pan: 'plate', dirty: 'plate' }[q] || '?') + '_' + p.dir, A = this.o.art; return A && A.anims && A.anims[k.set + '_' + n] ? n : null; }
  // what's in their hands
  carried(p, k, x, y) {
    const [q, d] = p.carry.split(':'), s = p.dir === 'left' ? -1 : 1, side = p.dir === 'left' || p.dir === 'right', R = this.R.bind(this), low = k.set && !k.tall && this.has(k.set + '_idle_0') ? (q === 'bag' ? 2 : 3) : 0;   // Hal and Mags are shorter
    if (side && !['ticket', 'box'].includes(q) && !this.ownCarry(p, k)) this.layer(k, 'lay_carry_' + (q === 'pot' ? 'pot' : q === 'bag' ? 'bag' : 'plate') + '_' + (s < 0 ? 'l' : 'r'), x, y + low);
    const hx = x + (side ? 5 * s : 0), hy = y - 5 + low + (p.dir === 'up' ? -3 : 0);
    if (q === 'x') return this.treat(d, hx, hy); if (q === 'plate' || q === 'pan') return this.dish(d, hx, hy); if (q === 'dirty') return this.dish('egg', hx, hy, 1);
    if (side && (q === 'pot' || q === 'bag') && this.has('lay_carry_pot_r')) return;
    if (!side && q === 'bag' && this.layer(k, 'lay_carry_bag_down', x, y)) return;
    const n = { ticket: 'ticket_hand', pot: 'pot_half', bag: 'togo_bag', box: 'box' }[q]; if (this.has(n)) return this.low(n, hx + (side ? s : 0), hy + 1);
    if (q === 'ticket') { R(hx - 1, hy - 3, 3, 4, INK); R(hx - 1, hy - 3, 2, 3, '#fff'); } else if (q === 'pot') { R(hx - 2, hy - 4, 5, 5, INK); R(hx - 1, hy - 3, 3, 3, '#7a4a30'); }
    else if (q === 'bag') { R(hx - 3, hy - 4, 7, 8, INK); R(hx - 2, hy - 3, 5, 6, '#e8d2a2'); } else { R(hx - 5, hy - 6, 11, 8, INK); R(hx - 4, hy - 5, 9, 6, '#c98e52'); R(hx - 1, hy - 5, 2, 6, '#e8c890'); }
  }
  emote(p) {
    if (!p.emote) return; const x = Math.round(p.x) + 6, y = Math.round(p.y) - 25 - (still() ? 0 : Math.round(Math.sin(this.t * 6))), k = p.emote.k, R = this.R.bind(this);
    if (k === 'heart') { R(x, y, 2, 2, '#ff5a7a'); R(x + 3, y, 2, 2, '#ff5a7a'); R(x, y + 1, 5, 2, '#ff5a7a'); R(x + 1, y + 3, 3, 1, '#ff5a7a'); R(x + 2, y + 4, 1, 1, '#ff5a7a'); }
    else if (k === 'mad') { for (const [a, b, w, h] of [[0, 1, 2, 1], [1, 0, 1, 2], [4, 0, 1, 2], [4, 1, 2, 1], [0, 4, 2, 1], [1, 4, 1, 2], [4, 4, 2, 1], [4, 4, 1, 2]]) R(x + a, y + b, w, h, '#e0343c'); }
    else { R(x, y - 1, 9, 7, INK); R(x - 1, y, 11, 5, INK); R(x + 1, y, 7, 5, '#fff'); R(x, y + 1, 9, 3, '#fff'); R(x + 1, y + 6, 2, 1, INK); const n = still() ? 3 : 1 + Math.floor(this.t * 2.5) % 3; for (let i = 0; i < 3; i++) R(x + 1 + i * 3, y + 2, 1, 1, i < n ? INK : '#c8c4d0'); }
  }

  // ---- the whole picture
  draw() {
    const v = this.v, ctx = this.ctx = v.ctx, S = this.sim, B = this.B, L = B.layout, T = L.things, env = this.o.env ? this.o.env() : { hour: 12, time: 'day', season: 'spring' }, R = this.R.bind(this); if (!S || v.W < 2) return;
    v.screen(); ctx.fillStyle = '#5e647c'; ctx.fillRect(0, 0, v.c.width, v.c.height); v.apply(); ctx.translate(-this.pic.x, -this.pic.y);
    const ups = S.ups || NONE, shut = !!S.shut, lit = !shut, cook = Object.values(S.cooking), at = n => S.cooking[n], hot = n => !S.works(n) ? 'broken' : !lit ? 'off' : at(B.machines[n]) ? 'cooking' : 'hot';
    this.winter = env.season === 'winter'; this.bg(env);
    const X = (B.extras || []).filter(e => this.has(e.piece)), ex = l => { for (const e of X) if (e.layer === l && !e.sort) this.bit(e); };
    // on the walls
    for (const [n, q] of Object.entries(T)) if (q.layer === 'bg' && q.size && n !== 'street' && !(this.bgHas && n === 'restroom_door')) this.thing(n, n === 'sign' ? (S.open ? 'open' : 'closed') : ''); ex('bg'); const late = env.time === 'night' && S.open; if (ups.has('sign')) { const glow = this.has('allnight_glow') && late; if (glow) this.piece('allnight_glow'); this.up('sign', late ? 'on' : S.open && env.time === 'evening' ? 'dusk' : 'off'); if (glow) { this.piece('night_spill'); for (let i = 1; i < 4; i++) if (this.has('window_night_on_' + i)) this.piece('window_night_on_' + i); } }
    for (const [n, q] of Object.entries(T)) if (q.layer === 'wall' && q.size) if (n === 'menu_board' && S.board) this.wallBoard(S.board); else if (n === 'heat_lamp' && ups.has('lamp')) this.up('lamp', lit && S.pass.some(Boolean) ? 'on' : 'off'); else this.thing(n, n === 'heat_lamp' ? (lit && S.pass.some(Boolean) ? 'on' : 'off') : ''); ex('wall');
    if (T.clock) { const h = env.hour % 12, cx = T.clock.at[0] + 4, cy = T.clock.at[1] + 4, hand = (a, l) => { for (let i = 0; i <= l; i++) R(Math.round(cx + Math.sin(a) * i), Math.round(cy - Math.cos(a) * i), 1, 1, INK); }; hand(h / 12 * 6.283, 2); hand((h % 1) * 6.283, 3); }
    for (const [x, y] of B.points.lights || []) { const st = lit ? 'on' : 'low'; if (this.has('light_' + st)) { if (this.has('glow_' + st)) this.piece('glow_' + st, x - 15, y + 5); this.piece('light_' + st, x - 4, y - 6); } else { R(x - 3, y, 7, 2, INK); R(x - 2, y + 1, 5, 1, lit ? '#ffe9a0' : '#8a8468'); } }
    const tk = S.orders.filter(o => o.state === 'ticket' || o.state === 'making'); tk.forEach((o, i) => { const n = B.ticketAt.length, p = B.ticketAt[i % n], row = Math.floor(i / n), x = p[0] - 3 + row, y = p[1] - 1 + row * 3, nm = o.state === 'making' ? 'ticket_up' : 'ticket_new'; if (this.has(nm)) return this.piece(nm, x, y); R(x, y, 5, 6, INK); R(x + 1, y, 3, 5, o.state === 'making' ? '#ffe08a' : '#fff'); R(x + 1, y + 2, 2, 1, '#8a90b0'); });
    // against the back wall
    const state = n => { if (!B.machines || !B.machines[n]) return n === 'sink' ? (B.seats.some(s => s.dirty) || S.staff.some(w => w.doing === 'wash') ? 'dishes' : 'empty') : n === 'pie_case' ? ['full', 'half', 'half', 'empty'][Math.min(3, Math.floor(S.count.served / 25))] : n === 'soda' ? 'ok' : '';
      if (!S.works(n)) return 'broken'; const on = !!at(B.machines[n]); return n === 'coffee' ? 'ok' : n === 'fryer' ? (on ? 'bubbling' : 'off') : n === 'toaster' ? (on ? 'on' : 'off') : !lit ? 'off' : on && n === 'griddle' ? (S.fx.some(f => f.kind === 'smoke') ? 'smoking' : 'cooking') : 'hot'; };
    ex('back'); for (const [n, q] of Object.entries(T).filter(z => z[1].layer === 'back' && z[1].size).sort((a, b) => (a[1].sort || 0) - (b[1].sort || 0))) {
      if (n === 'bench_wait' && ups.has('juke')) { this.up('juke', S.cust.some(c => c.spot === 'juke' && c.coinT > S.t) ? 'coin' : S.juke > 0 ? 'on' : 'off'); if (S.juke > 0 && this.has('juke_note_0')) for (let i = 0; i < 2; i++) { const z = still() ? .4 : (this.t * .45 + i / 2) % 1; ctx.globalAlpha = Math.min(1, 2 - 2 * z); this.piece('juke_note_' + (Math.floor(this.t * .45 + i / 2) * 2 + i) % 4, 29 + i * 6 + Math.round(Math.sin(z * 6 + i) * 2), 44 - Math.round(z * 14)); ctx.globalAlpha = 1; } if (this.has('bench_wait_short')) { this.piece('bench_wait_short'); continue; } } if (n === 'pie_case' && ups.has('pie')) { this.up('pie', !lit ? 'empty' : S.staff.some(w => w.spot === 'pie' && w.doing === 'pour') ? 'open' : ['full', 'full', 'half', 'half'][Math.floor((S.count.extras || 0) / 6) % 4]); continue; }
      if (ups.has('long') && n === 'griddle') { this.up('long', !S.works(n) ? 'broken' : !lit ? 'off' : S.fx.some(f => f.kind === 'smoke') ? 'smoking' : at('griddle') || at('griddle_2') ? 'cooking' : 'hot'); continue; } if (ups.has('long') && n === 'toaster' && this.has('toast_cart')) continue;
      if (n === 'fryer' && ups.has('basket')) { const c = at('fryer'), own = this.has('fryer2_off'); if (!own) this.thing(n, state(n)); this.up('basket', !S.works(n) ? 'broken' : !c ? 'off' : !['fries', 'rings'].includes(c.dish) ? 'on' : (S.t - c.t0) / c.secs < .78 ? 'down' : 'up_' + c.dish); continue; }
      this.thing(n, state(n));
    }
    for (const k of ['mixer', 'soup']) if (ups.has(k)) this.up(k, lit && S.staff.some(w => w.doing === 'pour' && w.task && w.task.extra === { mixer: 'shake', soup: 'soup' }[k]) ? 'on' : k === 'soup' && lit && !S.extras.includes('soup') ? 'off' : k === 'soup' && lit ? 'hot' : 'off');
    if (S.works('coffee') && this.has('pot_half') && !S.staff.some(w => w.carry === 'pot')) this.piece('pot_' + (lit ? ['full', 'half', 'half', 'low'][S.count.poured % 4] : 'empty'));
    for (const [spot, c] of Object.entries(S.cooking)) { const m = Object.keys(B.machines).find(m => B.machines[m] === spot), mv = ups.has('long') && B.ups.moves.long, q = mv && mv.food[m] ? Object.assign({}, T.griddle, { food_at: mv.food[m] }) : mv && m === 'toaster' ? Object.assign({}, T.toaster, { at: mv.toaster.on }) : T[m]; if (!q || m === 'fryer' || m === 'toaster' && this.has('toaster_on')) { if (!q) continue; } const f = q.food_at ? q.food_at[0] : [q.at[0] + q.size[0] / 2, q.at[1] + 2], n = 'cooking_' + c.dish, k = (S.t - c.t0) / c.secs;
      if (m !== 'fryer' && m !== 'toaster') for (const g of q.food_at && c.dish !== 'omelette' ? q.food_at.slice(0, 2) : [f]) if (this.has(n)) this.piece(k < .35 && this.has('raw_' + c.dish) ? 'raw_' + c.dish : n, g[0] - 3, g[1] - 4); else { const cc = COL[c.dish] || ['#c98', '#a76']; R(g[0] - 2, g[1] - 1, 5, 2, k > .5 ? cc[0] : '#f6e8d0'); R(g[0] - 1, g[1] - 1, 2, 1, cc[1]); }
      if (!still()) for (let i = 0; i < 3; i++) { const u = (this.t * .9 + i / 3) % 1; ctx.globalAlpha = .5 * (1 - u); R(Math.round(f[0] + Math.sin(u * 6 + i) * 2), Math.round(f[1] - 3 - u * 12), 2, 2, '#fff'); ctx.globalAlpha = 1; } }
    // the other floors have their own back-to-front order, and so do the room and the street
    const all = [...S.staff, ...S.cust], up = p => p.y < 14 && !p.on, order = Z => Z.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const U = [], addU = (z, f) => U.push([z, U.length, f]), us = B.up_sort || {}; for (const [n, q] of Object.entries(T)) if (q.layer === 'upstairs') addU(q.sort != null ? q.sort : us[n] != null ? us[n] : 1, () => this.thing(n, '')); for (const e of X) if (e.layer === 'upstairs') addU(e.sort || 1, () => this.piece(e.piece, ...(e.at || [])));
    if (this.has('waffle_box') && !ups.has('waffle')) addU(9, () => this.piece('waffle_box'));      // still in its box, by the freezer
    for (const p of all) if (up(p)) addU(p.desk ? 12.4 : p.y + .2, () => this.person(p)); order(U).forEach(z => z[2]());
    const Z = [], add = (z, f) => Z.push([z, Z.length, f]);
    if (ups.has('waffle')) add(88.1, () => { const c = at('waffle'), z = c ? (S.t - c.t0) / c.secs : 0; if (this.has('waffle_stand')) this.piece('waffle_stand'); this.up('waffle', !lit ? 'off' : !c ? 'on' : z < .2 ? 'pour' : z < .85 ? 'cook' : 'done'); });
    if (ups.has('long') && this.has('toast_cart')) add(88.1, () => { this.piece('toast_cart'); const on = S.works('toaster') && at('toaster'), P = B.ups.moves.long.toaster; this.thing('toaster', on ? 'on' : S.works('toaster') ? 'off' : 'broken', on ? P.on : P.off); });
    for (const [n, q] of Object.entries(T)) if (q.layer === 'sorted' && q.sort != null && q.size && Array.isArray(q.at) && n !== 'stool' && !(n === 'cars' && this.has('car_1'))) add(q.sort, () => this.thing(n, n === 'register' ? (S.staff.some(w => w.spot === 'register' && w.doing) ? 'open' : 'shut') : ''));
    for (const e of X) if (e.layer === 'sorted') add(e.sort, () => this.bit(e));
    if (this.has('bell_still')) add(84.6, () => this.piece(S.fx.some(f => f.kind === 'ding' && f.t < .5) ? 'bell_hit' : 'bell_still'));
    if (T.booths) for (const x of T.booths.x) for (const [n, q] of Object.entries(T.booths.parts)) add(q.sort, () => { const m = n === 'table' && B.seats.some(s => s.dirty && s.face !== 'up' && s.x > x && s.x < x + 36) ? 'booth_table_dirty' : n === 'table' ? 'booth_table_clean' : 'booth_' + n; if (this.has(m)) return this.piece(m, x + (n === 'table' ? 9 : n === 'bench_r' ? 25 : 0), n === 'table' ? 73 : 64); R(x + q.dx, q.y, q.size[0], q.size[1], INK); R(x + q.dx + 1, q.y + 1, q.size[0] - 2, q.size[1] - 2, n === 'table' ? '#f2f2ee' : '#c8434a'); });
    for (const s of B.seats) {
      const stool = s.face === 'up', zp = stool ? ((T.counter && T.counter.sort) || 82) + .3 : 83.5, py = s.plate[1] + (stool ? 1 : 3);
      if (stool) add(shut ? 82.7 : s.y - .1, () => { const x = s.x - 4, y = shut ? s.plate[1] - 8 : s.y - 7, n = shut ? 'stool_up' : 'stool_down'; if (this.has(n)) return this.piece(n, x, y); R(x, y + (shut ? 6 : 0), 8, 3, INK); R(x + 1, y + (shut ? 7 : 1), 6, 1, '#e8464c'); R(x + 3, y + (shut ? 0 : 3), 2, 6, '#8f96aa'); });
      const c = s.by, here = c && c.seat2 === s, pl = here && c.plate, e = pl && c.ate ? 1 : pl && c.eating ? 1 - c.useT / (c.useT0 = c.useT0 || c.useT) : 0;
      if (pl) add(zp, () => this.dish(pl.dish, s.plate[0], py, e)); else if (s.dirty && !s.dirty.wiping) add(zp, () => this.dish(s.dirty.dish, s.plate[0], py, 1)); else if (s.dirty && this.has('cloth')) add(zp, () => this.piece('cloth', s.plate[0] - 3 + Math.round(Math.sin(this.t * 9) * 3), py - 4));
      if ((here && c.coffeeOn) || (s.dirty && s.dirty.cup && !s.dirty.wiping)) add(zp + .1, () => { const x = s.plate[0] + (s.face === 'left' ? -8 : 4), y = py - 7, n = s.dirty || e > .8 ? 'mug_empty' : 'mug'; if (this.has(n)) return this.piece(n, x, y); R(x, y, 4, 4, INK); R(x + 1, y + 1, 2, 2, '#fff'); });
    }
    for (const s of B.seats) { const c = s.by, x = c && c.seat2 === s && c.extraOn || s.dirty && !s.dirty.wiping && s.dirty.x, done = !!s.dirty || c && c.ate; if (x) add((s.face === 'up' ? ((T.counter && T.counter.sort) || 82) + .3 : 83.5) + .1, () => this.treat(x, s.plate[0] + (s.face === 'left' ? 7 : -8), s.plate[1] + (s.face === 'up' ? 1 : 3), done)); }
    S.pass.forEach((p, i) => { if (p) add(84.7, () => this.dish(p.dish, B.passAt[i][0], B.passAt[i][1])); });
    for (const d of S.drops) add(d.y, () => { const n = d.k + '_floor'; if (this.has(n)) return this.piece(n, d.x - 3, d.y - 1); R(Math.round(d.x) - 2, Math.round(d.y), 5, 1, '#8f96aa'); R(Math.round(d.x) + 2, Math.round(d.y) - 1, 1, 3, '#8f96aa'); });
    for (const p of all) if (!up(p)) add(p.on === 'ladder' ? 97 : p.on ? Math.max(99, p.y) : p.seat2 && p.seat2.face !== 'up' ? 81.5 + p.y / 1000 : p.y + .2, () => this.person(p));
    const edge = B.front || 98.5; order(Z); for (const z of Z) if (z[0] <= edge) z[2]();
    // the front edge, then smoke, coins and the bell
    for (const [n, q] of Object.entries(T)) if (q.layer === 'front') { if (q.boxes) for (const b of q.boxes) if (this.has(n)) this.piece(n, b[0], b[1]); else R(b[0], b[1], b[2], b[3], '#6a4a40'); else if (n === 'door' && !this.has('door_closed')) { const [x, y] = q.at, [w, h] = q.size; ctx.globalAlpha = .75; R(x, y, 2, h, '#8c5632'); R(x + w - 2, y, 2, h, '#8c5632'); R(x, y, w, 2, '#8c5632'); ctx.globalAlpha = 1; } else if (n !== 'floor_edge' || this.has(n)) this.thing(n, n === 'door' ? (all.some(p => p.on === 'door') ? 'open' : 'closed') : ''); }
    this.outside(env, () => { for (const z of Z) if (z[0] > edge) z[2](); });      // everybody out on the sidewalk is in front of the floor's cut edge
    for (const f of S.fx) this.puff(f);
    if (S.broken.size && !still()) for (const m of S.broken) { const q = T[m]; if (!q) continue; for (let i = 0; i < 4; i++) { const u = (this.t * .35 + i / 4) % 1; ctx.globalAlpha = .55 * (1 - u); const r = 2 + Math.round(u * 4); R(Math.round(q.at[0] + q.size[0] / 2 + Math.sin(u * 5 + i * 2) * 4) - r / 2, Math.round(q.at[1] - u * 22) - r / 2, r, r, '#4a4658'); ctx.globalAlpha = 1; } }
    this.light(env, shut); for (const p of all) this.emote(p);
    this.words(ctx, v, all); if (this.over) this.over(ctx, v);
  }
  puff(f) {
    const u = f.t / f.secs, R = this.R.bind(this), c = this.ctx; c.globalAlpha = Math.max(0, 1 - u);
    if (f.kind === 'smoke') for (let i = 0; i < 6; i++) { const r = 3 + Math.round(u * 5); R(Math.round(f.x + Math.sin(i * 2 + u * 3) * (3 + u * 5)) - 2, Math.round(f.y - u * 16 + i * 2), r, r, i % 2 ? '#5a5668' : '#7a768a'); }
    else if (f.kind === 'coin') { const y = Math.round(f.y - u * 8); R(Math.round(f.x) - 2, y, 5, 5, INK); R(Math.round(f.x) - 1, y + 1, 3, 3, '#ffd23c'); }
    else if (f.kind === 'ding') for (const [a, b] of [[-5, -3], [0, -6], [5, -3]]) R(Math.round(f.x + a * (1 + u)), Math.round(f.y + b * (1 + u)), 1, 2, '#ffd23c');
    else for (let i = 0; i < 2; i++) R(Math.round(f.x + i * 2 + Math.sin(u * 6 + i)), Math.round(f.y - u * 6), 1, 2, '#fff');
    c.globalAlpha = 1;
  }
  // things outdoors take the hour's light (the backdrop has it painted in): drawn apart, tinted, then put in place
  outside(env, f) {
    const q = this.bgHas && { morning: ['255,214,180', .1], evening: ['120,70,120', .25], night: ['22,26,70', .55] }[env.time]; if (!q) return f();
    const P = this.pic, o = this.out || (this.out = document.createElement('canvas')), main = this.ctx; if (o.width !== P.w || o.height !== P.h) { o.width = P.w; o.height = P.h; }
    const c = o.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, P.w, P.h); c.imageSmoothingEnabled = false; c.translate(-P.x, -P.y); this.ctx = c; try { f(); } finally { this.ctx = main; }
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(${q[0]},${q[1]})`; c.fillRect(P.x, P.y, P.w, P.h); main.drawImage(o, P.x, P.y);
  }
  light(env, shut) {
    const P = this.pic, c = this.ctx, b = this.B.layout.bands || {}, in0 = b.upstairs_wall ? b.upstairs_wall[0] : 0, in1 = b.diner_floor ? b.diner_floor[1] + 6 : P.y + P.h, dark = env.time === 'night';
    if (!this.bgHas && (dark || env.time === 'evening')) { c.fillStyle = dark ? 'rgba(22,24,74,.5)' : 'rgba(120,60,90,.16)'; c.fillRect(P.x, in1, P.w, P.y + P.h - in1); c.fillRect(P.x, P.y, P.w, in0 - P.y); }
    if (env.weather === 'rain' || env.weather === 'snow') { const sn = env.weather === 'snow'; c.fillStyle = sn ? '#fff' : 'rgba(200,220,255,.7)'; for (let i = 0; i < 90; i++) { const j = i * i * 7 + i * 53, x = P.x + (j * 1.7 + this.t * (sn ? 6 : 14)) % P.w, h = P.y + (j * 3.1 + i * 11 + this.t * (sn ? 16 : 150)) % P.h; if (h < in0 - 12 || h > in1) c.fillRect(Math.round(x), Math.round(h), 1, sn ? 1 : 4); } }
    if (!shut) return;
    const desk = this.sim.staff.find(w => w.desk), D = this.B.spots.office_1; c.fillStyle = 'rgba(16,18,60,.62)';
    if (!desk || !D) return void c.fillRect(P.x, in0, P.w, in1 - in0);
    // closed, with one lamp on upstairs
    const x = D[0] - 10, y = D[1] - 14; c.save(); c.beginPath(); c.rect(P.x, in0, P.w, in1 - in0); c.clip(); const g = c.createRadialGradient(x, y, 14, x, y, 70); g.addColorStop(0, 'rgba(255,210,120,.12)'); g.addColorStop(.35, 'rgba(60,40,60,.25)'); g.addColorStop(1, 'rgba(16,18,60,.62)');
    const f = b.upstairs_floor ? b.upstairs_floor[1] : in1; c.fillStyle = g; c.fillRect(P.x, in0, P.w, f - in0); c.fillStyle = 'rgba(16,18,60,.62)'; c.fillRect(P.x, f, P.w, in1 - f); c.restore();
  }
  words(ctx, v, all) {
    v.screen(); const k = v.dpr, rows = [];
    const L = all.filter(p => p.bubble).map(p => [p, p.bubble.text, null]); if (this.tagged && all.includes(this.tagged.p) && this.o.tag) L.push([this.tagged.p, this.o.tag(this.tagged.p), { bg: '#fff3c8' }]);
    for (const [p, text, o] of L) {
      if (!text) continue; const [wx, wy] = this.world(p.x, p.y - 21), [sx, sy] = v.ws(wx, wy); if (sx < -10 || sx > v.W + 10) continue;
      let y = sy * k; for (const r of rows) if (Math.abs(r.cx - sx * k) < (r.w / 2 + 80 * k) && y > r.y - 4 * k && y - 40 * k < r.y + r.h) y = r.y - 6 * k;
      const b = drawBubble(ctx, sx * k, y, text, k, Object.assign({ size: 19, maxW: 165 }, o || {})); rows.push({ cx: b.x + b.w / 2, y: b.y, w: b.w, h: b.h });
    }
  }
}
