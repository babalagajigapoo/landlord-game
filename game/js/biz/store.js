// A shop where people take things off the shelves: basket, shelves, line, register, home. Plus the two machines in the alley.
// Built on sim.js (the floors, the walking, the line, who works on what). No drawing here. The rules are in data/biz/store.json.
import { plan, Sim, PARTS } from './sim.js';

// Mabel's layout.json, in the shape sim.js reads
export function planStore(L, R) {
  const [x0, x1] = L.world.x, [y0, y1] = L.world.y;
  const B = plan(Object.assign({}, L, { floors: R.floors, blocks: [], things: {}, picture: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } }), R);
  B.tag = storeTag; B.help = HELP; return B;
}
// where people stand, less the places that only matter once something's been bought: with nothing bought the room has to be just as it was
export const placesOf = B => { const u = (B.ups || {}).spots || {}; return Object.entries(B.spots).filter(([k]) => !(k in u)).map(x => x[1]); };
const CUSTOMER_ART = 1.2;                         // seconds somebody looks at what they just took down
const STOPS = [['cat', .3], ['slushie', .26], ['coffee', .28]], GRAB = 5.4;      // on the way to the register, once you've bought them: how many people stop. GRAB: seconds a go on the claw machine takes

export class StoreSim extends Sim {
  // o.slots: { endcap: { k: 'umbrellas', n: 9, p: .3 } } what's on the shelf you choose: what, how many are left, and how many of the people who come in want one
  constructor(B, o = {}) {
    super(B, o);
    this.slots = {}; for (const s of Object.keys(B.slots || {})) { const q = (o.slots || {})[s]; this.slots[s] = q && q.k ? Object.assign({ sold: 0 }, q) : { k: null, n: 0, p: 0, sold: 0 }; }
    this.spills = []; this.claims = {}; this.belt = []; this.vendT = 6; this.spillT = this.rnd(30, 70); this.n2 = 0;
    Object.assign(this.count, { sold: 0, missed: 0, nothing: 0, vend: 0, jam: 0, mopped: 0, carried: 0, bagged: 0 }); this.missing = {};
    for (const d of this.menuAll) this.stock[d] = Math.round(this.rnd(B.stock.low + 2, B.stock.full));
  }
  // ---- what you've bought for it (own.ups in store.json). With nothing bought none of this runs, and nobody rolls any extra dice
  setUps(u) { super.setUps(u); if (this.ups.has('roller')) this.broken.delete('hot dog roller'); }      // the new roller went in where the old one was
  usedUp(k, c) { const u = this.count.used || (this.count.used = {}); u[k] = (u[k] || 0) + 1; if (this.chat && c) this.chat.used(k, c); }
  // pet the cat, a slushie, a coffee, and on the way home a go on the claw machine
  detour(c) {
    const d = (c.steps || this.B.steps)[c.step + 1]; if (!d || !this.open || c.vend || c.polite || c.by || (c.kids || []).length) return null; const T = c.tried || (c.tried = {});
    if (d.do === 'line') for (const [k, p] of STOPS) if (this.ups.has(k) && !T[k] && this.clear(k, c)) { T[k] = 1; if (!(c.cup && k !== 'cat') && this.r() < p) return { do: 'stop', k }; }
    if (d.do === 'leave' && this.ups.has('claw') && !T.claw && this.isFree('claw', c)) { T.claw = 1; if (this.r() < .3) return { do: 'claw' }; } return null;
  }
  next(c) { const d = this.ups.size ? this.detour(c) : null; if (!d) return super.next(c); c.do = d; c.stT = c.wait = 0; START[d.do](this, c, d); }
  extras2(dt) {
    if (this.grab) this.grab.t += dt; const k = this.cat; if (k && (k.t -= dt) <= 0) this.cat = k.a === 'happy' ? { a: 'stretch', t: 1.8 } : null; if (!k && this.ups.has('cat') && (this.catT = (this.catT || 20) - dt) <= 0) { this.catT = this.rnd(30, 60); this.cat = { a: this.r() < .5 ? 'wash' : 'stretch', t: 2.6 }; } if (this.loafT > 0) this.loafT -= dt;
    const q = this.reply; if (q && (q.t -= dt) <= 0) { this.reply = null; if (!q.w.leaving) this.say(q.w, q.key, { now: true }); }
    for (const c of this.cust) {
      if (c.dog > 0) c.dog -= dt; if (!c.cup || c.out || c.st !== 'stand' || (c.cupT = (c.cupT || 0) + dt) < 4 || c.sipped || c.stage === 'pour' || c.stage === 'sugar') continue; c.sipped = true; this.hear('tea_sip', c.x, c.y);
      if (c.cup !== 'coffee' && c.town && this.r() < .4) { c.act = { do: 'freeze', t: 2.6, hold: true }; this.count.froze = (this.count.froze || 0) + 1; this.say(c, 'freeze', { now: true }); }      // too fast
    }
  }
  // a spot can also be a plain place on the floor: 'pt:120,94,up'
  at(name) { if (typeof name === 'string' && name.startsWith('pt:')) { const [x, y, f] = name.slice(3).split(','); return [+x, +y, f || null]; } return super.at(name); }
  spotFor(s, w, k) { return s === '$spill' ? 'pt:' + (k.spill.x + (k.spill.x > 200 ? -9 : 9)) + ',' + k.spill.y + ',' + (k.spill.x > 200 ? 'right' : 'left') : s === '$cust' ? 'pt:' + (k.cust.x + 11) + ',' + Math.min(97, k.cust.y) + ',left' : s === '$goods' ? this.reachFrom(this.B.goods[k.dish], w) : s; }
  // where to fill a shelf from. Somebody's standing there: another bit of the same shelf, or squeeze in next to them
  reachFrom(g, w) { const f = [g.shelf, ...g.spots].find(x => this.isFree(x, w)); if (f) return f; const [x, y] = this.at(g.shelf), q = this.beside(x, y, w); return q ? 'pt:' + q.join() + ',up' : g.shelf; }
  // ---- what's on the shelves
  slotOf(d) { return Object.keys(this.slots).find(s => this.slots[s].k === d) || null; }
  has(d) { const s = this.slotOf(d); return s ? this.slots[s].n > 0 : (this.stock[d] || 0) > 0; }
  spotsOf(d) { const s = this.slotOf(d); return s ? this.B.slots[s].spots : this.B.goods[d] ? this.B.goods[d].spots : []; }
  taking(d) { const s = this.slotOf(d); if (s) { this.slots[s].n--; this.slots[s].sold++; } else this.stock[d]--; }
  level(d) { const n = this.stock[d] || 0, f = this.B.stock.full; return n <= 0 ? 'empty' : n <= f * .55 ? 'half' : 'full'; }
  shopping(c) {
    const out = [], L = Object.entries(this.B.goods).filter(([d, g]) => g.w && !(c.kids && g.no_kids)); let n = 1 + Math.floor(Math.pow(this.r(), 1.5) * 4);
    for (const s of Object.keys(this.slots)) { const q = this.slots[s]; if (q.k && q.p > 0 && this.r() < q.p) out.push(q.k); }
    n += out.length; while (out.length < n && L.length) { let k = this.r() * L.reduce((a, x) => a + x[1].w, 0), i = 0; while (i < L.length - 1 && (k -= L[i][1].w) > 0) i++; out.push(L.splice(i, 1)[0][0]); }
    return out.sort(() => this.r() - .5);
  }
  // ---- who comes in
  inside() { return this.cust.filter(c => !c.by && !c.vend && !c.out && !c.kidOf && !(c.do && c.do.do === 'claw')).length; }
  arrive(who) {
    who = who || (this.o.next && this.o.next(this.r, this)) || null; if (!who || this.known(who.id)) return null;
    if (this.queue.length >= this.B.line.length || this.inside() >= this.B.room) {          // full up: they look in and keep walking
      this.count.turned++; if (!this.isFree(this.B.look)) return null; const c = this.person(Object.assign({}, who, { bring: null, pal: null }), this.end()); c.turned = true;
      if (!this.go(c, this.B.look, () => { c.lookT = 1.6; c.dir = 'up'; c.emote = { k: 'dots', t: 1.6 }; this.say(c, c.town ? 'line_full' : ''); })) this.away(c); return c;
    }
    const kid = who.bring && !this.known(who.bring.id) ? who.bring : null; if (who.pal && !this.known(who.pal.id)) this.pal = Object.assign({ with: who.id }, who.pal);
    this.count.came++; const c = this.person(who, this.end()); c.kids = [];
    if (kid) { const k = this.person(kid, [c.x + (c.x < 100 ? -13 : 13), c.y]); k.speed = c.speed + 6; k.hush = true; k.kidOf = c; k.do = { do: 'with' }; c.kids.push(k); }
    c.list = this.shopping(c); c.got = []; this.next(c); return c;
  }
  arrivals(dt) {
    super.arrivals(dt); if ((this.vendT -= dt) > 0) return; this.vendT = this.B.vend_every / (this.open ? Math.max(.4, Math.min(2, this.busy)) : .5) * this.rnd(.5, 1.5);
    const w = this.o.next && this.o.next(this.r, this, true); if (!w || w.bring || this.known(w.id)) return; const D = Object.keys(this.B.machines).filter(m => this.works(m) && this.B.machines[m].good && this.isFree(this.B.machines[m].at)); if (!D.length) return;
    const c = this.person(Object.assign({}, w, { bring: null, pal: null }), this.end()); c.vend = this.pick(D); c.steps = this.B.vend_steps; this.next(c);
  }
  // a girl with her mom or dad: right beside them the whole time, and out the door when they go
  kid(c) {
    const p = c.kidOf; if (c.goNow) { const e = c.goNow; c.goNow = null; return this.exit(c, e); } if (p.gone || c.on || c.st === 'hop') return;
    // whoever's ahead waits up for the other one
    const left = q => { let n = 0, x = q.x, y = q.y; for (const [a, b] of q.path || []) { n += Math.hypot(a - x, b - y); x = a; y = b; } return n; }, d = p.st !== 'walk' || p.on ? 0 : c.near ? left(c) - left(p) : Math.hypot(p.x - c.x, p.y - c.y) - 24; if (!p.pace) p.pace = p.speed; p.speed = p.pace * (d > 16 ? .4 : 1); c.speed = (p.pace + 6) * (d < -20 ? .25 : 1);
    const [x, y] = p.spot && p.st === 'walk' ? this.at(p.spot) : [p.x, p.y]; if (c.st === 'walk') { if (!c.near || Math.hypot(c.near[0] - x, c.near[1] - y) < 6) return; } else if (c.near && Math.hypot(c.near[0] - x, c.near[1] - y) < 6) { if (p.st === 'stand') c.dir = p.dir; return; }
    const to = q => q && (Math.hypot(q[0] - c.x, q[1] - c.y) <= 4 || this.walk(c, q[0], q[1])); if (to(this.beside(x, y, c))) { c.near = [x, y]; return; }
    c.near = null; if (Math.hypot(p.x - c.x, p.y - c.y) > 22) to(this.beside(p.x, p.y, c));      // no room there: keep close, and look again
  }
  // a place to stand next to them: on the floor, and never where somebody else is about to stand
  places() { return placesOf(this.B); }
  // free, and nobody standing right there or on their way to it (somebody's kid, waiting next to them)
  clear(s, c) { const [x, y] = this.at(s); return this.isFree(s, c) && ![...this.cust, ...this.staff].some(p => { if (p === c || p.gone) return false; const q = p.st === 'walk' && p.path && p.path.length ? p.path[p.path.length - 1] : [p.x, p.y]; return Math.abs(q[0] - x) < 9 && Math.abs(q[1] - y) < 6; }); }
  beside(x, y, c) {
    const f = this.floors.on(x, y).f, near = (p, a, b) => Math.abs(p[0] - a) < 8 && Math.abs(p[1] - b) < 5, KEEP = this.keep || (this.keep = placesOf(this.B));      // (not this.places(): the car wash has one of its own that does something else)
    const ok = (a, b) => a > f.x + 5 && a < f.x + f.w - 5 && b > f.y && b < f.y + f.h && !this.floors.blocks.some(q => a > q[0] - 5 && a < q[0] + q[2] + 5 && b > q[1] - 1 && b < q[1] + q[3] + 1) && !KEEP.some(p => near(p, a, b) && !(p[0] === x && p[1] === y)) && ![...this.cust, ...this.staff].some(p => p !== c && p !== c.kidOf && near(p.st === 'walk' && p.path && p.path.length ? p.path[p.path.length - 1] : [p.x, p.y], a, b));
    for (const [dx, dy] of [[12, 1], [-12, 1], [10, 0], [-10, 0], [7, 7], [-7, 7], [7, -7], [-7, -7], [0, 8], [0, -7], [14, 5], [-14, 5], [14, -5], [-14, -5]]) if (ok(x + dx, y + dy)) return [x + dx, y + dy]; return null;
  }
  // ---- time
  step(dt) {
    super.step(dt); dt = Math.max(0, Math.min(.1, +dt || 0)); if (!dt) return; for (const q of this.belt) q.t += dt; if (this.jamT > 0) this.jamT -= dt; if (this.bellT > 0) this.bellT -= dt; if (this.stripT > 0) this.stripT -= dt; if (this.ups.size) this.extras2(dt);
    if (!this.open && !this.shut && !this.cust.some(c => !c.by && !c.vend) && this.staff.every(w => w.desk && w.st === 'stand')) this.shut = true;
    if ([...this.staff, ...this.cust].some(p => p.on === 'door')) { if (!this.bell0) { this.bell0 = true; this.bellT = .6; } } else this.bell0 = false; if (this.staff.some(p => p.on === 'strips')) this.stripT = .35;
    if (this.open && (this.spillT -= dt) <= 0) { this.spillT = this.rnd(45, 110) / Math.max(.6, Math.min(2, this.busy)); this.spill(); }
  }
  spill() {
    const L = this.cust.filter(c => c.town && c.stage === 'reach' && c.y > 80 && c.got.length && !c.bubble); if (!L.length || this.spills.length > 1) return;
    const c = this.pick(L), K = this.places(), ok = q => { const [a, b] = this.at(this.spotFor('$spill', null, { spill: q })); return ![[q.x, q.y], [a, b]].some(([x, y]) => this.floors.inBlock(x, y) || y > 97 || K.some(p => Math.abs(p[0] - x) < 9 && Math.abs(p[1] - y) < 4)); };
    const at = [[14, 2], [-14, 2], [16, -4], [-16, -4], [0, -9], [22, 1], [-22, 1]].map(([a, b]) => ({ x: Math.round(c.x + a), y: Math.round(c.y + b) })).filter(ok); if (!at.length) return; const { x, y } = at[0];
    this.spills.push({ id: ++this.n2, x, y, t: this.t, k: this.n2 % 3 }); c.emote = { k: 'dots', t: 2 }; this.hear('splash', x, y); this.say(c, 'spill', { now: true }); this.note('a spill');
  }
  // the ones who let go of a job half done put it back so somebody else can do it
  quit(w) { this.unclaim(w, w.task); super.quit(w); }
  unclaim(w, k) {
    if (!k) return; if (k.dish && this.claims[k.dish] === w) delete this.claims[k.dish]; if (k.spill && k.spill.by === w) k.spill.by = null;
    const c = k.cust; if (c) { if (c.bagger === w) c.bagger = null; if (c.helper === w) { c.helper = null; if (c.lent) { c.lent = false; c.carry = 'bag'; } } if (c.ringing && c.serving === w) { c.serving = null; c.ringing = false; this.belt = []; } }
  }
  // closing: nobody new, but whoever's in here finishes and pays
  close(now) { if (now) return super.close(now); this.open = false; }
  // tired of waiting: the basket goes down, and what was in it goes back
  walkOut(c) { for (const d of c.got || []) { const s = this.slotOf(d); if (s) { this.slots[s].n++; this.slots[s].sold--; } else this.stock[d] = Math.min(this.B.stock.full, this.stock[d] + 1); } c.got = []; c.basket = false; super.walkOut(c); }
  goHome(w, off) { this.unclaim(w, w.task); super.goHome(w, off); }
  setOpen(on) { if (on !== this.open && on) { this.claims = {}; this.belt = []; for (const c of this.cust) c.bagger = c.helper = null; } super.setOpen(on); }
  whoFor(m) {
    if (m.who !== 'shelf') return super.whoFor(m); if (!!m.shut !== !!this.shut) return null;
    const L = this.cust.filter(c => !c.out && !c.kidOf && !c.bubble && !c.act && c.stage === 'reach' && (!m.town || c.town) && (!m.at || c.spot && c.spot.startsWith(m.at))); return L.length ? this.pick(L) : null;
  }
}

