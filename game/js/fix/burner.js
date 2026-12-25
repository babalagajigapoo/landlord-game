// Dead Burner. Hold a knob and see what glows, follow the wires, plug them in where they belong, and find the one part that's burned out. (The game without pictures is burner_sim.js)
import { Job, art, put, BEST, STRIP, clamp, ease, INK, Snd, buzz, text, box, spr } from './repair.js';
import { lerp, sheet } from './frame.js';
import { disc, rim, glow } from './pix.js';
import { Sim } from './burner_sim.js';
export { Sim } from './burner_sim.js';
export const SOUNDS = ['clunk', 'click', 'click2', 'click3', 'switch', 'burner_light', 'wiring_buzz', 'latch', 'tap', 'clang', 'boil_loop', 'lamp_slide', 'setdown', 'keyin', 'cupboard_shut_1', 'cupboard_shut_2', 'tap_metal_1', 'tap_metal_2', 'tap_metal_3', 'ting_metal_1', 'ting_metal_2', 'ting_metal_3'];
export const load = async () => { Snd.load(SOUNDS); await sheet('cabs', 'assets/fix/cabs'); };
export const info = {
  id: 'burner', title: 'Dead Burner', kind: 'day', go: 'Take the front off', done: 'The front is back on', ghost: true, best: BEST,
  blurb: "Four burners. Four wires. Somebody's been in here before you.",
  steps: ['Hold a knob and see which burner glows. Try it as often as you like.', 'Plug the wires in where they belong. Only change what burned out.'],
  pause: "It's all switched off. It'll still be a mess when you get back.",
};
const COL = [['#4a78d0', '#8fb4f0'], ['#d8a02a', '#ffd86a'], ['#4a9a58', '#8fd08a'], ['#b8509a', '#f09ad0']], DIRT = [['#8a7a5c', '#b8a884'], ['#8a7a5c', '#b8a884'], ['#8a7a5c', '#b8a884'], ['#8a7a5c', '#b8a884']];
const PLUG = art(['.######.', '#yyyyyy#', '#ywwyyo#', '#yyyyyo#', '#yyyooo#', '.######.', '..#gg#..', '..#gg#..'], { '#': INK, y: '#ece6d6', w: '#ffffff', o: '#bdb49e', g: '#c8ccd8' });
const SCREW = art(['.###.', '#dww#', '#www#', '#wwd#', '.###.'], { '#': '#5a5666', w: '#c8ccd8', d: '#8a8c9c' });

