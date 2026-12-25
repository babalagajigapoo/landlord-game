// Snow Day, the game itself with no pictures. A walk under snow, a lawn on each side, a road at the bottom. The snow is measured in shovelfuls, and it never goes away: it only goes somewhere else.
// d is always how far something is from the edge of the walk. y counts down from the top of the walk to the road.
import { clamp, lerp, dice, sheet } from './frame.js';
export const load = () => sheet('snow', 'assets/fix/snow');
export const ST = 2, NEARROAD = 22, NB = 31, LO = .12, ROAD = 42;        // one strip of the walk is this tall. Snow this close to the road comes back with the plow. The neighbor's walk starts this far out. Less than LO on the shovel is only crumbs
const LV = [{ n: 6.6, time: 42, plow: [12], car: 1, bush: 1 }, { n: 7.4, time: 44, plow: [10, 21], car: 1, bush: 1 }, { n: 7.4, time: 44, plow: [10, 21], car: 1, bush: 1, nb: 1 }], FIRST = { n: 6, time: 80, plow: [12], bush: 2 };
export const cap = d => clamp(.75 + d * .12, 1.3, 3.2), reach = L => lerp(33, 22, clamp(L, 0, 1)), PAT = .5, FIRM = 1.5, BIG = 3.7, MID = 1.7, LOW = 48;        // how much a heap holds by how far out it is, what one pat adds, the most patting can add, and what makes a giant
const SPARE = .4;
export const THINGS = ['newspaper', 'flipflop', 'hose', 'flamingo', 'mitten', 'cone'];

