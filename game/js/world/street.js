// The little-world scenes out on the real map (Clover, 2026-12-24). Same stage as the houses (stage.js, never shown): each
// scene file runs unchanged and its people and things are drawn onto the map, shifted so the stage's sidewalk line sits on
// a real sidewalk (or its grass on Creek Park's grass). No set, no camera, no zoom: the map's own street is the set.
//  - Its own pack (w2.js + assets/world/w2.png), fetched a little after the map is up. MAP in w2.js (place.py) says where
//    each scene fits: every foot on a clear part of the walk, away from posts, hydrants, crossings and signs, and the last
//    spot in front of plain lawn. Every neighborhood but Commerce Row; the park ones only in Creek Park.
//  - At most 2 at once, only on screen, only at zoom 1.1 or closer, about one every 40 to 90 s of looking at the map.
//    The same scene doesn't come back for a week of game days.
//  - Nobody pops in or out: they walk in from off screen (or wait off screen with their things already there, until you
//    look), and walk off screen at the end. Things left on the ground go once they're off screen.
//  - Everything stops while anything is open over the map (a menu, a window, a text, a cutscene, a mini-game, the clouds,
//    Next Day). A new day or another neighborhood clears them all while the screen is covered.
//  - Taps and drags are the map's: scene people are never in the map's tap lists. Nothing is saved.
//  - The real people's own scenes (kind 'home', Rook 12-24): only on the front walk of the house where they live now, only
//    when everybody in it is home, free and looks the way the game draws them today. Their own slot (its own timer, one at a
//    time, one a day per house). They come out of their own door (or from where they were standing by it, the map's own
//    figure of them steps aside for the scene) and go back the same way; nobody else comes near the house to do it. Opening
//    any house, a new day or another neighborhood ends it at once, and the map's own figures are back where they were.
//  - The eye scenes (Rook 12-24): the big ones that don't fit. The map's own little figures stand or walk at the spot in a
//    small version and a small eye floats over them; a tap plays the scene big in its own window (eye.js, its pack w3.js,
//    loaded only when an eye is about to show). Here: which one, where, when. At most one, one or two a game day.
//  - Nothing (scene or eye) starts where the floating phone or the top buttons would cover it.
// mapview.js calls attach(map) once, then update(dt) and draw(ctx) every frame, busy() for its street talk, tap(x, y) first
// on every tap, drawTop(ctx, k) in screen space last, holding() (the map waits while a scene's window is open).
import * as ST from './stage.js';
import { S, D } from '../game.js';
import * as G from '../game.js';
import * as PMK from '../peoplemaker.js';
import { momentIdle } from '../fix/opening.js';
import * as CV from '../cedarvale.js';
import * as SND from '../sounds.js';
import { SP, hasAnim, animFrame, drawPersonFrame } from '../sprites.js';
import * as ME from '../me.js';
import { personCanvas } from '../pixel.js';
import { atWork } from '../biz/own.js';
import { buttonSpot } from '../calm.js';   // (Basil)

const W = { ready: false, defs: {}, map: null, seen: {}, kits: {}, homeDay: {} };
const SPEED = 26, PETSPEED = 30, MAXRUN = 2;
const TEST = /[?&]test=clover_/.test(location.search) && !/[?&]clover_auto=1/.test(location.search);   // (my picture pages start their own; the game's tests get them as usual)
const OFFDAYS = 7;
const NIGHTTOO = new Set([133]);   // by day, but the goodbye that never ends can go on into the night (in its own scene night falls)
// light and sparks that belong to a piece of the stage's own street the map hasn't got (139: the lamp post he backs into, and
// its light blinking on at the end): left off on the map, where there's no lamp post there
const NOSET = new Set([139]);
let R = [];                      // the scenes going now
let homeAt = 0, lastTick = 0; const homeDay = W.homeDay;   // the real people's slot: when it next looks, and the day each house last had one
let M = null, T0 = 0, nextAt = 0, lastHood = null, lastDay = null;
const rnd = (a, b) => a + Math.random() * (b - a);
// the stage's sidewalk is 10 px deep, the map's 4: feet 80..88 on the stage land on the walk's 4 rows (never the curb)
const feetY = y => (y >= 76 && y <= 92 ? 84 + Math.max(-2, Math.min(1, Math.round((y - 84) * 0.375 - 0.4))) : y);
const REALRE = /^lg_(phil|baileys|hannah|alexis|pablo)(_|$)/;
function realOrKid(id) {
  if (REALRE.test(String(id))) return true;
  try { if (PMK.alwaysDressed(id) || PMK.isMinor(id) || PMK.isProtected(id)) return true; } catch (e) {}
  for (const h of (D.people && D.people.households) || []) for (const q of h.people || []) if (q && q.id === id && (q.minor || q.protected || q.friend)) return true;
  return false;
}

export async function attach(map) {
  M = map;
  try {
    await ST.ready();
    const mod = await import('./w2.js');
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'assets/world/w2.png'; });
    // the pack's kits get their own names, so the house pack (w1) and this one never trade art
    const kits = {}; for (const [k, v] of Object.entries(mod.ART.kits)) kits[k + '~w2'] = v;
    ST.addPack(Object.assign({}, mod.ART, { kits, stage: undefined }), img);
    W.map = mod.MAP;
    for (const [k, mk] of Object.entries(mod.SCENES)) {
      const n = +k; if (!W.map.scenes[n]) continue;
      const def = mk(); def.n = n; def.art = (def.art || []).map(a => a + '~w2'); await ST.prepDef(def); W.defs[n] = def;
    }
    W.ready = true;
  } catch (e) { console.warn('map scenes', e); }
  T0 = M.t; nextAt = M.t + rnd(12, 20); homeAt = M.t + rnd(25, 45);
  W.setprops = new Set((W.map && W.map.setprops) || []);
  E.at = M.t + rnd(30, 70);
  return { update, draw, busy, clear, running: () => R, start: forceStart, ready: () => W.ready, W, can: candidates, paused, fits, homeLot, homeCan: homeCandidates,
    tap: eyeTap, drawTop: eyeTop, holding: eyeHolding, eye: forceEye, eyeCan: eyeCandidates, eyePlaces, eyeLot, E, EYES };
}

// ------------------------------------------------------------------------------------------------ when they may go
function paused() {
  const ui = M.ui;
  if (!ui || ui.screen !== 'map' || ui.quiet || ui.sleeping || ui.inShift || window.__freeze || document.hidden) return true;
  if (E.cur && E.cur.open) return true;
  try { if (!momentIdle(ui)) return true; } catch (e) {}
  return false;
}
function view() {
  const v = M.v, [x0, y0] = v.sw(0, 0), [x1, y1] = v.sw(v.W, v.H), [, yt] = v.sw(0, 70), [, yb] = v.sw(0, v.H - 120);
  return { x0, y0, x1, y1, yt, yb };
}
const hood = () => (D.map && D.map.hood) || 'midtown';
function weatherNow() { try { return G.weatherToday(); } catch (e) { return 'clear'; } }
function whenOk(m) {
  const night = (S.energy || 0) <= 0, we = weatherNow();
  if (m.when === 'night') return night && we !== 'rain' && we !== 'snow';
  if (m.when === 'rain') return !night && we === 'rain';
  if (m.when === 'wind') return !night && we === 'wind';
  if (night) return NIGHTTOO.has(m.n) && we !== 'rain' && we !== 'snow';
  return we !== 'rain';
}
export function busy() { return R.some(r => r.phase !== 'armed' && r.phase !== 'left'); }
export function clear() { R.forEach(r => { SND.hush('map_' + r.n); giveBack(r); }); R = []; }

