// Lu Lu's painting scene (Rook 2026-12-22, Kelly's yes): when you say yes to Dremo for the walls or a bathroom.
// One short scene with no words, in the real room of the house view, about 10 seconds. Tap anywhere to skip it.
//   Before her story is over: Dremo rolls paint, then turns away for more; Lu Lu drops in from the top of a window or doorway,
//   paints fast and is gone before he looks back. Twice, a bigger patch each time. The third time he turns round to a finished
//   wall and scratches his head. One handprint of hers stays on the wall till the real wall shows.
//   After her story (luluDone): Dremo with his cap off, and Lu Lu in charge on the step ladder doing the top while he does the
//   bottom; she points at a spot he missed.
// The paint is the room's new colour (Dremo repaints the room: same kind of wall, a fresh colour, kept in S.fix like paper you
// put up yourself). The patches go on a clear stretch of wall only, never over a window, door, picture or furniture.
// Nobody else is in the room (tenants walk out to the lawn, nobody can be picked up), there's only ever one Lu Lu (if she lives
// here she isn't home while it plays), and at the real people's houses there's no scene and no new colour, just the work done.
// It plays once, right when the job is booked, and the job counts whether it's watched, skipped or left.
// Art: Mabel's assets/sprites/dremo.png + dremo.json (loaded the first time the scene plays) and Lu Lu from legends.png.
import * as G from '../game.js';
import { S } from '../game.js';
import * as uk from '../uikit.js';
import { SP, drawHome } from '../sprites.js';
import * as FX from './fixup.js';

// ---------------------------------------------------------------- the sheets
const SH = { p: null, s: null };
function sheet() {
  return SH.p || (SH.p = (async () => {
    const j = await fetch('assets/sprites/dremo.json').then(r => r.json());
    const img = new Image(); img.src = 'assets/sprites/' + j.image; await img.decode(); j.img = img; return (SH.s = j);
  })().catch(e => { console.warn('dremo sheet', e); SH.p = null; return null; }));
}
const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const INK = [43, 35, 64];
// a frame as a canvas: the roller pair (90,200,170)/(60,150,130) recoloured to the paint, or (grey props) multiplied by it
const CACHE = {};
function piece(sheetOf, name, paint, how) {
  const sh = sheetOf, r = sh && sh.frames[name]; if (!r) return null;
  if (!paint) return { img: sh.img, r };
  const key = (sh === SH.s ? 'd:' : 'l:') + name + how + css(paint); if (CACHE[key]) return CACHE[key];
  const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; const x = c.getContext('2d');
  x.drawImage(sh.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
  const d = x.getImageData(0, 0, r[2], r[3]), q = d.data, A = paint, B = mix(paint, INK, 0.3);
  for (let k = 0; k < q.length; k += 4) {
    if (!q[k + 3]) continue;
    if (how === 'roller') { if (q[k] === 90 && q[k + 1] === 200 && q[k + 2] === 170) [q[k], q[k + 1], q[k + 2]] = A; else if (q[k] === 60 && q[k + 1] === 150 && q[k + 2] === 130) [q[k], q[k + 1], q[k + 2]] = B; }
    else if (!(q[k] === 255 && q[k + 1] === 255 && q[k + 2] === 255)) for (let i = 0; i < 3; i++) q[k + i] = Math.round(q[k + i] * paint[i] / 255);   // grey x the paint; the shine stays white
  }
  x.putImageData(d, 0, 0); return (CACHE[key] = { img: c, r: [0, 0, r[2], r[3]] });
}
const animOf = (sh, name, t, fps) => { const a = sh && sh.anims[name]; if (!a) return null; let i = Math.floor(Math.max(0, t) * (fps || a.fps || 4)); i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length; return a.frames[i]; };
function put(ctx, P, x, y, o = {}) {   // bottom-centre on (x, y), or top-left with o.at
  if (!P) return; const w = P.r[2], h = P.r[3];
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.drawImage(P.img, P.r[0], P.r[1], w, h, Math.round(o.at ? x : x - w / 2), Math.round(o.at ? y : y - h + 1), w, h);
  ctx.globalAlpha = 1;
}
function shadow(ctx, x, y, w) { ctx.fillStyle = 'rgba(43,35,64,0.25)'; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y) + 0.5, w, 1.8, 0, 0, 7); ctx.fill(); }

