// The three old friends' houses (round 3, Clover): Hannah's plant house that grows a stage a week, Pablo's spotless
// house and his cleaning, Alexis never not talking, and Phil's majestic stand. The house view calls in here.
// Rules (FRIENDS_AND_PETS.md): the friends are always dressed, never in a bathroom; plants never cover a door or a
// person's face and always leave walking room; nothing here is about anything that's wrong with anybody.
import { S, tenantsIn } from './game.js';
import { hasAnim, SP, drawHome, homeSize } from './sprites.js';
import * as PMK from './peoplemaker.js';
import * as uk from './uikit.js';
import * as GM from './game.js';   // Kip's visitorsAt / pairLine / visitLine / bearLine, when they're there
import { talkLine, mouthFull } from './bits.js';   // 79: in his own bit, what he talks about comes from the moment he's in

const T = 5;
const pick = a => a[Math.floor(Math.random() * a.length)];
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = seed => { let a = hash(seed) || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return ((a >>> 0) % 100000) / 100000; }; };
export const FRIEND = /^lg_(hannah|alexis|pablo)(_|$)/;
export const who = id => (String(id).match(FRIEND) || [])[1] || null;
export function isFriend(H, id) {
  if (FRIEND.test(String(id))) return true;
  try { if (PMK.isFriend && PMK.isFriend(id)) return true; } catch (e) {}
  const per = H && H.personRec ? H.personRec(id) : null; return !!(per && per.friend);
}
// always drawn dressed, never in the shower / bath / toilet: Phil, the Baileys, the three friends (Patty's alwaysDressed)
export function dressed(H, id) {
  try { if (PMK.alwaysDressed && PMK.alwaysDressed(id)) return true; } catch (e) {}
  return isFriend(H, id) || (H && H.prot && H.prot(id));
}
const whoIs = (H, id) => who(id) || ((H.personRec(id) || {}).friend ? (H.personRec(id).legend || null) : null);
const livesHere = (H, name) => (H.lotId ? tenantsIn(H.lotId) : []).find(id => whoIs(H, id) === name) || null;
export const isBath = r => /bath|wc|toilet/i.test(String(r && r.id || r || ''));

// ---------------------------------------------------------------- after the plan is built (hooks in loadPlan)
const MESS_K = new Set(['boxes_stack', 'trash_bag', 'shoe_pile', 'laundry_pile', 'newspaper_stack', 'mop_bucket', 'lamp_shade_pile', 'p_papers', 'trailer_plunger', 'trailer_laundry_basket', 'trailer_can_pyramid', 'stain_floor', 'trailer_box_fan']);
// Pablo's: no clutter, no mess
export function tidy(H, plan, lotId) {
  if (!tenantsIn(lotId).some(id => whoIs(H, id) === 'pablo')) return;
  plan.items = plan.items.filter(i => !i.mess && !MESS_K.has(i.k));
}
export function afterPlan(H) {
  H.plants = null; H.shines = null; H.gear = null; H.sparkles = null; H._wallPic = null; H._frontPic = null;
  if (H.home || !H.lotId) return;
  const t0 = performance.now();
  if (livesHere(H, 'hannah')) grow(H, plantStage(H));
  if (livesHere(H, 'pablo')) shine(H);
  H.friendMs = performance.now() - t0;
}