// ------------------------------------------------------------------------------------------------ where
// every placement of scene n that works right now: on screen (or, for one with things already lying there, just off it)
function places(n, armedOk = true) {
  const m = W.map.scenes[n], V = view(), h = hood(), out = [];
  const armed = m.start.armed && armedOk;
  if (m.kind === 'street') {
    for (const [y, wx0, wx1, dxs] of (m.at[h] || [])) {
      if (y < V.yt || y > V.yb) continue;
      for (const dx of dxs) {
        const lo = m.span[0] + dx, hi = m.span[1] + dx;
        const offS = hi < V.x0 - 12 && hi > V.x0 - 220 || lo > V.x1 + 12 && lo < V.x1 + 220;
        if (armed ? !offS : !onScreenBox(m, dx, V)) continue;
        // a way in from off screen along this walk
        if (!(wx0 < V.x0 - 16 || wx1 > V.x1 + 16)) continue;
        out.push({ n, kind: 'street', y, wx0, wx1, dx, dy: y - 84, lo, hi, ylo: y - 20, yhi: y + 2 });
      }
    }
  } else if (h === 'midtown') {
    for (const [dx, dy] of m.park || []) {
      const lo = m.span[0] + dx, hi = m.span[1] + dx, yc = 84 + dy;
      if (yc < V.yt || yc > V.yb) continue;
      const offS = hi < V.x0 - 12 && hi > V.x0 - 220 || lo > V.x1 + 12 && lo < V.x1 + 220;
      if (armed ? !offS : !onScreenBox(m, dx, V)) continue;
      out.push({ n, kind: 'park', y: yc, wx0: -1e9, wx1: 1e9, dx, dy, lo, hi, ylo: yc - 30, yhi: yc + 12 });
    }
  }
  return out.filter(p => clearOf(p, m));
}
// on screen enough: where everybody starts is well inside, and the whole scene is inside or at most 24 px past an edge
function onScreenBox(m, dx, V) {
  const lo = m.span[0] + dx, hi = m.span[1] + dx, s0 = m.span0 || m.span;
  return s0[0] + dx >= V.x0 + 14 && s0[1] + dx <= V.x1 - 14 && lo >= V.x0 - 24 && hi <= V.x1 + 24;
}
// not in front of a house where the real people (or a kid) live, not where a map walker paces or stands, not on another scene
function clearOf(p, m) { const ok = clear0(p, m); if (W.why) W.why[ok] = (W.why[ok] || 0) + 1; return ok === 'ok'; }
function clear0(p, m) {
  const pad = 12;
  // never in front of a school, its grounds or a playground (place.py's list, from looking at every neighborhood's map)
  for (const [x0, y0, x1, y1] of (W.map.keep && W.map.keep[hood()]) || []) if (p.hi >= x0 && p.lo <= x1 && p.yhi >= y0 && p.ylo <= y1) return 'school or playground';
  for (const l of (D.map && D.map.lots) || []) {
    const sp = l.street_point; if (!sp || Math.abs(sp[1] - p.y) > 8) continue;
    if (l.x + l.w + 4 < p.lo - pad || l.x - 4 > p.hi + pad) continue;
    let ids = []; try { ids = G.tenantsIn(l.id); } catch (e) {}
    if (ids.some(realOrKid) && l.id !== p.lot) return 'real people live there';
    // Cedarvale: a lot nobody's built on (its LOT sign in the meadow) or a building site (the sold sign, lumber, a digger)
    try { if (CV.bare(l.id)) return 'cedarvale lot sign or site'; } catch (e) {}
    // a For Sale sign right behind where somebody ends up
    if (S.sale && S.sale[l.id] != null && l.door && p.kind !== 'park') for (const x of m.last || []) { const X = x + p.dx; if (X + 5 >= l.door[0] + 6 && X - 5 <= l.door[0] + 19) return 'for sale sign'; }
  }
  // not under a street's name sign (they're drawn over everything; screen sized, so bigger on the map the further out you are)
  const z = Math.max(1.1, M.v.z * 0.85);
  for (const st of (D.map && D.map.streets) || []) {
    if (st.kind === 'alley') continue;
    const hw = ((String(st.label || st.name).length + 8) * 7 + 16) / 2 / z, hz = 10 / z;   // (the sign also says " · Lv 4")
    for (const q of st.labels || []) if (q[1] - hz < p.yhi && q[1] + hz > p.ylo && q[0] - hw < p.hi + 6 && q[0] + hw > p.lo - 6) return 'street sign';
  }
  for (const w of M.walkers) {
    if (p.fam && p.fam.has(w.who)) continue;   // (their own family by their own door)
    if (Math.abs(w.y - p.y) > 10 && !(p.kind === 'park' && w.y > p.ylo - 6 && w.y < p.yhi + 6)) continue;
    const a = Math.min(w.a == null ? w.x : w.a, w.x) - pad, b = Math.max(w.b == null ? w.x : w.b, w.x) + pad;
    if (b >= p.lo && a <= p.hi) return 'a map walker';
  }
  for (const r of R) if (Math.abs(r.p.y - p.y) < 24 && r.p.hi + 24 >= p.lo && r.p.lo - 24 <= p.hi) return 'another scene';
  if (E.cur && E.cur.p !== p && Math.abs(E.cur.p.y - p.y) < 24 && E.cur.p.hi + 24 >= p.lo && E.cur.p.lo - 24 <= p.hi) return 'another scene';
  // (Rook 12-24) never where the floating phone or the top buttons are: that right-hand corner stays clear
  if (!counting && underButtons(p.lo, p.ylo, p.hi, p.yhi)) return 'under the phone or the top buttons';
  return 'ok';
}

