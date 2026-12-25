// Cedarvale Estates (Level 9): building your own homes (Kip, 2026-12-23; Wren's map and pieces, Rook's money, data/cedarvale.json).
// Buy an empty lot, pick a home that fits it, one of five colors and a builder, pay it all at once. It goes up on the map in Wren's
// stages (staked out, foundation, frame, roof on, finished); the morning it's done the builder texts you and it's yours, empty and in
// top shape, a house like any other from then on. Each builder takes one job at a time, so four builds at most. No pausing or
// cancelling. The 25 homes standing on day one are ordinary houses (the market sells them). Nobody is ever moved for a build: homes
// only go up on empty lots, and an empty lot or a building site is never yours in the rules' sense (no rent, no problems, no squatter).
//
// Saved in S.cv: { permit, lots: {id: {paid, day}}, jobs: {id: {home, set, b, start, days, cost, shape}}, built: {id: {home, set, b, day, shape}}, n }
// The lots come from lots.json as empty land each boot; reset() (game.js, on a new game or a load) puts the finished homes back on them.
// On the map: prepare() puts each lot's ground (meadow, dirt, lawn) onto a copy of the season's picture before the street honor goes
// on; drawMap() then draws every home, the builders' things and the cars, back to front, over it.
import { D, S } from './game.js';
import * as G from './game.js';
import * as HD from './hoods.js';
import * as LV from './levels.js';
import * as FX from './fix/fixup.js';
import { SP } from './sprites.js';
import { forceLayout } from './houseview.js';
import * as uk from './uikit.js';
import * as GR from './fix/ground.js';

const HOOD = 'cedarvale';
export let T = null;                                 // data/cedarvale.json
let PC = null, pcLoad = null, BASE = '';             // pieces.json (Wren), once something needs it
const ORIG = {}, IMG = {}, wanted = {};
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o[k] == null ? '' : o[k]);
const W = k => (T && T.words && T.words[k]) || '';
const r50 = n => Math.round(n / 50) * 50;
const getJ = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
const pic = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const folder = () => BASE + 'assets/map/cedarvale/';
export const lots = () => HD.lotsOf(HOOD).filter(l => l.hood === HOOD);
export const isCv = id => { const l = G.lot(id); return !!(l && l.hood === HOOD && l.box); };