const other = u => u > .1 ? 32 + Math.min(3.5, u) * 9 : 0;      // snow on somebody else's things
export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level), D = first ? FIRST : LV[lv]; this.t = 0; this.ev = []; this.over = false; this.phase = 'work'; this.time = D.time; this.stage = 0; this.L = 0; this.on = []; this.H = []; this.fly = []; this.slides = 0; this.throws = 0; this.pats = 0; this.found = 0; this.onCar = 0; this.onNb = 0; this.onBush = 0;
    const G = o.G || { AH: 231, top: 0 }, n = this.len = clamp(G.AH - LOW - (G.top || 0) - 94, 94, 190) & ~1 /* the thumb is 28 under the end of the walk, and stays LOW off the bottom of the phone: pushing up from down there closes the app (Kelly) */; this.k = n / ST; this.a = new Array(this.k).fill(0);
    // some of it is deeper than the rest
    const rows = Math.ceil(n / 16), w = Array.from({ length: rows }, () => r.span(.7, 1.3)), full = first ? Math.round(this.k * .84) : this.k; let sum = 0; for (let i = 0; i < this.k; i++) { this.a[i] = i < full ? w[i * ST >> 4] : 0; sum += this.a[i]; } for (let i = 0; i < this.k; i++) this.a[i] *= D.n / sum; this.n0 = D.n; this.thick = D.n / this.k;
    const s = this.side = r() < .5 ? -1 : 1, up = r() < .5; this.car = D.car ? { s, y: Math.round((up ? .33 : .67) * n), h: 25, on: 0 } : null; this.nb = D.nb ? -s : 0; this.P = D.plow.map(t => ({ t: t + r.span(-1, 1.5), st: 0, dir: r() < .5 ? -1 : 1 }));
    // the bushes never stand across from the car, or from each other: there's always one good side, and only one
    const row = (s, a, b) => ({ s, a: Math.round(a * n), b: Math.round(b * n), on: [] }); this.B = D.bush === 2 ? [row(s, .04, .5), row(-s, .5, .9)] : D.bush ? [row(-s, .03, (this.car.y - 32) / n), row(-s, (this.car.y + 32) / n, .95)].filter(b => b.b - b.a > 9) : [];
    // last week's snow is still lying there: about four heaps, one for every open stretch, so there's no bare spot for each shovelful. How much is in them is worked out so it all just fits: SPARE shovelfuls of room left over once two of them have been patted
    if (this.car) { const y = this.car.y, free = [[-s, Math.max(4, y - 32), y + 32], [s, 4, y - 32], [s, y + 32, n - NEARROAD - 2]], at = []; for (const [sd, a, b] of free) { const l = b - a, k = l < 14 ? 0 : Math.max(1, Math.round(l / 34)); for (let i = 0; i < k; i++) at.push([sd, a + (i + .5) * l / k]); }
      const N = at.length, H = at.map(([sd, y]) => ({ s: sd, d: r.span(17, 19.5), y: Math.round(y + r.span(-2, 2)), go: null, I: [], old: 1 })), room = H.reduce((q, h) => q + cap(20), 0) + PAT * 2 - (D.n + D.plow.length * .6) - SPARE; for (const h of H) { h.u = clamp(room / N + r.span(-.2, .2), .3, 1.7); this.H.push(h); } }
    // things that were out on the walk before it snowed
    const N = first ? 2 : r.int(2, 3); this.I = r.mix(THINGS).slice(0, N).map((id, i) => ({ id, y: Math.round((i + r.span(.25, .75)) / N * full * ST) }));
  }
  say(k, ...a) { this.ev.push([k, ...a]); }
  left() { return this.a.reduce((q, b) => q + b, 0); }
  // the shovel's edge goes from y0 up to y1 and takes what's there, till it's full. Gives back where it stopped
  dig(y0, y1) {
    let e = y1; for (let i = Math.floor((y0 - .01) / ST); i >= 0 && (i + 1) * ST > y1; i--) { if (i >= this.k || this.a[i] <= .004) continue; const room = 1 - this.L; if (room < .02) { e = Math.min(y0, (i + 1) * ST); break; } const g = Math.min(room, this.a[i]); this.a[i] -= g; this.L += g; if (this.a[i] < .004) this.a[i] = 0; if (this.L >= .98) { this.L = 1; this.say('full'); e = Math.min(y0, this.a[i] ? (i + 1) * ST : i * ST); break; } }
    if (this.L > LO) for (const q of this.I.filter(q => q.y >= e && q.y <= y0 + 2)) { this.I.splice(this.I.indexOf(q), 1); this.on.push(q.id); this.found++; this.say('found', q.id); } return e;
  }
  // which heap a throw would land on
  heap(s, d, y, m = 19) { let b = null; for (const h of this.H) { if (h.s !== s) continue; const q = Math.hypot((h.d - d) * .8, h.y - y); if (q < m) { m = q; b = h; } } return b; }
  where(s, d, y) { if (this.car && this.car.s === s && Math.abs(y - this.car.y) < this.car.h + 3 && d > 3) return 'car'; if (this.B.some(b => b.s === s && y > b.a - 4 && y < b.b + 4 && d > 6)) return 'bush'; if (this.nb === s && d > NB - 11 /* any of it landing there counts */) return 'nb'; return 'lawn'; }
  holds(h) { return cap(h.d) + (h.pk || 0); }
  // how close a heap is to sliding. At 1 it goes
  near(h) { return h.go != null ? 1.15 : h.u / this.holds(h); }
  // what a throw would do. Nothing is changed by asking
  look(s, want, y, L = this.L) { const d = clamp(want, 5, reach(L)), at = this.where(s, d, y), h = at === 'lawn' ? this.heap(s, d, y) : null, R = { s, d, y: clamp(y, 6, this.len - 4), at, h, bad: at !== 'lawn' }; if (at === 'lawn') { const u = (h ? h.u : 0) + L, D = h ? (h.d * h.u + d * L) / u : d; R.u = u; R.D = D; R.f = u / (cap(D) + (h ? h.pk || 0 : 0)); R.slide = R.f > 1; R.road = R.y > this.len - NEARROAD; } return R; }
  toss(s, want, y) { if (this.L < LO || this.phase !== 'work') return false; const R = this.look(s, want, y); this.throws++; this.fly.push({ ...R, L: this.L, on: this.on, t: 0, T: .34 + R.d * .008 }); this.L = 0; this.on = []; this.say('throw', s); return true; }
  // an empty shovel pats a heap down, so it holds more
  patted(s, y) { let b = null, m = 26; for (const h of this.H) if (h.s === s && Math.abs(h.y - y) < m) { m = Math.abs(h.y - y); b = h; } return b; }
  pat(h) { if (!h || this.phase !== 'work' || !this.H.includes(h)) return false; if ((h.pk || 0) >= FIRM - .01) { this.say('firm', h); return true; } h.pk = Math.min(FIRM, (h.pk || 0) + PAT); if (h.go != null && h.u <= this.holds(h)) h.go = null; h.hit = .4; this.pats++; this.say('pat', h); return true; }
  land(f) {
    if (f.at === 'car') { this.car.on += f.L; this.onCar += f.L; this.car.I = (this.car.I || []).concat(f.on); this.say('car', f); return; } if (f.at === 'nb') { this.onNb += f.L; (this.NB1 = this.NB1 || []).push({ y: f.y, u: f.L, I: f.on }); this.say('nb', f); return; }
    if (f.at === 'bush') { this.onBush += f.L; this.B.find(b => b.s === f.s && f.y > b.a - 4 && f.y < b.b + 4).on.push({ y: f.y, u: f.L, I: f.on }); this.say('bush', f); return; }
    let h = this.heap(f.s, f.d, f.y); if (h) { const u = h.u + f.L; h.d = (h.d * h.u + f.d * f.L) / u; h.y = (h.y * h.u + f.y * f.L) / u; h.u = u; } else { h = { s: f.s, d: f.d, y: f.y, u: f.L, go: null, I: [] }; this.H.push(h); } h.I.push(...f.on); h.hit = .4; const big = !h.big && h.u >= BIG; this.say('land', f, h); if (h.u > this.holds(h) && h.go == null) { h.go = .95; this.say('lean', h); } else if (big) { h.big = 1; this.say('big', h); }
  }
  back(y, u, w = 9) { const I = []; for (let i = 0; i < this.k; i++) if (Math.abs(i * ST + 1 - y) < w) I.push(i); for (const i of I) this.a[i] += u / I.length; }
  step(dt) {
    this.t += dt; if (this.phase !== 'work') return; for (let i = 0; i < this.k; i++) if (this.a[i] && this.a[i] < .025) this.a[i] = 0; /* a dusting nobody could pick up isn't left lying there */ for (const f of this.fly) { f.t += dt; if (f.t >= f.T) { f.done = 1; this.land(f); } } this.fly = this.fly.filter(f => !f.done);
    for (const h of this.H) { if (h.hit > 0) h.hit -= dt; if (h.go != null && (h.go -= dt) <= 0) { h.go = null; const keep = this.holds(h) * .7, u = Math.max(.3, h.u - keep); h.u -= u; h.big = 0; h.slid = 1.1; this.slides++; this.back(h.y, u); this.say('slide', h, u); } if (h.slid > 0) h.slid -= dt; }
    // the plow: its light first, then the plow, and halfway across it leaves some on the walk. More if there was a heap by the road
    for (const p of this.P) { if (!p.st && (this.t > p.t || (p === this.P.find(q => q.st < 3) && this.left() < .3 && this.t > 4 && !this.fly.length && this.L < LO))) { p.st = 1; p.w = 3.2; this.say('light', p); } else if (p.st === 1 && (p.w -= dt) <= 0) { p.st = 2; p.x = 0; this.say('plow', p); } else if (p.st === 2) { p.x += dt / 2.3; if (p.x > .5 && !p.hit) { p.hit = 1; let u = .6; for (const h of this.H) if (h.y > this.len - NEARROAD) { const g = h.u * .7; u += g; h.u -= g; h.big = 0; } for (const h of this.H) if (h.u <= .15) for (const id of h.I) this.I.push({ id, y: this.len - 8 }); this.H = this.H.filter(h => h.u > .15); this.back(this.len - 5, u, 8 + u * 4); this.say('ridge', u); } if (p.x >= 1) p.st = 3; } }
    const g = this.t / this.time; if (this.stage < 1 && g > .5) { this.stage = 1; this.say('hall'); } if (this.stage < 2 && g > .8) { this.stage = 2; this.say('coat'); } if (g >= 1 || (this.P.every(p => p.st === 3) && !this.fly.length && !this.H.some(h => h.go != null) && this.L < LO && this.left() < .12)) this.out();
  }
  out() { for (const f of this.fly) this.land(f); this.fly = []; for (const h of this.H) h.go = null; this.phase = 'out'; this.early = this.t < this.time; this.rest = this.left(); this.stage = 3; this.say('door'); }
  // every heap still standing is a snowman by the time they've gone by. 0 small, 1 medium, 2 a giant
  size(h) { return h.u >= BIG ? 2 : h.u >= MID ? 1 : 0; }
  men() { return this.H.filter(h => h.u >= .45); }
  done() { this.over = true; this.phase = 'over'; this.say('over'); }
  score() {
    const left = this.phase === 'work' ? this.left() : this.rest, nc = left >= .3, q = clamp(Math.round(100 - (nc ? 18 + left * 14 : 0) - this.slides * 14 - other(this.onCar + this.onNb + this.onBush)), 0, 100), pc = clamp(Math.floor((1 - left / this.n0) * 100), 0, 100), M = this.men(), big = M.filter(h => this.size(h) === 2).length, N = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
    const rows = [['Walk clear', nc ? (pc > 85 ? 'Nearly all' : pc > 60 ? 'Most of it' : pc > 30 ? 'Some of it' : 'Not so much') : 'All of it'], ['Slid back', this.slides ? (this.slides === 1 ? 'One pile' : this.slides === 2 ? 'Two piles' : 'A few piles') : 'Nothing']]; if (this.onCar > .1) rows.push(['The car', this.onCar > 1.5 ? "It's under there" : 'Got some on it']); if (this.onNb > .1) rows.push(['Next door', 'Got some of yours']); if (this.onBush > .1) rows.push(['The bushes', 'Got some on them']); rows.push(big ? ['The giant', "They're keeping that one"] : ['Snowmen', N[M.length] || 'Lots']);
    return { mistakes: this.slides + (nc ? 1 : 0) + (this.onCar > .1 ? 1 : 0) + (this.onNb > .1 ? 1 : 0) + (this.onBush > .1 ? 1 : 0), q, marks: { left, notclear: nc, slides: this.slides, car: this.onCar, nb: this.onNb, bush: this.onBush, throws: this.throws, pats: this.pats, giant: big, men: M.length, found: this.found, t: this.t, early: this.early }, rows };
  }
}
