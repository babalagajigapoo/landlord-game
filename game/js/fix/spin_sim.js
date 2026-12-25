// Spin Cycle: a shift folding at Suds City, without pictures. spin.js draws it and listens to the thumb. cloth.js does the folding, and it's the same fold as One Shirt, number for number.
// level 0: shirts, then shorts, then jeans, then a mix. 1: the underwear, then towels, then pillowcases, then a mix. 2: mixed piles, and the wet loads have to get to a dryer. 3: more of it, and some land crooked
import { clamp, dice } from './frame.js';
import { Cloth } from './cloth.js';
import { KIND, UNDER, BOXERS, DYE, BLACKJEANS, isShirt, tex, lay } from './clothes.js';
import { line } from './words_shift.js';
const REAL = ['hannah', 'alexis', 'pablo', 'dez'], BLUE = 4, BLACK = 5;
export const SLOTS = [5, 4, 3, 2], MINE = [[], [], [9, 11], [8, 9, 11]], SIT = [0, 0, 24, 20], WALK = [0, 0, 50, 42], GAP = [0, 0, 27, 24], DOUG = 7;      // the washers loads come out of, the dryers you can use, how long a wet load can sit before somebody says so, and before they take it home wet
export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1); this.level = clamp(o.level | 0, 0, 3); this.help = !!o.help; this.ev = []; this.t = 0; this.over = false; this.res = []; this.k = -1; this.hand = null; this.c = null;
    this.loads = this.plan(r); this.n = this.loads.length; this.wet = this.level > 1 && !this.help; this.loads.forEach((l, i) => { l.i = i; l.res = []; l.st = this.wet && i ? 'wash' : 'dry'; l.at = i ? 6 + (i - 1) * GAP[this.level] : 0; l.sit = 0; l.slot = -1; }); this.machines = (this.wet ? MINE[this.level] : []).map(n => ({ n, l: null, t: 0, all: 1, st: 'empty' })); this.ph = 'gap'; this.phT = .2;
  }
  say(k, a) { this.ev.push([k, a]); }
  // ---------------------------------------------------------------- whose wash, and what's in it. The underwear's only ever a stranger's, or Lonnie's boxers
  plan(r) {
    const L = this.level, one = (id, kinds, turn) => ({ id, real: REAL.includes(id), items: kinds.map((k, i) => this.piece(r, id, k, turn && turn[i])) }), towns = r.mix(['roni', 'dot', 'gerald', 'lonnie', 'feather']), real = r.pick(REAL), top = () => r.pick(['shirt', 'long', 'shirt']), bend = () => [0, 0, 0, 0, 0, 0].map(() => r() < [0, 0, .2, .42][L] ? r.span(.16, .3) : 0);
    const any = (id, n) => { const U = r.mix(UNDER), P = r.mix(['shorts', 'jeans', 'shirt', 'long', 'towel', 'pillowcase']), K = id === 'feather' ? ['shirt', 'long', 'jeans', 'shirt', 'long', 'jeans'] : id === 'hannah' ? ['towel', 'towel', 'pillowcase', 'towel', 'shirt', 'jeans'] : id === 'neighbor' ? [U[0], U[1], top(), U[2], 'towel', P[0]] : id === 'lonnie' ? [top(), r.pick(BOXERS), 'shorts', r.pick(BOXERS), top(), 'jeans'] : id === 'dez' ? ['pillowcase', top(), 'pillowcase', P[0], 'jeans', 'towel'] : [top(), ...P]; return r.mix(K.slice(0, n)); };
    if (this.help) return [one(r.pick(['neighbor', 'gerald', 'roni']), L ? any('lonnie', 5) : ['shirt', 'shorts', 'long', 'jeans', 'shirt'])];
    if (L === 0) { const a = r.pick(['roni', 'dot', 'gerald', 'lonnie']), b = r.pick(['dot', 'gerald', 'roni'].filter(q => q !== a)); return [one(a, ['shirt', 'long', 'shirt', 'shirt', 'long'], [0, 0, .3, 0, 0]), one('neighbor', ['shorts', 'shorts', 'shirt', 'shorts', 'long']), one(r.pick(['alexis', 'pablo']), ['jeans', 'jeans', 'shirt', 'shorts', 'jeans']), one(b, r.mix(['shirt', 'shorts', 'jeans', 'long', 'shorts', 'shirt']))]; }
    if (L === 1) return [one('neighbor', [r.pick(BOXERS), 'briefs_big', 'bloomers', r.pick(BOXERS), 'briefs_big']), one('hannah', ['towel', 'towel', 'shirt', 'towel', 'jeans']), one(r.pick(['dez', 'dot', 'gerald']), ['pillowcase', 'pillowcase', 'towel', 'pillowcase', 'shirt']), one('lonnie', [...r.mix([r.pick(['shirt', 'long']), r.pick(BOXERS), 'towel', 'jeans', 'shorts']), 'pillowcase'])];
    const ids = [...towns.slice(0, 3), 'neighbor', ...(L > 2 ? ['neighbor'] : [])], M = r.mix(ids); M.splice(r.int(1, M.length - 1), 0, real); return M.map(id => one(id, any(id, L > 2 ? 5 : 4), bend()));
  }
  // what color it is. Never the same one twice running
  piece(r, id, k, turn) { const all = isShirt(k) ? 4 : (DYE[k] || [0]).length, black = id === 'feather' && (isShirt(k) || k === 'jeans'); this.hue = this.hue || {}; const key = isShirt(k) ? 'top' : k; let n = this.hue[key] == null ? r.int(0, all - 1) : (this.hue[key] + 1 + (all > 2 ? r.int(0, all - 2) : 0)) % all; this.hue[key] = n; if (black) n = isShirt(k) ? BLACK : BLACKJEANS; else if (isShirt(k) && (id === 'gerald' || id === 'lonnie') && !(this.blue = this.blue || {})[id] && r() < .7) { this.blue[id] = 1; n = BLUE; } return { kind: k, n, flip: r() < .5, turn: turn ? turn * (r() < .5 ? -1 : 1) : 0 }; }
  has(l, f) { return l.items.some(typeof f === 'string' ? q => q.kind === f : f); }
  // ---------------------------------------------------------------- the piece on the table
  fresh() {
    const it = this.it = this.load.items[this.j], T = this.tex = tex(it.kind, it.n), P = lay(it.kind, T, it.flip); this.col = T.col; this.kind = { par: KIND[it.kind].par + (it.turn ? 1 : 0), id: it.kind }; this.c = new Cloth(T.back, P.x, P.y, it.turn); this.q = P.q; if (it.turn && isShirt(it.kind)) this.q.y += 9; this.ph = 'fold'; this.phT = 0; this.fit = this.c.fit(this.q); this.undos = 0; this.say('fresh', it);
  }
  // a fold that lands within a hair of the square's edge goes on it: the last bit is the shirt's, not yours (One Shirt, unchanged)
  settle(k) {
    if (!k) return k; let [a, b, d] = k; if (Math.abs(a) > .974) { a = Math.sign(a); b = 0; } else if (Math.abs(b) > .974) { b = Math.sign(b); a = 0; } else return { k, on: false }; const s = a || b, q = this.q, v = d * s; if (a !== k[0] || b !== k[1]) { const g = this.g, t = this.th; d = a ? s * (g[0] + t[0]) / 2 : s * (g[1] + t[1]) / 2; }
    const E = a ? [q.x, q.x + q.w] : [q.y, q.y + q.h]; for (const e of E) if (Math.abs(d * s - e) < 2.2) return { k: [a, b, e * s], on: true }; return { k: [a, b, d], on: false };
  }
  fold(k) {
    this.c.fold(k); const b = this.c.box(); if (b.n < 30 || b.P.reduce((n, p) => n + (Math.abs(p[0]) < 60 && Math.abs(p[1]) < 42 ? 1 : 0), 0) < b.n * .4) { this.c.undo(); this.fit = this.c.fit(this.q); this.say('off'); return; }      // more than half of it off the table: it comes back
    this.fit = this.c.fit(this.q); this.say('fold', this.it); if (this.fit.in > .985) this.finish(); else if (this.c.folds >= 12) this.finish(); }
  // on the square, filling it, in as few folds as it takes
  finish() { const f = this.fit, extra = Math.max(0, this.c.folds - this.kind.par), z = { kind: this.kind.id, in: f.in, full: f.full, folds: this.c.folds, par: this.kind.par, q: 0 }, best = KIND[this.kind.id].full * (this.it.turn ? .84 : 1), neat = clamp((f.full / best - .6) / .36, 0, 1);
    z.q = clamp(100 * clamp((f.in - .62) / .36, 0, 1) * (.45 + .55 * neat) - extra * 12 - Math.min(12, this.undos * 4), 0, 100); z.sharp = z.in > .985 && z.folds <= z.par && neat > .85; this.res.push(z); this.load.res.push(z); this.ph = 'done'; this.phT = 0; this.say('done', z); }
  // the first pile rests as long as One Shirt did. After that you know what you're looking at
  rest() { return this.level === 0 && this.k < 1 && this.j < 3 ? 2.2 : 1.35; }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; this.phT += dt; if (this.wet) this.wash(dt);
    if (this.ph === 'gap' && this.phT > .7) this.next(); else if (this.ph === 'wait') this.next();
    else if (this.ph === 'done' && this.phT > this.rest()) { if (++this.j < this.load.items.length) this.fresh(); else { this.load.st = 'given'; this.c = null; this.ph = 'gap'; this.phT = 0; this.say('given', this.load); } }
  }
  next() {
    const L = this.loads, dry = L.filter(l => l.st === 'dry').sort((a, b) => (a.dryAt || 0) - (b.dryAt || 0) || a.i - b.i)[0]; if (dry) { this.load = dry; dry.st = 'table'; this.k++; this.j = 0; this.say('load', dry); this.fresh(); return; }
    if (!L.some(l => ['wash', 'wet', 'dryer'].includes(l.st))) { this.over = true; this.say('end'); return; } if (this.ph !== 'wait') { this.ph = 'wait'; this.phT = 0; this.say('nodry'); }
  }
  wash(dt) {
    const idle = this.ph === 'wait', L = this.loads; for (const l of L) {
      if (l.st === 'wash' && (this.t >= l.at || idle && !L.some(o => o.st === 'wet' || o.st === 'dryer'))) { const free = SLOTS.find(s => !L.some(o => o.st === 'wet' && o.slot === s)); if (free != null) { l.st = 'wet'; l.slot = free; this.say('ding', l); } }
      else if (l.st === 'wet' && this.hand !== l && this.machines.some(m => m.st === 'empty')) { l.sit += dt; if (l.real) { if (l.sit > WALK[this.level]) this.fill(l, this.machines.find(m => m.st === 'empty')); continue; } if (l.sit > SIT[this.level] && !l.late) { l.late = true; this.say('late', l); } if (l.sit > WALK[this.level]) { l.st = 'gone'; this.say('walked', l); } }      // it only counts against you while there's a dryer it could be in. The real people never mind: Inez moves theirs in the end
    }
    // with nothing on the table the dryers hurry up: waiting isn't the game. A done one gets emptied for you
    for (const m of this.machines) { if (m.st === 'run') { m.t -= dt * (idle ? 2.4 : 1); if (m.t <= 0) { m.st = 'done'; m.t = idle ? 1.2 : 2; this.say('buzz', m); } } else if (m.st === 'done') { m.t -= dt; if (m.t <= 0) { m.l.st = 'dry'; m.l.dryAt = this.t; this.say('out', m); m.l = null; m.st = 'empty'; } } }
  }
  lift(l) { if (!l || l.st !== 'wet' || this.hand) return false; this.hand = l; this.say('lift', l); return true; }
  fill(l, m) { l.st = 'dryer'; l.slot = -1; m.l = l; m.st = 'run'; m.all = m.t = 14 + 2 * l.items.length; this.say('in', m); return true; }
  // n: the dryer it was let go over, or null
  put(n) { const l = this.hand; this.hand = null; if (!l) return false; const m = this.machines.find(q => q.n === n); if (m && m.st === 'empty') return this.fill(l, m); this.say('back', { l, n }); return false; }
  // ---------------------------------------------------------------- how it went
  mark(l) { return l.st !== 'given' ? 0 : l.res.reduce((a, z) => a + z.q, 0) / l.items.length * (l.late ? .85 : 1); }
  score() {
    const L = this.loads, R = this.res, n = Math.max(1, R.length), num = s => L.filter(l => l.st === s).length, given = num('given'), gone = num('gone'), sat = L.filter(l => l.late && l.st !== 'gone').length, sharp = R.filter(z => z.sharp).length, messy = R.filter(z => z.in <= .97).length, all = L.reduce((a, l) => a + l.items.length, 0), told = k => line('spin', 'told', k);
    const rows = [['Loads', given + ' of ' + this.n], ['On the square', Math.round(R.reduce((a, z) => a + z.in, 0) / n * 100) + '%'], ['Sharp ones', sharp + ' of ' + all]]; if (gone > 1) rows.push(['Went home wet', '' + gone]); if (sat > 1) rows.push(['Sat wet', '' + sat]); if (gone) rows.push([told('walked'), '']); if (sat) rows.push([told('sitting'), '']); if (R.filter(z => z.in < .94).length > 1 && rows.length < 6) rows.push([told('messy'), '']);
    return { q: Math.round(clamp(L.reduce((a, l) => a + this.mark(l), 0) / this.n - 45 * (1 - sharp / Math.max(1, R.length)), 0, 100)), mistakes: messy + sat + gone, rows, given, n: this.n, gone, sat, messy, sharp, all, wet: this.wet, shirt: R.some(z => isShirt(z.kind)), long: R.some(z => z.kind === 'long'), clean: L.some(l => l.id === 'dez'), help: this.help };
  }
}
