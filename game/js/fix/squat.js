// Kip, round 5 (honor) step 3: squatters (notes/round5/HONOR.md, section 5).
// Cheerful grown-up freeloaders with homes of their own (Moss's squatters.json, Mabel's squat.png). One at a time in town, in a
// house you own that has stood empty a week, not in the first month; a slipping street gets them more often.
// Pick one up and he wiggles out of your fingers, runs all over the house and mocks you. There's nothing to win by catching him.
// Getting him out: pay him (he asks about a tenth of what the house is worth; you can haggle), wait (4 to 10 weeks, and he wears
// the place down a bit), or get on his nerves: once a day, a few funny things to try; the right one for him and he goes by himself.
// No real person is used against anybody: Alexis only ever comes over to talk, in his two openers, and only once you know him.
// Rules: fix_rules.json honor.squat. State: S.honor.squat (the one in town), S.honor.empty (since when a house stood empty).
import * as G from '../game.js';
import * as FX from './fixup.js';
import * as P from './parts.js';
import * as HN from './honor.js';
import * as NC from '../newcomers.js';

const S = () => G.S;
let LINES = null, ART = null, IMG = null;
export function setLines(j) { LINES = j || null; }
export const lines = () => LINES;
const R = () => ((FX.rules() || {}).honor || {}).squat || null;
export const on = () => !!(R() && LINES && FX.rules().honor.on !== false);
const pick = (a, r = Math.random()) => a && a.length ? a[Math.floor(r * a.length) % a.length] : '';
const fill = (s, o) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m);
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const H = () => { const s = S(); s.honor = s.honor || {}; s.honor.empty = s.honor.empty || {}; s.honor.squatLast = s.honor.squatLast || {}; return s.honor; };
const rnd = (key, n = 0) => P.hash(String(key) + '~' + n, 3);   // steady for a key and a number

