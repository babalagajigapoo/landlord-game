// Shingles. Slide one up from the pile, tap it to nail it, and put your thumb down flat when the wind comes. How many do you dare to lay before you stop and nail? (The game without pictures is shingles_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, bubble, hud, spr, tile, person, pic, lasts, aside } from './frame.js';
import { Lo } from './pix.js';
import { Sim, WIDE, PITCH, load as pics } from './shingles_sim.js';
export { Sim } from './shingles_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['hammer_1', 'hammer_2', 'hammer_3', 'nail_tap', 'setdown2', 'paper', 'puff', 'click', 'thump2', 'wood', 'wind_loop', 'rain_roof_loop', 'birds_loop'];

export const info = {
  id: 'shingles', title: 'Shingles', kind: 'hard', go: 'Get the ladder', done: 'Here comes the rain', ghost: true,
  blurb: "The wind takes whatever isn't nailed. When that cloud gets here, you're done.",
  steps: ['Slide a shingle up. Tap it to nail it.', 'When the leaves blow, hold the loose ones down.'],
  withKit: ['with a borrowed hammer', 'with your own hammer', 'with the good hammer'],
  next: ['The class and your own tools would get you a B.', 'The good tools and some practice would get you an A.', "Up there, that's as good as it gets."],
  pause: 'The wind has stopped too. It does that.',
};
const rnd = Math.round, EDGE = 6, WALK = ['walker_3', 'walker_5', 'walker_2', 'walker_7'], LEAF = ['#7fb84a', '#a9d468', '#5c9a3c', '#d9b04a'];
// the roof that was already there: the same shingles, older and darker
const oldOf = n => { const c = pic('shingles', 'shin_' + n, 1); if (!c) return null; const x = c.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(58,44,74,.58)'; x.fillRect(0, 0, 30, 30); return c; };

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.outro = 2.6; this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.nb = WALK[this.r.int(0, 3)]; this.f = F.left ? -1 : 1;
    this.old = [0, 1, 2].map(oldOf); this.says = null; this.said = {}; this.shake = 0; this.gone = []; this.leaves = []; this.blow = 0; this.flap = 0; this.pulse = 0; this.who = { id: this.look, k: 0 }; this.drop = null; this.back = null; this.from = sim.dir; this.layout();
  }
  layout() { const G = this.G, tall = G.AH - 231; this.eave = rnd(G.top + 118 + tall * .42); this.ridge = rnd(G.top + 44 + tall * .2); this.yard = this.eave + 43; this.shelf = rnd(G.AH - 18 - tall * .22); this.sx = rnd(G.AW / 2 + this.f * 14); this.sy = this.shelf - 24; }
  // where a spot on the roof is on the screen: the middle of it
  at(s) { return [EDGE + s.x, this.eave + s.y]; }
  pop(s, x, y, c = '#fff', d = 1.3) { this.pops = [{ s, x, y, c, d, t: 0 }]; }      // only ever one at a time: the newest wins
  talk(s, over) { if (this.says && !over) return false; if (s) this.says = { s, t: 0 }; return !!s; }      // nobody talks over anybody, except to say how it went
  // ---------------------------------------------------------------- the thumb: on the pile it takes one, on the roof it's a hammer hit, and it holds down whatever's under it
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over || s.phase !== 'work') return;
    if (y > this.sy - 9 && Math.abs(x - this.sx) < 26) { if (!s.next()) return; if (s.take()) { this.hold = { up: 1, x, y, y0: y, dx: this.sx - x, dy: this.sy + 6 - y }; this.drain(); } else if (s.stack < 1) this.pop('That was the last one', this.sx, this.sy - 8, '#ffe9a0'); return; }
    const top = this.eave - s.rows.length * PITCH - 12; if (y < top || y > this.eave + 16) { this.pulse = .5; return; } this.hold = { roof: 1 }; s.press(x - EDGE, y - this.eave); this.drain();
  }
  move(x, y) { this.idle = 0; const h = this.hold, s = this.sim; if (!h) return; if (h.roof) { s.slide(x - EDGE, y - this.eave); return; } h.x = x; h.y = y; if (!s.carry) { this.hold = null; return; } if (h.y + h.dy < this.eave - 6) this.let(true); }
  up(x, y, lost) { const h = this.hold; if (!h) return; if (h.roof) { this.hold = null; this.sim.lift(); return; } this.let(!lost && h.y0 - h.y > 16); }
  let(ok) { const h = this.hold; this.hold = null; this.fly = { x: h.x + h.dx, y: h.y + h.dy }; this.sim.put(ok); this.drain(); }
  drain() {
    const s = this.sim, E = s.ev, mid = this.G.AW / 2; s.ev = []; for (const [k, i, a] of E) {
      const q = s.S[i], [x, y] = q ? this.at(q) : [0, 0], sky = this.ridge + 12;
      if (k === 'take') { buzz(8); } else if (k === 'lay') { q.from = this.fly || { x: this.sx, y: this.sy }; } else if (k === 'down') { buzz(12); }
      else if (k === 'back' || k === 'blown') { Snd.play('setdown2', { vol: .4 }); if (k === 'blown') this.pop('Not in this wind', this.sx, this.sy - 10, '#ffe9a0', 1.4); if (this.hold && this.hold.up) this.hold = null; }
      else if (k === 'fetch') Snd.play('click', { vol: .3 }); else if (k === 'half' || k === 'nailed') { const n = k === 'nailed'; Snd.play(n ? 'hammer_3' : 'hammer_' + this.r.int(1, 2), { vol: .9 }); if (n) Snd.play('nail_tap', { vol: .5 }); buzz(n ? 30 : 18); if (n && s.wind === 'calm') if (!this.said.start) { this.said.start = 1; this.talk(this.words.start && this.words.start()); } this.shake = n ? .1 : .05; q.pop = .16; if (!this.rm) this.bits.burst(n ? 6 : 3, x + (n ? 6 : -6), y - 3, () => ({ vx: this.r.span(-40, 40), vy: this.r.span(-50, -12), c: this.r.pick(['#fff2b0', '#ffd84a', '#c9b79a']), w: 1, h: 1, life: .35, g: 200 })); }
      else if (k === 'rise') { if (!this.back && (!this.said.wind || this.r() < .4) && this.talk(this.words.wind && this.words.wind())) this.said.wind = 1; } else if (k === 'blow') { this.shake = .12; buzz([20, 30, 20]); }
      else if (k === 'gone') { this.gone.push({ x, y, t: 0, d: s.dir, v: this.r.span(-26, 6) }); Snd.play('puff', { vol: .5 }); Snd.play('paper', { vol: .6 }); buzz([25, 20, 25]); if (!this.said.gone && !this.back) { this.said.gone = 1; this.talk(this.words.gone && this.words.gone()); } }
      else if (k === 'junk') { this.drop = { t: 0, k: s.junk, x: this.junkx() }; Snd.play('thump2', { vol: .6 }); Snd.play('wood', { vol: .4 }); buzz(30); if (!this.back) this.talk(this.words.junk && this.words.junk()); }
      else if (k === 'back1') { const L = this.words.back && this.words.back(); if (L) { this.back = { L, n: -1, t: 0 }; this.who.to = this.nb; } this.pop('One came back', this.sx, this.sy - 10, '#b8f0a0', 1.6); }
      else if (k === 'calm' && a) this.pop('That was a small one', mid, sky, '#ffe9a0', 2); else if (k === 'soon') this.pop("The rain's nearly here", mid, sky, '#bfe0f2', 1.8);
      else if (k === 'rain') { this.back = null; this.who.to = this.look; this.says = null; this.hold = null; const m = s.score().marks; if (!m.miss) { this.pop(s.sk > .7 ? 'Just in time' : 'Every one of them', mid, sky, '#ffe04a', 2.6); } else this.pop(s.late ? "The rain's here" : 'No more shingles', mid, sky, '#ffe9a0', 2.6); }
      else if (k === 'over') { const m = s.score().marks; this.talk(m.miss ? this.words.bad && this.words.bad() : this.words.good && this.words.good(), 1); this.end = 1; }
    }
  }
  // the thing off somebody else's roof lands above the rows, clear of the chimney
  junkx() { const c = this.chim(), mid = this.G.AW / 2; let x = mid - this.f * 30; if (c && Math.abs(c.x + 14 - x) < 30) x = c.x + 14 > mid ? 28 : this.G.AW - 28; return rnd(x); }
  col(k) { const R = this.sim.rows, c = R[1] ? R[1].indexOf(k) : -1; return c < 0 ? null : rnd(EDGE + c * WIDE + 7 + WIDE / 2); }
  chim() { const x = this.col('c'); return x == null ? null : { x: x - 14, y: this.eave - PITCH - 34 }; }
  step(dt) {
    const s = this.sim, blow = s.wind === 'blow' && s.phase === 'work', rise = s.wind === 'rise' && s.phase === 'work', k = rise ? clamp(1 - s.w / s.warn, 0, 1) : 0; this.t += dt; this.idle += dt; s.step(dt); this.drain(); if (this.shake > 0) this.shake -= dt; if (this.pulse > 0) this.pulse -= dt; for (const q of s.S) if (q.pop > 0) q.pop -= dt;
    const to = blow ? 1 : rise ? .15 + .55 * k : .05; this.blow += (to - this.blow) * Math.min(1, dt * (to > this.blow ? 5 : 2)); Snd.loop('wind_loop', this.blow * .95); Snd.loop('birds_loop', s.phase === 'rain' ? 0 : .12 * (1 - this.blow)); Snd.loop('rain_roof_loop', s.phase === 'rain' ? .55 : 0);
    // anything you can see flapping, you can hear
    const up = s.S.filter(q => q.up).length; if (up && (this.flap -= dt) <= 0) { this.flap = blow ? .09 : .17; }
    if ((blow || rise) && !this.rm && this.r() < dt * (blow ? 46 : 10 + 26 * k)) { const d = s.dir; this.leaves.push({ x: d > 0 ? -4 : this.G.AW + 4, y: this.r.span(this.ridge + 4, this.eave + 26), v: d * this.r.span(90, 150), p: this.r() * 6, c: this.r.pick(LEAF) }); }
    for (const l of this.leaves) { l.x += l.v * dt; l.y += Math.sin(this.t * 7 + l.p) * 14 * dt; } this.leaves = this.leaves.filter(l => l.x > -8 && l.x < this.G.AW + 8);
    for (const g of this.gone) { g.t += dt; g.x += g.d * (50 + g.t * 170) * dt; g.y += (g.v - 40 * g.t) * dt; } this.gone = this.gone.filter(g => g.t < 1.6 && g.x > -30 && g.x < this.G.AW + 30); if (this.drop) this.drop.t += dt;
    const B = this.back, W = this.who; if (B) { B.t += dt; if (B.n < 0 ? W.id === this.nb && W.k === 0 : B.t > 2.5) { B.n++; B.t = 0; if (B.n < B.L.length) this.talk(B.L[B.n]); else { this.back = null; W.to = this.look; } } }
    if (W.to && W.to !== W.id) { W.k += dt * 2.6; if (W.k >= 1) { W.id = W.to; W.k = 1; W.to = null; } } else { W.to = null; W.k = Math.max(0, W.k - dt * 2.6); }
    if (this.says && (this.says.t += dt) > (this.end ? 9 : lasts(this.says.s))) this.says = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt); if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
  }
  // ---------------------------------------------------------------- the hand that shows how: two up, nail them, and hold on when it blows
  show() {
    const s = this.sim; if (s.phase !== 'work' || this.hold || s.fly.length || s.hit) return null; const L = s.loose();
    if (s.wind !== 'calm') { if (!L.length) return null; const a = L.slice(0, s.hand.hold).map(q => this.at(q)), x = a.reduce((t, p) => t + p[0], 0) / a.length, y = a.reduce((t, p) => t + p[1], 0) / a.length; return { step: 'flat', id: 'flat' + s.gusts, path: [[x, y], [x, y + 4]], sp: 1, exact: true, wait: .1 }; }
    if (L.length >= (s.first ? 2 : 3) || (L.length && (!s.next() || s.stack < 1))) { const q = L.find(q => q.st === 3) || L[0], [x, y] = this.at(q); return { step: 'nail', id: 'nail' + q.i + q.st, tap: true, path: s.hand.taps === 1 || q.st === 3 ? [[x, y]] : [[x, y], [x, y + 1]], on: true }; }
    const q = s.next(); if (!q || s.stack < 1) return null; const [x, y] = this.at(q), a = [this.sx, this.sy + 8], u = s.first ? 1 : .45; return { step: 'lay', id: 'lay' + q.i, path: [a, [lerp(a[0], x, u), lerp(a[1], y, u)]], exact: true };
  }
  // ---------------------------------------------------------------- pictures
  draw(c0) {
    const G = this.G, s = this.sim, W = Math.ceil(G.AW), H = Math.ceil(G.AH), c = this.lo.start(W, H), sh = this.shake > 0 && !this.rm ? rnd(Math.sin(this.t * 80) * this.shake * 12) : 0, h = this.hold; c.save(); c.translate(0, sh);
    this.sky(c, W); this.roof(c, W); s.S.forEach(q => this.one(c, q)); this.marks(c); this.house(c, W, H); this.pile(c); this.hammer(c); for (const g of this.gone) spr(c, 'shingles', 'shin_up_' + Math.floor(g.t * 9) % 2, rnd(g.x) - 12, rnd(g.y) - 8, { flip: g.d < 0 });
    for (const l of this.leaves) { c.fillStyle = INK; c.fillRect(rnd(l.x) - 1, rnd(l.y) - 1, 5, 4); c.fillStyle = l.c; c.fillRect(rnd(l.x), rnd(l.y), 3, 2); } if (h && h.up && s.carry) this.shin(c, 0, h.x + h.dx - 12, h.y + h.dy - 8); if (s.phase === 'rain') this.rain(c, W, H); c.restore(); this.bits.draw(c);
    c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.speak(c0); hud(c0, this.F, info.title, ...this.pips());
  }
  // one square for each shingle, or for each row when there are a lot
  pips() { const s = this.sim, on = q => q.st === 4; if (s.N < 6) return [s.S.filter(on).length, s.N]; const R = s.rows.map((_, r) => s.S.filter(q => q.r === r)); return [R.filter(l => l.every(on)).length, R.length]; }
  shin(c, n, x, y) { spr(c, 'shingles', 'shin_' + n, rnd(x), rnd(y)); }
  // the rain comes across the sky. When the front of it has reached the other side, it's here
  sky(c, W) {
    const k = this.sim.sky(), t = this.G.top + 17, h = this.ridge - t + 4, d = this.from, e = rnd(lerp(-6, W + 14, k)); c.fillStyle = '#bfe0f8'; c.fillRect(0, t, W, h); c.fillStyle = `rgba(70,78,120,${(.34 * k).toFixed(2)})`; c.fillRect(0, t, W, h);
    // puffs of cloud, the dark ones in front
    const puff = (x, y, r, col) => { c.fillStyle = col; for (let j = -r; j <= r; j++) { const w = rnd(Math.sqrt(r * r - j * j)), yy = y + j; if (yy >= t && yy < t + h) c.fillRect((d > 0 ? x : W - x) - w, yy, w * 2, 1); } };
    for (const [o, r, col] of [[3, 10, '#4d5569'], [0, 9, '#6b748a'], [-4, 7, '#8a93a8']]) { for (let i = 0; e - i * 11 > -12 && i < 16; i++) puff(e - i * 11 + o - 6, t + 5 + (i * 5) % 8 + (o < 0 ? -2 : 2), r, col); }
    c.fillStyle = 'rgba(225,238,255,.85)'; for (let x = 4; x < e - 8; x += 6) c.fillRect(d > 0 ? x : W - x, t + 19 + (this.rm ? x % 7 : rnd(this.t * 26 + x * 3) % 8), 1, 3);
  }
  roof(c, W) {
    const s = this.sim, R = s.rows, e = this.eave, top = this.ridge; tile(c, 'shingles', 'shin_roof', 0, top, W, e - top); c.save(); c.beginPath(); c.rect(0, top, W, e - top); c.clip(); for (let r = 0; e - r * PITCH > top; r++) for (let q = -1; q < 7; q++) { const k = (R[r] || '')[q]; if (k && k !== '.') continue; const im = this.old[(q * 5 + r * 3 + 9) % 3]; if (im) c.drawImage(im, EDGE + q * WIDE + (r % 2 ? 7 : 0) - 1, e - (r + 1) * PITCH); } c.restore();
    c.fillStyle = INK; c.fillRect(0, top - 2, W, 3); c.fillStyle = '#8a5a50'; c.fillRect(0, top - 1, W, 1); const v = this.col('v'), C = this.chim(), D = this.drop; if (v != null) spr(c, 'shingles', 'shin_vent', v - 7, e - PITCH * 2 + 1); if (C) spr(c, 'shingles', 'shin_chimney', C.x, C.y);
    if (D) { const w = { kite: 26, boot: 16, chair: 24 }[D.k], k = clamp(D.t / .3, 0, 1); spr(c, 'shingles', 'shin_' + D.k, D.x - w / 2, rnd(top + 24 - w - (this.rm ? 0 : (1 - k * k) * 40))); }
  }
  // loose ones sit crooked with a gap under them and no nails. Nailed ones lie flat with two bright nails
  one(c, q) {
    if (!q.st) return; const s = this.sim; let [x, y] = this.at(q); x -= 12; y -= 8; if (q.st === 1) { const f = s.fly.find(f => f.s === q), k = ease.out(clamp(1 - (f ? f.t : 0) / .2, 0, 1)), a = q.from || { x: this.sx, y: this.sy }; this.shin(c, q.tune, lerp(a.x - 12, x, k), lerp(a.y - 8, y, k) - Math.sin(k * 3.14) * 5); return; }
    const n = rnd(x), m = rnd(y); if (q.st === 4) { this.shin(c, q.tune, n, m); this.nail(c, n + 4, m + 3, q.pop > 0); this.nail(c, n + 15, m + 3, q.pop > 0); return; } const H = s.held().includes(q), half = q.st === 3;
    if (q.up && !H) { const fl = this.rm ? q.up - 1 : q.up === 2 ? (Math.floor(this.t * 16 + q.i) % 3 ? 1 : 0) : Math.floor(this.t * 9 + q.i) % 2; spr(c, 'shingles', 'shin_up_' + fl, n, m - 2, { flip: s.dir < 0 }); if (half) this.nail(c, n + 4, m + 2); return; }
    if (H && s.wind !== 'calm') { this.shin(c, q.tune, n, m); c.fillStyle = '#fff2b0'; c.fillRect(n + 1, m, 22, 1); c.fillRect(n + 1, m + 15, 22, 1); if (half) this.nail(c, n + 4, m + 3); return; }
    c.fillStyle = 'rgba(30,18,40,.62)'; c.fillRect(n + 1, m + 13, 23, 4); for (let k = 0; k < 4; k++) { c.save(); c.beginPath(); c.rect(n + k * 6, m - 8, 6, 30); c.clip(); this.shin(c, q.tune, n, m - (half || !(q.i % 2) ? k : 3 - k)); c.restore(); } if (half) this.nail(c, n + 4, m + 2, q.pop > 0);
  }
  nail(c, x, y, lit) { spr(c, 'shingles', 'shin_nail', x, y); if (lit) { c.fillStyle = '#fff'; c.fillRect(x + 1, y + 1, 3, 3); } }
  // the next spot, with dashes round it
  marks(c) { const s = this.sim, q = s.phase === 'work' && s.next(); if (!q) return; const [x, y] = this.at(q), a = rnd(x) - 11, b = rnd(y) - 7, on = this.rm ? .9 : .55 + .4 * Math.sin(this.t * 5); c.fillStyle = `rgba(255,232,140,${on.toFixed(2)})`; for (let k = 0; k < 22; k += 5) { c.fillRect(a + k, b, 3, 1); c.fillRect(a + k, b + 14, 3, 1); } for (let k = 1; k < 14; k += 5) { c.fillRect(a, b + k, 1, 3); c.fillRect(a + 21, b + k, 1, 3); } }
  house(c, W, H) {
    const s = this.sim, e = this.eave, g = this.yard; c.fillStyle = '#efe3c8'; c.fillRect(0, e + 5, W, g - e); c.fillStyle = '#d9c9a6'; for (let y = e + 11; y < g; y += 6) c.fillRect(0, y, W, 1); c.fillStyle = 'rgba(52,36,56,.28)'; c.fillRect(0, e + 7, W, 4); tile(c, 'shingles', 'shin_edge', 0, e, W, 8); c.fillStyle = '#7fbf52'; c.fillRect(0, g - 5, W, H); c.fillStyle = '#6cab44'; for (let i = 0; i < 40; i++) c.fillRect((i * 37) % W, g - 2 + (i * 23) % Math.max(8, H - g), 2, 1);
    const live = s.phase === 'work', k = live && s.wind === 'rise' ? clamp(1 - s.w / s.warn, 0, 1) : 0, n = live && s.wind === 'blow' ? 2 : k > .3 ? 1 : k === 0 && this.blow > .25 ? 3 : 0; [3, 52, 101].forEach((x, i) => { const w = this.rm ? n : n === 2 && Math.floor(this.t * 8 + i) % 3 === 0 ? 1 : n === 1 && k < .55 && Math.floor(this.t * 5 + i) % 2 ? 0 : n; spr(c, 'shingles', 'shin_bush_' + w, x, g - 30, { flip: s.dir < 0 }); }); const P = this.who, S = this.says; person(c, P.id, P.k > 0 ? 'walk' : S && S.t < 1.6 ? 'talk' : 'idle', this.t, this.spot(), g + 3);
    const y = this.shelf; c.fillStyle = INK; c.fillRect(0, y - 1, W, 9); c.fillStyle = '#c58f52'; c.fillRect(0, y, W, 7); c.fillStyle = '#e0b074'; c.fillRect(0, y, W, 2); c.fillStyle = '#9a6b3a'; for (let x = 7; x < W; x += 31) c.fillRect(x, y + 4, 14, 1); c.fillStyle = 'rgba(40,30,60,.22)'; c.fillRect(0, y + 8, W, 3);
  }
  spot() { return rnd(this.G.AW / 2 - this.f * 25) - this.f * this.who.k * 60; }
  pile(c) {
    const s = this.sim, x = this.sx - 15, n = s.stack - (s.carry ? 1 : 0), nd = this.pulse > 0 && !this.rm ? rnd(Math.sin(this.pulse * 40) * 1.5) : 0; if (n > 0) spr(c, 'shingles', 'shin_stack', x + nd, this.sy); this.num = n;
    if (n > 0 && s.phase === 'work' && s.next() && !this.hold && s.wind !== 'blow' && s.loose().length < 2) { const y = this.sy - (this.rm ? 0 : rnd(Math.sin(this.t * 4))), a = this.sx; c.fillStyle = INK; for (let k = 0; k < 5; k++) c.fillRect(a - 1 - k, y - 10 + k, 3 + k * 2, 1); c.fillStyle = '#ffd84a'; for (let k = 0; k < 4; k++) c.fillRect(a - k, y - 9 + k, 1 + k * 2, 1); }
  }
  // the hammer waits on the plank. It goes to the shingle you tap, and stays up there till you lay another one
  hammer(c) { const s = this.sim, h = s.hit, hx = this.sx - this.f * 38 - 12, hy = this.sy + 1; let x = hx, y = hy; if (h) { const [a, b] = this.at(h.s), k = h.all > .3 ? clamp((h.all - h.t) / (h.all - .16), 0, 1) : 1, w = clamp(h.t / .16, 0, 1); x = lerp(hx, a + (h.s.st === 3 ? 6 : -6) - 4, ease.out(k)); y = lerp(hy, b - 18 - w * 8, ease.out(k)); this.rest = [x, y - 5]; } else if (s.out && this.rest && s.phase === 'work') [x, y] = this.rest; spr(c, 'shingles', 'shin_hammer', rnd(x), rnd(y), { flip: true }); }
  rain(c, W, H) { const s = this.sim, k = clamp(s.rt / .8, 0, 1); c.fillStyle = `rgba(50,60,110,${(.2 * k).toFixed(2)})`; c.fillRect(0, this.G.top + 17, W, H); c.fillStyle = 'rgba(210,232,255,.8)'; for (let i = 0; i < 46 * k; i++) { const x = (i * 47) % W, y = this.rm ? (i * 61) % H : (i * 61 + this.t * 210) % H; c.fillRect(rnd(x), rnd(y) + 17, 1, 5); } for (const q of s.S) if (!q.st) { const [x, y] = this.at(q), d = this.rm ? 3 : (this.t * 14 + q.i * 4) % 8; c.fillStyle = '#4f9fd6'; c.fillRect(rnd(x) - 7, rnd(y) + 3, 14, 3); c.fillStyle = '#a9dcf6'; c.fillRect(rnd(x) - 5, rnd(y) + 3, 8, 1); c.fillRect(rnd(x), rnd(y) - 6 + rnd(d), 1, 2); } }
  speak(c0) {
    const G = this.G, s = this.sim, S = this.says; if (S) { const x = this.spot(), y = this.yard + 7; aside(c0, this, S, S.s, x, y + 9, 108, { up: 1, tx: x, ty: y - 2, max: G.AW }); }
    if (this.num > 0) text(c0, String(this.num), this.sx, this.sy + 10.5, { px: 7, align: 'center', color: '#343a78' }); for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, G.AW - l), p.y - (this.rm ? 0 : ease.out(k) * 5), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    if (s.phase !== 'work' || this.idle < 8 || this.pops.length) return; const L = s.loose().length, hint = s.wind !== 'calm' && L ? 'Hold them down.' : L > 1 || (L && !s.next()) ? 'Tap a loose one to nail it.' : 'Slide one up from the pile.'; c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = G.top + 18; c0.fillStyle = 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' });
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