export class View extends Job {
  constructor(sim, F) {
    super(sim, F, 3); const r = this.r; this.heat = [0, 0, 0, 0]; this.knob = [0, 0, 0, 0]; this.need = [r.span(-1, 1), r.span(-1, 1)]; this.big = r() < .5 ? [1, 0, 0, 1] : [0, 1, 1, 0]; this.crumb = Array.from({ length: 34 }, () => [r(), r(), r.int(0, 3)]);
    const bends = sim.level ? [.82, .56, .28] : [.72, .3], lanes = bends.map(() => r.mix([0, 1, 2, 3])); this.way = [0, 1, 2, 3].map(i => bends.map((y, k) => [(lanes[k][i] + .5) / 4 + r.span(-.06, .06), y + r.span(-.06, .06)])); this.tape = [0, 1, 2, 3].map(() => [r.span(.3, .4), r.span(.55, .68)]); this.burnAt = r.span(.42, .58);
    this.plugs = [0, 1, 2, 3].map(() => null); this.drop = {}; this.layout(); this.wires();
  }
  layout() {
    const G = this.G, top = G.top + 17 + STRIP, H = G.bottom - top, x = Math.max(0, H - 189), a = Math.min(8, x * .22); this.cx = Math.round(G.AW / 2); this.top = top; this.R = [13 + Math.floor(a / 3), 16 + Math.floor(a / 3)];
    this.by = [top + 18 + a * .4, top + 52 + a * 1.4].map(Math.round); this.bx = [this.cx - 41, this.cx + 41]; this.tt = Math.round(this.by[1] + 20 + a * .4); this.trayY = G.bottom - 31 - Math.round(Math.min(7, x * .15)); this.ky = this.trayY - 25 - Math.round(a * .5); this.tb = this.ky - 14; this.wires && this.path && this.wires();
  }
  burner(b) { return [this.bx[b % 2], this.by[b >> 1]]; }
  sock(b) { return [this.cx + (b % 2 ? 15 : -15), this.by[b >> 1]]; }      // where a plug sits: beside its burner, toward the middle
  knobAt(i) { return [this.cx + [-45, -15, 15, 45][i], this.ky]; }
  plugAt(w) { const h = this.hold; if (h && h.w === w) return [h.px, h.py]; const [x, y] = this.sock(this.sim.at[w]), p = this.plugs[w]; return p ? [lerp(p.x, x, ease.out(p.t)), lerp(p.y, y, ease.out(p.t))] : [x, y]; }
  // the way each wire goes: from the back of its knob, through the tangle, to its plug
  wires() { this.path = [0, 1, 2, 3].map(i => this.route(i)); }
  route(i) {
    const [kx, ky] = this.knobAt(i), [px, py] = this.plugAt(i), W = this.way[i], X = u => 10 + u * (this.G.AW - 20), h = this.tb - this.tt, side = px < this.cx ? -1 : 1, P = [[kx, ky - 12], [kx, this.tb - 2], ...W.map(([u, v]) => [X(u), this.tt + h * v]), [this.cx + side * 5 + (i - 1.5) * 1.5, this.tt - 5], [lerp(this.cx, px, .72), py + 11], [px, py + 5]];
    if (this.sim.at[i] > 1 && !(this.hold && this.hold.w === i)) P.splice(P.length - 3, 1, [px - side * 5, this.tt - 2]); const out = [], q = k => P[clamp(k, 0, P.length - 1)]; for (let k = 0; k + 1 < P.length; k++) { const [a, b, c, d] = [q(k - 1), q(k), q(k + 1), q(k + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]))); for (let j = 0; j < n; j++) { const t = j / n, f = m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t); out.push([Math.round(f(0)), Math.round(f(1))]); } } out.push([Math.round(px), Math.round(py + 5)]); return out;
  }
  parts3() { const y = this.trayY, h = this.G.bottom - y - 3, x = this.cx - 65; return { wire: [x + 4, y + 2, 32, h - 2], coil: [x + 38, y + 2, 32, h - 2], close: [x + 73, y + 2, 53, h - 2] }; }
  begin() { Snd.play('cupboard_shut'); Snd.play('clang', { vol: .4, delay: .12 }); this.tell('start'); }
  // ---------------------------------------------------------------- the thumb
  down(x, y) {
    const s = this.sim; if (s.over) return; const T = this.parts3(), inn = ([a, b, w, h], m = 1) => x >= a - m && x < a + w + m && y >= b - m && y < b + h + 4;
    if (inn(T.close) && s.tests) { this.hold = { close: true }; Snd.play('tap', { vol: .7 }); return; }
    for (const k of ['wire', 'coil']) if (inn(T[k])) { this.hold = { part: k, x0: x, y0: y, px: T[k][0] + 16, py: T[k][1] + 11, x, y }; Snd.play('ting_metal', { vol: .5 }); buzz(5); return; }
    let best = 13, w = -1; for (let i = 0; i < 4; i++) { const [a, b] = this.plugAt(i), d = Math.hypot(x - a, y - b); if (d < best) { best = d; w = i; } }
    if (w >= 0) { const [a, b] = this.plugAt(w); this.hold = { w, x0: x, y0: y, ox: a, oy: b, px: a, py: b, x, y, up: 0 }; Snd.play('click2'); buzz(8); return; }
    for (let i = 0; i < 4; i++) { const [a, b] = this.knobAt(i); if (Math.abs(x - a) < 15 && y > b - 14 && y < b + 19) { this.hold = { k: i, t: 0 }; s.turn(i); this.drain(); return; } }
  }
  move(x, y) { const h = this.hold; if (!h) return; h.x = x; h.y = y; if (h.w != null || h.part) { if (Math.hypot(x - h.x0, y - h.y0) > 3) h.moved = true; } }
  up(x, y, lost) {
    const h = this.hold, s = this.sim; this.hold = null; if (!h) return;
    if (h.k != null) { if (h.t < 1) this.wait = { k: h.k, t: 1 - h.t }; else s.off(); this.drain(); return; }      // a quick tap still gives you a second to look
    if (h.close) { if (!lost && y > this.trayY - 4 && x > 66) { s.close(); this.drain(); } return; }
    if (h.w != null) { const b = lost ? -1 : this.near(h); this.plugs[h.w] = { x: h.px, y: h.py, t: 0 }; if (b >= 0 && b !== s.at[h.w]) { const o = s.at.indexOf(b), [ox, oy] = this.sock(b); s.plug(h.w, b); this.plugs[o] = { x: ox, y: oy, t: 0 }; } else if (h.moved) Snd.play('click3', { vol: .6 }); this.drain(); return; }
    if (h.part && h.moved && !lost) { const g = this.over(h); if (g != null) { s.change(h.part, g); this.drain(); } else Snd.play('setdown', { vol: .3 }); }
  }
  near(h) { let best = 17, b = -1; for (let i = 0; i < 4; i++) { const [x, y] = this.sock(i), [u, v] = this.burner(i), d = Math.min(Math.hypot(h.px - x, h.py - y), Math.hypot(h.px - u, h.py - v)); if (d < best) { best = d; b = i; } } return b; }
  // which thing a new part is over: a burner for a burner, a plug for a wire
  over(h) { let best = 17, g = null; for (let i = 0; i < 4; i++) { const [x, y] = h.part === 'coil' ? this.burner(i) : this.plugAt(i), d = Math.hypot(h.px - x, h.py - y); if (d < best) { best = d; g = i; } } return g; }
  hear([k, a, b, o]) {
    const s = this.sim; if (k === 'on') { if (this.wait && this.wait.k !== a) this.wait = null; Snd.play('switch'); buzz(10); this.glowT = 0; if (b != null) Snd.play('burner_light', { vol: .5, delay: .12 }); if (b == null) this.none = 0; }
    else if (k === 'off') Snd.play('switch', { vol: .7 });
    else if (k === 'plug') { Snd.play('tap_metal', { vol: .7 }); Snd.play('click', { delay: .08 }); buzz(16); }
    else if (k === 'new') { const [x, y] = a === 'coil' ? this.burner(b) : this.sock(s.at[b]); Snd.play('clunk'); Snd.play('latch', { delay: .1 }); buzz(18); this.pop(o ? 'That one was fine.' : 'New one in.', x, y - 6, o ? '#ffb0a0' : '#b8f0a8', 1.5); this.bits.burst(7, x, y, () => ({ vx: this.r.span(-40, 40), vy: this.r.span(-55, -10), w: 2, h: 1, c: o ? '#c8ccd8' : '#3a3040', life: .6, g: 160 })); this.idle = 0; }
    else if (k === 'close') { this.end = 0; this.shown = 0; this.outro = 4.6; }
  }
  step(dt) {
    const s = this.sim; this.tick(dt); s.step(dt); const h = this.hold; if (h && h.k != null) h.t += dt; if (this.wait) { this.wait.t -= dt; if (this.wait.t <= 0) { if (s.on === this.wait.k) s.off(); this.wait = null; } } this.drain();
    if (h && (h.w != null || h.part)) { h.up = Math.min(1, (h.up || 0) + dt * 7); const L = h.part ? 13 : 9; if (h.part) { h.px = lerp(h.px, h.x, h.up); h.py = lerp(h.py, h.y - L, h.up); } else { h.px = h.ox + h.x - h.x0; h.py = h.oy + h.y - h.y0 - L * h.up * (h.moved ? 1 : .3); } }
    for (const p of this.plugs) if (p) p.t = Math.min(1, p.t + dt * 6); this.wires();
    const w = s.over ? null : s.on, lit = w != null ? s.lit(w) : null; for (let i = 0; i < 4; i++) { this.knob[i] += ((w === i || (this.end != null && i < this.shown) ? 1 : 0) - this.knob[i]) * Math.min(1, dt * 16); const on = lit === i || (this.end != null && [0, 1, 2, 3].some(k => k < this.shown && s.lit(k) === i)); this.heat[i] = clamp(this.heat[i] + (on ? dt * 3.4 : -dt * 2.6), 0, 1); }
    if (w != null) { this.glowT += dt; if (lit == null) { this.none += dt; if (!s.wire[w] && !s.hidden && (this.puffT = (this.puffT || 0) - dt) <= 0) { this.puffT = .16; const [x, y] = this.burn(w); this.bits.add({ x, y: y - 2, vx: this.r.span(-4, 4), vy: -16, g: -6, w: 2, h: 2, c: '#c8c0cc', life: .8, al: .8 }); } if (this.none > .5 && !this.toldNone) { this.toldNone = 1; this.tell('nothing'); } } }
    if (!s.over && !this.rm) for (let i = 0; i < 4; i++) if (!s.wire[i] && !s.hidden && this.r() < dt * 2.2) { const [x, y] = this.burn(i); this.bits.add({ x, y: y - 3, vx: this.r.span(-2, 2), vy: -9, g: -3, w: 1, h: 2, c: '#a8a0b0', life: 1.1, al: .7, sway: 4 }); }
    Snd.loop('wiring_buzz', w != null && lit != null ? .05 : 0);
    if (this.end != null) { this.end += dt; const at = .75 + this.shown * .55; if (this.end > at && this.shown < 4) { const i = this.shown++, b = s.lit(i), ok = b === i; Snd.play('switch'); if (b != null) Snd.play('burner_light', { vol: .5 }); Snd.play(ok ? 'click' : 'tap_metal', { delay: .12 }); buzz(ok ? 8 : [20, 30, 20]); if (i === 3) { const g = [0, 1, 2, 3].every(k => s.lit(k) === k); this.tell(g ? 'good' : [0, 1, 2, 3].some(k => s.lit(k) == null) ? 'dead' : 'crossed', { now: true, stay: 2.4 }); if (g) this.pop('ALL FOUR!', this.cx, this.tt + 16, '#b8f0a8', 1.6); } } Snd.loop('boil_loop', this.shown > 3 ? .12 : 0); }
  }
  burn(w) { const P = this.path[w]; return P[Math.floor(P.length * this.burnAt)]; }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx, jy] = this.jolt(); c.save(); c.translate(jx, jy);
    this.keep.draw(c, G.AW + '|' + G.AH + '|' + G.top, G.AW + 1, G.AH + 1, d => this.back(d));
    for (let b = 0; b < 4; b++) this.coil(c, b); const pal = s.level ? DIRT : COL; if (this.end == null || this.end < .5) { const top = this.hold && this.hold.w != null ? this.hold.w : -1; for (let w = 0; w < 4; w++) if (w !== top || s.level === 2) this.wire(c, w, pal[w]); if (s.level === 2) this.plate(c); for (let w = 0; w < 4; w++) if (w !== top) this.plug(c, w); if (top >= 0) { c.save(); if (s.level === 2) { c.beginPath(); c.rect(0, 0, G.AW, this.tt + 2); c.clip(); } this.wire(c, top, pal[top]); c.restore(); this.plug(c, top); } }
    if (this.end != null) this.front2(c, ease.out(clamp(this.end / .5, 0, 1))); for (let i = 0; i < 4; i++) this.knobs(c, i); this.tray(c); this.drag(c); c.restore();
    const tests = s.tests, wrong = [0, 1, 2, 3].filter(b => !s.works(b)).length; let hint = !tests ? 'Hold a knob. Watch which burner glows.' : s.on != null && s.lit(s.on) == null && this.none > .45 ? 'Nothing. The wire or the burner is burned out.' : !s.moves && tests > 1 ? 'Drag a plug to the burner it belongs to.' : tests > 5 && wrong && !s.waste && this.idle > 7 ? 'Swap its plug with a good one. Then you know which half is bad.' : tests > 5 && this.idle > 6 ? 'Happy with it? Close it up.' : '';
    this.front(c, 'Dead Burner', s.over ? 3 : s.moves ? 2 : tests ? 1 : 0, hint);
  }
  back(c) {
    const G = this.G, W = Math.ceil(G.AW) + 1, H = Math.ceil(G.AH) + 1, s = this.sim, L = s.level, T = this.top, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }; r(0, 0, W, H, '#d8d3c4');
    r(0, T, W, this.tt - T - 4, '#ece8dc'); r(0, T, W, 2, '#ffffff'); r(0, this.tt - 7, W, 3, '#c4bdaa'); r(0, this.tt - 4, W, 1, INK); if (L) for (const [a, b, k] of this.crumb.slice(0, L * 11)) r(a * W, T + 3 + b * (this.tt - T - 14), 1 + k % 2, 1, ['#b89a5a', '#8a6a3a', '#c8b48a', '#7a6a5a'][k]);
    if (L === 2) for (const [a, b] of this.crumb.slice(0, 5)) { c.globalAlpha = .35; disc(c, a * W, T + 8 + b * 50, 6, 4, '#c0a468'); c.globalAlpha = 1; }
    r(0, this.tt - 3, W, this.tb - this.tt + 3, '#2a2430'); r(0, this.tt - 3, W, 4, '#1c1822'); for (let y = this.tt + 6; y < this.tb - 3; y += 9) r(0, y, W, 1, '#332c3a'); r(0, this.tt - 3, 3, this.tb - this.tt + 3, '#8a8794'); r(W - 4, this.tt - 3, 4, this.tb - this.tt + 3, '#8a8794'); r(3, this.tt - 3, 1, this.tb - this.tt + 3, INK); r(W - 5, this.tt - 3, 1, this.tb - this.tt + 3, INK);
    for (const [a, b, k] of this.crumb.slice(12, 18 + L * 6)) r(6 + a * (W - 14), this.tb - 5 + b * 4, 1 + k % 2, 1, ['#b89a5a', '#8fb050', '#c8b48a', '#a04a3a'][k]);
    r(0, this.tb, W, 1, INK); r(0, this.tb + 1, W, this.trayY - this.tb - 2, '#ded9cb'); r(0, this.tb + 1, W, 2, '#ffffff'); r(0, this.trayY - 4, W, 3, '#b8b09c');
    r(0, this.trayY - 1, W, 1, INK); r(0, this.trayY, W, H, '#7a5232'); r(0, this.trayY, W, 1, '#a8764a'); for (let y = this.trayY + 7; y < H; y += 8) r(0, y, W, 1, '#6a4528');
    for (let b = 0; b < 4; b++) { const [x, y] = this.burner(b), R = this.R[this.big[b]]; c.globalAlpha = .22; disc(c, x + 1, y + 2, R + 3, R + 3, INK); c.globalAlpha = 1; disc(c, x, y, R + 2.5, R + 2.5, INK); disc(c, x, y, R + 1.5, R + 1.5, '#c8ccd8'); rim(c, x, y, R + 1.5, R + 1.5, 1.5, 1.5, '#f4f6fa'); disc(c, x, y, R - .5, R - .5, '#5a5666'); const [u] = this.sock(b), g = b % 2 ? -1 : 1; r(Math.min(x + g * R, u) - 1, y - 2, Math.abs(u - x - g * R) + 2, 5, INK); r(Math.min(x + g * R, u), y - 1, Math.abs(u - x - g * R), 3, '#a5a2ae'); }
  }
  coil(c, b) {
    const s = this.sim, [x, y] = this.burner(b), R = this.R[this.big[b]], h = this.heat[b], bad = !s.coil[b] && !s.hidden, k = h < .05 ? ['#3a3440', '#4e4756'] : h < .5 ? ['#7a2c2a', '#a03a2c'] : h < .9 ? ['#d8482a', '#ff7a3a'] : ['#f0602c', '#ffb454']; if (h > .05) glow(c, x, y, R + 11, R + 11, '255,120,50', .3 * h);
    for (let q = R - 2.5, n = 0; q > 2; q -= 4, n++) { disc(c, x, y, q, q, k[0]); rim(c, x, y, q, q, 1, 1, k[1]); disc(c, x, y, q - 2, q - 2, h > .5 ? '#5a2a30' : '#26202c'); } disc(c, x, y, 2, 2, k[1]);
    if (bad) { c.fillStyle = '#17121c'; for (let q = 2; q < R - 1; q++) { const w = 3 + (q * 7) % 3; c.fillRect(Math.round(x + q * .55 + (q % 3) - 1), y - q, w, 1); } c.fillStyle = '#e8e2ea'; for (const q of [4, 7, 11]) if (q < R - 2) { c.fillRect(Math.round(x + q * .55) - 2, y - q, 2, 1); c.fillRect(Math.round(x + q * .55) + 5, y - q - 1, 2, 1); } c.fillStyle = '#e08a3a'; c.fillRect(Math.round(x + 5), y - 8, 1, 2); }
    if (s.on === b && !s.over || (this.hold && this.hold.w === b)) this.want(c, x, y, R);      // the burner this knob ought to run
    if (this.end != null) { const i = b; if (i < this.shown) { const ok = s.lit(i) === i, X = x + R - 4, Y = y - R - 2; c.fillStyle = INK; c.fillRect(X - 1, Y - 1, 11, 11); c.fillStyle = ok ? '#4fb35a' : '#d8433c'; c.fillRect(X, Y, 9, 9); c.fillStyle = '#fff'; for (const [p, q] of ok ? [[1, 4], [2, 5], [3, 6], [4, 5], [5, 4], [6, 3], [7, 2]] : [[2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [6, 2], [5, 3], [3, 5], [2, 6]]) c.fillRect(X + p, Y + q, 1, 2); } if (h > .9 && !this.rm && (this.t * 7 + b) % 1 < .1) this.bits.add({ x: x + this.r.span(-6, 6), y: y - 4, vy: -14, g: -4, w: 2, h: 2, c: '#ffffff', al: .5, life: .9, sway: 5 }); }
  }
  want(c, x, y, R) { const n = 14, o = this.rm ? 0 : Math.floor(this.t * 6); for (let i = 0; i < n; i++) if ((i + o) % 2) { const a = i / n * Math.PI * 2; c.fillStyle = INK; c.fillRect(Math.round(x + Math.cos(a) * (R + 3)) - 1, Math.round(y + Math.sin(a) * (R + 3)) - 1, 4, 4); c.fillStyle = '#ffe04a'; c.fillRect(Math.round(x + Math.cos(a) * (R + 3)), Math.round(y + Math.sin(a) * (R + 3)), 2, 2); } }
  wire(c, w, [a, b]) {
    const P = this.path[w], s = this.sim, hot = s.on === w; c.fillStyle = INK; for (const [x, y] of P) c.fillRect(x - 2, y - 2, 5, 5); c.fillStyle = a; for (const [x, y] of P) c.fillRect(x - 1, y - 1, 3, 3); c.fillStyle = b; P.forEach(([x, y], i) => { if (i % 5 < 3) c.fillRect(x - 1, y - 1, 1, 1); });
    if (s.level) for (const u of this.tape[w]) { const i = Math.floor(P.length * u); for (let k = -5; k <= 5; k++) { const q = P[clamp(i + k, 0, P.length - 1)]; c.fillStyle = INK; c.fillRect(q[0] - 3, q[1] - 3, 7, 7); } for (let k = -4; k <= 4; k++) { const q = P[clamp(i + k, 0, P.length - 1)]; c.fillStyle = k % 3 ? '#4e4658' : '#6e6478'; c.fillRect(q[0] - 2, q[1] - 2, 5, 5); } }      // whoever was in here before had a lot of tape
    if (!s.wire[w] && !s.hidden) {      // burned right through: a gap, black ends, bare copper, and a bit of smoke
      const i = Math.floor(P.length * this.burnAt), at = k => P[clamp(i + k, 0, P.length - 1)]; for (let k = -9; k <= 9; k++) { const [x, y] = at(k); c.fillStyle = Math.abs(k) < 5 ? '#2a2430' : '#0c0a10'; c.fillRect(x - 3, y - 3, 6, 6); } for (const g of [-1, 1]) for (let k = 3; k < 7; k++) { const [x, y] = at(g * k); c.fillStyle = k % 2 ? '#ffb464' : '#d87a34'; c.fillRect(x - 1 + (k % 3) - 1, y - 1, 2, 1); c.fillRect(x + (k % 2), y + 1, 1, 1); }
      const [x, y] = P[i]; if (hot && !this.rm && this.t * 12 % 2 < 1) { c.fillStyle = '#ffd84a'; c.fillRect(x - 1, y - 1, 3, 3); c.fillStyle = '#fff'; c.fillRect(x - 3, y, 7, 1); }
    }
  }
  plate(c) { const y = this.tt + 3, h = this.tb - this.tt - 9, x = 9, w = this.G.AW - 18; c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x + 1, y + 2, w, h); box(c, x, y, w, h, '#8a8c9c'); c.fillStyle = '#a5a8b8'; c.fillRect(x + 1, y + 1, w - 2, 2); c.fillStyle = '#6e6f80'; c.fillRect(x + 1, y + h - 3, w - 2, 2); for (const [a, b] of [[3, 3], [w - 8, 3], [3, h - 8], [w - 8, h - 8]]) put(c, SCREW, x + a, y + b); const m = "Rusted on. It stays."; text(c, m, x + w / 2, y + h / 2 + 2.5, { px: 7.111, align: 'center', color: '#3a3646' }); }
  plug(c, w) { const [x, y] = this.plugAt(w), h = this.hold && this.hold.w === w, X = Math.round(x) - 4, Y = Math.round(y) - 4; if (h) { const b = this.near(this.hold); if (b >= 0) { const [u, v] = this.sock(b); c.fillStyle = '#ffe04a'; for (const [a, d] of [[-6, -6], [5, -6], [-6, 5], [5, 5]]) c.fillRect(u + a, v + d, 2, 2); } } put(c, PLUG, X, Y); c.fillStyle = (this.sim.level ? DIRT : COL)[w][0]; c.fillRect(X + 2, Y + 3, 3, 1); }
  knobs(c, i) {
    const [x, y] = this.knobAt(i), a = this.knob[i] * 1.6 - Math.PI / 2, on = this.knob[i] > .5; c.globalAlpha = .25; disc(c, x + 1, y + 2, 10, 10, INK); c.globalAlpha = 1; disc(c, x, y, 10, 10, INK); disc(c, x, y, 9, 9, on ? '#f07a4a' : '#d8433c'); rim(c, x, y, 9, 9, 1.4, 1.4, '#ffa08a'); disc(c, x, y, 5.5, 5.5, '#b82f34'); for (let k = 0; k < 9; k++) { c.fillStyle = '#fff'; c.fillRect(Math.round(x + Math.cos(a) * k) - 1, Math.round(y + Math.sin(a) * k) - 1, 2, 2); }
    // which burner it's for, drawn the way it is on a real stove: four dots, one filled in
    const X = x - 6, Y = y + 11, sw = this.trayY - Y > 15; for (let b = 0; b < 4; b++) { const u = X + (b % 2) * 7, v = Y + (b >> 1) * (sw ? 6 : 5); c.fillStyle = INK; c.fillRect(u, v, 5, 4); c.fillStyle = b === i ? '#e0382c' : '#ece8dc'; c.fillRect(u + 1, v + 1, 3, 2); if (b === i) c.fillRect(u, v, 5, 4); }
  }
  tray(c) {
    const T = this.parts3(), s = this.sim, h = this.hold; for (const k of ['wire', 'coil']) { const [x, y, w, H] = T[k]; box(c, x, y, w, H, '#f3e8d0'); if (!(h && h.part === k && h.moved)) this.part(c, k, x + w / 2, y + 9); text(c, k === 'wire' ? 'New wire' : 'New coil', x + w / 2, y + H - 2.6, { px: 7.111, align: 'center' }); }
    const [x, y, w, H] = T.close; this.button(c, 'Close it up', x, y, w, H, { off: !s.tests || s.over, beat: s.tests > 3 && !this.sim.over && this.idle > 6 });
  }
  part(c, k, x, y) { x = Math.round(x); y = Math.round(y); if (k === 'coil') { disc(c, x, y, 8, 7, INK); for (const [q, z] of [[7, '#a5a2ae'], [5, INK], [4, '#a5a2ae'], [2, INK]]) disc(c, x, y, q, q * .85, z); } else { disc(c, x, y, 9, 7, INK); disc(c, x, y, 8, 6, '#e0382c'); disc(c, x, y, 6, 4, INK); disc(c, x, y, 5, 3, '#f3e8d0'); c.fillStyle = '#ff8a7a'; c.fillRect(x - 5, y - 5, 5, 1); c.fillStyle = INK; c.fillRect(x + 6, y + 3, 6, 3); c.fillStyle = '#ece6d6'; c.fillRect(x + 8, y + 4, 3, 1); } }
  drag(c) { const h = this.hold; if (!h || !h.part || !h.moved) return; const g = this.over(h); if (g != null) { const [x, y] = h.part === 'coil' ? this.burner(g) : this.plugAt(g); this.want(c, x, y, h.part === 'coil' ? this.R[this.big[g]] : 7); } this.part(c, h.part, h.px, h.py); }
  // the front goes back on
  front2(c, k) { const w = this.G.AW, h = this.tb - this.tt + 2, y = this.tt - 3; c.save(); c.beginPath(); c.rect(0, y, w, h + 1); c.clip(); const Y = Math.round(y + (1 - k) * h); box(c, -1, Y, w + 2, h + 2, '#ece8dc'); c.fillStyle = '#fff'; c.fillRect(0, Y + 1, w, 2); c.fillStyle = '#26202c'; const m = Math.round(h * .3); box(c, 24, Y + m, w - 48, Math.round(h * .45), '#2a2636'); c.fillStyle = '#4a4660'; c.fillRect(28, Y + m + 3, w - 60, 2); c.restore(); if (k >= 1 && !this.snd) { this.snd = 1; Snd.play('cupboard_shut'); Snd.play('clunk', { vol: .6 }); buzz(24); } }
  // ---------------------------------------------------------------- what the ghost hand does next
  show() {
    const s = this.sim; if (s.over || this.hold || this.wait || s.on != null) return null; const w0 = s.tested.findIndex(n => !n); if (s.tests < 2 && w0 >= 0) { const [x, y] = this.knobAt(w0); return { step: 'knob', tap: true, path: [[x, y]] }; }
    // it only ever shows how a plug is moved with one that's already been seen to be wrong
    const w = [0, 1, 2, 3].find(i => s.tested[i] && s.lit(i) != null && s.at[i] !== i); if (w != null) { const [x, y] = this.sock(s.at[w]), [u, v] = this.sock(w); return { step: 'plug', id: 'plug' + w, exact: true, path: [[x, y], [u, v]] }; }
    if (w0 >= 0) { const [x, y] = this.knobAt(w0); return { step: 'knob', id: 'k' + w0, tap: true, path: [[x, y]] }; }
    if ([0, 1, 2, 3].every(b => s.works(b) && s.at[b] === b)) { const T = this.parts3().close; return { step: 'close', tap: true, path: [[T[0] + T[2] / 2, T[1] + T[3] / 2]] }; }
    const dw = s.wire.indexOf(false); if (s.first && dw >= 0 && s.tested[dw]) { const T = this.parts3().wire, [x, y] = this.plugAt(dw); return { step: 'part', exact: true, path: [[T[0] + 16, T[1] + 10], [x, y]] }; }
    return null;
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
