// Drip Dry: a round with the towel at the end of the car wash, without pictures. dripdry.js draws it and listens to the thumb.
// A wet car, seen from the front. Rub it dry. Water runs downhill, so what's still wet up top comes back down over what you did. The towel fills up, and a full one only moves water around: wring it over the bucket.
// The sun comes across. Water it reaches turns into spots, and those take a lot more rubbing. And there's a dog up in the sunroof who licks the window you just did.
// level 0 to 3: less time for each car, and more running and licking. The same things happen from the first round
import { clamp, dice } from './frame.js';
export const CW = 124, CH = 116, C = 2, GW = CW / C, GH = CH / C, N_CARS = 3;      // the car's picture, and the little squares the water's kept in
const SECS = [27, 25.5, 24, 22.5], RUN = [1.7, 1.35, 1.1, .9], LICK = [7.5, 6.3, 5.4, 4.6], SUN = [5.2, 5.8, 6.4, 7], HOLD = 560, TR = 9.5;
// three cars. roof: [half as wide at the top, at the bottom, how far down it goes]. glass: where the windshield starts and stops. hood: where the front of the car starts
export const CARS = { small: { top: 20, roof: [30, 34], glass: [28, 54], hood: 78, wide: 54, bottom: 108 }, tall: { top: 10, roof: [38, 41], glass: [18, 52], hood: 72, wide: 56, bottom: 110 }, wide: { top: 26, roof: [34, 38], glass: [33, 55], hood: 74, wide: 60, bottom: 108 } };
export function half(k, y) {      // half as wide as the car is at that height, or 0
  const q = CARS[k]; if (y < q.top || y > q.bottom) return 0; const [a, b] = q.roof, g = q.glass[1]; if (y < q.top + 4) return a - (q.top + 4 - y) * 1.6; if (y < g) return a + (b + 6 - a) * (y - q.top) / (g - q.top); if (y < q.hood) return b + 6 + (q.wide - b - 6) * Math.min(1, (y - g) / (q.hood - g) * 1.5); return q.wide - Math.max(0, y - q.bottom + 5) * .9;
}
export const inGlass = (k, x, y) => { const q = CARS[k]; return y > q.glass[0] && y < q.glass[1] && Math.abs(x - CW / 2) < half(k, y) - 5; };
export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1), L = this.level = clamp(o.level | 0, 0, 3); this.ev = []; this.t = 0; this.over = false; this.cars = []; this.n = N_CARS; this.i = -1; this.load = 0; this.rung = 0; this.wrings = 0; this.catches = 0; this.licks = 0; this.kinds = r.mix(['small', 'tall', 'wide']); this.cols = r.mix([0, 1, 2, 3, 4]).slice(0, 3); this.drops = []; this.dog = { st: 'down', t: 0, x: 0, next: 5 }; this.st = 'in'; this.st_t = 0; this.next();
  }
  say(k, a) { this.ev.push([k, a]); }
  // ---------------------------------------------------------------- a car rolls up, soaked
  next() {
    const r = this.r; this.i++; if (this.i >= this.n) { this.over = true; this.say('end'); return; } const k = this.kind = this.kinds[this.i]; this.col = this.cols[this.i]; this.car = new Uint8Array(GW * GH); this.wet = new Float32Array(GW * GH); this.spot = new Float32Array(GW * GH); this.area = 0;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = i * C + 1, y = j * C + 1; if (Math.abs(x - CW / 2) < half(k, y)) { this.car[j * GW + i] = inGlass(k, x, y) ? 2 : 1; this.area++; this.wet[j * GW + i] = r.span(.55, 1); } }
    this.left = SECS[this.level]; this.drops = []; this.nextRun = 1.2; this.sun = { x: -26, w: 15, v: SUN[this.level] }; this.dog = { st: 'down', t: 0, x: CW / 2 + r.pick([-12, 12]), next: this.i ? 3.5 : 5.5 }; this.st = 'in'; this.st_t = 0; this.now = 0; this.tick = .2; this.did = 0; this.said = 0; this.say('car', this.i);
  }
  at(x, y) { const i = Math.floor(x / C), j = Math.floor(y / C); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; }
  get dry() { let w = 0; for (let i = 0; i < this.wet.length; i++) if (this.car[i]) w += Math.min(1, this.wet[i] * 1.2 + this.spot[i] * .9) > .16 ? 1 : 0; return 1 - w / this.area; }
  // ---------------------------------------------------------------- the towel goes from one place to another. In the car's own numbers
  rub(x0, y0, x1, y1) {
    if (this.st !== 'here') return 0; const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 3)); let got = 0; const full = this.load >= 1, pull = Math.min(1, d / n / 3) * (this.level ? .4 : .5) * (1 - this.load * .35);
    for (let s = 1; s <= n; s++) {
      const X = x0 + (x1 - x0) * s / n, Y = y0 + (y1 - y0) * s / n, a = Math.max(0, Math.floor((X - TR) / C)), b = Math.min(GW - 1, Math.ceil((X + TR) / C)), e = Math.max(0, Math.floor((Y - TR * .8) / C)), f = Math.min(GH - 1, Math.ceil((Y + TR * .8) / C));
      for (let j = e; j <= f; j++) for (let i = a; i <= b; i++) { const q = j * GW + i; if (!this.car[q]) continue; const u = (i * C + 1 - X) / TR, v = (j * C + 1 - Y) / (TR * .8); if (u * u + v * v > 1) continue; if (full) { if (this.wet[q] < .4) this.wet[q] = Math.min(.4, this.wet[q] + .05); continue; } const w = Math.min(this.wet[q], pull + .02); this.wet[q] -= w; if (this.wet[q] < .05) this.wet[q] = 0; got += w; if (this.spot[q] > 0) this.spot[q] = Math.max(0, this.spot[q] - pull * .2); }
      for (const p of this.drops) if (!p.gone && p.y > 0 && Math.hypot(p.x - X, p.y - Y) < TR + 1 && !full) { p.gone = 1; got += 10; this.catches++; this.say('caught', p); }
      if (this.dog.st === 'lick' && Math.hypot(this.dog.x - X, CARS[this.kind].top - 2 - Y) < 13 && !this.dog.pet) { this.dog.pet = 1; this.dog.st = 'happy'; this.dog.t = 0; this.say('pet', this.dog); }
    }
    if (!full) { this.load = Math.min(1, this.load + got / HOLD); if (this.load >= 1) this.say('full'); } this.did += got; return got;
  }
  // over the bucket, side to side. Every quick swipe gets a bit out
  wring(k) { if (this.load <= 0) return; const was = this.load; this.load = Math.max(0, this.load - .3 * k); this.say('wring', was - this.load); if (this.load <= .02) { this.load = 0; this.wrings++; this.say('rung'); } }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; this.st_t += dt; if (this.st === 'in') { if (this.st_t > 1.1) { this.st = 'here'; this.st_t = 0; } return; } if (this.st === 'out') { if (this.st_t > 1.25) this.next(); return; }
    this.left -= dt; this.water(dt); this.bake(dt); this.lick(dt); if ((this.tick = (this.tick || 0) - dt) <= 0) { this.tick = .2; this.now = this.dry; } if (this.left < 6 && !this.said) { this.said = 1; this.say('hurry'); } if (this.now > .985 && this.dog.st !== 'lick' && !this.drops.some(p => p.y > 0 && !p.gone)) { this.leave(true); return; } if (this.left <= 0) this.leave(false);
  }
  leave(good) { let s = 0; for (let i = 0; i < this.spot.length; i++) if (this.spot[i] > .3) s++; this.cars.push({ dry: this.dry, spots: s / this.area, secs: SECS[this.level] - this.left, good }); this.st = 'out'; this.st_t = 0; this.drops = []; this.dog.st = 'down'; this.say('gone', this.cars[this.cars.length - 1]); }
  // a bead hangs there and gets fat first, so you can see which one's going next
  water(dt) {
    this.nextRun -= dt; if (this.nextRun <= 0) { this.nextRun = RUN[this.level] * this.r.span(.7, 1.3); const r = this.r; for (let k = 0; k < 40; k++) { const i = r.int(0, GW - 1), j = Math.floor(Math.pow(r(), 1.5) * GH * .75), q = j * GW + i; if (this.car[q] && this.wet[q] > .35) { this.drops.push({ x: i * C + 1, y: j * C + 1, t: 0, amt: 16 + r() * 18, w: r() * 6, side: r() < .5 ? -1 : 1 }); break; } } }
    for (const p of this.drops) { p.t += dt; if (p.gone || p.t < .7) continue; p.y += (15 + this.level * 2) * dt; p.x += Math.sin(p.w + p.y * .22) * 5 * dt; const q = this.at(p.x, p.y); if (q < 0 || !this.car[q]) { p.gone = 1; if (p.y > 40) this.say('drop', p); continue; } p.amt -= 6 * dt; for (const o of [0, 1]) if (this.car[q + o] && this.wet[q + o] < .62) { this.wet[q + o] = .62; } if (p.amt <= 0) p.gone = 1; } this.drops = this.drops.filter(p => !p.gone);
  }
  bake(dt) { const s = this.sun; s.x += s.v * dt; const a = Math.max(0, Math.floor((s.x - s.w) / C)), b = Math.min(GW - 1, Math.floor((s.x + s.w) / C)); let any = 0; for (let j = 0; j < GH; j++) { const o = Math.round((j - GH / 2) * .35); for (let i = a + o; i <= b + o; i++) { if (i < 0 || i >= GW) continue; const q = j * GW + i; if (!this.car[q] || this.wet[q] < .12) continue; const k = dt * .42; this.wet[q] = Math.max(0, this.wet[q] - k); this.spot[q] = Math.min(1, this.spot[q] + k * (((i * 7 + j * 13) % 5) < 3 ? 1.1 : .25)); any++; } } if (any > 60 && !this.baked) { this.baked = 1; this.say('bake'); } }
  // the dog comes up through the sunroof, has a look, and then leans over and licks the glass, but only glass you've done
  lick(dt) {
    const d = this.dog, q = CARS[this.kind]; d.t += dt; if (d.st === 'down') { d.next -= dt; if (d.next <= 0) { d.st = 'up'; d.t = 0; d.pet = 0; d.x = CW / 2 + this.r.pick([-14, 0, 14]); this.say('dogup', d); } }
    else if (d.st === 'up') { if (d.t > 1.1) { d.st = this.clean(d.x) > .45 ? 'lick' : 'look'; d.t = 0; } } else if (d.st === 'look') { if (d.t > .8) { if (this.clean(d.x) > .45) { d.st = 'lick'; d.t = 0; } else { d.st = 'down'; d.t = 0; d.next = LICK[this.level] * .6; } } }
    else if (d.st === 'lick') { const k = Math.floor(d.t / .42); if (k !== d.k) { if (!k) this.licks++; d.k = k; this.say('lick', d); const X = d.x + Math.sin(d.t * 5) * 8, y0 = q.glass[0] + 1; for (let y = y0; y < y0 + 15; y += C) for (let x = X - 5; x <= X + 5; x += C) { const n = this.at(x, y); if (n >= 0 && this.car[n] === 2) this.wet[n] = Math.max(this.wet[n], .8); } } if (d.t > 2) { d.st = 'down'; d.t = 0; d.k = -1; d.next = LICK[this.level] * this.r.span(.8, 1.2); } }
    else if (d.st === 'happy' && d.t > .9) { d.st = 'down'; d.t = 0; d.k = -1; d.next = LICK[this.level] * 1.8; }
  }
  clean(X) { const q = CARS[this.kind]; let n = 0, k = 0; for (let y = q.glass[0] + 2; y < q.glass[0] + 15; y += C) for (let x = X - 7; x <= X + 7; x += C) { const i = this.at(x, y); if (i >= 0 && this.car[i] === 2) { n++; if (this.wet[i] < .16) k++; } } return n ? k / n : 0; }
  // ---------------------------------------------------------------- how it went
  score() {
    const Q = this.cars.map(c => clamp((c.dry - .3) / .68, 0, 1) * 88 + clamp((c.good ? 1 : 0) * (1 - (c.secs - SECS[this.level] * .62) / (SECS[this.level] * .38)), 0, 1) * 12 - c.spots * 60), q = Q.reduce((a, b) => a + Math.max(0, b), 0) / this.n, D = this.cars.map(c => Math.round(c.dry * 100));
    return { q: Math.round(clamp(q, 0, 100)), mistakes: this.cars.filter(c => c.dry < .7).length, D, rows: [['Cars all the way dry', this.cars.filter(c => c.good || c.dry > .955).length + ' of ' + this.n], ['How dry, on average', Math.round(D.reduce((a, b) => a + b, 0) / Math.max(1, D.length)) + '%'], ['Drips caught', '' + this.catches], ['Times the dog licked it', '' + this.licks]], licks: this.licks, spots: this.cars.reduce((a, c) => a + c.spots, 0) / Math.max(1, this.cars.length) };
  }
}
