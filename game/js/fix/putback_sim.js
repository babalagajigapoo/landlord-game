// Put It Back: a round on the shelves at the corner store, without pictures. putback.js draws it and listens to the thumb.
// Four shelves, two bays each, and every bay has a sign. People walk in holding the thing they're about to leave in the wrong place, and you see them put it there.
// Slide something along its shelf and it pushes what's next to it. Lift it off and carry it. It only goes down where there's a gap, so sometimes you push one open first.
// Frozen things drip on whatever's underneath. One shoe has no shelf at all: somebody wants it back. And somebody always undoes one you fixed.
// level 0 to 3: more people, closer together. The same things happen from the first round
import { clamp, dice } from './frame.js';
// w, h: the size of the picture. home: which bay. cold: it drips. n: how many of them a bay can start with
export const KIND = {
  card_a: { w: 9, h: 13, home: 0 }, card_b: { w: 9, h: 13, home: 0 }, card_c: { w: 9, h: 13, home: 0 }, mug: { w: 10, h: 9, home: 1 }, bulb: { w: 9, h: 10, home: 1 }, soap: { w: 9, h: 14, home: 1 },
  bread: { w: 22, h: 12, home: 2 }, flour: { w: 12, h: 16, home: 2 }, cereal: { w: 13, h: 18, home: 3 }, tea: { w: 10, h: 8, home: 3 }, beans: { w: 9, h: 11, home: 4 }, corn: { w: 9, h: 11, home: 4 }, melon: { w: 18, h: 16, home: 5 }, tomatoes: { w: 16, h: 9, home: 5 }, lemon: { w: 7, h: 7, home: 5 },
  turkey: { w: 21, h: 15, home: 6, cold: 1 }, icecream: { w: 13, h: 12, home: 6, cold: 1 }, peas: { w: 15, h: 10, home: 6, cold: 1 }, dogfood: { w: 17, h: 20, home: 7 }, catfood: { w: 8, h: 5, home: 7 }, shoe: { w: 15, h: 9, home: -1 },
};
const STOCK = [['card_a', 'card_b', 'card_c'], ['mug', 'bulb', 'soap'], ['bread', 'flour'], ['cereal', 'tea', 'cereal'], ['beans', 'corn'], ['tomatoes', 'melon', 'lemon'], ['icecream', 'peas', 'turkey'], ['dogfood', 'catfood', 'catfood']];
export const BAYS = STOCK.length, BW = 58;      // how wide a bay is inside
// what gets left where: the funny ones come first in the bag, so there are always some
const FUNNY = [['turkey', 0], ['shoe', 2], ['mug', 6], ['catfood', 5], ['card_b', 7], ['icecream', 3], ['lemon', 1], ['dogfood', 0], ['peas', 1], ['melon', 3], ['soap', 4], ['bulb', 5], ['beans', 0], ['bread', 7]];
const N = [14, 18, 22, 25], GAP = [4.5, 3.6, 3, 2.6], SPEED = 38, DRIP = [4.5, 4, 3.4, 3];
export const AISLE = 130;

