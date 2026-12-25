// The dance club in the game: club.js runs the night, this keeps it on the game's clock and lets you help out.
// By day somebody's practicing. At seven the doors open. The program goes round again till it's late, and then the lights come up.
import { ClubSim, DANCERS } from './club.js';
import { ClubView } from './clubview.js';
import { clubLook } from './clubwho.js';
import { PARTS } from './sim.js';

export class ClubNight extends ClubSim {
  // o: what the game knows about today: open, phase ('night', 'day', 'dark'), hour(), program { order, gary, fog }, and everything club.js takes
  constructor(B, o = {}) {
    const p = o.program || {}; super(B, Object.assign({}, o, { order: p.order, gary: p.gary, day: !o.open }));
    this.o1 = o; this.want = !!o.open; this.fogMax = { lo: 1.4, mid: 3, hi: 4 }[p.fog] || 4; this.fogT = 6; this.fogN = 0; this.round1 = 0;
    if (!o.open && o.phase === 'dark') { this.staff = []; this.hold.clear(); this.day = false; this.shut = true; this.ph = 'shut'; }
  }
  hour() { return this.o.hour ? this.o.hour() : 26; }
  // just walked in: the night's already as far along as the clock says
  walkIn(h) { if (this.shut) return this; if (this.day) return this.run(20); this.upTo(h); this.heard.length = 0; return this; }
  setStaff() {}                                                         // (they came with the place, and they stay)
  setOpen(on) { on = !!on; if (on === this.want) return; this.want = on; if (!on) { if (this.shut || this.ph === 'closing') return; this.over1 = true; this.k = this.prog.length - 1; if (this.ph === 'open' || this.ph === 'gap') this.closeUp(); return; }      // whoever's on finishes first
    this.again1(on); }
  again1() { const n = new ClubNight(this.B, Object.assign({}, this.o1, { open: true, phase: 'night', ups: { has: [...this.ups] } })); n.o.talk = this.o.talk; n.o.clean = this.o.clean; for (const k of Object.keys(this)) delete this[k]; Object.assign(this, n); }
  // the fifth number's done and it's not late yet: from the top. (Raven's got her cape down. Gary's had his turn)
  closeUp() {
    if (this.over1 || this.hour() >= 25) return super.closeUp(); this.round1++; this.k = -1; this.ph = 'gap'; this.phT = 13; this.brk = false; this.done = this.done.gary ? { gary: true } : {}; if (this.cape) { this.cape = false; const w = this.who('raven'); if (w) { w.set = 'raven'; w.lk = null; } }
  }
  comings(dt) { const k = this.k, last = this.prog.length - 2; if (!this.over1 && this.hour() < 25 && k > last) { this.k = last; super.comings(dt); this.k = k; } else super.comings(dt); }
  step(dt) {
    super.step(dt); if (this.fogTo > this.fogMax) this.fogTo = this.fogMax; for (const w of [...this.staff]) if (w.you) this.worker(w, dt);
    if (this.you) { for (const s of this.B.seats) if (s.glass > 1) s.glass = 1; if (!this.fogLow && (this.fogT -= dt) <= 0) { this.fogLow = true; this.fogN++; } if ((this.glassT -= dt) <= 0) { this.glassT = this.rnd(5, 9); const L = this.B.seats.filter(s => !s.stool && !s.by && !s.glass); if (L.length) this.pick(L).glass = 1; } } else this.fogLow = false;
  }
  // while you're helping, they leave it to you for a bit: the rope, the coats, the light for the next number
  leaves(when, x) { const j = this.you && this.you.jobs.find(q => q.when === when); return !!j && this.you.leaves(j, x); }
  program(dt) { if (this.ph === 'ready' && this.you && this.leaves('club_light', (HELP.lists.club_light(this)[0] || [0, {}])[1])) this.phT = Math.max(this.phT, .3); super.program(dt); }
  irene(dt) { const c = this.queue[0], I = this.who('irene'); if (this.you) { this.rudeAt = -1; if (c && c.ready && I && !I.leaving && this.leaves('club_door', { cust: c })) { I.looks = 0; I.stop = 0; return; } } const n = this.count.let || 0; super.irene(dt); if ((this.count.let || 0) > n && !(c && c.rude)) this.count.served++; }
  letIn(c) { this.queue.shift(); c.ready = false; c.doorBy = null; this.count.let = (this.count.let || 0) + 1; this.count.served++; this.step1(c); }
  patron(c, dt) { if (this.you && c.do && c.do.do === 'coats' && !c.going && !c.coated && c.st === 'stand' && !c.out && this.isFree('coats', c)) { c.coated = c.going = true; this.go(c, 'coats'); return; } if (this.you && c.going && c.do && c.do.do === 'coats' && c.spot === 'coats' && c.st === 'stand' && this.leaves('club_coat', { cust: c })) c.at1 = 0; super.patron(c, dt); }
  spotFor(s, w, k) { return s === '$glass' ? 'from:' + k.seat.id : s; }
  loopOn() { return !this.day && !this.shut && this.seated().length > 2; }
}

