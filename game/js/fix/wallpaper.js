// Fix It Up: Wallpaper. Peel the old layers, scrape what's stuck, line up the new strips, chase the bubbles out. (The game without pictures is wallpaper_sim.js)
import { clamp, lerp, ease, dice, INK, Snd, buzz, Bits, text, wrap, box, bubble, hud, spr, tile, person, aside } from './frame.js';
import { Lo, disc, rim, poly, line } from './pix.js';
import { Sim, W, CW, N, grid, rep, offBy } from './wallpaper_sim.js';
export { Sim, load, PAPER_NAMES, COLORS, frameOf, nameOf } from './wallpaper_sim.js';

export const info = {
  id: 'wallpaper', title: 'Wallpaper', kind: 'middle', go: 'Find a loose corner', done: 'The wall is up',
  blurb: "There's a corner coming loose, so somebody has to.",
  steps: ['Pull the old paper off. Slow and low.', "Scrape off what's stuck, then line up the new strips.", 'Push the bubbles out to the edge.'],
  ghost: true,
  withKit: ['with a borrowed scraper', 'with your own kit', 'with the good kit'],
  next: ['The class and your own kit would get you a B.', 'The good kit and some practice would get you an A.', 'The advanced class would get you an S.'],
  pause: "The paste stays wet and the paper stays put until you're back.",
};

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''), mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
// one whole wall of a paper. age 0 is new; older ones yellow, bleach where the sun was, and keep the mark of a picture
function paperCanvas(id, col, age, w, h, seed) {
  const g = grid(id, col), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), tl = document.createElement('canvas'); tl.width = g[0].length; tl.height = g.length; const tx = tl.getContext('2d'), n = {}, k = age ? Math.min(.07 + age * .05, .28) : 0;
  g.forEach((r, j) => r.forEach((v, i) => { n[v] = (n[v] || 0) + 1; tx.fillStyle = k ? mix(v, '#b89a5a', k) : v; tx.fillRect(i, j, 1, 1); })); for (let yy = 0; yy < h; yy += tl.height) for (let xx = 0; xx < w; xx += tl.width) x.drawImage(tl, xx, yy);
  if (age) { const r = dice(seed + 7); if (r() < .75) spr(x, 'wall', 'age_ghost', r.int(6, w - 30), r.int(18, h - 60)); const sx = r.int(4, w - 50), sy = r.int(20, h - 96); for (let i = 0; i < Math.min(2, age); i++) spr(x, 'wall', 'age_sun', sx, sy, { w: 44, h: 72 });      // where the sun came in
    if (age > 2) spr(x, 'wall', 'age_stain', r.int(0, w - 24), 0); }
  return { c, base: Object.keys(n).sort((a, b) => n[b] - n[a])[0], P: tl.height };
}
const BACK = ['#a8946c', '#bca880', '#cdbb93', '#dccba6', '#e8dab8', '#f3e8cc', '#fbf4e0'];
const HINTS = { peel: ['Take the loose corner and pull, slow and low.', "There's more under it. There usually is."], scrape: ['Scrape off the bits that stayed behind.'], hang: ['Pull the new paper down, like a blind.', 'Slide it until the pattern lines up.', 'Good? Then pull down the next one.', 'Lined up? Then get the smoother.'], smooth: ['Chase the bubbles out to the edge. Not too fast.'] };

