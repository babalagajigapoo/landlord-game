// Lights and Music: the show in the booth at the club, without pictures. booth.js draws it and listens to the thumb.
// One gesture: hold and the lamp's dark and swings after your thumb, let go on the beat and it lights up. Every number is a list of dance steps on beats,
// and the next three are always marked on the floor. Good ones fill the room; a full room earns a blackout, and you bring everything back on the beat.
// Everybody on the stage is a grown-up in full costume the whole time. level 0 to 3: the same show from the first night, just slower. help: one short number
import { clamp, dice } from './frame.js';
export const POLES = [286, 306, 326, 346, 366, 386], WING = 403, LEFT = 279;      // where they are in Mabel's room
export const NAMES = { celestia: 'Celestia', raven: 'Raven', sunshine: 'Sunshine', mercedes: 'Mercedes', diamond: 'Diamond', gary: 'Gary' };
// the songs: beats a minute, the first downbeat, and where a loop of whole bars starts and ends, in seconds. The three 24 second pieces were cut at 8.0 s from songs that start at .3 s, so this is exact
export const SONGS = { celestia: ['song_slow', 90, .07, 0, 10.6667], sunshine: ['song_ragtime', 116, .5758, .5758, 23.3344], mercedes: ['song_funk', 106, 1.3566, 1.3566, 23.998], diamond: ['song_jazzhop', 90, .3, .3, 21.6333], raven: ['song_funk', 106, 1.3566, 1.3566, 23.998] };
export const P = n => POLES[n - 1];
const SPOTS = [2, 3, 4, 5, 6];      // the first pole is too close to the edge of the phone for a light and a thumb
const HIT = [.09, .08, .072, .066], NEAR = [.2, .18, .165, .155], REACH = [9.5, 9, 8.5, 8], FILL = [6.4, 6, 5.6, 5.3], COUNT = 4;
const W2 = 72, DAMP = 9.4;      // the lamp: heavy, so it sets off late and goes a little past

