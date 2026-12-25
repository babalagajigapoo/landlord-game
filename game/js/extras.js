// Extras (Wilder, 2026-12-24; notes/extras/BUILD.md): twelve things you can add to a house you own. You see every one, people use them, and somebody
// wants one. Numbers (Patty) and words (Juniper): data/extras.json; art (Poppy): assets/sprites/extras.png + extras.json, colored boxes for anything not drawn yet.
//   S.extras = { lots: { lot: { have: { pool: { day, rent, paid, worth } }, at: { pool: first spot }, job: { k, from, done, rent, paid, worth }, card: k (its card hasn't been shown) } },
//                got: { who: the one they wanted, and got }, first: { lot: { k, day } }, veg: { lot: day of the last one } }
// Nothing is saved before the first order, and a house with none looks exactly as it did. The backyard is ABOVE the house in the house view: houseview.js makes
// room for it with deep(lot) (this.OY), draws with G.EXTRA.draw / yard, and everything else here is put on HouseView by install().
import { S, D } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as FU from './furnish.js';
import * as FX from './fix/fixup.js';
import * as P from './fix/parts.js';
import * as SL from './fix/sell.js';
import * as LV from './levels.js';
import * as N1 from './newcomers.js';
import * as BITS from './bits.js';
import * as PERKS from './perks.js';
import * as uk from './uikit.js';
import { planFor } from './houseview.js';
import { isHome } from './decorate.js';
import { SP, drawKit } from './sprites.js';

let J = null, N = null, T = {}, I = {}, ART = null;
const $ = id => document.getElementById(id), INK = '#2b2340';
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US'), W = (k, o = {}) => String(T[k] || '').replace(/\{(\w+)\}/g, (m, x) => (x in o ? o[x] : m));
const hash = (s, n = 0) => P.hash('extra:' + s, n), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const KEYS = () => Object.keys(I);
const peek = l => (S && S.extras && S.extras.lots[l]) || null;
const all = () => { const e = S.extras || (S.extras = {}); e.lots = e.lots || {}; e.got = e.got || {}; e.first = e.first || {}; e.veg = e.veg || {}; return e; };
const rec = l => { const e = all(), r = e.lots[l] || (e.lots[l] = {}); r.have = r.have || {}; r.at = r.at || {}; return r; };
export const has = (l, k) => !!(peek(l) && (peek(l).have || {})[k]);
export const jobAt = l => (peek(l) || {}).job || null;
const mine = l => Object.keys((peek(l) || {}).have || {}).filter(k => I[k]);

// ---------------------------------------------------------------- who
const phils = l => G.tenantsIn(l).some(t => /^lg_phil(_|$)/.test(t));
// Kelly's people, and every house with children: only calm things there, no neighbors in the tub, no Gus, no bubble
export const calmLot = l => G.tenantsIn(l).some(t => G.realOf(t) || F.isProtected(t) || F.isMinor(t) || (G.tdef(t) || {}).minor || (G.tdef(t) || {}).child) || F.protectedLot(l) || F.cleanLot(l);
const hhOf = t => (S.tenants[t] || {}).hh || null, key = t => hhOf(t) || t;
const plain = t => { const p = G.tdef(t) || {}, h = hhOf(t) && N1.hhDef(hhOf(t)); return !G.realOf(t) && !F.isMinor(t) && !F.isProtected(t) && !p.minor && !p.child && !(p.age > 0 && p.age < 18) && (h ? !h.legend && !h.kids && !h.clean && !h.friend && !F.isProtected(h.id) : !!J.wants.own[t]); };

// ---------------------------------------------------------------- what fits where
export function spotsOf(id) {   // yard spots by how wide the house is; none where there's no yard of your own
  const l = G.lot(id); if (!l || l.type === 'apartment' || l.style === 'condo') return 0; let w = 0; try { w = planFor(id).plan.w + 14; } catch (e) { return 0; }
  return w >= 274 ? 4 : w >= 200 ? 3 : 2;
}
export const fits = (id, k) => { const l = G.lot(id); if (k === 'attic') return l.type !== 'trailer' && l.type !== 'apartment' && l.style !== 'condo'; if (k === 'deck' || I[k].where === 'yard') return spotsOf(id) > 0; return true; };
const used = id => { const r = peek(id), L = mine(id).concat(r && r.job ? [r.job.k] : []); return L.reduce((a, k) => a + I[k].takes, 0); };
export const left = id => spotsOf(id) - used(id);
// one-spot things fill the yard from the right, two-spot things from the left, so the room that's left is always together
function place(id, k) {
  const n = spotsOf(id), w = I[k].takes, r = rec(id), full = new Set(); if (!w) return; for (const q in r.at) for (let i = 0; i < I[q].takes; i++) full.add(r.at[q] + i);
  const ok = i => { for (let j = 0; j < w; j++) if (full.has(i + j)) return false; return true; }, L = []; for (let i = 0; i + w <= n; i++) if (ok(i)) L.push(i); r.at[k] = w > 1 ? L[0] : L[L.length - 1];
}

// ---------------------------------------------------------------- money (Patty's: worked out once, when it's ordered, and kept with it)
const good = id => { const l = G.lot(id); return P.goodRent(l) * P.street(l, 'rent'); };
export function quote(id, k) {
  const x = N.items[k], rent = Math.max(2, Math.round(x.rent_share * good(id))), full = rent * x.weeks_back, round = v => (v < 500 ? Math.round(v / 5) * 5 : Math.round(v / 50) * 50), ph = phils(id), base = round(full);
  return { rent, price: ph ? round(base * N.phil_lives_there.price_k) : base, worth: Math.round((ph ? round(base * N.phil_lives_there.price_k) : base) * x.value_share), days: ph ? N.phil_lives_there.days : x.days, energy: ph ? N.phil_lives_there.energy : N.rules.energy, quiet: ph };
}
const worth = id => { const r = peek(id); return r && r.have && N ? mine(id).reduce((a, k) => a + (r.have[k].worth || 0), 0) : 0; };
const rentAll = id => { const r = peek(id); return r && r.have && N ? mine(id).reduce((a, k) => a + (r.have[k].rent || 0), 0) : 0; };
// it's on the house, not in the lease: the first rent day after it's done whoever pays the rent there pays it too. Somebody who moved in after it was built has it in the rent they agreed to
function rentOn(t) {
  const st = S.tenants[t], l = st && st.house, r = l && N && peek(l); if (!r || !r.have || !G.owned(l)) return 0; const L = G.tenantsIn(l).filter(x => (G.tdef(x) || {}).rent_day), w = x => (G.tdef(x) || {}).rent || 0;
  if (L.sort((a, b) => w(b) - w(a))[0] !== t) return 0; const h = hhOf(t) && N1.hhDef(hhOf(t)), set = h && F.PM.fixedRent && F.PM.fixedRent(h, S.flags);
  return mine(l).reduce((a, k) => a + (set || r.have[k].day > (st.since || 0) ? r.have[k].rent || 0 : 0), 0);
}
const apps = id => { const L = N ? mine(id) : []; return L.length ? Math.min(N.rules.apps_all_together_most, L.reduce((a, k) => a * N.items[k].apps_k, 1)) : 1; };

// ---------------------------------------------------------------- buying one
export const opens = () => Math.min(...KEYS().map(k => N.items[k].level));
export const open = id => !!(N && S && G.owned(id) && FX.isHouse(id) && id !== (D.game.story_lots || {}).grandma && LV.level() >= opens() && !((S.honor || {}).open && (S.honor || {}).open.step && S.honor.open.step !== 'done'));
export function why(id, k) {   // why you can't have it right now ('' when you can)
  const x = N.items[k], r = peek(id), q = quote(id, k);
  if (!fits(id, k)) return W(k === 'attic' ? 'why_never' : 'why_yard');
  if (LV.level() < x.level) return W('why_level', { n: x.level });
  if (r && r.job) return W('why_busy');
  if (I[k].takes > left(id)) return W(left(id) === 1 ? 'why_two' : 'why_room');
  if (SL.squatIn(id)) return W('why_squat'); if (SL.selling(id)) return W('why_sale');
  if (S.cash < q.price) return W('why_cash', { money: money(Math.ceil(q.price - S.cash)) });
  if (S.energy < q.energy) return W('why_energy');
  return '';
}
export function order(id, k) {
  if (!open(id) || has(id, k) || why(id, k)) return null; const q = quote(id, k), r = rec(id);
  if (q.energy && !G.spendEnergy(q.energy)) return null; G.addCash(-q.price); place(id, k);
  r.job = { k, from: S.day, done: S.day + q.days, rent: q.rent, paid: q.price, worth: q.worth }; if (q.quiet) r.job.quiet = 1;
  G.save(); G.emit('change'); return r.job;
}
function finish(id, d, news) {
  const r = rec(id), b = r.job; r.job = null; r.have[b.k] = { day: d, rent: b.rent, paid: b.paid, worth: b.worth }; r.card = b.k; if (I[b.k].takes && r.at[b.k] == null) place(id, b.k);
  for (const t of wishers(id)) if (wants(t) === b.k && !all().got[key(t)]) { glad(t, b.k, N.rules.hearts_wanted); all().first[id] = { k: b.k, day: d }; }
  if (news) news.push({ t: 'fix', lot: id, text: W('news', { name: I[b.k].name, address: G.lot(id).address }) });
}
// the ones who wanted it like you for it: once, for the whole household
function glad(t, k, pts) { all().got[key(t)] = k; const l = S.tenants[t].house; for (const x of G.tenantsIn(l)) if (key(x) === key(t) && plain(x)) G.addPts(x, pts); }
function morning(d, news) {
  if (!N || !S || !S.extras) return; const e = all();
  for (const id of Object.keys(e.lots)) {
    const r = e.lots[id]; if (r.job && r.job.done <= d) finish(id, d, news); if (!G.owned(id)) continue;
    for (const t of wishers(id)) { const w = wants(t); if (w && has(id, w) && !e.got[key(t)] && r.have[w].day < d) glad(t, w, 4); }      // it was there before they were
    // the greenhouse: now and then there's a huge one on your step
    const g = r.have && r.have.greenhouse; if (g && !N.veg_season_off.includes(G.seasonNow()) && d - Math.max(g.day, e.veg[id] || 0) >= N.greenhouse_step_gift.every_days && G.tenantsIn(id).length && S.step.length < 3 && !S.step.some(x => x.item === T.veg_name)) { e.veg[id] = d; S.step.push({ who: null, item: T.veg_name, line: W('veg_line', { address: G.lot(id).address }), energy: 0, day: d }); }
  }
}