// ---------------------------------------------------------------- the wall: its new look, and a clear stretch to paint
// the room's new wall: the same kind it has now (paint, bathroom wainscot...), a fresh colour (not the dark ones)
export function newWallFor(id, r, kind, now) {
  const cur = r.wall || '', m = cur.match(/^(wall_(?:paint|wainscot_bath|wainscot_tile|wainscot_wood)_)/);
  const fam = kind === 'bathroom' ? 'wall_wainscot_bath_' : m ? m[1] : 'wall_paint_';
  let opts = Object.keys((SP.home && SP.home.frames) || {}).filter(n => n.startsWith(fam) && n !== cur && !/charcoal|navy|slate/.test(n)).sort();
  if (now) { const far = opts.filter(n => { const p = paintOf(n); return p && Math.abs(p.color[0] - now[0]) + Math.abs(p.color[1] - now[1]) + Math.abs(p.color[2] - now[2]) >= 90; }); if (far.length) opts = far; }
  if (!opts.length) return null;
  let h = 7; for (const c of id + '|' + r.id + '|' + (S.day || 0)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return opts[h % opts.length];
}
// what the wall looks like now, read off the screen (its most common colour)
function wallNow(v, r) {
  try { const k = v.dpr, [sx, sy] = v.ws(r.x + 2, r.y + 2), [ex, ey] = v.ws(r.x + r.w - 2, r.y + r.face - 3), w = Math.max(1, Math.round((ex - sx) * k)), h = Math.max(1, Math.round((ey - sy) * k));
    const d = v.ctx.getImageData(Math.round(sx * k), Math.round(sy * k), w, h).data, cnt = {};
    for (let i = 0; i < d.length; i += 16) { const key = (d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4); cnt[key] = (cnt[key] || 0) + 1; }
    const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; return best ? best.split(',').map(n => n * 16 + 8) : null; } catch (e) { return null; }
}
// the wall's main colour, and how many rows from the top are that colour (a wainscot's paint stops at the rail)
export function paintOf(frame) {
  try {
    const c = document.createElement('canvas'); c.width = 12; c.height = 28; const x = c.getContext('2d'); if (!drawHome(x, frame, 0, 0)) return null;
    const d = x.getImageData(0, 0, 12, 28).data, rowMain = [], all = {};
    for (let y = 0; y < 28; y++) { const cnt = {}; for (let i = 0; i < 12; i++) { const k = (y * 12 + i) * 4; if (d[k + 3] < 200) continue; const key = d[k] + ',' + d[k + 1] + ',' + d[k + 2]; cnt[key] = (cnt[key] || 0) + 1; if (y >= 2 && y < 10) all[key] = (all[key] || 0) + 1; } rowMain.push(Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]); }
    const main = Object.keys(all).sort((a, b) => all[b] - all[a])[0]; if (!main) return null;
    const M = main.split(',').map(Number), near = k => { if (!k) return false; const c = k.split(',').map(Number); return Math.abs(c[0] - M[0]) + Math.abs(c[1] - M[1]) + Math.abs(c[2] - M[2]) < 60; };
    let top = 0; while (top < 27 && !near(rowMain[top])) top++;   // the shadow under the ceiling first
    let band = top; while (band < 28 && near(rowMain[band])) band++;   // then the paint, down to the baseboard or the rail
    return { color: M, band, top };
  } catch (e) { return null; }
}
// a clear stretch of the back wall: nothing on it (window, picture, door, cupboard, anything tall). Low furniture standing against
// it (a couch, a bed's foot, a dresser) gets pulled out a few pixels for the job, the way painters do, and goes back with the real wall
export function wallPlan(H, r) {
  const fb = r.y + r.face, fl = fb + 5, x0 = r.x + 3, x1 = r.x + r.w - 3, block = [], low = [];
  const inR = it => it.room === r || (it.room && it.room.id === r.id);
  for (const it of H.plan.items) {
    if (!inR(it) || it.mess || it.layer === 'floor' || MARK.test(it.k)) continue;
    if (it.y < fb && it.y + it.h > r.y) { block.push([it.x - 2, it.x + it.w + 2, it.k]); continue; }   // on the wall, or tall enough to cover it
    if (it.y < fl + 3) { const sh = fl + 3 - it.y; if (it.y + it.h + sh <= r.y + r.h - 1) low.push({ it, sh }); else block.push([it.x - 2, it.x + it.w + 2, it.k]); }
  }
  for (const d of H.doors) {
    if (!d.v && (d.Lo === r || (d.Lo && d.Lo.id === r.id))) block.push([d.x0 - 2, d.x0 + 18, 'doorway']);
    if (d.v && d.y0 - 10 < fb + 9 && d.y1 > r.y && d.x >= r.x - 8 && d.x <= r.x + r.w + 2) block.push([d.x - 4, d.x + 9, 'side door']);
  }
  block.sort((a, b) => a[0] - b[0]);
  let best = null, at = x0;
  const take = (a, b) => { if (b - a > (best ? best[1] - best[0] : 0)) best = [a, b]; };
  for (const [a, b] of block) { if (a > at) take(at, Math.min(a, x1)); at = Math.max(at, b); }
  if (at < x1) take(at, x1);
  if (best && best[1] - best[0] > 76) { const m = (best[0] + best[1]) / 2; best = [Math.round(m - 38), Math.round(m + 38)]; }
  const move = best ? low.filter(({ it }) => it.x < best[1] + 4 && it.x + it.w > best[0] - 4) : [];
  return { stretch: best, block, move, ok: !!best && best[1] - best[0] >= MIN_W && r.face >= 20 };
}
export const MIN_W = 30;
const MARK = /crack|mold|stain|hole|scuff|grime|water_mark/;   // marks on the wall get painted over, they don't block

