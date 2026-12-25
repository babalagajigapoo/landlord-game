// The standing jobs in the laundromat's menu: who's asking, what they bring, what they pay, and one button each. The rules are in deals.js
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as OWN from './own.js';
import * as DL from './deals.js';

export function installDeals(P, { $, esc, fill, money }) {
  const big = s => s[0].toUpperCase() + s.slice(1);
  P.dealsHtml = function (b) {
    const { R, menu: M } = b.Z; if (!DL.hasDeals(R) || !OWN.owns(R.id)) return ''; const own = OWN.rec(R.id), d = S.day, y = (own.log || []).slice(-1)[0], full = DL.signed(R, own, d).length >= R.own.deals.most;
    const row = k => {
      const t = DL.kind(R, k), q = DL.job(own, k), live = q && !(q.off < d), yet = live && q.from > d, n = DL.brings(R, k, d), left = live ? DL.daysLeft(R, q, d) : 0, was = live && !yet && y && y.jobs && y.day === d - 1 && q.from < d;
      const what = big(t.what) + '. ' + fill(M.deal_pay, { pay: money(t.pays) }) + ', ' + fill(live && !yet ? (n ? M.deal_loads : M.deal_none) : M['deal_' + k] || M.deal_any, { n: live && !yet ? n : t.loads.any }) + '.';
      const how = !live ? '' : yet ? M.deal_new : q.off != null ? (left > 1 ? fill(M.deal_off, { n: left }) : M.deal_off1) : left > 1 ? fill(M.deal_on, { n: left }) : M.deal_on1;
      const did = was ? (y.jobs[k] ? fill(M.deal_did, { done: y.jobs[k][0], n: y.jobs[k][1], money: money(y.jobs[k][2]) }) : M.deal_did0) : '';
      const btn = !live ? [full ? '' : 'yes', M.deal_yes, 'green'] : yet ? ['no', M.deal_never, 'gray'] : q.off != null ? ['yes', M.deal_keep, 'green'] : ['no', M.deal_stop, 'gray'];
      return `<div class="bzrow bzdeal${live ? ' on' : ''}"><span class="bzicon" data-icon="${esc(t.icon)}"></span><span class="grow"><span class="name">${esc(big(t.name))}</span><span class="sub">${esc(what)}</span>${how ? `<span class="sub">${esc(how)}</span>` : ''}${did ? `<span class="sub">${esc(did)}</span>` : ''}</span><button class="btn small ${btn[2]}" data-deal="${k}" data-do="${btn[0]}" ${btn[0] ? '' : 'disabled'}>${esc(btn[1])}</button></div>`;
    };
    return `<div class="bzshelf bzdeals"><h3>${esc(M.deals_h)}</h3><div class="sub">${esc(M.deals_sub)}</div>${DL.kinds(R).map(row).join('')}${full ? `<div class="sub">${esc(M.deal_full)}</div>` : ''}</div>`;
  };
  P.dealsTaps = function (b) {
    const R = b.Z.R, el = $('bizPanel').querySelector('.bzdeals'); if (!el) return;
    el.querySelectorAll('[data-icon]').forEach(e => { const A = b.view.o.art, r = A && A.frames[e.dataset.icon]; if (!r) return; const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(A.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); c.style.width = r[2] * 3 + 'px'; c.style.height = r[3] * 3 + 'px'; e.appendChild(c); });
    el.querySelectorAll('[data-deal]').forEach(e => e.onclick = () => { const own = OWN.rec(R.id), k = e.dataset.deal, ok = e.dataset.do === 'yes' ? DL.sign(R, own, k).ok : DL.stop(R, own, k); if (!ok) return uk.sfx('nope'); uk.sfx(e.dataset.do === 'yes' ? 'stamp' : 'tick', { vol: .5 }); G.save(); const t = $('bizPanel').scrollTop; this.renderBiz(); $('bizPanel').scrollTop = t; });
  };
}
