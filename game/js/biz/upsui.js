// A business's Upgrades page (the same one for all of them: whatever has own.ups in its file gets it) (what it is, what it does, the price, a Buy button) and the menu board you tap dishes onto. The rules are in ups.js,
// the words in data/biz/<id>_lines.txt [menu]
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as OWN from './own.js';
import * as UP from './ups.js';
import * as TOWN from './town.js';
import { hung } from './uptalk.js';

export function installUps(P, { $, esc, fill, money }) {
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '', nameOf = (R, d) => ((R.goods || {})[d] || UP.dish(R, d) || ((R.own.ups || {}).extras || {})[d] || {}).name || d;
  const mine = R => OWN.owns(R.id) && UP.hasUps(R) ? OWN.rec(R.id) : null;
  // ---- little pictures, drawn the same way the room draws them
  const canvas = (view, w, h, k, f) => { const c = document.createElement('canvas'), was = view.ctx; c.width = w; c.height = h; const x = view.ctx = c.getContext('2d'); try { f(x); } finally { view.ctx = was; } c.style.width = Math.round(w * k) + 'px'; c.style.height = Math.round(h * k) + 'px'; return c; };
  const plate = (view, R, d) => canvas(view, 16, 11, 3, () => UP.dish(R, d) && UP.dish(R, d).k !== 'sweet' ? view.dish(d, 7, 10) : view.treat(d, 7, 10));
  const pieceOf = (view, k) => {
    const own = (view.B.ups.things[k] || {}).pic, n = own || { waffle: 'waffle_done', pie: 'pie2_full', lamp: 'lamp2_on_0', long: 'long_griddle_hot_0', basket: 'fryer2_up_fries_1', mixer: 'mixer_idle', soup: 'soup_hot_0', juke: 'juke_play_1', sign: 'allnight_lit_0' }[k], A = view.fr(n), q = (view.B.ups.show || {})[k]; if (!A && !q) return document.createElement('canvas'); const [w, h] = A ? [A.frames[n][2], A.frames[n][3]] : [q.size[0] + 1, q.size[1] + 3], s = w > 44 ? 88 / w : Math.min(3, Math.floor(88 / w), own ? Math.max(1, Math.floor(84 / h)) : 3);
    return canvas(view, w, h, s, x => { if (A) return view.piece(n, 0, 0); x.translate(-q.at[0], -q.at[1]); view.up(k, k === 'pie' ? 'full' : k === 'long' ? 'hot' : k === 'basket' ? 'off' : 'on'); });
  };
  const paint = (el, view, R) => { el.querySelectorAll('[data-plate]').forEach(e => e.appendChild(plate(view, R, e.dataset.plate))); el.querySelectorAll('[data-piece]').forEach(e => e.appendChild(pieceOf(view, e.dataset.piece))); };

  // ---- in the diner's menu
  P.extraNames = function (b) { const own = mine(b.Z.R); return own && UP.any(own) ? UP.forView(b.Z.R, own).extras.map(k => nameOf(b.Z.R, k)) : []; };
  P.upsHtml = function (b) {
    const { R, menu: M } = b.Z, own = mine(R); if (!own) return ''; const n = UP.list(R).filter(k => UP.has(own, k)).length, all = UP.list(R).length, ask = UP.asked(R, own);
    return `<div class="bizshift bzups"><button class="btn blue wide" id="bizUps">${esc(M.ups)}</button>${n ? `<div class="sub">${esc(n < all ? fill(M.ups_n, { n, all }) : M.ups_all)}</div>` : ''}${UP.boardOpen(R, own) ? `${ask ? `<div class="sub bzask">${esc(fill(M.bd_asked, { what: nameOf(R, ask) }))}</div>` : ''}<button class="btn blue wide" id="bizBoard">${esc(M.bd_h)}</button>` : ''}</div>`;
  };
  P.upsTaps = function (b) { if (this.screen === 'biz') uk.SND.need(['chalk', 'light_on']); if ($('bizUps')) $('bizUps').onclick = () => { uk.sfx('flip', { vol: .5 }); this.openUps(); }; if ($('bizBoard')) $('bizBoard').onclick = () => { uk.sfx('flip', { vol: .5 }); this.openBoard(); }; };
  const page = (ui, on) => { $('bizwrap').classList.toggle('hiring', on); ui.renderBiz(); if (on) $('bizPanel').scrollTop = 0; ui.bizLayout(); };

  // ---------------------------------------------------------------- the Upgrades page
  P.openUps = function () { this.bizUps = { sure: null }; page(this, true); };
  P.renderUps = function () {
    const b = this.biz, { R, menu: M } = b.Z, own = OWN.rec(R.id), el = $('bizPanel'), Q = this.bizUps, old = el.querySelector('.bzlist'), top = old ? old.scrollTop : 0, L = UP.list(R), got = k => UP.has(own, k);
    const row = k => {
      const c = UP.cost(R, k), T = UP.thing(R, k), poor = S.cash < c, early = !got(k) && UP.early(R, own, k), sw = got(k) && T.own;
      const side = !got(k) ? `<button class="btn green bzbuyup" data-buy="${k}" ${poor ? 'disabled' : ''}>${Q.sure === k ? esc(M.up_anyway) : esc(M.up_buy)}<br>${money(c)}</button>` : sw ? `<button class="bzpick bzsw${UP.on(own, k) ? ' on' : ''}" data-flip="${k}">${esc(UP.on(own, k) ? M.up_on : M.up_off)}</button>` : `<span class="bzin">${esc(M.up_in)}</span>`;
      return `<div class="bzrow bzup${got(k) ? ' got' : ''}"><span class="bzicon bzpiece" data-piece="${k}"></span><span class="grow"><span class="name">${esc(M['up_' + k])}</span><span class="sub">${esc(M['up_' + k + '_v'])}</span>${early ? `<span class="sub bzearly">${esc(M.up_early)}</span>` : ''}</span>${side}</div>`;
    };
    el.innerHTML = `<div class="bzhead"><button class="btn small gray" id="bzBack">${esc(M.to_list)}</button><h2>${esc(M.ups)}</h2><span class="bzcash">${money(S.cash)}</span></div><div class="bzlist bztall">${L.filter(k => !got(k)).concat(L.filter(got)).map(row).join('')}</div>`;
    paint(el, b.view, R); el.querySelector('.bzlist').scrollTop = top;
    $('bzBack').onclick = () => { uk.sfx('tick', { vol: .5 }); this.bizUps = null; if (Q.fresh) { this.openBoard(Q.fresh); this.bizBoard.sign = Q.sign; return; } if (Q.sign) return signShift(this, b); page(this, false); };      // (something new with no room on the board, or the night shift: that comes when you're done here)
    el.querySelectorAll('[data-flip]').forEach(e => e.onclick = () => { if (!UP.flip(R, own, e.dataset.flip)) return; uk.sfx('light_switch', { vol: .5 }); G.save(); this.bizTeam(); this.renderUps(); });
    el.querySelectorAll('[data-buy]').forEach(e => e.onclick = () => { const k = e.dataset.buy; if (UP.early(R, own, k) && Q.sure !== k) { Q.sure = k; uk.sfx('tick', { vol: .5 }); return this.renderUps(); } this.buyUp(k); });
  };
  // bought: you stay on the list (it's marked as in, and the room behind has it from now on). A new dish with no room for it, or the night shift, comes up when you go back
  const signShift = (ui, b) => { if (ui.biz !== b) return; ui.openHire(); if (ui.bizHiring && OWN.freeFor(b.Z.R, ui.bizHiring.who || '').includes('night')) { ui.bizHiring.when = 'night'; ui.renderBiz(); } };
  P.buyUp = function (k) {
    const b = this.biz, { R, menu: M } = b.Z, own = OWN.rec(R.id), Q = this.bizUps, had = UP.known(R, own), r = UP.buy(R, own, k); if (!r) return uk.sfx('nope');
    uk.sfx('sold'); if (k === 'sign' || k === 'lamp') { uk.SND.need(['light_on']); uk.sfx('light_on', { vol: .8, delay: 1100, by: 'biz' }); } uk.buzz([30, 40, 60]); G.save(); if (this.refresh) this.refresh(); this.bizTeam(TOWN.today(R)); if (Q) Q.sure = null; this.bizUps = Q || { sure: null }; b.view.fresh = null;
    if (r === 'board') this.bizUps.fresh = (this.bizUps.fresh || []).concat(UP.known(R, own).filter(d => !had.includes(d))); else if (k === 'sign') this.bizUps.sign = true;
    this.renderBiz();
    if (this.fx && !uk.still()) uk.confetti(this.fx, { n: 16, at: [this.app.clientWidth / 2, this.app.clientHeight * .3], colors: ['#ffd23f', '#ffffff', '#7ad0ff'] });
    this.toast(fill(M.up_got, { what: M['up_' + k] }), 'good', 'coin');
  };

  // ---------------------------------------------------------------- the board: eight lines of chalk. Tap a dish and it's written up, tap a line and it's wiped off.
  // Each one shows its price and how many it sold yesterday, and nothing here says which are best. It goes up when you say so
  P.openBoard = function (fresh) { const b = this.biz, R = b.Z.R, own = OWN.rec(R.id), L = UP.board(R, own); while (L.length < UP.size(R)) L.push(null); this.bizUps = null; this.bizBoard = { L, was: L.slice(), hold: null, fresh: (fresh || []).filter(d => !L.includes(d)), chalk: {} }; page(this, true); };
  P.closeBoard = function () { const s = this.bizBoard && this.bizBoard.sign; this.bizBoard = null; if (s) return signShift(this, this.biz); page(this, false); };
  P.renderBoard = function () {
    const b = this.biz, { R, menu: M } = b.Z, own = OWN.rec(R.id), el = $('bizPanel'), Q = this.bizBoard, K = UP.known(R, own), y = ((own.log || []).slice(-1)[0] || {}).dishes, ask = UP.asked(R, own), old = el.querySelector('.bdtray'), top = old ? old.scrollTop : 0;
    const off = K.filter(d => !Q.L.includes(d)), empty = Q.L.filter(d => !d).length, meal = Q.L.some(d => d && UP.isMeal(R, d)), same = Q.L.every((d, i) => d === Q.was[i]);
    const sold = d => y && y[d] != null ? fill(M.bd_sold, { n: y[d] }) : y ? M.bd_notup : '', price = d => money(UP.dish(R, d).price);
    const line = (d, i) => d ? `<button class="bdline${Q.chalk.write === i ? ' wr' : ''}${Q.hold ? ' pick' : ''}" data-line="${i}"><span class="bdpic" data-plate="${d}"></span><span class="bdtx"><b>${esc(cap(nameOf(R, d)))}</b><small>${esc(sold(d))}</small></span><i>${price(d)}</i></button>` : `<div class="bdline none${Q.chalk.wipe === i ? ' wp' : ''}" data-line="${i}"></div>`;
    const card = d => `<button class="bdcard${Q.hold === d ? ' on' : ''}" data-dish="${d}"><span class="bdpic" data-plate="${d}"></span><span class="bdtx"><b>${esc(cap(nameOf(R, d)))}</b><small>${esc(Q.fresh.includes(d) ? M.bd_new : sold(d))}</small></span><i>${price(d)}</i></button>`;
    const say = Q.hold ? fill(M.bd_swap, { what: nameOf(R, Q.hold) }) : !meal ? M.bd_meal : empty ? fill(empty > 1 ? M.bd_room : M.bd_room1, { n: empty }) : M.bd_tap;
    el.innerHTML = `<div class="bzhead"><button class="btn small gray" id="bzBack">${esc(M.to_list)}</button><h2>${esc(M.bd_h)}</h2></div>
      <div class="bdboard">${Q.L.map(line).join('')}</div><div class="sub bdsay">${esc(say)}</div>${ask ? `<div class="sub bzask bdask"><span class="bdpic" data-plate="${ask}"></span>${esc(fill(M.bd_asked, { what: nameOf(R, ask) }))}</div>` : ''}
      <div class="bdtray">${off.map(card).join('')}</div>${y && y._ ? `<div class="sub bdnone">${esc(fill(y._ > 1 ? M.bd_coffee : M.bd_coffee1, { n: y._ }))}</div>` : ''}<div class="bzgo"><button class="btn green" id="bdUp" ${meal && !same ? '' : 'disabled'}>${esc(M.bd_go)}</button></div><div class="bzgap"></div>`;
    paint(el, b.view, R); el.querySelector('.bdtray').scrollTop = top; Q.chalk = {};
    $('bzBack').onclick = () => { uk.sfx('tick', { vol: .5 }); this.closeBoard(); };
    const write = (d, i, from) => {      // it goes across to its line, then gets chalked in
      const done = () => { if (this.bizBoard !== Q) return; Q.L[i] = d; Q.hold = null; Q.chalk = { write: i }; Q.busy = false; uk.sfx('chalk', { vol: .8 }); this.renderBoard(); }, to = el.querySelector(`[data-line="${i}"]`); if (!from || !to || uk.still() || this.test) return done();
      Q.busy = true; const a = from.getBoundingClientRect(), z = to.getBoundingClientRect(), pic = from.querySelector('canvas'), c = document.createElement('canvas'); c.width = pic.width; c.height = pic.height; c.getContext('2d').drawImage(pic, 0, 0); c.className = 'bdfly'; c.style.cssText = `left:${a.left + 6}px;top:${a.top + 8}px;width:${pic.style.width};height:${pic.style.height}`; document.body.appendChild(c); from.style.visibility = 'hidden';
      const go = c.animate([{ transform: 'none' }, { transform: `translate(${(z.left - a.left) / 2}px,${(z.top - a.top) / 2 - 26}px) rotate(-14deg) scale(1.25)`, offset: .5 }, { transform: `translate(${z.left - a.left}px,${z.top - a.top}px)` }], { duration: 260, easing: 'ease-in-out' }); let once = false; const end = () => { if (once) return; once = true; c.remove(); done(); }; go.onfinish = end; setTimeout(end, 420);
    };
    el.querySelectorAll('[data-dish]').forEach(e => e.onclick = () => {
      if (Q.busy) return; const d = e.dataset.dish, i = Q.L.indexOf(null); if (Q.hold === d) { Q.hold = null; uk.sfx('drop', { vol: .4 }); return this.renderBoard(); }
      if (i >= 0) return write(d, i, e); Q.hold = d; uk.sfx('pickup', { vol: .5 }); this.renderBoard();      // full: hold on to it, and say what comes off
    });
    el.querySelectorAll('button[data-line]').forEach(e => e.onclick = () => {
      if (Q.busy) return; const i = +e.dataset.line; if (Q.hold) return write(Q.hold, i, el.querySelector(`[data-dish="${Q.hold}"]`)); Q.L[i] = null; Q.chalk = { wipe: i }; uk.sfx('wipe_squeak', { vol: .4 }); this.renderBoard();
    });
    $('bdUp').onclick = () => { const was = UP.board(R, own); if (Q.busy || !UP.setBoard(R, own, Q.L)) return uk.sfx('nope'); hung(own, was, UP.board(R, own), S.day); uk.sfx('stamp', { vol: .6 }); uk.buzz(20); G.did('new_board', { biz: R.id }); G.save(); this.bizBoard = null; $('bizwrap').classList.remove('hiring'); this.setBizSheet(false); this.bizTeam(TOWN.today(R)); this.toast(M.bd_done, 'good'); };
  };
}
