// Fence, the game itself with no pictures. A heavy driver drops on a post until the top of it meets the string. The higher you lift it the further the post goes, and how far depends on the ground. Too high is easy to fix. Too low stays too low.
// Lengths are art pixels. up: how far the top of a post still is above the string. Under 0 it's too low
import { clamp, dice, sheet, data } from './frame.js';
export const load = () => sheet('fence', 'assets/fix/fence');
export const HIGH = 34, LEAST = 5, NEAR = 1.25;      // how high the driver goes, how high it has to be to count, and how close to the string is right
// go: how far a drop from the very top sends it. up: how much there is to do. chew: this many hits split the top. The hit before that it cracks, says so, and costs nothing
export const GROUND = { soft: { go: [13.5, 17], up: [21, 25], chew: 4 }, clay: { go: [7, 9], up: [14, 18], chew: 5 }, rock: { go: [2.3, 3], up: [6, 8], chew: 6 } };
// wob: how much the driver sways in your hands. blind: the ground that shows no band. catches: hits a round that can't go under the string
export const HAND = [{ wob: 5, blind: 'clay' }, { wob: 3.4 }, { wob: 2, catches: 1 }];
const LEVELS = [['soft', 'clay', 'soft'], ['soft', 'rock', 'clay', 'soft'], ['clay', 'soft', 'rock', 'clay']];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.kit = o.kit; this.hand = first ? { ...HAND[o.kit], wob: .8 } : HAND[o.kit]; this.t = 0; this.ev = []; this.over = false; this.phase = 'work';
    const K = first ? ['soft', 'soft'] : r.mix(LEVELS[lv].slice()); this.slope = lv === 2 ? r.pick([-1, 1]) * r.span(3, 5) : 0;      // how much further down the string is at every next post
    this.P = K.map((g, i) => { const G = GROUND[g]; return { i, g, up: r.span(...G.up), go: r.span(...G.go), n: 0, last: null, res: null, drop: this.slope * (i - (K.length - 1) / 2) }; }); for (const p of this.P) p.up0 = p.up;
    this.i = 0; this.lift = 0; this.held = false; this.fall = 0; this.catches = this.hand.catches || 0; this.wait = 0; this.sway = r() * 9; this.hist = [];
  }
  say(...e) { this.ev.push(e); }
  get p() { return this.P[this.i]; }
  // how far this post goes down for a drop from h. It gets harder the deeper it is
  depth(p, h) { return Math.max(.3, p.go * Math.pow(h / HIGH, 1.35) * (1 - .18 * (1 - clamp(p.up / p.up0, 0, 1)))); }
  // how high to lift it for a post to go down d
  lifted(p, d) { return HIGH * Math.pow(clamp(d / this.depth(p, HIGH), 0, 1), 1 / 1.35); }
  high() { return clamp(this.lift + Math.sin(this.sway) * this.hand.wob * clamp(this.lift / 14, 0, 1), 0, HIGH); }      // how high it really is right now, sway and all
  band() { const p = this.p, h = this.high(); return !this.held || h < LEAST || p.last == null || this.hand.blind === p.g ? null : this.depth(p, h); }
  grab() { if (this.phase !== 'work' || this.fall || this.wait > 0) return false; this.held = true; this.lift = 0; this.hist = []; return true; }
  pull(d) { if (this.held) { const a = this.lift; this.lift = clamp(this.lift + d, 0, HIGH); if (this.lift === HIGH && a < HIGH) this.say('top'); } }
  // letting go. A thumb often slides a little as it comes off, so it counts from a moment before
  let(lost) { if (!this.held) return; const a = this.hist.length > 3 ? this.hist[this.hist.length - 4] : this.lift, h0 = Math.abs(a - this.lift) < 3 ? a : this.lift; this.lift = h0; const h = this.high(); this.held = false; if (lost || h < LEAST) { this.lift = 0; this.say('down'); return; } this.fall = 1; this.from = this.lift = h; this.v = 0; }
  hit() {
    const p = this.p, h = this.from; let d = this.depth(p, h); this.fall = 0; this.lift = 0; p.n++; if (p.up - d < -NEAR && this.catches > 0) { d = p.up; this.catches--; p.caught = 1; this.say('caught', p.i); } p.up -= d; p.last = { h, d }; this.say('hit', p.i, h / HIGH, d); const K = GROUND[p.g].chew, end = p.up <= NEAR; if (!end && p.n === K - 1) this.say('crack', p.i); else if (p.n === K) this.say('split', p.i);
    if (end) { p.res = p.up < -NEAR ? 'low' : 'good'; this.say(p.res, p.i); this.wait = .85; } else this.wait = .12;
  }
  step(dt) {
    if (this.over) return; this.t += dt; this.sway += dt * 4.6; if (this.held) { this.hist.push(this.lift); if (this.hist.length > 12) this.hist.shift(); }
    if (this.fall) { this.v += 900 * dt; this.lift -= this.v * dt; if (this.lift <= 0) this.hit(); }
    if (this.wait > 0 && (this.wait -= dt) <= 0) { this.wait = 0; if (this.p.res) { if (this.i < this.P.length - 1) { this.i++; this.wait = .55; this.say('next', this.i); } else { this.phase = 'boards'; this.bt = 0; this.say('boards'); } } }
    if (this.phase === 'boards') { this.bt += dt; if (this.bt > 3.4) { this.over = true; this.say('over'); } }
  }
  cracked(p) { return p.n >= GROUND[p.g].chew - 1; }
  chewed(p) { return Math.max(0, p.n - GROUND[p.g].chew + 1); }
  score() {
    const D = this.P.filter(p => p.res), low = D.filter(p => p.res === 'low'), good = D.length - low.length, all = this.P.map(p => p.res ? p.up : 0), sway = Math.max(...all) - Math.min(...all), split = D.filter(p => this.chewed(p) > 0), chew = split.length, worn = split.reduce((a, p) => a + 8 + Math.min(4, (this.chewed(p) - 1) * 2), 0), off = low.reduce((a, p) => a + 14 + Math.min(14, (-p.up - NEAR) * 3), 0);
    const got = D.filter(p => p.caught).length;
    return { mistakes: low.length + got + (chew > 1 ? 1 : 0), q: clamp(Math.round(100 - off - got * 17 - worn - (this.P.length - D.length) * 25), 0, 100), marks: { low: low.length, wavy: sway > 3.4 ? 1 : 0, chew, sway: +sway.toFixed(1) }, rows: [['Posts at the string', `${good} of ${this.P.length}`], ['Too low', low.length ? String(low.length) : got ? 'One caught' : 'None'], chew ? ['Split tops', String(chew)] : ['The fence', sway <= 2.4 ? 'Straight' : sway <= 5 ? 'A bit of both' : 'Wavy']] };
  }
}