// ---------------------------------------------------------------- the one they'd love: decided by who they are, never written down anywhere you can read it
const wishers = id => G.tenantsIn(id).filter((t, i, L) => plain(t) && L.findIndex(x => key(x) === key(t)) === i);
export function wants(t) {
  if (!J || !plain(t)) return null; const l = S.tenants[t].house, Q = J.wants, own = Q.own[t]; if (own) return !l || fits(l, own) ? own : null;
  const pts = {}, add = (k, n) => { pts[k] = (pts[k] || 0) + n; }, L = Object.keys(S.tenants).filter(x => S.tenants[x].house === l && key(x) === key(t));
  for (const x of L) {
    const p = FU.personOf(x, D, S), J2 = (F.PM.PM.jobs || {})[p.jobId] || {}, qs = [].concat(p.quirks || []).map(q => q.id || q), hobby = String((p.parts || {}).hobby || ''), job = String(p.job || '').toLowerCase();
    for (const k in Q.why) { const y = Q.why[k], n = Q.points, any = (a, b) => (a || []).some(v => (b || []).includes(v));
      if ((y.packs || []).includes(p.pack)) add(k, n.pack); if (any(y.quirks, qs)) add(k, n.quirk); if ((y.jobs || []).includes(p.jobId) || (y.job_text && new RegExp(y.job_text).test(job))) add(k, n.job);
      if (any(y.tags, J2.tags)) add(k, n.tag); for (const v of y.traits || []) if ((p.traits || []).includes(v)) add(k, n.trait); if (y.hobby && new RegExp(y.hobby, 'i').test(hobby)) add(k, n.hobby); }
  }
  const best = Object.keys(pts).filter(k => I[k] && pts[k] >= Q.least && (!l || fits(l, k))).sort((a, b) => pts[b] - pts[a] || hash(key(t) + a) - hash(key(t) + b))[0]; return best || null;
}
// the one somebody here is wishing for out loud today (well, not out loud), or null
export function wishToday(id) {
  if (!N || calmLot(id) || !open(id) || jobAt(id)) return null;
  for (const t of wishers(id)) { const k = wants(t); if (k && !has(id, k) && LV.level() >= N.items[k].level && I[k].takes <= left(id) && hash(id + key(t), S.day) < 1 / J.wants.one_day_in) return { t, k }; } return null;
}

// ---------------------------------------------------------------- the ground: how much room it needs above the house, the back door, and what stands where. y from the top of the fence
const FOOT = 52, FLOOR = 66, ROOF = 72, HEAD = 14;      // where things stand, where people walk, the edge of the roof, and grass over the fence
const showing = l => { const r = peek(l), L = mine(l).slice(); if (r && r.job && !r.job.quiet) L.push(r.job.k); return L; };
function deep(l) { if (!N || !l || isHome(l)) return 0; const L = showing(l); return L.some(k => I[k].where === 'yard' || I[k].where === 'back') ? HEAD + ROOF - 6 : L.some(k => I[k].where === 'roof') ? 16 : 0; }
function ground(H) {      // after the plan is in place, before the walking map (houseview.js buildGrid)
  const l = H.lotId, p = H.plan, d = H.OY - 18, Y = H.xy = { plan: p, lot: l, deep: d, things: [], x0: 12 - 7, w: p.w + 14, top: H.OY - 12 - ROOF, yard: d > 16 }; Y.x1 = Y.x0 + Y.w; Y.foot = Y.top + FOOT; Y.floor = Y.top + FLOOR; Y.roof = Y.top + ROOF;
  if (H.home || !d) return; const r = peek(l), n = spotsOf(l), sw = n ? Y.w / n : 0, days = k => S.day - r.have[k].day;
  for (const k of showing(l)) { const b = !(r.have || {})[k], i = r.at[k] || 0, w = I[k].takes; Y.things.push({ k, build: b, part: b ? (S.day - r.job.from + 1) / Math.max(1, r.job.done - r.job.from) : 1, age: b ? 0 : days(k), x: Math.round(Y.x0 + (i + w / 2) * sw), w: Math.round(w * sw) }); }
}
function roofline(H, Y) {      // the strip of roof: the attic window, then the panels, both clear of the door
  const at = Y.things.find(t => t.k === 'attic'), so = Y.things.find(t => t.k === 'solar'), dx = H.xDoor ? H.xDoor.x : null, clear = (a, b) => dx == null || b < dx - 12 || a > dx + 12;
  if (at) at.x = [.3, .7, .2, .8, .5, .4, .6].map(f => Math.round(Y.x0 + Y.w * f)).find(x => clear(x - 17, x + 17)) || Math.round(Y.x0 + Y.w * .3);
  if (so) { so.xs = []; const any = () => { for (let x = Y.x0 + 5; x + 20 < Y.x1 - 4; x++) if (!(at && x < at.x + 17 && x + 20 > at.x - 17)) return [x]; return []; }; const most = Math.round(Y.w / 40) + 1; for (let x = Y.x0 + 5; x + 20 < Y.x1 - 4; x += 22) if (clear(x, x + 20) && !(at && x < at.x + 18 && x + 20 > at.x - 18)) so.xs.push(x); if (!so.xs.length) so.xs = any(); if (so.xs.length > most) { const s = Math.floor((so.xs.length - most) / 2); so.xs = so.xs.slice(at && at.x < Y.x0 + Y.w / 2 ? -most : s, at && at.x < Y.x0 + Y.w / 2 ? undefined : s + most); } }
}
// an ordinary back door, once there's something out back: in the back wall of one of the top rooms, where nothing stands. A picture in the way comes down
function backDoor(H, Y, no = []) {
  const y = H.OY, bath = r => /bath|shower|toilet/i.test(r.id), walkover = i => i.layer === 'floor' && /^(rug|p_stairflight|p_doormat)/.test(i.k), meet = (i, z) => i.x < z[2] && i.x + (i.w || 12) > z[0] && i.y < z[3] && i.y + (i.h || 12) > z[1]; let best = null;
  const zones = (x, leaf, r) => [[x - 10, r.y - 1, x + 10, r.y + r.face + 12], [leaf === 'l' ? x - 17 : x - 10, r.y, leaf === 'r' ? x + 15 : x + 10, r.y + r.face]];      // (the same as houseview.js keepZones)
  const must = i => !/lamp|shelf|picture/.test(i.k) && ((i.layer === 'solid' && /^p_/.test(i.k) && !/radiator|bottles/.test(i.k)) || /bed|stove|oven|fridge|sink|toilet|shower|tub|couch|sofa|^tv|table/.test(i.k) || H.spots.some(s => s.item === i && s.use !== 'window' && !/idle|back/.test(s.use)));
  const spare = i => H.plan.items.some(o => o !== i && o.k === i.k && o.room !== i.room);      // there's another one like it (two kitchens)
  // something they need (a bed, the stove) isn't taken away: it's slid along the wall, with what's on it, if there's room
  const inZ = (q, Z) => Z.some(z => q[0] < z[2] && q[2] > z[0] && q[1] < z[3] && q[3] > z[1]), shift = (i, r, Z, off, push) => { let got = null; for (let dx = -r.w; dx < r.w; dx++) { const x = i.x + dx; if (!dx || x < r.x || x + i.w > r.x + r.w) continue; const q = [x, i.y, x + i.w, i.y + i.h]; if (inZ(q, Z) || inZ(q, H.keepZones())) continue; let c = 40 + Math.abs(dx); const hit = [];
      for (const o of H.plan.items) { if (o === i || (o.on && (o.on === i.uid || o.on === i.on)) || o.layer === 'floor' || o.mess || (off.includes(o) && !must(o)) || !(o.layer === 'solid' || (o.k !== 'window' && o.y + o.h > i.y + 4))) continue; const m = push.find(p => p[0] === o); if (!meet(m ? { x: o.x + m[1], y: o.y, w: o.w, h: o.h } : o, q)) continue; if (must(o)) { c = 9e9; break; } c += 30 + (o.w || 12); hit.push(o); }
      if (c < 9e9 && (!got || c < got.c)) got = { c, dx, hit }; } return got; };
  // a window goes along the wall to the nearest clear spot (Rook 2026-12-24: they used to vanish)
  const slide = (i, r, Z, off) => { for (let n = 1; n < r.w; n++) for (const dx of [n, -n]) { const x = i.x + dx; if (x < r.x + 3 || x + i.w > r.x + r.w - 3) continue; const q = [x - 2, i.y, x + i.w + 2, i.y + i.h]; if (inZ(q, Z)) continue;
    if (!H.plan.items.some(o => o !== i && !(o.on != null && o.on === i.uid) && !(off.includes(o) && !must(o)) && o.layer !== 'floor' && !o.mess && meet(o, q))) return { c: 14 + n * .3, dx, hit: [] }; } return null; };
  const big = i => i.layer === 'solid' && !i.on && !i.mess && /wardrobe|dresser|bookshelf|fridge/.test(i.k);
  for (const r of H.rooms) { if (Math.abs(r.y - y) > 1 || !r.face) continue; const L = H.plan.items.filter(i => (i.room === r || (i.x < r.x + r.w && i.x + (i.w || 12) > r.x && i.y < r.y + r.face + 14)) && !walkover(i)), base = (bath(r) ? 700 : 0) + (/kit|hall|liv|main|din/.test(r.id) ? 0 : 6);
    for (let x = r.x + 11; x <= r.x + r.w - 11; x++) if (!no.some(n => Math.abs(n - x) < 7)) for (const leaf of ['r', 'l', 'none']) {
      if ((leaf === 'l' && x - 17 < r.x) || (leaf === 'r' && x + 15 > r.x + r.w)) continue; const Z = zones(x, leaf, r), off = L.filter(i => Z.some(q => meet(i, q))); const low = [x - 12, r.y + r.face + 12, x + 12, r.y + r.face + 22], push = [], more = []; let c = base + (leaf === 'none' ? 8 : 0) + Math.abs(x - (r.x + r.w / 2)) * .05; for (const i of L) if (i.layer === 'solid' && !off.includes(i) && meet(i, low)) c += 45;
      for (const i of off) if (must(i) && !i.on) { const g = c < 5000 ? shift(i, r, Z, off, push) : null; if (g && /bed/.test(i.k) && L.some(o => /nightstand/.test(o.k) && !off.includes(o) && !g.hit.includes(o))) c += 200; if (!g) c += spare(i) && i.layer === 'solid' ? 300 : /fridge|sink|couch|table/.test(i.k) ? 1500 : 9000; else { push.push([i, g.dx]); c += g.c; for (const o of g.hit) if (!off.includes(o)) more.push(o); } }
      for (const i of off) if (!must(i) && c < 5000 && (i.k === 'window' || big(i))) { const g = i.k === 'window' ? slide(i, r, Z, off) : shift(i, r, Z, off, push); if (g && g.c < 110 && !(i.k !== 'window' && H.plan.items.some(o => o.k === 'window' && !off.includes(o) && meet(o, [i.x + g.dx, i.y, i.x + g.dx + i.w, i.y + i.h]))) && !g.hit.some(o => big(o) || o.k === 'window')) { push.push([i, g.dx]); c += g.c; for (const o of g.hit) if (!off.includes(o)) more.push(o); } }
      for (const i of off) if (push.some(p => p[0] === i || i.on === p[0].uid)) continue; else c += must(i) ? (i.on ? 9000 : 0) : i.mess || i.layer === 'floor' ? 2 : i.layer === 'wall' ? (i.k === 'window' ? 160 : 12) : i.on ? 5 : (/wardrobe|fridge/.test(i.k) ? 160 : /dresser|bookshelf/.test(i.k) ? 110 : 40) + (i.w || 12) * 2;
      for (const d of H.doors) if (d.v && (d.L === r || d.R === r) && Math.abs(d.x + 2 - x) < 16 && d.y0 < r.y + r.face + 14) c += 30;
      if (!best || c < best.c) best = { c, x, r, leaf, push, off: off.concat(more).filter(i => !push.some(p => p[0] === i || (i.on && i.on === p[0].uid))) }; } }
  H.xWhy = best;
  H.xDoor = null; if (!best || best.c >= 9000) return false; const { x, r, leaf, off, push } = best; for (const [i, dx] of push) for (const o of H.plan.items) if (o === i || (o.on != null && o.on === i.uid)) { o.x += dx; for (const s of H.spots) if (s.item === o) s.x += dx; }
  H.plan.items = H.plan.items.filter(i => !off.includes(i)); H.spots = H.spots.filter(s => !s.item || !off.includes(s.item));
  const out = { id: 'yard', x: Y.x0, y: Y.top, w: Y.w, h: ROOF, face: 0, out: true, yard: true, floor: r.floor }, d = { v: false, x, y: y - 5, U: out, Lo: r, x0: x - 8, x1: x + 8, leaf, back: true };
  H.doors.push(d); H.hGaps.push({ y: y - 5, x0: d.x0, x1: d.x1 }); H.xDoor = d; H.xYard = out; H.byRoom.yard = out; return true;
}
export const see = H => H.xy;      // (the test page)

