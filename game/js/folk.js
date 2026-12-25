// Endless people (Patty's peoplemaker.js + texting.js) joined into the game: loading, the save, who applies,
// legends, Clem in a house you buy, texting styles, and the two protected households (Phil and the Baileys).
// Any of the maker's files can be missing: then everything here does nothing and the game runs as before.
import * as PM from './peoplemaker.js';
import * as TX from './texting.js';
import { D, S } from './game.js';
import * as G from './game.js';
import * as SPK from './speech.js';
import * as ME from './me.js';
import { SP } from './sprites.js';

export { PM, TX };
let ready = false;
export const on = () => ready && PM.ready();
// Phil and the Baileys may only apply once the protected test (test hook `protected`) passes with them in it.
// The test passed 2026-12-21 (15,909 frames, 0 undressed; and it fails as it should with the guards off). If it ever fails, set this to false.
export const PROTECTED_OK = true;
const MAIN6 = ['Dot', 'Gerald', 'Grandma', 'Roni', 'Lonnie', 'Feather'];

export async function load() {
  try { await PM.load(p => fetch(p).then(r => (r.ok ? r.json() : null)).catch(() => null)); ready = PM.ready(); }
  catch (e) { console.warn('peoplemaker', e); ready = false; }
  // packs nobody gets for now are listed in parts.json "packs_off" (empty: every pack is on, the fair knight too, Kelly's call 2026-12-21).
  // Keep the line in parts.json: if it's missing, the knight is switched off
  const off = PM.PM.parts && Array.isArray(PM.PM.parts.packs_off) ? PM.PM.parts.packs_off : ['fairknight'];
  for (const id of off) delete PM.PM.packs[id];
  PM.PM.town = () => ({ hh: S.hh, gone: S.hhGone });              // so a chat can wait for a named neighbor (Patty)
  PM.PM.game = () => ({ S, person, addPts: G.addPts, addCash: G.addCash });   // adopting, buying and giving treats (Patty's rules, Olive's shelter)
  return ready;
}

// ---------------------------------------------------------------- who's who
const byId = {};                  // person id -> made person
export const person = id => byId[id] || null;
export const isMade = id => !!byId[id];
// the one place the game asks; true for Phil and every Bailey (by person or household id), false for everybody else
export const isProtected = id => { try { return !!id && PM.isProtected(id); } catch (e) { return false; } };
// always drawn dressed, never in a shower, bath or toilet scene: Phil, the Baileys and the three old friends (Hannah, Alexis, Pablo).
// Unlike isProtected, the friends can still be picked up (dressed, put down gently)
export const dressed = id => { try { return !!id && (PM.alwaysDressed ? PM.alwaysDressed(id) : PM.isProtected(id)); } catch (e) { return false; } };
// Phil, Dani and Madi have no sleep frames (Mabel's legends sheet): they never go to bed
export const noBed = id => isProtected(id) && (isMinor(id) || String(id) === 'lg_phil');
export const isMinor = id => { try { return !!id && PM.isMinor(id); } catch (e) { return false; } };
// a legend's person by id, even after they've moved out (lg_baileys_dez -> Dez): for names on texts
export function legendPerson(id) {
  const m = String(id).match(/^lg_([a-z0-9]+)(?:_([a-z]+))?$/); if (!m) return null;
  const L = (PM.PM.legends || {})[m[1]]; if (!L) return null; const list = L.people || [];
  const p = m[2] ? list.find(x => String(x.name || '').toLowerCase().replace(/[^a-z]/g, '') === m[2]) : list[0];
  return p ? { id, legend: m[1], name: p.name } : null;
}
// the id a legend story's "who" means when it's somebody from another legend's household (Phil in the Baileys' scene)
export function legendIdFor(who) {
  const w = String(who).toLowerCase();
  for (const lid in PM.PM.legends || {}) { const list = PM.PM.legends[lid].people || []; const p = list.find(x => x.id === w || String(x.name || '').toLowerCase().split(' ')[0] === w); if (p) return 'lg_' + lid + (list.length > 1 ? '_' + String(p.name).toLowerCase().replace(/[^a-z]/g, '') : ''); }
  return null;
}
// a clean house (Patty's isCleanHouse): Phil, the Baileys and every named household with kids. Nothing crude said or shown there
export const isClean = x => isProtected(typeof x === 'string' ? x : x && x.id) || !!(PM.PM.isCleanHouse ? PM.PM.isCleanHouse(x) : PM.isCleanHouse && PM.isCleanHouse(x));
export const cleanLot = lotId => Object.keys(S.tenants || {}).some(t => S.tenants[t].house === lotId && isClean(t));
export const lineOk = s => { const f = PM.cleanLine || PM.PM.cleanLine; return (!f || f(String(s)) !== false) && !(G.CUSS && G.CUSS.test(String(s))); };   // Patty's word list, plus the Modesty rule ("what the f")
// a house with a protected household in it
export const protectedLot = lotId => Object.keys(S.tenants || {}).some(t => S.tenants[t].house === lotId && isProtected(t));

