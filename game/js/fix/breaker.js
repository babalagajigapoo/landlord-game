// Fix It Up: Breaker Box. Throw a switch, watch the house, listen for who's shouting, write the label. (The game without pictures is breaker_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, wrap, box, bubble, hud, spr, part, aside } from './frame.js';
import { poly, disc, line, glow } from './pix.js';
import { Sim, ROOMS } from './breaker_sim.js';
export { Sim, load, ROOMS } from './breaker_sim.js';

export const info = {
  id: 'breaker', title: 'Breaker Box', kind: 'middle', go: 'Open the box', done: 'The box is labeled',
  blurb: 'Whoever lived here before never labeled a single switch.',
  steps: ['Throw a switch and see what goes dark.', 'Listen for the shouting. Write the label.', 'Turn it all back on and shut the box.'],
  ghost: true,
  withKit: ['with a borrowed flashlight', 'with your own kit', 'with the good kit'],
  next: ['The class and your own kit would get you a B.', 'The good kit and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: "Whatever's off stays off until you're back. They'll live.",
};
const ON = [26, 4], OFF = [13, 17], ROW = 31, INK2 = ['#2c50b8', '#241c30', '#241c30'];
const WIN = { kitchen: [16, 13, 'win_kitchen'], bathroom: [9, 9, 'win_bathroom'], bedroom: [14, 13, 'win_bedroom'], living: [22, 15, 'win_living'], hall: [8, 20, 'win_hall'], laundry: [12, 7, 'win_laundry'], porch: [10, 12, 'porch_lamp'] };

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.bits = new Bits(F.rm); this.t = 0; this.shake = 0; this.dip = 0; this.idle = 0; this.hold = null; this.sel = null; this.done = null; this.outro = 4; this.light = [65, 170]; this.lt = [65, 170]; this.pops = []; this.write = {};
    this.lv = sim.sw.map((s, i) => ({ p: 0, to: 0, v: 0, side: i % 2, jolt: 0 }));      // the levers: 0 on, 1 off
    // where the windows are. The upstairs rooms swap around, and in a harder round one room can face the back
    const r = this.r, up = [22, 58, 94], down = [25, 91]; this.win = {};
    for (const k in sim.place) { const q = sim.place[k], w = sim.level ? [14, 13] : WIN[k]; this.win[k] = [Math.round((q < 3 ? up[q] : down[q - 3]) - w[0] / 2), q > 2 ? 57 - w[1] : k === 'hall' ? 17 : k === 'bathroom' && !sim.level ? 22 : 20, w[0], w[1]]; } if (sim.rooms.includes('porch')) this.win.porch = [66, 43, 10, 12];
    this.stars = Array.from({ length: 26 }, () => [r() * 130, r() * 70, r() < .3]); this.layout();
  }
  layout() {
    const G = this.G, s = this.sim, rows = this.rows = Math.ceil(s.sw.length / 2), tr = this.trows = Math.ceil(s.tags.length / 3), room = G.bottom - G.top - 17; this.boxH = 15 + rows * ROW + 12; const base = this.boxH + 66 + tr * 14 + 2, free = Math.max(0, room - base); this.th = 14 + Math.min(4, free / 8); this.trayH = Math.round(tr * this.th + 2);
    this.trayY = G.bottom - this.trayH; const gap = Math.min(8, Math.max(0, free - 20) * .3); this.boxY = Math.round(this.trayY - 1 - gap - this.boxH); this.x0 = Math.round((G.AW - 118) / 2); this.hy = this.boxY - 72; this.sky = G.top + 17; this.above = this.hy + 14 - this.sky >= 34;      // room in the sky for the shouting?
  }
  cell(i) { return [this.x0 + (i % 2 ? 64 : 14), this.boxY + 15 + Math.floor(i / 2) * ROW]; }
  tagBox(i) { const w = 42, n = this.sim.tags.length, row = Math.floor(i / 3), inRow = Math.min(3, n - row * 3), x = this.G.AW / 2 - (inRow * w) / 2 + (i % 3) * w; return [x + 1, this.trayY + 1 + row * this.th, w - 2, this.th - 2]; }
  hitCell(x, y) { for (let i = 0; i < this.sim.sw.length; i++) { const [a, b] = this.cell(i); if (x >= a - 5 && x < a + 45 && y >= b && y < b + ROW) return [i, y > b + 20]; } return null; }
  begin() { Snd.play('door', { vol: .7 }); Snd.play('latch', { vol: .7 }); this.open = 0; }
  pop(t, x, y, c = '#ffe9a0', d = 1.1) { this.pops.push({ t: 0, d, s: t, x, y, c }); }
  // ---------------------------------------------------------------- the thumb
  down(x, y) {
    this.idle = 0; this.lt = [x, y - 8]; const s = this.sim; if (s.over) return; if (s.ready() && y > this.boxY - 3 && y < this.boxY + 17 && Math.abs(x - this.G.AW / 2) < 48) { s.shut(); this.drain(); return; }
    for (let i = 0; i < s.tags.length; i++) { const [a, b, w, h] = this.tagBox(i); if (x >= a - 1 && x < a + w + 1 && y >= b - 1 && y < b + h + 1) { this.hold = { tag: s.tags[i], x, y, x0: x, y0: y, was: this.sel === s.tags[i] }; this.sel = s.tags[i]; Snd.play('tap', { vol: .7 }); buzz(5); return; } }
    const c = this.hitCell(x, y); if (!c) { this.sel = null; return; } const [i, low] = c, q = s.sw[i];
    if (this.sel) { this.put(i, this.sel); return; }
    if (low) { if (q.label) { this.hold = { tag: q.label, from: i, x, y, x0: x, y0: y }; Snd.play('tap', { vol: .6 }); } else if (!s.replay(i)) { this.lv[i].jolt = .3; Snd.play('tap', { vol: .3 }); } this.drain(); return; }
    this.hold = { sw: i, x0: x, p0: this.lv[i].to, f: 0, t: 0, moved: 0 }; Snd.play('click', { vol: .35 }); buzz(4);
  }
  move(x, y) {
    this.lt = [x, y - 8]; const h = this.hold; if (!h) return; if (h.tag) { h.x = x; h.y = y; if (Math.hypot(x - h.x0, y - h.y0) > 4) { h.moved = true; const c = this.hitCell(x, y); h.over = c ? c[0] : null; } return; }
    const i = h.sw, L = this.lv[i], a = ON[L.side], b = OFF[L.side], dir = Math.sign(b - a) * (h.p0 ? -1 : 1); h.moved = Math.max(h.moved, Math.abs(x - h.x0)); if (h.gone) return; { const was = h.f || 0; h.f = clamp((x - h.x0) * dir / Math.abs(b - a), 0, 1.2); if (Math.abs(h.f - was) > .01) Snd.grain('lamp_slide', .4, { vol: .7, len: .12, gap: .07 }); }
    if (h.f > this.sim.hand.snap) { h.gone = true; this.throw(i); }
  }
  up() {
    const h = this.hold; this.hold = null; if (!h) return;
    if (h.tag) { if (h.moved) { const c = this.hitCell(h.x, h.y); this.sel = null; if (c) this.put(c[0], h.tag, h.from); else if (h.from != null) { this.sim.sw[h.from].label = null; Snd.play('paper_rip', { vol: .5 }); } } else if (h.was) this.sel = null; else if (h.from != null) { this.sim.replay(h.from); this.drain(); } return; }
    if (!h.gone && h.moved < 3) this.lv[h.sw].tap = .09;      // a tap pushes it over too, just as heavily
  }
  put(i, tag, from) { this.sel = null; if (from === i) return; if (from != null) this.sim.sw[from].label = null; this.sim.label(i, tag); this.drain(); }
  throw(i) { const L = this.lv[i]; L.to = L.to ? 0 : 1; L.v = 0; this.sim.flip(i); this.drain(); }
  drain() { const E = this.sim.ev; this.sim.ev = []; for (const e of E) this.hear(e); }
  hear([k, i, tag]) {
    const r = this.r; if (k === 'cut' || k === 'back') {
      const [x, y] = this.cell(i), off = k === 'cut', q = this.sim.sw[i]; Snd.play('switch'); Snd.play('clunk_deep', { vol: off ? .8 : .5 }); buzz(off ? [14, 20, 26] : 16); this.shake = off ? .24 : .12; if (q.kind !== 'nothing') this.dip = .3;
      const lx = x + (off ? OFF : ON)[i % 2] + 5; this.bits.burst(off ? 9 : 5, lx, y + 9, () => ({ vx: r.span(-46, 46), vy: r.span(-50, 0), w: 1, h: 1, c: r.pick(['#ffe9a0', '#ffffff', '#ffb84a']), life: .4, g: 160 }));
    } else if (k === 'label') { this.write[i] = 0; Snd.play('pen', { vol: .8 }); buzz(8); }
    else if (k === 'shout') { if (i === -1) return; Snd.play('tap_wall', { vol: .25 }); buzz(6); }
    else if (k === 'replay') Snd.play('paper', { vol: .5 });
    else if (k === 'shut') { this.done = 0; this.ticks = 0; this.lv.forEach(L => { if (L.to) { L.to = 0; Snd.play('switch'); } }); this.at1 = .4 + this.sim.sw.length * .24 + .55; this.outro = this.at1 + 1.5; }
  }
  step(dt) {
    const s = this.sim, r = this.r; this.t += dt; this.idle += dt; s.step(dt); this.drain(); if (this.open != null && this.open < 1) this.open = Math.min(1, this.open + dt / .45); if (this.shake > 0) this.shake -= dt; if (this.dip > 0) this.dip -= dt; for (const i in this.write) this.write[i] += dt;
    this.lv.forEach((L, i) => {
      if (L.jolt > 0) L.jolt -= dt; if (L.tap != null) { L.tap -= dt; if (L.tap <= 0) { L.tap = null; this.throw(i); } } const h = this.hold && this.hold.sw === i && !this.hold.gone ? this.hold : null, push = h ? h.f / s.hand.snap : L.tap != null ? 1 - L.tap / .09 : 0, want = L.to + (L.to ? -1 : 1) * Math.min(1, push) * .34 * s.hand.stiff;
      if (push) { L.p += (want - L.p) * Math.min(1, dt * 26); L.v = 0; } else if (this.rm) L.p = L.to; else { L.v += ((L.to - L.p) * 1500 - L.v * 46) * dt; L.p += L.v * dt; if (Math.abs(L.v) > 40) L.v *= .8; }
    });
    const k = Math.min(1, dt * 9); this.light[0] += (this.lt[0] - this.light[0]) * k; this.light[1] += (this.lt[1] - this.light[1]) * k; Snd.loop('hum', !s.over && (s.powered('kitchen') > 0) && s.rooms.includes('kitchen') ? .10 : 0);
    if (this.done != null) { this.done += dt; const n = s.sw.length; while (this.ticks < n && this.done > .4 + this.ticks * .24) { const q = s.sw[this.ticks], ok = q.label === q.kind; Snd.play(ok ? 'click' : 'tap'); buzz(ok ? 8 : [20, 30, 20]); if (ok) { const [x, y] = this.cell(this.ticks); this.bits.burst(5, x + 20, y + 25, () => ({ vx: r.span(-24, 24), vy: r.span(-34, -6), c: '#8fe08a', life: .5, g: 60 })); } this.ticks++; if (this.ticks === n && s.sw.every(z => z.label === z.kind)) this.pop('EVERY ONE RIGHT!', 65, this.boxY - 4, '#b8f0a8', 1.4); } if (this.done > this.at1 + .34 && !this.shutS) { this.shutS = 1; Snd.play('door'); Snd.play('latch', { delay: .1 }); buzz(30); this.shake = .2; } }
    for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
  }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim; c.fillStyle = '#141838'; c.fillRect(0, 0, G.AW, G.AH); this.house(c); c.save(); if (this.shake > 0 && !this.rm) c.translate(Math.sin(this.t * 95) * this.shake * 6, Math.cos(this.t * 80) * this.shake * 3); this.panel(c); c.restore();
    this.tray(c); this.shouting(c); this.bits.draw(c); this.hints(c); if (this.hold && this.hold.tag && this.hold.moved) this.tag(c, this.hold.tag, this.hold.x - 20, this.hold.y - 16, 40, 13, true);
    for (const p of this.pops) { const k = p.t / p.d, z = this.rm ? 1 : k < .2 ? ease.back(k / .2) : 1; c.save(); c.translate(p.x, p.y - (this.rm ? 0 : ease.out(k) * 7)); c.scale(z, z); c.globalAlpha = clamp((1 - k) * 4, 0, 1); text(c, p.s, 0, 0, { px: 10.667, align: 'center', color: p.c, edge: INK }); c.restore(); }
    hud(c, this.F, 'Breaker Box', s.over ? 3 : s.ready() ? 2 : s.sw.some(q => q.label) ? 1 : 0, 3);
  }
  house(c) {
    const G = this.G, s = this.sim, X = this.x0, Y = this.hy, top = this.sky; c.save(); c.beginPath(); c.rect(0, top, G.AW, G.AH); c.clip(); const bands = ['#171c44', '#1c2350', '#232c5e', '#2b366c']; bands.forEach((b, i) => { c.fillStyle = b; c.fillRect(0, top + i * (this.boxY - top) / 4, G.AW, (this.boxY - top) / 4 + 1); });
    for (const [x, y, big] of this.stars) { const a = this.rm ? .7 : .45 + .4 * Math.sin(this.t * 1.7 + x * 3); c.globalAlpha = clamp(a, .1, 1); c.fillStyle = '#e8ecff'; c.fillRect(Math.round(x), Math.round(top + y), 1, 1); if (big) c.fillRect(Math.round(x), Math.round(top + y) + 1, 1, 1); } c.globalAlpha = 1; if (this.above) { c.fillStyle = '#f4f0d8'; c.fillRect(108, top + 8, 10, 10); c.fillRect(107, top + 10, 12, 6); c.fillRect(110, top + 7, 6, 12); c.fillStyle = '#d8d2b4'; c.fillRect(111, top + 11, 2, 2); c.fillRect(114, top + 14, 2, 1); }
    c.fillStyle = '#1c4030'; c.fillRect(0, Y + 68, G.AW, this.boxY - Y); if (!spr(c, 'box', 'night_house', X, Y)) { box(c, X + 6, Y + 14, 106, 54, '#3a4678'); box(c, X, Y + 2, 118, 13, '#2b2f55'); } c.fillStyle = '#12162f'; c.fillRect(0, this.boxY, G.AW, G.AH);
    box(c, X + 53, Y + 43, 12, 17, '#5a4058'); c.fillStyle = '#7a5870'; c.fillRect(X + 55, Y + 45, 8, 5); c.fillStyle = '#ffd86a'; c.fillRect(X + 62, Y + 52, 1, 1);
    const dip = this.dip > 0 && !this.rm ? (Math.sin(this.t * 70) > 0 ? .55 : .15) : 0;
    for (const k in this.win) {
      const [wx, wy, w, h] = this.win[k], n = WIN[k][2], x = X + wx, y = Y + wy, p = s.powered(k), alike = s.level && k !== 'porch';
      if (p > 0) { const a = 1 - dip; glow(c, x + w / 2, y + h / 2, w * .5 + 9, h * .5 + 8, '255,214,120', .15 * p * a); if (wy > 40) { const f = Y + 67, g = this.boxY; for (const m of [6, 2]) poly(c, [[x + 2 - m / 2, f], [x + w - 2 + m / 2, f], [x + w + m, g], [x - m, g]], `rgba(255,214,120,${.07 * p})`); } }
      if (alike) this.curtains(c, x, y, p, dip); else { if (!spr(c, 'box', n + '_off', x, y)) box(c, x, y, w, h, '#1a1f3e'); if (p > 0) { const cw = p === 1 ? w : Math.floor(w / 2); if (!part(c, 'box', n + '_on', 0, 0, cw, h, x, y)) box(c, x, y, cw, h, '#ffd86a'); if (dip) { c.fillStyle = `rgba(16,18,44,${dip})`; c.fillRect(x + 1, y + 1, w - 2, h - 2); } } }
      if (k === 'living' && !alike && p === 1 && !this.rm) { c.fillStyle = `rgba(150,200,255,${.12 + .12 * Math.sin(this.t * 13) * Math.sin(this.t * 7.3)})`; c.fillRect(x + 12, y + 2, 8, h - 4); }
      if (s.at === k && k !== 'porch' && h > 8) { const hx = Math.round(x + w / 2 + (this.rm || s.shout ? 0 : Math.sin(this.t * .9) * (w / 2 - 4))), hop = s.shout && s.shout.t > 0 && s.shout.t < 1.2 && !this.rm ? Math.abs(Math.sin(this.t * 12)) : 0, b = y + h - 1 - hop; if (p > 0) { c.fillStyle = 'rgba(52,36,56,.85)'; c.fillRect(hx - 2, b - 7, 4, 4); c.fillRect(hx - 3, b - 3, 6, 3 + hop); } else if (this.rm || (this.t % 2.6) > .16) { c.fillStyle = '#fff'; c.fillRect(hx - 2, b - 6, 1, 1.4); c.fillRect(hx + 1, b - 6, 1, 1.4); } }
    }
    c.restore();
  }
  // every window the same: curtains drawn, light behind them
  curtains(c, x, y, p, dip) {
    const lit = ['#ffd884', '#eebb62', '#fff0c0', '#a8683a'], dark = ['#262d57', '#1e244a', '#171c3c', '#3a3350']; c.fillStyle = INK; c.fillRect(x, y, 14, 13);
    for (let i = 0; i < 12; i++) { const q = p === 1 || (p > 0 && i < 6) ? lit : dark; c.fillStyle = i === 5 || i === 6 ? q[2] : i % 3 === (i < 6 ? 1 : 0) ? q[1] : q[0]; c.fillRect(x + 1 + i, y + 1, 1, 11); c.fillStyle = q[3]; c.fillRect(x + 1 + i, y + 1, 1, 1); }
    if (p > 0 && dip) { c.fillStyle = `rgba(16,18,44,${dip})`; c.fillRect(x + 1, y + 1, 12, 11); } c.fillStyle = '#6a6f9a'; c.fillRect(x - 1, y + 13, 16, 1);
  }
  // a way for a bubble's tail to reach a window without crossing another one: straight if that's clear, else up the gap beside it and in from the side
  route(k) {
    const X = this.x0, Y = this.hy, [wx, wy, w, h] = this.win[k], up = !this.above, tx = wx + w / 2, y0 = up ? 62 : 12, y1 = up ? wy + h + 1 : wy - 1, lo = Math.min(y0, y1), hi = Math.max(y0, y1), O = Object.keys(this.win).filter(q => q !== k).map(q => this.win[q]).filter(o => o[1] < hi && o[1] + o[3] > lo), free = x => O.every(o => x + 5 <= o[0] || x - 5 >= o[0] + o[2]);
    if (free(tx)) return { x: X + tx, tx: X + tx, ty: Y + y1 }; let best = 6; for (let x = 6; x <= 112; x++) if (free(x) && (!free(best) || Math.abs(x - tx) < Math.abs(best - tx))) best = x;
    const near = O.filter(o => Math.abs(o[0] + o[2] / 2 - tx) < 26), ky = up ? Math.min(...near.map(o => o[1])) - 1 : Math.max(...near.map(o => o[1] + o[3])) + 1; return { x: X + best, tx: X + clamp(best, wx + 2, wx + w - 2), ty: Y + y1, knee: [X + best, Y + ky] };
  }
  panel(c) {
    const s = this.sim, X = this.x0, Y = this.boxY, mid = this.rows * ROW, sh = Math.min(101, mid), G = this.G; c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(X + 2, Y + 3, 118, this.boxH);
    if (part(c, 'box', 'box_frame', 0, 0, 118, 15, X, Y)) { part(c, 'box', 'box_frame', 0, 15, 118, sh, X, Y + 15, 118, mid); part(c, 'box', 'box_frame', 0, 116, 118, 12, X, Y + 15 + mid); } else { box(c, X, Y, 118, this.boxH, '#a9b0ba'); box(c, X + 10, Y + 15, 97, mid, '#2a2832'); }
    s.sw.forEach((q, i) => this.lever(c, q, i)); if (s.sw.length % 2) { const [x, y] = this.cell(s.sw.length); box(c, x, y + 1, 40, 28, '#3d3a48'); c.fillStyle = '#55515f'; c.fillRect(x + 1, y + 2, 38, 1); for (const a of [4, 34]) { c.fillStyle = '#7a7686'; c.fillRect(x + a, y + 14, 2, 2); } }
    if (s.hand.light && !s.over) this.darkness(c, X, Y);
    if (this.done != null && this.done > this.at1) this.door(c, ease.in(clamp((this.done - this.at1) / .36, 0, 1))); else if (this.open != null && this.open < 1) this.door(c, 1 - ease.out(this.open)); else if (this.open == null) this.door(c, 1);
    if (this.shutS) { const [x] = [X + 59]; c.save(); c.translate(x, Y + this.boxH * .8); text(c, s.sw.every(z => z.label === z.kind) ? 'Shut, and it stays shut.' : 'Shut. Mostly labeled.', 0, 0, { px: 7.111, align: 'center', color: '#fff', edge: INK }); c.restore(); }
  }
  door(c, k) { if (k <= .02) return; const X = this.x0, Y = this.boxY, w = 118 * k, mid = this.boxH - 27; if (part(c, 'box', 'box_door', 0, 0, 118, 15, X, Y, w, 15)) { part(c, 'box', 'box_door', 0, 15, 118, 101, X, Y + 15, w, mid); part(c, 'box', 'box_door', 0, 116, 118, 12, X, Y + 15 + mid, w, 12); } else box(c, X, Y, w, this.boxH, '#c0bcae'); c.fillStyle = `rgba(20,14,34,${(1 - k) * .5})`; c.fillRect(X, Y, w, this.boxH); }
  lever(c, q, i) {
    const [x, y0] = this.cell(i), L = this.lv[i], R = L.side ? '_r' : '', y = y0 + 1, j = L.jolt > 0 && !this.rm ? Math.sin(L.jolt * 60) : 0, a = ON[L.side], b = OFF[L.side], lx = x + lerp(a, b, clamp(L.p, -.04, 1.06)), st = L.p < .12 ? 'on' : L.p > .85 ? 'off' : 'mid', held = this.hold && this.hold.sw === i && !this.hold.gone;
    if (spr(c, 'box', 'switch_on' + R, x, y)) { part(c, 'box', 'switch_off' + R, a, 1, 10, 17, x + a, y + 1); const g = L.side ? 28 : 5; part(c, 'box', 'switch_' + st + R, g, 5, 7, 6, x + g, y + 5); c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(lx + 1.5, y + 3, 10, 15); part(c, 'box', 'switch_on' + R, a, 2, 10, 15, lx, y + 2 + (held ? .4 : 0)); if (held) { c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(lx + 1, y + 3, 8, 13); } } else { box(c, x, y, 40, 20, '#4a4658'); box(c, lx, y + 2, 10, 15, '#cfccd8'); }
    if (this.dimOff(q, L)) { c.fillStyle = 'rgba(255,60,50,.22)'; const g = L.side ? 26 : 3; c.fillRect(x + g, y + 3, 11, 10); }
    // the label under it
    const ly = y0 + 20, tx = x + 3 + j, over = this.hold && this.hold.tag && this.hold.moved && this.hold.over === i, want = (this.sel && !(this.hold && this.hold.moved)) || over; if (!spr(c, 'box', 'label_blank', tx, ly)) box(c, tx, ly, 34, 11, '#f3e8d0'); if (want) { c.strokeStyle = over ? '#ffe04a' : `rgba(255,224,74,${.5 + .4 * Math.sin(this.t * 7)})`; c.lineWidth = 1.3; c.strokeRect(tx - .3, ly - .3, 34.6, 11.6); }
    if (this.hold && this.hold.from === i && this.hold.moved) return; const shown = this.done != null && i < this.ticks, ok = q.label === q.kind; if (q.label) { const w = this.write[i] == null || this.rm ? 1 : clamp(this.write[i] / .38, 0, 1); c.save(); c.beginPath(); c.rect(tx + 7, ly, 26 * w + (w === 1 ? 2 : 0), 11); c.clip(); text(c, ROOMS[shown && !ok ? q.kind : q.label], tx + 20.5, ly + 8.2, { px: 7.111, align: 'center', color: shown && !ok ? '#c4343c' : INK2[this.sim.kit] }); if (!this.sim.kit) { c.fillStyle = '#f4ead6'; for (const g of [12, 19, 27]) c.fillRect(tx + g, ly + 3, .5, 6); } c.restore(); if (w < 1) spr(c, 'box', 'pen_' + this.sim.kit, tx + 5 + 26 * w, ly - 16 + Math.sin(this.t * 50) * 1.2); }
    else if (q.heard && q.again < this.sim.hand.again) { c.fillStyle = '#8a7a92'; for (let d = 0; d < 3; d++) c.fillRect(tx + 16 + d * 4, ly + 5, 2, 2); }
    if (shown) { c.fillStyle = INK; const mx = x + 36, my = ly - 1; c.fillRect(mx - 2, my, 11, 11); c.fillStyle = ok ? '#4fb35a' : '#d8433c'; c.fillRect(mx - 1, my + 1, 9, 9); for (const g of [0, 1]) if (ok) line(c, [[mx, my + 5 + g], [mx + 2, my + 7 + g], [mx + 6, my + 3 + g]], '#fff'); else { line(c, [[mx + g, my + 3], [mx + 5 + g, my + 8]], '#fff'); line(c, [[mx + 5 + g, my + 3], [mx + g, my + 8]], '#fff'); } }
  }
  dimOff(q, L) { return !q.on && this.sim.ready() && !this.sim.over && (this.t * 2) % 1 < .5; }
  // a borrowed flashlight only shows you a bit of the box at a time
  darkness(c, X, Y) {
    const s = this.sim, w = 97, h = this.rows * ROW, D = this.dk || (this.dk = document.createElement('canvas')); if (D.width !== w || D.height !== h) { D.width = w; D.height = h; } const d = D.getContext('2d'), wob = this.rm || s.kit ? 0 : Math.sin(this.t * 2.1) * 1.6, lx = this.light[0] - X - 10 + wob, ly = this.light[1] - Y - 15, R = s.hand.light; d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, w, h); d.fillStyle = `rgba(12,8,26,${s.kit ? .5 : .8})`; d.fillRect(0, 0, w, h); d.globalCompositeOperation = 'destination-out';
    for (const [m, a] of [[1.25, .35], [1, .5], [.72, 1]]) disc(d, lx, ly, R * m, R * m, `rgba(0,0,0,${a})`); d.globalCompositeOperation = 'source-over'; disc(d, lx, ly, R, R, 'rgba(255,240,170,.06)'); c.imageSmoothingEnabled = false; c.drawImage(D, X + 10, Y + 15);
    const fx = this.F.left ? X + 113 : X + 5, fy = Y + this.boxH - 2, an = Math.atan2(this.light[1] - fy, this.light[0] - fx) + Math.PI / 2; c.save(); c.translate(fx, fy); c.rotate(clamp(an, -1.2, 1.2)); spr(c, 'box', 'flashlight_' + s.kit, -7, -20); c.restore();
  }
  tag(c, t, x, y, w, h, up) { if (up) { c.fillStyle = 'rgba(20,14,34,.35)'; c.fillRect(x + 2, y + 3, w, h); } box(c, x, y, w, h, up ? '#fffaf0' : '#f3e8d0'); c.fillStyle = '#f0dc9a'; c.fillRect(x + 1, y + 1, 4, h - 2); text(c, ROOMS[t], x + w / 2 + 2, y + h / 2 + 2.6, { px: 7.111, align: 'center', color: INK }); }
  tray(c) { const s = this.sim, G = this.G; c.fillStyle = '#6e4a2e'; c.fillRect(0, this.trayY - 1, G.AW, G.AH); c.fillStyle = '#8a6038'; c.fillRect(0, this.trayY - 1, G.AW, 1.4); s.tags.forEach((t, i) => { const [x, y, w, h] = this.tagBox(i), on = this.sel === t && !(this.hold && this.hold.moved); this.tag(c, t, x, y - (on ? 1.6 : 0), w, h, on); if (on) { c.strokeStyle = '#ffe04a'; c.lineWidth = 1.2; c.strokeRect(x + .4, y - 1.2, w - .8, h - .8); } }); }
  shouting(c) {
    const s = this.sim, h = s.shout; if (!h || !h.text || h.t < 0) return; const Y = this.hy, z = this.rm ? 1 : h.t < .22 ? ease.back(h.t / .22) : h.t > s.stay() - .12 ? clamp((s.stay() - h.t) / .12, .01, 1) : 1, q = this.win[h.at] ? this.route(h.at) : { x: this.x0 + 113, tx: this.x0 + 116, ty: Y + (this.above ? 30 : 50) };      // a room round the back: they shout around the side of the house
    const j = h.t < .5 && !h.soft && !this.rm ? Math.round(Math.sin(h.t * 70)) : 0, o = Object.assign({ px: 7.111, z, max: this.G.AW, fill: h.soft ? '#e4ecff' : '#fff' }, q); if (this.above) bubble(c, h.text, q.x + j, Y + 12, 116, Object.assign(o, { top: this.sky + 1 })); else if (s.ready()) aside(c, this, h, h.text, q.x + j, Y + 62, 122, Object.assign(o, { up: true }));      /* all labeled: not on top of 'Shut the box' */ else bubble(c, h.text, q.x + j, Y + 62, 122, Object.assign(o, { up: true }));
  }
  // ---------------------------------------------------------------- what the ghost hand does next
  show() {
    const s = this.sim, at = i => this.cell(i); if (s.over || this.hold || this.open != null && this.open < 1 || this.lv.some(L => L.tap != null)) return null; if (this.sel) return null;
    const lever = i => { const [x, y] = at(i), k = i % 2, L = this.lv[i], a = (L.to ? OFF : ON)[k] + 5, b = (L.to ? ON : OFF)[k] + 5, d = Math.sign(b - a) * 3; return { step: 'switch', i, path: [[x + a, y + 10], [x + b + d, y + 10]] }; };
    const off = s.sw.findIndex(q => !q.on); if (off >= 0) { const q = s.sw[off]; if (q.label) return lever(off); if (s.shout && s.shout.t < 1.2) return null; const [x, y] = at(off); return { step: 'name', i: off, path: [[this.G.AW / 2, this.trayY + this.trayH / 2], [x + 20, y + 26]] }; }
    const i = s.sw.findIndex(q => !q.label); if (i >= 0) return lever(i); return s.ready() ? { step: 'shut', tap: true, path: [[this.G.AW / 2, this.boxY + 8]] } : null;
  }
  trace(c, q) { if (q.step !== 'name') return; const [x, y] = this.F.ghost.point(this.rm ? 0 : this.F.ghost.k()), w = 32, h = 11, a = Math.round(x - w / 2), b = Math.round(y - h - 1); c.fillStyle = 'rgba(20,14,34,.35)'; c.fillRect(a + 2, b + 3, w, h); box(c, a, b, w, h, '#fffaf0'); c.fillStyle = '#f0dc9a'; c.fillRect(a + 1, b + 1, 4, h - 2); text(c, '?', a + w / 2 + 2, b + h / 2 + 2.6, { px: 7.111, align: 'center', color: INK }); }
  hints(c) {
    const s = this.sim, G = this.G; if (s.over) return; const y = this.boxY; if (s.ready()) { const p = this.rm ? 0 : Math.max(0, Math.sin(this.t * 5)) * 1.2, w = 92; box(c, G.AW / 2 - w / 2, y - 1 - p, w, 17, '#4fb35a'); c.fillStyle = '#8ad88a'; c.fillRect(G.AW / 2 - w / 2 + 1, y - p, w - 2, 2); text(c, 'Shut the box', G.AW / 2, y + 11.4 - p, { px: 10.667, align: 'center', color: '#fff', edge: '#1f5a2c' }); return; }
    if (s.shout && s.shout.t >= 0 && !this.above) return; const labeled = s.sw.filter(q => q.label).length, m = !s.cuts ? 'Push a switch over and listen.' : this.sel ? 'Now tap the switch it belongs to.' : labeled < 1 && !s.shout ? 'Drag a name under that switch.' : this.idle > 7 ? s.sw.some(q => !q.cuts) ? "Try one you haven't touched." : 'Every switch needs a name.' : ''; if (!m) return;
    const px = 7.111; c.font = px + 'px "KP", monospace'; const w = c.measureText(m).width + 8; c.fillStyle = 'rgba(34,40,90,.95)'; c.fillRect((G.AW - w) / 2, y + 2, w, 11); text(c, m, G.AW / 2, y + 10, { px, align: 'center', color: '#fff' });
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