// ---------------------------------------------------------------- Hannah's plants
// stage 1 the week she moves in, one more each week, 6 from the sixth week on (vines up the front, pots down the step)
export function plantStage(H) {
  if (typeof window !== 'undefined' && window.__plantStage) return +window.__plantStage;
  const id = livesHere(H, 'hannah'), st = id && S.tenants && S.tenants[id];
  const since = st && st.since != null ? st.since : null;
  if (since == null) return 1;
  return Math.max(1, Math.min(6, 1 + Math.floor(((S.day || 1) - since) / 7)));
}
// Mabel's plants (home.png): six big floor plants, pots, eight for tops and sills, five hanging. Laid out once per house and
// stage, grouped the way a person would: big ones shoulder to shoulder along the walls and in the corners, tall behind short,
// beside the couch and the bed; rows hanging off the wall tops; every top full. Paths, doors and faces stay clear.
const FL_TALL = ['plant_floor_fiddle', 'plant_floor_bird', 'plant_floor_palm', 'plant_floor_monstera'];
const FL_MID = ['plant_floor_snake', 'plant_floor_cactus', 'plant_floor_monstera'];
const FL_POT = ['plant_big_pot_rust_front', 'plant_big_pot_white_front', 'plant_big_pot_black_front'];
const FL_SMALL = ['plant_small_pot_rust_front', 'plant_small_pot_white_front', 'plant_small_pot_yellow_front', 'plant_small_pot_teal_front'];
const TOPS = ['plant_top_pothos', 'plant_top_succulent', 'plant_top_aloe', 'plant_top_cactus', 'plant_top_violet', 'plant_top_jade', 'plant_top_lily', 'plant_top_fern'];
const HANGS = ['plant_hang_pothos', 'plant_hang_pearls', 'plant_hang_spider', 'plant_hang_fern', 'plant_hang_ivy'];
const sz = n => homeSize(n) || [8, 8];
function grow(H, stage) {
  const g = H.grid, P = H.plan, seed = n => hash(H.lotId + '|' + n), pickOf = (arr, k) => arr[seed(k) % arr.length];
  const out = { stage, floor: [], on: [], wall: [], front: [], count: 0 };
  if (!SP.home) { H.plants = out; return; }
  const kz = H.keepZones(), inKz = (a, b, c, d, m = 3) => kz.some(z => Math.min(c, z[2] + m) > Math.max(a, z[0] - m) && Math.min(d, z[3] + m) > Math.max(b, z[1] - m));
  const spots = H.spots.slice();
  const need = new Set();
  for (const s of spots) { const [cx, cy] = g.nearestFree(s.x, s.y); need.add(g.i(cx, cy)); }
  for (let i = 0; i < g.W * g.H; i++) if (g.door[i] >= 0) need.add(i);
  const front = P.front[0], [fx, fy] = g.nearestFree(front.x, H.bottom + T + 8);
  const reach = () => { const seen = new Uint8Array(g.W * g.H), q = [g.i(fx, fy)]; seen[q[0]] = 1; while (q.length) { const i = q.pop(), cx = i % g.W, cy = (i / g.W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!g.ok(nx, ny)) continue; const ni = g.i(nx, ny); if (g.walk[ni] && !seen[ni]) { seen[ni] = 1; q.push(ni); } } } return seen; };
  const base0 = reach(); for (const i of [...need]) if (!base0[i]) need.delete(i);
  const cellsOf = (a, b, c, d) => { const o = []; for (let cy = Math.floor(b / g.c); cy <= Math.floor((d - 0.01) / g.c); cy++) for (let cx = Math.floor(a / g.c); cx <= Math.floor((c - 0.01) / g.c); cx++) if (g.ok(cx, cy)) o.push(g.i(cx, cy)); return o; };
  const free2 = i => { const cx = i % g.W, cy = (i / g.W) | 0; for (const [ox, oy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { let ok = true; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const nx = cx + ox + dx, ny = cy + oy + dy; if (!g.ok(nx, ny) || !g.walk[g.i(nx, ny)]) { ok = false; break; } } if (ok) return true; } return false; };
  const faceOk = (x0, x1, base, h) => {
    if (h <= 10) return true;
    for (let y = base - h + 9; y < base - 4; y += 2) for (let x = x0 - 3; x <= x1 + 3; x += 2) if (g.free(x, y)) return false;
    return !spots.some(s => s.x > x0 - 7 && s.x < x1 + 7 && s.y > base - h + 6 && s.y < base);
  };
  const hides = (px, py, pw, ph, sort) => {
    // a face is covered when its middle is under the plant (the plant's outer 2 px of leaves can overlap a cheek)
    for (const s of spots) { const y = s.drawY ?? s.y, sy = s.sortY ?? s.y + 0.5; if (sort > sy && s.x > px + 1 && s.x < px + pw - 1 && y - 16 < py + ph && y - 9 > py) return true; }
    for (let y = py + 9 + 0.01; y < py + ph + 16; y += g.c) for (let x = px - 3; x <= px + pw + 3; x += g.c) { if (!g.free(x, y)) continue; const [cx, cy] = g.cellOf(x, y), [mx, my] = g.center(cx, cy); if (sort > my + 0.5 && mx > px + 1 && mx < px + pw - 1 && my - 16 < py + ph && my - 9 > py) return true; }
    return false;
  };
  const why = H.plantWhy = {}, dbg = H.plantDbg = [], cur = {}, no = k => { why[k] = (why[k] || 0) + 1; if (typeof window !== 'undefined' && window.__plantDbg && cur.room === window.__plantDbg) dbg.push(`${cur.n.replace('plant_', '')}@${cur.x | 0},${cur.base}:${k}`); return false; };
  // one floor plant: its pot (not its leaves) blocks the walk grid
  const tryFloor = (x, base, n, roomId, outside) => {
    cur.n = n; cur.x = x; cur.base = base; cur.room = roomId;
    const [w, h] = sz(n), x0 = Math.round(x - w / 2), x1 = x0 + w;
    const fp = [x0 + 1, base - 5, x1 - 1, base];
    if (!outside) { const r = H.byRoom[roomId]; if (!r || x0 < r.x - 2 || x1 > r.x + r.w + 2 || fp[0] < r.x + 1 || fp[2] > r.x + r.w - 1 || fp[3] > r.y + r.h) return no('room'); }
    // a tall one also takes the floor just behind it (its leaves are there), so nobody can stand where it would cover their face
    const bh = h > 13 ? [x0 + 2, base - h + 9, x1 - 2, base - 5] : null;
    if (inKz(...fp, 1) || (bh && inKz(...bh, 1)) || inKz(x0 + 1, base - h, x1 - 1, base, 0)) return no('doorway');
    const cells = cellsOf(...fp); if (!cells.length || cells.some(i => !g.walk[i])) return no('blocked'); if (cells.some(i => g.door[i] >= 0)) return no('doorcell'); if (cells.some(i => need.has(i))) return no('needed');
    const back = bh ? cellsOf(...bh).filter(i => g.walk[i] && !cells.includes(i)) : [];
    if (back.some(i => g.door[i] >= 0 || need.has(i))) return no('behind');
    if (spots.some(s => s.x > fp[0] - 6 && s.x < fp[2] + 6 && s.y > fp[1] - 6 && s.y < fp[3] + 6)) return no('spot');
    if (h > 10 && spots.some(s => s.x > x0 - 7 && s.x < x1 + 7 && s.y > base - h + 6 && s.y < base)) return no('face');
    if ([...out.floor, ...out.front].some(o => Math.min(o.fp[2], fp[2]) > Math.max(o.fp[0], fp[0]) && Math.min(o.fp[3], fp[3]) > Math.max(o.fp[1], fp[1]))) return no('plant');
    if (outside && P.front.some(f => fp[2] > f.x - 8 && fp[0] < f.x + 8)) return no('path');
    const all = cells.concat(back);
    for (const i of all) g.walk[i] = 0;
    let ok = true;
    for (const i of cellsOf(x0 - 3, base - h + 5, x1 + 3, base + 4)) if (g.walk[i] && g.door[i] < 0 && !free2(i)) { ok = false; no('narrow'); break; }
    if (ok) { const seen = reach(); for (const i of need) if (!seen[i]) { ok = false; no('cutoff'); break; } }
    if (ok && hides(x0, base - h, w, h, base)) { ok = false; no('hides'); }
    if (!ok) { for (const i of all) g.walk[i] = 1; return false; }
    return { n, x: x0, y: base - h, w, h, fp, sort: base, cells: all };
  };
  // a floor slot tries the list in order (tall first), and takes the first that fits
  const floorSlot = (x, base, list, roomId, outside) => { for (const n of list) { const p = tryFloor(x, base, n, roomId, outside); if (p) return p; } return null; };
  const C = [];
  const tallList = k => [pickOf(FL_TALL, k), pickOf(FL_TALL, k + 'b'), pickOf(FL_MID, k), pickOf(SHORTS, k), pickOf(FL_POT, k + 'p')];
  const midList = k => [pickOf(FL_MID, k), pickOf(SHORTS, k), pickOf(FL_POT, k + 'p')];
  const SHORTS = [...FL_POT, 'plant_top_pothos', 'plant_top_lily', 'plant_top_fern', 'plant_top_pothos', 'plant_top_lily'];
  const potList = k => [pickOf(SHORTS, k), pickOf(FL_POT, k + 'p')];
  for (const r of H.rooms.filter(r => !r.out)) {
    const fb = r.y + r.face, bath = isBath(r), by = fb + 8, fy2 = r.y + r.h - 1;
    // hanging off the back wall top: a row at three heights, more every week
    const doorsBack = H.doors.filter(d => !d.v && d.Lo === r).map(d => [d.x0 - 3, d.x1 + 3]);
    const wallBusy = (a, b) => doorsBack.some(([p, q]) => Math.min(b, q) > Math.max(a, p)) || P.items.some(it => it.layer === 'wall' && it.room === r && /window|mirror|tv|clock/.test(String(it.k) + (it.hk || '')) && Math.min(b, it.x + it.w + 1) > Math.max(a, it.x - 1) && it.y < r.y + 18);
    // two staggered rows: the top row from week 1, a lower row in between from week 4
    for (const [row, y0, st0, gap] of [[0, r.y + 1, 1, 2], [1, r.y + 9, 4, 4]]) {
      let n = 0;
      for (let x = r.x + 2 + (seed(r.id + row) % 4) + row * 7; x < r.x + r.w - 10; ) {
        const hn = pickOf(HANGS, r.id + row + x), [w, h] = sz(hn);
        if (x + w > r.x + r.w - 1) break;
        if (!wallBusy(x, x + w) && (row === 0 || y0 + h < r.y + r.face + 2)) { C.push({ st: Math.min(6, st0 + Math.floor(n * (row ? 0.5 : 0.8))), cat: 'hang', n: hn, x, y: y0 + [0, 3, 1][n % 3] }); n++; x += w + gap; } else x += 4;
      }
    }
    if (bath) continue;   // the bathroom: hanging ones, the sill, the tank and the tub; no floor pots
    // big ones standing against the back wall, shoulder to shoulder, wherever no furniture or door is: drawn with the wall,
    // so anybody in the room is always in front of them. Low ones under a window.
    {
      const furn = (a, b) => P.items.some(it => it.room === r && it.layer === 'solid' && it.y <= fb + 4 && Math.min(b, it.x + it.w) > Math.max(a, it.x));
      const win = (a, b) => P.items.some(it => it.room === r && it.layer === 'wall' && /window|tv|mirror/.test(String(it.k) + (it.hk || '')) && Math.min(b, it.x + it.w) > Math.max(a, it.x));
      let k = 0;
      for (let x = r.x + 1; x < r.x + r.w - 6; ) {
        const low = win(x, x + 12), n = low ? pickOf(SHORTS, r.id + 'bw' + x) : pickOf(seed(r.id + 'bt' + x) % 4 ? FL_TALL : FL_MID, r.id + 'bw' + x), [w, h] = sz(n);
        if (x + w > r.x + r.w + 1 || doorsBack.some(([p0, q0]) => Math.min(x + w, q0) > Math.max(x, p0)) || furn(x, x + w)) { x += 3; continue; }
        C.push({ st: Math.min(6, 1 + Math.floor(k / 2)), cat: 'backwall', n, x, y: fb + 5 - h, w, h }); k++; x += w - 3 - (seed(r.id + x) % 3);
      }
    }
    // rows from the back wall forward, each plant against the last; tall ones wherever nobody could stand behind them
    // (that's what the face test checks), low ones elsewhere, and the walking room always left open
    const rows = []; for (let y = by; y <= fy2; y += 6) rows.push(y);
    rows.forEach((y, k) => C.push({ st: Math.min(6, 1 + Math.floor(k * 6 / rows.length)), cat: 'row', room: r.id, base: y, k, off: (k % 2) * 4, lists: x => (k < 2 || seed(r.id + y + x) % 3 ? tallList : midList)(r.id + 'r' + y + x) }));
  }
  // beside the couch, the bed, dressers and the TV stand; then the tops of everything
  for (const it of P.items) {
    const k = String(it.k) + ' ' + String(it.hk || ''), r = it.room; if (!r || it.layer !== 'solid' || it.on) continue;
    const bottom = it.sort != null ? Math.round(it.sort) : it.y + it.h;
    if (/couch|sofa|futon|bed|dresser|tv_stand|tv|bookshelf|armchair|recliner/.test(k) && !isBath(r)) {
      for (const [x, side] of [[it.x - 6, 'l'], [it.x + it.w + 6, 'r']]) for (let b = Math.max(r.y + r.face + 4, it.y + 4), j = 0; b <= bottom + 0.5; b += 8, j++) C.push({ st: 2 + (side === 'r' ? 1 : 0) + Math.min(2, j), cat: 'floor', room: r.id, x, base: Math.min(b, bottom), list: j === 0 ? tallList(k + side + it.x + j) : midList(k + side + it.x + j) });
    }
    const back = it.y <= r.y + r.face + 3, top = (n, x, y, st) => C.push({ st, cat: 'on', it, n, x, y });
    if (/fridge/.test(k) && (it.h || 0) >= 18) { top(pickOf(TOPS, 'fr1' + it.x), it.x + 5, it.y + 4, 1); top(pickOf(TOPS, 'fr2' + it.x), it.x + it.w - 6, it.y + 4, 3); }
    else if (/toilet/.test(k)) top(pickOf(['plant_top_succulent', 'plant_top_cactus', 'plant_top_violet'], 'wc' + it.x), it.x + it.w / 2, it.y + 4, 2);
    else if (back && /counter|dresser|bookshelf|shelf|desk|washer|dryer|nightstand|cabinet|sideboard|console/.test(k)) {
      const sink = /sink/.test(k), stove = /stove|oven|range/.test(k); if (stove) continue;
      const m = Math.max(1, Math.floor(it.w / 9));
      for (let j = 0; j < m; j++) { const x = m === 1 ? it.x + it.w / 2 : it.x + 4 + j * (it.w - 8) / (m - 1); if (sink && Math.abs(x - (it.x + it.w / 2)) < 7) continue; top(pickOf(TOPS, k + j + it.x), x, it.y + 6, j === 0 ? 1 : Math.min(5, 1 + j)); }
    } else if (/tub|bath/.test(k) && !/sink|mat/.test(k)) { top(pickOf(TOPS, 'tub1'), it.x + 6, it.y + 6, 3); top(pickOf(TOPS, 'tub2'), it.x + it.w - 7, it.y + 6, 4); }
    else if (/table|desk/.test(k) && !/side_table|night/.test(k) && it.w >= 14) { top(pickOf(TOPS, 'tb' + it.x), it.x + it.w / 2, it.y + Math.min(8, it.h - 3), 1); if (it.w >= 22) { top(pickOf(TOPS, 'tb2' + it.x), it.x + 5, it.y + Math.min(8, it.h - 3), 4); top(pickOf(TOPS, 'tb3' + it.x), it.x + it.w - 5, it.y + Math.min(8, it.h - 3), 5); } }
    else if (/side_table|night|end_table/.test(k)) top(pickOf(TOPS, 'st' + it.x), it.x + it.w / 2, it.y + 5, 2);
  }
  // the window sills, full
  for (const it of P.items) if (it.k === 'window' && it.room) { const m = Math.max(1, Math.floor((it.w - 2) / 9)); for (let k = 0; k < m; k++) C.push({ st: k === 0 ? 1 : 2, cat: 'sill', n: pickOf(TOPS, 'sill' + it.x + k), x: it.x + 1 + (k + 0.5) * (it.w - 2) / m, y: it.y + it.h - 1 }); }
  // out the front: pots down the step beside the path (week 5), then along the front wall (week 6)
  const y1 = H.bottom;
  for (const f of P.front) {
    for (let i = 0; i < 3; i++) for (const side of [-1, 1]) C.push({ st: i === 0 ? 5 : 6, cat: 'step', x: f.x + side * (12 + (i % 2) * 2), base: y1 + T + 10 + i * 8, list: i === 0 ? midList('st' + side) : potList('st' + i + side) });
    for (let x = 6; x < H.ww - 6; x += 10) if (Math.abs(x - f.x) > 22 && !(P.glass || []).some(gl => x > gl.x - 6 && x < gl.x + (gl.w || 12) + 6)) C.push({ st: 6, cat: 'step', x, base: y1 + T + 8, list: potList('fw' + x) });
  }
  C.sort((a, b) => a.st - b.st);
  for (const c of C) {
    if (c.cat === 'backwall') { out.wall.unshift({ n: c.n, x: c.x, y: c.y, w: c.w, h: c.h, st: c.st, back: true }); continue; }
    if (c.cat === 'hang') { const [w, h] = sz(c.n); out.wall.push({ n: c.n, x: Math.round(c.x), y: c.y, w, h }); }
    else if (c.cat === 'sill') { const [w, h] = sz(c.n); const x = Math.round(c.x - w / 2), y = Math.round(c.y - h); if (!out.wall.some(o => Math.abs(o.x - x) < 5 && Math.abs(o.y - y) < 4)) out.wall.push({ n: c.n, x, y, w, h }); }
    else if (c.cat === 'on') {
      const [w, h] = sz(c.n), x = Math.round(c.x - w / 2), y = Math.round(c.y - h), sort = c.it.sort + 0.2;
      if (out.on.some(o => Math.min(o.x + o.w, x + w) > Math.max(o.x, x) + 2 && Math.abs(o.y - y) < 6) || hides(x, y, w, h, sort) || inKz(x, y, x + w, y + h, 1)) continue;
      out.on.push({ n: c.n, x, y, w, h, sort, st: c.st });
    } else if (c.cat === 'floor') { const p = floorSlot(Math.round(c.x), Math.round(c.base), c.list, c.room); if (p) { p.st = c.st; out.floor.push(p); } }
    else if (c.cat === 'row') {   // left to right, each one against the last
      const r = H.byRoom[c.room], got = [];
      for (let x = r.x + 1 + (c.off || 0); x < r.x + r.w - 6; ) {
        let p = null; const b = c.base + (seed(c.room + x + 'j') % 3) - 1;
        const hug = n => { if (c.k < 2 || (c.k % 3 === 2 && (x - r.x + c.k * 7) % 22 < 3)) return true; const w = sz(n)[0]; return !g.free(x - 2, b - 2) || !g.free(x + w + 2, b - 2) || !g.free(x + w / 2, b - 8); };
        for (const n of c.lists(x)) { if (!hug(n)) continue; p = tryFloor(x + sz(n)[0] / 2, b, n, c.room); if (p) break; }
        if (p) { got.push(p); x = p.x + p.w - 2 - (seed(c.room + x) % 3); if (got.length % (2 + seed(c.room + c.base + got.length) % 3) === 0) x += 5 + seed(c.room + x + 'gap') % 7; } else x += 3;   // groups of 2 to 4, then a gap
      }
      got.forEach((p, k) => { p.st = c.st; out.floor.push(p); });
    }
    else if (c.cat === 'side') {
      const r = H.byRoom[c.room];
      for (const n of c.list) { const w = sz(n)[0], p = tryFloor(c.side === 'L' ? r.x + 1 + w / 2 : r.x + r.w - 1 - w / 2, c.base, n, c.room); if (p) { p.st = c.st; out.floor.push(p); break; } }
    }
    else if (c.cat === 'step') { const p = floorSlot(Math.round(c.x), Math.round(c.base), c.list, null, true); if (p) { p.st = c.st; out.front.push(p); } }
    if ((c.cat === 'hang' || c.cat === 'sill') && out.wall.length && out.wall[out.wall.length - 1].st == null) out.wall[out.wall.length - 1].st = c.st;
  }
  // laid out for week 6; keep what has grown by this week (a plant placed later only ever stands in front of earlier ones)
  for (const k of ['floor', 'front']) out[k] = out[k].filter(p => { if (p.st <= stage) return true; for (const i of p.cells) g.walk[i] = 1; return false; });
  for (const k of ['on', 'wall']) out[k] = out[k].filter(p => (p.st || 1) <= stage);
  out.vines = stage >= 6 ? 4 : stage >= 3 ? stage - 2 : 0;   // vine_front_1..4 from week 3
  out.count = out.floor.length + out.on.length + out.wall.length + out.front.length;
  H.plants = out;
}
// the wall layer (hanging plants and sills) baked into one picture the first time it's drawn
export function drawWall(H, ctx) {
  const P = H.plants; if (!P) return;
  if (!H._wallPic) {
    const c = H._wallPic = document.createElement('canvas'); c.width = H.ww; c.height = H.wh; const x = c.getContext('2d');
    for (const w of P.wall) drawHome(x, w.n, w.x, w.y);
  }
  ctx.drawImage(H._wallPic, 0, 0);
}
// floor pots, tops, the step: sorted with people (one sheet picture each)
export function sortItems(H, ctx, items) {
  const P = H.plants;
  if (P) for (const arr of [P.floor, P.on, P.front]) for (const p of arr) items.push({ y: p.sort, f: () => drawHome(ctx, p.n, p.x, p.y) });
  if (H.shines) for (const s of H.shines) if (s.on) items.push({ y: s.sort, f: () => glint(H, ctx, s) });
  if (H.gear) for (const t of H.gear) items.push({ y: t.sort, f: () => drawHome(ctx, t.n, t.x, t.y) });
  if (H.petThings) for (const t of H.petThings) items.push({ y: t.sort, f: () => drawHome(ctx, t.n, t.x, t.y) });
}
// Mabel's vine climbing the house front (vines.png): up both front corners, outside the rooms, drawn with the front wall
const VINES = { img: null, data: null, want: false };
function vinesSheet() {
  if (VINES.img || VINES.want) return VINES.img && VINES.data ? VINES : null;
  VINES.want = true;
  fetch('assets/map/vines.json').then(r => r.ok ? r.json() : null).then(d => { if (!d) return; const im = new Image(); im.onload = () => { VINES.img = im; VINES.data = d; }; im.src = 'assets/map/vines.png'; }).catch(() => {});
  return null;
}
export function vineFrame(stage) { const v = vinesSheet(), n = 'vine_front_' + stage; return v && v.data.frames[n] ? [v.img, v.data.frames[n]] : null; }
export function drawFront(H, ctx) {
  const P = H.plants; if (!P || !P.vines) return;
  const vf = vineFrame(P.vines); if (!vf) return;
  const [img, r] = vf, y1 = H.bottom + T, xL = 12 - 4, xR = 12 + H.plan.w + 4;
  // left corner: the vine as drawn; right corner: mirrored. Only the outside of the house shows it (never over a room).
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 13, H.wh); ctx.rect(0, H.bottom, H.ww, 40); ctx.rect(12 + H.plan.w - 1, 0, 20, H.wh); ctx.clip();
  const skip = (a, b) => H.plan.front.some(f => b > f.x - 10 && a < f.x + 10);
  if (!skip(xL - 6, xL + r[2])) ctx.drawImage(img, r[0], r[1], r[2], r[3], xL - 6, y1 - r[3], r[2], r[3]);
  if (!skip(xR - r[2], xR + 6)) { ctx.translate(xR + 6, 0); ctx.scale(-1, 1); ctx.drawImage(img, r[0], r[1], r[2], r[3], 0, y1 - r[3], r[2], r[3]); }
  ctx.restore();
}
// for the town map (Kip's mapview): Hannah's vine on her house front, if she lives at this lot. x, y, w, h: the house's box.
export function townVines(ctx, lotId, x, y, w, h) {
  const id = (lotId ? tenantsIn(lotId) : []).find(i => /^lg_hannah(_|$)/.test(String(i))); if (!id) return false;
  const st = S.tenants[id] && S.tenants[id].since != null ? Math.max(1, Math.min(6, 1 + Math.floor(((S.day || 1) - S.tenants[id].since) / 7))) : (typeof window !== 'undefined' && window.__plantStage) || 1;
  const vs = st >= 6 ? 4 : st >= 3 ? st - 2 : 0; if (!vs) return false;
  const vf = vineFrame(vs); if (!vf) return false;
  const [img, r] = vf, cw = Math.min(r[2], w);
  ctx.drawImage(img, r[0], r[1], cw, r[3], x, y + h - r[3], cw, r[3]);
  return true;
}