// how many places scene n has in this neighborhood once the street signs, the real people's houses and the map walkers are
// left out (wherever the camera is; for the hand-in counts)
function fits(n) { counting = true; try { return fits0(n); } finally { counting = false; } }
function fits0(n) {
  const m = W.map.scenes[n], h = hood(); let k = 0;
  if (m.kind === 'home') { const lot = homeLot(n), row = lot && ((m.home || {})[h] || {})[lot], fam = new Set(Object.keys(S.tenants || {}).filter(t => lot && S.tenants[t].house === lot)); let k2 = 0; if (!row) return { all: 0, ok: 0, lot };
    for (const dx of row[3]) { const p = { n, kind: 'home', y: row[0], dx, dy: row[0] - 84, lo: m.span[0] + dx, hi: m.span[1] + dx, ylo: row[0] - 20, yhi: row[0] + 2, lot, fam }; if (clear0(p, m) === 'ok') k2++; } return { all: row[3].length, ok: k2, lot }; }
  const rows = m.kind === 'street' ? (m.at[h] || []).flatMap(([y, wx0, wx1, dxs]) => dxs.map(dx => ({ y, wx0, wx1, dx, dy: y - 84, ylo: y - 20, yhi: y + 2 })))
    : h === 'midtown' ? (m.park || []).map(([dx, dy]) => ({ y: 84 + dy, dx, dy, ylo: 84 + dy - 30, yhi: 84 + dy + 12 })) : [];
  for (const p of rows) { p.n = n; p.kind = m.kind; p.lo = m.span[0] + p.dx; p.hi = m.span[1] + p.dx; if (clear0(p, m) === 'ok') k++; }
  return { all: rows.length, ok: k };
}
// the floating phone (right-hand edge, from the top down to about 200 px) and the top buttons (90 px, with the neighborhood
// and "problem" buttons): a box of the map
// (world) that would be under any of them on screen right now
let counting = false;
function underButtons(x0, y0, x1, y1) {
  const v = M.v, [a, b] = v.ws(x0, y0), [c, d] = v.ws(x1, y1);
  if (b < 92) return true;
  return (c > v.W - 82 && b < 200) || buttonSpot(v, a, b, c, d);   // ...nor under Detective Tingle's magnifying glass, bottom right (Basil)
}
// ------------------------------------------------------------------------------------------------ starting one
function candidates() {
  const day = S.day || 1, out = [];
  for (const k of Object.keys(W.defs)) {
    const n = +k, m = W.map.scenes[n]; m.n = n;
    if (m.kind === 'home') continue;   // (their own slot, below)
    if (W.seen[n] != null && day - W.seen[n] < OFFDAYS) continue;
    if (!whenOk(m)) continue;
    out.push(n);
  }
  return out;
}
function pickAndStart() {
  const ns = candidates().sort(() => Math.random() - 0.5);
  for (const n of ns) {
    const ps = places(n); if (!ps.length) continue;
    begin(ps[Math.floor(Math.random() * ps.length)]);
    return true;
  }
  return false;
}
// ------------------------------------------------------------------------------------------------ the real people's own scenes
// the look the game gives them today (houseview.js sprId: Kelly's cap one day in two, Dez's 4 jersey on Sundays...)
function lookToday(id) {
  const m = String(id).match(/^lg_([a-z]+)_?([a-z]*)/); if (!m) return null;
  const L = m[1], first = m[2] || L, by = ((SP.legends && SP.legends.notes && SP.legends.notes.by_legend) || {})[L] || {};
  let v = by[first] || by[L] || null;
  if (Array.isArray(v)) v = L === 'baileys' && first === 'dez' && /^sun/i.test(G.weekday ? G.weekday(S.day || 1) : '') ? v[0] : v[(S.day || 0) % v.length];
  return v;
}
// where scene n can be today: the one house where everybody in it lives, they're all home, and today's looks are the scene's
function homeLot(n) {
  const m = W.map.scenes[n], def = W.defs[n]; if (!m || m.kind !== 'home' || !def) return null;
  const ids = (m.who || []).filter(w => w && !String(w).startsWith('pet:'));
  let lot = null;
  for (const id of ids) {
    const t = S.tenants && S.tenants[id]; if (!t || !t.house) return null;
    if (lot && t.house !== lot) return null; lot = t.house;
    try { if (atWork(id)) return null; } catch (e) {}
    const i = m.who.indexOf(id), want = (def.cast || [])[i]; if (typeof want === 'string' && lookToday(id) !== want) return null;
  }
  // Bear lives with the Baileys: a scene with only him in it goes to their house
  if (!lot && (m.who || []).includes('pet:bear')) { const b = Object.keys(S.tenants || {}).find(t => /^lg_baileys_/.test(t) && S.tenants[t].house); lot = b ? S.tenants[b].house : null; }
  if (!lot || !G.owned(lot)) return null;
  return lot;
}
function homeCandidates() {
  const day = S.day || 1, out = [];
  for (const k of Object.keys(W.defs)) {
    const n = +k, m = W.map.scenes[n]; if (!m || m.kind !== 'home') continue; m.n = n;
    if (W.seen[n] != null && day - W.seen[n] < OFFDAYS) continue;
    if (!whenOk(m)) continue;
    const lot = homeLot(n); if (!lot || homeDay[lot] === day) continue;
    out.push(n);
  }
  return out;
}
function homePlaces(n, lot) {
  const m = W.map.scenes[n], V = view(), h = hood(), row = ((m.home || {})[h] || {})[lot]; if (!row) return [];
  const [y, wx0, wx1, dxs, dX, dY] = row, out = [];
  if (y < V.yt || y > V.yb) return out;
  const strangers = (m.who || []).some((w, i) => !w && i < W.defs[n].cast.length);
  const fam = new Set(Object.keys(S.tenants || {}).filter(t => S.tenants[t].house === lot));
  for (const dx of dxs) {
    if (!onScreenBox(m, dx, V)) continue;
    if (strangers && !(wx0 < V.x0 - 16 || wx1 > V.x1 + 16)) continue;   // (whoever isn't family needs a way in from off screen)
    out.push({ n, kind: 'home', y, wx0, wx1, dx, dy: y - 84, lo: m.span[0] + dx, hi: m.span[1] + dx, ylo: y - 20, yhi: y + 2, lot, door: [dX, dY], fam });
  }
  return out.filter(p => clearOf(p, m));
}
function pickHome() {
  for (const n of homeCandidates().sort(() => Math.random() - 0.5)) {
    const ps = homePlaces(n, homeLot(n)); if (!ps.length) continue;
    begin(ps[Math.floor(Math.random() * ps.length)]); return true;
  }
  return false;
}
// the map's own figures of the people in it go back where they were standing (once; never twice)
function giveBack(r) {
  if (!r.home) return;
  for (const q of r.home.aside) Object.assign(q.w, q.orig);
  for (const w of r.home.stash.splice(0)) if (!M.walkers.some(q => q.who === w.who)) M.walkers.push(w);
  r.home.held.clear();
}
// one of the map's own figures, drawn the way mapview.js draws it (so the figure walking to the door is the same one)
function drawFigure(ctx, w, alpha) {
  if (alpha <= 0) return;
  ctx.save(); if (alpha < 1) ctx.globalAlpha = alpha;
  try {
    const look = w.look || (!hasAnim(w.who + '_idle') && G.cast(w.who).look);
    if (look && ME.ready()) {
      if (!w.fixed || w.fixed.src !== look) w.fixed = { src: look, look: ME.fixLook(look) };
      const an = w.sp ? (w.dir > 0 ? 'walk_right' : 'walk_left') : 'idle';
      const [fi, flip] = ME.meFrame(ME.hasMeAnim(an) ? an : 'idle', M.t);
      ME.drawMeFrame(ctx, ME.bake(w.fixed.look, false), fi, flip, w.x, w.y);
    } else if (hasAnim(w.who + '_idle')) {
      drawPersonFrame(ctx, animFrame(w.sp ? w.who + (w.dir > 0 ? '_walk_right' : '_walk_left') : w.who + '_idle', M.t), w.x, w.y);
    } else {
      const lk = Object.assign({ id: w.who }, G.cast(w.who)), pc = personCanvas(lk, w.sp ? 'walk' : 'stand', { frame: w.sp ? Math.floor(M.t * 6) % 4 : 0 });
      ctx.drawImage(pc, Math.round(w.x - 7), Math.round(w.y - 17));
    }
  } catch (e) {}
  ctx.restore();
}
// the family stepping indoors before (state 'in') and back out after ('out'), through their own door
function stepFamily(r, dt) {
  let all = true;
  for (const q of r.home.aside) {
    const w = q.w;
    if (q.state === 'out' && q.wait > 0) { q.wait -= dt; all = false; continue; }
    if (q.state === 'in' || q.state === 'out') {
      if (q.state === 'out') q.alpha = Math.min(1, q.alpha + dt * 4);
      const d = q.tx - w.x;
      if (Math.abs(d) > 0.3) { w.sp = 1; w.dir = d > 0 ? 1 : -1; w.x += Math.sign(d) * Math.min(Math.abs(d), SPEED * 0.7 * dt); }
      else {
        w.x = q.tx; w.sp = 0;
        if (q.state === 'in') { q.alpha -= dt * 4; if (q.alpha <= 0) { q.alpha = 0; q.state = 'inside'; } }
        else if (q.alpha >= 1) {   // back where they were: the map has them again
          q.state = 'back'; Object.assign(w, q.orig);
          const i = r.home.stash.indexOf(w); if (i >= 0) r.home.stash.splice(i, 1); r.home.held.delete(w.who);
          if (!M.walkers.some(o => o.who === w.who)) M.walkers.push(w);
        }
      }
    }
    if (q.state === 'in' || q.state === 'out') all = false;
  }
  return all;
}
function dropRun(r) { SND.hush('map_' + r.n); giveBack(r); const i = R.indexOf(r); if (i >= 0) R.splice(i, 1); }
// tests and the picture page: this scene, here (or the first place that works)
function forceStart(n, o = {}) {
  if (!W.defs[n]) return null;
  if (W.map.scenes[n].kind === 'home') { const lot = o.lot || homeLot(n); let ps = lot ? homePlaces(n, lot) : []; if (o.pick) ps = ps.filter(o.pick); return ps.length ? begin(o.first ? ps[0] : ps[Math.floor(ps.length / 2)]) : null; }
  let ps = places(n, o.armed !== false); if (!ps.length && o.any) ps = places(n, false);
  if (o.pick) ps = ps.filter(o.pick);
  if (!ps.length) return null;
  return begin(o.first ? ps[0] : ps[Math.floor(ps.length / 2)]);
}
function recolor(s, n) {
  for (const a of s.actors) {
    const L = a.lk; if (!L) continue;
    // no red caps on anybody
    const c = L.hat_color || [0, 0, 0];
    if (L.hat && /cap/.test(L.hat) && c[0] > 140 && c[1] < 110 && c[2] < 110) { L.hat_color = [62, 92, 150]; a._strips = null; a._me = null; }
    // the poses with no kilt or long skirt drawn for them
    if ((n === 65 || n === 133 || n === 138) && /kilt|long_skirt/.test(L.bottom || '')) { L.bottom = 'pants'; a._strips = null; a._me = null; }
  }
}
function begin(p) {
  const def = W.defs[p.n], m = W.map.scenes[p.n], s = ST.makeScene(def, 1);
  recolor(s, p.n);
  const r = { p, m, s, n: p.n, T: { dx: p.dx, dy: p.dy, mir: false, c: 64 }, phase: m.start.armed ? 'armed' : 'enter', acc: 0, t0: M.t, offT: 0, hood: hood(), day: S.day,
    start: s.actors.map(a => ({ a, x: a.x, y: a.y, dir: a.dir, pn: a.pn, po: a.po, hid: a.hidden })), shows: (m.shows || []).map(q => Object.assign({ on: false, done: false }, q)), exits: new Map(), follow: new Map(), lastSeen: M.t };
  // the bubble lines go through the map's own bubbles, one at a time
  const say0 = s.say.bind(s);
  s.say = (a, text, secs = 1.4) => { say0(a, text, secs); if (!M.bubs.length) { const w = { who: 'walker_1', x: 0, y: 0, _a: a, _r: r }; r.proxy = w; M.sayOnMap(w, String(text)); } };
  // softly, and softer from further out; only while you can see them. It goes quiet when they're gone (dropRun)
  try { SND.need(ST.soundsOf(def)); } catch (e) {}
  s.onSound = name => { if (r.phase === 'play' && onScreen(r, 0) && !paused()) SND.play(name, { vol: 0.55 * Math.max(0.3, Math.min(1, (M.v.z - 0.6) / 1.6)), by: 'map_' + p.n }); };
  // their own people: from where the map shows them standing by their door (that figure steps aside), or out of the door
  if (p.kind === 'home') {
    // the map draws people as its little figures and the scenes use the house sprites, so nobody changes in view: whoever of
    // the family is standing by the door (the scene's own people, and anybody where the scene goes) steps indoors first as
    // the map's figure, the scene's people come out of the door, and at the end the map's figures come back out
    r.home = { lot: p.lot, stash: [], spot: new Map(), held: new Set(), aside: [] };
    const ids = new Set((m.who || []).filter(Boolean));
    s.actors.forEach((a, i) => { if ((m.who || [])[i]) r.home.spot.set(a, { x: p.door[0], y: p.door[1] + 2, door: true }); });
    for (const w of M.walkers.slice()) {
      const t = S.tenants && S.tenants[w.who]; if (w.temp || !t || t.house !== p.lot) continue;
      // (with somebody from outside the family in it, all of them go in: the girls are never out there with a stranger)
      const stranger = (m.who || []).some((x, i) => !x && i < s.actors.length);
      const wl = Math.min(w.x, w.a == null ? w.x : w.a, w.b == null ? w.x : w.b), wr = Math.max(w.x, w.a == null ? w.x : w.a, w.b == null ? w.x : w.b);   // (where they stroll to)
      if (!ids.has(w.who) && !stranger && (wr < p.lo - 14 || wl > p.hi + 14)) continue;
      let away = false; try { away = atWork(w.who); } catch (e) {} if (away) continue;   // (not on the map just now)
      M.walkers.splice(M.walkers.indexOf(w), 1); r.home.stash.push(w); r.home.held.add(w.who);
      r.home.aside.push({ w, orig: { x: w.x, sp: w.sp, dir: w.dir }, tx: p.door[0], alpha: 1, state: 'in' });
    }
    homeDay[p.lot] = S.day || 1;
  }
  // things carried at the start come in with their person
  for (const [i, aid] of Object.entries(m.start.follow || {})) { const pr = s.props[+i], a = s[aid]; if (pr && a && pr.name === m.names[+i]) r.follow.set(pr, { a, ox: pr.x - a.x, oy: pr.y - a.y }); }
  if (r.home && r.home.aside.length) r.phase = 'aside';
  if (r.phase === 'enter') enterAll(r);
  W.seen[p.n] = S.day || 1;
  R.push(r);
  return r;
}
// which ends of this walk go off screen (past the other ends the sidewalk stops: a lawn, a lot, the edge of the map)
function ways(r, V) { return r.p.kind === 'park' ? [true, true] : [r.p.wx0 < V.x0 - 16, r.p.wx1 > V.x1 + 16]; }
const streety = r => r.p.kind !== 'park';
// the way somebody leaves (d -1 left, 1 right): turned round if that end of the walk is on screen and the other one isn't
function wayOut(r, V, d) { const [L, Rt] = ways(r, V); return d < 0 && !L && Rt ? 1 : d > 0 && !Rt && L ? -1 : d; }
// everybody who's there at the start walks in from off screen, the way they're facing
function enterAll(r) {
  const V = view();
  r.ins = [];
  // the ones further out on their side come in behind (no two walking in on top of each other)
  const order = r.start.filter(st => !st.hid).sort((p, q) => p.x - q.x);
  for (const st of order) {
    const a = st.a, X = a.x + r.T.dx, hs = r.home && r.home.spot.get(a);
    if (hs) {   // out of their own door / from beside it: down onto the walk, then along it
      st.lift = a.lift || 0; a.lift = 0;
      a.x = hs.x - r.T.dx; a.y = 84 + (hs.y - r.p.y); a._off = true; a.pn = 'walk'; a.po = {}; a.dir = 'down'; if (hs.door) a.alpha = 0;
      r.ins.push({ st, legs: [[hs.x - r.T.dx, 84], [st.x, 84]], done: false, side: 0, home: hs, wait: 0.55 * r.ins.filter(q => q.home).length }); continue;
    }
    let fromLeft = st.dir === 'right' ? true : st.dir === 'left' ? false : (X - V.x0 < V.x1 - X);
    let ex = fromLeft ? V.x0 - 14 : V.x1 + 14;
    if (streety(r) && (ex < r.p.wx0 + 2 || ex > r.p.wx1 - 2)) { fromLeft = !fromLeft; ex = fromLeft ? V.x0 - 14 : V.x1 + 14; if (ex < r.p.wx0 + 2 || ex > r.p.wx1 - 2) ex = fromLeft ? r.p.wx0 + 2 : r.p.wx1 - 2; }
    r.ins.push({ st, x: ex - r.T.dx, legs: [[st.x, a.y]], done: false, side: ex < X ? -1 : 1 });
    st.lift = a.lift || 0; a.lift = 0;   // (on foot; somebody who starts up on a box steps up when they get there)
    a.x = ex - r.T.dx; a.pn = 'walk'; a.po = {}; a.dir = ex < X ? 'right' : 'left';
  }
  // on each side, the one going furthest in leads; the others follow 13 px apart (still off screen)
  for (const sd of [-1, 1]) {
    const g = r.ins.filter(q => q.side === sd).sort((p, q) => sd < 0 ? q.st.x - p.st.x : p.st.x - q.st.x);
    g.forEach((q, i) => { q.x += sd * 13 * i; q.st.a.x = q.x; });
  }
  for (const [pr, f] of r.follow) { pr.x = f.a.x + f.ox; pr.y = f.a.y + f.oy; }
  r.phase = 'enter';
}

