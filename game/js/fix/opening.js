// Kip, round 5 (honor) step 4: the opening (notes/round5/HONOR.md section 6, Rook's answers 2026-12-22). New games only: an old save
// never sees it, Start over goes through all of it, tests only when they ask (&opening=1).
//   1. the Babalaga splash (fix/splash.js), then Grandma on the basement stairs, her old words one beat at a time (data/honor/opening.json)
//   2. (round 7, SCREEN_REWORK.md) clouds, then the map: her old place (2 Dogwood, elm_2) glows; inside, Chet; pick him up; the arrow;
//      his menu: pay him to leave (the usual haggle, nearly all your money), his story, and Sell greyed out "once he's out". Never sold
//      with him in it. Then sell the empty place (three offers the same day) or fix it up and rent it out; then My Houses glows.
//   3. then Roni's (1 Dogwood) and Dot's (5 Dogwood) houses are for sale with them in, priced so you can buy both either way. Each one's
//      week-1 story starts the day you own the house, counted from then (Sunday things wait for a Sunday). Short of money for the two?
//      Grandma covers the difference in one text. Once you own both, the rest of the street goes up for sale.
// Numbers: data/fix_rules.json honor.open (kip/honor_rules.py).
import * as G from '../game.js';
import * as FX from './fixup.js';
import * as SQ from './squat.js';
import * as SL from './sell.js';
import * as SPL from './splash.js';
import * as uk from '../uikit.js';
import * as LV from '../levels.js';
import * as CL from '../clouds.js';
import { placeName } from '../biz/own.js';

const S = () => G.S;
const R = () => ((FX.rules() || {}).honor || {}).open || null;
export const O = () => (S() && S().honor && S().honor.open) || null;
export const on = () => !!O() && O().step !== 'done';
// the part that's told step by step: till the morning after Chet's gone. After that you're a landlord with everything that comes with it, even if Roni's and Dot's houses are still for sale (Tansy)
export const early = () => on() && (O().step !== 'buy' || S().day <= ((O().how || {}).day || O().day || 1)) || guideOn();      // (and all through Grandma's list: below)
export const toBuy = () => (on() && !early() ? [['roni', 'elm_1'], ['dot', 'elm_5']].filter(([, id]) => !G.owned(id) && S().sale[id] != null) : []);
const params = () => new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
const money = n => '$' + Math.round(n).toLocaleString('en-US');
let LINES = null, ART = null, loading = null;
export function load() {
  if (loading || typeof fetch === 'undefined') return loading;
  const pic = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const j = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
  loading = Promise.all([j('data/honor/opening.json'), j('assets/honor/grandma_stairs.json'), pic('assets/honor/grandma_stairs.png'), pic('assets/honor/basement.png'), j('assets/honor/basement_bits.json'), pic('assets/honor/basement_bits.png')])
    .then(([l, gj, gi, bi, bj, bb]) => { LINES = l; if (gj && gi && bi && bj && bb) ART = { gj, gi, bi, bj, bb }; return !!LINES; });
  return loading;
}
export const lines = () => LINES;

// ---------------------------------------------------------------- the week-1 story, counted from the day you own each house
let DAYS0 = null, appliedFor = null;
const SUNDAY = new Set(['dot_chamois', 'dot_sunday_alone', 'grandma_sunday']);
// whose story an event belongs to: Roni's, Dot's, or both (needs both houses); everything else stays on its day
function whose(e) {
  if (e.id === 'grandma_welcome' || e.id === 'grandma_sunday') return 'both';   // "both houses are yours now" / bring Roni or Dot
  if (e.id === 'grandma_paper') return 'dot';                                   // the car on Dogwood
  if (e.from === 'roni') return 'roni';
  if (e.from === 'dot') return 'dot';
  return null;
}
const nextSunday = d => { while ((d - 1) % 7 !== 6) d++; return d; };
export function applyDays() {
  const W = G.D.week1; if (!W || !W.days) return;
  if (!DAYS0) DAYS0 = JSON.parse(JSON.stringify(W.days));
  const o = O(); appliedFor = S();
  if (!o) { W.days = JSON.parse(JSON.stringify(DAYS0)); return; }
  const own = o.own || {}, both = own.roni != null && own.dot != null ? Math.max(own.roni, own.dot) : null, out = new Map();
  const put = (d, e) => { if (!out.has(d)) out.set(d, []); out.get(d).push(e); };
  for (const day of DAYS0) for (const e of day.events) {
    const w = whose(e); if (!w) { put(day.day, e); continue; }
    const b = w === 'both' ? both : own[w]; if (b == null) continue;
    let d = e.id === 'grandma_welcome' ? b + 1 : b + day.day - 1;   // Grandma's "both houses are yours now" comes the next morning
    if (SUNDAY.has(e.id)) d = nextSunday(d);
    put(d, e);
  }
  const extra = Object.fromEntries(DAYS0.map(d => [d.day, d]));
  W.days = [...out.keys()].sort((a, b) => a - b).map(d => Object.assign({}, extra[d] || {}, { day: d, events: out.get(d) }));
}
const shiftedIds = () => new Set(DAYS0 ? DAYS0.flatMap(d => d.events).filter(e => whose(e)).map(e => e.id) : []);

