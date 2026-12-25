// The other two of Birch's four cabinets (2026-12-24): Quarter Muncher and Beat Tap. Kelly's own games, kept and made deeper. How they plug in: shell.js.
import { text, sprite, shade, INK } from './shell.js';
import { clamp, bakeArt, disc, Bits, Says } from './cabs_a.js';
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const put = (g, im, x, y) => g.drawImage(im, Math.round(x), Math.round(y));

// ================================================================================================ QUARTER MUNCHER
// A snake on the laundromat floor. Every quarter it eats is rent it's carrying: take it to the till at the top and it's yours, and the more you bring at once
// the more it's worth. Bump into something and what you were carrying rolls away. The washers along the wall walk out now and then; lint bunnies wander.
const QM = { bank: 'BANK', ate: 'YOU ATE YOURSELF', bonk: 'BONK!', poof: 'POOF!', bunny: 'LINT! -3', sheet: 'FRESH!', big: 'RENT\u2019S PAID!', overSelf: 'You ate yourself. That\u2019s a metaphor.', overWall: 'Out of quarters. Out of floor.' };
const CO = 15, RO = 17, CE = 10, OX = 5, OY = 23, TILL = [6, 7, 8], MACH = [0, 2, 4, 9, 11, 13];
const cx = c => OX + c * CE + 5, cy = r => OY + r * CE + 5;
let MUN = null;
function munArt() {
  if (MUN) return MUN; const M = {};
  M.floor = bakeArt(160, 200, (x, B) => {
    B(0, 0, 160, 200, '#3b3650'); for (let r = 0; r < RO; r++) for (let c = 0; c < CO; c++) { const a = (r + c) % 2 ? '#2f5560' : '#376370'; B(OX + c * CE, OY + r * CE, CE, CE, a); B(OX + c * CE, OY + r * CE, CE, 1, shade(a, .07)); B(OX + c * CE + 9, OY + r * CE + 1, 1, 9, shade(a, -.1)); if ((r * 7 + c * 5) % 11 === 0) B(OX + c * CE + 3, OY + r * CE + 6, 2, 1, shade(a, -.18)); }
    B(0, 0, 160, 23, '#e8d2b0'); for (let i = 0; i < 160; i += 8) B(i, 0, 1, 16, '#d8be98'); B(0, 16, 160, 7, '#b08a68'); B(0, 16, 160, 1, '#8a6448'); B(0, 22, 160, 1, INK);
    B(0, 23, 4, 177, '#8a6448'); B(4, 23, 1, 177, INK); B(155, 23, 1, 177, INK); B(156, 23, 4, 177, '#8a6448'); B(0, 193, 160, 1, INK); B(0, 194, 160, 6, '#b08a68'); B(0, 194, 160, 1, '#d8a884'); B(1, 23, 1, 170, '#b08a68'); B(157, 23, 1, 170, '#b08a68');
    B(OX, OY, 150, 2, 'rgba(12,10,30,.25)');
  });
  M.washer = [0, 1, 2, 3].map(k => bakeArt(20, 21, (x, B) => {            // k 0: off. 1 to 3: going around
    B(0, 0, 20, 21, INK); B(1, 1, 18, 19, '#eef0f8'); B(1, 1, 18, 4, '#c8cce0'); B(1, 19, 18, 1, '#a8acc4'); B(18, 1, 1, 19, '#c8cce0'); B(3, 2, 3, 2, k ? '#7be07a' : '#7a7e98'); B(8, 2, 9, 2, '#5a6284'); if (k) B(9 + k * 2, 2, 2, 2, '#ff9a4a');
    disc(x, 10, 12, 6, INK); disc(x, 10, 12, 5, '#9aa4c0'); disc(x, 10, 12, 4, k ? '#3f8fd0' : '#3a4664'); if (k) { const a = k * 2.1; for (let i = 0; i < 3; i++) { const q = a + i * 2.09; B(Math.round(9.5 + Math.cos(q) * 2.4), Math.round(11.5 + Math.sin(q) * 2.4), 2, 2, ['#ff8ac0', '#fff', '#ffce3c'][i]); } } B(7, 9, 2, 1, '#e8fbff'); }));
  M.till = bakeArt(32, 23, (x, B) => { B(0, 0, 32, 14, INK); B(1, 1, 30, 12, '#58a85a'); B(1, 1, 30, 1, '#8ad88a'); B(2, 2, 28, 10, INK); B(3, 3, 26, 8, '#0e2f24'); B(2, 13, 28, 10, INK); B(3, 14, 26, 8, '#3f8a4a'); B(3, 14, 26, 1, '#8ad88a'); B(6, 16, 20, 5, INK); B(7, 17, 18, 3, '#c8cce0'); B(14, 18, 4, 1, INK); });
  const GP = { k: '#5a3a10', y: '#ffce3c', w: '#fff6b0', d: '#d89a20', o: '#8a5a10' };
  M.gold = [sprite(['...kkkk...', '.kkyyyykk.', '.kywwoyyk.', 'kywoooooyk', 'kywoyyyyyk', 'kyyooooydk', 'kyyyyyoydk', '.kooooody.'.replace('y.', 'k.'), '.kkyodykk.', '...kkkk...'], GP), sprite(['...kkkk...', '...kyyk...', '..kwyydk..', '..kwyydk..', '..kwyydk..', '..kyyydk..', '..kyyydk..', '..kyyydk..', '...kydk...', '...kkkk...'], GP), sprite(['....kk....', '....wy....', '....wy....', '....wy....', '....wy....', '....yd....', '....yd....', '....yd....', '....yd....', '....kk....'], GP)];
  M.basket = bakeArt(12, 13, (x, B) => { B(0, 3, 12, 10, INK); B(1, 4, 10, 8, '#e07ab0'); for (let i = 2; i < 10; i += 2) B(i, 7, 1, 4, '#a84a80'); B(0, 5, 12, 1, INK); B(1, 4, 10, 1, '#ffaad4'); B(2, 0, 8, 4, INK); B(3, 1, 3, 3, '#fff'); B(6, 1, 3, 3, '#8ec4e8'); B(4, 0, 3, 1, INK); });
  M.silver = [0, 1].map(i => sprite(['..kkkkk..', '.kswwssk.', 'kswssssdk', i ? 'kwssksssk' : 'kwskkkssk', 'ksssksssk'.replace('k', 'k'), i ? 'ksssksddk' : 'kskkksddk', 'kssssdddk', '.kssdddk.', '..kkkkk..'], { k: INK, s: '#c4cce0', w: '#fff', d: '#8f9abb' }));
  const bun = (b, l, e) => [0, 1].map(i => sprite((i ? ['..k....k..', '.kbk..kbk.', '.kpk..kpk.', '.kpkkkkpk.'] : ['..........', '..k....k..', '.kbk..kbk.', '.kpkkkkpk.']).concat(['.kbbbbbbk.', 'kbebbbbebk', 'kbebnnbebk', 'kbbbbbbbbk', 'klbbbbbblk', '.kllbbllk.', '..kkkkkk..']), { k: INK, b, l, e, p: '#f0a8c0', n: '#ff7aa0' }));
  M.bunny = bun('#e4deea', '#b8b0c4', INK); M.scared = bun('#7ab4ff', '#4a80d8', '#fff');
  M.sheet = sprite(['kkkkkkkk..', 'kwwwbwwwk.', 'kwbwwwwwwk', 'kwwwwbwwwk', 'kwwbwwwwwk', '.kwwwwwbwk', '..kkkkkkkk'], { k: '#4a7ab8', w: '#f4faff', b: '#a8d4ff' });
  // the head: green like it always was. Four ways, mouth shut and open
  M.head = {}; for (const [n, dx, dy] of [['r', 1, 0], ['l', -1, 0], ['d', 0, 1], ['u', 0, -1]]) M.head[n] = [0, 1].map(o => bakeArt(15, 15, (x, B) => {
    disc(x, 7, 7, 6, INK); disc(x, 7, 7, 5, '#5fd85a'); disc(x, 6, 6, 3, '#8af07a'); if (o) for (let i = 0; i < 7; i++) { const w = i; for (let k = -w; k <= w; k++) { const a = 7 + dx * (i + 1) + (dx ? 0 : k), b = 7 + dy * (i + 1) + (dx ? k : 0); if (Math.hypot(a - 7, b - 7) < 6.6) B(a, b, 1, 1, i < 5 ? '#7a2440' : INK); } } else for (let i = 2; i < 6; i++) B(7 + dx * i, 7 + dy * i, 1, 1, INK);
    const E = dx ? [[7 + dx * 0 - (dx < 0 ? 1 : 0), 2]] : dy > 0 ? [[3, 5], [9, 5]] : [[3, 7], [9, 7]]; for (const [a, b] of E) { B(a - 1, b - 1, 4, 4, INK); B(a, b, 3, 2, '#fff'); B(a + (dx > 0 ? 2 : dx < 0 ? 0 : 1), b + (dy < 0 ? 0 : 1), 1, 1, INK); }
  }));
  return (MUN = M);
}
const same = (a, b) => a.x === b.x && a.y === b.y;
export const MUNCHER = {
  id: 'muncher', name: 'Quarter Muncher', how: 'Swipe to turn. Take the quarters to the till.', stick: true, sounds: ['coin', 'coin_drop', 'coin_pour', 'register', 'crunch', 'thwack', 'pop', 'washer_thump', 'towel_whoosh', 'tick', 'nope', 'plink'],
  look: { body: '#3f9a58', trim: '#ffce3c', sign: '#123a3a', letters: '#d8ffb0', glow: '#5fd85a', name: 'Quarter Muncher', art(g, w, h, on) { for (let i = 0; i < w; i += 12) disc(g, i + 5, h - 3, 1, on ? '#ffce3c' : '#4a4430'); } }, score: 0, over: false, lives: 3, titleY: 118, overSecs: 1.7, overSound: 'coin_pour', overLine: '',
  start(ctx, w, h, o) { Object.assign(this, { M: munArt(), o, r: o.rnd, t: 0, score: 0, over: false, lives: 3, fx: new Bits(), says: new Says(), coins: [], lint: [], loose: [], sheet: null, sheetT: 9, power: 0, chain: 0, eaten: 0, banks: 0, wash: null, washT: 11, paying: null, best: 0, shake: 0, roll: [], bask: [], S: { crash: [], bank: [], bunny: 0, poof: 0 } }); this.born(); for (let i = 0; i < 2; i++) this.drop(); },
  report() { return JSON.stringify(this.S || {}); },
  born() { this.s = [0, 1, 2].map(i => ({ x: 7 - i, y: 9 })); this.tail = { x: 4, y: 9 }; this.dir = { x: 1, y: 0 }; this.q = []; this.acc = 0; this.stuck = 0; this.wait = .5; this.dead = null; },
  get carry() { return this.s.length - 3; },
  get T() { return Math.max(.085, .195 - this.banks * .009 - this.carry * .0018) - clamp((this.banks - 10) * .0016, 0, .032); },
  worth(n) { return n * 10 + n * n * 5; },
  at(x, y) { return this.s.findIndex(p => p.x === x && p.y === y); },
  walled(x, y) { if (x < 0 || y < 0 || x >= CO || y >= RO) return true; if (this.bask.some(b => b.t > 1.3 && b.x === x && b.y === y)) return true; const w = this.wash; return !!(w && w.out > 0 && y < 2 && x >= w.c && x < w.c + 2); },
  free() { for (let k = 0; k < 90; k++) { const p = { x: Math.floor(this.r() * CO), y: 2 + Math.floor(this.r() * (RO - 2)) }, h = this.s[0]; if (this.at(p.x, p.y) >= 0 || Math.abs(p.x - h.x) + Math.abs(p.y - h.y) < 3) continue; if (this.coins.concat(this.lint, this.loose, this.sheet ? [this.sheet] : [], this.bask).some(q => same(p, q))) continue; return p; } return { x: 0, y: RO - 1 }; },
  drop() { const p = this.free(); p.t = 0; this.coins.push(p); },
  // ---- the thumb: swipe any way, anywhere, and keep going without lifting. A tap on the glass turns toward the tap, like the old one; a tap on the panel goes by its middle
  touch(kind, x, y, pad, id) {
    if (kind === 'down') { this.f = { id, x, y, x0: x, y0: y, t: this.t, moved: false }; return; } const f = this.f; if (!f || f.id !== id) return;
    if (kind === 'move') { const dx = x - f.x, dy = y - f.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 7) { if (Math.abs(dx) > Math.abs(dy) * 1.15) this.turn(Math.sign(dx), 0); else if (Math.abs(dy) > Math.abs(dx) * 1.15) this.turn(0, Math.sign(dy)); else return; f.x = x; f.y = y; f.moved = true; } return; }
    if (!f.moved && this.t - f.t < .35) { const h = this.s[0], ax = y > 200 ? 80 : cx(h.x), ay = y > 200 ? 238 : cy(h.y), dx = x - ax, dy = y - ay; if (this.dir.x && Math.abs(dy) > 5 && Math.abs(dy) > Math.abs(dx) * .5) this.turn(0, Math.sign(dy)); else if (this.dir.y && Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy) * .5) this.turn(Math.sign(dx), 0); } this.f = null;
  },
  key(k, on) { if (on) this.turn(k === 'left' ? -1 : k === 'right' ? 1 : 0, k === 'up' ? -1 : k === 'down' ? 1 : 0); },
  turn(x, y) { if (!x && !y || this.dead) return; const l = this.q[this.q.length - 1] || this.dir; if (l.x === x && l.y === y || l.x === -x && l.y === -y) return; if (this.q.length > 1) this.q.pop(); this.q.push({ x, y }); this.o.sfx('tick', { vol: .25 }); if (this.stuck) this.acc = 9; },
  // ---- time
  step(dt) {
    this.t += dt; this.fx.step(dt); this.says.step(dt); this.shake = Math.max(0, this.shake - dt); for (const c of this.coins) c.t += dt; for (const b of this.bask) { if (b.t < 1.3 && b.t + dt >= 1.3) { if (this.at(b.x, b.y) >= 0) continue; this.o.sfx('washer_thump'); this.shake = .1; for (const L of [this.coins, this.loose, this.lint]) for (const c of L) if (same(c, b)) { const q = this.free(); c.x = q.x; c.y = q.y; c.px = q.x; c.py = q.y; } } b.t += dt; } for (const c of this.roll) { c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; } this.roll = this.roll.filter(c => c.t < .9); this.power = Math.max(0, this.power - dt); if (!this.power) this.chain = 0;
    this.machines(dt); this.bunnies(dt); for (const c of this.loose) c.left -= dt; this.loose = this.loose.filter(c => c.left > 0);
    if (this.dead) { if ((this.dead.t += dt) > 1.15) { if (this.lives <= 0) { this.over = true; return; } this.born(); } return; }
    if (this.paying) this.pay(dt); if ((this.wait -= dt) > 0) return; this.acc += dt; if (this.acc < this.T) return;
    // a step. About to hit something: it leans on it a moment first, long enough to still turn
    const d = this.q.length ? this.q[0] : this.dir, h = this.s[0], n = { x: h.x + d.x, y: h.y + d.y }, hit = this.walled(n.x, n.y) ? 'wall' : (() => { const i = this.at(n.x, n.y); return i > 0 && i < this.s.length - 1 ? 'self' : null; })();
    if (hit) { if (this.q.length) { this.q.shift(); const e = { x: h.x + this.dir.x, y: h.y + this.dir.y }; if (!this.walled(e.x, e.y) && this.at(e.x, e.y) < 0) return; this.dir = d; } this.acc = this.T;
      // nose against the till is never a crash: it pays in, then turns off by itself to whichever side has more room
      if (!h.y && TILL.includes(h.x) && this.dir.y < 0) { if (this.paying) return; const room = x => { let k = 0; while (k < 6 && !this.walled(h.x + x * (k + 1), 0) && this.at(h.x + x * (k + 1), 0) < 0) k++; return k; }, l = room(-1), r = room(1); if (l || r) { this.dir = { x: r >= l ? 1 : -1, y: 0 }; this.stuck = 0; return; } }
      this.stuck += dt; if (this.stuck > .24) this.crash(hit); return; }
    if (this.q.length) this.dir = this.q.shift(); this.stuck = 0; this.acc = Math.max(0, Math.min(this.acc - this.T, .02)); this.tail = this.s[this.s.length - 1]; this.s.unshift(n); let grew = 0;
    const eat = L => { const i = L.findIndex(c => same(c, n)); if (i < 0) return false; const c = L.splice(i, 1)[0]; grew = 1; this.eaten++; this.score += 10; this.o.sfx('coin'); this.fx.burst(7, cx(n.x), cy(n.y), 55, ['#ffce3c', '#fff6b0'], this.r); return c; };
    if (eat(this.coins)) { this.drop(); if (this.coins.length < (this.eaten > 6 ? 3 : 2)) this.drop(); } else eat(this.loose);
    if (this.sheet && same(this.sheet, n)) { this.sheet = null; this.sheetT = 15; this.power = 6.5; this.chain = 0; this.says.say(QM.sheet, '#8fe8ff', .8); this.o.sfx('towel_whoosh'); this.fx.burst(12, cx(n.x), cy(n.y), 70, ['#8fe8ff', '#fff'], this.r); }
    if (!grew) this.s.pop(); const L = this.lint.find(b => same(b, n)); if (L) this.meet(L);
    if (n.y === 0 && TILL.includes(n.x) && this.carry > 0 && !this.paying) this.paying = { n: this.carry, left: this.carry, t: 0 };
  },
  // the quarters go up into the till one after another
  pay(dt) {
    const p = this.paying; if ((p.t -= dt) > 0) return; if (p.left > 0 && this.s.length > 3) { p.left--; p.t = Math.max(.025, .07 - p.n * .002); const e = this.s.pop(); this.fx.add({ x: cx(e.x), y: cy(e.y), vx: (80 - cx(e.x)) * 2.6, vy: (10 - cy(e.y)) * 2.6, life: .38, w: 4, c: '#ffe88a' }); this.o.sfx('coin_drop', { vol: .4 }); return; }
    const pts = this.worth(p.n) - p.n * 10; this.score += pts; this.banks++; this.best = Math.max(this.best, p.n); this.S.bank.push(p.n); this.paying = null; this.tail = this.s[this.s.length - 1]; this.says.num('+' + pts, 80, 34, '#9af08a'); if (this.bask.length < 7 && this.banks % 2 === 0) for (let k = 0; k < 40; k++) { const q = this.free(); if (q.y < 4 || q.y > RO - 3 || q.x < 2 || q.x > CO - 3 || q.y === 9 && q.x > 3 && q.x < 12 || this.bask.some(b => Math.abs(b.x - q.x) + Math.abs(b.y - q.y) < 4)) continue; q.t = 0; this.bask.push(q); break; } if (p.n >= 10) this.says.say(QM.big, '#9af08a', 1.3); this.o.sfx('register'); this.fx.burst(12, 80, 14, 70, ['#9af08a', '#ffce3c'], this.r); this.shake = p.n >= 10 ? .2 : 0;
  },
  crash(why) { const n = this.carry, h = this.s[0]; this.S.crash.push(why + n); this.dead = { t: 0, why }; this.lives--; this.paying = null; this.shake = .3; this.o.sfx(why === 'self' ? 'crunch' : 'thwack'); if (n) this.o.sfx('coin_drop'); this.s.slice(1).forEach((p, i) => { const a = this.r() * 6.283, v = 30 + this.r() * 60; this.roll.push({ x: cx(p.x), y: cy(p.y), vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, i }); }); this.says.say(why === 'self' ? QM.ate : QM.bonk, '#ff9a7a', 1.1, { y: h.y > 7 ? 60 : 130 }); this.overLine = why === 'self' ? QM.overSelf : QM.overWall; this.s = [h]; },
  // the washers: one shakes with its light on, the floor in front is marked, then it walks out over the line and back
  machines(dt) {
    const w = this.wash; if (!w) { if ((this.washT -= dt) <= 0) { this.wash = { c: MACH[Math.floor(this.r() * 6)], t: 0, out: 0, st: 'shake' }; this.o.sfx('washer_thump'); } return; } w.t += dt;
    if (w.st === 'shake' && w.t > 1.8) { const busy = this.s.some(p => p.y < 3 && p.x >= w.c - 1 && p.x < w.c + 3); if (!busy) { w.st = 'out'; w.t = 0; w.out = .01; this.o.sfx('washer_thump'); this.shake = .12; for (const L of [this.coins, this.loose, this.lint]) for (const c of L) if (c.y < 2 && c.x >= w.c && c.x < w.c + 2) { c.y = 2; c.py = 2; } } }
    if (w.st === 'out') { w.out = Math.min(1, w.out + dt * 5); if (w.t > 5) { w.st = 'in'; w.t = 0; } } if (w.st === 'in') { w.out -= dt * 3; if (w.out <= 0) { this.wash = null; this.washT = Math.max(4, 9 - this.banks * .7) + this.r() * 3; } }
  },
  bunnies(dt) {
    const want = Math.min(3, this.banks); if (this.lint.filter(b => !b.gone).length < want && (this.lintT = (this.lintT || 0) - dt) <= 0) { const p = this.free(); this.lint.push({ x: p.x, y: p.y, px: p.x, py: p.y, t: 0, wait: .6, face: 1, born: 0 }); this.lintT = 5; }
    if (this.sheet) { if ((this.sheet.left -= dt) <= 0) { this.sheet = null; this.sheetT = 12; } } else if (this.lint.length && !this.power && (this.sheetT -= dt) <= 0) { this.sheet = Object.assign(this.free(), { left: 9 }); }
    const h = this.s[0]; for (const b of this.lint) { b.t += dt; b.born += dt; if (b.t < b.wait) continue; b.t = 0; b.wait = this.power ? .42 : .62; b.px = b.x; b.py = b.y; const D = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, y]) => { const X = b.x + x, Y = b.y + y; return !this.walled(X, Y) && Y > 0 && this.at(X, Y) < 0 && !this.lint.some(q => q !== b && q.x === X && q.y === Y) && (this.power || Math.abs(X - h.x) + Math.abs(Y - h.y) > 1); }); if (!D.length || !this.power && this.r() < .3) continue; let k = D[Math.floor(this.r() * D.length)]; if (this.power) k = D.sort((p, q) => Math.hypot(b.x + q[0] - h.x, b.y + q[1] - h.y) - Math.hypot(b.x + p[0] - h.x, b.y + p[1] - h.y))[0]; b.x += k[0]; b.y += k[1]; if (k[0]) b.face = k[0]; }
  },
  meet(b) {
    this.lint = this.lint.filter(q => q !== b); this.lintT = 4; const X = cx(b.x), Y = cy(b.y); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; this.fx.add({ x: X, y: Y, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, life: .5, w: 2, grow: 5, fade: 1, c: this.power ? '#bfe0ff' : '#d8d2e0' }); }
    if (this.power) { this.chain++; const n = 50 * this.chain; this.score += n; this.S.poof++; this.says.num('+' + n, X, Y - 12, '#8fe8ff'); this.o.sfx('pop'); return; }
    this.S.bunny++; this.o.sfx('nope'); const k = Math.min(3, this.carry); if (k) this.says.say(QM.bunny, '#e8e0f0', .9, { size: 1, y: 60 }); for (let i = 0; i < k; i++) { const e = this.s.pop(); if (e.y >= 0 && !this.walled(e.x, e.y)) this.loose.push({ x: e.x, y: e.y, left: 7, t: 0 }); } if (this.paying) this.paying.left = Math.min(this.paying.left, this.carry);
  },
  // ---------------------------------------------------------------- the picture
  draw(g) {
    const M = this.M, sh = this.shake > 0 && !this.o.still ? Math.round(Math.sin(this.t * 80) * 1.5) : 0, bl = s => Math.floor(this.t * s) % 2, n = this.paying ? this.paying.n : Math.max(0, this.carry), w = this.wash; g.save(); g.translate(sh, 0); g.drawImage(M.floor, 0, 0);
    // the mat in front of the till
    const on = n > 0; for (const c of TILL) { R(g, OX + c * CE, OY, 10, 10, on ? (bl(3) ? '#7be07a' : '#58b85a') : '#3f7a58'); } R(g, 65, OY + 9, 30, 1, on ? '#d8ffb0' : '#58a06a'); if (on) for (const c of TILL) for (let k = 0; k < 3; k++) R(g, cx(c) - 1 - k, OY + 3 + k, 2 + 2 * k, 1, INK); 
    g.drawImage(M.till, 64, 0); text(g, n ? this.worth(n) : QM.bank, 81, 3, n ? (bl(3) || n < 6 ? '#9af08a' : '#fff') : '#4a9a6a', { align: 'center' });
    for (const c of MACH) { const k = w && w.c === c, sx = k && w.st === 'shake' && !this.o.still ? Math.round(Math.sin(this.t * 60)) : 0, y = k ? Math.round(w.out * 20) : 0; if (k && w.st === 'shake') for (let i = 0; i < 4; i++) for (let j = 0; j < 20; j++) if ((i * 5 + j + Math.floor(this.t * 20)) % 8 < 3) R(g, OX + c * CE + j, OY + i * 5, 1, 5, 'rgba(255,206,60,.45)'); if (y > 0) R(g, OX + c * CE, OY - 1, 20, y + 1, '#4a4560'); if (y > 0) R(g, OX + c * CE + 2, OY + y, 18, 3, 'rgba(12,10,30,.35)'); g.drawImage(M.washer[k ? 1 + Math.floor(this.t * 9) % 3 : (c === 2 || c === 11) ? 1 + Math.floor(this.t * 4 + c) % 3 : 0], OX + c * CE + sx, 1 + y); }
    const coin = (c, a) => { const f = [0, 0, 0, 0, 0, 1, 2, 1][Math.floor(this.t * 8 + c.x * 1.7 + c.y) % 8], y = c.t < .3 ? -((.3 - c.t) * 60) : 0; R(g, cx(c.x) - 3, cy(c.y) + 3, 7, 2, 'rgba(10,20,34,.35)'); put(g, M.gold[f], cx(c.x) - 5, cy(c.y) - 6 + y); if (a) R(g, cx(c.x) + 2, cy(c.y) - 6, 1, 3, '#fff'); };
    for (const c of this.coins) coin(c, Math.floor(this.t * 3 + c.x) % 7 === 0); for (const c of this.loose) if (c.left > 2 || bl(8)) coin(c); if (this.sheet && (this.sheet.left > 2 || bl(8))) { const y = Math.round(Math.sin(this.t * 4) * 1.5); R(g, cx(this.sheet.x) - 4, cy(this.sheet.y) + 4, 9, 2, 'rgba(10,20,34,.35)'); put(g, M.sheet, cx(this.sheet.x) - 5, cy(this.sheet.y) - 5 + y); }
    for (const b of this.lint) { const k = clamp(b.t / .22, 0, 1), x = cx(b.px + (b.x - b.px) * k), y = cy(b.py + (b.y - b.py) * k), hop = b.px !== b.x || b.py !== b.y ? Math.round(Math.sin(k * Math.PI) * 4) : 0, im = (this.power > 0 && (this.power > 1.6 || bl(8)) ? M.scared : M.bunny)[hop > 1 ? 1 : 0]; R(g, x - 4, y + 3, 9, 2, 'rgba(10,20,34,.35)'); g.save(); if (b.face > 0) { g.translate(Math.round(x) * 2 + 0, 0); g.scale(-1, 1); } if (b.born < .4) g.globalAlpha = b.born / .4; put(g, im, x - 5, y - 6 - hop); g.restore(); }
    for (const b of this.bask) { const k = clamp(b.t / 1.3, 0, 1), up = k < .75 ? 0 : (1 - k) * 4 * 50; if (k < 1) { R(g, cx(b.x) - 5, cy(b.y) - 5, 10, 10, bl(8) ? 'rgba(255,206,60,.55)' : 'rgba(12,10,30,.3)'); } if (k >= .75) { if (k >= 1) R(g, cx(b.x) - 5, cy(b.y) + 4, 12, 3, 'rgba(10,20,34,.35)'); put(g, M.basket, cx(b.x) - 6, cy(b.y) - 8 - up); } }
    this.snake(g); for (const c of this.roll) { if (c.t > .6 && bl(16)) continue; put(g, M.silver[c.i % 2], c.x - 4, c.y - 4 - Math.abs(Math.sin(c.t * 9)) * 8 * (1 - c.t)); }
    this.fx.draw(g); g.restore(); this.says.draw(g, 60);
  },
  snake(g) {
    const M = this.M, s = this.s, p = this.dead || this.wait > 0 ? 1 : this.stuck ? 1 : clamp(this.acc / this.T, 0, 1), P = i => { const a = s[i], b = i + 1 < s.length ? s[i + 1] : this.tail; return !b || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1 ? [cx(a.x), cy(a.y)] : [cx(b.x + (a.x - b.x) * p), cy(b.y + (a.y - b.y) * p)]; }, flick = this.power > 0 && (this.power > 1.6 || Math.floor(this.t * 8) % 2);
    for (let i = s.length - 1; i > 0; i--) { const [x, y] = P(i); R(g, x - 4, y + 3, 9, 3, 'rgba(10,20,34,.35)'); } for (let i = s.length - 1; i > 0; i--) { const [x, y] = P(i); put(g, M.silver[i % 2], x - 4, y - 4); if (i < 3) { g.globalAlpha = .55; disc(g, Math.round(x), Math.round(y), 3, '#5fd85a'); g.globalAlpha = 1; } }
    if (this.dead && this.dead.t > .5 && Math.floor(this.t * 12) % 2) return; const [x, y] = P(0), d = this.dir, n = d.x > 0 ? 'r' : d.x < 0 ? 'l' : d.y > 0 ? 'd' : 'u', near = this.coins.concat(this.loose, this.sheet ? [this.sheet] : [], this.power ? this.lint : []).some(c => { const a = (c.x - s[0].x) * d.x + (c.y - s[0].y) * d.y, b = Math.abs((c.x - s[0].x) * d.y) + Math.abs((c.y - s[0].y) * d.x); return a > 0 && a < 3 && b === 0; }), sq = this.stuck ? 2 : 0;
    R(g, x - 5, y + 4, 11, 3, 'rgba(10,20,34,.35)'); if (flick) { disc(g, Math.round(x), Math.round(y), 8, 'rgba(143,232,255,.45)'); } put(g, M.head[n][near && !this.dead || this.stuck ? 1 : 0], x - 7 + d.x * sq, y - 7 + d.y * sq); if (this.stuck || this.dead && this.dead.t < .5) text(g, '!', x, s[0].y ? y - 19 : y + 9, '#fff', { align: 'center', outline: INK });
  },
  after(dt) { this.t += dt; this.fx.step(dt); this.says.step(dt); this.shake = 0; },
  title(g, t) {
    const M = munArt(); for (let r = 0; r < 11; r++) for (let c = 0; c < 14; c++) R(g, c * 12 - 4, r * 12, 12, 12, (r + c) % 2 ? '#2f5560' : '#376370'); R(g, 0, 112, 160, 88, '#122a30'); R(g, 0, 111, 160, 1, '#5fd85a');
    g.save(); g.imageSmoothingEnabled = false; const x = 74 + Math.sin(t * 2) * 5, o = Math.floor(t * 4) % 2; for (let i = 3; i > 0; i--) { const y = 72 + Math.round(Math.sin(t * 5 - i) * 3); R(g, x - i * 19 - 2, y + 11, 22, 4, 'rgba(10,20,34,.35)'); g.drawImage(M.silver[i % 2], Math.round(x - i * 19 - 3), y - 11, 27, 27); } R(g, x - 12, 88, 32, 5, 'rgba(10,20,34,.35)'); g.drawImage(M.head.r[o], Math.round(x) - 15, 46, 45, 45); for (let i = 0; i < 2; i++) g.drawImage(M.gold[[0, 0, 0, 0, 0, 1, 2, 1][Math.floor(t * 8 + i * 3) % 8]], 103 + i * 28, 58 + Math.round(Math.sin(t * 4 + i) * 2), 26, 26); g.restore();
    text(g, 'QUARTER', 80, 8, '#d8ffb0', { align: 'center', size: 2, outline: INK, shadow: '#3f9a58' }); text(g, 'MUNCHER', 80, 26, '#ffce3c', { align: 'center', size: 2, outline: INK, shadow: '#a86a10' });
  },
};

