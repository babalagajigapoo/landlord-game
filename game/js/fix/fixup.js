// Fix It Up in the game (round 4, Kip). parts.js and classes.js are the rules; this ties them to the save, the day, the
// tenants, rent, the repair cards (game.js "problems") and move-outs. No pictures here: ui_fix.js draws the cards.
//
//   setup(rules)               once at boot, with data/fix_rules.json. No rules file: everything here is off and the game runs as before
//   ensure()                   after a new game, a load or a purchase: every owned house gets its parts (old saves too, nothing lost)
//   daily(d, o)                each morning: crews finishing, wear, left repairs taking parts down, lease-less rents catching up
//   choices(lot, part)         everything the Fix it up card shows for one part
//   bookCrew / diyBegin / diyRoundDone / quitRound   doing it
//   rentK(t)                   what a tenant's rent is multiplied by now (1 for anybody nothing has happened to)
//   cardRoll / cardFixed / smallJobEnergy           the repair cards, by grade
//   movedOut(hid, lot, ids)    what a move-out leaves
import * as G from '../game.js';
import * as P from './parts.js';
import * as K from './classes.js';
import * as LV from '../levels.js';
import * as FK from '../folk.js';
import * as SN from '../streetname.js';
import * as HN from './honor.js';
import * as HM from './honormap.js';
import * as SL from './sell.js';
import * as SQ from './squat.js';
import * as OP from './opening.js';
// every open neighborhood's lots (hoods.js), not just the map on screen
const allLots = () => (G.D.world ? G.D.world.lots() : G.D.map.lots);

export let on = false;
let RU = null;
export function setup(rules) {
  if (!rules || !rules.parts || !G.D.game) { on = false; return false; }
  RU = rules; P.setRules(rules, G.D.game.price_div); K.setRules(rules); P.bind(() => G.S, id => G.lot(id)); P.setSeason(() => season()); houseOnly(); on = true;
  HN.setup(rules); if (rules.honor && rules.honor.paper && typeof fetch !== 'undefined') fetch(rules.honor.paper).then(r => r.ok ? r.json() : null).then(HN.setLines).catch(() => null);   // honor (round 5)
  if (rules.honor && typeof fetch !== 'undefined') { HM.setup(rules); fetch('data/honor/buyers.json').then(r => r.ok ? r.json() : null).then(SL.setLines).catch(() => null); SQ.load(); }   // step 3: selling, squatters   // honor on the map (round 5 step 2)
  return true;
}
// cards only a house can get (gutters, an ice dam, a fence, a roof leak): the older roll in game.js, for lots that aren't houses,
// lists the cards with Object.keys, so these are kept out of that list. They're still there by name for everything else
function houseOnly() {
  const all = G.D.game.problems; for (const k of (RU.cards && RU.cards.house_only) || []) if (all[k] && Object.prototype.propertyIsEnumerable.call(all, k)) Object.defineProperty(all, k, { value: all[k], enumerable: false, writable: true, configurable: true });
}
export const allCards = () => Object.getOwnPropertyNames(G.D.game.problems);
export const rules = () => RU;
const S = () => G.S;
export const isHouse = id => { const l = G.lot(id); return !!(l && l.kind !== 'shop' && l.type !== 'business' && l.kind !== 'land'); };
export const rec = id => { const s = S(); return s && s.fix && s.fix.houses ? s.fix.houses[id] || null : null; };
const house = id => P.house(S(), G.lot(id));
export const partName = k => (RU.parts[k] || {}).name || k;
export const partLow = k => partName(k).toLowerCase();
export const an = g => (/^[AFS]/.test(g) ? 'an' : 'a');
const addr = id => G.lot(id).address;
const money = n => G.fmtMoney(n);

// ---------------------------------------------------------------- the save
export function ensure() {
  if (S()) SN.renameSave(S());                     // Elm Street is Dogwood Street now: an old save's texts and papers get the new name, once
  if (!on || !S()) return;
  const s = S(); P.ensure(s, allLots()); K.learn(s);
  for (const id in s.fix.houses) { const h = s.fix.houses[id]; h.redo = h.redo || {}; }
  for (const t in s.tenants) sig(t);
  HN.ensure();                                     // honor: every street you own on gets a step (an old save starts at 0 or better)
  SL.ensureSold();                                 // a house you sold that an old save has for sale at its old price
  OP.ensure();                                     // honor step 4: a new game gets the opening; Roni's and Dot's stories start when you own their houses
}
// what a sitting tenant signed for, as a share of the map's rent: set the first time they're seen in a house you own
function sig(t) {
  const st = S().tenants[t]; if (!st || !st.house || !G.owned(st.house) || !isHouse(st.house)) return null;
  if (st.fk0 == null || st.fkHouse !== st.house) { const f = factor(st.house); st.fk0 = st.fk = f; st.fkDay = S().day; st.fkHouse = st.house; st.fkG = gradesOf(st.house); }
  return st;
}
// a house's rent now, as a share of what the map says it rents for (1 = untouched)
export function factor(id) { const l = G.lot(id), h = rec(id) || P.peek(S(), l); return P.rent(l, h) / P.mapRent(l); }
export function rentK(t) {
  if (!on) return 1; const st = sig(t); if (!st) return 1;
  const W = RU.switches, now = factor(st.house);
  const k = !W.rent_waits_for_lease ? now : (now > st.fk ? st.fk + (W.rent_now_share || 0) * (now - st.fk) : st.fk);
  return k / st.fk0;
}
// a lease renewed (or a season gone by for somebody with no lease): the rent they pay catches up with the house
// (the paper says what it was and why: the parts that are better or worse than when they signed, Fern)
export function renewed(ids, news) {
  if (!on) return; for (const t of ids) { const st = sig(t); if (!st) continue; const was = G.rentOf(t), why = rentWhy(st, factor(st.house) > st.fk); st.fk = factor(st.house); st.fkDay = S().day; st.fkG = gradesOf(st.house); const now = G.rentOf(t);
    if (news && Math.abs(now - was) >= 1) news.push({ t: now > was ? 'good' : 'rent', text: `${G.cast(t).name}'s rent at ${addr(st.house)} went from ${money(was)} to ${money(now)} a week. ${why}` }); }
}
const gradesOf = id => { const h = rec(id); return h ? P.grades(h) : {}; };
function rentWhy(st, up) {
  const id = st.house, h = rec(id), now = gradesOf(id), then = st.fkG || Object.fromEntries(Object.keys((h && h.top) || {}).map(k => [k, P.gradeOf(h.top[k])]));      // (an old save doesn't know what it was: what the last work there got)
  const L = Object.keys(now).filter(k => then[k] && (up ? P.gi(now[k]) > P.gi(then[k]) : P.gi(now[k]) < P.gi(then[k])));
  if (!L.length) return `Rent follows the house and the street, and ${up ? "they're better" : "they've slipped"} since the last time.`;
  const w = L.slice(0, 3).map(partLow); if (L.length > 3) w.splice(2, 1, 'more');
  const say = w.length < 2 ? w[0] : w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1];
  return up ? `The house is better: ${say}.` : `The house has worn down: ${say}.`;
}
// the asking rent for a new tenant: the house as it is today
export function rentFor(id, bare) { const l = G.lot(id); return P.rent(l, rec(id) || P.peek(S(), l)) + (bare ? 0 : G.EXTRA.asks(id)); }      // (bare: without the extras)
export function valueOf(id) { const l = G.lot(id); return withPerk(id, P.value(l, rec(id) || P.peek(S(), l))) + G.EXTRA.worth(id); }
const withPerk = (id, v) => { const k = G.PERK.worth(id); return k ? Math.round(v * (1 + k) / 50) * 50 : v; };      // buyers pay for a house's bonus (perks.js, Basil)
export function avgGrade(id) { const l = G.lot(id), h = rec(id) || P.peek(S(), l); return P.gAt(Math.ceil(P.average(l, h) - 0.5)); }
// the old 0..100 condition, for the things that still read it (the worst-house check, the house panel)
export function condition(id) { const l = G.lot(id), h = rec(id); if (!h) return null; const a = P.average(l, h), T = [20, 40, 58, 74, 86, 94, 100], i = Math.floor(a), f = a - i; return Math.round(T[i] + (T[Math.min(6, i + 1)] - T[i]) * f); }

