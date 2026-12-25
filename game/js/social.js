// Things to spend energy on with people: hangouts and gifts. Plus what happy tenants do for you
// (presents on your step, friends who need a place), and the "coming up" list so nothing lands as a surprise.
import { D, S } from './game.js';
import * as G from './game.js';
import * as SPK from './speech.js';
import * as LV from './levels.js';
import * as N from './newcomers.js';
import { hash } from './clock.js';
import { say } from './words.js';
import * as Folk from './folk.js';
import { atWork } from './biz/own.js';

const h0 = t => Math.floor(G.hearts(t) + 0.001);
const lived = t => S.tenants[t] && S.tenants[t].house && G.owned(S.tenants[t].house);
export const people = () => Object.keys(S.tenants).filter(lived);
// friendship gains are halved above 4 hearts: best friends take work
export function gain(t, n) {
  const before = S.tenants[t].pts || 0;
  G.addPts(t, n);           // addPts halves gains above 4 hearts
  return (S.tenants[t].pts || 0) - before;
}

// ---------------------------------------------------------------- hangouts
const NIGHT_OK = ['bar', 'diner'];
export const canHang = t => !!S.tenants[t] && S.tenants[t].hangDay !== S.day && !atWork(t);
export function hangoutsFor(t, o = {}) {
  const night = S.energy <= 0, h = h0(t);
  const all = (D.hang || []).filter(x => (x.who === t || x.who === 'any') && (x.min || 0) <= h && G.NOTICE.ok(x) && SPK.matches(x.when, t) && (!night || NIGHT_OK.includes(x.where)));
  const own = all.filter(x => x.who === t), any = G.realOf(t) ? [] : all.filter(x => x.who === 'any');   // the real five never say a stand-in's lines
  const done = (S.tenants[t].hung || {});
  const order = a => a.slice().sort((x, y) => (done[x.id] || 0) - (done[y.id] || 0) || hash(S.day, x.id.length + y.id.length) - 0.5);
  return order(own).concat(order(any)).slice(0, o.n || 3);
}
export function hangCost(x) { return { energy: x.energy || 1, cash: G.OWNSHOP.hang(x) }; }
// starts a hangout: pays for it and returns the scene, words filled in
export function startHang(t, id) {
  const x = (D.hang || []).find(h => h.id === id);
  if (!x) return { ok: false, why: 'Not today' };
  if (!canHang(t)) return { ok: false, why: atWork(t) ? `${G.cast(t).name} is at work` : 'One hangout a day each' };
  const c = hangCost(x), night = S.energy <= 0;
  if (S.cash < c.cash) return { ok: false, why: say('noCash') };
  if (!night && S.energy < c.energy) return { ok: false, why: say('noEnergy') };
  if (night && !NIGHT_OK.includes(x.where)) return { ok: false, why: 'Everything but the bar and the diner is shut' };
  G.spendEnergy(c.energy, night);         // at night you borrow it from tomorrow: you stayed out late
  if (c.cash) G.addCash(-c.cash);
  const st = S.tenants[t];
  st.hangDay = S.day; st.hung = st.hung || {}; st.hung[x.id] = S.day; st.talkDay = S.day;
  const o = { who: t };
  const fill = a => (a || []).map(l => SPK.fill(String(l).replace(/\{name\}/g, G.cast(t).name), o));
  const scene = { id: x.id, who: t, name: x.name, where: x.where, late: night, open: fill(x.open), end: fill(x.end),
    beats: (x.beats || []).map(b => ({ say: fill(b.say), replies: (b.replies || []).map(r => ({ label: SPK.fill(r.label), pts: r.pts || 0, then: fill(r.then), flags: r.flags || [] })) })), pts: 0 };
  G.save();
  return { ok: true, scene };
}
export function hangReply(scene, bi, ri) {
  const r = scene.beats[bi] && scene.beats[bi].replies[ri]; if (!r) return null;
  scene.pts += r.pts;
  for (const f of r.flags) G.setFlag(f);
  return r;
}
// +10 for going (+15 for one written for them), plus what the replies earned
export function endHang(scene) {
  const t = scene.who, x = (D.hang || []).find(h => h.id === scene.id) || {};
  const base = x.who === t ? 15 : 10;
  const got = gain(t, base + scene.pts);
  G.did('hung_out', { who: t, what: scene.name });
  LV.addXP(5, 'hangouts');
  G.passTime(30);
  G.save(); G.emit('change');
  return got;
}