// ------------------------------------------------------------------------------------------------ every frame
function onScreen(r, pad = 0) {
  const V = view();
  const xs = [];
  for (const a of r.s.actors) if (!a.hidden) xs.push(a.x + r.T.dx);
  for (const pr of r.s.props) if (!pr.gone && !(W.setprops && W.setprops.has(pr.name))) xs.push(pr.x + r.T.dx);
  if (r.home) for (const q of r.home.aside) if (q.state === 'in' || q.state === 'out') xs.push(q.w.x);
  if (!xs.length) return false;
  return Math.max(...xs) >= V.x0 - pad && Math.min(...xs) <= V.x1 + pad && r.p.y >= V.y0 - 30 && r.p.y <= V.y1 + 40;
}
function boxOnScreen(r) { const V = view(); return onScreenBox(r.m, r.p.dx, V) && r.p.y >= V.yt && r.p.y <= V.yb; }
export function update(dt) {
  if (!W.ready || !M) return;
  const h = hood();
  // a new day or another neighborhood: the screen was covered, they're simply gone
  if (lastHood !== h || lastDay !== S.day) { if (lastHood != null) { clear(); eyeDrop(); } if (lastDay !== S.day) { E.n = 0; E.at = M.t + rnd(30, 70); } lastHood = h; lastDay = S.day; }
  if (h === 'commerce') { clear(); eyeDrop(); return; }
  // a house (or anything else) opened instead of the map: the real people's scene is over, they're back by their door
  // before the map shows again (the map doesn't tick while a house is open, so a gap in its ticking means it was away)
  const now = performance.now(), away = lastTick && now - lastTick > 300; lastTick = now;
  if (away || (M.ui && M.ui.screen !== 'map')) { for (const r of R.slice()) if (r.home) dropRun(r); if (E.cur && !E.cur.open) eyeDrop(); }
  // nobody in two places: while they're in a scene, the map's own figure of them stays put away (even if it gets made again)
  for (const r of R) if (r.home) for (let i = M.walkers.length - 1; i >= 0; i--) {
    const w = M.walkers[i]; if (w.temp || !r.home.held.has(w.who)) continue;
    if (!r.home.stash.some(q => q.who === w.who)) r.home.stash.push(w);
    M.walkers.splice(i, 1);
  }
  const stop = paused(), far = M.v.z < 1.1;   // (zoomed out: the ones going carry on, no new one starts)
  for (const r of R.slice()) {
    if (stop) continue;
    const vis = onScreen(r, 8);
    if (vis) r.lastSeen = M.t;
    if (r.phase === 'armed') {
      if (boxOnScreen(r)) enterAll(r);
      else if (M.t - r.t0 > 50 && !vis) { dropRun(r); delete W.seen[r.n]; }
      continue;
    }
    // off screen a while: quietly gone (only ever while you can't see it)
    if (!vis && M.t - r.lastSeen > 15) { dropRun(r); continue; }
    if (!vis && r.phase === 'play') continue;   // only on screen
    if (r.phase === 'aside') { if (stepFamily(r, dt)) enterAll(r); continue; }
    if (r.phase === 'return') { if (stepFamily(r, dt)) { r.phase = r.s.props.some(pr => !pr.gone) ? 'left' : 'done'; if (r.phase === 'done') dropRun(r); } continue; }
    if (r.phase === 'enter') stepEnter(r, dt);
    else if (r.phase === 'play') stepPlay(r, dt);
    else if (r.phase === 'exit') stepExit(r, dt);
    else if (r.phase === 'left') { if (!onScreen(r, 20)) dropRun(r); }
  }
  // the real people's own slot: one at a time, now and then, one a day per house
  if (!stop && !far && !TEST && M.t >= homeAt) {
    homeAt = M.t + 8;
    if (!R.some(r => r.home) && R.filter(r => r.phase !== 'left').length < MAXRUN && !(M.bubs && M.bubs.length) && pickHome()) homeAt = M.t + rnd(60, 140);
  }
  // the eye: its small version, and now and then a new one
  if (E.cur && E.mod) { if (!stop) E.mod.update(E.cur, dt); if (E.cur.done) eyeEnd(); }
  else if (!stop && !far && !TEST && !E.loading && M.t >= E.at && E.n < 2) { E.at = M.t + 6; if (R.filter(r => r.phase !== 'left').length < MAXRUN && !(M.bubs && M.bubs.length)) pickEye(); }
  // a new one
  if (!stop && !far && !TEST && M.t >= nextAt) {
    nextAt = M.t + 5;
    if (R.filter(r => r.phase !== 'left').length + (E.cur ? 1 : 0) < MAXRUN && !(M.bubs && M.bubs.length) && pickAndStart()) nextAt = M.t + rnd(40, 90);
  }
}
function walkTo(a, tx, dt, sp) {
  const d = tx - a.x; if (Math.abs(d) < 0.01) return true;
  const st = Math.min(Math.abs(d), sp * dt); a.x += Math.sign(d) * st; a.dir = d > 0 ? 'right' : 'left'; a.pn = 'walk'; a.po = {}; a.pt += dt;
  return Math.abs(tx - a.x) < 0.01;
}
// along a list of points (stage x, y), one after another; true when the last one's reached. Off the walk (their own front
// step) they're drawn where they really are, not squeezed onto it; out of a door they come in over a quarter of a second
function walkLegs(a, legs, dt, sp, hs, reach) {
  if (hs && hs.door) a.alpha = Math.min(1, (a.alpha || 0) + dt * 4);
  while (legs.length) {
    const [tx, ty] = legs[0], dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (d < 0.01) { const L = legs.shift(); if (L[2] && reach) reach(L[2]); continue; }
    const st = Math.min(d, sp * dt); a.x += dx / d * st; a.y += dy / d * st; a.pn = 'walk'; a.po = {}; a.pt += dt;
    a.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (Math.abs(a.y - 84) < 0.01) a._off = false; else a._off = true;
    return false;
  }
  return true;
}
function stepEnter(r, dt) {
  let all = true;
  for (const q of r.ins) {
    if (q.done) continue;
    const a = q.st.a;
    if (q.wait > 0) { q.wait -= dt; a.alpha = 0; all = false; continue; }
    if (walkLegs(a, q.legs, dt, a.isPet ? PETSPEED : SPEED, q.home)) { q.done = true; a._off = false; a.alpha = 1; a.x = q.st.x; a.y = q.st.y; a.dir = q.st.dir; a.pn = 'idle'; a.po = {}; a.pt = 0; }
    else all = false;
  }
  for (const [pr, f] of r.follow) { pr.x = f.a.x + f.ox; pr.y = f.a.y + f.oy; }
  if (all) {
    for (const st of r.start) if (!st.hid) { st.a.x = st.x; st.a.y = st.y; st.a.dir = st.dir; st.a.pn = st.pn; st.a.po = st.po; st.a.pt = 0; st.a.lift = st.lift || 0; }
    for (const [pr, f] of r.follow) { pr.x = f.a.x + f.ox; pr.y = f.a.y + f.oy; }
    r.follow.clear(); r.phase = 'play';
  }
}
function stepPlay(r, dt) {
  const s = r.s, V = view();
  const was = new Map(s.actors.map(a => [a, a.hidden]));
  r.acc += dt;
  while (r.acc >= ST.STEP - 1e-9 && !s.done) { s.step(ST.STEP); r.acc -= ST.STEP; }
  // somebody who comes in partway walks in from off screen, timed to be where the scene wants them when it wants them
  for (const q of r.shows) {
    if (q.done) continue;
    const a = s[q.id]; if (!a) { q.done = true; continue; }
    if (!a.hidden && s.t >= q.t) { q.done = true; continue; }
    if (!q.on) {
      const X = q.x + r.T.dx, fromLeft = wayOut(r, V, (q.dir === 'right' ? true : q.dir === 'left' ? false : X - V.x0 < V.x1 - X) ? -1 : 1) < 0;
      q.ex = (fromLeft ? V.x0 - 14 : V.x1 + 14) - r.T.dx; const lead = Math.abs(q.x - q.ex) / SPEED;
      if (s.t >= q.t - lead) { q.on = true; q.t1 = s.t; }
    }
    if (q.on && s.t < q.t) { const k = Math.min(1, (s.t - q.t1) / Math.max(0.1, q.t - q.t1)); a.hidden = false; a.x = q.ex + (q.x - q.ex) * k; a.y = q.y; a.dir = q.x > q.ex ? 'right' : 'left'; a.pn = 'walk'; a.po = {}; }
  }
  // somebody the scene hides partway (they go home): they walk off instead (their own people: back to their door)
  for (const a of s.actors) if (a.hidden && was.get(a) === false && !r.shows.some(q => q.id === a.id && !q.done)) { a.hidden = false; r.exits.set(a, homeExit(r, a) || { dir: a.dir === 'left' ? -1 : 1 }); }
  for (const [a, e] of r.exits) exitOne(r, a, e, dt);
  if (s.done) startExit(r);
}
// what they carry back in: anything of the scene's still lying about goes in with whoever's nearest (a tube on the ground
// is picked up as a tube; nothing is left behind on the walk)
const MINOR = new Set(['lg_baileys_dani', 'lg_baileys_madi']);
const PICKUP = { fa_tubef: ['fa_tube', 0] };
function homeExit(r, a) {
  const hs = r.home && r.home.spot.get(a); if (!hs) return null;
  const legs = [];
  if (Math.abs(a.y - 84) > 0.01) legs.push([a.x, 84]);
  if (!a.isPet) for (const pr of r.s.props) {
    if (pr.gone || pr.heldBy || pr._claimed || W.setprops.has(pr.name)) continue;
    const mine = r.s.actors.filter(b => !b.isPet && !b.hidden && r.home.spot.has(b) && !MINOR.has((r.m.who || [])[r.s.actors.indexOf(b)])).sort((p, q) => Math.abs(p.x - pr.x) - Math.abs(q.x - pr.x))[0];
    if (mine !== a || (a.held && !a.held.gone)) continue;
    pr._claimed = true; legs.push([pr.x, 84, pr]);
  }
  legs.push([hs.x - r.T.dx, 84], [hs.x - r.T.dx, 84 + (hs.y - r.p.y)]);
  return { home: hs, legs };
}
function pickUp(r, a, pr) {
  const sw = PICKUP[pr.name]; let q = pr;
  if (sw) { pr.remove(); q = r.s.prop(sw[0], a.x, a.y); if (q.frame) q.frame(sw[1]); }
  a.hold(q);
}
function startExit(r) {
  const s = r.s, V = view(), m = r.m;
  // things in the air that go with somebody (a hat, an umbrella, a ladder): the whole group leaves together, the same way
  const fol = [];
  for (const [i, aid] of Object.entries(m.end.follow || {})) { const pr = s.props[+i], a = s[aid]; if (pr && a && !pr.gone && pr.name === m.names[+i]) fol.push([pr, a]); }
  const vis = s.actors.filter(a => !a.hidden && !r.exits.has(a));
  if (fol.length && vis.length) {
    const cx = vis.reduce((t, a) => t + a.x, 0) / vis.length + r.T.dx;
    const walking = vis.filter(a => a.pn === 'walk' || a.pn === 'run'), dir = wayOut(r, V, walking.length ? (walking[0].dir === 'left' ? -1 : 1) : (cx - V.x0 < V.x1 - cx ? -1 : 1));
    for (const a of vis) r.exits.set(a, homeExit(r, a) || { dir, group: true });
    r.follow = new Map(fol.map(([pr, a]) => [pr, { a, ox: pr.x - a.x, oy: pr.y - a.y }]));
  } else {
    for (const a of vis) {
      const X = a.x + r.T.dx, moving = a.pn === 'walk' || a.pn === 'run' || a.pn === 'whistle_walk';
      const dir = moving && (a.dir === 'left' || a.dir === 'right') ? (a.dir === 'left' ? -1 : 1) : (X - V.x0 < V.x1 - X ? -1 : 1);
      r.exits.set(a, homeExit(r, a) || { dir });
    }
  }
  r.phase = 'exit';
}
function exitOne(r, a, e, dt) {
  if (e.gone) return;
  const V = view(), X = a.x + r.T.dx;
  a.lift = 0; a._lean = 0; a._squash = 0;
  if (e.home) {   // home: along the walk to their door, up the step, and in (or back where the map had them standing)
    if (e.fade == null && walkLegs(a, e.legs, dt, a.isPet ? PETSPEED : SPEED, null, pr => pickUp(r, a, pr))) e.fade = e.home.door ? 1 : 0;
    if (e.fade != null) { e.fade -= dt * 4; a.alpha = Math.max(0, e.fade); for (const pr of r.s.props) if (pr.heldBy === a) pr.alpha = a.alpha; if (e.fade <= 0) { a.hidden = true; a.alpha = 1; e.gone = true; for (const pr of r.s.props) if (pr.heldBy === a) pr.gone = true; } }
    return;
  }
  // never past the end of the sidewalk where you can see it: the other way if that goes off screen; if neither does (the
  // camera moved and the whole walk's in view) they wait at the end, standing, till it's off screen
  e.dir = wayOut(r, V, e.dir);   // (same for everybody in a group: it only depends on the walk and the camera)
  if (streety(r)) { const [L, Rt] = ways(r, V), end = e.dir < 0 ? r.p.wx0 + 2 : r.p.wx1 - 2;
    if (!(e.dir < 0 ? L : Rt) && (e.dir < 0 ? X <= end : X >= end)) { a.x = end - r.T.dx; a.pn = 'idle'; a.po = {}; a.y = 84; if (!onScreen(r, 20)) { a.hidden = true; e.gone = true; } return; } }
  a.x += e.dir * (a.isPet ? PETSPEED : SPEED) * dt; a.dir = e.dir < 0 ? 'left' : 'right'; a.pn = 'walk'; a.po = {}; a.pt += dt;
  if (streety(r)) a.y = 84;   // back onto the middle of the walk
  if (X < V.x0 - 16 || X > V.x1 + 16) { a.hidden = true; e.gone = true; }
}
function stepExit(r, dt) {
  for (const [a, e] of r.exits) exitOne(r, a, e, dt);
  for (const [pr, f] of r.follow) { if (f.a.hidden) pr.gone = true; else { pr.x = f.a.x + f.ox; pr.y = f.a.y + f.oy; } }
  if ([...r.exits.values()].every(e => e.gone)) {
    for (const a of r.s.actors) a.hidden = true;
    if (r.home) {
      for (const pr of r.s.props) if (W.setprops.has(pr.name) || (pr.heldBy && pr.heldBy.hidden)) pr.gone = true;
      // the family come back out of the door to where they were standing
      const back = r.home.aside.filter(q => q.state === 'inside');
      if (back.length) { back.sort((p, q) => Math.abs(q.orig.x - r.p.door[0]) - Math.abs(p.orig.x - r.p.door[0])).forEach((q, i) => { q.w.x = r.p.door[0]; q.alpha = 0; q.tx = q.orig.x; q.state = 'out'; q.wait = 0.5 * i; }); r.phase = 'return'; return; }
    }
    r.phase = r.s.props.some(pr => !pr.gone) ? 'left' : 'done';
    if (r.phase === 'done') dropRun(r);
  }
}