// ---------------------------------------------------------------- the timeline: worked out from t alone, so any moment can be shown
export const LEN = { before: 9.6, after: 8.5 };
const STILL_AT = { before: 8.7, after: 7.1 };
const CYC = 2.8;
const lerp = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));
// before her story. u = fractions of the stretch. Dremo's patch grows each time he rolls; hers are L1, L2, then the rest
function before(t) {
  const k = Math.min(2, Math.floor(t / CYC)), s = t - k * CYC, out = { d: null, l: null, patches: [], wet: [], hand: null, beat: '' };
  const dEdge = n => 0.10 + 0.09 * n, done = t >= 2 * CYC + 2.4;
  const rolled = t >= 2 * CYC + 1.0 ? 3 : k + Math.min(1, s / 1.0), e = dEdge(rolled);
  out.patches.push([0, e, 'all']);
  if (done) { out.d = { u: e, anim: 'scratch_head', at: t - 2 * CYC - 2.4 }; out.beat = 'he turns round to a finished wall'; }
  else if (s < 1.0) { out.d = { u: e, anim: 'paint', at: s }; out.wet.push(e); out.beat = 'Dremo rolls'; }
  else if (s < 1.35) { out.d = { u: e, dy: lerp(0, 7, (s - 1.0) / 0.35), anim: 'walk_down', at: s }; out.beat = 'turns away for more'; }
  else if (s < 2.05) { out.d = { u: e, dy: 7, anim: 'idle', at: s }; out.beat = 'more paint'; }
  else if (s < 2.4) { out.d = { u: e, dy: lerp(7, 0, (s - 2.05) / 0.35), anim: 'walk_up', at: s }; out.beat = 'back to the wall'; }
  else { out.d = { u: e, anim: 'look_back', at: s - 2.4 }; out.beat = 'he looks round: nobody'; }
  out.dbeat = out.beat;   // what he's doing, under hers
  // Lu Lu: three visits while his back is turned, gone the moment he turns back
  const L = [[0.55, 0.68], [0.70, 0.98], [dEdge(3), 1.0]];
  for (let j = 0; j < 3; j++) {
    const a = j * CYC + 1.0, [u0, u1] = L[j], p = Math.max(0, Math.min(1, (t - a - 0.4) / 0.45));
    if (t >= a + 0.4) out.patches.push([u0, lerp(u0, u1, p), 'all']);
    if (t >= a + 0.85) out.hand = out.hand ?? lerp(u0, u1, 0.55);   // the one handprint, from her first visit, stays
    if (t < a || t >= a + 1.05) continue;
    const q = t - a;
    if (q < 0.2) out.l = { at: q, anim: 'lulu_swing', hang: true };
    else if (q < 0.4) out.l = { at: q - 0.2, anim: 'lulu_jump', jump: (q - 0.2) / 0.2, u: u0 };
    else if (q < 0.85) { out.l = { at: q - 0.4, anim: 'lulu_paint', u: lerp(u0, u1, p), paint: true, fps: 10 }; out.wet.push(lerp(u0, u1, p)); }
    else out.l = { at: q - 0.85, anim: 'lulu_climb', climb: (q - 0.85) / 0.2, u: u1 };
    out.beat = ['Lu Lu drops in', 'Lu Lu again, a bigger patch', 'Lu Lu does the rest'][j] + (q < 0.4 ? '' : q < 0.85 ? ', painting' : ', gone');
  }
  return out;
}
// after her story: she does the top from the ladder (moving it once), he does the bottom and skips a spot; she points, he gets it
const GAP = [0.18, 0.24];
function after(t) {
  const out = { d: null, l: null, patches: [], wet: [], hand: null, ladder: null, beat: '' };
  const pd = Math.min(1, t / 5.4), ed = lerp(0, 1, pd);
  out.patches.push([0, Math.min(ed, GAP[0]), 'low']); if (ed > GAP[1]) out.patches.push([GAP[1], ed, 'low']);
  if (t >= 7.3) out.patches.push([GAP[0], lerp(GAP[0], GAP[1], (t - 7.3) / 0.8), 'low']);
  const top1 = lerp(0, 0.5, t / 3.0), top2 = lerp(0.5, 1, (t - 4.2) / 1.8);
  out.patches.push([0, top1, 'high']); if (t >= 4.2) out.patches.push([0.5, top2, 'high']);
  const L1 = 0.25, L2 = 0.75;
  out.ladder = t < 3.3 ? L1 : t < 3.9 ? lerp(L1, L2, (t - 3.3) / 0.6) : L2;
  // her
  if (t < 3.0) { out.l = { u: L1, top: true, anim: 'lulu_paint', at: t, paint: true }; out.wetHigh = top1; }
  else if (t < 3.3) out.l = { u: L1, anim: 'lulu_jump', at: t - 3.0, down: (t - 3.0) / 0.3, dx: 9 };
  else if (t < 3.9) out.l = { u: lerp(L1, L2, (t - 3.3) / 0.6), dx: 9, anim: 'lulu_walk_right', at: t };
  else if (t < 4.2) out.l = { u: L2, anim: 'lulu_climb', at: t, up: (t - 3.9) / 0.3 };
  else if (t < 6.0) { out.l = { u: L2, top: true, anim: 'lulu_paint', at: t, paint: true }; out.wetHigh = top2; }
  else if (t < 6.3) out.l = { u: L2, anim: 'lulu_jump', at: t - 6.0, down: (t - 6.0) / 0.3, dx: -9 };
  else if (t < 6.8) out.l = { u: lerp(L2, GAP[1] + 0.1, (t - 6.3) / 0.5), dx: -9, anim: 'lulu_walk_left', at: t };
  else out.l = { u: GAP[1] + 0.1, dx: -9, anim: t < 8.1 ? 'lulu_point_left' : 'lulu_idle', at: t < 8.1 ? 0 : t };
  // him
  if (t < 5.4) { out.d = { u: ed, anim: 'paint', at: t }; out.wet.push(ed); }
  else if (t < 6.7) out.d = { u: 1, anim: 'idle', at: t };
  else if (t < 7.3) out.d = { u: lerp(1, GAP[1], (t - 6.7) / 0.6), anim: 'walk_left', at: t };
  else if (t < 8.1) { out.d = { u: lerp(GAP[0], GAP[1], (t - 7.3) / 0.8), anim: 'paint', at: t }; out.wet.push(out.d.u); }
  else out.d = { u: GAP[1], anim: 'idle', at: t };
  out.beat = t < 3.0 ? 'side by side: she does the top' : t < 4.2 ? 'she moves the ladder' : t < 6.0 ? 'the top, the other half' : t < 6.8 ? 'she spots something' : t < 7.3 ? 'she points at the spot he missed' : t < 8.1 ? 'he gets it' : 'done';
  return out;
}

