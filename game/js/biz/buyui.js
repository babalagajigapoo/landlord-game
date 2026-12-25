// Buying a business, and the Business menu (Kip 2026-12-23). The rules are in own.js (buyGate, buy); the words are the owner's own, in <id>_lines.txt and <id>.json own.buy.
// In the business's menu: "For sale" with the owner's words while your houses don't bring in enough, then "Hold to buy", like a house.
// The first time you come in after buying it, the owner says their [<who>_walkin] line, and the one after it on your next visit. (The car wash has no owner to meet:
// own.buy.walkin names the crew who say one each instead, from [<their id>_walkin], else [<their voice>_walkin]. The dance club's are in club_menu.txt.)
// The Business button at the bottom shows once you own one; its menu lists them, and a tap takes you in ("Hire" on a row with an empty shift goes straight to hiring).
// Once it's yours, a shift nobody works says so at the top of the menu, with the hire button. The owner's text thread gets "Go to <place>", like "Go to house".
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as OWN from './own.js';
import * as TOWN from './town.js';
import { W } from '../words.js';
import * as HD from '../hoods.js';

// the same few days in the same game (like own.js showsUp)
const dice = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

// the walk-in lines in order: the owner's [<from>_walkin], or one each from the crew own.buy.walkin names ([<their voice>_walkin], first line)
const walkins = (R, b) => { const B = (R.own || {}).buy || {}, say = b.Z.say || {}; if (!B.walkin) return say[B.from + '_walkin'] || []; return B.walkin.map(id => (say[id + '_walkin'] || say[(((R.crew || []).find(c => c.id === id) || {}).voice || id) + '_walkin'] || [])[0]).filter(Boolean); };
export function installBuy(P, { $, esc, fill, money }) {
  P.buyHtml = function (b) {
    const { R, menu: M } = b.Z; if (OWN.owns(R.id)) return this.darkHtml(b); const g = OWN.buyGate(R.id); if (!g.on) return '';
    const why = g.open ? '' : `${M.buy_notyet ? `<div class="sub bzquote">${esc(fill(M.buy_notyet, { rent: money(g.need) }))}</div>` : ''}<div class="sub">${esc(g.line)}</div>`;
    const btn = !g.open ? '' : G.MONEY.stop() ? `<button class="btn green wide" id="bizBuyIt" disabled>${esc(G.MONEY.stop())}</button>` : g.poor ? `<button class="btn green wide" id="bizBuyIt" disabled>Need ${money(g.price - S.cash)} more</button>`
      : `<button class="btn green wide holdbtn" id="bizBuyIt"><span class="ringhost">${uk.icon('coin', 1)}</span><span>Hold to buy · ${money(g.price)}</span><span class="fillbar"></span></button>`;
    return `<div class="bizshift bzbuy"><div class="bizrow"><b>${esc(W.bizForSale)}</b><b>${money(g.price)}</b></div>${why}${btn}</div>`;
  };
  // the shifts nobody works (none for the dance club: its people came with it)
  const dark = id => { const R = OWN.rules(id), o = R && R.own || {}; if (!OWN.owns(id) || o.fixed) return []; const st = OWN.staff(id); return OWN.shiftsOf(R).filter(k => !o.shifts[k].needs && !st.some(w => w.when === k)); };      // (nights are up to you: no nagging)
  P.darkHtml = function (b) {
    const { R, menu: M } = b.Z, d = dark(R.id); if (!d.length) return '';
    return `<div class="bizshift bzdark">${d.map(k => `<div class="sub">${esc(W.bizDark(OWN.shift(R, k).name))}</div>`).join('')}<button class="btn blue wide" id="bizHireDark">${esc(M.hire)}</button></div>`;
  };
  P.buyTaps = function (b) {
    if ($('bizHireDark')) $('bizHireDark').onclick = () => { uk.sfx('flip', { vol: .5 }); this.openHire(); };
    const bb = $('bizBuyIt'); if (!bb || bb.disabled) return;
    uk.hold(bb, 750, () => this.bizBuyNow(b), { ringAt: bb.querySelector('.ringhost'), onTap: () => { uk.bump(bb, 'wig'); uk.sfx('nope'); this.toast(W.holdToBuy); } });
  };
  P.bizBuyNow = function (b) {
    const R = b.Z.R; if (!OWN.buy(R.id)) { uk.sfx('nope'); return this.renderBiz(); }
    uk.sfx('sold'); uk.buzz([30, 40, 60]); if (b.sim) b.sim.o.owned = true; G.save();
    const box = $('bizTop'), s = uk.stamp(box, 'SOLD'); setTimeout(() => { s.style.transition = 'opacity .4s'; s.style.opacity = '0'; setTimeout(() => s.remove(), 450); }, uk.still() ? 1200 : 1800);
    if (this.fx) uk.confetti(this.fx, { n: 26, at: [this.app.clientWidth / 2, box.getBoundingClientRect().bottom - this.app.getBoundingClientRect().top - 40], colors: ['#d8332c', '#f5c542', '#ffffff', '#4fb35a'] });
    this.toast(W.bought(R.name), 'good', 'env'); this.setBizSheet(false); this.bizTeam(TOWN.today(R)); this.renderBiz(); if (this.renderTop) this.renderTop();
    setTimeout(() => this.bizWalkin(b), uk.still() ? 300 : 1400);
    setTimeout(() => { if (this.biz === b && this.screen === 'biz' && !this.bizOpen && dark(R.id).length) this.setBizSheet(true); }, uk.still() ? 600 : 2000);   // evenings are dark: say so, with the fix
  };
  // the owner's line when you walk in: the first after you bought it, then the next one on another day. Tries for a few seconds (they may be talking, or not on yet)
  P.bizWalkin = function (b, n = 0) {
    const R = b && b.Z.R, B = R && (R.own || {}).buy, o = R && OWN.rec(R.id); if (!B || !(B.from || B.walkin) || !o || !o.bought || this.biz !== b || this.screen !== 'biz') return;
    const w = o.walkin || (o.walkin = { n: 0, day: -1 }), L = walkins(R, b); if (w.n >= L.length || w.day === S.day) return;
    const by = B.walkin ? B.walkin[w.n] : B.from, C = B.cust && B.cust.id === by, p = C ? (this.bizCust(b, true), b.sim.cust.find(c => c.id === by && !c.out && !c.turned && (c.seat2 || c.st === 'stand' && b.sim.queue.includes(c) && b.sim.queue.indexOf(c) < (b.sim.B.line_inside || 7)))) : b.sim.staff.find(q => q.id === by && !q.desk), k = '_walkin' + w.n; b.sim.lines[k] = [L[w.n]];
    if (p && b.sim.say(p, k, { now: true })) { w.n++; w.day = S.day; G.save(); return; }
    if (n < (C ? 40 : 6)) setTimeout(() => this.bizWalkin(b, n + 1), 1500);      // (a customer has to come in off the street and be inside first: in the line indoors, or sat down)
  };
  P.goBiz = function (id, after) {
    const R = OWN.rules(id), lot = R && R.lot && G.lot(R.lot); if (!R) return; this.bizAfter = after || null;
    const go = () => this.openBiz(id, lot || undefined); if (lot && this.travel && HD.hoodOf(R.lot) !== HD.current() && HD.isOpen(HD.hoodOf(R.lot))) return this.travel(HD.hoodOf(R.lot), ok => { if (ok) go(); else this.bizAfter = null; }); go();
  };
  // the old owner as a customer (own.buy.cust: Hal, retired): in he comes while his walk-in lines are still to say, then about one day in every, once after days have gone by. Once a day
  P.bizCust = function (b, sure) {
    const R = b && b.Z.R, B = R && (R.own || {}).buy, c = B && B.cust, o = R && OWN.rec(R.id); if (!c || !o || !o.bought || !b.sim || !b.sim.open || b.sim.known(c.id) || o.custDay === S.day) return false;
    const w = o.walkin || {}, L = walkins(R, b), due = (w.n || 0) < L.length && w.day !== S.day, h = dice(c.id + '|' + S.day + '|' + (S.seed || 1));
    if (!sure && !due && !(S.day - o.bought >= (c.after || 7) && h < 1 / (c.every || 4))) return false;
    const p = b.sim.arrive({ id: c.id, name: c.name, voice: c.voice || c.id, hush: false, regular: true, seat: true }); if (!p) return false; p.sits = true; o.custDay = S.day; G.save(); return true;
  };
  // coming in: the walk-in line, and the first time it's for sale the menu opens by itself so you see it
  const startBiz = P.startBiz; P.startBiz = function (id) {
    const r = startBiz.apply(this, arguments), b = this.biz, after = this.bizAfter; this.bizAfter = null; if (!b) return r;
    if (after) setTimeout(() => { if (this.biz !== b || this.screen !== 'biz') return; if (!this.bizOpen) this.setBizSheet(true); if (after === 'hire' && OWN.owns(id)) this.openHire(); }, 500);
    if (b.sim) b.sim.o.owned = OWN.owns(id);
    if (OWN.rec(id) && OWN.rec(id).bought) { setTimeout(() => this.bizWalkin(b), 900); setTimeout(() => this.bizCust(b), 2500 + Math.random() * 9000); }
    else if (!after && OWN.buyGate(id).on && !(S.bizSeen || {})[id]) { (S.bizSeen = S.bizSeen || {})[id] = S.day; G.save(); setTimeout(() => { if (this.biz === b && this.screen === 'biz' && !this.bizOpen) this.setBizSheet(true); }, 700); }
    return r;
  };
  // the Business button: there once you own one, or one has come up for sale
  const renderTop = P.renderTop; P.renderTop = function () {
    const r = renderTop.apply(this, arguments), t = document.querySelector('#bottombar [data-tab="business"]') || document.querySelector('[data-tab="business"]');
    if (t) t.classList.toggle('hidden', !OWN.LIST.some(OWN.owns) && !OWN.forSale().length); return r;
  };
  P.renderBusiness = function () {
    const ids = OWN.LIST.filter(OWN.owns);
    const rows = ids.map(id => {
      const R = OWN.rules(id), o = OWN.rec(id), sh = (R.own || {}).shifts || {}, st = OWN.staff(id), last = (o.log || [])[o.log ? o.log.length - 1 : 0];
      const who = OWN.shiftsOf(R).map(k => W.bizWho(sh[k].name, st.filter(w => w.when === k).map(w => OWN.firstName(w.id)).join(', ') || W.bizNobody)).join(' · ');
      const y = OWN.shutToday(id) ? W.bizShut : last ? (last.net < 0 ? W.bizYestDown(money(-last.net)) : W.bizYest(money(last.net))) : '';
      return `<div class="lrow hrow" data-biz="${id}"><div class="grow"><div class="name">${esc(R.name)}</div><div class="sub">${esc(who)}</div>${y ? `<div class="sub">${esc(y)}</div>` : ''}</div>${dark(id).length ? `<button class="btn white small" data-bizhire="${id}">${esc(W.bizHireRow)}</button>` : ''}<span class="go">&#9654;</span></div>`;
    }).join('');
    // the ones you don't have yet, the ones you can buy now first
    const up = OWN.forSale().map(id => ({ id, g: OWN.buyGate(id) })).sort((a, b) => b.g.open - a.g.open).map(({ id, g }) => `<div class="lrow hrow" data-biz="${id}" data-bizup="1"><div class="grow"><div class="name">${esc(OWN.rules(id).name)}</div>${g.line ? `<div class="sub">${esc(g.line)}</div>` : ''}<span class="price">${money(g.price)}</span></div><span class="go">&#9654;</span></div>`).join('');
    const sc = this.putObj(`<div class="obj clipb myhouses mybiz"><div class="sheet"><div class="scroll">${rows}${up ? `<div class="hoodhead">${esc(W.bizForSale)}</div>${up}` : ''}</div></div></div>`);
    $('listPanel').querySelectorAll('[data-biz]').forEach(r => r.onclick = () => { uk.bump(r); uk.sfx('tick', { vol: .5 }); this.goBiz(r.dataset.biz, r.dataset.bizup ? 'sheet' : null); });
    $('listPanel').querySelectorAll('[data-bizhire]').forEach(h => h.onclick = e => { e.stopPropagation(); uk.bump(h); uk.sfx('flip', { vol: .5 }); this.goBiz(h.dataset.bizhire, 'hire'); });
    return sc;
  };
  // the business whose owner this is, while it's on offer or yours (and has a place on the map)
  P.threadBiz = function (who) { return OWN.LIST.find(id => { const R = OWN.rules(id), B = R && (R.own || {}).buy; return B && B.from === who && R.lot && (OWN.owns(id) || OWN.buyGate(id).on); }) || null; };
  const renderThread = P.renderThread; P.renderThread = function () {
    const r = renderThread.apply(this, arguments), who = this.thread, id = who && !$('thHouse') && this.threadBiz(who), head = id && document.querySelector('#listPanel .phone .head');
    if (head && !$('thBiz')) { const R = OWN.rules(id), bt = document.createElement('button'); bt.className = 'btn white small'; bt.id = 'thBiz'; bt.textContent = W.bizGo((R.own.buy || {}).short || R.name); bt.onclick = () => { uk.sfx('tick', { vol: .5 }); this.goBiz(id, 'sheet'); }; head.appendChild(bt); }
    return r;
  };
}
