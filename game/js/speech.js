// The speech engine. Loads data/speech/*.json (any file can be missing), matches `when`, fills in {you} and
// friends, and picks lines so nobody repeats themselves back to back. Fresh lines first, then the ones
// heard longest ago. The memory in the save is small: one short key per line, capped.
import * as C from './clock.js';
import { D, S } from './game.js';
import * as G from './game.js';
import { legendWhen, PM, isMinor, SOLD, unwrapSold } from './peoplemaker.js';

export const FILES = ['dot', 'gerald', 'grandma', 'roni', 'lonnie', 'feather', 'people', 'town', 'talks_a', 'talks_b', 'talks_c', 'talks_named'];
export const SP = { who: {}, texts: {}, talks: [], town: null, files: [] };

export async function loadSpeech(base = 'data/speech/') {
  const got = await Promise.all(FILES.concat('gripes13').map(f => fetch(base + f + '.json').then(r => r.ok ? r.json() : null).catch(() => null)));
  got.forEach(unwrapSold);   // {"t": ..., "until_sold": ...} lines back to plain words (see soldOut)
  const g13 = got.pop(); if (g13) Object.assign(G13, { speech: g13.speech || {}, friends: g13.friends || {}, any: ((g13.any || {})._any || {}).gripes || {} });
  got.forEach((d, i) => { if (d) addFile(FILES[i], d); });
  return SP;
}
export function addFile(f, d) {
  SP.files.push(f);
  if (f.startsWith('talks')) { if (Array.isArray(d)) SP.talks.push(...d.filter(t => t && t.lines)); return; }
  if (f === 'town') { SP.town = d; return; }
  if (f === 'people') { for (const id in d) addPerson(id, d[id]); return; }
  addPerson(d.id || f, d);
}
function addPerson(id, d) {
  SP.who[id] = d;
  if (id === '_any') return;
  for (const t of d.texts || []) if (t && t.id) SP.texts[t.id] = t, t._from = id;
}
// a new tenant with no lines of their own says nothing, unless the writers ever add an "_any" person to the speech files
// plain lines with a cut-off ({"t": "...", "until_sold": "diner"}, unwrapped as the files load): soldOut(words, or an entry with until_sold) is true once you own that business.
// unsold(list) leaves those out, but never empties a list (and takes the words out of one that wasn't unwrapped, as on the test pages that load game.json themselves)
const ownsBiz = b => !!(S && S.biz && S.biz[b] && S.biz[b].own);   // (no game loaded yet: nothing is yours)
export function soldOut(x) { const b = typeof x === 'string' ? SOLD.get(x) : x && typeof x === 'object' ? x.until_sold : null; return !!b && [].concat(b).some(ownsBiz); }
const plainOf = x => (x && typeof x === 'object' && !Array.isArray(x) && typeof x.t === 'string' ? x.t : x);
export const unsold = a => { const k = (a || []).filter(x => !soldOut(x)); return (k.length ? k : a || []).map(plainOf); };
export { unwrapSold };
PM.soldOut = soldOut;
function src(who) { return SP.who[who] || (SP.who._any && D.game.cast[who] && D.game.cast[who].newcomer ? SP.who._any : null); }
export const has = who => !!src(who);

