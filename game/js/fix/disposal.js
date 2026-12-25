// disposal: one file (Kip, thirteen repairs): Sawyer's disposal_sim.js (the rules) then disposal.js (the picture). Made by merge13.py
import { clamp, dice, lerp } from './frame.js';
import { done, Job, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly, line } from './pix.js';
// Spoon in the Disposal, the game itself with no pictures: switch it off, rock the plate loose from underneath, take the grabber down
// the bendy throat to the spoon, let it close on the handle, and bring it up without dropping it.
// The spoon hangs from the grabber and swings. a is how far it swings from straight down
export const LEN = 24, BOWL = 4.4;
// off: how far to the side the handle can be. grip: how many hard bumps before it slips out of the claw
const LV = [{ n: 2, rocks: 4, bend: 6, turns: 1, w: 15, lim: 32, par: 42, hit: 3.5, off: 8, grip: 3 }, { n: 2, rocks: 5, bend: 7.5, turns: 1.5, w: 14.4, lim: 32, par: 48, hit: 3, off: 12, grip: 3 }, { n: 3, rocks: 6, bend: 8.5, turns: 2, w: 14, lim: 32, par: 66, hit: 3, off: 13, grip: 3 }], CATCH = 4, KNOCK = 54;

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }; this.first = !!o.first; const q = this.q = LV[L]; this.G = G;
    this.place(); this.flip = r() < .5 ? 1 : -1; this.k1 = r.span(-.12, .12);
    this.t = 0; this.ev = []; this.over = false; this.ph = 'switch'; this.on = true; this.wa = 0; this.rk = 0; this.sd = 0; this.x = this.m + 2; this.y = this.plate - LEN - 1; this.tx = this.x; this.ty = this.y; this.vx = 0; this.vy = 0; this.a = 0; this.av = 0; this.hits = 0; this.soft = 0; this.cool = 0; this.wrong = 0; this.out = 0; this.kinds = ['spoon'].concat(r.mix(['fork', 'teaspoon', 'fork'])).slice(0, q.n); this.wait = 0; this.drops = 0; this.grip = q.grip; this.shut = 0; this.pose();
  }
  say(...e) { this.ev.push(e); }
  place() { const G = this.G, t = G.top + 37, b = G.bottom - 46, room = b - t; this.m = G.AW / 2; this.rim = Math.round(t + 22 + (room - 143) * .16); this.by = b - 25; this.plate = this.by - 13; this.ch = this.plate - 29; }
  // the screen got shorter or taller: everything stays where it was in the drain
  fit() {
    const m = this.m, a = this.rim, b = this.ch; this.place(); const go = y => y < a ? y + this.rim - a : y > b ? y + this.ch - b : this.rim + (y - a) / (b - a) * (this.ch - this.rim), dx = this.m - m;
    this.x += dx; this.y = go(this.y); this.tx = this.x; this.ty = this.y; this.rest.x += dx; this.rest.y += this.ch - b; if (this.from) { this.from.x += dx; this.from.y = go(this.from.y); }
  }
  // how it lies down there once it's loose: bowl on the plate, handle leaning up to one side. rest: the end of the handle, and which way it leans
  pose() { const r = this.r, d = this.lean = this.lean ? -this.lean : r() < .5 ? 1 : -1, a = -d * r.span(.3, .5); this.rest = { x: this.m + d * r.span(3, this.q.off), y: this.plate - 1 - Math.cos(a) * LEN, a }; }
  top_() { this.x = this.tx = this.m; this.y = this.ty = this.rim - 12; this.vx = this.vy = this.a = this.av = 0; this.shut = 0; }
  // the middle of the throat at any height, and how far it is to the sides
  mid(y) { const u = clamp((y - this.rim) / (this.ch - this.rim), 0, 1); return this.m + Math.sin(u * Math.PI * 2 * this.q.turns * .5 + this.k1) * this.q.bend * this.flip * Math.sin(u * Math.PI) ** .5; }
  half(y) { if (y < this.rim - 2) return 60; if (y > this.ch) return lerp(this.q.w, 27, clamp((y - this.ch) / 9, 0, 1)); return this.q.w + clamp((this.rim + 6 - y) / 8, 0, 1) * 5; }
  flick() { if (this.over) return; if (this.ph === 'switch') { this.on = false; this.ph = 'rock'; this.say('off'); } }
  poke() { this.wrong++; this.say('wait'); }
  turn(a) { if (this.ph !== 'rock') return; const lim = .3 + this.rk * .1; this.wa = clamp(a, -lim, lim); const d = Math.sign(a); if (Math.abs(a) >= lim && d !== this.sd) { this.sd = d; this.rk++; this.say('rock', this.rk); if (this.rk >= this.q.rocks) { this.ph = 'fetch'; this.t1 = this.t; this.top_(); this.say('loose'); } } }
  by_(dx, dy) { if (this.ph === 'lift' || this.ph === 'fetch') { this.tx = clamp(this.tx + dx, this.x - 16, this.x + 16); this.ty = clamp(this.ty + dy, this.y - 20, this.y + 20); } }
  let_() { this.tx = this.x; this.ty = this.y; }
  step(dt) {
    if (this.over) return; this.t += dt; if (this.ph === 'rock') this.wa *= Math.exp(-dt * 1.5); if (this.t > 100) { this.over = true; this.say('late'); return; } if (this.ph === 'next') { this.wait -= dt; if (this.wait <= 0) { this.ph = 'fetch'; this.pose(); this.top_(); } return; }
    if (this.ph === 'fall') { this.wait -= dt; if (this.wait <= 0) { this.ph = 'fetch'; this.a = this.av = 0; this.say('landed'); } return; } if (this.ph !== 'lift' && this.ph !== 'fetch') return; this.cool -= dt; const down = this.ph === 'fetch';
    const n = 4, h = dt / n; for (let i = 0; i < n; i++) {
      const k = Math.min(1, h * 14), mx = 120, wx = clamp((this.tx - this.x) * 9, -mx, mx), wy = clamp((this.ty - this.y) * 7, -30, 60), ox = this.vx; this.vx += (wx - this.vx) * k; this.vy += (wy - this.vy) * k; const ax = (this.vx - ox) / h; this.x += this.vx * h; this.y += this.vy * h; const low = down ? this.plate - 7 : this.plate - LEN - 1; if (this.y > low) { this.y = Math.max(low, this.y - 40 * h); this.vy = Math.min(0, this.vy); } if (this.y < this.rim - 14 && down) { this.y = this.rim - 14; this.vy = Math.max(0, this.vy); }
      this.av += (-Math.sin(this.a) * 26 - this.av * 1.5 - ax * Math.cos(this.a) / LEN * 1.15) * h; this.a = clamp(this.a + this.av * h, -1.1, 1.1);
      if (down) { this.a = this.av = 0; const g = this.claw(h); if (g) return; }
      for (const [d, R] of down ? [[0, 3.6]] : [[0, 3.2], [LEN * .5, 1.4], [LEN - BOWL, BOWL]]) { const X = this.x + Math.sin(this.a) * d, Y = this.y + Math.cos(this.a) * d, c = this.mid(Y), w = this.half(Y) - R, e = X - c; if (Math.abs(e) <= w) continue; const s = Math.sign(e), v = s * (this.vx + this.av * d * Math.cos(this.a)) + Math.abs(this.vy) * .35, over = Math.abs(e) - w; if (d > 2) { this.a -= s * over / d * .8; if (this.av * s > 0) this.av *= -.35; this.x -= s * over * .25; } else { this.x -= s * over; this.vx *= -.2; this.tx = clamp(this.tx, c - w - 3, c + w + 3); } if (this.cool <= 0) { if (v > this.q.lim && !down) { this.hits++; this.grip--; this.cool = .35; this.say('hit', X + s * R, Y); if (this.grip <= 0) return this.lose(); } else if (v > 4) { this.soft++; this.cool = .3; this.say('soft', X, Y); } } }
    }
    if (!down && this.y + LEN < this.rim - 1) { this.out++; this.vx = this.vy = this.av = 0; if (this.out >= this.q.n) { this.over = true; this.say('good'); } else { this.ph = 'next'; this.wait = 1.2; this.say('one', this.out); } }
  }
  // the claw closes by itself once the end of the handle is between its jaws. Come at it too fast and it gets knocked over to the other side
  claw(h) {
    const p = this.rest, dx = this.x - p.x, dy = this.y - p.y, d = Math.hypot(dx, dy), v = Math.hypot(this.vx, this.vy); if (d < CATCH + 1.5 && v > KNOCK && this.cool <= 0) { this.cool = .6; this.say('knock', p.x, p.y); this.pose(); this.shut = 0; this.y = this.ty = p.y - 7; this.tx = this.x; this.vx = 0; this.vy = -25; return false; }
    if (d < CATCH) this.shut += h / .3; else this.shut = Math.max(0, this.shut - h * 4); if (this.shut < 1) return false; this.ph = 'lift'; this.grip = this.q.grip; this.x = this.tx = p.x; this.y = this.ty = p.y; this.vx = this.vy = 0; this.a = p.a; this.av = 0; this.say('caught', this.out); return true;
  }
  lose() { this.drops++; this.ph = 'fall'; this.wait = .55; this.from = { x: this.x, y: this.y, a: this.a }; this.pose(); this.shut = 0; this.vx = this.vy = 0; this.tx = this.x; this.ty = this.y; this.say('drop', this.drops); }
  far() { return this.ph !== 'lift' ? this.out / this.q.n : (this.out + clamp((this.plate - LEN - this.y) / (this.plate - this.rim), 0, 1)) / this.q.n; }
  score() {
    const all = this.out >= this.q.n, slow = Math.max(0, this.t - this.q.par); let q = 100 - this.hits * this.q.hit - this.drops * 9 - slow * 1.6; q = all ? Math.max(q, 26) : Math.min(q, (this.ph === 'switch' ? 0 : 6) + this.far() * 16);
    return done(q, this.level, 'The disposal', [['Off before anything else', this.on ? 'No' : 'Yes'], this.q.n > 1 ? ['Fished out', this.out + ' of ' + this.q.n] : ['The spoon', all ? 'Out' : 'Still in there'], ['Bumped the sides', this.hits ? this.hits === 1 ? 'Once' : this.hits + ' times' : 'Never'], ['Dropped it', this.drops ? this.drops === 1 ? 'Once' : this.drops + ' times' : 'Never'], ['How long it took', Math.round(this.t) + ' seconds']], this.hits + this.drops, { marks: { hits: this.hits > 0, slow: slow > 3, clean: all && !this.hits, soft: this.soft > 6 } });
  }
}
// Spoon in the Disposal. Off first. Always off first. (The game without pictures is disposal_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['disposal_hum', 'hum', 'switch', 'switch2', 'wrench', 'wrench2', 'wrench3', 'clunk', 'cutlery_1', 'cutlery_2', 'cutlery_3', 'latch', 'disposal_run', 'drain', 'glassdown', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'disposal', title: 'Down the Drain', kind: 'day', go: 'Look under the sink', done: 'It runs fine', undone: 'Still stuck', ghost: true, best: BEST,
  blurb: 'The disposal hums and nothing turns.',
  steps: ['Switch it off first. Then rock the wrench till the spoon comes loose.', "Take the grabber down, catch the spoon, and bring it up. Bump the sides too much and it drops."],
  pause: 'Everything is off. Take your time.',
};
const r_ = (c, x, y, w, h) => { c.fillStyle = '#fff0a0'; c.fillRect(Math.round(x), Math.round(y), w, h); };
export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); const G = this.G; this.top = G.top + 17 + STRIP; this.switch_(); this.flash = 0; }
  switch_() { const G = this.G, s = this.sim; this.sw = [this.F.left ? 8 : G.AW - 27, Math.round((s.rim + s.ch) / 2) - 13, 19, 27]; }
  layout() { this.hold = null; this.sim.fit(); this.top = this.G.top + 17 + STRIP; this.switch_(); this.kn = null; }
  begin() { this.tell('start'); }
  down(x, y) {
    const s = this.sim, [a, b, w, h] = this.sw; if (s.over || y < this.top) return; if (s.ph === 'switch') { if (x > a - 8 && x < a + w + 8 && y > b - 8 && y < b + h + 8) s.flick(); else s.poke(); this.drain(); return; }
    if (s.ph === 'rock') { if (Math.hypot(x - s.m, y - s.by - 14) > 40) { this.miss = this.t; return; } this.hold = { x, y, rock: 1, a0: Math.atan2(x - s.m, Math.max(8, y - s.by)) - s.wa }; Snd.play('latch', { vol: .4 }); buzz(6); return; }
    this.hold = { x, y }; Snd.play('latch', { vol: .3 }); buzz(5);
  }
  move(x, y) { const h = this.hold, s = this.sim; if (!h) return; if (h.rock) { if (s.ph === 'rock') s.turn(Math.atan2(x - s.m, Math.max(8, y - s.by))); } else s.by_((x - h.x) * .8, (y - h.y) * .8); h.x = x; h.y = y; this.drain(); }
  up() { if (!this.hold) return; this.hold = null; this.sim.let_(); }
  hear([k, a, b]) {
    const s = this.sim, x = s.m; if (k === 'off') { Snd.play('switch', { vol: .8 }); buzz(24); this.pop("Off. Now it's safe.", x, this.sw[1] - 8, '#b8f0a8', 1.3); this.tell('off'); }
    else if (k === 'wait') { this.flash = this.t; Snd.play('clunk', { vol: .3 }); this.pop('Switch it off first!', x, this.sw[1] - 8, '#ffe9a0', 1.2); }
    else if (k === 'rock') { Snd.play('wrench' + this.r.pick(['', '2', '3']), { vol: .6 }); Snd.play('cutlery_1', { vol: .25 }); buzz(20); this.shake = .1; }
    else if (k === 'loose') { this.hold = null; Snd.play('clunk', { vol: .8 }); buzz([20, 30, 40]); this.pop("It's loose!", x, s.ch - 6, '#b8f0a8', 1.2); this.freeT = this.t; this.tell('loose'); }
    else if (k === 'caught') { Snd.play('latch', { vol: .7 }); Snd.play('ting_metal', { vol: .3 }); buzz([12, 20, 24]); this.pop('Got it. Up we go.', x, s.ch - 10, '#b8f0a8', 1.1); }
    else if (k === 'knock') { Snd.play('cutlery_2', { vol: .5 }); buzz([14, 20]); this.kn = { t: this.t, x: a, y: b }; this.pop('Too fast. It tipped over.', x, s.ch - 6, '#ffb0a0', 1.2); }
    else if (k === 'drop') { this.hold = null; Snd.play('cutlery_3', { vol: .9, delay: .35 }); buzz([20, 60, 40]); this.pop('Dropped it!', x, s.ch - 14, '#ffb0a0', 1.3); }
    else if (k === 'landed') { Snd.play('cutlery_1', { vol: .5 }); this.shake = .12; }
    else if (k === 'hit') { Snd.play('cutlery_' + this.r.int(1, 3), { vol: .8 }); buzz([24, 20, 24]); this.shake = .12; this.pop('Clank!', a, b - 6, '#ffb0a0', .7); if (s.grip === 1) this.slipT = this.t; this.bits.burst(5, a, b, () => ({ vx: this.r.span(-30, 30), vy: this.r.span(-30, 10), g: 80, w: 1, h: 1, c: '#fff0a0', life: .4 })); if (this.t - (this.ht || -9) > 6 && this.tell('hit')) this.ht = this.t; }
    else if (k === 'soft') { Snd.play('ting_metal', { vol: .22 }); buzz(4); }
    else if (k === 'one') { this.hold = null; this.gotT = this.t; Snd.play('glassdown', { vol: .4 }); Snd.play('cutlery_2', { vol: .5, delay: .25 }); buzz([20, 40, 30]); this.pop(a === 1 ? "Wait, there's more." : 'And another.', x, this.top + 16, '#b8f0a8', 1.3); if (a === 1) this.tell('more'); }
    else if (k === 'good') { this.hold = null; this.gotT = this.t; this.outro = 3; this.endT = this.t; Snd.play('glassdown', { vol: .5 }); Snd.play('cutlery_1', { vol: .6, delay: .2 }); Snd.play('switch2', { vol: .7, delay: .9 }); buzz([20, 40, 60]); this.pop('Got it!', x, this.top + 16, '#b8f0a8', 1.5); this.tell(ENDS[s.score().fix], { now: true, stay: 3 }); }
    else if (k === 'late') { this.hold = null; this.outro = 2.5; this.tell(ENDS[s.score().fix], { now: true, stay: 2.5 }); }
  }
  step(dt) { const s = this.sim; this.tick(dt); s.step(dt); this.drain(); Snd.loop('hum', s.on && !s.over ? .35 : 0); if (this.endT && this.t - this.endT > .95) Snd.loop('disposal_run', .3); }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy); this.scene(c); c.restore();
    const hint = s.over ? '' : s.ph === 'switch' ? 'Switch it off first.' : s.ph === 'rock' ? this.hold && s.rk ? 'Now the other way.' : 'Rock the wrench, left and right.' : s.ph === 'fetch' ? s.y > s.ch - 4 ? 'Slow now. Put the claw on the end of the handle.' : 'Take the grabber down to it.' : s.ph === 'lift' && s.grip === 1 ? 'One more bump and it drops.' : s.ph === 'lift' && s.y > s.ch - LEN && !this.hold ? 'Drag up to lift it out.' : ''; this.front(c, 'Down the Drain', s.over && s.out >= s.q.n ? 3 : { switch: 0, rock: 1, fetch: 2, lift: 2, next: 2, fall: 2 }[s.ph], hint);
  }
  scene(c) {
    const s = this.sim, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, T = this.t, m = s.m, run = this.endT && T - this.endT > .95, hum = (s.on && !s.over || run) && !this.rm ? Math.round(Math.sin(T * 70)) * .6 : 0;
    // the plate with its two teeth. It rocks with the wrench
    const tilt = s.ph === 'rock' ? s.wa * 9 : 0, px = run ? Math.sin(T * 40) * 5 : tilt; box(c, m - 24 + hum, s.plate, 48, 5, '#a8b0c4'); r(m - 23 + hum, s.plate + 1, 46, 1, '#e4e9f4'); this.blades(c, px + hum, false); this.px = px + hum;
    // the switch on the wall
    const [a, b, w, h] = this.sw, up = s.on || run; box(c, a, b, w, h, '#fff6dc'); r(a + 1, b + 1, w - 2, 1, '#ffffff'); r(a + 5, b + 5, 9, 17, INK); r(a + 6, b + 6, 7, 15, '#c8bfa8'); r(a + 6, up ? b + 6 : b + 14, 7, 7, up ? '#ff7a4a' : '#8a9ab0'); r(a + 6, up ? b + 6 : b + 14, 7, 2, up ? '#ffb08a' : '#b8c6d8'); if (s.ph === 'switch' && (this.rm || Math.floor(T * 3) % 2 || T - this.flash < .5)) for (const [o, k] of [[1, INK], [0, '#ffe04a']]) poly(c, [[a + w / 2, b - 3 + o], [a + w / 2 - 5 - o, b - 9 - o], [a + w / 2 + 5 + o, b - 9 - o]], k); if (up && !this.rm) for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { const X = m + q * (36 + i * 5 + Math.floor(T * 8) % 2 * 2), Y = s.plate - 8; line(c, [[X, Y - 5 - i * 2], [X + q * 2, Y], [X, Y + 5 + i * 2]], '#ffe9a0'); }
    this.spoon(c, hum); this.blades(c, this.px, true); this.wrench(c, hum);
  }
  // two steel blades bolted to the plate, each with a hook at the top that leans in. front: the hooks, over whatever they've got hold of
  blades(c, px, front) { const s = this.sim, y = s.plate; for (const q of [-1, 1]) { const X = s.m + q * 17 + px, P = (A, k) => poly(c, A.map(([a, b]) => [X + q * a, y + b]), k); if (!front) { P([[-4, 0], [5, 0], [5, -13], [2, -16], [-1, -13]], INK); P([[-3, 0], [4, 0], [4, -12], [2, -14], [0, -12]], '#a8b4cc'); P([[1, 0], [4, 0], [4, -12], [2, -14]], '#7c88a4'); } else { P([[2, -16], [-7, -13], [-6, -9], [2, -10]], INK); P([[2, -15], [-5, -12.5], [-5, -10.5], [2, -11.5]], '#dfe6f4'); P([[-6, 1], [-6, -4], [-2, -5], [-1, 1]], INK); P([[-5, 0], [-5, -3], [-2.5, -4], [-2, 0]], '#c4cee2'); } } }
  spoon(c, hum) {
    const s = this.sim, T = this.t; for (let i = 0; i < s.out; i++) { const k = i === s.out - 1 ? clamp((T - this.gotT) / .5, 0, 1) : 1, e = k * k * (3 - 2 * k), d = this.F.left ? 1 : -1, x1 = s.m + d * 57, y1 = s.rim - 8 - i * 6; this.thing(c, s.kinds[i], s.m + (x1 - s.m) * e, s.rim - LEN - 3 + (y1 - s.rim + LEN + 3) * e, -d * 1.52 * e); }
    if (s.out >= s.q.n) return; const stuck = s.ph === 'switch' || s.ph === 'rock', K = s.kinds[s.out], R = s.rest, mix = (A, B, k) => [A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k, A.a + (B.a - A.a) * k]; let x = s.x, y = s.y, a = s.a;
    // jammed: the bowl caught at the foot of one blade, the handle hooked under the other. Push on it and it only shivers
    const f = s.flip, push = s.ph === 'rock' ? this.px : hum, j = this.rm ? 0 : s.ph === 'rock' && this.hold && Math.abs(s.wa) > .08 ? Math.sin(T * 75) * (.5 + s.rk * .15) : 0, bx = s.m - f * 13 + push, by = s.plate - 4.5, hx = s.m + f * 11 + push * .5 + j, hy = s.plate - 11.5 - s.rk * .25 + j * .5, W = { x: hx, y: hy, a: Math.atan2(bx - hx, by - hy) };
    if (stuck) { this.thing(c, K, W.x, W.y, W.a); if (this.hold && !this.rm && Math.abs(s.wa) > .1) for (const [u, v, g] of [[hx, hy, f], [bx, by, -f]]) { r_(c, u + g * 5, v - 5, 1, 2); r_(c, u + g * 7, v - 2, 2, 1); } return; }
    if (s.ph !== 'lift') { let p = [R.x, R.y, R.a]; if (s.ph === 'fall') p = mix(s.from, R, clamp(1 - s.wait / .55, 0, 1) ** 2); else if (T - this.freeT < .35 && !s.out && !s.drops) p = mix({ x: s.m + f * 11, y: s.plate - 11.5, a: Math.atan2(-f * 24, 7) }, R, (T - this.freeT) / .35); else if (this.kn && T - this.kn.t < .3) p = mix({ x: this.kn.x, y: this.kn.y, a: -R.a }, R, (T - this.kn.t) / .3); if (s.ph !== 'next' || s.wait < .8) this.thing(c, K, ...p); if (s.ph === 'fetch' && !this.rm && Math.floor(T * 3) % 2 || s.ph === 'fetch' && this.rm) for (const [o, k] of [[1, INK], [0, '#ffe04a']]) { const [u, v] = p; if (Math.hypot(u - s.x, v - s.y) > 16) poly(c, [[u, v - 4 + o], [u - 4 - o, v - 9 - o], [u + 4 + o, v - 9 - o]], k); } }
    else { const slip = (s.q.grip - s.grip) * 1.6, sh = s.grip === 1 && !this.rm ? Math.sin(T * 30) * .06 : 0; this.thing(c, K, x + Math.sin(a) * slip, y + Math.cos(a) * slip, a + sh); }
    if (s.ph === 'next') { x = s.m; y = s.rim - 12; }
    // the bendy grabber: a wire from above, and a little claw on the end of it
    const r = (o, k, P) => { c.fillStyle = k; for (let i = 1; i < P.length; i++) { const [u, v] = P[i - 1], [p, q] = P[i], n = Math.max(1, Math.ceil(Math.hypot(p - u, q - v))); for (let j = 0; j <= n; j++) c.fillRect(Math.round(u + (p - u) * j / n - o), Math.round(v + (q - v) * j / n - o), Math.round(o * 2) + 1, Math.round(o * 2) + 1); } }, P = [[s.m, this.top - 2]]; for (let Y = Math.max(this.top + 2, s.rim - 8); Y < y - 6; Y += 3) { const k = clamp((y - 6 - Y) / 22, 0, 1); P.push([s.mid(Y) * k + x * (1 - k), Y]); } P.push([x, y - 5]); r(1.6, INK, P); r(.6, '#58c070', P);
    box(c, x - 4, y - 8, 7, 5, '#f0c23a'); const op = s.ph === 'lift' ? 0 : 1 - s.shut; for (const [o, k] of [[1.9, '#0c1024'], [.9, '#e8eef8']]) for (const q of [-1, 1]) { const u = 3.4 + op * 2.6, v = 1.2 + op * 2.8; poly(c, [[x + q * 2 - o, y - 5], [x + q * 2 + o, y - 5], [x + q * u + o, y + 1], [x + q * u - o, y + 1]], k); poly(c, [[x + q * u - o, y], [x + q * u + o, y], [x + q * v + o, y + 5 + (o > 1 ? 1 : 0)], [x + q * v - o, y + 5 + (o > 1 ? 1 : 0)]], k); }
  }
  thing(c, K, x, y, a) {      // spoon, teaspoon or fork, hanging by the end of its handle
    const ux = Math.sin(a), uy = Math.cos(a), at = (d, w = 0) => [x + ux * d + uy * w, y + uy * d - ux * w], quad = (d0, w0, d1, w1, k) => poly(c, [at(d0, w0), at(d1, w1), at(d1, -w1), at(d0, -w0)], k), g = K === 'teaspoon' ? .78 : 1, C = K === 'teaspoon' ? '#f0c860' : '#c8d0e4';
    if (K === 'fork') { quad(-1, 2.6, LEN - 9, 1.9, INK); quad(LEN - 11, 4.6, LEN + .6, 4.6, INK); quad(0, 1.6, LEN - 9, .9, C); quad(LEN - 10, 3.6, LEN - 5, 3.6, C); for (const w of [-2.8, 0, 2.8]) { const [p, q] = at(LEN - 6, w), [u, v] = at(LEN - .5, w); poly(c, [[p - uy * .8, q + ux * .8], [u - uy * .8, v + ux * .8], [u + uy * .8, v - ux * .8], [p + uy * .8, q - ux * .8]], C); } return; }
    const bowl = (e, k) => { for (let i = -6; i <= 6; i++) { const [X, Y] = at(LEN - 5 + i * .9 * g, 0), w = Math.sqrt(Math.max(0, 1 - (i / 6.6) ** 2)) * 3.6 * g + e; disc(c, X, Y, w, w, k); } }; bowl(1.1, INK); quad(-1, 2.6, LEN - 8, 1.9, INK); quad(0, 1.6, LEN - 7, .9, C); bowl(0, C); const [X, Y] = at(LEN - 5.4, 1); disc(c, X, Y, 1.8 * g, 2.4 * g, '#ffffff');
  }
  wrench(c, hum) {
    const s = this.sim, a = s.ph === 'rock' ? s.wa : 0, x = s.m + hum, y = s.by, L = 27, X = x + Math.sin(a) * L, Y = y + Math.cos(a) * L, nx = Math.cos(a), ny = -Math.sin(a), bar = (w, e, k) => poly(c, [[x + nx * w, y + ny * w], [X + nx * w + Math.sin(a) * e, Y + ny * w + Math.cos(a) * e], [X - nx * w + Math.sin(a) * e, Y - ny * w + Math.cos(a) * e], [x - nx * w, y - ny * w]], k); if (s.ph !== 'switch' && s.ph !== 'rock') return;
    bar(3.2, 1, INK); bar(2.1, 0, s.ph === 'rock' ? '#f0c23a' : '#8a90a8'); disc(c, x, y, 5, 5, INK); disc(c, x, y, 4, 4, '#c8d0e4'); disc(c, x, y, 1.6, 1.6, INK); if (s.ph === 'rock' && !this.hold && (this.rm || Math.floor(this.t * 3) % 2)) for (const q of [-1, 1]) for (const [o, k] of [[1, INK], [0, '#ffe04a']]) poly(c, [[x + q * (17 + o), y + 20], [x + q * (11 - o), y + 15 - o], [x + q * (11 - o), y + 25 + o]], k);
  }
  back(c) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), m = s.m, L = s.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, R = s.rim;
    r(0, 0, Wd, Hh, '#f0c8a0'); for (let j = 0; j * 12 + t < R; j++) for (let i = -1; i < Wd / 16 + 1; i++) { r(i * 16 + (j % 2) * 8, t + j * 12, 15, 11, '#fbe6c8'); r(i * 16 + (j % 2) * 8, t + j * 12, 15, 1, '#ffffff'); }
    // the cupboard underneath, then the counter and the sink cut in half so you can see in
    r(0, R, Wd, Hh, '#8a6450'); for (let i = 0; i < Wd; i += 26) { r(i, R, 1, Hh, '#6e4e40'); r(i + 1, R, 1, Hh, '#a07a62'); } r(0, G.bottom - 12, Wd, Hh, INK); r(0, G.bottom - 11, Wd, Hh, '#5a4238'); r(0, G.bottom - 11, Wd, 2, '#765848');
    r(0, R - 5, Wd, 9, INK); r(0, R - 4, Wd, 7, '#c8d0e0'); r(0, R - 4, Wd, 2, '#f4f8ff'); r(0, R + 1, Wd, 2, '#98a2ba');
    // the outside of the machine, then the hole down the middle
    const shell = (e, k) => { c.fillStyle = k; for (let y = R + 3; y < s.by - 1 + e; y++) { const w = y < s.ch - 2 ? s.half(y) + 5 : 35, x = y < s.ch - 2 ? s.mid(y) : m; c.fillRect(Math.round(x - w - e), y, Math.round((w + e) * 2), 1); } }; shell(1, INK); shell(0, '#5a6a92'); c.fillStyle = '#7a8cb8'; for (let y = R + 4; y < s.by - 2; y++) { const w = y < s.ch - 2 ? s.half(y) + 4 : 34, x = y < s.ch - 2 ? s.mid(y) : m; c.fillRect(Math.round(x - w), y, 2, 1); } r(m - 34, s.ch - 2, 68, 1, INK);
    for (let y = R - 5; y < s.plate + 6; y++) { const w = s.half(y), x = s.mid(y), W = Math.min(w, 27); r(x - W - 1, y, W * 2 + 2, 1, INK); r(x - W, y, W * 2, 1, y > s.ch ? '#2a2844' : '#38406a'); r(x - W, y, 2, 1, '#56619a'); r(x + W - 2, y, 2, 1, '#1e1c34'); }
    r(m - 34, s.plate + 6, 68, 1, INK); r(m - 30, s.plate + 8, 60, 2, '#46547a'); if (L) for (let i = 0; i < L * 6; i++) { const y = R + 8 + (i * 23) % (s.ch - R - 10), x = s.mid(y) + (i % 2 ? 1 : -1) * (s.half(y) - 1.5); r(x - 1, y, 3, 2, ['#7ac05a', '#e8a04a', '#c86a5a'][i % 3]); }
    // a pipe going off to the side, and what everybody keeps under there
    const q = this.F.left ? 1 : -1, X = m + q * 35; r(q > 0 ? X : 0, s.ch + 8, q > 0 ? Wd - X : X, 11, INK); r(q > 0 ? X : 0, s.ch + 9, q > 0 ? Wd - X : X, 9, '#d8dce8'); r(q > 0 ? X : 0, s.ch + 10, q > 0 ? Wd - X : X, 2, '#ffffff'); const Y = Math.round(G.bottom - 12), bx = this.F.left ? G.AW - 22 : 9; box(c, bx, Y - 24, 13, 24, '#58b0d8'); r(bx + 1, Y - 23, 3, 22, '#9adcf4'); box(c, bx + 3, Y - 31, 7, 8, '#f05a5a'); r(bx - 1, Y - 31, 6, 3, INK); box(c, bx + (this.F.left ? -18 : 17), Y - 11, 14, 11, '#ffd84a'); r(bx + (this.F.left ? -17 : 18), Y - 5, 12, 4, '#58a060');
  }
  show() {
    const s = this.sim; if (s.over || this.hold || s.ph === 'next' || s.ph === 'fall') return null; const [a, b, w, h] = this.sw; if (s.ph === 'switch') return { step: 'switch', tap: true, path: [[a + w / 2, b + h / 2]] }; if (s.ph === 'rock') { const y = s.by + 22, x = s.m + Math.sin(s.wa) * 22; return { step: 'rock', wait: 1.6, path: [[x, y], [s.m - 26, y - 5], [s.m + 26, y - 5], [s.m - 26, y - 5]], sp: 85 }; }
    if (s.ph === 'fetch') { const y0 = Math.max(this.top + 14, s.y + 6), P = [[s.x, y0]], n = 5; for (let i = 1; i <= n; i++) { const Y = s.y + (s.rest.y - s.y) * i / n; P.push([s.x + ((i === n ? s.rest.x : s.mid(Y)) - s.x) / .8, y0 + (Y - s.y) / .8]); } return { step: 'fetch', wait: 3, live: true, path: P, sp: 45 }; }
    const y = s.y + 22, P = [[s.x, y]]; let X = s.x; for (let i = 1; i < 5; i++) P.push([s.x + (s.mid(s.y - i * 9) - s.x) / .8, y - i * 9 / .8]); return { step: 'lift', wait: 3, live: true, path: P, sp: 34 };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