function fields() {
  if (!S.folk) S.folk = {};
  if (S.folkN == null) S.folkN = 0;
  if (!S.met) S.met = [];
  if (!S.seenNamed) S.seenNamed = {};
  if (!S.legends) S.legends = { last: 0, here: [], seen: {}, gone: {} };
  for (const k of ['here']) if (!Array.isArray(S.legends[k])) S.legends[k] = [];
  for (const k of ['seen', 'gone']) if (!S.legends[k]) S.legends[k] = {};
  if (!S.heard) S.heard = {};
  if (!S.legends.lived) { S.legends.lived = {}; for (const hid in S.hh || {}) if (/^lg_/.test(hid)) S.legends.lived[hid.slice(3)] = S.hh[hid].day || S.day; }   // old saves: legends already in a house
  if (S.boughtN == null) { const start = ((D.game.start || {}).owned || []).length; S.boughtN = Math.max(0, (S.owned || []).length - start); }
  if (on() && PM.friendsStart) PM.friendsStart(S.legends, S.day, S.seed);      // the old friends' first day (an old save: a few days from now)
}
// put a household where the rest of the game looks (D.people.households) and give each person their lines
export function join(h) {
  if (!h) return h;
  const hs = D.people.households;
  const i = hs.findIndex(x => x.id === h.id);
  if (i >= 0) { if (hs[i].made) hs[i] = h; } else hs.push(h);
  for (const p of h.people) {
    byId[p.id] = p;
    try { const sp = PM.speechFor(p, { heard: S.heard }); if (sp) SPK.addFile(p.id, sp); } catch (e) { console.warn('speechFor', p.id, e); }
  }
  return h;
}
// called by newGame and loadGame before N.register(): the made households of the last save go, this save's come back
export function prepare() {
  if (D.people && D.people.households) D.people.households = D.people.households.filter(h => !h.made);
  for (const k in byId) delete byId[k];
  fields();
  if (!on()) return;
  for (const id in S.folk) { try { const h = PM.rebuild(S.folk[id]); if (h) join(h); } catch (e) { console.warn('rebuild', id, e); } }
}
export function keep(h) { if (h && h.made) S.folk[h.id] = PM.keep(h); }
function forget(hid) {
  delete S.folk[hid];
  D.people.households = D.people.households.filter(h => h.id !== hid || !h.made);
}