// ---------------------------------------------------------------- when
const one = (v, x) => Array.isArray(v) ? v.includes(x) : v === x;
const anyFlag = v => (Array.isArray(v) ? v : [v]).some(f => S.flags[f] != null);
export function houseOf(who) { const t = S.tenants[who]; return t && t.house; }
export function matches(w, who, o = {}) {
  if (!w) return true;
  if ((w.here != null || w.met != null || w.gone != null) && !legendWhen(w, S.legends)) return false;   // legends in town: here / met / gone
  // the Baileys' lines with Hannah in them need her in their house right now, not just in town
  if (w.here != null && /^lg_baileys/.test(String(who)) && [].concat(w.here).includes('hannah') && !(G.visitingNow && G.visitingNow('hannah', 'baileys'))) return false;
  const day = o.day != null ? o.day : S.day;
  for (const k in w) {
    const v = w[k];
    let ok = true;
    switch (k) {
      case 'season': ok = one(v, C.seasonOf(day)); break;
      case 'weather': ok = one(v, G.weatherOn(day)); break;
      case 'weekday': ok = one(v, C.weekdayOf(day)); break;
      case 'time': ok = o.time ? one(v, o.time) : one(v, G.timeNow()); break;
      case 'hearts': { const h = S.tenants[who] ? Math.floor(G.hearts(who) + 0.001) : (S.npc && S.npc[who] ? S.npc[who] : 1); ok = h >= v[0] && h <= v[1]; break; }
      case 'flag': ok = anyFlag(v); break;
      case 'has': ok = [].concat(v).every(x => (x === 'my_pet' ? Array.isArray(S.myPets) && S.myPets.length > 0 : true)); break;   // "has": "my_pet" while you have a cat or dog of your own
      case 'not_flag': ok = !anyFlag(v); break;
      case 'problem': { const h = houseOf(who); ok = !!h && G.problemsAt(h).some(p => one(v, p.type)); break; }
      case 'home': ok = one(v, S.home && S.home.id && S.home.id !== 'basement' ? 'away' : 'basement'); break;   // "home": "basement" while you live at Grandma's, "away" once you've got a place of your own (Rook)
      case 'day_min': ok = day >= v; break;
      case 'houses_min': ok = S.owned.length >= v; break;
      case 'holiday': ok = one(v, C.holidayNear(day)); break;
      case 'did': ok = (Array.isArray(v) ? v : [v]).some(x => S.did && S.did[x] != null && S.did[x] >= day - 2); break;
      case 'until_sold': ok = ![].concat(v).some(ownsBiz); break;   // "until_sold": "diner": only till you buy that business (Hal running it, say)
      case 'food': ok = one(v, foodRule(day)); break;                      // Dani's rule today ("was": yesterday's; "any": she had one here yesterday)
      case 'was': ok = v === 'any' ? foodBefore(who, day) : foodBefore(who, day) && one(v, foodRule(day - 1)); break;
      case 'rep': { const r = (S.rep && S.rep.score) || 0; ok = r >= v[0] && r <= v[1]; break; }    // not in the format yet: [min, max], -100..100
      default: ok = true;
    }
    if (!ok) return false;
  }
  return true;
}

// Dani's food rule: a new one every single day, never the same two days running (worked out from the save's own number and the day, so nothing is kept)
export const FOODS = ['vegan', 'vegetarian', 'pescatarian', 'no_carb', 'no_sugar'];
const foodMemo = {};
export function foodRule(day) {
  day = Math.max(0, Math.floor(day)); const seed = (S.seed || 1) >>> 0, m = foodMemo.seed === seed ? foodMemo : Object.assign(foodMemo, { seed, l: [Math.floor(C.hash(seed, 77) * 5) % 5] });
  while (m.l.length <= day) m.l.push((m.l[m.l.length - 1] + 1 + Math.floor(C.hash(seed, 4001 + m.l.length * 13) * 4) % 4) % 5);
  return FOODS[m.l[day]];
}
const foodWord = f => (((PM.legends || {}).baileys || {}).food_words || {})[f] || String(f).replace('_', ' ');
// a text about the rule keeps the words of the day it came, however late you answer
export const textDay = e => (e && e.when && (e.when.food || e.when.was) && S.msgs.done[e.id] > 0 ? { day: S.msgs.done[e.id] } : {});
function foodBefore(who, day) { const t = S.tenants[who]; return day > (t && t.since != null ? t.since : 1); }   // she was living here yesterday

