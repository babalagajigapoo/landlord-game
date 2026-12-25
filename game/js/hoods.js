// Neighborhoods (Kip, the climb: notes/climb/CLIMB.md). data/hoods.json lists the built ones. Midtown is the map the game always had
// (assets/map/); every other one has its own folder, and its lots all start with its prefix (ns_ for Northside).
//  - The rules know every lot of every OPEN neighborhood all the time (D.world): G.lot, buying, rent, repairs, honor, the market...
//    A neighborhood is open from its level on, and stays open for good once you own a house in it.
//  - Only the one on screen has its pictures loaded (D.map). Going somewhere else lets the last one's big pictures go (phones have
//    little memory); Midtown's stay, it's home.
//  - Street names are kept apart per neighborhood as keys: Northside's "Cedar Rd" is "northside:Cedar Rd" to the rules. People only
//    ever see the label.
import { D, S } from './game.js';
import * as G from './game.js';
import * as LV from './levels.js';
import { seasonOf } from './clock.js';
import * as MK from './market.js';

export let LIST = [];
const byHood = {};                                   // id -> { meta, lots, streets, json, map (the on-screen object once loaded) }
const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + src)); i.src = src; });
const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); });
export const hooks = { art: null, own: null, sum: null };   // hooks.art(id, houses): a card picture for a home that isn't in houses.json (Cedarvale's new builds). own(hood): you own something there that isn't a house; sum(hood): its own summary() (Commerce Row)
export const key = (id, name) => !name || id === 'midtown' || String(name).includes(':') ? name : id + ':' + name;
export const meta = id => (byHood[id] || {}).meta || null;
export const hoodOf = lotId => ((G.lot(lotId) || {}).hood) || 'midtown';
export const current = () => (D.map && D.map.hood) || 'midtown';
export const built = () => LIST.map(h => h.id);
// open: its level reached, or you own something there (a neighborhood you own in never closes)
export function isOpen(id) {
  const m = meta(id); if (!m) return false; if (id === 'midtown') return true;
  if (LV.level() >= (m.level || 99)) return true;
  return !!(S && ((S.owned || []).some(x => hoodOf(x) === id) || (hooks.own && hooks.own(id))));
}
// just looking (test builds only, hoods.json "look_ahead"): a neighborhood that isn't open yet, on screen to walk around in. Nothing about it is saved,
// the rules still don't count it (openLots), and nothing there can be tapped or bought. S.hood stays the last open place.
let lookAhead = false; export const canLook = () => lookAhead;
export const looking = () => !isOpen(current());
export const home = () => (S && S.hood && isOpen(S.hood) ? S.hood : 'midtown');
export const openList = () => LIST.filter(h => isOpen(h.id));
// every lot the rules should see: all open neighborhoods
export function openLots() { const out = []; for (const h of LIST) if (isOpen(h.id) && byHood[h.id]) out.push(...byHood[h.id].lots); return out; }
export function allLots() { const out = []; for (const h of LIST) if (byHood[h.id]) out.push(...byHood[h.id].lots); return out; }
export const lotsOf = id => (byHood[id] || {}).lots || (id === 'midtown' && D.map && D.map.lots) || [];   // (before init, e.g. a test page: Midtown is the map)
export const streetsOf = id => (byHood[id] || {}).streets || [];
export function allStreets() { const out = []; for (const h of LIST) out.push(...streetsOf(h.id)); return out; }
export const streetHood = st => { const i = String(st || '').indexOf(':'); return i > 0 ? st.slice(0, i) : 'midtown'; };
export function streetInfo(st) { return streetsOf(streetHood(st)).find(s => s.name === st) || null; }
export const streetLabel = st => { const s = streetInfo(st); return (s && (s.label || s.name)) || String(st || '').replace(/^[a-z]+:/, ''); };

// boot: Midtown's map object is already built by main.js; the others' lots are read now (pictures later, when you go)
let BASE = '';   // test pages one folder down pass '../'
export async function init(midMap, base = '') {
  BASE = base;
  const j = await getJSON(BASE + 'data/hoods.json').catch(() => null);
  lookAhead = !!(j && j.look_ahead);
  LIST = ((j && j.hoods) || [{ id: 'midtown', name: 'Midtown', level: 1, folder: 'assets/map/', header: 'Midtown', prefix: '' }]);
  const byId = midMap.byId;
  D.world = { byId, hoods: byHood };
  midMap.hood = 'midtown';
  for (const l of midMap.lots) l.hood = l.hood || 'midtown';
  byHood.midtown = { meta: LIST.find(h => h.id === 'midtown'), lots: midMap.lots, streets: midMap.streets, map: midMap };
  for (const h of LIST) {
    if (h.id === 'midtown') continue;
    let J = null; try { J = await getJSON(BASE + h.folder + 'lots.json').catch(() => getJSON(BASE + h.folder + 'lots_new.json')); } catch (e) { console.warn('hood ' + h.id + ' has no map yet'); }
    if (!J || !Array.isArray(J.lots)) { LIST = LIST.filter(x => x !== h); continue; }   // not built: never shown
    const streets = (J.streets || []).map(s => Object.assign({}, s, { label: s.label || s.name, name: key(h.id, s.name) }));
    const lots = J.lots.filter(l => !h.prefix || String(l.id).startsWith(h.prefix)).map(l => Object.assign({}, l, { hood: h.id, street: key(h.id, l.street) }));
    for (const l of lots) byId[l.id] = l;
    byHood[h.id] = { meta: h, lots, streets, json: J };
  }
  // the level-up machine and the Level screen say what opens
  for (const h of LIST) if (h.id !== 'midtown' && h.unlock) { const u = LV.UNLOCKS[h.level] = LV.UNLOCKS[h.level] || []; if (!u.some(x => x[0] === 'hood_' + h.id)) u.unshift(['hood_' + h.id, h.unlock]); }
  LV.ext.hoodOpen = isOpen; LV.ext.hoodLevel = id => (meta(id) || {}).level || 1;
  D.world.lots = () => openLots(); D.world.streets = allStreets;
  // a level that opens a neighborhood: its first houses for sale right away, not tomorrow
  if (!init.hooked) { init.hooked = true; G.on((w, n) => { if (w === 'level') for (const h of LIST) if (h.id !== 'midtown' && h.level === n && S) MK.opened(S.day); }); }
  return LIST;
}

