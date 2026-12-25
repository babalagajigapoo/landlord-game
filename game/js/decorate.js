// Decorating your home (Grandma's basement in the test week): the storage box, the shops, placing by thumb,
// walls and floors, room stars, the comfort limit and max energy. Saved as S.home: see notes/round2/hooks_clover.md.
// Clover, 2026-12-21. Reads data/home.json (SP.homeData) and the home sheet (SP.home), both loaded by sprites.js.
import * as G from './game.js';
import { S } from './game.js';
import * as uk from './uikit.js';
import { SP, slug, homeHas, homeSize, frameCanvas, iconCanvas } from './sprites.js';
import { INK } from './pixel.js';
import { W } from './words.js';

const HD = () => SP.homeData;
export const ready = () => !!SP.homeData;
const clone = o => JSON.parse(JSON.stringify(o));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const pick = a => a[Math.floor(Math.random() * a.length)];
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- what a piece is
export function defOf(k) { const H = HD(); return (H && (H.items[k] || H.building[k])) || keepDef(k) || PAGE.more[k] || pageDef(k); }
// a front page in a frame (Fern; js/milestones.js draws it): { k: 'page_first_tenant', m: 'page' }. Free, hangs on a wall, counts for nothing but the look
export const PAGE = { draw: null, icon: () => null, head: () => '', size: [13, 16], more: {} };      // more: other small framed things (js/beststreet.js: the ribbon)
const PAGE_DEF = { name: W.pageName, place: 'wall', tab: 'Wall', turns: ['front'], page: true, models: { page: { name: W.pageName, price: 0, energy: 0, size: PAGE.size, colors: [''], keep: true } } };
const pageDef = k => (/^page_/.test(k || '') ? PAGE_DEF : null);
// keepsakes: what a legend leaves you when they go (Patty's LS.keepsakes, through Kip's LG.keepsakes()). Each is one of Mabel's
// legend_* drawings with a place of its own; free, and they can't be sold. Saved like any piece: { k: 'legend_skillet', m: 'keep' }
const KEEPS = {};
function keepDef(k) {
  if (!/^legend_/.test(k || '')) return null; if (KEEPS[k]) return KEEPS[k];
  const L = SP.home && SP.home.legends && SP.home.legends[k]; if (!L || !homeHas(k)) return null;
  const place = L.place === 'wall' ? 'wall' : L.place === 'top' ? 'top' : 'floor';
  return (KEEPS[k] = { name: L.what, place, tab: place === 'wall' ? 'Wall' : 'Stuff', turns: ['front'], keepsake: true, legend: L.legend,
    models: { keep: { name: L.what, price: 0, energy: 0, size: homeSize(k), colors: [''], keep: true } } });
}
// into the storage box: what a piece keeps
export const boxed = x => Object.assign({ uid: x.uid, k: x.k, m: x.m, c: x.c }, x.came ? { came: x.came } : {}, x.line ? { line: x.line, from: x.from } : {});
export const isKeepsake = h => !!(h && /^legend_/.test(h.k || '') && (defOf(h.k) || {}).keepsake);
let LGm = null; import('./legends.js').then(m => { LGm = m; }).catch(() => {});   // loaded late: legends.js reaches back here through folk.js
// anything new a legend left: into the box, once
export function giveKeepsakes(h) {
  if (!LGm || !LGm.keepsakes || !h) return [];
  let list = []; try { list = LGm.keepsakes() || []; } catch (e) { list = []; }
  const got = [];
  for (const k of list) {
    if (!keepDef(k.piece)) continue;   // no drawing for it yet: it waits
    if (!h.items.concat(h.box).some(x => x.k === k.piece)) { h.box.push({ uid: 'h' + h.nextId++, k: k.piece, m: 'keep', c: '', from: k.legend, line: k.line || '' }); got.push(k); }
    try { LGm.kept(k.piece); } catch (e) {}
  }
  return got;
}
export const isBuild = k => !!(HD() && HD().building[k]);
export function modelOf(h) {
  const d = defOf(h.k); if (!d) return null;
  if (isBuild(h.k)) return { name: d.name, price: d.price, size: d.size, energy: 0, colors: d.colors || null, shop: d.shop, style: null };
  return d.models[h.m] || null;
}
export function turnsOf(h) { const d = defOf(h.k), m = modelOf(h); return !d || !m || m.kit ? ['front'] : (d.turns || ['front']); }
export const nameOf = h => { const m = modelOf(h), d = defOf(h.k); return m ? m.name : d ? d.name : h.k; };
export function placeOf(h) { const d = defOf(h.k); return d ? d.place : 'floor'; }
export function defaultColor(k, m) {
  const d = defOf(k); if (!d) return '';
  if (isBuild(k)) return d.tops ? d.tops[0] + '|' + d.fronts[0] + (d.faucets ? '|' + d.faucets[0] : '') : d.colors[0];
  return ((d.models[m] || {}).colors || [''])[0];
}
// the frame on the home sheet: <item>_<model>_<colour>_<turn>[_on] (Mabel's naming, assets/home/home.json)
export function frameOf(h, lit) {
  const d = defOf(h.k), m = modelOf(h); if (!d || !m || m.kit) return null;
  if (d.keepsake || d.page) return h.k;
  const t = h.turn || 'front';
  if (isBuild(h.k)) {
    if (d.tops) { const [tp, fr] = String(h.c || defaultColor(h.k)).split('|'); return `${h.k}_std_${slug(tp)}-${slug(fr)}_${t}`; }
    return `${h.k}_std_${slug(h.c || d.colors[0])}_front`;
  }
  const base = `${h.k}_${h.m}_${slug(h.c)}_${t}`;
  if (lit && homeHas(base + '_on')) return base + '_on';
  if (homeHas(base)) return base;
  for (const c of m.colors || []) { const n = `${h.k}_${h.m}_${slug(c)}_${t}`; if (homeHas(n)) return lit && homeHas(n + '_on') ? n + '_on' : n; }
  return base;
}
export function sizeOf(h) {
  const f = frameOf(h), s = f && homeSize(f); if (s) return s;
  const m = modelOf(h); if (!m) return [10, 10];
  if ((h.turn === 'side' || h.turn === 'side_r') && m.side) return m.side.slice();
  return (m.size || [10, 10]).slice();
}
export function faucetOf(h) { if (h.k !== 'counter_sink') return null; const p = String(h.c || '').split('|'); return 'faucet_std_' + slug(p[2] || 'chrome') + '_front'; }
// where people use it, in its own pixels: [[use, dx, dy]]. below = how far the surface under an on-top thing reaches
export function usesOf(h, w, hh, below = 0) {
  const d = defOf(h.k); if (!d) return [];
  const u = d.use, t = h.turn || 'front', side = t !== 'front'; if (d.at) return d.at[t] || [];      // (a piece with uses of its own: the fire-escape chair, the grill. js/homes.js)
  const ms = (SP.home && SP.home.spots && SP.home.spots[h.k + '_' + h.m]) || null;   // Mabel's spots, front views only
  const pts = v => (v && typeof v[0] === 'number' ? [v] : v || []);
  if (u === 'bed') { if (!side && ms && ms.sleep) return pts(ms.sleep).map(([x, y]) => ['bed', x, y]); return side ? [['bed', w / 2, hh / 2 + 4]] : [['bed', w / 2, hh - 9]]; }
  if (u === 'seat') {
    if (side) return [];   // nobody sits on a seat turned sideways (no side sitting drawings)
    if (ms && ms.sit) return pts(ms.sit).map(([x, y]) => ['couch', x, y + 1]);
    if (w >= 24) return [['couch', Math.round(w * 0.3), hh], ['couch', Math.round(w * 0.7), hh]];
    return [['couch', w / 2, hh]];
  }
  if (u === 'fridge') return t === 'side' ? [['fridge', w + 5, hh - 4]] : t === 'side_r' ? [['fridge', -5, hh - 4]] : [['fridge', Math.min(6, w / 2), hh + 5]];
  if (u === 'coffee' || (u === 'plant' && d.place === 'top')) return [[u, w / 2, hh + below + 5]];
  if (u === 'heater' || u === 'plant' || u === 'sink') return [[u, w / 2, hh + 5]];
  if (u === 'drums') return [['drums', w / 2, Math.round(hh * 0.55)]];
  return [];
}

// ---------------------------------------------------------------- the saved home
// S.home = { v, id, nextId, items:[{uid,k,m,c,x,y,turn,flip,on,lit,door}], box:[{uid,k,m,c,due}], rooms:{id:{floor,wall,owned[]}},
//            applied, sets:{id:day}, got:{'item:model':n} }      x,y = top-left of the drawing in floor-plan pixels
// which home you live in: Grandma's basement till you buy one (js/homes.js adds the others to homeData.homes and does the moving)
export const homeId = (s = S) => { const id = s && s.home && s.home.id; return id && HD() && HD().homes[id] ? id : 'basement'; };
export const homeDef = id => HD().homes[id || homeId()];
const vetoOf = m => (homeDef().veto && m && m.veto) || '';            // (Grandma only says no in her own basement)
export const isHome = id => !!(HD() && HD().homes[id]);      // (a home of yours, as a place id: 'basement', 'apartment'...: never a lot)
// what a piece needs from the home (a gas line, hookups...): the reason it can't go here, or null. room: that room, else any room
// the rooms here a fussy piece can go in, said out loud: "the library or the sun room" ('' = it isn't fussy, or nowhere here will do)
export function goesIn(h) { const d = defOf(h.k), m = modelOf(h), n = (m && m.needs) || (d && d.needs), has = n && (homeDef().has || {})[n[0]]; if (!has || !has.length) return ''; const R = has.slice(0, 3).map(id => homeDef().rooms[id]).filter(Boolean).map(r => 'the ' + r.name.toLowerCase()); return R.length > 1 ? R.slice(0, -1).join(', ') + ' or ' + R[R.length - 1] : R[0] || ''; }
export function needsWhy(h, room) { const d = defOf(h.k), m = modelOf(h), n = (m && m.needs) || (d && d.needs); if (!n) return null; const has = (homeDef().has || {})[n[0]]; return has && has.length ? (!room || has.includes(room) ? null : m && m.away && goesIn(h) ? `Not here. Try ${goesIn(h)}.` : n[2] || n[1]) : n[1]; }
export function ensureHome(s = S) {
  const H = HD(); if (!H || !s) return null;
  let B = H.homes.basement;
  let h = s.home;
  if (!h || typeof h !== 'object') h = s.home = {};
  if (!h.v) {
    Object.assign(h, { v: 2, id: 'basement', nextId: 1, items: [], box: [], rooms: {}, applied: H.base, sets: {}, got: {} });
    const ids = {};
    for (const [k, m, c, x, y, on] of B.starter.items) { const uid = 'h' + h.nextId++; ids[k] = uid; const it = { uid, k, m, c, x, y, turn: 'front' }; if (on) it.on = ids[on]; h.items.push(it); }
  }
  // v2 (2026-12-21): Mabel's floor lamp grew from 13 to 24 px tall; its foot stays where it was
  if (h.v === 1) { for (const x of h.items || []) if (x && x.k === 'floor_lamp') x.y -= 11; h.v = 2; }
  const keepIt = x => x && ((defOf(x.k) && modelOf(x)) || /^legend_/.test(x.k || ''));   // a keepsake stays even before the sheet has loaded
  // a piece nobody knows (a file that didn't load) waits to the side instead of being thrown out, and comes back to the box when the game knows it again (Linden)
  const odd = (h.items || []).concat(h.box || [], h.aside || []).filter(x => x && x.k && !keepIt(x)), back = (h.aside || []).filter(keepIt);
  h.items = (h.items || []).filter(keepIt); h.box = (h.box || []).filter(keepIt).concat(back.map(boxed)); if (odd.length) h.aside = odd; else delete h.aside;
  h.rooms = h.rooms || {}; B = homeDef(homeId(s));
  for (const id in B.starter.rooms) {
    const st = B.starter.rooms[id], r = h.rooms[id] = Object.assign({ floor: st.floor, wall: st.wall }, h.rooms[id] || {});
    r.owned = Array.from(new Set([st.floor, st.wall].concat(r.owned || [])));
  }
  if (h.applied == null) h.applied = H.base;
  h.sets = h.sets || {}; h.got = h.got || {};
  if (!h.nextId) h.nextId = 1 + Math.max(0, ...h.items.concat(h.box).map(x => +String(x.uid).slice(1) || 0));
  return h;
}

