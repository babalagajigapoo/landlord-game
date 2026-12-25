// Honor on the map (round 5 step 2, Kip): notes/round5/HONOR.md, the street steps, the paper and the clean-up.
//   Mabel's street props (assets/honor/street.png), at the spots place_props.py found on the real map (data/honor/street_spots.json):
//   grime and silly things at -1 and -2, the good ones at +1 to +3, winter versions in winter, the same props in the same places
//   every time for a street. They come and go overnight, a few at a time (map.per_night), the morning the paper says so.
//   Nothing on or by a lot a real person lives on (checked as it draws, so it holds the day they move in).
//   Tap a street's sign: the street page (its step, which way it's going, what helps and hurts, the clean-up, naming the top street).
//   Neighbors say Moss's street lines on the map; a clean-up brings your tenants out and they carry things off.
// Installed onto the MapView from ui_fix.js (the UI gets the map in attach()). Every number is in fix_rules.json "honor".map.
import * as G from '../game.js';
import * as HN from './honor.js';
import * as SN from '../streetname.js';
import { prefs } from '../uikit.js';
import { FONT, FS, INK } from '../pixel.js';
import * as GR from './ground.js';
import * as LVL from '../levels.js';
import * as HD from '../hoods.js';

let SP = null, ART = null, IMG = null, ART2 = null, IMG2 = null, NB = null, PG = null, CL = null, WORDS = null, RU = null, loading = null;
const S = () => G.S;
const MR = () => (RU && RU.honor && RU.honor.map) || { per_night: 3, carry: 2, gone_days: 7, chat_every: [22, 40], protect_px: 10, sign_zoom: 2 };
const getJ = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
const pic = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
export function setup(rules) { RU = rules; return load(); }
export function load() {
  if (loading) return loading;
  // every neighborhood's street spots (small: Northside's is 34 KB), keyed by street ("northside:Cedar Rd"), so the props of a
  // street you're not looking at still come and go each morning; the street sheet and the words are shared
  const others = (HD.LIST || []).filter(h => h.id !== 'midtown' && h.honor !== false).map(h => getJ(HD.folder(h.id) + 'honor/street_spots.json').then(j => [h.id, j]));
  loading = Promise.all([getJ('data/honor/street_spots.json'), getJ('assets/honor/street.json'), getJ('data/honor/street_neighbors.json'),
    getJ('data/honor/street_page.json'), getJ('data/honor/cleanup.json'), getJ('data/honor/name_words.json'),
    pic('assets/honor/street.png'), getJ('assets/honor/cart_small.json'), pic('assets/honor/cart_small.png'), Promise.all(others)])
    .then(([sp, art, nb, pg, cl, w, img, art2, img2, more]) => {
      for (const [h, j] of more || []) if (sp && j && j.streets) { for (const n of Object.keys(j.streets)) sp.streets[HD.key(h, n)] = j.streets[n]; for (const k of ['props', 'trees']) sp[k] = Object.assign({}, j[k] || {}, sp[k] || {}); }
      SP = sp; ART = art; NB = nb; PG = pg; CL = cl; WORDS = w; IMG = img; ART2 = art2 && img2 ? art2 : null; IMG2 = img2; if (ART2) CS.midtown = { art: ART2, img: IMG2 }; if (S()) { SN.applyNames(); catchUp(); } return true; });
  return loading;
}
// Mabel's small cart sheet is drawn for each neighborhood's own trees (same frame names): Midtown's in assets/honor/, another's in its honor/
const CS = {};
function smallSheet(h) {
  if (!h || h === 'midtown') return CS.midtown || null;
  if (CS[h] === undefined && h === HD.current()) { CS[h] = null;   // fetched only once you're there (away, Midtown's sizes do)
    const f = HD.folder(h) + 'honor/'; Promise.all([getJ(f + 'cart_small.json'), pic(f + 'cart_small.png')]).then(([a, i]) => { CS[h] = a && i ? { art: a, img: i } : CS.midtown || null; }); }
  return CS[h] || CS.midtown || null;
}
export const ready = () => !!(SP && ART && IMG);
export const art = () => ART;
// a frame's picture, its box on the sheet and its feet, from the street sheet or Mabel's small cart sheet
export function frameInfo(f, hood) {
  if (ART && ART.frames[f]) return { img: IMG, r: ART.frames[f], ft: ART.feet[f] };
  const c = smallSheet(hood || HD.current()); if (c && c.art.frames[f]) return { img: c.img, r: c.art.frames[f], ft: c.art.feet[f] };
  return null;
}
const inHood = st => HD.streetHood(st) === HD.current();   // drawn: only the streets of the neighborhood on screen
export const words = () => PG;