// ---------------------------------------------------------------- Pablo
// little shines: Mabel's pablo_shine_0..2, played once at 6 fps, half see-through, where he's just cleaned and now and
// then on the counters; his broom, bucket, spray and label maker stand about the place
function shine(H) {
  const r = rng(H.lotId + 'shine'), out = [];
  for (const it of H.plan.items) if (it.layer === 'solid' && /counter|table|desk|dresser|stove|fridge/.test(String(it.k) + (it.hk || ''))) out.push({ x: it.x + 2 + r() * Math.max(1, it.w - 11), y: it.y + 2 + r() * 3, at: 1 + r() * 9, on: true, sort: it.sort + 0.25 });
  for (const rm of H.rooms) { if (rm.out) continue; for (let k = 0; k < 2; k++) { const [x, y] = H.clampIn(rm.x + 6 + r() * (rm.w - 12), rm.y + rm.face + 6 + r() * (rm.h - rm.face - 10)); out.push({ x: x - 4, y: y - 2, at: 2 + r() * 12 }); } }
  H.shines = out; H.sparkles = [];
  gear(H);
}
function gear(H) {
  const g = H.grid, P = H.plan, out = H.gear = [], kz = H.keepZones();
  const need = []; for (const s of H.spots) { const [cx, cy] = g.nearestFree(s.x, s.y); need.push(g.i(cx, cy)); }
  const front = P.front[0], [fx, fy] = g.nearestFree(front.x, H.bottom + T + 8);
  const reachAll = () => { const seen = new Uint8Array(g.W * g.H), q = [g.i(fx, fy)]; seen[q[0]] = 1; while (q.length) { const i = q.pop(), cx = i % g.W, cy = (i / g.W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!g.ok(nx, ny)) continue; const ni = g.i(nx, ny); if (g.walk[ni] && !seen[ni]) { seen[ni] = 1; q.push(ni); } } } return need.every(i => seen[i] || !g.walk[i]); };
  // on the floor: the broom and the bucket, against a wall in the kitchen (or anywhere)
  const rooms = H.rooms.filter(r => !r.out && !isBath(r)).sort((a, b) => (/kit/.test(b.id) ? 1 : 0) - (/kit/.test(a.id) ? 1 : 0));
  for (const n of ['pablo_broom', 'pablo_mop_bucket']) {
    const [w, h] = sz(n); let done = false;
    for (const r of rooms) {
      for (const base of [r.y + r.face + 8, r.y + r.h - 2, r.y + r.face + 14]) for (let x = r.x + r.w - w - 2; x > r.x + 2 && !done; x -= 4) {
        const fp = [x, base - 4, x + w, base];
        if (kz.some(z => Math.min(fp[2], z[2] + 2) > Math.max(fp[0], z[0] - 2) && Math.min(fp[3], z[3] + 2) > Math.max(fp[1], z[1] - 2))) continue;
        const cells = []; for (let cy = Math.floor(fp[1] / g.c); cy <= Math.floor((fp[3] - 0.01) / g.c); cy++) for (let cx = Math.floor(fp[0] / g.c); cx <= Math.floor((fp[2] - 0.01) / g.c); cx++) if (g.ok(cx, cy)) cells.push(g.i(cx, cy));
        if (!cells.length || cells.some(i => !g.walk[i] || g.door[i] >= 0 || need.includes(i))) continue;
        if (H.spots.some(s => s.x > fp[0] - 6 && s.x < fp[2] + 6 && s.y > fp[1] - 6 && s.y < fp[3] + 6)) continue;
        for (const i of cells) g.walk[i] = 0;
        if (!reachAll()) { for (const i of cells) g.walk[i] = 1; continue; }
        out.push({ n, x, y: base - h, sort: base }); done = true;
      }
      if (done) break;
    }
  }
  // on top: the spray and cloth on a counter, the label maker on a desk, table or dresser
  for (const [n, re] of [['pablo_spray_cloth', /counter|sink/], ['pablo_label_maker', /desk|table|dresser|nightstand|shelf/]]) {
    const it = P.items.find(i => i.layer === 'solid' && !i.on && re.test(String(i.k) + ' ' + (i.hk || '')) && !/side_table/.test(String(i.k)) && i.room && !isBath(i.room) && i.w >= 12); if (!it) continue;
    const [w, h] = sz(n); out.push({ n, x: Math.round(it.x + it.w - w - 3), y: Math.round(it.y + 6 - h), sort: it.sort + 0.2 });
  }
}
// a shine where he's just been (chores call this every so often)
function sparkleAt(H, x, y) { if (H.sparkles && H.sparkles.length < 12) H.sparkles.push({ x: Math.round(x) - 4, y: Math.round(y) - 2, t: 0 }); }
export function drawFloor(H, ctx) {
  if (!H.shines) return;
  for (const s of H.shines) if (!s.on) glint(H, ctx, s);
  for (const s of H.sparkles || []) { const f = Math.min(2, Math.floor(s.t * 6)); ctx.globalAlpha = 0.5; drawHome(ctx, 'pablo_shine_' + f, s.x, s.y); ctx.globalAlpha = 1; }
}
function glint(H, ctx, s) {
  if (uk.still && uk.still()) { ctx.globalAlpha = 0.45; drawHome(ctx, 'pablo_shine_1', Math.round(s.x), Math.round(s.y)); ctx.globalAlpha = 1; return; }
  const t = (H.t + s.at) % 9; if (t > 0.5) return;   // once every 9 s or so, three frames
  ctx.globalAlpha = 0.5; drawHome(ctx, 'pablo_shine_' + Math.min(2, Math.floor(t * 6)), Math.round(s.x), Math.round(s.y)); ctx.globalAlpha = 1;
}
const CHORES = ['vacuum', 'vacuum', 'mop', 'wipe', 'wipe', 'sweep'];
// Pablo's day: a chore most of the time (not when it's bedtime or time to go out)
function pabloThink(H, p) {
  const want = H.routineSpot(p.id);
  if (want === 'bed' || want === 'away') { p.chore = null; return false; }
  const friendOver = H.people.some(q => q !== p && whoIs(H, q.id) === 'alexis'), h = hourOf(H);
  // on his own, a short sit-down a couple of times a day (never late morning); with Alexis over, never
  if (!friendOver && !(h >= 10 && h < 12) && (p.sitDay !== (S.day || 1) || (p.sits || 0) < 2) && Math.random() < 0.08) {
    if (p.sitDay !== (S.day || 1)) { p.sitDay = S.day || 1; p.sits = 0; }
    if (H.spotFor(p, 'couch')) { p.sits++; p.chore = null; H.goDo(p, 'couch'); p.forceT = 3 + Math.random() * 3; p.forceSit = H.t + 30; return true; }
  }
  const ch = pick(CHORES), rooms = H.rooms.filter(r => !r.out && !isBath(r));
  if (ch === 'vacuum' || ch === 'mop') {
    const kit = rooms.find(r => H.spots.some(s => s.room === r.id && ['stove', 'sink', 'fridge'].includes(s.use)));
    const r = ch === 'mop' && kit ? kit : pick(rooms);
    const pts = []; for (let k = 0; k < 4; k++) pts.push(H.clampIn(r.x + 8 + Math.random() * (r.w - 16), r.y + r.face + 6 + Math.random() * Math.max(4, r.h - r.face - 10)));
    choreWalk(H, p, ch, pts, ch === 'mop' ? 12 : 16);
    return true;
  }
  if (ch === 'wipe') {
    const s = pick(H.spots.filter(z => ['sink', 'stove', 'table', 'desk', 'counter'].includes(z.use) && !isBath(z.room) && !H.busy(z, p)));
    if (!s) return false;
    H.goDo(p, s.use); p.chore = 'wipe'; p.forceT = 7 + Math.random() * 5; return true;
  }
  // sweep: the front step, then along the sidewalk, then the neighbor's
  const f = H.plan.front[0], y = H.bottom + T + 9, side = Math.random() < .5 ? -1 : 1;
  choreWalk(H, p, 'sweep', [[f.x, y], [Math.max(8, Math.min(H.ww - 8, f.x + side * 30)), y + 4], [side < 0 ? 6 : H.ww - 6, y + 4]], 10, true);
  return true;
}
function choreWalk(H, p, ch, pts, speed, outside) {
  p.chore = ch; let i = 0;
  const next = q => {
    if (q.chore !== ch) return;
    if (i >= pts.length) { q.chore = null; if (outside) { const u = H.routineSpot(q.id); H.goDo(q, u === 'away' ? 'door' : u); return; } q.state = 'act'; q.timer = 0.6; return; }
    const [x, y] = pts[i++]; q.path = H.route(q.x, q.y, x, y); q.state = 'walk'; q.target = null; q.spot = null; q.speed = speed;
    // at each point he stops and does it properly for a moment, then a shine where he was
    q.after = z => { z.state = 'wait'; z.timer = 1.6 + Math.random() * 1.4; z.actT = 0; z.after = w => { if (!outside) sparkleAt(H, w.x, w.y); next(w); }; };
  };
  next(p);
}

