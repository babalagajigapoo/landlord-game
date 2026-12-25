// Slippery When Washed: cars wait on the street, turn in at the booth, pay, get the bugs sprayed off, and ride the belt through the
// soap, the brushes, the rinse, the wax and the blower. Then towels, a vacuum if they paid for one, and back out over the curb.
// Built on sim.js (the floors, the walking, who works on what). No drawing here. The rules are in data/biz/wash.json.
// Now and then somebody leaves a window open, or the top down, or a couch in the back. Never Kelly's own people: theirs always come out right.
import { plan, Sim, PARTS, seedOf, dice } from './sim.js';
import { StoreSim } from './store.js';
import { LaundrySim } from './laundry.js';
import * as WU from './washups.js';

export function planWash(L, R) {
  const [x0, x1] = L.world.x, [y0, y1] = L.world.y, floors = Object.fromEntries(Object.entries(R.floors));
  const B = plan(Object.assign({}, L, { floors, blocks: [], things: {}, picture: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } }), R);
  B.floors.forEach(f => { f.open = !!R.floors[f.id].open; }); B.rest = [...new Set(Object.values(R.rests))]; B.K = L.cars; B.ground = L.ground_y; B.tag = washTag; B.help = HELP; return B;
}
// who drives what. The ones with names match the shift game. Everybody else: always the same car, picked by their id
const CARS = { roni: ['hatch', 'teal'], dot: ['boat', 'maroon'], lonnie: ['van', 'blue'], lg_hannah: ['lifted', 'blue'], lg_alexis: ['sedan', 'silver'], lg_pablo: ['midpickup', 'orange'], lg_baileys_dez: ['suv3', 'green'], lg_baileys_kelly: ['suv3', 'green'], lg_phil: ['dually', 'red'] };   // the real five's own (Kelly 2026-12-23; Mabel's cars4, no maker's anything)
const COLORS = { sedan: ['red', 'blue', 'silver', 'white'], hatch: ['yellow', 'green', 'orange', 'teal'], pickup: ['red', 'black', 'white', 'green'], van: ['white', 'blue', 'silver', 'black'], ragtop: ['red', 'yellow'] };
const SHAPES = ['sedan', 'sedan', 'sedan', 'hatch', 'hatch', 'hatch', 'pickup', 'pickup', 'van', 'van', 'ragtop'], ON_FOOT = new Set(['gerald', 'feather']), VOICES = new Set(['dot', 'gerald', 'roni', 'feather', 'lonnie']);
export const BODY = { sedan: 42, hatch: 36, pickup: 46, van: 44, ragtop: 40, boat: 50, lifted: 50, midpickup: 46, suv3: 50, dually: 58 };
export function carOf(id) { if (ON_FOOT.has(id)) return null; const own = Object.keys(CARS).find(k => id === k || id.startsWith(k + '_')); if (own) return CARS[own]; const r = dice(seedOf('car' + id)), s = SHAPES[Math.floor(r() * SHAPES.length)]; return [s, COLORS[s][Math.floor(r() * COLORS[s].length)]]; }
const PARENTS = ['lg_baileys_kelly', 'lg_baileys_dez'], CHAIRS = ['chair_1', 'chair_2', 'chair_3', 'chair_4'], STAND = ['wr_stand_1', 'wr_stand_2'];
// whose job it is, first to last. Somebody further down the list only steps in when it's been waiting a while
const FRONT = ['booth', 'front', 'wash', 'glass'], TURN = { car_pay: FRONT, car_neutral: FRONT, car_spray: ['wash', 'front', 'glass'], car_glass: ['glass', 'wash', 'front'], car_towel: ['dry', 'vac'], car_wet: ['dry', 'vac'], car_vac: ['vac', 'dry'] };
const ease = u => u * u * (3 - 2 * u), KERB_IN = [6, 58], RIGHT = 640;

