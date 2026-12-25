// Game state and the day's rules. No drawing in here.
import * as store from './store.js';
import { oldModesty, EDITION } from './edition.js';
import * as C from './clock.js';
import * as SPK from './speech.js';
import * as R from './rep.js';
import * as N from './newcomers.js';
import * as F from './folk.js';
import * as LG from './legends.js';
import * as WS from './wants.js';
import * as LV from './levels.js';
import * as SO from './social.js';
import * as MK from './market.js';
import * as JB from './jobs.js';
import { say } from './words.js';
import * as FX from './fix/fixup.js';
import * as OWN from './biz/own.js';   // businesses you own (Patty)

export const D = { game: null, week1: null, reactions: null, map: null, sprites: null, people: null, hang: [], gifts: null, jobs: [], paper: [] };
export let S = null;          // the save
const subs = [];
export function on(fn) { subs.push(fn); }
export function emit(what, arg) { for (const f of subs) try { f(what, arg); } catch (e) { console.error(e); } }

export const weekday = C.weekdayOf;
const SENDER = { grandma: 'Grandma', denise: 'Denise' };
export const FACES = {};     // a made-up grown-up who texts and has a face from the plain kit: their look (js/bank.js, Fern)
export const TEXTERS = {};   // somebody who only ever texts, by name (Cedarvale's builders: js/cedarvale.js); no picture, the first letter

// ---------------------------------------------------------------- lookups
export const lot = id => (D.world ? D.world.byId : D.map.byId)[id];   // every neighborhood's lots (hoods.js), whichever map is on screen
export function lotByAddress(a) {
  const k = String(a).toLowerCase().replace(' st', '').trim();
  return (D.world ? D.world.lots() : D.map.lots).find(l => (l.address || '').toLowerCase().replace(' st', '').trim() === k);
}
// cast entries; "pokes" always hands back one fresh line from the speech files (and the old ones)
const FALLBACK = { skin: '#e8b48c', hair: '#555', hairStyle: 'bob', top: '#888', bottom: '#444' };
const wrapped = {};
export function cast(id) {
  const base = D.game.cast[id] || Object.assign({ name: id }, FALLBACK);
  const w = wrapped[id];
  if (w && w.base === base) return w.obj;
  // own copy of the cast entry; "pokes" is a getter that isn't copied by Object.assign (so drawing never uses up lines)
  const obj = Object.assign({}, base);
  Object.defineProperty(obj, 'pokes', { get() { const l = NOTICE.poke(id) || legendTalk(id) || myPetTalk(id) || petPoke(id) || SPK.poke(id); return l ? [l] : base.pokes; }, enumerable: false });
  wrapped[id] = { base, obj };
  return obj;
}
// ---------------------------------------------------------- cats and dogs (data/speech/pets.json, legends.json baileys.bear and hannah.cat, Patty's PM.petLine)
// what: owner, poke, lifted, lifted_stage, putback, outside, neighbor, card (Bear also treat, with_phil, does...). o: anything PM.petLine takes (at, by, player, pet)
export function petLine(who, what, o = {}) {
  if (!F.PM || !F.PM.petLine || !who) return null;
  if (!S.petSaid) S.petSaid = {};
  const home = (S.tenants[who] || {}).house, clean = !!(F.isClean(who) || (home && F.cleanLot(home)));
  try { return F.PM.petLine(F.person(who) || who, what, S.day * 31 + Math.floor(S.clock || 0), Object.assign({ said: S.petSaid, clean, matches: w => SPK.matches(w, who), ok: l => !clean || F.lineOk(l) }, o)); }
  catch (e) { console.warn('petLine', e); return null; }
}
// a tenant with a cat or dog talks about it now and then (about one poke in six)
function petPoke(id) { if (!S.tenants[id] || Math.random() > 0.17) return null; const x = petLine(id, 'owner'); return x && (!x.who || x.who === id) ? x.line : null; }
// now and then one of the main six talks about a legend who lives in town (data/speech/legends.json "neighbors"; Ardis's once she's moved in)
const SIX = ['dot', 'gerald', 'grandma', 'roni', 'lonnie', 'feather'], lgk = x => 'lgn|' + x.length + x.slice(0, 14);   // a short key: the save keeps it
function legendTalk(id) {
  if (!SIX.includes(id) || !S || !S.legends || !F.PM || !F.PM.aboutLegend || Math.random() > 0.2) return null;
  let lines = [];
  try {
    for (const lid of [].concat(S.legends.here || [])) {
      if (!F.PM.livesHere(lid, S.legends)) continue;
      const h = (D.people.households || []).find(x => x.legend === lid);
      lines = lines.concat(F.PM.aboutLegend(lid, id, S.legends, h) || []);
    }
  } catch (e) { console.warn('aboutLegend', e); return null; }
  const clean = F.isClean(id);
  lines = lines.filter(x => typeof x === 'string' && (!clean || F.lineOk(x)) && !SPK.saidLately(lgk(x), 10));   // none again within 10 days
  const l = lines.length ? SPK.freshest(id, lines, lgk) : null;
  return l ? SPK.fill(l) : null;
}
export const tdef = id => D.week1.tenants[id];
export function tenantsIn(lotId) { return Object.keys(D.week1.tenants).filter(t => S.tenants[t] && S.tenants[t].house === lotId); }
export const owned = id => S.owned.includes(id);
export const hearts = t => Math.max(0, Math.min(5, ((S.tenants[t] && S.tenants[t].pts) || 0) / 20));
export function senderName(id) { return id == null ? '' : SENDER[id] || TEXTERS[id] || (D.game.cast[id] && D.game.cast[id].name) || (F.person(id) || {}).name || (F.legendPerson(id) || {}).name || (inBook(id) || {}).name || (phoneOnly(id) ? id.charAt(0).toUpperCase() + id.slice(1) : id); }
const inBook = id => { for (const h of (D.people || {}).households || []) for (const p of h.people) if (p.id === id) return p; return null; };      // one of people.json's, drawn before they've moved in too (Fern)
// somebody who only ever texts (Nick's wife Joy): no house, no drawing, so no picture either
export const phoneOnly = id => /^[a-z]+$/.test(String(id)) && !D.game.cast[id] && !(D.week1.tenants || {})[id] && !F.person(id) && !(S.tenants || {})[id] && !SENDER[id] && !inBook(id) && id !== 'you' && id !== 'me';
export function names(ids) { const n = ids.map(senderName); return n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + ' & ' + n[n.length - 1]; }
export function priceOf(id) {
  const l = lot(id);
  if (S.sale[id] != null) return S.sale[id];
  return Math.round((l.price || 30000) / (D.game.price_div || 20) / 50) * 50;
}
export function rentOf(t) { let r = tdef(t).rent || 0; const k = FX.on && S ? FX.rentK(t) : 1; if (k !== 1) r = Math.round(r * k); if (S) r += EXTRA.rent(t); return t === 'dot' && S && S.flags && S.flags.FIXED_FAUCET == null ? r - 0.25 : r; }   // Fix It Up: the rent follows the house (fix/fixup.js)
export function rentFor(lotId) { return tenantsIn(lotId).reduce((a, t) => a + rentOf(t), 0); }
// Commerce Row (js/commerce.js fills this in). Its buildings aren't houses, so they're never in S.owned and nothing that goes over your houses sees
// them; only their rent waits with everybody else's. ids(): the buildings you own there; due(id): rent waiting; take(id): hands it over, once
export const ROW = { ids: () => [], due: () => 0, take: () => 0 };
// Matchmaking (js/match.js fills this in). on(lot): a date you're watching is going (in that house); person(id): they're on it; couple(id): they live with
// somebody they met that way; before(): the day's about to end; follows / leaves: a lease two of them share
export const DATE = { on: () => false, person: () => false, couple: () => false, before: () => {}, morning: () => {}, reply: () => {}, follows: () => false, leaves: () => [] };
// Milestones (js/milestones.js fills this in, Fern). did(k, info): something you did; loaded(): a game just started or loaded; morning(): the night is
// over; front(): this morning's top story { head, story, lot }, or null
// Every morning's own step for anything new (letters.js, bank.js, manager.js, Town Hall...): f(day, news), before the day's texts go out (Fern)
export const mornings = [];
// Landlord stuff (js/stuff.js, Marnie): due(t, amt): this week's rent with a day off or a pointless fee in it; hold(t, amt): they're on strike and holding it; on(t)
export const STUFF = { due: (t, amt) => amt, hold: () => false, on: () => false };
export const bubsOf = x => bubs(x);
// an answer to one of the big letters (letters.js); Grandma's share of the rent, and why nothing big can be bought right now ('' when it can) (bank.js) (Fern)
// (Fern) credit scores, deposits and your own score: js/credit.js puts its own in
export const APPS_K = [];      // what cuts (or adds) applicants besides street and looks: lotId => multiplier. Deposits, house rules, the report card. Multiplied together, never under .35 (newcomers.js; Patty, Rook)
export const CREDIT = { odds: (t, p) => p, fuss: () => 1, rentK: () => 1, picked: () => {}, paid: () => {}, renewed: () => {}, left: () => {}, mine: () => {}, lend: () => null, line: () => '' };
export const LETTERS = { answered: () => {} }, MONEY = { share: () => 0, stop: () => '', at: () => null, tidy: () => false };      // (tidy: a street Estelle keeps from sliding, js/manager.js)
export const MILES = { did: () => {}, loaded: () => {}, morning: () => {}, front: () => null };
// Giving notice (js/notice.js fills this in). morning(d, news); loaded(): a game just started or loaded; reply(fx); on(id): they've been given notice; holds(hid): so their lease
// waits; away(id): one of the five who came with the houses, gone for now; any(): somebody is; ok(line) / skip(text): it isn't about them; poke(id): something to say when
// tapped; hh, apply, moveBack, movedIn, passed, legends: coming back (newcomers.js, folk.js); rests(legend): asked to go, so the story's over
export const NOTICE = { morning: () => {}, loaded: () => {}, reply: () => {}, on: () => false, holds: () => false, away: () => false, any: () => false, ok: () => true, skip: () => false, poke: () => null, hh: () => undefined, apply: () => 0, moveBack: (a, h) => h, movedIn: () => {}, passed: () => {}, legends: L => L, rests: () => false };
// A house's hidden bonus (js/perks.js fills this in, Basil). on(id, kind): what it's worth in the game while it counts, or 0; done(id, part): a part of the house got finished;
// worth(id): what buyers add for it; skip(id, type): this repair doesn't come up there; tap(house view, x, y): the marker out front; draw / yard / view / floor: what you see (houseview.js)
// House rules (js/rules.js fills this in, Basil). offer(h, lot): what an applicant adds; roll(lot, type): today's repair, or null when a rule keeps it away; hold(problem): one more
// day before it gets worse; early(t), clean(lot, t): paying early, the cleaning bill; shows / bans: the little scenes in the house (bits.js); lit: lamps; floor / draw / yard: what you see
export const RULES = { offer: () => 1, roll: (id, type) => type, hold: () => false, early: () => 0, clean: () => 1, shows: () => false, bans: () => false, lit: () => null, floor: () => {}, draw: () => {}, yard: () => {} };
// Extras, the things you can add to a house (js/extras.js fills this in, Wilder). on(id, k): it's there; worth(id): dollars on what the house is worth; asks(id): what they add to its rent a week, rent(t): the part of that
// on top of what this one signed for; busy(id): one's being built; deep(id): room needed above the house; draw / yard / tap: the backyard (houseview.js)
export const EXTRA = { on: () => false, worth: () => 0, asks: () => 0, rent: () => 0, busy: () => false, deep: () => 0, draw: () => {}, yard: () => {}, tap: () => false };
export const PERK = { on: () => 0, done: () => {}, worth: () => 0, skip: () => false, tap: () => false, draw: () => {}, yard: () => {}, view: () => {}, floor: () => {} };
// Shops you own (js/shops.js fills this in, Maple): parts(): what a repair's parts cost you, times this; price(m): a piece of furniture's price for you; hang(x): what an evening out costs you
export const OWNSHOP = { parts: () => 1, price: m => m.price, hang: x => x.cost || 0 };
export const rowReady = () => ROW.ids().reduce((a, id) => a + ROW.due(id), 0);
export function rentReady() { let s = rowReady(); for (const t in S.tenants) if (owned(S.tenants[t].house)) s += S.tenants[t].due || 0; return s; }
export function rentReadyAt(lotId) { return tenantsIn(lotId).reduce((a, t) => a + (S.tenants[t].due || 0), ROW.due(lotId)); }
export function problemsAt(lotId) { return S.problems.filter(p => p.house === lotId); }
export function condition(lotId) {
  const fc = FX.on && FX.rec(lotId) ? FX.condition(lotId) : null;      // Fix It Up: an owned house's parts
  const base = fc != null ? fc : { loved: 92, decent: 80, tired: 66, rough: 52, wreck: 30 }[lot(lotId).condition] || 66;
  let c = base - problemsAt(lotId).reduce((a, p) => a + 6 * p.stage, 0);
  return Math.max(0, Math.min(100, c));
}
export function grade(c) { return c >= 85 ? 'A' : c >= 72 ? 'B' : c >= 58 ? 'C' : c >= 42 ? 'D' : 'F'; }