// ---------------------------------------------------------------- visits (Kelly, 2026-12-21)
// Hannah drops by the Baileys' now and then in the afternoon (if both live in town). Alexis and Pablo are best friends:
// one is at the other's place most days, Pablo cleaning room to room and Alexis two steps behind him, talking.
const LIVE = re => Object.keys(S.tenants || {}).find(id => re.test(id) && S.tenants[id].house && S.tenants[id].house !== 'gone');
const houseOf = id => id && S.tenants[id] && S.tenants[id].house;
export function visits(day) {
  day = day || S.day || 1;
  if (visits._d === day && visits._n === Object.keys(S.tenants || {}).length) return visits._v;
  if (typeof PMK.visiting === 'function') {   // Patty's list (who's at whose place today); the hours are mine
    const v = [].concat(PMK.visiting(day) || []).filter(x => x && x.guest && x.lot).map(x => /hannah/.test(x.guest) ? { id: x.guest, at: x.lot, from: 13, to: 16.5 } : { id: x.guest, at: x.lot, from: hash(x.guest + day) % 2 ? 10 : 14, to: hash(x.guest + day) % 2 ? 12.5 : 16.5 });
    visits._d = day; visits._n = Object.keys(S.tenants || {}).length; return (visits._v = v);
  }
  const out = [], han = LIVE(/^lg_hannah(_|$)/), bai = LIVE(/^lg_baileys_/), al = LIVE(/^lg_alexis(_|$)/), pa = LIVE(/^lg_pablo(_|$)/);
  if (han && bai && houseOf(han) !== houseOf(bai) && hash('hannah visits|' + day) % 3 === 0) out.push({ id: han, at: houseOf(bai), from: 13, to: 16.5 });
  if (al && pa && houseOf(al) !== houseOf(pa) && hash('best friends|' + day) % 5 !== 0) { const al2 = day % 2 === 0; out.push({ id: al2 ? al : pa, at: houseOf(al2 ? pa : al), from: 10, to: 18 }); }
  visits._d = day; visits._n = Object.keys(S.tenants || {}).length; return (visits._v = out);
}
const hourOf = H => H.clock() % 24;
// at home their routine says 'away' while they're over at the other place
const kipVisits = () => typeof GM.visitorsAt === 'function';
const hostLots = () => [...new Set(Object.values(S.tenants || {}).map(t => t.house).filter(h => h && h !== 'gone'))];
export function awayVisiting(H, id) {
  if (!FRIEND.test(String(id))) return false;
  if (kipVisits()) return hostLots().some(l => l !== H.lotId && (GM.visitorsAt(l) || []).some(v => v.id === id && v.now));
  const h = hourOf(H); return visits().some(v => v.id === id && v.at !== H.lotId && h >= v.from && h < v.to);
}
function visitors(H) {
  const h = hourOf(H), f = H.plan.front[0];
  const list = kipVisits() ? (GM.visitorsAt(H.lotId) || []).map(v => ({ id: v.id, at: H.lotId, from: v.now ? -1 : 99, to: v.now ? 99 : -1 })) : visits();
  for (const v of list) {
    if (v.at !== H.lotId) continue;
    const p = H.people.find(q => q.id === v.id);
    if (h >= v.from && h < v.to - 0.2 && !p) { const q = H.makePerson(v.id, f.x, H.bottom + T + 10); q.visitor = v; H.people.push(q); H.goDo(q, 'couch'); }
    else if (p && h >= v.to && !p.leaving && p.state !== 'held' && p.state !== 'walk') H.goDo(p, 'away');
  }
  // Hannah over at the Baileys': now and then one of them says something (Kip's visitLine), never over another bubble
  if (typeof GM.visitLine === 'function' && H.people.some(q => q.visitor) && !H.people.some(q => q.bubble || q.bubbles.length) && !(H.pets || []).some(q => q.bubble)) {
    if (H._visT == null) H._visT = H.t; else if (H.t - H._visT > 14 + Math.random() * 10) { H._visT = H.t; const r = GM.visitLine(H.lotId), who = r && H.people.find(q => q.id === r.who); if (who && r.line && who.state !== 'held') H.say(who, r.line, Math.min(4.5, 1.8 + r.line.length * 0.045)); }
  }
}
// the two of them: Alexis two steps behind Pablo, talking; Pablo answers with a word or two now and then
function together(H) {
  const al = H.people.find(p => whoIs(H, p.id) === 'alexis'), pa = H.people.find(p => whoIs(H, p.id) === 'pablo');
  if (!al || !pa) { if (al) al.tagging = false; return; }
  if (!TOGETHER_ON()) { al.tagging = false; return; }
  al.tagging = !['held', 'fall', 'land'].includes(al.state) && !['held', 'fall', 'land'].includes(pa.state) && hourOf(H) >= 8 && hourOf(H) < 22;
  if (!al.tagging) return;
  const back = pa.dir === 'left' ? 10 : pa.dir === 'right' ? -10 : 0, up = pa.dir === 'up' ? 9 : pa.dir === 'down' ? -9 : 0;
  let [tx, ty] = H.clampIn(pa.x + (back || 10), pa.y + up);
  if (H.roomAt(tx, ty) !== H.roomAt(pa.x, pa.y)) [tx, ty] = H.clampIn(pa.x - (back || 10), pa.y - up);
  if (Math.hypot(al.x - tx, al.y - ty) > 7 && (!al.tagT || H.t - al.tagT > 0.7) && al.state !== 'wait') { al.tagT = H.t; al.path = H.route(al.x, al.y, tx, ty); al.state = 'walk'; al.target = null; al.spot = null; al.speed = Math.max(24, (pa.speed || 20) + 6); al.after = q => { q.state = 'act'; q.timer = 1e9; q.dir = pa.x < q.x ? 'left' : 'right'; }; }
}
const PABLO_STANDIN = ['Feet.'];   // the plan's own example; Posey's answers (legends.json pablo.with_alexis) take over
// the together flag alexis_pablo is on unless something turns it off
const TOGETHER_ON = () => !S.flags || (Array.isArray(S.flags) ? !S.flags.includes('alexis_pablo_off') : S.flags.alexis_pablo !== false);

