// ducts: one file (Kip, thirteen repairs): Sawyer's ducts_sim.js (the rules) then ducts.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly, line } from './pix.js';
// Leaky Ducts, the game itself with no pictures: air whistles out of splits in a duct. Pull a strip of tape along each one. Seal one, and the next weak spot swells up and pops.
// A split is a line: x, y is its middle, a its slant. The air coming out pushes the end of the tape sideways, so a slow pull drifts off
export const HALF = 4.5, RUN = 38, PI = Math.PI;
const LV = [{ n: 6, at: 1, len: [10, 14], push: 16, swell: 1.4, roll: 2.4, leak: 1.5 }, { n: 9, at: 2, len: [14, 21], push: 34, swell: .9, roll: 2.6, leak: .5 }, { n: 11, at: 3, len: [15, 23], push: 44, swell: .7, roll: 2.6, leak: 1.42, cost: 6.1 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; const q = this.q = Object.assign({}, LV[L], this.first ? { n: 3, at: 1, push: 8, swell: 2, roll: 3 } : null), m = G.AW / 2;
    this.t = 0; this.ev = []; this.over = false; const top = G.top + 37, room = G.bottom - 44 - top - RUN * 3, gap = clamp(room / 3.4, 6, 17); this.y = [0, 1, 2].map(i => Math.round(top + (room - gap * 2) * .6 + i * (RUN + gap))); this.gap = gap;
    const S = []; for (let j = 0; j < 3; j++) for (const x of [m - 38, m - 13, m + 13, m + 38]) S.push([x, this.y[j] + RUN / 2]); S.sort(() => r() - .5); let last = null;
    this.H = []; for (let i = 0; i < q.n; i++) { let k = S.findIndex(p => !last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 40); if (k < 0) k = 0; const [x, y] = last = S.splice(k, 1)[0], len = r.span(...q.len), a = r.pick([0, PI / 2, .7, -.7, .35, -.35]) + r.span(-.12, .12); this.H.push({ i, x: x + r.span(-3, 3), y: y + r.span(-3, 3), a, len, dir: r() < .5 ? 1 : -1, st: 'wait', t: 0, cov: Array(9).fill(false) }); }
    this.S = []; this.pull = null; this.need = this.H.reduce((s, h) => s + h.len + 11, 0); this.roll = this.max = this.need * q.roll; this.leaked = 0; this.crooked = 0; this.missed = 0; this.early = 0; for (let i = 0; i < q.at; i++) this.H[i].st = 'blow'; this.wait = 0;
  }
  say(...e) { this.ev.push(e); }
  left() { return this.H.filter(h => h.st !== 'sealed'); }
  open(h) { return h.st === 'blow' ? h.cov.filter(c => !c).length / 9 : 0; }
  pt(h, k) { const d = (k / 8 - .5) * h.len; return [h.x + Math.cos(h.a) * d, h.y + Math.sin(h.a) * d]; }
  grab(x, y) { if (this.over || this.roll <= 0) return false; this.pull = { x0: x, y0: y, x, y, px: 0, py: 0 }; return true; }
  to(x, y) { const p = this.pull; if (!p) return; const d = Math.hypot(x - p.x0, y - p.y0), m = Math.min(this.roll, 58); if (d > m) { x = p.x0 + (x - p.x0) / d * m; y = p.y0 + (y - p.y0) / d * m; } p.x = x; p.y = y; }
  end() { const p = this.pull; return p && [p.x + p.px, p.y + p.py]; }
  drop() {
    const p = this.pull; this.pull = null; if (!p || this.over) return; const [ex, ey] = [p.x + p.px, p.y + p.py], L = Math.hypot(ex - p.x0, ey - p.y0); if (L < 7) { this.say('none'); return; }
    this.roll = Math.max(0, this.roll - L); const s = { x0: p.x0, y0: p.y0, x1: ex, y1: ey, L, t: this.t, i: this.S.length }; this.S.push(s); const ux = (ex - p.x0) / L, uy = (ey - p.y0) / L; let hit = null, seal = 0;
    for (const h of this.H) { if (h.st !== 'blow' && h.st !== 'swell') continue; let n = 0; for (let k = 0; k < 9; k++) { const [x, y] = this.pt(h, k), u = (x - p.x0) * ux + (y - p.y0) * uy, v = Math.abs((x - p.x0) * -uy + (y - p.y0) * ux); if (u > -.6 && u < L + .6 && v < HALF + 1) { if (!h.cov[k]) n++; h.cov[k] = true; } } if (n) hit = h; if (n && h.cov.every(c => c)) { if (h.st === 'swell') { this.early++; this.say('early', h.i); } else this.say('seal', h.i); h.st = 'sealed'; h.t = 0; seal++; } }
    if (!hit) { this.missed++; this.say('miss', ex, ey); } else if (!seal) { this.crooked++; this.say('part', hit.i); }
    if (!this.left().length) { this.over = true; this.say('good'); } else if (this.roll < 7) { this.roll = 0; this.over = true; this.say('empty'); }
  }
  step(dt) {
    if (this.over) return; this.t += dt; const q = this.q, p = this.pull;
    if (p) { let on = null; for (const h of this.H) if (h.st === 'blow') { const d = Math.hypot(p.x - h.x, p.y - h.y); if (d < h.len / 2 + 5 && this.open(h) > 0) on = h; } if (on) { const k = q.push * dt; p.px = clamp(p.px - Math.sin(on.a) * on.dir * k, -6.5, 6.5); p.py = clamp(p.py + Math.cos(on.a) * on.dir * k, -6.5, 6.5); this.fight = true; } else { p.px *= Math.exp(-dt * 5); p.py *= Math.exp(-dt * 5); this.fight = false; } } else this.fight = false;
    for (const h of this.H) { h.t += dt; if (h.st === 'blow') this.leaked += dt * this.open(h); if (h.st === 'swell' && h.t > q.swell) { h.st = 'blow'; h.t = 0; this.say('burst', h.i); } }
    const now = this.H.filter(h => h.st === 'blow' || h.st === 'swell').length, nx = this.H.find(h => h.st === 'wait'); if (nx && now < q.at) { this.wait += dt; if (this.wait > .4) { this.wait = 0; nx.st = 'swell'; nx.t = 0; this.say('swell', nx.i); } } else this.wait = 0;
    if (this.t > 75) { this.over = true; this.say('empty'); }
  }
  air() { const n = this.H.length; return this.H.filter(h => h.st === 'sealed').length / n; }
  score() {
    const n = this.H.length, seal = this.H.filter(h => h.st === 'sealed').length, all = seal === n, extra = Math.max(0, this.S.length - n), used = this.S.reduce((s, p) => s + p.L, 0), waste = Math.max(0, used - this.need * 1.12) / this.need, slow = Math.max(0, this.leaked - n * this.q.leak); let q = 100 - extra * 8 - waste * 34 - slow * (this.q.cost || 2.33); if (all) q = Math.max(q, 26); else q = Math.min(q, seal / n * 44);
    return done(q, this.level, 'The ducts', [['Holes sealed', seal + ' of ' + n], ['Strips of tape', '' + this.S.length], ['Tape left', Math.round(this.roll / this.max * 100) < 3 ? 'None' : this.roll / this.max > .4 ? 'Plenty' : 'Some'], ['Time they leaked', Math.round(this.leaked) + ' seconds']], extra, { marks: { extra: extra > 1, slow: slow > 3, early: this.early > 0, clean: all && !extra, out: !all && this.roll <= 0 } });
  }
}
// Leaky Ducts. Tape one, and another one pops. (The game without pictures is ducts_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['duct_whistle', 'tape_pull', 'pop_A_1', 'pop_A_2', 'clang', 'puff', 'wind_loop', 'plink_1', 'fridge_hum', 'tap_metal_1', 'tap_metal_2', 'tap_metal_3', 'tape_rip_1', 'tape_rip_2', 'tape_rip_3', 'tape_rip_4', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'ducts', title: 'Leaky Ducts', kind: 'day', go: 'Get the tape', done: 'All taped up', undone: 'Out of tape', ghost: true, best: BEST,
  blurb: "Nothing's coming out of the vents. It's all coming out down here.",
  steps: ['Pull a strip of tape along each split. Quick and straight.', "Watch for the next weak spot. It swells up before it pops."],
  pause: 'The tape stays on the roll.',
};
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.np = sim.H.map(() => 0); this.pap = []; }
  begin() { this.tell('start'); }
  down(x, y) { const s = this.sim; if (s.over || y < this.top) return; if (!s.grab(x, y)) return; this.hold = { x, y }; Snd.play('tape_rip', { vol: .4 }); buzz(6); }
  move(x, y) { if (!this.hold) return; this.v = Math.hypot(x - this.hold.x, y - this.hold.y); this.hold.x = x; this.hold.y = y; this.lt = this.t; this.sim.to(x, y); }
  up() { if (!this.hold) return; this.hold = null; this.sim.drop(); this.drain(); }
  hear([k, a, b]) {
    const s = this.sim, h = s.H[a], up = h ? h.y - 15 : 0; if (k === 'seal' || k === 'early') { Snd.play('tape_rip', { vol: .7 }); Snd.play('ting_metal', { vol: .35 }); buzz([10, 20, 20]); if (k === 'early') { this.pop('Got it early!', h.x, up, '#b8f0a8'); } else if (!s.over) this.pop('Sealed.', h.x, up, '#b8f0a8', .8); }
    else if (k === 'part') { Snd.play('tape_rip', { vol: .5 }); Snd.play('puff', { vol: .4, delay: .1 }); buzz([10, 40, 10]); this.pop('Still leaking.', h.x, up, '#ffb0a0'); this.tell('part'); }
    else if (k === 'miss') { Snd.play('tape_rip', { vol: .5 }); this.pop('Missed it.', a, b - 12, '#ffb0a0'); }
    else if (k === 'swell') { Snd.play('tap_metal', { vol: .5 }); buzz(8); }
    else if (k === 'burst') { Snd.play('pop_A_1', { vol: .8 }); Snd.play('clang', { vol: .3 }); buzz([30, 20, 20]); this.shake = .12; this.bits.burst(6, h.x, h.y, () => ({ vx: this.r.span(-40, 40), vy: this.r.span(-50, 0), w: 2, h: 1, c: '#e8ecf6' })); if (!this.saidB || this.t - this.saidB > 9) { if (this.tell('burst')) this.saidB = this.t; } }
    else if (k === 'good') { this.hold = null; this.outro = 2.8; Snd.play('plink_1', { vol: .5, delay: .3 }); buzz([30, 30, 50]); this.pop('Not a whistle.', this.G.AW / 2, s.y[1] + 6, '#b8f0a8', 1.9); this.tell(ENDS[s.score().fix], { now: true, stay: 2.8 }); }
    else if (k === 'empty') { this.hold = null; this.outro = 2.5; this.pop('Out of tape!', this.G.AW / 2, s.y[1] + 6, '#ffb0a0', 1.9); this.tell(ENDS[s.score().fix], { now: true, stay: 2.5 }); }
  }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); const L = s.over && s.left().length === 0 ? 0 : s.H.reduce((q, h) => q + s.open(h), 0); Snd.loop('duct_whistle', L ? Math.min(.3, .1 + L * .08) : 0); Snd.loop('wind_loop', L ? .06 + L * .04 : 0); if (s.over && !L) Snd.loop('fridge_hum', .12);
    const go = this.hold && this.t - (this.lt || -9) < .06; Snd.loop('tape_pull', go ? .32 : 0, null, .02); if (s.fight && this.t > (this.bz || 0)) { this.bz = this.t + .1; buzz(5); }
    if (!this.rm) for (const h of s.H) { const o = s.open(h); if (!o) continue; if ((this.np[h.i] += dt * 9 * (.4 + o)) > 1) { this.np[h.i]--; const k = this.r.int(0, 8); if (h.cov[k]) continue; const [x, y] = s.pt(h, k), nx = -Math.sin(h.a) * h.dir, ny = Math.cos(h.a) * h.dir; this.pap.push({ x, y, nx, ny, t: 0, v: this.r.span(34, 60), p: this.r() < .4, q: this.r() * 6 }); } } for (const p of this.pap) { p.t += dt; const v = p.v * Math.exp(-p.t * 1.6) * dt; p.x += p.nx * v; p.y += p.ny * v + (p.p ? p.t * 14 * dt : 0); } this.pap = this.pap.filter(p => p.t < (p.p ? 1.5 : .6));
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy); this.scene(c); c.restore();
    const e = s.left().length; const hint = s.over ? '' : s.fight ? 'The air pushes it. Be quick.' : !s.S.length && !this.hold ? 'Pull tape along the split.' : ''; this.front(c, 'Leaky Ducts', s.over && !e ? 3 : Math.min(2, Math.floor(s.air() * 3)), hint);
  }
  scene(c) {
    const s = this.sim, G = this.G, T = this.t, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
    for (const h of s.H) {
      if (h.st === 'wait') continue; if (h.st === 'swell') { const k = clamp(h.t / s.q.swell, 0, 1), z = 5 + k * 6 + (this.rm ? 0 : Math.sin(T * 22) * k), nx = Math.cos(h.a), ny = Math.sin(h.a); disc(c, h.x, h.y + 1, z + 3, z + 1, '#6a7288'); disc(c, h.x, h.y, z + 2, z, '#dfe4f0'); disc(c, h.x - 1, h.y - 2, z * .6, z * .5, '#ffffff'); line(c, [[h.x - nx * h.len / 2, h.y - ny * h.len / 2], [h.x + nx * h.len / 2, h.y + ny * h.len / 2]], '#e0483a'); }
      else this.split(c, h);
    }
    for (const p of s.S) this.tape(c, p.x0, p.y0, p.x1, p.y1, clamp((s.t - p.t) / .15, 0, 1));
    for (const h of s.H) { const o = s.open(h); if (!o || h.st !== 'blow') continue; const n = h.cov.filter(q => q).length; if (n) for (let k = 0; k < 9; k++) if (!h.cov[k]) { const [x, y] = s.pt(h, k); r(x - 1, y - 1, 3, 3, INK); r(x, y, 1, 1, '#e0483a'); } if (this.rm) { const nx = -Math.sin(h.a) * h.dir, ny = Math.cos(h.a) * h.dir; for (const k of [1, 4, 7]) if (!h.cov[k]) { const [x, y] = s.pt(h, k); line(c, [[x + nx * 4, y + ny * 4], [x + nx * 12, y + ny * 12]], '#ffffff'); } } }
    for (const p of this.pap) { if (p.p) { const w = Math.sin(p.t * 16 + p.q) > 0; r(p.x - 2, p.y - 1, w ? 5 : 3, w ? 3 : 4, INK); r(p.x - 1, p.y, w ? 3 : 1, w ? 1 : 2, '#ffffff'); } else line(c, [[p.x, p.y], [p.x + p.nx * 5, p.y + p.ny * 5]], '#f4f8ff'); }
    const p = s.pull; if (p) { const [x, y] = s.end(); this.tape(c, p.x0, p.y0, x, y, 0, true); disc(c, x, y, 6, 6, INK); disc(c, x, y, 5, 5, '#f0c23a'); disc(c, x, y, 2, 2, '#8a5a34'); }
    // the roll, as fat as what's left on it, and the vent at the end of the line
    const lx = this.F.left ? 18 : G.AW - 18, ly = G.bottom - 22, k = s.roll / s.max, R = 6 + Math.round(k * 9); disc(c, lx, ly, R + 1, R + 1, INK); disc(c, lx, ly, R, R, k < .2 ? '#f08a4a' : '#f0c23a'); if (k > .1) disc(c, lx - 1, ly - 1, R - 2, R - 2, k < .2 ? '#ffb070' : '#ffd870'); disc(c, lx, ly, 5, 5, INK); disc(c, lx, ly, 4, 4, '#a8703e');
    const vx = this.F.left ? G.AW - 46 : 10, vy = G.bottom - 24, a = s.over && !s.left().length ? 1 : s.air() * .8; for (let i = 0; i < 4; i++) { const X = vx + 5 + i * 8, h = 3 + a * 13, w = this.rm ? 0 : Math.sin(T * 9 + i) * 2 * a; const P = []; for (let j = 0; j <= 4; j++) P.push([X + w * j / 4 + (1 - a) * j, vy - h * j / 4 + (1 - a) * j * 1.2]); line(c, P, ['#e0607a', '#ffd84a', '#5ab0e0', '#6ad06a'][i]); line(c, P.map(q => [q[0] + 1, q[1]]), ['#e0607a', '#ffd84a', '#5ab0e0', '#6ad06a'][i]); }
  }
  split(c, h) {      // a black tear with a bright bent edge
    const n = Math.round(h.len), ux = Math.cos(h.a), uy = Math.sin(h.a); const draw = (k, w, col) => { c.fillStyle = col; for (let i = 0; i <= n; i++) { const d = i - n / 2, z = Math.sin(clamp(i / n, 0, 1) * 3.14) * w + k, x = h.x + ux * d, y = h.y + uy * d; c.fillRect(Math.round(x - z), Math.round(y - z), Math.max(1, Math.round(z * 2)), Math.max(1, Math.round(z * 2))); } }; draw(1.6, 1, '#6a7288'); draw(.9, 1, '#ffffff'); draw(.3, 1, '#1a1628');
  }
  tape(c, x0, y0, x1, y1, k, live) {
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, q = (w, e) => [[x0 - ux * e - uy * w, y0 - uy * e + ux * w], [x1 + ux * e - uy * w, y1 + uy * e + ux * w], [x1 + ux * e + uy * w, y1 + uy * e - ux * w], [x0 - ux * e + uy * w, y0 - uy * e - ux * w]]; poly(c, q(5.4, 1), live ? INK : '#8a6a1a'); poly(c, q(4.4, 0), live ? '#ffe070' : '#f0c23a'); const w = 2.6; poly(c, [[x0 - uy * w, y0 + ux * w], [x1 - uy * w, y1 + ux * w], [x1 - uy * 4.4, y1 + ux * 4.4], [x0 - uy * 4.4, y0 + ux * 4.4]], uy * 0 + ux >= 0 ? '#d8a428' : '#ffe48a');
  }
  back(c) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), L = s.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, Y = s.y, W = Wd - 1;
    r(0, 0, Wd, Hh, '#5a4a6a'); for (let x = 0; x < Wd; x += 22) { r(x, t, 5, Hh, '#4c3e5c'); r(x, t, 1, Hh, '#6a587c'); }
    // one long duct, back and forth
    const duct = (x, y, w, h, v) => { r(x - 1, y - 1, w + 2, h + 2, INK); r(x, y, w, h, '#aab2c8'); if (v) { r(x, y, 4, h, '#d0d6e6'); r(x + w - 5, y, 5, h, '#868ea8'); } else { r(x, y, w, 4, '#d0d6e6'); r(x, y + h - 6, w, 6, '#868ea8'); } }, hang = x => { r(x, t, 2, Y[0] - t, INK); };
    for (const x of [22, W - 24]) hang(x); const right = 1; for (let i = 0; i < 2; i++) { const a = (i + right) % 2; duct(a ? W - 34 : 6, Y[i] + 6, 28, Y[i + 1] - Y[i] + 20, 1); } for (let i = 0; i < 3; i++) { const x0 = i === 0 ? -4 : 6, x1 = i === 2 ? W + 4 : W - 6; duct(x0, Y[i], x1 - x0, RUN); for (let x = x0 + 18; x < x1 - 6; x += 30) { r(x, Y[i], 1, RUN, '#7a82a0'); r(x + 1, Y[i], 1, RUN, '#d8deec'); for (const y of [3, RUN - 5]) r(x + 3, Y[i] + y, 2, 2, '#6a7288'); } }
    if (L) for (let i = 0; i < L * 7; i++) { const y = Y[i % 3] + 4 + (i * 13) % (RUN - 9), x = 9 + (i * 37) % (W - 20); r(x, y, 4, 2, '#b08a78'); r(x + 1, y + 2, 2, 1, '#b08a78'); }
    // the floor vent at the end, with streamers tied to it
    const f = G.bottom - 14; r(0, f, Wd, Hh, '#6a5a5a'); r(0, f, Wd, 1, INK); const vx = this.F.left ? G.AW - 46 : 10; box(c, vx, G.bottom - 24, 36, 9, '#c8ccdc'); for (let i = 0; i < 4; i++) { r(vx + 3 + i * 8, G.bottom - 21, 6, 1, INK); r(vx + 3 + i * 8, G.bottom - 19, 6, 1, INK); }
  }
  show() {
    const s = this.sim; if (s.over || this.hold) return null; const h = s.H.find(h => h.st === 'blow'); if (!h) return null; let ux = Math.cos(h.a), uy = Math.sin(h.a); if (ux < 0 || (Math.abs(ux) < .3 && uy > 0)) { ux = -ux; uy = -uy; } const d = h.len / 2 + 5; return { step: 'tape', id: 't' + h.i, wait: 3, path: [[h.x - ux * d, h.y - uy * d], [h.x + ux * d, h.y + uy * d]], sp: 34, exact: true };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
