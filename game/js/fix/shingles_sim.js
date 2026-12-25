// Shingles, the game itself with no pictures. Laying one is quick, nailing it is slow, and the wind keeps coming back. Anything not nailed and not under your thumb goes with it. A rain cloud crosses the sky. When it's all the way over, you're done, finished or not. What's nailed stays nailed.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('shingles', 'assets/fix/shingles');
export const WIDE = 22, PITCH = 16;      // how far apart they are, in art pixels
// taps: hammer hits for one shingle. hold: how many loose ones a flat thumb keeps down. warn: seconds from the first leaf to the first one lifting
export const HAND = [{ taps: 2, hold: 2, warn: 2.2 }, { taps: 2, hold: 3, warn: 2.4 }, { taps: 1, hold: 3, warn: 2.9 }];
const BLOW = 1.25, FETCH = .62, SWING = .24, SPARE = 3;
// rows from the bottom up. #: one to do. v: the vent. c: the chimney, two rows high. A dot is old roof
const ROOFS = [['#####', ['###..', '..###', '.###.']], ['#####', ['#v###', '##v##', '###v#']], ['#####', ['#c###', '###c#'], { '#c###': '.c.##', '###c#': '##.c.' }]];
const EACH = [3.65, 3.2, 3.1], CALM = [[4.2, 6.4], [3.6, 5.8], [3.2, 5.2]];      // seconds of dry weather for every shingle, and of quiet between gusts

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.kit = o.kit; this.hand = HAND[o.kit]; this.warn = first ? 3 : this.hand.warn; this.t = 0; this.ev = []; this.over = false; this.phase = 'work';
    const R = first ? ['#####'] : [ROOFS[lv][0], r.pick(ROOFS[lv][1])]; if (R[1] && ROOFS[lv][2]) R.push(ROOFS[lv][2][R[1]]); this.rows = R; this.S = []; R.forEach((s, y) => [...s].forEach((k, x) => { if (k === '#') this.S.push({ i: this.S.length, r: y, c: x, x: x * WIDE + (y % 2 ? 7 : 0) + WIDE / 2, y: -y * PITCH - PITCH / 2, st: 0, up: 0, tune: r.int(0, 2) }); }));
    this.N = this.S.length; this.stack = this.N + SPARE; this.lost = 0; this.dir = r.pick([-1, 1]); this.wind = 'calm'; this.gusts = 0; this.w = first ? 7 : r.span(...CALM[lv]); this.time = first ? 37 : this.N * EACH[lv] + 2; this.clock = 0; this.thumb = null; this.carry = false; this.fly = []; this.hit = null; this.out = 0; this.pend = null; this.junk = null;
  }
  say(...e) { this.ev.push(e); }
  // st: 0 empty, 1 on the way, 2 loose, 3 one nail in, 4 nailed
  loose() { return this.S.filter(s => s.st === 2 || s.st === 3); }
  next() { return this.S.find(s => s.st === 0); }
  take() { if (this.phase !== 'work' || this.carry || this.stack < 1) return false; this.carry = true; this.say('take'); return true; }
  // let go of the one in your hand. Not while it's blowing: it goes back on the pile
  put(ok) { if (!this.carry) return; this.carry = false; const s = this.next(); if (!ok || !s || this.phase !== 'work') { this.say('back'); return; } if (this.wind === 'blow') { this.say('blown'); return; } this.stack--; s.st = 1; this.out = 0; this.fly.push({ s, t: .2 }); this.say('lay', s.i); }
  // the thumb on the roof: it's a hammer hit on the one under it, and it keeps the nearest loose ones down for as long as it stays
  press(x, y) { this.thumb = { x, y }; const s = this.near(x, y, 16); if (!s || this.phase !== 'work' || this.wind === 'blow') return s; if (this.hit) this.pend = s; else this.swing(s); return s; }
  slide(x, y) { if (this.thumb) { this.thumb.x = x; this.thumb.y = y; } }
  lift() { this.thumb = null; }
  near(x, y, d) { let b = null, e = d; for (const s of this.loose()) { const q = Math.hypot(x - s.x, y - s.y); if (q < e) { e = q; b = s; } } return b; }
  swing(s) { const t = SWING + (this.out ? 0 : FETCH); this.hit = { s, t, all: t }; if (!this.out) this.say('fetch', s.i); this.out = 1; }
  held() { const T = this.thumb; if (!T) return []; return this.loose().map(s => [Math.hypot(T.x - s.x, T.y - s.y), s]).filter(q => q[0] < 34).sort((a, b) => a[0] - b[0]).slice(0, this.hand.hold).map(q => q[1]); }
  // the wind gets to them one after another, from the side it comes from
  order() { return this.loose().sort((a, b) => (a.x - b.x) * this.dir || a.r - b.r); }
  gust() { this.wind = 'rise'; this.w = this.warn; this.gusts++; this.small = this.first && this.gusts === 1; if (this.small) this.w = 3.4; if (this.level === 2 && !this.first && this.gusts > 1 && this.r() < .5) this.dir = -this.dir; this.say('rise'); }
  step(dt) {
    if (this.over) return; this.t += dt; if (this.phase === 'rain') { this.rt += dt; if (this.rt > 3.2) { this.over = true; this.say('over'); } return; }
    this.fly = this.fly.filter(f => { if ((f.t -= dt) > 0) return true; f.s.st = 2; this.say('down', f.s.i); return false; });
    if (this.hit) { const h = this.hit; if (h.s.st !== 2 && h.s.st !== 3) this.hit = null; else if ((h.t -= dt) <= 0) { this.hit = null; h.s.st = this.hand.taps === 1 ? 4 : h.s.st + 1; this.say(h.s.st === 4 ? 'nailed' : 'half', h.s.i); const s = this.pend; this.pend = null; if (s && (s.st === 2 || s.st === 3)) this.swing(s); } }
    const c0 = this.clock; this.clock = Math.min(this.time, c0 + dt); if (c0 < this.time * .78 && this.clock >= this.time * .78) this.say('soon');
    this.w -= dt; const H = this.held();
    if (this.wind === 'calm') { if (this.w <= 0) this.gust(); }
    else if (this.wind === 'rise') { const k = 1 - this.w / (this.small ? 3.4 : this.warn); this.order().forEach((s, n) => { s.up = H.includes(s) ? 0 : k > .45 + n * .05 ? 1 : 0; }); if (this.w <= 0) { this.wind = 'blow'; this.w = this.small ? 2 : BLOW; this.hit = this.pend = null; if (this.carry) { this.carry = false; this.say('blown'); } this.say('blow'); this.order().forEach((s, n) => { s.go = .16 + n * .13; }); } }
    else { for (const s of this.loose()) { if (H.includes(s)) { s.up = 0; s.go = Math.max(s.go || 0, .12); continue; } s.up = 2; if (this.small) { s.up = 1; continue; } s.go = (s.go == null ? .2 : s.go) - dt; if (s.go <= 0) { s.st = 0; s.up = 0; this.lost++; this.say('gone', s.i); } }
      if (this.w <= 0) { for (const s of this.S) s.up = 0; this.wind = 'calm'; this.w = this.r.span(...CALM[this.level]); this.say('calm', null, this.small); if (!this.first && this.gusts === 2) { this.junk = this.r.pick(['kite', 'boot', 'chair']); this.say('junk'); } if (this.lost && this.level > 0 && this.bt == null) this.bt = 1.4; } }
    if (this.bt > 0 && (this.bt -= dt) <= 0) { this.stack++; this.say('back1'); }
    const dry = this.stack < 1 && !this.carry && !(this.bt > 0); if (this.wind !== 'blow' && (this.clock >= this.time || this.S.every(s => s.st === 4 || (s.st === 0 && dry)))) this.end();
  }
  end() { this.sk = this.clock / this.time; this.late = this.clock >= this.time; this.phase = 'rain'; this.rt = 0; this.thumb = null; this.carry = false; for (const s of this.S) { s.up = 0; if (s.st === 1) s.st = 2; } this.say('rain'); }
  sky() { return this.phase === 'rain' ? this.sk + (1 - this.sk) * clamp(this.rt / .7, 0, 1) : clamp(this.clock / this.time, 0, 1); }
  score() {
    const on = this.S.filter(s => s.st === 4).length, miss = this.N - on, nails = this.S.reduce((a, s) => a + (s.st === 4 ? 2 : s.st === 3 ? 1 : 0), 0), loose = this.loose().length, each = 100 / this.N;
    return { mistakes: this.lost + miss, q: clamp(Math.round(100 - miss * each * 1.35 - this.lost * 7), 0, 100), marks: { lost: this.lost, miss, loose }, rows: [['Shingles on', `${on} of ${this.N}`], ['Lost to the wind', this.lost ? String(this.lost) : 'None'], ['Nails', nails === this.N * 2 ? 'All in' : `${nails} of ${this.N * 2}`]] };
  }
}
