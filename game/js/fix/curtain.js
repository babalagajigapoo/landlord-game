// The changing curtain (Quill, 2026-12-24). Whenever somebody's clothes change while you can see them, a curtain on a ring comes up round
// them from the floor, closes, has a bad couple of seconds, and drops away with the new clothes on. The old clothes stay on till it has
// closed, and while it's closed the person isn't drawn at all: no outline, no shadow.
//
// It asks one question a frame about everybody in the house: is what they're about to be drawn in (natural) what they have on (p.on)?
// If not they go to the nearest bit of floor with room, change there, and carry on with whatever they were doing. So any new way of
// changing somebody's clothes gets the curtain by itself. The shower and the towel count as an outfit.
//
// The hard rule, mayCurtain(): never the real people, never in their houses or a house with kids, nobody under 18, and nobody we know
// nothing about. They're simply already changed when you look. No setting and no edition changes it.
import * as PMK from '../peoplemaker.js';
import * as FR from '../friendhouse.js';
import * as uk from '../uikit.js';
import { cast, tdef, tenantsIn } from '../game.js';
import { hasAnim } from '../sprites.js';
import * as CL from '../clouds.js';

export const RISE = .34, SHUT = 1.6, FALL = .3, ALL = RISE + SHUT + FALL;      // 2.24 seconds
export const TOP = 28, HALF = 10;                                             // how high the ring hangs, and half the cloth's width: the tallest and widest anybody is drawn is 23 and 8
export const GAGS = ['elbow', 'hop', 'sock', 'bump'], CLOTHS = ['ducks', 'stripes', 'tablecloth'];
const INK = '#2b2340', HELD = new Set(['held', 'fall', 'land', 'spawn']);
const WORN = ['body', 'skin', 'hair', 'hair_color', 'brows', 'eyes', 'face', 'beard', 'top', 'top_color', 'bottom', 'bottom_color', 'shoes', 'shoes_color', 'hat', 'hat_color', 'glasses', 'glasses_color', 'scarf', 'scarf_color', 'tattoo', 'extra', 'extra_color'];

// ---------------------------------------------------------------- who
export function mayCurtain(H, p) {
  try {
    if (!p || p.pet || p.voice) return false;
    const kept = id => H.real(id) || H.prot(id) || H.minor(id) || H.cleanP(id) || FR.dressed(H, id) || PMK.isMinor(id) || PMK.isProtected(id) || PMK.alwaysDressed(id) || !!(cast(id) || {}).child || (H.personRec(id) || {}).age < 18;
    if (H.people.some(q => q !== p && !q.me && !q.pet && !q.voice && kept(q.id))) return false;
    if (p.me) return !!H.home;
    if (H.home || H.clean() || tenantsIn(H.lotId).some(kept) || kept(p.id)) return false;
    return !!(tdef(p.id) || H.personRec(p.id) || (cast(p.id) || {}).name);
  } catch (e) { return false; }                                               // not sure: no curtain, already changed
}

// ---------------------------------------------------------------- what they have on
const useAct = (H, id) => { const s = id && H.spot(id); return s ? s.act : null; };
function inTowel(H, p) { return !!p.wet || (p.state === 'walk' ? useAct(H, p.target) : useAct(H, p.spot)) === 'shower'; }
const lookNow = (H, p) => (p.me ? H.look : H.lookOf(p.id)) || null;
const keyOf = look => (look ? JSON.stringify(WORN.map(k => look[k])) : '');
function natural(H, p) { const look = lookNow(H, p), o = p.on; return { towel: inTowel(H, p), look, key: o && o.look === look ? o.key : keyOf(look) }; }
const drawnFromSheet = (H, p) => !p.me && hasAnim(H.sprId(p) + '_idle');
const same = (H, p, n) => n.towel === p.on.towel && (n.towel || n.key === p.on.key || drawnFromSheet(H, p));