export class WashSim extends Sim {
  // o.signs: { free: how many of today's cars have a free one coming, wet: is it raining or snowing } (signs.js)
  constructor(B, o = {}) {
    super(B, o); this.places(); this.staff.forEach(w => { if (!w.desk) { const [x, y] = this.at(w.rest); this.drop(w); this.take(w, w.rest); w.x = x; w.y = y; } }); this.cars = []; this.claim = {}; this.soap = B.soap.low + 2 + Math.floor(this.r() * (B.soap.full - B.soap.low - 1)); this.belt = true;
    Object.assign(this.count, { free: 0, soaked: 0, window: 0, top: 0, back: 0, couch: 0, soapy: 0, neutral: 0, towels: 0, vacs: 0, glass: 0, undone: 0, stops: 0 });
  }
  loopOn(n) { const L = this.cars.filter(k => k.st === 'belt'); return n === 'shower_loop' ? L.some(k => k.x > 90 && k.x < 225) : this.belt && !!L.length; }
  at(name) { if (typeof name === 'string' && name.startsWith('pt:')) { const [x, y, f] = name.slice(3).split(','); return [+x, +y, f || null]; } return super.at(name); }
  // everybody has their own place to stand, by what they do. Two of a kind: the next free one
  addWorker(w, i, inPlace) {
    const T = this.B.rests, used = this.staff.filter(p => !p.leaving).map(p => p.rest), L = [...(w.roles || []).map(r => T[r]), T[''], ...this.B.rest].filter(Boolean), rest = L.find(r => !used.includes(r) && !(r === 'booth' && (w.roles || [])[0] !== 'booth')) || L.find(r => !used.includes(r)) || T[''];
    return super.addWorker(w, this.B.rest.indexOf(rest), inPlace);
  }
  // the booth is behind the belt: you can only get in or out while there's no car across the way. Somebody on their own stays out front
  inBack(p) { return p.y > 69 && p.y < 86 && p.x < 60; }
  gateShut() { return (this.cars || []).some(k => k.st === 'belt' && k.x - k.w / 2 < 66); }
  go(p, spot, then) { if (p.worker) { const [x, y] = this.at(spot); if (this.inBack(p) !== this.inBack({ x, y }) && this.gateShut()) return false; } return super.go(p, spot, then); }
  // who looks after what, by who's here today. One person: everything. Two: one at the front, one at the back, because it's a long walk between them.
  // Three or more: somebody can sit in the booth
  places() {
    const W = this.staff.filter(w => !w.leaving && !w.you && !w.desk), sig = W.map(w => w.id + w.roles[0]).join(); if (sig === this.posted) return; this.posted = sig; const P = W.map(w => ({ booth: 'booth', wash: 'wash', dry: 'dry', vac: 'vac', glass: 'glass' })[w.roles[0]] || 'wash'), dries = i => W[i].roles.some(r => r === 'dry' || r === '*');
    if (W.length === 1) P[0] = 'all'; else if (W.length === 2) { let b = P.findIndex(p => p === 'dry'); if (b < 0) b = P.findIndex((p, i) => p !== 'booth' && dries(i)); if (b < 0) b = 1; P[b] = 'dry'; P[1 - b] = 'front'; }
    else if (W.length) {
      P.forEach((p, i) => { if (p === 'booth' && P.indexOf('booth') < i) P[i] = 'wash'; }); if (!P.includes('dry')) { let b = P.findIndex((p, i) => p === 'wash' && P.indexOf('wash') < i && dries(i)); if (b < 0) b = P.findIndex((p, i) => p === 'vac' && dries(i)); if (b < 0) b = P.findIndex((p, i) => p === 'wash' && dries(i)); if (b >= 0) P[b] = 'dry'; }
      if (!P.includes('wash')) { let b = P.findIndex((p, i) => p === 'dry' && P.indexOf('dry') < i); if (b < 0) b = P.indexOf('booth'); if (b >= 0) P[b] = 'front'; }
    }
    const T = Object.assign({ all: this.B.rests.wash, front: this.B.rests.wash }, this.B.rests), used = []; W.forEach((w, i) => { w.post = P[i]; w.rest = [T[P[i]], T[''], ...this.B.rest].find(r => r && !used.includes(r) && (r !== 'booth' || P[i] === 'booth')); used.push(w.rest); });
  }
  get crewed() { return this.staff.some(w => !w.leaving && !w.desk); }
  // whose job it is: the ones who put it first, then anybody who can once it's been waiting a while
  turnOf(w, j, age) {
    const O = TURN[j.when], n = p => !p.roles.some(r => r === '*' || j.roles.includes(r)) ? 99 : p.post === 'all' ? 0 : O.includes(p.post) ? O.indexOf(p.post) : 9, me = n(w), inside = w.rest === 'booth' && O === TURN.car_pay;
    if (this.inBack(w) !== inside && this.gateShut()) return false; return me < 99 && (age > 9 || !this.staff.some(p => p !== w && !p.leaving && !p.off && !p.you && n(p) < me));
  }
  spotFor(s, w, k) {
    if (s === '$pay') return w.rest === 'booth' ? 'booth' : 'pay_out';
    if (s === '$pad') return w.spot === 'pad_1' || w.spot === 'pad_2' ? w.spot : this.isFree('pad_1', w) ? 'pad_1' : 'pad_2';
    if (s === '$vac') return k.vac; return s;
  }
  freeVac() { for (const n of [1, 2]) if (this.works('vacuum ' + n) && this.isFree('vac_' + n)) return 'vac_' + n; return null; }