// ---------------------------------------------------------------- comfort: 10 + the best placed piece of each kind, up to the home's limit
export function comfort(items) {
  const H = HD(), best = {};
  let fridge = null, stove = false, sink = false, plants = 0;
  for (const h of items) {
    const m = modelOf(h), d = defOf(h.k); if (!m || !d || m.gran) continue;
    if (h.came && !/^(stove|counter)/.test(h.k)) continue;      // came with the place: only what you bring counts, but its stove and its counters are a kitchen (Linden)
    if (h.k === 'fridge') fridge = fridge || m.name;
    if (h.k === 'stove') stove = true;
    if (h.k === 'counter_sink') sink = true;
    if (d.kind === 'green' && !/fake/.test(h.m)) plants++;
    const k = d.kind; if (!k || k === 'kitchen' || k === 'green' || !H.kinds[k]) continue;
    const e = Math.min(m.energy || 0, H.kinds[k].max);
    if (!best[k] || e > best[k].v) best[k] = { v: e, name: m.name };
  }
  if (fridge) best.kitchen = { v: stove ? (sink && joinedCounters(items) >= 3 ? 3 : 2) : 1, name: fridge };
  if (plants >= 3) best.green = { v: 1, name: plants + ' plants' };
  let add = 0; for (const k in best) add += best[k].v;
  const ceiling = homeDef().ceiling;
  return { best, add, raw: H.base + add, max: Math.min(ceiling, H.base + add), ceiling, plants };
}
function joinedCounters(items) {
  const cs = items.filter(h => /^counter/.test(h.k)).map(h => ({ x: h.x, y: h.y, w: sizeOf(h)[0] })).sort((a, b) => a.y - b.y || a.x - b.x);
  let best = 0, run = 0, prev = null;
  for (const c of cs) { run = prev && prev.y === c.y && Math.abs(prev.x + prev.w - c.x) <= 1 ? run + 1 : 1; best = Math.max(best, run); prev = c; }
  return best;
}
// your max energy, from what's set out now: [comfort, how much it changed]
export function settleEnergy() {
  const c = comfort(S.home.items), delta = c.max - (S.home.applied ?? HD().base);
  if (delta) { S.maxEnergy = Math.max(1, S.maxEnergy + delta); S.energy = Math.min(S.maxEnergy, Math.max(Math.min(S.energy, 1), S.energy + delta)); S.home.applied = c.max; G.emit('energy'); }
  return [c, delta];
}
// what one piece would add if it went down now ("+1", or "+0" when something as good of its kind is already placed)
export function gainOf(h, items) {
  const without = items.filter(x => x.uid !== h.uid);
  return comfort(without.concat([h])).max - comfort(without).max;
}
export function kindLabel(h) {
  const d = defOf(h.k), H = HD(); if (!d) return '';
  if (modelOf(h).gran) return "Grandma's: counts for nothing";
  if (h.came) return W.cameWith;
  if (d.keepsake) return 'Keepsake'; if (d.page) return W.pageName;
  if (d.kind && H.kinds[d.kind]) return H.kinds[d.kind].name;
  return 'Decor: counts for room stars';
}

// ---------------------------------------------------------------- room stars and the home rating (0-5 per room, never energy)
export const YARD = { stars: null };      // (a yard of your own has five things of its own to star: js/homes.js)
export function stars(house, home) {
  const B = homeDef(), P = house.plan, res = {};
  for (const r of house.rooms) {
    const def = B.rooms[r.id]; if (def && def.yard && YARD.stars) { res[r.id] = YARD.stars(house, r, def); continue; } if (!def || !def.for) continue;      // (a hall or a balcony has no stars)
    const its = P.items.filter(i => i.room === r), mine = its.filter(i => i.uid && !i.gran && !i.fixed);
    const look = home.rooms[r.id] || {}, st = B.starter.rooms[r.id] || {};
    const p = {};
    p.furnished = def.for.every(f => (f === 'washer' || f === 'toilet') ? its.some(i => i.k === f) : mine.some(i => (defOf(i.hk) || {}).use === f));
    p.light = its.some(i => i.lamp || /^lamp_/.test(i.k) || i.k === 'window' || i.k === 'p_hiwindow');
    p.walls = look.wall !== st.wall || mine.some(i => i.layer === 'wall');
    const styles = {};
    for (const i of mine) { const s = (modelOf({ k: i.hk, m: i.hm }) || {}).style; if (s && s !== 'basic') styles[s] = (styles[s] || 0) + 1; }
    p.theme = Object.values(styles).some(n => n >= 3);
    p.finished = look.floor !== st.floor && its.some(i => i.hk === 'rug' || i.hk === 'curtains');
    const area = r.w * (r.h - r.face); let cov = 0;
    for (const i of its) if (i.layer === 'solid' && !i.on) { const [a, b, c, d] = house.footprint(i); cov += Math.max(0, c - a) * Math.max(0, d - b); }
    p.crammed = cov > area * 2 / 3;
    const n = ['furnished', 'light', 'walls', 'theme', 'finished'].filter(k => p[k]).length - (p.crammed ? 1 : 0);
    res[r.id] = { n: Math.max(0, n), p, name: def.name, forText: def.forText };
  }
  const ids = Object.keys(res);
  const rating = ids.length ? Math.round(ids.reduce((a, k) => a + res[k].n, 0) / ids.length * 10) / 10 : 0;
  return { rooms: res, rating };
}
export function setProgress(home) {
  const H = HD(); if (!H) return [];
  return H.sets.map(s => {
    const have = s.pieces.filter(pc => {
      const [k, m] = pc.split(':');
      if (k === 'wall') return Object.values(home.rooms).some(r => String(r.wall).startsWith('wall_' + m));
      return home.items.some(h => h.k === k && h.m === m);
    }).length;
    return { id: s.id, name: s.name, have, need: s.pieces.length, done: have >= s.pieces.length, reward: s.reward, pieces: s.pieces };
  });
}
const setOf = h => (HD().sets.find(s => s.pieces.includes(h.k + ':' + h.m)) || null);

// ---------------------------------------------------------------- the decorating screen
const TABS = ['All', 'Sit', 'Bed', 'Cook', 'Stuff', 'Wall', 'Build'];
const SHOPS = ['thrift', 'flatpak', 'baek', 'quikpik', 'okoro', 'grandma'];
const SHOP_SHORT = { thrift: "Lolly's", flatpak: 'FlatPak', baek: "Baek's", quikpik: 'QuikPik', okoro: 'Okoro', grandma: 'Grandma' };
const FIX = { p_stairs: 'stairs', counter: "Grandma's counter", p_hotplate: 'hot plate', washer: 'washer', dryer: 'dryer', water_heater: 'water heater', laundry_pile: 'laundry pile', toilet: 'toilet', mirror: 'mirror', shower: 'shower', wall_shelf_small: 'shelf', p_hiwindow: 'window' };
const PLACED = ['Nice.', 'Ooh.', 'That works.', 'Fancy.', 'Yes.', 'Tasteful. Suspicious.', 'Grandma saw that.'];
const PLACED_COUCH = 'Look at you, with a couch.';   // only right after a couch goes down
const SHOP_LINE = {
  thrift: "It's all used and it's all cheap. Lolly buys your old things back, too.",
  flatpak: "You order it on your phone, and it comes tomorrow morning in a box. You have to put it together.",
  baek: "Mr. Baek keeps the lamps, plants and coffee makers in the back, by the birdseed.",
  quikpik: "They've got fridges and TVs, new in the box, stacked up by the door.",
  okoro: "You can get counters, floors and walls here, and Mr. Okoro comes over and puts them in.",
  grandma: "She says you can have one of each, for free. She'll want them back clean."
};