// ---------------------------------------------------------------- one part, for the card
const BUILT = () => new Set((RU.learning && RU.learning.built) || []);
export function meGames(part, holes) { return P.gamesOf(part, 'wallpaper', holes); }
export function meReady(part) { return meGames(part).length > 0; }
// the other choice in a part's either/or (Walls: Paint, beside Wallpaper), once it's built
function altPick(part) { const g = (RU.parts[part].games || []).find(x => Array.isArray(x) && x.includes('wallpaper')); return g ? g.find(x => x !== 'wallpaper') || null : null; }
export function choices(id, part) {
  const l = G.lot(id), h = house(id), s = S(), L = K.learn(s), lv = s.level || 1, deal = LV.has(RU.crews.pete.deal_unlock || 'pete_deal');
  // round 9: Walls is Paint or Wallpaper. A job under way keeps the one it started with; otherwise the card shows Wallpaper, and Paint beside it (out.me.alt)
  const wk = (h.work || {})[part], pk = (wk && wk.pick) || 'wallpaper', nextG = wk && wk.rounds[wk.got.length] && wk.rounds[wk.got.length].game;
  const holes = holesIn(id) && !realHome(id), fz = frozenGames(), all0 = P.gamesOf(part, pk, holes), frozen = all0.filter(g => fz.includes(g)).concat(nextG && P.dropped().includes(nextG) && !all0.includes(nextG) ? [nextG] : []), games = frozen.length ? [] : all0, b = BUILT(), ready = games.length > 0, missing = ready || frozen.length ? [] : P.gamesOf(part, 'wallpaper', false, true).filter(g => !b.has(g));
  const out = { part, holes: part === 'walls' && holes, patch: part === 'walls' && holes && games[0] === RU.parts.walls.patch_first, name: partName(part), grade: P.gradeAt(h, part), by: h.by[part] || null, at: h.at[part] || null, booked: (h.booked || {})[part] || null, work: (h.work || {})[part] || null, redo: h.redo[part] || null, games, missing, crews: {} };
  if (frozen.length) out.frozen = frozen;      // winter: no new fence (batch 4)
  const cur = P.gi(out.grade);
  if (ready) {
    // a part with two games gets the average of the two, so the best you can do is the average of their two bests
    const meFor = (pick, gs) => { const g0 = gs.find(g => g !== RU.parts[part].patch_first) || gs[0], st = K.step(L, g0), nx = K.next(L, g0, lv), q = P.quote(l, h, part, 'me', { pick, holes }), best = P.combine(gs.filter(g => g !== RU.parts[part].patch_first).map(g => K.capAt(g, K.step(L, g))));
      return { pick, first: gs[0], price: q.price, energy: P.energyOf(g0), rounds: q.rounds, best, step: st, next: nx, game: g0, auto: gs.length === 1 ? K.autoDo(L, g0) : null,
        useless: !out.work && P.gi(best) <= cur, risk: P.gi(best) > cur && P.gi(best) - 3 < cur }; };
    out.me = meFor(pk, games);
    const other = !wk && pk === 'wallpaper' ? altPick(part) : null, og = other && P.gamesOf(part, other, holes);
    if (og && og.includes(other) && !og.some(g => fz.includes(g))) out.me.alt = meFor(other, og);
  }
  // no bad surprises: a crew whose best can't beat what's there says so, and one that could make it worse says that
  for (const who of ['bob', 'steve', 'pete']) { const q = P.quote(l, h, part, who, { level: lv, deal }); out.crews[who] = Object.assign(q, { open: who !== 'pete' || LV.has('pete') }, spread(q.odds, cur)); }
  // winter: the crews don't put up a new fence either (Rook 2026-12-22). The whole part waits, the same as it does for you
  if (fz.length && P.gamesOf(part, 'wallpaper', false, true).some(g => fz.includes(g))) { out.frozen = out.frozen || fz.slice(); for (const who in out.crews) Object.assign(out.crews[who], { open: false, frozen: true }); }
  return out;
}
// the best and worst a crew's odds can give, against the grade there now
function spread(odds, cur) { const gs = Object.keys(odds || {}).filter(g => odds[g] > 0).map(P.gi); if (!gs.length) return {}; const top = Math.max(...gs), low = Math.min(...gs); return { top: P.gAt(top), useless: top <= cur, risk: top > cur && low < cur }; }
// the parts of the house a room shows first
export function roomParts(id, kind) {
  const all = P.partsOf(G.lot(id));
  const by = { kitchen: ['kitchen', 'walls', 'floors', 'windows'], bathroom: ['bathroom', 'walls', 'floors'], living: ['walls', 'floors', 'windows', 'heat'], bedroom: ['walls', 'floors', 'windows', 'heat'], hall: ['walls', 'floors', 'wiring'], laundry: ['walls', 'floors', 'wiring'], porch: ['outside', 'yard', 'roof'] };
  return (by[kind] || ['walls', 'floors', 'windows']).filter(k => all.includes(k));
}
export function kindOfRoom(r) {
  const s = (r.id + ' ' + (r.wall || '') + ' ' + (r.floor || '')).toLowerCase();
  if (/bath/.test(s)) return 'bathroom'; if (/kitch|kit\b/.test(s)) return 'kitchen'; if (/bed/.test(s)) return 'bedroom';
  if (/hall|entry|foyer|stair/.test(s)) return 'hall'; if (/laund|util|wash/.test(s)) return 'laundry'; if (/porch/.test(s)) return 'porch'; return 'living';
}

