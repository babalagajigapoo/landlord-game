// Wallpaper, the game itself with no pictures: the papers, the pull, the tears, the scraping, the lining up, the bubbles.
import { clamp, dice, sheet, pixels, Snd } from './frame.js';
import { PAPERS } from './papers.js';

// ---------------------------------------------------------------- the papers. Same names and colors as the shop (data/home.json)
export const COLORS = { stripes: ['mint_and_cream', 'rose_and_cream', 'navy_and_white', 'butter_and_white'], floral: ['rose', 'butter', 'sky'], damask: ['burgundy', 'navy', 'velvet_green'], polka: ['red', 'sky', 'mint'], atomic: ['orange', 'mint', 'butter'], palms: ['green', 'black'], plaid: ['flannel_plaid', 'navy'], stars: ['navy', 'lavender'], cherries: ['cream', 'mint'], wood: [''] };
export const PAPER_NAMES = { stripes: ['mint stripes', 'rose stripes', 'navy stripes', 'butter stripes'], floral: ['little pink flowers', 'little yellow flowers', 'little blue flowers'], damask: ['burgundy damask', 'navy damask', 'green damask'], polka: ['red dots', 'blue dots', 'mint dots'], atomic: ['orange boomerangs', 'mint boomerangs', 'butter boomerangs'], palms: ['palm leaves', 'palm leaves on black'], plaid: ['red plaid', 'navy plaid'], stars: ['navy with stars', 'lavender with stars'], cherries: ['cherries on cream', 'cherries on mint'], wood: ['fake wood'] };
const ERA = { floral: 0, damask: 1, polka: 2, cherries: 2, atomic: 3, plaid: 4, wood: 4, palms: 5, stripes: 6, stars: 6 };      // oldest first
export const nameOf = (id, col = 0) => 'wp_' + id + (COLORS[id][col] ? '_' + COLORS[id][col] : '');
export const frameOf = (id, col = 0) => 'wall_' + nameOf(id, col);      // the house view's own frame for the same paper
export const SFX = ['paper_rip_1', 'paper_rip_2', 'paper_rip_3', 'tap_wall_1', 'tap_wall_2', 'tap_wall_3'];
export const load = () => { Snd.load(SFX); return sheet('wall', 'assets/fix/wallpaper'); };
const GRID = {};
export function grid(id, col = 0) { const k = nameOf(id, col); return GRID[k] || (GRID[k] = pixels('wall', k) || PAPERS[id].r.map(r => [...r].map(v => PAPERS[id].p[parseInt(v, 36)] || PAPERS[id].p[0]))); }

export const W = 108, CW = 36, N = 12, GIVE = 45;
export const wallH = G => Math.round(clamp(G.bottom - Math.round(G.top + 25) - 14 - 38, 120, 186));
// what each kit changes in the hand: how much pull the paper takes, the blade, the smoother, and how it helps with the pattern
export const HAND = [
  { tear: 21, mob: 6, blade: 9, hp: 2, brush: 9, rush: 120, mag: 0, glint: false },
  { tear: 28, mob: 7, blade: 13, hp: 1, brush: 13, rush: 190, mag: 0, glint: true },
  { tear: 38, mob: 8, blade: 18, hp: 1, brush: 18, rush: 270, mag: 3.4, glint: true },
];

// how far one strip's pattern is from lining up with the next. Plain stripes line up anywhere
const FIT = {};
function fits(id) { if (FIT[id]) return FIT[id]; const g = grid(id), P = g.length, w = g[0].length, z = []; for (let k = 0; k < P; k++) { let m = 0; for (let j = 0; j < P; j++) for (let i = 0; i < w; i++) if (g[j][i] !== g[(j + k) % P][i]) m++; if (m <= P * w * .02) z.push(k); } return (FIT[id] = { P, z, plain: z.length > P / 2 }); }
export const rep = id => fits(id).P;
export function offBy(id, a, b) { const f = fits(id); if (f.plain) return 0; const d = (((a - b) % f.P) + f.P) % f.P; let best = 99; for (const z of f.z) for (const q of [z - f.P, z, z + f.P]) if (Math.abs(d - q) < Math.abs(best)) best = d - q; return best; }

