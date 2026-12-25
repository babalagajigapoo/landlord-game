// Sticky Door, the game itself with no pictures: how much too thick the edge is at each spot, what a pass of the plane takes off, and whether the door shuts.
// b[i]: more than 0 it rubs there, less than 0 there's a gap. Each pass down takes one layer off
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
export const N = 14, RUB = .3, FREE = 4;      // spots down the edge, how much still rubs, and how many tries before the frame starts to suffer
const LV = [{ humps: 1, high: [2, 3], gap: 1.15 }, { humps: 2, high: [2, 3], gap: .9 }, { humps: 3, high: [2, 4], gap: .85 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), q = this.q = LV[L]; this.first = !!o.first; this.t = 0; this.ev = []; this.over = false; this.open = 1; this.v = 0; this.tries = 0; this.passes = 0; this.held = false; this.mark = Array(N).fill(0); this.b = Array.from({ length: N }, () => r.span(-.25, .1));
    const at = q.humps === 1 ? [r.int(3, 9)] : q.humps === 2 ? [r.int(1, 3), r.int(8, 11)] : [r.int(0, 1), r.int(5, 7), r.int(10, 12)]; for (const a of at) { const w = r.int(L ? 1 : 2, L === 2 ? 2 : 3), h = r.int(...q.high); for (let i = a; i < Math.min(N, a + w); i++) this.b[i] = h - (L && i > a && r() < .5 ? 1 : 0) + r.span(-.15, .1); }
    this.was = this.b.slice(); this.cut = Array(N).fill(0);
  }
  say(...e) { this.ev.push(e); }
  most() { return Math.max(...this.b); }
  stops() { return this.most() > RUB ? clamp(this.most() * .055, .03, .25) : 0; }      // how far from shut it gets
  // the plane goes from one place to another, in spots. Only the way down cuts
  plane(a, z) { if (this.over || this.open < .9) return; for (let i = 0; i < N; i++) if (a < i + .5 && z >= i + .5) { this.b[i] -= 1; this.cut[i]++; this.mark[i] = 0; this.say('cut', i); } }
  swing(o) { if (this.over) return; const s = this.stops(), was = this.open; this.open = clamp(o, s, 1); if (o <= s + .001 && was > s + .001) this.hit(); }
  hit() { this.tries++; if (this.stops() === 0) { this.open = 0; this.over = true; this.say('shut'); return; } this.b.forEach((b, i) => { this.mark[i] = b > RUB ? Math.min(3, Math.round(b)) : 0; }); this.say('rub', this.most()); if (this.tries > FREE) this.say('chew'); }
  step(dt) { if (this.over) return; this.t += dt; if (!this.held && this.open < 1) this.open = Math.min(1, this.open + dt * 2.6); if (this.t > 60) { this.over = true; this.say('quit'); } }
  chew() { return Math.max(0, this.tries - (this.open === 0 ? 1 : 0) - FREE); }
  light(i) { return this.b[i] < -this.q.gap; }
  score() {
    const shut = this.open === 0, g = this.b.filter((_, i) => this.light(i)).length, deep = this.b.reduce((a, b, i) => a + (this.light(i) ? Math.max(0, -b - this.q.gap - 1) : 0), 0); let q = 100 - g * 13 - deep * 5 - this.chew() * 8; if (shut) q = Math.max(q, 26); else q = Math.min(q, 18, 6 + this.passes); return done(q, this.level, 'The door', [['Shuts', shut ? 'Yes' : 'Still sticks'], ['Light coming through', g ? g + (g > 1 ? ' spots' : ' spot') : 'None'], ['Tries', this.tries + (this.chew() ? ', and the frame shows it' : '')]], g + (this.chew() ? 1 : 0), { marks: { shut, gap: g > 0, clean: shut && !g } });
  }
}
