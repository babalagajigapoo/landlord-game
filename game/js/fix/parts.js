// Fix It Up, the house half of the rules (round 4 step 2, Kip): the ten parts and their grades, starting grades from
// the map condition, value and rent, wear, what Me / Bob / Steve / Pete / a special crew cost, take and roll, bigger
// houses taking more rounds, repair cards by grade, move-outs, and saving. No pictures and no screens; nothing here
// touches the page or game.js, so a robot can play it from a seed. Every number is in data/fix_rules.json.
//
//   setRules(json)                       once, with data/fix_rules.json (and price_div from data/game.json)
//   ensure(S, lots)                      S.fix made or brought up to date; every owned house gets its parts (old saves too)
//   house(S, lot)                        a house's record, made from its map condition the first time it's asked for
//   value(lot, h) / rent(lot, h)         what it's worth and what it rents for, by its parts
//   quote(lot, h, part, who, ctx)        price, odds, when and how long, for me / bob / steve / pete / special
//   roll(who, r) / book(...) / due(...)  crews
//   diyRounds(lot, part) / diyRound(...) doing it yourself, round by round
//   wear(h, lot, days, o) / touchUp(...) houses wearing down, and putting it back
//   cardChance / cardPart / cardStage / cardQuote / cardTick / cardDone   repair cards: more often on worn parts, climbing if left
//   heartsFor / renewChance / leaseWeeks  what the work does for the tenant, and how long they stay
//   moveOut(h, lot, o)                   what a move-out leaves
//   streetTick(S, lots, day)             each street's average grade, saved every season for round 5
//   bind(getS, lotById) / lookOf(lotId)  which of Mabel's five looks the map shows

let R = null, DIV = 17;
export function setRules(rules, priceDiv) { R = rules; if (priceDiv) DIV = priceDiv; return R; }
export const rules = () => R;
const need = () => { if (!R) throw new Error('fix/parts: setRules first'); return R; };

// ---------------------------------------------------------------- grades and points
export const GRADES = () => need().grades;
export const gi = g => need().grades.indexOf(g);                       // grade -> 0..6
export const gAt = i => { const G = need().grades; return G[Math.max(0, Math.min(G.length - 1, i))]; };
export function gradeOf(points) { const f = need().points.floor; let i = 0; for (let k = 0; k < f.length; k++) if (points >= f[k]) i = k; return gAt(i); }
export const pointsFor = g => need().points.set_to[gi(g)];
// a part with two games (or two rounds) gets the average of them; a half rounds down
export function combine(grades) { if (!grades.length) return null; const a = grades.reduce((s, g) => s + gi(g), 0) / grades.length; return gAt(Math.ceil(a - 0.5)); }

// a small steady hash, so a house's starting grades never change on reload
export function hash(str, n = 0) { let h = 2166136261 ^ n; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 4294967296; }

// ---------------------------------------------------------------- the ten parts of one house
export const PARTS = () => Object.keys(need().parts);
export function hasYard(lot) { const n = need().no_yard; return !(n.kinds.includes(lot.kind) || n.types.includes(lot.type)); }
// each part's share of the house: an apartment building's yard share goes on Outside
export function shares(lot) {
  const P = need().parts, out = {}; for (const k in P) out[k] = P[k].share;
  if (!hasYard(lot)) { const to = need().no_yard.give_share_to; out[to] += out.yard; delete out.yard; }
  return out;
}
export const partsOf = lot => Object.keys(shares(lot));

// what the house is worth with every part at B
export function condGrade(lot) { return need().condition_grade[lot.condition] || 'C'; }
export function mapPrice(lot) { const M = need().good_from_map; return Math.round((lot.price || M.fallback_price) / DIV / 50) * 50; }
export function mapRent(lot) { const M = need().good_from_map; return Math.max(M.min_rent, Math.round((lot.rent || M.fallback_rent) * M.rent_k * (M.rent_condition[lot.condition] || 0.92) / 5) * 5); }
export function goodPrice(lot) { return mapPrice(lot) / need().value_pct[condGrade(lot)]; }
export function goodRent(lot) { return mapRent(lot) / need().rent_pct[condGrade(lot)]; }
// the street a house is on: fix_rules.json street.by_street (1.0 unless set), times the street's step from honor (round 5, fix/honor.js) once that's hooked in
let STREET_FN = null;
export function setStreetFn(fn) { STREET_FN = fn || null; }
export function street(lot, kind = 'value') { const T = need().street; const v = T.by_street[lot.street], base = v == null ? T.default : v; return STREET_FN ? base * STREET_FN(lot, kind) : base; }

