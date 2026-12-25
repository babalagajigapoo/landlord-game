// Three of the seven machines behind Suds City: Claw Grab, Space Siege and Counter Brawler (Kelly's own from the first game, deeper), and the plush
// that hang on the prize wall. The cabinet around them is shell.js. All drawn here, dot by dot. Rafferty 2026-12-24.
import { W, H, INK, text, textW, shade } from './shell.js';

// ---------------------------------------------------------------- little drawings. art(w, h, f): f gets R (a box) and E (a round one), in dots; a dark line goes round the whole thing
const D = '#342438';
export function art(w, h, f, line = D) {
  const c = document.createElement('canvas'); c.width = w + 2; c.height = h + 2; const x = c.getContext('2d', { willReadFrequently: true });
  const R = (a, b, i, j, col) => { x.fillStyle = col; x.fillRect(Math.round(a) + 1, Math.round(b) + 1, Math.round(i), Math.round(j)); };
  const E = (cx, cy, rx, ry, col) => { for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++) { const k = 1 - ((j + .5 - cy) / ry) ** 2; if (k <= 0) continue; const q = Math.sqrt(k) * rx, a = Math.round(cx - q), b = Math.round(cx + q); if (b > a) R(a, j, b - a, 1, col); } };
  f(R, E, x); if (!line) return c;
  const m = x.getImageData(0, 0, w + 2, h + 2).data, on = (i, j) => i >= 0 && j >= 0 && i < w + 2 && j < h + 2 && m[(j * (w + 2) + i) * 4 + 3] > 0; x.fillStyle = line;
  for (let j = 0; j < h + 2; j++) for (let i = 0; i < w + 2; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) x.fillRect(i, j, 1, 1); return c;
}
const kept = new Map(), once = (k, f) => { let c = kept.get(k); if (!c) kept.set(k, c = f()); return c; };
const put = (g, c, x, y) => g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height));      // bottom-middle at x, y
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ez = t => t * t * (3 - 2 * t);
const bits = (L, dt) => { for (const p of L) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g == null ? 160 : p.g) * dt; p.t -= dt; } return L.filter(p => p.t > 0); };
const drawBits = (g, L) => { for (const p of L) { g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), p.s || 1, p.s || 1); } };
// one message at a time, in the middle: the newest one
const say = (G, s, c = '#ffce3c', t = .9, y) => { G.msg = { s, c, t, t0: t, y }; };
const drawSay = (g, G, y, still) => { const m = G.msg; if (!m || m.t <= 0) return; const up = still ? 0 : Math.round(Math.max(0, (m.t0 - m.t - .1)) * -6), big = textW(m.s, { size: 2 }) < 150; text(g, m.s, 80, (m.y || y) + Math.max(-8, up), m.c, { align: 'center', size: big ? 2 : 1, outline: '#140c26' }); };

// ---------------------------------------------------------------- the plush. 12 by 14 or so, button eyes and a stitch down the middle
const PL = {
  dot: { skin: '#f6d2b4', top: '#7f9a5c', hair: '#e8e4ec', hat: '#d8403c' }, gerald: { skin: '#f8dcc0', top: '#d8a838', hair: null, shades: 1 }, roni: { skin: '#fbe0cc', top: '#6a4ab0', hair: '#d85a30' }, lonnie: { skin: '#8a5a3c', top: '#f2eee4', hair: '#2a2230', hat: '#2ab4c8' }, feather: { skin: '#c08c64', top: '#3a3444', hair: '#231c30', bit: '#ff7ac0' },
  inez: { skin: '#dca074', top: '#f0fafa', hair: '#46291e', apron: '#7ac4d8' }, doug: { skin: '#ecc0a0', top: '#6f7a44', hair: '#b4b4be' }, gold: { skin: '#ffe27a', top: '#e0a828', hair: '#fff0b0', bun: 1, specs: '#a8741c' }
};
export const PLUSH = ['dot', 'gerald', 'roni', 'lonnie', 'feather', 'inez', 'doug', 'raccoon', 'ferret', 'gold'];
export const plush = id => once('p' + id, () => art(12, 14, (R, E) => {
  if (id === 'raccoon') { R(1, 0, 3, 3, '#6a6878'); R(8, 0, 3, 3, '#6a6878'); E(6, 5, 6, 4.4, '#8e8c9c'); R(1, 4, 4, 3, '#3a3648'); R(7, 4, 4, 3, '#3a3648'); R(3, 5, 1, 1, '#fff'); R(8, 5, 1, 1, '#fff'); R(4, 6, 4, 3, '#e8e6ee'); R(5, 6, 2, 1, D); E(6, 11, 4, 3, '#8e8c9c'); R(4, 10, 4, 3, '#c8c6d2'); R(2, 13, 3, 1, '#3a3648'); R(7, 13, 3, 1, '#3a3648'); return; }
  if (id === 'ferret') { R(2, 0, 2, 2, '#a87848'); R(8, 0, 2, 2, '#a87848'); E(6, 4, 5, 3.6, '#f0dcb8'); R(2, 3, 8, 2, '#8a5c34'); R(3, 4, 1, 1, '#fff'); R(8, 4, 1, 1, '#fff'); R(5, 5, 2, 1, '#e88a9a'); R(3, 7, 6, 6, '#c89458'); R(5, 7, 2, 6, '#f0dcb8'); R(2, 13, 3, 1, '#8a5c34'); R(7, 13, 3, 1, '#8a5c34'); return; }
  const p = PL[id]; R(3, 8, 6, 5, p.top); R(1, 9, 2, 2, p.top); R(9, 9, 2, 2, p.top); R(1, 11, 2, 1, p.skin); R(9, 11, 2, 1, p.skin); R(3, 13, 2, 1, shade(p.top, -.4)); R(7, 13, 2, 1, shade(p.top, -.4)); if (p.apron) R(4, 10, 4, 3, p.apron);
  R(2, 1, 8, 7, p.skin); R(1, 3, 10, 4, p.skin); if (p.hair) { R(2, 0, 8, 2, p.hair); R(1, 1, 10, 2, p.hair); R(1, 3, 1, 3, p.hair); R(10, 3, 1, 3, p.hair); if (id === 'feather' || id === 'inez') { R(0, 3, 2, 5, p.hair); R(10, 3, 2, 5, p.hair); } } if (p.bit) R(9, 1, 2, 3, p.bit); if (p.bun) R(4, -1, 4, 2, p.hair); if (p.hat) { R(2, 0, 8, 2, p.hat); R(1, 2, 11, 1, shade(p.hat, -.25)); }
  if (p.shades) R(2, 4, 8, 2, D); else { R(3, 4, 2, 2, D); R(7, 4, 2, 2, D); R(3, 4, 1, 1, '#fff'); R(7, 4, 1, 1, '#fff'); } if (p.specs) { R(5, 4, 2, 1, p.specs); R(2, 4, 1, 1, p.specs); R(9, 4, 1, 1, p.specs); } R(2, 6, 1, 1, '#f09a9a'); R(9, 6, 1, 1, '#f09a9a'); R(5, 6, 2, 1, shade(p.skin, -.45)); R(6, 9, 1, 3, shade(p.top, -.22));
}));

// ================================================================ CLAW GRAB. Two taps: one stops it sideways, one stops it front to back. A light on the pile shows
// where it will come down. A bad grab wobbles and slips, a dead-center one always holds and you keep your coin. How strong the claw is, is the owner's choice
const HOLD = { fair: .8, tight: .62, vinny: .44 }, BACK = 98, FRONT = 168, zy = z => BACK + z * (FRONT - BACK);
const WORTH = { raccoon: 150, ferret: 200, gold: 500 }, worth = id => WORTH[id] || 100;
const clawArt = open => once('claw' + open, () => art(19, 14, R => {
  R(7, 0, 5, 4, '#c4cad8'); R(6, 3, 7, 3, '#8f96aa'); R(7, 0, 2, 3, '#f0f4fa'); const o = [0, 1, 3][open], C = '#d8dce8', S = '#9aa2b4';
  for (const s of [-1, 1]) { const m = (x, y, w, h, c) => R(s < 0 ? x : 19 - x - w, y, w, h, c); m(4 + o, 5, 3, 2, C); m(2 + o, 7, 2, 3, C); m(2 + o, 10, 2, 2, S); m(3 + o, 12, 2, 1, S); m(4 + o, 13, 2, 1, S); } R(9, 6, 1, 5, S);
}));
export const claw = {
  id: 'claw', name: 'Claw Grab', how: 'Tap to stop the claw. Tap again to drop it.', pads: [{ label: 'DROP', color: '#ff7ab0' }], overLine: '', overSound: 'reel_stop', overSecs: .7,
  look: { body: '#e0689c', trim: '#ffe08a', sign: '#5a1a4a', glow: '#ff7ab0', letters: '#fff4c8' }, sounds: ['reel_stop', 'coin_drop', 'pop', 'slot_payout', 'set_down', 'tick'], score: 0, over: false, lives: 5,
  start(c, w, h, o) {
    this.o = o; this.grip = HOLD[o.set.claw] || HOLD.fair; this.score = 0; this.over = false; this.lives = 5; this.t = 0; this.st = 'x'; this.x = 24; this.z = .5; this.dir = 1; this.drop = 0; this.go = 0; this.run = 0; this.won = []; this.held = null; this.msg = null; this.bits = []; this.close = 0; this.n = 0;
    this.P = []; this.golds = 0; for (let i = 0; i < 15; i++) this.P.push(this.fresh(i % 4)); this.last = null;
  },
  // somewhere with a bit of room round it, in one of three rows
  fresh(row, back) {
    const r = this.o.rnd; let id = r() < .035 && !this.golds ? 'gold' : r() < .1 ? 'ferret' : r() < .2 ? 'raccoon' : PLUSH[Math.floor(r() * 7)]; if (id === 'gold') this.golds++; if (this.P.filter(p => p.id === id).length > 1) { const n = q => this.P.filter(p => p.id === q).length; id = PLUSH.slice(0, 7).reduce((a, q) => n(q) < n(a) ? q : a); }
    let b = null, bd = -1; for (let i = 0; i < 14; i++) { const x = 22 + r() * 116, z = clamp((row == null ? Math.floor(r() * 4) : row) * .28 + .04 + r() * .1, 0, 1); let d = 99; for (const q of this.P) d = Math.min(d, Math.hypot(q.x - x, (q.z - z) * 80)); if (x < 46 && z > .6) d -= 40; if (d > bd) { bd = d; b = { x, z }; } } return { id, x: b.x, z: b.z, pop: back ? .4 : 0, tilt: Math.floor(r() * 3) - 1 };
  },
  under() { let b = null, bd = 1; for (const p of this.P) { const d = Math.hypot((this.x - p.x) / 13, (this.z - p.z) / .23); if (d < bd) { bd = d; b = p; } } return b && { p: b, d: bd }; },
  touch(kind) {
    if (kind !== 'down') return; if (this.st === 'x') { this.st = 'z'; this.z = 0; this.dir = 1; this.o.sfx('tick'); }
    else if (this.st === 'z') { this.st = 'down'; this.go = 0; this.hit = this.under(); this.o.sfx('reel_stop', { vol: .6 }); }
  },
  step(dt) {
    this.t += dt; if (this.msg) this.msg.t -= dt; this.bits = bits(this.bits, dt); for (const p of this.P) if (p.pop > 0) p.pop -= dt; const fast = 1 + Math.min(.7, this.n * .055);
    if (this.st === 'x') { this.x += this.dir * 58 * fast * dt; if (this.x > 138) { this.x = 138; this.dir = -1; } if (this.x < 22) { this.x = 22; this.dir = 1; } }
    else if (this.st === 'z') { this.z += this.dir * .72 * fast * dt; if (this.z > 1) { this.z = 1; this.dir = -1; } if (this.z < 0) { this.z = 0; this.dir = 1; } }
    else if (this.st === 'down') { this.go += dt / .55; this.drop = ez(Math.min(1, this.go)); if (this.go >= 1) { this.st = 'grab'; this.go = 0; } }
    else if (this.st === 'grab') { this.go += dt / .28; this.close = Math.min(2, Math.floor(this.go * 3)); if (this.go >= 1) { this.close = 2; this.st = 'up'; this.go = 0; const h = this.hit; if (h) { this.held = h.p; this.P = this.P.filter(q => q !== h.p); this.slip = h.d > this.grip ? lerp(.85, .3, (h.d - this.grip) / (1 - this.grip)) : 0; this.good = h.d < .3; this.o.sfx('pop'); } else { say(this, 'MISSED', '#b8b0dc'); this.o.sfx('tick'); } } }
    else if (this.st === 'up') { this.go += dt / .85; this.drop = 1 - ez(Math.min(1, this.go)); if (this.held && this.slip && this.go > this.slip) this.lose(); if (this.go >= 1) { this.drop = 0; this.st = this.held ? 'carry' : 'home'; this.go = 0; this.fx = this.x; this.fz = this.z; } }
    else if (this.st === 'carry') { this.go += dt / 1; const k = ez(Math.min(1, this.go)); this.x = lerp(this.fx, 24, k); this.z = lerp(this.fz, 1, k); if (this.go >= 1) { this.st = 'fall'; this.go = 0; this.close = 0; this.fall = { id: this.held.id, y: 0 }; this.held = null; this.o.sfx('set_down'); } }
    else if (this.st === 'fall') { this.fall.y += dt * 170; if (this.fall.y > 90) { this.win(this.fall.id); this.fall = null; this.next(true); } }
    else if (this.st === 'home') { this.close = 0; this.go += dt / .5; if (this.go >= 1) this.next(false); }
    if (this.lost) { this.lost.v += 260 * dt; this.lost.y += this.lost.v * dt; if (this.lost.y >= zy(this.lost.z)) { this.P.push({ id: this.lost.id, x: this.lost.x, z: this.lost.z, pop: .3, tilt: 1 }); this.o.sfx('set_down', { vol: .6 }); this.lost = null; } }
  },
  lose() { const p = this.held; this.held = null; this.close = 1; this.lost = { id: p.id, x: clamp(this.x + (this.o.rnd() * 14 - 7), 24, 136), z: clamp(this.z + (this.o.rnd() * .24 - .12), 0, 1), y: this.cy() + 20, v: 0 }; if (p.id === 'dot') say(this, 'I WAS NEARLY FREE', '#fff', 1.5); else say(this, 'SLIPPED!', '#ff9ac0'); this.run = 0; },
  win(id) {
    const k = worth(id) + (this.good ? 50 : 0) + this.run * 25; this.score += k; this.run++; this.won.push(id); this.o.sfx(id === 'gold' ? 'jackpot' : 'slot_payout', { vol: .7 }); say(this, this.good ? 'DEAD CENTER' : '+' + k, id === 'gold' ? '#fff0a8' : this.good ? '#8df0a0' : '#ffce3c', 1.1); this.plus = this.good ? { k, t: 1.1 } : null;
    for (let i = 0; i < 16; i++) this.bits.push({ x: 24, y: 172, vx: this.o.rnd() * 90 - 30, vy: -50 - this.o.rnd() * 70, t: .8, s: 1 + i % 2, c: ['#ffce3c', '#ff7ab0', '#7af0ff'][i % 3] });
  },
  next(won) { this.n++; if (!(won && this.good)) this.lives--; this.good = false; if (!won) this.run = 0; if (this.lives <= 0) { this.over = true; return; } while (this.P.length < 15) this.P.push(this.fresh(null, true)); this.st = 'x'; this.dir = this.x > 80 ? -1 : 1; this.x = clamp(this.x, 22, 138); this.z = .5; this.close = 0; this.hit = null; },
  cy() { const top = 28 + this.z * 8; return top + this.drop * (zy(this.z) - 29 - top); },
  after(dt) { this.t += dt; if (this.msg) this.msg.t -= dt; },
  draw(g) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, st = this.o.still, blink = st || this.t % 1 < .5;
    // the inside of the glass box
    R(0, 0, W, H, '#32134a'); for (let i = 0; i < 8; i++) R(i * 20, 16, 10, 74, '#3b1856'); R(0, 14, W, 2, '#ff7ab0'); for (let i = 0; i < 16; i++) R(4 + i * 10, 5 + (i % 2) * 2, 3, 3, (i + (blink ? 0 : 1)) % 2 ? '#ffe08a' : '#a05a8a'); R(0, 88, W, 90, '#7a3a86'); R(0, 88, W, 2, '#a058a8'); for (let j = 0; j < 8; j++) for (let i = 0; i < 14; i++) R((i * 12 + j * 6) % W, 93 + j * 11, 2, 1, '#8c4a98');
    // the way out
    R(8, 150, 32, 26, D); R(10, 152, 28, 24, '#1a0c28'); R(8, 150, 32, 2, '#ffe08a'); text(g, 'OUT', 24, 158, '#6a3a78', { align: 'center' });
    const target = this.st === 'z' || this.st === 'x' ? this.under() : null;
    // the light: a stripe while it goes sideways, a spot once it's coming to the front
    if (this.st === 'x') { g.globalAlpha = .16; R(this.x - 7, 90, 14, 88, '#fff6b0'); g.globalAlpha = 1; } if (['z', 'down', 'grab'].includes(this.st)) { const y = zy(this.z); g.globalAlpha = .22; R(this.x - 1, 90, 2, 88, '#fff6b0'); g.globalAlpha = 1; g.drawImage(once('ring', () => art(22, 9, (R, E) => { E(11, 4.5, 11, 4.5, '#fff6b0'); E(11, 4.5, 8, 3, '#c868b0'); }, null)), Math.round(this.x) - 12, Math.round(y) - 6); }
    const L = this.P.map(p => [p.z, () => { const c = plush(p.id), y = zy(p.z), up = p.pop > 0 && !st ? Math.round(Math.sin(p.pop * 9) * 4) : 0, t = target && target.p === p; g.globalAlpha = .3; R(p.x - 6, y - 1, 12, 2, '#1a0c28'); g.globalAlpha = 1; put(g, c, p.x + p.tilt, y - up); if (t && this.st === 'z') { const q = target.d < .3 ? '#8df0a0' : target.d < this.grip ? '#fff6b0' : '#ff9ac0'; R(p.x - 9, y - 18, 3, 1, q); R(p.x - 9, y - 18, 1, 3, q); R(p.x + 7, y - 18, 3, 1, q); R(p.x + 9, y - 18, 1, 3, q); R(p.x - 9, y, 3, 1, q); R(p.x + 7, y, 3, 1, q); } }]);
    if (this.lost) L.push([this.lost.z + .01, () => put(g, plush(this.lost.id), this.lost.x, this.lost.y)]); const cy = this.cy();
    L.push([this.z + .02, () => {
      const ry = 22 + this.z * 5; R(0, ry - 2, W, 3, '#8f96aa'); R(0, ry - 2, W, 1, '#d8dce8'); R(this.x - 9, ry - 5, 18, 9, D); R(this.x - 8, ry - 4, 16, 7, '#ff7ab0'); R(this.x - 8, ry - 4, 16, 2, '#ffb4d4'); for (let y = ry + 4; y < cy; y += 3) R(this.x - 1, y, 2, 2, '#c8ccd8');
      const sway = this.held && !st ? Math.sin(this.t * 11) * (this.slip ? 2.2 : .7) : 0; if (this.held) put(g, plush(this.held.id), this.x + sway, cy + 29); g.drawImage(clawArt(this.close), Math.round(this.x) - 10, Math.round(cy));
    }]); L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]());
    if (this.fall) { const y = 56 + this.fall.y; g.save(); g.beginPath(); g.rect(0, 0, W, 176); g.clip(); put(g, plush(this.fall.id), 24, Math.min(200, y + 20)); g.restore(); }
    // the front rail, with everything you've won on it
    R(0, 178, W, 22, '#e0689c'); R(0, 178, W, 2, '#ffb4d4'); R(8, 176, 32, 3, D); for (let i = 0; i < Math.min(9, this.won.length); i++) { const c = plush(this.won[this.won.length - 1 - i]); g.drawImage(c, 0, 0, c.width, c.height, 144 - i * 13, 182, 14, 16); } if (!this.n && 'xz'.includes(this.st)) text(g, this.st === 'z' ? 'TAP TO DROP' : 'TAP TO STOP IT', 80, 185, '#fff4c8', { align: 'center', shadow: '#8a2a5a' });
    drawBits(g, this.bits); g.globalAlpha = .07; R(20, 14, 10, 164, '#fff'); R(34, 14, 4, 164, '#fff'); g.globalAlpha = 1; drawSay(g, this, 60, st);
  },
  title(g, t) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }; R(0, 0, W, H, '#2a0f40'); for (let i = 0; i < 8; i++) R(i * 20, 0, 10, 104, '#32134a'); for (let i = 0; i < 16; i++) R(3 + i * 10, 4 + i % 2 * 2, 3, 3, (i + Math.floor(t * 2)) % 2 ? '#ffe08a' : '#a05a8a'); const x = 80 + Math.sin(t * .9) * 40, y = 34; R(0, 16, W, 2, '#8f96aa'); R(x - 1, 18, 2, y - 18, '#c8ccd8');
    g.drawImage(clawArt(0), Math.round(x) - 10, y); put(g, plush('ferret'), x, y + 27); ['gerald', 'raccoon', 'dot', 'inez', 'feather', 'lonnie', 'doug', 'roni'].forEach((p, i) => put(g, plush(p), 12 + i * 19, 100 - (i % 2) * 3)); R(0, 100, W, 100, '#1a0a2a'); R(0, 100, W, 1, '#ff7ab0'); text(g, 'CLAW GRAB', 80, 60, '#fff4c8', { align: 'center', size: 2, shadow: '#ff4a90', outline: '#2a0f40' });
  },
};
export const bots = {
  // somebody who isn't bad at it: a little late or early on every tap
  claw(G, dt, r) { const b = G._b || (G._b = {}); if (G.st === 'x') { if (b.st !== 'x' + G.n) { b.st = 'x' + G.n; b.p = null; b.wait = .4 + r() * .8; b.err = (r() + r() - 1) * 11; } if ((b.wait -= dt) > 0) return; if (!b.p || !G.P.includes(b.p)) b.p = G.P[Math.floor(r() * G.P.length)]; if (Math.abs(G.x - clamp(b.p.x + b.err, 24, 136)) < 1.6) G.touch('down', 80, 230, 0, 1); } else if (G.st === 'z') { if (b.st !== 'z' + G.n) { b.st = 'z' + G.n; b.err = (r() + r() - 1) * .17; b.wait = .15; } if ((b.wait -= dt) > 0) return; if (Math.abs(G.z - clamp((b.p ? b.p.z : .5) + b.err, .02, .98)) < .025) G.touch('down', 80, 230, 0, 1); } },
};

