// The screen rework (Kip, round 7: notes/round7/SCREEN_REWORK.md). Installed onto the UI class from ui.js.
//  - My Houses: everything you own, like the original's list. Home and Collect at the top, Rented / Empty, the ones that
//    need you first, one tap goes in. Grouped by neighborhood once there is more than one.
//  - Next day: in the middle of the bar. With energy left, a tap first asks: wait 2 hours, or end the day. At night it's
//    Go to bed, one tap. It never fires while a menu slides, while somebody is carried, or while the day is already passing.
//  - The floating phone: shakes and buzzes when a text lands, shows how many are waiting.
//  - Your face, top left (the Me menu); a plain ID card until you've made yourself.
//  - My Houses glows until you've opened it once.
import * as G from './game.js';
import { D, S } from './game.js';
import * as uk from './uikit.js';
import * as N from './newcomers.js';
import * as FX from './fix/fixup.js';
import * as SQ from './fix/squat.js';
import { W } from './words.js';
import * as SL from './fix/sell.js';
import * as CL from './clouds.js';
import * as SND from './sounds.js';
import { isHome } from './decorate.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
const hoodOf = id => (G.lot(id) || {}).hood || 'midtown';
const HOOD_NAMES = { midtown: 'Midtown' };
const hoodName = h => (D.world && D.world.hoods && D.world.hoods[h] && D.world.hoods[h].meta && D.world.hoods[h].meta.name) || HOOD_NAMES[h] || h;

