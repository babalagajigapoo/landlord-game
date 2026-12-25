// Windows Up: the handles at the car wash, without pictures. arches.js draws it and listens to the thumb.
// The conveyor never stops. Hold a handle and that arch's water comes down on whatever part of a car is under it; every car keeps track of itself one pixel column at a time, so what you missed is exactly what you see.
// One thumb, one handle at a time. How far apart the cars are is worked out ahead: there's always a way to do all of them, with time to change hands and enough in the tank.
// level 0 soap and rinse, 1 convertibles, 2 the couch and a smaller tank, 3 a third handle for wax. help: two cars. up: what's been bought { soap, tank, wax, blower }
import { clamp, dice } from './frame.js';
import { line } from './words_shift.js';
// w: how long the body is. win: the driver's window, seat, back and bed are the other places water shouldn't go, in columns from the back bumper
export const SHAPE = { sedan: { w: 42, win: [19, 28] }, hatch: { w: 36, win: [11, 22] }, pickup: { w: 46, win: [24, 34], bed: [2, 21] }, van: { w: 44, win: [31, 39], back: [1, 11] }, ragtop: { w: 40, seat: [8, 28] }, boat: { w: 50, win: [22, 31] }, lifted: { w: 50, win: [23, 31], bed: [1, 20] }, midpickup: { w: 46, win: [26, 32], bed: [1, 17], back: [19, 24] }, suv3: { w: 50, win: [25, 36], back: [3, 22] }, dually: { w: 58, win: [35, 41], bed: [1, 25], back: [28, 33] } };
const PAINT = { sedan: ['red', 'blue', 'white'], hatch: ['yellow', 'orange'], pickup: ['red', 'black'], van: ['white', 'black'], ragtop: ['red', 'yellow'] };
const WHO = { roni: ['hatch', 'teal', 'window'], dot: ['boat', 'maroon', null], lonnie: ['van', 'blue', 'back'], hannah: ['lifted', 'blue', null], alexis: ['sedan', 'silver', null], pablo: ['midpickup', 'orange', null], dez: ['suv3', 'green', null] }, REAL = ['hannah', 'alexis', 'pablo', 'dez'];
const SPEED = [18, 25, 29, 25], GAP = [30, 16, 11, 9], LONG = [84, 86, 88, 90], CAP = [11, 7, 5, 4.6], FILL = [1.5, 1.6, 1.7, 1.7], WASH = [9, 8, 7, 7], WET = [3, 5, 5, 4], SPLASH = [3, 2, 2, 2], SWITCH = [.3, .3, .3, .42], LAG = .06;
export const UPS = [{}, { soap: 1 }, { soap: 1, blower: 1 }, { soap: 1, tank: 1, wax: 1 }];      // what each stage has bought, when the game doesn't say
export const DIRTY = 0, SOAPY = 1, CLEAN = 2, SHINE = 3;

