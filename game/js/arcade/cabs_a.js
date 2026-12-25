// Two of the seven cabinets: Lane Dodge and Pinball (Birch 2026-12-24). Kelly's own games from the first SlumLord, kept and made deeper.
// Everything is drawn here in code, 160x200 dots; the shell (shell.js) does the score, the hearts, start, pause and game over.
// Every word on the glass is in WORDS at the top of each game.
import { text, sprite, shade, INK } from './shell.js';
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const bakeArt = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; f(x, (a, b, W, H, col) => { x.fillStyle = col; x.fillRect(a, b, W, H); }); return c; };
export const disc = (x, cx, cy, r, col) => { x.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r + r * .8 - j * j)); if (w >= 0) x.fillRect(cx - w, cy + j, 2 * w + 1, 1); } };
const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const put = (g, im, x, y) => g.drawImage(im, Math.round(x), Math.round(y));
// little things that fly: { x, y, vx, vy, g, life, w, c }
export class Bits {
  constructor() { this.L = []; }
  add(o) { if (this.L.length < 90) this.L.push(Object.assign({ vx: 0, vy: 0, g: 0, t: 0, life: .5, w: 2, c: '#fff' }, o)); }
  burst(n, x, y, v, cols, rnd, o = {}) { for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd() * .7, s = v * (.5 + rnd() * .6); this.add(Object.assign({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .3 + rnd() * .3, w: 1 + (i % 2), c: cols[i % cols.length] }, o)); } }
  step(dt) { for (const b of this.L) { b.t += dt; b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; } this.L = this.L.filter(b => b.t < b.life); }
  draw(g) { for (const b of this.L) { const w = b.grow ? Math.round(b.w + b.grow * b.t) : b.w; g.globalAlpha = b.fade ? 1 - b.t / b.life : 1; R(g, b.x - w / 2, b.y - w / 2, w, w, b.c); } g.globalAlpha = 1; }
}
// one message at a time, and small numbers that float up
export class Says {
  constructor() { this.m = null; this.n = []; }
  say(s, col = '#fff4b0', secs = 1.1, o = {}) { this.m = { s, col, t: 0, secs, o }; }
  num(s, x, y, col = '#fff') { this.n.push({ s, x, y, col, t: 0 }); if (this.n.length > 5) this.n.shift(); }
  step(dt) { if (this.m && (this.m.t += dt) > this.m.secs) this.m = null; for (const n of this.n) { n.t += dt; n.y -= 22 * dt; } this.n = this.n.filter(n => n.t < .8); }
  draw(g, y = 70) { for (const n of this.n) text(g, n.s, clamp(n.x, 16, 144), n.y, n.col, { align: 'center', outline: INK }); const m = this.m; if (m) { const k = m.t < .08 ? 3 : 0; text(g, m.s, 80, (m.o.y || y) - k, m.col, { align: 'center', size: m.o.size || (m.s.length < 13 ? 2 : 1), outline: INK }); } }
}