// ---------------------------------------------------------------- where: 'round' with floor all the way round it, 'flat' against the back wall, or nothing
export function roomFor(H, x, y) {
  const g = H.grid, [cx, cy] = g.cellOf(x, y); if (!g.free(x, y) || g.door[g.i(cx, cy)] >= 0) return null;
  if (y > H.bottom) return y - 4 > H.bottom + 5 && [-8, 8].every(d => g.free(x + d, y)) ? 'round' : null;                                    // the lawn
  const r = H.roomAt(x, y); if (x - HALF - 2 < r.x || x + HALF + 2 > r.x + r.w || y > r.y + r.h) return null;
  if (y - TOP - 3 >= r.y && y + 3 <= r.y + r.h && [-8, 8].every(d => g.free(x + d, y))) return 'round';
  return y - r.y - r.face <= 10 && y - TOP - 1 >= r.y - 3 ? 'flat' : null;
}
export function placeFor(H, p, x, y) {
  // not in the shower itself, not in a doorway, not on top of somebody, if there's anywhere else
  const inTub = (a, b) => H.plan.items.some(i => /^(shower|bathtub)/.test(i.k) && a + HALF > i.x && a - HALF < i.x + i.w && b < i.y + i.h + 4), inDoor = (a, b) => H.doors.some(d => d.v ? Math.abs(a - d.x) < 14 && b > d.y0 - 4 && b < d.y1 + 4 : Math.abs(a - d.x) < 17 && Math.abs(b - d.y) < 44);
  const g = H.grid, out = y > H.bottom, home = H.roomAt(x, y), L = [], others = H.people.filter(q => q !== p && !q.hidden && !q.voice && q.state !== 'walk' && q.state !== 'held');
  for (let cy = 0; cy < g.H; cy++) for (let cx = 0; cx < g.W; cx++) {
    if (!g.walk[g.i(cx, cy)]) continue; const [a, b] = g.center(cx, cy), d = Math.hypot(a - x, b - y); if (d > 150 || (b > H.bottom) !== out) continue;
    const k = roomFor(H, a, b); if (!k) continue;
    L.push({ x: a, y: b, k, s: d + (k === 'flat' ? 12 : 0) + (!out && H.roomAt(a, b) !== home ? 60 : 0) + (!out && inTub(a, b) ? 70 : 0) + (!out && inDoor(a, b) ? 14 : 0) + (others.some(q => Math.abs(q.x - a) < 17 && Math.abs(q.y - b) < 9) ? 40 : 0) });
  }
  L.sort((a, b) => a.s - b.s);
  const [fx, fy] = H.clampIn(p.x, p.y); return L.slice(0, 12).find(c => Math.hypot(c.x - fx, c.y - fy) < 5 || g.path(fx, fy, c.x, c.y)) || null;
}

