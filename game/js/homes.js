// Your own homes after Grandma's basement (Linden, 2026-12-25; notes/homes/PLAN.md). Buying one, moving in with your things, and what each home has
// that the others don't: the Small Apartment (Level 1), the Condo (3), the Small Home (5), the Suburban Home (7), the Villa (9) and the Mansion (12).
// Everything about a home is in data/homes.json: price, level, limit, lot, floor plan, what it comes with, the words (placeholders for now).
//
// S.home is always the home you live in: { id, lot, items, box, rooms, applied, ... } as before, plus
//   paid: what your homes cost so far        past: { <home>: { lot, rooms, items, box, day } } the places you moved out of, still yours and empty
// A piece that came with a place has came: 1 (came: 2 = a kitchen fitting: it stays with the place). It's yours, it can't be sold, and it adds no energy.
// DE.homeId() says which home it is, everywhere. A home is never in S.owned: it isn't a rental and nothing that goes over your houses sees it.
//
// To add another home: give it what the others have in data/homes.json and set ready: true. aloft: 1 = its garden is up where no rabbit goes; grounds: 'front' | 'gates' = what's
// around it (grounds() below); a plan wider than 500 opens up close instead of all at once.
// The new pieces, outdoor floors and walls are Marigold's: assets/home/homes_new.png + .json, data/homes_pieces.json. `sell` in data/homes.json says which
// of them the shops have so far.
import { S, D } from './game.js';
import * as G from './game.js';
import * as uk from './uikit.js';
import * as DE from './decorate.js';
import * as LV from './levels.js';
import * as HD from './hoods.js';
import * as MK from './market.js';
import * as LK from './fix/looks.js';
import * as HV from './houseview.js';
import { SP, homeHas, drawHome } from './sprites.js';
import { CARD } from './commerce.js';
import { INK } from './pixel.js';
import * as ME from './me.js';
import * as FX from './fix/fixup.js';

let N = null, T = {};
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const fill = (s, o = {}) => String(s).replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const W = (k, o) => fill(T[k] || '', o), pick = a => a[Math.floor(Math.random() * a.length)];
export const data = () => N;
export const def = id => (N && N.homes[id]) || null;
const wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { return f.call(this, (...b) => was.apply(this, b.length ? b : a), ...a); }; };

// ---------------------------------------------------------------- where each home stands
// Its own lot; or, in a save where that one is already your rental (or somebody lives in it, or it's up for auction), the next of the same kind nearby.
const free = id => { const l = G.lot(id), a = S.auction && S.auction.cur; return !!l && !G.owned(id) && !G.tenantsIn(id).length && !((S.honor || {}).sold || {})[id] && !(a && a.id === id && S.day <= a.until); };
let tab = null, tabK = '';
function table() {      // { lot: [home, 'here' | 'old' | 'sale' | 'kept'] }: worked out again only when something it goes by changed
  const h = S.home || {}, k = [S.seed, S.day, S.owned.join(), h.id, h.lot, Object.keys(h.past || {}).join(), ((S.auction || {}).cur || {}).id, Object.keys((S.honor || {}).sold || {}).length].join('|');
  if (tab && k === tabK) return tab; tabK = k; tab = {}; tab.at = {};
  const now = rank(DE.homeId());
  for (const id of N.ladder) {
    const d = N.homes[id], p = (h.past || {})[id], lot = h.id === id ? h.lot : p ? p.lot : [d.lot].concat(d.backups || []).find(free); if (!lot) continue;
    tab.at[id] = lot; tab[lot] = [id, h.id === id ? 'here' : p ? 'old' : d.ready && rank(id) > now ? 'sale' : 'kept'];
  }
  return tab;
}
const rank = id => (N ? N.ladder.indexOf(id) : -1);
export const lotFor = id => (N && S ? table().at[id] || null : null);
export const homeAt = lot => (N && S ? table()[lot] || null : null);      // [home, state]
const offMarket = () => { tabK = ''; for (const id of N.ladder) { const l = lotFor(id); if (!l) continue; for (const k of ['sale', 'today', 'saleUntil']) if (S[k] && S[k][l] != null) delete S[k][l]; } };
export const forYou = () => (N && S ? N.ladder.filter(id => { const l = lotFor(id), a = l && homeAt(l); return a && a[1] === 'sale' && LV.level() >= N.homes[id].level; }) : []);

// ---------------------------------------------------------------- buying it: '' when you can, or the plain reason you can't
export function whyNot(id) {
  const d = def(id); if (!d || !d.ready || !lotFor(id) || rank(id) <= rank(DE.homeId())) return 'no';
  if (LV.level() < d.level) return W('level', { n: d.level });
  return G.MONEY.stop() || (S.cash < d.price ? 'cash' : '');
}
// pays, and moves you and your things in one go: whatever happens to the phone after this, the save has you living there
export function buy(id, mode, house) {
  if (whyNot(id)) return null; const first = DE.homeId() === 'basement', d = def(id);
  G.addCash(-d.price); const r = moveIn(id, mode, house); S.home.paid = (S.home.paid || 0) + d.price; r.first = first;
  S.news = S.news || []; S.news.push({ t: 'good', text: W('news', { address: G.lot(S.home.lot).address }) }); G.did('new_home', { home: id });
  const L = (N.gran_night || {})[id]; if (L) G.dynText('grandma', 'home_' + id, L, [], 'night');
  G.save(); G.emit('change'); return r;
}

// ---------------------------------------------------------------- moving
const isGran = h => !!(DE.modelOf(h) || {}).gran;
const sort = h => { const d = DE.defOf(h.k) || {}; return /^(couch|fancy_couch)$/.test(h.k) ? 'couch' : d.use === 'bed' ? 'bed' : d.use === 'tv' ? 'tv' : h.k; };      // what stands in for what
export const count = (home = S.home) => { let n = home.items.length + home.box.length; for (const p of Object.values(home.past || {})) n += (p.items || []).length + (p.box || []).length; return n; };
export function moveIn(id, mode, house) {
  const old = DE.ensureHome(), from = DE.homeId(), fromDef = DE.homeDef(), all = old.items.concat(old.box), stays = h => isGran(h) || h.came === 2, was = {};
  for (const h of old.items) was[h.uid] = { x: h.x, y: h.y, room: roomOf(fromDef.plan || D.floorplans.plans[from], h), turn: h.turn, flip: h.flip, on: h.on };
  const mine = all.filter(h => !stays(h)), lot = lotFor(id);
  const past = Object.assign({}, old.past, { [from]: { lot: from === 'basement' ? D.game.story_lots.grandma : old.lot, rooms: old.rooms, items: old.items.filter(stays), box: old.box.filter(stays).map(DE.boxed), day: S.day } });
  Object.assign(old, { id, lot, past, items: [], box: [], rooms: {} }); tabK = ''; DE.ensureHome(); dress(); noRabbit();
  const d = DE.homeDef(), names = {};
  const put = (s, o = {}) => { const h = Object.assign({ uid: 'h' + old.nextId++, k: s.k, m: s.m, c: s.c, x: s.x, y: s.y, turn: s.turn || 'front' }, o); if (s.on) h.on = names[s.on]; names[s.k] = h.uid; return h; };
  const came = d.starter.items.map(s => put(s, { came: s.fit ? 2 : 1 }));
  if (from === 'basement') { const c = came.find(h => h.k === d.plate[1]), sz = c && DE.sizeOf({ k: 'plate', m: 'foil', c: 'foil' }); if (c) came.push({ uid: 'h' + old.nextId++, k: 'plate', m: 'foil', c: 'foil', x: Math.max(c.x, Math.min(c.x + 12 - sz[0], d.plate[0])), y: c.y + 1 - sz[1], turn: 'front', on: c.uid }); }
  delete old.mown; const out = h => { const b = DE.boxed(h); if (h.due) b.due = h.due; if (h.told) b.told = h.told; old.box.push(b); };
  if (mode === 'empty') { for (const h of came) if (h.came === 2 || h.k === 'plate') old.items.push(h); else out(h); mine.forEach(out); }
  else { old.items = came; autoPlace(house, mine, was, out, from); }
  const e0 = S.maxEnergy, [c] = DE.settleEnergy(); return { from, id, boxed: old.box.length, energy: [e0, S.maxEnergy], comfort: c };
}
const roomOf = (plan, h) => { const [w, hh] = DE.sizeOf(h), x = h.x + w / 2, y = h.y + hh - 1, r = plan && plan.rooms.find(q => x >= q.x && x < q.x + q.w && y >= q.y - 5 && y < q.y + q.h); return r ? { id: r.id, fx: (x - r.x) / r.w, fy: (h.y + hh - r.y) / r.h } : null; };
// which kind of room a room is, in a home that says so (Grandma's big room is a bit of everything: there the piece itself says)
const roleOf = (hd, room) => { for (const [k, L] of Object.entries((hd && hd.roles) || {})) if (L[0] === room) return k; return null; };
function autoPlace(house, mine, was, out, from) {
  const home = S.home, d = DE.homeDef(), DC = house.decor, oldDef = DE.homeDef(from);
  const keep = { home: house.home, people: house.people, lot: house.lotId }; house.home = true; house.people = [];
  const fresh = () => { house.lotId = DE.homeId(); house.loadPlan(house.lotId); };
  // a spot is only good if it leaves the place as tidy as it was: nothing new in a doorway, in the way, or out of reach (the plan check says)
  const wrong = () => { const L = house.audit().map(t => t.replace(/^(use spot [a-z ]+?) \S+ in /, '$1 in ')), p = DC.pathProblem(); return p ? L.concat(p) : L; };
  let known = null, left = 0; const settle = () => { fresh(); known = new Set(wrong()); };
  const OX = () => house.OX, OY = () => house.OY;
  const placeAt = (h, bx, by, room) => {
    const c = DC.snapAt(h, bx, by); if (!c.ok || (room && c.room !== room)) return false;
    if (c.layer === 'wall' && hides(c)) return false; if (c.layer === 'solid' && !c.on && crowds(c)) return false;
    h.x = Math.round(c.x - OX()); h.y = Math.round(c.y - OY()); if (c.on) h.on = c.on; else delete h.on; if (c.door != null) h.door = c.door; else delete h.door; 
    if (c.layer === 'door') { home.items.push(h); settle(); return true; }
    if (c.layer !== 'floor' && house.keepZones().some(z => Math.min(c.x + c.w, z[2]) > Math.max(c.x, z[0]) && Math.min(c.y + c.h, z[3]) > Math.max(c.y, z[1]))) return false;
    if (left-- <= 0) return false; home.items.push(h); fresh(); const now = wrong(); if (now.some(t => !known.has(t))) { home.items.pop(); fresh(); return false; }
    known = new Set(now); return true;
  };
  const over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const bare = c => { const b = d.bare; return b && over({ x: c.x - OX(), y: c.y - OY(), w: c.w, h: c.h }, { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] }) > 0; };      // the one wall that's kept clear
  const hides = c => bare(c) || house.plan.items.some(i => i.layer === 'solid' && over(c, i) > c.w * c.h * .15);
  const crowds = c => (c.h > 20 && bare(c)) || house.plan.items.some(i => (i.layer === 'solid' || i.layer === 'wall') && !i.on && over(c, i) > Math.min(c.w * c.h, i.w * i.h) * .45);
  settle();
  // the big things first, then what stands on them, then the walls
  const w = h => { const p = (DE.defOf(h.k) || {}).place; return (p === 'top' ? 2 : p === 'wall' ? 3 : p === 'doorway' ? 4 : 0) * 1e5 - DE.sizeOf(h).reduce((a, b) => a * b, 1); };
  const todo = mine.slice().sort((a, b) => w(a) - w(b));
  for (const h0 of todo) {
    const p = was[h0.uid], D0 = DE.defOf(h0.k), h = Object.assign({}, h0, { turn: (p && p.turn) || 'front' }); delete h.on; delete h.x; delete h.y; delete h.door; if (p && p.flip) h.flip = p.flip;
    if (!p || (h0.came && home.items.some(x => x.came && x.k === h0.k && x.m === h0.m)) || DE.needsWhy(h) || h0.due) { out(h0); continue; }      // it was in the box, or this place already has the very same thing
    // the same sort of thing is there already: yours goes where it stood
    if (!h0.came) {
      const s = sort(h), twin = home.items.find(x => x.came === 1 && sort(x) === s);
      if (twin) {
        const [tw, th] = DE.sizeOf(twin), bx = twin.x + tw / 2 + OX(), by = twin.y + th + OY(), riders = home.items.filter(x => x.on === twin.uid), all = home.items;
        home.items = all.filter(x => x !== twin && !riders.includes(x)); settle(); left = 40; let ok = false, moved = [];
        const go = () => {        for (const t of [h.turn, 'front']) { if (ok) break; h.turn = t; for (const [dx, dy] of [[0, 0], [-2, 0], [2, 0], [-4, 0], [4, 0], [0, -4], [0, 4], [-6, 0], [6, 0], [-8, 0], [8, 0], [-10, 0], [10, 0]]) if (placeAt(h, bx + dx, by + dy)) { ok = true; break; } } };
        go();
        if (!ok) {      // yours is bigger: the lamp or the plant beside it, that came with the place, moves over for it (or goes in the box)
          const near = home.items.filter(x => x.came === 1 && /^(floor_lamp|plant_big)$/.test(x.k) && Math.abs(x.x - twin.x) < 45 && Math.abs(x.y - twin.y) < 30);
          if (near.length) { home.items = home.items.filter(x => !near.includes(x)); settle(); left = 40; h.turn = (p && p.turn) || 'front'; go(); if (ok) moved = near; }
        }
        if (ok) for (const m of moved) { const [mw, mh] = DE.sizeOf(m), t = []; const o = { x: m.x, y: m.y }; left = 60; for (let dy = -40; dy <= 8; dy += 4) for (let dx = -72; dx <= 24; dx += 4) t.push([dx, dy]); t.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); if (!t.some(([dx, dy]) => placeAt(m, o.x + dx + mw / 2 + OX(), o.y + dy + mh + OY()))) out(m); }
        if (ok) { out(twin); const top = (DE.defOf(h.k) || {}).surface; for (const r of riders) { const [rw, rh] = DE.sizeOf(r), rr = Object.assign({}, r); delete rr.on; if (!(top && placeAt(rr, h.x + (r.x - twin.x) + rw / 2 + OX(), h.y + 1 + OY()))) out(r); } continue; }
        home.items = all; settle();
      }
    }
    // the same kind of room, the same corner of it if there's room there
    const role = (oldDef && oldDef.roles && p.room && roleOf(oldDef, p.room.id)) || D0.room, ids = [].concat((d.roles || {})[role] || [], role === 'any' || !(d.roles || {})[role] ? [d.living].concat((d.roles || {}).bedroom || [], (d.roles || {}).kitchen || []) : []);
    let ok = false; left = 80;
    for (const id of ids) {
      const r = house.byRoom[id]; if (!r || ok) continue; const [pw] = DE.sizeOf(h), tries = [], fx = p.room ? p.room.fx : .5, fy = p.room ? p.room.fy : .6, tx = r.x + fx * r.w, ty = r.y + fy * r.h;
      if (D0.place === 'top') { for (const s of house.plan.items) if (s.surface && s.room === r) for (let x = s.x + pw / 2; x <= s.x + s.w - pw / 2 + 1; x += 3) tries.push([x, s.y + 2]); }
      else if (D0.place === 'doorway') { for (const q of house.doors) if (q.U === r || q.Lo === r || q.L === r || q.R === r) tries.push(q.v ? [q.x + 2, q.y1] : [q.x, q.y + 12]); }
      else for (let y = r.y + (D0.place === 'wall' ? 12 : r.face + 4); y <= r.y + (D0.place === 'wall' ? r.face : r.h); y += 4) for (let x = r.x + pw / 2; x <= r.x + r.w - pw / 2 + 1; x += 4) tries.push([x, y]);
      tries.sort((a, b) => Math.hypot(a[0] - tx, a[1] - ty) - Math.hypot(b[0] - tx, b[1] - ty));
      for (const [x, y] of tries) if (placeAt(h, x, y, D0.place === 'doorway' ? null : r)) { ok = true; break; }
    }
    if (!ok) out(h0);
  }
  house.home = keep.home; house.people = keep.people; house.lotId = keep.lot;
}