// ---------------------------------------------------------------- crews
export function bookCrew(id, part, who, o = {}) {
  const c = choices(id, part), q = who === 'bob' && o.redo ? { price: c.redo.price } : c.crews[who];
  if (q && q.frozen) return { ok: false, why: 'frozen' };
  if (!q || (who === 'pete' && !q.open)) return { ok: false, why: 'locked' };
  if (c.booked || c.work) return { ok: false, why: 'busy' };
  if (!o.redo && q.useless) return { ok: false, why: 'useless' };
  if (S().cash < q.price) return { ok: false, why: 'cash' };
  // Pete, now and then: he's booked, but he knows somebody (a special crew, same price, always S+). The card asks first
  if (who === 'pete' && !o.noSpecial) { const sp = specialFor(id, part, Math.random()); if (sp) return { ok: false, why: 'special', offer: sp }; }
  G.addCash(-q.price); const h = house(id); if (h.crewBy) delete h.crewBy[part];
  const b = P.book(h, part, who, S().day, Math.random(), Math.random()); if (o.redo) { b.redone = true; delete h.redo[part]; }
  G.did('booked_' + who + '_part', { who, house: id, part });
  const now = b.done <= S().day ? landAll(id) : [];
  G.save(); G.emit('change');
  return { ok: true, price: q.price, done: b.done, landed: now[0] || null };
}
// crews finishing: the part changes, the tenants notice, and Bob's misses get an offer to do it again
function landAll(id, news) {
  const h = rec(id); if (!h) return [];
  const out = P.due(h, S().day);
  for (const r of out) landed(id, r, news);
  return out;
}
function landed(id, r, news) {
  const h = rec(id), who = r.who, crew = who === 'special' ? (h.crewBy || {})[r.part] : null, name = crew ? crewName(crew) : { bob: 'Bob', steve: 'Steve', pete: 'Pete', me: 'You' }[who] || who;
  touched(id, r.part, who, r.after, who === 'me', r.before);
  if (r.worse && who === 'bob' && !r.redone) {
    const q = choices(id, r.part).crews.bob; h.redo[r.part] = { price: Math.max(5, Math.round(q.price * (r.redoK || 0.5) / 5) * 5), day: S().day };
    r.text = `Bob's work on the ${partLow(r.part)} at ${addr(id)} came out worse than before. It's ${an(r.after)} ${r.after}. He's sorry, and he'll do it again for ${money(h.redo[r.part].price)}.`;
  } else r.text = `${name} finished the ${partLow(r.part)} at ${addr(id)}. It's ${an(r.after)} ${r.after} now.`;
  if (news) news.push({ t: r.worse ? 'bad' : 'fix', text: r.text });
  LV.addXP(who === 'me' ? 14 : 8, 'fixes');
  return r;
}
// the tenants remember it for good: what was done, the grade, and whether it was you. Hearts by the grade (one more if it was you).
// Work that left the part worse than it was never earns a heart, by hand or not (Rook: a C over a B gave Roni one for turning up)
export function heartsFrom(grade, byHand, before) { const worse = before != null && P.gi(grade) < P.gi(before), n = P.heartsFor(grade, byHand && !worse); return worse ? Math.min(0, n) : n; }
function touched(id, part, who, grade, byHand, before) {
  G.PERK.done(id, part);                           // something was under there (Basil)
  HN.work(id, before, grade);                      // honor: work on the street
  const n = heartsFrom(grade, byHand, before);
  for (const t of G.tenantsIn(id)) {
    const st = S().tenants[t]; if (!st) continue;
    st.fixMem = (st.fixMem || []).slice(-19); st.fixMem.push([part, who, grade, S().day]);
    if (n) G.addPts(t, n * 20);
  }
  G.remember('fixed_part', { house: id, part, who, grade });
}

// ---------------------------------------------------------------- the special crews (Kelly's originals, word for word)
const luluDone = () => { const g = (S().legends || {}).gone; return !!(g && g.lulu != null); };
export function crewName(crew) { const C = RU.special_crews[crew] || {}; return crew === 'dremo' && RU.switches.lulu_with_dremo && luluDone() ? C.with_lulu || C.name : C.name || crew; }
export function crewLine(crew, part) { return ((RU.special_crews[crew] || {}).lines || {})[part] || null; }
// when you book Pete: one time in ten, never more than once a week, a special crew for a part one of them does
export function specialFor(id, part, r) {
  const crew = (RU.parts[part] || {}).special; if (!crew || !RU.special_crews[crew]) return null;
  if (crew === 'dremo' && part === 'bathroom' && FK.cleanLot(id)) return null;          // no bathroom jokes at the Baileys'
  if (!P.special(S(), part, S().day, r)) return null;
  return { crew, name: crewName(crew), line: crewLine(crew, part), price: choices(id, part).crews.pete.price, part };
}
// yes to the special crew: same price as Pete, always S+, and the job's done today
export function bookSpecial(id, part, offer) {
  const c = choices(id, part); if (c.booked || c.work) return { ok: false, why: 'busy' };
  if (S().cash < offer.price) return { ok: false, why: 'cash' };
  G.addCash(-offer.price); const h = house(id); h.crewBy = h.crewBy || {}; h.crewBy[part] = offer.crew;
  const b = P.book(h, part, 'special', S().day, 0, 0); b.crew = offer.crew;
  G.did('booked_special_part', { who: offer.crew, house: id, part });
  const now = landAll(id); G.save(); G.emit('change');
  return { ok: true, price: offer.price, done: b.done, landed: now[0] || null };
}