// ================================================================ SPACE SIEGE. Men in suits float down under umbrellas with eviction notices. The five houses along the bottom are your
// lives: a notice that lands turns one's lights off. Slide the ship, it fires by itself. Every third wave the Cedarvale blimp comes, and only its scarf minds being shot
const HX = i => 16 + i * 32, ROOF = 183;
const suit = f => once('suit' + f, () => art(15, 19, (R, E, x) => {
  E(7.5, 5, 7.5, 5, f === 'r' ? '#a83a5a' : '#4a4668'); x.clearRect(0, 6, 17, 6); for (const i of [2, 6, 10]) R(i, 4, 3, 1, f === 'r' ? '#a83a5a' : '#4a4668'); R(3, 1, 4, 1, f === 'r' ? '#e87a94' : '#7a769c'); R(7, 5, 1, 3, '#c8c4d8');
  R(5, 7, 5, 4, '#f0c8a4'); R(5, 6, 5, 2, '#3a2a22'); R(6, 9, 1, 1, D); R(8, 9, 1, 1, D); R(4, 11, 7, 5, '#5a6a94'); R(7, 11, 1, 3, f === 'r' ? '#ff4a5a' : '#ffce3c'); R(6, 11, 1, 2, '#fff'); R(8, 11, 1, 2, '#fff'); R(11, 12, 4, 4, '#fff8e4'); R(12, 13, 2, 1, '#e0343c'); R(5, 16, 2, f === 1 ? 3 : 2, '#3a3a56'); R(8, 16, 2, f === 1 ? 2 : 3, '#3a3a56');
}));
const lawyer = h => once('law' + h, () => art(23, 24, (R, E) => { R(6, 0, 11, 5, '#2e2a3c'); R(4, 4, 15, 2, '#2e2a3c'); R(6, 6, 11, 7, h ? '#fff' : '#eab890'); R(8, 8, 2, 2, D); R(13, 8, 2, 2, D); R(9, 11, 5, 1, '#6a4a3a'); R(3, 13, 17, 9, h ? '#fff' : '#6a4a80'); R(10, 13, 3, 5, '#fff'); R(11, 14, 1, 4, '#7af0ff'); R(0, 14, 3, 7, h ? '#fff' : '#5a3e6e'); R(20, 14, 3, 7, h ? '#fff' : '#5a3e6e'); for (let i = 0; i < 4; i++) R(5, 18 + i, 13, 1, i % 2 ? '#d8d0b8' : '#fff8e4'); R(8, 19, 6, 1, '#e0343c'); R(6, 22, 4, 2, '#2e2a3c'); R(13, 22, 4, 2, '#2e2a3c'); }));
const note = () => once('note', () => art(7, 8, R => { R(0, 0, 7, 8, '#fff8e4'); R(1, 1, 5, 2, '#e0343c'); R(1, 4, 5, 1, '#b8a890'); R(1, 6, 3, 1, '#b8a890'); }));
const shipArt = l => once('ship' + l, () => art(17, 15, R => { const s = l; R(7 + s, 0, 3, 3, '#e8fbff'); R(6, 3, 5, 9, '#4ad6ff'); R(7, 4, 2, 7, '#b0f0ff'); R(3, 7, 3, 6, '#2a9ad0'); R(11, 7, 3, 6, '#2a9ad0'); R(0 + (s > 0), 10 + s, 3, 4, '#ff7ab0'); R(14 - (s < 0), 10 - s, 3, 4, '#ff7ab0'); R(7, 5, 3, 3, '#24305c'); R(7, 5, 1, 1, '#fff'); R(6, 12, 5, 2, '#1c6a98'); }));
const house = (i, on) => once('hs' + i + on, () => art(26, 16, (R, E) => { const c = ['#e88a6a', '#7ac08a', '#f0c85a', '#8ab0e8', '#d890c8'][i], b = on ? c : '#4a4664', r = on ? '#8a4a4a' : '#383450'; for (let j = 0; j < 6; j++) R(5 - j, j, 16 + j * 2, 1, r); R(2, 6, 22, 10, b); R(2, 6, 22, 1, shade(b, -.25)); R(11, 9, 4, 7, on ? '#6a3a3a' : '#2c2840'); for (const x of [4, 18]) { R(x, 8, 4, 4, on ? '#fff0a0' : '#2c2840'); R(x + 2, 8, 1, 4, on ? '#d8a850' : '#383450'); } R(18, 0, 3, 3, r); }));
const dish = () => once('dish', () => art(13, 9, R => { R(1, 3, 11, 5, '#4a8ae0'); R(0, 3, 13, 2, '#8ab8f8'); R(2, 1, 9, 2, '#f0b850'); R(3, 0, 6, 1, '#ffe08a'); R(3, 6, 7, 1, '#2c5aa8'); })), check = () => once('check', () => art(14, 8, R => { R(0, 0, 14, 8, '#a8f0b8'); R(0, 0, 14, 2, '#4fb86a'); R(2, 4, 6, 1, '#2f7f4a'); R(9, 3, 3, 3, '#2f7f4a'); R(10, 4, 1, 1, '#a8f0b8'); }));
const blimp = h => once('blimp' + h, () => art(70, 38, (R, E, x) => { const b = h ? '#ffffff' : '#c8d0e4'; R(60, 3, 9, 8, '#8a90b4'); R(60, 21, 9, 8, '#8a90b4'); E(33, 15.5, 33, 15.5, b); E(31, 11, 26, 8, h ? '#fff' : '#e4eaf6'); E(31, 14, 27, 8, b); R(4, 22, 56, 1, '#98a0c0'); R(24, 30, 18, 7, '#6a7098'); R(26, 32, 3, 3, '#fff0a0'); R(31, 32, 3, 3, '#fff0a0'); R(36, 32, 3, 3, '#fff0a0'); }));
export const siege = {
  id: 'siege', name: 'Space Siege', how: 'Slide to fly. Don\'t let the notices land.', stick: true, overLine: 'STREET ACQUIRED. NOW LEASING: LUXURY LOFTS.', overSecs: 1.3, overSound: 'light_switch',
  look: { body: '#6a50d0', trim: '#7af0ff', sign: '#120f34', glow: '#4a7aff', letters: '#d8fbff' }, sounds: ['pop', 'thwack', 'light_switch', 'coin', 'plink', 'slot_payout', 'whoomp'], score: 0, over: false, lives: 5,
  start(c, w, h, o) { this.o = o; this.t = 0; this.score = 0; this.over = false; this.lit = [1, 1, 1, 1, 1]; this.lives = 5; this.x = 80; this.v = 0; this.B = []; this.E = []; this.N = []; this.U = []; this.bits = []; this.fire = 0; this.spread = 0; this.dome = 0; this.wave = 0; this.gap = .2; this.plan = []; this.boss = null; this.kills = 0; this.stun = 0; this.msg = null; this.shake = 0; this.stars = Array.from({ length: 34 }, () => [o.rnd() * W, o.rnd() * 176, 3 + o.rnd() * 9]); this.hits = 0; },
  touch(k, x) { if (k === 'down') this.from = this.x - x * 1.2; if (k !== 'up') { const n = clamp(x * 1.2 + this.from, 9, 151); if (n === 9 || n === 151) this.from = n - x * 1.2; this.to = n; } },
  key(k, on) { this.keys = Object.assign(this.keys || {}, { [k]: on }); },
  // a wave is a list of who comes when, made up front: [seconds, kind, x, sway]
  make() {
    const r = this.o.rnd, w = ++this.wave, L = []; let t = .5; if (w % 3 === 0) { this.boss = { x: -40, y: 20, hp: 26 + w * 5, max: 26 + w * 5, t: 0, wait: 2, dir: 1 }; say(this, 'BLIMP!', '#ff9ac0', 1.4, 70); return; }
    say(this, 'WAVE ' + w, '#7af0ff', 1.3, 70); const lit = this.lit.map((q, i) => q ? i : -1).filter(i => i >= 0), at = () => HX(r() < .8 && lit.length ? lit[Math.floor(r() * lit.length)] : Math.floor(r() * 5)), n = Math.min(18, 8 + w); let last = '';
    for (let i = 0; i < n; i++) { let k = ['one', 'one', 'line', 'snake', w > 1 ? 'run' : 'one', w > 3 ? 'law' : 'line'][Math.floor(r() * 6)]; if (k === last && k !== 'one') k = 'one'; last = k; const x = at(), q = Math.max(.3, .95 - w * .08);
      if (k === 'one') { L.push([t, 'suit', x, 10]); t += q; } else if (k === 'line') { const m = w > 2 ? 5 : 4, g = 26, a = 16 + r() * (128 - g * (m - 1)); for (let j = 0; j < m; j++) L.push([t + Math.abs(j - (m - 1) / 2) * .22, 'suit', a + j * g, 5]); t += q * 1.5; } else if (k === 'snake') { for (let j = 0; j < 6; j++) L.push([t + j * .36, 'suit', clamp(x, 40, 120), 28]); t += q * 1.9; } else if (k === 'run') { L.push([t, 'run', x, 0]); if (w > 4) L.push([t + .3, 'run', at(), 0]); t += q * 1.2; } else { L.push([t, 'law', clamp(x, 24, 136), 14]); t += q * 2; } }
    this.plan = L; this.wt = 0;
  },
  pop(x, y, c, n = 9) { for (let i = 0; i < n; i++) this.bits.push({ x, y, vx: this.o.rnd() * 90 - 45, vy: -20 - this.o.rnd() * 50, t: .35 + this.o.rnd() * .4, s: 1 + i % 2, c: i % 3 ? c : '#fff8e4', g: 110 }); },
  land(x, y) {
    let i = 0; for (let j = 1; j < 5; j++) if (Math.abs(HX(j) - x) < Math.abs(HX(i) - x)) i = j; if (!this.lit[i]) { this.pop(x, y, '#8a86a8', 4); return; }
    if (this.dome > 0) { this.dome--; this.pop(x, y - 6, '#ffce3c', 12); this.o.sfx('plink'); return; } this.lit[i] = 0; this.lives = this.lit.filter(Boolean).length; this.o.sfx('light_switch'); this.pop(HX(i), ROOF, '#fff0a0', 14); this.shake = .3; if (!this.lives) { this.over = true; this.E.forEach(e => { e.v = 6; }); } else say(this, 'LIGHTS OUT', '#ff9ac0', .8, 150);
  },
  gift(x, y) { this.kills++; if (this.kills % 22 === 8) this.U.push({ k: this.kills % 44 === 8 ? 'check' : 'dish', x: clamp(x, 14, 146), y, t: 0 }); },
  step(dt) {
    this.t += dt; if (this.msg) this.msg.t -= dt; this.shake -= dt; this.bits = bits(this.bits, dt); for (const s of this.stars) if ((s[1] += s[2] * dt) > 178) s[1] = 0; const K = this.keys || {}; if (K.left || K.right) this.to = clamp(this.x + (K.right ? 1 : -1) * 190 * dt, 9, 151);
    const px = this.x; if (this.to != null && this.stun <= 0) this.x += clamp(this.to - this.x, -330 * dt, 330 * dt); this.v = lerp(this.v, (this.x - px) / dt, .3); this.stun -= dt; this.spread -= dt;
    if (this.stun <= 0 && (this.fire -= dt) <= 0) { this.fire = .17; this.B.push({ x: this.x, y: 160, vx: 0 }); if (this.spread > 0) this.B.push({ x: this.x - 4, y: 163, vx: -62 }, { x: this.x + 4, y: 163, vx: 62 }); }
    for (const b of this.B) { b.y -= 235 * dt; b.x += b.vx * dt; } if (!this.plan.length && !this.E.length && !this.boss && !this.N.length) { if ((this.gap -= dt) <= 0) { if (this.wave) { const k = this.lives * 20 * Math.min(5, this.wave); this.score += k; } this.make(); this.gap = 1.1; } }
    this.wt = (this.wt || 0) + dt; while (this.plan.length && this.plan[0][0] <= this.wt) { const [, k, x, a] = this.plan.shift(), s = 1 + Math.min(2.4, (this.wave - 1) * .25); this.E.push({ k, x0: x, x, y: -18, a, t: 0, hp: k === 'law' ? 5 : 1, v: { suit: 29, run: 58, law: 15 }[k] * s, wait: 1.6 }); }
    for (const e of this.E) { e.t += dt; e.y += e.v * dt; e.x = clamp(e.x0 + Math.sin(e.t * (e.a > 20 ? 1.9 : 1.4)) * e.a, 8, 152); e.hit -= dt; if (e.k === 'law' && (e.wait -= dt) <= 0 && e.y < 130) { e.wait = 2.6; this.N.push({ x: e.x, y: e.y, v: 40 }); } if (e.y > ROOF - 1) { e.gone = 1; this.land(e.x, e.y); } else if (this.stun <= 0 && Math.abs(e.x - this.x) < 12 && e.y > 156 && e.y - 14 < 174) { e.gone = 1; this.stun = 1; this.pop(e.x, e.y - 8, '#4ad6ff'); this.o.sfx('whoomp'); say(this, 'OOF', '#fff', .6, 140); } }
    for (const n of this.N) { n.y += n.v * dt; if (n.y > ROOF) { n.gone = 1; this.land(n.x, n.y); } } for (const u of this.U) { u.y += 34 * dt; u.t += dt; if (Math.abs(u.x - this.x) < 15 && u.y > 156 && u.y < 184) { u.gone = 1; this.o.sfx('coin'); if (u.k === 'check') { this.spread = 9; say(this, 'RENT\'S IN!', '#a8f0b8', 1, 120); } else { this.dome = 2; say(this, 'CASSEROLE!', '#ffce3c', 1, 120); } } else if (u.y > 200) u.gone = 1; }
    const Z = this.boss; if (Z) { Z.t += dt; Z.x += Z.dir * (24 + this.wave * 1.5) * dt; if (Z.x > 122) Z.dir = -1; if (Z.x < 38 && Z.t > 3) Z.dir = 1; Z.hit -= dt; Z.clink -= dt; if (Z.x > 20 && (Z.wait -= dt) <= 0) { Z.wait = Math.max(.6, 1.5 - this.wave * .09); this.N.push({ x: clamp(Z.x + this.o.rnd() * 70 - 35, 8, 152), y: Z.y + 34, v: 40 + this.wave * 5 }); } if (Z.off) { Z.y -= 40 * dt; Z.x += Math.sin(Z.t * 14) * 60 * dt; if (Z.y < -50) this.boss = null; } }
    for (const b of this.B) {
      for (const e of this.E) if (!e.gone && !b.gone && Math.abs(b.x - e.x) < (e.k === 'law' ? 12 : 9) && b.y < e.y && b.y > e.y - 21) { b.gone = 1; e.hit = .08; if (--e.hp <= 0) { e.gone = 1; const k = { suit: 10, run: 20, law: 50 }[e.k]; this.score += k; this.pop(e.x, e.y - 9, e.k === 'run' ? '#ff7a94' : '#8a96c8', e.k === 'law' ? 18 : 9); this.o.sfx('pop', { vol: .5 }); this.gift(e.x, e.y); } else this.o.sfx('tick', { vol: .3 }); }
      for (const n of this.N) if (!n.gone && !b.gone && Math.abs(b.x - n.x) < 6 && b.y < n.y && b.y > n.y - 11) { b.gone = n.gone = 1; this.score += 5; this.pop(n.x, n.y - 4, '#fff8e4', 5); this.o.sfx('pop', { vol: .4 }); this.gift(n.x, n.y); }
      if (Z && !Z.off && !b.gone) { const s = this.scarf(); if (Math.abs(b.x - s[0]) < 7 && b.y < s[1] + 20 && b.y > s[1] - 2) { b.gone = 1; Z.hit = .08; Z.hp--; this.score += 5; this.o.sfx('thwack', { vol: .35 }); this.pop(b.x, b.y, '#ff5a6a', 3); if (Z.hp <= 0) { Z.off = true; this.score += 300 + this.wave * 50; this.o.sfx('slot_payout'); const d = this.lit.indexOf(0); if (d >= 0) { this.lit[d] = 1; this.lives++; this.pop(HX(d), ROOF, '#fff0a0', 14); } say(this, d >= 0 ? 'LIGHTS BACK ON' : 'BYE, BLIMP', '#8df0a0', 1.6, 80); } } else if (Math.abs(b.x - Z.x) < 32 && b.y < Z.y + 28 && b.y > Z.y) { b.gone = 1; if (!(Z.clink > 0)) { Z.clink = .1; this.bits.push({ x: b.x, y: b.y, vx: 20, vy: 10, t: .25, c: '#fff' }, { x: b.x, y: b.y, vx: -20, vy: 10, t: .25, c: '#fff' }); } } }
    }
    this.B = this.B.filter(b => !b.gone && b.y > -6); this.E = this.E.filter(e => !e.gone); this.N = this.N.filter(e => !e.gone); this.U = this.U.filter(e => !e.gone);
  },
  scarf() { const Z = this.boss; return [Z.x - 6 + Math.sin(Z.t * 2.2) * 5, Z.y + 38]; },
  after(dt) { this.t += dt; this.bits = bits(this.bits, dt); for (const e of this.E) e.y += 8 * dt; },
  draw(g) {
    const st = this.o.still, R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }; g.save(); if (this.shake > 0 && !st) g.translate(Math.round(Math.sin(this.t * 90) * 2), 0);
    R(-4, 0, W + 8, H, '#0c0c2c'); R(-4, 120, W + 8, 40, '#141440'); R(-4, 150, W + 8, 50, '#201c54'); for (const [x, y, v] of this.stars) R(x, y, 1, 1, v > 8 ? '#cfd4ff' : '#5a5aa0'); R(126, 18, 12, 12, '#0c0c2c'); g.drawImage(once('moon', () => art(16, 16, (R2, E) => { E(8, 8, 8, 8, '#f4ecc8'); E(5, 6, 2, 2, '#d8cca0'); E(10, 11, 2.4, 2, '#d8cca0'); E(11, 4, 1.4, 1.4, '#d8cca0'); }, null)), 134, 14);
    R(-4, 176, W + 8, 24, '#2c2a5e'); for (let i = 0; i < 12; i++) R(i * 14, 170 + (i * 7 % 5), 9, 30, '#26225a'); for (let i = 0; i < 5; i++) put(g, house(i, this.lit[i]), HX(i), 201); for (let i = 0; i < 5; i++) if (!this.lit[i]) g.drawImage(note(), HX(i) - 5, 190); if (this.dome > 0) { g.globalAlpha = .5 + (st ? 0 : Math.sin(this.t * 5) * .15); for (let x = 2; x < W; x += 3) R(x, 182 - Math.round(Math.sin(x / W * Math.PI) * 5), 2, this.dome > 1 ? 2 : 1, '#ffce3c'); g.globalAlpha = 1; }
    const Z = this.boss; if (Z) { const [sx, sy] = this.scarf(), h = Z.hit > 0; for (let i = 0; i < 20; i++) { const x = sx + (st ? 0 : Math.sin(Z.t * 6 + i * .4) * i / 9); R(x - 5, sy + i, 10, 1, D); R(x - 4, sy + i, 8, 1, h ? '#fff' : i % 6 < 3 ? '#ff4a5a' : '#ffe0d0'); } g.drawImage(blimp(0), Math.round(Z.x) - 36, Math.round(Z.y) - 1); text(g, 'CEDARVALE', Z.x - 3, Z.y + 11, '#5a6494', { align: 'center' }); if (!Z.off) { R(30, 4, 100, 4, D); R(31, 5, 98 * Math.max(0, Z.hp / Z.max), 2, '#ff5a6a'); } }
    for (const n of this.N) { const q = st ? 0 : Math.sin(this.t * 5 + n.x) * 1.5; put(g, note(), n.x + q, n.y); }
    for (const e of this.E) { if (e.k === 'law') { put(g, lawyer(e.hit > 0 ? 1 : 0), e.x, e.y); continue; } put(g, suit(e.k === 'run' ? 'r' : st ? 0 : Math.floor(e.t * 3) % 2), e.x, e.y); if (e.k === 'run') { R(e.x - 5, e.y - 24, 1, 4, '#ff7a94'); R(e.x + 4, e.y - 25, 1, 4, '#ff7a94'); } }
    for (const u of this.U) put(g, u.k === 'check' ? check() : dish(), u.x, u.y + (st ? 0 : Math.sin(u.t * 5))); for (const b of this.B) { R(b.x - 1, b.y, 2, 6, '#8dff9a'); R(b.x - 1, b.y, 2, 2, '#f0fff0'); }
    if (!(this.stun > 0 && !st && Math.floor(this.t * 14) % 2)) { const l = this.v > 45 ? 1 : this.v < -45 ? -1 : 0; if (!st || 1) { const f = st ? 3 : 3 + Math.floor(this.t * 20) % 3; R(this.x - 2, 175, 4, f, '#ffce3c'); R(this.x - 1, 175, 2, f + 1, '#fff0b0'); } put(g, shipArt(l), this.x, 176); if (this.spread > 0) { R(this.x - 10, 179, 20 * this.spread / 9, 1, '#a8f0b8'); } }
    drawBits(g, this.bits); g.restore(); if (this.t < 3 && this.wave < 2) text(g, 'SLIDE ANYWHERE', 80, 104, '#fff', { align: 'center', outline: '#0c0c2c' }); drawSay(g, this, 70, st);
  },
  title(g, t) { const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }; R(0, 0, W, H, '#0c0c2c'); for (let i = 0; i < 40; i++) R(i * 53 % W, (i * 37 + t * (4 + i % 5 * 3)) % H, 1, 1, i % 3 ? '#5a5aa0' : '#cfd4ff'); [[22, 0], [58, 1], [104, 2], [140, 0]].forEach(([x, f], i) => put(g, suit(f === 2 ? 'r' : Math.floor(t * 3 + i) % 2), x + Math.sin(t * 1.4 + i) * 6, 26 + i % 2 * 6 + (t * 5) % 6)); text(g, 'SPACE', 80, 42, '#d8fbff', { align: 'center', size: 2, shadow: '#4a7aff', outline: '#0c0c2c' }); text(g, 'SIEGE', 80, 62, '#d8fbff', { align: 'center', size: 2, shadow: '#4a7aff', outline: '#0c0c2c' }); for (let i = 0; i < 5; i++) put(g, house(i, 1), HX(i), 104); R(0, 104, W, 96, '#17143c'); },
};
bots.siege = (G, dt, r) => {      // looks at the lowest one, a beat late, and not quite on it
  const b = G._b || (G._b = {}); if ((b.w = (b.w || 0) - dt) <= 0) { b.w = .28 + r() * .3; const lit = x => { let i = 0; for (let j = 1; j < 5; j++) if (Math.abs(HX(j) - x) < Math.abs(HX(i) - x)) i = j; return G.lit[i]; }, A = [...G.E, ...G.N].filter(e => e.y > 10).sort((p, q) => (q.y + (lit(q.x) ? 60 : 0) + (q.k === 'run' ? 30 : 0)) - (p.y + (lit(p.x) ? 60 : 0) + (p.k === 'run' ? 30 : 0))), u = G.U.find(q => q.y > 90), e = A[0]; const z = u && !(e && e.y > 130) ? u.x : e ? e.x : G.boss ? G.scarf()[0] : 80; b.x = z + (r() + r() - 1) * 13; }
  if (!b.on) { b.on = 1; b.px = 80; G.touch('down', 80, 230, -1, 1); } const d = clamp(b.x - G.x, -150 * dt, 150 * dt); b.px += d / 1.2; G.touch('move', b.px, 230, -1, 1);
};