// ---------------------------------------------------------------- pictures. Poppy's sheet says where the parts go (place), where people sit (seats) and what glows (glow)
const fr = n => (ART && ART.frames[n]) || null, SEQ = {};
function seq(n) { if (SEQ[n]) return SEQ[n]; const a = ART && ART.anims && ART.anims[n]; if (a) return (SEQ[n] = a.frames); const L = []; for (let i = 0; fr(n + '_' + i); i++) L.push(n + '_' + i); return (SEQ[n] = L.length ? L : fr(n) ? [n] : []); }
function an(n, t, fps) { const L = seq(n); if (!L.length) return null; const a = (ART.anims || {})[n], i = uk.still() ? 0 : Math.floor(t * (fps || (a && a.fps) || 3)); return L[a && a.loop === false ? Math.min(i, L.length - 1) : ((i % L.length) + L.length) % L.length]; }
function put(c, n, x, y, flip, part) { const f = fr(n); if (!f) return false; x = Math.round(x); y = Math.round(y); if (!flip) c.drawImage(ART.img, f[0], f[1], f[2], f[3], x, y, f[2], f[3]); else { c.save(); c.translate(x + f[2], y); c.scale(-1, 1); c.drawImage(ART.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); c.restore(); } return true; }
const R = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), w, h); };
// a colored box where there's no picture yet
const BOX = { firepit: [56, 34, '#8f867a'], hottub: [46, 26, '#c08850'], greenhouse: [54, 48, '#a8dce0'], screen: [56, 46, '#f0ece0'], garage: [56, 50, '#b9b0a4'], pool: [112, 34, '#5a9ede'], guest: [112, 52, '#e6c890'], attic: [32, 24, '#c0a070'], solar: [20, 9, '#3a5a90'], charger: [12, 26, '#d8d8e0'], smart: [10, 10, '#304050'], deck: [16, 18, '#c08850'] };
const BASE = { firepit: 'x_firepit_off', hottub: 'x_hottub_back', greenhouse: 'x_greenhouse_0', pool: 'x_pool_0', screen: 'x_screen_off', garage: 'x_garage_0', smart: 'x_smart_0' }, baseOf = k => BASE[k] || 'x_' + k;
const size = (k, n) => { const f = fr(n || baseOf(k)); return f ? [f[2], f[3]] : BOX[k]; };
// a picture standing on its spot: the middle of its bottom row at (x, y) (foot: rows that hang below that). Returns its top left corner
function stand(c, k, n, x, y) { const [w, h] = size(k, n), low = ((ART && ART.foot) || {})[n] || 0, a = [Math.round(x - w / 2), Math.round(y - h + low)]; if (c && !put(c, n, a[0], a[1])) { R(c, a[0], a[1], w, h, INK); R(c, a[0] + 1, a[1] + 1, w - 2, h - 2, BOX[k][2]); } return a; }
// a part that goes over another picture: a is that one's top left corner
const over = (c, n, a, t, fps) => { const f = an(n, t || 0, fps); if (!f) return false; const p = (ART.place || {})[n] || (ART.place || {})[f] || { x: 0, y: 0 }; put(c, f, a[0] + p.x, a[1] + p.y); for (const [x, y] of p.also || []) put(c, f, a[0] + x, a[1] + y); return true; };
const nightNow = () => S.energy <= 0, late = () => nightNow() || G.hour() >= 18.5, winter = () => G.seasonNow() === 'winter';
const SEATS = { firepit: [[8, 31], [48, 31], [24, 8], [33, 8]], hottub: [[9, 10], [18, 8], [28, 8], [37, 10]], pool: [[20, 19], [38, 22], [56, 18], [30, 23]] };      // (pool: where the water comes up to)
const seat = (H, t, i) => { const L = ((ART && ART.seats) || {})[t.k] || SEATS[t.k], s = L[i % L.length], [w, h] = size(t.k); return [Math.round(t.x - w / 2) + s[0], H.xy.foot - h + s[1]]; };
const live = H => (H.xy && H.xy.plan === H.plan && H.xy.things.length ? H.xy : null), thing = (H, k) => { const Y = live(H); return Y && Y.things.find(t => t.k === k && !t.build); };

