// Demolition Day, the game itself with no pictures: what stays, where the hammer is wandering, what a tap brings down, the tenant's turn, the score.
import { clamp, lerp, ease, dice, sheet, Snd } from './frame.js';
export const SFX = ['rubble', 'rubble2', 'rubble3', 'glass', 'clang', 'chute', 'concrete_drop_1', 'concrete_drop_2', 'concrete_drop_3', 'tap_wall_1', 'tap_wall_2', 'tap_wall_3', 'ting_pipe_1', 'ting_pipe_2', 'ting_pipe_3', 'wall_hit_1', 'wall_hit_2', 'wall_hit_3', 'wood_crack_1', 'wood_crack_2', 'wood_crack_3', 'wood_snap_1', 'wood_snap_2'];
export const load = async () => { await Promise.all([sheet('demo', 'assets/fix/demo'), sheet('wall', 'assets/fix/wallpaper')]); Snd.load(SFX); };
export const W = 120, CW = 10, COLS = 12, UP = 36, LOW = 46, RH = 20, BEAT = .2;
export const rowsFor = G => G && G.bottom - G.top >= 262 ? 3 : 2;
// what each kit changes: how long the hammer takes to go across and back at the start, how much quicker it gets by the end, the rest after a hit, how many extra pieces every swing takes, how many clean hits in a row make the next one a big one, and how far it's thrown off by a bonk
export const HAND = [
  { loop: 3.3, rush: .6, rest: .62, more: 0, big: 4, shy: 10 },
  { loop: 3.7, rush: .6, rest: .55, more: 0, big: 3, shy: 7 },
  { loop: 4.1, rush: .6, rest: .5, more: 1, big: 3, shy: 5 },
];
export const MISSED = 5, FALL = .09, MISS = 1.05, BONK = 1.25, SHAKY = 2.4;      // how long a swing takes to land, the rest after hitting nothing and after a bonk, and how long it's shaky
const TAU = Math.PI * 2, away = (x, y, o) => Math.hypot(Math.max(o.x - x, 0, x - o.x - o.w), Math.max(o.y - y, 0, y - o.y - o.h)), mid = o => [o.x + o.w / 2, o.y + o.h / 2];

