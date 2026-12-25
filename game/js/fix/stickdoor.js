// Sticky Door. Swing it shut to see where it rubs, shave that spot, and stop before there's a gap. (The game without pictures is stickdoor_sim.js)
import { Job, art, put, BEST, STRIP, clamp, INK, Snd, buzz, text, box } from './repair.js';
import { disc, poly, line, glow } from './pix.js';
import { Sim, N } from './stickdoor_sim.js';
export { Sim } from './stickdoor_sim.js';
export const SOUNDS = ['doorcreak', 'creak', 'creak2', 'door_close_B', 'plane_1', 'plane_2', 'wood', 'press', 'latch', 'drawer_1', 'drawer_2', 'drawer_3', 'sand_1', 'sand_2', 'sand_3', 'sand_4'];
export const load = async () => { Snd.load(SOUNDS); };
export const info = {
  id: 'stickdoor', title: 'Sticky Door', kind: 'day', go: 'Get the plane', done: 'It shuts', ghost: true, best: BEST,
  blurb: 'It takes a shoulder to open it and two people to shut it.',
  steps: ['Push the door shut. The red marks are where it rubs.', 'Shave those spots, top to bottom. Too much and the light gets in.'],
  pause: "The door isn't going anywhere. That's the problem.",
};
const SWING = 30, AWAY = 11, RED = ['', '#ff9a8a', '#f0584a', '#b81e28'];

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); const G = this.G; this.top = G.top + 17 + STRIP; this.y0 = this.top + 16; this.y1 = G.bottom - 24; this.curls = []; this.py = this.y0 + 22; this.pq = AWAY; this.d = F.left ? -1 : 1; }
  X(q) { return this.F.left ? this.G.AW - q : q; }      // q: from the hinge side
  edge(o = this.sim.open) { return 96 - o * SWING; }      // where the door's edge is
  ys(i) { return this.y0 + i * (this.y1 - this.y0) / N; }
  spot(y) { return clamp((y - this.y0) / (this.y1 - this.y0) * N, 0, N); }
  begin() { Snd.play('creak', { vol: .5 }); this.tell('start'); }
  down(x, y) {
    const s = this.sim; if (s.over || y < this.top) return; const q = this.X(x), e = this.edge(); if (s.open > .95 && Math.abs(q - e - AWAY - 5) < 19 && Math.abs(y - this.py) < 19) { this.hold = { plane: true, x0: q, y0: y, py: this.py }; buzz(6); Snd.play('press', { vol: .4 }); return; } if (q <= e - 6) { this.hold = { door: true, x: q, o: s.open }; s.held = true; buzz(6); Snd.play('press', { vol: .3 }); }
  }
  move(x, y) {
    const h = this.hold, s = this.sim; if (!h || s.over) return; if (h.door) { const o = h.o - (this.X(x) - h.x) / SWING, was = s.open; s.swing(o); if (Math.abs(s.open - was) > .004) Snd.grain('doorcreak', .3, { vol: .35, len: .2, gap: .18 }); this.drain(); return; }
    // the plane goes where the thumb goes. Near the edge it sits down on the wood, and then the way down cuts
    if (!h.on && Math.hypot(this.X(x) - h.x0, y - h.y0) < 4) return; h.on = true; y = clamp(h.py + y - h.y0, this.y0 - 8, this.y1 + 4); this.pq = clamp(AWAY + this.X(x) - h.x0, 0, 40); this.py = y; const flat = this.pq < 7; if (flat && !h.flat) { h.y = y; s.passes++; Snd.play('press', { vol: .5 }); buzz(8); } h.flat = flat; if (!flat) return; this.pq = 0; if (y > h.y) { s.plane(this.spot(h.y), this.spot(y)); const n = this.t; if (n > (this.pl || 0) && s.ev.length) { this.pl = n + .16; this.turn = !this.turn; Snd.play(this.turn ? 'plane_1' : 'plane_2', { vol: .6 }); Snd.play('sand', { vol: .35 }); buzz(7); } h.up = false; } else if (y < h.y - .2 && !h.up) { h.up = true; } h.y = y; this.drain();
  }
  up() { const h = this.hold; this.hold = null; this.sim.held = false; this.pq = AWAY; if (h && h.door && this.sim.open > 0 && !this.sim.over) Snd.play('creak2', { vol: .25 }); }
  hear([k, a]) {
    const s = this.sim, r = this.r; if (k === 'cut') { const x = this.edge(), y = this.ys(a + .5); this.curls.push({ q: x + 4, y, vq: r.span(12, 34), vy: r.span(-50, -10), t: 0, k: r.int(0, 1) }); this.fresh = this.fresh || []; }
    else if (k === 'rub') { Snd.play('drawer', { vol: .7 }); buzz([20, 20, 30]); this.shake = .14; this.pop(a > 2.5 ? 'Stuck tight.' : a > 1.5 ? 'Still sticks.' : 'Almost.', this.X(52), this.y0 + 36, '#ffb0a0'); if (s.tries === 1 || s.tries === 4) this.tell('stuck'); }
    else if (k === 'chew') { this.pop("That's chewing up the frame.", this.X(60), this.y0 + 36, '#ffb0a0', 1.5); Snd.play('wood', { vol: .5 }); this.bits.burst(7, this.X(98), (this.y0 + this.y1) / 2, () => ({ vx: r.span(-40, 40), vy: r.span(-60, 0), g: 220, w: 2, h: 2, c: '#f4ead0', life: .7 })); }
    else if (k === 'shut') { this.hold = null; s.held = false; this.outro = 2.6; Snd.play('door_close_B'); Snd.play('latch', { vol: .7, delay: .05 }); buzz(40); const g = s.b.some((_, i) => s.light(i)); this.pop('Click.', this.X(52), this.y0 + 36, '#b8f0a8', 1.6); if (!g) {} this.tell(g ? 'gap' : 'good', { now: true, stay: 2.6 }); }
    else if (k === 'quit') { this.hold = null; this.outro = 2.4; this.tell('bad', { now: true, stay: 2.4 }); }
  }
  step(dt) { const s = this.sim; this.tick(dt); s.step(dt); this.drain(); for (const q of this.curls) { q.t += dt; q.vy += 260 * dt; q.q += q.vq * dt; q.y = Math.min(this.y1 + 3 + q.k * 4, q.y + q.vy * dt); if (q.y >= this.y1 + 3) q.vq *= Math.pow(.01, dt); } if (this.curls.length > 46) this.curls.shift(); }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, [jx] = this.jolt(), r = (q, y, w, h, k) => { c.fillStyle = k; const a = Math.round(q), e = Math.round(q + w); if (e <= a) return; c.fillRect(this.F.left ? Math.round(this.G.AW) - e : a, Math.round(y), e - a, Math.round(y + h) - Math.round(y)); }; this.keep.draw(c, G.AW + '|' + G.AH, G.AW + 1, G.AH + 1, d => this.back(d)); const E = this.edge() + jx * this.d * .5, y0 = this.y0, y1 = this.y1, o = s.open;
    // the door. It gets narrower as it swings toward you
    r(-2, y0 - 1, E + 2, y1 - y0 + 2, INK); r(-2, y0, E + 1, y1 - y0, '#d8864a'); for (let i = 0; i < 7; i++) r(2 + i * (E - 8) / 7, y0 + (i * 23) % 17, 1, y1 - y0 - 30 + (i * 11) % 13, '#c0703a'); const w = E - 26; for (const [a, b] of [[.07, .42], [.52, .92]]) { const ya = y0 + (y1 - y0) * a, yb = y0 + (y1 - y0) * b; r(12, ya, w, yb - ya, INK); r(13, ya + 1, w - 2, yb - ya - 2, '#c0703a'); r(15, ya + 3, w - 6, yb - ya - 6, '#e09a5c'); r(15, ya + 3, w - 6, 1, '#f8c088'); }
    const ky = (y0 + y1) / 2 + 2; disc(c, this.X(E - 15), ky + 1, 6, 6, INK); disc(c, this.X(E - 15), ky + 1, 5, 5, '#e8b83a'); disc(c, this.X(E - 15) - 1.5, ky - .5, 2, 2, '#fff0a0');
    // its edge, one spot at a time: fresh wood where it's been shaved, red where it rubbed
    for (let i = 0; i < N; i++) { const a = this.ys(i), h = this.ys(i + 1) - a, n = s.cut[i], show = s.level === 0 ? clamp(Math.max(0, s.b[i]) * 1.4, 0, 5) : 0, q = E - 1 - Math.min(5, n) + show; r(E - 8, a, 9 + show - Math.min(5, n), h, INK); r(E - 7, a, 7 + show - Math.min(5, n), h, n ? '#ffe0a8' : '#eaa868'); if (n) for (let j = 2; j < h; j += 4) r(E - 6, a + j, 4, 1, '#f0c480'); if (s.mark[i]) { const m = s.mark[i]; r(E - 6, a, 6 + show, h, RED[m]); if (m > 1) for (let j = 1; j < h; j += m > 2 ? 2 : 4) r(E - 6, a + j, 6 + show, 1, m > 2 ? '#7a1018' : '#c83a34'); } if (o < .4 && s.light(i)) { r(E + 1 - Math.min(5, n), a, 4 + Math.min(5, n), h, '#fff6b0'); if (s.over) { glow(c, this.X(E), a + h / 2, 16, 9, '255,240,150', .5); r(E - 26, a + 2, 24, h - 4, 'rgba(255,240,150,.35)'); } } }
    // the frame it has to fit in
    const J = 97; r(J, y0 - 6, 5, y1 - y0 + 8, INK); r(J + 1, y0 - 5, 12, y1 - y0 + 7, '#f4ead0'); r(J + 1, y0 - 5, 2, y1 - y0 + 7, '#ffffff'); r(J + 12, y0 - 6, 1, y1 - y0 + 8, INK); r(J + 1, ky - 6, 3, 14, INK); r(J + 2, ky - 5, 2, 12, '#c8a03a');
    for (let i = 0; i < Math.min(8, s.chew()); i++) { const y = y0 + 14 + (i * 47) % (y1 - y0 - 30); r(J, y, 3 + i % 2, 7, INK); r(J + 1, y + 1, 1 + i % 2, 5, '#b08a5a'); }
    for (const q of this.curls) { const x = Math.round(this.X(q.q)), y = Math.round(q.y); c.fillStyle = INK; c.fillRect(x - 3, y - 2, 6, 5); c.fillStyle = q.k ? '#ffe0a8' : '#f8cc88'; c.fillRect(x - 2, y - 1, 4, 3); c.fillStyle = INK; c.fillRect(x - 1, y, 2, 1); }
    if (o > .95 && !s.over) this.tool(c, this.py, E + this.pq, r); if (!this.hold && !s.over && o > .95 && !s.tries && !this.rm) { const k = Math.round(Math.sin(this.t * 4) * 2); for (const [z, col] of [[1, INK], [0, '#ffe04a']]) poly(c, [[this.X(E - 34 + k - z), ky - 6 - z], [this.X(E - 26 + k + z * 1.6), ky + 1], [this.X(E - 34 + k - z), ky + 8 + z]], col); }
    const red = s.mark.some(Boolean), h = this.hold, hint = s.over ? '' : !s.tries ? 'Push the door shut to see where it rubs.' : h && h.plane && h.up && s.passes < 4 ? 'It only cuts on the way down.' : red ? s.passes < 2 ? 'Set the plane on the edge above the red. Push down.' : '' : 'Try the door again.'; this.front(c, 'Sticky Door', s.over && !s.stops() ? 3 : s.passes ? 2 : s.tries ? 1 : 0, hint);
  }
  tool(c, y, E, r) { r(E - 3, y - 13, 12, 24, INK); r(E - 2, y - 12, 10, 22, '#a85a34'); r(E - 2, y - 12, 2, 22, '#d88a5a'); r(E - 4, y - 2, 6, 3, INK); r(E - 3, y - 1, 5, 1, '#e8ecf4'); r(E + 8, y - 9, 9, 7, INK); r(E + 9, y - 8, 7, 5, '#e0483a'); r(E + 9, y - 8, 7, 1, '#ff8a76'); r(E + 8, y + 2, 7, 6, INK); r(E + 9, y + 3, 5, 4, '#e0483a'); if (!this.hold && this.sim.tries) for (let i = 0; i < 4; i++) r(E + 1 + i, y + 14 + i, 7 - 2 * i, 1, '#ffe04a'); }
  back(c) {
    const G = this.G, W = Math.ceil(G.AW) + 1, H = Math.ceil(G.AH) + 1, L = this.sim.level, r = (q, y, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(this.F.left ? G.AW - q - w : q), Math.round(y), Math.round(w), Math.round(h)); }, y0 = this.y0, y1 = this.y1; r(-2, 0, W + 4, H, '#8ab4d8'); for (let y = this.top; y < H; y += 9) r(-2, y, W + 4, 1, '#a4c8e6');
    // the hall on the other side of it
    r(-2, y0 - 6, 112, y1 - y0 + 9, INK); r(-2, y0 - 5, 99, y1 - y0 + 7, '#f4ead0'); r(-2, y0, 97, y1 - y0 + 2, '#fbe49a'); r(-2, y1 - 40, 97, 42, '#e0b060'); r(-2, y1 - 41, 97, 1, '#b88438'); glow(c, this.X(78), y0 + 30, 26, 24, '255,250,210', .9); r(75, y0, 5, 12, INK); r(71, y0 + 11, 13, 7, INK); r(72, y0 + 12, 11, 5, '#fff6c0');
    r(-2, y1 + 2, W + 4, H, INK); r(-2, y1 + 3, W + 4, H, '#b07a48'); for (let y = y1 + 3; y < H; y += 7) { r(-2, y, W + 4, 1, '#d09a60'); r(20 + (y * 7) % 60, y, 1, 7, '#8a5a30'); } if (L) for (let i = 0; i < L * 3; i++) { const a = 113 + i * 5 % 11, b = y0 + 20 + i * 31 % 120; line(c, [[this.X(a), b], [this.X(a + 3), b + 5], [this.X(a + 1), b + 10]], '#6a94b8'); }
    r(114, (y0 + y1) / 2 - 16, 9, 14, INK); r(115, (y0 + y1) / 2 - 15, 7, 12, '#fffaf0'); r(117, (y0 + y1) / 2 - 11, 3, 5, '#8a8c9c');
  }
  show() {
    const s = this.sim; if (s.over || this.hold || s.open < .95) return null; const i = s.mark.findIndex(Boolean); if (i < 0) { const y = (this.y0 + this.y1) / 2 + 2; return { step: s.tries ? 'again' : 'push', path: [[this.X(this.edge() - 16), y], [this.X(this.edge() + 16), y]] }; } let j = i; while (j + 1 < N && s.mark[j + 1]) j++; const x = this.X(this.edge() + AWAY + 5), e = this.X(this.edge() + 5), a = this.ys(i) - 3; return { step: 'shave', path: [[x, this.py], [x, a], [e, a], [e, this.ys(j + 1) + 3]] };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