  // ---- who comes in
  arrive(who) {
    who = who || (this.o.next && this.o.next(this.r, this)) || null; if (!who || this.known(who.id)) return null; const own = carOf(who.id); if (!own) return this.onFoot(who); const pol = !!who.polite;
    if (pol && (this.queue.length > 1 || PARENTS.includes(who.id) && PARENTS.some(p => this.known(p)) || who.bring && this.known(who.bring.id))) return null;      // Kelly's own people never sit in a long line: they come another time
    this.count.came++; const full = this.queue.length >= this.B.room;
    if (full) this.count.turned++; const c = this.person(Object.assign({}, who, { bring: null, pal: null }), [RIGHT, 0]); if (VOICES.has(who.id)) c.hush = false; c.kids = []; c.do = { do: 'car' };
    const k = c.car = { key: c.key, c, shape: own[0], colour: own[1], w: BODY[own[0]], x: RIGHT, y: this.B.K.near, sx: -1, st: 'street', t: 0, claim: {}, kids: c.kids }; c.inCar = k; this.cars.push(k);
    if (full) { k.st = 'by'; k.x = Math.min(-50, ...this.cars.filter(q => q.st === 'by').map(q => q.x - 70)); k.y = this.B.K.far; k.sx = 1; c.turned = true; this.sync(k); return c; }
    if (who.bring) { const q = this.person(who.bring, [RIGHT, 0]); q.hush = true; q.kidOf = c; q.inCar = k; q.do = { do: 'with' }; c.kids.push(q); }
    else if (who.id === 'lonnie' && !this.known('feather') && who.feather !== false && this.r() < .5) { const q = this.person({ id: 'feather', name: 'Feather', voice: 'feather', tenant: true }, [RIGHT, 0]); q.rides = true; q.kidOf = c; q.inCar = k; q.do = { do: 'with' }; c.kids.push(q); }
    if (who.pal && !this.known(who.pal.id)) this.pal = Object.assign({ with: who.id }, who.pal);
    const W = this.B.wants; let r = this.r(); k.wash = Object.keys(W).find(x => (r -= W[x]) < 0) || 'basic'; if (who.id === 'dot') { k.wash = 'wax'; k.look = true; } else if (/^lg_phil/.test(who.id)) { k.wash = 'soap'; k.self = true; } else if (k.wash !== 'detail' && this.r() < this.B.self_vac) k.self = true; if (this.ups.size) WU.car(this, c, k);
    c.free = !pol && this.r() < ((this.o.signs || {}).free || 0); k.slip = pol || who.id === 'dot' ? null : this.slipFor(who.id, k); this.queue.push(c); this.sync(k); return c;
  }
  // what's going to go wrong, if anything
  slipFor(id, k) {
    if (id === 'roni') return this.r() < .6 ? 'window' : null; if (id === 'lonnie') return this.r() < .6 ? 'back' : null; if (this.r() >= this.B.slip) return null;
    const P = Object.entries(this.B.slips).filter(([n]) => n === 'top' ? k.shape === 'ragtop' && !(this.o.signs || {}).wet : n === 'couch' ? k.shape === 'pickup' : n === 'window' ? k.shape !== 'ragtop' : true); let r = this.r() * P.reduce((a, q) => a + q[1], 0); return (P.find(q => (r -= q[1]) < 0) || P[0])[0];
  }
  // no car: Gerald watches the brushes, Feather's in for the coffee
  onFoot(who) { const c = this.person(who, this.end()); c.kids = []; c.hush = !VOICES.has(who.id) || who.hush && who.id !== 'gerald' && who.id !== 'feather'; c.foot = true; c.steps = [{ do: who.id === 'feather' ? 'wash_coffee' : 'wash_watch' }, { do: 'leave' }]; this.next(c); return c; }
  sync(k) { for (const p of [k.c, ...k.kids]) if (p.inCar === k) { p.x = k.x; p.y = k.y; } }
  away(c) { super.away(c); if (c.car && this.ups.size) WU.gone(this, c); if (c.car) { this.cars = this.cars.filter(k => k !== c.car); for (const q of c.kids) super.away(q); } }

  // ---- people on foot and cars, over the same two curbs
  onKerb([a, b], but) { return [...this.staff, ...this.cust].some(p => p !== but && !p.inCar && p.y > 100 && p.y < 132 && p.x > a - 4 && p.x < b + 4); }
  kerbs() { const L = []; for (const k of this.cars) { if (k.st === 'turn') L.push(KERB_IN); if (k.st === 'out') L.push([k.x - 32, k.x + 46]); } return L; }
  move(p, dt) {
    if (p.inCar) { p.t += dt; if (p.bubble && (p.bubble.t -= dt) <= 0) p.bubble = null; if (p.act && (p.act.t -= dt) <= 0) p.act = null; if (p.emote && (p.emote.t -= dt) <= 0) p.emote = null; return; }
    if (p.st === 'walk' && p.path && p.path.length) {
      const [x] = p.path[0], s = Math.sign(x - p.x), stop = (p.y > 100 && p.y < 132 && s && this.kerbs().some(([a, b]) => s > 0 ? p.x <= a && p.x > a - 9 && x > a : p.x >= b && p.x < b + 9 && x < b)) ;
      if (stop) { p.held = true; p.t += dt; if (p.bubble && (p.bubble.t -= dt) <= 0) p.bubble = null; return; }
    }
    if (this.ups.size && WU.busy(this, p, dt)) return;      // waving at the tube man
    super.move(p, dt);
  }