// ---------------------------------------------------------------- who applies
// hand: the hand-written household whose turn it is (or null). Returns the household that knocks, already joined.
// the long-stay legends (they never leave on their own: the Baileys and the three friends; Phil is a visitor) may live in at most a share
// of the houses you own, rounded up (parts.json dial long_legends_share, Rook 2026-12-21). An application waiting counts too.
// Over it, the friends wait their turn (Patty's legendDue reads long_room); the Baileys are never held back by it
export const LONG_STAY = ['baileys', 'hannah', 'alexis', 'pablo'];
export function longRoom() {
  const houses = (S.owned || []).filter(id => G.lot(id).kind !== 'shop').length, share = PM.dial ? PM.dial('long_legends_share', 0.5) : 0.5;
  const used = LONG_STAY.filter(k => (S.hh || {})['lg_' + k] || (S.apps || []).some(a => a.hh === 'lg_' + k)).length;
  return used < Math.ceil(houses * share);
}
export function nextApplicant(lotId, hand) {
  if (!on()) return hand;
  fields();
  const hhDef = id => D.people.households.find(h => h.id === id);
  const near = [...Object.keys(S.hh || {}), ...(S.apps || []).map(a => a.hh)].map(hhDef).filter(Boolean);
  const met = S.met.concat(Object.keys(S.seenNamed).filter(id => S.day - S.seenNamed[id] < 28));
  const l = G.lot(lotId);
  // the inspector only asks about your worst house
  const conds = (S.owned || []).filter(id => G.lot(id).kind !== 'shop').map(id => G.condition(id)), worst = conds.length ? G.condition(lotId) <= Math.min(...conds) : true;
  // a duplex or an apartment is two separate homes: a family isn't cut in half, and legends who need two bedrooms wait for a real house
  const o = { hand, used: PM.usedBy(near, MAIN6), rep: repScore(), beds: l.beds || 1, day: S.day, save: S.seed, met, legends: G.NOTICE.legends(S.legends), houses: (S.owned || []).length, worst, split: ['duplex', 'apartment'].includes(l.type), long_room: longRoom() };   // Patty's legendDue: no long-stay legend is due while the cap is full
  let h = null;
  try { h = PM.nextApplicant(PM.nextSeed(S.seed, S.folkN++), o); } catch (e) { console.warn('nextApplicant', e); return hand; }
  // the Baileys only fit some houses (Clover's legendFits: parents' double in one room, the girls in another); elsewhere somebody else applies
  const fitsHere = x => !x || !x.legend || !HV || !HV.legendFits || HV.legendFits(lotId, x.legend);
  if (h && h.legend && ((isProtected(h.id) && !PROTECTED_OK) || !fitsHere(h))) { try { h = PM.makeHousehold(PM.nextSeed(S.seed, S.folkN++), o); } catch (e) { h = null; } }
  if (!h || h === hand) return hand;
  if (D.people.households.some(x => x.id === h.id && !x.made)) return hand;
  if (S.hh[h.id] || (S.apps || []).some(a => a.hh === h.id)) return hand;        // already here or already asking
  join(h); keep(h);
  if (h.named) S.seenNamed[h.named] = S.day;
  if (h.legend) { if (!S.legends.here.includes(h.legend)) S.legends.here.push(h.legend); S.legends.seen[h.legend] = S.day; S.legends.last = S.day; }
  return h;
}
// a happy tenant's friend who's somebody new (Rook: about half of all friends), made when a house is listed for them
export function friendHousehold(lotId) {
  if (!on()) return null;
  fields();
  const l = G.lot(lotId), hhDef = id => D.people.households.find(h => h.id === id);
  const near = [...Object.keys(S.hh || {}), ...(S.apps || []).map(a => a.hh)].map(hhDef).filter(Boolean);
  let h = null;
  try { h = PM.makeHousehold(PM.nextSeed(S.seed, S.folkN++), { used: PM.usedBy(near, MAIN6), rep: repScore(), beds: l.beds || 1, day: S.day, save: S.seed, split: ['duplex', 'apartment'].includes(l.type) }); } catch (e) { console.warn('friendHousehold', e); return null; }
  if (!h || S.hh[h.id] || (S.apps || []).some(a => a.hh === h.id)) return null;
  join(h); keep(h);
  return h;
}
let HV = null; import('./houseview.js').then(m => { HV = m; }).catch(() => {});
let R = null; import('./rep.js').then(m => { R = m; }).catch(() => {});
const repScore = () => { try { return R ? R.score() : 0; } catch (e) { return 0; } };

// an application that ended without a house (passed, or it ran out)
export function appEnded(hid) {
  const h = D.people.households.find(x => x.id === hid);
  if (!h || !h.made || (S.hh || {})[hid]) return;
  if (h.legend) S.legends.here = S.legends.here.filter(x => x !== h.legend);
  forget(hid);
}
// moving in: named people never apply again; a visitor legend stays until leave_by (Nick) or their stay
export function movedIn(h, info) {
  if (!h || !h.made) return;
  if (h.named && !S.met.includes(h.named)) S.met.push(h.named);
  if (h.leave_by) info.until = h.leave_by;
  if (h.open_ended) info.until = 999999;
  if (h.legend) { info.legend = h.legend; S.legends.lived[h.legend] = S.day; }   // moving in, not applying (Patty's livesHere)
  keep(h);
}
// no lease talk for legends that aren't long stays, for Nick, or for Clem
export const noRenewal = h => !!(h && h.made && h.legend && (!h.long || h.leave_by || h.open_ended));
export const noLease = h => !!(h && h.made && h.open_ended);
export function movedOut(h) {
  if (!h || !h.made) return;
  if (h.legend) { S.legends.here = S.legends.here.filter(x => x !== h.legend); S.legends.gone[h.legend] = S.day; }
  // their own flags end in ~<id>
  const ids = h.people.map(p => p.id);
  for (const f of Object.keys(S.flags)) if (ids.some(id => f.endsWith('~' + id))) delete S.flags[f];
}