// ------------------------------------------------------------------------------------------------ drawing (in the map's people pass)
export function draw(ctx) {
  if (E.cur && E.mod && hood() !== 'commerce') try { E.mod.draw(E.cur, ctx); } catch (e) { console.warn('eye draw', e); eyeDrop(); }
  if (!W.ready || !R.length || hood() === 'commerce') return;
  for (const r of R) {
    const s = r.s, street = r.p.kind !== 'park', keep = [];
    const hideA = r.phase === 'armed' || r.phase === 'aside';
    if (hideA) for (const a of s.actors) { keep.push([a, 'hidden', a.hidden]); a.hidden = true; }
    if (hideA) for (const [pr] of r.follow) { keep.push([pr, 'gone', pr.gone]); pr.gone = true; }
    if (r.phase === 'aside') for (const pr of s.props) { keep.push([pr, 'gone', pr.gone]); pr.gone = true; }
    // (what somebody holds comes and goes through the door with them)
    if (r.home) for (const pr of s.props) if (pr.heldBy) { keep.push([pr, 'alpha', pr.alpha]); pr.alpha = Math.min(pr.alpha == null ? 1 : pr.alpha, pr.heldBy.alpha == null ? 1 : pr.heldBy.alpha); }
    if (street) {
      // (squeezed onto the 4 px walk; somebody on their own front step is drawn where they are; lying down sinks less)
      for (const a of s.actors) if (!a.hidden) { keep.push([a, 'y', a.y]); if (!a._off) a.y = feetY(a.y); if (a.lift < 0) { keep.push([a, 'lift', a.lift]); a.lift *= 0.375; } }
      for (const pr of s.props) if (!pr.gone && !pr.heldBy) { keep.push([pr, 'y', pr.y]); pr.y = feetY(pr.y); }
    }
    try {
      const items = [];
      ST.drawInto(ctx, s, r.T, items, { skipProp: W.setprops });   // (never the stage's own lawn, street or house fronts)
      if (r.home) for (const q of r.home.aside) if (q.state === 'in' || (q.state === 'out' && !(q.wait > 0))) items.push({ y: q.w.y, f: () => drawFigure(ctx, q.w, q.alpha) });
      items.sort((a, b) => a.y - b.y); for (const it of items) it.f();
      if (r.phase === 'play') {
        if (NOSET.has(r.n)) { keep.push([s, 'glows', s.glows], [s, 'fx', s.fx]); s.glows = []; s.fx = s.fx.filter(f => f.kind !== 'sparks'); }
        ST.drawOver(ctx, s, r.T);
      }
      if (r.proxy && r.proxy._a) { r.proxy.x = r.proxy._a.x + r.T.dx; r.proxy.y = r.proxy._a.y + r.T.dy; }
    } catch (e) { console.warn('map scene draw', r.n, e); dropRun(r); }
    for (let i = keep.length - 1; i >= 0; i--) { const [o, k, v] = keep[i]; o[k] = v; }
  }
}