// starting grades: everything at the map condition's grade, one part a grade better and one a grade worse
export function startGrades(lot) {
  const g0 = gi(condGrade(lot)), ps = partsOf(lot), out = {}; for (const k of ps) out[k] = g0;
  const sp = need().start_spread, up = Math.floor(hash(lot.id, 1) * ps.length); let dn = Math.floor(hash(lot.id, 2) * (ps.length - 1)); if (dn >= up) dn++;
  if (g0 - sp.down >= 0) { out[ps[up]] = Math.min(gi('S+'), g0 + sp.up); out[ps[dn]] = g0 - sp.down; }   // a wreck can't go lower, so it gets no better part either (its value stays the map's)
  for (const k in out) out[k] = gAt(out[k]);
  return out;
}
export function newHouse(lot) {
  const g = startGrades(lot), h = { p: {}, top: {}, by: {}, at: {}, looks: {}, paws: [] };
  for (const k in g) { h.p[k] = pointsFor(g[k]); h.top[k] = h.p[k]; }
  return h;
}
export const gradeAt = (h, part) => gradeOf(h.p[part]);
export function grades(h) { const o = {}; for (const k in h.p) o[k] = gradeOf(h.p[k]); return o; }

// ---------------------------------------------------------------- saving
// S.fix lives in the save. An old save gets it the first time it loads: every owned house gets starting grades from
// its map condition, and nothing the player already has is touched.
export function ensure(S, lots) {
  const R0 = need();
  if (!S.fix || typeof S.fix !== 'object') S.fix = {};
  const F = S.fix;
  F.v = F.v || R0.version; F.houses = F.houses || {}; F.streets = F.streets || {}; F.learn = F.learn || {}; F.special = F.special || { last: -99 };
  const byId = {}; for (const l of lots || []) byId[l.id] = l;
  for (const id of S.owned || []) { const l = byId[id]; if (l && l.kind !== 'shop' && !F.houses[id]) F.houses[id] = newHouse(l); }
  // a house record from an older version keeps its numbers and gets anything new it's missing
  for (const id in F.houses) { const h = F.houses[id], l = byId[id]; if (!l) continue; const s = newHouse(l);
    for (const k of ['p', 'top', 'by', 'at', 'looks']) h[k] = h[k] || {}; h.paws = h.paws || [];
    for (const k in s.p) { if (h.p[k] == null) h.p[k] = s.p[k]; if (h.top[k] == null) h.top[k] = Math.max(h.p[k], s.top[k]); } }
  return F;
}
export function house(S, lot) { const F = S.fix || ensure(S, []); F.houses = F.houses || {}; return F.houses[lot.id] || (F.houses[lot.id] = newHouse(lot)); }
// a house you don't own yet doesn't need to be saved to be shown
export const peek = (S, lot) => (S.fix && S.fix.houses && S.fix.houses[lot.id]) || newHouse(lot);

