// Mow, the game itself with no pictures. The mower throws the cut grass out its right side, always. On long grass that's fine. On something clean it turns it green, and on the part you've cut it leaves clumps to go over again.
// Art pixels. The yard's top left corner is 0, 0. a: the way the mower faces, 0 is right and it goes clockwise
import { clamp, dice, sheet } from './frame.js';
export const load = () => Promise.all([sheet('mow', 'assets/fix/mow'), sheet('pets', 'assets/sprites/pets')]);
export const CELL = 2, DECK = 10, BODY = 8;
// turn: how fast it comes round. throws: how far the grass goes past the chute
// how much grass it takes to turn each thing green. About half a second of it, less for the small one
export const STICK = { line: 190, car: 210, bike: 115 };
export const HAND = [{ turn: 4.6, throws: 26 }, { turn: 7, throws: 20 }, { turn: 12, throws: 14 }];
const FAST = 78, CLUMP = 190, SIZE = { line: [44, 22], car: [34, 54], bike: [28, 20], bed: [40, 26], second: [22, 24] };
// what's in the yard: kind, and where its middle is, 0 to 1 across and down. Flipped left to right half the time, which is a different puzzle: the grass still goes right
const YARDS = [[[['line', 0, 0], ['bike', 1, .62]], [['line', .5, .42], ['bike', 0, 1]], [['line', 1, .3], ['bed', .3, 1]]], [[['car', 1, .3], ['line', .3, .62]], [['car', .42, .4], ['bike', 1, 1]], [['line', 0, .35], ['car', 1, 1]]], [[['bed', .5, .48], ['line', 0, 0], ['car', 1, .85]], [['car', .5, .5], ['line', 0, .1], ['bike', 1, .75]], [['line', .5, .3], ['bed', 0, .72], ['bike', 1, .8]]]];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level), G = o.G || { AH: 231 }; this.kit = o.kit; this.hand = HAND[o.kit]; this.t = 0; this.ev = []; this.over = false; this.phase = 'work';
    this.W = first ? 80 : 118; this.H = first ? 100 : clamp(2 * Math.floor(((G.bottom || G.AH) - 66) / 2), 150, 176); this.cols = this.W / CELL; this.rows = this.H / CELL; this.g = new Uint8Array(this.cols * this.rows);      // 0 long, 1 cut, 2 something's there
    const flip = !first && r() < .5; this.O = (first ? [['line', 0, 0]] : r.pick(YARDS[lv])).map(([k, u, v], i) => { const [w, h] = SIZE[k]; return { i, k, w, h, x: 2 * Math.round((flip ? 1 - u : u) * (this.W - w) / 2), y: 2 * Math.round(v * (this.H - h) / 2), hot: 0, green: false, near: 0, clean: k !== 'bed' }; }); for (const b of this.O) this.block(b);
    // a whole second mower somewhere in the long grass, once in a while
    this.lostOne = null; if (!first && (lv > 0 || r() < .4)) for (let i = 0; i < 60; i++) { const [w, h] = SIZE.second, x = 2 * r.int(5, (this.W - w) / 2 - 5), y = 2 * r.int(5, (this.H - h) / 2 - 14); if (this.O.every(b => x > b.x + b.w + 19 || x + w < b.x - 19 || y > b.y + b.h + 19 || y + h < b.y - 19)) { this.lostOne = { k: 'second', x, y, w, h, hid: true }; break; } }
    this.a = -Math.PI / 2; const at = first ? [9, 91] : [[this.W / 2, this.H - 9], [9, this.H - 9], [this.W - 9, this.H - 9], [this.W / 2 - 20, this.H - 9], [this.W / 2 + 20, this.H - 9]].find(p => this.free(...p)) || [this.W / 2, this.H - 9]; this.x = at[0]; this.y = at[1]; this.reach(); this.all = this.long(); this.left = this.all; this.C = []; this.litter = 0; this.warned = false; this.pull = null; this.tidy = 0; this.v = 0; this.cut(true);
  }
  say(...e) { this.ev.push(e); }
  block(b) { for (let y = b.y / CELL; y < (b.y + b.h) / CELL; y++) for (let x = b.x / CELL; x < (b.x + b.w) / CELL; x++) this.g[y * this.cols + x] = 2; }
  at(x, y) { const i = Math.floor(x / CELL), j = Math.floor(y / CELL); return i < 0 || j < 0 || i >= this.cols || j >= this.rows ? 3 : this.g[j * this.cols + i]; }
  solid() { return this.lostOne && !this.lostOne.hid ? [...this.O, this.lostOne] : this.O; }
  free(x, y) { return this.solid().every(b => Math.hypot(x - clamp(x, b.x, b.x + b.w), y - clamp(y, b.y, b.y + b.h)) >= BODY); }
  // anywhere the mower can't get to is short already, so there's never a bit that can't be done
  reach() { const w = this.cols, h = this.rows, ok = new Uint8Array(w * h), Q = [Math.floor(this.y / CELL) * w + Math.floor(this.x / CELL)], can = new Uint8Array(w * h), R = Math.floor(DECK / CELL), L = []; ok[Q[0]] = 1; for (let q = 0; q < Q.length; q++) { const k = Q[q], x = k % w, y = (k - x) / w; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= (R - 1.1) ** 2 && x + i >= 0 && y + j >= 0 && x + i < w && y + j < h) can[(y + j) * w + x + i] = 1; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + i, b = y + j, m = b * w + a, X = (a + .5) * CELL, Y = (b + .5) * CELL; if (X < 7 || Y < 7 || X > this.W - 7 || Y > this.H - 7 || ok[m] || !this.free(X, Y)) continue; ok[m] = 1; Q.push(m); } } for (let k = 0; k < can.length; k++) if (!can[k] && this.g[k] === 0) { this.g[k] = 1; L.push(k); } if (L.length) this.say('cut', L, 0, true); return L.length; }
  long() { let n = 0; for (const c of this.g) if (c === 0) n++; return n; }
  done() { return 1 - this.left / this.all; }
  right(a = this.a) { return [-Math.sin(a), Math.cos(a)]; }
  // cuts what's under the deck. Gives back how much it was
  cut(quiet) {
    const x0 = Math.max(0, Math.floor((this.x - DECK) / CELL)), x1 = Math.min(this.cols - 1, Math.floor((this.x + DECK) / CELL)), y0 = Math.max(0, Math.floor((this.y - DECK) / CELL)), y1 = Math.min(this.rows - 1, Math.floor((this.y + DECK) / CELL)), L = []; for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const k = j * this.cols + i; if (this.g[k] !== 0 || Math.hypot((i + .5) * CELL - this.x, (j + .5) * CELL - this.y) > DECK + .4) continue; this.g[k] = 1; L.push(k); }
    if (L.length) { this.left -= L.length; this.say('cut', L, this.a, quiet); } return L.length;
  }
  // what the chute is pointing at, and how far away it is. Clean things stop the grass
  aim(x = this.x, y = this.y, a = this.a) { const [rx, ry] = this.right(a), end = 10 + this.hand.throws; for (let d = 9; d <= end; d += 2) { const px = x + rx * d, py = y + ry * d; for (const b of this.O) if (px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h) return { d, b }; if (this.at(px, py) === 3) return { d, out: true }; } return { d: end }; }
  grab() { if (this.phase !== 'work') return false; this.pull = { x: this.x, y: this.y }; return true; }
  drag(dx, dy) { const p = this.pull; if (!p) return; p.x += dx; p.y += dy; const d = Math.hypot(p.x - this.x, p.y - this.y); if (d > 56) { p.x = this.x + (p.x - this.x) * 56 / d; p.y = this.y + (p.y - this.y) * 56 / d; } p.x = clamp(p.x, -6, this.W + 6); p.y = clamp(p.y, -6, this.H + 6); }
  drop() { this.pull = null; }
  step(dt) {
    if (this.over) return; this.t += dt; if (this.phase === 'end') { this.et += dt; if (this.et > 3.4) { this.over = true; this.say('over'); } return; }
    let n = 0; this.v = 0; const p = this.pull; if (p) { const dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy); if (d > 2) { const w = wrap(Math.atan2(dy, dx) - this.a); this.a = wrap(this.a + clamp(w, -this.hand.turn * dt, this.hand.turn * dt)); const v = this.v = Math.min(FAST, d * 7) * Math.max(0, Math.cos(w)) ** 1.5; this.go(Math.cos(this.a) * v * dt, Math.sin(this.a) * v * dt); } n = this.cut(); }
    const A = this.A = this.aim(); const ax = Math.cos(this.a), ay = Math.sin(this.a), soon = [A.b]; if (this.v > 8) for (const f of [10, 20, 30]) soon.push(this.aim(this.x + ax * f, this.y + ay * f).b); for (const b of this.O) b.near = b.clean && soon.includes(b) ? 1 : 0; this.spray = n > 0 ? .14 : Math.max(0, (this.spray || 0) - dt); if (n) this.throw(n, A); for (const b of this.O) if (!b.green && !(n && A.b === b)) b.hot = Math.max(0, b.hot - 110 * dt);
    for (const c of this.C) if (Math.hypot(c.x - this.x, c.y - this.y) < DECK + 1 && this.v > 5) { c.gone = 1; this.say('swept', c.x, c.y); } this.C = this.C.filter(c => !c.gone); const L = this.lostOne; if (L && L.hid && Math.hypot(this.x - clamp(this.x, L.x, L.x + L.w), this.y - clamp(this.y, L.y, L.y + L.h)) < BODY + 1) { L.hid = false; this.block(L); this.reach(); const z = this.long(); this.all -= this.left - z; this.left = z; this.say('clank'); }
    if ((this.tidy += dt) > .3) { this.tidy = 0; this.trim(); } if (this.left === 0 && !this.C.length) this.finish();
  }
  go(mx, my) { const x = clamp(this.x + mx, 7, this.W - 7), y = clamp(this.y + my, 7, this.H - 7); if (this.free(x, y)) { this.x = x; this.y = y; } else if (this.free(x, this.y)) this.x = x; else if (this.free(this.x, y)) this.y = y; else this.v = 0; }
  // where the grass goes
  throw(n, A) {
    if (A.b) { const b = A.b; if (!b.clean || b.green) return; b.hot += n; if (b.hot > STICK[b.k] * (this.first ? 1.6 : 1)) { b.green = true; this.say('green', b.i); } return; } if (A.out) return;
    const [rx, ry] = this.right(), d = 12 + this.r() * (A.d - 12), x = this.x + rx * d, y = this.y + ry * d; if (this.at(x, y) !== 1) return; this.litter += n; if (this.litter < CLUMP) return; this.litter = 0; if (!this.warned) { this.warned = true; this.litter = CLUMP * .3; this.say('warn', x, y); return; } if (this.C.every(c => Math.hypot(c.x - x, c.y - y) > 11) && x > 8 && y > 8 && x < this.W - 8 && y < this.H - 8 && this.free(x, y)) { this.C.push({ x, y }); this.say('clump', x, y); }
  }
  // tufts too small to bother with get cut along with the rest
  trim() { const g = this.g, w = this.cols, seen = new Uint8Array(g.length); for (let s = 0; s < g.length; s++) { if (g[s] !== 0 || seen[s]) continue; const Q = [s]; seen[s] = 1; for (let q = 0; q < Q.length; q++) { const k = Q[q], x = k % w; for (const m of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (m >= 0 && m < g.length && g[m] === 0 && !seen[m]) { seen[m] = 1; Q.push(m); } } if (Q.length < 24) { for (const k of Q) g[k] = 1; this.left -= Q.length; this.say('cut', Q, this.a, true); } } }
  finish() { if (this.phase !== 'work') return; this.phase = 'end'; this.et = 0; this.pull = null; this.spray = 0; for (const b of this.O) b.near = 0; this.say('end'); }
  score() {
    const G = this.O.filter(b => b.green), k = this.done(), miss = this.left ? 1 - k : 0, clumps = this.C.length, name = { line: 'The wash', car: 'The car', bike: 'The bike' }, L = G.map(b => name[b.k]); return { mistakes: G.length + clumps + (miss > 0 ? 1 : 0), q: clamp(Math.round(100 - G.length * 21 - clumps * 5 - miss * 400), 0, 100), marks: { green: G.length, clumps, missed: miss > .005 ? 1 : 0 }, rows: [['Mowed', miss ? Math.min(99, Math.floor(k * 100)) + '%' : 'All of it'], ['Clumps left', clumps ? String(clumps) : 'None'], ['Green now', !L.length ? 'Only the lawn' : L.length > 1 ? L[0] + ' and ' + L[1].toLowerCase() : L[0]]] };
  }
}
