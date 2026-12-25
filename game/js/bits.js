// Home bits (Round 6, Kelly approved all 78): little scenes tenants play at home, made of steps (data/bits.json).
// houseview calls think / update / anim / meAnim / drawDoll / drawOffset / drawProp / sortItems / drawWall / drawOver /
// tapped / touch / lifted / landed / reset. A bit is: walk to the spot, do it, finish it, put the thing away. Holding
// someone, wants, repairs, talks and visits always win; nothing new goes in the save (favorites come from the person's id).
// Sounds by name through the game's table (silent if a name isn't there), only while you're zoomed into the house.
// Clover, 2026-12-22.
import { D, S, tenantsIn, problemsAt, CUSS } from './game.js';
import { nudity, BLUR } from './edition.js';
import * as G from './game.js';
import { SP, hasAnim, animFrame, sheetOfFrame, drawFx } from './sprites.js';
import * as ME from './me.js';
import * as FU from './furnish.js';
import * as FR from './friendhouse.js';
import * as PETS from './pets.js';
import * as uk from './uikit.js';
import { seasonOf, weatherOf } from './clock.js';
import { foodRule } from './speech.js';
import * as WR from './world/run.js';   // the little-world scenes in the real houses (Clover 12-23)

// ---------------------------------------------------------------- data
export const BD = { data: null, lines: null, ready: false, cuss: new Set() };
async function json(u) { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } }
export const loaded = (async () => {
  const [d, l] = await Promise.all([json('data/bits.json'), json('data/speech/bits_lines.json')]);
  BD.data = d; BD.lines = l && l.bits ? l : null; BD.cuss = new Set((l && l.cuss) || []); BD.ready = !!d;
  if (d) for (const [id, b] of Object.entries(d.bits)) b.id = id;
})();
const bits = () => (BD.data ? BD.data.bits : {});
const live = b => !!b && !!BD.data && ((BD.data.live || []).includes(b.batch) || (BD.data.live || []).includes(b.id)) && known(b);   // (a batch number, or one bit by name)

// the step kinds this engine plays; a bit with anything else waits quietly until it's built
const KNOWN_TARGETS = /^(room|away:\d+|near:[a-z|@]+|side:[a-z]+|slide_start|leak|kitchen_mid|partner_beside|partner_near|thermostat|wall|couch_end:[lr]|prop:[a-z]+|pet|porch|door_in|tvspot)$/;
const KNOWN_PET = new Set(['zoom', 'steal', 'drop', 'lap', 'leave', 'sit_on', 'come', 'shake', 'fetch', 'nudge']);
const KNOWN_KEYS = new Set(['pose', 'secs', 'say', 'sound', 'loop', 'fx', 'face', 'air', 'freeze', 'chair', 'hz', 'speed', 'drop', 'place', 'lift', 'remote', 'curtain', 'untilUnlooked', 'thermo',
  'go', 'use', 'take', 'move', 'n', 'pause', 'follow', 'critter', 'at', 'critterDo', 'pet', 'sync', 'five', 'gap', 'light', 'head', 'modesty', 'hair', 'fort', 'throw', 'real', 'wet', 'board', 'flip', 'shiver', 'phil', 'ride', 'walk', 'hang', 'built', 'talk', 'give']);
function knownStep(s) {
  if (Object.keys(s).some(k => !KNOWN_KEYS.has(k))) return false;
  if (s.go && !KNOWN_TARGETS.test(s.go)) return false;
  if (s.move && !['roam', 'pace', 'slide', 'chase', 'rooms', 'to', 'back_out'].includes(s.move)) return false;
  if (s.critter && !['spider', 'mouse', 'fly'].includes(s.critter)) return false;
  if (s.critterDo && !['wave', 'up', 'hole', 'leave'].includes(s.critterDo)) return false;
  if (s.pet && !KNOWN_PET.has(s.pet)) return false;
  if (s.lift && !['sock', 'couch'].includes(s.lift)) return false;
  if (/doorway/.test(String(s.go || s.use || ''))) return false;
  return true;
}
const knownCache = new Map();
function known(b) {
  if (knownCache.has(b.id)) return knownCache.get(b.id);
  const ok = !!(b.steps && b.steps.length) && b.steps.concat(b.partner || []).every(knownStep) && (!b.trigger || ['tap', 'look', 'ask'].includes(b.trigger)) && !(b.when && b.when.problem === 'power_out');
  knownCache.set(b.id, ok); return ok;
}

// ---------------------------------------------------------------- small helpers
const R = a => Array.isArray(a) ? a[0] + Math.random() * (a[1] - a[0]) : (a || 0);
const pick = a => a[Math.floor(Math.random() * a.length)];
const CAST = new Set(['dot', 'gerald', 'roni', 'lonnie', 'feather']);
const REAL = new Set(['kelly', 'dez', 'dani', 'madi', 'phil', 'hannah', 'alexis', 'pablo']);
// the short name the notes use: dot, kelly, phil, hannah, lulu ... (null for rolled tenants)
export function who(H, id) {
  id = String(id || '');
  if (CAST.has(id)) return id;
  let m = id.match(/^lg_baileys_([a-z]+)/); if (m) return m[1];
  m = id.match(/^lg_([a-z]+)/); if (m) return m[1];
  const per = H.personRec && H.personRec(id); if (per && per.legend) return per.legend;
  return null;
}
// the real people's own name ('kelly', 'phil', 'hannah' ...), or '?' for a real person we can't name (allowed nothing)
function realName(H, id) { if (!H.real(id)) return null; const w = who(H, id); return w && REAL.has(w) ? w : '?'; }
const isBath = r => /bath|wc|toilet/i.test(String(r && (r.id || r) || ''));
const kids = H => tenantsIn(H.lotId);
// house sounds only while you're zoomed into the house, and quieter than your own taps
function sfx(H, name) { if (H.bitLog) H.bitLog.push(['sfx', name]); if (!name || !H.isClose()) return; try { uk.sfx(name, { vol: 0.8 }); } catch (e) {} }
const hourNow = H => H.clock() % 24;
const windowOpen = () => { const o = document.getElementById('overlay'); return !!(o && !o.classList.contains('hidden')); };

// ---------------------------------------------------------------- per house (nothing saved)
export function reset(H) {
  WR.reset(H); WR.load();   // the scenes: stopped, and their file fetched the first time a house opens
  for (const it of ((H.plan && H.plan.items) || [])) { if (it._y0 != null) { it.y = it._y0; it.x = it._x0; it._y0 = it._x0 = null; } it._liftBy = null; it._bitHide = false; }
  H.bitWall = [];
  H.bitFloor = []; H.bitCritters = []; H.bitDone = {}; H.bitLast = {}; H.bitLeak = null; H.bitThermo = null; H.bitDrips = []; H.bitFx = []; H.bitCloud = null; H.bitHoles = [];
  H.bitFiveDone = false; H.bitTouchT = H.t || 0; H._bitView = null; H.bitThermoSet = 0;
  H._bitLoops = null; try { uk.SND.scene('bits', null); } catch (e) {}
  if (!H.lotId || H.home || !H.grid) return;
  if (H.spots && !H.spots.some(z => z.use === 'basin')) for (const k of ['sink_bath', 'mirror']) for (const it of (H.plan && H.plan.items) || []) {
    if (it.k !== k || !it.w) continue; const r = H.roomAt(it.x + it.w / 2, it.y + Math.max(1, it.h - 1)); if (!r || !isBath(r) || H.spots.some(z => z.use === 'basin' && z.room === r.id)) continue;
    const [x, y] = H.clampIn(it.x + it.w / 2, k === 'mirror' ? r.y + r.face + 6 : it.y + it.h + 3); if (H.roomAt(x, y) !== r) continue;
    H.spots.push({ id: 'basin_' + H.spots.length, use: 'basin', act: 'idle', x, y, room: r.id, item: it });
  }
  if (H.spots && !H.spots.some(z => z.use === 'bittable2')) for (const s0 of H.spots.filter(z => z.use === 'table' && z.item)) {   // 45: a second seat at a one-seat table: its chairs
    const it = s0.item; if (H.spots.filter(z => z.use === 'table' && z.item === it).length > 1) continue;
    const chairs = ((H.plan && H.plan.items) || []).filter(o => o !== it && /chair|stool/.test(o.k) && o.w && Math.abs(o.x + o.w / 2 - (it.x + it.w / 2)) < it.w / 2 + 16 && Math.abs(o.y + o.h - (it.y + it.h)) < 16);
    const seats = chairs.length ? chairs.map(o => [o.x + o.w / 2, o.y + o.h - 1]) : it.w >= 44 ? [[it.x + it.w - (s0.x - it.x), s0.y]] : [];
    for (const [x, y] of seats) if (Math.hypot(x - s0.x, y - s0.y) >= 10) H.spots.push({ id: 'bittable2_' + H.spots.length, use: 'bittable2', act: 'sit', x, y, room: s0.room, item: it, bitOnly: true });
  }
  if (H.spots && !H.spots.some(z => z.use === 'washer' || z.use === 'bitwasher')) for (const it of (H.plan && H.plan.items) || []) {   // 32: a spot in front of a rental's washer
    if (it.k !== 'washer' || !it.w) continue; const r = H.roomAt(it.x + it.w / 2, it.y + Math.max(1, it.h - 1)); if (!r) continue;
    const [x, y] = H.clampIn(it.x + it.w / 2, it.y + it.h + 3); if (H.roomAt(x, y) !== r) continue;
    H.spots.push({ id: 'bitwasher_' + H.spots.length, use: 'bitwasher', act: 'idle', x, y, room: r.id, item: it, bitOnly: true });
  }
  H.bitThermo = thermoSpot(H); H.bitLeak = leakSpot(H);
  try { uk.SND.need(NAMES); } catch (e) {}
}
const NAMES = ['tv_cheer', 'vacuum_on', 'vacuum_loop', 'vacuum_off', 'phone_buzz', 'cereal_pour', 'crunch', 'radio_loop', 'record_scratch', 'sock_squeak', 'chair_creak', 'bucket_plink', 'tv_static', 'thwack',
  'blanket_rustle', 'mouse_squeak', 'broom_swish', 'scurry', 'thermostat_beep', 'slow_song_loop', 'curtain_rustle', 'high_five'];
// you touched the house (a tap, a grab, a pan or zoom): the high five waits for a quiet moment
export function touch(H) { H.bitTouchT = H.t; }

// ---------------------------------------------------------------- who may do what
const heldNow = p => ['held', 'fall', 'land'].includes(p.state);
function busyPerson(H, p) {
  if (p.scene || p.xb) return true;   // in a little-world scene (world/run.js), or out using an extra (extras.js)
  return !!(p.me || p.pet || p.hidden || p.leaving || p.voice || p.visitor || p.tagging || p.watering > 0 || p.chore || p.wipeSelf > 0 || p.chg || p.pointAt != null || p.wet || p.angry > 0 || p.shove > 0 || p.shiver > 0 || p.refused || heldNow(p) || p.after || p.outside || p.anim);
}
function awake(H, p) { const w = H.routineSpot(p.id); return w !== 'bed' && w !== 'away'; }
// the house can't have one going: you're there in person, a talk, a visitor, someone held, decorating
function houseQuiet(H) {
  if (H.home || !H.lotId || H.me || H.talk || H.held || (H.decorating && H.decorating())) return false;
  if (H.people.some(q => q.visitor)) return false;
  return true;
}
// the rules for a person, whatever the house (who they are)
export function cleanHere(H) { return !!(H.clean && H.clean()) || tenantsIn(H.lotId).some(id => H.minor(id)) || H.people.some(q => H.minor(q.id)); }
export function allowedWho(H, id, b) {
  const nm = who(H, id), real = realName(H, id), minor = H.minor(id);
  if ((b.who === 'crude' || b.bath || b.undressed || b.modestyHide) && cleanHere(H)) return false;   // a clean house (kids, the Baileys, Phil, the friends): nobody, ever
  if (b.only && !b.only.includes(nm)) return false;
  if (nm === 'dani' && b.id === 'cereal_fridge' && ['vegan', 'no_carb', 'no_sugar'].includes(foodRule(S.day))) return false;   // no bowl of cereal on those days
  if (real) {
    if (real === '?') return false;
    if (!(b.real || []).includes(real) && !(b.only || []).includes(real)) return false;
    if (b.bath || b.who === 'crude' || b.undressed) return false;
    if (b.lying && !['kelly', 'dez'].includes(real)) return false;   // lying down: only the Bailey parents (10)
  }
  if (minor && (!b.kids || b.bath || b.lying || b.who === 'adult' || b.who === 'crude' || b.undressed || b.with === 'couple')) return false;
  if ((b.who === 'crude' || b.undressed) && (H.cleanP(id) || FR.dressed(H, id))) return false;
  return true;
}
function spotsFor(H, p, use) {
  let [u, where] = String(use).split('@'); const noBath = FR.isFriend(H, p.id) || H.real(p.id) || H.minor(p.id);
  if (u === 'washer' && !H.spots.some(z => z.use === 'washer')) u = 'bitwasher';   // a rental's washer (see reset)
  const also = u === 'table' && p.bit && p.bit.b && p.bit.b.with ? 'bittable2' : null;   // two at one table: the bits' second seat
  return H.spots.filter(s => (s.use === u || (also && s.use === also)) && (where === 'bath' ? isBath(s.room) : true) && !(noBath && isBath(s.room)) && !(u === 'bed' && H.noBed(p.id)) && !(u === 'couch' && s.item && /chair|stool/.test(s.item.k)));
}
function firstSpot(H, p, uses, free = true) {
  for (const u of String(uses).split('|')) {
    const c = spotsFor(H, p, u).filter(s => !free || !H.busy(s, p) || p.spot === s.id);
    if (!c.length) continue;
    const m = p.bit && p.bit.mate, mi = m && ((m.spot && (H.spot(m.spot) || {}).item) || (m.bit && m.bit.useItem));
    if (m) { const same = mi && c.find(s => s.item === mi && s.id !== m.spot && (!m.bit || !m.bit.useSpot || s.id !== m.bit.useSpot)); if (same) return same; c.sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y)); return c[0]; }
    const own = c.filter(s => s.owner === p.id || !s.owner), from = own.length ? own : c;
    from.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    return from[0];
  }
  return null;
}
// the house's own plants (Hannah's has a great many), not the ones in a bathroom
function plantsIn(H) { return ((H.plan && H.plan.items) || []).filter(it => /^plant/.test(it.k) && it.w && !isBath(H.roomAt(it.x + it.w / 2, it.y + it.h - 1))); }
// 42: a repair at this house in the last few days (game.js keeps S.repaired), and the thing it fixed (not a bathroom one)
const FIXED_USE = { drip_faucet: 'sink', dead_burner: 'stove', fridge_hum: 'fridge', drafty_window: 'window', tv_fritz: 'tv', sticky_door: 'door' };
function repairedUse(H, p, days = 2) { for (const r of (S.repaired || []).slice().reverse()) { if (r.house !== H.lotId || (S.day || 1) - r.day > days) continue; const u = FIXED_USE[r.type]; if (u && spotsFor(H, p, u).some(z => !isBath(z.room))) return u; } return null; }
function petsOf(H, p, bear = false) { return (H.pets || []).filter(q => q.state === 'rest' && !q.bitBy && (bear || !q.bear) && !(q.perch && q.perch.up) && (q.owners || []).some(o => kids(H).includes(o) || o === p.id)); }
// the bit's own pets: Bear only for the bits that ask for him (b.bear: him and nobody else); b.noBath: not in or by a bathroom
const bearOK = b => b.id === 'fetch_hall' || !!b.bear;
function bitPets(H, p, b) {
  return petsOf(H, p, bearOK(b)).filter(q => (b.pet === 'any' || q.kind === b.pet) && (!b.bear || q.bear) && (!b.noBath || !nearBath(H, q.x, q.y)));
}
// in a bathroom, or within a few steps of a bathroom's doorway
function nearBath(H, x, y) {
  if (isBath(H.roomAt(x, y))) return true;
  return (H.doors || []).some(d => (isBath(d.U || d.L) || isBath(d.Lo || d.R)) && Math.hypot((d.v ? (d.L.x + d.L.w) : d.x) - x, (d.v ? d.y : (d.U.y + d.U.h)) - y) < 26);
}
// 79: Alexis alone at home: nobody else in, nobody visiting or due over in the next two hours (Pablo included), and
// nobody out on the next porch (the map's new folks stand on their front steps)
function aloneHere(H, p) {
  if (H.people.some(q => q !== p && !q.pet)) return false;
  if (tenantsIn(H.lotId).some(id => id !== p.id && H.routineSpot(id) !== 'away')) return false;
  const h = hourNow(H);
  try { if (typeof G.visitorsAt === 'function' && (G.visitorsAt(H.lotId) || []).some(v => v.now || (v.from >= h && v.from < h + 2))) return false; } catch (e) {}
  try { if (FR.visits().some(v => v.at === H.lotId && h < v.to && v.from < h + 2)) return false; } catch (e) {}
  const me = G.lot(H.lotId); if (!me || !me.door) return true;
  for (const hid in (S.hh || {})) {
    const l = G.lot(S.hh[hid].lot); if (!l || !l.door || l === me) continue;
    if (Math.abs(l.door[1] - me.door[1]) < 24 && Math.abs(l.door[0] - me.door[0]) < 70 && Object.values(S.tenants || {}).some(t => t.hh === hid && t.house === S.hh[hid].lot)) return false;
  }
  return true;
}
function fitsHouse(H, p, b) {
  for (const n of b.needs || []) if (!String(n).split('|').some(u => u === 'plant' ? plantsIn(H).length : spotsFor(H, p, u).length)) return false;
  if (b.partner && b.with) for (const u of new Set(b.partner.filter(t => t.use).map(t => String(t.use)))) if ((b.steps || []).some(t => String(t.use) === u)) {   // both use it: two seats on one piece
    const per = new Map(), alt = u.split('|'); for (const sp of H.spots) if (alt.includes(sp.use) || (sp.use === 'bittable2' && alt.includes('table'))) { const k = sp.item || sp.id; per.set(k, (per.get(k) || 0) + 1); }
    if (![...per.values()].some(v => v >= 2)) return false;
  }
  if (b.pet && !bitPets(H, p, b).length) return false;
  if (b.alone && !aloneHere(H, p)) return false;
  if (G.RULES.bans(H.lotId, b.id)) return false;      // a rule against just that, and they follow it (Basil)
  if (b.tvspot && !tvSpot(H, p)) return false;   // 80: no free place by the TV, so not in this house
  if ((b.who === 'crude' || b.bath || b.undressed || b.modestyHide) && cleanHere(H)) return false;
  if (b.when) {
    const w = b.when, probs = problemsAt(H.lotId).map(x => x.type);
    if (w.rule && !G.RULES.shows(H.lotId, w.rule, w.how)) return false;      // a house rule, followed or bent or broken (rules.js, Basil)
    if (w.problem && !probs.includes(w.problem)) return false;
    if (w.cold && !coldNow(H)) return false;
    if (w.hot && !(seasonOf(S.day || 1) === 'summer' && hourNow(H) > 11 && hourNow(H) < 19)) return false;
    if (w.mice && !miceNow(H)) return false;
    if (w.repaired && !repairedUse(H, p, w.repaired)) return false;
    if (w.hours) { const h = H.clock(); if (!w.hours.some(([a, z]) => (h >= a && h < z) || (h + 24 >= a && h + 24 < z))) return false; }
  }
  if (b.id === 'leak_bucket' && (!H.bitLeak || (H.bitFloor || []).some(f => f.k === 'bucket'))) return false;
  if (b.id === 'thermostat_war' && !H.bitThermo) return false;
  return true;
}
export function coldNow(H) {
  const s = seasonOf(S.day || 1), probs = problemsAt(H.lotId).map(x => x.type);
  let snow = false; try { snow = weatherOf(S.day || 1, S.seed || 1) === 'snow'; } catch (e) {}
  return s === 'winter' || (probs.includes('drafty_window') && s !== 'summer') || snow;
}
// there are no mice in the game: a run-down house has a mouse on some days (only for this bit)
export function miceNow(H) {
  let c = 70; try { c = G.condition(H.lotId); } catch (e) {}
  return c < 56 && (FU.hashStr(H.lotId + ':mouse:' + (S.day || 1)) % 3 === 0);
}
// a second person for the two-person bits: home, awake, free, and the rules fit both
function partnerFor(H, p, b) {
  const hh = FU.personOf(p.id, D, S).hh, a = who(H, p.id);
  const c = H.people.filter(q => q !== p && !q.bit && !busyPerson(H, q) && q.state === 'act' && awake(H, q) && allowedWho(H, q.id, b.only ? Object.assign({}, b, { only: null }) : b) && H.grid.path(p.x, p.y, q.x, q.y));   // (a bit only for one person: the other is just there to listen)   // (and can walk to them: the two halves of a duplex can't)
  if (b.with === 'couple') return c.find(q => { const z = who(H, q.id); if ((a === 'kelly' && z === 'dez') || (a === 'dez' && z === 'kelly')) return true; if (H.real(q.id) || H.real(p.id)) return false; const o = FU.personOf(q.id, D, S); return !!hh && o.hh === hh && o.kind === 'couple' && !H.minor(q.id); }) || null;
  return c.find(q => !!H.real(q.id) === !!H.real(p.id)) || null;   // a real person only ever pairs with another real one
}

