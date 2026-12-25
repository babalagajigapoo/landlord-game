// Suds City: people bring a basket, find a washer, sit about, find a dryer, fold it and go home. Some leave a bag at the Wash & Fold counter
// instead, and whoever's working does it for them. Standing jobs (deals.js) come in as a pile of bags every morning.
// Built on sim.js (the floors, the walking, the line, who works on what). No drawing here. The rules are in data/biz/laundry.json.
import { plan, Sim, PARTS } from './sim.js';
import { StoreSim } from './store.js';

export function planLaundry(L, R) {
  const [x0, x1] = L.world.x, [y0, y1] = L.world.y;
  const B = plan(Object.assign({}, L, { floors: R.floors, blocks: [], things: {}, picture: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } }), R);
  B.tag = laundryTag; B.help = HELP; B.shy = R.rude ? new RegExp(R.rude, 'i') : null; return B;
}
const far = q => { let n = 0, x = q.x, y = q.y; for (const [a, b] of q.path || []) { n += Math.hypot(a - x, b - y); x = a; y = b; } return n; };      // how much of the walk is left
const AROUND = []; for (let a = -40; a <= 40; a += 8) for (let b = -24; b <= 28; b += 4) AROUND.push([a, b]); AROUND.sort((p, q) => Math.hypot(...p) - Math.hypot(...q));
const DOORWAY = { kind: 'door', a: [0, 14, 95], b: [0, 14, 95] };
const DRY = { 6: 1, 7: 1, 8: 2, 9: 2, 10: 3, 11: 3, 12: 4, 13: 5 };   // which column a dryer's in (three stacks of two). 12 and 13, once you've bought them, are on top of washers 4 and 5
const dryAt = c => c > 3 ? 'washer_' + c : 'dry_' + c;
const CHAIRS = ['chair_2', 'chair_3', 'chair_4', 'chair_5'], PAIR = [['chair_2', 'chair_3'], ['chair_4', 'chair_5']], STAND = ['stand_1', 'stand_2', 'stand_3'], TABLE = ['table_1a', 'table_1b', 'table_2a', 'table_2b'];
const WATCH = ['tv_1', 'tv_2', 'tv_3'];          // standing in front of the big TV
const GOOD = [1, 3, 5];                          // the washers Kelly's own people use. Number 2 foams and number 4 eats socks

