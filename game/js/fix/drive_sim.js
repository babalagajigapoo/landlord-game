// Guard the Driveway, the game itself with no pictures: the pour, the board, who comes by, the prints, the score.
import { clamp, dice, sheet, Snd } from './frame.js';
export const SFX = ['mixer', 'cone', 'concrete_1', 'concrete_2', 'concrete_3', 'concrete_4'];
export const load = async () => { await Promise.all([sheet('drive', 'assets/fix/drive'), sheet('pets', 'assets/sprites/pets')]); Snd.load(SFX); };
export const W = 72, C = 2, NX = W / C, DEEP = 4;      // the slab is 72 wide, worked out in little squares of 2. Heights are measured from the top of the wooden edge: DEEP under it is bare dirt
export const lenFor = G => G ? Math.floor(clamp(G.bottom - G.top - 111, 110, 150) / 2) * 2 : 130;
// what each kit changes: how wide the board is, how much it leaks past its ends, how clean one pass leaves it, cones, whether there's a sign, how soon you can wave again, how far a cone is seen, how well it mends a print
export const HAND = [
  { bw: 40, leak: .1, cut: .9, cones: 1, sign: 0, arm: .85, see: 13, fix: .62 },
  { bw: 44, leak: .04, cut: .9, cones: 3, sign: 0, arm: .8, see: 14, fix: .76 },
  { bw: 62, leak: 0, cut: .96, cones: 5, sign: 1, arm: .7, see: 15, fix: .9 },
];
export const LOADS = 3, GRASS = 29, THICK = 2, RUB = .45;      // THICK: lines of squares under the board on each side of its middle. RUB: how much of a bump one little step sideways takes. GRASS: how wide the grass is on each side