// ---------------------------------------------------------------- the change: go there, change, go back to it
const order = p => ({ state: p.state, path: p.path, target: p.target, spot: p.spot, after: p.after, speed: p.speed, timer: p.timer, forceT: p.forceT, anim: p.anim, animEnd: p.animEnd, x: p.x, y: p.y });
const COPY = ['state', 'target', 'spot', 'after', 'speed', 'timer', 'forceT', 'anim', 'animEnd'];
let lastGag = -1, lastCloth = -1, mine = null;                                // mine: what you had on when you went to the mirror
const other = (n, last) => (last + 1 + Math.floor(Math.random() * (n - 1))) % n;
function make(H, p, n) {
  const at = p.state === 'walk' && useAct(H, p.target) === 'shower' ? H.spot(p.target) : p, c = placeFor(H, p, at.x, at.y);
  if (!c) { p.noRoom = true; if (n.towel) { p.state = 'act'; p.path = []; p.spot = p.target = null; p.after = null; p.timer = 6; } return; }                    // nowhere at all: the way they are till you've gone (and no shower while you watch)
  p.noRoom = false; const D = p.chg = { ph: 'go', c, to: n, was: order(p), t: 0, say: [], gag: null, tries: 0 };
  p.anim = null; p.after = null; p.pointAt = null; p.ease = null; p.hz = 0;
  if (Math.hypot(c.x - p.x, c.y - p.y) < 1) return shut(H, p);
  go(H, p, c.x, c.y, p.on.towel ? 52 : p.me ? 40 : 32);
  p.target = D.was.state === 'walk' ? D.was.target : D.was.spot;              // nobody else takes the shower meanwhile
}
function go(H, p, x, y, speed) { p.path = p.chg.path = H.route(p.x, p.y, x, y); p.state = 'walk'; p.spot = null; p.speed = speed; }
function shut(H, p) {
  const D = p.chg, g = H.grid; D.ph = 'curtain'; D.t = 0; p.state = 'curtain'; p.path = []; p.dir = 'down'; p.actT = 0; p.bitSlide = null;
  let k = D.want != null ? D.want : other(GAGS.length, lastGag); D.side = Math.random() < .5 ? 1 : -1;
  if (GAGS[k] === 'sock') { const ok = s => g.free(p.x + s * 17, p.y + 1); if (!ok(D.side)) D.side = -D.side; if (!ok(D.side)) k = 0; }      // somewhere for it to land
  D.gag = GAGS[k]; lastGag = k; lastCloth = D.cloth0 != null ? D.cloth0 : other(CLOTHS.length, lastCloth); D.cloth = CLOTHS[lastCloth]; D.kind = D.c.k;
  if (H.home || H.isClose()) try { uk.sfx('curtain_rustle', { vol: .5 }); } catch (e) {}
}
function dressedNow(H, p) { p.on = natural(H, p); }
// the first time you see somebody they're already in it. Only the one whose house a date's at (match.js) gets caught still getting ready
function firstLook(H, p) { dressedNow(H, p); const M = H.mm, L = M && M.h === p && M.d && !M.d.step && H.looks && H.looks[p.id]; if (L && L !== p.on.look) p.on = { towel: false, look: L, key: keyOf(L) }; }
// it's down: back to what they were doing
function done(H, p) {
  const D = p.chg, W = D.was; D.ph = 'back'; p.on = D.to; H.addFx('dust', p.x, p.y - 1);
  for (const a of D.say) H.say(p, ...a); D.say = [];
  if (W.state === 'walk') {
    const L = W.path || [], z = L[L.length - 1]; p.chg = null; for (const k of COPY) p[k] = W[k];
    p.path = !z ? [] : H.grid.free(...z) || L.length < 2 ? H.route(p.x, p.y, z[0], z[1]) : H.route(p.x, p.y, ...L[L.length - 2]).concat([z]);
    if (p.on.towel && !p.me) p.speed = 52; return;
  }
  if (W.spot && Math.hypot(W.x - p.x, W.y - p.y) > 1) { go(H, p, W.x, W.y, p.on.towel ? 52 : 32); p.target = W.spot; return; }
  back(H, p);
}
function back(H, p) { const W = p.chg.was; p.chg = null; for (const k of COPY) p[k] = W[k]; p.path = []; p.actT = 0; if (W.spot) { p.x = W.x; p.y = W.y; } }
// something took them away in the middle: whatever it is wins, and they're in the new clothes
function cut(p) { const D = p.chg; p.chg = null; if (D && D.ph === 'curtain') { p.on = D.to; p.fell = { x: D.c.x, y: D.c.y, t: 0, D }; } }

