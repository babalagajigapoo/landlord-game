// wasps: one file (Kip, thirteen repairs): Sawyer's wasps_sim.js (the rules) then wasps.js (the picture). Made by merge13.py
import { clamp, dice } from './frame.js';
import { done, Job, art, put, BEST, STRIP, INK, Snd, buzz, box } from './repair.js';
import { disc, poly } from './pix.js';
import * as YOU from './you.js';
// Just a Box, the game itself with no pictures: hold to creep up on the nest, let go and be a box when the wasps turn round. Then up and over it, while they aren't looking.
const LV = [{ d: 100, tell: .8, look: [.8, 1.3], away: [1.7, 3], fake: 0, twice: 0, par: 22, slack: .16 }, { d: 145, tell: .47, look: [.8, 1.5], away: [1.1, 2.8], fake: .2, twice: .15, par: 30, slack: .1 }, { d: 150, tell: .455, look: [.7, 1.6], away: [.8, 2.7], fake: .28, twice: .28, par: 36, slack: .1 }];
export const V0 = 11, V1 = 27, ACC = 12, BRK = 78;

export class Sim {
  constructor(o) { const r = this.r = dice(o.seed), L = this.level = clamp(o.level == null ? 1 : o.level, 0, 2); this.first = !!o.first; const q = this.q = Object.assign({}, LV[L], this.first ? { d: 70, tell: 1, look: [.9, 1.2], away: [2, 3], slack: .25, par: 40 } : null); this.t = 0; this.ev = []; this.over = false; this.x = 0; this.v = 0; this.held = false; this.up = 0; this.want = 0; this.ph = 'creep'; this.spots = 0; this.seen = 0; this.eye = 'away'; this.te = r.span(1.6, 2.4); this.back = 0; this.owed = 2; }
  // (Finch) they always look at least twice on the way up, so holding straight through gets you seen. The last one starts while there's still path left for the whole warning.
  // Getting seen means one more look. After six they've given up on you
  due() { const q = this.q; return this.ph === 'creep' && this.eye === 'away' && (this.owed > 1 && this.x > q.d * .2 || this.owed > 0 && q.d - this.x < V1 * (q.tell + q.slack) + 5); }
  say(...e) { this.ev.push(e); }
  hold(on) { if (this.over || this.back > 0) on = false; if (on && !this.held && this.ph === 'creep') { this.v = Math.max(this.v, V0 * .7); this.say('go'); } if (!on && this.held) this.say('stop'); this.held = on; }
  // dragging the box up and over, 0 to 1
  lift(k) { if (this.over || this.ph !== 'lift' || this.back > 0) return; this.want = clamp(k, 0, 1); }
  caught() { this.spots++; if (this.spots < 6) this.owed++; this.seen = 0; this.held = false; this.v = 0; this.back = 1.05; this.from = this.x; this.to = Math.max(0, this.x - this.q.d * (this.ph === 'lift' ? .12 : .2)); this.want = 0; this.say('spot', this.spots); }
  eyes(dt) {
    const q = this.q, r = this.r, due = this.due(); if ((this.te -= dt) > 0 && !due) return; if (this.eye === 'away') { this.sure = due; this.eye = 'turn'; this.te = q.tell; this.say('turn'); } else if (this.eye === 'turn') { if (!this.again && !this.sure && r() < q.fake) { this.eye = 'away'; this.te = r.span(.5, 1.6); this.say('fake'); return; } this.eye = 'look'; this.owed = Math.max(0, this.owed - 1); this.te = r.span(...q.look); this.say('look'); }
    else { const two = !this.again && r() < q.twice; this.again = two; this.eye = 'away'; this.te = two ? r.span(.35, .5) : r.span(...q.away); this.say('away'); }
  }
  step(dt) {
    if (this.over) return; this.t += dt; const q = this.q; if (this.back > 0) { this.back -= dt; const k = clamp(1 - this.back / .9, 0, 1); this.x = this.from + (this.to - this.from) * k; this.up = Math.max(0, this.up - dt * 5); if (this.back <= 0) { if (this.ph === 'lift') { this.ph = 'creep'; } this.eye = 'away'; this.te = 1.3; this.again = false; this.say('away'); } return; }
    this.eyes(dt); if (this.held && this.ph === 'creep') this.v = Math.min(V1, Math.max(V0, this.v + ACC * dt)); else this.v = Math.max(0, this.v - BRK * dt); this.x += this.v * dt; const u0 = this.up; if (this.ph === 'lift') this.up += clamp(this.want - this.up, -dt * 3, dt * 1.9); const mv = this.v > 1.5 || Math.abs(this.up - u0) > dt * .25;
    if (this.eye === 'look' && mv) { this.seen += dt; if (this.seen > q.slack) { this.caught(); return; } } else if (this.eye !== 'look') this.seen = 0;
    if (this.ph === 'creep' && this.x >= q.d) { this.x = q.d; this.v = 0; this.held = false; this.ph = 'lift'; this.up = this.want = 0; this.say('there'); }
    if (this.ph === 'lift' && this.up > .97) { this.over = true; this.say(this.spots > 3 ? 'okay' : 'good'); } else if (this.t > 75) { this.over = true; this.say('bad'); }
  }
  score() { const got = this.up > .97, slow = Math.max(0, this.t - this.q.par); let q = got ? Math.max(30, 100 - this.spots * 9 - slow * 1.6) : this.x / this.q.d * 14; return done(q, this.level, 'The wasps', [['Times they saw you', this.spots ? '' + this.spots : 'None'], ['How long it took', Math.round(this.t) + ' seconds'], ['Where they live now', got ? 'Up a tree' : 'Same spot']], this.spots, { marks: { spots: this.spots > 0, slow: got && slow > 5, clean: got && !this.spots } }); }
}
// Just a Box. Red light, green light, with wasps. (The game without pictures is wasps_sim.js)
// what they say at the end goes with what the card says: fixed, fixed for now, still broken
const ENDS = { fixed: 'good', soon: 'okay', broken: 'bad' };
export const SOUNDS = ['step_concrete_1', 'step_concrete_2', 'step_concrete_3', 'wasp_loop', 'wasp_angry', 'flap', 'unfold', 'birds_loop', 'box_bump_1', 'box_bump_2', 'box_bump_3'];
export const load = async () => { Snd.load(SOUNDS); await YOU.load(); };
export const info = {
  id: 'wasps', title: 'Just a Box', kind: 'day', go: 'Grab the box', done: 'Moved to a tree', undone: 'Still over the door', ghost: true, best: BEST,
  blurb: "Wasps don't mind a box. They mind a box that moves.",
  steps: ['Hold to creep up. Let go when they turn to look, and you duck behind the box.', "At the nest, slide up to lift the box over it. Not while they're looking."],
  pause: 'They still see a box.',
};
// ---------------------------------------------------------------- the person with the box, seen from behind
const ez = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
export class View extends Job {
  constructor(sim, F) {
    super(sim, F, 3); this.pt = {}; this.foot = 0; this.dk = 1; this.layout();
  }
  layout() { const G = this.G; this.top = G.top + 17 + STRIP; this.m = Math.round(G.AW / 2); this.ny = this.top + 40; this.y0 = G.bottom - 52; this.y1 = this.ny + 66; }
  gy() { const s = this.sim; return this.y0 + (this.y1 - this.y0) * s.x / s.q.d; }      // where the box sits when it's down. Your feet are just this side of it
  // how high the box is off the ground: carried (lower and lower the nearer you get, so it stays under the nest), set down, or lifted up over the nest
  lift() { const s = this.sim, all = this.y1 - this.ny - 21, up = s.up > .97 ? 1 : s.up, end = this.endT != null && up === 1 ? ez((this.t - this.endT - .4) / .5) : 0; return Math.max(up * all * (1 - end) + 14 * end, clamp(this.gy() - this.ny - 57, 5, 14) * (1 - this.dk)); }
  by() { return this.gy() - this.lift(); }      // the bottom of the box
  begin() { this.tell('start'); }
  down(x, y) { const s = this.sim; if (s.over || y < this.top) return; this.hold = { x, y, up: s.up }; if (s.ph === 'creep') s.hold(true); this.drain(); }
  move(x, y) { const h = this.hold, s = this.sim; if (!h) return; if (s.ph === 'lift') { if (h.ly == null) { h.ly = y; h.up = s.up; } s.lift(h.up + (h.ly - y) / 34); } }
  up() { this.sim.hold(false); if (this.sim.ph === 'lift') this.sim.lift(this.sim.up); this.hold = null; this.drain(); }
  hear([k, a]) {
    const s = this.sim, m = this.m; if (k === 'stop') Snd.play('box_bump', { vol: .25 });
    else if (k === 'turn') { this.tw = this.t; }
    else if (k === 'look') { this.lk = this.t; buzz(12); if (!s.held && s.v < 2) this.pop(s.up > .2 ? this.r.pick(['Just a box, up high.', 'Nothing up here.']) : this.r.pick(['Just a box.', 'Nothing here.', 'Box.']), m, s.up > .2 ? this.gy() + 26 : this.by() - 34, '#ffe9a0', .8); }
    else if (k === 'spot') { this.hold = null; Snd.play('wasp_angry', { vol: .7 }); Snd.play('flap', { vol: .5 }); buzz([30, 30, 30]); this.pop('Boxes don\'t walk!', m, this.by() - 38, '#ffb0a0', 1.1); if (a < 4) this.tell('spot'); }
    else if (k === 'there') { if (this.hold) this.hold.ly = null; buzz(15); this.opened = this.t; Snd.play('unfold', { vol: .35 }); this.pop('Close enough.', m, this.gy() + 26, '#b8f0a8', 1); this.tell('there'); }
    else if (k === 'good' || k === 'okay' || k === 'bad') { this.hold = null; this.outro = 3.2; this.endT = this.t; if (k !== 'bad') { Snd.play('box_bump', { vol: .8 }); Snd.play('unfold', { vol: .5, delay: .2 }); buzz([20, 40, 50]); this.pop('Got the whole thing!', m, this.ny - 20, '#b8f0a8', 1); } this.tell(ENDS[s.score().fix], { now: true, stay: 3.2 }); }
  }
  step(dt) { const s = this.sim; this.tick(dt); { const go = s.ph === 'creep' && s.held && !s.over || s.back > 0; this.dk = clamp(this.dk + (go ? -dt : dt) / .16, 0, 1); } if (s.ph === 'creep' && s.held && !this.hold) s.hold(false); s.step(dt); this.drain(); if (s.v > 2) { this.foot += dt * s.v * .24; if (Math.floor(this.foot) !== this.lf) { this.lf = Math.floor(this.foot); Snd.play('step_concrete_' + this.r.int(1, 3), { vol: .35 }); } } Snd.loop('birds_loop', s.eye === 'look' && !s.over ? .04 : .2); Snd.loop('wasp_loop', s.over ? 0 : s.eye === 'look' ? .3 : .16); }
  // ---------------------------------------------------------------- pictures
  draw(c) {
    const G = this.G, s = this.sim, tree = this.endT && s.up > .97 && this.t - this.endT > 1.1; this.keep.draw(c, G.AW + '|' + G.AH + tree, G.AW + 1, G.AH + 1, d => tree ? this.yard(d) : this.back(d)); if (tree) this.home(c); else this.scene(c); const hint = s.over ? '' : s.back > 0 ? '' : s.eye === 'look' ? s.ph === 'lift' && s.up > .05 ? 'They\'re looking. Hold still.' : 'They\'re looking. Stay down.' : s.eye === 'turn' ? 'Stop!' : s.ph === 'lift' ? 'Slide up to lift the box over it.' : s.t < 5 || this.idle > 3 ? 'Hold to creep up.' : ''; this.front(c, 'Just a Box', s.over ? 3 : s.ph === 'lift' ? 2 : s.x > s.q.d * .5 ? 1 : 0, hint);
  }
  wasp(c, x, y, st, i) {
    const r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, T = this.t, f = !this.rm && Math.floor(T * 26 + i) % 2, mad = st === 'look'; x = Math.round(x); y = Math.round(y);
    for (const w of [-1, 1]) { r(x + (w < 0 ? -9 : 4), y - 6 + (f ? 1 : 0), 6, 4, '#8a9ac0'); r(x + (w < 0 ? -8 : 4), y - 5 + (f ? 1 : 0), 5, 2, '#e8f2ff'); } disc(c, x, y, 5, 6, INK); disc(c, x, y, 4, 5, '#ffc83a');
    if (st === 'away' || st === 'turn') { r(x - 4, y - 2, 9, 2, INK); r(x - 3, y + 2, 7, 1, INK); r(x, y + 6, 1, 2, INK); r(x - 1, y - 7, 1, 2, INK); r(x + 1, y - 7, 1, 2, INK); if (st === 'turn') { r(x + 3, y - 4, 2, 3, '#fff'); r(x + 4, y - 3, 1, 1, INK); } }
    else { r(x - 4, y - 3, 4, 5, '#ffffff'); r(x + 1, y - 3, 4, 5, '#ffffff'); r(x - 2, y - 1, 2, 2, INK); r(x + 1, y - 1, 2, 2, INK); r(x - 4, y - 4, 3, 1, INK); r(x - 2, y - 3, 2, 1, INK); r(x + 2, y - 4, 3, 1, INK); r(x + 1, y - 3, 2, 1, INK); r(x - 1, y + 3, 3, 1, INK); r(x - 3, y - 8, 1, 2, INK); r(x + 3, y - 8, 1, 2, INK); r(x - 2, y - 6, 1, 1, INK); r(x + 2, y - 6, 1, 1, INK); }
  }
  nest(c, x, y) { const r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }; r(x - 2, y - 24, 5, 8, INK); r(x - 1, y - 24, 3, 8, '#8a7a70'); for (let j = -18; j <= 17; j++) { const w = Math.round(Math.sqrt(1 - (j / 18.5) ** 2) * 16 + (j % 6 === 0 ? 1 : 0)); r(x - w - 1, y + j, w * 2 + 3, 1, INK); } for (let j = -17; j <= 16; j++) { const w = Math.round(Math.sqrt(1 - (j / 18) ** 2) * 15), k = ((j + 60) % 6); r(x - w, y + j, w * 2 + 1, 1, k === 0 ? '#8e8078' : k < 3 ? '#d8ccba' : '#bcae9e'); r(x + w * .5, y + j, w * .5 + 1, 1, k === 0 ? '#7a6c68' : '#a89a8e'); } disc(c, x + 1, y + 11, 4, 3, INK); }
  // you, from behind. x, g: the middle of the box and where it would sit; b: its bottom now; st: 0 down on your heels behind it, 1 standing; walk: your feet are going
  // The box is out in front of you, so it's the farthest away. Then your hands, holding it by its two bottom corners, and your forearms. Your upper arms come out of the shoulders of your shirt, all one piece with it, and your head's nearest
  you(c, x, g, b, st, walk, tuck) {
    const L = YOU.look(this.F), K = YOU.colors(L), r = (a, e, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(e), Math.round(w), Math.round(h)); }, W = { lanky: -1, round: 2, big: 2 }[L.body] || 0, bob = walk && !this.rm ? Math.round(Math.abs(Math.sin(this.foot * Math.PI))) : 0, F = Math.round(g) + 9, S = Math.round(F - 18 - 19 * st) - bob, hip = Math.round(F - 8 - 11 * st) - bob, { skin, top, shoes: shoe } = K, pant = K.bottom, gown = L.top === 'dress' || L.top === 'robe', skirt = gown || /skirt|kilt/.test(L.bottom), low = L.top !== 'overalls' && L.top !== 'waders' && L.top !== 'scrubs' && (/shorts|boxers|skirt|kilt/.test(L.bottom) || gown), cream = '#fff4e0';
    // pass 0 is the outline, pass 1 the color, so pieces that belong together can share one outline
    const tube = (P, w, col, only) => { for (const pass of only == null ? [0, 1] : [only]) for (let i = 0; i + 1 < P.length; i++) { const [x0, y0] = P[i], [x1, y1, kk] = P[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), q = kk || col, z = pass ? w : w + 2; for (let j = 0; j <= n; j++) { const X = Math.round(x0 + (x1 - x0) * j / n - w / 2) - (pass ? 0 : 1), Y = Math.round(y0 + (y1 - y0) * j / n - w / 2) - (pass ? 0 : 1); c.fillStyle = pass ? q[0] : INK; c.fillRect(X + 1, Y, z - 2, z); c.fillRect(X, Y + 1, z, z - 2); } } };
    c.globalAlpha = .3; disc(c, x, F + 3, 15, 4, '#1a1628'); c.globalAlpha = 1;
    // hands, forearms
    const J = [-1, 1].map(d => { const sx = x + d * (10 + W), sy = S + 4, hx = x + d * 22, hy = Math.round(b) - 5, D = Math.hypot(hx - sx, hy - sy) || 1, A = Math.max(9, D / 2 + .6), e = Math.sqrt(A * A - D * D / 4), mx = (sx + hx) / 2, my = (sy + hy) / 2, nx = -(hy - sy) / D, ny = (hx - sx) / D, E = [1, -1].map(z => [mx + nx * e * z, my + ny * e * z]).sort((u, v) => (v[0] - u[0]) * d * .8 + v[1] - u[1])[0]; return { d, sx, sy, hx, hy, E }; });
    for (const { d, E, hx, hy } of J) { const arm = [E, [hx, hy + 1]], aq = K.long > 1 ? K.sleeve : skin, t = d > 0 ? hx - 4 : hx + 2; tube(arm, 5, aq, 0); r(hx - 3, hy - 4, 7, 9, INK); r(hx - 4, hy - 3, 9, 7, INK); r(t - 1, hy - 6, 5, 4, INK); tube(arm, 5, aq, 1); if (L.tattoo === 'sleeves' && K.long < 2) for (const k of [.3, .55]) r(E[0] + (hx - E[0]) * k, E[1] + (hy - E[1]) * k, 2, 1, '#4a5a8a'); r(hx - 3, hy - 3, 7, 7, skin[0]); r(t, hy - 5, 3, 4, skin[0]); r(d > 0 ? hx + 2 : hx - 3, hy - 2, 2, 5, d > 0 ? skin[2] : skin[1]); r(d > 0 ? hx - 1 : hx + 1, hy - 3, 1, 3, skin[2]); }
    // legs
    for (const d of [-1, 1]) { const f = walk ? Math.max(0, Math.sin((this.foot + (d > 0 ? 1 : 0)) * Math.PI)) * 4 : 0, fx = x + d * (6 + (1 - st) * 4), fy = F - Math.round(f), kn = [x + d * (6 + (1 - st) * 8), (hip + fy) / 2 - (1 - st) * 2]; tube([[x + d * 5, hip + 1], [...kn, pant], [fx, fy - 1, low ? skin : pant]], 8, pant); r(fx + 3, hip + 7, 1, fy - hip - 8, low ? skin[2] : pant[2]); r(fx - 6, fy - 2, 12, 7, INK); r(fx - 5, fy - 1, 10, 4, shoe[0]); r(fx - 5, fy - 1, 3, 1, shoe[1]); r(fx + 3, fy - 1, 2, 4, shoe[2]); r(fx - 5, fy + 3, 10, 1, L.shoes === 'none' ? skin[2] : '#f0e4d0'); }
    // the seat of your pants, then your back and your upper arms, with one outline around the lot
    const w0 = 11 + W, w1 = 10 + W + (1 - st) * 2, body = (o, y0, y1, a, z, k) => { for (let y = y0; y < y1; y++) { const u = (y - y0) / Math.max(1, y1 - y0), w = Math.round(a + (z - a) * u - (y === y0 ? 2 : y === y0 + 1 ? 1 : 0)); if (o) r(x - w - 1, y, w * 2 + 2, 1, INK); else { r(x - w, y, w * 2, 1, k[0]); r(x + w - 3, y, 3, 1, k[2]); r(x - w, y, 1, 1, k[1]); } } }, sb = hip + (skirt ? 9 : 6), sk = gown ? top : pant, z = skirt ? w1 + 4 : w1; body(1, hip - 3, sb + 1, w1, z); body(0, hip - 2, sb, w1, z, sk); if (!skirt) r(x, hip + 2, 1, sb - hip - 2, sk[2]);
    const tb = hip + (L.top === 'labcoat' ? 7 : 1), slv = K.sleeve, up = J.map(({ sx, sy, E }) => K.long === 1 ? [[sx, sy], [sx + (E[0] - sx) * .5, sy + (E[1] - sy) * .5]] : [[sx, sy], E]), arms = p => J.forEach(({ sx, sy, E }, i) => { if (K.long === 1) tube([[sx, sy], E], 5, skin, p); tube(up[i], 7, slv, p); }); arms(0); body(1, S - 1, tb + 1, w0, w1); arms(1);
    body(0, S, tb, w0, w1, top); this.back2(r, L, K, x, S, tb, hip, w0, w1, cream); if (K.long) for (const { d, sx, sy, E } of J) { const y1 = Math.min(tb - 3, S + 10); if (E[1] > sy) r(d > 0 ? x + w0 - 1 : x - w0, S + 6, 1, Math.max(2, y1 - S - 6), slv[2]); }      // a crease where the sleeve starts
    // the back of your head
    const H = S + 2 + (tuck || 0), pic = YOU.head(L); if (pic) c.drawImage(pic, Math.round(x) - 24, H - pic.neck); else { r(x - 5, H - 5, 10, 5, skin[0]); disc(c, x, H - 11, 11.5, 10, INK); disc(c, x, H - 11, 10.5, 9, K.hair[0]); }
  }
  // what's on the back of the shirt, the way the maker draws it
  back2(r, L, K, x, S, tb, hip, w0, w1, cream) {
    const T = L.top, k = K.top, w = w0 * 2 - 2, h = tb - S; if (T === 'stripes') for (let y = S + 5; y < tb - 1; y += 5) r(x - w0 + 1, y, w, 2, k[1]); if (T === 'jersey') { r(x - w0 + 1, S + 5, w, 3, cream); if (h > 13) { r(x - 5, S + 10, 4, 5, cream); r(x + 1, S + 10, 4, 5, cream); } } if (T === 'hoodie') { r(x - 7, S, 14, 6, k[2]); r(x - 6, S, 12, 5, k[0]); r(x - 5, S + 5, 10, 1, k[2]); } if (/cardigan|jacket/.test(T)) r(x - w1 + 1, tb - 3, w1 * 2 - 2, 2, k[2]); if (T === 'suit') { r(x, tb - 6, 1, 6, k[2]); r(x - 6, S, 12, 2, k[2]); } if (T === 'aloha') for (const [a, b, q] of [[-8, 4, 0], [2, 3, 1], [-3, 9, 1], [6, 8, 0], [-7, 13, 1], [3, 14, 0]]) if (b < h - 3) { r(x + a, S + b, 3, 1, q ? '#ffd84a' : '#fff'); r(x + a + 1, S + b - 1, 1, 3, q ? '#ffd84a' : '#fff'); }
    if (T === 'tank' || T === 'overalls' || T === 'waders') { const q = T === 'overalls' ? ['#f0e8d8', '#fff', '#c8bca8'] : T === 'waders' ? ['#c83c3c', '#e86a5a', '#8a2a34'] : K.skin, y = T === 'tank' ? Math.min(6, h - 5) : Math.min(8, h - 5); r(x - w0 + 2, S, w0 * 2 - 4, 1, q[0]); r(x - w0 + 1, S + 1, w - 0, y - 1, q[0]); r(x + w0 - 4, S + 1, 3, y - 1, q[2]); if (T === 'waders') for (let a = -w0 + 3; a < w0 - 2; a += 4) r(x + a, S + 1, 1, y - 1, q[2]); if (L.tattoo === 'back' && T === 'tank' && y > 4) { r(x - 2, S + 2, 5, 1, '#4a5a8a'); r(x, S + 1, 1, 3, '#4a5a8a'); } for (const d of [-1, 1]) r(x + d * 6 - 2, S, 4, y + 1, k[0]); }
    if (T === 'apron') { for (const d of [-1, 1]) r(x + d * 5 - 1, S, 3, 4, cream); r(x - w1 + 1, hip - 5, w1 * 2 - 2, 2, cream); r(x - 5, hip - 7, 4, 5, cream); r(x + 1, hip - 7, 4, 5, cream); r(x - 3, hip - 2, 2, 3, cream); r(x + 1, hip - 2, 2, 3, cream); } if (T === 'vest') r(x - w0 + 1, S + Math.min(8, h - 5), w, 3, '#dfe8ee'); if (T === 'robe') r(x - w1, hip - 3, w1 * 2, 2, k[2]); if (T === 'turtleneck') { r(x - 6, S, 12, 2, k[1]); for (let a = -6; a < 8; a += 4) r(x + a, S + 4, 1, h - 6, k[2]); } if (T === 'holiday') for (let y = S + 4, i = 0; y < tb - 2; y += 4, i++) for (let a = -8 + i % 2 * 3; a < 8; a += 6) r(x + a, y, 2, 2, '#fff'); if (T === 'labcoat') { r(x - 5, hip - 4, 10, 2, '#c4cad8'); r(x, hip + 1, 1, tb - hip - 1, '#c4cad8'); } if (T === 'scrubs') r(x - 4, S, 8, 2, k[2]);
  }
  // the top of the box, open: the back flap behind the nest, the two side flaps leaning out. k: how far they're open
  flaps(c, x, y, k, back) {
    const l = Math.round(x - 22), t = Math.round(y - 38), w = Math.round(9 * k), h = Math.round(3 + 5 * k); if (k <= 0) return;
    if (back) { poly(c, [[l, t + 1], [l + 4, t - h - 1], [l + 40, t - h - 1], [l + 44, t + 1]], INK); poly(c, [[l + 2, t + 1], [l + 5, t - h], [l + 39, t - h], [l + 42, t + 1]], '#a8713e'); c.fillStyle = '#2a1c28'; c.fillRect(l + 1, t - 2, 42, 3); return; }
    for (const d of [-1, 1]) { const e = d < 0 ? l : l + 44; poly(c, [[e, t - 1], [e, t + 5], [e + d * (w + 1), t - h + 5], [e + d * (w + 1), t - h - 2]], INK); poly(c, [[e, t], [e, t + 4], [e + d * w, t - h + 4], [e + d * w, t - h - 1]], '#e4b880'); }
  }
  // the box. x: its middle, y: its bottom, g: the ground under it. up: it's off the ground
  crate(c, x, y, g) {
    const r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, W = 44, H = 38, far = clamp((g - y) / 40, 0, 1); c.globalAlpha = .3 - far * .12; disc(c, x, g + 3, 24 - far * 5, 5, '#1a1628'); c.globalAlpha = 1; x = Math.round(x - W / 2); y = Math.round(y - H);
    box(c, x, y, W, H, '#cf9a62'); r(x + 1, y + 1, W - 2, 7, '#e4b880'); r(x + 1, y + 8, W - 2, 1, INK); r(x + W / 2 - 4, y + 1, 8, H - 2, '#eed8a8'); r(x + W / 2 - 4, y + 1, 1, H - 2, '#c8a878'); r(x + W / 2 + 3, y + 1, 1, H - 2, '#c8a878'); r(x + W - 6, y + 9, 5, H - 10, '#b07c4a');
  }
  scene(c) {
    const s = this.sim, T = this.t, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, m = this.m, n = this.ny, got = s.up > .97, mv = s.v > 1.5 || s.back > 0, B = this.by(), st = Math.max(clamp(s.up * 2.2, 0, 1), (1 - this.dk) * clamp(.6 + (B - n - 61) / 40, .6, .86)), fl = s.ph !== 'lift' ? 0 : got ? 1 - clamp((T - (this.endT || T)) / .25, 0, 1) : s.back > 0 ? clamp(s.back - .6, 0, 1) : clamp((T - (this.opened || T)) / .3, 0, 1); this.flaps(c, m, B, fl, true); if (!got) this.nest(c, m, n); const ey = s.back > 0 ? 'look' : s.eye, off = [[-11, -6], [10, -3], [-1, 6]].slice(0, s.level ? 3 : 2);
    if (!got) off.forEach(([x, y], i) => { if (s.back > 0) { const a = T * 9 + i * 2.1, k = Math.min(1, (1.05 - s.back) * 4, s.back * 3), bx = m + Math.cos(a) * 24, by = this.by() - 26 + Math.sin(a * 1.3) * 14; this.wasp(c, m + x + (bx - m - x) * k, n + y + (by - n - y) * k, 'look', i); } else { const j = ey === 'turn' && !this.rm ? Math.round(Math.sin(T * 50 + i)) : 0; this.wasp(c, m + x + j, n + y, ey, i); } });
    if (ey === 'turn' && !s.over) { const y = n - 34; r(m + 19, y + 8, 9, 13, INK); r(m + 20, y + 9, 7, 11, '#ffe04a'); r(m + 22, y + 11, 3, 1, INK); r(m + 24, y + 12, 1, 2, INK); r(m + 23, y + 14, 1, 1, INK); r(m + 23, y + 16, 1, 1, INK); } if (ey === 'look' && !s.over) { const y = n - 34; r(m + 19, y + 8, 9, 13, INK); r(m + 20, y + 9, 7, 11, '#ff6a50'); r(m + 23, y + 11, 2, 4, '#fff'); r(m + 23, y + 17, 2, 2, '#fff'); c.globalAlpha = .13; poly(c, [[m - 8, n + 18], [m + 8, n + 18], [m + 46, this.y0 + 6], [m - 46, this.y0 + 6]], '#ff4030'); c.globalAlpha = 1; }
    this.crate(c, m, B, this.gy()); this.flaps(c, m, B, fl, false); this.you(c, m, this.gy(), B, st, mv, ey === 'look' && !s.over && s.back <= 0 ? 3 : 0); if (s.ph === 'lift' && !this.hold && s.eye === 'away' && !s.over) { const y = this.by() - 44 - (this.rm ? 0 : Math.floor(T * 5) % 4); poly(c, [[m, y - 7], [m - 8, y + 2], [m + 8, y + 2]], INK); poly(c, [[m, y - 5], [m - 5, y + 1], [m + 5, y + 1]], '#ffe04a'); }
  }
  back(c) {
    const G = this.G, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), m = this.m, L = this.sim.level, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, wall = this.ny + 36, P = L === 2 ? ['#b8a890', '#a49480', '#8a7a68'] : L ? ['#a8c0b8', '#94b0a8', '#7a9890'] : ['#f0d8a0', '#e0c48a', '#c8a870'];
    r(0, 0, Wd, Hh, P[0]); for (let y = t + 12; y < wall; y += 7) { r(0, y, Wd, 1, P[2]); r(0, y + 1, Wd, 1, P[1]); } r(0, t, Wd, 14, INK); r(0, t, Wd, 12, '#8a5a40'); r(0, t + 8, Wd, 4, '#6e4430'); r(0, t + 1, Wd, 1, '#a87458'); for (let x = 5; x < Wd; x += 16) r(x, t + 8, 2, 4, '#54301f');
    // the front door, right under it
    r(m - 31, t + 20, 62, wall - t - 20, INK); r(m - 30, t + 21, 60, wall - t - 21, '#fff4e0'); r(m - 26, t + 25, 52, wall - t - 25, INK); r(m - 25, t + 26, 50, wall - t - 26, '#5a86a8'); r(m - 25, t + 26, 50, 3, '#46708f'); r(m + 17, wall - 16, 4, 4, INK); r(m + 18, wall - 15, 2, 2, '#ffd84a'); for (const x of [8, G.AW - 24]) { r(x - 1, t + 26, 18, 26, INK); r(x, t + 27, 16, 24, '#fff4e0'); r(x + 2, t + 29, 12, 20, '#8ac4dc'); r(x + 2, t + 38, 12, 2, '#fff4e0'); }
    r(0, wall, Wd, 10, INK); r(0, wall + 1, Wd, 8, '#c08a60'); for (let x = 0; x < Wd; x += 12) r(x, wall + 1, 1, 8, '#9a6844'); r(0, wall + 9, Wd, Hh, '#6aa850'); for (let i = 0; i < 130; i++) { const x = (i * 47) % Wd, y = wall + 12 + (i * 61) % (Hh - wall - 12); r(x, y, 1, 2, i % 3 ? '#589244' : '#82c062'); } const w = y => 17 + (y - wall) * .16; for (let y = wall + 9; y < Hh; y++) { const q = w(y); r(m - q - 1, y, q * 2 + 2, 1, INK); r(m - q, y, q * 2, 1, '#d8ccb4'); } for (let y = wall + 20, j = 0; y < Hh; y += 13 + j, j++) r(m - w(y), y, w(y) * 2, 1, '#a89a84'); for (let i = 0; i < 6 + L * 8; i++) { const x = (i * 71 + 9) % (Wd - 8), y = wall + 16 + (i * 43) % (Hh - wall - 20); if (Math.abs(x - m) > w(y) + 4) { r(x, y, 3, 3, i % 2 ? '#ffe070' : '#f4a0c0'); r(x + 1, y + 1, 1, 1, '#fff'); r(x + 1, y + 3, 1, 3, '#3f7a35'); } }
  }
  yard(c) { const G = this.G, Wd = Math.ceil(G.AW) + 1, Hh = Math.ceil(G.AH) + 1, t = Math.round(this.top), m = this.m, r = (a, b, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, gy = this.lawn(); r(0, 0, Wd, Hh, '#9ad4ec'); for (const [x, y] of [[20, t + 30], [104, t + 62]]) { disc(c, x, y, 13, 5, '#e8f6ff'); disc(c, x + 7, y - 4, 7, 5, '#e8f6ff'); } r(0, gy, Wd, Hh, '#6aa850'); for (let i = 0; i < 70; i++) r((i * 47) % Wd, gy + 4 + (i * 29) % (Hh - gy), 1, 2, i % 2 ? '#589244' : '#82c062'); r(m + 26, t, 20, gy - t + 6, INK); r(m + 28, t, 16, gy - t + 5, '#8a5a3c'); r(m + 38, t, 6, gy - t + 5, '#6e4430'); r(m - 34, t + 46, 66, 8, INK); r(m - 34, t + 47, 66, 6, '#8a5a3c'); for (let i = 0; i < 22; i++) { const x = m - 48 + (i * 37) % 112, y = t + 4 + (i * 13) % 34; disc(c, x, y, 13, 10, i % 3 ? '#4a8a44' : '#3c7838'); } for (let i = 0; i < 26; i++) disc(c, m - 50 + (i * 29) % 116, t + 2 + (i * 17) % 34, 4, 3, '#6aae56'); }
  lawn() { return Math.min(this.G.bottom - 60, this.top + 138); }
  // at the tree: you walk up under the branch with the box shut, lift it, and the nest stays up there when the box comes down
  home(c) {
    const T = this.t - this.endT - 1.1, x = this.m - 12, y = this.top + 76, g = y + 66, k = clamp(T / .75, 0, 1), G = g + 46 * (1 - k), up = ez((T - .75) / .4) - ez((T - 1.3) / .4), dn = ez((T - 1.5) / .3), B = G - 14 - 31 * up + 11 * dn, on = T > 1.2, fl = clamp((T - .72) / .15, 0, 1) - clamp((T - 1.75) / .15, 0, 1); if (k < 1) this.foot += (T - (this.lT || 0)) * 5; this.lT = T;
    this.flaps(c, x, B, fl, true); if (fl > 0 || on) this.nest(c, x, on ? y : B - 21); if (T > 1.4) for (let i = 0; i < 3; i++) { const a = this.rm ? i * 2.1 + .5 : T * 3 + i * 2.1, q = ez((T - 1.4) / .4); this.wasp(c, x + Math.cos(a) * 30 * q, y + 2 + Math.sin(a * 1.5) * 14 * q, 'away', i); } this.crate(c, x, B, G); this.flaps(c, x, B, fl, false); this.you(c, x, G, B, 1 - .5 * dn, k < 1, 0);
  }
  show() { const s = this.sim; if (s.over || this.hold || s.back > 0 || s.eye !== 'away') return null; if (s.ph === 'creep') return { step: 'creep', hold: 1.1, path: [[this.m, this.by() - 16]] }; const y = this.by() - 18; return { step: 'lift', path: [[this.m, y], [this.m, y - 42]] }; }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
