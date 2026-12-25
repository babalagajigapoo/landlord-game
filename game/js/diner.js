// Short Order: a shift at Hal's Diner. (Patty, round 2)
//
//   const r = await startShift({ root, name, level, sound, reduceMotion, test })
//   r = { stars: 0-3, tips, served, burnt, perfect, quit, best, left, neighbors: [{ id, mood }] }
//
// Optional: neighbors: ['dot', ...] (who may drop in; default all of them), modesty: true (grawlix instead of
// swears), teach: true/false (force the lesson on or off), buzz(ms) (phone buzz), test: true or { seed, onView }.
// retired: true once the diner is yours (Kip 2026-12-23): Hal has retired, so he's gone from the start and never comes back, Lonnie has the grill, no retire event,
// Hal's callouts are quiet (his lesson shows as plain banners), lines that name Hal are skipped, and the nod is Mags's.
//
// Two halves: Sim is the whole game with no pictures (the robot players use it), View draws it and takes the taps.

// ================================================================ the menu
// t: seconds for the ring to go all the way round, gold: where the gold zone sits on it, tip: dollars
import * as YOU from './fix/you.js';
export const FOODS = {
  egg:      { name: 'EGG',     say: 'eggs',        t: 4.6, gold: [0.55, 0.80], steps: 2, tip: 1.0, note: 'Tap in the gold to flip. Again to serve.' },
  hash:     { name: 'HASH',    say: 'hash browns', t: 6.6, gold: [0.55, 0.78], steps: 2, tip: 1.2, note: 'Slow and golden. Like Hal.' },
  toast:    { name: 'TOAST',   say: 'toast',       t: 3.8, gold: [0.52, 0.76], steps: 1, tip: 0.8, note: 'One side. One tap. Done.' },
  bacon:    { name: 'BACON',   say: 'bacon',       t: 3.9, gold: [0.54, 0.76], steps: 2, tip: 1.4, note: 'Quick. Blink and it burns.' },
  pancake:  { name: 'CAKE',    say: 'pancakes',    t: 5.6, gold: [0.55, 0.79], steps: 2, tip: 1.6, note: 'No ring! Flip when the bubbles stop.' },
  patty:    { name: 'PATTY',   say: 'a patty',     t: 7.4, gold: [0.56, 0.76], steps: 2, tip: 2.4, note: 'Pays big. Burns angry.' },
  omelette: { name: 'OMLET',   say: 'an omelette', t: 6.4, gold: [0.52, 0.78], steps: 1, tip: 2.6, note: 'Swipe across it in the gold to fold.' },
};
const ORDER = ['egg', 'hash', 'toast', 'bacon', 'pancake', 'patty', 'omelette'];
const NOD = 10;                       // good flips in a row before Hal nods
const PERFECT = 0.42;                 // how much of the gold zone is the bright middle

// one row per level; after the last one it keeps getting faster
const LEVELS = [
  { dur: 90,  cells: 4, menu: 2, seats: 3, wait: 44, gap: 8.6, speed: 0.92, zone: 1.12, items: [1, 1, 2],       events: ['retire'] },
  { dur: 95,  cells: 4, menu: 3, seats: 3, wait: 40, gap: 7.4, speed: 0.98, zone: 1.06, items: [1, 2, 2],       events: ['raccoon'] },
  { dur: 100, cells: 6, menu: 4, seats: 4, wait: 38, gap: 6.4, speed: 1.02, zone: 1.02, items: [1, 2, 2],       events: ['otis', 'raccoon'] },
  { dur: 100, cells: 6, menu: 5, seats: 4, wait: 33, gap: 6.0, speed: 1.06, zone: 1.00, items: [1, 2, 2, 3],    events: ['gas', 'retire'] },
  { dur: 105, cells: 6, menu: 6, seats: 4, wait: 31, gap: 5.6, speed: 1.10, zone: 0.97, items: [1, 2, 2, 3],    events: ['inspector', 'raccoon'] },
  { dur: 110, cells: 8, menu: 7, seats: 4, wait: 29, gap: 5.0, speed: 1.13, zone: 0.95, items: [2, 2, 3],       events: ['bus', 'otis'] },
  { dur: 115, cells: 8, menu: 7, seats: 4, wait: 27, gap: 4.6, speed: 1.18, zone: 0.92, items: [2, 2, 3, 3],    events: ['inspector', 'gas', 'raccoon'] },
  { dur: 120, cells: 8, menu: 7, seats: 4, wait: 25, gap: 4.4, speed: 1.22, zone: 0.90, items: [2, 3, 3],       events: ['bus', 'raccoon', 'retire'], special: true },
];
const STARS = [   // tips needed for 1, 2 and 3 stars (tuned with the robot players)
  [5, 14, 29], [8, 20, 42], [11, 28, 58], [13, 34, 72], [16, 42, 88], [20, 52, 114], [22, 60, 130], [24, 62, 138],
];
export function levelSpec(level) {
  const n = Math.max(1, Math.floor(level || 1)), i = Math.min(n, LEVELS.length) - 1, over = Math.min(8, Math.max(0, n - LEVELS.length));
  const L = { ...LEVELS[i], n };
  L.speed *= 1 + over * 0.03; L.wait *= 1 - over * 0.025; L.zone *= 1 - over * 0.015;
  L.stars = STARS[i].slice();
  L.menu = ORDER.slice(0, L.menu);
  L.fresh = n === 1 ? null : n <= 6 ? L.menu[L.menu.length - 1] : null;
  return L;
}