export function load() {
  if (typeof fetch === 'undefined') return Promise.resolve();
  const j = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
  return Promise.all([j('data/honor/squatters.json'), j('assets/honor/squat.json'),
    new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/honor/squat.png'; })])
    .then(([l, a, img]) => { LINES = l; ART = a; IMG = img; });
}
export const ready = () => !!(LINES && ART && IMG);

export const active = () => { const h = S() && S().honor; return h && h.squat && h.squat.lot ? h.squat : null; };
export const at = lotId => { const q = active(); return q && q.lot === lotId ? q : null; };
export const person = who => (LINES && LINES.people[who]) || null;
export const nameOf = who => (person(who) || {}).name || who;
const SHE = { roz: 1, ina: 1 };
export const pron = (who, k = 'obj') => SHE[who] ? { obj: 'her', sub: 'she', pos: 'her' }[k] : { obj: 'him', sub: 'he', pos: 'his' }[k];
const cap = s => s[0].toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- moving in, moving out
const isHome = id => id === (G.D.game.story_lots || {}).grandma;
function candidates(d) {
  const E = H().empty, sell = H().sell || {};
  return S().owned.filter(id => FX.isHouse(id) && !isHome(id) && !G.tenantsIn(id).length && E[id] != null && d - E[id] >= R().empty_days && !(sell[id] && !sell[id].again));
}
function nextWho(d) { const L = H().squatLast, all = Object.keys(LINES.people); all.sort((x, y) => (L[x] || -1e9) - (L[y] || -1e9) || (rnd(x, d) - rnd(y, d))); return all[0]; }
export function moveIn(id, who, d, news) {
  const r = R(), worth = FX.valueOf(id), ask = Math.max(50, Math.round(worth * r.ask_pct / 10) * 10);
  who = who || nextWho(d);
  const [a, b] = r.floor, [s0, s1] = r.stay_days;
  H().squat = { lot: id, who, day: d, until: d + s0 + Math.floor(rnd(id + who, d) * (s1 - s0 + 1)), ask, floor: Math.round(ask * (a + (b - a) * rnd(who, d)) / 10) * 10, tried: [], talkDay: null, met: false, offers: 0 };
  H().squatLast[who] = d;
  if ((S().listed || {})[id]) NC.unlist(id);
  if (news) news.push({ t: 'bad', text: `Somebody's living at ${G.lot(id).address}. Nobody rented it to ${pron(who)}. ${nameOf(who)} says it's fine.` });
  G.save(); G.emit('change');
  return H().squat;
}
// he goes: paid, on his nerves, or tired of it. Waiting it out wears the place down a bit (a part a grade per wear_per_days, at most wear_max)
export function leave(why, news) {
  const q = active(); if (!q) return null; const r = R(), d = S().day, worn = [];
  if (why === 'bored') {
    const h = FX.rec(q.lot), n = Math.min(r.wear_max, Math.floor((d - q.day) / r.wear_per_days));
    if (h) { const parts = P.partsOf(G.lot(q.lot)).filter(k => h.p[k] != null && P.gi(P.gradeAt(h, k)) > 0); for (let i = 0; i < n && parts.length; i++) { const k = parts.splice(Math.floor(rnd(q.lot + i, d) * parts.length), 1)[0]; h.p[k] = P.pointsFor(P.gAt(P.gi(P.gradeAt(h, k)) - 1)); worn.push(k); } }
  }
  const who = q.who, lot = q.lot; delete H().squat; H().empty[lot] = d;
  const addr = G.lot(lot).address, nm = nameOf(who);
  const text = why === 'paid' ? `${nm} handed over the keys to ${addr} and went home.`
    : why === 'nerves' ? `${nm} packed up and left ${addr}. ${cap(pron(who, 'sub'))} says it's not you, it's the house.`
    : `${nm} got bored and went home. ${addr} is yours again${worn.length ? `. The ${worn.map(FX.partLow).join(' and the ')} took a beating` : ''}.`;
  if (news) news.push({ t: why === 'bored' && worn.length ? 'bad' : 'good', text });
  G.did('squatter_gone', { house: lot, why });
  G.save(); G.emit('change');
  return { who, lot, text, worn };
}
// ---------------------------------------------------------------- each morning
// the opening (fix/opening.js): the buyer of the house deals with him; nothing worn, no news
export function handOver() { const q = active(); if (!q) return null; H().squat = null; G.save(); return q; }
export function daily(d, news) {
  if (!on()) return;
  const E = H().empty;
  for (const id of S().owned) { if (!FX.isHouse(id)) continue; if (G.tenantsIn(id).length) delete E[id]; else if (E[id] == null) E[id] = d; }
  for (const id of Object.keys(E)) if (!G.owned(id)) delete E[id];
  const q = active();
  if (q) {
    if (!G.owned(q.lot) || G.tenantsIn(q.lot).length) { delete H().squat; return; }
    if ((S().listed || {})[q.lot]) NC.unlist(q.lot);
    if (d >= q.until) leave('bored', news);
    return;
  }
  if (d < R().not_before) return;
  const c = candidates(d); if (!c.length) return;
  const w = c.map(id => R().chance * (HN.stepOf(G.lot(id).street) <= -1 ? R().slipping_x : 1));
  const any = 1 - w.reduce((a, x) => a * (1 - x), 1);   // one roll for the town, then which house by its weight
  if (rnd('squat', d) >= any) return;
  let t = rnd('squatpick', d) * w.reduce((a, x) => a + x, 0), i = 0; for (; i < c.length - 1 && t >= w[i]; i++) t -= w[i];
  moveIn(c[i], null, d, news);
}
// ---------------------------------------------------------------- paying him to go
export function pay(amount) {
  const q = active(); if (!q) return null; const L = person(q.who).haggle; q.offers++;
  amount = Math.round(amount / 10) * 10;
  if (amount >= q.floor) {
    if (S().cash < amount) return { result: 'cash' };
    G.addCash(-amount); const line = pick(L.deal, rnd(q.who + 'deal', S().day)), bye = pick(person(q.who).paid, rnd(q.who + 'paid', S().day));
    const r = leave('paid'); return { result: 'deal', line, bye, paid: amount, text: r && r.text };
  }
  G.save();
  if (amount >= q.floor * R().near) return { result: 'better', line: pick(L.better, rnd(q.who + 'b', q.offers)) };
  return { result: 'low', line: pick(L.low, rnd(q.who + 'l', q.offers)) };
}
export const askLine = () => { const q = active(); return q ? fill(pick(person(q.who).haggle.ask, rnd(q.who + 'ask', q.day)), { price: money(q.ask) }) : ''; };
export const offerSteps = () => { const q = active(); return q ? [0.5, 0.7, 0.85, 1].map(k => Math.round(q.ask * k / 10) * 10) : []; };
// ---------------------------------------------------------------- getting on his nerves
// who's around to help: Grandma always; Lonnie, Gerald and Dot once they're in the game; Alexis only once you know him
function known(id) {
  if (id === 'alexis') return Object.keys(S().tenants || {}).some(t => G.realOf(t) === 'alexis');
  const c = { band: 'lonnie', gerald: 'gerald', dot: 'dot' }[id]; return !c || !!(S().tenants || {})[c] || !!(G.cast(c) && G.cast(c).name);
}
export function nerveOptions() {
  const q = active(); if (!q) return [];
  const all = LINES.nerves.filter(n => known(n.id) && !q.tried.includes(n.id)), works = all.filter(n => n.works_on[q.who]), rest = all.filter(n => !n.works_on[q.who]);
  const k = R().talk_options, day = S().day, sh = a => a.map(n => [rnd(n.id + q.who, day), n]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const out = sh(rest).slice(0, k - (works.length ? 1 : 0)); if (works.length) out.push(sh(works)[0]);
  return sh(out);
}
// the button's words, for this squatter: {him} is him or her
export const pickText = n => { const q = active(); return fill(n.pick, { him: q ? pron(q.who) : 'them', his: q ? pron(q.who, 'pos') : 'their', he: q ? pron(q.who, 'sub') : 'they' }); };
export const canTalk = () => { const q = active(); return !!q && q.talkDay !== S().day; };
export function tryNerve(id) {
  const q = active(); if (!q || !canTalk()) return null; const n = LINES.nerves.find(x => x.id === id); if (!n) return null;
  if (S().energy < R().talk_energy) return { result: 'energy' };
  G.spendEnergy(R().talk_energy); q.talkDay = S().day; q.tried.push(id);
  const scene = n.scene.map(x => ({ who: x.who, line: x.line }));
  if (n.works_on[q.who]) {
    const reply = n.works_on[q.who], bye = pick(person(q.who).annoyed, rnd(q.who + 'an', S().day)), r = leave('nerves');
    return { result: 'works', scene, reply, bye, text: r && r.text };
  }
  G.save(); G.emit('change');
  return { result: 'no', scene, after: n.no_good.map(x => ({ who: x.who, line: x.line })) };
}
export const weeksLeft = () => { const q = active(); return q ? Math.max(1, Math.round((q.until - S().day) / 7)) : 0; };
export const nameFor = who => ({ grandma: 'Grandma', lonnie: 'Lonnie', gerald: 'Gerald', dot: 'Dot', alexis: 'Alexis', everybody: 'Everybody' })[who] || (who && G.cast(who) && G.cast(who).name) || '';

// ---------------------------------------------------------------- in the house: he's there, and you can't catch him
const anim = (who, name) => (ART && ART.anims[who + '_' + name]) || null;
function frameAt(who, name, t) { const a = anim(who, name) || anim(who, 'idle'); if (!a) return null; const i = a.loop === false ? Math.min(a.frames.length - 1, Math.floor(t * a.fps)) : Math.floor(t * a.fps) % a.frames.length; return a.frames[i]; }
const SIG = { chet: 'log', roz: 'show', topher: 'dibs', ina: 'bell', marlon: 'honk' };
function randomPoint(V) {
  const rooms = (V.rooms || []).filter(r => r.w > 30 && r.h > 20), r = rooms[Math.floor(Math.random() * rooms.length)];
  if (!r) return V.clampIn(V.ww / 2, V.wh / 2);
  return V.clampIn(r.x + 8 + Math.random() * (r.w - 16), r.y + (r.face || 0) + 8 + Math.random() * Math.max(4, r.h - (r.face || 0) - 12));
}
function farPoint(V, p) { let best = null, bd = -1; for (let i = 0; i < 6; i++) { const [x, y] = randomPoint(V), d = Math.hypot(x - p.x, y - p.y); if (d > bd) { bd = d; best = [x, y]; } } return best; }
function addTo(V) {
  const q = at(V.lotId); if (!q || V.home || !ready() || V.people.some(p => p.sq)) return;
  const sp = V.spots && (V.spots.find(s => s.use === 'couch') || V.spots.find(s => s.use === 'chair') || V.spots[0]);
  const [x, y] = sp ? V.clampIn(sp.x, sp.y + 4) : randomPoint(V);
  const p = V.makePerson('sq_' + q.who, x, y); Object.assign(p, { sq: q.who, state: 'sq_idle', timer: 2 + Math.random() * 3, an: 'idle', anT: 0, face: 'right', blinkT: 0 });
  V.people.push(p);
  setTimeout(() => { if (V.people.includes(p) && !p.bubble && !p.bubbles.length) V.say(p, pick(q.met ? person(q.who).stay : person(q.who).found), 3.5); }, 700);
}
function setAnim(p, name) { if (p.an !== name) { p.an = name; p.anT = 0; } }
function walkTo(V, p, x, y, speed, state) { p.path = V.route(p.x, p.y, x, y); p.speed = speed; p.state = state; }
function stepPath(p, dt) {
  const tgt = p.path[0]; if (!tgt) return true;
  const dx = tgt[0] - p.x, dy = tgt[1] - p.y, d = Math.hypot(dx, dy), st = p.speed * dt;
  if (d <= st) { p.x = tgt[0]; p.y = tgt[1]; p.path.shift(); } else { p.x += dx / d * st; p.y += dy / d * st; }
  if (Math.abs(dx) > 0.5) p.face = dx > 0 ? 'right' : 'left';
  p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  return !p.path.length;
}
function sqUpdate(V, p, dt) {
  p.anT += dt;
  if (p.bubble) { p.bubble.secs -= dt; if (p.bubble.secs <= 0) p.bubble = null; }
  if (!p.bubble && p.bubbles.length) p.bubble = p.bubbles.shift();
  const L = person(p.sq);
  if (p.state === 'sq_wiggle') {   // dangling from your thumb a moment, laughing, then he's out of your fingers and off
    p.x += (p.hx - p.x) * Math.min(1, dt * 18); p.y += (p.hy + (V.holdOff ? V.holdOff(p) : 21) - p.y) * Math.min(1, dt * 18); setAnim(p, 'held');   // under your thumb, like everybody
    if ((p.timer -= dt) <= 0) { p.dangle = false; const [x, y] = V.clampIn(p.x, p.y); p.x = x; p.y = y; p.laps = 2 + Math.floor(Math.random() * 2); const [tx, ty] = farPoint(V, p); walkTo(V, p, tx, ty, 72, 'sq_run'); try { V.addFx('dust', p.x, p.y - 2); } catch (e) {} }
    return;
  }
  if (p.state === 'sq_run') {
    setAnim(p, 'run_' + p.face);
    if (stepPath(p, dt)) {
      if (--p.laps > 0) { const [tx, ty] = farPoint(V, p); walkTo(V, p, tx, ty, 72, 'sq_run'); if (Math.random() < 0.6) V.say(p, pick(L.mock), 2.2); }
      else { p.state = 'sq_tease'; p.timer = 2.2; V.say(p, pick(L.mock), 2.4); }
    }
    return;
  }
  if (p.state === 'sq_tease') { setAnim(p, 'tease'); if ((p.timer -= dt) <= 0) { p.state = 'sq_idle'; p.timer = 3 + Math.random() * 4; } return; }
  if (p.state === 'sq_walk') { setAnim(p, 'walk_' + (p.dir || 'down')); if (stepPath(p, dt)) { p.state = 'sq_idle'; p.timer = 3 + Math.random() * 5; } return; }
  if (p.state === 'sq_sig') { setAnim(p, SIG[p.sq]); if ((p.timer -= dt) <= 0) { p.state = 'sq_idle'; p.timer = 3 + Math.random() * 4; } return; }
  // standing about: talking while he's saying something, a blink now and then, his own thing (the log, the tour...), a stroll
  setAnim(p, p.bubble ? 'talk' : (p.blinkT > 0 ? 'blink' : 'idle')); if (p.blinkT > 0) p.blinkT -= dt; else if (Math.random() < dt * 0.3) p.blinkT = 0.15;
  if ((p.timer -= dt) <= 0) {
    const r = Math.random();
    if (r < 0.35 && anim(p.sq, SIG[p.sq])) { p.state = 'sq_sig'; p.timer = 1.5 + Math.random() * 1.5; }
    else if (r < 0.8) { const [x, y] = randomPoint(V); walkTo(V, p, x, y, 22, 'sq_walk'); }
    else p.timer = 2 + Math.random() * 3;
    if (!p.bubble && Math.random() < 0.15) V.say(p, pick(L.stay), 4.5);
  }
}
function drawSq(V, ctx, p) {
  const fr = frameAt(p.sq, p.an, p.anT), r = fr && ART.frames[fr]; if (!r) return;
  const held = p.state === 'sq_wiggle', lift = held ? 6 + Math.sin(V.t * 14) * 1.2 : 0, x = p.x + (held ? Math.sin(V.t * 30) * 0.8 : 0), y = p.y;
  const sw = Math.max(3, 6 - lift * 0.35), a = Math.max(0.1, 0.3 - lift * 0.025);
  ctx.fillStyle = `rgba(43,35,64,${a.toFixed(3)})`; ctx.beginPath(); ctx.ellipse(Math.round(p.x), Math.round(y) + 0.5, sw, Math.max(1.2, 2.2 - lift * 0.08), 0, 0, 7); ctx.fill();
  ctx.drawImage(IMG, r[0], r[1], r[2], r[3], Math.round(x - 12), Math.round(y - lift - 22), r[2], r[3]);
  p.hit = [x - 7, y - lift - 16, x + 7, y - lift + 1];
}
// the house view, wrapped from outside (houseview.js isn't Kip's): he joins the people when you open his house, keeps to himself
// in update, draws from his own sheet, and a long press makes him wiggle loose and run
export function wrapHouse(V) {
  if (!V || V._squat) return V; V._squat = true;
  const open = V.open, update = V.update, drawPerson = V.drawPerson, lift = V.lift, drop = V.drop, tap = V.tap;
  V.open = function (lotId) { const r = open.apply(this, arguments); try { addTo(this); } catch (e) { console.error(e); } return r; };
  V.update = function (dt) {
    const sq = this.people.filter(p => p.sq); if (!sq.length) return update.apply(this, arguments);
    this.people = this.people.filter(p => !p.sq);
    try { return update.apply(this, arguments); } finally {
      const q = at(this.lotId);
      for (const p of sq) if (q && q.who === p.sq && !this.home) { this.people.push(p); try { sqUpdate(this, p, dt); } catch (e) { console.error(e); } }
    }
  };
  V.drawPerson = function (ctx, p) { if (p && p.sq) return drawSq(this, ctx, p); return drawPerson.apply(this, arguments); };
  V.lift = function (p, x, y) {
    if (!p || !p.sq) return lift.apply(this, arguments);
    p.state = 'sq_wiggle'; p.dangle = true; p.timer = 0.75; p.hx = x; p.hy = y; p.path = []; p.bubbles = []; p.bubble = null; if (this.holdClamp) this.holdClamp(p, x, y);   // dangling under your thumb, on screen
    this.say(p, pick(person(p.sq).mock), 2.4); this.held = null; G.did('squatter_grabbed', { who: p.sq });
    if (this.ui && this.ui.onSquatGrab) this.ui.onSquatGrab(p);
  };
  V.drop = function (p) { if (p && p.sq) return; return drop.apply(this, arguments); };
  V.tap = function (x, y) {
    if (!this.decorating() && !this.home) {
      const p = this.hitTenant(x, y), q = at(this.lotId);
      if (p && p.sq) { if (!p.bubble && p.state === 'sq_idle') this.say(p, pick(q && !q.met ? person(p.sq).found : person(p.sq).stay), 3.5); if (q) q.met = true; if (this.ui && this.ui.onTapSquat) this.ui.onTapSquat(p.sq); return; }
    }
    return tap.apply(this, arguments);
  };
  return V;
}