// ---------------------------------------------------------------- favorites: the same every visit (from the person's id)
const favCache = new Map();
export function favorites(H, id) {
  const key = id + '|' + (BD.data ? BD.data.live.join(',') : '');
  if (favCache.has(key)) return favCache.get(key);
  const per = FU.personOf(id, D, S), tags = new Set();
  let styles = [];
  try { styles = (FU.profileOf(per, FU.rng(id + ':style')) || {}).styles || []; } catch (e) {}
  for (const s of styles) tags.add(s);
  for (const q of per.quirks || []) tags.add('q:' + (q.id || q));
  for (const s of H.seesOf(id) || []) tags.add('s:' + s);
  if ((H.pets || []).some(q => (q.owners || []).includes(id))) tags.add('s:pet');
  const pool = Object.values(bits()).filter(b => live(b) && !b.rare && !b.only && !b.when && !b.trigger && allowedWho(H, id, b));
  const r = FU.rng(id + ':bits'), n = 5 + Math.floor(r() * 2), out = [];
  const w = b => 1 + 2.5 * (b.likes || []).filter(t => tags.has(t)).length;
  const left = pool.slice();
  while (out.length < n && left.length) {
    const tot = left.reduce((a, b) => a + w(b), 0); let x = r() * tot, i = 0;
    for (; i < left.length - 1; i++) { x -= w(left[i]); if (x <= 0) break; }
    out.push(left.splice(i, 1)[0].id);
  }
  for (const b of Object.values(bits())) if (b.only && live(b) && b.only.includes(who(H, id)) && allowedWho(H, id, b)) out.unshift(b.id);   // their special, always
  favCache.set(key, out); return out;
}

// ---------------------------------------------------------------- choosing one (houseview.think calls this first)
export function think(H, p) {
  if (p.scene) return true;   // in a scene (world/run.js drives it)
  if (!BD.ready || !H.bitFloor) return false;
  if (p.bit) {
    const B = p.bit;
    if (B.wantThink && !B.broken) { B.wantThink = false; next(H, p); return true; }
    // grabbed (or something else took them) mid-bit: once they're free again, the thing still in their hand goes back
    const loose = (B.prop && !B.stowed) || H.bitFloor.some(f => f.by === p && !f.stays && f.k === 'sock' && !f.carrier);
    if (!B.wrapping || (B.broken && loose)) { B.broken = false; B.wrapping = false; wrapUp(H, p); return !!p.bit; }
    end(H, p, true); return false;
  }
  if (!houseQuiet(H) || busyPerson(H, p) || !awake(H, p)) return false;
  if (p.bitNext == null) p.bitNext = H.t + 3 + Math.random() * 8;
  if (H.t < p.bitNext) return false;
  const b = choose(H, p);
  if (!b || !begin(H, p, b)) { p.bitNext = H.t + 6 + Math.random() * 10; return false; }
  return true;
}
export function choose(H, p, o = {}) {
  const all = Object.values(bits()).filter(b => live(b) && !b.trigger && allowedWho(H, p.id, b) && fitsHouse(H, p, b) && H.bitLast[p.id] !== b.id && (!b.with || partnerFor(H, p, b)));
  if (!all.length) return null;
  // the house first: a leak, a broken TV, the cold, a mouse
  const house = all.filter(b => b.when && !(H.bitDone[b.id] > H.t - (b.id === 'smack_tv' ? 50 : 90)));
  if (house.length && (o.force || Math.random() < 0.6)) return pick(house);
  if (!o.force && Math.random() < 0.5) return null;   // about half of what you see stays ordinary
  const rare = all.filter(b => b.rare);
  if (rare.length && Math.random() < 1 / 12) return pick(rare);
  const fav = new Set(favorites(H, p.id)), mine = all.filter(b => fav.has(b.id) && !b.when && !b.rare);
  return mine.length ? pick(mine) : null;
}
// one of these, right now, by whoever's home and free for it (rules.js: a house rule you haven't seen yet). False if nobody can (Tansy)
export function beginOne(H, ids) {
  if (!BD.ready || !H.bitFloor || !houseQuiet(H)) return false;
  for (const p of H.people) {
    if (p.pet || p.bit || p.porch || p.state !== 'act' || busyPerson(H, p) || !awake(H, p)) continue;
    const L = ids.map(i => bits()[i]).filter(b => b && live(b) && allowedWho(H, p.id, b) && fitsHouse(H, p, b)); if (L.length && begin(H, p, pick(L))) return true;
  }
  return false;
}
// start bit b on p (and a partner, for the two-person ones). False if it can't start here.
export function begin(H, p, b, o = {}) {
  if (typeof b === 'string') b = bits()[b];
  if (!b || p.bit) return false;
  let mate = null;
  if (b.with) { mate = o.mate || partnerFor(H, p, b); if (!mate || mate.bit) return false; }
  if (b.pet) { const q = o.pet || pick(bitPets(H, p, b)); if (!q) return false; o.pet = q; }
  if (b.steps.some(s => s.go === 'slide_start') && !slideRun(H, p)) return false;
  start(H, p, b, 'lead', mate, o);
  if (mate) start(H, mate, b, 'partner', p, o);
  return true;
}
function speakRoll(H, p, b) {
  const keyed = (b.steps || []).some(t => typeof t.say === 'string' && linesOf(H, p, b, t.say, true).length);   // (80-82: a line for each moment)
  if (!keyed && !linesOf(H, p, b, 'any', true).length && !(b.with && (entry(b) || {}).pair)) return false;
  const e = entry(b), say = e && e.say != null ? e.say : 0.5;
  if (b.group === 'withyou') return Math.random() < say;
  return Math.random() < 1 / 3 && Math.random() < say;   // at most one in three, and the line's own rate
}
function start(H, p, b, role, mate, o) {
  const steps = (role === 'partner' ? b.partner : b.steps) || [];
  p.bit = { id: b.id, b, steps: steps.slice(), i: -1, role, mate, pet: role === 'lead' ? o.pet || null : null, prop: null, src: null, t0: H.t, speak: role === 'lead' ? speakRoll(H, p, b) : !!(mate && mate.bit && mate.bit.speak), said: false, sync: -1 };
  p.path = []; p.after = null; p.pointAt = null; p.snack = false; p.forceT = 0;
  H.bitDone[b.id] = H.t; H.bitLast[p.id] = b.id;
  if (H.bitLog) H.bitLog.push(['start', p.id, b.id, role]);
  next(H, p);
}
function end(H, p, quiet) {
  const B = p.bit; if (!B) return;
  if (H.bitLog) H.bitLog.push(['end', p.id, B.id, B.broken ? 'broken' : B.wrapped ? 'wrapped' : 'ok', B.prop || '']);
  for (const f of H.bitFloor) if (f.by === p && !f.stays) f.gone = true;
  H.bitFloor = H.bitFloor.filter(f => !f.gone);
  for (const c of H.bitCritters) if (c.by === p) { if (c.k === 'spider' && c.drop > 0) { c.up = true; c.by = null; } else c.gone = true; }
  H.bitCritters = H.bitCritters.filter(c => !c.gone);
  if (B.pet && B.pet.bitBy === p) freePet(H, B.pet);
  if (B.wet) { p.wet = 0; p.keepWet = false; }
  dropCouch(H, p); rideEnd(H, p);
  const m = B.mate; if (m && m.bit && m.bit.mate === p) { m.bit.mate = null; if (m.bit.waitSync != null) { m.bit.waitSync = null; wrapUp(H, m); } }
  p.bit = null; p.hz = heldNow(p) ? p.hz : 0; p.bitFlip = false; p.forceT = 0; p.bitFrame = null; p.bitDoll = null; p.bitMabel = null;
  p.bitNext = H.t + 22 + Math.random() * 26;
  if (!quiet && !heldNow(p) && p.state !== 'walk') { p.state = 'act'; p.timer = 0.4 + Math.random() * 0.6; p.after = null; }
}
// stop what they're doing and put the thing away
function wrapUp(H, p) {
  const B = p.bit; if (!B) return;
  if (H.bitLog) H.bitLog.push(['wrap', p.id, B.id, B.i, (new Error().stack || '').split('\n').slice(2, 4).map(l => l.trim().split(' ')[1]).join('<')]);
  dropCouch(H, p); rideEnd(H, p);
  B.wrapping = true; B.wrapped = true; B.talkPool = null; B.loop = null; B.walkPose = null; B.pose = null; B.air = null; B.five = null; B.frozen = false;
  if (!heldNow(p)) p.hz = 0;
  const st = [];
  if (H.bitFloor.some(f => f.by === p && !f.stays && f.k === 'sock' && !f.carrier)) st.push({ go: 'prop:sock' }, { pose: 'crouch', secs: 0.7, lift: 'sock' });
  if (B.pet && B.pet.bitBy === p) freePet(H, B.pet);
  const m = B.mate; B.mate = null;
  if (m && m.bit && m.bit.mate === p) { m.bit.mate = null; if (!m.bit.wrapping && !heldNow(m)) wrapUp(H, m); }
  B.steps = st; B.i = -1; B.stowed = !B.prop;
  for (const c of H.bitCritters) if (c.by === p && c.k === 'spider') c.up = true; else if (c.by === p && c.k === 'mouse' && !c.home) critterDo(H, p, 'hole');
  if (heldNow(p)) { B.broken = true; return; }   // they put it away after you put them down (houseview's think comes back here)
  B.broken = false;
  next(H, p);
}