// ---------------------------------------------------------------- the plate: hers. Taking it back is a visit
export const hasPlate = () => !!(S && S.home && [].concat(S.home.items || [], S.home.box || []).some(h => h.k === 'plate'));
export function givePlate() { if (!hasPlate()) return false; for (const k of ['items', 'box']) S.home[k] = S.home[k].filter(h => h.k !== 'plate'); G.did('plate_back'); G.save(); return true; }

// ---------------------------------------------------------------- outside: the sky goes by the clock
const hourNow = () => (!S ? 12 : S.energy <= 0 ? 24 : G.hour());
export const partOfDay = () => { const h = hourNow(); return h >= 22 || h < 6 ? 'night' : h >= 17 ? 'evening' : 'day'; };
// Marigold's walls with a sky in them come one to a time of day, and with snow: the plain name always gives the one for right now
let NEW = null, SKIES = null, skyK = '';
function skies() {
  if (!SKIES) return; const sn = S ? G.seasonNow() : 'summer', cut = isCut() && sn !== 'winter', t = partOfDay(), k = t + (sn === 'winter' ? '_snow' : ''), all = k + sn + cut; if (all === skyK) return; skyK = all; const F = SP.home.frames;
  F.floor_lawn = F[`floor_lawn_${cut ? 'cut_' : ''}${sn}`] || F.floor_lawn;      // (and the grass by the season, and by when you mowed it)
  for (const n in SKIES) { const v = (/_snow$/.test(k) ? '_snow' : '') + (t === 'day' ? '' : '_' + t); F[n] = (v && F[n + v]) || SKIES[n]; }
}
function plainOnes() {      // the plate (nobody has drawn it as a piece yet), an invisible spot to stand at, and something plain if the new pictures didn't load
  const F = SP.home.frames, alias = (n, to) => { if (!F[n] && F[to]) F[n] = F[to]; }; alias('floor_grating_black', 'floor_concrete'); alias('floor_deck_cedar', 'floor_wood_barn'); alias('wall_outbrick_red', 'wall_brick_red'); alias('wall_rail_cedar', 'wall_paint_sky');
  const add = (n, w, h, L) => { if (F[n]) return; const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); for (const [a, b, ww, hh, k] of L) { x.fillStyle = k; x.fillRect(a, b, ww, hh); } F[n] = [0, 0, w, h, c]; };
  add('home_spot', 1, 1, []); if (!F.floor_lawn) F.floor_lawn = F.floor_lawn_summer || F.floor_concrete; alias('wall_fence_white', 'wall_paint_sky'); alias('wall_rail_white', 'wall_paint_sky');
  add('home_mower', 15, 21, [[2, 0, 11, 3, INK], [3, 1, 9, 1, '#c9ccd6'], [2, 2, 3, 11, INK], [10, 2, 3, 11, INK], [3, 3, 1, 9, '#8c90a4'], [11, 3, 1, 9, '#8c90a4'], [0, 12, 15, 7, INK], [1, 13, 13, 4, '#4f9d4a'], [1, 13, 13, 1, '#8fd077'], [4, 9, 7, 6, INK], [5, 10, 5, 4, '#dfe2ea'], [6, 11, 3, 1, '#8c90a4'], [0, 15, 4, 6, INK], [11, 15, 4, 6, INK], [1, 17, 2, 2, '#8c90a4'], [12, 17, 2, 2, '#8c90a4']]);
  add('home_lights', 15, 15, [[0, 4, 15, 11, INK], [1, 5, 13, 9, '#c99a62'], [1, 5, 13, 2, '#8a6238'], [6, 7, 3, 7, '#dcb184'], [1, 3, 13, 3, '#3f7450'], [2, 1, 2, 2, INK], [5, 0, 2, 3, INK], [9, 1, 2, 2, INK], [2, 2, 2, 2, '#ff5a4a'], [5, 1, 2, 2, '#ffce4a'], [8, 2, 2, 2, '#5ca0ff'], [11, 2, 2, 2, '#68e06e'], [3, 7, 2, 2, '#ffce4a'], [10, 8, 2, 2, '#ff5a4a'], [3, 6, 1, 1, '#3f7450'], [10, 7, 1, 1, '#3f7450']]);
  add('plate_foil_foil_front', 11, 6, [[2, 0, 7, 1, INK], [1, 1, 9, 3, INK], [2, 1, 7, 3, '#cfd4de'], [3, 1, 3, 1, '#fff'], [5, 2, 2, 1, '#a8afbf'], [7, 1, 1, 2, '#f2f4f8'], [0, 4, 11, 1, INK], [1, 4, 9, 1, '#e8e4f0'], [2, 5, 7, 1, INK]]);
}