// ---------------------------------------------------------------- doing it yourself
export function diyBegin(id, part, o = {}) {
  const c = choices(id, part); if (!c.me) return { ok: false, why: 'not ready' };
  const h = house(id), alt = o.pick && c.me.alt && c.me.alt.pick === o.pick ? c.me.alt : null, price = alt ? alt.price : c.me.price;      // o.pick 'paint': Paint instead of Wallpaper
  if (!c.work) { if (c.booked) return { ok: false, why: 'busy' }; if (S().cash < price) return { ok: false, why: 'cash' }; G.addCash(-price); const w0 = P.diyStart(h, G.lot(id), part, alt ? alt.pick : c.me.pick, part === 'walls' && holesIn(id) && !realHome(id)); w0.paid = price; if (o.paperOnly && part === 'walls') w0.paperOnly = 1; }
  const nx = P.diyNext(h, part, S().day); if (!nx) return { ok: false, why: 'done' }; if (nx.wait) return { ok: false, why: 'dry' };
  const w = h.work[part];
  return { ok: true, game: nx.game, round: w.got.length + 1, of: w.rounds.length, energy: P.energyOf(nx.game), step: K.step(K.learn(S()), nx.game), kit: kitIndex(nx.game) };
}
// quit on the start card of the first round (or it broke): the materials go back, nothing was started
export function diyCancel(id, part) { const h = rec(id), w = h && h.work && h.work[part]; if (!w || w.got.length) return false; G.addCash(w.paid || 0); delete h.work[part]; G.save(); return true; }
export function kitIndex(game) { const f = K.familyOf(game), s = K.fam(K.learn(S()), f); return { borrowed: 0, own: 1, good: 2 }[s.kit] || 0; }
// a round played: its grade by the round rule (S+ only at 99+ with no mistakes). Returns what happened to the part
export function diyRoundDone(id, part, game, q, mistakes, o = {}) {
  const h = house(id), L = K.learn(S()), st = K.step(L, game), g = o.auto || K.gradeOfRound(game, st, q, mistakes);
  K.jobDone(L, game, g, st);
  const w = h.work && h.work[part], po = !!(w && w.paperOnly), was = { p: h.p[part], top: h.top[part], by: h.by[part], at: h.at[part], cb: (h.crewBy || {})[part] };
  const res = P.diyRound(h, part, g, S().day); if (!res) return null;
  res.round = g;
  if (res.done && h.crewBy && !(po && P.gi(res.after) <= P.gi(res.before))) delete h.crewBy[part];
  // "Just new paper": the wall grade stays as it was unless the round beats it, and nobody's hearts change for it
  if (res.done && po) { res.paperOnly = true; if (P.gi(res.after) <= P.gi(res.before)) { h.p[part] = was.p; h.top[part] = was.top; if (was.by == null) delete h.by[part]; else h.by[part] = was.by; if (was.at == null) delete h.at[part]; else h.at[part] = was.at; res.kept = true; res.after = res.before; res.worse = false; }
    LV.addXP(14, 'fixes'); G.remember('fixed_part', { house: id, part, who: 'me', grade: res.after }); G.save(); G.emit('change'); return res; }
  if (res.done) { touched(id, part, 'me', res.after, true, res.before); LV.addXP(14, 'fixes'); G.did('fixed_part_me', { house: id, part, grade: res.after }); }
  else LV.addXP(4, 'fixes');
  G.save(); G.emit('change');
  return res;
}
// the floor you laid yourself stays down (Lay a Floor, and later Tile): S.fix[lot][room].floor, read by the house view (ui_fix.js afterPlan)
export function floorUp(id, room, frame) { const s = S(); s.fix[id] = s.fix[id] || {}; s.fix[id][room] = Object.assign({}, s.fix[id][room], { floor: frame }); G.save(); }
// the room changes for good: the paper you put up (Sawyer's S.fix[lot][room] = { wall })
// crew: who put it up when it wasn't you (Dremo's fresh colour is 'dremo'); paper or a colour you put up yourself has none, and
// that one is yours: Dremo never paints over it. Old saves have no crew on anything, so every wall in them counts as yours
export function paperUp(id, room, frame, crew = null) { const s = S(); s.fix[id] = s.fix[id] || {}; const r = Object.assign({}, s.fix[id][room], { wall: frame }); if (crew) r.crew = crew; else delete r.crew; s.fix[id][room] = r; G.save(); }

// ---------------------------------------------------------------- repair cards (game.js problems), by grade
const CARD = () => RU.cards;
export const partOfProblem = type => (CARD().problem_parts || {})[type] || null;
export const smallJobEnergy = () => CARD().small_job_energy_by_hand;
// today's roll for a house with nothing open: a type, or null. Worn parts break more often, and so their cards come up more
export function cardRoll(id, r1, r2, mult) {
  const l = G.lot(id), h = house(id); if (r1 >= P.cardChance(l, h, mult)) return null;
  const skip = new Set(CARD().random_skip || []), types = allCards().filter(k => !skip.has(k) && partOfProblem(k) && h.p[partOfProblem(k)] != null && inSeason(k) && cardOpen(k, id));
  if (!types.length) return null;
  const sh = P.shares(l), GK = CARD().grade_k, w = types.map(k => { const p = partOfProblem(k), n = types.filter(x => partOfProblem(x) === p).length; return [k, sh[p] * GK[P.gradeAt(h, p)] / n]; });
  let t = r2 * w.reduce((a, b) => a + b[1], 0), got = w[w.length - 1][0]; for (const [k, v] of w) { t -= v; if (t <= 0) { got = k; break; } } return G.PERK.skip(id, got) ? null : G.RULES.roll(id, got);      // (a house's bonus or a house rule can keep it away, Basil)
}
// thirteen (Kip): a newer card waits for its level (cards.new_kinds), never comes to Phil's (never_phil), roaches and mice never to a real home or a
// clean house (not_clean_houses), and the garage door and the chimney only where the house's picture has one (outside_needs / outside_has)
export function cardOpen(type, id) {
  const C = CARD(), nk = C.new_kinds || {}, lv = LV.level();
  for (const l in nk) if (lv < +l && nk[l].includes(type)) return false;
  const rk = G.tenantsIn(id).map(t => G.realOf(t)).find(Boolean) || null;
  if (rk === 'phil' && (C.never_phil || []).includes(type)) return false;
  if ((C.not_clean_houses || []).includes(type) && (rk || FK.cleanLot(id))) return false;
  const need = (C.outside_needs || {})[type]; if (need && !((C.outside_has || {})[need] || []).includes(id)) return false;
  return true;
}
// batch 4: some cards only come in one season (an ice dam in winter), some never in one (no fence comes down in winter)
const season = () => (G.seasonNow ? G.seasonNow() : null);
export function inSeason(type) { const q = (CARD().season || {})[type]; if (!q) return true; const s = season(); return !(q.only && !q.only.includes(s)) && !(q.never && q.never.includes(s)); }
// winter: no new fence (fix_rules.json "winter"). The games a part can't have today
export const frozenGames = () => season() === 'winter' ? ((RU.winter || {}).no_games || []) : [];
export const noTomato = () => season() === 'winter' && !!(RU.winter || {}).no_tomato;
// the repair cards you can play (batch 4): one short step of a game. A C or better fixes it, as a fix by you
export const smallOf = type => { const s = (CARD().small || {})[type]; return s && typeof s === 'object' && BUILT().has(s.game) && !frozenGames().includes(s.game) ? s : null; };
export function smallDone(p, q, mistakes) {
  const s = (CARD().small || {})[p.type]; if (!s) return null;
  const L = K.learn(S()), st = K.step(L, s.game), g = K.gradeOfRound(s.game, st, q, mistakes); K.jobDone(L, s.game, g, st);
  const ok = P.gi(g) >= Math.min(P.gi(CARD().small.fixed_at || 'C'), P.gi(K.capAt(s.game, st)));      // a C, or the best you can do yet (Shingles starts at D)
  if (ok) G.fix(p, 'diy', { paid: true });
  else { LV.addXP(3, 'fixes'); G.did('small_job_short', { house: p.house, type: p.type, grade: g }); G.save(); G.emit('change'); }
  return { grade: g, ok, game: s.game };
}
// fixed well (you, Steve, Pete) takes off some of that part's wear; Bob's patch doesn't
export function cardFixed(p, good) { if (!on) return; const h = rec(p.house), part = partOfProblem(p.type); if (h && part && h.p[part] != null) P.cardDone(h, part, !!good); if (good) HN.fixed(p.house); }