// ---------------------------------------------------------------- running the steps
function next(H, p) {
  const B = p.bit; if (!B) return;
  B.pose = null; B.walkPose = null; B.air = null; B.loop = null; B.step = null; if (B.ride && !(B.steps[B.i + 1] || {}).ride) rideEnd(H, p); B.wantThink = false; B.frozen = false; B.pauseT = null; B.resume = null; B.waitPet = null; B.waitSync = null; B.putAway = false; B.dest = null;
  if (B.i + 1 >= B.steps.length) { if (B.prop && !B.stowed) return stow(H, p); return end(H, p); }
  // their day moves on (bedtime, out the door) or the house gets busy: wrap it up
  if (!B.wrapping && B.i >= 0 && (B.b.who === 'crude' || B.b.bath || B.b.undressed || B.b.modestyHide) && cleanHere(H)) return wrapUp(H, p);   // somebody who keeps the house clean came in
  if (!B.wrapping && B.i >= 0 && (!awake(H, p) || (!houseQuiet(H) && B.b.group !== 'withyou') || (B.b.with && !B.mate))) return wrapUp(H, p);
  if (!B.wrapping && B.i >= 0 && B.b.alone && !aloneHere(H, p)) return wrapUp(H, p);   // somebody came home
  B.i++;
  const s = B.steps[B.i];
  B.step = s; p.actT = 0; p.hz = 0;
  if (s.sound && !s.critterDo) sfx(H, s.sound);
  if (s.give) { B.prop = s.give; B.stowed = false; B.src = null; B.pocket = false; }   // (it's already in their hand: the drink from the fridge)
  if (s.talk) talkPools(H, p, s.talk);
  if (s.say) sayLine(H, p, s);
  if (s.fx) fxOn(H, p, s.fx);
  if (s.face && !s.go && !s.use) face(H, p, s.face);
  if (s.thermo != null) H.bitThermoSet = s.thermo;
  if (s.head !== undefined) B.head = s.head || null;
  if (s.hair) B.head = s.hair;
  if (s.real === 'skip' && H.real(p.id)) return later(H, p, 0.05);
  if (s.phil === 'skip' && who(H, p.id) === 'phil') return later(H, p, 0.05);
  if (s.phil === 'only' && who(H, p.id) !== 'phil') return later(H, p, 0.05);
  if (s.built && B.prop === 'flatpack') { B.prop = null; B.stowed = true; B.board = null; H.bitFx.push({ k: 'spark', x: p.x + (p.dir === 'left' ? -8 : 8), y: p.y - 6, t: 0 }); if (who(H, p.id) !== 'phil') { const [x, y] = H.clampIn(p.x + (p.dir === 'left' ? -9 : 9), p.y + 2); H.bitFloor.push({ k: 'leftover', x, y, by: p }); } }
  if (s.hang && B.prop === 'picture' && B.wallAt) { B.prop = null; B.stowed = true; const ph = who(H, p.id) === 'phil'; B.pic = { x: B.wallAt.x, y: B.wallAt.y, fr: ph ? 0 : 1 }; H.bitWall.push(B.pic); }
  if (s.hang === 'again' && B.pic && B.pic.fr) B.pic.fr = B.pic.fr === 1 ? 2 : 1;
  if (s.ride) rideStart(H, p, s);
  if (s.lift === 'couch') liftCouch(H, p);
  if (s.wet) { p.wet = 1; p.keepWet = true; B.wet = true; }
  if (s.shiver) p.shiver = s.shiver;
  if (s.flip && B.board) { B.board.flipped = H.t; H.bitFx.push({ k: 'pieces', x: B.board.x, y: B.board.y - 2, t: 0 }); }
  if (s.five) return fiveStart(H, p);
  if (s.critter) { critter(H, p, s); return later(H, p, 0.15); }
  if (s.critterDo) { critterDo(H, p, s.critterDo); if (s.sound) sfx(H, s.sound); if (!s.pose) return later(H, p, s.critterDo === 'hole' ? 0.3 : 0.6); }
  if (s.pet && !s.move) return petStep(H, p, s);
  if (s.sync != null) return syncStep(H, p, s.sync);
  if (s.take) return take(H, p, s);
  if (s.go) { B.walkPose = s.walk || null; return goTo(H, p, s); }
  if (s.use) return useSpot(H, p, s);
  if (s.move) return move(H, p, s);
  if (s.pose) return pose(H, p, s);
  if (s.secs) return later(H, p, R(s.secs));
  return later(H, p, 0.05);
}
// off a seat or the furniture's edge and onto the floor in front of it (a crouch or a pose is never drawn on top of the couch)
function floorUp(H, p) { if (!H.grid.free(p.x, p.y)) { slideTo(H, p, ...H.clampIn(p.x, p.y)); p.spot = null; } }
// off a seat or the edge of a piece: a quick slide to the floor in front of it (about 0.2 s, never a hop in one frame)
function slideTo(H, p, x, y, hz = 0) { const d = Math.hypot(x - p.x, y - p.y); if (d < 0.05 && !hz) return; p.bitSlide = { x, y, v: Math.max(12, d / 0.2), hz, d0: Math.max(d, 0.01) }; }
function slideStep(H, p, dt) {
  const S2 = p.bitSlide; if (!S2) return;
  if (p.state === 'walk' || p.state === 'held' || heldNow(p) || p.spot != null) { p.bitSlide = null; if (S2.hz) p.hz = 0; return; }   // (walking off, sat down, or picked up: that takes over)
  const dx = S2.x - p.x, dy = S2.y - p.y, d = Math.hypot(dx, dy), st = Math.min(3, S2.v * dt);
  if (d <= st) { p.x = S2.x; p.y = S2.y; p.bitSlide = null; if (S2.hz) p.hz = 0; return; }
  p.x += dx / d * st; p.y += dy / d * st; if (S2.hz) p.hz = S2.hz * Math.max(0, (d - st) / S2.d0);
}
function later(H, p, secs) { p.state = 'act'; p.timer = secs; p.bit.wantThink = true; }
function hold(H, p) { p.state = 'act'; p.timer = 1e9; p.bit.wantThink = false; }
// walk somewhere, then cb
function walk(H, p, x, y, speed, cb, target = null) {
  const B = p.bit, i = B.i;
  if (target == null) [x, y] = H.clampIn(x, y);
  // no way to walk there (the far half of a duplex, a closed-off room): never through a wall. Mid-bit, they call it off;
  // putting things away, it goes back from where they stand
  if (target == null && Math.hypot(x - p.x, y - p.y) > 3 && !H.grid.path(p.x, p.y, x, y)) {
    // a spot against a wall can read as the far side of it: try just in front of it (and either side) first
    for (const [dx, dy] of [[0, 6], [0, 10], [-7, 4], [7, 4], [0, -6]]) { const [cx, cy] = H.clampIn(x + dx, y + dy); if (H.grid.free(cx, cy) && H.grid.path(p.x, p.y, cx, cy)) { x = cx; y = cy; break; } }
  }
  if (target == null && Math.hypot(x - p.x, y - p.y) > 3 && !H.grid.path(p.x, p.y, x, y)) {
    if (H.bitLog) H.bitLog.push(['nopath', p.id, B.id, B.i, Math.round(p.x), Math.round(p.y), Math.round(x), Math.round(y)]);
    if (B.wrapping) { p.state = 'act'; p.path = []; return cb(p); }
    return wrapUp(H, p);
  }
  B.dest = { x, y };
  p.path = H.route(p.x, p.y, x, y); p.state = 'walk'; p.target = target; p.spot = null; p.speed = speed || 28; p.forceT = 0;
  p.after = q => { if (q.bit !== B || B.i !== i) return; cb(q); };
}
function pose(H, p, s) {
  const B = p.bit;
  if (B.prop === 'flatpack' && s.pose === 'kneel' && !B.board) { const d = p.dir === 'left' ? -1 : 1, [x, y] = H.clampIn(p.x + d * 9, p.y + 1); B.board = { k: 'flatpack', x, y, sortY: y }; }
  if (!p.spot && !s.chair && p.state !== 'held' && !H.grid.free(p.x, p.y)) slideTo(H, p, ...H.clampIn(p.x, p.y));   // a pose off a seat: on the floor in front of it
  B.pose = s.pose; B.air = s.air ? s.pose : null; B.loop = s.loop || null;
  p.hz = s.chair ? CHAIR_UP : (s.hz || 0);
  if (s.drop === 'sock') { const [x, y] = H.clampIn(p.x + (p.dir === 'left' ? -6 : 6), p.y + 2); H.bitFloor.push({ k: 'sock', x, y, by: p }); }
  if (s.place === 'bucket' && B.prop === 'bucket') { B.prop = null; B.stowed = true; H.bitFloor.push({ k: 'bucket', x: H.bitLeak ? H.bitLeak.x : p.x, y: H.bitLeak ? H.bitLeak.y : p.y + 2, by: p, stays: 'roof_leak', fill: 0 }); }
  if (s.throw === 'ball' && B.prop === 'ball') { const run = B.slide || slideRun(H, p); B.prop = null; B.stowed = true; const tx = run ? (Math.abs(run.x1 - p.x) > Math.abs(run.x0 - p.x) ? run.x1 : run.x0) : p.x + (p.dir === 'left' ? -40 : 40), [bx, by] = H.clampIn(tx, run ? run.y : p.y); H.bitFloor.push({ k: 'ball', x: p.x + (bx > p.x ? 5 : -5), y: p.y, tx: bx, ty: by, by: p }); p.dir = bx < p.x ? 'left' : 'right'; B.face = p.dir; }
  if (s.lift === 'sock') { for (const f of H.bitFloor) if (f.by === p && f.k === 'sock') f.gone = true; H.bitFloor = H.bitFloor.filter(z => !z.gone); }
  later(H, p, R(s.secs || 1));
}
function useSpot(H, p, s) {
  const B = p.bit; if (s.use === 'repaired') { const u = repairedUse(H, p); if (!u) return later(H, p, 0.05); s = Object.assign({}, s, { use: u }); }
  const cur = p.spot && H.spot(p.spot);
  const sp = cur && String(s.use).split('|').some(u => spotsFor(H, p, u).includes(cur)) ? cur : firstSpot(H, p, s.use);   // staying put only if this seat is one the bit may use
  if (!sp) { if (B.i === 0) { B.steps = []; return end(H, p); } return later(H, p, 0.05); }
  B.useItem = sp.item || null; B.useSpot = sp.id;
  const at = () => { p.spot = sp.id; p.x = sp.x; p.y = sp.y; B.pose = s.pose || null; if (B.prop && !B.stowed && !B.board && BOARD[B.prop] && sp.item) { const it = sp.item; B.board = { k: BOARD[B.prop], x: it.x + it.w / 2, y: it.y + Math.min(it.h - 2, 7), sortY: it.y + it.h + 0.2 }; } B.air = s.air ? (s.pose || null) : null; B.loop = s.loop || null; p.hz = 0; if (s.face) face(H, p, s.face); later(H, p, R(s.secs || 2)); };
  if (p.spot === sp.id) return at();
  walk(H, p, sp.x, sp.y, s.speed || 28, at, sp.id);
}
function goTo(H, p, s) {
  let t = target(H, p, s.go);
  if (!t && s.go === 'pet' && p.bit.i === 0 && p.bit.pet && p.bit.pet.bear) { p.bit.steps = []; return end(H, p); }   // 82: no room beside Bear, so it doesn't happen
  if (!t) return later(H, p, 0.05);
  // from a seat (the couch, a chair): count from the floor in front of it, so nobody is left standing where the seat is
  const [fx, fy] = p.spot || !H.grid.free(p.x, p.y) ? H.clampIn(p.x, p.y) : [p.x, p.y];
  const reach = z => Math.hypot(z.x - fx, z.y - fy) < 3 || H.grid.path(fx, fy, z.x, z.y);
  if (!reach(t) && !/^(prop|leak|thermostat)/.test(s.go)) {   // the table they'd use is out of reach: do it right about here instead
    const a = target(H, p, 'away:2'); t = a && reach(a) ? Object.assign(a, { face: t.face }) : { x: fx, y: fy, face: t.face };
  }
  const done = () => { if (!p.spot && !H.grid.free(p.x, p.y)) slideTo(H, p, ...H.clampIn(p.x, p.y)); if (s.face) face(H, p, s.face); else if (t.face) face(H, p, t.face); later(H, p, 0.15); };   // (never left standing on the furniture)
  if (Math.hypot(t.x - p.x, t.y - p.y) < 3 && H.grid.free(p.x, p.y)) { p.spot = null; return done(); }
  walk(H, p, t.x, t.y, s.speed || 28, done);
}
// fetch a prop: walk to where it's kept, bend down, it's in their hand. Pocket things just come out.
function take(H, p, s) {
  const B = p.bit, def = (BD.data.props || {})[s.take] || {}, from = def.from || 'pocket';
  if (from === 'here') { B.src = { x: p.x, y: p.y }; B.prop = s.take; B.stowed = false; B.pose = def.takePose || 'crouch'; return later(H, p, 0.6); }   // 80: it's on the piece she's standing at (and goes back there)
  if (from === 'pocket' || from === 'none') { B.src = null; B.prop = s.take; B.stowed = false; return later(H, p, 0.35); }
  const sp = sourceSpot(H, p, from);
  if (!sp) { B.src = null; B.prop = s.take; B.stowed = false; B.pocket = true; return later(H, p, 0.3); }
  B.src = { x: sp.x, y: sp.y };
  const done = () => { floorUp(H, p); B.prop = s.take; B.stowed = false; B.pose = def.takePose || 'crouch'; later(H, p, 0.6); };   // (takePose: Dani has no crouch, she picks the remote up standing)
  if (Math.hypot(sp.x - p.x, sp.y - p.y) < 4) return done();
  walk(H, p, sp.x, sp.y, s.speed || 30, done);
}
function sourceSpot(H, p, from) {
  const uses = (BD.data.sources || {})[from] || [];
  let best = null, bd = 1e9;
  for (const s of H.spots) {
    if (!uses.includes(s.use) || isBath(s.room)) continue;
    let x = s.x, y = s.y;
    if (s.use === 'bed') { if (H.noBed(p.id)) continue; [x, y] = H.bedside(s); }
    if (s.use === 'door') { y -= 8; [x, y] = H.clampIn(x, y); }
    if (H.grid && !H.grid.free(x, y)) [x, y] = H.clampIn(x, y);   // (on the floor beside it, never inside the piece)
    const d = Math.hypot(x - p.x, y - p.y) + (s.owner && s.owner !== p.id ? 60 : 0) + uses.indexOf(s.use) * 15;
    if (d < bd) { bd = d; best = { x, y }; }
  }
  return best;
}
// what goes down on the table while they're at it
const BOARD = { puzzle: 'jigsaw', board_game: 'board_game', laptop: 'laptop' };
// the couch comes up a little (and wobbles when two carry it), and always back down
function couchOf(H, p) { const sp = firstSpot(H, p, 'couch', false); return sp && sp.item; }
function liftCouch(H, p) { const B = p.bit, it = couchOf(H, p); if (!it || it._liftBy) return; it._y0 = it.y; it._x0 = it.x; it._liftBy = p; B.lifted = it; it.y = it._y0 - 3; }
function dropCouch(H, p) { const B = p.bit, it = B && B.lifted; if (!it) return; if (it._y0 != null) { it.y = it._y0; it.x = it._x0; } it._y0 = it._x0 = null; it._liftBy = null; B.lifted = null; }
// 32: the house's washer hides while Mabel's walking washer (with them on top) goes out and back across the floor
function rideStart(H, p, s) {
  const B = p.bit; if (B.ride) return; const sp = firstSpot(H, p, 'washer', false), it = sp && sp.item; if (!it) return;
  const r = H.roomAt(it.x + it.w / 2, it.y + it.h - 1), room = r ? r.x + r.w - 8 - (it.x + it.w) : 0, left = r ? it.x - (r.x + 8) : 0, dir = room >= left ? 1 : -1, span = Math.max(0, Math.min(16, dir > 0 ? room : left));
  it._bitHide = true; B.ride = { it, x0: it.x + it.w / 2, y: it.y + it.h, dir, span, t0: H.t, secs: R(s.secs || 7) };
  p.spot = null; slideTo(H, p, B.ride.x0, B.ride.y + 1); B.ride.up = true; p.dir = dir > 0 ? 'right' : 'left'; B.face = p.dir;
}
function rideEnd(H, p) { const B = p.bit, R2 = B && B.ride; if (!R2) return; R2.it._bitHide = false; B.ride = null; const [x, y] = H.clampIn(R2.x0 + R2.dir * 10, R2.y + 4); slideTo(H, p, x, y, p.hz || 0); }
function rideX(H, R2) { const k = Math.min(1, (H.t - R2.t0) / R2.secs), out = k < 0.5 ? k * 2 : (1 - k) * 2; return R2.x0 + R2.dir * Math.round(R2.span * out); }   // a pixel at a time, slowly out, slowly back
// put the prop back where it came from (the bowl goes to the sink), then done
function stow(H, p) {
  const B = p.bit; B.stowed = true; B.wrapping = true; B.board = null;
  const def = (BD.data.props || {})[B.prop] || {};
  let to = B.src;
  if (def.to) { const s = firstSpot(H, p, def.to, false); if (s) to = { x: s.x, y: s.y }; }
  if (!to || def.from === 'pocket' || B.pocket) { if (H.bitLog) H.bitLog.push(['stow', p.id, B.prop, 'pocket']); B.prop = null; return later(H, p, 0.25); }
  if (def.walk) B.walkPose = def.walk;
  walk(H, p, to.x, to.y, 28, () => { floorUp(H, p); B.pose = def.putPose || 'crouch'; B.walkPose = null; B.putAway = true; if (H.bitLog) H.bitLog.push(['stow', p.id, B.prop]); later(H, p, 0.55); B.after = () => { B.prop = null; }; });
}
// moving in a pose: round the room, pacing, sliding, chasing
function move(H, p, s) {
  const B = p.bit, n = s.n || 1;
  B.walkPose = s.pose; B.air = s.air ? s.pose : null; B.loop = s.loop || null;
  if (s.move === 'to') {   // over to a spot, in a pose (the shuffle to the closet, the groceries to the fridge)
    const at = s.at === 'closet' ? sourceSpot(H, p, 'closet') : firstSpot(H, p, s.at, false);
    if (!at) { B.walkPose = null; return later(H, p, 0.05); }
    return walk(H, p, at.x, at.y, s.speed || 20, () => { B.walkPose = null; if (s.at !== 'closet') face(H, p, s.at); later(H, p, 0.1); });
  }
  if (s.move === 'back_out') {   // backing slowly away from it, still facing it
    const f = p.dir, pt = [[0, 16], [13, 10], [-13, 10], [0, 9]].map(([dx, dy]) => standIn(H, p.x + dx, p.y + dy)).find(z => z && Math.hypot(z.x - p.x, z.y - p.y) > 6 && H.grid.path(p.x, p.y, z.x, z.y));
    if (!pt) { B.walkPose = null; return later(H, p, 0.05); }
    B.face = f; B.backing = f;
    return walk(H, p, pt.x, pt.y, s.speed || 10, () => { B.walkPose = null; B.backing = null; later(H, p, 0.3); });
  }
  if (s.pet === 'zoom') { const q = petsOf(H, p).find(z => Math.hypot(z.x - p.x, z.y - p.y) < 90); if (q) PETS.bitZoom(H, q); }
  if (s.move === 'slide') {
    const run = B.slide || slideRun(H, p); if (!run) return later(H, p, 0.05);
    p.path = [[run.x1, run.y]]; p.state = 'walk'; p.target = null; p.spot = null; p.speed = s.speed || 60; p.dir = run.x1 > p.x ? 'right' : 'left'; B.face = p.dir;
    const i = B.i; p.after = q => { if (q.bit === B && B.i === i) later(H, q, 0.05); };
    return;
  }
  let k = 0;
  const pts = [], room = H.roomAt(p.x, p.y), rr = room && !room.out && !isBath(room) ? room : mainRoom(H);
  if (s.move === 'roam') for (let j = 0; j < n; j++) pts.push(pointIn(H, rr, j ? { x: pts[j - 1][0], y: pts[j - 1][1] } : p));
  if (s.move === 'rooms') {
    const rs = H.rooms.filter(z => !z.out && !isBath(z) && z.w > 24 && z.h > 24).sort((a, b) => Math.hypot(a.x + a.w / 2 - p.x, a.y + a.h / 2 - p.y) - Math.hypot(b.x + b.w / 2 - p.x, b.y + b.h / 2 - p.y));
    let last = room;
    for (const z of rs) { if (pts.length >= n) break; if (z === last) continue; const pt = pointIn(H, z, null); if (H.roomAt(pt[0], pt[1]) === z && H.grid.path(p.x, p.y, pt[0], pt[1])) { pts.push(pt); last = z; } }
    if (!pts.length) pts.push(pointIn(H, rr, p));
  }
  if (s.move === 'pace') { const a = H.clampIn(p.x, p.y), w = Math.max(14, Math.min(34, rr.w / 2 - 10)), b = H.clampIn(p.x + (p.x < rr.x + rr.w / 2 ? w : -w), p.y); for (let j = 0; j < n; j++) pts.push(j % 2 ? a : b); }
  const step = () => {
    if (p.bit !== B) return;
    B.pose = null;
    if (s.move === 'chase') {
      const c = s.follow === 'pet' ? B.pet : H.bitCritters.find(z => z.by === p);
      if (!c || k >= n || c.gone || c.home) { B.walkPose = null; return later(H, p, 0.1); }
      if (s.follow !== 'pet') critterFlee(H, c, p);
      k++;
      const tx = c.tx != null ? c.tx : c.x, ty = c.ty != null ? c.ty : c.y;
      walk(H, p, tx - (tx > p.x ? 10 : -10), ty + 1, s.speed || 26, () => {
        if (s.sound) sfx(H, s.sound);
        B.pose = s.pose === 'walk' ? null : s.pose; p.actT = 0; p.dir = (c.tx != null ? c.tx : c.x) < p.x ? 'left' : 'right'; B.face = p.dir;
        hold(H, p); B.pauseT = H.t + (s.pose === 'swing' ? 0.55 : 0.6); B.resume = step;
      });
      return;
    }
    if (k >= pts.length) { B.walkPose = null; return later(H, p, 0.1); }
    const [x, y] = pts[k++];
    walk(H, p, x, y, s.speed || 20, () => {
      B.pose = s.pose; B.air = s.air ? s.pose : null;
      if (s.pause) { hold(H, p); B.pauseT = H.t + R(s.pause); B.resume = step; } else step();
    });
  };
  step();
}

