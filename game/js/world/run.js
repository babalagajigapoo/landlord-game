// The little-world scenes in the real houses (Clover, 2026-12-23). Each scene file runs unchanged on its own little stage
// (stage.js, never shown); its people, things and words are drawn into the real room every frame, shifted so the scene's
// main piece lands on the real one (couch on the couch, counter run on the counter run) and its floor line on the room's.
// No zoom, no camera, no set: the room's own furniture is what they use. The real tenant plays the part in their own
// look; every other part is a real housemate who's home and free. A scene only starts if the whole of it fits the room
// (fit below). Picking somebody up, a talk, a walk-off: the scene stops at once, its things vanish, everybody is free.
// One a visit at most (planVisit). Nothing is saved. bits.js calls update / sortItems / drawOver / reset.
import * as ST from './stage.js';
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';

// the groups: one JS file (scenes, fit data, art list) and one sheet each, loaded the first time a house is opened
const GROUPS = [{ id: 'w1', js: './w1.js', png: 'assets/world/w1.png' }];
// main-five scenes: only for the one the idea names (44 to 48)
const ONLY = { 14: 'gerald', 44: 'dot', 45: 'gerald', 46: 'roni', 47: 'lonnie', 48: 'feather' };
// the ones that are a bigger event: they come as the rare ones, not every day
const RARE = new Set([5, 7, 24, 125, 117, 106]);
// not in the real rooms (18 neither): these bring their own rooms and people, and play in the eye's window on the map (w6.js; said yes to 2026-12-25)
const OFF = new Set([27, 28, 29, 30, 31, 50, 51, 52, 111, 112, 113, 114, 181, 182]);
const W = { ready: false, loading: null, defs: {}, fit: {}, forbid: {}, coversB: new Set() };
export const ready = () => W.ready;
export function load() {
  if (W.loading) return W.loading;
  return (W.loading = (async () => {
    try {
      await ST.ready();
      for (const g of GROUPS) {
        const mod = await import(g.js);
        for (const k of Object.keys(mod.FIT)) mod.FIT[k].n = +k;
        for (const t of mod.COVERS_BOTTOM || []) W.coversB.add(t);
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = g.png; });
        ST.addPack(mod.ART, img);
        for (const [k, mk] of Object.entries(mod.SCENES)) { const n = +k; if (OFF.has(n)) continue; const def = mk(); def.n = n; await ST.prepDef(def); W.defs[n] = def; W.fit[n] = mod.FIT[k]; }
      }
      W.ready = true;
    } catch (e) { console.warn('world scenes', e); W.ready = false; }
  })());
}
// ------------------------------------------------------------------------------------------------ does it fit this room?
const ROOMTYPE = { living: /^(liv|den|main)(?!_bed)/, kitchen: /^(kitch|main)(?!_bed)/, bedroom: /^(bed|main_bed)/, bath: /^bath/, hall: /^(hall|mud|stairhall)/, desk: /^(office|bed)/ };
const ROLE = { couch: ['couch', 'h_couch', 'h_fancy_couch'], tv: ['tv', 'h_tv'], lamp: ['lamp_floor', 'h_floor_lamp'], plant: ['plant_big', 'h_plant_big', 'plant'],
  fridge: ['fridge'], stove: ['stove'], sink: ['counter_sink'], counter: ['counter', 'counter_sink', 'stove'], table: ['table'], chair: ['chair', 'h_dining_chair'],
  bed: ['bed_double', 'bed_single', 'h_single_bed'], nightstand: ['nightstand'], lamp_table_on: ['lamp_table', 'h_table_lamp'], dresser: ['dresser', 'wardrobe'], wardrobe: ['wardrobe'],
  toilet: ['toilet'], basin: ['sink_bath'], desk: ['desk'], bookshelf: ['bookshelf'], coat_rack: ['coat_rack'], window: ['window'], recliner: ['recliner', 'h_recliner'], door: ['door'], upper: ['upper_cabinet'] };
