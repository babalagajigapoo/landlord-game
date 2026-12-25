// Helping out at Hal's: you're the waitress, without pictures. Seat them, take the order, bring it, take the money, clear the table. waitress.js draws it. The room is one long line, left to right: the door, the booths, the counter, the kitchen window (roomFor).
// Everybody has five hearts. Hearts only go down while somebody's waiting on you, or on the food, and nobody just vanishes: with no hearts left they stand up first, and there are six seconds to turn it around. The people at the door, too. Only Hannah, Alexis and Pablo never walk out (real): when they're all that's left and nobody's done a thing for half a minute, the diner closes, and they don't count either way
import { clamp, dice } from './frame.js';
export const DISH = ['egg', 'pancake', 'toast', 'patty', 'bacon', 'omelette', 'hash'], BOOTHS = ['booth_1', 'booth_2', 'booth_3'], STOOLS = ['stool_1', 'stool_3', 'stool_5'];
const OPEN = [['booth_1', 'booth_2', 'stool_1', 'stool_3'], ['booth_1', 'booth_2', 'booth_3', 'stool_1', 'stool_3'], [...BOOTHS, ...STOOLS], [...BOOTHS, ...STOOLS]], COUNT = [7, 7, 8, 8], GAP = [7.4, 6.4, 5.4, 4.7], DRAIN = [1, 1.08, 1.12, 1.16];
const COST = { door: .085, ask: .11, wait: .055, pay: .1 }, SECS = { ask: .8, give: .45, pay: .6, clear: .7, plate: .3, drop: .35, pot: .3, pour: .6 }, HOP = 6, CLOSE = 30;
export const MOST = 5, BACK = 75, FRONT = 92, WALK = [118, 150, 162, 162];      // the line behind the counter, the line in front of the booths, and how fast you are: the room gets longer, so your legs do too
// where everything stands, in the side view's own pixels. A longer room at the harder stages, because there are more tables in it
export function roomFor(L) { const ids = OPEN[clamp(L | 0, 0, 3)], at = {}; let x = 89; for (const id of ids) if (id[0] === 'b') { at[id] = [x, FRONT]; x += 54; } const turn = x - 27, pot = L > 0 ? [turn + 21, BACK] : null; x = turn + (pot ? 50 : 22); const bar = turn + 9; for (const id of ids) if (id[0] === 's') { at[id] = [x, BACK]; x += 36; } const win = x + 20; return { at, turn, pot, bar, win: [win, BACK], w: win + 48 }; }
const REG = { dot: { k: 1.2, pay: 2 }, gerald: { k: .55 }, roni: { k: .8, eat: 1.7 }, feather: { k: .9, coffee: true } }, REAL = ['hannah', 'alexis', 'pablo'];      // Dot pays in dimes, Gerald never minds, Roni nods off, Feather only wants coffee
export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1), L = this.level = clamp(o.level | 0, 0, 3); this.t = 0; this.ev = []; this.over = false; this.pots = L > 0; this.open = OPEN[L]; this.tables = this.open.map(id => ({ id, cap: id[0] === 'b' ? 2 : 1, g: null, dirty: null })); this.groups = this.plan(r); this.n = this.groups.length; this.in = 0; this.nextIn = .6; this.room = roomFor(L); this.seat = this.room.at; this.fast = WALK[L];
    this.me = { x: this.room.turn + 12, y: BACK, dir: 'down', st: 'idle', t: 0 }; this.hands = []; this.todo = []; this.job = null; this.pass = [null, null, null, null]; this.kitchen = []; this.chain = { k: null, n: 0 }; this.best = 0; this.tips = 0; this.done = 0; this.left = 0; this.did = 0; this.fed = 0; this.rows = 0;
  }
  say(k, a) { this.ev.push([k, a]); }
  plan(r) {
    const L = this.level, N = COUNT[L], twos = Math.round(N * [.43, .5, .5, .5][L]), S = r.mix(Array.from({ length: N }, (_, i) => i < twos ? 2 : 1)); if (S[0] === 2 && L === 0) { const j = S.indexOf(1); [S[0], S[j]] = [S[j], S[0]]; }
    const reg = r.mix(L ? ['dot', 'gerald', 'roni', 'feather'] : ['dot', 'gerald', 'roni']).slice(0, L > 1 ? 4 : 2).concat(r.pick(REAL)), one = S.map((n, i) => n === 1 && i ? i : -1).filter(i => i >= 0), at = {}; r.mix(one).forEach((i, k) => { if (reg[k]) at[i] = reg[k]; }); let look = r.int(0, 800);
    return S.map((n, i) => { const id = at[i], q = REG[id] || {}, d = r.mix(DISH), g = { i, n, id, real: REAL.includes(id), k: q.k || 1, payT: q.pay || 1, eatT: q.eat || 1, read: r.span(1.8, 3.2), st: 'off', h: 5, low: 5, t: 0, table: null, up: 0, cup: false, who: Array.from({ length: n }, () => id && n === 1 ? { id } : { id: 'town' + (++look), lookId: look }) }; g.food = q.coffee ? [{ d: 'coffee', st: 'none', g }] : d.slice(0, n).map(d => ({ d, st: 'none', g })); return g; });
  }
  table(id) { return this.tables.find(t => t.id === id); }
  // ---------------------------------------------------------------- the door
  waiting() { return this.groups.filter(g => g.st === 'door'); }
  fits(g, T) { return T.g ? 'taken' : T.dirty ? 'dirty' : g.n > T.cap ? 'big' : null; }
  sit(g, T) { if (g.st !== 'door') return false; const no = this.fits(g, T); if (no) { this.say('no', no); return false; } g.st = 'toseat'; g.up = 0; g.table = T; T.g = g; g.t = 0; g.w = 0; g.h = Math.min(5, g.h + .6); this.count('seat', g); this.say('seat', g); return true; }
  seated(g) { if (g.st !== 'toseat') return; g.st = 'menu'; g.t = 0; }
  // ---------------------------------------------------------------- what a table wants from you right now
  wants(T) { const g = T.g; if (!g) return T.dirty && !T.dirty.wiping ? 'clear' : null; return g.st === 'ask' || g.st === 'pay' || g.st === 'wait' ? g.st : null; }
  // tapping the same thing again takes it off the list
  tap(k, id) { const j = this.todo.findIndex(q => q.k === k && q.id === id); if (j >= 0) { this.todo.splice(j, 1); this.say('undo'); return false; } if (this.todo.length + (this.job ? 1 : 0) >= MOST) { this.say('no', 'many'); return false; } this.todo.push({ k, id }); this.say('tap', { k, id }); return true; }
  place(q) { return q.k === 'table' ? this.seat[q.id] : q.k === 'pot' ? this.room.pot : this.room.win; }
  route(a, b) { const front = p => p[1] > 84, P = []; if (front(a) !== front(b)) P.push([this.room.turn, a[1]], [this.room.turn, b[1]]); P.push(b); return P; }
  // you're there. What happens depends on what they want and what you're holding. -> the seconds it takes, or 0
  arrive(q) {
    const H = this.hands, room = 2 - H.length, tub = () => { let n = 0; for (let i = H.length; i--;) if (H[i].k === 'dirty') { H.splice(i, 1); n++; } if (n) this.say('washed', n); return n; };
    if (q.k === 'pot') { const i = H.findIndex(h => h.k === 'pot'); if (i >= 0) { H.splice(i, 1); this.say('potback'); return SECS.pot; } if (!room) return this.no('full'); H.push({ k: 'pot' }); this.say('pot'); return SECS.pot; }
    if (q.k === 'window') return tub() ? SECS.drop : 0;
    if (q.k === 'plate') { tub(); const i = this.pass.findIndex(p => p && p.key === q.id); if (i < 0) return 0; if (H.length > 1) return this.no('full'); const p = this.pass[i]; this.pass[i] = null; p.f.st = 'hand'; H.push({ k: 'plate', d: p.d, f: p.f }); this.say('plate', p); return SECS.plate; }
    const T = this.table(q.id), g = T.g, w = this.wants(T);
    if (w === 'clear') { if (!room) return this.no('full'); T.dirty.wiping = true; H.push({ k: 'dirty' }); this.count('clear', T); this.say('clear', T); this.after = () => { T.dirty = null; }; return SECS.clear; }
    if (w === 'ask') { g.st = 'told'; g.up = 0; g.w = 0; g.h = Math.min(5, g.h + .8); this.count('ask', g); this.say('order', g); this.after = () => { g.st = 'wait'; g.t = 0; for (const f of g.food) { if (f.d === 'coffee') { f.st = 'pour'; continue; } f.st = 'cook'; this.kitchen.push({ f, d: f.d, t: 0, all: this.r.span(5, 7.5), key: g.i + f.d }); } }; return SECS.ask; }
    if (w === 'pay') { g.st = 'paid'; g.up = 0; g.w = 0; const tip = Math.max(1, Math.round(g.h)); this.count('pay', g, tip); this.say('pay', { g, tip }); this.after = () => this.leave(g, true); return SECS.pay * g.payT; }
    if (g && (g.st === 'wait' || g.st === 'eat')) {
      if (g.st === 'wait') { const give = []; for (let i = H.length; i--;) { const h = H[i], f = h.k === 'plate' && (g.food.includes(h.f) ? h.f : g.food.find(f => f.d === h.d && f.st !== 'served')); if (!f) continue; if (f !== h.f) this.swap(h.f, f); f.st = 'served'; H.splice(i, 1); give.push(f); } if (give.length) { g.up = 0; g.h = Math.min(5, g.h + .9); this.fed += give.length; this.count('give', g); this.say('give', { g, give }); this.start(g); return SECS.give; } }
      if (H.some(h => h.k === 'pot')) { const c = g.food.find(f => f.st === 'pour'); if (!c && g.cup) return 0; if (c) { c.st = 'served'; this.fed++; } g.cup = true; g.up = 0; g.h = Math.min(5, g.h + 1.6); this.count('pour', g); this.say('pour', g); if (c) this.start(g); return SECS.pour; }
      if (g.st === 'wait' && H.some(h => h.k === 'plate')) return this.no('nohave');
    }
    return 0;
  }
  // two tables ordered the same thing, and this one got the other one's. The other one gets this one's, wherever it is by now
  swap(theirs, ours) { const o = this.kitchen.concat(this.pass, this.hands).find(q => q && q.f === ours); theirs.st = ours.st; if (o) o.f = theirs; }
  no(k) { this.say('no', k); return 0; }
  start(g) { g.w = 0; if (g.food.every(f => f.st === 'served')) { g.st = 'eat'; g.t = 0; g.eat = this.r.span(6, 8) * g.eatT; } }
  // the same job twice in a row pays: 1 more for the second, 2 for the third, up to 4
  count(k, what, tip = 0) { const c = this.chain; if (c.k === k) c.n++; else { c.k = k; c.n = 1; } this.did++; const extra = Math.min(4, c.n - 1); this.best = Math.max(this.best, c.n); this.tips += tip + extra; this.rows += extra; if (extra) this.say('row', { n: c.n, extra, k, what }); }
  leave(g, happy) {
    const T = g.table, mine = q => q && q.f && q.f.g === g; if (T) { if (happy || g.food.some(f => f.st === 'served')) T.dirty = { dish: g.food[0].d === 'coffee' ? 'toast' : g.food[0].d, cup: g.cup }; T.g = null; }
    this.kitchen = this.kitchen.filter(q => !mine(q)); this.pass = this.pass.map(q => mine(q) ? null : q); this.hands = this.hands.filter(q => !mine(q)); g.st = 'leave'; g.t = 0; g.up = 0; g.happy = happy; if (happy) this.done++; else this.left++; g.w = 0; this.say(happy ? 'bye' : 'walk', g);
  }
  // ---------------------------------------------------------------- time
  step(dt) {
    if (this.over) return; this.t += dt; const L = this.level;
    this.nextIn -= dt; if (this.in && this.nextIn > 1.2 && !this.groups.some(g => ['door', 'toseat', 'menu', 'ask', 'told', 'wait', 'pay'].includes(g.st))) this.nextIn = Math.max(1.2, this.nextIn - dt * 3);
    if (this.in < this.groups.length && this.nextIn <= 0 && this.waiting().length < 2) { const g = this.groups[this.in++]; g.st = 'door'; g.t = 0; this.nextIn = GAP[L] * this.r.span(.8, 1.2); this.say('door', g); }
    for (const g of this.groups) {
      g.t += dt; if (g.st === 'menu' && g.t > g.read) { g.st = 'ask'; g.t = 0; this.say('ready', g); } if (g.st === 'eat' && g.t > g.eat) { g.st = 'pay'; g.t = 0; this.say('check', g); }
      const c = COST[g.st], j = this.job; if (c) { g.w = (g.w || 0) + dt; this.long = Math.max(this.long || 0, g.w); } if (!c || g.held || j && j.busy && g.table && j.id === g.table.id) continue; g.h = Math.max(g.real ? 1.2 : 0, g.h - c * DRAIN[L] * g.k * dt); g.low = Math.min(g.low, g.h);
      if (g.h <= 0) { if (!g.up) { g.up = HOP; g.stood = true; this.say('up', g); } else if ((g.up -= dt) <= 0) this.leave(g, false); }
    }
    // the cook has two things on the go at a time, and four plates fit in the window
    for (const k of this.kitchen.slice(0, L > 2 ? 3 : 2)) { k.on = true; k.t += dt; if (k.t < k.all) continue; const i = this.pass.indexOf(null); if (i < 0) continue; k.f.st = 'up'; this.pass[i] = k; this.kitchen.splice(this.kitchen.indexOf(k), 1); this.say('plateup', k); }
    this.walk(dt); this.close(dt); if (this.closed || this.in >= this.groups.length && this.groups.every(g => g.st === 'leave')) { this.endT = (this.endT || 0) + dt; if (this.endT > 1.2) { this.over = true; this.say('end'); } }
  }
  // nobody left but them, nobody coming, nothing cooking and nothing done for a good while
  close(dt) {
    const L = this.groups.filter(g => g.st !== 'leave'); if (this.closed || this.in < this.groups.length || !L.length || !L.every(g => g.real) || this.job || this.todo.length || this.kitchen.length || L.some(g => g.held || ['toseat', 'menu', 'told', 'eat', 'paid'].includes(g.st))) { this.still = 0; return; }
    if ((this.still = (this.still || 0) + dt) < CLOSE) return; this.closed = true; for (const g of L) g.closed = true; this.n -= L.length; this.say('closed');
  }
  walk(dt) {
    const m = this.me; m.t += dt; if (!this.job) { const q = this.todo.shift(); if (!q) { m.st = 'idle'; return; } this.job = Object.assign({ path: this.route([m.x, m.y], this.place(q)) }, q); }
    const j = this.job; if (j.busy) { if ((j.T -= dt) <= 0) { const f = this.after; this.after = null; if (f) f(); this.job = null; } return; } let go = this.fast * dt; m.st = 'walk';
    while (go > 0 && j.path.length) { const [x, y] = j.path[0], d = Math.hypot(x - m.x, y - m.y); if (d <= go) { m.x = x; m.y = y; go -= d; j.path.shift(); } else { m.dir = Math.abs(x - m.x) > Math.abs(y - m.y) ? (x > m.x ? 'right' : 'left') : y > m.y ? 'down' : 'up'; m.x += (x - m.x) / d * go; m.y += (y - m.y) / d * go; go = 0; } }
    if (!j.path.length) { m.st = 'idle'; m.dir = j.k === 'table' && j.id[0] === 's' ? 'down' : 'up'; const T = this.arrive(j); if (T) { j.busy = true; j.T = T; } else this.job = null; }
  }
  // ---------------------------------------------------------------- how it went. n: how many things you did, for the business (own.js, helped)
  // four fifths is how everybody felt, one fifth is doing the same job in a row, and everybody who gave up costs extra
  score() { const G = this.groups.filter(g => !g.closed), st = G.filter(g => g.happy && g.stood).length, mark = g => !g.happy ? 0 : g.stood ? 10 : clamp(50 + 50 * (g.low - .8) / 3.2, 25, 100), q = .8 * G.reduce((a, g) => a + mark(g), 0) / this.n + 20 * clamp(this.rows / this.n / 1.1, 0, 1) - 80 * this.left / this.n; const top = this.left >= 2 && this.left > this.n * .25 ? 24 : 100;      // more than a quarter of the room walked out: a D at the most, however the rest of it went
    return { q: Math.round(clamp(q, 0, top)), mistakes: this.left, n: this.did, fed: this.fed, rows: [['People looked after', this.done + ' of ' + this.n], ['Most in a row', '' + this.best], ['Tips', '$' + this.tips]].concat(this.left ? [['Gave up waiting', '' + this.left]] : [], st ? [['Stood up, then stayed', '' + st]] : [], q < 68 ? [['Longest wait', Math.round(this.long || 0) + ' seconds']] : []), left: this.left, done: this.done, tips: this.tips }; }
}
