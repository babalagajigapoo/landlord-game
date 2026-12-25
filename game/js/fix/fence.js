// Fence. Lift the driver and let go: the higher it was, the further the post goes in. Stop when the top meets the string. Then the boards go up and follow whatever you did. (The game without pictures is fence_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, bubble, hud, spr, tile, person, lasts } from './frame.js';
import { Lo } from './pix.js';
import { Sim, HIGH, LEAST, NEAR, load as pics } from './fence_sim.js';
export { Sim } from './fence_sim.js';
export const load = () => { Snd.load(SOUNDS); return pics(); };
export const SOUNDS = ['sledge_1', 'sledge_2', 'thump', 'thump2', 'clang', 'solid', 'plank', 'plank2', 'plank3', 'path', 'path2', 'path3', 'scrape', 'setdown', 'setdown2', 'creak', 'birds_loop', 'ting_wood_1', 'ting_wood_2', 'ting_wood_3', 'wood_crack_1', 'wood_crack_2', 'wood_crack_3', 'wood_snap_1', 'wood_snap_2', 'wood_spoon_1', 'wood_spoon_2'];

export const info = {
  id: 'fence', title: 'Fence', kind: 'middle', go: 'Get the driver', done: "That's a fence", ghost: true,
  blurb: 'Every post stops at the string. You can always hit it again. You can never pull it back up.',
  steps: ['Pull the grip up and let go. Higher hits harder.', 'Stop when the post meets the string.'],
  withKit: ['with a borrowed driver', 'with your own driver', 'with the good driver'],
  next: ['The class and your own tools would get you a B.', 'The good tools and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: 'The post will still be there. So will the string.',
};
const rnd = Math.round, SP = 42, TALL = 60, ARM = 17, WALK = ['walker_3', 'walker_5', 'walker_2', 'walker_7'];

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.r = dice(sim.r() * 1e9); this.t = 0; this.idle = 0; this.lo = new Lo(); this.bits = new Bits(F.rm, true); this.pops = []; this.hold = null; this.outro = 3; this.words = F.o.words || {}; this.look = F.o.sprite || (F.o.who === 'dez' ? 'bailey_dez' : F.o.who || 'dot'); this.next = WALK[this.r.int(0, 3)];
    this.says = null; this.said = {}; this.shake = 0; this.f = F.left ? -1 : 1; this.cam = 0; this.sp = SP; this.clk = 0; this.who = { id: this.look, k: 0 }; this.style = ['fen_board', 'fen_board_point', 'fen_board_ear'][this.r.int(0, 2)]; this.nailed = 0; this.puffs = []; this.squash = 0; this.hits = 0; this.layout();
  }
  layout() { const G = this.G, tall = G.AH - 231; this.S = rnd(G.top + 121 + tall * .5); this.ground = this.S + TALL; this.ax = rnd(G.AW / 2 - this.f * 13); this.n = this.sim.P.length; }
  px(i) { return this.ax + this.f * (i - this.cam) * this.sp; }      // where a post stands on the screen
  sy(p) { return this.S + p.drop; }
  top(p) { return this.sy(p) - p.up; }
  // the string, the way it hangs between the posts and on past them
  str(x) { const u = (x - this.ax) / (this.f * this.sp) + this.cam; return this.S + this.sim.slope * (u - (this.n - 1) / 2); }
  grip() { const s = this.sim, x = this.px(s.i); return [x + this.f * ARM, this.top(s.p) - s.high() + 62]; }
  pop(s, x, y, c = '#fff', d = 1.3) { this.pops = [{ s, x, y, c, d, t: 0 }]; }      // only ever one at a time: the newest wins
  talk(s) { if (s) this.says = { s, t: 0 }; return !!s; }
  // ---------------------------------------------------------------- the thumb is down on the grip, so the post and the string stay in sight
  down(x, y) { this.idle = 0; const s = this.sim; if (s.over || s.phase !== 'work') return; const [a, b] = this.grip(), d = Math.hypot(x - a, y - b), px = this.px(s.i); if (d > 25 && !(Math.abs(x - px) < 15 && y < this.top(s.p) && y > this.top(s.p) - 44)) { this.nudge = .5; return; } if (!s.grab()) return; this.hold = { y }; Snd.play('setdown', { vol: .3 }); buzz(6); }
  move(x, y) { this.idle = 0; const h = this.hold, s = this.sim; if (!h) return; s.pull(h.y - y); h.y = y; this.drain(); }
  up_(lost) { const h = this.hold; this.hold = null; if (h) { this.sim.let(lost); this.drain(); } }
  drain() {
    const s = this.sim, E = s.ev; s.ev = []; for (const [k, i, a, b] of E) {
      const p = s.P[i], sky = Math.max(this.G.top + 28, this.S - 107), x = i != null && p ? this.px(i) : this.G.AW / 2, y = p ? this.top(p) : this.S;
      if (k === 'hit') { const g = p.g, rock = g === 'rock'; this.hits++; this.shake = .12 + a * .16; this.squash = .12; Snd.play(['sledge_1', 'sledge_2'][this.hits % 2], { vol: .35 + .5 * a }); Snd.play(this.hits % 2 ? 'thump' : 'thump2', { vol: .4 + .6 * a }); if (rock) Snd.play('clang', { vol: .35 + .3 * a }); buzz(rock ? [25, 20, 40] : 20 + rnd(a * 45));
        this.puffs.push({ i, t: 0 }); if (!this.rm) this.bits.burst(rnd(3 + a * 9), x, this.ground, () => ({ vx: this.r.span(-45, 45), vy: this.r.span(-70 * a - 15, -10), c: this.r.pick(g === 'clay' ? ['#d07a4a', '#b85a34'] : rock ? ['#b9bec8', '#8a7258'] : ['#7a4d34', '#5a3626']), w: 2, h: 2, life: .6, g: 220 }));
        if (rock && !this.said.rock) { this.said.rock = 1; this.talk(this.words.rock && this.words.rock()); } else if (this.hits === 2 && !this.said.shake) { this.said.shake = 1; this.talk(this.words.shake && this.words.shake()); } }
      else if (k === 'good') { this.pop(p.caught ? 'Caught on the string' : 'At the string', x, sky, '#b8f0a0'); Snd.play('ting_wood', { vol: .7 }); buzz([12, 20, 12]); } else if (k === 'low') { this.pop('Too low', x, sky, '#ff9a8a', 1.6); Snd.play('wood_spoon', { vol: .7 }); buzz([40, 30, 40]); } else if (k === 'crack') { this.pop('One more and it splits', x, sky, '#ffe9a0', 1.8); Snd.play('wood_crack', { vol: .6 }); } else if (k === 'split') { this.pop('The top split', x, sky, '#ff9a8a', 1.4); Snd.play('wood_snap', { vol: .5 }); } else if (k === 'caught') { Snd.play('creak', { vol: .5 }); }
      else if (k === 'down') Snd.play('setdown2', { vol: .4 }); else if (k === 'top') buzz(10); else if (k === 'next') { Snd.play(['path', 'path2', 'path3'][this.r.int(0, 2)], { vol: .6 }); if (i === Math.max(1, this.n - 2) && !this.said.side) { this.said.side = 1; this.swap(this.next, this.words.side && this.words.side()); } } else if (k === 'boards') { this.says = null; this.swap(this.look); }
      else if (k === 'over') { const m = s.score().marks, bad = m.wavy || m.low; this.pop(bad ? 'It goes up and down' : 'Straight as a string', this.G.AW / 2, this.S - 16, bad ? '#ffe9a0' : '#ffe04a', 2.6); this.talk(bad ? this.words.wavy && this.words.wavy({ low: m.low > 0, wavy: m.wavy > 0, notlow: !m.low }) : this.words.good && this.words.good()); this.end = 1; }
    }
  }
  swap(id, line) { this.who.to = id; this.who.line = line; }      // whoever's watching walks off and somebody else walks up
  step(dt) {
    const s = this.sim; this.t += dt; this.idle += dt; const a = s.lift; s.step(dt); this.drain(); if (this.shake > 0) this.shake -= dt; if (this.squash > 0) this.squash -= dt; if (this.nudge > 0) this.nudge -= dt; if (s.phase === 'work') this.cam += (s.i - this.cam) * Math.min(1, dt * (this.rm ? 30 : 7));
    if (s.held) { this.clk += Math.abs(s.lift - (this.la || 0)); if (this.clk > 5) { this.clk = 0; Snd.play('scrape', { vol: .16 }); } } this.la = s.lift;
    const W = this.who; if (W.to && W.to !== W.id && !(this.says && W.k === 0)) { W.k += dt * 2.4; if (W.k >= 1) { W.id = W.to; W.k = 1; W.to = null; } } else if (!W.to || W.to === W.id) { if (W.k > 0) W.k = Math.max(0, W.k - dt * 2.4); if (W.k === 0 && W.line) { this.talk(W.line); W.line = null; } if (W.to === W.id) W.to = null; }
    if (s.phase === 'boards' || s.over) { const k = Math.min(1, dt * 5), sp = this.n < 3 ? 44 : 104 / (this.n - 1); this.sp += (sp - this.sp) * k; this.cam += ((this.n - 1) / 2 - this.cam) * k * 1.6; this.ax += (this.G.AW / 2 - this.ax) * k; const n = clamp(Math.floor((s.bt - .7) / .15), 0, 13); if (n > this.nailed) { this.nailed = n; Snd.play(['plank', 'plank2', 'plank3'][n % 3], { vol: .5 }); buzz(8); } }
    if (this.says && (this.says.t += dt) > (this.end ? 9 : lasts(this.says.s))) this.says = null; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); for (const p of this.puffs) p.t += dt; this.puffs = this.puffs.filter(p => p.t < .36); this.bits.step(dt); Snd.loop('birds_loop', .12); if (s.over && !this.mk && this.F.ghost) { this.mk = 1; this.F.ghost.mark('first'); }
  }
  // ---------------------------------------------------------------- the hand that shows how. The first time it does the whole job, after that it only shows how to lift
  show() { const s = this.sim; if (s.phase !== 'work' || s.held || s.fall || s.wait > 0 || this.hold) return null; const [x, y] = this.grip(), p = s.p, max = s.depth(p, HIGH), up = !s.first ? 14 : p.up > max ? HIGH - 2 : Math.max(LEAST + 1, s.lifted(p, p.up)); return { step: 'lift', id: 'lift' + s.i + (p.n > 0 ? p.n % 2 : 'a'), path: [[x, y], [x, y - up]], exact: true, sp: 26 }; }
  // ---------------------------------------------------------------- pictures
  draw(c0) {
    const G = this.G, s = this.sim, W = Math.ceil(G.AW), H = Math.ceil(G.AH), c = this.lo.start(W, H), sh = this.shake > 0 && !this.rm ? rnd(Math.sin(this.t * 75) * this.shake * 9) : 0, g = this.ground, t = this.rm ? 0 : this.t; c.save(); c.translate(0, sh);
    tile(c, 'fence', 'fen_sky', 0, -4, W, g); c.fillStyle = '#e9f4fd'; for (const [x, y, w] of [[8, 34, 26], [84, 50, 34], [40, 74, 20]]) { const X = ((x - this.cam * 5 * this.f) % (W + 40) + W + 40) % (W + 40) - 30; c.fillRect(rnd(X), G.top + y, w, 4); c.fillRect(rnd(X) + 5, G.top + y - 4, w - 11, 4); } tile(c, 'fence', 'fen_grass', 0, g - 20, W, 20); this.dirt(c, g, W, H);
    if (s.phase === 'work') this.person(c, g - 6); const done = s.phase !== 'work'; if (done) this.rails(c, W); s.P.forEach((p, i) => this.post(c, p, i)); if (done) this.boards(c, W); else { this.string(c, W); this.driver(c); } if (done) this.person(c, g + 4);
    for (const p of this.puffs) spr(c, 'fence', 'fen_dust_' + Math.min(2, Math.floor(p.t / .12)), rnd(this.px(p.i)) - 10, g - 11); c.restore(); this.bits.draw(c); c0.fillStyle = INK; c0.fillRect(0, 0, G.AW, G.AH); this.lo.onto(c0); this.speak(c0); hud(c0, this.F, info.title, s.P.filter(p => p.res).length, s.P.length);
  }
  dirt(c, g, W, H) { const X = i => this.px(i), P = this.sim.P; for (let i = -4; i <= P.length + 3; i++) { const p = P[clamp(i, 0, P.length - 1)], a = X(i) - this.sp / 2, x0 = Math.max(0, rnd(a)), x1 = Math.min(W, rnd(a + this.sp)); if (x1 <= x0) continue; c.save(); c.beginPath(); c.rect(x0, g, x1 - x0, H); c.clip(); const o = ((rnd(X(i)) % 26) + 26) % 26; tile(c, 'fence', 'fen_' + p.g, o - 26, g, W + 52, H - g); c.restore(); } c.fillStyle = 'rgba(52,36,56,.35)'; c.fillRect(0, g, W, 1); }
  post(c, p, i) {
    const x = rnd(this.px(i)) - 6, y = rnd(this.top(p)), s = this.sim; if (x < -20 || x > this.G.AW + 10) return; spr(c, 'fence', 'fen_post', x, y); if (s.chewed(p)) spr(c, 'fence', 'fen_post_top', x - 1, y - 2); else if (s.cracked(p)) { c.fillStyle = INK; for (const [a, b, h] of [[3, 0, 5], [4, 4, 6], [3, 9, 4], [8, 0, 4], [7, 3, 7], [8, 9, 3]]) c.fillRect(x + a, y + b, 1, h); } c.fillStyle = 'rgba(52,36,56,.3)'; c.fillRect(x, this.ground, 12, 1);
    if (i === s.i && s.phase === 'work') { const d = s.band(); if (d != null) { const h = Math.max(1, rnd(d)); c.fillStyle = 'rgba(40,24,50,.55)'; c.fillRect(x + 1, y + 1, 10, h); c.fillStyle = '#281832'; c.fillRect(x - 2, y + h, 16, 1); } }
  }
  string(c, W) { for (let x = 0; x < W; x++) { const y = rnd(this.str(x)); c.fillStyle = '#ffe98a'; c.fillRect(x, y, 1, 1); c.fillStyle = 'rgba(150,110,30,.75)'; c.fillRect(x, y + 1, 1, 1); } }
  // one solid thing: the driver, its handle, and the long bar down to the grip
  driver(c) {
    const s = this.sim, x = rnd(this.px(s.i)), f = this.f, y = rnd(this.top(s.p) - s.high() + (this.squash > 0 && !this.rm ? 1 : 0)), nd = this.nudge > 0 && !this.rm ? rnd(Math.sin(this.nudge * 40) * 1.5) : 0, held = s.held, bx = x + f * ARM + nd, gy = y + 62; spr(c, 'fence', 'fen_driver', x - 13, y - 40);
    const a = Math.min(x + f * 11, bx), b = Math.max(x + f * 11, bx); c.fillStyle = INK; c.fillRect(a - 1, y - 25, b - a + 3, 5); c.fillRect(bx - 2, y - 25, 5, 80); c.fillStyle = '#8f98ab'; c.fillRect(a, y - 24, b - a + 1, 3); c.fillRect(bx - 1, y - 24, 3, 79); c.fillStyle = '#c3cad6'; c.fillRect(bx - 1, y - 24, 1, 79);
    c.fillStyle = INK; c.fillRect(bx - 5, gy - 8, 11, 17); c.fillRect(bx - 4, gy - 9, 9, 19); c.fillStyle = held ? '#ffd84a' : '#f07a3c'; c.fillRect(bx - 4, gy - 8, 9, 17); c.fillStyle = held ? '#fff2b0' : '#ffb27a'; c.fillRect(bx - 4, gy - 8, 2, 17); c.fillStyle = 'rgba(52,36,56,.45)'; for (let k = -5; k < 8; k += 4) c.fillRect(bx - 2, gy + k, 6, 1);
    if (!held && this.sim.phase === 'work' && !s.fall && !(s.wait > 0)) { const o = this.rm ? 0 : rnd(Math.sin(this.t * 4)); c.fillStyle = INK; for (let k = 0; k < 5; k++) c.fillRect(bx - 1 - k, gy - 19 + k - o, 3 + k * 2, 1); c.fillStyle = '#ffd84a'; for (let k = 0; k < 4; k++) c.fillRect(bx - k, gy - 18 + k - o, 1 + k * 2, 1); }
  }
  tops(x) { const P = this.sim.P, u = clamp((x - this.ax) / (this.f * this.sp) + this.cam, 0, P.length - 1), i = Math.min(P.length - 2, Math.floor(u)); return lerp(this.top(P[i]), this.top(P[i + 1]), u - i) + (this.str(x) - this.str(clamp(x, Math.min(this.px(0), this.px(P.length - 1)), Math.max(this.px(0), this.px(P.length - 1))))); }
  rails(c, W) { }
  boards(c, W) { const n = this.nailed; for (let k = 0; k < 13; k++) { const i = this.f > 0 ? k : 12 - k; if (k >= n) continue; const x = i * 10; spr(c, 'fence', this.style, x, rnd(this.tops(x + 5)) - 1); } if (n < 2) return; const e = n * 10; for (const o of [12, 46]) for (let x = 0; x < W; x += 2) { const q = this.f > 0 ? x : W - x; if (q > e) continue; const y = rnd(this.tops(x)) - 1 + o; c.fillStyle = INK; c.fillRect(x, y - 2, 2, 5); c.fillStyle = '#c58f52'; c.fillRect(x, y - 1, 2, 3); c.fillStyle = '#e0b074'; c.fillRect(x, y - 1, 2, 1); } }
  person(c, y) { const W = this.who, S = this.says; const x = this.spot(); person(c, W.id, W.k > 0 ? 'walk' : S && S.t < 1.6 ? 'talk' : 'idle', this.t, x, y); }
  spot() { const W = this.who, x = this.sim.phase === 'work' ? this.G.AW / 2 - this.f * 34 : this.f > 0 ? 18 : this.G.AW - 18; return x - this.f * W.k * 52; }
  speak(c0) {
    const G = this.G, s = this.sim, S = this.says; if (S) { const x = this.spot(), e = s.phase === 'work' ? 0 : 9; bubble(c0, S.s, x, this.ground + 12 + e, 104, { up: 1, tx: x, ty: this.ground - 3 + e, max: G.AW }); }
    for (const p of this.pops) { const k = p.t / p.d; c0.globalAlpha = clamp((1 - k) * 5, 0, 1); c0.font = '8.9px "KP", monospace'; const l = c0.measureText(p.s).width / 2 + 3; text(c0, p.s, clamp(p.x, l, G.AW - l), p.y - (this.rm ? 0 : ease.out(k) * 6), { px: 8.9, align: 'center', color: p.c, edge: INK }); c0.globalAlpha = 1; }
    if (s.phase !== 'work') return; const p = s.p, hint = this.idle > 8 ? (p.last ? "Stop when it's at the string." : 'Pull the grip up and let go.') : ''; if (!hint) return; c0.font = '7px "KP", monospace'; const l = c0.measureText(hint).width + 10, y = G.top + 18; c0.fillStyle = 'rgba(34,40,90,.92)'; c0.fillRect(G.AW / 2 - l / 2, y, l, 11); text(c0, hint, G.AW / 2, y + 8, { align: 'center', color: '#fff' });
  }
}
View.prototype.up = function (x, y, lost) { this.up_(lost); };
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