  // ---- time
  step(dt) {
    dt = Math.max(0, Math.min(.1, +dt || 0)); if (!dt) return; super.step(dt); this.places(); this.drive(dt); if (this.ups.size) WU.step(this, dt);
    if (!this.open && !this.shut && !this.cust.some(c => !c.by) && this.staff.every(w => w.desk && w.st === 'stand')) this.shut = true;
  }
  get speed() { return this.B.speed * (this.works('brushes') ? 1 : .6) * (this.works('blower') ? 1 : .8) * (this.you ? 1.7 : 1); }
  farClear(x, back, front) { return !this.cars.some(q => (['by', 'off', 'pull', 'out'].includes(q.st)) && q.x > x - back && q.x < x + front && q.x !== x); }
  padFree(n) { return !this.cars.some(k => k.pad === n); }
  // the real five's cars are longer (Hannah's truck, the Baileys' SUV 50, Phil's dually 58): a pad only if it fits beside whoever's on the other one,
  // and the belt stops short of a long car on the first pad, so two cars never sit in one place
  padFits(n, k) { const at = this.B.K.pads[n]; return this.padFree(n) && !this.cars.some(q => q !== k && q.pad != null && q.pad !== n && Math.abs(q.x - at) < (q.w + k.w) / 2 - 2); }
  stopAt(k) { const q = this.cars.find(c => c !== k && c.pad === 0); return q ? Math.min(this.B.K.exit, q.x - (q.w + k.w) / 2 + 1) : this.B.K.exit; }
  canGo(k) {      // off the booth and onto the belt
    const alone = !this.crewed; if (!alone && !(k.paid && k.sprayed)) return false; if (k.claim.glass || k.claim.pay || k.claim.spray) return false;
    if (k.slip === 'neutral' && !k.rolled && !alone) { if (!k.park) { k.park = true; k.parkT = this.t; this.count.neutral++; k.c.emote = { k: 'dots', t: 2.4 }; } return false; } if (this.soap <= 0 && !alone) return false;
    return !this.staff.some(w => w.path && w.path.some(q => q[2] && q[2].kind === 'gate'));
  }
  drive(dt) {
    const K = this.B.K, G = this.B.ground, go = (k, x, v) => { const d = x - k.x, m = v * dt; k.x += Math.abs(d) <= m ? d : Math.sign(d) * m; k.rolling = Math.abs(d) > .01; return Math.abs(d) <= m; };
    const ride = this.cars.filter(k => k.st === 'belt'), was = this.belt; this.belt = !ride.some(k => k.x >= this.stopAt(k) && !this.padFits(0, k)); if (was && !this.belt) this.count.stops++;
    for (const k of [...this.cars]) {
      const c = k.c; k.t += dt; k.rolling = false;
      if (k.st === 'street') {
        const i = this.queue.indexOf(c); let to = K.line + (i + (this.cars.some(q => (q.st === 'turn' || q.st === 'pull') && q.t < 1) ? 1 : 0)) * K.gap; if (to > k.x) to = Math.max(k.x, K.line + i * K.gap); const cross = this.cars.some(q => q.st === 'out'); if (cross && k.x >= 486) to = Math.max(to, 486); { const f = i > 0 && this.queue[i - 1].car; if (f) to = Math.max(to, Math.min(k.x, f.x + (f.w + k.w) / 2 + 6)); } if (this.cars.some(q => q.st === 'pull' && q.t < 1.1 && q.x < k.x && k.x - q.x < 74)) to = Math.max(to, k.x);
        if (k.going) { if (this.farClear(k.x, 130, 66)) { this.queue.splice(i, 1); c.out = true; k.st = 'pull'; k.t = 0; k.x0 = k.x; } this.sync(k); continue; }
        const there = go(k, to, 58); if (there && i < 4) k.lined = true;
        if (i === 0 && there && k.x === K.line && !this.cars.some(q => q !== k && (q.st === 'turn' || q.st === 'booth' || (q.st === 'belt' && q.x < 84))) && !this.onKerb(KERB_IN)) { k.st = 'turn'; k.t = 0; this.queue.shift(); this.hear('car_pass', k.x, k.y); } else if (k.lined && !c.polite && !k.going) this.tire(c, dt, this.B);
      } else if (k.st === 'turn') {
        const u = Math.min(1, k.t / 1.5), e = ease(u); k.x = K.line + (K.booth - K.line) * e; k.y = K.near + (G - K.near) * e; k.sx = -1 + 2 * ease(Math.min(1, u * 1.15)); k.rolling = true; if (u >= 1) { k.st = 'booth'; k.y = G; k.sx = 1; k.t = 0; }
      } else if (k.st === 'booth') { if (this.canGo(k)) { k.st = 'belt'; k.t = 0; this.soap = Math.max(0, this.soap - 1); } }
      else if (k.st === 'belt') {
        if (this.belt) k.x += this.speed * dt; if (k.x + k.w / 2 - 6 > K.soap && !k.hit) { k.hit = true; this.splash(k); }
        if (k.x >= K.exit && this.padFits(0, k)) { k.st = 'roll'; k.pad = 0; k.to = K.pads[0]; k.t = 0; if (k.slip === 'soap') k.soapy = true; }
      } else if (k.st === 'roll') { if (go(k, k.to, 30)) { k.st = 'pad'; k.t = 0; if (k.pad === 1) this.parked(k); } }
      else if (k.st === 'pad') { if (k.pad === 0) this.pad(k); else this.lot(k, dt); }
      else if (k.st === 'out') {
        const u = Math.min(1, k.t / 1.6), e = ease(u); if (k.u0 == null) { const q1 = this.cars.find(q => q !== k && q.pad === 1 && q.st === 'pad' && q.x > k.x0); k.u0 = q1 && q1.x - k.x0 < (q1.w + k.w) / 2 + 34 ? .22 : 0; } const s0 = Math.max(0, u - k.u0) / (1 - k.u0); k.x = k.x0 + 34 * s0 * s0; k.y = G + (K.far - G) * e; k.rolling = true; if (k.y > 106) k.pad = null; if (u >= 1) { k.st = 'off'; k.v = 34; k.y = K.far; }   // (a long car parked on the far pad: drop down a little before sliding right, so it never goes through it)
      } else if (k.st === 'pull') { const e = ease(Math.min(1, k.t / 1.4)); k.y = K.near + (K.far - K.near) * e; k.sx = -1 + 2 * e; k.x = k.x0 + 12 * e; k.rolling = true; if (e >= 1) { k.st = 'off'; k.v = 30; } }
      else if (k.st === 'by' || k.st === 'off') {
        if (k.st === 'by') { k.v = k.x > 40 && k.x < 190 ? 34 : 70; if (k.x > 90 && !c.lookT) { c.lookT = 1; c.emote = { k: 'dots', t: 1.8 }; if (c.town) this.say(c, 'line_full'); } } else k.v = Math.min(90, k.v + 40 * dt);
        for (const q of this.cars) if (q !== k && ['by', 'off', 'pull', 'out'].includes(q.st) && q.x > k.x && q.x - k.x < (q.w + k.w) / 2 + 26) k.v = q.x - k.x < (q.w + k.w) / 2 + 8 ? 0 : Math.min(k.v, q.v || 0); go(k, RIGHT, k.v);
      }
      if ((k.st === 'off' || k.st === 'by') && k.x >= RIGHT) { this.away(c); continue; } this.sync(k);
    }
  }
  // in goes the soap, and with it whatever was left open
  splash(k) {
    const c = k.c, s = k.slip; if (!['window', 'top', 'back', 'couch'].includes(s) || c.polite) return; this.count[s]++; if (s !== 'couch') { c.soaked = true; this.count.soaked++; } k.wetT = this.t; c.emote = { k: 'dots', t: 2.2 }; this.hear('splash', k.x, k.y); this.note(s + ' ' + k.shape);
    this.say(c, VOICES.has(c.id) ? c.id + '_wet' : c.town ? 'wet_' + s : '', { now: true });
  }
  // where the towels are
  pad(k) {
    const c = k.c, pol = !!c.polite, last = (t, d) => pol && this.crewed ? false : k.t > t || !this.crewed || !!d; if (k.claim.towel || k.claim.wet) return;
    if (c.soaked && !c.dried && !last(14)) return; if (k.wash !== 'basic' && !k.towel && !last(26)) return;
    const vac = (k.wash === 'detail' || k.self) && !k.vac && (this.works('vacuum 1') || this.works('vacuum 2')); if (vac || k.look) { if (this.padFits(1, k)) { k.pad = 1; k.st = 'roll'; k.to = this.B.K.pads[1]; k.t = 0; return; } if (k.late == null) k.late = this.t; if (pol || this.t - k.late < 24) return; }
    this.leave(k);
  }
  leave(k) {
    const c = k.c; if (k.claim.vac) return; if (this.onKerb([k.x - 30, k.x + 44]) || this.cars.some(q => q !== k && (q.st === 'out' || q.st === 'street' && q.x > k.x - 58 && q.x < 484 && q.rolling || 0)) || !this.farClear(k.x, 190, 110)) return;
    const T = k.wash !== 'basic' && !k.towel; if (T) this.count.undone++; k.st = 'out'; k.pass = true; k.x0 = k.x; k.t = 0; k.u0 = null; c.out = true; this.count.served++; this.done.push({ who: c.id, polite: !!c.polite, wash: k.wash, slip: k.slip || '', soaked: !!c.soaked, soapy: !!k.soapy, towel: !!k.towel, vac: !!k.vac, free: !!c.free });
    if (k.soapy) { this.count.soapy++; if (c.town) this.say(c, 'soapy', { now: true }); } else if (!c.soaked && k.slip !== 'couch') { if (this.r() < .3) c.emote = { k: 'heart', t: 2 }; if (c.town && this.r() < .35) this.say(c, 'bye'); }
  }
  // by the vacuums: some do it themselves, some leave it to the crew and go and sit down, and Dot walks round his car
  parked(k) {
    const c = k.c, self = !k.look && k.self && k.wash !== 'detail'; k.self = self; k.seen = 0; for (const p of [c, ...c.kids]) { if (self && p !== c || p.rides) continue; p.inCar = null; p.st = 'stand'; p.x = k.x + (p === c ? 0 : -9); p.y = 95; }
    if (k.look) { this.go(c, 'inspect', () => { c.stage = 'look'; c.useT = 6; }); c.stage = 'to'; return; }
    if (self) { c.stage = 'wait'; return; } this.sitout(c);
  }
  sitout(c) {
    const sat = s => () => { c.sitting = s; c.dir = 'down'; c.stage = 'sit'; }, sit = () => { const kid = c.kids.some(q => !q.rides), f = CHAIRS.filter((s, i) => this.isFree(s, c) && (!kid || i < 3 && this.isFree(CHAIRS[i + 1], c.kids[0]))); if (f.length) { const s = kid ? f[0] : this.pick(f); if (this.go(c, s, sat(s))) { if (kid) { c.kidChair = CHAIRS[CHAIRS.indexOf(s) + 1]; this.hold.set(c.kidChair, c.kids[0]); } return; } } const g = STAND.filter(s => this.isFree(s, c)); if (g.length) this.go(c, this.pick(g), () => { c.stage = 'sit'; }); else c.stage = 'sit'; };
    c.stage = 'to'; if (this.r() < .55 && this.isFree('coffee_pot', c)) this.go(c, 'coffee_pot', () => { c.stage = 'pour'; c.useT = 1.8; this.hear('coffee', c.x, c.y); c.then2 = () => { c.carry = 'cup'; c.stage = 'to'; sit(); }; }); else sit();
  }
  lot(k, dt) {
    const c = k.c, pol = !!c.polite;
    if (!c.inCar) {
      if (c.stage === 'look') { if ((c.useT -= dt) > 0) return; this.say(c, 'dot_ok', { now: true }); c.stage = 'back'; }
      else if (c.stage === 'wait') { const v = this.freeVac(); if (v && this.go(c, v, () => { c.stage = 'vac'; c.useT = this.rnd(8, 13); c.t = 0; this.hear('vacuum_off', c.x, c.y); })) c.stage = 'to'; else if (k.t > 20 && !this.works('vacuum 1') && !this.works('vacuum 2')) c.stage = 'back'; }
      else if (c.stage === 'vac') { if ((c.useT -= dt) > 0) return; k.vac = true; this.count.vacs++; c.stage = 'back'; WU.found(this, c, k); }
      else if (c.stage === 'pour') { if ((c.useT -= dt) > 0) return; const f = c.then2; c.then2 = null; f(); }
      else if (c.stage === 'sit' && !k.claim.vac && (k.vac || !this.crewed || (!pol && k.t > 45) || (!this.works('vacuum 1') && !this.works('vacuum 2')))) c.stage = 'back';
      if (c.stage !== 'back' || c.st !== 'stand') return; if (c.act) c.act = null; c.sitting = null; c.kidChair = null; c.stage = 'going'; c.carry = null; this.drop(c); if (!this.walk(c, k.x, 95, () => { c.inCar = k; c.dir = 'right'; })) { c.inCar = k; } return;
    }
    if (c.kids.every(q => q.inCar === k)) this.leave(k);
  }
  kid(c, dt) {
    if (c.rides || c.inCar) return; const p = c.kidOf; if (!p.inCar) return LaundrySim.prototype.kid.call(this, c, dt); const k = p.inCar; c.sitting = null; if (c.behind) { c.path = null; c.st = 'stand'; c.behind = false; }
    if (Math.hypot(c.x - k.x, c.y - 95) < 10) { c.path = null; c.st = 'stand'; c.then = null; this.drop(c); c.inCar = k; return; } if (c.st === 'stand' || c.last !== k) { c.last = k; this.drop(c); if (!this.walk(c, k.x, 95)) c.inCar = k; }
  }
  beside(x, y, c) { return StoreSim.prototype.beside.call(this, x, y, c); }