// ================================================================================================ LANE DODGE
// The Late Fees' van to the gig. Four lanes; the left and right buttons change lanes, the middle one is the brake.
// Three bumps and the drums are off the roof. A leg is a drive to one gig: pick the band up on the way, stop for the raccoons, get there.
const LD = { legend: 'LEGENDARY!', double: 'DOUBLE POINTS', close: 'CLOSE!', hold: 'HOLD STOP', thanks: 'SO POLITE', screech: 'SCREECH!', bump: 'BUMP!', gig: 'GIG!', full: 'WHOLE BAND!', some: 'GOOD ENOUGH', none: 'JUST YOU, HUH', fixed: 'DRUMS TIED DOWN', aboard: ['BASS IS IN', 'KEYS ARE IN', 'MERCH IS IN'], next: 'NEXT GIG' };
const LX = [35, 65, 95, 125], VY = 150, AHEAD = 185;
let CAR = null;
function carArt() {
  if (CAR) return CAR; const C = {};
  const car = (w, h, body, f) => bakeArt(w, h, (x, B) => {
    for (const [a, b] of [[4, 5], [h - 11, 6]]) { B(0, a, w, b, '#17131f'); }
    B(2, 0, w - 4, h, INK); B(1, 1, w - 2, h - 2, INK); B(2, 1, w - 4, h - 2, body); B(2, 1, 1, h - 2, shade(body, .3)); B(w - 3, 1, 1, h - 2, shade(body, -.25)); B(3, h - 3, w - 6, 1, shade(body, -.3));
    B(3, 1, 3, 2, '#fff6c0'); B(w - 6, 1, 3, 2, '#fff6c0'); B(3, h - 2, 4, 1, '#ff4a4a'); B(w - 7, h - 2, 4, 1, '#ff4a4a'); f(B, x);
  });
  const glass = (B, y, h, w, x0) => { B(x0, y, w, h, '#3a5a86'); B(x0 + 1, y, Math.floor(w / 3), h, '#8ec4e8'); };
  const sedan = body => car(20, 32, body, B => { B(4, 8, 12, 1, INK); glass(B, 9, 4, 12, 4); B(4, 13, 12, 10, shade(body, .14)); B(4, 13, 12, 1, INK); B(5, 14, 6, 2, shade(body, .4)); B(4, 23, 12, 1, INK); glass(B, 24, 3, 12, 4); });
  C.cars = ['#e05a5a', '#f0b63c', '#7a6ad8', '#e8e4da', '#58a85a', '#e07ab0'].map(sedan);
  C.pickup = car(20, 36, '#3f8f9a', B => { B(4, 7, 12, 1, INK); glass(B, 8, 4, 12, 4); B(4, 12, 12, 5, '#57aab4'); B(4, 17, 12, 1, INK); B(3, 18, 14, 15, '#6b4a34'); for (let i = 20; i < 33; i += 3) B(3, i, 14, 1, '#54382a'); B(4, 20, 12, 10, INK); B(5, 21, 10, 8, '#c85a7a'); B(5, 21, 10, 2, '#e88aa4'); B(5, 24, 5, 4, '#dc7292'); B(11, 24, 4, 4, '#dc7292'); });      // somebody's moving a couch
  C.bus = car(22, 50, '#f5a03c', B => { B(4, 3, 14, 1, INK); glass(B, 4, 5, 14, 4); B(4, 9, 14, 1, INK); for (const y of [13, 26, 38]) { B(6, y, 10, 7, shade('#f5a03c', -.18)); B(7, y + 1, 8, 5, '#ffd08a'); } B(3, 22, 16, 1, INK); });
  C.ice = car(22, 40, '#f4f0ff', B => { B(4, 4, 14, 1, INK); glass(B, 5, 4, 14, 4); B(3, 11, 16, 26, '#ffc4dc'); for (let i = 3; i < 19; i += 4) B(i, 11, 2, 26, '#fff'); B(8, 17, 6, 6, INK); B(9, 16, 4, 6, '#ff8ac0'); B(9, 22, 4, 3, '#d89a54'); B(10, 25, 2, 3, '#d89a54'); });
  C.van = car(20, 36, '#f3e6c0', B => { B(2, 3, 16, 1, '#c8b888'); B(3, 4, 14, 1, INK); glass(B, 5, 4, 14, 3); B(3, 9, 14, 1, INK); B(3, 10, 14, 24, '#e6d5a6'); B(3, 10, 1, 24, '#fff6dc'); B(5, 11, 1, 22, '#8a7a58'); B(14, 11, 1, 22, '#8a7a58'); for (const y of [13, 21, 30]) B(4, y, 12, 1, '#8a7a58'); B(1, 14, 1, 14, '#2fa3a0'); B(18, 14, 1, 14, '#2fa3a0'); });
  // the drum kit on the roof rack: three pieces, one for each bump you've got left
  C.kit = [
    sprite(['..kkk..', '.kyyyk.', 'kyywyyk', 'kywkyyk', 'kyyyyyk', '.kyyyk.', '..kkk..'], { k: INK, y: '#ffce3c', w: '#fff6b0' }),
    sprite(['.kkkkkk.', 'krrrrrrk', 'krwwwwrk', 'krwwwwrk', 'krwwwwrk', 'krwwwwrk', 'krrrrrrk', '.kkkkkk.'], { k: INK, r: '#4f7fe0', w: '#e8f0ff' }),
    sprite(['...kkkkk...', '.kkrrrrrkk.', '.krwwwwwrk.', 'krwwwwwwwrk', 'krwwkkkwwrk', 'krwwkwkwwrk', 'krwwkkkwwrk', 'krwwwwwwwrk', '.krwwwwwrk.', '.kkrrrrrkk.', '...kkkkk...'], { k: INK, r: '#d8405a', w: '#fff6e4' })];
  C.kitAt = [[10, 9], [4, 14], [5, 22]];
  C.hole = sprite(['....bbbbbb....', '..bbkkkkkkbb..', '.bkkkddddkkkb.', 'bkkddddddddkkb', 'bkddddddddddkb', '.bkkddddddkkb.', '..bbkkkkkkbb..', '....bbbbbb....'], { b: '#8a8496', k: '#2c2634', d: '#17131f' });
  const RP = { k: '#221c2c', g: '#a8a4b8', G: '#c4c0d2', d: '#5a5468', w: '#fff', m: '#2f2838', e: '#fff' };
  const rac = legs => sprite([
    '.............kk..kk.', '............kGk..kGk', '..kkk.......kGGkkGGk', '.kdddk.....kGGGGGGGk', 'kgggddk....kwwGGGwwk', 'kddgggkkkkkkmmmwmmmk', 'kgddgggGGGGkmemwmemk', '.kggggGGGGGGkwwwwwk.', '..kkggggggggGkwmwk..', '....kggggggggGkkk...', '....kggggggggggk....'].concat(legs), RP);
  C.rac = [rac(['....kddkkkkkddk.....', '....kkk....kkkk.....']), rac(['.....kddkkkddk......', '.....kkkk.kkkk......'])];
  const kitR = legs => sprite(['.........kk.kk', '.kkk.....kGkGk', 'kddgk....kGGGk', 'kggddkkkkwwGwwk', '.kddggGGkmemmek', '..kkgggGGkwwwk', '...kggggggkkk.'].concat(legs), RP);
  C.kitten = [kitR(['...kdkkkdk....', '...kk...kk....']), kitR(['....kdkdk.....', '....kk.kk.....'])];
  // the band, waiting on the curb with their things. 13 wide, 18 tall
  const who = (hair, skin, top, legs, thing, tc) => { const f = up => sprite([
    '...kkkkk.....', '..khhhhhk....', '..khhhhhk....', '..ksssssk....', '..kskskskttt.', up ? 'k.ksssssktTt.' : '..ksssssktTt.', up ? 'skkcccccktTt.' : '.kkcccccktTt.', up ? '.kcccccccktt.' : 'kcccccccctTt.', up ? '..kcccccktTt.' : 'kskcccccktTt.', '..kcccccktTt.', '..klllllktTt.', '..kllkllkttt.', '..kkk.kkk....'], { k: INK, h: hair, s: skin, c: top, l: legs, t: tc, T: thing }); return [f(true), f(false)]; };
  C.band = [who('#3a2a22', '#e8b48a', '#4f7fe0', '#38405e', '#a8502a', '#5a2a1a'), who('#e8c25a', '#f6d0b0', '#58a85a', '#4a3a5a', '#f4f0ff', '#2a2636'), who('#7a3fa0', '#9a6644', '#f0b63c', '#2f5a6e', '#e8c89a', '#b08850')];
  C.icon = [sprite(['...kk', '...kk', '..kk.', '.kk..', 'bbb..', 'bbb..', 'bb...'], { k: '#d8c8a0', b: '#e07a3c' }), sprite(['wwwwwww', 'wkwkwkw', 'wkwkwkw', 'wwwwwww'], { w: '#fff', k: INK }), sprite(['w.www.w', 'wwwwwww', 'w.www.w', '..www..', '..www..', '..www..'], { w: '#8fe8ff' })];
  C.stop = bakeArt(17, 26, (x, B) => { B(8, 14, 2, 12, '#8a8496'); B(4, 0, 9, 17, INK); B(0, 4, 17, 9, INK); B(2, 2, 13, 13, INK); B(5, 1, 7, 15, '#ffce3c'); B(1, 5, 15, 7, '#ffce3c'); B(3, 3, 11, 11, '#ffce3c'); x.drawImage(C.kitten[0], 1, 4); });
  // the side of the road, two seasons of it: 20 wide, 160 tall, wraps around
  const side = (grass, walk, right) => bakeArt(20, 160, (x, B) => {
    B(0, 0, 20, 160, grass); for (let i = 0; i < 60; i++) B((i * 7) % 11, (i * 29) % 160, 1, 2, i % 2 ? shade(grass, .12) : shade(grass, -.12)); B(11, 0, 7, 160, walk); for (let j = 0; j < 160; j += 16) B(11, j, 7, 1, shade(walk, -.18)); B(18, 0, 2, 160, '#e8e2d4'); B(18, 0, 1, 160, shade(walk, .3)); for (let j = 0; j < 160; j += 20) B(18, j, 2, 1, '#a8a294');
    const tree = (y, c) => { disc(x, 2, y + 2, 9, 'rgba(20,14,40,.25)'); disc(x, 1, y, 9, INK); disc(x, 1, y, 8, c); disc(x, 0, y - 2, 5, shade(c, .2)); B(4, y - 4, 2, 1, shade(c, .5)); }, bush = (y, c) => { disc(x, 6, y, 4, INK); disc(x, 6, y, 3, c); B(5, y - 2, 2, 1, shade(c, .4)); };
    if (right) { tree(26, '#e09a3c'); bush(52, '#5a9a4a'); B(5, 84, 5, 6, INK); B(6, 85, 3, 4, '#4f7fe0'); B(6, 85, 3, 1, '#8ab0ff'); tree(120, '#5a9a4a'); } else { bush(20, '#5a9a4a'); tree(60, '#5a9a4a'); B(6, 94, 5, 7, INK); B(7, 95, 3, 5, '#ffce3c'); B(6, 97, 5, 1, '#e8a020'); tree(134, '#e09a3c'); }
  });
  C.side = [[side('#7fae5c', '#cfc6b8'), side('#7fae5c', '#cfc6b8', 1)], [side('#6a8f6c', '#b8aebc'), side('#6a8f6c', '#b8aebc', 1)], [side('#4c6a60', '#9a94ac'), side('#4c6a60', '#9a94ac', 1)]];
  C.road = ['#5d5968', '#544f66', '#454159'].map(c => bakeArt(120, 320, (x, B) => {
    B(0, 0, 120, 320, c); for (let i = 0; i < 340; i++) B((i * 47) % 120, (i * 83) % 320, 1 + i % 2, 1, i % 2 ? shade(c, .09) : shade(c, -.12));
    for (const [a, y, h] of [[8, 30, 46], [68, 150, 60], [96, 262, 40], [38, 226, 34]]) { B(a, y, 15, h, shade(c, -.09)); B(a, y, 15, 1, shade(c, -.2)); B(a, y + h, 15, 1, shade(c, .1)); }                                  // patched, twice
    for (const [a, y] of [[45, 96], [105, 210]]) { disc(x, a, y, 6, shade(c, -.3)); disc(x, a, y, 5, shade(c, .12)); for (let i = -3; i < 4; i += 2) B(a - 3, y + i, 7, 1, shade(c, -.2)); }
    for (let i = 0; i < 22; i++) B(72 + Math.round(Math.sin(i * .8) * 2) + (i >> 3), 20 + i * 2, 1, 2, shade(c, -.28)); for (let i = 0; i < 18; i++) B(18 + Math.round(Math.sin(i * .7) * 2), 270 + i * 2, 1, 2, shade(c, -.28));
    for (let y = 0; y < 320; y += 40) for (const l of [30, 60, 90]) { B(l - 1, y + 4, 2, 18, '#e8e2d4'); B(l - 1, y + 21, 2, 1, '#a8a294'); }
  }));
  C.glow = bakeArt(40, 70, x => { for (let j = 0; j < 70; j += 1) { const w = 5 + (70 - j) * .2; x.fillStyle = `rgba(255,236,160,${(.32 * j / 70).toFixed(3)})`; x.fillRect(20 - w, j, w * 2, 1); } });
  C.lamp = bakeArt(56, 60, (x, B) => { for (let r = 27; r > 3; r -= 3) disc(x, 28, 30, r, 'rgba(255,214,130,.035)'); disc(x, 28, 30, 3, 'rgba(255,240,190,.5)'); });
  // the van from the side, for the first picture: somebody's sign has lost its F
  C.big = bakeArt(118, 62, (x, B) => {
    B(4, 16, 108, 36, INK); B(8, 14, 98, 4, INK); B(5, 17, 106, 34, '#f3e6c0'); B(9, 15, 96, 3, '#fff6dc'); B(5, 38, 106, 5, '#2fa3a0'); B(5, 43, 106, 1, '#1f7472'); B(5, 47, 106, 4, '#d8c898');
    B(86, 20, 22, 14, INK); B(87, 21, 20, 12, '#8ec4e8'); B(88, 21, 6, 12, '#c4e6f8'); B(79, 19, 1, 31, '#a89868'); B(81, 36, 3, 2, INK); B(110, 40, 4, 6, INK); B(110, 41, 3, 4, '#fff6a0'); B(3, 40, 3, 6, '#ff5a5a'); B(104, 48, 12, 4, INK); B(105, 49, 10, 2, '#a8a2b8'); B(1, 48, 10, 4, INK); B(2, 49, 8, 2, '#a8a2b8');
    B(10, 11, 74, 1, '#8a7a58'); for (const i of [12, 34, 58, 82]) B(i, 11, 1, 4, '#8a7a58');
    disc(x, 26, 5, 7, INK); disc(x, 26, 5, 6, '#d8405a'); disc(x, 26, 5, 4, '#fff6e4'); disc(x, 26, 5, 1, INK); B(42, 3, 15, 9, INK); B(43, 4, 13, 7, '#4f7fe0'); B(43, 4, 13, 2, '#e8f0ff'); B(64, 5, 16, 3, INK); B(65, 6, 14, 1, '#ffce3c'); B(71, 7, 2, 5, INK);
    text(x, 'THE LATE  EES', 42, 25, '#a8325a', { align: 'center' }); text(x, 'F', 54, 25, '#e0d0a4');
  });
  C.wheel = [0, 1].map(i => bakeArt(17, 17, (x, B) => { disc(x, 8, 8, 8, INK); disc(x, 8, 8, 6, '#3a3446'); disc(x, 8, 8, 3, '#c8c4d8'); if (i) { B(8, 5, 1, 7, INK); B(5, 8, 7, 1, INK); } else { B(6, 6, 2, 2, INK); B(9, 9, 2, 2, INK); B(9, 6, 2, 2, INK); B(6, 9, 2, 2, INK); } }));
  return (CAR = C);
}

