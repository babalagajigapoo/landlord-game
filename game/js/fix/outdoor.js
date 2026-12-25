// The outside jobs in the game (round 4, batch 4, Kip): Gutters, Fence and Shingles as they're played from a house.
// The games are Sawyer's and aren't changed; this wraps them from outside, the way ui_fix.js withWood does for Lay a Floor.
//   small: a repair card, one short step (Gutters: one stretch, three hooks. Fence: two posts. Shingles: one row)
//   warm:  an ice dam (Gutters with warm water: steam off the hose, icicles that melt as it runs, snow on the ground)
//   winter: no tomato plant in the gutter
//   dry:   nobody gets dripped on (the Baileys', and anywhere nobody's in the window)
//   bear:  Bear sits behind the finished fence (the Baileys')
// Who's watching comes in as the game's own "sprite" option; NOBODY draws no one (everybody's out for the day).
import { sheet, spr } from './frame.js';
import { GROUND } from './fence_sim.js';
import { WIDE, PITCH } from './shingles_sim.js';
export const NOBODY = '_nobody';

// Fence, a repair card: two posts, from the grounds of the level you're at
const TWO = [['soft', 'clay'], ['clay', 'soft'], ['rock', 'clay']];

export function wrap(GM, game, o = {}) {
  const S0 = GM.Sim, V0 = GM.View;
  class Sim extends S0 {
    constructor(a) { super(a); if (o.small) small(this, game, GM); }
    build(k) { super.build(k); if (o.winter && game === 'gutters') this.tomato = null; }
  }
  class View extends V0 {
    constructor(sim, F) { super(sim, F); if (o.dry) this.dry = true; }
    // the bar along the top reads the game's own title while it draws, so an ice dam says "Ice dam" there too
    draw(c0) {
      const I = GM.info, t0 = I && I.title, t1 = o.info && o.info.title;
      if (!t1 || !I) return super.draw(c0);
      I.title = t1; try { return super.draw(c0); } finally { I.title = t0; }
    }
  }
  if (game === 'gutters' && o.warm) {
    View.prototype.hoses = function (c, t) { V0.prototype.hoses.call(this, c, t); ice(this, c, t); };
  }
  if (game === 'fence' && o.bear) {
    View.prototype.person = function (c, y) { V0.prototype.person.call(this, c, y); if (this.sim.phase !== 'work') bear(this, c, y); };
  }
  const info = o.info ? Object.assign({}, GM.info, o.info) : GM.info;
  const load = async () => { const r = await GM.load(); if (o.bear) await sheet('pets', 'assets/sprites/pets'); return r; };
  return Object.assign({}, GM, { Sim, View, info, load });
}

// the short round of a repair card. Everything the game has already worked out stays; only the size changes
function small(s, game, GM) {
  if (game === 'gutters') {
    // the first time ever it's the game's own first stretch (three hooks, the middle one sags); after that three hooks, one rusted from level 1
    s.L = s.first ? [s.L[0]] : [{ n: 3, rust: s.level > 0 ? 1 : 0 }]; s.sides = 1; s.ts = s.r() < .8 ? 0 : 9; s.build(0);
  } else if (game === 'fence') {
    if (s.first) return;      // the first time is two soft posts already
    const G = GROUND, K = s.r.mix(TWO[s.level].slice());
    s.P = K.map((g, i) => ({ i, g, up: s.r.span(...G[g].up), go: s.r.span(...G[g].go), n: 0, last: null, res: null, drop: s.slope * (i - (K.length - 1) / 2) })); for (const p of s.P) p.up0 = p.up; s.i = 0;
  } else if (game === 'shingles') {
    if (s.first) return;      // the first time is one row already
    const n0 = s.N, each = (s.time - 2) / Math.max(1, n0), W = WIDE, PI = PITCH;
    s.rows = [s.rows[0]]; s.S = []; [...s.rows[0]].forEach((k, x) => { if (k === '#') s.S.push({ i: s.S.length, r: 0, c: x, x: x * W + W / 2, y: -PI / 2, st: 0, up: 0, tune: s.r.int(0, 2) }); });
    s.stack += s.S.length - n0; s.N = s.S.length; s.time = s.N * each + 2;
  }
}

// an ice dam: snow on the ground and on the eave, icicles under the gutter that shrink as the warm water runs, and steam off the hose
function ice(v, c, t) {
  const s = v.sim, W = Math.ceil(v.G.AW), H = Math.ceil(v.G.AH), g = v.ground, melt = Math.min(1, (s.gone || 0) / 260);
  c.fillStyle = '#eef3fa'; c.fillRect(0, g + 1, W, H - g); c.fillStyle = '#d6e0ee'; for (let i = 0; i < 14; i++) c.fillRect((i * 41 + 9) % W, g + 5 + (i * 11) % 14, 4, 1);
  c.fillStyle = '#f4f8fd'; c.fillRect(0, v.eave - 15, W, 3); c.fillStyle = '#dbe5f2'; c.fillRect(0, v.eave - 12, W, 1);
  for (let u = 6; u < s.wide - 4; u += 7) {
    if (Math.abs(u - s.px) < 8) continue; const k = ((u * 37) % 11) / 11, L = Math.round((3 + k * 7) * (1 - melt)); if (L < 1) continue;
    const x = Math.round(v.X(u)), y = Math.round(v.y0 + s.bare(u)) + 5; c.fillStyle = '#cfe6f7'; c.fillRect(x, y, 2, L); c.fillStyle = '#ffffff'; c.fillRect(x, y, 1, Math.max(1, L - 1));
  }
  if (!s.hose) return;
  const ends = s.mid ? [7, s.wide - 7] : [7];
  // warm water steams where it lands and along the top of it
  for (const u of ends) { const x = v.X(u), y = v.y0 + s.bare(u) - 6; for (let j = 0; j < 4; j++) { const p = v.rm ? .2 + j * .2 : ((t * .6 + j / 4) % 1), a = .9 * (1 - p), px = Math.round(x - 3 + Math.sin((p + j) * 5) * 3 + (j % 2 ? 4 : -4)), py = Math.round(y - p * 22);
    c.fillStyle = `rgba(214,226,240,${a.toFixed(2)})`; c.fillRect(px - 1, py + 1, 7, 3); c.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`; c.fillRect(px, py, 5, 3); } }
}

// Bear behind the finished fence, sitting next to Dez. He doesn't go past it, but only because he doesn't want to
function bear(v, c, y) {
  const x = v.spot() + v.f * 26, k = v.rm ? 0 : Math.floor(v.t * 2) % 2;
  spr(c, 'pets', 'bear_sit_' + k, Math.round(x - 16), Math.round(y - 23), { flip: v.f < 0 });
}
