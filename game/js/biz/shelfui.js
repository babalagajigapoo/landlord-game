// The two shelves you pick at Baek's: what's on them, what people have been asking for, and choosing the next case. The rules are in shelf.js
import { S } from '../game.js';
import * as G from '../game.js';
import * as F from '../folk.js';
import * as uk from '../uikit.js';
import * as OWN from './own.js';
import * as SH from './shelf.js';
import { seedOf, dice } from './sim.js';

export function installShelf(P, { $, esc, fill, money }) {
  const name = (R, k) => (SH.thing(R, k) || {}).name || '';
  // somebody who'd say so: one of your own grown-up tenants, never anybody real
  const asker = R => { const L = Object.keys(S.tenants || {}).filter(t => S.tenants[t].house && G.owned(S.tenants[t].house) && OWN.mayWork(R, t)).sort(); return L.length ? OWN.firstName(L[Math.floor(dice(seedOf('ask' + S.day))() * L.length)]) : null; };
  const askedText = (R, M) => { const a = SH.asked(R, S.day - 1), who = a && asker(R); if (!a || !who) return ''; return fill(a.n > 2 ? M.shelf_asked : M.shelf_asked1, { name: who, n: a.n - 1, what: name(R, a.k) }); };
  const paint = (el, view) => el.querySelectorAll('[data-icon]').forEach(e => { const A = view.o.art, r = A && (A.frames['icon_' + e.dataset.icon] || A.frames[e.dataset.icon]); if (!r) return; const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(A.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); c.style.width = r[2] * 3 + 'px'; c.style.height = r[3] * 3 + 'px'; e.appendChild(c); });
  const icon = (R, k) => `<span class="bzicon"${k ? ` data-icon="${esc((SH.thing(R, k) || {}).icon || k)}"` : ''}></span>`;
  const left = (b, s, q) => Math.max(0, ((b.sim.slots || {})[s] || {}).k === q.k ? b.sim.slots[s].n : q.n);

  P.shelfHtml = function (b) {
    const { R, menu: M } = b.Z; if (!SH.hasShelf(R)) return ''; const own = OWN.owns(R.id) && OWN.rec(R.id);
    if (!own) { const L = Object.values(b.sim.slots || {}).filter(q => q.k && q.n > 0).map(q => name(R, q.k)); return L.length ? `<div class="bizrow"><span class="sub">${esc(M.shelf_now)}</span><b>${esc(L.join(', '))}</b></div>` : ''; }
    const y = (own.log || []).slice(-1)[0], sold = y && y.sold && Object.keys(y.sold).length ? Object.entries(y.sold).map(([k, n]) => n + ' ' + name(R, k)).join(', ') : '', ask = askedText(R, M), put = own.put && own.put.day === S.day ? own.put : {};
    const slot = s => {
      const q = SH.here(own, s), k = (own.coming || {})[s], d = q ? SH.daysLeft(R, q, S.day) : 0, n = q ? left(b, s, q) : 0;
      const a = q ? fill(M.shelf_left, { n, what: name(R, q.k) }) + ', ' + (d > 1 ? fill(M.shelf_days, { n: d }) : M.shelf_day1) : put[s] === 'bad' ? M.shelf_bad : put[s] === 'back' ? M.shelf_back : put[s] === 'gone' ? M.shelf_gone : M.shelf_none;
      return `<button class="bzrow" data-slot="${s}">${icon(R, q ? q.k : k)}<span class="grow"><span class="name">${esc(M['shelf_' + s])}</span><span class="sub">${esc(a)}${k ? '<br>' + esc(fill(M.shelf_in, { what: name(R, k) })) : ''}</span></span><span class="bzpay">&#9654;</span></button>`;
    };
    return `<div class="bzshelf"><h3>${esc(M.shelf_h)}</h3>${ask ? `<div class="sub">${esc(ask)}</div>` : ''}${SH.slotsOf(R).map(slot).join('')}<div class="bzrow off"><span class="bzicon" data-icon="blue_mug"></span><span class="grow"><span class="name">${esc(M.shelf_mugs)}</span><span class="sub">${esc(M.shelf_mugs_v)}</span></span></div>${sold ? `<div class="sub">${esc(fill(M.shelf_sold, { list: sold }))}</div>` : ''}</div>`;
  };
  P.shelfTaps = function (b) {
    const el = $('bizPanel'); if (!SH.hasShelf(b.Z.R)) return; paint(el, b.view);
    el.querySelectorAll('[data-slot]').forEach(e => e.onclick = () => { uk.sfx('flip', { vol: .5 }); this.bizPicking = e.dataset.slot; $('bizwrap').classList.add('hiring'); this.renderBiz(); this.bizLayout(); });
  };
  // choosing: one tap orders it. You can take it back, for all of the money, until the morning
  P.closePick = function () { this.bizPicking = null; $('bizwrap').classList.remove('hiring'); this.renderBiz(); this.bizLayout(); };
  P.renderPick = function () {
    const b = this.biz, { R, menu: M } = b.Z, s = this.bizPicking, own = OWN.rec(R.id), el = $('bizPanel'), q = SH.here(own, s), k = (own.coming || {})[s], ask = askedText(R, M), o = el.querySelector('.bzlist'), top = o ? o.scrollTop : 0;
    const other = x => SH.slotsOf(R).some(z => z !== s && ((SH.here(own, z) || {}).k === x || (own.coming || {})[z] === x)), T = R.own.shelf.things, was = k ? SH.caseCost(R, k) : 0;
    const row = x => { const t = T[x], c = SH.caseCost(R, x), no = other(x), sub = no ? M.shelf_other : SH.plenty(R, own, x) ? M.shelf_plenty : fill(M.shelf_case, { n: t.case, price: money(t.price) }) + (t.fresh ? '. ' + M.shelf_fresh : ''); return `<button class="bzrow${x === k ? ' on' : ''}" data-buy="${x}" ${no || x === k || S.cash + was < c ? 'disabled' : ''}>${icon(R, x)}<span class="grow"><span class="name">${esc(t.name[0].toUpperCase() + t.name.slice(1))}</span><span class="sub">${esc(sub)}</span></span><span class="bzpay">${money(c)}</span></button>`; };
    const back = q ? SH.backFor(R, q) : 0;
    el.innerHTML = `<div class="bzhead"><button class="btn small gray" id="bzBack">${esc(M.to_list)}</button><h2>${esc(M['shelf_' + s])}</h2></div><div class="sub">${esc(M.shelf_sub)}</div><div class="sub bzask">${esc(fill(M.shelf_today, { weather: M['w_' + G.weatherToday()] || G.weatherToday(), season: M['s_' + G.seasonNow()] || G.seasonNow() }))}${ask ? ' ' + esc(ask) : ''}</div>
      ${k ? `<button class="btn gray wide" id="bzCancel">${esc(fill(M.shelf_cancel, { what: name(R, k) }))}</button>` : ''}<div class="bzlist bztall">${Object.keys(T).map(row).join('')}${q ? `<button class="btn gray wide" id="bzDown">${esc(back ? fill(M.shelf_down, { cost: money(back) }) : M.shelf_down0)}</button>` : ''}</div>`;
    paint(el, b.view); el.querySelector('.bzlist').scrollTop = top; const done = () => { G.save(); if (this.refresh) this.refresh(); this.renderBiz(); };
    $('bzBack').onclick = () => { uk.sfx('tick', { vol: .5 }); this.closePick(); };
    el.querySelectorAll('[data-buy]').forEach(e => e.onclick = () => { const r = SH.order(R, own, s, e.dataset.buy); if (!r.ok) return uk.sfx('nope'); uk.sfx('coin'); G.save(); if (this.refresh) this.refresh(); this.closePick(); });
    if ($('bzCancel')) $('bzCancel').onclick = () => { SH.cancel(R, own, s); uk.sfx('tick', { vol: .5 }); done(); };
    if ($('bzDown')) $('bzDown').onclick = () => { SH.takeDown(R, own, s); if (b.sim.slots) b.sim.slots[s] = { k: null, n: 0, p: 0, sold: 0 }; uk.sfx('set_down', { vol: .4 }); done(); };
  };
}