// ---------------------------------------------------------------- places
function mainRoom(H) { return H.rooms.find(r => /liv|main/.test(r.id) && !r.out) || H.rooms.find(r => !r.out && !isBath(r)) || H.rooms[0]; }
function pointIn(H, r, p) {
  for (let k = 0; k < 14; k++) {
    const [x, y] = H.clampIn(r.x + 8 + Math.random() * (r.w - 16), r.y + r.face + 6 + Math.random() * Math.max(4, r.h - r.face - 12));
    if (H.roomAt(x, y) === r && H.grid.free(x, y) && (!p || Math.hypot(x - p.x, y - p.y) > 12)) return [x, y];
  }
  return H.clampIn(r.x + r.w / 2, r.y + r.h - 8);
}
function standIn(H, x, y, room) { const [a, b] = H.clampIn(x, y); return room && H.roomAt(a, b) !== room ? null : { x: a, y: b }; }
// 80: where the remote lives: beside the couch, the coffee table or the TV stand, in the TV's room, on open floor she can walk to,
// never squeezed in by someone. The nearest to the TV wins.
const TV_K = /(^|_)tv(_|$)/, BY_TV_K = /couch|sofa|futon|loveseat|coffee/;
export function tvSpot(H, p) {
  const items = H.plan.items || [], tvs = items.filter(i => TV_K.test(String(i.k)) || TV_K.test(String(i.hk || '')));
  if (!tvs.length) return null;
  const [fx, fy] = p.spot || !H.grid.free(p.x, p.y) ? H.clampIn(p.x, p.y) : [p.x, p.y];
  let best = null, bd = 1e9; const seats = (H.spots || []).filter(z => /^(couch|tv)$/.test(z.use));
  for (const tv of tvs) {
    const tr = H.roomAt(tv.x + tv.w / 2, tv.y + tv.h - 1); if (!tr || isBath(tr)) continue;
    const tcx = tv.x + tv.w / 2, tcy = tv.y + tv.h / 2;
    const pieces = items.filter(i => (i === tv || BY_TV_K.test(String(i.k) + ' ' + String(i.hk || ''))) && !/chair|stool/.test(String(i.k)) && H.roomAt(i.x + i.w / 2, i.y + i.h - 1) === tr && Math.hypot(i.x + i.w / 2 - tcx, i.y + i.h / 2 - tcy) < 70);
    for (const it of pieces) {
      const cx = it.x + it.w / 2, cands = [];
      for (const dx of [0, -it.w / 4, it.w / 4]) { cands.push([cx + dx, it.y + it.h + 5, 'up']); cands.push([cx + dx, it.y - 2, 'down']); }
      cands.push([it.x - 6, it.y + it.h - 2, 'right'], [it.x + it.w + 6, it.y + it.h - 2, 'left']);
      for (const [x0, y0, face] of cands) {
        const [x, y] = H.clampIn(x0, y0); if (Math.abs(x - x0) > 2.5 || Math.abs(y - y0) > 2.5 || !H.grid.free(x, y)) continue;
        if (H.roomAt(x, y) !== tr || nearBath(H, x, y)) continue;
        if (H.people.some(q => q !== p && !q.pet && Math.hypot(q.x - x, q.y - y) < 13)) continue;   // nobody right there (no squeezing between two people)
        if (seats.some(z => Math.hypot(z.x - x, z.y - y) < 11)) continue;   // and not in front of a seat, where somebody sits down beside her
        const d = Math.hypot(x - tcx, y - tcy) + (it === tv ? 0 : 4); if (d >= bd) continue;
        if (!(Math.hypot(x - fx, y - fy) < 3 || H.grid.path(fx, fy, x, y))) continue;
        bd = d; best = { x, y, face: 'down', at: it.k };
      }
    }
  }
  return best;
}
function target(H, p, t) {
  if (t === 'tvspot') return tvSpot(H, p);
  const B = p.bit, here = H.roomAt(p.x, p.y);
  if (t === 'room') { const r = here && !here.out && !isBath(here) ? here : mainRoom(H); const [x, y] = pointIn(H, r, null); return { x, y }; }
  let m = t.match(/^away:(\d+)/);
  if (m) { const d = +m[1] * 8; for (const [dx, dy] of [[0, d], [d, 0], [-d, 0], [d * .7, d * .7], [-d * .7, d * .7], [0, -d]]) { const s = standIn(H, p.x + dx, p.y + dy, here); if (s && Math.hypot(s.x - p.x, s.y - p.y) > d * 0.6) return s; } return null; }
  if (t === 'near:plant') {   // the next plant along: beside it, facing it (the can's spout over the pot)
    const done = B.plants || (B.plants = []), c = [];
    for (const it of plantsIn(H)) {
      if (done.includes(it)) continue;
      const r = H.roomAt(it.x + it.w / 2, it.y + it.h - 1), fy = it.y + it.h - 1;
      for (const [sx, f] of [[it.x - 6, 'right'], [it.x + it.w + 6, 'left'], [it.x + it.w / 2, 'up']]) { const z = standIn(H, sx, f === 'up' ? fy + 7 : fy, r); if (z && Math.abs(z.x - sx) < 4 && H.grid.path(p.x, p.y, z.x, z.y)) { c.push({ it, z: Object.assign(z, { face: f }), d: Math.hypot(z.x - p.x, z.y - p.y) }); break; } }
    }
    if (!c.length) return null;
    c.sort((a, b) => a.d - b.d); done.push(c[0].it); return c[0].z;
  }
  m = t.match(/^(near|side):(.+)/);
  if (m) {
    const sp = firstSpot(H, p, m[2], false); if (!sp) return null;
    const it = sp.item, r = H.roomAt(sp.x, sp.y);
    if (m[1] === 'side' && it) for (const sx of [it.x - 7, it.x + it.w + 7]) { const s = standIn(H, sx, it.y + it.h + 1, r); if (s && Math.abs(s.x - sx) < 5) return Object.assign(s, { face: sx < it.x ? 'right' : 'left' }); }
    if (it) for (const dx of [-6, 6, 0]) { const s = standIn(H, it.x + it.w / 2 + dx, it.y + it.h + 9, r); if (s && Math.hypot(s.x - sp.x, s.y - sp.y) > 4 && H.grid.free(s.x, s.y)) return Object.assign(s, { face: 'up' }); }
    return standIn(H, sp.x + 10, sp.y + 4, r);
  }
  if (t === 'porch') {   // 79: out the front door onto the step, a little to the side of the door, looking out
    const f = (H.plan.front || [])[0]; if (!f) return null; const y = H.out ? H.out.y + 8 : H.bottom + 13;
    for (const dx of [12, -12, 16, -16]) { const [x, yy] = H.clampIn(f.x + dx, y); if (H.roomAt(x, yy) === H.out && Math.abs(x - (f.x + dx)) < 4) return { x, y: yy, face: 'down' }; }
    return null;
  }
  if (t === 'door_in') {   // 81, Dani: just inside the front door, facing it
    const f = (H.plan.front || [])[0]; if (!f || !f.r) return null;
    const z = standIn(H, f.x, f.r.y + f.r.h - 7, f.r); if (!z || Math.abs(z.x - f.x) > 4) return null; z.face = 'down'; return z;
  }
  if (t === 'slide_start') { const run = slideRun(H, p); if (!run) return null; B.slide = run; return { x: run.x0, y: run.y }; }
  if (t === 'leak') return H.bitLeak ? standIn(H, H.bitLeak.x - 9, H.bitLeak.y + 1) : null;
  if (t === 'thermostat') { const T2 = H.bitThermo; if (!T2) return null; const s = standIn(H, T2.x, T2.fy) || { x: T2.x, y: T2.fy }; s.face = 'up'; return s; }
  if (t === 'kitchen_mid') {
    // the nearest kitchen (a triple-decker has three: the first one in the list is two floors up, and the partner waiting there gave up)
    const ks = H.rooms.filter(r => !r.out && !isBath(r) && H.spots.some(s => s.room === r.id && ['stove', 'fridge'].includes(s.use))), kd = r => Math.hypot(r.x + r.w / 2 - p.x, r.y + r.h / 2 - p.y);
    const k = ks.sort((a, b) => kd(a) - kd(b))[0] || mainRoom(H);
    for (let j = 0; j < 14; j++) { const [x, y] = H.clampIn(k.x + k.w / 2 + (Math.random() - .5) * (k.w - 24), k.y + k.face + 8 + Math.random() * Math.max(2, k.h - k.face - 14)); if (H.roomAt(x, y) === k && H.grid.free(x - 7, y) && H.grid.free(x + 7, y)) return { x, y }; }
    const [x, y] = pointIn(H, k); return { x, y };
  }
  if (t === 'partner_beside') {   // beside where the other one is headed, facing them
    const m2 = B.mate; if (!m2) return null;
    const d = (m2.bit && m2.bit.dest) || { x: m2.x, y: m2.y }, r = H.roomAt(d.x, d.y);
    const gp = (B.step && B.step.gap) || 6;
    for (const dx of [gp, -gp]) { const s = standIn(H, d.x + dx, d.y, r); if (s && Math.abs(s.x - (d.x + dx)) < 2.5 && Math.abs(s.y - d.y) < 2.5) { s.face = dx > 0 ? 'left' : 'right'; return s; } }
    const s = standIn(H, d.x + gp, d.y); if (s) s.face = s.x > d.x ? 'left' : 'right'; return s;
  }
  if (t === 'wall') {   // a bare bit of back wall in this room (or the main room): stand below it, facing it
    const r = here && !here.out && !isBath(here) && here.w > 30 ? here : mainRoom(H);
    for (let k = 0; k < 12; k++) { const x = r.x + 14 + Math.random() * (r.w - 28), z = standIn(H, x, r.y + r.face + 5, r); if (!z || Math.abs(z.x - x) > 3 || !H.grid.free(z.x, z.y) || (H.bitWall || []).some(w => Math.abs(w.x - x) < 14)) continue; B.wallAt = { x: Math.round(x), y: r.y + r.face - 8 }; z.face = 'up'; return z; }
    return null;
  }
  m = t.match(/^couch_end:([lr])/);
  if (m) { const it = couchOf(H, p); if (!it) return null; const r = H.roomAt(it.x + it.w / 2, it.y + it.h - 1), sx = m[1] === 'l' ? it.x - 5 : it.x + it.w + 5, z = standIn(H, sx, it.y + it.h - 1, r); if (!z) return null; z.face = m[1] === 'l' ? 'right' : 'left'; return z; }
  if (t === 'partner_near') {   // over to where the other one is (sitting or standing), facing them
    const m2 = B.mate; if (!m2) return null;
    const r = H.roomAt(m2.x, m2.y);
    for (const [dx, dy] of [[11, 3], [-11, 3], [0, 9], [15, 4], [-15, 4]]) { const s = standIn(H, m2.x + dx, m2.y + dy, r); if (s && Math.abs(s.x - (m2.x + dx)) < 3 && H.grid.free(s.x, s.y)) { s.face = s.x > m2.x + 1 ? 'left' : s.x < m2.x - 1 ? 'right' : 'up'; return s; } }
    const s = standIn(H, m2.x + 11, m2.y + 3); if (s) s.face = s.x > m2.x ? 'left' : 'right'; return s;
  }
  m = t.match(/^prop:(.+)/);
  if (m) { const f = H.bitFloor.find(z => z.by === p && z.k === m[1]); return f ? standIn(H, f.x + (f.x > p.x ? -5 : 5), f.y) : null; }
  if (t === 'pet') {   // beside the pet, never on top of it (by a wall the near side can be taken: the other side then)
    const q = B.pet; if (!q) return null;
    if (!q.bitBy && q.state === 'rest') { q.bitBy = p; PETS.bitGo(H, q, q.x, q.y, 'sit', 40, 20, () => {}); }
    const r = H.roomAt(q.x, q.y), near = q.x > p.x ? -1 : 1;
    const g = q.bear ? 16 : 10;   // (Bear's twice the size: they stand at his head, not in his middle)
    for (const [dx, dy] of [[g * near, 2], [-g * near, 2], [0, 9], [(g + 3) * near, 5], [-(g + 3) * near, 5]]) { if (q.bear && !dx) continue; const z = standIn(H, q.x + dx, q.y + dy, r); if (z && Math.hypot(z.x - q.x, z.y - q.y) >= 8 && (!q.bear || Math.abs(z.x - q.x) >= 14)) { z.face = z.x > q.x ? 'left' : 'right'; return z; } }
    if (q.bear) return null;   // no room at his side (by a wall, in a corner): not now
    return standIn(H, q.x + 10 * near, q.y + 2);
  }
  return null;
}
// a long straight run of open floor to slide down (more than 44 px), not in a bathroom
function slideRun(H, p) {
  let best = null;
  for (const r of H.rooms) {
    if (r.out || isBath(r)) continue;
    for (let y = r.y + r.face + 8; y < r.y + r.h - 4; y += 4) {
      let x0 = null;
      for (let x = r.x + 6; x <= r.x + r.w - 6; x += 2) {
        const ok = x < r.x + r.w - 6 && H.grid.free(x, y) && H.grid.free(x, y - 3) && H.grid.free(x, y + 2) && H.roomAt(x, y) === r;
        if (ok) { if (x0 == null) x0 = x; continue; }
        if (x0 != null) { const len = x - 2 - x0; if (len > 44) { const sc = len + (r === H.roomAt(p.x, p.y) ? 20 : 0); if (!best || sc > best.sc) best = { x0: x0 + 4, x1: x - 6, y, len, sc }; } }
        x0 = null;
      }
    }
  }
  if (!best) return null;
  if (Math.abs(best.x1 - p.x) < Math.abs(best.x0 - p.x)) best = { x0: best.x1, x1: best.x0, y: best.y, len: best.len, sc: best.sc };
  return best;
}
// a ceiling drip in the living room, the same spot every visit
function leakSpot(H) {
  const r = mainRoom(H); if (!r) return null;
  const h = FU.hashStr(H.lotId + ':leak') >>> 0;
  for (let k = 0; k < 10; k++) {
    const x = Math.round(r.x + 16 + ((h >>> (k * 3)) % Math.max(1, r.w - 32))), y = Math.round(r.y + r.face + 10 + ((h >>> (k * 2 + 1)) % Math.max(1, r.h - r.face - 18)));
    if (H.grid.free(x, y) && H.grid.free(x - 9, y + 1)) return { x, y, ceil: r.y + 2 };
  }
  return null;
}
// the thermostat on the living room's back wall, clear of windows, doors and pictures
function thermoSpot(H) {
  if (kids(H).length < 2) return null;
  const r = mainRoom(H); if (!r) return null;
  const fy = r.y + r.face + 5;
  const onWall = x => (H.plan.items || []).some(it => (it.room === r || it.room === r.id) && x > it.x - 6 && x < it.x + it.w + 6 && it.y < r.y + r.face + 2) ||
    (H.doors || []).some(d => !d.v && Math.abs(x - d.x) < 16 && d.Lo === r) || H.spots.some(s => s.use === 'window' && Math.abs(s.x - x) < 16 && s.room === r.id);
  for (const f of [0.2, 0.8, 0.35, 0.65, 0.1, 0.9, 0.5]) { const x = Math.round(r.x + r.w * f); if (!onWall(x) && H.grid.free(x, fy)) return { x, y: fy - 17, fy }; }
  return null;
}
const CHAIR_UP = 10;   // Mabel's step_chair: the seat is 10 px off the floor
function face(H, p, f) {
  const B = p.bit;
  if (['up', 'down', 'left', 'right'].includes(f)) { p.dir = f; if (B) B.face = f; return; }
  let tx = null;
  if (f === 'partner' && B && B.mate) tx = B.mate.x;
  else if (f === 'pet' && B && B.pet) tx = B.pet.x;
  else if (f === 'critter') { const c = H.bitCritters.find(z => z.by === p); if (c) tx = c.x; }
  else if (f === 'thermostat' && H.bitThermo) tx = H.bitThermo.x;
  else { const sp = firstSpot(H, p, f, false); if (sp) tx = sp.item ? sp.item.x + sp.item.w / 2 : sp.x; }
  if (tx == null || Math.abs(tx - p.x) < 1) return;
  p.dir = tx < p.x ? 'left' : 'right'; if (B) B.face = p.dir;
}

// ---------------------------------------------------------------- critters (a spider, a mouse: cute, and they always get away)
function critter(H, p, s) {
  const r = H.roomAt(p.x, p.y), d = p.dir === 'left' ? -1 : 1;
  if (s.critter === 'spider') { const [x] = H.clampIn(p.x + d * 12, p.y); H.bitCritters.push({ k: 'spider', by: p, x, y: p.y + 1, ceil: r.y + 2, drop: 0, t: 0 }); }
  if (s.critter === 'mouse') {
    const side = p.x < r.x + r.w / 2 ? 1 : -1, [x, y] = H.clampIn(p.x + side * 22, p.y + 2);
    const hx = side > 0 ? r.x + r.w - 12 : r.x + 12;
    H.bitCritters.push({ k: 'mouse', by: p, x, y, t: 0, dir: side > 0 ? 'left' : 'right', sit: true, hole: { x: hx, y: r.y + r.face + 3 } });
    sfx(H, 'mouse_squeak');
  }
  if (s.critter === 'fly') { const [x, y] = H.clampIn(p.x + d * 16, p.y + 1); H.bitCritters.push({ k: 'fly', by: p, x, y, t: 0, dir: d > 0 ? 'left' : 'right', lift: 13 }); }
  face(H, p, 'critter');
}
function critterDo(H, p, what) {
  const c = H.bitCritters.find(z => z.by === p); if (!c) return;
  if (what === 'wave') { c.wave = true; if (c.k === 'spider' && Math.abs(c.x - p.x) > 20) { const r = H.roomAt(p.x, p.y); c.x = H.clampIn(p.x + (p.dir === 'left' ? -13 : 13), p.y)[0]; c.y = p.y + 1; c.ceil = r ? r.y + 2 : c.ceil; c.drop = 0; } }   // it followed them over
  if (what === 'up') { c.wave = false; c.up = true; }
  if (what === 'leave' && c.k === 'fly') { c.leaving = true; c.tx = null; }   // up and away (out the window)
  if (what === 'hole' && c.k === 'mouse') { const [x, y] = H.clampIn(c.hole.x, c.hole.y + 3); c.tx = x; c.ty = y; c.home = true; c.sit = false; }
}
// the mouse scoots off toward its hole, just out of reach
function critterFlee(H, c, p) {
  if (c.k === 'fly') {   // off to the next room (one they can follow it into), now and then a loop round this one
    const cur = H.roomAt(c.x, c.y), rs = H.rooms.filter(z => !z.out && !isBath(z) && z.w > 24 && z !== cur).sort((a, b) => Math.hypot(a.x + a.w / 2 - c.x, a.y + a.h / 2 - c.y) - Math.hypot(b.x + b.w / 2 - c.x, b.y + b.h / 2 - c.y)).slice(0, 2);
    for (const z of (Math.random() < 0.2 ? [] : rs).concat(cur ? [cur] : [])) { const pt = pointIn(H, z, c); if (H.roomAt(pt[0], pt[1]) === z && H.grid.path(p.x, p.y, pt[0], pt[1])) { c.tx = pt[0]; c.ty = pt[1]; return; } }
    return;
  }
  c.sit = false;
  const dirx = c.hole.x > c.x ? 1 : -1, [x, y] = H.clampIn(c.x + dirx * (14 + Math.random() * 8), c.y + (c.hole.y + 4 - c.y) * 0.4);
  if (Math.abs(x - c.hole.x) < 12) { critterDo(H, p, 'hole'); return; }
  c.tx = x; c.ty = y;
}
function updateCritters(H, dt) {
  for (const c of H.bitCritters) {
    c.t += dt;
    if (c.k === 'spider') { if (!c.up) c.drop = Math.min(1, c.drop + dt * 1.6); else { c.drop -= dt * 1.2; if (c.drop <= 0) c.gone = true; } }
    if (c.k === 'fly') {
      if (c.leaving) { c.lift += dt * 34; if (c.lift > 46) c.gone = true; }
      else if (c.tx != null) { const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), st = 78 * dt; if (Math.abs(dx) > 0.5) c.dir = dx > 0 ? 'right' : 'left'; if (d <= st) { c.x = c.tx; c.y = c.ty; c.tx = null; } else { c.x += dx / d * st; c.y += dy / d * st; } }
    }
    if (c.k === 'mouse' && c.tx != null) {
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), st = 64 * dt;
      if (Math.abs(dx) > 0.5) c.dir = dx > 0 ? 'right' : 'left';
      if (d <= st) { c.x = c.tx; c.y = c.ty; c.tx = null; c.sit = true; if (c.home) { c.gone = true; sfx(H, 'scurry'); H.bitHoles.push({ x: c.hole.x, y: c.hole.y, t: H.t }); } }
      else { c.x += dx / d * st; c.y += dy / d * st; }
    }
  }
  H.bitCritters = H.bitCritters.filter(c => !c.gone);
  H.bitHoles = H.bitHoles.filter(h => H.t - h.t < 3);
}

