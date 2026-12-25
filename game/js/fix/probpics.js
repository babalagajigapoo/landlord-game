// The eleven new problems' pictures (Kip, 2026-12-23; Mabel's art: assets/fix/problems13.png + .json, her rules in its "place" and "free_wall").
// A picture shows only while its problem is open, at the problem's stage (1, 2, 3), and is gone once it's fixed. The "!" sits on the
// picture and a tap on it (at least 44 px on screen) opens the card. With reduced motion each stage shows its first frame, still.
// Inside a house:
//   alarm_chirp, leaky_ducts, no_heat, mice   on the nearest free piece of back wall in the stand-in spot's room (free_wall),
//                                             drawn right after the wall, so furniture and wall things stay in front of them
//   dish_suds, frozen_pipe                    over the sink cabinet (only the frozen pipe when both are open)
//   washer_drain                              on the floor beside the spot
//   roaches                                   at the foot of the stove (or the sink)
//   wasp_nest                                 outside, off the front wall just past the front door
// These go over the furniture they belong to and under the people. The old broken look at the stand-in spot (a dripping shower,
// a sticky front door...) doesn't show for these eleven: houseview.brokenUses() leaves them out.
// On the map: garage_door over the garage door, chimney_loose on the stack (and a brick in front at stages 2 and 3), in every
// neighborhood and season, on whichever look the house shows (map_spots.own / map_spots.looks, from Kip's p13/spots_kip.py + looks_spots2.py).
// Each placement is worked out once per house and set of open problems (H._pp), not every frame. The pictures load the first time
// one of the eleven is open.
import { D, S, problemsAt, lot } from '../game.js';
import { drawFx } from '../sprites.js';
import { still } from '../uikit.js';
import * as LK from './looks.js';

