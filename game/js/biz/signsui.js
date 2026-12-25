// "What's the weather going to do?" in the car wash's menu: the next three days, and what to put on the board. The rules are in signs.js
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as C from '../clock.js';
import * as OWN from './own.js';
import * as SG from './signs.js';

const ICON = { clear: 'sun', wind: 'sun', rain: 'rain', snow: 'rain', overcast: 'mixed', fog: 'mixed', pollen: 'pollen' }, STICKER = { rain: 'rain', sat: 'surge', pollen: 'pollen' };
export function installSigns(P, { $, esc }) {
  P.signsHtml = function (b) {
    const { R, menu: M } = b.Z; if (!SG.hasSigns(R) || !OWN.owns(R.id)) return ''; const own = OWN.rec(R.id), up = SG.now(own), nx = SG.next(own), K = R.own.signs.kinds;
    const days = SG.forecast(R).map(q => `<span class="bzday"><b>${esc(String(G.weekday(q.day)).slice(0, 3))}</b><i data-sg="forecast_${ICON[q.w] || 'mixed'}" data-x="3"></i><span class="sub">${esc(M['w_' + q.w] || '')}</span></span>`).join('');
    const row = k => {
      const id = k || 'none', on = nx === k, st = up === k && on ? M.sign_up : up === k ? M.sign_last : on ? M.sign_next : '';
      return `<div class="bzrow bzdeal${on ? ' on' : ''}">${k ? `<span class="bzicon bzwide" data-sg="menu_sticker_${STICKER[k]}" data-x="2"></span>` : ''}<span class="grow"><span class="name">${esc(M['sign_' + id])}</span>${st ? `<span class="sub bzst">${esc(st)}</span>` : ''}</span>${on ? '' : `<button class="btn small ${k ? 'green' : 'gray'}" data-sign="${id}">${esc(k ? M.sign_put : M.sign_down)}</button>`}<span class="sub bzwhat">${esc(M['sign_' + id + '_t'])}</span></div>`;
    };
    const L = [null, ...SG.kinds(R).filter(k => !K[k].season || k === up || k === nx || C.seasonOf(S.day + 1) === K[k].season)];
    return `<div class="bzshelf bzsigns"><h3>${esc(M.signs_h)}</h3><div class="bzdays">${days}</div><div class="sub">${esc(M.signs_sure)} ${esc(M.signs_dry)}</div><div class="sub">${esc(M.signs_sub)}</div>${L.map(row).join('')}</div>`;
  };
  P.signsTaps = function (b) {
    const R = b.Z.R, el = $('bizPanel').querySelector('.bzsigns'); if (!el) return; const A = b.view.o.art;
    el.querySelectorAll('[data-sg]').forEach(e => { const r = A && A.frames[e.dataset.sg], x = +e.dataset.x; if (!r) return; const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(A.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); c.style.width = r[2] * x + 'px'; c.style.height = r[3] * x + 'px'; e.appendChild(c); });
    el.querySelectorAll('[data-sign]').forEach(e => e.onclick = () => { const k = e.dataset.sign === 'none' ? null : e.dataset.sign; if (!SG.pick(R, OWN.rec(R.id), k)) return uk.sfx('nope'); uk.sfx(k ? 'stamp' : 'tick', { vol: .5 }); G.save(); const t = $('bizPanel').scrollTop; this.renderBiz(); $('bizPanel').scrollTop = t; });
  };
}
