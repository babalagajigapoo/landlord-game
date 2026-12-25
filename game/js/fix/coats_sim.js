// Coat Check: a round at the coat counter at the dance club, without pictures. coats.js draws it and listens to the thumb.
// One long rail of coats that goes round and round, and every hook has a number. Three people at the counter hold up their tickets, and you can take them in any order, so look at who's nearest on the rail.
// Heavy things near the front keep the rail going: furs, the tuba, the door somebody checked. People hand things in, too, and those want an empty hook. And now and then Gary walks off in somebody else's fur.
// level 0 to 3: more people, less patience, and somebody who put two coats back wrong. The same things happen from the first round
import { clamp, dice } from './frame.js';
export const M = 30;      // hooks on the rail
export const WEIGHT = { trench: .1, puffer: .1, parka: .25, leather: .15, pea: .15, rain: .05, denim: .05, wool: .2, fur: .8, ladder: .7, tuba: 1, lamp: .5, door: 1 };
const PLAIN = ['trench', 'puffer', 'parka', 'leather', 'pea', 'rain', 'denim', 'wool'], ODD = ['ladder', 'tuba', 'lamp', 'door'], N = [20, 23, 25, 28], WAIT = [27, 24, 21, 19], END = [70, 76, 80, 84];
export const LOOK = 1.2;      // how long somebody looks at a coat that isn't theirs
const mod = (a, n) => ((a % n) + n) % n;
export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1), L = this.level = clamp(o.level | 0, 0, 3); this.ev = []; this.t = 0; this.over = false; this.n = N[L]; this.left = END[L]; this.p = r.int(0, M - 1); this.v = 0; this.held = false; this.spots = [null, null, null]; this.gap = [.2, 1.1, 2.2]; this.served = 0; this.gone = 0; this.wrong = 0; this.waits = []; this.lost = 0; this.saved = 0; this.id = 0; this.row = 0; this.best = 0;
    let k = r.int(2, 6); this.hooks = Array.from({ length: M }, (_, i) => { k += r.int(1, 3); return { i, num: k, item: null, lock: 0 }; }); const furs = [], kinds = r.mix([...PLAIN, ...PLAIN]);
    for (const h of this.hooks) h.item = { id: ++this.id, k: kinds[h.i % kinds.length], c: r.int(0, 4), num: h.num }; for (const i of r.mix([2, 9, 17, 25].map(i => i + r.int(-1, 1))).slice(0, 3)) { this.hooks[i].item.k = 'fur'; furs.push(this.hooks[i].item); }
    for (const i of r.mix([0, 6, 13, 21]).slice(0, 3)) if (this.hooks[i].item.k !== 'fur') this.hooks[i].item = null; this.furs = furs; if (L > 1) this.muddle();
    // who's coming: mostly for their own coat, a few with something to leave. What's left early gets fetched at the end
    const all = r.mix(this.hooks.filter(h => h.item).map(h => h.item)), fur = all.filter(q => q.k === 'fur'), rest = all.filter(q => q.k !== 'fur'), odd = r.mix(ODD).slice(0, L ? 3 : 2), leave = [odd[0], r.pick(PLAIN), odd[1], ...(L ? [odd[2]] : [])], back = L ? 2 : 1, get = this.n - leave.length - back; this.list = [];
    // the luck of the rail, evened out: from one coat to the next is 4 to 8 hooks, never right next door and never the whole way round
    const G = [], P = { rest, fur }; let at = this.p; for (let i = 0; i < get; i++) { const from = P[i === Math.floor((get - 2) * .7) || i === get - 1 ? 'fur' : 'rest'], hop = q => { const d = mod(this.hookOf(q).i - at, M); return Math.min(d, M - d); }, ok = from.filter(q => hop(q) > 3 && hop(q) < 9), q = ok.length ? ok[0] : from.slice().sort((a, b) => Math.abs(hop(a) - 6) - Math.abs(hop(b) - 6))[0]; from.splice(from.indexOf(q), 1); G.push(q); at = this.hookOf(q).i; } let g = 0; for (let i = 0; i < this.n; i++) { const j = [2, 5, 8, 11].indexOf(i); if (j >= 0 && j < leave.length) this.list.push({ want: null, item: { id: ++this.id, k: leave[j], c: r.int(0, 4), num: 0 } }); else if (i >= this.n - back) this.list.push({ want: 'left' + (i - this.n + back) }); else this.list.push({ want: G[g++] }); }
    this.leftOnes = this.list.filter(q => q.item && ODD.includes(q.item.k)).map(q => q.item); this.came = 0; this.gary = null; this.hand = null; this.garyAt = L ? [this.n * .35 | 0, this.n * .7 | 0] : [this.n * .45 | 0];
  }
  muddle() { const r = this.r, i = r.int(3, 8), a = this.hooks[i], b = this.hooks[i + r.int(4, 9)]; [a.item, b.item] = [b.item, a.item]; }
  say(k, a) { this.ev.push([k, a]); }
  get pats() { return this.spots.filter(q => q); }
  at(d = 0) { return this.hooks[mod(Math.round(this.p) + d, M)]; }
  // how far round to a hook, the short way
  far(h) { let d = mod(h.i - this.p, M); return d > M / 2 ? d - M : d; }
  hookOf(it) { return this.hooks.find(h => h.item === it); }
  // ---------------------------------------------------------------- the thumb. Flick the rail, pull something down, hang something up
  grab() { this.held = true; this.v = 0; } drag(dh) { this.p = mod(this.p - dh, M); } fling(v) { this.held = false; this.v = clamp(-v, -24, 24); if (Math.abs(this.v) > 3) this.say('spin', Math.abs(this.v)); }
  can(h) { return Math.abs(this.far(h)) < 1.45 && Math.abs(this.v) < 3.5 && h.item && h.lock <= 0; }
  pull(h) {
    if (!this.can(h)) { this.say('no', h); return false; } const it = h.item, i = this.spots.findIndex(c => c && c.st === 'wait' && c.want === it); if (i < 0) { h.lock = .8; this.wrong++; this.row = 0; this.say('wrong', { h, it }); return false; }
    const c = this.spots[i]; h.item = null; c.st = 'go'; c.t = 0; c.has = it; this.served++; this.waits.push(c.w); this.row++; this.best = Math.max(this.best, this.row); this.say('gave', { h, it, c, i }); return true;
  }
  // off the hook and in your hand. It's still that hook's coat till it's somebody's: put it down and it goes to whoever it belongs to (the old way), or hand it to somebody yourself
  take(h) { if (!this.can(h)) { this.say('no', h); return false; } this.hand = h; this.say('off', h); return true; }
  drop() { this.hand = null; }
  put() { const h = this.hand; this.hand = null; return h ? this.pull(h) : false; }
  // the wrong person looks at it, and hands it back. It counts the same as any wrong coat
  give(i) { const h = this.hand, c = this.spots[i]; this.hand = null; if (!h) return false; if (!c || c.st !== 'wait') return false; if (c.want === h.item) return this.pull(h); h.lock = LOOK + .25; h.away = LOOK; c.look = { it: h.item, t: 0 }; this.wrong++; this.row = 0; this.say('notmine', { h, it: h.item, c, i }); return false; }
  hang(i) {
    const c = this.spots[i]; if (!c || c.st !== 'wait' || !c.item) return false; const h = [0, -1, 1].map(d => this.at(d)).filter(h => !h.item && Math.abs(this.far(h)) < 1.45).sort((a, b) => Math.abs(this.far(a)) - Math.abs(this.far(b)))[0]; if (!h || Math.abs(this.v) > 3.5) { this.say('taken', i); return false; } h.item = c.item; c.item.num = h.num; h.lock = .3; c.item = null; c.st = 'go'; c.t = 0; this.served++; this.waits.push(c.w); this.row++; this.best = Math.max(this.best, this.row); this.say('hung', { h, c, i }); return true;
  }
  stop() { const g = this.gary; if (!g || g.st !== 'walk') return false; g.st = 'back'; g.t = 0; this.saved++; const h = g.h.item ? this.hooks.find(h => !h.item) : g.h; if (h) { h.item = g.it; h.lock = .5; } this.say('stopped', { h, it: g.it, x: g.x }); return true; }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; this.left -= dt; for (const h of this.hooks) { if (h.lock > 0) h.lock -= dt; if (h.away > 0) h.away -= dt; } this.rail(dt); this.people(dt); this.garys(dt); if (this.left < 14 && !this.late) { this.late = 1; this.say('late'); } if (this.left <= 0 || (this.came >= this.n && !this.pats.length && !this.gary)) { this.over = true; this.say('end'); }
  }
  rail(dt) {
    let w = 0; for (let d = -2; d <= 2; d++) { const h = this.at(d); if (h.item) w += WEIGHT[h.item.k] * (d ? .5 : 1); } this.w = clamp(w / 1.6, 0, 1); if (this.held) return; const was = Math.round(this.p), v = Math.abs(this.v); this.v *= Math.exp(-(2.3 - 1.25 * this.w) * dt); if (v < 2.1) { const d = Math.round(this.p) - this.p; this.v += (d * 70 - this.v * (10 - 5.5 * this.w)) * dt; } this.p = mod(this.p + this.v * dt, M); const now = Math.round(this.p); if (now !== was && v > .8) this.say('tick', v);
  }
  people(dt) {
    for (let i = 0; i < 3; i++) { const c = this.spots[i]; if (!c) { this.gap[i] -= dt; if (this.gap[i] <= 0 && this.came < this.n) this.enter(i); continue; } c.t += dt; if (c.look && (c.look.t += dt) > LOOK) c.look = null; if (c.st === 'come' && c.t > .8) { c.st = 'wait'; c.t = 0; this.say('here', c); } if (c.st === 'wait') { c.w += dt; if (c.w > WAIT[this.level]) { c.st = 'cross'; c.t = 0; this.gone++; this.row = 0; this.say('cross', { c, i }); } } if ((c.st === 'go' || c.st === 'cross') && c.t > 1.1) { this.spots[i] = null; this.gap[i] = this.r.span(.3, 1.1); } }
  }
  enter(i) {
    let q = this.list[this.came], c = { id: this.came, i, st: 'come', t: 0, w: 0, item: q.item || null, want: q.want || null }; if (typeof q.want === 'string') { const it = this.leftOnes[+q.want.slice(4)]; c.want = it && this.hookOf(it) ? it : (this.hooks.map(h => h.item).find(x => x && x.k !== 'fur' && !this.list.some(l => l.want === x)) || null); } if (c.want && !this.hookOf(c.want)) { if (this.gary && this.gary.it === c.want) { this.gap[i] = .5; return; } if (!this.taken || !this.taken.includes(c.want)) c.want = this.hooks.map(h => h.item).find(x => x && !this.list.some(l => l.want === x)) || c.want; } this.came++; if (!c.want && !c.item) return; this.spots[i] = c; this.say('enter', c); if (this.garyAt.includes(this.came)) this.garyDue = 1.2;
  }
  garys(dt) {
    if (this.garyDue > 0) { this.garyDue -= dt; if (this.garyDue <= 0) { const wanted = this.pats.map(c => c.want), h = this.hooks.find(h => h.item && h !== this.hand && !(h.away > 0) && h.item.k === 'fur' && !wanted.includes(h.item) && this.list.slice(this.came).some(l => l.want === h.item)) || this.hooks.find(h => h.item && h !== this.hand && !(h.away > 0) && h.item.k === 'fur' && !wanted.includes(h.item)); if (h) { const it = h.item; h.item = null; this.gary = { st: 'walk', t: 0, x: -10, h, it }; this.say('gary', this.gary); } } }
    const g = this.gary; if (!g) return; g.t += dt; if (g.st === 'walk') { g.x += (14.5 + this.level * 1.7) * dt; if (g.x > 121) { this.lost++; (this.taken = this.taken || []).push(g.it); this.gary = null; this.row = 0; this.say('fur', g); const q = this.list.slice(this.came).find(l => l.want === g.it); if (q) q.want = this.hooks.map(h => h.item).find(x => x && !this.list.some(l => l.want === x) && !this.pats.some(c => c.want === x)); } } else { if (g.t > .9) g.x -= 40 * dt; if (g.x < -14) this.gary = null; }
  }
  // ---------------------------------------------------------------- how it went
  score() {
    const s = this.served, n = this.n, avg = this.waits.reduce((a, b) => a + b, 0) / Math.max(1, s), W = WAIT[this.level], quick = s ? clamp(1 - (avg - 3) / (W * .36), 0, 1) * s / n : 0, q = 76 * Math.pow(s / n, 1.7) + 24 * quick - 2.5 * this.wrong - 7 * this.lost;
    return { q: Math.round(clamp(q, 0, 100)), mistakes: this.gone + this.lost, served: s, n, wrong: this.wrong, lost: this.lost, avg, rows: [['People looked after', s + ' of ' + n], ['How long they waited', s ? Math.round(avg) + ' seconds' : 'All night'], ['Wrong coats', '' + this.wrong], ['Furs Gary went home in', this.lost ? '' + this.lost : 'None']] };
  }
}