// ---------------------------------------------------------------- drawing: the fence and the deck lie under everything (houseview.js calls this just before the roof)
const strip = (c, n, x0, x1, y, h) => { const f = fr(n); if (!f) return false; for (let x = x0; x < x1; x += f[2]) { const w = Math.min(f[2], x1 - x), hh = Math.min(h || f[3], f[3]); c.drawImage(ART.img, f[0], f[1], w, hh, x, y, w, hh); } return true; };
function draw(H, c, night) {
  const Y = live(H); if (!Y || !Y.yard) return; const y = Y.top, snow = winter();
  if (!strip(c, 'x_fence', Y.x0, Y.x1, y)) { R(c, Y.x0, y, Y.w, 14, INK); R(c, Y.x0, y + 1, Y.w, 12, '#d8b078'); } for (const x of [Y.x0 - 2, Y.x1 - 2]) { put(c, 'x_fence_post', x, y - 1); if (snow) put(c, 'x_fence_post_snow', x, y - 1); } if (snow) strip(c, 'x_fence_snow', Y.x0, Y.x1, y);
  strip(c, 'x_grass_' + G.seasonNow(), Y.x0 + 2, Y.x1 - 2, y + 11);
  const dk = Y.things.find(t => t.k === 'deck'), tub = Y.things.find(t => t.k === 'hottub'); if (!dk) return; const n = dk.build ? 'x_deck_build_0' : 'x_deck', tile = (x0, x1, y0, h) => { if (!strip(c, n, x0, x1, y0, h)) R(c, x0, y0, x1 - x0, h, '#c89058'); if (snow && !dk.build) strip(c, 'x_deck_snow', x0, x1, y0, h); };
  if (tub && !tub.build && !dk.build) { tile(tub.x - 32, tub.x + 32, Y.foot - 14, 16); R(c, tub.x - 33, Y.foot - 15, 66, 1, INK); R(c, tub.x - 33, Y.foot - 15, 1, 17, INK); R(c, tub.x + 32, Y.foot - 15, 1, 17, INK); } tile(Y.x0, Y.x1, Y.foot + 2, 18);
}
// everything that stands: sorted in with the people
function yard(H, c, items) {
  if (H.home) return step(H, c, items); if (!N || !H.lotId) return; const l = H.lotId, Y = live(H), t = H.t, snow = winter(); front(H, c, items); smart(H, c, items); if (!Y) return; const low = Y.foot - 48, cm = calmLot(l);
  const add = (y, f) => items.push({ y, f: () => { c.save(); c.beginPath(); c.rect(-300, -300, 3000, Y.roof + 300); c.clip(); f(); c.restore(); } });
  if (H.xDoor) { const D = H.xDoor, x0 = D.x0 - 2, w = D.x1 - D.x0 + 4, y0 = H.OY; items.push({ y: -8.9e3, f: () => { R(c, x0, y0 - 12, w, 8, INK); R(c, x0, y0 - 11, w, 6, H.plan.roof || '#c8433a'); for (let x = 12 - 3; x < x0 + w; x += 8) if (x >= x0) R(c, x, y0 - 11, 1, 6, 'rgba(0,0,0,.25)'); } }); }
  for (const q of Y.things) {
    const k = q.k, x = q.x, on = !q.build && lit(H, k), a = stand(null, k, baseOf(k), x, Y.foot); if (I[k].where === 'roof') { roof(H, c, items, q); continue; }
    if (k === 'deck') { q.build ? crew(H, c, add, Y.x0 + Y.w * .3) : chairs(H, c, add); continue; } if (I[k].where !== 'yard') continue;
    if (q.build) { const L = seq(`x_${k}_build`), n = L[q.part > .5 ? L.length - 1 : 0] || `x_${k}_build_0`; add(low, () => stand(c, k, n, x, Y.foot)); crew(H, c, add, x - 22); continue; }
    if (k === 'firepit') { add(low, () => { stand(c, k, on ? an('x_firepit', t) : 'x_firepit_off', x, Y.foot); if (on) over(c, 'x_firepit_sparks', a, t); else if (snow) over(c, 'x_firepit_snow', a); }); continue; }
    if (k === 'greenhouse') { const v = Math.min(3, veg(l, q)), n = `x_greenhouse_${on ? 'lit_' : ''}${v}`; add(low, () => { stand(c, k, n, x, Y.foot); if (snow) { const z = v === 3 ? 'x_greenhouse_snow_3' : 'x_greenhouse_snow'; put(c, z, a[0], a[1] + size(k, baseOf(k))[1] - size(k, z)[1]); } }); continue; }
    if (k === 'garage') { const v = Math.min(3, Math.floor(q.age / 7)), n = cm ? 'x_garage_shut' : `x_garage_${on ? 'lit_' : ''}${v}`; add(low, () => { const o = stand(c, k, n, x, Y.foot); if (snow) put(c, v === 3 && !cm ? 'x_garage_snow_3' : 'x_garage_snow', o[0], o[1]); }); continue; }
    if (k === 'hottub') {
      add(low, () => { stand(c, k, on ? 'x_hottub_back_lit' : 'x_hottub_back', x, Y.foot); if (on) over(c, 'x_hottub_bub', a, t); if (snow) over(c, 'x_hottub_snow', a); });
      for (const g of H.xTub || []) { const s = seat(H, q, g.i); add(low + 1 + s[1] / 1000, () => { const n1 = (t * .5 + g.i * .37) % 1.6 < .1 && fr(g.n + '_blink') ? g.n + '_blink' : g.n, f = fr(n1); if (!f) return; const up = Math.min(1, (t - g.t) / .45, g.off ? (g.off - t) / .45 : 1); if (up <= 0) return; c.beginPath(); c.rect(s[0] - 20, s[1] - 60, 40, 60); c.clip(); put(c, n1, s[0] - f[2] / 2, s[1] - f[3] * up); }); }
      add(Y.foot - 1, () => { over(c, 'x_hottub_front', a); if (snow) over(c, 'x_hottub_front_snow', a); if (on || snow) over(c, 'x_hottub_steam', a, t); }); continue; }
    if (k === 'pool') { pool(H, c, add, q, a); continue; } if (k === 'screen') { screen(H, c, add, q, a, on); continue; } if (k === 'guest') guest(H, c, add, q, a, on);
  }
  for (const p of H.people) { const b = p.xb, m = p.xMallow;
    if (b && b.hold && p.state === 'wait') add(p.y + .8, () => { const f = fr(b.hold); if (f) put(c, b.hold, p.dir === 'left' ? p.x - 3 - f[2] : p.x + 3, p.y - 14, p.dir === 'left'); });
    if (b && b.ring) add(p.y + .7, () => { const f = an('x_pool_ring', t), z = f && fr(f); if (z) put(c, f, p.x - z[2] / 2, b.clip - 2); });
    if (m && p.state !== 'held') { if (t > m.until) p.xMallow = null; else add(p.y + .9, () => { const n = an('x_mallow_on', t - m.t), z = n && fr(n); if (z) put(c, n, p.x - z[2] / 2, p.y - 21 - ((b && b.sit) || 0) - (p.hz || 0)); }); } }
}
const lived = H => G.tenantsIn(H.lotId).length > 0, raining = () => /rain|storm|sleet/.test(G.weatherToday() || '');
const lit = (H, k) => { if (k === 'firepit') return !!H.xFire || (late() && lived(H) && !raining()); if (k === 'hottub') return !!(H.xTub && H.xTub.length) || nightNow() || H.people.some(p => p.xb && p.xb.k === 'hottub'); if (k === 'screen') return !!H.xMovie; if (k === 'guest') return late() && (lived(H) || !calmLot(H.lotId)); return late() && lived(H); };
const veg = (l, q) => { const m = N.greenhouse_step_gift.every_days, n = Math.min(q.age, S.day - (((S.extras || {}).veg || {})[l] || 0)); return Math.floor(clamp(n, 0, m) / m * 3.99); };      // small, big, too big, through the roof; then it's on your step and starts over
// a crew's there by day: a guy, looking at it
function crew(H, c, add, x) { if (late() || G.hour() < 7.5 || !seq('x_guy').length) return; const y = H.xy.foot + 12; add(y, () => { const n = an('x_guy', H.t % 6 < 4.4 ? 0 : H.t), f = fr(n); R(c, x - 5, y, 11, 1, 'rgba(43,35,64,.25)'); put(c, n, x - f[2] / 2, y - f[3] + 2); }); }
export const chairAt = H => { const Y = H.xy, d = H.xDoor ? H.xDoor.x : -99, at = Y.things.find(t => t.k === 'attic'), ax = at ? at.x : -99, L = []; for (const f of [.12, .32, .5, .68, .88, .22, .78, .41, .59]) { const x = Math.round(Y.x0 + Y.w * f); if (Math.abs(x - d) > 20 && Math.abs(x - ax) > 25 && L.every(q => Math.abs(q - x) > 19) && x > Y.x0 + 12 && x < Y.x1 - 12) L.push(x); if (L.length === 3) break; } return L.sort((a, b) => a - b); };
function chairs(H, c, add) { const Y = H.xy, y = Y.foot + 10, L = seq('x_deck_chair'); chairAt(H).forEach((x, i) => add(y, () => { const n = L[i % Math.max(1, L.length)], f = n && fr(n); if (f) put(c, n, x - f[2] / 2, y - f[3] + 1); })); for (const x of [Y.x0 + 5, Y.x1 - 5]) add(y + .2, () => { const n = late() && lived(H) ? 'x_deck_lantern_lit' : 'x_deck_lantern', f = fr(n); if (f) put(c, n, x - f[2] / 2, y - f[3] + 2); }); }
function pool(H, c, add, q, a) {
  const Y = H.xy, cold = winter(), d = H.xDuck; add(Y.foot - 48, () => stand(c, 'pool', cold ? 'x_pool_winter' : an(late() ? 'x_pool_lit' : 'x_pool', H.t) || 'x_pool_0', q.x, Y.foot));
  if (d && !cold) add(d.y, () => { const f = d.sit ? 'x_pool_duck_stand' : d.float ? an('x_pool_float', H.t) : (H.t % 9) > 8 ? an('x_pool_duck_quack', H.t) : an('x_pool_duck', H.t), z = f && fr(f); if (z) put(c, f, d.x - z[2] / 2, d.y - (d.hop || 0) - z[3] + 1, !d.float && d.dir > 0); });
}
function screen(H, c, add, q, a, on) {
  const Y = H.xy, M = H.xMovie; add(Y.foot - 48, () => { stand(c, 'screen', on ? an('x_screen_on', H.t) || 'x_screen_off' : 'x_screen_off', q.x, Y.foot); if (winter()) over(c, 'x_screen_snow', a); }); if (!M) return; const pj = fr('x_screen_projector'), px = clamp(q.x + 21, Y.x0 + 9, Y.x1 - 9); if (pj) add(Y.foot + 7, () => put(c, 'x_screen_projector', px - pj[2] / 2, Y.foot + 7 - pj[3]));
  for (const g of M.crowd) { const y = Y.floor + 3 + (g.tall ? 1.5 : 0), bob = g.x !== g.to && Math.floor(H.t * 7) % 2 ? 1 : 0, L = seq('x_screen_crowd'), f = g.tall ? 'x_screen_tall' : L[g.i % Math.max(1, L.length)], z = f && fr(f); if (z) add(y, () => put(c, f, g.x - z[2] / 2, y - z[3] + 1 - bob)); }
}
// Gus: an arm, some legs, a hat. Never all of them
function guest(H, c, add, q, a, on) {
  const Y = H.xy, gus = !calmLot(H.lotId), t = H.t % 52, day = !nightNow();
  add(Y.foot - 48, () => { stand(c, 'guest', 'x_guest', q.x, Y.foot); if (on) { over(c, 'x_guest_lit', a); over(c, 'x_guest_lit_door', a); } if (winter()) over(c, 'x_guest_snow', a); if (!gus) return; if (t > 4 && t < 11) over(c, 'x_guest_arm', a, H.t); else if (t > 40 && t < 48) over(c, 'x_guest_mug', a); if (day && t > 15 && t < 25 && !winter() && !raining()) over(c, 'x_guest_legs', a, H.t); });
  if (gus && day && t > 28 && t < 38) { const x = Y.x0 + 2 + (t - 28) / 10 * (Y.w - 18), y = Y.top - 4 + (Math.floor(t * 4) % 2); add(Y.top - 1, () => { c.beginPath(); c.rect(Y.x0, Y.top - 30, Y.w, 31); c.clip(); put(c, 'x_guest_hat', x, y); }); }
}
// the attic window's own little roof takes the color of the house's
const TINT = {}; function tinted(n, col) { const k = n + col; if (TINT[k]) return TINT[k]; const f = fr(n), v = document.createElement('canvas'); v.width = f[2]; v.height = f[3]; const x = v.getContext('2d'); x.drawImage(ART.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); x.globalCompositeOperation = 'multiply'; x.fillStyle = col; x.fillRect(0, 0, f[2], f[3]); x.globalCompositeOperation = 'destination-in'; x.drawImage(ART.img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); return (TINT[k] = v); }
function roof(H, c, items, q) {
  const Y = H.xy, y = Y.roof + 9, t = H.t, snow = winter(); if (q.k === 'attic') { items.push({ y: H.OY - 5, f: () => {
    const a = stand(c, 'attic', q.build ? 'x_attic_build_0' : 'x_attic', q.x, y); if (q.build) return; if (fr('x_attic_roof')) c.drawImage(tinted('x_attic_roof', H.plan.roof || '#c8433a'), a[0], a[1]); const on = late() && lived(H); if (on) over(c, 'x_attic_lit', a);
    if (on && !calmLot(H.lotId) && H.people.some(o => !o.pet && !o.hidden)) { const i = Math.floor(t / 22) % 4; if (i < 3) over(c, 'x_attic_' + ['jacks', 'dance', 'desk'][(i + Math.floor(hash(H.lotId, S.day) * 3)) % 3], a, t); } if (snow) over(c, 'x_attic_snow', a); } }); return; }
  const n = q.build ? 'x_solar_build_0' : 'x_solar', [w, h] = size('solar', n), yy = y - h - 1; items.push({ y: H.OY - 5.5, f: () => { q.xs.slice(0, Math.ceil(q.xs.length * Math.min(1, q.part))).forEach(x => { if (!put(c, n, x, yy)) R(c, x, yy, w, h, BOX.solar[2]); if (!q.build && snow) put(c, 'x_solar_snow', x, yy); });
    if (q.build || nightNow() || raining() || snow) return; q.xs.forEach((x, i) => { if (hash(H.lotId + i, S.day) < .3) return; const b = an('x_solar_pigeon_' + Math.floor(hash(H.lotId + 'p' + i, S.day) * 4), t + i * 2), z = b && fr(b); if (z) put(c, b, x + (w - z[2]) / 2 + (i % 3) - 1, yy - z[3] + 4, i % 2 === 1); }); } });
}
// out front: the charger by the walk, and what's plugged into it. Clear of whatever else stands out there
export function chargerAt(H) {
  if (H._ch && H._ch.plan === H.plan && H._ch.day === S.day) return H._ch.x; const P0 = H.plan.front.map(f => f.x), no = P0.map(x => [x - 9, x + 9]).concat(H.lawnTaken0 ? H.lawnTaken0() : []); let best = null;
  for (let x = 4; x + 14 <= H.ww - 4; x++) for (const w of [52, 33, 14]) { if (x + w > H.ww - 3 || no.some(([a, b]) => x < b && x + w > a)) continue; const s = Math.abs(x - P0[0]) + (52 - w); if (!best || s < best.s) best = { s, x: x + 7, w }; }
  H._ch = { plan: H.plan, day: S.day, x: best && { x: best.x, room: best.w } }; return H._ch.x;
}
function front(H, c, items) {
  const r = peek(H.lotId), b = r && r.job && r.job.k === 'charger' && !r.job.quiet; if (!has(H.lotId, 'charger') && !b) return; const at = chargerAt(H); if (!at) return; const y = H.bottom + 5 + 11;
  items.push({ y: H.bottom + 5 - .3, f: () => { if (b) { const n = 'x_charger_build_0', f = fr(n); if (f) put(c, n, at.x - (at.room < 33 ? 24 : 6), y + 1 - f[3]); return; } const a = stand(c, 'charger', late() ? 'x_charger_lit' : 'x_charger', at.x, y + 1); if (winter()) over(c, 'x_charger_snow', a); if (calmLot(H.lotId)) return;
    const m = Math.min(at.room >= 52 ? 2 : at.room >= 33 ? 1 : 0, 1 + Math.floor((S.day - r.have.charger.day) / 5)); for (let i = m - 1; i >= 0; i--) { const n = an('x_charger_plug_' + (Math.floor(hash(H.lotId, 3) * 6) + S.day + i * 2 + (H.xPlug || 0)) % 6, H.t), f = n && fr(n); if (f) put(c, n, at.x + 4 + i * 19, y + 2 - f[3]); } } });
}
// inside: the little screen by the front door and the speaker on its shelf
function onWall(H, rooms, w, h, up0, bare) {
  const L = H.keepZones().concat(H.plan.items.filter(i => i.layer !== 'floor' && !i.mess && !/crack|mold/.test(i.k) && (!bare || i.layer === 'solid' || i.k === 'window')).map(i => [i.x, i.y, i.x + (i.w || 12), i.y + (i.h || 12)])), hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; { const s = PERKS.seen(H), a = s && s.o && s.o.at; if (a && a.y < H.bottom) L.push([a.x - 1, a.y - 1, a.x + 24, a.y + 27]); }
  for (const r of rooms) for (const up of [up0, up0 - 5, up0 + 5, 1]) { const mid = r.x + (r.w - w) / 2; for (let d = 0; d < r.w / 2 - w / 2 - 2; d += 2) for (const x of [Math.round(mid - d), Math.round(mid + d)]) if (!L.some(q => hit([x - 1, r.y + up, x + w + 1, r.y + up + h], q))) return { x, y: r.y + up, r }; } return bare ? null : onWall(H, rooms, w, h, up0, true);
}
export function smartAt(H) {
  if (H._sm && H._sm.plan === H.plan) return H._sm; const f = H.plan.front[0], L = H.rooms.filter(r => r.face && !/bath|toilet|shower/i.test(r.id)).sort((a, b) => (b === f.r) - (a === f.r)), s = size('smart', 'x_smart_0'), p = fr('x_smart_speaker_0') ? size('smart', 'x_smart_speaker_0') : [16, 12], o = H._sm = { plan: H.plan, a: null, b: null };
  o.a = onWall(H, L, s[0], s[1], 9); if (o.a) { const z = { k: '_', layer: 'none', x: o.a.x, y: o.a.y, w: s[0], h: s[1] }; H.plan.items.push(z); o.b = onWall(H, L.slice().reverse(), p[0], p[1], 8); H.plan.items = H.plan.items.filter(i => i !== z); } return o;
}
function smart(H, c, items) {
  const j = jobAt(H.lotId), b = j && j.k === 'smart' && !j.quiet; if (!b && !has(H.lotId, 'smart')) return; const o = smartAt(H), m = H.xSmart && H.t < H.xSmart.until ? H.xSmart : null, i = m ? (H.t < m.t + 1.2 ? 1 : 2) : 0;
  items.push({ y: -9e3, f: () => { if (o.a) put(c, b ? 'x_smart_build_0' : 'x_smart_' + i, o.a.x, o.a.y); if (o.b && !b) put(c, m ? an('x_smart_speaker', H.t) : 'x_smart_speaker_0', o.b.x, o.b.y); } });
}
// your own front step: the thing from the greenhouse, waiting for you
function step(H, c, items) { if (!S || !(S.step || []).some(x => x.item === T.veg_name) || !H.plan || !fr('x_veg')) return; const f = H.plan.front[0], z = fr('x_veg'); items.push({ y: H.bottom + 5 + 21, f: () => put(c, 'x_veg', f.x + 11, H.bottom + 5 + 22 - z[3]) }); }
function lights(H, out) {
  const Y = live(H); if (has(H.lotId, 'charger') && chargerAt(H)) out.push({ x: chargerAt(H).x, y: H.bottom - 4, r: 9, sy: 1, c: 'rgba(150,255,200,0.4)' }); if (!Y) return;
  for (const q of Y.things) { if (q.build || I[q.k].where === 'front' || q.k === 'smart' || !lit(H, q.k)) continue; const k = q.k, a = stand(null, k, baseOf(k), q.x, I[k].where === 'roof' ? Y.roof + 9 : Y.foot); if (k === 'deck') { for (const x of [Y.x0 + 5, Y.x1 - 5]) out.push({ x, y: Y.foot + 5, r: 14, sy: .8, c: 'rgba(255,214,120,0.5)' }); continue; } for (const g of ((ART && ART.glow) || {})[k] || []) if (typeof g[0] === 'number') out.push({ x: a[0] + g[0], y: a[1] + g[1], r: g[2], sy: g[3], c: g[4] }); }
}