// ---------------------------------------------------------------- the clock: the sun follows your energy, and the day also moves on as you play
export function hour() {
  const e = 7 + (S.maxEnergy - S.energy) / S.maxEnergy * 15;
  const h = Math.max(e, S.clock || 7);
  return S.energy > 0 ? Math.min(21.9, h) : Math.max(22, Math.min(27.9, h));
}
export const isNight = () => S.energy <= 0;
export const timeNow = () => C.timeOf(hour(), S.energy <= 0);
export const weatherOn = d => C.weatherOf(d, S.seed || 1);
export const weatherToday = () => weatherOn(S.day);
export const seasonNow = () => C.seasonOf(S.day);
// minutes go by while you play: a reply, a walk around a house, or just time on the phone
export function passTime(min) {
  if (SHOW.on) return;
  const before = timeNow();
  S.clock = Math.min(S.energy > 0 ? 21.9 : 27.9, hour() + min / 60);
  deliver();
  if (timeNow() !== before) emit('time');
}
// things you did, for `when.did` in the speech files (they count for 2 days)
export function did(k, info) { if (!S.did) S.did = {}; S.did[k] = S.day; remember(k, info); MILES.did(k, info); }
// what happened today, kept for tomorrow's paper (S.mem today, S.yest yesterday). Overnight things count as yesterday.
export function memNow() {
  if (!S.mem || S.mem.day !== S.day) S.mem = { day: S.day, did: {}, log: [] };
  return S._night && S.yest ? S.yest : S.mem;
}
export function remember(k, info) {
  const m = memNow();
  m.did[k] = (m.did[k] || 0) + 1;
  if (info) { m.log.push(Object.assign({ k }, info)); if (m.log.length > 24) m.log.shift(); }
}
export const yesterday = () => S.yest || { day: S.day - 1, did: {}, log: [] };

// ---------------------------------------------------------------- new game, loading old saves
export const onReset = [];
export function newGame() {
  const w = D.week1, g = D.game;
  const st = w.start || {};
  const s = {
    version: 1, day: 1, energy: 10, maxEnergy: 10, debt: 0, seed: (Math.random() * 1e9) | 0, clock: 7,
    cash: st.cash != null ? st.cash : g.start_cash_fallback,
    owned: [], sale: {}, today: {},
    tenants: {}, problems: [], flags: {},
    msgs: { threads: {}, order: [], unread: {}, pending: {}, queue: [], follow: [], done: {}, dyn: {}, last: {} },
    fixLog: [], news: [], settings: { music: true, nudity: false, cussing: EDITION === 'full', voices: true }, seen: {}, stats: { picks: 0 },
    rep: { score: 0, marks: {}, log: [] }, did: {}, listed: {}, apps: [], hh: {}, hhGone: {},
    level: 1, xp: 0, xpLog: {}, bag: {}, myPets: [], treats: 0, step: [], refs: [], skill: { diy: 0 }, saleUntil: {}, mem: { day: 1, did: {}, log: [] }
  };
  s.owned = (st.owned || []).map(a => (lotByAddress(a) || {}).id).filter(Boolean);
  if (!s.owned.length) s.owned = g.start.owned.slice();
  for (const id of g.start.sale) s.sale[id] = null;
  for (const a in (st.for_sale || {})) { const l = lotByAddress(a); if (l) s.sale[l.id] = Math.round(st.for_sale[a] / (g.price_div || 20) / 50) * 50; }
  for (const id of g.start.today) s.today[id] = 1;
  for (const id in s.sale) if (s.sale[id] == null) { const l = lot(id); s.sale[id] = Math.round((l.price || 30000) / (g.price_div || 20) / 50) * 50; }
  for (const id in s.today) { const l = lot(id); s.sale[id] = Math.round((l.price || 30000) / (g.price_div || 20) / 50 * 0.6) * 50; }
  for (const t in w.tenants) if (w.tenants[t].newcomer) delete w.tenants[t];   // people who moved in during another game aren't part of this one
  for (const t in w.tenants) {
    const d = w.tenants[t];
    const l = lotByAddress(d.house);
    s.tenants[t] = { house: l ? l.id : null, pts: d.points != null ? d.points : (d.hearts || 0) * 20, due: 0, paid: 0, chatDay: 0, pick: { day: 0, gain: 0 } };
  }
  for (const p of g.starting_problems || []) s.problems.push({ id: 'p' + Math.random().toString(36).slice(2, 7), house: p.house, type: p.type, stage: p.stage || 1, opened: 1 });
  S = s;
  for (const f of onReset) f();                    // a fresh game: anything kept on the lots goes back to the map (Cedarvale's homes)
  F.prepare();
  N.register();
  WS.fields();                                     // random tenants' wants and secrets: an old save picks them here
  FX.ensure();                                     // Fix It Up: every owned house gets its parts
  MILES.loaded();                                  // (Fern)
  NOTICE.loaded();
  startDay(true);
  return s;
}

// old saves: one waiting text per person becomes a list; the new parts get filled in
export function loadGame(saved) {
  S = saved;
  for (const f of onReset) f();                    // this save's homes back on their lots (Cedarvale)
  for (const t in D.week1.tenants) if (D.week1.tenants[t].newcomer) delete D.week1.tenants[t];   // N.register() puts this save's back
  if (!S.settings) S.settings = { music: true };
  oldModesty(S.settings);   // (Tansy) the old Modesty switch is Nudity and Cussing now
  if (S.settings.voices == null) S.settings.voices = true;
  if (!Array.isArray(S.myPets)) S.myPets = [];
  if (typeof S.treats !== 'number') S.treats = 0;
  const m = S.msgs;
  for (const k of ['threads', 'unread', 'pending', 'done', 'dyn', 'last']) if (!m[k]) m[k] = {};
  for (const k of ['order', 'queue', 'follow']) if (!m[k]) m[k] = [];
  for (const who in m.pending) {
    const v = m.pending[who];
    if (!Array.isArray(v)) m.pending[who] = v ? [v] : [];
    if (!m.pending[who].length) delete m.pending[who];
  }
  if (!S.seed) S.seed = ((S.savedAt || Date.now()) % 1e9) | 0;
  if (S.clock == null) S.clock = 7;
  if (!S.rep) S.rep = { score: 0, marks: {}, log: [] };
  if (!S.did) S.did = {};
  if (!S.listed) S.listed = {};
  if (!S.apps) S.apps = [];
  if (!S.hh) S.hh = {};
  if (!S.hhGone) S.hhGone = {};
  if (!S.stats) S.stats = { picks: 0 };
  if (!S.bag) S.bag = {};
  if (!S.step) S.step = [];
  if (!S.refs) S.refs = [];
  if (!S.skill) S.skill = { diy: 0 };
  if (!S.saleUntil) S.saleUntil = {};
  if (!S.xpLog) S.xpLog = {};
  if (S.level == null) {
    // an old save: count what's been done so far, so the level matches the play (no confetti for it)
    let xp = S.owned.length * 25 + (S.fixLog || []).length * 10;
    for (const t in S.tenants) { const st = S.tenants[t], td = D.week1.tenants[t]; if (td && st.paid) xp += st.paid * (td.rent || 0) / 20; }
    S.xp = Math.round(xp); S.level = 1;
    while (S.level < LV.MAX && S.xp >= LV.XP_AT[S.level + 1]) S.level++;
    S.xpLog = { 'from before': S.xp };
  }
  for (const t in D.week1.tenants) if (!S.tenants[t]) { const d = D.week1.tenants[t], l = lotByAddress(d.house); S.tenants[t] = { house: l ? l.id : null, pts: d.points != null ? d.points : (d.hearts || 0) * 20, due: 0, paid: 0, chatDay: 0, pick: { day: 0, gain: 0 } }; }
  F.prepare();
  N.register();
  WS.fields();                                     // random tenants' wants and secrets: an old save picks them here
  FX.ensure();                                     // Fix It Up: an old save's houses get starting grades from the map, and nothing else changes
  MILES.loaded();                                  // (Fern) an old save: what's already done counts, quietly
  NOTICE.loaded();
}
// the rest of the day going by fast (daypass.js) is only for show: while it runs nothing is saved, no time passes and no text
// arrives; afterwards the save is put back exactly as it was and nextDay() works everything out as always (Kip)
export const SHOW = { on: false };
export function save() { if (SHOW.on) return; store.save(S); }

// ---------------------------------------------------------------- the day loop
export function flag(f) { return S.flags[f] != null; }
// you looked in at a house today before noon (houseview.js open): Dot's text about her bathroom only comes if you did (Fern)
export function sawHouse(lotId) { if (SHOW.on || !S || hour() >= 12) return; S.saw = S.saw && S.saw.day === S.day ? S.saw : { day: S.day, l: [] }; if (!S.saw.l.includes(lotId)) S.saw.l.push(lotId); }
const saw = t => !!(S.saw && S.saw.day === S.day && S.tenants[t] && S.saw.l.includes(S.tenants[t].house));
function needsOk(e) {
  if (e.looked && !saw(e.looked)) return false;
  if (e.needs && e.needs.some(f => !flag(f))) return false;
  if (e.needs_not && e.needs_not.some(f => flag(f))) return false;
  if (e.when && !SPK.matches(e.when, e.from, { time: e._time })) return false;
  return true;
}
export function findEvent(id) {
  if (S && S.msgs.dyn && S.msgs.dyn[id]) return S.msgs.dyn[id];
  for (const d of D.week1.days) for (const e of d.events) if (e.id === id) return e;
  const p = (D.week1.pool || []).find(e => e.id === id);
  return p || SPK.textEvent(id);
}
const SLOTS = ['morning', 'midday', 'midday', 'evening', 'evening'];