// ---------------------------------------------------------------- a customer's trip
const { START, DOING, FIND, BEGIN, FX } = PARTS, V = w => w.voice || 'staff';
Object.assign(START, {
  shelves(S, c) { c.i = 0; c.stage = null; c.t0 = S.t; },
  carry(S, c) { c.heavy = c.got.length >= 4 && !c.polite; if (!c.heavy || !S.staff.some(w => !w.leaving && (w.you || w.roles.includes('stock')) && w.spot !== 'till')) return S.next(c); c.askT = 9; S.go(c, S.B.carry_spot) || S.next(c); },
  vend(S, c) { c.stage = 'go'; const M = S.B.machines[c.vend]; if (!S.go(c, M.at, () => { c.stage = 'coin'; c.useT = 1.3; c.t = 0; })) { c.by = c.out = true; const [x, y] = S.end(); S.walk(c, x, y, () => S.away(c)); } }
});
Object.assign(DOING, {
  // the list, one thing at a time. A basket first if it's more than one
  shelves(S, c, st, dt) {
    if (c.st !== 'stand') return;
    if (c.list.length > 1 && !c.basket && c.stage !== 'basket') { if (S.isFree(S.B.baskets)) { c.stage = 'basket'; if (S.go(c, S.B.baskets, () => { c.useT = .5; })) return; } else if ((c.lookT = (c.lookT || 0) + dt) < 3) return; c.basket = true; c.stage = null; return; }
    if (c.stage === 'basket') { if ((c.useT -= dt) > 0) return; c.basket = true; c.stage = null; S.hear('pickup', c.x, c.y); return; }
    if (c.stage === 'reach') {
      if ((c.useT -= dt) > 0) return; const d = c.reach;
      if (c.took == null) { c.took = S.has(d); if (c.took) { S.taking(d); c.got.push(d); c.holding = d; c.useT = CUSTOMER_ART; c.t = 0; if (S.r() < .4) S.hear('grocery_rustle', c.x, c.y); return; } S.count.missed++; S.missing[d] = (S.missing[d] || 0) + 1; c.emote = { k: 'dots', t: 2 }; if (c.town) S.say(c, 'empty'); c.useT = 1; return; }
      if (c.cool != null) { c.cool = null; S.hear('fridge_close', c.x, c.y); } c.took = null; c.holding = null; c.reach = null; c.stage = null; c.i++; c.lookT = 0; return;
    }
    if (c.i >= c.list.length) { if (!c.got.length) { S.count.nothing++; return S.exit(c); } if (S.queue.length < S.B.line.length) return S.next(c); S.tire(c, dt, { patience: 60 }); return; }
    const d = c.list[c.i], f = S.spotsOf(d).filter(x => S.isFree(x, c));
    if (!f.length) { c.lookT = (c.lookT || 0) + dt; if (c.lookT > 3) { c.lookT = 0; c.tries = (c.tries || 0) + 1; if (c.tries > 6) { c.i++; c.tries = 0; } else c.list.push(c.list.splice(c.i, 1)[0]); } return; }
    const sp = S.pick(f); c.stage = 'walk'; if (!S.go(c, sp, () => { c.stage = 'reach'; c.reach = d; c.took = null; c.t = 0; c.useT = S.rnd(1.2, 3); if (/^cooler/.test(sp)) { c.cool = +sp.slice(-1); S.hear('fridge_open', c.x, c.y); } })) { c.stage = null; c.i++; }
  },
  // four things or more is a heavy bag: somebody can take it out to the curb for them. If nobody comes they manage
  carry(S, c, st, dt) {
    if (c.st !== 'stand') return; if (c.lent) { if (!c.helper && c.atCurb) { c.lent = false; c.carry = 'bag'; S.next(c); } return; }
    if (c.helper) return; if ((c.askT -= dt) <= 0) S.next(c);
  },
  vend(S, c, st, dt) {
    if (c.stage === 'go' || (c.useT -= dt) > 0) return; const M = S.B.machines[c.vend], d = M.good;
    if (c.stage === 'coin') {
      S.hear('coin_drop', c.x, c.y); if (!S.has(d) || !S.works(c.vend)) { S.count.missed++; S.missing[d] = (S.missing[d] || 0) + 1; c.emote = { k: 'dots', t: 2 }; return S.exit(c); }
      if (c.town && c.vend === S.B.kicks && S.r() < .12) { c.stage = 'kick'; c.useT = 1.5; c.t = 0; S.jamT = 1.4; S.count.jam++; c.emote = { k: 'dots', t: 1 }; S.hear('thwack', c.x, c.y); return; } c.stage = 'drop'; c.useT = .7; S.drop1 = { m: c.vend, t: S.t }; S.hear('vending', c.x, c.y); return;
    }
    if (c.stage === 'kick') { c.stage = 'drop'; c.useT = .7; S.drop1 = { m: c.vend, t: S.t }; S.hear('vending', c.x, c.y); if (S.r() < .5) S.say(c, 'kick', { now: true }); return; }
    if (c.stage === 'drop') { S.taking(d); S.count.vend++; c.holding = d; c.stage = 'take'; c.useT = .9; return; } S.exit(c);
  }
});

