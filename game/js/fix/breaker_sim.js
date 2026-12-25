// Breaker Box, the game itself with no pictures: which switch runs what, who shouts, the labels, the score.
import { clamp, dice, sheet, Snd } from './frame.js';
export const SFX = ['paper_rip_1', 'paper_rip_2', 'paper_rip_3', 'tap_wall_1', 'tap_wall_2', 'tap_wall_3'];
export const load = () => { Snd.load(SFX); return sheet('box', 'assets/fix/breaker'); };
export const ROOMS = { kitchen: 'Kitchen', bathroom: 'Bath', bedroom: 'Bedroom', living: 'Living', hall: 'Hall', porch: 'Porch', laundry: 'Laundry', nothing: 'Nothing' };
// what each kit changes: how far the lever has to go before it lets go, how long a shout hangs around, and hearing it again
export const HAND = [{ snap: .85, stiff: .5, stay: 2.1, again: 0, light: 30 }, { snap: .65, stiff: .7, stay: 3.2, again: 1, light: 74 }, { snap: .5, stiff: .85, stay: 4.4, again: 99, light: 0 }];
const NOTICE = .55, WEIGHT = [[.8, .14, .06], [.45, .35, .2], [.1, .5, .4]];      // how often a shout is the plain line, the sideways one, the one that takes a moment

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed); this.kit = o.kit; this.hand = HAND[o.kit]; this.who = o.who || null; this.level = o.level == null ? 2 : o.level; this.lines = (o.words || {}).lines || {}; this.t = 0; this.ev = []; this.over = false;
    this.rooms = (o.rooms || ['kitchen', 'bathroom', 'bedroom', 'living', 'porch']).filter(k => ROOMS[k] && k !== 'nothing').slice(0, 5);      // only rooms this house really has
    const n = this.level ? r.pick([5, 6, 6]) : r.pick([4, 5]), two = n >= 5, k = Math.min(n - 1 - (two ? 1 : 0), this.rooms.length), kinds = r.mix(this.rooms).slice(0, k), can = kinds.filter(q => q !== 'porch' && q !== 'hall');
    if (two) kinds.push(kinds.includes('living') && r() < .6 ? 'living' : r.pick(can.length ? can : kinds)); kinds.push('nothing');
    this.sw = r.mix(kinds).map(kind => ({ kind, on: true, label: null, cuts: 0, heard: null, again: 0 })); this.tags = [...this.rooms, 'nothing'];
    this.cuts = 0; this.shout = null; this.at = r.pick(this.rooms.filter(q => q !== 'porch')); this.used = {}; this.par = this.sw.length + 2; this.houses(r);
  }
  // where each room is: windows 0, 1, 2 upstairs, 3 and 4 down. The first round a room looks like what it is. After that the curtains are drawn and every window is the same, so only the shouting says which room it was
  houses(r) {
    const in_ = this.rooms.filter(k => k !== 'porch'), up = r.mix([0, 1, 2]), down = r.mix([3, 4]), at = this.place = {}, take = (k, a, b) => { at[k] = a.length ? a.pop() : b.pop(); };
    if (this.level) { if (in_.includes('kitchen')) take('kitchen', down, up); if (in_.includes('living')) r() < .7 ? take('living', down, up) : take('living', up, down); const rest = r.mix([...up, ...down]); for (const k of in_) if (at[k] == null) at[k] = rest.pop(); }
    else for (const k of in_) ['kitchen', 'living'].includes(k) ? take(k, down, up) : take(k, up, down);
    this.back = this.level && r() < .6 ? r.pick(in_) : null; if (this.back) delete at[this.back];      // one room can face the back, where you can't see it
  }
  say(...e) { this.ev.push(e); }
  powered(kind) { const a = this.sw.filter(s => s.kind === kind); return a.length ? a.filter(s => s.on).length / a.length : 1; }      // 1 lit, .5 half, 0 dark
  line(key, from = 0) {
    const L = (this.lines[key] || []).slice(); if (!L.length) return null; const u = this.used[key] = this.used[key] || new Set(); if (u.size >= L.length) u.clear();
    if (key === 'back') { const c = L.map((_, i) => i).filter(i => !u.has(i)), i = this.r.pick(c); u.add(i); return L[i]; }
    const w = WEIGHT[Math.min(2, this.level)]; let i = 0, x = this.r(); while (i < 2 && x > w[i]) { x -= w[i]; i++; } i = clamp(Math.max(i, from), 0, L.length - 1); for (let k = 0; k < L.length && u.has(i); k++) i = (i + 1) % L.length; u.add(i); return L[i];      // the first line says it plainly, the second sideways, the third takes a moment
  }
  flip(i) {
    const s = this.sw[i]; if (!s || this.over) return; s.on = !s.on;
    if (!s.on) {
      this.cuts++; s.cuts++; const twin = this.sw.find(q => q !== s && q.kind === s.kind && q.cuts); let key = s.kind; if (s.kind === 'living' && twin && (this.lines.watching || []).length) key = 'watching';
      const text = this.line(key, twin ? 1 : 0); if (!['porch', 'nothing'].includes(s.kind)) this.at = s.kind; else if (this.r() < .5) this.move(); s.at = this.at;      // whoever is shouting is in the room that went dark
      this.shout = { text, i, t: -(s.kind === 'nothing' ? 1.5 : NOTICE), at: this.at }; if (text) s.heard = text; this.say('cut', i);
    } else { if (this.shout && this.shout.i === i && this.shout.t < 0) this.shout = null; this.say('back', i); if (s.kind !== 'nothing' && this.r() < .45) { const text = this.line('back'); if (text && !this.shout) this.shout = { text, i: -1, t: -.35, at: this.at, soft: true }; } }
  }
  move() { const a = this.rooms.filter(q => q !== 'porch' && q !== this.at && this.powered(q) > 0); if (a.length) this.at = this.r.pick(a); }
  label(i, tag) { const s = this.sw[i]; if (!s || this.over) return; s.label = tag; this.say('label', i, tag); }
  replay(i) { const s = this.sw[i]; if (!s || !s.heard || s.again >= this.hand.again) return false; s.again++; this.shout = { text: s.heard, i, t: 0, at: s.at || this.at, again: true }; this.say('replay', i); return true; }
  stay() { return this.shout ? this.hand.stay + (this.shout.text || '').length * .03 : 0; }
  ready() { return this.sw.every(s => s.label); }
  shut() { if (this.over || !this.ready()) return; this.left = this.sw.filter(s => !s.on).length; for (const s of this.sw) s.on = true; this.shout = null; this.over = true; this.say('shut'); }
  step(dt) { this.t += dt; const h = this.shout; if (h) { const was = h.t; h.t += dt; if (was < 0 && h.t >= 0) this.say('shout', h.i); if (h.t > this.stay()) this.shout = null; } }
  score() {
    const right = this.sw.filter(s => s.label === s.kind).length, n = this.sw.length, wrong = n - right, extra = Math.max(0, this.cuts - this.par), left = this.left || 0, never = this.sw.filter(s => !s.cuts).length;
    return { mistakes: wrong + extra + left, q: clamp(100 - wrong * 21 - extra * 3 - left * 6, 0, 100), right, n, rows: [['Labels right', `${right} of ${n}`], ['Times you cut the power', String(this.cuts)], [left ? 'Left switched off' : never ? 'Labeled without checking' : 'Left switched off', left ? String(left) : never ? String(never) : 'None']] };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
