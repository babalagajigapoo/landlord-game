// Fix It Up on the map (round 4, Kip): Mabel's five looks for every house (assets/map/looks*.*, her KIP_NOTE.txt).
// Nothing extra loads at the start. looks.json comes once the map is showing; a season's pieces (and the little loved
// things) only once a house you own looks different from today, and only the current season's; looks_houses.png only
// the first time a card or the report shows a house that isn't in its today look.
//
//   init()                      fetch looks.json (after the map is up)
//   lookNow(id) / changed(id)   the look a lot shows now, and whether that isn't its today look
//   drawMap(ctx, season, night) after the season's map: the changed houses, then the loved things
//   drawNight(ctx)              after the map is darkened: the porch lights' warm pool on loved houses
//   windowsOf(lot)              the panes to light at night for the look it has now (null: the lot's own list)
//   houseArtNow(id) / houseArt(id)   the house picture for cards and the report: { img, sx, sy, w, h, loved: [...] }
import * as HD from '../hoods.js';
import { D, S } from '../game.js';
import * as FX from './fixup.js';

// one set of looks per neighborhood, each from its own folder (Midtown: assets/map/, Northside: assets/map/northside/),
// fetched the first time that neighborhood is on screen or one of its houses is asked about
const JS = {}, ASK = {};
const IMG = {}, wanted = {};
const hoodOfLot = id => HD.hoodOf(id) || 'midtown';
const dir = h => (HD.folder ? HD.folder(h) : 'assets/map/');
function load(h) { if (!ASK[h]) ASK[h] = fetch(dir(h) + 'looks.json').then(r => r.ok ? r.json() : null).then(j => (JS[h] = j)).catch(() => null); return ASK[h]; }
const jOf = id => { const h = hoodOfLot(id); if (!ASK[h]) load(h); return JS[h] || null; };
const jHere = () => JS[HD.current()] || null;
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image ' + src)); i.src = src; });
function want(key, src) { if (IMG[key] || wanted[key]) return IMG[key] || null; wanted[key] = img(src).then(i => (IMG[key] = i)).catch(() => (wanted[key] = null)); return null; }

export function init() { return load(HD.current()); }   // the neighborhood on screen
export const ready = () => !!jHere();
export const sheet = (h, name) => want(h + ':' + (name === 'houses' ? name : 's_' + name), dir(h) + `looks_${name}.png`), facts = h => { if (!JS[h]) load(h); return JS[h] || null; };   // the pictures and the lists, for Commerce Row's live signs
// your houses, and the ones you've sold: those keep the look you left them with
export const ext = { ids: () => [], look: () => null, home: () => null };   // Commerce Row's fixed-up buildings (js/commerce.js): not houses, but the map shows their new look the same way. home: 'here' (you live there), 'old' (you did) or 'sale' (you could: js/homes.js)
const yours = () => { const own = ((S && S.owned) || []).concat(ext.ids()), sold = (S && S.honor && S.honor.sold) || {}; return own.concat(Object.keys(sold).filter(id => !own.includes(id))); };
const todayOf = id => { const J = jOf(id); return (J && J.lots[id] && J.lots[id].today) || null; };
function lookRaw(id) { const x = ext.look(id); if (x) return x; const J = jOf(id); if (!J || !J.lots[id] || !FX.on || !S || !((S.owned || []).includes(id) || (S.honor && S.honor.sold && S.honor.sold[id]))) return todayOf(id); return FX.lookOfLot(id) || todayOf(id); }
// the real five's homes are never worse than tired outside (no boards, tape, CONDEMNED sign or overflowing bin), whatever the grade
export function lookNow(id) { const lk = lookRaw(id), J = jOf(id); return (lk === 'wreck' || lk === 'rough') && J && J.lots[id] && FX.realHome(id) ? 'tired' : lk; }
export function changed(id) { const t = todayOf(id); return !!t && lookNow(id) !== t; }
const base = look => look === 'loved' ? 'decent' : look;
const lovedFrame = (it, season) => it.item + (it.item === 'basket' || it.item === 'planter' ? '_' + season : it.item === 'flag' ? '_' + it.color : '');
// Hannah's vines (friendhouse.js townVines): the stage her house shows, the same sum
function vineStage(id) { const t = Object.keys(S.tenants || {}).find(i => /^lg_hannah(_|$)/.test(i) && S.tenants[i].house === id); if (!t) return 0; const st = S.tenants[t].since != null ? Math.max(1, Math.min(6, 1 + Math.floor(((S.day || 1) - S.tenants[t].since) / 7))) : 1; return st >= 6 ? 4 : st >= 3 ? st - 2 : 0; }
function vinesShown(it, id) { if (!it.vines) return false; const v = vineStage(id); return !!v && [].concat(it.vines).includes(v); }