// ---------------------------------------------------------------- the top floor (outside: 'landing' in data/homes.json): no lawn out there. It's the brick building you live
// in, a stair landing with a mat, and the rooftops across the way. The same all year: nothing grows and nothing falls on it. Drawn once for each time of day and kept
const SKYC = { day: ['#7cc0ec', '#92cdf1', '#abdaf5', '#c6e7f8'], evening: ['#5b4a8c', '#a45a8e', '#e07f7c', '#f7bd80'], night: ['#1b1c46', '#232556', '#2d3068', '#383c78'] };
const ROOFS = { day: ['#9fbad6', '#7d99ba'], evening: ['#a05f8c', '#6f4274'], night: ['#2a2c62', '#20214e'] }, OUTPAD = 260;
let landK = '', landC = null;
const landed = H => H.home && DE.homeDef().outside === 'landing' && H.lotId === DE.homeId();
function landing(H, t) {
  const c = document.createElement('canvas'), W = H.ww, y0 = H.OY, y1 = H.bottom + 5, dark = t === 'night', dusk = t !== 'day'; c.width = W + OUTPAD * 2; c.height = H.wh + OUTPAD * 2; const x = c.getContext('2d'); x.translate(OUTPAD, OUTPAD);
  const R = (a, b, w, h, k) => { x.fillStyle = k; x.fillRect(a, b, w, h); }, ink = INK, sk = SKYC[t], r = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(4177), base = y0 - 6;
  // the sky, and downtown
  R(-OUTPAD, -OUTPAD, c.width, c.height, sk[0]); for (let i = 1; i < 4; i++) { const y = base - 116 + i * 28; R(-OUTPAD, y, c.width, c.height, sk[i]); for (let a = -OUTPAD; a < W + OUTPAD; a += 4) R(a, y - 1, 2, 1, sk[i]); }
  if (dark) for (let i = 0; i < 90; i++) { const a = Math.floor(r() * c.width) - OUTPAD, b = Math.floor(r() * 220) - OUTPAD + 60; R(a, b, 1, 1, i % 4 ? '#8f93cc' : '#f4f1ff'); }
  if (dark) { R(43, base - 118, 10, 14, '#f4ecc8'); R(41, base - 116, 14, 10, '#f4ecc8'); R(46, base - 114, 3, 2, '#ddd2a4'); R(49, base - 109, 2, 2, '#ddd2a4'); }
  else for (const [a, b, w] of [[22, 122, 26], [150, 98, 34], [-70, 104, 30], [262, 126, 28]]) { const k = t === 'day' ? '#f4fbff' : '#f0a58e'; R(a, base - b, w, 4, k); R(a + 5, base - b - 3, w - 14, 3, k); R(a + 3, base - b + 4, w - 9, 1, t === 'day' ? '#d5ebf7' : '#d0808a'); }
  for (const [n, k] of ROOFS[t].entries()) for (let a = -OUTPAD - 6; a < W + OUTPAD;) {
    const w = 16 + Math.floor(r() * 18), h = (n ? 14 : 30) + Math.floor(r() * (n ? 20 : 34)); R(a, base - h, w, h + 8, k); if (r() < .4) R(a + 3, base - h - 3, 5, 3, k);
    if (n && r() < .3) { const b = a + Math.floor(w / 2) - 4; R(b, base - h - 12, 9, 8, k); R(b + 2, base - h - 14, 5, 2, k); R(b + 1, base - h - 4, 1, 4, k); R(b + 7, base - h - 4, 1, 4, k); }      // (a water tank)
    for (let q = base - h + 4; q < base - 4; q += 6) for (let p = a + 3; p < a + w - 3; p += 5) if (r() < (dusk ? .4 : .55)) R(p, q, 2, 3, dusk ? (r() < .75 ? '#ffd880' : '#ffb868') : n ? '#a9c2da' : '#bdd2e5');
    a += w + (r() < .3 ? 3 : 0);
  }
  // the building: brick on both sides, and the floors below yours
  const L = -9, B = W + 9; R(L - 1, y0 - 10, B - L + 2, c.height, ink); R(L, y0 - 9, B - L, 5, '#d9cdb6'); R(L, y0 - 5, B - L, 1, '#a89a86');
  R(L, y0 - 4, B - L, c.height, '#8e4238'); for (let q = 0, y = y0 - 4; y < H.wh + OUTPAD; y += 4, q++) for (let a = L - (q % 2) * 4; a < B; a += 8) { const s = Math.max(L, a), e = Math.min(B, a + 7); if (e > s) R(s, y, e - s, 3, ['#b4574a', '#ab5045', '#bd6152', '#b4574a'][Math.floor(r() * 4)]); }
  // the landing: old hall tile, the mat, the stairs going down, the rail
  const f = H.plan.front[0].x, fy = y1 + 33; R(L, y1, B - L, fy - y1, '#cfc6ae'); for (let y = y1, q = 0; y < fy; y += 5, q++) for (let a = L; a < B; a += 10) { const s = a + (q % 2) * 5; R(s, y, Math.min(5, B - s), Math.min(5, fy - y), '#a9b3a2'); }
  R(L, y1, B - L, 2, 'rgba(43,35,64,.3)'); R(L, y1 + 2, B - L, 1, 'rgba(43,35,64,.14)');
  const S0 = 60; R(L, y1, S0 - L, fy - y1, '#4b3a3a'); for (let i = 0; i < 7; i++) { const a = S0 - 9 - i * 9; if (a + 9 <= L) break; const s = Math.max(L, a); R(s, y1 + 4 + i, a + 8 - s, fy - y1 - 4 - i, ['#b98a5c', '#a87b50', '#966c46', '#825c3d', '#6d4c35', '#59402f', '#4a362c'][i]); R(a + 7, y1 + 4 + i, 1, fy - y1 - 4 - i, i < 3 ? '#dcb184' : '#8d6a4c'); }
  R(S0 - 1, y1, 2, fy - y1, ink); R(S0 + 1, y1, 1, fy - y1, '#e2dac4');
  R(f - 11, y1 + 6, 22, 10, ink); R(f - 10, y1 + 7, 20, 8, '#9c6a3e'); R(f - 8, y1 + 9, 16, 4, '#b98350'); for (let a = f - 7; a < f + 7; a += 4) R(a, y1 + 10, 2, 2, '#7a4f2e');
  R(L, fy, B - L, 11, 'rgba(43,35,64,.45)'); for (let a = L + 3; a < B; a += 7) { R(a, fy + 1, 3, 9, ink); R(a + 1, fy + 1, 1, 9, '#c69460'); } R(L, fy - 2, B - L, 4, ink); R(L, fy - 1, B - L, 2, '#d3a06a'); R(L, fy + 9, B - L, 1, ink); for (const a of [S0 - 3, B - 7]) { R(a, fy - 5, 6, 16, ink); R(a + 1, fy - 4, 4, 14, '#c08a55'); R(a + 1, fy - 4, 4, 1, '#ecc08c'); }
  R(L, fy + 10, B - L, 6, ink); R(L, fy + 11, B - L, 4, '#d9cdb6'); R(L, fy + 14, B - L, 1, '#a89a86');
  R(f + 13, y1 + 1, 7, 8, ink); R(f + 14, y1 + 2, 5, 6, dusk ? '#ffe28c' : '#f6efd8'); R(f + 15, y1 + 2, 1, 6, '#fff');      // the light by your door
  for (let v = 0; v < 6; v++) for (let i = 0; i < 5; i++) {
    const a = 14 + i * 44, y = fy + 28 + v * 48, on = dusk && r() < .55, g = on ? '#ffd880' : dark ? '#30386a' : dusk ? '#8a6a94' : '#9fd0e8'; R(a, y, 22, 28, ink); R(a + 1, y + 1, 20, 26, '#efe6d2'); R(a + 3, y + 3, 16, 22, ink); R(a + 4, y + 4, 14, 20, g); R(a + 5, y + 5, 2, 8, on ? '#fff0b8' : dusk ? g : '#d6eefa'); 
    const k = Math.floor(r() * 4); if (k === 0) { R(a + 4, y + 4, 4, 20, '#c76a78'); R(a + 14, y + 4, 4, 20, '#c76a78'); } if (k === 1) for (let q = 0; q < 9; q += 2) R(a + 4, y + 4 + q, 14, 1, on ? '#d9a850' : '#e8e0cc'); if (k === 2) { R(a + 4, y + 15, 14, 9, ink); R(a + 5, y + 16, 12, 7, '#c9ccd6'); for (let q = 0; q < 3; q++) R(a + 6, y + 17 + q * 2, 7, 1, '#8c90a4'); }
    R(a + 3, y + 13, 16, 1, '#efe6d2'); R(a - 2, y + 27, 26, 4, ink); R(a - 1, y + 28, 24, 2, '#d9cdb6');
  }
  return c;
}
function outside(H, ctx) {
  if (!landed(H)) return inGrounds(H) ? grounds(H, ctx) : false; const t = partOfDay(), k = [t, H.ww, H.wh, H.OY].join(); if (k !== landK) { landK = k; landC = landing(H, t); }
  const v = H.v; v.screen(); ctx.fillStyle = SKYC[t][0]; ctx.fillRect(0, 0, v.c.width, v.c.height); v.apply(); ctx.drawImage(landC, -OUTPAD, -OUTPAD); return true;
}
// a smaller upstairs: what's beside it is the yard, with the lower roof along the bottom of it. gaps: [x, y, w, h, roof] in floor-plan pixels
function gaps(H, ctx, yl, ink) {
  const L = H.lotId === DE.homeId() && DE.homeDef().gaps; if (!L) return; const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  const own = inGrounds(H) && landC;
  for (const [a, b, w, h, roof] of L) { const x = a + 12, y = b + H.OY; R(x, y, w, h, yl.g); if (own) ctx.drawImage(own, x + PADX, y + PADY, w, h, x, y, w, h); for (let i = 0; !own && i < w * h / 160; i++) R(x + (i * 37) % (w - 2) + 1, y + (i * 53) % (h - 12), 1, 2, yl.s[i % yl.s.length]); if (roof) { R(x, y + h - 8, w, 8, ink); R(x + 1, y + h - 7, w - 1, 6, H.plan.roof); for (let q = x + 4; q < x + w; q += 8) R(q, y + h - 7, 1, 6, 'rgba(0,0,0,.25)'); } }
}
export const outSize = () => (landC ? [landC.width, landC.height] : null);      // (the kept picture of what's outside)
const strip = H => (landed(H) ? [66, H.ww - 4, H.bottom + 5 + 29] : null);

