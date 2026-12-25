// Stuck Windows, the game itself with no pictures: why each window won't open, how it moves when you push it, what each fix does, the glass, the score.
// Everything is in art pixels, measured from the top left of the window's opening. The bottom sash covers y 44 to 92 when it's shut.
import { clamp, dice, sheet } from './frame.js';
export const load = () => sheet('windows', 'assets/fix/windows');
export const OW = 72, OH = 92, ST = 44, SH = 48, TOP = 42;
// one hides the next, from the top down: nothing else shows while it's painted shut
export const ORDER = ['paint', 'nail', 'lock', 'swell', 'track'];
// glass: how far ahead of the window your thumb can be before the glass really minds. It's old and thin, so that isn't far. knife: how fast it can go along the seam. claw: how hard you can yank. oil: what one pass of the spray leaves. show: how big it moves
export const HAND = [{ glass: 14, knife: 125, claw: .42, oil: .34, show: 1 }, { glass: 17, knife: 190, claw: .7, oil: .5, show: 1.2 }, { glass: 20, knife: 280, claw: 1.1, oil: .8, show: 1.4 }];
export const WARN = .35, HOT = .65;      // when the glass starts to shiver, and when it means it
const EASY = .62, HEAT = .72;      // under this much of a push it settles. How fast it builds at a full one
export const NAILS = [[3, ST + 8], [OW - 4, ST + 8]], LATCH = [OW / 2, ST + 1];
export const SEAM = []; for (let y = ST; y < OH - 1; y++) SEAM.push([0, y]); for (let x = 0; x < OW; x++) SEAM.push([x, OH - 2]); for (let y = OH - 2; y >= ST; y--) SEAM.push([OW - 1, y]);
const THINGS = ['spoon', 'toy', 'letter'];