// once the diner is yours (retired): lines.json "after_sale" (Moss) takes the place of those lists: results 1-3 and quit are Mags's, Gerald's order, Lonnie's start
const afterSale = L => { const A = L && L.after_sale; if (!A) return L; const o = Object.assign({}, L, { results: Object.assign({}, L.results, A.results), people: Object.assign({}, L.people), lonnie: Object.assign({}, L.lonnie, A.lonnie) }); for (const id in A.people || {}) o.people[id] = Object.assign({}, L.people[id], A.people[id]); return o; };
const NEIGHBORS = ['dot', 'gerald', 'roni', 'feather', 'grandma'], HAL_NAMED = /\bhal('s)?\b/i;   // Lonnie works the line, so he's always here
const REGULARS = ['trucker', 'nurse', 'mail', 'jogger', 'punk', 'cowboy', 'painter', 'beanie', 'blonde'];

function rngFrom(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ================================================================ the game itself
export class Sim {
  constructor({ level = 1, seed = 1, teach = false, neighbors, retired = false } = {}) {
    this.retired = !!retired;
    this.L = levelSpec(level); this.rnd = rngFrom(seed * 7919 + level * 104729);
    this.t = 0; this.left = this.L.dur; this.over = false;
    this.cells = Array.from({ length: this.L.cells }, () => null);
    this.seats = Array.from({ length: 4 }, () => null);
    this.tips = 0; this.served = 0; this.burnt = 0; this.perfect = 0; this.combo = 0; this.best = 0; this.lost = 0; this.batchBest = 0;
    this.nodT = 0; this.nextNod = NOD; this.gasT = 0; this.rush = false; this.coffee = level >= 2 ? 3 : 0; this.coffeeT = 0;
    this.fogT = 0; this.recent = []; this.raccoon = null; this.nextIn = 0.4; this.made = 0; this.uid = 0; this.said10 = false;
    this.out = []; this.moods = {};
    this.guests = this.shuffle((neighbors || NEIGHBORS).filter(n => NEIGHBORS.includes(n)));
    this.crowd = this.shuffle(REGULARS.slice()); this.bus = 0; this.busFood = null;
    this.tut = teach ? 'bin' : null;
    const ev = this.L.events.filter(e => !(this.retired && e === 'retire')), d = this.L.dur;
    this.events = ev.map((e, i) => ({ e, at: ev.length === 1 ? d * 0.42 : d * (0.22 + 0.42 * i / (ev.length - 1)) }));
    if (this.L.special) { this.specialAt = [d * 0.18, d * 0.6]; }
  }
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  emit(k, o = {}) { this.out.push({ k, ...o }); }

  // where the gold sits for this item: [start, end, perfectStart, perfectEnd]
  zone(it) {
    const g = FOODS[it.type].gold, mid = (g[0] + g[1]) / 2, half = (g[1] - g[0]) / 2 * this.L.zone;
    if (this.nodT > 0 && !it.burnt) return [0.12, 0.99, 0.12, 0.99];
    return [mid - half, mid + half, mid - half * PERFECT, mid + half * PERFECT];
  }
  rate(it) {
    let r = this.L.speed / FOODS[it.type].t;
    if (this.gasT > 0) r *= 1.55;
    if (this.tut) { const z = this.zone(it); r = it.f < z[2] ? r * 1.5 : it.f < z[3] ? r * 0.06 : 0; }
    return r;
  }

  // ---------------------------------------------------------------- customers
  makeOrder(n) {
    const M = this.L.menu, out = [], nMade = this.made;
    if (this.bus > 0) return [this.busFood];
    if (this.L.n === 1 && nMade < 2) return [nMade === 0 ? 'egg' : 'hash'];
    if (this.L.fresh && (nMade === 0 || nMade === 2)) out.push(this.L.fresh);
    while (out.length < n) {
      const f = this.rnd() < 0.3 ? M[M.length - 1 - Math.floor(this.rnd() * Math.min(3, M.length))] : this.pick(M);
      if (out.filter(x => x === f).length < 2) out.push(f);
    }
    return out.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  }
  sit(id) {
    const free = [0, 1, 2, 3].filter(i => !this.seats[i]);
    if (this.seats.filter(Boolean).length >= this.L.seats || !free.length) return null;
    const seat = [1, 2, 0, 3].find(i => free.includes(i));
    let special = false;
    if (!id) {
      if (this.specialAt && this.specialAt.length && this.t >= this.specialAt[0] && !this.bus) { this.specialAt.shift(); special = true; }
      const wantGuest = this.guests.length && (this.made === 0 || this.rnd() < 0.5);
      if (this.made === 0 && this.guests.includes('dot') && this.L.n === 1) { id = 'dot'; this.guests.splice(this.guests.indexOf('dot'), 1); }
      else if (wantGuest) id = this.guests.shift();
      else { if (!this.crowd.length) this.crowd = this.shuffle(REGULARS.filter(r => !this.seats.some(c => c && c.id === r))); id = this.crowd.shift(); }
    }
    let need = special ? ['egg', 'hash', 'bacon', 'pancake'] : this.makeOrder(this.pick(this.L.items));
    if (id === 'gerald' && !this.tut && !this.bus && !special) need = need.map(() => 'any').slice(0, 2);
    const total = this.L.wait * (0.72 + 0.2 * need.length) * (id === 'dot' ? 1.15 : id === 'grandma' ? 1.25 : 1) * (this.bus ? 1.1 : 1) * (special ? 1.15 : 1);
    const c = { uid: ++this.uid, id, seat, need, got: need.map(() => null), state: 'in', st: 0, wait: total, total, special, hot: 0, film: id === 'otis', check: id === 'inspector', shown: need.find(n => n !== 'any') };
    this.seats[seat] = c; this.made++;
    if (this.bus > 0) this.bus--;
    this.emit('arrive', { c }); if (special) this.emit('special', { c });
    return c;
  }
  waiting() { return this.seats.filter(c => c && c.state === 'wait'); }

  // ---------------------------------------------------------------- what the thumb can do
  drop(type) {
    if (this.over || !this.L.menu.includes(type)) return false;
    if (this.tut && (this.tut !== 'bin' || type !== 'egg')) { this.emit('tutno'); return false; }
    const n = this.cells.length, cols = n / 2;
    // nearest free spot, front row first, from the middle out
    const list = this.cells.map((c, i) => i).filter(i => !this.cells[i]).sort((a, b) => this.reach(a, cols) - this.reach(b, cols));
    if (!list.length) { this.emit('full'); return false; }
    const i = list[0]; this.cells[i] = { uid: ++this.uid, type, step: 0, f: 0, q: [], slop: 0, burnt: false, bt: 0, fire: 0, lid: 0, flip: 0 };
    this.emit('drop', { i, type });
    if (this.tut === 'bin') { this.tut = 'wait1'; this.emit('tut'); }
    return true;
  }
  reach(i, cols) { return (i < cols ? 0.5 : 0) + Math.abs((i % cols) - (cols - 1) / 2) * 0.3; }
  tapCell(i, swipe = false) {
    const it = this.cells[i]; if (!it || this.over) return false;
    if (it.fire > 0) {
      it.lid++;
      if (it.lid >= 2) { this.cells[i] = null; this.emit('out', { i }); } else this.emit('lid', { i });
      return true;
    }
    if (it.burnt) { this.cells[i] = null; this.emit('scrape', { i, type: it.type }); return true; }
    const z = this.zone(it), F = FOODS[it.type];
    if (it.f < 0.10) return false;                                      // a double tap is not a mistake
    if (this.tut && it.f < z[0]) { this.emit('tutno'); return false; }
    if (it.type === 'omelette' && !swipe && it.f >= z[0]) { this.emit('fold', { i }); return false; }
    if (it.f < z[0]) { it.slop++; this.combo = 0; this.nextNod = NOD; this.emit('early', { i }); return true; }
    let q, k;
    if (it.f <= z[1]) {
      const p = it.f >= z[2] && it.f <= z[3];
      q = p ? 1 : 0.8; k = p ? 'perfect' : 'gold'; if (p) this.perfect++;
      this.combo++; this.best = Math.max(this.best, this.combo);
    } else { q = 0.4; k = 'late'; this.combo = 0; this.nextNod = NOD; }
    q = Math.max(0.15, q - 0.25 * it.slop); it.slop = 0; it.q.push(q); it.step++;
    this.emit(k, { i, combo: this.combo, type: it.type, last: it.step >= F.steps });
    if (this.combo >= this.nextNod && !this.tut) { this.nodT = 6; this.nextNod = this.combo + 16; this.emit('nod'); }
    if (it.step >= F.steps) { this.cells[i] = null; this.deliver(i, it); if (this.tut) { this.tut = 'bell'; this.emit('tut'); } }
    else { it.f = 0; if (this.tut) { this.tut = 'wait2'; this.emit('tut'); } }
    return true;
  }
  deliver(i, it) {
    const q = it.q.reduce((a, b) => a + b, 0) / it.q.length;
    let best = null, slot = -1;
    for (const want of [it.type, 'any']) {
      for (const c of this.seats) if (c && (c.state === 'wait' || c.state === 'in')) {
        const s = c.need.findIndex((n, k) => n === want && !c.got[k]);
        if (s >= 0 && (!best || this.score(c) < this.score(best))) { best = c; slot = s; }
      }
      if (best) break;
    }
    if (!best) { this.tips = Math.max(0, this.tips - 1); this.emit('snack', { i, type: it.type }); return; }
    best.got[slot] = { type: it.type, q, land: 0.42 };
    if (best.special && !best.hot) best.hot = 16;
    this.emit('fly', { i, type: it.type, c: best, slot });
  }
  score(c) { return c.wait / c.total - (c.special ? 0.3 : 0); }
  ready(c) { return !!c && c.state === 'wait' && c.got.every(g => g && g.land <= 0); }
  ring() {
    if (this.over) return false;
    if (this.tut && this.tut !== 'bell') { this.emit('tutno'); return false; }
    const list = this.seats.filter(c => this.ready(c)), scared = this.raccoon && this.shoo();
    if (!list.length) { this.emit('bell', { n: 0, scared }); return !!scared; }
    const batch = [0, 1, 1.3, 1.6, 2][list.length]; this.batchBest = Math.max(this.batchBest, list.length);
    let sum = 0;
    for (const c of list) {
      const q = c.got.reduce((a, g) => a + g.q, 0) / c.got.length, p = c.wait / c.total;
      let v = c.got.reduce((a, g) => a + FOODS[g.type].tip * g.q, 0) * (0.75 + 0.5 * p) * (1 + Math.min(this.combo, 20) * 0.025) * batch;
      if (this.rush) v *= 1.4; if (c.film && q >= 0.85) v *= 2;
      if (c.special) v = c.hot > 0 || c.cold !== true ? v * 1.6 : v * 0.8;
      v = Math.max(1, Math.round(v)); c.tip = v; c.q = q; sum += v; this.tips += v; this.served++;
      c.state = 'eat'; c.st = 0; this.mood(c, q >= 0.75 ? 2 : q >= 0.45 ? 1 : 0);
      if (c.check && !c.fined) { this.tips += 5; this.emit('clean', { n: 5, c }); }
    }
    this.emit('bell', { n: list.length, list, sum, batch });
    this.nextIn = Math.min(this.nextIn, 1.6);
    if (this.tut === 'bell') { this.tut = null; this.nextIn = 1.4; this.emit('tut', { done: true }); }
    return true;
  }
  mood(c, m) { if (NEIGHBORS.includes(c.id)) this.moods[c.id] = Math.max(m, this.moods[c.id] == null ? 0 : this.moods[c.id]); }
  pour(seat) {
    const c = this.seats[seat]; if (!c || c.state !== 'wait' || this.over || this.tut || this.L.n < 2) return false;
    if (c.wait / c.total > 0.92) return false;
    if (this.coffee <= 0) { this.emit('dry', { seat }); return false; }
    this.coffee--; c.wait = Math.min(c.total, c.wait + c.total * 0.4); this.emit('coffee', { c }); return true;
  }
  shoo() {
    const r = this.raccoon; if (!r || r.state !== 'up') return false;
    r.state = 'oh'; r.t = 0; const n = 2; this.tips += n; this.emit('shoo', { n }); return true;
  }

  // ---------------------------------------------------------------- time
  update(dt) {
    if (this.over) return;
    this.t += dt;
    if (this.tut) {                                    // nobody touching the lesson? Hal gives up and opens anyway
      if (this.tut !== this.tutWas) { this.tutWas = this.tut; this.tutT = 0; }
      this.tutT += dt; if (this.tutT > 25) { this.tut = null; this.emit('tut', { done: true }); }
    }
    if (!this.tut) {
      this.left -= dt;
      if (!this.rush && this.left <= 26) { this.rush = true; this.nextIn = Math.min(this.nextIn, 0.4); this.emit('rush'); }
      if (!this.said10 && this.left <= 10) { this.said10 = true; this.emit('last'); }
      if (this.left <= 0) { this.finish(); return; }
      this.nodT = Math.max(0, this.nodT - dt); this.gasT = Math.max(0, this.gasT - dt); this.fogT = Math.max(0, this.fogT - dt);
      if (this.L.n >= 2 && this.coffee < 3) { this.coffeeT += dt; if (this.coffeeT > 13) { this.coffeeT = 0; this.coffee++; this.emit('brewed'); } }
      while (this.events.length && this.L.dur - this.left >= this.events[0].at) this.event(this.events.shift().e);
    }
    // who walks in
    if (this.tut) { if (!this.made) this.sit(); }
    else {
      this.nextIn -= dt;
      const busy = this.seats.filter(c => c && c.state !== 'eat' && c.state !== 'bye').length;
      if (busy === 0) this.nextIn = Math.min(this.nextIn, 0.9);
      if (this.nextIn <= 0 && this.left > 9) {
        if (this.sit(this.guestStar)) { this.guestStar = null; this.nextIn = this.bus > 0 ? 0.35 : this.L.gap * (this.rush ? 0.5 : 1) * (0.8 + this.rnd() * 0.4) * (this.made < 3 ? 0.75 : 1); }
        else this.nextIn = 0.4;
      }
    }
    for (let s = 0; s < 4; s++) {
      const c = this.seats[s]; if (!c) continue;
      c.st += dt;
      for (const g of c.got) if (g && g.land > 0) { g.land -= dt; if (g.land <= 0) { this.emit('land', { c }); if (this.ready(c)) this.emit('ready', { c }); } }
      if (c.state === 'in') { if (c.st > 0.6) { c.state = 'wait'; c.st = 0; this.emit('order', { c }); if (this.ready(c)) this.emit('ready', { c }); } }
      else if (c.state === 'wait') {
        if (!this.tut) {
          c.wait -= dt * (this.ready(c) ? 0.4 : 1);
          if (c.hot > 0) { c.hot -= dt; if (c.hot <= 0 && !this.ready(c)) { c.cold = true; this.emit('cold', { c }); } }
          if (!c.moan && c.wait / c.total < 0.4) { c.moan = true; this.emit('moan', { c }); }
          if (c.wait <= 0) { c.state = 'mad'; c.st = 0; this.lost++; this.combo = 0; this.nextNod = NOD; this.mood(c, 0); this.emit('left', { c }); }
        }
      } else if (c.state === 'eat') { if (c.st > 1.7) { c.state = 'bye'; c.st = 0; } }
      else if (c.st > 0.55) this.seats[s] = null;
    }
    // the grill
    for (let i = 0; i < this.cells.length; i++) {
      const it = this.cells[i]; if (!it) continue;
      if (!it.burnt) {
        const was = it.f, z = this.zone(it); it.f += dt * this.rate(it);
        if (this.nodT > 0) it.f = Math.min(it.f, 0.9);
        if (was < z[0] && it.f >= z[0] && this.nodT <= 0) this.emit('ingold', { i });
        if (it.f >= 1) { it.burnt = true; it.f = 1; it.bt = 0; this.burnt++; this.combo = 0; this.nextNod = NOD; this.emit('burnt', { i }); this.smoky(); }
      } else {
        it.bt += dt;
        if (!it.fire && it.bt > (it.type === 'patty' ? 1.6 : it.type === 'bacon' ? 2.6 : 4)) {
          it.fire = 0.01; this.emit('fire', { i });
          const insp = this.seats.find(c => c && c.check && !c.fined && c.state === 'wait');
          if (insp) { insp.fined = true; this.tips = Math.max(0, this.tips - 4); this.emit('fined', { n: 4, c: insp }); }
        } else if (it.fire) {
          it.fire += dt;
          if (it.fire > 5) {                                       // a fire left alone lights up its neighbors
            it.fire = 0.01; const cols = this.cells.length / 2;
            for (const j of [i - 1, i + 1, i - cols, i + cols]) { const o = this.cells[j]; if (o && !o.burnt && Math.abs(j % cols - i % cols) <= 1) { o.f = Math.max(o.f, 0.9); } }
          }
        }
      }
    }
    // the raccoon
    const r = this.raccoon;
    if (r) {
      r.t += dt;
      if (r.state === 'up') {
        if (!this.cells[r.i] || this.cells[r.i].burnt) { const o = this.lunch(); if (o >= 0) r.i = o; else if (r.t > 3) { r.state = 'down'; r.t = 0; } }
        if (r.state === 'up' && r.t > 5.2 && this.cells[r.i]) { r.food = this.cells[r.i].type; this.cells[r.i] = null; r.state = 'got'; r.t = 0; this.emit('stolen', { i: r.i, type: r.food }); }
      } else if (r.t > (r.state === 'got' ? 1.3 : 0.6)) this.raccoon = null;
    }
  }
  lunch() { const cols = this.cells.length / 2, a = this.cells.map((c, i) => i).filter(i => i >= cols && this.cells[i] && !this.cells[i].burnt && this.cells[i].type !== 'omelette'); return a.length ? this.pick(a) : -1; }
  smoky() {
    this.recent = this.recent.filter(t => this.t - t < 9); this.recent.push(this.t);
    if (this.recent.length >= 3 && this.fogT <= 0) { this.recent = []; this.fogT = 9; this.emit('fog'); }
  }
  event(e) {
    if (e === 'retire' || e === 'gas') { if (e === 'gas') this.gasT = 7; this.emit(e); }
    else if (e === 'raccoon') { const i = this.lunch(); if (i < 0) { if (this.left > 30) this.events.unshift({ e, at: this.L.dur - this.left + 1.5 }); return; } this.raccoon = { state: 'up', t: 0, i }; this.emit('raccoon'); }
    else if (e === 'otis' || e === 'inspector') { this.guestStar = e; this.nextIn = Math.min(this.nextIn, 1); }
    else if (e === 'bus') { this.bus = 5; this.busFood = this.pick(this.L.menu.filter(f => f !== 'omelette' && f !== 'patty')); this.nextIn = 0.3; this.emit('bus', { type: this.busFood }); }
  }
  finish() {
    if (this.over) return;
    const auto = this.seats.filter(c => this.ready(c)); if (auto.length) { this.tut = null; this.ring(); }
    this.over = true; this.left = 0; this.emit('over');
  }
  stars() { const s = this.L.stars; return this.tips >= s[2] ? 3 : this.tips >= s[1] ? 2 : this.tips >= s[0] ? 1 : 0; }
  result(quit = false) {
    return { stars: quit ? 0 : this.stars(), tips: this.tips, served: this.served, burnt: this.burnt, perfect: this.perfect, quit, best: this.best, left: this.lost, neighbors: Object.keys(this.moods).map(id => ({ id, mood: ['bad', 'ok', 'happy'][this.moods[id]] })) };
  }
}

// ================================================================ pictures, sound and the thumb
const INK = '#342438', NAVY = '#22285a', NAVY2 = '#2f3778', CREAM = '#fdf3d8', GOLDC = '#ffd23c', RED = '#e8464c', GREEN = '#5ac86e';
const BASE = new URL('../', import.meta.url);
const SHEETS = {};
function img(src) { return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + src)); i.src = src; }); }
async function sheet(name, path) {
  if (SHEETS[name]) return SHEETS[name];
  const j = await (await fetch(new URL(path + '.json', BASE))).json();
  j.img = await img(new URL(path + '.png', BASE).href);
  return (SHEETS[name] = j);
}
async function loadAll() {
  if (!document.querySelector('link[data-diner], link[href*="css/diner.css"]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.diner = '1'; l.href = new URL('css/diner.css', BASE).href;
    await new Promise(r => { l.onload = l.onerror = r; setTimeout(r, 1500); document.head.appendChild(l); });
  }
  if (!SHEETS.lines) SHEETS.lines = await (await fetch(new URL('assets/diner/lines.json', BASE))).json();
  await Promise.all([sheet('d', 'assets/diner/diner'), sheet('p', 'assets/sprites/people').catch(() => null), sheet('fx', 'assets/sprites/fx').catch(() => null)]);
  try { await document.fonts.load('22px KP'); } catch (e) {}
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const back = t => { const c = 1.9; t = clamp(t, 0, 1) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const NAMES = { otis: 'OTIS', inspector: 'INSPECTOR', trucker: 'TRUCKER', nurse: 'NURSE', mail: 'MAIL', jogger: 'JOGGER', punk: 'PUNK', cowboy: 'COWBOY', painter: 'PAINTER', beanie: 'NIGHT OWL', blonde: 'BIG DATE' };
// Day names follow the game's own day (o.weekday, 'Monday'...). [with a day, without one]
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayOf = (w, back = 0) => { const i = DAYS.findIndex(d => d.toLowerCase() === String(w || '').trim().toLowerCase()); return i < 0 ? '' : DAYS[(i + 7 - back) % 7]; };
const SHIFTS = [['The Quiet {day}', 'The Quiet One'], 'Toast Day', 'The Bacon Situation', 'Pancake Weather', ['Meat {day}', "Meat O'Clock"], 'The Fold', 'Everybody\'s Hungry', 'The Hal Special'];

class View {
  constructor(o, sim) {
    this.o = o; this.sim = sim; this.rm = !!o.reduceMotion; this.LN = sim.retired ? afterSale(SHEETS.lines) : SHEETS.lines; this.time = 0;
    this.el = document.createElement('div'); this.el.className = 'dn' + (this.rm ? ' dn-rm' : ''); o.root.appendChild(this.el);
    this.cv = document.createElement('canvas'); this.el.appendChild(this.cv); this.c = this.cv.getContext('2d');
    this.safe = document.createElement('i'); this.safe.className = 'dn-safe'; this.el.appendChild(this.safe);
    this.parts = []; this.pops = []; this.flies = []; this.puffs = []; this.slides = [];
    this.anim = sim.cells.map(() => ({})); this.binHit = {}; this.bellT = 9; this.tipShow = 0; this.tipBump = 9; this.comboT = 9; this.shakeT = 0; this.shakeN = 0; this.flash = 0; this.freeze = 0;
    this.hal = { mode: sim.retired ? 'retired' : 'in', t: 0 }; this.lon = { mode: 'idle', t: 0 }; this.mags = { x: 65, to: 65, t: 0 };
    this.cook = null; this.cust = null; this.banner = null; this.lx = this.lonTo = sim.retired ? 15 : 43; this.hx = this.halTo = sim.retired ? -60 : 15; this.used = {}; this.count = 0; this.lastTick = 11; this.hand = null; this.rngV = rngFrom(((sim.L.n * 77) ^ (o.seed || 5)) + 3);
    this.layout(); this.idleT = 9;
  }
  sound(n, o) { if (this.mute) return; try { this.o.sound && this.o.sound(n, o); } catch (e) {} }
  buzz(n) { if (!this.mute && this.o.buzz) try { this.o.buzz(n); } catch (e) {} }

  // ---------------------------------------------------------------- where everything goes (art pixels, about 130 wide)
  layout() {
    const w = this.el.clientWidth || 390, h = this.el.clientHeight || 844, dpr = Math.min(4, window.devicePixelRatio || 1);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    const s = Math.max(1, Math.min(Math.floor(W / 130), Math.floor(H / 232)));
    this.s = s; this.dpr = dpr; this.cv.width = W; this.cv.height = H; this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    const AW = this.AW = Math.ceil(W / s), AH = this.AH = Math.ceil(H / s), cs = getComputedStyle(this.safe), k = dpr / s;
    this.k = k;                                                  // css pixels -> art pixels
    const st = Math.round((parseFloat(cs.paddingTop) || 0) * k), sb = Math.round((parseFloat(cs.paddingBottom) || 0) * k);
    const free = AH - st - sb - 21 - 9 - 34, n = this.sim.cells.length, cols = n / 2, L = this.g = {};
    L.hud = st; L.din = st + 21;
    const strip = clamp(Math.round(free * 0.158), 28, 36), bins = clamp(Math.round(free * 0.185), 32, 44), rest = free - strip - bins;
    const din = Math.round(rest * 0.40); L.cy = L.din + din; L.ty = L.cy + 9;
    L.gtop = L.ty + 35; L.strip = L.gtop + rest - din; L.bins = L.strip + strip; L.binH = bins; L.stripH = strip; L.AHs = AH - sb;
    const cw = cols === 2 ? 42 : cols === 3 ? Math.min(41, Math.floor((AW - 6) / 3)) : Math.floor((AW - 4) / 4);
    L.cw = cw; L.gw = cw * cols; L.gx = Math.round((AW - L.gw) / 2); L.gy = L.gtop + 11; L.gy1 = L.strip - 7; L.ch = Math.floor((L.gy1 - L.gy) / 2);
    L.cols = cols; const M = this.sim.L.menu, bw = Math.min(31, Math.floor((AW - 3) / M.length)); L.bw = bw; L.bx = Math.round((AW - bw * M.length) / 2);
    this.bg = null; this.rings = {};
  }
  seatX(i) { return Math.round((i + 0.5) * this.AW / 4); }
  cell(i) { const g = this.g; return [g.gx + Math.round((i % g.cols + 0.5) * g.cw), g.gy + Math.round((Math.floor(i / g.cols) + 0.5) * g.ch) + 1]; }
  bin(i) { const g = this.g; return [g.bx + i * g.bw + 1, g.bins + 5, g.bw - 2, g.binH - 10]; }
  icon(c, k) { const x = this.seatX(c.seat), y = this.g.ty + 12, n = c.need.length; if (n === 1) return [x, y + 10]; if (n === 2) return [x - 7 + 14 * k, y + 10]; if (n === 3) return k === 2 ? [x, y + 16] : [x - 7 + 14 * k, y + 7]; return [x - 7 + 14 * (k % 2), y + 7 + 9 * (k >> 1)]; }

  // ---------------------------------------------------------------- drawing helpers
  r(x, y, w, h, col) { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); }
  box(x, y, w, h, fill, ink = INK) { const c = this.c; c.fillStyle = ink; c.fillRect(x + 1, y, w - 2, h); c.fillRect(x, y + 1, w, h - 2); c.fillStyle = fill; c.fillRect(x + 1, y + 1, w - 2, h - 2); }
  sp(name, x, y, sx = 1, sy = 1, a = 1) {       // centred on x, bottom on y
    const S = SHEETS.d, f = S.frames[name]; if (!f) return; const w = f[2] * sx, h = f[3] * sy;
    if (name === 'hand') { const q = YOU.tint(() => { const p = document.createElement('canvas'); p.width = f[2]; p.height = f[3]; p.getContext('2d').drawImage(S.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); return p; }, 'diner', YOU.look({ o: this.o }), (r, g, b) => g > r ? 'sleeve' : 'skin'); this.c.drawImage(q, Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.max(1, Math.round(h))); return; }      // your own hand
    if (a < 1) this.c.globalAlpha = a; this.c.drawImage(S.img, f[0], f[1], f[2], f[3], Math.round(x - w / 2), Math.round(y - h), Math.round(w), Math.max(1, Math.round(h))); if (a < 1) this.c.globalAlpha = 1;
  }
  sc(name, x, y, sx = 1, sy = sx, a = 1) { const f = SHEETS.d.frames[name]; if (f) this.sp(name, x, y + f[3] * sy / 2, sx, sy, a); }
  fx(name, x, y) { const S = SHEETS.fx, f = S && S.frames[name]; if (f) this.c.drawImage(S.img, f[0], f[1], f[2], f[3], Math.round(x - f[2] / 2), Math.round(y - f[3] / 2), f[2], f[3]); }
  who(id, mood, x, feet) {
    const P = SHEETS.p, map = { idle_0: 'idle_0', idle_1: 'idle_1', blink_0: 'blink_0', talk_1: 'talk_1', happy: 'talk_1', angry: 'point_right_0', eat: 'fridge_2', shock: 'held_1' };
    let S = SHEETS.d, f = S.frames[id + '_' + mood];
    const pf = P && P.frames[id + '_' + (map[mood] || mood)]; if (pf) { S = P; f = pf; }
    if (!f) f = S.frames[id + '_idle_0'] || (P && P.frames[id + '_idle_0']); if (!f) return;
    this.c.drawImage(S.img, f[0], f[1], f[2], f[3], Math.round(x) - 24, Math.round(feet) - 46, 48, 48);
  }
  // SlumPixel is crisp at 16, 21.33, 26.67, 32 and 48 css px (Kip, Part 2): every size snaps to the nearest of those
  // (10.67 only for names shrunk to fit a ticket)
  font(px) { px = px < 13 ? 10.667 : [16, 21.333, 26.667, 32, 48].reduce((a, b) => Math.abs(b - px) < Math.abs(a - px) ? b : a); this.c.font = (px * this.k) + 'px KP, monospace'; }
  tw(t, px) { this.font(px); return this.c.measureText(t).width; }
  text(t, x, y, px, col, o = {}) {              // y = middle of the line
    const c = this.c; this.font(px); c.textAlign = o.a || 'center'; c.textBaseline = 'middle';
    const q = v => Math.round(v * this.s) / this.s; x = q(x); y = q(y);
    if (o.ink) { const d = (o.w || 2) * this.k; c.fillStyle = o.ink; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1.7]]) c.fillText(t, x + a * d, y + b * d); }
    c.fillStyle = col; c.fillText(t, x, y);
  }
  wrap(t, px, max) { this.font(px); const out = []; let cur = ''; for (const w of t.split(' ')) { const n = cur ? cur + ' ' + w : w; if (cur && this.c.measureText(n).width > max) { out.push(cur); cur = w; } else cur = n; } out.push(cur); return out; }
  // speech bubble. side 'down': the tail points down to tx, 'left': the tail points left at ty
  bubble(t, x0, x1, y, h, tx, side, age, o = {}) {
    const px = o.px || 20, lh = 17.5 * this.k * px / 22, pad = 3, lines = this.wrap(t, px, x1 - x0 - pad * 2 - 1);
    let w = 0; for (const l of lines) w = Math.max(w, this.c.measureText(l).width); w = Math.ceil(w) + pad * 2; const bh = Math.ceil(lines.length * lh) + 4;
    let bx = side === 'down' ? clamp(Math.round(tx - w / 2), x0, x1 - w) : x0, by = side === 'down' ? Math.max(o.top || 0, y - bh) : Math.round(y + (h - bh) / 2);
    const c = this.c; c.save();
    if (!this.rm && age < 0.16) { const z = 0.6 + 0.4 * back(age / 0.16); c.translate(tx, side === 'down' ? y : by + bh / 2); c.scale(z, z); c.translate(-tx, -(side === 'down' ? y : by + bh / 2)); }
    this.r(bx + 1, by + 2, w, bh, 'rgba(20,20,50,.3)'); this.box(bx, by, w, bh, o.fill || '#fff');
    if (side === 'down') { const a = clamp(Math.round(tx), bx + 4, bx + w - 5); this.r(a - 2, by + bh - 1, 5, 2, INK); this.r(a - 1, by + bh + 1, 3, 1, INK); this.r(a, by + bh + 2, 1, 1, INK); this.r(a - 1, by + bh - 1, 3, 1.4, o.fill || '#fff'); this.r(a, by + bh, 1, 1, o.fill || '#fff'); }
    else { const a = clamp(Math.round(o.ty || by + bh / 2), by + 3, by + bh - 4); this.r(bx - 1, a - 2, 2, 5, INK); this.r(bx - 2, a - 1, 1, 3, INK); this.r(bx - 3, a, 1, 1, INK); this.r(bx, a - 1, 1, 3, o.fill || '#fff'); this.r(bx - 1, a, 1, 1, o.fill || '#fff'); }
    lines.forEach((l, i) => this.text(l, bx + pad, by + 2 + (i + 0.5) * lh, px, o.col || INK, { a: 'left' }));
    c.restore();
  }

  // ---------------------------------------------------------------- the room, drawn once
  paintBg() {
    const b = document.createElement('canvas'); b.width = this.cv.width; b.height = this.cv.height;
    const keep = this.c, c = this.c = b.getContext('2d'), g = this.g, AW = this.AW, AH = this.AH; c.imageSmoothingEnabled = false; c.scale(this.s, this.s);
    this.r(0, 0, AW, AH, NAVY);
    // dining room: mint wall, checker trim, window, sign
    this.r(0, g.din, AW, g.cy - g.din, '#bfe9da');
    for (let y = g.din + 14; y < g.cy; y += 9) for (let x = (y % 2) * 6; x < AW; x += 12) this.r(x, y, 1, 1, '#a6d8c8');
    for (let x = 0; x < AW; x += 4) { this.r(x, g.din, 2, 2, INK); this.r(x + 2, g.din, 2, 2, '#fff'); this.r(x + 2, g.din + 2, 2, 2, INK); this.r(x, g.din + 2, 2, 2, '#fff'); }
    this.r(0, g.din + 4, AW, 1, INK); this.r(0, g.cy - 9, AW, 9, '#8fcbb9'); this.r(0, g.cy - 10, AW, 1, '#fff');
    this.sp('pies', AW - 18, g.din + 33);
    // the kitchen wall under the pass
    this.r(0, g.cy, AW, g.strip - g.cy, '#eef0f5');
    for (let y = g.cy; y < g.strip; y += 6) { this.r(0, y, AW, 1, '#d3d8e4'); for (let x = ((y / 6) & 1) * 6; x < AW; x += 12) this.r(x, y, 1, 6, '#d3d8e4'); }
    // counter (we look out from the kitchen)
    this.r(0, g.cy - 1, AW, 1, INK); this.r(0, g.cy, AW, 7, '#e23c48'); this.r(0, g.cy, AW, 1, '#ff9a96'); this.r(0, g.cy + 5, AW, 2, '#b42a3c'); this.r(0, g.cy + 7, AW, 1, INK);
    // ticket rail
    this.r(0, g.ty - 1, AW, 2, '#98a0b4'); this.r(0, g.ty - 1, AW, 1, '#dfe4ee'); this.r(0, g.ty + 1, AW, 1, INK);
    // the flat-top
    const x0 = g.gx - 2, w = g.gw + 4;
    this.r(x0, g.gtop + 2, w + 1, g.gy1 - g.gtop + 8, 'rgba(30,30,60,.25)');
    this.box(x0, g.gtop, w, g.gy1 - g.gtop + 7, '#b0b8c6'); this.r(x0 + 1, g.gtop + 1, w - 2, 1, '#e6ebf4');
    this.r(x0 + 1, g.gy - 1, w - 2, 1, INK); this.r(g.gx, g.gy, g.gw, g.gy1 - g.gy, '#464858'); this.r(g.gx - 1, g.gy, 1, g.gy1 - g.gy, INK); this.r(g.gx + g.gw, g.gy, 1, g.gy1 - g.gy, INK); this.r(x0 + 1, g.gy1, w - 2, 1, INK);
    const R = rngFrom(9);
    for (let y = g.gy; y < g.gy1; y++) for (let x = g.gx; x < g.gx + g.gw; x++) { const m = (x - y + 400) % 23; if (m < 2) this.r(x, y, 1, 1, '#525567'); else if (R() < 0.012) this.r(x, y, 1, 1, '#7a6a48'); }
    this.r(g.gx, g.gy, g.gw, 1, '#2f3040');
    for (let i = 0; i < 5; i++) { const kx = Math.round(x0 + (i + 0.5) * w / 5); this.box(kx - 3, g.gy1 + 1, 6, 5, '#34303e'); this.r(kx - 1, g.gy1 + 2, 1, 2, RED); }
    if (g.cols === 2) { this.sp('pan', 6, g.gtop + 22); this.sp('ladle', 16, g.gtop + 20); this.sp('ladle', AW - 6, g.gtop + 20); this.sp('pan', AW - 15, g.gtop + 22); this.r(0, g.gtop + 2, g.gx - 4, 1, INK); this.r(g.gx + g.gw + 4, g.gtop + 2, 30, 1, INK); this.sp('spatula', 11, g.gtop + 52); this.sp('lid', AW - 11, g.gtop + 48, 0.62, 0.62); }
    // the floor of the line, and the bell's little shelf
    for (let y = g.strip; y < g.bins; y += 5) for (let x = 0; x < AW; x += 5) this.r(x, y, 5, Math.min(5, g.bins - y), ((x + (y - g.strip)) / 5) & 1 ? '#c6cad8' : '#e4e7ee');
    this.r(0, g.strip, AW, 1, INK); this.r(0, g.strip + 1, AW, 2, 'rgba(40,40,80,.18)');
    this.box(AW - 37, g.bins - 7, 40, 9, '#b0b8c6'); this.r(AW - 36, g.bins - 6, 40, 1, '#e6ebf4');
    // the tray with the bins
    this.r(0, g.bins, AW, AH - g.bins, CREAM); this.r(0, g.bins, AW, 1, INK); this.r(0, g.bins + 1, AW, 1, NAVY2); this.r(0, g.bins + 2, AW, 1, INK);
    this.c = keep; this.bg = b;
  }
  ring0(z, hide) {                                  // the cook ring's track: grey, gold, dark
    const key = z.map(v => v.toFixed(3)).join() + hide; if (this.rings[key]) return this.rings[key];
    const pts = [], seen = {}, N = 260;
    for (let i = 0; i < N; i++) { const t = i / N, a = -Math.PI / 2 + t * Math.PI * 2; for (const d of [0, 1]) { const x = Math.round(Math.cos(a) * (14 - d)), y = Math.round(Math.sin(a) * (12 - d)); const id = x + ',' + y; if (!seen[id]) { seen[id] = 1; pts.push([x, y, t]); } } }
    pts.sort((a, b) => a[2] - b[2]);
    const cv = document.createElement('canvas'); cv.width = 33; cv.height = 29; const c = cv.getContext('2d');
    c.fillStyle = '#22202e'; for (const [x, y] of pts) c.fillRect(x + 15, y + 13, 3, 3);
    for (const [x, y, t] of pts) { c.fillStyle = t < z[0] ? '#777b90' : t < z[2] ? '#e0a01c' : t <= z[3] ? '#fff0a0' : t <= z[1] ? '#e0a01c' : '#7c3038'; c.fillRect(x + 16, y + 14, 1, 1); }
    return (this.rings[key] = { cv, pts });
  }

  // ---------------------------------------------------------------- one frame
  draw() {
    const c0 = this.cv.getContext('2d'), g = this.g, AW = this.AW, S = this.sim, t = this.time; let c = this.c = c0;
    if (!this.bg) this.paintBg();
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    let ox = 0, oy = 0; if (this.shakeT > 0 && !this.rm) { ox = Math.round((Math.random() - 0.5) * 2 * this.shakeN) * this.s; oy = Math.round((Math.random() - 0.5) * this.shakeN) * this.s; c.fillStyle = NAVY; c.fillRect(0, 0, this.cv.width, this.cv.height); }
    c.drawImage(this.bg, ox, oy); c.setTransform(this.s, 0, 0, this.s, ox, oy);
    this.drawRoom(t); this.drawPass(t); this.drawGrill(t); this.drawStrip(t); this.drawBins(t); this.drawFx(t); this.drawHud(t); this.drawTalk(t);
    if (this.flash > 0 && !this.rm) { c.globalAlpha = this.flash; this.r(0, 0, AW, this.AH, '#fff3b0'); c.globalAlpha = 1; }
    if (this.hand) { const b = Math.sin(t * 7) * (this.rm ? 0 : 1.5); this.sp('hand', this.hand[0] + 3, this.hand[1] + 15 + b); }
    if (this.resume > 0) { c.globalAlpha = 0.45; this.r(0, 0, AW, this.AH, '#12142e'); c.globalAlpha = 1; this.text(String(Math.ceil(this.resume / 0.6)), AW / 2, this.AH * 0.45, 96, GOLDC, { ink: INK, w: 4 }); }
  }
  drawRoom(t) {
    const S = this.sim, g = this.g, AW = this.AW, c = this.c;
    // window: the morning goes by outside
    const p = 1 - S.left / S.L.dur, sky = ['#f7b48a', '#fbd6a0', '#a9dcf5', '#8accf4'][Math.min(3, Math.floor(p * 4))], wy = g.din + 9;
    this.box(4, wy, 26, 22, sky); const sy = wy + 17 - Math.round(p * 13); c.save(); c.beginPath(); c.rect(5, wy + 1, 24, 20); c.clip();
    this.r(8 + Math.round(p * 12), sy, 5, 5, '#fff0a0'); this.r(5, wy + 16, 24, 5, '#7fc66a'); this.r(8, wy + 12, 6, 5, '#c86a5a'); this.r(9, wy + 10, 4, 2, '#8a4a5a'); this.r(20, wy + 13, 5, 4, '#e8c070'); this.r(19, wy + 12, 7, 1, '#6a5a8a');
    if (S.bus > 0) { this.r(4, wy + 11, 24, 7, '#f2c14e'); this.r(6, wy + 12, 4, 3, '#cfeffa'); this.r(12, wy + 12, 4, 3, '#cfeffa'); this.r(18, wy + 12, 4, 3, '#cfeffa'); this.r(8, wy + 18, 3, 2, INK); this.r(21, wy + 18, 3, 2, INK); }
    c.restore(); this.r(16, wy, 1, 22, INK); this.r(3, wy + 22, 28, 1, '#fff');
    // neon sign
    const on = S.rush ? (this.rm || Math.floor(t * 6) % 2) : Math.floor(t * 9) % 41 !== 0, sw = 62, sx = Math.round(AW / 2 - sw / 2);
    this.box(sx, g.din + 7, sw, 13, on ? '#ff5c86' : '#a83e62'); this.r(sx + 2, g.din + 8, sw - 4, 1, on ? '#ffb4c8' : '#c86a86');
    this.text(S.rush ? 'RUSH HOUR' : "HAL'S DINER", AW / 2, g.din + 13.3, 34, on ? '#fff' : '#e6b0c4', { ink: '#8a2048', w: 1.5 });
    c.save(); c.beginPath(); c.rect(0, 0, AW, g.cy + 2); c.clip();
    // Mags on her rounds behind the stools
    const M = this.mags, mx = M.x, walking = Math.abs(M.to - M.x) > 1; this.who('mags', this.cust && this.cust.who === 'mags' && Math.floor(t * 7) % 2 ? 'talk_1' : walking ? 'idle_' + (Math.floor(t * 8) % 2) : Math.floor(t * 0.7) % 5 === 0 ? 'blink_0' : 'idle_0', mx, g.cy + 5 + (walking && Math.floor(t * 8) % 2 ? -1 : 0));
    this.sp('pot', mx + 13, g.cy - 4);
    // the customers
    for (const cu of S.seats) if (cu) {
      let x = this.seatX(cu.seat), y = g.cy + 8, mood = 'idle_' + (Math.floor(t * 2 + cu.uid) % 2); const from = cu.seat < 2 ? -14 : AW + 14, pr = cu.wait / cu.total;
      if (cu.state === 'in') { x = lerp(from, x, Math.min(1, cu.st / 0.6)); y -= Math.floor(t * 9) % 2; }
      else if (cu.state === 'eat') { mood = cu.st < 0.3 ? 'idle_0' : cu.q >= 0.75 ? (Math.floor(cu.st * 6) % 2 ? 'eat' : 'happy') : Math.floor(cu.st * 5) % 2 ? 'eat' : 'idle_0'; if (cu.q >= 0.75 && cu.st > 0.3 && !this.rm) y -= Math.abs(Math.sin(cu.st * 11)) * 2.4; }
      else if (cu.state === 'bye') { x = lerp(x, from, cu.st / 0.55); y -= Math.floor(t * 9) % 2; mood = 'happy'; }
      else if (cu.state === 'mad') { x = lerp(x, from, clamp((cu.st - 0.1) / 0.45, 0, 1)); y -= Math.floor(t * 14) % 2; mood = 'angry'; }
      else {
        if ((t + cu.uid * 1.7) % 3.4 < 0.14) mood = 'blink_0';
        if (S.fogT > 1) mood = Math.floor(t * 4 + cu.uid) % 2 ? 'shock' : 'idle_0';
        else if (pr < 0.35) { mood = Math.floor(t * 1.6) % 2 ? 'angry' : 'idle_0'; if (pr < 0.2 && !this.rm) x += Math.floor(t * 16) % 2; }
        if (this.cust && this.cust.c === cu && this.cust.t < 1.1) mood = Math.floor(t * 7) % 2 ? 'talk_1' : 'idle_0';
      }
      x = Math.round(x); y = Math.round(y); this.who(cu.id, mood, x, y);
      if (cu.id === 'otis' && cu.state !== 'bye') { this.sp('phone', x + 12, y - 13, 1.4, 1.4); if (Math.floor(t * 2) % 2) { this.box(x, y - 48, 17, 9, RED); this.text('REC', x + 8.5, y - 43.7, 22, '#fff'); } }
      if (cu.id === 'inspector') this.sp('clip', x + 11, y - 12, 1.3, 1.3);
      if (S.fogT > 1 && cu.state === 'wait') this.sp('menu', x + (Math.floor(t * 8) % 2 ? 13 : 8), y - 14, 1.5, 1.5);
      if (cu.state === 'mad') this.fx('fx_anger', x + 12, y - 35);
      else if (cu.state === 'wait' && pr < 0.35 && !S.fogT) { if (pr < 0.2) this.fx('fx_anger', x + 12, y - 35); else this.fx('fx_sweat', x + 13, y - 32); }
      else if (cu.state === 'eat' && cu.q >= 0.75 && cu.st > 0.35) this.fx('fx_heart', x + 11, y - 37 - (this.rm ? 0 : cu.st * 3));
      if (cu.happyT > 0) this.fx('fx_note', x + 13, y - 36);
    }
    c.restore();
  }
  drawPass(t) {
    const S = this.sim, g = this.g, AW = this.AW, c = this.c;
    // counter front over the customers' knees
    c.drawImage(this.bg, 0, (g.cy - 1) * this.s, this.cv.width, 9 * this.s, 0, g.cy - 1, this.cv.width / this.s, 9);
    for (const cu of S.seats) if (cu) {
      const x = this.seatX(cu.seat);
      if (cu.state !== 'in' && cu.state !== 'bye' && cu.state !== 'mad') { this.sp('mug', x - 12, g.cy + 5); if (cu.state === 'wait' && Math.floor(t * 3 + cu.uid) % 3) { this.r(x - 13, g.cy - 5 - (Math.floor(t * 3) % 2), 1, 1, '#fff'); this.r(x - 12, g.cy - 7, 1, 1, '#fff'); } }
      if (cu.state === 'eat') { const k = clamp(cu.st / 0.22, 0, 1), y = lerp(g.cy + 12, g.cy + 3, this.rm ? 1 : back(k)); this.sp('plate', x + 3, y); const left = Math.ceil(cu.got.length * (1 - clamp((cu.st - 0.5) / 1.1, 0, 1))); for (let i = 0; i < left; i++) this.sc('ic_' + cu.got[i].type, x + 3 + (i - (left - 1) / 2) * 6, y - 6 - (i % 2)); }
      if (cu.state !== 'wait' && !(cu.state === 'in' && cu.st > 0.35)) continue;
      // the ticket
      const w = Math.floor(AW / 4) - 2, x0 = Math.round(x - w / 2), rdy = S.ready(cu), a = clamp((cu.state === 'in' ? cu.st - 0.35 : cu.st + 0.25) / 0.25, 0, 1);
      const ty = g.ty + (this.rm ? 0 : Math.round((1 - back(a)) * -14)), h = 33, pr = clamp(cu.wait / cu.total, 0, 1);
      c.save(); c.beginPath(); c.rect(0, g.ty, AW, 60); c.clip();
      const wob = pr < 0.2 && !rdy && !this.rm ? (Math.floor(t * 14) % 2) : 0;
      if (rdy) { const gl = this.rm || Math.floor(t * 5) % 2; this.box(x0 - 2, ty, w + 4, h + 2, gl ? GOLDC : '#ffe98a', gl ? '#c9952a' : GOLDC); }
      this.r(x0 + 1 + wob, ty + 2, w, h, 'rgba(20,20,50,.25)'); this.box(x0 + wob, ty, w, h, cu.special ? '#fff2b8' : '#fffdf0'); for (let i = x0 + 1; i < x0 + w - 1; i += 4) this.r(i + wob, ty + h - 1, 2, 1, '#eef0f5');
      this.r(x0 + 2 + wob, ty + 3, w - 4, 4, '#cfc4b4'); this.r(x0 + 2 + wob, ty + 3, Math.max(1, Math.round((w - 4) * pr)), 4, pr > 0.55 ? GREEN : pr > 0.3 ? '#ffc440' : RED);
      const nm = cu.special ? 'HAL SPECIAL' : cu.id === 'inspector' ? 'INSPECTOR' : NAMES[cu.id] || cu.id.toUpperCase(); let px = 23; while (px > 12 && this.tw(nm, px) > w - 3) px--; this.text(nm, x + wob, ty + (cu.need.length > 2 ? 9.6 : 10.2), px, cu.special ? '#b0601c' : NAVY2);
      cu.need.forEach((n, k) => {
        const [ix, iy] = this.icon(cu, k), got = cu.got[k], yy = iy + ty - g.ty;
        if (got && got.land <= 0) { const z = got.pop > 0 && !this.rm ? 1 + got.pop * 1.4 : 1; if (cu.need.length === 1) this.sc(got.type + (got.type === 'toast' ? '_up' : '_over'), ix, yy, z); else this.sc('ic_' + got.type, ix, yy, z); const kx = cu.need.length === 1 ? ix + 7 : ix + 2, ky = yy + 1; this.box(kx, ky, 8, 7, got.q >= 0.75 ? '#3fae52' : got.q >= 0.45 ? '#8a8fa6' : '#a8643c'); this.r(kx + 2, ky + 3, 1, 1, '#fff'); this.r(kx + 3, ky + 4, 1, 1, '#fff'); this.r(kx + 4, ky + 3, 1, 1, '#fff'); this.r(kx + 5, ky + 2, 1, 1, '#fff'); }
        else if (cu.need.length === 1 && n !== 'any' && !got) this.sc(n + (n === 'egg' || n === 'toast' ? '_up' : '_over'), ix, yy);
        else this.sc((got ? 'gh_' : 'ic_') + n, ix, yy);
      });
      if (cu.special && cu.hot > 0 && !rdy) { this.r(x0 + 2, ty + h - 4, w - 4, 2, '#d9cfc0'); this.r(x0 + 2, ty + h - 4, Math.round((w - 4) * cu.hot / 16), 2, '#ff7a3c'); }
      c.restore();
    }
    this.r(0, g.ty - 1, AW, 2, '#98a0b4'); this.r(0, g.ty - 1, AW, 1, '#dfe4ee'); this.r(0, g.ty + 1, AW, 1, INK);
  }
  drawGrill(t) {
    const S = this.sim, g = this.g, c = this.c, nod = S.nodT > 0;
    if (nod || S.gasT > 0) { c.globalAlpha = this.rm ? 0.22 : 0.18 + 0.1 * Math.sin(t * 9); this.r(g.gx, g.gy, g.gw, g.gy1 - g.gy, nod ? '#ffd23c' : '#ff5a28'); c.globalAlpha = 1; if (S.gasT > 0) for (let i = 0; i < g.cols * 2; i++) this.sp('flame_' + (Math.floor(t * 9 + i) % 3), g.gx + (i + 0.5) * g.gw / (g.cols * 2), g.gy1 + 3, 0.6, 0.6); }
    // ten little lamps: fill them all with good flips and Hal nods
    const lamps = NOD, lw = Math.min(6, Math.floor((g.gw - 30) / lamps)), full = nod ? NOD : clamp(NOD - (S.nextNod - S.combo) * (S.nextNod > NOD && S.combo ? NOD / 16 : 1), 0, NOD), x0 = g.gx + 1;
    for (let i = 0; i < lamps; i++) { const on = i < Math.floor(full); this.box(x0 + i * lw, g.gtop + 3, lw + 1, 6, on ? (nod && Math.floor(t * 8 + i) % 2 ? '#fff6c0' : GOLDC) : '#6d7488'); if (on) this.r(x0 + 1 + i * lw, g.gtop + 4, 1, 1, '#fff'); }
    const cx = x0 + lamps * lw + (g.gw - lamps * lw) / 2 + 1, z = this.comboT < 0.2 && !this.rm ? 1 + (0.2 - this.comboT) * 2 : 1;
    if (S.combo > 1) this.text('x' + S.combo, cx, g.gtop + 6, Math.round((S.combo > 9 ? 32 : 32) * z), S.combo >= NOD ? '#fff' : GOLDC, { ink: S.combo >= NOD ? '#b0601c' : INK }); else this.text('COMBO', cx, g.gtop + 6.3, 20, '#6d7488');
    for (let i = 0; i < S.cells.length; i++) {
      const it = S.cells[i], [x, y] = this.cell(i), A = this.anim[i];
      c.globalAlpha = 0.5; this.r(x - 9, y + 9, 18, 1, '#34353f'); this.r(x - 11, y + 8, 22, 1, '#3c3e4c'); c.globalAlpha = 1;
      if (A.lid > 0) { this.sp('lid', x, y + 10 - (A.lid > 0.55 ? (A.lid - 0.55) * 60 : 0)); }
      if (!it) continue;
      const F = FOODS[it.type], zz = S.zone(it), inGold = !it.burnt && it.f >= zz[0] && it.f <= zz[1], mid = !it.burnt && it.f >= zz[2] && it.f <= zz[3], bubbly = it.type === 'pancake' && it.step === 0 && !nod && !it.burnt;
      if (!bubbly) {
        const R = this.ring0(zz, 0); c.drawImage(R.cv, x - 16, y - 14);
        if (!it.burnt) {
          c.fillStyle = '#fff'; let lx = 0, ly = -12; for (const [px, py, pt] of R.pts) { if (pt > it.f) break; if (pt < zz[0]) c.fillRect(x + px, y + py, 1, 1); lx = px; ly = py; }
          const a = -Math.PI / 2 + it.f * Math.PI * 2, nx = Math.round(x + Math.cos(a) * 13.5), ny = Math.round(y + Math.sin(a) * 11.5); this.box(nx - 2, ny - 2, 5, 5, mid ? '#fff' : inGold ? '#ffe98a' : it.f > zz[1] ? '#ff7060' : '#fff');
        }
      } else if (inGold) { const R = this.ring0([0, 1, 0, mid ? 1 : 0], 1); c.drawImage(R.cv, x - 16, y - 14); }
      // the food itself
      let nm = it.type + (it.burnt ? '_burnt' : it.step > 0 || it.type === 'omelette' && it.step > 0 ? '_up' : F.steps === 1 && it.type === 'toast' && it.f > zz[0] * 0.9 ? '_up' : it.type === 'egg' && it.f > 0.35 ? '_up' : '_raw'), dy = 0, sx = 1, sy = 1;
      if (it.step > 0 && it.type === 'egg') nm = it.burnt ? 'egg_burnt' : 'egg_over';
      if (A.drop > 0 && !this.rm) { dy = -Math.round(A.drop * A.drop * 420); }
      else if (A.splat > 0 && !this.rm) { sx = 1 + A.splat * 0.9; sy = 1 - A.splat * 1.1; }
      if (A.flip > 0) { const k = 1 - A.flip / 0.34; dy = this.rm ? 0 : -Math.round(Math.sin(k * Math.PI) * 17); sy = this.rm ? 1 : Math.max(0.12, Math.abs(Math.cos(k * Math.PI))); if (k < 0.5) nm = it.type + (it.type === 'egg' ? '_up' : '_raw'); }
      if (inGold && !(A.flip > 0) && !this.rm) { const b = Math.sin(t * 22) * 0.035; sx += 0.04 + b; sy += 0.04 - b; }
      if (A.wig > 0 && !this.rm) dy += Math.round(Math.sin(A.wig * 60) * 1.4);
      if (inGold) { const f = SHEETS.d.frames[it.type + (it.type === 'omelette' && it.step ? '_glow2' : '_glow')]; if (f && !(A.flip > 0)) this.sc(it.type + '_glow', x, y + dy, sx, sy); }
      this.sc(nm, x, y + dy, sx, sy);
      if (!it.burnt && it.f > zz[1]) this.sc(it.type + '_burnt', x, y + dy, sx, sy, Math.min(0.85, (it.f - zz[1]) / (1 - zz[1]) * 0.9));
      if (bubbly && !(A.flip > 0)) { // batter bubbles: nine of them, popping one by one until the gold
        const left = Math.ceil(9 * clamp(1 - it.f / zz[0], 0, 1)), P = [[-6, -2], [3, 1], [-1, -4], [6, -3], [-4, 3], [1, 4], [7, 2], [-8, 1], [2, -1]];
        for (let b = 0; b < left; b++) { const [bx, by] = P[b], big = Math.floor(t * 5 + b * 1.7) % 3; this.r(x + bx - 1, y + by + dy - 1, 3, 3, '#d8b070'); this.r(x + bx - (big ? 1 : 0), y + by + dy - (big ? 1 : 0), big ? 2 : 1, big ? 2 : 1, '#fffbe6'); }
        if (it.f >= zz[0] * 0.98) for (const [bx, by] of P) this.r(x + bx, y + by + dy, 1, 1, '#c08848');
      }
      if (it.slop > 0 && !it.burnt) this.text('!', x + 11, y - 9, 22, '#ff9a7a', { ink: INK });
      if (it.fire > 0) { const k = this.rm ? 0 : t * 10; this.sp('flame_' + (Math.floor(k + i) % 3), x - 7, y + 5); this.sp('flame_' + (Math.floor(k + 1 + i) % 3), x + 7, y + 5); this.sp('flame_' + (Math.floor(k + 2 + i) % 3), x, y + 9, 1.3, 1.3); if (it.lid) this.sp('lid', x + (Math.floor(t * 20) % 2), y + 3); }
      if (it.fire > 0 && Math.floor(t * 3) % 2 && !it.lid) this.text('LID! x2', x, y - 13, 27, '#fff', { ink: '#b02a34' });
      else if (it.burnt && !it.fire && Math.floor(t * 3) % 2) this.text('SCRAPE', x, y - 13, 26, '#fff', { ink: INK });
      else if (it.type === 'omelette' && inGold) { const k = this.rm ? 0.5 : (t * 1.6) % 1; this.text('SWIPE', x, y - 13, 28, GOLDC, { ink: INK }); this.sp('hand', x - 10 + k * 22, y + 18, 0.8, 0.8); }
    }
    // the raccoon comes up over the front rail
    const r = S.raccoon; if (r) {
      const [x] = this.cell(r.i), up = r.state === 'up' ? clamp(r.t / 0.5, 0, 1) : r.state === 'got' ? 1 - clamp((r.t - 0.7) / 0.5, 0, 1) : 1 - clamp((r.t - 0.25) / 0.35, 0, 1), y = g.gy1 + 20 + Math.round((1 - up) * 28);
      c.save(); c.beginPath(); c.rect(0, 0, this.AW, g.gy1 + 7); c.clip(); this.sp(r.state === 'down' || r.state === 'oh' ? 'raccoon_oh' : 'raccoon_body', x + 5, y + (r.state === 'oh' && !this.rm ? -4 : 0), 2, 2);
      if (r.state === 'up' && r.t > 1) { const k = clamp((r.t - 1) / 4.2, 0, 1); this.sp('paw', x + 14 - k * 10, g.gy1 - 7 - k * 9, 1.5, 1.5); }
      if (r.state === 'got') this.sc('ic_' + r.food, x + 5, y - 14, 1.4); c.restore();
      this.rac = [x + 5, g.gy1 - 8];
      if (r.state === 'up' && Math.floor(t * 4) % 2) this.text('SHOO HIM!', clamp(x + 5, 24, this.AW - 24), g.gy1 - 29, 32, '#fff', { ink: '#5a4a7a' });
    }
  }
  drawStrip(t) {
    const S = this.sim, g = this.g, AW = this.AW, f = g.bins - 1, H = this.hal, talk = this.cook, m = Math.floor(t * 7) % 2;
    // whoever is talking steps up, the other one makes room
    const L = this.lon, fire = S.cells.some(c => c && c.fire), sp = talk ? talk.who : null, eat = L.mode === 'eat'; let lm = 'idle_' + (Math.floor(t * 2) % 2);
    if (fire) lm = Math.floor(t * 8) % 2 ? 'held_1' : 'held_0'; else if (eat) lm = Math.floor(t * 5) % 2 ? 'fridge_2' : 'fridge_1'; else if (sp === 'lonnie' && talk.t < 1.4) lm = m ? 'talk_1' : 'talk_0'; else if (t % 4.1 < 0.14) lm = 'blink_0';
    const foot = f + 1; if (this.lx > -16) { this.r(Math.round(this.lx) - 9, f - 1, 18, 2, 'rgba(40,40,80,.25)'); this.who('lonnie', lm, this.lx + (fire && !this.rm ? Math.floor(t * 9) % 2 : 0), foot); }
    let hx = this.hx, hm = 'idle_' + (Math.floor(t * 1.7) % 2);
    if (H.mode === 'leaving') { hx = 15 - H.t * 38; hm = 'angry'; } else if (H.mode === 'gone' || H.mode === 'retired') hx = -60; else if (H.mode === 'back') { hx = Math.min(15, -24 + H.t * 60); hm = 'wet'; }
    if (S.nodT > 0 && H.mode === 'in') hm = 'nod_' + (Math.floor(t * 3) % 2); else if (sp === 'hal' && talk.t < 1.4 && H.mode === 'in') hm = m ? 'talk_1' : 'angry';
    if (hx > -18) { this.r(Math.round(hx) - 9, f - 1, 18, 2, 'rgba(40,40,80,.25)'); this.who('hal', hm, hx, foot - (this.halHop > 0 && !this.rm ? Math.round(Math.sin(this.halHop * 10) * 3) : 0)); if (H.mode === 'leaving') this.sp('suitcase', hx + 14, f, 1.5, 1.5); }
    if (H.mode === 'gone' && sp !== 'lonnie') { this.box(2, f - 17, 27, 14, '#fffaf0'); this.text('BRB. BOAT.', 15.5, f - 10, 19, INK); }
    // the bell
    const n = S.seats.filter(c => S.ready(c)).length, bx = AW - 18, by = g.bins - 5, hit = this.bellT < 0.12; let w = 0; if (n && !this.rm && this.bellT > 0.5) w = Math.floor(t * 12) % 6 < 2 ? (Math.floor(t * 24) % 2 ? 1 : -1) : 0;
    if (n) { this.c.globalAlpha = this.rm ? 0.5 : 0.35 + 0.25 * Math.sin(t * 8); this.r(bx - 17, by - 25, 34, 25, '#ffe060'); this.c.globalAlpha = 1; }
    this.sp(hit ? 'bell_hit' : 'bell', bx + w, by, hit && !this.rm ? 1.08 : 1, hit && !this.rm ? 0.92 : 1);
    if (n) { this.text('RING!', bx, by - 11, 32, '#fff', { ink: '#b0601c' }); if (n > 1) { this.box(AW - 15, by - 28, 14, 11, RED); this.text('x' + n, AW - 8, by - 22.5, 26, '#fff'); } }
  }
  drawBins(t) {
    const S = this.sim, M = S.L.menu, g = this.g, need = {};
    if (S.L.n <= 3) { for (const c of S.seats) if (c && c.state === 'wait') c.need.forEach((n, k) => { if (!c.got[k] && n !== 'any') need[n] = (need[n] || 0) + 1; }); for (const it of S.cells) if (it && !it.burnt && need[it.type]) need[it.type]--; }
    M.forEach((f, i) => {
      const [x, y, w, h] = this.bin(i), hit = this.binHit[f] > 0, d = hit ? 2 : 0, dim = S.tut && !(S.tut === 'bin' && f === 'egg');
      this.r(x, y + h - 1, w, 3, INK); this.box(x, y + d, w, h, '#b0b8c6'); this.r(x + 1, y + d + 1, w - 2, 1, '#eaeef6'); this.r(x + 2, y + d + 3, w - 4, h - 14, '#6d7488'); this.r(x + 2, y + d + 3, w - 4, 1, INK); this.r(x + 2, y + d + h - 12, w - 4, 1, '#98a0b4');
      const cy = y + d + 3 + (h - 14) / 2 + 1; if (w > 24) { this.sc('ic_' + f, x + w / 2 - 6, cy - 1); this.sc('ic_' + f, x + w / 2 + 6, cy - 1); this.sc('ic_' + f, x + w / 2, cy + 3); } else { this.sc('ic_' + f, x + w / 2, cy - 2); this.sc('ic_' + f, x + w / 2, cy + 2); }
      let px = 26; while (px > 13 && this.tw(FOODS[f].name, px) > w - 2) px--; this.text(FOODS[f].name, x + w / 2, y + d + h - 5.2, px, INK);
      if (need[f] > 0 && !dim) { this.box(x + w - 9, y - 3 + d, 11, 10, RED); this.text(String(need[f]), x + w - 3.5, y + 2 + d, 26, '#fff'); }
      if (dim) { this.c.globalAlpha = 0.55; this.r(x, y, w, h + 2, CREAM); this.c.globalAlpha = 1; }
    });
  }
  drawHud(t) {
    const S = this.sim, g = this.g, AW = this.AW, y = g.hud; this.r(0, 0, AW, y + 20, NAVY); this.r(0, y + 20, AW, 1, INK);
    this.box(3, y + 2, 16, 16, CREAM); this.r(7, y + 6, 3, 8, NAVY2); this.r(12, y + 6, 3, 8, NAVY2);
    // tips
    const tip = '$' + Math.round(this.tipShow), tw = Math.max(27, Math.ceil(this.tw(tip, 32)) + 17), z = this.tipBump < 0.2 && !this.rm ? 1 : 0; this.tipX = AW - 3 - tw + 6;
    this.box(AW - 3 - tw, y + 2 - z, tw, 16, z ? '#fff6b0' : CREAM); this.sc('coin', AW + 3 - tw, y + 10 - z); this.text(tip, AW - 6, y + 10.2 - z, 32, '#2f8a3a', { a: 'right' });
    let x1 = AW - 5 - tw;
    if (S.L.n >= 2) { const cw = 13; x1 -= cw + 1; this.box(x1, y + 2, cw, 16, '#e7d3bb'); for (let i = 0; i < 3; i++) this.box(x1 + 2, y + 12 - i * 4, cw - 4, 5, i < S.coffee ? '#7a4a30' : '#cdb9a2'); if (S.coffee > 0) this.r(x1 + 3, y + 13 - (S.coffee - 1) * 4, 5, 1, '#c89468'); x1 -= 1; }
    // clock bar + star bar
    const x0 = 22, w = x1 - x0 - 1, sec = Math.max(0, Math.ceil(S.left)), low = S.left < 10 && !S.tut, tx = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    this.text(tx, x0 + 6.5, y + 5.6, low && Math.floor(t * 4) % 2 ? 30 : 26, low ? '#ff8a80' : '#fff'); const bx = x0 + 15, bw = w - 15; this.box(bx, y + 3, bw, 5, '#4a529a'); this.r(bx + 1, y + 4, Math.max(0, Math.round((bw - 2) * clamp(S.left / S.L.dur, 0, 1))), 3, S.rush ? '#ff7a3c' : '#8fb4ff');
    const st = S.L.stars, max = st[2] * 1.02, sw = w; this.box(x0, y + 11, sw, 6, '#4a529a'); this.r(x0 + 1, y + 12, Math.round((sw - 2) * clamp(this.tipShow / max, 0, 1)), 4, GOLDC); this.r(x0 + 1, y + 12, Math.round((sw - 2) * clamp(this.tipShow / max, 0, 1)), 1, '#fff2a8');
    st.forEach((v, i) => this.sc(this.tipShow >= v ? 'st' : 'st_off', x0 + 1 + (sw - 2) * Math.min(1, v / max) - (i === 2 ? 3 : 0), y + 13.5, this.starT && this.starT[i] > 0 && !this.rm ? 1 + this.starT[i] * 2 : 1));
  }
  drawTalk(t) {
    const g = this.g, AW = this.AW, q = this.cust, k = this.cook, S = this.sim;
    if (q && !this.banner) { const x = q.who === 'mags' ? this.mags.x : this.seatX(q.seat), y = g.cy - (q.who === 'mags' ? 33 : 29); this.bubble(q.text, 2, AW - 2, y, 0, x, 'down', q.t, { top: g.din + 2, fill: q.who === 'mags' ? '#ffe3ec' : '#fff', px: 23 }); }
    if (k) this.bubble(k.text, 33, AW - 37, g.strip + 1, g.stripH - 6, 30, 'left', k.t, { ty: g.bins - 17, fill: k.who === 'hal' ? '#fff' : '#ffeedd', px: 22 });
    else if (this.sim.tut) { }
    if (this.banner) {                             // news goes up on the wall, never over the grill
      const b = this.banner, a = clamp(Math.min(b.t / 0.2, (b.dur - b.t) / 0.15), 0, 1), h = b.sub ? 27 : 18, y = g.din + 6, w = Math.min(AW - 6, Math.max(this.tw(b.text, 42), b.sub ? this.tw(b.sub, 24) : 0) + 14), x = Math.round(AW / 2 - w / 2 + (this.rm ? 0 : (1 - back(a)) * (b.t < 1 ? -AW : AW)));
      if (a > 0) { this.r(x + 2, y + 3, Math.round(w), h, 'rgba(20,20,50,.35)'); this.box(x, y, Math.round(w), h, b.fill); this.r(x + 2, y + 1, Math.round(w) - 4, 1, 'rgba(255,255,255,.6)'); this.text(b.text, x + w / 2, y + 8.6, 42, '#fff', { ink: INK, w: 2 }); if (b.sub) this.text(b.sub, x + w / 2, y + 20.5, 24, '#fff'); }
    }
  }
  drawFx(t) {
    const c = this.c;
    for (const f of this.flies) { const k = clamp(f.t / f.d, 0, 1), x = lerp(f.x0, f.x1, k), y = lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * f.h; if (f.k === 'food') this.sc(k < 0.55 ? f.type + (f.type === 'toast' ? '_up' : '_over') : 'ic_' + f.type, x, y, k < 0.55 ? 1.05 - k * 0.7 : 1); else if (f.k === 'coin') { if (f.t > 0) this.sc(Math.floor(f.t * 14) % 3 ? 'coin' : 'coin_1', x, y); } else this.sc(f.k, x, y); }
    for (const p of this.parts) { const a = p.life / p.max; if (p.puff) { this.sc((p.dark ? 'dark_' : 'puff_') + clamp(Math.floor((1 - a) * 3 + p.puff - 1), 0, 3), p.x, p.y, 1, 1, Math.min(0.85, a * 1.3)); } else { c.globalAlpha = Math.min(1, a * 2); this.r(Math.round(p.x), Math.round(p.y), p.s, p.s, p.c); c.globalAlpha = 1; } }
    for (const p of this.pops) if (p.t >= 0) { const k = p.t / p.d, z = this.rm ? 1 : p.t < 0.14 ? 0.5 + 0.5 * back(p.t / 0.14) : 1; c.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1; const hw = this.tw(p.text, p.px) / 2 + 2; this.text(p.text, clamp(p.x, hw, this.AW - hw), p.y - (this.rm ? 4 : 9 * Math.min(1, k * 1.6)), p.px * z, p.c, { ink: p.ink || INK, w: 2 }); c.globalAlpha = 1; }
    for (const p of this.puffs) this.sc((p.dark ? 'dark_3' : 'puff_3'), p.x + (this.rm ? 0 : Math.sin(t * 0.9 + p.a) * 3), p.y + (this.rm ? 0 : Math.cos(t * 0.7 + p.a) * 2), p.z, p.z, clamp(p.life, 0, 0.93));
  }

  // ---------------------------------------------------------------- talk
  line(list) { // the same line never comes twice in a shift until the list runs out
    if (list && this.sim.retired) list = list.filter(l => !HAL_NAMED.test(l));      // Hal's retired: nothing that has him in the kitchen
    if (!list || !list.length) return ''; const fresh = list.filter(l => !this.used[l]), l = (fresh.length ? fresh : list)[Math.floor(this.rngV() * (fresh.length || list.length))]; this.used[l] = 1; return l;
  }
  fill(l, food) {
    const w = this.o.weekday, low1 = t => /[A-Z]/.test(l) ? t : t.toLowerCase();   // {day} = today, {ago} = two days back
    l = l.replace('{day}', low1(dayOf(w) || 'week')).replace('{ago}', low1(dayOf(w, 2) || 'last week'));
    let s = l;
    if (food && l.includes('{food}')) {              // keep each voice: ALL CAPS, all lowercase, or a proper sentence
      const w = FOODS[food].say, rest = l.replace('{food}', ''), caps = rest === rest.toUpperCase() && /[A-Z]{2}/.test(rest), low = !/[A-Z]/.test(rest), at = l.indexOf('{food}');
      s = l.replace('{food}', caps ? w.toUpperCase() : !low && (at === 0 || /[.?!] $/.test(l.slice(0, at))) ? w[0].toUpperCase() + w.slice(1) : w);
    }
    if (this.o.modesty) s = s.replace(/\b(shit|fuck|damn|ass|hell)\b/gi, '#$%!');
    return s;
  }
  sayCook(who, key, pri = 1, food, chance = 1) {
    if (/^tut_/.test(key)) this.cook = null;
    if (chance < 1 && this.rngV() > chance) return; if (who === 'hal' && this.hal.mode === 'retired') { if (/^tut_/.test(key)) { const t = this.fill(this.line(this.LN.hal[key]), food); const B = this.banner; if (t && !(B && B.text === t && B.t < B.dur)) this.say(t, '', NAVY2, 1.8 + t.length * 0.035, true); } return; }      // his lesson, as plain hints
    if (who === 'hal' && this.hal.mode !== 'in' && !/^retire/.test(key)) return;
    if (this.cook && this.cook.pri > pri && this.cook.t < this.cook.d) return; if (this.cook && this.cook.pri === pri && this.cook.t < 1.2) return;
    const l = this.fill(this.line(this.LN[who][key]), food); if (l) { this.cook = { who, text: l, t: 0, d: 1.5 + l.length * 0.035, pri }; this.count++; }
  }
  sayCust(c, key, pri = 1) {
    if (this.cust && (this.cust.pri > pri || this.cust.pri === pri && this.cust.t < 1) && this.cust.t < this.cust.d) return;
    const P = this.LN.people[c.id] || {}, l = this.fill(this.line(P[key] && (P[key].length > 1 || this.rngV() < 0.7) ? P[key] : this.LN.any[key] || P[key]), c.shown || this.sim.L.menu[0]); if (l) { this.cust = { who: c.id, seat: c.seat, c, text: l, t: 0, d: 1.6 + l.length * 0.035, pri }; this.count++; }
  }
  sayMags(key, pri = 1, chance = 1) { if (this.rngV() > chance) return; if (this.cust && this.cust.pri >= pri && this.cust.t < 1.3) return; const l = this.line(this.LN.mags[key]); this.cust = { who: 'mags', text: l, t: 0, d: 1.6 + l.length * 0.035, pri }; this.count++; }
  say(text, sub, fill = NAVY2, dur = 1.7, low) { this.banner = { text, sub, fill, t: 0, dur, low }; }
  pop(x, y, text, c, px = 28, ink) { this.pops.push({ x, y, text, c, px, ink, t: 0, d: 0.85 }); if (this.pops.length > 9) this.pops.shift(); }
  spray(x, y, n, cols, o = {}) { if (this.rm) n = Math.min(n, 3); for (let i = 0; i < n && this.parts.length < 170; i++) { const a = o.up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.8 : Math.random() * 6.28, v = (o.v || 40) * (0.4 + Math.random() * 0.8), m = (o.life || 0.5) * (0.6 + Math.random() * 0.6); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g == null ? 130 : o.g, life: m, max: m, c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1 }); } }
  puff(x, y, size = 1, dark, up = 14) { if (this.parts.length > 170) return; const m = 0.7 + Math.random() * 0.5; this.parts.push({ x: x + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 6, vy: -up * (0.7 + Math.random() * 0.6), g: 0, life: m, max: m, puff: size, dark }); }
  shake(n, d = 0.2) { if (this.rm) return; this.shakeN = n; this.shakeT = d; }

  // ---------------------------------------------------------------- the game says what happened, we make it feel good
  hear(e) {
    const S = this.sim, g = this.g, at = e.i != null ? this.cell(e.i) : null, A = e.i != null ? this.anim[e.i] : null, D = S.L;
    switch (e.k) {
      case 'arrive': if (e.c.film || e.c.check) this.sound('pop', { rate: 0.8 }); break;
      case 'order': this.sound('tap', { rate: 0.8 }); if (!S.tut) this.sayCust(e.c, 'order', e.c.film || e.c.check || NEIGHBORS.includes(e.c.id) ? 2 : 1); break;
      case 'special': this.say('THE HAL SPECIAL!', 'All of it, while it\'s hot', '#b0601c', 2.2); this.sayCook('hal', 'special', 4); this.sound('level', { vol: 0.6 }); break;
      case 'drop': { this.anim[e.i] = { drop: 0.16 }; this.binHit[e.type] = 0.12; this.sound('pop', { rate: 0.9 + Math.random() * 0.2 }); break; }
      case 'full': this.sound('nope'); this.shake(1, 0.15); this.sayCook('hal', 'full', 2); this.pop(this.AW / 2, g.gy + g.ch, 'GRILL FULL', '#fff', 28, RED); break;
      case 'tutno': this.sound('nope', { vol: 0.5 }); if (at) A.wig = 0.25; break;
      case 'ingold': if (S.tut) { this.hand = [at[0] + 4, at[1] + 4]; this.sayCook('hal', S.tut === 'wait1' ? 'tut_flip' : 'tut_serve', 9); } this.sound('tick', { rate: 1.5, vol: 0.5 }); break;
      case 'gold': case 'perfect': case 'late': {
        const p = e.k === 'perfect', l = e.k === 'late', x = at[0], y = at[1]; this.comboT = 0; A.flip = e.last ? 0 : 0.34; A.splat = 0;
        this.pop(x, y - 10, p ? 'PERFECT' : l ? 'CRISPY' : 'GOLD', p ? '#fff4b0' : l ? '#ffb090' : GOLDC, p ? 38 : 32, p ? '#b0601c' : INK);
        this.spray(x, y, p ? 16 : l ? 5 : 9, p ? ['#fff6c0', GOLDC, '#ff9a3c', '#fff'] : l ? ['#5a4a4a', '#8a6a5a'] : [GOLDC, '#ffb040'], { up: true, v: p ? 75 : 50 }); this.puff(x, y, 1); this.puff(x, y, 1);
        this.sound('flip', { rate: 0.95 + Math.min(e.combo, 16) * 0.03 }); if (p) { this.sound('plink', { rate: 0.8 + Math.min(e.combo, 16) * 0.045, vol: 0.8 }); this.freeze = 0.045; this.buzz(12); } else this.buzz(7);
        if (S.tut) { this.hand = null; if (!e.last) this.tutSay = 'tut_wait2'; }
        else if (l) this.sayCook('hal', 'late', 1, null, 0.35); else if (e.combo && e.combo % 5 === 0) { this.halHop = 0.3; this.sayCook('hal', p ? 'perfect' : 'gold', 1, null, 0.8); } break; }
      case 'early': this.pop(at[0], at[1] - 10, 'TOO SOON', '#ffb4a4', 32, '#7c3038'); A.wig = 0.3; this.sound('nope'); this.sayCook('hal', 'early', 1, null, 0.4); break;
      case 'fold': A.wig = 0.2; this.pop(at[0], at[1] - 10, 'SWIPE IT!', GOLDC, 28); this.sound('nope', { vol: 0.5 }); break;
      case 'fly': { const [x, y] = this.icon(e.c, e.slot); this.flies.push({ k: 'food', type: e.type, x0: at[0], y0: at[1], x1: x, y1: y, t: 0, d: 0.42, h: 16, c: e.c }); break; }
      case 'land': { this.sound('tap', { rate: 1.3 }); for (const q of e.c.got) if (q && q.land <= 0 && q.pop == null) q.pop = 0.22; break; }
      case 'ready': this.sound('plink', { rate: 1.25, vol: 0.5 }); this.bellT = 9; if (S.tut === 'bell') { this.hand = [this.AW - 14, g.bins - 14]; this.sayCook('hal', 'tut_bell', 9); } break;
      case 'snack': this.flies.push({ k: 'food', type: e.type, x0: at[0], y0: at[1], x1: 15, y1: g.bins - 14, t: 0, d: 0.45, h: 12 }); this.lon = { mode: 'eat', t: 1.8 }; this.sayCook('lonnie', 'snack', 2, e.type); this.pop(34, g.strip - 2, this.LN.toast.lonnie, '#ffb4a4', 20, '#7c3038'); this.tipBump = 0; break;
      case 'bell': {
        this.bellT = 0; this.sound('plink', { rate: e.n ? 1 : 0.7 }); this.buzz(10); const bx = this.AW - 18, by = g.bins - 20;
        for (let i = 0; i < (this.rm ? 0 : 6); i++) this.parts.push({ x: bx + Math.cos(-0.5 - i * 0.43) * 14, y: by + Math.sin(-0.5 - i * 0.43) * 13, vx: Math.cos(-0.5 - i * 0.43) * 50, vy: Math.sin(-0.5 - i * 0.43) * 50, g: 0, life: 0.2, max: 0.2, c: '#c9952a', s: 2 });
        if (!e.n) { if (!e.scared) { this.sound('nope', { vol: 0.5 }); this.sayCook('hal', 'falsebell', 2); } break; }
        if (S.tut) this.hand = null;
        e.list.forEach((c, i) => { const x = this.seatX(c.seat); this.sound('coin', { rate: 1 + i * 0.12, delay: 380 + i * 90 }); const n = this.rm ? 1 : clamp(Math.round(c.tip / 2) + (c.id === 'dot' ? 5 : 1), 2, 8); for (let k = 0; k < n; k++) this.flies.push({ k: 'coin', x0: x + (Math.random() - 0.5) * 8, y0: g.cy - 8, x1: this.tipX || this.AW - 20, y1: g.hud + 10, t: -0.42 - k * 0.055 - i * 0.05, d: 0.5, h: 10 + Math.random() * 14, last: k === n - 1 }); this.pops.push({ x, y: g.cy - 24, text: '+$' + c.tip, c: '#c8ffb0', ink: '#1f5a2a', px: 36, t: -0.4, d: 0.9 }); });
        if (e.n > 1) { this.say(['', '', 'DOUBLE!', 'TRIPLE!', 'FULL HOUSE!'][e.n], 'Tips x' + e.batch, e.n > 2 ? '#8d5ad6' : '#2aa39a', 1.4); this.sound('level', { rate: 1 + e.n * 0.08, vol: 0.7 }); this.sayCook('hal', e.n > 2 ? 'bell3' : 'bell2', 3); if (e.n > 2) { this.flash = 0.4; this.shake(2, 0.25); } }
        const c = e.list[0]; this.after = { t: 0.55, f: () => { if (this.rngV() < 0.3) this.sayMags('serve', 2); else this.sayCust(c, c.q >= 0.75 ? 'great' : 'meh', 2); } }; break; }
      case 'coffee': { const c = e.c, x = this.seatX(c.seat); this.mags.x = clamp(x + (c.seat < 3 ? 16 : -16), 8, this.AW - 8); this.mags.to = this.mags.x; this.mags.t = 2; for (let i = 0; i < 9; i++) this.parts.push({ x: x - 10, y: g.cy - 12 + i, vx: 0, vy: 26, g: 0, life: 0.3, max: 0.3, c: '#7a4a30', s: 2 }); this.puff(x - 10, g.cy - 6, 1); this.sound('pop', { rate: 0.7 }); this.pop(x, g.cy - 20, 'AHHH', '#fff', 24, '#7a4a30'); c.happyT = 0.9; if (this.rngV() < 0.5) this.sayMags('coffee', 2); else this.sayCust(c, 'coffee', 2); break; }
      case 'dry': this.sound('nope'); this.sayMags('dry', 3); break;
      case 'brewed': break;
      case 'moan': this.sayCust(e.c, 'wait', 1); this.sound('tick', { rate: 0.6 }); break;
      case 'left': this.sound('wah', { vol: 0.7 }); this.sayCust(e.c, 'leave', 3); this.sayCook('hal', 'left', 1, null, 0.5); break;
      case 'burnt': for (let i = 0; i < 6; i++) this.puff(at[0], at[1], 2, true, 20); this.sound('wah', { rate: 1.25, vol: 0.6 }); this.pop(at[0], at[1] - 10, 'BURNT', '#ff9a8a', 28, '#3a2630'); if (this.rngV() < 0.7) this.sayCook('hal', 'burnt', 2); else this.sayCook('lonnie', 'burnt', 2); break;
      case 'scrape': this.sound('thwack', { rate: 1.2 }); this.spray(at[0], at[1], 14, ['#2c242a', '#5a4a4a', '#e26028'], { up: true, v: 70 }); this.puff(at[0], at[1], 1, true); break;
      case 'fire': this.sound('whoomp'); this.shake(2, 0.25); this.spray(at[0], at[1], 14, ['#ff9234', GOLDC, RED], { up: true, v: 80, g: -20 }); if (this.rngV() < 0.5) this.sayCook('hal', 'fire', 3); else this.sayCook('lonnie', 'fire', 3); break;
      case 'lid': this.sound('thwack'); this.shake(1, 0.1); break;
      case 'out': this.anim[e.i] = { lid: 0.7 }; this.sound('thwack', { rate: 0.8 }); for (let i = 0; i < 7; i++) this.puff(at[0], at[1], 2, i % 2, 24); this.pop(at[0], at[1] - 12, 'PHEW', '#fff', 28); break;
      case 'fog': this.fogIn(); this.say('THE FOG!', this.LN.toast.fog, '#5a5a78', 2.4); this.sound('whoomp', { rate: 0.7 }); this.sayMags('fog', 5); this.after = { t: 3, f: () => { const c = S.waiting()[0]; if (c && S.fogT > 0) this.sayCust(c, 'fog', 3); } }; break;
      case 'nod': this.say(S.retired ? this.LN.toast.nod_mags : this.LN.toast.nod, this.LN.toast.nod2, '#c9952a', 2.2); this.flash = 0.45; this.sound('level'); this.buzz(30); this.sayCook('hal', 'nod', 5); if (!S.retired) this.after = { t: 1.8, f: () => this.sayCook('lonnie', 'nod', 5) }; for (let i = 0; i < 26; i++) this.spray(g.gx + Math.random() * g.gw, g.gtop + 4, 1, [GOLDC, '#fff6c0'], { v: 60, up: true }); break;
      case 'rush': this.say('RUSH HOUR!', 'Tips x1.4', '#e0453f', 2); this.sound('level', { rate: 1.15 }); this.sayCook('hal', 'rush', 4); this.shake(1, 0.3); break;
      case 'last': this.sayCook('hal', 'last', 3); break;
      case 'retire': this.sayCook('hal', 'retire1', 8); this.hal = { mode: 'talk', t: 0, n: 0 }; break;
      case 'gas': this.sound('whoomp', { rate: 0.8 }); this.say('WHO TOUCHED THE GAS', 'Everything cooks FAST', '#e2602c', 2); this.sayCook('lonnie', 'gas', 5); this.shake(2, 0.4); break;
      case 'bus': this.say('A TOUR BUS!', 'They all want ' + FOODS[e.type].say, '#c9952a', 2.2); this.sound('level', { rate: 0.8 }); this.sayCook('hal', 'bus', 5, e.type); break;
      case 'raccoon': this.sound('pop', { rate: 0.6 }); this.sayCook('lonnie', 'raccoon', 2); break;
      case 'shoo': this.sound('thwack'); this.sound('coin', { delay: 200 }); if (this.rac) this.pop(clamp(this.rac[0], 34, this.AW - 34), this.rac[1] - 10, this.LN.toast.raccoon_shoo.replace('${n}', '$' + e.n), '#c8ffb0', 26, '#1f5a2a'); this.tipBump = 0; break;
      case 'stolen': this.sound('wah', { rate: 1.3 }); this.say('DINED AND DASHED', 'He left a button. Not even a nice one.', '#5a4a7a', 2.2); break;
      case 'fined': this.say('FIRE CODE!', this.LN.toast.fine.replace('${n}', '$' + e.n), '#9c2a26', 2); this.sound('nope'); this.tipBump = 0; break;
      case 'clean': this.after2 = { t: 1.5, f: () => this.say('SPOTLESS!', 'The inspector tips $' + e.n, '#2f7f3a', 1.8) }; break;
      case 'cold': this.pop(this.seatX(e.c.seat), g.ty + 12, 'GONE COLD', '#bfe0ff', 26, '#24609e'); this.sayCook('hal', 'cold', 4); break;
      case 'tut': if (e.done) { this.sayCook('hal', 'tut_done', 9); this.hand = null; this.say('OPEN FOR BUSINESS', 'The clock\'s running', '#2f7f3a', 1.8); } else if (S.tut === 'wait1') { this.hand = null; this.tutSay = 'tut_wait'; } break;
      case 'over': this.sound('level', { rate: 0.85 }); break;
    }
  }
  fogIn() { const g = this.g, n = this.rm ? 14 : 40; this.puffs = []; for (let i = 0; i < n; i++) this.puffs.push({ x: Math.random() * this.AW, y: lerp(g.din + 20, g.bins - 6, (i + Math.random()) / n), a: Math.random() * 6, z: 1.5 + Math.random() * 1.1, life: 0, vx: 0, vy: 0, dark: i % 4 === 0 }); }

  // ---------------------------------------------------------------- time
  step(dt) {
    const S = this.sim, g = this.g; this.time += dt;
    if (this.freeze > 0 && !this.rm) { this.freeze -= dt; } else S.update(dt);
    const ev = S.out; S.out = []; for (const e of ev) this.hear(e);
    if (this.tutSay && (!this.cook || this.cook.t > 0.7)) { this.cook = null; this.sayCook('hal', this.tutSay, 8); this.tutSay = null; }
    if (S.tut === 'bin') { const [x, y, w] = this.bin(0); this.hand = [x + w / 2 + 2, y + 8]; const c = S.seats.find(Boolean); if (c && c.state === 'wait' && (!this.cook || this.cook.t > 1.8)) { this.cook = null; this.sayCook('hal', 'tut_bin', 9); } }
    else if ((S.tut === 'bell' || this.hand) && S.tut && this.cook) this.cook.t = Math.min(this.cook.t, 1.3);
    for (const a of this.anim) { for (const k of ['drop', 'flip', 'splat', 'wig', 'lid']) if (a[k] > 0) { a[k] -= dt; if (a[k] <= 0) { a[k] = 0; if (k === 'drop') { a.splat = 0.2; const i = this.anim.indexOf(a), [x, y] = this.cell(i); this.sound('flip', { rate: 0.7 }); this.spray(x, y + 4, 7, ['#ffe6a0', '#fff', '#c9a05a'], { up: true, v: 45 }); this.puff(x, y + 2, 1); } else if (k === 'flip') { a.splat = 0.14; const i = this.anim.indexOf(a), [x, y] = this.cell(i); this.spray(x, y + 4, 5, ['#ffe6a0', '#fff'], { up: true, v: 40 }); } } } }
    for (const k in this.binHit) this.binHit[k] -= dt;
    { const k = this.rm ? 1 : 1 - Math.exp(-14 * dt); this.lx += (this.lonTo - this.lx) * k; this.hx += (this.halTo - this.hx) * k; const w = this.cook ? this.cook.who : null; this.lonTo = w === 'lonnie' || this.hal.mode === 'retired' ? 15 : w === 'hal' ? -24 : 43; this.halTo = this.hal.mode === 'retired' ? -60 : w === 'lonnie' ? -24 : 15; }
    this.bellT += dt; this.tipBump += dt; this.comboT += dt; this.shakeT -= dt; this.flash = Math.max(0, this.flash - dt * 1.6); this.halHop = Math.max(0, (this.halHop || 0) - dt);
    for (const c of S.seats) if (c) { if (c.happyT > 0) c.happyT -= dt; for (const q of c.got) if (q && q.pop > 0) q.pop -= dt; }
    const pre = this.tipShow, inAir = this.flies.some(f => f.k === 'coin'); if (!inAir || S.tips < this.tipShow) this.tipShow = Math.abs(S.tips - pre) < 0.6 ? S.tips : lerp(pre, S.tips, Math.min(1, dt * 12));
    this.starT = this.starT || [0, 0, 0]; S.L.stars.forEach((v, i) => { this.starT[i] = Math.max(0, this.starT[i] - dt); if (pre < v && this.tipShow >= v) { this.starT[i] = 0.4; this.sound('level', { rate: 1 + i * 0.12, vol: 0.6 }); this.pop(this.AW / 2, g.hud + 32, ['ONE STAR!', 'TWO STARS!', 'THREE STARS!'][i], GOLDC, 34, '#b0601c'); } });
    for (const L of ['cook', 'cust', 'banner']) { const q = this[L]; if (q && !(L === 'cust' && this.banner)) { q.t += dt; if (q.t > (q.d || q.dur)) this[L] = null; } }
    if (this.cust && this.cust.c && !S.seats.includes(this.cust.c)) this.cust = null;
    for (const a of ['after', 'after2']) if (this[a]) { this[a].t -= dt; if (this[a].t <= 0) { const f = this[a].f; this[a] = null; f(); } }
    // Hal retires. Again.
    const H = this.hal; H.t += dt; if (H.mode === 'talk' && H.t > 2.4) { this.hal = { mode: 'leaving', t: 0 }; this.sound('pop', { rate: 0.6 }); this.cook = null; } else if (H.mode === 'leaving' && H.t > 1.2) { this.hal = { mode: 'gone', t: 0 }; this.sayCook('lonnie', 'retire', 8); } else if (H.mode === 'gone' && H.t > 6.5) { this.hal = { mode: 'back', t: 0 }; this.sound('wah', { rate: 0.9 }); this.cook = null; this.sayCook('hal', 'retire2', 8); } else if (H.mode === 'back') { if (!this.rm && Math.random() < 0.3) this.parts.push({ x: 6 + Math.random() * 12, y: g.bins - 14, vx: 0, vy: 20, g: 60, life: 0.4, max: 0.4, c: '#6eb4fa', s: 1 }); if (H.t > 4.5) this.hal = { mode: 'in', t: 0 }; }
    if (H.mode === 'talk') { const c = this.hal; if (c === H) H.show = 1; }
    this.lon.t -= dt; if (this.lon.t <= 0) this.lon.mode = 'idle';
    const M = this.mags; M.t -= dt; if (M.t <= 0) { const gaps = [0.25, 0.5, 0.75].map(v => v * this.AW); M.to = gaps[Math.floor(this.rngV() * 3)]; M.t = 3 + this.rngV() * 4; } M.x += clamp(M.to - M.x, -22 * dt, 22 * dt);
    this.idleT -= dt; if (this.idleT <= 0 && !S.tut) { this.idleT = 11 + this.rngV() * 7; if (!this.cook) { if (this.rngV() < 0.75) this.sayCook('lonnie', 'idle', 0); else this.sayMags('idle', 0); } }
    // smoke, spit and sizzle
    if (!this.rm) for (let i = 0; i < S.cells.length; i++) { const it = S.cells[i]; if (!it) continue; const [x, y] = this.cell(i); if (it.burnt) { if (Math.random() < dt * 7) this.puff(x, y - 3, 2, true, 22); } else { if (Math.random() < dt * (it.type === 'bacon' ? 12 : 5)) this.parts.push({ x: x + (Math.random() - 0.5) * 20, y: y + 5, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 25, g: 150, life: 0.3, max: 0.3, c: '#ffe6a0', s: 1 }); if (Math.random() < dt * (it.f > 0.5 ? 1.6 : 0.6)) this.puff(x, y - 5, 1); } }
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; } this.parts = this.parts.filter(p => p.life > 0);
    for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d);
    for (const f of this.flies) { f.t += dt; if (f.k === 'coin' && f.t >= f.d) { this.tipBump = 0; this.tipShow = Math.min(S.tips, this.tipShow + 0.5); if (f.last) this.tipShow = Math.max(this.tipShow, S.tips - 0.01); } } this.flies = this.flies.filter(f => f.t < f.d);
    for (const p of this.puffs) { if (p.hit || S.fogT < 1.2) p.life -= dt * (p.hit ? 3.5 : 0.9); else p.life = Math.min(0.93, p.life + dt * 1.8); p.x += p.vx * dt; p.y += p.vy * dt; } this.puffs = this.puffs.filter(p => p.life > 0 || (!p.hit && S.fogT > 1.2));
    if (S.left < 10 && !S.tut && !S.over) { const s = Math.ceil(S.left); if (s < this.lastTick) { this.lastTick = s; this.sound('tick', { rate: s < 4 ? 1.4 : 1 }); } }
  }

  // ---------------------------------------------------------------- the thumb
  at(e) { const b = this.cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * this.AW * (this.cv.width / this.s / this.AW), (e.clientY - b.top) / b.height * (this.cv.height / this.s)]; }
  cellAt(x, y) { const g = this.g; if (x < g.gx - 3 || x > g.gx + g.gw + 3 || y < g.gy - 3 || y > g.gy1 + 3) return -1; return clamp(Math.floor((y - g.gy) / g.ch), 0, 1) * g.cols + clamp(Math.floor((x - g.gx) / g.cw), 0, g.cols - 1); }
  down(x, y, id) {
    const S = this.sim, g = this.g; this.ptr = this.ptr || {}; this.ptr[id] = { x, y, lx: x, ly: y };
    if (y < g.hud + 22 && x < 24) { this.sound('tap'); this.pause(); return; }
    if (this.puffs.length) this.wipe(x, y);
    if (y >= g.bins + 1) { const M = S.L.menu, i = clamp(Math.floor((x - g.bx) / g.bw), -1, M.length); if (i >= 0 && i < M.length) S.drop(M[i]); return; }
    if (y >= g.strip - 1 && x > this.AW - 38) { S.ring(); return; }
    const r = S.raccoon; if (r && r.state === 'up' && this.rac && Math.abs(x - this.rac[0]) < 16 && y > g.gy1 - 21 && y < g.strip + 8) { S.shoo(); return; }
    const c = this.cellAt(x, y); if (c >= 0) { const it = S.cells[c]; if (it && it.type === 'omelette' && !it.burnt) this.ptr[id].om = c; else S.tapCell(c); return; }
    if (y >= g.din && y < g.gtop) { const s = clamp(Math.floor(x / this.AW * 4), 0, 3); if (S.seats[s] && S.seats[s].state === 'wait') { if (S.ready(S.seats[s])) S.ring(); else S.pour(s); } }
  }
  move(x, y, id) {
    const p = this.ptr && this.ptr[id]; if (!p) return; if (this.puffs.length) this.wipe(x, y, x - p.lx, y - p.ly); p.lx = x; p.ly = y;
    if (p.om != null && Math.hypot(x - p.x, y - p.y) > 7) { this.sim.tapCell(p.om, true); p.om = null; }
  }
  up(id) { const p = this.ptr && this.ptr[id]; if (!p) return; delete this.ptr[id]; if (p.om != null) this.sim.tapCell(p.om, false); }
  wipe(x, y, dx = 0, dy = 0) { let n = 0; for (const p of this.puffs) if (!p.hit && Math.hypot(p.x - x, p.y - y) < 19) { p.hit = 1; p.vx = dx * 6 + (p.x - x) * 2; p.vy = dy * 6 + (p.y - y) * 2; n++; } if (n) this.sound('flip', { rate: 0.6, vol: 0.4 }); }
}