export class LaundrySim extends Sim {
  // o.deals: [{ k: 'motel', n: 4 }] the standing jobs' loads still to do
  constructor(B, o = {}) {
    super(B, o); this.reset();
    Object.assign(this.count, { loads: 0, deals: 0, dropped: 0, picked: 0, foam: 0, mopped: 0, socks: 0, pink: 0, soap: 0, nosoap: 0, jams: 0, lint: 0, nodry: 0 }); this.dealt = {}; this.n2 = 0;
    this.soap = B.soap.low + 2 + Math.floor(this.r() * (B.soap.full - B.soap.low - 1)); this.socks = 1; if (this.open) this.addDoug(true);
  }
  reset() {
    this.mach = {}; for (let n = 1; n <= 5; n++) this.machine('w', n); for (let n = 6; n <= 11; n++) this.machine('d', n);
    this.bags = []; this.ready = []; this.foams = []; this.claim = {}; this.lint = { 1: 0, 2: 0, 3: 0 }; this.jam = false; this.grow(); this.takeDeals();
  }
  machine(k, n) { this.mach[k + n] = { id: k + n, k, n, st: 'empty', load: null, by: null, left: 0, spot: k === 'w' ? 'washer_' + n : dryAt(DRY[n]) }; }
  // ---- what you've bought for it (own.ups in laundry.json). With nothing bought none of this runs, and nobody rolls any extra dice
  setUps(u) { super.setUps(u); if (this.mach) this.grow(); }
  grow() { if (this.ups.has('dryers')) for (const n of [12, 13]) if (!this.mach['d' + n]) { this.machine('d', n); this.lint[DRY[n]] = 0; } this.snack = this.snack || { st: 'ok', t: 0 }; this.show = this.show == null ? 0 : this.show; }
  usedUp(k, c) { const u = this.count.used || (this.count.used = {}); u[k] = (u[k] || 0) + 1; if (this.chat && c) this.chat.used(k, c); }
  // a dryer for a load that's in washer w. The two on top of the washers only take what's coming from the left (or from right underneath), so nobody ever stands waiting for somebody who's waiting for them
  dryers(w) { return this.frees('d').filter(m => m.n < 12 || w <= DRY[m.n]); }
  dryerFor(w) { const L = this.dryers(w); return L.length ? this.pick(L) : null; }
  // the bell: whoever's first in line at the new counter rings it. Somebody always rings it twice
  ringing() {
    const c = this.queue[0], ding = () => { const [x, y] = this.B.ups.bell; this.dingT = this.t; this.hear('order_bell', x, y); this.puff('ding', x, y - 4, .7); }; if (!c || c.out) return;
    if (c.ready && !c.rang) { c.rang = true; c.dir = 'up'; ding(); this.usedUp('bell', c); if (c.town && (!this.twice || this.r() < .4)) { this.twice = true; c.again = this.t + .8; } else if (c.town) this.twice = false; }
    else if (c.again && this.t >= c.again) { c.again = null; ding(); this.count.twice = (this.count.twice || 0) + 1; if (this.r() < .5) this.say(c, 'bell_twice', { now: true }); else { const w = this.staff.find(q => !q.bubble && !q.desk && Math.abs(q.x - c.x) < 60); if (w) this.say(w, V(w) + '_bell', { now: true }); } }
  }
  // the soap opera: the episode, what it says at the end, a commercial, and round again. Whoever's watching sees it out
  tv(dt) {
    const E = this.B.ups.show, was = this.show; this.show = (was + dt) % E.secs; if (!(was < E.end && this.show >= E.end)) return; const L = this.cust.filter(c => c.stage === 'watching'); L.forEach((c, i) => { c.emote = { k: ['dots', 'mad', 'heart'][(c.key + i) % 3], t: 2.4 }; c.useT = this.rnd(3, 5); c.stage = 'ended'; });
    const c = L.find(q => q.town && !q.bubble); if (c) this.say(c, 'tv_end', { now: true });
  }
  // on the way to the next thing: a snack while the machine goes round, or how the episode ends
  detour(c) {
    const d = (c.steps || this.B.steps)[c.step + 1]; if (!d || c.polite || c.by || c.bag || (c.kids || []).length || !this.open) return null;
    if (d.do === 'sitout' && this.ups.has('snack') && !c.snacked && this.clear('snack', c) && this.r() < .3) { c.snacked = true; return { do: 'snack' }; }
    if (d.do === 'leave' && this.ups.has('tv') && !c.watched && this.r() < .55 && this.show < this.B.ups.show.end - 8 && WATCH.some(s => this.clear(s, c))) { c.watched = true; return { do: 'watch' }; } return null;
  }
  next(c) { const d = this.ups.size ? this.detour(c) : null; if (!d) return super.next(c); c.do = d; c.stT = c.wait = 0; START[d.do](this, c, d); }
  loopOn() { return Object.values(this.mach).some(m => m.k === 'w' && m.st === 'run'); }      // the hum, only while something's going round
  takeDeals() { for (const d of (this.o || {}).deals || []) for (let i = 0; i < d.n; i++) this.bags.push({ id: ++this.nb || (this.nb = 1), sack: true, deal: d.k, st: 'in', by: null, m: null, t: this.t || 0, col: 3 }); }
  at(name) { if (typeof name === 'string' && name.startsWith('pt:')) { const [x, y, f] = name.slice(3).split(','); return [+x, +y, f || null]; } return super.at(name); }
  // ---- the machines
  up(m) { const M = this.B.machines, k = Object.keys(M).find(x => M[x].m === m.id); return !k || this.works(k); }
  frees(k, who) { return Object.values(this.mach).filter(m => m.k === k && !m.load && !m.by && this.up(m) && (k !== 'w' || !who || !who.polite || GOOD.includes(m.n))); }
  freeOne(k, who) { const L = this.frees(k, who); return L.length ? this.pick(L) : null; }
  put(m, load, secs) { m.load = load; m.by = null; m.st = 'run'; m.left = secs; load.m = m; if (m.k === 'd') this.lint[DRY[m.n]]++; if (m.k === 'd' || load.sack || load.coins || !this.ups.has('card')) this.hear(m.k === 'w' ? 'coin_drop' : 'drop', this.at(m.spot)[0], 70); }
  empty(m) { const l = m.load; m.load = null; m.st = 'empty'; if (l) l.m = null; return l; }
  waiting() { return this.cust.filter(c => !c.by && !c.out && c.do && c.do.do === 'washer' && !c.m).length; }
  inside() { return this.cust.filter(c => !c.by && !c.out && !c.kidOf && !(c.do && c.do.do === 'watch')).length; }      // (somebody watching the end of the show isn't in the way of anybody with a basket)
  spotFor(s, w, k) {
    if (s === '$counter') return w.spot === 'rest_1' || w.spot === 'fold_2' ? w.spot : this.isFree('rest_1', w) ? 'rest_1' : 'fold_2';
    if (s === '$to') return k.to.spot; if (s === '$from') return k.from.spot; if (s === '$lint') return dryAt(k.col);
    if (s === '$foam') return `pt:${k.foam.x + 9},76,left`; return s;
  }
  // ---- Dryer Doug. No laundry. He sits there from opening till closing, and nothing here ever asks him to do anything
  addDoug(inPlace) {
    if (this.known('doug') || !this.B.spots.doug_chair) return; const [x, y] = inPlace ? this.at('doug_chair') : this.end(), c = this.person({ id: 'doug', name: 'Doug', voice: 'doug' }, [x, y]); c.by = c.doug = true;
    const sit = () => { c.sitting = 'doug_chair'; c.dir = 'up'; }; if (inPlace) { this.take(c, 'doug_chair'); sit(); } else if (!this.go(c, 'doug_chair', sit)) this.away(c);
  }
  // ---- who comes in
  arrive(who) {
    if (!who && this.ups.has('card') && !this.known('coins') && this.t > (this.coinT || 0) && this.r() < .2) { this.coinT = this.t + 150; who = Object.assign({ id: 'coins', name: '', town: true, coins: true }, this.B.ups.coins); }      // the card reader's in, and one man still pays with quarters
    who = who || (this.o.next && this.o.next(this.r, this)) || null; if (!who || this.known(who.id)) return null; const pol = !!who.polite, washer = pol ? this.freeOne('w', who) : null;
    if (pol && (!washer || this.inside() >= this.B.room)) return null;             // Kelly's own people always find a washer. If there isn't one they come another time
    const bag = !pol && !who.bring && !who.coins && this.queue.length < this.B.line.length && (this.ready.length && this.r() < .35 ? 'pick' : this.r() < (who.tenant ? .15 : this.B.drop + (this.ups.has('bell') ? .1 : 0)) ? 'drop' : null);
    if (!bag && !pol && (this.inside() >= this.B.room || this.waiting() > 2)) {        // every machine's going and people are standing: they look in and keep walking
      this.count.came++; this.count.turned++; if (!this.isFree(this.B.look)) return null; const c = this.person(Object.assign({}, who, { bring: null, pal: null }), this.end()); c.turned = c.basket = true; c.col = this.n % 3 + 1;
      if (!this.go(c, this.B.look, () => { c.lookT = 1.6; c.dir = 'up'; c.emote = { k: 'dots', t: 1.6 }; this.say(c, c.town ? 'line_full' : ''); })) this.away(c); return c;
    }
    if (who.pal && !this.known(who.pal.id) && !bag) this.pal = Object.assign({ with: who.id }, who.pal); if (bag !== 'pick') this.count.came++;
    const c = this.person(who, this.end()); c.kids = []; c.col = this.n % 3 + 1; c.basket = bag !== 'pick'; c.bag = bag; if (bag) c.steps = this.B.bag_steps; if (washer) { c.m = washer; washer.by = c; }
    if (who.bring && !this.known(who.bring.id)) { const k = this.person(who.bring, [c.x + (c.x < 100 ? -13 : 13), c.y]); k.speed = c.speed + 6; k.hush = true; k.kidOf = c; k.do = { do: 'with' }; c.kids.push(k); }
    this.next(c); return c;
  }
  // a girl with her mom or dad: right behind them, in their footsteps, then next to them, or in the next chair
  kid(c) {
    const p = c.kidOf; if (c.goNow) { const e = c.goNow; c.goNow = null; c.sitting = null; return this.exit(c, e); } if (p.gone) return; if (!p.pace) p.pace = p.speed;
    const T = p.trail || (p.trail = []), l = T[T.length - 1]; if (!l || Math.hypot(p.x - l[0], p.y - l[1]) > 3) T.push([p.x, p.y, p.on ? DOORWAY : undefined]);
    if (p.st === 'walk') {
      if (c.sitting) { c.sitting = null; this.drop(c); } c.near = null; if (c.st === 'walk' && !c.behind) { c.path = null; c.st = 'stand'; c.then = null; }
      let n = 0; for (let i = T.length - 1; i > 0; i--) n += Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]); while (T.length > 1 && n > 12) { const a = T.shift(); n -= Math.hypot(T[0][0] - a[0], T[0][1] - a[1]); if (!c.path) { const g = this.ups.size ? this.floors.on(c.x, c.y) : null; c.path = g && g.crosses(c.x, c.y, a[0], a[1]) && this.floors.path(c.x, c.y, a[0], a[1], []) || []; } c.path.push(a); c.st = 'walk'; c.behind = true; c.then = null; }
      const d = far(c); c.speed = p.pace + 6; p.speed = p.pace * (d > 20 && !p.on ? .4 : 1); return;
    }
    if (c.st !== 'stand') return; c.behind = false; p.speed = p.pace; T.length = 0;
    if (p.kidChair) { if (c.spot !== p.kidChair) this.go(c, p.kidChair, () => { c.sitting = c.spot; c.dir = 'down'; }); return; }
    if (c.near) { c.dir = p.dir; return; } let q = null; const g = this.ups.size && STAND.includes(p.spot) ? this.floors.on(p.x, p.y) : null; for (const [a, b] of AROUND) { if ((q = this.beside(p.x + a, p.y + b, c)) && !(g && (g !== this.floors.on(q[0], q[1]) || g.crosses(p.x, p.y, q[0], q[1])))) break; q = null; } c.near = [p.x, p.y]; if (q && Math.hypot(q[0] - c.x, q[1] - c.y) > 1) this.walk(c, q[0], q[1]);
  }
  places() { return StoreSim.prototype.places.call(this); }
  clear(s, c) { return StoreSim.prototype.clear.call(this, s, c); }
  beside(x, y, c) { return StoreSim.prototype.beside.call(this, x, y, c); }
  leaveSeat(c) { c.sitting = null; c.kidChair = null; }
  // the first thing that's free from a list of places. true: on the way
  goAny(c, L, then) { const f = L.filter(s => this.isFree(s, c)); return !!f.length && this.go(c, this.pick(f), then); }
  // ---- time
  step(dt) {
    super.step(dt); dt = Math.max(0, Math.min(.1, +dt || 0)); if (!dt) return;
    for (const m of Object.values(this.mach)) {
      if (m.st !== 'run') continue; m.left -= dt; const l = m.load; if (l.foam && m.left < 14) { l.foam = false; this.foamAt(m); }
      if (m.left <= 0) { m.st = 'done'; if (l.sack) l.st = m.k === 'w' ? 'washed' : 'dried'; this.hear('memo_beep', this.at(m.spot)[0], 60); }
    }
    for (const f of this.foams) f.t += dt; if (this.ups.size && !this.shut) { if (this.ups.has('bell')) this.ringing(); if (this.ups.has('tv')) this.tv(dt); if (this.snack.t > 0 && (this.snack.t -= dt) <= 0 && this.snack.st === 'drop') this.snack.st = 'ok'; for (const c of this.cust) if (c.munch > 0) c.munch -= dt; }
    if (!this.open && !this.shut && !this.cust.some(c => !c.by) && this.staff.every(w => w.desk && w.st === 'stand')) this.shut = true;
  }
  // paying at a machine. With the card reader most people tap, and the light on it goes green
  tapped(m, c) { if (this.ups.has('card') && !c.coins) { m.tap = this.t; this.usedUp('card', c); } }
  foamAt(m) { const x = this.at(m.spot)[0]; this.foams.push({ id: ++this.n2, x, n: m.n, t: 0, by: null }); this.count.foam++; this.note('foam ' + m.n); this.hear('splash', x, 70); const c = m.load && m.load.town ? m.load : null; if (c && c.x > 0 && c.x < 260) { c.emote = { k: 'dots', t: 2 }; this.say(c, 'foam', { now: true }); } }
  // ---- opening, closing, letting go
  unclaim(w, k) {
    if (!k) return; if (k.bag && k.bag.by === w) k.bag.by = null; if (k.to && k.to.by === w) k.to.by = null; if (k.foam && k.foam.by === w) k.foam.by = null;
    for (const x in this.claim) if (this.claim[x] === w && k.mine === x) delete this.claim[x]; if (k.cust && k.cust.serving === w) k.cust.serving = null;
  }
  quit(w) { this.unclaim(w, w.task); super.quit(w); }
  goHome(w, off) { this.unclaim(w, w.task); super.goHome(w, off); }
  walkOut(c) { if (c.m && c.m.by === c) c.m.by = null; this.leaveSeat(c); super.walkOut(c); }
  close(now) {
    if (now) return super.close(now); super.close(); for (const c of [...this.cust]) if (!c.by && !c.out && !c.kidOf && !c.m && c.do && (c.do.do === 'soap' || c.do.do === 'washer') && !c.polite) { this.leaveSeat(c); this.exit(c); }
    const d = this.cust.find(c => c.doug); if (d && !d.out) { d.out = true; d.sitting = null; this.drop(d); const [x, y] = this.end(); if (!this.walk(d, x, y, () => this.away(d))) this.away(d); }
  }
  setOpen(on) { if (on && on !== this.open) { this.reset(); this.soap = this.B.soap.full; } super.setOpen(on); if (on) this.addDoug(false); }
  whoFor(m) {
    if (m.need === 'full') return this.waiting() > 1 ? super.whoFor(Object.assign({}, m, { need: null })) : null;
    if (m.who !== 'sitting' && m.who !== 'folding') return super.whoFor(m); if (!!m.shut !== !!this.shut) return null;
    const L = this.cust.filter(c => !c.by && !c.out && !c.kidOf && !c.bubble && !c.act && (m.who === 'folding' ? c.stage === 'folding' : c.sitting) && (!m.town || c.town)); return L.length ? this.pick(L) : null;
  }
}