// ---------------------------------------------------------------- the morning
// o: { wearAt(lotId) -> the household's wear (0 = none), first }
export function daily(d, news, o = {}) {
  if (!on) return; ensure(); const s = S();
  for (const id of s.owned) { if (!isHouse(id)) continue; landAll(id, news); }
  if (o.first) return;
  for (const id of s.owned) {
    if (!isHouse(id)) continue; const l = G.lot(id), h = house(id), lived = G.tenantsIn(id).length > 0;
    P.wear(h, l, 1, { lived, mult: lived ? o.wearAt(id) : null, keep: G.MONEY.tidy(l.street) ? 'yard' : null, keep2: G.PERK.on(id, 'hardwood') ? 'floors' : null, slow: G.PERK.on(id, 'bones') || 1 });      // (Estelle's street: the yard doesn't slide, Fern)
  }
  // a repair left at its worst: every week it takes the part down a grade (all the way to F) and the tenants a heart
  for (const p of s.problems) {
    if (!G.owned(p.house) || p.fixAt || (p.stage || 1) < 3 || !isHouse(p.house)) continue;
    const part = partOfProblem(p.type), h = rec(p.house); if (!part || !h || h.p[part] == null) continue;
    const r = P.cardTick(h, { part, day: p.opened }, d); if (!r) continue;
    for (const t of G.tenantsIn(p.house)) G.addPts(t, Math.round(-20 * (r.hearts || 0) * (G.PERK.on(p.house, 'walls') || 1)));
    news.push({ t: 'bad', text: `The ${String(G.D.game.problems[p.type].title).toLowerCase()} at ${addr(p.house)} has been left too long. The ${partLow(part)} is down to ${an(r.grade)} ${r.grade}.` });
  }
  // somebody with no lease (the people who came with the houses): the rent catches up with the house once a season
  const season = RU.wear.season_days || 28;
  for (const t in s.tenants) { const st = sig(t); if (!st) continue; const td = G.tdef(t), hh = td && td.household && s.hh && s.hh[td.household]; if (hh && hh.until < 900000) continue; if (d - (st.fkDay || 0) >= season) renewed([t], news); }
  P.streetTick(s, allLots(), d);
  lockDaily(d, news);
  HN.daily(d, news);                               // honor: warnings, street steps, who waits to apply
  HM.morning(d);                                   // and the street props that come and go with them
  SL.daily(d, news);                               // selling: offers come in
  SQ.daily(d, news);                               // squatters: one moves in, or goes
  OP.daily(d);                                     // the opening: Grandma covers you if you're short for Roni's and Dot's houses
}

// ---------------------------------------------------------------- holes in the walls (round 4, batch 2)
// Only holes you could see count: the house view tells us about every hole in the wall of an owned house when you look inside
// (markHoles). Once Patch the Wall is built, doing the walls yourself starts with a short Patch round; a crew patches as part of
// the job. The walls done by anybody: the holes are gone for good (parts.js applyWork clears the flag, and the house view stops
// drawing them)
export const holesIn = id => { const h = rec(id); return !!(h && h.holes && Object.keys(h.holes).length); };
export const patchedAt = id => { const h = rec(id); return h && h.patched != null ? h.patched : null; };
export function markHoles(id, rooms) {
  if (!on || !G.owned(id) || !isHouse(id) || realHome(id)) return false;
  const h = house(id);
  const was = holesIn(id); h.holes = {}; for (const r of rooms) h.holes[r] = (h.holes[r] || 0) + 1;
  if (!Object.keys(h.holes).length) delete h.holes;
  return holesIn(id) !== was;
}

// ---------------------------------------------------------------- locked out (The Key Ring, round 4 batch 2)
// Some mornings a tenant is locked out of one of your houses, for that day. The paper says so, and so do the house panel and the
// Fix it up card, with what leaving it costs. Me: a round of The Key Ring (a small job). Bob: always gets them in. Left: they get
// in on their own that night, a heart down. Never at the real five's homes, never a child, never somebody we can't draw on the porch
const LO = () => RU.lockout;
let drawable = () => false, homeOk = () => true;
export function setDrawable(f, home) { drawable = f || (() => false); homeOk = home || (() => true); }
export const lockoutOf = id => { const h = rec(id); return h && h.lockout && !h.lockout.done && h.lockout.day === S().day ? h.lockout : null; };
export const lockouts = () => { const s = S(); return s && s.owned ? s.owned.filter(id => isHouse(id) && lockoutOf(id)) : []; };
export function lockedOutWho(id) { const lk = lockoutOf(id); return lk ? lk.who : null; }
// would leaving somebody out today cost a heart tonight? One a week at the most, everybody together (left_every_days, Fern)
export const lockCosts = (d = S().day + 1) => { const at = (S().fix || {}).lockAt; return !!LO().left_hearts && (at == null || d < at || d - at >= (LO().left_every_days || 0)); };
export const lockLine = () => `Waiting on the porch. Leave it and they'll get in on their own tonight${lockCosts() ? ', a heart down' : ''}.`;
function lockCandidates(id) {
  if (realHome(id)) return [];
  const L = G.tenantsIn(id).filter(t => !G.cast(t).child && !/^lg_/.test(t) && !G.realOf(t));
  if (S().day <= LO().first_days) return L.filter(drawable);                       // the first days: just the ones with their own drawings
  return homeOk(id) && !FK.cleanLot(id) ? L.filter(t => !FK.isMinor(t)) : [];    // after that any grown-up, but never where there are kids (Tansy)
}
// after the first days: one a week in the whole game, and nobody twice in four weeks (S.fix.lock = { at: day, who: { id: day } })
const lockMem = () => { const f = S().fix || (S().fix = {}); return f.lock || (f.lock = { who: {} }); };
const lockRested = (t, d) => { const at = lockMem().who[t]; return at == null || d - at >= LO().same_days; };
// each morning: yesterday's left alone settles, then maybe a new one
function lockDaily(d, news) {
  const L = LO(), s = S(); if (!L) return;
  for (const id of s.owned) { const h = rec(id); if (!h || !h.lockout) continue; const lk = h.lockout; delete h.lockout;
    if (lk.done || lk.day >= d || !G.tenantsIn(id).includes(lk.who)) continue;
    const cost = lockCosts(d); if (cost) { G.addPts(lk.who, 20 * L.left_hearts); s.fix.lockAt = d; }
    news.push({ t: cost ? 'bad' : 'rent', text: `${G.cast(lk.who).name} got back into ${addr(id)} on their own last night.${cost ? " They'd have liked a hand." : ''}` }); }
  if (Math.random() >= 1 - Math.pow(1 - L.daily, s.owned.length)) return;
  const M = lockMem(), first = d <= L.first_days, able = id => first ? lockCandidates(id) : lockCandidates(id).filter(t => lockRested(t, d));
  if (!first && M.at != null && d - M.at < L.every_days) return;
  const ids = s.owned.filter(id => isHouse(id) && able(id).length);
  if (!ids.length) return;
  const id = ids[Math.floor(Math.random() * ids.length)], c = able(id), who = c[Math.floor(Math.random() * c.length)];
  house(id).lockout = { day: d, who }; M.at = d; M.who[who] = d; for (const t in M.who) if (d - M.who[t] >= L.same_days) delete M.who[t];
  news.push({ t: 'warn', text: `${G.cast(who).name} is locked out of ${addr(id)} and waiting on the porch. Leave it and they'll get in on their own tonight${lockCosts() ? ', a heart down' : ''}.` });
}
// for the tests: a lockout now
export function lockNow(id, who) { const c = lockCandidates(id); who = who || c[0]; if (!who) return null; house(id).lockout = { day: S().day, who }; G.save(); return house(id).lockout; }
export function lockBob(id) {
  const lk = lockoutOf(id), L = LO(); if (!lk) return { ok: false, why: 'gone' };
  if (S().cash < L.bob_price) return { ok: false, why: 'cash' };
  G.addCash(-L.bob_price); lk.done = 'bob'; G.did('lockout_bob', { house: id, who: lk.who }); G.save(); G.emit('change');
  return { ok: true, who: lk.who, price: L.bob_price };
}
// a round of The Key Ring finished with q, mistakes: the grade by the round rule, practice for the Wood family, and the tenant's heart
export function lockDone(id, q, mistakes) {
  const lk = lockoutOf(id); if (!lk) return null;
  const L = K.learn(S()), st = K.step(L, 'keys'), g = K.gradeOfRound('keys', st, q, mistakes), n = (LO().hearts || {})[g] || 0;
  K.jobDone(L, 'keys', g, st); lk.done = 'me'; lk.grade = g;
  if (n) G.addPts(lk.who, 20 * n);
  LV.addXP(8, 'fixes'); G.did('lockout_me', { house: id, who: lk.who, grade: g }); G.save(); G.emit('change');
  return { grade: g, hearts: n, who: lk.who };
}