// ================================================================ COUNTER BRAWLER. Six of them across the diner counter, big puffy gloves. A glove goes up on one side: tap that side to stop it, and then
// they're open, tap to hit back. Stop one at the last moment and the meter fills; with a full meter, hold when they're open. Everybody has their own way of giving it away
const FOES = [
  { id: 'hal', name: 'HAL', nick: 'THE SPATULA', hint: 'He wipes his hands first.', hp: 7, tell: .95, wait: [.7, 1.1], glove: '#e8842e' },
  { id: 'lou', name: 'BIG LOU', nick: 'THE BATHROBE', hint: 'He waves one side, then swings the other.', hp: 9, tell: .72, wait: [.7, 1.2], glove: '#4f8fd0' },
  { id: 'raccoon', name: 'COUNCILMAN', nick: 'THE HAND IN YOUR POCKET', hint: 'He\'s quick, and he hits twice.', hp: 9, tell: .5, wait: [.7, 1.2], glove: '#4fae58' },
  { id: 'dot', name: 'DOT', nick: 'THE BUICK', hint: 'He blinks twice, then takes his time.', hp: 14, tell: 1.05, wait: [.7, 1], glove: '#d8403c' },
  { id: 'brent', name: 'BRENT', nick: 'THE FINE PRINT', hint: 'If he doesn\'t blink, he doesn\'t mean it.', hp: 13, tell: .62, wait: [.5, .9], glove: '#8a5ac0' },
  { id: 'gma', name: 'GMA', nick: 'THE TOP SCORE', hint: 'Watch the needles. She does it in that order.', hp: 18, tell: .46, wait: [.9, 1.3], glove: '#f070a8' }
];
// ---- the drawing kit for this one: round things lit from the upper left in four or five flat tones, a dark line round the outside, a softer one where parts meet.
// Everything is worked out dot by dot once, kept as a picture, and only put down after that (Hollis 2026-12-25)
const LT = [-.48, -.58, .66], rgbOf = h => { const n = parseInt(h.length < 5 ? h.slice(1).replace(/./g, '$&$&') : h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, k) => { const p = rgbOf(a), q = rgbOf(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
const ramp = (c, s = 1) => {                                     // deep, shade, itself, light, shine. Yellows and oranges darken toward red, everything else toward plum
  const v = rgbOf(c), hot = v[0] > 200 && v[2] < 90, grey = Math.max(...v) - Math.min(...v) < 34, cool = v[2] >= v[0]; return [hot ? mix(c, '#7a1f38', .58) : mix(c, '#2a1240', .46 * s), hot ? mix(c, '#c2452c', .4) : mix(c, '#4a1f5a', .24 * s), c, mix(c, grey ? '#ffffff' : cool ? '#dcecff' : '#fff0c4', .36), mix(c, '#ffffff', .8)];
};
const num32 = {}, C32 = c => { let v = num32[c]; if (v === undefined) { const [r, g, b] = rgbOf(c); v = num32[c] = (255 << 24 | b << 16 | g << 8 | r) >>> 0; } return v; };
const tone = (x, y, d = 0) => { const l = LT[0] * x + LT[1] * y + LT[2] * Math.sqrt(Math.max(0, 1 - x * x - y * y)) + d; return l > .93 ? 3 : l > .46 ? 2 : l > .06 ? 1 : 0; };
class Pic {
  constructor(w, h) { this.w = w; this.h = h; this.a = new Uint32Array(w * h); this.id = new Uint8Array(w * h); this.n = 0; this.only = 0; }
  dot(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; if (this.only) { if (this.id[i] === this.only) this.a[i] = C32(c); return; } this.a[i] = C32(c); this.id[i] = this.n; }
  // any shape: inside(x, y) hands back a colour or nothing. line: the softer edge it leaves on whatever is already there
  shape(x0, y0, x1, y1, inside, line) {
    if (!this.only) this.n++; x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; x1 = Math.ceil(x1) + 1; y1 = Math.ceil(y1) + 1; const L = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = inside(x + .5, y + .5); if (c) L.push(x, y, c); }
    if (line && !this.only) for (let i = 0; i < L.length; i += 3) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = L[i] + a, y = L[i + 1] + b, k = y * this.w + x; if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.id[k] && this.id[k] !== this.n) this.a[k] = C32(line); }
    for (let i = 0; i < L.length; i += 3) this.dot(L[i], L[i + 1], L[i + 2]); return this.n;
  }
  ball(cx, cy, rx, ry, R, o = {}) { const p = o.p || 2, f = o.f || 1; return this.shape(cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => { const u = (x - cx) / rx, v = (y - cy) / ry; return Math.abs(u) ** p + Math.abs(v) ** p > 1 ? 0 : R[tone(u * f, v * f, o.d)]; }, o.line); }
  // a turned shape, like a vase: rows of [y, left, right]
  turn(rows, R, o = {}) {
    const at = y => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], k = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), e = o.hard ? k : ez(k) * .5 + k * .5; return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)]; }, e = o.e || 1.5;
    const y0 = rows[0][0], y1 = rows[rows.length - 1][0]; return this.shape(Math.min(...rows.map(r => r[1])), y0, Math.max(...rows.map(r => r[2])), y1, (x, y) => { if (y < y0 || y > y1) return 0; const [l, r] = at(y); if (x < l || x > r) return 0; const h = (r - l) / 2, u = (x - (l + r) / 2) / h, p = at(y + 1.5), q = at(y - 1.5), s = clamp((p[1] - p[0] - q[1] + q[0]) / 2 / 3 * -.55, -.6, .6); return R[tone(Math.sign(u) * Math.abs(u) ** e * .86, s, o.d)]; }, o.line);
  }
  poly(P, c, line) { const X = P.map(p => p[0]), Y = P.map(p => p[1]); return this.shape(Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), (x, y) => { let q = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) q = !q; return q ? (typeof c === 'function' ? c(x, y) : c) : 0; }, line); }
  box(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c); }
  line(x0, y0, x1, y1, c, w = 1, bend = 0) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.3) + 1; for (let i = 0; i <= n; i++) { const k = i / n, b = Math.sin(k * Math.PI) * bend, x = Math.round(lerp(x0, x1, k)), y = Math.round(lerp(y0, y1, k) + b); for (let j = 0; j < w; j++) this.dot(x + (Math.abs(x1 - x0) > Math.abs(y1 - y0) ? 0 : j), y + (Math.abs(x1 - x0) > Math.abs(y1 - y0) ? j : 0), c); } }
  stamp(x, y, rows, pal, flip) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[flip ? r.length - 1 - i : i]]; if (c) this.dot(x + i, y + j, c); } }); }
  in(id, f) { this.only = id; f(); this.only = 0; }                      // only on top of that one part
  out(line = D) {
    const { w, h, a } = this, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), m = x.createImageData(w, h), o = new Uint32Array(m.data.buffer), k = line && C32(line);
    for (let j = 0, i = 0; j < h; j++) for (let e = 0; e < w; e++, i++) o[i] = a[i] || (line && ((e && a[i - 1]) || (e < w - 1 && a[i + 1]) || (j && a[i - w]) || (j < h - 1 && a[i + w])) ? k : 0); x.putImageData(m, 0, 0); return c;
  }
}

// ---- a boxing glove, any size, turned any way. ang: 0 is knuckles up, in degrees, clockwise. fore: 0 seen from the side, up to 1 straight at you, below 0 going away from you. q: which side of its owner (the thumb is on the inside)
const G_A = 10, mitt = (c, r, ang, fore, q, laces) => { ang = Math.round(ang / G_A) * G_A; fore = Math.round(fore * 5) / 5; r = Math.round(r); return once(['mt', c, r, ang, fore, q, laces].join(), () => {
  const n = Math.ceil(r * 2.5) * 2, m = n / 2, P = new Pic(n, n), a = ang * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), sx = -dy * -q, sy = dx * -q, R = ramp(c), CR = ramp('#f4e6cc', .8), cs = Math.sqrt(1 - Math.min(1, fore * fore) * .82), away = fore < 0;      // (dx, dy) toward the knuckles, (sx, sy) toward the thumb
  const loc = (x, y) => { const X = (x - m) / r, Y = (y - m) / r; return [X * dx + Y * dy, X * sx + Y * sy]; };
  const cuff = () => {
    const at = u => { const back = -.8 * cs; return back + u * cs; }, lo = at(-.98), hi = at(.12), K = shadeLess(R);
    P.shape(0, 0, n, n, (x, y) => { const [l, s] = loc(x, y), k = (l - lo) / (hi - lo), w = lerp(.72, .6, k); if (l < lo || l > hi || Math.abs(s) > w) return 0; const u = s / w, t = tone(u * sx * .9, u * sy * .9); return k < .34 ? CR[Math.min(t, 3)] : K[t]; }, R[0]);
    if (laces) P.in(P.n, () => { for (let i = 0; i < 3; i++) { const l = lerp(lo, hi, .46 + i * .2), e = .2 * (i % 2 ? -1 : 1); const p = [m + (dx * l + sx * -.3) * r, m + (dy * l + sy * -.3) * r], z = [m + (dx * (l + .1) + sx * .3) * r, m + (dy * (l + .1) + sy * .3) * r]; if (cs > .6) P.line(p[0], p[1], z[0], z[1], '#fff6e0'); } });
  };
  const hand = () => {
    const b = P.shape(0, 0, n, n, (x, y) => { const [l, s] = loc(x, y), u = (s + .02) / 1, v = (l - .04) / lerp(1, 1.04, cs), w = v < 0 ? 1 - v * v * .16 : 1; if (Math.abs(u / w) ** 2.25 + Math.abs(v) ** 2.25 > 1) return 0; return R[tone(u * sx + v * dx, u * sy + v * dy)]; }, R[0]);
    // where the fingers fold over, and the seam along the knuckles
    P.in(b, () => { const at = (l, s) => [m + (dx * l + sx * s) * r - .5, m + (dy * l + sy * s) * r - .5], go = (A, B2, c2, bow) => { const p = at(...A), z = at(...B2), k = Math.ceil(r * 2); for (let i = 0; i <= k; i++) { const u = i / k, f = Math.sin(u * Math.PI) * bow * r; P.dot(Math.round(lerp(p[0], z[0], u) + dx * f), Math.round(lerp(p[1], z[1], u) + dy * f), c2); } };
      const f = Math.max(0, fore); go([lerp(-.22, -.34, f), .3], [lerp(-.3, -.4, f), -.86], R[1], -.12); if (r > 9) go([lerp(.42, .3, f), .5], [lerp(.36, .24, f), -.6], R[1], .14); if (r > 11) { go([lerp(-.34, -.46, f), .1], [lerp(-.4, -.5, f), -.62], R[0], -.1); } });
    // the shine, always on the lit side whichever way it's turned
    P.in(b, () => { const p = [m + LT[0] * r * .92, m + LT[1] * r * .92], k = Math.max(1, Math.round(r / 6)); for (let j = 0; j < k; j++) for (let i = 0; i < k + 1 + (k > 1 ? 1 : 0); i++) P.dot(Math.round(p[0]) + i - j, Math.round(p[1]) + j, R[4]); if (r > 11) P.dot(Math.round(p[0]) + k + 3 - k, Math.round(p[1]) - 2, R[4]); });
    // the thumb
    const f = Math.max(0, fore), tl = lerp(-.12, -.42, f), ts = lerp(.74, .5, f), ta = lerp(.3, 1.25, f), cu = Math.cos(ta), su = Math.sin(ta), tw = .34, th = .56;
    P.shape(0, 0, n, n, (x, y) => { const [l, s] = loc(x, y), A = l - tl, B2 = s - ts, v = (A * cu - B2 * su) / th, u = (B2 * cu + A * su) / tw; if (Math.abs(u) ** 2.2 + Math.abs(v) ** 2.2 > 1) return 0; const ul = v * cu * .9 + u * su, us = -v * su * .9 + u * cu; return R[Math.min(3, tone(us * sx + ul * dx, us * sy + ul * dy))]; }, R[0]);
  };
  if (away) { hand(); cuff(); } else { cuff(); hand(); } return P.out();
}); };
const shadeLess = R => [mix(R[0], '#1a0c28', .2), R[0], R[1], R[2], R[3]];      // the band below the hand, a step darker than the hand
const putMitt = (g, c, x, y, r, ang, fore, q, laces) => { const m = mitt(c, r, ang, fore, q, laces); g.drawImage(m, Math.round(x) - m.width / 2, Math.round(y) - m.height / 2); };

