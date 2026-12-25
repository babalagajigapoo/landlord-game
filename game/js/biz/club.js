// A night at the dance club, seen from the side: what happens in it. No drawing here (clubview.js), so a robot can run a whole night in a second.
// The people, doors, floors and lines work like the diner's (sim.js). What's different: there's a program. One number after another, each with its
// own ending, and a room full of people watching. Nothing here touches money or the save.
// Always: everybody's a grown-up and in full costume. Nobody but the dancers ever goes on the stage: no walkway joins it to the room.
import { plan, Sim } from './sim.js';
import * as CU from './clubups.js';

const CUSS = /\b(shit\w*|damn\w*|hell|ass|asshole\w*|bitch\w*|bastard\w*|piss\w*|crap\w*|fuck\w*|wtf|tf|what the f)\b/i;
export const DANCERS = ['celestia', 'raven', 'sunshine', 'mercedes', 'diamond', 'gary'], STAFF = ['norris', 'irene', 'harvey'];
const MAIN = DANCERS.slice(0, 5);

// lines.txt as it is: which section, who says it, who answers, and when it may be heard
export function readClub(txt, R) {
  const L = [], W = Object.entries(R.when || {}), T = Object.entries(R.topics || {}).map(([k, v]) => [k, new RegExp(v, 'i')]); let sec = '';
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const l = raw.trim(); if (!l) continue; if (l.startsWith('## ')) { sec = l.slice(3); continue; } if (l[0] === '#') continue;
    const s = /^NORRIS/.test(sec) ? 'norris' : /^THE DRESSING/.test(sec) ? 'dress' : /^IRENE/.test(sec) ? 'irene' : /^HARVEY/.test(sec) ? 'harvey' : /^REGULARS/.test(sec) ? 'regulars' : /^YOUR TENANTS/.test(sec) ? 'tenant' : null; if (!s) continue;
    const w = W.filter(([, p]) => p.some(x => l.startsWith(x))).map(x => x[0]), parts = l.replace(/^\* /, '').split(' / ').map((q, i) => { const m = /^([A-Z]+): (.+)$/.exec(q); return m ? { who: m[1].toLowerCase(), text: m[2] } : { who: s === 'dress' || s === 'regulars' ? '?' : s, text: q }; });
    L.push({ s, raw: l, parts, when: w[0] || (s === 'norris' ? 'break' : 'any'), also: w.slice(1), topics: T.filter(t => t[1].test(l)).map(t => t[0]), cuss: CUSS.test(l) });
  }
  return L;
}
// the layout and the rules put together (the floors are the club's own: see club.json)
export function planClub(L, R) {
  const B = plan(L, R); B.floors = R.floors; B.blocks = R.blocks_only; B.seats = Object.entries(L.seats).map(([id, s]) => ({ id, table: s.table ? 'table_' + s.table : id, x: s.at[0], y: s.at[1], face: s.face, drink: s.drink, stool: !s.table, from: [s.at[0], !s.table ? 96 : s.at[1] < 82 ? 68 : 97] }));
  B.wait = []; B.rest = []; B.beat = 60 / (R.tempo || 106); return B;
}