// ---------------------------------------------------------------- gifts
export const items = () => (D.gifts && D.gifts.items) || [];
export const item = id => items().find(i => i.id === id);
export const SHOPS = { baek: { name: "Baek's Corner Mart", lot: 'shop_mart', who: 'baek' }, vinny: { name: "Vinny's Pawn", lot: 'shop_pawn', who: 'vinny', need: 'vinny' } };
export const shopOpen = k => !SHOPS[k].need || LV.has(SHOPS[k].need);
export function stock(shop) {
  const all = items().filter(i => String(i.shop || '').split('|').includes(shop));
  // a different handful each day, so the shelves feel alive (always at least 6 if there are that many)
  const n = Math.min(all.length, Math.max(6, Math.ceil(all.length * 0.6)));
  return all.slice().sort((a, b) => hash(S.day * 13 + a.id.length, a.id.charCodeAt(0) + a.id.charCodeAt(a.id.length - 1)) - hash(S.day * 13 + b.id.length, b.id.charCodeAt(0) + b.id.charCodeAt(b.id.length - 1))).slice(0, n).sort((a, b) => a.price - b.price);
}
// own Baek's and his things are half price at that counter. (You'd be buying from yourself, so not free)
export const halfOff = shop => shop === 'baek' && !!(((S.biz || {}).store) || {}).own;
export const costOf = (i, shop) => halfOff(shop) ? Math.ceil(i.price / 2) : i.price;
export function buyItem(id, shop) {
  const i = item(id); if (!i) return { ok: false, why: 'Sold out' };
  const cost = costOf(i, shop); if (S.cash < cost) return { ok: false, why: say('noCash') };
  G.addCash(-cost);
  S.bag[id] = (S.bag[id] || 0) + 1;
  G.remember('bought_gift', { what: i.name });
  G.save(); G.emit('change');
  return { ok: true };
}
export const bagList = () => Object.keys(S.bag || {}).filter(k => S.bag[k] > 0).map(k => Object.assign({ n: S.bag[k] }, item(k) || { id: k, name: k, price: 0 }));
// what they think of each thing: written tastes first, then made up from traits, job and two random picks
export function taste(t, id) {
  const T = (D.gifts && D.gifts.tastes && D.gifts.tastes[t]);
  if (T) { for (const k of ['love', 'like', 'dislike', 'hate']) if ((T[k] || []).includes(id)) return k; return 'ok'; }
  const it = item(id); if (!it) return 'ok';
  const td = G.tdef(t) || {}, c = G.cast(t) || {};
  const words = ((td.traits || []).join(' ') + ' ' + (c.job || '')).toLowerCase(), tags = it.tags || [];
  let score = 0;
  if (/night|owl/.test(words) && tags.includes('coffee')) score += 2;
  if (/pinch|cheap|thrift/.test(words) && it.price <= 5) score += 2;
  if (/gear|mechanic|car/.test(words) && tags.some(g => /car|tool|useful/.test(g))) score += 2;
  if (/foodie|cook|chef/.test(words) && tags.includes('food')) score += 2;
  if (/music|band|drum|loud/.test(words) && tags.includes('music')) score += 2;
  if (/private|quiet/.test(words) && tags.includes('silly')) score -= 1;
  const r = hash(t.length * 31 + t.charCodeAt(0), id.length * 17 + id.charCodeAt(0));
  score += r < 0.12 ? 2 : r < 0.3 ? 1 : r > 0.93 ? -2 : r > 0.8 ? -1 : 0;
  return score >= 3 ? 'love' : score >= 1 ? 'like' : score <= -2 ? 'hate' : score === -1 ? 'dislike' : 'ok';
}
const PTS = { love: 12, like: 6, ok: 2, dislike: -4, hate: -8 };
const SAY_ANY = {
  love: ["Oh, I love this. Where did you find it?", "I almost bought one of these once, and I've been sorry ever since.", "I'm keeping this. You can't have it back.", "My sister's going to be so jealous.", "I can't believe you got me this. Thank you."],
  like: ["Thanks! I can use this.", "Oh, that's really nice. What do I owe you?", "That'll go right by the door.", "I was going to buy one of these this weekend.", "Thank you. You didn't have to go to any trouble."],
  ok: ["Oh, okay. Thank you.", "Thanks. Is there a trick to it?", "That's kind of you. I'll put it with my other things.", "Thank you. What's it for?", "Huh. I've never had one of these."],
  dislike: ["Oh. Thank you. I'll find a drawer for it.", "I think I'm allergic to those, but thank you.", "You know who'd like this? My brother.", "Did you keep the receipt?", "That's nice of you. I've already got one I don't use."],
  hate: ["I'm sorry, I can't take that.", "Could you hang on to it for me? For good, I mean.", "I had a bad time with one of those. Could you take it home with you?", "No, thank you. Really, no.", "Who told you I'd want that?"],
  again: ["You were just here with a present.", "That's two in one day. I haven't got anything for you.", "Are you moving? Is that what this is?", "You should keep this one.", "Is it my birthday? It's not my birthday."]
};
export function give(t, id) {
  if (!S.bag[id]) return { ok: false, why: 'You don\'t have one' };
  const st = S.tenants[t];
  S.bag[id]--; if (!S.bag[id]) delete S.bag[id];
  // their own reaction for each kind; anything they don't have comes from `any`, then the built-in ones
  const SAY = (D.gifts && D.gifts.say) || {}, own = SAY[t] || {}, anyS = SAY.any || {};
  const REAL = { love: '*{name} lights up.*', like: '*{name} smiles and keeps it.*', ok: '*{name} says thank you.*', dislike: '*{name} says thank you and finds a place for it.*', hate: '*{name} gives it back, kindly.*', again: '*{name} laughs. Now there\'s two of them.*' };
  const linesOf = k => (own[k] && own[k].length ? own[k] : G.realOf(t) ? [REAL[k].replace('{name}', (G.cast(t) || {}).name || 'They')] : anyS[k] && anyS[k].length ? anyS[k] : SAY_ANY[k]);   // the real five: what they do, not a stand-in's words
  const once = st.giftDay !== S.day;
  st.giftDay = S.day;
  const k = taste(t, id);
  st.known = st.known || {}; st.known[id] = k;
  const sp = D.gifts && D.gifts.special && D.gifts.special[t] && D.gifts.special[t][id];
  let lines, pts = 0;
  if (!once) lines = [pick(linesOf('again'))];
  else { lines = sp ? SPK.unsold(sp).slice() : [pick(linesOf(k))]; pts = PTS[k]; if (isBirthday(t)) pts *= 2; }
  const got = pts ? gain(t, pts) : 0;
  G.did('gave_gift', { who: t, what: (item(id) || {}).name, how: k });
  G.passTime(10);
  G.save(); G.emit('change');
  return { ok: true, how: once ? k : 'again', lines: lines.map(l => SPK.fill(l, { who: t })), pts: got };
}
const isBirthday = t => { const c = G.cast(t) || {}; return c.birthday != null && c.birthday === ((S.day - 1) % 112) + 1; };
const pick = a => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- happy tenants: presents on your step, friends who need a place
// 4 hearts: about every 2 weeks; 5 hearts: about every 10 days. Two days before, the forecast hints at it.
const giftGap = t => h0(t) >= 5 ? 10 : 14;
// people with their own list use it; made tenants get the ones that fit anybody, plus the {pet}/{hobby}/{work} ones when they have one
function fromFor(t) {
  const F = (D.gifts && D.gifts.from) || {}, me = Folk.person(t);
  if (/^lg_/.test(t)) return [];                                                  // legends never leave presents this way
  const written = !me || (Folk.PM.PM.named || []).some(h => t === h.id || t.startsWith(h.id + '_'));   // people.json and named.json people: their own list or nothing
  let all = F[t] || [];
  if (!all.length && !written) { all = (F.any || []).slice(); for (const k in F.any_has || {}) if (me.parts && me.parts[k]) all = all.concat(F.any_has[k]); }
  const clean = Folk.isClean(t);
  return all.filter(f => h0(t) >= (f.min || 4) && !SPK.soldOut(f) && (!clean || (Folk.lineOk(f.line || '') && Folk.lineOk(f.item || ''))));
}
const giftText = (t, s) => { const me = Folk.person(t); return me ? Folk.PM.fillIn(String(s || ''), me) : SPK.fill(s || '', { who: t }); };
export const lastTalk = t => { const st = S.tenants[t]; return Math.max(st.chatDay || 0, st.talkDay || 0, st.since || 0, st.giftDay || 0, 1); };
export function morning(d, news) {
  // "hasn't seen you in a week": said once, then not again for two weeks (game.json talk, Fern)
  for (const t of people()) { const st = S.tenants[t]; if (h0(t) >= 3 && d - lastTalk(t) > 6 && (st.longDay == null || d - st.longDay >= D.game.talk.say_again_days)) st.longDay = d; }
  // not talking for a week costs a point a day, but only with people above 2 hearts
  for (const t of people()) if (h0(t) >= 3 && d - lastTalk(t) > 7 && !G.PERK.on(S.tenants[t].house, 'quiet')) G.addPts(t, -1);      // (a quiet street: they don't mind, Basil)
  // presents
  for (const t of people()) {
    const st = S.tenants[t];
    if (h0(t) < 4 || !fromFor(t).length) { st.giftAt = null; continue; }
    if (!st.giftAt) st.giftAt = d + 3 + Math.floor(hash(d, t.length) * 4);
    if (d >= st.giftAt) {
      const pool = fromFor(t), left = st.gifts || [], fresh = pool.filter(x => !left.includes(x.item));   // nothing twice until they've left them all
      const f = pick(fresh.length ? fresh : pool);
      st.gifts = (fresh.length ? left : []).concat(f.item);
      const item = giftText(t, f.item);
      S.step.push({ who: t, item, line: giftText(t, f.line), energy: f.energy || 0, day: d });
      if (S.step.length > 6) S.step.shift();
      st.giftAt = d + giftGap(t);
      news.push({ t: 'good', text: `${G.cast(t).name} left something on your step. ♥` });
      G.remember('step_gift', { who: t, what: item });
    }
  }
  // friends who need a place: about every 4 weeks for each tenant at 4+ hearts, one waiting at a time each
  S.refs = (S.refs || []).filter(r => d - r.day <= 10 && lived(r.from));
  for (const t of people()) {
    const st = S.tenants[t];
    if (h0(t) < 4) continue;
    if (!st.refAt) st.refAt = d + 6 + Math.floor(hash(d * 3, t.length) * 8);
    if (d >= st.refAt && !S.refs.some(r => r.from === t)) {
      const hh = N.friendFor(t);
      if (hh) { S.refs.push({ from: t, hh, day: d }); news.push({ t: 'good', text: `${G.cast(t).name} has a friend who needs a place. List an empty house and they'll apply.` }); }
      st.refAt = d + 28;
    }
  }
}
// take what's on the step: energy now (coffee is coffee), the thing goes in your bag if it's giftable
export function takeStep() {
  const got = S.step.splice(0);
  let energy = 0;
  for (const g of got) {
    energy += g.energy || 0;
    if (item(g.item)) S.bag[g.item] = (S.bag[g.item] || 0) + 1;
    else { S.keeps = S.keeps || {}; S.keeps[g.item] = (S.keeps[g.item] || 0) + 1; }
  }
  if (energy) G.spendEnergy(-energy);
  G.save(); G.emit('change');
  return { got, energy };
}

