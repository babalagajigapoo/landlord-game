// Holiday Lights. Pull them over the house with a pole, plug them in, and find out which bulb is dead. Hold the pole to one: if they light up that far, it's further along. (The game without pictures is lights_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, bubble, hud, spr, part, tile, person, sheet, lasts } from './frame.js';
import { Lo, line, glow } from './pix.js';
import { Sim, load as pics, drape, HOUSES, GROUND, WIDE, TEST, SHOW, NEAR } from './lights_sim.js';
export { Sim } from './lights_sim.js';
export const SOUNDS = ['bulbs_1', 'bulbs_2', 'bulbs_3', 'bulbs_4', 'boxes_2', 'plink', 'switch', 'bulb_pop', 'wiring_buzz', 'click', 'screwdriver_1', 'light_switch_1', 'cheer_small', 'wind_loop', 'step_snow_1', 'step_snow_2', 'tap', 'snow_crunch_1', 'snow_crunch_2', 'snow_crunch_3', 'ting_glass_1', 'ting_glass_2'];
export const load = async () => { Snd.load(SOUNDS); await sheet('pets', 'assets/sprites/pets'); return pics(); };

export const info = {
  id: 'lights', title: 'Holiday Lights', kind: 'day', go: 'Open the box', done: 'Look at that', ghost: true,
  blurb: 'They all worked last year.',
  steps: ['Pull the lights over the hooks.', "They went out? Hold the pole to a bulb. If they light up that far, the dead one's further on."],
  best: 'Get them all lit before dark and the whole street likes you a little more.',
  pause: "It isn't getting any darker. Take your time.",
};
const rnd = Math.round, UP = 30, COL = ['red', 'yellow', 'green', 'blue', 'white'], RGB = { red: '255,90,74', yellow: '255,206,74', green: '104,224,110', blue: '92,160,255', white: '236,232,255' };
const WIRE = ['#3f7450', '#7a6a42', '#4c62a0'], NOW = '#c8ffd4', WALK = ['walker_3', 'walker_5', 'walker_2', 'walker_7', 'walker_1', 'walker_4'], mixc = (a, b, k) => `rgb(${a.map((v, i) => rnd(lerp(v, b[i], k))).join(',')})`;
const off = document.createElement('canvas'); off.width = off.height = 40; const ox = off.getContext('2d');

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.outro = 6.4; this.words = F.o.words || {}; this.dez = F.o.who === 'dez'; this.look = F.o.sprite || (this.dez ? 'bailey_dez' : F.o.who || 'dot'); this.f = F.left ? -1 : 1; this.says = null; this.said = {}; this.nag = 6;
    this.p = sim.tip.slice(); this.seen = null; this.fall = []; this.box = 0; this.end = -1; this.stars = Array.from({ length: 22 }, () => [this.r(), this.r()]); this.flakes = Array.from({ length: 40 }, () => [this.r(), this.r() * 260, this.r.span(9, 17), this.r() * 6]);
    this.folk = this.r.mix(WALK.filter(id => id !== this.look)).slice(0, 4).map((id, i) => ({ id, side: i % 2 ? 1 : -1, k: 0, at: [-50, 50, -32, 33][i] })); this.homes = [0, 1, 2, 0, 1].map((k, i) => ({ k, i, on: 0 })); this.come = this.r.mix([0, 1, 2, 3, 4]); this.layout(); this.rope();
  }
  layout() { const G = this.G, tall = clamp(G.bottom - 231, 0, 60); this.X = rnd(G.AW / 2 - WIDE / 2); this.Y = rnd(G.top + 42 + tall * .3); this.gy = this.Y + GROUND; this.py = this.gy + 13 + rnd(tall * .1); this.ty = rnd(G.bottom - 28 - tall * .1); const m = G.AW / 2; this.tx = [m - 23, m + 23]; }
  at(p) { return [this.X + p[0], this.Y + p[1]]; }
  rope() { const s = this.sim; if (s.phase === 'hang') this.R = drape(s.path.concat([this.p]), s.N, .04); }
  pop(s, x, y, c = '#fff', d = 1.3) { this.pops = [{ s, x, y, c, d, t: 0 }]; }      // only ever one at a time: the newest wins
  high(s, c, d) { this.pop(s, this.G.AW / 2, this.Y - 14, c, d); }
  talk(s, by) { if (s) this.says = { s, t: 0, by }; return !!s; }
  begin() { Snd.play('boxes_2', { vol: .8 }); [1, 2, 3, 4].forEach((k, i) => Snd.play('bulbs_' + k, { vol: .5, delay: .3 + i * .07 })); this.talk(this.words.start && this.words.start()); }
  // ---------------------------------------------------------------- the thumb: anywhere at all, the pole goes the way the thumb goes. Down by the edge are the two things that go on the end of it
  down(x, y) {
    this.idle = 0; const s = this.sim; if (s.over || s.phase === 'done' || s.phase === 'plug') return;
    if (s.phase === 'find' && y > this.ty - 5) { const i = Math.abs(x - this.tx[0]) < Math.abs(x - this.tx[1]) ? 0 : 1; if (Math.abs(x - this.tx[i]) < 23) { s.pick(i ? 'bulb' : 'test'); this.drain(); return; } }
    this.hold = { x, y };
  }
  move(x, y) {
    this.idle = 0; const h = this.hold, s = this.sim; if (!h) return; const X = clamp(this.p[0] + x - h.x, 4, WIDE - 4), Y = clamp(this.p[1] + y - h.y, 4, GROUND - 8); h.x = x; h.y = y;
    if (s.phase === 'hang') { s.pull(X, Y); this.p = s.tip.slice(); this.rope(); this.drain(); } else if (s.phase === 'find') { this.p = [X, Y]; this.near(); }
  }
  up() { this.hold = null; }
  // which bulb the pole is on: the closest, but it lets go of one a little later than it takes the next. Strings that are already lit don't count
  near() {
    const s = this.sim; if (s.phase !== 'find' || s.busy) return; if (this.skip) { if (Math.hypot(this.skip[0] - this.p[0], this.skip[1] - this.p[1]) < 3) return; this.skip = null; } const B = this.R.bulbs; let b = -1, m = NEAR; for (let i = 0; i < B.length; i++) { if (s.str(i).lit) continue; const q = Math.hypot(B[i][0] - this.p[0], B[i][1] + 3 - this.p[1]) - (i === s.at ? 1.6 : 0); if (q < m) { m = q; b = i; } } if (b !== s.at) { if (b >= 0) Snd.play('tap', { vol: .16 }); s.touch(b); }
  }
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; for (const [k, i, a] of E) {
      if (k === 'clip') { s.H[i].pop = .25; Snd.play('plink', { vol: .7 }); Snd.play('bulbs_' + this.r.int(1, 4), { vol: .35 }); buzz(14); }
      else if (k === 'short') this.high('Not much string left', '#ffe9a0', 1.6);
      else if (k === 'hung') { this.settle = 0; this.R = drape(s.path, s.N); this.hold = null; if (i) this.high("That's all the string there is", '#ffe9a0', 1.6); }
      else if (k === 'plug') { Snd.play('switch', { vol: .9 }); buzz(20); for (let j = 0; j < 7; j++) Snd.play('bulbs_' + (j % 4 + 1), { vol: .4, delay: j * .07 }); }
      else if (k === 'pop') { Snd.play('bulb_pop', { vol: .8 }); buzz([30, 40, 20]); } else if (k === 'find') { this.talk(this.words.dark && this.words.dark()); this.near(); } else if (k === 'tool') { Snd.play('click', { vol: .8 }); buzz(8); this.skip = null; this.near(); if (s.tool === 'bulb' && s.at >= 0) { const q = s.str(s.at); if (!s.cornered(q) || s.at - q.a !== q.hi) { s.touch(-1); this.skip = this.p.slice(); } } }      // a new bulb goes straight in if the pole is already on the dead one. Anywhere else it waits till you move
      else if (k === 'yes') { const n = i - s.str(i).a; for (let j = 0; j < 5; j++) Snd.play('bulbs_' + (j % 4 + 1), { vol: .42, delay: j * SHOW / 5 }); this.seen = { i, t: 0, ok: true }; if ((this.said.yes = (this.said.yes || 0) + 1) < 3) this.high("Good to here. It's further on", '#b8f0a0', 1.8); buzz(16); }
      else if (k === 'no') { Snd.play('click', { vol: .5 }); this.seen = { i, t: 0, ok: false }; if ((this.said.no = (this.said.no || 0) + 1) < 3) this.high("Still dark. It's this one or before", '#ffc9a0', 1.8); buzz([10, 30, 10]); }
      else if (k === 'swap') { Snd.play('screwdriver_1', { vol: .7 }); const [x, y] = this.at(this.R.bulbs[i]); this.fall.push({ x, y, v: -30, vx: this.f * 14, t: 0, dead: s.busy && s.busy.right, k: COL[i % 5] }); }
      else if (k === 'fine') { this.high('That one was fine', '#fff', 1.4); Snd.play('click', { vol: .4 }); this.near(); }
      else if (k === 'fixed') { this.fix = { s: i, t: 0 }; this.seen = null; Snd.play('ting_glass', { vol: .8 }); for (let j = 0; j < 9; j++) Snd.play('bulbs_' + (j % 4 + 1), { vol: .5, delay: j * .06 }); buzz([20, 30, 40]); const n = s.bad.length - s.lit; if (n) this.high(n === 1 ? 'One more to find' : 'Two more to find', '#ffe04a', 1.7); this.nag = 5; }
      else if (k === 'house') { this.homes[this.come[i - 1]].on = .001; Snd.play('light_switch_1', { vol: .22 }); if (s.phase === 'find' && !this.pops.length) { if (i === HOUSES - 1) this.high('Nearly dark', '#bfe0f2', 1.5); else if (i === HOUSES) this.high("They've come to look", '#ffe9a0', 1.8); } }
      else if (k === 'done') { this.hold = null; this.end = 0; this.pops = []; this.says = null; s.at = -1; this.all = s.lit === s.bad.length; if (this.all) Snd.play('cheer_small', { vol: .5, delay: 1.7 }); }
    }
  }
  step(dt) {
    const s = this.sim; this.t += dt; this.idle += dt; this.box = Math.min(1, this.box + dt * 1.5); s.step(dt); this.drain(); if (this.hold && s.phase === 'find' && !s.busy) this.near(); for (const h of s.H) if (h.pop > 0) h.pop -= dt; Snd.loop('wind_loop', .1); const go = s.phase === 'find' && s.at >= 0 && !s.busy && s.tool === 'test' && s.hold > .06 && s.hold < TEST, no = s.busy && s.busy.k === 'run' && !s.busy.ok; Snd.loop('wiring_buzz', go ? .12 + .3 * s.hold / TEST : no ? .4 * (1 - s.busy.t / SHOW) : 0);
    if (this.settle != null && (this.settle += dt * 2.4) >= 1) this.settle = null; if (this.seen && !s.busy) { this.seen.t += dt; if (this.seen.i !== s.at && this.seen.t > .5) this.seen = null; } if (this.fix && (this.fix.t += dt) > 1.2) this.fix = null;
    for (const h of this.homes) if (h.on) h.on = Math.min(1, h.on + dt * 2); for (const q of this.fall) { q.t += dt; if (q.d) continue; q.v += 240 * dt; q.y += q.v * dt; q.x += q.vx * dt; if (q.y > this.gy + 8) { q.d = 1; q.y = this.gy + 8; Snd.play('snow_crunch', { vol: .3 }); } }
    if (this.end >= 0) { const e = this.end; this.end += dt; if (this.all) this.come.forEach((h, i) => { const q = this.homes[h]; if (!q.on && this.end > 2.6 + i * .5) { q.on = .001; Snd.play('light_switch_1', { vol: .22 }); } }); if (e < 1.7 && this.end >= 1.7 && this.all) { const L = s.t > s.dusk && this.words.late; this.talk(L ? this.words.late() : this.words.lit && this.words.lit(), L ? 'late' : null); } } const come = (this.end >= 0 && this.all) || s.t > s.dusk; for (const p of this.folk) if (come && p.k < 1) { p.k = Math.min(1, p.k + dt * .5); if ((p.st = (p.st || 0) + dt) > .34) { p.st = 0; Snd.play('step_snow_' + this.r.int(1, 2), { vol: .16 }); } }
    if (s.phase === 'find' && !this.says && (this.nag -= dt) < 0) { this.nag = 11; this.talk(this.words.advice && this.words.advice()); } if (this.says && (this.says.t += dt) > (this.end >= 0 ? 9 : lasts(this.says.s))) this.says = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt); if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
  }
  // ---------------------------------------------------------------- the hand that shows how. It holds the pole, so it's always below the end of it
  show() {
    const s = this.sim; if (this.hold || s.busy) return null; const a = this.at(this.p), A = [a[0], a[1] + UP];
    if (s.phase === 'hang') { const L = s.rest(); let q = this.p, l = s.left(); const P = [A]; while (L.length) { L.sort((m, n) => Math.hypot(m.x - q[0], m.y - q[1]) - Math.hypot(n.x - q[0], n.y - q[1])); const h = L.shift(); l -= Math.hypot(h.x - q[0], h.y - q[1]); if (l < 0) break; q = [h.x, h.y]; const p = this.at(q); P.push([p[0], p[1] + UP]); if (!s.first) break; } if (P.length < 2) return null; if (!s.first) P[1] = [lerp(A[0], P[1][0], .7), lerp(A[1], P[1][1], .7)]; return { step: 'hang', id: 'hang' + s.used, path: P, sp: 62, exact: true }; }
    if (s.phase !== 'find') return null; const S = s.S.filter(q => !q.lit); if (!S.length) return null; const d = q => { const p = this.R.bulbs[q.a + Math.max(0, q.lo)]; return Math.hypot(p[0] - this.p[0], p[1] - this.p[1]); }, q = s.at >= 0 ? s.str(s.at) : S.sort((m, n) => d(m) - d(n))[0], got = s.cornered(q);
    if (got && s.tool === 'test') return { step: 'new', id: 'new' + q.i, tap: true, path: [[this.tx[1], this.ty + 13]], on: true, wait: 1.2 }; if (!got && s.tool === 'bulb') return { step: 'old', id: 'old' + q.i + q.lo + q.hi, tap: true, path: [[this.tx[0], this.ty + 13]], on: true };
    const n = got ? q.hi : clamp(Math.floor((q.lo + (q.hi < 0 ? q.n : q.hi)) / 2), q.lo + 1, q.n - 1), p = this.at(this.R.bulbs[q.a + n]); if (s.at === q.a + n) return null; return { step: got ? 'swap' : s.tries ? 'along' : 'test', id: 't' + q.i + '_' + n, path: [A, [p[0], p[1] + 3 + UP]], sp: 50, exact: true, wait: s.first ? 1 : undefined };
  }
  // ---------------------------------------------------------------- pictures
  draw(c0) {
    const G = this.G, s = this.sim, W = Math.ceil(G.AW), H = Math.ceil(G.AH), c = this.lo.start(W, H), k = Math.max(ease.io(s.dark()), this.end >= 0 ? ease.io(clamp(this.end / 1.5, 0, 1)) : 0); this.sky(c, W, k); this.house(c, W, H, k); this.ground(c, W, H, k); this.people(c, k); this.lights(c); for (const f of this.fall) spr(c, 'lights', f.dead ? 'lit_bulb_dead_fall' : `lit_bulb_${f.k}_off`, rnd(f.x) - 2, rnd(f.y));
    if (this.end >= 0 && this.all) this.snow(c, W, H); if (this.end < 0) { if (s.phase !== 'plug') this.pole(c, H); if (s.phase === 'find') this.tray(c); } this.bits.draw(c);
    c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.speak(c0); const hang = s.phase === 'hang' || s.phase === 'plug'; hud(c0, this.F, info.title, hang ? Math.floor(s.used / s.H.length * 4 + .001) : s.lit, hang ? 4 : s.bad.length);
  }
  sky(c, W, k) {
    const t = this.G.top + 17, h = this.Y - t; for (let y = 0; y < h; y += 3) { const v = y / h; c.fillStyle = mixc([lerp(58, 128, v), lerp(50, 84, v), lerp(110, 150, v)], [lerp(16, 30, v), lerp(20, 34, v), lerp(46, 76, v)], k); c.fillRect(0, t + y, W, 3); } if (k > .3) { c.globalAlpha = clamp((k - .3) * 2, 0, 1); c.fillStyle = '#cfd6ff'; for (const [x, y] of this.stars) c.fillRect(rnd(x * W), t + 2 + rnd(y * (h - 18)), 1, 1); c.globalAlpha = 1; }
    const n = Math.ceil(W / 30) + 1, m = (W - 5 * 30 + 4) / 2; for (let i = -Math.ceil(m / 30) - 1; i < n; i++) { const q = this.homes[i], j = q ? q.k : ((i % 3) + 3) % 3, on = q ? q.on : this.homes.every(z => z.on) ? 1 : 0, x = rnd(m + i * 30), y = this.Y - 22; spr(c, 'lights', `lit_back_${j}_off`, x, y); if (on) { c.globalAlpha = on; spr(c, 'lights', `lit_back_${j}_on`, x, y); c.globalAlpha = 1; } }
  }
  house(c, W, H, k) {
    const X = this.X, Y = this.Y, f = this.sim.flip, both = (a) => { spr(c, 'lights', a, X, Y, { flip: f }); for (let x = X; x > 0; x -= 8) part(c, 'lights', a, f ? 121 : 0, 0, 8, GROUND, x - 8, Y); for (let x = X + WIDE; x < W; x += 8) part(c, 'lights', a, f ? 0 : 121, 0, 8, GROUND, x, Y); };
    both('lit_house_dusk'); if (k > 0) { c.globalAlpha = k; both('lit_house_dark'); c.globalAlpha = 1; } const on = (n, x, y, w, at) => { const v = this.end >= 0 ? 1 : clamp((k - at) * 6, 0, 1); if (v) { c.globalAlpha = v; spr(c, 'lights', n, X + (f ? WIDE - x - w : x), Y + y, { flip: f }); c.globalAlpha = 1; } }; on('lit_window_on', 17, 41, 22, .15); on('lit_door_on', 84, 49, 12, .4);
  }
  // the snow, darker as it gets dark. Under every bulb that's on it takes that bulb's color
  ground(c, W, H, k) {
    const g = this.gy - 4, x0 = ((this.X % 16) + 16) % 16 - 16; c.fillStyle = mixc([129, 137, 168], [84, 92, 128], k); c.fillRect(0, g + 11, W, H); tile(c, 'lights', 'lit_snow', x0, g, W - x0, 12); if (k) { c.fillStyle = `rgba(34,38,84,${(.4 * k).toFixed(2)})`; c.fillRect(0, g + 3, W, 9); }
    c.fillStyle = `rgba(214,224,255,${(.16 - .07 * k).toFixed(2)})`; for (let i = 0; i < 60; i++) c.fillRect((i * 43) % W, g + 14 + (i * 29) % Math.max(9, H - g - 14), 3, 1); if (this.sim.phase === 'hang' || !this.R) return;
    // the brightest color over each stretch of snow, in patches side by side
    const B = this.R.bulbs, e = this.end >= 0 ? clamp(this.end * 1.2, 0, 1) : 0, m = Array.from({ length: 9 }, () => null); for (let i = 0; i < B.length; i++) { const v = this.level(i); if (v < 1.5) continue; const q = clamp(Math.floor(B[i][0] / 130 * 9), 0, 8); (m[q] = m[q] || {})[COL[i % 5]] = ((m[q] || {})[COL[i % 5]] || 0) + 1 + B[i][1] / 60; }
    let last = null; m.forEach((o, q) => { if (!o) { last = null; return; } const L = Object.keys(o).filter(k => k !== 'white').sort((a, b) => o[b] - o[a]), k1 = L.find(z => z !== last) || L[0] || 'white'; last = k1; const cx = this.X + (q + .5) * 130 / 9; c.globalAlpha = .55 + .45 * e; c.save(); c.beginPath(); c.rect(rnd(cx - 7), g, 15, 12); c.clip(); tile(c, 'lights', 'lit_snow_' + k1, x0, g, W - x0, 12); c.restore(); c.globalAlpha = 1; glow(c, rnd(cx), g + 15, 11, 8 + rnd(6 * e), RGB[k1], .2 + .22 * e); glow(c, rnd(cx + 5), g + 24, 8, 4 + rnd(8 * e), RGB[k1], .1 + .16 * e); });
  }
  // ---------------------------------------------------------------- the lights themselves
  // how bright each one is right now: 0 off, 1 a small glow (you know it's good), 2 on, -1 trying and not making it
  level(i) {
    const s = this.sim, S = s.str(i), k = i - S.a; if (s.phase === 'hang') return 2; if (s.phase === 'plug') return !s.pin || !S.lit ? 0 : (s.pt - .5) * 60 > i ? 2 : 0;
    if (S.lit) return this.fix && this.fix.s === S.i && this.fix.t * 40 < k ? (k <= S.lo ? 1 : 0) : 2; if (this.end >= 0) return 0;
    const B = s.busy, q = this.seen, good = k <= S.lo ? 1 : 0; if (B && B.k === 'run' && B.s === S && k <= B.n) return B.ok ? (B.t / SHOW * (B.n + 1) > k ? 2 : good) : B.t < SHOW * .8 ? -1 : good; if (q && q.ok && s.str(q.i) === S && k <= q.i - S.a) return 2; if (!B && s.tool === 'test' && s.at >= 0 && s.str(s.at) === S && s.hold > .12 && s.hold < TEST && k <= s.at - S.a) return -1; return good;
  }
  lights(c) {
    const s = this.sim, find = s.phase === 'find', now = find && s.at >= 0 ? s.str(s.at).i : -1; let R = this.R; if (this.settle != null) R = drape(s.path, s.N, lerp(.04, clamp(s.len / Math.max(1, s.len - s.left()) - 1, .008, .7), ease.out(this.settle))); const n = R.bulbs.length;
    // the string you're on goes last and brightest, so it can be followed over the top of the others
    const seg = this.cuts(R), ord = s.S.map(q => q.i).filter(i => i !== now); if (now >= 0) ord.push(now); for (const i of ord) { const L = seg[i], me = i === now; if (!L || L.length < 2) continue; if (me) for (const [a, b] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) line(c, L.map(p => [p[0] + a, p[1] + b]), INK); else line(c, L.map(p => [p[0], p[1] + 1]), 'rgba(24,18,40,.55)'); line(c, L, me ? NOW : WIRE[i]); for (let j = s.S[i].a; j < Math.min(n, s.S[i].a + s.S[i].n); j++) this.bulb(c, j, R.bulbs[j]); }
    for (const h of s.H) this.hook(c, h); const P = this.at(s.plug).map(rnd), pin = s.pin && s.phase !== 'hang'; spr(c, 'lights', pin ? 'lit_plug_in' : 'lit_plug_out', s.flip ? P[0] - 1 : P[0] - 11, P[1] - 10, { flip: s.flip });
    if (s.phase === 'hang') { const e = this.at(this.p), l = Math.min(20, Math.floor(s.left() / 9)); for (let i = 0; i < l; i++) spr(c, 'lights', `lit_bulb_${COL[(n + i) % 5]}_on`, rnd(e[0]) + [4, -8, 9, -13][i % 4], rnd(e[1]) + 5 + Math.floor(i / 4) * 6 + (i % 4 > 1 ? 3 : 0)); if (this.box < 1 || !s.used) spr(c, 'lights', 'lit_ball_' + (this.box < .4 ? 0 : this.box < .7 ? 1 : 2), this.ballx(), this.gy - 12); return; }
    for (const q of s.S) if (q.i) { const p = seg[q.i][0]; spr(c, 'lights', 'lit_join', rnd(p[0]) - 4, rnd(p[1]) - 3); } if (!find) return;
    for (const q of s.S) if (!q.lit && q.hi >= 0) { const [x, y] = this.at(R.bulbs[q.a + q.hi]).map(rnd), b = s.cornered(q) && !this.rm ? rnd(Math.abs(Math.sin(this.t * 4)) * 2) : 0; for (const [g, col] of [[1, INK], [0, '#ff6a5a']]) { c.fillStyle = col; for (const d of [-1, 1]) for (let j = 0; j < 4; j++) c.fillRect(x + d * (j + 1) - g, y - 4 - b - Math.min(2, j) - g, 1 + g * 2, 1 + Math.min(2, j) * 2 + g * 2); c.fillRect(x - 1 - g, y - 5 - b - g, 3 + g * 2, 3 + g * 2); } c.fillStyle = '#ffc0b0'; c.fillRect(x, y - 4 - b, 1, 1); }
    if (s.at >= 0) { const [x, y] = this.at(R.bulbs[s.at]).map(rnd); c.fillStyle = '#fff'; for (const [a, b, w, h] of [[-5, -2, 3, 1], [-5, -2, 1, 3], [3, -2, 3, 1], [5, -2, 1, 3], [-5, 8, 3, 1], [-5, 6, 1, 3], [3, 8, 3, 1], [5, 6, 1, 3]]) c.fillRect(x + a, y + b, w, h); }
  }
  ballx() { return rnd(this.G.AW / 2 + (this.f > 0 ? 18 : -52)); }
  // the line cut where one string is joined to the next, on the screen
  cuts(R) { const s = this.sim, P = R.pts, out = [[this.at(P[0])]]; let d = 0, i = 0, end = s.S[0].n * R.gap; for (let k = 1; k < P.length; k++) { let a = P[k - 1], l = Math.hypot(P[k][0] - a[0], P[k][1] - a[1]); while (d + l > end && i < s.S.length - 1) { const u = (end - d) / (l || 1), p = [lerp(a[0], P[k][0], u), lerp(a[1], P[k][1], u)]; out[i].push(this.at(p)); out[++i] = [this.at(p)]; l -= end - d; d = end; a = p; end += s.S[i].n * R.gap; } d += l; out[i].push(this.at(P[k])); } while (out.length < s.S.length) out.push([out[out.length - 1].slice(-1)[0]]); return out; }
  bulb(c, i, p) {
    let v = this.level(i); const [x, y] = this.at(p).map(rnd), k = COL[i % 5]; if (this.end > 1 && v === 2 && !this.rm) v = Math.sin(i * .5 - this.end * 3.4) > -.55 ? 2 : 1.6;
    if (v >= 1.5) { c.globalAlpha = v === 2 ? 1 : .55; spr(c, 'lights', 'lit_glow_' + k, x - 6, y - 3); c.globalAlpha = 1; } spr(c, 'lights', `lit_bulb_${k}_${v >= 1.5 ? 'on' : v >= 1 ? 'faint' : 'off'}`, x - 2, y); if (v === 1) { c.globalAlpha = .4; spr(c, 'lights', 'lit_glow_' + k, x - 6, y - 3); c.globalAlpha = 1; } else if (v === -1) { c.fillStyle = '#a8502c'; c.fillRect(x - 1, y + 3, 2, 2); }
  }
  hook(c, h) { const [x, y] = this.at([h.x, h.y]).map(rnd); if (!h.on && this.sim.phase === 'hang') { const r = this.rm ? 4 : 4 + (Math.sin(this.t * 4 + h.i) > 0 ? 1 : 0); for (const [q, w, col] of [[r + 1, 3, INK], [r, 1, '#ffe04a']]) { c.fillStyle = col; c.fillRect(x - q + 1, y - q, q * 2 - 1, w); c.fillRect(x - q + 1, y + q - w + 1, q * 2 - 1, w); c.fillRect(x - q, y - q + 1, w, q * 2 - 1); c.fillRect(x + q - w + 1, y - q + 1, w, q * 2 - 1); } } spr(c, 'lights', h.on ? 'lit_hook_wire' : 'lit_hook_empty', x - 2, y - 3); if (h.pop > 0) { c.fillStyle = '#fff'; const q = 9 - rnd(h.pop * 16); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.fillRect(x + a * q, y + b * q, 1, 1); } }
  pole(c, H) {
    const s = this.sim, a = this.at(this.p).map(rnd), n = s.at; let [x, y] = a; if (n >= 0 && s.phase === 'find') { const b = this.at(this.R.bulbs[n]); x = rnd(lerp(x, b[0], .85)); y = rnd(lerp(y, b[1] + 6, .85)); } const bx = lerp(this.G.AW / 2, x, .6) + this.f * 12, y0 = y + 13; for (let j = y0; j < H; j++) { const u = (j - y0) / (H - y0), px = rnd(lerp(x, bx, u)) - 1; part(c, 'lights', 'lit_pole', 0, (j - y0) % 30, 3, 1, px, j); }
    const gy = y + UP, gx = rnd(lerp(x, bx, (gy - y0) / (H - y0))); c.fillStyle = INK; c.fillRect(gx - 4, gy - 7, 9, 14); c.fillStyle = this.hold ? '#ff9a5a' : '#e8553f'; c.fillRect(gx - 3, gy - 6, 7, 12); c.fillStyle = '#ffb08a'; c.fillRect(gx - 3, gy - 6, 2, 12);      // where to hold it
    const B = s.busy, q = this.seen, tip = s.phase !== 'find' || s.tool === 'bulb' ? (B && B.k === 'swap' ? 'rest' : s.phase === 'find' ? 'bulb' : 'rest') : B && B.k === 'run' ? (B.ok ? 'yes' : 'no') : q && q.i === n ? (q.ok ? 'yes' : 'no') : n >= 0 && s.hold > .05 && Math.floor(this.t * 14) % 2 ? 'try' : 'rest'; spr(c, 'lights', 'lit_tip_' + tip, x - 5, y);
  }
  tray(c) { const s = this.sim, y = this.ty, S = s.S.some(q => s.cornered(q)); ['test', 'bulb'].forEach((k, i) => { const x = rnd(this.tx[i]) - 20, on = s.tool === k; c.fillStyle = INK; c.fillRect(x, y, 40, 26); c.fillStyle = on ? '#ffe9a0' : '#8a86b0'; c.fillRect(x + 1, y + 1, 38, 24); c.fillStyle = on ? '#fff8dc' : '#a4a0c8'; c.fillRect(x + 1, y + 1, 38, 2); spr(c, 'lights', i ? 'lit_tray_bulb' : 'lit_tray_tester', x + 10, y + 3); if (i && S && !on) { const b = y - 4 - (this.rm ? 0 : rnd(Math.sin(this.t * 5))), a = x + 20; for (const [g, col] of [[1, INK], [0, '#ffe04a']]) { c.fillStyle = col; for (let j = -g; j < 5 + g; j++) c.fillRect(a - Math.max(0, j) - g, b - j, 1 + Math.max(0, j) * 2 + g * 2, 1); } } }); }
  spot() { const w = this.G.AW / 2, e = this.end >= 0 ? ease.io(clamp(this.end / 1.6, 0, 1)) : 0; return rnd(lerp(w - this.f * 46, w - this.f * 12, e)); }
  // people out in the dark are a little darker, till the lights are on them
  one(c, id, a, t, x, y, k) { ox.clearRect(0, 0, 40, 40); if (!person(ox, id, a, t, 20, 38)) return; ox.globalCompositeOperation = 'source-atop'; ox.fillStyle = `rgba(30,32,84,${(.12 + .3 * k).toFixed(2)})`; ox.fillRect(0, 0, 40, 40); ox.globalCompositeOperation = 'source-over'; c.drawImage(off, 0, 0, 40, 40, x - 20, y - 38, 40, 40); }
  people(c, k) {
    const S = this.says, e = this.end, fin = e >= 0 && this.all, d = fin ? k * (1 - clamp(e, 0, 1)) : k, y = this.py, w = this.G.AW / 2, x = this.spot(); if (this.dez) spr(c, 'pets', (fin && !this.rm ? 'bear_happy_' : 'bear_sit_') + Math.floor(this.t * (fin ? 4 : 1.5)) % 2, x + this.f * 20 - 16, y - 22, { flip: this.f < 0 });      // Bear is on the pets sheet, not with the people
    this.one(c, this.look, e > 0 && e < 1.6 ? 'walk_' + (this.f > 0 ? 'right' : 'left') : S && S.t < 1.7 && !S.by ? 'talk' : 'idle', this.t, x, y, d); for (const p of this.folk) if (p.k > 0) this.one(c, p.id, p.k < 1 ? 'walk_' + (p.side > 0 ? 'left' : 'right') : 'idle', this.t + p.at, rnd(lerp(w + p.side * (w + 14), w + p.at, ease.out(p.k))), y + 5 + Math.abs(p.at % 3), d);
  }
  snow(c, W, H) { const k = clamp(this.end - .8, 0, 1), t = this.G.top + 17; c.fillStyle = '#fff'; for (const [x, y, v, p] of this.flakes) { if (p > 6 * k) continue; const b = t + ((y + (this.rm ? 0 : this.end * v)) % (H - t)); c.fillRect(rnd(x * W + (this.rm ? 0 : Math.sin(this.end + p) * 3)), rnd(b), p > 4 ? 2 : 1, p > 4 ? 2 : 1); } }
  speak(c0) {
    const G = this.G, s = this.sim, S = this.says; if (S) { const q = S.by ? this.folk[0] : null, x = q ? G.AW / 2 + q.at : this.spot(), y = this.py + 5; bubble(c0, S.s, x + this.f * 20, y + 5, 118, { up: 1, tx: x, ty: y - 3, max: G.AW }); }
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); let px = 8.9; c0.font = px + 'px "KP", monospace'; let l = c0.measureText(p.s).width / 2 + 3; if (l * 2 > G.AW) { px *= G.AW / (l * 2); l = G.AW / 2; } text(c0, p.s, clamp(p.x, l, G.AW - l), p.y - (this.rm ? 0 : ease.out(k) * 3), { px, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    if (s.over || s.phase === 'done' || s.phase === 'plug' || this.idle < 8 || this.pops.length) return; const got = s.S.some(q => s.cornered(q)), hint = s.phase === 'hang' ? 'Pull them to the yellow hooks.' : got ? s.tool === 'bulb' ? 'Hold it to the red tie.' : "It's the red tie. Get a new bulb." : s.tool === 'bulb' ? 'Not sure yet? Take the tester.' : 'Hold the pole still on a bulb.'; c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = G.top + 18; c0.fillStyle = 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' });
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