// ---------------------------------------------------------------- what's around the two big houses (grounds: 'front' | 'gates' in data/homes.json): the front walk, the lamps, the trees behind
// it, and at the Mansion the round drive with the fountain, the gates and the street. Drawn once for each season and time of day and kept; only the water in the fountain moves
const inGrounds = H => H.home && !!DE.homeDef().grounds && H.lotId === DE.homeId(), PADX = 200, PADY = 560;
const LAWN = { spring: ['#7cc35e', '#6aae50', '#93d272'], summer: ['#8cc850', '#78b040', '#a2d868'], fall: ['#9cb85a', '#c8a040', '#d8862e'], winter: ['#eef2f8', '#cfd8e8', '#fff'] };
let TREES = null, lamps = [], bands = [], fount = null;
function trees() {      // the game's own tree (Basil's perks sheet), a picture for each season
  if (TREES) return TREES.img; TREES = { img: null, F: {} }; fetch('assets/sprites/perks.json').then(r => r.json()).then(j => { const i = new Image(); i.onload = () => { TREES.F = j.frames; TREES.img = i; landK = ''; }; i.onerror = () => {}; i.src = 'assets/sprites/' + (j.image || 'perks.png'); }).catch(() => {}); return null;
}
function grounds(H, ctx) {
  const t = partOfDay(), sn = G.seasonNow(), k = ['g', t, sn, H.lotId, H.ww, H.wh, !!trees()].join(); if (k !== landK) { landK = k; landC = plot(H, t, sn); }
  const v = H.v, g = LAWN[sn][0]; v.screen(); ctx.fillStyle = g; ctx.fillRect(0, 0, v.c.width, v.c.height); v.apply(); for (const [y, h, c] of bands) { ctx.fillStyle = c; ctx.fillRect(-1400, y, H.ww + 2800, h); } ctx.drawImage(landC, -PADX, -PADY);
  if (fount) water(ctx, fount[0], fount[1], still0(H.t), sn); return true;
}
function plot(H, t, sn) {
  const gates = DE.homeDef().grounds === 'gates', W = H.ww, y1 = H.bottom + 5, y0 = H.OY - 12, f = H.plan.front[0].x, L = LAWN[sn], snow = sn === 'winter', lit = t !== 'day', c = document.createElement('canvas'); c.width = W + PADX * 2; c.height = H.wh + PADY * 2; const x = c.getContext('2d'); x.translate(PADX, PADY); x.imageSmoothingEnabled = false;
  const F = SP.home.frames, R = (a, b, w, h, k) => { x.fillStyle = k; x.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, r = (n => () => (n = (n * 16807) % 2147483647) / 2147483647)(9241), put = (n, sx, sy, w, h, a, b) => { const q = F[n]; if (q) x.drawImage(q[4], q[0] + sx, q[1] + sy, w, h, Math.round(a), Math.round(b), w, h); };
  const oval = (cx, cy, rx, ry, k) => { x.fillStyle = k; for (let d = -ry; d <= ry; d++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + .4)) ** 2))); x.fillRect(cx - w, cy + d, w * 2 + 1, 1); } };
  const stone = snow ? ['#dcdfe8', '#b9bfcc', '#c9cfda'] : ['#d9cfb8', '#a89a86', '#c8bca2'], ends = y1 + (gates ? 300 : 196); lamps = []; bands = []; fount = null;
  // the lawn, mowed in wide stripes
  x.clearRect(-PADX, -PADY, c.width, c.height); const top = -PADY; for (let i = 0, y = top; y < ends; y += 24, i++) if (i % 2 && !snow) { x.globalAlpha = .13; R(-PADX, y, c.width, 24, L[2]); x.globalAlpha = 1; }
  for (let i = 0; i < 620; i++) { const a = Math.floor(r() * c.width) - PADX, b = Math.floor(r() * (ends + PADY)) - PADY; R(a, b, 1, 2, L[1 + (i % 3 === 0 && sn === 'fall' ? 1 : 0)]); }
  // the street along the bottom, wherever the edge of the screen is
  const B = (y, h, k) => { bands.push([y, h, k]); }; B(ends + 8, 12, stone[0]); B(ends + 8, 1, stone[1]); B(ends + 19, 2, INK); B(ends + 21, 46, snow ? '#8d93a6' : '#6f7488'); B(ends + 67, 2, INK); B(ends + 69, 12, stone[0]); 
  for (let a = -PADX; a < W + PADX; a += 26) { R(a, ends + 43, 14, 2, '#e8dca8'); R(a + 9, ends + 9, 1, 10, stone[1]); R(a + 3, ends + 69, 1, 12, stone[1]); }
  const tree = (a, b) => { x.fillStyle = 'rgba(43,35,64,.2)'; x.beginPath(); x.ellipse(Math.round(a), Math.round(b), 14, 4, 0, 0, 7); x.fill(); const q = wood[Math.floor(r() * wood.length)]; if (q) x.drawImage(q, Math.round(a - q.width / 2), Math.round(b - q.height + 1)); };
  const wood = TREES.img ? (snow ? [['winter']] : sn === 'fall' ? [['summer', '#ffb03a'], ['summer', '#ff8a34'], ['summer', '#f0d050'], ['summer', '#e07038'], ['fall']] : [['summer'], ['summer', '#d6f0b0'], ['summer', '#b8dcc0'], [sn]]).map(([n, tint]) => {      // a few kinds, so it isn't an orchard
    const q = TREES.F['apple_tree_' + n], o = document.createElement('canvas'); o.width = q[2]; o.height = q[3]; const g = o.getContext('2d'); g.drawImage(TREES.img, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); if (!tint) return o; const d = g.getImageData(0, 0, q[2], 27), p = d.data, C = [1, 3, 5].map(i => parseInt(tint.slice(i, i + 2), 16) / 255), warm = sn === 'fall';
    for (let i = 0; i < p.length; i += 4) { if (!p[i + 3] || p[i + 1] <= p[i] || p[i + 1] <= p[i + 2]) continue; const v = warm ? Math.min(255, p[i + 1] * 1.12) : 0; for (let e = 0; e < 3; e++) p[i + e] = warm ? v * C[e] : p[i + e] * C[e]; } g.putImageData(d, 0, 0); return o;
  }) : [];
  // a clipped hedge, cut from the one on the terrace wall
  const hn = 'wall_hedge_boxwood' + (snow ? '_snow' : ''), hedge = (a, b, w) => { R(a - 1, b, w + 2, 18, INK); for (let q = 0; q < w; q += 48) put(hn, 0, 12, Math.min(48, w - q), 16, a + q, b + 1); if (snow) R(a, b + 1, w, 2, '#fff'); x.fillStyle = 'rgba(43,35,64,.18)'; x.fillRect(a - 1, b + 18, w + 2, 3); };
  const ball = (a, b, d = 7) => { x.fillStyle = 'rgba(43,35,64,.2)'; x.beginPath(); x.ellipse(a, b, d + 1, 3, 0, 0, 7); x.fill(); oval(a, b - d, d, d, INK); oval(a, b - d, d - 1, d - 1, '#3f8a46'); oval(a - 1, b - d - 1, d - 3, d - 3, '#57a850'); oval(a - 2, b - d - 2, d - 5, d - 5, '#7cc46a'); if (snow) { oval(a, b - d * 2 + 3, d - 3, 2, '#fff'); } };
  const flowers = (a, b, w) => { R(a - 1, b - 1, w + 2, 8, INK); R(a, b, w, 6, snow ? '#dfe5f0' : '#6b4a35'); if (!snow) for (let q = 1; q < w - 1; q += 3) { R(a + q, b + 2 + (q % 2), 2, 3, '#4f9d4a'); R(a + q, b + 1 + (q * 7) % 3, 2, 2, ['#f4a6c4', '#fff3c8', '#c9a0f0', '#ffce4a'][Math.floor(r() * 4)]); } };
  const lamp = (a, b) => { x.fillStyle = 'rgba(43,35,64,.2)'; x.fillRect(a - 4, b - 1, 9, 2); R(a - 1, b - 22, 3, 22, INK); R(a, b - 21, 1, 20, '#5a5f78'); R(a - 3, b - 3, 7, 3, INK); R(a - 4, b - 33, 9, 12, INK); R(a - 3, b - 31, 7, 8, lit ? '#ffe28c' : '#e8eef4'); R(a - 2, b - 30, 2, 5, '#fff'); R(a - 2, b - 35, 5, 2, INK); if (t === 'evening') { x.fillStyle = 'rgba(255,206,110,.16)'; for (const q of [20, 14, 9]) { x.beginPath(); x.ellipse(a, b - 26, q, q, 0, 0, 7); x.fill(); } } lamps.push([a, b - 26]); };
  const walk = (a, b, w, h) => { R(a - 1, b, w + 2, h, stone[1]); R(a, b, w, h, stone[0]); for (let y = b + 6, i = 0; y < b + h; y += 7, i++) { R(a, y, w, 1, stone[2]); R(a + (i % 2 ? w / 3 : w * 2 / 3), y - 6, 1, 6, stone[2]); } };
  // the walk from the door
  const S = [];      // what stands up, drawn from the back to the front
  if (!gates) {
    walk(f - 9, y1, 18, ends + 8 - y1); R(f - 9, y1, 18, 2, 'rgba(43,35,64,.2)');
    for (const s of [-1, 1]) { S.push([y1 + 52, () => flowers(s > 0 ? f + 13 : f - 57, y1 + 46, 44)]); S.push([y1 + 66, () => ball(f + s * 66, y1 + 53, 7)]); S.push([y1 + 90, () => lamp(f + s * 15, y1 + 92)]); S.push([ends + 3, () => { hedge(s > 0 ? f + 22 : -PADX, ends - 14, s > 0 ? W + PADX - f - 22 : f - 22 + PADX); }]); S.push([ends + 4, () => { R(f + s * 16 - 5, ends - 22, 11, 28, INK); R(f + s * 16 - 4, ends - 20, 9, 25, stone[0]); R(f + s * 16 - 4, ends - 20, 2, 25, '#f4ecd8'); R(f + s * 16 - 6, ends - 24, 13, 4, INK); R(f + s * 16 - 5, ends - 23, 11, 2, snow ? '#fff' : stone[2]); }]); }
    for (const [a, b] of [[f - 118, 118], [f + 108, 104], [f - 62, 152], [f + 176, 146], [f + 64, 160], [f - 150, 60], [f + 216, 78], [f - 200, 150], [f + 270, 130]]) S.push([y1 + b, () => tree(a, y1 + b)]);
  } else {
    const cy = y1 + 112, R1 = 74, R0 = 44; walk(f - 14, y1, 28, 60); walk(f - 14, cy + 50, 28, ends + 8 - cy - 50); oval(f, cy, R1 + 1, 59, stone[1]); oval(f, cy, R1, 58, stone[0]); for (let i = 0; i < 260; i++) { const q = r() * 6.28, d = .66 + r() * .32; R(f + Math.cos(q) * R1 * d, cy + Math.sin(q) * 58 * d, 2, 1, i % 2 ? stone[2] : '#f1ead8'); }
    oval(f, cy, R0 + 1, 33, stone[1]); oval(f, cy, R0, 32, L[0]); if (!snow) for (let i = 0; i < 40; i++) { const q = i / 40 * 6.28; R(f + Math.cos(q) * (R0 - 4), cy + Math.sin(q) * 28, 2, 2, ['#f4a6c4', '#fff3c8', '#ffce4a'][i % 3]); } fount = [f, cy + 14]; R(f - 14, y1, 28, 2, 'rgba(43,35,64,.2)');
    for (const s of [-1, 1]) {
      S.push([y1 + 44, () => { for (let i = 0; i < 3; i++) flowers(s > 0 ? f + 34 + i * 88 : f - 34 - 60 - i * 88, y1 + 40, 60); }]); S.push([y1 + 46, () => { for (let i = 0; i < 4; i++) ball(f + s * (26 + i * 88), y1 + 50, 8); }]); S.push([cy - 14, () => lamp(f + s * 86, cy - 12)]); S.push([cy + 56, () => lamp(f + s * 66, cy + 60)]);
      for (let i = 0; i < 3; i++) S.push([cy + 92 + i * 36, () => ball(f + s * 24, cy + 92 + i * 36, 7)]);
      for (const [a, b] of [[104, 96], [112, 150], [98, 206], [150, 240], [176, 120], [196, 190], [238, 92], [256, 232], [282, 160], [330, 110], [352, 206], [398, 150], [440, 230]]) S.push([y1 + b, () => tree(f + s * a, y1 + b)]);
      // the fence, and one side of the gates
      S.push([ends + 3, () => { const a0 = s > 0 ? f + 30 : -PADX, a1 = s > 0 ? W + PADX : f - 30; hedge(a0, ends - 30, a1 - a0); R(a0, ends - 16, a1 - a0, 2, INK); R(a0, ends - 2, a1 - a0, 2, INK); for (let a = a0 + 3; a < a1; a += 7) { R(a, ends - 22, 2, 26, INK); R(a, ends - 24, 2, 2, '#e8c14a'); } }]);
      S.push([ends + 4, () => { const p = f + s * 25; R(p - 8, ends - 40, 17, 46, INK); R(p - 7, ends - 38, 15, 43, stone[0]); R(p - 7, ends - 38, 3, 43, '#f4ecd8'); for (let y = ends - 30; y < ends + 4; y += 9) R(p - 7, y, 15, 1, stone[1]); R(p - 10, ends - 44, 21, 5, INK); R(p - 9, ends - 43, 19, 3, snow ? '#fff' : stone[2]); lamp(p, ends - 43); }]);
      S.push([ends + 5, () => { const a0 = s > 0 ? f + 1 : f - 16; for (let i = 0; i < 4; i++) { const h = 24 + (s > 0 ? 3 - i : i) * 3; R(a0 + i * 4 + (s > 0 ? 1 : 0), ends + 4 - h, 2, h, INK); R(a0 + i * 4 + (s > 0 ? 1 : 0), ends + 2 - h, 2, 2, '#e8c14a'); } R(a0, ends - 14, 16, 2, INK); R(a0, ends, 16, 2, INK); }]);
    }
  }
  // behind the house: a hedge, and the trees past it
  const hy = y0 - (gates ? 64 : 48); S.push([hy + 18, () => hedge(-PADX, hy, W + PADX * 2)]);
  for (let row = 0; row < 14; row++) { const y = hy - 4 - row * 34; if (y < -PADY + 30) break; for (let a = -PADX + 10 + (row % 2) * 20; a < W + PADX; a += 40) if (r() < (row < 2 ? .8 : row < 4 ? .5 : .26)) { const a1 = a + Math.round(r() * 20 - 10), b1 = y - Math.round(r() * 14); S.push([b1, () => (r() < .16 ? ball(a1, b1, 7) : tree(a1, b1))]); } }
  for (let a = -PADX + 20; a < W + PADX; a += 38) for (const o of [128, 170, 214, 262, 316, 372]) if (r() < (o < 180 ? .6 : .3)) { const a1 = a + Math.round(r() * 20 - 10), b1 = ends + o + Math.round(r() * 20); S.push([b1, () => tree(a1, b1)]); }      // and across the street
  if (gates) for (const a of [40, 130, 220, 420, 510, 600]) S.push([hy + 44, () => ball(a + 12, hy + 46, 8)]);
  S.sort((a, b) => a[0] - b[0]).forEach(q => q[1]()); return c;
}
// the fountain: two bowls, and water that never stops (nobody knows how to turn it off)
function water(ctx, a, b, t, sn) {
  const R = (x, y, w, h, k) => { ctx.fillStyle = k; ctx.fillRect(Math.round(x), Math.round(y), w, h); }, oval = (cx, cy, rx, ry, k) => { ctx.fillStyle = k; for (let d = -ry; d <= ry; d++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (d / (ry + .4)) ** 2))); ctx.fillRect(cx - w, cy + d, w * 2 + 1, 1); } }, s = ['#e9e2d2', '#cfc5b0', '#a89a86'], w0 = '#5fb4e8', w1 = '#8fd0f4';
  ctx.fillStyle = 'rgba(43,35,64,.2)'; ctx.beginPath(); ctx.ellipse(a, b + 3, 32, 9, 0, 0, 7); ctx.fill();
  oval(a, b - 4, 30, 9, INK); oval(a, b - 4, 29, 8, s[1]); oval(a, b - 9, 30, 9, INK); oval(a, b - 9, 29, 8, s[0]); oval(a, b - 8, 25, 6, INK); oval(a, b - 7, 24, 5, w0);
  for (let i = 0; i < 6; i++) { const q = (t * .9 + i / 6) % 1, d = 8 + q * 15; if (i % 2) { R(a - d, b - 7 + (i % 3) - 1, 3, 1, w1); R(a + d - 2, b - 6 - (i % 3) + 1, 3, 1, w1); } }
  R(a - 4, b - 27, 9, 20, INK); R(a - 3, b - 27, 7, 19, s[1]); R(a - 3, b - 27, 2, 19, s[0]); oval(a, b - 27, 15, 4, INK); oval(a, b - 27, 14, 3, s[0]); oval(a, b - 28, 11, 2, w0); R(a - 2, b - 37, 5, 9, INK); R(a - 1, b - 36, 3, 8, s[1]); oval(a, b - 38, 4, 2, INK); oval(a, b - 38, 3, 1, s[0]);
  for (const k of [-1, 1]) {      // off the edge of the top bowl, and out of the top
    for (let i = 0; i < 4; i++) { const u = (t * 1.5 + i / 4) % 1; R(a + k * (14 + u * 3), b - 25 + u * 17, 1, 3, i % 2 ? '#fff' : w1); R(a + k * (9 + u * 2), b - 24 + u * 18, 1, 3, w1); }
    for (let i = 0; i < 3; i++) { const u = (t * 1.2 + i / 3) % 1; R(a + k * u * 9, b - 40 - Math.sin(u * 3.14) * 9 + u * 11, 1, 2, i % 2 ? '#fff' : w1); }
  }
  R(a, b - 47, 1, 8, '#fff'); if (sn === 'winter') { R(a - 26, b - 16, 12, 1, '#fff'); R(a + 10, b - 17, 14, 1, '#fff'); }
}
const noRabbit = () => { const v = S && S.garden && S.garden.visit; if (v && v.k === 'rabbit' && DE.homeDef().aloft) v.k = 'goose'; };      // (it was at your last place this morning)

// ---------------------------------------------------------------- your own lawn, and lights on your own house (own: 'mow' | 'lights' in data/homes.json)
const MOWN = 5;      // how many days it stays short
const isCut = () => !!(S && S.home && S.home.mown && S.day - S.home.mown < MOWN);
export const ownState = () => { const k = N && S && DE.homeDef().own, w = k && G.seasonNow() === 'winter'; return !k ? '' : k === 'mow' ? (w ? 'snow' : isCut() ? 'cut' : 'go') : !w ? 'no' : FX.litOn(S.home.lot) ? 'up' : 'go'; };
const hushed = w => { const o = {}; for (const k in w) o[k] = typeof w[k] === 'function' ? () => null : Array.isArray(w[k]) ? [] : w[k] && typeof w[k] === 'object' ? hushed(w[k]) : null; return o; };      // nobody's watching: it's your own house
// the yard's stars: something to do, something growing, the grass cut, one style, somewhere to lie down
function yardStars(house, r, def) {
  const mine = house.plan.items.filter(i => i.room === r && i.uid && i.hk && !i.gran && !i.fixed), st = {}; for (const i of mine) { const s = (DE.modelOf({ k: i.hk, m: i.hm }) || {}).style; if (s && s !== 'basic') st[s] = (st[s] || 0) + 1; }
  const hd = DE.homeDef(), st0 = hd.starter.rooms[r.id] || {}, mows = hd.own === 'mow', pool = !!(hd.has || {}).pool;      // (paving doesn't get mowed: there it's a hedge or paving you picked)
  const p = { furnished: mine.some(i => (DE.defOf(i.hk) || {}).kind === 'outdoor'), light: !!(S.garden && S.garden.beds && S.garden.beds.some(Boolean)), walls: (mows ? isCut() : r.wall !== st0.wall || r.floor !== st0.floor) || G.seasonNow() === 'winter', theme: Object.values(st).some(n => n >= 3), finished: mine.some(i => /^(hammock|hot_tub|swimming_pool)$/.test(i.hk)) };
  return { n: Object.values(p).filter(Boolean).length, p, name: def.name, forText: '', labels: ['furnished', 'light', 'walls', 'theme', 'finished'].map((k, i) => [k, W('yard_' + (i + 1) + ((i === 2 && !mows) || (i === 4 && pool) ? 'b' : ''))]) };
}