// ---------------------------------------------------------------- which props a street shows
// every prop of a street, tree first: { id, f, x, y, lot, code, at }
export function items(st) {
  const s = SP && SP.streets[st]; if (!s) return [];
  const out = [], hood = HD.streetHood(st);
  if (s.tree) { out.push(Object.assign({ id: 'tb', f: 'bad_cart_tree', code: 'b1', at: -2 }, s.tree)); out.push(Object.assign({ id: 'tg', f: 'good_cart', code: 'g1', at: 3 }, s.tree)); }
  // the cart hung in a tree that's painted on the map, and the flower cart on the grass by it (Mabel's small sheet; until it's there, nothing)
  if (s.hang && frameInfo('cart_hang')) out.push(Object.assign({ id: 'tb', f: 'cart_hang', code: 'b1', at: -2 }, s.hang));
  if (s.ground && frameInfo('cart_ground')) out.push(Object.assign({ id: 'tg', f: 'cart_ground', code: 'g1', at: 3 }, s.ground));
  s.bad.forEach((q, i) => out.push(Object.assign({ id: 'b' + i }, q))); s.good.forEach((q, i) => out.push(Object.assign({ id: 'g' + i }, q)));
  for (const q of out) q.hood = hood;
  return out;
}
const bad = q => q.id[0] === 'b' || q.id === 'tb';
const fits = (q, k) => bad(q) ? k < 0 && k <= q.at : k > 0 && k >= q.at;
// lots a real person lives on (and nothing within protect_px of them)
const PROT = {}, protAt = {};
function protLots(h) {   // that street's own neighborhood's lots
  h = h || 'midtown'; const now = performance.now(); if (PROT[h] && now - protAt[h] < 1000) return PROT[h];
  PROT[h] = (HD.lotsOf(h) || []).filter(l => GR.tidyLot(l.id)); /* real people's homes and homes with kids (ground.js) */ protAt[h] = now; return PROT[h];
}
export function guarded(q) {
  // the prop's whole picture (not just its feet) kept protect_px clear of a real person's lot
  const pad = MR().protect_px, fi = frameInfo(q.f, q.hood) || frameInfo(q.f + '_0', q.hood), r = fi ? fi.r : [0, 0, 1, 1], ft = fi && fi.ft ? fi.ft : [0, 0];
  const bx = [q.x - ft[0], q.y - ft[1], q.x - ft[0] + r[2] - 1, q.y - ft[1] + r[3] - 1];
  const kz = HD.keepBoxes(q.hood || 'midtown'); if (kz && kz.some(b => !(bx[2] < b[0] || bx[0] > b[2] || bx[3] < b[1] || bx[1] > b[3]))) return true;   // a joke zone (Westwood's gnome house, the perfect lawn)
  return protLots(q.hood).some(l => l.id === q.lot || !(bx[2] < l.x - pad || bx[0] > l.x + l.w + pad || bx[3] < l.y - pad || bx[1] > l.y + l.h + pad));
}
export function wants(st, k, d) {
  const o = mapState(st), day = d == null ? S().day : d;
  return items(st).filter(q => fits(q, k) && !guarded(q) && !(o.gone[q.id] > day));
}
function mapState(st) { const o = S().honor.st[st] || {}; if (!o.map) o.map = { shown: [], gone: {} }; return o.map; }
export const shown = st => { const H = S() && S().honor, o = H && H.st[st]; return o && o.map ? o.map.shown : []; };
// each morning, after the steps move: a few come, a few go
export function morning(d) {
  if (!ready() || !HN.on() || !S().honor) return;
  for (const st of Object.keys(S().honor.st)) {
    const o = S().honor.st[st], m = mapState(st), T = wants(st, o.step, d).map(q => q.id), n = MR().per_night;
    for (const id in m.gone) if (m.gone[id] <= d) delete m.gone[id];
    let out = m.shown.filter(id => !T.includes(id)).slice(0, n); m.shown = m.shown.filter(id => !out.includes(id));
    const add = T.filter(id => !m.shown.includes(id)).slice(0, n); m.shown.push(...add);
  }
}
// a save that has steps but never had props (it's from before the map): show where it is now, all at once
function catchUp() { if (!ready() || !S().honor) return; for (const st of Object.keys(S().honor.st)) { const m = mapState(st); if (!m.v) { m.v = 1; m.shown = wants(st, S().honor.st[st].step).map(q => q.id); } } }