export class ClubNightView extends ClubView {
  constructor(canvas, B, o = {}) { super(canvas, B, o); const F = o.art && o.art.frames; if (F && !F.icon_coat) { const c = F.coat_rack, r = F.rope; F.icon_coat = [c[0], c[1], 12, 14]; F.icon_rope = [r[0], r[1], 9, 16]; } }      // two small pictures for Help out, cut from bigger ones
  person(p) { if (p.you && p.lk && !p.capOff) { p.capOff = true; if (p.lk.look) p.lk = { look: clubLook(p.lk.look) }; } super.person(p); }      // (you leave the red cap at the door too)
  draw() { super.draw(); if (this.over) this.over(this.v.ctx, this.v); }
}

// ---------------------------------------------------------------- helping out (help.js): the club's own jobs. Nobody but the dancers goes on the stage
export const HELP = {
  lists: {
    club_door: S => { const c = S.queue[0]; return c && c.ready && !c.rude && !c.doorBy ? [['d' + c.key, { cust: c }]] : []; },
    club_coat: S => S.cust.filter(c => c.going && c.do && c.do.do === 'coats' && c.spot === 'coats' && c.st === 'stand' && !c.coatBy).map(c => ['c' + c.key, { cust: c }]),
    club_light: S => S.ph === 'ready' && !S.lightBy ? [['l' + S.round1 + '_' + S.k, { light: 'l' + S.round1 + '_' + S.k }]] : [],
    club_fog: S => S.fogLow && !S.fogBy ? [['f' + S.fogN, { fog: 'f' + S.fogN }]] : [],
    club_glass: S => S.B.seats.filter(s => s.glass && !s.by && !s.glassBy && !s.stool).slice(0, 3).map(s => ['g' + s.id, { seat: s }])
  },
  id: (when, x) => when === 'club_door' ? 'd' + x.cust.key : when === 'club_coat' ? 'c' + x.cust.key : when === 'club_glass' ? 'g' + x.seat.id : x.light || x.fog,
  good: (S, k) => k.job.when === 'club_door' ? S.queue[0] === k.cust : k.job.when === 'club_coat' ? k.cust.do.do === 'coats' : k.job.when === 'club_light' ? S.ph === 'ready' : k.job.when === 'club_glass' ? !!k.seat.glass && !k.seat.by : true,
  letGo(S, k) { const w = k.job.when; if (w === 'club_door') k.cust.doorBy = null; if (w === 'club_coat') k.cust.coatBy = null; if (w === 'club_light') S.lightBy = null; if (w === 'club_fog') S.fogBy = null; if (w === 'club_glass') k.seat.glassBy = null; },
  at: (S, q) => q.cust ? [q.cust.x, q.cust.y - 24] : q.light ? [431, 42] : q.fog ? [411, 84] : [q.seat.drink[0], q.seat.drink[1] - 6],
  begin(S) { S.fogT = 5; S.glassT = 7; S.fogLow = false; S.fogBy = S.lightBy = null; for (const s of S.B.seats) s.glassBy = null; const L = S.B.seats.filter(s => !s.stool && !s.by && !s.glass); for (let i = 0; i < 3 && L.length; i++) L.splice(Math.floor(S.r() * L.length), 1)[0].glass = 1; },
  eye: S => { const w = S.you && S.you.w; return w ? Math.max(150, Math.min(372, w.x + (w.x < 270 ? 50 : -20))) : 150; }
};
Object.assign(PARTS.BEGIN, {
  club_door: (S, w, k) => { k.cust.doorBy = w; }, club_coat: (S, w, k) => { k.cust.coatBy = w; }, club_light: (S, w) => { S.lightBy = w; }, club_fog: (S, w) => { S.fogBy = w; }, club_glass: (S, w, k) => { k.seat.glassBy = w; }
});
Object.assign(PARTS.FX, {
  club_in: (S, w, k) => { k.cust.doorBy = null; if (S.queue[0] !== k.cust) return 'quit'; S.letIn(k.cust); },
  club_coat: (S, w, k) => { const c = k.cust; c.coatBy = null; if (!c.going || c.do.do !== 'coats') return 'quit'; c.going = false; c.at1 = 0; S.step1(c); },
  club_light: S => { S.lightBy = null; if (S.ph === 'ready') S.phT = 0; },
  club_fog: S => { S.fogBy = null; S.fogLow = false; S.fogT = S.rnd(10, 15); S.fog = Math.max(S.fog, 1.7); },
  club_glass: (S, w, k) => { k.seat.glass = 0; k.seat.glassBy = null; }
});
// the little label when you tap somebody
export function clubTag(sim, p, T, B) {
  const d = (p.do || {}).do, k = p.you ? 'me' : DANCERS.includes(p.id) ? (p.st === 'act' || p.st === 'two' && p.id !== 'gary' ? 'on' : sim.next1 === p && ['intro', 'coming', 'ready'].includes(sim.ph) ? 'next' : p.id === 'gary' && !sim.day ? 'gary' : p.y > 14 ? 'stage' : sim.day ? 'day' : 'back') : p.worker ? (sim.day ? 'w_day' : 'w_' + p.id) : p.by ? 'by' : p.out ? 'leave' : d === 'rope' ? 'rope' : d === 'coats' ? 'coats' : d === 'change' ? 'change' : p.seat2 && p.seat2.stool ? 'bar' : d === 'watch' ? 'watch' : ['dance', 'ask', 'lost'].includes(d) ? 'up_' + d : 'in';
  return String(T[k] || '{name}').replace('{name}', p.name || B.names[p.id] || T.somebody || '');
}
