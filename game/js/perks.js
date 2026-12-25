// A house's hidden bonus (Basil, 2026-12-24; notes/tenants/BUILD.md part 2). About 2 houses in 5 have one, fixed by the lot's id. Nothing shows before you buy;
// then a small card turns over. A few are only found when you do that part of the house (parts below). Numbers and words: data/perks.json; art: assets/sprites/perks.
//   S.perk = { at: { lot: { k: which one, day: found, card: 1 while its card hasn't been shown } }, next: the next morning an old one can be found, step: { lot: day of its last apples } }
// Nothing does anything before numbers.from_day, so a new game's first two weeks are as they were. The opening's houses never have one.
import { S } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as FX from './fix/fixup.js';
import * as P from './fix/parts.js';
import * as N1 from './newcomers.js';
import * as uk from './uikit.js';
import { SP } from './sprites.js';

let N = null, T = {}, ART = null;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const st = () => S.perk || (S.perk = { at: {}, next: S.day + N.old_save_first_days, step: {} });
const rnd = (id, n) => P.hash('perk:' + id, n);

// ---------------------------------------------------------------- which one
let OPENING = null;
function opening(id) {      // the houses a game starts with or around: none of them has one
  if (!OPENING) { const g = G.D.game, o = ((FX.rules() || {}).honor || {}).open || {}, s = g.start || {}; OPENING = new Set([...Object.values(g.story_lots || {}), ...(s.owned || []), ...(s.sale || []), ...(s.today || []), ...(o.then || []), ...Object.keys(o.price || {}), o.house, o.today]); }
  return OPENING.has(id);
}
export function kinds(id) {   // the ones this house could have
  const l = G.lot(id); if (!l) return []; const fresh = l.hood === 'cedarvale' && !l.start, flat = l.type === 'apartment';
  return Object.keys(N.weight).filter(k => N.weight[k] > 0 && !(fresh && N.never_new.includes(k)) && !(flat && N.never_apartment.includes(k)));
}
function pick(id, not = []) {
  const K = kinds(id).filter(k => !not.includes(k)); let r = rnd(id, 2) * K.reduce((a, k) => a + N.weight[k], 0);
  for (const k of K) { r -= N.weight[k]; if (r <= 0) return k; } return K[K.length - 1] || null;
}
export function of(id) {      // what's hidden there, or null (found or not)
  if (!N || !S || !id) return null; const a = S.perk && S.perk.at[id]; if (a) return a.k;
  if (!FX.isHouse(id) || opening(id) || rnd(id, 1) >= N.share) return null;
  return pick(id, FX.realHome(id) ? N.never_real : []);      // (nothing made up about Kelly's people's homes)
}
export const known = id => (N && S && S.perk && S.perk.at[id] ? S.perk.at[id].k : null);
export const words = k => T[k] || { name: k, line: [''], page: '' };
const lineFor = (id, k) => { const L = [].concat(words(k).line || ''); return L[Math.floor(rnd(id, 3) * L.length)] || ''; };
export const on = (id, kind) => (N && S && S.day >= N.from_day && known(id) === kind && G.owned(id) ? N.does[kind] || 0 : 0);