export class Decor {
  constructor(house, ui) {
    this.house = house; this.ui = ui;
    this.on = false; this.work = null; this.undo = []; this.mode = 'box'; this.tab = 'All'; this.shopTab = 'thrift';
    this.lookRoom = null; this.sel = null; this.held = null; this.preview = null; this.shopPick = {}; this.placed = [];
    this.bounce = null; this.t = 0;
    if (!document.querySelector('link[href="css/decorate.css"]')) { const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'css/decorate.css'; document.head.appendChild(css); }
    this.watchPanel();
  }
  // the home panel gets a Decorate / Shop row (Kip can call panelHtml()/bindPanel() himself; this adds it if he hasn't)
  watchPanel() {
    const el = $('housePanel'); if (!el || typeof MutationObserver === 'undefined') return;
    new MutationObserver(() => {
      if (!this.house.home || this.on || el.querySelector('[data-deco]') || !el.querySelector('#hmLeave')) return;
      const b = el.querySelector('.btns3'); if (!b) return;
      b.insertAdjacentHTML('afterend', this.panelHtml()); this.bindPanel(el);
    }).observe(el, { childList: true });
  }
  panelHtml() {
    if (!ready()) return '';
    const home = ensureHome(); if (!home) return '';
    const st = this.house.plan && this.house.home ? stars(this.house, home) : null, c = comfort(home.items);
    const box = home.box.filter(b => !b.due || b.due <= S.day).length;
    return `<div class="deco-row" data-deco="row"><button class="btn orange" data-deco="open">${uk.icon('house', 1)}Decorate${box ? `<span class="deco-badge">${box}</span>` : ''}</button><button class="btn gold" data-deco="shop">${uk.icon('coin', 1)}Shop</button></div>
      <div class="deco-sum" data-deco="sum"><span>${starHtml(st ? Math.round(st.rating) : 0)} Home ${st ? st.rating.toFixed(1) : '-'}</span><span>${uk.icon('sun', 1)}Comfort ${c.max}/${c.ceiling}</span></div>`;
  }
  bindPanel(el) {
    el.querySelectorAll('[data-deco="open"]').forEach(b => b.onclick = () => this.open('box'));
    el.querySelectorAll('[data-deco="shop"]').forEach(b => b.onclick = () => this.open('shop'));
  }
  // houseview asks what to build the basement from
  state() { return this.on ? this.work : ensureHome(); }
  onHome() {
    const home = ensureHome(); if (!home) return;
    const gifts = giveKeepsakes(home);
    if (gifts.length) { G.save(); setTimeout(() => this.ui.toast && this.ui.toast(`${gifts[0].item || nameOf({ k: gifts[0].piece, m: 'keep' })} is in your box.${gifts.length > 1 ? ' And ' + (gifts.length - 1) + ' more.' : ''} Free, and it's yours to keep.`, 'good', 'house'), 1400); }
    const came = home.box.filter(b => b.due && b.due <= S.day && !b.told);
    if (came.length) { came.forEach(b => b.told = 1); setTimeout(() => this.ui.toast && this.ui.toast(`Your FlatPak box came! ${nameOf(came[0])}${came.length > 1 ? ' and more' : ''}. Some assembly required.`, 'good', 'house'), 900); G.save(); }
  }

  // ---------------------------------------------------------- open / close
  open(mode = 'box', o = {}) {
    if (!ready() || !this.house.home || this.on) return;
    const me = this.house.me;
    if (this.house.spark || this.house.sleepCb || (me && ['held', 'fall', 'land', 'spawn'].includes(me.state))) return;
    ensureHome();
    this.on = true; this.work = clone(S.home); this.undo = []; this.mode = mode; this.sel = null; this.held = null; this.preview = null; this.placed = []; this.colorOpen = false;
    if (o.shop) this.shopTab = o.shop;
    this.house.v.o.longMs = 140;
    this.house.rebuildHome();
    // your little person steps aside by the front door and waits
    if (me) { me.bubbles = []; me.bubble = null; const f = this.house.plan.front[0], [x, y] = this.house.clampIn(f.x - 10, this.house.bottom - 8); this.house.walkTo(x, y); }
    this.house.zoomWhole();
    this.build();
    uk.sfx('flip', { vol: 0.6 });
  }
  close(commit) {
    if (!this.on) return;
    if (this.held) this.cancelHeld();
    if (this.preview) this.unpreview();
    this.on = false; this.house.v.o.longMs = 250;
    if (this.hud) this.hud.remove(); if (this.root) this.root.remove(); if (this.ghost) this.ghost.remove();
    this.hud = this.root = this.ghost = null;
    this.house.rebuildHome();
    if (commit) this.afterDone();
    this.ui.renderHousePanel && this.ui.renderHousePanel();
  }
  done() {
    if (this.held) return;
    if (this.preview) this.unpreview();
    const bad = this.pathProblem();
    if (bad) { uk.sfx('nope'); this.say(bad, 'bad'); uk.shake($('dcDone')); return; }
    const before = S.maxEnergy;
    S.home.items = this.work.items; S.home.rooms = this.work.rooms; S.home.box = this.work.box; S.home.nextId = Math.max(S.home.nextId, this.work.nextId || 0);
    const [c, delta] = settleEnergy();
    S.home.lastDecorated = S.day;
    const newly = setProgress(S.home).filter(s => s.done && !S.home.sets[s.id]);
    for (const s of newly) S.home.sets[s.id] = S.day;
    G.save();
    uk.sfx(delta > 0 ? 'level' : 'pop', { vol: 0.7 }); uk.buzz(15);
    this.close(true);
    if (delta) this.ui.toast && this.ui.toast(`Max energy ${before} → ${S.maxEnergy}${c.max >= c.ceiling ? ` (${homeDef().maxed || 'the basement is maxed out'})` : ''}`, delta > 0 ? 'good' : 'bad', 'sun');
    for (const s of newly) setTimeout(() => { this.ui.toast && this.ui.toast(`Set complete: ${s.name}! ${s.reward}`, 'good', 'heart'); const L = $('fxLayer'); if (L && !uk.still()) uk.confetti(L, {}); }, 700);
  }
  afterDone() {
    // your little person comes back and tries out the newest thing that can be used
    const h = this.house, p = h.me; if (!p) return;
    const usable = u => h.spots.find(s => s.item && s.item.uid === u && s.use !== 'bed');
    const uid = this.placed.slice().reverse().find(usable);
    if (!uid) { const bed = this.placed.find(u => h.spots.some(s => s.item && s.item.uid === u && s.use === 'bed')); if (bed) setTimeout(() => h.say(p, 'New bed. Tonight is going to be GOOD.', 2.6), 600); return; }
    const s = usable(uid);
    setTimeout(() => { if (!this.on && h.home && p.state !== 'held') h.useSpot(s, q => { h.say(q, pick(['Ooh, new!', 'Let me try this.', 'Okay, this is nice.', 'Fancy.']), 2.2); setTimeout(() => { if (q.spot === s.id) h.meUse(q, s, true); }, 1400); }); }, 500);
  }

  // ---------------------------------------------------------- undo
  snap() { this.undo.push(JSON.stringify({ items: this.work.items, box: this.work.box, rooms: this.work.rooms })); if (this.undo.length > 60) this.undo.shift(); }
  doUndo() {
    if (this.held) return;
    if (this.preview) { this.unpreview(); this.render(); return; }
    const s = this.undo.pop(); if (!s) { uk.sfx('nope', { vol: 0.5 }); return; }
    Object.assign(this.work, JSON.parse(s)); this.sel = null;
    this.house.rebuildHome(); this.render(); uk.sfx('flip', { vol: 0.6, rate: 0.9 });
  }
  // a purchase or sale changes every snapshot too, so undo never brings back money or loses a piece
  patchUndo(fn) { this.undo = this.undo.map(s => { const o = JSON.parse(s); fn(o); return JSON.stringify(o); }); }