// ---------------------------------------------------------------- going there
let loadingTo = null;
// the map object main.js would have made for Midtown, for another neighborhood
async function build(id) {
  const H = byHood[id], m = H.meta, J = H.json, season = seasonOf((S && S.day) || 1), f = BASE + m.folder;
  const [mapImg, houses, housesImg] = await Promise.all([
    img(f + 'map_' + season + '.png').catch(() => img(f + 'map.png')),
    getJSON(f + 'houses.json').catch(() => getJSON(f + 'houses_new.json')).catch(() => null),
    img(f + 'houses.png').catch(() => img(f + 'houses_new.png')).catch(() => null)]);
  return { hood: id, w: (J.world || {}).w || mapImg.width, h: (J.world || {}).h || mapImg.height, img: mapImg, baseImg: mapImg, season,
    walks: J.walks || [], windows: J.windows || null, crossings: J.crossings || [], storyView: J.story_view || null, landmarks: J.landmarks || [],
    lots: H.lots, streets: H.streets, byId: D.world.byId, houses, housesImg };
}
// go to a neighborhood: returns true once its map is on screen
export async function go(id, look) {
  if (!(isOpen(id) || (look && canLook())) || !byHood[id]) return false;
  if (current() === id) return true;
  const t = (loadingTo = id);
  const H = byHood[id]; let m = H.map;
  if (!m) { try { m = await build(id); } catch (e) { console.warn('hood', id, e); return false; } }
  if (loadingTo !== t) return false;
  const was = current(); H.map = m;
  D.map = m;
  if (S && isOpen(id)) S.hood = id;
  // let the last one's big pictures go (Midtown's stay)
  if (was !== 'midtown' && byHood[was]) byHood[was].map = null;
  G.emit('hood', { from: was, to: id });
  return true;
}
// a lot's neighborhood on screen first (for "Go to house", the Real Estate list, a text)
export async function goFor(lotId) { const h = hoodOf(lotId); return h === current() ? true : go(h); }
// the season's picture for whichever is on screen (main.js calls this on a new day)
// a neighborhood's own folder (Midtown's is assets/map/), with the test pages' ../ in front
// the streets cars drive on there (lots.json driving_streets, else hoods.json "driving"; plain names)
export const driving = id => { const H = byHood[id] || {}; return (H.json && H.json.driving_streets) || (H.meta && H.meta.driving) || null; };
// a neighborhood's keep zones (honor/honor_keep.json: boxes nothing of honor's may touch), once fetched; null: none
const KEEPS = {};
export function keepBoxes(id) {
  const m = meta(id); if (!m || !m.keep) return null;
  if (KEEPS[id] === undefined) { KEEPS[id] = null; getJSON(folder(id) + 'honor/honor_keep.json').then(j => { KEEPS[id] = [].concat(...Object.values((j && j.boxes) || {})); }).catch(() => {}); }
  return KEEPS[id];
}
export const folder = id => BASE + ((meta(id) || meta('midtown') || {}).folder || 'assets/map/');
export function seasonFile(id, s) { const m = meta(id) || meta('midtown'); return BASE + m.folder + 'map_' + s + '.png'; }
// what the town screen shows for one neighborhood: houses you own there and what needs you
export function summary(id) {
  const own = hooks.sum && hooks.sum(id); if (own) return own;
  const mine = (S.owned || []).filter(x => hoodOf(x) === id);
  const probs = (S.problems || []).filter(p => hoodOf(p.house) === id).length;
  const apps = (S.apps || []).filter(a => hoodOf(a.lot) === id).length;
  const sale = Object.keys(S.sale || {}).filter(x => !G.owned(x) && hoodOf(x) === id).length;
  const rent = mine.filter(x => G.rentReadyAt && G.rentReadyAt(x)).length;
  return { mine: mine.length, probs, apps, sale, rent };
}

// a house's picture for cards and lists, from its own neighborhood's small house sheet (the big map stays unloaded); null until it's in
export function houseArt(id) {
  const l = G.lot(id); if (!l) return null; const h = l.hood || 'midtown', H = byHood[h]; if (!H) return null;
  const M = h === current() ? D.map : (H.map || H.sheet);
  if (!M) { if (!H.sheetAsked) { H.sheetAsked = true; const f = BASE + H.meta.folder; Promise.all([getJSON(f + 'houses.json').catch(() => getJSON(f + 'houses_new.json')), img(f + 'houses.png').catch(() => img(f + 'houses_new.png'))]).then(([houses, housesImg]) => { H.sheet = { houses, housesImg }; G.emit('hoodArt', h); }).catch(() => {}); } return null; }
  const hs = (M.houses && M.houses.houses && M.houses.houses[id]) || (hooks.art && M.houses && hooks.art(id, M.houses));
  if (hs && M.housesImg) return { img: M.housesImg, sx: hs.sx, sy: hs.sy, w: hs.w, h: hs.h, x: hs.x, y: hs.y, loved: [] };
  return M.img ? { img: M.img, sx: l.x, sy: l.y, w: l.w, h: l.h, x: l.x, y: l.y, loved: [] } : null;
}