// ---------------------------------------------------------------- pets (never scared: the vacuum's a game, the sock's a game)
export function hidden(it) { return !!(it && it._bitHide); }   // houseview: the washer that's out walking
function freePet(H, q) { q.bitBy = null; q.bitCarry = null; q.bitArrived = false; q.bitBath = false; for (const p of H.people) if (p.bit && p.bit.board && p.bit.board.cat === q) p.bit.board.cat = null; PETS.bitFree(H, q); }
function petStep(H, p, s) {
  const B = p.bit, q = B.pet;
  if (!q || ['held', 'out', 'fall', 'land'].includes(q.state)) { B.pet = null; return wrapUp(H, p); }
  if (s.pet === 'steal') {
    const f = H.bitFloor.find(z => z.by === p && z.k === 'sock'); if (!f) return later(H, p, 0.05);
    q.bitBy = p;
    PETS.bitGo(H, q, f.x + (q.x < f.x ? -4 : 4), f.y - 1, 'sit', 99, q.kind === 'cat' ? 34 : 40, () => {
      if (p.bit !== B) return freePet(H, q);
      f.carrier = q; q.bitCarry = 'sock'; sfx(H, 'sock_squeak');
      const r = H.roomAt(q.x, q.y), [x, y] = farPoint(H, r && !r.out ? r : mainRoom(H), p);
      PETS.bitGo(H, q, x, y, 'happy', 99, 58, () => { q.bitArrived = true; });
      if (B.waitPet != null) { B.waitPet = null; later(H, p, 0.05); }
    });
    hold(H, p); B.waitPet = H.t + 16; face(H, p, 'pet');
    return;
  }
  if (s.pet === 'drop') {
    const f = H.bitFloor.find(z => z.by === p && z.k === 'sock');
    const drop = () => { if (f) { f.carrier = null; [f.x, f.y] = H.clampIn(q.x + (q.dir === 'left' ? -5 : 5), q.y + 1); } freePet(H, q); q.act = 'happy'; q.actT = 0; q.timer = 2.5; B.pet = null; };
    if (q.bitArrived) { drop(); return later(H, p, 0.3); }
    hold(H, p); B.waitPet = H.t + 12; B.petDone = () => { drop(); later(H, p, 0.3); };
    return;
  }
  if (s.pet === 'lap') {
    q.bitBy = p;
    PETS.bitGo(H, q, p.x + (q.x < p.x ? -7 : 7), p.y + 3, 'sit', 99, 30, () => {
      if (p.bit !== B) return freePet(H, q);
      PETS.bitLap(H, q, p);
      if (B.waitPet != null) { B.waitPet = null; later(H, p, 0.2); }
    });
    hold(H, p); B.waitPet = H.t + 16;
    return;
  }
  if (s.pet === 'sit_on') {   // the cat comes and sits right on the thing (the puzzle, the laptop): just a cat being a cat
    q.bitBy = p; const bd = B.board, tx = bd ? bd.x : p.x + (q.x < p.x ? -8 : 8), ty = bd ? Math.max(p.y + 3, bd.sortY + 1) : p.y + 3;
    const [x, y] = H.clampIn(tx, ty);
    PETS.bitGo(H, q, x, y, 'sit', 99, 30, () => { if (p.bit !== B) return freePet(H, q); q.bitArrived = true; if (bd) { bd.cat = q; q.hz = Math.max(0, y - bd.y - 1); q.sortY = bd.sortY + 0.3; } if (B.waitPet != null) { B.waitPet = null; later(H, p, 0.2); } });
    hold(H, p); B.waitPet = H.t + 16;
    return;
  }
  if (s.pet === 'come') {   // the dog trots over for its bath (it's a game to the dog)
    q.bitBy = p; const [x, y] = H.clampIn(p.x + (p.dir === 'left' ? -9 : 9), p.y + 1);
    PETS.bitGo(H, q, x, y, 'sit', 99, 30, () => { if (p.bit !== B) return freePet(H, q); q.bitArrived = true; q.bitBath = true; if (B.waitPet != null) { B.waitPet = null; later(H, p, 0.2); } });
    hold(H, p); B.waitPet = H.t + 16;
    return;
  }
  if (s.pet === 'shake') {   // the big shake: the person gets the water
    q.bitBath = false; q.act = 'happy'; q.actT = 0;
    for (let k = 0; k < 10; k++) H.addFx('drip', q.x + (Math.random() * 16 - 8), q.y - 4 - Math.random() * 8);
    for (let k = 0; k < 6; k++) H.addFx('drip', p.x + (Math.random() * 10 - 5), p.y - 10 - Math.random() * 10);
    p.shiver = 1.5; return later(H, p, 0.4);
  }
  if (s.pet === 'fetch') {   // off down the hall after the ball, and back with it
    const ball = H.bitFloor.find(z => z.by === p && z.k === 'ball'); if (!ball) return later(H, p, 0.05);
    q.bitBy = p;
    const back = () => { if (p.bit !== B) return freePet(H, q); ball.carrier = q; q.bitCarry = ball; const [x, y] = H.clampIn(p.x + (p.dir === 'left' ? -8 : 8), p.y + 1);
      PETS.bitGo(H, q, x, y, 'sit', 99, 44, () => { if (p.bit !== B) return freePet(H, q); ball.carrier = null; q.bitCarry = null; ball.gone = true; H.bitFloor = H.bitFloor.filter(z => !z.gone); q.bitArrived = true; q.act = 'happy'; q.actT = 0; if (B.waitPet != null) { B.waitPet = null; later(H, p, 0.2); } }); };
    const go = () => PETS.bitGo(H, q, ball.x + (q.x < ball.x ? -4 : 4), ball.y, 'sit', 0.4, 48, back);
    if (ball.tx != null) B.fetchGo = go; else go();
    hold(H, p); B.waitPet = H.t + 20;
    return;
  }
  if (s.pet === 'nudge') {   // 82: Bear brings his head back over: sits back down at her side, his head by her hand (never in front of her)
    q.bitBy = p; const g = q.bear ? 16 : 10, pref = q.x < p.x ? -1 : 1;
    let at = null; for (const side of [pref, -pref]) { const [x, y] = H.clampIn(p.x + side * g, p.y - 1); if (Math.abs(x - (p.x + side * g)) < 3 && Math.abs(y - (p.y - 1)) < 3 && PETS.fitsAt(H, q, x, H.roomAt(x, y))) { at = [x, y, side]; break; } }   // (Clover) all of him in the room, not half through the wall
    if (!at) return later(H, p, 0.2);   // no room beside her: he stays where he is (still beside her from the first pat)
    PETS.bitGo(H, q, at[0], at[1], 'sit', 99, 26, () => { if (p.bit !== B) return freePet(H, q); q.bitArrived = true; q.dir = at[2] > 0 ? 'left' : 'right'; if (B.waitPet != null) { B.waitPet = null; face(H, p, 'pet'); later(H, p, 0.2); } });
    hold(H, p); B.waitPet = H.t + 12;
    return;
  }
  if (s.pet === 'leave') { freePet(H, q); B.pet = null; return later(H, p, 0.6); }
  return later(H, p, 0.05);
}
function farPoint(H, r, p) { let best = null, bd = -1; for (let k = 0; k < 8; k++) { const pt = pointIn(H, r, null), d = Math.hypot(pt[0] - p.x, pt[1] - p.y); if (d > bd && d < 70) { bd = d; best = pt; } } return best || pointIn(H, r, null); }

// ---------------------------------------------------------------- two people: they meet at each numbered step (sync 0 = let the other one go first)
function syncStep(H, p, n) {
  const B = p.bit, m = B.mate;
  if (!m || !m.bit || m.bit.mate !== p) return wrapUp(H, p);
  B.sync = n;
  if (n === 0) return later(H, p, 0.6);
  hold(H, p); B.waitSync = n; B.syncT = H.t;
  if (m.bit.waitSync === n) { B.waitSync = null; m.bit.waitSync = null; later(H, p, 0.05); later(H, m, 0.05); }
}

// ---------------------------------------------------------------- lines (Moss: data/speech/bits_lines.json)
function entry(b) { return b && BD.lines && BD.lines.bits['b' + String(b.n).padStart(2, '0')]; }
function okFor(H, p, l) {
  if (typeof l !== 'string' || !l) return false;
  if (who(H, p.id) === 'pablo' && /^One more day in this one\.?$/.test(l)) return false;
  if ((H.real(p.id) || FR.isFriend(H, p.id) || H.minor(p.id)) && (CUSS.test(l) || BD.cuss.has(l))) return false;
  return true;
}
function realOK(H, p, e) {
  const nm = realName(H, p.id); if (!nm) return true;
  const ok = (e && e.real_ok) || [];
  if (['kelly', 'dez', 'dani', 'madi'].includes(nm) && ok.includes('baileys')) return true;
  if (['kelly', 'dez'].includes(nm) && ok.some(x => /kelly\+dez/.test(x))) return true;
  if (['hannah', 'pablo'].includes(nm) && ok.includes('hannah+pablo')) return true;
  return false;
}
function fillPet(H, p, l) { if (!/\{pet\}/.test(l)) return l; const q = (p.bit && p.bit.pet) || (H.pets || []).find(z => (z.owners || []).includes(p.id)); return q && q.name ? l.replace(/\{pet\}/g, q.name) : null; }
// key: 'any' (the bit's own lines), 'held', or a high-five key (ask, again, alone)
function linesOf(H, p, b, key, check) {
  const e = entry(b); if (!e) return [];
  const nm = who(H, p.id), real = realName(H, p.id);
  if (real === 'alexis' && b.n !== 77) return [];
  if (real === 'phil') return Math.random() < 0.5 ? ['Yep.'] : [];
  let L = [];
  if (key === 'held') { if (real && real !== 'hannah' && real !== 'pablo') return []; L = (nm && e[nm + '_held']) || []; if (!L.length && !real) L = e.held || []; }
  else if (key !== 'any') { L = (nm && e[key + '_' + nm]) || []; if (!L.length && !real) L = e[key] || []; }
  else { L = (nm && e[nm]) || []; if (!L.length && (!real || realOK(H, p, e))) L = e.any || []; }
  L = L.filter(l => okFor(H, p, l));
  return check ? L : L.map(l => fillPet(H, p, l)).filter(Boolean);
}
function pairLines(H, p, b) {
  const e = entry(b); if (!e || !e.pair) return [];
  if (H.real(p.id) && !realOK(H, p, e)) return [];
  const a = who(H, p.id), c = p.bit && p.bit.mate && who(H, p.bit.mate.id);
  if (e['lonnie+feather'] && [a, c].includes('lonnie') && [a, c].includes('feather')) return e['lonnie+feather'];
  let P = e.pair.filter(x => x.every(l => okFor(H, p, l) && (!p.bit.mate || okFor(H, p.bit.mate, l))));
  if (b.n === 46 && [a, c].some(z => z === 'kelly' || z === 'dez')) P = P.filter(x => !/When did we last do this/.test(x[0]));
  return P;
}
function sayLine(H, p, s) {
  if (typeof s.say === 'string') return sayKey(H, p, s.say);
  const B = p.bit; if (!B || B.said || !B.speak || B.wrapping || H.talk || B.role === 'partner') return;
  B.said = true;
  const b = B.b;
  if (b.with && B.mate && B.mate.bit) {
    const P = pairLines(H, p, b); if (!P.length) return;
    let pr = pick(P);
    if (b.n === 45 && who(H, p.id) === 'dani') pr = [pr[1], pr[0]];   // Dani gets the second line of each pair
    H.say(p, pr[0]);
    const m = B.mate; m.bit.pairAt = H.t + Math.min(4.5, 1.5 + pr[0].length * 0.05); m.bit.pairLine = pr[1];
    return;
  }
  const L = linesOf(H, p, b, 'any'); if (L.length) H.say(p, pick(L));
}
// 80-82 (Dani): a bit with a line for each moment (say: 'remote', 'door' ...): the speak roll once for the bit, then each moment's own
function sayKey(H, p, key) {
  const B = p.bit; if (!B || !B.speak || B.wrapping || H.talk || B.role === 'partner') return;
  const L = linesOf(H, p, B.b, key); if (!L.length) return;
  const l = pick(L), m = l.match(/^(\*[^*]+\*)\s+(\S.*)$/);   // '*what happens.* What she says': the action in its own lilac bubble, then her words
  if (m) { H.say(p, m[1]); H.say(p, m[2]); } else H.say(p, l);
}
// 79: Alexis never stops talking (friendhouse.alexis says it): in his bit, what he talks about comes from the moment he's in
function talkPools(H, p, key) {
  const B = p.bit, e = entry(B.b), nm = who(H, p.id); if (!e || !nm) return;
  const ok = k => (e[nm + '_' + k] || []).filter(l => okFor(H, p, l));
  B.talkPool = ok(key); if (key !== 'porch') B.heldPool = ok('held');
}
export function talkLine(H, p) {
  const B = p.bit; if (!B || (B.wrapping && p.state !== 'held')) return null;   // (picked up mid-bit: his picked-up lines, even as the bit winds down)
  const pool = p.state === 'held' ? B.heldPool : B.talkPool; if (!pool || !pool.length) return null;
  const used = B.talkUsed || (B.talkUsed = new Set()), fresh = pool.filter(l => !used.has(l)), l = pick(fresh.length ? fresh : pool);
  used.add(l); return l;
}
// grabbed in the middle of one: what they say (instead of the general grab line), at the line's own rate
export function lifted(H, p) {
  touch(H);
  const B = p.bit; if (!B) return;
  if (/^blunt_/.test(B.pose || '')) B.pose = null;   // 79: gone for good, also once he's put down
  B.held = true; B.wantThink = false; B.pauseT = null; B.resume = null; B.waitPet = null; B.waitSync = null;
  const s = B.step || {};
  B.air = s.air && !B.wrapping ? (s.pose || B.walkPose || B.air) : null;
  if (B.frozen || B.five) { B.air = null; B.five = null; B.frozen = false; }
  if (!B.air) B.loop = null;
  if (B.pet && B.pet.bitBy === p) { freePet(H, B.pet); B.pet = null; }
  if (H.bitLog) H.bitLog.push(['lifted', p.id, B.id, B.air || '']);
  const b = B.air && B.id === 'cereal_fridge' ? bits().keep_eating : B.air && B.id === 'vacuum' ? bits().vacuum_too : B.b;
  const e = entry(b);
  if (e && Math.random() < (e.say == null ? 0.5 : e.say)) { const L = linesOf(H, p, b, B.air ? 'any' : 'held'); if (L.length) { p.bubbles = []; p.bubble = null; H.say(p, pick(L), 3); } }
  // the one left behind waits for them
  const m = B.mate; if (m && m.bit && m.bit.mate === p) { const me2 = entry(m.bit.b), L = me2 && (me2.other || []).filter(l => okFor(H, m, l)); if (L && L.length && !H.real(m.id) && Math.random() < 0.6) H.say(m, pick(L)); face(H, m, 'partner'); }
}
// landed after a drop. True: the bit carries on (houseview skips its own walk-off); false: the normal reaction
export function landed(H, p, e) {
  const B = p.bit; if (!B) return false;
  B.held = false;
  if (B.air && p.dropped !== 'outside') {
    const dsp = p.droppedSpot && H.spot(p.droppedSpot);
    B.wrapping = false; B.broken = false; B.i = -1;
    // dropped by a seat with the bowl still going: sit down and finish it there
    if (B.id === 'cereal_fridge' && dsp && ['table', 'couch', 'tv', 'desk'].includes(dsp.use) && !H.busy(dsp, p)) B.steps = [{ use: dsp.use, pose: 'eat_sit', secs: [4, 6], sound: 'crunch' }];
    else if (B.id === 'vacuum') B.steps = [{ move: 'roam', n: 2, pose: 'vacuum', speed: 12, pause: [1, 1.6], air: true, loop: 'vacuum_loop' }, { sound: 'vacuum_off' }];
    else if (B.id === 'cereal_fridge') B.steps = [{ pose: 'eat_stand', secs: [3, 5], air: true, sound: 'crunch' }];
    else if (B.id === 'pace_phone') B.steps = [{ move: 'pace', n: 2, pose: 'phone', speed: 20, pause: [0.8, 1.4], air: true }];
    else B.steps = [{ pose: B.air, secs: [2.5, 4], air: true }];
    if (H.bitLog) H.bitLog.push(['resume', p.id, B.id]);
    p.state = 'act'; later(H, p, 0.5); return true;
  }
  B.broken = true; B.loop = null; B.pose = null; B.walkPose = null; B.air = null;
  return false;
}