export class Sim {
  constructor(o = {}) {
    const r = this.r = dice(o.seed || 1); this.level = clamp(o.level | 0, 0, 3); this.help = !!o.help; this.first = !!o.first; const L = this.help ? 0 : this.level; this.hitW = HIT[L]; this.nearW = NEAR[L]; this.reach = REACH[L]; this.fill = this.help ? 14 : FILL[L];
    this.ev = []; this.t = 0; this.over = false; this.lamp = 326; this.v = 0; this.want = null; this.held = false; this.flash = 0; this.k = -1; this.ph = 'wait'; this.phT = 0; this.beat = 0; this.crowd = 20; this.run = 0; this.best = 0; this.log = []; this.outs = []; this.gary = null; this.garyStar = false; this.garyCame = false; this.dark = null; this.d = null; this.nudge = 0;
    this.prog = this.plan(r); this.next();
  }
  plan(r) {
    return this.help ? [r.pick(['sunshine', 'mercedes'])] : ['celestia', r.pick(['sunshine', 'diamond']), r.pick(['mercedes', 'raven'])];
  }
  say(k, a) { this.ev.push([k, a]); }
  // ---------------------------------------------------------------- one number: which step, on which beat, at which pole. a: what she does there
  number(id) {
    const r = this.r, L = this.help ? 0 : this.level, M = [], len = this.help ? 28 : id === 'celestia' ? 26 : 36; let b = 4, at = r.int(3, 5);
    const near = (lo, hi) => { const O = SPOTS.filter(n => Math.abs(n - at) >= lo && Math.abs(n - at) <= hi); return O.length ? r.pick(O) : at > 4 ? 2 : 6; }, add = (p, a, gap) => { M.push({ b, p, a, i: M.length }); at = p; b += gap; };
    if (id === 'celestia') while (b < len) { if (b > 14 && !M.some(m => m.a === 'climb')) { add(near(1, 2), 'climb', 4); continue; } add(near(1, 2), r.pick(['idle', 'arms']), L > 1 && r() < .3 ? 1 : 2); }      // steady, and then the long one
    if (id === 'sunshine') while (b < len) { const p = near(1, L ? 3 : 2); add(p, 'spin', L ? 1 : 2); add(p, 'wave', L > 2 && r() < .4 ? 1 : 2); if (!L && r() < .5) b += 1; }      // everything twice
    if (id === 'mercedes') while (b < len) { if (b > 20 && !M.some(m => m.a === 'climb')) { add(near(2, 3), 'climb', 4); continue; } add(near(L ? 3 : 2, 5), 'card', L < 1 ? 3 : 2); }      // a long way every time
    if (id === 'diamond') while (b < len) { add(near(1, L ? 4 : 2), r.pick(['pose', 'reveal']), L > 2 && r() < .3 ? 1 : 2); }      // in the fog
    if (id === 'raven') while (b < len) { const d = at < 4 ? 1 : at > 4 ? -1 : r.pick([-1, 1]), n = L < 1 ? 2 : 3; for (let i = 0; i < n; i++) add(clamp(at + d, 2, 6), 'spin', i < n - 1 && L ? 1 : 2); }      // quick, three in a row
    M[M.length - 1].last = true; if (id === 'raven') { const c = M.find(m => m.b > 16); if (c) c.cape = true; }
    return { id, M, first: M[0].p, end: M[M.length - 1].b + 3 };
  }
  get spb() { return 60 / SONGS[this.d.id][1]; }
  now(b) { return (b - this.beat) * this.spb; }      // how long until that beat
  // ---------------------------------------------------------------- the show
  next() {
    if (++this.k >= this.prog.length) { this.ph = 'end'; this.phT = this.help ? 1 : 1.6; this.say('end'); return; }
    const id = this.prog[this.k]; this.d = Object.assign(this.number(id), { x: WING, h: 0, dir: 'left', i: 0, st: 'wing' }); this.N = { id, n: 0, good: 0, fine: 0, off: 0, wide: 0, early: 0, late: 0, miss: 0 }; this.log.push(this.N); this.ph = 'wait'; this.phT = 0; this.cape = false; this.beat = 0; this.say('intro', id);
  }
  // the record. Your tap is the first beat. Leave it, and Norris does it
  start(by) { if (this.ph !== 'wait' || this.phT < .5) return false; this.ph = 'act'; this.phT = 0; this.beat = 0; this.lastB = -1; this.say('music', by); return true; }
  step(dt) {
    if (this.over) return; this.t += dt; this.phT += dt; this.flash = Math.max(0, this.flash - dt); this.swing(dt);
    if (this.ph === 'wait' && this.phT > 7) this.start('norris'); else if (this.ph === 'end') { if ((this.phT -= 2 * dt) <= 0) this.over = true; } else if (this.ph === 'act') this.act(dt);
    if (this.gary) this.garyStep(dt);
  }
  swing(dt) {
    if (this.held && this.want != null) { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (W2 * (this.want - this.lamp) - DAMP * this.v) * h; this.lamp += this.v * h; } } else { this.v *= Math.exp(-14 * dt); this.lamp += this.v * dt; }
    if (this.lamp < 280 || this.lamp > 392) { this.lamp = clamp(this.lamp, 280, 392); this.v *= -.2; }
  }
  act(dt) {
    const d = this.d; this.beat += Math.max(0, dt + this.nudge) / this.spb; this.nudge = 0; const B = Math.floor(this.beat); if (B !== this.lastB) { this.lastB = B; this.say('beat', B); }
    const m = this.up; if (m && this.now(m.b) < -this.nearW) this.judge(m, null); this.where(); if (this.dark) this.darkStep();
    if (!this.up && !this.dark && this.beat > d.end) { this.d.st = 'gone'; this.next(); }
  }
  get up() { const d = this.d; return this.ph === 'act' && !this.dark ? d.M[d.i] : null; }      // the next one to light
  ahead(n = 3) { const d = this.d; return d && (this.ph === 'act' || this.ph === 'wait') && !this.dark ? d.M.slice(d.i, d.i + n) : []; }
  // where she is on this beat: there a little early, she does it on the beat, and then she's off to the next
  where() {
    const d = this.d, b = this.beat; if (this.dark) { const q = this.dark; d.x += clamp(P(q.p) - d.x, -1.6, 1.6); d.dir = P(q.p) < d.x ? 'left' : 'right'; d.st = Math.abs(P(q.p) - d.x) > 1 ? 'walk' : 'still'; d.a = q.done && q.star !== 'gary' ? 'bow' : 'idle'; d.h = 0; return; }
    let j = -1; for (let i = 0; i < d.M.length && d.M[i].b <= b + .2; i++) j = i; const m = d.M[j], q = d.M[j + 1], x0 = m ? P(m.p) : WING; d.h = 0;
    if (!q) { d.x = x0; d.st = b > m.b + 1.2 ? 'bow' : 'do'; d.a = d.st === 'bow' ? 'bow' : m.a; d.u = b - m.b; return; }
    const from = m ? m.b + Math.min(1.2, (q.b - m.b) * .45) : 0, to = q.b - Math.min(.35, (q.b - (m ? m.b : 0)) * .3); if (b < from || (m && m.p === q.p)) { d.x = x0; d.st = 'do'; d.a = m ? m.a : 'idle'; d.u = m ? b - m.b : 0; } else { const u = clamp((b - from) / (to - from), 0, 1); d.x = x0 + (P(q.p) - x0) * u; d.dir = P(q.p) < x0 ? 'left' : 'right'; d.st = u >= 1 ? 'do' : 'walk'; d.a = q.a; d.u = b - q.b; }
    if (m && m.a === 'climb' && q.b - m.b > 3) { const u = clamp((b - m.b + .2) / 3.2, 0, 1); d.x = P(m.p); d.st = 'climb'; d.h = Math.sin(u * Math.PI); d.u = u; if (u >= 1) { const w = clamp((b - m.b - 3) / .7, 0, 1); d.h = 0; d.st = w >= 1 ? 'do' : 'walk'; d.x = P(m.p) + (P(q.p) - P(m.p)) * w; d.a = q.a; d.u = b - q.b; d.dir = q.p < m.p ? 'left' : 'right'; } }
  }
  // back from a pause: everything that hasn't happened yet is one bar later, so there's time to find the beat again
  breathe() { const d = this.d, q = this.dark; if (this.ph !== 'act' || !d) return; for (let i = d.i; i < d.M.length; i++) d.M[i].b += 4; d.end += 4; if (q) { q.wait += 4; if (!q.done) { q.back += 4; if (!q.on) q.from += 4; } } }
  // ---------------------------------------------------------------- the thumb
  press(x) { this.held = true; this.want = clamp(x, 281, 391); this.flash = 0; if (this.gary && this.gary.st === 'ones') this.gary.go = true; }
  pull(x) { if (this.held) this.want = clamp(x, 281, 391); }
  // let go: the light comes on where the lamp is right now
  let() {
    if (!this.held) return; this.held = false; this.want = null; this.flash = .55; this.v *= .25; if (this.ph !== 'act') return;
    if (this.dark) return this.bring(); const m = this.up; if (!m) return; const e = -this.now(m.b); if (e < -this.nearW * 1.5) { this.say('loose'); return; } this.judge(m, e);
  }
  judge(m, e) {
    const N = this.N, d = this.d, off = Math.abs(this.lamp - P(m.p)); d.i++; N.n++; let g = 0, why = null;
    if (e == null) { why = 'miss'; N.miss++; } else if (off > this.reach * 1.9) { why = 'wide'; N.wide++; } else if (Math.abs(e) > this.nearW) { why = e < 0 ? 'early' : 'late'; N[why]++; } else { const on = Math.abs(e) <= this.hitW, there = off <= this.reach; g = on && there ? 1 : on || there ? .6 : .35; if (g === 1) N.good++; else { N.fine++; why = !there ? 'edge' : e < 0 ? 'bit_early' : 'bit_late'; } }
    N.q = (N.q || 0) + g; if (g >= .6) { this.run++; this.best = Math.max(this.best, this.run); } else this.run = 0; this.crowd = clamp(this.crowd + (g === 1 ? this.fill + Math.min(2, this.run * .2) : g >= .6 ? this.fill * .5 : g ? 1 : -11), 0, 100); if (m.cape) { this.cape = true; this.say('cape'); }
    this.say('hit', { g, why, m, x: P(m.p) }); if (m.last) this.say('landed', { id: d.id, share: N.q / N.n }); if (this.crowd >= 100 && !m.last && d.M.length - d.i > 1) this.blackout(m);
  }
  // ---------------------------------------------------------------- the room's full: everything goes dark for four beats, and you bring it back
  blackout(m) {
    const d = this.d, from = Math.floor(m.b) + 1 + (d.id === 'celestia' && m.a === 'climb' ? 3 : 0), back = from + COUNT, L = SPOTS.filter(n => n !== m.p), p = this.r.pick(L); let g = 0;
    if (!this.garyStar) { const O = SPOTS.filter(n => Math.abs(n - p) >= 2), R = O.filter(n => n > p); g = this.r.pick(R.length ? R : O); }      // Gary's never next to her, so it's always on purpose
    const wait = back + (g ? 7 : 5); for (let i = d.i, s = wait - d.M[d.i].b; i < d.M.length; i++) d.M[i].b += s; d.end = d.M[d.M.length - 1].b + 3; this.dark = { from, back, wait, p, g, on: false, done: false };
  }
  darkStep() {
    const q = this.dark, d = this.d; if (!q.on && this.beat >= q.from) { q.on = true; this.flash = 0; this.say('dark', q); if (q.g) { this.garyCame = true; this.gary = { st: 'walk', t: 0, x: WING, p: q.g }; this.say('gary'); } }
    if (!q.done && this.now(q.back) < -this.nearW * 1.4) this.end('norris'); if (q.done && this.beat >= q.wait - 3.2 && !(this.gary && this.gary.st !== 'off')) this.dark = null; else if (q.done && this.beat >= q.wait - 2) this.dark = null;
  }
  bring() {
    const q = this.dark; if (q.done || !q.on) return; const e = -this.now(q.back); if (e < -this.nearW * 1.4) return this.end('soon'); const on = Math.abs(this.lamp - P(q.p)) <= this.reach * 1.5, G = this.gary, g = G && Math.abs(this.lamp - G.x) <= this.reach * 1.5; this.end(g ? 'gary' : on ? Math.abs(e) <= this.hitW * 1.2 ? 'big' : 'good' : 'wide');
  }
  end(how) {
    const q = this.dark, d2 = this.d; q.done = true; q.star = how; this.outs.push(how); this.crowd = { gary: 35, big: 30, good: 22, wide: 15, soon: 12, norris: 8 }[how]; const G = this.gary; if (G) { if (how === 'gary') { this.garyStar = true; this.garyWith = d2.id; G.st = 'caught'; G.t = 0; } else { G.st = 'off'; G.t = 0; } }
    this.say('back', how);
  }
  garyStep(dt) {
    const G = this.gary; G.t += dt; if (G.st === 'walk') { G.x = Math.max(P(G.p), G.x - 62 * dt); if (G.x <= P(G.p)) G.st = 'stand'; } else if (G.st === 'caught' && G.t > .7) { G.st = 'wave'; G.t = 0; this.say('wave'); } else if (G.st === 'wave' && G.t > 1.4) { G.st = 'round'; G.t = 0; } else if (G.st === 'round' && G.t > 2) { G.st = 'off'; G.t = 0; }
    else if (G.st === 'off') { G.x += 52 * dt; if (G.x >= WING) this.gary = null; }
  }
  // ---------------------------------------------------------------- how it went
  score() {
    const L = this.log, sum = k => L.reduce((a, n) => a + (n[k] || 0), 0), n = Math.max(1, sum('n')), avg = sum('q') / n, big = this.outs.filter(h => h === 'big' || h === 'gary').length, ok = this.outs.filter(h => h === 'big' || h === 'gary' || h === 'good').length;
    const q = 100 * clamp((avg - .4) / .58, 0, 1) - 4 * (this.outs.length - ok) + Math.min(4, big * 2), bad = [['early', sum('early')], ['late', sum('late')], ['wide', sum('wide')], ['miss', sum('miss')]].filter(b => b[1]).sort((a, b) => b[1] - a[1]);
    const rows = [['Steps in the light', sum('good') + sum('fine') + ' of ' + n], ['Right on the beat', '' + sum('good')], ['Most in a row', '' + this.best], ['Blackouts', this.outs.length ? ok + ' of ' + this.outs.length + ' brought back' : 'None. The room never filled up']]; if (this.garyCame) rows.push(['Gary', this.garyStar ? 'Standing ovation' : 'Came and went']);
    const says = { early: 'Let go too early', late: 'Let go too late', wide: 'Light on an empty spot', miss: 'Danced in the dark' }; for (const [k, v] of bad.slice(0, 2)) rows.push([says[k], '' + v]);
    return { q: Math.round(clamp(q, 0, 100)), mistakes: sum('early') + sum('late') + sum('wide') + sum('miss'), rows, gary: this.garyStar, garyCame: this.garyCame, garyWith: this.garyWith || null, soon: true, help: this.help, ids: this.prog, told: [], share: avg, outs: this.outs, over: false };
  }
}