// ---------------------------------------------------------------- hooks the house view calls
export function think(H, p) {
  if (H.home || p.me) return false;
  const w = whoIs(H, p.id);
  if (p.visitor && hourOf(H) >= p.visitor.to) { H.goDo(p, 'away'); return true; }
  if (w === 'pablo') return pabloThink(H, p);
  if (w === 'hannah' && H.plants && !p.visitor && Math.random() < 0.3) {
    const want = H.routineSpot(p.id); if (want === 'bed' || want === 'away') return false;
    const pl = pick(H.plants.floor.filter(q => q.fp)); if (!pl) return false;
    const [tx, ty] = H.clampIn(pl.x - 8, pl.sort + 1); if (Math.hypot(tx - pl.x, ty - pl.sort) > 16) return false;
    p.path = H.route(p.x, p.y, tx, ty); p.state = 'walk'; p.target = null; p.spot = null; p.speed = 26;
    p.after = q => { q.state = 'act'; q.watering = 4 + Math.random() * 3; q.timer = q.watering; q.actT = 0; q.dir = 'right'; };
    return true;
  }
  if (w === 'alexis' && p.tagging) { p.timer = 2; return true; }   // he's with Pablo
  if (p.visitor) { const u = pick(['couch', 'couch', 'table', 'window', 'tv']); if (H.spotFor(p, u)) { H.goDo(p, u); return true; } }
  return false;
}
// animation override: [anim, t] or null
export function anim(H, p) {
  const w = whoIs(H, p.id), id = String(p.id);
  if (w === 'pablo') {
    if (p.wipeSelf > 0 && p.state !== 'walk' && p.state !== 'held') return hasAnim('pablo_wipe') ? ['pablo_wipe', p.actT] : null;
    if (p.chore && (p.state === 'walk' || p.state === 'wait') && p.chore !== 'wipe') { const a = 'pablo_' + p.chore; if (hasAnim(a)) return [a, p.actT]; }
    if (p.chore === 'wipe' && p.state === 'act' && hasAnim('pablo_wipe')) return ['pablo_wipe', p.actT];
  }
  if (/^lg_phil(_|$)/.test(id) && p.state === 'act' && !p.bubble && p.pointAt == null && p.actT > 5 && hasAnim('phil_majestic')) {
    const sp = p.spot && H.spot(p.spot), act = sp ? sp.act : 'idle';
    if (!['sleep', 'sit', 'cook', 'fridge', 'shower', 'toilet', 'back'].includes(act)) return ['phil_majestic', p.actT - 5];
  }
  if (w === 'alexis' && p.state === 'walk' && hasAnim('alexis_walktalk_' + (p.dir || 'down')) && (p.bubble || p.tagging)) return ['alexis_walktalk_' + (p.dir || 'down'), p.actT];
  if (w === 'hannah' && p.watering > 0 && p.state === 'act' && hasAnim('hannah_water')) return ['hannah_water', p.actT];
  if (w === 'alexis' && p.bubble && (p.state === 'act' || p.state === 'wait') && hasAnim('alexis_talk')) {
    const sp = p.spot && H.spot(p.spot), act = sp ? sp.act : 'idle';
    if (!['sleep', 'sit'].includes(act)) return ['alexis_talk', p.actT];
  }
  return null;
}
// every frame, after the people
export function update(H, dt) {
  if (H.home || !H.lotId) return;
  visitors(H); together(H);
  if (H.sparkles) { for (const s of H.sparkles) s.t += dt; H.sparkles = H.sparkles.filter(s => s.t < 0.5); }
  for (const p of H.people) {
    const w = whoIs(H, p.id); if (!w) continue;
    if (w === 'alexis') alexis(H, p, dt);
    if (w === 'hannah' && p.watering > 0) { p.watering -= dt; if (p.state !== 'act') p.watering = 0; }
    if (w === 'pablo') {
      if (p.state === 'held') { p.chore = null; p.grabbed = true; }
      if (p.grabbed && (p.state === 'wait' || p.state === 'act')) { p.grabbed = false; p.wipeSelf = 2.2; }   // he wipes where you grabbed him
      if (p.wipeSelf > 0) p.wipeSelf -= dt;
      // he doesn't sit about (a short sit-down he chose himself is fine)
      if (p.state === 'act' && !p.chore && H.useOf(p) === 'couch' && !(p.forceSit > H.t) && H.routineSpot(p.id) !== 'bed') p.timer = Math.min(p.timer, 0.2);
      if (H.me && p.state !== 'held' && !['fall', 'land'].includes(p.state)) behind(H, p);
    }
  }
}
// the player's own sprite is over: he's behind them with the vacuum
function behind(H, p) {
  const me = H.me, bx = me.dir === 'left' ? 14 : me.dir === 'right' ? -14 : 0, by = me.dir === 'up' ? 12 : me.dir === 'down' ? -12 : 0, room = H.roomAt(me.x, me.y);
  let [tx, ty] = H.clampIn(me.x + (bx || 12), me.y + by);
  if (H.roomAt(tx, ty) !== room) [tx, ty] = H.clampIn(me.x - (bx || 12), me.y - by);   // the wall's there: the other side of them
  p.chore = 'vacuum';
  if (Math.hypot(p.x - tx, p.y - ty) < 6 || (p.behindT && H.t - p.behindT < 0.8)) return;
  p.behindT = H.t; p.path = H.route(p.x, p.y, tx, ty); p.state = 'walk'; p.target = null; p.spot = null; p.speed = 24;
  p.after = q => { q.state = 'act'; q.timer = 2; };
}
// Alexis: a bubble nearly always up. To a person if there's one, to a lamp or the wall if not; in the air too.
const ALEXIS_STANDIN = ['Truthfully, I like a spoon.'];   // Rook's own example from the plan; Posey's lines take over
function alexisLines(key, at) {
  const L = (PMK.PM && PMK.PM.legends && PMK.PM.legends.alexis) || {};
  return [].concat(L[key] || [], key === 'mutter' ? (L.mutters || []).filter(x => !at || !x || !x.at || x.at === at || x.at === 'any') : []).map(x => String(x && (x.line || x.text) || x || '')).filter(Boolean);
}
function alexis(H, p, dt) {
  if (p.hidden || p.leaving) return;
  if (p.bubble || p.bubbles.length) { p.alexGap = 0; return; }
  if (p.answer) {   // Pablo answers once Alexis's bubble is gone, so the two never overlap
    const a = p.answer, pa = H.people.find(q => whoIs(H, q.id) === 'pablo'); p.answer = null;
    if (pa && !pa.bubble && !pa.bubbles.length) { let t = a.line; if (!t) { const L = (PMK.PM && PMK.PM.legends && PMK.PM.legends.pablo) || {}, pool = [].concat(L.with_alexis || []).map(x => String(x && (x.line || x.text) || x || '')).filter(Boolean); t = pick(pool.length ? pool : PABLO_STANDIN); } H.say(pa, t, Math.min(3.5, 1.4 + t.length * 0.04)); p.alexGap = -1.2; return; }
  }
  if (H.talk && H.talk.lines.some(l => l[0] === p.id)) return;
  if (mouthFull(H, p)) return;   // 79: the long pull, holding it in, the cloud: he picks it up again when he shows
  p.alexGap = (p.alexGap || 0) + dt;
  if (p.alexGap < 0.45) return;
  p.alexGap = 0;
  const others = H.people.filter(q => q !== p && !q.hidden && !q.leaving);
  let to = null, bd = 1e9; for (const q of others) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; to = q; } }
  let at = 'any', tx = null;
  if (to) { at = 'person'; tx = to.x; }
  else { const lamp = H.plan.items.find(i => /lamp/.test(String(i.k) + (i.hk || '')) && i.room === H.roomAt(p.x, p.y)); if (lamp) { at = 'lamp'; tx = lamp.x + lamp.w / 2; } else { at = 'wall'; const r = H.roomAt(p.x, p.y); tx = p.x < r.x + r.w / 2 ? r.x : r.x + r.w; } }
  p.talkTo = at; p.talkX = tx;
  let line = p.bit ? talkLine(H, p) : null;
  if (line) {}
  else if (p.state === 'held') { const pool = alexisLines('lifted').concat(alexisLines('held')); if (pool.length) line = pick(pool); }
  else if (p.tagging) {
    const pr = typeof GM.pairLine === 'function' ? GM.pairLine(H.lotId) : null;
    if (pr && pr.line) { line = pr.line; p.answer = pr.answer && pr.answer.line ? pr.answer : null; }
    else { const pool = alexisLines('with_pablo'); if (pool.length) line = pick(pool); p.answer = Math.random() < 0.4 ? { who: 'pablo', line: null } : null; }
  }
  if (!line) { const e = H.engine('mutter', p.id, at === 'person' ? 'any' : at); line = e && typeof e === 'object' ? (e.line || e.text) : e; }
  if (!line) { const sp = p.spot && H.spot && H.spot(p.spot), pool = alexisLines('mutter', sp ? sp.use : null); if (pool.length) line = pick(pool); else { const all = alexisLines('mutter'); if (all.length) line = pick(all); } }
  if (!line) line = pick(ALEXIS_STANDIN);
  H.say(p, String(line), Math.min(5, 2.2 + String(line).length * 0.05));
}