  // ---- letting go, closing
  exit(c, end) {
    if (!c.car) { c.sitting = null; return super.exit(c, end); } if (c.out || c.car.st !== 'street' || (c.polite && !this.open)) return; c.car.going = true;      // out of the line, as soon as there's room to pull out. (Kelly's own people still get theirs done after closing)
  }
  unclaim(w, k) { if (!k) return; if (k.car) for (const n in k.car.claim) if (k.car.claim[n] === w && k.job && k.job.when === 'car_' + n) delete k.car.claim[n]; if (k.tank && this.claim.tank === w) delete this.claim.tank; if (k.cust && k.cust.car) k.cust.car.working = null; }
  quit(w) { this.unclaim(w, w.task); super.quit(w); }
  goHome(w, off) { this.unclaim(w, w.task); super.goHome(w, off); }
  close(now) { if (now) this.hold.clear(); super.close(now); if (!now) for (const c of [...this.cust]) if (c.foot && !c.out) { c.stage = null; this.exit(c); } }
  whoFor(m) {
    if (!['sitting', 'booth', 'belt'].includes(m.who)) return super.whoFor(m); if (!!m.shut !== !!this.shut) return null;
    const L = this.cust.filter(c => !c.by && !c.out && !c.kidOf && !c.bubble && !c.act && !c.soaked && (!m.town || c.town) && (m.who === 'sitting' ? c.stage === 'sit' : c.inCar && c.car.st === m.who)); return L.length ? this.pick(L) : null;
  }
}

