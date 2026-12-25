// Dead Burner, the game itself with no pictures: four knobs, four wires, four burners, one of them dead (three at the worst), and what you leave wrong.
import { clamp, dice } from './frame.js';
import { done } from './repair.js';
export const SPOT = ['back left', 'back right', 'front left', 'front right'];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.first = !!o.first; this.t = 0; this.ev = []; this.over = false; this.on = null; this.tests = 0; this.moves = 0; this.waste = 0; this.tested = [0, 0, 0, 0];
    // at[i]: the burner knob i's wire is plugged into. It ought to be burner i
    const swap = (a, i, j) => { [a[i], a[j]] = [a[j], a[i]]; }, at = [0, 1, 2, 3], q = r.mix([0, 1, 2, 3]);
    if (L === 0) { swap(at, q[0], q[1]); if (!this.first) swap(at, q[1], q[2]); } else if (L === 1 && r() < .4) { swap(at, q[0], q[1]); swap(at, q[2], q[3]); } else { swap(at, q[0], q[1]); swap(at, q[1], q[2]); swap(at, q[2], q[3]); }
    this.at = at; this.wire = [true, true, true, true]; this.coil = [true, true, true, true];
    // one thing burned out at first, then two, then three, and they can be anywhere. There's always a pair of burners that work, to test the others against
    const N = L + 1; for (let z = 0; z < 60; z++) { this.wire = [true, true, true, true]; this.coil = [true, true, true, true]; this.dead = r.mix([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, N).map(k => ({ kind: k < 4 || this.first ? 'wire' : 'coil', i: k % 4 })); for (const d of this.dead) this[d.kind][d.i] = false; if (q.filter(w => this.lit(w) != null).length >= 2) break; }
    this.hidden = L > 0;      // from the second stage you can't see which part burned out (old tape on every wire, soot on every coil, and then a plate over the lot): it has to be worked out
  }
  say(...e) { this.ev.push(e); }
  lit(w) { return this.wire[w] && this.coil[this.at[w]] ? this.at[w] : null; }
  turn(w) { if (this.over || this.on === w) return; this.on = w; this.tests++; this.tested[w]++; this.say('on', w, this.lit(w)); }
  off() { if (this.on == null) return; const w = this.on; this.on = null; this.say('off', w); }
  // a plug goes to another burner, and the one that was there comes back the other way
  plug(w, b) { if (this.over || this.at[w] === b) return false; this.off(); const o = this.at.indexOf(b), a = this.at[w]; this.at[w] = b; this.at[o] = a; this.moves++; this.say('plug', w, b, o, a); return true; }
  change(kind, i) { if (this.over) return; this.off(); const was = this[kind][i]; if (was) this.waste++; this[kind][i] = true; this.say('new', kind, i, was); }
  works(b) { const w = this.at.indexOf(b); return this.wire[w] && this.coil[b]; }
  close() { if (this.over || !this.tests) return; this.off(); this.over = true; this.say('close'); }
  step(dt) { this.t += dt; }
  score() {
    const n = [0, 1, 2, 3], work = n.filter(b => this.works(b)).length, cross = n.filter(w => this.at[w] !== w).length, mistakes = 4 - work + cross + this.waste;
    let q = 100 - cross * 29 - this.waste * 14; if (work < 4) q = Math.min(q, work === 3 && this.dead.length > 1 && !cross ? 34 : cross ? 8 : 20);      // all but one mended is something
    return done(q, this.level, 'The stove', [['Burners that work', work + ' of 4'], ['On the wrong knob', cross ? String(cross) : 'None'], ['Good parts thrown out', this.waste ? String(this.waste) : 'None']], mistakes, { marks: { dead: work < 4, crossed: cross > 0, waste: this.waste > 0, good: !mistakes } });
  }
}