// ------------------------------------------------------------------------------------------------ the eye scenes (Rook 12-24)
// Each one: where it can be (k), who must be home for it (who, with today's looks), and its small version on the map:
//   f: the figures [who, dx from the spot, facing, options]: a tenant id is the map's own figure of them; a number is that
//      person of the scene (somebody from out of town, the same look as in the window); 'pet:bear'; 'adult' is Kelly or Dez,
//      whoever's home, standing by the door
//   mode: stand (they come and stand there), pace (stand and stroll a little), walkin (along the walk to their own door and
//      in), walkout (out of the door and along the walk off screen), sign (to the stop sign on their walk), eyeonly (only the
//      eye, over the house; nobody out there)
// k: home (only at the house where everybody in who lives, all home, nobody at work, today's looks the scene's), walk (a
// long clear stretch of walk, not in front of where real people or kids live), park (Creek Park's open grass), walker
// (over somebody the map already has out: Gerald and his leaf blower)
const KD = 'lg_baileys_kelly', DZ = 'lg_baileys_dez', DN = 'lg_baileys_dani', MD = 'lg_baileys_madi';
const EYES = {
  53: { k: 'walk', f: [[0, 0, 'down']] },
  60: { k: 'park', f: [[0, 0, 'down']] },
  62: { k: 'walker', who: ['gerald'] },
  69: { k: 'park', f: [[0, 0, 'right']] },
  73: { k: 'walk', f: [[0, 0, 'down']] },
  85: { k: 'park', f: [[0, 0, 'down']] },
  86: { k: 'park', season: 'winter', f: [[0, -7, 'right'], [1, 7, 'left']] },
  92: { k: 'walk', f: [[0, 0, 'down']] },
  140: { k: 'park', notWinter: true, f: [[0, -7, 'right'], [1, 7, 'left']] },
  143: { k: 'park', season: 'winter', f: [[0, -8, 'right'], [1, 8, 'left']] },
  146: { k: 'park', notWinter: true, f: [[0, -7, 'right'], [1, 7, 'left']] },
  267: { k: 'home', who: [KD], looks: ['bailey_kelly_cap'], mode: 'pace', f: [[KD, -5, 'right'], ['pet:bear', 6, 'right']] },
  269: { k: 'home', who: [KD], looks: ['bailey_kelly_cap'], mode: 'eyeonly' },
  270: { k: 'home', who: [DN, KD], looks: ['bailey_dani_coat', 'bailey_kelly_cap'], f: [[KD, -7, 'right'], [DN, 7, 'left']] },
  271: { k: 'home', who: [DZ], looks: ['bailey_dez'], f: [[DZ, -6, 'right'], [1, 7, 'left', { edge: true }]] },
  272: { k: 'home', who: [DZ, KD, DN, MD], looks: ['bailey_dez', 'bailey_kelly', 'bailey_dani', 'bailey_madi'], mode: 'eyeonly' },
  273: { k: 'home', who: [MD], looks: ['bailey_madi'], adult: true, mode: 'eyeonly' },
  274: { k: 'home', who: [DN], looks: ['bailey_dani'], adult: true, f: [['adult', 0, 'down', { door: true }], [DN, 5, 'down']] },
  275: { k: 'home', who: [KD, DZ, DN, MD], looks: ['bailey_kelly_cap', 'bailey_dez_hoodie', 'bailey_dani_coat', 'bailey_madi'], mode: 'eyeonly' },
  277: { k: 'home', who: ['lg_phil'], notWinter: true, mode: 'walkin', f: [['lg_phil', 0, 'left', { prop: 'mini_fridge' }]] },
  278: { k: 'home', who: ['lg_phil'], notWinter: true, when: 'night', mode: 'walkout', f: [['lg_phil', 0, 'left']] },
  279: { k: 'home', who: ['lg_phil'], notWinter: true, mode: 'eyeonly' },
  280: { k: 'home', who: ['lg_phil'], notWinter: true, f: [['lg_phil', -7, 'right'], [1, 7, 'left', { edge: true }]] },
  281: { k: 'home', who: ['lg_hannah'], notWinter: true, mode: 'walkin', f: [['lg_hannah', 0, 'left', { prop: 'mini_tree' }]] },
  282: { k: 'home', who: ['lg_hannah'], notWinter: true, mode: 'eyeonly' },
  283: { k: 'home', who: ['lg_hannah'], notWinter: true, mode: 'eyeonly', passers: [0, 1] },
  284: { k: 'home', who: ['lg_alexis'], notWinter: true, f: [['lg_alexis', -6, 'right', { talk: true }], [1, 7, 'left', { edge: true }]] },
  285: { k: 'home', who: ['lg_alexis'], notWinter: true, f: [['lg_alexis', -6, 'right', { talk: true }], [1, 7, 'left', { edge: true }]] },
  286: { k: 'home', who: ['lg_pablo'], notWinter: true, mode: 'sign', f: [['lg_pablo', 0, 'left']] },
  287: { k: 'home', who: ['lg_pablo', 'lg_alexis'], notWinter: true, mode: 'eyeonly', visit: ['lg_alexis'] },
  // the second group (Clover 12-24, w5): anySeason = it could be any time of year, so the window takes the map's season;
  // eyeonly on a walk = only the eye over the street (a crowd, a car, a box on legs); up = the eye that much higher (the rooftops)
  57: { k: 'park', anySeason: true, f: [[0, 0, 'down']] },
  144: { k: 'park', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  161: { k: 'park', notWinter: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  58: { k: 'walk', anySeason: true, mode: 'pace', f: [[0, 0, 'down']] },
  55: { k: 'walk', anySeason: true, f: [[0, -6, 'down'], [1, 6, 'down']] },
  59: { k: 'walk', anySeason: true, f: [[0, 0, 'down']] },
  68: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  72: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  78: { k: 'walk', notWinter: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  82: { k: 'walk', anySeason: true, when: 'night', f: [[0, 0, 'down']] },
  84: { k: 'walk', notWinter: true, mode: 'pace', f: [[0, 0, 'down']] },
  135: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  137: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  149: { k: 'walk', anySeason: true, mode: 'eyeonly' },
  152: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  154: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  156: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  63: { k: 'walk', season: 'fall', f: [[0, -6, 'right'], [1, 6, 'left']] },
  91: { k: 'walk', notWinter: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  134: { k: 'walk', season: 'summer', f: [[0, -6, 'right'], [1, 6, 'left']] },
  150: { k: 'walk', notWinter: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  151: { k: 'walk', notWinter: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  153: { k: 'walk', anySeason: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  175: { k: 'walk', season: 'winter', f: [[0, -6, 'right'], [1, 6, 'left']] },
  183: { k: 'walk', notWinter: true, f: [[0, -6, 'right'], [1, 6, 'left']] },
  186: { k: 'walk', notWinter: true, f: [[2, 0, 'down']] },
  187: { k: 'walk', anySeason: true, f: [[0, 0, 'right']] },
  192: { k: 'walk', notWinter: true, f: [[1, 0, 'down']] },
  194: { k: 'walk', anySeason: true, f: [[0, 0, 'down']] },
  54: { k: 'walk', anySeason: true, mode: 'eyeonly' },
  56: { k: 'walk', anySeason: true, mode: 'eyeonly' },
  66: { k: 'walk', anySeason: true, mode: 'eyeonly' },
  76: { k: 'walk', anySeason: true, mode: 'eyeonly' },
  136: { k: 'walk', anySeason: true, mode: 'eyeonly' },
  80: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  199: { k: 'walk', season: 'summer', mode: 'eyeonly' },
  200: { k: 'walk', notWinter: true, mode: 'eyeonly' },
  202: { k: 'walk', notWinter: true, mode: 'eyeonly' },
  205: { k: 'walk', notWinter: true, mode: 'eyeonly' },
  206: { k: 'walk', season: 'winter', when: 'night', mode: 'eyeonly' },
  218: { k: 'walk', notWinter: true, when: 'night', mode: 'eyeonly' },
  /*[full*/
  // the second batch and number 18 (w6, said yes to 2026-12-25): the bathroom, towel and curtain ones. Only the eye, up over the roofs for the
  // ones indoors; like every walk one, never near where a real person or a kid lives (clearOf). Nudity off: the squares too (eye.js)
  18: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },   // (the mystery key: it needs a wide hall with its own drawers, wardrobe and fridge, so it's here and not in the real houses)
  27: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  28: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  29: { k: 'walk', season: 'summer', mode: 'eyeonly' },
  30: { k: 'walk', season: 'summer', mode: 'eyeonly' },
  31: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  50: { k: 'walk', season: 'summer', mode: 'eyeonly' },
  51: { k: 'walk', season: 'summer', mode: 'eyeonly' },
  52: { k: 'walk', season: 'fall', mode: 'eyeonly' },
  111: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  112: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  113: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  114: { k: 'walk', anySeason: true, mode: 'eyeonly', up: 22 },
  181: { k: 'walk', season: 'summer', mode: 'eyeonly' },
  182: { k: 'walk', season: 'summer', mode: 'eyeonly' },
  /*full]*/
};
const E = { cur: null, mod: null, loading: false, at: 0, n: 0, seen: {} };
const EYEMIN = new Set([DN, MD]);
function seasonNow() { try { return (D.map && D.map.season) || G.seasonNow(); } catch (e) { return 'summer'; } }
function eyeWhen(e) {
  const night = (S.energy || 0) <= 0, we = weatherNow();
  if (we === 'rain' || we === 'snow' && e.k !== 'park') return false;
  if (e.when === 'night' ? !night : night) return false;
  const se = seasonNow();
  if (e.season && se !== e.season) return false;
  if (e.notWinter && se === 'winter') return false;
  return true;
}
const homeOf = id => S.tenants && S.tenants[id] && S.tenants[id].house;
const awayNow = id => { try { return atWork(id); } catch (e) { return false; } };
// the house this eye scene can be at today (or null)
function eyeLot(n) {
  const e = EYES[n]; if (e.k !== 'home') return null;
  let lot = null;
  for (let i = 0; i < e.who.length; i++) {
    const id = e.who[i], h = homeOf(id); if (!h) return null;
    if (lot && h !== lot) { if (n !== 287) return null; continue; }   // (287: Alexis is round at Pablo's, his best friend)
    if (!lot) lot = h;
    if (awayNow(id)) return null;
    if (e.looks && e.looks[i] && lookToday(id) !== e.looks[i]) return null;
  }
  if (!lot || !G.owned(lot)) return null;
  // the girls: never without one of their parents there too (Kelly or Dez, home and not at work)
  if (e.adult || e.who.some(id => EYEMIN.has(id))) { if (![KD, DZ].some(id => homeOf(id) === lot && !awayNow(id))) return null; }
  return lot;
}
function eyeCandidates() {
  const day = S.day || 1, out = [];
  for (const k of Object.keys(EYES)) {
    const n = +k, e = EYES[n];
    if (E.seen[n] != null && day - E.seen[n] < OFFDAYS) continue;
    if (!eyeWhen(e)) continue;
    if (e.k === 'home' && !eyeLot(n)) continue;
    if (e.k === 'park' && hood() !== 'midtown') continue;
    out.push(n);
  }
  return out;
}
// where the eye floats and the small version stands, on screen now (screen boxes clear of the phone and top buttons)
function eyeOk(x, y) { const v = M.v, [sx, sy] = v.ws(x, y); return sx > 18 && sx < v.W - 18 && sy > 84 && sy < v.H - 130 && !underButtons(x - 12, y - 12, x + 12, y + 4); }
function eyePlaces(n) {
  const e = EYES[n], V = view(), h = hood(), out = [];
  const xs = (e.f || []).map(q => q[1]), lo0 = xs.length ? Math.min(...xs) - 8 : -10, hi0 = xs.length ? Math.max(...xs) + 8 : 10;
  const pass = q => clearOf(q, {});
  if (e.k === 'home') {
    const lot = eyeLot(n), row = lot && ((W.map.eye && W.map.eye.home[h]) || {})[lot]; if (!row) return no(out, 'no house row');
    const [y, wx0, wx1, dX, dY, lx0, lx1, runs] = row, fam = new Set(Object.keys(S.tenants || {}).filter(t => S.tenants[t].house === lot));
    if (y < V.yt + 20 || y > V.yb || dX < V.x0 + 24 || dX > V.x1 - 24) return no(out, 'house not on screen');
    const offL = wx0 < V.x0 - 16, offR = wx1 > V.x1 + 16;
    const needEdge = (e.f || []).some(q => q[3] && q[3].edge) || e.mode === 'walkin' || e.mode === 'walkout' || e.passers;
    if (needEdge && !offL && !offR) return no(out, 'no way in from off screen');
    // nobody of theirs out on the map somewhere else (a person can't be in two places)
    // (a friend round to visit, 287: from his own house along the same walk, close by)
    for (const id of e.who) { const w = M.walkers.find(q => q.who === id && !q.temp), vis = (e.visit || []).includes(id); if (w && (Math.abs(w.y - y) > 14 || (vis ? Math.abs(w.x - dX) > 220 : w.x < lx0 - 40 || w.x > lx1 + 40))) return no(out, 'out on the map elsewhere: ' + id); }
    let sign = null;
    if (e.mode === 'sign') {
      const gs = ((W.map.eye.gaps || {})[h] || []).filter(g => g[3] === 'stop' && g[0] === y && Math.abs(g[1] - dX) < 140 && g[1] > V.x0 + 20 && g[1] < V.x1 - 20 && runs.length);
      sign = gs.sort((a, b) => Math.abs(a[1] - dX) - Math.abs(b[1] - dX))[0] || null;
    }
    const mode = e.mode === 'sign' && !sign ? 'eyeonly' : e.mode || 'stand';
    let X = dX;
    if (mode === 'stand' || mode === 'pace') {   // the spot: in front of their house on clear walk, the girls in front of their own house
      const span = [lo0, hi0], cands = [];
      // (Dani and Madi: in front of their own house, the house behind them)
      const kids = (e.f || []).filter(q => EYEMIN.has(q[0])).map(q => q[1]);
      for (let d = -12; d <= 12; d++) { const a = dX + d + span[0] + 2, b = dX + d + span[1] - 2; if (runs.some(r => r[0] <= a && b <= r[1]) && kids.every(k => dX + d + k - 5 >= lx0 && dX + d + k + 5 <= lx1)) cands.push(dX + d); }
      if (!cands.length) return no(out, 'no clear walk in front'); X = cands.sort((p, q) => Math.abs(p - dX) - Math.abs(q - dX))[0];
      // (a stroll: as far as the clear walk goes, at most 7 px each way)
      const r = runs.find(r => r[0] <= X + lo0 + 2 && X + hi0 - 2 <= r[1]); var amp = r ? Math.max(0, Math.min(7, X + lo0 + 2 - r[0], r[1] - (X + hi0 - 2))) : 0;
    }
    const ey = mode === 'eyeonly' ? dY - 30 : y - 25;
    if (!eyeOk(X, ey)) return no(out, 'eye would be covered');
    const p = { n, kind: 'eye', mode, amp: typeof amp === 'number' ? amp : 0, y, wx0, wx1, lo: Math.min(X + lo0, dX - 8) - 4, hi: Math.max(X + hi0, dX + 8) + 4, ylo: Math.min(y - 22, dY - 34), yhi: y + 2, lot, door: [dX, dY], fam, X, ey, offL, offR, sign, lx: [lx0, lx1] };
    if (mode === 'walkin' || mode === 'walkout') { p.lo = Math.min(p.lo, offL ? V.x0 : dX); p.hi = Math.max(p.hi, offR ? V.x1 : dX); }
    if (sign) { p.lo = Math.min(p.lo, sign[1] - 10); p.hi = Math.max(p.hi, sign[1] + 10); }
    if (pass(p)) out.push(p);
  } else if (e.k === 'walk') {
    for (const [y, wx0, wx1, runs] of (W.map.eye && W.map.eye.walk[h]) || []) {
      if (y < V.yt + 20 || y > V.yb) continue;
      const offL = wx0 < V.x0 - 16, offR = wx1 > V.x1 + 16; if (!offL && !offR) continue;
      for (const [a, b] of runs) for (let X = Math.max(a, V.x0 + 40) - lo0 + 4; X + hi0 + 4 <= Math.min(b, V.x1 - 40); X += 24) {
        const mode = e.mode || 'stand', amp = mode === 'pace' ? 6 : 0, ey = y - 25 - (e.up || 0);
        if (amp && !runs.some(r => r[0] <= X + lo0 - amp && X + hi0 + amp <= r[1])) continue;
        if (!eyeOk(X, ey)) continue;
        const p = { n, kind: 'eye', mode, amp, y, wx0, wx1, lo: X + lo0 - 4 - amp, hi: X + hi0 + 4 + amp, ylo: y - 22 - (e.up || 0), yhi: y + 2, X, ey, offL, offR };
        if (pass(p)) out.push(p);
      }
    }
  } else if (e.k === 'park') {
    for (const [X, Y] of (W.map.eye && W.map.eye.park) || []) {
      if (X < V.x0 + 40 || X > V.x1 - 40 || Y < V.yt + 30 || Y > V.yb) continue;
      if (!eyeOk(X, Y - 25)) continue;
      const p = { n, kind: 'eye', mode: 'stand', park: true, y: Y, wx0: -1e9, wx1: 1e9, lo: X + lo0 - 4, hi: X + hi0 + 4, ylo: Y - 22, yhi: Y + 2, X, ey: Y - 25, offL: true, offR: true };
      if (pass(p)) out.push(p);
    }
  } else if (e.k === 'walker') {
    const w = M.walkers.find(q => q.who === e.who[0] && !q.temp && (!!q.night) === ((S.energy || 0) <= 0));
    if (w && !awayNow(w.who) && w.x > V.x0 + 30 && w.x < V.x1 - 30 && w.y > V.yt + 30 && w.y < V.yb && eyeOk(w.x, w.y - 25)) out.push({ n, kind: 'eye', mode: 'walker', w, y: w.y, X: w.x, ey: w.y - 25, lo: w.x - 10, hi: w.x + 10, ylo: w.y - 22, yhi: w.y + 2 });
  }
  return out;
}
function no(out, why) { if (W.why) W.why[why] = (W.why[why] || 0) + 1; return out; }
function pickEye() {
  for (const n of eyeCandidates().sort(() => Math.random() - 0.5)) {
    const ps = eyePlaces(n); if (!ps.length) continue;
    eyeBegin(ps[Math.floor(Math.random() * ps.length)]); return true;
  }
  return false;
}
// the small version's pack and code come in only now, the first time an eye is about to show
async function eyeLoad() {
  if (E.mod) return E.mod;
  const m = await import('./eye.js'); await m.load({ M, W, S, D, G, ST, SP, EYES, drawFigure, view, hood, eyeOk, underButtons, awayNow, homeOf, KD, DZ });
  E.mod = m; return m;
}
function eyeBegin(p) {
  E.loading = true;
  return eyeLoad().then(m => (m.ensure ? m.ensure(p.n) : true).then(() => m)).then(m => {
    E.loading = false;
    if (lastHood !== hood() || paused() && !TEST) return null;
    E.cur = m.start(p); if (!E.cur) return null;
    E.seen[p.n] = S.day || 1; E.n++;
    return E.cur;
  }).catch(e => { E.loading = false; console.warn('eye', e); return null; });
}
function eyeEnd() { if (E.cur && E.mod) E.mod.stop(E.cur); E.cur = null; E.at = M.t + rnd(100, 200); }
function eyeDrop() { if (E.cur && E.mod) E.mod.stop(E.cur, true); E.cur = null; }
// taps: the eye, or the little figures under it (screen size: a finger's worth round the eye)
function eyeTap(x, y) { return !!(E.cur && E.mod && !E.cur.open && E.mod.tap(E.cur, x, y)); }
function eyeTop(ctx, k) { if (E.cur && E.mod) try { E.mod.drawTop(E.cur, ctx, k); } catch (e) { console.warn('eye top', e); } }
// while the window is open the map waits; (its ticks stop, so the "a house was opened" gap check is kept from firing)
function eyeHolding() { const h = !!(E.cur && E.cur.open); if (h) lastTick = performance.now(); return h; }
// tests and the picture page: this one, here (the first place that works, or the middle one)
async function forceEye(n, o = {}) {
  if (E.cur) eyeDrop();
  let ps = eyePlaces(n); if (o.pick) ps = ps.filter(o.pick);
  if (!ps.length) return null;
  return eyeBegin(o.first ? ps[0] : ps[Math.floor(ps.length / 2)]);
}