// ---------------------------------------------------------------- days that just happen (round 9, Kip): Holiday Lights, Snow Day, Moving Day
// Not repairs. Some mornings one of them comes up at one house, for that day only; Moving Day comes up when somebody you've just
// picked moves in. At most one a day, never before Level 2, a new kind only once the last new one has had a few days, and never
// on a day with a big story, a squatter, a lockout or a move-out. Saying no (or just leaving it) costs nothing and never comes
// back as a nag. Every grade is open from the first try (the frame's "day" kind); the game gets harder the more you've played it.
// Rewards (fix_rules.json "days"): hearts first, a little cash on Moving Day only, never more than a day's rent from that house.
// S.fix.days = { today: { day, kind, house, who, done }, seen: { kind: first day offered }, snowy: snowy mornings since the last
//   Snow Day, lights: { house: year done }, lit: { house: year } }
const DY = () => (RU && RU.days) || null;   // Fix It Up off (no rules): no days
const DST = () => { const s = S(); s.fix = s.fix || {}; return s.fix.days = s.fix.days || { today: null, seen: {}, snowy: 0, lights: {}, lit: {} }; };
const yearNow = () => Math.floor((Math.max(1, S().day) - 1) / 112) + 1;
const seasonDayNow = () => ((Math.max(1, S().day) - 1) % 28) + 1;
export const DAY_KINDS = ['lights', 'snow', 'moving'];
// today's offer at this house, if there is one and it's still open (Snow Day closes when they leave for work)
export function dayOf(id) {
  const D0 = DY(); if (!on || !D0) return null; const t = DST().today, s = S();
  if (!t || t.day !== s.day || t.house !== id || t.done || !G.owned(id)) return null;
  if (t.kind === 'snow' && G.hour() >= (D0.snow.until_hour || 9.5)) return null;
  if (t.kind === 'moving' && !G.tenantsIn(id).length) return null;
  return t;
}
export const daysOpen = () => { const s = S(); return s && s.owned ? s.owned.filter(id => dayOf(id)) : []; };
// why there's no offer today: a big story, a squatter, a lockout or a move-out (and the Level, and one a day)
export function dayBlocked(d) {
  const D0 = DY(), s = S(); if (!on || !D0) return 'off';
  if ((s.level || 1) < (D0.from_level || 2)) return 'level';
  const t = DST().today; if (t && t.day === d) return 'one a day';
  if (s.owned.some(id => { const h = rec(id); return h && h.lockout && h.lockout.day === d; })) return 'lockout';
  if (SQ.active && SQ.active()) return 'squatter';
  if (s.did && s.did.moved_out === d) return 'move-out';
  if (Object.values(s.hh || {}).some(i => i && i.ending && i.until === d)) return 'story';
  const wk = ((G.D.week1 || {}).days || []).find(x => x.day === d); if (wk && (wk.events || []).length) return 'story';
  const dyn = (s.msgs && s.msgs.dyn) || {}; if (((s.msgs && s.msgs.queue) || []).some(q => q.day === d && dyn[q.id] && dyn[q.id].story)) return 'story';
  return null;
}
// one new kind at a time: a kind nobody's been offered yet waits till the newest one has had its days
function kindOk(kind, d) { const seen = DST().seen; if (seen[kind] != null) return true; const last = Math.max(-999, ...Object.values(seen)); return d - last >= (DY().new_kind_gap_days || 3); }
const peopleAt = id => G.tenantsIn(id).filter(t => !/^lg_/.test(t) || G.realOf(t));
function offer(d, kind, id, who) { const st = DST(); st.today = { day: d, kind, house: id, who: who || null, done: null }; if (st.seen[kind] == null) st.seen[kind] = d; return st.today; }
// each morning, after everything else has had its say (game.js calls this last): Holiday Lights or Snow Day, maybe
export function dayOffers(d, news) {
  const D0 = DY(); if (!on || !D0) return null; const s = S(), st = DST(), snowy = G.seasonNow() === 'winter' && G.weatherToday() === 'snow';
  if (snowy) st.snowy = (st.snowy || 0) + 1;
  if (dayBlocked(d)) return null;
  const houses = s.owned.filter(id => isHouse(id) && peopleAt(id).length), r = () => Math.random(), any = L => L[Math.floor(r() * L.length)];
  // Snow Day: a snowy winter morning, not more than every third one, never at Phil's
  if (snowy && st.snowy >= (D0.snow.every_snowy || 3) && kindOk('snow', d) && r() < D0.snow.chance) {
    const L = houses.filter(id => !shownNobody(id)); if (L.length) { const id = any(L); st.snowy = 0; offer(d, 'snow', id);
      news.push({ t: 'warn', text: D0.news.snow.replace('{addr}', addr(id)) }); return st.today; }
  }
  // Holiday Lights: the first eleven days of winter, once a house each winter
  if (G.seasonNow() === 'winter' && seasonDayNow() <= (D0.lights.last_day || 11) && kindOk('lights', d) && r() < D0.lights.chance) {
    const y = yearNow(), L = houses.filter(id => st.lights[id] !== y && !shownNobody(id)); if (L.length) { const id = any(L); offer(d, 'lights', id);
      news.push({ t: 'good', text: D0.news.lights.replace('{addr}', addr(id)) }); return st.today; }
  }
  return null;
}
const realKeyOf = id => { for (const t of G.tenantsIn(id)) { const k = G.realOf(t); if (k) return k; } return null; };
// Lights and Snow end with whoever lives there coming out: never at Phil's, and not where nobody could be shown (Hannah's,
// Alexis's, Pablo's: nothing made up about them). The Baileys' is Dez
const shownNobody = id => { const k = realKeyOf(id); return !!k && k !== 'baileys'; };
// somebody you just picked is moving in (newcomers.js pick): now and then, Moving Day. Move-ins only (Haul the Couch keeps the
// move-outs). Never Dot, Gerald, Roni, Lonnie, Feather, Hannah, Alexis or Pablo, never Phil; the Baileys' can have it, Dez only
export function movingOffer(id, hh) {
  const D0 = DY(), s = S(); if (!on || !D0 || !hh || !G.owned(id) || !isHouse(id) || dayBlocked(s.day) || !kindOk('moving', s.day)) return null;
  const ids = (hh.people || []).map(p => p.id), real = ids.map(t => G.realOf(t)).find(Boolean) || null;
  if (ids.some(t => (D0.moving.never || []).includes(String(t).replace(/^lg_/, '')))) return null;
  if (real && real !== 'baileys') return null;
  const who = real === 'baileys' ? (ids.find(t => /dez/i.test(String(t) + ' ' + ((G.cast(t) || {}).name || ''))) ? 'dez' : null) : 'neighbor';
  if (!who || Math.random() >= D0.moving.chance) return null;
  return offer(s.day, 'moving', id, who);
}
// no: nothing lost, and it doesn't come back
export function dayNo(id) { const t = dayOf(id); if (!t) return false; t.done = 'no'; G.save(); G.emit('change'); return true; }
// what a day's rent from this house is: never more than that in cash
export const dayRent = id => G.tenantsIn(id).reduce((a, t) => a + (G.rentOf(t) || 0), 0) / 7;
const band = g => P.gi(g) >= P.gi('A') ? 'A' : P.gi(g) >= P.gi('B') ? 'B' : P.gi(g) >= P.gi('C') ? 'C' : 'F';
// played: R from the frame (its grade is already the day's: no kit, nothing capped)
export function dayDone(id, R) {
  // the offer itself, not dayOf: a Snow Day started before work time still counts after the shoveling has moved the clock on
  const D0 = DY(), s = S(), t = on && D0 ? DST().today : null; if (!t || t.day !== s.day || t.house !== id || t.done || !R || !R.grade) return null; const g = R.grade, b = band(g), W = (D0.rewards[t.kind] || {})[b] || {};
  t.done = 'me'; t.grade = g; const out = { kind: t.kind, grade: g, band: b, hearts: 0, street: 0, tip: 0, coffee: 0, lit: false };
  const ppl = G.tenantsIn(id); if (W.hearts) { for (const p of ppl) G.addPts(p, 20 * W.hearts); out.hearts = W.hearts; }
  if (W.street && G.lot(id).street) { const near = s.owned.filter(x => x !== id && isHouse(x) && G.lot(x).street === G.lot(id).street); for (const x of near) for (const p of G.tenantsIn(x)) G.addPts(p, 20 * W.street); out.street = near.length; }
  if (W.tip) { const cap = Math.floor(dayRent(id) * (W.tip_rent_share || 1) / 5) * 5; out.tip = Math.max(0, Math.min(W.tip, cap)); if (out.tip) G.addCash(out.tip); }
  if (W.coffee) { out.coffee = Math.min(1, W.coffee); G.spendEnergy(-out.coffee); }
  if (t.kind === 'lights') { DST().lights[id] = yearNow(); if (W.lit) { DST().lit[id] = yearNow(); out.lit = true; } }
  LV.addXP(D0.xp || 6, 'fixes'); G.did('day_' + t.kind, { house: id, grade: g });
  G.save(); G.emit('change'); return out;
}
// the map: houses whose lights got an A or better stay lit for the rest of that winter
export const litOn = id => { if (!on || !S() || G.seasonNow() !== 'winter') return false; const L = ((S().fix || {}).days || {}).lit || {}; return L[id] === yearNow() && (G.owned(id) || (S().home || {}).lot === id); };
export const litHome = id => { const st = DST(); st.lights[id] = st.lit[id] = yearNow(); };      // your own place (js/homes.js)
// for the tests: an offer now
export function dayNow(kind, id, who) { const s = S(); return offer(s.day, kind, id, who || (kind === 'moving' ? 'neighbor' : null)); }