// ---------------------------------------------------------------- a customer's trip
const { START, DOING, FIND, BEGIN, FX } = PARTS, V = w => w.voice || 'staff', here = c => c.st === 'stand';
const got = (S, c) => { S.count.served++; S.count.loads++; S.done.push({ who: c.id, how: 'self', pink: !!c.pink, sock: !!c.sock, polite: !!c.polite, washed: c.washed, dried: c.dried }); };
Object.assign(START, {
  soap(S, c) { c.stage = null; c.todo = []; if (S.r() < .3 && !(S.ups.has('card') && (c.coins || S.r() < .85))) c.todo.push('change'); if (S.r() < .42 && (!c.polite || S.soap > 0)) c.todo.push('soap'); if (c.polite && S.jam) c.todo = c.todo.filter(x => x !== 'change'); c.lookT = 0; },
  washer(S, c) { c.stage = null; },
  // the machine's going. A chair, or stand about, or out for a while
  sitout(S, c) {
    c.stage = 'sit'; c.where = null; const sat = s => () => { c.sitting = s; c.dir = 'down'; };
    if (c.kids.length) { const p = PAIR.find(([a, b]) => S.isFree(a, c) && S.isFree(b, c.kids[0])); if (p && S.go(c, p[0], sat(p[0]))) { c.kidChair = p[1]; S.hold.set(p[1], c.kids[0]); return; } }
    else if (!(c.town && S.r() < .22)) { const f = CHAIRS.filter(s => S.isFree(s, c)); if (f.length) { const s = S.pick(f); if (S.go(c, s, sat(s))) return; } }
    if (S.goAny(c, STAND)) return; if (c.polite) { c.where = 'by'; return; }
    c.where = 'out'; const [x, y] = S.end(); S.drop(c); S.walk(c, x, y);
  },
  dryer(S, c) { c.stage = null; S.leaveSeat(c); }, fold(S, c) { c.stage = null; S.leaveSeat(c); }
});
Object.assign(DOING, {
  // the change machine and the soap machine, for whoever needs them
  soap(S, c, st, dt) {
    if (!here(c)) return; const q = c.todo[0]; if (!q) return S.next(c);
    if (!c.stage) { if (S.isFree(q, c) && S.go(c, q, () => { c.stage = 'buy'; c.useT = q === 'soap' ? 1.7 : 1.4; c.t = 0; })) { c.stage = 'to'; return; } if ((c.lookT += dt) > 4) { c.todo.shift(); c.lookT = 0; } return; }
    if (c.stage !== 'buy' || (c.useT -= dt) > 0) return; c.stage = null; c.todo.shift(); S.hear('coin_drop', c.x, c.y);
    if (q === 'soap') { if (S.soap > 0) { S.soap--; S.count.soap++; } else { S.count.nosoap++; if (!(c.polite && S.ups.size)) c.emote = { k: 'dots', t: 2 }; if (c.town) S.say(c, 'no_soap'); } }
    else if (S.jam || !S.works('change machine')) { if (!c.polite) { c.emote = { k: 'dots', t: 2 }; if (c.town) S.say(c, 'jam'); } } else if (c.town && S.r() < .06) { S.jam = true; S.count.jams++; c.emote = { k: 'dots', t: 2 }; S.say(c, 'jam', { now: true }); }
  },
  washer(S, c, st, dt) {
    if (!here(c)) return;
    if (!c.m) {
      const first = !S.cust.some(q => q !== c && !q.out && !q.by && q.do && q.do.do === 'washer' && !q.m && q.key < c.key), m = first && S.freeOne('w', c); if (m) { m.by = c; c.m = m; c.stage = null; }
      else { if (!STAND.includes(c.spot)) S.goAny(c, STAND); if (!c.polite) S.tire(c, dt, st); return; }
    }
    if (!c.stage) { if (S.isFree(c.m.spot, c)) { c.stage = 'to'; if (!S.go(c, c.m.spot, () => { c.stage = 'load'; c.useT = 2.2; c.t = 0; })) c.stage = null; } return; }
    // his quarters, out of the can, one at a time
    if (c.stage === 'dig') { if ((c.useT -= dt) > 0) { if ((c.digT -= dt) <= 0) { c.digT = .55; S.puff('coin', c.x + 5, c.y - 16, .7); if (++c.dug % 2) S.hear('coin_drop', c.x, c.y); } return; } }
    else if (c.stage !== 'load' || (c.useT -= dt) > 0) return; else if (c.coins && c.dug == null) { c.stage = 'dig'; c.useT = 6; c.digT = .4; c.dug = 0; c.t = 0; S.say(c, 'quarters', { now: true }); return; }
    const m = c.m; c.stage = null; c.basket = false; S.put(m, c, S.rnd(...S.B.wash)); S.tapped(m, c); c.washed = m.n; c.top = m.n; c.foam = !!c.town && (m.n === 2 ? S.r() < .13 : m.n !== 4 && S.r() < .025); S.next(c);
  },
  // till it's done. A wet load stays in the washer until there's a dryer for it
  sitout(S, c, st, dt) {
    const m = c.m; if (!m || m.st !== 'done' || (c.where === 'by' && !here(c))) return; if (c.st === 'walk' && c.where === 'out' && c.x > 6 && c.x < 260) return;
    if (m.k === 'w') { if (!c.next) c.next = S.dryerFor(m.n); if (!c.next) { if (!c.nod) { c.nod = true; S.count.nodry++; } return; } c.next.by = c; } if (here(c) || c.sitting || c.where === 'out') { if (c.act) c.act = null; S.next(c); }
  },
  dryer(S, c, st, dt) {
    if (!c.stage) { if (!here(c) && c.where !== 'out') return; if (S.isFree(c.m.spot, c)) { c.where = null; c.stage = 'to'; if (!S.go(c, c.m.spot, () => { c.stage = 'unload'; c.useT = 1.5; c.t = 0; })) c.stage = null; } return; }
    if (c.stage === 'unload') {
      if ((c.useT -= dt) > 0) return; const n = c.m.n; S.empty(c.m); c.m = null; c.top = null; c.basket = true; c.stage = 'cross'; if (S.r() < .4) S.hear('towel_whoosh', c.x, c.y);
      if (c.town && n === 4 && S.r() < .45) { c.sock = true; S.count.socks++; S.socks = Math.min(3, S.socks + .34); c.emote = { k: 'dots', t: 2.4 }; S.say(c, 'sock', { now: true }); } else if (c.town && S.r() < .035) { c.pink = true; S.count.pink++; c.emote = { k: 'dots', t: 2.4 }; S.say(c, 'pink', { now: true }); } return;
    }
    if (c.stage === 'cross') { if (here(c) && S.isFree(c.next.spot, c)) { c.stage = 'to2'; if (!S.go(c, c.next.spot, () => { c.stage = 'load'; c.useT = 1.8; c.t = 0; })) c.stage = 'cross'; } return; }
    if (c.stage !== 'load' || (c.useT -= dt) > 0) return; const m = c.next; c.next = null; c.stage = null; c.basket = false; c.top = m.n > 11 ? m.n : 6; S.put(m, c, S.rnd(...S.B.dry)); S.tapped(m, c); if (m.n > 11) S.usedUp('dryers', c); c.dried = m.n; S.next(c);
  },
  fold(S, c, st, dt) {
    if (!c.stage) { if (!here(c) && c.where !== 'out') return; if (S.isFree(c.m.spot, c)) { c.where = null; c.stage = 'to'; if (!S.go(c, c.m.spot, () => { c.stage = 'unload'; c.useT = 1.5; c.t = 0; })) c.stage = null; } return; }
    if (c.stage === 'unload') { if ((c.useT -= dt) > 0) return; S.empty(c.m); c.m = null; c.top = null; c.basket = true; c.stage = c.town && S.r() < .2 ? 'home' : 'cross'; return; }
    if (c.stage === 'home') { got(S, c); return S.next(c); }                 // some people just take it home in a ball
    if (c.stage === 'cross') { if (here(c)) { const f = TABLE.filter(s => S.isFree(s, c)); if (f.length) { c.stage = 'to2'; if (!S.go(c, S.pick(f), () => { c.stage = 'folding'; c.useT = c.foldT = S.rnd(6, 10); c.t = 0; c.basket = false; })) c.stage = 'cross'; } else if (!STAND.includes(c.spot)) S.goAny(c, STAND); } return; }
    if (c.stage !== 'folding' || (c.useT -= dt) > 0) return; c.stage = null; c.basket = c.folded = true; got(S, c); S.next(c);
  }
});
Object.assign(START, {
  snack(S, c) { c.stage = 'to'; if (!S.go(c, 'snack', () => { c.stage = 'pay'; c.useT = 1.4; c.t = 0; })) S.next(c); },
  watch(S, c) { c.stage = 'to'; const f = WATCH.filter(s => S.clear(s, c)); if (!f.length || !S.go(c, S.pick(f), () => { c.stage = 'watching'; })) S.next(c); }
});
Object.assign(DOING, {
  // the snack machine. Now and then it keeps the dollar, and somebody shakes it. If they give up, the next one gets two
  snack(S, c, st, dt) {
    if (c.stage === 'to' || (c.useT -= dt) > 0) return; const M = S.snack, got = () => { M.st = 'drop'; M.t = 1; c.stage = 'take'; c.useT = 1; c.t = 0; S.hear('drop', c.x, c.y); };
    if (c.stage === 'pay') { S.hear(S.ups.has('card') ? 'memo_beep' : 'coin_drop', c.x, c.y); if (M.st === 'ate') { c.emote = { k: 'heart', t: 2 }; return got(); } if (c.town && S.r() < .22) { M.st = 'ate'; S.count.ate = (S.count.ate || 0) + 1; c.stage = 'stare'; c.useT = 1.8; c.emote = { k: 'dots', t: 1.8 }; S.say(c, 'snack_ate', { now: true }); return; } return got(); }
    if (c.stage === 'stare') { if (S.r() < .25) { c.stage = null; c.emote = { k: 'mad', t: 2 }; return S.next(c); } c.stage = 'shake'; c.shakes = 0; c.useT = .1; }
    if (c.stage === 'shake') { if (c.shakes++ < 3) { M.st = 'shake'; M.t = .5; c.t = 0; c.useT = .7; S.hear('thwack', c.x, c.y); S.count.shook = (S.count.shook || 0) + 1; return; } got(); if (S.r() < .5) S.say(c, 'snack_shake', { now: true }); return; }
    if (c.stage === 'take') { c.stage = null; c.munch = 22; S.hear('chip_bag', c.x, c.y); S.usedUp('snack', c); S.next(c); }
  },
  // dry clothes, folded, and still here. They leave when it's over
  watch(S, c, st, dt) { if (c.stage === 'to') return; if (!S.open) return S.next(c); if (c.st === 'stand') c.dir = 'up'; if (c.stage === 'watching') { if (!c.saw) { c.saw = true; S.usedUp('tv', c); } return; } if ((c.useT -= dt) <= 0) { c.stage = null; S.next(c); } }
});

