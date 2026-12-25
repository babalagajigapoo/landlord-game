// Moving Day, the game itself with no pictures. Things drop onto the back of a truck and stay where they land. Soft things go flat under heavy ones, which makes room. Things that can't take it go flat too, and that's a shame.
// Then the truck goes over a bump. A thing stays put if it's on the floor, has something on top of it, is wedged in on both sides, or is just very heavy. Anything else was already wobbling. There's no clock.
import { clamp, dice, sheet, data } from './frame.js';
// the loads were worked out ahead of time (test/moving_make.html): every one can be packed perfectly, and none of them go well if you just throw it all on
let LOADS = null; export const load = async () => { [LOADS] = await Promise.all([data('data/fix/moving_loads.json'), sheet('moving', 'assets/fix/moving')]); return LOADS; };
export const FLOOR = 46, BIG = [2, 70], SMALL = [24, 48], CAB = 28, HIGH = 74;       // on the picture of the truck: where the floor is, and where the back starts and how long it is. CAB: how high its wall goes
// w, h standing up. sq: how high it is when it's flat. wt: 0 to 3. tender: flat is a pity. soft: flat is the whole idea. stay: can't be tipped. d: which drum, big to small
export const T = {
  chair: { w: 22, h: 20, sq: 14, wt: 2, soft: 1, snd: 'soft' }, lawnchair: { w: 16, h: 20, wt: 1, snd: 'tin' }, tv: { w: 18, h: 16, wt: 2, snd: 'wood' }, jar: { w: 8, h: 11, wt: 1, tender: 1, snd: 'glass' },
  fern: { w: 16, h: 20, sq: 12, wt: 1, tender: 1, snd: 'pot' }, stand: { w: 10, h: 18, wt: 1, snd: 'wood' }, clothchair: { w: 14, h: 22, wt: 1, snd: 'wood' }, radio: { w: 16, h: 12, wt: 1, snd: 'wood' },
  lamp_0: { w: 12, h: 30, wt: 1, tender: 1, snd: 'glass' }, lamp_1: { w: 12, h: 16, wt: 1, tender: 1, snd: 'glass' }, lamp_2: { w: 14, h: 18, wt: 1, tender: 1, snd: 'tin' },
  drum_0: { w: 26, h: 20, wt: 2, d: 0, snd: 'drum' }, drum_1: { w: 18, h: 14, wt: 1, d: 1, snd: 'drum' }, drum_2: { w: 14, h: 10, wt: 1, d: 2, snd: 'drum' }, drum_3: { w: 10, h: 8, wt: 1, d: 3, snd: 'drum' },
  rug: { w: 30, h: 9, sq: 6, wt: 1, soft: 1, snd: 'soft' }, bowl: { w: 14, h: 8, wt: 1, tender: 1, snd: 'glass' }, candle: { w: 7, h: 12, wt: .5, tender: 1, snd: 'pot' },
  mattress: { w: 42, h: 10, sq: 6, wt: 2, soft: 1, snd: 'soft' }, dresser: { w: 26, h: 28, wt: 3, snd: 'wood' }, table: { w: 32, h: 18, wt: 2, tender: 1, stay: 1, snd: 'wood' }, clock: { w: 14, h: 16, wt: 1, tender: 1, snd: 'wood' }, crate: { w: 24, h: 16, wt: 2, snd: 'glass' }, towels: { w: 22, h: 16, sq: 10, wt: 1, soft: 1, snd: 'soft' }, freechair: { w: 16, h: 24, wt: 1, snd: 'wood' },
  box_0: { w: 14, h: 12, wt: 1, snd: 'box' }, box_1: { w: 18, h: 14, wt: 1, snd: 'box' }, box_2: { w: 22, h: 18, wt: 2, snd: 'box' },
};
// what's whose: [thing, the name of its line]. Only things the game already gives them. Everybody else's list is short: boxes, and the ordinary furniture anybody has
const OWN = { dot: [['chair', 'chair'], ['tv', 'tv'], ['lawnchair', 'lawn_chair'], ['jar', 'jar']], roni: [['lamp_0', 'lamp_1'], ['lamp_1', 'lamp_2'], ['lamp_2', 'lamp_3']], gerald: [['fern', 'fern'], ['stand', 'stand'], ['clothchair', 'cloth_chair'], ['radio', 'radio']], lonnie: [['drum_0', 'drum_1'], ['drum_1', 'drum_2'], ['drum_2', 'drum_3'], ['drum_3', 'drum_4']], feather: [['rug', 'rug'], ['bowl', 'bowl'], ['candle', 'candle'], ['drum_2', 'drum']] };
const QUIRK = [['crate', 'jars'], ['freechair', 'free_chair'], ['towels', 'paper_towels'], ['clock', 'clock'], ['table', 'puzzle']], PLAIN = ['hannah', 'alexis', 'pablo'];
export const COUNT = [6, 7, 8];
const over = (a, b, c, d) => Math.min(b, d) - Math.max(a, c);