export function install(UI) {
  const P = UI.prototype;

  // ---------------------------------------------------------------- My Houses
  // what one house needs from you, most urgent first; [] when nothing
  P.houseNeeds = function (id) {
    const out = [];
    if (SQ.at && SQ.at(id)) out.push({ k: 'squat', t: 'Squatter' });
    const pr = G.problemsAt(id).length; if (pr) out.push({ k: 'prob', t: pr > 1 ? pr + ' problems' : '1 problem' });
    const rent = G.rentReadyAt(id); if (rent) out.push({ k: 'rent', t: money(rent) + ' rent' });
    const apps = (N.appsFor ? N.appsFor(id) : []).length; if (apps) out.push({ k: 'apps', t: apps > 1 ? apps + ' applicants' : '1 applicant' });
    return out;
  };
  P.renderHouses = function () {
    this.housesTab = this.housesTab || null;
    if (!S.seen) S.seen = {}; if (this._glow === 'houses') this._glow = null; if (!S.seen.myhouses || this.glowHeld) { S.seen.myhouses = 1; this.renderGlow(); }
    this.onBeat && this.onBeat('houses');
    const mine = S.owned.filter(id => G.lot(id));
    const let1 = id => G.tenantsIn(id).length || (S.weekly && S.weekly.at && S.weekly.at[id]), rented = mine.filter(let1), empty = mine.filter(id => !let1(id));   // (Delia) one rented by the week isn't empty
    const tab = this.housesTab || (rented.length || !empty.length ? 'rented' : 'empty');
    const list = (tab === 'rented' ? rented : empty).slice();
    const score = id => this.houseNeeds(id).length;
    list.sort((a, b) => score(b) - score(a) || (G.lot(a).address || '').localeCompare(G.lot(b).address || '', undefined, { numeric: true }));
    const ready = mine.reduce((a, id) => a + G.rentReadyAt(id), G.rowReady());
    // a heading for each neighborhood ("Midtown · 3 houses"), even with one; it folds closed once there are two or more
    const allHoods = [...new Set(mine.map(hoodOf))], fold = allHoods.length > 1; this.housesFold = this.housesFold || {};
    const hoods = [...new Set(list.map(hoodOf))];
    let rows = '';
    for (const h of hoods) {
      const n = mine.filter(x => hoodOf(x) === h).length, shut = fold && this.housesFold[h];
      rows += `<div class="hoodhead ${fold ? 'fold' : ''}" data-hfold="${h}">${esc(hoodName(h))} <span class="n">· ${n} house${n === 1 ? '' : 's'}</span>${fold ? ` <span class="n">${shut ? '&#9660;' : '&#9650;'}</span>` : ''}</div>`;
      if (shut) continue;
      for (const id of list.filter(x => hoodOf(x) === h)) {
        const l = G.lot(id), ts = G.tenantsIn(id), needs = this.houseNeeds(id);
        const gr = FX.on && FX.rec(id) ? FX.avgGrade(id) : G.grade(G.condition(id));
        const who = ts.length ? ts.map(t => G.cast(t).name).join(' & ') : SQ.at && SQ.at(id) ? 'Squatter' : (S.listed || {})[id] ? 'Up for rent' : 'Empty';   // a squatter says so, like the map tag
        rows += `<div class="lrow hrow ${needs.length ? 'needs' : ''}" data-house="${id}"><span data-thumb="${id}"></span>
          <div class="grow"><div class="name">${esc(l.address)}</div>
          <div class="sub">${esc(who)} · <span class="grade g${String(gr).replace('+', 'p')}">${gr}</span>${ts.length ? ` · <span class="price">${money(Math.round(G.rentFor(id)))}/wk</span>` : ''}</div>
          ${needs.length ? `<div class="hneeds">${needs.map(n => `<span class="nd nd-${n.k}">${esc(n.t)}</span>`).join('')}</div>` : ''}</div>
          <span class="go">&#9654;</span></div>`;
      }
    }
    if (!mine.length) rows = `<div class="sub hand" style="padding:8px">${esc(W.ownNothing)}</div>`;
    else if (!list.length) rows = `<div class="sub hand" style="padding:8px">${tab === 'rented' ? 'Nobody renting from you yet.' : 'Every house has somebody in it.'}</div>`;
    const top = `<div class="htop"><button class="btn plain small" id="hhHome">${uk.icon('house', 1)}Home</button>${ready ? `<button class="btn green small breathe" id="hhCollect">Collect ${money(ready)}</button>` : ''}</div>`;
    const sc = this.putObj(`<div class="obj clipb myhouses"><div class="sheet">${top}<div class="ptabs"><button class="${tab === 'rented' ? 'on' : ''}" data-ht="rented">Rented (${rented.length})</button><button class="${tab === 'empty' ? 'on' : ''}" data-ht="empty">Empty (${empty.length})</button></div>
      <div class="scroll">${rows}</div></div></div>`);
    const el = $('listPanel');
    el.querySelectorAll('[data-thumb]').forEach(s => s.replaceWith(this.thumb(s.dataset.thumb)));
    el.querySelectorAll('[data-ht]').forEach(b => b.onclick = () => { if (tab === b.dataset.ht) return; this.housesTab = b.dataset.ht; this.enterKind = 'scroll-' + (b.dataset.ht === 'empty' ? 'right' : 'left'); this.renderHouses(); });
    if (fold) el.querySelectorAll('[data-hfold]').forEach(b => b.onclick = () => { this.housesFold[b.dataset.hfold] = !this.housesFold[b.dataset.hfold]; uk.sfx('tick', { vol: .5 }); this.renderHouses(); });
    el.querySelectorAll('[data-house]').forEach(r => r.onclick = () => { uk.bump(r); this.openHouse(r.dataset.house); });
    $('hhHome').onclick = () => this.goHome();
    if ($('hhCollect')) $('hhCollect').onclick = () => this.collectFrom($('hhCollect'));
    return sc;
  };
  // Collect all from a button (the map may be hidden behind a menu): the coins fly from the button
  P.collectFrom = function (btn) {
    const r = G.collectAll(); if (!r.sum) return;
    const b = btn.getBoundingClientRect(); this.cashLag++;
    this.flyCoins([b.left + b.width / 2, b.top + b.height / 2], r.sum, () => { this.walletGulp(r.sum); if (this.screen === 'houses') this.renderHouses(); });
  };

  // ---------------------------------------------------------------- For Sale: the old Real Estate, houses for sale only (yours are in My Houses)
  const estate = P.renderEstate; P.renderEstate = function () {
    this.estateTab = 'sale'; const r = estate.apply(this, arguments);
    const t = document.querySelector('#listPanel .ptabs'); if (t) t.outerHTML = '<div class="ptitle">For sale</div>';
    return r;
  };

  // ---------------------------------------------------------------- Next day
  P.nextDayTap = function () {
    const b = $('btnNextDay');
    if (this.sleeping || performance.now() < (this._slideUntil || 0)) return;
    if (this.house && this.house.held) return;                       // somebody's being carried
    if (document.querySelector('#overlay:not(.hidden)')) return;
    uk.bump(b);
    if (S.energy <= 0) { this.closeNdPick(); return this.nextDay(); }
    if (!$('ndPick').classList.contains('hidden')) { this.closeNdPick(); return this.nextDay(); }   // a second tap on the button itself: the next day
    this.openNdPick();
  };
  P.openNdPick = function () {
    const p = $('ndPick');
    p.innerHTML = `<button class="btn navy" id="ndWait"><span class="is is-sun"></span>Wait 2 hours</button><button class="btn green" id="ndGo">Next day &#9654;</button>`;
    p.classList.remove('hidden'); uk.sfx('tick', { vol: .5 });
    $('ndWait').onclick = e => { e.stopPropagation(); this.closeNdPick(); this.waitAWhile(); };
    $('ndGo').onclick = e => { e.stopPropagation(); this.closeNdPick(); this.nextDay(); };
    clearTimeout(this._ndT);
    // a tap anywhere else puts it away
    setTimeout(() => { this._ndOff = e => { if (!p.contains(e.target) && e.target !== $('btnNextDay') && !$('btnNextDay').contains(e.target)) this.closeNdPick(); }; document.addEventListener('pointerdown', this._ndOff, true); }, 0);
  };
  P.closeNdPick = function () {
    const p = $('ndPick'); if (!p) return; p.classList.add('hidden');
    if (this._ndOff) { document.removeEventListener('pointerdown', this._ndOff, true); this._ndOff = null; }
  };

  // ---------------------------------------------------------------- the phone and the face
  P.ringPhone = function () {
    const ph = $('phoneBtn'); if (!ph) return;
    ph.classList.remove('ring'); void ph.offsetWidth; ph.classList.add('ring');
    clearTimeout(this._ringT); this._ringT = setTimeout(() => ph.classList.remove('ring'), uk.still() ? 300 : 1300);
    uk.buzz([20, 60, 20]);
  };
  P.renderFace = function () {
    const b = $('meBtn'); if (!b) return;
    const made = !!(S.me && S.me.made), key = made ? JSON.stringify(S.me.look || {}) : 'card';
    if (b.dataset.k === key && b.querySelector('.face, .ic')) return;
    b.dataset.k = key; const x = b.querySelector('.xmark');
    b.innerHTML = '';
    let f = null; if (made) { try { f = this.face('you', 40, 34, false); } catch (e) { f = null; } }
    if (f) { f.classList.add('face'); b.appendChild(f); } else b.innerHTML = '<span class="ic ic-id"></span>';
    if (x) b.appendChild(x);
  };
  // the bar's glow: My Houses until you've opened it once (the opening may ask for it again: ui.glowTab)
  P.renderGlow = function () {
    const held = this.glowHeld && this.glowHeld();   // (the opening keeps My Houses quiet till its last beat)
    const want = this._glow || (!held && !(S.seen && S.seen.myhouses) && S.owned.length ? 'houses' : null);
    document.querySelectorAll('#bottombar .tab[data-tab]').forEach(b => b.classList.toggle('glow', b.dataset.tab === want && !b.classList.contains('xon')));
  };
  P.glowTab = function (t) { this._glow = t || null; this.renderGlow(); };

  const renderTop = P.renderTop; P.renderTop = function () { const r = renderTop.apply(this, arguments); try { this.renderFace(); this.renderGlow(); } catch (e) { console.error(e); } return r; };
  const textIn = P.textIn; P.textIn = function () { this.ringPhone(); return textIn.apply(this, arguments); };
  // the phone's back gesture closes an open menu (a menu opened from the map or a house adds one step to the history;
  // closing it with its own button takes that step back, so Back never has to be pressed twice)
  const attach = P.attach; P.attach = function () {
    const r = attach.apply(this, arguments);
    if (!this.test && window.history && history.pushState) window.addEventListener('popstate', () => {
      if (this._popSelf) { this._popSelf = false; return; }
      if (this.screen === 'me' && this.mePage) { this.mePage = null; try { history.pushState({ menu: 1 }, ''); } catch (e) {} this.renderMe(); return; }      // Settings: back to Me first (Basil)
      if (MENU(this.screen)) { this._menuStep = false; this.closeMenu(); }
    });
    return r;
  };
  const setScreen = P.setScreen; P.setScreen = function (s) {
    const was = MENU(this.screen), r = setScreen.apply(this, arguments);
    if (!this.test && history.pushState) {
      if (MENU(s) && !was && !this._menuStep) { try { history.pushState({ menu: 1 }, ''); this._menuStep = true; } catch (e) {} }
      else if (!MENU(s) && was && this._menuStep) { this._menuStep = false; this._popSelf = true; try { history.back(); } catch (e) { this._popSelf = false; } }
    }
    return r;
  };
  installSheet(UI);
  installClouds(UI);
  installHints(UI);
}
const MENU = s => ['houses', 'estate', 'crew', 'business', 'messages', 'thread', 'me', 'creator', 'todo'].includes(s);

