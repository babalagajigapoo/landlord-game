// The Bad Wheel: a round pushing the cart around Suds City, seen from above. Put your thumb down anywhere and lean it the way you want to go; it's under the room if you want to see everything.
// The round without pictures is badwheel_sim.js. What people say is Moss's, in data/shift/badwheel.json, and so are the start card and the hints (those are the game's own words).
import { Job, STRIP, clamp, INK, Snd, buzz, box, text, spr, art, put, Keep } from './repair.js';
import { sheet, has, person } from './frame.js';
import { W, H, MW, MH, TABLE, Sim } from './badwheel_sim.js';
import * as YOU from './you.js';
import { words, stamp, line as told, load as wordsFor } from './words_shift.js';
export { Sim } from './badwheel_sim.js';
export const SOUNDS = ['cart_loop', 'tumble_loop', 'squeak2', 'micro_beep', 'dryer_close_1', 'dryer_close_2', 'dryer_close_3', 'bump', 'thump', 'shirt_lay_1', 'shirt_lay_2', 'shirt_lay_3', 'fold_land_1', 'fold_land_2', 'fold_land_3', 'small_cloth_1', 'small_cloth_2', 'small_cloth_3', 'flop', 'ting_wood_1', 'ting_wood_2', 'ting_wood_3', 'splash_floor'];
// some have a few takes. Never the same one twice in a row, always at their own speed
const turn = {}, snd = (k, o) => { const n = SOUNDS.filter(q => q === k || q.replace(/_\d$/, '') === k); if (!n.length) return; turn[k] = ((turn[k] == null ? Math.floor(Math.random() * n.length) : turn[k]) + 1) % n.length; Snd.play(n[turn[k]], o); };
let A = null; const COL = [['#e2483d', '#a82a2e'], ['#4a86d8', '#2f5fa8'], ['#f5c542', '#c08a20'], ['#4fb35a', '#2f7f42'], ['#a86ad0', '#74449a']];
export const load = async () => { Snd.load(SOUNDS); await Promise.all([sheet('laundry', 'assets/biz/laundry_view').then(s => { A = s; }), sheet('wheel', 'assets/fix/badwheel'), wordsFor(['badwheel']), YOU.load()]); fill(); };
const T = k => told('badwheel', 'hints', k);
export const info = { id: 'badwheel', title: 'The Bad Wheel', kind: 'day', ghost: true, steps: [] };
const fill = () => { const s = k => told('badwheel', 'start', k); Object.assign(info, { go: s('go'), done: s('done'), undone: s('done'), best: s('best'), blurb: s('blurb'), pause: s('pause'), steps: [s('step1'), s('step2'), s('step3')] }); };
export const cardFor = () => fill();
const ink = (id, n) => A && A.frames[id + '_' + n] ? id + '_' + n : null;
const headOf = id => { const n = ink(id, 'idle_0'); if (!n) return null; const c = document.createElement('canvas'); c.width = c.height = 16; const f = A.frames[n]; spr(c.getContext('2d'), 'laundry', n, -Math.floor((f[2] - 16) / 2), -(f[3] - 19)); c.className = 'fx-face'; return c; };
// ---------------------------------------------------------------- the cart, a heap of washing and a sock, drawn once and then turned sixteen ways with hard edges
const CART = ['..kkkkkkkkkkkkkkkkkkk.', '.kwgwgwgwgwgwgwgwgwwk.', 'kbkgkkkkkkkkkkkkkkkgk.', 'kbkwkssssssssssssskwk.', 'kbkgkssssssssssssskgk.', 'kbkwkssssssssssssskwk.', 'kbkgkssssssssssssskgk.', 'kbkwkssssssssssssskwk.', 'kbkgkssssssssssssskgk.', 'kbkwkssssssssssssskwk.', 'kbkgkkkkkkkkkkkkkkkgk.', '.kwgwgwgwgwgwgwgwgwwk.', '..kkkkkkkkkkkkkkkkkkk.'];
const SOCK = ['.kkkk...', '.kwwk...', '.kaak...', '.kaakkk.', '.kaaaaak', '.kabbbbk', '..kkkkk.'], HEAP = ['..kkkkk...', '.kaaaaakk.', 'kaawaaaaak', 'kaaaabbaak', 'kabaaaaabk', 'kaaabaaabk', '.kbbaabbk.', '..kkkkkk..'], TURN = new Map();
const pic = {}; const drawn = () => { if (pic.cart) return; pic.cart = art(CART, { k: INK, w: '#eef2f6', g: '#aab6c4', s: '#7a8694', b: '#e2483d' }); COL.forEach(([a, b], i) => { const P = { k: INK, w: '#fff', a, b }; pic['sock_' + i] = art(SOCK, P); pic['load_' + i] = art(HEAP, P); }); pic.foot = art(['..k.k.k..', '.kskskskk', '.ksssssk.', '.ksssssk.', '..kssssk.', '..kssssk.', '..kssssk.', '..ksssk..', '...kkk...'], { k: INK, s: '#f0b890' }); };
const cut = n => { const s = document.createElement('canvas'); s.width = s.height = 26; spr(s.getContext('2d'), 'wheel', n, 0, 0); return s; };
function turned(c, name, a, x, y) {
  drawn(); const n = ((Math.round(a / (Math.PI / 8)) % 16) + 16) % 16, id = name + n; let q = TURN.get(id);
  if (!q) {
    const S = 28; q = document.createElement('canvas'); q.width = q.height = S; const g = q.getContext('2d');
    if (has('wheel', name + '_0')) {      // Mabel drew a quarter of a turn. The rest are those turned a whole quarter, so the bad wheel stays on its own side
      g.translate(S / 2, S / 2); g.rotate((n >> 2) * Math.PI / 2); g.drawImage(cut(name + '_' + n % 4), -13, -13);
    } else { const p = pic[name], d = p.getContext('2d').getImageData(0, 0, p.width, p.height).data, o = g.createImageData(S, S), C = Math.cos(n * Math.PI / 8), N = Math.sin(n * Math.PI / 8); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i - S / 2 + .5, v = j - S / 2 + .5, X = Math.floor(u * C + v * N + p.width / 2), Y = Math.floor(-u * N + v * C + p.height / 2); if (X < 0 || Y < 0 || X >= p.width || Y >= p.height) continue; const s = (Y * p.width + X) * 4, t = (j * S + i) * 4; for (let e = 0; e < 4; e++) o.data[t + e] = d[s + e]; } g.putImageData(o, 0, 0); }
    TURN.set(id, q);
  }
  c.drawImage(q, Math.round(x - 14), Math.round(y - 14));
}
const piece = (c, n, x, y) => { drawn(); if (has('wheel', n)) return spr(c, 'wheel', n, Math.round(x), Math.round(y)); put(c, pic[n], Math.round(x), Math.round(y)); };
const FOLK = ['gerald', 'dot', 'roni', 'feather', 'lonnie', 'walker_1', 'walker_3', 'walker_5', 'walker_7'];

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.outro = 1.8; this.words = words('badwheel', F.o); this.folk = this.r.mix(FOLK); this.bg = new Keep(); this.lay(); this.pos = {}; this.trail = []; this.spin = 0; this.fold = []; }
  layout() { this.lay(); }
  lay() { const G = this.G; this.ox = Math.round((G.AW - W) / 2); this.oy = G.top + 17 + STRIP; this.end = this.oy + H; this.rest = [G.AW / 2 + (this.F.left ? -24 : 24), Math.min((this.end + G.AH - 30) / 2, G.AH - 45)]; }
  // ---------------------------------------------------------------- the thumb: wherever it lands is the middle, and the middle comes along if you go past the edge
  down(x, y) { if (this.sim.over) return; this.hold = { x0: x, y0: y, x, y }; }
  move(x, y) { const h = this.hold; if (!h) return; h.x = x; h.y = y; const d = Math.hypot(x - h.x0, y - h.y0), m = 20; if (d > m) { h.x0 = x - (x - h.x0) / d * m; h.y0 = y - (y - h.y0) / d * m; } this.sim.push((x - h.x0) / m, (y - h.y0) / m); }
  up() { this.hold = null; this.sim.letgo(); }
  // ---------------------------------------------------------------- what happened, and what it sounds like
  hear([k, a]) {
    const s = this.sim, X = this.ox + s.x, Y = this.oy + s.y;
    if (k === 'ding') { snd('micro_beep', { vol: .35 }); if (a.kind === 'wash' && this.r() < .4) this.speak('busy'); } if (k === 'out') { snd('dryer_close', { vol: .5 }); snd('shirt_lay', { vol: .5, delay: .08 }); buzz(8); } if (k === 'in') { snd('flop', { vol: .5 }); snd('dryer_close', { vol: .6, delay: .16 }); buzz(8); }
    if (k === 'folded' || k === 'short') { snd('fold_land', { vol: .7 }); this.fold.push({ c: a.c, t: this.t }); buzz(14); this.pop(T(k), this.ox + TABLE[0] + 23, this.oy + TABLE[1] - 4, k === 'short' ? '#ffb08a' : '#b8f0a8', 1.1); if (k === 'folded') { snd('ting_wood', { vol: .5 }); if (this.r() < .4) this.speak('bye'); } }
    if (k === 'sock') { snd('small_cloth', { vol: .8 }); buzz(22); this.pop(T('sock'), clamp(X, 24, this.G.AW - 24), Y - 14, '#ffe14a', .9); this.speak('sock'); } if (k === 'found') { snd('shirt_lay', { vol: .6 }); buzz(10); this.pop(T('found'), clamp(X, 24, this.G.AW - 24), Y - 14, '#b8f0a8', .8); } if (k === 'whole') snd('ting_wood', { vol: .5 });
    if (k === 'bump' || k === 'doug') { snd(k === 'doug' ? 'thump' : 'bump', { vol: clamp(a / 60, .3, .9) }); buzz(26); this.shake = .22; this.bits.burst(5, X, Y, i => ({ vx: (i - 2) * 16, vy: -14, g: 60, life: .35, w: 2, h: 2, c: '#fff' })); if (k === 'doug') this.speak('doug', 1); }
    if (k === 'slip') { snd('splash_floor', { vol: .5 }); } if (k === 'late') this.pop(T('late'), this.G.AW / 2, this.oy + 46, '#ffe14a', 1.6); if (k === 'end') snd('dryer_close', { vol: .5 });
  }
  speak(key, now) { if (this.talking() && !now) return; const L = this.words.say(key); if (!L) return; let [id, s] = L[0]; if (id === 'customer') { const O = this.sim.loads.filter(l => l.st !== 'home' && !this.gone(l)), l = O[Math.floor(this.r() * O.length)]; id = l ? this.id(l) : 'inez'; } this.face = headOf(id) || this.town(id); this.talk = { s, key, t0: this.t, end: this.t + 1.5 + s.length * .035 }; }
  town(id) { const c = document.createElement('canvas'); c.width = c.height = 16; person(c.getContext('2d'), id, 'idle', 0, 8, 17); c.className = 'fx-face'; return c; }
  id(l) { return this.folk[l.i % this.folk.length]; } gone(l) { return l.st === 'off' && l.t > 3; }
  // ---------------------------------------------------------------- where to next. The first stage points it out
  goal() {
    const s = this.sim, d = m => Math.abs(m.x - s.x) + Math.abs(m.y - s.y), near = L => L.sort((a, b) => d(a) - d(b))[0], M = m => m && [m.x + MW / 2, m.y + MH + 8, m.y], TB = [TABLE[0] + 20, TABLE[1] - 9, TABLE[1]], wet = s.cart.some(l => l.st === 'wet'), dry = s.cart.some(l => l.st === 'dry'), full = s.cart.length > 1;
    if (dry && (full || !s.wash.some(m => m.load && !m.t))) return TB; if (wet) { const e = near(s.dry.filter(m => !m.load || !m.t)); if (e) return M(e); } if (dry) return TB; const e = near([...s.dry, ...s.wash].filter(m => m.load && !m.t)); if (e) return M(e); const k = s.socks[0]; if (k) return [k.x, k.y, k.y - 10]; return null;
  }
  // the way round the island, so nobody's told to drive through the dryers
  way(to) {
    const s = this.sim, at = y => y <= 54 ? 0 : y >= 88 ? 2 : 1, a = at(s.y), b = at(to[1]), lane = k => k ? 100 : 43; if (a === 1) { const L = s.x < 65 ? 17 : 114; return b === 1 && (to[0] < 65) === (s.x < 65) ? to : [L, lane(b === 1 ? 2 : b)]; }
    if (a === b) return to; const L = b === 1 ? (to[0] < 65 ? 17 : 114) : Math.abs(s.x - 17) + Math.abs(to[0] - 17) < Math.abs(s.x - 114) + Math.abs(to[0] - 114) ? 17 : 114; return Math.abs(s.x - L) > 6 ? [L, lane(a)] : [L, b === 1 ? to[1] : lane(b)];
  }
  show() { const s = this.sim; if (s.over || this.hold) return null; const g = this.goal(); if (!g) return null; const w = this.way(g), a = Math.atan2(w[1] - s.y, w[0] - s.x), [x, y] = this.rest; return { step: 'push', id: 'push', wait: 2.5, path: [[x, y], [x + Math.cos(a) * 20, y + Math.sin(a) * 14]] }; }
  hint() {
    const s = this.sim; if (s.over) return ''; if (s.level > 1 && !s.socks.length) return ''; if (s.socks.length && s.level < 3) return T('get'); if (s.t < 3) return T('push'); if (s.level < 1) { if (s.t < 24 && s.t > 12) return T('pull'); if (s.cart.some(l => l.st === 'wet')) return T('wet'); if (s.cart.some(l => l.st === 'dry')) return T('dry'); if (s.done < 2) return T('first'); } return '';
  }
  // ---------------------------------------------------------------- time
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); this.drain(); if (s.over && this.hold) this.hold = null; const v = s.over ? 0 : Math.abs(s.v); this.spin += v * dt; Snd.loop('cart_loop', v / 66 * .4, null, .08); const n = s.over ? 0 : [...s.wash, ...s.dry].filter(m => m.t > 0).length; Snd.loop('tumble_loop', n * .035, null, .3);
    if (v > 18 && s.lean > .55) Snd.grain('squeak2', clamp(s.lean * .5, .2, .6), { vol: .3 }); if (v > 10 && !this.rm) { this.tk = (this.tk || 0) + v * dt; if (this.tk > 5) { this.tk = 0; this.trail.push([s.x - Math.cos(s.a) * 9, s.y - Math.sin(s.a) * 9, this.t]); if (this.trail.length > 24) this.trail.shift(); } }
    this.seats(dt);
  }
  // ---------------------------------------------------------------- pictures
  room(c) {
    const G = this.G, ox = this.ox, oy = this.oy; this.bg.draw(c, [G.AW, G.AH, ox, oy, has('wheel', 'floor')].join(), G.AW, G.AH, g => {
      const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }; R(0, 0, G.AW, G.AH, '#cfe0dc'); for (let y = oy, j = 0; y < G.AH; y += 16, j++) for (let x = ox - 16, i = 0; x < G.AW; x += 16, i++) if (!spr(g, 'wheel', 'floor', x, y)) { if ((i + j) % 2) R(x, y, 16, 16, '#b8d0cc'); if ((i * 7 + j * 5) % 11 === 0) R(x + 4, y + 9, 3, 1, '#a4bfbb'); }
      R(0, oy, G.AW, G.AH, 'rgba(214,226,232,.5)'); R(0, oy, G.AW, 24, '#cfeee4'); for (let y = oy + 7; y < oy + 24; y += 8) R(0, y, G.AW, 1, '#b9e0d4'); for (let x = ox + 3; x < G.AW; x += 8) R(x, oy, 1, 24, '#b9e0d4'); R(0, oy + 24, G.AW, 4, '#a8b4bc'); R(0, oy + 27, G.AW, 1, INK); R(0, oy + 28, G.AW, 2, 'rgba(40,30,60,.22)'); R(ox + 90, oy + 4, 30, 15, INK); R(ox + 91, oy + 5, 28, 13, '#8fd0ee'); R(ox + 104, oy + 5, 2, 13, INK); R(ox + 93, oy + 7, 6, 2, '#d8f2ff'); R(ox + 109, oy + 9, 6, 2, '#d8f2ff');
      R(ox + 31, oy + 55, 68, 29, 'rgba(40,30,60,.2)'); R(ox + 32, oy + 54, 66, 28, INK); R(ox + 33, oy + 55, 64, 26, '#b8c4cc');
      if (!spr(g, 'wheel', 'floor_drain', ox + 54, oy + 96)) { R(ox + 56, oy + 97, 7, 7, '#8aa5a2'); for (let i = 0; i < 3; i++) R(ox + 57, oy + 98 + i * 2, 5, 1, '#4a5a60'); }
      R(ox + 1, oy + H - 2, 64, 3, 'rgba(40,30,60,.18)'); if (has('wheel', 'chairs')) { const one = document.createElement('canvas'); one.width = 14; one.height = 14; spr(one.getContext('2d'), 'wheel', 'chairs', 0, 0); R(ox + 2, oy + H - 6, 62, 2, INK); for (let k = 0; k < 4; k++) g.drawImage(one, ox + 2 + k * 16, oy + H - 14); } if (this.sim.puddle) { const [x, y] = this.sim.puddle; if (!spr(g, 'wheel', 'floor_wet', ox + Math.round(x) - 9, oy + Math.round(y) - 5)) { R(ox + x - 8 | 0, oy + y - 3 | 0, 16, 7, '#8fc4e0'); R(ox + x - 6 | 0, oy + y - 5 | 0, 11, 11, '#8fc4e0'); R(ox + x - 4 | 0, oy + y - 3 | 0, 5, 1, '#e2f5ff'); } }
      R(0, this.end, G.AW, 1, 'rgba(40,30,60,.25)'); R(0, this.end + 1, G.AW, G.AH, 'rgba(44,50,102,.16)');
    });
  }
  machine(c, m) {
    const x = this.ox + m.x, y = this.oy + m.y, run = m.t > 0, done = m.load && !run, f = this.rm ? 0 : Math.floor(this.t * 4) % 2, w = m.kind === 'wash', n = (w ? 'washer' : 'dryer') + (done ? '_done' : run ? '_run_' + f : '_empty'); const j = run && !this.rm && f && m.t < 2 ? 1 : 0;
    if (!spr(c, 'wheel', n, x + j, y)) { box(c, x + j, y, MW, MH, w ? '#f4f6f8' : '#e8dcc4'); c.fillStyle = w ? '#bcc8d4' : '#c8b08a'; c.fillRect(x + 1 + j, y + 1, MW - 2, 4); c.fillStyle = INK; c.fillRect(x + 4 + j, y + 7, 12, 14); c.fillRect(x + 3 + j, y + 8, 14, 12); c.fillStyle = done ? '#7be08a' : run ? '#cfeafa' : '#5a6472'; c.fillRect(x + 5 + j, y + 8, 10, 12); c.fillRect(x + 4 + j, y + 9, 12, 10); c.fillStyle = '#e2483d'; c.fillRect(x + 3 + j, y + 2, 2, 2); }
    if (m.load) { const [a, b] = COL[m.load.c], q = has('wheel', n) ? 1 : 0; c.fillStyle = a; c.fillRect(x + 6 + j, y + 17 - q, 8, 2); c.fillRect(x + 7 + j, y + 19 - q, 6, 1); c.fillStyle = b; c.fillRect(x + 6 + j + (f ? 4 : 1), y + 17 - q, 3, 1); if (run) text(c, '' + Math.ceil(m.t), x + 10 + j, y + 16, { px: 7.111, align: 'center', color: INK }); else { const u = this.rm ? 0 : Math.round(Math.abs(Math.sin(this.t * 4 + m.i)) * 2); c.fillStyle = INK; c.fillRect(x + 8, y + 9 - u, 4, 8); c.fillStyle = '#fff'; c.fillRect(x + 9, y + 10 - u, 2, 3); c.fillRect(x + 9, y + 14 - u, 2, 2); } }
  }
  body(c, id, n, x, y, f = 0) { x = Math.round(x); const k = [n + '_' + f, n + '_0', 'idle_0'].map(q => ink(id, q)).find(q => q); if (k) { const r = A.frames[k]; spr(c, 'laundry', k, x - (r[2] >> 1), Math.round(y) - r[3] + 1); } else person(c, id, n, this.rm ? 0 : this.t, x, y); }
  // four chairs, and whoever's sitting there is waiting for their washing. The bag in their lap is the same color as their load. Short a sock, they're up and hopping
  seats(dt) {
    const s = this.sim, L = s.loads, S = this.seat || (this.seat = [null, null, null, null]), in_ = l => S.includes(l), late = ['wash', 'home'], want = L.filter(l => l.st !== 'home' && l.st !== 'off'); for (let k = 0; k < 4; k++) if (S[k] && S[k].st === 'off') S[k] = null; const bare = want.filter(l => l.out > 0 && !in_(l));
    for (const l of bare) { let k = S.indexOf(null); if (k < 0) k = S.findIndex(q => !q.out && late.includes(q.st)); if (k < 0) k = S.findIndex(q => !q.out); if (k < 0) break; S[k] = l; } for (let k = 0; k < 4; k++) if (!S[k]) S[k] = want.filter(l => !in_(l) && !(this.pos[l.i] && this.pos[l.i].left)).sort((a, b) => late.includes(a.st) - late.includes(b.st) || a.i - b.i)[0] || null;
    for (const l of L) { const k = S.indexOf(l); let p = this.pos[l.i]; if (!p) { if (k < 0) continue; p = this.pos[l.i] = { x: this.t < .1 ? 9 + k * 16 : -12, go: 0 }; } const to = k < 0 ? -14 : 9 + k * 16, d = to - p.x; p.go = Math.abs(d) > .6 ? Math.sign(d) : 0; p.x += clamp(d, -40 * dt, 40 * dt); }
  }
  bundle(c, x, y, k) { const R = (X, Y, w, h, q) => { c.fillStyle = q; c.fillRect(x + X, y + Y, w, h); }, [a, b] = COL[k]; R(-3, 0, 7, 1, INK); R(-5, 1, 11, 7, INK); R(-4, 8, 9, 1, INK); R(-3, 1, 7, 7, a); R(-4, 2, 9, 6, a); R(-4, 6, 9, 2, b); R(-2, 2, 2, 1, '#fff'); R(2, 4, 2, 1, '#fff'); R(-3, 4, 2, 1, b); }
  owners(c) {
    const s = this.sim, f = this.rm ? 0 : Math.floor(this.t * 7) % 4, Y = this.oy + H - 1; for (const l of s.loads) { const p = this.pos[l.i]; if (!p || p.x < -12) continue; const x = Math.round(this.ox + p.x), id = this.id(l), bare = l.out > 0;
      if (p.go) { this.body(c, id, 'walk_' + (p.go > 0 ? 'right' : 'left'), x, Y + 2, f); } else if (bare) { const hop = this.rm ? 0 : Math.round(Math.abs(Math.sin(this.t * 7 + l.i)) * 3); this.body(c, id, 'idle', x, Y + 1 - hop); } else { c.save(); c.beginPath(); c.rect(x - 12, Y - 30, 24, 27); c.clip(); this.body(c, id, 'idle', x, Y - 1); c.restore(); }
      if (!bare && l.st !== 'off') { const y = p.go ? Y - 5 : Y - 6; this.bundle(c, x, y - 2, l.c); } if (bare) { const b = this.rm ? 0 : Math.round(Math.sin(this.t * 6) * .6), y = Y - 30 + b; box(c, x - 6, y, 12, 12, '#fff'); piece(c, 'foot', x - 4, y + 1); c.fillStyle = INK; c.fillRect(x - 1, y + 12, 3, 1); } }
  }
  // whoever's pushing: you, from above. Kept out of the walls and the machines
  pusher(c, C, N, arms) {
    const s = this.sim; let x = s.x - C * 19, y = s.y - N * 19; x = clamp(x, 6, W - 6); y = clamp(y, 34, H - 6); for (const [a, b, w, h] of [[33, 55, 64, 26], TABLE]) if (x > a - 5 && x < a + w + 5 && y > b - 5 && y < b + h + 5) { const o = [x - a + 5, a + w + 5 - x, y - b + 5, b + h + 5 - y], k = o.indexOf(Math.min(...o)); if (k === 0) x = a - 5; if (k === 1) x = a + w + 5; if (k === 2) y = b - 5; if (k === 3) y = b + h + 5; }
    x = Math.round(this.ox + x); y = Math.round(this.oy + y); YOU.above(c, YOU.look(this.F), x, y, C, N, this.rm || Math.abs(s.v) < 5 ? 0 : Math.sin(this.spin * .35) * 3, arms);
  }
  cart(c) {
    const s = this.sim, C = Math.cos(s.a), N = Math.sin(s.a), x = this.ox + s.x, y = this.oy + s.y; c.fillStyle = 'rgba(40,40,90,.2)'; for (let j = -12; j <= 12; j++) { const w = Math.round(Math.sqrt(156 - j * j)); c.fillRect(Math.round(x) - w, Math.round(y) + j + 2, w * 2, 1); }
    this.pusher(c, C, N, you => { for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const d = -11 - i * 1.5, X = x + C * d - N * q * 4, Y = y + N * d + C * q * 4; c.fillStyle = i < [4, 3, 1][you.long] ? you.skin[0] : you.sleeve[0]; c.fillRect(Math.round(X) - 1, Math.round(Y) - 1, 3, 3); } });
    if (!has('wheel', 'cart_0')) { const wx = x + C * 9 + N * 6, wy = y + N * 9 - C * 6, wa = s.a - .8 + (this.rm ? 0 : Math.sin(this.spin * .9) * .35); c.fillStyle = INK; for (let i = -2; i <= 2; i++) c.fillRect(Math.round(wx + Math.cos(wa) * i) - 1, Math.round(wy + Math.sin(wa) * i) - 1, 2, 2); }
    turned(c, 'cart', s.a, x, y); s.cart.forEach((l, i) => { const d = s.cart.length > 1 ? (i ? 5 : -4) : 1, b = Math.abs(s.v) > 20 && !this.rm ? Math.round(Math.sin(this.t * 22 + i)) * .5 : 0; piece(c, 'load_' + l.c, x + C * d - 6, y + N * d - 5 + b); if (l.st === 'wet') { c.fillStyle = '#bfe6ff'; c.fillRect(Math.round(x + C * d - 3), Math.round(y + N * d - 2), 1, 2); c.fillRect(Math.round(x + C * d + 2), Math.round(y + N * d), 1, 2); } });
    if (s.lean > .8 && s.cart.some(l => l.socks > 1)) { const Y = y - 17; c.fillStyle = INK; c.fillRect(Math.round(x) - 2, Math.round(Y) - 1, 5, 9); c.fillStyle = '#ffe14a'; c.fillRect(Math.round(x) - 1, Math.round(Y), 3, 4); c.fillRect(Math.round(x) - 1, Math.round(Y) + 5, 3, 2); }
  }
  sock(c, k) { const u = Math.min(1, k.t / .5), x = this.ox + k.x0 + (k.x - k.x0) * u, y = this.oy + k.y0 + (k.y - k.y0) * u - Math.sin(u * Math.PI) * 12; if (u === 1) { const r = this.rm ? 7 : 6 + Math.round(Math.abs(Math.sin(this.t * 4)) * 2); c.fillStyle = '#fff'; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.fillRect(Math.round(x + i * r) - (i > 0 ? 2 : 0), Math.round(y + j * r), 3, 1); c.fillRect(Math.round(x + i * r), Math.round(y + j * r) - (j > 0 ? 2 : 0), 1, 3); } } piece(c, 'sock_' + k.c, x - 5, y - 4); }
  table(c) { const x = this.ox + TABLE[0], y = this.oy + TABLE[1]; if (!spr(c, 'wheel', 'fold_table', x, y)) { box(c, x, y, TABLE[2], 14, '#f0dcc0'); box(c, x, y + 13, TABLE[2], 7, '#b88a5a'); } this.fold.slice(-10).forEach((q, i) => { const X = x + 3 + (i % 5) * 8.4, Y = y + 8 - Math.floor(i / 5) * 4 - (this.t - q.t < .2 && !this.rm ? 2 : 0); box(c, X, Y, 8, 4, COL[q.c][0]); c.fillStyle = COL[q.c][1]; c.fillRect(Math.round(X) + 1, Math.round(Y) + 2, 6, 1); }); }
  arrow(c) { const s = this.sim; if (s.level > 0 || s.over) return; const g = this.goal(); if (!g) return; const x = Math.round(this.ox + g[0]), y = Math.round(this.oy + Math.max(g[2] - 8, 3) - (this.rm ? 0 : Math.abs(Math.sin(this.t * 4)) * 3)); c.fillStyle = INK; for (let i = 0; i < 6; i++) c.fillRect(x - 6 + i, y + i, 13 - i * 2, 3); c.fillStyle = '#ffe14a'; for (let i = 0; i < 5; i++) c.fillRect(x - 5 + i, y + 1 + i, 11 - i * 2, 1); }
  stick(c) { const h = this.hold, [X, Y] = h ? [h.x0, h.y0] : this.rest, k = h ? [h.x, h.y] : [X, Y], ring = (x, y, r, col) => { c.fillStyle = col; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1); } }; c.globalAlpha = h ? .55 : .8; ring(X, Y, 14, INK); ring(X, Y, 13, '#fff'); if (!pic.knob) { const q = pic.knob = document.createElement('canvas'), g = q.getContext('2d'); q.width = q.height = 17; for (const [r, col] of [[7, INK], [6, '#c4c8de'], [5, '#fff']]) { g.fillStyle = col; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r + r - j * j)); g.fillRect(8 - w, 8 + j, w * 2 + 1, 1); } } } c.globalAlpha = h ? .85 : 1; c.drawImage(pic.knob, Math.round(k[0]) - 8, Math.round(k[1]) - 8); c.globalAlpha = 1; }
  draw(c) {
    const s = this.sim; this.room(c); const [jx, jy] = this.jolt(.6); c.save(); c.translate(jx, jy); for (const [x, y, t] of this.trail) { const k = 1 - (this.t - t) / 2; if (k > 0) { c.globalAlpha = k * .25; c.fillStyle = '#4a5a70'; c.fillRect(Math.round(this.ox + x), Math.round(this.oy + y), 2, 2); } } c.globalAlpha = 1;
    s.wash.forEach(m => this.machine(c, m)); for (const k of s.socks) if (k.t > .5) this.sock(c, k); const q = s.doug, D = [[s.y, () => this.cart(c)], [q.y + 3, () => { this.body(c, 'doug', q.t > 0 ? 'talk' : 'idle', this.ox + q.x + (q.t > 1.2 ? 1 : 0), this.oy + q.y + 4, this.rm ? 0 : Math.floor(this.t * 4) % 2); }], [82, () => s.dry.forEach(m => this.machine(c, m))]]; if (s.level && s.puddle) D.push([s.puddle[1] - 6, () => spr(c, 'wheel', 'wet_sign', this.ox + (s.puddle[0] < 60 ? 3 : 119), this.oy + Math.round(s.puddle[1]) - 16)]); D.sort((a, b) => a[0] - b[0]).forEach(z => z[1]()); this.table(c); this.body(c, 'inez', this.fold.length && this.t - this.fold[this.fold.length - 1].t < 2 ? 'fold' : 'idle', this.ox + 121, this.oy + 139, this.rm ? 0 : Math.floor(this.t * 4) % 3); this.owners(c); for (const k of s.socks) if (k.t <= .5) this.sock(c, k); this.arrow(c); c.restore();
    this.stick(c); this.front(c, info.title, s.over ? 3 : Math.min(2, Math.floor(s.done / s.n * 3)), this.hint()); const L = Math.max(0, Math.ceil(s.left)), y = this.end + 10; text(c, T('left').replace('{n}', s.n - s.done).replace('{s}', L), this.F.left ? this.G.AW - 5 : 5, y, { px: 7.111, align: this.F.left ? 'right' : 'left', color: L < 15 ? '#c8302a' : '#4a4358' });
  }
}
// what's said on the card
export const closing = (R, o) => { const K = [R.bumps > 11 ? 'card_bumps' : null, 'card_' + (R.grade === 'S+' ? 'S' : R.grade)].filter(Boolean), q = stamp('badwheel', K, o); if (!q) return null; const id = q[0][0]; return { who: id, face: headOf(id), text: q[0][1] }; };