// ---------------------------------------------------------------- a new game: set it up (called from FX.ensure, before the first day)
function fresh(s) {
  if (!s || s.savedAt || s.day !== 1 || (s.honor && s.honor.open) || (s.xp || 0) > 0) return false;
  const q = params(); if (q.get('test') && !q.get('opening')) return false;
  const st = (G.D.game.start || {}).owned || []; return s.owned.length === st.length && st.every(id => s.owned.includes(id));
}
export function setup() {
  const s = S(), r = R(); if (!s || !r || !SQ.on || !s.honor) return false;
  applyDays();                                       // (keeps the untouched copy first)
  const home = r.house;
  s.honor.open = { step: 'intro', day: s.day, own: {}, both: null, probs: (s.problems || []).filter(p => p.house !== home), how: null, covered: [], guide: 1 };
  s.problems = (s.problems || []).filter(p => p.house === home);
  s.owned = [home]; s.sale = {}; s.today = {}; s.saleUntil = {};
  for (const id in r.price) s.sale[id] = r.price[id];
  s.cash = r.cash;
  FX.ensure();                                       // her old place gets its parts
  // Chet asks nearly all you have and takes anything from his floor (a steady pick in chet_floor, so a reload gives the same)
  const q = SQ.moveIn(home, r.who, s.day, null), [f0, f1] = r.chet_floor || [900, 1050], k = ((s.seed || 7) * 9301 + 49297) % 233280 / 233280;
  q.ask = r.chet_ask || 1200; q.floor = Math.min(q.ask, Math.round((f0 + (f1 - f0) * k) / 10) * 10); q.until = 1e9; q.opening = true; q.met = true;
  s.honor.open.beat = 'map';
  applyDays();
  const gone = shiftedIds(); s.msgs.queue = s.msgs.queue.filter(x => !gone.has(x.id));
  G.save();
  return true;
}
// the week-1 texts wait for OWN_3_ELM and OWN_6_ELM, but since the rename buying 3 Dogwood sets OWN_3_DOGWOOD (game.js buy() reads the
// address): the flag by the street's inside name too, so Gerald's, Lonnie's and Feather's stories come again (old saves included)
function ownFlags(s) {
  for (const id of s.owned || []) {
    const l = G.lot(id), m = l && /^(\d+)\s/.exec(l.address || ''), w = l && /^(\w+)/.exec(l.street || '');
    if (!m || !w || (l.hood && l.hood !== 'midtown')) continue; const f = `OWN_${m[1]}_${w[1].toUpperCase()}`;
    if (s.flags && s.flags[f] == null) G.setFlag(f);
  }
}
// FX.ensure calls this every time: a fresh game gets the opening; a house you just bought starts its story
export function ensure() {
  const s = S(); if (!s) return;
  ownFlags(s);
  if (fresh(s)) { setup(); return; }
  const o = O();
  if (appliedFor !== s) applyDays();
  if (!o || o.step === 'done' && o.both != null) return;
  adopt(o);
  let changed = false;
  for (const [who, id] of [['roni', 'elm_1'], ['dot', 'elm_5']]) {
    if (o.own[who] != null || !s.owned.includes(id)) continue;
    o.own[who] = s.day; changed = true;
    // the problem the house came with, from today
    for (const p of o.probs.filter(p => p.house === id)) s.problems.push(Object.assign({}, p, { opened: s.day, stage: p.stage || 1 }));
    o.probs = o.probs.filter(p => p.house !== id);
  }
  if (!changed) return;
  applyDays();
  if (o.own.roni != null && o.own.dot != null && o.both == null) bothOwned();
  // today's part of the story comes today
  const today = (G.D.week1.days.find(d => d.day === s.day) || { events: [] }).events, gone = shiftedIds();
  for (const e of today) if (gone.has(e.id) && !s.msgs.done[e.id] && !s.msgs.queue.some(x => x.id === e.id)) s.msgs.queue.push({ id: e.id, at: e.at || 'morning', day: s.day });
  setTimeout(() => G.deliver(), 0);
}
function bothOwned() {
  const s = S(), o = O(), r = R(); o.both = s.day; o.step = 'done';
  for (const id of r.then || []) if (!G.owned(id) && !SL.soldTo(id) && s.sale[id] == null) s.sale[id] = Math.round((G.lot(id).price || 30000) / (G.D.game.price_div || 20) / 50) * 50;
  if (r.today && !G.owned(r.today) && s.sale[r.today] == null) { s.today[r.today] = s.day; s.sale[r.today] = Math.round((G.lot(r.today).price || 30000) / (G.D.game.price_div || 20) / 50 * (r.today_pct || 0.6)) * 50; }
  applyDays();
}
// what you still need for the two houses
export function stillNeed() { const o = O(), r = R(); if (!o || !r) return 0; let n = 0; for (const [who, id] of [['roni', 'elm_1'], ['dot', 'elm_5']]) if (o.own[who] == null && !G.owned(id)) n += G.priceOf(id); return n; }
// short of money for the two after Chet: Grandma covers the difference, in one text (at most once a day)
export function cover(why) {
  const s = S(), o = O(); if (!o || o.step !== 'buy' || !LINES) return 0;
  // (round 7) sold her old place: she covers what you're short for the two. Kept it and rented it out (listed, or somebody in):
  // she covers Roni's, once, and Dot's waits till you can pay for it yourself. Kept it and done nothing with it yet: nothing.
  const kept = G.owned(R().house), rented = kept && ((s.listed || {})[R().house] || G.tenantsIn(R().house).length);
  if (kept && (!rented || o.rentCover || G.owned('elm_1'))) return 0;
  const need = (kept ? G.priceOf('elm_1') : stillNeed()) - s.cash; if (need <= 0 || why !== 'guide' && o.covered.some(c => c.day === s.day)) return 0;
  const amt = Math.ceil(need / 50) * 50; G.addCash(amt); o.covered.push({ day: s.day, amt, why }); if (kept) o.rentCover = s.day;
  const L = kept ? (LINES.cover_one || LINES.cover) : LINES.cover;
  const id = 'open_cover_' + s.day + (o.covered.filter(c => c.day === s.day).length > 1 ? '_' + o.covered.length : ''), line = L[(o.covered.length - 1) % L.length].replace('{money}', money(amt));
  s.msgs.dyn[id] = { id, from: 'grandma', at: 'morning', bubbles: [line], replies: [] };
  s.msgs.queue.push({ id, at: 'morning', day: s.day }); G.save(); setTimeout(() => G.deliver(), 0);
  return amt;
}
export function daily(d) {
  if (on() && O().step === 'buy') cover('day');
  // never dealt with Chet: Grandma nudges you now and then
  const o = O(), s = S(); if (!o || o.step !== 'chet' || !LINES || !LINES.nudge || !chetHere()) return;
  const [a, b] = R().nudge_days || [3, 4]; o.nudgeAt = o.nudgeAt || (o.day + a);
  if (d < o.nudgeAt) return;
  o.nudges = (o.nudges || 0) + 1; o.nudgeAt = d + a + (o.nudges % (b - a + 1));
  const id = 'open_nudge_' + d, line = LINES.nudge[(o.nudges - 1) % LINES.nudge.length];
  s.msgs.dyn[id] = { id, from: 'grandma', at: 'morning', bubbles: [line], replies: [] };
  s.msgs.queue.push({ id, at: 'morning', day: d }); G.save(); setTimeout(() => G.deliver(), 0);
}