// ---------------------------------------------------------------- the two who come on foot
const { START, DOING, FIND, BEGIN, FX } = PARTS, V = w => w.voice || 'staff';
START.wash_watch = (S, c) => { c.useT = S.rnd(22, 40); c.stage = null; if (!S.go(c, 'watch', () => { c.stage = 'watch'; c.dir = 'up'; })) S.next(c); };
DOING.wash_watch = (S, c, st, dt) => { if (c.stage === 'watch' && (c.useT -= dt) <= 0) { c.stage = null; S.next(c); } };
START.wash_coffee = (S, c) => { c.stage = null; c.useT = S.rnd(18, 34); if (!S.isFree('coffee_pot', c) || !S.go(c, 'coffee_pot', () => { c.stage = 'pour'; c.pourT = 1.8; S.hear('coffee', c.x, c.y); })) S.next(c); };
DOING.wash_coffee = (S, c, st, dt) => {
  if (c.stage === 'pour' && (c.pourT -= dt) <= 0) { c.carry = 'cup'; c.stage = 'to'; const f = CHAIRS.filter(s => S.isFree(s, c)), s = f.length > 1 ? S.pick(f) : STAND.find(q => S.isFree(q, c)); if (!s || !S.go(c, s, () => { c.stage = 'sit'; if (CHAIRS.includes(s)) c.sitting = s; c.dir = 'down'; })) c.stage = 'sit'; }
  else if (c.stage === 'sit' && (c.useT -= dt) <= 0) { c.stage = null; c.sitting = null; c.carry = null; S.next(c); }
};

