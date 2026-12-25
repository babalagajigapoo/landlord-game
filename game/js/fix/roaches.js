// roaches: one file (Kip, thirteen repairs): Sawyer's roaches_sim.js (the rules) then roaches.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly, line, glow } from './pix.js';
// Lights Out, the game itself with no pictures: roaches come out in the dark. Pull the light on when enough of them are out, and drop cups on them before they're back in their gaps.
export const PI = Math.PI;
const LV = [{ n: 7, cups: 11, v: 34, froze: .8, R: 11.5, lead: .16, wig: .4, nights: 5, par: 3 }, { n: 9, cups: 14, v: 41, froze: .68, R: 11, lead: .17, wig: .5, nights: 5, par: 3 }, { n: 11, cups: 18, v: 45, froze: .6, R: 11, lead: .17, wig: .6, nights: 6, par: 4 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; const q = this.q = Object.assign({}, LV[L], this.first ? { n: 4, cups: 8, v: 26, froze: 1.1, R: 13, wig: .3 } : null); this.G = G;
    // the floor, and the gaps along its edges they live in
    this.x0 = Math.round(G.AW / 2 - 56); this.x1 = Math.round(G.AW / 2 + 56); this.y0 = Math.round(G.top + 37 + 40); this.y1 = Math.round(G.bottom - 46); const H = this.y1 - this.y0;
    this.gaps = [[this.x0 + 22, this.y0], [this.x1 - 22, this.y0], [this.x0, this.y0 + H * r.span(.25, .4)], [this.x1, this.y0 + H * r.span(.25, .4)], [this.x0, this.y0 + H * r.span(.68, .84)], [this.x1, this.y0 + H * r.span(.68, .84)]]; if (L < 2) this.gaps.splice(r.int(2, 5), 1); if (!L) this.gaps.splice(r.int(2, 4), 1);
    this.food = [G.AW / 2 + r.span(-12, 12), this.y0 + H * r.span(.42, .58)]; this.t = 0; this.ev = []; this.over = false; this.light = false; this.tl = 0; this.night = 1; this.cups = []; this.left = q.cups; this.arm = 0; this.miss = 0; this.B = []; for (let i = 0; i < q.n; i++) this.B.push({ i, st: 'in', big: r() < .25 }); this.dusk();
  }
  say(...e) { this.ev.push(e); }
  free() { return this.B.filter(b => b.st !== 'cup'); }
  out() { return this.B.filter(b => b.st === 'out' || b.st === 'run').length; }
  // it gets dark, and one after another they come out for the crumbs
  dusk() { const r = this.r; this.light = false; this.tl = 0; let w = .5; for (const b of r.mix(this.free())) { const g = r.pick(this.gaps); Object.assign(b, { st: 'in', x: g[0], y: g[1], g, wait: w, a: 0, t: 0, tx: 0, ty: 0, stay: r.span(4.2, 6.5), v: this.q.v * r.span(.85, 1.15) }); w += r.span(.25, .55); } }
  tap(x, y) {
    if (this.over) return; if (!this.light) { this.light = true; this.tl = 0; this.say('on', this.out()); for (const b of this.B) if (b.st === 'out') { b.st = 'run'; b.t = 0; b.jit = this.q.froze * this.r.span(.75, 1.25); b.home = this.gaps.slice().sort((p, q) => Math.hypot(p[0] - b.x, p[1] - b.y) - Math.hypot(q[0] - b.x, q[1] - b.y))[this.r() < .75 ? 0 : 1]; b.wq = this.r.span(0, 6); } if (!this.out()) this.say('none'); return; }
    if (this.arm > 0 || this.left <= 0 || this.tl < .12) return; this.left--; this.arm = .24; this.cups.push({ x: clamp(x, this.x0 + 4, this.x1 - 4), y: clamp(y, this.y0 + 4, this.y1 - 2), t: 0, n: -1 }); this.say('cup');
  }
  step(dt) {
    if (this.over) return; this.t += dt; this.tl += dt; this.arm -= dt; const q = this.q, r = this.r;
    for (const c of this.cups) { if (c.n >= 0) continue; c.t += dt; if (c.t >= q.lead) { c.n = 0; for (const b of this.B) if ((b.st === 'run' || b.st === 'out') && Math.hypot(b.x - c.x, (b.y - c.y) * 1.1) < q.R) { b.st = 'cup'; b.c = c; b.ox = (b.x - c.x) * .55; b.oy = (b.y - c.y) * .4; c.n++; } if (c.n) this.say('got', c.n, c.x, c.y); else { this.miss++; this.say('miss', c.x, c.y); } } }
    for (const b of this.B) {
      b.t += dt; if (b.st === 'in') { if (!this.light && (b.wait -= dt) < 0) { b.st = 'out'; b.t = 0; this.spot(b); this.say('peek'); } continue; }
      if (b.st === 'out') { const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy); if (b.rest > 0) b.rest -= dt; else if (d < 2) { b.rest = r.span(.3, 1); this.spot(b); } else { const v = 24 * dt; b.x += dx / d * v; b.y += dy / d * v; b.a = Math.atan2(dy, dx); } if (b.t > b.stay && !b.bye) { b.bye = 1; const g = this.gaps.slice().sort((p, z) => Math.hypot(p[0] - b.x, p[1] - b.y) - Math.hypot(z[0] - b.x, z[1] - b.y))[0]; b.tx = g[0]; b.ty = g[1]; b.rest = 0; } if (b.bye && Math.hypot(b.tx - b.x, b.ty - b.y) < 3) { b.st = 'in'; b.bye = 0; b.wait = r.span(.6, 1.6); b.stay = r.span(3.5, 6); } }
      else if (b.st === 'run') { if ((b.jit -= dt) > 0) continue; const dx = b.home[0] - b.x, dy = b.home[1] - b.y, d = Math.hypot(dx, dy), w = Math.sin(this.tl * 9 + b.wq) * q.wig * clamp(d / 40, 0, 1) * .8; b.a = Math.atan2(dy, dx) + w; const v = b.v * dt; b.x += Math.cos(b.a) * v; b.y += Math.sin(b.a) * v; if (d < 4) { b.st = 'in'; b.wait = 9; this.say('home'); } }
      else if (b.st === 'cup') continue;
    }
    if (this.light && this.tl > .5 && !this.out() && !this.cups.some(c => c.n < 0)) { if ((this.end = (this.end || 0) + dt) > .55) { this.end = 0; const f = this.free().length; if (!f) { this.over = true; this.say('good'); } else if (this.night >= q.nights || this.left <= 0) { this.over = true; this.say(f > this.q.n * .4 ? 'bad' : 'okay', f); } else { this.night++; this.dusk(); this.say('dark', f); } } }
    if (!this.over && this.t > 80) { this.over = true; this.say('bad', this.free().length); }
  }
  spot(b) { const r = this.r, a = r() * 6.28, d = r.span(6, 30); b.tx = clamp(this.food[0] + Math.cos(a) * d * 1.2, this.x0 + 8, this.x1 - 8); b.ty = clamp(this.food[1] + Math.sin(a) * d, this.y0 + 8, this.y1 - 8); }
  score() {
    const n = this.B.length, got = n - this.free().length, all = got === n, over = Math.max(0, this.night - this.q.par); let q = 100 * Math.pow(got / n, 1.5) - this.miss * 3.5 - over * 6; q = all ? Math.max(q, 30) : Math.min(q, 44);
    return done(q, this.level, 'The roaches', [['Under cups', got + ' of ' + n], ['Cups that missed', this.miss ? '' + this.miss : 'None'], ['Times the light went on', '' + (this.night - (this.light || this.over ? 0 : 1))], ['Where they live now', got ? 'Outside' : 'Right where they were']], n - got + this.miss, { marks: { miss: this.miss > 1, left: !all, nights: over > 0, clean: all && !this.miss } });
  }
}
// Lights Out. Wait for it... now. (The game without pictures is roaches_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['light_switch_1', 'glassdown', 'glassdown2', 'skitter', 'door', 'crickets_loop', 'switch3', 'cup_down_1', 'cup_down_2', 'cup_down_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'roaches', title: 'Lights Out', kind: 'day', go: 'Turn out the light', done: 'They live outside now', undone: 'Still a full house', ghost: true, best: BEST,
  blurb: 'They only come out when the light is off.',
  steps: ['Sit in the dark. Tap for the light when you see lots of eyes.', "Tap to drop cups on them. They run, so aim ahead."],
  pause: 'The light stays how it is.',
};
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.lit = 0; this.cord = 0; this.noStripTalk = false; }
  begin() { this.tell('start'); }
  down(x, y) { const s = this.sim; if (s.over || y < this.top) return; if (s.t < .9 && !s.light) return; const L = s.left; s.tap(x, y); this.hold = { x, y }; if (s.left === L && s.light && s.tl > .2 && L > 0) {} this.drain(); }
  move() {} up() { this.hold = null; }
  hear([k, a, b, d]) {
    const s = this.sim, m = this.G.AW / 2; if (k === 'on') { this.cord = .3; Snd.play('light_switch_1', { vol: .9 }); buzz(18); if (a) Snd.play('skitter', { vol: 1, delay: s.q.froze * .8 }); if (a >= 3 && !this.told) { this.told = 1; this.tell('lots'); } }
    else if (k === 'none') this.pop('Nobody. Too early.', m, s.food[1] - 22, '#ffe9a0');
    else if (k === 'cup') Snd.play('cup_down', { vol: .2 });
    else if (k === 'got') { Snd.play('cup_down', { vol: .8 }); buzz(24); this.pop(a > 2 ? a + ' in one!' : a > 1 ? 'Two in one!' : 'Got it!', b, d - 14, '#b8f0a8', .8); }
    else if (k === 'miss') { Snd.play('cup_down', { vol: .5 }); buzz(8); this.pop('Missed.', a, b - 14, '#ffb0a0', .7); if (s.miss === 3) this.tell('miss'); }
    else if (k === 'dark') { Snd.play('switch3', { vol: .7 }); this.pop(a === 1 ? 'One more.' : a + ' to go.', m, s.y0 + 26, '#ffe9a0', 1.4); this.tell('dark'); }
    else if (k === 'good' || k === 'okay' || k === 'bad') { this.hold = null; this.outro = 3; this.endT = this.t; Snd.play('door', { vol: .6, delay: .3 }); if (k !== 'bad') buzz([20, 40, 60]); this.pop(s.B.some(q => q.st === 'cup') ? 'Out you go.' : 'They won.', m, s.y0 + 30, k === 'bad' ? '#ffb0a0' : '#b8f0a8', 1.9); this.tell(ENDS[s.score().fix], { now: true, stay: 3 }); }
  }
  step(dt) { const s = this.sim; this.tick(dt); s.step(dt); this.drain(); this.cord = Math.max(0, this.cord - dt); const w = s.light || s.over ? 1 : 0; this.lit += (w - this.lit) * Math.min(1, dt * (w ? 40 : 7)); Snd.loop('crickets_loop', s.light || s.over ? 0 : .22); }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, night = this.lit < .5; this.keep.draw(c, G.AW + '|' + G.AH + night, G.AW + 1, G.AH + 1, d => this.back(d, night)); this.scene(c, night); const n = s.out();
    const hint = s.over ? '' : !s.light ? n >= Math.min(4, s.free().length) ? 'Now would be good.' : s.t < 5 || n ? 'Wait till lots of them are out.' : '' : s.tl < 3 && n ? 'Cups! Aim ahead of them.' : ''; this.front(c, 'Lights Out', s.over && !s.free().length ? 3 : Math.min(2, Math.floor((s.q.n - s.free().length) / s.q.n * 3)), hint);
  }
  bug(c, b, night) {
    const T = this.t, x = Math.round(b.x), y = Math.round(b.y), a = b.a || 0, ux = Math.cos(a), uy = Math.sin(a), go = b.st === 'run' && b.jit <= 0 || b.st === 'out' && !(b.rest > 0), z = b.big ? 1.25 : 1, at = (d, w) => [b.x + (ux * d - uy * w) * z, b.y + (uy * d + ux * w) * z], dot = (p, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(p[0] - w / 2), Math.round(p[1] - h / 2), w, h); };
    if (night) { const bl = (T * 1.3 + b.i * 1.7) % 3.1 < .14; if (!bl) for (const w of [-1.6, 1.6]) { const p = at(3, w); dot(p, 3, 3, 'rgba(255,220,120,.25)'); dot(p, 1, 1, '#ffe9a0'); dot([p[0] + 1, p[1]], 1, 1, '#ffe9a0'); } return; }
    const k = go && !this.rm ? Math.sin(T * 60 + b.i) * 1.5 : 0; for (const [d, q] of [[2, 1], [0, -1], [-2, 1]]) for (const w of [-1, 1]) line(c, [at(d, w * 1.5), at(d + k * q * w * .5 - .5, w * 4.6)], INK); for (const w of [-1, 1]) line(c, [at(4, w * .8), at(8, w * (2.4 + k * .3))], INK);
    for (let i = -4; i <= 4; i++) { const p = at(i, 0), w = Math.sqrt(1 - (i / 4.8) ** 2) * 2.7 * z + 1; disc(c, p[0], p[1], w, w, INK); } for (let i = -4; i <= 3; i++) { const p = at(i, 0), w = Math.sqrt(1 - (i / 4.8) ** 2) * 2.7 * z; disc(c, p[0], p[1], w, w, '#b0643a'); } const p = at(-1, 0); disc(c, p[0] - .6, p[1] - .8, 1.6, 1.4, '#d8905a'); for (const w of [-1.4, 1.4]) dot(at(3.4, w), 2, 2, '#ffffff'); for (const w of [-1.4, 1.4]) dot(at(3.9, w), 1, 1, INK);
    if (b.st === 'run' && b.jit > 0 && !this.rm) { c.fillStyle = '#ffffff'; c.fillRect(x - 1, y - 13, 2, 4); c.fillRect(x - 1, y - 8, 2, 2); }
  }
  cup(c, u, i) {
    const s = this.sim, k = clamp(u.t / s.q.lead, 0, 1), h = u.n < 0 ? (1 - k * k) * 26 : 0; let x = u.x, y = u.y; if (s.over && u.n > 0 && this.endT) { const e = clamp((this.t - this.endT - .5 - i * .08) / .9, 0, 1), z = e * e * (3 - 2 * e); x += (this.G.AW / 2 - x) * z; y += (s.y0 - 14 - y) * z; if (e >= 1) return; } const w = Math.round(s.q.R * .88), r = (a, b, W, H, K) => { c.fillStyle = K; c.fillRect(Math.round(a), Math.round(b), Math.round(W), Math.round(H)); };
    c.globalAlpha = .3; disc(c, x, y + 4, w + 1 - (h > 4 ? 2 : 0), 5, '#1a1628'); c.globalAlpha = 1; for (const b of s.B) if (b.st === 'cup' && b.c === u) this.bug(c, { ...b, x: x + b.ox * .7, y: y + 1 + b.oy * .6, a: this.rm ? b.a : this.t * 2.5 + b.i, st: 'out', rest: 1, big: 0 });
    // a clear plastic cup, upside down
    const Y = y - h, H = 15; c.globalAlpha = .34; for (let j = 0; j < H; j++) { const q = w * (.72 + .28 * j / H); r(x - q, Y + 4 - H + j, q * 2, 1, u.n > 0 ? '#c0f0ff' : '#e4ecff'); } c.globalAlpha = 1; for (let j = 0; j < H; j++) { const q = w * (.72 + .28 * j / H); r(x - q - 1, Y + 4 - H + j, 1, 1, INK); r(x + q, Y + 4 - H + j, 1, 1, INK); r(x - q + 1, Y + 4 - H + j, 1, 1, '#ffffff'); } r(x - w * .72, Y + 3 - H, w * 1.44, 1, INK); r(x - w * .72 + 1, Y + 4 - H, w * 1.44 - 2, 1, '#ffffff'); r(x - w - 1, Y + 4, w * 2 + 2, 2, INK); r(x - w, Y + 4, w * 2, 1, '#ffffff');
  }
  scene(c, night) {
    const s = this.sim, G = this.G, T = this.t, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, m = G.AW / 2;
    if (s.over && this.endT && T - this.endT > .25) { const y = s.y0 - 35; r(m - 10, y, 20, 34, '#2c4a7a'); r(m - 10, y + 24, 20, 10, '#3f7a4a'); r(m - 4, y + 5, 5, 5, '#fff6c8'); r(m + 5, y + 12, 1, 1, '#fff'); r(m - 8, y + 16, 1, 1, '#fff'); if (T - this.endT > 1.2) for (let i = 0; i < 3; i++) { const q = (T * 9 + i * 7) % 20; r(m - 9 + q, y + 26 + i * 2, 2, 1, INK); } }
    if (s.over && this.endT) for (const b of s.B) if (b.st !== 'cup' && b.st !== 'in') this.bug(c, b, night);
    if (!s.over) for (const b of s.B) if (b.st === 'out' || b.st === 'run') this.bug(c, b, night); if (night) for (const g of s.gaps) { const n = Math.floor(T * .7 + g[1]) % 5 === 0; if (n && !this.rm) { r(g[0] - 2, g[1] - 1, 1, 1, '#b89a50'); r(g[0] + 1, g[1] - 1, 1, 1, '#b89a50'); } }
    s.cups.slice().sort((a, b) => a.y - b.y).forEach((u, i) => { if (night && u.n === 0) return; this.cup(c, u, i); });
    // the light cord, and the cups that are left
    const cx = this.F.left ? 19 : G.AW - 19, k = this.cord > 0 ? 5 : 0, sw = this.rm ? 0 : Math.sin(T * 2) * 1.2, cy = s.y0 - 6 + k; line(c, [[cx, this.top], [cx + sw, cy]], night ? '#c8ccf0' : '#fff6dc'); disc(c, cx + sw, cy + 2, 3, 3, INK); disc(c, cx + sw, cy + 2, 2, 2, '#ffd84a'); if (night && (s.out() >= Math.min(4, s.free().length)) && (this.rm || Math.floor(T * 4) % 2)) for (const [o, K] of [[1, INK], [0, '#ffe04a']]) poly(c, [[cx, cy + 8 - o], [cx - 5 - o, cy + 14 + o], [cx + 5 + o, cy + 14 + o]], K);
    const n = s.left, y = G.bottom - 12; for (let i = 0; i < n; i++) { const g = Math.min(9, 104 / n), x = m - (n - 1) * g / 2 + i * g; r(x - 3, y - 8, 7, 9, INK); r(x - 2, y - 7, 5, 7, night ? '#5a6a9a' : '#d4e8f4'); r(x - 2, y - 7, 1, 7, night ? '#8a9ac8' : '#ffffff'); }
  }
  back(c, night) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), m = G.AW / 2, L = s.level, P = night ? { w: '#232850', w2: '#282e5a', f: '#1c2046', g: '#222752', c: '#1a1c40', c2: '#262b56', e: '#10122c', d: '#2a305e', x: '#3a3a5c' } : { w: '#e8d8a8', w2: '#f0e4bc', f: '#d8a878', g: '#e4ba8c', c: '#6a9a88', c2: '#84b8a4', e: INK, d: '#b87850', x: '#fff0c8' }, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); };
    r(0, 0, Wd, Hh, P.w); for (let x = 0; x < Wd; x += 12) r(x, t, 6, s.y0 - t, P.w2); const D = m - 11, Y = s.y0 - 36; r(D - 2, Y - 2, 26, 36, P.e); r(D, Y, 22, 34, P.d); r(D + 3, Y + 3, 16, 12, night ? '#3a4a86' : '#34507e'); r(D + 3, Y + 19, 16, 12, night ? '#22274e' : '#a06840'); r(D + 18, Y + 17, 2, 2, night ? '#8a8ab0' : '#ffd84a');
    for (const [a, w] of [[2, m - 20], [m + 18, G.AW - m - 20]]) { r(a - 1, s.y0 - 25, w + 2, 24, P.e); r(a, s.y0 - 24, w, 22, P.c); r(a + 2, s.y0 - 21, w - 4, 16, P.c2); r(a - 1, s.y0 - 28, w + 2, 4, P.e); r(a, s.y0 - 27, w, 2, P.d); }
    r(0, s.y0 - 2, Wd, Hh, P.e); r(0, s.y0 - 1, Wd, Hh, P.c); r(s.x0 - 3, s.y0 - 1, s.x1 - s.x0 + 6, s.y1 - s.y0 + 4, P.e); for (let j = 0; s.y0 + j * 12 < s.y1; j++) for (let i = 0; i * 14 < s.x1 - s.x0; i++) r(s.x0 - 1 + i * 14, s.y0 + j * 12, Math.min(14, s.x1 - s.x0 + 2 - i * 14), Math.min(12, s.y1 - s.y0 - j * 12 + 2), (i + j) % 2 ? P.f : P.g); r(0, s.y1 + 3, Wd, Hh, P.e); r(0, s.y1 + 4, Wd, Hh, P.d);
    for (const [x, y] of s.gaps) { const v = y > s.y0; r(x - (v ? 6 : 8), y - (v ? 8 : 5), v ? 11 : 16, v ? 16 : 7, P.e); r(x - (v ? 4 : 6), y - (v ? 6 : 3), v ? 7 : 12, v ? 12 : 4, night ? '#05061a' : '#120e22'); }
    const [fx, fy] = s.food; for (let i = 0; i < 14 + L * 6; i++) r(fx + Math.sin(i * 2.4) * (4 + i * 1.3), fy + Math.cos(i * 1.7) * (3 + i), i % 3 ? 1 : 2, 1, P.x); r(fx - 5, fy - 3, 10, 7, P.e); r(fx - 4, fy - 2, 8, 5, night ? '#5a5478' : '#f0c878'); r(fx - 4, fy - 2, 8, 2, night ? '#6e6890' : '#ffe0a0');
  }
  show() { const s = this.sim; if (s.over || this.hold) return null; if (!s.light) { if (s.out() < Math.min(s.free().length, 3)) return null; const x = this.F.left ? 19 : this.G.AW - 19; return { step: 'light', tap: true, path: [[x, s.y0 + 4]] }; } const b = s.B.find(b => b.st === 'run'); if (!b) return null; const [x, y] = aim(s, b, .35); return { step: 'cup', id: 'c' + s.left, live: true, tap: true, wait: .3, path: [[x, y]] }; }
}
// where one of them will be in a moment
export function aim(s, b, t) { const w = Math.max(0, t - Math.max(0, b.jit)), dx = b.home[0] - b.x, dy = b.home[1] - b.y, d = Math.hypot(dx, dy) || 1, k = Math.min(d, b.v * w * .92); return [b.x + dx / d * k, b.y + dy / d * k]; }
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
