// Windows Up: a shift at the car wash. Mabel's own tunnel runs on top, the same pieces and the same size as the side view, with the arches moved closer together so they all fit; who's coming next waits out on the street, and the tank and the handles are underneath.
// The shift without pictures is arches_sim.js. The words are data/shift/arches.json.
import { Job, STRIP, clamp, INK, Snd, buzz, box, text, wrap, spr, art, put } from './repair.js';
import { sheet, has, part } from './frame.js';
import { Sim, CLEAN, SOAPY } from './arches_sim.js';
import { stamp, words, line as told, load as wordsFor } from './words_shift.js';
export { Sim } from './arches_sim.js';
let S = null, BG = null, bgFor = '', card = 0;
export const SOUNDS = ['shower_loop', 'foam_loop', 'fog_hiss', 'tapwater', 'garage_loop', 'washer_loop', 'clunk', 'switch', 'gurgle', 'splash_floor', 'squirt', 'drip', 'steam', 'mop_1', 'car_pass', 'car_toot', 'bump', 'hose_loop', 'tap_metal_1', 'tap_metal_2', 'tap_metal_3', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); [S] = await Promise.all([sheet('wash', 'assets/biz/wash_view'), wordsFor(['arches'])]); fill(); };
const bg = season => { if (bgFor === season) return; bgFor = season; const i = new Image(); i.onload = () => { BG = i; }; i.src = new URL('../../assets/biz/wash_' + season + '_day.png', import.meta.url).href; };
const H = k => told('arches', 'hints', k), N = k => told('arches', 'start', k);
export const info = { id: 'arches', title: 'Windows Up', kind: 'day', ghost: true, steps: [] };
const fill = () => Object.assign(info, { blurb: N('blurb'), pause: N('pause'), done: N('done'), undone: N('done'), best: N('best'), go: N('go'), steps: [N('steps0'), N('steps1'), ...[['new_window'], ['new_top'], ['new_couch', 'new_tank'], ['new_wax', 'new_tank']][card].map(N)] });
export const cardFor = level => { card = clamp(level | 0, 0, 3); fill(); };
const WIN = { sedan: [23, 6, 30, 8], hatch: [15, 6, 24, 8], pickup: [28, 5, 36, 8], van: [35, 6, 40, 8], ragtop: [20, 3, 26, 8], boat: [26, 6, 33, 8], lifted: [26, 5, 34, 8], midpickup: [29, 6, 35, 8], suv3: [33, 6, 39, 8], dually: [38, 6, 44, 9] }, LOOK = ['dirty', 'soapy', 'clean', 'shine'], BODY = { dez: 'bailey_dez' };
const INKS = [['#f08ac0', '#ffc4e0', '#b04a86'], ['#3f9be0', '#a8d8ff', '#24609c'], ['#f0b030', '#ffe08a', '#a86f14']], NAME = ['soap', 'water', 'wax'];
const COUCH = art(['..kkkkkkkkkkkkkk..', '.kggyggggyggggyk..', 'kkggyggggyggggykkk', 'kgkgyggggyggggkggk', 'kgkkkkkkkkkkkkkggk', 'kgkllllklllllkkggk', 'kgkkkkkkkkkkkkkggk', 'kggggggggggggggggk', '.kkkkkkkkkkkkkkkk.'], { k: INK, g: '#7d8f4a', y: '#c0a850', l: '#9db060' });
const H0 = 34, HT = 54;      // where the water starts, and how far it falls