// the sprite a real piece is drawn with (for the seat helper: hips on this cushion, this armrest in front)
const KITNAME = { couch: 'couch_front', recliner: 'recliner', bed_double: 'bed_double', bed_single: 'bed_single' };
const realName = it => it.frame ? null : (KITNAME[it.k] || it.k);
const foot = it => [it.x + it.w / 2, it.y + it.h - 1];
function piecesIn(H, r) {
  const out = H.plan.items.filter(it => it.room === r && it.w);
  for (const d of H.doors || []) if (!d.v && d.Lo === r) out.push({ k: 'door', x: d.x0, y: r.y + r.face - 8, w: d.x1 - d.x0, h: 8, layer: 'door', room: r });
  return out;
}
// a real piece's floor patch (what you can't stand on or put a thing down on)
const patch = it => [it.x + 1, it.y + it.h - Math.min(9, Math.max(4, it.h * 0.35)), it.x + it.w - 1, it.y + it.h - 0.5];   // (standing right up against the front is fine)
const hits = (b, q) => b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3];
function place(H, F, r, items, T, used, free, why) {
  const X = x => ST.worldX(T, x), fb = r.y + r.face;
  const sol = items.filter(it => it.layer === 'solid' && !used.has(it)), solid = sol.map(patch);
  let bad = 0;
  // standing free on the floor: nobody half hidden behind a real piece just in front of them either
  if (free) for (const [x, y, kind] of F.pts) { if (kind) continue; const wx = X(x), wy = y + T.dy; const hid = sol.find(it => it.h > 6 && it.x + 2 < wx + 4 && wx - 4 < it.x + it.w - 2 && it.y + it.h > wy + 1 && it.y + it.h <= wy + 14 && it.y < wy - 2); if (hid) { if (why) why.push(`  behind ${hid.k} at ${wx | 0},${wy | 0}`); return false; } }
  for (const [x, y, kind, w] of F.pts) {
    const wx = X(x), wy = y + T.dy, lo = kind ? r.y - 30 : fb - 3;
    if (wx - 2 < r.x + 2 || wx + 2 > r.x + r.w - 2 || wy < lo || wy > r.y + r.h + 1) { if (why) why.push(`  out ${kind} ${wx | 0},${wy | 0} room ${r.x},${r.y} ${r.w}x${r.h} lo ${lo}`); return false; }
    // a thing on the wall (a shadow, a mark) doesn't go over a real door, window or picture
    // (a pan on the stove, a cup on the counter: in front of the wall, so that's fine)
    if (kind && y <= 57 && ![...used].some(it => it.layer === 'solid' && it.x <= wx && wx <= it.x + it.w)) { const wl = items.find(it => !used.has(it) && (it.layer === 'wall' || it.layer === 'door') && it.x < wx + w / 2 && wx - w / 2 < it.x + it.w); if (wl) { if (why) why.push(`  on the wall over ${wl.k} at ${wx | 0}`); return false; } }
    if (kind >= 2) continue;   // up on something, or carried along the wall
    const box = kind ? [wx - w / 2, wy - 3, wx + w / 2, wy + 0.5] : [wx - 3, wy - 1.5, wx + 3, wy + 0.5];
    if (solid.some(q => hits(box, q))) { bad++; if (why) why.push(`  bump ${kind} ${wx | 0},${wy | 0} on ${sol[solid.findIndex(q => hits(box, q))].k}`); }
  }
  // the counters and the fridge they use: nobody stands inside or behind them
  const backs = [...used].filter(it => it && /^(counter|counter_sink|stove|fridge|sink_bath|toilet|dresser|wardrobe|bookshelf)$/.test(it.k));
  for (const [x, y, kind] of F.pts) { if (kind) continue; const wx = X(x), wy = y + T.dy; const b = backs.find(it => it.x + 2 < wx && wx < it.x + it.w - 2 && wy < it.y + it.h - 1 && wy > it.y); if (b) { if (why) why.push(`  inside ${b.k} at ${wx | 0},${wy | 0}`); return false; } }
  return bad <= (F.pts.length > 60 ? 1 : 0);
}
// scene things that stand in for a real piece: they need that piece right there (and some hide it while they're out)
const STANDP = { nosy_window: 'window', curtain_hide_blue: 'window', cold_fridge: 'fridge', fridge_art: 'fridge', tip_lamp: 'lamp', mail_door: 'door', bath_door: 'door', spat_drawer: 'counter' };
// pieces a scene can't do without that nobody happens to touch in it (the lamp they click, the stove the egg goes up from)
const XROLE = { 4: { table: ['table', 72, 84] }, 9: { lamp: ['lamp_floor_off', 24, 82] }, 12: { counter: ['stove', 54, 63] }, 6: { counter: ['stove', 54, 63] }, 14: { fridge: ['fridge_closed', 112, 63] } };
// scenes that work in more kinds of room than the one they were made in
const ALTROOM = { 26: /^(liv|den|main|bed)/ };
// scenes whose things are cut for one exact piece (the fitted sheet is the double bed's size)
const NEED = { 5: ['bed_double'], 125: ['bed_double'] };
export const SKIPP = new Set(['spat_drawer']);
const HIDEP = new Set(['nosy_window', 'cold_fridge', 'tip_lamp']);
function withStand(F) {
  if (F._st) return F._st;
  const roles = F.roles.slice(), piece = Object.assign({}, F.piece), hide = [];
  for (const [role, pc] of Object.entries(XROLE[F.n] || {})) if (!roles.includes(role)) { roles.push(role); piece[role] = pc; }
  for (const [nm, role] of Object.entries(STANDP)) {
    const p0 = (F.props0 || {})[nm]; if (!p0 || p0[2]) continue;
    // a thing ON the piece (art on the fridge door, the drawer in the counter): line up on the stage's own piece under it
    let pc = [nm, p0[0], p0[1]];
    if (!HIDEP.has(nm)) { let best = null; for (const q of F.setp || []) if (q[0] === role && (!best || Math.abs(q[2] - p0[0]) < Math.abs(best[2] - p0[0]))) best = q; if (best && Math.abs(best[2] - p0[0]) < 20) pc = [best[1], best[2], best[3]]; }
    if (!roles.includes(role)) { roles.push(role); piece[role] = pc; }
    else if (HIDEP.has(nm)) piece[role] = [nm, p0[0], p0[1]];   // it's drawn instead of the piece: line it up on the piece
    if (HIDEP.has(nm)) hide.push(role);
  }
  // the stand-ins themselves sit where the real piece is: they don't count as bumping into things
  const at = Object.keys(STANDP).map(nm => (F.props0 || {})[nm]).filter(Boolean);
  const pts = F.pts.filter(q => !(q[1] >= 0 && q[2] && at.some(p0 => Math.abs(q[0] - p0[0]) <= 3 && Math.abs(q[1] - p0[1]) <= 3)));
  return (F._st = Object.assign({}, F, { roles, piece, hide, pts, n: F.n }));
}
// (a stand-in drawn instead of the real piece: never the player's own furniture, which can be any colour or style)
// how far off a piece may be: a run of counters is one long thing, anything else has to be right there
const tol = it => /^(counter|counter_sink|stove|upper_cabinet)$/.test(it.k) ? 6 : -1;
function tryRoom(H, p, F, r, mir) {
  const roles = F.roles, items = piecesIn(H, r), fb = r.y + r.face, why = H.wrWhy;
  const kinds = role => (role === roles[0] && NEED[F.n]) || ROLE[role] || [];
  if (why) why.push(`room ${r.id} ${r.x},${r.y} ${r.w}x${r.h} mir ${mir} roles ${roles} items ${items.map(i => i.k + '@' + (i.x | 0) + '+' + (i.w | 0)).join(' ')}`);
  const tries = [], seen = new Set();
  const add = T => { const k = T.dx + ',' + T.dy; if (!seen.has(k)) { seen.add(k); tries.push(T); } };
  if (!roles.length) {
    // no piece to line up with: anywhere along the floor where nobody walks into the real furniture
    let lo = 1e9, hi = -1e9; for (const q of F.pts) { lo = Math.min(lo, q[0]); hi = Math.max(hi, q[0]); }
    const c = (lo + hi) / 2, base = Math.round(fb - 56);
    for (let k = 0; k < 40; k++) { const dx = Math.round(r.x + r.w / 2 - c + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 4); for (const ddy of [0, 2, -2, 4]) add({ dx, dy: base + ddy, mir, c }); }
  } else {
    // line any one of the scene's pieces up on a real one of the same kind, then the others have to be there too
    const c = F.piece[roles[0]][1];
    for (const role of roles) { const s0 = F.piece[role]; if (!s0) continue; const sx = mir ? 2 * c - s0[1] : s0[1];
      for (const it of items) if (kinds(role).includes(it.k) && !(it.frame && (F.hide || []).includes(role))) { const [fx, fy] = foot(it); add({ dx: Math.round(fx - sx), dy: Math.round(fy - s0[2]), mir, c }); } }
  }
  if (roles.length && !tries.length) return null;
  for (const T of tries) {
    const X = x => ST.worldX(T, x); let ok = true; const used = new Set(), byRole = {};
    for (const role of roles) {
      const s1 = F.piece[role]; if (!s1) continue; const wx = X(s1[1]), wy = s1[2] + T.dy;
      const m = items.find(it => kinds(role).includes(it.k) && !(it.frame && (F.hide || []).includes(role)) && it.x - tol(it) <= wx && wx <= it.x + it.w + tol(it) && Math.abs(foot(it)[1] - wy) <= 9 && !(role === 'bed' && H.spots.some(sp => sp.item === it && sp.use === 'bed' && sp.owner && sp.owner !== p.id)));
      if (!m) { ok = false; if (why && tries.length < 30) why.push(` no ${role} near ${wx | 0},${wy | 0}`); break; } used.add(m); byRole[role] = m;
    }
    if (!ok) continue;
    const an = roles.length ? byRole[roles[0]] : null;
    if (an && H.isBroken && H.spots.some(sp => sp.item === an && H.isBroken(sp))) continue;
    if (place(H, F, r, items, T, used, !an, why && tries.length < 30 ? why : null)) return { room: r, anchor: an, T, used: [...used], hide: (F.hide || []).map(k => byRole[k]).filter(it => it && it.layer !== 'door') };
  }
  return null;
}
// ------------------------------------------------------------------------------------------------ out on the lawn
// The lawn below the house, as the house view draws it: from the front wall down to the bottom of the picture (about 43 px).
// The stage's yard is a house wall with the back door and the lawn under it; its porch is the house front with the door.
// So: the stage's wall line on the front wall, the stage's door on the real front door (or a little either side of it
// when the house is narrow), and the whole scene has to stay on the lawn, nobody above the wall line.
const OUTSET = { yard: { door: 58, wall: 50 }, porch: { door: 64, wall: 58 } };
const SEASON = { 64: ['summer'], 61: ['spring', 'summer', 'fall'] };
function outsideNow(n) {
  const h = G.hour ? G.hour() : 12; if ((S.energy || 0) < 1 || h >= 20 || h < 7) return false;   // not at night
  let se = 'summer', we = 'clear'; try { se = G.seasonNow(); we = G.weatherToday(); } catch (e) {}   // the same season and weather the map shows
  if (['rain', 'snow', 'wind'].includes(we)) return false;
  return !SEASON[n] || SEASON[n].includes(se);
}
function fitOut(H, p, F) {
  const O = OUTSET[F.set], top = H.out.y, bot = H.wh, why = H.wrWhy;
  // what stays standing in the scene, by its whole width; and what it has to stay clear of: the front walks, and whatever already stands on this lawn (H.lawnTaken, js/stuff.js)
  const things = Object.entries(F.props0 || {}).filter(([k]) => !/shadow|spray|splash|puddle|drop|jet/.test(k)).map(([, q]) => [q[0] - (q[3] || 8) / 2, q[0] + (q[3] || 8) / 2]);
  const no = (H.plan.front || []).map(f => [f.x - 7, f.x + 7]).concat(H.lawnTaken ? H.lawnTaken() : []), room = dx => Math.min(99, ...things.flatMap(([a, b]) => no.map(([c, d]) => Math.max(c - b - dx, a + dx - d))));
  const spots = (H.plan.front || []).flatMap(f => { const L = []; for (let off = -H.ww; off <= H.ww; off += 4) L.push([f, off]); return L; }).map(([f, off]) => ({ f, off, free: room(Math.round(f.x - O.door + off)) })).filter(q => q.free >= 0);
  spots.sort((a, b) => (b.off === 0) - (a.off === 0) || b.free - a.free || Math.abs(a.off) - Math.abs(b.off));      // at the door when it's clear there, else the freest
  for (const { f, off } of spots) for (const mir of [false]) {   // (never mirrored: the signs would read backwards)
    const T = { dx: Math.round(f.x - O.door + off), dy: Math.round(top - O.wall), mir, c: O.door };
    let ok = true;
    for (const [x, y, kind, w] of F.pts) {
      const wx = ST.worldX(T, x), wy = y + T.dy, half = kind === 1 ? (w || 0) / 2 : 0;
      if (wx - half < 3 || wx + half > H.ww - 3 || wy > bot + 4 || (kind === 0 && y < O.wall - 2) || (kind !== 0 && wy < top - 40)) { ok = false; if (why) why.push(` lawn ${off} mir ${mir}: out at ${wx | 0},${wy | 0}`); break; }
    }
    if (ok) return { room: H.out, anchor: null, T, used: [], hide: [], out: true };
  }
  return null;
}
function fitFor(H, p, n) {
  const F0 = W.fit[n], def = W.defs[n]; if (!F0 || !def) return null; const F = withStand(F0);
  if (OUTSET[F.set]) { const C = H._wrFit || (H._wrFit = {}), key = n + '|lawn'; if (!(key in C)) C[key] = H.out && H.plan ? fitOut(H, p, F) : null; return C[key]; }
  const re = ALTROOM[n] || ROOMTYPE[F.set]; if (!re) return null;
  // (two homes under one roof, a_ and b_: only rooms on the person's own side)
  const side = id => (/^([a-z])_(?=[a-z]{3})/.exec(id) || [])[1] || '', base = id => id.replace(/^[a-z]_(?=[a-z]{3})/, '');
  const mine = H.roomAt ? H.roomAt(p.x, p.y) : null, mySide = mine && mine.id ? side(mine.id) : '';
  const key = n + '|' + mySide + (F.roles[0] === 'bed' ? '|' + p.id : ''), C = H._wrFit || (H._wrFit = {});   // (once a visit; the bed ones per person)
  if (key in C) return C[key];
  let got = null;
  for (const r of H.rooms) { if (r.out || !re.test(base(r.id)) || side(r.id) && mySide && side(r.id) !== mySide) continue; got = tryRoom(H, p, F, r, false) || tryRoom(H, p, F, r, true); if (got) break; }
  if (H.wrWhy && !H.rooms.some(r => !r.out && re.test(base(r.id)))) H.wrWhy.push('no room like ' + re + ' in ' + H.rooms.map(r => r.id).join(' '));
  return (C[key] = got);
}
const looksDressed = L => !!L && L.top && L.top !== 'none' && (W.coversB.has(L.top) || L.bottom && !['none', 'boxers'].includes(L.bottom));
// dressed in every pose this scene uses (some poses have no skirt or no tank top drawn for some bodies: then not this look)
function dressedFor(L, n) {
  if (!looksDressed(L)) return false;
  const f = (W.fit[n] || {}).forbid; if (!f || !f.length) return true;
  const b = L.body || 'small', fb = W.forbid[n] || (W.forbid[n] = new Set(f));
  if (fb.has(`top:${L.top}:${b}`)) return false;
  if (!W.coversB.has(L.top) && fb.has(`bottom:${L.bottom}:${b}`)) return false;
  return true;
}
// wanted for something: a text waiting, a problem opened today, a visit now or within the hour
function wanted(H, p) {
  try { if ((S.msgs.unread || {})[p.id] || ((S.msgs.pending || {})[p.id] || []).length) return true; } catch (e) {}
  if (G.problemsAt(H.lotId).some(x => x.opened === (S.day || 1))) return true;
  try { const h = H.clock(); if ((G.visitorsAt(H.lotId) || []).some(v => v.now || (v.from >= h && v.from < h + 1))) return true; } catch (e) {}
  return false;
}
// bits.js asks before it picks: can p play scene b here and now?
export function fits(H, p, b, CAST, clean) {
  if (!W.ready || clean) return false;
  const n = b.scene;
  if (H.real(p.id) || H.minor(p.id)) return false;
  // never in the homes of the real people (the Baileys, Phil, Hannah, Alexis, Pablo) or where a kid lives
  if (H.people.some(q => !q.pet && (H.real(q.id) || H.minor(q.id))) || G.tenantsIn(H.lotId).some(id => H.real(id) || H.minor(id))) return false;
  if (H.prot && G.tenantsIn(H.lotId).some(id => H.prot(id))) return false;
  if (CAST.has(p.id) && ONLY[n] !== p.id) return false;   // the main five: only their own
  if (!CAST.has(p.id) && ONLY[n]) return false;
  if (!CAST.has(p.id) && !dressedFor(H.lookOf(p.id), n)) return false;
  if (wanted(H, p)) return false;
  return !!fitFor(H, p, n);
}