export class Sim {
  constructor(o) {
    const r = this.r = dice(o.seed), first = this.first = !!o.first, lv = this.level = first ? 0 : Math.min(2, o.level == null ? 2 : o.level); this.kit = o.kit; this.hand = first ? Object.assign({}, HAND[o.kit], { glass: 24, knife: 230, claw: .9, oil: .6 }) : HAND[o.kit]; this.t = 0; this.ev = []; this.over = false;
    this.wrongs = 0; this.slips = 0; this.cracks = 0; this.broken = 0; this.stuck = 0; this.i = 0; this.phase = 'work'; this.pt = 0;
    const plan = this.plan(r, first, lv); this.W = plan.map(L => this.make(L, r)); this.w = this.W[0];
  }
  // which things are the matter with which window. No cause comes up twice until every one has had a turn
  plan(r, first, lv) { if (first) return [[r.pick(['lock', 'nail'])], [r.pick(['swell', 'track', 'paint'])]]; const n = lv === 0 ? [1, 1, 1] : lv === 1 ? [1, 2] : r.pick([[1, 2, 1], [2, 2], [1, 1, 2]]); let bag = []; return n.map(k => { const L = []; while (L.length < k) { if (!bag.length) bag = r.mix(ORDER); const i = bag.findIndex(c => !L.includes(c)); if (i < 0) { bag = r.mix(ORDER); continue; } L.push(bag.splice(i, 1)[0]); } return L; }); }
  make(L, r) {
    const has = {}; for (const k of L) has[k] = true; const side = r() < .5 ? 0 : 1, ts = r() < .5 ? 0 : 1;
    return { all: L.slice(), has, side, ts, H: r.int(17, 25), thing: r.pick(THINGS), seen: false, tug: 0, nails: [0, 1].map(i => ({ real: !!has.nail && i === side, e: 0, out: false })), locked: !!has.lock, ang: 0, cut: new Uint8Array(SEAM.length), ncut: 0, oil: [new Float32Array(ST), new Float32Array(ST)], tried: {}, marks: [], u: 0, tl: 0, tr: 0, vl: 0, vr: 0, bow: 0, jolt: 0, P: 0, pushes: 0, heat: 0, grace: 0, load: 0, stage: -1, pane: 0, gone: [false, false], open: false, free: false, vu: 0, at: null };
  }
  say(...e) { this.ev.push(e); }
  why() { const h = this.w.has; for (const k of ORDER) if (h[k]) return k; return null; }
  oiled(s) { const a = this.w.oil[s]; let n = 0; for (const v of a) n += Math.min(1, v); return n / a.length; }
  slick(s) { return this.oiled(s) >= .72; }
  wrong(k, x, y) { const w = this.w; w.kind = true; if (w.tried[k]) return; w.tried[k] = 1; w.bad = (w.bad || 0) + 1; this.wrongs++; this.say('wrong', k, x, y); }      // never graded: the count is only so the hand knows when somebody's lost. And the one push after a wrong guess can shake the glass but not crack it, so guessing doesn't cost anything that way either
  // a slip with a tool. It leaves its mark either way, but it only counts on the job the tool was for
  slip(real, x, y, k) { if (real) this.slips++; this.say('slip', x, y, k); }
  fixed(k, x, y) { const w = this.w; if (!w.has[k]) return; delete w.has[k]; w.kind = false; w.nfix = (w.nfix || 0) + 1; w.slow = 0; this.say('fixed', k, x, y); }
  // a tool went back in the tray and nothing came of it: that was a guess, too
  putback(n) { const w = this.w; if ((w.nfix || 0) === n) w.kind = true; }
  // ---------------------------------------------------------------- pushing. pull: how far the thumb has gone up since it took hold, x: where on the sash
  push(pull, x) { const w = this.w; if (this.phase !== 'work') return; if (!w.on) { w.on = true; w.pushes++; w.at = null; w.hit = false; this.say('grab'); } w.P = Math.max(0, pull); if (x != null) w.pane = x < OW / 2 ? 0 : 1; }
  letgo() { const w = this.w; if (!w.on) return; w.on = false; w.kind = false; w.P = 0; w.hit = false; if (!w.free) this.say('drop', this.why()); }
  // the shape of the sash right now: how far up it is at x
  off(x) { const w = this.w, k = x / (OW - 1), b = 2 * k - 1; return w.u + w.tl + (w.tr - w.tl) * k + w.bow * b * b; }
  move(dt) {
    const w = this.w, P = w.P, S = this.hand.show, y = this.why(); let u = 0, up = 400, dn = 170, tl = 0, tr = 0, bow = 0, jolt = 0, K = 420, D = 34;
    if (w.free) { w.vu += (TOP - w.u) * 420 * dt; w.vu *= Math.exp(-13 * dt); w.u += w.vu * dt; if (w.u > TOP) { if (w.vu > 60 && !w.bang) { w.bang = 1; this.say('bang'); } w.u = TOP; w.vu *= -.28; } w.tl *= Math.exp(-12 * dt); w.tr *= Math.exp(-12 * dt); w.bow *= Math.exp(-20 * dt); return; }
    if (y === 'paint') { jolt = P > 7 ? 1 : 0; if (P > 7 && !w.hit) { w.hit = true; this.say('dead'); } if (P < 4) w.hit = false; if (P > 7) this.say('flake', P); }      // like pushing the house
    else if (y === 'nail') { const f = 9 * S * (1 - Math.exp(-P / 12)); if (w.side) tl = f; else tr = f; K = 300; D = 7; if (P > 3) this.say('spring', f); if (f > 5 && !w.held) { w.held = true; this.say('held', w.side); } }      // one corner is held, the other one bounces
    else if (y === 'lock') { const lim = 4 * S; bow = Math.min(lim, P * .8); if (bow >= lim && !w.hit) { w.hit = true; this.say('clack'); } if (P < lim * .8) w.hit = false; }      // loose, then a hard stop
    else if (y === 'swell') { const a = this.slick(0), b = this.slick(1), f = 14 * S * (1 - Math.exp(-P / 16)); if (a || b) { const g = Math.min(11, P * .6); u = Math.min(3, P * .3); if (a) tl = g; else tr = g; K = 90; D = 22; } else { u = f; up = 30 * S * clamp((f - w.u) / 7, .12, 1); dn = 15; } if (P > 4 && u - w.u > .4) this.say('grind', (u - w.u) / 14); }      // thick: it follows late, and sinks back
    else if (y === 'track') { u = Math.min(w.H, P); up = 900; const x = clamp(P - w.H, 0, 30), f = 4 * S * (1 - Math.exp(-x / 9)); if (w.ts) tl = f; else tr = f; K = 300; D = 16; if (P >= w.H && w.u >= w.H - 1 && !w.hit) { w.hit = true; const s = w.seen; w.seen = true; this.say('thunk', w.ts, !s); } if (P < w.H - 5) w.hit = false; if (P > 1 && P < w.H) this.say('slide'); }      // easy, easy, thunk
    else if (w.on) { u = Math.min(3, P * .3); if (P > 11) { w.free = true; w.open = true; w.vu = 90; this.say('gives'); w.on = false; this.phase = 'open'; this.pt = 0; return; } }
    w.jolt = jolt; w.u += clamp(u - w.u, -dn * dt, up * dt); w.vl += (tl - w.tl) * K * dt; w.vl *= Math.exp(-D * dt); w.tl += w.vl * dt; w.vr += (tr - w.tr) * K * dt; w.vr *= Math.exp(-D * dt); w.tr += w.vr * dt; w.bow += (bow - w.bow) * Math.min(1, dt * 45); if (w.tl < 0 && tl === 0) { w.tl *= -.3; w.vl *= -.3; } if (w.tr < 0 && tr === 0) { w.tr *= -.3; w.vr *= -.3; }
    this.glass(dt, P - Math.max(w.u + Math.max(w.tl, w.tr), w.bow));
  }
  // The harder you push something that won't move, the faster the glass strains. It shivers long before it goes, and it settles as soon as you let up. A hairline comes first, it grows twice, and then that side goes
  glass(dt, over) {
    const w = this.w; const L = w.load = Math.max(0, over / this.hand.glass), h0 = w.heat; w.grace = Math.max(0, w.grace - dt);
    if (L > EASY) { if (!(w.grace > 0)) w.heat += Math.min(1.9, HEAT * L * L) * (this.first ? .65 : 1) * dt; } else w.heat = Math.max(0, w.heat - 1.1 * (1 - L / EASY * .7) * dt);
    if (w.kind) w.heat = Math.min(w.heat, .8); if (h0 < WARN && w.heat >= WARN) this.say('warn', 0); else if (h0 < HOT && w.heat >= HOT) this.say('warn', 1); if (w.heat < 1) return;
    if (w.stage < 0) w.cp = w.gone[0] ? 1 : w.gone[1] ? 0 : 1 - w.pane; w.stage++; w.heat = .5; w.grace = .3;      // it goes on the side away from your thumb, where you can see it
    if (w.stage <= 2) { this.cracks++; this.say('crack', w.stage, w.cp); return; }
    w.gone[w.cp] = true; w.stage = -1; w.heat = 0; this.broken++; w.on = false; w.P = 0; this.say('break', w.cp); if (w.gone[0] && w.gone[1]) { this.stuck++; this.phase = 'open'; this.pt = 0; this.say('given'); }
  }
  // ---------------------------------------------------------------- the fixes, each by hand
  // the putty knife: x, y its tip, sp how fast it's going
  knife(x, y, sp) {
    const w = this.w; if (this.phase !== 'work') return 0; let n = 0, near = 99; for (let i = 0; i < SEAM.length; i++) { const d = Math.hypot(SEAM[i][0] - x, SEAM[i][1] - y); if (d < near) near = d; if (d < 3.6 && !w.cut[i]) { w.cut[i] = 1; n++; } } if (near > 7) return 0; w.ncut += n;
    if (sp > this.hand.knife && near < 5 && this.t - (w.slipT || -9) > .9) { w.slipT = this.t; const a = this.r.span(-1, 1); w.marks.push(['scratch', clamp(x, 8, OW - 8), clamp(y, ST + 6, OH - 8), a]); this.slip(w.all.includes('paint'), x, y); }
    if (!w.all.includes('paint') && w.ncut > 22) this.wrong('paint', x, y); if (w.has.paint && w.ncut > SEAM.length * .86) { w.cut.fill(1); this.fixed('paint', x, y); } return n;
  }
  // the claw: once it has a nail by the head, d is how far you've pulled away
  claw(i, d, dt) {
    const n = this.w.nails[i]; if (this.phase !== 'work' || n.out) return 'out'; const want = clamp(d / 27, 0, 1.15), ten = want - n.e; n.ten = ten; if (ten > this.hand.claw) { this.w.marks.push(['dent', NAILS[i][0] + (i ? -6 : 6), NAILS[i][1] - 3]); n.ten = 0; this.slip(n.real, ...NAILS[i], 'claw'); return 'slip'; }
    if (ten > .06) { const e0 = n.e; n.e = Math.min(1, n.e + dt * (n.real ? .85 : 2.2) * clamp(ten * 4, .3, 1)); if (Math.floor(n.e * 5) !== Math.floor(e0 * 5)) this.say('creak', n.e); } if (n.e >= 1) { n.out = true; n.ten = 0; if (n.real) this.fixed('nail', ...NAILS[i]); else this.wrong('nail', ...NAILS[i]); this.say('nailout', i, n.real); return 'out'; } return 'on';
  }
  // the spray can: along one of the two tracks above the sash. g: when it's held still it only wets the bit it's pointing at, a little at a time
  rub(s, y0, y1, g = this.hand.oil * clamp(Math.abs(y1 - y0) / 5, 0, 1)) { const w = this.w, a = w.oil[s]; if (this.phase !== 'work') return 0; const was = this.slick(s), lo = clamp(Math.floor(Math.min(y0, y1)) - 2, 0, ST), hi = clamp(Math.ceil(Math.max(y0, y1)) + 2, 0, ST); for (let y = lo; y < hi; y++) a[y] = Math.min(1.2, a[y] + g); if (!w.all.includes('swell') && this.oiled(s) > .4) this.wrong('swell', s ? OW - 3 : 3, 20); if (!was && this.slick(s)) { this.say('slick', s); if (w.has.swell && this.slick(0) && this.slick(1)) this.fixed('swell', s ? OW - 3 : 3, 20); } return hi - lo; }
  // the latch: da is how far around the thumb has gone
  turn(da) { const w = this.w; if (this.phase !== 'work') return false; const a0 = w.ang; w.ang += da; if (Math.floor(w.ang / .5) !== Math.floor(a0 / .5)) this.say('notch'); if (Math.abs(w.ang) < 2.75) return false; return this.latched(); }
  latched() { const w = this.w; w.ang = 0; w.locked = !w.locked; if (w.locked) { w.has.lock = true; this.wrong('lock', ...LATCH); } else this.fixed('lock', ...LATCH); this.say('latched', w.locked); return true; }
  // let go: most of the way round goes the rest of the way, less than that goes back. It never stops in between
  letLatch() { const w = this.w; if (!w.ang || this.phase !== 'work') return; if (Math.abs(w.ang) > 2) this.latched(); else w.ang = 0; }
  // the thing in the track, once you've seen where it is
  thingAt() { const w = this.w; return [w.ts ? OW - 5 : 5, ST - w.H - 3]; }
  pullThing(d) { const w = this.w; if (!w.has.track || !w.seen) return false; w.tug = clamp(d / 17, 0, 1); if (w.tug < 1) return false; const p = this.thingAt(); this.fixed('track', ...p); this.say('thing', w.thing, ...p); return true; }
  step(dt) {
    this.t += dt; this.w.slow = (this.w.slow || 0) + dt; this.move(dt); if (this.phase === 'work') return; this.pt += dt;
    if (this.phase === 'open' && this.pt > (this.i + 1 < this.W.length ? 1.5 : .9)) { if (this.i + 1 < this.W.length) { this.phase = 'next'; this.pt = 0; this.say('next'); } else if (!this.over) { this.over = true; this.say('over'); } }
    else if (this.phase === 'next' && this.pt > .28 && !this.sw) { this.sw = 1; this.w = this.W[++this.i]; this.say('new'); } else if (this.phase === 'next' && this.pt > .56) { this.sw = 0; this.phase = 'work'; }
  }
  lost() { const w = this.w; return this.first || w.bad >= 2 || w.slow > 30; }      // they could use a hand: the very first round, two wrong guesses here, or half a minute of getting nowhere
  score() {
    const n = this.W.length, open = this.W.filter(w => w.open).length, bad = this.slips + this.cracks + this.broken + this.stuck;
    return { mistakes: bad, q: clamp(Math.round(100 - Math.min(5, this.slips) * 4 - this.cracks * 12 - this.broken * 14 - this.stuck * 10), 0, 100), marks: { glass: this.broken, crack: this.cracks, stuck: this.stuck, slips: this.slips, any: bad },
      rows: [['Windows open', open === n ? ['', 'Yes', 'Both', 'All three'][n] : open + ' of ' + n], ['The glass', this.broken ? 'Some of it is cardboard' : this.cracks ? (this.cracks > 1 ? this.cracks + ' cracks' : 'A crack') : 'All there'], ['Slips', this.slips ? String(this.slips) : 'None']] };
  }
}