export class View extends Job {
  constructor(sim, F) {
    super(sim, F, 6); this.outro = 2.6; bg(F.o.season || 'fall'); this.q = []; this.fallA = sim.at.map(() => [0, 0]); this.pull = sim.at.map(() => 0); this.wob = 0; this.host = this.r() < .6 ? 'terry' : 'brianna'; this.mc = document.createElement('canvas').getContext('2d'); this.said1 = {}; this.shown = new Set(); this.exitT = 0;
    this.words = words('arches', { clean: sim.cars.some(c => c.id === 'dez') }); for (const c of sim.cars) c.body = c.id === 'neighbor' ? this.r.pick(['walker_1', 'walker_3', 'walker_4', 'walker_5', 'walker_7']) : BODY[c.id] || c.id; this.lay();
  }
  begin() { this.tellq(this.host + '_hello'); }
  layout() { this.lay(); }
  lay() {
    const G = this.G; this.ox = Math.round((G.AW - 130) / 2); this.ry = G.top + 17 + STRIP; this.B = Math.round(G.bottom - 30); const all = this.B - this.ry; this.lh = 29; this.rh = clamp(all - this.lh - 72, 80, 92); this.wy = 98 - this.rh; this.L0 = this.ry + this.rh; this.P = this.L0 + this.lh; const ph = this.B - this.P; this.th = clamp(Math.round(ph * .26), 13, 24); this.hy = this.P + this.th + 7;
  }
  X(x) { return Math.round(x) + this.ox; } Y(y) { return y - this.wy + this.ry; }
  hx(a) { return this.X(clamp(this.sim.at[a], 18, 112)); }
  // ---------------------------------------------------------------- the thumb: whichever handle it's nearest. Slide over to the next one without letting go
  near(x) { let b = 0, d = 1e9; this.sim.at.forEach((_, a) => { const e = Math.abs(x - this.hx(a)) - (a === this.sim.hand ? 4 : 0); if (e < d) { d = e; b = a; } }); return b; }
  down(x, y) { if (this.sim.over || y < this.P + 2 || y > this.B + 8) return; this.hold = { x, y }; this.sim.hold(this.near(x)); this.drain(); }
  move(x, y) { if (!this.hold) return; this.hold.x = x; this.hold.y = y; const a = this.near(x); if (a !== this.sim.hand) { this.sim.hold(a); this.drain(); } }
  up() { this.hold = null; this.sim.hold(-1); this.drain(); }
  // ---------------------------------------------------------------- what happened, and what it sounds like
  at(t, f) { this.q.push([this.t + t, f]); }
  cx(c) { return clamp(this.X(this.sim.left(c) + c.w / 2), 24, this.G.AW - 24); }
  hear([k, a]) {
    const s = this.sim; if (k === 'on') { Snd.play('clunk', { vol: .45 }); buzz(10); } if (k === 'off') { Snd.play('switch', { vol: .35 }); Snd.play('drip', { vol: .3, delay: .22 }); }
    if (k === 'come') { const w = a.what, L = a.id === 'lonnie' ? this.r.pick(['lonnie_wait', 'lonnie_drums', 'feather_wait', 'feather_window']) : a.id !== 'neighbor' ? a.id + '_wait' : w === 'couch' && !this.said1.couch ? (this.said1.couch = 'neighbor_couch') : !a.i ? null : this.r() < .3 ? 'neighbor_wait' : this.r() < .35 ? 'gerald_wait' : null; if (L) this.at(.5, () => this.tellq(L)); }
    if (k === 'in') { Snd.play('bump', { vol: .25 }); }
    if (k === 'splash') Snd.play('squirt', { vol: .5 });
    if (k === 'soaked') { const { c, a: by } = a; Snd.play('splash_floor', { vol: .9 }); buzz([30, 30, 50]); this.shake = this.rm ? 0 : .18; this.pop(H('pop_wet'), this.cx(c), this.Y(62), '#ff9a8a'); const x = this.X(s.left(c) + (c.z[0] + c.z[1]) / 2); this.bits.burst(16, x, this.Y(76), i => ({ vx: (i - 7.5) * 9, vy: -46 - (i % 4) * 10, g: 160, life: .7, c: i % 3 ? '#a8d8ff' : '#fff' })); c.wave = this.t + 2.4;
      const male = ['walker_3', 'walker_5'].includes(c.body), hs = this.host === 'terry' ? c.what === 'window' && male && 'terry_window' : c.what === 'couch' ? 'brianna_couch' : 'brianna_window', own = c.id === 'lonnie' ? (by ? 'lonnie_bad' : 'feather_bad') : c.id === 'roni' ? 'roni_bad' : c.what === 'top' ? 'neighbor_top' : c.what === 'window' && male && this.r() < .5 ? 'gerald_window' : null; this.at(.35, () => this.tellq(own && (!hs || this.r() < .65 || c.id !== 'neighbor') ? own : hs || own, 1)); }
    if (k === 'dry') { Snd.play('gurgle', { vol: .9 }); buzz([40, 40, 40]); this.wob = 1; if (this.host === 'terry') this.tellq('terry_tank'); }
    if (k === 'back') Snd.play('tap_metal', { vol: .25 });
    if (k === 'towel') { Snd.play('mop_1', { vol: .4 }); this.puffs(a, '#fff'); } if (k === 'blow') { this.pop(H('pop_blow'), this.cx(a), this.Y(62), '#dfe5ff'); Snd.play('steam', { vol: .5 }); this.puffs(a, '#dff1ff'); }
    if (k === 'fin') this.fin(a); if (k === 'gone') { Snd.play('car_pass', { vol: .16 }); if (a.good || a.real) Snd.play('car_toot', { vol: .3 }); } if (k === 'end') this.tellq(this.host + '_close', 1);
  }
  puffs(c, col) { const x = this.X(this.sim.left(c)); this.bits.burst(14, x, this.Y(78), i => ({ x: x + i * c.w / 14, vx: 14 + i, vy: -10 - (i % 3) * 8, g: 10, life: .55, c: col })); }
  fin(c) {
    const x = this.cx(c), y = this.Y(62); if (c.good && !c.real || c.real) { Snd.play('ting_metal', { vol: .45 }); if (!c.blown) this.pop(H('pop_good'), x, y); const X = this.X(this.sim.left(c)); this.bits.burst(9, X, this.Y(74), i => ({ x: X + 3 + i * c.w / 9, vy: -16 - (i % 3) * 8, g: 20, life: .8, c: i % 2 ? '#ffe9a0' : '#fff' })); } else { this.run = 0; if (!c.soaked) this.pop(H(c.none ? 'pop_none' : c.soap > c.dirt ? 'pop_soap' : 'pop_miss'), x, y, '#ff9a8a'); }
    const L = c.real ? c.id + '_good' : c.id === 'lonnie' && c.soaked && c.miss < .1 ? 'lonnie_shiny' : c.id === 'dot' && c.soap > 3 ? 'dot_bad' : c.good ? c.id !== 'neighbor' ? (c.id === 'lonnie' && this.r() < .4 ? 'feather_good' : c.id + '_good') : this.r() < .55 ? c.z && this.host === 'brianna' ? 'brianna_good' : this.host === 'terry' && this.r() < .5 ? 'terry_good' : this.r.pick(['neighbor_good', 'gerald_good']) : null : null; if (L) this.at(.3, () => this.tellq(L, c.id !== 'neighbor'));
  }
  // ---------------------------------------------------------------- somebody talking
  tellq(key, now) { if (this.talking() && !now) return; const L = this.words.say(key); if (!L) return; const G = this.G; this.lines = []; for (const [who, s] of L) { const W = q => wrap(this.mc, q, G.AW - 31, 7.111); let cur = ''; const out = q => { const w = W(q); for (let i = 0; i < w.length; i += 2) this.lines.push([who, w.slice(i, i + 2).join(' ')]); }; for (const q of s.match(/[^.?!]+[.?!]+["”]?\s*|[^.?!]+$/g) || [s]) { const n = (cur + q).trim(); if (cur && W(n).length > 2) { out(cur.trim()); cur = q; } else cur += q; } if (cur.trim()) out(cur.trim()); } this.page(); }
  page() { const q = this.lines.shift(); if (!q) { this.talk = null; return; } this.face = this.head(q[0]); this.talk = { s: q[1], key: q[0], t0: this.t, end: this.t + 1.1 + q[1].length * .036 }; }
  head(id) { this.heads = this.heads || {}; const c0 = id === 'neighbor' && this.sim.cars.filter(c => c.id === 'neighbor' && c.came && !c.out).sort((a, b) => (b.what ? 1 : 0) - (a.what ? 1 : 0))[0], b = id === 'neighbor' ? c0 ? c0.body : 'walker_5' : BODY[id] || id; if (b in this.heads) return this.heads[b]; const c = document.createElement('canvas'); c.width = c.height = 16; return (this.heads[b] = this.body(c.getContext('2d'), b, 'idle_0', 8, 18) ? c : null); }
  body(c, id, n, x, y) { for (const k of ['wash', 'people', 'town', 'legends']) if (has(k, id + '_' + n)) return spr(c, k, id + '_' + n, Math.round(x) - 12, Math.round(y) - 23); return false; }
  headTop(id) { this.tops = this.tops || {}; if (id in this.tops) return this.tops[id]; const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d'); if (!this.body(x, id, 'walk_right_0', 12, 23)) return 0; const d = x.getImageData(0, 0, 24, 24).data; let i = 3; while (i < d.length && !d[i]) i += 4; return (this.tops[id] = Math.floor(i / 96)); }
  // ---------------------------------------------------------------- time
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); for (const e of this.q) if (this.t >= e[0]) { e[2] = 1; e[1](); } this.q = this.q.filter(e => !e[2]); if (this.lines && this.t > (this.talk ? this.talk.end : 0)) this.page(); const wet = s.on.map((v, a) => v ? 1 : 0), run = !s.over;
    s.at.forEach((_, a) => { const on = s.hand === a, f = this.fallA[a]; this.pull[a] += ((on ? 1 : 0) - this.pull[a]) * Math.min(1, dt * 26); if (on && (!s.dry || a > 1)) { f[0] = Math.min(1, f[1] > 0 ? dt / .09 : f[0] + dt / .09); f[1] = 0; } else if (f[0] > 0) { f[0] = Math.min(1, f[0] + dt / .09); f[1] += dt / .09; if (f[1] >= 1) f[0] = f[1] = 0; } if (this.fallA[a][0] > .9 && !this.rm && Math.floor(this.t * 30) !== Math.floor((this.t - dt) * 30)) this.bits.add({ x: this.X(s.at[a]) + this.r.span(-6, 6), y: this.Y(87), vx: this.r.span(-22, 22), vy: this.r.span(-30, -12), g: 150, life: .35, c: INKS[a][this.r() < .5 ? 1 : 0] }); });
    this.wob = Math.max(0, this.wob - dt * 1.4); Snd.loop('fog_hiss', wet[0] * .16, null, .04); Snd.loop('foam_loop', wet[0] * .5, null, .04); Snd.loop('shower_loop', wet[1] * .5, null, .04); if (wet.length > 2) Snd.loop('hose_loop', wet[2] * .4, null, .04); Snd.loop('tapwater', run && s.hand < 0 && s.tank < s.cap - .02 ? .12 : 0, null, .06); Snd.loop('garage_loop', run ? .05 : 0, null, .1); const bx = this.brushX(); Snd.loop('washer_loop', run && s.cars.some(c => !c.out && s.left(c) < bx + 8 && s.nose(c) > bx - 8) ? .16 : 0, null, .1);
  }
  brushX() { return (this.sim.at[0] + this.sim.at[1]) / 2; }
  // ---------------------------------------------------------------- the pointing hand
  show() { const s = this.sim; if (s.over || this.hold) return null; for (let a = s.at.length - 1; a >= 0; a--) for (const c of s.cars) { if (c.fin || c.real && s.cars.indexOf(c) > 1) continue; const m = Math.round(s.col(c, s.at[a])); if (m < 6 || m > c.w || c.z && m > c.z[0] - 8 && m < c.z[1] + 3 || c.st[clamp(m - 5, 0, c.w - 1)] !== a) continue; const x = this.hx(a), y = this.gripY(a); return { step: 'hold' + a, id: 'h' + a + c.i, wait: c.i ? 6 : .5, sp: 6, path: [[x, y], [x, y + 10]] }; } return null; }
  hint() {
    const s = this.sim, C = s.cars.filter(c => c.came && !c.fin); this.noStripTalk = false; if (s.over) return ''; if (s.dry) { this.noStripTalk = true; return H('dry'); } if (s.tank < s.cap * .3 && s.hand >= 0 && s.hand < 2) { this.noStripTalk = true; return this.tk ? H('low') : N('new_tank'); } if (s.tank < s.cap * .3) this.tk = 1;
    const c = C[0]; if (c && c.i === 0 && s.level === 0) { this.noStripTalk = s.nose(c) > 0; if (!c.st.some(v => v)) return N('steps0'); if (s.nose(c) > s.at[1] - 10 && !c.st.some(v => v === CLEAN)) return H('rinse'); } if (c && c.i === 0 && s.level === 3 && s.nose(c) > 0) { this.noStripTalk = s.nose(c) > s.at[1]; return N('new_wax'); } for (const z of C) { const w = { window: 'new_window', back: 'new_window', top: 'new_top', couch: 'new_couch' }[z.what]; if (!w || ![['new_window'], ['new_window', 'new_top'], ['new_top', 'new_couch'], ['new_couch']][s.level].includes(w) || this.shown.has(w) && this.shown[w] !== z.i) continue; this.shown.add(w); this.shown[w] = z.i; if (s.nose(z) > -96 && s.left(z) < s.at[1]) return N(w); } return '';
  }
  // ---------------------------------------------------------------- the tunnel
  pc(c, n, x, y) { return spr(c, 'wash', n, Math.round(x), Math.round(y)); }
  room(c) {
    const s = this.sim, G = this.G, ox = this.ox, t = this.rm ? 0 : this.t, f3 = Math.floor(t * 9) % 3, f2 = Math.floor(t * 8) % 2; c.save(); c.beginPath(); c.rect(ox, this.ry, 130, this.rh); c.clip(); c.fillStyle = '#eef3f8'; c.fillRect(ox, this.ry, 130, this.rh); if (BG) c.drawImage(BG, 80, 84 + this.wy, 130, this.rh, ox, this.ry, 130, this.rh); if (!S) { c.restore(); return; }
    const Y = y => this.Y(y), A = ['soap_arch', 'rinse_arch', 'wax_arch'], bx = this.X(this.brushX()), busy = s.cars.some(q => !q.out && s.left(q) < this.brushX() + 10 && s.nose(q) > this.brushX() - 10), bf = busy ? f3 : 0; this.pc(c, 'conveyor_' + (Math.floor(s.t * s.v / 4) % 2), ox - 40, Y(84)); s.at.forEach((ax, a) => { const w = a ? 11 : 12; this.pc(c, A[a], this.X(ax) - w, Y(20)); if (s.hand === a && (!s.dry || a > 1)) { c.fillStyle = INKS[a][1]; c.fillRect(this.X(ax) - w + 1, Y(19), w * 2 - 2, 1); } }); this.pc(c, 'brush_far_' + bf, bx - 6, Y(18));
    if (s.up.blower && s.at.length < 3) { c.save(); c.beginPath(); c.rect(ox + 105, this.ry, 25, this.rh); c.clip(); this.pc(c, 'blower_on', ox + 105, Y(22)); c.restore(); }
    for (const q of s.cars) if (!q.out && s.nose(q) > -2) this.car(c, q, this.X(s.left(q)), Y(70), false);
    s.at.forEach((ax, a) => this.water(c, a, this.X(ax), f3, f2)); if (s.up.soap) for (const q of s.cars) if (!q.out && s.nose(q) > 0) this.gauge(c, q);
    c.restore();
  }
  water(c, a, x, f3, f2) { const [h, tl] = this.fallA[a]; if (h <= 0) return; const w = 8, y0 = this.Y(H0) + Math.round(tl * HT), y1 = this.Y(H0) + Math.round(h * HT); if (y1 <= y0) return; c.save(); c.beginPath(); c.rect(x - w, y0, w * 2 + 1, y1 - y0); c.clip(); c.globalAlpha = .4; c.fillStyle = INKS[a][1]; c.fillRect(x - w + 2, y0, w * 2 - 3, y1 - y0); c.globalAlpha = 1; if (a === 0) this.pc(c, 'soap_foam_' + f3, x - 9, this.Y(37)); if (a === 1) this.pc(c, 'rinse_spray_' + f2, x - 11, this.Y(34)); if (a === 2) this.pc(c, 'wax_drip_' + f2, x - 8, this.Y(34)); c.restore(); }
  // what's left on it, one line under the car: brown is dirt, pink is soap, yellow still wants its wax
  gauge(c, q) { const s = this.sim, x0 = this.X(s.left(q)), y = this.Y(91); c.fillStyle = INK; c.fillRect(x0 - 1, y - 1, q.w + 2, 4); for (let i = 0; i < q.w; i++) { const v = q.st[i], z = q.z && i >= q.z[0] - s.near && i <= q.z[1] + s.near; c.fillStyle = z ? q.soaked ? '#ff4a3c' : '#4a4660' : v === 0 ? '#a0713c' : v === SOAPY ? '#ff9ad0' : s.up.wax && v === CLEAN ? '#ffd84a' : '#5fd070'; c.fillRect(x0 + i, y, 1, 2); } }
  // ---------------------------------------------------------------- a car. Every column shows what's happened to it
  look(q) { const L = Array.from(q.st), z = q.z; if (z) { const a = z[0] - 2 >= 0 ? L[z[0] - 2] : 3, b = z[1] + 1 < q.w ? L[z[1] + 1] : a, v = Math.min(a, b); for (let i = Math.max(0, z[0] - 1); i <= Math.min(q.w - 1, z[1]); i++) L[i] = q.wet[i] && v < CLEAN && v > 0 ? SOAPY : v; } if (q.id === 'pablo') return L.map(v => v || CLEAN); return L; }
  car(c, q, x, y, flip) {
    const n = 'car_' + q.shape + '_' + q.col + '_', fr = this.rm ? 0 : Math.floor(this.sim.t * this.sim.v / 3) % 2, W = q.w + 6, L = this.look(q), w = WIN[q.shape], up = q.what === 'window' ? 1 : 0, H = ((S && S.frames[n + 'clean_0']) || [0, 0, 0, 22])[3]; y -= H - 22; c.save(); if (flip) { c.translate(x + q.w + 3, y); c.scale(-1, 1); } else c.translate(x - 3, y);   // (the taller cars: their tyres on the same line)
    if (q.what === 'couch') { put(c, COUCH, 5, 0); if (q.soaked) { c.fillStyle = 'rgba(60,120,190,.45)'; c.fillRect(6, 1, 16, 8); } } const head = (h) => { c.save(); c.beginPath(); c.rect(w[0] - 1, w[1] - (q.shape === 'ragtop' ? 9 : 0), w[2] - w[0] + 3, h); c.clip(); this.body(c, q.body, 'walk_right_0', Math.round((w[0] + w[2]) / 2), (q.shape === 'ragtop' ? w[1] - 5 : w[3] + 1 - 6) - this.headTop(q.body) + 23); c.restore(); }, empty = q.id === 'dot';
    if (!empty && !up && q.shape !== 'ragtop') { c.fillStyle = '#6a7f98'; c.fillRect(w[0], w[1], w[2] - w[0] + 1, w[3] - w[1] + 1); head(w[3] - w[1] + 1); } this.rear(c, q);
    for (let i = 0; i < q.w;) { let j = i; while (j < q.w && L[j] === L[i]) j++; const a = i ? i + 3 : 0, b = j < q.w ? j + 3 : W; part(c, 'wash', n + LOOK[L[i]] + '_' + fr, a, 0, b - a, H, a, 0); i = j; }
    if (q.shape === 'ragtop') { head(15); if (q.soaked) { c.fillStyle = '#a8d8ff'; c.fillRect(11, 6 + (this.rm ? 0 : Math.floor(this.t * 3) % 2), 19, 2); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) c.fillRect(12 + i * 4, 5 + (i + Math.floor(this.t * 3)) % 2, 2, 1); } }
    if (up) { c.fillStyle = '#4a3a4a'; c.fillRect(w[0], w[1], w[2] - w[0] + 1, w[3] - w[1] + 1); head(w[3] - w[1] + 1); const m = q.wave > this.t && !this.rm ? Math.floor(this.t * 8) % 2 : 0, u = q.wave > this.t ? 4 : 0; c.fillStyle = INK; c.fillRect(w[0], w[3] - u - m, 4, 4 + u); c.fillStyle = '#e8b48c'; c.fillRect(w[0] + 1, w[3] + 1 - u - m, 2, 2 + u); }
    if (q.what === 'back') { c.fillStyle = '#4a3a4a'; c.fillRect(4, 5, 10, 5); c.fillStyle = '#c9ced8'; c.fillRect(6, 7, 6, 3); c.fillStyle = '#d0555a'; c.fillRect(6, 9, 6, 1); }
    if (q.wave > this.t && !up) { const m = this.rm ? 0 : Math.floor(this.t * 8) % 2, hx = w[2] + 2; c.fillStyle = INK; c.fillRect(hx - 1, w[1] - 6 - m, 4, 6); c.fillStyle = '#e8b48c'; c.fillRect(hx, w[1] - 5 - m, 2, 5); }
    if (q.z && !q.fin && !q.soaked) this.keepOff(c, q); c.restore();
  }
  // red dashes over whatever has to stay dry
  keepOff(c, q) { const z = q.z, y = q.what === 'couch' ? -4 : q.what === 'top' ? -5 : -1, a = z[0] + 3, b = z[1] + 3, k = this.rm ? 0 : Math.sin(this.t * 7); c.fillStyle = INK; c.fillRect(a - 1, y - 1, b - a + 2, 4); c.fillStyle = k > 0 ? '#ff6a5a' : '#ff2f2f'; for (let x = a; x < b; x += 4) c.fillRect(x, y, Math.min(3, b - x), 2); }
  // who's in the back: Hannah's fern, Fuse, Bear's nose
  rear(c, q) { const px = (col, ...R) => { c.fillStyle = col; for (const r of R) c.fillRect(...r); }; if (q.id === 'hannah' && q.shape !== 'lifted') px('#3f8a4a', [6, 5, 6, 3], [7, 4, 1, 1], [10, 4, 1, 1]); if (q.id === 'dez') px('#cea066', [9, 5, 6, 5]), px(INK, [13, 7, 2, 2], [11, 6, 1, 1]); }
  // ---------------------------------------------------------------- the street: whoever's next
  lane(c) {
    const s = this.sim, ox = this.ox, y = this.L0; c.fillStyle = '#5d627c'; c.fillRect(0, y, this.G.AW, this.lh); if (BG) c.drawImage(BG, 80, 84 + 122, 130, this.lh, ox, y, 130, this.lh); c.fillStyle = INK; c.fillRect(0, y - 1, this.G.AW, 1); c.save(); c.beginPath(); c.rect(ox, y - 4, 130, this.lh + 4); c.clip(); for (const q of s.cars) { const n = s.nose(q), x = -n - 10; if (n < -2 && x < 134) this.car(c, q, this.X(x), y + this.lh - 21, true); } c.restore();
  }
  folk(c) {
    const s = this.sim, m = this.brushX(), three = s.at.length > 2, P = [[this.host, m - 8], ['gerald', three ? (s.at[1] + s.at[2]) / 2 : m + 9]], D = s.cars.find(q => q.id === 'dot'); if (D && D.came && !D.out) P.push(['dot', three ? (s.at[1] + s.at[2]) / 2 - 12 : m + 24]); for (const [id, x] of P) { const X = this.X(x), Y = this.L0 + 5, t = this.talking() && this.talk.key === id, f = Math.floor(this.t * 5) % 2, n = t ? 'talk_' + f : id === 'terry' && s.hand >= 0 ? 'wipe_' + (this.rm ? 0 : Math.floor(this.t * 3) % 2) : id === 'brianna' ? 'clip_0' : id === 'dot' ? 'idle_0' : 'idle_0'; c.fillStyle = 'rgba(52,36,56,.22)'; c.fillRect(X - 5, Y, 11, 1); this.body(c, id, n, X, Y) || this.body(c, id, 'idle_0', X, Y); }
  }
  // ---------------------------------------------------------------- the tank and the handles
  gripY(a) { return this.hy + 14 + Math.round(this.pull[a] * clamp(this.B - this.hy - 28, 6, 14)); }
  panel(c) {
    const s = this.sim, G = this.G, P = this.P, W = G.AW, th = this.th, ox = this.ox; c.fillStyle = INK; c.fillRect(0, P, W, G.AH - P); c.fillStyle = '#59627a'; c.fillRect(0, P + 1, W, G.AH - P); c.fillStyle = '#6d778f'; c.fillRect(0, P + 1, W, 1); c.fillStyle = '#4d556b'; for (let x = 8 + ox; x < W; x += 16) c.fillRect(x, P + 2, 1, G.AH - P); c.fillStyle = '#454c60'; c.fillRect(0, this.B + 2, W, G.AH - this.B); c.fillStyle = '#39405a'; c.fillRect(0, this.B + 2, W, 1);
    const x0 = ox + 5, w = 120, y0 = P + 3, u = s.tank / s.cap, low = u < .3, bl = low && (this.rm || Math.floor(this.t * 5) % 2), lv = Math.round((th - 2) * u), wv = this.wob && !this.rm ? Math.round(Math.sin(this.t * 40) * this.wob * 1.5) : 0;
    s.at.forEach((_, a) => { if (a > 1) return; const x = this.hx(a); c.fillStyle = INK; c.fillRect(x - 3, y0 + th - 1, 7, 8); c.fillStyle = INKS[a][s.hand === a && !s.dry ? 1 : 2]; c.fillRect(x - 2, y0 + th - 1, 5, 8); });
    box(c, x0 + wv, y0, w, th, '#2e3450', bl ? '#ff4a3c' : INK); if (bl) box(c, x0 - 1 + wv, y0 - 1, w + 2, th + 2, '#2e3450', '#ff4a3c'); c.fillStyle = s.dry ? '#7a8fb0' : low ? '#e07a5a' : '#3f9be0'; c.fillRect(x0 + 1 + wv, y0 + th - 1 - lv, w - 2, lv); if (lv > 1) { c.fillStyle = s.dry ? '#a5b6d0' : low ? '#ffb090' : '#a8d8ff'; for (let x = 0; x < w - 2; x += 4) c.fillRect(x0 + 1 + x + wv, y0 + th - 1 - lv - ((this.rm ? 0 : Math.floor(this.t * 4 + x / 4)) % 2 && lv < th - 3 ? 1 : 0), 4, 1); }
    c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x0 + 3, y0 + 2, 1, th - 4); c.fillRect(x0 + 5, y0 + 2, 1, th - 6); c.fillStyle = '#8a93ab'; for (const q of [.25, .5, .75]) c.fillRect(x0 + w - 5, y0 + th - 1 - Math.round((th - 2) * q), 4, 1); if (s.hand < 0 && u < .99 && !this.rm) { c.fillStyle = '#cfeaff'; for (let i = 0; i < 4; i++) { const y = (this.t * 14 + i * 5) % th; if (y < lv - 2) c.fillRect(x0 + 14 + i * 29, y0 + th - 2 - Math.round(y), 1, 1); } }
    s.at.forEach((_, a) => this.handle(c, a));
  }
  handle(c, a) {
    const s = this.sim, x = this.hx(a), y = this.hy, C = INKS[a], on = s.hand === a, h = Math.min(44, this.B - y), g = this.gripY(a), off = s.dry && a < 2; box(c, x - 17, y, 35, h, on ? '#8791ab' : '#78829c'); c.fillStyle = '#a5aec4'; c.fillRect(x - 16, y + 1, 33, 1); box(c, x - 15, y + 2, 31, 10, '#fdf3d8'); text(c, H(NAME[a]), x + .5, y + 9.6, { px: 7.111, align: 'center', color: C[2] }); c.fillStyle = '#30283c'; c.fillRect(x - 2, y + 13, 5, h - 15); c.fillStyle = '#c9ced8'; c.fillRect(x - 1, y + 13, 3, g - y - 13); const F = off ? ['#8a8794', '#a5a2ae', '#5a5766'] : C;
    box(c, x - 14, g, 29, 12, F[0]); c.fillStyle = F[1]; c.fillRect(x - 13, g + 1, 27, 2); c.fillStyle = F[2]; c.fillRect(x - 13, g + 9, 27, 2); for (let i = -9; i < 12; i += 5) c.fillRect(x + i - 1, g + 4, 1, 4); if (!on && !off && !this.rm && this.want(a)) { c.fillStyle = '#fff'; c.fillRect(x - 15, g - 1, 31, 1); c.fillRect(x - 15, g + 12, 31, 1); c.fillRect(x - 15, g, 1, 12); c.fillRect(x + 15, g, 1, 12); }
  }
  // only on the very first car: which handle it wants
  want(a) { const s = this.sim, c = s.cars[0]; if (s.level || !c || c.fin) return false; const m = s.col(c, s.at[a]); return m > 0 && m < c.w && Math.floor(this.t * 5) % 2 === 0; }
  draw(c) {
    const s = this.sim, G = this.G; c.fillStyle = INK; c.fillRect(0, 0, G.AW, G.AH); c.save(); const [jx, jy] = this.jolt(.5); c.translate(jx, jy); this.room(c); this.lane(c); this.folk(c); c.restore(); this.panel(c); const h = this.hint(); this.front(c, info.title, Math.floor(s.cars.filter(q => q.fin).length / s.n * 6), h);
  }
}
// how it went, in Moss's words. A line about somebody getting wet only when somebody did
export const closing = (R, o) => { const g = R.grade, K = { F: R.soaked ? ['F_wet'] : ['F'], D: R.soaked ? ['D_wet', 'D'] : ['D'], C: ['C'], B: ['B'], A: R.soaked ? ['A'] : ['A_dry', 'A'], S: R.tops && !R.top ? ['S_top'] : ['S'] }[g] || [], q = stamp('arches', K, o); return q ? { who: null, face: null, text: q[0][1] } : null; };
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
