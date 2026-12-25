// Weekly rentals (Delia, 2026-12-25; notes/eight/BUILD.md section 8). From Level 7 an empty house of yours can be rented out by the week, two at most: somebody
// new every seven days, with their own things in the house, a review with a reason, and an answer from you.
//   S.weekly = { at: { lot: { since, next: the day somebody can come, price: 'low'|'fair'|'high', g: who's in now | null, dirty, clean: { who, day } | null, by, due, revs: [newest first], luck, ending } },
//                seen: { guest: day }, n: { guest: times }, used: { review: day }, fond: [guest], old: { lot: revs }, loud: day, letter: 1 }      nothing at all until the letter or the first one
//   g = { id, from, leave, dirty, bad: { problem: 1 }, fixed: { problem: 1 }, rain, looks, grabs, crew, price, by }
// Words, guests, looks, reviews, numbers: data/weekly.json. Pictures: assets/sprites/weekly.png. Hooks in from outside: G.mornings, G.ROW (the money waits like rent),
// G.EXTRA.busy (no selling), letters, addTodo, and wraps of the house's plan, people, drawing and menu. One line elsewhere: newcomers.js isEmpty (not empty while it's rented by the week).
import { S } from './game.js';
import * as G from './game.js';
import * as N from './newcomers.js';
import * as FX from './fix/fixup.js';
import * as P from './fix/parts.js';
import * as SQ from './fix/squat.js';
import * as SL from './fix/sell.js';
import * as F from './folk.js';
import * as LV from './levels.js';
import * as RULES from './rules.js';
import * as letters from './letters.js';
import * as CALM from './calm.js';
import * as uk from './uikit.js';
import * as ME from './me.js';
import { bitsStrip } from './bits.js';
import { SP, drawKit, drawFx } from './sprites.js';

let J = null, Q = null, T = null, ART = null, GUEST = {};
const LETTER = 'weekly', LOUD = 'weekly_loud', DESK = 'weekly_desk', INK = '#2b2340', DAY = 'wk';
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (s, o = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] == null ? m : o[k])), W = (k, o) => fill(T[k], o);
const money = n => G.fmtMoney(Math.round(n)), five = n => Math.max(5, Math.round(n / 5) * 5), hash = (s, n = 0) => P.hash('wk:' + s, n + (S.seed || 1) * 7);
const wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { return f.call(this, (...b) => was.apply(this, b.length ? b : a), ...a); }; };
const theUi = () => window.__ui || null, addr = id => (G.lot(id) || {}).address || '', cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);

// ================================================================ the rules
export const rec = id => (S && S.weekly && S.weekly.at && S.weekly.at[id]) || null;
export const is = id => !!rec(id);
export const all = () => Object.keys((S && S.weekly && S.weekly.at) || {});
export const data = () => J;
function st() { const w = S.weekly || (S.weekly = {}); for (const k of ['at', 'seen', 'n', 'used', 'old']) w[k] = w[k] || {}; w.fond = w.fond || []; return w; }
const guest = g => (g && GUEST[g.id]) || null;
export const open = () => !!J && LV.level() >= Q.level && S.day >= Q.from_day;
// why this house can't be one ('' when it can). Only ever a house of yours with nobody in it
export function why(id) {
  const l = G.lot(id); if (!J || !l || !G.owned(id) || !FX.isHouse(id) || id === (G.D.game.story_lots || {}).grandma) return 'story'; if (G.tenantsIn(id).length) return 'home';
  if (!open()) return 'level'; if (is(id)) return 'on'; if (SQ.at(id)) return 'squat'; if (SL.selling(id)) return 'sell'; if (all().length >= Q.most) return 'two'; return '';
}
// how the reviews add up: the last few, the start counting as one or two, and a bad one you answered nicely counting for one more
export function stars(id) { const r = rec(id); let s = Q.start_stars * 2, n = 2; for (const v of ((r && r.revs) || []).slice(0, Q.remember)) { s += Math.min(5, v.st + (v.r === 'p' && v.st <= 3 ? 1 : 0)); n++; } return s / n; }
export const shown = id => { const L = ((rec(id) || {}).revs || []); return L.length ? L.slice(0, 12).reduce((a, v) => a + v.st, 0) / Math.min(12, L.length) : null; };
export const full = (id, price) => { const r = rec(id) || {}, m = clamp(1 + Q.stars_k * (stars(id) - Q.stars_mid), Q.mult_min, Q.mult_max); return N.fairRent(id) * Q.full * m * Q.price[price || r.price || 'fair']; };
export const emptyOdds = id => { const r = rec(id); return clamp(Q.empty + Q.empty_per_star * (4 - stars(id)) + Q.price_empty[r.price], Q.empty_min, Q.empty_max) * (r.luck ? Q.smart_k : 1); };
export const fee = (who, id) => five(Math.max(Q[who][1], N.fairRent(id) * Q[who][0]));

export function start(id, price = 'fair') {
  if (why(id)) return false; const w = st(); if ((S.listed || {})[id]) N.unlist(id);
  w.at[id] = { since: S.day, next: S.day + Q.first_in, price, g: null, dirty: false, clean: null, due: 0, revs: w.old[id] || [], first: 1 }; delete w.old[id]; if (S.honor && S.honor.empty) delete S.honor.empty[id];
  if (letters.isOut(LETTER)) letters.done(LETTER); letters.drop(LETTER); w.letter = 1; G.save(); CALM.todoChanged(); return true;
}
function end(id) { const w = st(), r = w.at[id]; if (!r) return; if (r.due) G.collectAt(id); w.old[id] = r.revs; delete w.at[id]; }
// stop: right away with nobody in it, or when they leave
export function stop(id) { const r = rec(id); if (!r) return; if (r.g) r.ending = 1; else end(id); G.save(); CALM.todoChanged(); }
export function keep(id) { const r = rec(id); if (r) delete r.ending; G.save(); }
export function setPrice(id, p) { const r = rec(id); if (r && Q.price[p]) { r.price = p; G.save(); } }
export function clean(id, who) {      // 'you' now, for energy; 'bob' or 'dremo' by the morning, for money
  const r = rec(id); if (!r || !r.dirty || r.g || r.clean) return ''; if (who === 'you') { if (S.energy < Q.clean_energy || !G.spendEnergy(Q.clean_energy)) return 'tired'; r.dirty = false; r.by = 'you'; G.passTime(Q.clean_minutes); }
  else { const f = fee(who, id); if (S.cash < f) return 'poor'; G.addCash(-f); r.clean = { who, day: S.day + 1 }; }
  G.save(); CALM.todoChanged(); return 'ok';
}
export function answer(id, i, how) {
  const r = rec(id), v = r && r.revs[i]; if (!v || v.r) return ''; v.r = how; const w = st(); let said = '';
  if (how === 'm') { r.luck = 1; said = T.after_s; } else if (v.st <= 3) said = T.after_p; else { said = T.after_p_good; if (!w.fond.includes(v.g)) w.fond.push(v.g); if (w.fond.length > 8) w.fond.shift(); }
  G.save(); return said;
}
export const starsText = n => (n === 1 ? T.news_star : W('news_stars', { n }));

// ---------------------------------------------------------------- who comes
export function choose(id, d) {
  const w = st(), now = new Set(all().map(x => (w.at[x].g || {}).id)), s = stars(id), rnd = n => hash('who' + id + ':' + d, n);
  const free = J.guests.filter(g => !now.has(g.id)), long = g => w.seen[g.id] == null || d - w.seen[g.id] >= Q.back_days;
  const back = w.fond.map(k => GUEST[k]).filter(g => g && free.includes(g) && long(g)); if (back.length && rnd(1) < .3) { const g = back[Math.floor(rnd(2) * back.length)]; w.fond = w.fond.filter(k => k !== g.id); return g; }
  let L = free.filter(long); if (!L.length) L = free; const least = Math.min(...L.map(g => w.n[g.id] || 0)); L = L.filter(g => (w.n[g.id] || 0) === least);
  // (a good name brings the quiet ones first; a bad one, the ones nobody else will have)
  const wt = L.map(g => (s >= 4.2 ? 1 / (1 + .5 * (g.loud || 0) + .4 * Math.max(0, g.mess || 0)) : s < 3.3 ? 1 + (g.loud || 0) + Math.max(0, g.mess || 0) : 1)); let t = rnd(3) * wt.reduce((a, b) => a + b, 0);
  for (let i = 0; i < L.length; i++) { t -= wt[i]; if (t <= 0) return L[i]; } return L[L.length - 1];
}
function book(id, r, d, news) {
  r.next = d + Q.cycle;
  if (!r.first && hash('book' + id, d) < emptyOdds(id)) { r.luck = 0; r.nobody = d; news.push({ t: 'bad', text: W('news_empty', { address: addr(id) }) }); return; }
  const g = choose(id, d), w = st(), pay = five(full(id) * (r.dirty ? Q.dirty_pay : 1));
  r.g = { id: g.id, from: d, leave: d + Q.stay, dirty: r.dirty ? 1 : 0, bad: {}, fixed: {}, rain: 0, looks: 0, grabs: 0, crew: 0, price: r.price, by: r.by || null, back: w.seen[g.id] != null ? 1 : 0, paid: pay };
  r.dirty = false; r.clean = null; r.by = null; r.first = 0; r.luck = 0; r.nobody = null; r.due = (r.due || 0) + pay; w.seen[g.id] = d; w.n[g.id] = (w.n[g.id] || 0) + 1;
  for (const p of G.problemsAt(id)) r.g.bad[p.type] = 1;
  news.push({ t: 'rent', text: W('news_in', { who: g.name, address: addr(id) }) });
}