// ---------------------------------------------------------------- what needs doing
const atBooth = S => S.cars.find(k => k.st === 'booth'), job = (k, S, n, t) => ({ cust: k.c, car: k, age: Math.min(30, t == null ? k.t : t) });
Object.assign(FIND, {
  car_pay(S, w, j) { const k = atBooth(S); return k && !k.paid && !k.claim.pay && S.turnOf(w, j, k.t) ? job(k) : null; },
  car_spray(S, w, j) { const k = atBooth(S); return k && !k.sprayed && !k.claim.spray && S.turnOf(w, j, k.t) ? job(k) : null; },
  car_neutral(S, w, j) { const k = atBooth(S); return k && k.park && !k.rolled && !k.claim.neutral && S.turnOf(w, j, S.t - k.parkT) ? job(k) : null; },
  car_glass(S, w, j) { const k = atBooth(S); return k && !k.glass && !k.claim.glass && !(k.paid && k.sprayed) && S.turnOf(w, j, 0) ? job(k) : null; },
  car_towel(S, w, j) { const k = S.cars.find(q => q.st === 'pad' && q.pad === 0); return k && !k.claim.towel && !k.claim.wet && !k.towel && (k.wash !== 'basic' || k.soapy && k.c.polite) && !(k.c.soaked && !k.c.dried) && S.turnOf(w, j, k.t) ? job(k) : null; },
  car_wet(S, w, j) { const k = S.cars.find(q => q.st === 'pad' && q.pad === 0); return k && k.c.soaked && !k.c.dried && !k.claim.wet && S.turnOf(w, j, k.t) ? job(k) : null; },
  car_vac(S, w, j) { const k = S.cars.find(q => q.st === 'pad' && q.pad === 1), v = k && S.freeVac(); return v && k.wash === 'detail' && !k.c.inCar && !k.look && !k.vac && !k.claim.vac && S.turnOf(w, j, k.t) ? Object.assign(job(k), { vac: v }) : null; },
  tank_low(S, w) { return S.open && !(S.inBack(w) && S.gateShut()) && S.soap <= S.B.soap.low && !S.claim.tank ? { tank: true, age: S.soap ? 0 : 20 } : null; }
});
for (const n of ['pay', 'spray', 'neutral', 'glass', 'towel', 'wet', 'vac']) BEGIN['car_' + n] = (S, w, k) => { k.car.claim[n] = w; };
BEGIN.tank_low = (S, w) => { S.claim.tank = w; };
const free = (k, n) => { delete k.car.claim[n]; };
Object.assign(FX, {
  paid(S, w, k) { const c = k.cust; k.car.paid = true; free(k, 'pay'); if (c.free) { S.count.free++; S.say(w, V(w) + '_free'); } else { S.hear('register', w.x, w.y); if (!S.ups.has('member') || !WU.paid(S, k.car)) S.puff('coin', k.car.x - 4, k.car.y - 24, .8); if (S.r() < .35) S.say(w, V(w) + '_serve'); } },
  sprayed(S, w, k) { k.car.sprayed = true; free(k, 'spray'); },
  neutral(S, w, k) { k.car.rolled = true; k.car.park = false; free(k, 'neutral'); S.say(w, V(w) + '_neutral', { now: true }); },
  glassed(S, w, k) { k.car.glass = true; free(k, 'glass'); S.count.glass++; S.hear('wipe_squeak', w.x, w.y); },
  towel0(S, w, k) { k.car.working = { t0: S.t, secs: k.t0 }; S.hear('towel_whoosh', w.x, w.y); },
  toweled(S, w, k) { k.car.towel = true; k.car.soapy = false; k.car.working = null; free(k, 'towel'); S.count.towels++; },
  dried(S, w, k) { k.cust.dried = true; free(k, 'wet'); S.say(w, V(w) + '_wet', { now: true }); },
  vacced(S, w, k) { k.car.vac = true; free(k, 'vac'); S.count.vacs++; WU.found(S, w, k.car); },
  tank_in(S) { S.soap = S.B.soap.full; delete S.claim.tank; S.count.stocked++; }
});