// ---------------------------------------------------------------- what needs doing
const mine = k => (S, w, t) => { t.mine = k; S.claim[k] = w; };
Object.assign(FIND, {
  // a bag from the pile, into a washer. The standing jobs go first, three washers at the most. The rest only when nobody's standing there with a basket
  bag_wash(S) {
    if (!S.open) return null; const L = S.bags.filter(b => b.st === 'in' && !b.by); if (!L.length) return null; const F = S.frees('w'), deals = Object.values(S.mach).filter(m => m.k === 'w' && m.load && m.load.deal).length;
    const b = (deals < 3 && L.find(q => q.deal)) || (F.length > S.waiting() ? L.find(q => !q.deal) : null); return b && F.length ? { bag: b, to: F.find(m => m.n !== 4) || F[0], age: Math.min(12, (S.t - b.t) / 6) } : null;
  },
  bag_dry(S) { const b = S.bags.find(q => q.st === 'washed' && !q.by), F = b && S.dryers(b.m.n); return F && F.length ? { bag: b, from: b.m, to: F[0], age: 4 } : null; },
  bag_fold(S, w) { const b = S.bags.find(q => q.st === 'dried' && !q.by); return b && (S.isFree('rest_1', w) || S.isFree('fold_2', w)) ? { bag: b, from: b.m, age: 3 } : null; },
  soap_low(S) { return S.open && S.soap <= S.B.soap.low && !S.claim.soap ? { age: S.soap ? 0 : 10 } : null; },
  jam(S) { return S.jam && !S.claim.jam ? { age: 0 } : null; },
  foam(S) { const f = S.foams.find(q => !q.by && q.t > 2); return f ? { foam: f, age: Math.min(20, f.t) } : null; },
  lint(S) { const c = [1, 2, 3, 4, 5].find(i => S.lint[i] >= S.B.lint && !S.claim['lint' + i]); return c ? { col: c, age: 0 } : null; }
});
const takeBag = (S, w, k) => { k.bag.by = w; if (k.to) k.to.by = w; };
Object.assign(BEGIN, { bag_wash: takeBag, bag_dry: takeBag, bag_fold: takeBag, soap_low: mine('soap'), jam: mine('jam'), foam(S, w, k) { k.foam.by = w; }, lint(S, w, k) { k.mine = 'lint' + k.col; S.claim[k.mine] = w; } });
Object.assign(FX, {
  // the Wash & Fold counter: a bag in, or a bag back
  counter(S, w, k) {
    const c = k.cust; if (c.out) return 'quit'; c.serving = null; const i = S.queue.indexOf(c); if (i >= 0) S.queue.splice(i, 1);
    if (c.bag === 'pick' && S.ready.length) { S.ready.shift(); c.carry = 'bag'; S.count.picked++; } else if (c.bag === 'drop') { c.basket = false; S.bags.push({ id: ++S.nb || (S.nb = 1), sack: true, st: 'in', by: null, m: null, t: S.t, col: c.col }); S.count.dropped++; }
    S.hear('register', w.x, w.y); S.puff('coin', c.x, c.y - 20, .8); if (S.r() < .35) S.say(w, V(w) + '_serve'); S.next(c);
  },
  bag_up(S, w, k) { k.bag.st = 'hand'; w.carry = 'bag'; },
  bag_in(S, w, k) { const m = k.to, b = k.bag; b.st = m.k === 'w' ? 'wash' : 'dry'; b.by = null; w.carry = null; S.put(m, b, S.rnd(...(m.k === 'w' ? S.B.wash : S.B.dry)) * (S.you ? .35 : 1)); },      // (a round's short, so the bags go on the quick wash)
  bag_out(S, w, k) { S.empty(k.from); k.bag.st = 'hand'; w.carry = 'load'; },
  fold0(S, w) { w.carry = null; if (S.r() < .5) S.hear('cloth_flap', w.x, w.y); },
  folded(S, w, k) {
    const b = k.bag; b.by = null; b.st = 'folded'; S.bags.splice(S.bags.indexOf(b), 1); S.count.loads++;
    if (b.deal) { S.count.deals++; S.dealt[b.deal] = (S.dealt[b.deal] || 0) + 1; } else { S.count.served++; if (S.ready.length < 6) S.ready.push(b); S.done.push({ who: 'bag' + b.id, how: 'bag' }); }
  },
  soap_in(S) { S.soap = S.B.soap.full; delete S.claim.soap; S.count.stocked++; },
  unjam(S, w) { S.jam = false; delete S.claim.jam; S.hear('coin_drop', w.x, w.y); },
  lint(S, w, k) { S.lint[k.col] = 0; delete S.claim[k.mine]; S.count.lint++; if (S.r() < .4) S.say(w, V(w) + '_lint'); }
});
{ const f = FX.mopped; FX.mopped = (S, w, k, s) => { if (!k.foam) return f(S, w, k, s); S.foams = S.foams.filter(q => q !== k.foam); S.count.mopped++; }; }