// ---------------------------------------------------------------- finding it
function find(id) { const k = of(id); if (!k || known(id)) return null; st().at[id] = { k, day: S.day, card: 1 }; return k; }
const partOf = k => N.parts[k] || null, ready = id => { const k = of(id), p = k && partOf(k), r = p && FX.rec(id); return !!k && !known(id) && (!p || !!(r && r.by && r.by[p])); };
export function bought(id) { if (ready(id)) { find(id); G.save(); } }
function done(id, part) { if (!N || !S || !G.owned(id)) return; const k = of(id); if (k && !known(id) && partOf(k) === part) find(id); }
const fill = (s, id) => String(s || '').replace(/\{name\}/g, words(known(id)).name).replace(/\{address\}/g, G.lot(id).address);
function morning(d, news) {
  if (!N) return; const s = st();
  // a home you've had built, or a house from before there were any: one a morning at most
  const wait = S.owned.filter(ready), built = wait.find(id => S.cv && S.cv.built && S.cv.built[id]), id = built || (d >= s.next ? wait[0] : null);
  if (id) { find(id); if (!built) s.next = d + N.old_save_every_days; s.n = (s.n || 0) + 1; s.front = { id, day: d, v: s.n - 1 + Math.floor(rnd('v', S.seed || 1) * 3) }; }
  if (d < N.from_day) return; texts(d);
  for (const h of S.owned) {
    const k = known(h); if (!k) continue; const age = d - s.at[h].day;
    if (k === 'swing' && age > 0 && age % 7 === 0) for (const t of G.tenantsIn(h)) G.addPts(t, on(h, k));
    if (k === 'apple' && G.seasonNow() !== 'winter' && S.step.length < 3 && d - ((s.step = s.step || {})[h] || s.at[h].day) >= on(h, k)) { s.step[h] = d; S.step.push({ who: null, item: T.apples_name, line: G.lot(h).address, energy: N.apple_energy, day: d }); }
  }
}
// a repair that doesn't come up there: never the winter ones in a warm house, no mice with a cat about, and the plumbing holds more often than not
function skip(id, type) {
  if (on(id, 'warm') && N.winter.includes(type)) return true; if (on(id, 'cat') && N.vermin.includes(type)) return true;
  const w = on(id, 'water'); return !!w && N.plumbing.includes(type) && P.hash('water:' + id, S.day) >= w;
}
const worth = id => { const k = known(id), d = ((S.honor || {}).since || {})[id]; return k && on(id, k) && d != null && S.day - d >= N.sale_after_days ? N.sale[k] || 0 : 0; };      // (only once you've had it a while: no quick flips)
// a while after moving in (or after it's found) somebody texts about it: ordinary tenants only, never a protected or main person, never where children live. Each text once per house
const plain = id => { const p = G.tdef(id) || {}, h = S.tenants[id].hh && N1.hhDef(S.tenants[id].hh); return !!h && !h.legend && !h.kids && !h.clean && !h.friend && !p.minor && !p.child && !G.realOf(id) && !F.isMinor(id) && !F.isProtected(id) && !F.isProtected(h.id) && !(p.age > 0 && p.age < 18); };
export function texts(d) {
  const s = st(); s.said = s.said || {}; if (d - (s.text || 0) < N.tenant_text_gap_days) return null;
  for (const h of S.owned) {
    const k = known(h), L = (k && words(k).tenant) || [], n = s.said[h] || 0, ts = G.tenantsIn(h); if (n >= L.length || !ts.length || !ts.every(plain) || d - s.at[h].day < N.tenant_text_after_days) continue;
    const t = ts[Math.floor(rnd(h, 7 + n) * ts.length)]; if (d - (S.tenants[t].since || 0) < N.tenant_text_after_days) continue;
    s.said[h] = n + 1; s.text = d; G.dynText(t, 'perk', [L[(n + Math.floor(rnd(h, 5) * L.length)) % L.length]], [], 'midday'); return t;
  }
  return null;
}
// the paper: a bonus found in a house you've had a while is the top story, unless something bigger is (then it waits a day or two)
function front() {
  const f = N && S && S.perk && S.perk.front, L = T.found || []; if (!f || !L.length || !G.owned(f.id) || S.day - f.day > 3 || (f.shown != null && f.shown !== S.day)) return null;
  f.shown = S.day; const w = L[f.v % L.length]; return { head: w.head, story: fill(w.sub, f.id), lot: f.id };
}
// who lived there, on the marker: a tap on it says, and so does the house's page
export const famous = id => { const L = T.famous_people || [], p = L[Math.floor(rnd(id, 4) * L.length)]; return p ? `${p.who}, ${p.known_for}` : ''; };
function tap(H, x, y) { if (kindIn(H) !== 'famous') return false; const at = spots(H, 'famous').at, [w, h] = sz('marker'); if (!at || x < at.x - 5 || x > at.x + w + 5 || y < at.y - h - 5 || y > at.y + 5) return false; uk.sfx('pop'); H.ui.toast(famous(H.lotId), '', null, 4200); return true; }