// ---------------------------------------------------------------- stand-in cleaning things (until Mabel's pablo_* frames)
export function drawTool(H, ctx, p) {
  if (whoIs(H, p.id) !== 'pablo') return;
  const ch = p.wipeSelf > 0 && p.state !== 'walk' ? 'cloth' : p.chore; if (!ch) return;
  if (hasAnim('pablo_' + (ch === 'cloth' ? 'wipe' : ch))) return;
  const x = Math.round(p.x), y = Math.round(p.y), R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); }, d = p.dir === 'left' ? -1 : 1, INK = '#2b2340';
  if (ch === 'vacuum' && p.state === 'walk') { R(x + d * 6, y - 12, 1, 11, INK); R(x + d * 7 - 3, y - 2, 6, 3, INK); R(x + d * 7 - 2, y - 1, 4, 1, '#d84a3a'); }
  else if (ch === 'mop' && p.state === 'walk') { R(x + d * 6, y - 13, 1, 12, '#8a6a44'); R(x + d * 6 - 2, y - 1, 5, 2, '#e8e2d0'); }
  else if (ch === 'sweep' && p.state === 'walk') { R(x + d * 6, y - 13, 1, 11, '#8a6a44'); R(x + d * 6 - 2, y - 3, 5, 3, '#d8b04a'); }
  else if (ch === 'wipe' || ch === 'cloth') { const k = Math.floor(H.t * 4) % 2; R(x + 3 + k, y - (ch === 'cloth' ? 14 : 10), 3, 2, '#4ab0d8'); }
}
