// Paint, the game itself with no pictures: don't paint yourself into a corner.
// The wall is blocks. The roller goes from one to the next, and wet paint stops it. It only ever costs you when you're boxed in, and then you can see it.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('paint', 'assets/fix/paint');
export const B = 24, COLS = 5, DRY = 0, NO = 1, WET = 2, DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const GO = 15, PUSH = 21, LEAN = 4;      // how far into the next block makes it yours; how hard you have to push to cross wet paint; how far it gives when it can't go
// rows, a window or not, how many small things, and how often somebody who only looks one step ahead gets through
const WALLSET = [[[4, 1, 0, .3, 1], [5, 1, 1, .12, .7]], [[5, 1, 1, .08, .6], [6, 1, 2, .03, .4]], [[6, 1, 2, .03, .4], [6, 1, 3, .01, .25]]];

export class Wall {
  constructor(r, [rows, win, n, lo, hi], first) { this.R = rows; let best = null; for (let k = 0; k < 160; k++) { this.deal(r, win, n, first); const way = this.solve(this.start[0], this.start[1]); if (!way) continue; const q = this.luck(r), off = q < lo ? lo - q : q > hi ? q - hi : 0; if (!best || off < best.off) best = { off, q, g: this.g.slice(), start: this.start, things: this.things, way }; if (!off) break; } if (best) { this.g = best.g; this.start = best.start; this.things = best.things; this.way = best.way; this.q = best.q; } else { this.g = new Uint8Array(rows * COLS); this.things = []; this.start = [0, rows - 1]; } this.total = this.count(); this.g[this.at(...this.start)] = WET; this.stripes = {}; this.laps = {}; this.line = [this.start]; }
  at(c, r) { return c < 0 || r < 0 || c >= COLS || r >= this.R ? -1 : r * COLS + c; }
  get(c, r) { const k = this.at(c, r); return k < 0 ? NO : this.g[k]; }
  count() { let n = 0; for (const v of this.g) if (v === DRY) n++; return n; }
  deal(r, win, n, first) {
    this.g = new Uint8Array(this.R * COLS); this.things = []; const put = (k, c, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.g[this.at(c[0] + i, c[1] + j)] = NO; this.things.push({ k, c: c[0], r: c[1], w, h }); };
    if (win) put('window', [first ? 1 + r.int(0, 1) : r.int(0, COLS - 2), r.int(first ? 1 : 0, Math.max(1, this.R - 4))], 2, 2);
    for (const k of r.mix(['clock', 'outlet', 'vent', 'picture']).slice(0, n)) { for (let t = 0; t < 30; t++) { const c = r.int(0, COLS - 1), y = k === 'outlet' ? this.R - 1 - r.int(0, 1) : k === 'vent' ? (r() < .5 ? 0 : this.R - 1) : r.int(0, this.R - 3); if (this.get(c, y) === DRY) { put(k, [c, y], 1, 1); break; } } }
    const F = []; for (let y = 0; y < this.R; y++) for (let c = 0; c < COLS; c++) if (this.get(c, y) === DRY) F.push([c, y]); const edge = F.filter(p => p[1] === this.R - 1 || p[0] === 0 || p[0] === COLS - 1); this.start = r.pick(edge.length ? edge : F);
  }
  open(c, r) { return DIRS.map(d => [c + d[0], r + d[1]]).filter(p => this.get(...p) === DRY); }
  // every dry block reachable, and no more than one of them with a single way in
  sane(c, r, left) { const seen = new Set(), S = this.open(c, r).slice(0, 1); let ends = 0; if (!S.length) return left === 0; seen.add(this.at(...S[0])); while (S.length) { const p = S.pop(), O = this.open(...p), n = O.length + (Math.abs(p[0] - c) + Math.abs(p[1] - r) === 1 ? 1 : 0); if (n < 2 && left > 1) ends++; for (const q of O) { const k = this.at(...q); if (!seen.has(k)) { seen.add(k); S.push(q); } } } return seen.size === left && ends < 2; }
  // one way through all of it from c, r, or null
  solve(c, r) { const g = this.g, k0 = this.at(c, r), was = g[k0]; let left = this.count() - (was === DRY ? 1 : 0), n = 0; const out = []; const go = (c, r) => { if (!left) return true; if (++n > 5000 || !this.sane(c, r, left)) return false; const O = this.open(c, r).map(p => [p, this.open(...p).length]).sort((a, b) => a[1] - b[1]); for (const [p] of O) { const k = this.at(...p); g[k] = WET; left--; out.push(p); if (go(...p)) return true; out.pop(); left++; g[k] = DRY; } return false; }; g[k0] = WET; const ok = go(c, r); for (const p of out) g[this.at(...p)] = DRY; g[k0] = was; return ok ? out : null; }
  // how often somebody gets through who never thinks ahead
  luck(r) { let win = 0; const g = this.g.slice(); for (let t = 0; t < 40; t++) { let [c, y] = this.start; this.g[this.at(c, y)] = WET; for (;;) { const O = this.open(c, y); if (!O.length) break; const L = O.map(p => [p, this.open(...p).length + r() * 1.6]).sort((a, b) => a[1] - b[1]); [c, y] = L[0][0]; this.g[this.at(c, y)] = WET; } if (!this.count()) win++; this.g.set(g); } return win / 40; }
}

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first; this.o = o; this.kit = o.kit; const lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.t = 0; this.ev = []; this.over = false; this.phase = 'roll'; this.pt = 0; this.n = 0;
    this.walls = first ? [new Wall(r, WALLSET[0][0], true)] : WALLSET[lv].map(w => new Wall(r, w)); this.stripes = 0; this.lifts = 0; this.leaned = 0; this.hand = 0; this.boxed = 0; this.free = { stripe: o.kit === 1 ? 1 : 0, lift: o.kit === 2 ? 1 : 0 }; this.leanAt = r.span(.3, .55); this.lean = null; this.leans = o.who !== 'phil'; this.begin();
  }
  say(...e) { this.ev.push(e); }
  get w() { return this.walls[this.n]; }
  begin() { [this.c, this.y] = this.w.start; this.ox = this.oy = 0; this.dir = 0; this.stuck = false; this.phase = 'roll'; this.pt = 0; }
  // the thumb went dx, dy. The roller goes as far, block by block, and stops at whatever it can't go over
  push(dx, dy) { if (this.phase !== 'roll') return; const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2)); for (let i = 0; i < n && !(this.stuck && this.halt); i++) this.nudge(dx / n, dy / n); }
  can(d) { const v = this.w.get(this.c + d[0], this.y + d[1]); return v === DRY ? 1 : v === WET && this.stuck ? 2 : 0; }
  nudge(dx, dy) {
    const lim = (v, k) => { const p = this.can(k ? [0, 1] : [1, 0]), m = this.can(k ? [0, -1] : [-1, 0]); return clamp(v, m === 0 ? Math.min(-LEAN, this.back(k, -1)) : -B, p === 0 ? Math.max(LEAN, this.back(k, 1)) : B); }; this.ox = lim(this.ox + dx, 0); this.oy = lim(this.oy + dy, 1);
    const ax = Math.abs(this.ox), ay = Math.abs(this.oy), h = ax >= ay, d = h ? [Math.sign(this.ox), 0] : [0, Math.sign(this.oy)], far = h ? ax : ay, k = far > 1 ? this.can(d) : 0; if (k && far > 3) this.dir = h ? (d[0] > 0 ? 0 : 2) : (d[1] > 0 ? 1 : 3);
    if (k && far >= (k === 1 ? GO : PUSH) && far > (h ? ay : ax) * 1.25) this.enter(d, k === 2);
  }
  // coming into a block you're still short of its middle, and you may stay there
  back(k, s) { const v = k ? this.oy : this.ox; return v * s > LEAN ? v : 0; }
  enter(d, wet) {
    const w = this.w; this.c += d[0]; this.y += d[1]; if (d[0]) { this.ox -= d[0] * B; this.oy *= .25; } else { this.oy -= d[1] * B; this.ox *= .25; } this.from = [this.c - d[0], this.y - d[1]]; const k = w.at(this.c, this.y); w.line.push([this.c, this.y]);
    if (wet) { if (this.free.stripe > 0) { this.free.stripe--; this.say('forgiven', this.c, this.y); } else { this.stripes++; w.stripes[k] = d[0] ? 1 : 2; this.say('stripe', this.c, this.y); } } else { w.g[k] = WET; this.say('block', this.c, this.y); } this.look();
  }
  // is there still somewhere to go?
  look() { const w = this.w, left = w.count(), was = this.stuck; this.stuck = left > 0 && !w.open(this.c, this.y).length; if (this.stuck && !was) { this.boxed++; this.halt = true; this.say('boxed'); } if (!left && !was) this.say('last'); }
  touch() { this.halt = false; }
  // boxed in, and a dry block was tapped: the roller comes off the wall and starts again there
  lift(c, r) { if (this.phase !== 'roll' || !this.stuck || this.w.get(c, r) !== DRY) return false; const w = this.w, k = w.at(c, r); this.c = c; this.y = r; this.ox = this.oy = 0; this.from = null; w.g[k] = WET; w.line.push(null, [c, r]); this.stuck = false; if (this.free.lift > 0) { this.free.lift--; this.say('clean', c, r); } else { this.lifts++; w.laps[k] = 1; this.say('lift', c, r); } this.look(); return true; }
  // the dry blocks nobody can get to any more, and the ones with only one way in
  shut() { const w = this.w, out = []; for (let r = 0; r < w.R; r++) for (let c = 0; c < COLS; c++) if (w.get(c, r) === DRY && !w.open(c, r).length && Math.abs(c - this.c) + Math.abs(r - this.y) !== 1) out.push([c, r]); return out; }
  ends() { const w = this.w, out = []; for (let r = 0; r < w.R; r++) for (let c = 0; c < COLS; c++) if (w.get(c, r) === DRY) { const near = Math.abs(c - this.c) + Math.abs(r - this.y) === 1 ? 1 : 0, n = w.open(c, r).length; if (n === 1 && !near) out.push([c, r]); } return out; }
  // ---------------------------------------------------------------- somebody comes by. It's their feet at x, and the wall they're going to lean on
  come() {
    const w = this.w, done = 1 - w.count() / Math.max(1, w.total); if (this.lean || !this.leans || this.n !== this.walls.length - 1 || done < this.leanAt) return; const C = []; for (let c = 0; c < COLS; c++) if (w.get(c, w.R - 1) === WET && Math.abs(c - this.c) + Math.abs(w.R - 1 - this.y) > 1) C.push(c); if (!C.length) return;
    const left = this.o.left, c = C.sort((a, b) => left ? b - a : a - b)[0], side = left ? 1 : -1, x = c * B + B / 2, x0 = side < 0 ? -20 : COLS * B + 20; this.lean = { c, x: x0, x0, tx: x + side * 7, side, st: 'walk', t: 0, wait: this.first ? 9 : [3.2, 2.6, 2.2][this.level], kind: this.r() < .5 ? 'hand' : 'shoulder' }; this.say('about');
  }
  stop() { const L = this.lean; if (!L || (L.st !== 'walk' && L.st !== 'lean')) return false; L.st = 'go'; L.t = 0; this.say('stopped'); return true; }
  walk(dt) {
    const L = this.lean; if (!L || L.st === 'gone') return; L.t += dt; if (L.st === 'walk') { const d = L.tx - L.x, s = 34 * dt; if (Math.abs(d) <= s) { L.x = L.tx; L.st = 'lean'; L.t = 0; } else L.x += Math.sign(d) * s; } else if (L.st === 'lean') { if (L.t > L.wait) { L.st = 'oops'; L.t = 0; this.leaned++; if (L.kind === 'hand') this.hand++; this.say('leaned', L); } }
    else if (L.st === 'oops') { if (L.t > 2.6) { L.st = 'go'; L.t = 0; } } else if (L.st === 'go') { L.x += L.side * 46 * dt; if (L.x < -24 || L.x > COLS * B + 24) L.st = 'gone'; }
  }
  busy() { const L = this.lean; return !!L && (L.st === 'walk' || L.st === 'lean' || L.st === 'oops'); }
  step(dt) {
    this.t += dt; this.pt += dt; this.walk(dt); if (this.phase === 'roll') { this.come(); if (!this.w.count() && !this.busy() && (this.fin = (this.fin || 0) + dt) > .35) { this.fin = 0; this.phase = 'dry'; this.pt = 0; this.say('dry'); } }
    else if (this.phase === 'dry' && this.pt > (this.n === this.walls.length - 1 ? 2.6 : 1.7)) { if (this.n < this.walls.length - 1) { this.phase = 'next'; this.pt = 0; this.n++; [this.c, this.y] = this.w.start; this.ox = this.oy = 0; this.say('next'); } else if (!this.over) { this.over = true; this.say('over'); } }
    else if (this.phase === 'next' && this.pt > .6) { this.begin(); this.say('begin'); }
  }
  score() {
    const n = v => ['None', 'One', 'Two', 'Three', 'Four', 'Five'][v] || String(v), t = v => ['Never', 'Once', 'Twice'][v] || v + ' times'; return { mistakes: this.stripes + this.lifts + this.leaned, q: clamp(Math.round(100 - this.stripes * 11 - this.lifts * 17 - this.leaned * 13), 0, 100), marks: { stripe: this.stripes, lifted: this.lifts, missed: 0, leaned: this.leaned, hand: this.hand }, rows: [['Stripes in the paint', n(this.stripes)], ['Had to start again', t(this.lifts)], ['Leaned on', t(this.leaned)]] };
  }
}