// ---------------------------------------------------------------- what you see. Each picture gets a clear spot once per house: never on a door, a path or furniture; no spot, no picture
const fr = n => ART && ART.frames[n], sz = n => (fr(n) ? fr(n).slice(2) : [0, 0]);
function put(ctx, n, x, y, flip) { const f = fr(n); if (!f) return; if (!flip) return ctx.drawImage(ART.img, f[0], f[1], f[2], f[3], Math.round(x), Math.round(y), f[2], f[3]); ctx.save(); ctx.translate(Math.round(x) + f[2], Math.round(y)); ctx.scale(-1, 1); ctx.drawImage(ART.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); ctx.restore(); }
const inBox = (ctx, x, y, w, h, f) => { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); f(); ctx.restore(); };
const turn = (H, n, fps) => (uk.still() ? 0 : Math.floor(H.t * fps) % n);
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const BATH = /bath|shower|toilet/i, living = H => H.rooms.filter(r => r.face && !BATH.test(r.id)).sort((a, b) => b.w * b.h - a.w * a.h);
function taken(H) {
  const L = H.keepZones(); for (const it of H.plan.items) if (it.layer !== 'floor' && !(it.mess && it.layer === 'wall')) L.push([it.x, it.y, it.x + (it.w || 12), it.y + (it.h || 12)]);
  for (const f of H.plan.front) L.push([f.x - 9, H.bottom - 26, f.x + 9, H.wh]); if (H.bitThermo) L.push([H.bitThermo.x - 6, H.bitThermo.y - 8, H.bitThermo.x + 6, H.bitThermo.y + 8]);
  for (const h of H.bitHoles || []) L.push([h.x - 4, h.y - 5, h.x + 4, h.y]);
  return L;
}
// a w by h picture flat on a back wall, `up` px from the wall's top (or standing at its foot): the clear spot nearest the middle of the first room that has one
function onWall(H, rooms, w, h, up) {
  const L = taken(H);
  for (const r of rooms) {
    const y = up != null ? r.y + up : r.y + r.face - h + 1, mid = r.x + (r.w - w) / 2;
    for (let d = 0; d < r.w / 2 - w / 2 - 2; d += 2) for (const x of [mid - d, mid + d]) { const b = [Math.round(x), y, Math.round(x) + w, y + h]; if (!L.some(q => hit([b[0] - 1, b[1], b[2] + 1, b[3]], q))) return { x: b[0], y, r }; }
  }
  return null;
}
// a w wide spot on the lawn, clear of every path; beside: as near a front path as it goes
function onLawn(H, w, beside) {
  const xs = H.plan.front.map(f => f.x).sort((a, b) => a - b), gaps = []; let a = 3; for (const x of xs) { gaps.push([a, x - 10]); a = x + 10; } gaps.push([a, H.ww - 3]);
  const ok = gaps.filter(g => g[1] - g[0] >= w); if (!ok.length) return null; const g = ok.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0];
  if (!beside) return Math.round(g[0] + (g[1] - g[0] - w) / 2); return xs.includes(g[0] - 10) ? g[0] : g[1] - w;
}
const YT = 5;      // the front wall's thickness (houseview.js T)
function spots(H, k) {
  if (H._pk && H._pk.plan === H.plan && H._pk.k === k && H._pk.n === H.plan.items.length) return H._pk;
  const o = H._pk = { plan: H.plan, k, n: H.plan.items.length }, y0 = H.bottom + YT, one = n => sz(n + '_0');
  if (k === 'light') o.win = H.plan.items.filter(i => i.k === 'window' && i.room);
  if (k === 'bones') { const r = living(H)[0], L = taken(H); if (r) { o.r = r; o.posts = [r.x + 1, r.x + r.w - sz('oak_post')[0] - 1].filter(x => !L.some(q => hit([x, r.y, x + 5, r.y + r.face], q))); } }
  if (k === 'water') o.at = H.plan.items.filter(i => /^shower|tub/.test(i.k) && i.room).slice(0, 1).map(i => ({ x: i.k === 'bathtub' ? i.x + 10 : i.x + 4, y: i.k === 'bathtub' ? i.room.y + 6 : i.y + 6, s: i.sort + 0.1 }))[0];
  if (k === 'warm') o.at = onWall(H, living(H), ...one('radiator'));
  if (k === 'closets') o.at = onWall(H, living(H).sort((a, b) => /bed/.test(b.id) - /bed/.test(a.id)), ...sz('closet'));
  if (k === 'switch') o.at = onWall(H, living(H).sort((a, b) => /kit/.test(a.id) - /kit/.test(b.id)), ...one('switches'), 11);
  if (k === 'knob') o.at = H.plan.front.slice(0, 1).map(f => ({ x: f.x1 - 1, y: H.bottom - 7 }))[0];      // the front door's own
  if (k === 'hardwood') { const laid = (S.fix && S.fix[H.lotId]) || {}; o.rooms = H.rooms.filter(r => !BATH.test(r.id) && /wood|carpet/.test(r.floor || 'floor_wood') && !(laid[r.id] && laid[r.id].floor)); }
  const lawn = { apple: ['apple_tree_summer', 38], swing: ['swing_0', 30], cat: ['porch_cat_0', 13, 1], famous: ['marker', 20, 1], quiet: ['birdbath_0', 28] }[k];
  if (lawn) { const s = sz(lawn[0]), x = s[0] ? onLawn(H, s[0], lawn[2]) : null; if (x != null) o.at = { x, y: y0 + lawn[1] }; }
  if (k === 'walls') { o.runs = []; let a = 12; for (const f of H.plan.front.slice().sort((p, q) => p.x - q.x)) { o.runs.push([a, f.x - 10]); a = f.x + 10; } o.runs.push([a, 12 + H.plan.w]); }
  return o;
}
const kindIn = H => (ART && H.lotId && !H.home && S && G.owned(H.lotId) ? known(H.lotId) : null);
// by day, when it's bright or at least only cloudy; it goes with the sun
export const sun = night => { if (night) return 0; const w = G.weatherToday(), h = G.hour(); return (w === 'clear' || w === 'wind' ? 1 : w === 'overcast' ? 0.45 : 0) * Math.max(0, Math.min(1, (19 - h) / 3)); };
function floor(H, ctx) {
  if (kindIn(H) !== 'hardwood' || !fr('hardwood')) return; const o = spots(H, 'hardwood'), [w, h] = sz('hardwood'), tile = (x, y, W2, H2) => inBox(ctx, x, y, W2, H2, () => { for (let b = y; b < y + H2; b += h) for (let a = x; a < x + W2; a += w) put(ctx, 'hardwood', a, b); });
  for (const r of o.rooms) tile(r.x, r.y + r.face, r.w, r.h - r.face);
  for (const d of H.doors) if (d.v ? o.rooms.includes(d.L) : o.rooms.includes(d.Lo)) d.v ? tile(d.x, d.y0, YT, d.y1 - d.y0) : tile(d.x0, d.y, 16, YT);
}
function draw(H, ctx, when, night) {
  const k = kindIn(H); if (!k) return; const o = spots(H, k), at = o.at;
  if (when === 'back') {
    if (k === 'bones' && o.r) { const r = o.r, [w] = sz('oak_beam'); inBox(ctx, r.x, r.y, r.w, r.face, () => { for (let x = r.x; x < r.x + r.w; x += w) put(ctx, 'oak_beam', x, r.y); for (const x of o.posts) put(ctx, 'oak_post', x, r.y + r.face - sz('oak_post')[1]); }); }
    return;
  }
  if (k === 'light') {
    const a = sun(night); if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; const [w, h] = sz('sunbeam');
    for (const it of o.win) { const r = it.room, L = it.x + 11 > r.x + r.w / 2, x = L ? it.x + 21 - w : it.x + 1, y = it.y + 17;
      inBox(ctx, r.x, r.y, r.w, r.h, () => { put(ctx, 'sunbeam', x, y, L); ctx.globalAlpha = a * 0.6; put(ctx, 'sunbeam', x, y, L); ctx.globalAlpha = a; if (!uk.still()) for (let i = 0; i < 3; i++) { const p = (H.t * 0.05 + i / 3 + it.x * 0.07) % 1; put(ctx, 'mote_' + (i % 2), x + w * (0.3 + 0.4 * ((i * 0.37 + Math.sin(H.t * 0.4 + i) * 0.08) % 1)), y + h * (0.85 - p * 0.7)); } }); }
    { const [uw, uh] = sz('sunbeam_up'); for (const g of H.plan.glass || []) { const x = g.x + ((g.w || 12) - uw) / 2, r = H.roomAt(g.x + (g.w || 12) / 2, H.bottom - 4); if (r && !r.out) inBox(ctx, r.x, r.y, r.w, r.h, () => put(ctx, 'sunbeam_up', x, H.bottom - uh)); } }
    ctx.restore();
  }
  if (k === 'closets' && at) put(ctx, 'closet', at.x, at.y);
  if (k === 'warm' && at) put(ctx, 'radiator_' + (G.seasonNow() === 'winter' ? turn(H, 2, 2) : 0), at.x, at.y);
  if (k === 'switch' && at) put(ctx, 'switches_' + (Math.floor(H.t / 5) % 2 && !uk.still() ? 1 : 0), at.x, at.y);
}
// out of a window: only where there was glass, so curtains stay in front
const masks = {};
function view(H, ctx, it, night) {
  if (kindIn(H) !== 'view' || !SP.house) return; const n = it.style ? 'curtain_rod_window_' + it.style : 'window', v = night || G.hour() >= 19.5 ? 'view_night' : 'view_day', key = n + v, f = SP.house.frames[n], g = fr(v); if (!f || !g) return;
  if (!masks[key]) {
    const c = masks[key] = document.createElement('canvas'); c.width = f[2]; c.height = f[3]; const x = c.getContext('2d'), w0 = SP.house.frames.window, dx = (f[2] - w0[2]) / 2, dy = (f[3] - w0[3]) / 2;
    x.drawImage(SP.house.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); const d = x.getImageData(0, 0, f[2], f[3]), q = d.data; for (let i = 0; i < q.length; i += 4) if (!(q[i + 3] && q[i + 2] > 170 && q[i + 2] > q[i] + 18 && q[i + 1] > q[i])) q[i + 3] = 0; x.putImageData(d, 0, 0);
    x.globalCompositeOperation = 'source-in'; x.drawImage(ART.img, g[0], g[1], g[2], g[3], Math.round(dx + (w0[2] - g[2]) / 2), Math.round(dy + (w0[3] - g[3]) / 2), g[2], g[3]);
  }
  ctx.drawImage(masks[key], it.style ? it.x - 2 : it.x, it.style ? it.y - 2 : it.y);
}
// outside, just after the front wall, so everybody out there walks in front of it; the shower head goes over its shower
function yard(H, ctx, items) {
  const k = kindIn(H); if (!k) return; const o = spots(H, k), at = o.at, add = (n, y) => { if (at && fr(n)) items.push({ y: y != null ? y : H.bottom + YT - 0.3, f: () => put(ctx, n, at.x, y != null ? at.y : at.y - sz(n)[1]) }); };
  if (k === 'walls' && fr('stone')) items.push({ y: H.bottom + YT - 0.3, f: () => { const [w, h] = sz('stone'); for (const [a, b] of o.runs) if (b > a) inBox(ctx, a, H.bottom + YT, b - a, h, () => { for (let x = a; x < b; x += w) put(ctx, 'stone', x, H.bottom + YT); }); } });
  if (k === 'apple') { const s = G.seasonNow(); add('apple_tree_' + s); if (s === 'fall' && at) items.push({ y: H.bottom + YT - 0.2, f: () => { put(ctx, 'apple', at.x + 3, at.y - 2); put(ctx, 'apple', at.x + sz('apple_tree_fall')[0] - 8, at.y - 1); } }); }
  if (k === 'swing') add('swing_' + [0, 1, 0, 2][turn(H, 4, 1.4)]);
  if (k === 'cat') add(!uk.still() && Math.floor(H.t / 9) % 4 === 3 ? 'porch_cat_up' : 'porch_cat_' + turn(H, 2, 0.8));
  if (k === 'famous') add('marker'); if (k === 'quiet') add('birdbath_' + [0, 0, 1, 0, 2][turn(H, 5, 1.6)]);
  if (k === 'water' && at) add('shower_big_' + (Math.floor(H.t * 6) % 24 > 2 || uk.still() ? 0 : Math.floor(H.t * 6) % 24), at.s);
  if (k === 'knob' && at) add('knob_' + (Math.floor(H.t * 5) % 20 > 2 || uk.still() ? 0 : Math.floor(H.t * 5) % 20), H.bottom + YT - 0.2);
}
export const seen = H => { const k = kindIn(H); return k ? { k, o: spots(H, k) } : null; };      // (for the test page)