export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1); this.level = clamp(o.level | 0, 0, 3); const L = this.level; this.ev = []; this.t = 0; this.over = false; this.id = 0; this.hand = null; this.n = N[L]; this.came = 0; this.nextT = 1; this.ppl = []; this.fly = []; this.drops = []; this.wet = 0; this.closing = 0; this.ownerIn = 0; this.undone = 0; this.chain = 0; this.best = 0;
    this.bays = Array.from({ length: BAYS }, (_, i) => ({ i, L: [] })); this.strays = []; this.plan(r); this.fill(r);
  }
  say(k, a) { this.ev.push([k, a]); }
  mk(k) { const q = KIND[k]; return { id: ++this.id, k, w: q.w, h: q.h, home: q.home, cold: q.cold, x: 0, wet: 0 }; }
  // ---------------------------------------------------------------- who's coming, with what, and where they'll leave it
  plan(r) {
    const out = [['turkey', 0], ['shoe', 2]], used = new Set(['turkey', 'shoe']), more = r.mix(FUNNY.slice(2)); for (const f of more) { if (out.length >= this.n - 1) break; if (used.has(f[0])) continue; used.add(f[0]); out.push(f); }
    const kinds = Object.keys(KIND).filter(k => k !== 'shoe' && k !== 'turkey'); for (let go = 0; out.length < this.n && go < 900; go++) { const k = r.pick(kinds), b = r.int(0, BAYS - 1); if (b !== KIND[k].home && out.reduce((a, q) => a + (KIND[q[0]].home === KIND[k].home ? KIND[q[0]].w : 0), KIND[k].w) <= 46) out.push([k, b]); }
    this.n = out.length; const rest = r.mix(out.slice(2)); rest.splice(r.int(1, 2), 0, out[0]); rest.splice(r.int(3, Math.min(5, rest.length)), 0, out[1]); this.list = rest;      // the turkey early, the shoe in the middle
    this.undoAt = Math.round(this.n * .6); this.undoAgain = this.level > 1 ? Math.round(this.n * .85) : 0;
  }
  // every bay's stocked, except for the things people are already walking around with. No gap to begin with is wide enough for one of those
  fill(r) {
    for (const b of this.bays) {
      const out = this.list.filter(q => KIND[q[0]].home === b.i), gone = out.reduce((a, q) => a + KIND[q[0]].w, 0); let room = BW - gone - 6; const S = r.mix(STOCK[b.i]); let n = 0, miss = 0; while (miss < 6) { const k = S[n++ % S.length], w = KIND[k].w; if (w > room || (w > 16 && b.L.filter(t => t.k === k).length > 1)) { miss++; continue; } b.L.push(this.mk(k)); room -= w; }
      const free = BW - b.L.reduce((a, t) => a + t.w, 0), g = Array.from({ length: b.L.length + 1 }, () => r.span(.6, 1.4)), sum = g.reduce((a, v) => a + v, 0); let x = 0; b.L.forEach((t, i) => { x += g[i] / sum * free; t.x = x; x += t.w; }); this.pack(b, r);
    }
  }
  pack(b, r) { const L = b.L, over = L.length ? L[L.length - 1].x + L[L.length - 1].w - BW : 0; if (over > 0) for (const t of L) t.x -= over; }
  // ---------------------------------------------------------------- a bay is a row of things that can't go through each other
  sort(b) { b.L.sort((p, q) => p.x - q.x); }
  // put t at x and push the others out of the way as far as they go. Says where it ended up
  shove(b, t, x) {
    const L = b.L, i = L.indexOf(t); let left = 0, right = 0; for (let j = 0; j < i; j++) left += L[j].w; for (let j = i + 1; j < L.length; j++) right += L[j].w; t.x = clamp(x, left, BW - right - t.w); let e = t.x; for (let j = i - 1; j >= 0; j--) { if (L[j].x + L[j].w > e) L[j].x = e - L[j].w; e = L[j].x; } e = t.x + t.w; for (let j = i + 1; j < L.length; j++) { if (L[j].x < e) L[j].x = e; e = L[j].x + L[j].w; } return t.x;
  }
  gaps(b) { const G = []; let x = 0; for (const t of b.L) { if (t.x - x > .01) G.push([x, t.x]); x = t.x + t.w; } if (BW - x > .01) G.push([x, BW]); return G; }
  free(b) { return BW - b.L.reduce((a, t) => a + t.w, 0); }
  // the gap nearest to x that it goes in, or null. A little squeeze is fine
  fits(b, w, x) { let best = null, d = 1e9; if (this.free(b) < w - .01) return null; for (const [a, z] of this.gaps(b)) if (z - a >= w - 1) { const at = clamp(x, a, Math.max(a, z - w)), q = Math.abs(at - x); if (q < d) { d = q; best = at; } } return d < 16 ? best : null; }
  drop(b, t, x) { t.x = x; b.L.push(t); this.sort(b); this.shove(b, t, x); t.bay = b.i; }
  // ---------------------------------------------------------------- the thumb. x is inside the bay
  grab(t) { if (this.over) return; const b = this.bays.find(b => b.L.includes(t)); if (!b) return; this.hand = { t, b, from: b, x0: t.x, up: false }; this.say('grab', t); }
  slide(x) { const h = this.hand; if (!h || h.up) return 0; const was = h.t.x; this.shove(h.b, h.t, x); return Math.abs(h.t.x - was); }
  lift() { const h = this.hand; if (!h || h.up) return; h.up = true; h.x0 = h.t.x; h.b.L.splice(h.b.L.indexOf(h.t), 1); this.say('lift', h.t); }
  // b: the bay it's over, or 'aisle'. x: where in the bay, or on the aisle
  let(b, x) {
    const h = this.hand; if (!h) return; this.hand = null; if (!h.up) { this.say('slid', h.t); return; } const t = h.t;
    if (b === 'aisle') { const p = this.ppl.find(p => p.st === 'want' && Math.abs(p.x - x) < 20); if (p && t.k === 'shoe') { this.home(t); p.st = 'happy'; p.t = 0; this.say('shoe', p); return; } this.back(h); this.say('nobody', t); return; }
    const at = b ? this.fits(b, t.w, x) : null; if (at == null) { if (b && this.trade(b, t, h, x)) return; this.back(h); this.say(b ? 'full' : 'back', { t, b }); return; } this.drop(b, t, at); if (b.i === t.home) this.home(t); else this.say('put', t);
  }
  // something that doesn't belong is sitting in its place: they trade
  trade(b, t, h, x) {
    if (b.i !== t.home || this.free(b) >= t.w || b === h.from) return false; const z = b.L.filter(z => z.home !== b.i && this.free(b) + z.w >= t.w && this.free(h.from) >= z.w).sort((p, q) => (q.home === h.from.i) - (p.home === h.from.i) || p.w - q.w)[0]; if (!z) return false;
    b.L.splice(b.L.indexOf(z), 1); this.drop(b, t, x); this.drop(h.from, z, clamp(h.x0, 0, BW - z.w)); this.home(t); if (z.home === h.from.i) this.home(z); else this.say('put', z); return true;
  }
  back(h) { const at = this.fits(h.from, h.t.w, h.x0); if (at != null) this.drop(h.from, h.t, at); else { const b = [h.from, ...this.bays].find(b => this.free(b) >= h.t.w); this.drop(b, h.t, clamp(h.x0, 0, BW - h.t.w)); } }
  home(t) { const q = this.strays.find(q => q.t === t && !q.end); if (!q) { this.say('home', { t, old: true }); return; } q.end = this.t; q.secs = this.t - q.from; q.quick = q.secs < 7; this.chain = q.quick ? this.chain + 1 : 0; this.best = Math.max(this.best, this.chain); this.say('home', { t, quick: q.quick, n: this.chain }); }
  get out() { return this.strays.filter(q => !q.end); }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; this.nextT -= dt; if (this.nextT <= 0 && this.came < this.n) { this.enter(this.list[this.came++]); this.nextT = GAP[this.level] * (this.came < 3 ? 1.15 : 1); if (this.came === this.undoAt || this.came === this.undoAgain) this.undo = true; }
    for (const p of this.ppl) this.walk(p, dt); this.ppl = this.ppl.filter(p => !p.gone); for (const f of [...this.fly]) { f.t += dt; if (f.t >= f.secs) { f.done = 1; this.land(f); } } this.fly = this.fly.filter(f => !f.done); this.melt(dt);
    if (this.undo && !this.ppl.some(p => p.undo)) this.tryUndo(); if (this.came >= this.n && !this.fly.length && !this.ppl.some(p => p.st === 'in' || p.undo)) { const left = this.out.length; if (!this.closing) { this.closing = .01; this.say('closing', left); } this.closing += dt; if ((!left && !this.hand && this.closing > .8) || this.closing > 14) { this.over = true; this.say('end', left); } }
  }
  enter([k, bay]) { const r = this.r, dir = r() < .5 ? 1 : -1, stop = this.spot(bay) + r.span(-8, 8); this.ppl.push({ id: ++this.id, who: this.came, t: 0, st: 'in', x: dir > 0 ? -14 : AISLE + 14, dir, to: clamp(stop, 12, AISLE - 12), k, bay }); this.say('enter', k); }
  spot(bay) { return bay % 2 ? 96 : 34; }
  walk(p, dt) {
    p.t += dt; if (p.st === 'in') { p.x += p.dir * SPEED * dt; if ((p.to - p.x) * p.dir <= 0) { p.x = p.to; p.st = 'stop'; p.t = 0; } return; }
    if (p.st === 'stop' && p.t > .55) { p.st = 'look'; p.t = 0; const t = p.item || this.mk(p.k); if (p.owner == null && p.k === 'shoe') p.lost = true; this.toss(p, t, p.bay); p.k = null; p.item = null; return; }
    if (p.st === 'look' && p.t > .9) { p.st = 'out'; p.t = 0; if (p.lost) this.ownerIn = this.t + 2.6; return; }
    if (p.st === 'take' && p.t > .7) { const b = this.bays.find(b => b.L.includes(p.want)); if (!b || (this.hand && this.hand.t === p.want)) { p.st = 'out'; return; } b.L.splice(b.L.indexOf(p.want), 1); p.item = p.want; p.k = p.want.k; this.say('took', p); p.st = 'in'; p.to = clamp(this.spot(p.bay) + this.r.span(-6, 6), 12, AISLE - 12); p.dir = p.to > p.x ? 1 : -1; return; }
    if (p.st === 'come') { p.x += p.dir * SPEED * dt; if ((p.to - p.x) * p.dir <= 0) { p.x = p.to; p.st = 'take'; p.t = 0; } return; }
    if (p.st === 'back') { p.x += p.dir * SPEED * .7 * dt; if ((p.to - p.x) * p.dir <= 0) { p.x = p.to; p.st = 'want'; p.t = 0; this.say('want', p); } return; }
    if (p.st === 'happy' && p.t > 1.2) { p.st = 'out'; p.t = 0; } if (p.st === 'out') { p.x += p.dir * SPEED * 1.15 * dt; if (p.x < -14 || p.x > AISLE + 14) { p.gone = 1; if (p.lost && !p.owner) { this.ppl.push({ id: ++this.id, who: p.who, t: 0, st: 'back', x: p.x, dir: -p.dir, to: p.dir > 0 ? 112 : 18, owner: true, lost: true }); } } }
  }
  // over the top of the shelf and down in front of it: you can see where it's going the whole way
  toss(p, t, bay) { const has = b => this.free(b) - this.fly.reduce((a, f) => a + (f.b === b ? f.item.w : 0), 0) >= t.w, b = has(this.bays[bay]) ? this.bays[bay] : [...this.bays].filter(b => b.i !== t.home && has(b)).sort((a, z) => Math.abs(a.i - bay) - Math.abs(z.i - bay))[0]; if (!b) { if (!this.strays.some(q => q.t === t)) this.strays.push({ t, from: this.t, end: this.t, secs: 0, quick: false, kept: true }); return; } const x = clamp(this.r.span(0, BW - t.w), 0, BW - t.w); this.fly.push({ t: 0, secs: .75, item: t, b, x, px: p.x, undo: p.undo }); this.say('toss', { t, b }); }
  land(f) {
    const b = f.b, t = f.item; if (this.free(b) < t.w) { const c = this.bays.find(q => q.i !== t.home && this.free(q) >= t.w) || this.bays.find(q => this.free(q) >= t.w); if (c) this.fly.push({ ...f, b: c, t: .3, done: 0 }); return; } this.drop(b, t, f.x); this.strays.push({ t, from: this.t, end: 0, undo: !!f.undo }); this.say('left', { t, b });
  }
  // somebody liked it better where it was
  tryUndo() { const done = this.strays.filter(q => q.end && !q.undo && !q.kept && q.t.k !== 'shoe' && !(this.hand && this.hand.t === q.t) && this.bays[q.t.home].L.includes(q.t) && this.t - q.end > 1.5).sort((a, b) => b.end - a.end)[0]; if (!done) { if (this.came >= this.n) this.undo = false; return; } this.undo = false; this.undone++; const r = this.r, t = done.t, dir = r() < .5 ? 1 : -1; let bay = r.int(0, BAYS - 1); while (bay === t.home || Math.floor(bay / 2) === Math.floor(t.home / 2)) bay = r.int(0, BAYS - 1); done.undo = true; this.ppl.push({ id: ++this.id, who: 50, t: 0, st: 'come', x: dir > 0 ? -14 : AISLE + 14, dir, to: this.spot(t.home), want: t, bay, undo: true }); this.say('undoer', t); }
  // frozen things on the wrong shelf: a while, and then a drip every so often, onto whatever's right below
  melt(dt) {
    for (const q of this.strays) { const t = q.t; if (q.end || !t.cold || (this.hand && this.hand.t === t)) continue; const b = this.bays.find(b => b.L.includes(t)); if (!b || b.i === t.home) continue; t.warm = (t.warm || 0) + dt; if (t.warm < DRIP[this.level]) continue; t.dr = (t.dr || 0) - dt; if (t.dr <= 0) { t.dr = 1.5; if (b.i + 2 < BAYS) { this.drops.push({ t: 0, b: b.i, x: t.x + this.r.span(3, t.w - 3) }); this.say('drip', t); } } }
    for (const d of this.drops) { d.t += dt; if (d.t > .55 && !d.hit) { d.hit = 1; const b = this.bays[d.b + 2], u = b.L.find(u => d.x > u.x - 1 && d.x < u.x + u.w + 1); if (u && !u.wet && !u.cold) { u.wet = 1; this.wet++; this.say('wet', u); } else if (u && !u.cold) u.wet = Math.min(3, u.wet + 1); } } this.drops = this.drops.filter(d => d.t < .9);
  }
  // ---------------------------------------------------------------- how it went
  score() {
    const S = this.strays.filter(q => !q.kept), n = Math.max(1, S.length), back = S.filter(q => q.end).length, slow = q => clamp(1 - ((q.end ? q.secs : 30) - 1) / 7.5, 0, 1), fast = S.reduce((a, q) => a + (q.end ? slow(q) : 0), 0) / n, avg = S.filter(q => q.end).reduce((a, q) => a + q.secs, 0) / Math.max(1, back);
    const q = 62 * Math.pow(back / n, 1.4) + 38 * fast - 3 * this.wet, rows = [['Things put back', back + ' of ' + S.length], ['How long they sat there', back ? Math.round(avg) + ' seconds' : 'All day'], ['Quick ones in a row', '' + this.best]]; if (this.wet) rows.push(['Things dripped on', '' + this.wet]); if (S.some(q => q.t.k === 'shoe')) rows.push(['The shoe', S.find(q => q.t.k === 'shoe').end ? 'Back on a foot' : 'Still in the store']);
    return { q: Math.round(clamp(q, 0, 100)), mistakes: S.length - back + this.wet, rows, back, n: S.length, wet: this.wet, avg, best: this.best };
  }
}
