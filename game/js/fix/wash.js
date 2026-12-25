// Fix It Up: Power Wash. Top to bottom, because dirty water runs. Then rinse it and see what color the house really is. (The game without pictures is wash_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, wrap, box, bubble, hud, spr, tile, person, has, lasts } from './frame.js';
import { Lo, poly, disc } from './pix.js';
import { W, COLORS } from './wash_sim.js';
export { Sim, load } from './wash_sim.js';

export const info = {
  id: 'powerwash', title: 'Power Wash', kind: 'easy', go: 'Turn it on', done: 'All rinsed off',
  blurb: "Years of weather. There's a house under there.",
  steps: ['Start at the top. Dirty water runs.', "Thin water gets the stuck bits. Don't stay in one place.", 'Rinse it, all the way across.'],
  ghost: true,
  withKit: ['with a garden hose and your thumb', 'with your own washer', 'with the good washer'],
  next: ['The class and your own washer would get you an A.', 'The good kit and some practice would get you an S.', 'The advanced class would get you an S+.'],
  pause: 'The water waits. So does the dirt.',
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
// what everybody thought the color was: gray for Dot and the neighbor, tan for Dez, brown for the rest
const GRIME = { gray: ['#5d5c63', '#737178', '#87858a', '#9a989b'], tan: ['#86705a', '#9c866b', '#b09a7c', '#c0ab8d'], brown: ['#5f4a3f', '#75604f', '#8a735d', '#9b846b'] }, WOOD = ['#a9794c', '#c0905f', '#8f6340'].map(hex), MOSS = ['#3f6b3c', '#5a8a47', '#7aa655'].map(hex);
const thought = who => who === 'dot' || who === 'neighbor' || !who ? 'gray' : who === 'dez' ? 'tan' : 'brown', CATS = ['orange', 'black', 'tuxedo', 'calico'];

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.bits = new Bits(F.rm, true); this.lo = new Lo(); this.t = 0; this.idle = 0; this.pops = []; this.said = null; this.cap = null; this.shake = 0; this.outro = 4.6; { const w = F.o.words; this.words = (typeof w === 'function' ? w(nameOf(sim.color)) : w) || {}; } this.look = F.o.sprite || (sim.who === 'dez' ? 'bailey_dez' : sim.who === 'neighbor' ? null : sim.who); this.sun = -1; this.puddle = 0; this.dig = null;
    this.gr = GRIME[thought(sim.who)].map(hex); this.wall = document.createElement('canvas'); this.wall.width = W; this.wall.height = sim.H; this.wx = this.wall.getContext('2d', { willReadFrequently: true }); this.img = this.wx.createImageData(W, sim.H); this.paint(); this.layout(); if (this.words.start) this.tell(this.words.start, 3.6);
  }
  layout() { const G = this.G; this.x0 = Math.round((G.AW - W) / 2); this.y0 = Math.floor(G.top) + 17 + 12; this.gy = this.y0 + this.sim.H + 8; this.by = Math.floor(G.bottom) - 24; }
  tell(line, d = 0) { if (line) this.said = { line, t: 0, d: Math.max(d, lasts(line)) }; }
  note(s, wait = 0, d = 3.4) { if (s) this.cap = { s, t: -wait, d }; }
  pop(t, x, y, c = '#ffe9a0', d = .9, px = 10.667) { this.pops.push({ t: 0, d, s: t, x, y, c, px }); }
  begin() { Snd.play('squirt', { rate: .8 }); }
  // the clean house, drawn once, with everything on it. The grime goes over it, pixel by pixel
  paint() {
    const s = this.sim, H = s.H, x = this.wx, C = hex(COLORS[s.color][1]), hi = mix(C, [255, 255, 255], .35), lo = mix(C, [60, 40, 90], .22), line = mix(C, [52, 36, 56], .42); x.clearRect(0, 0, W, H);
    for (let y = 0; y < H; y++) { const k = y % 7; x.fillStyle = css(k === 0 ? hi : k === 6 ? line : k === 5 ? lo : C); x.fillRect(0, y, W, 1); } x.fillStyle = css(lo); for (let y = 0, i = 0; y < H; y += 7, i++) for (let q = (i * 37) % 53; q < W; q += 53) x.fillRect(q, y + 1, 1, 5);
    x.fillStyle = '#fffdf4'; x.fillRect(0, 0, 4, H); x.fillRect(W - 4, 0, 4, H); x.fillStyle = '#d8d2c8'; x.fillRect(3, 0, 1, H); x.fillRect(W - 1, 0, 1, H);
    const [fx, fy, fw] = s.find; if (!spr(x, 'wash', 'wash_' + s.findK, fx, fy)) { if (s.findK === 'number') { box(x, fx, fy, 16, 10, '#e0b04a'); } else { disc(x, fx + 7, fy + 7, 6, 6, s.findK === 'sun' ? '#ffcf3f' : '#4f7fd0'); } }
    s.wins.forEach(([a, b, w, h], i) => { const sh = has('wash', 'wash_shutter') && a > 10 && a + w < W - 10; if (sh) { spr(x, 'wash', 'wash_shutter', a - 8, b); spr(x, 'wash', 'wash_shutter', a + w + 1, b, { flip: true }); } if (!spr(x, 'wash', 'wash_win', a, b)) { box(x, a, b, w, h, '#fffdf4'); x.fillStyle = '#5a6f9a'; x.fillRect(a + 3, b + 3, w - 6, h - 7); x.fillStyle = '#8fb2d8'; x.fillRect(a + 4, b + 4, 5, 7); x.fillStyle = '#fffdf4'; x.fillRect(a + 3, b + 13, w - 6, 2); } });
    const [dx, dy, dw, dh] = s.door; if (!spr(x, 'wash', 'wash_door', dx, dy)) { box(x, dx, dy, dw, dh, '#fffdf4'); box(x, dx + 3, dy + 3, dw - 6, dh - 3, '#8f5a34'); x.fillStyle = '#e0b04a'; x.fillRect(dx + dw - 7, dy + 21, 2, 2); } spr(x, 'wash', 'wash_lamp', dx + (dx > W / 2 ? -9 : dw + 2), dy + 6); this.base = x.getImageData(0, 0, W, H).data; this.lit = 1;
  }
  // ---------------------------------------------------------------- the thumb. The water lands well above it, so you can see what you're doing
  down(x, y) {
    const s = this.sim; this.idle = 0; if (s.over) return; this.lp = null;
    if (y > this.by - 2 && s.phase === 'wash') { for (const [k, q] of (this.nob || []).entries()) if (x > q[0] - 2 && x < q[0] + q[2] + 2) { Snd.play('tap'); s.nozzle(k); buzz(6); return; } const q = this.btn; if (q && x > q[0] - 2 && x < q[0] + q[2] + 2) { Snd.play('tap'); s.rinse(); this.drain(); return; } }
    this.lp = [x, y]; s.hold(x - this.x0, y - this.y0 - 17); this.drain();
  }
  move(x, y) { this.idle = 0; if (this.lp) { this.lp = [x, y]; this.sim.drag(x - this.x0, y - this.y0 - 17); } }
  up() { if (this.lp) { this.lp = null; this.sim.letGo(); this.drain(); } }
  drain() { const E = this.sim.ev; this.sim.ev = []; for (const e of E) this.hear(e); }
  hear([k, a, b]) {
    const X = this.x0, Y = this.y0, s = this.sim, r = this.r, w = this.words;
    if (k === 'on') { Snd.play('squirt', { vol: .5, rate: .8 }); buzz(8); } else if (k === 'nozzle') this.pop(a ? 'Thin' : 'Wide', this.G.AW / 2, this.by - 6, '#ffe9a0', .7, 7.111);
    else if (k === 'wet') { Snd.play('drip', { vol: .4 }); if (!this.told) { this.told = 1; this.tip = 4.5; buzz(10); } } else if (k === 'warn') { buzz([12, 24, 12]); Snd.play('sponge', { vol: .6 }); this.pop('Keep moving', X + clamp(a, 24, W - 24), Y + b - 14, '#ffb08a', .8, 7.111); }
    else if (k === 'chip') { this.bits.burst(5, X + a, Y + b, () => ({ vx: r.span(-26, 26), vy: r.span(-30, 0), w: r.int(1, 3), h: r.int(1, 2), c: r() < .7 ? COLORS[s.color][1] : '#fff', life: .8, g: 110, vr: r.span(-12, 12) })); Snd.play('suds_wash', { vol: .35 }); if (!this.bared) { this.bared = 1; this.tell(w.bare, 3.4); } }
    else if (k === 'ground') { this.puddle = Math.min(1, this.puddle + .012); if (r() < .25) Snd.play('drip', { vol: .25 }); this.bits.burst(2, X + a, this.gy - 1, () => ({ vx: r.span(-12, 12), vy: r.span(-16, -4), c: css(this.gr[2]), life: .3, g: 90 })); }
    else if (k === 'rinse') { this.idle = 0; this.said = null; this.cap = null; this.pop('NOW RINSE IT', this.G.AW / 2, Y + 40, '#b8f0ff', 1.5); Snd.play('squirt', { rate: .8 }); }
    else if (k === 'over') { this.done = 0; this.lp = null; this.cap = null; Snd.play('gurgle', { vol: .4, delay: .5 }); buzz(30); }
  }
  step(dt) {
    const s = this.sim, r = this.r, p = s.p; s.step(dt); this.drain(); this.t += dt; this.idle += dt; if (this.tip > 0 && (s.p || this.tip < 2)) this.tip -= dt; if (s.noz) this.tip = 0; if (this.done != null) { const a = this.done; this.done += dt; if (a < .45 && this.done >= .45) { this.sun = 0; const m = s.score().marks; if (m.left < .4) { this.pop("IT'S " + COLORS[s.color][0].toUpperCase(), this.G.AW / 2, this.y0 + 64, '#fff', 2.8, 14.222); Snd.play('ting_metal', { vol: .6 }); } } if (a < 1.2 && this.done >= 1.2) this.tell(s.score().marks.left < .4 ? this.words.color : null, 9); }
    if (this.sun >= 0) this.sun += dt; for (const q of this.pops) q.t += dt; this.pops = this.pops.filter(q => q.t < q.d); if (this.said && (this.said.t += dt) > this.said.d) this.said = null; if (this.cap && (this.cap.t += dt) > this.cap.d) this.cap = null; this.puddle = Math.max(0, this.puddle - dt * .02);
    const on = p && !s.over, rin = s.phase === 'rinse'; Snd.loop('hose_loop', on ? (s.noz ? .75 : .5) + (rin ? .1 : 0) : 0);
    if (on && !this.rm) { const R = rin ? s.hand.rinse : s.R(), px = this.x0 + p.x, py = this.y0 + (rin ? 2 : p.y), dirty = s.got > .5; for (let i = 0; i < 3; i++) { const a = r() * 6.3; this.bits.add({ x: px + Math.cos(a) * R * .8, y: py + Math.sin(a) * R * .8, vx: Math.cos(a) * r.span(14, 46), vy: Math.sin(a) * 26 - 8, c: dirty && r() < .45 ? css(this.gr[r.int(1, 3)]) : r() < .5 ? '#fff' : '#bfe6fa', w: r.int(1, 2), h: 1, life: r.span(.18, .4), g: 150 }); } }
    if (!this.striped && s.washed > 420) { this.striped = 1; this.tell(this.words.stripe, 3.4); }
    if (!this.found && this.share(s.find) > .9) { this.found = 1; this.note(this.words.find && this.words.find(s.findK), .1); Snd.play('ting_metal', { vol: .45 }); } if (!this.catSeen && has('wash', 'wash_cat_0') && !this.cap && s.wins.length && this.share(s.wins[s.catWin]) > .92) { this.catSeen = 1; Snd.play('meow', { vol: .3, delay: .5 }); this.note(this.words.cat, .5); }
    if ((this.look_ = (this.look_ || 0) - dt) < 0) { this.look_ = .25; this.dig = s.phase === 'wash' && s.left < .05 && s.left > 0 ? s.spotsLeft().slice(0, 14) : null; } this.bits.step(dt);
  }
  share([x, y, w, h]) { const s = this.sim; let n = 0, a = 0; for (let j = y; j < y + h && j < s.H; j += 2) for (let i = x; i < x + w; i += 2) { a++; if (s.g[j * W + i] < .12) n++; } return n / a; }
  // grime over the clean house, in hard pixels: solid, then a dither, then a few specks. Washed but not rinsed is a bit dull
  wash_() {
    const s = this.sim, d = this.img.data, B = this.base, G = this.gr, H = s.H, wet = this.t; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4, g = s.g[i], by = BAYER[(y & 3) * 4 + (x & 3)], shade = y % 7 === 6 ? -1 : 0; let R = B[o], Gg = B[o + 1], Bb = B[o + 2]; const rinsed = s.rin[x] >= y;
      if (s.bare[i]) { const w = WOOD[(y % 7 === 6 ? 2 : (x * 3 + y * 7) % 11 < 2 ? 0 : 1)]; R = w[0]; Gg = w[1]; Bb = w[2]; }
      if (!rinsed) { R = R * .8 + 34; Gg = Gg * .8 + 32; Bb = Bb * .8 + 28; } else if (!s.over && s.rin[x] - y < 9) { R = R * .35 + 160; Gg = Gg * .35 + 165; Bb = Bb * .3 + 178; }
      if (g > .04) { const hard = s.hard[i], str = s.streak[i], cov = str ? .5 + g : clamp(g * 1.7, 0, 1); if (cov > by) { let c; if (hard && !s.spotArt) c = MOSS[clamp(Math.floor(s.nz[i] * 4 + by - .6), 0, 2)]; else c = G[clamp(Math.floor(s.nz[i] * 4.4 + by * .9 - .5) + shade, 0, 3)]; const k = s.solid[i] ? .82 : .94; R = R * (1 - k) + c[0] * k; Gg = Gg * (1 - k) + c[1] * k; Bb = Bb * (1 - k) + c[2] * k; } }
      d[o] = R; d[o + 1] = Gg; d[o + 2] = Bb; d[o + 3] = 255;
    } this.wx.putImageData(this.img, 0, 0);
  }
  draw(m) {
    const G = this.G, s = this.sim, X = this.x0, Y = this.y0, H = s.H, w = Math.ceil(G.AW), c = this.lo.start(G.AW, G.AH), A = Math.ceil(G.AH); m.fillStyle = '#7fb050'; m.fillRect(0, 0, G.AW, G.AH); this.wash_();
    c.fillStyle = '#a9dcf4'; c.fillRect(0, 0, w, this.gy); c.fillStyle = '#5f9a4c'; c.fillRect(0, this.gy - 15, w, 16); tile(c, 'drive', 'drive_grass', -3, this.gy, w + 6, A - this.gy) || box(c, -1, this.gy, w + 2, A, '#7fb050'); c.drawImage(this.wall, X, Y);
    if (this.catSeen && s.wins.length && has('wash', 'wash_cat_0')) { const [a, b] = s.wins[s.catWin], px = s.p ? s.p.x - a - 12 : 0; spr(c, 'wash', 'wash_cat_' + (px < -14 ? 0 : px > 14 ? 2 : 1), X + a + 5, Y + b + 11); }
    for (const q of s.spots) { const i = (q.y + (q.h >> 1)) * W + q.x + (q.w >> 1); if (s.hard[i] && s.g[i] > .7) spr(c, 'wash', q.moss ? 'wash_moss_' + q.v : 'wash_splat_' + q.v, X + q.x, Y + q.y); if (q.wet != null && this.t - q.wet < 5 && s.stuck(q)) { const u = this.t - q.wet; c.fillStyle = '#e4f6ff'; for (const [a, b, l] of [[.3, .3, 2], [.6, .22, 1], [.72, .5, 1]]) c.fillRect(X + q.x + Math.round(q.w * a), Y + q.y + Math.round(q.h * b), l, 1); c.fillStyle = '#bfe6fa'; for (const [i, a] of [.35, .7].entries()) { const v = this.rm ? 2 : Math.floor((u * 7 + i * 4) % 9); if (this.rm || u < 3.6) c.fillRect(X + q.x + Math.round(q.w * a), Y + q.y + q.h - 1 + v, 1, 2); } } }
    c.fillStyle = INK; c.fillRect(X - 1, Y, 1, H + 8); c.fillRect(X + W, Y, 1, H + 8); tile(c, 'wash', 'wash_base', X, Y + H, W, 8) || box(c, X - 1, Y + H, W + 2, 8, '#b06a4e'); tile(c, 'wash', 'wash_roof', X - 5, Y - 12, W + 10, 12) || (box(c, X - 5, Y - 12, W + 10, 9, '#8a4b58'), box(c, X - 5, Y - 4, W + 10, 4, '#fffdf4')); c.fillStyle = 'rgba(35,24,52,.3)'; c.fillRect(X, Y, W, 2);
    const [dx, , dw] = s.door; spr(c, 'wash', 'wash_step', X + dx + (dw >> 1) - 17, this.gy - 5) || (box(c, X + dx - 4, this.gy - 5, dw + 8, 6, '#d6d0c4'), box(c, X + dx - 7, this.gy, dw + 14, 5, '#c4bdb0')); for (const [b, q] of [[0, s.flip ? 6 : 86], [1, s.flip ? 40 : 58]]) if (Math.abs(q + 13 - dx - 11) > 26) spr(c, 'wash', 'wash_bush_' + b, X + q, this.gy - 9);
    if (this.puddle > .02) { const z = X + W / 2, l = Math.round(20 + this.puddle * 34); disc(c, z, this.gy + 9, l, 3, css(mix(this.gr[2], [127, 176, 80], .45))); disc(c, z, this.gy + 9, l - 3, 2, css(this.gr[2])); }
    for (const d of s.drops) { c.fillStyle = css(this.gr[1]); c.fillRect(X + d.x, Y + Math.round(d.y) - 3, 1, 4); c.fillStyle = '#d9ecf4'; c.fillRect(X + d.x, Y + Math.round(d.y) + 1, 1, 1); }
    if (s.phase === 'rinse') { c.fillStyle = '#fff'; for (let x = 0; x < W; x++) { const y = s.rin[x]; if (y >= 0 && y < H) { c.fillRect(X + x, Y + Math.round(y) - 2, 1, 3); if ((x + Math.floor(this.t * 20)) % 3 === 0) c.fillRect(X + x, Y + Math.max(0, Math.round(y) - 9), 1, 4); } } }
    if (this.dig && (this.rm || this.t % .7 < .45)) for (const q of this.dig) { const x = X + Math.round(q.x), y = Y + Math.round(q.y); c.fillStyle = '#fff3a0'; c.fillRect(x - 6, y - 5, 3, 1); c.fillRect(x - 6, y - 5, 1, 3); c.fillRect(x + 4, y - 5, 3, 1); c.fillRect(x + 6, y - 5, 1, 3); c.fillRect(x - 6, y + 5, 3, 1); c.fillRect(x - 6, y + 3, 1, 3); c.fillRect(x + 4, y + 5, 3, 1); c.fillRect(x + 6, y + 3, 1, 3); }
    if (this.sun >= 0 && this.sun < 1.4 && !this.rm) { const z = this.sun / 1.4 * (W + H * .5 + 30) - 20; c.fillStyle = 'rgba(255,255,255,.55)'; for (let y = 0; y < H; y++) { const x = Math.round(z - y * .5), a = Math.max(0, x), b = Math.min(W, x + 9); if (b > a) c.fillRect(X + a, Y + y, b - a, 1); const e = Math.max(0, x + 13), f = Math.min(W, x + 15); if (f > e) c.fillRect(X + e, Y + y, f - e, 1); } }
    if (this.look) { const x = this.ox(), y = this.gy + 17; c.fillStyle = 'rgba(35,24,52,.25)'; c.fillRect(x - 6, y - 1, 12, 2); person(c, this.look, this.said ? 'talk' : 'idle', this.t, x, y); if (this.words.bear) spr(c, 'pets', 'bear_sleep_' + Math.floor(this.t * .8) % 2, x + (this.F.left ? 8 : -34), y - 20); }
    this.wand(c); this.bits.draw(c); this.lo.onto(m); this.letters(m);
  }
  ox() { return this.F.left ? Math.round(this.G.AW) - 14 : 14; }
  // the water, from the hose to the wall. Hard streaks that flicker, never a smooth cone
  wand(c) {
    const s = this.sim, p = s.p; if (!p || s.over || !this.lp) return; const rin = s.phase === 'rinse', X = this.x0, Y = this.y0, R = rin ? s.hand.rinse : s.R(), tx = X + p.x, ty = Y + (rin ? 2 : p.y), lean = this.F.left ? -1 : 1, nx = Math.round(tx + lean * 5), ny = Math.round(rin ? Math.max(ty + 26, this.lp[1] - 16) : ty + R + 13), k = Math.floor(this.t * 24);
    for (let i = 0; i < 9; i++) { const u = (i + .5) / 9 * 2 - 1, ex = tx + u * R * .92, ey = ty + (rin ? 0 : Math.sqrt(1 - u * u) * R * .55), n = Math.max(4, Math.round(Math.hypot(ex - nx, ey - ny))); c.fillStyle = i % 3 === 1 ? '#fff' : '#bfe6fa'; for (let j = 0; j < n; j++) { if ((j + k * 2 + i * 5) % 5 > 2 && !this.rm) continue; const v = j / n; c.fillRect(Math.round(nx + (ex - nx) * v), Math.round(ny + (ey - ny) * v), 1, 1); } }
    if (!rin) { c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + k * .7; c.fillRect(Math.round(tx + Math.cos(a) * R * .95), Math.round(ty + Math.sin(a) * R * .95), i % 2 + 1, 1); } }
    poly(c, [[nx - 2, ny + 12], [nx + 3, ny + 12], [nx + 3 + lean * 7, ny + 60], [nx - 2 + lean * 7, ny + 60]], s.kit ? '#3b4280' : '#3f8a4a'); spr(c, 'wash', 'wash_head_' + s.kit, nx - 7, ny) || (box(c, nx - 3, ny, 7, 13, '#f0b35a'), box(c, nx - 2, ny - 3, 5, 5, '#8d909a'));
  }
  letters(m) {
    const s = this.sim, G = this.G, px = 7.111, L = this.F.left, by = this.by; this.btn = null; this.nob = null; if (this.said) { const q = this.said, x = this.ox(), z = this.rm ? 1 : ease.back(clamp(q.t / .2, .05, 1)); bubble(m, q.line, x, this.gy - 12, 118, { tx: x, ty: this.gy - 7, px, z }); }
    for (const p of this.pops) { const k = p.t / p.d, z = this.rm ? 1 : k < .18 ? ease.back(k / .18) : 1; m.save(); m.translate(p.x, p.y - (this.rm ? 0 : ease.out(k) * 7)); m.scale(z, z); m.globalAlpha = clamp((1 - k) * 4, 0, 1); text(m, p.s, 0, 0, { px: p.px, align: 'center', color: p.c, edge: INK }); m.restore(); }
    if (s.phase === 'wash') {
      const xs = L ? [G.AW - 66, G.AW - 34] : [6, 38]; this.nob = xs.map((x, k) => { const on = s.noz === k, me = k && !on && (this.tip > 0 || s.left < .06 && s.spots.some(q => s.stuck(q))); if (me) { const z = this.rm || this.t % .7 < .4 ? 2 : 1; m.fillStyle = '#fff3a0'; m.fillRect(x - z, by + 1 - z, 29 + z * 2, 19 + z * 2); } box(m, x, by + 1 + (on ? 1 : 0), 29, 19, on ? '#f5c542' : '#fdf3d8'); if (!spr(m, 'wash', k ? 'wash_thin' : 'wash_wide', x + 5.5, by + 3.5 + (on ? 1 : 0))) text(m, k ? 'Thin' : 'Wide', x + 14.5, by + 13 + (on ? 1 : 0), { px, align: 'center' }); return [x, by, 29, 20]; });
      const ok = s.clear; if (s.left < .3) { const bx = L ? 5 : G.AW - 57, y = by + 1 - (ok && !this.rm ? Math.max(0, Math.sin(this.t * 5)) : 0); box(m, bx, y, 52, 19, ok ? '#4fb35a' : '#fdf3d8'); text(m, 'Rinse it', bx + 26, y + 12, { px, align: 'center', color: ok ? '#fff' : INK, edge: ok ? '#1f5a2c' : null }); this.btn = [bx, y, 52, 19]; }
    }
    if (this.cap && this.cap.t > 0) { const q = this.cap, k = this.rm ? 1 : ease.out(clamp(q.t / .2, 0, 1)), R = wrap(m, q.s, 116, px), h = R.length * 7 + 7, y = Math.floor(G.top) + 19 - (1 - k) * 12; m.save(); m.globalAlpha = Math.min(k, clamp((q.d - q.t) * 4, 0, 1)); box(m, 4, y, G.AW - 8, h, '#fdf3d8'); R.forEach((l, i) => text(m, l, G.AW / 2, y + 9 + i * 7, { px, align: 'center' })); m.restore(); }
    else if (!s.over) { const t = this.hint(); if (t) { m.font = px + 'px "KP", monospace'; const w = m.measureText(t).width + 10, y = by - 13; m.fillStyle = 'rgba(34,40,90,.95)'; m.fillRect((G.AW - w) / 2, y, w, 11); text(m, t, G.AW / 2, y + 8, { px, align: 'center', color: '#fff' }); } }
    hud(m, this.F, 'Power Wash', s.over ? 3 : s.phase === 'rinse' ? 2 : s.left < .05 ? 1 : 0, 3);
  }
  // ---------------------------------------------------------------- what the ghost hand does next. Looking for what's still dirty takes a moment, so only a few times a second
  show() { const s = this.sim; if (s.over || this.lp) { this.shT = null; return null; } if (this.shT != null && this.t - this.shT < .3 && this.shP === s.phase + s.noz) return this.sh; this.shT = this.t; this.shP = s.phase + s.noz; return this.sh = this.look2(); }
  look2() {
    const s = this.sim, X = this.x0, Y = this.y0 + 17, H = s.H, L = this.F.left, nob = k => [(L ? [this.G.AW - 66, this.G.AW - 34] : [6, 38])[k] + 14, this.by + 11], R = s.R();
    if (s.phase === 'rinse') { let a = 0; while (a < W && s.rin[a] >= 0) a++; if (a >= W) return null; let b = W - 1; while (b > a && s.rin[b] >= 0) b--; return { step: 'across', path: [[X + Math.max(1, a - 3), Y + 14], [X + Math.min(W, b + 5), Y + 14]] }; }
    const g = 13; for (let y = 0, k = 0; y < H; y += g, k++) { let n = 0, x0 = W, x1 = 0; for (let j = y; j < Math.min(H, y + g); j += 2) for (let x = 0; x < W; x += 2) { const i = j * W + x; if (s.g[i] > .3 && !s.hard[i] && !s.streak[i]) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } } if (n < 14) continue; if (s.noz) return { step: 'nozzle', tap: true, path: [nob(0)] }; const a = [X + Math.max(1, x0 - 1), Y + Math.min(H - 1, y + 7)], b = [X + Math.min(W - 2, x1 + 2), a[1]]; return { step: 'wash', sp: 70, path: k % 2 ? [b, a] : [a, b] }; }
    const q = s.spots.find(q => s.stuck(q)); if (q) { if (!s.noz) return { step: 'nozzle', tap: true, path: [nob(1)] }; const a = q.x + 1, b = q.x + q.w - 1; return { step: 'stuck', sp: 30, path: [[a, q.y + 2], [b, q.y + 2], [b, q.y + q.h / 2], [a, q.y + q.h / 2], [a, q.y + q.h - 1], [b, q.y + q.h - 1]].map(p => [X + p[0], Y + p[1]]) }; }
    const c = s.spotsLeft().sort((a, b) => a.y - b.y)[0]; if (c) return s.noz ? { step: 'nozzle', tap: true, path: [nob(0)] } : { step: 'wash', sp: 45, path: [[X + c.x - R * .6, Y + c.y - 2], [X + c.x + R * .6, Y + c.y - 1], [X + c.x - R * .5, Y + c.y + 3]] };
    return { step: 'rinse', tap: true, path: [[(L ? 5 : this.G.AW - 57) + 26, this.by + 10]] };
  }
  trace(c, q) { if (q.tap || q.step === 'across') return; const [x, y] = this.F.ghost.point(this.rm ? 0 : this.F.ghost.k()), R = this.sim.R(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; c.fillStyle = i % 2 ? '#fff' : '#4f9fe0'; c.fillRect(Math.round(x + Math.cos(a) * R) - 1, Math.round(y - 17 + Math.sin(a) * R) - 1, 2, 2); } }      // where the water lands
  hint() {
    const s = this.sim; if (this.tip > 0 && s.phase === 'wash') return 'That only gets it wet. Try the thin water.'; if (s.phase === 'rinse') return s.rin.some(v => v < 0) && !s.p ? 'Slide all the way across the top.' : ''; if (s.t < 7 && !s.p) return 'Hold and slide. Start at the top.'; if (s.p || this.idle < 1.6) return '';
    if (s.clear) return "That's clean. Rinse it."; if (s.left < .06) return s.spots.some(q => s.stuck(q)) ? s.noz ? 'Get the stuck bits.' : 'Try the thin water on the stuck bits.' : 'A few spots left.'; return this.idle > 5 ? 'Work your way down.' : '';
  }
}
export const nameOf = c => COLORS[c][0].toLowerCase();
// the picture on the front screen, 126x54: one clean stripe through the weather
export function cover(x) { const g = GRIME.brown.map(hex), C = hex('#f4a3b7'); for (let j = 0; j < 54; j++) for (let i = 0; i < 126; i++) { const b = BAYER[(j & 3) * 4 + (i & 3)], e = 78 + (j > 26 ? -14 : 0), clean = j > 9 && j < 28 && i < 92 + (j * 7) % 5 || j >= 28 && j < 44 && i < 40 + (j * 5) % 4, l = j % 7; x.fillStyle = clean ? css(l === 6 ? mix(C, [52, 36, 56], .4) : l === 0 ? mix(C, [255, 255, 255], .4) : C) : css(g[clamp(Math.floor(((Math.sin(i * .21 + j * .13) + Math.sin(j * .31 - i * .07)) * .9 + 1.6 + b)) - (l === 6 ? 1 : 0), 0, 3)]); x.fillRect(i, j, 1, 1); } for (let i = 0; i < 60; i++) { x.fillStyle = i % 3 ? '#bfe6fa' : '#fff'; const u = (i % 12) / 11 * 2 - 1, v = Math.floor(i / 12) / 5; x.fillRect(Math.round(44 + u * 8 * (1 - v)), Math.round(37 + v * 12), 1, 2); } box(x, 41, 47, 6, 9, '#f0b35a'); }
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