// ---------------------------------------------------------------- somebody uses one. A scene is a little script (a generator): numbers wait, { go } walks there, { hop } jumps there
const atticX = H => { const q = H.xy.things.find(t => t.k === 'attic'); return q ? q.x : -99; };
const stripX = (H, x) => { const Y = H.xy, lo = Y.x0 + 6, hi = Y.x1 - 6, a = atticX(H); x = clamp(x, lo, hi); if (Math.abs(x - a) >= 23) return x; const l = a - 23, r = a + 23; return r > hi || (x < a && l >= lo) ? l : r; };      // (nobody stands behind the attic window)
const go = (x, y, speed) => ({ go: [x, y], speed }), line = (x, y, speed) => ({ line: [x, y], speed }), hop = (x, y, o = {}) => Object.assign({ hop: [x, y] }, o);
const pose = (s, k, dir) => { s.b.pose = k; if (dir) s.p.dir = dir; s.p.actT = 0; };
const still = s => { s.p.actT = 0; s.b.pose = 'back'; s.p.dir = 'up'; };
const out = (s, x) => go(stripX(s.H, x), s.H.xy.floor, 26);
const DEPTH = 2;      // how much of them is under water: shoes and shins. The clothes stay up where you can see them
const SCENES = {
  // he was here first. You wait your turn
  *pool(s) {
    const { H, p, b } = s, q = s.t, y = H.xy.foot, sp = () => seat(H, q, Math.floor(Math.random() * 4)), first = seat(H, q, 1 + Math.floor(Math.random() * 2)); yield out(s, first[0]); still(s); const D0 = H.xDuck;
    if (D0 && D0.float && !s.sure) { yield 8; pose(s, 'idle', 'down'); yield 2.4; return; }      // he's lying down. He might be a while
    if (D0 && !D0.float) { yield 5 + Math.random() * 3; if (Math.random() < .3 && !s.sure) { pose(s, 'idle', 'down'); yield 2.2; return; } D0.rim = H.t + 40; for (let i = 0; i < 24 && !D0.sit; i++) yield .5; }
    yield line(first[0], y + 1, 22); yield hop(first[0], first[1] + DEPTH, { clip: first[1] }); wet(H, p.x, first[1]); b.ring = true; pose(s, 'idle', 'down'); yield 3;
    for (let i = 0; i < 3 && !b.hurry; i++) { const z = sp(); yield line(z[0], z[1] + DEPTH, 9); pose(s, i === 1 ? 'talk' : 'idle', 'down'); yield 3 + Math.random() * 2; }
    b.ring = false; const x = p.x; yield hop(x, y + 2, { wet: 1 }); if (D0) D0.rim = 0; yield line(stripX(H, x), H.xy.floor, 16); pose(s, 'idle', 'down'); b.drip = H.t + 8; yield 1.4;
  },
  // it seats four
  *hottub(s) {
    const { H, p, b } = s, q = s.t, y = H.xy.foot, taken = () => new Set((H.xTub || []).map(g => g.i).concat(H.people.filter(o => o.xb && o.xb.i != null).map(o => o.xb.i))), free = () => [2, 1, 3, 0].filter(i => !taken().has(i)); yield out(s, q.x); still(s); yield .8;
    if (!free().length) { yield 3.5; pose(s, 'idle', 'down'); yield 2; return; }      // full. It isn't even their tub
    const i = free()[0], z = seat(H, q, i); b.i = i; yield line(z[0], y + 1, 20); yield hop(z[0], z[1] + DEPTH, { clip: z[1] }); wet(H, z[0], z[1]); pose(s, 'idle', 'down'); yield 4;
    if (!s.calm) for (let n = 0; n < 3 && !b.hurry; n++) { neighbor(H, free()[0]); yield 4.5 + Math.random() * 2; }
    if (s.calm) yield 6; b.pose = 'talk'; yield 3; pose(s, 'idle', 'down'); yield 3; b.i = null; yield hop(z[0], y + 2, { wet: 1 }); yield line(stripX(H, z[0]), H.xy.floor, 16); b.drip = H.t + 8; for (const g of H.xTub || []) if (!g.off) g.off = H.t + 14 + g.i * 3; pose(s, 'idle', 'down'); yield 1.2;
  },
  // all day
  *deck(s) {
    const { H, p } = s, C = chairAt(H), y = H.xy.foot + 10; if (s.calm || C.length < 2) { yield out(s, s.x || C[0] || H.xDoor.x); pose(s, 'idle', 'down'); yield 6; still(s); yield 6; pose(s, 'idle', 'down'); yield 4; return; }
    let at = Math.floor(Math.random() * C.length); for (let i = 0; i < 5 && !s.b.hurry; i++) { yield out(s, C[at]); if (i === 3) { pose(s, 'idle', 'down'); yield 2.5; } else { yield line(C[at], y, 18); s.b.sit = 3; pose(s, 'seat', 'down'); yield 2.6 + Math.random() * 1.5; s.b.sit = 0; yield line(C[at], H.xy.floor, 20); } pose(s, 'stand', C[(at + 1) % C.length] > p.x ? 'right' : 'left'); yield 1.1; at = (at + 1) % C.length; }
    pose(s, 'idle', 'down'); yield 2;
  },
  // guarding it
  *firepit(s) {
    const { H, p, b } = s, q = s.t, g = [seat(H, q, 0)[0] - 1, H.xy.foot + 3], m = seat(H, q, 1), mid = q.x; H.xFire = (H.xFire || 0) + 1; s.end.push(() => { H.xFire = Math.max(0, (H.xFire || 1) - 1); });
    if (s.calm) { yield out(s, mid - 26); still(s); yield 7; pose(s, 'stand', 'right'); yield 5; return; }
    if (s.mate) { yield out(s, m[0]); yield line(m[0], H.xy.foot + 1, 16); b.sit = 5; pose(s, 'seat', 'down'); for (let i = 0; i < 60 && !p.xMallow && !b.hurry; i++) yield .5; yield 5; b.sit = 0; yield line(stripX(H, m[0]), H.xy.floor, 18); return; }
    yield out(s, g[0]); yield line(g[0], g[1], 18); const side = 'right'; pose(s, 'stand', side); yield 2.5; pose(s, 'crouch', side); yield 2; pose(s, 'stand', side); yield 1.5; b.hold = 'x_mallow_stick'; yield 5; b.hold = 'x_mallow_burnt'; yield 3;
    b.hold = null; const v = H.people.find(o => o.xb && o.xb.k === 'firepit' && o !== p) || p; v.xMallow = { t: H.t, until: H.t + 11 }; pose(s, 'jumpback', side); yield .7; pose(s, 'idle', 'down'); yield 4; pose(s, 'stand', side); yield 6; yield line(stripX(H, g[0]), H.xy.floor, 18);
  },
  // the best seat, till somebody sits in front of it
  *screen(s) {
    const { H, p } = s, q = s.t, x = stripX(H, q.x - 4); yield out(s, x); still(s); const side = q.x - H.xy.x0 < H.xy.w / 2 ? 1 : -1, from = side > 0 ? H.xy.x1 + 10 : H.xy.x0 - 10, M = H.xMovie = { crowd: [], from, t: H.t, until: H.t + 60 }; s.end.push(() => { if (H.xMovie === M) M.until = Math.min(M.until, H.t + 9); }); yield 2.5;
    if (!s.calm) { const xs = [-30, 24, 40, -46].map(d => x + d).filter(a => a > H.xy.x0 + 6 && a < H.xy.x1 - 6 && Math.abs(a - H.xDoor.x) > 13 && Math.abs(a - atticX(H)) > 19); xs.forEach((a, i) => M.crowd.push({ i: i + Math.floor(hash(H.lotId, S.day) * 4), x: from + side * i * 18, to: a })); yield 6; M.crowd.push({ tall: 1, i: 0, x: from, to: x }); for (let i = 0; i < 20 && M.crowd.some(g => g.x !== g.to); i++) yield .5; yield 1.5;
      for (let i = 0; i < 5 && !s.b.hurry; i++) { yield line(clamp(x + (i % 2 ? -13 : 13), H.xy.x0 + 6, H.xy.x1 - 6), H.xy.floor - 1, 14); still(s); yield 2.2; } yield line(stripX(H, x), H.xy.floor, 14); still(s); yield 3; } else yield 12;
  },
  *greenhouse(s) {
    const { H, p } = s, q = s.t, at = q.x; yield out(s, at); yield line(at, H.xy.foot + 4, 18); still(s); yield 1.6; pose(s, 'water', 'left'); yield 4; still(s); yield 2;
    if (veg(H.lotId, q) >= 2) { pose(s, 'jumpback', 'down'); yield .8; still(s); yield 2.5; pose(s, 'idle', 'down'); yield 2; } else { pose(s, 'water', 'right'); yield 3; } yield line(stripX(H, at), H.xy.floor, 18);
  },
  *garage(s) {
    const { H } = s, q = s.t, x = q.x - 17; yield out(s, x); yield line(x, H.xy.foot + 4, 18); still(s); yield 1.5; for (let i = 0; i < 2; i++) { pose(s, 'hammer', 'right'); yield 3.5; still(s); yield 1.6; } pose(s, 'push', 'right'); yield 2.6; pose(s, 'stand', 'right'); yield 3; pose(s, 'idle', 'down'); yield 2; yield line(stripX(H, x), H.xy.floor, 18);
  },
  // everything but a car
  *charger(s) { const { H } = s, at = chargerAt(H), y = H.bottom + 5 + 11; if (!at) return; yield go(at.x - 9, y, 26); pose(s, 'stand', 'right'); yield 1.4; pose(s, 'crouch', 'right'); yield 2; H.xPlug = (H.xPlug || 0) + 1; uk.sfx('tick', { vol: .4 }); pose(s, 'stand', 'right'); yield 3; pose(s, 'idle', 'down'); yield 2; },
  // bless you: the lights
  *smart(s) { const { H } = s; pose(s, 'idle', 'down'); yield 1.6; pose(s, 'shiver', 'down'); s.p.actT = 0; yield .45; H.addFx('dust', s.p.x + 5, s.p.y - 9); H.xSmart = { t: H.t, until: H.t + 7, on: true }; uk.sfx('tick', { vol: .4 }); pose(s, 'idle', 'down'); yield 1.2; still(s); yield 2.4; pose(s, 'idle', 'down'); yield 3; },
  // looking at the grass where it would go
  *wish(s) { const { H, p, b } = s, w = s.w; if (w.y < H.OY - 12) { yield out(s, w.x); } else yield go(w.x, w.y, 26); still(s); yield 1; b.wish = s.wish; yield J.wants.stand_seconds[0] + Math.random() * (J.wants.stand_seconds[1] - J.wants.stand_seconds[0]); b.wish = null; yield 1; }
};
const wet = (H, x, y) => { for (let i = 0; i < 6; i++) { H.addFx('drip', x - 8 + i * 3, y - 3 - (i % 3) * 3); } };
function neighbor(H, i) { if (i == null) return; const L = [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'x_hottub_guest_' + k), M = H.xTub = H.xTub || [], left0 = L.filter(n => !M.some(g => g.n === n)), n = left0[Math.floor(hash(H.lotId + i, S.day + Math.floor(H.t)) * left0.length)]; M.push({ i, n, t: H.t }); wet(H, seat(H, thing(H, 'hottub'), i)[0], seat(H, thing(H, 'hottub'), i)[1]); }