// ---------------------------------------------------------------- setting up
// after the neighborhoods and the floor plans (main.js); the robot page calls it too
export async function init(base = '') {
  BASE = base;
  T = await getJ(BASE + 'data/cedarvale.json'); if (!T || !HD.meta(HOOD)) return false;
  for (const b of T.builders) if (G.TEXTERS && !b.tenant) G.TEXTERS[b.id] = b.name;   // (Phil texts from his own thread)
  for (const l of lots()) {
    if (l.start) { const H = T.homes[l.start.home]; if (H) { const [p, r] = raw(Object.assign({}, H, { rent: H.rent_standing || H.rent }), l.condition);   /* the standing homes rent for less than a new build */ l.price = p; l.rent = r; } if (pin(l)) { const [bd, ba] = bedsOf(l); l.beds = bd; l.baths = ba; } }
    ORIG[l.id] = Object.assign({}, l);
  }
  if (!G.onReset.includes(reset)) G.onReset.push(reset);
  HD.hooks.art = art; GR.ext.bare = bare;
  reset();
  if (!init.hooked) { init.hooked = true; G.on((w) => { if (w === 'day') day(); }); }
  return true;
}
export const ready = () => !!T;
export function loadPieces() { if (!pcLoad) pcLoad = getJ(folder() + 'pieces.json').then(j => (PC = j)); return pcLoad; }
// the lot fields the market and Fix It Up read, from the table's finished value and rent (top shape): price/rent as the other maps'
// raw numbers, so a home in condition c shows the table's numbers scaled down to its grade like any house
function raw(H, cond) {
  const R = (FX.rules && FX.rules()) || {}, vp = R.value_pct || { F: .3, D: .55, C: .8, B: 1, A: 1.12 }, rp = R.rent_pct || { F: .3, D: .45, C: .74, B: 1, A: 1.1 };
  const cg = R.condition_grade || { loved: 'A', decent: 'B', tired: 'C', rough: 'D', wreck: 'F' }, gm = R.good_from_map || {}, rc = gm.rent_condition || { loved: 1.1, decent: 1, tired: .92, rough: .8, wreck: .62 };
  const g = cg[cond] || 'B', div = (D.game && D.game.price_div) || 17;
  return [Math.round(H.value / vp.A * vp[g] * div), Math.round(H.rent / rp.A * rp[g] / ((gm.rent_k || 0.66) * (rc[cond] || 1)))];
}
// a home's inside layout, fixed by its lot number (houseview picks by place along the street, which would shift as homes go up)
function layoutOf(l) {
  const LY = SP.layouts, set = LY && ((LY.styles && LY.styles[l.style]) || (LY.types && LY.types[l.type])), list = set && LY.sets && LY.sets[set];
  if (!list || !list.length) return null; const n = list.length, i = (l.n || 0) % n; let id = list[i] + (Math.floor((l.n || 0) / n) % 2 ? '_m' : '');
  // a style with a door side (houseview's doorSide): the inside front door on the same side as on the map
  const DS = LY.doorSide && LY.doorSide[set], base = DS && (DS[l.facing === 'back' ? 'back' : 'front'] ?? DS.front);
  if (base != null && Math.abs(base - 0.5) >= 0.1 && l.door && l.w) { const f = (l.door[0] - l.x) / l.w; id = list[i] + (Math.abs(f - base) <= Math.abs(f - (1 - base)) ? '' : '_m'); }
  return LY.plans[id] ? id : (LY.plans[list[i]] ? list[i] : null);
}
function pin(l) { const id = layoutOf(l); if (id) forceLayout(l.id, id); return id; }
function bedsOf(l) {
  const FP = D.floorplans || { plans: {}, types: {} }, LY = SP.layouts, lid = layoutOf(l);
  const fp = (lid && LY.plans[lid]) || FP.plans[(FP.types || {})[l.type] || (FP.types || {}).default]; if (!fp) return [1, 1];
  return [(fp.rooms || []).filter(r => r.bed || /(^|_)bed\d*$/.test(r.id)).length || 1, (fp.items || []).filter(i => /^toilet/.test(i.k)).length || 1];
}
export function st() { if (!S) return null; if (!S.cv) S.cv = { permit: false, lots: {}, jobs: {}, built: {}, n: 0 }; return S.cv; }
// a new game or a load: every lot back to what lots.json says, then the save's finished homes onto theirs
export function reset() {
  if (!T) return;
  for (const l of lots()) { const o = ORIG[l.id]; if (!o || !l.box || l.start) continue; for (const k of SHAPE) if (k in o) l[k] = o[k]; else delete l[k]; forceLayout(l.id, null); }
  const c = S && S.cv; if (!c) return;
  for (const id in c.built || {}) { const l = G.lot(id); if (l) put(l, c.built[id]); }
  dirty = true;
}
const SHAPE = ['kind', 'condition', 'type', 'style', 'x', 'y', 'w', 'h', 'door', 'windows', 'beds', 'baths', 'price', 'rent'];
function put(l, b) { for (const k of SHAPE) if (b.shape[k] !== undefined) l[k] = b.shape[k]; l.kind = 'house'; l.condition = 'loved'; if (b.shape.layout) forceLayout(l.id, b.shape.layout); }

