// Paper or Paper: bagging at the corner store, without pictures. bag.js draws it and listens to the thumb.
// Everything's a box with a weight. What rests on a soft thing adds up, and too much of it squashes it. What's in a bag adds up too: it sags first, it strains, and if you hand it over like that
// it goes by the door. hover() says exactly what a drop would do, so nothing that happens is ever a surprise.
// level 0 one bag, 1 a second bag, 2 an umbrella and a rake, 3 Feather's oranges too. help: one customer
import { clamp, dice } from './frame.js';
import { line } from './words_shift.js';
export const BW = 44, BH = 46, SAG = 10, LIMIT = 14, FULL = 24;      // the bag: how wide and high inside, when it starts to sag, when it's too much, how many oranges reach the rim
// w, h: the size of the picture. wt: how heavy. soft: how much can rest on it
export const KIND = {
  beans: { w: 9, h: 11, wt: 2 }, corn: { w: 9, h: 11, wt: 2 }, catfood: { w: 8, h: 5, wt: .8 }, milk: { w: 13, h: 18, wt: 4 }, juice: { w: 9, h: 19, wt: 3 }, melon: { w: 18, h: 16, wt: 5, round: 1 }, potatoes: { w: 17, h: 17, wt: 5 }, soil: { w: 24, h: 16, wt: 5.5 }, dogfood: { w: 17, h: 20, wt: 5 },
  flour: { w: 12, h: 16, wt: 3, soft: 8 }, icecream: { w: 13, h: 12, wt: 2 }, peas: { w: 15, h: 10, wt: 1.5 }, cereal: { w: 13, h: 18, wt: 1.4, soft: 3 }, tea: { w: 10, h: 8, wt: .6, soft: 4 }, stamps: { w: 8, h: 6, wt: .1 }, lemon: { w: 7, h: 7, wt: .4, round: 1 },
  bananas: { w: 17, h: 10, wt: 1.2, soft: 1.6, round: 1 }, tomatoes: { w: 16, h: 9, wt: 1.2, soft: 1.05 }, bulb: { w: 9, h: 10, wt: .4, soft: 1.05 }, eggs: { w: 23, h: 10, wt: 1.2, soft: 1.05 }, bread: { w: 22, h: 12, wt: 1, soft: 1.05 }, chips: { w: 14, h: 16, wt: .4, soft: .9 },
  umbrella: { w: 9, h: 46, wt: 1.2, tall: 1, point: 1 }, rake: { w: 4, h: 58, wt: 2, tall: 1 }, oranges: { w: 27, h: 18, wt: 2.5, n: 5 },
};
export const isSoft = k => KIND[k].soft < 1.2;
const REAL = ['hannah', 'alexis', 'pablo', 'dez'];
// who comes in, and what they always buy. The rest is made up on the day
const WHO = {
  roni: ['catfood', 'catfood', 'catfood', 'bulb', 'eggs'], dot: ['milk', 'bread', 'tea'], gerald: ['tea', 'stamps', 'eggs'], lonnie: ['beans', 'chips', 'bread'], feather: [], neighbor: ['milk'],
  hannah: ['soil', 'soil', 'tea', 'lemon'], alexis: ['milk', 'bread', 'bananas'], pablo: ['milk', 'icecream', 'peas', 'bread'], dez: ['dogfood', 'milk', 'bread', 'bananas', 'cereal'],
};
const HEAVY = ['beans', 'corn', 'juice', 'melon', 'potatoes', 'milk', 'flour'], MID = ['cereal', 'peas', 'icecream', 'catfood', 'tea', 'lemon', 'beans', 'corn'], SOFT = ['eggs', 'bread', 'chips', 'tomatoes', 'bananas', 'bulb'];
const PER = [1.4, 1.22, 1.47, 1.36], EXTRA = [2, 1, 1, 1], CLOSE = 120;