export class ClubSim extends Sim {
  // o: { seed, busy, day: true = the quiet daytime, order: [five names], gary: which number he walks in on (0-4), next(r, sim) => a tenant or nobody, club: readClub(), clean, talk }
  constructor(B, o = {}) {
    super(B, Object.assign({}, o, { open: false, staff: [], desk: false }));
    this.L = o.club || []; this.shut = false; this.used = new Set(); this.topic = {}; this.scene = null; this.sceneT = 5; this.act = null; this.gary = null; this.garyDone = false; this.done = {};
    this.cape = false; this.mug = null; this.chair = null; this.doorT = 0; this.fogTo = 0; this.fog = 0; this.air = []; this.floorOnes = []; this.ph = 'open'; this.phT = 0; this.k = -1; this.next1 = null; this.oneT = 1; this.jarT = 6; this.jar = 0; this.stat = { ones: 0, claps: 0, drinks: 0, jar: 0, rude: 0, lines: 0, acts: [] };
    this.day = !!o.day; this.open = !this.day; this.busy = o.busy == null ? 1 : o.busy; this.seatOf = {}; for (const r in B.regulars) this.seatOf[B.regulars[r].seat] = r;
    // tonight's program, and which number Gary walks in on. Never the first, never while there's fog, and never Raven's: she's got enough going on
    const p = MAIN.slice(); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } this.prog = o.order || p;
    const g = this.prog.map((n, i) => i).filter(i => i > 0 && ['celestia', 'sunshine', 'mercedes'].includes(this.prog[i])); this.garyIn = o.gary != null ? o.gary : g.length ? this.pick(g) : 1; this.rudeAt = Math.floor(this.rnd(6, 14)); this.people();
  }
  add(id, spot, o = {}) { const [x, y, f] = this.at(spot), p = this.mk({ id, set: id, name: this.B.names[id], worker: true, speed: 36, home: spot, skill: 1, roles: [] }, x, y); Object.assign(p, o); p.dir = f || 'down'; p.spot = spot; this.hold.set(spot, p); this.staff.push(p); return p; }
  who(id) { return this.staff.find(p => p.id === id) || this.cust.find(p => p.id === id); }
  people() {
    const H = this.B.home; for (const n of MAIN) if (!(n === 'mercedes' && this.day)) this.add(n, H[n]);
    if (this.day) { this.add('mercedes', 'desk'); this.add('gary', H.gary); this.add('harvey', 'bar'); const n = this.add('norris', 'coats', { mop: 1 }); Object.assign(n, { x: 84, y: 95, dir: 'right' }); this.drop(n); this.ph = 'day'; this.phT = 2; return; }
    this.add('norris', 'dj', { dir: 'left' }); this.add('irene', 'door_staff', { dir: 'left' }); this.add('harvey', 'bar');
  }
  // ---------------------------------------------------------------- time
  step(dt) {
    dt = Math.max(0, Math.min(.1, +dt || 0)); if (!dt) return; this.t += dt; this.quietT = Math.max(0, this.quietT - dt); this.phT -= dt; this.doorT = Math.max(0, this.doorT - dt);
    this.fog += Math.max(-dt * .7, Math.min(dt * 1.1, this.fogTo - this.fog)); this.listen();
    this.comings(dt); for (const p of [...this.staff, ...this.cust]) this.move(p, dt);
    if (this.day) this.practice(dt); else this.program(dt); this.garyStep(dt); for (const a of [this.act, this.gary]) if (a && a.on) this.perform(a, dt);
    for (const c of [...this.cust]) if (!c.gone) this.patron(c, dt); this.irene(dt); this.harvey(dt); this.idlers(dt);
    if (this.ups.size) CU.step(this, dt); this.things(dt); this.talkStep(dt); for (const f of this.fx) f.t += dt; this.fx = this.fx.filter(f => f.t < f.secs);
  }
  // the beat. song = where the song is, in seconds, when there's one playing (clubview.js says so just before each step). Without one the club counts for itself
  listen() { const b = (this.song == null ? this.t : this.song) / this.B.beat, n = Math.floor(b); this.song = null; this.hit = n !== this.beat0; this.beat0 = n; this.off = b - n; }
  things(dt) {
    for (const a of this.air) { a.t += dt; if (a.t >= a.secs) { a.over = true; if (a.k === 'one' && !a.jar) this.floorOnes.push([Math.round(a.x1), Math.round(a.y1), a.f]); if (a.jar) this.jar++; } } this.air = this.air.filter(a => !a.over); if (this.floorOnes.length > 16) this.floorOnes.splice(0, this.floorOnes.length - 16);
  }
  standing(not) { return super.standing(not).concat(this.staff.filter(p => p !== not && p.st === 'act').map(p => [p.x, p.y])); }
  // what the place looks like at this hour, by letting the evening run up to it. 19 = just open, 20 to 24 = a number each, 25 = closing, 26 = shut
  upTo(hour) {
    const until = f => { for (let t = 0; t < 1500 && !f(); t += .1) this.step(.1); }; if (this.day) { until(() => this.t > 30); return this; }
    if (hour < 20) until(() => this.t > 14); else if (hour < 25) until(() => this.k === Math.floor(hour) - 20 && this.ph === 'act' && this.act && this.act.total > 5 || this.k > Math.floor(hour) - 20); else if (hour < 26) until(() => this.ph === 'closing'); else until(() => this.shut); return this;
  }
  // ---------------------------------------------------------------- the program
  pole(n) { return this.B.points.poles_x[n - 1]; }
  current() { return this.act && this.act.on ? this.act.p.id : null; }
  program(dt) {
    const N = this.who('norris');
    if (this.ph === 'open' && this.phT <= -38) return this.nextNumber();
    if (this.ph === 'gap' && this.phT <= 0 && !this.gary) return this.k + 1 < this.prog.length ? this.nextNumber() : this.closeUp();
    if (this.ph === 'gap' && !this.brk && this.phT < 7 && N) { this.brk = true; this.line('norris', 'break'); }
    if (this.ph === 'intro' && !this.scene && this.phT <= 0 && !(this.gary && this.garyIn === this.k)) { const w = this.next1; if (w.st === 'stand') { this.ph = 'coming'; this.go(w, 'pole_' + this.B.poles[w.id], () => { this.phT = .8; this.ph = 'ready'; }); } }
    if (this.ph === 'ready' && this.phT <= 0 && (this.hit || this.phT < -1.2)) { this.ph = 'act'; this.act = this.begin1(this.next1, this.B.acts[this.next1.id], this.B.poles[this.next1.id]); if (this.r() < .3 && !['diamond', 'celestia'].includes(this.next1.id)) this.line('norris', 'song'); }
    if (this.ph === 'bow' && this.phT <= 0) { const p = this.act.p; this.act = null; this.floorOnes = this.gary ? this.floorOnes : []; this.ph = 'gap'; this.phT = this.rnd(11, 14); this.brk = false; this.go(p, this.B.home[p.id], () => { p.dir = 'up'; }); this.line('norris', 'after_' + p.id); }
    if (this.ph === 'closing') this.closingStep(dt);
  }
  nextNumber(force) {
    this.k++; const id = this.next1id || this.prog[this.k]; this.next1 = this.who(id); this.ph = 'intro'; this.phT = 1.2; this.stat.acts.push(id);
    if (this.k === this.garyIn && !this.garyDone && id === 'mercedes') { this.line('norris', 'gary_early', true); this.enterGary(); } else this.line('norris', id + '_intro', true);
  }
  // A.beats: the steps are counted in beats, not seconds. from: how far from the pole they're standing when they start
  begin1(p, A, pole) { const x = this.pole(pole), u = A.beats ? this.B.beat : 1; this.drop(p); Object.assign(p, { x: x + (A.from || 0), y: 68, st: 'act', dir: 'down', path: null }); return { p, A, pole, x, u, i: -1, t: 0, secs: 0, on: true, total: 0, all: A.steps.reduce((a, s) => a + s[1], 0) * u }; }
  // one number, step by step: [animation or move, how long, 'loop' | 'fit' (stretched to fill it) | 'last' (hold the last frame) | '' (once), what else happens, where]
  // where: at = this far from the pole, to = moving there meanwhile, y = and this far toward the front, high = up the pole (for the light), on = something of theirs that's standing on the floor
  // Each step starts exactly where the last one ended, and the whole number leans a hair faster or slower to stay on the song's beat
  perform(a, dt) {
    const p = a.p, bt = this.B.beat; if (a.A.beats && a.i >= 0) { let e = this.off - a.total / bt; e -= Math.round(e); dt *= 1 + Math.max(-.12, Math.min(.12, e * .5)); }
    if (a.i < 0 && a.A.beats && !this.hit && (a.wait = (a.wait || 0) + dt) < 1.2) return; if (a.i >= 0) { a.t += dt; a.total += dt; } const s = a.A.steps[a.i];
    if (!s || a.t >= a.secs) {
      a.i++; const n = a.A.steps[a.i], o = n && n[4] || {}, more = n && n[3] === 'more'; if (!n) { this.over(a); return; } a.t = s ? Math.min(.1, a.t - a.secs) : 0; a.secs = n[1] * a.u; a.cue = more ? 'wow' : n[3]; a.hit = false; p.hidden = false;
      if (a.to != null) { p.x = a.to; a.to = null; } if (a.toY != null) { p.y = a.toY; a.toY = null; } if (o.at != null) p.x = a.x + o.at;
      p.show = { name: n[0], t: a.t, secs: a.secs, how: n[2], x: a.x, on: o.on }; if (o.to != null) { a.to = a.x + o.to; a.fromX = p.x; } if (o.y != null) { a.toY = 68 + o.y; a.fromY = p.y; }
      if (p.id === 'gary' && s && s[0] === 'gary_finish') this.mug = [a.x + 8, 67];      // it's down on the floor from here on
      if (['wow', 'nuts'].includes(a.cue)) this.nuts(a.secs); if (more) return;
      if (a.cue === 'fog') this.fogTo = 4; if (a.cue === 'glide') { p.plume = { from: p.x, to: p.x - a.x + this.pole(this.B.poles.diamond_to) }; p.hidden = true; this.line('norris', 'fog_on'); }
      if (n[0] === 'diamond_reveal') { p.plume = null; }
      if (a.cue === 'wave') { if (p.id === 'gary') this.line('norris', 'gary_waves'); for (let i = 0; i < 3; i++) this.waveBack(); }
      if (a.cue === 'wow') { this.applause(p.id === 'gary' ? 3 : 1.6, p.id); this.stat[p.id + '_end'] = 1; } if (n[0] === 'gary_finish') this.stat.mugDown = 1;
      return;
    }
    p.show.t = a.t; const u = a.t / a.secs, m = (this.B.moves || {})[s[0]];
    // getting from one place to another: walking, or a step at a time with the frames of the move (a hand on the floor stays where it is)
    const N = m && m.steps || s[1] * 4, g = Math.min(N, Math.floor(a.t / bt * (m && m.steps ? m.per : 4) + 1e-6)) / N; if (a.to != null) p.x = a.fromX + (a.to - a.fromX) * g; if (a.toY != null) p.y = a.fromY + (a.toY - a.fromY) * g;
    a.high = (s[4] || {}).high ? true : s[0].endsWith('_climb') ? u > .5 : s[0] === 'celestia_spin_down' ? u < .55 : s[0] === 'raven_rise' ? u > .5 : s[0] === 'raven_cape' ? u < .72 : s[0] === 'mercedes_hang' ? u < .8 : false;
    if (a.cue === 'cape' && !a.hit && u > .037) { a.hit = true; this.cape = true; this.capeT = this.t; this.gasp(); }
    if (a.cue === 'cards' && !a.hit && u > .5) { a.hit = true; for (let i = 0; i < 9; i++) { const T = this.B.points['table_' + this.pick([3, 5, 6, 6])]; this.air.push({ k: 'card', x0: a.x + 4 + this.rnd(-3, 3), y0: 50, x1: T[0] + this.rnd(-14, 14), y1: T[1] - 9, t: -i * .16, secs: 1.6 + this.rnd(.7), f: i % 4 }); } }
    if (a.cue === 'glide') { p.x = p.plume.from + (p.plume.to - p.plume.from) * Math.min(1, u / .8); a.x = this.pole(this.B.poles.diamond_to); a.pole = u > .5 ? this.B.poles.diamond_to : a.pole; if (this.r() < dt * .9) this.air.push({ k: 'feather', x0: p.x + this.rnd(-8, 8), y0: 44, x1: p.x + this.rnd(-22, 22), y1: 62, t: 0, secs: 2.6, f: 0 }); if (u > .72) this.fogTo = 1; }
    if (p.id === 'celestia' && a.total > 24 && !a.said) { a.said = true; this.line('norris', 'celestia_on'); } if (p.id === 'sunshine' && a.total > 8 && !a.said) { a.said = true; this.line('norris', 'sunshine_on'); }
    // Gary, on somebody else's song
    if (a === this.act && !this.day && this.k === this.garyIn && !this.garyDone && !this.gary && p.id !== 'mercedes' && a.total > a.all * .3) this.enterGary();
    if (!this.day && (this.oneT -= dt) <= 0) { this.oneT = (p.id === 'gary' || a.cue === 'wow' ? .5 : 2.4) * this.rnd(.6, 1.4); this.throwOne(a); }
  }
  over(a) {
    const p = a.p; a.on = false; p.show = null; p.hidden = false; p.st = 'stand'; p.dir = 'down'; this.fogTo = 0; if (this.day) { this.act = null; this.phT = 5; this.go(p, this.B.home[p.id]); return; }
    if (a === this.gary) { p.set = 'gary_nomug'; p.lk = null; this.garyDone = true; this.done.gary = true; this.gary.out = 1.2; return; }
    if (p.id === 'raven' && this.cape) { p.set = 'raven_bare'; p.lk = null; } this.done[p.id] = true; this.stat.ended = (this.stat.ended || 0) + 1; this.ph = 'bow'; this.phT = 3.4; if (p.id === 'raven') this.line('regulars', 'after_cape'); else if (this.r() < .35) this.line('irene', 'clapping');
  }
  // ---- Gary. The back door, a strip of light, and there he is
  enterGary() { if (this.gary || this.garyDone) return; const x = this.pole(this.B.poles.gary); this.gary = { in: 1.3, A: this.B.acts.gary, pole: this.B.poles.gary }; this.doorT = 5; this.hear('door', 404, 58); this.chair = [x + 22, 74]; this.stat.garyDuring = this.act && this.act.on ? this.act.p.id : (this.next1 || {}).id; }
  garyStep(dt) {
    const g = this.gary; if (!g || g.on) return;
    if (g.in != null) { if ((g.in -= dt) > 0) return; g.in = null; const p = this.add('gary', 'back_door'); g.p = p; p.speed = 24; for (const c of this.cust) if (c.id === 'leroy') c.sign = true; this.applause(1.2, 'gary');
      const X = this.chair[0]; this.walk(p, X - 9, 74, () => { p.dir = 'right'; p.push = 1.4; g.push = 1.4; }); return; }
    if (g.push != null) { g.push -= dt; g.p.push = g.push; this.chair[0] += dt * 6; g.p.x += dt * 6; if (g.push > 0) return; g.push = null; g.p.push = 0; this.line('dress', 'gary_on'); this.walk(g.p, this.pole(g.pole) + 8, 69, () => { this.gary = Object.assign(this.begin1(g.p, g.A, g.pole), {}); if (!this.scene) this.line('norris', 'gary_on'); this.garySaid = 1; }); return; }
    if (g.out != null) { if ((g.out -= dt) > 0) return; g.out = null; for (const c of this.cust) c.sign = false; g.p.speed = 36; this.go(g.p, 'microwave', () => { g.p.dir = 'up'; }); this.gary = null; this.floorOnes = []; }
  }
  // ---- by day: somebody practicing with the lights up, no fog and nobody watching
  practice(dt) {
    if (this.ph !== 'day' || this.act || this.phT > 0) return; const L = Object.keys(this.B.practice).filter(n => n !== this.lastP), w = this.who(this.pick(L)); if (!w || w.st !== 'stand') return; this.lastP = w.id; this.act = { p: w, on: false };
    this.go(w, 'pole_' + this.B.poles[w.id], () => { this.act = this.begin1(w, { steps: this.B.practice[w.id] }, this.B.poles[w.id]); });
  }
  // ---- closing: the lights come up and everybody finds their coat
  closeUp() { this.ph = 'closing'; this.phT = 6; this.line('norris', 'closing', true); this.cab = false; this.queue.slice().forEach(c => this.exit(c)); }
  closingStep() {
    if (this.phT > 0) return; const C = this.cust.filter(c => !c.by && !c.out && c.st === 'stand' || c.seat2 && !c.out);
    if (C.length) { this.phT = this.rnd(.5, 1.5); const c = this.pick(C); if (C.length < 5 && !this.cab) { this.cab = true; this.line('irene', 'cab'); } this.exit(c); return; } if (this.cust.some(c => !c.by)) return;
    this.open = false; const order = ['celestia', 'raven', 'sunshine', 'mercedes', 'diamond', 'gary', 'norris', 'harvey', 'irene'], w = order.map(n => this.staff.find(p => p.id === n && !p.leaving)).find(Boolean);
    if (!w) { if (!this.staff.length) { this.ph = 'shut'; this.shut = true; this.fogTo = 0; } return; } if (w.id === 'irene' && this.staff.length > 1) return; if (w.st !== 'stand') { this.phT = .3; return; } this.phT = this.rnd(1.6, 2.6); this.drop(w); w.leaving = true; const gone = () => { this.staff = this.staff.filter(q => q !== w); };
    if (DANCERS.includes(w.id)) { if (!this.walk(w, 404, 62, () => { this.doorT = 1.4; gone(); })) gone(); } else { const [x, y] = this.at('outside'), out = () => { w.speed = 40; if (!this.walk(w, x, y, gone)) gone(); }; if (w.id === 'irene') this.hopTo(w, 95, 92, out); else out(); }
  }
  // ---------------------------------------------------------------- the audience
  comings(dt) {
    if ((this.byT -= dt) <= 0) { this.byT = this.rnd(14, 30); if (!this.shut && !this.day || this.r() < .5) this.passer(); }
    if (this.day || this.ph === 'closing' || this.ph === 'shut' || this.k >= this.prog.length - 1 && this.ph !== 'intro') return;
    for (const id in this.B.regulars) { const g = this.B.regulars[id]; if (g.at != null && this.t >= g.at / Math.max(.5, this.busy) && !g['in' + this.n0()] && !this.came1(id)) { this.arrive1({ id, set: id, name: this.B.names[id], regular: true }); if (g.pal) this.arrive1({ id: g.pal, set: g.pal, name: this.B.names[g.pal], regular: true }); } }
    if ((this.spawnT -= dt) > 0 || this.busy <= 0) return; this.spawnT = this.B.every / this.busy * this.rnd(.6, 1.4); if (this.queue.length >= this.B.line.length) return;
    const t = this.o.next && this.r() < .3 ? this.o.next(this.r, this) : null; if (t && !this.known(t.id)) return this.arrive1(Object.assign({ tenant: true }, t));
    const F = this.B.patrons.filter(p => !this.known(p) && !(this.t - (this.left1 || {})[p] < 60)); if (F.length) this.arrive1({ id: this.pick(F), name: '', pat: true });
  }
  n0() { return ''; }
  came1(id) { return !!(this.came || (this.came = {}))[id]; }
  arrive1(w) { (this.came || (this.came = {}))[w.id] = true; const [x, y] = this.at('outside'), c = this.person(Object.assign({ set: w.pat ? w.id : w.set }, w), [x - (w.id === 'dolores' ? 14 : 0), y]); if (!c.set) delete c.set; this.count.came++; c.nights = Math.round(this.rnd(2, 4)); c.steps = [{ do: 'rope', patience: 200 }, { do: 'coats' }, { do: 'change' }, { do: 'find' }, { do: 'watch' }]; c.clapT = 0; c.sipT = this.rnd(3, 9); this.step1(c); return c; }
  passer() { const F = this.B.patrons.filter(p => !this.known(p)); if (!F.length) return; const id = this.pick(F), i = this.r() < .5 ? 0 : 1, e = this.B.ends, c = this.person({ id, set: id, name: '' }, this.at(e[i])); c.by = c.out = true; this.count.by++; const [x, y] = this.at(e[1 - i]); if (!this.walk(c, x, y, () => this.away(c))) this.away(c); }
  away(c) { (this.left1 || (this.left1 = {}))[c.id] = this.t; super.away(c); }
  step1(c) { c.step++; c.do = c.steps[c.step] || { do: 'leave' }; c.doT = 0; if (c.do.do === 'rope') this.queue.push(c); if (c.do.do === 'leave') this.exit(c); }
  patron(c, dt) {
    if (c.by || c.out) return; const d = c.do.do; c.doT += dt; c.clapT = Math.max(0, (c.clapT || 0) - dt); c.cheer = Math.max(0, (c.cheer || 0) - dt); c.nuts = Math.max(0, (c.nuts || 0) - dt); c.wave = Math.max(0, (c.wave || 0) - dt);
    if (d === 'rope') { const i = this.queue.indexOf(c), s = this.B.line[i]; if (s && c.spot !== s) { if (this.isFree(s, c)) { c.ready = false; this.go(c, s); } } else if (c.st === 'stand') c.ready = i === 0; return; }
    if (c.st !== 'stand') return; if (this.ups.size && CU.patron(this, c, d, dt)) return;      // up for a dance, or lost in the fog
    if (d === 'coats' || d === 'change') { const s = d; if (c.going) { if (c.spot === s && (c.at1 = (c.at1 || 0) + dt) > (d === 'change' ? 2.4 : 1.6)) { c.going = false; c.at1 = 0; this.step1(c); } return; } if (this.r() < (d === 'coats' ? .55 : .12) || !this.isFree(s, c)) { if (d === 'change' && c.doT < 6 && !this.isFree(s, c)) return; return this.step1(c); } c.going = true; this.go(c, s); return; }
    if (d === 'find') {     // the regulars have their own seats. Anybody else: a table, as near the front as they can get, or the bar
      const F = this.B.seats.filter(s => !s.by && !this.seatOf[s.id] || !s.by && this.seatOf[s.id] === c.id), mine = F.find(s => this.seatOf[s.id] === c.id), bar = F.filter(s => s.stool), O = this.B.seat_order, tb = F.filter(s => !s.stool).sort((a, b) => O.indexOf(a.id) - O.indexOf(b.id));
      if (!c.regular || c.id === 'ruben') if (!c.drink && bar.length && this.r() < .75 && !c.sitBar) { const s = this.pick(bar); s.by = c; c.seatId = s.id; c.sitBar = true; c.onlyBar = !c.regular && (this.r() < .35 || !tb.length); this.sitAt(c, s); c.do = { do: 'drinkup' }; c.doT = 0; c.ask = this.t; return; }
      const s = mine || tb[0] || bar[0]; if (!s) { if (c.doT > 8) this.exit(c); return; } s.by = c; c.seatId = s.id; if (!c.drink && !s.stool) c.drink = c.regular ? 1 : null; this.sitAt(c, s); this.step1(c); return;
    }
    if (d === 'drinkup') { if (!c.seat2) return; if (c.ask == null && c.doT > 3) { if (c.onlyBar) { c.do = { do: 'watch' }; return; } if (c.doT < 7) return; const s = this.seat(c.seatId); c.carry = 'glass'; this.hopTo(c, s.from[0], s.from[1], () => { c.seat2 = null; s.by = null; c.seatId = null; c.do = c.steps[3]; c.doT = 0; }); } return; }
    if (d === 'jar') { if (c.spot === 'jar' && (c.at1 = (c.at1 || 0) + dt) > .8) { if (!c.gave) { c.gave = true; this.stat.jar++; this.air.push({ k: 'one', jar: true, x0: c.x, y0: c.y - 12, x1: 277, y1: 68, t: 0, secs: .5, f: 0 }); } if (c.at1 > 1.6) { c.at1 = 0; const s = this.seat(c.seatId); this.sitAt(c, s); c.do = { do: 'watch' }; } } return; }
    if (d === 'watch') {
      if (!c.seat2) return; c.carry = null; if ((c.sipT -= dt) <= 0) { c.sip = c.sip ? 0 : 1; c.sipT = c.sip ? 2.2 : this.rnd(6, 15); if (!c.sip && c.drink) { c.drink -= .22; if (c.drink <= .1) c.drink = 0; } }
      if (c.seen !== this.k && this.ph === 'gap') { c.seen = this.k; c.nights--; if (c.nights <= 0 && !c.regular && this.k < this.prog.length - 2) { c.leaveT = this.rnd(1, 6); } if (this.r() < .16 && this.isFree('jar') && !c.seat2.stool && !c.leaveT) { const s = this.seat(c.seatId); c.do = { do: 'jar' }; c.gave = false; c.at1 = 0; this.take(c, 'jar'); this.hopTo(c, s.from[0], s.from[1], () => { c.seat2 = null; this.go(c, 'jar'); }); return; } }
      if (c.id === 'leroy' && this.garyDone && !this.gary && this.ph === 'gap' && c.leaveT == null) c.leaveT = 14; if (c.leaveT != null && (c.leaveT -= dt) <= 0) this.exit(c);
    }
  }
  exit(c, end) { c.do = c.do || { do: 'leave' }; c.carry = null; if (c.seat2 || c.seatId) { const s = this.seat(c.seatId); if (s) s.glass = c.drink != null && c.seat2 ? Math.max(s.glass || 0, 1) : s.glass; } super.exit(c, end || 'outside'); }
  seated() { return this.cust.filter(c => c.seat2 && !c.out); }
  applause(n, who) { for (const c of this.seated()) { if (c.seat2.stool && this.r() < .5) continue; c.clapT = this.rnd(1.6, 2.6) * Math.min(1.8, n); this.stat.claps++; if (who === 'gary' && n > 2 && !c.seat2.stool && this.r() < .55 || n > 1.3 && this.r() < .12) c.cheer = this.rnd(1.6, 3.2); } this.hear('clap', 230, 80); }
  // the front tables go nuts: on their feet for the whole of it, twice as fast. That's all they do
  nuts(secs) { if (this.day) return; for (const c of this.seated()) if (this.B.nuts.includes(c.seat2.table)) { c.cheer = Math.max(c.cheer || 0, secs); c.nuts = secs; } }
  gasp() { for (const c of this.seated()) if (this.r() < .4) c.emote = { k: 'dots', t: 1.8 }; }
  waveBack() { const L = this.seated().filter(c => !c.seat2.stool); if (L.length) this.pick(L).cheer = 1.4; }
  throwOne(a) { const L = this.seated().filter(c => !c.seat2.stool); if (!L.length) return; const c = this.pick(L), side = this.r() < .5 ? -1 : 1; this.stat.ones++; this.air.push({ k: 'one', x0: c.x + 5, y0: c.y - 14, x1: Math.max(275, Math.min(419, a.p.x + side * this.rnd(11, 22))), y1: this.rnd(72, 76), t: 0, secs: this.rnd(.9, 1.4), f: Math.floor(this.r() * 2) }); }     // onto the stage floor, well clear of whoever's up there
  // ---------------------------------------------------------------- Irene, on the door
  irene(dt) {
    const I = this.who('irene'); if (!I || I.leaving) return; const c = this.queue[0]; I.stop = Math.max(0, (I.stop || 0) - dt); if (!c || !c.ready) { I.looks = 0; return; }
    if (!I.looks) { if (this.rudeAt === this.count.let && !c.regular && !c.tenant && this.B.sirs.includes(c.id) && !c.rude) { c.rude = true; I.stop = 3; } else if (c.id === 'eugene') this.line('irene', 'door_eugene'); else if (!c.regular && this.r() < .4) this.line('irene', this.who('thelma') && this.who('thelma').seat2 && this.r() < .3 ? 'door_knitting' : this.B.sirs.includes(c.id) && this.r() < .6 ? 'door_sir' : 'door'); }
    I.looks = (I.looks || 0) + dt; if (I.looks < (c.rude ? 3 : 2)) return; this.queue.shift(); I.looks = 0; this.count.let = (this.count.let || 0) + 1;
    if (c.rude) { this.stat.rude++; this.exit(c); this.line('irene', 'rude'); return; } c.ready = false; this.step1(c);
  }
  // ---------------------------------------------------------------- Harvey, on the bar
  harvey(dt) {
    const H = this.who('harvey'); if (!H || H.leaving || H.st !== 'stand') return; if (H.busy) { if ((H.busy -= dt) > 0) return; H.busy = 0; const j = H.job; H.doing = null; H.job = null;
      if (j && j.c) { if (j.stage === 1) { H.job = { c: j.c, stage: 2 }; H.busy = .9; H.doing = 'umbrella'; H.t = 0; return; } if (!j.c.out) { j.c.drink = 1; j.c.ask = null; j.c.doT = 0; this.stat.drinks++; if (this.ups.size) CU.poured(this, j.c); if (j.c.id === 'ruben') this.line('harvey', 'ruben_bar'); else if (this.r() < .25) this.line('harvey', 'umbrella'); } } if (j && j.s) { j.s.glass = 0; } return; }
    if (this.ups.size && CU.blend(this, H)) return;
    const c = this.cust.filter(q => q.seat2 && q.ask != null && !q.out).sort((a, b) => a.ask - b.ask)[0]; if (c) { const s = 'pour_' + c.seatId.slice(-1); if (H.spot === s) { H.job = { c, stage: 1 }; H.busy = 1.8; H.doing = 'pour'; H.t = 0; } else this.go(H, s); return; }
    const g = this.B.seats.find(s => s.stool && s.glass && !s.by); if (g) { const s = 'pour_' + g.id.slice(-1); if (H.spot === s) { H.job = { s: g }; H.busy = 1.4; H.doing = 'wipe'; H.t = 0; } else this.go(H, s); return; }
    if ((H.wipeT = (H.wipeT || 5) - dt) <= 0) { H.wipeT = this.rnd(6, 12); if (this.r() < .5) this.go(H, 'pour_' + (1 + Math.floor(this.r() * 4))); else { H.job = {}; H.busy = 2.4; H.doing = 'wipe'; H.t = 0; } }
    if (this.ph !== 'act' && !this.queue.length) for (const s of this.B.seats) if (!s.stool && s.glass && !s.by && (s.glass += dt) > 25) s.glass = 0;      // the tables get cleared between numbers
  }
  // ---------------------------------------------------------------- everybody who's waiting around
  idlers(dt) {
    const N = this.who('norris'); if (N && N.mop && this.day && N.st === 'stand') { const x = N.dir === 'right' ? 262 : 84; N.speed = 11; if ((N.lean = (N.lean == null ? 0 : N.lean) - dt) > 0) return; this.walk(N, x, 96, () => { N.dir = x > 100 ? 'left' : 'right'; N.lean = this.rnd(3, 7); }); N.dir = x > 100 ? 'right' : 'left'; }
    for (const p of this.staff) { if (p.st !== 'stand' || p.leaving || p === this.next1 && this.ph !== 'gap') continue; if (this.day && p.id === 'gary') { if ((p.roam = (p.roam || 12) - dt) <= 0) { p.roam = this.rnd(14, 30); this.go(p, p.spot === 'microwave' ? this.pick(['dress_6', 'rack']) : 'microwave'); } } }
  }
  // ---------------------------------------------------------------- talking: one bit at a time, whole, and never the same one twice in a night
  // who can be heard from: somebody who's there, and not up a pole
  canTalk(id, s) {
    if (s === 'dress') { const p = this.staff.find(q => q.id === id); return !!p && p.y < 14 && p.st === 'stand' && !p.leaving; }
    const p = this.who(id); if (!p || p.leaving || p.out || p.show) return false; if (['norris', 'irene', 'harvey'].includes(id)) return p.st === 'stand' && !p.mop; return !!p.seat2;
  }
  state() { const g = !!this.gary && !!this.gary.on, S = new Set(['any']); if (!this.day) { S.add('tonight'); S.add('irene_any'); } if (this.day) return S; if (this.cape) { S.add('cape'); S.add('after_cape'); } else S.add('has_cape'); if (this.garyDone && !this.gary) { S.add('after_gary'); if (this.stat.garyDuring === 'celestia') S.add('gary_in_celestia'); } if (!this.garyDone && !this.gary) S.add('before_gary'); if (g) S.add('gary_on'); if (this.done.diamond) S.add('after_diamond'); if (this.done.celestia) S.add('after_celestia'); if (this.done.mercedes) S.add('after_mercedes_up'); if (!this.done.sunshine && this.current() !== 'sunshine') S.add('before_sunshine'); if (this.fog > 1.6) S.add('fog_on'); if (this.act && this.act.on && this.act.total > 6 && this.act.p.id !== 'gary') S.add('during'); if (this.seated().filter(c => c.seat2.stool).length > 2) S.add('bar_row'); if (this.who('leroy') && this.ph === 'bow') S.add('clapping'); return S; }
  allowed(l) { return !this.used.has(l.raw) && !(this.ups.size && CU.stale(this, l)) && l.when !== 'never' && !(l.cuss && this.o.clean) && !l.topics.some(t => this.topic[t]) && l.parts.every(q => this.canTalk(q.who, l.s === 'dress' ? 'dress' : l.s)); }
  // say something for this moment, if there's anything left to say. now = it can't wait for a quiet moment
  line(s, when, now) { if (this.o.talk === false || (this.scene && !now)) return false; const L = this.L.filter(l => (l.s === s || when === 'gary_on') && (l.when === when) && this.allowed(l)); return L.length ? this.start1(this.pick(L), now) : false; }
  start1(l, now) { if (this.scene) for (const p of [...this.staff, ...this.cust]) p.bubble = null; this.used.add(l.raw); for (const t of l.topics) this.topic[t] = l.raw; this.stat.lines++; this.scene = { l, i: -1, wait: 0 }; if (l.raw.includes('hinge')) { const e = this.who('eugene'); if (e) e.hinge = true; } this.talkStep(0); return true; }
  talkStep(dt) {
    const c = this.scene; if (c) { if ((c.wait -= dt) > 0) return; c.i++; const q = c.l.parts[c.i], p = q && (q.who === 'tenant' ? c.p : this.who(q.who)); if (!q || !p || p.out || p.leaving) { this.scene = null; this.sceneT = this.rnd(4, 8); return; } const t = 1.7 + q.text.length * .05; p.bubble = { text: q.text, t }; if (p.y < 14 && p.st === 'stand') p.dir = 'down'; c.wait = t + .25; return; }
    if ((this.sceneT -= dt) > 0 || this.o.talk === false || this.shut || this.ph === 'closing') return; this.sceneT = this.rnd(3, 6); const S = this.state(), L = this.L.filter(l => l.s !== 'norris' && l.s !== 'tenant' && !(this.day && l.s !== 'dress') && S.has(l.when) && this.allowed(l)); if (!L.length) return;
    const by = this.pick([...new Set(L.map(l => l.s))]), M = L.filter(l => l.s === by), hot = M.filter(l => l.when !== 'any'); this.start1(this.pick(hot.length && this.r() < .7 ? hot : M));
  }
  // one of your own tenants, spotted (you tapped them)
  spotted(p) { if (!p || !p.tenant || p.spoke || this.scene || p.out) return false; const L = this.L.filter(l => l.s === 'tenant' && !this.used.has(l.raw) && !l.topics.some(t => this.topic[t])); if (!L.length) return false; const l = this.pick(L); p.spoke = true; this.used.add(l.raw); for (const t of l.topics) this.topic[t] = l.raw; this.scene = { l, p, i: -1, wait: 0 }; this.talkStep(0); return true; }
  // the test page's "this one next": straight to somebody's number (Gary just walks in)
  force(id) {
    if (this.day || this.shut || this.ph === 'closing') return; if (id === 'gary') { this.garyDone = false; const g = this.staff.find(p => p.id === 'gary'); if (g && !this.gary) { this.staff = this.staff.filter(p => p !== g); this.drop(g); } this.mug = null; return this.enterGary(); }
    if (this.act) { const p = this.act.p; this.act = null; p.show = null; p.hidden = false; p.plume = null; p.st = 'stand'; this.fogTo = 0; const [x, y] = this.at(this.B.home[p.id]); Object.assign(p, { x, y, dir: 'up' }); this.take(p, this.B.home[p.id]); } this.scene = null; const w = this.who(id); if (!w) return; if (id === 'raven') { this.cape = false; w.set = 'raven'; w.lk = null; } const i = this.prog.indexOf(id); if (i >= 0) this.k = i - 1; this.nextNumber();
  }
}
