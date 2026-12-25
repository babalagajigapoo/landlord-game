// furnace: one file (Kip, thirteen repairs): Sawyer's furnace_sim.js (the rules) then furnace.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly, line, glow } from './pix.js';
// No Heat, the game itself with no pictures: light the pilot with a match, then keep the draft off it with an oven mitt till the furnace catches.
// The flame needs air too, so the mitt can't just sit on it. Angles: 0 is right, -PI/2 is straight up
export const NEAR = 13, SHIELD = 27, SMOTHER = 24, PI = Math.PI;
const LV = [{ need: 12, warn: .85, blow: [1.2, 1.8], calm: [1.1, 1.8], force: 1.1, turn: .3, twice: 0, par: 18 }, { need: 15, warn: .48, blow: [1.4, 2.2], calm: [.55, 1.1], force: 1.9, turn: 1.8, twice: .4, par: 19.5 }, { need: 16, warn: .44, blow: [1.6, 2.5], calm: [.5, 1], force: 2, turn: 2.4, twice: .5, par: 21 }];
const gap = (a, b) => { const d = Math.abs(a - b) % (2 * PI); return d > PI ? 2 * PI - d : d; };

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), G = o.G || { AH: 281, AW: 130, top: 0, bottom: 281 }, h = o.left ? -1 : 1; this.first = !!o.first; this.q = Object.assign({}, LV[L], this.first ? { need: 8, force: .7, warn: 1.4, turn: 0, par: 24 } : null);
    this.t = 0; this.ev = []; this.over = false; this.G = G; this.fx = G.AW / 2; this.fy = Math.round(G.bottom - 120); this.f = 0; this.lit = false; this.heat = 0; this.match = null; this.used = 0; this.outs = 0; this.low = 0;
    this.m = [this.fx + h * 38, this.fy + 34]; this.want = null; this.wind = { on: 0, a: 0, w: 0 }; this.next = 1.6; this.side = r() < .5 ? 0 : 1; this.air = 1; this.cover = 0; this.choke = false;
  }
  say(...e) { this.ev.push(e); }
  strike(x, y) { if (this.over || this.lit || this.match) return false; this.match = { x, y, t: 0 }; this.used++; this.say('strike'); return true; }
  carry(x, y) { if (this.match) { this.match.x = x; this.match.y = y; } }
  drop() { if (this.match) { this.match = null; this.say('blown'); } }
  mitt(x, y) { this.want = [x, y]; }
  // the mitt stands in the way when it's between the flame and where the draft comes from
  blocked() { const dx = this.m[0] - this.fx, dy = this.m[1] - this.fy, d = Math.hypot(dx, dy); if (d > SHIELD + 6) return 0; const g = gap(Math.atan2(dy, dx), this.wind.a); return clamp((.95 - g) / .4, 0, 1) * clamp((SHIELD + 6 - d) / 6, 0, 1); }
  gust() { const r = this.r, q = this.q; this.side = r() < .72 ? 1 - this.side : this.side; const up = r.span(-.1, .75) * (this.level ? 1 : .5), a = this.side ? -PI + up : -up; this.wind = { on: 1, t: 0, a, a0: a, w: 0, d: r.span(...q.blow), turn: r() < .7 ? q.turn * (this.side ? 1 : -1) * r.span(.6, 1) : 0 }; this.say('warn', this.side); }
  step(dt) {
    if (this.over) return; this.t += dt; const q = this.q, W = this.wind;
    if (this.want) { const v = 150 * dt, dx = this.want[0] - this.m[0], dy = this.want[1] - this.m[1], d = Math.hypot(dx, dy), k = d > v ? v / d : 1; let x = this.m[0] + dx * k, y = this.m[1] + dy * k; const ex = x - this.fx, ey = y - this.fy, e = Math.hypot(ex, ey) || 1; if (e < NEAR) { x = this.fx + ex / e * NEAR; y = this.fy + ey / e * NEAR; } this.m = [clamp(x, 12, this.G.AW - 12), clamp(y, this.fy - 46, this.fy + 40)]; }
    if (this.match) { this.match.t += dt; if (this.match.t > 5) { this.match = null; this.say('burned'); } else if (!this.lit && Math.hypot(this.match.x - this.fx, this.match.y - this.fy + 4) < 9) { this.lit = true; this.match = null; this.f = .55; this.next = 1.3; this.wind.on = 0; this.say('lit'); } }
    if (!this.lit) { if (this.t > 60) { this.over = true; this.say('quit'); } return; }
    // the draft: seen coming, then it blows, then it's still
    if (!W.on) { if ((this.next -= dt) < 0) this.gust(); } else { W.t += dt; const b = W.t - q.warn; W.w = b < 0 ? 0 : clamp(b / .25, 0, 1) * clamp((W.d - b) / .3, 0, 1); if (b > 0) W.a = W.a0 + W.turn * clamp(b / W.d, 0, 1); if (b >= 0 && !W.blew) { W.blew = true; this.say('blow'); } if (b > W.d) { W.on = 0; W.w = 0; this.next = this.r() < q.twice ? .12 : this.r.span(...q.calm); } }
    const near = Math.hypot(this.m[0] - this.fx, this.m[1] - this.fy); this.cover = W.w > 0 ? this.blocked() : 0; this.air = clamp((near - NEAR) / (SMOTHER - NEAR), 0, 1); const blow = W.w * (1 - this.cover); this.choke = near < SMOTHER && W.w < .2 && !(W.on && W.t > q.warn - .5);
    this.f = clamp(this.f + dt * (blow > .25 ? -blow * q.force : this.choke ? -.2 * (1 - this.air * .6) : .34), 0, 1); if (this.f < .55) this.low += dt;
    if (this.f <= 0) { this.lit = false; this.outs++; this.heat = Math.max(0, this.heat - .12); this.wind = { on: 0, a: 0, w: 0 }; this.next = 1.2; this.say('out', this.choke ? 'choke' : 'wind'); return; }
    const was = this.heat; this.heat = Math.min(1, this.heat + dt / q.need * clamp((this.f - .25) / .55, 0, 1)); if (Math.floor(was * 4) < Math.floor(this.heat * 4) && this.heat < 1) this.say('warmer'); if (this.heat >= 1) { this.over = true; this.say('catch'); } else if (this.t > 60) { this.over = true; this.say('quit'); }
  }
  score() {
    const all = this.heat >= 1, slow = Math.max(0, this.t - this.q.par), more = Math.max(0, this.used - this.outs - 1), lo = Math.round(this.low); let q = 100 - this.outs * 17 - slow * 2.5 - more * 4 - Math.max(0, this.low - .25) * 9; if (all) q = Math.max(q, 26); else q = Math.min(q, 3 + this.heat * 18);
    return done(q, this.level, 'The furnace', [['It went out', this.outs ? this.outs + (this.outs > 1 ? ' times' : ' time') : 'Never'], ['Matches', '' + this.used], ['Nearly out for', this.low < .6 ? 'Hardly any time' : lo + (lo === 1 ? ' second' : ' seconds')], ['How long it took', Math.round(this.t) + ' seconds']], this.outs, { marks: { out: this.outs > 0, slow: slow > 4, clean: all && !this.outs, matches: this.used > 2 } });
  }
}
// No Heat. One match, one little flame, and a drafty basement. (The game without pictures is furnace_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['match_strike', 'burner_light', 'wind_loop', 'fire_catch', 'press', 'tap', 'boil_loop', 'furnace_light_1', 'furnace_light_2', 'furnace_light_3', 'ting_pipe_1', 'ting_pipe_2', 'ting_pipe_3'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'furnace', title: 'No Heat', kind: 'day', go: 'Find the matches', done: 'The heat is on', undone: 'Still cold', ghost: true, best: BEST,
  blurb: "The furnace went out, and the basement's drafty.",
  steps: ['Light the little flame with a match.', 'Put the mitt where the draft comes from. Then back off and let the flame breathe.'],
  pause: 'The draft waits for you.',
};
const MITT = art(['.....######.....', '...##rrrrrr##...', '..#Rrrrrrrrrr#..', '.#RRrrrrrrrrrr#.', '.#Rrrwrrrrwrrd#.', '#RrrrrrrrrrrrdD#', '#RrrrrrrrrrrrdD#', '#RrrwrrrrwrrrdD#', '#RrrrrrrrrrrrdD#', '#Rrrrrrrrrrrrd##.', '#Rrwrrrrwrrrrd#d#', '#Rrrrrrrrrrrrddr#', '.#Rrrrrrrrrrrrrd#', '.#Rrrwrrrrwrrrd#.', '.#Rrrrrrrrrrdd#..', '..#Rrrrrrrrrd#...', '..############...', '..#yyyyyyyyyy#...', '..#YyYyYyYyYy#...', '..############...'], { '#': INK, r: '#d8503e', R: '#f07a5e', d: '#a83a32', D: '#a83a32', w: '#ffe0c0', y: '#ffe9b0', Y: '#e8b860' });

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.top = this.G.top + 17 + STRIP; this.dust = []; this.nd = 0; this.burn = 0; this.lean = 0; this.fl = Math.round(this.G.bottom - 68); this.H = [this.F.left ? 7 : this.G.AW - 47, this.G.bottom - 62, 40, 28]; }
  begin() { this.tell('start'); }
  down(x, y) {
    const s = this.sim; if (s.over) return; if (!s.lit) { const [a, b, w, h] = this.H; if (x > a - 5 && x < a + w + 5 && y > b - 8 && y < b + h + 8) { if (s.strike(x, y - 14)) this.hold = { match: true, x, y }; this.drain(); } else if (y > this.top) this.miss = this.t; return; }
    if (y < this.top) return; this.hold = { x, y, mx: s.m[0], my: s.m[1] }; Snd.play('press', { vol: .3 }); buzz(6);
  }
  move(x, y) { const h = this.hold, s = this.sim; if (!h) return; if (h.match) { s.carry(x, y - 16); return; } s.mitt(h.mx + (x - h.x) * 1.15, h.my + (y - h.y) * 1.15); }
  up() { const h = this.hold; this.hold = null; if (h && h.match) this.sim.drop(); this.drain(); }
  hear([k, a]) {
    const s = this.sim, x = s.fx, y = s.fy - 40; if (k === 'strike') { Snd.play('match_strike', { vol: .8 }); buzz([10, 20, 20]); }
    else if (k === 'lit') { this.hold = null; Snd.play('burner_light', { vol: .7 }); buzz(30); this.pop('Lit. Now guard it.', x, y, '#ffe9a0', 1.7); this.tell('lit'); }
    else if (k === 'burned') { this.hold = null; this.pop('Get another match.', x, y); }
    else if (k === 'blown') {}
    else if (k === 'warn') this.nd = 0;
    else if (k === 'blow') { buzz(8); if (!this.toldDraft) { this.toldDraft = 1; this.tell('draft'); } }
    else if (k === 'warmer') { Snd.play('ting_pipe', { vol: .25 }); buzz(8); }
    else if (k === 'out') { this.hold = null; buzz([30, 40, 50]); this.shake = .1; this.pop(a === 'choke' ? 'It needs some air!' : 'The draft got it!', x, y, '#ffb0a0', 1.7); this.bits.burst(12, s.fx, s.fy - 4, () => ({ vx: this.r.span(-9, 9), vy: this.r.span(-26, -10), g: -8, w: 2, h: 2, c: '#a8a4b4', life: 1 })); this.tell('out', { now: true }); }
    else if (k === 'catch') { this.hold = null; this.outro = 3; Snd.play('furnace_light', { vol: .9 }); Snd.play('fire_catch', { vol: .6, delay: .3 }); buzz([20, 60, 140]); this.shake = .25; this.pop('There it goes!', x, y, '#ffd84a', 1.8); this.tell(ENDS[s.score().fix], { now: true, stay: 3 }); }
    else if (k === 'quit') { this.hold = null; this.outro = 2.5; this.tell(ENDS[s.score().fix], { now: true, stay: 2.5 }); }
  }
  step(dt) {
    const s = this.sim, W = s.wind; this.tick(dt); s.step(dt); this.drain(); Snd.loop('wind_loop', s.over ? 0 : .03 + (W.on ? .06 : 0) + W.w * .35); if (s.over && s.heat >= 1) { this.burn = Math.min(1, this.burn + dt * 1.3); Snd.loop('boil_loop', .1); }
    const blow = W.w * (1 - s.cover); this.lean += (Math.cos(W.a) * -blow - this.lean) * Math.min(1, dt * 9);
    if (W.on && !this.rm && !s.over) { this.nd += dt * (W.w > .1 ? 34 : 16); while (this.nd > 1) { this.nd--; const d = 72, o = this.r.span(-17, 17), v = W.w > .1 ? 150 : 62; this.dust.push({ x: s.fx + Math.cos(W.a) * d - Math.sin(W.a) * o, y: s.fy + Math.sin(W.a) * d + Math.cos(W.a) * o, vx: -Math.cos(W.a) * v, vy: -Math.sin(W.a) * v, t: 0, l: W.w > .1 ? 1.05 : .75 }); } }
    for (const p of this.dust) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (Math.hypot(p.x - s.m[0], p.y - s.m[1]) < 10) p.t = 9; } this.dust = this.dust.filter(p => p.t < p.l);
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); c.save(); c.translate(jx, jy); this.scene(c); c.restore();
    const W = s.wind, hint = s.over ? '' : !s.lit ? s.match ? 'Touch it to the little pipe.' : this.miss && this.t - this.miss < 2 ? 'The matches are down here.' : s.outs ? 'Light it again.' : 'Get a match.' : s.choke && s.f < .75 ? "It can't breathe. Back off a bit." : W.w > .2 && s.cover < .4 ? 'Block the draft!' : W.on && W.w < .1 ? 'Here comes a draft.' : ''; this.front(c, 'No Heat', s.over && s.heat >= 1 ? 3 : s.lit ? s.heat > .5 ? 2 : 1 : 0, hint);
  }
  scene(c) {
    const s = this.sim, G = this.G, x = s.fx, y = s.fy, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, T = this.t, W = s.wind;
    if (s.lit || s.match) { const [a, b, q] = s.match ? [s.match.x, s.match.y - 2, .5] : [x, y - 6, s.f]; glow(c, a, b, 20 + q * 26, 18 + q * 22, '255,190,90', .2 + q * .22); }
    // the burners behind, one row after another once it catches
    for (let j = 0; j < 3; j++) { const on = clamp(this.burn * 3 - j, 0, 1); if (on <= 0) continue; const Y = y - 25 - j * 11; for (let i = 0; i < 9; i++) this.flame(c, x - 44 + i * 11, Y, on * (9 + (this.rm ? 0 : Math.sin(T * 9 + i * 2 + j) * 2)) / 12, 0, i + j); } if (this.burn) glow(c, x, y - 36, 62, 56, '255,150,60', .35 * this.burn);
    // the copper rod: it warms up from the flame along to the box, and that's what everybody is waiting for
    const L = this.F.left ? -1 : 1, n = 26, rx = i => x + L * (6 + i * 1.55) - (L < 0 ? 1 : 0); for (let i = 0; i < n; i++) r(rx(i), y - 5, 3, 5, INK); for (let i = 0; i < n; i++) { const k = i / n < s.heat; r(rx(i), y - 4, 3, 3, k ? i / n > s.heat - .12 && !this.rm && Math.floor(T * 6) % 2 ? '#fff0a0' : '#ff8a3a' : '#8a5a44'); r(rx(i), y - 4, 3, 1, k ? '#ffd070' : '#b07a5a'); }
    const bx = x + L * 49; box(c, bx - 7, y - 9, 14, 13, '#5a6a8a'); disc(c, bx, y - 3, 3, 3, INK); disc(c, bx, y - 3, 2, 2, s.heat >= 1 ? '#6ad06a' : s.heat > 0 && s.lit ? '#ffb040' : '#e0483a');
    r(x - 4, y - 2, 8, 14, INK); r(x - 3, y - 1, 6, 13, '#a8acbc'); r(x - 3, y - 1, 2, 13, '#d8dce8'); r(x - 5, y - 3, 10, 4, INK); r(x - 4, y - 2, 8, 2, '#d8dce8');
    if (s.lit) this.flame(c, x, y - 3, .35 + s.f * .95, this.lean * 9, 0, s.choke); else if (!s.over && s.match) for (const [o, k] of [[1, INK], [0, '#ffe04a']]) poly(c, [[x, y - 7 + o], [x - 5 - o, y - 13 - o], [x + 5 + o, y - 13 - o]], k);
    if (this.rm && W.on) for (let i = 0; i < 3; i++) { const d = 40 + i * 8, X = x + Math.cos(W.a) * d, Y = y + Math.sin(W.a) * d, q = Math.cos(W.a) > 0 ? 1 : -1; poly(c, [[X - q * 4, Y], [X + q * 2, Y - 5], [X + q * 2, Y + 5]], W.w > .1 ? '#ffffff' : '#a8b0d0'); }
    for (const p of this.dust) { const k = p.l > .9 ? 7 : 4, v = Math.hypot(p.vx, p.vy); line(c, [[p.x, p.y], [p.x - p.vx / v * k, p.y - p.vy / v * k]], p.l > .9 ? '#e8ecff' : '#9aa4cc'); }
    // a cobweb that shows the air moving
    for (const q of [22, G.AW - 24]) { const w = this.rm ? 0 : W.on ? -Math.cos(W.a) * (W.w * 11 + 3) + Math.sin(T * 11) * W.w * 2 : Math.sin(T * 1.7 + q); line(c, [[q, this.top], [q + w * .3, this.top + 6], [q + w, this.top + 13]], '#b8bcd0'); r(q + w - 1, this.top + 13, 2, 2, '#d8dcec'); }
    if (s.lit && !s.over) put(c, MITT, s.m[0] - 8, s.m[1] - 10, s.m[0] < x);
    if (s.match) { const m = s.match, k = 1 - m.t / 5; line(c, [[m.x, m.y], [m.x + 2, m.y + 12]], '#e8c890'); line(c, [[m.x + 1, m.y], [m.x + 3, m.y + 12]], '#b08850'); this.flame(c, m.x, m.y + 1, .35 + k * .4, 0, 3); }
    if (!s.lit && !s.match && !s.over) { const [a, b, w] = this.H, q = this.rm ? 0 : Math.round(Math.sin(T * 4) * 1.5); for (const [o, k] of [[1, INK], [0, '#ffe04a']]) poly(c, [[a + w / 2 - 6, b - 7 + o + q], [a + w / 2 - 11 - o, b - 13 - o + q], [a + w / 2 - 1 + o, b - 13 - o + q]], k); }
  }
  flame(c, x, y, k, lean, i = 0, blue) {      // a teardrop: dark edge, orange, yellow, and a bit of blue at the bottom. Leaning goes up with the height
    const h = Math.max(3, Math.round(k * 13 + (this.rm ? 0 : Math.sin(this.t * 13 + i * 1.7) * 1.1))), w = Math.max(1.5, k * 4.6); for (const [e, b, K] of [[1, 1, '#a83820'], [0, 1, blue ? '#e08a4a' : '#ff9a30'], [-1.3, .72, '#ffe070'], [-1.6, .3, '#5ab0ff']]) { c.fillStyle = K; for (let j = 0; j < h * b; j++) { const u = j / h, q = (u < .3 ? .6 + u * 1.33 : 1 - (u - .3) / .75) * w + e; if (q <= 0) continue; const X = x + lean * u * u; c.fillRect(Math.round(X - q), Math.round(y - j), Math.max(1, Math.round(q * 2)), 1); } }
  }
  back(c) {
    const G = this.G, s = this.sim, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), L = s.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, x = s.fx, y = s.fy, fl = this.fl;
    r(0, 0, Wd, Hh, '#4a4e74'); for (let j = 0; j * 11 + t < fl; j++) for (let i = -1; i < Wd / 26 + 1; i++) { const X = i * 26 + (j % 2 ? 13 : 0), Y = t + j * 11; r(X, Y, 25, 10, (i * 7 + j * 3) % 5 ? '#565a84' : '#5e638f'); r(X, Y, 25, 1, '#6a70a0'); }
    r(0, fl, Wd, Hh, '#6a6478'); r(0, fl, Wd, 1, INK); for (let i = 0; i < 26; i++) r((i * 41) % Wd, fl + 7 + (i * 17) % (Hh - fl), 4, 1, '#58526a');
    // the furnace, with its door off
    const a = 8, w = G.AW - 16, T = Math.min(t + 26, y - 59); r(x - 16, t, 32, T - t + 2, INK); r(x - 15, t, 30, T - t + 2, '#a8acc0'); r(x - 15, t, 5, T - t, '#c8ccdc'); for (let q = t + 6; q < T; q += 9) r(x - 15, q, 30, 1, '#8488a0'); r(a - 1, T, w + 2, fl - T + 5, INK); r(a, T + 1, w, fl - T + 3, '#7a94a8'); r(a, T + 1, w, 3, '#a8c0d0'); r(a, T + 1, 3, fl - T + 3, '#94aec0'); r(a + 6, T + 8, w - 12, fl - T - 11, INK); r(a + 7, T + 9, w - 14, fl - T - 13, '#2a2438');
    for (let j = 0; j < 3; j++) { const Y = y - 23 - j * 11; r(x - 48, Y, 96, 5, '#1a1628'); r(x - 47, Y + 1, 94, 3, '#4a4460'); for (let i = 0; i < 9; i++) r(x - 45 + i * 11, Y, 3, 1, '#7a7490'); }
    r(x - 48, y + 12, 96, 3, '#4a4460'); for (const [q, z] of [[a + 3, T + 5], [a + w - 5, T + 5], [a + 3, fl - 1], [a + w - 5, fl - 1]]) r(q, z, 2, 2, '#4a5a70');
    if (L) for (let i = 0; i < L * 5; i++) r(a + 4 + (i * 53) % (w - 12), T + 3 + (i * 31) % 4, 4, 2, '#b07a50'); if (L > 1) { r(a + 12, fl - 1, 20, 4, '#b07a50'); r(a + 70, fl, 14, 3, '#b07a50'); }
    // the box of matches on a crate. Nothing's written on it but a flame
    const [bx, by, bw, bh] = this.H; r(bx - 4, by + 21, bw + 8, 24, INK); r(bx - 3, by + 22, bw + 6, 22, '#8a5a34'); for (const q of [0, 8, 16]) r(bx - 3, by + 22 + q, bw + 6, 2, '#b07a48'); for (const q of [6, 14]) r(bx - 3, by + 22 + q - 1, bw + 6, 1, '#5e3c22'); box(c, bx, by, bw, bh - 6, '#d8503e'); r(bx + 1, by + 1, bw - 2, 2, '#f07a5e'); r(bx + 1, by + bh - 11, bw - 2, 4, '#5a3a34'); disc(c, bx + bw / 2 + 4, by + 9, 6, 6, '#ffe9b0'); for (let j = 0; j < 7; j++) { const q = [2, 2, 3, 2, 2, 1, 0][j]; r(bx + bw / 2 + 4 - q, by + 12 - j, q * 2 + 1, 1, '#ff9a30'); }
    for (let i = 0; i < 4; i++) { r(bx + 4 + i * 3, by - 4, 1, 5, '#e8c890'); r(bx + 4 + i * 3, by - 5, 1, 2, '#e0483a'); }
  }
  show() {
    const s = this.sim, [a, b, w] = this.H; if (s.over || this.hold) return null; if (!s.lit) return { step: 'match', path: [[a + w / 2, b + 10], [s.fx + (this.F.left ? -10 : 10), s.fy + 36], [s.fx, s.fy + 12]], sp: 70 };
    const W = s.wind, A = W.on ? W.a : s.side ? -.3 : -PI + .3, X = s.m[0], Y = s.m[1] + 12; return { step: 'guard', wait: 2, path: [[X, Y], [s.fx + Math.cos(A) * 21, s.fy + Math.sin(A) * 21 + 12]], sp: 60 };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