// ---- an arm in a sleeve: shoulder, elbow, wrist. Bends where an elbow bends, a crease inside it, and no hard line where it joins the body
let armN = 0; const armKept = new Map();
const SLEEVE = {
  hal: { c: '#f2ece4', s: .8, r: [7.5, 6, 5], cuff: ['#f2ece4', .8, 1] }, lou: { c: '#6f92d8', r: [9.5, 8, 7], cuff: ['#4a68b4', .78, 1], stripe: 1 }, raccoon: { c: '#3f5290', r: [5.5, 4.6, 4], cuff: ['#f2ece4', .9, 1] },
  dot: { c: '#7f9a5c', r: [9.5, 8, 7], cuff: ['#6c874c', .8, 1], check: 1 }, brent: { c: '#55557a', r: [6.5, 5.2, 4.4], cuff: ['#f2ece4', .9, 1] }, gma: { c: '#b85a90', r: [7, 5.8, 5], cuff: ['#d884b0', .84, 1], dots: 1 }, me: { c: '#4a90c8', r: [13, 10.5, 9], cuff: ['#3a78b4', .8, 1], ribs: 1 }
};
const elbow = (sx, sy, wx, wy, a, b, q, low) => { let dx = wx - sx, dy = wy - sy, d = Math.hypot(dx, dy) || .01; const m = a + b - .5; if (d > m) { const k = d / m; a *= k; b *= k; } const u = clamp((a * a - b * b + d * d) / (2 * d), -a, a), h = Math.sqrt(Math.max(0, a * a - u * u)), px = -dy / d, py = dx / d, s = clamp((px * q + py * low) * 2.4, -1, 1); return [sx + dx / d * u + px * h * s, sy + dy / d * u + py * h * s]; };
const arm = (id, sx, sy, ex, ey, wx, wy, q) => {
  const a = [ex - sx, ey - sy, wx - sx, wy - sy].map(Math.round), key = id + a.join() + q; let k = armKept.get(key); if (k) return k; if (armN > 900) { armKept.clear(); armN = 0; } armN++;
  const S = SLEEVE[id], [r0, r1, r2] = S.r, R = ramp(S.c, S.s), C = ramp(S.cuff[0], S.s), X = [0, a[0], a[2]], Y = [0, a[1], a[3]], p = Math.ceil(r0) + 3, x0 = Math.min(...X) - p, y0 = Math.min(...Y) - p, w = Math.max(...X) + p - x0, h = Math.max(...Y) + p - y0, P = new Pic(w, h);
  const cap = (ax, ay, bx, by, ra, rb, part, line) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || .01, n = Math.sqrt(L), m = Math.max(ra, rb); return P.shape(Math.min(ax, bx) - m - x0, Math.min(ay, by) - m - y0, Math.max(ax, bx) + m - x0, Math.max(ay, by) + m - y0, (x, y) => { x += x0; y += y0; const t = clamp(((x - ax) * dx + (y - ay) * dy) / L, 0, 1), r = lerp(ra, rb, t), u = (x - ax - dx * t) / r, v = (y - ay - dy * t) / r; if (u * u + v * v > 1) return 0; let T = tone(u * .95, v * .95), Q = R; const s = (-(x - ax) * dy + (y - ay) * dx) / n, l = t * n + (part ? 40 : 0); if (part && t > S.cuff[1]) Q = C; else if (S.stripe && Math.abs(s) < .8) T = Math.min(3, T + 1); else if (S.check && (Math.round(l) % 5 === 0 || Math.abs(Math.abs(s) - 2.5) < .5)) T = Math.max(0, T - 1); else if (S.dots && Math.floor(l) % 7 < 2 && [0, 1].includes(Math.floor(s + 22 + (Math.floor(l / 7) % 2) * 3) % 7)) T = Math.min(3, T + 1); else if (S.ribs && part && Math.round(l) % 9 === 0 && Math.abs(s) < r * .8) T = Math.max(0, T - 1); return Q[T]; }, line); };
  cap(0, 0, X[1], Y[1], r0, r1, 0); cap(X[1], Y[1], X[2], Y[2], r1, r2, 1, S.ribs ? 0 : R[1]);
  { const id2 = P.n, ex2 = X[1] - x0, ey2 = Y[1] - y0, dx = X[2] - X[1], dy = Y[2] - Y[1], n = Math.hypot(dx, dy) || 1; P.in(id2, () => { const bend = Math.sign(X[1] * dy - Y[1] * dx) || 1, ix = -dy / n * bend, iy = dx / n * bend; for (const [t, len] of [[.1, .8], [.3, .55]]) { const bx = ex2 + dx * t, by = ey2 + dy * t; P.line(bx + ix * r1 * .9, by + iy * r1 * .9, bx + ix * r1 * (.9 - len) + dx / n * 2, by + iy * r1 * (.9 - len) + dy / n * 2, R[1]); } const ct = S.cuff[1]; if (n * (1 - ct) > .5) { const bx = ex2 + dx * ct, by = ey2 + dy * ct; for (let s = -r2; s <= r2; s += .5) P.dot(Math.floor(bx - dy / n * s), Math.floor(by + dx / n * s), C[0]); } }); }
  // round the outside a dark line, but where the shoulder runs into the body only a crease, and on top nothing at all
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), m = g.createImageData(w, h), o = new Uint32Array(m.data.buffer), A = P.a, dk = C32(D), sf = C32(R[0]);
  for (let j = 0, i = 0; j < h; j++) for (let e = 0; e < w; e++, i++) { if (A[i]) { o[i] = A[i]; continue; } if (!((e && A[i - 1]) || (e < w - 1 && A[i + 1]) || (j && A[i - w]) || (j < h - 1 && A[i + w]))) continue; const X2 = e + x0 + .5, Y2 = j + y0 + .5; if (id !== 'me' && X2 * X2 + Y2 * Y2 < (r0 + 2) ** 2 && X2 * q < r0 * .45) { if (Y2 > -r0 * .3) o[i] = sf; continue; } o[i] = dk; }
  g.putImageData(m, 0, 0); k = { c, x: x0, y: y0 }; armKept.set(key, k); return k;
};
// bend: where the elbow was a moment ago; it follows, so a quick turn of the hand never flicks it across
const putArm = (g, id, sx, sy, wx, wy, q, up, fore, bend, e) => { let [ex, ey] = elbow(sx, sy, wx, wy, up, fore, q, 1); if (bend.length) { ex = sx + lerp(bend[0], ex - sx, e); ey = sy + lerp(bend[1], ey - sy, e); } bend[0] = ex - sx; bend[1] = ey - sy; const k = arm(id, sx, sy, ex, ey, wx, wy, q); g.drawImage(k.c, Math.round(sx) + k.x, Math.round(sy) + k.y); };
// (an elbow that has to change sides goes through straight, it never jumps)
// a picture leaning over: its top row k dots to the side, its bottom row where it was
const lean = (g, c, x, y, k, from = 0, to = c.height) => { x = Math.round(x); y = Math.round(y); k = Math.round(k); if (!k) { g.drawImage(c, 0, from, c.width, to - from, x, y + from, c.width, to - from); return; } const n = Math.abs(k), s = Math.sign(k); for (let i = 0; i <= n; i++) { const a = Math.max(from, Math.round(c.height * i / (n + 1))), b = Math.min(to, Math.round(c.height * (i + 1) / (n + 1))); if (b > a) g.drawImage(c, 0, a, c.width, b - a, x + s * (n - i), y + a, c.width, b - a); } };
// ---- six faces. How they feel: calm, blink, wind (about to), swing, hit, daze0 and daze1 (seeing stars), beat (had enough), win
const SPIN = [['.kkkk..', 'k....k.', '..kk..k', '.k..k.k', '.k..k.k', '.k.kk.k', '..k...k', '...kkk.'], ['..kkk..', '.k...k.', 'k..kk.k', 'k.k..k.', 'k.k...k', 'k..kkk.', '.k.....', '..kkkk.']];
const eyes = (P, f, o) => {
  const { y, d, w = 8, h = 7, K, b, bw = 2, bl = 9, by = y - 6, white = '#fffaf2', pupil = D, lash } = o, day = f[0] === 'd';
  for (const s of [-1, 1]) {
    const c = 36 + s * d, x = Math.round(c - w / 2), L = (x0, y0, x1, y1, col, th, bend) => s < 0 ? P.line(x0, y0, x1, y1, col, th, bend) : P.line(71 - x0, y0, 71 - x1, y1, col, th, bend), l = 36 - d - w / 2;      // L draws as if on the left and flips itself
    if (day) { if (!o.mask && white !== '#ffffff') { P.ball(c, y + 3, 5.5, 5.5, [D, D, D, D, D]); P.ball(c, y + 3, 4.6, 4.6, [white, white, white, white, white]); } P.stamp(Math.round(c - 3.5), y - 1, SPIN[f === 'daze1' ? 1 : 0], { k: D }, s > 0); }
    else if (f === 'hit') { L(l, y, l + w - 2, y + 3, D, 2); L(l + w - 2, y + 3, l, y + 6, D, 2); }
    else if (f === 'blink') { L(l, y + 3, l + w - 1, y + 3, D, 2, 1.6); if (!o.mask) L(l + 1, y + 1, l + w - 2, y + 1, K[1], 1); }
    else if (f === 'beat' || f === 'win') { L(l, y + 5, l + w - 1, y + 5, D, 2, -4); }
    else {
      const cut = f === 'wind' ? 1 : 0; P.box(x + 1, y, w - 2, h, white); P.box(x, y + 1, w, h - 2, white); P.box(x + 1, y + h - 1, w - 2, 1, mix(white, '#8a6a9a', .3)); const px = Math.round(c - 2 - s * .6), py = y + (f === 'swing' ? 2 : 1) + cut; P.box(px, py, 4, h - 2 - cut, pupil); P.box(px, py, 2, 2, '#fff');
      if (cut) for (let i = 0; i < w; i++) { const n = Math.round((s < 0 ? i : w - 1 - i) / w * 2.4); for (let j = 0; j <= n; j++) P.dot(x + i, y + j, j === n ? D : K[1]); } else { P.box(x + 1, y - 1, w - 2, 1, D); P.dot(x, y, D); P.dot(x + w - 1, y, D); } if (lash) P.box(s < 0 ? x - 1 : x + w, y - 1, 1, 2, D);
    }
    // the eyebrow says most of it
    if (b) { const c0 = l - 1, c1 = c0 + bl - 1, [a, z, e] = { calm: [1, 0, -1], blink: [1, 0, -1], wind: [-1, 3, 0], swing: [-3, 1, 0], hit: [2, -1, -1], daze0: [1, -2, -1], daze1: [0, -2, -1], beat: [0, -2, -1], win: [-1, -2, -2] }[f]; L(c0, by + a, c1, by + z, b, bw, e); }
  }
};
// mouths: x, y is the middle of it
const mouth = (P, f, x, y, w, o = {}) => {
  const c = o.c || '#7a2f3a', in_ = '#5a1c30', T = '#e87a86', h = Math.round(w / 2), S = (a, b, i, j, q) => P.box(x + a, y + b, i, j, q);
  if (f === 'calm' || f === 'blink') P.line(x - h, y, x + h - 1, y, c, 1, o.up == null ? 1.6 : o.up); else if (f === 'wind') { S(-h, -2, h * 2, 5, D); S(-h + 1, -1, h * 2 - 2, 3, '#fffaf2'); for (let i = -h + 3; i < h - 1; i += 3) S(i, -1, 1, 3, '#c8b8c8'); S(-h + 1, 0, h * 2 - 2, 1, '#c8b8c8'); }
  else if (f === 'swing') { P.ball(x, y + 1, h * .9, 4.6, [D, D, D, D, D]); P.ball(x, y + 1, h * .9 - 1, 3.6, [in_, in_, in_, in_, in_]); S(-h + 3, -2, h * 2 - 6, 2, '#fffaf2'); S(-2, 3, 4, 1, T); }
  else if (f === 'hit') { P.ball(x + 1, y + 1, 4.4, 4.4, [D, D, D, D, D]); P.ball(x + 1, y + 1, 3.4, 3.4, [in_, in_, in_, in_, in_]); S(-1, 2, 4, 2, T); }
  else if (f[0] === 'd') { for (let i = -h; i < h; i++) P.box(x + i, y + [0, 1, 1, 0, -1, -1][((i + (f === 'daze1' ? 3 : 0)) % 6 + 6) % 6], 1, 2, D); S(1, 2, 4, 3, T); S(2, 5, 2, 1, T); S(3, 2, 1, 2, '#c85a70'); }
  else { P.line(x - h - 1, y - 1, x + h, y - 1, D, 1, 3.4); if (f === 'win') { for (let j = 0; j < 4; j++) S(-h + 1 + j, j, h * 2 - 2 - j * 2, 1, j ? in_ : '#fffaf2'); P.line(x - h, y, x + h - 1, y, D, 1, 4); } }
};
const head = (id, f) => once('hd' + id + f, () => {
  const P = new Pic(72, 74), hurt = f === 'hit' || f[0] === 'd', blushAt = (K, y, d, c) => P.in(K, () => { for (const s of [-1, 1]) { P.box(36 + s * d - 2, y, 5, 2, c); P.box(36 + s * d - 1, y - 1, 3, 4, c); } });
  if (id === 'hal') {
    const K = ramp('#b0714a', .9), W = ramp('#f2ece6', .8), M = '#a49cac', G = '#d8d2de'; for (const s of [-1, 1]) { P.ball(36 + s * 18, 38, 4, 5.4, K); P.box(36 + s * 18 - 1, 37, 2, 4, K[0]); }
    const F = P.turn([[20, 18, 54], [32, 17, 55], [43, 17, 55], [51, 18.5, 53.5], [56, 22.5, 49.5], [59, 27.5, 44.5], [61, 33, 39]], K, { line: K[0] }); P.in(F, () => { P.box(16, 20, 5, 14, M); P.box(51, 20, 5, 14, M); P.box(17, 27, 3, 6, G); P.box(52, 27, 3, 6, G); P.box(21, 20, 1, 11, M); P.box(50, 20, 1, 11, M); P.line(24, 42, 26, 46, K[1], 1); P.line(47, 42, 45, 46, K[1], 1); P.box(22, 23, 28, 2, K[1]); }); blushAt(F, 42, 13, '#b8654a');
    eyes(P, f, { y: 32, d: 8, K, b: M, bw: 3, bl: 10, by: 26 }); P.ball(36, 41, 5.6, 4, K, { line: K[1] }); P.box(33, 43, 2, 1, K[0]); P.box(38, 43, 2, 1, K[0]);
    if (f === 'swing' || hurt) mouth(P, f, 36, 52, 12); else { P.box(32, 52, 8, 1, '#6a2a30'); if (f === 'beat' || f === 'win') { P.box(31, 51, 1, 1, '#6a2a30'); P.box(40, 51, 1, 1, '#6a2a30'); P.box(33, 53, 6, 1, '#fffaf2'); } if (f === 'wind') { P.box(30, 50, 12, 5, D); P.box(31, 51, 10, 3, '#fffaf2'); for (const x of [33, 36, 39]) P.box(x, 51, 1, 3, '#c8b8c8'); } P.box(34, 57, 4, 1, K[1]); }
    P.stamp(24, 44, ['......mmmmm..mmmmm......', '...mmmmmhhmmmmmhhmmmm...', '.mmmmhhhmmmmmmmmhhhmmmm.', 'mmmhhmmmmmmmmmmmmmmhhmmm', 'mmmmmmmmmm....mmmmmmmmmm', '.mmmm..............mmmm.'], { m: '#e4dfe8', h: '#fffaf4' });
    // the hat: a tall band and a floppy top with three puffs
    P.ball(22, 10.5, 9.5, 7.5, W); P.ball(50, 11, 9.5, 7.5, W, { line: W[1] }); P.ball(36, 8.5, 12, 7.5, W, { line: W[1], d: .06 }); const H = P.turn([[13, 17, 55], [22, 16.5, 55.5]], W, { hard: 1, line: W[0] }); P.in(H, () => { for (const x of [22, 28, 35, 42, 49]) P.line(x, 14, x + (x - 36) * .04, 21, W[1], 1); }); P.box(18, 21, 37, 1, W[0]); for (const [x, y, l] of [[27, 9, 4], [44, 9, 4], [36, 8, 3]]) P.line(x, y, x - 1, y + l, W[1], 1);
  } else if (id === 'lou') {
    const K = ramp('#ecb896', .9), M = '#5a4034', J = mix(K[1], '#8a7a90', .35); for (const s of [-1, 1]) { P.ball(36 + s * 21, 36, 4.2, 6, K); P.box(36 + s * 21 - 1, 35, 2, 4, K[0]); }
    const F = P.turn([[13, 24, 48], [18, 18, 54], [28, 15.5, 56.5], [40, 14.5, 57.5], [50, 15, 57], [55, 18, 54], [59, 24, 48], [61.5, 31, 41]], K, { line: K[0] }); P.in(F, () => { P.turn([[46, 14, 58], [55, 18, 54], [59, 24, 48], [62, 31, 41]], [mix(J, '#4a2a4a', .3), J, J, mix(J, '#fff0c4', .14), J]); for (let i = 0; i < 22; i++) P.dot(20 + (i * 13) % 33, 50 + (i * 7) % 9, mix(J, '#4a3050', .3)); P.box(14, 18, 4, 14, M); P.box(54, 18, 4, 14, M); P.box(18, 17, 2, 9, M); P.box(52, 17, 2, 9, M); P.line(29, 23, 43, 23, K[1], 1, -1); P.line(31, 26, 41, 26, K[1], 1, -1); P.line(20, 41, 23, 45, K[1], 1); P.line(51, 41, 48, 45, K[1], 1); }); blushAt(F, 42, 15, '#e89a84');
    P.ball(36, 15, 13, 5.5, ramp(M, .8), { line: K[1] }); P.line(27, 14, 40, 12, '#7a5a48', 1, -1); P.line(30, 17, 45, 16, '#7a5a48', 1, -1); P.stamp(39, 6, ['..m.', '.m..', '.mm.', '..mm'], { m: M });
    eyes(P, f, { y: 31, d: 9, K, b: M, bw: 2, bl: 10, by: 26, h: 6 }); if (f === 'calm') for (const s of [-1, 1]) { P.box(36 + s * 9 - 4, 31, 8, 2, K[1]); P.box(36 + s * 9 - 4, 33, 8, 1, D); } P.ball(36, 40, 6.4, 5, ramp('#e2987e', .9), { line: K[1] }); mouth(P, f, 36, 51, 16, { up: 1 }); P.box(33, 57, 6, 1, J);
  } else if (id === 'raccoon') {
    const K = ramp('#9896aa'), E = ramp('#6a6880'), M = '#38344a', W = ramp('#f0ecf4', .8); for (const s of [-1, 1]) { P.ball(36 + s * 17, 17, 8, 9.5, E); P.ball(36 + s * 17, 19, 4.6, 6, ramp('#e8a0b0')); }
    const F = P.turn([[16, 26, 46], [22, 17, 55], [32, 11, 61], [42, 10, 62], [48, 13, 59], [54, 20, 52], [58, 27, 45], [60, 32, 40]], K, { line: K[0] }); P.in(F, () => { P.box(34, 14, 4, 16, E[1]); P.box(35, 28, 2, 6, E[1]); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) P.box(36 + s * (24 - i) - 1, 40 + i * 2, 3, 1, K[1]); } });
    P.in(F, () => { for (const s of [-1, 1]) { P.shape(0, 0, 72, 72, (x, y) => { const u = (x - 36) * s, v = y - 36; const a = (u - 11.5) / 11.5, b = (v - 1 - u * .18) / 7.4; return a * a + b * b < 1 ? (a * a + (b + .3) ** 2 < .42 ? M : '#2f2b40') : 0; }); P.line(36 + s * 5, 27, 36 + s * 19, 28, W[2], 2, -2); } });
    const Z = P.ball(36, 48, 12.5, 9.5, W, { line: K[1] }); eyes(P, f, { y: 33, d: 10, w: 8, h: 7, K: ['#1c1830', '#2f2b40'], white: '#fffaf2', mask: 1 }); if (hurt || f === 'blink' || f === 'beat' || f === 'win') { /* light lines on the dark mask, or they'd be lost */ for (let i = 0; i < P.a.length; i++) { const x = i % 72, y = i / 72 | 0; if (y > 30 && y < 43 && Math.abs(Math.abs(x - 35.5) - 10) < 6 && P.a[i] === C32(D)) P.a[i] = C32('#fffaf2'); } }
    P.ball(36, 43, 4.6, 3.4, [D, D, '#3a3048', '#6a607a', '#fff']); P.box(34, 41, 2, 1, '#a8a0b8'); P.box(36, 46, 1, 3, D); mouth(P, f, 36, 51, 10); if (f === 'calm' || f === 'blink') { P.box(32, 52, 2, 2, '#fff'); } for (const s of [-1, 1]) for (const j of [0, 1]) P.line(36 + s * 14, 48 + j * 3, 36 + s * 20, 47 + j * 5, '#e8e4f0', 1);
  } else if (id === 'dot') {
    const K = ramp('#f2c6a4', .9), W = ramp('#e8e4ec', .8), H = ramp(DOT_CAP); for (const s of [-1, 1]) { P.ball(36 + s * 22, 39, 4.4, 5.6, K); P.box(36 + s * 22 - 1, 38, 2, 4, K[0]); }
    const F = P.turn([[20, 16, 56], [30, 14, 58], [44, 13, 59], [51, 15, 57], [56, 19.5, 52.5], [59, 25, 47], [61, 32, 40]], K, { line: K[0] }); P.in(F, () => { for (const s of [0, 1]) { P.box(s ? 54 : 13, 24, 5, 16, W[s ? 1 : 2]); P.box(s ? 53 : 18, 24, 1, 12, W[1]); } P.box(16, 25, 40, 2, K[1]); }); blushAt(F, 43, 15, '#e8907c');
    eyes(P, f, { y: 33, d: 9, K, b: '#d8d2e0', bw: 3, bl: 10, by: 29 }); P.ball(36, 43, 6.4, 4.6, ramp('#e8a484', .9), { line: K[1] });
    if (f === 'swing' || hurt) mouth(P, f, 36, 54, 12); else { P.box(31, 53, 10, 1, '#8a3a40'); if (f === 'beat' || f === 'win') { P.box(30, 52, 1, 1, '#8a3a40'); P.box(41, 52, 1, 1, '#8a3a40'); } if (f === 'wind') { P.box(30, 52, 12, 5, D); P.box(31, 53, 10, 3, '#fffaf2'); for (const x of [33, 36, 39]) P.box(x, 53, 1, 3, '#c8b8c8'); } }
    P.stamp(22, 46, ['.......wwwww..wwwww.......', '....wwwwwwwwwwwwwwwwwww...', '..wwwwswwwwwwwwwwwswwwwww.', '.wwswwwwswwwwwwswwwwswwwws', 'wwwwwswwwwsssswwwwswwwwwss', 'sswwwwwss......sswwwwwwss.', '..sssss..........sssssss..'], { w: W[2], s: W[1] });
    const C = P.turn([[4, 27, 45], [8, 19, 53], [15, 14.5, 57.5], [23, 13.5, 58.5]], H, { line: H[0] }); P.in(C, () => { P.line(22, 6, 18, 22, H[1], 1); P.line(50, 6, 54, 22, H[0], 1); }); P.poly([[24, 6], [48, 6], [50, 20], [22, 20]], '#f4e8cc', H[0]); P.stamp(30, 9, ['..kkkkkkk...', '.kbbbkbbbk..', 'kkkkkkkkkkkk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk', '.koo....oo..', '..oo....oo..'], { k: H[0], b: H[2], o: D }); P.ball(36, 23.5, 25, 3.6, H, { line: H[0] }); P.box(14, 25, 44, 1, H[0]); P.box(34, 3, 4, 1, H[3]);
  } else if (id === 'brent') {
    const K = ramp('#efc6a4', .9), M = ramp('#6a4a30', .8); for (const s of [-1, 1]) { P.ball(36 + s * 16, 37, 3.4, 5, K); P.box(36 + s * 16 - 1, 36, 2, 3, K[0]); }
    const F = P.turn([[16, 20, 52], [28, 19, 53], [43, 19.5, 52.5], [51, 21.5, 50.5], [56, 25.5, 46.5], [59, 29, 43], [61, 33, 39]], K, { line: K[0] }); P.in(F, () => { P.box(18, 18, 3, 16, M[1]); P.box(51, 18, 3, 16, M[1]); P.box(21, 22, 30, 3, K[1]); P.line(25, 46, 27, 50, K[1], 1); P.line(46, 46, 44, 50, K[1], 1); P.box(35, 57, 2, 2, K[1]); });
    eyes(P, f, { y: 32, d: 7.5, w: 7, h: 6, K, b: M[1], bw: 2, bl: 8, by: 27 }); if (f === 'calm') { P.line(41, 25, 48, 24, M[1], 2, -1); P.box(39, 27, 10, 2, K[2]); } P.poly([[36, 34], [39.5, 43], [34, 43]], K[3], 0); P.line(35, 43, 39, 43, K[0], 1); P.line(39, 37, 40, 42, K[1], 1);
    if (f === 'calm' || f === 'blink' || f === 'win') { P.poly([[29, 48], [44, 47], [42, 52], [31, 52.5]], '#fffaf2'); P.line(28, 48, 44, 47, D, 1, .6); P.line(30, 52, 42, 52, D, 1, .8); for (const x of [32, 35, 38, 41]) P.box(x, 49, 1, 3, '#d0c4d0'); P.dot(45, 46, K[0]); } else mouth(P, f, 36, 50, 12);
    P.ball(28, 15, 11, 7, M); P.ball(42, 12, 13, 8, M, { line: M[0] }); P.ball(48, 16, 8, 6, M, { line: M[0] }); P.poly([[19, 16], [32, 15], [22, 25], [18, 25]], M[1]); for (const [a, b, c, d, t] of [[24, 13, 36, 6, 3], [30, 16, 46, 8, 3], [38, 17, 52, 11, 1], [27, 18, 34, 13, 1]]) P.line(a, b, c, d, M[t], 1, -1.5);
  } else {
    const K = ramp('#f2c8ac', .9), W = ramp('#e2deec', .9), Q = '#f070a8', L = '#a83a76'; P.ball(36, 8, 9, 7.5, W); P.line(31, 6, 40, 11, W[1], 1, 1); P.line(32, 10, 38, 13, W[1], 1, 1); P.ball(17, 27, 7, 10, W); P.ball(55, 27, 7, 10, W);
    const F = P.turn([[16, 22, 50], [24, 17, 55], [40, 16, 56], [49, 17.5, 54.5], [54, 20.5, 51.5], [58, 26, 46], [60.5, 32, 40]], K, { line: W[0] }); P.in(F, () => { P.line(23, 47, 26, 51, K[1], 1); P.line(48, 47, 45, 51, K[1], 1); P.line(31, 27, 41, 27, K[1], 1); }); blushAt(F, 45, 13, '#f09a94');
    P.shape(12, 10, 60, 34, (x, y) => { const u = (x - 36) / 21, v = (y - 25) / 13; if (u * u + v * v > 1 || y > 30) return 0; const a = (x - 36) / 15, b = (y - 31) / 9.5; return a * a + b * b < 1 ? 0 : W[tone(u * .9, v * .9)]; }, W[0]); P.in(P.n, () => { for (const s of [-1, 1]) for (const k of [0, 1, 2]) P.line(36 + s * (3 + k * 5), 13 + k, 36 + s * (8 + k * 5), 20 + k * 2, W[1], 1, -1); }); P.box(12, 36, 2, 2, '#fff4d0'); P.box(58, 36, 2, 2, '#fff4d0');
    const lens = s => { P.shape(0, 28, 72, 48, (x, y) => { const u = (x - 36 - s * 10) / 8.6, v = (y - 38) / 7.2, r = Math.abs(u) ** 2.4 + Math.abs(v) ** 2.4; return r > 1 ? 0 : r > .62 ? (v < -.2 && u < .3 ? '#ff9ac8' : v > .5 ? L : Q) : '#eaf4fa'; }, K[1]); }; lens(-1); lens(1); P.box(34, 36, 4, 2, Q); P.box(34, 38, 4, 1, L); P.line(19, 36, 16, 34, Q, 2); P.line(52, 36, 55, 34, Q, 2); P.box(17, 32, 2, 2, '#ffe08a'); P.box(53, 32, 2, 2, '#ffe08a');
    eyes(P, f, { y: 35, d: 10, w: 8, h: 7, K: ['#8a6a78', K[1], K[2]], white: '#ffffff' }); for (const s of [-1, 1]) P.line(36 + s * 10 - 5, 29, 36 + s * 10 + 4, 29 + (f === 'wind' ? -s * -1 : 0), '#b8b0c4', 1, -1); P.ball(36, 46, 3.4, 2.6, K, { line: K[1] }); mouth(P, f === 'wind' ? 'calm' : f, 36, 53, f === 'wind' ? 8 : 12, { c: '#b83a5a', up: f === 'wind' ? -1 : 2.4 });
  }
  return P.out();
});
const DOT_CAP = '#d2403a';      // his cap in here