// ================================================================ step 2: the house view
// The picture gets the whole screen; "< Map" top left; a glowing arrow at the bottom opens the house's menu (a sheet).
// The sheet holds the same house panel as before, sorted: what needs you first, then a few big buttons that each open
// their own page (the people, renting it out, selling it), plus Fix It Up, the report and Messages. Nothing is dropped:
// any card the sort doesn't know stays on the front page.
function installSheet(UI) {
  const P = UI.prototype;
  const still = () => (uk.still ? uk.still() : false);

  // does this house want you? (rent, a repair, a text from somebody here, somebody new, a squatter, offers, a lockout)
  P.houseWants = function (id) {
    if (this.atHome) return !!(S.step && S.step.length);
    if (!id) return false;
    if (!G.owned(id)) return false;
    if (this.houseNeeds(id).length) return true;
    if (FX.lockoutOf && FX.lockoutOf(id)) return true;
    if (FX.dayOf && FX.dayOf(id)) return true;          // round 9: a day that came up here (Holiday Lights, Snow Day, Moving Day)
    if (SL.on && SL.on() && SL.offers(id).length) return true;
    const un = (S.msgs && S.msgs.unread) || {};
    return G.tenantsIn(id).some(t => un[t]);
  };
  const FIVE_OVER = ['phoneBtn', 'noteBtn', 'houseBack', 'houseZoom', 'houseArrow'];
  P.fiveYield = function () {
    const H = this.house, over = [];
    const p = H && this.screen === 'house' && H.people && H.people.find(q => q.bit && q.bit.five && q.bit.five.phase === 'ask');
    if (p) {
      const c = H.v.c.getBoundingClientRect(), [sx, sy] = H.v.ws(p.x + 5, p.y - 18 - (p.hz || 0)), x = c.left + sx, y = c.top + sy, R = 30;
      // the menu came up over somebody holding a hand up: the camera slides up so the hand stays on the picture
      const sh = this.sheetOpen && $('houseSheet'), st = sh && sh.getBoundingClientRect().top;
      if (st && y > st - 30) { H.v.cy += Math.min(40, (y - (st - 30)) / H.v.z); H.v.clamp(); }
      for (const id of FIVE_OVER) { const e = $(id); if (!e) continue; const r = e.getBoundingClientRect(); if (r.width && x > r.left - R && x < r.right + R && y > r.top - R && y < r.bottom + R) over.push(id); }
    }
    const k = over.join();
    if (k === this._fiveOver) return; this._fiveOver = k;
    for (const id of FIVE_OVER) { const e = $(id); if (e) e.classList.toggle('yield', over.includes(id)); }
  };
  P.renderArrow = function () {
    const a = $('houseArrow'); if (!a) return;
    a.classList.toggle('lit', !this.sheetOpen && this.houseWants(this.houseId));
    // closed, the arrow is only a picture: the house picture under it takes the tap (see attach). Open, it's a button.
    if (this.sheetOpen) a.setAttribute('role', 'button'); else a.removeAttribute('role');
  };

  // open or close the sheet; the picture above it shrinks to fit, so the whole house (and whoever's in it) stays in sight
  P.setSheet = function (open, o = {}) {
    const wrap = $('housewrap'); if (!wrap) return;
    if (open && (this.house && this.house.decorating && this.house.decorating())) open = false;
    if (!!open === !!this.sheetOpen && !o.force) return this.renderArrow();
    this.sheetOpen = !!open;
    if (!open) this.sheetPage = 'main';
    wrap.classList.toggle('sheet-open', !!open);
    if (!o.quiet) uk.sfx(open ? 'flip' : 'tick', { vol: .5 });
    this._slideUntil = performance.now() + 450;
    this.sheetLayout();
    this.renderArrow();
    if (open) { const el = $('housePanel'); if (el) el.scrollTop = 0; }
  };
  P.sheetLayout = function () {
    const wrap = $('housewrap'), top = $('houseTop'), sh = $('houseSheet'); if (!wrap || !top || !sh) return;
    const deco = !!(this.house && this.house.decorating && this.house.decorating());
    wrap.classList.toggle('decorating', deco);
    let h = '100%';
    if (!deco && this.sheetOpen) h = Math.max(120, wrap.clientHeight - sh.offsetHeight + 12) + 'px';
    if (top.style.height === h && !deco) return;
    top.style.height = deco ? '' : h;
    // follow the picture while it slides, then once more when it has landed
    const fit = () => { if (this.house && (this.screen === 'house' || MENU(this.screen))) this.house.resize(); };
    fit();
    if (!still() && !this.test) { const t0 = performance.now(); const step = () => { fit(); if (performance.now() - t0 < 320) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    setTimeout(fit, 330);
  };
  P.sheetGo = function (page) { this.sheetPage = page || 'main'; uk.sfx(page && page !== 'main' ? 'pop' : 'tick', { vol: .5 }); this.renderHousePanel(); };

  // sort the freshly drawn panel into the front page and its pages (the cards keep their buttons: only their places change)
  P.sortSheet = function () {
    const el = $('housePanel'), id = this.houseId; if (!el || !id) return;
    if (this.sheetOverride && this.sheetOverride()) return;   // the opening draws Chet's menu itself (fix/opening.js)
    const kids = [...el.children];
    const head = kids.find(k => k.classList.contains('hp-head'));
    if (head) {
      // the next / last house: at both ends of the address sign (off the picture)
      const sign = head.querySelector('.sign');
      if (sign && !this.atHome && this.cycleList().length > 1) {
        const mk = (d, t) => { const b = document.createElement('button'); b.className = 'scyc'; b.dataset.cyc = d; b.setAttribute('aria-label', d < 0 ? 'Last house' : 'Next house'); b.innerHTML = t; b.onclick = () => this.cycleHouse(d); return b; };
        sign.before(mk(-1, '&#9664;')); sign.after(mk(1, '&#9654;'));
      }
    }
    if (this.atHome) {
      // home: anything on your step comes first; the rest stays as it was (Look, Bed, Leave, Decorate, Shop)
      const step = el.querySelector(':scope > #hmStep'); if (step && head) head.after(step);
      this.afterSheet(); return;
    }
    const needs = [], rest = [], pages = { people: [], rent: [], sell: [] }, big = [];
    let collect = null, fix = null, rep = null, rules = null, lock = null, apps = 0, offers = 0;
    for (const k of kids) {
      if (k === head) continue;
      const c = k.classList;
      if (c.contains('chatcard')) needs.unshift(k);
      else if (c.contains('sale') || c.contains('problem') || c.contains('hsquat')) needs.push(k);
      else if (c.contains('tcard')) pages.people.push(k);
      else if (c.contains('hsell')) { pages.sell.push(k); offers += k.querySelectorAll('.hoffer').length; }
      else if (c.contains('warm') && (k.querySelector('[data-list],[data-unlist],[data-app]') || k.textContent.includes(W.emptyList))) { pages.rent.push(k); apps += k.querySelectorAll('[data-app]').length; }
      else if (c.contains('btns') && (k.querySelector('#hpCollect') || k.querySelector('#hpFix') || k.querySelector('#hpLock'))) {
        const b = k.querySelector('#hpCollect'); if (b) { collect = b; }
        if (k.querySelector('#hpFix')) { fix = k.querySelector('#hpFix'); rep = k.querySelector('#hpReport'); }
        if (k.querySelector('#hpLock')) lock = k.querySelector('#hpLock');
        k.remove();
      }
      else if (k.querySelector('[data-rlset]')) { rules = k.querySelector('[data-rlset]'); rules.removeAttribute('style'); rules.querySelector('.name').className = ''; k.remove(); }
      else rest.push(k);
    }
    if (lock) { const w = document.createElement('div'); w.className = 'btns'; w.appendChild(lock); needs.unshift(w); }
    if (collect && !collect.disabled) { const w = document.createElement('div'); w.className = 'btns'; w.appendChild(collect); needs.unshift(w); }
    const row = (go, txt) => { const b = document.createElement('button'); b.className = 'sneed'; b.dataset.sgo = go; b.innerHTML = `<b>${esc(txt)}</b><span class="go">&#9654;</span>`; return b; };
    if (apps) needs.push(row('rent', apps > 1 ? apps + ' applicants' : '1 applicant'));
    if (offers) needs.push(row('sell', offers > 1 ? offers + ' offers in' : '1 offer in'));
    // everything else is one plain list on paper (Basil 12-24, Kelly's picture): the people, renting it out, Fix it up, the report, selling it
    const go = (pg, txt) => { const b = document.createElement('button'); b.className = 'cl-row'; b.dataset.sgo = pg; b.innerHTML = `<span class="t">${txt}</span><span class="go">&#9654;</span>`; return b; };
    const ts = G.tenantsIn(id);
    if (pages.people.length) big.push(go('people', esc(ts.length ? G.names(ts) : 'Who lives here')));
    if (pages.rent.length) big.push(go('rent', 'Rent it out'));
    if (rules) big.push(rules);      // house rules: below "Rent it out" (Basil)
    if (fix) big.push(fix); if (rep) big.push(rep);
    if (pages.sell.length) big.push(go('sell', SL.selling && SL.selling(id) ? 'For sale' : 'Sell it'));
    // (Messages is left out: the phone is always on screen now)
    // (with no rent waiting, the old greyed-out "No rent due" button is left out: it did nothing)
    // build: the front page, then each page (hidden unless it's the one you're on)
    let page = this.chat ? 'main' : (this.sheetPage || 'main');
    if (page !== 'main' && !(pages[page] || []).length) page = 'main';   // (a page from Chet's menu, pay or story, isn't one of these)
    this.sheetPage = page;
    const main = document.createElement('div'); main.className = 'smain' + (page === 'main' ? '' : ' hidden');
    const nd = document.createElement('div'); nd.className = 'sneeds'; needs.forEach(n => nd.appendChild(n)); main.appendChild(nd);
    rest.forEach(n => main.appendChild(n));
    if (big.length) { const g = document.createElement('div'); g.className = 'sbig cl-paper'; big.forEach(b => g.appendChild(b)); main.appendChild(g); }
    el.appendChild(main);
    const TITLE = { people: ts.length ? G.names(ts) : 'Who lives here', rent: 'Rent it out', sell: SL.selling && SL.selling(id) ? 'For sale' : 'Sell it' };
    for (const pg of ['people', 'rent', 'sell']) {
      if (!pages[pg].length) continue;
      const d = document.createElement('div'); d.className = 'spage' + (page === pg ? '' : ' hidden'); d.dataset.page = pg;
      d.innerHTML = `<div class="spage-head"><button class="btn small gray" data-sgo="main">&#9664; Back</button><b>${esc(TITLE[pg])}</b></div>`;
      pages[pg].forEach(n => d.appendChild(n)); el.appendChild(d);
    }
    el.querySelectorAll('[data-sgo]').forEach(b => b.onclick = () => this.sheetGo(b.dataset.sgo));
    this.afterSheet();
  };
  P.cycleList = function () { const l = S.owned.filter(id => G.lot(id)); if (this.houseId && !l.includes(this.houseId) && !isHome(this.houseId)) l.push(this.houseId); return l; };
  P.afterSheet = function () {
    if (this.sheetOpen) this.sheetLayout();
    this.renderArrow();
  };

  const render = P.renderHousePanel;
  P.renderHousePanel = function () {
    const r = render.apply(this, arguments);
    try { if (!this.holdingBuy) this.sortSheet(); } catch (e) { console.error(e); }
    return r;
  };
  // a new house (or home) opens with the menu tucked away
  const openHouse = P.openHouse;
  P.openHouse = function (id) { this.sheetOpen = false; this.sheetPage = 'main'; const w = $('housewrap'); if (w) w.classList.remove('sheet-open'); const r = openHouse.apply(this, arguments); this.sheetLayout(); this.renderArrow(); return r; };
  const enterHome = P.enterHome;
  P.enterHome = function () { this.sheetOpen = false; this.sheetPage = 'main'; const w = $('housewrap'); if (w) w.classList.remove('sheet-open'); const r = enterHome.apply(this, arguments); this.sheetLayout(); this.renderArrow(); return r; };
  const cycle = P.cycleHouse;
  P.cycleHouse = function () { this.sheetPage = 'main'; return cycle.apply(this, arguments); };
  // a chat shows in the menu, so open it; a tapped problem opens the menu at its card
  const startChat = P.startChat;
  if (startChat) P.startChat = function () { this.sheetPage = 'main'; const r = startChat.apply(this, arguments); if (this.chat) this.setSheet(true, { quiet: true }); return r; };
  P.onTapProblem = function (pr) {
    this.sheetPage = 'main'; this.renderHousePanel(); this.setSheet(true);
    const el = $('housePanel'), cards = el ? [...el.querySelectorAll('.card.problem')] : [];
    const i = G.problemsAt(pr.house).indexOf(pr), c = cards[i] || cards[0];
    if (c) setTimeout(() => { el.scrollTop = Math.max(0, c.offsetTop - 40); uk.bump && uk.bump(c); }, 30);
  };
  // leaving the house (or home) leaves the menu closed
  const setScreen = P.setScreen;
  P.setScreen = function (s) {
    const r = setScreen.apply(this, arguments);
    if (s !== 'house' && !(MENU(s) && this.base && this.base.s === 'house') && this.sheetOpen) { this.sheetOpen = false; this.sheetPage = 'main'; const w = $('housewrap'); if (w) w.classList.remove('sheet-open'); const t = $('houseTop'); if (t) t.style.height = '100%'; }
    return r;
  };
  const renderTop = P.renderTop; P.renderTop = function () { const r = renderTop.apply(this, arguments); try { if (this.screen === 'house') this.renderArrow(); } catch (e) {} return r; };

  const attach = P.attach; P.attach = function () {
    const r = attach.apply(this, arguments);
    $('houseBack').onclick = () => { uk.sfx('tick', { vol: .5 }); const b = $('hpBack'); if (this.atHome) { this.setSheet(false, { quiet: true }); this.leaveHome(); } else if (b) b.click(); else this.setScreen('map'); };
    // open: the arrow is a plain button on the sheet's top edge; a swipe down on the top of the sheet closes it too
    $('houseArrow').addEventListener('click', () => { if (this.sheetOpen) this.setSheet(false); });
    const sh = $('houseSheet'); let sw = null;
    sh.addEventListener('pointerdown', e => { const r0 = sh.getBoundingClientRect(); sw = this.sheetOpen && e.clientY - r0.top < 70 ? { y: e.clientY, t: performance.now() } : null; });
    sh.addEventListener('pointerup', e => { if (sw && e.clientY - sw.y > 40 && performance.now() - sw.t < 700) this.setSheet(false); sw = null; });
    sh.addEventListener('pointercancel', () => { sw = null; });
    // closed: the arrow lets taps through to the picture, and we watch the picture for a tap or a swipe up on the arrow's
    // spot. Not when somebody is under your finger (that's a pick-up), and never while somebody is carried.
    const top = $('houseTop'); let a = null;
    const busy = () => !!(this.house && (this.house.held || this.house.v.lifting || this.house.v.pinch || (this.house.decorating && this.house.decorating())));
    const onArrow = (x, y) => { const b = $('houseArrow').getBoundingClientRect(); return x >= b.left - 6 && x <= b.right + 6 && y >= b.top - 8 && y <= b.bottom + 10; };
    top.addEventListener('pointerdown', e => {
      a = null;
      if (this.sheetOpen || busy() || !onArrow(e.clientX, e.clientY)) return;
      const c = this.house.v.c.getBoundingClientRect(), [wx, wy] = this.house.v.sw(e.clientX - c.left, e.clientY - c.top);
      if (this.house.v.o.liftable && this.house.v.o.liftable(wx, wy)) return;   // a person there: that's a pick-up, not the menu
      a = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
    }, true);
    top.addEventListener('pointermove', e => {
      if (!a || e.pointerId !== a.id) return;
      if (busy()) { a = null; return; }
      if (a.y - e.clientY > 36 && Math.abs(e.clientX - a.x) < 60) { a = null; this.setSheet(true); }
    }, true);
    top.addEventListener('pointerup', e => {
      if (!a || e.pointerId !== a.id) return;
      const ok = !busy() && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 14 && performance.now() - a.t < 600; a = null;
      if (ok) this.setSheet(true);
    }, true);
    top.addEventListener('pointercancel', () => { a = null; }, true);
    // a sideways swipe on the grass (never one that starts on a person, never zoomed in) or on the address sign: next / last house
    let sx = null;
    const swipeEnd = (e, from) => { if (!sx || e.pointerId !== sx.id || sx.from !== from) return; const dx = e.clientX - sx.x, dy = e.clientY - sx.y, dt = performance.now() - sx.t; sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 45 && dt < 600 && !busy() && !this.atHome && this.screen === 'house' && this.cycleList().length > 1) this.cycleHouse(dx < 0 ? 1 : -1); };
    top.addEventListener('pointerdown', e => {
      sx = null; if (this.atHome || busy() || !this.house || this.house.isClose()) return;
      const c = this.house.v.c.getBoundingClientRect(), [wx, wy] = this.house.v.sw(e.clientX - c.left, e.clientY - c.top);
      if (this.house.v.o.liftable && this.house.v.o.liftable(wx, wy)) return;
      sx = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, from: 'top' };
    }, true);
    top.addEventListener('pointerup', e => swipeEnd(e, 'top'), true);
    $('housePanel').addEventListener('pointerdown', e => { sx = null; if (e.target.closest && e.target.closest('.hp-head .sign')) sx = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, from: 'sign' }; });
    $('housePanel').addEventListener('pointerup', e => swipeEnd(e, 'sign'));
    // Clover's high five: while somebody holds a hand up for you, a button over that hand fades and lets the tap through
    // (the phone, < Map, Zoom, the arrow). Checked after every drawing of the house; nothing in houseview changes.
    if (this.house && !this.house._fiveHook) { const H = this.house, d0 = H.draw.bind(H); H._fiveHook = true; H.draw = (...a) => { const r = d0(...a); try { this.fiveYield(); } catch (e) {} return r; }; }
    // Zoom is a small square + / -: houseview writes "Zoom in +" or "Whole house" on it; we only read which
    const zb = $('houseZoom'); if (zb && typeof MutationObserver !== 'undefined') { const upd = () => zb.classList.toggle('zout', /whole/i.test(zb.textContent)); new MutationObserver(upd).observe(zb, { childList: true, characterData: true, subtree: true }); upd(); }
    // decorating has its own panel: the menu steps aside while it's open
    const dec = this.decor;
    if (dec) { for (const m of ['open', 'close']) { const f = dec[m]; if (f) dec[m] = (...x) => { if (m === 'open') this.setSheet(false, { quiet: true }); const r1 = f.apply(dec, x); this.sheetLayout(); return r1; }; } }
    return r;
  };
}

