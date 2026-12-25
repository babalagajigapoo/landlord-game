// Patch the Wall, the game itself with no pictures: the hole, the mud, and the old patches you can only see when the light comes in sideways.
// The wall is flat except where somebody's been. Every bad spot is a round-ish lump with a height: over 0 is a bump, under 0 a dip.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('patch', 'assets/fix/patch');
export const HOLES = { ball: 40, guitar: 40, chair: 40, duck: 40, person: 44 };
// knife: how wide. light: how far the lamp reaches. see: how much a small bump shows. load: how much mud it carries
export const HAND = [{ knife: 34, light: 50, see: 1, load: 420 }, { knife: 34, light: 62, see: 1.25, load: 560 }, { knife: 48, light: 80, see: 1.6, load: 900 }];
const SIDE = 24, GAP = 13, DIP = 2.2;      // how far in from the sides a spot's own edge has to be, and how far apart two spots are so one's shadow stays off the next, and the least a dip goes in: they're harder to see than bumps
const FLAT = .42;      // less than this and the lamp hardly shows it, so it's flat

export class Sim {
  // o.W, o.H: how big the wall is; o.mask(k): which pixels of hole k are hole, from the picture
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.kit = o.kit; this.hand = HAND[o.kit]; this.t = 0; this.ev = []; this.over = false; this.phase = 'hole'; this.hole = r.pick(Object.keys(HOLES)); this.W = 118; this.wrongs = 0; this.extra = 0; this.load = 0; this.D = []; this.plan = { n: first ? 2 : [4, 5, 5][lv], pair: first ? 0 : lv ? 1 : r() < .5 ? 1 : 0, amp: first ? [2.6, 3] : [[2, 3], [1.6, 2.6], [1.2, 2.2]][lv], junk: first ? 1 : 2 + lv }; this.id = 0; this.o = o;
  }
  say(...e) { this.ev.push(e); }
  // the wall gets its size from the screen, so the bad spots are put down once that's known. at: the hole's top left
  place(W, H, mask, n) {
    const r = this.r; this.W = W; this.H = H; this.mask = mask; this.mw = n; this.fill = new Float32Array(n * n); this.area = mask.reduce((a, v) => a + (v ? 1 : 0), 0); this.hx = Math.round(W / 2 - n / 2 + r.span(-12, 12)); this.hy = Math.round(H / 2 - n / 2 + r.span(-10, 6)); const C = [this.hx + n / 2, this.hy + n / 2], P = this.plan, all = [];
    // Every spot sits well inside the wall: all of it, both its bright and its dark side, and room for the lamp to light it from the left and from the right. If they don't all fit like that there are fewer, never tighter ones
    const free = (x, y, d) => Math.hypot(x - C[0], (y - C[1])) > n / 2 + d && all.every(q => Math.hypot(q[0] - x, q[1] - y) > q[2] + d + GAP), spot = (d, e = d + 2, t = d + 14, u = d + 2) => { for (let k = 0; k < 400; k++) { const x = r.span(e, W - e), y = r.span(t, H - u); if (free(x, y, d)) { all.push([x, y, d]); return [x, y]; } } return null; };
    let best = []; for (let go = 0; go < 30 && best.length < P.n; go++) { all.length = 0; const L = []; if (P.pair) { const q = this.two(r, W, H, free); if (!q) continue; for (const k of q) { all.push(k); L.push(k); } } for (let i = L.length; i < P.n; i++) { const R = r.span(8, 12), q = spot(R, R + SIDE, R + 16, R + 6); if (q) L.push([...q, R]); } if (L.length > best.length) best = L; } all.length = 0; for (const q of best) all.push(q);
    let up = r() < .5; best.forEach(([x, y, R], i) => { if (i > 1) up = r() < .5; let h = r.span(...P.amp); if (!up) h = Math.max(h, DIP); h *= up ? 1 : -1; up = !up; if (h < 0) R = Math.max(R, 9.5); this.D.push({ id: ++this.id, x, y, rx: R, ry: R * r.span(.8, 1.05), h, h0: h, w: r.span(0, 6), old: true, seen: 0 }); });
    this.junk = []; for (const k of r.mix(['nail', 'stain', 'outlet', 'crayon', 'nail']).slice(0, P.junk)) { const p = spot(k === 'stain' || k === 'crayon' ? 9 : 6); if (p) this.junk.push({ k, x: p[0], y: p[1] }); }
  }
  // a bump and a dip close together, one over the other, so the lamp can catch both at once and neither one's shadow lands on the other
  two(r, W, H, free) { for (let k = 0; k < 200; k++) { const a = r.span(9.5, 11), b = r.span(9.5, 11), x = r.span(a + SIDE, W - a - SIDE), y = r.span(a + 16, H - a - 6), t = r.span(-.75, .75), l = a + b + r.span(2, 5), X = x + Math.sin(t) * l, Y = y + Math.cos(t) * l; if (X - b < SIDE || X + b > W - SIDE || Y + b + 6 > H || !free(x, y, a) || !free(X, Y, b)) continue; return [[x, y, a], [X, Y, b]]; } return null; }
  // how much of the hole has mud in it
  filled() { let n = 0; for (let i = 0; i < this.fill.length; i++) if (this.mask[i] && this.fill[i] >= .95) n++; return this.area ? n / this.area : 1; }
  dip() { if (this.load < this.hand.load * .97) { this.load = this.hand.load; this.say('dip'); } }
  // phase one: the wide knife, its edge from x - w/2 to x + w/2, going from y0 to y1
  wipe(x, y0, y1) {
    if (this.phase !== 'hole' || this.load <= 0) return 0; const n = this.mw, w = this.hand.knife / 2, a = Math.min(y0, y1), b = Math.max(y0, y1) + 3; let put = 0, over = 0; for (let j = Math.max(0, Math.floor(a - this.hy)); j < Math.min(n, b - this.hy); j++) for (let i = Math.max(0, Math.floor(x - w - this.hx)); i < Math.min(n, x + w - this.hx); i++) { const k = j * n + i; if (!this.mask[k]) continue; if (this.fill[k] < 1) { const g = Math.min(.55, this.load / 40); this.fill[k] = Math.min(1, this.fill[k] + g); put += g; } else over += .012; }
    const was = this.load; this.load = Math.max(0, this.load - put - over * 2); this.extra += over; if (was > 0 && this.load <= 0) this.say('dry'); if (this.filled() >= .97) this.done1(); return put;
  }
  done1() { this.fill.fill(1); this.phase = 'lamp'; this.pt = 0; const e = clamp(this.extra / this.area * 2.4, 0, 2.6); this.own = { id: ++this.id, x: this.hx + this.mw / 2, y: this.hy + this.mw / 2, rx: 15, ry: 14, h: e > .7 ? e : 0, h0: e > .7 ? e : 0, w: 1, old: false, mine: true, seen: 0 }; if (this.own.h) this.D.push(this.own); this.say('filled', e > .7); }
  // the shape of a spot: flat on top, soft at the edge, never quite round
  part(d, x, y) { const u = (x - d.x) / d.rx, v = (y - d.y) / d.ry, q = Math.hypot(u, v) / (1 + .12 * Math.sin(Math.atan2(v, u) * 3 + d.w)); return q >= 1 ? 0 : q < .55 ? 1 : (1 - (q - .55) / .45) ** 2 * (3 - 2 * (1 - (q - .55) / .45)); }
  height(x, y) { let h = 0; for (const d of this.D) if (d.h && Math.abs(x - d.x) < d.rx * 1.15 && Math.abs(y - d.y) < d.ry * 1.15) h += d.h * this.part(d, x, y); return h; }
  // a new pick-up. The one that made a spot flat can never spoil it; after that there's still a little room
  fresh() { for (const d of this.D) if (d.grace > 40) d.grace = 40; }
  // phase two: scrape (dir -1) or fill (dir 1), the edge at x, y, having come go pixels
  work(dir, x, y, go) {
    if (this.phase !== 'work' || go <= 0) return null; const w = this.hand.knife / 2; let hit = null, bd = 1e9; for (const d of this.D) { if (Math.abs(x - d.x) > w + d.rx * .35 || Math.abs(y - d.y) > d.ry + 2) continue; const q = Math.abs(d.h) < FLAT ? 50 : 0, e = Math.hypot(x - d.x, y - d.y) + q; if (e < bd) { bd = e; hit = d; } }
    if (!hit) { this.bare = this.bare && Math.hypot(this.bare.x - x, this.bare.y - y) < 20 && this.bare.dir === dir ? this.bare : { x, y, dir, n: 0 }; this.bare.n += go; if (this.bare.n > 70 && this.bare.x > 11 + SIDE && this.bare.x < this.W - 11 - SIDE && this.bare.y > 25 && this.bare.y < this.H - 15) { const d = { id: ++this.id, x: this.bare.x, y: this.bare.y, rx: 11, ry: 9, h: dir < 0 ? -DIP : 1.5, h0: 0, w: this.r.span(0, 6), old: false, seen: 1 }; this.D.push(d); this.bare = null; this.wrongs++; this.say('made', d, dir); } return null; }
    const d = hit, was = d.h, right = d.h * dir < 0 && Math.abs(d.h) >= FLAT; if (right) { d.h += dir * go * .034; if (Math.abs(d.h) < FLAT || d.h * was < 0) { d.h = 0; d.grace = 1e9; this.say('flat', d); } }
    else if (d.grace > 0) d.grace -= go; else { d.h = clamp(d.h + dir * go * .028, -4.5, 4.5); if (!d.bad && Math.abs(d.h) > Math.abs(d.h0) + .5) { d.bad = true; this.wrongs++; this.say('worse', d, dir); } else if (!d.bad && !d.h0 && Math.abs(d.h) > .8) { d.bad = true; this.wrongs++; this.say('made', d, dir); } } return { d, right };
  }
  left() { return this.D.filter(d => Math.abs(d.h) >= FLAT); }
  finish() { if (this.phase !== 'work') return; this.phase = 'show'; this.pt = 0; this.say('show'); }
  step(dt) { this.t += dt; this.pt = (this.pt || 0) + dt; if (this.phase === 'lamp' && this.pt > .9) { this.phase = 'work'; this.say('lamp'); } if (this.phase === 'show' && this.pt > 3 && !this.over) { this.over = true; this.say('over'); } }
  score() {
    const L = this.left(), miss = L.filter(d => d.old && !d.bad).length, worse = L.filter(d => d.bad).length, own = this.own && Math.abs(this.own.h) >= FLAT ? 1 : 0, n = this.D.filter(d => d.old).length, ok = this.D.filter(d => d.old && Math.abs(d.h) < FLAT).length;
    return { mistakes: miss + worse + own + this.wrongs, q: clamp(Math.round(100 - miss * (this.first ? 15 : 17) - worse * 19 - own * 13 - this.wrongs * 4), 0, 100), marks: { bump: L.some(d => d.h > 0) ? 1 : 0, missed: miss, worse, hole: own, left: L.length }, rows: [['Old patches fixed', ok === n ? 'All of them' : ok + ' of ' + n], ['Made worse', worse ? String(worse) : 'None'], ['The hole', own ? "It's a bump now" : 'What hole?']] };
  }
}