// ---------------------------------------------------------------- value and rent
function sum(lot, h, pct) { const sh = shares(lot); let s = 0; for (const k in sh) s += sh[k] * pct[gradeOf(h.p[k] != null ? h.p[k] : pointsFor(condGrade(lot)))]; return s; }
export const valueK = (lot, h) => sum(lot, h, need().value_pct);
export const rentK = (lot, h) => sum(lot, h, need().rent_pct);
export function value(lot, h) { return Math.round(goodPrice(lot) * valueK(lot, h) * street(lot, 'value') / 50) * 50; }
export function rent(lot, h) { const M = need().good_from_map; return Math.max(M.min_rent, Math.round(goodRent(lot) * rentK(lot, h) * street(lot, 'rent') / 5) * 5); }
// what a sitting tenant pays: with the switch on, the rent they signed for until the lease comes up
export function rentNow(lot, h, signed) { const W = need().switches; if (!W.rent_waits_for_lease || signed == null) return rent(lot, h); const now = rent(lot, h); return now > signed ? Math.round(signed + (W.rent_now_share || 0) * (now - signed)) : signed; }
// the share-weighted average grade, 0 (F) to 6 (S+), and the look on the map that goes with it
export function average(lot, h) { const sh = shares(lot); let s = 0; for (const k in sh) s += sh[k] * gi(gradeOf(h.p[k])); return s; }
// the look on the map (Mabel's five): the average grade, rounded to the nearest (a half rounds down), picks it. A house
// nobody has worked on and that hasn't worn is exactly the condition the map gives it
export function untouched(lot, h) { if (!h) return true; if (Object.keys(h.by || {}).length) return false; const s = newHouse(lot); return Object.keys(s.p).every(k => h.p[k] === s.p[k]); }
export function look(lot, h) { if (untouched(lot, h)) return lot.condition; return need().looks.by_grade[gAt(Math.ceil(average(lot, h) - 0.5))]; }
// lookOf(lotId): for the map. bind() tells it where the save and the lots are (the wiring-in calls it once)
let W = null;
export function bind(getS, lotById) { W = { S: getS, lot: lotById }; }
export function lookOf(lotId) { if (!W) throw new Error('fix/parts: bind first'); const l = W.lot(lotId); if (!l) return null; const S = W.S(), h = S && S.fix && S.fix.houses && S.fix.houses[lotId]; return look(l, h || null); }

// ---------------------------------------------------------------- rounds: bigger houses take more
export function roundsPerGame(lot) { for (const [beds, n] of need().rounds.by_beds) if ((lot.beds || 1) <= beds) return n; return 3; }
// the games of a part, with a choice picked where there is one (Paint or Wallpaper); patch first if there are holes.
// A game that isn't built yet is left out (the bathroom is Pipes alone till Tile comes; no patch round till Patch the Wall comes).
// all: every game the part will have, built or not
export function gamesOf(part, pick, holes, all) {
  const P = need().parts[part]; if (!P) return [];
  const out = P.games.map(g => Array.isArray(g) ? (g.includes(pick) ? pick : g[0]) : g);
  if (holes && P.patch_first) out.unshift(P.patch_first);
  const B = need().learning && need().learning.built;
  return all || !B ? out : out.filter(g => B.includes(g) && !dropped().includes(g));
}
// round 9 (Kip): games a part goes without today. Winter: no Mow, so the Yard is the Fence alone (fix_rules.json winter.drop_games).
// fixup.js tells this which season it is
let SEASON = () => null;
export function setSeason(f) { SEASON = f || (() => null); }
export const dropped = () => SEASON() === 'winter' ? ((need().winter || {}).drop_games || []) : [];
// every round of doing a part yourself, in order: [{ game, round }]. The patch is one short round whatever the size
export function diyRounds(lot, part, pick, holes) {
  const n = roundsPerGame(lot), out = [];
  for (const g of gamesOf(part, pick, holes)) for (let i = 0; i < (g === need().parts[part].patch_first ? 1 : n); i++) out.push({ game: g, round: i });
  return out;
}

