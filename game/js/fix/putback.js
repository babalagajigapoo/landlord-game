// Put It Back: a round on the shelves at the corner store. The aisle's behind the top shelf, so your thumb never covers who's coming or what they're holding.
// The round without pictures is putback_sim.js. What people say is Moss's, in data/shift/putback.json, and so are the start card and the hints (those are the game's own words).
import { Job, STRIP, clamp, ease, INK, Snd, buzz, box, text, spr, art, put, Keep } from './repair.js';
import { sheet, person, face } from './frame.js';
import { KIND, BW, BAYS, AISLE, Sim } from './putback_sim.js';
import { words, stamp, line as told, load as wordsFor } from './words_shift.js';
export { Sim } from './putback_sim.js';
export const SOUNDS = ['shop_bell', 'paper', 'cup_down_1', 'cup_down_2', 'cup_down_3', 'glassdown', 'setdown', 'flop', 'box_bump_1', 'box_bump_2', 'box_bump_3', 'box_drop_1', 'box_drop_2', 'box_drop_3', 'box_drop_4', 'thump', 'grocery_rustle', 'drip', 'plop', 'drawer_1', 'drawer_2', 'drawer_3', 'wood_spoon_1', 'wood_spoon_2', 'ting_wood_1', 'ting_wood_2', 'ting_wood_3', 'bump', 'orange_bump'];
// some have a few takes. Never the same one twice in a row, always at their own speed
const turn = {}, snd = (k, o) => { const n = SOUNDS.filter(q => q === k || q.replace(/_\d$/, '') === k); if (!n.length) return; turn[k] = ((turn[k] == null ? Math.floor(Math.random() * n.length) : turn[k]) + 1) % n.length; Snd.play(n[turn[k]], o); };
const PIC = {};
export const load = async () => { Snd.load(SOUNDS); await Promise.all([sheet('goods', 'assets/fix/goods'), sheet('store', 'assets/biz/store_view'), wordsFor(['putback'])]); paint(); fill(); };
const H = k => told('putback', 'hints', k);
export const info = { id: 'putback', title: 'Put It Back', kind: 'day', ghost: true, steps: [] };
const fill = () => { const s = k => told('putback', 'start', k); Object.assign(info, { go: s('go'), done: s('done'), undone: s('done'), best: s('best'), blurb: s('blurb'), pause: s('pause'), steps: [s('step1'), s('step2'), s('step3')] }); };
export const cardFor = () => fill();
// what the grocery sheet doesn't have
function paint() {
  if (PIC.shoe) return; const card = (a, b, m) => art(['kkkkkkkkk', 'kaaaaaaak', 'ka' + m[0] + 'ak', 'ka' + m[1] + 'ak', 'ka' + m[2] + 'ak', 'ka' + m[3] + 'ak', 'ka' + m[4] + 'ak', 'kaaaaaaak', 'kwwwwwwwk', 'kwbbbbbwk', 'kwwbbbwwk', 'kwwwwwwwk', 'kkkkkkkkk'], { k: INK, a, b, w: '#fffaf0', r: '#e2483d', y: '#ffd84a', g: '#4fb35a', p: '#fff', d: '#a8324a' });
  PIC.card_a = card('#ff9ab8', '#c8a0b0', ['aayaa', 'aarap', 'appyp', 'pyppp', 'ppppp']); PIC.card_b = card('#8fc8f0', '#90a8c0', ['ararr', 'rrrrr', 'rrrra', 'aarra', 'aadaa']); PIC.card_c = card('#b8e08a', '#98b088', ['ayyya', 'yyryy', 'yrrry', 'yyryy', 'aggga']);
  PIC.mug = art(['.kkkkkkk..', 'kbbbbbbbk.', 'kbwwwwwbkk', 'kbwyyywbbk', 'kbwyyywbkb', 'kbwwwwwbbk', 'kbbbbbbbk.', 'kddddddddk'.slice(0, 9) + '.', '.kkkkkkk..'], { k: INK, b: '#4a86d8', d: '#2f5fa8', w: '#fff', y: '#f5c542' });
  PIC.soap = art(['...kkkk..', '..kwwwwk.', '...kwkkk.', '...kwk...', '.kkkkkkk.', 'kggggggGk', 'kgwwwwgGk', 'kgwttwgGk', 'kgwttwgGk', 'kgwwwwgGk', 'kggggggGk', 'kggggggGk', 'kGGGGGGGk', '.kkkkkkk.'], { k: INK, w: '#fff', g: '#6fd0b0', G: '#45a088', t: '#2f8f78' });
  PIC.turkey = art(['.......kkkkkkk.......', '.....kkwwwwwwwkk.....', '....kwwpppppppwwk....', '...kwppppppppppppk...', '..kwpphhppppppppppkk.', '..kppphhpppppppppppPk', '.kwppppppppprrrrppppk', '.kppppppppprwwwwrppPk', 'kkppppppppprwbbwrppPk', 'kbkpppppppprwwwwrpPPk', 'kwwkppppppppprrrrpPk.', '.kkkPppppppppppppPPk.', '...kPPPpppppppPPPPk..', '....kkPPPPPPPPPkkk...', '......kkkkkkkkk......'], { k: INK, w: '#fff', p: '#dfeaf4', P: '#a8c0d8', h: '#fff', r: '#d8483d', b: '#3f6fb8' });
  PIC.shoe = art(['.kkkkk.........', 'krrrrrk........', 'krwrwrrk.......', 'krrwrrrrkk.....', 'krrrwrwrrrkkk..', 'krrrrrwrwrrrrk.', 'krrrrrrrrrrrrrk', 'kwwwwwwwwwwwwwk', '.kkkkkkkkkkkkk.'], { k: INK, r: '#d8483d', w: '#fffaf0' });
}
const goods = (c, k, x, y) => { x = Math.round(x); y = Math.round(y); if (PIC[k]) return put(c, PIC[k], x, y); spr(c, 'goods', k, x, y) || box(c, x, y, KIND[k].w, KIND[k].h, '#caa'); };
const SIGN = [['CARDS', '#e86a92'], ['HOME', '#6a78c8'], ['BREAD', '#c8843c'], ['BREAKFAST', '#d8a020'], ['CANS', '#5a8a5a'], ['FRUIT', '#d85a3c'], ['FROZEN', '#3f8fd0'], ['PETS', '#8a5ab0']];
const PUT = { card_a: 'paper', card_b: 'paper', card_c: 'paper', mug: 'cup_down', bulb: 'glassdown', soap: 'setdown', bread: 'grocery_rustle', flour: 'flop', cereal: 'box_bump', tea: 'box_bump', beans: 'setdown', corn: 'setdown', melon: 'thump', tomatoes: 'grocery_rustle', lemon: 'orange_bump', turkey: 'box_drop', icecream: 'setdown', peas: 'grocery_rustle', dogfood: 'box_drop', catfood: 'setdown', shoe: 'bump' };
const FOLK = ['walker_1', 'walker_2', 'walker_3', 'walker_4', 'walker_5', 'walker_6', 'walker_7', 'walker_8'];

