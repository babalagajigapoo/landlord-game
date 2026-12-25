// TV on the Fritz, the game itself with no pictures: which way the antenna points, how good the picture is, what it does when you let go, and when you climb down.
// u, v: where the end of the antenna is, from -1 to 1 each way (v is up and down). There's one spot for the show and one for the weather channel
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
export const SHOWS = { bowling: 'the bowling', horse: 'the one with the horse', cooking: 'the cooking show', wheel: 'the one with the wheel' };
const SPRING = [.12, .15, .13], PAR = [30, 22, 24], LOOSE = [.45, 1, 1.7];      // how far it springs back when you let go, and how long till the show's on
export const WIDE = [.2, .105, .105];      // how big the good spot is

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.first = !!o.first; this.t = 0; this.ev = []; this.over = false; this.held = false; this.show = r.pick(Object.keys(SHOWS)); this.par = PAR[L];
    const a = r.pick([-1, 1]), S = SPRING[L] * (this.first ? .7 : 1), k = L ? r.span(.5, 1) : 0; this.spring = [a * S * (L ? Math.sin(k) : .3), S * (L ? Math.cos(k) : .95)];      // it droops, and from the second stage it leans to one side too
    this.pigeon = L === 2; this.sit = false; this.weight = .13; this.loose = 1; this.back = this.spring.slice();      // the worst stage: a pigeon that sits down on the end as soon as you let go
    const room = v => clamp(v, -.72, .72); for (let i = 0; i < 60; i++) { this.want = [room(r.span(-.8, .8)), room(r.span(-.7, .5))]; this.rain = [room(r.span(-.8, .8)), room(r.span(-.6, .6))]; const [x, y] = this.lands(); if (Math.hypot(this.want[0] - this.rain[0], this.want[1] - this.rain[1]) > .85 && Math.abs(x) < .95 && Math.abs(y) < .95) break; }
    [this.u, this.v] = this.rain; this.vu = this.vv = 0; this.rest = this.rain.slice(); this.goes = 0; this.quiet = 9; this.best = 0; this.on = false;      // it starts on the weather. That's the only channel they get
  }
  // where you'd have to let go for it to end up right
  lands() { return [this.want[0] - this.spring[0], this.want[1] - this.spring[1]]; }
  say(...e) { this.ev.push(e); }
  static clear(d, w = .2) { return d < .04 ? 1 : Math.exp(-Math.pow((d - .04) / w, 2)); }
  err() { return [this.u - this.want[0], this.v - this.want[1]]; }
  pic() { return Sim.clear(Math.hypot(...this.err()), WIDE[this.level]); }      // the worse it is, the smaller the good spot
  clue() { const d = Math.hypot(...this.err()); return Math.exp(-Math.pow(d / .5, 2)); }      // how warm you are: enough to see something in the snow, and to yell about
  weather() { return Sim.clear(Math.hypot(this.u - this.rain[0], this.v - this.rain[1]), .17); }
  grab() { if (this.over || this.held) return; this.held = true; this.vu = this.vv = 0; this.from = [this.u, this.v]; this.moved = false; if (this.sit) { this.sit = false; this.say('fly'); } this.landT = null;
    // from the second stage the joint's a bit looser or tighter each time you take hold. You can see how far it bends, so you can see how far it'll go back
    if (this.level) { const n = this.r.pick([0, 1, 2].filter(i => i !== this.ln)); this.ln = n; this.loose = LOOSE[n]; } this.back = this.spring.map(q => q * this.loose); this.say('grab'); }
  move(u, v) { if (!this.held) return; this.u = clamp(u, -1, 1); this.v = clamp(v, -1, 1); if (!this.moved && Math.hypot(this.u - this.from[0], this.v - this.from[1]) > .025) this.moved = true; }
  let() {
    if (!this.held) return; this.held = false; this.quiet = 0; const was = this.pic(); this.was = was;
    if (this.moved) { this.goes++; this.rest = [clamp(this.u + this.back[0], -1, 1), clamp(this.v + this.back[1], -1, 1)]; } else { [this.u, this.v] = this.from; this.rest = this.from.slice(); } if (this.pigeon) this.landT = this.r.span(2.4, 3.6); this.say('let', was);
  }
  settled() { return !this.held && this.quiet > 1.1; }
  climb() { if (this.over || !this.goes || !this.settled()) return false;      // only once it's stopped swinging, so you can see what you're leaving
    this.u = this.rest[0]; this.v = this.rest[1]; this.over = true; this.say('climb'); return true; }
  step(dt) {
    if (this.over) return; this.t += dt; if (!this.on && this.t >= this.par) { this.on = true; this.say('on'); }
    if (!this.held) {
      this.quiet += dt; // the pigeon comes and sits a while, then goes off again. It weighs the end down as long as it's there
      if (this.landT != null && (this.landT -= dt) <= 0) { this.sit = !this.sit; this.landT = this.r.span(2.6, 4); this.rest[1] += this.weight * (this.sit ? 1 : -1); this.vv += this.sit ? 1.2 : -1; this.quiet = Math.min(this.quiet, .35); this.say(this.sit ? 'land' : 'fly'); }
      for (const [p, w, i] of [['u', 'vu', 0], ['v', 'vv', 1]]) { this[w] += ((this.rest[i] - this[p]) * 130 - this[w] * 12) * dt; this[p] += this[w] * dt; }
      if (this.quiet - dt < 1.1 && this.quiet >= 1.1 && this.goes) this.say('still', this.pic());
    }
    if (this.t > this.par + 40 && this.settled()) { this.goes = this.goes || 1; this.climb(); }      // the show's half over. Nobody's up there all night
  }
  score() {
    const p = this.pic(), w = this.weather() > p, late = Math.max(0, Math.round(this.t - this.par)), K = [[0, 3], [.2, 14], [.4, 32], [.6, 50], [.82, 66], [.93, 84], [.96, 91], [1, 100]]; let q = 100; for (let i = 1; i < K.length; i++) if (p <= K[i][0]) { q = K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (p - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); break; } if (w) q = Math.min(q, 13); if (late) q = late > 9 ? Math.min(q, 66) - Math.min(20, late - 9) : Math.min(q, 86) - late;      // no S if they missed a bit of the start, and no A if they missed all of it
    return done(q, this.level, 'The TV', [['The picture', w ? 'Only the weather' : p > .93 ? 'Clear' : p > .7 ? 'A little snow' : p > .38 ? 'Mostly snow' : 'Just snow'], ['The start of the show', late ? late > 9 ? 'Missed it' : 'Missed a bit' : 'Saw it']], (p > .93 && !w ? 0 : 1) + (late ? 1 : 0), { marks: { weather: w, late: late > 0, clear: p > .93 && !w, notlate: !late } });
  }
}
