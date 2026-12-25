// Humming Fridge, the game itself with no pictures: four feet, which way it leans, how hard it shakes, how far it has walked, and what's sliding around on top.
// f[0..3]: how far out each foot is, -1 to 1: front left, front right, back left, back right. The bubble goes to the high side
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
const LV = [{ ring: .19, uneven: .55, walk: .16, slip: .5, rock: 9, creep: 0, stay: 3.6, kicks: [.3, .7] }, { ring: .13, uneven: .75, walk: .26, slip: 1.35, rock: .3, creep: 0, stay: 3, kicks: [.25, .65] }, { ring: .11, uneven: .85, walk: .28, slip: 1, rock: .24, creep: .05, stay: 3.4, kicks: [.2, .5, .8] }];
export const TOPS = ['cereal', 'plant', 'bowl', 'radio', 'cookies'];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2), q = this.q = LV[L]; this.first = !!o.first; this.t = 0; this.ev = []; this.over = false; this.pos = 0; this.vp = 0; this.bumps = 0; this.fell = 0; this.ok = 0; this.kick = 0; this.walked = 0; this.touched = false; this.f = [0, 0, 0, 0];
    for (let i = 0; i < 80; i++) { this.f = [0, 1, 2, 3].map(k => (L || k < 2 ? r.span(-q.uneven, q.uneven) : 0)); const m = Math.hypot(...this.tilt()); if (m > (L ? .5 : .42) && m < .85 && this.rock() > (L ? .35 : 0)) break; }
    this.top = r.mix(TOPS).slice(0, 3).map((id, i) => ({ id, x: [-.55, 0, .55][i] + r.span(-.06, .06), v: 0, out: false }));
  }
  say(...e) { this.ev.push(e); }
  tilt() { const f = this.f; return [(f[1] + f[3] - f[0] - f[2]) / 2, (f[2] + f[3] - f[0] - f[1]) / 2]; }      // more than 0: the right side is high, the back is high
  rock() { const f = this.f; return Math.abs(f[0] + f[3] - f[1] - f[2]) / 2; }      // one foot that isn't touching the floor
  loose() { const f = this.f, k = f[0] + f[3] - f[1] - f[2]; return k > 0 ? (f[1] < f[2] ? 1 : 2) : (f[0] < f[3] ? 0 : 3); }      // which one
  shaking() { return clamp(Math.hypot(...this.tilt()) * 1.3 + (this.rock() > this.q.rock ? .25 : 0), 0, 1); }
  level_() { return Math.hypot(...this.tilt()) < this.q.ring && this.rock() < this.q.rock; }
  turn(i, d) { if (this.over) return; const was = this.f[i]; this.f[i] = clamp(was + d, -1, 1); this.touched = true; if (this.f[i] === was && d) this.say('stop', i); }
  step(dt) {
    if (this.over) return; this.t += dt; const [x] = this.tilt(), sh = this.shaking(), go = this.touched || this.t > 2.5; if (this.q.creep && go && !this.level_()) { const i = this.crept == null ? (this.crept = this.r.int(0, 3)) : this.crept; if (this.held !== i) this.f[i] = clamp(this.f[i] - this.q.creep * dt, -1, 1); }      // the worst stage: one foot's stripped and works its way back in while it shakes
    if (go) { const v = -clamp(x * 1.6, -1, 1) * sh * this.q.walk; this.pos += v * dt; this.walked += Math.abs(v) * dt; if (Math.abs(this.pos) >= 1) { const side = Math.sign(this.pos); this.pos = side * .55; this.bumps++; this.say('bump', side); for (const o of this.top) if (!o.out) o.v += side * .5; } }
    for (const o of this.top) { if (o.out) continue; const a = -x * this.q.slip; o.v += a * dt * (go ? 1 : 0); if (Math.abs(x) < .12) o.v *= Math.pow(.02, dt); o.v = clamp(o.v * Math.pow(.35, dt), -.8, .8); o.x += o.v * dt; if (Math.abs(o.x) > 1) { o.out = true; this.fell++; this.say('fall', o.id, Math.sign(o.x)); } }
    if (this.level_() && this.touched) { this.ok += dt; if (this.kick < this.q.kicks.length && this.ok > this.q.kicks[this.kick] * this.q.stay) this.jump(); if (this.ok >= this.q.stay) { this.over = true; this.say('level'); } } if (this.t > 60) { this.over = true; this.say('quit'); }
  }
  // the motor kicks on, and one foot (two at the worst) jumps
  jump() { this.kick++; const r = this.r, n = this.level === 2 ? 2 : 1; for (const i of r.mix([0, 1, 2, 3]).slice(0, n)) { const d = r.span(.4, .6) * (this.f[i] > .3 ? -1 : this.f[i] < -.3 ? 1 : r.pick([-1, 1])) * (this.level ? 1 : .8); this.f[i] = clamp(this.f[i] + d, -1, 1); } this.say('kick', this.kick); }
  score() {
    const good = this.ok >= this.q.stay; let q = 100 - this.fell * 17 - this.bumps * 14; if (good) q = Math.max(q, 26); else q = Math.min(q, 6 + 14 * (1 - this.shaking())); const n = (k, a, b, z) => k ? k + ' ' + (k > 1 ? b : a) : z;
    return done(q, this.level, 'The fridge', [['The bubble', good ? 'In the middle' : 'Off to one side'], ['Fell off the top', n(this.fell, 'thing', 'things', 'Nothing')], ['Walked into something', n(this.bumps, 'time', 'times', 'Never')]], this.fell + this.bumps, { marks: { fell: this.fell > 0, bump: this.bumps > 0, level: good, one: this.fell === 1 } });
  }
}