// ---------------------------------------------------------------- what you do with the new pieces, and how you look doing it. Everybody keeps their clothes on
const HOPS = ['soak', 'lie', 'run', 'swim'], INSIDE = ['soak', 'lie', 'run', 'car', 'pool', 'sauna', 'piano', 'swim'];      // you hop into these; and these are drawn before you, not after
const baseOf = it => DE.frameOf(it.home), midX = it => it.x + it.w / 2, still0 = t => (uk.still() ? 0 : t);
const POSE = {
  warm: (H, d, p, s, t) => d(p.bubble ? 'talk' : t % 5 < 3.6 ? 'point_left' : 'idle', t, s.x, s.y),
  soak(H, d, p, s, t, ctx) {      // in up to the middle: the rows under the water aren't drawn, and the front of the tub goes over
    const it = s.item, b = Math.floor(t * .8) % 2; ctx.save(); ctx.beginPath(); ctx.rect(s.x - 14, s.y - 40, 28, 35); ctx.clip(); d(p.bubble ? 'talk' : t % 9 > 5 ? 'blink' : 'idle', t, s.x, s.y + b); ctx.restore(); drawHome(ctx, baseOf(it) + '_over', it.x, it.y);
    if (!uk.still() && Math.random() < .02) H.addFx('steam', it.x + 6 + Math.random() * 22, it.y + 4);
  },
  lie(H, d, p, s, t, ctx) {
    const it = s.item, side = it.turn !== 'front', sw = Math.round(Math.sin(t * 1.3)); if (side) return d(p.bubble ? 'talk' : 'blink', t, s.x, s.y);
    ctx.save(); ctx.translate(s.x + sw, s.y - 1); ctx.rotate(-Math.PI / 2); d(p.bubble ? 'talk' : 'blink', t, 0, 10); ctx.restore(); drawHome(ctx, baseOf(it) + '_over', it.x, it.y);
  },
  tinker(H, d, p, s, t, ctx) {
    const it = s.item, k = it.turn, hit = t % 4 < 2.4 && t % .6 < .16; d(k === 'side' ? 'walk_left' : k === 'side_r' ? 'walk_right' : 'walk_up', 0, s.x, s.y - (hit ? 1 : 0)); if (!hit) return; const x = k === 'side' ? s.x - 11 : k === 'side_r' ? s.x + 10 : s.x + 8, y = s.y - 13; ctx.fillStyle = '#fff3b0'; ctx.fillRect(x, y, 2, 1); ctx.fillRect(x + 3, y - 2, 1, 1); ctx.fillRect(x - 2, y - 2, 1, 1);
  },
  pool(H, d, p, s, t, ctx) {      // line it up, hit it, watch it go
    const it = s.item, right = s.x < midX(it), f = right ? 1 : -1, c = t % 4.4, back = c < 1.9 ? Math.round((1 - Math.cos(c * 5)) * 1.5) : c < 2 ? -3 : 0; d(right ? 'walk_right' : 'walk_left', 0, s.x, s.y);
    ctx.fillStyle = INK; const a = s.x + f * (5 - back), y = s.y - 8; ctx.fillRect(Math.min(a, a + f * 13), y - 1, 13, 3); ctx.fillStyle = '#e6b877'; ctx.fillRect(Math.min(a, a + f * 13) + 1, y, 11, 1);
    if (c > 2) { const w = it.w - 14, h = it.h - 18, q = 1 - Math.pow(1 - Math.min(1, (c - 2) / 2), 2), go = (k0, a0, b0, col) => { let u = Math.abs(((k0 + a0 * q) % 2 + 2) % 2 - 1), v = Math.abs(((.4 + b0 * q) % 2 + 2) % 2 - 1); if (!right) u = 1 - u; ctx.fillStyle = INK; ctx.fillRect(Math.round(it.x + 6 + u * w), Math.round(it.y + 5 + v * h), 3, 3); ctx.fillStyle = col; ctx.fillRect(Math.round(it.x + 6 + u * w), Math.round(it.y + 5 + v * h), 2, 2); }; go(1, 1.5, .7, '#fff'); if (c > 2.35) go(1.7, .8, -1.2, '#ffce4a'); }
  },
  run(H, d, p, s, t, ctx) { const k = s.item.turn; d(k === 'side' ? 'walk_right' : k === 'side_r' ? 'walk_left' : 'walk_up', t * 1.8, s.x, s.y); if (t > 3 && t % 1.4 < .5) { ctx.fillStyle = '#9fe0ff'; ctx.fillRect(s.x + (k === 'side' ? -8 : 8), Math.round(s.y - 18 + (t % 1.4) * 10), 1, 2); } },
  lift(H, d, p, s, t, ctx) {
    const c = t % 3.2, up = c > 1.3 && c < 2.7, sh = !uk.still() && up && Math.floor(t * 12) % 2 ? 1 : 0, y = s.y - (up ? 21 : c > 1.2 && c < 2.8 ? 9 : 5) , x = s.x; d(up ? 'jump' : 'idle', up ? .3 : 0, x, s.y); ctx.fillStyle = INK; ctx.fillRect(x - 12, y - 1 + sh, 24, 3); ctx.fillStyle = '#c9ccd6'; ctx.fillRect(x - 11, y + sh, 22, 1);
    for (const q of [x - 14, x + 10]) { ctx.fillStyle = INK; ctx.fillRect(q, y - 4 + sh, 4, 9); ctx.fillStyle = '#7d8296'; ctx.fillRect(q + 1, y - 3 + sh, 2, 7); }
  },
  car(H, d, p, s, t, ctx) {      // through the glass
    const it = s.item, front = it.turn !== 'back', y0 = it.y + (front ? 29 : 37); ctx.save(); ctx.beginPath(); ctx.rect(it.x + 7, y0, 20, front ? 8 : 6); ctx.clip(); ctx.globalAlpha = .9; d(front ? (p.bubble ? 'talk' : t % 6 > 5.6 ? 'blink' : 'idle') : 'walk_up', front ? t : 0, it.x + (front ? 20 : 14), y0 + (front ? 13 : 14)); ctx.restore(); p.hit = [it.x, it.y, it.x + it.w, it.y + it.h];
  },
  telescope(H, d, p, s, t) { const k = s.item.turn, lean = t % 5 > 3.4 ? 1 : 0; d(p.bubble ? 'talk' : k === 'side' ? 'walk_right' : k === 'side_r' ? 'walk_left' : 'walk_up', p.bubble ? t : 0, s.x, s.y - lean); },
  sauna(H, d, p, s, t, ctx) {      // sitting on the bench, behind the glass
    const it = s.item, k = it.turn, [a, b, w, h] = k === 'side' ? [7, 29, 9, 7] : k === 'side_r' ? [8, 29, 9, 7] : [11, 16, 8, 21], x = it.x + a, y = it.y + b; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); d(p.bubble ? 'talk' : t % 6 > 5 ? 'blink' : 'idle', t, x + (w >> 1), y + (k === 'side' || k === 'side_r' ? 13 : 20) + (Math.floor(t * .6) % 2)); ctx.fillStyle = 'rgba(255,190,96,.12)'; ctx.fillRect(x, y, w, h); ctx.restore();
    p.hit = [it.x, it.y, it.x + it.w, it.y + it.h]; if (!uk.still() && Math.random() < .015) H.addFx('steam', it.x + 4 + Math.random() * 18, it.y + 2);
  },
  piano(H, d, p, s, t, ctx) {      // on the bench: what's below the seat is behind it. Leaning one way, then the other
    const it = s.item, side = it.turn === 'side', q = p.bubble ? 0 : Math.round(Math.sin(t * 2.2) * 1.3), y = it.y + (side ? 29 : 39); ctx.save(); ctx.beginPath(); ctx.rect(s.x - 16, y - 40, 32, 40); ctx.clip(); d(side ? 'walk_right' : p.bubble ? 'talk' : 'walk_up', p.bubble && !side ? t : 0, s.x + q, y + 4 - (!p.bubble && t % 1.1 < .16 ? 1 : 0)); ctx.restore(); p.hit = [s.x - 8, y - 18, s.x + 8, y + 4];
  },
  swim(H, d, p, s, t, ctx) {      // laps: down one side, back up the other. Under the water you can just see the rest of you
    const it = s.item, X0 = it.x + 18, X1 = it.x + 54, Y0 = it.y + 32, Y1 = it.y + 46, dt = Math.max(0, Math.min(.1, t - (p.swT || 0))); p.swT = t; if (t < .1) p.sw = 0; if (!p.bubble) p.sw = (p.sw || 0) + dt;
    const len = X1 - X0, turn = Y1 - Y0, sp = 13, all = (len + turn) * 2; let u = ((p.sw || 0) * sp) % all, x, y, f = -1; if (u < len) { x = X1 - u; y = Y0; } else if (u < len + turn) { x = X0; y = Y0 + u - len; f = 1; } else if (u < len * 2 + turn) { x = X0 + u - len - turn; y = Y1; f = 1; } else { x = X1; y = Y1 - (u - len * 2 - turn); }
    x = Math.round(x); y = Math.round(y); const going = !p.bubble && !uk.still(), bob = Math.floor(t * 2.4) % 2, n = p.bubble || !going ? (p.bubble ? 'talk' : 'idle') : f < 0 ? 'walk_left' : 'walk_right', feet = y + 6 + (going ? bob : 0), cut = y - 1; p.x = x; p.y = y + 2;
    ctx.save(); ctx.beginPath(); ctx.rect(x - 16, cut, 32, 14); ctx.clip(); ctx.globalAlpha = .28; d(n, going ? t * 1.6 : t, x, feet); ctx.restore(); ctx.save(); ctx.beginPath(); ctx.rect(x - 16, cut - 40, 32, 40); ctx.clip(); d(n, going ? t * 1.6 : t, x, feet); ctx.restore();
    ctx.fillStyle = '#e8fbff'; ctx.fillRect(x - 7, cut, 4, 1); ctx.fillRect(x + 4, cut, 4, 1); ctx.fillStyle = 'rgba(232,251,255,.7)'; ctx.fillRect(x - 5, cut + 1, 11, 1); if (going) { const w = -f; for (let i = 0; i < 3; i++) { const o = 9 + ((t * 9 + i * 5) % 14); ctx.globalAlpha = 1 - (o - 9) / 14; ctx.fillRect(x + w * o - 1, cut + 1 + (i % 2) * 2, 4, 1); } ctx.globalAlpha = 1; if (t % .55 < .2) { ctx.fillStyle = '#fff'; ctx.fillRect(x + w * 7, cut - 3, 1, 1); ctx.fillRect(x + w * 9, cut - 2, 1, 1); ctx.fillRect(x - w * 8, cut - 2, 1, 1); } }
    p.hit = [x - 8, y - 14, x + 8, y + 4]; if (NEW && NEW.frames[baseOf(it) + '_over']) drawHome(ctx, baseOf(it) + '_over', it.x, it.y);
  },
};
const sfxs = L => { for (const [n, at, vol] of L) setTimeout(() => uk.sfx(n, { vol: vol || .6 }), at); };
const here2 = (H, p, s) => H.home && H.me === p && p.spot === s.id && p.state === 'act';
// the ones that go on as long as you do (js/sound_hooks.js asks, a few times a second): the fire while it's lit, and whatever you're on
const LOOPS = { run: 'treadmill_A', swim: 'swimmer_loop_A', grill: 'grill_food_loop_A' };
G.EXTRA.homeLoops = (H, L, v) => {
  if (H.plan.items.some(i => i.k === 'fireplace' && i.home && i.home.lit === S.day)) L.fireplace_loop_B = v;
  const p = H.me, s = p && p.state === 'act' && H.spots.find(z => z.id === p.spot), n = s && LOOPS[s.use]; if (n) L[n] = n === 'treadmill_A' ? v * .4 : v;
  if (DE.homeId() === 'mansion') L.fountain_loop_A = v * .6;
};
const DO = {
  warm(H, p, s, again) { const h = s.item.home, on = h.lit === S.day; if (on && !again) return; h.lit = on ? 0 : S.day; uk.sfx(on ? 'steam' : 'fire_light_B'); G.save(); },      // lit till you go to bed, or till you tap it again
  soak(H, p, s, again) { if (!again) uk.sfx('water_get_in_B'); }, lie(H, p, s, again) { if (!again) uk.sfx('hammock_creak_A'); },
  tinker(H, p, s) { sfxs([['tinker_A', 100, 1]]); },
  pool(H, p, s, again) {      // and then you walk around and play the other side
    if (again || !p.poolT || H.t - p.poolT > 9) p.poolN = 0; p.poolT = H.t; sfxs([['pool_balls_B', 2000, 1]]);
    setTimeout(() => { const o = here2(H, p, s) && p.poolT != null && p.poolN < 4 && H.spots.find(z => z.use === 'pool' && z.item === s.item && z.id !== s.id); if (o && !p.bubble) { p.poolN++; H.useSpot(o); } }, 4600); return p.poolN % 2 ? false : undefined;
  },
  run() {}, lift() { sfxs([['set_down', 2800, .6]]); },
  car(H, p, s, again) { if (!again) sfxs([['car_door_A', 0], [s.item.hm === 'beater' ? 'engine_no_start_A' : 'car_start_B', 900, .45], ['radio_tune_A', s.item.hm === 'beater' ? 6300 : 3200, .8]]); if (!uk.still()) for (let i = 0; i < 3; i++) setTimeout(() => { if (here2(H, p, s)) H.addFx('note', s.item.x + 24, s.item.y + 24); }, 2600 + i * 500); },
  mower: (H, p) => own(H, p), lights: (H, p) => own(H, p),
  telescope(H, p, s) { uk.sfx('tick', { vol: .6 }); if (partOfDay() === 'night') setTimeout(() => { if (here2(H, p, s) && H.ui.atHome && !H.decorating()) scope(H.ui); }, uk.still() ? 300 : 1500); },
  sauna(H, p, s, again) { if (!again) sfxs([['door_close', 60, .5], ['sauna_hiss_B', 900, 1]]); },
  piano(H, p, s) {      // the one song in the bench
    uk.sfx('piano_B', { by: 'piano' }); for (let i = 0; i < 5; i++) setTimeout(() => { if (here2(H, p, s) && !uk.still()) H.addFx('note', s.item.x + s.item.w - 14, s.item.y + 6); }, 300 + i * 680);
  },
  swim(H, p, s, again) { if (!again) { p.sw = p.swT = 0; uk.sfx('pool_splash_A'); } },
};
export const USE = DO;
// the telescope, at night: the picture pulls out from your terrace over the whole town (every neighborhood that's open to you), all of it dark but the houses that are yours
function scope(ui) {
  if (document.getElementById('hmScope') || !ui.app) return; const root = document.createElement('div'); root.id = 'hmScope'; root.style.cssText = 'position:absolute;inset:0;z-index:60;background:#0f1236;touch-action:none;overflow:hidden';
  root.innerHTML = `<canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas><div style="position:absolute;left:12px;right:12px;bottom:104px;display:flex;flex-direction:column;align-items:center;gap:10px"><div class="bub" id="hmScopeSay" style="margin:0 auto;opacity:0;transition:opacity .4s">${esc(W('scope'))}</div><button class="btn teal" id="hmScopeOk" style="min-width:140px;min-height:48px">${esc(W('scope_ok'))}</button></div>`;
  ui.app.appendChild(root); ui.quiet = true; const cv = root.firstChild, ctx = cv.getContext('2d'), r0 = root.getBoundingClientRect(), k = Math.min(2.5, window.devicePixelRatio || 1), VW = r0.width, VH = r0.height; cv.width = Math.round(VW * k); cv.height = Math.round(VH * k);
  const home = G.lot(S.home.lot), hh = HD.hoodOf(home.id), ids = [hh].concat(HD.openList().map(h => h.id).filter(i => i !== hh)), TW = 1100, TH = 1140, GAP = 10, area = VH - 236;
  let cols = 1, best = 0; for (let c = 1; c <= ids.length; c++) { const q = Math.min(VW / (c * (TW + GAP)), area / (Math.ceil(ids.length / c) * (TH + GAP))); if (q > best) { best = q; cols = c; } }
  const rows = Math.ceil(ids.length / cols), at = {}, z1 = best * .985; ids.forEach((id, i) => { const row = Math.floor(i / cols), n = row === rows - 1 ? ids.length - row * cols : cols; at[id] = [(i % cols) * (TW + GAP) + (cols - n) * (TW + GAP) / 2, row * (TH + GAP)]; });
  const mine = [home.id].concat(S.owned || [], Object.entries(S.home.past || {}).filter(([id]) => id !== 'basement').map(([, p]) => p.lot)).filter((x, i, a) => a.indexOf(x) === i).map(G.lot).filter(l => l && at[HD.hoodOf(l.id)]).map(l => { const o = at[HD.hoodOf(l.id)]; return { x: o[0] + l.x + l.w / 2, y: o[1] + l.y + l.h / 2, w: l.w, h: l.h, l, id: HD.hoodOf(l.id) }; });
  const small = {}, seen = {}; let full = null, dead = false; const season = G.seasonNow();
  (async () => { for (const id of ids) {      // one at a time, each kept small: a phone can't hold them all
    let im = id === HD.current() && D.map.img; if (!im) im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = HD.seasonFile(id, season); }); if (dead) return;
    const c = document.createElement('canvas'); c.width = 330; c.height = 342; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; if (im) x.drawImage(im, 0, 0, im.width * .3, im.height * .3); else { x.fillStyle = '#5a8a58'; x.fillRect(0, 0, 330, 342); x.fillStyle = '#8a7a68'; for (const l of HD.lotsOf(id)) x.fillRect(l.x * .3, l.y * .3, l.w * .3, l.h * .3); } small[id] = c; if (id === hh) full = im; if (window.__freeze) draw(); } })();
  const glow = document.createElement('canvas'); glow.width = glow.height = 64; { const x = glow.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,130,.95)'); g.addColorStop(.3, 'rgba(255,186,90,.4)'); g.addColorStop(1, 'rgba(255,170,70,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const H0 = mine[0], z0 = 3, end = [VW / 2 + (H0.x - (cols * (TW + GAP) - GAP) / 2) * z1, 18 + area / 2 + (H0.y - (rows * (TH + GAP) - GAP) / 2) * z1], T0 = performance.now(), LONG = uk.still() ? 0 : 5200, ease = u => (u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2); let back = 0;
  function draw() {
    const now = performance.now(), u0 = scope.at != null ? scope.at : LONG ? Math.min(1, Math.max(0, (now - T0 - 350) / LONG)) : 1, u = back ? Math.max(0, 1 - (now - back) / 650) * ease(u0) : ease(u0), z = z0 * Math.pow(z1 / z0, u), m = (z0 - z) / (z0 - z1), hx = VW / 2 + (end[0] - VW / 2) * m, hy = VH / 2 + (end[1] - VH / 2) * m, X = x => (x - H0.x) * z + hx, Y = y => (y - H0.y) * z + hy;
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#0f1236'; ctx.fillRect(0, 0, VW, VH); { const y0 = Y(0); for (let i = 0; i < 90; i++) { const a = (i * 97.3) % VW, b = (i * 53.7) % 420; if (b < y0 - 8) { ctx.fillStyle = i % 5 ? '#8f93cc' : '#f4f1ff'; ctx.fillRect(Math.round(a), Math.round(b), i % 5 ? 1 : 2, i % 5 ? 1 : 2); } } }
    for (const id of ids) { const o = at[id], c = small[id]; if (!c) continue; seen[id] = seen[id] || now; const x = X(o[0]), y = Y(o[1]), w = TW * z, h = TH * z; if (x > VW || y > VH || x + w < 0 || y + h < 0) continue; const big = id === hh && full && z > .42; ctx.globalAlpha = uk.still() || id === hh ? 1 : Math.min(1, (now - seen[id]) / 500); ctx.imageSmoothingEnabled = !big || z < 1; if (big) ctx.drawImage(full, x, y, full.width * z, full.height * z); else ctx.drawImage(c, x, y, w, h); ctx.fillStyle = 'rgba(16,18,62,.7)'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2); }
    ctx.globalAlpha = 1; const t = uk.still() ? 0 : now / 1000, dot = Math.max(0, Math.min(1, (1.1 - z) / .7));
    mine.forEach((q, i) => {
      const x = X(q.x), y = Y(q.y); if (x < -80 || y < -80 || x > VW + 80 || y > VH + 80 || !small[q.id]) return; const tw = 1 + .12 * Math.sin(t * 2 + i * 1.7), g = Math.max(i ? 22 : 34, q.w * z * 2) * tw;
      if (z > .42 && full && q.id === hh) { ctx.imageSmoothingEnabled = z < 1; ctx.drawImage(full, q.l.x, q.l.y, q.w, q.h, x - q.w * z / 2, y - q.h * z / 2, q.w * z, q.h * z); ctx.fillStyle = 'rgba(255,190,90,.16)'; ctx.fillRect(x - q.w * z / 2, y - q.h * z / 2, q.w * z, q.h * z); }
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35 + .5 * dot; ctx.drawImage(glow, x - g / 2, y - g / 2, g, g); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = dot; const s = i ? 2 : 3; ctx.fillStyle = INK; ctx.fillRect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2); ctx.fillStyle = i ? '#ffd880' : '#fff3c8'; ctx.fillRect(x - s, y - s, s * 2, s * 2); ctx.globalAlpha = 1;
    });
    if (u0 >= 1 && !back) { const q = root.querySelector('#hmScopeSay'); if (q) q.style.opacity = 1; }
    if (back && now - back > 650) shut();
  }
  const shut = () => { if (dead) return; dead = true; root.remove(); ui.quiet = false; }, leave = () => { if (back || performance.now() - T0 < 350) return; uk.sfx('tap', { vol: .5 }); root.querySelector('#hmScopeSay').style.opacity = 0; back = performance.now(); if (uk.still()) shut(); };
  root.querySelector('#hmScopeOk').onclick = leave; cv.onclick = leave; const loop = () => { if (dead) return; if (!root.isConnected || !ui.atHome) return shut(); if (!window.__freeze) draw(); requestAnimationFrame(loop); }; scope.draw = draw; draw(); requestAnimationFrame(loop); uk.sfx('swish', { vol: .3 });
}
export const scopeAt = u => { scope.at = u; };      // (for pictures: hold it there)
function own(H, p) {
  const st = ownState(), k = { cut: 'mow_cut', snow: 'mow_snow', no: 'lights_no', up: 'lights_up' }[st]; if (k) { if (!p.bubble) H.say(p, pick(N.say[k]), 2.6); return false; }
  if (st === 'go') { uk.sfx('pop'); setTimeout(() => { if (H.home && H.ui.atHome) H.ui.homeOwn(); }, 350); } return false;
}

