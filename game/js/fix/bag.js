// Paper or Paper: a shift bagging at the corner store. Mabel's own store runs on top, the same pieces and the same size as the side view; the belt, the light and the bags are underneath.
// The shift without pictures is bag_sim.js. The words are data/shift/bag.json.
import { Job, STRIP, clamp, ease, INK, Snd, buzz, box, text, wrap, spr } from './repair.js';
import { disc as DISC } from './pix.js';
import { sheet, has, part } from './frame.js';
import { Sim, BW, BH, KIND, FULL } from './bag_sim.js';
import { stamp, words, line as told, load as wordsFor } from './words_shift.js';
export { Sim } from './bag_sim.js';
let S = null, BG = null, bgFor = '', card = 0;
export const SOUNDS = ['grocery_rustle', 'paper_open', 'bag_strain', 'chip_bag', 'crunch', 'egg_crack', 'belt_loop', 'register', 'shop_bell', 'orange_bump', 'bump', 'setdown', 'thump', 'glassdown', 'paper', 'unfold', 'tear', 'roll', 'skitter', 'step_tile_1', 'flop', 'plop'];
export const load = async () => { Snd.load(SOUNDS); [S] = await Promise.all([sheet('store', 'assets/biz/store_view'), sheet('goods', 'assets/fix/goods'), wordsFor(['bag'])]); fill(); };
const bg = season => { if (bgFor === season) return; bgFor = season; const i = new Image(); i.onload = () => { BG = i; }; i.src = new URL('../../assets/biz/store_' + season + '_day.png', import.meta.url).href; };
const H = k => told('bag', 'hints', k);
export const info = { id: 'bag', title: 'Paper or Paper', kind: 'day', ghost: true, steps: [] };
const fill = () => { const s = k => told('bag', 'start', k); Object.assign(info, { blurb: s('blurb'), pause: s('pause'), done: s('done'), undone: s('done'), best: s('best'), go: s('go'), steps: [s('steps0'), s('steps1'), ...[[], ['new_bag'], ['new_umbrella', 'new_rake'], ['new_oranges']][card].map(s)] }); };
export const cardFor = level => { card = clamp(level | 0, 0, 3); fill(); };
const BODY = { neighbor: 'walker_5', dez: 'bailey_dez_hoodie' }, WALK = [84, 92], SPOT = [[142, 88], [124, 95], [106, 95], [97, 96]];
const PAPER = ['#d8aa70', '#ebc592', '#b5844c', '#96693a', '#7d552d'], CLOTH = ['#c9b6ec', '#e6dafa', '#9f88cc', '#7f69ab', '#66528e'];
const drops = { eggs: 'egg_crack', chips: 'chip_bag', bread: 'flop', tomatoes: 'plop' };

