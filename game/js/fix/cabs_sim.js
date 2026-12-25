// Cabinets with no pictures: hang them on the rail, lift the low leg till nothing rolls, then pull the crooked doors square.
import { clamp, dice, sheet, Snd } from './frame.js';
export const SFX = ['clang', 'setdown', 'setdown2', 'doorcreak', 'bump', 'bump2', 'bump3', 'cup_down_1', 'cup_down_2', 'cup_down_3', 'cupboard_shut_1', 'cupboard_shut_2', 'drawer_1', 'drawer_2', 'drawer_3', 'ting_pipe_1', 'ting_pipe_2', 'ting_pipe_3', 'ting_wood_1', 'ting_wood_2', 'ting_wood_3', 'wood_spoon_1', 'wood_spoon_2'];
export async function load() { Snd.load(SFX); await Promise.all([sheet('cabs', 'assets/fix/cabs'), sheet('cabs2', 'assets/fix/cabs2')]); }
export const W = 118, CW = 90, PIPE = 5, IN = 8, TOP = 16, SETS = [[24, 24, 30], [24, 30, 30], [30, 30, 30]];
// what the tools change. near: how close to a dotted outline a cabinet clicks over to it. pull: how close to level a leg jumps the rest of the way. ok: how much slope still counts as level
// square: how close to straight a door shuts. slip: how often a borrowed tool lets go a little. None of them hides anything
export const TOOLS = [{ near: 1, pull: 0, ok: 1, square: 1, slip: .4 }, { near: 2, pull: 1, ok: 0, square: 2, slip: 0 }, { near: 4, pull: 2, ok: 0, square: 4, slip: 0 }];
export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed); this.kit = o.kit; this.tool = TOOLS[o.kit]; this.who = o.who; this.t = 0; this.ev = []; this.over = false; this.phase = 'hang'; this.pt = 0;
    const ws = r.mix(r.pick(SETS)), free = W - ws.reduce((a, b) => a + b, 0), g = free / 4, k = r.int(1, 2); let x = 0; this.want = ws.map(w => { x += g; const a = Math.round(x); x += w; return [a, w]; }); this.pipe = Math.round(this.want[k][0] - g / 2 - PIPE / 2);
    // sag: how far the loose corner of the door hangs down. side: the hinge that still holds, 0 left or 1 right
    this.cabs = r.mix(ws.map((w, i) => ({ w, i, on: false, x: 0, sag: r.int(10, 14), side: r.int(0, 1), slip: r() < this.tool.slip ? 1 : 0, shut: false }))); this.held = null; this.trick = r.int(0, 2);
    // the first job has two legs and one slope, the next one three. Four is for somebody who's done a few
    const lv = o.level || 0, n = this.n = lv < 1 ? 2 : lv < 2 ? 3 : r() < .6 ? 4 : 3, [lo, hi] = [[9, 13], [6, 10], [4, 8]][n - 2]; this.seg = (CW - IN * 2) / (n - 1); this.L = Array.from({ length: n }, (_, i) => IN + i * this.seg);
    do { this.h = Array.from({ length: n }, () => r.int(0, 13)); } while (this.h.some((v, i) => i && (Math.abs(v - this.h[i - 1]) < lo || Math.abs(v - this.h[i - 1]) > hi)));
    this.tick = Array(n - 1).fill(false); this.near = Array(n - 1).fill(0); this.grip = -1; this.slips = this.tool.slip ? 1 : 0; this.stove = o.left ? 0 : 1;
    this.kinds = o.kit ? ['marble', 'marble2', 'olive'] : ['grape', 'olive']; this.no = 0; this.lost = 0; this.m = { s: 'wait', x: 0, v: 0, y: 0, vy: 0, a: 0, edge: 0, kind: this.kinds[0], w: .7 }; this.whim = r() * 9; this.pull = -1;
  }
  say(...e) { this.ev.push(e); }
  // ---------------------------------------------------------------- the rail
  rail() { return this.cabs.filter(c => c.on).sort((a, b) => a.x - b.x); }
  room(c, x) { const B = this.cabs.filter(q => q.on && q !== c).map(q => [q.x, q.w]).concat([[this.pipe, PIPE]]).sort((a, b) => a[0] - b[0]); let at = 0, best = null, d = 1e9; for (const [bx, bw] of B.concat([[W, 0]])) { if (bx - at >= c.w) { const q = clamp(x, at, bx - c.w); if (Math.abs(q - x) < d) { d = Math.abs(q - x); best = q; } } at = Math.max(at, bx + bw); } return best; }
  slots() { return this.want.map(([x, w]) => ({ x, w, by: this.cabs.find(c => c.on && c !== this.held && c.w === w && Math.abs(c.x - x) < 2) || null })); }      // the dotted outlines, and who's in them
  home(c) { const F = this.slots().filter(q => !q.by && q.w === c.w); return F.length ? F.reduce((a, b) => c.on && Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a).x : null; }
  take(c) { if (this.phase !== 'hang') return; this.held = c; this.go = 0; this.say('take', c); }
  slide(x) { const c = this.held; if (c && c.on) { const q = this.room(c, Math.round(x)); if (q != null && Math.abs(q - x) < 14) { if (Math.round(q) !== c.x) { c.x = Math.round(q); this.say('slide', c); } } } }
  lift() { const c = this.held; if (c && c.on) { c.on = false; this.say('lift', c); } }
  hook(x) { const c = this.held; if (!c || c.on) return false; const q = this.room(c, Math.round(x)); if (q == null || Math.abs(q - x) > 16) { this.say('nofit', c); return false; } c.on = true; c.x = Math.round(q); this.say('hook', c); return true; }
  drop() { const c = this.held; this.held = null; if (!c) return; if (c.on) { for (const [x, w] of this.want) if (w === c.w && Math.abs(x - c.x) <= this.tool.near && this.room(c, x) === x) { c.x = x; break; } this.say('set', c); if (this.cabs.every(q => q.on) && this.spread() <= 2) { this.go = .9; this.say('even'); } } else this.say('floor', c); }
  gaps() { const L = this.rail(), G = []; let a = 0; for (const c of L) { G.push([a, c.x]); a = c.x + c.w; } G.push([a, W]); return G; }
  spread() { const g = this.gaps().map(q => q[1] - q[0]); return Math.max(...g) - Math.min(...g); }
  // ---------------------------------------------------------------- the legs, and what rolls on top. h is how far up each leg has the counter
  at(x) { return clamp(Math.floor((x - IN) / this.seg), 0, this.n - 2); }
  high(x) { const i = this.at(x), k = (x - this.L[i]) / this.seg; return this.h[i] + (this.h[i + 1] - this.h[i]) * k; }      // straight on past the end legs
  slope(x) { const i = this.at(x); return (this.h[i + 1] - this.h[i]) / this.seg; }
  group(i) { let a = i, b = i; while (a > 0 && this.tick[a - 1]) a--; while (b < this.n - 1 && this.tick[b]) b++; return [a, b]; }      // legs that are level with each other stay that way and move together
  hold(i) { if (this.phase !== 'level' || this.tick.every(Boolean)) return false; this.grip = i; this.say('grip', i); return true; }
  legTo(i, v) {      // put leg i at height v
    if (this.phase !== 'level' || this.grip !== i) return; const [a, b] = this.group(i), H = this.h; let d = Math.round(v - H[i]); for (let k = a; k <= b; k++) d = clamp(d, -H[k], TOP - H[k]); let best = this.tool.pull + 1, to = null; for (const [k, o] of [[a, a - 1], [b, b + 1]]) if (o >= 0 && o < this.n) { const m = H[o] - H[k], q = Math.abs(m - d); if (q < best) { best = q; to = m; } } if (to != null) d = to;
    if (!d) return; for (let k = a; k <= b; k++) H[k] = clamp(H[k] + d, 0, TOP); for (const k of [a - 1, b]) if (k >= 0 && k < this.n - 1) this.near[k] = 0; this.say('turn', i, d); if (to != null) this.say('match', i);
  }
  letLeg() { const i = this.grip; if (i < 0) return; this.grip = -1; if (this.phase === 'level' && this.slips && !this.flat() && this.r() < .5) { const [a, b] = this.group(i); if (this.h.slice(a, b + 1).every(v => v > 0)) { this.slips = 0; for (let k = a; k <= b; k++) this.h[k]--; this.say('slip', i); } } }      // a borrowed one settles a little, once
  flat() { return this.tick.some((k, s) => !k && Math.abs(this.h[s + 1] - this.h[s]) <= this.tool.ok); }
  low() {      // the leg to lift: the one it's rolling to
    if (this.phase !== 'level' || this.tick.every(Boolean)) return -1; const m = this.m; let s = ['on', 'fall', 'away'].includes(m.s) ? this.at(m.x) : m.to != null ? this.at(m.to) : this.tick.indexOf(false); if (this.tick[s]) s = this.tick.indexOf(false); const d = this.h[s + 1] - this.h[s]; return !d ? -1 : d > 0 ? s : s + 1;
  }
  need(i) { const [a, b] = this.group(i), G = []; if (a > 0) G.push(this.h[a - 1] - this.h[a]); if (b < this.n - 1) G.push(this.h[b + 1] - this.h[b]); const U = G.filter(v => v > 0); return U.length ? Math.min(...U) : G.length ? Math.max(...G) : 0; }      // how far up till it's level with a neighbor
  hopTo(x) { const m = this.m; Object.assign(m, { s: 'hop', x0: m.x, to: x, k: 0, v: 0, edge: 0 }); this.say('hop'); }
  roll(dt) {
    const m = this.m, soft = m.kind === 'grape' || m.kind === 'olive', open = this.tick.indexOf(false);
    if (m.s === 'wait') { if ((m.w -= dt) <= 0) { m.x = this.stove ? CW + 14 : -14; this.hopTo(this.L[Math.max(0, open)] + this.seg / 2); } }
    else if (m.s === 'hop') { m.k = Math.min(1, m.k + dt / .5); m.x = m.x0 + (m.to - m.x0) * m.k; m.a += (m.to - m.x0) * dt / 1.7; if (m.k >= 1) { m.s = 'on'; m.to = null; m.rest = 0; this.say('tap'); } }
    else if (m.s === 'on') {
      const i = this.at(m.x), g = this.slope(m.x); this.whim += dt; let to = g ? -Math.sign(g) * clamp(Math.abs(g) * 130, 2.5, 13) : 0; if (soft) to *= 1 + .5 * Math.sin(m.a * 2); m.v += (to - m.v) * Math.min(1, dt * (g ? 5 : 3.4)); if (!g && Math.abs(m.v) < .6) m.v = 0;
      let x = m.x + m.v * dt; const j = this.at(x); if (g && j !== i) { const L = this.L[Math.max(i, j)], q = this.slope(x); if (q && Math.sign(q) !== Math.sign(g) && g * m.v < 0) { x = L; m.v = 0; } } m.x = x; m.a += m.v * dt / 3.4;      // a low leg in the middle catches it
      const d = Math.sign(m.v); if (d && Math.abs(m.v) > 2) { if (m.dir && m.dir !== d) this.say('turned'); m.dir = d; }
      if (this.tick[i] && open >= 0) { if ((m.rest = (m.rest || 0) + dt) > .7) this.hopTo(this.L[open] + this.seg / 2); } else m.rest = 0;
      const end = m.x < 3 && m.v <= 0 ? 0 : m.x > CW - 3 && m.v >= 0 ? 1 : -1; if (end >= 0) { m.x = end ? CW - 3 : 3; if (g) { if (!m.edge) this.say('edge', end); if (this.grip < 0) m.edge += dt; else m.edge = Math.max(m.edge, .01); if (m.edge > 2.6) { m.s = 'fall'; m.fy = 0; m.vy = 0; m.side = end; m.v = end ? 26 : -26; m.hops = 0; m.edge = 0; this.say('off', end); } } } else m.edge = 0;      // it thinks about it for a bit before it goes over
    } else if (m.s === 'fall') { m.vy += 300 * dt; m.fy += m.vy * dt; m.x += m.v * dt * .6; m.a += dt * 6; if (m.fy > 44) { m.fy = 44; if (m.hops++ < 2) { m.vy *= -.4; this.say('floorhit'); } else { m.s = 'away'; m.vy = 0; } } }
    else if (m.s === 'away') { const to = this.stove ? CW + 16 : -16; m.v += Math.sign(to - m.x) * 60 * dt; m.v = clamp(m.v, -50, 50); m.x += m.v * dt; m.a += m.v * dt / 3.4; if (Math.abs(m.x - to) < 4) { m.s = 'gone'; m.w = .8; this.say('gone', m.kind); if (this.no < this.kinds.length) this.lost++; } }
    else if (m.s === 'gone') { if ((m.w -= dt) < 0) { this.no++; const back = this.no >= this.kinds.length; m.kind = back ? this.kinds[0] : this.kinds[this.no]; Object.assign(m, { s: 'wait', w: .5, v: 0, y: 0, dir: 0, edge: 0 }); this.say('next', m.kind, back); } }
    // level, and nobody's moving it any more: it stays
    this.near.forEach((v, s) => { if (this.tick[s] || Math.abs(this.h[s + 1] - this.h[s]) > this.tool.ok) { this.near[s] = 0; return; } if ((this.near[s] = v + dt) > (this.grip < 0 ? .12 : .35)) { const d = this.h[s] - this.h[s + 1], [a, b] = this.group(s + 1); for (let k = a; k <= b; k++) this.h[k] += d; this.tick[s] = true; this.say('stays', s); if (this.tick.every(Boolean)) { this.grip = -1; this.say('level'); this.go = 1.5; } } });
  }
  // ---------------------------------------------------------------- the doors. Each one hangs by one corner till somebody lifts the other one
  door(c) { if (this.phase !== 'doors' || c.shut || c.fall > 0) return false; this.pull = this.cabs.indexOf(c); this.say('grab', c); return true; }
  sagTo(v) {
    const c = this.cabs[this.pull]; if (!c) return 0; v = Math.min(v, 15); if (c.slip && c.sag > 4 && v <= c.sag - 1 && v < 6) { c.slip = 0; c.sag = Math.min(14, c.sag + 3); this.say('slip', c); return 1; }
    if (v <= this.tool.square) { c.sag = 0; c.shut = true; this.pull = -1; this.say('shut', c); if (this.trick >= 0 && c === this.cabs[this.trick]) { this.trick = -1; c.again = 1.4; } return 0; } if (Math.round(v) !== Math.round(c.sag)) this.say('swing', c); c.sag = v; return 0;
  }
  letDoor() { this.pull = -1; }
  next() { if (this.phase === 'hang') { if (this.cabs.some(c => !c.on)) return; this.held = null; this.phase = 'level'; } else if (this.phase === 'level') { this.grip = -1; if (this.m.s !== 'gone') this.m.s = 'done'; this.phase = 'doors'; } else if (this.phase === 'doors') { this.over = true; this.say('over'); return; } this.pt = 0; this.go = 0; this.say('phase', this.phase); }
  step(dt) {
    if (this.over) return; this.t += dt; this.pt += dt; if (this.phase === 'level') this.roll(dt);
    if (this.phase === 'doors') { for (const c of this.cabs) { if (c.again > 0 && (c.again -= dt) <= 0) { c.shut = false; c.fall = .5; c.slip = 0; this.say('again', c); } if (c.fall > 0) { c.fall = Math.max(0, c.fall - dt); c.sag = 11 * (1 - c.fall / .5); } } if (!this.go && this.cabs.every(c => c.shut && !(c.again > 0))) this.go = .7; }
    if (this.go > 0 && (this.go -= dt) <= 0) { this.go = 0; this.next(); }
  }
  score() {
    const D = this.h.slice(1).map((v, i) => Math.abs(v - this.h[i])), un = D.filter(Boolean).length, sum = D.reduce((a, b) => a + b, 0), sp = this.cabs.every(c => c.on) ? this.spread() : 30, open = this.cabs.filter(c => !c.shut).length, q = 100 - Math.min(48, sum * 3 + Math.max(0, sum - 3) * 2) - Math.min(24, Math.max(0, sp - 2) * 2.5) - Math.min(39, open * 13) - Math.min(9, this.lost * 3);
    return { mistakes: un + (sp > 2 ? 1 : 0) + open + this.lost, q: clamp(Math.round(q), 0, 100), marks: { slope: sum, spread: sp, open, lost: this.lost, soft: this.m.kind === 'grape' || this.m.kind === 'olive' }, rows: [['Counter', !un ? 'Level' : sum < 4 ? 'Nearly level' : sum < 9 ? 'A bit of a hill' : 'More of a slide'], ['Gaps', sp <= 2 ? 'Even' : sp <= 5 ? 'Nearly even' : sp <= 10 ? 'Sort of even' : 'All different'], ['Doors', !open ? 'They stay shut' : open === 1 ? 'One has its own ideas' : 'They come and go'], ['Under the stove', this.lost ? String(this.lost) : 'Nothing']] };
  }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