// ---------------------------------------------------------------- the current home's own words, for whoever asks decorate.js for them
const says = {};
function dress() {
  const d = DE.homeDef(); if (N && d && d._nick) d.nick = fill(d._nick, { address: (G.lot((S.home || {}).lot || d.lot) || {}).address });
}

// ---------------------------------------------------------------- the start: before a save loads (it may live in one)
export async function init() {
  const once = f => fetch(f).then(r => (r.ok ? r.json() : null)).catch(() => null), get = async f => (await once(f)) || (await once(f)) || once(f), j = await get('data/homes.json'), H = SP.homeData; if (!j || !H || !SP.home) return;
  const [extra, sheet] = await Promise.all([get('data/homes_pieces.json'), get('assets/home/homes_new.json')]);
  N = j; T = j.text;
  if (sheet && sheet.frames) { const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'assets/home/homes_new.png'; }); if (im) for (const n in sheet.frames) SP.home.frames[n] = sheet.frames[n].slice(0, 4).concat(im); if (im) { NEW = sheet; SKIES = {}; for (const n in sheet.frames) if (/^wall_(fence|rail|hedge)_[a-z]+$/.test(n)) SKIES[n] = SP.home.frames[n]; } }
  if (extra) for (const k in extra.items) {      // hers, the way the rest of the game keeps a piece: needs = [what the home must have, the reason]
    const d = extra.items[k], on = (j.sell || []).includes(k); d.needs = d.needsTag ? [d.needsTag, d.needs] : null; if (j.at[k]) d.at = j.at[k]; for (const m of Object.values(d.models)) { m.away = 1; if (!on) m.shop = null; }
  }
  if (extra && extra.palette) for (const k in extra.palette) if (!H.palette[k]) H.palette[k] = extra.palette[k];
  for (const src of [j, extra]) if (src) { Object.assign(H.items, src.items || {}); for (const k in src.models || {}) if (H.items[k]) Object.assign(H.items[k].models, src.models[k]); }
  for (const k in H.items) for (const m of Object.values(H.items[k].models)) if (m.frame && homeHas(m.frame)) for (const mid in H.items[k].models) if (H.items[k].models[mid] === m) SP.home.frames[`${k}_${mid}_as_is_front`] = SP.home.frames[m.frame];
  plainOnes();
  for (const id of j.ladder) { const d = j.homes[id]; if (!d.ready) continue; d._nick = d.nick; H.homes[id] = d; D.floorplans.plans[id] = d.plan; if (d.level > 1) (LV.UNLOCKS[d.level] = LV.UNLOCKS[d.level] || []).push(['home_' + id, W('unlock', { name: d.name })]); }
  // what you say and do in them
  for (const id of j.ladder) if (j.homes[id].ready) j.homes[id].doing = Object.assign({}, j.doing, j.homes[id].doing);
  // the Suburban Home's own lot closes off its street. The lots it can fall back on don't: there its words say "street"
  for (const id of j.ladder) { const d = j.homes[id], swap = o => { for (const k in o) { const s = o[k]; if (s && typeof s === 'object') swap(s); else if (typeof s === 'string' && /cul-de-sac/.test(s)) Object.defineProperty(o, k, { enumerable: true, configurable: true, get: () => ((lotFor(id) || d.lot) === d.lot ? s : s.replace(/cul-de-sac/g, 'street')) }); } }; for (const k of ['blurb', 'desc', 'maxed', 'hello', 'doing', 'say', 'garden_new']) if (d[k]) { if (typeof d[k] === 'object') swap(d[k]); else { const o = { v: d[k] }; swap(o); if (/cul-de-sac/.test(d[k])) Object.defineProperty(d, k, Object.getOwnPropertyDescriptor(o, 'v')); } } }
  DE.YARD.stars = yardStars;
  const U = HV.HOMEUSE; Object.assign(U.act, { stoop: 'sit', rail: 'back', grill: 'cook', mower: 'back', lights: 'back' }); for (const k in POSE) U.act[k] = 'idle'; U.drop = Object.keys(POSE); Object.assign(U.hip(), { h_lawn_chair: 9 }); Object.assign(U.name(), j.fixnames); for (const k in j.look) U.look[k] = U.look[k] || j.look[k];
  for (const k in j.say) U.say[k] = U.say[k] || j.say[k];
  for (const k of ['stoop', 'rail']) Object.defineProperty(U.say, k, { enumerable: true, configurable: true, get: () => ((DE.homeDef().say || {})[k] || {})[partOfDay()] });
  { const L = U.say.telescope || []; Object.defineProperty(U.say, 'telescope', { enumerable: true, configurable: true, get: () => (partOfDay() === 'day' ? L.filter(s => !/light|still in there/.test(s)) : L) }); }      // (nobody's lights are on in the daytime)
  MK.KEEP.lot = id => { const a = N && S && homeAt(id); return !!a; };
  G.onReset.push(() => { try { DE.homeDef() && dress(); noRabbit(); offMarket(); } catch (e) { console.error('homes', e); } });
}