// ---------------------------------------------------------------- Chet: pay him, or sell as it stands
export const chetHere = () => { const o = O(), q = SQ.active(); return !!(o && o.step === 'chet' && q && q.opening); };
export function payChet(amount) {
  const r = SQ.pay(amount); if (r && r.result === 'deal') { LV.addXP(R().chet_xp ?? 20, 'squatters'); const o = O(); o.step = 'buy'; o.beat = 'after'; o.how = { paid: r.paid, day: S().day }; SL.firstSale(R().house); G.save(); }
  return r;
}
// ---------------------------------------------------------------- the screens
export function install(UI) {
  const P = UI.prototype; if (P._opening) return; P._opening = true;
  load(); momentDraw(P); momentsInstall(P);   // the big moments (below)
  const attach = P.attach, showPaper = P.showPaper, openSquat = P.openSquat;
  P.attach = function () { const r = attach.apply(this, arguments); setTimeout(() => this.openingGo(), 50); return r; };
  // the first paper waits till Chet's dealt with
  P.showPaper = function () { if (on() && ['intro', 'chet'].includes(O().step) && !this._openPaperOk) { this._paperWaits = arguments; return; } return showPaper.apply(this, arguments); };
  P.openingGo = async function () {
    const o = O(); if (!o || o.step === 'done') return;
    await load(); await SPL.done;
    if (o.step === 'intro') { await this.grandmaIntro(); if (tourOn()) await this.townTour(); }
    if (O().step === 'chet' && !O().beat) { O().beat = 'map'; G.save(); }
    if (guideOn() && !O().listed) { O().listed = S().day; G.save(); this.guideShow(); }      // Grandma's list, once
    this.onBeat('go');
  };
  // where the story is, and so which hint shows. Beats: map (tap her old place) > pick (pick Chet up) > arrow (tap the arrow) >
  // menu (his menu is open) > after (he's gone: sell it or rent it out; back on the map, My Houses glows) > done
  P.glowHeld = function () { const o = O(); return !!(o && ['map', 'pick', 'arrow', 'menu'].includes(o.beat)) || guideOn(); };
  const rentUp = () => S().owned.some(id => G.rentReadyAt(id) > 0), tray = P.renderRentTray; let wasUp = false;
  P.renderRentTray = function () { const r = tray.apply(this, arguments), up = !!(O() && O().beat === 'after') && rentUp(); if (up !== wasUp) { wasUp = up; this.onBeat('rent'); } return r; };
  P.onBeat = function (why) {
    const o = O(), id = R() && R().house; if (!o || !o.beat || o.beat === 'done' || !this.hint) { if (this._opHinted) { this._opHinted = false; this.hint && this.hint(null); this.lotGlow && this.lotGlow(null); } return; }
    this._opHinted = true;
    if (why === 'houses' && o.beat === 'after') { o.beat = 'done'; G.save(); this.hint(null); this.lotGlow(null); return; }
    const inHouse = this.screen === 'house' && !this.atHome && this.houseId === id, onMap = this.screen === 'map';
    if (chetHere()) {
      if (inHouse && this.sheetOpen) { if (o.beat !== 'menu') { o.beat = 'menu'; G.save(); } }
      else if (inHouse && o.beat === 'map') { o.beat = 'pick'; G.save(); }
      else if (inHouse && o.beat === 'menu') { o.beat = 'arrow'; G.save(); }   // closed his menu again: the arrow is still the way
    }
    this.lotGlow(onMap && chetHere() ? id : null);
    if (onMap && chetHere()) this.hint("Somebody's in Grandma's old place. Tap it.");
    else if (inHouse && o.beat === 'pick') this.hint("That's Chet. Go on, pick him up.");
    else if (inHouse && o.beat === 'arrow' && !this.sheetOpen) this.hint('Tap the arrow to deal with him.', 'arrow');
    else if (o.beat === 'after' && !S().owned.length) {   // sold it: nothing to show in My Houses yet, so the next step is For Sale
      if (this.screen === 'estate') o.sawSale = 1;
      if (onMap && !o.sawSale) { this.hint("Roni's place and Dot's place are for sale. Go look.", 'sale'); this.glowTab('estate'); }
      else { this.hint(null); this.glowTab(null); }
    }
    else if (onMap && o.beat === 'after' && rentUp()) { this.hint(null); this.glowTab(null); }      // the envelopes first (Basil)
    else if (onMap && o.beat === 'after') { this.hint('Everything you own is in here.', 'houses'); this.glowTab('houses'); }
    else this.hint(null);
    // picking him up: he wiggles loose and mocks you, then the arrow
    if (inHouse && o.beat === 'pick' && !this._pickWatch) {
      this._pickWatch = setInterval(() => {
        const oo = O(); if (!oo || oo.beat !== 'pick' || this.screen !== 'house' || this.houseId !== id) { clearInterval(this._pickWatch); this._pickWatch = null; return; }
        if ((this.house.people || []).some(p => p.sq && p.state === 'sq_wiggle')) { clearInterval(this._pickWatch); this._pickWatch = null;
          setTimeout(() => { const o2 = O(); if (o2 && o2.beat === 'pick') { o2.beat = 'arrow'; G.save(); this.renderArrow && this.renderArrow(); this.onBeat('picked'); } }, 1700); }
      }, 200);
    }
  };
  // "Deal with it" on the old squatter card, during the opening: his menu
  P.openSquat = function (msg) {
    if (!chetHere()) return openSquat.apply(this, arguments);
    if (this.screen !== 'house' || this.houseId !== R().house) return this.openHouse(R().house);
    this.sheetPage = 'main'; this.setSheet(true); this.renderHousePanel();
  };
  // his menu, in the house's sheet: pay him to leave, his story, and Sell greyed out "once he's out"
  // (screens.js asks this first, every time it sorts the house menu; true = drawn here)
  P.sheetOverride = function () {
    const id = this.houseId;
    if (this.atHome || !chetHere() || id !== R().house) { this._chetSay = null; return false; }
    const el = $('housePanel'), head = el.querySelector(':scope > .hp-head'); if (!head) return false;
    const q = SQ.active(), p = SQ.person(q.who), page = ['pay', 'story'].includes(this.sheetPage) ? this.sheetPage : 'main';
    [...el.children].forEach(k => { if (k !== head) k.remove(); });
    const gl = head.querySelector('.gradebox .gl'); if (gl) gl.textContent = 'Grade';
    const top = `<div class="chethead"><div class="name">${esc(p.name)}</div><div class="sub">${esc(p.reason)}</div></div>`;
    let h = '';
    if (page === 'main') h = top + `<button class="sbtn" data-op="pay"><span>Pay him to leave</span><span>${money(q.ask)} &#9654;</span></button>
        <button class="sgo wide" data-op="story"><span>His story</span><span class="go">&#9654;</span></button>
        <button class="sgo wide" disabled><span>Sell the house</span><span class="go">once he's out</span></button>`;
    else if (page === 'pay') h = `<div class="spage-head"><button class="btn small navy" data-op="main">&#9664; Back</button><b>Pay him to leave</b></div>
        <div class="opsay">"${esc(this._chetSay || SQ.askLine())}"</div>
        <div class="oppay">${SQ.offerSteps().map(v => `<button class="btn green" data-sqpay="${v}" ${S().cash < v ? 'disabled' : ''}>${money(v)}</button>`).join('')}</div>`;
    else h = `<div class="spage-head"><button class="btn small navy" data-op="main">&#9664; Back</button><b>His story</b></div>
        <div class="card"><div class="sub">${esc(p.reason)} ${esc(p.home)}</div><div class="sub" style="margin-top:4px">${esc(p.habit || '')}</div><div class="opsay">"${esc(p.found[0])}"</div></div>`;
    const d = document.createElement('div'); d.className = 'smain'; d.innerHTML = h; el.appendChild(d);
    el.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { this.sheetPage = b.dataset.op; if (b.dataset.op === 'main') this._chetSay = null; uk.sfx(b.dataset.op === 'main' ? 'tick' : 'pop', { vol: .5 }); this.renderHousePanel(); });
    el.querySelectorAll('[data-sqpay]').forEach(b => b.onclick = () => {
      const r = payChet(+b.dataset.sqpay); if (!r) return;
      if (r.result === 'deal') { uk.sfx('coin'); return this.chetGone(r); }
      uk.sfx('nope'); uk.bump && uk.bump(b, 'wig'); if (r.result !== 'cash') { this._chetSay = r.line; this.renderHousePanel(); }
    });
    this.afterSheet();
    return true;
  };
  // paid: he says his piece, hands over the keys and goes; the menu turns into the house's own (sell it, or fix it up and rent it out)
  P.chetGone = function (r) {
    this._chetSay = null; this.sheetPage = 'main';
    if (this.house && this.house.people) this.house.people = this.house.people.filter(p => !p.sq);
    this.refresh && this.refresh(); this.renderHousePanel();
    const el = $('housePanel'), nd = el && el.querySelector('.sneeds');
    if (nd) { const c = document.createElement('div'); c.className = 'card warm opgone'; c.innerHTML = `<div class="opsay">"${esc(r.line)}"</div><div class="opsay">"${esc(r.bye)}"</div><div class="sub">${esc(guideOn() ? GW('paid') : LINES.after.paid)}</div>`; nd.prepend(c); }
    this._openPaperOk = true; if (this._paperWaits && !guideOn()) { const a = this._paperWaits; this._paperWaits = null; setTimeout(() => this.showPaper(...a), 1200); }
    this.onBeat('gone');
  };
  // Grandma on the basement stairs: one beat at a time, tap to go on; the old "I'm Ready" at the end
  P.grandmaIntro = function () {
    return new Promise(res => {
      const host = this.app || document.body, ov = document.createElement('div'); ov.className = 'opintro';
      ov.innerHTML = `<canvas></canvas><div class="opbox"><div class="optext"></div><div class="optap">Tap</div><button class="btn green opready hidden">${esc(LINES.ready)}</button></div><button class="opskip">Skip</button>`;
      host.appendChild(ov);
      const cv = ov.querySelector('canvas'), ctx = cv.getContext('2d'), txt = ov.querySelector('.optext'), tap = ov.querySelector('.optap'), ready = ov.querySelector('.opready');
      const B = LINES.intro; let i = -1, t0 = performance.now(), poseT = 0, closed = false, walkT = null;
      const T = !!params().get('test'), tick = T ? f => setTimeout(() => f(performance.now()), 16) : f => requestAnimationFrame(f);
      const fit = () => { const dpr = window.devicePixelRatio || 1, w = ov.clientWidth * dpr, h = ov.clientHeight * dpr; cv.width = w; cv.height = h; };
      fit();
      const anim = p => (ART && ART.gj.anims['grandma_' + p]) || null;
      function draw(now) {
        if (closed) return; const t = Math.max(0, now - t0) / 1000;   // a frame's own time can be a hair before the tap or the start
         if (cv.width !== Math.round(ov.clientWidth * (window.devicePixelRatio || 1))) fit();
        ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#14101c'; ctx.fillRect(0, 0, cv.width, cv.height);
        if (ART) {
          // the basement fills the screen above the words (90 x 160 at a whole scale, cropped at the sides if it has to)
          const boxH = ov.querySelector('.opbox').offsetHeight * (window.devicePixelRatio || 1), k = Math.max(1, Math.floor(Math.min(cv.height / 160, cv.width / 70))), ox = Math.round((cv.width - 90 * k) / 2), oy = Math.min(0, Math.round(cv.height - boxH - 150 * k));
          ctx.drawImage(ART.bi, ox, oy, 90 * k, 160 * k);
          const bf = ART.bj.frames, d = bf['drip_' + (Math.floor(t * 4) % 3)]; ctx.drawImage(ART.bb, d[0], d[1], d[2], d[3], ox + 70 * k, oy + 141 * k, d[2] * k, d[3] * k);
          const pose = (B[i] || B[0]).pose;
          if (pose !== 'gone') {
            const a = anim(pose === 'gone' ? 'idle' : pose) || anim('idle'), pt = Math.max(0, t - poseT);
            let f = a.loop === false ? Math.min(a.frames.length - 1, Math.floor(pt * a.fps)) : Math.floor(pt * a.fps) % a.frames.length;
            let name = a.frames[f];
            if (pose === 'envelope' && pt * a.fps >= a.frames.length) { const h = anim('hold_out'); name = h.frames[Math.floor(pt * h.fps) % h.frames.length]; }
            if (pose === 'idle' && Math.floor(t * 0.5) % 4 === 3 && (t % 2) < 0.2) name = 'grandma_blink_0';
            let up = 0, alpha = 1; if (pose === 'walk_up') { up = Math.floor(pt * 3); alpha = Math.max(0, 1 - pt / 2.2); }
            if (pose !== 'walk_up') { const sh = bf.grandma_shadow; ctx.globalAlpha = 0.9; ctx.drawImage(ART.bb, sh[0], sh[1], sh[2], sh[3], ox + 35 * k, oy + 45 * k, sh[2] * k, sh[3] * k); }
            const g = ART.gj.frames[name]; ctx.globalAlpha = alpha; ctx.drawImage(ART.gi, g[0], g[1], 24, 24, ox + (45 - 12) * k, oy + (45 - 23 - up) * k, 24 * k, 24 * k); ctx.globalAlpha = 1;
          }
        }
        tick(draw);
      }
      tick(draw);
      const next = () => {
        if (i >= B.length - 1) { ready.classList.remove('hidden'); tap.classList.add('hidden'); return; }
        i++; poseT = (performance.now() - t0) / 1000; const b = B[i];
        txt.className = 'optext ' + b.k; txt.textContent = b.k === 'say' ? '"' + b.text + '"' : b.text;
        uk.bump && uk.bump(txt);
        if (i === B.length - 1) { ready.classList.remove('hidden'); tap.classList.add('hidden'); }
      };
      const done = () => { if (closed) return; closed = true; const o = O(); if (o && o.step === 'intro') { o.step = 'chet'; o.beat = 'map'; G.save(); }
        // clouds roll over her, and part on the map
        if (this.cloudTo) this.cloudTo(() => { ov.remove(); this.setScreen('map'); const h = R() && R().house; if (tourOn()) this.tourSet(); else if (h && this.map) this.map.focus(h, 2.6); res(); });
        else { ov.classList.add('out'); setTimeout(() => { ov.remove(); res(); }, 250); } };
      ov.addEventListener('pointerdown', e => { if (e.target.closest('.opready') || e.target.closest('.opskip')) return; e.stopPropagation(); next(); });
      ready.onclick = e => { e.stopPropagation(); uk.sfx('pop'); done(); };
      ov.querySelector('.opskip').onclick = e => { e.stopPropagation(); done(); };
      ov._next = next; ov._done = done;
      setTimeout(next, 400);
    });
  };
}
// ---------------------------------------------------------------- the big moments (Kip, 2026-12-23; Mabel's art, Moss's words, notes/moments)
// Short scenes drawn like Grandma's opening: assets/honor/moments.png + moments.json, the words in data/honor/opening.json "moments".
// Each plays once a save, never two on one day, never over the opening, a window, the paper, the phone or a mini-game (it waits till
// the map or a house is clear), a tap skips it. New games only see the ones they earn; an old save starts with what it already did.
//   first_rent       the first rent you ever collect
//   arrive_<hood>    the first time you go to Northside, Westwood or Riverside (Cedarvale's waits for its map and its words)
//   street_top       you name a street that made it to the top (the sign carries your name)
//   street_hell      a street you own on hits the bottom step
//   first_business   the first business that's yours (it waits for buying one to exist)
//   going_broke      Grandma covers the bank (js/bank.js, Fern): it can come again, and it brings its own lines: a tap goes to the next one
//   moving_out       the first time you buy a home of your own while you're still in the basement (js/homes.js plays it itself, once)
// Tests: ?test=... never plays one unless &moments=1; P.momentPlay(key, vars) plays one at once.
let MART = null, mload = null;
function mLoad() {
  if (mload || typeof fetch === 'undefined') return mload;
  const pic = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  mload = Promise.all([fetch('assets/honor/moments.json').then(r => r.ok ? r.json() : null).catch(() => null), pic('assets/honor/moments.png')])
    .then(([j, img]) => { if (j && img) MART = { j, img }; return !!MART; });
  return mload;
}
const HOLD = new Set(['moving_out', 'street_top', 'going_broke']);   // these end on their last frame; the rest loop
const ME_POSE = { idle: 1, walk_up: 1, walk_down: 1, wave: 1 };         // me.json; the rest are bits_me poses
export const M = () => { const s = S(); if (!s) return null; if (!s.moments) s.moments = { seen: {}, q: [], day: null, v: 1, old: s.day > 1 || (s.xp || 0) > 0 }; return s.moments; };
const mLines = k => ((LINES || {}).moments || {})[k] || null;
export function momentWant(k, vars) {
  const m = M(); if (!m || m.seen[k] || m.q.some(x => x.k === k) || !mLines(k)) return false;
  m.q.push({ k, vars: vars || {}, day: S().day }); return true;
}
// an old save: what it already did doesn't play now
function mBaseline(m) {
  const s = S(); m.base = true; if (!m.old) return;
  const mark = k => { m.seen[k] = m.seen[k] || -1; };
  if (s.did && s.did.rent_day != null) mark('first_rent');
  for (const id of s.owned || []) { const l = G.lot(id); if (l && l.hood && l.hood !== 'midtown') mark('arrive_' + l.hood); }
  if (s.hood && s.hood !== 'midtown') mark('arrive_' + s.hood);
  if (Object.keys(s.streetNames || {}).length) mark('street_top');
  if (((s.honor || {}).log || []).some(x => x[3] <= -2)) mark('street_hell');
  if (Object.values(s.biz || {}).some(b => b && b.own)) mark('first_business');
}
function mWatch(what, arg) {
  const s = S(), m = M(); if (!s || !m) return; if (!m.base) mBaseline(m);
  if (what === 'hood' && arg && arg.to && arg.to !== 'midtown' && S().hood === arg.to) momentWant('arrive_' + arg.to);
  if (what !== 'change' && what !== 'day') return;
  if (!m.seen.first_rent && s.did && s.did.rent_day != null) momentWant('first_rent');
  const names = s.streetNames || {}, done = m.named || (m.named = Object.keys(names));
  for (const st in names) if (!done.includes(st)) { done.push(st); momentWant('street_top', { street: names[st] }); }
  if (!m.seen.street_hell) { const hit = ((s.honor || {}).log || []).find(x => x[3] <= -2 && x[2] > -2); if (hit) momentWant('street_hell'); }
  if (!m.seen.first_business) { const id = Object.keys(s.biz || {}).find(k => s.biz[k] && s.biz[k].own); if (id) momentWant('first_business', { business: placeName(id) || id }); }
}
// a scene only plays when nothing else is up: the map or a house, no window, sheet, paper, phone, clouds, game or opening
export function momentIdle(ui) {
  if (!ui || on() || !document.querySelector('#app')) return false;
  if (!['map', 'house'].includes(ui.screen) || ui.sheetOpen || G.DATE.on()) return false;
  const ov = $('overlay'); if (ov && !ov.classList.contains('hidden')) return false;
  if (CL.playing() || document.querySelector('#fixroot, .opintro, #hoodPick, .slotov, .lvl') || (ui.bannerUp && ui.bannerUp())) return false;      // (one thing at a time: Basil)
  if (ui.house && (ui.house.held || (ui.house.decorating && ui.house.decorating()))) return false;
  return true;
}
let watching = false;
export const momentDue = () => { const m = M(); return !!(watching && m && m.q.some(x => !m.seen[x.k]) && m.day !== S().day); };      // a scene still to come today: the level card waits for it (Basil)
function momentsInstall(P) {
  const q = params(); if (q.get('test') && !q.get('moments')) return;   // tests: only when they ask
  G.on(mWatch); watching = true;
  const attach = P.attach;
  P.attach = function () {
    const r = attach.apply(this, arguments), ui = this;
    setInterval(() => { const m = M(); if (!m || !m.q.length || ui._momentOn) return; if (!m.base) mBaseline(m);
      m.q = m.q.filter(x => !m.seen[x.k]); if (!m.q.length || m.day === S().day || !momentIdle(ui)) return;
      if (!ui._momentCalm || performance.now() - ui._momentCalm < 1500) { ui._momentCalm = ui._momentCalm || performance.now(); return; }   // clear for 1.5 s first
      ui._momentCalm = 0; const x = m.q.shift(); ui._scene = true; Promise.resolve(ui.momentPlay(x.k, x.vars)).catch(() => {}).then(() => { ui._scene = false; }); }, 500);
    return r;
  };
}
// draw one scene; resolves when it's over (played to its end or tapped)
function momentDraw(P) {
  P.momentPlay = async function (k, vars = {}) {
    await mLoad(); await load(); const sc = MART && MART.j.scenes[k], own = Array.isArray(vars.lines), L = own ? { who: (mLines(k) || {}).who, lines: vars.lines } : mLines(k), GAP = own ? 4200 : 2600; if (!sc || !L || this._momentOn) return false;
    const ME = await import('../me.js'), BT = await import('../bits.js'), { SP } = await import('../sprites.js');
    const m = M(); if (m) { m.seen[k] = S().day; m.day = S().day; G.save(); }
    this._momentOn = true;
    return new Promise(res => {
      const host = this.app || document.body, ov = document.createElement('div'); ov.className = 'opintro moment'; ov.dataset.moment = k;
      ov.innerHTML = `<canvas></canvas><div class="opbox"><div class="optext"></div></div><button class="opskip">Skip</button>`;
      host.appendChild(ov);
      const cv = ov.querySelector('canvas'), ctx = cv.getContext('2d'), txt = ov.querySelector('.optext'), look = this.myLook ? this.myLook() : null;
      const T = !!params().get('test'), tick = T ? f => setTimeout(() => f(performance.now()), 16) : f => requestAnimationFrame(f);
      const fit = () => { const dpr = window.devicePixelRatio || 1; cv.width = ov.clientWidth * dpr; cv.height = ov.clientHeight * dpr; }; fit();
      const J = MART.j, img = MART.img, F = sc.frames, n = F.length, fps = sc.fps || 4, t0 = performance.now(); let closed = false;
      const fill1 = s => String(s).replace(/\{(\w+)\}/g, (mm, w) => vars[w] != null ? vars[w] : mm);
      const parts = L.lines.map(fill1), say = L.who !== 'caption';
      const frameAt = t => { const i = Math.floor(t * fps); return HOLD.has(k) ? Math.min(n - 1, i) : i % n; };
      const draw = now => {
        if (closed) return; const t = Math.max(0, now - t0) / 1000;
        if (cv.width !== Math.round(ov.clientWidth * (window.devicePixelRatio || 1))) fit();
        ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#14101c'; ctx.fillRect(0, 0, cv.width, cv.height);
        const boxH = ov.querySelector('.opbox').offsetHeight * (window.devicePixelRatio || 1), K = Math.max(1, Math.floor(Math.min(cv.height / 160, cv.width / 70))), ox = Math.round((cv.width - 90 * K) / 2), oy = Math.min(0, Math.round(cv.height - boxH - 150 * K));
        const cut = (r, x, y) => ctx.drawImage(img, r[0], r[1], r[2], r[3], ox + x * K, oy + y * K, r[2] * K, r[3] * K);
        const i = frameAt(t), f = F[i]; cut(sc.base, 0, 0); for (const p of f.patches || []) cut(p, p[4], p[5]);
        const sign = k === 'street_top' ? sc.sign_panel && sc.sign_panel[i] : k === 'first_business' ? [16, 16, 58, 10] : null, nm = k === 'street_top' ? vars.street : vars.business;
        if (sign && nm) {   // the name on the rising street sign, the business's on its blank sign board (Mabel: x 16-74, y 16-26)
          const [x, y, w, h] = sign; ctx.save(); ctx.fillStyle = '#2b2340'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          let fs = Math.floor(h * K * 0.8); ctx.font = `bold ${fs}px ${getComputedStyle(ov).fontFamily}`; while (fs > 6 && ctx.measureText(nm).width > (w - 2) * K) { fs--; ctx.font = `bold ${fs}px ${getComputedStyle(ov).fontFamily}`; }
          ctx.fillText(nm, ox + (x + w / 2) * K, oy + (y + h / 2 + 0.5) * K); ctx.restore(); }
        const pl = f.player; let hand = null;
        if (pl && look) {
          const pose = pl.pose, me = ME_POSE[pose] && SP.me && SP.me.anims[pose], bm = !me && SP.bitsMe && SP.bitsMe.anims[pose], a = me || bm;
          if (a) {
            const fi = sc.player_hold_frame === 0 ? a.frames[0] : /^walk_/.test(pose) ? a.frames[i % a.frames.length] : a.frames[Math.floor(t * (a.fps || 4)) % a.frames.length];
            const strip = me ? ME.bake(look, false) : BT.bitsStrip(look, fi);
            if (strip) { ctx.save(); ctx.translate(ox, oy); ctx.scale(K, K); ME.drawMeFrame(ctx, strip, fi, false, pl.x, pl.y); ctx.restore(); }
            const hs = bm && SP.bitsMe.hands && (SP.bitsMe.hands[look.body] || [])[fi];
            if (hs && hs.length) { const hh = sc.held_on === 'raised hand' ? hs.reduce((a2, b2) => b2[1] < a2[1] ? b2 : a2) : hs[0]; hand = [pl.x - 12 + hh[0], pl.y - 23 + hh[1]]; }
          }
        }
        if (f.held && J.held[f.held.name] && pl) {   // the envelope, the box, the scissors
          const H = J.held[f.held.name], at = sc.held_on === 'spot' ? [pl.x + (sc.held_offset || [0, 0])[0], pl.y + (sc.held_offset || [0, 0])[1]] : hand;
          if (at) cut(H.cut, at[0] - H.grip[0], at[1] - H.grip[1]);
        }
        tick(draw);
      };
      tick(draw);
      // the words: the first line, then the second; it ends itself a little after the last one (a tap ends it sooner)
      const show = j => { txt.className = 'optext ' + (say ? 'say' : 'narr'); txt.textContent = say ? '"' + parts[j] + '"' : parts[j]; uk.bump && uk.bump(txt); };
      let at = 0; const timers = [setTimeout(() => show(0), 350)]; if (!own) parts.slice(1).forEach((_, j) => timers.push(setTimeout(() => show(j + 1), 350 + GAP * (j + 1))));
      const next = () => { if (++at >= parts.length) return end(true); show(at); wait(); }, wait = () => { clearTimeout(ov._w); ov._w = setTimeout(() => { if (!window.__freeze) next(); }, GAP); };      // (its own lines, one after another; Skip ends it)
      const end = tap => { if (closed || (!tap && window.__freeze)) return; closed = true;   // (a test picture holds it up)
        timers.forEach(clearTimeout); clearTimeout(ov._w); ov.classList.add('out'); setTimeout(() => { ov.remove(); this._momentOn = false; res(true); }, 250); };
      if (own) wait(); else timers.push(setTimeout(end, Math.max(350 + 2600 * parts.length + 1400, (HOLD.has(k) ? n / fps + 1.5 : 0) * 1000)));
      ov.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (own && !(e.target && e.target.closest && e.target.closest('.opskip'))) return next(); end(true); });
      ov._end = end;
    });
  };
}
// ---------------------------------------------------------------- the camera tour (Kelly, 2026-12-25): the clouds part over the whole town, and
// the camera shows you round: Midtown from up high, along Main Street, Grandma's house, down Dogwood, and in on her old place.
// A tap goes to the next stop, Skip ends it. Words: opening.json "tour". Tests only see it with &tour=1.
// each stop: where it flies to [x, y, zoom], how long that takes, where it drifts to while you read, and for how long
const mid = id => { const l = G.lot(id); return [l.x + l.w / 2, l.y + l.h / 2]; };
const tourOn = () => { const q = params(); return !!(LINES && LINES.tour) && (!q.get('test') || !!q.get('tour')) && (!S().hood || S().hood === 'midtown'); };
function stops() {
  const [gx, gy] = mid((G.D.game.story_lots || {}).grandma || 'chestnut_1'), [rx, ry] = mid('elm_1'), [dx, dy] = mid('elm_5'), [hx, hy] = mid(R().house), T = LINES.tour;
  return [
    { at: [590, 700, .66], ms: 0, to: [560, 610, .86], hold: 4600, text: T.town },
    { at: [330, 566, 2.3], ms: 2300, to: [690, 566, 2.3], hold: 5200, text: T.main },
    { at: [gx, gy + 4, 3], ms: 2400, to: [gx, gy, 3.6], hold: 3400, text: T.grandma, hop: .3 },
    { at: [dx + 6, dy + 8, 3], ms: 2000, to: [rx, ry + 8, 3], hold: 4200, text: T.street, hop: .12 },
    { at: [hx, hy + 4, 4], ms: 1500, to: [hx, hy + 2, 4.7], hold: 2600, text: T.yours },
    { at: [hx, hy + 2, 4.7], ms: 0, to: [hx, hy + 2, 5.1], hold: 2600, text: T.man },
  ];
}
function tourInstall(P) {
  P.tourSet = function () { const v = this.map && this.map.v; if (!v) return; const a = stops()[0].at; v.tw = null; [v.cx, v.cy, v.z] = a; v.clamp(); $('app').classList.add('touring'); };
  P.townTour = function () {
    return new Promise(res => {
      const v = this.map.v, L = stops(), app = $('app'), d = document.createElement('div'), T = !!params().get('test'), still = uk.still(); d.id = 'tour'; d.className = 'opintro tour';
      d.innerHTML = '<div class="trtop"></div><button class="opskip">Skip</button><div class="trbot"><div class="trtext" role="status"></div><div class="trdots">' + L.map(() => '<i></i>').join('') + '</div></div>';
      (this.app || document.body).appendChild(d); app.classList.add('touring'); requestAnimationFrame(() => d.classList.add('on'));
      const txt = d.querySelector('.trtext'), dots = [...d.querySelectorAll('.trdots i')], ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, soft = t => .5 - Math.cos(Math.PI * t) / 2;
      let i = -1, t0 = 0, from = null, over = false; const m = this.map, talk = [m.chatT, m.townT]; m.chatT = m.townT = 1e6; m.bubs = [];      // nobody talks over the tour
      // a flight between two places. The zoom goes by steps of the same size, and while it closes in the place stays put on the screen, as a real camera would
      const fly = (a, b, e, hop) => {
        const z = a[2] * Math.pow(b[2] / a[2], e), far = Math.abs(Math.log(b[2] / a[2])), k = far > .02 ? (1 / a[2] - 1 / z) / (1 / a[2] - 1 / b[2]) : e, w = Math.min(1, far), f = k * w + e * (1 - w);
        v.tw = null; v.cx = a[0] + (b[0] - a[0]) * f; v.cy = a[1] + (b[1] - a[1]) * f; v.z = z * (1 - (hop || 0) * Math.sin(Math.PI * e)); v.clamp();
      };
      const go = () => { i++; if (i >= L.length) return end(); from = [v.cx, v.cy, v.z]; t0 = performance.now(); const x = L[i]; dots.forEach((q, j) => q.classList.toggle('on', j <= i)); txt.classList.remove('on'); clearTimeout(d._t); d._t = setTimeout(() => { txt.textContent = x.text; txt.classList.add('on'); }, still ? 0 : Math.max(250, x.ms * .6)); if (still) fly(x.to, x.to, 1); };
      const step = () => {
        if (over) return; const x = L[i], t = performance.now() - t0;
        if (!still) { if (t < x.ms) fly(from, x.at, ease(t / x.ms), x.hop); else fly(x.at, x.to, soft(Math.min(1, (t - x.ms) / x.hold))); }
        if (t > x.ms + x.hold + 250) go(); if (!over) (T ? f => setTimeout(f, 16) : requestAnimationFrame)(step);
      };
      const end = () => { if (over) return; over = true; [m.chatT, m.townT] = talk; clearTimeout(d._t); d.classList.remove('on'); app.classList.remove('touring'); this.map.v.flyTo(...mid(R().house), 2.6, still ? 1 : 900); setTimeout(() => { d.remove(); res(); }, still ? 60 : 950); };
      d.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (!e.target.closest('.opskip') && performance.now() - t0 > 350) go(); });
      d.querySelector('.opskip').onclick = e => { e.stopPropagation(); end(); };
      d._go = go; d._end = end; go(); step();
    });
  };
  // through Grandma's list: when something's ticked, the camera glides to what's next (never while your finger's on the map)
  P.guideLook = function () {
    const k = now(), v = this.map && this.map.v; if (!guideOn() || this.screen !== 'map' || !v || v.ptr.size || (S().hood && S().hood !== 'midtown')) return;
    const a = mid('elm_1'), b = mid('elm_5'), to = k === 'roni' ? [(a[0] + b[0]) / 2, a[1] + 8, 1.75] : k === 'dot' || k === 'fix' ? [b[0], b[1] + 8, 3] : k === 'bed' ? [(a[0] + b[0]) / 2, a[1] + 60, 1.5] : null;
    if (to) v.flyTo(...to, uk.still() ? 1 : 1500);
  };
}