export class Bed {
  constructor(W) { this.W = W; this.L = []; this.strap = null; }
  size(q, flat) { const t = T[q.k], s = q.side, w = s ? t.h : t.w, h = s ? t.w : t.h; return [w, !flat ? h : Math.round(h * (t.sq && !s ? t.sq / t.h : .72))]; }
  // what a thing at x would come down on, looking only at things that were there before it
  rest(q, x, L) { let y = 0; const [w] = this.size(q, 0); for (const p of L) if (over(x, x + w, p.x, p.x + p.w) > 1) y = Math.max(y, p.y + p.h); return y; }
  under(q, L) { return q.y <= 0 ? [] : L.filter(p => Math.abs(p.y + p.h - q.y) < .5 && over(q.x, q.x + q.w, p.x, p.x + p.w) > 1); }
  settle() {
    const L = this.L; for (const q of L) q.sq = false; for (let n = 0; n < 3; n++) { L.forEach((q, i) => { [q.w, q.h] = this.size(q, q.sq); const B = L.slice(0, i); q.y = this.rest(q, q.x, B); q.on = this.under(q, B); q.load = 0; }); let ch = false; for (let i = L.length - 1; i >= 0; i--) { const q = L[i], t = T[q.k]; for (const p of q.on) p.load += (t.wt + (q.in || 0) + q.load) / q.on.length; } for (const q of L) { const t = T[q.k], sq = t.tender ? q.load >= .9 : t.soft ? q.load >= 1.9 : false; if (sq && !q.sq) { q.sq = ch = true; } } if (!ch) break; }
    L.forEach((q, i) => { [q.w, q.h] = this.size(q, q.sq); const B = L.slice(0, i); q.y = this.rest(q, q.x, B); q.on = this.under(q, B); }); for (const q of L) q.st = this.held(q);
  }
  // 2: going nowhere. Less than that wobbles, and goes at the bump. (When there are two bumps, the small one gets the 0s and the big one gets the 1s)
  held(q) { if (this.under1(q) || q.y < 3 || q.load >= .4 || T[q.k].wt >= 3) return 2; let l = 0, r = this.W - q.x - q.w <= 3 && q.y < CAB - 6 ? 1 : 0; for (const p of this.L) { if (p === q || over(q.y, q.y + q.h, p.y, p.y + p.h) < q.h * .38) continue; const a = q.x - p.x - p.w, b = p.x - q.x - q.w; if (a >= -1.5 && a <= 3) l = 1; if (b >= -1.5 && b <= 3) r = 1; } return l + r; }
  // the strap goes over one spot, and whatever's under it is going nowhere
  under1(q, x = this.strap) { return x != null && x >= q.x && x <= q.x + q.w; }
  // the spot where it would do the most good
  spot() { let b = null, n = 0; for (let x = 2; x < this.W - 1; x += 2) { const L = this.L.filter(q => q.st < 2 && this.under1(q, x)), k = L.length ? L.length - Math.abs(L[0].x + L[0].w / 2 - x) * .01 : 0; if (k > n) { n = k; b = x; } } return b; }
  // where it really ends up: whatever its middle isn't over, it slides off
  slide(q, x) { const [w] = this.size(q, 0), L = this.L, lo = 0, hi = this.W - w; if (hi < 0) return null; x = clamp(x, lo, hi); let d = 0; for (let n = 0; n < 160; n++) { const y = this.rest(q, x, L); if (y <= 0) break; const S = L.filter(p => Math.abs(p.y + p.h - y) < .5 && over(x, x + w, p.x, p.x + p.w) > 1), a = Math.min(...S.map(p => p.x)), b = Math.max(...S.map(p => p.x + p.w)), c = x + w / 2; if (c >= a && c <= b) break; if (!d) d = c < a ? -1 : 1; if (x + d < lo || x + d > hi) { d = -d; x = clamp(d > 0 ? a - w / 2 : b - w / 2, lo, hi); break; } x += d; } return x; }
  add(q, x) { q.x = this.slide(q, x); if (q.x == null) return false; this.L.push(q); this.settle(); return true; }
  take(q) { const i = this.L.indexOf(q); if (i >= 0) this.L.splice(i, 1); this.settle(); }
  free(q) { return !this.L.some(p => p !== q && p.on && p.on.includes(q)); }
  high() { return this.L.reduce((a, q) => Math.max(a, q.y + q.h), 0); }
  cost(str) { return this.L.reduce((a, q) => a + (q.st < str ? 1 : 0) + (q.sq && T[q.k].tender ? 1 : 0), 0); }
}