const RX = [1, 0, 1, -1], RY = [0, 1, 1, 1], RS = [.55, .55, .78, .78];
// x, y are measured from the slab's top left corner. The garage is above it, the street below. People come in from x = -GRASS or W + GRASS
export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), lv = this.level = o.level == null ? 1 : o.level; this.kit = o.kit; this.hand = HAND[o.kit]; this.who = o.who || null; this.D = o.D || lenFor(o.G); this.NY = this.D / C; this.h = new Float32Array(NX * this.NY).fill(-DEEP);
    this.t = 0; this.ev = []; this.over = false; this.phase = 'pour'; this.vol = NX * this.NY * DEEP * 1.1 / LOADS; this.loads = LOADS; this.left = this.vol; this.swap = 0; this.pour = null; this.b = null; this.gentle = false; this.came = 0; this.ld = new Float32Array(NX); this.ls = new Float32Array(this.NY); this.dry = 0; this.arm = 0; this.prints = []; this.P = []; this.n = 0;
    this.sky = lv ? r.pick(['sun', 'cloud', 'cloud', 'sun']) : 'sun'; this.long = this.sky === 'sun' ? 25 : 29;      // it dries quicker in the sun
    this.cones = []; for (let i = 0; i < this.hand.cones; i++) this.cones.push({ k: 'cone', on: false, x: 0, y: 0 }); if (this.hand.sign) this.cones.push({ k: 'sign', on: false, x: 0, y: 0 }); this.taken = null;
    // who comes by, and when (as a share of the drying). Everybody is a grown-up. The cat always comes while there's still time to smooth it over
    const T = [], n = (lv === 0 ? 5 : lv === 1 ? 7 : 9) + (o.kit === 2 ? 3 : 0); for (let i = 0; i < n; i++) T.push({ at: .05 + .76 * (i + r.span(.1, .7)) / n, k: 'walk' }); if (o.kit === 2) for (const i of r.mix([1, 2, 3, 4, 5, 6, 7]).slice(0, 6)) for (const z of [.01, .02]) T.push({ at: T[i].at + z, k: 'walk', two: 1 }); const W1 = T.filter(q => !q.two); for (const q of r.mix(W1.slice()).slice(0, lv ? 2 : 1)) q.phone = 1; T.push({ at: r.span(.2, .5), k: 'cat' }); if (lv || r() < .5) T.push({ at: r.span(.1, .35), k: 'look' }); this.plan = T.sort((a, b) => a.at - b.at); this.side = r() < .5 ? -1 : 1;
  }
  say(...e) { this.ev.push(e); }
  H(i, j) { return this.h[j * NX + i]; }
  // --- the barrow: hold to tip it, and move while it pours
  tip(x, y) { if (this.phase !== 'pour' || this.swap > 0) return false; if (!this.pour) this.say('tip'); this.pour = [clamp(x, 0, W), clamp(y, 0, this.D)]; return true; }
  untip() { if (this.pour) { this.pour = null; this.say('untip'); if (this.left < this.vol * .06) this.emptied(); } }      // the last dribble isn't worth going back for
  emptied() { this.pour = null; this.loads--; this.left = this.vol; this.say('empty', this.loads); if (this.loads) this.swap = .55; else { this.phase = 'flat'; this.say('flat'); } }
  // too steep and it runs, to all eight sides so the heaps come out round
  slump(k) { const h = this.h, NY = this.NY; for (let e = 0; e < 4; e++) { const p = RX[e], q = RY[e], S = RS[e], o = q * NX + p; for (let j = 0; j < NY - q; j++) for (let i = p < 0 ? 1 : 0; i < (p > 0 ? NX - 1 : NX); i++) { const a = j * NX + i, d = h[a] - h[a + o]; if (d > S) { const m = (d - S) * k; h[a] -= m; h[a + o] += m; } else if (d < -S) { const m = (d + S) * k; h[a] -= m; h[a + o] += m; } } } }
  // --- the board. It pushes a roll of concrete along in front of it, fills the low spots from that, and drops what's left when you lift it
  hold(x, y) { if (this.phase !== 'flat' && this.phase !== 'dry') return false; this.b = { x: clamp(x, 0, W), y, tx: x, ty: y, row: null, col: null, dir: 0, dx: 0, side: false, go: 0 }; this.ld.fill(0); this.ls.fill(0); this.say('hold'); return true; }
  drag(x, y) { if (this.b) { this.b.tx = clamp(x, 0, W); this.b.ty = clamp(y, -9, this.D + 9); } }
  roll() { let s = 0; for (let i = 0; i < NX; i++) s += this.ld[i]; for (let j = 0; j < this.NY; j++) s += this.ls[j]; return s; }
  letGo() { const b = this.b; if (!b) return; this.b = null; this.settle(b); const j = Math.floor(b.y / C) + (b.dir || 1), d = b.dir || 1, J = j < 0 || j >= this.NY ? clamp(j, 0, this.NY - 1) : j, e = j < 0 || j >= this.NY || J + d * 8 < 0 || J + d * 8 >= this.NY ? -d : d; for (let q = 0; q < 8; q++) for (let i = 0; i < NX; i++) this.h[clamp(J + q * e, 0, this.NY - 1) * NX + i] += this.ld[i] / 8; this.ld.fill(0); this.say('lift'); }
  // --- sideways. The board is as deep as a few lines of squares. Everything under it gets rubbed: it takes from the high spots, fills the low ones, and pushes the rest along in front of its end
  band(b) { const j = Math.floor(b.y / C); return [clamp(j - THICK, 0, this.NY), clamp(j + THICK + 1, 0, this.NY)]; }
  across(dir) {
    const b = this.b, H = this.hand, h = this.h, S = this.ls, NY = this.NY, i0 = clamp(Math.round((b.x - H.bw / 2) / C), 0, NX), i1 = clamp(Math.round((b.x + H.bw / 2) / C), 0, NX), [j0, j1] = this.band(b); b.dx = dir;
    if (this.phase === 'dry') { const wet = 1 - this.dry * this.dry, f = 1 - Math.pow(1 - H.fix * wet, 1 / 9); for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) h[j * NX + i] *= 1 - f; b.go += .5; return; }      // a rub as wide as a shoe is worth as much as one that way up
    if (!b.side) { b.side = true; let s = 0; for (let i = 0; i < NX; i++) { s += this.ld[i]; this.ld[i] = 0; } if (j1 > j0) for (let j = j0; j < j1; j++) S[j] += s / (j1 - j0); else this.ld.fill(s / NX); }      // turning the board takes the roll with it
    let moved = 0; for (let j = 0; j < NY; j++) if ((j < j0 || j >= j1) && S[j]) { h[j * NX + clamp(dir > 0 ? i1 : i0 - 1, 0, NX - 1)] += S[j]; S[j] = 0; }
    for (let j = j0; j < j1; j++) for (let n = i1 - i0, k = 0; k < n; k++) { const a = j * NX + (dir > 0 ? i0 + k : i1 - 1 - k); if (h[a] > 0) { const m = h[a] * RUB; h[a] -= m; S[j] += m; moved += m; } else if (h[a] < 0 && S[j] > 0) { const m = Math.min(S[j], -h[a] * RUB); h[a] += m; S[j] -= m; moved += m; } }
    for (let q = 0; q < 6; q++) for (let j = j0; j < j1 - 1; j++) { const m = (S[j] - S[j + 1]) * .4; S[j] -= m; S[j + 1] += m; }
    if (dir > 0 ? b.x + H.bw / 2 > W + 2 : b.x - H.bw / 2 < -2) { const s = this.roll(); let dips = 0; for (const v of h) if (v < 0) dips -= v; const m = Math.max(0, s - dips * 1.25); if (m > 1) { this.say('spill', m, b.y, dir * 2); for (let j = 0; j < NY; j++) S[j] *= 1 - m / s; } } b.go += moved;
  }
  // what it was pushing sideways goes back in front of it, or stays where it is when the board comes up
  settle(b) { const S = this.ls; let s = 0; for (let j = 0; j < this.NY; j++) s += S[j]; b.side = false; if (!s) return; S.fill(0); const i0 = clamp(Math.round((b.x - this.hand.bw / 2) / C), 0, NX), i1 = clamp(Math.round((b.x + this.hand.bw / 2) / C), 0, NX); for (let i = i0; i < i1; i++) this.ld[i] += s / (i1 - i0); }
  // one more line of little squares goes under the board. Over the wooden edge goes only what's really too much. What the dips still need stays in front of the board
  under(j, dir) {
    const b = this.b, H = this.hand, L = this.ld, h = this.h, NY = this.NY, i0 = clamp(Math.round((b.x - H.bw / 2) / C), 0, NX), i1 = clamp(Math.round((b.x + H.bw / 2) / C), 0, NX); for (let i = 0; i < NX; i++) if ((i < i0 || i >= i1) && L[i]) { h[clamp(j, 0, NY - 1) * NX + i] += L[i]; L[i] = 0; }
    if (j < 0 || j >= NY) { const s = this.roll(); let dips = 0; for (const v of h) if (v < 0) dips -= v; const m = Math.max(0, s - dips * 1.25); if (m > 1) { this.say('spill', m, b.x, j < 0 ? -1 : 1); for (let i = 0; i < NX; i++) L[i] *= 1 - m / s; } return; } const wet = 1 - this.dry * this.dry; let moved = 0;
    for (let i = i0; i < i1; i++) { const a = j * NX + i; if (this.phase === 'dry') { const f = H.fix * wet; h[a] *= 1 - f; moved += .1; continue; } if (h[a] > 0) { const m = h[a] * H.cut; h[a] -= m; L[i] += m; moved += m; } else if (h[a] < 0 && L[i] > 0) { const m = Math.min(L[i], -h[a] * H.cut); h[a] += m; L[i] -= m; moved += m; } }
    if (this.phase === 'flat') { for (let q = 0; q < 10; q++) for (let i = i0; i < i1 - 1; i++) { const m = (L[i] - L[i + 1]) * .4; L[i] -= m; L[i + 1] += m; } if (H.leak) { if (i0 > 0) { const m = L[i0] * H.leak; L[i0] -= m; h[j * NX + i0 - 1] += m; } if (i1 < NX) { const m = L[i1 - 1] * H.leak; L[i1 - 1] -= m; h[j * NX + i1] += m; } } } b.go += moved;
  }
  slide(dt) { const b = this.b; if (!b) return; const full = this.roll(), v = 170 / (1 + full * .0018), dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy); b.go = 0; b.v = 0; if (d < .2) return; const s = Math.min(d, v * dt), n = Math.max(1, Math.ceil(s)); for (let q = 0; q < n; q++) { b.x += dx / d * s / n; b.y += dy / d * s / n; const j = Math.floor(b.y / C), i = Math.floor(b.x / C); if (b.col == null) b.col = i; else if (b.col !== i) { const e = Math.sign(i - b.col); b.col = i; if (Math.abs(dx) > Math.abs(dy)) this.across(e); } if (b.row == null) b.row = j; else while (b.row !== j) { const e = Math.sign(j - b.row); b.dir = e; b.row += e; if (b.side) this.settle(b); this.under(b.row, e); } } b.v = s / dt; }
  level_() { let ok = 0; for (const v of this.h) if (v > -.75 && v < .75) ok++; return ok / this.h.length; }
  flat() { if (this.phase !== 'flat') return false; this.letGo(); this.phase = 'dry'; this.flatAt = this.level_(); this.say('dry'); return true; }
  // --- cones. They only stand next to the slab, never on it
  // Nothing gets put down on Bear, on whoever lives here, on the cat or on another cone (this.keep: [x, y, how wide, how far up, how far down]). It slides along beside them
  spots(x, y, me) {
    const m = 7, D = this.D; y = clamp(y, 4, D + 12); if (y < D + 4) x = x < W / 2 ? clamp(x, -GRASS + 5, -m) : clamp(x, W + m, W + GRASS - 5); else x = clamp(x, -GRASS + 5, W + GRASS - 5); const K = (this.keep || []).concat(this.P.map(p => [p.x, p.y, 13, 9, 15]), this.cones.filter(c => c.on && c !== me).map(c => [c.x, c.y, 11, 7, 7])), bad = q => K.some(k => Math.abs(x - k[0]) < k[2] && q > k[1] - k[3] && q < k[1] + k[4]);
    for (let d = 0; d < D; d++) for (const q of [y + d, y - d]) if (q >= 4 && q < D + (y < D + 4 ? 4 : 13) && !bad(q)) return [x, q]; return [x, y];
  }
  take(c) { if (this.phase === 'dry' || this.phase === 'flat') { c.on = false; this.taken = c; this.say('take', c); } }
  put(x, y) { const c = this.taken; if (!c) return; this.taken = null; [c.x, c.y] = this.spots(x, y, c); c.on = true; this.say('put', c); }
  // --- waving. One arm, so there's a little wait between waves
  wave(p) {
    if (this.arm > 0 || !p || p.gone) return false; this.arm = this.hand.arm; this.say('wave', p);
    if (p.k === 'cat') { p.stop = .8; this.say('stare', p); } else if (p.k === 'look') { if (p.s === 'back' || p.s === 'off') return true; p.waves++; p.s = p.waves > 2 ? 'off' : 'back'; p.w = 0; this.say(p.waves > 2 ? 'bored' : 'backed', p); }
    else if (p.s === 'in') { p.deaf--; if (p.deaf < 0) this.turn(p, 'waved'); else { p.stop = .5; this.say('huh', p); } } else if (p.s === 'on' && !p.oops) { p.oops = 1; p.stop = .9; p.dir = p.x < W / 2 ? -1 : 1; this.say('oops', p); } return true;
  }
  turn(p, why) { p.s = 'off'; p.why = why; p.stop = .55; p.dir = -p.dir; this.say(why, p); }
  on(x, y) { return x > 0 && x < W && y > 0 && y < this.D; }
  print(kind, x, y, a) {
    if (!this.on(x, y) || this.dry > .9) return; const soft = 1 - this.dry * .55, R = kind === 'shoe' ? [4.2, 2.3] : [2.2, 2.2], ca = Math.cos(a), sa = Math.sin(a), q = { k: kind, x, y, a, foot: this.n++ % 2 }; for (let j = Math.max(0, Math.floor((y - 6) / C)); j < Math.min(this.NY, (y + 6) / C); j++) for (let i = Math.max(0, Math.floor((x - 6) / C)); i < Math.min(NX, (x + 6) / C); i++) { const dx = i * C + 1 - x, dy = j * C + 1 - y, u = Math.hypot((dx * ca + dy * sa) / R[0], (-dx * sa + dy * ca) / R[1]); if (u < 1) this.h[j * NX + i] = -2.4 * soft; else if (u < 1.6) this.h[j * NX + i] += .5 * soft; }
    q.d0 = 2.4 * soft; this.h[clamp(Math.floor(y / C), 0, this.NY - 1) * NX + clamp(Math.floor(x / C), 0, NX - 1)] = -q.d0; this.prints.push(q); this.say('print', q);
  }
  // how much of a print is still there, 1 to 0
  still(q) { const i = clamp(Math.floor(q.x / C), 0, NX - 1), j = clamp(Math.floor(q.y / C), 0, this.NY - 1); return clamp(-this.h[j * NX + i] / q.d0, 0, 1); }
  marks() { const m = { shoe: 0, paw: 0, poke: 0 }; for (const q of this.prints) if (this.still(q) > .28) m[q.k]++; return m; }
  come(e) {
    const r = this.r, dir = e.k === 'walk' ? (e.two || r() < .72 ? -this.side : this.side) : r() < .5 ? 1 : -1, p = { k: e.k, id: this.n++, dir, x: dir > 0 ? -GRASS - 34 : W + GRASS + 34, y: r.span(14, this.D - 12), s: 'in', stop: 0, st: 0, waves: 0, w: 0, deaf: 0, a: 0, pk: 0 }; if (e.k === 'walk') { this.side = -this.side; p.v = r.span(13, 17); p.deaf = e.phone ? 1 : 0; p.phone = !!e.phone; } else if (e.k === 'cat') { p.v = 21; p.slope = r.span(-.35, .35); if (p.y + p.slope * W < 8 || p.y + p.slope * W > this.D - 8) p.slope *= -1; } else p.v = 16; if (p.k !== 'cat') this.came++; this.P.push(p); this.say('come', p);
  }
  people(dt) {
    for (const p of this.P) {
      if (p.stop > 0) { p.stop -= dt; continue; } const was = p.x;
      if (p.k === 'look') { const edge = p.dir > 0 ? -7 : W + 7, back = edge - p.dir * 15; if (p.s === 'in') { p.x += p.dir * p.v * dt; if ((p.x - edge) * p.dir >= 0) { p.x = edge; p.s = 'look'; p.w = 0; this.say('looks', p); } } else if (p.s === 'look') { p.w += dt; if (p.w > 3.4) { p.w = 0; p.pk++; this.print('poke', p.dir > 0 ? 2 + p.pk * 3 : W - 2 - p.pk * 3, p.y + this.r.span(-6, 6), 0); this.say('poke', p); if (p.pk > 3) p.s = 'off'; } } else if (p.s === 'back') { if ((p.x - back) * p.dir > 0) p.x -= p.dir * 20 * dt; else { p.w += dt; if (p.w > 2.6) { p.s = 'in'; p.w = 0; } } } else p.x -= p.dir * p.v * dt; }
      else {
        p.x += p.dir * p.v * dt; if (p.k === 'cat' && p.x > -6 && p.x < W + 6) p.y += p.dir * p.slope * p.v * dt;
        if (p.k === 'walk' && p.s === 'in') { const edge = p.dir > 0 ? 0 : W; if (!p.phone) for (const c of this.cones) if (c.on && (c.x < W / 2) === (p.dir > 0)) { const see = c.k === 'sign' ? 30 : this.hand.see; if (Math.abs(c.y - p.y) < see && Math.abs(c.x - p.x) < 13) { this.turn(p, 'cone'); break; } } if (p.s === 'in' && (p.x - edge) * p.dir > 0) p.s = 'on'; }
        const gap = p.k === 'cat' ? 5 : 8.5; p.st += Math.abs(p.x - was); if (p.st > gap) { p.st = 0; p.a ^= 1; if (this.on(p.x, p.y)) { const a = p.k === 'cat' ? Math.atan2(p.slope * p.dir, p.dir) : p.dir > 0 ? 0 : Math.PI; this.print(p.k === 'cat' ? 'paw' : 'shoe', p.x, p.y + (p.a ? 1 : -1) * (p.k === 'cat' ? 1.5 : 3), a); if (!p.said) { p.said = 1; this.say(p.k === 'cat' ? 'cat' : 'stepped', p); } } }
      }
      if (p.x < -GRASS - 36 || p.x > W + GRASS + 36) p.gone = true;
    }
    this.P = this.P.filter(p => !p.gone);
  }
  // once it's dry, anybody can walk on it
  step(dt) {
    if (this.over) { this.people(dt); this.ev.length = 0; return; } this.t += dt; if (this.arm > 0) this.arm -= dt;
    if (this.phase === 'pour') {
      if (this.swap > 0) { this.swap -= dt; if (this.swap <= 0) this.say('barrow', this.loads); } const q = this.pour; if (q && this.swap <= 0) { const m = Math.min(this.left, this.vol * dt / 1.75), R = 9; let n = 0; const L = []; for (let j = Math.max(0, Math.floor((q[1] - R) / C)); j < Math.min(this.NY, (q[1] + R) / C); j++) for (let i = Math.max(0, Math.floor((q[0] - R) / C)); i < Math.min(NX, (q[0] + R) / C); i++) { const d = Math.hypot(i * C + 1 - q[0], j * C + 1 - q[1]) / R; if (d < 1) { const w = 1 - d * d; n += w; L.push([j * NX + i, w]); } } for (const [a, w] of L) this.h[a] += m * w / n; this.left -= m; if (this.left <= .01) this.emptied(); }
    }
    if (this.phase === 'pour' || this.phase === 'flat') this.slump(.14); this.slide(dt);
    // somebody's very first driveway waits for them: it doesn't start drying till a cone is down or 6 seconds have gone by, and the first two people come one at a time
    if (this.phase === 'dry' && this.gentle && !this.ready) { this.wait = (this.wait || 0) + dt; if (this.cones.some(c => c.on) || this.wait >= 6) this.ready = true; else return; }
    if (this.gentle && this.plan.length && this.came < 3 && this.plan[0].at <= this.dry + dt / this.long && this.plan[0].k !== 'cat' && this.P.some(p => p.k !== 'cat')) { for (const e of this.plan) if (e.k !== 'cat') e.at += dt / this.long; this.plan.sort((a, b) => a.at - b.at); }      // not the cat, it has to come while there's time to rub it out
    if (this.phase === 'dry') { this.dry = Math.min(1, this.dry + dt / this.long); while (this.plan.length && this.plan[0].at <= this.dry) this.come(this.plan.shift()); this.people(dt); if (this.dry >= 1) { this.letGo(); this.over = true; this.say('over'); } }
  }
  score() {
    const m = this.marks(), f = this.flatAt || 0, bare = this.h.reduce((a, v) => a + (v < -3 ? 1 : 0), 0) / this.h.length, q = 100 - clamp((.97 - f) * 130, 0, 42) - Math.min(48, m.shoe * 3.4) - Math.min(26, m.paw * 1.8 + (m.paw ? 3 : 0)) - Math.min(15, m.poke * 5) - Math.min(15, bare * 100);
    return { mistakes: m.shoe + m.paw + m.poke + (f > .96 ? 0 : 1) + (bare > .01 ? 1 : 0), q: clamp(Math.round(q), 0, 100), marks: m, flat: f, rows: [['How flat', f > .96 ? 'Like a table' : f > .88 ? 'Pretty flat' : f > .72 ? 'A bit wavy' : 'Like the ocean'], ['Shoe prints', m.shoe ? String(m.shoe) : 'None'], ['Paw prints', m.paw ? String(m.paw) : 'None']].concat(m.poke ? [['Somebody poked it', m.poke > 1 ? 'A few times' : 'Once']] : []) };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