function startDay(first) {
  const d = S.day;
  S.news = [];
  S.clock = 7;
  // contractor jobs finishing, problems getting worse
  for (const p of S.problems.slice()) {
    if (p.fixAt && p.fixAt <= d) {
      const who = p.crew || 'Steve';
      FX.cardFixed(p, true); removeProblem(p, true);
      if (who === 'Pete') for (const t of tenantsIn(p.house)) addPts(t, 2);
      remember(who === 'Pete' ? 'fixed_pete' : 'fixed_steve', { who: who.toLowerCase(), house: p.house, type: p.type, ok: true });
      LV.addXP(10, 'fixes');
      S.news.push({ t: 'fix', text: `${who} fixed the ${D.game.problems[p.type].title.toLowerCase()} at ${lot(p.house).address}.${who === 'Pete' ? ' He also oiled every hinge. Nobody asked.' : ''}` });
      continue;
    }
    if (!first && d > p.opened && (d - p.opened) % 3 === 0 && p.stage < 3 && !p.fixAt && !RULES.hold(p)) {      // (a house rule: they tell you a day sooner, Basil)
      p.stage++;
      for (const t of tenantsIn(p.house)) S.tenants[t].pts = Math.max(0, S.tenants[t].pts - Math.round(4 * (PERK.on(p.house, 'walls') || 1) * CREDIT.fuss(t)));      // (thick walls: easier to live with, Basil; high scores complain sooner, Fern)
      S.news.push({ t: 'bad', text: `${D.game.problems[p.type].title} at ${lot(p.house).address} got worse (stage ${p.stage} of 3).` });
      if (p.stage === 3 && owned(p.house)) R.add(-4, 'ignores', `Let the ${D.game.problems[p.type].title.toLowerCase()} at ${lot(p.house).address} turn into a disaster`);
    }
    if (owned(p.house) && p.stage >= 2 && !p.fixAt) R.add(-0.5);
  }
  for (const r of (S.reopen || []).filter(r => r.day <= d)) {
    if (r.holds || !owned(r.house)) continue;
    if (r.by === 'you') {   // round 8: a so-so repair of your own (fixPlayed) that didn't last
      if (problemsAt(r.house).some(q => q.type === r.type)) continue;
      openProblem(r.house, r.type, 'your quick fix gave up'); S.news.push({ t: 'bad', text: `Your quick fix on the ${D.game.problems[r.type].title.toLowerCase()} at ${lot(r.house).address} gave up.` });
      remember('diy_gave_up', { who: 'you', house: r.house, type: r.type, ok: false }); continue;
    }
    openProblem(r.house, r.type, 'Bob\'s patch gave up'); R.add(-2, 'liar', `Bob's patch gave up at ${lot(r.house).address}. You'd said it was fixed`);
    remember('bob_failed', { who: 'bob', house: r.house, type: r.type, ok: false });
  }
  for (const r of (S.reopen || []).filter(r => r.day <= d && r.holds && r.by !== 'you')) S.news.push({ t: 'good', text: `Bob's patch at ${lot(r.house).address} is holding. Against all odds.` });
  S.reopen = (S.reopen || []).filter(r => r.day > d);
  FX.daily(d, S.news, { first, wearAt });           // Fix It Up: crews finishing, wear, repairs left too long
  // a fresh small problem now and then (not in the first two days); rough tenants break things faster
  if (d >= 3) for (const id of S.owned) {
    if (problemsAt(id).length || !tenantsIn(id).length) continue;
    if (FX.on && FX.isHouse(id)) { const ty = FX.cardRoll(id, rand(d * 31 + id.length * 7 + id.charCodeAt(id.length - 1)), rand(d * 17 + id.length), wearAt(id)); if (ty) openProblem(id, ty, 'new'); continue; }   // Fix It Up: worn parts break more often
    if (rand(d * 31 + id.length * 7 + id.charCodeAt(id.length - 1)) < 0.14 * wearAt(id)) {
      const types = Object.keys(D.game.problems).filter(k => k !== 'cold_shower');
      openProblem(id, types[Math.floor(rand(d * 17 + id.length) * types.length)], 'new');
    }
  }
  // texts that sat unanswered for two days count as ignored
  for (const who in S.msgs.pending) for (const id of S.msgs.pending[who]) if (S.msgs.done[id] != null && d - S.msgs.done[id] >= 2) did('ignored_text');
  rentDay(d);
  if (!first) moods(d);
  SO.morning(d, S.news);
  if (!first) NOTICE.morning(d, S.news);           // whoever's seven days are up goes now
  if (!first) LG.morning(S.news);                  // legends' stories first, so a legend's last step plays on their last day
  N.morning(S.news);
  if (!first) DATE.morning(d, S.news);
  if (!first) WS.morning(S.news);                        // at most one new step of somebody's want or secret a day
  MK.morning(d, S.news, first);
  if (!first) OWN.morning(d, S.news);              // your businesses: yesterday's money, worked out once
  if (!first) for (const f of mornings) { try { f(d, S.news); } catch (e) { console.error('morning', e); } }      // (Fern)
  if (!first) FX.dayOffers(d, S.news);             // round 9: maybe Holiday Lights or Snow Day at one house (after everything that could rule it out)
  // today-only listings expire
  for (const id in S.today) if (S.today[id] < d) { delete S.today[id]; if (!owned(id)) delete S.sale[id]; }
  // queue today's texts: the week's story, follow-ups, triggered ones, then everyday texts
  S.msgs.queue = S.msgs.queue.filter(q => !(q.sp && q.day < d - 1));
  const day = D.week1.days.find(x => x.day === d);
  const follow = new Set((D.week1.pool || []).map(e => e.id));
  if (day) for (const e of day.events) if (!follow.has(e.id) && !NOTICE.skip(e)) S.msgs.queue.push({ id: e.id, at: e.at || 'morning', day: d });
  for (const f of S.msgs.follow.filter(f => f.day <= d)) {
    if (S.msgs.queue.some(q => q.id === f.id && q.day === d)) continue;
    const e = findEvent(f.id);
    S.msgs.queue.push({ id: f.id, at: (e && e.at) || (e && e.speech ? SLOTS[Math.floor(rand(d * 13 + f.id.length) * SLOTS.length)] : 'morning'), day: d, roll: true, again: !!f.again, sp: !!(e && e.speech) });
  }
  S.msgs.follow = S.msgs.follow.filter(f => f.day > d);
  for (const e of D.week1.pool || []) if (e.trigger && S.flags[e.trigger] != null && S.flags[e.trigger] < d && !S.msgs.done[e.id] && !NOTICE.skip(e) && !S.msgs.queue.some(q => q.id === e.id)) S.msgs.queue.push({ id: e.id, at: e.at || 'morning', day: d, roll: true });
  everyday(d);
  deliver();
}

// ---------------------------------------------------------------- everyday texts: 1 to 3 a day across everybody, forever
function textSenders() {
  const out = new Set(['grandma']);
  for (const t in S.tenants) if (S.tenants[t].house && owned(S.tenants[t].house)) out.add(t);
  return [...out].filter(w => SPK.has(w));
}
// somebody you're ignoring pokes their old thread now and then (no new thread, no new buttons): at most one a day, each person every 5 days
function nudges(d) {
  const L0 = (D.game.life || {}).nudge; if (!L0) return;
  const nd = S.msgs.nudge || (S.msgs.nudge = {});
  const who = Object.keys(S.msgs.pending).filter(w => !NOTICE.on(w) && !NOTICE.away(w)).filter(w => !(realOf(w) && realWriter(w) !== w)).filter(w => (S.msgs.pending[w] || []).some(id => S.msgs.done[id] != null && d - S.msgs.done[id] >= 3) && d - (nd[w] || 0) >= 5);
  if (!who.length) return;
  const w = who.sort((a, b) => (nd[a] || 0) - (nd[b] || 0))[0];
  nd[w] = d;
  const n = (S.msgs.nudgeN = (S.msgs.nudgeN || 0) + 1);
  const id = 'nudge_' + w + '_' + d;
  const L = realOf(w) ? lifeOf(w, 'nudge') : L0; if (!L || !(L.say || []).length) return;   // the real five only ever say their own words
  S.msgs.dyn[id] = { id, from: w, at: SLOTS[n % SLOTS.length], bubbles: bubs(L.say[(n + w.length) % L.say.length]).map(b => voiceize(w, b)), replies: [] };
  S.msgs.queue.push({ id, at: S.msgs.dyn[id].at, day: d });
}
// the first week isn't loud: about three texts a day. Repairs, rent, money and answers always come on their day; a story text marked "wait" in
// data/week1.json goes to the next day with room, and everyday texts only fill what's left. From day 10 on it's as it was (Basil)
const EASY = { days: 9, most: 3 };
const comes = q => { const e = findEvent(q.id); return !!e && q.day <= S.day && (!S.msgs.done[q.id] || !!q.again) && !NOTICE.skip(e) && (!!e.looked || needsOk(e)); };      // (looked: only known by noon, so there's room kept for it)
const room = () => EASY.most - S.msgs.queue.filter(comes).length;
function spread(d) {
  const L = S.msgs.queue.filter(comes), waits = L.filter(q => (findEvent(q.id) || {}).wait), late = q => q.at === 'evening' || q.at === 'night'; let n = EASY.most - (L.length - waits.length);
  // an evening one is often read the next morning, so tomorrow needs room for it too
  const known = ((D.week1.days.find(x => x.day === d + 1) || {}).events || []).filter(e => !e.wait && !NOTICE.skip(e) && needsOk(e)).length + S.msgs.follow.filter(f => f.day === d + 1).length; let m = EASY.most - known;
  for (const q of waits) if (n < 1 || (late(q) && m < 1)) q.day = d + 1; else { n--; if (late(q)) m--; }
}
function everyday(d) {
  const easy = d <= EASY.days; if (easy) spread(d);
  if (!easy || room() > 0) nudges(d);
  myPetMorning(d);
  const story = S.msgs.queue.filter(q => q.day === d && !q.sp).length;
  let n = 1 + Math.floor(rand(d * 7 + 5 + (S.seed % 997)) * 3);
  if (story >= 4) n = 0; else if (story >= 2) n = Math.min(n, 1);
  if (easy) n = Math.min(n, Math.max(0, room()));
  if (!n) return;
  const last = S.msgs.last || (S.msgs.last = {});
  const queuedFrom = new Set(S.msgs.queue.map(q => { const e = findEvent(q.id); return e && e.from; }));
  const who = textSenders().filter(w => !(S.msgs.pending[w] || []).length && !queuedFrom.has(w))
    .sort((a, b) => (last[a] || 0) - (last[b] || 0) || Math.random() - 0.5);
  let got = 0;
  for (const w of who) {
    if (got >= n) break;
    const slot = SLOTS[Math.floor(rand(d * 11 + got * 3 + w.length) * SLOTS.length)];
    // now and then a hand-written unreadable one from a made person (texting.js keeps it to about 1 in 8)
    const house = S.tenants[w] && S.tenants[w].house;
    const g = F.isMade(w) ? F.garbled(w, S.problems.filter(p => p.house === house).map(p => p.type)) : null;
    if (g) { S.msgs.dyn[g.id] = g; S.msgs.queue.push({ id: g.id, at: slot, day: d, sp: true }); last[w] = d; got++; continue; }
    let t = SPK.textFor(w, { time: slot }), at = slot;
    if (!t) { t = SPK.textFor(w, { time: 'night' }); at = 'night'; }
    if (!t) continue;
    if (t.when && t.when.time) at = Array.isArray(t.when.time) ? (t.when.time.includes(slot) ? slot : t.when.time[0]) : t.when.time;
    S.msgs.queue.push({ id: t.id, at, day: d, sp: true });
    last[w] = d; got++;
  }
}

const AT = { morning: 0, midday: 12, evening: 17, night: 99 };
export function deliver(all) {
  if (SHOW.on) return;
  const got = [];
  const h = hour(), night = S.energy <= 0;
  for (const q of S.msgs.queue.slice().sort((a, b) => a.day - b.day || (AT[a.at] || 0) - (AT[b.at] || 0))) {      // in the order they'd come
    if (q.day > S.day) continue;
    if (!all && !night && h < AT[q.at || 'morning']) continue;
    if (S.msgs.done[q.id] && !q.again) { S.msgs.queue.splice(S.msgs.queue.indexOf(q), 1); continue; }
    const e = findEvent(q.id);
    if (!e) { S.msgs.queue.splice(S.msgs.queue.indexOf(q), 1); continue; }
    if (NOTICE.skip(e)) { S.msgs.queue.splice(S.msgs.queue.indexOf(q), 1); continue; }
    if (!all && DATE.person(e.from)) continue;       // out on a date: it waits till they're done
    // never two everyday threads at once for one person: it waits until they've had an answer
    if (q.sp && (S.msgs.pending[e.from] || []).length) { if (all) q.day = S.day + 1; continue; }
    S.msgs.queue.splice(S.msgs.queue.indexOf(q), 1);
    e._time = night || all ? 'night' : timeNow();
    if (!needsOk(e) && !(q.sp && q.at === 'night')) { e._time = null; continue; }
    e._time = null;
    if (q.roll && e.chance != null && Math.random() > e.chance) continue;
    // stamped with the time it was due: an evening text that slipped past while you were busy still says 5:40pm
    let hr = null;
    if (q.at === 'night' && (all || night)) hr = C.nightHour(S.seed, S.day * 31 + q.id.length);
    else if (all || night) hr = Math.min(21.5, Math.max(AT[q.at] || 7, Math.min(h, 21.5)) + (q.at && q.at !== 'morning' ? C.hash(S.seed, S.day * 7 + q.id.length) * 1.5 : 0));
    got.push(receive(e, hr));
  }
  if (got.length) emit('texts', got);
  return got;
}

function thread(who) {
  if (!S.msgs.threads[who]) S.msgs.threads[who] = [];
  S.msgs.order = [who].concat(S.msgs.order.filter(x => x !== who));
  return S.msgs.threads[who];
}
// a text arrives; its words are filled in now, so the weather and the clock are the real ones
function receive(e, hr) {
  e = F.typed(e);                                  // a made person's own way of typing (texting.js); the answer is what's shown and saved
  S.msgs.done[e.id] = S.day;
  const th = thread(e.from);
  const at = hr != null ? hr : hour();
  const on = S.day + (at >= 24 ? 1 : 0);           // 1:27am is already the next day
  th.push({ s: 'sys', t: `Day ${on} · ${weekday(on)} · ${C.clockText(at)}` });
  if (e.lead) th.push({ s: 'sys', t: e.lead });     // a legend's note or visit says so first
  e._hr = at;
  const bubbles = SPK.fillAll(e.bubbles, { hour: at });
  // a bubble that's all *stars* is what happens, not speech
  for (const b of bubbles) th.push(/^\*[^*]+\*$/.test(b.trim()) ? { s: 'sys', t: b.trim().slice(1, -1) } : { s: 'them', t: b });
  if (e.replies && e.replies.length) { const p = S.msgs.pending[e.from] || (S.msgs.pending[e.from] = []); if (!p.includes(e.id)) p.push(e.id); }
  S.msgs.unread[e.from] = (S.msgs.unread[e.from] || 0) + 1;
  const ep = D.game.event_problems[e.id];
  if (ep) openProblem(ep.house, ep.type, 'text', e.from);
  if (e.opens && S.tenants[e.from] && S.tenants[e.from].house) openProblem(S.tenants[e.from].house, e.opens, 'text', e.from);   // a thumbs-up text that came back about something broken
  const out = Object.assign({}, e, { bubbles, hr: at }); delete e._hr;
  return out;
}
export function unreadCount() { let n = 0; for (const k in S.msgs.unread) n += S.msgs.unread[k] ? 1 : 0; return n; }
export const pendingList = who => (S.msgs.pending[who] || []);
export function pendingCount() { let n = 0; for (const w in S.msgs.pending) n += S.msgs.pending[w].length; return n; }
// the oldest text from this person still waiting for an answer
export function pendingEvent(who) {
  const l = S.msgs.pending[who];
  while (l && l.length) { const e = findEvent(l[0]); if (e) return e; l.shift(); }
  if (l) delete S.msgs.pending[who];
  return null;
}
function dropPending(who, id) {
  const l = S.msgs.pending[who]; if (!l) return;
  const i = l.indexOf(id); if (i >= 0) l.splice(i, 1);
  if (!l.length) delete S.msgs.pending[who];
}

