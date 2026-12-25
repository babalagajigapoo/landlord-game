// Clogged Toilet, the game itself with no pictures: how far down the plunger is, how well it's sealed, how high the water is, and how loose the clog is.
// p: 0 up in the air, 1 as far down as it goes. The cup touches at TOUCH. Clean water only
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
export const TOUCH = .34, SLOW = [1.55, 1.42, 1.38], HARD = 2.6;      // how fast is too fast on the way down, and how fast is hard enough on the way up (whole plunges a second)
export const THINGS = { duck: 'A rubber duck', remote: 'The TV remote', spoon: 'A spoon', sponge: 'A sponge', glasses: 'Somebody\'s glasses', potato: 'A potato' };
// need: perfect plunges, if it never slid. slip: how much of every pull it slides back down again
const LV = [{ need: 8.2, start: .4, up: .2, dry: .085, slip: .28 }, { need: 8.6, start: .44, up: .22, dry: .084, slip: .3 }, { need: 9, start: .48, up: .24, dry: .083, slip: .32 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), q = this.q = Object.assign({}, LV[L]); this.first = !!o.first; this.back = 0;
    this.t = 0; this.ev = []; this.over = false; this.p = 0; this.want = 0; this.v = 0; this.seal = 0; this.loose = 0; this.water = q.start; this.spills = 0; this.splashes = 0; this.plunges = 0; this.held = false; this.thing = r.pick(Object.keys(THINGS)); this.out = false; this.fast = 0; this.pull = 0; this.slop = false;
  }
  say(...e) { this.ev.push(e); }
  set(p) { this.want = clamp(p, 0, 1); }
  // how high the water really stands: the plunger pushes some of it out of the way
  high() { return this.water + (this.p > TOUCH ? (this.p - TOUCH) * .16 : 0); }
  step(dt) {
    if (this.over) return; this.t += dt; const was = this.p; this.p += (this.want - this.p) * Math.min(1, dt * 34); const v = this.v = (this.p - was) / dt; if (this.out) return;
    if (this.p > TOUCH) {
      if (v > .05) {
        if (was <= TOUCH) this.say('touch'); this.fast = v > SLOW[this.level] ? this.fast + dt : Math.max(0, this.fast - dt);
        if (this.fast > .07 && !this.slop) { this.slop = true; this.splashes++; this.back += .035; this.seal *= .25; this.water += .07; this.say('splash', v); }      // shoved down fast: it burps, and slops water up the side
        else if (!this.slop) this.seal = clamp(Math.max(this.seal, (this.p - TOUCH) / (.94 - TOUCH)), 0, 1);
      }
      if (v < -.2) this.pull = Math.max(this.pull, -v);
    }
    if (v < 0 && this.p < .62 && this.seal > .12) {      // coming up: a hard pull takes the clog with it, a gentle one only lets the air back in
      const k = clamp((this.pull - 1) / (HARD - 1), 0, 1), got = this.seal * k; this.plunges++; this.loose = Math.min(1, this.loose + got / this.q.need); this.back = got / this.q.need * this.q.slip; this.water += this.q.up * (.35 + .65 * k) * (.4 + .6 * this.seal) * (1 + .5 * this.loose); this.say('pull', got, k, this.seal); this.seal = 0; this.pull = 0; if (this.loose >= .999) { this.out = true; this.say('out', this.thing); return; }
    }
    if (this.back > 0) { const d = Math.min(this.back, dt * .09); this.back -= d; this.loose = Math.max(0, this.loose - d); }      // it's heavy and it's wet: it slides back down a bit
    if (this.p < TOUCH - .02) { this.seal = 0; this.pull = 0; this.slop = false; this.fast = 0; }
    this.water = Math.max(.2, this.water - this.q.dry * dt * (this.water > .5 ? 1.25 : 1)); if (this.high() >= 1) { this.spills++; this.water = .72 - (this.p > TOUCH ? .1 : 0); this.say('spill', this.spills); if (this.spills >= (this.level > 1 ? 3 : 4)) { this.over = true; this.say('flood'); } }
    if (this.t > 85) { this.over = true; this.say('quit'); }
  }
  finish() { if (this.out) this.over = true; }
  score() { let q = 100 - this.spills * 20 - Math.min(48, this.splashes * 11); if (this.out) q = Math.max(q, 26); else q = Math.min(q, 4 + this.loose * 20); const n = (k, a) => k ? k + (k > 1 ? ' times' : ' time') : a; return done(q, this.level, 'The toilet', [['What was in there', this.out ? THINGS[this.thing] : 'Still in there'], ['Went over the top', n(this.spills, 'Never')], ['Pushed too fast', n(this.splashes, 'Never')]], this.spills + this.splashes, { marks: { out: this.out, wet: this.spills > 0, dry: !this.spills, stuck: !this.out } }); }
}