// ---------------------------------------------------------------- coming up: good and bad things you can see before they land
export function ahead() {
  const d = S.day, out = [];
  const wd = ((d - 1) % 7) + 1, tom = (wd % 7) + 1;
  const ren = { good: [], bad: [] };
  for (const t of people()) {
    const st = S.tenants[t], td = G.tdef(t), name = G.cast(t).name;
    const hb = G.holdBack(t);
    if (hb && (td.rent_day === tom || (st.late && st.late.day - d <= 1))) out.push({ k: 'bad', who: t, text: `${name} will hold back a quarter of the rent until the ${String(hb.title).toLowerCase()} is fixed.` });
    // rent due tomorrow, unless it already came this morning. The day before that is when somebody might still pay early (game.js rentDay, Fern)
    if (td.rent_day === tom && !st.late && st.early !== d + 1) out.push({ k: 'rent', who: t, text: `Rent tomorrow: ${name}, ${G.fmtMoney(G.rentOf(t))}.` });
    else if (td.rent_day === (tom % 7) + 1 && !st.late && G.earlyOdds(t)) out.push({ k: 'good', who: t, text: `${name} might pay early: ${G.fmtMoney(G.rentOf(t))}, due in two days.` });
    if (st.late) out.push({ k: 'rent', who: t, text: `${name}'s late rent should land ${st.late.day - d <= 1 ? 'tomorrow' : 'in ' + (st.late.day - d) + ' days'}.` });
    if (st.giftAt && st.giftAt - d <= 2 && st.giftAt > d) out.push({ k: 'good', who: t, text: `${name} is up to something nice. Check your step soon.` });
    if (st.refAt && st.refAt - d <= 3 && st.refAt > d && h0(t) >= 4) out.push({ k: 'good', who: t, text: `${name} keeps mentioning a friend who needs a place.` });
    const sour = st.sour || 0;
    if (!st.warn && sour >= 3) out.push({ k: 'bad', who: t, text: `${name} is getting fed up. A couple more bad days and they'll say so.` });
    else if (st.warn === 1 && sour >= 8) out.push({ k: 'bad', who: t, text: `${name} is close to a second warning.` });
    else if (st.warn === 2 && sour >= 13 && td.newcomer) out.push({ k: 'bad', who: t, text: `${name} is close to giving notice.` });
    if (st.leaving) out.push({ k: 'bad', who: t, text: `${name} leaves in ${st.leaving - d} day${st.leaving - d === 1 ? '' : 's'} unless things get better.` });
    if (h0(t) >= 3 && d - lastTalk(t) > 6 && st.longDay === d) out.push({ k: 'bad', who: t, text: `${name} hasn't seen you in a week. Friendship slips from day 8.` });
  }
  for (const hid in (S.hh || {})) {
    const info = S.hh[hid], left = info.until - d, h = N.hhDef(hid);
    if (h && left <= 3 && left >= 0 && !info.renew) out.push({ k: 'bad', text: `${G.names(h.people.map(p => p.id))}'s lease ends ${left ? 'in ' + left + ' day' + (left > 1 ? 's' : '') : 'today'}.` });
  }
  for (const p of S.problems) {
    if (!G.owned(p.house)) continue;
    const def = D.game.problems[p.type], a = G.lot(p.house).address;
    if (p.fixAt) { out.push({ k: 'good', text: `${p.crew || 'Steve'} fixes the ${def.title.toLowerCase()} at ${a} ${p.fixAt - d <= 1 ? 'tomorrow' : 'in ' + (p.fixAt - d) + ' days'}.` }); continue; }
    const w = G.worsensIn(p);
    if (w === 1) out.push({ k: 'bad', text: `The ${def.title.toLowerCase()} at ${a} gets worse tomorrow.` });
  }
  for (const r of S.reopen || []) if (r.day > d) out.push({ k: 'luck', text: `Bob's patch at ${G.lot(r.house).address}: we'll know in ${r.day - d} day${r.day - d > 1 ? 's' : ''}. Fingers crossed.` });
  for (const r of S.refs || []) out.push({ k: 'good', text: `${G.cast(r.from).name}'s friend is looking for a place. List an empty house.` });
  if (S.step && S.step.length) out.push({ k: 'good', text: `${S.step.length === 1 ? 'Something is' : S.step.length + ' things are'} waiting on your step at home.` });
  const order = { bad: 0, good: 1, luck: 2, rent: 3 };
  return out.sort((a, b) => order[a.k] - order[b.k]);
}