// ---------------------------------------------------------------- the review
const KIND = { drip_faucet: 'leak', roof_leak: 'leak', frozen_pipe: 'leak', ice_dam: 'leak', gutters_fail: 'leak', cold_shower: 'cold', no_heat: 'cold', drafty_window: 'cold', leaky_ducts: 'cold', roaches: 'bugs', mice: 'bugs', wasp_nest: 'bugs', alarm_chirp: 'chirp' };
const HEAVY = new Set(['leak', 'cold', 'bugs']);
const title = k => String((G.D.game.problems[k] || {}).title || '').toLowerCase();
export const nextTo = id => { for (const x of RULES.nextDoor(id, 2)) for (const t of G.tenantsIn(x)) if (plain(t)) return { t, lot: x }; return null; };
const hhOf = t => (S.tenants[t] || {}).hh, plain = t => { const p = G.tdef(t) || {}, h = hhOf(t) && N.hhDef(hhOf(t)), l = (S.tenants[t] || {}).house; return !G.realOf(t) && !F.isMinor(t) && !F.isProtected(t) && !p.minor && !p.child && !(p.age > 0 && p.age < 18) && !(h && (h.legend || h.kids || h.clean || h.friend || F.isProtected(h.id))) && !F.cleanLot(l) && !F.protectedLot(l); };
export function starsFor(id, g) {      // what the week was worth, before anybody finds the words
  const d = S.day, def = GUEST[g.id]; let v = 4.85 + (hash('st' + id, g.from) - .5) * .9 + Q.price_mood[g.price]; if (g.dirty) v -= 2.4;
  let bad = 0; for (const k in g.bad) if (!g.fixed[k]) bad += HEAVY.has(KIND[k]) ? 1.6 : 1.1; v -= Math.min(2.4, bad); if (Object.keys(g.fixed).length && !bad) v += .2; if (g.crew) v -= .4; if (g.by === 'bob') v -= .35; if (g.by === 'dremo') v += .1; if (G.EXTRA.on(id, 'hottub') || G.EXTRA.on(id, 'pool')) v += .25;
  return clamp(Math.round(v), 1, 5);
}
export function review(id, g) {
  const w = st(), def = GUEST[g.id], d = S.day, want = starsFor(id, g), rnd = n => hash('rv' + id + ':' + g.from, n), kinds = [], soft = [], x = {};
  if (g.dirty) kinds.push('dirty'); const bad = Object.keys(g.bad).filter(k => !g.fixed[k] && k !== 'x'); if (bad.length) { const k = bad.sort((a, b) => (HEAVY.has(KIND[b]) ? 1 : 0) - (HEAVY.has(KIND[a]) ? 1 : 0))[0]; x.thing = title(k); kinds.push(KIND[k] || 'broken'); }
  const mended = Object.keys(g.fixed); if (!kinds.length) {
    if (mended.length) { x.thing = title(mended[0]); soft.push('fixed', 'fixed'); } if (g.crew) soft.push('crew', 'crew'); if (g.looks >= Q.looked_at) soft.push('looked'); if (g.grabs) soft.push('grabbed', 'grabbed'); if (g.rain >= 3) soft.push('rain'); if (g.price === 'high') soft.push('price', 'price', 'price');
    if (g.by === 'bob' || g.by === 'dremo') soft.push(g.by); if (g.back) soft.push('again', 'again', 'again'); for (const k of ['hottub', 'pool']) if (G.EXTRA.on(id, k)) { x.extra = k === 'pool' ? 'pool' : 'hot tub'; soft.push('tub'); }
    const n = (def.loud || 0) >= 1 && nextTo(id); if (n) soft.push('next'); }
  { const n = nextTo(id); if (n) x.neighbor = G.cast(n.t).name; }
  const fresh = k => w.used[k] == null || d - w.used[k] >= Q.event_again, ev = k => (J.events[k] || []).map((v, i) => ({ v, k, i, key: k + i })).filter(o => fresh(o.key) && !(/\{(thing|Thing)\}/.test(o.v.t + o.v.p + o.v.m) && !x.thing) && !(/\{neighbor\}/.test(o.v.t + o.v.p + o.v.m) && !x.neighbor));
  const own = def.rev.map((v, i) => ({ v, k: 'g', i, key: g.id + i })), near = L => { const best = Math.min(...L.map(o => Math.abs(o.v.s - want))); L = L.filter(o => Math.abs(o.v.s - want) === best); const old = Math.min(...L.map(o => w.used[o.key] || 0)); L = L.filter(o => (w.used[o.key] || 0) === old); return L[Math.floor(rnd(2) * L.length)]; };
  let L = []; if (kinds.length) L = kinds.flatMap(ev); else if (soft.length && rnd(1) < Q.event_chance) { L = ev(soft[Math.floor(rnd(3) * soft.length)]).filter(o => Math.abs(o.v.s - want) <= 1); }
  const o = near(L.length ? L : own.some(o => fresh(o.key)) ? own.filter(o => fresh(o.key)) : own); w.used[o.key] = d;
  return { g: g.id, k: o.k, i: o.i, st: kinds.length && o.k === 'g' ? Math.min(o.v.s, Math.max(want, 1)) : o.v.s, d, r: null, x };
}
export const lineOf = v => (v.k === 'g' ? (GUEST[v.g] || { rev: [] }).rev : J.events[v.k] || [])[v.i] || null;
export function words(v, k) { const o = lineOf(v); return o ? fill(o[k], Object.assign({ Thing: cap(v.x.thing || '') }, v.x)) : ''; }

function leave(id, r, d, news) {
  const g = r.g, def = guest(g); r.g = null; r.dirty = true;
  if (def) { const v = review(id, g); r.revs.unshift(v); r.revs.length = Math.min(r.revs.length, Q.reviews_keep); r.unread = (r.unread || 0) + 1; news.push({ t: v.st >= 3 ? 'good' : 'bad', text: W('news_left', { who: cap(def.name), address: addr(id), stars: starsText(v.st) }) }); }
  if (r.ending) { if (r.due) news.push({ t: 'rent', text: `${addr(id)}: ${money(r.due)}` }); end(id); news.push({ t: 'good', text: W('news_stopped', { address: addr(id) }) }); }
}
const crewAt = id => S.problems.some(p => p.house === id && p.fixAt) || !!Object.keys((FX.rec(id) || {}).booked || {}).length || BUSY(id);
let BUSY = () => false;
export function morning(d, news) {
  if (!J) return; if (S.weekly) for (const id of all()) {
    const w = st(), r = w.at[id]; if (!G.owned(id) || G.tenantsIn(id).length) { w.old[id] = r.revs; delete w.at[id]; continue; }      // it's gone, or somebody lives there now
    if (S.honor && S.honor.empty) delete S.honor.empty[id];                                                                            // never "standing empty": no squatters
    if (r.clean && d >= r.clean.day) { r.dirty = false; r.by = r.clean.who; news.push({ t: 'fix', text: W('news_clean', { who: crewN(r.by), address: addr(id) }) }); r.clean = null; }
    if (r.g && !GUEST[r.g.id]) r.g = null;
    if (r.g) { const g = r.g, now = G.problemsAt(id).map(p => p.type); for (const k in g.bad) if (!now.includes(k)) g.fixed[k] = 1; for (const p of G.problemsAt(id)) if (p.opened < d) { g.bad[p.type] = 1; delete g.fixed[p.type]; }
      if (G.weatherOn(d) === 'rain') g.rain++; if (crewAt(id)) g.crew++; if (d >= g.leave) leave(id, r, d, news); }
    if (!w.at[id]) continue; if (!r.g && d >= r.next) book(id, r, d, news);
    if (r.g && r.g.from < d) {      // they live harder than a tenant: the same dice, a little loaded
      const def = guest(r.g), h = FX.rec(id), l = G.lot(id); if (h) P.wear(h, l, 1, { lived: true, mult: Q.wear, slow: G.PERK.on(id, 'bones') || 1 });
      if (!G.problemsAt(id).length) { const ty = FX.cardRoll(id, hash('br' + id, d), hash('bk' + id, d), Q.breaks * (def.brk || 1) * (1 + .12 * (def.mess || 0))); if (ty) { G.openProblem(id, ty, 'new'); if (G.problemsAt(id).some(p => p.type === ty)) r.g.bad[ty] = 1; } }
      grumble(id, r, d, def);
    }
  }
  if (S.weekly) CALM.todoChanged(); invite();
}
function grumble(id, r, d, def) {      // next door hears them: one text, half a heart, not again for a month
  const w = st(); if ((def.loud || 0) < Q.grumble_loud || d - r.g.from !== 2 || (w.loud != null && d - w.loud < Q.grumble_every) || hash('gr' + id, d) > Q.grumble_chance) return;
  const n = RULES.nextDoor(id, 2).filter(x => G.owned(x)).flatMap(x => G.tenantsIn(x)).find(t => plain(t) && !(S.tenants[t] || {}).leaving); if (!n || !letters.ask(LOUD, { days: 3 })) return;
  w.loud = d; G.addPts(n, -Q.grumble_pts); letters.send(LOUD, { from: n, say: [fill(pick(T.loud), { noise: T.noise[def.id] || T.noise.any })], days: 3, replies: [{ label: T.loud_plain, then: pick(T.loud_plain_say), do: 'p:' + n }, { label: pick(T.loud_smart), then: pick(T.loud_smart_say), do: 'm:' + n }] });
}
function invite() {      // one letter, ever: the visitors' desk at Town Hall
  if (!open() || (S.weekly && S.weekly.letter) || all().length) return; if (!S.owned.some(id => !why(id) && !(S.listed || {})[id])) { letters.drop(LETTER); return; } if (!letters.ask(LETTER, { fun: true, isNew: true, days: Q.letter_days })) return; st().letter = 1;
  letters.send(LETTER, { from: DESK, say: T.letter, days: Q.letter_days, replies: [{ label: T.letter_yes, then: T.letter_yes_say, do: 'yes' }, { label: T.letter_no, then: T.letter_no_say, do: 'no' }] });
}
export const when = n => (n <= 0 ? T.when_0 : n === 1 ? T.when_1 : W('when_n', { n }));