const heldNow = p => ['held', 'fall', 'land'].includes(p.state), awake = (H, p) => { const w = H.routineSpot(p.id); return w !== 'bed' && w !== 'away'; };
const grown = (H, p) => !H.minor(p.id) && !((G.tdef(p.id) || {}).age < 18), calm = (H, p) => H.real(p.id) || calmLot(H.lotId);
function free(H, p) { return !p.xb && !p.bit && !p.pet && !p.me && p.state === 'act' && !p.porch && grown(H, p) && BITS.quiet(H) && !BITS.busy(H, p) && awake(H, p); }
// what somebody could do out there right now
export function could(H, p) {
  const l = H.lotId, cm = calm(H, p), h = H.clock() % 24, day = h >= 8 && h < 21 && !nightNow(), wetOut = raining(), Y = live(H), door = Y && Y.yard && H.xDoor, L = []; if (!grown(H, p)) return L;
  if (door && !wetOut) { if (thing(H, 'deck') && day && !winter()) L.push('deck'); if (thing(H, 'firepit') && (late(H) || h >= 16)) L.push('firepit'); if (!cm) { if (thing(H, 'pool') && day && !winter()) L.push('pool'); if (thing(H, 'greenhouse') && day) L.push('greenhouse'); if (thing(H, 'garage') && day) L.push('garage'); if (thing(H, 'screen') && late(H) && !H.xMovie) L.push('screen'); } }
  if (door && !cm && thing(H, 'hottub') && !(wetOut && nightNow())) L.push('hottub'); if (!cm && has(l, 'charger') && day && !wetOut && chargerAt(H)) L.push('charger'); if (!cm && has(l, 'smart') && !(H.xSmart && H.t < H.xSmart.until + 60)) L.push('smart');
  return L;
}
export function begin(H, p, k, o = {}) {
  if (p.xb || !SCENES[k]) return false; const s = Object.assign({ H, p, t: thing(H, k), calm: calm(H, p), end: [] }, o), b = p.xb = { k, s, pose: null, t: H.t }; s.b = b; b.it = SCENES[k](s); p.spot = null; p.target = null; p.path = []; p.after = null; p.leaving = false; p.state = 'wait'; p.timer = 1e9; p.shove = 0; b.wait = 0; return true;
}
function stop(H, p, done) { const b = p.xb; if (!b) return; p.xb = null; for (const f of b.s.end) try { f(); } catch (e) {} if (H.xDuck && b.k === 'pool') H.xDuck.rim = 0; if (b.drip) p.xDrip = b.drip; p.xbNext = H.t + N.use_every[0] + Math.random() * (N.use_every[1] - N.use_every[0]); if (done) { p.hz = 0; p.after = null; p.state = 'act'; p.timer = 0; } }
function run(H, p, dt) {
  const b = p.xb; if (heldNow(p) || p.scene || p.bit || p.leaving || p.porch) return stop(H, p, false); if (!b.hurry && (b.chk = (b.chk || 0) + dt) > 1) { b.chk = 0; if (!awake(H, p)) b.hurry = true; }
  if (b.hop) { const h = b.hop, k = Math.min(1, (h.t += dt) / h.secs); p.x = h.a[0] + (h.b[0] - h.a[0]) * k; p.y = h.a[1] + (h.b[1] - h.a[1]) * k; p.hz = Math.round(Math.sin(k * Math.PI) * 10); if (k < 1) return; p.hz = 0; b.hop = null; b.clip = h.clip == null ? null : h.clip; if (h.wet) b.drip = H.t + 5; }
  if (b.walk) { if (b.clip != null) b.clip = p.y - DEPTH; if (p.state === 'walk') return; if (!b.there) return stop(H, p, false); b.walk = b.there = false; }
  else if (p.state !== 'wait') return stop(H, p, false);
  if (b.wait > 0) { b.wait -= dt * (b.hurry ? 3 : 1); if (b.wait > 0) return; }
  let r; try { r = b.it.next(); } catch (e) { console.error('extras scene', b.k, e); return stop(H, p, true); } if (r.done) return stop(H, p, true); const v = r.value;
  if (typeof v === 'number') { b.wait = v; p.state = 'wait'; p.timer = 1e9; p.after = null; return; }
  if (v.hop) { b.hop = { a: [p.x, p.y], b: v.hop, t: 0, secs: .45, clip: v.clip, wet: v.wet }; b.clip = null; b.pose = 'idle'; p.state = 'wait'; p.timer = 1e9; return; }
  b.pose = null; b.sit = 0; p.path = v.go ? H.route(p.x, p.y, v.go[0], v.go[1]) : [v.line]; p.speed = v.speed || 24; p.state = 'walk'; p.target = null; p.spot = null; b.walk = true; b.there = false; p.after = q => { b.there = true; q.state = 'wait'; q.timer = 1e9; q.actT = 0; };
}
// houseview.think asks here first: one of these now and then, one at a time in a house (two at the fire)
export function think(H, p) {
  if (!N || !S || !S.extras && !open(H.lotId)) return false; if (p.xb) return true; if (H.home || !H.lotId || !free(H, p) || H.people.some(q => q.xb)) return false;
  const F1 = (S.extras || {}).first, f = F1 && F1[H.lotId]; if (f && !f.seen && S.day - f.day < 60 && !H.xFirst && plain(p.id)) { const w = could(H, p); if (wants(p.id) === f.k && (w.includes(f.k) || (f.k === 'screen' && thing(H, 'screen')) || (f.k === 'firepit' && H.xDoor && !raining()))) { H.xFirst = true; f.seen = 1; return start(H, p, f.k, { sure: true }); } }      // it's here, and so are they
  if (H.t > 3 && !H.xWished) { const w = wishToday(H.lotId); if (w && w.t === p.id) { const at = wishSpot(H, p); H.xWished = true; if (at) return begin(H, p, 'wish', { w: at, wish: w.k }); } }
  if (p.xbNext == null) p.xbNext = H.t + N.use_first[0] + Math.random() * (N.use_first[1] - N.use_first[0]); if (H.t < p.xbNext) return false; const L = could(H, p).filter(k => k !== H.xLast || could(H, p).length < 2);
  if (!L.length || Math.random() > N.use_share) { p.xbNext = H.t + 8 + Math.random() * 10; return false; } return start(H, p, pick(L));
}
export function start(H, p, k, o = {}) {
  H.xLast = k; if (!begin(H, p, k, o)) return false;
  if (k === 'firepit' && !calm(H, p)) { const m = H.people.find(q => q !== p && free(H, q) && !calm(H, q)); if (m) begin(H, m, k, { mate: true }); } return true;
}
// a back window, or the bare grass out there
function wishSpot(H, p) {
  const Y = live(H); if (Y && Y.yard && H.xDoor) { const n = spotsOf(H.lotId), full = new Set(), at = peek(H.lotId).at || {}; for (const q in at) for (let i = 0; i < I[q].takes; i++) full.add(at[q] + i); for (let i = 0; i < n; i++) if (!full.has(i)) return { x: Math.round(Y.x0 + (i + .5) * Y.w / n), y: Y.floor }; }
  const L = H.spots.filter(s => s.use === 'window' && !s.glass && !H.busy(s, p) && !/bath|toilet|shower/i.test(s.room)), s = L.sort((a, b) => a.y - b.y)[0]; return s ? { x: s.x, y: s.y } : null;
}