// ---- and the rest of them, from the neck down to the counter. x 48 is the middle, y 66 is where they stand
const chest = id => once('ch' + id, () => {
  const P = new Pic(98, 78), c = 48;
  if (id === 'hal') {
    const W = ramp('#f2ece4', .8), A = ramp('#fffaf4', .62), K = ramp('#b0714a', .9), S = ramp('#d8504a'); P.turn([[4, 41, 55], [16, 39, 57]], K); const B = P.turn([[9, 40, 56], [13, 32, 64], [18, 25, 71], [27, 23, 73], [42, 24, 72], [56, 22.5, 73.5], [77, 21.5, 74.5]], W, { line: K[0] });
    P.in(B, () => { P.line(28, 34, 34, 44, W[1], 1, 2); P.line(26, 46, 33, 52, W[1], 1, 1); P.line(69, 32, 64, 44, W[0], 1, -2); P.line(70, 48, 65, 54, W[0], 1, -1); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { P.box(c + s * 12 - 1, 20 + i * 8, 3, 3, '#4a4058'); P.box(c + s * 12 - 1, 20 + i * 8, 2, 1, '#9a90a8'); } });
    for (const s of [-1, 1]) P.poly([[c + s * 7, 8], [c + s * 16, 12], [c + s * 12, 32], [c + s * 8, 32]], s < 0 ? A[2] : A[1], W[0]);
    const T = P.turn([[29, 35, 61], [40, 33, 63], [48, 27, 69], [77, 25, 71]], A, { line: W[0], d: .1 }); P.in(T, () => { P.box(35, 29, 26, 2, A[1]); P.line(28, 49, 68, 49, A[1], 2, 1); P.line(27, 51, 69, 51, A[0], 1, 1); P.line(33, 56, 31, 70, A[1], 1, -1); P.line(63, 55, 66, 70, A[1], 1, 1); P.line(55, 40, 60, 47, A[1], 1, 1); });
    P.poly([[40, 35], [56, 35], [55, 45], [41, 45]], A[2], A[1]); P.box(40, 35, 16, 1, A[1]); P.box(44, 31, 7, 6, '#bfe0c0'); P.box(44, 31, 7, 1, '#7ab08a'); P.box(45, 33, 5, 1, '#8ab89a'); P.box(41, 36, 14, 9, A[2]); P.box(41, 36, 14, 1, A[1]); P.box(53, 32, 1, 5, '#ffb03a');                                                    // the order pad in his pocket
    P.in(T, () => { P.stamp(29, 57, ['.yy..', 'yyyyy', 'yyyy.', '.yy..', '..y..'], { y: '#eab84a' }); P.stamp(60, 53, ['.rr', 'rrr', 'rr.', '.r.'], { r: '#d8684a' }); }); P.turn([[10, 38, 58], [13, 37, 59], [17, 41, 55]], S, { line: W[0] }); P.poly([[45, 14], [51, 14], [53, 24], [48, 27], [43, 23]], S[2], S[0]); P.line(47, 17, 46, 23, S[1], 1); P.box(46, 13, 4, 4, S[3]); P.box(46, 16, 4, 1, S[1]);
  } else if (id === 'lou') {
    const B = ramp('#6f92d8'), K = ramp('#ecb896', .9), U = ramp('#f4ecd8', .8), T = ramp('#4a68b4'); P.turn([[2, 38, 58], [18, 34, 62]], K); P.in(P.n, () => P.line(39, 10, 57, 10, K[1], 1, 2)); const Z = P.turn([[8, 36, 60], [13, 26, 70], [20, 17, 79], [32, 15, 81], [50, 14, 82], [77, 13, 83]], B, { line: K[1] });
    P.in(Z, () => { for (let i = 0; i < 8; i++) { const x = 19 + i * 8.4; P.line(x + (48 - x) * .16, 12, x, 77, B[i > 5 ? 0 : i < 3 ? 3 : 1], 1, 0); } }); const V = P.poly([[37, 8], [59, 8], [56, 28], [49, 46], [44, 40], [39, 26]], U[2], B[0]); P.in(V, () => { P.line(37, 13, 59, 13, U[1], 1, 6); P.poly([[36, 6], [60, 6], [54, 14], [42, 14]], K[2]); P.line(42, 14, 54, 14, U[0], 1, 2); P.line(52, 20, 54, 34, U[1], 2); P.box(46, 16, 1, 1, '#7a5a48'); P.box(49, 17, 1, 1, '#7a5a48'); });
    P.poly([[33, 7], [38, 6], [41, 24], [50, 48], [44, 50], [34, 30], [29, 14]], B[3], B[0]); P.poly([[63, 7], [58, 6], [56, 24], [47, 50], [54, 50], [63, 30], [68, 14]], B[2], B[0]); P.line(31, 13, 45, 47, B[2], 1, 3); P.line(66, 14, 52, 47, B[1], 1, -3);
    const G = P.turn([[48, 14, 82], [55, 13.6, 82.4]], T, { line: B[0], hard: 1 }); P.in(G, () => P.line(14, 53, 82, 53, T[1], 1, 1)); P.poly([[45, 54], [51, 54], [48, 74], [41, 73]], T[2], B[0]); P.poly([[50, 54], [55, 54], [60, 70], [54, 73]], T[1], B[0]); P.ball(50, 52, 5, 4.4, T, { line: T[0] }); P.in(Z, () => { P.line(22, 34, 28, 46, B[1], 1, 2); P.line(76, 34, 71, 46, B[0], 1, -2); P.poly([[62, 34], [74, 33], [73, 45], [63, 45]], B[1]); P.box(62, 33, 13, 1, B[3]); });
  } else if (id === 'raccoon') {
    const J = ramp('#3f5290'), F = ramp('#9896aa'), W = ramp('#f0ecf4', .8), T = ramp('#c8434a'); P.turn([[24, 40, 56], [40, 36, 60]], F); const B = P.turn([[33, 38, 58], [37, 31, 65], [42, 28, 68], [54, 27, 69], [77, 26, 70]], J, { line: F[0] }); P.in(B, () => { P.line(32, 48, 35, 58, J[1], 1, 1); P.line(66, 47, 63, 58, J[0], 1, -1); });
    P.poly([[39, 30], [57, 30], [54, 46], [48, 60], [42, 46]], W[2], J[0]); P.in(P.n, () => { P.poly([[50, 30], [57, 30], [54, 46], [50, 56]], W[1]); }); P.poly([[40, 30], [48, 36], [43, 41], [38, 34]], W[3], W[0]); P.poly([[56, 30], [48, 36], [53, 41], [58, 34]], W[2], W[0]); P.poly([[46, 40], [50, 40], [52, 54], [48, 59], [44, 54]], T[2], T[0]); P.in(P.n, () => { P.line(45, 47, 51, 44, T[3], 1); P.line(45, 52, 51, 49, T[3], 1); }); P.ball(48, 38, 3.4, 3, T, { line: T[0] });
    P.poly([[36, 33], [40, 36], [45, 62], [41, 66], [32, 46], [34, 44], [31, 41]], J[3], J[0]); P.poly([[60, 33], [56, 36], [51, 62], [55, 66], [64, 46], [62, 44], [65, 41]], J[2], J[0]); P.box(47, 66, 3, 2, '#ffce3c'); P.box(47, 73, 3, 2, '#ffce3c'); P.poly([[58, 48], [66, 47], [66, 53], [59, 54]], J[1]); P.poly([[59, 48], [61, 43], [63, 47], [65, 44], [65, 48]], '#ffce3c', J[0]); P.stamp(34, 48, ['.yyy.', 'yyoyy', 'yoooy', 'yyoyy', '.yyy.'], { y: '#ffce3c', o: '#c8843a' });
  } else if (id === 'dot') {
    const G = ramp('#7f9a5c'), O = ramp('#5a7294'), K = ramp('#f2c6a4', .9); P.turn([[4, 38, 58], [16, 34, 62]], K); const B = P.turn([[8, 35, 61], [13, 24, 72], [20, 14, 82], [32, 11, 85], [50, 10, 86], [77, 9, 87]], G, { line: K[0] }); P.in(B, () => { for (let i = 0; i < 9; i++) { const x = 12 + i * 9; P.line(x + (48 - x) * .2, 12, x, 77, G[1], 1); } for (let y = 22; y < 78; y += 9) P.line(9, y, 87, y, G[1], 1, 1); });
    P.poly([[36, 8], [48, 17], [41, 24], [32, 14]], G[3], G[0]); P.poly([[60, 8], [48, 17], [55, 24], [64, 14]], G[2], G[0]); for (const s of [-1, 1]) P.poly([[c + s * 20, 9], [c + s * 28, 12], [c + s * 21, 32], [c + s * 14, 32]], s < 0 ? O[2] : O[1], G[0]);
    const T = P.turn([[29, 30, 66], [42, 28, 68], [50, 20, 76], [58, 14, 82], [77, 12, 84]], O, { line: G[0], d: .05 }); P.in(T, () => { P.box(30, 29, 37, 1, O[3]); P.line(31, 32, 65, 32, O[1], 1); P.line(22, 52, 26, 70, O[1], 1, 2); P.line(74, 52, 71, 70, O[0], 1, -2); P.line(48, 58, 48, 77, O[1], 1); }); const Q = P.poly([[37, 38], [59, 38], [58, 52], [48, 55], [38, 52]], O[3], O[0]); P.in(Q, () => { P.line(37, 41, 59, 41, O[1], 1); P.line(52, 41, 52, 53, O[1], 1); }); P.box(41, 34, 7, 6, '#fff4dc'); P.box(42, 36, 5, 1, '#b8a898'); P.box(54, 33, 2, 7, '#ffb03a'); P.box(54, 32, 2, 1, '#5a4a4a');
    for (const s of [-1, 1]) { P.ball(c + s * 17, 32, 2.8, 2.8, ramp('#ffce3c'), { line: O[0] }); }
  } else if (id === 'brent') {
    const J = ramp('#55557a'), W = ramp('#f4f0f4', .8), T = ramp('#3a9aa4'), K = ramp('#efc6a4', .9), S = ramp('#e0484f'); P.turn([[2, 41, 55], [14, 39, 57]], K); const B = P.turn([[10, 40, 56], [14, 31, 65], [20, 25, 71], [30, 24, 72], [46, 26, 70], [60, 25, 71], [77, 23, 73]], J, { line: K[1] }); P.in(B, () => { P.line(30, 32, 34, 44, J[1], 1, 1); P.line(67, 32, 62, 46, J[0], 1, -1); });
    P.poly([[38, 8], [58, 8], [55, 30], [48, 46], [41, 30]], W[2], J[0]); P.poly([[52, 14], [58, 10], [55, 30], [50, 42]], W[1]); P.poly([[45, 20], [51, 20], [52, 38], [48, 44], [44, 38]], T[2], T[0]); P.in(P.n, () => { for (let i = 0; i < 3; i++) P.line(44, 29 + i * 6, 52, 25 + i * 6, T[3], 1); P.box(51, 20, 1, 20, T[1]); });
    P.poly([[34, 12], [39, 13], [46, 46], [41, 50], [30, 30], [33, 27], [29, 23]], J[3], J[0]); P.poly([[62, 12], [57, 13], [50, 46], [55, 50], [66, 30], [63, 27], [67, 23]], J[2], J[0]); P.line(48, 50, 48, 77, J[0], 1); P.box(49, 53, 2, 2, '#ffce3c'); P.box(49, 62, 2, 2, '#ffce3c'); P.poly([[58, 34], [68, 33], [68, 35], [58, 36]], J[0]); P.poly([[59, 34], [61, 29], [63, 33], [66, 30], [66, 33]], '#ffe8d8', J[0]);
    P.turn([[4, 36, 60], [9, 34, 62], [15, 36, 60]], ramp('#f2e2d2', .8), { line: J[0] }); P.in(P.n, () => { for (let i = 0; i < 4; i++) { const x = 36 + i * 7; P.poly([[x, 3], [x + 4, 3], [x + 2, 16], [x - 2, 16]], i > 2 ? S[1] : S[2]); } P.line(35, 13, 61, 13, '#a8344a', 1, 1); });
  } else {
    const B = ramp('#b85a90'), W = ramp('#fbeedd', .8), K = ramp('#f2c8ac', .9); P.turn([[2, 42, 54], [14, 40, 56]], K); const Z = P.turn([[10, 39, 57], [15, 30, 66], [22, 24, 72], [34, 22, 74], [50, 21, 75], [77, 19, 77]], B, { line: K[1] }); P.poly([[40, 10], [56, 10], [54, 40], [53, 77], [43, 77], [42, 40]], W[2], B[0]); P.in(P.n, () => { P.box(52, 10, 3, 68, W[1]); for (let i = 0; i < 6; i++) { P.box(47, 28 + i * 9, 3, 3, '#f09ac0'); P.box(47, 28 + i * 9, 2, 1, '#fff'); } });
    P.in(Z, () => { for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) { const x = 23 + i * 7 + j % 2 * 3, y = 19 + j * 8; P.box(x, y, 2, 2, i > 6 ? B[2] : B[3]); } P.line(27, 34, 33, 46, B[1], 1, 2); P.line(70, 34, 65, 46, B[0], 1, -2); }); for (const s of [-1, 1]) { P.line(c + s * 9, 12, c + s * 6, 77, s < 0 ? B[3] : B[1], 2, s * 1); }
    P.poly([[38, 9], [48, 16], [40, 24], [33, 15]], W[3], B[0]); P.poly([[58, 9], [48, 16], [56, 24], [63, 15]], W[2], B[0]); for (let i = 0; i < 7; i++) { const x = 39 + i * 3, y = 14 + Math.round(Math.sin((i + .5) / 7 * Math.PI) * 5); P.box(x, y, 2, 2, '#fff8ee'); P.dot(x + 1, y + 1, '#cbb4c4'); } P.n++; P.stamp(46, 15, ['.yyy.', 'yyoyy', 'yoooy', 'yyoyy', '.yyy.'], { y: '#ffce3c', o: '#e8748c' });
  }
  return P.out();
});
// ---- the diner after closing. Seen from your side of the counter: a dim room with one light on, so whoever's across from you stands out
const FAR = '#3c1a30', dim = (c, k = .45) => mix(c, FAR, k);
const room = () => once('room', () => {
  const P = new Pic(168, 160), B = (x, y, w, h, c) => P.box(x + 4, y, w, h, c); P.n = 1; B(-4, 0, 168, 160, '#4a2034');
  B(-4, 0, 168, 20, '#26121f'); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) { const x = i * 20 - 6; B(x, j * 10, 18, 8, '#2e1626'); B(x, j * 10, 18, 1, '#3a1e30'); B(x + 8, j * 10 + 3, 2, 2, '#3a1e30'); }
  for (let i = 0; i < 21; i++) B(i * 8 - 4, 22, 4, 76, '#452031'); 
  P.shape(4, 22, 164, 160, (x, y) => { const u = (x - 84) / 62, v = (y - 92) / 74, r = u * u + v * v; if (r > 1 || y < 24) return 0; const st = Math.floor((x) / 4) % 2; return r < .5 ? (st ? '#6b3042' : '#64293c') : st ? '#58283a' : '#522436'; });      // the one light, and stripes in the paper
  B(-4, 20, 168, 1, '#7a5a68'); B(-4, 21, 168, 1, '#c05a86'); B(-4, 22, 168, 1, '#ff9ac0'); B(-4, 23, 168, 1, '#7a3050'); B(-4, 24, 168, 1, '#582640');
  // two windows on the street, short gingham curtains
  for (const X of [6, 100]) {
    B(X, 28, 54, 46, D); B(X + 1, 29, 52, 44, '#8a5a52'); B(X + 1, 29, 52, 1, '#b07c64'); B(X + 1, 29, 1, 44, '#b07c64'); B(X + 3, 31, 48, 40, '#17203f'); B(X + 3, 31, 48, 16, '#131a36');
    const N = X < 50 ? [[3, 52, 11], [13, 44, 10], [22, 55, 12], [33, 48, 9], [41, 56, 10]] : [[3, 47, 10], [12, 56, 12], [23, 50, 9], [31, 43, 11], [41, 54, 10]]; for (const [x, y, w] of N) { B(X + x, y, w, 71 - y, '#263459'); B(X + x, y, w, 1, '#34457a'); B(X + x + w - 1, y, 1, 71 - y, '#1e2a4b'); for (let j = y + 3; j < 66; j += 5) for (let i = 2; i < w - 2; i += 4) B(X + x + i, j, 2, 2, (x * 7 + j * 3 + i * 5) % 4 === 0 ? '#ffd98a' : (x + j + i) % 5 === 0 ? '#c8905a' : '#1c2748'); }
    for (const [x, y] of X < 50 ? [[8, 40], [19, 38], [44, 41], [37, 44]] : [[8, 41], [27, 40], [46, 42]]) B(X + x, y, 1, 1, '#aab8ea'); B(X + 3, 66, 48, 5, '#1a1f36'); B(X + 3, 66, 48, 1, '#3a4468');                                                // the street
    if (X < 50) { P.ball(X + 4 + 40, 41, 4, 4, ['#d8c89a', '#d8c89a', '#f4e8c0', '#f4e8c0', '#fff']); P.box(X + 4 + 40, 39, 2, 2, '#d8c89a'); }
    B(X + 26, 31, 2, 40, '#8a5a52'); B(X + 26, 31, 1, 40, '#b07c64'); for (let i = 0; i < 48; i++) { const h = 5 + (i % 8 < 4 ? 1 : 0) + (i < 5 || i > 42 ? 2 : 0); for (let j = 0; j < h; j++) B(X + 3 + i, 31 + j, 1, 1, (i >> 1) % 2 && j % 4 < 2 ? '#a8464e' : (i >> 1) % 2 || j % 4 < 2 ? '#c88478' : '#d8b8a4'); B(X + 3 + i, 31 + h, 1, 1, '#0f1530'); }
    B(X - 1, 74, 56, 3, D); B(X, 74, 54, 2, '#9a6a5a'); B(X, 74, 54, 1, '#c08c70'); B(X, 77, 54, 1, '#3a182a');
  }
  // tiles along the wall, then the red booths
  B(-4, 96, 168, 1, '#7a4450'); for (let i = 0; i < 42; i++) for (let j = 0; j < 2; j++) B(i * 4 - 4, 97 + j * 4, 4, 4, (i + j) % 2 ? '#7a6468' : '#4a2a40'); B(-4, 105, 168, 1, '#2c1224');
  B(-4, 106, 168, 54, '#33162a'); for (let i = 0; i < 5; i++) { const x = i * 40 - 18; P.n++; const c = ['#8a3444', '#742a3c', '#5a2034'], w = 36; B(x, 110, w, 40, c[1]); B(x + 1, 108, w - 2, 2, c[0]); B(x + 1, 107, w - 2, 1, '#a84a54'); B(x, 109, 1, 40, c[0]); B(x + w - 1, 109, 1, 40, c[2]); for (let k = 1; k < 4; k++) { B(x + k * 9, 111, 1, 36, c[2]); B(x + k * 9 + 1, 111, 1, 36, c[0]); } }
  return P.out(null);
});
// everybody who stayed to watch. A quiet one and a loud one of each
const PEEP = [
  { s: '#e0b090', h: '#5a3a28', t: '#4a7a8a', k: 'bob' }, { s: '#8a5a3c', h: '#2a1e24', t: '#c8943c', k: 'puff' }, { s: '#f0c8a8', h: '#c8c0cc', t: '#7a5a9a', k: 'bun', g: 1 }, { s: '#c08a64', h: '#2e2428', t: '#5a8a5a', k: 'beard' }, { s: '#e8bc98', h: '#c87a3c', t: '#a85a7a', k: 'long' },
  { s: '#6e4630', h: '#241a20', t: '#6a8ac0', k: 'flat', g: 1 }, { s: '#f0c4a0', h: '#e0c060', t: '#4a8a7a', k: 'bob' }, { s: '#d8a47c', h: '#8a8490', t: '#8a6a4a', k: 'bald' }, { s: '#9a6848', h: '#3a2430', t: '#c86a5a', k: 'long' }
];
const peep = (i, loud) => once('pp' + i + loud, () => {
  const o = PEEP[i], P = new Pic(26, 40), S = ramp(dim(o.s, .34)), H = ramp(dim(o.h, .4)), T = ramp(dim(o.t, .5)), Q = '#2a1424'; if (o.k === 'long') P.ball(13, 13, 7, 9, H); if (o.k === 'puff') P.ball(13, 8, 8, 7, H);
  if (loud) for (const s of [-1, 1]) { P.poly([[13 + s * 6, 20], [13 + s * 10, 20], [13 + s * 11, 6], [13 + s * 8, 6]], s < 0 ? T[2] : T[1]); P.ball(13 + s * 9.5, 4.5, 2.2, 2.4, S); }
  P.turn([[17, 9, 17], [20, 4, 22], [39, 3, 23]], T); P.ball(13, 12, 5.6, 6.6, S, { line: S[0] }); const F = P.n;
  P.in(F, () => { if (o.k !== 'bald' && o.k !== 'puff') P.box(6, 4, 14, 4, H[2]); if (o.k === 'long' || o.k === 'bob') { P.box(7, 7, 2, 4, H[2]); P.box(17, 7, 2, 5, H[1]); P.box(8, 8, 5, 1, H[2]); } if (o.k === 'bald') { P.box(7, 9, 1, 5, H[2]); P.box(18, 9, 1, 5, H[1]); } if (o.k === 'beard') { P.box(6, 15, 14, 5, H[2]); P.box(9, 14, 2, 1, H[2]); P.box(16, 14, 2, 1, H[2]); } if (o.k === 'puff') P.box(8, 5, 11, 3, H[2]); });
  if (o.k === 'bun') P.ball(13, 4, 3.4, 3, H); if (o.k === 'flat') P.poly([[8, 7], [8, 3], [18, 3], [18, 7]], H[2]); if (o.k === 'bob') { P.ball(13, 6.5, 6, 3, H); } if (o.k === 'long') P.ball(12, 6, 5.6, 2.6, H);
  P.box(10, 11, 2, 2, Q); P.box(15, 11, 2, 2, Q); if (o.g) { P.box(9, 10, 4, 1, '#a87a8a'); P.box(14, 10, 4, 1, '#a87a8a'); P.box(13, 11, 1, 1, '#a87a8a'); } if (loud) { P.box(11, 15, 5, 3, Q); P.box(12, 17, 3, 1, '#a04a58'); } else P.box(12, 16, 3, 1, S[0]); return P.out('#2c1224');
});
// the counter itself: the top, its steel edge, the red padding on your side
const TOP = 157, bar = () => once('bar', () => {
  const P = new Pic(168, 46); P.n = 1; const B = (x, y, w, h, c) => P.box(x + 4, y, w, h, c); B(-4, 0, 168, 1, D); B(-4, 1, 168, 1, '#8fb0b4'); B(-4, 2, 168, 9, '#bcd6d4'); B(-4, 7, 168, 4, '#d2e6e0');
  P.shape(44, 1, 124, 6, (x, y) => ((x - 84) / 38) ** 2 + ((y - 1) / 4.4) ** 2 < 1 && y > 1 ? '#9dbcc0' : 0); for (let i = 0; i < 26; i++) { const x = (i * 37) % 164 - 2, y = 3 + (i * 5) % 7; B(x, y, 2, 1, i % 3 ? '#a9c6c6' : '#e8b0a8'); B(x + 1, y + 1, 1, 1, i % 3 ? '#a9c6c6' : '#e8b0a8'); }
  B(-4, 11, 168, 1, D); B(-4, 12, 168, 1, '#ffffff'); B(-4, 13, 168, 1, '#dce6ee'); B(-4, 14, 168, 1, '#8c98b0'); B(-4, 15, 168, 1, '#c4d0dc'); B(-4, 16, 168, 1, '#66708c'); B(-4, 17, 168, 1, D); for (const x of [18, 19, 58, 96, 97, 141]) B(x, 13, 6, 1, '#fff');
  for (let i = 0; i < 12; i++) { const x = i * 14 - 4; B(x, 18, 14, 28, '#a83a42'); B(x, 18, 2, 28, '#7a2434'); B(x + 2, 18, 1, 28, '#93303c'); B(x + 4, 18, 3, 28, '#c04c50'); B(x + 5, 20, 1, 22, '#d8686a'); B(x + 12, 18, 2, 28, '#8a2c38'); } B(-4, 18, 168, 2, '#6a1e30'); B(-4, 42, 168, 4, '#6a1e30'); for (let i = 0; i < 12; i++) { B(i * 14 + 2, 30, 2, 2, '#6a1e30'); B(i * 14 + 2, 30, 1, 1, '#e08a80'); } return P.out(null);
});
const things = i => once('thing' + i, () => {
  if (i === 0) { const P = new Pic(15, 17), M = ramp('#b4bccc'); P.n = 1; P.poly([[4, 1], [11, 1], [12, 4], [3, 4]], '#fffaf0'); P.box(4, 3, 8, 1, '#d8ccd4'); P.n++; P.box(2, 4, 11, 12, M[2]); P.box(2, 4, 11, 1, '#fff'); P.box(2, 5, 2, 11, M[3]); P.box(10, 5, 3, 11, M[1]); P.box(5, 7, 4, 6, '#7a4a5a'); P.box(5, 7, 1, 6, '#c8848a'); P.box(2, 15, 11, 1, M[0]); return P.out(); }                 // napkins
  if (i === 1) { const P = new Pic(9, 14); P.n = 1; P.box(2, 1, 5, 4, '#b4bccc'); P.box(2, 1, 2, 4, '#eef2f8'); P.box(4, 2, 1, 1, D); P.box(6, 2, 1, 1, D); P.box(1, 5, 7, 8, '#e8f0f4'); P.box(2, 8, 5, 4, '#ffffff'); P.box(7, 5, 1, 8, '#b0c0cc'); P.box(1, 12, 7, 1, '#b0c0cc'); return P.out(); }                                       // salt
  if (i < 4) { const c = ramp(i === 2 ? '#d8403c' : '#f4c430'), P = new Pic(9, 19); P.n = 1; P.box(4, 1, 1, 3, '#fff4dc'); P.box(3, 3, 3, 2, i === 2 ? '#fff4dc' : c[1]); P.box(2, 5, 5, 1, c[2]); P.box(1, 6, 7, 12, c[2]); P.box(1, 6, 2, 11, c[3]); P.box(6, 6, 2, 12, c[1]); P.box(1, 17, 7, 1, c[0]); P.box(3, 9, 3, 5, '#fff4dc'); P.box(4, 11, 1, 1, c[1]); return P.out(); }      // ketchup, mustard
  const P = new Pic(15, 12), W = ramp('#f4ece4', .8); P.n = 1; P.box(10, 3, 4, 1, W[2]); P.box(13, 4, 1, 4, W[1]); P.box(10, 8, 3, 1, W[1]); P.n++; P.box(1, 1, 10, 10, W[2]); P.box(1, 1, 2, 10, W[3]); P.box(8, 1, 3, 10, W[1]); P.box(1, 1, 10, 2, '#5a3428'); P.box(1, 1, 10, 1, W[3]); P.box(1, 5, 10, 1, '#d8707a'); P.box(1, 10, 10, 1, W[0]); return P.out();                                                  // somebody's coffee
});
// a hit: a burst that opens and is gone. what: 0 a punch, 1 stopped, 2 stopped at the last moment
const BURST = [['#ff7a3c', '#ffd24a', '#fffbe8'], ['#8a94b8', '#dfe8f8', '#ffffff'], ['#3aa86a', '#8df0a0', '#f4fff0']];
const burst = (n, what, big) => once('bu' + n + what + big, () => { const r = [6, 11, 14, 15][n] * (big ? 1.5 : 1), m = Math.ceil(r) + 3, P = new Pic(m * 2, m * 2), C = BURST[what], star = (R, k, a, inn) => { const L = []; for (let i = 0; i < 18; i++) { const q = i / 18 * Math.PI * 2 + a, e = i % 2 ? R * inn : R * (i % 4 ? .8 : 1); L.push([m + Math.cos(q) * e, m + Math.sin(q) * e]); } P.poly(L, C[k]); };
  star(r, 0, .2, .62); if (n < 3) star(r * .78, 1, .2, .6); if (n < 2) star(r * .5, 2, .2, .6); if (n > 1) { const h = r * (n === 2 ? .42 : .76); for (let y = 0; y < m * 2; y++) for (let x = 0; x < m * 2; x++) if (Math.hypot(x + .5 - m, y + .5 - m) < h) { P.a[y * m * 2 + x] = 0; } } return P.out(n < 3 ? D : null); });
