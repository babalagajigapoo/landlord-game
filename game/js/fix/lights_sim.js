// Holiday Lights, the game itself with no pictures. You pull one long line of lights over the house, hook to hook, in any order. It's really two or three strings joined end to end, and one dead bulb puts its whole string out.
// Hold the tester to a bulb: if everything from the start of that string to there is good, it lights that far. Close in on the dead one, then put a new bulb in. Nothing you test or swap is ever counted. It only takes time, and it's getting dark.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('lights', 'assets/fix/lights');
export const GAP = 9, REACH = 8, NEAR = 9.5;       // between two bulbs, how close a hook catches the line, how close the pole has to be to a bulb
export const TEST = .5, SWAP = .55, SHOW = .38;        // seconds: holding still before you know, putting one in, and the light running up the string
// where things are on the picture of the house, 130 across and 110 down: along the eave, round the window, over the door. Half the time the whole house is the other way round
export const HOOKS = { a: [10, 20], b: [37, 20], c: [64, 20], d: [92, 20], e: [120, 20], f: [13, 39], g: [43, 39], h: [43, 66], i: [13, 66], j: [78, 45], k: [101, 45] };
export const PLUG = [113, 67], GROUND = 110, WIDE = 130, HOUSES = 5;
// hooks: which ones are up. strings: how many. dead: how many of them have a dead bulb. dusk: seconds till every house on the street is lit
const JOBS = [{ hooks: 'abcdejk', strings: 2, dead: 2, dusk: 36 }, { hooks: 'abcdefgjk', strings: 3, dead: 2, dusk: 37 }, { hooks: 'abcdefghijk', strings: 3, dead: 3, dusk: 45 }], FIRST = { hooks: 'fgjk', strings: 1, dead: 1, dusk: 45 };
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// the shortest way round all the hooks from the plug, so there's always enough string, and a little over
function best(P, from) { const n = P.length, M = 1 << n, D = Array.from({ length: M }, () => new Float32Array(n).fill(1e9)); for (let i = 0; i < n; i++) D[1 << i][i] = far(from, P[i]); let b = 1e9; for (let m = 1; m < M; m++) for (let i = 0; i < n; i++) { const d = D[m][i]; if (d > 1e8) continue; if (m === M - 1) { b = Math.min(b, d); continue; } for (let j = 0; j < n; j++) if (!(m & (1 << j))) { const q = m | (1 << j); D[q][j] = Math.min(D[q][j], d + far(P[i], P[j])); } } return b; }

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level), J = this.job = first ? FIRST : JOBS[lv], m = this.flip = r() < .5, X = x => m ? WIDE - x : x; this.t = 0; this.ev = []; this.over = false; this.phase = 'hang';
    this.H = [...J.hooks].map((k, i) => ({ i, k, x: X(HOOKS[k][0]), y: HOOKS[k][1], on: 0 })); this.plug = [X(PLUG[0]), PLUG[1]]; this.dusk = J.dusk; this.path = [this.plug.slice()]; this.tip = this.plug.slice(); this.used = 0; this.far = 0; this.lit = 0; this.wrong = 0; this.tries = 0;
    const L = best(this.H.map(h => [h.x, h.y]), this.plug); this.N = Math.ceil(L * 1.13 / GAP); this.len = this.N * GAP;
    // the strings aren't all as long as each other, and the dead one is never right at an end. The very first one is well along, so the first thing anybody sees the tester do is light
    const n = J.strings, w = Array.from({ length: n }, () => r.span(.8, 1.2)), W = w.reduce((a, b) => a + b); let at = 0; this.S = w.map((v, i) => { const c = i === n - 1 ? this.N - at : Math.round(this.N * v / W), s = { i, a: at, n: c, dead: -1, lo: -1, hi: -1, lit: true }; at += c; return s; }); this.bad = r.mix([...Array(n).keys()]).slice(0, J.dead).sort((a, b) => a - b); for (const i of this.bad) { const s = this.S[i]; s.dead = r.int(first ? Math.ceil(s.n * .6) : 2, s.n - 2); }
    this.tool = 'test'; this.at = -1; this.hold = 0; this.busy = null;
  }
  say(k, ...a) { this.ev.push([k, ...a]); }
  left() { let l = this.len; for (let i = 1; i < this.path.length; i++) l -= far(this.path[i - 1], this.path[i]); return l; }
  rest() { return this.H.filter(h => !h.on); }
  // the end of the line goes where the pole goes, as far as there's line for. Past a hook, it catches
  pull(x, y) {
    if (this.phase !== 'hang') return; const hold = () => { const e = this.path[this.path.length - 1], l = this.left(), d = far(e, [x, y]); if ((this.taut = d > l)) { x = e[0] + (x - e[0]) / d * l; y = e[1] + (y - e[1]) / d * l; } }; hold();
    // look along the whole way it just went, so a quick thumb can't skip one
    const p = this.tip, x0 = p[0], y0 = p[1], X = x, Y = y, n = Math.max(1, Math.ceil(far(p, [x, y]) / 3)); for (let i = 1; i <= n; i++) { const a = x0 + (X - x0) * i / n, b = y0 + (Y - y0) * i / n; for (const h of this.H) if (!h.on && Math.hypot(h.x - a, h.y - b) < REACH && far(this.path[this.path.length - 1], [h.x, h.y]) <= this.left()) this.clip(h); }
    hold(); this.tip = [x, y]; const R = this.rest(), q = this.path[this.path.length - 1]; if (!R.length || !R.some(h => far(q, [h.x, h.y]) <= this.left())) this.hung();
  }
  clip(h) { h.on = ++this.used; this.path.push([h.x, h.y]); this.say('clip', h.i, this.used); if (!this.told && this.rest().length > 1 && this.left() < 78) { this.told = 1; this.say('short'); } }
  hung() { this.phase = 'plug'; this.pt = 0; this.say('hung', this.rest().length); }
  // -------------------------------------------------- finding it
  str(i) { return this.S.find(s => i >= s.a && i < s.a + s.n); }
  cornered(s) { return !s.lit && s.hi >= 0 && s.hi - s.lo === 1; }
  touch(i) { if (i === this.at || this.busy) return; this.at = i; this.hold = 0; }
  pick(t) { if (this.phase !== 'find' || this.busy || this.tool === t) return false; this.tool = t; this.at = -1; this.hold = 0; this.say('tool', t); return true; }
  dark() { return clamp(this.t / this.dusk, 0, 1); }
  step(dt) {
    if (this.over) return; if (this.phase === 'done') { this.over = true; return; } if (this.used || this.phase !== 'hang') this.t += dt;
    const h = Math.min(HOUSES, Math.floor(this.dark() * HOUSES + .001)); while (this.far < h) { this.far++; this.say('house', this.far); }
    if (this.phase === 'plug') { this.pt += dt; if (!this.pin && this.pt > .5) { this.pin = 1; this.say('plug'); } if (!this.pop && this.pt > 2) { this.pop = 1; for (const i of this.bad) this.S[i].lit = false; this.say('pop'); } if (this.pt > 2.6) { this.phase = 'find'; this.say('find'); } return; }
    if (this.phase === 'hang') { if (this.t > this.dusk * 1.7) this.finish(); return; } const B = this.busy;
    if (B) { B.t += dt; if (B.k === 'run' && B.t > SHOW) { this.busy = null; this.hold = TEST; } if (B.k === 'swap' && B.t > (B.right ? SWAP : SWAP * 1.9)) { this.busy = null; this.hold = TEST; const s = B.s; if (B.right) { s.lit = true; this.lit++; this.tool = 'test'; this.at = -1; this.say('fixed', s.i); if (this.S.every(q => q.lit)) this.finish(); } else { this.wrong++; this.say('fine', B.i); } } return; }
    if (this.t > this.dusk * 1.7) { this.finish(); return; }
    if (this.at < 0 || this.hold >= TEST) return; const s = this.str(this.at), k = this.at - s.a; if (s.lit || (this.hold += dt) < TEST) return;
    if (this.tool === 'test') { this.tries++; const ok = k < s.dead; if (ok) s.lo = Math.max(s.lo, k); else s.hi = s.hi < 0 ? k : Math.min(s.hi, k); this.busy = { k: 'run', t: 0, i: this.at, s, n: k, ok }; this.say(ok ? 'yes' : 'no', this.at); } else { this.busy = { k: 'swap', t: 0, i: this.at, s, right: k === s.dead }; this.say('swap', this.at); }
  }
  finish() { this.phase = 'done'; this.say('done'); }
  score() {
    const miss = this.rest().length, need = this.bad.length, H = this.H.length, k = clamp((1 - this.t / this.dusk) / .5, 0, 1), all = this.lit === need, q = Math.round(20 * Math.max(0, 1 - miss * .34) + 38 * this.lit / need + (all ? 42 * k : 0)), late = this.t > this.dusk;
    return { mistakes: miss + (need - this.lit) + (late ? 1 : 0), q, marks: { miss, need, lit: this.lit, k, late, wrong: this.wrong, tries: this.tries, t: this.t }, rows: [['Hooks used', `${H - miss} of ${H}`], ['Dead bulbs found', `${this.lit} of ${need}`], ['Lit by dark', !all ? 'Not all of it' : late ? 'A bit late' : k > .8 ? 'With time to spare' : 'Yes']] };
  }
}
// where every bulb hangs: evenly along the line, and whatever line is left over is a little slack in every stretch. loose: how much slack, or leave it out to use all of it up
export function drape(P, n, loose) {
  let len = 0; const L = []; for (let i = 1; i < P.length; i++) { const d = far(P[i - 1], P[i]); L.push(d); len += d; } const extra = clamp(loose == null ? n * GAP / (len || 1) - 1 : loose, .008, .7), pts = [P[0].slice()];
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = L[i - 1], sag = Math.min(13, Math.sqrt(3 * d * d * extra / 8) * (.15 + .85 * Math.abs(a[0] - b[0]) / (d || 1))), m = Math.max(3, Math.ceil(d / 3)); for (let k = 1; k <= m; k++) { const u = k / m; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 4 * sag * u * (1 - u)]); } }
  let tot = 0; const T = [0]; for (let i = 1; i < pts.length; i++) T.push(tot += far(pts[i - 1], pts[i])); const out = [], g = loose == null ? tot / n : GAP; let j = 1; for (let i = 0; i < n; i++) { const w = (i + .6) * g; if (w > tot) break; while (j < pts.length - 1 && T[j] < w) j++; const u = (w - T[j - 1]) / ((T[j] - T[j - 1]) || 1); out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * u, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * u]); }
  // where the line crosses itself, two bulbs could end up on the same spot. They swing apart a little, so you can always tell which one you're on
  if (loose == null) for (let q = 0; q < 8; q++) for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i], b = out[j]; let d = far(a, b); if (d >= 6.5) continue; const x = d > .5 ? (a[0] - b[0]) / d : 1, y = d > .5 ? (a[1] - b[1]) / d : 0, m = (6.5 - d) / 2; a[0] += x * m; a[1] += y * m; b[0] -= x * m; b[1] -= y * m; }
  return { pts, bulbs: out, gap: g };
}