// ---------------------------------------------------------------- move-outs
export function movedOut(hid, id, ids, why, news) {
  if (!on || !G.owned(id) || !isHouse(id)) return null;
  const h = house(id), l = G.lot(id), hearts = Math.min(...ids.map(t => G.hearts(t)).concat([5]));
  HN.left(ids, why, hearts);                       // honor: how they left
  const r = P.moveOut(h, l, { hearts: why === 'unhappy' ? Math.min(1, hearts) : hearts });
  { const k = G.RULES.clean(id, ids[0]); if (k < 1) r.cleaning = Math.round(r.cleaning * k); }      // (they asked before hanging pictures: fewer holes, Basil)
  r.cleaning = Math.min(r.cleaning, Math.max(0, Math.floor(S().cash))); if (r.cleaning) G.addCash(-r.cleaning);      // (it never takes you under zero)
  let text = r.cleaning ? `Cleaning up after ${G.names(ids)} at ${addr(id)}: ${money(r.cleaning)}.` : `You cleaned up after ${G.names(ids)} at ${addr(id)} yourself.`;
  if (r.drops.length) text += ` They left the ${[...new Set(r.drops)].map(partLow).join(' and the ')} worse than they found ${r.drops.length > 1 ? 'them' : 'it'}.`;
  if (r.touchedUp) text += ' They touched up the place before they went.';
  if (r.holes && !realHome(id)) { h.newHoles = (h.newHoles || []).concat([{ room: null }]); text += ' There are holes in a wall.'; }
  if (r.couch && !h.haul) { h.haul = { day: S().day, thing: ['couch', 'couch', 'piano', 'fridge', 'tub'][Math.floor(Math.random() * 5)] }; text += ` They left ${THING[h.haul.thing]} behind.`; }
  if (news) news.push({ t: r.drops.length ? 'bad' : 'rent', text });
  return r;
}