// ---------------------------------------------------------------- fill-ins
export function youName() { return (S.me && S.me.made && S.me.look && S.me.look.name !== 'You' && S.me.look.name) || 'boss'; }
export function fill(s, o = {}) {
  if (typeof s !== 'string' || s.indexOf('{') < 0) return s;
  const letters = s.replace(/\{\w+\}/g, '').replace(/[^A-Za-z]/g, '');
  const caps = letters.length > 3 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.8;
  const day = o.day != null ? o.day : S.day;
  const val = {
    you: youName(), day: C.weekdayOf(day), weather: C.WEATHER_WORD[G.weatherOn(day)], season: C.seasonOf(day),
    time: C.clockText(o.hour != null ? o.hour : G.hour()), houses: String(S.owned.length),
    now: foodWord(foodRule(day)), was: foodWord(foodRule(day - 1))
  };
  return s.replace(/\{(\w+)\}/g, (m, k, at) => {
    let r = val[k]; if (r == null) return m;
    const before = s.slice(0, at).replace(/\{\w+\}/g, 'x');
    const start = !/\S/.test(before) || /[.!?]["')\]]?\s*$/.test(before) || /(^|\s)["'(▶]\s*$/.test(before) || /[▶]\s*\S*\s*['"]$/.test(before);
    if (caps) r = r.toUpperCase();
    else if (start) r = r[0].toUpperCase() + r.slice(1);
    else if (k === 'weather' || k === 'season') r = r.toLowerCase();
    return r;
  });
}
export const fillAll = (a, o) => (a || []).map(s => fill(s, o));

// ---------------------------------------------------------------- memory: what was said, and how long ago
function key(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function mem() { if (!S.said) S.said = { n: 0, k: {}, last: {} }; if (!S.said.d) S.said.d = {}; return S.said; }
// said within the last `days` days (mutters and overheard talks: quiet beats a repeat)
const OLD = () => !!(typeof window !== 'undefined' && window.__oldSpeech);   // the repeat test's "before" numbers only
export const saidLately = (k, days) => { if (OLD()) return false; const d = mem().d[k]; return d != null && S.day - d < days; };
export function lastSaid(k) { return mem().k[k]; }
export function markSaid(who, k) {
  const m = mem(); if (window.__said) window.__said(who, k, m.k[k] != null); m.n++; m.k[k] = m.n; m.d[k] = S.day; m.last[who] = k;
  // big enough for the whole town (a player hears ~1,800 different lines in 60 days); a forgotten line would count as new
  const ks = Object.keys(m.k);
  if (OLD() && ks.length > 700) { ks.sort((a, b) => m.k[a] - m.k[b]); for (const x of ks.slice(0, ks.length - 560)) { delete m.k[x]; delete m.d[x]; } }
  if (ks.length > 9000) { ks.sort((a, b) => m.k[a] - m.k[b]); for (const x of ks.slice(0, ks.length - 8000)) { delete m.k[x]; delete m.d[x]; } }
}
// pick the freshest: never said beats said; said longest ago beats said lately; never the same as last time
export function freshest(who, items, keyOf, bonus) {
  if (!items.length) return null;
  if (G.NOTICE.any()) { const f = items.filter(G.NOTICE.ok); if (f.length) items = f; }   // nothing about somebody who's moved away, while there's anything else
  const m = mem(), last = m.last[who];
  const pool = items.length > 1 ? items.filter(x => keyOf(x) !== last) : items;
  let best = null, bs = -1e18;
  for (const x of pool) {
    const k = keyOf(x), seen = m.k[k];
    let s = seen == null ? 1e9 : -seen;
    s += Math.random() * (seen == null ? 1e6 : 3);
    if (bonus) s += seen == null || OLD() ? bonus(x) : Math.min(4, bonus(x));   // a fitting moment only lifts lines not heard yet
    if (s > bs) { bs = s; best = x; }
  }
  if (best) markSaid(who, keyOf(best));
  return best;
}
const lineKey = who => s => key(who + '|' + s);

// ---------------------------------------------------------------- chats
// how many "when" words fit the moment (until_sold is only a cut-off, so it doesn't count)
const fits = w => Object.keys(w || {}).filter(k => k !== 'until_sold' && k !== 'home').length;
// speech chats plus the old hand-written ones in game.json, freshest first; chats that fit the moment win ties
export function chatFor(who) {
  const h = S.tenants[who] ? G.hearts(who) : 1;
  const cands = [];
  for (const c of (src(who) && src(who).chats) || []) if ((c.min || 0) <= h && matches(c.when, who)) cands.push(c);
  (D.game.chats[who] || []).forEach((c, i) => { if ((c.min || 0) <= h && matches(c.when, who)) cands.push(Object.assign({ id: 'g_' + who + '_' + i }, c)); });
  const c = freshest(who, cands, x => key('chat|' + x.id), x => (fits(x.when) ? 2e5 : 0) + (x.min || 0) * 3e4);
  if (!c) return null;
  return { id: c.id, min: c.min || 0, say: fillAll(c.say), replies: (c.replies || []).map(r => Object.assign({}, r, { label: fill(r.label), then: fillAll(r.then) })) };
}

// ---------------------------------------------------------------- texts (everyday stories); the game turns them into texts
export function textFor(who, o = {}) {
  const own = !!SP.who[who], pack = src(who);
  const idOf = t => own ? t.id : t.id + '~' + who;
  const cands = ((pack && pack.texts) || []).filter(t => !t.follow && !S.msgs.done[idOf(t)] && G.NOTICE.ok(t) && matches(t.when, who, o));
  if (!cands.length) return null;
  if (!own) { const t = cands[Math.floor(Math.random() * cands.length)]; return Object.assign({}, t, { id: idOf(t) }); }
  // the ones that fit a moment (a holiday, the weather, something you did) go first
  const w = t => fits(t.when);
  cands.sort((a, b) => w(b) - w(a) || Math.random() - 0.5);
  return cands[0];
}
export function textEvent(id) {
  let t = SP.texts[id], from = t && t._from, borrowed = false;
  if (!t && id.includes('~') && SP.who._any) { const [tid, who] = id.split('~'); t = (SP.who._any.texts || []).find(x => x.id === tid); from = who; borrowed = true; }
  if (!t) return null;
  const vz = a => borrowed ? (a || []).map(x => G.voiceize(from, x)) : a;
  return {
    id, from, speech: true, at: (t.when && typeof t.when.time === 'string') ? t.when.time : null, when: t.when,
    bubbles: vz(t.say),
    replies: (t.replies || []).map(r => {
      const fx = Object.assign({}, r.effects || {});
      if (typeof fx.hearts === 'number') fx.hearts = { [from]: fx.hearts };
      return Object.assign({}, r, { effects: fx, then: vz(r.then) });
    })
  };
}

// ---------------------------------------------------------------- one-liners
function linesOf(who, k) { const d = src(who); return (d && d[k]) || []; }
export function mutter(who, at) {
  const c = linesOf(who, 'mutters').filter(m => (m.at === at || m.at === 'any') && matches(m.when, who));
  const kf = x => key(who + '|' + x.line), fresh = c.filter(x => !saidLately(kf(x), 10));
  const m = freshest(who, fresh, kf, x => x.at === at ? 4 : 0);
  return m ? fill(m.line) : null;
}
export function poke(who) {
  const legacy = (D.game.cast[who] && D.game.cast[who].pokes) || [];
  const food = linesOf(who, 'mutters').filter(m => m.at === 'any' && m.when && (m.when.food || m.when.was) && matches(m.when, who)).map(m => m.line);   // tapped, Dani tells you today's rule too
  const all = linesOf(who, 'pokes').concat(legacy, food);
  const l = freshest(who, all, lineKey(who));
  return l ? fill(l) : null;
}
// the thirteen new repair cards (Moss, data/speech/gripes13.json): the five regulars' own, Dez's, Hannah's, Alexis's and Pablo's, and "any" for everybody
// else who has nothing of their own: the packs and the regulars from people.json. Never a legend's household otherwise (Phil, the other Baileys), never a child
export const G13 = { speech: {}, friends: {}, any: {} };
const FRIEND13 = { lg_hannah: 'hannah', lg_alexis: 'alexis', lg_pablo: 'pablo', lg_baileys_dez: 'dez' };
function gripes13(who, type) {
  const own = ((G13.speech[who] || {}).gripes || {})[type]; if (own) return own;
  const f = FRIEND13[who]; if (f) return ((G13.friends[f] || {}).gripes || {})[type] || null;
  if (/^lg_/.test(who) || (G.cast(who) || {}).child || isMinor(who)) return null;
  return G13.any[type] || null;
}
const cat13 = (who, l) => l.indexOf('{cat}') < 0 ? l : l.replace(/\{cat\}/g, ((PM.legends || {})[FRIEND13[who]] || {}).cat_name || 'the cat');
export function gripe(who, type, stage) {
  const g = linesOf(who, 'gripes')[type] || gripes13(who, type);
  if (!g) return null;
  const st = g[Math.max(0, Math.min(g.length - 1, (stage || 1) - 1))] || [];
  const l = freshest(who, unsold(st), lineKey(who));
  return l ? fill(cat13(who, l)) : null;
}
export function thanks(who, how) {
  const t = linesOf(who, 'thanks');
  const l = freshest(who, (t && t[how]) || [], lineKey(who));
  return l ? fill(l) : null;
}
// pick-up reactions from the speech files, same shape as data/reactions.json
export function pickups(who) { return linesOf(who, 'pickup').map(e => Object.assign({ who }, e)); }

// ---------------------------------------------------------------- overheard talk: street, home (they live together) or wall
// stand-in talks use "_a", "_b" for whoever is there
export function talk(where, present, o = {}) {
  const own = ((PM.legends || {}).baileys || {}).table_talks; if (own && !SP.tableIn) { SP.tableIn = true; SP.talks.push(...own); }   // the Baileys' own, once they're loaded
  if (G.NOTICE.any()) present = present.filter(p => !G.NOTICE.away(p));
  const set = new Set(present);
  const slots = w => /^_[a-f]$/.test(w);
  const c = SP.talks.filter(t => t.where === where && (t.who || []).every(w => set.has(w) || (slots(w) && present.length >= t.who.length)) && matches(t.when, (t.who || []).find(w => !slots(w)), o) && (!o.clean || (t.lines || []).every(([, s]) => o.clean(s))));
  // real lines first; the stand-ins only when nothing real fits
  const real = c.filter(t => !t.who.some(slots));
  const tk = x => key('talk|' + x.id), pool = (real.length ? real : c).filter(x => !saidLately(tk(x), 10));
  const t = freshest('talk:' + where, pool, tk);
  if (!t) return null;
  const free = present.filter(p => !t.who.includes(p)).sort(() => Math.random() - 0.5), map = {};
  for (const w of t.who) map[w] = slots(w) ? free.shift() : w;
  return { id: t.id, who: t.who.map(w => map[w]), lines: t.lines.map(([w, s]) => [map[w] || w, fill(s)]) };
}
// everyone who has a street talk with at least one of these people
export function talkPartners(who) { const out = new Set(); for (const t of SP.talks) if ((t.who || []).includes(who)) for (const w of t.who) out.add(w); return out; }

// ---------------------------------------------------------------- town lines: every string in town.json under a key
// town.json is free-form; strings are grouped by the first key they sit under (shop ids, "street", "passersby", "headlines"...)
export function townLines(group) {
  const T = SP.town; if (!T) return [];
  const out = [];
  const walk = (o, top) => {
    if (typeof o === 'string') { if (!group || top === group) out.push(o); return; }
    if (Array.isArray(o)) { for (const x of o) walk(x, top); return; }
    if (o && typeof o === 'object') {
      if (o.when && !matches(o.when, 'town')) return;
      for (const k in o) if (!['id', 'when', 'who'].includes(k)) walk(o[k], top || k);
    }
  };
  walk(T, null);
  return out;
}
export function townLine(group) {
  const l = freshest('town:' + (group || ''), townLines(group), lineKey('town'));
  return l ? fill(l) : null;
}
export const townGroups = () => SP.town && typeof SP.town === 'object' && !Array.isArray(SP.town) ? Object.keys(SP.town).filter(k => !['id', 'when', 'who'].includes(k)) : [];