export function step(H, dt) {
  for (const p of H.people) {
    if (p.pet || p.voice) continue;
    if (p.fell && (p.fell.t += dt) > FALL) p.fell = null;
    if (!p.on || p.hidden) { if (p.state === 'curtain') p.state = 'act'; p.chg = null; if (!p.on && !p.hidden) firstLook(H, p); else if (!p.me) dressedNow(H, p); continue; }
    if (HELD.has(p.state)) { if (p.chg) cut(p); continue; }
    let D = p.chg;
    p.may = mayCurtain(H, p); if (!p.may) { if (D) { if (D.ph === 'curtain') p.state = 'act'; p.chg = null; if (D.ph !== 'back') { for (const k of COPY) p[k] = D.was[k]; p.path = D.was.path || []; } } dressedNow(H, p); continue; }
    if (D && D.ph === 'curtain') {
      if (Math.abs(p.x - D.c.x) > 2.5 || Math.abs(p.y - D.c.y) > 2.5) { if (p.state === 'curtain') p.state = 'act'; cut(p); continue; }
      if (p.state !== 'curtain') { D.was = order(p); p.state = 'curtain'; p.path = []; p.spot = null; p.after = null; const n = natural(H, Object.assign({}, p, { state: D.was.state, spot: D.was.spot, target: D.was.target })); if (!n.towel || p.wet) D.to = n; }      // told to do something meanwhile: that comes next
      D.t += dt; p.ease = null; if (D.t >= ALL) done(H, p); continue;
    }
    if (D) { D.t += dt; if (p.state === 'walk' && p.path === D.path && D.t < 14) continue; p.chg = null; if (p.me) p.speed = D.was.speed; if (p.state === 'walk' && p.path === D.path) { for (const k of COPY) p[k] = D.was[k]; p.path = D.was.path || []; if (D.ph === 'go') dressedNow(H, p); continue; } }
    const n = natural(H, p); if (same(H, p, n)) { p.on = n; continue; }
    if (CL.playing()) continue;                                                  // not behind the clouds
    if (!(p.noRoom && H.t < p.noAt)) { p.noAt = H.t + 5; make(H, p, n); }
  }
}

// ---------------------------------------------------------------- the cloth: 1 px of it is 1 px of the furniture
const DUCK = ['..YY..', '..YYO.', 'YYYYY.', '.YYYY.'], PAL = {
  ducks: ['#bfe8f4', '#9fd0e4', '#7fb4cf'], stripes: ['#fff3dc', '#e8d3b4', '#c9ae92'], tablecloth: ['#fffaf0', '#e6d9d2', '#c9b6b8'] };
