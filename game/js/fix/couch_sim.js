// Haul the Couch, the game itself with no pictures: the house, the thing, how it swings and bumps, the score.
import { clamp, lerp, dice, sheet, Snd } from './frame.js';
export const SFX = ['drag', 'drag2', 'bump', 'bump2', 'bump3', 'tipup', 'setdown', 'setdown2', 'stair', 'stair2', 'stair3', 'van', 'van2', 'clang', 'squeak', 'squeak2', 'screws_1', 'screws_2', 'screws_3', 'wall_hit_1', 'wall_hit_2', 'wall_hit_3'];
export const load = async () => { await Promise.all([sheet('haul', 'assets/fix/haul'), sheet('drive', 'assets/fix/drive')]); Snd.load(SFX); };
// how big it is flat, and how it handles: go = how fast, grip = how quickly it answers your thumb (the piano's on wheels, so it keeps rolling)
export const THINGS = { couch: { l: 46, w: 18, go: 1, grip: 9 }, piano: { l: 38, w: 16, go: 1, grip: 3 }, tub: { l: 38, w: 18, go: .78, grip: 11 }, fridge: { l: 30, w: 17, go: .85, grip: 8 } };
export const THIN = 11, FINDS = ['remote', 'sock', 'spoon', 'button', 'cards'];
// what each kit changes: how fast it goes, how hard it can touch a wall before it leaves a mark, how much standing it on its edge slows it
export const HAND = [{ v: 64, lim: 27, tip: .62 }, { v: 78, lim: 37, tip: .75 }, { v: 90, lim: 48, tip: .88 }];