// ---------------------------------------------------------------- with you: taps, looking, the high five
// A tap on someone. Dancing: they freeze. Asking for a high five: it lands. Standing about: now and then a wave.
export function tapped(H, p, x, y) {
  touch(H);
  if (!BD.ready || !p || p.pet || p.me || !H.bitFloor) return false;
  const B = p.bit;
  if (B) {
    if (B.five && B.five.phase === 'ask') { fiveHit(H, p, x, y); return true; }
    if (B.step && B.step.freeze) { B.tapT = H.t; return true; }
    if (B.id === 'jigsaw_cat' && B.board && B.board.cat && !B.board.handed && p.state === 'act') {   // 64: you slip them the last piece from under the cat
      B.board.handed = true; sfx(H, 'puzzle_click'); H.bitFx.push({ k: 'spark', x: B.board.x, y: B.board.y - 4, t: 0 }); const last = B.steps.length - 1; if (B.i < last - 1) { B.i = last - 1; later(H, p, 0.3); } return true;
    }
    if (B.id === 'crooked_picture' && B.pic && B.pic.fr) { B.pic.fr = 0; B.picFixed = true; H.bitFx.push({ k: 'spark', x: B.pic.x, y: B.pic.y, t: 0 }); return true; }   // 64: you straighten it
    return false;
    return false;
  }
  if (busyPerson(H, p) || p.state !== 'act' || !houseQuiet(H)) return false;
  const sp = p.spot && H.spot(p.spot); if (sp && ['sleep', 'sit', 'shower', 'toilet', 'cook', 'fridge'].includes(sp.act)) return false;
  const wv = bits().finger_wave;
  if (wv && live(wv) && allowedWho(H, p.id, wv) && Math.random() < 0.35) { p.dir = 'down'; return begin(H, p, wv); }
  return false;
}
// looking: zoomed in close with them on screen
function looked(H, p) {
  if (!H.isClose()) return false;
  const v = H.v, [l, t] = v.sw(0, 0), [r, b] = v.sw(v.W, v.H);
  return p.x > l + 8 && p.x < r - 8 && p.y - 14 > t && p.y < b - 4;
}
// the high five (60), Kelly's way: they ask for it. Zoomed into the house, you haven't touched anything for a few seconds.
const fiveToday = new Map();   // person -> the day their heart came (not saved; the game's own daily heart cap still holds)
function fiveCandidate(H) {
  const b = bits().high_five;
  if (!b || !live(b) || H.bitFiveDone || !H.isClose() || H.t - (H.bitTouchT || 0) < 4 || windowOpen() || !houseQuiet(H)) return null;
  const c = H.people.filter(p => !p.bit && !busyPerson(H, p) && p.state === 'act' && looked(H, p) && awake(H, p) && allowedWho(H, p.id, b) && !H.prot(p.id) && !(p.spot && ['sleep', 'shower', 'toilet'].includes((H.spot(p.spot) || {}).act)));
  return c.length ? pick(c) : null;
}
function fiveStart(H, p) {
  const B = p.bit, sp = p.spot && H.spot(p.spot);
  if (sp && sp.act === 'sit' && !B.stood) {   // up off the seat first, a step toward you
    B.stood = true; const [x, y] = H.clampIn(p.x, p.y + 10), r = H.grid.path(p.x, p.y, x, y);
    if (r && H.grid.free(x, y)) { walk(H, p, x, y, 30, () => fiveStart(H, p)); B.fiveWalkT = 0; return; }
    p.spot = null;   // no room to step out: stand up right there
  }
  B.five = { phase: 'ask', t: 0, asked: 1 };
  p.dir = 'down'; B.face = 'down'; B.pose = 'hi5_ask';
  const L = linesOf(H, p, B.b, 'ask'); if (L.length) { p.bubbles = []; p.bubble = null; H.say(p, pick(L), 4.5); }
  if (H.bitLog) H.bitLog.push(['five_ask', p.id]);
  hold(H, p);
}
function fiveHit(H, p, x, y) {
  const B = p.bit, F = B.five; if (!F) return;
  const hand = fiveHand(H, p);
  // the hand rises to meet the thumb: a small hop when the tap is above it (up to 8 px); a tap lower on them, the thumb comes to the hand
  const need = y != null && y < hand[1] ? Math.min(8, hand[1] - y) : 0;
  F.phase = 'hit'; F.t = 0; F.need = need; F.at = [x != null && Math.abs(x - hand[0]) < 5 ? x : hand[0], hand[1] - need]; F.hit = false;
  B.pose = 'point_thumb'; p.actT = 0;
  p.bubbles = []; p.bubble = null;
  if (H.bitLog) H.bitLog.push(['five', p.id, Math.round(need)]);
}
function fiveHand(H, p) {
  const hw = handWorld(H, p);
  if (hw) return hw;
  return [p.x + 5, p.y - 22 - (p.hz || 0)];
}
function updateFive(H, p, dt) {
  const B = p.bit, F = B && B.five; if (!F || p.state === 'held') return;
  F.t += dt;
  if (F.phase === 'ask') {
    p.timer = 1e9;
    if (F.t > 5 && F.asked === 1) { F.asked = 2; const L = linesOf(H, p, B.b, 'again'); if (L.length) { p.bubbles = []; p.bubble = null; H.say(p, pick(L), 4); } }
    if (F.t > 10.5) {
      // left hanging: a wave, or one with themselves (Roni's and Lonnie's own only with Fuse or Feather home)
      const nm = who(H, p.id), e = entry(B.b) || {}, own = (e['alone_' + nm] || []).filter(l => okFor(H, p, l));
      const buddy = nm === 'roni' ? (H.pets || []).some(q => /fuse/i.test(q.name || '')) : nm === 'lonnie' ? H.people.some(q => q.id === 'feather') : true;
      // three ways: a high five with themselves, the hand turns into a wave, or it slowly comes down
      const L = (e.alone || []).filter(l => okFor(H, p, l)), r = Math.random();
      let how = r < 0.4 ? 'self' : r < 0.7 ? 'wave' : 'lower', line = null;
      if (own.length && buddy) { how = 'self'; line = pick(own); }
      else {
        const of = { wave: L.filter(l => /just waving/i.test(l)), lower: L.filter(l => /next time/i.test(l)) };
        of.self = L.filter(l => !of.wave.includes(l) && !of.lower.includes(l));
        if (of[how].length) line = pick(of[how]);
      }
      F.phase = 'alone'; F.t = 0; F.how = how; B.pose = how === 'self' ? 'hi5_self' : how === 'wave' ? 'wave' : 'hi5_ask'; p.actT = 0;
      p.bubbles = []; p.bubble = null; if (line) H.say(p, line, 3);
      if (H.bitLog) H.bitLog.push(['five_alone', p.id, how]);
    }
    return;
  }
  if (F.phase === 'alone') {
    if (F.how === 'self' && !F.clap && F.t > 0.3) { F.clap = true; sfx(H, 'high_five'); }
    if (F.how === 'lower' && F.t > 0.9) B.pose = 'idle';   // the hand comes down
    if (F.t > 2.2) { B.five = null; later(H, p, 0.2); }
    return;
  }
  if (F.phase === 'hit') {
    const up = 0.2, hold2 = 0.16;
    if (F.t < up) p.hz = F.need * Math.sin(F.t / up * Math.PI / 2);
    else if (F.t < up + hold2) {
      p.hz = F.need;
      if (!F.hit) {
        F.hit = true; sfx(H, 'high_five'); H.bitFx.push({ k: 'spark', x: F.at[0], y: F.at[1], t: 0 });
        const L = linesOf(H, p, B.b, 'any').filter(l => !/missed/i.test(l)); if (L.length && Math.random() < ((entry(B.b) || {}).say || 0.8)) H.say(p, pick(L), 2.4);   // ("Missed. One more." doesn't fit a landed one)
        const day = S.day || 1;
        if (fiveToday.get(p.id) !== day && S.tenants && S.tenants[p.id] && !H.real(p.id)) { fiveToday.set(p.id, day); let n = 0; try { n = G.pickHearts(p.id, 1); } catch (e) {} if (n) H.floaters.push({ x: p.x, y: p.y - 28, good: true, life: 1.6 }); }
        if (H.bitLog) H.bitLog.push(['five_hit', p.id]);
      }
    } else {
      const k = F.t - up - hold2;
      B.pose = 'idle';
      p.hz = Math.max(0, F.need * (1 - k / 0.15)) + Math.abs(Math.sin(k * 9)) * 2.4 * Math.max(0, 1 - k / 0.9);
      if (k > 1.0) { p.hz = 0; B.five = null; later(H, p, 0.3); }
    }
  }
}

// ---------------------------------------------------------------- every frame
export function update(H, dt) {
  if (!BD.ready || H.home || !H.lotId) return;
  if (!H.bitFloor) reset(H);
  WR.update(H, dt);
  const loops = {}, close = H.isClose();
  // panning or zooming counts as touching the house
  const vk = Math.round(H.v.z * 20) + ':' + Math.round(H.v.cx) + ':' + Math.round(H.v.cy);
  if (vk !== H._bitView) { H._bitView = vk; touch(H); }
  // the high five: someone you're looking at asks for one (once a visit)
  if (!H.bitFiveDone && Math.random() < dt * 0.5) { const p = fiveCandidate(H); if (p) { H.bitFiveDone = true; begin(H, p, 'high_five'); } }
  for (const p of H.people) {
    const B = p.bit;
    // looking in on someone: now and then they duck behind the curtain (while you're zoomed in on them)
    if (!B && close && looked(H, p) && !p._bitSeen) {
      p._bitSeen = true;
      const c = bits().curtain_hide;
      if (c && live(c) && !busyPerson(H, p) && p.state === 'act' && houseQuiet(H) && allowedWho(H, p.id, c) && fitsHouse(H, p, c) && !(p.bitCurtain > H.t) && Math.random() < 0.15) { p.bitCurtain = H.t + 150; begin(H, p, c); }
    }
    if (!close || !looked(H, p)) p._bitSeen = false;
    if (!B) continue;
    if (p.state === 'held' && !B.held) lifted(H, p);
    const s = B.step || {};
    // the dance stops the moment you look (zoomed in, or a tap) and starts again when you leave them be a while
    if (s.freeze && p.state === 'act' && !B.wrapping) {
      const lk = (close && looked(H, p)) || (B.tapT != null && H.t - B.tapT < 3.5);
      if (lk) { if (!B.frozen) { B.frozen = true; p.actT = 0; sfx(H, 'record_scratch'); if (B.speak && !B.said) { B.said = true; const L = linesOf(H, p, B.b, 'any'); if (L.length) H.say(p, pick(L)); } } B.lastLook = H.t; }
      if (B.frozen) { p.timer += dt; if (!lk && H.t - B.lastLook > 2.6) B.frozen = false; }
    }
    if (s.untilUnlooked && p.state === 'act') { if (close && looked(H, p)) { B.lastLook = H.t; p.timer = Math.max(p.timer, 0.5); } else if (B.lastLook != null && H.t - B.lastLook < 2) p.timer = Math.max(p.timer, 0.2); }
    // a pause in a move (the vacuum stops, the phone stops, the broom swings) then on again
    if (B.pauseT != null && H.t >= B.pauseT && p.state === 'act' && B.resume) { const f = B.resume; B.pauseT = null; B.resume = null; f(); }
    // waiting on the pet or the partner
    if (p.bit && B.waitPet != null && p.state === 'act') {
      const q = B.pet;
      if (B.petDone && q && q.bitArrived) { const f = B.petDone; B.petDone = null; B.waitPet = null; f(); }
      else if (!q || q.state === 'held' || q.state === 'out' || H.t > B.waitPet) { B.waitPet = null; B.petDone = null; if (q) freePet(H, q); B.pet = null; wrapUp(H, p); }
    }
    if (p.bit && B.waitSync != null && p.state === 'act') {
      const m = B.mate;
      if (!m || !m.bit || m.bit.mate !== p) { B.waitSync = null; wrapUp(H, p); }
      else if (heldNow(m) || m.state === 'walk') { B.syncT = H.t; face(H, p, 'partner'); }   // (held, or still on the way: a big house's stairs)
      else if (H.t - B.syncT > 20) { B.waitSync = null; wrapUp(H, p); }
    }
    if (!p.bit) continue;
    if (B.pairLine && H.t >= B.pairAt) { if (!heldNow(p)) H.say(p, B.pairLine); B.pairLine = null; }
    if (B.after && p.actT > 0.3) { const f = B.after; B.after = null; f(); }
    if (B.id === 'high_five' && !B.five && B.stood && p.state === 'walk' && (B.fiveWalkT = (B.fiveWalkT || 0) + dt) > 1.5) {   // the step off the seat got stuck: ask from here
      p.path = []; p.after = null; p.state = 'act'; fiveStart(H, p);
    }
    updateFive(H, p, dt);
    // little extras while a step goes on
    if (p.state === 'act' && s.fx === 'note' && B.pose && !B.frozen && Math.random() < dt * 0.8) H.addFx('note', p.x + (Math.random() < .5 ? -7 : 7), p.y - 22);
    if ((p.state === 'held' && B.air) && s.fx === 'note' && Math.random() < dt * 0.6) H.addFx('note', p.x + 7, p.y - 30);
    if (p.state === 'act' && s.fx === 'feather' && B.pose === 'smack' && B.role === 'lead' && Math.random() < dt * 2.2) { const mx = B.mate ? (p.x + B.mate.x) / 2 : p.x; H.bitFx.push({ k: 'feather', x: mx + (Math.random() - .5) * 12, y: p.y - 18 - Math.random() * 5, t: 0, n: Math.floor(Math.random() * 3), dx: (Math.random() - .5) * 8 }); }
    if (p.state === 'act' && s.fx === 'heart' && B.role === 'lead' && B.waitSync == null && Math.random() < dt * 0.9) H.bitFx.push({ k: 'heart', x: (p.x + (B.mate ? B.mate.x : p.x)) / 2, y: p.y - 26, t: 0 });
    if (p.state === 'act' && B.pose === 'dance' && !B.frozen && Math.random() < dt * 0.7) H.addFx('note', p.x + (Math.random() < .5 ? -8 : 8), p.y - 22);
    if (close && !B.frozen && (p.state !== 'held' || B.air) && B.loop) loops[B.loop] = 0.8;
  }
  for (const p of H.people) slideStep(H, p, dt);
  for (const p of H.people) if (p.bit && p.bit.ride && !heldNow(p)) {
    const R2 = p.bit.ride;
    if (R2.up) { if (p.bitSlide) { p.hz = Math.min(11, (p.hz || 0) + 55 * dt); R2.t0 = H.t; continue; } R2.up = false; }   // still getting up there
    const x = rideX(H, R2); p.x += Math.max(-3, Math.min(3, x - p.x)); p.hz = Math.min(11, (p.hz || 0) + 55 * dt);
  }
  for (const p of H.people) if (p.bit && p.bit.lifted && p.bit.mate && p.bit.role === 'lead' && p.state === 'act') { const it = p.bit.lifted; it.x = it._x0 + (Math.floor(H.t * 3) % 2 ? 1 : -1); }   // 48: this way, no that way
  // a thrown ball rolls to a stop, then the dog's off after it
  for (const f of H.bitFloor) if (f.k === 'ball' && f.tx != null && !f.carrier) { const dx = f.tx - f.x, dy = f.ty - f.y, d = Math.hypot(dx, dy), st = 90 * dt; if (d <= st) { f.x = f.tx; f.y = f.ty; f.tx = null; sfx(H, 'ball_bounce'); const q = f.by && f.by.bit && f.by.bit.fetchGo; if (q) { f.by.bit.fetchGo = null; q(); } } else { f.x += dx / d * st; f.y += dy / d * st; } }
  // the sock goes where the pet goes
  for (const f of H.bitFloor) if (f.carrier) { const q = f.carrier; if (q.state === 'held' || q.bitBy == null) { f.carrier = null; q.bitCarry = null; [f.x, f.y] = H.clampIn(q.x, q.y + 1); } else { f.x = q.x + (q.dir === 'left' ? -5 : 5); f.y = q.y + 0.5; } }
  // the leak: a drop now and then, into the bucket when it's there; the bucket goes once the roof's fixed
  const leak = !!H.bitLeak && problemsAt(H.lotId).some(x => x.type === 'roof_leak');
  if (leak) { H.bitDripT = (H.bitDripT || 0) - dt; if (H.bitDripT <= 0) { H.bitDripT = 1.1 + Math.random() * 0.6; H.bitDrips.push({ x: H.bitLeak.x, y: H.bitLeak.ceil, y1: H.bitLeak.y - 2, t: 0 }); } }
  for (const d of H.bitDrips) { d.t += dt; if (!d.hit) { d.y += dt * 120; if (d.y >= d.y1) { d.y = d.y1; d.hit = H.t; const b = H.bitFloor.find(f => f.k === 'bucket'); if (b) { b.fill = Math.min(2, (b.fill || 0) + 0.04); if (Math.random() < 0.5) sfx(H, 'bucket_plink'); } } } }
  H.bitDrips = H.bitDrips.filter(d => !d.hit || H.t - d.hit < 0.3);
  for (const f of H.bitFloor) if (f.stays === 'roof_leak' && !leak) f.gone = true;
  H.bitFloor = H.bitFloor.filter(f => !f.gone);
  updateCritters(H, dt);
  updateCloud(H, dt);
  for (const f of H.bitFx) f.t += dt; H.bitFx = H.bitFx.filter(f => f.t < 1.2);
  const key = JSON.stringify(loops);
  if (key !== H._bitLoops) { H._bitLoops = key; try { uk.SND.scene('bits', Object.keys(loops).length ? loops : null); } catch (e) {} }
}

