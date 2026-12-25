// The Health Bar: a shift behind the bar at the dance club, without pictures. healthbar.js draws it and listens to the thumb.
// Somebody asks, and you remember it: which tap, how full, what goes in. A glass stands under a tap, the handle pours while it's held, and what's left in the spout still falls after you let go.
// Then it's carried to whoever asked. The wrong person, or the wrong drink, comes straight back. level 0 to 3: more people, more taps, two juices in one glass, people who swap seats or change their minds
import { clamp, dice } from './frame.js';
export const SEATS = [3, 3, 4, 4], N = [14, 16, 18, 19], WAIT = [36, 33, 30, 28], END = [120, 122, 124, 126], LINE = .8, LINES = [.4, .8], LOOK = 1.2;
const TAPS = [['lemonade', 'green', 'beet'], ['lemonade', 'green', 'beet', 'carrot'], ['lemonade', 'green', 'beet', 'carrot'], ['lemonade', 'green', 'beet', 'carrot', 'blueberry']], EX = [['ice', 'slice', 'straw'], ['ice', 'slice', 'mint', 'straw'], ['ice', 'slice', 'mint', 'scoop', 'straw'], ['ice', 'slice', 'mint', 'scoop', 'ginger', 'straw']], RATE = [.4, .47, .54, .6], SHOW = [7, 5, 4.2, 3.6], TWO = [0, .12, .38, .5], SWAPS = [0, 1, 2, 3], TURNS = [0, 0, 1, 2], FLOW = { lemonade: 1.06, green: .86, beet: .95, carrot: .92, blueberry: 1.02 };
export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1), L = this.level = clamp(o.level | 0, 0, 3); this.ev = []; this.t = 0; this.over = false; this.left = END[L]; this.n = N[L]; this.taps = TAPS[L].map((id, i) => ({ id, i, on: false, flow: 0, glass: null })); this.extras = EX[L]; this.seats = Array(SEATS[L]).fill(null); this.gap = this.seats.map((_, i) => .4 + i * (L ? 3.2 : 6.5)); this.gid = 0; this.hand = null;
    this.list = Array.from({ length: this.n }, (_, i) => this.order(i)); this.came = 0; this.done = []; this.served = 0; this.gone = 0; this.wrong = 0; this.mixed = 0; this.asked = 0; this.pours = []; this.row = 0; this.best = 0; this.spilt = 0;
    const at = k => Array.from({ length: k }, (_, i) => END[L] * (.22 + (i + r.span(.1, .6)) * .6 / k)); this.swaps = at(SWAPS[L]); this.turns = at(TURNS[L]);
  }
  say(k, a) { this.ev.push([k, a]); }
  order(i, not) {
    const r = this.r, L = this.level, T = TAPS[L]; let d = null; for (let n = 0; n < 30; n++) {
      const two = i > 1 && r() < TWO[L], a = i === 0 ? T[0] : r.pick(T); let b = a; while (two && b === a) b = r.pick(T); const k = i === 0 ? 0 : i === 1 ? 1 : L < 1 ? r.int(0, 1) : L < 2 ? r.int(1, 2) : r.int(1, L < 3 ? 2 : 3), ex = r.mix(EX[L]).slice(0, k); d = { mix: two ? [{ t: a, to: LINES[0] }, { t: b, to: LINES[1] }] : [{ t: a, to: LINE }], ex }; d.key = d.mix.map(q => q.t).join('+') + '|' + ex.slice().sort().join(); const was = this.last || []; if (d.key !== not && !was.includes(d.key)) break; }
    this.last = (this.last || []).concat(d.key).slice(-5); return d;
  }
  get here() { return this.seats.filter(c => c); }
  // ---------------------------------------------------------------- glasses. A clean one off the rack, under a tap, and back to the rack to pour it out
  take() { return { id: ++this.gid, mix: [], level: 0, ex: [], tap: -1 }; }
  dock(g, i) { const T = this.taps[i]; if (!T || T.glass && T.glass !== g) return false; this.lift(g); T.glass = g; g.tap = i; this.say('dock', g); return true; }
  lift(g) { for (const T of this.taps) if (T.glass === g) { T.glass = null; T.on = false; } }
  dump(g) { this.lift(g); g.out = true; this.say('dump', g); }
  pour(i, on) { const T = this.taps[i]; if (!T || T.on === on) return; T.on = on; this.say(on ? 'open' : 'shut', T); }
  add(g, x) { if (g.ex.includes(x) || g.level < .03) { this.say('noadd', { g, x }); return false; } g.ex.push(x); this.say('add', { g, x }); return true; }
  // what's in it, without the drips: a splash of something thinner than a finger isn't a juice
  what(g) { const M = []; let v = 0; for (const m of g.mix) { v += m.v; if (m.v < .035) { if (M.length) M[M.length - 1].to = v; continue; } const l = M[M.length - 1]; if (l && l.t === m.t) l.to = v; else M.push({ t: m.t, to: v }); } return M; }
  fits(g, o) { const M = this.what(g); return M.length === o.mix.length && M.every((m, i) => m.t === o.mix[i].t) && g.ex.length === o.ex.length && o.ex.every(x => g.ex.includes(x)); }
  off(g, o) { const M = this.what(g); return o.mix.reduce((a, m, i) => a + Math.abs(M[i].to - m.to), 0) / o.mix.length; }
  // ---------------------------------------------------------------- giving it to somebody
  give(g, i) {
    const c = this.seats[i]; if (!c || c.st !== 'wait' || c.look || g.level < .03) { this.say('nogive', { g, i, empty: g.level < .03 }); return false; }
    if (!this.fits(g, c.o)) { const who = this.seats.find(q => q && q !== c && q.st === 'wait' && this.fits(g, q.o)); c.look = { t: 0, g }; g.away = LOOK; this.row = 0; if (who) this.mixed++; else this.wrong++; c.bad++; this.say(who ? 'notmine' : 'notthis', { g, c, i }); return false; }
    this.lift(g); g.out = true; const e = this.off(g, c.o) + (g.spilt ? .07 : 0); c.st = 'sip'; c.t = 0; c.has = g; c.pq = clamp(1 - (e - .01) / .054, 0, 1); this.pours.push(c.pq); this.served++; this.row++; this.best = Math.max(this.best, this.row); c.q = clamp(.08 + .62 * c.pq + .3 * clamp(1 - (c.w - [5, 8, 9, 10][this.level]) / (WAIT[this.level] * .6), 0, 1) - .1 * c.asks - .2 * c.bad, .08, 1); this.done.push(c); this.say('gave', { g, c, i, e, line: e < .031 }); return true;
  }
  // say that again? They don't mind once, but it isn't free
  ask(i) { const c = this.seats[i]; if (!c || c.st !== 'wait' || c.say > 0) return false; c.say = 3.2; c.asks++; this.asked++; this.say('again', c); return true; }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; this.left -= dt; for (const T of this.taps) this.run(T, dt);
    this.seats.forEach((c, i) => { if (!c) { this.gap[i] -= dt; if (this.gap[i] <= 0 && this.came < this.n && this.left > 14) this.enter(i); return; } this.person(c, i, dt); }); this.shuffle();
    if (this.left <= 0 || (this.came >= this.n || this.left <= 14) && !this.here.length) { this.over = true; for (const c of this.here) if (c.st === 'wait' || c.st === 'come') this.gone++; this.say('end'); }
  }
  // a tap takes a moment to run, and a moment to stop
  run(T, dt) {
    T.flow = clamp(T.flow + (T.on ? dt / .14 : -dt / .2), 0, 1); const g = T.glass; if (!T.flow || !g || g.away > 0) return; const v = RATE[this.level] * FLOW[T.id] * T.flow * dt; if (g.level >= 1) { if (!g.spilt) { g.spilt = true; this.spilt++; this.say('spill', g); } return; }
    const l = g.mix[g.mix.length - 1], a = Math.min(v, 1 - g.level); if (l && l.t === T.id) l.v += a; else g.mix.push({ t: T.id, v: a }); g.level += a;
  }
  enter(i) { const o = this.list[this.came], c = { id: this.came++, o, i, st: 'come', t: 0, w: 0, say: 0, asks: 0, bad: 0, look: null }; this.seats[i] = c; this.say('enter', c); }
  person(c, i, dt) {
    c.t += dt; if (c.look) { c.look.t += dt; c.look.g.away = LOOK - c.look.t; if (c.look.t >= LOOK) { c.look.g.away = 0; c.look = null; } } if (c.swap > 0) c.swap -= dt;
    if (c.st === 'come' && c.t > .9) { c.st = 'wait'; c.t = 0; c.say = c.id < 2 && this.level < 1 ? 999 : SHOW[this.level]; this.say('order', c); }
    if (c.st === 'wait') { if (c.say > 0 && c.say < 900) { c.say -= dt; if (c.say <= 0) c.hush = this.t; } c.w += dt; if (c.w > WAIT[this.level] && !c.look) { c.st = 'cross'; c.t = 0; this.gone++; this.row = 0; this.say('cross', c); } }
    if ((c.st === 'sip' && c.t > 1.5) || (c.st === 'cross' && c.t > 1.1)) { this.seats[i] = null; this.gap[i] = this.r.span(.4, 1.6); }
  }
  // two people next to each other trade places, and somebody changes their mind. Both only when they've finished saying what they want, and both in plain sight
  shuffle() {
    const quiet = c => c && c.st === 'wait' && c.say <= 0 && !c.look && !(c.swap > 0) && c.w < WAIT[this.level] * .7, S = this.seats, busy = this.hand;
    if (this.swaps.length && this.t > this.swaps[0] && !busy) { const i = S.findIndex((c, i) => quiet(c) && quiet(S[i + 1])); if (i >= 0) { this.swaps.shift(); [S[i], S[i + 1]] = [S[i + 1], S[i]]; for (const j of [i, i + 1]) { S[j].from = S[j].i; S[j].i = j; S[j].swap = .9; } this.say('swap', { a: S[i], b: S[i + 1] }); return; } }
    if (this.turns.length && this.t > this.turns[0] && !busy) { const c = S.find(c => quiet(c) && this.t - c.hush > 1.5 && !this.taps.some(T => T.glass && T.glass.level > .03)); if (c) { this.turns.shift(); c.o = this.order(5, c.o.key); c.say = SHOW[this.level] + .6; c.lean = 1; c.w = Math.max(0, c.w - 6); this.say('change', c); } }
  }
  // ---------------------------------------------------------------- how it went
  score() {
    const n = this.n, q = 100 * this.done.reduce((a, c) => a + c.q, 0) / n, p = this.pours.length ? this.pours.reduce((a, b) => a + b, 0) / this.pours.length : 0;
    return { q: Math.round(clamp(q, 0, 100)), mistakes: this.gone + this.wrong + this.mixed, served: this.served, n, rows: [['Drinks handed over', this.served + ' of ' + n], ['Right on the line', this.pours.filter(p => p > .7).length + ' of ' + this.served]].concat(this.mixed ? [['Gave it to the wrong person', '' + this.mixed]] : [], this.wrong ? [['Made the wrong drink', '' + this.wrong]] : [], this.asked ? [['Had to ask again', '' + this.asked]] : [], this.spilt ? [['Ran over the top', '' + this.spilt]] : [], this.gone ? [['Left without a drink', '' + this.gone]] : []) };
  }
}