// ================================================================ the cards (start, pause, receipt)
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
function pic(name, scale) { const f = SHEETS.d.frames[name], c = document.createElement('canvas'); c.width = f[2]; c.height = f[3]; c.getContext('2d').drawImage(SHEETS.d.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); c.className = 'dn-pic'; c.style.width = f[2] * scale + 'px'; c.style.height = f[3] * scale + 'px'; return c; }
function card(view, html, cls = '') { const o = document.createElement('div'); o.className = 'dn-over ' + cls; o.innerHTML = html; o.querySelectorAll('[data-pic]').forEach(h => h.appendChild(pic(h.dataset.pic, +h.dataset.k || 3))); view.el.appendChild(o); return o; }
const ask = (o, view) => new Promise(ok => o.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { view.sound('tap'); o.remove(); ok(b.dataset.go); })));

const shiftName = (n, w) => { const t = SHIFTS[n - 1] || 'Rush, Then More Rush', d = dayOf(w); return Array.isArray(t) ? (d ? t[0].replace('{day}', d) : t[1]) : t; };
function startCard(v, name) {
  const L = v.sim.L, n = L.n, f = L.fresh && FOODS[L.fresh], st = L.stars;
  let fresh = '';
  if (n === 1) fresh = `<div class="dn-new"><i data-pic="egg_up" data-k="3"></i><div><b>Your first shift</b><span>Hal shows you the ropes. Loudly.</span></div></div>`;
  else if (f) fresh = `<div class="dn-new"><i data-pic="${L.fresh}_${L.fresh === 'omelette' || L.fresh === 'toast' ? 'up' : 'over'}" data-k="3"></i><div><b>New: ${esc(f.name === 'OMLET' ? 'Omelettes' : f.name === 'CAKE' ? 'Pancakes' : f.name[0] + f.name.slice(1).toLowerCase())}</b><span>${esc(f.note)}</span></div></div>`;
  else if (n === 8) fresh = `<div class="dn-new"><i data-pic="plate" data-k="3"></i><div><b>New: The Hal Special</b><span>Four parts. Send it while it's hot.</span></div></div>`;
  if (n === 2) fresh += `<div class="dn-new"><i data-pic="pot" data-k="3"></i><div><b>New: Coffee</b><span>Tap a grumpy customer. Mags pours, they calm down.</span></div></div>`;
  if (n === 3) fresh += `<div class="dn-tip">Bigger grill: 6 spots.</div>`; if (n === 6) fresh += `<div class="dn-tip">Hal's long grill: 8 spots.</div>`;
  if (n > 1 && !fresh || n === 4) fresh += `<div class="dn-tip">Two plates on one bell pays extra.</div>`;
  return ask(card(v, `<div class="dn-sign"><span>HAL'S DINER</span></div><div class="dn-card"><div class="dn-kick">Shift ${n}</div><h2>${esc(shiftName(n, v.o.weekday))}</h2>${fresh}<div class="dn-goals">${[1, 2, 3].map(i => `<span>${'<i data-pic="st" data-k="2"></i>'.repeat(i)}<b>$${st[i - 1]}</b></span>`).join('')}</div><button class="btn green dn-big" data-go="go">Fire up the grill</button><button class="dn-link" data-go="quit">Not today</button></div>`, 'dn-start'), v);
}
// walking out once the diner is yours: Mags has a word for you (after_sale results.quit). Before the sale nothing shows, as before
async function quitCard(v) {
  const l = v.line(v.LN.results.quit); if (!l) return;
  const o = card(v, `<div class="dn-card dn-bill"><div class="dn-joke"><canvas class="dn-hal" width="16" height="16"></canvas><span>${esc(l)}</span></div><button class="btn red dn-big" data-go="go">Walk out</button></div>`, 'dn-end');
  const f = SHEETS.d.frames.mags_angry; if (f) o.querySelector('.dn-hal').getContext('2d').drawImage(SHEETS.d.img, f[0] + 4, f[1] + 7, 16, 16, 0, 0, 16, 16);
  await ask(o, v);
}
function pauseCard(v) { return ask(card(v, `<div class="dn-card"><h2>Hold my spatula</h2><p>The grill waits. The customers think you're in the walk-in.</p><button class="btn green dn-big" data-go="go">Back to the grill</button><button class="btn red dn-mid" data-go="quit">Walk out</button></div>`), v); }
async function resultCard(v, R) {
  const say = v.line(v.LN.results[R.stars]), rows = [['Served', R.served], ['Perfect flips', R.perfect], ['Best combo', 'x' + R.best], ['Burnt', R.burnt]];
  const o = card(v, `<div class="dn-card dn-bill"><div class="dn-kick">Guest check</div><h2>${['Oh no.', 'You survived', 'Good shift', v.sim.retired ? 'MAGS APPROVES' : 'HAL APPROVES'][R.stars]}</h2><div class="dn-stars">${[0, 1, 2].map(i => `<i class="s${i}" data-pic="star_off" data-k="4"></i>`).join('')}</div>${rows.map(r => `<div class="dn-row"><span>${r[0]}</span><u></u><b>${r[1]}</b></div>`).join('')}<div class="dn-row dn-total"><span>Tips</span><u></u><b>$0</b></div><div class="dn-joke"><canvas class="dn-hal" width="16" height="16"></canvas><span>${esc(say)}</span></div><button class="btn green dn-big" data-go="go">Hang up the apron</button></div>`, 'dn-end');
  // once Hal's retired, Mags signs the check
  const who = v.sim.retired ? 'mags' : 'hal', f = SHEETS.d.frames[R.stars >= 2 ? who + '_happy' : R.stars ? who + '_idle_0' : who + '_angry'], hc = o.querySelector('.dn-hal').getContext('2d'); hc.drawImage(SHEETS.d.img, f[0] + 4, f[1] + 7, 16, 16, 0, 0, 16, 16);
  const done = ask(o, v), tot = o.querySelector('.dn-total b'), fast = v.rm || v.quick, wait = ms => new Promise(r => setTimeout(r, fast ? 0 : ms));
  (async () => {
    await wait(350); const N = fast ? 1 : Math.min(24, Math.max(6, R.tips));
    for (let i = 1; i <= N && o.isConnected; i++) { tot.textContent = '$' + Math.round(R.tips * i / N); if (i % 2) v.sound('tick', { rate: 0.9 + i * 0.03 }); await wait(38); }
    if (!o.isConnected) return; v.sound('coin'); tot.classList.add('dn-thump');
    for (let i = 0; i < R.stars; i++) { await wait(260); if (!o.isConnected) return; const s = o.querySelector('.s' + i); s.innerHTML = ''; s.appendChild(pic('star', 4)); s.classList.add('dn-pop'); v.sound('plink', { rate: 0.9 + i * 0.2 }); }
    await wait(200); if (o.isConnected) v.sound(R.stars === 3 ? 'level' : R.stars ? 'coin' : 'wah');
  })();
  return done;
}