// ------------------------------------------------------------------------------------------------ one a visit
// When a house opens, about two visits in three get one scene. It's picked right then and its things are put in the room
// straight away (the broom, the remote, the boot), so nothing pops in while you watch; the tenant goes and starts it within
// the first half minute or so. Not the same one again in that house for a good while; new ones first. Nothing is saved:
// what each house has had lives in memory for the session.
const heldNow = p => ['held', 'fall', 'land'].includes(p.state);
const MAIN5 = /^(dot|roni|gerald|lonnie|feather)$/;
// the scenes that end with somebody staying put (asleep in the sheet): they stay like that till you touch them or leave
const HOLD = new Set([5, 13, 24]);   // (asleep in the sheet, asleep standing in the tree pose, asleep on the air mattress)
// the stage's own piece drawn instead of the real one (the bare mattress)
const SETDRAW = { 5: ['bed'] };
// the things a scene leaves that always stay till you leave (the bare bed and its sheet, Kelly's note)
const STAYS = { 5: /^(bed_hide_pillows|sheet_bed)$/ };
// 14 needs the dark: only at night, with the player out of energy
const WHEN = { 14: () => { const h = G.hour ? G.hour() : 12; return (S.energy || 0) < 1 && (h >= 20 || h < 5); } };
const seatStuff = nm => /^(seat_feet_shadow|seat_dent|arm_)/.test(nm);
const seen = {};          // lot -> { scene: day }
const seenToday = {};     // scene -> day (spread them round the houses)
function free(H, q) { return !!q && H.people.includes(q) && !q.pet && !q.me && !q.bit && !q.scene && !q.hidden && !q.leaving && !q.voice && !q.visitor && !heldNow(q) && q.state === 'act' && !q.wet && !(q.angry > 0); }
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const favorite = (id, n) => hash(id + ':' + n) % 4 === 0;
// can p play scene n here (and who with)?
function castFor(H, p, n) {
  const F = W.fit[n]; if (!F || !W.defs[n]) return null;
  if (WHEN[n] && !WHEN[n]()) return null;
  if (OUTSET[F.set] && !outsideNow(n)) return null;
  if (MAIN5.test(p.id) ? ONLY[n] !== p.id : (ONLY[n] || !dressedFor(H.lookOf(p.id), n))) return null;
  if (H.real(p.id) || H.minor(p.id) || wanted(H, p)) return null;
  let mate = null;
  if (F.people >= 2) { mate = H.people.find(q => q !== p && !q.pet && !q.me && !MAIN5.test(q.id) && !H.real(q.id) && !H.minor(q.id) && !q.visitor && dressedFor(H.lookOf(q.id), n) && !wanted(H, q)); if (!mate) return null; }
  const fit = fitFor(H, p, n); return fit ? { fit, mate } : null;
}
function houseOk(H) {
  if (!W.ready || !H.lotId || H.home || (H.clean && H.clean())) return false;
  if (H.people.some(q => !q.pet && (H.real(q.id) || H.minor(q.id))) || G.tenantsIn(H.lotId).some(id => H.real(id) || H.minor(id))) return false;
  return true;
}
function planVisit(H) {
  H.wrVisit = { t: H.t };
  if (!houseOk(H)) { H.wrVisit.why = 'house'; return; }
  if (Math.random() > 2 / 3) { H.wrVisit.why = 'not this time'; return; }
  const day = S.day || 1, mem = seen[H.lotId] || (seen[H.lotId] = {}), opts = [];
  for (const p of H.people) {
    if (p.pet || p.me) continue;
    for (const k of Object.keys(W.defs)) {
      const n = +k; if (mem[n] && day - mem[n] < 7) continue;    // not again here for a week of game days
      const c = castFor(H, p, n); if (!c) continue;
      let w = favorite(p.id, n) ? 3 : 1; if (RARE.has(n)) w *= 0.3; if (seenToday[n] === day) w *= 0.4; if (ONLY[n]) w *= 2;
      opts.push({ p, n, c, w });
    }
  }
  if (!opts.length) { H.wrVisit.why = 'nothing fits'; return; }
  // (one whose things would cut a way through the house off: drop it and pick again)
  let run = null, o = null;
  for (let k = 0; k < 6 && opts.length && !run; k++) {
    let r = Math.random() * opts.reduce((a, q) => a + q.w, 0); o = opts[0];
    for (const q of opts) { r -= q.w; if (r <= 0) { o = q; break; } }
    run = prepare(H, o.p, o.n, o.c);
    if (!run) { const bad = o.n; for (let i = opts.length - 1; i >= 0; i--) if (opts[i].n === bad) opts.splice(i, 1); }
  }
  if (!run) { H.wrVisit.why = 'would block'; return; }
  run.at = H.t + 3 + Math.random() * 12; run.giveUp = run.at + 45;
  mem[o.n] = day; seenToday[o.n] = day; H.wrVisit.n = o.n; H.wrVisit.who = o.p.id;
}
// the scene made and stepped once: its first things are in the room from now on
function prepare(H, p, n, c) {
  const def = W.defs[n], F = W.fit[n], fit = c.fit, mate = c.mate;
  const who = [p, mate].filter(Boolean).slice(0, Math.max(1, F.people));
  const spec = q => MAIN5.test(q.id) ? q.id : Object.assign({}, H.lookOf(q.id), { dressed: true });
  const cast = (def.cast || []).map((x, i) => i < who.length ? spec(who[i]) : x);
  const an = fit.anchor, aRole = F.roles[0];
  const def2 = Object.assign({}, def, { cast, play: function* (s) {
    // the stage's main piece is drawn the way the real one is, so the seat helper puts hips on this cushion
    if (an && (aRole === 'couch' || aRole === 'recliner')) { const it = s.set.get(aRole); if (it) { const nm = realName(an); if (nm && ST.pieceSize(nm)[0]) it.name = nm; } }
    yield* def.play(s);
  } });
  let s; try { s = ST.makeScene(def2, 1); s.step(ST.STEP); } catch (e) { console.warn('scene', n, e); return null; }
  try { uk.SND.need(ST.soundsOf(def)); } catch (e) {}
  const run = { n, s, T: fit.T, room: fit.room, anchor: an, hide: (fit.hide || []).slice(), cast: who.map((q, i) => ({ p: q, a: s.actors[i], at: F.start[i] })), acc: 0, phase: 'wait', wt: 0, grid: null };
  if (SETDRAW[n] && an) run.hide.push(an);
  for (const it of run.hide) it._bitHide = true;
  if (!blockFloor(H, run)) { for (const it of run.hide) it._bitHide = false; return null; }
  s.onSound = name => { if (H.bitLog) H.bitLog.push(['sfx', name]); if (H.isClose && H.isClose()) try { uk.sfx(name, { vol: 0.8, by: 'house_scene' }); } catch (e) {} };
  const say0 = s.say.bind(s);
  s.say = (a, text, secs = 1.4) => { say0(a, text, secs); const q = run.cast.find(x => x.a === a); if (q) { q.p.bubbles = []; q.p.bubble = { text: String(text), secs }; } };
  (H.scenes || (H.scenes = [])).push(run);
  if (H.bitLog) H.bitLog.push(['scene_ready', p.id, n, mate ? mate.id : '']);
  return run;
}
// the big things on the floor (the treadmill, the mattress, the little table) block the walking map like furniture,
// and only where that cuts nobody off from anywhere
function blockFloor(H, run) {
  const g = H.grid; if (!g || !H.reach || !H.plan || !H.plan.front || !H.plan.front[0]) return true;
  const big = run.s.props.filter(q => !q.gone && !q.heldBy && !q.lift && !seatStuff(q.name) && !STANDP[q.name] && q.size()[0] >= 14);
  if (!big.length) return true;
  const count = a => { let c = 0; for (let i = 0; i < a.length; i++) c += a[i]; return c; };
  const before = count(H.reach()), keep = g.walk.slice();
  let cells = 0;
  for (const q of big) {
    const [w] = q.size(), x = ST.worldX(run.T, q.x), y = q.y + run.T.dy, x0 = x - w / 2, x1 = x + w / 2;
    for (let yy = y - 5; yy <= y + 1; yy += g.c) for (let xx = x0; xx <= x1; xx += g.c) if (g.free(xx, yy)) cells++;
    g.block(x0, y - 5, x1, y + 1);
  }
  if (before - count(H.reach()) > cells + 2) { g.walk = keep; return false; }
  run.grid = keep; return true;
}
function startWalk(H, run) {
  run.phase = 'walk'; run.wt = 0;
  for (const c of run.cast) {
    const q = c.p; q.scene = run; q.pointAt = null; q.bubble = null; q.bubbles = []; q.bit = null; q.anim = null;
    const rx = ST.worldX(run.T, c.at[0]), ry = c.at[1] + run.T.dy, [tx, ty] = run.room && run.room.out ? [rx, ry] : H.clampIn(rx, ry); c.there = false;
    if (Math.hypot(tx - q.x, ty - q.y) < 3) { c.there = true; q.state = 'act'; q.timer = 1e9; q.path = []; q.after = null; continue; }
    q.path = run.room && run.room.out ? H.route(q.x, q.y, ...H.clampIn(tx, ty)).concat([[tx, ty]]) : H.route(q.x, q.y, tx, ty); q.state = 'walk'; q.target = null; q.spot = null; q.speed = 30; q.forceT = 0;
    q.after = z => { if (z.scene !== run) return; c.there = true; z.state = 'act'; z.timer = 1e9; z.path = []; z.after = null; };
  }
  if (H.bitLog) H.bitLog.push(['scene', run.cast[0].p.id, run.n]);
}
function sync(H, run) {
  for (const c of run.cast) {
    const a = c.a; if (!a) continue;
    c.p.x = ST.worldX(run.T, a.x); c.p.y = a.y + run.T.dy; c.p.hz = a.lift || 0; c.p.seatUp = null;
  }
}
function freeCast(H, run) {
  for (const c of run.cast) {
    const q = c.p; if (q.scene !== run) continue; q.scene = null; q.hz = 0; q.hit = null;
    if (heldNow(q)) continue;
    if (q.state === 'walk' && q.after) q.after = null;
    if (!(run.room && run.room.out)) { const [x, y] = H.clampIn(q.x, q.y); q.x = x; q.y = y; }   // (out on the lawn: they stay where they are)
    if (q.state === 'act') { q.timer = 0.4 + Math.random() * 0.6; q.spot = null; }
    q.bitNext = H.t + 22 + Math.random() * 26;
  }
}
// how it ends. 'ok': the mess stays (what's on the floor), the stand-ins give the real piece back.
// Anything else (picked up, talked to, the house closing): its things are gone and everybody's free.
export function stop(H, run, why) {
  if (H.wrSnap) H.wrSnap('before', run, why);   // (the test pages: the last frame of the scene and the first one after)
  H.scenes = (H.scenes || []).filter(r => r !== run); hums(H); if (why !== 'ok') try { uk.SND.hush('house_scene'); } catch (e) {}
  if (run.phase !== 'wait' && run.phase !== 'never') H.wrFiveAt = H.t + 40;
  freeCast(H, run);
  const stays = STAYS[run.n], left = H.wrLeft || (H.wrLeft = []);
  // (a stand-in stays too: the lamp that fell stays down, the real one comes back when the player has left)
  const keep = why === 'ok' || why === 'held' ? run.s.props.filter(q => !q.gone && !q.heldBy && !seatStuff(q.name) && !SKIPP.has(q.name)) : stays ? run.s.props.filter(q => !q.gone && stays.test(q.name)) : [];
  const set = SETDRAW[run.n] && (keep.length || stays) ? SETDRAW[run.n] : null, standing = keep.some(q => STANDP[q.name]);
  const stillHidden = run.hide.filter(it => standing || set && it === run.anchor);
  if (keep.length || set) left.push({ s: run.s, T: run.T, props: keep, set, hide: stillHidden, run });
  for (const it of run.hide) if (!stillHidden.includes(it)) it._bitHide = false;
  if (!keep.length && run.grid && H.grid) H.grid.walk = run.grid;   // nothing left on the floor: the walking map as it was
  if (H.bitLog) H.bitLog.push(['scene_end', run.n, why]);
  if (H.wrSnap) H.wrSnap('after', run, why);
}
// the sounds that go on (a treadmill): only close up, and gone with the scene
function hums(H) {
  const L = {}; if (H.isClose && H.isClose()) for (const r of H.scenes || []) if (r.phase === 'play' && r.s.loops) for (const n of r.s.loops) L[n] = 0.8;
  const key = Object.keys(L).join(); if (key !== (H._wrHum || '')) { H._wrHum = key; try { uk.SND.scene('house_scene', key ? L : null); } catch (e) {} }
}
export function update(H, dt) { step(H, dt); hums(H); }
function step(H, dt) {
  // (the high five, bits.js, waits while a scene goes and for 40 s after one ends: it checks H.bitTouchT right after this)
  if (H.t < (H.wrFiveAt || 0) || (H.scenes || []).some(r => r.phase === 'walk' || r.phase === 'play')) H.bitTouchT = Math.max(H.bitTouchT || 0, H.t);
  if (!W.ready || !H.lotId || H.home) return;
  if (!H.wrVisit) planVisit(H);
  if (!H.scenes || !H.scenes.length) return;
  for (const run of H.scenes.slice()) {
    if (run.phase === 'wait') {
      if (H.t < run.at) continue;
      if (H.t > run.giveUp) { run.phase = 'never'; continue; }   // (it never got going: its things just stay where they are)
      if (H.talk || !run.cast.every(c => free(H, c.p) && !wanted(H, c.p))) continue;
      startWalk(H, run); continue;
    }
    if (run.phase === 'never') continue;
    // anybody taken away (held, talked to, sent off): stop at once
    if (run.phase === 'walk') {
      run.wt += dt;
      if (run.cast.some(c => c.p.scene !== run || heldNow(c.p) || c.p.leaving || c.p.hidden || !H.people.includes(c.p) || !c.there && c.p.state !== 'walk') || H.talk || run.wt > 25) { stop(H, run, 'walk'); continue; }
      if (!run.cast.every(c => c.there)) continue;
      run.phase = 'play'; sync(H, run);
      continue;
    }
    const gone = run.cast.find(c => c.p.scene !== run || c.p.state !== 'act' || heldNow(c.p) || c.p.leaving || c.p.hidden || !H.people.includes(c.p));
    if (gone || H.talk) { stop(H, run, run.phase === 'hold' ? 'held' : gone ? 'broken ' + gone.p.id + ' ' + gone.p.state : 'talk'); continue; }
    if (run.phase === 'hold') { sync(H, run); continue; }
    run.acc += Math.min(dt, 0.1);
    while (run.acc >= ST.STEP && !run.s.done) { run.acc -= ST.STEP; run.s.step(ST.STEP); }
    if (run.s.done) {
      if (HOLD.has(run.n)) { run.phase = 'hold'; H.wrFiveAt = H.t + 40; sync(H, run); if (H.bitLog) H.bitLog.push(['scene_hold', run.n]); continue; }
      stop(H, run, 'ok'); continue;
    }
    sync(H, run);
  }
}
export function reset(H) {
  for (const run of (H.scenes || []).slice()) stop(H, run, 'reset');
  for (const L of H.wrLeft || []) for (const it of L.hide || []) it._bitHide = false;
  H.scenes = []; H._wrFit = null; H.wrLeft = null; H.wrVisit = null;
}
// Armrests over a sitter: the real piece's own pixels, cut out where the stage's armrest is. So the colour, the cloth and
// the style are always the real couch's (a tenant's tinted one, the player's own), never the stage's.
// the scene's own blanket on the real bed: its folds, the real bed's colour
const MATCHP = new Set(['bed_mess']);
const SKIPARM = { has: nm => SKIPP.has(nm) || nm.startsWith('arm_') || MATCHP.has(nm) };
function box(c) {   // what's drawn on a canvas: [x0, y0, x1, y1]
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1];
}
const PAD = 24, canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function armMap(H, run, p) {
  const C = run._arm || (run._arm = {}), nm = p.name.slice(4); if (nm in C) return C[nm];
  const it = run.anchor, st = run.s.set.items.find(q => q.name === nm && !q.gone); if (!it || !st) return (C[nm] = null);
  // where the stage piece and the real piece are drawn, in the house's own pixels
  const W0 = it.w + PAD * 4, H0 = it.h + PAD * 4, ox = it.x - PAD * 2, oy = it.y - PAD * 2, night = S.energy <= 0;
  const a = canvasOf(W0, H0), ga = a.getContext('2d'); ga.translate(-ox, -oy); ST.drawSetItemNow(ga, run.s, run.T, st);
  const b = canvasOf(W0, H0), gb = b.getContext('2d'); gb.translate(-ox, -oy); H.drawItem(gb, it, (x, y, w, h, c) => { gb.fillStyle = c; gb.fillRect(x, y, w, h); }, night);
  const sa = box(a), sb = box(b); if (!sa || !sb) return (C[nm] = null);
  return (C[nm] = { ox, oy, W0, H0, sa, sb, night });
}
function drawArm(H, ctx, run, p) {
  const m = armMap(H, run, p); if (!m) return;
  const c = run._armC || (run._armC = canvasOf(m.W0, m.H0)), g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height);
  // the stage's armrest, stretched from the stage piece's box onto the real piece's box
  const [a0, a1, a2, a3] = m.sa, [b0, b1, b2, b3] = m.sb, sx = (b2 - b0) / (a2 - a0), sy = (b3 - b1) / (a3 - a1);
  g.translate(b0, b1); g.scale(sx, sy); g.translate(-a0, -a1); g.translate(-m.ox, -m.oy); ST.drawPropNow(g, run.T, p);
  // ...filled with the real piece
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in'; g.translate(-m.ox, -m.oy);
  H.drawItem(g, run.anchor, (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }, m.night);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
  ctx.drawImage(c, m.ox, m.oy);
}
function drawMatched(H, ctx, run, p) {
  const it = run.anchor; if (!it) { ST.drawPropNow(ctx, run.T, p); return; }
  const ox = it.x - PAD * 2, oy = it.y - PAD * 2, W0 = Math.ceil(it.w + PAD * 4), H0 = Math.ceil(it.h + PAD * 4);
  const a = run._mA || (run._mA = canvasOf(W0, H0)), b = run._mB || (run._mB = canvasOf(W0, H0)), ga = a.getContext('2d'), gb = b.getContext('2d');
  ga.setTransform(1, 0, 0, 1, 0, 0); ga.globalCompositeOperation = 'source-over'; ga.clearRect(0, 0, W0, H0); ga.translate(-ox, -oy); ST.drawPropNow(ga, run.T, p);
  gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalCompositeOperation = 'source-over'; gb.clearRect(0, 0, W0, H0); gb.drawImage(a, 0, 0);
  gb.globalCompositeOperation = 'source-in'; gb.translate(-ox, -oy); H.drawItem(gb, it, (x, y, w, h, col) => { gb.fillStyle = col; gb.fillRect(x, y, w, h); }, S.energy <= 0);
  gb.setTransform(1, 0, 0, 1, 0, 0); gb.globalCompositeOperation = 'source-over';
  ga.setTransform(1, 0, 0, 1, 0, 0); ga.globalCompositeOperation = 'color'; ga.drawImage(b, 0, 0); ga.globalCompositeOperation = 'source-over';
  ctx.drawImage(a, ox, oy);
}
// the house's sorted list: the cast's own drawing comes out, the scene's goes in
export function sortItems(H, ctx, items) {
  for (const L of H.wrLeft || []) {
    ST.drawProps(ctx, L.props.filter(q => !(L.run.anchor && MATCHP.has(q.name))), L.T, items); if (L.set) ST.drawSet(ctx, L.s, L.T, items, L.set);
    if (L.run.anchor) for (const q of L.props) if (MATCHP.has(q.name)) items.push({ y: q.y + q.zv + L.T.dy, f: () => drawMatched(H, ctx, L.run, q) });
  }
  if (!H.scenes || !H.scenes.length) return;
  for (const run of H.scenes) {
    if (SETDRAW[run.n]) ST.drawSet(ctx, run.s, run.T, items, SETDRAW[run.n]);
    if (run.phase === 'wait' || run.phase === 'walk' || run.phase === 'never') {
      ST.drawProps(ctx, run.s.props.filter(q => !seatStuff(q.name) && !SKIPP.has(q.name) && !(run.anchor && MATCHP.has(q.name))), run.T, items);
      if (run.anchor) for (const q of run.s.props) if (!q.gone && !q.heldBy && MATCHP.has(q.name)) items.push({ y: q.y + q.zv + run.T.dy, f: () => drawMatched(H, ctx, run, q) });
      continue;
    }
    const mine = new Set(run.cast.map(c => c.p));
    for (let i = items.length - 1; i >= 0; i--) if (items[i].p && mine.has(items[i].p)) items.splice(i, 1);
    ST.drawInto(ctx, run.s, run.T, items, { skipProp: H.wrNoActors ? { has: nm => SKIPP.has(nm) || seatStuff(nm) } : run.anchor ? SKIPARM : SKIPP, skip: H.wrNoActors ? () => true : null });
    if (run.anchor && !H.wrNoActors) for (const q of run.s.props) if (!q.gone && q.name.startsWith('arm_')) items.push({ y: q.y + q.zv + run.T.dy, f: () => drawArm(H, ctx, run, q) });
    if (run.anchor) for (const q of run.s.props) if (!q.gone && !q.heldBy && MATCHP.has(q.name)) items.push({ y: q.y + q.zv + run.T.dy, f: () => drawMatched(H, ctx, run, q) });
    for (const c of run.cast) { const a = c.a, f = a && ST.actorFrame(a); if (!f) continue; const X = c.p.x, Y = Math.round(c.p.y - (a.lift || 0)); c.p.hit = [X - 7, Y - f.r[3] + 4, X + 7, Y + 1]; }
  }
}
export function drawOver(H, ctx) { for (const run of H.scenes || []) if (run.phase === 'play' || run.phase === 'hold') ST.drawOver(ctx, run.s, run.T); }
export const running = H => (H.scenes || []).filter(r => r.phase === 'play' || r.phase === 'walk').length;
// for the test pages: start scene n with p right now (the same checks as a visit)
export function begin(H, p, b, mate) {
  const n = b.scene, c = castFor(H, p, n); if (!c) return false;
  if (mate !== undefined && W.fit[n].people >= 2) { if (!mate || !dressedFor(H.lookOf(mate.id), n) || MAIN5.test(mate.id) || H.real(mate.id) || H.minor(mate.id)) return false; c.mate = mate; }
  H.wrVisit = H.wrVisit || { t: H.t };
  const run = prepare(H, p, n, c); if (!run) return false;
  startWalk(H, run); return true;
}
export const fitOf = n => W.fit[n];
export function whyNot(H, p, n) { H.wrWhy = []; H._wrFit = null; fitFor(H, p, n); const w = H.wrWhy; H.wrWhy = null; H._wrFit = null; return w; }
export const fitNow = (H, p, n) => fitFor(H, p, n);   // (the test pages)