  // ---------------------------------------------------------- geometry
  get OX() { return this.house.OX; }
  get OY() { return this.house.OY; }
  rectOf(h) { const [w, hh] = sizeOf(h); return { x: h.x + this.OX, y: h.y + this.OY, w, h: hh }; }
  liftable(x, y) {
    if (this.held || this.preview) return null;
    let best = null;
    for (const it of this.house.plan.items) {
      if (!it.uid || it.fixed || !it.w) continue;
      const pad = it.w < 14 ? 4 : 1;
      if (x < it.x - pad || x > it.x + it.w + pad || y < it.y - pad || y > it.y + it.h + pad) continue;
      const sc = (it.uid === this.sel ? 1000 : 0) + (it.layer === 'wall' ? 400 : it.layer === 'floor' ? -100 : it.on ? 300 + it.sort : it.sort);
      if (!best || sc > best.sc) best = { it, sc };
    }
    return best && best.it.uid;
  }
  zones() {
    // places nothing solid may stand: doorways, the front door, the stairs (with a reason for each)
    const h = this.house, out = [], RN = homeDef().rooms, hub = homeDef().hub || 'main';
    for (const d of h.doors) {
      if (d.v) { const o = d.R.id === hub ? d.L : d.R; out.push([d.L.x + d.L.w - 12, d.y0 - 1, d.R.x + 12, d.y1 + 1, `Blocks the doorway to the ${((RN[o.id] || {}).name || 'next room').toLowerCase()}`]); }
      else out.push([d.x0 - 1, d.U.y + d.U.h - 12, d.x1 + 1, d.Lo.y + d.Lo.face + 12, 'Blocks the doorway']);
    }
    for (const f of h.plan.front) out.push([f.x0 - 1, f.r.y + f.r.h - 12, f.x1 + 1, h.bottom, 'Blocks the front door']);
    const st = h.stairs && h.stairs(); if (st) out.push([st.x, st.y + st.h - 2, st.x + st.w + 4, st.y + st.h + 12, 'Blocks the stairs. Grandma needs those.']);
    return out;
  }
  // where a held piece would land with its bottom-centre wanted at (bx, by); ok + a plain reason when it can't
  snapAt(h, bx, by) {
    const house = this.house, d = defOf(h.k), [w, hh] = sizeOf(h), place = d.place, t = h.turn || 'front';
    const OX = this.OX, OY = this.OY, gx = v => Math.round((v - OX) / 4) * 4 + OX, gy = v => Math.round((v - OY) / 4) * 4 + OY;
    const c = { x: gx(bx - w / 2), y: gy(by - hh), w, h: hh, ok: true, why: '', hint: '', on: null, door: null };
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    let r = house.roomAt(bx, Math.min(by, house.bottom - 1));
    c.room = r; const nw = place !== 'wall' && r && needsWhy(h, r.id);
    const held = this.held, others = house.plan.items.filter(i => !(held && (i.uid === held.h.uid || held.riders.some(q => q.uid === i.uid))));
    const nm = i => { const n = i.name || FIX[i.k] || 'that'; return /^([A-Z]\w* )*[A-Z]\w*'s /.test(n) ? n : 'the ' + n.split(' ').map(w => /^\W*[A-Z]{2,}\W*$/.test(w) ? w : w.toLowerCase()).join(' '); };
    const inter = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
    if (place === 'wall') {
      r = house.roomAt(bx, Math.max(by - hh / 2, 0)); c.room = r; c.layer = 'wall';
      c.x = cl(c.x, r.x + 1, r.x + r.w - w - 1); c.y = cl(Math.round(by - hh), r.y + 1, r.y + r.face - hh - 1);
      if (d.ceiling) c.y = r.y + 1; else if (hh > r.face - 2) return Object.assign(c, { ok: false, why: 'Too tall for this wall' });
      const me = [c.x, c.y, c.x + w, c.y + hh];
      for (const o of others) if (o.layer === 'wall' && o.room === r && inter(me, [o.x, o.y, o.x + o.w, o.y + o.h])) return Object.assign(c, { ok: false, why: `Overlaps ${nm(o)}` });
      c.hint = 'Hangs on the wall';
      return c;
    }
    if (place === 'doorway') {
      let best = null, bd = 30;
      house.doors.forEach((dd, i) => { const [x, y] = dd.v ? [dd.x + 2.5, (dd.y0 + dd.y1) / 2] : [dd.x, dd.y + 2]; const dist = Math.hypot(x - bx, y - (by - hh / 2)); if (dist < bd) { bd = dist; best = { i, x, y }; } });
      c.layer = 'door';
      if (!best) return Object.assign(c, { ok: false, why: 'Goes in a doorway' });
      if (others.some(o => o.layer === 'door' && o.door === best.i)) return Object.assign(c, { ok: false, why: 'That doorway already has one' });
      return Object.assign(c, { x: Math.round(best.x - w / 2), y: Math.round(best.y - hh / 2), door: best.i, hint: 'Hangs in the doorway' });
    }
    if (place === 'top') {
      let s = null, sd = 1e9;
      for (const o of others) {
        if (!o.surface) continue;
        if (bx < o.x - 4 || bx > o.x + o.w + 4 || by < o.y - 14 || by > o.y + o.h + 8) continue;
        const dist = Math.hypot(bx - (o.x + o.w / 2), by - (o.y + o.topY));
        if (dist < sd) { sd = dist; s = o; }
      }
      c.layer = 'solid';
      if (!s) return Object.assign(c, { ok: false, why: 'Needs a table, counter or shelf to sit on' });
      if (w > s.w + 2) return Object.assign(c, { ok: false, why: `Too big for ${nm(s)}` });
      c.x = cl(Math.round(bx - w / 2), s.x, s.x + s.w - w); c.y = s.y + s.topY - hh; c.on = s.uid; c.room = s.room; c.surface = s;
      const me = [c.x, c.y, c.x + w, c.y + hh];
      for (const o of others) if (o.on && o.on === s.uid && inter(me, [o.x, o.y, o.x + o.w, o.y + o.h])) return Object.assign(c, { ok: false, why: `No room on ${nm(s)}` });
      c.hint = 'Sits on ' + nm(s);
      return c;
    }
    if (nw) return Object.assign(c, { ok: false, why: nw });
    // floor things, rugs and against-the-wall things
    const fb = r.y + r.face, counter = /^counter/.test(h.k);
    if (place === 'back') {
      const up = d.wallUp != null ? d.wallUp : Math.max(0, Math.min(hh - 8, 26));
      const sideL = t === 'side' || t === 'left', sideR = t === 'side_r' || t === 'right';
      const backWall = t === 'front' || h.k === 'counter_end' || h.k === 'counter_corner';
      if (sideL) c.x = r.x; else if (sideR) c.x = r.x + r.w - w;
      if (backWall) {
        const wallY = fb - up;
        if (d.needsWall || counter || Math.abs(c.y - wallY) <= 10) { c.y = wallY; c.hint = 'Snaps to the wall'; } else c.y = Math.max(c.y, wallY);
        if (h.k !== 'counter_corner') {
          c.x = cl(c.x, r.x, r.x + r.w - w);
          if (c.x - r.x <= 6) c.x = r.x; else if (r.x + r.w - (c.x + w) <= 6) c.x = r.x + r.w - w;
          if (counter) for (const o of others) if (/^h_counter/.test(o.k) || o.k === 'counter') {
            if (Math.abs(o.y + o.h - (c.y + hh)) > 1) continue;
            if (Math.abs(c.x - (o.x + o.w)) <= 6) { c.x = o.x + o.w; c.hint = 'Joins the counter'; } else if (Math.abs(c.x + w - o.x) <= 6) { c.x = o.x - w; c.hint = 'Joins the counter'; }
          }
        }
      } else { c.y = cl(c.y, fb - 4, r.y + r.h - hh); c.hint = 'Against the side wall'; }
    } else {
      c.x = cl(c.x, r.x, r.x + r.w - w);
      c.y = place === 'rug' ? cl(c.y, fb + 1, r.y + r.h - hh) : cl(c.y, Math.min(fb + 3 - Math.max(0, hh - 6), r.y + r.h - hh), r.y + r.h - hh);
    }
    c.layer = place === 'rug' ? 'floor' : 'solid';
    if (c.x < r.x - 0.5 || c.x + w > r.x + r.w + 0.5 || c.y + hh > r.y + r.h + 0.5) return Object.assign(c, { ok: false, why: "Doesn't fit in here" });
    if (c.layer === 'floor') return c;
    const fp = house.footprint({ k: 'h_' + h.k, room: r, x: c.x, y: c.y, w, h: hh });
    c.fp = fp;
    for (const o of others) if (o.layer === 'solid' && !o.on && inter(fp, house.footprint(o))) return Object.assign(c, { ok: false, why: `Overlaps ${nm(o)}` });
    for (const z of this.zones()) if (inter(fp, z)) return Object.assign(c, { ok: false, why: z[4] });
    const spots = usesOf(h, w, hh).map(([u, dx, dy]) => ({ use: u, x: c.x + dx, y: c.y + dy }));
    const bad = this.pathProblem(fp, spots, nameOf(h));
    if (bad) return Object.assign(c, { ok: false, why: bad });
    return c;
  }
  // nobody gets trapped: from the front door you can reach the bed, the toilet, a fridge, the stairs and every doorway
  pathProblem(fp, ownSpots = [], name = 'that') {
    const h = this.house, g0 = h.grid; if (!g0) return null;
    const g = Object.assign(Object.create(Object.getPrototypeOf(g0)), g0, { walk: g0.walk.slice() });
    if (fp) g.block(fp[0] - 1, fp[1], fp[2] + 1, fp[3] + 1);
    const f = h.plan.front[0], [fx, fy] = g.nearestFree(f.x, f.r.y + f.r.h - 6);
    const seen = new Uint8Array(g.W * g.H), q = [[fx, fy]]; seen[g.i(fx, fy)] = 1;
    while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!g.ok(nx, ny)) continue; const ni = g.i(nx, ny); if (g.walk[ni] && !seen[ni]) { seen[ni] = 1; q.push([nx, ny]); } } }
    const reach = s => { const [cx, cy] = g.nearestFree(s.x, s.y), [mx, my] = g.center(cx, cy); return seen[g.i(cx, cy)] && Math.hypot(mx - s.x, my - s.y) <= 20; };
    const LINES = { bed: `You'd have to climb over the ${String(name).toLowerCase()} to get to bed.`, toilet: 'That walls off the toilet. Think about that.', fridge: 'That cuts you off from the fridge.', stairs: 'Grandma needs those stairs.' };
    for (const use of ['bed', 'toilet', 'fridge', 'stairs']) {
      const ss = h.spots.filter(s => s.use === use); if (!ss.length) continue;
      if (!ss.some(reach)) return LINES[use];
    }
    for (const s of ownSpots) if (!reach(s)) return "You couldn't get to it there.";
    for (let i = 0; i < g.W * g.H; i++) if (g.door[i] >= 0 && !seen[i]) {
      const d = g.doors[g.door[i]], o = d && d.R ? (d.R.id === (homeDef().hub || 'main') ? d.L : d.R) : null;
      return `That blocks the way into the ${o ? ((homeDef().rooms[o.id] || {}).name || 'next room').toLowerCase() : 'next room'}.`;
    }
    return null;
  }

  // ---------------------------------------------------------- holding a piece (from the room or from the box)
  startHeld(h, from) {
    const riders = from === 'room' ? this.work.items.filter(x => x.on === h.uid) : [];
    this.held = { h, from, orig: clone(h), riders: riders.map(x => ({ uid: x.uid, dx: x.x - h.x, dy: x.y - h.y, h: x })), cand: null };
    if (from === 'room') { this.work.items = this.work.items.filter(x => x.uid !== h.uid && x.on !== h.uid); this.house.rebuildHome(); }
    this.sel = null; this.sellAsk = null; this.render();
    uk.sfx('pop', { vol: 0.6 }); uk.buzz(10);
  }
  heldAt(wx, wy, sx, sy) {
    const H = this.held; if (!H) return;
    const v = this.house.v;
    if (sy != null && sy > v.H - 2) { H.cand = null; H.over = 'tray'; this.strip(H.from === 'room' ? 'Let go to put it in your box' : 'Drag it up into the room', ''); return; }
    H.over = 'room';
    const lift = 18 / v.z + 4;
    const c = this.snapAt(H.h, wx, wy - lift + sizeOf(H.h)[1] / 2);
    const moved = !H.cand || H.cand.x !== c.x || H.cand.y !== c.y || H.cand.ok !== c.ok;
    H.cand = c;
    if (moved && c.ok) uk.sfx('tick', { vol: 0.25 });
    if (!c.ok) this.strip(c.why, 'bad');
    else {
      const items = this.work.items.concat([Object.assign({}, H.h, { x: c.x - this.OX, y: c.y - this.OY })]), now = comfort(this.work.items).max, then = comfort(items).max;
      this.strip([c.hint, then !== now ? `Max energy ${now} → ${then}` : ''].filter(Boolean).join('  ·  ') || 'Fits here', then > now ? 'good' : '');
    }
  }
  dropHeld() {
    const H = this.held; if (!H) return;
    this.held = null;
    if (H.over === 'tray' || !H.cand) {
      if (H.from === 'room') { this.undo.push(this.snapOf(H)); this.toBox(H.h, H.riders.map(r => r.h)); this.house.rebuildHome(); this.render(); this.say('Put in your box.'); uk.sfx('flip', { vol: 0.6 }); return; }
      this.house.rebuildHome(); this.render(); return;
    }
    const c = H.cand;
    if (!c.ok) {
      uk.sfx('nope'); uk.buzz([10, 40, 10]);
      if (H.from === 'room') { this.work.items.push(H.orig); for (const r of H.riders) this.work.items.push(r.h); }
      this.house.rebuildHome(); this.render(); this.say(c.why, 'bad'); return;
    }
    this.undo.push(this.snapOf(H));
    const h = H.h; h.x = Math.round(c.x - this.OX); h.y = Math.round(c.y - this.OY);
    if (c.on) h.on = c.on; else delete h.on;
    if (c.door != null) h.door = c.door; else delete h.door;
    if (H.from === 'box') this.work.box = this.work.box.filter(b => b.uid !== h.uid);
    this.work.items.push(h);
    for (const r of H.riders) { r.h.x = h.x + r.dx; r.h.y = h.y + r.dy; this.work.items.push(r.h); }
    if (!this.placed.includes(h.uid)) this.placed.push(h.uid);
    this.house.rebuildHome();
    this.sel = h.uid; this.bounce = { uid: h.uid, t: 0 };
    uk.sfx('thwack', { vol: 0.55, rate: 0.9 + Math.random() * 0.2 }); uk.buzz(14);
    if (gainOf(h, this.work.items) > 0 && this.house.me) this.house.say(this.house.me, /^(couch|fancy_couch)$/.test(h.k) && Math.random() < 0.5 ? PLACED_COUCH : pick(homeId() === 'basement' ? PLACED : PLACED.slice(0, -1)));
    this.render();
  }
  // the state from before the piece was picked up
  snapOf(H) {
    const items = this.work.items.slice(); if (H.from === 'room') { items.push(H.orig); for (const r of H.riders) items.push(r.h); }
    return JSON.stringify({ items, box: this.work.box, rooms: this.work.rooms });
  }
  cancelHeld() {
    const H = this.held; if (!H) return; this.held = null;
    if (H.from === 'room') { this.work.items.push(H.orig); for (const r of H.riders) this.work.items.push(r.h); }
    if (this.ghost) this.ghost.style.display = 'none';
    this.house.rebuildHome();
  }
  toBox(h, riders = []) {
    const strip = x => boxed(x);
    this.work.items = this.work.items.filter(x => x.uid !== h.uid && !riders.some(r => r.uid === x.uid));
    this.work.box.push(strip(h)); for (const r of riders) this.work.box.push(strip(r));
    if (this.sel === h.uid) this.sel = null;
  }
  // house view input while decorating
  lift(uid, x, y) { const h = this.work.items.find(q => q.uid === uid); if (!h) return; this.startHeld(h, 'room'); this.heldAt(x, y); }
  drag(x, y) { if (!this.held) return; const [sx, sy] = this.house.v.ws(x, y); this.heldAt(x, y, sx, sy); }
  drop(uid, x, y) { if (!this.held) return; const [sx, sy] = this.house.v.ws(x, y); this.heldAt(x, y, sx, sy); this.dropHeld(); }
  tap(x, y) {
    if (this.held) return;
    const uid = this.liftable(x, y);
    this.sellAsk = null; this.colorOpen = false;
    if (uid && uid !== this.sel) { this.sel = uid; this.mode = 'box'; this.bounce = { uid, t: 0 }; uk.sfx('tap', { vol: 0.5 }); }
    else this.sel = null;
    this.render();
  }

  // a piece from the box straight onto a wall (Fern): the first bare spot at eye height, the big room first; then it's yours to drag
  hang(k) {
    if (!this.on || this.held) return; this.mode = 'box'; this.tab = 'Wall';
    const up = this.work.items.find(x => x.k === k); let b = this.work.box.find(x => x.k === k); if (!up && !b && (b = S.home.box.find(x => x.k === k))) { b = clone(b); this.work.box.push(b); this.work.nextId = Math.max(this.work.nextId || 0, S.home.nextId); }   // (Decorate was open already)
    if (up) { this.sel = up.uid; this.render(); return; } if (!b) return;
    const [w, hh] = sizeOf(b), P = this.house.plan.items; let best = null;
    for (const r of this.house.rooms.filter(q => q.face)) for (const y of [1, 3, 5, 8]) for (let x = r.x + 4 + w / 2; x < r.x + r.w - w / 2 - 2; x += 4) {
      const c = this.snapAt(b, x, r.y + y + hh); if (!c.ok || c.room !== r) continue;
      let n = (r.id === (homeDef().living || 'main') ? 0 : 60) + Math.abs(x - r.x - r.w / 2) + y;   // how much of it a fridge or the stairs would hide counts the most
      for (const i of P) if (i.layer !== 'floor') { const a = Math.min(i.x + i.w, c.x + w) - Math.max(i.x, c.x), z = Math.min(i.y + i.h, c.y + hh) - Math.max(i.y, c.y); if (a > 0 && z > 0) n += a * z * (i.layer === 'wall' ? 50 : 8); }
      if (n < 330 && (!best || n < best.n)) best = { n, c };
    }
    if (!best) { this.render(); this.say(W.pageNoWall, 'bad'); return; }
    this.held = { h: clone(b), from: 'box', orig: clone(b), riders: [], cand: best.c, over: 'room' }; this.dropHeld();
  }

  // ---------------------------------------------------------- the selected piece
  selItem() { return this.sel && this.work.items.find(h => h.uid === this.sel); }
  // put a piece back down where it is now, with a change (turn / model swap); undo-able, or a nope with the reason
  replaceAt(old, n) {
    const r = this.rectOf(old), bx = r.x + r.w / 2, by = r.y + r.h;
    const riders = this.work.items.filter(x => x.on === old.uid);
    this.held = { h: n, from: 'room', orig: clone(old), riders: riders.map(x => ({ uid: x.uid, dx: x.x - old.x, dy: x.y - old.y, h: x })), cand: null };
    this.work.items = this.work.items.filter(x => x.uid !== old.uid && x.on !== old.uid); this.house.rebuildHome();
    const c = this.snapAt(n, bx, by);
    if (!c.ok) { this.cancelHeld(); return c.why; }
    this.held.cand = c; this.held.over = 'room'; this.dropHeld(); return null;
  }
  turn() {
    const h = this.selItem(); if (!h) return;
    const ts = turnsOf(h); if (ts.length < 2) return;
    let why = null;
    for (let i = 1; i < ts.length; i++) {
      const n = Object.assign(clone(h), { turn: ts[(ts.indexOf(h.turn || 'front') + i) % ts.length] });
      why = this.replaceAt(h, n); if (!why) { uk.sfx('flip', { vol: 0.5 }); return; }
    }
    uk.sfx('nope'); this.render(); this.say(why || 'No room to turn it here', 'bad');
  }
  flip() { const h = this.selItem(); if (!h) return; this.snap(); h.flip = !h.flip; this.bounce = { uid: h.uid, t: 0 }; uk.sfx('flip', { vol: 0.5 }); this.house.rebuildHome(); this.render(); }
  recolor(c, part) {
    const h = this.selItem(); if (!h) return;
    this.snap();
    if (part != null) { const p = String(h.c || defaultColor(h.k)).split('|'); p[part] = c; h.c = p.join('|'); } else h.c = c;
    this.bounce = { uid: h.uid, t: 0 }; uk.sfx('plink', { vol: 0.5 }); this.house.rebuildHome(); this.render();
  }
  store() { const h = this.selItem(); if (!h) return; this.snap(); this.toBox(h, this.work.items.filter(x => x.on === h.uid)); this.house.rebuildHome(); uk.sfx('flip', { vol: 0.6 }); this.render(); this.say('Put in your box.'); }
  swapModel() {
    const h = this.selItem(); if (!h) return;
    const alt = this.work.box.find(b => b.k === h.k && b.m !== h.m && (!b.due || b.due <= S.day)); if (!alt) return;
    const n = Object.assign(clone(alt), { turn: turnsOf(alt).includes(h.turn) ? h.turn : 'front', flip: h.flip });
    const why = this.replaceAt(h, n);
    if (why) { uk.sfx('nope'); this.render(); this.say(why, 'bad'); return; }
    // the old one goes in the box, the new one leaves it (one undo step: the one dropHeld pushed)
    this.work.box = this.work.box.filter(b => b.uid !== alt.uid);
    this.work.box.push(boxed(h));
    this.render();
  }
  sell(uid) {
    const h = this.work.items.find(x => x.uid === uid) || this.work.box.find(x => x.uid === uid); if (!h) return;
    const m = modelOf(h), price = h.came ? 0 : Math.round((m.price || 0) * (HD().sellBack || 0.4));
    if (defOf(h.k).page) { uk.sfx('nope'); return; }
    if (m.keep) { uk.sfx('nope'); this.say("That one isn't for sale. It was a gift.", 'bad'); return; }
    if (m.gran || !price) { uk.sfx('nope'); this.say(m.gran ? 'Grandma would know.' : "Lolly won't give you anything for that.", 'bad'); return; }
    if (this.sellAsk !== uid) { this.sellAsk = uid; this.render(); this.say(`Tap again to sell it to Lolly for ${money(price)}`, ''); return; }
    this.sellAsk = null;
    const gone = uid;
    const drop = o => { o.items = o.items.filter(x => x.uid !== gone); o.box = o.box.filter(x => x.uid !== gone); for (const x of o.items) if (x.on === gone) delete x.on; };
    // its on-top things go in the box
    const riders = this.work.items.filter(x => x.on === uid); if (riders.length) this.toBox({ uid: '-' }, riders);
    drop(this.work); drop(S.home); this.patchUndo(drop);
    G.addCash(price); G.save();
    if (this.sel === uid) this.sel = null;
    this.house.rebuildHome(); uk.sfx('coin'); uk.buzz(12); this.render(); this.say(`Sold to Lolly for ${money(price)}`, 'good');
  }

  // ---------------------------------------------------------- buying
  owns(k, m) { const H = this.work || S.home; return H.items.concat(H.box).filter(x => x.k === k && x.m === m).length; }
  buy(k, m, c) {
    const d = defOf(k), md = isBuild(k) ? { price: d.price, shop: d.shop } : d.models[m];
    const shop = md.shop, free = shop === 'grandma';
    if (free && this.owns(k, m)) { uk.sfx('nope'); this.say('Grandma: "I only have the one, sweetie."', 'bad'); return false; }
    const cost = G.OWNSHOP.price(md);      // (a little less at Lolly's when you own her building)
    if (S.cash < cost) { uk.sfx('nope'); uk.shake($('chipCash')); this.say(`Not enough cash (${money(cost)})`, 'bad'); return false; }
    const home = ensureHome();
    const n = Math.max(home.nextId, this.work ? this.work.nextId || 0 : 0);
    home.nextId = n + 1; if (this.work) this.work.nextId = n + 1;
    const b = { uid: 'h' + n, k, m, c: c || defaultColor(k, m) };
    if (shop === 'flatpak') b.due = S.day + 1;
    if (cost) G.addCash(-cost);
    if (free && home.past) for (const p of Object.values(home.past)) for (const L of [p.items, p.box]) { const i = L ? L.findIndex(x => x.k === k && x.m === m) : -1; if (i >= 0) L.splice(i, 1); }      // (the one she had at her place)
    home.box.push(b); home.got[k + ':' + m] = (home.got[k + ':' + m] || 0) + 1;
    if (this.work) { this.work.box.push(clone(b)); this.patchUndo(o => o.box.push(clone(b))); }
    G.save();
    uk.sfx(md.price ? 'coin' : 'pop'); uk.buzz(12);
    if (free) this.house.holler(pick(['Take it, take it. Bring it back clean.', 'That was your grandfather\'s favorite!', 'Use a coaster!']));
    return b;
  }
  buyLine(b) {
    const md = modelOf(b);
    if (b.due) return [`${nameOf(b)} ordered. It arrives tomorrow morning.`, 'good'];
    if (vetoOf(md)) return ["It's in your box. Grandma won't let you set it up down here.", ''];
    return [`${nameOf(b)} is in your box. Drag it into the room.`, 'good'];
  }

  // ---------------------------------------------------------- walls and floors (preview before paying)
  lookChoices(roomId) {
    const H = HD();
    const floors = H.floors.filter(f => homeHas(f.frame)).map(f => ({ kind: 'floor', key: f.frame, name: f.name, price: f.price, lock: (f.notIn || {})[roomId] }));
    const walls = H.walls.map(w => {
      const key = w.colors ? `wall_${w.id}_${slug(w.colors[0])}` : `wall_${w.id}`;
      return { kind: 'wall', key, id: w.id, name: w.name, price: w.price, colors: w.colors, lock: (w.notIn || {})[roomId] };
    }).filter(w => homeHas(w.key));
    return { floors, walls };
  }
  tryLook(roomId, kind, key, price, lock) {
    if (lock) { uk.sfx('nope'); this.say(lock, 'bad'); return; }
    if (this.preview) this.unpreview();
    const room = this.work.rooms[roomId]; if (room[kind] === key) { this.render(); return; }
    if (room.owned.includes(key)) { this.snap(); room[kind] = key; uk.sfx('plink', { vol: 0.6 }); this.house.rebuildHome(); this.render(); return; }
    this.preview = { roomId, kind, key, price, prev: room[kind] };
    room[kind] = key; this.house.rebuildHome(); uk.sfx('tap', { vol: 0.5 }); this.render();
  }
  unpreview() { const p = this.preview; if (!p) return; this.work.rooms[p.roomId][p.kind] = p.prev; this.preview = null; this.house.rebuildHome(); }
  buyLook() {
    const p = this.preview; if (!p) return;
    if (S.cash < p.price) { uk.sfx('nope'); uk.shake($('chipCash')); this.say(`Not enough cash (${money(p.price)})`, 'bad'); return; }
    const room = this.work.rooms[p.roomId], key = p.key;
    room[p.kind] = p.prev; this.snap(); room[p.kind] = key; this.preview = null;
    room.owned.push(key);
    const saved = S.home.rooms[p.roomId]; if (!saved.owned.includes(key)) saved.owned.push(key);
    this.patchUndo(o => { const r = o.rooms[p.roomId]; if (r && !r.owned.includes(key)) r.owned.push(key); });
    if (p.price) G.addCash(-p.price); G.save();
    uk.sfx('coin'); uk.buzz(12); this.render(); this.say(p.kind === 'wall' ? 'Done. Smells like fresh paint.' : 'Done. Mind the glue.', 'good');
  }

  // ---------------------------------------------------------- drawing on the house canvas
  update(dt) { this.t += dt; if (this.bounce) { this.bounce.t += dt; if (this.bounce.t > 0.4) this.bounce = null; } }
  // squash-and-settle of a piece that was just put down (none under reduce motion)
  bounceOf(uid) {
    if (!this.bounce || this.bounce.uid !== uid || uk.still()) return 0;
    const t = this.bounce.t / 0.4; return Math.sin(t * Math.PI) * (1 - t) * 2.5;
  }
  drawOver(ctx, R) {
    if (!this.on) return;
    const house = this.house, z = house.v.z;
    const sel = this.sel && house.plan.items.find(i => i.uid === this.sel);
    if (sel && !this.held) {
      ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 / z; ctx.setLineDash([3 / z * 2, 2 / z * 2]); ctx.lineDashOffset = uk.still() ? 0 : -this.t * 8;
      ctx.strokeRect(sel.x - 1.5, sel.y - 1.5, sel.w + 3, sel.h + 3); ctx.restore();
    }
    const H = this.held;
    if (!H || !H.cand || H.over !== 'room') return;
    const c = H.cand, ok = c.ok;
    const fp = c.fp || [c.x, c.y, c.x + c.w, c.y + c.h];
    // the piece itself, lifted a little with a shadow under it
    const lift = uk.still() ? 1 : 2 + Math.sin(this.t * 7) * 0.6;
    ctx.fillStyle = 'rgba(43,35,64,0.25)'; ctx.fillRect(c.x + 1, c.y + c.h - 2, c.w - 2, 3);
    ctx.globalAlpha = ok ? 0.9 : 0.75;
    house.drawHeldPiece(ctx, H.h, c.x, c.y - lift, R);
    for (const r of H.riders) house.drawHeldPiece(ctx, r.h, c.x + r.dx, c.y + r.dy - lift, R);
    ctx.globalAlpha = 1;
    if (!ok) { ctx.fillStyle = 'rgba(224,69,63,0.28)'; ctx.fillRect(c.x, c.y - lift, c.w, c.h); }
    // the footprint on top: green = fine, red = can't go here
    ctx.fillStyle = ok ? 'rgba(79,179,90,0.45)' : 'rgba(224,69,63,0.55)';
    ctx.fillRect(fp[0], fp[1], fp[2] - fp[0], fp[3] - fp[1]);
    ctx.strokeStyle = ok ? '#2f7f3a' : '#9c2a26'; ctx.lineWidth = Math.max(1, 3 / z);
    ctx.strokeRect(fp[0] + 0.5, fp[1] + 0.5, fp[2] - fp[0] - 1, fp[3] - fp[1] - 1);
    ctx.globalAlpha = 1;
  }
  // where each room's star row is on screen (canvas pixels), so speech bubbles can keep clear of them
  starRects() {
    if (!this.on || !this.house.plan) return [];
    const v = this.house.v, k = v.dpr, st = this.stats || (this.stats = stars(this.house, this.work)), out = [];
    for (const r of this.house.rooms) {
      if (!st.rooms[r.id]) continue;
      const [sx, sy] = v.ws(r.x + r.w / 2, r.y + 2), W = 58;
      out.push([(sx - W / 2 - 3) * k, (sy - 2) * k, (sx + W / 2 + 3) * k, (sy + 12) * k]);
    }
    return out;
  }
  // room stars, in screen space over each room's back wall
  drawScreen(ctx) {
    if (!this.on || !this.house.plan) return;
    const v = this.house.v, k = v.dpr, st = this.stats || (this.stats = stars(this.house, this.work));
    for (const r of this.house.rooms) {
      const s = st.rooms[r.id]; if (!s) continue;
      const [sx, sy] = v.ws(r.x + r.w / 2, r.y + 2);
      const n = 5, size = 10, gap = 2, W = n * size + (n - 1) * gap;
      const x0 = Math.round((sx - W / 2) * k), y0 = Math.round(sy * k);
      ctx.fillStyle = 'rgba(43,35,64,0.6)'; roundRect(ctx, x0 - 3 * k, y0 - 2 * k, (W + 6) * k, (size + 4) * k, 4 * k); ctx.fill();
      for (let i = 0; i < n; i++) drawStar(ctx, x0 + i * (size + gap) * k, y0, size * k, i < s.n);
    }
  }

  // ---------------------------------------------------------- the DOM: a bar over the room, and the panel below it
  build() {
    const top = $('houseTop'), wrap = $('housewrap');
    this.hud = document.createElement('div'); this.hud.id = 'decoHud'; this.hud.className = 'deco-hud';
    this.hud.innerHTML = `<button class="deco-pill" id="dcPill" data-press></button><div class="deco-hbtns"><button class="btn small navy" id="dcUndo">Undo</button><button class="btn small green" id="dcDone">Done</button></div>`;
    top.appendChild(this.hud);
    this.root = document.createElement('div'); this.root.id = 'deco'; this.root.className = 'deco' + (uk.still() ? ' still' : '');
    wrap.appendChild(this.root);
    $('dcUndo').onclick = () => this.doUndo();
    $('dcDone').onclick = () => this.done();
    $('dcPill').onclick = () => this.showInfo();
    this.ghost = document.createElement('div'); this.ghost.className = 'deco-ghost'; this.ghost.style.display = 'none'; document.body.appendChild(this.ghost);
    this.render();
    if (!uk.still()) { uk.bump(this.root, 'in'); uk.bump(this.hud, 'in'); }
  }
  strip(text, kind) { const s = $('dcStrip'); if (!s) return; s.textContent = text || ''; s.className = 'deco-strip ' + (kind || ''); s.style.fontSize = ''; if (s.scrollWidth > s.clientWidth) s.style.fontSize = Math.max(14, Math.floor(19 * s.clientWidth / s.scrollWidth)) + 'px'; }      // (a long line gets smaller before it gets cut off)
  say(text, kind) { this.strip(text, kind); if (kind === 'bad') uk.shake($('dcStrip'), 3, 260); else uk.bump($('dcStrip'), 'bump'); }
  render() {
    if (!this.on || !this.root) return;
    this.stats = stars(this.house, this.work);
    const c = comfort(this.work.items), was = S.home.applied ?? HD().base, bad = this.pathProblem();
    $('dcPill').innerHTML = `<span class="dp-e">${uk.icon('sun', 1)}${was}${c.max !== was ? `<b class="${c.max > was ? 'up' : 'down'}">&#8594;${c.max}</b>` : ''}<i>/${c.ceiling}</i></span><span class="dp-s">${starHtml(Math.round(this.stats.rating))}${this.stats.rating.toFixed(1)}</span>`;
    $('dcUndo').disabled = !this.undo.length && !this.preview;
    const dn = $('dcDone'); dn.disabled = !!bad;
    const h = this.selItem();
    const avail = this.work.box.length;
    const tabs = `<div class="deco-modes"><button data-mode="box" class="${this.mode === 'box' ? 'on' : ''}">Your box${avail ? `<span class="n">${avail}</span>` : '<span class="n"></span>'}</button><button data-mode="shop" class="${this.mode === 'shop' ? 'on' : ''}">Shops</button><button data-mode="look" class="${this.mode === 'look' ? 'on' : ''}">Walls &amp; floors</button></div>`;
    let body = '';
    if (h) body = this.cardHtml(h);
    else if (this.mode === 'box') body = this.boxHtml();
    else if (this.mode === 'shop') body = this.shopHtml();
    else body = this.lookHtml();
    const keep = $('dcBody'), scroll = keep && keep.dataset.m === this.mode + (h ? 'c' : '') ? [keep.scrollTop, (keep.querySelector('.deco-tray') || {}).scrollLeft || 0] : null;
    this.root.innerHTML = `<div class="deco-strip" id="dcStrip"></div>${tabs}<div class="deco-body ${h ? 'card' : this.mode}" id="dcBody" data-m="${this.mode + (h ? 'c' : '')}">${body}</div>`;
    if (scroll) { const b = $('dcBody'); b.scrollTop = scroll[0]; const t = b.querySelector('.deco-tray'); if (t) t.scrollLeft = scroll[1]; }
    this.strip(bad ? bad : h ? `${nameOf(h)}: hold it to move it` : this.mode === 'box' ? (avail ? 'Drag a piece up into the room' : 'Your box is empty. Try the shops!') : this.mode === 'shop' ? `Cash: ${money(S.cash)}` : 'Tap a look to try it. You only pay if you keep it.', bad ? 'bad' : '');
    this.bind();
    this.fillThumbs();
  }
  bind() {
    const R = this.root;
    R.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { if (this.preview) this.unpreview(); this.mode = b.dataset.mode; this.sel = null; uk.sfx('tap', { vol: 0.5 }); this.render(); });
    R.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; uk.sfx('tick', { vol: 0.4 }); this.render(); });
    R.querySelectorAll('[data-shop]').forEach(b => b.onclick = () => { this.shopTab = b.dataset.shop; uk.sfx('flip', { vol: 0.4 }); this.render(); const l = $('dcBody'); if (l) l.scrollTop = 0; });
    R.querySelectorAll('[data-card]').forEach(el => this.bindCard(el));
    R.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'turn') this.turn(); else if (a === 'flip') this.flip(); else if (a === 'store') this.store(); else if (a === 'swap') this.swapModel();
      else if (a === 'sell') this.sell(this.sel); else if (a === 'close') { this.sel = null; this.colorOpen = false; this.render(); }
      else if (a === 'color') { this.colorOpen = !this.colorOpen; this.render(); }
    });
    R.querySelectorAll('[data-col]').forEach(b => b.onclick = () => this.recolor(b.dataset.col, b.dataset.part != null ? +b.dataset.part : null));
    R.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const [k, m] = b.dataset.buy.split(':'), key = k + ':' + m;
      const got = this.buy(k, m, this.shopPick[key]); if (!got) return;
      const line = this.buyLine(got); this.render(); this.say(line[0], line[1]);
      const row = this.root.querySelector(`[data-buy="${key}"]`); uk.bump(row && row.closest('.shop-row'), 'bump');
      uk.bump(this.root.querySelector('[data-mode="box"] .n'), 'bump');
    });
    R.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { const [key, c, part] = b.dataset.pick.split('~'); if (part != null) { const p = String(this.shopPick[key] || defaultColor(...key.split(':'))).split('|'); p[+part] = c; this.shopPick[key] = p.join('|'); } else this.shopPick[key] = c; uk.sfx('tick', { vol: 0.4 }); this.render(); });
    R.querySelectorAll('[data-room]').forEach(b => b.onclick = () => { if (this.preview) this.unpreview(); this.lookRoom = b.dataset.room; this.render(); });
    R.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { const [kind, key, price] = b.dataset.look.split('~'); this.tryLook(this.lookRoom, kind, key, +price, b.dataset.lock || ''); });
    R.querySelectorAll('[data-lk]').forEach(b => b.onclick = () => { if (b.dataset.lk === 'buy') this.buyLook(); else { this.unpreview(); this.render(); } });
  }
  // storage box cards: drag up into the room
  bindCard(el) {
    const uid = el.dataset.card;
    el.addEventListener('pointerdown', e => {
      const entry = this.work.box.find(b => b.uid === uid); if (!entry || this.held) return;
      const st = { x: e.clientX, y: e.clientY, id: e.pointerId, go: false };
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      const off = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel); };
      const move = ev => {
        if (ev.pointerId !== st.id) return;
        const dx = ev.clientX - st.x, dy = ev.clientY - st.y;
        if (!st.go) {
          if (Math.hypot(dx, dy) < 8 || Math.abs(dx) > Math.abs(dy) * 1.3) return;
          const why = this.cantUse(entry); if (why) { off(); uk.sfx('nope'); this.say(why, 'bad'); return; }
          st.go = true; this.startHeld(Object.assign(clone(entry), { turn: 'front' }), 'box'); this.showGhost(entry);
        }
        this.trayMove(ev.clientX, ev.clientY);
      };
      const up = ev => {
        if (ev.pointerId !== st.id) return; off();
        if (st.go) { this.trayMove(ev.clientX, ev.clientY); if (this.ghost) this.ghost.style.display = 'none'; this.dropHeld(); }
        else { const why = this.cantUse(entry); this.say(why || 'Drag it up into the room', why ? 'bad' : ''); uk.bump(el, 'bump'); }
      };
      const cancel = ev => { if (ev.pointerId !== st.id) return; off(); if (st.go) { if (this.ghost) this.ghost.style.display = 'none'; this.cancelHeld(); this.render(); } };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel);
    });
  }
  cantUse(b) {
    const m = modelOf(b), d = defOf(b.k);
    if (b.due && b.due > S.day) return 'FlatPak delivers it tomorrow morning';
    if (vetoOf(m)) return `Grandma says no. "${m.veto}"`;
    return needsWhy(b);
  }
  trayMove(cx, cy) {
    const v = this.house.v, r = v.c.getBoundingClientRect();
    const inside = cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom - 4;
    if (this.ghost) { this.ghost.style.display = inside ? 'none' : 'block'; this.ghost.style.transform = `translate(${Math.round(cx - 24)}px, ${Math.round(cy - 60)}px)`; }
    const sx = cx - r.left, sy = cy - r.top, [wx, wy] = v.sw(sx, Math.min(sy, v.H - 1));
    this.heldAt(wx, wy, sx, inside ? sy : v.H + 10);
  }
  showGhost(b) { if (!this.ghost) return; this.ghost.innerHTML = ''; const cv = thumbOf(b, 3); if (cv) this.ghost.appendChild(cv); }
  cardHtml(h) {
    const m = modelOf(h), d = defOf(h.k), g = gainOf(h, this.work.items), set = setOf(h), ts = turnsOf(h);
    const sp = set && setProgress(this.work).find(s => s.id === set.id);
    const price = h.came ? 0 : Math.round((m.price || 0) * (HD().sellBack || 0.4));
    const alt = this.work.box.find(b => b.k === h.k && b.m !== h.m && (!b.due || b.due <= S.day));
    let cols = '';
    if (this.colorOpen) {
      if (isBuild(h.k) && d.tops) {
        const p = String(h.c || defaultColor(h.k)).split('|');
        cols = `<div class="sw-row"><span>Top</span>${d.tops.map(c => swBtn(c, p[0] === c, `data-col="${esc(c)}" data-part="0"`)).join('')}</div><div class="sw-row"><span>Front</span>${d.fronts.map(c => swBtn(c, p[1] === c, `data-col="${esc(c)}" data-part="1"`)).join('')}</div>` + (d.faucets ? `<div class="sw-row"><span>Tap</span>${d.faucets.map(c => swBtn(c, (p[2] || 'chrome') === c, `data-col="${esc(c)}" data-part="2"`)).join('')}</div>` : '');
      } else if ((m.colors || []).length > 1) cols = `<div class="sw-row"><span>Free</span>${m.colors.map(c => swBtn(c, h.c === c, `data-col="${esc(c)}"`)).join('')}</div>`;
      else cols = `<div class="sw-row"><span>${m.gran ? "It's Grandma's. She likes it like that." : 'It only comes like this.'}</span></div>`;
    }
    const gainTxt = d.say || h.came ? d.say || W.cameWith : d.page ? PAGE.head(h.k) : m.keep ? `Keepsake. A gift${h.line ? ': ' + h.line : ''}` : m.gran ? "Grandma's. Counts for nothing." : d.kind ? `${kindLabel(h)} ${g > 0 ? '+' + g : '+0'}${g > 0 ? '' : ', you have one as good'}` : 'Decor: helps the room stars';
    return `<div class="deco-card ${this.bounce && !uk.still() ? 'pop' : ''}">
      <div class="dc-top"><span class="dc-art" data-thumb="${h.uid}"></span><div class="grow"><div class="dc-name">${esc(nameOf(h))}</div><div class="dc-sub">${esc(gainTxt)}${sp ? ` · ${esc(sp.name)} ${sp.have}/${sp.need}` : ''}</div></div><button class="dc-x" data-act="close" aria-label="Close">&#10005;</button></div>
      <div class="dc-btns">
        <button class="btn small teal" data-act="turn" ${ts.length < 2 ? 'disabled' : ''}>Turn</button>
        <button class="btn small teal" data-act="flip" ${(h.turn || 'front') !== 'front' || placeOf(h) === 'doorway' || d.page ? 'disabled' : ''}>Flip</button>
        <button class="btn small purple" data-act="color">Color</button>
        ${alt ? `<button class="btn small purple" data-act="swap">Swap</button>` : ''}
        <button class="btn small navy" data-act="store">Store</button>
        ${m.keep ? '<button class="btn small gray" disabled>Keep</button>' : `<button class="btn small ${this.sellAsk === h.uid ? 'red' : 'gray'}" data-act="sell" ${m.gran || !price ? 'disabled' : ''}>${this.sellAsk === h.uid ? 'Sure? ' : 'Sell '}${price ? money(price) : ''}</button>`}
      </div>${cols}</div>`;
  }
  boxHtml() {
    const items = this.work.box.filter(b => this.tab === 'All' || (isBuild(b.k) ? 'Build' : defOf(b.k).tab) === this.tab);
    const tabs = `<div class="deco-tabs">${TABS.map(t => `<button data-tab="${t}" class="${t === this.tab ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    if (!items.length) return tabs + `<div class="deco-empty">${this.work.box.length ? 'Nothing in ' + this.tab + '.' : 'Nothing in your box. Buy something in the shops, or hold a piece in the room and drag it down here to put it away.'}</div>`;
    return tabs + `<div class="deco-tray">${items.map(b => this.boxCard(b)).join('')}</div>`;
  }
  boxCard(b) {
    const m = modelOf(b), d = defOf(b.k), why = this.cantUse(b), g = d.kind && !m.gran && !b.came ? gainOf(b, this.work.items) : null, set = setOf(b);
    let tag = '';
    if (b.due && b.due > S.day) tag = '<span class="dtag wait">Tomorrow</span>';
    else if (vetoOf(m)) tag = '<span class="dtag no">NO</span>';
    else if (d.place === 'wall' || d.place === 'doorway') tag = '<span class="dtag wall">WALL</span>';
    else if (g != null) tag = `<span class="dtag ${g > 0 ? 'up' : ''}">+${g}</span>`;
    if (set && !tag) tag = '<span class="dtag set">SET</span>';
    if (m.keep && !d.page) tag = '<span class="dtag keep">GIFT</span>';
    return `<div class="box-card ${why ? 'dim' : ''}" data-card="${b.uid}"><span class="dc-art" data-thumb="${b.uid}"></span><span class="bc-name">${esc(nameOf(b))}</span>${tag}</div>`;
  }
  shopHtml() {
    const H = HD(), tabs = `<div class="deco-tabs shops">${SHOPS.map(s => `<button data-shop="${s}" class="${s === this.shopTab ? 'on' : ''}">${SHOP_SHORT[s]}</button>`).join('')}</div>`;
    const sh = H.shops[this.shopTab] || {};
    const rows = [];
    for (const [k, d] of Object.entries(H.items)) for (const [mid, m] of Object.entries(d.models)) if (m.shop === this.shopTab && !(m.away && (homeId() === 'basement' || needsWhy({ k, m: mid })))) rows.push({ k, m: mid, d, md: m });      // (away: a shop has it once you've got a place of your own it can go in)
    if (this.shopTab === 'okoro') for (const [k, d] of Object.entries(H.building)) rows.push({ k, m: 'std', d, md: { name: d.name, price: d.price, note: d.desc, colors: null }, build: true });
    const intro = `<div class="shop-intro"><b>${esc(sh.name || '')}</b>${sh.who ? ' · ' + esc(sh.who) : ''}<br><span>${esc((G.OWNSHOP.line && G.OWNSHOP.line(this.shopTab)) || SHOP_LINE[this.shopTab] || '')}</span></div>`;
    return tabs + `<div class="shop-list">${intro}${rows.map(r => this.shopRow(r)).join('')}</div>`;
  }
  shopRow(r) {
    const key = r.k + ':' + r.m, c = this.shopPick[key] || defaultColor(r.k, r.m), h = { uid: 'x', k: r.k, m: r.m, c, turn: 'front' };
    const d = r.d, md = r.md, g = d.kind ? gainOf(h, this.work.items) : null, set = setOf(h), got = this.owns(r.k, r.m);
    let sw = '';
    if (r.build && d.tops) { const p = c.split('|'); sw = `<div class="sw-row small"><span>Top</span>${d.tops.map(t => swBtn(t, p[0] === t, `data-pick="${key}~${esc(t)}~0"`)).join('')}</div><div class="sw-row small"><span>Front</span>${d.fronts.map(t => swBtn(t, p[1] === t, `data-pick="${key}~${esc(t)}~1"`)).join('')}</div>`; }
    else if (r.build && d.colors) sw = `<div class="sw-row small">${d.colors.map(t => swBtn(t, c === t, `data-pick="${key}~${esc(t)}"`)).join('')}</div>`;
    else if ((md.colors || []).length > 1) sw = `<div class="sw-row small">${md.colors.map(t => swBtn(t, c === t, `data-pick="${key}~${esc(t)}"`)).join('')}</div>`;
    const what = vetoOf(md) ? `<span class="no">Grandma: "${esc(md.veto)}"</span>` : d.kind ? `${esc(HD().kinds[d.kind] ? HD().kinds[d.kind].name : '')} <b class="${g > 0 ? 'up' : ''}">${g > 0 ? '+' + g : '+0'}</b>` : r.build ? 'Building piece' : 'Decor: room stars';
    const free = this.shopTab === 'grandma';
    return `<div class="shop-row"><span class="dc-art" data-thumb="shop:${esc(key)}" data-tc="${esc(c)}"></span><div class="grow"><div class="sr-top"><span class="sr-name">${esc(md.name)}</span><span class="sr-price">${free ? 'Free' : money(G.OWNSHOP.price(md))}</span></div>
      <div class="sr-note">${esc(md.note || d.desc || '')}</div><div class="sr-what">${what}${set ? ` · ${esc(set.name)}` : ''}${got ? ` · you have ${got}` : ''}${this.shopTab === 'flatpak' ? ' · arrives tomorrow' : ''}</div>${md.away && goesIn(h) ? `<div class="sr-what">Goes ${/^the (pool )?(terrace|deck|balcony|fire escape)/.test(goesIn(h)) ? 'on' : 'in'} ${esc(goesIn(h))}</div>` : ''}${sw}</div>
      <button class="btn small ${free ? 'purple' : 'green'}" data-buy="${key}" ${free && got ? 'disabled' : ''}>${free ? (got ? 'Got it' : 'Ask') : 'Buy'}</button></div>`;
  }
  lookHtml() {
    const H = HD(), B = homeDef(), RL = Object.entries(B.rooms).filter(([, r]) => !r.out); if (!RL.some(([id]) => id === this.lookRoom)) this.lookRoom = RL[0][0]; const room = this.work.rooms[this.lookRoom], ch = this.lookChoices(this.lookRoom);
    const rooms = `<div class="deco-tabs">${RL.map(([id, r]) => `<button data-room="${id}" class="${id === this.lookRoom ? 'on' : ''}">${esc(r.name)}</button>`).join('')}</div>`;
    const tile = (o, cur) => { const own = room.owned.includes(o.key); return `<button class="look-tile ${cur ? 'on' : ''} ${o.lock ? 'dim' : ''}" data-look="${o.kind}~${o.key}~${own ? 0 : o.price}" ${o.lock ? `data-lock="${esc(o.lock)}"` : ''}><span class="lt-art" data-tile="${o.key}"></span><span class="lt-name">${esc(o.name)}</span><span class="lt-price">${own ? 'Yours' : money(o.price)}</span></button>`; };
    const st = B.starter.rooms[this.lookRoom];
    const starterF = { kind: 'floor', key: st.floor, name: 'The old floor', price: 0 }, starterW = { kind: 'wall', key: st.wall, name: 'The old walls', price: 0 };
    const curWall = H.walls.find(w => w.colors && String(room.wall).startsWith('wall_' + w.id + '_'));
    const colors = curWall ? `<div class="look-sub">Color for the ${esc(curWall.name.toLowerCase())}</div><div class="sw-row">${curWall.colors.filter(c => homeHas(`wall_${curWall.id}_${slug(c)}`)).map(c => { const key = `wall_${curWall.id}_${slug(c)}`, own = room.owned.includes(key); return `<button class="sw ${room.wall === key ? 'on' : ''}" style="--c:${hexOf(c)}" data-look="wall~${key}~${own ? 0 : curWall.price}" aria-label="${esc(c)}"></button>`; }).join('')}</div>` : '';
    const pv = this.preview ? `<div class="look-buy"><span>${esc(this.previewName())} · ${money(this.preview.price)}</span><button class="btn small gray" data-lk="back">Put it back</button><button class="btn small green" data-lk="buy">Buy</button></div>` : '';
    return rooms + pv + `<div class="look-sub">Floor</div><div class="look-row">${[starterF].concat(ch.floors).map(o => tile(o, room.floor === o.key)).join('')}</div>
      <div class="look-sub">Walls</div><div class="look-row">${[starterW].concat(ch.walls).map(o => tile(o, room.wall === o.key || (o.id && o.colors && String(room.wall).startsWith('wall_' + o.id + '_')))).join('')}</div>${colors}`;
  }
  previewName() { const p = this.preview, H = HD(); if (p.kind === 'floor') return (H.floors.find(f => f.frame === p.key) || {}).name || 'New floor'; const w = H.walls.find(w => p.key === 'wall_' + w.id || p.key.startsWith('wall_' + w.id + '_')); return w ? w.name : 'New walls'; }
  showInfo() {
    const c = comfort(this.work.items), H = HD(), st = this.stats || stars(this.house, this.work);
    const kinds = Object.entries(H.kinds).filter(([k]) => c.best[k] || !['bath', 'desk', 'fitness', 'outdoor'].includes(k)).map(([k, v]) => `<div class="inf-row"><span>${esc(v.name)}</span><span>${c.best[k] ? esc(c.best[k].name) + ' <b>+' + c.best[k].v + '</b>' : '<i>none yet</i>'}</span></div>`).join('');
    const rooms = Object.entries(st.rooms).map(([id, s]) => `<div class="inf-room"><div>${esc(s.name)} ${starHtml(s.n)}</div><div class="inf-parts">${(s.labels || [['furnished', 'Has ' + s.forText], ['light', 'A lamp or a window'], ['walls', 'Something on the walls, or new walls'], ['theme', '3 pieces of one style'], ['finished', 'A new floor and a rug']]).map(([k, t]) => `<span class="${s.p[k] ? 'ok' : ''}">${s.p[k] ? '&#10003;' : '&#9675;'} ${esc(t)}</span>`).join('')}${s.p.crammed ? '<span class="bad">Too crammed: one star off</span>' : ''}</div></div>`).join('');
    const sets = setProgress(this.work).map(s => `<div class="inf-row"><span>${esc(s.name)}</span><span>${s.have}/${s.need}</span></div>`).join('');
    if (!this.ui.modal) return;
    this.ui.modal(`<h2>${esc(homeDef().yours || 'Your basement')}</h2><div class="deco-info"><div class="inf-h">Max energy ${c.max} <span>10 + your best piece of each kind. Limit ${c.ceiling} ${esc(homeDef().here || "down here. Grandma's things don't count.")}</span></div>${kinds}<div class="inf-h">Room stars, home ${st.rating.toFixed(1)}</div>${rooms}<div class="inf-h">Matching sets</div>${sets}</div><button class="btn small gray wide" id="mNo" style="margin-top:8px">Close</button>`);
    const b = $('mNo'); if (b) b.onclick = () => this.ui.closeModal();
  }
  // pictures in the cards (canvases can't go in innerHTML)
  fillThumbs() {
    if (!this.root) return;
    this.root.querySelectorAll('[data-thumb]').forEach(el => {
      const id = el.dataset.thumb;
      let h = this.work.items.find(x => x.uid === id) || this.work.box.find(x => x.uid === id);
      if (!h && id.startsWith('shop:')) { const [k, m] = id.slice(5).split(':'); h = { k, m, c: el.dataset.tc || defaultColor(k, m), turn: 'front' }; }
      if (!h) return;
      const cv = thumbOf(h, 2); if (cv) { el.innerHTML = ''; el.appendChild(cv); }
    });
    this.root.querySelectorAll('[data-tile]').forEach(el => {
      const key = el.dataset.tile, ic = iconCanvas('icon_' + key, 2);
      if (ic) { el.innerHTML = ''; el.appendChild(ic); return; }
      const cv = document.createElement('canvas'); cv.width = 24; cv.height = 28;
      const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
      if (!this.house.tileLook(x, key, 24, 28)) return;
      el.innerHTML = ''; el.appendChild(cv);
    });
  }
}