// ================================================================ the way in
export async function startShift(o = {}) {
  const test = o.test ? (typeof o.test === 'object' ? o.test : {}) : null, level = Math.max(1, Math.floor(o.level || 1));
  await loadAll();
  let taught = false; try { taught = !!localStorage.getItem('sl_diner_taught'); } catch (e) {}
  const teach = o.teach != null ? !!o.teach : level === 1 && !taught;
  const seed = test && test.seed != null ? test.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const sim = new Sim({ level, seed, teach, neighbors: o.neighbors, retired: !!o.retired }), v = new View({ ...o, seed }, sim);
  let raf = 0, tm = 0, last = 0, running = false, dead = false; const off = [];
  const on = (t, e, f, p) => { t.addEventListener(e, f, p); off.push(() => t.removeEventListener(e, f, p)); };
  const cleanup = () => { dead = true; running = false; cancelAnimationFrame(raf); clearTimeout(tm); clearInterval(eye); off.forEach(f => f()); if (ro) ro.disconnect(); v.el.remove(); };
  let ro = null; const fitNow = () => { if (dead) return; const w = v.el.clientWidth, h = v.el.clientHeight; if (w && h && (Math.abs(w - parseFloat(v.cv.style.width)) > 1 || Math.abs(h - parseFloat(v.cv.style.height)) > 1)) { v.layout(); v.draw(); } }, eye = setInterval(fitNow, 400); on(window, 'resize', fitNow); if (window.ResizeObserver) { ro = new ResizeObserver(fitNow); ro.observe(v.el); }
  try {
    v.draw(); if (test && test.onView) test.onView(v, sim);
    if (!(test && test.skipIntro)) { if (await startCard(v, o.name) === 'quit') { cleanup(); return { ...sim.result(true), quitAt: 'start' }; } }   // never started: nothing happened
    if (!teach) v.sayCook(sim.retired ? 'lonnie' : 'hal', 'start', 3);   // Hal's retired: Lonnie opens up
    const R = await new Promise((ok, no) => {
      let ended = 0;
      const frame = now => {
        if (!running || dead) return;
        try {
          const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
          if (v.resume > 0) v.resume -= dt; else { if (test && test.auto && !sim.over) test.auto(sim, dt); v.step(dt); }
          v.draw(); if (sim.over) { ended += dt; if (ended > (o.reduceMotion ? 1 : 1.7)) { running = false; ok(false); return; } }
          next();
        } catch (err) { running = false; no(err); }
      };
      const next = () => { if (test) tm = setTimeout(() => frame(performance.now()), 16); else raf = requestAnimationFrame(frame); };
      const go = () => { if (running || dead) return; running = true; last = performance.now(); next(); };
      const stop = () => { running = false; cancelAnimationFrame(raf); clearTimeout(tm); };
      let paused = false;
      v.pause = async () => { if (paused || dead || sim.over) return; paused = true; stop(); v.ptr = {}; const a = await pauseCard(v); paused = false; if (dead) return; if (a === 'quit') { ok(true); return; } v.resume = o.reduceMotion ? 0.6 : 1.8; go(); };
      const P = f => e => { if (!running || v.resume > 0) return; e.preventDefault(); const [x, y] = v.at(e); f(x, y, e.pointerId); };
      on(v.cv, 'pointerdown', P((x, y, id) => v.down(x, y, id))); on(v.cv, 'pointermove', P((x, y, id) => v.move(x, y, id)));
      on(window, 'pointerup', e => { if (running) v.up(e.pointerId); }); on(window, 'pointercancel', e => { if (v.ptr) delete v.ptr[e.pointerId]; });
      on(document, 'visibilitychange', () => { if (document.hidden) v.pause(); }); on(window, 'pagehide', () => v.pause());
      on(window, 'keydown', e => { if (e.repeat) return; if (e.key === 'Escape') { v.pause(); return; } if (!running || v.resume > 0) return; if (e.key === ' ') { e.preventDefault(); sim.ring(); } else if (e.key >= '1' && e.key <= '7' && sim.L.menu[e.key - 1]) sim.drop(sim.L.menu[e.key - 1]); });
      if (document.hidden && !test) { v.draw(); v.pause(); } else go();
    });
    const out = { ...sim.result(R), quitAt: R ? 'shift' : null };
    if (!R) { if (teach || level === 1) try { if (!test) localStorage.setItem('sl_diner_taught', '1'); } catch (e) {} v.quick = !!(test && test.quick); await resultCard(v, out); }
    else if (sim.retired && !(test && test.quick)) await quitCard(v);   // walked out once it's yours: Mags gets the last word
    cleanup(); return out;
  } catch (err) { cleanup(); throw err; }
}