export const LANE = {
  id: 'lane', name: 'Lane Dodge', how: 'Get the van to the gig.', sounds: ['car_pass', 'thwack', 'drum_tap', 'board_game_crash', 'coin', 'pop', 'scurry', 'cheer', 'plow_toot', 'tick', 'sock_squeak', 'whoomp', 'rimshot'],
  pads: [{ label: '\u25C0', color: '#58d0f0' }, { label: 'STOP', color: '#ff7a6a' }, { label: '\u25B6', color: '#58d0f0' }],
  look: { body: '#2f8f8c', trim: '#ffce3c', sign: '#2a2450', letters: '#fff4b0', glow: '#ff5a8c', art(g, w, h, on) { const n = Math.ceil(h / 2); for (let i = 0; i < 4; i++) { g.fillStyle = on ? ['#ff5a8c', '#ff8a5a', '#ffce3c', '#58d0f0'][i] : '#2f2a48'; g.fillRect(0, h - 6 + i, Math.round(w * (.2 + i * .06)), 1); g.fillRect(w - Math.round(w * (.2 + i * .06)), h - 6 + i, w, 1); } } },
  overLine: 'The van\u2019s smoking. You\u2019re walking.', overSecs: 2.4, overSound: 'board_game_crash', score: 0, over: false, lives: 3, titleY: 124,
  start(ctx, w, h, o) {
    this.C = carArt(); this.o = o; this.r = o.rnd; this.t = 0; this.tau = 0; this.s = 0; this.v = 60; this.lane = 1; this.x = LX[1]; this.braking = false; this.score = 0; this.over = false; this.lives = 3; this.cars = []; this.still = []; this.safeT = 0; this.shake = 0;
    this.leg = 0; this.fx = new Bits(); this.says = new Says(); this.legend = 0; this.gold = 0; this.chain = 0; this.chainT = 0; this.left = [-9, -9, -9, -9]; this.drums = []; this.dead = 0; this.met = 0; this.best = {}; this.near = 0; this.gigs = 0; this.hits = []; this.setLeg(0);
  },
  // one drive to one gig, written out ahead by when each thing reaches the van
  setLeg(n) {
    this.leg = n; const r = this.r, base = this.tau, E = this.E = [], L = 38, hard = Math.min(1, n * .3), gap0 = (n ? 1.6 : 2) - hard * .4, gap1 = (n ? 1.15 : 1.3) - hard * .35; this.vmax = 116 + Math.min(5, n) * 20; this.v0 = this.vmax * .86; this.legLen = L; this.legAt = base; this.band = [0, 0, 0]; this.end = base + L; this.done = false;
    const sides = r() < .5 ? [0, 3, 0] : [3, 0, 3], stops = [8.5, 17.5, 32], cross = [24.5].concat(n > 1 ? [12.8] : []); let safe = this.lane, a = n ? 2.4 : 3.6;
    stops.forEach((t, i) => E.push({ at: base + t, k: 'band', i, lane: sides[i] })); cross.forEach(t => E.push({ at: base + t, k: 'cross' })); E.push({ at: this.end, k: 'gig' });
    while (a < L - 1.6) {
      const c = cross.find(q => a > q - 2.7 && a < q + 1.1); if (c) { a = c + 1.2; safe = clamp(safe, 1, 2); continue; }
      const st = stops.findIndex(q => Math.abs(a - q) < 1.05); let go = st >= 0 ? sides[st] : clamp(safe + [-1, 0, 1, 1, -1][Math.floor(r() * 5)], 0, 3); if (st < 0) { const nx = stops.findIndex(q => q > a && q - a < 2.4); if (nx >= 0 && Math.abs(go - sides[nx]) > 1) go = clamp(safe + Math.sign(sides[nx] - safe), 0, 3); }
      const free = [0, 1, 2, 3].filter(l => l !== go), many = st >= 0 ? 1 : a < 11 && !n ? 1 : r() < .3 + hard * .35 ? 3 : r() < .75 ? 2 : 1, take = []; while (take.length < many) take.push(free.splice(Math.floor(r() * free.length), 1)[0]);
      // always one where you'd be if you did nothing, so there's always something to do
      if (safe !== go && !take.includes(safe)) take[0] = safe;
      let long = 32; const pick = () => { const q = r(); return q < .7 ? this.C.cars[Math.floor(r() * 6)] : q < .82 ? this.C.pickup : q < .91 ? this.C.bus : this.C.ice; };
      take.forEach((l, i) => { if (st >= 0 && l === sides[st]) return; const hole = i === 0 && r() < .2 + hard * .1; const im = pick(); if (!hole) long = Math.max(long, im.height); E.push({ at: base + a, k: hole ? 'hole' : 'car', lane: l, im, dy: hole ? 0 : Math.round(r() * 8) }); });
      if (n > 0 && many < 3 && st < 0 && r() < .25 + hard * .3) { const o = [0, 1, 2, 3].filter(l => l !== go && !take.includes(l)), c = E.filter(e => e.at === base + a && e.k === 'car').find(e => o.some(l => Math.abs(l - e.lane) === 1)); if (c) c.to = o.find(l => Math.abs(l - c.lane) === 1); }
      safe = go; a += gap0 + (gap1 - gap0) * a / L + r() * .18 + (long - 32) / (this.vmax * .6);      // a bus takes longer to get past, so the next one waits
    }
    E.sort((p, q) => p.at - q.at);
  },
  vt() { return this.vmax * .27; },
  spawn(e) {
    const r = this.r, y = VY - AHEAD - 20; e.up = true;
    if (e.k === 'car') { const im = e.im; this.cars.push({ lane: e.lane, x: LX[e.lane], y: y - im.height / 2 - e.dy, w: im.width, h: im.height, im, to: e.to, bl: 0, v: this.vt(), seen: false }); }
    else this.still.push({ k: e.k, lane: e.lane, x: e.lane == null ? 0 : LX[e.lane], y: y, i: e.i, t: 0 });
  },
  touch(kind, x, y, pad) {
    if (kind === 'down') { if (pad === 1) this.braking = true; else this.go(pad ? 1 : -1); } if (kind === 'up' && pad === 1) this.braking = false;
  },
  key(k, on) { if (k === 'left' && on) this.go(-1); if (k === 'right' && on) this.go(1); if (k === 'down' || k === 'fire') this.braking = on; },
  go(d) { if (this.over || this.parked) return; const l = clamp(this.lane + d, 0, 3); if (l === this.lane) { this.lean = d * 2; return; } this.left[this.lane] = this.t; this.lane = l; this.o.sfx('tick', { vol: .35 }); this.lean = d * 3; },
  add(n, x, y, col) { n *= this.gold > 0 ? 2 : 1; this.score += n; if (x != null) this.says.num('+' + n, x, y, col || '#fff'); },
  bump(why) {
    if (this.safeT > 0 || this.over || this.parked) return; this.lives--; this.safeT = 1.7; this.shake = .35; this.chain = 0; this.hits.push(why + '@' + this.t.toFixed(1)); const k = 2 - this.lives, C = this.C, im = C.kit[clamp(k, 0, 2)];
    this.drums.push({ im, x: this.x, y: VY - 4, vx: (this.r() < .5 ? -1 : 1) * (26 + this.r() * 22), vy: -34, t: 0 }); this.o.sfx(why === 'hole' ? 'whoomp' : 'thwack'); this.o.sfx('drum_tap', { vol: .8 }); this.fx.burst(9, this.x, VY - 16, 60, ['#fff', '#ffce3c', '#ff7a6a'], this.r);
    if (this.lives <= 0) { this.over = true; this.dead = 0; this.says.m = null; } else this.says.say(LD.bump, '#ff9a7a', .8);
  },
  step(dt) {
    this.t += dt; const o = this.o, r = this.r; this.safeT = Math.max(0, this.safeT - dt); this.shake = Math.max(0, this.shake - dt); this.lean = (this.lean || 0) * Math.exp(-9 * dt); this.fx.step(dt); this.says.step(dt); if (this.over) return;
    if (this.parked) return this.atGig(dt);
    const X = this.still.find(q => q.k === 'cross' && q.go != null && q.y < VY), room = X ? VY - 24 - (X.y + 9) : 0, want = this.braking ? (room > 3 ? Math.min(this.vmax * .8, room * 2.4) : 0) : this.v0 + (this.vmax - this.v0) * clamp((this.tau - this.legAt) / this.legLen, 0, 1); this.v += clamp(want - this.v, -300 * dt, (this.v < 90 ? 170 : 60) * dt);
    this.x += clamp(LX[this.lane] - this.x, -270 * dt, 270 * dt); this.tau += dt * this.v / this.vmax * 1.04; this.s += this.v * dt; this.add(this.v * dt * .1); this.gold = Math.max(0, this.gold - dt); this.chainT -= dt; if (this.chainT <= 0) this.chain = 0;
    if (!this.gold) this.legend = Math.max(0, this.legend - dt * .012);
    for (const e of this.E) if (!e.up) { const rel = e.k === 'car' ? this.vmax - this.vt() : this.vmax; if (this.tau >= e.at - (AHEAD + 20) / rel) this.spawn(e); }
    // the traffic: slower than you, all the same speed, so a gap stays a gap. A blinker first, then the lane change
    const jam = clamp(this.v / (this.vmax * .7), 0, 1);      // when you slow down, so does everybody, so the gaps you saw are the gaps you get
    for (const c of this.cars) {
      c.y += (this.v - (c.run ? c.v : c.v * jam)) * dt; if (c.to != null && c.y > -6) { c.bl += dt; if (c.bl > .75) { const d = LX[c.to] - c.x; c.x += clamp(d, -70 * dt, 70 * dt); if (Math.abs(d) < 1) { c.lane = c.to; c.to = null; } } }
      if (c.run) c.v += 240 * dt; const dy = Math.abs(c.y - VY), hy = (c.h + 34) / 2 - 4;
      if (dy < hy && !c.hit && this.safeT <= 0 && Math.abs(c.x - this.x) < (c.w + 18) / 2 - 4) { c.hit = c.run = true; const side = Math.abs(c.x - this.x) > 9 && dy < hy - 7; if (side) { this.lane = LX.reduce((b, q, i) => Math.abs(q - this.x) < Math.abs(LX[b] - this.x) ? i : b, 0); if (Math.abs(LX[this.lane] - c.x) < 15) this.lane = clamp(this.lane + Math.sign(this.x - c.x), 0, 3); } this.v = Math.min(this.v, 42); this.bump('car'); if (this.over) return; }
      if (!c.seen && c.y > VY - hy) { c.seen = true; if (!c.hit && this.t - this.left[c.lane] < .5 && Math.abs(LX[c.lane] - this.x) > 12) this.closeCall(c); }
    }
    this.cars = this.cars.filter(c => c.y < 250 && c.y > -320);
    for (const q of this.still) { q.t += dt; q.y += this.v * dt; this['at_' + q.k](q, dt); if (this.over || this.parked) break; } this.still = this.still.filter(q => q.y < 260 && !q.gone);
    for (const d of this.drums) { d.t += dt; d.x += d.vx * dt; d.vy += 90 * dt; d.y += (d.vy * .4 + this.v * .8) * dt; } this.drums = this.drums.filter(d => d.y < 230);
    if (this.gold > 0 && r() < dt * 20) this.fx.add({ x: this.x + r() * 16 - 8, y: VY + 16, vy: 50, life: .4, c: r() < .5 ? '#ffce3c' : '#fff6b0' }); if (this.braking && this.v > 30) this.fx.add({ x: this.x + (r() < .5 ? -7 : 7), y: VY + 17, vy: 20, life: .3, w: 2, c: '#b8b2c4', fade: 1 });
  },
  closeCall(c) {
    this.near++; this.chain = Math.min(5, this.chain + 1); this.chainT = 4; const side = Math.sign(c.x - this.x), n = 25 * this.chain; this.add(n, this.x + side * 6, VY - 24, '#ffce3c'); this.o.sfx('car_pass', { vol: .5 }); for (let i = 0; i < 8; i++) this.fx.add({ x: this.x + side * 11, y: VY - 14 + i * 3, vx: -side * (10 + this.r() * 40), vy: 30 + this.r() * 50, life: .25 + this.r() * .2, w: 1, c: i % 2 ? '#fff6b0' : '#ffce3c' });
    if (this.gold > 0) return; this.legend += .2; if (this.legend >= .999) { this.legend = 0; this.gold = 8; this.says.say(LD.legend, '#ffce3c', 1.2); this.o.sfx('plow_toot'); } else if (this.chain === 1) this.says.say(LD.close, '#fff6b0', .6, { size: 1, y: 118 });
  },
  at_hole(q) { if (!q.hit && Math.abs(q.y - (VY + 6)) < 13 && Math.abs(q.x - this.x) < 13) { q.hit = true; this.v *= .7; this.bump('hole'); } },
  at_band(q) {
    if (!q.on && Math.abs(q.y - VY) < 24 && Math.abs(this.x - q.x) < 9) { q.on = true; this.band[q.i] = 1; this.add(100, q.x, VY - 26, '#8fe8ff'); this.says.say(LD.aboard[q.i], '#8fe8ff', 1); this.o.sfx('pop'); this.fx.burst(8, q.x, VY - 8, 50, ['#8fe8ff', '#fff'], this.r); }
  },
  // the raccoons: the crossing is marked, the road before it is empty, and the first one a run is a free lesson. The van always stops; what's yours is how
  at_cross(q, dt) {
    if (q.go == null && q.y > -26) { q.go = 0; this.o.sfx('scurry', { vol: .6 }); this.says.say(LD.hold, '#ffce3c', 1.6); } if (q.go == null) return; q.go += dt; q.x = 4 + q.go * 46; const clear = q.x - 54 > 140, room = VY - 24 - (q.y + 9); q.clear = clear;
    if (clear) { if (!q.paid && q.y < VY) { q.paid = true; if (!q.hard) { this.add(150, this.x, VY - 26, '#9af08a'); this.says.say(LD.thanks, '#9af08a', .9); } } return; }
    if (room <= 0 && q.y < VY) { if (this.v > 48 && !q.hard) { q.hard = true; this.o.sfx('sock_squeak'); this.shake = .3; for (let i = 0; i < 8; i++) this.fx.add({ x: this.x + (i % 2 ? 7 : -7), y: VY + 16 + i, vy: 14, life: .5, w: 3, c: '#c8c2d4', fade: 1 }); if (this.met++) this.bump('raccoon'); else this.says.say(LD.screech, '#ff9a7a', .8); } this.v = 0; q.y = VY - 33; this.s = Math.floor(this.s); } else if (!q.told) { q.told = true; }
    if (clear) this.met++;
  },
  at_gig(q) { if (q.y > VY - 34) { this.parked = { t: 0, n: 0, y: q.y }; this.lane = 3; this.gigQ = q; this.v = 0; this.cars = this.cars.filter(c => Math.abs(c.x - LX[3]) > 20 || c.y < 60); this.braking = false; } },
  atGig(dt) {
    const p = this.parked, n = this.band.reduce((a, b) => a + b, 0); p.t += dt; this.x += clamp(LX[3] - this.x, -160 * dt, 160 * dt); for (const c of this.cars) c.y -= c.v * dt;
    if (p.n === 0 && p.t > .45) { p.n = 1; this.gigs++; const pts = 200 + n * 150 + (n === 3 ? 150 : 0); this.add(pts, 118, 104, '#ffce3c'); this.says.say(LD.gig, '#ffce3c', 1.1); this.o.sfx('cheer'); if (!this.o.still) this.fx.burst(20, 120, 90, 80, ['#ff5a8c', '#ffce3c', '#58d0f0', '#7be07a'], this.r, { g: 60, life: 1 }); }
    if (p.n === 1 && p.t > 1.6) { p.n = 2; this.says.say(n === 3 ? LD.full : n ? LD.some : LD.none, n === 3 ? '#9af08a' : '#fff', 1); if (n === 3) { if (this.lives < 3) this.lives++, p.fix = true; this.o.sfx('rimshot'); } }
    if (p.n === 2 && p.t > 2.7) { p.n = 3; if (p.fix) this.says.say(LD.fixed, '#9af08a', .9); else this.says.say(LD.next, '#fff4b0', .9); }
    if (p.t > 3.7) { this.parked = null; this.still = this.still.filter(q => q === this.gigQ); this.gigQ.k = 'past'; this.cars = []; this.setLeg(this.leg + 1); this.safeT = 1; }
  },
  at_past() {},
  report() { return 'gigs ' + this.gigs + ' close ' + this.near + ' bumps ' + (this.hits || []).join(','); },
  // ---------------------------------------------------------------- the picture
  draw(g) {
    const C = this.C, sh = this.shake > 0 && !this.o.still ? Math.round(Math.sin(this.t * 90) * 2 * this.shake / .35) : 0, z = Math.min(2, this.leg % 3), off = Math.floor(this.s); g.save(); g.translate(sh, 0);
    const oy = off % 320, sy = off % 160; for (let y = oy - 320; y < 200; y += 320) g.drawImage(C.road[z], 20, y); for (let y = sy - 160; y < 200; y += 160) { g.drawImage(C.side[z][0], 0, y); g.save(); g.translate(160, y); g.scale(-1, 1); g.drawImage(C.side[z][1], 0, 0); g.restore(); }
    for (const q of this.still) this['draw_' + q.k](g, q);
    for (const c of this.cars) { R(g, c.x - c.w / 2 + 2, c.y - c.h / 2 + 3, c.w, c.h, 'rgba(20,12,36,.28)'); put(g, c.im, c.x - c.w / 2, c.y - c.h / 2); if (c.to != null && c.bl > 0 && Math.floor(c.bl * 7) % 2 === 0) { const d = c.to > c.lane ? 1 : -1, x = c.x + d * (c.w / 2 - 1); R(g, x - 2, c.y - c.h / 2 + 2, 4, 3, '#ffb020'); R(g, x - 2, c.y + c.h / 2 - 4, 4, 3, '#ffb020'); } if (c.run && c.v < 160) text(g, '!', c.x, c.y - c.h / 2 - 11, '#fff', { align: 'center', outline: INK }); }
    for (const d of this.drums) { const h = Math.abs(Math.sin(d.t * 7)) * 7 * Math.max(0, 1 - d.t); R(g, d.x - 4, d.y + 4, 8, 2, 'rgba(20,12,36,.3)'); put(g, d.im, d.x - d.im.width / 2, d.y - d.im.height / 2 - h); }
    this.drawVan(g); this.fx.draw(g);
    for (const q of this.still) if (q.k === 'cross') this.sign(g, q);
    if (z) { g.fillStyle = z === 1 ? 'rgba(120,50,110,.17)' : 'rgba(24,18,84,.36)'; g.fillRect(-4, 0, 168, 200); g.globalCompositeOperation = 'lighter'; if (!this.over) g.drawImage(C.glow, Math.round(this.x) - 20, VY - 84); if (z === 2) { for (let y = off % 96 - 96; y < 230; y += 96) { g.drawImage(C.lamp, -14, y - 22); g.drawImage(C.lamp, 118, y + 26); } } for (const c of this.cars) for (const d of [-1, 1]) R(g, c.x + d * (c.w / 2 - 5) - 2, c.y + c.h / 2 - 3, 4, 2, 'rgba(255,40,40,.75)'); g.globalCompositeOperation = 'source-over'; }
    g.restore(); this.bars(g); this.says.draw(g, this.parked ? 30 : 64);
  },
  drawVan(g) {
    const C = this.C, bob = this.v > 20 && !this.o.still ? Math.floor(this.t * 9) % 2 * .5 : 0, x = Math.round(this.x), y = Math.round(VY - 18), tilt = clamp(Math.round(this.lean || 0), -2, 2); if (this.safeT > 0 && !this.over && Math.floor(this.t * 14) % 2) return;
    R(g, x - 8, y + 3, 20, 36, 'rgba(20,12,36,.32)'); g.save(); if (tilt) g.transform(1, 0, -tilt / 36, 1, tilt * (y + 18) / 36, 0); g.drawImage(C.van, x - 10, y); if (this.gold > 0) { g.globalAlpha = .28 + .14 * Math.sin(this.t * 9); R(g, x - 8, y + 1, 16, 34, '#ffce3c'); g.globalAlpha = 1; }
    for (let i = 3 - this.lives; i < 3; i++) g.drawImage(C.kit[i], x - 10 + Math.floor(C.kitAt[i][0]), y + Math.floor(C.kitAt[i][1]) - (bob ? 1 : 0)); if (this.braking && !this.over) { R(g, x - 8, y + 33, 5, 3, '#ff3a3a'); R(g, x + 3, y + 33, 5, 3, '#ff3a3a'); }
    g.restore();
  },
  draw_hole(g, q) { put(g, this.C.hole, q.x - 7, q.y - 4); },
  draw_band(g, q) {
    const L = q.lane === 0, x = L ? 3 : 144, y = q.y; if (!q.on) { const on = Math.floor(this.t * 5) % 2; g.globalAlpha = on ? .55 : .35; R(g, q.x - 13, y - 20, 26, 40, '#58d0f0'); g.globalAlpha = 1; for (const [a, b] of [[-13, -20], [9, -20], [-13, 18], [9, 18]]) R(g, q.x + a, y + b, 4, 2, '#e8fbff'); for (const [a, b] of [[-13, -20], [11, -20], [-13, 14], [11, 14]]) R(g, q.x + a, y + b, 2, 6, '#e8fbff');
      const k = Math.floor(this.t * 4) % 2; put(g, this.C.icon[q.i], q.x - 3, y - 4 - k); R(g, x + 1, y + 6, 11, 3, 'rgba(20,12,36,.3)'); g.save(); if (!L) { g.translate(2 * x + 13, 0); g.scale(-1, 1); } put(g, this.C.band[q.i][k], x, y - 7); g.restore(); }
    R(g, L ? 14 : 143, y - 32, 3, 22, INK); R(g, L ? 9 : 140, y - 36, 11, 8, INK); R(g, L ? 10 : 141, y - 35, 9, 6, '#4f7fe0'); R(g, L ? 12 : 143, y - 33, 5, 2, '#fff');
  },
  draw_cross(g, q) { for (let i = 0; i < 8; i++) R(g, 24 + i * 15, q.y - 9, 8, 18, '#ece6d8'); R(g, 20, q.y + 15, 120, 2, '#ece6d8'); if (q.go == null || q.clear && q.x > 215) return; const f = Math.floor(this.t * 9) % 2, C = this.C; for (let i = 0; i < 4; i++) { const x = q.x - (i ? 6 + i * 16 : 0), im = i ? C.kitten[(f + i) % 2] : C.rac[f]; if (x > -14 && x < 164) { R(g, x - 6, q.y + 5, 13, 2, 'rgba(20,12,36,.35)'); put(g, im, x - im.width / 2, q.y + 6 - im.height); } } },
  sign(g, q) { if (q.y > -40) { put(g, this.C.stop, 141, q.y + 8); } else if (Math.floor(this.t * 6) % 2) put(g, this.C.stop, 141, 14); },
  draw_gig(g, q) {
    const y = q.y - 20; R(g, 141, y - 34, 19, 78, INK); R(g, 142, y - 33, 18, 76, '#a8405a'); for (let j = 0; j < 76; j += 6) R(g, 142 + (j % 12 ? 4 : 0), y - 33 + j, 18, 1, '#8a3048'); R(g, 143, y + 4, 12, 20, INK); R(g, 144, y + 5, 10, 18, '#ffce6a'); R(g, 148, y + 5, 2, 18, INK);
    R(g, 100, y - 34, 60, 26, INK); R(g, 102, y - 32, 57, 22, '#fff4d8'); for (let i = 0; i < 14; i++) { const on = (i + Math.floor(this.t * 6)) % 3 === 0; R(g, 101 + i * 4, y - 34, 2, 2, on ? '#ffce3c' : '#a86a2a'); R(g, 101 + i * 4, y - 10, 2, 2, on ? '#a86a2a' : '#ffce3c'); } text(g, 'TONIGHT', 131, y - 30, '#a8325a', { align: 'center' }); text(g, 'LATE FEES', 131, y - 20, INK, { align: 'center' });
    const p = this.parked; if (p && p.t > .5) this.band.forEach((b, i) => { if (!b) return; const t = clamp((p.t - .6 - i * .25) / .7, 0, 1); if (t <= 0 || t >= 1) return; put(g, this.C.band[i][Math.floor(this.t * 8) % 2], 122 + t * 22, VY - 14 - t * 8 + i * 5); });
  },
  draw_past(g, q) { this.draw_gig(g, q); },
  bars(g) {
    const C = this.C, f = clamp((this.tau - this.legAt) / this.legLen, 0, 1); R(g, 24, 3, 74, 7, INK); R(g, 25, 4, 72, 5, '#3b3650'); R(g, 25, 4, 72 * f, 5, '#2fa3a0'); R(g, 91, 3, 1, 7, '#fff'); for (let i = 0; i < 6; i++) R(g, 92 + i % 3 * 2, 4 + (i >> 1), 1, 1, '#fff'); R(g, 23 + 68 * f, 2, 8, 6, INK); R(g, 24 + 68 * f, 3, 6, 4, '#f3e6c0'); R(g, 28 + 68 * f, 3, 1, 2, '#3a5a86');
    this.band.forEach((b, i) => { g.globalAlpha = b ? 1 : .35; if (!b) { R(g, 102 + i * 12, 2, 10, 9, INK); } else R(g, 102 + i * 12, 2, 10, 9, '#2a5a7a'); put(g, C.icon[i], 103 + i * 12 + (i === 0 ? 1 : 0), 3 + (i === 1 ? 1 : 0)); g.globalAlpha = 1; });
    const w = this.gold > 0 ? this.gold / 8 : this.legend; if (w > 0) { R(g, 50, 191, 60, 6, INK); R(g, 51, 192, 58, 4, '#3b3650'); R(g, 51, 192, 58 * w, 4, this.gold > 0 && Math.floor(this.t * 8) % 2 ? '#fff6b0' : '#ffce3c'); text(g, '\u26A1', 44, 189, '#ffce3c', { align: 'center', outline: INK }); if (this.gold > 0) text(g, 'x2', 118, 189, '#ffce3c', { align: 'center', outline: INK }); }
  },
  // the drums are off and the van's had it: it rolls to the curb and smokes
  after(dt) { this.dead += dt; this.t += dt; this.shake = Math.max(0, this.shake - dt); this.lean = 0; this.v = Math.max(0, this.v - 90 * dt); this.s += this.v * dt; for (const q of this.still) q.y += this.v * dt; for (const c of this.cars) c.y += (this.v - c.v) * dt; for (const d of this.drums) { d.t += dt; d.x += d.vx * dt * Math.max(0, 1 - d.t); d.y += this.v * dt + (d.t < .5 ? 40 * dt : 0); } this.fx.step(dt); this.lane = this.x > 80 ? 3 : 0; this.x += clamp(LX[this.lane] - this.x, -40 * dt, 40 * dt); if (this.r() < dt * 16) this.fx.add({ x: this.x + this.r() * 8 - 4, y: VY - 14, vx: this.r() * 10 - 5, vy: -22, life: 1, w: 3, grow: 7, c: this.r() < .5 ? '#d8d4e0' : '#a8a2b4', fade: 1 }); },
  title(g, t) {
    const C = carArt(), k = Math.floor(t * 34), B = ['#2a2058', '#3a2a6e', '#5a3480', '#8a4488', '#c85a80', '#f08a6a']; B.forEach((c, i) => R(g, 0, i * 15, 160, 16, c)); disc(g, 118, 78, 13, '#ffce6a'); for (let i = 0; i < 5; i++) R(g, 104, 74 + i * 4, 30, 1, '#f08a6a');
    const h = [18, 26, 14, 22, 30, 16, 24, 12]; for (let i = 0; i < 10; i++) { const x = ((i * 24 - Math.floor(k * .3)) % 240 + 240) % 240 - 30, q = h[i % 8]; R(g, x, 92 - q, 20, q, '#2a2058'); R(g, x - 2, 91 - q, 24, 2, '#2a2058'); for (let a = 0; a < 2; a++) if ((i + a) % 3) R(g, x + 4 + a * 8, 96 - q, 4, 4, '#ffce6a'); }
    R(g, 0, 92, 160, 108, '#3b3650'); R(g, 0, 92, 160, 2, '#8a8496'); for (let i = 0; i < 6; i++) R(g, ((i * 40 - k * 2) % 240 + 240) % 240 - 40, 116, 20, 2, '#ece6d8'); R(g, 0, 124, 160, 76, '#221c3c'); R(g, 0, 122, 160, 2, '#8a8496');
    const j = Math.floor(t * 7) % 5 === 0 ? 1 : 0; g.drawImage(C.big, 18, 48 - j); for (const x of [30, 100]) g.drawImage(C.wheel[Math.floor(t * 12) % 2], x, 91); for (let i = 0; i < 3; i++) { const q = (t * 1.3 + i / 3) % 1; g.globalAlpha = .6 * (1 - q); R(g, 14 - q * 20, 96 - q * 8, 3 + q * 4, 3 + q * 4, '#d8d4e0'); g.globalAlpha = 1; }
    text(g, 'LANE DODGE', 80, 12, '#fff4b0', { align: 'center', size: 2, outline: INK, shadow: '#ff5a8c' });
  },
};