const SW = 21, SH = 34, tex = {};
function shade(c, k) { return c.map(v => Math.round(v * k)); }
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function texOf(n) {
  if (tex[n]) return tex[n]; const T = []; const base = rgb(PAL[n][0]);
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    let c = base;
    if (n === 'ducks') { const row = Math.floor(y / 7), dx = (x + (row % 2) * 5 + 40) % 10, ch = (DUCK[y % 7 - 1] || '')[dx - 1]; if (ch === 'Y') c = rgb('#ffcf33'); else if (ch === 'O') c = rgb('#f07f2c'); }
    else if (n === 'stripes') { if (Math.floor((x + 1) / 3) % 2) c = rgb('#e2604a'); }
    else { const a = Math.floor(x / 3) % 2, b = Math.floor(y / 3) % 2; c = a && b ? rgb('#cf3b46') : a || b ? rgb('#ef9c9c') : base; }
    T.push(c);
  }
  return (tex[n] = T);
}
const BW = 56, BH = 64, OX = 28, OY = 56; let buf = null, bctx = null, img = null;
const bell = (a, b, w) => Math.exp(-((a - b) * (a - b)) / (2 * w * w));
const ease = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const pulse = (u, a, b) => (u < a || u > b ? 0 : Math.sin((u - a) / (b - a) * Math.PI));
// how it hangs at time t: h the ring's height, dx and hz the whole thing moved, tilt of the ring, how far each side is poked out at height z
export function pose(D, t) {
  const u = t - RISE, s = D.side || 1, still = uk.still(), o = { h: TOP, dx: 0, hz: 0, tilt: 0, push: () => 0, sway: 0, open: false, u };
  if (u < 0) { o.h = Math.round(TOP * ease(t / RISE)); o.open = true; }
  else if (u >= SHUT) { const k = (u - SHUT) / FALL; o.h = Math.max(0, Math.round(TOP * (1 - k * k * 1.15))); o.open = true; }
  if (o.open || still) return o;
  const q = Math.min(1, u / .12, (SHUT - u) / .12), wig = [[7, 1.3, 0], [18, 1.2, 2.6]];
  let P = (side, z) => q * wig.reduce((a, [m, k, f]) => a + k * Math.max(0, Math.sin(u * 13 + f + (side > 0 ? 0 : 2.4))) * bell(z, m + 3 * Math.sin(u * 5 + f), 3.4), 0);
  o.sway = q * Math.sin(u * 9) * .7;
  if (D.gag === 'elbow') { const E = [[.2, .52, s, 13, 5], [.6, .9, -s, 17, 4.4], [1, 1.36, s, 7, 5.4]], P0 = P; P = (side, z) => P0(side, z) + E.reduce((a, [t0, t1, sd, m, k]) => a + (sd === side ? k * Math.min(1, pulse(u, t0, t1) * 1.5) * Math.max(0, 1 - Math.abs(z - m) / 4.2) : 0), 0); }
  if (D.gag === 'hop') { const J = [[.3, .52, 0, 3], [1.02, 1.24, 3, 0]]; for (const [a, b, x0, x1] of J) if (u >= a) { o.dx = s * Math.round(x0 + (x1 - x0) * Math.min(1, (u - a) / (b - a))); o.hz += Math.round(pulse(u, a, b) * 4); } if ([.52, 1.24].some(a => u > a && u < a + .1)) o.h = TOP - 1; }
  if (D.gag === 'bump') { const E = [[.28, s, 4], [.78, -s, 5]], P0 = P; for (const [a, sd, k] of E) if (u > a) { const v = u - a; o.tilt += -sd * k * Math.exp(-v * 5) * Math.cos(v * 24); } P = (side, z) => P0(side, z) + E.reduce((a, [t0, sd]) => a + (sd === side ? 3 * pulse(u, t0 - .08, t0 + .16) * bell(z, 24, 1.8) : 0), 0); }
  o.push = P; return o;
}
// the picture of it. back: what's behind the person (the far rim); otherwise everything in front of them
export function paint(ctx, X, Y, D, t, back) {
  if (!buf) { buf = document.createElement('canvas'); buf.width = BW; buf.height = BH; bctx = buf.getContext('2d'); img = bctx.createImageData(BW, BH); }
  const o = pose(D, t), T = texOf(D.cloth), pal = PAL[D.cloth], d = img.data, flat = D.kind === 'flat', depth = flat ? 0 : 3; d.fill(0);
  const px = (x, y, c, a = 255) => { x = Math.round(x) + OX; y = Math.round(y) + OY; if (x < 0 || y < 0 || x >= BW || y >= BH) return; const i = (y * BW + x) * 4; if (typeof c === 'string') c = rgb(c); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; };
  const curve = x => Math.round(depth * Math.sqrt(Math.max(0, 1 - (x / (HALF + .6)) ** 2))), tl = x => Math.round(o.tilt * x / HALF), rim = -o.h - o.hz, dark = shade(rgb(pal[2]), .62);
  const small = t < .06 ? 6 : t > ALL - .06 ? 7 : HALF;                       // the ring opens up on the floor first, and is the last to go
  if (back) {
    if (!flat) for (let x = -small; x <= small; x++) { const y0 = rim + tl(x), c = Math.round(depth * Math.sqrt(1 - (x / (small + .6)) ** 2)); if (o.h > 3) for (let y = y0 - c + 1; y <= y0 + c; y++) px(o.dx + x, y, (x + 20) % 4 ? dark : shade(dark, .84)); px(o.dx + x, y0 - c - 1, INK); px(o.dx + x, y0 - c, '#a9a4b8'); }
  } else {
    const H0 = o.h, bot = -o.hz;
    for (let v = 0; v <= H0; v++) {                                           // v: rows down from the ring
      const z = H0 - v, l = Math.round(o.push(-1, z)), r = Math.round(o.push(1, z)), sw = v > H0 * .25 && v < H0 * .85 ? Math.round(o.sway) : 0, x0 = -HALF - l + sw, x1 = HALF + r + sw;
      for (let x = x0; x <= x1; x++) {
        const f = (x - x0) / (x1 - x0), cx = Math.max(-HALF, Math.min(HALF, Math.round(f * 2 * HALF) - HALF)), c = curve(Math.max(1 - HALF, Math.min(HALF - 1, cx))), y = rim + v + c + Math.round(tl(cx) * (1 - v / Math.max(1, H0))), tx = cx + HALF;
        const edge = x === x0 || x === x1, col = T[Math.min(SH - 1, v) * SW + tx], fd = (tx + 20 + (o.open ? 0 : Math.round(Math.sin(o.u * 7) * .8))) % 5, k = fd === 0 ? .84 : fd === 1 ? .93 : 1;
        const ink = edge || v === H0 ? INK : v === H0 - 1 && D.cloth === 'tablecloth' ? (tx % 3 ? '#ffffff' : '#e6d9d2') : v === H0 - 1 ? shade(col, .78) : shade(col, k * (f < .1 || f > .9 ? .88 : 1));
        px(o.dx + x, y, ink); if (v < H0) px(o.dx + x, y + 1, ink);               // (and the row under it, so a crease never leaves a hole)
      }
    }
    for (let y = 1; y < BH - 1; y++) for (let x = 1; x < BW - 1; x++) { const i = (y * BW + x) * 4; if (d[i + 3]) continue; const a = i - 4, b = i + 4, u = i - BW * 4, v = i + BW * 4; if (d[a + 3] && (d[b + 3] || d[b + 7]) && d[u + 3] && d[v + 3] || d[b + 3] && d[a - 1] && d[u + 3] && d[v + 3]) { d[i] = d[u]; d[i + 1] = d[u + 1]; d[i + 2] = d[u + 2]; d[i + 3] = 255; } }      // a pinhole where the elbow bends it
    const R = flat ? HALF + 2 : small;
    for (let x = -R; x <= R; x++) { const c = flat ? 0 : Math.round(depth * Math.sqrt(1 - (x / (small + .6)) ** 2)), y = rim + tl(x) + c; px(o.dx + x, y - 1, flat ? INK : (x + 20) % 4 === 2 ? '#ffffff' : '#d9d5e4'); px(o.dx + x, y, flat ? '#d9d5e4' : '#8d879f'); px(o.dx + x, y + 1, INK); }
    if (flat) for (const s of [-1, 1]) for (const [a, b, c] of [[0, -1, INK], [0, 0, '#f0c648'], [0, 1, INK], [1, 0, INK]]) px(o.dx + s * (R + 1 + a), rim + tl(s * R) + b, c); else for (const s of [-1, 1]) px(o.dx + s * (small + 1), rim + tl(s * small), INK);
    if (D.cloth === 'tablecloth' && H0 > 6) for (const x of [-6, 0, 6]) { const y = rim + tl(x) + curve(x); for (let k = -2; k < 3; k++) px(o.dx + x, y + k, k < 0 ? '#e2b06a' : '#c48b48'); }      // held up with clothespins
    if (D.gag === 'sock') sock(px, D, o.u); if (D.gag === 'bump') for (const [a, s] of [[.28, D.side], [.78, -D.side]]) if (o.u > a && o.u < a + .22) { const x = s * (HALF + 5), y = -TOP - 2; for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) px(x + i, y + j, i || j ? '#ffd23e' : '#ffffff'); }
  }
  bctx.putImageData(img, 0, 0); ctx.drawImage(buf, Math.round(X) - OX, Math.round(Y) - OY);
}
// a sock comes over the top, lands, has a moment, and gets pulled back in under the hem
const SOCK = [['.ooo.', '.osso', '.osso', 'orsso', 'osso.', '.oo..'], ['.ooooo', 'ossrso', 'osoooo', '.o....'], ['oo.ooo', 'osssrs', '.oooso', '....o.']];
function sock(px, D, u) {
  const s = D.side; if (u < .42 || u > 1.5) return; let x, y, f = 1, k;
  if (u < .92) { k = (u - .42) / .5; x = 4 + 13 * k; y = -TOP - 2 + (TOP + 1) * k * k - 15 * Math.sin(k * Math.PI) * (1 - k * .4); f = Math.floor(u * 16) % 3; }
  else if (u < 1.22) { x = 17; y = u < 1 ? -2 : -1; } else { k = (u - 1.22) / .26; x = 17 - 9 * k; y = -1; }
  const c = { o: INK, s: '#f4f1ea', r: '#e2604a' }, L = SOCK[f], w = 6;
  L.forEach((row, j) => [...row].forEach((ch, i) => { const X = s * Math.round(x) + (s > 0 ? i - 3 : 3 - i); if (c[ch] && (u < .92 || s * X > HALF)) px(X, Math.round(y) - (L.length - 1) + j + 1, c[ch]); }));
}