// ================================================================================================ BEAT TAP
// Four columns, notes coming down, the game's own three songs. Every note is a hit you can hear: its time was measured from the recording
// (scratchpad/birch/audio/chart.py), so there's no beat grid in here at all. Under it, a dance floor: play well and your tenants turn up and dance.
const BT = { pick: 'PICK A SONG', perfect: 'PERFECT', good: 'GOOD', miss: 'MISS', gerald: 'GERALD LEFT', back: 'GERALD\u2019S BACK', row: ' IN A ROW', end: 'THANK YOU! GOODNIGHT!', boo: '...boo', overBoo: 'They booed politely. That\u2019s worse.', overOk: 'They clapped. Mostly.', overBig: 'Nobody wants to go home.' };
const SONGS = [{ id: 'jazzhop', name: 'JAZZ', stars: 1, bpm: 90, w: 1.1, col: '#58d0f0' }, { id: 'funk', name: 'FUNK', stars: 2, bpm: 106, w: .9, col: '#ff5a8c' }, { id: 'ragtime', name: 'RAGTIME', stars: 3, bpm: 116, w: 1.05, col: '#ffce3c' }];
// milliseconds since the note before, the column (a to d), and for a held note how long, then z
const CHART = {
  funk: '299a564c282c566b278c574a563c287c565b280c566b564d284d572c279d568b567d848c285z849a560c289c561b285c294d275a567c279c567b287c566d562b288b567c279b281a287d560b288b567c280b567a566b278b569c283d288c282a564b281b566c287d287c275d569c288c561b282a285b282d561c293c557b572z858a278b284c847c283d285c284a288b274c848c280d291c280d290c280b846b280a288b280d284c281b852b279a569a569c282c563a282b567b571d278d569c280b286a278a289z851c287z849d568a279b288c280d293c299b262a281b284a563b284b566c282d279c286a569b285b564c283d286c279d564c286c563b286a282b281d570c286c562b568z847a291b272c855c278d285c285d282c285b847b282a292b278a284b280c562d289c278b292a278b567z1412c286d',
  jazzhop: '303b684c1063b268c643b674c1090b262c647b691c1063b267c644b676c1087b250a659a673b1072c266d650a682b1074c262d652a687b1061c264d649d689c1073b257a645a687b413c668d253c655a679b1071d265c647d682c407b671a255b656d669c416b663a262b414c236a684b408c667d253c652a687b1072d261c650d676c1077a263b655d683c1065a678b238a1083d682z928b660a1108b659c653d241b690a397c660d255b675c681d1061a272c645b675a420c655d265b645c676d1091a249c655a684b407c664d262c647d682c1074a261b404c252a682b409c666d256c418b234b668z1755c245d',
  ragtime: '305b510c518b512c528b509c514b294c231d521c510b522c514b518d518z1038a285b230c289d231a511b524c282d230c516a515b531c276d226c525d517c518b286a229b519d513c520b515a519a289b223c523d291c221b517a296b222c525d288c221b531b277c225d527c285b232a522b497c529d294c221b295a224b519c515b519c291d224b514c526b519c291d224c510b520c517b296a222c520b513d290z1046a282b225c519b284c234d525a285b219c522d284c224b293a234a287z808d226z739b523a814b223c297d219c279b239a288b222c529d287c223b518a281b232c526d282c225b532a507b517c291d230c290d225a514b523c283d750b286c227d513c294b231a521b273c232d523c291b228a516a288b230c519d290c225b287a222b525z1331c224d',
};
export const readChart = str => { let t = 0; return [...str.matchAll(/(\d+)([abcd])(?:(\d+)z)?/g)].map(m => { t += +m[1]; return { t: t / 1000, c: 'abcd'.indexOf(m[2]), len: m[3] ? +m[3] / 1000 : 0 }; }); };
const COL = ['#ff5a8c', '#ffce3c', '#58d0f0', '#7be07a'], BX = [8, 44, 80, 116], BW = 36, LINE = 140, FALL = 1.35, LEAD = 1.7, PERFECT = .055, GOOD = .125, LATE = .16;
let LAG = 0, LAST = 0, BA = null, WHO = null;      // LAG: how late this phone and this thumb usually are. Learned as you play, never more than a tenth of a second
const FLOOR = [['lonnie', 28], ['dot', 58], ['roni', 90], ['hyunwoo', 118], ['inez', 43], ['rosa', 74], ['feather', 134], ['santiago', 104], ['gerald', 13]];
function beatArt() {
  if (BA) return BA; const A = {};
  A.back = bakeArt(160, 200, (x, B) => {
    B(0, 0, 160, 200, '#150d24'); for (let i = 0; i < 4; i++) { B(BX[i], 0, BW, 158, i % 2 ? '#1f1636' : '#251a42'); B(BX[i], 0, 1, 158, '#33245a'); } B(152, 0, 1, 158, '#33245a'); for (let i = 0; i < 18; i++) { B(1 + (i * 5) % 6, i * 9, 1, 1, '#5a4a8a'); B(154 + (i * 3) % 5, i * 9 + 4, 1, 1, '#5a4a8a'); }
    B(0, 158, 160, 42, '#241a3e'); B(0, 158, 160, 1, '#6a4fa8'); B(0, 159, 160, 1, INK);
  });
  A.note = COL.map(c => bakeArt(30, 10, (x, B) => { B(1, 0, 28, 10, INK); B(0, 1, 30, 8, INK); B(1, 1, 28, 8, c); B(2, 1, 26, 2, shade(c, .5)); B(1, 7, 28, 2, shade(c, -.3)); B(12, 4, 6, 2, '#fff'); }));
  A.disc = [0, 1, 2, 3].map(k => bakeArt(41, 41, (x, B) => { disc(x, 20, 20, 19, INK); disc(x, 20, 20, 18, '#2a2438'); for (const r of [16, 13, 10]) { disc(x, 20, 20, r, '#3a3350'); disc(x, 20, 20, r - 1, '#2a2438'); } for (let i = 8; i < 18; i++) { const a = k * .785 + .4; for (const s of [0, Math.PI]) B(Math.round(20 + Math.cos(a + s) * i), Math.round(20 + Math.sin(a + s) * i), 2, 2, '#6a628a'); } }));
  A.speaker = [0, 1].map(k => bakeArt(9, 24, (x, B) => { B(0, 0, 9, 24, INK); B(1, 1, 7, 22, '#4a3f78'); disc(x, 4, 6, 2, INK); disc(x, 4, 6, 1, '#c8c4d8'); disc(x, 4, 15, 3 + 0, INK); disc(x, 4, 15, k ? 3 : 2, k ? '#ff9ac0' : '#8a80b8'); B(4, 15, 1, 1, '#fff'); }));
  return (BA = A);
}
const pic = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; }), at = p => new URL('../../assets/' + p, import.meta.url).href;
export const BEAT = {
  id: 'beat', name: 'Beat Tap', how: 'Tap when it hits the line.', pads: COL.map(color => ({ color })), song: true, sounds: ['tick', 'nope', 'cheer', 'record_scratch', 'rimshot'], score: 0, over: false, titleY: 118, overSecs: 1.4, overSound: 'cheer', overLine: '', clock: null,
  look: { body: '#6a3fb0', trim: '#58d0f0', sign: '#20123e', letters: '#fff4b0', glow: '#ff5a8c', art(g, w, h, on) { for (let i = 0; i < w; i += 5) { const q = 1 + Math.round((Math.sin(i * 1.7) + 1) * h * .07); g.fillStyle = on ? COL[Math.floor(i / 5) % 4] : '#3a2f58'; g.fillRect(i, h - q, 3, q); } } },
  // the dancers are the game's own people. If their sheets aren't there the floor's just empty
  async load() { if (WHO) return; const S = await Promise.all(['bits_people', 'town'].map(async n => { try { const [j, i] = await Promise.all([fetch(at('sprites/' + n + '.json')).then(r => r.json()), pic(at('sprites/' + n + '.png'))]); return i && { j, i }; } catch (e) { return null; } })); WHO = {}; for (const [n] of FLOOR) for (const s of S) { const a = s && (s.j.anims[n + '_dance'] || s.j.anims[n + '_walk_down']); if (a && !WHO[n]) WHO[n] = { img: s.i, hop: !s.j.anims[n + '_dance'], f: a.frames.map(k => s.j.frames[k]) }; } },
  start(ctx, w, h, o) { Object.assign(this, { A: beatArt(), o, r: o.rnd, t: 0, score: 0, over: false, clock: null, st: 'pick', sel: LAST, N: [], n: 0, combo: 0, top: 0, crowd: .34, fx: new Bits(), says: new Says(), judge: null, lit: [0, 0, 0, 0], held: {}, now: -9, s: null, going: null, gerald: true, gT: 9, D: FLOOR.map(() => ({ on: 0 })), S: { perfect: 0, good: 0, miss: 0, stray: 0, err: [] }, zero: 0, overLine: '', overSound: 'cheer', done: 0 }); if (o.set && o.set.song != null) this.pick(+o.set.song); },
  report() { if (!this.S) return ''; const e = this.S.err, m = e.reduce((a, b) => a + b, 0) / (e.length || 1); return `perfect ${this.S.perfect} good ${this.S.good} miss ${this.S.miss} stray ${this.S.stray} best run ${this.top} crowd ${this.crowd.toFixed(2)} late ${(m * 1000).toFixed(0)} ms, learned ${(LAG * 1000).toFixed(0)}`; },
  pick(i) { this.sel = LAST = i; const s = SONGS[i]; if (this.o.board) this.o.board(s.id); this.song_ = s; this.st = 'load'; this.t0 = this.t; this.N = readChart(CHART[s.id]); this.end = this.N[this.N.length - 1].t + this.N[this.N.length - 1].len; this.s = this.o.song('assets/music/music-' + s.id + '.mp3'); let ok = !!this.o.test; this.ready = () => ok; Promise.resolve(this.s.ready).then(() => { ok = true; }); this.o.sfx('record_scratch', { vol: .4 }); },
  touch(kind, x, y, pad, id) {
    if (this.st === 'pick') { if (kind === 'down' && this.t > .3) this.pick(clamp(Math.floor(x / 53.4), 0, 2)); return; } if (this.st !== 'play') return;
    if (kind === 'down') this.tap(clamp(pad < 0 ? Math.floor((x - 8) / BW) : pad, 0, 3), id); else if (kind === 'up') { const n = this.held[id]; delete this.held[id]; if (n && n.on) this.letGo(n); }
  },
  key(k, on) { const i = ['left', 'down', 'up', 'right'].indexOf(k); if (i >= 0) this.touch(on ? 'down' : 'up', 0, 230, i, 'k' + i); },
  mult() { return (1 + Math.min(this.combo, 40) * .05) * this.song_.w; },
  tap(c, id) {
    this.lit[c] = .14; const T = this.now - LAG; let b = null; for (let i = this.n; i < this.N.length && this.N[i].t < T + LATE; i++) { const q = this.N[i]; if (q.c === c && !q.hit && !q.gone && Math.abs(q.t - T) < LATE && (!b || Math.abs(q.t - T) < Math.abs(b.t - T))) b = q; }
    // a tap at nothing: only counts if something's coming down that you could have been waiting for
    if (!b || Math.abs(b.t - T) > GOOD) { this.S.stray++; if (this.now > 0) { this.combo = 0; this.crowd = Math.max(0, this.crowd - .012); this.say(BT.miss, '#ff7a8a'); this.o.sfx('nope', { vol: .25 }); } return; }
    const e = T - b.t, p = Math.abs(e) <= PERFECT; b.hit = true; b.p = p; this.S.err.push(e); LAG = clamp(LAG + clamp(e, -.08, .08) * .05, -.03, .1); this.combo++; this.top = Math.max(this.top, this.combo); this.S[p ? 'perfect' : 'good']++; this.score += Math.round((p ? 100 : 60) * this.mult()); this.crowd = Math.min(1, this.crowd + (p ? .017 : .01)); this.say(p ? BT.perfect : BT.good, p ? '#9af08a' : '#ffce3c');
    this.fx.burst(p ? 11 : 6, BX[c] + 18, LINE, p ? 85 : 55, [COL[c], '#fff'], this.r); if (b.len) { b.on = true; this.held[id] = b; } if (this.combo % 25 === 0) { this.says.say(this.combo + BT.row, '#ffce3c', 1.2, { size: 1, y: 44 }); this.o.sfx('cheer', { vol: .5 }); }
  },
  letGo(n) { n.on = false; n.gone = true; const f = clamp((this.now - LAG - n.t) / n.len, 0, 1); if (f > .8) { this.score += Math.round(100 * this.mult()); this.fx.burst(9, BX[n.c] + 18, LINE, 70, ['#fff', COL[n.c]], this.r); this.say(BT.perfect, '#9af08a'); } },
  say(s, col) { this.judge = { s, col, t: 0 }; },
  lose(n) { n.gone = true; this.S.miss++; this.combo = 0; this.crowd = Math.max(0, this.crowd - .026); this.say(BT.miss, '#ff7a8a'); if (this.gerald && this.D[8].on > .5) { this.gerald = false; this.gT = 0; this.says.say(BT.gerald, '#e8c8a0', 1.1, { size: 1, y: 30 }); } },
  step(dt) {
    this.t += dt; this.fx.step(dt); this.says.step(dt); if (this.judge && (this.judge.t += dt) > .45) this.judge = null; for (let i = 0; i < 4; i++) this.lit[i] = Math.max(0, this.lit[i] - dt); this.gT += dt;
    if (this.st === 'pick') { if (this.t > 9) this.pick(this.sel); return; } if (this.st === 'load') { if (this.ready() && this.t - this.t0 > .5 || this.t - this.t0 > 6) { this.st = 'play'; this.now = -LEAD; } return; }
    // the notes go by the song, never by the clock on the wall: a small pull toward what's coming out of the speaker, or a jump if it's far off
    const s = this.s; this.now += dt; if (this.now >= 0 && !this.going && !s.on) { s.play(Math.max(0, this.now)); this.going = s; } if (this.going === s && s.on) { const q = s.time(), e = q - this.now; if (Math.abs(e) > .3) this.now = q; else if (e < -.03) this.now -= Math.min(-e, dt * .5); else this.now += clamp(e * .12, -.004, .004); }      // (headphones start late: the notes slow down a hair till the song's caught up)
    this.clock = Math.max(0, this.end + .6 - this.now); const T = this.now - LAG, L = this.N; while (this.n < L.length && (L[this.n].gone || L[this.n].hit && !L[this.n].on)) this.n++;
    for (let i = this.n; i < L.length && L[i].t < T; i++) { const q = L[i]; if (!q.hit && !q.gone && T - q.t > LATE) this.lose(q); if (q.on) { this.score += 120 * dt * this.mult(); if (this.r() < dt * 22) this.fx.add({ x: BX[q.c] + 8 + this.r() * 20, y: LINE, vy: -50 - this.r() * 40, life: .35, c: COL[q.c] }); if (T >= q.t + q.len) this.letGo(q); } }
    if (!this.gerald && this.combo >= 10) { this.gerald = true; this.gT = 0; this.says.say(BT.back, '#9af08a', 1, { size: 1, y: 30 }); }
    const want = Math.round(this.crowd * 9.4); this.D.forEach((d, i) => { const on = i === 8 ? this.gerald && want >= 4 : i < want; d.on = clamp(d.on + (on ? dt : -dt) * 1.6, 0, 1); });
    this.zero = this.crowd <= 0 && this.now > 15 ? this.zero + dt : 0; if (this.zero > 1.2) { s.pause(); this.over = true; this.boo = true; this.overLine = BT.overBoo; this.overSound = 'nope'; this.says.say(BT.boo, '#c8b8e8', 3); return; }
    if (this.now > this.end + .9 && !this.done) { this.done = this.t; this.score += Math.round(this.crowd * 3000); this.says.say(BT.end, '#ffce3c', 2, { size: 1, y: 60 }); this.o.sfx('cheer'); if (!this.o.still) for (let i = 0; i < 34; i++) this.fx.add({ x: this.r() * 160, y: 60 + this.r() * 40, vx: this.r() * 60 - 30, vy: -60 - this.r() * 50, g: 120, life: 1.3, w: 2, c: COL[i % 4] }); } if (this.done && this.t - this.done > 1.8) { this.overLine = this.crowd > .8 ? BT.overBig : BT.overOk; this.over = true; }
  },
  get beat() { const s = this.song_; return s ? Math.max(0, this.now - .3) * s.bpm / 60 : this.t * 1.5; },
  // ---------------------------------------------------------------- the picture
  draw(g) {
    const A = this.A; g.drawImage(A.back, 0, 0); if (this.st === 'pick' || this.st === 'load') return this.records(g); const T = this.now, bt = this.beat, pulse = this.now > 0 && !this.over && !this.o.still ? Math.max(0, 1 - (bt % 1) * 2.2) : 0, Y = t => LINE - (t - T) / FALL * (LINE + 8);
    for (let i = 0; i < 4; i++) if (this.lit[i] > 0) { g.globalAlpha = this.lit[i] / .14 * .4; for (let j = 0; j < 7; j++) { g.globalAlpha = this.lit[i] / .14 * .06 * (j + 1); R(g, BX[i] + 1, j * 22, BW - 1, 22, COL[i]); } g.globalAlpha = 1; }
    R(g, 8, LINE - 1, 145, 3, INK); R(g, 8, LINE, 145, 1, pulse > .3 ? '#fff' : '#c08bff'); for (let i = 0; i < 4; i++) { const on = this.lit[i] > 0, x = BX[i] + 3; R(g, x, LINE - 6, 31, 13, INK); R(g, x + 1, LINE - 5, 29, 11, on ? COL[i] : shade(COL[i], -.62)); R(g, x + 3, LINE - 3, 25, 7, on ? '#fff' : '#1a1230'); }
    // the count and the verdict sit behind the notes, never over one
    if (this.combo > 3 && !this.done) { const s = String(this.combo), k = this.judge && this.judge.t < .07 ? 2 : 0; text(g, s, 80, 68 - k, '#fff', { align: 'center', size: 2, outline: INK }); }
    if (this.judge) text(g, this.judge.s, 80, 92 - Math.min(4, this.judge.t * 40), this.judge.col, { align: 'center', outline: INK });
    for (let i = this.N.length - 1; i >= this.n; i--) { const n = this.N[i]; if (n.gone && !n.on || n.hit && !n.on) { continue; } const y = n.on ? LINE : Y(n.t); if (y < -14 && !n.len) continue; if (y > 156) continue; const x = BX[n.c] + 3; if (n.len) { const y1 = Math.max(-10, Y(n.t + n.len)); if (y1 < y) { R(g, x + 8, y1, 14, y - y1, INK); R(g, x + 9, y1, 12, y - y1, shade(COL[n.c], n.on ? .3 : -.25)); R(g, x + 11, y1, 2, y - y1, shade(COL[n.c], .5)); R(g, x + 5, y1 - 1, 20, 3, INK); R(g, x + 6, y1, 18, 1, COL[n.c]); } } if (y > -10) put(g, A.note[n.c], x, y - 5); }
    this.floor(g, bt, pulse); this.fx.draw(g);
    if (this.now < -.35 && this.now > -LEAD) text(g, this.now < -1 ? '2' : '1', 80, 60, '#fff4b0', { align: 'center', size: 3, outline: INK });
    this.says.draw(g, 44);
  },
  floor(g, bt, pulse) {
    const b = this.o.still ? 0 : Math.floor(bt), full = this.crowd; for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) { const on = (c * 3 + r * 5 + b * 7) % 5 < 1 + full * 2.4; R(g, 10 + c * 14, 170 + r * 10, 13, 9, on ? shade(COL[(c + r + b) % 4], -.35 + pulse * .25) : '#33265a'); } R(g, 9, 169, 141, 1, '#6a4fa8');
    for (const x of [0, 151]) g.drawImage(this.A.speaker[pulse > .5 ? 1 : 0], x, 172); 
    if (full > .75) for (const [x, d] of [[30, 1], [130, -1]]) { const a = Math.sin(this.t * 1.3 + x) * 14; for (let i = 0; i < 20; i++) R(g, x + d * a * i / 20 - i * .5, 160 + i * 2, 2 + i, 2, 'rgba(255,240,180,.07)'); }
    const W = WHO || {}; for (const row of [0, 1]) FLOOR.forEach(([n, x], i) => { const d = this.D[i], w = W[n], back = i > 3 && i < 8 && i !== 6; if ((back ? 0 : 1) !== row || !w || d.on <= .02) return; const L = x < 80 ? -1 : 1, off = (1 - d.on) * (L < 0 ? -(x + 20) : 180 - x), going = d.on < 1, two = Math.floor(bt * 2), f = this.boo ? 0 : going ? Math.floor(this.t * 8) % w.f.length : w.hop ? [1, 0, 3, 0][two % 4] % w.f.length : two % w.f.length, hop = !this.boo && w.hop && !going && bt % 1 < .5 ? Math.round(Math.sin(bt % 1 * 2 * Math.PI) * 3) : 0, F = w.f[f], y = back ? 185 : 197; R(g, x + off - 5, y - 1, 11, 2, 'rgba(10,6,24,.4)'); g.drawImage(w.img, F[0], F[1], F[2], F[3], Math.round(x + off) - 12, y - F[3] + 1 - hop, F[2], F[3]); });
    // how the room's doing
    R(g, 8, 160, 145, 5, INK); R(g, 9, 161, 143, 3, '#33265a'); R(g, 9, 161, 143 * full, 3, full > .7 ? '#7be07a' : full > .25 ? '#ffce3c' : Math.floor(this.t * 6) % 2 ? '#ff5a6a' : '#a83a4a');
  },
  records(g) {
    R(g, 0, 0, 160, 200, '#1a1030'); for (let i = 0; i < 10; i++) R(g, 0, i * 20, 160, 10, '#1f1438'); text(g, BT.pick, 80, 24, '#fff4b0', { align: 'center', size: 2, outline: INK }); const k = Math.floor(this.t * 8);
    SONGS.forEach((s, i) => { const x = 27 + i * 53, go = this.st === 'load', me = this.sel === i, y = 86 + (go && me ? 0 : Math.round(Math.sin(this.t * 3 + i * 1.4) * 2)); if (go && !me) return; R(g, x - 23, 57, 47, 88, INK); R(g, x - 22, 58, 45, 86, shade(s.col, -.55)); R(g, x - 22, 58, 45, 2, s.col); g.drawImage(this.A.disc[go || me ? k % 4 : (k >> 2) % 4], x - 20, y - 20); disc(g, x, y, 7, s.col); disc(g, x, y, 1, INK); text(g, s.name, x + 1, 114, '#fff', { align: 'center', outline: INK }); for (let j = 0; j < 3; j++) text(g, '\u2605', x - 9 + j * 10, 128, j < s.stars ? '#ffce3c' : shade(s.col, -.75), { align: 'center' });  const b = this.o.board && this.o.board(s.id, true); if (b) { text(g, b.name, x + 1, 149, '#ff9ac0', { align: 'center' }); text(g, String(b.score).replace(/(\d)(?=(\d{3})+$)/g, '$1,'), x + 1, 159, '#fff', { align: 'center' }); } });
  },
  after(dt) { this.t += dt; this.fx.step(dt); this.says.step(dt); },
  title(g, t) {
    const A = beatArt(); R(g, 0, 0, 160, 200, '#150d24'); for (let i = 0; i < 4; i++) { R(g, BX[i], 0, BW, 112, i % 2 ? '#1f1636' : '#251a42'); const y = ((t * 62 + [10, 74, 38, 96][i]) % 150) - 12; if (y < 98) g.drawImage(A.note[i], BX[i] + 3, Math.round(y)); } R(g, 8, 100, 145, 3, '#c08bff'); for (let i = 0; i < 4; i++) { const h = (t * 62 + [10, 74, 38, 96][i]) % 150 - 12 > 92 && (t * 62 + [10, 74, 38, 96][i]) % 150 - 12 < 112; R(g, BX[i] + 3, 96, 31, 11, INK); R(g, BX[i] + 4, 97, 29, 9, h ? '#fff' : shade(COL[i], -.4)); } R(g, 0, 111, 160, 89, '#150d24'); R(g, 0, 111, 160, 1, '#6a4fa8');
    R(g, 27, 28, 106, 38, INK); R(g, 28, 29, 104, 36, '#6a3fb0'); R(g, 30, 31, 100, 32, '#20123e'); for (let i = 0; i < 12; i++) for (const y of [29, 63]) R(g, 32 + i * 8.6, y, 2, 2, (i + Math.floor(t * 4)) % 2 ? '#ffce3c' : '#8a5a10');
    text(g, 'BEAT TAP', 80, 34, '#fff4b0', { align: 'center', size: 3, sx: 2, outline: INK, shadow: '#ff5a8c' });
  },
};