// ---------------------------------------------------------------- the four ways (and the lucky fifth)
const C = () => need().crews;
export const steveBase = (lot, part) => goodPrice(lot) * C().steve_part_k * shares(lot)[part];
// ctx: { level, deal } (deal = Pete's regulars price is unlocked)
export function quote(lot, h, part, who, ctx = {}) {
  const c = C()[who]; if (!c) return null;
  let k = c.price_k; if (who === 'pete' && ctx.deal) k *= c.deal_k;
  const price = Math.max(5, Math.round(steveBase(lot, part) * k / 5) * 5);
  if (who === 'me') { const rs = diyRounds(lot, part, ctx.pick, ctx.holes); return { who, price, energy: rs.reduce((a, r) => a + energyOf(r.game), 0), rounds: rs.length, days: rs.length, odds: null }; }
  return { who, price, odds: c.odds, comesIn: c.comes_in, takes: c.takes, open: who !== 'pete' || (ctx.level || 1) >= c.level };
}
export function energyOf(game) { const L = need().learning, j = L && L.jobs[game]; return (j && j.energy) || need().rounds.energy; }
// roll a crew's grade from its honest odds. r: a number 0..1
export function roll(who, r) { const o = C()[who].odds; let t = 0; const tot = Object.values(o).reduce((a, b) => a + b, 0); for (const g of need().grades) { if (!o[g]) continue; t += o[g] / tot; if (r < t) return g; } return Object.keys(o).pop(); }
export function expected(who, pct) { const o = C()[who].odds, tot = Object.values(o).reduce((a, b) => a + b, 0); let s = 0; for (const g in o) s += o[g] / tot * pct[g]; return s; }
// book a crew: the grade is rolled now, the work lands when they're done. Pay up front (the caller takes the money)
export function book(h, part, who, day, r1, r2) {
  const c = C()[who], g = roll(who, r1), takes = c.takes[0] + Math.floor(r2 * (c.takes[1] - c.takes[0] + 1));
  h.booked = h.booked || {}; h.booked[part] = { who, grade: g, done: day + c.comes_in + takes };
  return h.booked[part];
}
// crews whose work is finished today: applied, and returned so the game can stamp them
export function due(h, day) {
  const out = []; if (!h.booked) return out;
  for (const part of Object.keys(h.booked)) { const b = h.booked[part]; if (b.done > day) continue; delete h.booked[part]; out.push(Object.assign({ part, redone: !!b.redone }, applyWork(h, part, b.grade, b.who, day))); }
  return out;
}
// a special crew, sometimes, when you book Pete for a part one of them does; never more than once a week
export function special(S, part, day, r) {
  const sp = C().special, F = S.fix; if (!F) return null;
  const crew = need().parts[part] && need().parts[part].special; if (!crew) return null;
  if (day - ((F.special && F.special.last) || -99) < sp.at_most_every_days) return null;
  if (r >= sp.chance_when_booking_pete) return null;
  F.special = { last: day, crew };
  return { crew, name: need().special_crews[crew].name };
}

// the work lands: points to the middle of its grade. If it came out worse than what was there, it's worse (Bob)
export function applyWork(h, part, grade, who, day) {
  const before = gradeOf(h.p[part]), p = pointsFor(grade);
  h.p[part] = p; h.top[part] = p; h.by[part] = who; h.at[part] = day;
  if (part === 'walls') { delete h.holes; delete h.newHoles; h.patched = day; }      // whoever did the walls patched any holes first
  const worse = gi(grade) < gi(before);
  return { before, after: grade, who, worse, redoK: worse && who === 'bob' ? C().bob.redo_price_k : null };
}

// ---------------------------------------------------------------- doing it yourself, round by round
// h.work[part] = { rounds: [{ game, round }], got: [grade per round], day }. One round per part per day (it has to dry)
export function diyStart(h, lot, part, pick, holes) { h.work = h.work || {}; h.work[part] = { rounds: diyRounds(lot, part, pick, holes), got: [], day: -1, pick: pick || null }; return h.work[part]; }
export function diyNext(h, part, day) { const w = h.work && h.work[part]; if (!w || w.got.length >= w.rounds.length) return null; if (w.day === day) return { wait: true }; return w.rounds[w.got.length]; }
// a round finished with this grade. When the last round's in, the part gets the average of its games
export function diyRound(h, part, grade, day) {
  const w = h.work && h.work[part]; if (!w || w.day === day) return null;
  w.got.push(grade); w.day = day;
  if (w.got.length < w.rounds.length) return { done: false, left: w.rounds.length - w.got.length };
  const byGame = {}; w.rounds.forEach((r, i) => { if (r.game === need().parts[part].patch_first) return; (byGame[r.game] = byGame[r.game] || []).push(w.got[i]); });
  const g = combine(Object.values(byGame).map(combine));
  delete h.work[part];
  return Object.assign({ done: true }, applyWork(h, part, g, 'me', day));
}
// quit halfway: the energy's gone and the part stays as it was; the rounds already done (the materials) are kept
export function diyQuit(h, part) { return !!(h.work && h.work[part]); }