// ---------------------------------------------------------------- the money
export const homeOf = k => T.homes[k];
export const fits = id => ((G.lot(id) || {}).fits || []).filter(k => T.homes[k]);
// Every lot you ever bought here counts, built on or not, sold or not: the homes you started (c.n: going up, standing or sold since)
// and the empty lots you hold. The first lot_free of them cost what they always did; each one after that costs lot_step more than the last.
const started = c => (c ? Math.max(c.n || 0, Object.keys(c.jobs || {}).length + Object.keys(c.built || {}).length) : 0);
export const lotsBought = () => { const c = st(); return c ? started(c) + Object.keys(c.lots || {}).length : 0; };
export const lotExtra = () => (T.lot_step || 0) * Math.max(0, lotsBought() + 1 - (T.lot_free || 0));   // what the next lot costs on top
export const sizePrice = size => r50((T.lots[size] || 0) * (1 + (T.lot_climb || 0) * started(st()))) + lotExtra();
export const lotPrice = id => sizePrice(G.lot(id).size);
export const feeOf = (k, bi) => r50(T.homes[k].build * T.builders[bi].share);
export const daysOf = (k, bi) => Math.max(4, Math.round(T.homes[k].days * T.builders[bi].days));   // 4 at least: each stage picture gets a day
// a builder who's one of your tenants (Phil): only while he lives in one of your houses. His tenant id, or null
export const tenantOf = bi => { const b = T.builders[bi]; if (!b || !b.tenant || !S) return null; return Object.keys(S.tenants || {}).find(t => G.realOf(t) === b.tenant && S.tenants[t].house && G.owned(S.tenants[t].house)) || null; };
export const canUse = bi => { const b = T.builders[bi]; return !!b && (!b.tenant || !!tenantOf(bi)); };
const shown = bi => canUse(bi) || !!busy(bi);   // (a job he started still shows, even if he's moved since)
// what's still free: the lots nobody has built on and you haven't bought
export const emptyLot = id => { const l = G.lot(id), c = st(); return !!(l && l.hood === HOOD && l.kind === 'land' && !(c.lots[id] || c.jobs[id] || c.built[id])); };
export const mine = id => !!st().lots[id];
export const job = id => st().jobs[id] || null;
export const busy = bi => Object.values(st().jobs).find(j => j.b === T.builders[bi].id) || null;
export function bill(id, k, bi) {
  const c = st(), lot = c.lots[id] ? 0 : lotPrice(id), build = T.homes[k].build, fee = feeOf(k, bi), permit = c.permit ? 0 : T.permit;
  return { lot, build, fee, permit, total: lot + build + fee + permit, days: daysOf(k, bi) };
}
export const open = () => HD.isOpen(HOOD);
export function buyLot(id) {
  if (!open() || !emptyLot(id) || G.MONEY.stop()) return false; const p = lotPrice(id); if (S.cash < p) return false;
  G.addCash(-p); st().lots[id] = { paid: p, day: S.day }; G.did('bought_lot', { house: id }); dirty = true; G.save(); G.emit('change'); return true;
}
// pay for it all and start: the lot too, if it isn't yours yet
export function startBuild(id, k, set, bi) {
  const c = st(), l = G.lot(id); if (!open() || !l || !PC || c.jobs[id] || c.built[id] || !fits(id).includes(k) || busy(bi) || !canUse(bi)) return false;
  if (!c.lots[id] && !emptyLot(id)) return false;
  const b = bill(id, k, bi); if (S.cash < b.total || G.MONEY.stop()) return false;
  G.addCash(-b.total); c.permit = true; delete c.lots[id]; c.n = (c.n || 0) + 1;
  c.jobs[id] = { home: k, set, b: T.builders[bi].id, start: S.day, days: b.days, cost: b.total - b.permit, shape: shapeOf(l, k, set) };
  if (T.builders[bi].tenant) c.jobs[id].from = tenantOf(bi);   // Phil: the text comes from him
  G.did('started_build', { house: id }); dirty = true; G.save(); G.emit('change'); return true;
}
// what the lot becomes when the home is done: its footprint, door, windows, type and rooms (Wren's measures, the floor plan's beds)
function shapeOf(l, k, set) {
  const key = hkey(l, k, set, 5, 3), h = PC.homes[key], K = PC.kinds[k], hx = l.spot[0] - (h.width >> 1), y0 = l.spot[1];
  const s = { type: K.game_type, style: k, x: hx, y: y0 + h.top, w: h.width, h: -h.top, door: [hx + h.door, y0], windows: h.windows.map(w => [hx + w[0], y0 + w[1], w[2], w[3]]) };
  const t = { type: s.type, style: s.style, n: l.n, id: l.id, door: s.door, x: s.x, w: s.w, facing: l.facing }; s.layout = layoutOf(t); const [bd, ba] = bedsOf(t); s.beds = bd; s.baths = ba;
  const [p, r] = raw(T.homes[k], 'loved'); s.price = p; s.rent = r;
  return s;
}
const hkey = (l, k, set, stage, state) => `${k}|${stage < 4 ? 0 : set}|${stage}|${l.facing || 'front'}|${l.flip ? 1 : 0}|${stage < 5 ? 3 : state}`;
export function stageOf(j, day = S.day) { return Math.max(1, Math.min(4, 1 + Math.floor((day - j.start) * 4 / j.days))); }
export const daysLeft = j => Math.max(0, j.start + j.days - S.day);
// a new day: the builds that are done become yours
export function day() {
  const c = S && S.cv; if (!c || !T) return [];
  const done = [];
  for (const id of Object.keys(c.jobs)) { const j = c.jobs[id]; if (S.day >= j.start + j.days) done.push(finish(id)); }
  if (done.length) { dirty = true; G.save(); G.emit('change'); }
  return done;
}
function finish(id) {
  const c = st(), j = c.jobs[id], l = G.lot(id); delete c.jobs[id];
  const b = c.built[id] = { home: j.home, set: j.set, b: j.b, day: S.day, cost: j.cost, shape: j.shape };
  const bd0 = T.builders.find(x => x.id === j.b);
  put(l, b);
  if (!S.owned.includes(id)) S.owned.push(id);
  (S.paidFor = S.paidFor || {})[id] = j.cost;
  FX.ensure();
  LV.addXP(25, 'houses'); G.did('built_home', { house: id });
  const bd = bd0, line = fill((bd && bd.done_text) || W('done_text'), { address: l.address, home: T.homes[j.home].name.toLowerCase() });
  if (bd && line && S.msgs) { const tid = 'cv_done_' + id + '_' + S.day; S.msgs.dyn[tid] = { id: tid, from: j.from || bd.id, at: 'morning', bubbles: [line], replies: [] }; S.msgs.queue.push({ id: tid, at: 'morning', day: S.day }); }
  return id;
}

