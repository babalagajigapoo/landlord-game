// smoke: one file (Kip, thirteen repairs): Sawyer's smoke_sim.js (the rules) then smoke.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, art, put, BEST, STRIP, ease, INK, Snd, buzz, text, box } from './repair.js';
import { disc, rim, line, poly } from './pix.js';
// The Chirp, the game itself with no pictures: three rooms side by side, far too many smoke alarms, and a battery that's nearly dead. It gives one short chirp
// every few seconds, and its little red light flashes while it does. That light is the only thing on the screen that says which one. Look around, catch it, pull that one down. Lengths are in art pixels; x goes across all three rooms
export const PULL = 28, ROOMS = 3;
// lit: how long the red light flashes. par: chirps it may take with the sound off, going by the light alone
const LV = [{ n: 9, dead: 3, other: 0, gap: 2.5, lit: .45, left: 18, par: 8, apart: 25 }, { n: 11, dead: 3, other: 1, gap: 2.35, lit: .4, left: 18, par: 8, apart: 23 }, { n: 14, dead: 3, other: 2, gap: 2.2, lit: .34, left: 17, par: 8, apart: 20 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; const q = this.q = LV[L];
    this.t = 0; this.ev = []; this.over = false; this.w = G.AW * ROOMS; this.y0 = G.top + 60; this.y1 = G.bottom - 112; this.wrong = 0; this.found = 0; this.used = 0; this.left = q.left; this.wait = 1.6; this.now = null; this.last = null;
    this.A = []; let tries = 0; while (this.A.length < q.n && tries++ < 4000) { const k = this.A.length % ROOMS, x = k * G.AW + r.span(17, G.AW - 17), y = r.span(this.y0, this.y1); if (this.A.every(a => Math.hypot(a.x - x, a.y - y) >= q.apart * (tries > 2500 ? .8 : 1))) this.A.push({ x: Math.round(x), y: Math.round(y), room: k, dead: false, ok: false, look: r.int(0, 2) }); }
    this.next(1);      // one at a time: when it's found, another one starts. Never in the room you're looking at (you start in the middle one)
    // other things that beep: they're in the room, and you can see what they are
    this.O = [{ id: 'microwave', x: 38, y: G.bottom - 84, room: 0 }, { id: 'clock', x: G.AW * 2 + (o.left ? 24 : 24), y: G.bottom - 74, room: 2 }].slice(0, q.other);
  }
  say(...e) { this.ev.push(e); }
  next(room) { const S = this.A.filter(a => !a.ok && a.room !== room), a = this.r.pick(S.length ? S : this.A.filter(b => !b.ok)); if (a) a.dead = true; }
  dying() { return this.A.filter(a => a.dead); }
  togo() { return this.q.dead - this.found; }
  step(dt) {
    if (this.over) return; this.t += dt; if (this.now && (this.now.t += dt) > this.q.lit) this.now = null;
    if ((this.wait -= dt) > 0) return; this.wait = this.q.gap * this.r.span(.85, 1.2); const D = this.dying(); if (!D.length) return;
    if (this.O.length && this.last && !this.last.id && this.r() < .3) { const a = this.r.pick(this.O); this.now = { a, t: 0 }; this.last = a; this.say('beep', a); return; }
    if (this.left <= 0) { this.over = true; this.say('stopped'); return; }
    const a = this.last = D[0]; this.left--; this.used++; this.now = { a, t: 0 }; a.heard = this.t; this.say('chirp', a);
  }
  lit(a) { return !!this.now && this.now.a === a; }
  pull(a) {
    if (this.over || a.ok) return; a.ok = true; if (a.dead) { a.dead = false; a.fixed = true; this.found++; this.now = null; this.say('found', a, this.togo()); if (this.togo() < 1) { this.over = true; this.say('quiet'); } else { this.next(a.room); this.wait = 1.7; } } else { this.wrong++; this.say('wrong', a, this.wrong); }
  }
  score() {
    const all = this.found >= this.q.dead; let q = 100 - this.wrong * 18 - Math.max(0, this.used - this.q.par) * 7; if (all) q = Math.max(q, 26); else q = Math.min(q, this.found ? 14 + 20 * this.found / this.q.dead : 6);
    return done(q, this.level, 'The chirp', [[this.q.dead > 1 ? 'Dying batteries' : 'The dying battery', this.q.dead > 1 ? this.found + ' of ' + this.q.dead + ' found' : all ? 'Found it' : 'Still in there'], ['Good ones pulled down', this.wrong ? String(this.wrong) : 'None'], ['Chirps you sat through', String(this.used)]], this.wrong, { marks: { wrong: this.wrong > 0, slow: this.used > this.q.par + 2, clean: all && !this.wrong && this.used <= this.q.par } });
  }
}
// The Chirp. Too many smoke alarms, and one of them needs a battery. Drag to look around the house, and pull down the one that chirped. (The game without pictures is smoke_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['alarm_chirp', 'micro_beep', 'click', 'click2', 'click3', 'latch', 'clunk', 'tap', 'cheer_small_B', 'puff', 'ting_plastic_1', 'ting_plastic_2'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'smoke', title: 'The Chirp', kind: 'day', go: 'Listen', done: 'Finally quiet', undone: 'Still up there', ghost: true, best: BEST,
  blurb: "One of these smoke alarms needs a battery. It won't say which.",
  steps: ['Drag to look around the house.', 'When it chirps, its little red light flashes. Catch it, and pull that one down.'],
  pause: "It won't chirp till you're back. It's waiting for you.",
};
const BAT = art(['..##..', '######', '#ywwo#', '#ywyo#', '#kkkk#', '#kkkk#', '#kkkk#', '#kkkk#', '######'], { '#': INK, y: '#f0b83a', w: '#ffe08a', o: '#c8882a', k: '#3a4460' });
const TICK = art(['......#', '.....##', '#...##.', '##.##..', '.###...', '..#....'], { '#': '#3a9a4a' });
const SHELL = [['#f6f2e6', '#ffffff', '#c8c2b2'], ['#ece0b8', '#fbf2d0', '#c0b083'], ['#e4e8f0', '#ffffff', '#b0b8c8']];

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.cam = this.G.AW; this.max = this.G.AW * (ROOMS - 1); this.open = []; this.vx = 0; }
  begin() { Snd.play('tap', { vol: .3 }); this.tell('start'); }
  sx(a) { return a.x - Math.round(this.cam); }
  hit(x, y) { let b = null, d = 11.5; for (const a of this.sim.A) { const e = Math.hypot(this.sx(a) - x, a.y - y); if (!a.ok && e < d) { d = e; b = a; } } return b; }
  down(x, y) { if (this.sim.over || y < this.top) return; this.vx = 0; this.hold = { x, y, lx: x, a: this.hit(x, y), dy: 0, dx: 0, mode: null, x0: x }; if (this.hold.a) Snd.play('click', { vol: .4 }); }
  move(x, y) {
    const h = this.hold; if (!h) return; const mx = x - h.x, my = y - h.y;
    if (!h.mode && Math.hypot(mx, my) > 4) { h.mode = h.a && my > Math.abs(mx) * 1.4 ? 'pull' : 'look'; if (h.mode === 'look') { h.a = null; h.lx = x; } }
    if (h.mode === 'look') { const d = h.lx - x; this.cam = clamp(this.cam + d, 0, this.max); this.vx = this.vx * .6 + d * .4 * 60; h.lx = x; this.looked = true; if (Math.abs(d) > 1) Snd.grain('puff', .12, { gap: .2, vol: .2 }); }
    else if (h.mode === 'pull') { h.dy = Math.max(0, my); h.dx = clamp(mx, -30, 30); if (h.dy > PULL) { const a = h.a; this.open.push({ a, t: 0, dx: h.dx, dy: h.dy, good: !a.dead }); this.hold = null; this.sim.pull(a); this.drain(); } }
  }
  up() { const h = this.hold; this.hold = null; if (h && h.mode === 'pull') Snd.play('click2', { vol: .4 }); if (h && !h.mode && h.a) { this.tapped = this.t; } }
  hear([k, a, b]) {
    const s = this.sim, mid = this.G.AW / 2, y = this.G.bottom - 90;
    if (k === 'chirp' || k === 'beep') {
      const x = this.sx(a), off = x < 5 ? -1 : x > this.G.AW - 5 ? 1 : 0, far = off < 0 ? -x : x - this.G.AW; Snd.play(k === 'beep' ? 'micro_beep' : 'alarm_chirp', { vol: off ? far > 110 ? .3 : .5 : .9 }); buzz(12);      // louder when it's near. Nothing on the screen but the light says where
      if (k === 'beep' && !off && !this.saidBeep) { this.saidBeep = 1; this.tell('beep', { now: true }); }
      if (k === 'chirp' && s.used === 3 && !this.talking()) this.tell('chirp');
    }
    else if (k === 'found') { Snd.play('latch'); Snd.play('ting_plastic', { delay: .25 }); buzz([20, 40, 20]); if (b) { this.pop("That's one. There's another.", mid, y, '#b8f0a8', 1.5); this.tell('found', { now: true }); } }
    else if (k === 'wrong') { Snd.play('clunk', { vol: .7 }); buzz([40, 30, 40]); this.pop("That one's fine.", mid, y, '#ffb0a0', 1.3); this.tell('wrong', { now: b === 1 }); }
    else if (k === 'quiet') { this.outro = 2.9; Snd.play('ting_plastic', { delay: .5 }); this.pop('Quiet.', mid, y, '#b8f0a8', 2); this.tell(ENDS[s.score().fix], { now: true, stay: 2.8 }); }
    else if (k === 'stopped') { this.hold = null; this.outro = 2.9; this.pop('It stopped. For now.', mid, y, '#ffb0a0', 2); this.tell(ENDS[s.score().fix], { now: true, stay: 2.8 }); }
  }
  step(dt) {
    this.tick(dt); this.sim.step(dt); this.drain(); if (!this.hold && !this.rm && Math.abs(this.vx) > 4) { this.cam = clamp(this.cam + this.vx * dt, 0, this.max); this.vx *= Math.exp(-dt * 5); }
    for (const q of this.open) q.t += dt; this.open = this.open.filter(q => q.t < 1.7);
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, cam = Math.round(this.cam); this.keep.draw(c, G.AW + '|' + G.AH, s.w, G.AH + 1, d => this.back(d), -cam, 0);
    for (const o of s.O) this.other(c, o);
    const late = []; for (const a of s.A) { const x = this.sx(a); if (x < -14 || x > G.AW + 14) continue; const o = this.open.find(q => q.a === a), h = this.hold && this.hold.a === a && this.hold.mode === 'pull' ? this.hold : null; this.plate(c, x, a.y); if (o) late.push([o, x]); else { const X = x + (h ? h.dx : 0), Y = a.y + (h ? h.dy : 0); if (h) { line(c, [[x, a.y], [X, Y]], '#e04a3a'); line(c, [[x + 1, a.y], [X + 2, Y]], '#3a3a4a'); } this.alarm(c, a, X, Y); } }
    for (const [o, x] of late) this.opened(c, o, x);
    this.battery(c); this.sides(c);
    const hint = s.over ? '' : this.open.length ? '' : !this.looked && s.used ? 'Drag to look around the house.' : this.tapped && this.t - this.tapped < 2.2 ? 'Hold it and pull down.' : s.left <= 3 ? "The battery's almost out." : s.used < 1 ? 'Wait for it.' : !s.found && s.used < 6 ? 'Watch for a little red light.' : ''; this.front(c, 'The Chirp', s.over ? 3 : s.found + (this.looked && !s.found ? .01 : 0) >= 2 ? 2 : s.found ? 1 : 0, hint);
  }
  plate(c, x, y) { disc(c, x, y, 5, 5, '#8a8494'); disc(c, x, y, 4, 4, '#5e586a'); c.fillStyle = '#8a8494'; c.fillRect(x - 1, y - 1, 2, 2); }
  alarm(c, a, x, y) {
    const s = this.sim, on = s.lit(a) && (this.rm || Math.floor(s.now.t / .065) % 2 === 0), [m, l, d] = SHELL[a.look]; x = Math.round(x); y = Math.round(y); disc(c, x + 1, y + 2, 8, 8, 'rgba(40,30,60,.25)'); disc(c, x, y, 8.5, 8.5, INK); disc(c, x, y, 7.5, 7.5, m); rim(c, x, y, 7.5, 7.5, -1, -1, d); rim(c, x, y, 7.5, 7.5, 1, 1, l);
    c.fillStyle = d; for (const [i, j] of [[-4, -1], [-4, 1], [-3, 3], [3, -3], [4, -1], [4, 1]]) c.fillRect(x + i - 1, y + j, 2, 1); disc(c, x, y, 3, 3, d); disc(c, x, y, 2, 2, m); c.fillStyle = '#6a6068'; c.fillRect(x - 1, y - 6, 3, 3); if (on) { c.fillStyle = '#ff2a1c'; c.fillRect(x - 1, y - 6, 3, 3); c.fillStyle = '#ffe0d4'; c.fillRect(x, y - 5, 1, 1); }      // the red light, and nothing else, says which one
    if (a.ok) put(c, TICK, x + 2, y + 1);
  }
  opened(c, o, x) {      // in your hand: the battery's red or green. Then it goes back up by itself
    const a = o.a, k = o.t, back = clamp((k - 1.25) / .4, 0, 1), e = this.rm ? (back > .5 ? 1 : 0) : ease.io(back), hx = lerpx(clamp(x + o.dx, 20, this.G.AW - 20), x, e), hy = lerpx(a.y + o.dy, a.y, e); line(c, [[x, a.y], [hx, hy]], '#e04a3a'); this.alarm(c, a, hx, hy); if (back > 0) return;
    const bx = Math.round(hx < this.G.AW / 2 ? hx + 12 : hx - 34), by = Math.round(hy - 9), good = o.good; box(c, bx, by, 22, 19, '#fffaf0'); if (good) { put(c, BAT, bx + 3, by + 5); put(c, TICK, bx + 12, by + 7); } else if (k < .7) { put(c, BAT, bx + 3, by + 5); c.fillStyle = '#e0382c'; for (let i = 0; i < 5; i++) { c.fillRect(bx + 12 + i, by + 7 + i, 2, 1); c.fillRect(bx + 16 - i, by + 7 + i, 2, 1); } } else { put(c, BAT, bx + 8, by + 5); c.fillStyle = '#ffffff'; for (const [i, j] of [[4, 4], [16, 3], [17, 13], [4, 13]]) c.fillRect(bx + i, by + j, 2, 2); }
  }
  other(c, o) { const x = this.sx(o), on = this.sim.lit(o), r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(x + a, o.y + b, w, h); }; if (o.id === 'microwave') { r(-17, -9, 34, 19, INK); r(-16, -8, 32, 17, '#d8dce6'); r(-14, -6, 20, 13, INK); r(-13, -5, 18, 11, on ? '#f0d88a' : '#3a4460'); r(8, -6, 7, 4, on ? '#5af08a' : '#2a6a4a'); for (let i = 0; i < 4; i++) r(9 + i % 2 * 3, i > 1 ? 3 : 0, 2, 2, '#8a90a4'); } else { r(-10, -6, 20, 12, INK); r(-9, -5, 18, 10, '#6a4a34'); r(-7, -3, 14, 6, '#1c1c28'); const k = on ? '#5af08a' : '#e0483a'; r(-6, -2, 1, 4, k); r(-4, -2, 2, 1, k); r(-3, -1, 1, 1, k); r(-4, 1, 2, 1, k); r(0, -1, 1, 1, k); r(0, 1, 1, 1, k); r(2, -2, 2, 4, k); r(5, -2, 1, 4, k); } }
  battery(c) { const G = this.G, s = this.sim, w = 33, x = this.F.left ? 5 : G.AW - w - 5, y = this.top + 3, n = s.q.left, k = s.left / n, low = s.left <= 3; c.fillStyle = INK; c.fillRect(x, y, w, 12); c.fillRect(x + w, y + 3, 2, 6); c.fillStyle = '#fffaf0'; c.fillRect(x + 1, y + 1, w - 2, 10); c.fillStyle = low ? '#e0483a' : '#5ab85a'; const W = Math.round((w - 4) * k); if (!low || this.rm || this.t % .6 < .4) c.fillRect(x + 2, y + 2, W, 8); c.fillStyle = low ? '#f08a7a' : '#a0e08a'; if (W) c.fillRect(x + 2, y + 2, W, 2); }
  sides(c) { const G = this.G, y = G.bottom - 60, m = this.rm ? 0 : Math.round(Math.sin(this.t * 4)), f = (x, d) => { for (const [o, k] of [[1, INK], [0, '#ffffff']]) poly(c, [[x + d * (5 + o), y], [x - d * o, y - 6 - o], [x - d * o, y + 6 + o]], k); }; if (this.cam > 3) f(11 - m, -1); if (this.cam < this.max - 3) f(G.AW - 11 + m, 1); }
  back(c) {
    const G = this.G, W = G.AW, H = Math.ceil(G.AH) + 1, L = this.sim.level, t = this.top, fl = Math.round(G.bottom - 32), r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, B = (a, b, w, h, k, l, d) => { r(a, b, w, h, INK); r(a + 1, b + 1, w - 2, h - 2, k); if (l) r(a + 1, b + 1, w - 2, 1, l); if (d) r(a + 1, b + h - 3, w - 2, 2, d); }, X = [0, W, W * 2];
    // walls
    r(0, 0, W, H, '#f4dfa8'); for (let x = 0; x < W; x += 13) for (let y = t; y < fl; y += 13) { r(x + 5, y + 5, 2, 2, '#e8c880'); r(x + 12, y + 12, 1, 1, '#fbeec8'); }
    r(X[1], 0, W, H, '#9cc4b4'); for (let x = 0; x < W; x += 9) r(X[1] + x, t, 4, H, '#a8d0bf'); r(X[1], fl - 44, W, 44, '#e8e2d0'); r(X[1], fl - 45, W, 2, '#c4bca4'); for (let x = 6; x < W; x += 18) { r(X[1] + x, fl - 38, 13, 32, '#d8d0ba'); r(X[1] + x + 1, fl - 37, 12, 31, '#f0ebdc'); }
    r(X[2], 0, W, H, '#b4a4d4'); for (let x = 0; x < W; x += 16) for (let y = t; y < fl; y += 16) { const o = (y - t) / 16 % 2 ? 8 : 0; r(X[2] + (x + o) % W, y + 4, 3, 1, '#d4c8ec'); r(X[2] + (x + o + 1) % W, y + 3, 1, 3, '#d4c8ec'); }
    r(0, t, W * 3, 9, '#fbf6e8'); r(0, t + 9, W * 3, 2, '#c8bfa8'); r(0, t + 11, W * 3, 1, INK);
    // floors
    r(0, fl, W, H, '#d8d4c4'); for (let x = 0; x < W; x += 10) for (let y = fl; y < H; y += 10) if ((x + y - fl) / 10 % 2) r(x, y, 10, 10, '#a8b4bc'); r(X[1], fl, W * 2, H, '#a8703e'); for (let y = fl; y < H; y += 8) { r(X[1], y, W * 2, 1, '#8a5a30'); for (let x = (y - fl) / 8 % 2 * 14; x < W * 2; x += 28) r(X[1] + x, y, 1, 8, '#8a5a30'); } r(0, fl - 5, W * 3, 5, '#fbf6e8'); r(0, fl - 6, W * 3, 1, '#b8ae96'); r(0, fl, W * 3, 1, INK);
    // the kitchen: counter, sink, a stove, a fridge
    B(4, fl - 42, 74, 5, '#f0ece0', '#ffffff'); B(6, fl - 38, 70, 38, '#c8864a', '#e0a868', '#a86a34'); for (let i = 0; i < 3; i++) { B(9 + i * 22, fl - 33, 20, 28, '#d8985a', '#f0b880'); r(25 + i * 22, fl - 20, 2, 5, INK); } B(82, fl - 74, 32, 74, '#e4ecf0', '#ffffff', '#b4c0cc'); r(82, fl - 50, 32, 1, INK); r(86, fl - 66, 2, 11, '#8a94a4'); r(86, fl - 44, 2, 16, '#8a94a4'); r(98, fl - 40, 6, 6, '#f0c83a'); r(104, fl - 62, 5, 6, '#f08a9a');
    // the front room: a couch, a lamp, a picture
    B(X[1] + 14, fl - 34, 70, 24, '#c85a4a', '#e88a74', '#a04434'); B(X[1] + 10, fl - 24, 10, 22, '#b84e40', '#e07a68'); B(X[1] + 78, fl - 24, 10, 22, '#b84e40', '#e07a68'); B(X[1] + 19, fl - 20, 30, 12, '#d86a58', '#f09a84'); B(X[1] + 49, fl - 20, 30, 12, '#d86a58', '#f09a84'); r(X[1] + 14, fl - 3, 3, 3, INK); r(X[1] + 81, fl - 3, 3, 3, INK); r(X[1] + 107, fl - 48, 2, 46, INK); r(X[1] + 101, fl - 3, 14, 3, INK); poly(c, [[X[1] + 103, fl - 66], [X[1] + 113, fl - 66], [X[1] + 119, fl - 47], [X[1] + 97, fl - 47]], INK); poly(c, [[X[1] + 104, fl - 65], [X[1] + 112, fl - 65], [X[1] + 117, fl - 48], [X[1] + 99, fl - 48]], '#f8e0a0');
    // the bedroom: a dresser and a bed
    B(X[2] + 6, fl - 34, 38, 34, '#a8703e', '#c89058', '#8a5a30'); for (let i = 0; i < 3; i++) { r(X[2] + 9, fl - 30 + i * 10, 32, 8, '#8a5a30'); r(X[2] + 10, fl - 30 + i * 10, 30, 7, '#b87e48'); r(X[2] + 23, fl - 28 + i * 10, 4, 2, '#f0c83a'); } B(X[2] + 116, fl - 44, 6, 44, '#8a5a30', '#a8703e'); B(X[2] + 50, fl - 30, 5, 30, '#8a5a30', '#a8703e'); B(X[2] + 54, fl - 20, 63, 14, '#f4ecd8', '#ffffff'); B(X[2] + 54, fl - 23, 46, 17, '#5a8ac8', '#8ab4e8', '#44709e'); B(X[2] + 100, fl - 27, 17, 9, '#ffffff', null, '#d8d4e4');
    for (const x of [X[1], X[2]]) { r(x - 5, t, 10, fl - t + 4, INK); r(x - 4, t, 8, fl - t + 3, '#efe6d0'); r(x - 4, t, 2, fl - t + 3, '#ffffff'); r(x + 3, t, 1, fl - t + 3, '#c8bfa8'); }
    if (L) for (let i = 0; i < L * 9; i++) { const x = (i * 97 + 31) % (W * 3 - 20) + 8, y = t + 18 + (i * 41) % 70; r(x, y, 1, 3, 'rgba(60,40,70,.35)'); r(x + 1, y + 3, 1, 3, 'rgba(60,40,70,.35)'); r(x, y + 6, 1, 2, 'rgba(60,40,70,.35)'); } if (L > 1) for (const [x, y] of [[60, t + 11], [W + 88, t + 11], [W * 2 + 30, t + 11]]) { r(x, y, 26, 4, 'rgba(120,90,60,.25)'); r(x + 5, y + 4, 13, 3, 'rgba(120,90,60,.25)'); }
  }
  show() {
    const s = this.sim, G = this.G; if (s.over || this.hold || this.looked || this.t < 2) return null; const y = G.bottom - 80; return { step: 'look', path: [[104, y], [28, y]] };      // only that you can look around, never which way
  }
}
const lerpx = (a, b, k) => a + (b - a) * k;
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