// ---------------------------------------------------------------- every frame: the scenes, the duck, the ones who don't live there
function update(H, dt) {
  if (!N || H.home || !H.lotId) return; for (const p of H.people.slice()) if (p.xb) run(H, p, dt); for (const p of H.people) { const d = p.xb ? p.xb.drip : p.xDrip; if (d && H.t < d && !heldNow(p) && !(H.xYard && p.y > H.OY - 16 && p.y < H.OY + 14) && Math.random() < dt * 5) H.addFx('drip', p.x - 4 + Math.random() * 8, p.y - 5); }
  const Y = live(H); if (!Y) return; if (H.xTub && H.xTub.length) { H.xTub = H.xTub.filter(g => !g.off || H.t < g.off); }
  const tb = thing(H, 'hottub'); if (tb && !H.xTub && !calmLot(H.lotId) && late(H) && lived(H) && tb.age > 1) { H.xTub = []; if (hash(H.lotId + 'tub', S.day) < .6) { neighbor(H, 0); neighbor(H, 3); for (const g of H.xTub) g.t = H.t - 1; } }      // some nights they're in there already
  const M = H.xMovie; if (M) { for (const g of M.crowd) if (g.x !== g.to) { const st = 30 * dt; g.x = Math.abs(g.to - g.x) <= st ? g.to : g.x + Math.sign(g.to - g.x) * st; } if (H.t > M.until) { if (!M.off) { M.off = true; for (const g of M.crowd) g.to = M.from; } else if (M.crowd.every(g => g.x === g.to)) H.xMovie = null; } }
  duck(H, dt);
}
function duck(H, dt) {
  const q = thing(H, 'pool'); if (!q || winter() || (q.age < 1 && !H.people.some(p => p.xb && p.xb.k === 'pool') && calmLot(H.lotId))) { H.xDuck = null; return; } const L = [0, 1, 2, 3].map(i => seat(H, q, i)), x0 = Math.min(...L.map(s => s[0])) - 6, x1 = Math.max(...L.map(s => s[0])) + 6, mid = L.reduce((a, s) => a + s[1], 0) / 4 + 1;
  const d = H.xDuck || (H.xDuck = { x: (x0 + x1) / 2, y: mid, dir: -1, a: 0, float: q.age > 3 && hash(H.lotId + 'duck', S.day) < .4 }); if (d.float) { const [w] = size('pool'); d.x = Math.round(q.x + w / 2 - 26 + Math.sin(H.t * .15) * 4); d.y = H.xy.foot - 8; return; } if (uk.still()) return; const qk = !d.sit && !d.float && (H.t % 9) > 8; if (qk && !d.qk && H.isClose() && hash(H.lotId + 'quack', Math.floor(H.t / 9)) < .45) uk.sfx('duck', { vol: .7 }); d.qk = qk; const rim = d.rim > H.t;
  if (rim) { const [w] = size('pool'), to = q.x + w / 2 - 5, st = 16 * dt; d.dir = 1; if (d.x < to) { d.x = Math.min(to, d.x + st); const near = to - d.x; d.hop = near < 9 && near > 0 ? Math.sin((9 - near) / 9 * Math.PI) * 5 : 0; } else { d.sit = true; d.hop = 0; d.dir = -1; } return; }
  if (d.sit) { d.sit = false; d.dir = -1; } d.a += dt; d.x += d.dir * 7 * dt; if (d.x < x0) { d.x = x0; d.dir = 1; } if (d.x > x1) { d.dir = -1; if (d.x > x1 + 2) d.x -= 9 * dt; } d.y = mid + Math.round(Math.sin(d.a * .5) * 3);
}
// the small picture over somebody's head: the thing they'd love, and nothing else
function bubble(H) {
  const p = H.people.find(q => q.xb && q.xb.wish && q.state === 'wait'); if (!p) return; const v = H.v, c = v.ctx, n = `x_${p.xb.wish}_pic`, f = fr(n), w = 28, h = 26, x = Math.round(clamp(p.x - 3, w / 2 + 1, H.ww - w / 2 - 1)), y = Math.round(p.y - 25 - h); v.apply();
  R(c, x - w / 2 + 2, y, w - 4, h, INK); R(c, x - w / 2, y + 2, w, h - 4, INK); R(c, x - w / 2 + 2, y + 1, w - 4, h - 2, '#fffaf0'); R(c, x - w / 2 + 1, y + 2, w - 2, h - 4, '#fffaf0'); R(c, p.x - 2, y + h - 1, 4, 5, INK); R(c, p.x - 1, y + h - 2, 2, 5, '#fffaf0'); if (f) put(c, n, x - f[2] / 2, y + (h - f[3]) / 2); else { R(c, x - 9, y + 5, 18, 15, INK); R(c, x - 8, y + 6, 16, 13, BOX[p.xb.wish][2]); } v.screen();
}
// a tap out back: what it is. Never the room under it
function tap(H, x, y) { const Y = live(H); if (!Y || !Y.yard || y > Y.roof) return false; const q = Y.things.filter(t => I[t.k].where === 'yard').find(t => Math.abs(x - t.x) < size(t.k)[0] / 2 + 2 && y > Y.foot - size(t.k)[1] - 2 && y < Y.foot + 4) || (y > Y.foot && Y.things.find(t => t.k === 'deck')); if (q) { uk.sfx('pop', { vol: .5 }); H.ui.toast(q.build ? `${I[q.k].name}. ${W('going', { when: when(jobAt(H.lotId).done) })}.` : I[q.k].name); } return true; }

// ---------------------------------------------------------------- the row, the list, the card
const when = d => (d - S.day <= 1 ? W('tomorrow') : W('in_days', { n: d - S.day }));
const icon = (k, z) => { const f = fr(`x_${k}_icon`), s = 24 * z; return f ? `<i class="pk-pic" style="width:${f[2] * z}px;height:${f[3] * z}px;background:url(assets/sprites/${ART.image}) -${f[0] * z}px -${f[1] * z}px / ${ART.img.width * z}px auto"></i>` : `<i class="pk-pic" style="width:${s}px;height:${s}px;background:${BOX[k][2]};box-shadow:inset 0 0 0 2px ${INK}"></i>`; };
const lineOf = (k, id, w = 'line') => (k === 'guest' && calmLot(id) && I[k][w + '_family']) || I[k][w];
const again = (ui, id) => { const H = ui.house; if (ui.screen === 'house' && ui.houseId === id && H.lotId === id && !H.held && !(H.decorating && H.decorating())) { H.open(id); H.xWished = true; } };
export function list(ui, id) {
  const sp = spotsOf(id), n = left(id), r = peek(id) || {}, L = KEYS().sort((a, b) => N.items[a].level - N.items[b].level || quote(id, a).price - quote(id, b).price);
  uk.sfx('flip', { vol: .6 }); ui.modal(`<h2>${esc(W('head'))}</h2><div class="sub">${esc(sp ? (n > 0 ? W('spots', { n }) + (n > 1 ? ' ' + W('spots_big') : '') : W('spots_0')) : W('spots_none'))}</div><div class="hlist" style="max-height:56vh;padding:0 2px"><div class="cl-paper" style="margin:6px 0">${L.map(k => { const have = has(id, k), job = r.job && r.job.k === k, q = quote(id, k), no = have ? '' : job ? '' : why(id, k), short = no && LV.level() >= N.items[k].level && fits(id, k);
    return `<button class="cl-row xt-row" data-x="${k}" ${have || job || no ? 'disabled' : ''}>${icon(k, 1.5)}<span class="t"><span class="name">${esc(I[k].name)}</span><span class="sub">${esc(have ? W('have') : job ? W('going', { when: when(r.job.done) }) : lineOf(k, id))}</span>${have || job ? '' : no && !short ? `<span class="sub xt-no">${esc(no)}</span>` : `<span class="sub xt-adds">${esc(W('adds', { money: money(q.rent) }))}</span>${no ? `<span class="sub xt-no">${esc(no)}</span>` : ''}`}</span>${have || job || (no && !short) ? '' : `<span class="cost" style="flex:none">${money(q.price)}</span>`}</button>`; }).join('')}</div></div><button class="btn small gray wide" id="mNo" style="margin-top:6px;min-height:44px">${esc(W('close'))}</button>`);
  $('mNo').onclick = () => ui.closeModal(); $('overlay').querySelectorAll('[data-x]').forEach(b => { if (!b.disabled) b.onclick = () => ask(ui, id, b.dataset.x); });
}
export function ask(ui, id, k) {
  const q = quote(id, k), adds = W('card_adds', { money: money(q.rent), value: money(q.worth) }), empty = !G.tenantsIn(id).length; uk.sfx('pop', { vol: .6 });
  ui.modal(`<div class="xt-card">${icon(k, 3)}<h2>${esc(I[k].name)}</h2><div class="sub">${esc(lineOf(k, id))}</div><div class="cl-paper xt-facts"><div>${esc(q.quiet ? W('card_next') : q.days > 1 ? W('card_days', { n: q.days }) : W('card_day'))}</div><div>${esc(adds)}</div>${empty ? `<div>${esc(W('card_empty'))}</div>` : ''}</div></div>
    <button class="btn green wide" id="xtGo" style="min-height:48px">${esc(W('build'))} <span class="cost">${money(q.price)}</span>${q.energy ? ` · <span class="cost">${q.energy}</span>${uk.icon('bolt', 1)}` : ''}</button><button class="btn small gray wide" id="mNo" style="margin-top:6px;min-height:44px">${esc(W('not_now'))}</button>`);
  $('mNo').onclick = () => list(ui, id); $('xtGo').onclick = () => { const j = order(id, k); if (!j) { uk.sfx('nope'); return list(ui, id); } ui.closeModal(); uk.sfx('stamp'); ui.toast(W(j.done - j.from <= 1 ? 'started_next' : 'started'), 'good'); ui.setSheet && ui.setSheet(false); again(ui, id); ui.refresh && ui.refresh(); look(ui, k); };
}
// up to where it is, and that's where the picture stays
function look(ui, k) { const H = ui.house, Y = live(H), q = Y && Y.things.find(t => t.k === k); if (!q || !Y.yard || I[k].where === 'front') return; setTimeout(() => { if (ui.house.lotId === Y.lot && ui.screen === 'house') H.v.flyTo(H.fitZ * 1.3 < H.v.W / 200 ? H.ww / 2 : clamp(q.x, 60, H.ww - 60), Math.min(H.wh / 2, H.v.H / 2 / H.v.z), H.v.z, uk.still() ? 1 : 500); }, uk.still() ? 0 : 350); }
export function showCard(ui, id) {
  const r = peek(id), k = r && r.card; if (!k) return; delete r.card; G.save(); again(ui, id);
  ui.modal(`<div class="pk-turn" id="xtTurn"><div class="pk-in"><div class="pk-face pk-back">${icon(k, 3)}</div><div class="pk-face pk-front"><div class="sub">${esc(G.lot(id).address)}</div>${icon(k, 4)}<div class="name">${esc(I[k].name)}</div><div class="pk-say">${esc(lineOf(k, id, 'done'))}</div></div></div></div><button class="btn green wide" id="xtOk">${esc(W('ok'))}</button>`);
  $('overlay').querySelector('.modal').classList.add('pk-modal'); const c = $('xtTurn'), turn = () => { if (c.classList.contains('on')) return; c.classList.add('on'); uk.sfx('flip'); setTimeout(() => uk.sfx('pop'), uk.still() ? 0 : 260); };
  $('xtOk').onclick = e => { e.stopPropagation(); ui.closeModal(); if (ui.houseId !== id || ui.screen !== 'house') return; look(ui, k); const H = ui.house, f = (S.extras.first || {})[id]; if (f && f.k === k && !f.seen) for (const p of H.people) if (wants(p.id) === k && plain(p.id)) { H.floaters.push({ x: p.x, y: p.y - 28, good: true, life: 1.8 }); if (p.state === 'act') p.timer = Math.min(p.timer, 1); } };
  c.onclick = turn; if (uk.still()) turn(); else setTimeout(turn, 650);
}
// only over the plain picture of that house (the same as perks.js): it waits while anything else is up
let timer = null;
function soon(ui, id, ms) {
  clearTimeout(timer); timer = null; const r = peek(id); if (!r || !r.card) return; timer = setTimeout(() => { timer = null; if (ui.screen !== 'house' || ui.atHome || ui.houseId !== id || !G.owned(id)) return;
    const b = $('houseTop').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + Math.min(b.height, 300) / 2), pk = S.perk && S.perk.at[id] && S.perk.at[id].card, clear = !pk && e && e.closest('#houseTop') && !e.closest('.stamp') && $('overlay').classList.contains('hidden') && !ui.chat && !ui.sleeping && !ui.holdingBuy && !(ui.house.decorating && ui.house.decorating()) && !ui.house.people.some(p => heldNow(p) || p.scene);
    if (clear) showCard(ui, id); else soon(ui, id, 700); }, ms);
}