export class View {
  constructor(sim, F) {
    this.sim = sim; this.F = F; this.G = F.G; this.rm = F.rm; this.bits = new Bits(F.rm, true); this.lo = new Lo(); this.lo2 = new Lo(); this.lo3 = new Lo(); this.t = 0; this.pops = []; this.falls = []; this.pile = []; this.hint = 0; this.idle = 0; this.tail = 0; this.tailV = 0; this.pin = 0; this.shake = 0; this.outro = 1.5; this.tool = [106, 250]; this.pokeT = 0; this.r = dice(sim.r() * 1e9); this.vx = this.vy = 0; this.speed = 0;
    const w = F.o.words || {}; this.under = w.under || null; this.leanLine = w.lean || null; this.pencil = this.r.int(0, 2); this.H = sim.H; this.layout(); this.art();
  }
  layout() { const G = this.G, y0 = Math.round(G.top + 25); this.y0 = y0 + Math.max(0, Math.round((G.bottom - 52 - y0 - this.H) / 2)); this.x0 = Math.round((G.AW - W) / 2); this.floor = this.y0 + this.H + 14; }
  art() { const s = this.sim; s.layers.forEach((L, i) => { L.art = paperCanvas(L.id, L.col, L.same ? .4 : 1 + i * .8, W, this.H, i * 97 + 3); }); this.fresh = paperCanvas(s.paper, s.col, 0, W, this.H + rep(s.paper) * 2, 1); }
  pop(t, x, y, c = '#ffe9a0', d = 1) { this.pops.push({ t: 0, d, s: t, x, y, c }); }
  down(x, y) {
    this.idle = 0; this.fx = x; this.fy = y; const s = this.sim; if (this.leave && y > this.G.bottom - 21 && (this.F.left ? x < 50 : x > this.G.AW - 50)) { Snd.play('tap_wall'); s.finish(); this.drain(); return; }
    if (s.canSmooth() && y > this.floor - 2) { s.startSmooth(); this.drain(); } const [a, b] = this.point(x, y); s.speed = 0; this.lp = [a, b]; s.grab(a, b); this.drain();
  }
  move(x, y) { const s = this.sim, [a, b] = this.point(x, y); this.fx = x; this.fy = y; s.speed = this.speed; if (this.lp) this.acc = (this.acc || 0) + Math.hypot(a - this.lp[0], b - this.lp[1]); this.lp = [a, b]; s.drag(a, b); this.drain(); }
  up() { this.sim.drop(); this.lp = null; this.speed = 0; this.acc = 0; this.drain(); }
  point(x, y) { return [x - this.x0, y - this.y0 - ({ scrape: 13, smooth: 14 }[this.sim.phase] || 0)]; }      // tools ride a little above the thumb, so you can see what you're doing
  drain() { const E = this.sim.ev; this.sim.ev = []; for (const e of E) this.hear(e); }
  hear([k, a, b, c]) {
    const X = this.x0, Y = this.y0, B = this.bits, s = this.sim, r = this.r;
    if (k === 'grab') { Snd.play('tap_wall', { vol: .5 }); buzz(6); this.pin = 0; this.first = 1; }
    else if (k === 'poke') { this.pokeT = .6; Snd.play('tap_wall', { vol: .4 }); }
    else if (k === 'tear') { Snd.play('paper_rip'); buzz([18, 24, 30]); this.shake = .22; const y = Y + s.y(a, b); this.pop('RIP!', this.fx, this.fy - 12, '#ff9a8a', .9); B.burst(16, 0, y, () => ({ x: X + a.x + r() * a.w, vx: r.span(-40, 40), vy: r.span(-50, 10), w: r.span(1, 3), h: r.span(1, 2), vr: r.span(-9, 9), r: 1, c: r.pick(['#f3e8cc', '#e8dab8', s.layers[a.l].art.base]), life: 1, g: 110, drag: 1 })); this.sheet(a, b * .8, true); }
    else if (k === 'off') {
      this.sheet(a, this.H - Math.min(...a.start), false); Snd.play('paper_rip', { vol: .9 }); buzz(a.torn ? 12 : [12, 30, 16]); if (!a.torn) { this.pop(a.w > 60 ? 'THE WHOLE THING!' : 'ONE PIECE!', 65, clamp(this.fy - 16, Y + 26, Y + this.H - 30)); }
      B.burst(10, 0, Y + s.y(a, this.H), () => ({ x: X + a.x + r() * a.w, vx: r.span(-14, 14), vy: r.span(-22, 4), c: '#efe3c4', life: 1.1, g: 12, drag: 2 })); if (a.l < s.layers.length - 1 && !s.layers[a.l].strips.some(q => !q.done)) this.hint = 1;
    }
    else if (k === 'chip') B.add({ x: X + a + 1, y: Y + b + 1, w: 2, h: 1.4, c: r.pick(['#f3e8cc', '#dccba6', '#cdbb93']), vx: r.span(-26, 26), vy: r.span(-46, -8), vr: r.span(-12, 12), r: 1, life: .9, g: 170 });
    else if (k === 'scrape') this.scr = 1;
    else if (k === 'clean') { this.pop('CLEAN', X + a, Y + b, '#fff', .6); buzz(8); }
    else if (k === 'phase') { this.tool = [this.F.left ? 24 : 106, this.floor + 6]; this.idle = 0; }
    else if (k === 'grabroll') { Snd.play('tap_wall', { vol: .5 }); buzz(5); }
    else if (k === 'unroll') this.unr = Math.min(1, (this.unr || 0) + a * .05);
    else if (k === 'down') { Snd.play('paper_rip', { vol: .7 }); buzz(10); }
    else if (k === 'match') { if (s.hand.glint) { this.glint = { t: 0, x: a.col * CW }; buzz(14); } }
    else if (k === 'press') { Snd.play('tap_wall'); a.sq = 1; }
    else if (k === 'stick') { Snd.play('brush', { vol: .8 }); B.burst(8, 0, Y + this.H, () => ({ x: X + a.col * CW + r() * CW, vx: r.span(-12, 12), vy: r.span(-16, 0), c: '#fff', life: .7, g: 20, drag: 2 })); }
    else if (k === 'rub') this.rub = Math.min(1, (this.rub || 0) + a * .12);
    else if (k === 'split') { this.pop('TOO FAST', X + a, Y + b - 6, '#ff9a8a', .7); buzz(20); }
    else if (k === 'merge') {}
    else if (k === 'puff') { buzz(12); B.burst(9, X + a, Y + b, () => ({ vx: Math.sign(a - W / 2) * r.span(10, 60), vy: r.span(-22, 14), w: 2, h: 2, c: '#fffaf0', life: .5, g: 0, drag: 5 })); this.pop('PFFT', clamp(X + a, 14, 116), Y + b - 5, '#fff', .6); }
    else if (k === 'lean') for (let i = 0; i < 3; i++) Snd.play('walk', { vol: 0.4, delay: 0 + i * 0.3 }); 
    else if (k === 'print') { Snd.play('paper_rip', { vol: .6 }); this.shake = .12; buzz(20); }
    else if (k === 'over') { Snd.play('brush'); this.done = 0; }
  }
  sheet(s, len, torn) { this.falls.push({ x: this.fx, y: this.fy, w: s.w, len: clamp(len, 16, 96), art: this.sim.layers[s.l].art, sx: s.x, held: torn ? .05 : .35, vx: this.vx * .25, vy: this.vy * .2, r: 0, vr: this.r.span(-1.4, 1.4), t: 0, ph: this.r() * 6 }); }
  step(dt) {
    const s = this.sim, r = this.r, safe = Math.max(dt, .001); this.t += dt; this.idle += dt; if (this.pokeT > 0) this.pokeT -= dt; if (this.shake > 0) this.shake -= dt; if (this.done != null) this.done += dt; if (this.glint && (this.glint.t += dt) > .5) this.glint = null;
    this.speed = lerp(this.speed, (this.acc || 0) / safe, Math.min(1, dt * 16)); this.acc = 0; if (this.lp && this.ox != null) { this.vx = lerp(this.vx, (this.fx - this.ox) / safe, .3); this.vy = lerp(this.vy, (this.fy - this.oy) / safe, .3); } else { this.vx *= .9; this.vy *= .9; } this.ox = this.lp ? this.fx : null; this.oy = this.fy;
    s.step(dt); this.drain(); const h = s.held;
    if (h && h.s) {
      const q = h.s, v = q.v; this.idle = 0; Snd.grain('paper_rip', clamp(v / 120, 0, 1) * .9 + (v > 2 ? q.strain * .25 : 0), { vol: .9 }); if (q.strain > .8 && this.t - (this.bz || 0) > .09) { this.bz = this.t; buzz(7); Snd.grain('paper_rip', .25, { len: .05, gap: .08 }); }
      if (v > 8 && r() < dt * v * .12) { const c = r.int(0, N); this.bits.add({ x: this.x0 + q.x + q.w * c / N, y: this.y0 + s.y(q, q.d[c]), vx: r.span(-9, 9), vy: r.span(-6, 12), c: '#efe3c4', life: .8, g: 30, drag: 1 }); }
    }
    if (h && !h.s && this.lp && this.speed > 6) { if (s.phase === 'scrape' && !this.scr) Snd.grain('knife_scrape', .35, { len: .16, gap: .1 }); else if (s.phase === 'smooth' && !(this.rub > .02)) Snd.grain('brush', .35, { vol: .6 }); else if (s.phase === 'hang' && h.free) Snd.grain('paper', clamp(this.speed / 60, .2, .7), { len: .16, gap: .1 }); }
    if (s.cur && s.cur.up && !this.wasUp) Snd.play('paper', { vol: .6 }); this.wasUp = !!(s.cur && s.cur.up);
    if (s.leaning && s.leaning.t > 3.9 && !this.gone) { this.gone = 1; for (let i = 0; i < 2; i++) Snd.play('walk', { vol: 0.3, delay: 0 + i * 0.32 }); }
    if (this.scr) { this.scn = ((this.scn || 0) + 1) % 90; Snd.grain(['scrape', 'scrape2', 'scrape3'][Math.floor(this.scn / 30)], .7, { rate: 1.1, vol: .6, len: .14, gap: .08 }); this.scr = 0; } if (this.unr > .02) { Snd.grain('unfold', this.unr); this.unr *= Math.exp(-14 * dt); } if (this.rub > .02) { Snd.grain('brush', this.rub, { vol: .6 }); this.rub *= Math.exp(-12 * dt); }
    this.pin += ((h && h.s ? 1 : 0) - this.pin) * Math.min(1, dt * 13); this.tailV += (-this.vx * .09 - this.tail * 60 - this.tailV * 7) * dt; this.tail = clamp(this.tail + this.tailV * dt, -.9, .9);
    for (const f of this.falls) {
      f.t += dt; if (f.held > 0) { f.held -= dt; if (this.lp) { f.x = lerp(f.x, this.fx, .6); f.y = lerp(f.y, this.fy, .6); } else f.held = Math.min(f.held, .05); continue; }
      f.vy = (f.vy + 260 * dt) * Math.exp(-1.6 * dt); f.vx *= Math.exp(-1.5 * dt); f.x += (f.vx + Math.sin(f.t * 6 + f.ph) * 24) * dt; f.y += f.vy * dt; f.r += f.vr * dt;
      if (f.y > this.floor + 6) { f.dead = 1; this.pile.push({ x: clamp(f.x, 14, 116) + r.span(-6, 6), y: this.floor + r.span(6, 15), k: r.int(0, 2), c: f.art.base, fl: r() < .5, t: 0 }); if (this.pile.length > 9) this.pile.shift(); Snd.play('paper', { vol: .5 }); }
    }
    this.falls = this.falls.filter(f => !f.dead); for (const p of this.pile) p.t += dt;
    if (s.phase === 'scrape' || s.phase === 'smooth') { const [tx, ty] = this.lp ? [this.fx, this.fy - (s.phase === 'scrape' ? 13 : 14)] : [this.F.left ? 24 : 106, this.floor + 6], k = Math.min(1, dt * (this.lp ? 40 : 9)); this.tool[0] += (tx - this.tool[0]) * k; this.tool[1] += (ty - this.tool[1]) * k; }
    if (s.cur) s.cur.sq = Math.max(0, (s.cur.sq || 0) - dt * 4); this.leave = s.phase === 'smooth' && s.smoothT > 12 && !s.over; for (const p of this.pops) p.t += dt; this.pops = this.pops.filter(p => p.t < p.d); this.bits.step(dt);
  }
  // ---------------------------------------------------------------- pictures. The wall and everything on it is drawn small, on whole pixels, then blown up (pix.js)
  draw(m) {
    const G = this.G, s = this.sim, X = this.x0, Y = this.y0, H = this.H; m.fillStyle = '#8c7a66'; m.fillRect(0, 0, G.AW, G.AH);
    const back = this.lo2.start(G.AW, G.AH), full = Math.ceil(G.AW), sx = this.shake > 0 && !this.rm ? Math.round(Math.sin(this.t * 90) * this.shake * 7) : 0;
    if (!tile(back, 'wall', 'wall_bare', 0, Y, full, H)) { back.fillStyle = '#d9cdb8'; back.fillRect(0, Y, full, H); } if (s.hangs.length < 3) spr(back, 'wall', 'pencil_' + this.pencil, X + (this.pencil % 2 ? 74 : 8), Math.round(Y + H * .66)); this.lo2.onto(m, sx); this.note(m, sx);
    const c = this.lo.start(G.AW, G.AH); c.fillStyle = 'rgba(52,36,56,.16)'; c.fillRect(0, Y, X, H); c.fillRect(X + W, Y, full - X - W, H);
    for (const q of s.scraps) if (q.on >= s.layers.length) this.scrap(c, q);
    c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip();
    if (s.phase === 'peel') { const f = s.layers.findIndex(L => L.strips.some(q => !q.done)); if (f >= 0) for (let l = Math.min(s.layers.length - 1, f + 1); l >= f; l--) { for (const q of s.layers[l].strips) if (!q.done) this.stuck(c, s.layers[l], q, l === f); for (const q of s.scraps) if (q.on === l) this.scrap(c, q); } }
    for (const h of s.hangs) c.drawImage(this.fresh.c, h.col * CW, this.slide(h), CW, H, X + h.col * CW + Math.round(h.x), Y, CW, H); c.restore();
    for (let i = 1; i < s.hangs.length; i++) { c.fillStyle = 'rgba(52,36,56,.06)'; c.fillRect(X + i * CW + Math.max(0, Math.round(s.hangs[i].x)), Y, 1, H); }
    if (s.phase === 'smooth') this.bubbles(c); c.fillStyle = 'rgba(52,36,56,.16)'; c.fillRect(0, Y, full, 2); c.fillStyle = 'rgba(52,36,56,.08)'; c.fillRect(0, Y + 2, full, 2);
    if (s.cur) this.rolling(c, s.cur); if (this.glint) { const g = this.glint, a = 1 - g.t / .5; c.fillStyle = `rgba(255,255,220,${Math.ceil(a * 4) / 4 * .9})`; c.fillRect(X + g.x - 1, Y, 2, H); c.fillRect(X + g.x - 3, Math.round(Y + ease.out(g.t / .5) * H - 5), 6, 10); }
    const lid = Math.floor(G.top) + 17; c.fillStyle = '#efe6d6'; c.fillRect(0, lid, full, Math.max(0, Y - 8 - lid)); if (!tile(c, 'wall', 'trim_top', 0, Y - 8, full, 8)) box(c, -2, Y - 8, full + 4, 8, '#f3ead9'); if (!tile(c, 'wall', 'trim_base', 0, Y + H, full, 14)) box(c, -2, Y + H, full + 4, 14, '#f3ead9');
    const fh = Math.ceil(G.AH - this.floor); if (!tile(c, 'wall', 'floor_cloth', 0, this.floor, full, fh)) { c.fillStyle = '#e6dcc6'; c.fillRect(0, this.floor, full, fh); } c.fillStyle = 'rgba(52,36,56,.22)'; c.fillRect(0, this.floor, full, 2);
    for (const p of this.pile) this.ball(c, p); if (s.leaning) this.leaner(c, s.leaning);
    if (s.phase === 'peel') { const L = s.top(); if (L) for (const q of L.strips) if (!q.done && !(s.held && s.held.s === q)) this.flap(c, L, q); if (L && s.held && s.held.s && !s.held.s.done) this.flap(c, L, s.held.s); }
    for (const f of this.falls) this.fall(c, f); if (s.phase === 'scrape') this.tools(c, 'scraper'); if ((s.phase === 'smooth' || s.canSmooth()) && !s.over) this.tools(c, 'smoother'); this.bits.draw(c);
    if (this.done != null && !this.rm) { const x = X + lerp(-40, 170, clamp(this.done / .9, 0, 1)); c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip(); poly(c, [[x, Y], [x + 18, Y], [x - 22, Y + H], [x - 40, Y + H]], 'rgba(255,255,255,.4)'); c.restore(); }
    this.lo.onto(m, sx); this.leanSays(m);
    for (const p of this.pops) { const k = p.t / p.d, z = this.rm ? 1 : k < .2 ? ease.back(k / .2) : 1; m.save(); m.translate(clamp(p.x, 26, G.AW - 26), p.y - (this.rm ? 0 : ease.out(k) * 9)); m.scale(z, z); m.globalAlpha = clamp((1 - k) * 4, 0, 1); text(m, p.s, 0, 0, { px: 10.667, align: 'center', color: p.c, edge: INK }); m.restore(); }
    this.hints(m); hud(m, this.F, 'Wallpaper', s.over ? 3 : { peel: 0, scrape: 1, hang: 1, smooth: 2 }[s.phase], 3);
  }
  note(c, sx) { const u = this.under; if (!u || this.sim.hangs.length > 2) return; const L = wrap(c, u, 98, 10.667), y = Math.round(this.y0 + this.H * .38); L.forEach((l, i) => text(c, l, this.G.AW / 2 + sx, y + Math.round((i - (L.length - 1) / 2) * 11), { px: 10.667, align: 'center', color: '#4d3d4a' })); }
  scrap(c, q) { const L = this.sim.layers[q.from], X = this.x0, Y = this.y0; c.fillStyle = 'rgba(52,36,56,.3)'; for (const k of q.cells) c.fillRect(X + k.x + 1, Y + k.y + 1, 2, 2); for (const k of q.cells) { const f = (k.x * 7 + k.y * 13) % 5; c.fillStyle = k.hp > 1 ? (f < 3 ? L.art.base : '#dccba6') : f < 2 ? L.art.base : f < 4 ? '#e8dab8' : '#d3c19a'; c.fillRect(X + k.x, Y + k.y, 2, 2); } }
  // the paper still on the wall. Its loose edge goes up and down in whole pixels
  stuck(c, L, q, top) {
    const X = this.x0 + q.x, Y = this.y0, H = this.H, s = this.sim, w = q.w, E = []; for (let i = 0; i < w; i++) { const k = (i + .5) / w * N, a = Math.floor(k), t = k - a; E.push(Math.round(Y + s.y(q, lerp(q.d[a], q.d[Math.min(N, a + 1)], t)))); }
    c.save(); c.beginPath(); const far = Y + (q.dir > 0 ? H : 0); c.moveTo(X, far); for (let i = 0; i < w; i++) { c.lineTo(X + i, E[i]); c.lineTo(X + i + 1, E[i]); } c.lineTo(X + w, far); c.closePath(); c.clip(); c.drawImage(L.art.c, this.x0, Y);
    for (const g of q.glue) { const y = Y + s.y(q, g.a); for (const z of [1, .6]) disc(c, X + g.x, y, g.r * z, g.r * .8 * z, 'rgba(96,66,30,.12)'); } if (q.x > 0) { c.fillStyle = 'rgba(52,36,56,.22)'; c.fillRect(X, Y, 1, H); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(X + 1, Y, 1, H); }
    if (top) { for (const [d, a] of [[5, .1], [3, .14]]) { c.fillStyle = `rgba(52,36,56,${a})`; for (let i = 0; i < w; i++) c.fillRect(X + i, q.dir > 0 ? E[i] : E[i] - d, 1, d); } const st = q.strain; if (st > .35) { const y = Y + s.y(q, q.S), cx = X + w * (.5 + q.lat * .3); for (let i = -3; i <= 3; i++) line(c, [[cx + i * w * .1, y + q.dir * 2], [cx + i * w * .15, y + q.dir * (6 + st * 12 - Math.abs(i) * 1.5)]], `rgba(255,255,255,${Math.ceil((st - .35) * 5) / 5 * .7})`); } }
    c.restore();
  }
  // the loose flap: it lifts off the wall at the crease, bends over, and gathers up into the hand
  flap(c, L, q) {
    const X = this.x0, Y = this.y0, s = this.sim, held = !!s.held && s.held.s === q, dir = q.dir, st = held ? q.strain : 0, wig = held || this.rm ? 0 : this.pokeT > 0 ? Math.sin(this.t * 34) * this.pokeT * 3 : this.idle > 2.5 ? Math.sin(this.t * 5) * 1.1 : 0;
    const j = held && st > .7 && !this.rm ? (st - .7) * 3 : 0, P = held ? this.pin : 0, corner = q.S - q.Sb < 18, mx = X + q.x + q.w * (corner ? (q.flip ? .8 : .2) : (q.flip ? .62 : .38)), restY = Y + s.y(q, s.rest(q)) + wig, yc = Y + s.y(q, q.S);
    const ex = (held ? this.fx : mx) + (Math.random() - .5) * j, ey = (held ? (dir > 0 ? Math.max(this.fy, yc + 3) : Math.min(this.fy, yc - 3)) : restY) + (Math.random() - .5) * j;
    let a = 0, b = N; while (a < N && q.d[a] - q.start[a] < 1.2) a++; while (b > a && q.d[b] - q.start[b] < 1.2) b--; if (b - a < 1) return; a = Math.max(0, a - 1); b = Math.min(N, b + 1);
    const n = b - a, ew = lerp(q.w * n / N * .82, Math.min(q.w * .56, 44), P), Rr = lerp(5, 2.6, clamp(st, 0, 1)) + Math.min(5, q.S * .05), M = 9, pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n, x0 = X + q.x + q.w * (a + i) / N, y0 = Y + s.y(q, q.d[a + i]), xe = ex + (u - .5) * ew, ye = ey - dir * Math.abs(u - .5) * (held ? 5 : 2) * (1 + st), row = []; for (let m = 0; m <= M; m++) { const t = m / M, k = 1 - t, x2 = lerp(x0, xe, .55), y2 = lerp(y0, ye, .35) - dir * Rr * .7; row.push([k * k * k * x0 + 3 * k * k * t * x0 + 3 * k * t * t * x2 + t * t * t * xe, k * k * k * y0 + 3 * k * k * t * (y0 - dir * Rr * 1.7) + 3 * k * t * t * y2 + t * t * t * ye]); } pts.push(row); }
    const sh = []; pts.forEach(r => sh.push([r[1][0] + 3, r[1][1] + 4])); for (let m = 2; m <= M; m++) sh.push([pts[n][m][0] + 4, pts[n][m][1] + 5]); for (let i = n; i >= 0; i--) sh.push([pts[i][M][0] + 4, pts[i][M][1] + 6]); for (let m = M - 1; m > 1; m--) sh.push([pts[0][m][0] + 3, pts[0][m][1] + 5]); poly(c, sh, 'rgba(35,24,52,.22)');
    const slack = held ? clamp(q.S * .6 - Math.abs(ey - yc) * .35, 6, 66) : 0; if (slack > 7) this.hangTail(c, L.art, q.x, ex, ey, ew, Math.min(q.w * .78, 70), slack * P, this.tail);
    for (let m = 0; m < M; m++) for (let i = 0; i < n; i++) { const t = (m + .5) / M, u = (i + .5) / n, l = t < .2 ? .72 + t * 1.6 : 1.04 - Math.sin((t - .2) / .8 * Math.PI) * .30, w = Math.sin(u * Math.PI * (3 + n * .25) + q.seed + t * 1.5) * (.05 + st * .13) * Math.min(1, t * 2); poly(c, [pts[i][m], pts[i + 1][m], pts[i + 1][m + 1], pts[i][m + 1]], BACK[clamp(Math.round((l + w) * 6), 0, 6)]); }
    line(c, pts[0], INK); line(c, pts[n], INK); line(c, pts.map(r => r[M]), INK); line(c, pts.map(r => r.reduce((z, k) => (k[1] - z[1]) * dir < 0 ? k : z, r[0])), INK);
    if (st > .62) { c.fillStyle = `rgba(224,69,63,${Math.min(1, Math.ceil((st - .62) * 5) / 5 * .8)})`; for (const i of [Math.round(n * .3), Math.round(n * .7)]) c.fillRect(Math.round(pts[i][1][0]) - 1, Math.round(pts[i][1][1]) - 1, 2, 2); }
  }
  // paper hanging from a hand, pattern side out
  hangTail(c, art, sx, x, y, w0, w1, len, sw) {
    if (len < 3) return; const K = 7, l = [], r = [], sh = [.26, .16, .05, 0, .06, .14, .2]; for (let i = 0; i <= K; i++) { const t = i / K, w = lerp(w0 * .8, w1, ease.out(t)) / 2, cx = x + Math.sin(sw) * len * t * t + (this.rm ? 0 : Math.sin(this.t * 5 - t * 4) * t * 1.6), yy = y - 1 + len * t * Math.cos(sw * .7); l.push([cx - w, yy + (i === K ? 2 : 0)]); r.push([cx + w, yy - (i === K ? 1 : 0)]); }
    const edge = l.concat(r.slice().reverse()), top = Math.floor(y - 1), mid = j => { const t = clamp((j - top) / Math.max(1, len), 0, 1); return Math.round(x + Math.sin(sw) * len * t * t); }, u0 = sx + Math.round(Math.min(W - sx, w1) / 2);
    poly(c, edge.map(p => [p[0] + 3, p[1] + 3]), 'rgba(35,24,52,.2)');
    poly(c, edge, null, (a, j, w) => { const v = clamp(j - top, 0, this.H - 1); for (let q = 0; q < w;) { const u = (((u0 + a + q - mid(j)) % W) + W) % W, k = Math.min(w - q, W - u); c.drawImage(art.c, u, v, k, 1, a + q, j, k, 1); q += k; } const g = sh[clamp(Math.floor(v / Math.max(1, len) * K), 0, K - 1)]; if (g) { c.fillStyle = `rgba(52,36,56,${g})`; c.fillRect(a, j, w, 1); } });
    line(c, edge.concat([edge[0]]), INK);
  }
  fall(c, f) {
    const k = f.held > 0 ? 1 : clamp(1 - (f.y - this.floor + 60) / 90, .45, 1), a = Math.min(f.w * .24, 18), d = this.lo3.start(200, 200); this.hangTail(d, f.art, f.sx, 100, 70, Math.min(f.w * .5, 40), Math.min(f.w * .8, 70) * (.5 + k * .5), f.len * k, 0);
    const lip = []; for (let i = 0; i <= 8; i++) lip.push([100 - a + a * i / 4, 70 - 4 * Math.sin(i / 8 * Math.PI)]); for (let i = 7; i > 0; i--) lip.push([100 - a + a * i / 4, 70 + 2.6 * Math.sin(i / 8 * Math.PI)]); poly(d, lip, BACK[5]); line(d, lip.concat([lip[0]]), INK);
    c.save(); c.translate(Math.round(f.x), Math.round(f.y)); c.rotate(Math.round((f.held > 0 ? this.tail : f.r) * 14) / 14); c.drawImage(this.lo3.c, -100, -70); c.restore();
  }
  ball(c, p) { const z = this.rm ? 1 : p.t < .2 ? ease.back(p.t / .2) : 1, x = Math.round(p.x), y = Math.round(p.y); disc(c, x, y + 6, 9 * z, 2.5, 'rgba(52,36,56,.2)'); if (!spr(c, 'wall', 'paper_ball_' + p.k, Math.round(x - 9 * z), Math.round(y - 8 * z), { w: Math.round(18 * z), h: Math.round(14 * z), flip: p.fl })) { c.fillStyle = INK; c.fillRect(x - 9, y - 6, 18, 12); c.fillStyle = BACK[5]; c.fillRect(x - 8, y - 5, 16, 10); } c.globalAlpha = .7; c.fillStyle = p.c; c.fillRect(x + 1, y - 3, 4, 3); c.fillRect(x - 5, y, 3, 2); c.globalAlpha = 1; }
  slide(h) { const P = this.fresh.P, o = Math.round(h.off); return ((-o % P) + P) % P; }
  rolling(c, h) {
    const X = this.x0 + h.col * CW + Math.round(h.x), Y = this.y0, len = Math.round(h.len), sq = Math.ceil((h.sq || 0) * 4) / 4, lift = this.sim.held && h.len >= this.H ? 1 : 0;
    if (len > 0) { c.fillStyle = `rgba(35,24,52,${.16 + lift * .1})`; c.fillRect(X + 2 + lift, Y, CW, len); c.drawImage(this.fresh.c, h.col * CW, this.slide(h), CW, len, X, Y, CW, len); if (lift || sq) { c.fillStyle = `rgba(255,255,255,${lift * .08 + sq * .5})`; c.fillRect(X, Y, CW, len); } c.fillStyle = 'rgba(52,36,56,.2)'; c.fillRect(X, Y, 1, len); c.fillRect(X + CW - 1, Y, 1, len); }
    if (h.len < this.H) { const g = Math.round(12 - 5 * h.len / this.H), b = !len && this.idle > 1.5 && !this.rm ? Math.sin(this.t * 6) * 1.2 : 0, y = Math.round(Y + Math.max(1, len - 4) + b); c.fillStyle = 'rgba(35,24,52,.25)'; c.fillRect(X + 1, y + g, CW, 3); if (!spr(c, 'wall', 'paper_roll', X - 2, y, { h: g })) box(c, X - 2, y, CW + 4, g, BACK[5]); }
  }
  print(col) { const q = document.createElement('canvas'); q.width = 26; q.height = 28; const d = q.getContext('2d'); for (const [a, e, i, k] of [[0, -9, 4.6, 4.6], [0, 4, 7.4, 8], [-9, 2, 2.4, 6.5], [9, 2, 2.4, 6.5]]) disc(d, 13 + a, 15 + e, i, k, col); return q; }
  bubbles(c) {
    const X = this.x0, Y = this.y0;
    for (const b of this.sim.bubs) {
      const w = this.rm ? 0 : Math.sin(this.t * 22) * b.wob * .09, rx = b.r * (1 + w) * 1.12, ry = b.r * (1 - w), x = X + b.x, y = Y + b.y;
      if (b.print) { if (!this.hand) this.hand = [this.print(INK), this.print('#fff')]; const hx = Math.round(x) - 13, hy = Math.round(y) - 17; c.globalAlpha = .24; c.drawImage(this.hand[0], hx + 1, hy + 1); c.globalAlpha = .38; c.drawImage(this.hand[1], hx, hy); c.globalAlpha = 1; continue; }
      disc(c, x + 1, y + 2, rx + 1, ry + 1, 'rgba(52,36,56,.28)'); const h = this.sim.hangs[clamp(Math.floor(b.x / CW), 0, 2)], v = this.slide(h), ring = []; for (let i = 0; i < 20; i++) ring.push([x + Math.cos(i / 20 * 6.2832) * rx, y + Math.sin(i / 20 * 6.2832) * ry]);
      poly(c, ring, null, (a, j, k) => { const u = clamp(a - X - 2, 0, W - k); c.drawImage(this.fresh.c, u, Math.max(0, j - Y - 2 + v), k, 1, a, j, k, 1); }); disc(c, x, y, rx, ry, 'rgba(255,255,255,.18)'); rim(c, x, y, rx, ry, -2, -2, 'rgba(52,36,56,.2)'); rim(c, x, y, rx, ry, -1, -1, 'rgba(52,36,56,.16)');
      c.fillStyle = 'rgba(255,255,255,.92)'; const gx = Math.round(x - rx * .5), gy = Math.round(y - ry * .5); c.fillRect(gx, gy, Math.max(2, Math.round(rx * .45)), 1); c.fillRect(gx, gy + 1, 1, 1);
    }
  }
  tools(c, k) {
    const s = this.sim, i = s.kit, on = !!this.lp && s.phase !== 'hang', sc = k === 'scraper', [x, y] = s.phase === 'hang' ? [this.F.left ? 24 : 106, this.floor + 9 + (this.rm ? 0 : Math.sin(this.t * 6) * 1.5)] : this.tool; c.save(); c.translate(Math.round(x), Math.round(y)); if (!this.rm) c.rotate(Math.round(((on ? clamp(this.vx * .0016, -.35, .35) : 0) + (this.F.left ? -.12 : .12)) * 16) / 16);
    const bw = Math.round(sc ? s.hand.blade : s.hand.brush * 1.45); if (!spr(c, 'wall', k + '_' + i, sc ? -11 : -13, sc ? -3 : -7)) { box(c, -Math.round(bw / 2), sc ? -2 : -5, bw, sc ? 10 : 12, sc ? '#cfd5dc' : '#c98f4a'); if (sc) box(c, -3, 8, 6, 14, '#a0703e'); } c.restore();
  }
  leanAt(L) { const right = L.x > W / 2, t = L.t, walk = clamp(t / 1.2, 0, 1), out = clamp((t - 3.6) / 1, 0, 1), home = this.x0 + L.x, off = right ? this.G.AW + 34 : -34; return { right, walk, out, x: Math.round(lerp(lerp(off, home, ease.out(walk)), off, ease.in(out))), y: this.floor + 10 }; }
  leaner(c, L) {
    const { right, walk, out, x, y } = this.leanAt(L), t = L.t, d = this.lo3.start(120, 120); d.save(); d.translate(60, 110); d.scale(3, 3); person(d, this.sim.who, walk < 1 ? 'walk_' + (right ? 'left' : 'right') : out > 0 ? 'walk_' + (right ? 'right' : 'left') : t > 1.5 ? 'talk' : 'idle', t, 0, 0); d.restore();
    c.save(); c.translate(x, y); if (t > 1.2 && t < 3.6 && !this.rm) c.rotate((right ? 1 : -1) * .1 * ease.back(clamp((t - 1.2) / .25, 0, 1))); c.drawImage(this.lo3.c, -60, -110); c.restore();
  }
  leanSays(c) { const L = this.sim.leaning; if (!L || !this.leanLine || L.t < 1.05) return; const { x, y } = this.leanAt(L); aside(c, this, L, this.leanLine, x, y - 84, 108, { tx: x, ty: y - 62, px: 7.111, top: this.G.top + 19, z: this.rm ? 1 : ease.back(clamp((L.t - 1.05) / .2, 0, 1)) }); }
  hints(c) {
    const s = this.sim, G = this.G; if (s.over) return; const k = s.cur, i = s.phase === 'peel' ? this.hint : s.phase === 'hang' && k ? (k.len < this.H ? 0 : k.col === 2 ? (s.held ? 1 : 3) : k.col && s.held ? 1 : 2) : 0, px = 7.111;
    const tool = s.phase === 'scrape' || s.phase === 'smooth' || s.canSmooth(), left = this.F.left, L = wrap(c, HINTS[s.phase][i], (this.leave ? 78 : tool ? 88 : 122) - 8, px), h = L.length * 7 + 5, y = G.bottom - h - 3; let mw = 0; for (const l of L) mw = Math.max(mw, c.measureText(l).width); const bw = mw + 8, bx = tool ? (left ? G.AW - bw - 3 : 3) : (G.AW - bw) / 2;
    c.fillStyle = 'rgba(34,40,90,.92)'; c.fillRect(bx, y, bw, h); L.forEach((l, q) => text(c, l, bx + 4, y + 8 + q * 7, { px, color: '#fff' })); if (this.leave) { const lx = left ? 3 : G.AW - 47; box(c, lx, G.bottom - 18, 44, 15, '#fdf3d8'); text(c, 'Leave it', lx + 22, G.bottom - 7.8, { px, align: 'center' }); }
  }
  // ---------------------------------------------------------------- what the ghost hand does next. The tools ride above the thumb, so these are thumb places
  show() {
    const s = this.sim, X = this.x0, Y = this.y0, H = this.H; if (s.over || s.held) return null;
    if (s.phase === 'peel') { const T = s.top(), q = T && T.strips.find(z => !z.done); if (!q) return null; const x = X + q.x + q.w * (q.flip ? .65 : .35), a = s.rest(q), b = Math.min(a + 64, H + 26); return { step: 'peel', sp: 42, path: [[x, Y + s.y(q, a)], [x, Y + s.y(q, Math.max(b, a + 22))]] }; }
    if (s.phase === 'scrape') { const q = s.scraps[0]; if (!q || !q.cells.length) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const c of q.cells) { x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x + 2); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y + 2); } const g = Math.max(4, s.hand.blade * .6), path = []; let x = Math.min(x0 + g * .5, (x0 + x1) / 2), u = 0; for (; x < x1 + g * .5 && path.length < 10; x += g, u ^= 1) path.push([X + x, Y + (u ? y1 + 3 : y0 - 3) + 13], [X + x, Y + (u ? y0 - 3 : y1 + 3) + 13]); return { step: 'scrape', sp: 60, path }; }
    if (s.phase === 'hang') {
      let c = s.cur; if (!c || c.fall || c.up) return null; if (c.len >= H) { const p = s.hangs[c.col - 1], e = p ? offBy(s.paper, c.off, p.off) : 0, dx = Math.abs(c.x) > 1.4 ? -c.x : 0; if (Math.abs(e) > 1.1 || dx) { const x = X + c.col * CW + 18, y = Y + H * .6; return { step: 'line', sp: 20, path: [[x, y], [x + dx, y - e]] }; } if (c.col === 2) return { step: 'tool', tap: true, path: [[this.F.left ? X + 14 : X + W - 14, this.floor + 9]] }; }
      const col = c.len >= H ? c.col + 1 : c.col, x = X + col * CW + 18; return { step: 'hang', path: [[x, Y + 5], [x, Y + H + 3]] };
    }
    const b = s.bubs.find(b => !b.dead); if (!b) return null; const o = b.x < W / 2 ? -1 : 1, y = Y + b.y + 14; return { step: 'smooth', sp: 55, path: [[X + b.x - o * (b.r + 8), y], [X + (o < 0 ? -3 : W + 3), y]] };
  }
  trace(c, q) { const n = q.step === 'scrape' ? 13 : q.step === 'smooth' ? 14 : 0; if (!n) return; const [x, y] = this.F.ghost.point(this.rm ? 0 : this.F.ghost.k()), w = q.step === 'scrape' ? this.sim.hand.blade : this.sim.hand.brush; for (const [g, col] of [[1, INK], [0, '#ffe04a']]) { c.fillStyle = col; c.fillRect(Math.round(x - w / 2) - g, Math.round(y) - n - 1 - g, w + g * 2, 2 + g * 2); } }      // where the edge of the tool goes
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