// ================================================================ the picture: who's in the house, and what they brought
const LOOKS = new Map(), lookFor = p => { let L = LOOKS.get(p); if (!L) LOOKS.set(p, L = ME.fixLook(JSON.parse(JSON.stringify(p.look)))); return L; };
const size = f => { if (f.startsWith('house:')) { const r = SP.house && SP.house.frames[f.slice(6)]; return r ? [r[2], r[3]] : [0, 0]; } const r = ART && ART.frames[f]; return r ? [r[2], r[3]] : [0, 0]; };
export function art(ctx, f, x, y, flip) {      // x: the middle, y: the floor line
  const [w, h] = size(f); if (!w) return; const X = Math.round(x - w / 2), Y = Math.round(y - h);
  if (f.startsWith('house:')) return drawKit(ctx, f.slice(6), X, Y); const r = ART.frames[f]; if (!flip) return ctx.drawImage(ART.img, r[0], r[1], w, h, X, Y, w, h);
  ctx.save(); ctx.translate(2 * Math.round(x), 0); ctx.scale(-1, 1); ctx.drawImage(ART.img, r[0], r[1], w, h, X, Y, w, h); ctx.restore();
}
const nowG = H => { const r = !H.home && H.lotId && rec(H.lotId); return r && r.g && GUEST[r.g.id] && ART && !H.decorating() ? r.g : null; };
const key = H => { const g = nowG(H); return g ? g.id + ':' + g.from : ''; };
const dayOf = g => clamp(S.day - g.from, 0, 5), night = () => S.energy <= 0;
const STAY = /bed|crib|toilet|shower|tub|bath|sink|stove|fridge|counter|cabinet|kitch|washer|dryer|stairs|furnace|dish|duct|heater|oven|island/;
const firstF = q => { const f = (q.names || [])[0] || (q.day ? q.f + '_' + q.day[q.day.length - 1] : q.f); return size(f)[0] ? f : q.f + '_0'; };
// where the biggest thing goes: a clear bit of floor in the living room if there is one, the couch out of the way if there isn't
export function placeSet(H, def, loose = 0) {      // loose: a trailer with no room to turn round. 1 = the bed goes too, 2 = and a doorway may get tight
  const Z = def.set, items = H.plan.items, kz = loose > 1 ? [] : H.keepZones(), out = []; let x0 = -Z.w / 2, x1 = Z.w / 2, tall = 0, low = 0;
  for (const q of Z.parts) { if (q.when_free) continue; const [w, h] = size(firstF(q)); if (q.left) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x + Math.min(w, 34)); } else { x0 = Math.min(x0, q.x - w / 2); x1 = Math.max(x1, q.x + w / 2); } if (q.l === 'floor') low = Math.max(low, q.y); if (q.l !== 'floor' && q.f !== 'kite') tall = Math.max(tall, h - q.y); }
  const at = def.people.flatMap(p => p.do.concat(p.late || []).filter(s => s.at && !s.ns).map(s => s.at));
  for (const r of H.rooms) {
    if (/bath|hall|laundry|closet/.test(r.id) || r.out) continue; const base = /liv|main|great/.test(r.id) ? 0 : /bed/.test(r.id) ? 9 : /kitch/.test(r.id) ? 6 : 5, L = r.x + 2 - x0, R = r.x + r.w - 2 - x1, top = r.y + r.face + Math.min(Z.d, 14) + 2, bot = r.y + r.h - 5;
    for (let ay = Math.round(top); ay <= bot; ay += 3) for (let ax = Math.round(L); ax <= R + .5; ax += 3) {
      const a = ax - Z.w / 2, b = ay - Z.d, c = ax + Z.w / 2, d = ay; if (kz.some(z => Math.min(c, z[2]) > Math.max(a, z[0]) && Math.min(d + 1, z[3]) > Math.max(b, z[1]))) continue;
      let cost = base + Math.max(0, r.y - 1 - (ay - tall)) * .9 + (bot - ay < 7 ? 2 : 0) + Math.max(0, ay + low - (r.y + r.h - 2)) * .8, ok = true; const gone = [];
      for (const i of items) {
        if (i.layer !== 'solid' || i.on) continue; const [p, q, s, t] = H.footprint(i), ov = Math.min(c + 2, s) - Math.max(a - 2, p), od = Math.min(d + 2, t) - Math.max(b - 2, q), fixed = STAY.test(((i.k || '') + ' ' + (i.hk || '') + ' ' + (i.fur || '')).replace(/\w*bed\w*/g, m => (loose ? '' : m)));
        if (ov > 0 && od > 0) { if (fixed) { ok = false; break; } gone.push(i); cost += 2.5 + i.w * i.h / 260; continue; }
        const ox = Math.min(ax + x1, i.x + i.w) - Math.max(ax + x0, i.x); if (ox > 1 && Math.max(i.sort, i.y + i.h) > ay - Z.d - 1 && i.y < ay + 7) { const c1 = (ay + 9 - i.y) * ox / 14, c2 = 2.5 + i.w * i.h / 260; if (!fixed && c2 < c1) { gone.push(i); cost += c2; } else cost += Math.min(22, c1); }      // it would stand in front of the set
        else if (ox > 1 && i.y + i.h <= ay && i.y + i.h > ay - tall + 6) cost += Math.min(9, (i.y + i.h - (ay - tall)) * ox / 70) + (fixed ? 1 : 0);                                                                       // the set would hide it
      }
      if (!ok) continue; for (const [dx, dy] of at) { const x = ax + dx, y = ay + dy; if (x < r.x + 5 || x > r.x + r.w - 5 || y < r.y + r.face + 3 || y > r.y + r.h - 2) cost += .8; }
      out.push({ cost, ax, ay, r, gone });
    }
  }
  return out.sort((a, b) => a.cost - b.cost);
}
function build(H) {
  H.wk = null; const g = nowG(H); if (!g) return; const def = GUEST[g.id], items0 = H.plan.items, spots0 = H.spots, Z = def.set, all0 = H.grid && H.reach(), roomsOf = seen => { const n = {}; for (let i = 0; i < seen.length; i++) if (seen[i]) { const [x, y] = H.grid.center(i % H.grid.W, Math.floor(i / H.grid.W)); n[H.roomAt(x, y).id] = (n[H.roomAt(x, y).id] || 0) + 1; } return n; }, before = roomsOf(all0);
  let got = null; for (let loose = 0; loose < 3 && !got; loose++) { const failed = []; for (const c of placeSet(H, def, loose)) {
    if (failed.length > 40) break; if (failed.some(o => o.r === c.r && Math.abs(o.ax - c.ax) < 6 && Math.abs(o.ay - c.ay) < 6)) continue; const drop = new Set(c.gone); for (const i of items0) if (i.on && c.gone.some(o => o.uid && o.uid === i.on)) drop.add(i);
    const it = { k: 'wk_set', layer: 'solid', x: c.ax - Z.w / 2, y: c.ay - Z.d, w: Z.w, h: Z.d, sort: c.ay, room: c.r, uid: 'wk_set' }; H.plan.items = items0.filter(i => !drop.has(i)).concat(it); H.spots = spots0.filter(s => !s.item || !drop.has(s.item)); H.buildGrid();
    const after = roomsOf(H.reach()); if (Object.keys(before).every(k => (after[k] || 0) >= Math.min(before[k], 6))) { got = c; break; } failed.push(c);
  } }
  if (!got) { H.plan.items = items0; H.spots = spots0; H.buildGrid(); }
  H.wk = { key: key(H), g, def, set: got, ax: got ? got.ax : 0, ay: got ? got.ay : 0, room: got ? got.r : null, id: {}, off: {}, roll: null, talkT: 1.6, talk: null, t: 0 };
}
// the nearest bit of open floor in the same room, not where another guest stands
function stand(H, x, y, room, me) {
  const g = H.grid, others = H.people.filter(q => q.wk && q !== me).map(q => q.path && q.path.length ? q.path[q.path.length - 1] : [q.x, q.y]); let best = null, bd = 1e9;
  for (let cy = 0; cy < g.H; cy++) for (let cx = 0; cx < g.W; cx++) { if (!g.walk[g.i(cx, cy)]) continue; const [a, b] = g.center(cx, cy); if (room && !(a >= room.x && a <= room.x + room.w && b >= room.y && b <= room.y + room.h)) continue; const d = Math.hypot(a - x, (b - y) * 1.3) + (others.some(o => Math.abs(o[0] - a) < 15 && Math.abs(o[1] - b) < 9) ? 30 : 0); if (d < bd) { bd = d; best = [a, b]; } }
  return best || H.clampIn(x, y);
}
function spawn(H) {
  H.people = H.people.filter(p => !p.wk); const K = H.wk; if (!K) return;
  K.def.people.forEach((q, i) => { const p = H.makePerson('wk_' + K.g.id + '_' + i, 0, 0); Object.assign(p, { wk: q, i, si: -1, up: 0, z: 0 }); H.looks[p.id] = lookFor(q); H.people.push(p); const r = K.room || H.rooms.find(o => !/bath|hall/.test(o.id)) || H.rooms[0]; [p.x, p.y] = stand(H, (K.ax || r.x + r.w / 2) + (i ? 14 * (i % 2 ? 1 : -1) : 0), (K.ay || r.y + r.h - 12) + 9, r, p); });
  for (const p of H.people) if (p.wk) { if (night() && K.def.night !== 'up') bed(H, p, true); else { p.t0 = p.i * 1.3; next(H, p, true); } }
}
const listOf = (H, p) => (p.wk.late && dayOf(H.wk.g) >= 4 ? p.wk.late : p.wk.do);
// the next thing they do. here: put them there straight away (you've just looked in)
function next(H, p, here) {
  const K = H.wk, L = listOf(H, p); let s = null; if (p.zz) { p.zz = false; }
  for (let n = 0; n <= L.length && !s; n++) { p.si = (p.si + 1) % L.length; const q = L[p.si]; if (!K.set && q.at) continue; if (here && q.t == null && !q.sync) continue; if (q.go && q.go !== 'roam' && !seat(H, p, q.go)) continue; s = q; }
  s = s || { go: 'roam', pose: 'idle', t: 4 }; begin(H, p, s, here);
}
const seat = (H, p, use) => { const L = H.spots.filter(q => q.use === use || (use === 'couch' && q.use === 'tv')).filter(q => !H.people.some(o => o !== p && (o.spot === q.id || o.target === q.id))); return L.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] || null; };
const down = p => { p.y -= p.z || 0; p.z = 0; p.up = 0; };
function begin(H, p, s, here) {
  const K = H.wk; down(p); p.s = s; p.spot = null; p.target = null; p.sync = null; p.go = false; p.anim = null; const inSet = p.inSet; p.inSet = false; let x = p.x, y = p.y, end = null;
  if (s.go === 'roam') { const r = Math.random() < .6 && K.room ? K.room : pick(H.rooms.filter(q => !/bath/.test(q.id)) || [H.rooms[0]]); [x, y] = stand(H, r.x + 8 + Math.random() * (r.w - 16), r.y + r.face + 8 + Math.random() * (r.h - r.face - 14), r, p); }
  else if (s.go) { const q = seat(H, p, s.go); if (q && s.near) [x, y] = H.bedside(q); else if (q) { x = q.x; y = q.y; p.target = q.id; } }
  else if (s.at) { x = K.ax + s.at[0]; y = K.ay + s.at[1]; if (s.ns) { end = [x, y]; p.inSet = true; } else [x, y] = stand(H, x, y, K.room, p); }
  if (here) { p.x = x; p.y = y; p.path = []; return there(H, p); }
  if (Math.hypot(p.x - x, p.y - y) < 1.5) { p.path = []; return there(H, p); }
  const path = []; let sx = p.x, sy = p.y;
  if (inSet && !end) { [sx, sy] = stand(H, p.x, K.ay + 6, K.room, p); path.push([p.x, sy], [sx, sy]); }      // out the front way
  if (end) { if (inSet) path.push(end); else { const [fx, fy] = stand(H, x, K.ay + 6, K.room, p); path.push(...H.route(sx, sy, fx, fy), [x, fy], end); } } else path.push(...H.route(sx, sy, x, y));
  p.path = path; p.state = 'walk'; p.speed = s.sp || 27; p.actT = 0;
}
function there(H, p) {
  const s = p.s, K = H.wk; p.state = 'act'; p.actT = 0; p.spot = p.target; p.target = null; p.path = []; p.timer = s.t == null ? 0 : Array.isArray(s.t) ? s.t[0] + Math.random() * (s.t[1] - s.t[0]) : s.t; p.up = s.up || s.sit || 0; p.z = s.z || 0; p.y += p.z; p.fxT = .4;
  if (s.sync) p.sync = s.sync; else act(H, p);
}
function act(H, p) {      // the step starts: a door opens, a ball goes
  const s = p.s, K = H.wk; p.go = true; p.actT = 0; for (const o of [s.set, s.part]) if (o) Object.assign(K.id, o); if (s.reset) K.id[s.reset] = 0; if (s.roll) K.roll = { t: 0, id: s.roll }; if (s.snd) uk.sfx(s.snd, { vol: .3 }); if (s.juggle) K.jug = null;
}
function bed(H, p, here) {
  if (p.wk.night != null && H.wk.set) { begin(H, p, p.wk.do[p.wk.night], here); p.zz = true; p.timer = 1e9; return; }      // (the napper has her own)
  down(p); p.zz = true; const q = seat(H, p, 'bed'); p.s = { pose: q ? null : 'blanket_sit', t: 1e9, zzz: !q }; p.target = q ? q.id : null; p.sync = null; let x, y; if (q) { x = q.x; y = q.y; } else { const K = H.wk, r = K.room || H.rooms[0]; [x, y] = stand(H, K.ax + (p.i % 2 ? 1 : -1) * (12 + 7 * p.i), K.ay + 9, r, p); }
  if (here) { p.x = x; p.y = y; p.path = []; return there(H, p); } const out = p.inSet ? stand(H, p.x, H.wk.ay + 6, H.wk.room, p) : null; p.path = out ? [[p.x, out[1]], out, ...H.route(out[0], out[1], x, y)] : H.route(p.x, p.y, x, y); p.inSet = false; p.state = 'walk'; p.speed = 24; p.actT = 0;
}
function step(H, p, dt) {      // one guest, one tick (the house's own people have their own: houseview update)
  p.actT += dt; if (p.angry) p.angry = Math.max(0, p.angry - dt); if (p.bubble) { p.bubble.secs -= dt; if (p.bubble.secs <= 0) p.bubble = null; } if (!p.bubble && p.bubbles.length) p.bubble = p.bubbles.shift();
  if (p.state === 'held') { const k = Math.min(1, dt * 18); p.x += (p.hx - p.x) * k; p.y += (p.hy + H.holdOff(p) - p.y) * k; return; }
  if (p.state === 'fall') { p.hz -= dt * 140; if (p.hz <= 0) { p.hz = 0; p.state = 'land'; p.actT = 0; H.addFx('dust', p.x, p.y - 2); } return; }
  if (p.state === 'land') { if (p.actT > .4) landed(H, p); return; }
  if (p.state === 'wait') { p.timer -= dt; if (p.timer <= 0) { if (p.back) { p.back = false; const r = H.wk.room || H.rooms[0], [x, y] = stand(H, r.x + r.w / 2, r.y + r.h - 10, r, p); p.s = { t: 1 }; p.path = H.route(p.x, p.y, x, y); p.state = 'walk'; p.speed = 38; p.target = null; } else if (night() && H.wk.def.night !== 'up') bed(H, p); else next(H, p); } return; }
  if (p.state === 'walk') { const g = p.path[0]; if (!g) return there(H, p); const dx = g[0] - p.x, dy = g[1] - p.y, d = Math.hypot(dx, dy), n = p.speed * dt; if (d <= n) { p.x = g[0]; p.y = g[1]; p.path.shift(); } else { p.x += dx / d * n; p.y += dy / d * n; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; } if (p.s && p.s.drag) H.wk.off[p.s.drag] = p.x - H.wk.ax; return; }
  if (p.y < H.bottom) p.outside = false;
  if (p.zz) { if (!night()) { p.zz = false; next(H, p); } return; } if (night() && H.wk.def.night !== 'up') return bed(H, p);
  if (p.sync) { const L = H.people.filter(q => q.wk && listOf(H, q).some(s => s.sync === p.sync)); if (L.every(q => q.sync === p.sync && q.state === 'act')) for (const q of L) { q.sync = null; act(H, q); } else if (p.actT > 40) { p.sync = null; act(H, p); } return; }
  const s = p.s || {}; p.timer -= dt; p.fxT -= dt; if (s.fx && p.fxT <= 0) { p.fxT = s.fx === 'steam' ? .5 : 1.1; const f = facing(p); if (s.fx === 'steam' && s.iron) H.addFx('steam', ironX(H), H.wk.ay - 20); else if (s.fx === 'steam') H.addFx('steam', H.wk.ax + (Math.random() < .5 ? -8 : 8), H.wk.ay); else H.addFx('note', p.x + f * 7, p.y - 22 - p.up); }
  if (p.timer <= 0) next(H, p);
}
function landed(H, p) {
  const K = H.wk, how = p.dropped === 'broken' ? 'floor' : p.dropped, L = T.drop[how] || T.drop.floor; p.bubbles = []; p.bubble = null; H.say(p, pick(L)); p.state = 'wait'; p.timer = 2.6; p.s = null; p.back = how === 'outside'; p.angry = how === 'outside' || how === 'door' ? 2 : 0;
  if (p.outside && !p.back) p.back = true;
}
// what they say: the day's few lines, once when you look in, again when you tap somebody or stay a while
function talk(H, dt) {
  const K = H.wk; if (night()) { K.talk = null; return; } const ex = K.def.talk[dayOf(K.g)] || []; K.talkT -= dt; if (K.talkT > 0) return;
  if (!K.talk) K.talk = 0; if (K.talk >= ex.length) { K.talk = null; K.talkT = 42; return; } const [i, t] = ex[K.talk], p = H.people.find(q => q.wk && q.i === i); if (!p || ['held', 'fall', 'land'].includes(p.state)) { K.talkT = 1; return; }
  p.bubbles = []; p.bubble = null; const secs = clamp(1.9 + t.length * .055, 2.6, 7); H.say(p, t, secs); K.talk++; K.talkT = secs + .35;
}
const SIDE = new Set(['carry_walk', 'hug_sway', 'kneel', 'push', 'slide', 'smack', 'sneak', 'swing', 'tug', 'vacuum', 'water', 'write_floor', 'side', 'crouch', 'peek']);
const facing = p => { const s = p.s || {}; if (p.state === 'walk') return p.path[0] && p.path[0][0] < p.x ? -1 : 1; if (s.flip != null) return s.flip ? -1 : 1; if (s.at && s.at[0] > 5) return -1; return 1; };
const ironX = H => H.wk.ax - 5 + Math.sin(H.wk.t * 2.4) * 9;
function drawGuest(H, ctx, p) {
  const look = lookFor(p.wk), s = p.s || {}, moving = p.state === 'walk', pose = (moving ? (s.with_ || s.drag ? s.pose : null) : p.state === 'act' ? (p.sync ? 'side' : s.pose) : null); p.up = p.up || 0;
  if (moving && s.with_) { const f = facing(p); K1(ctx, H, s.with_, p.x + f * 11, p.y + 1, f < 0); }
  const spot = p.spot && H.spot(p.spot), own = spot && !(p.state === 'act' && ['idle', 'back'].includes(spot.act) && s.pose);
  if (p.state === 'held' || p.state === 'fall' || p.state === 'land' || own || (!pose && !p.up)) { H.drawMe(ctx, p, ME.bake(look, false)); return props(H, ctx, p, 1); }
  const said = p.bubble && !s.hold && (!pose || pose === 'idle' || pose === 'side'), nm = said && !p.up ? 'talk' : pose || 'idle', t = p.actT; let strip, fi, flip = false, x = p.x, y = p.y - p.z;
  if (nm === 'side' || nm === 'back') [fi, flip] = [ME.meFrame(nm === 'side' ? 'walk_right' : 'walk_up', 0)[0], nm === 'side' && facing(p) < 0]; else if (ME.hasMeAnim(nm)) [fi, flip] = ME.meFrame(nm === 'idle' && t % 4.2 > 4.05 ? 'blink' : nm, t);
  if (fi != null) strip = ME.bake(look, false); else { const a = SP.bitsMe && SP.bitsMe.anims[nm]; if (!a) { H.drawMe(ctx, p, ME.bake(look, false)); return; } let i = Math.floor(t * (a.fps || 4)); i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length; fi = a.frames[i]; if (typeof fi === 'string') fi = SP.bitsMe.frames.indexOf(fi); strip = bitsStrip(look, fi); flip = SIDE.has(nm) && facing(p) < 0; }
  if (s.shake && !uk.still()) x += Math.floor(H.wk.t * 14) % 2 ? .5 : -.5; if (s.bob && !uk.still()) y -= Math.floor(t * 2) % 2;
  if (!p.up && !p.inSet) { ctx.fillStyle = 'rgba(43,35,64,.3)'; ctx.beginPath(); ctx.ellipse(Math.round(p.x), Math.round(y) + .5, 6, 2.2, 0, 0, 7); ctx.fill(); }
  y -= p.up; if (strip) ME.drawMeFrame(ctx, strip, fi, flip, x, y); p.seatUp = p.up || null; p.hit = [p.x - 7, y - 16, p.x + 7, y + 1]; props(H, ctx, p, 0); if (s.zzz) drawFx(ctx, 'fx_zzz', p.x + (s.pose === 'lie_couch' ? 12 : 10), y - 20 - (Math.floor(H.wk.t * 1.5) % 2) * 2);
}
const K1 = (ctx, H, id, x, y, flip) => { const q = H.wk.def.set.parts.find(o => o.id === id); if (q) art(ctx, q.f, x, y, flip); };
function props(H, ctx, p, off) {      // what's in their hands
  const s = p.s || {}, K = H.wk; if (!K || p.state === 'held' || p.state === 'fall' || p.state === 'land') return;
  if (s.hold && (p.state === 'act' && !p.spot || p.state === 'walk')) art(ctx, s.hold, p.x + 9, p.y - (s.bob && p.state === 'act' && !uk.still() ? Math.floor(p.actT * 2) % 2 : 0));
  if (s.juggle === 1 && p.state === 'act') for (let i = 0; i < 3; i++) { const u = (p.actT * .85 + i / 3) % 1, side = Math.floor(p.actT * .85 + i / 3) % 2 ? 1 : -1; const at = [side * (8 - 16 * u), -10 - Math.sin(u * Math.PI) * 22]; (p.bags = p.bags || [])[i] = at; art(ctx, 'bag_' + i, p.x + at[0], p.y + at[1]); }
  if (s.juggle === 2 && p.state === 'act') [[-11, 3], [9, 5], [2, 7]].forEach(([a, b], i) => {      // down they come, one after the other; and when he kneels, back up into his hands
    let x = a, y = b; if (s.pose === 'dust' && p.bags && p.bags[i]) { const u = clamp((p.actT - i * .07) / .34, 0, 1), o = p.bags[i]; x = o[0] + (a - o[0]) * u; y = o[1] + (b - o[1]) * u * u; }
    if (s.pose === 'kneel') { const u = clamp((p.actT - .5 - i * .4) / .3, 0, 1); if (u >= 1) return; x = a * (1 - u); y = b + (-9 - b) * u; } art(ctx, 'bag_' + i, p.x + x, p.y + y);
  });
}
// ---------------------------------------------------------------- their things
const RAIL = u => [Math.cos(u) * 25, Math.sin(u) * 9];
function scene(H, ctx, items) {
  const K = H.wk; if (!K || !K.set) return; const di = dayOf(K.g), t = K.t, still = uk.still(), parts = K.def.set.parts, X = K.ax, Y = K.ay, used = H.people.map(p => p.wk && p.state !== 'held' && p.s && p.s.with_).filter(Boolean);
  for (const q of parts) {
    if ((q.from_day != null && di < q.from_day) || (q.to_day != null && di > q.to_day) || (q.when_free && used.includes(q.id))) continue; let f = q.f, x = X + q.x, y = Y + q.y;
    if (q.day) f += '_' + q.day[di]; else if (q.id && (q.names || size(f + '_1')[0] && !q.n)) { const i = K.id[q.id] || 0; f = q.names ? q.names[q.spin && i ? 1 + Math.floor(t * 7) % 2 : i] : f + '_' + i; if (q.bounce) f = q.names[i && !still ? Math.floor(t * 2.6) % 2 : 0]; } else if (q.n) f += '_' + (still ? 0 : Math.floor(t * (q.fps || 0)) % q.n);
    if (q.id && K.off[q.id] != null) x = X + K.off[q.id];
    if (q.pace && !still) x += Math.round(Math.sin(t * .5) * q.pace); if (q.wob && di >= 2 && !still) x += Math.sin(t * 1.4) > .6 ? 1 : 0;
    if (q.left) x += size(f)[0] / 2;
    if (q.id === 'iron') { const p = H.people.find(o => o.wk && o.s && o.s.iron && o.state === 'act'); if (p) x = ironX(H); }
    if (q.id === 'ball') { const R = K.roll; if (R) { const u = Math.min(1, R.t / 1.1); x = X + q.roll[0] + (q.roll[1] - q.roll[0]) * u; f = 'ball_' + Math.floor(R.t * 9) % 2; if (u >= 1) continue; } else f = 'ball_0'; }
    if (q.id === 'ship' && K.id.ship && !still) x += Math.floor(t * 14) % 2;
    if (q.f === 'kite') { kite(H, ctx, items, x, y, t, still); continue; }
    items.push({ y: q.l === 'floor' ? -1e5 + q.y : Y + (q.s != null ? q.s : q.y), f: q.l === 'floor' ? () => { const r = K.room; ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y + r.face, r.w, r.h - r.face); ctx.clip(); art(ctx, f, x, y); ctx.restore(); } : () => art(ctx, f, x, y) });
    if (q.train) train(ctx, items, x, y, t, still); if (q.beam) beam(H, ctx, items, x, y, t, still);
  }
}
function train(ctx, items, x, y, t, still) {
  for (let i = 0; i < 3; i++) { const u = (still ? 1 : t * .8) - i * .5, [a, b] = RAIL(u), right = Math.sin(u) < 0; items.push({ y: -9e4 + b, f: () => art(ctx, i ? 'car' : right ? 'train_r' : 'train_l', x + a, y - 9 + b) }); }
}
function kite(H, ctx, items, x, y, t, still) {
  const a = still ? 0 : Math.sin(t * 1.1) * 4, b = still ? 0 : Math.sin(t * 2.3) * 2, p = H.people.find(q => q.wk && q.s && q.s.kite && q.state === 'act'), kx = Math.round(x + a), ky = Math.round(y - 12 + b), hx = p ? p.x - 3 : H.wk.ax - 14, hy = p ? p.y - (p.s.pose === 'reach_up' ? 20 : 9) : H.wk.ay - 2;
  items.push({ y: H.wk.ay + 40, f: () => { ctx.fillStyle = 'rgba(43,35,64,.55)'; const n = Math.ceil(Math.max(Math.abs(hx - kx), Math.abs(hy - ky))) + 8; for (let i = 0; i <= n; i++) { const u = i / n, px = kx + (hx - kx) * u, py = ky + (hy - ky) * u + Math.sin(u * Math.PI) * 5; ctx.fillRect(Math.round(px), Math.round(py), 1, 1); } art(ctx, 'kite', kx, ky + 4); } });
}
function beam(H, ctx, items, x, y, t, still) {      // round and round, never past the walls
  const r = H.wk.room, a = still ? .6 : t * 1.1, k = Math.cos(a), cy = y - 25, L = 95 * k, w = 6 + 13 * Math.abs(k); if (Math.sin(a) < -.35) return;
  items.push({ y: H.wk.ay + 30, f: () => { ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip(); ctx.fillStyle = `rgba(255,236,150,${night() ? .42 : .26})`; ctx.beginPath(); ctx.moveTo(x, cy - 3); ctx.lineTo(x + L, cy - w); ctx.lineTo(x + L, cy + w); ctx.lineTo(x, cy + 3); ctx.closePath(); ctx.fill(); ctx.restore(); } });
}