// ---------------------------------------------------------------- Clem: already living in a house you buy
export function afterBuy(lotId, settleIn) {
  if (!on()) return null;
  fields();
  S.boughtN++;
  const l = G.lot(lotId);
  if (!l || l.kind === 'shop' || G.tenantsIn(lotId).length) return null;
  let c = null;
  try { c = PM.comesWithHouse({ bought: S.boughtN, save: S.seed, beds: l.beds || 1, legends: S.legends }); } catch (e) { c = null; }
  if (!c) return null;
  join(c); keep(c);
  if (!S.legends.here.includes(c.legend)) S.legends.here.push(c.legend);
  S.legends.seen[c.legend] = S.day;
  settleIn(c, lotId);
  return c;
}

// ---------------------------------------------------------------- texts
function about(e, P) {
  const ep = D.game.event_problems[e.id];
  const house = (S.tenants[P.id] || {}).house;
  const type = ep ? ep.type : (e.when && e.when.problem) ? [].concat(e.when.problem)[0] : null;
  if (!type || !D.game.problems[type]) return null;
  const at = ep ? ep.house : house;
  return { problem: type, title: D.game.problems[type].title || type, address: at ? G.lot(at).address : '' };
}
// first thing in receive(): the made person's own way of typing. Returns the text to show and save.
export function typed(e) {
  const P = person(e.from); if (!P || !on()) return e;
  try { const x = TX.receive(e, P, S, about(e, P)); if (x && x !== e) { S.msgs.dyn[x.id] = x; return x; } } catch (err) { console.warn('texting', err); }
  return e;
}
// after a reply: "Huh?" tries again now, a right guess opens the problem
export function settled(r, e) {
  if (!on() || !person(e.from)) return { say: [], opens: null };
  try { return TX.settle(r, e, S) || { say: [], opens: null }; } catch (err) { return { say: [], opens: null }; }
}
export function garbled(who, open) {
  const P = person(who); if (!P || !on()) return null;
  try { return TX.garbledFor(P, S, open); } catch (e) { return null; }
}
// after any bubble by a made person; returns a quirk that just showed itself for the first time
export function heard(id, line) {
  const P = person(id); if (!P || !on()) return null;
  let q = null; try { q = PM.said(P, line, S.heard); } catch (e) { q = null; }
  if (q) { const h = D.people.households.find(x => x.people.includes(P)); if (h) keep(h); }
  return q;
}
// the texting line for the applicant card: [short name, sentence]
// how they text, for their card. Where the name and the line say the same thing twice ("lol after bad news. Says lol after bad news."), only the line (Fern)
const ECHO = ['fine', 'caps', 'one_word', 'dictation', 'trails', 'emoji', 'signs', 'formal', 'no_vowels', 'flip_phone', 'twice', 'half', 'random_caps', 'quotes', 'lol', 'comma_space', 'period_words', 'wrong_person', 'three_days', 'notes'];
export const textingLine = p => { const k = p && p.texting && p.texting.style, t = (k && TX.STYLES[k]) || null; return t && ECHO.includes(k) ? [t[1].replace(/\.$/, ''), ''] : t; };