export class View extends Job {
  constructor(sim, F) {
    super(sim, F, sim.n); this.outro = 2.6; bg(F.o.season || 'fall'); this.P = new Map(); this.q = []; this.saidQ = []; this.out = []; this.floor = []; this.fall = []; this.sway = 0; this.swayV = 0; this.beamT = 0; this.ringT = 0; this.jig = 0; this.kick = [0, 0]; this.beltT = 0; this.ov = null; this.doorT = 0; this.used = new Set(); this.mc = document.createElement('canvas').getContext('2d');
    this.words = words('bag', { clean: sim.line.some(c => c.id === 'dez') }); this.candy = sim.level > 1 || sim.line.some(c => c.odd === 'rake') ? 6 : 0; this.lay(); this.folk = sim.line.map((c, i) => ({ id: c.id, body: c.id === 'neighbor' ? this.r.pick(['walker_3', 'walker_5', 'walker_7']) : BODY[c.id] || c.id, i, x: i < 3 ? SPOT[i][0] : WALK[0] - 14, y: i < 3 ? SPOT[i][1] : WALK[1], st: 'line', dir: 'right', t: 0 }));
  }
  begin() { this.tellq('baek_hello'); }
  layout() { this.lay(); }
  lay() {
    const G = this.G; this.ox = Math.round((G.AW - 130) / 2); this.ry = G.top + 17 + STRIP; this.B = G.bottom - 30; const all = this.B - this.ry; this.rh = clamp(all - 104, 60, 82); this.A = this.ry + this.rh; const sp = this.B - this.A; this.by = this.A + 34 + Math.floor((sp - 102) * .45); this.fy = this.B - 5; this.wy = 104 - this.rh;
    this.beam = this.M(90); this.bx = this.F.left ? [this.ox + 6, this.ox + 76] : [this.ox + 80, this.ox + 10];
  }
  M(x) { return this.ox + (this.F.left ? 130 - x : x); } X(x) { return x - 74 + this.ox; } Y(y) { return y - this.wy + this.ry; }
  // ---------------------------------------------------------------- where every thing is on the screen: x is its middle, y is its bottom
  pos(t) { let p = this.P.get(t.id); if (!p) this.P.set(t.id, p = { x: this.M(-20), y: this.by, vy: 0, lift: 0 }); return p; }
  beltSpots() { let x = 82; return this.sim.belt.map(t => { const w = t.kind === 'rake' ? 12 : t.w, r = x - w / 2; x -= w + 2; return r; }); }
  inBag(t, b) { return [this.bx[b.i] + t.x + t.w / 2, this.fy - t.y + this.dip(b)]; }
  dip(b) { return Math.round(this.sim.sag(b) * 2.4); }
  // ---------------------------------------------------------------- the thumb
  hit(x, y) {
    const s = this.sim; let best = null, d = 6; for (const t of s.belt) { const p = this.pos(t), w = Math.max(t.kind === 'rake' ? 10 : t.w, 12) / 2, h = Math.max(t.h, 14), e = Math.max(Math.abs(x - p.x) - w, 0, p.y - h - y, y - p.y - 8); if (e < d) { d = e; best = t; } } if (best) return best;
    for (const b of s.bags) if (b) for (const t of [...b.L].sort((a, z) => z.y - a.y)) { const [cx, by] = this.inBag(t, b); if (Math.abs(x - cx) < t.w / 2 + 2 && y > by - t.h - 2 && y < by + 2 && s.free(t)) return t; } return null;
  }
  down(x, y) {
    const s = this.sim; if (s.over || y < this.A - 26) return; this.fx = x; this.fy0 = y; if (s.ph !== 'bag') return; const t = this.hit(x, y);
    if (t && s.grab(t)) { this.take(t, x, y); return; }
    for (const b of s.bags) if (b && b.or && x > this.bx[b.i] && x < this.bx[b.i] + BW && y > this.fy - BH) { const o = s.grabOranges(b); if (o) { const p = this.pos(o); p.x = x; p.y = y; this.take(o, x, y); } return; }
    if (s.level > 0 && !s.bags[1] && Math.abs(x - this.bx[1] - BW / 2) < 27 && y > this.by + 12 && y < this.fy + 6) { s.openBag(); this.drain(); }
  }
  take(t, x, y) { const p = this.pos(t); this.hold = { t, ox: p.x - x, oy: p.y - y, lx: x, u: 0, px: p.x }; this.jig = 0; this.warned = 0; p.st = 'hand'; this.drain(); buzz(8); }
  move(x, y) { this.fx = x; this.fy0 = y; }
  up() { const h = this.hold; this.hold = null; if (!h || !this.sim.hand) return; const s = this.sim, o = this.over(h.t); if (o) { if (!s.bags[o.i]) s.openBag(); const b = s.bags[o.i]; if (b) { this.from = { x: this.pos(h.t).x, y: this.pos(h.t).y }; s.drop(b, o.cx, this.snap()); } else s.back(); } else s.back(); this.ov = null; this.drain(); }
  snap() { return this.sim.level ? 5 : 7; }
  over(t) { const s = this.sim, p = this.pos(t); if (p.y < this.by + 7) return null; for (const i of [0, 1]) { const cx = p.x - this.bx[i]; if (cx > -5 && cx < BW + 5 && (s.bags[i] || s.level > 0)) return { i, cx }; } return null; }
  // ---------------------------------------------------------------- what happened, and what it sounds like
  at(t, k, f) { this.q.push([this.t + t, k, f]); }
  hear([k, a]) {
    const s = this.sim;
    if (k === 'next') { const spots = this.beltSpots(); s.belt.forEach((t, i) => { const p = this.pos(t); p.x = this.M(spots[i] - 96); p.y = this.by; }); this.beltT = 1; if (this.sim.k) Snd.play('paper_open', { vol: .7 }); }
    if (k === 'ready') { const c = s.cur, I = c.items; this.tellq(c.id === 'lonnie' && c.odd === 'rake' && I.includes('bread') ? 'lonnie_rake' : c.id === 'neighbor' && I.includes('eggs') && I.includes('bread') && I.some(q => q === 'peas' || q === 'icecream') && this.r() < .7 ? 'neighbor_lots' : c.id + '_wait'); }
    if (k === 'grab') Snd.play(a.kind === 'oranges' ? 'orange_bump' : 'grocery_rustle', { vol: a.kind === 'oranges' ? .5 : .28 });
    if (k === 'beep') { this.beamT = .28; this.ringT = .34; /* no beep: there's no real scanner to play yet */ buzz(10); const p = this.pos(a); this.bits.burst(6, this.beam, p.y - a.h / 2, i => ({ vx: (i - 2.5) * 12, vy: -20 - (i % 3) * 9, g: 50, life: .35, c: i % 2 ? '#ff6a5a' : '#ffd0c8' })); }
    if (k === 'baekbag') { Snd.play('paper_open'); this.pop(H('pop_baek'), this.bx[1] + BW / 2, this.fy - BH - 8); } if (k === 'open') { Snd.play('paper_open'); buzz(12); }
    if (k === 'land') this.landed(a); if (k === 'crush') this.pend.push(['crush', a]); if (k === 'creak') this.pend.push(['creak', a]); if (k === 'nobeep') this.pend.push(['nobeep', a]); if (k === 'roll') this.pend.push(['roll', a]);
    if (k === 'back') { const p = this.pos(a); p.st = 'belt'; if (p.y > this.by + 4) Snd.play('swing', { vol: .3 }); } if (k === 'nofit') this.say1('nofit'); if (k === 'toomuch') this.say1('toomuch'); if (k === 'notthere') this.say1('crush');
    if (k === 'rolled') { const p = this.pos(a); this.toss('orange', p.x, p.y - 12, 26); Snd.play('orange_bump', { vol: 1.4 }); Snd.play('roll', { vol: .5, delay: .3 }); this.badly('feather'); }
    if (k === 'candy') { Snd.play('skitter', { vol: .7 }); buzz(25); }
    if (k === 'slow') { const p = this.folk.find(q => q.i > s.k && q.st === 'line' && !q.hid && !s.line[q.i].gone) || this.folk[s.k]; if (p) p.mark = s.k + 1; } if (k === 'walked') { const p = this.folk.find(q => q.st === 'line' && q.i > s.k && s.line[q.i].gone && !q.left); if (p) { p.left = 1; p.st = 'quit'; p.t = 0; this.floor.push({ k: 'basket', x: p.x + 7, y: p.y, t: 0 }); Snd.play('setdown', { vol: .8 }); Snd.play('shop_bell', { vol: .5, delay: 1.4 }); } }
    if (k === 'closing') { this.shut = 1; } if (k === 'end') { this.tellq('baek_close', 1); this.shut = 1; Snd.play('shop_bell', { vol: .5 }); }
    if (k === 'give') this.given(a);
  }
  // it lets go up here and lands down there: the sound, the bounce and the bad news all wait for the landing
  landed({ t, b, y }) { const p = this.pos(t); p.st = 'fall'; p.vy = 0; p.b = b; if (t.kind === 'oranges') p.or = t; if (this.from) { p.x = this.from.x; p.y = this.from.y; } this.pend = p.pend = []; }
  thud(t, p) {
    const b = p.b, w = t.wt, s = this.sim, [cx, y] = t.kind === 'oranges' ? [p.x, this.orangeTop(b)] : this.inBag(t, b); this.kick[b.i] = Math.min(1, .25 + w * .15); Snd.play('grocery_rustle', { vol: .3 + w * .05 }); Snd.play(t.kind === 'oranges' ? 'orange_bump' : w >= 4 ? 'thump' : w >= 2 ? 'setdown' : 'bump', { vol: clamp(.25 + w * .13, .25, .9) * (t.kind === 'oranges' ? 1.8 : 1) }); if (t.kind === 'chips') Snd.play('chip_bag', { vol: .35 }); buzz(w >= 4 ? 22 : 10);
    if (w >= 4) { this.shake = this.rm ? 0 : .12; } this.bits.burst(Math.round(3 + w), cx, y, i => ({ vx: (i - w / 2 - 1) * 11, vy: -12 - (i % 3) * 7, g: 70, life: .35, c: i % 2 ? '#fff3d6' : '#d8aa70' }));
    for (const [k, a] of p.pend || []) {
      if (k === 'crush') { a.t.show = true; const [qx, qy] = this.inBag(a.t, b); Snd.play(drops[a.t.kind] || 'crunch', { vol: .9 }); this.pop(told('bag', 'pops', a.t.kind) || told('bag', 'pops', 'crush'), qx, qy - a.t.h - 6, '#ff9a8a'); const col = { eggs: '#ffd23a', tomatoes: '#e0483c', chips: '#ffe08a' }[a.t.kind] || '#e8b06a'; this.bits.burst(12, qx, qy - 4, i => ({ vx: (i - 5.5) * 9, vy: -34 - (i % 4) * 9, g: 150, life: .6, c: i % 3 ? col : '#fff6e8' })); buzz([30, 30, 30]); if (a.t.kind === 'eggs' && s.cur.id !== 'roni' && s.cur.id !== 'gerald') this.tellq(a.by.kind === 'melon' ? 'baek_melon' : 'baek_eggs', 1); }
      if (k === 'nobeep') { this.pop(H('pop_nobeep'), cx, y - t.h - 6, '#ff9a8a'); buzz(25); } if (k === 'creak') { Snd.play('bag_strain', { vol: .4 + a.lv * .2 }); this.kick[b.i] = 1; if (a.lv > 2) { this.tellq('baek_heavy', 1); this.pop(H('pop_heavy'), this.bx[b.i] + BW / 2, this.fy - BH - 8, '#ff9a8a'); buzz([20, 30, 20]); } }
      if (k === 'roll') { for (let i = 0; i < a.n; i++) this.toss('orange', this.bx[b.i] + BW / 2 + i * 5, this.fy - BH - 8, 18 + i * 9); Snd.play('roll', { vol: .7, delay: .25 }); }
    } p.pend = null;
  }
  toss(n, x, y, v) { this.fall.push({ n, x, y, vx: v * (this.F.left ? -1 : 1), vy: -50, t: 0 }); }
  given(c) {
    this.gv = this.t; const p = this.folk[this.sim.k]; Snd.play('paper', { vol: .7 }); Snd.play('register', { vol: .6, delay: .55 }); this.at(.75, 'leave', () => { p.st = 'leave'; p.t = 0; p.burst = c.burst; p.bag = 1; }); this.ringT = .1;
    const bad = c.crush.length || c.miss || c.burst || c.roll || c.left; if (c.real || c.good) { this.at(.25, 'say', () => { const eggs = c.items.includes('eggs'), K = [eggs && 'baek_good_eggs', c.t < c.par * .75 && this.sim.k > 1 && 'baek_good_fast', 'baek_good'].filter(q => q); if (this.r() < .3 && !c.real && !this.bk) { this.bk = 1; this.tellq(this.r.pick(K), 1); } else this.tellq(c.id + '_good', 1); }); if (c.good) this.pop(H('pop_good'), this.ox + 65, this.by + 26, '#ffe9a0'); } else if (bad) this.badly(c.id, c);
  }
  // a bad line only goes with what it's about
  badly(id, c) { if (!c) return; const by = (k, w) => c.crush.some(q => q.kind === k && (!w || q.by === w)), ok = { roni: by('eggs'), gerald: by('eggs'), dot: by('bread', 'milk') ? 'dot_milk' : c.crush.some(q => q.by === 'melon') && 'dot_melon', feather: c.roll > 0, neighbor: c.burst || c.miss, lonnie: c.burst || c.crush.length }[id]; if (ok) this.at(c.burst ? 1.9 : .25, 'say', () => this.tellq(typeof ok === 'string' ? ok : id + '_bad', 1)); }
  say1(k) { this.note = [k, this.t + 1.8]; }
  // ---------------------------------------------------------------- somebody talking
  tellq(key, now) { if (this.lines && this.lines.length && !now) return; const L = this.words.say(key); if (!L) return; const G = this.G; this.lines = []; for (const [who, s] of L) { const W = q => wrap(this.mc, q, G.AW - 31, 7.111); let cur = ''; const out = q => { const w = W(q); for (let i = 0; i < w.length; i += 2) this.lines.push([who, w.slice(i, i + 2).join(' ')]); }; for (const q of s.match(/[^.?!]+[.?!]+["”]?\s*|[^.?!]+$/g) || [s]) { const n = (cur + q).trim(); if (cur && W(n).length > 2) { out(cur.trim()); cur = q; } else cur += q; } if (cur.trim()) out(cur.trim()); } this.page(); }
  page() { const q = this.lines.shift(); if (!q) { this.talk = null; return; } this.face = this.head(q[0]); this.talk = { s: q[1], key: q[0], t0: this.t, end: this.t + 1.1 + q[1].length * .036 }; }
  head(id) { this.heads = this.heads || {}; const b = id === 'baek' ? 'hyunwoo' : id === 'neighbor' ? (this.folk[clamp(this.sim.k, 0, 9)] || {}).body || 'walker_5' : BODY[id] || id; if (b in this.heads) return this.heads[b]; const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'), ok = this.body(x, b, 'idle_0', 8, 18); return (this.heads[b] = ok ? c : null); }
  body(c, id, n, x, y) { for (const k of ['store', 'people', 'town', 'legends']) if (has(k, id + '_' + n)) return spr(c, k, id + '_' + n, Math.round(x) - 12, Math.round(y) - 23); return false; }
  // ---------------------------------------------------------------- time
  step(dt) {
    const s = this.sim; this.tick(dt); this.beamT -= dt; this.ringT -= dt; this.doorT -= dt; for (const i of [0, 1]) this.kick[i] = Math.max(0, this.kick[i] - dt * 3); s.step(dt); this.drain(); for (const e of this.q) if (this.t >= e[0]) { e[3] = 1; e[2](); } this.q = this.q.filter(e => !e[3]); if (this.lines && this.t > (this.talk ? this.talk.end : 0)) this.page();
    // the belt brings the next one up to the light
    const B = this.beltSpots(), sg = this.F.left ? -1 : 1; let run = 0; s.belt.forEach((t, i) => { const p = this.pos(t), x = this.M(B[i]), d = x - p.x; if (p.st !== 'belt') { p.st = 'belt'; } const v = s.ph === 'come' ? 150 : Math.abs(p.y - this.by) > 1 ? 260 : 62; p.x += clamp(d, -v * dt, v * dt); p.y += clamp(this.by - p.y, -300 * dt, 300 * dt); if (d * sg > .8) run = 1; });
    this.beltOn = clamp((this.beltOn || 0) + (run ? 1 : -1) * dt * 6, 0, 1); this.roll = (this.roll || 0) + this.beltOn * dt * 62 * sg; Snd.loop('belt_loop', this.beltOn > .3 && !s.over ? .14 : 0, null, .05); this.carry(dt);
    for (const b of s.bags) if (b) for (const t of b.L) { const p = this.pos(t), [x, y] = this.inBag(t, b); if (p.st === 'fall') { p.vy += 900 * dt; p.y += p.vy * dt; p.x += (x - p.x) * Math.min(1, dt * 22); if (p.y >= y) { p.y = y; p.st = 'bag'; this.thud(t, p); } } else { p.x = x; p.y = y; if (p.pend) this.thud(t, p); } }
    for (const [id, p] of this.P) if (p.or) { p.vy += 900 * dt; p.y += p.vy * dt; if (p.y >= this.orangeTop(p.b)) { this.thud(p.or, p); this.P.delete(id); } }
    for (const f of this.fall) { f.t += dt; f.vy += 260 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.y > this.fy + 6 && f.vy > 0) { f.y = this.fy + 6; f.vy *= -.35; f.vx *= .8; } } this.fall = this.fall.filter(f => f.t < 2.6); this.people(dt);
  }
  // what's in your hand: heavy things hang back, light ones keep up
  carry(dt) {
    const h = this.hold, s = this.sim; if (!h) { this.sway *= .9; this.ov = null; return; } const t = h.t, p = this.pos(t); if (s.hand !== t) { this.hold = null; this.ov = null; return; } h.u = Math.min(1, h.u + dt * 7); const lift = t.kind === 'rake' ? 12 : t.tall ? 8 : -7, tx = this.fx + h.ox * (1 - h.u) * (t.w > 14 ? 1 : .5), ty = this.fy0 + h.oy * (1 - h.u) + lift * h.u, k = Math.min(1, dt * (34 / (1 + t.wt * .28))), x0 = p.x, y0 = p.y; p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; p.y = Math.min(p.y, this.fy - 4);
    const vx = (p.x - x0) / Math.max(.001, dt), vy = (p.y - y0) / Math.max(.001, dt); const cut = (a, b) => (a - this.beam) * (b - this.beam) <= 0; if (!t.beep && (p.y < this.by + 30 && p.y > this.by - 40 && (cut(x0, p.x) || Math.abs(p.x - this.beam) < 2) || h.u > .3 && this.fy0 < this.by + 26 && this.fy0 > this.by - 40 && cut(h.lx, this.fx))) { s.beep(); this.drain(); } h.lx = this.fx;      // either it crosses the light or your thumb does: a heavy thing hangs back, and that's not your fault
    const ov = this.over(t); if (ov) { const b = s.bags[ov.i] || s.newBag(1), q = s.hover(b, ov.cx, t, this.snap()); this.ov = Object.assign({ b, i: ov.i }, q); if (q.fit && !this.warned && (q.heavy || q.crush.length)) { this.warned = 1; Snd.play(q.heavy ? 'bag_strain' : 'grocery_rustle', { vol: .5 }); buzz(15); } if (!q.heavy && !q.crush.length) this.warned = 0; } else { this.ov = null; this.warned = 0; }
    if (t.kind === 'rake') { this.swayV += (-vx * .07 - this.sway) * 90 * dt - this.swayV * 9 * dt; this.sway = clamp(this.sway + this.swayV * dt, -11, 11); this.rack(p); } else this.sway *= .9;
    if (t.kind === 'oranges') { this.jig = Math.max(0, this.jig + (Math.hypot(vx, vy) > 330 ? dt * 3.2 : -dt * 2)); if (this.jig > 1) { this.jig = 0; s.loseOne(); this.drain(); } }
  }
  rackBox() { return this.F.left ? [this.ox + 1, this.A + 3] : [this.ox + 114, this.A + 3]; }
  rack(p) { if (!this.candy || this.t < (this.nextCandy || 0)) return; const [x, y] = this.rackBox(), hx = p.x + this.sway, hy = p.y - 57; if (hx + 13 > x + 1 && hx - 13 < x + 14 && hy + 7 > y && hy < y + 24) { this.candy--; this.nextCandy = this.t + .55; this.sim.knock(); this.drain(); this.toss('candy', x + 7, y + 12, this.F.left ? 14 : -14); this.rackT = .4; } }
  people(dt) {
    const s = this.sim, k = clamp(s.k, 0, s.n); let n = s.ph === 'give' ? 0 : 0; for (const p of this.folk) {
      p.t += dt; if (p.st === 'gone') continue; let tx = p.x, ty = p.y, v = 38; if (p.st === 'line') { const r = s.ph === 'gap' && s.k >= 0 && !this.folk[k].bag ? p.i - k : this.folk.filter(q => q.i < p.i && q.st === 'line').length; if (r > 2 || r < 0) { p.hid = r > 2; if (p.hid) continue; } [tx, ty] = SPOT[Math.min(3, r)]; p.at = r; if (p.hid) { p.hid = false; this.doorT = .8; Snd.play('shop_bell', { vol: .3 }); } }
      if (p.st === 'leave' || p.st === 'quit') { tx = WALK[0]; ty = p.y < 90 && p.x > 118 ? p.y + 4 : WALK[1] + 5; v = 44; if (p.st === 'leave' && p.burst && p.x < 104 && !p.split) { p.split = 1; p.wait = 1.6; p.bag = 0; this.spill(p); } if (p.wait > 0) { p.wait -= dt; p.go = false; continue; } if (Math.abs(p.x - tx) < 2) { p.st = 'gone'; this.doorT = .6; continue; } }
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); p.go = d > 1; if (p.go) { p.x += dx / d * Math.min(d, v * dt); p.y += dy / d * Math.min(d, v * dt); p.dir = Math.abs(dx) > 3 ? dx > 0 ? 'right' : 'left' : p.dir; }
    } for (const f of this.floor) f.t += dt;
  }
  spill(p) { Snd.play('tear'); Snd.play('thump', { delay: .12 }); Snd.play('roll', { vol: .7, delay: .3 }); buzz([40, 30, 60]); this.shake = .25; const C = ['#e0483c', '#4f9a56', '#f5c542', '#8fb4e0', '#f59332', '#fff6e8', '#d99a52']; for (let i = 0; i < 9; i++) this.floor.push({ k: 'bit', x: p.x - 9 + i * 2.6, y: p.y + (i % 3) - 1, vx: (i - 4) * 3, c: C[i % 7], t: 0 }); }
  // ---------------------------------------------------------------- the pointing hand
  show() {
    const s = this.sim; if (s.over || s.ph !== 'bag' || s.hand || !s.belt.length || this.hold) return null; const T = s.belt.filter(t => this.F.left ? this.pos(t).x < this.M(4) : this.pos(t).x > this.M(4)); if (!T.length) return null; const t = [...T].sort((a, b) => b.wt - a.wt)[0], p = this.pos(t); let i = 0, best = 0; const b = s.bags[0]; const x = BW / 2; if (s.bags[1] && s.weight(b, t) > b.limit) i = 1;
    return { step: 'bag', id: 'bag' + t.id, wait: s.k ? 4 : 1.2, sp: 55, path: [[p.x, p.y - Math.min(t.h, 20) / 2], [this.beam + (this.F.left ? -3 : 3), this.by - 6], [this.bx[i] + x, this.by + 20]] };
  }
  hint() {
    const s = this.sim, o = this.ov, t = s.hand; if (this.note && this.t < this.note[1]) return H(this.note[0]); if (s.ph !== 'bag') return '';
    if (t && o) { if (!t.beep) return H('nobeep'); if (o.heavy) return H('toomuch'); if (!o.fit) return H('nofit'); if (o.crush.length) return H('crush'); if (o.spill) return H('spill'); } if (t && t.kind === 'rake') return told('bag', 'start', 'new_rake'); if (t && t.kind === 'umbrella') return H('umbrella'); if (t && t.kind === 'oranges') return this.jig > .35 ? H('shaky') : '';
    if (s.bags.some(b => b && s.weight(b) > b.limit)) return H('over'); if (s.level > 0 && !s.bags[1] && s.bags[0] && s.sag(s.bags[0]) > 0 && !s.bags[0].cloth && s.belt.length > 1) return told('bag', 'start', 'new_bag'); if (s.k === 0 && s.level === 0) return s.cur.beeps > 1 ? told('bag', 'start', 'steps1') : told('bag', 'start', 'steps0'); return '';
  }
  // ---------------------------------------------------------------- the store
  pc(c, n, x, y) { return spr(c, 'store', n, Math.round(this.X(x)), Math.round(this.Y(y))); }
  room(c) {
    const s = this.sim, G = this.G, t = this.rm ? 0 : this.t, sea = this.F.o.season || 'fall'; c.save(); c.beginPath(); c.rect(0, this.ry, G.AW, this.rh); c.clip(); const [jx, jy] = this.jolt(.5); c.translate(jx, jy); c.fillStyle = '#e8dcc0'; c.fillRect(0, this.ry, G.AW, this.rh); if (BG) c.drawImage(BG, this.X(0), this.Y(-84)); if (!S) { c.restore(); return; }
    const at = n => { const p = S.at[n]; if (p) this.pc(c, n, p[0], p[1]); }; for (const n of ['mirror', 'bulletin', 'mug_shelf', 'aisle_sign_1', 'tube_1_on', 'tube_2_on', 'hanging_' + sea, 'wall_1_full', 'magazine_rack']) at(n);
    const bk = this.ringT > 0 ? 'ring_' + (Math.floor(this.ringT * 12) % 2) : this.talking() && this.talk.key === 'baek' ? 'talk_' + Math.floor(this.t * 5) % 2 : s.ph === 'give' && this.t - this.gv < 1.2 ? 'change_' + (this.t - this.gv > .5 ? 1 : 0) : 'idle_0'; if (!this.body(c, 'hyunwoo', bk, this.X(138), this.Y(67))) this.body(c, 'hyunwoo', 'idle_0', this.X(138), this.Y(67));
    at('counter'); at(s.ph === 'give' && this.t - this.gv > .5 ? 'register_open' : 'register_shut'); at('roller_on'); at('penny_tray'); at('gond_1_full'); if (this.gv && s.ph === 'give' && this.t - this.gv > .42 && this.t - this.gv < .85) { const y = this.Y(63); box(c, this.X(140), y - 9, 8, 10, PAPER[0]); }
    const Z = [...this.folk.filter(p => p.st !== 'gone' && !p.hid).map(p => [p.y, () => this.person(c, p)]), [91, () => { at('lottery'); at('lottery_note'); }], ...this.floor.map(f => [f.y - .1, () => this.onFloor(c, f)])]; Z.sort((a, b) => a[0] - b[0]).forEach(z => z[1]()); at(this.doorT > 0 ? 'door_open' : 'door_closed'); if (this.doorT <= 0) at(this.shut ? 'door_sign_closed' : 'door_sign_open'); at(this.doorT > 0 && !this.rm ? 'bell_' + Math.floor(this.t * 9) % 3 : 'bell_0');
    c.restore(); c.fillStyle = INK; c.fillRect(0, this.A - 1, G.AW, 1);
  }
  person(c, p) {
    const x = this.X(p.x), y = this.Y(p.y), f = this.rm ? 0 : Math.floor(this.t * 7) % 4, s = this.sim; c.fillStyle = 'rgba(52,36,56,.22)'; c.fillRect(Math.round(x) - 5, Math.round(y), 11, 1); let n;
    if (p.go) n = (p.st === 'leave' && p.bag ? 'bag_' : p.st === 'line' ? 'basket_' : 'walk_') + p.dir + '_' + f; else if (p.wait > 0) n = 'idle_0'; else if (p.at === 0 && p.st === 'line') n = s.ph === 'give' ? 'pay_1' : this.talking() && this.talk.key === p.id ? 'talk_' + Math.floor(this.t * 5) % 2 : 'walk_up_0'; else n = 'basket_right_0';
    this.body(c, p.body, n, x, y) || this.body(c, p.body, 'walk_up_0', x, y); if (p.mark === s.k + 1 && p.st === 'line' && s.ph === 'bag' && !p.go) { const late = s.cur.t > s.cur.par; const X = clamp(Math.round(x), this.ox + 9, this.G.AW - 9), Y = Math.round(y) - 26; const col = late ? '#ffe14a' : '#fff'; box(c, X - 7, Y - 9, 14, 10, col); c.fillStyle = col; c.fillRect(X - 1, Y + 1, 2, 1); text(c, late ? '!' : '...', X, Y - 1, { px: 7.111, align: 'center' }); }
  }
  onFloor(c, f) { const x = Math.round(this.X(f.x + (f.vx || 0) * Math.min(.5, f.t))), y = Math.round(this.Y(f.y)); if (f.k === 'basket') { box(c, x - 4, y - 5, 9, 6, '#d0555a'); c.fillStyle = INK; c.fillRect(x - 3, y - 7, 7, 1); return; } const up = this.rm ? 0 : Math.round(Math.max(0, Math.sin(Math.min(1, f.t * 2.4) * Math.PI)) * 7); c.fillStyle = INK; c.fillRect(x - 2, y - 3 - up, 4, 4); c.fillStyle = f.c; c.fillRect(x - 1, y - 2 - up, 2, 2); }
  // ---------------------------------------------------------------- the counter, the belt and the light
  counter(c) {
    const G = this.G, A = this.A, by = this.by, W = G.AW; c.fillStyle = '#2f7d4a'; c.fillRect(0, A, W, by - A); c.fillStyle = '#3c9459'; c.fillRect(0, A, W, 2); c.fillStyle = '#2a6f42'; for (let x = 6 + this.ox; x < W; x += 13) c.fillRect(x, A + 2, 1, by - A - 2); c.fillStyle = '#e9dfc6'; c.fillRect(0, by, W, G.AH - by); c.fillStyle = '#d6c8a8'; for (let y = by + 24; y < G.AH; y += 12) c.fillRect(0, y, W, 1); c.fillStyle = '#c4b48e'; c.fillRect(0, this.fy + 5, W, G.AH - this.fy - 5); c.fillStyle = '#a08c66'; c.fillRect(0, this.fy + 5, W, 1); c.fillStyle = '#b8a67e'; for (let y = this.fy + 15; y < G.AH; y += 11) c.fillRect(0, y, W, 1);
    // the belt
    const a = this.F.left ? this.M(82) : 0, w = this.F.left ? W - a : this.M(82); c.fillStyle = INK; c.fillRect(a, by - 1, w, 10); c.fillStyle = '#4a4656'; c.fillRect(a, by, w, 5); c.fillStyle = '#5e5a6c'; const r = Math.floor(((this.roll || 0) % 9 + 9) % 9); for (let x = a - 9 + r; x < a + w; x += 9) { const x0 = Math.max(a, x); if (x + 2 > x0) c.fillRect(x0, by, x + 2 - x0, 5); } c.fillStyle = '#8a8fa0'; c.fillRect(a, by + 5, w, 3); c.fillStyle = '#c9ced8'; c.fillRect(a, by + 5, w, 1);
    // the plate the light comes out of
    const px = Math.min(this.M(82), this.M(98)); box(c, px, by - 1, 16, 11, '#c9ced8'); c.fillStyle = '#f2f4f8'; c.fillRect(px + 1, by, 14, 1); c.fillStyle = '#30283c'; c.fillRect(px + 3, by + 2, 10, 5);
    if (this.candy || this.sim.level > 1) this.rackDraw(c);
  }
  light(c) {
    const x = Math.round(this.beam), by = this.by, on = this.beamT > 0, need = this.sim.hand && !this.sim.hand.beep, top = this.A + 5; c.fillStyle = on ? 'rgba(255,220,210,.55)' : need ? 'rgba(255,70,60,.34)' : 'rgba(255,70,60,.2)'; c.fillRect(x - 2, top, 5, by - top + 4); c.fillStyle = on ? '#fff' : '#ff4a3c'; if (on || need || this.rm || true) c.fillRect(x, top, 1, by - top + 4); c.fillStyle = on ? '#fff' : '#ff8a7c'; c.fillRect(x - 4, by + 3, 9, 2);
  }
  rackDraw(c) { const [x, y] = this.rackBox(), j = this.rackT > 0 && !this.rm ? Math.round(Math.sin(this.t * 60)) : 0; if (this.rackT > 0) this.rackT -= 1 / 60; c.fillStyle = INK; c.fillRect(x + 1 + j, y, 13, 2); c.fillRect(x + 7 + j, y, 1, 25); c.fillStyle = '#c9ced8'; c.fillRect(x + 1 + j, y, 13, 1); for (let i = 0; i < this.candy; i++) { const q = 5 - i; spr(c, 'goods', 'candy', x + (q % 2 ? 8 : 0) + j, y + 1 + Math.floor(q / 2) * 8); } }
  // ---------------------------------------------------------------- the bags
  orangeSpots(n) { const L = []; let r = 0; while (L.length < n) { const m = r % 2 ? 4 : 5; for (let i = 0; i < m && L.length < n; i++) L.push([4 + (r % 2 ? 4.5 : 0) + i * 9, r * 7.6]); r++; } return L; }
  orangeTop(b) { const L = this.orangeSpots(Math.max(1, b.or)); return this.fy - L[L.length - 1][1]; }
  folded(c, i) { const x = this.bx[i] - 1, y = this.fy + 4, on = this.sim.ph === 'bag' && this.sim.bags[0] && this.sim.sag(this.sim.bags[0]) > 0 && !this.sim.bags[0].cloth && this.sim.belt.length; for (let k = 0; k < 4; k++) { box(c, x + (k % 2), y - 4 - k * 3, BW + 2, 4, PAPER[k % 2]); } if (on && (this.rm || Math.floor(this.t * 4) % 2)) this.dash(c, x - 1, y - 19, BW + 6, 21, '#fff'); }
  dash(c, x, y, w, h, col) { const o = this.rm ? 0 : Math.floor(this.t * 9) % 6; c.fillStyle = col; const P = 2 * (w + h); for (let i = 0; i < P; i++) { if ((i + o) % 6 > 3) continue; const a = i < w ? [i, 0] : i < w + h ? [w - 1, i - w] : i < 2 * w + h ? [2 * w + h - 1 - i, h - 1] : [0, P - 1 - i]; c.fillRect(Math.round(x) + a[0], Math.round(y) + a[1], 1, 1); } }
  bag(c, b) {
    const s = this.sim, C = b.cloth ? CLOTH : PAPER, x0 = this.bx[b.i], sg = s.sag(b), dip = this.dip(b), hot = s.weight(b) > b.limit, u = this.rm ? 1 : clamp(b.t / .28, 0, 1), k = this.kick[b.i], would = this.ov && this.ov.i === b.i && this.ov.heavy; let y = this.fy + 2, j = this.rm ? 0 : Math.round(Math.sin(this.t * 34) * k * 1.6 + (hot || would ? Math.sin(this.t * 26) * .9 : 0)), off = 0, fold = 0;
    if (s.ph === 'give') { const g = this.t - this.gv; fold = clamp(g / .28, 0, 1); off = g > .3 ? -Math.round(ease.in ? ease.in(clamp((g - .3) / .45, 0, 1)) * 150 : clamp((g - .3) / .45, 0, 1) ** 2 * 150) : 0; if (g > .8) return; } const h = Math.round((BH + 3) * (u < 1 ? ease.back(u) : 1) - fold * 7); c.save(); c.translate(j, off);
    // the back of it, the inside
    c.fillStyle = INK; c.fillRect(x0 - 4, y - h, BW + 8, h + 3 + dip); c.fillStyle = C[4]; c.fillRect(x0 - 3, y - h + 1, BW + 6, h + dip); c.fillStyle = C[3]; c.fillRect(x0 - 3, y - h + 1, 11, h + dip); c.fillRect(x0 + BW - 8, y - h + 1, 11, h + dip); c.fillStyle = C[2]; for (let i = 0; i < BW + 8; i += 4) c.fillRect(x0 - 4 + i, y - h - 2 + (i % 8 ? 1 : 0), 4, 3);
    if (b.cloth) { c.fillStyle = INK; for (const q of [10, 32]) { c.fillRect(x0 + q - 1, y - h - 7, 3, 7); } c.fillRect(x0 + 10, y - h - 8, 23, 3); c.fillStyle = C[1]; c.fillRect(x0 + 11, y - h - 7, 21, 1); }
    if (u >= 1) {
      const T = b.L.map(t => [t, this.pos(t)]).filter(([t, p]) => p.st !== 'fall'); for (const [t] of T) { const danger = this.ov && this.ov.i === b.i && this.ov.fit && this.ov.crush.includes(t), w = danger && !this.rm ? Math.round(Math.sin(this.t * 40)) : 0, [cx, by] = this.inBag(t, b); this.good(c, t, cx + w, by); if (danger) this.dash(c, cx - t.w / 2 - 1, by - t.h - 1, t.w + 2, t.h + 2, '#ff4a3c'); }
      if (b.or) { let n = b.or; for (const [, p] of this.P) if (p.or && p.b === b) n -= p.or.n; for (const [ox, oy] of this.orangeSpots(Math.max(0, n))) spr(c, 'goods', 'orange', x0 + Math.round(ox) - 4, Math.round(this.fy + dip - oy) - 9); }
    }
    // the front: the two sides, and the bottom that sags
    c.fillStyle = C[0]; c.fillRect(x0 - 3, y - h + 2, 3, h + dip); c.fillRect(x0 + BW, y - h + 2, 3, h + dip); c.fillRect(x0 - 3, y - 2 + dip, BW + 6, 4); c.fillStyle = C[1]; c.fillRect(x0 - 3, y - h + 2, 1, h - 2); c.fillRect(x0 + BW, y - h + 2, 1, h - 2); c.fillRect(x0 - 3, y - 2 + dip, BW + 6, 1); c.fillStyle = C[2]; c.fillRect(x0 - 1, y - h + 2, 1, h + dip - 4); c.fillRect(x0 + BW + 2, y - h + 2, 1, h + dip);
    if (b.cloth) { c.fillStyle = '#ff8ab0'; for (const q of [2, 13, 24, 35]) { c.fillRect(x0 + q, y - 1 + dip, 3, 1); c.fillRect(x0 + q + 1, y - 2 + dip, 1, 3); } }
    if (sg > 0) { c.fillStyle = C[3]; const n = Math.ceil(sg * 4); for (let i = 0; i < n; i++) { const q = 5 + i * 8, l = 2 + Math.round(sg * 4); c.fillRect(x0 + q, y - 1 + dip - l, 1, l); c.fillRect(x0 + BW - q, y - 1 + dip - l, 1, l); } } if (hot) { c.fillStyle = '#ff4a3c'; for (let i = 0; i < 9; i++) c.fillRect(x0 + 4 + i * 4, y + dip + (i % 2), 3, 1); c.fillStyle = INK; for (let i = 0; i < 9; i += 2) c.fillRect(x0 + 6 + i * 4, y - 1 + dip, 2, 2); }
    if (fold > 0) { c.fillStyle = INK; c.fillRect(x0 - 5, y - h - 1, BW + 10, 6); c.fillStyle = C[1]; c.fillRect(x0 - 4, y - h, BW + 8, 4); c.fillStyle = C[2]; c.fillRect(x0 - 4, y - h + 3, BW + 8, 1); c.fillStyle = C[0]; c.fillRect(x0 - 3, y - h + 5, BW + 6, h - 6 + dip); c.fillStyle = C[1]; c.fillRect(x0 - 3, y - h + 5, 2, h - 6 + dip); c.fillStyle = C[2]; c.fillRect(x0 + BW + 1, y - h + 5, 2, h - 6 + dip); c.fillRect(x0 + 12, y - h + 9, 1, h - 14); c.fillRect(x0 + BW - 12, y - h + 9, 1, h - 14); }
    c.restore();
  }
  good(c, t, cx, y) {
    const n = t.kind, x = Math.round(cx); y = Math.round(y); if (n === 'oranges') { [[-9, 0], [0, 0], [9, 0], [-4, 8], [5, 8]].slice(0, t.n).forEach(([a, b], i) => { const w = this.jig > .3 && !this.rm ? Math.round(Math.sin(this.t * 40 + i * 2) * this.jig * 2) : 0; spr(c, 'goods', 'orange', x + a - 4, y - b - 9 + w); }); return; }
    if (n === 'rake') { const s = this.hold && this.hold.t === t ? this.sway : 0; for (let j = 0; j < 58; j += 4) part(c, 'goods', 'rake', 0, j, 27, Math.min(4, 58 - j), x - 13 + Math.round(s * (1 - j / 58)), y - 58 + j); return; }
    const bad = t.bad && t.show && has('goods', n + '_x') ? n + '_x' : n, f = has('goods', bad) ? KIND[n] : null; if (!f) return; const hh = { bread_x: 6, chips_x: 9, cereal_x: 13, bulb_x: 7, tea_x: 6, bananas_x: 7, flour_x: 12, eggs_x: 10, tomatoes_x: 9 }[bad] || f.h; spr(c, 'goods', bad, x - Math.floor(f.w / 2), y - hh);
  }
  things(c) {
    const s = this.sim; for (let i = s.belt.length - 1; i >= 0; i--) { const t = s.belt[i], p = this.pos(t); if (p.x > -30 && p.x < this.G.AW + 30) this.good(c, t, p.x, p.y); } if (s.cur && s.cur.id === 'feather' && s.belt.length) { const n = s.belt.length * 5, q = this.M(41); text(c, String(n), q, this.A + 11, { px: 7.111, align: 'center', color: '#ffd9a0' }); }
  }
  heldDraw(c) {
    const s = this.sim, h = this.hold, o = this.ov; if (o && h) { const t = h.t, x0 = this.bx[o.i], d = o.b.L ? this.dip(o.b) : 0; const col = !o.fit ? '#8a8794' : o.crush.length || o.heavy || o.spill ? '#ff4a3c' : !t.beep ? '#ffe14a' : '#fff'; if (t.kind === 'oranges') this.dash(c, x0 - 1, this.orangeTop(o.b) - 14, BW + 2, 14, col); else if (o.fit) this.dash(c, x0 + o.x - (t.kind === 'rake' ? 1 : 0), this.fy + d - o.y - (t.tall ? Math.min(t.h, BH) : t.h), t.w + (t.kind === 'rake' ? 2 : 0), t.tall ? Math.min(t.h, BH) : t.h, col); }
    if (h) { const p = this.pos(h.t); this.good(c, h.t, p.x, p.y); if (h.t.beep && !this.rm && this.beamT > 0) { c.globalAlpha = .4; c.fillStyle = '#ff4a3c'; c.fillRect(Math.round(this.beam) - 1, Math.round(p.y - h.t.h), 3, h.t.h); c.globalAlpha = 1; } }
    for (const b of s.bags) if (b) for (const t of b.L) { const p = this.pos(t); if (p.st === 'fall') this.good(c, t, p.x, p.y); } for (const [, p] of this.P) if (p.or) this.good(c, p.or, p.x, p.y); for (const f of this.fall) spr(c, 'goods', f.n, Math.round(f.x) - 4, Math.round(f.y) - 9);
  }
  draw(c) {
    const s = this.sim, G = this.G; c.fillStyle = INK; c.fillRect(0, 0, G.AW, G.AH); this.room(c); c.save(); c.beginPath(); c.rect(0, this.A, G.AW, G.AH - this.A); c.clip(); const [jx, jy] = this.jolt(.6); c.translate(jx, jy); this.counter(c); if (s.level > 0 && !s.bags[1] && s.ph !== 'give') this.folded(c, 1); for (const b of s.bags) if (b) this.bag(c, b); c.restore(); this.things(c); this.light(c); this.heldDraw(c); const o = this.ov, h = this.hint(); this.noStripTalk = !!h && (!!(this.note && this.t < this.note[1]) || !!(s.hand && o && (!s.hand.beep || !o.fit || o.heavy || o.crush.length || o.spill)) || this.jig > .35 && !!s.hand); this.front(c, info.title, clamp(s.k, 0, 9), h);
  }
}
// how it went, in Moss's words. Nobody in particular is saying it
export const closing = (R, o) => { const g = R.grade, K = [{ F: R.eggs && 'F_eggs', D: R.crush.some(k => k.kind === 'bread') && 'D_bread', B: R.eggs && 'B_eggs', C: !R.burst && 'C_held', A: !R.burst && 'A_held' }[g], g].filter(k => k), q = stamp('bag', Math.random() < .5 || (g === 'F' || g === 'B') && R.eggs ? K : K.reverse(), o); return q ? { who: null, face: null, text: q[0][1] } : null; };
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
