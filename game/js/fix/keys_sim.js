// The Key Ring, the game itself with no pictures: forty things on a ring, what the lock shows, what whoever is waiting remembers, what a wrong key tells you, the score.
// A key is { hole, metal, head, t: [tip, middle, last] }, teeth 1 short, 2 middling, 3 long. The lock is the same.
//   the wrong hole: it won't go in.   a tooth that's too long: it goes in that far and stops.   none too long, one too short: it goes all the way in and turns a little, further the more teeth are right
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('keys', 'assets/fix/keys');
export const HOLES = ['old', 'flat', 'tube'], METALS = ['brass', 'steel', 'iron'], HEADS = ['round', 'square', 'clover', 'heart'], JOKES = ['opener', 'whistle', 'spoon', 'mitten'], N = 40;
// borrowed: the ring as it came. own: like metals hang together. good: sorted by what they go into as well, and a small light that shows the first tooth
export const HAND = [{ sort: 0, light: 0 }, { sort: 1, light: 0 }, { sort: 2, light: 1 }];
export function tryKey(k, L) { if (k.joke || k.hole !== L.hole) return 'no'; for (let i = 0; i < 3; i++) if (k.t[i] > L.t[i]) return 'stuck' + i; const n = k.t.filter((v, i) => v === L.t[i]).length; return n === 3 ? 'open' : 'turn' + n; }
const same = (a, b) => a.hole === b.hole && a.t.join() === b.t.join();
// how many tries it takes at the very worst if you think, the last one being the right key for sure. More than lim: lim + 1
export function depth(C, pool, lim) {
  if (C.length <= 1) return 1; if (lim <= 1) return lim + 1; let best = lim + 1;
  for (const k of pool) { const g = {}; for (const c of C) (g[tryKey(k, c)] = g[tryKey(k, c)] || []).push(c); const G = Object.entries(g); if (G.length === 1 && G[0][0] !== 'open') continue; let w = 1; for (const [o, S] of G) { if (o === 'open') continue; w = Math.max(w, 1 + depth(S, S, best - 2)); if (w >= best) break; } if (w < best) best = w; if (best <= 2) break; }
  return best;
}
const T3 = []; for (let a = 1; a < 4; a++) for (let b = 1; b < 4; b++) for (let c = 1; c < 4; c++) T3.push([a, b, c]);

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed); this.kit = o.kit; this.hand = HAND[o.kit]; this.level = o.level == null ? 2 : o.level; this.t = 0; this.ev = []; this.over = false; this.tries = 0; this.silly = 0; this.log = []; this.open = false; this.first = !!o.first; this.n = this.first ? 14 : N; this.cant = [new Set(), new Set(), new Set()];
    const lv = this.first ? 0 : Math.min(2, this.level); for (let g = 0; g < 200; g++) if (this.make(r, lv)) break;
    if (this.hand.light) for (let v = 1; v < 4; v++) if (v !== this.lock.t[0]) this.cant[0].add(v);
  }
  make(r, lv) {
    const L = { hole: r.int(0, 2), metal: r.int(0, 2), head: r.int(0, 3), t: r.pick(T3) }, K = [L], want = this.first ? 3 : [6, 7, 8][lv], add = q => { if (same(q, L) || K.some(k => same(k, q) && k.metal === q.metal && k.head === q.head)) return false; K.push(q); return true; };
    const C = [L], far = t => t.reduce((a, v, i) => a + Math.abs(v - L.t[i]), 0) * .5 + r() * 1.6, near = T3.filter(t => t.join() !== L.t.join()).map(t => [far(t), t]).sort((a, b) => b[0] - a[0]).map(q => q[1]);      // twins first: the ones that look most like it are the ones that hang there
    while (C.length < want && near.length) { const q = { hole: L.hole, metal: L.metal, head: L.head, t: near.pop() }; if (add(q)) C.push(q); }
    // what they remember. 0: what the top looked like. 1: it was one of two tops. 2: which tops it wasn't
    const kind = lv === 0 ? 'was' : r.pick(lv === 1 ? ['either', 'was'] : ['either', 'wasnt', 'tip']), others = r.mix([0, 1, 2, 3].filter(h => h !== L.head)); this.clue = kind === 'was' ? { kind, heads: [L.head] } : kind === 'either' ? { kind, heads: r.mix([L.head, others[0]]) } : kind === 'wasnt' ? { kind, heads: others.slice(0, 2) } : { kind, tip: L.t[0] };
    for (const h of others) { let n = this.first ? 1 : r.int(3, 4); while (n > 0 && near.length) { if (add({ hole: L.hole, metal: L.metal, head: h, t: near.pop() })) n--; } }      // looks right for the lock, wrong top
    const N = this.n, P = this.fits(K, L); this.par = depth(P, P, 4); if (P.length < 3 || this.par < 2 || this.par > 3) return false;
    let g = 0; while (K.length < N - 2 && g++ < 900) { const q = { hole: r.int(0, 2), metal: r.int(0, 2), head: r.int(0, 3), t: r.pick(T3) }; if (q.hole === L.hole && q.metal === L.metal || q.hole === L.hole && K.filter(k => k.hole === L.hole).length > 18) continue; add(q); } if (K.length < N - 2) return false;
    this.joke = r.mix(JOKES).slice(0, 2); for (const j of this.joke) K.push({ joke: j, hole: -1, metal: -1, head: -1, t: [0, 0, 0] });
    let A = r.mix(K); if (this.hand.sort) A.sort((a, b) => this.hand.sort === 2 ? a.hole - b.hole || a.metal - b.metal : a.metal - b.metal); const s = r.int(0, N - 1); A = A.slice(s).concat(A.slice(0, s)); A.forEach((k, i) => { k.i = i; k.used = null; }); this.keys = A; this.lock = { hole: L.hole, metal: L.metal, t: L.t.slice() }; this.right = A.indexOf(L); this.head = L.head; this.start = this.right; while (Math.min((this.start - this.right + N) % N, (this.right - this.start + N) % N) < (this.first ? 3 : 8)) this.start = r.int(0, N - 1); return true;
  }
  say(...e) { this.ev.push(e); }
  // the keys it could still be, from what the lock shows, what they said and what every try told you
  hears(k) { const c = this.clue; return c.kind === 'tip' ? k.t[0] === c.tip : c.kind === 'wasnt' ? !c.heads.includes(k.head) : c.heads.includes(k.head); }
  fits(K, L) { return K.filter(k => !k.joke && k.hole === L.hole && k.metal === L.metal && this.hears(k)); }
  could(k) { return !k.joke && !k.used && k.hole === this.lock.hole && k.metal === this.lock.metal && this.hears(k) && this.tells(k); }
  tells(k) { return k.t.every((v, i) => !this.cant[i].has(v)) && this.log.every(([q, o]) => tryKey(q, k) === o); }
  // a key went as far as it goes. Returns what happened
  attempt(i) {
    const k = this.keys[i]; if (this.over || this.open || k.used) return null; const o = tryKey(k, this.lock), dumb = k.joke || k.hole !== this.lock.hole || k.metal !== this.lock.metal || !this.hears(k) || !this.tells(k); this.tries++; if (dumb) this.silly++; k.used = o; if (o !== 'no') this.log.push([k, o]);
    if (o.startsWith('stuck')) { const n = +o[5]; for (let v = k.t[n]; v < 4; v++) this.cant[n].add(v); for (let j = 0; j < n; j++) for (let v = 1; v < k.t[j]; v++) this.cant[j].add(v); } else if (o.startsWith('turn')) for (let j = 0; j < 3; j++) for (let v = 1; v < k.t[j]; v++) this.cant[j].add(v);
    if (o === 'open') this.open = true; this.say('tried', i, o, this.tries); return o;
  }
  opened() { if (this.open && !this.over) { this.over = true; this.say('over'); } }
  leave() { if (!this.over) { this.over = true; this.gave = true; this.say('over'); } }
  step(dt) { this.t += dt; }
  score() {
    const extra = Math.max(0, this.tries - this.par), q = clamp(Math.round(100 - (this.tries === this.par ? 6 : 0) - (extra ? 6 + extra * 12 : 0) - this.silly * 17), 0, 100)      // thinking always gets you there in par tries, and often sooner
    const w = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][this.tries] || String(this.tries);
    return { mistakes: extra + this.silly + (this.gave ? 1 : 0), q: this.gave ? Math.min(q, 20) : q, tries: this.tries, marks: { tries: this.tries, silly: this.silly }, rows: [['Keys tried', w], ["Couldn't have been it", this.silly ? String(this.silly) : 'None'], ['Still on the ring', this.gave ? 'All of them' : String(this.n - this.tries)]] };
  }
}
