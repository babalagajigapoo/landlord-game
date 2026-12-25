// Messing with the house (Fern): five small tricks from "Landlord stuff", played in the house in front of you. Numbers and words: data/ghost.json.
// Never at a house with a protected person or a child (notice.js kindly()). Nobody goes inside: outside it's the little you, inside it's your thumb.
// Only the DAY a couch or a picture was moved is saved, never the place: the house works the rest out from today's date each time it's opened, so it always goes back.
//   S.ghost = { h: { <lot>: { who: lead then, n: inside tricks not caught at, last, by: { trick: day }, g: the ghost's name, gd: day it got one, gt: they've texted about it, gw: [day, points that week],
//     onto: they're onto you until, couch: day, sil: 'kitchen' or 'lawn' (only for the morning's line), pics: day, cold: day, cs: day somebody last spoke of the couch, tx: [day, how they took it, trick] } }, tx: day of the last text, pp: of the last paper }
// What belongs to a house belongs to whoever lives there: ghost, card and all go when they do.
//   G.emit('trick', { lot, id, caught, ghost }) after each one (js/grades.js counts them)
import { S } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as MM from './match.js';
import * as NT from './notice.js';
import * as STF from './stuff.js';
import * as PK from './perks.js';
import * as SPK from './speech.js';
import * as BITS from './bits.js';
import * as ME from './me.js';
import * as uk from './uikit.js';
import { hasAnim, drawFx } from './sprites.js';