// ---------------------------------------------------------------- Haul the Couch: what a move-out left behind
export const THING = { couch: 'a couch', piano: 'a piano', fridge: 'a fridge', tub: 'a bathtub' };
const HAUL = () => RU.moveout.haul;
export const haulOf = id => { const h = rec(id); return h && h.haul ? h.haul : null; };
export function haulBob(id) {
  const h = rec(id); if (!h || !h.haul) return { ok: false }; const p = HAUL().bob_price; if (S().cash < p) return { ok: false, why: 'cash' };
  G.addCash(-p); delete h.haul; G.save(); G.emit('change'); return { ok: true, price: p };
}
// you hauled it: an undented one sells at Lolly's, dents add to the bill
export function haulDone(id, game, q, mistakes) {
  const h = rec(id); if (!h || !h.haul) return null; const L = K.learn(S()), st = K.step(L, game), g = K.gradeOfRound(game, st, q, mistakes);
  K.jobDone(L, game, g, st); const money = HAUL().sell[g] || 0; G.addCash(money); const thing = h.haul.thing; delete h.haul;
  LV.addXP(6, 'fixes'); G.save(); G.emit('change'); return { grade: g, money, thing };
}

// ---------------------------------------------------------------- night classes (the 1889 Building) and tools (Okoro Hardware)
export function classes() {
  const s = S(), L = K.learn(s), lv = s.level || 1, out = [];
  for (const f in K.families()) {
    const F0 = K.families()[f], st = K.fam(L, f), basic = K.classOpen(L, f, lv, false), adv = K.classOpen(L, f, lv, true);
    const jobs = K.jobsIn(f).filter(j => BUILT().has(j)); if (!jobs.length) continue;      // never sell a class for games that aren't in yet
    out.push({ f, name: F0.name, teacher: F0.teacher, level: F0.class_level, st, basic, adv, tonight: L.night === s.day, cur: L.cur, jobs: jobs.map(j => K.job(j).name) });
  }
  return out;
}
// one evening of a class: the price on the first evening, energy every evening, one evening a night
export function classGo(f, adv) {
  const s = S(), L = K.learn(s), lv = s.level || 1, o = K.classOpen(L, f, lv, adv); if (!o.ok) return o;
  if (L.night === s.day) return { ok: false, why: 'tonight' };
  const first = K.fam(L, f)[adv ? 'adv' : 'cls'] === 0;
  if (first && s.cash < o.price) return { ok: false, why: 'cash' };
  if (s.energy < o.energy) return { ok: false, why: 'energy' };
  const r = K.classEvening(L, f, lv, adv); if (!r.ok) return r;
  if (r.pay) G.addCash(-r.pay); G.spendEnergy(r.energy); L.night = s.day; LV.addXP(r.done ? 20 : 6, 'fixes');
  G.did('fix_class', { f, adv: !!adv, done: r.done }); G.save(); G.emit('change'); return r;
}
export const familyBuilt = f => K.jobsIn(f).some(j => BUILT().has(j));
export function kits() { const L = K.learn(S()); return Object.keys(K.families()).filter(familyBuilt).map(f => ({ f, name: K.families()[f].name, kit: K.fam(L, f).kit, own: K.kitPrice(f, 'own'), good: K.kitPrice(f, 'good') })); }
export function kitBuy(f, kit) {
  const L = K.learn(S()), have = K.fam(L, f).kit, p = K.kitPrice(f, kit); if (RU.learning.kits.indexOf(kit) <= RU.learning.kits.indexOf(have)) return { ok: false, why: 'have it' };
  if (S().cash < p) return { ok: false, why: 'cash' }; const r = K.buyKit(L, f, kit); if (!r.ok) return r; G.addCash(-p); G.save(); G.emit('change'); return { ok: true, price: p };
}

// ---------------------------------------------------------------- tenancy: applicants by how the house looks, longer leases from happier people
// a house one of the real five lives in (Phil, the Baileys, Hannah, Alexis, Pablo): it can have a low grade and look a bit worn,
// but never filthy: no trash bags, holes, mold or stains, inside or out (Rook 2026-12-22)
export const realHome = id => !!id && G.tenantsIn(id).some(t => G.realOf(t));
export const FILTH = /trash_bag|hole|mold|stain|p_board|puddle|grime|water_mark/;
export function lookOfLot(id) { return isHouse(id) ? P.look(G.lot(id), rec(id) || null) : null; }
export function appsK(id) { const k = ((RU.tenancy || {}).apps_by_look || {})[lookOfLot(id)]; return (on && k != null ? k : 1) * (on ? HN.appsMult(id) : 1) * (G.PERK.on(id, 'view') || 1); }   // and the street (honor)
export function leaseWeeks(ids, info) {
  if (!on) return info.weeks; const T = RU.tenancy; if (info.weeks0 == null) info.weeks0 = info.weeks;
  const hs = ids.map(t => G.hearts(t)).filter(n => n != null), hearts = hs.length ? Math.round(hs.reduce((a, b) => a + b, 0) / hs.length) : T.start_hearts;
  return info.weeks0 + Math.max(0, hearts - T.start_hearts) * (T.lease_weeks_per_heart || 0) + (info.closets ? 0 : G.PERK.on(info.lot, 'closets'));      // (closets: big ones, already in weeks0 for whoever signed after, Basil)
}

// ---------------------------------------------------------------- the house report
export function report(id) {
  const l = G.lot(id), h = rec(id) || P.peek(S(), l), parts = P.partsOf(l);
  const pays = [], seen = new Set();
  for (const t of G.tenantsIn(id)) { const td = G.tdef(t), hid = td && td.household, hh = hid && S().hh && S().hh[hid]; if (seen.has(hid || t)) continue; seen.add(hid || t);
    const ids = hid ? G.tenantsIn(id).filter(x => (G.tdef(x) || {}).household === hid) : [t], amt = ids.reduce((a, x) => a + G.rentOf(x), 0), payers = ids.filter(x => G.rentOf(x) > 0);
    if (amt > 0) pays.push({ ids: payers.length ? payers : ids, rent: amt, lease: !!(hh && hh.until < 900000) }); }
  return { pays, value: withPerk(id, P.value(l, h)), rent: P.rent(l, h), mapValue: P.mapPrice(l), mapRent: P.mapRent(l), avg: avgGrade(id), look: P.look(l, h),
    parts: parts.map(k => ({ part: k, name: partName(k), grade: P.gradeAt(h, k), by: (h.by || {})[k] || null, at: (h.at || {})[k] || null, booked: (h.booked || {})[k] || null, work: (h.work || {})[k] || null, worn: h.top && h.top[k] != null && P.gradeOf(h.top[k]) !== P.gradeAt(h, k) })) };
}
export { P, K };