// ================================================================ everything is measured from the wall's top left corner
export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), ALL = Object.keys(PAPERS); this.hand = HAND[o.kit]; this.kit = o.kit; this.H = o.H || (o.G ? wallH(o.G) : 160); this.paper = o.paper && PAPERS[o.paper] ? o.paper : r.pick(ALL); this.col = COLORS[this.paper][o.paperColor] != null ? o.paperColor : r.int(0, COLORS[this.paper].length - 1); this.who = o.who || null;
    this.t = 0; this.ev = []; this.over = false; this.phase = 'peel'; this.tears = 0; this.splits = 0; this.held = null; this.scraps = []; this.layers = []; this.speed = 0;
    const n = o.layers || r.pick([2, 3, 3, 4, 4, 5]), CUTS = { 2: [[3, 3], [3, 2]], 3: [[3, 1, 2], [2, 3, 1], [1, 3, 2], [3, 1, 3]], 4: [[2, 1, 2, 1], [3, 1, 1, 2], [1, 2, 1, 2]], 5: [[2, 1, 1, 1, 2], [1, 2, 1, 1, 2], [1, 1, 2, 1, 2]] };
    // every layer is from a different time, newest on top. Sometimes one of the old ones is the very paper you're about to put up
    const eras = new Set(), ids = []; for (const q of r.mix(ALL.filter(q => q !== this.paper))) if (ids.length < n && !eras.has(ERA[q])) { eras.add(ERA[q]); ids.push(q); } const cuts = r.pick(CUTS[n]);
    if (n >= 3 && r() < .6) { const at = ids.findIndex(q => ERA[q] === ERA[this.paper]), k = at < 0 ? r.int(0, n - 1) : at, was = ids[k]; ids[k] = this.paper; if (ids.every(q => ERA[q] <= ERA[this.paper])) ids[k] = was; else this.twin = true; }
    ids.sort((a, b) => ERA[b] - ERA[a]);
    for (let l = 0; l < n; l++) { const id = ids[l], k = cuts[l], ww = W / k, same = id === this.paper; this.layers.push({ id, col: same ? this.col : r.int(0, COLORS[id].length - 1), same, strips: Array.from({ length: k }, (_, i) => this.strip(l, i * ww, ww)) }); }
    this.pulls = this.layers.reduce((a, L) => a + L.strips.length, 0); this.whole = 0;
    for (let i = r.int(2, 3); i > 0; i--) this.scrap(n, r.span(12, W - 26), r.span(18, this.H - 34), r.span(9, 15), r.span(8, 13), n - 1);      // old glue that always stays behind
    this.hangs = []; this.cur = null; this.bubs = []; this.leaned = false; this.leaning = null; this.smoothT = 0;
  }
  say(...e) { this.ev.push(e); }
  // S: how far this strip has come away, along the pull. d: the same at 13 points across, so the crease can slant. start: where the paper begins (a tear moves it)
  strip(l, x, w) {
    const r = this.r, s = { l, x, w, dir: r() < .62 ? 1 : -1, flip: r() < .5, S: 9, Sb: 0, start: new Float32Array(N + 1), d: new Float32Array(N + 1), L0: Math.min(w * .9, 42), strain: 0, tearT: 0, lat: 0, v: 0, done: false, torn: 0, glue: [], seed: r() * 9 };
    for (let i = r.int(1, 3); i > 0; i--) s.glue.push({ x: r.span(.1, .9) * w, a: r.span(30, this.H - 22), r: r.span(9, 15), k: r.span(4, 8) }); this.front(s); return s;
  }
  front(s) { const lead = s.L0 * Math.exp(-(s.S - s.Sb) / 45); for (let c = 0; c <= N; c++) { const u = s.flip ? 1 - c / N : c / N, v = s.S - lead * u + s.lat * (c / N - .5) * 12; s.d[c] = clamp(Math.max(s.d[c], s.start[c], v), 0, this.H); } }
  y(s, a) { return s.dir > 0 ? a : this.H - a; }
  rest(s) { return s.S + Math.min(7 + s.S * .12, 18); }
  top() { return this.layers.find(L => L.strips.some(s => !s.done)); }
  // --- the thumb
  grab(x, y) {
    if (this.over) return false;
    if (this.phase === 'peel') {
      const L = this.top(); if (!L) return false; let best = null, bd = 1e9;
      for (const s of L.strips) { if (s.done || x < s.x - 8 || x > s.x + s.w + 8) continue; const a = this.y(s, y), end = this.rest(s), q = a < s.S - 30 ? s.S - 30 - a : a > end + 22 ? a - end - 22 : 0, m = q * 4 + Math.abs(x - s.x - s.w / 2) * .2; if (m < bd) { bd = m; best = s; } }
      if (!best || bd > 90) { this.miss = (this.miss || 0) + 1; if (this.miss < 3) { if (best) this.say('poke', best); return false; } for (const s of L.strips) { const m = Math.abs(x - s.x - s.w / 2); if (!s.done && (!best || bd > 90 && m < bd)) { best = s; bd = Math.min(90, m); } } } this.miss = 0;      // the third press that misses takes the nearest piece anyway
      this.held = { s: best, x, y, gx: x, gy: y, gs: best.S, hung: 0, a0: this.y(best, y), S0: best.S, r: best.dir > 0 ? .86 : 1.02 }; this.say('grab', best); return true;
    }
    if (this.phase === 'scrape' || this.phase === 'smooth') { this.held = { x, y, px: x, py: y }; return true; }
    if (this.phase === 'hang') {
      let c = this.cur; if (c && c.len >= this.H && c.col < 2 && x > (c.col + 1) * CW + 2) { this.hangs.push(c); this.say('stick', c); c = this.cur = this.roll(c.col + 1); }
      c.up = c.fall = false; this.held = { x, y, x0: x - c.x, y0: y - c.off, free: c.len >= this.H }; this.say('grabroll', c); return true;
    }
    return false;
  }
  roll(col) { const P = rep(this.paper), prev = this.hangs[col - 1], off = prev ? prev.off + (this.r() < .5 ? -1 : 1) * this.r.span(P * .22, P * .48) : 0; return { col, x: 0, off, len: 0 }; }
  drag(x, y) {
    const h = this.held; if (!h) return; h.x = x; h.y = y;
    if (this.phase === 'hang') {
      const c = this.cur;
      if (!h.free) { const l = clamp(Math.max(c.len, y + 6), 0, this.H); if (l > c.len) this.say('unroll', l - c.len); c.len = l; if (c.len >= this.H - 1) { c.len = this.H; h.free = true; h.x0 = x - c.x; h.y0 = y - c.off; this.say('down', c); } }
      else {
        c.x = clamp(x - h.x0, -14, 14); c.off = y - h.y0; const p = this.hangs[c.col - 1];
        if (p) { let e = offBy(this.paper, c.off, p.off); if (Math.abs(e) < this.hand.mag) { c.off -= e * .85; e *= .15; } const on = Math.abs(e) < 1.1; if (on && !c.on) this.say('match', c); c.on = on; }
        if (Math.abs(c.x) < (this.hand.mag ? 4 : 1.8)) c.x *= .25;
      }
    } else if (this.phase === 'scrape' || this.phase === 'smooth') {
      const dx = x - h.px, dy = y - h.py, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
      for (let i = 1; i <= n && this.held; i++) { const qx = h.px + dx * i / n, qy = h.py + dy * i / n; if (this.phase === 'scrape') this.blade(qx, qy, Math.sign(dy) || 1); else if (this.phase === 'smooth') this.push(qx, qy, dx / n, dy / n); }
      h.px = x; h.py = y;
    }
  }
  drop() {
    const h = this.held; if (!h) return; this.held = null;
    if (this.phase === 'hang') { const c = this.cur; if (c.len < this.H) { if (c.len > this.H * .5) c.fall = true; else c.up = true; } else { c.off = Math.round(c.off); c.x = Math.round(c.x); this.say('press', c); } }
    if (h.s) { h.s.strain = 0; h.s.v = 0; h.s.tearT = 0; }
  }
  // --- time
  step(dt) {
    if (this.over) return; this.t += dt; const h = this.held;
    if (h && h.s) {
      const s = h.s, want = h.S0 + h.r * (this.y(s, h.y) - h.a0), pull = want - s.S; s.lat += (clamp((h.x - s.x - s.w / 2) / Math.max(24, s.w * .7), -1, 1) - s.lat) * Math.min(1, dt * 9);
      let ad = 3.4; for (const g of s.glue) { const q = Math.abs(s.d[clamp(Math.round(g.x / s.w * N), 0, N)] - g.a); if (q < g.r) ad = Math.max(ad, 3.4 + g.k * (1 - q / g.r)); }      // the glue only holds hard in spots, and you can see them
      const eff = pull * (1 + .45 * s.lat * s.lat); s.strain = clamp((eff - ad * .6) / (this.hand.tear - ad * .6), 0, 1.2); s.v = 0;
      if (pull > ad) { s.v = Math.min((pull - ad) * this.hand.mob, 330); s.S += s.v * dt; this.front(s); }
      // nobody ever gets stuck: two seconds of pulling, any which way, with the paper not moving, and the glue gives up. It comes along slowly from there
      // (resting isn't pulling: the thumb has to have gone somewhere since the paper last moved, or be past the end of the wall already)
      if (s.S - h.gs > 3) { h.hung = 0; h.gs = s.S; h.gx = h.x; h.gy = h.y; } else if (Math.hypot(h.x - h.gx, h.y - h.gy) > 5 || this.y(s, h.y) > this.H - 4) h.hung += dt; if (h.hung > 2) h.give = true; if (h.give && s.v < GIVE) { s.S += (GIVE - s.v) * dt; s.v = GIVE; this.front(s); }
      if (eff > this.hand.tear && s.S < this.H - 16) { s.tearT += dt; if (s.tearT > .075) this.tear(s); } else s.tearT = Math.max(0, s.tearT - dt * 2);
      if (this.held && (s.S > this.H + 14 || s.d.every(v => v >= this.H - .4))) this.off(s);
    }
    if (this.phase === 'peel' && !this.top()) { this.phase = 'scrape'; this.say('phase', 'scrape'); }
    const c = this.cur; if (c && !h) { if (c.fall) { c.len += dt * 420; if (c.len >= this.H) { c.len = this.H; c.fall = false; this.say('down', c); } } else if (c.up) { c.len -= dt * 500; if (c.len <= 0) { c.len = 0; c.up = false; } } }
    if (this.phase === 'smooth') {
      this.smoothT += dt; if (!this.leaned && this.who && (this.smoothT > 7 || this.bubs.length <= 2)) { this.leaned = true; const x = this.r() < .5 ? 26 : W - 26; this.leaning = { t: 0, x }; this.say('lean', x); }
      const L = this.leaning; if (L) { const was = L.t; L.t += dt; if (was < 1.25 && L.t >= 1.25) { this.bubs.push({ x: L.x, y: this.H - 40, r: 8.5, print: true, cd: 0, wob: 1 }); this.say('print', L.x); } if (L.t > 4.6) this.leaning = null; }
      for (const b of this.bubs) { b.cd = Math.max(0, b.cd - dt); b.wob = Math.max(0, b.wob - dt * 2.5); } if (!this.bubs.length && !this.leaning && (this.leaned || !this.who)) this.finish();
    }
  }
  tear(s) {
    const r = this.r, sl = r.span(-9, 9), a = s.S, x0 = r.span(0, s.w * .45), ww = Math.max(12, s.w * r.span(.3, .5)); this.tears++; s.torn++;
    for (let c = 0; c <= N; c++) s.start[c] = s.d[c] = clamp(s.d[c] + sl * (c / N - .5) + r.span(-3, 3), 0, this.H); s.S = Math.min(this.H - 14, Math.max(...s.d) + 5 + Math.min(30, (s.torn - 1) * 11)); s.Sb = s.S; s.L0 = Math.min(s.w * .7, 26); s.flip = r() < .5; s.tearT = 0; s.strain = 0; s.v = 0; s.lat = 0; this.front(s);
    this.scrap(s.l + 1, s.x + x0, this.y(s, a - 9) - 7, Math.min(ww, s.w - x0), 14, s.l); this.held = null; this.say('tear', s, a);
  }
  off(s) { s.done = true; s.v = 0; s.strain = 0; if (!s.torn) this.whole++; this.scraps = this.scraps.filter(q => !(q.on === s.l && q.cx > s.x && q.cx < s.x + s.w)); this.held = null; this.say('off', s); }      // bits stuck to this layer go with it
  scrap(on, x, y, w, h, from) { const r = this.r, cells = [], cx = x + w / 2, cy = clamp(y + h / 2, 8, this.H - 8); y = cy - h / 2; for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) if (Math.hypot((x + i - cx) / (w / 2), (y + j - cy) / (h / 2)) < .62 + r() * .5) cells.push({ x: Math.round((x + i) / 2) * 2, y: Math.round((y + j) / 2) * 2, hp: this.hand.hp }); this.scraps.push({ on, from, cx, cy, cells, n: cells.length }); }
  blade(x, y, up) {
    const w = this.hand.blade / 2; let hit = 0;
    for (const q of this.scraps) {
      for (const c of q.cells) if (Math.abs(c.x + 1 - x) < w && Math.abs(c.y + 1 - y) < 3) { if (c.t != null && this.t - c.t < .12) continue; c.t = this.t; c.hp--; hit++; if (c.hp <= 0) this.say('chip', c.x, c.y, up); }
      q.cells = q.cells.filter(c => c.hp > 0); if (q.cells.length && q.cells.length <= Math.max(3, q.n * .08)) { for (const c of q.cells) this.say('chip', c.x, c.y, up); q.cells = []; } if (!q.cells.length) this.say('clean', q.cx, q.cy);
    }
    if (hit) this.say('scrape', hit); this.scraps = this.scraps.filter(q => q.cells.length); if (!this.scraps.length) { this.phase = 'hang'; this.held = null; this.cur = this.roll(0); this.say('phase', 'hang'); }
  }
  canSmooth() { return this.phase === 'hang' && !!this.cur && this.cur.col === 2 && this.cur.len >= this.H; }
  startSmooth() {
    const r = this.r; this.hangs.push(this.cur); this.say('stick', this.cur); this.cur = null; this.held = null; this.phase = 'smooth';
    for (let i = r.int(4, 6), first = i; i > 0; i--) { let b, k = 0; do b = { x: i === first ? r.span(42, W - 42) : r.span(13, W - 13), y: r.span(18, this.H - 20), r: r.span(4.6, 7.6), cd: 0, wob: 1 }; while (++k < 40 && this.bubs.some(q => Math.hypot(q.x - b.x, q.y - b.y) < q.r + b.r + 9)); this.bubs.push(b); }
    this.say('phase', 'smooth');
  }
  push(x, y, dx, dy) {
    const B = this.hand.brush, sp = Math.hypot(dx, dy); if (!sp) return;
    for (const b of this.bubs.slice()) {
      if (b.dead) continue; const ex = b.x - x, ey = b.y - y, q = Math.hypot(ex, ey), R = B * .62 + b.r * .75; if (q >= R || (ex * dx + ey * dy) / (q * sp || 1) < -.25) continue;
      if (this.speed > this.hand.rush && b.r > 3.6 && b.cd <= 0) { this.splits++; const px = -dy / sp, py = dx / sp, rr = b.r * .72; b.dead = true; for (const s of [-1, 1]) this.bubs.push({ x: clamp(b.x + px * s * (rr + 5), 4, W - 4), y: clamp(b.y + py * s * (rr + 5), 4, this.H - 4), r: rr, cd: .7, wob: 1 }); this.say('split', b.x, b.y); continue; }
      const k = R - q; b.x += dx * .9 + (q ? ex / q : 0) * k * .35; b.y += dy * .9 + (q ? ey / q : 0) * k * .35; b.wob = Math.min(1, b.wob + .1); b.print = false; this.say('rub', sp);
      for (const z of this.bubs) if (z !== b && !z.dead && z.cd <= 0 && b.cd <= 0 && Math.hypot(z.x - b.x, z.y - b.y) < (z.r + b.r) * .6) { z.r = Math.min(11, Math.hypot(z.r, b.r)); z.x = (z.x + b.x) / 2; z.y = (z.y + b.y) / 2; z.wob = 1; z.print = false; b.dead = true; this.say('merge', z.x, z.y); break; }
      if (!b.dead && (b.x < b.r * .35 || b.x > W - b.r * .35 || b.y < b.r * .35 || b.y > this.H - b.r * .35)) { b.dead = true; this.say('puff', clamp(b.x, 0, W), clamp(b.y, 0, this.H), b.r); }
    }
    this.bubs = this.bubs.filter(b => !b.dead);
  }
  finish() { if (this.over) return; this.over = true; this.held = null; this.say('over'); }
  seam(i) { const a = this.hangs[i], p = this.hangs[i - 1]; return (p ? Math.max(0, Math.abs(offBy(this.paper, a.off, p.off)) - 1.1) : 0) + Math.max(0, Math.abs(a.x) - .9) * .8; }
  score() {
    const rips = this.layers.reduce((a, L) => a + L.strips.reduce((b, q) => b + Math.min(2, q.torn), 0), 0), peel = clamp(1 - rips / this.pulls * .5, 0, 1), fit = (i, k) => this.hangs[i] ? clamp(1 - this.seam(i) / k, 0, 1) : 0, e = (fit(1, 6) + fit(2, 6)) / 2 * fit(0, 14), left = this.bubs.length, sm = clamp(1 - this.splits * .09 - left * .2, 0, 1);
    const mistakes = this.layers.reduce((a, L) => a + L.strips.reduce((b, q) => b + q.torn, 0), 0) + left + this.splits + (e > .97 ? 0 : 1);      // rips, bubbles left in or burst apart, and a pattern that doesn't line up
    return { mistakes, q: Math.round(100 * (.36 * peel + .36 * e + .28 * sm)), paper: this.paper, col: this.col, name: PAPER_NAMES[this.paper][this.col], frame: frameOf(this.paper, this.col), layers: this.layers.length, twin: !!this.twin, rows: [['Came off in one piece', `${this.whole} of ${this.pulls}`], ['Pattern', e > .97 ? 'Lines up' : e > .8 ? 'Nearly' : e > .5 ? 'Sort of' : 'Not really'], ['Bubbles', left ? `${left} left in` : this.splits > 2 ? 'Chased all over' : 'None']] };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