// ---------------------------------------------------------------- wear
// days of wear on one house. o: { lived, mult } (mult: the household's wear; 0 or less mends instead)
export function wear(h, lot, days, o = {}) {
  const W = need().wear, per = days / W.season_days, floor = need().points.floor[gi(W.stops_at)];
  const lost = [];
  for (const k of Object.keys(h.p)) {
    const before = gradeOf(h.p[k]);
    if (o.lived && o.mult != null && o.mult <= 0) { h.p[k] = Math.max(h.p[k], Math.min(h.top[k], h.p[k] + W.mends_per_season * per)); continue; }
    const tab = o.lived ? W.lived_in : W.empty, bad = h.by && h.by[k] && W.by_work_grade ? (W.by_work_grade[gradeOf(h.top[k])] || 1) : 1;   // a D job wears faster
    const n = (tab[k] != null ? tab[k] : tab.other) * per * (o.lived ? (o.mult == null ? 1 : o.mult) : 1) * bad;
    if (h.p[k] > floor && k !== o.keep && k !== o.keep2) h.p[k] = Math.max(floor, h.p[k] - n * (o.slow || 1));
    if (gradeOf(h.p[k]) !== before) lost.push(k);
  }
  return lost;
}
export function touchUpQuote(lot, h, part) { const W = need().wear; return { energy: need().rounds.touchup_energy, price: Math.max(1, Math.round(steveBase(lot, part) * W.touchup_cost_k)), gain: Math.max(0, h.top[part] - h.p[part]) }; }
export function touchUp(h, part) { const was = h.p[part]; h.p[part] = Math.max(h.p[part], h.top[part]); return h.p[part] - was; }

// ---------------------------------------------------------------- repair cards
const cardK = (lot, h) => { const sh = shares(lot), K = need().cards.grade_k; let s = 0; for (const k in sh) s += sh[k] * K[gradeOf(h.p[k])]; return s; };
// today's chance of a new card at a lived-in house with nothing open
export function cardChance(lot, h, mult = 1) { return need().cards.daily * mult * cardK(lot, h); }
// which part it's on: worn parts more often
export function cardPart(lot, h, r) { const sh = shares(lot), K = need().cards.grade_k, w = Object.keys(sh).map(k => [k, sh[k] * K[gradeOf(h.p[k])]]), tot = w.reduce((a, b) => a + b[1], 0); let t = r * tot; for (const [k, v] of w) { t -= v; if (t <= 0) return k; } return w[w.length - 1][0]; }
// a small job done well takes off some of that part's wear (up to what the last work reached)
export function cardDone(h, part, good) { if (good) h.p[part] = Math.min(h.top[part], h.p[part] + need().cards.good_fix_takes_off_wear); }
// a card left too long takes the part down a grade, all the way to F
// a card left too long takes the part down a grade (all the way to F) and the tenant a heart; at leave_at_hearts they give notice
export function cardIgnored(h, part) { const c = need().cards, i = Math.max(c.ignored_can_reach_F ? 0 : 1, gi(gradeOf(h.p[part])) - c.ignored_drops_grades); h.p[part] = Math.min(h.p[part], pointsFor(gAt(i))); return { grade: gAt(i), hearts: c.ignored_hearts || 0, leaveAt: c.leave_at_hearts }; }
// a card climbs a stage every few days (today's game.js), and so does its price. card: { part, day (opened) }
export function cardStage(card, day) { const S0 = need().cards.stages; return Math.min(3, 1 + Math.floor(Math.max(0, day - card.day) / S0.every_days)); }
// what a small job costs now: who is 'steve' | 'bob' | 'pete' | 'me' (me: parts and energy)
export function cardQuote(card, who, day) {
  const c = need().cards, st = cardStage(card, day), k = c.stages.price_k[st - 1], P0 = c.prices;
  if (who === 'me') return { price: Math.round(P0.parts_by_hand * k), energy: c.small_job_energy_by_hand, stage: st };
  if (who === 'bob') return { price: Math.round(P0.bob * k), holds: c.stages.bob_holds[st - 1], stage: st };
  return { price: Math.round(P0.steve * k * (who === 'pete' ? P0.pete_k : 1)), stage: st };
}
// the share of rent a tenant pays while the card is open
export const cardRentK = (card, day) => need().cards.stages.rent_k[cardStage(card, day) - 1];
// once a day for an open card: left at stage 3, every few days it costs the part a grade and the tenant a heart
export function cardTick(h, card, day) {
  const S0 = need().cards.stages; if (cardStage(card, day) < 3) return null;
  const at3 = card.day + 2 * S0.every_days; if (day <= at3 || (day - at3) % S0.stage3_drop_every_days) return null;
  return cardIgnored(h, card.part);
}