export let D = null; let N = null, HV = null;
export const TRICKS = ['ding', 'lights', 'thermo', 'pictures', 'couch'];
const FIVE = ['dot', 'gerald', 'roni', 'lonnie', 'feather'], INK = '#2b2340', PRIVATE = ['shower', 'toilet', 'bath', 'bed', 'basin'], T = 5;      // (T: how thick a house's walls are, houseview.js)
const FIVE_LEAN = { dot: 'delighted', gerald: 'suspicious', roni: 'spooked', lonnie: 'delighted', feather: 'delighted' }, LEAN = { loud: 'delighted', quiet: 'suspicious', careful: 'spooked', talkers: 'suspicious', dreamers: 'delighted' };
export const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const W = (k, o) => fill(D.words[k], o);
export const hash = s => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
export const rnd = s => { let t = (hash((S.seed || 1) + '|gst|' + s) + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ids = lot => G.tenantsIn(lot);
// {name} is you: no name typed, no name used ("the landlord")
export const named = () => { const y = SPK.youName(); return /^(boss|you)$/i.test(y) ? null : y; };
export function fill(t, o) { t = String(t || ''); return t.replace(/\{(\w+)\}/g, (m, k, at) => { const v = o && o[k] != null ? o[k] : k === 'name' ? named() : ''; return v != null ? v : at === 0 || /[.!?]["']?\s+$/.test(t.slice(0, at)) ? 'The landlord' : 'the landlord'; }); }

export async function init() { const r = await fetch('data/ghost.json'); if (!r.ok) throw new Error('data/ghost.json ' + r.status); D = await r.json(); N = D.rules; }

// ---------------------------------------------------------------- whose house it is, and how they take things
const st = () => { if (!S.ghost) S.ghost = { h: {} }; return S.ghost; };
export const rec = lot => { const h = S && S.ghost && S.ghost.h[lot]; return h && G.owned(lot) && ids(lot).includes(h.who) && !NT.kindly(lot) ? h : null; };
const mk = lot => rec(lot) || (st().h[lot] = { who: STF.lead(lot), n: 0, by: {} });
export const ghostOf = lot => (D && (rec(lot) || {}).g) || null;
const haunted = id => { const p = ((S.tst || {}).ppl || {})[id]; return !!(p && p.wants && p.wants.id === 'want_haunted'); };
export const ghostly = id => haunted(id) || (FIVE.includes(id) ? id === 'feather' : rnd('g' + id) < (N.ghost[MM.groupOf(id)] || 0));
// one way of taking it, always the same. A careful one is jumpy the first times and only suspicious after
export function lean(id, n = 0) { if (haunted(id)) return 'delighted'; if (FIVE.includes(id)) return FIVE_LEAN[id]; const g = MM.groupOf(id) || Object.keys(LEAN)[hash(id) % 5]; return g === 'careful' && n > 2 ? 'suspicious' : LEAN[g]; }

// ---------------------------------------------------------------- words out loud and on paper
export const pick = (key, L, f = x => x) => (L && L.length ? SPK.freshest('gst:' + key, L, y => 'gst|' + String(f(y)).slice(0, 34)) : null) || null;
// the five talk about each other: only while it's still so
const near = (who, x) => { const at = (S.tenants[who] || {}).house, with_ = t => ids(at).includes(t), town = t => G.owned((S.tenants[t] || {}).house); return !(who === 'feather' && /lonnie/i.test(x) && !with_('lonnie')) && !(who === 'lonnie' && /feather/i.test(x) && !with_('feather')) && !(who === 'gerald' && /\bDot\b/.test(x) && !town('dot')); };
export const speakable = (who, L) => [].concat(L || []).filter(x => (!F.isClean(who) || F.lineOk(x)) && (FIVE.includes(who) ? near(who, x) : G.NOTICE.ok(x)));
export function line(who, what, how, o = {}) {      // Juniper's: what = a trick, 'caught...', 'again', 'thermo_you'...; the five say only their own
  const J = D.said; let L; if (FIVE.includes(who)) { const M = J.main[who] || {}; L = M[/^caught/.test(what) ? 'caught' : what === 'ghost_new' || what === 'ghost_again' ? how : what]; } else L = Array.isArray(J[what]) ? J[what] : (J[what] || {})[how];
  L = speakable(who, L).filter(x => named() || !/\{name\}/.test(x)); const x = pick(who + what, L); return x ? fill(x, o) : null;
}
const addr = lot => (G.lot(lot) || {}).address || '';
function paper(k, lot, o) {
  const s = st(), P = D.play; if ((s.pp != null && S.day - s.pp < P.paper_gap) || rnd('pp' + k + lot + S.day) >= P.paper_chance) return; const x = pick('paper' + k, D.paper[k], y => y.head); if (!x) return; s.pp = S.day;
  (S.lgHeads = S.lgHeads || []).push({ day: S.day, head: fill(x.head, o), sub: fill(x.sub, o), gst: k });
}
function text(who, k, trick, o) {
  const L = (D.text[k] || []).filter(b => !b.after || b.after === trick).map(b => [].concat(b.say || b)).filter(b => speakable(who, b).length === b.length), b = pick('text' + k, L, y => y[0]); if (!b) return false;
  G.dynText(who, 'ghost', b.map(x => fill(x, o)), [], 'midday'); return true;
}
// a name nobody in the house has, and no other ghost
function newName(lot) { const no = new Set([...Object.values(st().h).map(h => h.g), ...ids(lot).map(t => String((G.cast(t) || {}).name || '').split(' ')[0])]), L = D.names.filter(n => !no.has(n)), A = L.length ? L : D.names; return A[hash('nm' + lot + S.day + (S.seed || 1)) % A.length]; }

// ---------------------------------------------------------------- where things can go. A place only counts if it's off every door and path, touches nothing, and every spot people could get to before can still be got to
const COUCH = it => it.layer === 'solid' && !it.on && /couch|futon|loveseat/.test((it.k || '') + (it.hk || '')), PICTURE = it => it.layer === 'wall' && /picture|poster|p_photo|clock|calendar|p_cat|dreamcatcher/.test((it.k || '') + (it.hk || ''));
const kitchen = r => /kit/.test(r.id), wet = r => /bath|shower|toilet|wc/.test(r.id);
export const couchOf = H => H.plan.items.find(COUCH) || null;
export function shift(H, it, x, y, room) {      // the couch, whatever stands on it, and its seats
  const dx = x - it.x, dy = y - it.y, one = o => { o.x += dx; o.y += dy; o.sort += dy; if (room) o.room = room; }; one(it); if (it.uid) for (const o of H.plan.items) if (o !== it && o.on === it.uid) one(o);
  for (const s of H.spots) if (s.item === it) { s.x += dx; s.y += dy; if (s.drawY != null) s.drawY += dy; if (s.sortY != null) s.sortY += dy; if (room) s.room = room.id; }
}
export const reachable = (H, c) => { H.buildGrid(); const seen = H.reach(), g = H.grid; return H.spots.filter(s => s.item !== c && seen[g.i(...g.nearestFree(s.x, s.y))]); };
const over = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
export function fits(H, c, x, y, room, spots, inch) {
  const box = [x, y, x + c.w, y + c.h], fb = room.y + (room.face || 0), old = [c.x, c.y, c.x + c.w, c.y + c.h];
  if (room.out) { if (y < H.bottom + T + 2 || y + c.h > H.wh - 4 || x < 4 || x + c.w > H.ww - 4) return false; }
  else if (x < room.x || x + c.w > room.x + room.w || y + c.h > room.y + room.h || y + c.h < fb + 8 || y < fb - 10) return false;
  for (const o of H.plan.items) if (o !== c && o.layer === 'solid' && !(c.uid && o.on === c.uid)) { const b = [o.x, o.y, o.x + o.w, o.y + o.h]; if (over(box, b, inch ? 0 : 1) && !(inch && over(old, b, 1))) return false; }      // (an inch over: what it already leaned on doesn't count)
  if (!room.out && H.keepZones().some(z => over([x, y + c.h * .4, x + c.w, y + c.h], z) && !(inch && over([old[0], c.y + c.h * .4, old[2], old[3]], z)))) return false;
  const X = c.x, Y = c.y, R = c.room; shift(H, c, x, y, room); H.buildGrid(); const seen = H.reach(), g = H.grid, ok = spots.concat(H.spots.filter(s => s.item === c)).every(s => { const [a, b] = g.nearestFree(s.x, s.y), [mx, my] = g.center(a, b); return seen[g.i(a, b)] && Math.hypot(mx - s.x, my - s.y) < 16; });
  shift(H, c, X, Y, R); H.buildGrid(); return ok;
}
// the lawn: clear of every front path, of the house's hidden bonus out there (perks.js) and of what you put in for them (stuff.js)
const GIFT = { lights: 62, swing: 28, garden: 32, bench: 32, feeder: 14, shelf: 18 }, BONUS = { apple: 32, swing: 30, cat: 16, famous: 20, quiet: 28 };
export function lawnTaken(H) {
  const no = H.plan.front.map(f => [f.x - 13, f.x + 13]); let q = null; try { q = PK.seen(H); } catch (e) { q = null; } if (q && BONUS[q.k] && q.o.at) no.push([q.o.at.x - 3, q.o.at.x + BONUS[q.k] + 3]);
  const th = S.stuff && S.stuff.things && S.stuff.things[H.lotId], w = GIFT[th] || 32, gx = th && STF.lawnAt(H, w); if (th && gx != null) no.push([gx - w / 2 - 2, gx + w / 2 + 2]); return no.sort((p, r) => p[0] - r[0]);
}
function lawnSpots(H, w) { const L = []; let a = 5; for (const [b, e] of lawnTaken(H).concat([[H.ww - 5, 0]])) { if (b - a >= w + 2) L.push(Math.round((a + b - w) / 2), Math.round(a + 1), Math.round(b - w - 1)); a = Math.max(a, e); } return L; }
// stage: 'inch' (today), 'far' (pushed back too far), 'silly' (the kitchen, else the lawn). Gives [x, y, room] or null
export function placeFor(H, stage, seed) {
  const c = couchOf(H); if (!c) return null; const R = c.room, X = c.x, Y = c.y, spots = reachable(H, c), way = seed % 2 ? 1 : -1, first = (L, inch) => L.find(([x, y, r]) => fits(H, c, x, y, r, spots, inch)) || null;
  const inch = () => first([[X + 2 * way, Y, R], [X - 2 * way, Y, R], [X, Y + 2, R], [X, Y - 2, R], [X + way, Y, R], [X - way, Y, R], [X, Y + 1, R], [X, Y - 1, R]], true);
  const far = () => { const L = []; for (const d of [14, 11, 8, 6, 4]) L.push([X + d * way, Y, R], [X - d * way, Y, R], [X + d * way, Y + 6, R], [X - d * way, Y + 6, R], [X, Y + d, R]); return first(L, true) || inch(); };
  if (stage === 'inch') return inch(); if (stage === 'silly' && !ids(H.lotId).some(id => H.seesOf(id).has('sleeps_on_couch'))) {
    for (const r of H.rooms.filter(q => q !== R && !q.out && kitchen(q))) { const L = []; for (let y = r.y + r.face - 6; y + c.h <= r.y + r.h; y += 4) for (let x = r.x + 2; x + c.w <= r.x + r.w; x += 4) L.push([x, y, r, Math.abs(x + c.w / 2 - r.x - r.w / 2) + Math.abs(y + c.h / 2 - r.y - r.h * .6)]); const p = first(L.sort((a, b) => a[3] - b[3])); if (p) return p; }
    const p = first(lawnSpots(H, c.w).flatMap(x => [H.wh - 6 - c.h, H.bottom + T + 6].map(y => [x, y, H.out]))); if (p) return p;
  }
  return far();
}
const whereTo = (H, p) => (!p ? null : p[2].out ? 'lawn' : p[2] !== couchOf(H).room ? 'kitchen' : null);
// two things on the walls that can trade places; or only one, which goes crooked
export function pairOf(H, seed) {
  const P = H.plan.items.filter(i => PICTURE(i) && i.w && i.room && !i.room.out && !wet(i.room)); if (P.length < 2) return P.length ? [P[0]] : null;
  const walls = H.plan.items.filter(i => i.layer === 'wall' && i.w), mid = i => [i.x + i.w / 2, i.y + i.h / 2];
  const ok = (i, to) => { const [mx, my] = mid(to), x = Math.round(mx - i.w / 2), y = Math.round(my - i.h / 2), r = to.room, b = [x, y, x + i.w, y + i.h]; return x >= r.x + 1 && b[2] <= r.x + r.w - 1 && y >= r.y + 1 && b[3] <= r.y + r.face && !walls.some(o => o !== i && o !== to && over(b, [o.x, o.y, o.x + o.w, o.y + o.h])) && !H.doors.some(d => !d.v && d.Lo === r && b[0] < d.x1 + 2 && b[2] > d.x0 - 2); };
  const L = []; P.forEach((a, i) => P.slice(i + 1).forEach(b => { if (a.k !== b.k && ok(a, b) && ok(b, a)) L.push([a, b]); })); if (!L.length) return [P[seed % P.length]];
  const same = L.filter(([a, b]) => a.room === b.room), Q = same.length ? same : L; return Q[seed % Q.length];
}
export function trade([a, b]) { if (!b) { a._tilt = 1; return; } const m = [a.x + a.w / 2, a.y + a.h / 2], n = [b.x + b.w / 2, b.y + b.h / 2]; a.x = Math.round(n[0] - a.w / 2); a.y = Math.round(n[1] - a.h / 2); b.x = Math.round(m[0] - b.w / 2); b.y = Math.round(m[1] - b.h / 2); const r = a.room; a.room = b.room; b.room = r; }
const seedOf = (H, day) => hash(H.lotId + '|' + day), backDay = () => D.play.couch_days[2];
const couchBusy = h => !!h && h.couch != null && S.day >= h.couch && S.day - h.couch < backDay(), picsBusy = h => !!h && h.pics != null && S.day >= h.pics && S.day - h.pics < D.play.picture_days;
// after a house is laid out: where the couch and the pictures are today
function settleHouse(H) {
  H._gc = null; if (!D || !S || H.home || !H.plan) return; const h = rec(H.lotId); if (!h) return;
  if (picsBusy(h)) { const p = pairOf(H, seedOf(H, h.pics)); if (p) trade(p); }
  if (couchBusy(h)) { const C = D.play.couch_days, a = S.day - h.couch; moveCouch(H, a >= C[1] ? 'silly' : a >= C[0] ? 'far' : 'inch', seedOf(H, h.couch)); } else if (h.couch != null && S.day - h.couch === backDay()) H._gc = 'back';
}
function moveCouch(H, stage, seed) {
  const c = couchOf(H); if (!c) return; const p = placeFor(H, stage, seed), k = p && whereTo(H, p); if (p) shift(H, c, ...p); if (k) for (const s of H.spots) if (s.item === c && s.use === 'tv') s.use = 'couch';
  H.buildGrid(); H._gc = k || (stage === 'inch' ? null : 'far');
}

// ---------------------------------------------------------------- the rows
const showing = lot => !!HV && HV.lotId === lot && !HV.home && HV.ui && HV.ui.screen === 'house' && HV.ui.houseId === lot;
export function thermoAt(H) {
  if (H.bitThermo) return H.bitThermo; const r = H.rooms.find(q => /liv|main/.test(q.id) && !q.out) || H.rooms.find(q => !q.out && !wet(q)); if (!r || !r.face) return null; const fy = r.y + r.face + 5;
  for (const f of [0.2, 0.8, 0.35, 0.65, 0.1, 0.9, 0.5]) { const x = Math.round(r.x + r.w * f); if (!H.plan.items.some(i => i.room === r && x > i.x - 6 && x < i.x + i.w + 6 && i.y < r.y + r.face + 2) && !H.doors.some(d => !d.v && Math.abs(x - d.x) < 16 && d.Lo === r) && H.grid.free(x, fy)) return { x, y: fy - 17, fy }; } return null;
}
const inPrivate = (H, p) => { const t = p.state === 'walk' && p.target && H.spot(p.target); return PRIVATE.includes(H.useOf(p)) || !!(t && PRIVATE.includes(t.use)) || H.couchSleep(p) || (p.state === 'walk' && H.routineSpot(p.id) === 'bed') || !!p.wet; };
const people = H => H.people.filter(p => !p.me && !p.leaving && !p.hidden && !p.porch && ids(H.lotId).includes(p.id));
export function whoFor(H) { const L = people(H).filter(p => !F.isMinor(p.id) && !G.realOf(p.id) && ['act', 'walk', 'wait'].includes(p.state) && !p.scene), a = STF.lead(H.lotId); return L.find(p => p.id === a) || L[0] || null; }
export const here = H => (!people(H).length ? 'nobody' : people(H).some(p => inPrivate(H, p)) || !whoFor(H) || H.nakedOut() ? 'notnow' : '');
export const allowed = lot => !!(D && S.day >= N.from_day && STF.open(lot) && !NT.kindly(lot) && !NT.active(lot) && !ids(lot).some(t => G.realOf(t) || F.isProtected(t) || G.STUFF.on(t)));
export function rows(lot) {
  if (!allowed(lot) || !showing(lot)) return []; const H = HV, h = rec(lot), why = here(H), onto = h && h.onto > S.day, out = [], P = pairOf(H, 0);
  for (const id of TRICKS) {
    if ((id === 'ding' && h && h.by.ding === S.day - 1) || (id === 'thermo' && !thermoAt(H)) || (id === 'pictures' && !P) || (id === 'couch' && !couchOf(H))) continue;
    const off = onto ? W('onto') : STF.used(lot) ? W('done') : S.energy < N.energy ? W('noenergy') : why ? W(why) : (id === 'couch' && couchBusy(h)) || (id === 'pictures' && picsBusy(h)) ? W('busy') : '', w = id === 'pictures' && P.length < 2 ? 'tilt' : id;
    out.push({ id: 'gst_' + id, kind: 'trick', text: W('a_' + w), sub: off || W('s_' + w), energy: N.energy, off, go: ui => play(ui, lot, id) });
  }
  return out;
}

// ---------------------------------------------------------------- what it does. Worked out before you see it, so skipping changes nothing; only the thermostat depends on you
export const chance = (who, same) => Math.min(N.caught.most, (MM.groupOf(who) === 'quiet' ? N.caught.quiet : N.caught.base) * (same ? N.caught.same_again_k : 1));
export function decide(lot, who, id, force) {
  const h = rec(lot), n = (h && h.n) || 0, same = !!h && h.last === id, inside = id !== 'ding', had = !!(h && h.g), likes = G.hearts(who) >= N.caught.liked_from_hearts;
  const caught = force != null ? force : id !== 'thermo' && rnd('c' + lot + S.day + id) < chance(who, same), fresh = !had && !caught && inside && ghostly(who) && n + 1 >= (haunted(who) ? N.ghost.haunted_want_after : N.ghost.after);
  return { id, who, same, inside, caught, had, fresh, how: had || fresh ? 'ghost' : caught ? (likes ? 'caught_liked' : 'caught') : lean(who, n) };
}
export function commit(lot, o) {
  const h0 = rec(lot), k = N.temper_k[o.how] * (o.same ? N.same_again_k : 1); let pts = o.same && !o.caught ? 0 : N.pts[o.how] || 0, w = null;
  if (o.fresh) pts = N.ghost.pts; else if (o.had) { w = h0.gw && S.day - h0.gw[0] < 7 ? h0.gw : [S.day, 0]; pts = w[1] < N.ghost_pts_most_week ? N.pts.ghost_each : 0; }
  if (!STF.did(lot, 'gst_' + o.id, { temper: Math.round(N.temper[o.id] * k * 10) / 10, pts })) return false;
  const h = mk(lot); if (w) h.gw = [w[0], w[1] + pts]; h.last = o.id; h.by[o.id] = S.day; if (o.inside && !o.caught) h.n++; if (o.caught && !o.had) { h.onto = S.day + N.caught.onto_you_days; h.n = 0; }
  if (o.fresh) { h.g = newName(lot); h.gd = S.day; paper('ghost', lot, { ghost: h.g }); } else if (!o.caught && !o.had) h.tx = [S.day, o.how, o.id];
  if (o.id === 'couch') h.couch = S.day; if (o.id === 'pictures') h.pics = S.day; G.emit('trick', { lot, id: o.id, caught: o.caught && !o.had, ghost: !!h.g }); G.save(); return true;
}
const words = (o, lot) => { const g = { ghost: ghostOf(lot) }; return o.fresh ? line(o.who, 'ghost_new', o.id, g) : o.had ? (o.caught ? line(o.who, 'caught_ghost', null, g) : o.inside ? line(o.who, 'ghost_again', o.id, g) : line(o.who, 'ding', 'delighted')) : o.caught ? line(o.who, o.how) : o.same ? line(o.who, 'again') : line(o.who, o.id, o.how); };

// ---------------------------------------------------------------- the scenes: little scripts, stepped by the house's own clock
let WIN = null; export const playing = () => WIN;
export function play(ui, lot, id, force) {
  const H = HV, no = () => { uk.sfx('nope'); return null; }; if (WIN || !allowed(lot) || !showing(lot) || here(H) || STF.used(lot) || S.energy < N.energy || !rows(lot).some(r => r.id === 'gst_' + id && !r.off)) return no();
  const p = whoFor(H), o = decide(lot, p.id, id, force), seed = seedOf(H, S.day), P = id === 'pictures' ? pairOf(H, seed) : null; if (id !== 'thermo' && !commit(lot, o)) return no(); G.spendEnergy(N.energy);
  if (ui.sheetOpen) ui.setSheet(false, { quiet: true }); const s = WIN = { H, ui, lot, id, p, o, P, seed, t: 0, wait: 0, until: null, dim: 0, dimTo: 0, close: H.isClose(), spot: p.spot };
  BITS.reset(H); H.talk = null; for (const q of H.people) { q.bubble = null; q.bubbles = []; } hold(p); if (id === 'couch') { const w = placeFor(H, 'silly', seed); rec(lot).sil = w && whereTo(H, w); H.buildGrid(); H.closePockets(); G.save(); }
  s.run = SCENES[id](s); overlay(s); G.emit('change'); return s;
}
const hold = p => { p.state = 'wait'; p.timer = 1e6; p.after = null; p.path = []; p.target = null; p.ease = null; };
const face = (p, d) => { p.gst = d; };
function walk(s, p, x, y, speed, exact) { let done = false; const g = s.H.grid; if (!exact && y < s.H.bottom && !g.free(x, y)) [x, y] = g.center(...g.nearestFree(x, y)); const end = s.t + 9; p.gst = null; p.spot = null; p.path = s.H.route(p.x, p.y, x, y); p.state = 'walk'; p.target = null; p.speed = speed || 34; p.after = q => { hold(q); done = true; }; return () => done || s.t > end; }
function* home(s, id = s.spot) { const { H, p } = s, z = id && H.spot(id); face(p, null); if (!z || H.busy(z, p)) return; yield walk(s, p, z.x, z.y, 34, true); p.spot = z.id; p.x = z.x; p.y = z.y; yield .6; }
const mark = (s, k, secs = 1.2) => { s.mark = { k, end: s.t + secs }; }, hop = s => { s.hop = s.t; };
const say = (s, l) => { if (!l) return .3; s.p.bubbles = []; s.p.bubble = null; s.H.say(s.p, l); return Math.min(4.2, 1.9 + l.length * .045); };
const sound = n => { try { uk.sfx(n, { vol: .7 }); } catch (e) {} };
const cam = (s, x, y) => { const v = s.H.v, z = Math.max(s.H.fitZ, Math.min(s.H.closeZ(), v.W / 130)); if (!uk.still()) return v.flyTo(x, y, z, 420); v.z = z; v.cx = x; v.cy = y; v.clamp(); };
// how they take it: the face first, then the words
function* react(s) {
  const { p, o } = s, h = o.how;
  if (h === 'spooked') { hop(s); mark(s, 'fx_exclaim', .9); yield .9; mark(s, 'fx_sweat', 1.6); } else if (h === 'suspicious') { mark(s, 'fx_question', 1.8); face(p, 'left'); yield .7; face(p, 'right'); yield .7; } else if (h === 'caught') { mark(s, 'fx_anger', 1.8); yield .5; } else { hop(s); mark(s, h === 'ghost' ? 'fx_spark' : 'fx_note', 1.6); yield .6; }
  face(p, 'down'); if (h !== 'spooked' && h !== 'suspicious') s.ui.setMood(p.id, h === 'caught' ? 'grumpy' : 'happy', 15); yield say(s, words(o, s.lot));
}
const mid = i => [i.x + i.w / 2, i.y + i.h / 2];
const SCENES = {
  * ding(s) {
    const { H, p, o } = s, f = H.plan.front[0], y = H.bottom + T + 11, low = H.wh - 10, side = f.x > H.ww / 2 ? -1 : 1, off = side > 0 ? H.ww + 26 : -26, u = s.you = { x: f.x + side * 58, y: low, dir: side > 0 ? 'left' : 'right', actT: 0 }, go = (x, b, v) => { u.path = [x, b, v]; return () => !u.path; }, step = [f.x, f.r.y + f.r.h - 6];
    cam(s, f.x, H.bottom - 14); yield .5; yield go(f.x + side * 13, low, 26); yield go(f.x, y, 22); u.face = 'walk_up'; yield .35; sound('doorbell'); yield .5; hop(s); mark(s, 'fx_exclaim', .8);
    if (o.caught) { const at = walk(s, p, ...step, 90); yield .3; u.face = null; yield go(f.x + side * 15, y + 8, 60); u.face = side > 0 ? 'walk_left' : 'walk_right'; yield at; yield walk(s, p, f.x, H.bottom + T + 6, 60); face(p, side > 0 ? 'right' : 'left'); yield .7; u.face = 'wave'; u.actT = 0; yield* react(s); u.face = null; yield go(off, low, 40); }
    else { u.face = null; const at = walk(s, p, ...step, 52); yield go(off, low, 78); s.you = null; yield at; yield .3; yield walk(s, p, f.x, H.bottom + T + 7, 24); for (const d of ['left', 'right']) { face(p, d); yield .75; } yield* react(s); }
    s.you = null;
  },
  * lights(s) {
    const { H, p, o } = s, l = H.plan.items.find(i => /lamp/.test((i.k || '') + (i.hk || '')) && i.room === H.roomAt(p.x, p.y)), most = D.play.lights_most; let n = 0, last = 0, went = null; cam(s, p.x, p.y - 8); yield .4;
    const flip = () => { if (s.dim !== s.dimTo || n >= most) return; n++; s.dimTo = s.dimTo ? 0 : 1; sound('light_switch_1'); last = s.t; if (n === 1) { mark(s, 'fx_question', 1.4); face(p, 'up'); } };
    button(s, 'switch', flip); while (s.t < 30) { if (n && !went) { yield .8; went = l ? walk(s, p, ...H.clampIn(l.x + l.w / 2 + (p.x > l.x ? 12 : -12), l.y + l.h + 3), 24) : () => true; } if (n >= most || (n && s.t - last > 3.2)) break; if (!n && s.t > 8) flip(); yield .1; }
    unbutton(s); while (s.dim !== s.dimTo) yield .05; if (s.dimTo) { s.dimTo = 0; sound('light_switch_1'); } yield went; face(p, l && l.x > p.x ? 'right' : l ? 'left' : 'up'); yield .8; if (o.caught) { mark(s, 'fx_exclaim', .8); face(p, 'down'); yield .6; } yield* react(s);
  },
  // you nudge it down, they put it back. Two points win: yours for a nudge they didn't see, theirs for each time they look round and you'd done nothing. Nudge while they look: caught
  * thermo(s) {
    const { H, p } = s, P = D.play, A = thermoAt(H), th = s.th = { x: A.x, y: A.y, v: 0, me: 0, they: 0 }, near = H.clampIn(A.x, A.fy + 1), r = H.roomAt(A.x, A.fy + 2); let far = near, fd = -1, n = 0;
    for (const fx of [.12, .3, .5, .7, .88]) for (const fy of [.4, .6, .85]) { const q = H.clampIn(r.x + r.w * fx, r.y + r.face + (r.h - r.face) * fy), d = Math.min(70, Math.hypot(q[0] - A.x, q[1] - A.fy)); if (H.roomAt(...q) === r && d > fd) { fd = d; far = q; } }
    const between = ([a, b]) => a + (b - a) * rnd('th' + s.lot + S.day + n++), round = () => face(p, near[0] < p.x - 8 ? 'left' : near[0] > p.x + 8 ? 'right' : 'up'), away = () => face(p, near[0] < p.x - 8 ? 'right' : near[0] > p.x + 8 ? 'left' : 'down');
    let hit = false, look = false, seen = false; cam(s, (A.x + far[0]) / 2, (A.y + far[1]) / 2); yield walk(s, p, ...far, 40); away();
    button(s, 'nudge', () => { if (hit || seen || s.end != null) return; if (look) { seen = true; th.v = 1; sound('thermostat_beep'); return; } hit = true; th.v = 1; th.me++; sound('thermostat_beep'); });
    for (let first = true; s.t < 60; first = false) {
      const turn = s.t + (first ? P.first : between(P.away)); while (s.t < turn && !hit) yield .05;
      if (!hit) { mark(s, 'fx_question', P.tell + .5); yield P.tell; }
      if (!hit) { look = true; round(); const e = s.t + between(P.look); while (s.t < e && !seen) yield .05; look = false; if (seen) break; th.they++; away(); if (th.they >= P.thermo_need) break; continue; }
      yield .5; if (th.me >= P.thermo_need) break; mark(s, 'fx_exclaim', .8); round(); yield .4; yield walk(s, p, ...near, 40); face(p, 'up'); yield .45; th.v = 0; sound('thermostat_beep'); yield say(s, line(p.id, 'thermo_back')) * .6; yield walk(s, p, ...far, 32); away(); hit = false;
    }
    unbutton(s); s.end = seen ? 'caught' : th.me >= P.thermo_need ? 'you' : 'they'; s.o = decide(s.lot, p.id, 'thermo', seen); settle(s); const o = s.o;
    if (seen) { mark(s, 'fx_exclaim', .9); yield .7; yield* react(s); } else if (o.fresh || o.had) yield* react(s); else if (s.end === 'you') { mark(s, 'fx_question', 1.2); face(p, 'up'); yield .6; face(p, 'down'); yield say(s, line(p.id, 'thermo_you') || words(o, s.lot)); } else { hop(s); mark(s, 'fx_note', 1.4); face(p, 'down'); yield say(s, line(p.id, 'thermo_they') || words(o, s.lot)); }
    face(p, null);
  },
  * pictures(s) {
    const { H, p, o } = s, P = s.P; if (!P) return; const [a, b] = P, r = a.room; cam(s, b ? (mid(a)[0] + mid(b)[0]) / 2 : mid(a)[0], r.y + r.face + 10); yield .7; sound('pop');
    if (b) {
      const a0 = [a.x, a.y], b0 = [b.x, b.y]; trade(P); const a1 = [a.x, a.y], b1 = [b.x, b.y], t0 = s.t; s.fix = () => { [a.x, a.y] = a1; [b.x, b.y] = b1; };
      while (s.t - t0 < .9) { const k = Math.min(1, (s.t - t0) / .85), e = k * k * (3 - 2 * k), up = Math.sin(k * Math.PI) * 5; a.x = a0[0] + (a1[0] - a0[0]) * e; a.y = a0[1] + (a1[1] - a0[1]) * e - up; b.x = b0[0] + (b1[0] - b0[0]) * e; b.y = b0[1] + (b1[1] - b0[1]) * e + up; yield 0; } s.fix(); s.fix = null;
    } else trade(P);
    sound('set_down'); yield .5; const at = H.clampIn(mid(a)[0], a.room.y + a.room.face + 9), c = at[0] > p.x ? 1 : -1;
    if (!o.caught) { yield walk(s, p, ...H.clampIn(at[0] + c * 26, at[1] + 3), 48); yield .4; mark(s, 'fx_question', 1.6); yield .3; } yield walk(s, p, ...at, 34); face(p, 'up'); yield .9; for (const d of ['left', 'up']) { face(p, d); yield .5; } yield* react(s);
  },
  * couch(s) {
    const { H, p, o } = s, c = couchOf(H); if (!c) return; const q = placeFor(H, 'inch', s.seed), x0 = c.x, y0 = c.y, R = c.room, on = H.people.filter(z => z.spot && (H.spot(z.spot) || {}).item === c), [x1, y1] = q || [x0 + 2, y0]; H.buildGrid(); H.closePockets(); cam(s, c.x + c.w / 2, c.y + c.h / 2 - 4); yield .8;
    const put = (x, y) => { const dx = x - c.x, dy = y - c.y; shift(H, c, x, y, R); for (const z of on) { z.x += dx; z.y += dy; } }, t0 = s.t; s.fix = () => { put(q ? x1 : x0, q ? y1 : y0); H.buildGrid(); H.closePockets(); };
    sound('chair_creak'); H.addFx('dust', c.x + 3, c.y + c.h); while (s.t - t0 < .7) { const k = Math.min(1, (s.t - t0) / .65); put(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k); yield 0; } s.fix(); s.fix = null; yield .5; mark(s, 'fx_question', 1.4);
    const left = p.x < c.x + c.w / 2, seat = H.spots.find(z => z.item === c && !H.busy(z, p)); yield walk(s, p, ...H.clampIn(c.x + c.w / 2 + (left ? -20 : 20), c.y + c.h + 7), 26); face(p, left ? 'right' : 'left'); yield 1.1; yield* react(s); yield* home(s, seat && seat.id);
  }
};
// they lost the war: under a blanket for the rest of the day
const wrapped = (H, p) => { try { const b = BITS.list().find(x => /burrito/i.test(x.name || '')); if (b && !p.bit) BITS.begin(H, p, b); } catch (e) {} };
function settle(s) {      // the thermostat's, once, whenever it's over
  if (s.id !== 'thermo' || s.done) return; s.done = 1; if (s.end === 'they' && !s.o.fresh && !s.o.had) s.o.how = 'delighted'; if (commit(s.lot, s.o) && s.end === 'you') { rec(s.lot).cold = S.day; G.save(); }
}
function step(s, dt) {
  s.t += dt; const H = s.H, p = s.p, u = s.you; if (s.dim !== s.dimTo) { const v = dt / .55; s.dim = s.dim < s.dimTo ? Math.min(s.dimTo, s.dim + v) : Math.max(s.dimTo, s.dim - v); }
  p.hz = s.hop && s.t - s.hop < .36 && !uk.still() ? Math.sin((s.t - s.hop) / .36 * Math.PI) * 5 : 0; H.talkT = 20; BITS.touch(H);
  if (u) { u.actT += dt; if (u.path) { const [x, y, v] = u.path, dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy), m = v * dt; u.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; if (d <= m) { u.x = x; u.y = y; u.path = null; } else { u.x += dx / d * m; u.y += dy / d * m; } } }
  if (s.until) { if (!s.until()) return; s.until = null; } else if (s.wait > 0 && (s.wait -= dt) > 0) return;
  const r = s.run.next(); if (r.done || s.t > 90) return finish(); if (typeof r.value === 'function') s.until = r.value; else s.wait = r.value || 0;
}
export function finish(gone) {
  const s = WIN; if (!s) return; WIN = null; const { H, p, ui } = s; if (s.id === 'thermo' && s.end == null) s.end = 'they'; settle(s); if (s.back) s.back.remove(); if (s.arrow) s.arrow.style.visibility = ''; clearInterval(s.dog); if (s.fix) try { s.fix(); } catch (e) {} p.gst = null; p.hz = 0; if (gone || H.lotId !== s.lot) return;
  if (p.state === 'walk' || !p.spot) { const w = H.routineSpot(p.id), z = s.spot && H.spot(s.spot); H.goDo(p, z ? z.use : w === 'away' ? 'couch' : w); } else { p.state = 'act'; p.timer = 1.5; p.after = null; }
  if (s.end === 'you') wrapped(H, p); if (!s.close) H.zoomWhole(); if (ui.refresh) ui.refresh(); if (showing(s.lot)) ui.renderHousePanel();
}
// ---- a clear sheet over the house while one plays: a tap to skip, or its one button (well above the bottom of the screen)
function overlay(s) {
  const b = s.back = document.createElement('div'); b.id = 'gstWin'; b.style.cssText = 'position:fixed;inset:0;z-index:9000;touch-action:none;user-select:none;-webkit-user-select:none'; b.innerHTML = '<div style="position:absolute;left:0;right:0;bottom:108px;display:flex;gap:8px;justify-content:center;align-items:center;padding:0 12px"></div>'; s.bar = b.firstChild;
  if (!['lights', 'thermo'].includes(s.id)) { s.bar.style.cssText += ';bottom:auto;top:98px'; s.bar.innerHTML = `<span style="background:rgba(43,35,64,.78);color:#fdf3d8;padding:6px 12px">${esc(W('skip'))}</span>`; b.onclick = () => { if (WIN === s && s.t > .5) finish(); }; }
  s.arrow = document.getElementById('houseArrow'); if (s.arrow) s.arrow.style.visibility = 'hidden'; document.body.appendChild(b); s.dog = setInterval(() => { if (WIN !== s) clearInterval(s.dog); else if (!showing(s.lot)) finish(true); }, 400);
}
function button(s, k, f) {
  s.bar.innerHTML = `<button class="btn plain" data-g="stop" style="min-height:52px;min-width:104px">${esc(W('stop'))}</button><button class="btn gold" data-g="do" style="min-height:52px;min-width:172px">${esc(W(k))}</button>`; s.press = () => { if (WIN === s) f(); };
  s.bar.querySelector('[data-g=do]').addEventListener('pointerdown', e => { e.preventDefault(); if (s.press) s.press(); }); s.bar.querySelector('[data-g=stop]').onclick = () => { if (WIN === s) finish(); };
}
const unbutton = s => { s.press = null; s.bar.innerHTML = ''; };

// ---------------------------------------------------------------- drawing: the little you, the thermostat, the dark, the marks, and the ghost's name card
let lookKey = null, strip = null;
const myStrip = ui => { const l = ui.myLook && ui.myLook(); if (!l || !ME.ready()) return null; const k = JSON.stringify(l); if (k !== lookKey) { lookKey = k; strip = ME.bake(ME.fixLook(JSON.parse(k)), false); } return strip; };
const R_ = (c, k, x, y, w, h) => { c.fillStyle = k; c.fillRect(x, y, w, h); };
export function cardSpot(H) { const L = H.plan.items.filter(i => i.layer === 'solid' && !i.on && i.w >= 12 && i.room && !i.room.out), t = L.find(i => /table/.test(i.k) && !/night|lamp|tarot/.test(i.k)) || L.find(i => /^(desk|counter|dresser)/.test(i.k)); return t ? { x: Math.round(t.x + t.w * .72 - 4), y: Math.round(t.y - 1), sort: t.sort + .35 } : null; }
function drawIn(H, ctx, items) {
  if (!D || !S || H.home || !H.plan) return; const s = WIN && WIN.H === H ? WIN : null, add = (y, f) => items.push({ y, f });
  if (ghostOf(H.lotId)) { if (!H._gcard || H._gcard.plan !== H.plan) H._gcard = { plan: H.plan, a: cardSpot(H) }; const a = H._gcard.a; if (a) add(a.sort, () => { R_(ctx, INK, a.x - 1, a.y - 1, 10, 7); R_(ctx, '#fffdf2', a.x, a.y, 8, 5); R_(ctx, '#8a84a0', a.x + 1, a.y + 1, 6, 1); R_(ctx, '#8a84a0', a.x + 2, a.y + 3, 4, 1); }); }
  if (!s) return; const u = s.you, h = s.th, im = u && myStrip(s.ui);
  if (im) add(u.y + .5, () => { const an = u.path ? 'walk_' + u.dir : u.face || 'idle', [fi, fl] = ME.meFrame(an, !u.path && /^walk/.test(an) ? 0 : u.actT); ctx.fillStyle = 'rgba(43,35,64,.3)'; ctx.beginPath(); ctx.ellipse(Math.round(u.x), Math.round(u.y) + .5, 6, 2.2, 0, 0, 7); ctx.fill(); ME.drawMeFrame(ctx, im, fi, fl, u.x, u.y); });
  if (s.dim > 0) add(1e6, () => { for (const r of H.rooms) if (!wet(r)) R_(ctx, `rgba(20,16,44,${(s.dim * .62).toFixed(3)})`, r.x, r.y, r.w, r.h); });
  if (h) add(1e6 + 1, () => { R_(ctx, INK, h.x - 4, h.y - 8, 9, 10); R_(ctx, '#efe6cf', h.x - 3, h.y - 7, 7, 8); R_(ctx, h.v ? '#3d8fe0' : '#e0603a', h.x - 2, h.v ? h.y - 3 : h.y - 6, 5, h.v ? 3 : 6); if (s.end == null) for (const [n, col, x0] of [[h.me, '#3d8fe0', h.x - 15], [h.they, '#e0603a', h.x + 7]]) for (let i = 0; i < D.play.thermo_need; i++) { R_(ctx, INK, x0 + i * 5, h.y - 6, 5, 5); R_(ctx, i < n ? col : '#efe6cf', x0 + 1 + i * 5, h.y - 5, 3, 3); } });
  if (s.mark && s.t < s.mark.end) add(1e6 + 2, () => drawFx(ctx, s.mark.k, s.p.x + 8, s.p.y - 19 - (s.p.hz || 0)));
}

// ---------------------------------------------------------------- every morning: a line about the couch, a text now and then, and a bell rung back
export function morning(d, news) {
  if (!D || !S.ghost) return; const s = S.ghost, P = D.play, C = P.couch_days;
  for (const l of Object.keys(s.h)) {
    const h = rec(l); if (!h) { delete s.h[l]; continue; } const o = { address: addr(l), ghost: h.g }, w = h.who, five = FIVE.includes(w) || F.isMinor(w);
    if (h.couch != null) { const a = d - h.couch, k = a === C[1] ? h.sil : a === C[2] && h.sil ? 'back' : null; if (k) news.push({ t: 'good', text: fill(pick('news' + k, D.news[k]), o) }); if (a === C[1] && h.sil === 'lawn') paper('lawn', l, o); if (a > C[2]) { delete h.couch; delete h.sil; } }
    if (h.pics != null && d - h.pics >= P.picture_days) delete h.pics; if (h.onto <= d) delete h.onto; if (h.cold < d) delete h.cold;
    if (h.g && !h.gt && h.gd < d) { h.gt = 1; if (!five && text(w, 'ghost', null, o)) s.tx = d; } const x = h.tx; if (!x || x[0] >= d) continue; delete h.tx; if (five || x[0] !== d - 1) continue;
    if (x[1] === 'delighted' && MM.groupOf(w) === 'loud' && h.n >= P.ring_back_after && STF.askBack('knock', l)) continue;
    if (D.text[x[1]] && !(s.tx != null && d - s.tx < P.text_gap) && rnd('tx' + l + d) < P.text_chance && text(w, x[1], x[2], o)) s.tx = d;
  }
}

export function install(UI, HouseView) {
  const H = HouseView.prototype, P = UI.prototype, wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { return f.call(this, was, a); }; };
  wrap(H, 'loadPlan', function (was, a) { const r = was.apply(this, a); try { settleHouse(this); } catch (e) { console.error('ghost', e); } return r; });
  wrap(H, 'open', function (was, a) {
    HV = this; if (WIN) finish(true); const r = was.apply(this, a), lot = a[0], h = D && rec(lot), k = this._gc; if (!h) return r;
    if (h.cold === S.day) { const p = whoFor(this); if (p && !inPrivate(this, p)) wrapped(this, p); }
    if (k && h.cs !== S.day && allowed(lot)) setTimeout(() => { if (this.lotId !== lot || WIN) return; const p = whoFor(this), l = p && !inPrivate(this, p) && !p.bubble && line(p.id, 'couch_' + k); if (l) { h.cs = S.day; this.say(p, l); } }, 1500); return r;
  });
  wrap(H, 'openHome', function (was, a) { if (WIN) finish(true); return was.apply(this, a); });
  wrap(H, 'close', function (was, a) { if (WIN) finish(true); return was.apply(this, a); });
  wrap(H, 'update', function (was, a) { const s = WIN; if (s && s.H === this) try { step(s, a[0]); } catch (e) { console.error('ghost scene', s.id, e); finish(); } return was.apply(this, a); });
  wrap(H, 'think', function (was, a) { if (WIN && WIN.H === this) { a[0].timer = 1; return; } return was.apply(this, a); });
  // standing and looking one way: the first frame of that walk
  const looks = p => p.gst && p.gst !== 'down' && !p.me && !p.bubble && !p.bit && p.state === 'wait';
  wrap(H, 'personAnim', function (was, a) { const p = a[0], n = looks(p) && this.personSet(p) + '_walk_' + p.gst; return n && hasAnim(n) ? [n + '_0', -1] : was.apply(this, a); });
  wrap(H, 'meAnim', function (was, a) { return looks(a[0]) ? ['walk_' + a[0].gst, 0] : was.apply(this, a); });
  wrap(H, 'drawItem', function (was, a) { const [c, it] = a; if (!it._tilt) return was.apply(this, a); const x = it.x + it.w / 2, y = it.y + 1; c.save(); c.translate(x, y); c.rotate(.21); c.translate(-x, -y); was.apply(this, a); c.restore(); });
  wrap(G.PERK, 'yard', function (was, a) { was.apply(this, a); try { drawIn(...a); } catch (e) { console.warn('ghost draw', e); } });
  // their page: who else lives there
  wrap(P, 'tenantStatus', function (was, a) { const r = was.apply(this, a), g = !F.isMinor(a[0]) && ghostOf((S.tenants[a[0]] || {}).house); return g ? r + `<div class="tags"><span class="tag good">${esc(W('lives', { ghost: g }))}</span></div>` : r; });
  STF.addStuff(rows); G.mornings.push(morning);
}