// ---------------------------------------------------------------- little helpers
function hexOf(c) { const p = (HD().palette || {})[c]; return p ? p[1] : '#b9b7c0'; }
function swBtn(c, on, attrs) { return `<button class="sw ${on ? 'on' : ''}" style="--c:${hexOf(c)}" ${attrs} aria-label="${esc(c)}"></button>`; }
export function starHtml(n) { let s = '<span class="stars">'; for (let i = 0; i < 5; i++) s += `<i class="${i < n ? 'on' : ''}"></i>`; return s + '</span>'; }
export function iconOf(h) {
  if (isBuild(h.k)) return 'icon_' + h.k;
  return `icon_${h.k}_${h.m}_${slug(h.c || defaultColor(h.k, h.m))}`;
}
export function thumbOf(h, scale = 2) {
  const m = modelOf(h); if (!m) return null; if (defOf(h.k).page) return PAGE.icon(String(h.k).slice(5), scale);
  const ic = !m.kit && iconCanvas(iconOf(h), scale); if (ic) return ic;
  return frameCanvas(frameOf(Object.assign({}, h, { turn: 'front' })), m.kit, scale);
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawStar(ctx, x, y, s, on) {
  const cx = x + s / 2, cy = y + s / 2 + s * 0.04, R = s / 2, r = R * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = on ? '#f5c542' : 'rgba(255,255,255,0.18)'; ctx.fill();
  ctx.lineWidth = Math.max(1, s / 9); ctx.strokeStyle = on ? INK : 'rgba(255,255,255,0.45)'; ctx.stroke();
}