// ---------------------------------------------------------------- helping out (help.js): the jobs with a bubble over them
const HELP = {
  // you walk in on a line of cars and a tank that's half empty
  begin(S) { S.soap = Math.min(S.soap, Math.floor(S.B.soap.full * .5)); S.spawnT = 0; S.B.K && S.queue.length < 2 && S.arrive(); },
  lists: {
    car_pay: S => { const k = atBooth(S); return k && !k.paid && !k.claim.pay ? [['p' + k.key, job(k)]] : []; },
    car_spray: S => { const k = atBooth(S); return k && !k.sprayed && !k.claim.spray ? [['s' + k.key, job(k)]] : []; },
    car_glass: S => { const k = atBooth(S); return k && !k.glass && !k.claim.glass ? [['g' + k.key, job(k)]] : []; },
    tank_low: S => S.soap <= S.B.soap.full * .6 && !S.claim.tank ? [['tank', { tank: true }]] : []
  },
  id: (when, x) => x.tank ? 'tank' : x.car ? { car_pay: 'p', car_spray: 's', car_glass: 'g' }[when] + x.car.key : '',
  good: (S, k, w) => k.tank ? true : !!k.car && k.car.st === 'booth' && k.car.claim[k.job.when.slice(4)] === w,
  letGo: (S, k, w) => S.unclaim(w, k),
  at: (S, q) => { const j = q.job && q.job.when; if (j === 'tank_low') return [106, 46]; const x = q.car ? q.car.x : 30; return j === 'car_pay' ? [x - 8, 60] : j === 'car_spray' ? [x + 40, 62] : [x + 16, 52]; }
};

// the little label when you tap somebody
export function washTag(S, p, T, B) {
  const k = p.task, job = p.desk ? 'bills' : k && k.job.when, c = p.car, st = c && c.st;
  const key = p.worker ? (job ? 'w_' + job : 'w_rest') : p.by ? 'by' : p.kidOf ? 'kid' : p.mad ? 'mad' : p.out || p.turned ? 'leave' : p.foot ? (p.id === 'feather' ? 'coffee' : 'watch') : !c ? 'leave' : st === 'street' ? 'line' : st === 'turn' ? 'in' : st === 'booth' ? (p.free ? 'free' : 'pay') : p.soaked && !p.dried && (st === 'belt' || st === 'roll' || st === 'pad') ? 'soaked' : st === 'belt' || st === 'roll' ? 'belt' : c.pad === 0 ? 'towel' : c.look ? 'look' : c.self ? 'self' : !p.inCar ? 'room' : 'vac';
  return String(T[key] || '{name}').replace('{name}', p.name || T.somebody || '');
}