// ---------------------------------------------------------------- into the house view
export function install(HV) {
  const P = HV.prototype, wrap = (k, f) => { const o = P[k]; P[k] = function (...a) { return f.call(this, o, a); }; };
  wrap('update', function (o, a) { const r = o.apply(this, a); if (this.lotId) try { step(this, a[0]); } catch (e) { console.error('curtain', e); } return r; });
  wrap('arrive', function (o, a) {
    const p = a[0], D = p.chg; if (!D || p.path !== D.path) return o.apply(this, a);
    if (D.ph === 'go') { p.x = D.c.x; p.y = D.c.y; return shut(this, p); } if (D.ph === 'back') return back(this, p); return o.apply(this, a);
  });
  // back from the mirror in something new: they come back in what they had on
  wrap('openHome', function (o, a) { const was = mine; mine = null; const r = o.apply(this, a), p = this.me; if (p && a[1] && a[1].at === 'mirror' && was) p.on = was; return r; });
  wrap('useSpot', function (o, a) { if (a[0].use === 'mirror' && this.me && this.me.on) mine = this.me.on; return o.apply(this, a); });
  // picked up in the middle: the curtain drops where it was, and they come up dressed
  wrap('lift', function (o, a) {
    const p = a[0], D = p && p.chg;
    if (D && !p.pet) { if (D.ph === 'curtain') { p.state = 'act'; p.spot = null; p.wet = 0; cut(p); dressedNow(this, p); } p.chg = null; }
    return o.apply(this, a);
  });
  wrap('say', function (o, a) { const D = a[0] && a[0].chg; if (D && D.ph === 'curtain') { D.say.push(a.slice(1)); return; } return o.apply(this, a); });
  wrap('lookOf', function (o, a) { const L = this._asLook; return L && L.id === a[0] ? L.look : o.apply(this, a); });
  // drawn in what they have on, whatever the house thinks they should be wearing
  const as = (H, p, ctx, o, still) => {
    const on = p.on, was = { state: p.state, spot: p.spot, wet: p.wet, bit: p.bit, anim: p.anim, bubble: p.bubble, shiver: p.shiver, hz: p.hz, look: H.look };
    try {
      if (still) Object.assign(p, { state: 'act', spot: null, bit: null, anim: null, bubble: null, hz: 0 });
      if (on.towel) { p.wet = 1; p.bit = null; } else { p.wet = 0; if (p.me) H.look = on.look; else H._asLook = { id: p.id, look: on.look }; if (inTowel(H, p)) p.spot = null; }
      o.call(H, ctx, p);
    } finally { H.look = was.look; H._asLook = null; delete was.look; if (!still) { delete was.shiver; } Object.assign(p, was); }
  };
  wrap('drawPerson', function (o, a) {
    const [ctx, p] = a, D = p.chg; if (p.hidden || !p.on || !p.may) return o.apply(this, a);
    if (p.fell) { const F = p.fell; paint(ctx, F.x, F.y, F.D, RISE + SHUT + F.t, true); paint(ctx, F.x, F.y, F.D, RISE + SHUT + F.t, false); }
    if (!D || D.ph !== 'curtain') { if (HELD.has(p.state) && !p.on.towel) return o.apply(this, a); return (p.on.towel ? !p.wet && (p.state === 'walk' || !inTowel(this, p)) : inTowel(this, p) || lookNow(this, p) !== p.on.look) ? as(this, p, ctx, o, false) : o.apply(this, a); }
    const q = pose(D, D.t); paint(ctx, p.x, p.y, D, D.t, true);
    if (q.open) { const on = p.on; if (D.t > RISE) p.on = D.to; as(this, p, ctx, o, true); p.on = on; }
    paint(ctx, p.x, p.y, D, D.t, false);
    p.seatUp = 9; p.hit = [p.x - HALF - 1, p.y - TOP - 2, p.x + HALF + 1, p.y + 2];                                                                        // words and moods go above the ring
  });
}