// ================================================================================================ PINBALL
// The Slumlord Special table. Two flippers and three bumpers, like it always had; now there's a street to buy (three houses on the right),
// R-E-N-T across the top for Rent Day (three balls at once), an alley up the left side, and a raccoon's bin that keeps your ball a moment.
// The ball is stepped 1800 times a second and a flipper never turns more than a fifth of a dot between two steps, so nothing can pass through it.
const PB = { pull: 'HOLD', letgo: 'LET GO', street: 'YOU BOUGHT THE STREET', times: 'x', rent: 'RENT DAY!', alley: 'BACK ALLEY', skill: 'NICE ONE!', saved: 'BALL\u2019S BACK', easy: 'EASY...', tilt: 'TILT', drained: 'DRAINED', bin: 'HEY! MY BALL!', letters: 'RENT' };
const BR = 3.4, GRAV = 172, VMAX = 350, FL = 24, REST = .5, UP = -.5, SWING = 16, HZ = 1800;
const PIV = [[44, 163], [106, 163]], BUMP = [[52, 73, 9], [98, 73, 9], [75, 96, 9]], POST = [47, 61, 75, 89, 103], BIN = [130, 57, 4.6], HOUSE = [[84, 95], [96, 107], [108, 119]], TOP = { x: 80, y: 46, a: 75, b: 39 };
const arch = Array.from({ length: 37 }, (_, i) => { const t = Math.PI - i / 36 * Math.PI; return [TOP.x + TOP.a * Math.cos(t), TOP.y - TOP.b * Math.sin(t)]; });
// every wall: from, to, how thick, how bouncy
const WALLS = [
  [5, 46, 5, 128, 1, .4], [5, 128, 42, 159, 1.5, .3], [145, 124, 145, 128, 1, .4], [145, 128, 108, 159, 1.5, .3],            // sides, and down to the flippers: only the gap in the middle drains
  [145, 50, 145, 77, 1, .4], [145, 77, 136, 84, 1, .4], [136, 119, 145, 125, 1, .4], [155, 46, 155, 198, 1, .3],               // the right side with the houses set into it, and the shooter lane behind it
  [18, 64, 18, 102, 1.2, .35], [18, 102, 21, 108, 1.2, .35],                                                                // the alley
].concat(arch.slice(1).map((p, i) => [arch[i][0], arch[i][1], p[0], p[1], 1, .35]), POST.map(x => [x, 33, x, 43, 1.4, .45]));
const LANEWALL = [145, 128, 145, 198, 1, .3], UNDER = [[41, 170, 41, 206, 1, .2], [109, 170, 109, 206, 1, .2]], GATE = [145, 50, 143, 25, 1, .4];
let PIN = null;
function pinArt() {
  if (PIN) return PIN; const P = {};
  P.table = bakeArt(160, 200, (x, B) => {
    B(0, 0, 160, 200, '#0b1022'); const img = x.createImageData(160, 200), d = img.data, hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], C1 = hex('#17264c'), C2 = hex('#1d3060'), C3 = hex('#0b1022'), W1 = hex('#22203f');
    const inside = (a, b) => { if (b < TOP.y) { const q = (a - TOP.x) / TOP.a, w = (b - TOP.y) / TOP.b; return q * q + w * w <= 1; } if (a < 5 || a > 155) return false; return true; };
    for (let j = 0; j < 200; j++) for (let i = 0; i < 160; i++) {
      let c = C3; if (inside(i + .5, j + .5)) { const an = Math.atan2(j - 176, i - 75), k = Math.floor((an + Math.PI) / (Math.PI / 15)); c = k % 2 ? C1 : C2; if (i > 145) c = hex('#101a36'); const f = j > 128 && (i < 75 ? (i - 5) * 31 / 37 + 128 : (145 - i) * 31 / 37 + 128); if (f && j > f && i < 145 && (i < 44 || i > 106)) c = W1; }
      const o = (j * 160 + i) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    // the street: a road up the middle with a round end, and roofs along the top
    disc(x, 75, 137, 17, '#2a4078'); disc(x, 75, 137, 16, '#223566'); for (let j = 152; j < 168; j += 6) B(74, j, 2, 3, '#3d5796');
    for (const [a, b, c] of [[26, 24, '#26407e'], [118, 22, '#26407e']]) { B(a, b, 12, 7, c); for (let i = 0; i < 6; i++) B(a + 5 - i, b - 5 + i, 2 + i * 2, 1, c); B(a + 3, b + 2, 2, 2, '#ffce6a'); B(a + 8, b + 2, 2, 2, '#ffce6a'); }
    for (let i = 0; i < 20; i++) B(12 + (i * 37) % 136, 12 + (i * 23) % 22, 1, 1, i % 3 ? '#5a76b8' : '#c8d8ff'); 
    text(x, 'SLUMLORD', 76, 131, '#4a68ac', { align: 'center' }); text(x, 'SPECIAL', 76, 141, '#4a68ac', { align: 'center' });
    // the apron
    for (let j = 134; j < 200; j += 4) for (let i = 6; i < 145; i++) { if (i >= 42 && i <= 108) continue; const e = (i < 75 ? i - 5 : 145 - i) * 31 / 37 + 131; if (j > e + 3 && (i + j) % 8 < 4) B(i, j, 1, 1, '#2f2c58'); }
    // rails, with a light edge
    const rail = (a, b, e, f, w, c) => { const n = Math.ceil(Math.hypot(e - a, f - b) * 2); for (let i = 0; i <= n; i++) { const X = a + (e - a) * i / n, Y = b + (f - b) * i / n; B(Math.round(X - w / 2), Math.round(Y - w / 2), Math.round(w), Math.round(w), c); } };
    const all = WALLS.concat([LANEWALL, [145, 77, 145, 126, 1, .3]]); for (let y = 80; y < 123; y++) { const X = y < 84 ? 145 - Math.round((y - 77) * 9 / 7) : y > 119 ? 136 + Math.round((y - 119) * 9 / 6) : 136; B(X, y, 145 - X, 1, '#22203f'); } for (const [a, b, e, f, r] of all) rail(a, b, e, f, r * 2 + 2, INK); for (const [a, b, e, f, r] of all) rail(a, b, e, f, r * 2, '#c0567a'); for (const [a, b, e, f, r] of all) rail(a - .5, b - .5, e - .5, f - .5, Math.max(1, r * 2 - 1.4), '#ffb0c4');
    for (const X of POST) { disc(x, X, 33, 2, INK); disc(x, X, 33, 1, '#fff'); disc(x, X, 43, 2, INK); disc(x, X, 43, 1, '#fff'); }
    disc(x, BIN[0], BIN[1], 8, INK); disc(x, BIN[0], BIN[1], 7, '#8a92a8'); disc(x, BIN[0], BIN[1], 6, '#c4cad8'); disc(x, BIN[0], BIN[1], 5, '#0b0a18'); for (const [a, b] of [[-7, 0], [7, 0], [0, -7], [0, 7]]) B(BIN[0] + a, BIN[1] + b, 1, 1, '#e8ecf6');
  });
  const HP = { k: INK, r: '#d8405a', w: '#fff0c8', y: '#ffce3c', d: '#6b3a2a', b: '#4f7fe0', g: '#58a85a' };
  const hs = roof => ['....k....', '...krk...', '..krrrk..', '.krrrrrk.', 'krrrrrrrk', 'kwwwwwwwk', 'kwyywddwk', 'kwyywddwk', 'kwwwwddwk', 'kkkkkkkkk'].map(s => s.replace(/r/g, roof));
  P.house = ['r', 'b', 'g'].map(q => [sprite(hs(q), { k: INK, r: '#4a5270', b: '#4a5270', g: '#4a5270', w: '#6a7290', y: '#2a3050', d: '#3a4060' }), sprite(hs(q), HP)]);
  P.head = sprite(['.kk.....kk.', 'kGGk...kGGk', 'kGGGkkkGGGk', 'kGGGGGGGGGk', 'kwwwGGGwwwk', 'kmmmmwmmmmk', 'kmemmwmmemk', '.kmmwwwmmk.', '..kwwkwwk..', '...kwwwk...', '....kkk....'], { k: '#221c2c', G: '#a8a4b8', w: '#fff', m: '#2f2838', e: '#ffe88a' });
  P.big = bakeArt(150, 84, (x, B) => {                    // the first picture: the bottom of the table, close up
    const fl = (a, b, e, f) => { for (let i = 0; i <= 60; i++) { const t = i / 60, r = Math.round(9 - 4 * t); disc(x, Math.round(a + (e - a) * t), Math.round(b + (f - b) * t), r + 1, INK); } for (let i = 0; i <= 60; i++) { const t = i / 60, r = Math.round(9 - 4 * t); disc(x, Math.round(a + (e - a) * t), Math.round(b + (f - b) * t), r, '#2f9cc8'); } for (let i = 0; i <= 60; i++) { const t = i / 60, r = Math.round(9 - 4 * t); disc(x, Math.round(a + (e - a) * t), Math.round(b + (f - b) * t) - 1, r - 1, '#58d0f0'); } disc(x, a, b, 4, INK); disc(x, a, b, 3, '#fff'); };
    fl(14, 50, 60, 68); fl(136, 50, 92, 40); });
  P.ballBig = bakeArt(25, 25, (x, B) => { disc(x, 12, 12, 11, INK); disc(x, 12, 12, 10, '#8a94b0'); disc(x, 11, 11, 8, '#c4ccde'); disc(x, 10, 9, 5, '#e8eefa'); B(6, 5, 4, 3, '#fff'); });
  return (PIN = P);
}
const TARGETS = HOUSE.map(([a, b]) => [136, a, 136, b, 1, .45]);