export function reply(who, idx) {
  const e = pendingEvent(who);
  if (!e) return null;
  const r = e.replies[idx];
  if (!r) return null;
  const th = thread(who);
  th.push({ s: 'me', t: SPK.fill(r.label, SPK.textDay(e)) });
  dropPending(who, e.id);
  if (((r.effects || {}).cash || 0) < 0 && S.cash < -r.effects.cash) return null;      // can't pay, can't pick it
  if (e.story && !(e.tst ? WS.answer(e) : LG.answer(e))) { save(); emit('change'); return { r, fx: [] }; }   // the story already went on without this answer
  if (S.tenants[who]) S.tenants[who].talkDay = S.day;      // an answer counts as talking to them (social.js lastTalk, Fern)
  const fx = applyEffects(r.effects || {}, e);
  if (e.story && !e.tst) LG.afterAnswer(e);
  for (const b of SPK.fillAll(r.then, SPK.textDay(e))) th.push({ s: 'them', t: b });
  const more = F.settled(r, e);                    // "Huh?": they try again right away; a right guess opens the problem
  for (const b of more.say) th.push({ s: 'them', t: SPK.fill(b) });
  if (more.opens && S.tenants[who] && S.tenants[who].house) openProblem(S.tenants[who].house, more.opens, 'text', who);
  if (r.next && r.next.id) S.msgs.follow.push({ id: r.next.id, day: S.day + (r.next.in_days || 1), again: true });
  const hs = Object.values((r.effects || {}).hearts || {}).reduce((a, b) => a + b, 0);
  if (hs <= -3) R.add(-1, null, `Snapped at ${senderName(who)}`);
  else if (hs >= 6) R.add(1, 'kind', `Did right by ${senderName(who)}`);
  if (!r.huh) passTime(10);
  save();
  emit('change');
  return { r, fx };
}

export const PROMISE = { said: () => {} };      // you told somebody you'd see to their house (onit.js, Fern)
export function applyEffects(fx, e) {
  const out = [];
  // everyday texts share the small-talk budget with chats (+12 a week each); the week's story texts don't
  // (a text is only talk: its friendship counts half; doing things counts in full)
  if (fx.hearts) for (const t in fx.hearts) { const n = fx.hearts[t] > 0 && e && !e.story ? Math.ceil(fx.hearts[t] / 2) : fx.hearts[t]; if (e && e.speech && n > 0) chatGain(t, n); else addPts(t, n); out.push({ t, pts: n }); }
  if (fx.cash) addCash(fx.cash);
  if (fx.energy) spendEnergy(-fx.energy, true);
  if (fx.flags) for (const f of fx.flags) setFlag(f);
  if (fx.rep) R.add(fx.rep, fx.mark || null, fx.rep_note || null);
  else if (fx.mark) R.add(0, fx.mark);
  // "repair": the text's own problem gets fixed this way, already paid for by the reply's cash
  if (fx.repair && e) {
    const ep = D.game.event_problems[e.id];
    const p = ep ? S.problems.find(x => x.house === ep.house && x.type === ep.type) : S.problems.find(x => x.house === (S.tenants[e.from] || {}).house);
    if (p) fix(p, fx.repair, { paid: true });
  }
  if (fx.lease && e) N_lease(fx.lease, e);
  if (fx.mm) DATE.reply(fx.mm);
  if (fx.nt) NOTICE.reply(fx.nt);
  if (fx.letter) LETTERS.answered(fx.letter, e);      // (Fern)
  // a legend's "fix": one perfect repair at their house, already paid for (nothing if nothing's broken)
  if (fx.lgfix && e) { const h = (S.tenants[e.from] || {}).house; const ps = S.problems.filter(x => x.house === h).sort((a, b) => b.stage - a.stage); for (const p of ps.slice(0, fx.lgfix)) fix(p, 'pro', { paid: true }); }
  if (fx.phildoes && e) philDoesIt(e);
  if (fx.stay && e) { const st = S.tenants[e.from]; if (st) { st.sour = Math.max(0, (st.sour || 0) - fx.stay); if (st.leaving) { st.leaving = 0; } PROMISE.said(e.from); } }
  return out;
}
export function setFlag(f) {
  if (S.flags[f] != null) return;
  S.flags[f] = S.day;
  // story flags that sort out a problem
  for (const p of S.problems.slice()) {
    const def = D.game.problems[p.type];
    if (def.cheap_flag === f || def.fix_flag === f) removeProblem(p);
    if (def.pro_flag === f) p.fixAt = S.day + 1;
  }
}
export function addPts(t, n) {
  const st = S.tenants[t]; if (!st) return;
  if (n > 0 && (st.pts || 0) >= 80) n = Math.ceil(n / 2);      // above 4 hearts, all gains are halved: best friends take work
  st.pts = Math.max(0, Math.min(100, (st.pts || 0) + n));
  // a new heart (higher than they've ever been with you) is worth XP
  const h = Math.floor(st.pts / 20);
  if (st.hx == null) st.hx = Math.max(1, h);
  if (h > st.hx) { if (st.house && owned(st.house)) { LV.addXP(15 * (h - st.hx), 'hearts'); remember('new_heart', { who: t, hearts: h }); } st.hx = h; }
}
// small talk (the daily chat and everyday texts): at most +12 a week each person (SYSTEM 10.3 says +10 from chats)
export function chatGain(t, n) {
  const st = S.tenants[t]; if (!st) return 0;
  if (n > 0) {
    const wk = Math.floor((S.day - 1) / 7);
    if (!st.chatWk || st.chatWk.wk !== wk) st.chatWk = { wk, sum: 0 };
    n = Math.max(0, Math.min(n, 12 - st.chatWk.sum)); st.chatWk.sum += n;
  }
  addPts(t, n);
  return n;
}
export function addCash(n) { S.cash = Math.round((S.cash + n) * 100) / 100; emit('cash', n); }

export function spendEnergy(n, borrow) {
  if (n <= 0) { S.energy = Math.min(S.maxEnergy + 3, S.energy - n); emit('energy'); return true; }
  if (S.energy >= n) S.energy -= n;
  else if (borrow) { S.debt += n - S.energy; S.energy = 0; }
  else return false;
  emit('energy');
  deliver();
  return true;
}

export function nextDay() {
  DATE.before();
  deliver(true);
  memNow();
  S.yest = S.mem; S.yest.cash = S.cash; S.yest.rep = R.score();
  S.day++;
  S.mem = { day: S.day, did: {}, log: [] };
  S.energy = Math.max(1, S.maxEnergy - (S.debt || 0));
  S.debt = 0;
  for (const t in S.tenants) S.tenants[t].grabs = [];
  for (const id in S.msgs.dyn) if (S.msgs.done[id] != null && S.day - S.msgs.done[id] > 21 && !Object.values(S.msgs.pending).some(l => l.includes(id))) delete S.msgs.dyn[id];
  S._night = true;
  try { startDay(false); } finally { S._night = false; }
  save();
  emit('day');
  MILES.morning();                                 // (Fern) one big first, if there's one waiting, is the top story
}