// ---------------------------------------------------------------- the card, and its one line on the house's page
const pic = (k, scale) => { const f = fr(k); if (!f) return ''; return `<i class="pk-pic" style="width:${f[2] * scale}px;height:${f[3] * scale}px;background:url(assets/sprites/${ART.image}) -${f[0] * scale}px -${f[1] * scale}px / ${ART.img.width * scale}px auto"></i>`; };
export function showCard(ui, id) {
  const k = known(id); if (!k) return; delete S.perk.at[id].card; G.save(); const w = words(k);
  ui.modal(`<div class="pk-turn" id="pkTurn"><div class="pk-in"><div class="pk-face pk-back">${pic('card_back', 3)}</div>
    <div class="pk-face pk-front"><div class="sub">${esc(G.lot(id).address)}</div>${pic('icon_' + k, 3)}<div class="name">${esc(w.name)}</div><div class="pk-say">${esc(lineFor(id, k))}</div></div></div></div>
    <button class="btn green wide" id="pkOk">${esc(T.ok)}</button>`);
  const o = $('overlay'), m = o.querySelector('.modal'), c = $('pkTurn'); m.classList.add('pk-modal');
  const over = () => { if (c.classList.contains('on')) return; c.classList.add('on'); uk.sfx('flip'); setTimeout(() => uk.sfx('pop'), uk.still() ? 0 : 260); };
  $('pkOk').onclick = e => { e.stopPropagation(); ui.closeModal(); if (ui.houseId === id && ui.screen === 'house') ui.renderHousePanel(); };
  c.onclick = over; if (uk.still()) over(); else setTimeout(over, 650);
}
// only over the plain picture of that house: never over a game, a card, the moving scenes or somebody talking. Tries again for as long as you're there
let timer = null;
function soon(ui, id, ms) {
  clearTimeout(timer); timer = null; const a = S && S.perk && S.perk.at[id]; if (!a || !a.card) return;
  timer = setTimeout(() => {
    timer = null;
    if (ui.screen !== 'house' || ui.atHome || ui.houseId !== id || !G.owned(id)) return;
    const b = $('houseTop').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(b.height, 300) / 2), clear = e && e.closest('#houseTop') && !e.closest('.stamp') && $('overlay').classList.contains('hidden') && !ui.chat && !ui.sleeping && !ui.holdingBuy && !(ui.house.decorating && ui.house.decorating()) && !ui.house.people.some(p => p.state === 'held');
    if (clear) showCard(ui, id); else soon(ui, id, 700);
  }, ms);
}
export function install(UI) {
  const Q = UI.prototype, buy = Q.doBuy, open = Q.openHouse, render = Q.renderHousePanel, sort = Q.sortSheet;
  Q.doBuy = function (id) { const had = G.owned(id), r = buy.apply(this, arguments); if (N && !had && G.owned(id)) { bought(id); soon(this, id, uk.still() ? 1700 : 2400); } return r; };
  Q.openHouse = function (id) { const r = open.apply(this, arguments); if (N) soon(this, id, 1200); return r; };
  Q.renderHousePanel = function () { const r = render.apply(this, arguments), a = N && S.perk && S.perk.at[this.houseId]; if (a && a.card && !timer) soon(this, this.houseId, 900); return r; };
  Q.sortSheet = function () {
    const r = sort.apply(this, arguments), id = this.houseId, a = N && S.perk && S.perk.at[id]; if (!a || a.card || this.atHome || !G.owned(id)) return r;
    const el = $('housePanel'), big = el.querySelector('.smain .sbig'), w = words(a.k); if (!big || el.querySelector('.pk-line')) return r;
    big.insertAdjacentHTML('beforebegin', `<div class="pk-line">${pic('icon_' + a.k, 1)}<span class="t"><b>${esc(w.name)}.</b> ${esc(w.page)}${a.k === 'famous' ? `<br>${esc(famous(id))}.` : ''}</span></div>`);
    const sell = el.querySelector('.hsell'); if (sell && worth(id) && T.sell) sell.insertAdjacentHTML('beforeend', `<div class="sub pk-sell">${esc(fill(T.sell, id))}</div>`);
    return r;
  };
}
export async function init() {
  const j = await fetch('data/perks.json').then(r => (r.ok ? r.json() : null)).catch(() => null); if (!j) return; N = j.numbers; T = j.words;
  const f0 = G.MILES.front; G.MILES.front = () => (f0 && f0()) || front();
  Object.assign(G.PERK, { on, done, worth, skip, tap, draw, yard, view, floor }); G.mornings.push(morning); G.onReset.push(() => { st(); });
  try { const a = await fetch('assets/sprites/perks.json').then(r => (r.ok ? r.json() : null)); if (a) { a.image = a.image || 'perks.png'; a.img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'assets/sprites/' + a.image; }); ART = a; } } catch (e) { ART = null; }
}
export const numbers = () => N;
