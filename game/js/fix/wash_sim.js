// Power Wash with no pictures: grime on a wall, a spot of water, dirty water that runs, paint that comes off if you linger, and the rinse.
import { clamp, dice, sheet, Snd } from './frame.js';
export const SFX = ['squirt', 'squirt2', 'drip', 'drip2', 'drip3', 'gurgle', 'hose_loop', 'sponge_1', 'sponge_2', 'suds_wash_1', 'suds_wash_2', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export async function load() { Snd.load(SFX); await Promise.all([sheet('wash', 'assets/fix/wash'), sheet('drive', 'assets/fix/drive'), sheet('pets', 'assets/sprites/pets')]); }
export const W = 118;
export const COLORS = { pink: ['Pink', '#f4a3b7'], yellow: ['Yellow', '#f8d566'], mint: ['Mint', '#a3e0bf'], sky: ['Sky blue', '#8cc7ef'], lavender: ['Lavender', '#c2aeea'], peach: ['Peach', '#fab98c'], sea: ['Sea green', '#6cc4ad'], cream: ['Cream', '#f8edc9'] };
// what changes in your hand. R the spot's size, pow how fast it lifts grime, lim how long one place can take it, k how quickly the spot follows you
export const HANDS = [{ R: [9.2, 4], pow: [16, 26], lim: [1.4, .9], k: 11, sway: 1.3, rinse: 7 }, { R: [9.5, 4.2], pow: [13, 30], lim: [1.4, .95], k: 15, sway: 0, rinse: 9 }, { R: [11, 4.8], pow: [16, 36], lim: [1.9, .53], old: [.6, 1.8], k: 22, sway: 0, rinse: 13 }];
const SPECK = 22, THREAD = 12;      // a leftover smaller than this (in pixels of wall) is nothing: the rinse takes it. THREAD is for dirty runs, which are only a pixel wide
// fronts of houses: door [x], windows [x, y from the top as a share of the wall]
const FRONTS = [{ id: 'middle', door: 48, win: [[14, .1], [80, .1], [12, .58], [82, .58]], find: [51, .16] }, { id: 'side', door: 88, win: [[12, .12], [47, .12], [82, .12], [28, .6]], find: [63, .66] }, { id: 'left', door: 10, win: [[18, .1], [76, .1], [48, .56], [84, .56]], find: [50, .16] }];
export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), G = o.G; this.kit = o.kit; this.who = o.who; this.hand = HANDS[o.kit]; this.H = o.H || clamp(Math.floor(G.bottom - G.top) - 90, 118, 164); const H = this.H, N = this.N = W * H;
    const names = Object.keys(COLORS).filter(c => c !== 'cream'), pick = r.pick(names); this.color = COLORS[o.color] ? o.color : pick; const f = this.front = o.front != null ? FRONTS[o.front] : r.pick(FRONTS); this.flip = r() < .5; const mx = (x, w) => this.flip ? W - x - w : x;
    this.door = [mx(f.door, 22), H - 40, 22, 40]; this.wins = f.win.map(([x, y]) => [mx(x, 24), Math.round(H * y), 24, 28]).filter(w => w[1] + 28 < H - 6); this.findK = r.pick(['number', 'sun', 'bird']); this.find = [mx(f.find[0], 16), Math.round(H * f.find[1]), 16, 15]; this.catWin = r.int(0, this.wins.length - 1);
    this.solid = new Uint8Array(N); for (const [x, y, w, h] of this.wins.concat([this.door])) for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < W && j < H) this.solid[j * W + i] = 1;
    this.g = new Float32Array(N); this.e = new Float32Array(N); this.et = new Float32Array(N); this.bare = new Uint8Array(N); this.hard = new Uint8Array(N); this.streak = new Uint8Array(N); this.nz = new Float32Array(N); this.rin = new Float32Array(W).fill(-1); this.run = new Float32Array(W);
    const n = []; for (let i = 0; i < 300; i++) n.push(r()); const bl = (x, y, k, q) => { const a = x / k, b = y / k, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, g = (p, z) => n[(p * 7 + z * 29 + q) % 300]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; this.nz[i] = bl(x, y, 11, 0) * .6 + bl(x, y, 4, 60) * .25 + r() * .15; this.g[i] = .68 + this.nz[i] * .42; }
    this.spots = []; for (let k = 0, want = 3 + Math.min(2, (o.level || 1) - 1), g = 0; k < want && g++ < 200;) { const moss = r() < .65, w = moss ? r.int(10, 13) : 6, h = moss ? r.int(7, 10) : 9, x = r.int(2, W - w - 2), y = r.int(6, H - h - 4); if (this.wins.concat([this.door, this.find]).some(q => x < q[0] + q[2] + 1 && x + w > q[0] - 1 && y < q[1] + q[3] + 1 && y + h > q[1] - 1) || this.spots.some(q => Math.abs(q.x - x) < 22 && Math.abs(q.y - y) < 22)) continue; this.spots.push({ x, y, w, h, moss, v: r.int(0, moss ? 2 : 1) }); k++; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = (i + .5 - w / 2) / (w / 2), b = (j + .5 - h / 2) / (h / 2); if (a * a + b * b < 1.02) { const q = (y + j) * W + x + i; this.hard[q] = 1; this.g[q] = 1.2; } } }
    // the good hose's thin water is strong enough to take old paint with it, and the paint under some of the moss is older than the rest
    this.wk = new Float32Array(N).fill(1); if (this.hand.old) { const d = dice(o.seed ^ 0x3c6ef), [a, b] = this.hand.old; for (const q of this.spots) { q.old = d.span(a, b); for (let y = Math.max(0, q.y - 8); y < Math.min(H, q.y + q.h + 8); y++) for (let x = Math.max(0, q.x - 8); x < Math.min(W, q.x + q.w + 8); x++) this.wk[y * W + x] = q.old; } }
    this.drops = []; this.ev = []; this.phase = 'wash'; this.t = 0; this.over = false; this.noz = 0; this.p = null; this.washed = 0; this.speck = new Uint8Array(N); this.clear = false; this.left = 1; this.scan = 0; this.foul = 0;
  }
  say(...e) { this.ev.push(e); }
  stuck(q) { let n = 0; for (let j = q.y; j < q.y + q.h; j++) for (let i = q.x; i < q.x + q.w; i++) if (this.hard[j * W + i]) n++; return n >= SPECK; }
  R() { return this.hand.R[this.noz]; }
  nozzle(k) { if (this.phase === 'wash' && k !== this.noz) { this.noz = k; this.say('nozzle', k); } }
  hold(x, y) { if (this.over) return; if (this.phase === 'rinse') { this.p = { x: clamp(x, 0, W - 1), y: 0, tx: clamp(x, 0, W - 1), ty: 0 }; this.say('on'); return; } [x, y] = this.near(x, y); this.p = { x, y, tx: x, ty: y }; this.say('on'); }
  near(x, y) { return [clamp(x, -5, W + 5), clamp(y, 1, this.H + 1)]; }      // the thumb can go past the edge of the wall, the water stays on it
  drag(x, y) { if (this.p) [this.p.tx, this.p.ty] = this.near(x, y); }
  letGo() { if (this.p) { this.p = null; this.say('off'); } }
  rinse() { if (this.phase !== 'wash') return; this.letGo(); this.clumps(i => this.g[i] > .12, 1, c => { if (c.n < (c.streak ? THREAD : SPECK)) for (const i of c.px) this.speck[i] = 1; }); this.phase = 'rinse'; this.drops = []; this.say('rinse'); }
  // one touch of water: lifts grime, then starts on the paint
  dab(cx, cy, dt) {
    const R = this.R(), thin = this.noz, pow = this.hand.pow[thin], lim = this.hand.lim[thin], g = this.g, x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(this.H - 1, Math.ceil(cy + R)); let got = 0;      // up against the edge of the wall the water spreads into the corner
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const ex = x + .5 - cx, edge = cx < R && ex < 0 || cx > W - R && ex > 0, d = Math.hypot(edge ? ex * .35 : ex, y + .5 - cy) / R; if (d >= 1) continue; const i = y * W + x, f = d < .82 ? 1 : (1 - d) / .18;
      if (g[i] > 0) { if (this.hard[i] && !thin) continue; const h = this.hard[i] ? .45 : 1, a = Math.min(g[i], pow * f * h * dt); g[i] -= a; got += a; if (!this.streak[i]) this.run[x] += a; if (g[i] < .05) { g[i] = 0; this.hard[i] = 0; this.streak[i] = 0; } this.et[i] = this.t; }
      else if (!this.solid[i] && !this.bare[i]) { const e = this.e[i] * Math.exp((this.et[i] - this.t) * .35) + dt * f / (thin ? lim * this.wk[i] : lim); this.et[i] = this.t; this.e[i] = e; const k = .8 + this.nz[i] * .4; if (e > k * .6) this.warm = Math.max(this.warm || 0, 1); if (e > k) { this.bare[i] = 1; this.foul++; if (this.foul % 5 === 1) this.say('chip', x, y); } }
    }
    if (!thin) for (const q of this.spots) if (cx > q.x - R * .4 && cx < q.x + q.w + R * .4 && cy > q.y - R * .4 && cy < q.y + q.h + R * .4 && this.stuck(q)) { q.wet = this.t; q.soak = (q.soak || 0) + dt; if (q.soak > .16 && !q.told) { q.told = 1; this.say('wet', q); } }
    this.washed += got; return got;
  }
  step(dt) {
    if (this.over) return; this.t += dt; const p = this.p, H = this.H; this.warm = 0; this.got = 0;
    if (p && this.phase === 'wash') { const k = 1 - Math.exp(-this.hand.k * dt), sw = this.hand.sway, ox = p.x, oy = p.y; p.x += (p.tx + Math.sin(this.t * 5.1) * sw - p.x) * k; p.y += (p.ty + Math.cos(this.t * 3.7) * sw - p.y) * k; const L = Math.hypot(p.x - ox, p.y - oy), n = Math.max(1, Math.ceil(L / 1.5)); p.v = L / dt; for (let i = 1; i <= n; i++) this.got += this.dab(ox + (p.x - ox) * i / n, oy + (p.y - oy) * i / n, dt / n); if (this.warm && !this.was) this.say('warn', p.x, p.y); this.was = this.warm; this.runs(p); }
    if (p && this.phase === 'rinse') { const k = 1 - Math.exp(-18 * dt), ox = p.x; p.x += (p.tx - p.x) * k; p.v = Math.abs(p.x - ox) / dt; const R = this.hand.rinse, a = Math.min(ox, p.x) - R, b = Math.max(ox, p.x) + R; for (let x = Math.max(0, Math.ceil(a)); x <= b && x < W; x++) if (this.rin[x] < 0) this.rin[x] = 0; }
    for (const d of this.drops) { const y0 = Math.floor(d.y); d.y += d.v * dt; if (this.r() < dt * .8) d.x = clamp(d.x + (this.r() < .5 ? -1 : 1), 0, W - 1); for (let y = y0; y < Math.min(H, Math.floor(d.y)); y++) { const i = y * W + d.x; if (this.g[i] < .06 && !this.bare[i]) { if (d.load > .12) { const v = Math.min(.42, d.load * .5); if (v > this.g[i]) { this.g[i] = v; this.streak[i] = 1; } } d.load -= .017; } else if (this.streak[i]) d.load -= .004; if (d.load <= 0) d.y = 1e6; } if (d.y >= H && d.y < 1e6) { this.say('ground', d.x); d.y = 1e6; } } this.drops = this.drops.filter(d => d.y < H);
    if (this.phase === 'rinse') { let done = 0, all = 0; for (let x = 0; x < W; x++) if (this.rin[x] >= 0) { all++; if (this.rin[x] < H) { const y0 = Math.floor(this.rin[x]); this.rin[x] += (190 + this.nz[x] * 70) * dt; for (let y = y0; y < Math.min(H, this.rin[x]); y++) { const i = y * W + x; if (this.speck[i] || this.g[i] < .35) { this.g[i] = 0; this.hard[i] = 0; this.streak[i] = 0; } } } else done++; } if (all > W * .93) for (let x = 0; x < W; x++) if (this.rin[x] < 0) this.rin[x] = 0; if (done === W) { this.over = true; this.left = this.dirt(); this.say('over'); } }
    if ((this.scan -= dt) < 0) { this.scan = .2; this.left = this.dirt(); this.clear = this.left < .06 && !this.spotsLeft().length; }
  }
  runs(p) { const b = Math.min(this.H - 1, Math.round(p.y + this.R())); for (let x = Math.max(0, Math.round(p.x - this.R())); x <= Math.min(W - 1, p.x + this.R()); x++) if (this.run[x] > 11 && this.r() < .3) { let q = 0; for (let i = Math.max(0, x - 4); i <= Math.min(W - 1, x + 4); i++) { q += this.run[i]; this.run[i] = 0; } this.drops.push({ x, y: b, v: this.r.span(45, 80), load: clamp(q / 60, .45, 1) }); if (this.drops.length > 60) this.drops.shift(); } }
  dirt() { let n = 0; for (let i = 0; i < this.N; i++) if (this.g[i] > .12) n++; return n / this.N; }
  clumps(f, min, each) { const seen = new Uint8Array(this.N), out = []; for (let i = 0; i < this.N; i++) { if (seen[i] || !f(i)) continue; const q = [i]; seen[i] = 1; let n = 0, sx = 0, sy = 0, st = 0; const px = each ? [] : null; while (q.length) { const j = q.pop(); if (px) px.push(j); const x = j % W, y = (j / W) | 0; n++; sx += x; sy += y; st += this.streak[j]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const X = x + a, Y = y + b, k = Y * W + X; if (X >= 0 && X < W && Y >= 0 && Y < this.H && !seen[k] && f(k)) { seen[k] = 1; q.push(k); } } } if (each) each({ n, px, streak: st > n / 2 }); else if (n >= min) out.push({ n, x: sx / n, y: sy / n, streak: st > n / 2 }); } return out; }
  spotsLeft() { return this.clumps(i => this.g[i] > .12, THREAD).filter(c => c.streak || c.n >= SPECK); }      // what's worth going back for
  score() {
    const L = this.dirt(), C = this.spotsLeft(), st = C.filter(c => c.streak).length, ms = C.length - st, moss = this.spots.filter(q => this.stuck(q)).length; let bn = 0; for (let i = 0; i < this.N; i++) bn += this.bare[i]; const bc = this.clumps(i => this.bare[i] === 1, 5).length;
    const q = 100 - Math.min(62, L * 260 + ms * .8 + moss * 6) - Math.min(22, st * 1.7) - Math.min(45, bn / this.N * 900 + Math.min(bc, 4) + Math.max(0, bc - 4) * 2.5);
    return { mistakes: ms + st + bc, q: clamp(Math.round(q), 0, 100), color: this.color, marks: { left: L, missed: ms, stuck: moss, streaks: st, bare: bc }, rows: [['Clean', moss && L < .03 ? 'All but the stuck bits' : L < .003 && !ms ? 'All of it' : L < .03 ? 'Nearly all of it' : L < .12 ? 'Most of it' : L < .4 ? 'Some of it' : 'A stripe or two'], ['Streaks', st ? String(st) : 'None'], ['Paint that came off', bn < 3 ? 'None' : bn < 60 ? 'A little' : bn < 260 ? 'Some' : 'Plenty'], ['Real color', COLORS[this.color][0]]] };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