// a pile of somebody's things: their own, and boxes to make up the number
export function pile(who, lv, r, more = 0) {
  const first = lv === 'f', box = k => who === 'dez' ? [k, 'box_' + (+k.slice(4) + 1)] : [k, null], B4 = ['box_0', 'box_1', 'box_1', 'box_2'], n = (first ? 4 : COUNT[lv]) + more; let L;
  if (who === 'dez') L = r.mix(['box_0', 'box_1', 'box_2']).map(box); else if (PLAIN.includes(who)) L = [['dresser', null], ['mattress', null]]; else if (OWN[who]) L = first ? OWN[who].slice(0, 3) : OWN[who].slice(); else { L = r.mix(QUIRK).slice(0, first ? 2 : lv ? 3 : 2); L.push(['mattress', 'mattress']); if (!first) L.push(['dresser', 'dresser']); }
  if (lv && !first && OWN[who]) L.push(['mattress', null]); while (L.length < n) L.push(box(r.pick(B4))); return L.slice(0, n);
}
const fits = (q, B) => { const [w, h] = (B || new Bed(99)).size(q, 0); return w <= 22 && h <= 22; };
// somebody patient, packing it every which way. str: how hard the bump is
export function solve(L, W, r, str, tries = 260, need = false) {
  for (let n = 0; n < tries; n++) { const B = new Bed(W), Q = L.map(([k], i) => ({ i, k, side: T[k].stay || r() < .7 ? 0 : 1 })), P = [], O = r.mix(Q); if (r() < .6) O.sort((a, b) => T[b.k].wt - T[a.k].wt + r() - .5); let bad = false, front = null; if (r() < .7) { const i = O.findIndex(q => T[q.k].tender && fits(q)); if (i >= 0) { front = O.splice(i, 1)[0]; front.side = 0; } }
    for (const q of O) { const host = T[q.k].d ? B.L.find(p => T[p.k].d === T[q.k].d - 1 && !p.full && !p.side && B.free(p)) : null; if (host) { host.full = 1; P.push([q.i, 0, Math.round(host.x + 4)]); continue; } const w = B.size(q, 0)[0], X = [0, W - w]; for (const p of B.L) X.push(p.x + p.w, p.x - w, p.x + p.w / 2 - w / 2); let b = null; for (const x of X) { if (x < -.5 || x > W - w + .5) continue; const z = { ...q }; if (!B.add(z, x)) continue; const c = B.cost(str) * 10 + B.high() * .12 + r() * 2; if (!b || c < b[0]) b = [c, z.x]; B.take(z); } if (!b) { bad = true; break; } B.add(q, b[1]); P.push([q.i, q.side, Math.round(q.x)]); }
    if (bad || B.high() > HIGH - 8) continue; let strap = null; if (B.cost(str)) { strap = B.strap = B.spot(); B.settle(); if (B.cost(str)) continue; } else if (need) continue; return { W, P, strap, front: front ? front.i : null }; } return null;
}

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level), who = LOADS && LOADS[o.who] ? o.who : 'neighbor'; this.t = 0; this.ev = []; this.over = false; this.phase = 'load'; this.bumps = lv > 1 ? 2 : 1; this.seat = null; this.off = 0; this.moves = 0;
    const Z = o.load || r.pick(LOADS[who][first ? 'f' : lv]); this.plan = Z.P; this.first1 = Z.front; this.strapAt = Z.strap; this.small = Z.W === SMALL[1]; const B = this.small ? SMALL : BIG; this.x0 = B[0]; this.bed = new Bed(B[1]); this.G = Z.L.map(([k, say], i) => ({ i, k, say, lab: who === 'dez', side: 0, at: 'lawn' })); this.mix = r.mix(this.G.map(q => q.i));
  }
  fits(q) { return fits({ ...q, side: 0 }, this.bed); }
  say(k, ...a) { this.ev.push([k, ...a]); }
  // the drum a drum is in, all the way out
  root(q) { while (q.host) q = q.host; return q; }
  lawn() { return this.G.filter(q => q.at === 'lawn' || (q.host && this.root(q).at === 'lawn')); }
  // a smaller drum over the next one up, with nothing on it, goes inside
  host(q, x) { const d = T[q.k].d; if (!d || q.full) return null; const w = this.bed.size(q, 0)[0], c = x + w / 2; return this.G.find(p => { if (T[p.k].d !== d - 1 || p.side || p.full || p === q) return false; const o = this.root(p); return o.at === 'truck' && c > o.x + 1 && c < o.x + o.w - 1 && this.bed.free(o); }) || null; }
  // what would happen if you let go here. Nothing is changed by asking
  try(q, x) { const h = this.host(q, x); if (h) { const o = this.root(h); return { host: h, x: o.x + o.w / 2 - this.bed.size(q, 0)[0] / 2, y: o.y + o.h - 5, st: 2, flat: [], w: this.bed.size(q, 0)[0], h: this.bed.size(q, 0)[1] }; } const was = this.bed.L.filter(p => p.sq), z = { ...q }; if (!this.bed.add(z, x)) return null; const R = { x: z.x, y: z.y, w: z.w, h: z.h, st: z.st, flat: this.bed.L.filter(p => p !== z && p.sq && !was.includes(p)), high: z.y + z.h > HIGH }; this.bed.take(z); return R; }
  grab(q) { if (this.phase !== 'load') return false; if (q.at === 'truck') { if (!this.bed.free(q)) { this.say('stuck', q.i); return false; } this.bed.take(q); } else if (q.at === 'front') this.seat = null; else if (q.at === 'in') { const o = this.root(q); q.host.full = null; o.in -= T[q.k].wt; q.host = null; this.bed.settle(); } q.from = q.at; q.at = 'hand'; this.say('grab', q.i); return true; }
  put(q, x) { const h = this.host(q, x); if (h) { q.at = 'in'; q.host = h; h.full = q; q.side = 0; const o = this.root(h); o.in = (o.in || 0) + T[q.k].wt; this.bed.settle(); this.moves++; this.say('nest', q.i, h.i); return true; } const R = this.try(q, x); if (!R || R.high) { this.drop(q); if (R) this.say('high'); return false; } const was = this.bed.L.filter(p => p.sq); q.at = 'truck'; this.bed.add(q, x); this.moves++; this.say('put', q.i); for (const p of this.bed.L) if (p.sq && !was.includes(p)) this.say('flat', p.i, T[p.k].tender); return true; }
  front(q) { if (q.full || !this.fits(q)) { this.drop(q); this.say('big', q.i); return false; } if (this.seat) { const p = this.seat; this.seat = null; p.at = 'lawn'; this.say('back', p.i); } this.seat = q; q.at = 'front'; q.side = 0; this.moves++; this.say('front', q.i); return true; }
  // the strap. While it's in the hand it already holds what it's over, so you can see what it does
  pull(x) { const B = this.bed, v = x == null || !B.L.length ? null : clamp(x, 1, B.W - 1); if (B.strap === v) return; B.strap = v; B.settle(); }
  tie(x) { this.pull(x); this.moves++; this.say(this.bed.strap == null ? 'loose' : 'tie'); }
  drop(q) { q.at = 'lawn'; this.say('back', q.i); }
  turn(q) { if (q.full) return; if (T[q.k].stay) { this.say('level', q.i); return; } q.side = q.side ? 0 : 1; this.say('turn', q.i); }
  loose(q) { return q.at === 'truck' && q.st < 2; }
  go() { if (this.phase !== 'load' || !this.bed.L.length) return false; const n = this.lawn().length; if (n && this.warned !== this.moves) { this.warned = this.moves; this.say('still', n); return false; } const l = this.bed.L.filter(q => q.st < 2).length; if (l && this.warned !== this.moves) { this.warned = this.moves; this.say('wob', l); return false; } this.phase = 'drive'; this.left = n; this.flat = this.bed.L.filter(q => q.sq && T[q.k].tender).length; this.say('go'); return true; }
  // over a bump. n: the first or the second, and the second is the big one
  bump(n) { const O = this.bed.L.filter(q => q.st < (n === this.bumps ? 2 : 1)); for (const q of O) { this.off++; q.at = 'off'; } this.bed.L = this.bed.L.filter(q => q.at !== 'off'); this.bed.settle(); return O; }
  done() { if (this.phase === 'drive') { this.phase = 'over'; this.over = true; this.say('over'); } }
  step(dt) { this.t += dt; }
  // the top marks are for a load that all stayed on, so the first thing that doesn't costs the most
  score() {
    const N = this.G.length, left = this.phase === 'load' ? this.lawn().length : this.left, off = this.off, flat = this.flat || 0, w = 7 / clamp(N, 4, 7), out = off + left, q = clamp(Math.round(100 - (out ? 15 : 0) - w * (out * 18 + flat * 18)), 0, 100), some = (n, a) => n === 1 ? 'One ' + a : n === 2 ? 'Two ' + a : 'A few ' + a;
    return { mistakes: off + left + flat, q, marks: { off, left, flat, n: N, t: this.t, moves: this.moves }, rows: [['On the truck', `${N - left} of ${N}`], ['Squashed', flat ? some(flat, flat === 1 ? 'thing' : 'things') : 'Nothing'], ['Over the bump' + (this.bumps > 1 ? 's' : ''), off ? some(off, 'hopped out') : left === N ? 'Nothing to lose' : 'It all stayed on']] };
  }
}