// ---------------------------------------------------------------- on the map
let dirty = true, comp = null, raw0 = null, compKey = '';
const seasonNow = () => (D.map && D.map.season) || G.seasonNow();
function want(key, src) { if (IMG[key] || wanted[key]) return IMG[key] || null; wanted[key] = pic(src).then(i => (IMG[key] = i)); return null; }
// the ground a lot shows: meadow (nobody's built), dirt (a site), lawn (a home)
export function groundOf(id) { const l = G.lot(id), c = st(); if (!l) return null; if (c.jobs[id]) return 'dirt'; if (c.built[id] || l.start) return 'lawn'; return 'meadow'; }
export const bare = id => { const l = G.lot(id); return !!(l && l.hood === HOOD && l.box && S && groundOf(id) !== 'lawn'); };
// before the street honor: the season's picture with every lot's own ground on it, as a canvas the honor ground goes onto
export function prepare() {
  if (!T || !D.map || D.map.hood !== HOOD || !S) return;
  const img = D.map.img; if (!img) return;
  if (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) { raw0 = img; dirty = true; }
  if (!raw0) return;
  const season = seasonNow(), bs = want('b_' + season, folder() + 'bases_' + season + '.png'); if (!bs) return;
  const ls = lots(), key = season + '|' + ls.map(l => groundOf(l.id)[0]).join('');
  if (!dirty && key === compKey && comp) return;
  if (!comp) { comp = document.createElement('canvas'); }
  comp.width = raw0.width; comp.height = raw0.height; const x = comp.getContext('2d'); x.drawImage(raw0, 0, 0);
  for (const l of ls) { const g = groundOf(l.id); if (g === l.start_base) continue; const r = l.bases && l.bases[g]; if (r) x.drawImage(bs, r[0], r[1], r[2], r[3], l.box[0], l.box[1], r[2], r[3]); }
  compKey = key; dirty = false; D.map.img = comp;   // a new picture: the street honor goes on again over it
}
// the look a finished home shows: owned, the shape Fix It Up says (the real five's homes never worse than tired); else its condition
const STATE = { wreck: 0, rough: 1, tired: 2, decent: 3, loved: 3 };
function lookOf(l) {
  let lk = G.owned(l.id) && FX.on ? FX.lookOfLot(l.id) : l.condition;
  if ((lk === 'wreck' || lk === 'rough') && FX.realHome && FX.realHome(l.id)) lk = 'tired';
  return STATE[lk] == null ? 'decent' : lk;
}
// everything on one lot, as [key, x, y, extra]
function pieces(l, out) {
  const c = st(), j = c.jobs[l.id], b = c.built[l.id] || (l.start ? { home: l.start.home, set: l.start.set } : null);
  if (j) {
    const sg = stageOf(j), key = hkey(l, j.home, j.set, sg, 3), h = PC.homes[key]; if (!h) return;
    out.push([key, l.spot[0] - (h.width >> 1), l.spot[1], l.n, 0]);
    (l.site[String(sg)] || []).forEach(([nm, x, y], i) => out.push(['prop|' + nm, x, y, l.n, i + 1]));
    return;
  }
  if (c.lots[l.id]) { const s = (l.site['1'] || []).find(p => p[0] === 'sold'); if (s) out.push(['prop|sold', s[1], s[2], l.n, 1]); return; }
  if (!b) return;
  const lk = lookOf(l), key = hkey(l, b.home, b.set, 5, STATE[lk]), h = PC.homes[key]; if (!h) return;
  const hx = l.spot[0] - (h.width >> 1);
  out.push([key, hx, l.spot[1], l.n, 0, lk === 'loved' && h.loved ? h.loved.map(it => [it.item, hx + it.x, l.spot[1] + it.y]) : null]);
  const lived = !G.owned(l.id) || G.tenantsIn(l.id).length;
  if (l.car && h.drive && lived) { const [a, z] = h.drive; out.push([l.car.piece, hx + a + ((z - a + 1 - 9) >> 1), l.spot[1] + l.car.dy, l.n, 9]); }
  const w = h.windows.map(q => [hx + q[0], l.spot[1] + q[1], q[2], q[3]]); if (JSON.stringify(l.windows) !== JSON.stringify(w)) l.windows = w;   // night lights follow the shape it's in
}
export function drawMap(ctx) {
  if (!T || !D.map || D.map.hood !== HOOD || !S) return;
  if (!PC) { loadPieces(); return; }
  const season = seasonNow(), sh = want('p_' + season, folder() + 'pieces_' + season + '.png'); if (!sh) return;
  const fr = PC.frames[season], out = [];
  for (const l of lots()) pieces(l, out);
  out.sort((a, b) => a[2] - b[2] || a[3] - b[3] || a[4] - b[4]);
  const lov = T.loved_frames ? want('loved', BASE + 'assets/map/looks_loved.png') : null;
  for (const [key, x, y, , , loved] of out) {
    const f = fr[key]; if (!f) continue; ctx.drawImage(sh, f[0], f[1], f[2], f[3], x - f[4], y - f[5], f[2], f[3]);
    if (loved && lov) for (const [it, lx, ly] of loved) { const q = T.loved_frames[it === 'planter' ? 'planter_' + season : it]; if (q) ctx.drawImage(lov, q[0], q[1], q[2], q[3], lx, ly, q[2], q[3]); }
  }
}
// the house card picture for a home somebody built: the clean one in houses.png, by kind and color (hoods.js / looks.js ask)
export function art(id, houses) {
  const c = S && S.cv, b = c && c.built && c.built[id], l = G.lot(id); if (!b || !l || !houses || !houses.kinds) return null;
  const k = houses.kinds[`${b.home}|${b.set}|${l.facing || 'front'}|${l.flip ? 1 : 0}`] || houses.kinds[`${b.home}|${b.set}|front|0`]; if (!k) return null;
  const hx = l.spot[0] - (PC ? (PC.kinds[b.home].width >> 1) : (b.shape.w >> 1));
  return { sx: k.sx, sy: k.sy, w: k.w, h: k.h, x: hx + k.dx, y: l.spot[1] + k.dy };
}