export function installHouse(HouseView) {
  if (!J) return; const V = HouseView.prototype;
  wrap(V, 'loadPlan', function (was, id) { const r = was(); try { build(this); if (this.wk) for (const p of this.people || []) if (p.wk) { p.inSet = false; p.spot = null; } } catch (e) { console.error('weekly', e); this.wk = null; } return r; });
  wrap(V, 'open', function (was, id) { this.wk = null; const r = was(); try { spawn(this); const q = nowG(this); if (q) { q.looks++; const R = rec(id); R.unread = R.unread || 0; } } catch (e) { console.error('weekly', e); } return r; });
  wrap(V, 'update', function (was, dt) {
    const L = (this.people || []).filter(p => p.wk), K = this.wk; if (!K && !L.length && !key(this)) return was();
    this.people = this.people.filter(p => !p.wk); try { was(); } finally {
      if (!this.home) this.people.push(...L);
      if (((this.wk && this.wk.key) || '') !== key(this) && !(this.held && this.held.wk)) { try { this.loadPlan(this.lotId); spawn(this); } catch (e) { console.error('weekly', e); } }
      else if (this.wk) { const k = this.wk; k.t += dt; if (k.roll) { k.roll.t += dt; if (k.roll.t > 1.1 && !k.id.pins) { k.id.pins = 1; uk.sfx('plink', { vol: .3 }); } if (!k.id.pins && k.roll.t > 1.2) k.roll = null; } try { for (const p of this.people.filter(q => q.wk)) step(this, p, dt); talk(this, dt); if (k.def.id === 'tap') { k.tapT = (k.tapT || 1) - dt; if (k.tapT <= 0) { k.tapT = 5 + Math.random() * 4; if (this.people.some(q => q.wk && q.inSet && q !== (this.held && this.held.p))) uk.sfx('tap_shoes_A'); } } } catch (e) { console.error('weekly', e); } }
    }
  });
  wrap(V, 'nightLights', function (was, n) { const L = was() || [], K = this.wk; if (n && K && K.set) for (const q of K.def.set.parts) if (T.lit[q.f]) L.push(Object.assign({ x: K.ax + q.x, y: K.ay + q.y - T.lit[q.f][0], r: T.lit[q.f][1], sy: .8, c: 'rgba(255,206,110,.55)' })); return L; });
  wrap(V, 'drawItem', function (was, ctx, it) { if (it && it.k === 'wk_set') return; return was(); });
  wrap(V, 'drawPerson', function (was, ctx, p) { if (p && p.wk) return drawGuest(this, ctx, p); return was(); });
  wrap(V, 'lift', function (was, p, x, y) {
    if (!p || !p.wk) return was(); down(p); p.liftY = 0; p.state = 'held'; p.hx = x; p.hy = y; p.hz = 6; p.path = []; p.spot = null; p.target = null; p.actT = 0; p.after = null; p.sync = null; p.zz = false; p.was = { doing: 'any' };
    if (p.inSet) { p.inSet = false; } this.holdClamp(p, x, y); p.liftFrom = { x: 1e6, y: 1e6, fx: 1e6, fy: 1e6 }; p.bubbles = []; p.bubble = null; this.say(p, pick(this.wk ? this.wk.def.held : ['Hey!']), 3.4); this.held = p; if (this.wk && !p.counted) { this.wk.g.grabs++; p.counted = 1; } if (this.wk) this.wk.talkT = Math.max(this.wk.talkT, 6); if (this.ui && this.ui.onPickup) this.ui.onPickup(p);
  });
  wrap(V, 'tap', function (was, x, y) {
    if (this.wk && !this.decorating() && !this.home) { const p = this.hitTenant(x, y); if (p && p.wk) { this.lastTap = null; if (p.zz) { if (!p.bubble) this.say(p, pick(T.night), 1.8); } else if (!p.bubble) { const K = this.wk, ex = K.def.talk[dayOf(K.g)], me = ex.find(e => e[0] === p.i); if (me) { p.bubbles = []; this.say(p, me[1], clamp(1.9 + me[1].length * .055, 2.6, 7)); K.talk = null; K.talkT = 42; } else { K.talk = 0; K.talkT = 0; } } return; } }
    return was();
  });
  wrap(G.EXTRA, 'yard', function (was, H, ctx, items) { const r = was(); try { scene(H, ctx, items); } catch (e) { console.error('weekly', e); } return r; });
}