// ---------------------------------------------------------------- helping out (help.js): the jobs with a bubble over them
const HELP = {
  // you walk in on the middle of it: bags on the cart, one or two that finished while nobody was looking
  begin(S) {
    const bag = (st, n) => { const b = { id: ++S.nb || (S.nb = 1), sack: true, st, by: null, m: null, t: S.t, col: n % 3 + 1 }; S.bags.push(b); return b; }, n = st => S.bags.filter(b => b.st === st).length;
    for (let i = n('in'); i < 4; i++) bag('in', i); for (const [k, st, most, keep] of [['d', 'dried', 2, 1], ['w', 'washed', 1, 1]]) for (let i = n(st); i < most; i++) { const F = S.frees(k).filter(m => m.n !== 4 && m.n < 12); if (F.length <= keep) break; const m = F[F.length - 1], b = bag(st, i); m.load = b; b.m = m; m.st = 'done'; m.left = 0; }
  },
  lists: {
    line_front: () => [],
    bag_wash: S => { const F = S.frees('w'); return F.length ? S.bags.filter(b => b.st === 'in' && !b.by).slice(0, Math.min(2, F.length)).map((b, i) => ['b' + b.id, { bag: b, to: F[i] }]) : []; },
    bag_dry: S => { const F = S.frees('d').filter(m => m.n < 12); return S.bags.filter(b => b.st === 'washed' && !b.by).slice(0, F.length).map((b, i) => ['b' + b.id, { bag: b, from: b.m, to: F[i] }]); },
    bag_fold: S => S.bags.filter(b => b.st === 'dried' && !b.by).map(b => ['b' + b.id, { bag: b, from: b.m }]),
    soap_low: S => S.soap <= S.B.soap.full * .6 && !S.claim.soap ? [['soap', {}]] : []
  },
  id: (when, x) => x.bag ? 'b' + x.bag.id : when === 'soap_low' ? 'soap' : x.cust ? 'c' + x.cust.key : '',
  good: (S, k, w) => k.bag ? k.bag.by === w : true,
  letGo: (S, k, w) => S.unclaim(w, k),
  at: (S, q) => { const j = q.job && q.job.when; if (j === 'soap_low') return [46, 40]; if (j === 'bag_wash') return [194, 58]; const m = q.from; if (m) { const [x] = S.at(m.spot); return m.k === 'w' ? [x, 48] : m.n > 11 ? [x, 42] : [x < 160 ? 159 : x, m.n % 2 ? 50 : 36]; } return [224, 44]; }
};