// The houses. e is the extra height on a tall phone. Floors are [x, y, w, h, kind]; blocks are bits of wall standing in them, and shut are rooms with the door closed. The front door is always narrower than the thing
export const PLANS = [
  { id: 'corner', at: [38, 27, 0], door: 64, floors: e => [[7, 4, 64, 48, 'carpet'], [71, 16, 4, 30, 'wood'], [75, 4, 34, 60 + e, 'wood'], [40, 62 + e, 83, 52, 'wood']], blocks: () => [], shut: e => [[7, 56, 29, 58 + e, 'lino'], [113, 4, 10, 54 + e, 'wood']] },
  { id: 'zig', at: [50, 20, 0], door: 89, floors: e => [[7, 4, 86, 42, 'carpet'], [12, 46, 30, 4, 'wood'], [7, 50, 116, 34 + e, 'wood'], [74, 82 + e, 30, 32, 'lino']], blocks: () => [], shut: e => [[7, 88 + e, 63, 26, 'carpet'], [108, 88 + e, 15, 26, 'wood'], [97, 4, 26, 42, 'lino']] },
  { id: 'chimney', at: [38, 16, 0], door: 78, floors: e => [[7, 4, 116, 110 + e, 'wood']], blocks: e => [[42, 32, 32, 22], [88, 54, 35, 4], [7, 80 + e, 38, 4]], shut: () => [] },
];
export const boxOf = (p, u, v, hl, hw) => [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([a, b]) => [p.x + a * u - b * v, p.y + a * v + b * u]);
export function build(plan, HT, flip, left) {
  const all = Math.max(0, HT - 216), e = Math.min(24, Math.floor(all / 2)), HB = 118 + e, CURB = HT - 40, mx = (x, w) => flip ? 130 - x - w : x, F = plan.floors(e).map(([x, y, w, h, k]) => [mx(x, w), y, w, h, k]), B = plan.blocks(e).map(([x, y, w, h]) => [mx(x, w), y, w, h]), dc = flip ? 130 - plan.door : plan.door, open = F.concat([[dc - 8, HB - 6, 16, 8, 'wood']]);
  // everything in the house that isn't floor is wall. Cut into as few boxes as we can
  const cuts = (i, lo, hi) => [...new Set([lo, hi].concat(...open.concat(B).map(r => [r[i], r[i] + r[i + 2]])))].filter(q => q >= lo && q <= hi).sort((a, b) => a - b), X = cuts(0, 3, 127), Y = cuts(1, 0, HB), inside = (L, x, y) => L.some(r => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3]), W = []; let last = [];
  for (let j = 0; j < Y.length - 1; j++) { const row = [], now = []; for (let i = 0; i < X.length - 1; i++) { const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (inside(open, x, y) && !inside(B, x, y)) continue; const q = row[row.length - 1]; if (q && q[0] + q[2] === X[i]) q[2] = X[i + 1] - q[0]; else row.push([X[i], Y[j], X[i + 1] - X[i], Y[j + 1] - Y[j]]); } for (const q of row) { const up = last.find(p => p[0] === q[0] && p[2] === q[2]); if (up) { up[3] += q[3]; now.push(up); } else { W.push(q); now.push(q); } } last = now; }
  const RX = left ? 98 : 32, rail = [[dc - 23, HB, 3, 21], [dc + 20, HB, 3, 21]].map(r => ({ r, k: 'rail' })), edge = [[-40, -40, 40, HT + 80], [130, -40, 40, HT + 80], [-40, -40, 210, 40], [-40, CURB, RX - 13 + 40, 80], [RX + 13, CURB, 170 - RX - 13, 80]].map(r => ({ r, k: 'edge' }));
  return { e, HB, CURB, HT, dc, shut: plan.shut(e).map(([x, y, w, h, k]) => [mx(x, w), y, w, h, k]), floors: F, blocks: B, solid: W.map(r => ({ r, k: 'wall' })).concat(rail, edge), walls: W, rampX: RX, steps: [2, 9, 16, 23].map(q => HB + q), start: { x: flip ? 130 - plan.at[0] : plan.at[0], y: plan.at[1], a: plan.at[2] } };
}
// how far the thing is into a wall, which way is out, and where it touches
export function hit(p, hl, hw, r) {
  const ex = r[2] / 2, ey = r[3] / 2, dx = p.x - r[0] - ex, dy = p.y - r[1] - ey, u = Math.cos(p.a), v = Math.sin(p.a), au = Math.abs(u), av = Math.abs(v), o1 = ex + hl * au + hw * av - Math.abs(dx); if (o1 <= 0) return null; const o2 = ey + hl * av + hw * au - Math.abs(dy); if (o2 <= 0) return null; const s = dx * u + dy * v, t = -dx * v + dy * u, o3 = hl + ex * au + ey * av - Math.abs(s); if (o3 <= 0) return null; const o4 = hw + ex * av + ey * au - Math.abs(t); if (o4 <= 0) return null;
  const k3 = o3 * 1.02 + .01, k4 = o4 * 1.02 + .01, m = Math.min(o1, o2, k3, k4); let n, d, own = 0; if (m === o1) { n = [Math.sign(dx) || 1, 0]; d = o1; own = 1; } else if (m === o2) { n = [0, Math.sign(dy) || 1]; d = o2; own = 1; } else if (m === k3) { const g = Math.sign(s) || 1; n = [u * g, v * g]; d = o3; } else { const g = Math.sign(t) || 1; n = [-v * g, u * g]; d = o4; }
  const V = own ? boxOf(p, u, v, hl, hw) : [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]], g = own ? 1 : -1, P = V.map(q => (q[0] * n[0] + q[1] * n[1]) * g), lo = Math.min(...P); let cx = 0, cy = 0, k = 0; V.forEach((q, i) => { if (P[i] < lo + .4) { cx += clamp(q[0], r[0], r[0] + r[2]); cy += clamp(q[1], r[1], r[1] + r[3]); k++; } }); return { n, d, x: cx / k, y: cy / k };
}

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), lv = this.level = o.level == null ? 1 : o.level; this.kit = o.kit; this.hand = HAND[o.kit]; this.who = o.who || null; this.kind = o.thing || (lv === 0 ? 'couch' : r.pick(Object.keys(THINGS))); this.T = THINGS[this.kind]; this.plan = o.plan != null ? PLANS[o.plan] : lv === 0 ? PLANS[0] : r.pick(PLANS); this.flip = o.flip != null ? o.flip : r() < .5;
    const G = o.G; this.M = build(this.plan, G ? Math.floor(G.bottom) - Math.floor(G.top) - 17 : 216, this.flip, !!o.left); this.p = { ...this.M.start }; this.hl = this.T.l / 2; this.hw = this.T.w / 2; this.tip = false; this.tk = 0; this.tt = 0; this.h = null; this.v = [0, 0]; this.t = 0; this.ev = []; this.over = false; this.phase = 'in'; this.dents = []; this.dings = 0; this.finds = []; this.pocket = r.mix(FINDS.slice()).slice(0, 3); this.touch = {}; this.cool = 0; this.soft = 0; this.stk = 0; this.stuck = 0; this.sayAt = -9; this.load = 0; this.sp = 0;
  }
  // left or right hand swaps where the van stands
  side(left) { const M = build(this.plan, this.M.HT, this.flip, left); if (M.rampX !== this.M.rampX && this.phase !== 'load' && !this.over) { this.M = M; this.touch = {}; return true; } return false; }
  say(...e) { this.ev.push(e); }
  end(i, p = this.p) { const s = i ? 1 : -1; return [p.x + Math.cos(p.a) * this.hl * s, p.y + Math.sin(p.a) * this.hl * s]; }
  // the nearest end to a spot, if the spot is on it or close by
  near(x, y, far = 13) { const p = this.p, u = Math.cos(p.a), v = Math.sin(p.a), dx = x - p.x, dy = y - p.y, s = dx * u + dy * v, t = -dx * v + dy * u; return Math.abs(s) > this.hl + far || Math.abs(t) > this.hw + far ? -1 : s > 0 ? 1 : 0; }
  hold(i, ox = 0, oy = 0) { const [a, b] = this.end(i); this.h = { i, ox, oy, tx: a, ty: b }; if (this.T.grip > 4) this.v = [0, 0]; this.stk = 0; }
  grab(x, y) { if (this.over || this.phase === 'load') return false; const i = this.near(x, y); if (i < 0) return false; const [a, b] = this.end(i); this.hold(i, a - x, b - y); this.say('grab', i); return true; }
  pull(x, y) { const h = this.h; if (h) { h.tx = x + h.ox; h.ty = y + h.oy; } }
  letGo() { if (this.h) { this.h = null; this.say('drop'); } }
  // push it back out of anything it's in. Answers how far in it still is
  free(p, hw, n = 6, each) { let left = 0; for (let k = 0; k < n; k++) { left = 0; for (let i = 0; i < this.M.solid.length; i++) { const w = this.M.solid[i], c = hit(p, this.hl, hw, w.r); if (!c) continue; if (each && k === 0) each(c, w, i); left = Math.max(left, c.d); const rx = c.x - p.x, ry = c.y - p.y, q = rx * c.n[1] - ry * c.n[0], I = this.hl * this.hl * .42, m = c.d / (1 + q * q / I); p.x += c.n[0] * m; p.y += c.n[1] * m; p.a += q * m / I; } if (left < .02) return 0; } return left; }
  // stand it on its edge, or set it back down if there's room
  flip_(quiet) { if (this.over || this.phase === 'load' || this.tt > 0) return false; if (this.tip) { const p = { ...this.p }, full = this.T.w / 2; for (let i = 1; i <= 8; i++) this.free(p, lerp(THIN / 2, full, i / 8), 8); if (this.free(p, full, 12) > .3 || Math.hypot(p.x - this.p.x, p.y - this.p.y) > 12) { if (!quiet) this.say('noroom'); return false; } } this.tip = !this.tip; this.tt = .34; this.say(this.tip ? 'tip' : 'flat'); if (this.tip) this.shake(); return true; }
  shake() { if (this.pocket.length) { const k = this.pocket.pop(), q = { k, x: this.p.x, y: this.p.y, t: this.t }, M = this.M, on = (L, x, y, m) => L.some(f => x > f[0] + m && x < f[0] + f[2] - m && y > f[1] + m && y < f[1] + f[3] - m); q.fx = q.x; q.fy = q.y; for (let i = 0; i < 40; i++) { const a = this.r() * 6.3, d = 10 + this.r() * 14, x = q.x + Math.cos(a) * d, y = q.y + Math.sin(a) * d; if (on(M.floors, x, y, 7) && !on(M.blocks, x, y, -7)) { q.fx = x; q.fy = y; break; } }      // it always lands on the floor
      this.finds.push(q); this.say('find', q); } }
  step(dt) {
    if (this.over) return; this.t += dt; this.cool -= dt; this.soft -= dt; this.sp = 0; const p = this.p, M = this.M, H = this.hand, full = this.T.w / 2;
    if (this.tt > 0) { this.tt = Math.max(0, this.tt - dt); if (!this.tt) this.say(this.tip ? 'up' : 'down'); this.tk = this.tip ? 1 - this.tt / .34 : this.tt / .34; this.hw = lerp(full, THIN / 2, this.tk); this.free(p, this.hw, 6); }
    if (this.phase === 'load') { this.load += dt; if (this.load > 1.5) { this.over = true; this.say('over'); } return; }
    const h = this.h, i = h ? h.i : this.lastI || 0, A0 = this.end(i), k0 = Math.min(1, dt * this.T.grip); this.lastI = i; let sx = 0, sy = 0; if (h) { const dx = h.tx - A0[0], dy = h.ty - A0[1], d = Math.hypot(dx, dy) || 1e-6, s = Math.min(d * 8, H.v * this.T.go * lerp(1, H.tip, this.tk)); sx = dx / d * s; sy = dy / d * s; } this.v[0] += (sx - this.v[0]) * k0; this.v[1] += (sy - this.v[1]) * k0; if (!h && Math.hypot(this.v[0], this.v[1]) < 2) { this.stk = 0; return; }
    const vx = this.v[0], vy = this.v[1], n = Math.max(1, Math.ceil(Math.hypot(vx, vy) * dt / .6)), q = dt / n, s = i ? 1 : -1, y0 = [this.end(0)[1], this.end(1)[1]]; this.rub = 0;
    for (let k = 0; k < n; k++) {
      const was = { ...p }, A = this.end(i), B = this.end(1 - i), ax = A[0] + vx * q, ay = A[1] + vy * q; let da = Math.atan2((ay - B[1]) * s, (ax - B[0]) * s) - p.a; da -= Math.round(da / Math.PI / 2) * Math.PI * 2; p.a += da; p.x = ax - Math.cos(p.a) * this.hl * s; p.y = ay - Math.sin(p.a) * this.hl * s; const mx = p.x - was.x, my = p.y - was.y;
      const left = this.free(p, this.hw, 6, (c, w, j) => { const rx = c.x - p.x, ry = c.y - p.y, sp = -((mx - da * ry) * c.n[0] + (my + da * rx) * c.n[1]) / q, old = this.touch[j]; this.touch[j] = this.t; this.rub = 1; if (w.k === 'wall' && !this.tip && !this.doorSaid && Math.abs(c.x - M.dc) < 13 && Math.abs(c.y - M.HB) < 7) { this.doorSaid = 1; this.say('door'); } if (old == null || this.t - old > .16) this.bump(sp, c, w); });
      if (left > .5) { Object.assign(p, was); break; }
    }
    const A1 = this.end(i), mv = this.sp = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]) / dt, k1 = Math.min(1, dt * 14); this.v[0] += ((A1[0] - A0[0]) / dt - this.v[0]) * k1; this.v[1] += ((A1[1] - A0[1]) / dt - this.v[1]) * k1;
    // the porch steps, one end at a time
    for (let e = 0; e < 2; e++) { const E = this.end(e), sp = Math.abs(E[1] - y0[e]) / dt; for (const Y of M.steps) if ((y0[e] - Y) * (E[1] - Y) < 0) { const hard = sp > H.lim * 1.35; this.say('stair', hard, E); if (hard) this.dings += .5; } }
    if (h && Math.hypot(h.tx - A1[0], h.ty - A1[1]) > 10 && mv < 5) { this.stk += dt; if (this.stk > .8) this.stuck += dt; if (this.stk > 1.5 && this.t - this.sayAt > 5) { this.sayAt = this.t; this.say('stuck'); } } else this.stk = 0;
    if (this.phase === 'in' && Math.min(this.end(0)[1], this.end(1)[1]) > M.HB + 1) { this.phase = 'out'; this.say('outside'); } for (let e = 0; e < 2; e++) { const [x, y] = this.end(e); if (Math.abs(x - M.rampX) < 11 && y > M.CURB - 4) { this.h = null; this.phase = 'load'; this.into = e; this.from = { ...p }; this.say('van'); break; } }
  }
  bump(sp, c, w) {
    if (sp < 9) return; const lim = this.hand.lim * (this.kind === 'tub' ? .85 : 1); if (sp <= lim || w.k === 'edge') { if (this.soft <= 0) { this.soft = .16; this.say('touch', sp, c); } return; } if (this.cool > 0) return; this.cool = .38; this.dents.push({ x: c.x, y: c.y, n: c.n, k: w.k, big: sp > lim * 1.5 }); this.dings += .5; this.say('bump', sp, c, w); if (this.dents.length % 2) this.shake(); if (this.tip && this.tt <= 0 && this.phase === 'in') this.flip_(1);      // up on its edge it's top-heavy: a good knock and it comes back down, if there's room
  }
  marks() { return { wall: this.dents.length, thing: Math.floor(this.dings), stuck: this.stuck }; }
  look() { const d = Math.floor(this.dings); return d < 1 ? 0 : d < 4 ? 1 : 2; }
  score() { const m = this.marks(), n = v => v ? String(v) : 'None', name = { couch: 'couch', piano: 'piano', tub: 'bathtub', fridge: 'fridge' }[this.kind], q = 100 - Math.min(72, m.wall * 8) - Math.min(28, m.thing * 4) - Math.min(20, Math.max(0, m.stuck - 3) * 1.6); return { mistakes: m.wall + m.thing + (m.stuck < 1 ? 0 : 1), q: clamp(Math.round(q), 0, 100), marks: m, thing: this.kind, rows: [['Dents in the wall', n(m.wall)], ['Dents in the ' + name, n(m.thing)], ['Stuck', m.stuck < 1 ? 'Not once' : m.stuck < 6 ? 'A little while' : 'A good while']] }; }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