// ================================================================ the screens
const starsHtml = (n, big) => `<span class="wk-stars${big ? ' big' : ''}" aria-label="${n}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= Math.round(n) ? 'on' : ''}"></i>`).join('')}</span>`;
function faces(ui, root) { root.querySelectorAll('[data-wkface]').forEach(el => { const [g, i] = el.dataset.wkface.split(':'), p = GUEST[g] && GUEST[g].people[+i]; if (!p || !ME.ready()) return; const c = ME.lookPortrait(lookFor(p), 40); if (c) { el.innerHTML = ''; el.appendChild(c); } }); }
function shell(ui, html) { ui.modal(html); const o = $('overlay'), m = o.querySelector('.modal'); o.classList.add('wk-on'); m.classList.add('wk'); faces(ui, m); const c = m.querySelector('#wkClose'); if (c) c.onclick = () => { uk.sfx('tap'); close(ui); }; return m; }
function close(ui) { $('overlay').classList.remove('wk-on'); ui.closeModal(); if (ui.houseId) ui.renderHousePanel(); }
const crewN = w => cap(G.cast(w).name);
const bobs = id => ({ bob: money(fee('bob', id)), dremo: money(fee('dremo', id)), bobname: crewN('bob'), dremoname: crewN('dremo') });
export function how(ui, id) {      // one short screen, before anything happens
  const w = why(id), o = Object.assign({ full: money(five(N.fairRent(id) * Q.full)), rent: money(N.fairRent(id)) }, bobs(id)), ico = ['people', 'moon', 'broom', 'star'];
  const m = shell(ui, `<h2>${esc(T.how_title)}</h2><div class="sub">${esc(addr(id))}</div><div class="wk-how">${T.how.map((s, i) => `<div class="wk-li"><b>${i + 1}</b><span>${esc(fill(s, o))}</span></div>`).join('')}</div><div class="wk-safe">${esc(T.how_safe)}${(S.listed || {})[id] ? ' ' + esc(T.how_listed) : ''}</div>
    ${w ? `<div class="wk-no">${esc(T['cant_' + w] || T.cant_story)}</div>` : ''}<div class="wk-two"><button class="btn plain" id="wkClose">${esc(T.not_now)}</button><button class="btn green" id="wkGo" ${w ? 'disabled' : ''}>${esc(T.go)}</button></div>`);
  m.querySelector('#wkGo').onclick = () => { if (!start(id)) return; uk.sfx('stamp'); ui.toast(W('started', { n: Q.first_in }), 'good', 'house'); screen(ui, id); };
}
function status(id, r) {
  const d = S.day, g = r.g, def = guest(g);
  if (g && def) { const n = g.leave - d; return `<div class="wk-card"><div class="wk-lab">${esc(T.now_in)}</div><div class="wk-who">${def.people.map((p, i) => `<span class="wk-face" data-wkface="${def.id}:${i}"></span>`).join('')}</div><div class="wk-name">${esc(cap(def.name))}</div><div class="sub">${esc(n <= 1 ? T.until_1 : W('until_n', { n }))}</div></div>`; }
  const n = when(r.next - d); if (!r.dirty) return `<div class="wk-card"><div class="wk-name">${esc(r.nobody != null ? T.now_none : T.clean_done)}</div><div class="sub">${esc(W(r.nobody != null ? 'now_try' : 'now_soon', { when: n }))}</div></div>`;
  if (r.clean) return `<div class="wk-card"><div class="wk-name">${esc(W('clean_who', { who: G.cast(r.clean.who).name }))}</div><div class="sub">${esc(W('now_soon', { when: n }))}</div></div>`;
  const b = bobs(id); return `<div class="wk-card need"><div class="wk-name">${esc(T.dirty)}</div><div class="sub">${esc(W('dirty_sub', { when: n }))}</div><div class="wk-three"><button class="btn green" data-clean="you">${esc(T.clean_me)}<small>${Q.clean_energy} energy</small></button><button class="btn plain" data-clean="bob">${esc(b.bobname)}<small>${b.bob}</small></button><button class="btn plain" data-clean="dremo">${esc(b.dremoname)}<small>${b.dremo}</small></button></div></div>`;
}
function revHtml(r, v, i) {
  const def = GUEST[v.g]; if (!def || !lineOf(v)) return ''; return `<div class="wk-rev"><div class="wk-rh"><span class="wk-face" data-wkface="${v.g}:0"></span><span class="grow"><b>${esc(def.people.length > 2 ? cap(def.name) : def.people.map(p => p.n).join(' & '))}</b>${starsHtml(v.st)}</span></div><div class="wk-rt">${esc(words(v, 't'))}</div>
    ${v.r ? `<div class="wk-mine"><b>${esc(T.you)}</b> ${esc(words(v, v.r))}</div>` : i < 4 ? `<div class="wk-ans"><button data-ans="${i}:p">${esc(words(v, 'p'))}</button><button data-ans="${i}:m">${esc(words(v, 'm'))}</button></div>` : ''}</div>`;
}
export function screen(ui, id, keepTop) {
  const r = rec(id); if (!r) return how(ui, id); const s = shown(id), P1 = ['low', 'fair', 'high'], top = keepTop && document.querySelector('.modal.wk') ? document.querySelector('.modal.wk').scrollTop : 0; r.unread = 0;
  const m = shell(ui, `<div class="wk-top"><span class="grow"><h2>${esc(T.row_on)}</h2><div class="sub">${esc(addr(id))}</div></span><button class="btn plain small" id="wkClose">${esc(T.close)}</button></div>${status(id, r)}
    ${r.ending ? `<div class="wk-card need"><div class="sub">${esc(W('stop_set', { when: when(r.g ? r.g.leave - S.day : 0) }))}</div><button class="btn plain" id="wkKeep">${esc(T.stop_undo)}</button></div>` : ''}
    <div class="wk-card"><div class="wk-pay"><span>${esc(W('pay', { full: money(five(full(id))) }))}</span></div><div class="wk-seg">${P1.map(k => `<button class="${r.price === k ? 'on' : ''}" data-price="${k}">${esc(T['price_' + k])}</button>`).join('')}</div><div class="sub">${esc(T['price_' + r.price + '_sub'])}. ${esc(T.price_next)}</div></div>
    <div class="wk-card"><div class="wk-rtop"><b>${esc(T.reviews)}</b>${s != null ? starsHtml(s, 1) + `<span class="wk-avg">${s.toFixed(1)}</span>` : ''}</div>${r.revs.length ? r.revs.map((v, i) => revHtml(r, v, i)).join('') : `<div class="sub">${esc(T.reviews_none)}</div>`}</div>
    ${r.ending ? '' : `<button class="btn plain wk-stop" id="wkStop">${esc(T.stop)}</button>`}`);
  m.scrollTop = top;
  m.querySelectorAll('[data-clean]').forEach(b => b.onclick = () => { const w = b.dataset.clean, a = clean(id, w); if (a === 'tired') return ui.toast(T.clean_tired, 'bad', 'energy'); if (a === 'poor') return ui.toast(T.clean_poor, 'bad', 'coin'); if (!a) return; uk.sfx(w === 'you' ? 'mop' : 'coin'); if (w === 'you') ui.toast(T.clean_done, 'good', 'check'); screen(ui, id, 1); });
  m.querySelectorAll('[data-price]').forEach(b => b.onclick = () => { setPrice(id, b.dataset.price); uk.sfx('tick'); screen(ui, id, 1); });
  m.querySelectorAll('[data-ans]').forEach(b => b.onclick = () => { const [i, k] = b.dataset.ans.split(':'), a = answer(id, +i, k); if (!a) return; uk.sfx('text'); ui.toast(a, 'good', 'star'); screen(ui, id, 1); });
  const k = m.querySelector('#wkKeep'); if (k) k.onclick = () => { keep(id); uk.sfx('tap'); screen(ui, id, 1); };
  const x = m.querySelector('#wkStop'); if (x) x.onclick = () => { uk.sfx('tap'); const q = shell(ui, `<h2>${esc(T.stop_ask)}</h2><div class="wk-rt">${esc(r.g ? W('stop_later', { when: when(r.g.leave - S.day) }) : T.stop_now)}</div><div class="wk-two"><button class="btn plain" id="wkBack">${esc(T.back)}</button><button class="btn green" id="wkYes">${esc(T.stop_yes)}</button></div>`); q.querySelector('#wkBack').onclick = () => { uk.sfx('tap'); screen(ui, id); }; q.querySelector('#wkYes').onclick = () => { stop(id); uk.sfx('stamp'); if (rec(id)) screen(ui, id); else { ui.toast(W('news_stopped', { address: addr(id) }), 'good', 'house'); close(ui); } }; };
}
const CSS = `
#overlay.wk-on { align-items: flex-start; padding: 54px 8px 92px; }
.modal.wk { max-height: 100%; font-size: var(--f2); }
.wk .sub { font-size: var(--f1); } .wk h2 { margin: 2px 0; }
.wk-top { display: flex; align-items: flex-start; gap: 8px; } .wk-top .grow, .wk-rh .grow { flex: 1 1 auto; min-width: 0; } .wk-top .btn { min-height: 44px; min-width: 70px; margin: 0; }
.wk-card { background: #fffaf0; border: 3px solid var(--ink); border-radius: 8px; padding: 8px 10px; margin-top: 8px; } .wk-card.need { background: #ffe9a8; }
.wk-lab { font-size: var(--f1); color: #6a5a80; } .wk-name { font-size: var(--f2); line-height: 1.05; }
.wk-who { display: flex; gap: 6px; margin: 4px 0; } .wk-face { display: block; flex: 0 0 auto; width: 40px; height: 40px; border: 2px solid var(--ink); border-radius: 6px; overflow: hidden; background: #bfe0f2; } .wk-face canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
.wk-two, .wk-three { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; } .wk-three { grid-template-columns: 1.3fr 1fr 1fr; gap: 6px; margin-top: 8px; } .wk-two .btn, .wk-three .btn { min-height: 48px; margin: 0; width: 100%; padding: 4px; } .wk-three .btn { display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; } .wk-three small { font-size: 16px; line-height: 1.1; opacity: .85; }
.wk-li { display: flex; gap: 10px; align-items: flex-start; margin-top: 10px; line-height: 1.12; } .wk-li b { flex: 0 0 26px; height: 26px; border-radius: 6px; background: var(--ink); color: #fff; font-weight: normal; text-align: center; line-height: 25px; }
.wk-safe { margin-top: 12px; padding: 8px 10px; background: #d9f2cf; border: 3px solid var(--ink); border-radius: 8px; line-height: 1.12; } .wk-no { margin-top: 8px; color: #b0302a; }
.wk-pay { display: flex; gap: 6px; } .wk-seg { display: grid; grid-template-columns: 1fr 1fr 1fr; margin: 6px 0; border: 3px solid var(--ink); border-radius: 8px; overflow: hidden; } .wk-seg button { min-height: 44px; font: inherit; color: var(--ink); background: #fff; border: 0; border-right: 2px solid var(--ink); } .wk-seg button:last-child { border-right: 0; } .wk-seg button.on { background: var(--ink); color: #fff; }
.wk-rtop { display: flex; align-items: center; gap: 8px; } .wk-rtop b, .wk-rh b { font-weight: normal; } .wk-avg { font-size: var(--f1); }
.wk-stars { display: inline-flex; gap: 1px; vertical-align: middle; } .wk-stars i { width: 14px; height: 14px; display: block; background: url(assets/sprites/weekly.png) no-repeat; background-size: calc(var(--wkw) * 1px * 14 / 11) auto; background-position: calc(var(--s0x) * -14px / 11) calc(var(--s0y) * -14px / 11); image-rendering: pixelated; } .wk-stars i.on { background-position: calc(var(--s1x) * -14px / 11) calc(var(--s1y) * -14px / 11); }
.wk-stars.big i { width: 22px; height: 22px; background-size: calc(var(--wkw) * 2px) auto; background-position: calc(var(--s0x) * -2px) calc(var(--s0y) * -2px); } .wk-stars.big i.on { background-position: calc(var(--s1x) * -2px) calc(var(--s1y) * -2px); }
.wk-rev { border-top: 2px dashed #cbb98f; margin-top: 8px; padding-top: 8px; } .wk-rh { display: flex; gap: 8px; align-items: center; } .wk-rh .grow { display: flex; flex-direction: column; gap: 3px; line-height: 1; font-size: var(--f1); } .wk-rh .wk-face { width: 36px; height: 36px; } .wk-rt { margin-top: 6px; line-height: 1.12; }
.wk-ans button { display: block; width: 100%; min-height: 44px; margin-top: 6px; padding: 6px 10px; font: inherit; font-size: var(--f1); line-height: 1.1; text-align: left; color: var(--ink); background: #dff0ff; border: 2px solid var(--ink); border-radius: 12px 12px 3px 12px; } .wk-ans button:active { transform: translateY(2px); } .wk-mine { margin: 6px 0 0 24px; padding: 6px 10px; font-size: var(--f1); line-height: 1.1; background: #dff0ff; border-radius: 12px 12px 3px 12px; } .wk-mine b { font-weight: normal; color: #4a6a9a; margin-right: 4px; }
.wk-stop { width: 100%; min-height: 46px; margin-top: 10px !important; } .modal .wk-stop { color: #8a2c28; }
.wk-dot { display: inline-block; margin-left: 8px; padding: 0 6px; border-radius: 6px; background: #ffd23f; font-size: 16px; }
`;
export function install(UI) {
  if (!J) return; const U = UI.prototype;
  { const s = document.createElement('style'), f = ART && ART.frames; s.textContent = CSS + (f ? `.modal.wk{--wkw:${ART.img.width};--s0x:${f.star_0[0]};--s0y:${f.star_0[1]};--s1x:${f.star_1[0]};--s1y:${f.star_1[1]}}` : ''); document.head.appendChild(s); }
  wrap(U, 'kitLook', function (was, id) { return id === DESK ? lookFor(J.desk) : was(); });
  wrap(U, 'closeModal', function (was) { const o = $('overlay'); if (o) o.classList.remove('wk-on'); return was(); });
  wrap(U, 'listingHtml', function (was, id) { return is(id) ? '' : was(); });
  U.openWeekly = function (id) { screen(this, id); };
  // the house's menu: a line when it needs a clean, and the way in
  wrap(U, 'sortSheet', function (was) {
    const r = was(), id = this.houseId, el = $('housePanel'), big = el && el.querySelector('.smain .sbig'); if (this.atHome || !id || !G.owned(id) || G.tenantsIn(id).length) return r; const w = why(id), R = rec(id); if (!R && (['story', 'level', 'home'].includes(w))) return r;
    if (big && !big.querySelector('#wkRow')) { const b = document.createElement('button'); b.className = 'cl-row'; b.id = 'wkRow'; b.innerHTML = `<span class="t">${esc(R ? T.row_on : T.row)}${R && R.unread ? `<span class="wk-dot">${esc(T.sheet_new)}</span>` : ''}</span><span class="go">&#9654;</span>`; b.onclick = () => { uk.sfx('tap'); R ? screen(this, id) : how(this, id); }; const sell = big.querySelector('[data-sgo="sell"]'); if (R) big.prepend(b); else if (sell) sell.before(b); else big.appendChild(b); }
    if (R) { const nd = el.querySelector('.sneeds'); if (R.dirty && !R.clean && nd && !nd.querySelector('#wkNeed')) { const b = document.createElement('button'); b.className = 'sneed'; b.id = 'wkNeed'; b.innerHTML = `<b>${esc(T.dirty)}. ${esc(W('now_soon', { when: when(R.next - S.day) }))}</b><span class="go">&#9654;</span>`; b.onclick = () => { uk.sfx('tap'); screen(this, id); }; nd.appendChild(b); }
      const sub = el.querySelector('.card.hsell .sub'); if (sub && !SL.selling(id)) sub.textContent = T.sell_note; }
    return r;
  });
  wrap(U, 'renderHouses', function (was) { const r = was(); if (!all().length) return r; document.querySelectorAll('.myhouses [data-house]').forEach(e => { const R = rec(e.dataset.house), s = R && e.querySelector('.grow > .sub'); if (s && s.firstChild && s.firstChild.nodeType === 3) { const g = guest(R.g); s.firstChild.nodeValue = `${T.list_on}: ${g ? cap(g.name) : T.list_empty} · `; } }); return r; });
}

export async function init() {
  J = await (await fetch('data/weekly.json')).json(); Q = J.numbers; T = J.words; for (const g of J.guests) GUEST[g.id] = g;
  try { const j = await (await fetch('assets/sprites/weekly.json')).json(); j.img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('weekly.png')); i.src = 'assets/sprites/' + (j.image || 'weekly.png'); }); ART = j; } catch (e) { console.warn('weekly art', e); }
  BUSY = G.EXTRA.busy; G.EXTRA.busy = id => is(id) || BUSY(id);                                      // no selling it while it's a rental
  const R = G.ROW, ids = R.ids, due = R.due, take = R.take; R.ids = () => ids().concat(all().filter(id => !G.tenantsIn(id).length)); R.due = id => (is(id) ? rec(id).due || 0 : due(id)); R.take = id => { if (!is(id)) return take(id); const r = rec(id), n = r.due || 0; if (n) r.due = 0; return n; };
  G.TEXTERS[DESK] = T.letter_who; G.mornings.push(morning); { const U = LV.UNLOCKS[Q.level]; if (U) U.push(['weekly', T.unlock]); }
  letters.on(LETTER, () => null); letters.on(LOUD, what => { const [k, t] = String(what).split(':'); if (t && S.tenants[t]) G.addPts(t, k === 'p' ? -Q.grumble_plain : -Q.grumble_smart); });
  CALM.addTodo(() => all().filter(id => { const r = rec(id); return r.dirty && !r.clean && !r.g; }).map(id => ({ id: 'weekly_' + id, text: T.todo, sub: addr(id), rank: 35, lot: id, go: ui => { ui.openHouse(id); setTimeout(() => { if (rec(id)) screen(ui, id); }, 350); } })));
}
export const _test = { st, book, leave, morning, invite, grumble, build, spawn, next, begin, status, plain, crewAt, dayOf, scene, step, GUEST: () => GUEST, T: () => T, Q: () => Q, art: () => ART };