// ================================================================ step 3: clouds between the map and a house (and home)
function installClouds(UI) {
  const P = UI.prototype;
  P.cloudTint = function () { const h = G.hour(); return G.isNight() || h >= 20 ? 'night' : h >= 17 ? 'evening' : 'day'; };
  // the clouds' own sound (Pepper's cloud_whoosh, assets/sfx): once, softly, as they roll in. Never two at once (sounds.js keeps it to one
  // at a time, however long the file is); the sound switch covers it; Reduce motion has a plain fade, not clouds, so no whoosh
  SND.need(['cloud_whoosh']);
  P.cloudTo = function (swap, ready) { if (CL.playing()) { swap(); return; } if (!uk.still()) uk.sfx('cloud_whoosh', { vol: .6 }); return CL.play(swap, { tint: this.cloudTint(), ready }); };
  const houseReady = function () { return () => !!(this.house && this.house.plan); };
  // into a house from anywhere that isn't already that house
  const openHouse = P.openHouse;
  P.openHouse = function (id) {
    const a = arguments;
    if (this.screen === 'house' && !this.atHome && this.houseId === id) return openHouse.apply(this, a);
    if (CL.playing()) return openHouse.apply(this, a);
    return void this.cloudTo(() => openHouse.apply(this, a), houseReady.call(this));
  };
  const enterHome = P.enterHome;
  P.enterHome = function () { const a = arguments; if (CL.playing()) return enterHome.apply(this, a); return void this.cloudTo(() => enterHome.apply(this, a), houseReady.call(this)); };
  // back out to the map: < Map, and walking out of your own door
  const leaveHome = P.leaveHome;
  P.leaveHome = function () { this._cloudMap = true; return leaveHome.apply(this, arguments); };
  const setScreen = P.setScreen;
  P.setScreen = function (s) {
    if (s === 'map' && this.screen === 'house' && this._cloudMap && !CL.playing()) { this._cloudMap = false; const a = arguments; return void this.cloudTo(() => setScreen.apply(this, a)); }
    if (s !== 'house') this._cloudMap = false;
    return setScreen.apply(this, arguments);
  };
  const attach = P.attach; P.attach = function () {
    const r = attach.apply(this, arguments);
    const hb = $('houseBack'), old = hb.onclick;
    hb.onclick = e => { if (!this.atHome) this._cloudMap = true; return old && old.call(hb, e); };
    return r;
  };
}

