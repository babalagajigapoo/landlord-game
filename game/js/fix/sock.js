// sock: one file (Kip, thirteen repairs): Sawyer's sock_sim.js (the rules) then sock.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, rim, poly, line } from './pix.js';
// Something in the Washer, the game itself with no pictures: a very long sock is stuck in the drum. Pull it out hand over hand.
// Pull along with it and it comes. When it catches, the yarn goes tight. Ease off, wiggle it side to side till it lets go, and pull on. Yank it and the stitches go
export const TEAR = 1, REACH = 62;
const LV = [{ len: 520, snags: 5, tight: 16, wig: 80, par: 13, grip: 1.4 }, { len: 580, snags: 6, tight: 15, wig: 86, par: 16, grip: 1.5 }, { len: 640, snags: 7, tight: 14, wig: 90, par: 19, grip: 1.6 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; const q = this.q = LV[L]; this.G = G;
    this.t = 0; this.ev = []; this.over = false; this.hx = G.AW / 2; this.hy = Math.round(G.top + 37 + Math.max(50, (G.bottom - G.top) * .27)); this.out = 26; this.h = null; this.str = 0; this.rips = []; this.hurt = 0; this.yanks = 0;
    // where it catches, spread out, never in the same places
    this.S = []; for (let i = 0; i < q.snags; i++) this.S.push({ at: 26 + (q.len - 40) * (i + .5 + r.span(-.28, .28)) / q.snags, w: q.wig * r.span(.8, 1.25), left: 0 }); for (const s of this.S) s.left = s.w; this.k = 0; this.stuck = null; this.side = 0; this.drop_ = 0;
  }
  say(...e) { this.ev.push(e); }
  // how long the loose end hangs down from the hole, and where a hand can take hold
  end() { return this.out; }
  grab(x, y) { if (this.over) return false; this.h = { x, y, tx: x, ty: y, o: this.out, last: x, dir: 0 }; return true; }
  to(x, y) { const h = this.h; if (h) { h.tx = x; h.ty = y; } }
  drop() { if (this.h) { this.h = null; this.say('drop'); } }
  step(dt) {
    if (this.over) return; this.t += dt; const h = this.h, q = this.q; const was = this.out; let want = 0;
    if (h) {
      const vx = (h.tx - h.x), dy = h.ty - h.y; h.x = h.tx; h.y = h.ty; this.sway = vx; want = Math.max(-3, dy); h.pull = (h.pull || 0) + want; h.pull = clamp(h.pull, 0, 60);
      if (!this.stuck) { // it comes along, but not faster than the hole lets it: a yank stretches it
        const can = 175 * dt / q.grip, go = Math.min(h.pull, can); this.out += go; h.pull -= go; const nx = this.S[this.k]; if (nx && this.out >= nx.at) { this.out = nx.at; this.stuck = nx; this.say('snag'); } }
      if (this.stuck) { const s = this.stuck, tight = this.str; if (Math.abs(vx) > .01) { const d = Math.sign(vx); h.run = (h.run || 0) + Math.abs(vx); if (d !== h.dir) { if (h.run > 3) this.say('rub'); h.dir = d; h.run = 0; } const ease = clamp(1.25 - tight, .25, 1); if (h.run < 26) { s.left -= Math.min(Math.abs(vx), 230 * dt) * ease; s.wig = 1; } } if (s.left <= 0) { this.stuck = null; this.k++; this.say('free'); h.pull = Math.min(h.pull, 8); } }
    } else this.sway = 0;
    const load = h ? h.pull : 0, aim = clamp(load / q.tight / 1.6, 0, 1.4); this.str += (aim - this.str) * Math.min(1, dt * (aim > this.str ? 13 : 9)); if (h && !this.stuck) h.pull *= Math.exp(-dt * 2.5); else if (h) h.pull *= Math.exp(-dt * .5);
    if (this.str > .72 && !this.warned) { this.warned = true; this.say('creak'); } else if (this.str < .45) this.warned = false;
    if (this.str > TEAR) { this.hurt += dt; if (this.hurt > .16) { this.hurt = 0; this.rips.push({ at: this.out - 8 - this.r.span(0, 8), t: this.t, side: this.r() < .5 ? -1 : 1 }); this.say('rip', this.rips.length); if (h) h.pull *= .25; this.str = .5; if (this.stuck) { this.stuck.left -= this.stuck.w * .3; } if (this.rips.length >= 7) { this.over = true; this.say('torn'); return; } } } else this.hurt = 0;
    if (this.out >= q.len) { this.out = q.len; this.over = true; this.say('good'); } else if (this.t > 70) { this.over = true; this.say('late'); }
  }
  score() {
    const all = this.out >= this.q.len, n = this.rips.length, slow = Math.max(0, this.t - this.q.par); let q = 100 - n * 13 - slow * 2.2; q = all ? Math.max(q, 26) : Math.min(q, this.out / this.q.len * 24); if (n >= 7) q = Math.min(q, 20);
    return done(q, this.level, 'The washer', [['The sock', all ? 'Out' : n >= 7 ? 'Half of it' : 'Still in there'], ['Stitches that went', n ? '' + n : 'None'], ['It caught', (n => n === 1 ? 'Once' : n ? n + ' times' : 'Never')(this.k + (this.stuck ? 1 : 0))], ['How long it took', Math.round(this.t) + ' seconds']], n, { marks: { rips: n > 0, slow: slow > 3, clean: all && !n, torn: n >= 7 } });
  }
}
// Something in the Washer. It's a sock. It's still a sock. It keeps on being a sock. (The game without pictures is sock_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['flap', 'peel', 'peel2', 'drag', 'press', 'drip', 'washer_loop', 'rubber_1', 'rubber_2', 'rubber_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'sock', title: 'Lost in the Wash', kind: 'day', go: 'Reach in', done: 'It spins again', undone: 'Still jammed', ghost: true, best: BEST,
  blurb: "The washer won't turn. There's a sock stuck in it. A long one.",
  steps: ['Pull the sock out of the washer, a bit at a time.', 'When it catches, wiggle it side to side. Pull too hard and it rips.'],
  pause: 'The sock waits.',
};
const W = 9, PAT = [['#f05a5a', '#ffe9b0', 7], ['#4fb0d8', '#ffffff', 5], ['#7ac46a', '#ffd84a', 9], ['#b07ae0', '#ffb0d0', 6], ['#f0a040', '#5a3a6a', 8]];
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.fl = Math.round(this.G.bottom - 12); this.wob = 0; this.wv = 0; this.kick = 0; this.pat = Math.floor(this.r() * PAT.length); this.pile = 0; this.shown = 26; }
  // the doorway: its middle and how big it is. The sock comes out over the bottom of it
  get dr() { return 26; }
  get dy() { return this.sim.hy - 11; }
  layout() { const G = this.G, s = this.sim, x = s.hx, y = s.hy; this.hold = null; s.drop(); this.top = G.top + 17 + STRIP; this.fl = Math.round(G.bottom - 12); s.hx = G.AW / 2; s.hy = Math.round(G.top + 37 + Math.max(50, (G.bottom - G.top) * .27)); if (this.last) this.last = [this.last[0] + s.hx - x, this.last[1] + s.hy - y]; }
  begin() { this.tell('start'); }
  // the sock hangs from the hole to the hand, and what's already out lies in a heap
  tip() { const s = this.sim; return s.h ? [s.h.x, s.h.y] : [s.hx + this.wob, this.rest()]; }
  rest() { return this.sim.hy + 44; }
  down(x, y) {
    const s = this.sim; if (s.over || y < this.top) return; const [a, b] = this.tip(); if (Math.abs(x - s.hx) > 30 || y < s.hy + 8 || y > b + 40) { this.miss = this.t; return; } s.grab(x, y); this.hold = { x, y }; Snd.play('press', { vol: .4 }); buzz(6); }
  move(x, y) { const h = this.hold; if (!h) return; h.x = x; h.y = y; this.sim.to(x, y); }
  up() { if (!this.hold) return; this.hold = null; this.wob = clamp((this.sim.h ? this.sim.h.x : this.sim.hx) - this.sim.hx, -26, 26); this.sim.drop(); this.drain(); }
  hear([k, a]) {
    const s = this.sim, x = s.hx, y = s.hy - 26; if (k === 'snag') { Snd.play('rubber', { vol: .5 }); buzz([12, 20, 12]); this.kick = .2; this.pop('Caught!', x, y, '#ffe9a0', .8); if (!this.told) { this.told = 1; this.tell('snag'); } }
    else if (k === 'rub') { Snd.play('rubber', { vol: .3 }); buzz(5); }
    else if (k === 'free') { Snd.play('rubber', { vol: .7 }); buzz(24); this.kick = .15; this.pop("It's loose!", x, y, '#b8f0a8', .9); this.bits.burst(7, x, s.hy + 6, () => ({ vx: this.r.span(-30, 30), vy: this.r.span(-25, 5), g: 90, w: 2, h: 2, c: '#9ad4f0', life: .7 })); if (s.k === 2) this.tell('long'); }
    else if (k === 'creak') { Snd.play('rubber', { vol: .6 }); buzz([8, 14, 8]); }
    else if (k === 'rip') { buzz([30, 30, 30]); this.shake = .15; this.pop('Rip!', x + 20, s.hy + 34, '#ffb0a0', .9); this.tell('rip'); const p = PAT[this.pat]; this.bits.burst(8, x, s.hy + 24, () => ({ vx: this.r.span(-34, 34), vy: this.r.span(-30, 0), g: 60, w: 3, h: 1, c: this.r.pick([p[0], p[1]]), life: .9 })); }
    else if (k === 'good') { this.last = s.h ? [s.h.x, s.h.y] : [s.hx, this.rest()]; this.hold = null; s.h = null; this.outro = 3; this.endT = this.t; Snd.play('flap', { vol: .8 }); buzz([20, 40, 60]); this.pop('That is one sock.', this.G.AW / 2, s.hy + 46, '#b8f0a8', 2); this.tell(ENDS[s.score().fix], { now: true, stay: 3 }); }
    else if (k === 'torn' || k === 'late') { this.hold = null; s.h = null; this.outro = 2.6; this.tell(ENDS[s.score().fix], { now: true, stay: 2.6 }); }
  }
  step(dt) {
    const s = this.sim; this.tick(dt); const o = s.out; s.step(dt); this.drain(); const v = (s.out - o) / Math.max(.001, dt); this.kick = Math.max(0, this.kick - dt); Snd.loop('drag', s.h && v > 6 ? clamp(v / 500, .06, .24) : 0, null, .03); if (s.h && v > 6 && this.t > (this.bz || 0)) { this.bz = this.t + .09; buzz(4); }
    if (s.over && s.out >= s.q.len) Snd.loop('washer_loop', this.t - (this.endT || 0) > .9 ? .16 : 0); if (!s.h) { this.wv += (-this.wob * 90 - this.wv * 5) * dt; this.wob += this.wv * dt; } else this.wv = 0; if (this.rm) this.wob = 0; this.shown += (s.out - this.shown) * Math.min(1, dt * 12);
    if (s.stuck && s.h && !this.rm && this.r() < dt * 3) this.bits.burst(1, s.hx + this.r.span(-6, 6), s.hy + 5, () => ({ vx: 0, vy: 10, g: 120, w: 1, h: 2, c: '#9ad4f0', life: .5 }));
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy); this.scene(c); c.restore();
    const hint = s.over ? '' : s.stuck ? s.str > .7 ? 'Too tight! Ease up.' : 'Wiggle it side to side.' : s.str > .7 ? 'Not so hard.' : this.miss && this.t - this.miss < 1.6 ? 'Grab the sock.' : !this.hold ? s.out < 30 ? 'Grab the sock and pull it down, out of the washer.' : 'Take a new grip, up high.' : ''; this.front(c, 'Lost in the Wash', s.over && s.out >= s.q.len ? 3 : Math.min(2, Math.floor(s.out / s.q.len * 3)), hint);
  }
  knit(c, x, y, u, v, d, w, hot) {      // one crosswise line of knitting, d along the sock
    const p = PAT[this.pat], B = p[2], k = Math.floor(d / B), z = ((d % B) + B) % B, wide = k % 7 === 3, nx = -v, ny = u; let col = k % 2 ? p[1] : p[0]; if (hot) col = k % 2 ? '#fff0f0' : '#ff6a5a'; c.fillStyle = INK; c.fillRect(Math.round(x + nx * (w + 1) - .5), Math.round(y + ny * (w + 1) - .5), 2, 2); c.fillRect(Math.round(x - nx * (w + 1) - .5), Math.round(y - ny * (w + 1) - .5), 2, 2); const n = Math.ceil(w * 1.6); c.fillStyle = col; for (let i = -n; i <= n; i++) c.fillRect(Math.round(x + nx * i * w / n - .5), Math.round(y + ny * i * w / n - .5), 2, 2); if (wide && z >= B / 2 - 1 && z < B / 2 + 1) { c.fillStyle = k % 2 ? p[0] : p[1]; c.fillRect(Math.round(x - .5), Math.round(y - .5), 2, 2); }
  }
  // the foot of it, so nobody takes it for a scarf: heel, foot and a toe in the other color. x, y: the ankle. d: which way the toes point
  foot(c, x, y, d, lie) {
    const p = PAT[this.pat], X = q => x + d * q, P = (A, k) => poly(c, A.map(([a, b]) => [X(a), y + b]), k), h = lie ? 0 : 1; P([[-6, -3], [6, -3], [6, 3], [14, 3 + h], [18, 5 + h], [20, 9 + h], [18, 13 + h], [13, 14 + h], [-2, 14], [-6, 11]], INK); P([[-5, -3], [5, -3], [5, 4], [14, 4 + h], [17, 6 + h], [19, 9 + h], [17, 12 + h], [13, 13 + h], [-2, 13], [-5, 10]], p[0]);
    P([[-5, 3], [0, 6], [1, 13], [-2, 13], [-5, 10]], p[1]); P([[12, 4 + h], [14, 4 + h], [17, 6 + h], [19, 9 + h], [17, 12 + h], [13, 13 + h], [12, 13 + h]], p[1]); P([[6, 4], [8, 4], [8, 13], [6, 13]], p[1]); c.fillStyle = '#ffffff'; c.globalAlpha = .45; c.fillRect(Math.round(Math.min(X(7), X(12))), y + 5, 5, 1); c.globalAlpha = 1;
  }
  // the top of the sock: a ribbed cuff
  cuff(c, x, y, a) { c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(Math.round(a / (Math.PI / 2)) * Math.PI / 2); const p = PAT[this.pat]; box(c, -7, -5, 14, 11, p[1]); for (let i = -5; i < 6; i += 3) { c.fillStyle = p[0]; c.fillRect(i, -4, 1, 9); } c.restore(); }
  // the basket it all goes in. front: the side facing you, over what's in it
  basket(c, front) { const x = this.F.left ? 33 : this.G.AW - 33, y = this.fl, w = 27, h = 22, r = (a, b, e, f, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), e, f); }; if (!front) { disc(c, x, y - h, w, 6, INK); disc(c, x, y - h, w - 1, 5, '#6a4a34'); return; }
    poly(c, [[x - w, y - h], [x + w, y - h], [x + w - 4, y + 3], [x - w + 4, y + 3]], INK); poly(c, [[x - w + 1, y - h + 1], [x + w - 1, y - h + 1], [x + w - 5, y + 2], [x - w + 5, y + 2]], '#d8a468'); for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { const q = 1 - j * .035; r(x + (i - 4) * 5.6 * q - 2 + (j % 2) * 2, y - h + 5 + j * 4, 3, 2, j % 2 ? '#b88048' : '#f0c488'); } box(c, x - w - 1, y - h - 1, w * 2 + 2, 5, '#f0c488'); r(x - w, y - h + 2, w * 2, 1, '#b88048'); }
  // the drum behind the round door: whatever hasn't come out yet is still wound round in there
  drum(c, spin) {
    const s = this.sim, x = s.hx, y = this.dy, R = this.dr, T = this.t, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, p = PAT[this.pat], a0 = spin ? T * 5 : 0; disc(c, x, y, R - 5, R - 5, INK); disc(c, x, y, R - 6, R - 6, '#5a6684'); disc(c, x, y + 1, R - 8, R - 8, '#3a4462'); for (let i = 0; i < 10; i++) { const a = a0 + i * Math.PI / 5; r(x + Math.cos(a) * (R - 10), y + Math.sin(a) * (R - 10), 2, 2, '#1c2238'); } for (let i = 0; i < 3; i++) { const a = a0 + i * Math.PI * 2 / 3 + .4; poly(c, [[x + Math.cos(a - .12) * (R - 7), y + Math.sin(a - .12) * (R - 7)], [x + Math.cos(a + .12) * (R - 7), y + Math.sin(a + .12) * (R - 7)], [x + Math.cos(a) * (R - 14), y + Math.sin(a) * (R - 14)]], '#8a98b8'); } disc(c, x, y + 1, R - 15, R - 15, '#1c2238');
    if (spin) { c.globalAlpha = .55; for (let i = 0; i < 3; i++) { const a = -T * 6 + i * 2.1; line(c, [[x + Math.cos(a) * (R - 12), y + Math.sin(a) * (R - 12)], [x + Math.cos(a + .5) * (R - 11), y + Math.sin(a + .5) * (R - 11)], [x + Math.cos(a + 1) * (R - 12), y + Math.sin(a + 1) * (R - 12)]], '#bfe4fa'); } c.globalAlpha = 1; return; }
    const left = clamp((s.q.len - this.shown) / s.q.len, 0, 1) * (s.over && s.out >= s.q.len ? 0 : 1), L = left * 150, sh = s.stuck && s.h && !this.rm ? Math.sin(T * 50) * .7 : 0; let d = 0; for (const [rad, len] of [[R - 11, 6], [R - 17.5, 6]]) for (let a = 0; a < len && d < L; a += .9 / rad) { d += .9; const q = Math.PI / 2 + a; this.knit(c, x + Math.cos(q) * rad + sh, y - 1 + Math.sin(q) * rad, -Math.sin(q), Math.cos(q), this.shown + d + 30, 3.1); }
  }
  scene(c) {
    const s = this.sim, G = this.G, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, T = this.t, x = s.hx, y = s.hy, end = s.over && s.out >= s.q.len, str = s.str, sh = str > .7 && !this.rm ? Math.sin(T * 60) * (str - .6) * 2.2 : 0, D = this.F.left ? -1 : 1, et = end ? T - (this.endT || T) : 0;
    this.drum(c, end && et > .9);
    // what's out already lies in the basket, folded back and forth, higher and higher, with the toe over the side
    const heap = Math.max(0, this.shown - 40), rows = heap / 48, hx = this.F.left ? 33 : G.AW - 33, base = this.fl - 14; this.basket(c, false); for (let i = 0; i < rows; i++) { const f = Math.min(1, rows - i), Y = base - i * 4.6, w = 42 - Math.max(0, i - 3) * 1.6; for (let q = 0; q < w * f; q += 1.5) { const d = i * 48 + q, a = i % 2 ? hx + w / 2 - q : hx - w / 2 + q; this.knit(c, a, Y + Math.sin(q * .16 + i) * 1.2, 1, 0, d, 3.4); } } const topY = Math.min(this.fl - 22, base - rows * 4.6);
    if (!end && s.out < s.q.len) {
      const y0 = y - 10, [ex, ey] = s.h ? [s.h.x, Math.max(y + 14, s.h.y)] : [x + this.wob, this.rest()], taut = clamp(str * 1.5, 0, 1), thin = 1 - .42 * Math.min(1, str); let px = x, py = y0; const mx = (x + ex) / 2 + (ex - x) * .1 * (1 - taut), my = (y0 + ey) / 2 + (1 - taut) * 7, L = Math.hypot(ex - x, ey - y0); const N = Math.max(8, Math.round(L / .9)), run = clamp((this.shown - 42) / 30, 0, 1);
      // below the hand it swings over into the basket. Before there's enough of it, the foot just hangs there
      if (run > 0) { const bx = hx - D * 6, by = topY - 1, cx = (ex + bx) / 2, cy = Math.max(ey, by) + 9; let u0 = ex, v0 = ey; const M = Math.max(10, Math.round(Math.hypot(bx - ex, by - ey) / .9)); for (let i = 0; i <= M; i++) { const t = i / M, X = (1 - t) * (1 - t) * ex + 2 * t * (1 - t) * cx + t * t * bx, Y = (1 - t) * (1 - t) * ey + 2 * t * (1 - t) * cy + t * t * by, d = Math.hypot(X - u0, Y - v0) || 1; this.knit(c, X, Math.min(Y, this.fl - 3), i ? (X - u0) / d : 0, i ? (Y - v0) / d : 1, this.shown - L - i * .9, 3.6); u0 = X; v0 = Y; } } else this.foot(c, Math.round(ex), Math.round(ey) + 3, D);
      for (let i = 0; i <= N; i++) { const t = i / N, X = (1 - t) * (1 - t) * x + 2 * t * (1 - t) * mx + t * t * ex + sh * Math.sin(t * 3.14), Y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * my + t * t * ey, d = Math.hypot(X - px, Y - py) || 1, at = this.shown - t * L; this.knit(c, X, Y, i ? (X - px) / d : 0, i ? (Y - py) / d : 1, at, (W / 2) * (1 - (1 - thin) * Math.sin(t * 3.14)), str > .7 && Math.floor(T * 10) % 2 && !this.rm || str > .7 && this.rm); for (const q of s.rips) if (Math.abs(q.at - (this.shown - t * L)) < 1.2) { r(X + q.side * 2 - 1, Y - 1, 3, 3, INK); r(X + q.side * 6, Y, 2, 1, '#fff6dc'); r(X + q.side * 5, Y + 2, 3, 1, '#fff6dc'); } px = X; py = Y; }
      // where to hold it
      if (!s.h && (this.rm || Math.floor(T * 3) % 2)) for (const [o, k] of [[1, INK], [0, '#ffe04a']]) { const a = x + this.wob - 17 * D, z = -D; poly(c, [[a - z * o * 2, y + 28], [a + z * (7 + o), y + 23 - o], [a + z * (7 + o), y + 33 + o]], k); }
    }
    // the rubber ring in the doorway pinches it. Wiggle it and the rubber lets go, a bit at a time
    if (s.stuck && !end) { const k = clamp(s.stuck.left / s.stuck.w, 0, 1), z = this.kick * 8, Y = this.dy + this.dr - 9; for (const q of [-1, 1]) for (const [o, f] of [[1, INK], [0, '#8a96b0']]) { poly(c, [[x + q * (17 + o), Y - 6 - o + z], [x + q * (17 + o), Y + 6 + o + z], [x + q * (13 - 8 * k - o), Y + 3 + z + o], [x + q * (13 - 8 * k - o), Y - 3 + z - o]], f); if (!o) r(x + q * 15 - 1, Y - 4 + z, 2, 1, '#d0d8e8'); } if (s.h && !this.rm) for (const q of [-1, 1]) for (const [o, f] of [[1, INK], [0, '#ffe04a']]) poly(c, [[x + q * (27 + o * 2 + Math.floor(T * 4) % 2), y + 26], [x + q * (22 - o + Math.floor(T * 4) % 2), y + 21 - o], [x + q * (22 - o + Math.floor(T * 4) % 2), y + 31 + o]], f); }
    // the last of it: the cuff comes out and drops on the pile. The washer turns again
    if (end) { const k = clamp(et / .55, 0, 1), [lx, ly] = this.last || [x, y + 40], X = lx + (hx - lx) * k, Y = ly + (topY - 4 - ly) * k * k - Math.sin(k * Math.PI) * 14, n = Math.round((1 - k) * 40); for (let i = 0; i < n; i++) this.knit(c, X - (X - x) * i / 60, Y - (Y - y) * i / 60, 0, 1, s.q.len - i, 3.8); this.cuff(c, X, Y, k < 1 && !this.rm ? k * 6.3 : 0); }
    this.basket(c, true); if (rows > 0) this.foot(c, hx - D * 15, this.fl - 19, -D, 1);
  }
  back(c) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), x = s.hx, y = s.hy, f = this.fl, L = s.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, D = this.F.left ? -1 : 1;
    r(0, 0, Wd, Hh, '#7a9ac4'); for (let j = 0; j * 9 + t < f; j++) for (let i = -1; i < Wd / 18 + 1; i++) { const X = i * 18 + (j % 2) * 9, Y = t + j * 9; r(X, Y, 17, 8, '#86a6ce'); r(X, Y, 17, 1, '#9cbae0'); } r(0, f - 14, Wd, Hh, INK); r(0, f - 13, Wd, Hh, '#b88a68'); for (let i = 0; i < 9; i++) r(0, f - 13 + i * 9, Wd, 1, '#a07452'); for (let i = 0; i < 14; i++) r((i * 37) % Wd, f - 13 + (i % 6) * 9, 1, 9, '#a07452');
    // the whole washer, standing on the floor: buttons and a dial on top, the round doorway in the middle, its door swung open to the side
    const a = 13, w = G.AW - 26, Y = t + 3, b = f - 7; r(a - 1, Y - 1, w + 2, b - Y + 2, INK); r(a, Y, w, b - Y, '#eef1f7'); r(a, Y, w, 2, '#ffffff'); r(a, Y, 2, b - Y, '#ffffff'); r(a + w - 5, Y, 5, b - Y, '#c4cbd9'); for (const q of [a + 6, a + w - 16]) { r(q - 1, b, 12, 4, INK); r(q, b, 10, 3, '#5a607a'); }
    const ph = Math.max(12, this.dy - this.dr - 4 - Y); r(a, Y + ph, w, 1, '#a8b0c4'); r(a + 5, Y + 3, 32, ph - 6, '#c4cbd9'); r(a + 6, Y + 4, 30, ph - 8, '#2a3458'); for (let i = 0; i < 3; i++) r(a + 9 + i * 6, Y + 3 + ph / 2 - 3, 4, 1, '#ff7a5a'); const dx = a + w - 18, dy = Y + ph / 2; disc(c, dx, dy, 5, 5, INK); disc(c, dx, dy, 4, 4, '#c4cbd9'); r(dx - 1, dy - 4, 2, 4, INK); for (let i = 0; i < 3; i++) { disc(c, dx - 14 - i * 9, dy, 2.6, 2.6, INK); disc(c, dx - 14 - i * 9, dy, 1.8, 1.8, ['#7ac46a', '#f0c23a', '#8a98b8'][i]); }
    const R = this.dr, cy = this.dy; disc(c, x, cy, R + 2, R + 2, INK); disc(c, x, cy, R + 1, R + 1, '#c4cbd9'); rim(c, x, cy, R + 1, R + 1, 2, 2, '#ffffff'); disc(c, x, cy, R - 2, R - 2, INK); disc(c, x, cy, R - 3, R - 3, '#6a7288'); disc(c, x, cy, R - 5, R - 5, INK);
    // the door: a round window in a white ring, seen nearly edge on, hinged on the side away from the basket
    const hx = x - D * (R + 1), ox = hx - D * 9; r(Math.min(hx, hx - D * 3), cy - 6, 3, 12, INK); disc(c, ox, cy, 10, R + 1, INK); disc(c, ox, cy, 9, R, '#f4f6fa'); rim(c, ox, cy, 9, R, D * -2, 0, '#c4cbd9'); disc(c, ox, cy, 6, R - 6, INK); disc(c, ox, cy, 5, R - 7, '#8cc4e4'); line(c, [[ox - 2, cy + 6], [ox + 2, cy - 8]], '#e0f4ff'); line(c, [[ox - 1, cy + 9], [ox + 3, cy - 5]], '#e0f4ff');
    r(a + 8, b - 14, 22, 9, '#c4cbd9'); r(a + 9, b - 13, 20, 7, '#e4e8f0'); r(a + 16, b - 10, 6, 1, INK); if (L) for (let i = 0; i < L * 5; i++) r(a + 4 + (i * 29) % (w - 12), b - 24 + (i * 7) % 20, 3, 1, '#d0a890');
    disc(c, x - D * 26, f - 1, 26, 4, '#8ab4d8'); disc(c, x - D * 29, f - 2, 15, 1.6, '#b8dcf4');      // the water that came out with it
  }
  show() {
    const s = this.sim; if (s.over || this.hold) return null; const x = s.hx, y = s.hy + 24; if (s.stuck) return { step: 'wiggle', wait: 2.2, path: [[x, y], [x - 13, y + 5], [x + 13, y + 5], [x - 13, y + 5], [x + 13, y + 5]], sp: 95 }; return { step: 'pull', wait: 2.4, path: [[x, y], [x, y + 58]], sp: 62 };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