// ---------------------------------------------------------------- rent: due on each tenant's day; unhappy tenants pay late
function paysOdds(t) {
  if (DATE.couple(t)) return 1;
  const td = tdef(t), st = S.tenants[t];
  const h = td.household && N.hhDef(td.household);
  let p = h ? (h.pays != null ? h.pays : 0.95) : 0.98;
  if (hearts(t) >= 3) p += 0.03;
  if (hearts(t) < 1) p -= 0.08;
  p = CREDIT.odds(t, p);                           // (Fern) their credit score, before being fed up is added on
  if ((st.sour || 0) >= 3) p -= 0.35;
  if ((st.warn || 0) >= 2) p -= 0.25;
  return Math.max(0.05, Math.min(1, p));
}
export const fmtMoney = n => '$' + (Math.round(n * 100) % 100 ? (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(n).toLocaleString('en-US'));
// happy tenants pay a day early now and then: 35% at 3 hearts, 60% at 4, 85% at 5 (and the forecast says so)
export function earlyOdds(t) { const h = Math.floor(hearts(t) + 0.001); return (h >= 5 ? 0.85 : h >= 4 ? 0.6 : h >= 3 ? 0.35 : 0) + RULES.early(t); }
// fed-up tenants with something bad broken hold back a quarter of the rent until it's fixed (the forecast warns a day ahead)
export function holdBack(t) {
  const st = S.tenants[t]; if (!st || !st.house || (st.sour || 0) < 3) return null;
  const p = problemsAt(st.house).filter(q => q.stage >= 2 && !q.fixAt).sort((a, b) => b.stage - a.stage)[0];
  return p ? { p, title: (D.game.problems[p.type] || {}).title || 'the broken thing', cut: 0.25 } : null;
}
function payIn(t, amt, kind) {
  const st = S.tenants[t], hb = holdBack(t);
  if (hb) {
    const kept = Math.round(amt * hb.cut * 100) / 100; amt = Math.round((amt - kept) * 100) / 100;
    S.news.push({ t: 'bad', text: `${cast(t).name} held back ${fmtMoney(kept)} until the ${String(hb.title).toLowerCase()} is fixed.` });
    remember('rent_held', { who: t, amt: kept });
  }
  st.due = (st.due || 0) + amt;
  return amt;
}
function rentDay(d) {
  const wd = ((d - 1) % 7) + 1, tomorrow = (wd % 7) + 1;
  for (const t in S.tenants) {
    const td = tdef(t), st = S.tenants[t];
    if (!td || !st.house || !owned(st.house)) continue;
    if (st.late && st.late.day <= d) { const got = payIn(t, st.late.amt); S.news.push({ t: 'rent', text: `${cast(t).name}'s rent came in late: ${fmtMoney(got)}.` }); remember('rent_late_in', { who: t, amt: got }); st.late = null; }
    if (td.rent_day === tomorrow && st.since !== d && !st.late && st.early !== d + 1 && !STUFF.on(t) && (Math.random() < earlyOdds(t) || (t === 'roni' && d === 4))) {   // Roni's day-4 text: "a day early. like always"
      st.early = d + 1; const amt = STUFF.due(t, rentOf(t));
      st.due = (st.due || 0) + amt;
      S.news.push({ t: 'good', text: `${cast(t).name} paid a day early: ${fmtMoney(amt)}. ♥` });
      remember('paid_early', { who: t, amt }); S.did.paid_early = d; CREDIT.paid(t, true);
      continue;
    }
    if (td.rent_day !== wd) continue;
    if (st.since === d) continue;
    if (st.early === d) { st.early = 0; continue; }
    const amt = STUFF.due(t, rentOf(t)); if (STUFF.hold(t, amt)) continue;
    if (Math.random() < paysOdds(t)) { const got = payIn(t, amt); if (got > 0) { S.news.push({ t: 'rent', text: `${cast(t).name}'s rent is ready: ${fmtMoney(got)}.` }); remember('rent_day', { who: t, amt: got }); } CREDIT.paid(t, true); }
    else { const late = 1 + Math.floor(Math.random() * 3); st.late = { amt, day: d + late }; st.lates = (st.lates || 0) + 1; S.news.push({ t: 'bad', text: realOf(t) ? `${cast(t).name}'s rent is late.` : `${cast(t).name}'s rent is late. "${late === 1 ? 'Tomorrow' : 'A couple of days'}," apparently.` }); remember('late_rent', { who: t, amt }); CREDIT.paid(t, false); }
  }
}
// unhappy tenants: late rent, then a warning, then a second warning, then notice, then gone
function moods(d) {
  const realDone = {};
  for (const t in S.tenants) {
    const st = S.tenants[t], td = tdef(t);
    if (!td || !st.house || !owned(st.house) || NOTICE.on(t)) continue;
    if (realOf(t)) { if (!realDone[st.house]) { realDone[st.house] = 1; realMoods(t, d); } continue; }
    const h = td.household && N.hhDef(td.household);
    const unhappy = (st.pts || 0) < 10 || problemsAt(st.house).some(p => p.stage >= 3 && !p.fixAt);
    if (unhappy) st.sour = (st.sour || 0) + R.patience(h ? h.likes : 'any') * CREDIT.fuss(t);
    else st.sour = Math.max(0, (st.sour || 0) - 2);
    const sour = st.sour || 0;
    if (sour >= 5 && !st.warn) { st.warn = 1; lifeText(t, 'warn1'); }
    else if (sour >= 10 && st.warn === 1) { st.warn = 2; lifeText(t, 'warn2'); }
    // new tenants can leave; the people who came with the houses dig in instead (late rent every week, never gone)
    else if (sour >= 15 && st.warn === 2 && !st.leaving && td.newcomer) { st.warn = 3; st.leaving = d + 3; lifeText(t, 'notice'); }
    if (!sour) st.warn = 0;
    if (st.leaving && d >= st.leaving) {
      st.leaving = 0;
      if (sour >= 10) {
        R.add(-5, 'ignores', `${cast(t).name} moved out unhappy`);
        did('evicted');
        if (h) N.moveOut(h.id, 'unhappy', S.news);
        else { st.house = null; st.left = d; st.due = 0; S.news.push({ t: 'bad', text: `${cast(t).name} moved out. They weren't happy there.` }); }
      } else { st.warn = 0; lifeText(t, 'stays'); }
    }
  }
}
// ---------------------------------------------------------- the real five (Phil, the Baileys, Hannah, Alexis, Pablo): nobody leaves by accident
// Rook 2026-12-21. Once per house, from the one who writes for them (the Baileys: Dez). Only something really broken (a stage 3 problem
// nobody's booked) sours them; low hearts alone never sends a warning. Two warnings at most, never notice, never moving out over it.
// When the house is put right after a warning, "stays" goes out. Their words are their own: legends.json <legend>.life, or nothing at all.
const REAL5 = ['phil', 'baileys', 'hannah', 'alexis', 'pablo'];
export const realOf = who => { const m = String(who || '').match(/^lg_([a-z]+)(?:_|$)/); return m && REAL5.includes(m[1]) ? m[1] : null; };
const bubs = x => (Array.isArray(x) ? x : [x]).filter(s => typeof s === 'string' && s);   // a list inside say or then: bubbles in a row
export function lifeOf(who, kind) {
  const k = realOf(who); if (!k) return (D.game.life || {})[kind] || null;
  const L = ((F.PM && F.PM.PM && F.PM.PM.legends) || {})[k] || {}, life = L.life && !Array.isArray(L.life) ? L.life : null;
  const x = life && life[kind]; return x && (x.say || []).length ? x : null;
}
// who writes for a real household: legends.json <legend>.life.from ("dez"), else the first grown-up who lives there
export function realWriter(who) {
  const k = realOf(who); if (!k) return who;
  const ids = Object.keys(S.tenants).filter(t => realOf(t) === k && S.tenants[t].house), L = ((F.PM && F.PM.PM && F.PM.PM.legends) || {})[k] || {}, f = L.life && L.life.from;
  const by = f && ids.find(t => t === 'lg_' + k + '_' + String(f).toLowerCase());
  return by || ids.find(t => !/_(dani|madi)$/.test(t)) || who;
}
const reallyBroken = lotId => problemsAt(lotId).some(p => p.stage >= 3 && !p.fixAt);
function realMoods(t, d) {
  const w = realWriter(t), st = S.tenants[w] || S.tenants[t], house = st.house, td = tdef(w), h = td && td.household && N.hhDef(td.household);
  st.leaving = 0;
  if (reallyBroken(house)) st.sour = (st.sour || 0) + R.patience(h ? h.likes : 'any');
  else st.sour = Math.max(0, (st.sour || 0) - 2);
  const sour = st.sour || 0;
  if (sour >= 5 && !st.warn) { st.warn = 1; st.warnDay = d; lifeText(w, 'warn1'); }
  else if (sour >= 10 && st.warn === 1) { st.warn = 2; st.warnDay = d; lifeText(w, 'warn2'); }
  else if (st.warn && !reallyBroken(house) && !problemsAt(house).some(p => p.stage >= 2 && !p.fixAt)) { st.warn = 0; st.sour = 0; lifeText(w, 'stays'); }
}
// Phil's "Can't you just do it?": he does the worst thing in his house that night, free, once per warning
function philDoesIt(e) {
  const st = S.tenants[e.from]; if (!st || !st.house) return;
  const key = (st.warnDay || 0) + ':' + (st.warn || 0); if (st.philDid === key) return; st.philDid = key;
  const p = problemsAt(st.house).filter(q => !q.fixAt).sort((a, b) => b.stage - a.stage)[0]; if (!p) return;
  p.fixAt = S.day + 1; p.crew = 'Phil';
}
function wearAt(lotId) { let w = null; for (const t of tenantsIn(lotId)) { const td = tdef(t), h = td.household && N.hhDef(td.household); if (h && h.wear != null) w = Math.max(w == null ? 0 : w, h.wear); } return w == null ? 1 : w; }   // wear 0 is no wear at all (the Vanderbucks)

// ---------------------------------------------------------------- texts the game writes itself (moving in, warnings, leases), in the sender's voice
// Alexis starts every separate thing he says with "If I'm being honest" or "Truthfully" (Patty's PM.inVoice; nobody else is touched)
export function voiceize(who, s) { const v = voice0(who, s); try { return F.PM && F.PM.inVoice ? F.PM.inVoice(who, v) : v; } catch (e) { return v; } }
function voice0(who, s) {
  if (F.isMade(who)) return s;                     // made people type their own way (texting.js), never twice
  const v = String((tdef(who) || {}).voice || (D.game.cast[who] || {}).voice || '');
  if (/ALL CAPS/.test(v)) return s.toUpperCase();
  if (/lowercase/.test(v)) return s.toLowerCase().replace(/\.$/, '');
  if (/voice memo/.test(v)) return '▶ ' + String(s).replace(/^▶\s*/, '').replace(/^\d+:\d+\s*/, '').replace(/^['‘’"“](.*)['‘’"”]$/s, '$1');   // a memo: "▶ words", no time, no quote marks
  if (/just 'k'/.test(v)) return s.split('. ')[0].toLowerCase().replace(/\.$/, '') + '. k.';
  if (/emoji/.test(v)) return s + ' ' + ['🙏', '😬', '🫡', '💀', '🏠'][s.length % 5];
  return s;
}
// ---------------------------------------------------------------- Alexis never stops talking (legends.json alexis: one_more_thing, goodbye, follow_up)
// whose talk this is: 'alexis' for Alexis, otherwise null. Only his entry has the lists, so anybody else just says bye
export function chattyOf(who) { const lp = F.legendPerson && F.legendPerson(who); const L = lp && ((F.PM && F.PM.PM && F.PM.PM.legends) || {})[lp.legend]; return L && (L.one_more_thing || []).length ? L : null; }
const plain = x => (Array.isArray(x) ? x : [x]).filter(s => typeof s === 'string' && s);
// one more thing as you go: a list of 1 to 3 bubbles. Shown at least once, sometimes twice, never more than three times a chat
export function oneMoreThing(who) {
  const L = chattyOf(who); if (!L) return null;
  const x = SPK.freshest('omt:' + who, (L.one_more_thing || []).filter(y => plain(y).length), y => 'omt|' + plain(y)[0].slice(0, 30));
  return x ? plain(x).map(b => voiceize(who, SPK.fill(b, { who }))) : null;
}
export const moreThings = who => (chattyOf(who) ? 1 + (Math.random() < 0.45 ? 1 : 0) + (Math.random() < 0.15 ? 1 : 0) : 0);
// what the leave button says with him ("Okay, bye", "I'm in the car"); every other chat says Done
export function goodbyeLabel(who, not) {
  const L = chattyOf(who), list = ((L && L.goodbye) || []).filter(s => typeof s === 'string' && s && s !== not);
  return list.length ? SPK.freshest('bye:' + who, list, s => 'bye|' + s) : null;
}
// after some chats (not all, never twice a day) a text turns up later the same day, picking up where he left off. No replies
export function followUp(who) {
  const L = chattyOf(who); if (!L || !(L.follow_up || []).length) return null;
  S.alexisText = S.alexisText || {}; if (S.alexisText[who] === S.day || Math.random() > 0.55) return null;
  const x = SPK.freshest('fu:' + who, L.follow_up.filter(y => plain(y).length), y => 'fu|' + plain(y)[0].slice(0, 30)); if (!x) return null;
  const h = hour(), at = h < 11 ? 'midday' : h < 16 ? 'evening' : 'night';
  S.alexisText[who] = S.day;
  return dynText(who, 'followup', plain(x).slice(0, 3).map(b => SPK.fill(b, { who })), [], at);
}
export function dynText(from, kind, bubbles, replies, at) {
  const id = 'dyn_' + kind + '_' + from + '_' + S.day + '_' + Math.random().toString(36).slice(2, 5);
  S.msgs.dyn[id] = { id, from, at: at || 'morning', bubbles: bubbles.map(b => voiceize(from, b)), replies: replies.map(r => Object.assign({}, r, { then: (r.then || []).map(b => voiceize(from, b)) })) };
  S.msgs.queue.push({ id, at: at || 'morning', day: S.day });
  return id;
}
// a business's owner offering it to you (biz/own.js, the morning it's first on offer): their own words, no replies
export const bizText = (from, bubbles, lead) => { const id = dynText(from, 'biz', bubbles.map(b => SPK.fill(b)), [], 'morning'); if (lead) S.msgs.dyn[id].lead = lead; return id; };   // lead: said first (the car wash: a note)
const pickOf = (a, k) => a[Math.floor(rand(k) * a.length) % a.length];
const realFx = (who, r) => (realOf(who) === 'phil' && /^Can't you just do it\?$/.test(r.label || '') ? { phildoes: 1 } : {});
function lifeText(t, kind) {
  const L = lifeOf(t, kind);
  if (!L) return;
  const k = S.day * 7 + t.length, all = realOf(t) ? Object.keys(S.tenants).filter(x => realOf(x) === realOf(t) && S.tenants[x].house) : [t];
  const bubbles = bubs(pickOf(L.say, k));
  const replies = (L.replies || []).map(r => Object.assign({}, r, { effects: Object.assign({}, r.effects || {}, r.hearts ? { hearts: Object.fromEntries(all.map(x => [x, r.hearts])) } : {}, realFx(t, r)), then: (r.then || []).length ? bubs(pickOf(r.then, k + 1)) : [] }));
  dynText(t, kind, bubbles, replies, kind === 'notice' ? 'morning' : 'midday');
}
export function welcome(h, lotId) {
  const lead = realWriter(h.people[0].id), L = lifeOf(lead, 'welcome'); if (!L) return;
  const k = S.day + lead.length;
  dynText(lead, 'welcome', bubs(pickOf(L.say, k)).map(b => b.replace('{addr}', lot(lotId).address)), (L.replies || []).map(r => Object.assign({}, r, { effects: Object.assign({}, r.effects || {}, r.hearts ? { hearts: Object.fromEntries(h.people.map(p => [p.id, r.hearts])) } : {}), then: (r.then || []).length ? bubs(pickOf(r.then, k)) : [] })), 'evening');
  S.msgs.queue[S.msgs.queue.length - 1].day = S.day;
}
export function leaseText(h, info) {
  const lead = realWriter(h.people[0].id), L = lifeOf(lead, 'lease'); if (!L) return;
  const happy = h.people.some(p => hearts(p.id) >= 2);
  dynText(lead, 'lease', bubs(pickOf((happy && L.say_happy) || L.say, S.day + lead.length)), L.replies.map(r => Object.assign({}, r, { then: (r.then || []).length ? bubs(pickOf(r.then, S.day + 3)) : [] }, { effects: Object.assign({}, r.effects || {}, { lease: r.lease }, r.hearts ? { hearts: Object.fromEntries(h.people.map(p => [p.id, r.hearts])) } : {}) })), 'midday');
}
// lease answers: renew, renew at more rent, or let them go
function N_lease(kind, e) {
  const td = tdef(e.from), hid = td && td.household, info = hid && S.hh[hid];
  if (!info) return;
  const h = N.hhDef(hid);
  if (kind === 'renew') { info.renew = true; R.add(1, 'fair', `Renewed ${names(h.people.map(p => p.id))} at the same rent`); }
  if (kind === 'raise') {
    const ok = h.people.some(p => hearts(p.id) >= 2) || h.likes === 'strict' || !!realOf(h.people[0].id);   // the Baileys always take it
    if (ok) {
      info.renew = true; info.rent = Math.round(info.rent * 1.1 / 5) * 5;
      info.split = 1; h.people.forEach((p, i) => { tdef(p.id).rent = N.shareOf(info, h.people.length, i); addPts(p.id, -8); });
      R.add(-2, 'gouger', `Raised the rent on ${names(h.people.map(p => p.id))}`);
    } else { info.renew = false; R.add(-1, null, `${names(h.people.map(p => p.id))} wouldn't take a raise`); thread(e.from).push({ s: 'them', t: voiceize(e.from, 'Then we\'re out when the lease is up.') }); }
  }
  if (kind === 'end') { info.renew = false; if (realOf(h.people[0].id)) info.ending = S.day; }   // the only way one of the five leaves over a lease
}

// ---------------------------------------------------------------- money and houses
// ---------------------------------------------------------- friends dropping by (Patty's PM.visiting and PM.visitLine)
// Who's over is Patty's (Hannah at the Baileys' one day a week, Alexis and Pablo at one or the other's most days, only while both
// live in town; dial alexis_pablo 0 turns theirs off). This adds the hours, the same all day and after a load. Houseview draws them:
//   visitorsAt(lotId)  [{id, legend, host, lot, from, until, now}] for today (now: in the house this minute)
//   visitLine(lotId)   {who, line} from Hannah or a Bailey while she's over (baileys.with_hannah), or null
//   pairLine(lotId)    {who, line, answer: {who, line} | null}: Alexis says something, Pablo answers now and then (with_pablo / with_alexis)
//   bearLine(lotId, at) Bear while Hannah's over (baileys.bear.does_hannah, at a spot or any), or null
const legendHouse = k => { const t = Object.keys(S.tenants || {}).find(x => (x === 'lg_' + k || x.startsWith('lg_' + k + '_')) && S.tenants[x].house); return t ? S.tenants[t].house : null; };
const legendPeople = k => Object.keys(S.tenants || {}).filter(x => (x === 'lg_' + k || x.startsWith('lg_' + k + '_')) && S.tenants[x].house);
export function visitsOn(day = S.day) {
  let vs = []; try { vs = F.PM && F.PM.visiting ? F.PM.visiting(day) || [] : []; } catch (e) { vs = []; }
  return vs.map((v, i) => {
    const legend = String(v.guest).replace(/^lg_/, '').replace(/_.*/, ''), host = String(v.host).replace(/^lg_/, '').replace(/_.*/, ''), lot = v.lot || legendHouse(host); if (!lot) return null;
    const k = legend === 'hannah' ? 53 : 71, starts = legend === 'hannah' ? [15, 16] : [9.5, 14], from = starts[Math.floor(C.hash(S.seed, day * k + 5) * starts.length)] + Math.round(C.hash(S.seed, day * k + 9) * 4) / 2;
    return { id: legendPeople(legend)[0] || v.guest, legend, host, lot, from, until: from + 2.5 };
  }).filter(Boolean);
}
export const visitorsAt = lotId => { const h = hour(); return visitsOn().filter(v => v.lot === lotId).map(v => Object.assign({ now: h >= v.from && h < v.until }, v)); };
export const visitingNow = (legend, host) => visitsOn().some(v => v.legend === legend && v.host === host && hour() >= v.from && hour() < v.until);
const okLine = (l, lotId) => !!l && (!F.cleanLot(lotId) || F.lineOk(l));
const said = () => (S.petSaid || (S.petSaid = {}));
const vLine = (id, lotId) => { try { const x = F.PM.visitLine(id, S.day * 97 + Math.floor(hour() * 4), { said: said(), ok: l => okLine(l, lotId) }); return x ? { who: id, line: SPK.fill(x.line) } : null; } catch (e) { return null; } };
export function visitLine(lotId) {
  const v = visitorsAt(lotId).find(x => x.now && x.legend === 'hannah'); if (!v || !F.PM || !F.PM.visitLine) return null;
  const who = [v.id].concat(legendPeople('baileys')), order = who.sort(() => Math.random() - 0.5);
  for (const id of order) { const x = vLine(id, lotId); if (x) return x; }
  return null;
}
export function pairLine(lotId) {
  const v = visitorsAt(lotId).find(x => x.now && (x.legend === 'alexis' || x.legend === 'pablo')); if (!v || !F.PM || !F.PM.visitLine) return null;
  const a = vLine(legendPeople('alexis')[0] || 'lg_alexis', lotId); if (!a) return null;
  const b = Math.random() < 0.4 ? vLine(legendPeople('pablo')[0] || 'lg_pablo', lotId) : null;
  return { who: a.who, line: a.line, answer: b };
}
export function bearLine(lotId, at) {
  if (!visitorsAt(lotId).some(x => x.now && x.legend === 'hannah') || !F.PM || !F.PM.petLine) return null;
  try { const x = F.PM.petLine(legendPeople('baileys')[0] || 'lg_baileys_dez', 'does_hannah', S.day * 89 + Math.floor(hour() * 4), { said: said(), at, ok: l => okLine(l, lotId) }); return x ? { at: at || 'any', line: SPK.fill(x.line) } : null; } catch (e) { return null; }
}
// ---------------------------------------------------------- Bear sits on the Baileys' rent (BA_BEARRENT)
// about one rent in two (they pay weekly, so about once every couple of weeks), never the first. Tap a Bailey to call him off.
// The rent just waits under him: nothing is lost, nothing is late
const baileysIn = lotId => tenantsIn(lotId).filter(t => /^lg_baileys/.test(t));
export function bearOn(lotId) {
  const bs = baileysIn(lotId); if (!bs.length || !rentReadyAt(lotId)) return false;
  const paid = Math.max(...bs.map(t => S.tenants[t].paid || 0)), k = lotId + ':' + paid;
  if (!S.bearRent || S.bearRent.k !== k) {
    S.bearRent = { k, on: paid > 0 && C.hash(S.seed, paid * 977 + 41) < 0.5, off: false };
    if (S.bearRent.on) setFlag('BA_BEARRENT');
  }
  return S.bearRent.on && !S.bearRent.off;
}
export function bearOff(lotId) { if (bearOn(lotId)) S.bearRent.off = true; save(); }
export const baileysAt = baileysIn;
const rentKnown = () => { (S.seen = S.seen || {}).envHint = 1; };        // you've picked rent up, whichever way: no more hint about it
export function collectAll() {
  let sum = 0; const from = [];
  for (const t in S.tenants) {
    const st = S.tenants[t];
    if (owned(st.house) && st.due && !bearOn(st.house)) { sum += st.due; from.push({ t, lot: st.house, amt: st.due }); st.paid++; st.due = 0; }
  }
  for (const id of ROW.ids()) { const amt = ROW.take(id); if (amt) { sum += amt; from.push({ t: null, lot: id, amt }); } }
  if (sum) { addCash(sum - MONEY.share(sum)); LV.addXP(sum / 20, 'rent'); did('rent_day', { amt: sum }); rentKnown(); passTime(5); save(); emit('change'); }
  return { sum, from };
}
export function collectAt(lotId) {
  let sum = 0; if (bearOn(lotId)) return 0; sum += ROW.take(lotId);
  for (const t of tenantsIn(lotId)) { const st = S.tenants[t]; if (st.due) { sum += st.due; st.paid++; st.due = 0; } }
  if (sum) { addCash(sum - MONEY.share(sum)); LV.addXP(sum / 20, 'rent'); did('rent_day', { amt: sum, house: lotId }); rentKnown(); passTime(3); save(); emit('change'); }
  return sum;
}
export function buy(id) {
  const p = priceOf(id);
  if (S.cash < p || MONEY.stop()) return false;
  addCash(-p);
  S.owned.push(id);
  (S.paidFor = S.paidFor || {})[id] = p;   // what it cost, so a sale knows its profit (js/fix/sell.js)
  delete S.sale[id]; delete S.today[id];
  FX.ensure();
  const l = lot(id);
  const m = /^(\d+)\s+(\w+)/.exec(l.address || '');
  if (m && (!l.hood || l.hood === 'midtown')) setFlag(`OWN_${m[1]}_${m[2].toUpperCase()}`);   // the story's flags are Midtown's (another neighborhood can have a 3 Something St too)
  did('bought_house', { house: id });
  LV.addXP(25, 'houses');
  delete S.saleUntil[id];
  // Clem: already living in one house you buy, once a game (peoplemaker.js comesWithHouse)
  const c = F.afterBuy(id, N.settleIn);
  if (c) { S.news = S.news || []; emit('cameWith', { house: id, hh: c }); }
  save(); emit('change');
  return true;
}

// ---------------------------------------------------------------- problems
// Estelle's kind of repair (js/manager.js, Fern): only okay. You pay the parts, and the part itself gets no better
export function okayFix(p, note) {
  addCash(-partsCost(p)); FX.cardFixed(p, false);
  for (const who of tenantsIn(p.house)) for (const id of (S.msgs.pending[who] || []).slice()) { const e = findEvent(id); if (e && e.opens === p.type) { dropPending(who, id); p.from = p.from || who; } }      // a text about it needs no answer now: no hearts, up or down
  if (note && p.from && S.tenants[p.from]) thread(p.from).push({ s: 'sys', t: note });
  removeProblem(p, true);
}
// is this problem part of somebody's story (Roni's shower)
export const storyProblem = p => Object.values(D.game.event_problems || {}).some(x => x.house === p.house && x.type === p.type);
export function openProblem(house, type, why, from) {
  if (S.problems.some(p => p.house === house && p.type === type)) return;
  if (!D.game.problems[type]) return;
  S.problems.push({ id: 'p' + Math.random().toString(36).slice(2, 7), house, type, stage: 1, opened: S.day, why });
  if (from) S.problems[S.problems.length - 1].from = from;      // who texted about it (Fern)
  const ff = D.game.problems[type].fix_flag; if (ff && (S.tenants.dot || {}).house === house) delete S.flags[ff];      // Dot's faucet drips again: she doesn't say it got fixed, and the quarter's off again (Tansy)
  if (why === 'new' || why === 'Bob\'s patch gave up') S.news.push({ t: 'bad', text: `${why === 'new' ? 'New problem' : why}: ${D.game.problems[type].title.toLowerCase()} at ${lot(house).address}.` });
}
// fixed = it really got fixed (by anyone), so the story flag for that fix is set too
export const solved = p => removeProblem(p, true);   // they fixed it themselves (match.js)
function removeProblem(p, fixed) {
  S.problems = S.problems.filter(x => x !== p); closeTextsFor(p);
  const def = D.game.problems[p.type];
  if (fixed && def && def.fix_flag && S.flags[def.fix_flag] == null) S.flags[def.fix_flag] = S.day;
  if (fixed) { S.repaired = (S.repaired || []).filter(r => S.day - r.day <= 5).concat([{ house: p.house, type: p.type, day: S.day }]).slice(-30); }   // (home bit 42)
}
function closeTextsFor(p) {
  for (const id in D.game.event_problems) {
    const ep = D.game.event_problems[id];
    if (ep.house === p.house && ep.type === p.type) {
      for (const who in S.msgs.pending) if (S.msgs.pending[who].includes(id)) { dropPending(who, id); thread(who).push({ s: 'sys', t: '(sorted from the house view)' }); S.msgs.sorted = (S.msgs.sorted || 0) + 1; }
    }
  }
}
export function problemCost(p, how) {
  const def = D.game.problems[p.type];
  const mult = p.stage === 3 ? 2 : p.stage === 2 ? 1.4 : 1;
  if (how === 'pro') return Math.round(def.pro * mult);
  if (how === 'pete') return Math.round(def.pro * mult * 0.8 * (LV.has('pete_deal') ? 0.8 : 1) / 5) * 5;
  if (how === 'cheap') return Math.round(def.cheap * mult);
  if (FX.on) return FX.smallJobEnergy();         // Fix It Up: a small job by hand is one step of a game, 1 energy
  return def.diy + p.stage;          // energy: 2 to 4
}
// parts for doing it yourself: about half what Bob charges. A disaster (stage 3) is too far gone for you.
export function partsCost(p) { const def = D.game.problems[p.type], mult = p.stage === 3 ? 2 : p.stage === 2 ? 1.4 : 1; return Math.round(Math.max(10, Math.round(def.cheap * 0.5 * mult / 5) * 5) * OWNSHOP.parts()); }
export const canDIY = p => (p.stage || 1) < 3;
// honest odds, shown on the buttons. You get better with practice; Bob is Bob.
export const CREW = {
  diy: { name: 'You', when: 'now' }, cheap: { name: 'Bob', when: 'today' }, pro: { name: 'Steve', when: 'tomorrow' }, pete: { name: 'Pete', when: 'in 2 days' }
};
export function fixOdds(p, how) {
  if (how === 'pro' || how === 'pete') return 1;
  const st = p.stage || 1;
  if (how === 'cheap') return [0, 0.75, 0.6, 0.45][st];
  // practice helps up to a point: +3% a fix, at most +15% (85% on small jobs, 65% on bad ones)
  const sk = Math.min(5, (S.skill && S.skill.diy) || 0);
  return st >= 3 ? 0 : Math.min(0.95, [0, 0.7, 0.5][st] + sk * 0.03);
}
export const crewOpen = how => how !== 'pete' || LV.has('pete');
// does this problem get worse tomorrow? (every 3 days from when it opened, unless a crew is booked)
export const worsensIn = p => p.fixAt || p.stage >= 3 ? null : 3 - ((S.day - p.opened) % 3);
function thanksFrom(house, how) {
  for (const t of tenantsIn(house)) { const l = SPK.thanks(t, how === 'pro' || how === 'pete' ? 'steve' : how === 'cheap' ? 'bob' : 'diy'); if (l) return { who: t, text: l }; }
  return null;
}
function fixRep(p) {
  if (!owned(p.house)) return;
  const title = D.game.problems[p.type].title.toLowerCase();
  if (S.day - p.opened <= 1) R.add(2, 'fast', `Fixed the ${title} at ${lot(p.house).address} fast`);
  else R.add(0.5);
}
const townLine = (k, fb) => { const l = SPK.townLines(k); return l.length ? SPK.fill(l[Math.floor(Math.random() * l.length)]) : fb; };
const BOB_GOOD = [
  "Bob fixed it. He came and got you so you could watch it work.",
  "Bob fixed it, and he's left his good flashlight in there somewhere.",
  "Bob fixed it. He had two screws left over, so he taped them to the wall for next time.",
  "Bob fixed it. It sticks a little, so he wrote PUSH HERE on some tape.",
  "Bob fixed it with a part off his own truck. He says the truck doesn't need it till winter.",
  "Bob got it going again. It took him two tries, and he only told you about the one."
];
const BOB_BONUS = [
  "Bob fixed it, and he took care of the {other} while he was in there. He didn't charge for it.",
  "Bob fixed it, and then he couldn't find his keys, so he took care of the {other} while he looked.",
  "Bob fixed it. He went to wash his hands and ended up taking care of the {other}, too."
];
const BOB_WRONG = [
  "Bob went to the wrong house and fixed the {thing} over there. He gives you half your money back.",
  "Bob's sister called and he had to go before he'd started. He gives you half your money back.",
  "Bob took it apart and didn't have the right piece, so he put it back how it was. You get half your money back.",
  "Bob brought the wrong tools. He's very sorry about it, and he gives you half your money back."
];
const DIY_GOOD = ['Fixed it yourself. Mostly with tape. It works.', 'It\'s fixed. It looks worse, but it\'s fixed.', 'You did that. With those hands. Wow.', 'Fixed. You only said one bad word.'];
const DIY_BOTCH = [
  "You got it working, and then you leaned on it. The parts are used up, so you'd need more to try again.",
  "You did it just like the man at the store said, and it still doesn't work. The parts are used up.",
  "It worked until you put the cover back on. You'd need new parts to try again.",
  "You put it together twice and had a piece left over both times. The parts are used up.",
  "You bought the part for a different kind. You'd need the right one to try again."
];
const DIY_WORSE = [
  "Something cracked while you were tightening it. It's worse now, and the parts are used up.",
  "You got it open, and now it won't go back together. It's worse than when you started.",
  "You turned it the wrong way, and you turned it hard. It's worse now.",
  "You followed the picture on the box, and it was a picture of a different one. It's worse now."
];
const PETE_FALLBACK = "Pete's coming in two days. He asked if there's anywhere to park.";
const STEVE_FALLBACK = "Steve's coming tomorrow. He'd like you to leave it just how it is until he's seen it.";
const pickL = a => a[Math.floor(Math.random() * a.length)];
export function fix(p, how, o = {}) {
  const def = D.game.problems[p.type];
  const cost = problemCost(p, how);
  const ts = tenantsIn(p.house);
  const title = def.title.toLowerCase();
  if (how === 'diy') {
    const parts = partsCost(p);
    if (!o.paid && !canDIY(p)) return { ok: false, why: 'Too far gone for tape. Call a pro.' };
    if (!o.paid) {
      if (S.energy < cost) return { ok: false, why: say('noEnergy') };
      if (S.cash < parts) return { ok: false, why: say('noParts') };
      spendEnergy(cost); addCash(-parts);
    }
    const odds = o.paid ? 1 : fixOdds(p, 'diy');
    S.skill.diy = (S.skill.diy || 0) + 1;     // practice, win or lose
    if (Math.random() >= odds) {
      let worse = false;
      if (p.stage < 3 && Math.random() < (p.stage === 2 ? 0.45 : 0.3)) { p.stage++; worse = true; for (const t of ts) addPts(t, -2); }
      did('diy_failed', { who: 'you', house: p.house, type: p.type, ok: false, worse });
      LV.addXP(3, 'fixes');
      save(); emit('change');
      return { ok: true, botched: true, text: pickL(worse ? DIY_WORSE : DIY_BOTCH) };
    }
    ts.forEach(t => addPts(t, 5));
    if (def.fix_flag) setFlag(def.fix_flag);
    if (def.cheap_flag) S.flags[def.cheap_flag] = S.flags[def.cheap_flag] ?? S.day;
    FX.cardFixed(p, true); fixRep(p); did('fixed_diy', { who: 'you', house: p.house, type: p.type, ok: true });
    LV.addXP(12, 'fixes');
    removeProblem(p, true);
    save(); emit('change');
    return { ok: true, text: pickL(DIY_GOOD), thanks: thanksFrom(p.house, 'diy') };
  }
  if (!o.paid) { if (S.cash < cost) return { ok: false, why: say('noCash') }; addCash(-cost); }
  if (how === 'pro' || how === 'pete') {
    const pete = how === 'pete';
    p.fixAt = S.day + (pete ? 2 : 1); p.crew = pete ? 'Pete' : 'Steve';
    ts.forEach(t => addPts(t, 3));
    if (def.pro_flag) S.flags[def.pro_flag] = S.flags[def.pro_flag] ?? S.day;
    if (def.pro_next) S.msgs.follow.push({ id: def.pro_next, day: S.day + 1, again: true });
    fixRep(p); did(pete ? 'booked_pete' : 'booked_steve', { who: pete ? 'pete' : 'steve', house: p.house, type: p.type });
    closeTextsFor(p);
    save(); emit('change');
    return { ok: true, text: pete ? townLine('pete_arrive', PETE_FALLBACK) : townLine('steve_arrive', STEVE_FALLBACK), thanks: thanksFrom(p.house, how) };
  }
  // Bob: today, cheap, a gamble. It might hold, might give up in a few days, might go somewhere odd.
  if (!def.cheap_next && !o.paid && Math.random() < 0.12) {
    addCash(Math.round(cost / 2));
    did('bob_wrong', { who: 'bob', house: p.house, type: p.type, ok: false });
    save(); emit('change');
    return { ok: true, botched: true, text: pickL(BOB_WRONG).replace('{thing}', title) };
  }
  ts.forEach(t => addPts(t, 2));
  if (def.cheap_flag) S.flags[def.cheap_flag] = S.flags[def.cheap_flag] ?? S.day;
  if (def.fix_flag) setFlag(def.fix_flag);
  let text = pickL(BOB_GOOD);
  if (def.cheap_next) S.msgs.follow.push({ id: def.cheap_next, day: S.day + 3, again: true });
  else {
    const holds = Math.random() < fixOdds(p, 'cheap') / 0.88;   // the 12% wrong-house fails are already out of the way
    S.reopen = S.reopen || []; S.reopen.push({ house: p.house, type: p.type, day: S.day + 3, holds });
    const other = S.problems.find(x => x !== p && x.house === p.house && x.stage === 1 && !x.fixAt);
    if (other && Math.random() < 0.15) { removeProblem(other, true); text = pickL(BOB_BONUS).replace('{other}', D.game.problems[other.type].title.toLowerCase()); }
  }
  FX.cardFixed(p, false); fixRep(p); did('fixed_bob', { who: 'bob', house: p.house, type: p.type, ok: true });
  LV.addXP(10, 'fixes');
  removeProblem(p, true);
  save(); emit('change');
  return { ok: true, text, thanks: thanksFrom(p.house, 'cheap') };
}

// round 8: "Me" played as one of the eight repair games (ui_fix.js fixRepair) in place of the roll. result: 'fixed', 'soon' (fixed, but it
// may come back: fix_rules.json cards.repair_soon) or 'broken' (still broken, the parts used up; never worse). The energy went when the game
// started; the parts are paid here. A good or so-so one is a fix by you, the same as one by hand always was (story flags, XP, thanks)
export function fixPlayed(p, result) {
  const def = D.game.problems[p.type], parts = partsCost(p);
  if (!S.problems.includes(p)) return { ok: false, why: 'gone' };
  if (S.cash < parts) return { ok: false, why: say('noParts') };
  addCash(-parts);
  if (result !== 'fixed' && result !== 'soon') {
    S.skill.diy = (S.skill.diy || 0) + 1;
    did('diy_failed', { who: 'you', house: p.house, type: p.type, ok: false, worse: false, played: true });
    LV.addXP(3, 'fixes'); save(); emit('change');
    return { ok: true, botched: true, result: 'broken' };
  }
  const r = fix(p, 'diy', { paid: true });
  if (result === 'soon' && !def.cheap_next && !def.pro_next) {   // the story's own repairs (Roni's shower) keep their own steps
    const q = (((FX.rules && FX.rules()) || {}).cards || {}).repair_soon || {};
    S.reopen = S.reopen || []; S.reopen.push({ house: p.house, type: p.type, day: S.day + (q.days || 3), holds: Math.random() < (q.holds ?? 0.5), by: 'you' });
  }
  return Object.assign(r, { result });
}

// "Wait a while": energy is the sun, so waiting is a 1-energy thing like any other. The sun moves on
// about two hours and anything due by then arrives. Not at night: at night you go to bed.
export function waitAWhile() {
  if (S.energy <= 0) return { ok: false, why: 'It\'s night. Go to bed.' };
  const before = hour();
  spendEnergy(1);
  passTime(Math.max(0, (before + 2 - hour()) * 60));
  did('waited');
  save(); emit('change');
  return { ok: true, from: before, to: hour() };
}

// ---------------------------------------------------------------- chats
export function chatFor(t) { return SPK.chatFor(t); }
export function canChat(t) { return S.tenants[t].chatDay !== S.day; }
export function doChat(t) {
  if (!canChat(t)) return { ok: false, why: 'Already chatted today' };
  if (!spendEnergy(1)) return { ok: false, why: say('outOfEnergy') };
  S.tenants[t].chatDay = S.day;
  save();
  return { ok: true, chat: chatFor(t) };
}

// ---------------------------------------------------------------- pick-up reactions (reactions.json plus the speech files)
export function pickReaction(who, doing, dropped) {
  const R0 = D.reactions;
  const h = hearts(who);
  const ok = e => (e.who === who || e.who === 'any') && (e.doing === doing || e.doing === 'any') && (e.dropped === dropped || e.dropped === 'any')
    && (e.min_hearts == null || h >= e.min_hearts) && (e.max_hearts == null || h <= e.max_hearts) && (!e.when || SPK.matches(e.when, who));
  const clean = F.isClean(who), cands = R0.entries.concat(SPK.pickups(who)).filter(e => ok(e) && (!clean || (e.lines || []).every(F.lineOk)));
  if (!cands.length) return null;
  // an exact `outside` drop beats a person's own `any` line, so the writers' yard lines get heard (Clover, round 2 job 4)
  const score = e => (e.who !== 'any' ? 4 : 0) + (e.doing !== 'any' ? 2 : 0) + (e.dropped !== 'any' ? (e.dropped === 'outside' ? 8 : 1) : 0);
  const pk = x => 'pk' + (x.lines || []).join('|').length + (x.lines || [''])[0], when = (S.said || {}).d || {};
  const pool = F.PM.pickupPool ? F.PM.pickupPool(cands, dropped, x => when[pk(x)] != null && S.day - when[pk(x)] < 4) : cands;   // a named person's own lines, nine times in ten when one fits
  const best = Math.max(...pool.map(score));
  const top = pool.filter(e => score(e) === best);
  const e = SPK.freshest(who, top, pk) || top[0];
  did('picked_up', { who, doing, dropped });
  if (dropped === 'shower' || dropped === 'tub' || dropped === 'bathtub') did('dropped_tub', { who });
  if (dropped === 'roof') did('dropped_roof', { who });
  return Object.assign({}, e, { lines: SPK.fillAll(e.lines) });
}
export function heldLine(who) {
  // their own lines first, then their personality's, then everybody's (Patty's heldPool has the clean-house and family rules, `ok` adds Modesty)
  const H = D.reactions.held || {}, clean = F.isClean(who);
  const e = SPK.freshest('held:' + who, F.PM.heldPool(F.person(who) || who, { own: [].concat(H[who] || [], (SPK.SP.who[who] || {}).held || []), any: H.any, ok: l => !clean || F.lineOk(l) }), x => x.key, x => x.rank * 2e6);
  return SPK.fill(e ? e.line : 'Hey!');
}
// lifted out of the shower (Kelly's joke: they yell "WTF" and run back in), and running back in wet. reactions.json `shower` / `shower_back`:
// their own list, else `any`; least recently said first; Modesty on takes the ones without WTF/tf. Never for the protected or in a clean house
export const CUSS = /\b(wtf|tf|wth|stfu|omfg)\b|\bwhat the (f|eff)\b|\bthe f[.!?…]|\bf+u+c+k|\bf[-*]+(ing|ed|er)?\b/i;   // for the clean houses and the real people (what the Cussing switch covers up is in blur.js)
function wetLine(kind, who) {
  if (F.isProtected(who) || F.isClean(who) || F.cleanLot((S.tenants[who] || {}).house)) return null;
  const R = D.reactions[kind] || {}, ok = l => !F.isClean(who) || F.lineOk(l);
  let l = (R[who] || []).filter(ok); if (!l.length) l = (R.any || []).filter(ok); if (!l.length) return null;
  const t = SPK.freshest(kind + ':' + who, l, x => kind + '|' + x);
  return t ? voiceize(who, SPK.fill(t, { who })) : null;
}
export const showerLine = who => wetLine('shower', who);
export const showerBackLine = who => wetLine('shower_back', who);
// returns a spam line if this grab counts as spamming, else null
export function registerGrab(who) {
  const st = S.tenants[who];
  const now = performance.now();
  st.grabs = (st.grabs || []).filter(t => now - t < 45000);
  st.grabs.push(now);
  S.stats.picks = (S.stats.picks || 0) + 1;
  const n = st.grabs.length;
  if (n < 2) return null;
  let sp = (D.reactions.spam || {})[who] || (D.reactions.spam || {}).any || ['stop that'];
  if (F.isClean(who)) { sp = sp.filter(F.lineOk); if (!sp.length) sp = ['stop that']; }
  addPts(who, -1);
  return sp[Math.min(n - 2, sp.length - 1)];
}
export function pickHearts(who, n) {
  const st = S.tenants[who];
  if (!n) return 0;
  if (st.pick.day !== S.day) st.pick = { day: S.day, gain: 0 };
  if (n > 0) { n = Math.min(n, 4 - st.pick.gain); if (n <= 0) return 0; st.pick.gain += n; }
  addPts(who, n);
  return n;
}

// ---------------------------------------------------------------- the paper
// headlines: data/speech/paper.json, something about yesterday whenever one fits, none twice in 30 days
function headlines(n, atLeast = 0) {
  const had = S.paperToday && S.paperToday.day === S.day ? S.paperToday.heads : []; if (had.length >= n) return had.slice(0, n);
  const want = n; n -= had.length;                                    // (more wanted than this morning's: those stay, and it's topped up)
  const seen = S.paperSeen || (S.paperSeen = {});
  for (const k in seen) if (S.day - seen[k] >= 30) delete seen[k];
  const y = yesterday().did || {};
  const fits = (D.paper || []).filter(p => !seen[p.id] && !isNews(p) && NOTICE.ok(p) && SPK.matches(p.when, 'paper'));   // news (flag / did) only comes through newsHeads()
  const about = p => { const w = p.when || {}; const ds = w.did ? [].concat(w.did) : []; return ds.some(k => y[k]) ? 3 : ds.length ? 2 : w.rep ? 1 : 0; };
  const out = [];
  for (let tier = 3; tier >= 0 && out.length < n; tier--) {
    const pool = fits.filter(p => about(p) === tier && !out.includes(p));
    while (pool.length && out.length < n) out.push(pool.splice(Math.floor(rand(S.day * 7 + out.length * 3 + (S.seed % 89)) * pool.length), 1)[0]);
  }
  // short: the plain ones that go with any day, and if every one has run this month, whichever ran longest ago (Tansy)
  const plain = SPK.unsold(D.game.headlines).filter(NOTICE.ok).map(h => ({ id: 'g|' + h.slice(0, 28), head: h })), day = p => (seen[p.id] == null ? -1 : seen[p.id]);
  for (const p of plain.filter(p => !seen[p.id]).sort((a, b) => rand(S.day * 5 + a.head.length) - rand(S.day * 5 + b.head.length))) if (out.length < n) out.push(p);
  if (out.length < atLeast) for (const p of (D.paper || []).filter(p => !isNews(p) && NOTICE.ok(p) && SPK.matches(p.when, 'paper')).concat(plain).sort((a, b) => day(a) - day(b))) if (out.length < atLeast && !out.includes(p) && day(p) < S.day) out.push(p);
  for (const p of out) seen[p.id] = S.day;
  const heads = had.concat(out.map(p => ({ head: headFill(p, p.head, true), sub: headFill(p, p.sub || '') })));
  S.paperToday = { day: S.day, n: want, heads }; if (!SHOW.on) save();                // kept right away: closing the game over the paper used to forget which ones had run (Tansy)
  return heads;
}
// news: a headline that waits for a story's ending (a flag) or for something you did goes on the front page the
// morning after it happens, prints once, and never comes back (Birdie / Rook). A flag missed for 3 days is old news.
const isNews = p => { const w = p.when || {}; return w.flag != null || w.did != null; };
// ---------------------------------------------------------- your own cat or dog (Olive's shelter, Moss's shelter.json lines)
// headlines: the morning after you bring one home (MYPET_HOME), then now and then while you have one ("has": "my_pet").
// {pet} and {kind} come out in capitals in a headline. Four texts from people in town, one at a time, a few days apart
export const myPet = () => (Array.isArray(S.myPets) && S.myPets[0]) || null;
export function myPetFill(s) { const p = myPet(); if (!p || !/\{/.test(String(s))) return s; try { return F.PM && F.PM.fillPet ? F.PM.fillPet(s, p) : String(s).replace(/\{pet\}/g, p.name).replace(/\{kind\}/g, p.kind); } catch (e) { return s; } }
const headFill = (p, s, caps) => { if (!/^mypet_/.test(p.id || '')) return SPK.fill(s); const t = SPK.fill(myPetFill(s)); return caps ? t.toUpperCase() : t; };
function myPetMorning(d) {
  const p = myPet(); if (!p) return;
  if (S.flags.MYPET_HOME == null && d > (p.day == null ? d - 1 : p.day)) setFlag('MYPET_HOME');
  let T = []; try { T = (F.PM && F.PM.myPetNews ? F.PM.myPetNews().texts : []).filter(t => t && t.id && (t.bubbles || []).length); } catch (e) { T = []; }   // filled in by Patty's PM.myPetNews
  S.myPetSent = S.myPetSent || {};
  if (!T.length || d - (p.day == null ? d : p.day) < 3 || (S.myPetLast != null && d - S.myPetLast < 5) || rand(d * 41 + 17) > 0.45) return;
  const live = w => !!D.game.cast[w];                                        // Lowell is in the cast once shelter.json loads
  const t = T.find(x => !S.myPetSent[x.id] && live(x.from)); if (!t) return;
  S.myPetSent[t.id] = d; S.myPetLast = d;
  const known = !!S.tenants[t.from];
  dynText(t.from, 'mypet', t.bubbles, (t.replies || []).map(r => { const e = Object.assign({}, r.effects || {}); if (typeof e.hearts === 'number') { if (known) e.hearts = { [t.from]: e.hearts }; else delete e.hearts; } return Object.assign({}, r, { effects: e }); }), SLOTS[Math.floor(rand(d * 7 + 3) * SLOTS.length)]);
}
// a main neighbor says something about your pet now and then (shelter.json "neighbors"; a line with a "who" is theirs only)
function myPetTalk(id) {
  const p = myPet(); if (!p || !SIX.includes(id) || Math.random() > 0.12) return null;
  const L = ((D.shelter || {}).neighbors || []).map(x => (typeof x === 'string' ? { line: x } : x)).filter(x => x && x.line && (!x.who || x.who === id));
  const x = SPK.freshest('mypet:' + id, L, y => 'mp|' + y.line.slice(0, 20)); return x ? myPetFill(x.line) : null;
}
function newsHeads(n = 2) {
  if (S.paperNews && S.paperNews.day === S.day) return S.paperNews.heads;
  const once = S.paperOnce || (S.paperOnce = {}), y = yesterday().did || {};
  const age = p => {                                                                 // days since what it's about happened, or null
    const w = p.when || {};
    if (w.flag != null) { const ds = [].concat(w.flag).map(f => S.flags[f]).filter(d => typeof d === 'number'); return ds.length ? S.day - Math.max(...ds) : null; }
    return [].concat(w.did).some(k => y[k]) ? 1 : null;
  };
  const c = (D.paper || []).filter(p => isNews(p) && !once[p.id] && NOTICE.ok(p)).map(p => ({ p, a: age(p) })).filter(x => x.a != null && x.a <= 3 && SPK.matches(x.p.when, 'paper'));
  const out = [], about = new Set();                                                 // one headline per happening (seven Bob ones don't all run at once)
  c.sort((a, b) => a.a - b.a || rand(S.day * 11 + a.p.id.length) - rand(S.day * 11 + b.p.id.length));
  for (const { p } of c) { const k = JSON.stringify(p.when); if (about.has(k) || out.length >= n) continue; about.add(k); out.push(p); }
  for (const p of out) once[p.id] = S.day;
  const heads = out.map(p => ({ head: headFill(p, p.head, true), sub: headFill(p, p.sub || '') }));
  S.paperNews = { day: S.day, heads }; if (heads.length && !SHOW.on) save();
  return heads;
}
export function paper() {
  const day = D.week1.days.find(x => x.day === S.day);
  let heads = day && day.paper ? day.paper.map(h => ({ head: h, sub: '' })) : [];
  const lg = LG.paperHeads().map(h => ({ head: h.head, sub: h.sub })), news = newsHeads(Math.max(1, 2 - lg.length));
  heads = lg.concat(news, heads);                                     // a legend in town is the news, then what happened yesterday (never cut off below)
  if (day && day.paper_if) for (const p of day.paper_if) if (p.needs.every(f => flag(f))) heads[Math.min(lg.length + news.length + 1, heads.length)] = { head: p.text, sub: '' };   // the test week's second headline, after any news
  const hol = C.holidayNear(S.day), rh = R.headline();
  if (rh) heads.splice(Math.min(Math.max(1, lg.length + news.length), heads.length), 0, { head: rh, sub: '' });
  if (hol && (D.game.holiday_heads || {})[hol]) heads.push({ head: SPK.freshest('paper', SPK.unsold(D.game.holiday_heads[hol]), x => 'hol|' + x), sub: '' });
  // two on the front page, one more inside (three a day keeps the 124 headlines fresh for 30 days)
  if (heads.length < 3) heads = heads.concat(headlines(3 - heads.length, 2 - heads.length));
  while (heads.length < 2) {
    const town = SPK.townLines('headlines');
    const pool = town.length && rand(S.day * 5 + heads.length) < 0.6 ? town : D.game.headlines;
    heads.push({ head: SPK.freshest('paper', SPK.unsold(pool), x => 'hd|' + x) || D.game.headlines[0], sub: '' });
  }
  heads = heads.slice(0, 3).map(h => ({ head: SPK.fill(h.head), sub: h.sub }));
  const big = MILES.front(); if (big) heads.unshift({ head: big.head, sub: big.story });   // (Fern) a milestone goes on top; the rest all still get in
  const lr = D.game.long_reads[S.day % D.game.long_reads.length];
  const w = weatherToday(), WL = (D.game.weather_lines || {})[w] || [];
  return {
    heads: heads.map(h => h.head), subs: heads.map(h => h.sub), news: S.news.slice(), longRead: lr, texts: S.msgs.queue.length, pic: big && big.lot,
    weather: w, weatherLine: WL.length ? SPK.fill(WL[Math.floor(rand(S.day * 3 + (S.seed % 101)) * WL.length)]) : '',
    season: seasonNow(), holiday: hol, holidayToday: C.holidayOn(S.day), ahead: SO.ahead(), jobs: JB.today()
  };
}

function rand(seed) { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); }
