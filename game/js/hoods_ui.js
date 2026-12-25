// Neighborhoods on screen (Kip, the climb; round 7 screens). Wraps the map and the UI from outside (hoods.js holds the rules side).
//  - Tap the place name at the top left of the map: a small picker, one line per neighborhood (go to an open one; a locked one says
//    the level that opens it). Clouds cover the trip while the new map loads.
//  - Opening a house, a text's "Go to house", a My Houses or For Sale row in another neighborhood goes there first (clouds too).
//  - The map keeps its own walkers and cars per neighborhood; Midtown's shelter and Grandma's step box are Midtown's only.
//  - My Houses groups by neighborhood (screens.js); For Sale shows the neighborhood you're looking at, with a switch.
import { D, S } from './game.js';
import * as G from './game.js';
import * as HD from './hoods.js';
import * as LV from './levels.js';
import * as uk from './uikit.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const away = () => HD.current() !== 'midtown';

// ---------------------------------------------------------------- the map
export function installMap(MapView) {
  const P = MapView.prototype; if (P.__hoods) return; P.__hoods = true;
  const shelter = P.drawShelter; P.drawShelter = function (ctx) { if (away()) return; return shelter.call(this, ctx); };
  const sync = P.syncNewcomers; P.syncNewcomers = function () {
    const r = sync.apply(this, arguments), here = HD.current();
    this.walkers = this.walkers.filter(w => !w.newcomer || HD.hoodOf((S.tenants[w.who] || {}).house) === here);
    return r;
  };
  // fly to a lot: in another neighborhood, go there first
  const focus = P.focus; P.focus = function (id, z) { if (HD.hoodOf(id) === HD.current()) return focus.call(this, id, z); const go = window.__ui && window.__ui.travel ? window.__ui.travel(HD.hoodOf(id), window.__ui.screen === 'estate' ? () => {} : undefined) : HD.goFor(id);   /* off the For Sale list: the list stays up, with its Open button */ go.then(ok => { if (ok) focus.call(this, id, z); }); };
  // the map just changed neighborhood: its own people and cars, its size, a view of your houses there
  P.onHood = function ({ from, to }) {
    this._life = this._life || {};
    this._life[from] = { walkers: this.walkers, cars: this.cars };
    const L = this._life[to];
    if (L) { this.walkers = L.walkers; this.cars = L.cars; } else { this.walkers = []; this.cars = carsFor(D.map.streets, HD.driving(to)); }
    this.bubs = [];
    this.v.setWorld(D.map.w, D.map.h); this.v.resize();
    const mine = (S.owned || []).map(G.lot).filter(l => l && l.hood === to);
    if (to === 'midtown' && D.map.storyView && !mine.length) { this.v.cx = D.map.storyView.x; this.v.cy = D.map.storyView.y; }
    else if (mine.length) { this.v.cx = mine.reduce((a, l) => a + l.x + l.w / 2, 0) / mine.length; this.v.cy = mine.reduce((a, l) => a + l.y + l.h / 2, 0) / mine.length; }
    else { const fs = Object.keys(S.sale || {}).map(G.lot).filter(l => l && l.hood === to && !G.owned(l.id)); const l = fs[0]; this.v.cx = l ? l.x + l.w / 2 : D.map.w / 2; this.v.cy = l ? l.y + l.h / 2 : D.map.h / 2; }
    this.v.z = Math.max(this.v.z, 1.6); this.v.clamp && this.v.clamp();
    this.syncNewcomers();
  };
}
// cars on the neighborhood's own driving streets (its lots.json driving_streets, else hoods.json "driving"), like Midtown's:
// a wide road (20 px and up) gets one car in each lane, an ordinary street one. No list: the two longest roads across.
function carsFor(streets, names) {
  const across = (streets || []).filter(s => s.kind !== 'alley' && s.y1 === s.y2);
  const roads = names && names.length ? across.filter(s => names.includes(s.label || s.name) || names.includes(s.name))
    : across.sort((a, b) => Math.abs(b.x2 - b.x1) - Math.abs(a.x2 - a.x1)).slice(0, 2);
  const cols = ['#e6e9f0', '#6aa8e0', '#f2c14e', '#e07a6a'], out = [];
  roads.forEach((s, i) => {
    const min = Math.min(s.x1, s.x2), max = Math.max(s.x1, s.x2), wide = (s.width || 0) >= 20, mid = (min + max) / 2;
    if (wide) { out.push({ x: mid + 120, y: s.y1 + 5, sp: -30, col: cols[out.length % 4], min, max }); out.push({ x: mid - 120, y: s.y1 - 5, sp: 26, col: cols[out.length % 4], min, max }); }
    else out.push({ x: mid, y: s.y1 + (i % 2 ? -4 : 2), sp: i % 2 ? 24 : -22, col: cols[out.length % 4], min, max });
  });
  return out;
}