// ---------------------------------------------------------------- the screens
export function install(UI, HouseView, MapView, house) {      // (house: the one house view there is. Some of its methods are its own by now, so those are wrapped on it)
  if (!N) return; const P = UI.prototype, V = HouseView.prototype, M = MapView.prototype;
  // the map: your home in its best look with its lights on and a little house on a post; nothing at all while you live at Grandma's
  const ids = LK.ext.ids, look = LK.ext.look, here = () => (S && S.home && N.homes[S.home.id] ? S.home.lot : null);
  LK.ext.ids = () => { const l = here(); return l ? ids().concat(l) : ids(); }; LK.ext.look = id => (id === here() ? 'loved' : look(id));
  LK.ext.home = id => { const a = homeAt(id); return a ? (a[1] === 'kept' ? 'sale' : a[1]) : null; };
  wrap(M, 'drawShelter', function (was, ctx) { const r = was(), l = here() && D.map.byId[here()]; if (l && HD.hoodOf(l.id) === HD.current()) marker(ctx, l); return r; });
  // your place stays where it is on the wall; the sky over a balcony goes by the clock
  HV.HOMEUSE.sky = skies; HV.HOMEUSE.outside = outside; HV.HOMEUSE.strip = strip; HV.HOMEUSE.gaps = gaps;
  // a grill going (and later a fireplace, a hot tub): its loop while it's lit, and its light on the dark
  wrap(V, 'litOf', function (was, it, night) { return it.hk === 'fireplace' ? !!it.home && it.home.lit === S.day : /^(grill|hot_tub|cardio|sauna)$/.test(it.hk || '') ? this.using(it) : it.hk === 'swimming_pool' ? partOfDay() !== 'day' : was(); });
  wrap(V, 'drawHomeItem', function (was, ctx, it, R, night) {
    const f0 = NEW && it.home && it.home.c && DE.frameOf(it.home), A = f0 && NEW.anims[this.litOf(it, night) ? f0 + '_on' : f0]; if (!A) return was();
    drawHome(ctx, A.frames[uk.still() ? 0 : Math.floor(this.t * A.fps) % A.frames.length], it.x, it.y);
  });
  wrap(V, 'nightLights', function (was, night) { const L = was(); if (landed(this)) L.push({ x: this.plan.front[0].x + 16, y: this.bottom + 10, r: 22, sy: .8, c: 'rgba(255,196,110,0.5)' }); if (inGrounds(this)) for (const [x, y] of lamps) L.push({ x, y, r: 24, sy: .9, c: 'rgba(255,206,120,0.5)' }); if (NEW) for (const it of this.plan.items) { const q = it.home && (NEW.lights[`${it.hk}_${it.hm}_${it.turn || 'front'}`] || (it.hk === 'swimming_pool' && [[36, 32, 40, .75, 'rgba(110,240,236,0.42)']])); if (q && this.litOf(it, night)) for (const [x, y, r, sy, c] of q) L.push({ x: it.x + x, y: it.y + y, r, sy, c }); } return L; });

  // a very wide home (the Mansion) opens up close, at the front door, as tall as the screen has room for: slide it with a finger, "Whole house" shows all of it. It slides along by
  // itself when you walk out of the picture, and when a piece from your box is held near the edge
  const wide = H => H.home && H.ww > 500, roomZ = H => Math.max(H.fitZ * 1.35, Math.min(2.6, (H.v.H - 46 - (H.decorating() || H.ui.sheetOpen ? 40 : 145)) / (H.plan.h + 22)));
  const close = (H, x) => { const v = H.v; v.tw = null; v.z = roomZ(H); v.cx = x == null ? v.cx : x; v.cy = H.wh / 2; v.clamp(); };
  wrap(house, 'openHome', function (was) { const r = was(); if (wide(this)) close(this, this.plan.front[0].x); return r; });
  wrap(house, 'resize', function (was) { const w = wide(this) && this.fitZ, x = this.v.cx, up = w && this.isClose(), r = was(); if (up) close(this, x); return r; });
  wrap(house.decor, 'open', function (was) { const x = this.house.v.cx, on = this.on, r = was(); if (this.on && !on && wide(this.house)) { this.house.v.tw = null; close(this.house, x); } return r; });
  wrap(house.decor, 'heldAt', function (was, wx, wy, sx, sy) { this._at = sx == null ? null : [sx, sy]; return was(); });
  wrap(house, 'update', function (was, dt) {
    const p = this.me, v = this.v, w = wide(this), x0 = p && p.x, r = was(); if (!w || !p) return r; const D1 = this.decor, q = D1.on && D1.held && !v.lifting && D1._at;
    if (q && q[1] < v.H - 2) { const e = 34, d = q[0] < e ? -1 : q[0] > v.W - e ? 1 : 0; if (d) { v.cx += d * 240 * dt / v.z; v.clamp(); const [a, b] = v.sw(q[0], q[1]); D1.heldAt(a, b, q[0], q[1]); } }
    else if (!D1.on && p.state === 'walk' && !v.tw && !v.ptr.size && this.isClose()) { const m = 70, a = v.ws(x0, 0)[0], b = v.ws(p.x, 0)[0]; if (a > 0 && a < v.W) { const over = b < m && p.x < x0 ? b - m : b > v.W - m && p.x > x0 ? b - (v.W - m) : 0; if (over) { v.cx += Math.sign(over) * Math.min(Math.abs(over) / v.z, 90 * dt); v.clamp(); } } }
    return r;
  });

  // you, using them
  wrap(house, 'loadPlan', function (was) { const r = was(); if (this.home) for (const s of this.spots) if (s.item && s.item.hk && INSIDE.includes(s.use)) s.sortY = s.item.sort + .4; return r; });
  wrap(house, 'useSpot', function (was, s, after) { const r = was(), p = this.me; if (p && HOPS.includes(s.use) && s.item && p.target === s.id && p.after) { const f = p.after; p.after = q => { q.hop = { id: s.id, x: q.x, y: q.y }; f(q); }; } return r; });
  wrap(house, 'meUse', function (was, p, s, again) { const f = DO[s.use]; return f && f(this, p, s, again) === false ? undefined : was(); });
  wrap(house, 'drawMe', function (was, ctx, p) {
    const s = p.me && p.spot && (p.state === 'act' || p.state === 'wait') && !p.anim && !p.wet && this.spot(p.spot), f = s && s.item && s.item.home && POSE[s.use]; if (!f) return was();
    const st = this.meStrip(), t = still0(p.actT), d = (n, k, x, y) => { const [i, flip] = ME.meFrame(n, Math.max(0, k)); ME.drawMeFrame(ctx, st, i, flip, x, y); p.hit = [s.x - 8, s.y - 17, s.x + 8, s.y + 1]; }, h = p.hop;
    if (!HOPS.includes(s.use) && s.use !== 'car' && s.use !== 'sauna') { ctx.fillStyle = 'rgba(43,35,64,.3)'; ctx.beginPath(); ctx.ellipse(Math.round(s.x), Math.round(s.y) + .5, 6, 2.2, 0, 0, 7); ctx.fill(); }
    if (h && h.id === s.id && !uk.still() && p.actT < .4) { const k = p.actT / .4; return d('jump', .3, h.x + (s.x - h.x) * k, h.y + (s.y - h.y) * k - Math.sin(k * Math.PI) * 9); } p.hop = null; f(this, d, p, s, t, ctx);
  });
  const parts = G.OWNSHOP.parts; G.OWNSHOP.parts = () => parts() * (S && S.home && S.home.items && S.home.items.some(h => h.k === 'workbench') ? .9 : 1);      // a workbench set out: what you fix yourself costs less in parts
  // your own lights, along your own roof
  wrap(house, 'drawSparkFx', function (was, ctx) {
    if (N.homes[this.lotId] && FX.litOn((S.home || {}).lot) && this.lotId === DE.homeId()) { const C = ['#ff4b4b', '#4b8bff', '#3fd35a', '#ffd23f', '#ffffff'], t = still0(this.t), y = this.OY - 5; for (let i = 0, x = 7; x < this.ww - 8; x += 7, i++) { const a = y + [0, 1, 2, 1][i % 4]; ctx.globalAlpha = .22 + .1 * Math.sin(t * 2.5 + i * 1.3); ctx.fillStyle = C[i % 5]; ctx.fillRect(x - 2, a - 1, 7, 6); ctx.globalAlpha = 1; ctx.fillStyle = INK; ctx.fillRect(x - 3, a - 1, 7, 1); ctx.fillRect(x, a, 3, 1); ctx.fillStyle = C[i % 5]; ctx.fillRect(x, a + 1, 3, 3); ctx.fillStyle = '#fff'; ctx.fillRect(x, a + 1, 1, 1); } }
    return was();
  });
  // the one thing only this home has, on its sign: the grass, or the lights in winter
  wrap(P, 'renderHomePanel', function (was) {
    const r = was(), el = $('housePanel'), at = el && el.querySelector('.btns3'), st = ownState(), k = st && DE.homeDef().own; if (!at || !st || st === 'no' || el.querySelector('#hmOwn')) return r;
    at.insertAdjacentHTML('afterend', `<button class="card gd-home" id="hmOwn" style="margin-top:8px"><span class="pic"></span><span class="grow"><span class="name" style="display:block">${esc(W('own_' + k))}</span><span class="sub">${esc(W('own_' + k + '_' + (st === 'go' ? 'sub' : st)))}</span></span></button>`);
    const b = $('hmOwn'), f = SP.home.frames[k === 'mow' ? 'home_mower' : 'home_lights'], c = document.createElement('canvas'); c.width = f[2] * 2; c.height = f[3] * 2; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(f[4], 0, 0, f[2], f[3], 0, 0, c.width, c.height); b.firstChild.append(c);
    b.onclick = () => { if (st !== 'go') { uk.sfx('tick'); return; } uk.sfx('tap'); this.homeOwn(); }; return r;
  });
  // the game's own Mow and Holiday Lights, at your own house: nobody pays you, it takes no energy, and nobody's watching
  P.homeOwn = async function () {
    const k = DE.homeDef().own; if (this._own || ownState() !== 'go') return; this._own = true; const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.quiet = true; let R = null, F = null;
    try {
      const [FR, GM0, WD, OD, SH] = await Promise.all([import('./fix/frame.js'), k === 'mow' ? import('./fix/mow.js') : import('./fix/lights.js'), k === 'mow' ? import('./fix/words4.js') : import('./fix/words5.js'), import('./fix/outdoor.js'), import('./sound_hooks.js')]); try { SH.patchFix(FR); } catch (e) { /* the plain sounds, then */ }
      await WD.load([k]); F = FR; FR.Snd._game = k; let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) { /* right-handed */ } S.fix = S.fix || {}; const pl = S.fix.played = S.fix.played || {};
      R = await FR.play(OD.wrap(GM0, k, { dry: true, small: k === 'mow' }), { root, kit: k === 'mow' ? 1 : 0, step: k === 'mow' ? FX.K.step(FX.K.learn(S), k) : 0, seed: (Math.random() * 2 ** 32) >>> 0, level: Math.min(2, pl[k] || 0), left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false), who: null, sprite: '_nobody', out: false, clean: true, kids: false, again: false, words: hushed(WD[k]('neighbor', { clean: true, out: false })), say: (q, r) => WD.stamp(k, q, r), doneLabel: 'Done', test: this.fixTest || null });
      if (!R.quitAt) pl[k] = (pl[k] || 0) + 1;
    } catch (e) { console.error('homes', e); R = { quitAt: 'broke' }; }
    if (F) F.Snd._game = null; root.remove(); this.quiet = false; this._own = false;
    if (R.quitAt) { if (R.quitAt !== 'start') this.toast(W(R.quitAt === 'broke' ? 'own_broke' : 'own_half')); } else { if (k === 'mow') S.home.mown = S.day; else FX.litHome(S.home.lot); uk.sfx('level'); this.toast(W('own_' + k + '_done'), 'good', 'house'); }
    G.save(); G.emit('change'); if (this.atHome && this.renderHomePanel) this.renderHomePanel(); return R;
  };

  const early = f => { const t0 = performance.now(); return () => { if (performance.now() - t0 > 350) f(); }; };      // (the tap that opened a card never presses what's under it)
  P.homeCard = function (id) {
    const d = def(id), lot = lotFor(id); if (!d || !lot) return; const l = G.lot(lot), why = whyNot(id), was = DE.homeDef();
    uk.sfx('flip', { vol: .6 });
    const btn = why && why !== 'cash' ? `<button class="btn green wide" disabled>${esc(why)}</button>` : CARD.holdBtn('hmBuy', W('move_in', { money: money(d.price) }), d.price);
    CARD.show(this, `<div class="crtop"><span id="crPic"></span><div class="grow"><h2 style="margin:0">${esc(d.name)}</h2><div class="sub">${esc(l.address)}</div><div class="price">${money(d.price)}</div></div></div>
      <div style="margin:8px 0">${esc(d.blurb)}</div><div class="sub" style="margin-bottom:8px">${esc(W('limit', { n: d.ceiling, was: was.ceiling }))}</div>${btn}<button class="btn small gray wide" id="hmLater" style="margin-top:8px;min-height:44px">${esc(W('later'))}</button>`);
    this.homePic(lot); if ($('hmBuy')) $('hmBuy').style.minHeight = '50px'; $('hmLater').onclick = early(() => CARD.close(this));
    if (!why) { const b = $('hmBuy'), t0 = performance.now(); uk.hold(b, 750, () => this.homeHow(id), { ringAt: b.querySelector('.ringhost'), onTap: () => { if (performance.now() - t0 < 350) return; uk.bump(b, 'wig'); uk.sfx('nope'); this.toast(W('hold')); } }); }
  };
  // the homes in other neighborhoods: tap one and For Sale turns to that neighborhood, with the home at the top (Rook)
  P.farHomes = function (ids) {
    uk.sfx('flip', { vol: .6 });
    CARD.show(this, `<h2>${esc(W('far_title'))}</h2>${ids.map(id => `<button class="btn plain wide" data-far="${id}" style="min-height:50px;margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="text-align:left">${esc(def(id).name)}<br><span class="sub">${esc((HD.openList().find(h => h.id === HD.hoodOf(lotFor(id))) || {}).name || '')}</span></span><span class="price">${money(def(id).price)}</span></button>`).join('')}<button class="btn small gray wide" id="hmLater" style="margin-top:10px;min-height:44px">${esc(W('gran_no'))}</button>`);
    $('hmLater').onclick = early(() => CARD.close(this));
    document.querySelectorAll('[data-far]').forEach(b => { b.onclick = early(() => { uk.sfx('pop'); CARD.close(this); this.saleHood = HD.hoodOf(lotFor(b.dataset.far)); this.estateSel = null; this.renderEstate(); const sc = $('listPanel') && $('listPanel').querySelector('.scroll'); if (sc) sc.scrollTop = 0; }); });
  };
  P.homePic = function (lot, tries = 0) {
    // its neighborhood's map is still on the way: the picture goes in when it lands
    if (HD.hoodOf(lot) !== HD.current() && tries < 40) { const s0 = $('crPic'); if (s0) { s0.style.display = 'inline-block'; s0.style.width = '120px'; s0.style.height = '96px'; } if (s0) setTimeout(() => { if ($('crPic') === s0) this.homePic(lot, tries + 1); }, 200); return; }
    const s = $('crPic'), h = D.map.houses && D.map.houses.houses[lot]; if (!s) return; if (tries) s.style.cssText = ''; const l = G.lot(lot), im = h && D.map.housesImg, [w, hh] = im ? [h.w, h.h] : [l.w, l.h]; const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d');
    try { if (im) x.drawImage(im, h.sx, h.sy, w, hh, 0, 0, w, hh); else if (HD.hoodOf(lot) === HD.current()) x.drawImage(D.map.img, l.x, l.y, w, hh, 0, 0, w, hh); else return s.remove(); } catch (e) { return s.remove(); }
    CARD.paint(s, c, w, hh, 2);
  };
  // nothing is paid until you say how
  P.homeHow = function (id) {
    uk.sfx('flip', { vol: .6 });
    CARD.show(this, `<h2>${esc(W('how'))}</h2><div class="sub">${esc(W('how_sub'))}</div>
      <button class="btn teal wide" id="hmAuto" style="margin-top:10px;min-height:52px">${esc(W('auto'))}</button><div class="sub" style="margin:4px 4px 12px">${esc(W('auto_sub'))}</div>
      <button class="btn orange wide" id="hmEmpty" style="min-height:52px">${esc(W('empty'))}</button><div class="sub" style="margin:4px 4px 12px">${esc(W('empty_sub'))}</div>
      <button class="btn small gray wide" id="hmNo" style="min-height:44px">${esc(W('later'))}</button>`);
    $('hmAuto').onclick = early(() => this.homeBuy(id, 'auto')); $('hmEmpty').onclick = early(() => this.homeBuy(id, 'empty')); $('hmNo').onclick = early(() => CARD.close(this));
  };
  P.homeBuy = async function (id, mode) {
    if (this._moving) return; const r = buy(id, mode, this.house); if (!r) { uk.sfx('nope'); CARD.close(this); return; }
    this._moving = true; CARD.close(this); uk.sfx('cash'); this.renderTop && this.renderTop();
    try { if (r.first && this.momentPlay) await this.momentPlay('moving_out'); } catch (e) { console.error('homes', e); }
    this._moving = false; this.goHome({ spark: true });
    if (r.boxed) setTimeout(() => { if (this.atHome) this.toast(W(r.boxed === 1 ? 'in_box_1' : 'in_box', { n: r.boxed }), '', 'house'); }, 5200);
    return r;
  };
  P.oldCard = function (id) {
    const l = G.lot(S.home.past[id].lot); uk.sfx('flip', { vol: .6 });
    CARD.show(this, `<div class="crtop"><span id="crPic"></span><div class="grow"><h2 style="margin:0">${esc(W('old_title'))}</h2><div class="sub">${esc(def(id).name)}, ${esc(l.address)}</div></div></div><div style="margin:8px 0">${esc(W('old_sub'))}</div><button class="btn teal wide" id="hmOk" style="min-height:48px">${esc(W('old_ok'))}</button>`);
    this.homePic(l.id); $('hmOk').onclick = early(() => CARD.close(this));
  };
  wrap(P, 'tapLot', function (was, l) {
    const a = l && !(HD.hoodOf(l.id) === HD.current() && HD.looking()) && homeAt(l.id); if (!a || a[1] === 'kept') return was();
    if (a[1] === 'here') return this.goHome(); return a[1] === 'old' ? this.oldCard(a[0]) : this.homeCard(a[0]);
  });
  // one quiet line at the top of the For Sale list, for a home you could move to
  wrap(P, 'renderEstate', function (was) {
    const r = was(); if (this.estateTab === 'mine') return r; const hood = HD.openList().length > 1 ? this.saleHood || HD.home() : 'midtown', sc = $('listPanel') && $('listPanel').querySelector('.scroll'); if (!sc) return r;
    // the ones in other neighborhoods, by name, so nobody buys the first one they see without knowing about the rest (Rook)
    const all = forYou(), far = all.filter(id => HD.hoodOf(lotFor(id)) !== hood && HD.isOpen(HD.hoodOf(lotFor(id))));
    if (far.length && (far.length < all.length || hood === HD.hoodOf(here() || D.game.story_lots.grandma))) {
      const b = document.createElement('button'); b.className = 'btn plain wide hmFar'; b.id = 'hmFar'; b.style.cssText = 'min-height:44px;margin:6px 0'; b.textContent = W(far.length > 1 ? 'row_far' : 'row_far_1', { n: far.length });
      sc.prepend(b); b.onclick = () => this.farHomes(far);
    }
    for (const id of forYou().reverse()) {
      const lot = lotFor(id), d = def(id); if (HD.hoodOf(lot) !== hood) continue; const el = document.createElement('div'); el.className = 'lrow'; el.dataset.home = id;
      el.innerHTML = `<span></span><div class="grow"><div class="name">${esc(W('row'))}</div><div class="sub">${esc(W('row_sub', { name: d.name, n: d.ceiling }))}</div><div><span class="price">${money(d.price)}</span></div></div>`;
      sc.prepend(el); try { el.firstChild.replaceWith(this.thumb(lot)); } catch (e) { /* its neighborhood's pictures aren't in yet */ }
      el.onclick = () => { uk.sfx('tap'); this.map.focus(lot, 3); this.homeCard(id); };
    }
    return r;
  });
  wrap(P, 'leaveHome', function (was) { const l = here(), m = this.map && this.map.v, k = l && G.lot(l); if (k && m && HD.hoodOf(l) === HD.current()) { m.cx = k.x + k.w / 2; m.cy = k.y + k.h / 2; } return was(); });      // you come out where you live

  // ---- Grandma's house, once you've moved out: go in, say hi, give the plate back
  const G1 = () => D.game.story_lots.grandma, away = () => DE.homeId() !== 'basement';
  wrap(P, 'grandmaChoice', function (was) {
    if (!away()) return was(); uk.sfx('flip', { vol: .6 }); const plate = givePlate();
    this.modal(`<h2>${esc(G.lot(G1()).address)}</h2><div class="sub">${esc(plate ? W('gran_plate') : W('gran_sub'))}</div><div class="row" style="gap:10px;margin:10px 0;align-items:center"><span data-portrait="grandma"></span><div class="bub grow">${esc(pick(T[plate ? 'gran_plate_say' : 'gran_hi']))}</div></div><button class="btn small gray wide" id="mNo" style="min-height:44px">${esc(W('gran_no'))}</button>`);
    this.faces($('overlay'), 56, 52); $('mNo').onclick = early(() => this.closeModal());
  });
  P.visitGrandma = function () { this.travel(HD.hoodOf(G1()), ok => { if (!ok) return; this.setScreen('map'); this.map.focus(G1(), 3); setTimeout(() => { if (this.screen === 'map') this.grandmaChoice(); }, 500); }); };
}
function marker(ctx, l) {      // a little house on a post, in the yard
  const x = Math.round(l.x + l.w - 5), y = Math.round(l.y + l.h - 13), R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
  R(4, 9, 2, 6, INK); R(4, 0, 2, 1, INK); R(3, 1, 4, 1, INK); R(2, 2, 6, 1, INK); R(1, 3, 8, 1, INK); R(0, 4, 10, 6, INK); R(4, 1, 2, 1, '#3fa8a0'); R(3, 2, 4, 1, '#3fa8a0'); R(2, 3, 6, 1, '#3fa8a0'); R(1, 5, 8, 4, '#fff3c8'); R(4, 6, 2, 3, '#ec5d8c');
}