// ---------------------------------------------------------------- playing it
export let NOW = null;   // the scene on screen (for the tests): { id, room, mode, t, beat, done, skipped, left, drawn, stretch, wall }
const realHere = id => G.tenantsIn(id).some(t => G.realOf && G.realOf(t));   // Phil, the Baileys, Hannah, Alexis, Pablo
// a wall the player already put up in this room (paper or a colour, kept in S.fix): Dremo never paints over it
export const playerWall = (id, rid) => { const f = S.fix && S.fix[id] && S.fix[id][rid]; return f && f.wall && !f.crew ? f.wall : null; };
export const sceneKind = id => realHere(id) ? 'clean' : (S.legends && S.legends.gone && S.legends.gone.lulu != null) ? 'after' : 'before';

// play(ui, id, room, kind): resolves true if the player left the house while it played, false otherwise
export async function play(ui, id, room, kind) {
  const H = ui.house; if (!H || H.lotId !== id) return true;
  const T = (ui.fixTest && ui.fixTest.lulu) || {}, still = uk.still();
  const r = room && H.rooms.find(x => x.id === room.id);
  let mode = sceneKind(id);
  NOW = { id, room: r && r.id, mode, t: 0, beat: '', done: false, skipped: false, left: false, drawn: 0, still, stretch: null, wall: null };
  const v = H.v;
  const zoom = () => { const z = Math.min(v.maxZ, Math.max(v.minZ, Math.min(v.W / (r.w + 24), v.H / (r.h + 40)))); return [r.x + r.w / 2, r.y + r.h / 2, z]; };
  // the room's new wall (not at the real people's houses: their homes keep their look). Saved now, so it counts if they leave
  // a room whose wall the player chose keeps it: the scene plays in that colour (a touch darker while it's wet) and the wall stays as it was
  const kept = r ? playerWall(id, r.id) : null; NOW.kept = kept;
  const wall = mode !== 'clean' && r && SP.home && !kept ? newWallFor(id, r, kind, wallNow(v, r)) : null;
  let look = wall ? paintOf(wall) : kept && SP.home ? paintOf(kept) : null;
  if (look && kept) look = Object.assign({}, look, { color: mix(look.color, [0, 0, 0], 0.12) });
  if (wall) { FX.paperUp(id, r.id, wall, 'dremo'); NOW.wall = wall; }
  const plan = r ? wallPlan(H, r) : { ok: false }; NOW.stretch = plan.stretch; NOW.blocks = plan.block;
  // the real people's houses, a room with no clear stretch of wall: no scene, just the result
  if (mode === 'clean' || !r || !plan.ok || !look || !(await sheet())) {
    NOW.mode = mode === 'clean' ? 'clean' : 'result'; H.open(id); if (r) { const [x, y, z] = zoom(); v.cx = x; v.cy = y; v.z = z; v.clamp(); }
    await waitTap(T.at != null ? 1e9 : 900); NOW.done = true; if (H.lotId === id) H.zoomWhole(); return H.lotId !== id;
  }
  const out = [], door = H.spots.find(s => s.use === 'door');
  const inRoom = p => { const q = H.roomAt(p.x, p.y); return q && q.id === r.id; };
  const lawn = (q, walk) => {
    const i = H.people.indexOf(q), x = Math.max(10, Math.min(H.ww - 10, (door ? door.x : H.ww / 2) + ((i % 7) - 3) * 14)), y = H.bottom + 15;
    q.bubble = null; q.bubbles = []; q.wet = 0; q.keepWet = false;
    const stay = () => { q.x = x; q.y = y; q.outside = true; q.state = 'wait'; q.timer = 1e9; q.dir = 'down'; q.path = []; };
    if (!walk || !door) return stay();
    q.path = H.route(q.x, q.y, door.x, door.y); q.state = 'walk'; q.speed = 44; q.target = null; q.spot = null; q.after = stay;
  };
  // she lives here? then she's out while it plays (there's only one Lu Lu)
  const hid = H.people.filter(p => !p.hidden && /^lulu/.test(H.sprId(p))); for (const p of hid) p.hidden = true; NOW.hid = hid;
  // everybody in the room (or on their way through it) goes out to the lawn; nobody walks in while it plays
  for (const p of H.people) if (!p.me && !p.hidden && (inRoom(p) || (p.state === 'walk' && p.path && p.path.some(([x, y]) => { const q = H.roomAt(x, y); return q && q.id === r.id; })))) out.push(p);
  for (const p of out) lawn(p, !still);
  const goDo = H.goDo;
  H.goDo = (q, use, o = {}) => { const s = use === 'bedside' ? H.spotFor(q, 'bed', false) : !['door', 'away'].includes(use) ? H.spotFor(q, use) : null; if (s && s.room === r.id) return lawn(q, true); return goDo.call(H, q, use, o); };
  // the camera on the room, and a cover over the screen: a tap skips, and nobody can be picked up (the tab bar still works)
  const [cx, cy, cz] = zoom(); if (still || T.at != null) { v.cx = cx; v.cy = cy; v.z = cz; v.clamp(); } else v.flyTo(cx, cy, cz, 500);
  const bar = document.getElementById('bottombar'), cover = document.createElement('div'); cover.id = 'luluCover';
  cover.style.cssText = `position:fixed;left:0;top:0;right:0;bottom:${bar && bar.offsetParent ? Math.max(0, innerHeight - bar.getBoundingClientRect().top) : 0}px;z-index:60;background:transparent;touch-action:none`;
  document.body.appendChild(cover);
  let skip = false; cover.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); skip = true; }, true);
  const t0 = performance.now(); while (!still && T.at == null && out.some(p => inRoom(p)) && performance.now() - t0 < 3000 && H.lotId === id && !skip) await uk.pause(60);
  for (const p of out) if (inRoom(p)) lawn(p, false);
  // where everything goes
  for (const { it, sh } of plan.move) it.y += sh;   // pulled out from the wall (the house reloads them where they were at the end)
  NOW.moved = plan.move.map(m => m.it.k);
  const paint = look.color, [a, b] = plan.stretch, W = b - a, X = u => a + W * u, fb = r.y + r.face, fl = fb + 5;
  const bandH = Math.max(6, Math.min(r.face - 1, look.band)), sh0 = Math.min(look.top || 0, bandH - 4), topH = sh0 + Math.round((bandH - sh0) * 0.45), FR0 = SP.home.frames[wall];
  const win = H.plan.items.find(it => it.k === 'window' && (it.room === r || (it.room && it.room.id === r.id)));
  const dr = H.doors.find(d => !d.v && (d.Lo === r || (d.Lo && d.Lo.id === r.id)));
  const hang = win ? [win.x + win.w / 2, win.y] : dr ? [dr.x0 + 8, r.y + 1] : [X(0.8), r.y + 1];
  const set = mode === 'after' ? 'dremo_after_' : 'dremo_', can = [a + 5, fl + 3];
  let t = 0, last = performance.now(), heard = '';
  if (uk.SND) uk.SND.need(['monkey']);   // her chatter (a real recording); the roller has no sound yet, so it's silent
  const draw = H.draw;
  H.draw = function () {
    draw.call(this);
    if (NOW.done || H.lotId !== id) return;
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    t = T.at != null ? T.at : still ? STILL_AT[mode] : t + dt; NOW.t = t;
    for (const p of H.people) if (p.state !== 'walk' && !p.me) p.timer = Math.max(p.timer || 0, 2);   // no new errands while it plays
    const B = (mode === 'after' ? after : before)(t), ctx = v.ctx; NOW.beat = still ? 'still: ' + B.beat : B.beat; NOW.dbeat = still ? null : B.dbeat; NOW.drawn = 0;
    if (!still && T.at == null && B.beat !== heard) { if (/^Lu Lu (drops in|again, a bigger patch|does the rest)$|^she points/.test(B.beat)) uk.sfx('monkey', { vol: 0.8 }); heard = B.beat; }
    v.apply();
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    // the wet paint (on the clear stretch only, within the wall's paint band)
    for (const [u0, u1, part] of B.patches) if (u1 > u0) {
      const x0 = Math.round(X(u0)), x1 = Math.round(X(u1)), y0 = part === 'low' ? r.y + topH : r.y, y1 = part === 'high' ? r.y + topH : r.y + bandH;
      R(x0, Math.max(y0, r.y + sh0), x1 - x0, y1 - Math.max(y0, r.y + sh0), css(paint));
      if (y0 === r.y && sh0 && FR0) for (let x = x0; x < x1; x += FR0[2]) { const w = Math.min(FR0[2], x1 - x); ctx.drawImage(SP.home.img, FR0[0], FR0[1], w, sh0, x, r.y, w, sh0); }   // the new wall's own shadow under the ceiling
    }
    const wet = piece(SH.s, 'dremo_wet_3', paint, 'mul');
    for (const u of B.wet) put(ctx, wet, Math.min(b - 8, Math.max(a, Math.round(X(u)) - 6)), r.y + Math.max(1, Math.min(bandH - 13, bandH * 0.4)), { at: true });
    if (B.wetHigh != null) put(ctx, wet, Math.min(b - 8, Math.max(a, Math.round(X(B.wetHigh)) - 6)), r.y + 1, { at: true });
    if (B.hand != null) put(ctx, piece(SH.s, 'lulu_hand_0', mix(paint, INK, 0.22), 'mul'), Math.round(X(B.hand)) - 3, r.y + Math.max(2, Math.min(bandH - 8, topH)), { at: true });
    // the drop cloth along the wall, and the can on it
    const cl = SH.s.frames.drop_cloth; if (cl) for (let x = a - 2; x < b + 2; x += cl[2]) ctx.drawImage(SH.s.img, cl[0], cl[1], Math.min(cl[2], b + 2 - x), 8, x, fb + 1, Math.min(cl[2], b + 2 - x), 8);
    put(ctx, piece(SH.s, 'dremo_paint_can', paint, 'roller'), can[0], can[1]);
    if (B.ladder != null) put(ctx, piece(SH.s, 'step_ladder'), X(B.ladder), fl + 1);
    // Dremo: the roll touches the wall at frame x 17-20, so he stands 7 px left of his edge
    if (B.d) { const x = Math.round(X(B.d.u)) - 7, y = fl + (B.d.dy || 0), f = animOf(SH.s, set + B.d.anim, B.d.at);
      shadow(ctx, x, y, 6); put(ctx, piece(SH.s, f, paint, 'roller'), x, y); }
    // Lu Lu
    if (B.l) { const L = B.l, ly = fl, lx = X(L.u ?? 0) + (L.dx || 0), top = fl - 22;
      const P = n => piece(SP.legends, animOf(SP.legends, n, L.at, L.fps), L.paint ? paint : null, 'roller');
      if (L.hang) put(ctx, P(L.anim), hang[0], hang[1] - 2 + 23);
      else if (L.jump != null) { const x = lerp(hang[0], lx, L.jump), y = lerp(hang[1] + 21, ly, L.jump) - Math.sin(Math.PI * L.jump) * 8; put(ctx, P(L.anim), x, y); }
      else if (L.climb != null) put(ctx, P(L.anim), lerp(lx, hang[0], L.climb), lerp(ly, hang[1] + 21, L.climb), { alpha: L.climb > 0.6 ? (1 - L.climb) / 0.4 : 1 });
      else if (L.down != null) { const x = lerp(X(L.u), lx, L.down), y = lerp(top, ly, L.down) - Math.sin(Math.PI * L.down) * 5; put(ctx, P(L.anim), x, y); }
      else if (L.up != null) put(ctx, P(L.anim), X(L.u), lerp(ly, top, L.up));
      else { if (!L.top) shadow(ctx, lx, ly, 4); put(ctx, P(L.anim), L.top ? X(L.u) : lx, L.top ? top : ly); }
      NOW.drawn++; }
    for (const { it } of plan.move) H.drawItem(ctx, it, R, S.energy <= 0);   // the furniture they pulled out is in front of them
    v.screen();
  };
  // run until it's over, skipped, or the player leaves the house
  const end = LEN[mode];
  while (H.lotId === id && !skip && (T.at != null || (still ? NOW.t === 0 : t < end))) await uk.pause(50);
  if (still && T.at == null && H.lotId === id && !skip) await waitTap(2200, () => skip);
  NOW.skipped = skip; NOW.left = H.lotId !== id;
  // tidy up: the house's own drawing and errands back, the cover off, Lu Lu home again
  NOW.done = true; delete H.draw; delete H.goDo; cover.remove(); for (const p of hid) p.hidden = false;
  if (NOW.left) return true;
  // the real new wall (the handprint goes with the wet paint), then the whole house
  H.open(id); v.cx = cx; v.cy = cy; v.z = cz; v.clamp();
  await waitTap(skip ? 300 : 700); if (H.lotId === id) H.zoomWhole();
  return H.lotId !== id;
}
async function waitTap(ms, stop) {
  let tapped = false; const f = () => { tapped = true; }; document.addEventListener('pointerdown', f, true);
  const t0 = performance.now(); while (!tapped && !(stop && stop()) && performance.now() - t0 < ms) await uk.pause(50);
  document.removeEventListener('pointerdown', f, true);
}