// ---------------------------------------------------------------- the first day, step by step (Kelly, 2026-12-25): Grandma's list
// New games: six things to do, one at a time, and every button that isn't needed yet is gray and says why. Her old place is in
// shambles, so it can't be fixed up or rented out, only sold. The list is done when you go to bed; the rest opens in the morning, with
// three easy things for the week in the To do list. o.guide: 1 = on, 2 = "I know how this works" (nothing gray but her old place).
// A save already past Chet with her old place still empty gets it too, so nobody stays stuck with a half-done job.
const TWO = [['roni', 'elm_1'], ['dot', 'elm_5']];
const GW = k => ((LINES || {}).guide || {})[k] || '';
export function guideSteps() {
  const o = O(), s = S(), r = R(); if (!o || !o.guide || !r) return [];
  const out = !['intro', 'chet'].includes(o.step), has = i => o.own[TWO[i][0]] != null || G.owned(TWO[i][1]);
  return [['chet', out], ['sell', out && !G.owned(r.house)], ['roni', has(0)], ['dot', has(1)],
    ['fix', has(1) && !s.problems.some(p => p.house === 'elm_5' && p.type === 'drip_faucet' && !p.fixAt)], ['bed', o.both != null && s.day > o.both]].map(([k, done]) => ({ k, done: !!done }));
}
export const guideOn = () => { const o = O(); return !!(o && o.guide === 1 && LINES && LINES.guide && !(o.both != null && S().day > o.both)); };
const now = () => { const x = guideSteps().find(q => !q.done); return x ? x.k : null; };
// her old place, once Chet's out: too far gone to fix or rent, only to sell
export const shambles = id => { const o = O(); return !!(o && o.guide && o.step === 'buy' && R() && id === R().house && G.owned(id) && !G.tenantsIn(id).length && !(S().listed || {})[id]); };
function adopt(o) {
  const s = S(), h = R() && R().house; if (o.guide != null || o.step !== 'buy' || !h) return;
  o.guide = s.day <= 21 && !G.tenantsIn(h).length && !(s.listed || {})[h] ? 1 : 0; if (o.guide === 1 && o.beat === 'done') o.beat = 'after';
}
// the week after: three things to try, in the To do list (js/calm.js), nothing gray
export function weekTodo() {
  const o = O(), s = S(); if (!o || o.guide !== 1 || o.both == null || guideOn() || s.day > o.both + 8 || !LINES || !LINES.guide) return [];
  const did = s.did || {}, out = [], home = G.owned('elm_5') ? 'elm_5' : G.owned('elm_1') ? 'elm_1' : null;
  if (!o.sawCrew) out.push({ id: 'wk_crew', k: 'crew', rank: 81 });
  if (home && !['fixed_part_me', 'booked_bob_part', 'booked_steve_part', 'booked_pete_part'].some(k => did[k] != null)) out.push({ id: 'wk_fix', k: 'fixup', lot: home, rank: 82 });
  if (did.rent_day == null) out.push({ id: 'wk_rent', k: 'rent', rank: 83 });
  return out.map(x => Object.assign(x, { text: GW('week')[x.k][0], sub: GW('week')[x.k][1] }));
}
const crewDue = () => { const o = O(); return !!(o && o.guide === 1 && o.both != null && S().day === o.both + 1 && !o.sawCrew); };
export function guideRows(ui) {      // the list itself, on paper: ticks for what's done, the one you're on can be tapped
  const cur = now();
  return `<div class="cl-paper gdlist">${guideSteps().map(x => `<button class="cl-row gdrow${x.done ? ' done' : x.k === cur ? ' cur' : ''}" data-gd="${x.k}" ${x.k === cur ? '' : 'disabled'}><i class="gdbox">${x.done ? '&#10003;' : ''}</i><span class="t"><span class="name">${esc(GW('list')[x.k])}</span>${x.k === cur ? `<span class="sub">${esc(GW('how')[x.k])}</span>` : ''}</span>${x.k === cur ? '<span class="go">&#9654;</span>' : ''}</button>`).join('')}</div>`;
}
// never short on the first day: Grandma covers the two houses, and the faucet's part
function guideMoney() {
  const o = O(), s = S(); if (!guideOn()) return; const k = now();
  if (o.step === 'buy' && !G.owned(R().house) && stillNeed() > s.cash) return cover('guide');
  if (k !== 'fix' || s.cash >= 20) return; const amt = 60, id = 'open_faucet_' + s.day + '_' + o.covered.length; G.addCash(amt); o.covered.push({ day: s.day, amt, why: 'faucet' });
  s.msgs.dyn[id] = { id, from: 'grandma', at: 'morning', bubbles: [GW('money').replace('{money}', money(amt))], replies: [] }; s.msgs.queue.push({ id, at: 'morning', day: s.day }); G.save(); setTimeout(() => G.deliver(), 0);
}
export const guideCount = () => { const l = guideSteps(); return [l.filter(x => x.done).length, l.length]; };

