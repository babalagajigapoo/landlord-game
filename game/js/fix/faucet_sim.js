// Dripping Faucet, the game itself with no pictures: the pieces, the order they came off in, where they are on the towel, and which washer went in.
// stack: what's on the faucet, from the bottom up. towel[i]: the piece in place i, or null
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
// under: always at the bottom. mix: different every time, so nobody can learn it by heart. Two rings and two nuts look a lot alike.
// roll: how often something round won't stay where you set it down. par: seconds before it starts to cost a little
export const SETS = [{ under: ['washer', 'stem'], mix: ['ring', 'nut', 'ring2', 'nut2'], cats: 0, roll: .75, par: 60 }, { under: ['washer', 'spring', 'stem'], mix: ['ring', 'nut', 'ring2', 'nut2'], cats: 1, roll: .8, par: 70 }, { under: ['washer', 'spring', 'stem'], mix: ['ring', 'nut', 'ring2', 'nut2', 'cap'], cats: 2, roll: .85, par: 80 }];
const ROUND = new Set(['ring', 'ring2', 'nut', 'nut2', 'cap']);

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.first = !!o.first; this.t = 0; this.ev = []; this.over = false; const Q = this.q = SETS[L]; this.order = [...Q.under, ...r.mix(Q.mix), 'handle']; this.stack = this.order.slice(); this.n = this.order.length; this.ph = 'apart'; this.towel = Array(this.n - 1).fill(null); this.tests = 0; this.leaks = 0; this.old = null;
    // the old washer's size, and the new ones on the counter. One is the same size
    this.size = r.int(0, 2); const S = [0, 1, 2]; this.news = r.mix(S); this.used = null; this.cats = Q.cats; this.rolls = []; this.catAt = null; this.moved = []; this.wrongs = 0;
  }
  say(...e) { this.ev.push(e); }
  top() { return this.stack[this.stack.length - 1]; }
  // the top piece comes off, onto the next place on the towel
  off() {
    if (this.over || !this.stack.length || this.ph === 'water') return null; const p = this.stack.pop(); if (p === 'washer') { if (this.ph === 'apart') { this.old = 'washer'; this.ph = 'build'; this.say('old'); if (this.cats) this.cat(.5); } else { this.used = null; this.say('back', p); } return p; }
    const i = this.towel.indexOf(null); this.towel[i] = p; this.say('off', p, i); if (ROUND.has(p) && this.r() < this.q.roll) this.rolls.push({ p, t: .5 }); return p;
  }
  cat(d) { if (this.catAt == null) { this.catAt = -d; this.cats--; this.pairs = []; } }
  // something round rolls to another place on the towel. If there's a piece there already they trade places. Only while it's coming apart
  rollOn(p) { const a = this.towel.indexOf(p), n = this.towel.length; if (a < 0 || this.ph !== 'apart') return; const L = []; for (let i = 0; i < n; i++) if (i !== a && Math.abs(i - a) < 4) L.push(i); const b = this.r.pick(L); [this.towel[a], this.towel[b]] = [this.towel[b], this.towel[a]]; this.say('roll', a, b); }
  // a piece goes on. fits: whether it's the one that belongs there
  fits(p) { return this.order[this.stack.length] === p; }
  on(p, i) { if (this.over || this.ph !== 'build') return false; if (p === 'washer') { if (this.stack.length || this.used != null) return false; this.used = this.news[i]; this.stack.push('washer'); this.say('on', p, true); if (this.level === 2 && this.cats) this.cat(2.2); return true; } const k = this.towel.indexOf(p); if (k < 0) return false; const ok = this.fits(p); this.towel[k] = null; this.stack.push(p); if (!ok) this.wrongs++; this.say('on', p, ok); return true; }
  full() { return this.ph === 'build' && this.stack.length === this.n; }
  // from the bottom up, the first piece that isn't where it goes
  bad() { for (let i = 0; i < this.stack.length; i++) if (this.stack[i] !== this.order[i]) return i; return -1; }
  water() { if (!this.full() || this.over) return; this.ph = 'water'; this.tests++; this.wt = 0; const b = this.bad(); this.leak = b >= 0 ? b : this.used !== this.size ? 0 : -1; this.say('water', this.leak); }
  step(dt) {
    if (this.over) return; this.t += dt; for (const q of this.rolls) if ((q.t -= dt) <= 0) this.rollOn(q.p); this.rolls = this.rolls.filter(q => q.t > 0);
    if (this.catAt != null) { const was = this.catAt; this.catAt += dt / 2.6; const n = this.towel.length, k = this.level + 1 - (this.level === 2 && this.used != null ? 1 : 0); if (was < 0 && this.catAt >= 0) this.say('cat'); for (let j = 0; j < k; j++) { const at = (j + 1) / (k + 1); if (was < at && this.catAt >= at) { const c = clamp(Math.round(at * n - .5), 0, n - 1); let q = clamp(c + this.r.pick([-1, 1]) * this.r.int(1, 2), 0, n - 1); if (q === c) q = c ? c - 1 : c + 1; [this.towel[c], this.towel[q]] = [this.towel[q], this.towel[c]]; this.say('paw', c, q); } } if (this.catAt >= 1) { this.catAt = null; this.say('catgone'); } }
    if (this.ph === 'water') { this.wt += dt; if (this.wt > 2.2) { if (this.leak < 0) { this.over = true; this.say('dry'); } else { this.leaks++; this.ph = 'build'; this.say('leak', this.leak); if (this.leaks >= 4) { this.over = true; this.say('flood'); } } } }
    if (this.t > 160) { this.over = true; this.say('quit'); }
  }
  score() {
    const fixed = this.over && this.leak === -1; const slow = Math.max(0, this.t - this.q.par); let q = 100 - this.leaks * 18 - Math.min(60, this.wrongs * 14) - Math.min(30, slow * .8); if (fixed) q = Math.max(q, 26); else q = Math.min(q, 4 + this.stack.filter((p, i) => this.order[i] === p && this.ph !== 'apart').length * 3); const w = this.used == null ? 'Never went in' : this.used === this.size ? 'The right size' : this.used > this.size ? 'Too big' : 'Too small';
    return done(q, this.level, 'The faucet', [['The new washer', w], ['Put on out of order', this.wrongs ? this.wrongs + (this.wrongs > 1 ? ' pieces' : ' piece') : 'None'], ['Leaked when you tried it', this.leaks ? this.leaks + (this.leaks > 1 ? ' times' : ' time') : 'Never'], ['How long it took', Math.round(this.t) + ' seconds']], this.leaks + this.wrongs, { marks: { dry: fixed, leak: this.leaks > 0, clean: fixed && !this.leaks, cat: this.level > 0, parts: this.towel.some(Boolean) } });
  }
}