Object.assign(START, {
  stop(S, c, st) { c.stage = 'to'; if (!S.go(c, st.k, () => { c.stage = st.k === 'cat' ? 'pet' : 'pour'; c.useT = st.k === 'cat' ? 2.8 : 2.4; c.t = 0; if (st.k === 'cat') S.cat = { a: 'happy', t: 2.8 }; else { c.cup = st.k === 'coffee' ? 'coffee' : S.r() < .65 ? 'blue' : 'red'; c.cupT = 0; S.hear(st.k === 'coffee' ? 'coffee' : 'cereal_pour', c.x, c.y); } })) S.next(c); },
  claw(S, c) { c.stage = 'to'; c.goes = 0; if (!S.go(c, 'claw', () => { c.stage = 'coin'; c.useT = 1.2; c.t = 0; })) S.next(c); }
});
Object.assign(DOING, {
  stop(S, c, st, dt) {
    if (c.stage === 'wait') { if (S.queue.length < S.B.line.length) { c.stage = null; return S.next(c); } S.tire(c, dt, { patience: 60 }); return; }
    if (c.stage === 'to' || (c.useT -= dt) > 0) return;
    if (c.stage === 'pet') { S.usedUp('cat', c); c.emote = { k: 'heart', t: 2 }; if (c.town && S.r() < .45) { c.stage = 'loaf'; c.useT = 2.6; c.t = 0; S.loafT = 9; S.cat = null; S.say(c, 'cat_loaf', { now: true }); return; } }      // the bread they came for is the bread she's on. Very slowly
    if (c.stage === 'loaf') { c.loaf = true; S.count.loaf = (S.count.loaf || 0) + 1; S.hear('grocery_rustle', c.x, c.y); }
    if (c.stage === 'pour') { S.usedUp(st.k, c); if (st.k === 'coffee' && c.town && S.r() < .25) { c.stage = 'sugar'; c.useT = 5; c.t = 0; S.count.sugar = (S.count.sugar || 0) + 1; S.say(c, 'sugar', { now: true }); return; } }
    c.stage = 'wait';      // no room in the line yet: stay here till there is
  },
  // a quarter, the claw goes down, gets one, and lets go. Every time
  claw(S, c, st, dt) {
    if (c.stage === 'to' || (c.useT -= dt) > 0) return;
    if (c.stage === 'coin') { S.hear('coin_drop', c.x, c.y); S.puff('coin', c.x, c.y - 20, .8); if (!c.goes++) S.usedUp('claw', c); S.count.grabs = (S.count.grabs || 0) + 1; S.grab = { t: 0, toy: Math.floor(S.r() * 6), x: Math.floor(S.r() * 9) }; c.stage = 'play'; c.useT = GRAB; c.t = 0; return; }
    if (c.stage === 'play') { S.grab = null; S.hear('wah', c.x, c.y); c.emote = { k: S.r() < .5 ? 'mad' : 'dots', t: 2 }; if (S.r() < .6) S.say(c, 'claw_lose', { now: true }); c.stage = c.goes < 3 && S.open && S.r() < .4 ? 'again' : 'done'; c.useT = 1.8; return; }
    if (c.stage === 'again') { c.stage = 'coin'; c.useT = 1; c.t = 0; return; } c.stage = null; S.next(c);
  }
});