// ---------------------------------------------------------------- the house view, for Phil and the Baileys
// A second guard that doesn't depend on their look (the look's `dressed` flag is the first, in me.js).
// Wraps the house view's own methods from outside, so it holds whatever houseview.js does. Called by ui.attach.
const NOT_FOR_THEM = /^(shower|toilet|bath|tub)/;
const idleOf = (anim, id) => { const m = anim.match(/^(.*?)_(?:wet_)?(?:held|land|shower|toilet|bath|wet|towel|bare|sleep|bed)(?:_\w+)?$/); return m && m[1] ? m[1] + '_idle' : id + '_idle'; };
export function guardHouse(house) {
  if (!house || house._guarded) return; house._guarded = true;
  const prot = p => !!p && !p.me && isProtected(p.id), dr = p => !!p && !p.me && dressed(p.id);
  const wrap = (name, fn) => { if (typeof house[name] !== 'function') return; house['_' + name + '0'] = house[name].bind(house); const o = (...b) => house['_' + name + '0'](...b); house[name] = (...a) => fn(o, ...a); };
  let told = -99;
  // never picked up: they say no instead
  // in a clean house (kids live there) people can be picked up dressed, but nobody undressed is carried about
  const undressed = p => { if (p.wet || p.fromShower) return true; try { const [a] = house._meAnim0 ? house._meAnim0(p) : ['idle']; return /^(wet_|shower|bath)/.test(String(a)); } catch (e) { return false; } };
  wrap('lift', (o, p, x, y) => {
    if (p && !p.me && !prot(p) && cleanLot(house.lotId) && undressed(p)) { if (house.t - told > 2.5) { told = house.t; house.say(p, 'Not now. Give me a minute.', 2.5); } return; }
    if (!prot(p)) return o(p, x, y);
    // houseview refuses them itself (Clover's refuse(): their own grab lines, and Phil gets up and walks over on the third try)
    if (typeof house.refuse === 'function') { const r = o(p, x, y); if (house.held === p) { house.held = null; console.error('protected person was lifted: ' + p.id); } return r; }
    if (house.t - told > 2.5) { told = house.t; const g = ((SPK.SP.who[p.id] || {}).grab || []).filter(lineOk); house.say(p, g.length ? g[Math.floor(Math.random() * g.length)] : 'Nope. Feet stay on the floor.', 2.5); }
  });
  wrap('drop', (o, p, x, y) => { if (prot(p) && house.held !== p && !(p.willGo && house.refuse)) return; return o(p, x, y); });   // houseview walks Phil over from inside drop()
  // no shower, bath or toilet: not in their day, not sent there, not drawn there
  wrap('routineSpot', (o, id) => { const u = o(id); return dressed(id) && (NOT_FOR_THEM.test(String(u)) || (noBed(id) && /^bed/.test(String(u)))) ? 'couch' : u; });
  wrap('goDo', (o, p, use, opts) => o(p, dr(p) && (NOT_FOR_THEM.test(String(use)) || (noBed(p.id) && /^bed/.test(String(use)))) ? 'couch' : use, opts));
  wrap('mutter', (o, p, at) => (dr(p) && NOT_FOR_THEM.test(String(at)) ? undefined : o(p, at)));
  wrap('meAnim', (o, p) => {
    if (!dr(p)) return o(p);
    p.wet = 0; p.fromShower = false;
    const r = o(p);
    if (/^(wet_|shower|toilet|bath)/.test(String(r[0]))) return ['idle', r[1]];
    if (noBed(p.id) && ME.hasMeAnim(r[0]) && SP.me.anims[r[0]].frames.some(i => ME.frameKind(i) === 'sleep')) return ['idle', r[1]];   // Phil, Dani and Madi never in bed
    return r;
  });
  // drawn from a sprite sheet (Mabel's legends.png, once it's hooked up): never a held, land, shower, toilet, wet, towel or bare anim
  // the old friends can be held and put down, so held and land are fine for them; nothing undressed, ever
  wrap('personAnim', (o, p) => { const r = o(p); if (!dr(p)) return r; p.wet = 0; return (prot(p) ? /(_held|_land|_shower|_toilet|_wet|_towel|_bare|wet_|towel_)/ : /(_shower|_toilet|_wet|_towel|_bare|wet_|towel_)/).test(String(r[0])) || (noBed(p.id) && /_(sleep|bed)/.test(String(r[0]))) ? [idleOf(String(r[0]), p.id), r[1]] : r; });
  // the same set's idle (phil_sleep_x -> phil_idle), so it stays their own drawing
  // always drawn from a dressed copy of their look, never crude, whatever the look or Modesty says
  wrap('drawMe', (o, ctx, p, strip) => {
    if (!dr(p)) return o(ctx, p, strip);
    const look = Object.assign({}, house.lookOf(p.id) || ME.defaultLook(), { dressed: true });
    return o(ctx, p, ME.bake(look, false));
  });
}