// ---------------------------------------------------------------- put on the house view and the screens (main.js)
const wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { return f.call(this, (...b) => was.apply(this, b.length ? b : a), ...a); }; };
export function install(UI) {
  if (!N) return; const Q = UI.prototype;
  // the screens
  wrap(Q, 'openHouse', function (was, id) { const r = was(); soon(this, id, 900); return r; });
  wrap(Q, 'sortSheet', function (was) {
    const r = was(), id = this.houseId, el = $('housePanel'), big = el && el.querySelector('.smain .sbig'); if (this.atHome || !big || big.querySelector('#xtRow') || !open(id)) return r; const b = document.createElement('button'); b.className = 'cl-row'; b.id = 'xtRow'; b.innerHTML = `<span class="t">${esc(W('row'))}</span><span class="go">&#9654;</span>`; b.onclick = () => list(this, id);
    const sell = big.querySelector('[data-sgo="sell"]'); if (sell) sell.before(b); else big.appendChild(b); return r;
  });
  wrap(Q, 'openStep', function (was) { const r = was(), o = $('overlay'); if (fr('x_veg') && o) o.querySelectorAll('.card').forEach(c => { const n = c.querySelector('.name'), h = c.querySelector('.is-heart'); if (n && h && n.textContent === T.veg_name) { const f = fr('x_veg'), i = document.createElement('i'); i.className = 'pk-pic'; i.style.cssText = `width:${f[2] * 2}px;height:${f[3] * 2}px;background:url(assets/sprites/${ART.image}) -${f[0] * 2}px -${f[1] * 2}px / ${ART.img.width * 2}px auto`; h.replaceWith(i); } }); return r; });
}
export function installHouse(HouseView) {      // before the house is made (others keep hold of its functions)
  if (!N) return; const V = HouseView.prototype;
  // the picture: the house stays the size it was; the yard is up past it, and if it all fits you see it all
  const cam = H => { const h = H.v.H / H.fitZ; return h >= H.wh ? H.wh / 2 : H.wh - h / 2; };
  wrap(V, 'fit', function (was) { const d = this.xy && this.xy.plan === this.plan && !this.home ? this.xy.deep : 0; if (!d) return was(); const v = this.v, z = Math.min(v.W / this.ww, v.H / (this.wh - d)); this.fitZ = z; v.minZ = Math.min(v.W / this.ww, v.H / this.wh) * .95; v.z = z; v.cx = this.ww / 2; v.cy = cam(this); v.clamp(); });
  wrap(V, 'zoomWhole', function (was) { if (!(this.xy && this.xy.deep) || this.home) return was(); const up = this.v.cy < this.OY && this.v.H / this.fitZ < this.wh; this.v.flyTo(this.ww / 2, up ? this.v.H / this.fitZ / 2 : cam(this), this.fitZ, 380); });
  wrap(V, 'open', function (was) { for (const k of ['xTub', 'xMovie', 'xDuck', 'xSmart', 'xFire', 'xFirst', 'xWished', 'xLast', 'xHat', 'xPlug', '_ch', '_sm']) this[k] = null; return was(); });
  // the walking map: the strip out back, and the door to it
  wrap(V, 'buildGrid', function (was) {
    const fresh = !this.xy || this.xy.plan !== this.plan || this.xy.items0 !== this.plan; if (fresh) { this.xDoor = null; this.xYard = null; ground(this); this.xy.items0 = this.plan; }
    const Y = this.xy, make = () => { this.closePockets = () => {}; try { was(); } finally { delete this.closePockets; } this.grid.fill(Y.x0 + 5, Y.foot + 11, Y.x1 - 5, Y.roof - 1, 1); };
    if (fresh && Y.yard && Y.things.length) {      // the best place for the door that you can get to from the front
      const it = this.plan.items, at = it.map(i => i.x), sp = this.spots, sx = sp.map(s => s.x), nd = this.doors.length, ng = this.hGaps.length, no = [], back = () => { this.doors.length = nd; this.hGaps.length = ng; this.plan.items = it; it.forEach((i, n) => { i.x = at[n]; }); this.spots = sp; sp.forEach((s, n) => { s.x = sx[n]; }); this.xDoor = this.xYard = null; delete this.byRoom.yard; };
      for (let n = 0; n < 12; n++) { if (!backDoor(this, Y, no)) break; make(); const g = this.grid, seen = this.reach(); if (seen[g.i(...g.cellOf(this.xDoor.x, Y.floor))]) break; no.push(this.xDoor.x); back(); } roofline(this, Y);
    } else if (fresh) roofline(this, Y);
    if (!this.xDoor) return was(); make(); this.closePockets();
  });
  wrap(V, 'roomAt', function (was, x, y) { return this.xYard && y < this.OY - 8 && this.xy.plan === this.plan ? this.xYard : was(); });
  wrap(V, 'update', function (was, dt) { const r = was(); try { update(this, dt); } catch (e) { console.error('extras', e); } return r; });
  wrap(V, 'think', function (was, p) { return !p.me && think(this, p) ? undefined : was(); });
  wrap(V, 'nightLights', function (was) { const L = was(); lights(this, L); return L; });
  // out back everybody has all their clothes on, whatever the settings say
  wrap(V, 'personSet', function (was, p) { return p.xb || (this.xYard && p.y < this.OY - 6 && p.state !== 'held') ? this.sprId(p) : was(); });
  // behind the edge of the roof, and under the water
  wrap(V, 'drawPerson', function (was, ctx, p) {
    const b = p.xb, Y = this.xYard && this.xy, back = Y && p.y < this.OY + 2 && p.state !== 'held', clip = b && b.clip != null ? b.clip : null; if (!back) { if (b && b.sit) { p.hz = b.sit; was(); p.hz = 0; return; } return was(); }
    ctx.save(); ctx.beginPath(); ctx.rect(-300, -300, 3000, 300 + (clip != null && p.state !== 'fall' ? clip : Y.roof)); ctx.clip(); const y = p.y, hz = p.hz; if (p.y > Y.roof - 1) p.y = y + (y - Y.roof + 1) * .8; if (b && b.sit) p.hz = b.sit; was(); p.y = y; p.hz = hz; ctx.restore();
  });
  // nobody under 18 and nobody out of the shower is ever put down out there: just inside the back door
  wrap(V, 'landAt', function (was, p) { const r = was(); if (this.xYard && r[1] < this.OY - 4 && (p.pet || p.wet || this.minor(p.id))) { const d = this.xDoor; return this.clampIn(d.x, d.Lo.y + d.Lo.face + 8); } return r; });
  // put down out back: they go and use whatever's there
  wrap(V, 'react', function (was, p) {
    const Y = live(this); if (!this.xYard || !Y || p.me || p.porch || p.y > this.OY - 8 || calm(this, p) || nightNow() && !awake(this, p)) return was(); const L = could(this, p).filter(k => I[k].where === 'yard' || k === 'deck'), q = Y.things.filter(t => L.includes(t.k) && I[t.k].where === 'yard' && Math.abs(t.x - p.x) < t.w / 2).concat(Y.things.filter(t => t.k === 'deck' && L.includes('deck')))[0];
    if (!q || this.people.some(o => o.xb && o.xb.k === q.k && q.k !== 'hottub')) return was(); for (const o of this.people) if (o.xb && o.xb.k !== q.k) o.xb.hurry = true;      // (you put them there: whoever else is out finishes up)
    p.wet = 0; p.bubble = null; p.bubbles = []; p.lastReaction = { result: 'go_along', lines: [], hearts: 0 }; begin(this, p, q.k, { sure: true });
  });
  wrap(V, 'draw', function (was) { const r = was(); if (this.lotId && !this.home) bubble(this); return r; });
  // the charger is out on the lawn too: street scenes and the rest keep clear of it
  if (V.lawnTaken) { V.lawnTaken0 = V.lawnTaken; V.lawnTaken = function () { const L = V.lawnTaken0.call(this); if (N && (has(this.lotId, 'charger') || (jobAt(this.lotId) || {}).k === 'charger')) { const a = chargerAt(this); if (a) L.push([a.x - 8, a.x + a.room - 6]); } return L; }; }
  { const was = G.RULES.lit; G.RULES.lit = (H, it, night) => { const m = H.xSmart; return m && H.t > m.t + .3 && H.t < m.until ? (night ? Math.floor((H.t - m.t) * 1.2) % 2 === 1 : true) : was(H, it, night); }; }
}
export async function init() {
  const j = await fetch('data/extras.json').then(r => (r.ok ? r.json() : null)).catch(() => null); if (!j) return; J = j; N = j.numbers; T = j.text; I = j.items;
  Object.assign(G.EXTRA, { on: has, worth, rent: rentOn, asks: rentAll, busy: id => !!jobAt(id), deep, draw, yard, tap }); G.APPS_K.push(apps); G.mornings.push(morning); const U = LV.UNLOCKS[opens()]; if (U && T.unlock) U.push(['extras', T.unlock]);
  try { const a = await fetch('assets/sprites/extras.json').then(r => (r.ok ? r.json() : null)); if (a) { a.image = a.image || 'extras.png'; a.img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'assets/sprites/' + a.image; }); ART = a; } } catch (e) { ART = null; }
}
export const numbers = () => N, items = () => I, art = () => ART;
