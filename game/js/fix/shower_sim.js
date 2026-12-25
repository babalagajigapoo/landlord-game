// Cold Shower, the game itself with no pictures: the broken knob comes off, the new one goes on, then hot and cold until it's right, and somebody flushes.
// The pipes won't make up their mind: every couple of seconds one side pushes harder. It knocks first, on the side it's coming from.
// h, c: how far open each side is, 0 to 1. Turning left opens, turning right closes, and both have a stop at each end. T: how warm the water is, .5 is just right
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
// swing: how far it goes either way. every: how long it stays put, shortest and longest. knock: how long before it goes that you hear it
const LV = [{ w: .08, need: 9, lag: .42, flush: [.55], cut: .5, swing: .5, every: [1.4, 2.3], knock: .55 }, { w: .074, need: 10, lag: .4, flush: [.35, .75], cut: .42, swing: .53, every: [1.3, 2.1], knock: .5 }, { w: .072, need: 10, lag: .38, flush: [.3, .68], cut: .4, swing: .56, every: [1.15, 1.9], knock: .45 }];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.q = LV[L]; this.first = !!o.first; this.t = 0; this.ev = []; this.over = false; this.ph = 'off'; this.a = 0; this.h = 0; this.c = 0; this.T = .3; this.fill = 0; this.hot = 0; this.cold = 0; this.started = false; this.flushT = 0; this.flushes = 0; this.free = 0; this.wrong = 0; this.mind = 0; this.to_ = 0; this.next = 1.2; this.knock = 0; this.swings = 0;
    this.H = r() < .6 ? r.span(1.35, 1.7) : r.span(.62, .76);      // how strong the hot side is against the cold. Never even, so both all the way open is never right
  }
  say(...e) { this.ev.push(e); }
  // d: turns, to the right is more than 0
  twist(which, d) {
    if (this.over) return; if (this.ph === 'off') { if (d > 0) { this.wrong += d; if (this.a <= 0 && this.wrong > .06) { this.wrong = 0; this.say('wrong'); } this.a = Math.max(0, this.a - d / 1.1); return; } this.a = Math.min(1, this.a - d / 1.1); if (this.a >= 1) { this.ph = 'on'; this.a = 0; this.say('loose'); } return; }
    if (this.ph === 'on') { this.a = clamp(this.a + d / 1.1, 0, 1); if (this.a >= 1) { this.ph = 'mix'; this.say('snug'); } return; }
    const was = this[which], v = clamp(was - d / .8, 0, 1); this[which] = v; if ((v === 0 || v === 1) && was !== v) this.say('stop', which, v); if (was === 0 && v > 0) this.say('water', which);
  }
  coldNow() { return this.c * (1 - (1 - this.q.cut) * this.dip()); }      // a flush takes most of the cold
  dip() { const f = this.flushT; return f <= 0 ? 0 : clamp(Math.min((4.6 - f) / .5, f / .9), 0, 1); }
  hot_() { return this.h * this.H * Math.exp(this.mind); }
  flow() { return this.h * this.H + this.coldNow(); }
  to() { const h = this.hot_(), f = h + this.coldNow(); return f < .05 ? null : h / f; }
  good() { return this.ph === 'mix' && this.flow() > .5 && Math.abs(this.T - .5) < this.q.w; }
  step(dt) {
    if (this.over) return; this.t += dt; if (this.ph !== 'mix') { if (this.t > 60) { this.over = true; this.say('quit'); } return; }
    // the pipes: it knocks on the side that's about to push, and then it pushes. Never twice the same way
    if (this.flow() > .5 || this.started) { this.next -= dt; if (this.next <= this.q.knock && !this.knock) { const d = this.to_ > 0 ? -1 : this.to_ < 0 ? 1 : this.r() < .5 ? -1 : 1; this.want = d * this.q.swing * this.r.span(.62, 1); this.knock = d; this.say('knock', d); } if (this.next <= 0) { this.to_ = this.want; this.knock = 0; this.next = this.r.span(...this.q.every); this.swings++; this.say('mind', Math.sign(this.to_)); } } this.mind += clamp(this.to_ - this.mind, -2.6 * dt, 2.6 * dt);
    const to = this.to(); this.T += ((to == null ? .3 : to) - this.T) * Math.min(1, dt / this.q.lag); if (this.flushT > 0) { this.flushT -= dt; if (this.flushT <= 0) this.say('refill'); }
    const g = this.good(); if (g !== this.was) { this.was = g; this.say(g ? 'in' : 'out', this.T); } if (g) { this.started = true; this.fill = Math.min(1, this.fill + dt / this.q.need); } else if (this.started) { if (this.T > .5) this.hot += dt; else this.cold += dt; }
    if (this.flushes < this.q.flush.length && this.fill > this.q.flush[this.flushes] && this.flushT <= 0) { this.flushes++; this.flushT = 4.6; this.say('flush', this.flushes); }
    if (this.fill >= 1) { this.over = true; this.say('done'); } else if (this.t > 60) { this.over = true; this.say('quit'); }
  }
  score() {
    const bad = Math.max(0, this.hot + this.cold - 1.5 - this.flushes * 1.2 - this.swings * .3), n = x => x < .5 ? 'Never' : Math.round(x) + (Math.round(x) === 1 ? ' second' : ' seconds'); let q = 100 - bad * 5; if (this.fill < 1) q = Math.min(q, this.ph === 'mix' ? 5 + this.fill * 18 : 3); else q = Math.max(q, 26);
    return done(q, this.level, 'The shower', [['Too hot', n(this.hot)], ['Too cold', n(this.cold)]], bad > 0 ? 1 : 0, { marks: { hot: this.hot > this.cold && this.hot > 2, cold: this.cold >= this.hot && this.cold > 2, right: this.fill >= 1 } });
  }
}