// back where you were last time (main.js, once the map is up)
export function resume(ui) { if (S.hood && S.hood !== 'midtown' && HD.isOpen(S.hood)) HD.go(S.hood); else if (S) S.hood = 'midtown'; }

// ---------------------------------------------------------------- the UI
export function installUI(UI) {
  const P = UI.prototype; if (P.__hoods) return; P.__hoods = true;
  const attach = P.attach; P.attach = function () {
    const r = attach.apply(this, arguments);
    const hd = $('hood'); if (hd) { hd.setAttribute('data-press', ''); hd.setAttribute('role', 'button'); hd.onclick = e => { e.stopPropagation(); uk.sfx('pop'); this.hoodPicker(); }; }
    G.on((w, a) => {
      if (w === 'hood') { if (this.map && this.map.onHood) this.map.onHood(a); this.hoodName(); }
      if (w === 'level') this.hoodsOpened(a);
      if (w === 'hoodArt' && (this.screen === 'estate' || this.screen === 'houses')) this.screen === 'estate' ? this.renderEstate() : this.renderHouses && this.renderHouses();
      if (w === 'day' || w === 'change' || w === 'level') this.hoodName();
    });
    this.hoodName();
    return r;
  };
  // the place name: the one on screen, a little arrow (tap to pick), and a red dot when another open one needs you
  P.hoodName = function () {
    const m = HD.meta(HD.current()), n = $('hoodName'), hd = $('hood'); if (!n || !m) return;
    n.textContent = m.header || m.name;
    this.lookBar();
    hd.classList.toggle('many', HD.LIST.length > 1);
    const other = HD.openList().some(h => { if (h.id === HD.current()) return false; const s = HD.summary(h.id); return s.probs || s.apps; });
    hd.classList.toggle('alert', !!other);
  };
  // just looking at a neighborhood that isn't open yet: a strip that says so, with the way back
  P.lookBar = function () {
    const m = HD.meta(HD.current()), on = HD.looking(); let b = $('lookBar');
    if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'lookBar'; $('mapwrap').appendChild(b); }
    b.innerHTML = `<span>Just looking. ${esc(m.name)} opens at Level ${m.level}.</span><button class="btn small gray" data-back>Go back</button>`;
    b.querySelector('[data-back]').onclick = e => { e.stopPropagation(); uk.sfx('pop'); this.travel(HD.home()); };
  };
  const lookTap = P.tapLot; P.tapLot = function (l) {
    if (l && HD.hoodOf(l.id) === HD.current() && HD.looking()) { uk.sfx('nope'); this.toast(`You can't buy here until Level ${HD.meta(HD.current()).level}.`, '', 'house'); return; }
    return lookTap.apply(this, arguments);
  };
  // a level that opens a neighborhood: a word on screen
  P.hoodsOpened = function (n) {
    for (const h of HD.LIST) if (h.id !== 'midtown' && h.level === n) setTimeout(() => (this._slotQ || Promise.resolve()).then(() => this.toast(`${h.name} is open. Tap ${HD.meta(HD.current()).header} at the top to go.`, 'good', 'house')), 0);      // (after the level card: Basil)
  };
  // go to a neighborhood: clouds cover, the new map loads behind them, they clear once it's in. then(ok) runs under the clouds.
  P.travel = function (id, then, look) {
    if (HD.current() === id) { if (then) then(true); return Promise.resolve(true); }
    if (!HD.isOpen(id) && !(look && HD.canLook())) return Promise.resolve(false);
    let done = false;
    return new Promise(res => {
      const swap = () => HD.go(id, look).then(ok => {
        if (!ok) this.toast("Couldn't get there. Try again in a moment.", 'bad');
        else if (this.screen !== 'map' && this.screen !== 'house' && !then) this.setScreen('map');
        try { if (then) then(ok); } catch (e) { console.error(e); }
        this.renderTop && this.renderTop(); done = true; res(ok);
      });
      if (this.cloudTo) this.cloudTo(swap, () => done && (this.screen !== 'house' || !!(this.house && this.house.plan))); else swap();
    });
  };
  // the picker: a small card under the place name
  P.hoodPicker = function (close) {
    let pk = $('hoodPick');
    if (pk || close) { if (pk) pk.remove(); document.removeEventListener('pointerdown', this._hpOff, true); return; }
    pk = document.createElement('div'); pk.id = 'hoodPick';
    pk.innerHTML = HD.LIST.map(h => {
      const open = HD.isOpen(h.id), here = HD.current() === h.id, s = open ? HD.summary(h.id) : null;
      const look = !open && !here && HD.canLook();
      const sub = !open ? (here ? 'Just looking' : `Opens at Level ${h.level}${look ? ' · Tap to look around' : ''}`) : here ? "You're here" : `${s.mine} ${s.word || 'house'}${s.mine === 1 ? '' : 's'} yours · ${s.sale} for sale`;
      const dot = open && !here && (s.probs || s.apps) ? '<i class="hdot"></i>' : '';
      return `<button class="hpk ${open ? '' : 'locked'} ${look ? 'look' : ''} ${here ? 'here' : ''}" data-hood="${h.id}" ${(open || look) && !here ? '' : 'disabled'}>${open ? '' : '<span class="lock"></span>'}<b>${esc(h.name)}</b>${dot}<span>${esc(sub)}</span></button>`;
    }).join('');
    $('mapwrap').appendChild(pk); uk.enter && uk.enter(pk, 'pop');
    pk.querySelectorAll('[data-hood]').forEach(b => b.onclick = e => { e.stopPropagation(); if (b.disabled) return; uk.sfx('pop'); this.hoodPicker(true); this.travel(b.dataset.hood, null, true); });
    this._hpOff = e => { if (!pk.contains(e.target) && !$('hood').contains(e.target)) this.hoodPicker(true); };
    document.addEventListener('pointerdown', this._hpOff, true);
  };
  const setScreen = P.setScreen; P.setScreen = function () { if ($('hoodPick')) this.hoodPicker(true); return setScreen.apply(this, arguments); };
  // a house somewhere else: go there under the clouds, then open it
  const openHouse = P.openHouse; P.openHouse = function (id) {
    if (!G.lot(id) || HD.hoodOf(id) === HD.current()) return openHouse.apply(this, arguments);
    const a = arguments; this.travel(HD.hoodOf(id), ok => { if (ok) openHouse.apply(this, a); });
  };
  // a card's picture for a house in a neighborhood whose pictures aren't in: a plain little house until they are
  const thumb = P.thumb; P.thumb = function (id, w = 54, h = 44) {
    if (!G.lot(id) || HD.hoodOf(id) === HD.current() || HD.houseArt(id)) return thumb.apply(this, arguments);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = '#8cc46a'; x.fillRect(0, 0, w, h); x.fillStyle = '#c96a4a'; x.beginPath(); x.moveTo(w / 2, 6); x.lineTo(w - 10, h / 2); x.lineTo(10, h / 2); x.fill();
    x.fillStyle = '#efe2c6'; x.fillRect(14, h / 2, w - 28, h / 2 - 5); x.fillStyle = '#5b3b2a'; x.fillRect(w / 2 - 4, h - 15, 8, 10); return c;
  };
  // a house for sale, tapped on the map: the For Sale list at that house, its Open button showing what a look costs
  P.saleCard = function (l) { this.tab('estate'); this.saleHood = HD.hoodOf(l.id); this.estateSel = l.id; this.renderEstate(); this.map.focus(l.id, 3); const r = document.querySelector(`#listPanel [data-lot="${l.id}"]`); if (r) r.scrollIntoView({ block: 'center' }); };
  // For Sale: the neighborhood you're looking at, with a switch along the top once there's more than one open
  const tab = P.tab; P.tab = function (t) { if (t === 'estate') this.saleHood = HD.looking() ? HD.home() : HD.current(); return tab.apply(this, arguments); };
  const estate = P.renderEstate; P.renderEstate = function () {
    const r = estate.apply(this, arguments), el = $('listPanel'); if (!el) return r;
    const open = HD.openList(); if (open.length < 2) return r;
    if (!this.saleHood || !HD.isOpen(this.saleHood)) this.saleHood = HD.home();
    const want = this.saleHood, sc = el.querySelector('.scroll'); if (!sc) return r;
    const rows = [...sc.querySelectorAll('.lrow[data-lot]')], count = id => rows.filter(x => HD.hoodOf(x.dataset.lot) === id).length;
    for (const x of rows) if (HD.hoodOf(x.dataset.lot) !== want) x.remove();
    for (const x of sc.querySelectorAll('.sub.hand')) x.remove();
    if (!count(want)) sc.insertAdjacentHTML('beforeend', `<div class="sub hand" style="padding:8px">${esc("Nothing for sale today. The bank's on a coffee break.")}</div>`);
    const sw = document.createElement('div'); sw.className = 'hoodsw';
    sw.innerHTML = open.map(h => `<button class="${h.id === want ? 'on' : ''}" data-shood="${h.id}">${esc(h.name)} <span>${count(h.id)}</span></button>`).join('');
    sc.parentNode.insertBefore(sw, sc);
    sw.querySelectorAll('[data-shood]').forEach(b => b.onclick = () => { if (this.saleHood === b.dataset.shood) return; uk.sfx('pop'); this.saleHood = b.dataset.shood; this.estateSel = null; this.renderEstate(); });
    return r;
  };
}