// ---------------------------------------------------------------- drawing: poses
// The game's own pose first (a legend's own version wins: Pablo's vacuum, Dani's phone), then Mabel's bits frames,
// then a stand-in from the frames everybody has.
const sideSet = () => { const s = new Set(['crouch']); for (const sh of [SP.bitsMe, SP.bitsPeople, SP.bitsLegends, SP.bitsReal]) for (const n of (sh && sh.side_view) || []) s.add(n); return s; };
let SIDE = null;
const STANDIN = {
  dance: ['jump', 'talk'], freeze: ['idle@0'], slide: ['walk_D@0'], strum: ['talk'], phone: ['talk'], vacuum: ['walk_D', 'cook'], sweep: ['walk_D', 'cook'],
  swing: ['point_D', 'cook'], eat_stand: ['fridge'], eat_sit: ['sit'], taste: ['fridge'], reach_up: ['point_D'], point_thumb: ['hi5_ask', 'point_D'], smack: ['point_D'], tug: ['point_D'], push: ['point_D'],
  crouch: ['land'], kneel: ['land'], squat: ['land'], lie_couch: ['sleep'], stuck: ['shiver'], fan: ['shiver'], stand_on: ['freeze', 'idle'], blanket_walk: ['walk_D'], blanket_sit: ['sit'],
  carry_walk: ['walk_D'], peek: ['idle@0'], hug_sway: ['idle'], flex: ['jump', 'point_D'], wave: ['hi5_ask', 'wave', 'point_D'], reach_sit: ['sit'], fold: ['cook'], brush: ['cook'], read: ['sit'],
  back: ['walk_D@0'], stand: ['walk_D@0'], seat: ['seat', 'sit'], water: ['cook'], hammer: ['wrench_up', 'smack', 'back'],   // (extras.js)
  drum: ['cook'], wipe: ['cook'], talk: ['talk'], idle: ['idle'], sit: ['sit'], jumpback: ['freeze', 'shiver'], shiver: ['shiver'], hi5_ask: ['wave', 'point_D'], hi5_self: ['wave', 'jump', 'point_D']
};
function curPose(H, p) {
  const B = p.bit; if (!B) return p.xb && p.state === 'wait' ? p.xb.pose : null;
  if (p.state === 'held') return B.air || null;
  if (p.state === 'walk') return B.walkPose && B.walkPose !== 'walk' /*[full*/&& (B.walkPose !== 'pants_shuffle' || nudity())/*full]*/ ? B.walkPose : null;   // (Nudity off: he walks it dressed, under the blur)
  if (p.state !== 'act' && p.state !== 'wait') return null;
  if (B.frozen) return 'freeze';
  if (p.bitEyes && /^blunt_/.test(B.pose || '')) return 'idle';   // 79: behind the cloud, nothing in his hands any more
  return B.pose;
}
const faceLeft = p => ((p.state !== 'walk' && p.bit && p.bit.face) || p.dir) === 'left';
const dirName = (p, n) => n.replace('_D', '_' + (p.dir || 'down'));
// 79 (Tansy 12-23): his hands are full, so these poses win over his talking frames (he still talks). Once the cloud has
// covered him the thing is gone; picked up, it's gone too (his picked-up frames).
export function blunt(H, p) { const B = p.bit; return B && !p.bitEyes && p.state === 'act' && /^blunt_/.test(B.pose || '') && hasAnim('alexis_' + B.pose) ? ['alexis_' + B.pose, p.actT] : null; }
// a mouthful of smoke, or stood behind the cloud: no new line till he shows again (one already up stays up)
export function mouthFull(H, p) { const B = p.bit, c = H.bitCloud; return !!B && p.state === 'act' && (/^blunt_(pull|puff|blow)$/.test(B.pose || '') || !!c && c.by === p && c.t < GROW + HOLD); }
// and his eyes: every frame of his has a very red one and one halfway back (the same name with red_ or pink_ in it)
export function eyes(p, frame) {
  if (!p.bitEyes) return frame;
  const f = String(frame).replace(/^alexis_/, 'alexis_' + p.bitEyes.k + '_'); return SP.bitsAlexis && SP.bitsAlexis.frames[f] ? f : frame;
}
const GROW = 0.5, HOLD = 2, DRIFT = 6;
function updateCloud(H, dt) {
  const c = H.bitCloud;
  if (c) {
    c.t += dt;
    if (!c.met && c.t >= GROW * 5 / 6) { c.met = true; if (c.by && H.people.includes(c.by)) c.by.bitEyes = { k: 'red', t: 0 }; }   // it's all round him now: when he shows again the thing is gone and his eyes are red
    if (c.t >= GROW + HOLD + DRIFT) H.bitCloud = null;
  }
  // red for the rest of the bit (and as long as he's held), then halfway for a moment, then his own again. Picked up and put
  // back out on the lawn he can stand there a good while, so there they go after a bit too
  for (const p of H.people) { const e = p.bitEyes; if (!e) continue; e.t += dt; if (e.k === 'red') { if (heldNow(p)) e.put = 0; else if (e.put != null) e.put += dt; if ((!p.bit || e.put > 10) && !heldNow(p)) p.bitEyes = { k: 'pink', t: 0 }; } else if (e.t >= 1.2) p.bitEyes = null; }
}
// it grows, sits over him and half the porch, then goes to bits up and to the right, whether he's still stood there or not
function drawCloud(H, ctx) {
  const c = H.bitCloud, sh = SP.bitsAlexis; if (!c || !sh) return;
  const d = c.t - GROW - HOLD, f = c.t < GROW ? animFrame('cloud_grow', c.t) : d < 0 ? animFrame('cloud_hold', c.t - GROW) : animFrame('cloud_drift', d), r = sh.frames[f]; if (!r) return;
  ctx.drawImage(sh.img, r[0], r[1], r[2], r[3], Math.round(c.x + Math.max(0, d)) - 36, Math.round(c.y - Math.max(0, d) * 0.85) - 58, r[2], r[3]);
}
// houseview.personAnim (sheet people): [frame, -1] or [anim, t], or null
export function anim(H, p) {
  p.bitFlip = false; p.bitFrame = null; p.bitMabel = null;
  const ps = curPose(H, p); if (!ps) return null;
  if (!SIDE) SIDE = sideSet();
  const set = H.personSet(p), sid = H.sprId(p), own = !BLUR && set === 'feather_towel';   // an edition with no blur: she keeps her towel on all through a scene (the nearest towel drawing there is), never the cardigan
  if (own && p.state === 'walk') return null;   // her plain towel walk (there's no crawling or carrying one)
  for (const c of [ps].concat(STANDIN[ps] || [])) {
    const [n0, still] = c.split('@'), n = dirName(p, n0);
    for (const s of own && n !== 'sleep' ? [set] : [set, sid]) {
      if (n.startsWith('point_')) { const pn = s + '_point_' + (p.dir === 'left' ? 'left' : 'right'); if (hasAnim(pn)) return [pn, 0]; continue; }
      if (!hasAnim(s + '_' + n)) continue;
      const fr = still != null ? (animFrame(s + '_' + n, 0)) : animFrame(s + '_' + n, Math.max(0, p.actT));
      if (!fr) continue;
      p.bitFrame = fr; p.bitFlip = SIDE.has(n) && faceLeft(p); p.bitMabel = n;
      return [fr, -1];
    }
  }
  return null;
}
// which bits_me pose draws a doll tenant (their own name, or the first stand-in Mabel drew for everyone)
function dollPose(ps) { const M = SP.bitsMe; if (!M || !ps) return null; for (const c of [ps].concat(STANDIN[ps] || [])) { const n = c.split('@')[0]; if (M.anims[n]) return n; } return null; }
// the doll tenants: me.json stand-ins (when no bits_me pose fits)
export function meAnim(H, p) {
  const ps = curPose(H, p); if (!ps || dollPose(ps)) return null;
  for (const c of STANDIN[ps] || []) {
    const [n0, still] = c.split('@'); let n = dirName(p, n0);
    if (n.startsWith('point_')) n = p.dir === 'left' ? 'point_left' : 'point_right';
    if (ME.hasMeAnim(n)) return [n, still != null ? 0 : p.actT];
  }
  return null;
}
// a look's bits frames (Mabel's bits_me), composed the way me.js composes me.json, one frame at a time as it's needed
const OUTLINE = [52, 36, 56], PICK = { skin: 'skin', hair: 'hair_color', top: 'top_color', bottom: 'bottom_color', shoes: 'shoes_color', scarf: 'scarf_color', hat: 'hat_color', glasses: 'glasses_color', extra: 'extra_color' };
let bSrc = null, bKeys = null; const bCells = new Map(), bStrips = new Map();
function bPrep() {
  if (bSrc) return true; const M = SP.bitsMe; if (!M || !M.img) return false;
  const c = document.createElement('canvas'); c.width = M.img.width; c.height = M.img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(M.img, 0, 0);
  bSrc = x.getImageData(0, 0, c.width, c.height); bKeys = {}; for (const [k, v] of Object.entries(M.recolor.keys)) bKeys[v.join(',')] = k; return true;
}
function bCell(ci, pk) {
  const key = ci + '|' + (pk ? pk.join(',') : ''); let c = bCells.get(key); if (c) return c;
  const M = SP.bitsMe, [x0, y0, w, h] = M.cells[ci], d = new Uint8ClampedArray(w * h * 4), Sd = bSrc.data, SW = bSrc.width, rp = pk && ME.ramp(pk, M.recolor.ramp);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y0 + y) * SW + x0 + x) * 4, o = (y * w + x) * 4; let r = Sd[i], g = Sd[i + 1], b = Sd[i + 2]; const a = Sd[i + 3]; if (a && rp) { const k = bKeys[r + ',' + g + ',' + b]; if (k) [r, g, b] = rp[k]; } d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = a; }
  c = { w, h, d }; bCells.set(key, c); if (bCells.size > 3000) bCells.delete(bCells.keys().next().value); return c;
}
function bOver(buf, c, ox, oy) {
  for (let y = 0; y < c.h; y++) {
    const Y = oy + y; if (Y < 0 || Y >= 24) continue;
    for (let x = 0; x < c.w; x++) {
      const X = ox + x; if (X < 0 || X >= 24) continue;
      const s = (y * c.w + x) * 4, sa = c.d[s + 3]; if (!sa) continue; const o = (Y * 24 + X) * 4;
      if (sa === 255 || !buf[o + 3]) { buf[o] = c.d[s]; buf[o + 1] = c.d[s + 1]; buf[o + 2] = c.d[s + 2]; buf[o + 3] = sa; continue; }
      const a = sa / 255, da = buf[o + 3] / 255, oa = a + da * (1 - a); for (let k = 0; k < 3; k++) buf[o + k] = Math.round((c.d[s + k] * a + buf[o + k] * da * (1 - a)) / oa); buf[o + 3] = Math.round(oa * 255);
    }
  }
}
function bFrame(look, i) {
  const M = SP.bitsMe, body = look.body, buf = new Uint8ClampedArray(24 * 24 * 4);
  const hp = M.layers.hat && M.layers.hat.parts[look.hat], cut = look.hat && look.hat !== 'none' && !(hp && hp.keeps_hair);
  const tp = M.layers.top && M.layers.top.parts[look.top], covered = new Set(tp ? tp.covers || [] : []);
  for (const layer of M.order) {
    if (covered.has(layer) || layer === 'bits' || layer === 'towel' || layer === 'over') continue;
    const ch = layer === 'hair' || layer === 'hair_back' ? look.hair : layer === 'body' ? 'body' : layer === 'prop' ? 'prop' : look[layer];
    if (!ch || ch === 'none') continue;
    const L = M.layers[layer], part = L && L.parts[ch]; if (!part) continue;
    const cells = (layer === 'hair' && cut && part.cells_hat) ? part.cells_hat : part.cells, arr = cells && cells[body]; if (!arr) continue;
    const ci = arr[i * 3]; if (ci == null || ci < 0) continue;
    bOver(buf, bCell(ci, L.recolor ? look[PICK[L.recolor]] : null), arr[i * 3 + 1], arr[i * 3 + 2]);
  }
  const ring = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { if (buf[(y * 24 + x) * 4 + 3]) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && X < 24 && Y >= 0 && Y < 24 && buf[(Y * 24 + X) * 4 + 3]) { ring.push((y * 24 + x) * 4); break; } } }
  for (const o of ring) { buf[o] = OUTLINE[0]; buf[o + 1] = OUTLINE[1]; buf[o + 2] = OUTLINE[2]; buf[o + 3] = 255; }
  const ov = M.layers.over && M.layers.over.parts.over && (M.layers.over.parts.over.cells || {})[body]; if (ov && ov[i * 3] >= 0) bOver(buf, bCell(ov[i * 3], null), ov[i * 3 + 1], ov[i * 3 + 2]);
  return buf;
}
// the strip for a look: frame i is composed the first time it's drawn
export function bitsStrip(look, i) {
  if (!SP.bitsMe || !look || !bPrep()) return null;
  const key = JSON.stringify(look); let b = bStrips.get(key);
  if (!b) { b = document.createElement('canvas'); b.width = 24 * SP.bitsMe.frames.length; b.height = 24; b._done = new Set(); bStrips.set(key, b); if (bStrips.size > 16) bStrips.delete(bStrips.keys().next().value); }
  if (i != null && !b._done.has(i)) { b._done.add(i); b.getContext('2d').putImageData(new ImageData(bFrame(look, i), 24, 24), i * 24, 0); }
  return b;
}
// houseview.drawPerson for a doll tenant mid-bit: true if drawn here (Mabel's frame)
export function drawDoll(H, ctx, p, look) {
  p.bitDoll = null; p.bitMabel = null;
  const ps0 = curPose(H, p), ps = dollPose(ps0), M = SP.bitsMe; if (!ps || !look) return false;
  if (!SIDE) SIDE = sideSet();
  const a = M.anims[ps]; let i = Math.floor(Math.max(0, p.actT) * (a.fps || 4)); i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length;
  const fi = a.frames[i], strip = bitsStrip(look, fi); if (!strip) return false;
  const flip = SIDE.has(ps) && faceLeft(p);
  const lift = p.state === 'held' ? 6 + Math.sin(H.t * 8) * 0.8 : (p.hz || 0);
  ctx.fillStyle = `rgba(43,35,64,${Math.max(0.1, 0.3 - lift * 0.025).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(Math.round(p.x), Math.round(p.y) + 0.5, Math.max(3, 6 - lift * 0.35), Math.max(1.2, 2.2 - lift * 0.08), 0, 0, 7); ctx.fill();
  const sp = p.spot && H.spot(p.spot), seated = /sit/.test(ps) && sp && sp.drawY != null && Math.abs(p.x - sp.x) < 2 && Math.abs(p.y - sp.y) < 3;
  const x = p.x + drawOffset(H, p), y = (seated ? sp.drawY : p.y) - lift;
  ME.drawMeFrame(ctx, strip, fi, flip, x, y);
  p.bitDoll = { body: look.body, fi, flip, lift: lift + (seated ? p.y - sp.drawY : 0) }; p.bitMabel = ps;
  p.hit = [x - 7, y - 16, x + 7, y + 1];
  return true;
}
// a sideways nudge: swaying together, a wobble standing on the chair
export function drawOffset(H, p) {
  const ps = curPose(H, p);
  if (ps === 'hug_sway') return Math.round(Math.sin(H.t * 1.6) * 0.8);
  if (ps === 'stand_on' && p.bit && p.bit.step && p.bit.step.chair) return Math.floor(H.t * 7) % 9 === 0 ? 1 : 0;
  return 0;
}

// ---------------------------------------------------------------- drawing: props, critters, the thermostat, the leak
function propFrame(name, t = 0) { const P = SP.bitsProps, d = P && P.props && P.props[name]; if (!d) return null; return d.frames[Math.floor(t * (d.fps || 1)) % d.frames.length]; }
function drawPropAt(ctx, name, fr, x, y, anchor = 'grip', flip = false) {
  const P = SP.bitsProps, r = P && fr && P.frames[fr], d = P && P.props && P.props[name]; if (!r || !d) return false;
  const a = (anchor === 'grip' ? d.grip : d.foot) || d.foot || [r[2] >> 1, r[3] - 1];
  const X = Math.round(x), Y = Math.round(y);
  if (!flip) ctx.drawImage(P.img, r[0], r[1], r[2], r[3], X - a[0], Y - a[1], r[2], r[3]);
  else { ctx.save(); ctx.translate(X, 0); ctx.scale(-1, 1); ctx.drawImage(P.img, r[0], r[1], r[2], r[3], -a[0], Y - a[1], r[2], r[3]); ctx.restore(); }
  return true;
}
const Rr = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
// the hand pixel of the frame just drawn, in the world (or null): the higher hand
function handWorld(H, p) {
  let hs = null, flip = false, lift = p.state === 'held' ? 6 : (p.hz || 0), w = 24, h = 24, ax = 12;
  if (p.bitFrame) {
    const sh = sheetOfFrame(p.bitFrame); if (!sh || !sh.hands) return null;
    hs = sh.hands[p.bitFrame]; flip = p.bitFlip; const r = sh.frames[p.bitFrame]; w = r[2]; h = r[3]; ax = r[4] != null ? r[4] : w / 2;
    const sp = p.spot && H.spot(p.spot); if (sp && sp.drawY != null && Math.abs(p.x - sp.x) < 2 && Math.abs(p.y - sp.y) < 3) lift += p.y - sp.drawY;
  } else if (p.bitDoll && SP.bitsMe && SP.bitsMe.hands) { const hh = SP.bitsMe.hands[p.bitDoll.body]; hs = hh && hh[p.bitDoll.fi]; flip = p.bitDoll.flip; lift = p.bitDoll.lift; }
  if (!hs || !hs.length) return null;
  const k = hs.reduce((a, b) => (b[1] < a[1] ? b : a));
  const X = Math.round(p.x), top = Math.round(p.y - lift) - h + 1;
  return [flip ? X + (w - ax) - 1 - k[0] : X - ax + k[0], top + k[1]];
}
// after the person: the thing in their hand (unless their pose has it drawn in), the curtain, the glow on a raised hand
export function drawProp(H, ctx, p) {
  const B = p.bit; if (!B) return;
  const mabel = p.bitMabel, s = B.step || {};
  if (s.curtain && p.state === 'act' && B.pose === 'peek') {
    const nm = FU.hashStr(String(H.lotId)) % 2 ? 'curtain_hide_blue' : 'curtain_hide_pink', fr = nm + '_' + (Math.floor(H.t * 0.7) % 2);
    if (!drawPropAt(ctx, nm, fr, p.x, p.y, 'foot')) { Rr(ctx, p.x - 7, p.y - 22, 14, 19, '#5a7fc0'); for (let k = -5; k < 7; k += 3) Rr(ctx, p.x + k, p.y - 21, 1, 18, '#486aa8'); }
  }
  if (B.five && B.five.phase === 'ask' && p.state === 'act') {   // a soft glow on the raised hand: tap it
    const [hx, hy] = fiveHand(H, p), a = 0.3 + 0.18 * Math.sin(H.t * 5), r = 4 + Math.sin(H.t * 5) * 0.6;
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#fff6b0'; ctx.beginPath(); ctx.arc(hx + 0.5, hy + 0.5, r, 0, 7); ctx.fill(); ctx.restore();
  }
  if (s.remote && p.state === 'act' && !B.wrapping) {   // 53: the remote, just out of reach
    const [rx, ry] = H.clampIn(p.x + (p.dir === 'left' ? -15 : 15), p.y + 5);
    if (!drawPropAt(ctx, 'remote', 'remote', rx, ry, 'foot')) Rr(ctx, rx - 2, ry - 2, 5, 2, '#2b2340');
  }
  if (B.head && !B.wrapping && p.state !== 'held') {   // 17: the glasses they're looking for, up on their head the whole time (33: the mohawk)
    const sp0 = p.spot && H.spot(p.spot), lift = (p.hz || 0) + (sp0 && sp0.drawY != null ? p.y - sp0.drawY : 0), top = Math.round(p.y - lift) - 21;
    if (!drawPropAt(ctx, B.head, propFrame(B.head, H.t) || B.head, p.x, top + 6, 'foot')) { Rr(ctx, p.x - 3, top, 3, 2, '#2b2340'); Rr(ctx, p.x + 1, top, 3, 2, '#2b2340'); }
  }
  const prop = B.prop;
  if (prop === 'book' && mabel === 'lie_couch' && p.state === 'act') {   // 5: asleep with the open book over their face
    const fl = !!(p.bitFlip || (p.bitDoll && p.bitDoll.flip)), lift = p.bitDoll ? p.bitDoll.lift : (p.hz || 0), X = Math.round(p.x), top = Math.round(p.y - lift) - 23;
    const hx = p.bitDoll ? (fl ? X - 1 : X + 1) : (fl ? X + 6 : X - 6);   // the head end of the lying pose (the doll's sits further in)
    if (drawPropAt(ctx, 'book_open_face', 'book_open_face', hx, top + 14, 'foot', fl)) return;
  }
  if (s.light && p.state !== 'held' && prop) {   // a lamp or a torch: a soft pool of light around them
    const hw0 = handWorld(H, p) || [p.x, p.y - 10], g = ctx.createRadialGradient(hw0[0], hw0[1], 1, hw0[0], hw0[1], 20);
    g.addColorStop(0, 'rgba(255,236,170,0.32)'); g.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = g; ctx.fillRect(hw0[0] - 20, hw0[1] - 20, 40, 40);
  }
  if (!prop || (mabel && ((BD.data.props[prop] || {}).drawn || '').split('|').includes(mabel))) return;
  if (B.putAway && p.actT > 0.3) return;
  if (B.board && !B.stowed) return;   // it's down on the table
  if (prop === 'groceries' && (B.walkPose === 'carry_walk' || B.pose === 'squat') && p.state !== 'held') {   // 29: bags stacked up till only the legs show
    const hw1 = handWorld(H, p) || [p.x + (p.dir === 'left' ? -3 : 3), p.y - 10]; for (let k = 0; k < 4; k++) if (!drawPropAt(ctx, 'groceries', 'groceries_' + (k % 2), hw1[0] + (k % 2 ? 1 : -1), hw1[1] + 3 - k * 6, 'foot')) Rr(ctx, hw1[0] - 4, hw1[1] - 6 - k * 6, 8, 7, '#c8a070');
    return;
  }
  const left = p.dir === 'left', d = left ? -1 : 1, lift = p.state === 'held' ? 6 + Math.sin(H.t * 8) * 0.8 : (p.hz || 0);
  if ((prop === 'vacuum' || prop === 'broom') && p.state !== 'held') {   // rolled or carried beside them, standing on the floor
    const fx = p.x + d * 7, fy = p.y - lift;
    if (!drawPropAt(ctx, prop, propFrame(prop), fx, fy, 'foot', left)) standinProp(ctx, prop, fx, fy, d);
    return;
  }
  const hw = handWorld(H, p), [hx, hy] = hw || [p.x + d * 5, p.y - 9 - lift], art = (BD.data.props[prop] || {}).art || prop;
  if (!drawPropAt(ctx, art, propFrame(art), hx, hy, 'grip', left)) standinProp(ctx, prop, hx, hy + 4, d);
}
function standinProp(ctx, k, x, y, d) {
  const INK = '#2b2340';
  if (k === 'vacuum') { Rr(ctx, x - d, y - 12, 1, 11, INK); Rr(ctx, x - 3, y - 3, 6, 3, INK); Rr(ctx, x - 2, y - 2, 4, 1, '#d84a3a'); }
  else if (k === 'broom') { Rr(ctx, x, y - 13, 1, 11, '#8a6a44'); Rr(ctx, x - 2, y - 3, 5, 3, '#d8b04a'); }
  else if (k === 'phone') Rr(ctx, x - 1, y - 6, 2, 3, INK);
  else if (k === 'bowl') { Rr(ctx, x - 2, y - 4, 5, 2, '#f0f0f0'); Rr(ctx, x - 2, y - 2, 5, 1, INK); }
  else if (k === 'bucket') { Rr(ctx, x - 3, y - 5, 6, 5, '#8a98a8'); Rr(ctx, x - 3, y - 5, 6, 1, INK); }
  else if (k === 'blanket') Rr(ctx, x - 4, y - 5, 8, 4, '#c05a6a');
  else if (k === 'laundry') { Rr(ctx, x - 3, y - 6, 7, 2, '#7aa0d8'); Rr(ctx, x - 3, y - 4, 7, 2, '#efe6cf'); Rr(ctx, x - 3, y - 2, 7, 1, '#d86a6a'); }   // a little stack of folded clothes
  else if (k === 'toothbrush') { Rr(ctx, x, y - 6, 1, 4, '#6ac0e8'); Rr(ctx, x - (d < 0 ? 0 : 1), y - 7, 2, 1, '#ffffff'); }
  else if (k === 'tea') { Rr(ctx, x - 1, y - 5, 3, 3, '#efe6cf'); Rr(ctx, x + 2 * (d < 0 ? -1 : 1) - (d < 0 ? 0 : 0), y - 4, 1, 1, '#efe6cf'); Rr(ctx, x - 1, y - 5, 3, 1, '#8a5a3a'); }
  else Rr(ctx, x - 1, y - 4, 3, 3, '#d8b04a');
}
// floor things and critters, sorted in with the furniture and people; the chair under someone standing on one
export function sortItems(H, ctx, items) {
  if (!H.bitFloor || H.home) return;
  WR.sortItems(H, ctx, items);
  for (const f of H.bitFloor) items.push({ y: f.y, f: () => drawFloorThing(H, ctx, f) });
  for (const c of H.bitCritters) items.push({ y: c.k === 'spider' ? c.y + 2 : c.y, f: () => drawCritter(H, ctx, c) });
  for (const p of H.people) {
    const B = p.bit; if (!B) continue;
    if (B.ride) { const R2 = B.ride, x = rideX(H, R2); items.push({ y: R2.y + 0.5, f: () => { if (!drawPropAt(ctx, 'washer_walk', 'washer_walk_' + (Math.floor(H.t * 8) % 2), x, R2.y, 'foot')) Rr(ctx, x - 6, R2.y - 11, 12, 11, '#e8e8f0'); } }); }
    if (B.board && B.role === 'lead') { const bd = B.board; items.push({ y: bd.sortY, f: () => { const fr = bd.k === 'board_game' ? 'board_game_' + (bd.flipped && H.t - bd.flipped < 1.4 ? 1 : 0) : bd.k; if (!drawPropAt(ctx, bd.k, fr, bd.x, bd.y, 'foot')) Rr(ctx, bd.x - 5, bd.y - 3, 10, 4, '#c8a060'); if (bd.k === 'jigsaw' && !bd.cat && B.step && B.step.fx === 'sparkle') drawPropAt(ctx, 'jigsaw_done', 'jigsaw_done', bd.x, bd.y, 'foot'); } }); }
    if (B.step && B.step.fort && p.state === 'act') items.push({ y: p.y + 1.5, f: () => { const fr = 'couch_fort_' + (Math.floor(H.t / 2.6) % 3 === 2 ? 1 : 0); if (!drawPropAt(ctx, 'couch_fort', fr, p.x, p.y + 2, 'foot')) { Rr(ctx, p.x - 9, p.y - 9, 18, 10, '#c05a6a'); } } });
  }
  for (const p of H.people) {
    const B = p.bit; if (!B || !B.step || !B.step.chair || p.state !== 'act') continue;
    items.push({ y: p.y + 0.3, f: () => { if (!drawPropAt(ctx, 'step_chair', 'step_chair', p.x, p.y, 'foot')) { Rr(ctx, p.x - 6, p.y - 10, 12, 2, '#8a6a44'); Rr(ctx, p.x - 6, p.y - 8, 1, 8, '#6a4a2a'); Rr(ctx, p.x + 5, p.y - 8, 1, 8, '#6a4a2a'); } } });
  }
}
function drawFloorThing(H, ctx, f) {
  if (f.k === 'bucket') { const fr = 'bucket_' + Math.min(2, Math.floor(f.fill || 0)); if (!drawPropAt(ctx, 'bucket', fr, f.x, f.y, 'foot')) standinProp(ctx, 'bucket', f.x, f.y, 1); return; }
  const q = f.carrier, flip = !!(q && q.dir === 'left');
  if (!drawPropAt(ctx, f.k, propFrame(f.k), f.x, f.y - (q ? 3 + (q.hz || 0) : 0), q ? 'grip' : 'foot', flip)) standinProp(ctx, f.k, f.x, f.y, 1);
}
function drawCritter(H, ctx, c) {
  if (c.k === 'fly') {
    const y = c.y - c.lift + Math.sin(c.t * 9) * 2, x = c.x + Math.sin(c.t * 5.3) * 2;
    if (c.leaving) ctx.globalAlpha = Math.max(0, 1 - (c.lift - 13) / 33);
    if (!drawPropAt(ctx, 'fly', 'fly_' + (Math.floor(H.t * 10) % 2), x, y, 'foot', c.dir === 'left')) { Rr(ctx, x - 1, y - 1, 2, 2, '#2b2340'); Rr(ctx, x - 1, y - 2, 1, 1, '#dfe8f0'); }
    ctx.globalAlpha = 1; return;
  }
  if (c.k === 'spider') {
    const top = c.ceil, low = c.y - 26, yy = top + (low - top) * Math.max(0, c.drop);
    Rr(ctx, c.x + 1, top, 1, Math.max(0, Math.round(yy - top)), 'rgba(240,240,240,0.8)');
    const fr = c.wave ? (Math.floor(H.t * 3) % 2 ? 'spider_1' : 'spider_0') : 'spider_0';
    if (!drawPropAt(ctx, 'spider', fr, c.x + 1, yy, 'foot')) Rr(ctx, c.x - 1, yy, 4, 3, '#2b2340');
    return;
  }
  if (c.k === 'mouse') {
    const fr = c.sit ? 'mouse_2' : (Math.floor(H.t * 10) % 2 ? 'mouse_1' : 'mouse_0');
    if (!drawPropAt(ctx, 'mouse', fr, c.x, c.y, 'foot', c.dir === 'left')) { Rr(ctx, c.x - 3, c.y - 3, 5, 3, '#9a9aa8'); Rr(ctx, c.x + (c.dir === 'left' ? 2 : -4), c.y - 1, 2, 1, '#d88a98'); }
  }
}
// on the walls (before the furniture): the thermostat, the mouse hole
export function drawWall(H, ctx) {
  if (!H.bitFloor || H.home) return;
  for (const w of H.bitWall || []) if (!drawPropAt(ctx, 'picture', 'picture_' + w.fr, w.x, w.y, 'foot')) { Rr(ctx, w.x - 4, w.y - 5, 8, 6, '#8a6a44'); Rr(ctx, w.x - 3, w.y - 4, 6, 4, '#a8d0e8'); }
  if (H.bitThermo) { const T2 = H.bitThermo, n = H.people.some(p => p.bit && p.bit.id === 'thermostat_war') ? (H.bitThermoSet || 0) : 0; if (!drawPropAt(ctx, 'thermostat', 'thermostat_' + n, T2.x, T2.y, 'foot')) { Rr(ctx, T2.x - 2, T2.y - 6, 5, 6, '#2b2340'); Rr(ctx, T2.x - 1, T2.y - 5, 3, 4, '#efe6cf'); } }
  const holes = H.bitHoles.concat(H.bitCritters.filter(c => c.k === 'mouse' && c.home).map(c => c.hole));
  for (const h of holes) { Rr(ctx, h.x - 3, h.y - 3, 6, 3, '#2b2340'); Rr(ctx, h.x - 2, h.y - 4, 4, 1, '#2b2340'); }
}
// over everything: the leak's drops, the high-five spark, hearts
export function drawOver(H, ctx) {
  if (!H.bitFloor || H.home) return;
  WR.drawOver(H, ctx);
  for (const q of H.pets || []) if (q.bitBath) { if (!drawPropAt(ctx, 'bubbles', 'bubbles_' + (Math.floor(H.t * 3) % 2), q.x, q.y - 5 - (q.hz || 0), 'foot')) for (let k = 0; k < 4; k++) Rr(ctx, q.x - 5 + k * 3, q.y - 8 - (k % 2) * 2, 2, 2, '#f4f8ff'); }
  for (const p of H.people) {
    const B = p.bit; if (!B) continue; const s = B.step || {};
    if (B.smoke) {
      for (let k = 0; k < 3; k++) { const ph = (H.t * 0.7 + k / 3) % 1; ctx.globalAlpha = 0.85 * (1 - ph); if (!drawPropAt(ctx, 'smoke', 'smoke_' + ((Math.floor(H.t * 3) + k) % 3), B.smoke.x + Math.sin(ph * 6 + k) * 2, B.smoke.y - ph * 14, 'foot')) Rr(ctx, B.smoke.x - 2, B.smoke.y - ph * 14 - 3, 5, 3, '#9a96a8'); }
      ctx.globalAlpha = 1;
      const on = Math.floor(H.t * 4) % 2; if (!drawPropAt(ctx, 'smoke_alarm', 'smoke_alarm_' + on, B.smoke.x, B.smoke.ceil, 'grip') && !drawPropAt(ctx, 'smoke_alarm', 'smoke_alarm_' + on, B.smoke.x, B.smoke.ceil + 4, 'foot')) { Rr(ctx, B.smoke.x - 2, B.smoke.ceil, 5, 2, '#efe6cf'); if (on) Rr(ctx, B.smoke.x, B.smoke.ceil + 2, 1, 1, '#e8506a'); }
    }
    if (s.fx === 'zzz' && p.state === 'act' && /lie_couch|nap_tea/.test(B.pose || '')) { const left = !(p.bitFlip); drawFx(ctx, 'fx_zzz', p.x + (left ? -4 : 4), p.y - 24 - (Math.floor(H.t * 1.5) % 2) * 2); }
  }
  for (const d of H.bitDrips) if (!drawPropAt(ctx, 'drip', d.hit ? 'drip_3' : 'drip_' + (Math.floor(d.t * 8) % 3), d.x, d.y, 'foot')) Rr(ctx, d.x, d.y - 2, 1, 2, '#6ab0e8');
  for (const f of H.bitFx) {
    if (f.k === 'spark') { const r = 2 + f.t * 12, a = Math.max(0, 1 - f.t * 2.2); ctx.globalAlpha = a; for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4; Rr(ctx, f.x + Math.cos(an) * r, f.y + Math.sin(an) * r, 1, 1, k % 2 ? '#ffffff' : '#ffe46a'); } if (f.t < 0.15) Rr(ctx, f.x - 1, f.y - 1, 3, 3, '#ffffff'); ctx.globalAlpha = 1; }
    if (f.k === 'feather') { const y = f.y + f.t * 9, x = f.x + f.dx * f.t + Math.sin(f.t * 7) * 1.5; ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2); if (!drawPropAt(ctx, 'feathers', 'feathers_' + f.n, x, y, 'foot')) Rr(ctx, x, y, 2, 1, '#f4f0e8'); ctx.globalAlpha = 1; }
    if (f.k === 'pieces') { const fr = 'board_pieces_' + Math.min(2, Math.floor(f.t * 3)); ctx.globalAlpha = Math.max(0, 1 - f.t / 1.2); if (!drawPropAt(ctx, 'board_pieces', fr, f.x, f.y, 'foot')) for (let k = 0; k < 5; k++) Rr(ctx, f.x - 6 + k * 3, f.y - 6 - Math.sin(f.t * 4 + k) * 6, 1, 1, k % 2 ? '#e8506a' : '#6ab0e8'); ctx.globalAlpha = 1; }
    if (f.k === 'heart') { ctx.globalAlpha = Math.max(0, 1 - f.t); const y = f.y - f.t * 10, c = '#e8506a'; Rr(ctx, f.x - 2, y, 2, 1, c); Rr(ctx, f.x + 1, y, 2, 1, c); Rr(ctx, f.x - 2, y + 1, 5, 1, c); Rr(ctx, f.x - 1, y + 2, 3, 1, c); Rr(ctx, f.x, y + 3, 1, 1, c); ctx.globalAlpha = 1; }
  }
  drawCloud(H, ctx);   // after everybody, before the light and the speech bubbles
}
function fxOn(H, p, k) {
  if (k === 'sparkle') H.bitFx.push({ k: 'spark', x: p.x, y: p.y - 20, t: 0 });
  if (k === 'cloud') H.bitCloud = { x: p.x, y: p.y + 2, t: 0, by: p };   // 79: out it comes, from the spot where he's stood (it stays there and drifts off by itself; no alarm)
  if (k === 'smoke' && p.bit) {   // 27: smoke off the pan until the bit's over, and the alarm on the ceiling
    const st = (p.spot && H.spot(p.spot)) || firstSpot(H, p, 'stove', false); if (!st) return;
    const it = st.item, x = it ? it.x + it.w / 2 : st.x, y = it ? it.y + 3 : st.y - 12, r = H.roomAt(st.x, st.y);
    p.bit.smoke = { x, y, ceil: r ? r.y + 3 : y - 26 };
  }
}

// ---------------------------------------------------------------- for the tenant card and the tests
export function doing(p) { return p.bit ? (bits()[p.bit.id] || {}).name : null; }
export function list() { return Object.values(bits()); }
export function fiveWhy(H) { return { W: H.v.W, H: H.v.H, done: H.bitFiveDone, close: H.isClose(), idle: +(H.t - (H.bitTouchT || 0)).toFixed(1), win: windowOpen(), quiet: houseQuiet(H), looked: H.people.map(p => [looked(H, p), p.state, busyPerson(H, p), awake(H, p), H.routineSpot(p.id), p.spot && (H.spot(p.spot) || {}).act, !!p.bit].join(':')).join(' ') }; }
export function isLive(b) { return live(typeof b === 'string' ? bits()[b] : b); }
export { allowedWho as allowed, fitsHouse as fits, busyPerson as busy, houseQuiet as quiet, favorites as favs };