export class View extends Job {
  constructor(sim, F) { super(sim, F, 3); this.outro = 1.6; this.words = words('putback', F.o); this.folk = this.r.mix(FOLK); this.vf = []; this.glow = {}; this.jig = {}; this.bg = new Keep(); this.first = true; this.back = 0; this.lay(); }
  layout() { this.lay(); }
  lay() { const G = this.G; this.ry = G.top + 17 + STRIP; this.S0 = this.ry + 38; this.sh = clamp(Math.floor((G.AH - 41 - this.S0) / 4), 28, 36); this.ox = Math.round((G.AW - 130) / 2); this.end = this.S0 + this.sh * 4; }
  bx(i) { return this.ox + (i % 2 ? 67 : 5); } by(i) { return this.S0 + Math.floor(i / 2) * this.sh; } base(i) { return this.by(i) + this.sh - 9; }
  whoIs(p) { return p.undo ? 'lonnie' : this.folk[p.who % this.folk.length]; }
  // ---------------------------------------------------------------- the thumb. Anywhere on a thing's part of the shelf picks it up; along the shelf slides it, up or down lifts it off
  hit(x, y) {
    let best = null, d = 7; if (y < this.S0 || y > this.end) return null; const row = clamp(Math.floor((y - this.S0) / this.sh), 0, 3); for (const b of this.sim.bays) if (Math.floor(b.i / 2) === row) for (const t of b.L) { const a = this.bx(b.i) + t.x, q = x < a ? a - x : x > a + t.w ? x - a - t.w : 0, mid = Math.abs(x - a - t.w / 2) * .01; if (q + mid < d) { d = q + mid; best = [t, b]; } } return best;
  }
  down(x, y) { const s = this.sim; if (s.over) return; const q = this.hit(x, y); if (!q) { this.hold = null; return; } s.grab(q[0]); this.hold = { t: q[0], b: q[1], off: x - this.bx(q[1].i) - q[0].x, x, y, y0: y, px: 0, py: 0, z: 0 }; this.drain(); }
  move(x, y) {
    const h = this.hold, s = this.sim; if (!h || !s.hand) return; h.x = x; h.y = y; if (!s.hand.up) { if (Math.abs(y - h.y0) > 7) { s.lift(); h.fx = this.bx(h.b.i) + h.t.x + h.t.w / 2; h.fy = this.base(h.b.i) - h.t.h / 2; this.drain(); } else { const d = s.slide(x - h.off - this.bx(h.b.i)); if (d > .3) Snd.grain('drawer', clamp(d / 5, .15, .7), { vol: .4 }); } }
  }
  // where the thing in your hand is: a bit above your thumb, so you can see it
  at() { const h = this.hold, k = Math.min(1, h.z / .1), X = h.x, Y = h.y - 9 - h.t.h / 2; return [h.fx + (X - h.fx) * k, h.fy + (Y - h.fy) * k]; }
  over() { const s = this.sim, h = this.hold; if (!h || !s.hand || !s.hand.up) return null; const [x, y] = this.at(); if (y < this.S0 - 1) return { aisle: true, x: x - this.ox }; if (y > this.end + 4) return null; const row = clamp(Math.floor((y - this.S0) / this.sh), 0, 3), b = s.bays[row * 2 + (x > this.ox + 65 ? 1 : 0)], X = clamp(x - h.t.w / 2 - this.bx(b.i), 0, BW - h.t.w); const fit = s.fits(b, h.t.w, X), z = fit == null && b.i === h.t.home && s.free(b) < h.t.w && b !== s.hand.from && b.L.find(z => z.home !== b.i && s.free(b) + z.w >= h.t.w && s.free(s.hand.from) >= z.w); return { b, x: X, fit: z ? z.x : fit }; }
  up(x, y, lost) { const h = this.hold, s = this.sim; if (!h) return; if (s.hand && !lost) { h.x = x; h.y = y; } h.z = 1; const o = this.over(); this.hold = null; if (!s.hand) return; if (lost || !o) s.let(null); else if (o.aisle) s.let('aisle', o.x); else s.let(o.b, o.x); this.drain(); }
  // ---------------------------------------------------------------- what happened, and what it sounds like
  spot(t) { const b = this.sim.bays.find(b => b.L.includes(t)); return b ? [this.bx(b.i) + t.x + t.w / 2, this.base(b.i) - t.h / 2, b] : [this.G.AW / 2, this.S0, null]; }
  hear([k, a]) {
    const s = this.sim, sound = (t, v = .7) => snd(PUT[t.k], { vol: v });
    if (k === 'enter') { snd('shop_bell', { vol: .3 }); } if (k === 'grab') { snd('wood_spoon', { vol: .25 }); buzz(5); } if (k === 'lift') snd('grocery_rustle', { vol: .25 });
    if (k === 'toss') { if (a.t.k === 'soap') this.speak('soap'); else if (a.t.k === 'mug') this.speak('mug'); else if (this.r() < .3) this.speak('leave'); }
    if (k === 'left') { sound(a.t, .8); const [x, y] = this.spot(a.t); this.puff(x, y + a.t.h / 2); this.jig[a.t.id] = this.t; }
    if (k === 'home') { sound(a.t); if (a.old) return; const [x, y, b] = this.spot(a.t); this.back++; this.glow[b ? b.i : -1] = this.t; snd('ting_wood', { vol: .5 }); buzz(14); this.jig[a.t.id] = this.t; this.pop(a.quick && a.n > 2 ? H('row').replace('{n}', a.n) : H('home'), x, y - 8, '#b8f0a8', .8); this.bits.burst(6, x, y, i => ({ vx: (i - 2.5) * 13, vy: -26 - (i % 2) * 12, g: 90, life: .45, w: 2, h: 2, c: i % 2 ? '#fff' : '#ffe14a' })); }
    if (k === 'put') { sound(a, .5); } if (k === 'slid') snd('setdown', { vol: .2 });
    if (k === 'full') { snd('bump', { vol: .5 }); buzz(24); const b = a.b; this.pop(H(s.free(b) >= a.t.w ? 'gap' : 'full'), this.bx(b.i) + BW / 2, this.base(b.i) - 8, '#ffb08a', 1.3); this.told_ = this.t; }
    if (k === 'nobody') this.pop(H('nobody'), this.G.AW / 2, this.S0 + 10, '#fff', 1); if (k === 'shoe') { snd('ting_wood'); this.pop(H('shoe_ok'), clamp(a.x + this.ox, 30, 100), this.S0 + 8, '#b8f0a8', 1.4); }
    if (k === 'undoer') this.talkNow = 0; if (k === 'took') { const w = a.want, b = s.bays[w.home]; this.vf.push({ t: 0, k: w.k, x0: this.bx(b.i) + w.x, y0: this.base(b.i) - w.h, p: a }); snd('grocery_rustle', { vol: .5 }); this.speak('undo', 1); }
    if (k === 'drip') snd('drip', { vol: .5 }); if (k === 'wet') { snd('plop', { vol: .5 }); const [x, y] = this.spot(a); this.pop(H('wet'), x, y - 8, '#9ad8ff', .9); }
    if (k === 'closing' && a) { this.speak('closing', 1); } if (k === 'end') snd('shop_bell', { vol: .5 });
  }
  puff(x, y) { this.bits.burst(6, x, y, i => ({ vx: (i - 2.5) * 11, vy: -8 - (i % 2) * 6, g: 30, life: .4, w: 2, h: 2, c: '#fff', al: .7 })); }
  speak(key, now) { if (this.talking() && !now) return; const L = this.words.say(key); if (!L) return; const [who, s] = L[0], p = this.sim.ppl[this.sim.ppl.length - 1], id = who === 'customer' ? (p ? this.whoIs(p) : null) : who; this.face = face(id === 'baek' ? 'hyunwoo' : id); this.talk = { s, key, t0: this.t, end: this.t + 1.6 + s.length * .036 }; }
  // ---------------------------------------------------------------- time
  step(dt) { const s = this.sim; this.tick(dt); if (this.hold) this.hold.z += dt; s.step(dt); this.drain(); for (const f of this.vf) f.t += dt; this.vf = this.vf.filter(f => f.t < .4); if (s.over && this.hold) this.hold = null; }
  // ---------------------------------------------------------------- the pointing hand: the one that's been out the longest, to a gap under its own sign
  show() {
    const s = this.sim, q = s.out[0]; if (s.over || !q || s.hand) return null; const b = s.bays.find(b => b.L.includes(q.t)); if (!b) return null; const x = this.bx(b.i) + q.t.x + q.t.w / 2, y = this.base(b.i) - q.t.h / 2; if (q.t.k === 'shoe') { const p = s.ppl.find(p => p.st === 'want'); return p ? { step: 'shoe', id: 'shoe', wait: 5, path: [[x, y], [p.x + this.ox, this.S0 + 4]] } : null; }
    const h = s.bays[q.t.home], at = s.fits(h, q.t.w, 20) ?? s.fits(h, q.t.w, 0) ?? s.fits(h, q.t.w, 45); if (at != null) return { step: 'home', id: 'h' + q.t.id, wait: 6, path: [[x, y], [this.bx(h.i) + at + q.t.w / 2, this.base(h.i) + 2]] };
    const G = s.gaps(h).sort((a, z) => z[1] - z[0] - a[1] + a[0])[0], n = G && h.L.find(t => Math.abs(t.x - G[1]) < 1), m = n || h.L[h.L.length - 1]; if (!m) return null; const X = this.bx(h.i) + m.x + m.w / 2, Y = this.base(h.i) - m.h / 2; return { step: 'slide', id: 's' + q.t.id, wait: 6, path: [[X, Y], [X + (n ? 14 : -14), Y]] };
  }
  hint() {
    const s = this.sim, h = this.hold, t = h && s.hand && s.hand.up ? h.t : null; if (s.over) return ''; if (t) { if (t.k === 'shoe') return H('shoe'); if (s.level < 2) return H('carry').replace('{sign}', SIGN[t.home][0]); return ''; } if (this.t - (this.told_ || -9) < 4) return H('push');
    if (s.out.some(q => q.t.warm > 2)) return H('frozen'); const w = s.ppl.find(p => p.st === 'want'); if (w) return H('shoe'); if (s.closing && s.out.length) return H('closing'); if (!s.out.length && this.back < 1) return H('watch'); if (s.level < 1 && this.back < 2) return H('first'); return '';
  }
  // ---------------------------------------------------------------- pictures
  room(c) {      // the aisle on the other side, and the empty shelves
    const G = this.G, W = G.AW; this.bg.draw(c, [W, G.AH, this.S0, this.sh, this.ox].join(), W, G.AH, g => {
      const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }; R(0, 0, W, G.AH, '#8a94a0'); R(0, this.ry, W, 38, '#e8d9b8'); R(0, this.ry, W, 3, '#c8b48c'); for (let x = -4; x < W; x += 22) { R(x, this.ry + 3, 1, 35, '#d8c8a4'); }
      for (const [x, w, col] of [[8, 26, '#d86a5a'], [44, 30, '#5a9a8a'], [88, 28, '#c89a4a']]) { R(x + this.ox, this.ry + 7, w, 15, INK); R(x + 1 + this.ox, this.ry + 8, w - 2, 13, '#f7efdc'); for (let i = 0; i < w - 6; i += 5) R(x + 3 + i + this.ox, this.ry + 11, 3, 8, i % 10 ? col : '#8a7a9a'); }
      R(0, this.end, W, G.AH - this.end, '#cfd4d8'); for (let y = this.end, j = 0; y < G.AH; y += 11, j++) for (let x = j % 2 ? -11 : 0; x < W; x += 22) R(x, y, 11, 11, '#bcc3ca'); R(0, this.end, W, 3, 'rgba(40,30,60,.35)');
      for (let i = 0; i < 4; i++) { const y = this.S0 + i * this.sh, b = y + this.sh - 9; for (const s of [0, 1]) { const n = i * 2 + s, x = this.bx(n), ice = n === 6; R(x - 2, y, BW + 4, this.sh, ice ? '#bfe2f4' : '#6b5876'); R(x - 2, y, BW + 4, 4, ice ? '#93c4e2' : '#4d3d5a'); if (ice) { for (let q = 0; q < 58; q++) { const n = 2 + (q * 7 % 5 + q * 3 % 4) / 2 | 0; R(x - 2 + q, y + 4, 1, n, '#eaf7ff'); if (q % 11 === 4) R(x + q, y + 4, 1, n + 3, '#eaf7ff'); } } else for (let q = 8; q < BW; q += 12) R(x + q, y + 5, 1, this.sh - 14, '#645170'); } R(0, b, W, 9, INK); R(0, b, W, 2, '#d8a868'); R(0, b + 2, W, 6, '#a8713c'); }
      for (const x of [this.ox, this.ox + 63]) { R(x, this.S0 - 1, 4, this.end - this.S0 + 1, INK); R(x + 1, this.S0, 2, this.end - this.S0, '#b9824a'); } R(this.ox + 126, this.S0 - 1, W, this.end - this.S0 + 1, INK); R(this.ox + 127, this.S0, 2, this.end - this.S0, '#b9824a'); R(0, this.S0 - 2, W, 3, INK); R(0, this.S0 - 1, W, 1, '#d8a868');
    });
    for (let i = 0; i < BAYS; i++) { const [s, col] = SIGN[i], x = this.bx(i) + BW / 2, y = this.base(i), on = this.t - (this.glow[i] ?? -9) < .7, h = this.hold, mine = h && this.sim.hand && this.sim.hand.up && this.sim.level < 1 && h.t.home === i, w = Math.round((c.font = '7.111px "KP", monospace', c.measureText(s).width)) + 6, f = mine && (this.rm || Math.floor(this.t * 5) % 2); box(c, Math.round(x - w / 2), y + 1, w, 9, on || f ? '#ffe14a' : col); text(c, s, x, y + 8, { px: 7.111, align: 'center', color: on || f ? INK : '#fff' }); }
  }
  aisle(c) {
    const s = this.sim; c.save(); c.beginPath(); c.rect(0, this.ry, this.G.AW, this.S0 - this.ry - 2); c.clip();
    for (const p of s.ppl) { const id = this.whoIs(p), still = ['stop', 'look', 'take', 'want', 'happy'].includes(p.st), x = p.x + this.ox, n = still ? 'idle' : 'walk_' + (p.dir > 0 ? 'right' : 'left'), hop = p.st === 'happy' && !this.rm ? Math.abs(Math.sin(p.t * 9)) * 3 : p.st === 'back' && !this.rm ? Math.abs(Math.sin(this.t * 8)) * 2 : 0; person(c, id, n, this.rm && still ? 0 : this.t, x, this.S0 + 1 - hop); }
    c.restore();
    for (const p of s.ppl) { const x = p.x + this.ox, T = p.item || (p.k && (p.st === 'in' || p.st === 'stop') ? KIND[p.k] : null); if (T && !this.vf.some(f => f.p === p)) { const up = p.st === 'stop' ? Math.round(Math.min(1, p.t / .3) * 5) : 0; goods(c, p.k, x + p.dir * (6 + T.w / 2) - T.w / 2, this.S0 - 3 - T.h - up); } if (p.st === 'want') { const bob = this.rm ? 0 : Math.round(Math.sin(this.t * 5)), X = clamp(x, 14, this.G.AW - 14); box(c, X - 11, this.ry + 1 + bob, 22, 13, '#fff'); goods(c, 'shoe', X - 8, this.ry + 3 + bob); c.fillStyle = '#fff'; c.fillRect(X - 1, this.ry + 14 + bob, 2, 2); } }
  }
  thing(c, t, x, y) {
    const j = this.t - (this.jig[t.id] ?? -9), s = !this.rm && j < .3 ? Math.round(Math.sin(j / .3 * Math.PI) * 2) : 0; goods(c, t.k, x, y - s); if (t.wet) { c.fillStyle = 'rgba(120,190,240,.45)'; c.fillRect(Math.round(x) + 1, Math.round(y) + 1, t.w - 2, 3); c.fillStyle = '#bfe6ff'; for (let i = 0; i < Math.min(3, t.wet + 1); i++) c.fillRect(Math.round(x) + 2 + (i * 5) % (t.w - 3), Math.round(y) + 3 + i * 2, 1, 2); }
    if (t.warm > 0 && t.home !== undefined) { const b = this.sim.bays.find(b => b.L.includes(t)); if (b && b.i !== t.home) { const w = Math.min(t.w + 4, Math.round(t.warm * 3)), Y = this.base(b.i); c.fillStyle = 'rgba(150,214,250,.85)'; c.fillRect(Math.round(x + t.w / 2 - w / 2), Y - 1, w, 2); if (!this.rm && t.warm > 2) { const d = (this.t * 1.4 + t.id) % 1; c.fillStyle = '#bfe6ff'; c.fillRect(Math.round(x + t.w * .3), Math.round(y + t.h * d), 1, 2); } } }
  }
  shelves(c) {
    const s = this.sim, o = this.over(); if (o && o.b) { const x = this.bx(o.b.i), y = this.base(o.b.i), t = this.hold.t; if (o.fit != null) { c.globalAlpha = .45; goods(c, t.k, x + o.fit, y - t.h); c.globalAlpha = 1; c.fillStyle = '#7be08a'; c.fillRect(Math.round(x + o.fit), y - 1, t.w, 2); } else { c.fillStyle = 'rgba(226,72,61,.28)'; c.fillRect(x, this.by(o.b.i), BW, this.sh - 9); c.fillStyle = '#ff6a5a'; c.fillRect(x, y - 1, BW, 2); } }
    for (const b of s.bays) { const bx = this.bx(b.i), y = this.base(b.i); for (const t of b.L) this.thing(c, t, bx + t.x, y - t.h); if (s.level < 1) for (const t of b.L) if (t.home !== b.i && this.t - s.strays.reduce((a, q) => q.t === t ? q.from : a, 99) < 99 && !(s.hand && s.hand.t === t)) { const X = Math.round(bx + t.x + t.w / 2), Y = y - t.h - 5 - (this.rm ? 0 : Math.round(Math.abs(Math.sin(this.t * 4)) * 2)); c.fillStyle = INK; c.fillRect(X - 2, Y - 5, 5, 8); c.fillStyle = '#ffe14a'; c.fillRect(X - 1, Y - 4, 3, 3); c.fillRect(X - 1, Y, 3, 2); } }
    if (s.hand && !s.hand.up) { const t = s.hand.t, x = this.bx(s.hand.b.i) + t.x, y = this.base(s.hand.b.i); c.fillStyle = '#fff'; c.fillRect(Math.round(x), y, t.w, 1); for (const [q, d] of [[x - 5, -1], [x + t.w + 3, 1]]) { c.fillRect(Math.round(q), y - 6, 2, 1); c.fillRect(Math.round(q) + (d > 0 ? 1 : 0), y - 5, 1, 1); c.fillRect(Math.round(q), y - 4, 2, 1); } }
    for (const d of s.drops) { const X = Math.round(this.bx(d.b) + d.x), y0 = this.base(d.b) + 8, y1 = this.base(d.b + 2) - 4, u = Math.min(1, d.t / .55); if (u < 1) { c.fillStyle = '#eaf8ff'; c.fillRect(X, Math.round(y0 + (y1 - y0) * u * u), 2, 3); } else { c.fillStyle = '#bfe6ff'; const k = Math.round((d.t - .55) * 14); c.fillRect(X - 2 - k, y1 - k, 1, 1); c.fillRect(X + 3 + k, y1 - k, 1, 1); } }
    for (const f of s.fly) { const u = clamp(f.t / f.secs, 0, 1), t = f.item, x0 = f.px + this.ox - t.w / 2, y0 = this.S0 - 8 - t.h, x1 = this.bx(f.b.i) + f.x, y1 = this.base(f.b.i) - t.h, X = x0 + (x1 - x0) * ease.io(u), Y = y0 + (y1 - y0) * u * u - Math.sin(u * Math.PI) * 5; c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 1; i < 4; i++) { const v = Math.max(0, u - i * .09); c.fillRect(Math.round(x0 + (x1 - x0) * ease.io(v) + t.w / 2), Math.round(y0 + (y1 - y0) * v * v - Math.sin(v * Math.PI) * 5 + t.h / 2), 2, 2); } goods(c, t.k, X, Y); }
    for (const f of this.vf) { const u = clamp(f.t / .4, 0, 1), t = KIND[f.k]; goods(c, f.k, f.x0 + (f.p.x + this.ox + f.p.dir * (6 + t.w / 2) - t.w / 2 - f.x0) * u, f.y0 + (this.S0 - 8 - t.h - f.y0) * u); }
  }
  draw(c) {
    const s = this.sim; this.room(c); this.aisle(c); c.fillStyle = INK; c.fillRect(0, this.S0 - 2, this.G.AW, 1); c.fillStyle = '#d8a868'; c.fillRect(0, this.S0 - 1, this.G.AW, 1); this.shelves(c); if (this.hold && s.hand && s.hand.up) { const [x, y] = this.at(), t = this.hold.t; c.fillStyle = 'rgba(20,10,30,.3)'; c.fillRect(Math.round(x - t.w / 2) + 2, Math.round(y + t.h / 2) + 2, t.w - 2, 2); goods(c, t.k, x - t.w / 2, y - t.h / 2); }
    const n = s.came >= s.n ? 2 : Math.min(2, Math.floor(s.came / s.n * 3)); this.front(c, info.title, s.over ? 3 : n, this.hint()); this.clock(c);
  }
  // how many more are coming, on the floor under the shelves
  clock(c) { const s = this.sim, cat = Math.floor(this.rm ? 0 : this.t * .8) % 2, X = this.F.left ? this.ox + 14 : this.G.AW - 44 - this.ox; spr(c, 'store', 'cat_cushion', X + 1, this.G.AH - 13); spr(c, 'store', 'cat_orange_sleep_' + cat, X - 2, this.G.AH - 33); const y = this.end + 12, left = s.n - s.came; text(c, left > 0 ? H('left').replace('{n}', left) : H('shut'), this.G.AW / 2, y, { px: 7.111, align: 'center', color: '#4a4358' }); }
}
// what's said on the card
export const closing = (R, o) => { const K = [R.wet > 2 ? 'card_wet' : null, 'card_' + (R.grade === 'S+' ? 'S' : R.grade), 'card_any'].filter(Boolean), q = stamp('putback', K, o); if (!q) return null; const id = q[0][0]; return { who: id, face: face(id === 'baek' ? 'hyunwoo' : id), text: (id === 'odell' ? 'Odell: ' : '') + q[0][1] }; };