export function guideInstall(UI) {
  const P = UI.prototype; if (P._guide) return; P._guide = true; tourInstall(P);
  const wrap = (k, f) => { const was = P[k]; if (was) P[k] = function (...a) { return f.call(this, (...b) => was.apply(this, b.length ? b : a), ...a); }; };
  const no = (ui, el) => { uk.sfx('nope'); if (el) uk.bump(el, 'wig'); $('toasts').textContent = ''; ui.toast(GW('first')[now()] || GW('first').bed); };
  const held = id => guideOn() || shambles(id);
  const mayTab = t => { const k = now(); return t === 'houses' ? TWO.some(([, id]) => G.owned(id)) : t === 'estate' ? k === 'roni' || k === 'dot' : t !== 'crew' && t !== 'business'; };
  wrap('toggleMenu', function (was, t) {
    if (guideOn() && !mayTab(t)) return no(this, document.querySelector(`#bottombar .tab[data-tab="${t}"]`));
    const o = O(); if (t === 'crew' && o && !o.sawCrew) o.sawCrew = S().day;
    return was();
  });
  wrap('nextDayTap', function (was) { return guideOn() && now() !== 'bed' && S().energy > 0 && !this.sleeping ? no(this, $('btnNextDay')) : was(); });
  wrap('goHome', function (was) { return guideOn() ? no(this) : was(); });
  wrap('tapLot', function (was, l) {
    if (!guideOn() || !l) return was(); const two = TWO.some(([, id]) => id === l.id);
    return l.id === R().house && G.owned(l.id) || two && (G.owned(l.id) || !G.owned(R().house)) ? was() : no(this);
  });
  wrap('onTapRoom', function (was) { return !this.atHome && held(this.houseId) ? undefined : was(); });
  wrap('openFix', function (was, id) { return held(id) ? this.toast(shambles(id) ? GW('wreck') : GW('first').bed) : was(); });
  wrap('openReport', function (was, id) {
    const r = was(); if (!held(id)) return r; const f = $('rpFix'); if (f) f.remove();
    $('overlay').querySelectorAll('.rprow').forEach(b => { b.onclick = null; b.style.cursor = 'default'; }); return r;
  });
  // For Sale on the first day is Roni's and Dot's: a home of your own would eat the money for them
  wrap('renderEstate', function (was) { const r = was(); if (guideOn()) document.querySelectorAll('#listPanel [data-home], #hmFar').forEach(b => b.remove()); return r; });
  // the house's menu: what isn't for today is gray, with the reason where its arrow was
  wrap('sortSheet', function (was) {
    const r = was(), id = this.houseId, el = $('housePanel'); if (!el || this.atHome || chetHere() || !id || !G.owned(id) || !held(id)) return r;
    const wreck = shambles(id), off = (b, why) => { if (!b || b.closest('.sneeds')) return; b.disabled = true; b.classList.add('gdoff'); const g = b.querySelector('.go'); if (g) g.textContent = why; };
    const row = k => el.querySelector(`.sbig [data-sgo="${k}"]`), later = GW('later');
    off(row('rent'), wreck ? GW('norent') : later); off(el.querySelector('.sbig #hpFix'), wreck ? GW('nofix') : later);
    if (wreck) { const b = row('sell'); if (b) b.classList.add('gdwant'); } else off(row('sell'), later);
    el.querySelectorAll('.sbig > button').forEach(b => { if (!b.disabled && !b.classList.contains('gdwant') && b.id !== 'hpReport' && b.dataset.sgo !== 'people') b.remove(); });      // (everything else shows up tomorrow)
    return r;
  });
  // the bar at the bottom, and the tick when something's done
  wrap('renderTop', function (was) { const r = was(); try { this.guidePaint(); } catch (e) { console.error(e); } return r; });
  P.guidePaint = function () {
    const o = O(), g = guideOn(), nd = $('btnNextDay'), k = g ? now() : null;
    document.querySelectorAll('#bottombar .tab[data-tab]').forEach(b => { const x = g && !mayTab(b.dataset.tab); b.classList.toggle('gd-off', x); b.setAttribute('aria-disabled', x); });
    if (nd) { nd.classList.toggle('gd-off', g && k !== 'bed' && S().energy > 0); nd.classList.toggle('gd-glow', g && k === 'bed'); }
    if (o && o.guide === 1 && this._gdDay !== S().day) { const first = this._gdDay == null; this._gdDay = S().day; if (!first) setTimeout(() => this.onBeat('day'), 0); }
    if (!g || !o) return;
    if (!this._gdLook) this._gdLook = setInterval(() => { if (guideOn() && !['intro', 'chet'].includes(O().step) && this._gdAt && this._gdAt !== where(this)) this.onBeat('moved'); }, 400);
    clearTimeout(this._gdC); this._gdC = setTimeout(guideMoney, 400);      // (a moment later: in the middle of buying, the money's gone before the house is yours)
    if ((k === 'fix' || k === 'bed') && o.beat !== 'done') { o.beat = 'done'; this.glowTab(null); }
    const n = guideCount()[0]; if (o.ticks == null || n < o.ticks) o.ticks = n;
    if (n > o.ticks) { o.ticks = n; G.save(); this.guideTick(); }
  };
  P.guideTick = function () {      // it waits till no window is up, then shows what got ticked and what's next
    clearTimeout(this._gdT); const t0 = performance.now();
    const go = () => {
      const ov = $('overlay'); if (ov && !ov.classList.contains('hidden') || CL.playing() || this._gdPaper) { if (performance.now() - t0 < 120000) this._gdT = setTimeout(go, 250); return; }
      if (!guideOn()) return; const l = guideSteps(), i = l.findIndex(x => !x.done), last = l[(i < 0 ? l.length : i) - 1], nx = l[i]; if (!last || !nx) return;
      let d = $('gdPop'); if (!d) { d = document.createElement('div'); d.id = 'gdPop'; d.setAttribute('role', 'status'); $('stage').appendChild(d); }
      d.innerHTML = `<div class="gdl done"><i class="gdbox">&#10003;</i><span>${esc(GW('list')[last.k])}</span></div><div class="gdl"><i class="gdbox"></i><span>${esc(GW('list')[nx.k])}</span></div>`;
      d.className = ''; void d.offsetWidth; d.className = 'on'; this._gdPop = true; uk.sfx('level'); this.hint(null);
      this._gdT = setTimeout(() => { d.className = ''; this._gdPop = false; this.onBeat('ticked'); this.guideLook(); }, 3200);
    };
    this._gdT = setTimeout(go, 350);
  };
  // the list on paper, once, when the story starts
  P.guideShow = function () {
    this.modal(`<h2>${esc(GW('title'))}</h2><div class="sub">${esc(GW('sub'))}</div>${guideRows(this)}<button class="btn green wide" id="gdOk" style="margin-top:8px">${esc(GW('ok'))}</button><button class="gdskip" id="gdSkip">${esc(GW('skip'))}</button>`);
    $('gdOk').onclick = () => { uk.sfx('pop'); this.closeModal(); this.onBeat('list'); };
    $('gdSkip').onclick = () => { uk.sfx('tick'); this.guideSkip(); };
    this.guideWire($('overlay'));
  };
  P.guideSkip = function () { const o = O(); if (o) o.guide = 2; G.save(); this.closeModal(); if (this.screen === 'todo') this.setScreen('map'); this.refresh(); this.glowTab(null); this.onBeat('skip'); };
  P.guideWire = function (el) { el.querySelectorAll('[data-gd]').forEach(b => b.onclick = () => { uk.bump(b); this.closeModal(); this.guideGo(b.dataset.gd); }); };
  P.guideGo = function (k) {
    const inside = (id, f) => { this.openHouse(id); const t0 = performance.now(), w = () => { if (this.screen === 'house' && this.houseId === id && !this.atHome) return setTimeout(f, 300); if (performance.now() - t0 < 9000) setTimeout(w, 80); }; setTimeout(w, 60); };
    if (k === 'chet') { this.setScreen('map'); this.map.focus(R().house, 3); }
    else if (k === 'sell') inside(R().house, () => { this.sheetPage = 'main'; this.setSheet(true); this.renderHousePanel(); });
    else if (k === 'roni' || k === 'dot') { this.estateSel = null; this.tab('estate'); }
    else if (k === 'fix') inside('elm_5', () => { const p = G.problemsAt('elm_5')[0]; if (p) this.onTapProblem(p); });
    else this.setScreen('map');
  };
  const beat = P.onBeat; P.onBeat = function (why) {
    if (guideOn() && !['intro', 'chet'].includes(O().step) && this.hint) return this.guideBeat(why);
    if (crewDue() && this.hint) { const m = this.screen === 'map'; this._opHinted = this._crewHint = true; this.hint(m ? GW('hint').crew : null, 'crew'); this.lotGlow(null); this.glowTab(m ? 'crew' : null); return; }
    if (this._crewHint) { this._crewHint = false; this.glowTab(null); }
    return beat.apply(this, arguments);
  };
  // the clouds change the screen a moment after they're asked to: look again once it really has
  const where = ui => ui.screen + '|' + (ui.houseId || '') + '|' + !!ui.sheetOpen;
  P.guideBeat = function () {
    this._gdAt = where(this); const k = now(), H = GW('hint'), onMap = this.screen === 'map', inside = this.screen === 'house' && !this.atHome ? this.houseId : null, shut = !this.sheetOpen, home = R().house;
    this._opHinted = true;
    // today's paper waited for Chet, and then for the sale
    if (this._paperWaits && onMap && k !== 'chet' && k !== 'sell') { const a = this._paperWaits; this._paperWaits = null; this._gdPaper = true; setTimeout(() => { this._gdPaper = false; this.showPaper(...a); }, 500); }
    this.lotGlow(onMap ? { sell: home, fix: 'elm_5' }[k] || null : null);
    this.glowTab(!onMap ? null : k === 'roni' || k === 'dot' ? 'estate' : k === 'fix' ? 'houses' : null);
    if (this._gdPop) return this.hint(null);
    const one = TWO.some(([, id]) => G.owned(id));
    if (onMap) return k === 'roni' || k === 'dot' ? this.hint(!one ? H.two : k === 'dot' ? H.dot : H.roni, 'sale') : k === 'fix' ? this.hint(H.fix, 'houses') : this.hint(H[k] || null);
    if (inside === home && k === 'sell' && shut) return this.hint(H.arrow_sell, 'arrow');
    if (inside === 'elm_5' && k === 'fix' && shut) return this.hint(H.arrow_fix, 'arrow');
    if (inside && k === 'bed' && shut) return this.hint(H.back);
    this.hint(null);
  };
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = id => document.getElementById(id);