// ---------------------------------------------------------------- what needs doing
const free = (S, x) => !x.by;
Object.assign(FIND, {
  shelf_low(S, w, j) {
    if (!S.open) return null; const L = S.menuAll.filter(d => !S.claims[d] && S.stock[d] <= S.B.stock.low && !(S.B.goods[d].machine && !S.works(S.B.goods[d].machine))); if (!L.length) return null; L.sort((a, b) => S.stock[a] - S.stock[b]);
    return { dish: L[0], age: S.stock[L[0]] <= 0 ? 12 : 0 };
  },
  spill(S) { const s = S.spills.find(q => !q.by); return s ? { spill: s, age: Math.min(30, S.t - s.t) } : null; },
  heavy(S) { const c = S.cust.find(q => q.do && q.do.do === 'carry' && q.st === 'stand' && !q.helper && !q.lent && !q.out && q.carry === 'bag'); return c ? { cust: c, age: 9 - c.askT } : null; }
});
Object.assign(BEGIN, {
  shelf_low(S, w, k) { S.claims[k.dish] = w; }, spill(S, w, k) { k.spill.by = w; }, heavy(S, w, k) { k.cust.helper = w; }, to_bag(S, w, k) { k.cust.bagger = w; }
});
Object.assign(FX, {
  hello(S, w, k) { k.cust.ringing = true; k.cust.rung = 0; S.belt = []; if (S.r() < .3) S.say(w, V(w) + '_order'); else if (k.cust.asks && k.cust.town) S.say(k.cust, 'ask'); if (S.ups.has('roller') && k.cust.town && !S.reply && S.r() < .14 && S.say(k.cust, 'legend', { now: true })) { S.count.legend = (S.count.legend || 0) + 1; S.reply = { w, key: V(w) + '_legend', t: 3.4 }; } },
  ring(S, w, k) { const c = k.cust; if (c.out) return 'quit'; const d = c.got[c.rung]; c.rung++; S.belt.push({ d, t: 0 }); S.hear('memo_beep', w.x, w.y); if (c.rung < c.got.length) { k.t = k.t0; return 'over'; } },
  paying(S, w, k) { const c = k.cust; c.pays = c.id === 'dot' ? 'coins' : S.r() < .3 ? 'coin' : 'pay'; c.t = 0; if (c.pays === 'coins') { k.t += 2.4; k.t0 = k.t; } },
  paid(S, w, k) { const c = k.cust; c.pays = null; S.hear('register', w.x, w.y); S.puff('coin', c.x, c.y - 20, .8); S.count.ordered++; },
  bag0(S, w, k) { if (k.cust.bagged) k.t = .1; },
  bagged(S, w, k) {
    const c = k.cust; if (c.bagger && !c.bagged) return 'again'; S.belt = []; c.ringing = false; c.serving = null; c.basket = false; c.carry = 'bag'; S.count.served++; S.count.sold += c.got.length; S.done.push({ n: S.count.served, list: c.list.slice(), got: c.got.slice(), rung: c.rung });
    if (S.r() < .3) S.say(w, V(w) + '_serve'); const i = S.queue.indexOf(c); if (i >= 0) S.queue.splice(i, 1); if (S.ups.has('roller') && !c.polite && !c.cup && !(c.kids || []).length && S.r() < .4) { c.dog = 30; S.puff('steam', 122, 48, 1.4); S.usedUp('roller', c); } S.next(c);
  },
  bag_it(S, w, k) { const c = k.cust; if (c.out || !c.ringing) return 'quit'; if (c.rung < c.got.length) return 'again'; c.bagged = true; c.bagger = null; S.count.bagged++; S.hear('grocery_rustle', w.x, w.y); },
  fill(S, w, k) { S.stock[k.dish] = S.B.stock.full; delete S.claims[k.dish]; S.count.stocked++; if (S.r() < .25) S.say(w, V(w) + '_stock'); },
  take_bag(S, w, k) { const c = k.cust; if (c.out || c.carry !== 'bag') return 'quit'; c.carry = null; c.lent = true; c.atCurb = false; S.go(c, S.B.curb_cust, () => { c.atCurb = true; }); if (S.r() < .5) S.say(w, V(w) + '_carry'); },
  hand_over(S, w, k) { const c = k.cust; if (c.out || c.gone) return 'quit'; if (!c.atCurb) return 'again'; c.lent = false; c.helper = null; c.carry = 'bag'; w.carry = null; S.count.carried++; c.emote = { k: 'heart', t: 2 }; S.next(c); },
  mopped(S, w, k) { S.spills = S.spills.filter(q => q !== k.spill); S.count.mopped++; }
});