// ================================================================ hints (the opening): a small note that never blocks anything and
// goes away by itself once it's done; and a glow around one house on the map
function installHints(UI) {
  const P = UI.prototype;
  // where: 'top' (under the top row), 'arrow' (just over the house arrow), 'houses' (over My Houses)
  P.hint = function (text, where = 'top') {
    let h = $('opHint');
    if (!text) { if (h) { h.classList.remove('on'); h.dataset.t = ''; } return; }
    if (!h) { h = document.createElement('div'); h.id = 'opHint'; h.setAttribute('role', 'status'); $('stage').appendChild(h); }
    if (h.dataset.t === text && h.dataset.w === where && h.classList.contains('on')) return;
    h.dataset.t = text; h.dataset.w = where; h.className = 'ophint at-' + where; h.textContent = text;
    void h.offsetWidth; h.classList.add('on');
  };
  P.lotGlow = function (id) {
    this._lotGlow = id || null;
    let g = $('lotGlow');
    if (!id) { if (g) g.classList.add('hidden'); return; }
    if (!g) { g = document.createElement('div'); g.id = 'lotGlow'; $('mapwrap').appendChild(g); }
    g.classList.remove('hidden');
    if (this._lgLoop) return;
    const step = () => {
      if (!this._lotGlow) { this._lgLoop = false; return; }
      const l = G.lot(this._lotGlow), v = this.map && this.map.v;
      if (l && v) { const x = (l.x - v.cx) * v.z + v.W / 2, y = (l.y - v.cy) * v.z + v.H / 2; Object.assign(g.style, { left: Math.round(x - 6) + 'px', top: Math.round(y - 6) + 'px', width: Math.round(l.w * v.z + 12) + 'px', height: Math.round(l.h * v.z + 12) + 'px' }); }
      this._lgLoop = true; (this.test ? f => setTimeout(f, 50) : requestAnimationFrame)(step);
    };
    step();
  };
  // every screen change, menu, or sheet: let the story say where its hints go (fix/opening.js sets onBeat)
  const setScreen = P.setScreen; P.setScreen = function () { const r = setScreen.apply(this, arguments); try { this.onBeat && this.onBeat('screen'); } catch (e) { console.error(e); } return r; };
  const setSheet = P.setSheet; P.setSheet = function () { const r = setSheet.apply(this, arguments); try { this.onBeat && this.onBeat('sheet'); } catch (e) { console.error(e); } return r; };
}