export const PINBALL = {
  id: 'pinball', name: 'Pinball', how: 'Left thumb, right thumb. Keep it up.', sounds: ['flip', 'pop', 'plink', 'coin', 'thwack', 'puzzle_click', 'light_switch_1', 'scurry', 'cheer', 'jackpot', 'nope', 'whoomp', 'register', 'chair_creak', 'ball_bounce'],
  pads: [{ label: '\u25C0', color: '#58d0f0' }, { label: '\u25B6', color: '#58d0f0' }], score: 0, over: false, lives: 3, titleY: 120, overSecs: 1.6, overSound: 'whoomp', overLine: 'Drained. Like your savings.',
  look: { body: '#b8405e', trim: '#ffce3c', sign: '#14204a', letters: '#fff4b0', glow: '#58d0f0', name: 'Pinball', art(g, w, h, on) { for (let i = 0; i < 7; i++) { g.fillStyle = on ? (i % 2 ? '#1d3060' : '#24407c') : '#141c38'; g.fillRect(Math.round(i * w / 7), 0, Math.ceil(w / 7), h); } const r = Math.max(2, Math.floor(h / 5)); for (const x of [r + 3, w - r - 4]) { disc(g, x, Math.floor(h / 2), r, on ? '#ffce3c' : '#5a4a2a'); disc(g, x, Math.floor(h / 2), Math.max(1, r - 2), '#14204a'); } } },
  start(ctx, w, h, o) {
    this.P = pinArt(); this.o = o; this.r = o.rnd; this.t = 0; this.score = 0; this.over = false; this.lives = 3; this.fx = new Bits(); this.says = new Says(); this.press = [0, 0]; this.F = [0, 1].map(i => ({ a: REST, w: 0 })); this.mult = 1; this.lit = [0, 0, 0, 0]; this.owned = [0, 0, 0]; this.hot = 0; this.bump = [0, 0, 0]; this.binBall = null; this.binOff = 0; this.head = 0; this.nudges = []; this.tilted = false; this.shake = 0; this.pull = null; this.queue = 0; this.acc = 0; this.fing = new Map(); this.stat = { launch: 0, kicks: 0, drain: [], rent: 0, street: 0, alley: 0, bin: 0, save: 0, tilt: 0, maxv: 0, out: 0 }; this.alleyT = -9; this.streetT = 0; this.flash = 0; this.balls = []; this.serve();
  },
  report() { return JSON.stringify(this.stat || {}); },
  serve() { this.balls.push({ x: 150, y: 188, vx: 0, vy: 0, lane: true, still: 0, ax: 150, ay: 188, trail: [] }); this.tilted = false; this.saveT = 0; this.skill = Math.floor(this.r() * 4); this.auto = 0; this.saves = 0; },
  add(n, x, y, col) { n = n * this.mult * (this.hot > 0 ? 2 : 1); this.score += n; if (x != null) this.says.num(String(n), x, y, col || '#fff'); },
  get waiting() { return this.balls.find(b => b.lane && b.y > 186 && Math.abs(b.vy) < 6); },
  touch(kind, x, y, pad, id) {
    if (kind === 'down') { this.fing.set(id, { pad, y, t: this.t, sw: false }); this.flip(pad, true); if (this.waiting && this.pull == null) this.pull = 0; }
    else if (kind === 'move') { const f = this.fing.get(id); if (f && !f.sw && this.t - f.t < .3 && f.y - y > 24) { f.sw = true; this.nudge(f.pad); } }
    else { const f = this.fing.get(id); this.fing.delete(id); if (f) this.flip(f.pad, false); if (this.pull != null && !this.fing.size) this.launch(); }
  },
  flip(i, on) { if (i < 0) return; const n = [...this.fing.values()].filter(f => f.pad === i).length; this.press[i] = on ? 1 : n ? 1 : 0; if (on && !this.tilted) { this.o.sfx('flip', { vol: .7 }); if (!this.waiting) { if (i) this.lit.unshift(this.lit.pop()); else this.lit.push(this.lit.shift()); } } },
  launch() { const b = this.waiting, p = this.pull; this.pull = null; if (!b) return; b.vy = -(236 + 100 * p); b.vx = 0; this.stat.launch++; this.saveT = this.saves < 2 ? 12 : 0; this.skillOn = true; this.o.sfx('puzzle_click'); this.o.sfx('ball_bounce', { vol: .3 }); },
  nudge(pad) {
    if (this.tilted || this.over) return; this.nudges = this.nudges.filter(t => this.t - t < 3); this.nudges.push(this.t); this.shake = .25; this.o.sfx('chair_creak'); for (const b of this.balls) if (!b.lane) { b.vy -= 62; b.vx += (pad ? -1 : 1) * 26; }
    if (this.nudges.length >= 3) { this.tilted = true; this.stat.tilt++; this.saveT = 0; this.says.say(PB.tilt, '#ff7a6a', 2.4); this.o.sfx('nope'); } else if (this.nudges.length === 2) this.says.say(PB.easy, '#ffce3c', .8);
  },
  step(dt) {
    this.t += dt; const S = this.says; S.step(dt); this.fx.step(dt); this.shake = Math.max(0, this.shake - dt); this.flash = Math.max(0, this.flash - dt); for (let i = 0; i < 3; i++) this.bump[i] = Math.max(0, this.bump[i] - dt); if (this.pull != null) this.pull = Math.min(1, this.pull + dt / .85); if (this.hot > 0 && this.balls.length + this.queue + (this.binBall ? 1 : 0) < 2) this.hot = 0;
    this.saveT = Math.max(0, this.saveT - dt); this.binOff = Math.max(0, this.binOff - dt); this.head += ((this.binBall || this.queue ? 1 : 0) - this.head) * Math.min(1, dt * 14);
    if (this.streetT > 0 && (this.streetT -= dt) <= 0) this.owned = [0, 0, 0]; if (this.auto > 0 && (this.auto -= dt) <= 0) { this.pull = .1 + this.r() * .7; this.launch(); }
    // the raccoon looks where it's going to throw it first
    if (this.binBall) { const q = this.binBall; q.t += dt; if (q.t > .55 && q.dir == null) { q.dir = Math.floor(this.r() * 3); } if (q.t > 1.25) { this.spit(q.dir); this.binBall = null; if (this.queue) { this.queue--; this.binBall = { t: .3 }; } } }
    this.acc += dt; const h = 1 / HZ, n = Math.min(90, Math.floor(this.acc / h)); this.acc -= n * h; for (let i = 0; i < n; i++) this.sub(h);
    for (const b of this.balls) { b.trail.push([b.x, b.y]); if (b.trail.length > 5) b.trail.shift(); this.watch(b, dt); }
    const gone = this.balls.filter(b => b.y > 206); if (gone.length) { this.balls = this.balls.filter(b => b.y <= 206); for (const b of gone) this.drain(); }
  },
  spit(d) { const v = [[-150, -70], [-95, 95], [-28, 130]][d || 0]; this.balls.push({ x: BIN[0] + v[0] / 26, y: BIN[1] + v[1] / 26, vx: v[0] + this.r() * 12, vy: v[1], still: 0, ax: BIN[0], ay: BIN[1], trail: [] }); this.binOff = .7; this.o.sfx('pop'); },
  drain() {
    if (this.over) return; const left = this.balls.length + (this.binBall ? 1 : 0) + this.queue; if (left > 0) { this.o.sfx('nope', { vol: .5 }); return; }
    if (this.saveT > 0 && !this.tilted) { this.stat.save++; const k = this.saves + 1; this.serve(); this.saves = k; this.auto = .8; this.says.say(PB.saved, '#9af08a', 1.2); this.o.sfx('light_switch_1'); return; }
    this.stat.drain.push(Math.round(this.t)); this.lives--; this.mult = 1; this.o.sfx('whoomp'); if (this.lives <= 0) { this.over = true; this.says.say(PB.drained, '#ff9a7a', 3); return; } this.says.say(PB.drained, '#ff9a7a', 1.2, { size: 1 }); this.serve();
  },
  // a ball that hasn't gone anywhere for three seconds gets a kick, unless you're the one holding it
  watch(b, dt) { if (b.lane && b.y > 180) { b.still = 0; return; } if (Math.hypot(b.x - b.ax, b.y - b.ay) > 5) { b.ax = b.x; b.ay = b.y; b.still = 0; return; } const held = (this.press[0] || this.press[1]) && !this.tilted && b.y > 135; if (!held) b.still += dt; if (b.still > 3) { b.still = 0; this.stat.kicks++; this.stat.at = [Math.round(b.x), Math.round(b.y)]; b.vx += (this.r() - .5) * 160; b.vy -= 120; this.shake = .2; } },
  sub(h) {
    for (let i = 0; i < 2; i++) { const f = this.F[i], to = this.press[i] && !this.tilted && !this.over ? UP : REST, d = to - f.a, m = SWING * (to === UP ? 1 : .7) * h; if (Math.abs(d) <= m) { f.a = to; f.w = 0; } else { f.a += Math.sign(d) * m; f.w = Math.sign(d) * SWING * (to === UP ? 1 : .7); } const s = i ? -1 : 1; f.x = PIV[i][0] + s * FL * Math.cos(f.a); f.y = PIV[i][1] + FL * Math.sin(f.a); f.om = s * f.w; }
    const B = this.balls;
    for (let k = 0; k < B.length; k++) {
      const b = B[k]; b.vy += GRAV * h; const sp = Math.hypot(b.vx, b.vy); if (sp > VMAX) { b.vx *= VMAX / sp; b.vy *= VMAX / sp; } if (sp > this.stat.maxv) this.stat.maxv = Math.round(sp); b.x += b.vx * h; b.y += b.vy * h;
      if (b.lane) { if (b.y > 190) { b.y = 190; b.vy = b.vy > 20 ? -b.vy * .25 : 0; } this.seg(b, LANEWALL); this.seg(b, [145, 76, 145, 128, 1, .3]); if (b.x < 137) { b.lane = false; } }
      else { this.seg(b, GATE); if (b.x > 146.5 && b.y > 52) { this.stat.out++; b.lane = true; this.auto = .8; } }
      for (const w of WALLS) { const lo = Math.min(w[1], w[3]) - 6, hi = Math.max(w[1], w[3]) + 6; if (b.y > lo && b.y < hi) this.seg(b, w); }
      if (b.lane) continue;
      for (let i = 0; i < 3; i++) if (this.seg(b, TARGETS[i]) < -14) this.house(i);
      for (let i = 0; i < 3; i++) { const q = BUMP[i], dx = b.x - q[0], dy = b.y - q[1], d = Math.hypot(dx, dy) || 1, R0 = q[2] + BR; if (d < R0) { const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny; b.x = q[0] + nx * R0; b.y = q[1] + ny * R0; if (vn < 0) { const out = Math.max(128, -vn * .9); b.vx += (out - vn) * nx; b.vy += (out - vn) * ny; this.hit(i, b); } } }
      for (let i = 0; i < 2; i++) this.seg(b, null, i); if (b.y > 164) for (const w of UNDER) this.seg(b, w);
      if (b.y > 126 && (b.x < 42 || b.x > 108)) { const L = b.x < 75, u = L ? b.x - 5 : 145 - b.x, d = ((b.y - 128) * 37 - u * 31) / 48.27 + 1.5 + BR; if (d > 0 && d < 7) { const nx = (L ? 31 : -31) / 48.27, ny = -37 / 48.27, vn = b.vx * nx + b.vy * ny; b.x += nx * d; b.y += ny * d; if (vn < 0) { b.vx -= 1.2 * vn * nx; b.vy -= 1.2 * vn * ny; } } }      // squeezed by a flipper: never into the woodwork
      // R E N T, the alley, the bin
      if (b.y > 36 && b.y < 41 && b.x > POST[0] && b.x < POST[4]) { const c = POST.findIndex((x, j) => b.x > x && b.x < POST[j + 1]); if (c >= 0 && b.over !== c) { b.over = c; this.letter(c, b); } } else if (b.y > 48 || b.y < 28) b.over = -1;
      if (b.x < 17 && b.vy < 0) { if (b.y < 104 && b.y > 96) b.al = this.t; if (b.y < 66 && b.al && this.t - b.al < 1.5) { b.al = 0; this.alley(b); } }
      if (!this.binOff && !this.binBall && Math.hypot(b.x - BIN[0], b.y - BIN[1]) < BIN[2]) { this.binBall = { t: 0 }; B.splice(k--, 1); this.stat.bin++; this.add(300, BIN[0] - 8, BIN[1] - 16, '#c4cad8'); this.o.sfx('scurry'); if (this.stat.bin === 1) this.says.say(PB.bin, '#fff', 1); continue; }
    }
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const p = B[i], q = B[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d > 2 * BR || d === 0) continue; const nx = dx / d, ny = dy / d, o = (2 * BR - d) / 2, v = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny; p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o; if (v < 0) { const m = v * .95; p.vx += m * nx; p.vy += m * ny; q.vx -= m * nx; q.vy -= m * ny; } }
  },
  // the ball against a wall, or a flipper (w null, f which): pushed out, and it takes the flipper's own speed at the spot it touched. Gives back how hard it hit
  seg(b, w, f) {
    let ax, ay, bx, by, r, e; if (w) { ax = w[0]; ay = w[1]; bx = w[2]; by = w[3]; r = w[4]; e = w[5]; } else { ax = PIV[f][0]; ay = PIV[f][1]; bx = this.F[f].x; by = this.F[f].y; r = 0; e = .28; }
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = clamp(((b.x - ax) * dx + (b.y - ay) * dy) / L, 0, 1), qx = ax + dx * t, qy = ay + dy * t; if (!w) r = 3.4 - 1.2 * t; const nx0 = b.x - qx, ny0 = b.y - qy, d = Math.hypot(nx0, ny0); if (d >= r + BR || d === 0) return 0; const nx = nx0 / d, ny = ny0 / d; b.x = qx + nx * (r + BR); b.y = qy + ny * (r + BR);
    let sx = 0, sy = 0; if (!w) { const om = this.F[f].om; sx = -om * (qy - ay); sy = om * (qx - ax); } const vn = (b.vx - sx) * nx + (b.vy - sy) * ny; if (vn >= 0) return 0; const bounce = vn < -14 ? e : 0; b.vx -= (1 + bounce) * vn * nx; b.vy -= (1 + bounce) * vn * ny; return vn;
  },
  hit(i, b) { this.bump[i] = .16; this.add(50, BUMP[i][0], BUMP[i][1] - 13, '#ffce3c'); this.o.sfx('plink', { vol: .7 }); this.fx.burst(6, b.x, b.y, 60, ['#fff6b0', '#ffce3c'], this.r); },
  house(i) { if (this.owned[i] || this.streetT > 0) return; this.owned[i] = 1; this.add(250, 120, HOUSE[i][0] - 6, '#9af08a'); this.o.sfx('coin'); this.fx.burst(8, 134, HOUSE[i][0] + 5, 60, ['#9af08a', '#ffce3c'], this.r); if (this.owned.every(q => q)) { this.stat.street++; this.streetT = 1.6; this.add(1000); this.mult = Math.min(5, this.mult + 1); this.says.say(PB.street, '#9af08a', 1.7); this.o.sfx('register'); this.flash = .5; } },
  letter(c, b) { if (this.skillOn) { this.skillOn = false; if (c === this.skill) { this.add(1000, b.x, 50, '#ffce3c'); this.says.say(PB.skill, '#ffce3c', 1.1); this.o.sfx('cheer'); } } if (this.lit[c]) { this.add(20); return; } this.lit[c] = 1; this.add(100, b.x, 48, '#8fe8ff'); this.o.sfx('light_switch_1'); this.rent(); },
  rent() { if (!this.lit.every(q => q)) return; this.lit = [0, 0, 0, 0]; this.stat.rent++; this.add(1000); if (this.hot > 0) return; this.hot = 1; this.says.say(PB.rent, '#ffce3c', 1.8); this.o.sfx('jackpot'); this.flash = 1; this.saveT = Math.max(this.saveT, 9); if (this.binBall) this.queue += 2; else { this.queue++; this.binBall = { t: .2 }; } if (!this.o.still) this.fx.burst(26, 75, 60, 110, ['#ffce3c', '#fff6b0', '#58d0f0', '#ff5a8c'], this.r, { g: 80, life: 1 }); },
  alley(b) { this.stat.alley++; this.add(500, 24, 70, '#8fe8ff'); this.says.say(PB.alley, '#8fe8ff', .9, { size: 1 }); this.o.sfx('coin'); const q = this.lit.findIndex(l => !l); if (q >= 0) { this.lit[q] = 1; this.rent(); } },
  // ---------------------------------------------------------------- the picture
  draw(g) {
    const P = this.P, sh = this.shake > 0 && !this.o.still ? Math.round(Math.sin(this.t * 80) * 2) : 0, bl = s => Math.floor(this.t * s) % 2, off = this.tilted; g.save(); g.translate(sh, 0); g.drawImage(P.table, 0, 0);
    const lamp = (x, y, r, on, col) => { disc(g, x, y, r + 1, INK); disc(g, x, y, r, on && !off ? col : shade(col, -.68)); if (on && !off) R(g, x - 1, y - r + 1, 2, 1, '#fff'); };
    // the letters, and the one that's worth most off the plunger
    for (let i = 0; i < 4; i++) { const x = POST[i] + 7, on = this.lit[i] || this.waiting && this.skill === i && bl(5) || this.flash > 0 && bl(12); R(g, x - 4, 32, 9, 11, on && !off ? '#ffce3c' : '#26407e'); text(g, PB.letters[i], x + 1, 34, on && !off ? INK : '#7f9ce0', { align: 'center' }); }
    if (this.waiting && bl(3)) { const x = POST[this.skill] + 7; for (let i = 0; i < 3; i++) R(g, x - 2 + i, 24 + i, 5 - i * 2, 1, '#ffce3c'); }
    // arrows on the floor: the alley, the street
    for (let i = 0; i < 3; i++) { const on = Math.floor(this.t * 5) % 4 === 3 - i; for (let k = 0; k < 3; k++) R(g, 11 - k, 116 - i * 8 + k, 1 + 2 * k, 1, on && !off ? '#8fe8ff' : '#2f5a9a'); }
    for (let i = 0; i < 3; i++) if (!this.owned[i]) { const y = (HOUSE[i][0] + HOUSE[i][1]) >> 1, on = Math.floor(this.t * 4) % 3 === i; for (let k = 0; k < 3; k++) R(g, 129 - k, y - k, 1, 1 + 2 * k, on && !off ? '#9af08a' : '#2f6a5a'); }
    for (let m = 2; m <= 5; m++) { const a = -Math.PI / 2 + (m - 3.5) * .62, x = Math.round(75 + Math.cos(a) * 26), y = Math.round(138 + Math.sin(a) * 26); lamp(x, y, 5, this.mult >= m, '#ff8a3c'); text(g, m, x + 1, y - 4, this.mult >= m && !off ? INK : '#c87a4a', { align: 'center' }); }
    if (this.hot > 0) { text(g, 'x2', 76, 151, bl(6) ? '#ffce3c' : '#fff', { align: 'center', size: 1, outline: INK }); } lamp(75, 189, 3, this.saveT > 2.2 || this.saveT > 0 && bl(6), '#7be07a');
    HOUSE.forEach((h, i) => { const on = this.owned[i] && !(this.streetT > 0 && bl(8)); R(g, 135, h[0], 1, 11, on ? '#9af08a' : '#c0567a'); g.drawImage(P.house[i][on ? 1 : 0], 136, h[0] + 1); });
    BUMP.forEach((q, i) => { const on = this.bump[i] > 0, r = on ? q[2] + 1 : q[2]; disc(g, q[0] + 1, q[1] + 2, r + 1, 'rgba(6,8,24,.5)'); disc(g, q[0], q[1], r, INK); disc(g, q[0], q[1], r - 1, on ? '#fff6b0' : '#ffce3c'); disc(g, q[0], q[1], r - 4, on ? '#ff8a3c' : '#1a2742'); text(g, '$', q[0] + 1, q[1] - 4, on ? '#fff' : '#ffce3c', { align: 'center' }); R(g, q[0] - 4, q[1] - r + 2, 4, 1, '#fff'); });
    // the bin and who lives in it
    if (this.head > .1) { const hh = Math.round(this.head * 11), q = this.binBall, d = q && q.dir, dx = d == null ? 0 : [-2, -1, 0][d], dy = d == null ? 0 : [-1, 1, 2][d]; g.drawImage(P.head, 0, 0, 11, hh, BIN[0] - 5 + dx, BIN[1] + 1 - hh + dy, 11, hh); if (d != null) { const v = [[-.9, -.42], [-.7, .7], [-.2, 1]][d]; for (let i = 0; i < 3; i++) R(g, BIN[0] + v[0] * (12 + i * 4) - 1, BIN[1] + v[1] * (12 + i * 4) - 1, 2, 2, '#ffce3c'); } }
    // the plunger
    const pl = this.pull == null ? 0 : this.pull, py = 194 + Math.round(pl * 5); for (let y = py + 2; y < 200; y += 2) R(g, 147 + (y % 4 ? 0 : 1), y, 6, 1, '#c4cad8'); R(g, 146, py, 8, 2, '#ff5a8c'); if (this.waiting && !this.auto) { const c = this.pull != null ? '#9af08a' : '#ffce3c'; if (this.pull != null) { R(g, 137, 150, 6, 42, INK); R(g, 138, 191 - 40 * pl, 4, 40 * pl, pl > .8 ? '#ff7a6a' : '#ffce3c'); } if (this.pull != null || bl(2.5)) text(g, this.pull != null ? PB.letgo : PB.pull, 134, 178, c, { align: 'right', outline: INK }); }
    for (let i = 0; i < 2; i++) { const f = this.F[i], [x, y] = PIV[i], n = 26, C = off ? ['#3a4060', '#5a6284'] : ['#2f9cc8', '#58d0f0']; for (const [e, c, dy] of [[1, INK, 0], [0, C[0], 0], [-1, C[1], -.6]]) for (let k = 0; k <= n; k++) { const t = k / n, r = Math.max(0, Math.round(3 - 1.1 * t) + e); disc(g, Math.round(x + (f.x - x) * t), Math.round(y + (f.y - y) * t + dy), r, c); } R(g, x - 1, y - 1, 2, 2, '#fff'); }
    for (const b of this.balls) { b.trail.forEach(([x, y], i) => { if (Math.hypot(b.vx, b.vy) > 130) { g.globalAlpha = .07 * i; disc(g, Math.round(x), Math.round(y), 2, '#c8e0ff'); g.globalAlpha = 1; } }); const x = Math.round(b.x), y = Math.round(b.y); disc(g, x + 1, y + 2, 3, 'rgba(6,8,24,.45)'); disc(g, x, y, 4, INK); disc(g, x, y, 3, '#a8b2cc'); disc(g, x - 1, y - 1, 2, '#e4ebfa'); R(g, x - 2, y - 2, 2, 1, '#fff'); }
    this.fx.draw(g); g.restore(); this.says.draw(g, 49); if (off) { g.fillStyle = 'rgba(10,6,24,.35)'; g.fillRect(0, 0, 160, 200); this.says.draw(g, 49); }
  },
  after(dt) { this.t += dt; this.fx.step(dt); this.says.step(dt); this.sub(.0005); },
  title(g, t) {
    const P = pinArt(); for (let j = 0; j < 200; j += 2) for (let i = 0; i < 160; i += 2) { const k = Math.floor((Math.atan2(j - 60, i - 80) + Math.PI + t * .15) / (Math.PI / 12)); g.fillStyle = k % 2 ? '#17264c' : '#1d3468'; g.fillRect(i, j, 2, 2); }
    R(g, 0, 112, 160, 88, '#0f1a38'); R(g, 0, 111, 160, 1, '#58d0f0'); g.drawImage(P.big, 5, 32); const b = Math.abs(Math.sin(t * 2.6)); g.drawImage(P.ballBig, 84, Math.round(48 - b * 24)); if (b < .12) for (let i = 0; i < 5; i++) R(g, 84 + i * 6, 70 + (i % 2) * 2, 2, 2, '#fff6b0'); text(g, 'PINBALL', 80, 10, '#fff4b0', { align: 'center', size: 2, outline: INK, shadow: '#58d0f0' });
  },
};