// ---------------------------------------------------------------- helping out (help.js): the jobs with a bubble over them
const low = S => S.menuAll.filter(d => !S.B.goods[d].machine && !S.claims[d] && S.stock[d] <= S.B.stock.full * .8);
const HELP = {
  lists: {
    line_front: () => [],
    shelf_low: S => low(S).map(d => ['g' + d, { dish: d }]),
    spill: S => S.spills.filter(q => !q.by).map(q => ['m' + q.id, { spill: q }]),
    heavy: S => { const x = FIND.heavy(S); return x ? [['h' + x.cust.key, x]] : []; },
    to_bag: S => { const c = S.queue[0]; return c && c.ringing && c.rung > 0 && !c.bagged && !c.bagger && !c.out ? [['b' + c.key, { cust: c }]] : []; }
  },
  id: (when, x) => when === 'shelf_low' ? 'g' + x.dish : when === 'spill' ? 'm' + x.spill.id : when === 'heavy' ? 'h' + x.cust.key : when === 'to_bag' ? 'b' + x.cust.key : x.cust ? 'c' + x.cust.key : '',
  good: (S, k, w) => k.job.when === 'spill' ? S.spills.includes(k.spill) : k.job.when === 'to_bag' ? !!k.cust.ringing && !k.cust.bagged : k.job.when === 'heavy' ? k.cust.do.do === 'carry' && k.cust.helper === w : true,
  letGo: (S, k, w) => S.unclaim(w, k),
  at: (S, q) => { if (q.spill) return [q.spill.x, q.spill.y - 6]; if (q.dish) { const [x, y] = S.at(S.B.goods[q.dish].shelf); return [x, y - 26]; } if (q.job && q.job.when === 'to_bag') return [154, 44]; return [q.cust.x, q.cust.y - 24]; }
};

// the little label when you tap somebody
export function storeTag(S, p, T, B) {
  const nm = d => ((B.goods[d] || (B.things || {})[d] || {}).name) || '', k = p.task, job = p.desk ? 'bills' : k && k.job.when;
  const key = p.kidOf ? 'kid' : p.worker ? (job ? 'w_' + job : 'w_rest') : p.by ? 'by' : p.mad ? 'mad' : p.vend ? (p.stage === 'kick' ? 'kick' : p.out ? 'by' : 'vend') : p.out || p.turned ? 'leave' : p.do && p.do.do === 'stop' ? 'at_' + p.do.k : p.do && p.do.do === 'claw' ? 'at_claw' : p.do && p.do.do === 'carry' ? 'heavy' : p.ringing ? 'pay' : p.do && p.do.do === 'line' ? 'line' : p.reach ? 'shelf' : 'shop';
  return String(T[key] || '{name}').replace('{name}', p.name || T.somebody || '').replace('{item}', nm(k && k.dish)).replace('{what}', nm(p.reach || (p.vend && B.machines[p.vend].good)));
}