const star5 = i => once('st' + i, () => { const P = new Pic(9, 9); P.n = 1; const c = i ? '#d8983a' : '#ffdf4a'; P.stamp(1, 1, i ? ['.......', '...y...', '..yyy..', '.yywyy.', '..yyy..', '...y...', '.......'] : ['...y...', '...y...', '.yywyy.', '..www..', '..ywy..', '.yy.yy.', '.......'], { y: c, w: '#fff6c0' }); return P.out(); });
const point = lit => once('point' + lit, () => { const P = new Pic(17, 19), R = ramp(lit ? '#ffe27a' : '#ff8a4a'); P.n = 1; P.poly([[5, 1], [12, 1], [12, 8], [16, 8], [8.5, 17], [1, 8], [5, 8]], (x, y) => x < 7 ? R[3] : x > 10.5 ? R[1] : R[2]); return P.out(); });
// the paper plane, three sizes as it goes
const plane = k => once('plane' + k, () => { const s = [1, .74, .52][k], P = new Pic(Math.ceil(38 * s) + 4, Math.ceil(30 * s) + 4), m = P.w / 2, X = (x, y) => [m + x * s, 2 + y * s], W = ['#b09a94', '#e6d8c6', '#fffbee']; P.poly([X(0, 0), X(-18, 22), X(-4, 19)], W[2]); P.poly([X(0, 0), X(18, 22), X(4, 19)], W[1]); P.poly([X(0, 0), X(-4, 19), X(0, 27)], W[1], W[0]); P.poly([X(0, 0), X(4, 19), X(0, 27)], W[0], W[0]); P.in(1, () => { P.line(...X(-3, 8), ...X(-10, 18), '#e0343c', k ? 1 : 2); }); P.in(2, () => P.line(...X(3, 8), ...X(10, 18), '#b8283c', k ? 1 : 2)); return P.out(); });
// what they've got in their hands. a: which way the glove points, L: how long it looks from here
const spatula = (g, x, y, ang, L) => { ang = Math.round(ang / 10) * 10; L = Math.round(L / 3) * 3; const c = once('spat' + ang + ',' + L, () => { const P = new Pic(72, 72), a = ang * Math.PI / 180, X = (l, s) => [36 + Math.sin(a) * l + Math.cos(a) * s, 36 - Math.cos(a) * l + Math.sin(a) * s], q = [X(6, -1.3), X(6, 1.3), X(L * .56, 1.1), X(L * .56, -1.1)]; P.poly(q, '#c8ccd8'); P.poly([X(L * .52, -2.6), X(L * .52, 2.6), X(L * .62, 5), X(L, 5.4), X(L, -5.4), X(L * .62, -5)], (x, y) => { const s = (x - 36) * Math.cos(a) + (y - 36) * Math.sin(a); return s < -2 ? '#f4f6fc' : s > 3 ? '#a4abc0' : '#d8dce8'; }); P.in(P.n, () => { for (const s of [-2.2, 0, 2.2]) P.line(...X(L * .7, s), ...X(L * .92, s), '#78809a', 1); }); return P.out(); }); g.drawImage(c, Math.round(x) - 36, Math.round(y) - 36); };
const needle = (g, x, y, ang, q) => { ang = Math.round(ang / 10) * 10; const c = once('need' + ang + q, () => { const P = new Pic(56, 56), a = (ang - q * 28) * Math.PI / 180, X = l => [28 + Math.sin(a) * l, 28 - Math.cos(a) * l]; P.n = 1; P.line(...X(4), ...X(23), '#d8dce8', 2); P.line(...X(20), ...X(23), '#ffffff', 2); return P.out(); }); g.drawImage(c, Math.round(x) - 28, Math.round(y) - 28); };
// Hal's towel, balled up in his gloves
const towel = (n, k) => once('towel' + n + k, () => { const P = new Pic(20, 20), W = ramp('#eef2f4', .8), w = n === 2 ? 7 : 5, h = n === 2 ? 14 : 9; P.poly([[10 - w, 3], [10 - w * .3, 1 + k], [10 + w * .4, 2], [10 + w, 3 + k], [10 + w - 1, h - 1], [10 + w * .5, h + 1 + k], [10, h - 1], [10 - w * .5, h + 2 - k], [10 - w + 1, h - 2]], (x, y) => x < 7 ? W[3] : x > 13 ? W[1] : W[2]); P.in(P.n, () => { P.line(2, h - 4, 18, h - 4 + k, '#5a9ac0', 1); P.line(2, h - 2, 18, h - 2 + k, '#5a9ac0', 1); P.line(8, 3, 9 - k, h - 5, W[1], 1); P.line(12, 4, 12 + k, h - 5, W[0], 1); }); return P.out(); });
const BUILD = { hal: [19, -44, 17, 17, 24], lou: [26, -43, 19, 18, 30], raccoon: [16, -21, 12, 12, 20], dot: [28, -43, 19, 18, 34], brent: [18, -44, 18, 18, 22], gma: [19, -42, 16, 16, 24] };      // shoulder x and y, upper arm, forearm, how wide
const GUARD = { hal: [-4, -38, -14], lou: [-1, -31, -24], raccoon: [-3, -24, -10], dot: [-6, -40, -8], brent: [-2, -40, -20], gma: [-7, -31, -30] };                                                                // where each of them keeps their gloves: across, up, turned
const FEET = 165, near = (o, k, v, e) => { o[k] += (v - o[k]) * e; };
const late = (L, dt) => { for (const p of L) if (p.w > 0) { p.w -= dt; p.t += dt; p.x -= p.vx * dt; p.y -= p.vy * dt; p.vy -= 160 * dt; } return bits(L, dt); };      // sparks that wait for the glove to get there
Object.assign(SLEEVE, { blue: Object.assign({}, SLEEVE.me, { c: '#f4e6cc', cuff: ['#d8c4a8', .8, 1] }), red: Object.assign({}, SLEEVE.me, { c: '#6a4a8a', cuff: ['#56387a', .8, 1] }) });
// a line of words, cut so it fits across the glass
const lines = s => { const L = ['']; for (const w of s.split(' ')) { const q = L[L.length - 1] ? L[L.length - 1] + ' ' + w : w; if (textW(q, {}) > 146) L.push(w); else L[L.length - 1] = q; } return L; };
export const brawler = {
  id: 'brawler', name: 'Counter Brawler', how: 'Tap the side the glove goes up on. Then hit back.', pads: [{ label: 'LEFT', color: '#5ab0ff' }, { label: 'RIGHT', color: '#ff8a6a' }], overLine: 'K.O. YOU HAVE BEEN SERVED.', overSecs: 1.4, overSound: 'shop_bell',
  look: { body: '#e8842e', trim: '#fff0a8', sign: '#4a1a14', glow: '#ff7a2a', letters: '#fff0a8' }, sounds: ['thwack', 'whoomp', 'shop_bell', 'pop', 'plink', 'cheer_small', 'coin', 'paper_rustle'], score: 0, over: false, lives: 5,
  start(c, w, h, o) { this.o = o; this.t = 0; this.score = 0; this.over = false; this.lives = 5; this.n = (o.set.from || 0) - 1; this.lap = 0; this.meter = 0; this.g = [0, 0]; this.lock = 0; this.punch = 0; this.pside = 0; this.bits = []; this.msg = null; this.shake = 0; this.combo = 0; this.V = null; this.fx = []; this.next(); },
  next() { this.n++; if (this.n >= FOES.length) { this.n = 0; this.lap++; } this.F = FOES[this.n]; const k = 1 + this.lap * .5; this.hp = this.max = Math.round(this.F.hp * k); this.st = 'card'; this.c = 0; this.plan = []; this.sd = 0; this.hitT = 0; this.blink = 0; this.hold = null; this.planeT = 0; this.ft = 0; this.enter(); },
  sp() { return Math.max(.55, 1 - this.lap * .16 - (1 - this.hp / this.max) * .16); },
  // what they're about to do: a list of swings. fake ones never land
  think() {
    const r = this.o.rnd, id = this.F.id, s = r() < .5 ? -1 : 1, T = this.F.tell * this.sp(); let L;
    if (id === 'raccoon') L = [{ s, T }, { s: r() < .6 ? -s : s, T: T * .92 }]; else if (id === 'brent') { L = []; const n = r() < .55 ? 1 + (r() < .3) : 0; for (let i = 0; i < n; i++) L.push({ s: r() < .5 ? -1 : 1, T: T * .95, fake: 1 }); L.push({ s, T }); } else if (id === 'gma') { const n = r() < .5 ? 2 : 3; L = []; for (let i = 0; i < n; i++) L.push({ s: r() < .5 ? -1 : 1, T }); } else L = [{ s, T }]; this.plan = L; this.landed = 0;
    this.st = 'pre'; this.c = 0; this.preT = { hal: .7, lou: .5, raccoon: .1, dot: .75, brent: .1, gma: .42 * L.length + .25 }[id] * (id === 'raccoon' || id === 'brent' ? 1 : this.sp());
  },
  swing() { const p = this.plan[0]; this.sd = p.s; this.fake = !!p.fake; this.T = p.T; this.st = 'tell'; this.c = 0; if (this.F.id === 'brent' && !p.fake) this.blink = .22; },
  touch(kind, x) {
    const s = x < W / 2 ? 0 : 1; if (kind === 'up') { this.hold = null; return; } if (kind !== 'down') return; if (this.st === 'card') { if (this.c > .5) this.c = 9; return; }
    if (this.st === 'open') { this.hold = 0; this.jab(s); return; } if (this.lock > 0 || this.st === 'down') return; this.g[s] = .34; this.g[1 - s] = 0; this.lock = .5; this.gt = this.t; this.o.sfx('paper_rustle', { vol: .25 });
  },
  jab(s) { if (this.punch > .07 || this.left <= 0) return; this.left--; this.punch = .17; this.pside = s; this.hurt(1, s); this.score += 20; this.o.sfx('thwack', { vol: .5 }); if (this.left <= 0) this.shut = .28; },
  hurt(n, s) { this.hp -= n; this.hitT = .16; this.hs = s ? -1 : 1; this.struck(n, s); const x = 80 + (s ? 12 : -12); for (let i = 0; i < 6 + n * 2; i++) this.bits.push({ w: n > 1 ? 0 : .065, x, y: this.F.id === 'raccoon' ? 102 : 82, vx: this.o.rnd() * 120 - 60, vy: -30 - this.o.rnd() * 60, t: .4, s: 1 + i % 2, c: i % 2 ? '#fff0a8' : '#ffb04a' }); if (this.hp <= 0) { this.st = 'down'; this.c = 0; this.hold = null; const k = 250 + this.n * 75 + this.lap * 200; this.score += k; say(this, this.F.id === 'gma' ? 'SHE\'S SMILING' : 'SERVED!', '#8df0a0', 1.6, 34); this.o.sfx('shop_bell'); this.o.sfx('cheer_small', { vol: .5 }); if (this.lives < 5) this.lives++; } },
  land() {
    const i = this.sd < 0 ? 0 : 1; this.met(i); if (this.g[i] > 0) { const q = this.t - this.gt < .17; this.o.sfx(q ? 'plink' : 'pop', { vol: .7 }); this.score += q ? 30 : 10; if (q) { this.meter = Math.min(4, this.meter + 1); say(this, 'PERFECT', '#8df0a0', .6, 34); } this.lock = 0; this.shake = .08; this.perf = (this.perf || 0) + (q ? 1 : 0); for (let k = 0; k < 6; k++) this.bits.push({ x: 80 + this.sd * 30, y: 122, vx: this.o.rnd() * 80 - 40, vy: -40 * this.o.rnd() - 10, t: .3, c: q ? '#8df0a0' : '#fff' }); }
    else { this.landed = 1; this.lives--; this.shake = .3; this.o.sfx('whoomp'); say(this, this.F.id === 'raccoon' && this.score >= 25 ? 'HE TOOK A COIN' : 'OOF', '#ff9a8a', .7, 34); if (this.F.id === 'raccoon') this.score = Math.max(0, this.score - 25); if (this.lives <= 0) { this.over = true; return; } }
    this.plan.shift(); if (this.landed) { this.plan = []; this.st = 'back'; this.c = 0; } else if (this.plan.length) this.swing(); else { this.st = 'open'; this.c = 0; this.left = 3 + (this.perf ? 1 : 0); this.perf = 0; this.shut = 0; this.T = 1.25 * Math.max(.75, this.sp()); }
  },
  step(dt) { this.rules(dt); this.move(dt); },
  rules(dt) {
    this.t += dt; this.c += dt; if (this.msg) this.msg.t -= dt; this.shake -= dt; this.hitT -= dt; this.blink -= dt; this.punch -= dt; if (this.lock > 0) this.lock -= dt; for (const i of [0, 1]) if (this.g[i] > 0) this.g[i] -= dt; this.bits = late(this.bits, dt); const F = this.F;
    if (this.planeT > 0) { this.planeT -= dt; if (this.planeT <= .25 && !this.bang) { this.bang = 1; this.hurt(6, 1); this.score += 150; this.shake = .3; this.o.sfx('whoomp'); } if (this.st !== 'down') { if (this.planeT <= 0) { this.st = 'back'; this.c = 0; } return; } }
    if (this.st === 'card') { if (this.c > 2.4) { this.st = 'wait'; this.c = 0; this.w = .5; this.o.sfx('shop_bell', { vol: .6 }); } }
    else if (this.st === 'wait') { if (this.c > this.w) this.think(); } else if (this.st === 'pre') { if (F.id === 'dot') this.blink = (this.c % .36) < .16 && this.c < .7 ? .05 : 0; if (this.c > this.preT) this.swing(); }
    else if (this.st === 'tell') { if (this.c > this.T) { if (this.fake) { this.plan.shift(); this.st = 'fakeback'; this.c = 0; } else { this.st = 'swing'; this.c = 0; } } } else if (this.st === 'fakeback') { if (this.c > .24) this.swing(); } else if (this.st === 'swing') { if (this.c > .15) this.land(); }
    else if (this.st === 'open') { if (this.hold != null && this.meter >= 4) { this.hold += dt; if (this.hold > .3) { this.meter = 0; this.hold = null; this.planeT = .7; this.bang = 0; say(this, 'EVICTION NOTICE!', '#fff0a8', 1, 34); this.o.sfx('paper_rustle'); return; } } if (this.shut > 0) { this.shut -= dt; if (this.shut <= 0 && !(this.hold != null && this.meter >= 4)) { this.st = 'back'; this.c = 0; } } if (this.c > this.T + (this.hold != null && this.meter >= 4 ? .4 : 0)) { this.st = 'back'; this.c = 0; } }
    else if (this.st === 'back') { if (this.c > .3) { this.st = 'wait'; this.c = 0; const [a, b] = F.wait; this.w = (a + this.o.rnd() * (b - a)) * this.sp(); this.hold = null; } } else if (this.st === 'down') { if (this.c > 2) this.next(); }
  },
  after(dt) { this.t += dt; this.bits = late(this.bits, dt); this.move(dt); },
  // ---- how it looks. None of this changes what happens: V is where everybody's hands are right now, and it always gets to the next place by going there
  enter() { const [, , , , w] = BUILD[this.F.id], G = GUARD[this.F.id], O = this.V, h = q => ({ x: q * (w + G[0]), y: G[1], a: q * G[2], z: 0, bend: [] }); this.V = { x: 110, y: 0, l: 0, hx: 0, hy: 0, ht: 0, h: [h(-1), h(1)], m: O ? O.m : [-1, 1].map(q => ({ x: 80 + q * 44, y: 178, a: q * -10, r: 15, f: 0 })), hit: 9, hk: 1, hop: 0, oof: 0, jolt: [0, 0], card: O ? 0 : 1, hp: 1, flap: 0, seen: this.t }; },
  struck(n, s) { const V = this.V, low = this.F.id === 'raccoon' ? 20 : 0; V.hit = n > 1 ? 0 : -.065; V.hk = n > 1 ? 1.7 : 1; this.fx.push({ k: 0, big: n > 1, x: 80 + (s ? 6 : -6), y: 82 + low, t: V.hit }, { k: 'drops', x: 80 + (s ? -8 : 8), y: 70 + low, d: s ? -1 : 1, t: V.hit }); if (n > 1) V.hop = .4; },
  met(i) { const V = this.V, q = i ? 1 : -1; if (this.g[i] > 0) { const best = this.t - this.gt < .17; this.fx.push({ k: best ? 2 : 1, x: 80 + q * 27, y: 123, t: 0 }); V.jolt[i] = 1; V.hop = Math.max(V.hop, .16); } else { this.fx.push({ k: 0, big: 1, x: 80 + q * 24, y: 140, t: 0 }); V.oof = .34; V.hop = .4; } },
  // where a hand wants to be: across, up, turned, how near you, and how quickly it goes there
  goal(q) {
    const V = this.V, id = this.F.id, st = this.st, c = this.c, t = this.t, still = this.o.still, s = this.sd, [, , , , w] = BUILD[id], G = GUARD[id], small = id === 'raccoon', high = small ? -60 : -83;
    if (this.over) return [q * (w + 10), high + (still ? 0 : Math.sin(t * 9 + q) * 3), q * 10, 0, 11]; if (st === 'down') return c < .2 ? [q * (w + 15), small ? -44 : -64, q * 50, 0, 26] : c < .5 ? [q * (w + 11), -32, q * 80, 0, 13] : [q * (w + 3), -12 - Math.min(V.y, small ? 24 : 48), q * -10, 0, 16];
    if (st === 'open' || this.planeT > 0) return [q * (w + 8), -15, q * 160, 0, 17]; if (st === 'card' && c > .7 && c < 1.05) return [q * 9, G[1] - 2, q * -30, 0, 24];
    if (st === 'pre') { if (id === 'hal') return [q * (9 + (still ? 0 : Math.sin(c * 16) * 5)), -26 + (still ? 0 : q * Math.cos(c * 16) * 2), q * -30, 0, 32]; if (id === 'lou' && this.plan[0] && q === -this.plan[0].s) return [q * (w + 13), -56 + Math.sin(c * 18) * 5, q * (14 + Math.sin(c * 18) * 20), 0, 28]; if (id === 'gma') { const L = .42 * this.sp(), p = this.plan[Math.floor(c / L)]; if (p && p.s === q && c / L % 1 < .7) return [q * (w + 5), -62, q * 10, 0, 32]; } }
    if (q === s && st === 'tell') return [q * (w + 13) + (still ? 0 : Math.sin(t * 40) * c / this.T * 1.6), high, q * 10, 0, 32];
    if (q === s && st === 'swing') { const u = clamp(c / .15, 0, 1), e = clamp((u - .12) / .8, 0, 1) ** 1.5; return [lerp(q * (w + 13), 80 + q * 26 - this.at(), e), lerp(high - (u < .2 ? 3 : 0), 128 - FEET, e), q * lerp(10, -14, e), e, 95]; }
    if (q === s && st === 'back' && this.landed && c < .1) return [80 + q * 15 - this.at(), 143 - FEET, q * -24, 1.15, 34];
    return [q * (w + G[0]) + (id === 'brent' && !still ? Math.sin(t * 2.2) : 0), G[1] + (still ? 0 : Math.sin(t * (small ? 7 : 3) + q * (id === 'lou' ? 1.5 : .6)) * (small ? 2 : 1.5)), q * G[2], 0, st === 'fakeback' ? 22 : 15];
  },
  at() { return 80 + this.V.x; },
  move(dt) {
    const V = this.V, st = this.st, c = this.c, t = this.t, still = this.o.still, s = this.sd, E = k => 1 - Math.exp(-k * dt), op = st === 'open' || this.planeT > 0, dn = st === 'down', small = this.F.id === 'raccoon';
    V.hit += dt; V.hop = Math.max(0, V.hop - dt); V.oof = Math.max(0, V.oof - dt); for (const i of [0, 1]) V.jolt[i] = Math.max(0, V.jolt[i] - dt * 8); near(V, 'hp', Math.max(0, this.hp / this.max), E(5)); near(V, 'card', st === 'card' && c < 2.4 ? 1 : 0, E(24)); near(V, 'flap', this.F.id === 'brent' && st === 'tell' && this.fake && !still ? 1 : 0, E(22));
    if (st === 'card') { V.x = (1 - ez(clamp(c / .5, 0, 1))) * 110; V.y = still || c > .5 ? 0 : -Math.abs(Math.sin(c * 19)) * 3; } else near(V, 'x', st === 'tell' ? -s * 4 : st === 'swing' ? s * 5 : op && !still ? Math.sin(t * 5) * 2 : 0, E(18));
    const low = small ? 24 : 48; if (dn) { if (c < .45) near(V, 'y', 3, E(18)); else V.y = c < .75 ? lerp(3, low + 12, ((c - .45) / .3) ** 2) : c < 1 ? lerp(low + 12, low, ez((c - .75) / .25)) : c < 1.65 ? low : lerp(low, 130, ((c - 1.65) / .3) ** 2); } else if (st !== 'card') near(V, 'y', op ? 3 : st === 'tell' ? -1 : st === 'swing' ? 4 : this.over && !still ? -Math.abs(Math.sin(t * 9)) * 3 : 0, E(18));
    near(V, 'l', dn ? (c < .2 ? this.hs * 7 : c < .5 ? -this.hs * 5 : 0) : op ? (still ? 0 : Math.sin(t * 3.1) * 3) : st === 'tell' ? -s * 3 : st === 'swing' ? s * 4 : 0, E(dn ? 14 : 16)); near(V, 'hx', dn ? (c < .2 ? this.hs * 7 : c < .5 ? -this.hs * 5 : 0) : op && !still ? Math.sin(t * 3.1 - .6) * 2 : st === 'tell' ? -s * 1 : 0, E(15)); near(V, 'ht', dn ? (c < .2 ? this.hs * 6 : c < .5 ? -this.hs * 6 : 0) : op && !still ? Math.sin(t * 3.1 - .9) * 4 : st === 'swing' ? s * 3 : 0, E(15));
    near(V, 'hy', op ? 3 : st === 'swing' ? 3 : still || dn ? 0 : Math.sin(t * (small ? 7 : 3) - .7) * 1.2, E(16)); if (!dn || c < 1.65) for (const i of [0, 1]) { const h = V.h[i], g = this.goal(i ? 1 : -1), e = E(g[4]); near(h, 'x', g[0], e); near(h, 'y', g[1], e); near(h, 'a', g[2], e); near(h, 'z', g[3], e); }
    // your own two
    for (const i of [0, 1]) { const q = i ? 1 : -1, m = V.m[i]; let G = [80 + q * 44, 178 + (still ? 0 : Math.sin(t * 3.4 + i * 2) * 1.5), q * -10, 15, 0, 17]; if (this.over) G = [80 + q * 52, 216, q * 20, 15, 0, 7]; else if (this.punch > 0 && this.pside === i) { const u = Math.sin(clamp(this.punch / .17, 0, 1) * Math.PI); G = [80 + q * lerp(38, 12, u), lerp(172, small ? 106 : 87, u), q * lerp(-12, -20, u), lerp(15, 12, u), -.7 * u, 75]; } else if (this.g[i] > 0) G = [80 + q * 27, 141, q * -14, 15, 0, 60]; else if (V.oof > 0) G = [80 + q * 56, 193, q * 14, 15, 0, 26]; const e = E(G[5]); ['x', 'y', 'a', 'r', 'f'].forEach((k, j) => near(m, k, G[j], e)); }
    for (const f of this.fx) f.t += dt; this.fx = this.fx.filter(f => f.t < (f.k === 'drops' ? .4 : .18));
  },
  mood() {
    const st = this.st, c = this.c, V = this.V, d = 'daze' + (this.o.still ? 0 : Math.floor(this.t * 7) % 2), id = this.F.id; if (this.over) return 'win'; if (st === 'down') return c < .28 ? 'hit' : c < 1 ? d : 'beat'; if (V.hit >= 0 && V.hit < .2) return 'hit'; if (st === 'open' || this.planeT > 0) return d;
    if (this.blink > 0 || (st === 'wait' && id !== 'brent' && id !== 'dot' && this.t % 2.6 < .1)) return 'blink'; if (st === 'tell') return 'wind'; if (st === 'swing') return 'swing'; if (st === 'back' && this.landed) return c < .1 ? 'swing' : 'win'; return st === 'card' && c > .55 && c < 1.2 ? 'wind' : 'calm';
  },
  draw(g) {
    const still = this.o.still, F = this.F, id = F.id, t = this.t, V = this.V, st = this.st, dn = st === 'down', op = st === 'open' || this.planeT > 0, s = this.sd, small = id === 'raccoon', R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }, pic = (c, x, y) => g.drawImage(c, Math.round(x), Math.round(y));
    g.save(); if (this.shake > 0 && !still) g.translate(Math.round(Math.sin(t * 80) * 2), 0); pic(room(), -4, 0); const jig = V.hop > 0 && !still ? Math.sin(t * 60) * V.hop * 5 : 0;
    // outside: a car now and then, a window going dark; inside: the clock
    if (!still) { const u = t % 9 * 46 - 40; for (const X of [9, 103]) { const cut = (x, y, w, h, c) => { const a = Math.max(X, Math.round(x)), b = Math.min(X + 48, Math.round(x) + w); if (b > a && !(a <= X + 24 && b > X + 22 && w < 3)) R(a, y, b - a, h, c); }; cut(u, 65, 17, 4, '#4a3a5c'); cut(u + 4, 62, 9, 3, '#5a4a70'); cut(u + 5, 63, 3, 2, '#8a9ac0'); cut(u + 9, 63, 3, 2, '#8a9ac0'); cut(u + 2, 68, 4, 2, '#0f1226'); cut(u + 11, 68, 4, 2, '#0f1226'); cut(u + 16, 66, 2, 1, '#fff0b0'); cut(u + 18, 67, 9, 1, '#6a6888'); R(X + 23, 62, 2, 9, '#8a5a52'); R(X + 23, 62, 1, 9, '#b07c64'); } if (t % 7 < 3.2) R(119, 60, 2, 2, '#ffd98a'); if (t % 11 < 6) R(43, 63, 2, 2, '#ffd98a'); }
    pic(once('clock', () => { const P = new Pic(17, 17); P.ball(8.5, 8.5, 7.5, 7.5, ramp('#8a4a58')); P.ball(8.5, 8.5, 5.8, 5.8, ['#80606c', '#80606c', '#8e6c76', '#8e6c76', '#8e6c76'], { line: D }); for (const [x, y] of [[8, 4], [8, 12], [4, 8], [12, 8]]) P.box(x, y, 1, 1, '#4a2838'); P.line(8, 8, 6, 6, D, 1); return P.out(); }), 72, 27); { const a = (still ? 1 : Math.floor(t)) / 60 * 6.283; for (let i = 0; i < 5; i++) R(80 + Math.sin(a) * i, 35 - Math.cos(a) * i, 1, 1, '#c8344a'); }
    for (let i = 0; i < 9; i++) { const loud = (dn && this.c > i * .037 % .2) || (V.hop > .2 && this.bang), y = still ? 0 : Math.round(Math.abs(Math.sin(t * (loud ? 9 : 2.4) + i * 1.7)) * (loud ? 3 : 1)); pic(peep(i, loud ? 1 : 0), i * 19 - 9, 101 - y); }
    pic(once('rail', () => { const P = new Pic(168, 20); P.n = 1; P.box(0, 0, 168, 20, '#2a1022'); P.box(0, 0, 168, 1, '#8a6a7a'); P.box(0, 1, 168, 2, '#54304a'); P.box(0, 3, 168, 1, '#1e0a1a'); for (let i = 0; i < 12; i++) P.box(i * 15, 5, 1, 15, '#381a30'); return P.out(null); }), -4, 138); const rope = once('rope', () => { const P = new Pic(168, 5); P.n = 1; P.box(0, 0, 168, 1, D); P.box(0, 1, 168, 1, '#ffe9a0'); P.box(0, 2, 168, 1, '#e0a24a'); P.box(0, 3, 168, 1, '#9a5438'); P.box(0, 4, 168, 1, D); for (let i = 0; i < 28; i++) { P.box(i * 6 + 1, 1, 1, 1, '#e0a24a'); P.box(i * 6, 2, 1, 1, '#9a5438'); } return P.out(null); }); pic(rope, -4, 97 + jig); pic(rope, -4, 123 - jig);
    // ---- whoever it is
    const [sx, sy, la, lb, wide] = BUILD[id], f = V.hit < 0 ? 0 : V.hit < .03 ? V.hit / .03 : Math.exp((.03 - V.hit) * 11) * Math.cos((V.hit - .03) * 14), kick = f * (this.hs || 0) * V.hk, cx = Math.round(80 + V.x + kick * 3), by = Math.round(FEET + V.y), l = Math.round(V.l + kick * 4), up = !still && !dn && Math.sin(t * (small ? 7 : 3)) > .1 ? 1 : 0, face = head(id, this.mood()), hx = Math.round(80 + V.x + V.l + V.hx + kick * 9), hy = Math.round(by - 117 + (small ? 26 : 0) + V.hy - Math.abs(kick) * 2 - up), tilt = V.ht + kick * 6;
    const hand = V.h.map((h, i) => { const q = i ? 1 : -1, r = lerp(8.5, 16, h.z), a = Math.round(h.a / G_A) * G_A * Math.PI / 180, cs = Math.sqrt(1 - Math.min(1, h.z * h.z) * .82), x = 80 + V.x + kick * 2 + h.x, y = by + h.y + kick * (q * kick > 0 ? -1 : 1), e = r * 1.45 * cs; return { q, x, y, r, a: h.a, z: Math.min(1, h.z), wx: x - Math.sin(a) * e, wy: y + Math.cos(a) * e, sx: cx + q * sx + l * .7, sy: by + sy - up, k: lerp(1, .72, Math.min(1, h.z)) }; });
    const soon = 1 - Math.exp(-Math.max(0, t - V.seen) * (st === 'swing' ? 45 : 26)); V.seen = t; const sleeve = h => putArm(g, id, h.sx, h.sy, h.wx, h.wy, h.q, la * h.k, lb * h.k, V.h[h.q > 0 ? 1 : 0].bend, soon), fist = h => { if (id === 'hal' && h.q > 0) spatula(g, h.x, h.y, h.a + (st === 'card' ? 34 * clamp((V.x + 102 - h.x) / 12, 0, 1) : 0) + 34 * clamp((by - h.y - 78) / -30, 0, 1) * (1 - h.z), 30 * lerp(1, .55, h.z)); if (id === 'gma' && h.z < .7) needle(g, h.x, h.y, h.a + h.q * 40 * clamp((by - h.y - 34) / 22, 0, 1), h.q); putMitt(g, F.glove, h.x, h.y, h.r, h.a, h.z, h.q); };
    const seeing = (op || dn && this.c > .2 && this.c < 1.75) && V.hit > .1, stars = b => { if (seeing) for (let i = 0; i < 4; i++) { const a = (still ? .4 : t * 4) + i * 1.571, d = Math.sin(a); if ((d < 0) === b) pic(star5(b ? 1 : 0), hx + Math.cos(a) * 27 - 4, hy + (id === 'gma' ? 8 : 14) + d * 5 - 4); } };
    const body = chest(id), cut = 40; lean(g, body, cx - 48, by - 66, l); if (up) lean(g, body, cx - 48, by - 67, l, 0, cut); stars(true); for (const h of hand) if (h.z <= .4) sleeve(h); lean(g, face, hx - 36, hy, tilt); if (id === 'brent') this.scarf(g, cx + l, by); for (const h of hand) if (h.z <= .4) fist(h); stars(false); if (id === 'hal') { const [a, b] = hand, d = b.x - a.x, w = V.rag; if (st === 'pre' && (w || d < 26)) { const c = towel(d < 21 ? 2 : 1, Math.sin(this.c * 16) > 0 ? 1 : 0); V.rag = { c, x: (a.x + b.x - c.width) / 2, y: (a.y + b.y) / 2 - 3, t }; pic(c, V.rag.x, V.rag.y); } else if (w) { const u = t - w.t; if (u < .4 && !still) pic(w.c, w.x, w.y + 420 * u * u); else V.rag = null; } }
    if (st === 'tell' && id !== 'brent') pic(point(still || Math.floor(t * 12) % 2), 80 + s * 66 - 8, 106 + (still ? 0 : Math.round(Math.abs(Math.sin(t * 9)) * 3)));
    // the counter, and what's on it
    pic(bar(), -4, TOP); const hop = i => still || V.hop <= 0 ? 0 : -Math.abs(Math.sin(V.hop * 22 + i)) * V.hop * 9; pic(things(0), 3, 149 + hop(0)); pic(things(1), 19, 153 + hop(1)); pic(things(4), 118, 154 + hop(4)); pic(things(2), 135, 147 + hop(2)); pic(things(3), 145, 148 + hop(3)); if (!still) for (let i = 0; i < 3; i++) { const u = (t * .5 + i / 3) % 1; if (u < .8) R(123 + Math.sin(u * 7 + i * 2) * 1.6, 153 - u * 11, 1, 2, u < .4 ? '#d8c4d0' : '#8a6a80'); }
    for (const h of hand) if (h.z > .4) { sleeve(h); fist(h); }
    const pow = w => { for (const b of this.fx) if (b.t >= 0 && b.k !== 'drops' && (b.k > 0) === w) { const c = burst(Math.min(3, Math.floor(b.t / .045)), b.k, b.big); pic(c, b.x - c.width / 2, b.y - c.height / 2); } }; pow(false);
    for (const i of this.pside && this.punch > 0 ? [0, 1] : [1, 0]) { const m = V.m[i], q = i ? 1 : -1, y = m.y + V.jolt[i] * 5, a = Math.round(m.a / G_A) * G_A * Math.PI / 180, e = m.r * 1.4 * Math.sqrt(1 - m.f * m.f * .82), wx = m.x - Math.sin(a) * e, wy = y + Math.cos(a) * e, X = 80 + q * 68, Y = 222; const k = arm('me', X, Y, Math.round((X + wx) / 2 + q * 3), Math.round((Y + wy) / 2 + 2), wx, wy, q); g.drawImage(k.c, Math.round(X) + k.x, Math.round(Y) + k.y); putMitt(g, '#ffce3c', m.x, y, m.r, m.a, m.f, q, 1); }
    pow(true);
    for (const b of this.fx) if (b.t >= .035 && b.k === 'drops') for (let i = 0; i < 4; i++) { const u = b.t, x = b.x + b.d * (14 + i * 9) * u * 6, y = b.y - (26 - i * 6) * u * 5 + 190 * u * u; R(x, y, 2, 2, '#bfe8ff'); R(x, y, 1, 1, '#fff'); }
    for (const p of this.bits) if (!(p.w > 0)) R(p.x, p.y, p.s || 1, p.s || 1, p.c); g.restore();
    // their name and how much they've got left; your meter
    R(5, 4, 150, 14, D); R(6, 5, 148, 12, '#fff0a8'); R(7, 6, 146, 10, '#3a1a2c'); text(g, F.name, 10, 7, '#fff0a8'); const nx = 14 + textW(F.name, {}), nw = 149 - nx, a = Math.round(nw * Math.max(0, this.hp / this.max)), b = Math.round(nw * V.hp); R(nx - 1, 7, nw + 2, 8, D); R(nx, 8, nw, 6, '#5a2630'); if (b > a) R(nx + a, 8, b - a, 6, '#fff0a8'); R(nx, 8, a, 6, '#ff6a4a'); R(nx, 8, a, 2, '#ffa07a'); R(nx, 13, a, 1, '#c23c3a');
    const full = this.meter >= 4; R(59, 187, 42, 10, D); R(60, 188, 40, 8, '#6a1e30'); for (let i = 0; i < 4; i++) { const x = 61 + i * 10, on = i < this.meter, c = full && !still && Math.floor(t * 6) % 2 ? '#ffffff' : '#8df0a0'; R(x, 189, 8, 6, D); R(x + 1, 190, 6, 4, on ? c : '#3a1424'); if (on) { R(x + 1, 190, 6, 1, '#e4ffe0'); R(x + 1, 193, 6, 1, '#4ab87a'); } }
    if (this.planeT > 0) { const u = 1 - this.planeT / .7; if (u < .66) { const e = ez(Math.min(1, u / .64)), c = plane(e < .4 ? 0 : e < .75 ? 1 : 2), y = lerp(200, small ? 100 : 78, e); pic(c, 80 - c.width / 2, y); if (!still) for (let i = 0; i < 5; i++) R(72 + i * 4, y + c.height + i % 2 * 5, 1, lerp(12, 6, e), '#fff0a8'); } }
    // who's next, on a card that opens and shuts
    if (V.card > .04) { const h = lines(F.hint), H2 = 46 + h.length * 10, y = 114, k = Math.round(H2 * Math.min(1, V.card * 1.04) / 2), m = y + H2 / 2; R(0, m - k, W, k * 2, '#140c26'); R(0, m - k, W, 1, '#fff0a8'); R(0, m + k - 1, W, 1, '#fff0a8'); if (k * 2 > H2 - 3) { h.forEach((q, i) => text(g, q, 80, y + 41 + i * 10, '#fff', { align: 'center' })); text(g, F.name, 80, y + 6, '#fff0a8', { align: 'center', size: 2 }); text(g, F.nick, 80, y + 26, '#ff9a5a', { align: 'center' }); } }
    /* a dark band behind the big words, so the windows don't fight them */ if ((this.msg && this.msg.t > 0) || (op && !(this.planeT > 0) && ((this.msg && full) || (this.n === 0 && !this.lap)))) { const b = this.msg && this.msg.t > 0 ? Math.min(1, this.msg.t / .12) : 1; g.globalAlpha = .72 * b; R(0, 23, 160, 26, '#140c26'); g.globalAlpha = 1; }
    if (op && !(this.planeT > 0) && this.msg && this.msg.t <= 0 && full) text(g, 'HOLD!', 80, 34, '#8df0a0', { align: 'center', size: 2, outline: '#140c26' }); else if (op && !(this.planeT > 0) && this.n === 0 && !this.lap && !(this.msg && this.msg.t > 0)) text(g, 'HIT BACK!', 80, 34, '#ffce3c', { align: 'center', size: 1, outline: '#140c26' }); else drawSay(g, this, 34, still);
  },
  // Brent's scarf hangs. When he doesn't mean it, it flies
  scarf(g, x, by) {
    const k = this.V.flap, t = this.t, L = []; for (let i = 0; i < 22; i++) L.push([Math.round(x - 10 - i * 1.15 * k), Math.round(by - 53 + i * lerp(1, .3, k) + Math.sin(t * 26 + i * .7) * 2.4 * k), k > .5 ? 2 : 7, k > .5 ? 7 : 1]);
    g.fillStyle = D; for (const [X, Y, w, h] of L) g.fillRect(X - 1, Y - 1, w + 2, h + 2); L.forEach(([X, Y, w, h], i) => { const r = i % 6 < 3 && i < 20; g.fillStyle = r ? '#e0484f' : '#f2e2d2'; g.fillRect(X, Y, w, h); g.fillStyle = r ? '#b23048' : '#cdb4b8'; if (k > .5) g.fillRect(X, Y + h - 2, w, 2); else g.fillRect(X + w - 2, Y, 2, h); });
  },
  title(g, t) {
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); }, n = Math.floor(t * 4) % 24; g.drawImage(once('rays' + n, () => { const P = new Pic(160, 100); P.n = 1; for (let y = 0; y < 100; y++) for (let x = 0; x < 160; x++) { const a = Math.atan2(y - 46, x - 80) + 9.425 - n * Math.PI / 72, d = Math.hypot(x - 80, y - 46), i = Math.floor(a / (Math.PI / 6)) % 2; P.dot(x, y, d < 40 ? (i ? '#8a3038' : '#74262f') : i ? '#5a1e28' : '#4a1824'); } return P.out(null); }), 0, 0);
    const up = Math.round(Math.sin(t * 2)), f = t % 4 > 3.85 ? 'blink' : 'calm'; g.drawImage(chest('gma'), 0, 0, 98, 16, 32, 45 + up, 98, 16); g.drawImage(head('gma', f), 44, -2 + Math.round(Math.sin(t * 2 - .7) * .6));
    for (const q of [-1, 1]) { const k = Math.sin(t * 3) * 3, x = 80 + q * (50 + k), y = 36, c = q < 0 ? '#5ab0ff' : '#ff8a6a', a = arm(q < 0 ? 'blue' : 'red', 80 + q * 84, 96, 80 + q * 72, 72, Math.round(x + q * 6), y + 19, q); g.drawImage(a.c, 80 + q * 84 + a.x, 96 + a.y); putMitt(g, c, x, y, 14, q * -20, 0, q, 1); }
    R(32, 56, 96, 41, D); R(33, 57, 94, 39, '#fff0a8'); R(33, 95, 94, 1, '#a8583a'); R(34, 58, 92, 37, '#240c18'); for (const i of [35, 123]) for (const j of [59, 92]) { R(i, j, 2, 2, '#a8583a'); R(i, j, 1, 1, '#fff0a8'); }
    R(0, 100, W, 100, '#240c18'); R(0, 99, W, 1, D); R(0, 100, W, 1, '#fff0a8'); R(0, 101, W, 1, '#a8583a'); text(g, 'COUNTER', 80, 60, '#fff0a8', { align: 'center', size: 2, shadow: '#ff5a2a', outline: '#240c18' }); text(g, 'BRAWLER', 80, 77, '#fff0a8', { align: 'center', size: 2, shadow: '#ff5a2a', outline: '#240c18' });
  },
};
bots.brawler = (G, dt, r) => {      // sees the glove go up, a bit late, and now and then on the wrong side
  const b = G._b || (G._b = {}); if (b.up) { b.up = 0; G.touch('up', b.x, 230, 0, 1); } const tap = s => { b.x = s < 0 ? 40 : 120; G.touch('down', b.x, 230, s < 0 ? 0 : 1, 1); };
  if (G.st === 'tell') { const k = G.plan.length + '/' + G.n + '/' + G.sd + G.fake; if (b.k !== k || G.c < b.c) { b.k = k; b.go = G.fake && r() < .75 ? 99 : Math.max(.24 + r() * .2, G.T - .12 + (r() + r() - 1) * .24); b.s = r() < .07 ? -G.sd : G.sd; } b.c = G.c; if (G.c > b.go) { b.go = 99; tap(b.s); } } else if (G.st === 'swing') { if (b.go < 99) { b.go = 99; tap(b.s); } } else if (G.st === 'open') { b.k = ''; if (b.h > 0) { b.h -= dt; return; } b.w = (b.w || .2) - dt; if (b.w <= 0) { b.w = .16 + r() * .14; tap(r() < .5 ? -1 : 1); if (G.meter >= 4) b.h = .5; else b.up = 1; } } else { b.k = ''; if (b.h > 0) { b.h = 0; b.up = 1; } }
};
export default claw;