// ---------------------------------------------------------------- tenants: hearts from work, how long they stay
export function heartsFor(grade, byHand) { const H = need().grade_hearts; return (H[grade] || 0) + (byHand ? H.by_hand : 0); }
export function renewChance(lot, h, hearts) { const T = need().tenancy.renew; return Math.max(T.min, Math.min(T.max, T.base + T.per_heart * (hearts - need().tenancy.start_hearts) + T.per_grade * (average(lot, h) - gi('C')))); }
export function leaseWeeks(hearts, r) { const T = need().tenancy, w = T.lease_weeks[Math.floor(r * T.lease_weeks.length)]; return w + Math.max(0, hearts - T.start_hearts) * T.lease_weeks_per_heart; }

// ---------------------------------------------------------------- move-outs
// o: { hearts, r: () => 0..1 }. Returns the bill and what happened; drops are applied to the house
export function moveOut(h, lot, o = {}) {
  const M = need().moveout, r = o.r || Math.random, out = { cleaning: Math.round(goodPrice(lot) * M.cleaning_k / 5) * 5, drops: [], couch: false, funny: false, touchedUp: false };
  const hearts = o.hearts == null ? 2 : o.hearts;
  if (hearts < M.sour_at_hearts_under) { const n = M.sour_drops[0] + Math.floor(r() * (M.sour_drops[1] - M.sour_drops[0] + 1)), ps = Object.keys(h.p);
    for (let i = 0; i < n; i++) { const k = ps[Math.floor(r() * ps.length)]; const g = gi(gradeOf(h.p[k])); if (g > 0) { h.p[k] = pointsFor(gAt(g - 1)); out.drops.push(k); } }
    out.holes = true; }      // a sour stay leaves holes in a wall (section 9)
  if (r() < M.couch_chance) out.couch = true;
  if (r() < M.funny_chance) out.funny = true;
  if (hearts >= M.loved_at_hearts && r() < M.loved_touchup_chance) { for (const k in h.p) touchUp(h, k); out.touchedUp = true; }
  return out;
}

// ---------------------------------------------------------------- each street's average, saved for round 5
export function streetTick(S, lots, day) {
  const T = need().street; if (!S.fix) return false;
  const last = S.fix.streetsDay || 0; if (day - last < T.history_every_days && last) return false;
  const by = {};
  for (const l of lots) { if (l.kind === 'shop' || l.kind === 'land' || !l.street) continue; const h = peek(S, l); (by[l.street] = by[l.street] || []).push(average(l, h)); }
  for (const s in by) { const a = by[s].reduce((x, y) => x + y, 0) / by[s].length; const list = S.fix.streets[s] = S.fix.streets[s] || []; list.push([day, Math.round(a * 100) / 100]); while (list.length > T.history_keep) list.shift(); }
  S.fix.streetsDay = day;
  return true;
}