// what's resting on everything in a bag. Each thing passes its weight down to whatever's under it, shared by how much of it is over each
const under = (t, L) => L.filter(o => o !== t && Math.abs(o.y + o.h - t.y) < .01 && Math.min(o.x + o.w, t.x + t.w) - Math.max(o.x, t.x) > 1);
export function loads(L) { const on = new Map(L.map(t => [t, 0])); for (const t of [...L].sort((a, b) => b.y - a.y)) { const U = under(t, L), ov = U.map(o => Math.min(o.x + o.w, t.x + t.w) - Math.max(o.x, t.x)), all = ov.reduce((a, b) => a + b, 0); U.forEach((o, i) => { on.set(o, on.get(o) + (t.wt + on.get(t)) * ov[i] / all + (t.point ? 9 : 0)); }); } return on; }

// its middle has something flat under it, or it's held up on both sides
const steady = (L, x, w, y) => { const U = L.filter(o => Math.abs(o.y + o.h - y) < .01 && Math.min(o.x + o.w, x + w) - Math.max(o.x, x) > 1), m = x + w / 2; return U.some(o => !KIND[o.kind].round && o.x <= m && o.x + o.w >= m) || U.some(o => o.x < m) && U.some(o => o.x > m); };

export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1); this.level = clamp(o.level | 0, 0, 3); this.help = !!o.help; this.ev = []; this.t = 0; this.over = false; this.k = -1; this.ph = 'gap'; this.phT = .5; this.hand = null; this.id = 0; this.log = []; this.closed = false; this.belt = []; this.bags = [null, null]; this.cur = null; this.waste = 0;
    this.line = this.plan(r); this.n = this.line.length;
  }
  say(k, a) { this.ev.push([k, a]); }
  // ---------------------------------------------------------------- who's in line today
  plan(r) {
    const L = this.level, made = r.mix(['roni', 'dot', 'gerald', 'lonnie', 'neighbor']), out = []; if (this.help) return [this.load(L > 2 && r() < .4 ? 'feather' : r.pick(L ? ['neighbor', 'lonnie', 'neighbor'] : ['neighbor', 'lonnie', 'dot']), r, L === 2 ? r.pick(['umbrella', 'rake']) : null)];
    const n = [6, 6, 6, 5][L], ids = made.slice(0, L > 2 ? 3 : 5), real = r.pick(L ? REAL : REAL.slice(1)); if (L > 2 && !ids.includes('neighbor')) ids[r.int(0, 2)] = 'neighbor'; ids.splice(r.int(1, ids.length - 1), 0, r() < .7 ? real : 'neighbor'); if (L > 2) ids.push('feather');
    const odd = L === 2 ? ['umbrella', 'rake'] : L > 2 ? [r.pick(['umbrella', 'rake'])] : [], who = r.mix(ids.map((id, i) => i).filter(i => !REAL.includes(ids[i]) && !['feather', 'dot'].includes(ids[i]))).slice(0, odd.length).sort(); ids.forEach((id, i) => { const k = who.indexOf(i); out.push(this.load(id, r, k >= 0 ? odd[k] : null)); }); return out;
  }
  load(id, r, odd) {
    const L = this.level, real = REAL.includes(id), max = id === 'dot' ? 16 : [12, 24, 25, 25][L]; if (id === 'feather') return { id, real, items: Array(8).fill('oranges'), need: 2, odd: null };
    for (let go = 0; go < 200; go++) {
      const I = [...WHO[id]], want = id === 'gerald' ? 3 : id === 'roni' ? 5 : (id === 'dot' ? [6, 6, 7, 7][L] : this.help ? [7, 8, 8, 9][L] : [6, 8, 9, 10][L]) + (go > 120 ? -2 : go > 60 ? -1 : 0) + r.int(0, 1) - (odd ? 1 : 0); if (!L && id === 'dez') I.pop(); while (I.length < want) { const s = I.filter(isSoft).length, h = I.filter(k => KIND[k].wt >= 3).length; I.push(r.pick(s < [1, 2, 3, 3][L] ? SOFT : h < (L ? 3 : 1) ? HEAVY : r() < .5 ? MID : r() < .5 ? HEAVY : SOFT)); } if (odd) I.push(odd);
      const wt = I.reduce((a, k) => a + KIND[k].wt, 0); if (wt > max || (L && !this.help && I.length > 7 && go < 150 && wt < [0, 17, 19, 20][L]) || I.filter(k => k === 'eggs').length > 1) continue; const need = id === 'dot' || solve(I, 1, id === 'dot' ? 22 : 13) ? 1 : L && solve(I, 2, 13) ? 2 : 0; if (!need) continue;
      // the soft things come up the belt early, and take up room on it: park them now, beside where the heavy ones will go, or leave them and see less of what's coming
      const lean = [.8, .5, .42, .4][L], M = I.map(k => [k, KIND[k].tall ? .3 + r() * .7 : r() * (isSoft(k) || k === 'bananas' ? lean : 1)]).sort((a, b) => a[1] - b[1]).map(q => q[0]);
      return { id, real, items: M, need, odd: odd || null };
    }
    return { id, real, items: ['beans', 'corn', 'eggs', 'tea'], need: 1, odd: null };
  }
  thing(kind) { const K = KIND[kind]; return { id: ++this.id, kind, w: K.w, h: K.h, wt: K.wt, soft: K.soft || 99, tall: K.tall, point: K.point, n: K.n || 1, x: 0, y: 0, on: 'belt', beep: false, bad: false }; }
  newBag(i) { return { i, L: [], or: 0, limit: i === 0 && this.cur && this.cur.id === 'dot' ? 22 : LIMIT, cloth: i === 0 && !!this.cur && this.cur.id === 'dot', t: 0, creak: 0 }; }
  weight(b, t) { return b.L.reduce((a, q) => a + q.wt, 0) + b.or * .5 + (t && !b.L.includes(t) ? t.wt : 0); }
  sag(b, t) { const w = this.weight(b, t), s = b.limit - (LIMIT - SAG); return clamp((w - s) / (LIMIT - SAG), 0, 1.6); }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; this.phT -= dt; const c = this.cur; for (const b of this.bags) if (b) b.t += dt;
    if (this.ph === 'gap' && this.phT <= 0) { if (++this.k >= this.line.length || this.closed) return this.finish(); this.next(); }
    else if (this.ph === 'come' && this.phT <= 0) { this.ph = 'bag'; this.say('ready'); }
    else if (this.ph === 'bag') {
      if (this.hand || c.first) c.t += dt; else if (c.t > 0) c.t += dt; else if ((c.idle = (c.idle || 0) + dt) > 3) c.first = true;
      const u = c.t / c.par; if (!c.real && u > .75 && !c.slow) { c.slow = 1; this.say('slow'); } const nx = this.line[this.k + 1]; if (!c.real && u > 1.75 && !c.quit && nx && !nx.real && !nx.gone) { c.quit = 1; nx.gone = true; this.log.push({ id: nx.id, walked: true }); this.say('walked', nx.id); }
      this.look(dt); if (this.t > CLOSE && !this.closed && !this.help) { this.closed = true; this.say('closing'); } if (!this.belt.length && !this.hand) { c.done = (c.done || 0) + dt; if (c.done > .75) this.give(); } else { c.done = 0; if (c.t > c.par * 2 + 6) { this.say('baek'); this.letgo(); c.left = this.belt.length; this.belt = []; this.give(); } }
    } else if (this.ph === 'give' && this.phT <= 0) { this.bags = [null, null]; this.ph = 'gap'; this.phT = .15; }
  }
  // is there anywhere at all for anything that's left? Looked at twice a second, while your hand's empty
  look(dt) {
    const c = this.cur; if (c.stuck) c.jam += dt; if (this.hand || !this.belt.length || (this.lookT = (this.lookT || 0) - dt) > 0) return; this.lookT = .4; const B = this.bags.filter(b => b), can = this.belt.some(t => B.some(b => { for (let x = t.w / 2; x <= BW - t.w / 2 + 1; x += 2) { const h = this.hover(b, x, t, 1); if (h.fit && !h.crush.length && !h.heavy && !h.spill) return true; } return false; }));
    if (can || !c.stuck) { c.stuck = !can; c.jam = 0; return; } if (!this.bags[1]) { if (c.jam >= (this.level ? 6 : 1.5)) { this.bags[1] = this.newBag(1); c.helped = true; c.stuck = false; this.say('baekbag'); } } else if (c.jam >= 6) { this.say('baek'); c.left = this.belt.length; this.belt = []; }
  }
  next() {
    while (this.line[this.k] && this.line[this.k].gone) this.k++; const c = this.line[this.k]; if (!c) return this.finish(); this.cur = c; const n = c.items.length; Object.assign(c, { t: 0, par: EXTRA[this.level] + (this.help ? 1.75 : PER[this.level]) * n, crush: [], miss: 0, burst: 0, roll: 0, candy: 0, extra: 0 });
    this.belt = c.items.map(k => this.thing(k)); this.belt.forEach((t, i) => { t.i = i; }); this.bags = [this.newBag(0), null]; this.ph = 'come'; this.phT = .7; this.log.push(c); this.say('next', c.id);
  }
  finish() { this.over = true; this.say('end'); }
  // ---------------------------------------------------------------- picking up, beeping, putting down
  // only something with nothing on it comes back out of a bag
  free(t) { const b = this.bags[t.on]; return !b || !b.L.some(o => under(o, b.L).includes(t)); }
  grab(t) { if (this.ph !== 'bag' || this.hand) return false; if (t.on === 'belt') { t.was = this.belt.indexOf(t); this.belt.splice(t.was, 1); } else { if (!this.free(t)) return false; const b = this.bags[t.on]; b.L.splice(b.L.indexOf(t), 1); t.was = -1; } t.from = t.on; t.on = 'hand'; this.hand = t; this.cur.first = true; this.say('grab', t); return true; }
  grabOranges(b) { if (this.ph !== 'bag' || this.hand || !b.or) return null; const t = this.thing('oranges'); t.n = Math.min(5, b.or); t.wt = t.n * .5; b.or -= t.n; t.beep = true; t.from = b.i; t.on = 'hand'; this.hand = t; this.say('grab', t); return t; }
  beep() { const t = this.hand; if (!t || t.beep) return; t.beep = true; this.cur.beeps = (this.cur.beeps || 0) + 1; this.say('beep', t); }
  openBag() { if (this.level < 1 || this.bags[1] || this.ph !== 'bag') return false; this.bags[1] = this.newBag(1); this.say('open'); return true; }
  // what would happen if it was let go here: { x, y, fit, crush: [things], heavy, spill }
  hover(b, cx, t = this.hand, snap = 5) {
    if (!b || !t) return null; const heavy = this.weight(b, t) > b.limit + .001; if (t.kind === 'oranges') { const spill = Math.max(0, b.or + t.n - FULL); return { x: clamp(cx - 13, 0, BW - 27), y: 0, fit: !b.L.length, crush: [], heavy, spill }; } if (b.or) return { x: 0, y: 0, fit: false, crush: [], heavy, spill: 0 };
    const land = x => { let y = 0; for (const o of b.L) if (Math.min(o.x + o.w, x + t.w) - Math.max(o.x, x) > 1) y = Math.max(y, o.y + o.h); return y; }; const x0 = clamp(Math.round(cx - t.w / 2), 0, BW - t.w); let best = null, bs = 1e9;
    for (let d = -snap; d <= snap; d++) { const x = x0 + d; if (x < 0 || x > BW - t.w) continue; const y = land(x), s = y + Math.abs(d) * .9 + (y + t.h > BH + 4 && !t.tall ? 99 : 0) + (y && !steady(b.L, x, t.w, y) ? 7 : 0); if (s < bs) { bs = s; best = { x, y }; } }
    const fit = t.tall ? best.y <= BH - 10 : best.y + t.h <= BH + 4, g = Object.assign({}, t, best), L = [...b.L, g], on = loads(L); return { x: best.x, y: best.y, fit, crush: L.filter(o => !o.bad && on.get(o) > o.soft).map(o => o === g ? t : o), heavy, spill: 0 };
  }
  back() { const t = this.hand; this.hand = null; if (!t) return; if (t.kind === 'oranges' && t.from !== 'belt') { this.bags[t.from].or += t.n; } else { t.on = 'belt'; this.belt.splice(t.was >= 0 ? Math.min(t.was, this.belt.length) : 0, 0, t); } this.say('back', t); }
  letgo() { if (this.hand) this.back(); }
  drop(b, cx, snap) {
    const t = this.hand, c = this.cur, h = this.hover(b, cx, t, snap); if (!h || !h.fit) { if (h) this.say('nofit', t); this.back(); return false; } if (c.real && (h.crush.length || h.heavy)) { this.say(h.heavy ? 'toomuch' : 'notthere', t); this.back(); return false; }      // for the real people nothing goes wrong: it comes back to you instead
    this.hand = null; if (!t.beep) { if (c.real) { t.beep = true; this.say('beep', t); } else { c.miss++; t.missed = true; } } c.put = (c.put || 0) + 1; const late = t.missed && !t.told;
    if (t.kind === 'oranges') { const keep = t.n - h.spill; b.or += keep; c.roll += h.spill; t.on = b.i; this.say('land', { t, b, y: 0, or: keep }); if (h.spill) this.say('roll', { n: h.spill, b }); }
    else { t.on = b.i; t.x = h.x; t.y = h.y; b.L.push(t); this.say('land', { t, b, y: h.y }); for (const o of h.crush) { o.bad = true; c.crush.push({ kind: o.kind, by: o === t ? null : t.kind }); this.say('crush', { t: o, by: t }); } }
    if (late) { t.told = 1; this.say('nobeep', t); } const s = this.sag(b), lv = s > 1 ? 3 : s > .5 ? 2 : s > 0 ? 1 : 0; if (lv > b.creak) this.say('creak', { b, lv }); b.creak = lv; return true;
  }
  loseOne() { const t = this.hand; if (!t || t.kind !== 'oranges' || t.n < 2 || this.cur.real) return; t.n--; t.wt = t.n * .5; this.cur.roll++; this.say('rolled', t); }      // one hops out of a handful that's shaken about
  knock() { this.cur.candy++; this.say('candy'); }
  give() {
    const c = this.cur, B = this.bags.filter(b => b && (b.L.length || b.or)); c.bags = B.length; c.empty = this.bags.filter(b => b && !b.L.length && !b.or).length; for (const b of B) if (this.weight(b) > b.limit + .001) { c.burst++; b.burst = true; } const light = B.length > c.need && !c.helped && B.find(b => b.L.length === 1 && b.L[0].wt < 1.3); if (light) { c.extra = 1; c.lemon = light.L[0].kind === 'lemon'; } c.good = this.mark(c) > .93; this.ph = 'give'; this.phT = this.help ? 1.5 : 1.7; c.gave = true; this.say('give', c);
  }
  // ---------------------------------------------------------------- how it went
  mark(c) {
    if (c.walked || !c.gave && !c.bags) return 0; let g = 1; for (const q of c.crush) g -= q.kind === 'eggs' ? .55 : .45; g -= Math.min(.5, c.miss * .25) + c.burst * .5 + c.extra * .15 + Math.min(.35, c.roll * .09) + Math.min(.25, c.candy * .13) + (c.real ? 0 : Math.min(.45, (c.left || 0) * .15)); if (!c.real) g -= .45 * clamp((c.t / c.par - 1) / .7, 0, 1); return clamp(g, 0, 1);
  }
  score() {
    const L = this.log, S = L.filter(c => c.gave), sum = f => S.reduce((a, c) => a + f(c), 0), gone = L.filter(c => c.walked).length, unserved = Math.max(0, this.n - S.length - gone), tried = this.help && sum(c => c.put || 0) > 1, q = (tried ? 12 : 0) + (tried ? 88 : 100) * S.reduce((a, c) => a + this.mark(c), 0) / Math.max(1, this.n), crush = S.flatMap(c => c.crush), eggs = crush.filter(k => k.kind === 'eggs').length, other = crush.length - eggs, miss = sum(c => c.miss), burst = sum(c => c.burst), extra = sum(c => c.extra), roll = sum(c => c.roll), candy = sum(c => c.candy), slow = S.filter(c => !c.real && c.t > c.par * 1.12).length, left = sum(c => c.left || 0);
    const rows = [['Customers', S.length + ' of ' + this.n], ['Good bags', S.filter(c => c.good).length + ' of ' + this.n]], put = [], add = (n, k, label, cost) => { if (n) put.push([line('bag', 'told', k), cost, n, label]); };
    add(eggs, 'eggs', 'Eggs squashed', 4 * eggs); add(burst, 'split', 'Bags that went', 5 * burst); add(miss, 'unscanned', 'No beep', 2 * miss); add(gone, 'walked', 'Left the line', 6 * gone); if (S.some(c => c.lemon)) add(extra, 'bags', 'Bags you could have saved', 1.5 * extra); else if (extra) put.push(['', 1.5 * extra, extra, 'Bags you could have saved']); add(candy, 'rake', 'Candy the rake took', 1.3 * candy); if (roll) put.push(['', roll, roll, 'Oranges that rolled']); if (other) put.push(['', 2.8 * other, other, 'Squashed, not eggs']); if (slow) put.push(['', slow * 2, slow, 'Kept waiting']); if (left) put.push(['', left, left, 'Baek bagged']); if (unserved) put.push(['', 9, unserved, 'Still in line at closing']);
    // a sentence covers one of something. More than one keeps its number too, and the card has to fit a small phone
    put.sort((a, b) => b[1] - a[1]); const T = put.filter(p => p[0]).slice(0, 3), more = () => put.filter(p => p[2] > 1 || !T.includes(p)).map(p => [p[3], '' + p[2]]), size = () => rows.length + more().length + T.reduce((a, p) => a + (p[0].length > 40 ? 2 : 1), 0); while (T.length > 1 && size() > 9) T.pop(); const all = [...rows, ...more(), ...T.map(p => [p[0], ''])];
    return { rows: all, q: Math.round(clamp(q, 0, 100)), served: S.length, n: this.n, crush, eggs, other, miss, burst, extra, roll, candy, slow, gone, unserved, left, good: S.filter(c => c.good).length, mistakes: crush.length + miss + burst + gone + unserved, melon: crush.some(k => k.kind === 'eggs' && k.by === 'melon'), help: this.help, clean: this.line.some(c => c.id === 'dez') };
  }
}
// can it all go in this many bags without anything getting squashed? heavy first, the lowest place that works
function solve(I, n, limit) {
  const S = Sim.prototype, B = Array.from({ length: n }, (_, i) => ({ i, L: [], or: 0, limit })), T = I.map((k, id) => { const K = KIND[k]; return { id, kind: k, w: K.w, h: K.h, wt: K.wt, soft: K.soft || 99, tall: K.tall, point: K.point }; }).sort((a, b) => (a.tall ? 1 : 0) - (b.tall ? 1 : 0) || Math.min(b.soft, 20) - Math.min(a.soft, 20) || b.wt - a.wt || b.w - a.w);
  for (const t of T) { let best = null; for (const b of B) for (let x = t.w / 2; x <= BW - t.w / 2; x += 2) { const h = S.hover.call(S, b, x, t, 0); if (h.fit && !h.crush.length && !h.heavy && (!best || h.y + S.weight(b) * (n > 1 ? .8 : 0) < best.s)) best = { b, x: h.x, y: h.y, s: h.y + S.weight(b) * (n > 1 ? .8 : 0) }; } if (!best) return false; best.b.L.push(Object.assign(t, { x: best.x, y: best.y })); } return true;
}
