// Pipes, the game itself with no pictures: which wheel feeds which pipe, the joints, how a wrench feels, what drips, the score.
// Two or three pipes wind over and under each other, each from its own red wheel to something that's running. Follow a rusty ring's pipe back to its wheel, shut that one, swap the ring, open it again.
// Your thumb is on the end of the wrench. The ring only follows once you're far enough ahead of it, and the tighter it is, the further ahead you have to be. That's the feel.
import { clamp, dice, sheet, data } from './frame.js';
import { flip, ENDS } from './pipes_maze.js';
let MAZES = null;
export const load = () => Promise.all([sheet('pipes', 'assets/fix/pipes'), sheet('pipes_side', 'assets/fix/pipes_side'), sheet('pipes_ends', 'assets/fix/pipes_ends'), data('data/fix/mazes.json').then(m => { MAZES = m; })]);
const TAU = Math.PI * 2;
// say: 1 a click at snug, 2 one just before it too. stick: how jerky it is close to snug. glow: holding a wheel lights up its pipe for a moment
export const HAND = [{ say: 0, stick: .5 }, { say: 1, stick: .25 }, { say: 2, stick: .1, glow: 1 }];
export const OK = .32, CRACK = 2;
// Right is tight, left is loose, on every ring and on every red wheel: right is off, left is on.
// A wheel goes three quarters of the way round, from one hard stop to the other. Nearly shut shuts by itself. Once it's shut only BACK in one go opens it, so a thumb that slips can't
export const TURN = TAU * .75, SNAP = .1, BACK = TAU / 8;

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.kit = o.kit; this.hand = HAND[o.kit]; this.t = 0; this.ev = []; this.over = false; this.phase = 'work';
    const L = MAZES[first ? 'first' : lv]; this.m = r.pick(L); if (r() < .5) this.m = flip(this.m); const what = r.mix((o.ends || ENDS).slice());
    this.J = this.m.rings.map((q, i) => ({ i, pipe: q.pipe, gx: q.x, gy: q.y, state: 'old', a: r() * TAU, lead: 0, off: 0, rust: r.span(.35, .8), need: r.span(1.3, 2) * Math.PI, on: 0, free: r.span(1.3, 2) * Math.PI, long: first ? 1.6 : r.span(1, 2), hard: r.span(.3, .62), wrong: 0, slip: 0 }));
    // one wheel for each pipe. open: 1 all the way on, 0 shut. on: what the tag says, and the only thing the water listens to. slack: how far a shut wheel has been pulled back so far
    this.V = this.m.pipes.map((P, i) => ({ v: 1, i, what: what[i], gx: P[0][0], a: 0, open: 1, on: true, slack: 0, hit: 0, blame: false })); this.wet = 0; this.forgot = this.wrong = this.extra = 0; this.act = null; this.still = 0;
  }
  say(...e) { this.ev.push(e); }
  // how tight the new ring is: under 0 it's still spinning down, 0 it touches, 1 is snug, 2 it cracks
  tight(j) { return j.state === 'new' || j.state === 'done' ? (j.on - j.free) / j.long : -1; }
  drag(j, way) {      // how far ahead of the ring the wrench has to be before it moves
    if (j.state === 'old') return way < 0 ? (j.off < .5 ? .3 + j.rust * .7 : .1) : .5 + Math.max(0, -j.off) * .8; const k = this.tight(j); if (k < 0) return .04; return j.hard * (.35 + .75 * k) + (k > 1 ? (k - 1) * .5 : 0);
  }
  grab(j) { if (this.act) this.let(); this.act = j; this.still = 0; }
  let() { const j = this.act; this.act = null; if (!j) return; if (j.v) { j.slack = j.hit = 0; this.dial(j); } else { j.lead = 0; if (j.state === 'new') this.say('rest', j.i, this.tight(j)); } }
  // the thumb went round by d (clockwise, to the right, is more than 0). grip: how good a hold it has, less when it's close to the middle
  turn(d, grip = 1) { const j = this.act; if (!j || this.over || this.phase !== 'work') return; if (j.v) return this.wheel(j, d, grip); if (j.state !== 'gone') j.lead = clamp(j.lead + d, -2.6, 2.6); }
  wheel(v, d, grip) {
    const stop = () => { if (!v.hit) { v.hit = 1; this.say('stop', v.i); } };
    if (!v.on) {      // shut. Further right does nothing at all. Left has to be meant
      if (d > 0) { if (v.slack <= 0) stop(); v.slack = Math.max(0, v.slack - d * grip); } else { v.slack -= d * grip; if (v.slack > .2) v.hit = 0; if (v.slack >= BACK) { v.on = true; v.open = v.slack / TURN; v.slack = 0; v.blame = false; this.still = 0; for (const j of this.J) if (j.pipe === v.i && j.state === 'new' && this.tight(j) > 0 && this.drips(j)) j.leaked = 1; this.say('opening', v.i); this.flow(1); } }
    } else { v.open = clamp(v.open - d / TURN, 0, 1); if (v.open < .96) v.hit = v.slack = 0; if (d > 0 && v.open <= SNAP) { v.open = 0; v.on = false; v.hit = 1; this.say('shut', v.i); this.flow(); } else if (d < 0 && v.open === 1) stop(); }
    this.dial(v);
  }
  // where a wheel points, only ever from how open it is
  dial(v) { v.a = (1 - v.open) * TURN - (v.on ? 0 : v.slack); }
  drips(j) { return this.tight(j) < 1 - OK; }
  // the joints with nothing on them whose own wheel is open: that's where it comes out
  gaps() { return this.phase === 'work' ? this.J.filter(j => this.V[j.pipe].on && j.state === 'new' && this.tight(j) <= 0) : []; }
  flow(again) { const g = this.gaps(); if (g.length && !this.wild) this.say('spray', g[0].i, again); this.wild = g.length > 0; }
  set(j) { return (j.state === 'new' && this.tight(j) > 0) || j.state === 'gone'; }
  ready() { return this.J.every(j => this.set(j)); }
  rest(i) { return this.J.some(j => j.pipe === i && !this.set(j)); }      // is there still something to do on this pipe?
  // the ones that are off for nothing while you're working on this ring. The view says so before it counts
  spare(j) { return this.V.filter(v => !v.on && v.i !== j.pipe); }
  water() { if (this.phase !== 'work') return; this.phase = 'on'; this.ot = 0; this.act = null; for (const j of this.J) if (j.state === 'new') { const k = this.tight(j); j.state = 'done'; j.end = k; j.res = k < 1 - OK * 2.2 ? 'spray' : k < 1 - OK ? 'drip' : k <= 1 + OK ? 'snug' : 'tight'; } else j.res = 'towel'; this.say('on'); }
  step(dt) {
    this.t += dt; const j = this.act; if (this.phase === 'on') { this.ot += dt; for (const v of this.V) { v.open = Math.min(1, v.open + dt * 1.6); this.dial(v); } if (this.ot > 2.4 && !this.over) { this.over = true; this.say('over'); } return; }
    const g = this.gaps(); if (g.length) this.wet = Math.min(1, this.wet + dt * .13 * Math.max(...g.map(q => this.V[q.pipe].open))); this.flow();
    // every ring on, every wheel open: it's done. If one drips there's time to see it and give it a bit more
    if ((!j || j.v) && this.V.every(v => v.on) && this.ready()) { this.still += dt; if (this.still > (this.J.some(q => q.state === 'new' && this.drips(q)) ? 4 : .7)) this.water(); return; } if (!j || j.v) return;
    const way = j.lead < 0 ? -1 : 1, w = way; let hold = this.drag(j, w); if (j.state === 'new' && this.tight(j) > .5) { hold += this.hand.stick * .25 * (j.slip > 0 ? 0 : 1); j.slip -= dt; } const more = Math.abs(j.lead) - hold; if (more <= 0) return; if (j.slip <= 0) j.slip = .12; const go = Math.min(more, dt * 9); j.lead -= way * go; j.a += way * go;
    if (j.state === 'old') { if (w < 0) { const was = j.off; j.off += go; if (was < .5 && j.off >= .5) { this.say('gives', j.i); if (!this.dark && this.V.every(v => !v.on)) { this.dark = 1; this.say('dark'); } for (const v of this.spare(j)) if (!v.blame) { v.blame = true; this.extra++; this.say('extra', v.i); } } if (j.off >= j.need) this.free(j); } else { j.off -= go; if (j.off < -.9 && !j.squeezed) { j.squeezed = 1; this.wrong++; if (this.V[j.pipe].on) this.wet = Math.min(1, this.wet + .06); this.say('tighter', j.i); } if (j.off < -.9) j.off = -.9; } }
    else if (j.state === 'new') { if (w > 0) { const was = this.tight(j); j.on += go; const k = this.tight(j); if (was < 0 && k >= 0) this.say('touch', j.i); if (this.hand.say > 1 && was < .7 && k >= .7) this.say('near', j.i); if (was < 1 && k >= 1) this.say('snug', j.i); if (was < 1 + OK && k >= 1 + OK) this.say('creak', j.i); if (k >= CRACK) { j.state = 'gone'; j.lead = 0; this.act = null; this.say('crack', j.i); } } else { j.on = Math.max(0, j.on - go); if (j.on <= 0) { j.wrong += go; if (j.wrong > 1.6 && !j.told) { j.told = 1; this.say('wrong', j.i); } } } }
  }
  free(j) { j.state = 'new'; j.on = 0; j.lead = 0; this.act = null; this.say('off', j.i); if (this.V[j.pipe].on) this.forgot++; this.flow(); }
  score() {
    const J = this.J, n = J.length, num = r => J.filter(j => j.res === r).length, bad = num('towel') + num('spray'), drip = num('drip'), tight = num('tight'), snug = num('snug'), leak = J.filter(j => j.leaked && j.res === 'snug').length, off = J.reduce((a, j) => a + (j.res === 'snug' ? Math.max(0, Math.abs(j.end - 1) - .16) * 20 : 0), 0);
    return { mistakes: n - snug + this.wrong + this.forgot + this.extra, q: clamp(Math.round(100 - bad * 26 - drip * 16 - tight * 14 - leak * 6 - off - this.forgot * 10 - (this.extra ? this.extra * 12 - 6 : 0) - (this.dark ? 14 : 0) - this.wet * 25 - this.wrong * 5), 0, 100), marks: { bad, drip, tight, wet: this.wet }, rows: [['Joints that are snug', `${snug} of ${n}`], ['The right wheel', this.forgot ? (this.forgot > 1 ? 'No. You found out twice' : 'No. You found out') : this.dark ? 'You shut all of them' : this.extra ? (this.extra > 1 ? 'And a few others' : 'And one other') : 'Every time'], ['The floor', this.wet < .03 ? 'Dry' : this.wet < .3 ? 'Damp' : this.wet < .7 ? 'Wet' : 'A pond']] };
  }
}
