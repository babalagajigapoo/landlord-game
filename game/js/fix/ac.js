// ac: one file (Kip, thirteen repairs): Sawyer's ac_sim.js (the rules) then ac.js (the picture). Made by merge13.py
import { clamp, dice, lerp, sheet } from './frame.js';
import { done, Job, art, put, BEST, STRIP, ease, INK, Snd, buzz, text, box, spr } from './repair.js';
import { Lo, disc, poly, line } from './pix.js';
// AC Died, the game itself with no pictures: a heavy air conditioner goes from the floor to the window sill and has to stay level till the window's down on it.
// Everything here has the room on the left and outside on the right; the pictures flip it for a right thumb. p: how far out it's pushed. a: how far it leans, more than 0 is out
export const W = 46, H = 30, FALL = .4, LEVEL = .085, ROOM = 20;
const LV = [{ tip: 1.9, push: .044, close: 9, gust: .5, ev: ['bird', 'cat'], par: 18 }, { tip: 2.95, push: .062, close: 11, gust: 1.1, ev: ['bird', 'cat', 'bird'], par: 19 }, { tip: 3.15, push: .069, close: 12, gust: 1.1, ev: ['cat', 'bird', 'cat', 'bird'], par: 20 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; const q = this.q = Object.assign({}, LV[L], this.first ? { tip: .7, close: 6, ev: [], gust: 0, par: 22 } : null);
    this.t = 0; this.ev = []; this.over = false; this.px = 69; this.sy = Math.round(G.bottom - 92); this.fy = Math.round(G.bottom - 26); this.ty = Math.round(G.top + 56); this.mode = 'floor'; this.x = 27; this.y = this.fy - 10; this.p = 0; this.a = 0; this.w = 0; this.shut = 0; this.held = false; this.want = null; this.ins = 0; this.outs = 0; this.shaky = 0; this.ease = 0;
    this.home = r.span(-4, 3); const K = L === 1 && r() < .5 ? q.ev.slice().reverse() : q.ev; this.EV = K.map((k, i) => ({ k, at: (i + .45 + r.span(-.2, .2)) / K.length * .85, on: null })); this.wind = 0; this.nw = 1.5;
  }
  say(...e) { this.ev.push(e); }
  mid() { let m = this.home; for (const e of this.EV) if (e.sit) m += e.k === 'cat' ? 5.5 : -5.5; return m; }      // where it balances right now: something heavy on the room end, and it has to go further out
  grab() { if (this.over || this.mode === 'fall') return false; this.held = true; this.want = null; return true; }
  let() { this.held = false; this.want = null; }
  to(x, y) { this.want = [x, y]; }      // floor and carry: where its middle should be. On the sill only x counts, as p
  step(dt) {
    if (this.over) return; this.t += dt; const q = this.q, wasA = this.a; this.moving = false;
    if (this.mode === 'fall') { this.ft += dt; if (this.ft > 1.5) { if (this.side < 0) { this.mode = 'floor'; this.x = 27; this.y = this.fy - 10; } else { this.mode = 'sill'; this.p = this.mid(); this.ease = .7; } this.a = this.w = 0; this.say('back', this.side); } }
    else if (this.mode !== 'sill') {
      if (this.held && this.want) { this.mode = 'carry'; const v = 82 * dt, dx = clamp(this.want[0] - this.x, -v, v), dy = clamp(this.want[1] - this.y, -v, v); 
        // (Finch) one rule for how high it rides: the thumb's height out in the room, easing down to the sill's own height as it comes over the sill. It used to sink through the sill by itself, get pushed back into the room and climb up again, over and over
        const over = this.x > 38, k = clamp((this.x - 40) / 12, 0, 1); this.y = clamp(this.y + (over ? clamp(lerp(Math.min(this.want[1], this.sy), this.sy, k) - this.y, -v, v) : dy), Math.max(this.ty + 34, this.sy - 30), over ? this.sy : this.fy - 10); this.x = clamp(this.x + dx, 25, over || this.y <= this.sy ? this.px + 6 : 38); this.a += (clamp(dx / dt / 500, -.12, .12) - this.a) * Math.min(1, dt * 6); if (this.x > 58 && this.y > this.sy - .5) { this.mode = 'sill'; this.p = this.x - this.px; this.y = this.sy; this.ease = 1; this.w = 0; this.want = null; this.say('sill'); } }
      else if (!this.held && this.x >= this.px - ROOM) { this.y = Math.min(this.sy, this.y + 90 * dt); this.a *= .9; if (this.y >= this.sy) { this.mode = 'sill'; this.p = clamp(this.x - this.px, -ROOM, ROOM); this.ease = .6; this.w = 0; this.say('sill'); } }      // let go over the sill, and it sits down on it
      else if (!this.held && this.y < this.fy - 10) { this.y = Math.min(this.fy - 10, this.y + 90 * dt); this.x += (27 - this.x) * Math.min(1, dt * 5); this.a *= .9; if (this.y >= this.fy - 10) { this.mode = 'floor'; this.a = 0; this.x = 27; this.say('down'); } }
      else if (!this.held) this.mode = 'floor';
    }
    else {      // on the sill
      if (this.held && this.want) { const v = 110 * dt; this.p = clamp(this.p + clamp(this.want[0] - this.p, -v, v), -ROOM, ROOM); }
      if ((this.nw -= dt) < 0) { this.nw = this.r.span(.5, 1.4); this.wind = this.r.span(-1, 1) * q.gust; } this.ease = Math.max(0, this.ease - dt); const k = this.ease > 0 ? .3 : 1; this.w += (q.push * (this.p - this.mid()) + q.tip * this.a + this.wind * .6 - 1.25 * this.w) * dt * k; this.a += this.w * dt;
      const off = Math.abs(this.a); if (off < LEVEL && this.shut < 1) { this.shut = Math.min(1, this.shut + dt / q.close); this.moving = true; } if (off > .15) this.shaky += dt;
      for (const e of this.EV) { if (e.on == null && this.shut > e.at && !this.EV.some(b => b !== e && b.on != null && !b.gone)) { e.on = 0; this.say(e.k); } if (e.on != null && !e.gone) { e.on += dt; if (!e.sit && e.on > 1.1) { e.sit = true; e.t0 = this.t; this.say('lands', e.k); } if (e.sit && (this.t - e.t0 > 4 || off > .3)) { e.sit = false; e.gone = this.t; this.say('leaves', e.k); } } }
      if (this.shut >= 1) { this.over = true; this.a = wasA * .3; this.say('in'); }
      else if (off > FALL) { this.side = Math.sign(this.a); this.mode = 'fall'; this.ft = 0; this.held = false; this.want = null; this.shut = Math.max(0, this.shut - .2); if (this.side < 0) this.ins++; else this.outs++; for (const e of this.EV) if (e.on != null && !e.gone) { e.sit = false; e.gone = this.t; } this.say(this.side < 0 ? 'fellin' : 'rope', this.ins + this.outs); }
    }
    if (this.t > 60 && !this.over) { this.over = true; this.say('quit'); }
  }
  score() {
    const all = this.shut >= 1, slow = Math.max(0, this.t - this.q.par), n = k => k ? k + (k > 1 ? ' times' : ' time') : 'Never', sh = Math.round(this.shaky); let q = 100 - this.ins * 17 - this.outs * 20 - this.shaky * 5 - slow * 1.3; if (all) q = Math.max(q, 26); else q = Math.min(q, 4 + this.shut * 14);
    return done(q, this.level, 'The AC', [['Came back in', n(this.ins)], ['The rope caught it', n(this.outs)], ['Time spent tipping', this.shaky < .6 ? 'Hardly any' : sh + (sh === 1 ? ' second' : ' seconds')], ['How long it took', Math.round(this.t) + ' seconds']], this.ins + this.outs, { marks: { fell: this.ins > 0, rope: this.outs > 0, slow: slow > 5, clean: all && !this.ins && !this.outs, cat: this.EV.some(e => e.k === 'cat' && e.gone) } });
  }
}
// AC Died. Lift the new one onto the sill and keep it level while the window comes down on it. It's on a rope, so it never goes anywhere. (The game without pictures is ac_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['squeak', 'squeak2', 'thump', 'clunk', 'clunk_deep', 'flop', 'latch', 'meow_B', 'flap', 'pigeon_coo', 'ac_loop', 'drag', 'setdown', 'rubber_1', 'rubber_2', 'rubber_3', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); await sheet('pets', 'assets/sprites/pets'); };
export const info = {
  id: 'ac', title: 'AC Died', kind: 'day', go: 'Bend your knees', done: "It's in", undone: "It's back on the floor", ghost: true, best: BEST,
  blurb: "The old one quit. The new one's heavier.",
  steps: ['Lift it onto the sill.', 'Slide it in and out to keep it level. The window comes down while it is.'],
  pause: "You're both still holding it. It's fine.",
};
const PIGEON = art(['...##.....', '..#gg#....', '..#gwo#...', '..#vv#....', '.#gggg##..', '#ggggggg#.', '#gddddggd#', '.#gddgg##.', '..#####...', '...r.r....'], { '#': INK, g: '#8f96a8', d: '#6a7086', w: '#ffffff', o: '#f0a030', v: '#7a9a86', r: '#e0605a' });
const FLY = [art(['#d#....#d#', '#gd#..#dg#', '.#gd##dg#.', '..#gggg#..', '...#gg#...', '....#.....'], { '#': INK, g: '#8f96a8', d: '#6a7086' }), art(['....#.....', '..##gg##..', '.#gggggg#.', '#gd#gg#dg#', '#d#.##.#d#', '##......##'], { '#': INK, g: '#8f96a8', d: '#6a7086' })];

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.flip = !this.F.left; this.lo = new Lo(); this.unit = this.make(); this.heat = 91; this.vent = []; this.nv = 0; }
  X(x) { return this.flip ? this.G.AW - x : x; }      // the room's on the thumb's side
  begin() { Snd.play('drag', { vol: .4 }); this.tell('start'); }
  mid() { const s = this.sim; return s.mode === 'sill' ? [s.px + s.p, s.sy - H / 2] : [s.x, s.y - H / 2]; }
  down(x, y) { const s = this.sim; if (s.over) return; x = this.X(x); const [a, b] = this.mid(); if (Math.abs(x - a) > W / 2 + 9 || y < b - H / 2 - 8 || y > b + H / 2 + 26) { if (y > this.top) this.miss = this.t; return; } if (!s.grab()) return; this.hold = { x, y, sx: s.x, sy: s.y, p: s.p, mode: s.mode }; Snd.play('rubber', { vol: .4 }); buzz(8); }
  move(x, y) {
    const h = this.hold, s = this.sim; if (!h) return; x = this.X(x); if (Math.hypot(x - h.x, y - h.y) > 2) h.moved = true; if (!h.moved) return;
    if (s.mode === 'sill') { if (h.mode !== 'sill') { h.mode = 'sill'; h.x = x; h.p = s.p; } s.to(h.p + x - h.x, 0); } else if (s.mode === 'fall') this.hold = null; else s.to(h.sx + x - h.x, h.sy + y - h.y);
  }
  up() { this.hold = null; this.sim.let(); }
  hear([k, a]) {
    const s = this.sim, mid = this.G.AW / 2, y = s.sy + 40;
    if (k === 'sill') { Snd.play('clunk_deep', { vol: .8 }); buzz([30, 20, 20]); this.shake = .1; this.pop('Now keep it level.', mid, y, '#ffe9a0', 1.6); }
    else if (k === 'down') { Snd.play('flop', { vol: .6 }); buzz(15); }
    else if (k === 'fellin') { this.hold = null; Snd.play('rubber'); Snd.play('flop', { delay: .45 }); Snd.play('thump', { delay: .5, vol: .8 }); buzz([20, 300, 60]); this.pop('Back in it comes!', mid, s.sy - 46, '#ffb0a0', 1.5); this.tell('fell', { now: a === 1 }); }
    else if (k === 'rope') { this.hold = null; Snd.play('rubber'); buzz([20, 200, 60]); this.pop('The rope caught it!', mid, s.sy - 46, '#ffb0a0', 1.5); this.tell('rope', { now: a === 1 }); }
    else if (k === 'back') Snd.play(a < 0 ? 'setdown' : 'clunk_deep', { vol: .6 });
    else if (k === 'bird') Snd.play('flap', { vol: .8 });
    else if (k === 'cat') { Snd.play('meow_B', { vol: .5 }); this.tell('cat', { now: true }); }
    else if (k === 'lands') { Snd.play(a === 'cat' ? 'setdown' : 'pigeon_coo', { vol: .5 }); buzz(12); if (a === 'bird') this.tell('bird'); }
    else if (k === 'leaves') { if (a === 'bird') Snd.play('flap', { vol: .9 }); }
    else if (k === 'in') { this.hold = null; this.outro = 3; Snd.play('clunk'); Snd.play('latch', { delay: .12 }); Snd.play('ting_metal', { delay: .4 }); buzz([30, 30, 50]); this.pop('Got it.', mid, y, '#b8f0a8', 1.8); this.tell(ENDS[s.score().fix], { now: true, stay: 3 }); }
    else if (k === 'quit') { this.hold = null; this.outro = 2.5; this.tell(ENDS[s.score().fix], { now: true, stay: 2.5 }); }
  }
  step(dt) {
    const s = this.sim, was = s.p; this.tick(dt); s.step(dt); this.drain(); if (s.mode === 'sill' && Math.abs(s.p - was) > .15) Snd.grain('drag', .35, { gap: .12, vol: .4 }); if (s.moving && !s.over) Snd.grain('squeak', .2, { gap: .5, vol: .25, len: .3 });
    if (s.mode === 'sill' && Math.abs(s.a) > .24 && !s.over && this.t > (this.bz || 0)) { this.bz = this.t + .14; buzz(7); Snd.grain('rubber', .5, { gap: .4, len: .3 }); }
    if (s.over && s.shut >= 1) { this.on = (this.on || 0) + dt; Snd.loop('ac_loop', Math.min(.35, this.on * .3)); this.heat = Math.max(74, this.heat - dt * 8); if (!this.rm) { this.nv += dt * 16; while (this.nv > 1) { this.nv--; this.vent.push({ x: s.px - W / 2 + s.p, y: s.sy - 8 - this.r() * 16, t: 0, v: this.r.span(16, 30) }); } } } for (const v of this.vent) { v.t += dt; v.x -= v.v * dt; } this.vent = this.vent.filter(v => v.t < 1.3);
  }
  // ---------------------------------------------------------------- pictures. Drawn with the room on the left, then flipped
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); c.save(); if (this.flip) { c.translate(G.AW, 0); c.scale(-1, 1); } this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.translate(jx, jy); this.scene(c); c.restore();
    this.thermo(c);
    const off = Math.abs(s.a), hint = s.over ? '' : s.mode === 'floor' ? this.miss && this.t - this.miss < 2 ? 'Grab the AC.' : 'Lift it onto the sill.' : s.mode === 'carry' ? 'Over the sill.' : s.mode === 'fall' ? '' : !this.hold ? "Don't let go of it!" : off > .16 ? s.a > 0 ? "It's tipping out. Pull it in." : "It's tipping in. Push it out." : s.shut < .25 ? 'Hold it level.' : ''; this.front(c, 'AC Died', s.over && s.shut >= 1 ? 3 : s.mode === 'sill' ? s.shut > .5 ? 2 : 1 : 0, hint);
  }
  make() {      // the unit, lying level: the room side is on the left
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), r = (a, b, w, h, k) => { x.fillStyle = k; x.fillRect(a, b, w, h); }; r(0, 0, W, H, INK); r(1, 1, W - 2, H - 2, '#c8cede'); r(1, 1, W - 2, 2, '#e8ecf6'); r(1, H - 4, W - 2, 3, '#9aa2b8'); r(1, 1, 9, H - 2, '#f6efe0'); r(1, 1, 9, 1, '#ffffff'); r(9, 1, 1, H - 2, INK); for (let i = 0; i < 5; i++) r(2, 4 + i * 3, 5, 1, '#a89c84'); r(3, 21, 2, 2, '#e0483a'); r(6, 21, 2, 2, '#4a90e0'); r(3, 25, 5, 1, '#a89c84'); for (let i = 0; i < 6; i++) { r(19 + i * 4, 7, 2, H - 15, '#8a92a8'); r(19 + i * 4, 7, 1, H - 15, '#6a7288'); } r(13, 5, 1, H - 11, '#a8b0c4'); r(13, 11, 4, 5, '#f0c83a'); return c;
  }
  unit_(c, x, off, y, a) { const S = 110, l = this.lo; l.start(S, S); l.x.save(); l.x.translate(S / 2, S / 2); l.x.rotate(a); l.x.imageSmoothingEnabled = false; l.x.drawImage(this.unit, Math.round(off) - W / 2, -H); l.x.restore(); l.onto(c, Math.round(x) - S / 2, Math.round(y) - S / 2); }      // turned round the spot it rests on, in whole pixels
  scene(c) {
    const s = this.sim, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, f = s.mode === 'fall' ? clamp(s.ft / .5, 0, 1) : 0, up = s.mode === 'fall' ? clamp((s.ft - .85) / .6, 0, 1) : 0;
    let ux = s.px, off = s.p, y = s.sy, a = s.a; if (s.mode === 'floor' || s.mode === 'carry') { ux = s.x; off = 0; y = s.y; }
    if (s.mode === 'fall') { if (s.side < 0) { const k = f * f; ux = lerp(s.px, 27, k); off = s.p * (1 - k); y = lerp(s.sy, s.fy - 10, k); a = lerp(s.a, 0, k); } else { const k = ease.out(f) * (1 - ease.io(up)); ux = s.px + k * 20; off = s.p * (1 - k) + k * 2; y = s.sy + k * 27; a = s.a * (1 - ease.io(up)) + k * .5 + (this.rm ? 0 : Math.sin(s.ft * 12) * .06 * (f >= 1 ? 1 - up : 0)); } }
    // the rope, tied to a ring in the wall inside
    const cs = Math.cos(a), sn = Math.sin(a), e = off - W / 2 + 2, ix = ux + e * cs + 10 * sn, iy = y + e * sn - 10 * cs, taut = s.mode === 'fall' && s.side > 0, R = [9, s.sy + 6], P = []; for (let i = 0; i <= 12; i++) { const k = i / 12; P.push([lerp(R[0], ix, k), lerp(R[1], iy, k) + (taut ? 0 : Math.sin(k * 3.14) * (s.mode === 'sill' ? 12 : 7))]); } line(c, P.map(p => [p[0], p[1] + 1]), '#7a4a22'); line(c, P, '#e0b060'); disc(c, R[0], R[1], 3, 3, INK); disc(c, R[0], R[1], 2, 2, '#c8ccd8');
    this.riders(c, 0, ux, off, y, a); this.unit_(c, ux, off, y, a); this.riders(c, 1, ux, off, y, a);
    // the window, coming down
    const T = s.ty, y0 = T + 2, b = lerp(T + 20, s.sy - H, ease.io(s.shut)), x = s.px - 3; r(x - 1, y0, 8, b - y0, INK); r(x, y0, 6, b - y0 - 1, '#f8f2e0'); r(x + 2, y0 + 3, 2, Math.max(0, b - y0 - 9), '#a8d8f0'); r(x - 3, b - 5, 12, 5, INK); r(x - 2, b - 4, 10, 3, '#ffffff'); r(x - 2, b - 2, 10, 1, '#d8ccb0');
    if (s.moving && !s.over) { const q = b + 4 + (this.rm ? 0 : Math.floor(this.t * 5) % 3); if (q < s.sy - H - 7) for (const [o, k] of [[1, INK], [0, '#6ad06a']]) poly(c, [[x + 3, q + 5 + o], [x - 2 - o, q - o], [x + 8 + o, q - o]], k); }
    r(s.px - 9, s.sy, 18, 5, INK); r(s.px - 8, s.sy, 16, 4, '#fff8e4'); r(s.px - 8, s.sy + 3, 16, 1, '#c8b890');
    for (const v of this.vent) { c.globalAlpha = 1 - v.t / 1.3; r(v.x, v.y + Math.sin(v.t * 7) * 2, 5, 1, '#ffffff'); c.globalAlpha = 1; }
    if (s.mode === 'floor' && !this.hold && !s.over) { const q = this.rm ? 0 : Math.round(Math.sin(this.t * 4) * 1.5); for (const [o, k] of [[1, INK], [0, '#ffe04a']]) poly(c, [[s.x, s.y - H - 13 - o + q], [s.x - 5 - o, s.y - H - 7 + o + q], [s.x + 5 + o, s.y - H - 7 + o + q]], k); }
  }
  riders(c, over, ux, off, y, a) {      // who's sitting on it. The cat takes the room end, the pigeon the other
    const s = this.sim, cs = Math.cos(a), sn = Math.sin(a); for (const e of s.EV) { if (e.on == null) continue; const cat = e.k === 'cat', d = cat ? off - W / 2 + 13 : off + W / 2 - 7, sx = ux + d * cs + H * sn, sy = y - H * cs + d * sn, k = clamp((e.on - (cat ? .75 : .1)) / (cat ? .35 : 1), 0, 1), g = e.gone ? s.t - e.gone : -1; if (g > 1.4) continue;
      if (cat) { if (!over) continue; const n = this.who === 'hannah' ? 'hannah_cat' : 'cat_black', hx = 13, hy = s.fy + 15; let x = lerp(hx, sx, k), Y = lerp(hy, sy, k) - Math.sin(k * 3.14) * 16, f = k <= 0 ? n + '_stare_0' : k < 1 ? n + '_walk_right_1' : n + '_sit_' + Math.floor(this.t * 2) % 2; if (e.gone) { const q = clamp(g / .5, 0, 1), ax = s.px + s.p - W / 2 + 13; x = lerp(ax, hx, q); Y = lerp(s.sy - H, hy, q * q) - Math.sin(q * 3.14) * 9; f = q < 1 ? n + '_walk_left_1' : n + '_sit_0'; } spr(c, 'pets', f, Math.round(x) - 12, Math.round(Y) - 22); }
      else if (over) { const fly = FLY[this.rm ? 0 : Math.floor(this.t * 9) % 2]; if (e.gone) put(c, fly, s.px + s.p + W / 2 - 12 + g * 50, s.sy - H - 8 - g * 60); else if (k < 1) put(c, fly, lerp(this.G.AW + 8, sx - 5, k), lerp(this.top + 20, sy - 7, k * k), true); else put(c, PIGEON, sx - 5, sy - 9 - (!this.rm && this.t * 1.5 % 2 < .3 ? 1 : 0), true); } }
  }
  thermo(c) { const G = this.G, x = this.F.left ? 4 : G.AW - 50, y = this.top + 11, hot = this.heat > 80; box(c, x, y, 46, 13, '#fffaf0'); disc(c, x + 6, y + 6.5, 3, 3, hot ? '#e0483a' : '#4a90e0'); text(c, 'Inside ' + Math.round(this.heat), x + 11, y + 9.4, { px: 7.111, color: hot ? '#b03020' : '#2a4ac0' }); }
  back(c) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, L = s.level, t = Math.round(this.top), r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, wx = s.px - 7, ww = 14, fy = s.fy;
    // outside: a hot sky, a tree, a flower bed with a little fence. Nobody's down there
    const g = ['#6ab4e8', '#8cc8ee', '#b4dcf0', '#f8e8b8'], q4 = (fy - t) / 4; g.forEach((k, i) => r(wx, t + i * q4, Wd, q4 + 1, k)); disc(c, 114, t + 24, 9, 9, '#fff0a0'); disc(c, 114, t + 24, 7, 7, '#ffd84a'); r(wx, fy - 22, Wd, 40, '#6aa848'); r(wx, fy - 22, Wd, 2, '#94cc62'); r(110, fy - 48, 6, 28, INK); r(111, fy - 48, 4, 28, '#8a5a34'); const B = [[113, -58, 14], [104, -51, 9], [123, -51, 10]]; for (const [a, b, q] of B) disc(c, a, fy + b, q + 1, q - 1, INK); for (const [a, b, q] of B) { disc(c, a, fy + b, q, q - 2, '#4a9a4a'); disc(c, a - 2, fy + b - 2, q - 4, q - 6, '#7cc862'); }
    r(wx + ww, fy - 12, 34, 14, '#7a5030'); for (let i = 0; i < 8; i++) { const x = wx + ww + 3 + i * 4, k = ['#f0788a', '#ffd84a', '#ffffff', '#b07ae0'][i % 4]; r(x, fy - 16 + i % 2 * 2, 1, 6, '#3a7a3a'); r(x - 1, fy - 18 + i % 2 * 2, 3, 3, k); } for (let i = 0; i < 6; i++) { r(wx + ww + 1 + i * 6, fy - 8, 4, 12, INK); r(wx + ww + 2 + i * 6, fy - 7, 2, 10, '#ffffff'); } r(wx + ww, fy - 4, 35, 2, '#ffffff');
    // the room
    r(0, 0, wx, Hh, '#f0c8a0'); for (let x = 0; x < wx; x += 10) r(x, t, 4, Hh, '#f6d6b4'); r(0, t, wx, 7, '#fbf6e8'); r(0, t + 7, wx, 1, INK); r(0, fy, Wd, Hh, '#7a5030'); r(0, fy, wx, Hh, '#a8703e'); for (let y = fy; y < Hh; y += 8) r(0, y, wx, 1, '#8a5a30'); for (let i = 0; i < 14; i++) r(wx + 14 + (i * 23) % 60, fy + 6 + (i * 7) % 20, 3, 1, '#5e3c22'); r(0, fy - 4, wx, 4, '#fbf6e8'); r(0, fy, wx, 1, INK);
    r(8, t + 34, 26, 20, INK); r(9, t + 35, 24, 18, '#c8864a'); r(11, t + 37, 20, 14, '#fff4d8'); disc(c, 21, t + 46, 5, 5, '#f08a4a'); r(11, t + 47, 20, 4, '#4a90c8');
    // the wall, cut through, with the window's opening in it
    const open = s.ty; r(wx - 1, t, ww + 2, Hh, INK); r(wx, t, ww, Hh, '#d8a878'); for (let y = t; y < Hh; y += 6) { r(wx, y, ww, 1, '#b88858'); r(wx + ((y - t) / 6 % 2 ? 4 : 10), y, 1, 6, '#b88858'); } r(wx, t, 3, Hh, '#fbe8d0'); r(wx + ww - 3, t, 3, Hh, '#7ab0c8'); for (let y = t; y < Hh; y += 5) r(wx + ww - 3, y, 3, 1, '#5a8ca8');
    for (let y = open; y < s.sy + 1; y++) r(wx - 1, y, ww + 2, 1, g[clamp(Math.floor((y - t) / q4), 0, 3)]); r(wx - 3, open - 3, ww + 6, 4, INK); r(wx - 2, open - 2, ww + 4, 2, '#fff8e4'); r(wx - 1, open + 1, 1, s.sy - open, 'rgba(60,40,80,.35)');
    // pillows, where it starts and where it lands
    for (const [x, y, w, k, l] of [[2, 8, 52, '#d0607a', '#f08a9a'], [4, 13, 25, '#5a8ac8', '#8ab4e8'], [28, 13, 25, '#e0a83a', '#ffd070']]) { r(x + 1, fy - y, w - 2, 8, INK); r(x, fy - y + 1, w, 6, INK); r(x + 1, fy - y + 1, w - 2, 6, k); r(x + 2, fy - y + 1, w - 4, 2, l); }
    if (L) for (let i = 0; i < L * 6; i++) { const x = (i * 37) % 54 + 3, y = t + 62 + (i * 29) % 50; r(x, y, 1, 3, 'rgba(120,60,50,.4)'); r(x + 1, y + 3, 1, 3, 'rgba(120,60,50,.4)'); } if (L > 1) { r(36, t + 8, 22, 5, 'rgba(150,100,60,.3)'); r(40, t + 13, 14, 4, 'rgba(150,100,60,.3)'); }
  }
  show() {
    const s = this.sim; if (s.over || this.hold) return null; if (s.mode === 'floor') { const y = s.y - H / 2 + 8, X = q => this.X(q); return { step: 'lift', path: [[X(s.x), y], [X(s.x), s.sy - 24], [X(s.px - 6), s.sy - 20]], sp: 60 }; }
    if (s.mode === 'sill') { const x = this.X(s.px + s.p), t = this.X(s.px + s.mid()), u = Math.abs(t - x) < 6 ? x + (this.flip ? -7 : 7) : t; return { step: 'level', wait: 1, path: [[x, s.sy - 4], [u, s.sy - 4]], sp: 12, exact: true }; } return null;
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