export const ELEVEN = new Set(['alarm_chirp', 'leaky_ducts', 'no_heat', 'mice', 'dish_suds', 'frozen_pipe', 'washer_drain', 'roaches', 'wasp_nest', 'garage_door', 'chimney_loose']);
const WALLP = ['alarm_chirp', 'leaky_ducts', 'no_heat', 'mice'];   // placed in this order: each keeps clear of the ones before
const MAPP = new Set(['garage_door', 'chimney_loose']);
let A = null, asked = false;
export function load() {
  if (asked || typeof fetch === 'undefined') return; asked = true;
  const i = new Image();
  Promise.all([fetch('assets/fix/problems13.json').then(r => r.ok ? r.json() : null).catch(() => null), new Promise(res => { i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/fix/problems13.png'; })])
    .then(([j, img]) => { if (j && img) A = { j, img }; });
}
export const ready = () => !!A;
const need = () => { if (!asked && (S.problems || []).some(p => ELEVEN.has(p.type))) load(); return !!A; };
const open = id => problemsAt(id).filter(p => ELEVEN.has(p.type));
// the frame on now: stage 1-3; reduced motion = the first frame
function frame(name, stage, t) {
  const an = A.j.anims[name + '_s' + Math.max(1, Math.min(3, stage || 1))]; if (!an) return null;
  const f = still() ? an.frames[0] : an.frames[Math.floor(t * (an.fps || 4)) % an.frames.length];
  return A.j.frames[f] || null;
}
const size = name => { const r = A.j.frames[name + '_s1_0']; return r ? [r[2], r[3]] : [0, 0]; };
const hit = (a, b) => { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h : 0; };

// ---------------------------------------------------------------- inside a house
// free_wall: slide the piece's box along the room's back wall face, nearest the spot first; the first x that touches nothing wins
function freeWall(H, type, sp, r, placed) {
  const P = A.j.free_wall.pieces[type], face = r.face || 28, [w, h] = P.need, off = P.off;
  const by = typeof P.box_y === 'number' ? P.box_y : face - +String(P.box_y).replace(/[^0-9]/g, '');
  const gy = r.y + by, block = [];
  for (const d of H.doors) {
    if (!d.v && d.Lo === r) block.push([d.x0 - 3, r.y - 2, d.x1 - d.x0 + 6, face + 6, true]);   // a doorway with its frame, +1 px
    if (d.v && (d.L === r || d.R === r)) block.push([d.x - 3, d.y0 - 12, 11, d.y1 - d.y0 + 18, true]);
  }
  for (const it of H.plan.items) {
    if (it.room !== r && !(it.x < r.x + r.w && it.x + it.w > r.x && it.y < r.y + face + 2 && it.y + it.h > r.y)) continue;
    if (/window/.test(it.k)) { block.push([it.x - 3, it.y - 3, it.w + 6, it.h + 6, true]); continue; }   // windows, with the curtain rod
    if (it.layer === 'floor') continue;
    const top = it.k === 'couch' ? it.y - 4 : it.y - 1;   // couch backs, headboards and anything reaching up into the wall
    block.push([it.x - 1, top, it.w + 2, it.y + it.h - top, false]);
  }
  for (const b of placed) block.push(b.concat(false));
  const xs = []; for (let x = r.x; x <= r.x + r.w - w; x++) xs.push(x);
  xs.sort((a, b) => Math.abs(a + w / 2 - sp.x) - Math.abs(b + w / 2 - sp.x) || a - b);
  let best = null;
  for (const x of xs) {
    const box = [x, gy, w, h]; let cover = 0, hard = false;
    for (const b of block) { const a = hit(box, b); if (a && b[4]) { hard = true; break; } cover += a; }
    if (hard) continue;
    if (!cover) return { x: x - off[0], y: gy - off[1], box, how: 'free' };
    if (!best || cover < best.cover) best = { cover, x, box };
  }
  if (best) return { x: best.x - off[0], y: gy - off[1], box: best.box, how: 'least covered' };
  return null;
}
// the old spot in place.<type>.rule, when every x touches a door or window
function oldSpot(type, sp, r) {
  const face = r.face || 28;
  return { alarm_chirp: [sp.x - 5, r.y + 1], no_heat: [sp.x + 10, r.y + face - 12], leaky_ducts: [sp.x - 20, r.y + 3], mice: [sp.x + 14, r.y + face - 10] }[type];
}
const itemOf = (H, sp, test) => {
  if (sp && sp.item && test(sp.item.k)) return sp.item;
  const rid = sp && sp.room, all = H.plan.items.filter(it => test(it.k));
  return all.find(it => it.room && it.room.id === rid) || all[0] || null;
};
const isSink = k => k === 'counter_sink' || (/sink/.test(k) && !/bath/.test(k));
const isStove = k => /stove/.test(k);
// every open picture in this house: {pr, type, name, x, y, w, h, wall, sort}; worked out once per house and set of open problems
export function placed(H) {
  if (!need() || !H || !H.plan || !H.lotId || H.home) return [];
  const ps = open(H.lotId), sig = H.lotId + '|' + ps.map(p => p.id + ':' + p.type).join(',') + '|' + H.spots.length;
  if (H._pp && H._pp.plan === H.plan && H._pp.sig === sig) return H._pp.out;
  const out = [], walls = {}, has = t => ps.some(p => p.type === t);
  const spotOf = pr => { const def = D.game.problems[pr.type]; return def && H.brokenSpot(H.useFor(def)); };
  for (const type of WALLP) for (const pr of ps.filter(p => p.type === type)) {
    const sp = spotOf(pr), r = sp && H.byRoom[sp.room]; if (!r || r.out) continue;
    const [w, h] = size(type), mine = walls[r.id] || (walls[r.id] = []);
    let f = freeWall(H, type, sp, r, mine);
    if (!f) { const o = oldSpot(type, sp, r); f = { x: o[0], y: o[1], box: [o[0], o[1], w, h], how: 'old spot' }; }
    mine.push(f.box); out.push({ pr, type, name: type, x: Math.round(f.x), y: Math.round(f.y), w, h, wall: true, how: f.how, room: r.id });
  }
  for (const pr of ps) {
    const t = pr.type, sp = spotOf(pr); if (WALLP.includes(t) || MAPP.has(t)) continue;
    const [w, h] = size(t); let x = null, y = null, sort = null;
    if (t === 'dish_suds' || t === 'frozen_pipe') {
      if (t === 'dish_suds' && has('frozen_pipe')) continue;   // the open doors and the frosted pipe win
      const it = itemOf(H, sp, isSink); if (!it) continue;
      x = t === 'dish_suds' ? it.x - 4 : it.x - 1; y = t === 'dish_suds' ? it.y + 2 : it.y + 6; sort = it.sort + 0.25;
    } else if (t === 'washer_drain') {
      if (!sp) continue; const r = H.byRoom[sp.room]; y = sp.y + 2 - h;
      // Mabel's spot is 18 px right (left if that's out of the room); when a shower, sink or toilet stands there, the nearest clear floor
      // (a small bathroom: a step further out into the room, then Mabel's spot anyway)
      const inRoom = (x0, y0) => !r || (x0 >= r.x && x0 + w <= r.x + r.w && y0 + h <= r.y + r.h - 1), clear = (x0, y0) => !H.plan.items.some(it => it.layer !== 'floor' && hit([x0, y0 + 4, w, h - 4], [it.x, it.y, it.w, it.h])) && !H.doors.some(d => !d.v && (d.U === r || d.Lo === r) && x0 < d.x1 + 2 && x0 + w > d.x0 - 2 && (d.U === r ? y0 + h > d.y - 6 : y0 < d.Lo.y + (d.Lo.face || 28) + 4));
      const tries = [], x18 = sp.x + 18 - Math.round(w / 2); for (const d of [18, -18]) { const x0 = sp.x + d - Math.round(w / 2); if (inRoom(x0, y)) tries.push([x0, y]); }
      if (r) { const more = []; for (let y0 = y; y0 + h <= r.y + r.h - 1; y0 += 3) for (let x0 = r.x; x0 + w <= r.x + r.w; x0 += 3) more.push([x0, y0]); more.sort((p, q) => Math.hypot(p[0] - x18, (p[1] - y) * 1.5) - Math.hypot(q[0] - x18, (q[1] - y) * 1.5)); tries.push(...more); }
      const over = (x0, y0) => H.plan.items.reduce((s, it) => s + (it.layer !== 'floor' ? hit([x0, y0 + 4, w, h - 4], [it.x, it.y, it.w, it.h]) : 0), 0);
      const got = tries.find(([a, b]) => clear(a, b)) || tries.filter(([a, b]) => !H.doors.some(d => !d.v && a < d.x1 + 2 && a + w > d.x0 - 2 && (d.U === r || d.Lo === r))).sort((p, q) => over(...p) - over(...q))[0] || [sp.x + 18 - Math.round(w / 2), y];
      x = got[0]; y = got[1]; sort = y + h;
    } else if (t === 'roaches') {
      const it = itemOf(H, sp, isStove) || itemOf(H, sp, isSink); if (!it) continue;
      x = it.x - 2; y = it.y + it.h - 3; sort = it.sort + 0.3;
    } else if (t === 'wasp_nest') {
      const f = (H.plan.front || [])[0]; if (!f) continue;
      const right = H.ww - (H.ww - H.plan.w) / 2;   // the house's right wall
      y = H.bottom - 1; sort = H.bottom + 5 - 0.4;   // just after the front wall
      // right of the door step (left if the door is at the house's right end), and never over the front windows or another door
      const left = H.ww - right, ok = x0 => x0 >= left && x0 + w <= right && !(H.plan.glass || []).some(g => x0 < g.x + (g.w || 12) + 1 && x0 + w > g.x - 1) && !H.plan.front.some(o => o !== f && x0 < o.x + 10 && x0 + w > o.x - 10);
      const tries = [f.x + 8, f.x - 30].concat([16, -38, 24, -46, 32, -54].map(d => f.x + d));
      x = tries.find(ok); if (x == null) x = f.x + 8 + w > right ? f.x - 30 : f.x + 8;
    }
    if (x == null) continue;
    out.push({ pr, type: t, name: t, x: Math.round(x), y: Math.round(y), w, h, wall: false, sort });
  }
  H._pp = { plan: H.plan, sig, out };
  return out;
}
const put = (ctx, q, t) => { const r = frame(q.name, q.pr.stage, t); if (r) ctx.drawImage(A.img, r[0], r[1], r[2], r[3], q.x, q.y, r[2], r[3]); };
// right after the back wall faces, before wall things and furniture
export function drawWall(H, ctx) { for (const q of placed(H)) if (q.wall) put(ctx, q, H.t); }
// over their furniture, under the people (sorted with everything else)
export function sortItems(H, ctx, items) { for (const q of placed(H)) if (!q.wall) items.push({ y: q.sort, f: () => put(ctx, q, H.t) }); }
// the "!" on each picture; garage and chimney are on the map, so theirs stays at the front door
const bob = t => still() ? 0 : Math.floor(t * 3) % 2;
export function marks(H, ctx) {
  if (!A || !H.lotId || H.home) return;
  for (const q of placed(H)) drawFx(ctx, 'fx_exclaim', q.x + q.w / 2, q.y - 5 + bob(H.t));
  for (const pr of open(H.lotId)) if (MAPP.has(pr.type)) { const sp = H.brokenSpot(H.useFor(D.game.problems[pr.type])); if (sp) drawFx(ctx, 'fx_exclaim', sp.x + 10, sp.y - 30 + bob(H.t)); }
}
// a tap on a picture or its "!": the box grows to at least 44 px on screen
const near = (rect, x, y, z) => { const m = 44 / Math.max(0.1, z), [rx, ry, rw, rh] = rect, cx = rx + rw / 2, cy = ry + rh / 2, hw = Math.max(rw, m) / 2, hh = Math.max(rh, m) / 2; return Math.abs(x - cx) <= hw && Math.abs(y - cy) <= hh; };
export function tap(H, x, y) {
  if (!A || !H.lotId || H.home) return null; const z = H.v ? H.v.z : 2;
  for (const q of placed(H)) if (near([q.x, q.y - 10, q.w, q.h + 10], x, y, z)) return q.pr;
  for (const pr of open(H.lotId)) if (MAPP.has(pr.type)) { const sp = H.brokenSpot(H.useFor(D.game.problems[pr.type])); if (sp && near([sp.x - 2, sp.y - 38, 24, 24], x, y, z)) return pr; }
  return null;
}

// ---------------------------------------------------------------- on the map
const baseLook = lk => lk === 'loved' ? 'decent' : lk;
function mapSpot(kind, id) {
  const M = A.j.map_spots; let s = M.own[kind][id]; if (!s) return null;
  if (LK.changed(id)) { const lk = baseLook(LK.lookNow(id)), o = ((M.looks[kind] || {})[id] || {})[lk]; if (o === 0) return null; if (o) s = o; }   // a wreck's boarded-up garage: nothing
  return s;
}
let lotsOf = null, lotsSrc = null;
const here = id => { if (lotsSrc !== D.map.lots) { lotsSrc = D.map.lots; lotsOf = new Set(D.map.lots.map(l => l.id)); } return lotsOf.has(id); };
function mapOpen() {
  const out = [];
  if (!need()) return out;
  for (const pr of S.problems || []) {
    if (!MAPP.has(pr.type) || !here(pr.house)) continue;
    const kind = pr.type === 'garage_door' ? 'garage' : 'chimney', s = mapSpot(kind, pr.house); if (s) out.push({ pr, kind, s });
  }
  return out;
}
// after the houses (and their looks) are drawn
export function drawMap(M, ctx) {
  if (!A) return; const t = M.t || 0;
  for (const { pr, kind, s } of mapOpen()) {
    if (kind === 'garage') { const r = frame('garage_door', pr.stage, t); if (r) { const w = Math.min(r[2], s[2]), h = Math.min(r[3], s[3] + 1); ctx.drawImage(A.img, r[0], r[1], w, h, s[0], s[1], w, h); } }
    else {
      const top = frame('chimney_loose_top', pr.stage, t), g = frame('chimney_loose_ground', pr.stage, t);
      if (top) ctx.drawImage(A.img, top[0], top[1], top[2], top[3], s[0] - 2, s[1] - 3, top[2], top[3]);
      if (g && g[2] && g[3]) ctx.drawImage(A.img, g[0], g[1], g[2], g[3], s[0], s[3] + 1, g[2], g[3]);
    }
  }
}
const mapRect = (kind, s) => kind === 'garage' ? [s[0], s[1], s[2], s[3] + 1] : [s[0] - 2, s[1] - 3, 16, 9];
// a tap on one: open the house, then its card
export function mapTap(M, x, y) {
  if (!A || M.v.z < 1.1) return false;
  for (const { pr, kind, s } of mapOpen()) {
    const r = mapRect(kind, s); if (!near([r[0], r[1] - 12, r[2], r[3] + 12], x, y, M.v.z)) continue;
    const ui = M.ui, l = lot(pr.house); if (!ui || !l) return false;
    ui.tapLot(l);
    const t0 = performance.now(), wait = () => { if (ui.screen === 'house' && ui.houseId === pr.house) { setTimeout(() => ui.onTapProblem && ui.onTapProblem(pr), 250); return; } if (performance.now() - t0 < 4000) setTimeout(wait, 100); };
    setTimeout(wait, 100);
    return true;
  }
  return false;
}
export const _test = { placed, mapOpen, mapSpot, freeWall };