// ---------------------------------------------------------------- drawing
export function frameOf(q, t) {
  const P = (SP.props[q.f] || SP.trees[q.f] || {}), sea = G.D.map.season || G.seasonNow(), win = sea === 'winter';
  if (win && P.winter && frameInfo(P.winter)) return P.winter;
  if (sea !== 'summer' && frameInfo(q.f + '_' + sea)) return q.f + '_' + sea;   // cart_hang_spring / _fall / _winter
  const fr = P.frames || [q.f]; if (fr.length < 2 || !prefs.motion) return fr[0];
  return fr[Math.floor(t / 0.7 + (q.x * 7 + q.y) % 5) % fr.length];
}
// the boxes of the street props showing now (the ground's bunting and shrubs keep off them), worked out at most twice a second
let SB = null, sbAt = 0;
export function shownBoxes() {
  const now = performance.now(); if (SB && now - sbAt < 500) return SB; SB = []; sbAt = now;
  if (!ready() || !HN.on() || !S() || !S().honor) return SB;
  for (const st of Object.keys(S().honor.st)) { if (!inHood(st)) continue; const all = items(st); for (const id of shown(st)) { const q = all.find(z => z.id === id); if (!q || guarded(q)) continue; const fi = frameInfo(q.f) || frameInfo(q.f + '_0'); if (!fi) continue; const r = fi.r, ft = fi.ft || [0, r[3] - 1], x0 = q.flip ? q.x - (r[2] - 1 - ft[0]) : q.x - ft[0]; SB.push([x0, q.y - ft[1], x0 + r[2], q.y - ft[1] + r[3]]); } }
  return SB;
}
// Kelly's sound picks (2026-12-23): how loud a shown prop with this code is, 0..1, from how close it is to the middle of the screen and how far in
// you're zoomed (the bad street's dead light buzzes, the good street's ice cream truck idles). Nothing on a guarded lot, nothing zoomed out.
let lastMap = null;
export function nearness(code) {
  const map = lastMap; if (!map || !map.v || !ready() || !HN.on() || !S() || !S().honor || map.v.z < 1.6) return 0;
  const v = map.v, [cx, cy] = v.sw ? v.sw(v.W / 2, v.H / 2) : [v.cx, v.cy], R = Math.max(v.W, v.H) / v.z * .6; let best = 0;
  for (const st of Object.keys(S().honor.st)) { if (!inHood(st)) continue; const all = items(st); for (const id of shown(st)) { const q = all.find(z => z.id === id); if (!q || q.code !== code || guarded(q)) continue; const d = Math.hypot(q.x - cx, q.y - cy); best = Math.max(best, Math.max(0, 1 - d / R)); } }
  return Math.min(1, best * Math.min(1, (v.z - 1.4) / 1.2));
}
function drawProps(ctx, t) {
  if (!ready() || !HN.on() || !S() || !S().honor) return;
  const list = [];
  for (const st of Object.keys(S().honor.st)) { if (!inHood(st)) continue; const all = items(st); for (const id of shown(st)) { const q = all.find(z => z.id === id); if (q && !guarded(q)) list.push(q); } }
  list.sort((a, b) => a.y - b.y);
  for (const q of list) {
    const fi = frameInfo(frameOf(q, t)) || frameInfo(q.f); if (!fi) continue; const r = fi.r, ft = fi.ft || [0, r[3] - 1];
    if (q.flip) {   // mirrored so it misses a window or door; the feet mirror too
      ctx.save(); ctx.translate(Math.round(q.x - (r[2] - 1 - ft[0])) + r[2], Math.round(q.y - ft[1])); ctx.scale(-1, 1);
      ctx.drawImage(fi.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); ctx.restore();
    } else ctx.drawImage(fi.img, r[0], r[1], r[2], r[3], Math.round(q.x - ft[0]), Math.round(q.y - ft[1]), r[2], r[3]);
  }
}
// the painted sign at +3 carries the street's name: drawn in screen space over the sign's face, when you're close enough to read it
function drawSignNames(map) {
  return;   // Rook 2026-12-22: the small painted sign is dropped (the name can't be read on it); a named street gets a gold map label instead (Mabel is drawing it)
  if (!ready() || !S() || !S().honor || map.v.z < MR().sign_zoom) return;
  const v = map.v, ctx = v.ctx, k = v.dpr;
  for (const st of Object.keys(S().honor.st)) for (const id of shown(st)) {
    const q = items(st).find(z => z.id === id); if (!q || q.f !== 'good_sign' || guarded(q)) continue;
    const r = ART.frames.good_sign, ft = ART.feet.good_sign, x0 = q.x - ft[0] + 2, y0 = q.y - ft[1] + 2, fw = r[2] - 4, fh = 5;
    const [sx, sy] = v.ws(x0, y0), [ex, ey] = v.ws(x0 + fw, y0 + fh), w = (ex - sx) * k, h = (ey - sy) * k;
    const name = SN.names(st).short; let px = Math.max(6, Math.floor(h * 0.95));
    ctx.font = `${px}px ${FONT}`; while (px > 6 && ctx.measureText(name).width > w) { px--; ctx.font = `${px}px ${FONT}`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff8e8';
    ctx.fillText(name, (sx * k + ex * k) / 2, (sy * k + ey * k) / 2 + k * 0.5);
  }
}

// ---------------------------------------------------------------- the street's sign: tap it
function labelHit(map, x, y) {
  if (map.v.z < 0.9) return null;
  const v = map.v, [tx, ty] = v.ws(x, y), ctx = v.ctx, k = v.dpr;
  ctx.font = Math.round(FS.s * k) + 'px ' + FONT;
  for (const s of G.D.map.streets) {
    if (s.kind === 'alley') continue;
    for (const p of s.labels || []) { const [sx, sy] = v.ws(p[0], p[1]), tw = ctx.measureText(s.label || s.name).width / k + 30; if (Math.abs(tx - sx) <= tw / 2 + 4 && Math.abs(ty - sy) <= 12) return s.name; }
  }
  if (ready() && S() && S().honor) for (const st of Object.keys(S().honor.st)) for (const id of shown(st)) {
    const q = items(st).find(z => z.id === id); if (q && q.f === 'good_sign' && Math.abs(q.x - x) < 12 && y > q.y - 15 && y < q.y + 3) return st;
  }
  return null;
}
const hasMine = st => (S().owned || []).some(id => { const l = G.lot(id); return l && l.street === st; });
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// what the page says: the step, the trend, what helps and hurts, and what the next step needs
export function pageInfo(st) {
  const P = PG || {}, on = HN.on() && S().honor, I = on && hasMine(st) ? HN.streetInfo(st) : null, step = on && S().honor.st[st] ? S().honor.st[st].step : 0;
  const trend = !I ? 'none' : I.warn ? (I.warn.dir > 0 ? 'up' : 'down') : I.target > I.step ? 'up' : I.target < I.step ? 'down' : 'steady';
  const help = [], hurt = [];
  if (I) {
    const l = HN.liked(), add = (v, key, lo = 0.15) => { if (v >= lo && P.help[key]) help.push(P.help[key]); else if (v <= -lo && P.hurt[key]) hurt.push(P.hurt[key]); };
    add(l.hearts, 'hearts'); add(l.treat || 0, 'treat', 0.2); add(I.houses, 'houses'); add(I.push, 'push', 0.08); add(l.help, 'help', 0.3); add(l.leaves, 'leaves', 0.3);
  }
  const next = !I ? null : step >= 3 ? 'top' : I.next;
  return { st, step, name: HN.stepName(step), trend, help, hurt, next, info: I, houses: (S().owned || []).filter(id => { const l = G.lot(id); return l && l.street === st && HN.isHouseLot(l); }).length };
}
export function openPage(map, st) {
  const ui = map.ui, P = PG || {}, pi = pageInfo(st), nm = SN.names(st), c = HN.cleanupCan(st), C = (RU.honor || {}).cleanup || {};
  const pips = [-2, -1, 0, 1, 2, 3].map(k => `<i class="hpip ${k === pi.step ? 'on' : ''} ${k < 0 ? 'bad' : k > 0 ? 'good' : ''}">${k > 0 ? '+' + k : k}</i>`).join('');
  const list = (title, xs) => xs.length ? `<div class="hlist"><b>${esc(title)}</b>${xs.map(x => `<div>${esc(x)}</div>`).join('')}</div>` : '';
  const canName = pi.step >= 3 && !(S().streetNames || {})[st] && hasMine(st);
  const why = !c.ok ? (P.cleanup_why || {})[c.why] : '';
  ui.modal(`<div class="hstreet"><h2>${esc(nm.long)}</h2><div class="sub">${esc(fill(P.title_sub, { houses: pi.houses }))}</div>
    <div class="hstep"><span class="hname">${esc(pi.name)}</span><div class="hpips">${pips}</div></div>
    <div class="htrend">${esc((P.trend || {})[pi.trend] || '')}</div>
    ${pi.info ? list(P.help_title, pi.help) + list(P.hurt_title, pi.hurt) + (!pi.help.length && !pi.hurt.length ? `<div class="hlist">${esc(P.nothing)}</div>` : '') : ''}
    ${pi.next ? `<div class="hnext">${esc((P.next || {})[pi.next] || '')}</div>` : ''}
    <div class="btns">${pi.info ? `<button class="btn ${c.ok ? 'gold' : 'gray'}" id="hClean" ${c.ok ? '' : 'disabled'}>${esc(P.cleanup)}<small>${esc(fill(P.cleanup_cost, { energy: C.energy, cash: C.cash }))}</small></button>` : ''}
    ${canName ? `<button class="btn gold" id="hName">${esc(P.name.button)}</button>` : ''}<button class="btn gray" id="hClose">${esc(P.close)}</button></div>
    ${why ? `<div class="hwhy">${esc(fill(why, { cash: C.cash }))}</div>` : ''}</div>`);
  const $ = id => document.getElementById(id);
  $('hClose').onclick = () => ui.closeModal();
  if ($('hClean')) $('hClean').onclick = () => { ui.closeModal(); const r = cleanup(map, st); if (r.ok) ui.toast(r.helpers.length ? fill(P.cleanup_done, { n: r.helpers.length }) : P.cleanup_alone); };
  if ($('hName')) $('hName').onclick = () => namePage(map, st);
}
export function namePage(map, st) {
  const ui = map.ui, N = (PG || {}).name || {}, $ = id => document.getElementById(id);
  ui.modal(`<div class="hstreet"><h2>${esc(N.title)}</h2><div class="sub">${esc(N.sub)}</div>
    <input id="hNameIn" class="hname-in" maxlength="20" autocomplete="off" placeholder="${esc(SN.names(st).word)}"><div class="hwhy" id="hNameWhy">${esc(N.hint)}</div>
    <div class="btns"><button class="btn gold" id="hNameGo">${esc(N.save)}</button><button class="btn gray" id="hNameNo">${esc(N.keep)}</button></div></div>`);
  $('hNameNo').onclick = () => ui.closeModal();
  $('hNameGo').onclick = () => { const r = nameStreet(st, $('hNameIn').value); if (!r.ok) { $('hNameWhy').textContent = (N.why || {})[r.why] || ''; return; } ui.closeModal(); ui.toast(r.name); };
}
// the player's name for a top street: cleaned, then everywhere the street shows
export function nameStreet(st, text) {
  if (!S().honor || !S().honor.st[st] || S().honor.st[st].step < 3) return { ok: false, why: 'step' };
  const r = SN.cleanName(st, text, WORDS); if (!r.ok) return r;
  SN.setName(st, r.name); G.save(); G.emit('change'); return r;
}

// ---------------------------------------------------------------- the Saturday clean-up, on the map
export function cleanup(map, st) {
  const r = HN.cleanupGo(st); if (!r.ok || !ready()) return r;
  const m = mapState(st), d = S().day, all = items(st);
  const carry = m.shown.map(id => all.find(q => q.id === id)).filter(q => q && bad(q) && q.id !== 'tb').slice(0, MR().carry);
  for (const q of carry) { m.gone[q.id] = d + MR().gone_days; m.shown = m.shown.filter(id => id !== q.id); }
  r.carried = carry.map(q => q.f);
  if (map && map.tempWalker && carry.length + r.helpers.length) {
    const spot = carry[0] || all.find(q => m.shown.includes(q.id)) || null, lot0 = G.lot((S().owned || []).find(id => { const l = G.lot(id); return l && l.street === st; }));
    const cx = spot ? spot.x : lot0 ? lot0.street_point[0] : 0, cy = spot ? spot.y : lot0 ? lot0.street_point[1] : 0;
    map.v.flyTo(cx, cy - 6, Math.max(map.v.z, 2.6), 500);
    const pool = linesFor(CL && CL.helping, st, CL), thanks = linesFor(CL && CL.thanks, st, CL);
    let at = 0.6;
    r.helpers.slice(0, 4).forEach((who, i) => {
      const q = carry[i % Math.max(1, carry.length)], w = map.tempWalker(who, (q ? q.x : cx) + (i % 2 ? -9 : 9), (q ? q.y : cy) + 2);
      const line = pool.length ? pool[(d + i) % pool.length] : null; if (line && i < 2) at += map.sayOnMap(w, fill(line, { street: SN.names(st).short }), at) + 0.4;
      w.until = map.t + 14;
    });
    if (r.helpers.length && thanks.length) { const w = map.walkers.find(x => x.temp && x.who === r.helpers[0]); if (w) { at += map.sayOnMap(w, fill(thanks[d % thanks.length], { street: SN.names(st).short }), at); w.until = map.t + at + 2; } }
  }
  return r;
}
// Moss's lines that may be said now: 'only' ones need their prop on the street, warm ones need warm weather
function linesFor(pool, st, src) {
  const only = (src && src.only) || {}, season = (src && src.season) || {}, warm = (G.D.map.season || G.seasonNow()) !== 'winter';
  const codes = new Set(items(st).filter(q => shown(st).includes(q.id)).map(q => q.code));
  return (pool || []).filter(x => (!only[x] || codes.has(only[x])) && (!season[x] || (season[x] === 'warm') === warm));
}
export const neighborLines = st => linesFor(NB && NB[String(S().honor.st[st] ? S().honor.st[st].step : 0)], st, NB);

// ---------------------------------------------------------------- neighbors talk about the street (strangers only: passers-by)
function chat(map, dt) {
  if (!ready() || !HN.on() || !S() || !S().honor || map.v.z < 1.6 || map.bubs.length || window.__freeze || G.S.energy <= 0 || (map.street && map.street.busy())) return;   // (not over a street scene)
  map._hnT = (map._hnT == null ? 12 : map._hnT) - dt; if (map._hnT > 0) return;
  const E = MR().chat_every; map._hnT = E[0] + Math.random() * (E[1] - E[0]);
  const v = map.v, [cx, cy] = v.sw ? v.sw(v.W / 2, v.H / 2) : [v.cx, v.cy];
  let best = null, bd = 90;
  for (const st of Object.keys(S().honor.st)) { if (!hasMine(st)) continue; const s = G.D.map.streets.find(z => z.name === st); if (!s) continue;
    const d = s.y1 === s.y2 ? (cx >= Math.min(s.x1, s.x2) && cx <= Math.max(s.x1, s.x2) ? Math.abs(cy - s.y1) : 1e9) : (cy >= Math.min(s.y1, s.y2) && cy <= Math.max(s.y1, s.y2) ? Math.abs(cx - s.x1) : 1e9);
    if (d < bd) { bd = d; best = st; } }
  if (!best) return;
  const pool = neighborLines(best); if (!pool.length) return;
  const line = pool[Math.floor(Math.random() * pool.length)], wk = map.nearWalk(cx - 20 + Math.random() * 40, cy); if (!wk) return;
  const p = map.tempWalker('walker_' + (1 + Math.floor(Math.random() * 8)), wk.x, wk.y, true); p.a = Math.max(wk.a, wk.x - 30); p.b = Math.min(wk.b, wk.x + 30);
  p.until = map.t + map.sayOnMap(p, line, 0.6) + 2; p.street = best;
}

// ---------------------------------------------------------------- onto the map
export function install(MapView) {
  const P = MapView.prototype; if (P.__honor) return; P.__honor = true;
  const away = () => false;   // every neighborhood has its own ground and props now (ground.js loads the one on screen)
  const shelter = P.drawShelter; P.drawShelter = function (ctx) { const r = shelter.call(this, ctx); if (away()) return r; try { GR.drawProps(ctx, this.t || 0, shownBoxes()); drawProps(ctx, this.t || 0); } catch (e) { console.error(e); } return r; };
  // step 2b: the ground overlays (fix/ground.js) go onto the map picture before it draws; a named street gets the gold label after
  const named = st => !!(S() && (S().streetNames || {})[st]);
  const houses = st => G.D.map.lots.some(l => l.street === st && (l.kind === 'house' || l.kind === 'apartment'));
  const openOf = s => !houses(s.name) || LVL.streetOpen(s.name);
  const textOf = s => { const shown = s.label || s.name; return shown; };   // (no level on it: a tap on the sign says it. Basil)
  const draw = P.draw; P.draw = function () { if (away()) return draw.call(this); try { GR.before(shownBoxes()); } catch (e) { console.error(e); } const r = draw.call(this); try { GR.drawLabels(this, named, textOf, openOf); } catch (e) { console.error(e); } return r; };
  const tap = P.tap; P.tap = function (x, y) { const st = away() ? null : labelHit(this, x, y); if (st && HN.on()) { openPage(this, st); return; } return tap.call(this, x, y); };
  const update = P.update; P.update = function (dt) { lastMap = this; const r = update.call(this, dt); if (away()) return r; try { chat(this, dt); } catch (e) { console.error(e); } return r; };
  load(); GR.load();
}