// ---------------------------------------------------------------- the map
// the neighborhood on screen: its own looks, its own houses
export function drawMap(ctx, season, night) {
  const h = HD.current(), J = jHere(); if (!J) { load(h); return; } const ids = yours().filter(id => J.lots[id] && changed(id)); if (!ids.length) return;
  const sheet = want(h + ':s_' + season, dir(h) + `looks_${season}.png`), lov = want(h + ':loved', dir(h) + 'looks_loved.png');
  for (const id of ids) {
    const L = J.lots[id], lk = lookNow(id), b = base(lk);
    if (b !== L.today) { const r = L.map && L.map[b] && L.map[b][season]; if (r && sheet) ctx.drawImage(sheet, r[0], r[1], r[2], r[3], r[4], r[5], r[2], r[3]); else if (r) continue; }
    if (lk === 'loved' && lov) for (const it of L.loved || []) { if (night && it.item === 'light') continue; if (vinesShown(it, id)) continue; const f = J.loved_frames[lovedFrame(it, season)]; if (f) ctx.drawImage(lov, f[0], f[1], f[2], f[3], it.x, it.y, f[2], f[3]); }
  }
}
export function drawNight(ctx) {
  const J = jHere(), lov = IMG[HD.current() + ':loved'], f = J && J.loved_frames.light_night; if (!J || !lov || !f) return;
  for (const id of yours()) { if (!J.lots[id] || lookNow(id) !== 'loved' || !changed(id)) continue; for (const it of J.lots[id].loved || []) if (it.item === 'light' && !vinesShown(it, id)) ctx.drawImage(lov, f[0], f[1], f[2], f[3], it.x - 3, it.y - 3, f[2], f[3]); }
}
export function windowsOf(l) { const J = jOf(l.id); if (!J || !J.lots[l.id] || !changed(l.id)) return null; const w = J.lots[l.id].windows; return (w && w[lookNow(l.id)]) || null; }

// ---------------------------------------------------------------- the house picture (cards, the report)
function todayArt(id) {
  const lt = D.world && D.world.byId[id]; if (lt && lt.hood && lt.hood !== ((D.map && D.map.hood) || 'midtown')) return HD.houseArt(id);   // another neighborhood's house
  const hs = D.map && D.map.houses && ((D.map.houses.houses && D.map.houses.houses[id]) || (HD.hooks && HD.hooks.art && HD.hooks.art(id, D.map.houses)));
  if (hs && D.map.housesImg) return { img: D.map.housesImg, sx: hs.sx, sy: hs.sy, w: hs.w, h: hs.h, x: hs.x, y: hs.y, loved: [] };
  const l = D.map && D.map.byId[id]; return l && D.map.img ? { img: D.map.img, sx: l.x, sy: l.y, w: l.w, h: l.h, x: l.x, y: l.y, loved: [] } : null;
}
export function houseArtNow(id) {
  const t = todayArt(id), J = jOf(id), h = hoodOfLot(id); if (!J || !changed(id)) return t;
  const L = J.lots[id], lk = lookNow(id), b = base(lk), season = (D.map && D.map.season) || 'fall';
  let a = t;
  if (b !== L.today) { const r = L.house && L.house[b], hi = want(h + ':houses', dir(h) + 'looks_houses.png'); if (!r || !hi) return t; a = { img: hi, sx: r[0], sy: r[1], w: r[2], h: r[3], x: r[4], y: r[5], loved: [] }; }
  else a = Object.assign({}, t, { loved: [] });
  if (lk === 'loved') { const lov = want(h + ':loved', dir(h) + 'looks_loved.png'); if (lov) for (const it of L.loved || []) { const f = J.loved_frames[lovedFrame(it, season)]; if (f) a.loved.push({ img: lov, sx: f[0], sy: f[1], w: f[2], h: f[3], dx: it.x - a.x, dy: it.y - a.y }); } }
  return a;
}
export async function houseArt(id) {
  const h = hoodOfLot(id); await load(h); const J = JS[h]; if (!J || !changed(id)) return houseArtNow(id);
  const b = base(lookNow(id)); const ps = [], kh = h + ':houses', kl = h + ':loved';
  if (b !== J.lots[id].today) { want(kh, dir(h) + 'looks_houses.png'); if (wanted[kh]) ps.push(wanted[kh]); }
  if (lookNow(id) === 'loved') { want(kl, dir(h) + 'looks_loved.png'); if (wanted[kl]) ps.push(wanted[kl]); }
  await Promise.all(ps); return houseArtNow(id);
}