// the little label when you tap somebody
export function laundryTag(S, p, T, B) {
  const k = p.task, job = p.desk ? 'bills' : k && k.job.when, d = p.do && p.do.do, deal = k && k.bag && k.bag.deal && ((B.own || {}).deals || {}).kinds;
  const key = p.doug ? 'doug' : p.kidOf ? 'kid' : p.worker ? (job ? (deal && T['w_deal'] ? 'w_deal' : 'w_' + job) : 'w_rest') : p.by ? 'by' : p.mad ? 'mad' : p.out || p.turned ? 'leave' : d === 'line' ? (p.bag === 'pick' ? 'pick' : 'line') : d === 'soap' ? (p.stage === 'buy' ? (p.todo[0] === 'soap' ? 'soap' : 'change') : 'in') : d === 'washer' ? (p.m ? 'washer' : 'nowash') : d === 'sitout' ? (p.m && p.m.st === 'done' ? 'nodry' : p.m && p.m.k === 'd' ? 'dry' : 'wash') : d === 'dryer' ? 'dryer' : d === 'fold' ? 'fold' : d === 'snack' || d === 'watch' ? d : 'leave';
  return String(T[key] || '{name}').replace('{name}', p.name || T.somebody || '').replace('{n}', String((p.m && p.m.n) || '')).replace('{who}', deal ? deal[k.bag.deal].name : '');
}