// x, y are measured from the wall's top left corner. The floor starts at y = H
export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), lv = this.level = o.level == null ? 1 : o.level; this.kit = o.kit; this.hand = HAND[o.kit]; this.who = o.who || null; this.rows = o.rows || rowsFor(o.G); this.H = UP + LOW + this.rows * RH; this.floorH = o.G ? Math.max(70, o.G.bottom - o.G.top - 31 - this.H) : 80; this.leftHanded = !!o.left; this.rm = !!(o.rm || o.reduceMotion);
    this.t = 0; this.ev = []; this.over = false; this.phase = 'swing'; this.freeze = 0; this.cool = 0; this.sw = null; this.swings = 0; this.hits = 0; this.misses = 0; this.beamHits = 0; this.jack = false; this.clearT = 0; this.run = 0; this.best = 0; this.pips = 0; this.shaky = 0;
    // the beams run from the floor to the ceiling. Two of them always have one narrow bit of wall between them, and there's never a sliver too thin to hit
    const c0 = r.int(2, 6); this.beams = [c0, c0 + 3]; if (lv && r() < .6) { const more = [2, 3, 4, 5, 6, 7, 8, 9].filter(c => this.beams.every(b => Math.abs(b - c) >= 3)); if (more.length) this.beams.push(r.pick(more)); } this.beams.sort((a, b) => a - b);
    // three places up, three down. The window and the stove stay, and later on so does a cabinet somebody likes. Whatever stays has tape on it
    const look = r.pick(['a', 'b']), up = r.int(0, 2), low = r.int(0, 2); this.units = []; for (let i = 0; i < 3; i++) { this.units.push({ kind: i === up ? 'window' : 'upper', look, x: i * 40, y: 0, w: 40, h: UP, hp: 3, stays: i === up, hurt: 0 }); this.units.push({ kind: i === low ? 'stove' : 'lower', look, x: i * 40, y: this.H - LOW, w: 40, h: LOW, hp: 3, stays: i === low, hurt: 0 }); }
    if (lv && r() < .5) r.pick(this.units.filter(u => !u.stays)).stays = true;
    // the wall between them comes down in pieces two or three squares wide
    this.cells = []; const E = [-1, ...this.beams, COLS]; for (let j = 0; j < this.rows; j++) for (let i = 0; i < E.length - 1; i++) { let c = E[i] + 1, n = E[i + 1] - c; const W0 = []; while (n > 0) { const k = n === 3 || n > 4 && j % 2 && n % 2 ? 3 : Math.min(2, n); W0.push(k); n -= k; } for (const k of W0) { this.cells.push({ c, n: k, j, x: c * CW, y: UP + j * RH, w: k * CW, h: RH, gone: false }); c += k; } }
    // what's in the wall
    const free = r.mix(this.cells.slice()), F = r.mix(['news', 'pail', 'shoe', 'bottle', 'plate', 'spoon']); this.finds = []; for (let i = r() < .8 ? (lv && r() < .35 ? 2 : 1) : 0; i > 0; i--) this.finds.push({ kind: F.pop(), cell: free.pop(), out: false }); this.older = lv && r() < .35 ? r.int(0, 2) : null; this.seenOlder = false;
    this.rub = []; this.total = this.left().length; this.turn = null; this.turned = !this.who || this.who === 'phil' || (!!o.kids && this.who !== 'dez'); this.first = this.who === 'dez';      // houses with children: everybody's out in the yard. Dez gets her swing right after your first one
    this.mouth = { x: this.leftHanded ? 12 : W - 12, y: this.H + this.floorH - 38, w: 13 };
    // where the hammer goes. One way of wandering a job at first, later on they take turns: 0 side to side, 1 a figure eight, 2 a big circle
    const P = r.mix([0, 1, 2]); this.ways = lv < 1 ? [P[0]] : lv < 2 ? P.slice(0, 2) : P; this.way = this.ways[0]; this.was = null; this.mixT = 1; this.spin = r() < .5 ? 1 : -1; this.ph = r.span(0, TAU); this.par = [this.H * .5, this.H * .5, .8]; this.aimAt = null; this.goal = this.par.slice(); this.turnPh = 0; this.pick(); this.par = this.goal.slice(); this.mark = this.path(); this.next = this.mark; this.beat = 0;
  }
  say(...e) { this.ev.push(e); }
  // what still has to come down
  left() { const u = []; for (const q of this.units) if (!q.stays && q.hp > 0) for (let i = 0; i < q.hp; i++) u.push(q); for (const c of this.cells) if (!c.gone) u.push(c); return u; }
  pieces() { return this.units.filter(u => !u.stays && u.hp > 0).concat(this.cells.filter(c => !c.gone)); }
  done() { return 1 - this.left().length / this.total; }
  unitAt(x, y) { return this.units.find(u => u.hp > 0 && x >= u.x && x < u.x + u.w && y >= u.y && y < u.y + u.h) || null; }
  beamAt(x) { return this.beams.find(b => x >= b * CW && x < b * CW + CW); }
  // --- what a tap would hit from here. The edges are kind: a swing that only just clips something that stays goes to the piece beside it
  where(x, y) {
    const near = d => { let b = null; for (const q of this.pieces()) { const a = away(x, y, q); if (a < d) { d = a; b = q; } } return b; }, u = this.unitAt(x, y);
    if (u) { if (!u.stays) return { k: 'piece', p: u }; const q = Math.min(x - u.x, u.x + u.w - x, y - u.y, u.y + u.h - y) < 4 && near(5); return q ? { k: 'piece', p: q } : { k: 'stays', u }; }
    const b = this.beamAt(x); if (b != null) { const q = Math.min(x - b * CW, b * CW + CW - x) < 3 && near(4); return q ? { k: 'piece', p: q } : { k: 'beam', b }; }
    const c = this.cells.find(q => !q.gone && away(x, y, q) === 0) || near(3); return c ? { k: 'piece', p: c } : { k: 'gone' };
  }
  // --- where it wanders. Every way of going goes right over whichever piece it's headed for next, so nothing is ever out of reach
  shape(w, ph, par) { const s = Math.sin(ph); if (w === 0) return [60 + 54 * s, clamp(par[0] + 5 * Math.sin(2 * ph), 6, this.H - 6)]; if (w === 1) return [60 + 54 * s, clamp(par[1] + 24 * Math.sin(2 * ph), 6, this.H - 6)]; return [60 + 55 * par[2] * Math.cos(ph), this.H / 2 + (this.H / 2 - 7) * par[2] * s]; }
  path(ph = this.ph, par = this.par, mixT = this.mixT, shaky = this.shaky, t = this.t) { let [x, y] = this.shape(this.way, ph, par); if (mixT < 1 && this.was != null) { const [a, b] = this.shape(this.was, ph, par), k = ease.io(mixT); x = lerp(a, x, k); y = lerp(b, y, k); } if (shaky > 0) { const a = this.hand.shy * Math.min(1, shaky / 1.2); x += Math.sin(t * 9.5) * a; y += Math.cos(t * 7.3) * a; } return [clamp(x, 1, W - 1), clamp(y, 1, this.H - 1)]; }
  speed() { const p = this.par[2]; return TAU / this.hand.loop * (1 + this.hand.rush * this.done()) * (this.way === 2 ? 1 / clamp(p, .55, 1) : 1) * (this.shaky > 0 ? 1.15 : 1); }
  // which piece it's headed for: anywhere on the wall at first. Toward the end the ones with something that stays on both sides come last
  tight(p) { let n = 0; for (const u of this.units) if (u.stays && away(...mid(p), u) < 24) n++; for (const b of this.beams) if (Math.abs(b * CW + 5 - mid(p)[0]) < p.w / 2 + 7) n += p.kind ? .3 : 1; return n; }
  pick() {
    let L = this.pieces(); if (!L.length) return; if (L.length > 1) L = L.filter(p => p !== this.aimAt); const far = this.done(), was = this.aimAt ? this.aimAt.y : 0, v = L.map(p => [this.tight(p) * (.25 + far) + this.r() * 2.2 * (1 - far * .6) + (Math.abs(p.y - was) < 24 ? .7 : 0), p]).sort((a, b) => a[0] - b[0]), p = this.aimAt = v[0][1], [x, y] = mid(p), s = clamp((x - 60) / 54, -1, 1), a = Math.asin(s), G = this.goal;
    G[0] = clamp(y - 5 * Math.sin(2 * a), 6, this.H - 6); const e = 24 * Math.sin(2 * a), q = [y - e, y + e].sort((m, n) => Math.abs(m - this.H / 2) - Math.abs(n - this.H / 2)); G[1] = clamp(q[0], 12, this.H - 12); G[2] = clamp(Math.hypot((x - 60) / 55, (y - this.H / 2) / (this.H / 2 - 7)), .3, 1);
  }
  wander(dt) {
    const v = this.speed() * dt; this.ph += v * this.spin; this.turnPh += v; if (this.mixT < 1) this.mixT = Math.min(1, this.mixT + dt / 1.1); const k = 1 - Math.exp(-dt * 2.6); for (let i = 0; i < 3; i++) this.par[i] += (this.goal[i] - this.par[i]) * k; if (this.turnPh > TAU || this.aimAt && (this.aimAt.gone || this.aimAt.hp <= 0)) { this.turnPh = 0; this.pick(); }
    if (this.ways.length > 1) { const w = this.ways[Math.min(this.ways.length - 1, Math.floor(this.done() * this.ways.length))]; if (w !== this.way && this.mixT >= 1) { this.was = this.way; this.way = w; this.mixT = 0; } }
  }
  // the same road, looked at a little ahead (nothing changes)
  peek(d) { const ph = this.ph + this.speed() * d * this.spin, k = 1 - Math.exp(-d * 2.6), par = this.par.map((p, i) => p + (this.goal[i] - p) * k); return this.path(ph, par, Math.min(1, this.mixT + d / 1.1), Math.max(0, this.shaky - d), this.t + d); }
  move(dt) {
    if (!this.rm) { this.wander(dt); this.mark = this.path(); return; }
    // reduced motion: the same road at the same speed, but it steps along it to a steady beat, and you can see where the next step is
    this.beat += dt; if (this.beat < BEAT) return; this.beat -= BEAT; this.mark = this.next; let b = null; for (let i = 0; i < 15; i++) { this.wander(BEAT / 15); const p = this.path(), a = this.aimAt; if (a && !b && Math.hypot(p[0] - mid(a)[0], p[1] - mid(a)[1]) < 5) b = p; } this.next = b || this.path(); this.say('beat');
  }
  // --- the swing. It lands where the mark is right then
  ready() { return !(this.over || this.phase !== 'swing' || this.cool > 0 || this.sw || this.freeze > 0 || this.turn && this.turn.s === 'go'); }
  tap() { if (!this.ready()) return false; const [x, y] = this.mark; this.sw = { x, y, t: 0, big: this.pips >= this.hand.big }; this.swings++; this.say('swing', x, y, this.sw.big); return true; }
  // --- time. When the hammer lands everything stops for a moment, and only then does it break
  step(dt) {
    if (this.freeze > 0) { this.freeze -= dt; if (this.freeze <= 0) { const s = this.sw; this.sw = null; this.freeze = 0; if (s) this.land(s.x, s.y, s.big); } return; }
    this.t += dt; this.fly(dt); if (this.over) return; if (this.cool > 0) this.cool -= dt; if (this.shaky > 0) this.shaky -= dt; const s = this.sw; if (s) { s.t += dt; if (s.t >= FALL) { const w = this.where(s.x, s.y); this.freeze = w.k === 'gone' ? .02 : s.big ? .17 : .12; this.say('hit', s.x, s.y, w.k === 'gone' ? .2 : s.big ? 1 : .75, false, w); } }
    else if (this.phase === 'swing' && !(this.turn && this.turn.s === 'go')) this.move(dt * (this.cool > 0 ? .55 : 1));
    this.turns(dt); if (this.phase === 'clear') { this.clearT += dt; if (!this.rub.length && this.clearT > .5 || this.clearT > 4) this.finish(); } else if (!this.sw && !this.left().length && !(this.turn && this.turn.s !== 'ask')) this.clear();
  }
  land(x, y, big) {
    const w = this.where(x, y), H = this.hand; this.cool = w.k === 'piece' ? H.rest : w.k === 'gone' ? MISS : BONK;
    if (w.k === 'gone') { this.misses++; this.run = this.pips = 0; this.say('miss', x, y); return; }
    if (w.k === 'stays') { this.run = this.pips = 0; this.shaky = SHAKY; w.u.hurt++; this.say('hurt', w.u, x, y); return; }
    if (w.k === 'beam') { this.run = this.pips = 0; this.shaky = SHAKY; this.beam(w.b, x, y); return; }
    this.hits++; this.run++; this.pips = big ? 0 : this.pips + 1; this.best = Math.max(this.best, this.run); let n = H.more + (big ? 2 : 0); const p = w.p; this.take(p, big ? 3 : 1, x, y); if (!p.kind || p.hp <= 0) for (const q of this.cells.filter(q => !q.gone && away(x, y, q) < 18).sort((a, b) => away(x, y, a) - away(x, y, b)).slice(0, n)) this.take(q, 1, x, y);
    this.say('clean', this.run, x, y);
  }
  take(p, n, x, y, them) {
    if (p.kind) { p.hp = them ? 0 : Math.max(0, p.hp - n); this.say('cab', p, x, y); const k = p.hp ? 1 : 3; for (let i = 0; i < k; i++) this.chunk(p.x + this.r.span(6, 34), p.y + this.r.span(8, p.h - 6), p.hp ? this.r.pick(['p0', 'p1']) : [p.look === 'b' ? 'door' : 'p1', 'p0', 5][i], x); return; }
    p.gone = true; const [a, b] = mid(p); this.chunk(a, b, this.r.int(0, 5), x); for (const f of this.finds) if (f.cell === p && !f.out) { f.out = true; f.x = a; f.y = b; f.vy = -40; f.vx = this.r.span(-14, 14); f.fy = this.H + this.r.span(8, 14); this.say('find', f); } if (this.older != null && !this.seenOlder) { this.seenOlder = true; this.say('older', this.older); } this.say('wall', a, b, 2);
  }
  beam(b, x, y) { this.beamHits++; this.bites = this.bites || []; this.bites.push([b, clamp(y, 8, this.H - 8)]); this.say('beam', this.beamHits, x, y); for (let i = 0; i < 3; i++) this.chunk(this.r.span(8, 112), 2, this.r.int(0, 3)); if (this.beamHits > 1) { this.jack = true; this.over = true; this.turn = null; this.say('jack'); } }
  // --- the tenant would like a turn. One swing, and they're much too good at it. They never touch a beam
  turns(dt) {
    const T = this.turn; if (!T) { if (!this.turned && !this.sw && this.phase === 'swing' && (this.first ? this.hits > 0 : this.done() > .42) && this.left().length > 5) { this.turned = true; this.turn = { s: 'ask', t: 0, n: 0 }; this.say('ask'); } return; }
    T.t += dt; if (T.s === 'ask') { if (T.t > 7 || !this.left().length) { this.turn = null; this.say('shrug'); } }
    else if (T.s === 'go') { if (!T.n && !T.aim && T.t > .35) { T.aim = this.theirs(); if (T.aim) this.say('theirs', 0, T.aim); else T.n = 1; } if (T.aim && T.t >= 1.1) { this.freeze = .14; this.say('hit', T.aim[0], T.aim[1], 1, true, { k: 'piece' }); this.wreck(...T.aim); T.aim = null; T.n = 1; } if (T.n && T.t > 1.7) { T.s = 'after'; T.t = 0; this.say('after'); } }
    else if (T.t > 3) this.turn = null;
  }
  wreck(x, y) { const u = this.unitAt(x, y); if (u && !u.stays) this.take(u, 9, x, y, true); for (const q of this.cells.filter(q => !q.gone && away(x, y, q) < (u ? 24 : 16)).slice(0, u ? 2 : 4)) this.take(q, 1, x, y); }
  sure() { const T = this.turn; if (!T || T.s !== 'ask') return false; T.s = 'go'; T.t = 0; this.say('sure'); return true; }
  theirs() { const u = this.units.filter(q => !q.stays && q.hp > 0); if (u.length) return mid(this.r.pick(u)); const c = this.cells.filter(q => !q.gone); return c.length ? mid(this.r.pick(c)) : null; }
  // --- rubble. It falls, and at the end it goes down the chute by itself
  chunk(x, y, k, from) { if (this.rub.length > 30) return; const r = this.r; this.rub.push({ x, y, k, vx: (from == null ? r.span(-20, 20) : clamp((x - from) * 4, -40, 40) + r.span(-16, 16)), vy: r.span(-60, -10), fy: this.H + r.span(7, Math.min(66, this.floorH - 36)), a: r.int(0, 3), n: 0 }); }
  clear() { this.phase = 'clear'; this.say('clear'); this.rub.sort((a, b) => Math.abs(a.x - this.mouth.x) - Math.abs(b.x - this.mouth.x)).forEach((p, i) => { p.go = .45 + i * .055; }); }
  enough() { if (this.phase === 'swing') this.clear(); }
  fly(dt) {
    const M = this.mouth; let into = 0; for (const p of this.rub) {
      if (this.phase === 'clear' && this.clearT > p.go) { if (p.u == null) { p.u = 0; p.x0 = p.x; p.y0 = p.y; } p.u += dt / .42; const k = Math.min(1, p.u); p.x = lerp(p.x0, M.x, k); p.y = lerp(p.y0, M.y, k) - Math.sin(k * Math.PI) * 26; p.held = true; if (p.u >= 1) { p.gone = true; into++; } }
      else if (p.y < p.fy || p.vy < 0) { p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < 3 || p.x > W - 3) { p.vx *= -.4; p.x = clamp(p.x, 3, W - 3); } if (p.y >= p.fy) { p.y = p.fy; if (p.vy > 70 && p.n < 2) { p.vy *= -.28; p.vx *= .5; p.n++; this.say('fall', p); } else p.vy = p.vx = 0; } }
    }
    if (into) { this.rub = this.rub.filter(p => !p.gone); this.say('in', into); }
    for (const f of this.finds) if (f.out && (f.y < f.fy || f.vy < 0)) { f.vy += 420 * dt; f.x = clamp(f.x + f.vx * dt, 8, W - 8); f.y += f.vy * dt; if (f.y >= f.fy) { f.y = f.fy; f.vy = f.vy > 70 ? f.vy * -.3 : 0; if (!f.vy) f.vx = 0; } }
  }
  finish() { if (this.over) return; this.over = true; this.say('over'); }
  score() {
    const S = this.units.filter(u => u.stays), chipped = S.filter(u => u.hurt).length, bonks = S.reduce((a, u) => a + u.hurt, 0), up = this.left().length;
    let q = 100 - Math.min(1, this.beamHits) * 26 - (bonks ? 12 + (bonks - 1) * 9 : 0) - this.misses * MISSED - up * 4; if (this.beamHits > 1) q = Math.min(q, 18);
    return { mistakes: this.beamHits + bonks + this.misses + up, q: clamp(Math.round(q), 0, 100), jack: this.jack, rows: [['Beams hit', this.beamHits > 1 ? 'Two. Hence the jack' : this.beamHits ? 'One' : 'None'], ['Meant to stay', chipped ? `${chipped} chipped` : 'All fine'], ['Swings that hit nothing', this.misses ? String(this.misses) : 'None'], ['Best run', this.best > 1 ? `${this.best} in a row` : 'One at a time']] };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