export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1), L = this.level = clamp(o.level | 0, 0, 3); this.help = !!o.help; this.up = o.up || UPS[L]; this.ev = []; this.t = 0; this.over = false; this.v = SPEED[L] + (this.help && !L ? 3 : 0); this.at = this.up.wax ? [15, 66, 116] : [22, 92]; this.wash = WASH[L]; this.wetW = WET[L]; this.near = SPLASH[L]; this.cap = CAP[L] * (this.up.tank ? 1.35 : 1); this.fill = FILL[L]; this.tank = this.cap; this.dry = false; this.dries = 0; this.hand = -1; this.lag = this.at.map(() => 0); this.on = this.at.map(() => false); this.rest = 0;
    this.cars = this.plan(r); this.n = this.cars.length;
  }
  say(k, a) { this.ev.push([k, a]); }
  // ---------------------------------------------------------------- who's coming, and how far apart
  plan(r) {
    const L = this.level, out = [], far = this.v * LONG[L]; let last = null, who = r.mix(['roni', 'dot', 'lonnie', r.pick(L ? REAL : REAL.slice(1))]); const pool = [['window', 'plain', 'window', 'plain'], ['top', 'window', 'top', 'plain'], ['couch', 'top', 'couch', 'window', 'plain'], ['couch', 'top', 'window', 'top', 'plain']][L]; let bag = [];
    if (this.help) who = []; else who.splice(0, 0, null); for (let i = 0; i < 40; i++) {
      let id = null; if (i && who.length && r() < .45) { while (who.length && !(id = who.shift())); } if (!bag.length) bag = r.mix(pool); let kind = this.help ? i ? [['window'], ['top'], ['couch'], ['top', 'couch']][L][0] : ['plain', 'window', 'window', 'window'][L] : i ? bag.pop() : 'plain'; if (this.help && L > 2 && i) kind = r.pick(['top', 'couch']);
      const c = this.car(id, kind, r); c.s = this.place(c, last, out); if (!this.help && c.s + 130 + c.w > far) break; c.i = out.length; out.push(c); last = c; if (this.help && out.length > 1) break;
    } return out;
  }
  car(id, kind, r) {
    const W = WHO[id], what = W ? W[2] : kind === 'plain' ? null : kind, shape = W ? W[0] : what === 'top' ? 'ragtop' : what === 'couch' ? 'pickup' : what === 'window' ? r.pick(['sedan', 'hatch', 'van', 'pickup']) : r.pick(['sedan', 'hatch', 'van', 'pickup', 'sedan']), S = SHAPE[shape], z = what === 'top' ? S.seat : what === 'couch' ? S.bed : what === 'back' ? S.back : what ? S.win : null, col = W ? W[1] : r.pick(PAINT[shape].filter(q => q !== this.was)); this.was = col;
    return { id: id || 'neighbor', real: REAL.includes(id), shape, col, what, z, w: S.w, st: new Uint8Array(S.w), wet: new Uint8Array(S.w), nwet: 0, soaked: false, out: false };
  }
  // when each handle has to be held for a car, in conveyor pixels: the part in front of an open window, then the part behind it
  needs(c, s) { const E = []; this.at.forEach((ax, a) => { const P = c.z ? [[ax, ax + c.w - c.z[1]], [ax + c.w - c.z[0], ax + c.w]] : [[ax, ax + c.w]]; for (const [p, q] of P) if (q - p > 2) E.push({ a, p: s + p + 1, q: s + q - 1, c }); }); return E; }
  place(c, last, out) {
    if (!last) return 0; const sw = this.v * SWITCH[this.level], base = out.slice(-3).flatMap(o => this.needs(o, o.s)), all = out.flatMap(o => this.needs(o, o.s)); for (let s = last.s + last.w + GAP[this.level]; ; s++) {
      const M = this.needs(c, s); if (s < last.s + 260 && M.some(m => base.some(b => b.a !== m.a && m.p < b.q + sw && b.p < m.q + sw))) continue; if (s < last.s + 260 && this.lowest([...all, ...M]) < this.cap * .3) continue; return s;
    }
  }
  lowest(E) { E = E.slice().sort((a, b) => a.p - b.p); let lv = this.cap, t = 0, low = lv; for (const e of E) { if (e.a > 1) continue; const p = (e.p - 3) / this.v, q = (e.q + 3) / this.v; if (p > t) lv = Math.min(this.cap, lv + (p - t) * this.fill); lv -= Math.max(0, q - Math.max(t, p)); t = Math.max(t, q); low = Math.min(low, lv); } return low; }
  // ---------------------------------------------------------------- where a car is. d is how far its nose has come down the tunnel, below zero it's still out on the street
  nose(c) { return this.v * Math.max(0, this.t - 1.4) - c.s; }
  left(c) { return this.nose(c) - c.w; }
  col(c, ax) { return ax - this.left(c); }
  hold(a) { if (this.over || a === this.hand) return; const was = this.hand; this.hand = a; if (was >= 0) this.say('off', was); if (a >= 0) this.say('on', a); }
  step(dt) {
    if (this.over) return; const dx = this.v * dt; this.t += dt; const use = this.hand >= 0 && (!this.dry || this.hand === 2), water = use && this.hand < 2;      // the wax comes out of its own drum
    if (water) { this.rest = 0; this.tank -= dt; if (this.tank <= 0) { this.tank = 0; this.dry = true; this.dries++; this.say('dry'); } } else if (this.hand < 0 || this.hand === 2) { this.rest += dt; if (this.rest > .1) this.tank = Math.min(this.cap, this.tank + this.fill * dt); if (this.dry && this.tank > this.cap * .35) { this.dry = false; this.say('back'); } }
    this.at.forEach((ax, a) => { const want = use && this.hand === a; this.lag[a] = clamp(this.lag[a] + (want ? dt : -dt), 0, LAG); if (!this.on[a] && this.lag[a] >= LAG) this.on[a] = true; if (this.on[a] && this.lag[a] <= 0) this.on[a] = false; if (this.on[a]) this.pour(a, ax, dx); });
    for (const c of this.cars) if (!c.out && !c.fin) { const x = this.left(c); if (!c.came && this.nose(c) > -150) { c.came = true; this.say('come', c); } if (!c.inn && this.nose(c) > 0) { c.inn = true; this.say('in', c); } if (x > this.at[this.at.length - 1] + this.wash + 1) { c.fin = true; this.done(c); } } else if (!c.out && this.left(c) > 134) { c.out = true; this.say('gone', c); }
    if (this.cars.every(c => c.out)) { this.over = true; this.say('end'); }
  }
  pour(a, ax, dx) {
    for (const c of this.cars) { if (c.fin) continue; const m = this.col(c, ax); if (m < -this.wash || m > c.w + this.wash) continue; const p = Math.max(0, Math.ceil(m - this.wash)), q = Math.min(c.w - 1, Math.floor(m + this.wash)); let hit = 0; c.under = this.t;
      for (let i = p; i <= q; i++) { const s = c.st[i]; if (a === 0 && s === DIRTY) { c.st[i] = SOAPY; hit++; } if (a === 1 && s === SOAPY) { c.st[i] = CLEAN; hit++; } if (a === 2 && s === CLEAN) { c.st[i] = SHINE; hit++; } } if (hit) c.hit = this.t;
      if (c.z) for (let i = Math.max(c.z[0] + 1, Math.ceil(m - this.wetW)); i <= Math.min(c.z[1] - 2, Math.floor(m + this.wetW)); i++) if (!c.wet[i]) { c.wet[i] = 1; c.nwet++; if (c.nwet === 1) this.say('splash', { c, a }); if (c.nwet === 4) { c.soaked = true; c.by = a; this.say('soaked', { c, a }); } } }
  }
  // ---------------------------------------------------------------- out of the last arch: what's still on it
  need(c) { const L = []; for (let i = 0; i < c.w; i++) if (!c.z || i < c.z[0] - this.near || i > c.z[1] + this.near) L.push(i); return L; }
  done(c) {
    const N = this.need(c), bad = N.filter(i => c.st[i] < CLEAN); c.none = !N.some(i => c.st[i]); if (c.real) { if (bad.length) this.say('towel', c); for (let i = 0; i < c.w; i++) c.st[i] = Math.max(c.st[i], CLEAN); }      // the real people's cars always come out right: Terry goes over what's left
    else if (this.up.blower && bad.length && bad.length <= 5) { for (const i of bad) c.st[i] = CLEAN; c.blown = true; this.say('blow', c); }
    c.soap = N.filter(i => c.st[i] === SOAPY).length; c.dirt = N.filter(i => c.st[i] === DIRTY).length; c.shine = N.filter(i => c.st[i] === SHINE).length / N.length; c.miss = (c.soap + c.dirt) / N.length; c.good = this.mark(c) > .9; this.say('fin', c);
  }
  mark(c) { if (c.real) return 1; if (!c.fin || c.none) return 0; let g = 1 - c.miss * (this.help ? 4 : 2.6); if (this.up.wax) g -= (1 - c.shine) * .3; if (c.soaked) g -= .5 + .3 * clamp(c.nwet / Math.max(4, c.z[1] - c.z[0] - 3), 0, 1); return clamp(g, 0, 1); }
  score() {
    const F = this.cars.filter(c => c.fin), M = this.cars.filter(c => !c.real), Q = M.filter(c => c.fin), cnt = f => Q.filter(f).length, Z = Q.filter(c => c.z), wet = w => cnt(c => c.soaked && w.includes(c.what)), top = wet(['top']), win = wet(['window', 'back']), couch = wet(['couch']), none = cnt(c => c.none), soap = cnt(c => !c.none && c.soap > 3), dirt = cnt(c => !c.none && c.soap <= 3 && c.miss > .08), dull = this.up.wax ? cnt(c => !c.none && c.miss <= .08 && c.shine < .7) : 0, soaked = top + win + couch;
    const tried = this.help && M.some(c => { let n = 0; for (const v of c.st) if (v) n++; return n > c.w / 3; }), q = Math.max(tried ? 12 : 0, 100 * M.reduce((a, c) => a + this.mark(c), 0) / Math.max(1, M.length)), rows = [['Cars', F.length + ' of ' + this.n], ['Came out right', F.filter(c => c.good || c.real).length + ' of ' + this.n]], put = [], add = (n, k, label, cost) => { if (n) put.push([k ? line('arches', 'told', k) : '', cost * n, n, label]); }; if (Z.length) rows.push(['Kept dry', Z.length - soaked + ' of ' + Z.length]);
    add(top, 'top', 'Convertibles soaked', 5); add(win, 'window', 'Windows soaked', 5.1); add(couch, 'couch', 'Couches soaked', 5.2); add(none, 'missed', 'Never got wet', 8); add(soap, 'soap', 'Left with soap on', 3); add(this.dries, 'tank', 'Tank ran out', 2.5); add(dirt, null, 'Left with dirt on', 3); add(dull, null, 'No wax', 1.4);
    put.sort((a, b) => b[1] - a[1]); const T = put.filter(p => p[0]).slice(0, 3), more = () => put.filter(p => p[2] > 1 || !T.includes(p)).map(p => [p[3], '' + p[2]]), size = () => rows.length + more().length + T.reduce((a, p) => a + (p[0].length > 40 ? 2 : 1), 0); while (T.length > 1 && size() > 9) T.pop();
    return { rows: [...rows, ...more(), ...T.map(p => [p[0], ''])], q: Math.round(clamp(q, 0, 100)), soaked, top, win, couch, none, soap, dirt, dull, dries: this.dries, tops: Z.filter(c => c.what === 'top').length, good: F.filter(c => c.good).length, n: this.n, mistakes: soaked + none + soap + dirt + this.dries, help: this.help, clean: this.cars.some(c => c.id === 'dez') };
  }
}