// ---------------------------------------------------------------- the screens
export function install(UI, MapView) {
  const P = UI.prototype, M = MapView.prototype; if (P.__cv) return; P.__cv = true;
  const draw = M.draw; M.draw = function () { try { prepare(); } catch (e) { console.error(e); } return draw.apply(this, arguments); };
  const shelter = M.drawShelter; M.drawShelter = function (ctx) { try { drawMap(ctx); } catch (e) { console.error(e); } return shelter.apply(this, arguments); };
  const tap = M.tap; M.tap = function (x, y) {
    if (T && D.map && D.map.hood === HOOD && open()) { const o = (D.map.landmarks || []).find(m => /sales office|lot board/i.test(m.name) && m.box && x >= m.box[0] && x <= m.box[0] + m.box[2] && y >= m.box[1] && y <= m.box[1] + m.box[3]); if (o) return this.ui.cvBoard(); }
    return tap.apply(this, arguments);
  };
  const tapLot = P.tapLot; P.tapLot = function (l) {
    if (T && l && l.hood === HOOD && l.box && !G.owned(l.id) && open()) { const c = st(); if (c.jobs[l.id]) return this.cvSite(l.id); if (c.lots[l.id]) return this.cvPick(l.id); if (emptyLot(l.id)) return this.cvLot(l.id); }
    return tapLot.apply(this, arguments);
  };
  const $ = id => document.getElementById(id);
  // every card here keeps clear of the bottom 90 px (the thumb rule): the overlay gets room at the bottom while one is up
  if (typeof document !== 'undefined' && !document.getElementById('cvStyle')) { const s = document.createElement('style'); s.id = 'cvStyle'; s.textContent = '#overlay.cvon { padding-bottom: 100px; } #overlay.cvon .modal.cvcard { display: flex; flex-direction: column; overflow: hidden; } .cvcard .cvscroll { overflow-y: auto; flex: 1 1 auto; min-height: 0; } .cvcard .cvpin { flex: none; padding-top: 4px; border-top: 2px solid rgba(0,0,0,.12); margin-top: 4px; } .cvcols { display: flex; gap: 3px; } .cvcols .btn { flex: 1 1 0; min-width: 0; padding-left: 2px; padding-right: 2px; font-size: var(--f1); } .cvsw { display: block; height: 8px; margin: 0 2px 2px; border: 2px solid var(--ink); border-radius: 3px; background: #ccc; } .cvb { padding: 3px 6px !important; } .cvb .name { display: flex; justify-content: space-between; gap: 6px; } .cvb .sub { font-size: var(--f1); }'; document.head.appendChild(s); }
  const show = (ui, html) => { ui.modal(html); $('overlay').classList.add('cvon'); };
  const holdBtn = (id, label, price) => G.MONEY.stop() ? `<button class="btn green wide" id="${id}" disabled>${esc(G.MONEY.stop())}</button>` : S.cash < price ? `<button class="btn green wide" id="${id}" disabled>${esc(fill(W('need_more'), { money: money(price - S.cash) }))}</button>`
    : `<button class="btn green wide holdbtn" id="${id}"><span class="ringhost">${uk.icon('coin', 1)}</span><span>${esc(label)}</span><span class="fillbar"></span></button>`;
  const wireHold = (ui, id, then) => { const bb = $(id); if (bb && !bb.disabled) uk.hold(bb, 750, then, { ringAt: bb.querySelector('.ringhost'), onTap: () => { uk.bump(bb, 'wig'); uk.sfx('nope'); ui.toast(W('hold')); } }); };
  const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
  const busyLine = (w, j) => { const n = daysLeft(j), ad = G.lot(Object.keys(st().jobs).find(x => st().jobs[x] === j)).address; return fill(W(n <= 1 ? w + '_1' : w), { address: ad, n }); };   // one day left: "done tomorrow", never "1 more days"
  const sizeName = l => (T.size_names || {})[l.size] || l.size;
  const fitNames = id => fits(id).map(k => T.homes[k].name).join(', ');
  // an empty lot nobody owns
  P.cvLot = function (id) {
    const l = G.lot(id), p = lotPrice(id), c = st();
    show(this, `<h2>${esc(l.address)}</h2><div class="sub">${esc(fill(W('lot_line'), { size: sizeName(l) }))}</div>
      <div class="sub">${esc(fill(W('lot_fits'), { homes: fitNames(id) }))}</div>
      <div class="sub">${esc(fill(W('lot_price'), { money: money(p) }))}</div>
      ${lotExtra() ? `<div class="sub">${esc(fill(W('lot_more'), { n: T.lot_free, money: money(T.lot_step) }))}</div>` : ''}
      <div class="sub" style="font-style:italic">${esc(W('lot_new'))}</div>
      ${c.permit ? '' : `<div class="sub">${esc(fill(W('permit_note'), { money: money(T.permit) }))}</div>`}
      <div style="margin-top:6px">${holdBtn('cvBuy', fill(W('buy_lot'), { money: money(p) }), p)}</div><button class="btn gray wide" id="cvNo" style="margin-top:6px">${esc(W('not_now'))}</button>`);
    $('cvNo').onclick = () => this.closeModal();
    wireHold(this, 'cvBuy', () => { if (!buyLot(id)) { uk.sfx('nope'); return; } uk.sfx('sold'); uk.buzz([30, 40, 60]); this.refresh && this.refresh(); this.toast(fill(W('lot_bought'), { address: l.address }), 'good', 'house'); this.cvPick(id); });
  };
  // the picker: a home that fits, a color, a builder, and the bill
  P.cvPick = async function (id, ch) {
    await loadPieces(); const l = G.lot(id), ks = fits(id);
    ch = ch || this._cvCh && this._cvCh.id === id && this._cvCh || { id, k: ks[ks.length - 1], set: 0, bi: 0 };
    if (!ks.includes(ch.k)) ch.k = ks[ks.length - 1];
    if (busy(ch.bi) || !canUse(ch.bi)) { const f = T.builders.findIndex((b, i) => !busy(i) && canUse(i)); if (f >= 0) ch.bi = f; }   // the one you had is busy (or moved out): the cheapest who's free
    this._cvCh = ch;
    const bl = bill(id, ch.k, ch.bi), free = !busy(ch.bi) && canUse(ch.bi), H = T.homes[ch.k], K = PC.kinds[ch.k], t = { type: K.game_type, style: ch.k, n: l.n, id: l.id }, [bd, ba] = bedsOf(t);
    const homes = ks.map(k => `<button class="btn small ${k === ch.k ? 'gold' : ''}" data-cvk="${k}">${esc(T.homes[k].name)}</button>`).join('');
    const sets = T.sets.map((s, i) => `<button class="btn small ${i === ch.set ? 'gold' : ''}" data-cvs="${i}"><span class="cvsw" data-sw="${i}"></span>${esc(s)}</button>`).join('');
    const bs = T.builders.map((b, i) => { if (!shown(i)) return ''; const j = busy(i), sub = j ? busyLine('builder_busy', j) : b.blurb;
      return `<div class="fxrow cvb ${i === ch.bi ? 'me' : ''} ${j ? 'off' : ''}" data-cvb="${i}"><div class="grow"><div class="name"><span>${esc(b.name)}</span><span class="sub" style="white-space:nowrap">${esc(fill(W('builder_days'), { n: daysOf(ch.k, i) }))} · ${money(feeOf(ch.k, i))}</span></div><div class="sub">${esc(sub)}</div></div></div>`; }).join('');
    const line = fill(W('bill_line'), { home: money(bl.build), builder: money(bl.fee) }) + (bl.permit ? fill(W('bill_permit_add'), { permit: money(bl.permit) }) : '') + (bl.lot ? fill(W('bill_lot_add'), { lot: money(bl.lot) }) : '');
    const html = `<div class="cvscroll"><h2>${esc(fill(W('build_title'), { address: l.address }))}</h2>
      <canvas id="cvPrev" width="120" height="66" style="display:block;margin:0 auto 2px;width:180px;height:99px;image-rendering:pixelated"></canvas>
      <div class="sub">${esc(fill(W('home_line'), { beds: bd, baths: ba, rent: money(H.rent), days: bl.days }))}</div><div class="sub" style="font-style:italic">${esc(H.blurb)}</div>
      <div class="cvcols" style="margin-top:4px">${homes}</div><div class="sub" style="margin-top:4px">${esc(W('color'))}</div><div class="cvcols">${sets}</div>
      <div class="sub" style="margin-top:4px">${esc(W('builder'))}</div>${bs}</div>
      <div class="cvpin"><div class="fxrow" style="padding:2px 6px"><div class="grow sub">${esc(line)}</div><div class="sub" style="white-space:nowrap">${esc(fill(W('bill_total_line'), { money: money(bl.total) }))}</div></div>
      ${free ? holdBtn('cvGo', fill(W('pay'), { money: money(bl.total) }), bl.total) : `<button class="btn wide" disabled>${esc(W('pick_free'))}</button>`}
      <button class="btn gray wide" id="cvNo" style="margin-top:6px">${esc(W('not_now'))}</button></div>`;
    // already open on this lot: just the inside changes (no pop), so tapping a color or a home only changes the picture
    const m = document.querySelector('#overlay.cvon .modal.cvcard'); if (m && m.dataset.lot === id) m.innerHTML = html; else { show(this, html); const mm = $('overlay').querySelector('.modal'); mm.classList.add('cvcard'); mm.dataset.lot = id; }
    previewInto($('cvPrev'), l, ch.k, ch.set); swatchesInto(l, ch.k);
    $('cvNo').onclick = () => this.closeModal();
    document.querySelectorAll('[data-cvk]').forEach(b => b.onclick = () => { uk.sfx('tap'); this.cvPick(id, Object.assign(ch, { k: b.dataset.cvk })); });
    document.querySelectorAll('[data-cvs]').forEach(b => b.onclick = () => { uk.sfx('tap'); this.cvPick(id, Object.assign(ch, { set: +b.dataset.cvs })); });
    document.querySelectorAll('[data-cvb]').forEach(b => b.onclick = () => { if (busy(+b.dataset.cvb)) { uk.sfx('nope'); return; } uk.sfx('tap'); this.cvPick(id, Object.assign(ch, { bi: +b.dataset.cvb })); });
    wireHold(this, 'cvGo', () => {
      if (!startBuild(id, ch.k, ch.set, ch.bi)) { uk.sfx('nope'); return; }
      uk.sfx('sold'); uk.buzz([30, 40, 60]); this._cvCh = null; this.closeModal(); this.refresh && this.refresh();
      this.toast(fill(T.builders[ch.bi].started || W('started'), { builder: T.builders[ch.bi].name, n: bl.days }), 'good', 'house');
    });
  };
  // a site: how far along, and when it's done
  P.cvSite = function (id) {
    const l = G.lot(id), j = job(id), n = daysLeft(j), sg = stageOf(j), pct = Math.round(Math.min(1, (S.day - j.start) / j.days) * 100), bd = T.builders.find(b => b.id === j.b);
    show(this, `<h2>${esc(l.address)}</h2><div class="sub">${esc(fill(W('site_line'), { home: T.homes[j.home].name, set: T.sets[j.set], builder: bd ? bd.name : '' }))}</div>
      <div class="sub" style="margin-top:4px">${esc(T.stages[String(sg)])} · ${esc(n <= 1 ? W('done_tomorrow') : fill(W('done_in'), { n }))}</div>
      <div style="height:10px;border:2px solid var(--ink);background:#fff;margin:6px 0"><div style="height:100%;width:${pct}%;background:var(--gold)"></div></div>
      <div class="btns"><button class="btn gold" id="cvOk">${esc(W('ok'))}</button></div>`);
    $('cvOk').onclick = () => this.closeModal();
  };
  // the sales office and its lot board: what's left, what it costs now, your builders
  P.cvBoard = function () {
    const c = st(), left = {}; for (const l of lots()) if (emptyLot(l.id)) left[l.size] = (left[l.size] || 0) + 1;
    const one = Object.fromEntries(Object.keys(T.lots).map(s => [s, sizePrice(s)]));
    const rows = Object.keys(T.lots).map(s => `<div class="fxrow" style="padding:2px 6px"><div class="grow sub">${esc(fill(W('board_row'), { size: cap((T.size_names || {})[s] || s), n: left[s] || 0 }))}</div><div class="sub">${money(one[s])}</div></div>`).join('');
    const bs = T.builders.map((b, i) => { if (!shown(i)) return ''; const j = busy(i); return `<div class="sub">${esc(b.name)}: ${esc(j ? busyLine('board_busy', j) : W('board_free'))}</div>`; }).join('');
    show(this, `<h2>${esc(W('board_title'))}</h2><div class="sub">${esc(lotExtra() ? fill(W('board_line_more'), { n: T.lot_free, money: money(T.lot_step) }) : W('board_line'))}</div>${rows}
      <div class="sub" style="margin-top:6px">${esc(c.permit ? W('board_permit_have') : fill(W('board_permit'), { money: money(T.permit) }))}</div>
      <div style="margin-top:6px">${bs}</div><div class="btns" style="margin-top:6px"><button class="btn gold" id="cvOk">${esc(W('ok'))}</button></div>`);
    $('cvOk').onclick = () => this.closeModal();
  };
}
// each color's swatch on the picker, taken from the finished home's own pixels: its walls, the light color it has most of
// that the other four colors don't (the dark roof and outlines and the white trim are left out)
const SW = {};
function swatchesInto(l, k0) {
  const k = T.swatch_home || 'cv_family', season = seasonNow(), img = IMG['p_' + season], key0 = season;   // one home's walls stand for every home (the estate's light roof would win on its own)
  const paint = cs => document.querySelectorAll('[data-sw]').forEach(e => { const c = cs[+e.dataset.sw]; if (c) e.style.background = c; });
  if (SW[key0]) return paint(SW[key0]);
  if (!img || !PC) { setTimeout(() => IMG['p_' + season] && document.querySelector('[data-sw]') && swatchesInto(l, k0), 300); return; }
  const hs = T.sets.map((s, i) => { const f = PC.frames[season][hkey({ facing: 'front', flip: 0 }, k, i, 5, 3)]; if (!f) return {}; const c = document.createElement('canvas'); c.width = f[2]; c.height = f[3]; const x = c.getContext('2d'); x.drawImage(img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
    const d = x.getImageData(0, 0, f[2], f[3]).data, h = {}; for (let p = 0; p < d.length; p += 4) { const lu = 0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2]; if (d[p + 3] < 200 || lu < 100 || Math.min(d[p], d[p + 1], d[p + 2]) > 225) continue;   /* the walls: not the dark roof and outline, not the white trim */ const q = `${d[p]},${d[p + 1]},${d[p + 2]}`; h[q] = (h[q] || 0) + 1; } return h; });
  SW[key0] = hs.map((h, i) => { const best = Object.keys(h).filter(q => hs.every((o, j) => j === i || (o[q] || 0) < h[q] * 0.3)).sort((a, b) => h[b] - h[a])[0]; return best ? `rgb(${best})` : null; });
  paint(SW[key0]);
}
// the home in the chosen color on its lot's ground, for the picker
function previewInto(cv, l, k, set) {
  if (!cv || !PC) return; const x = cv.getContext('2d'), season = seasonNow(), sh = IMG['p_' + season] || null;
  const go = img => { x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height); x.fillStyle = '#8fbf6a'; x.fillRect(0, cv.height - 14, cv.width, 14);
    const key = hkey(l, k, set, 5, 3), f = PC.frames[season][key], h = PC.homes[key]; if (!f || !h) return;
    const sx = (cv.width >> 1) - (h.width >> 1), sy = cv.height - 8; x.drawImage(img, f[0], f[1], f[2], f[3], sx - f[4], sy - f[5], f[2], f[3]); };
  if (sh) go(sh); else pic(folder() + 'pieces_' + season + '.png').then(i => { if (i) { IMG['p_' + season] = i; go(i); } });
}
