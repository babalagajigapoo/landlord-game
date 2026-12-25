// Who works here, and hiring somebody: one screen in the menu behind the arrow. The rules are in own.js, the words in data/biz/<id>_lines.txt [menu]
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as OWN from './own.js';
import * as TOWN from './town.js';
import * as ME from '../me.js';
import * as UT from './uptalk.js';

export function installStaff(P, { $, esc, fill, money }) {
  const own = R => R.own || {}, starsHtml = s => { const n = OWN.stars(s); return `<span class="bzstars" aria-label="${n} of 5"><b>${'★'.repeat(n)}</b>${'★'.repeat(5 - n)}</span>`; };
  const shifts = R => OWN.shiftsOf(R), DAY = { mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays', sat: 'Saturdays', sun: 'Sundays' };

  // small faces. The ones who only live in this picture (Hal, Mags) are cut from it, the same size as everybody's
  P.bizFaces = function (el) {
    const A = this.biz.Z.art; el.querySelectorAll('[data-portrait]').forEach(s => { const id = s.dataset.portrait, r = A && !(S.tenants || {})[id] && A.frames[id + '_idle_0']; if (!r) { const l = !(S.tenants || {})[id] && ME.ready() && TOWN.dollOf(id); if (l) { const c = ME.lookPortrait(l, 40), w = document.createElement('span'); c.style.width = c.style.height = '36px'; w.className = 'face'; w.appendChild(c); s.replaceWith(w); } return; } const q = Array.isArray(r) ? r : [r.x, r.y, r.w, r.h];
      const c = document.createElement('canvas'), w = document.createElement('span'), x = c.getContext('2d'); c.width = c.height = 40; x.imageSmoothingEnabled = false; x.fillStyle = '#bfe0f2'; x.fillRect(0, 0, 40, 40); x.drawImage(A.img, q[0] + Math.round((q[2] - 14) / 2), q[1] + Math.max(0, q[3] - 17), 14, 14, -1, 1, 42, 42); c.style.width = c.style.height = '36px'; w.className = 'face'; w.appendChild(c); s.replaceWith(w); });
    this.faces(el, 40, 36);
  };
  // ---- the list in the menu: who's on in the mornings, who's on in the evenings. Tap somebody to change their job, hours or pay
  P.staffHtml = function (b) {
    const { R, menu: M } = b.Z; if (!OWN.owns(R.id)) return ''; if (own(R).fixed) return this.payHtml(b); const all = OWN.staff(R.id);
    return `<div class="bzstaff"><h3>${esc(M.staff)}</h3>` + shifts(R).map(k => `<div class="bzshift"><div class="sub">${esc(OWN.shift(R, k).name)}</div>` + (all.filter(w => w.when === k).map(w =>
      `<button class="bzrow" data-staff="${esc(w.id)}"><span data-portrait="${esc(w.id)}"></span><span class="grow"><span class="name">${esc(OWN.firstName(w.id))}</span><span class="sub">${esc(own(R).jobs[w.job].name)} ${starsHtml(w.skill)}${w.off ? ' ' + esc(fill(M.off_day, { day: DAY[w.off] })) : ''}</span></span><span class="bzpay">${money(w.pay)}</span></button>`).join('') || `<div class="sub bznone">${esc(M.none)}</div>`) + '</div>').join('') +
      `<button class="btn blue wide" id="bizHire">${esc(M.hire)}</button></div>`;
  };
  // yesterday's money, and anything that needs fixing
  P.moneyHtml = function (b, part) {
    const { R, menu: M } = b.Z, r = OWN.rec(R.id); if (!OWN.owns(R.id)) return ''; const y = (r.log || []).slice(-1)[0], row = (k, v, c) => `<div class="bizrow"><span class="sub">${esc(k)}</span><b class="${c || ''}">${esc(v)}</b></div>`;
    const shut = OWN.shutToday(R.id), need = shut && OWN.toOpen(R.id);
    if (part === 'now') return (shut ? `<div class="bizshift"><div class="sub">${esc(fill(M.shut_pay, { need: money(need) }))}</div><button class="btn green wide" id="bizReopen" ${S.cash >= need ? '' : 'disabled'}>${esc(M.reopen)}</button></div>` : '') +
      (r.broken || []).map(m => { const c = OWN.fixCost(R, m); return `<div class="bzfix"><span class="grow">${esc(fill(M.broke, { what: m }))}</span><button class="btn blue" data-fix="${esc(m)}" ${S.cash >= c ? '' : 'disabled'}>${esc(fill(M.fix, { cost: money(c) }))}</button></div>`; }).join('');
    return (y ? `<div class="bzmoney"><h3>${esc(M.yest)}</h3>${row(M.y_fed, fill(M.y_fed_v, { fed: y.fed, came: y.came }))}${y.night ? row(M.y_night, fill(M.y_night_v, { fed: y.night })) : ''}${row(M.y_took, money(y.took))}${y.shelf ? row(M.y_shelf, money(y.shelf)) : ''}${y.jobs ? row(M.y_deals, money(y.paid)) : ''}${y.mach ? row(M.y_mach, money(y.mach)) : ''}${y.free ? row(M.y_free, String(y.free)) : ''}${y.juke ? row(M.y_juke, money(y.juke)) : ''}${y.ups ? row(M.y_ups, money(y.ups)) : ''}${row(M.y_food, money(y.food + y.bills))}${y.fog ? row(M.y_fog, money(y.fog)) : ''}${row(M.y_wages, money(y.wages))}${row(M.y_net, (y.net < 0 ? '-' : '') + money(Math.abs(y.net)), y.net < 0 ? 'down' : 'up')}</div>` : `<div class="sub bznone">${esc(M.yest0)}</div>`);
  };
  P.staffTaps = function (b) {
    const el = $('bizPanel'), id = b.Z.R.id; if (!OWN.owns(id)) return; this.bizFaces(el);
    el.querySelectorAll('[data-fix]').forEach(e => e.onclick = () => { if (!OWN.fixIt(id, e.dataset.fix)) return uk.sfx('nope'); uk.sfx('stamp', { vol: .5 }); b.sim.fixed(e.dataset.fix); b.key = TOWN.today(b.Z.R).key; G.save(); this.renderBiz(); });
    if ($('bizReopen')) $('bizReopen').onclick = () => { if (!OWN.reopen(id)) return uk.sfx('nope'); uk.sfx('shop_bell', { vol: .5 }); G.save(); this.bizTeam(); this.renderBiz(); };
    if ($('bizHire')) $('bizHire').onclick = () => { uk.sfx('flip', { vol: .5 }); this.openHire(); };
    el.querySelectorAll('[data-staff]').forEach(e => e.onclick = () => { uk.sfx('flip', { vol: .5 }); this.openHire(e.dataset.staff); });
  };

  // ---- hiring: pick somebody, their job, when, and what you'll pay, all on one screen
  P.openHire = function (who) {
    const b = this.biz, R = b.Z.R, w = who && OWN.staff(R.id).find(q => q.id === who), jobs = Object.keys(own(R).jobs);
    const n = k => OWN.staff(R.id).filter(q => q.when === k).length, open = shifts(R).filter(k => OWN.roomOn(R.id, k)).sort((x, y) => n(x) - n(y));
    this.bizHiring = w ? { edit: who, who, job: w.job, when: w.when, pay: w.pay } : { who: null, job: OWN.staff(R.id).some(q => q.when === open[0] && q.job === jobs[0]) ? jobs[1] || jobs[0] : jobs[0], when: open[0] || shifts(R)[0], pay: null };
    $('bizwrap').classList.add('hiring'); $('bizwrap').classList.toggle('one', !!w); this.renderBiz(); $('bizPanel').scrollTop = 0; this.bizLayout();
  };
  P.closeHire = function () { this.bizHiring = null; $('bizwrap').classList.remove('hiring', 'one'); this.renderBiz(); this.bizLayout(); };
  P.renderHire = function () {
    const b = this.biz, H = this.bizHiring, { R, menu: M } = b.Z, el = $('bizPanel'), J = own(R).jobs, old = el.querySelector('.bzlist'), scroll = old ? old.scrollTop : 0;
    const can = x => x.free.some(k => OWN.roomOn(R.id, k)) ? 1 : 0;
    // best at this job first, and the ones who can't make it at the bottom
    const L = H.edit ? [] : OWN.canHire(R.id).map(x => Object.assign(x, { name: OWN.firstName(x.id), job: OWN.jobFor(R, x.id, H.job) })).map(x => Object.assign(x, { s: OWN.skillAt(R, x.id, x.job), ask: OWN.asks(R, x.id, x.job) })).sort((x, y) => can(y) - can(x) || (y.job === H.job) - (x.job === H.job) || y.s - x.s || (x.name < y.name ? -1 : 1));
    if (!H.edit && !L.some(x => x.id === H.who && can(x))) { const f = L.find(x => x.free.includes(H.when) && OWN.roomOn(R.id, H.when)) || L.find(can); H.who = f ? f.id : null; H.pay = null; } if (H.who) H.job = OWN.jobFor(R, H.who, H.job);
    const free = H.who ? OWN.freeFor(R, H.who).concat((S.tenants || {})[H.who] ? [] : shifts(R)) : []; if (H.who && !free.includes(H.when)) H.when = free[0] || H.when;
    const [lo, hi] = H.who ? OWN.payRange(R, H.who, H.job, H.when) : [0, 0]; if (H.who) H.pay = H.pay == null ? lo : Math.max(lo, Math.min(hi, H.pay));
    const name = H.who ? OWN.firstName(H.who) : '', room = H.who && OWN.roomOn(R.id, H.when, H.who), pick = (k, v, on, label, off) => `<button class="bzpick${on ? ' on' : ''}" data-${k}="${v}" ${off ? 'disabled' : ''}>${esc(label)}</button>`;
    const say = !H.who ? '' : !room ? fill(M.full, { when: OWN.shift(R, H.when).name, n: OWN.mostOn(R, H.when) }) : H.pay >= hi ? M.most : H.pay > lo ? fill(M.extra, { name, more: money(H.pay - lo) }) : fill(M.least, { name, least: money(lo) });
    el.innerHTML = `<div class="bzhead"><button class="btn small gray" id="bzBack">${esc(M.to_list)}</button><h2>${esc(H.edit ? fill(M.edit_h, { name }) : M.hire_h)}</h2>${H.edit ? `<span data-portrait="${esc(H.who)}"></span>` : ''}</div>
      ${H.edit ? '' : `<div class="bzlist">${L.map(x => { const open = x.free.filter(k => OWN.roomOn(R.id, k)), off = !open.length, only = !x.free.length ? M[x.why] || M.busy : off ? (x.free.length > 1 ? M.full_all : M['full_' + x.free[0]]) : x.free.length < 2 ? M['only_' + x.free[0]] : ((R.crew || []).find(w => w.id === x.id) || {}).shows ? M.shows || '' : ''; return `<button class="bzrow${x.id === H.who ? ' on' : ''}" data-who="${esc(x.id)}" ${off ? 'disabled' : ''}><span data-portrait="${esc(x.id)}"></span><span class="grow"><span class="name">${esc(x.name)}</span><span class="sub">${off ? '' : starsHtml(x.s) + ' '}${esc(only)}</span></span>${!off ? `<span class="bzpay">${money(x.ask)}</span>` : ''}</button>`; }).join('') || `<div class="sub bznone">${esc(M.list0)}</div>`}</div>`}
      ${H.who ? `<div class="bzform"><div class="bztwo"><div class="bzline"><span class="sub">${esc(M.job)}</span>${Object.keys(J).map(k => pick('job', k, k === H.job, J[k].name, OWN.jobFor(R, H.who, k) !== k)).join('')}</div>
      <div class="bzline"><span class="sub">${esc(M.when)}</span>${shifts(R).map(k => pick('when', k, k === H.when, OWN.shift(R, k).name, !free.includes(k))).join('')}</div></div>
      <div class="bzline"><span class="sub">${esc(M.pay)}</span><button class="bzstep" id="bzLess" aria-label="Less" ${H.pay <= lo ? 'disabled' : ''}>&minus;</button><b class="bzamt">${esc(fill(M.a_day, { pay: money(H.pay) }))}</b><button class="bzstep" id="bzMore" aria-label="More" ${H.pay >= hi ? 'disabled' : ''}>+</button></div>
      <div class="sub bzsay">${esc((OWN.shift(R, H.when) || {}).sleep && M.night_say && H.who ? fill(M.night_say, { name }) + ' ' : '')}${esc(M.night_kids && shifts(R).some(k => (OWN.shift(R, k) || {}).sleep) && OWN.kidsAt(H.who) ? fill(M.night_kids, { name }) + ' ' : '')}${esc(say)}</div>
      <div class="bzgo">${H.edit ? `<button class="btn red" id="bzGone">${esc(fill(H.sure ? M.let_go2 : M.let_go, { name }))}</button>` : ''}<button class="btn green" id="bzGo" ${room ? '' : 'disabled'}>${esc(H.edit ? M.save : fill(M.go, { name }))}</button></div>
      <div class="sub bzgap">${esc(M.gap)}</div></div>` : ''}`;
    this.bizFaces(el); const li = el.querySelector('.bzlist'); if (li) li.scrollTop = scroll;
    const tap = (q, f) => el.querySelectorAll(q).forEach(e => e.onclick = () => { uk.sfx('tick', { vol: .5 }); H.sure = false; f(e.dataset); this.renderHire(); });
    tap('[data-who]', d => { if (H.who !== d.who) { H.who = d.who; H.pay = null; } }); tap('[data-job]', d => { if (H.job !== d.job) { H.job = d.job; H.pay = null; } }); tap('[data-when]', d => { if (H.pay <= lo) H.pay = null; H.when = d.when; });
    tap('#bzLess', () => { H.pay -= 2; }); tap('#bzMore', () => { H.pay += 2; });
    $('bzBack').onclick = () => { uk.sfx('tick', { vol: .5 }); this.closeHire(); };
    const after = () => { G.save(); this.closeHire(); this.bizTeam(); };
    if ($('bzGo')) $('bzGo').onclick = () => { const w0 = OWN.staff(R.id).find(w => w.id === H.who), was = w0 && w0.when, r = OWN.hire(R.id, H.who, H); if (!r.ok) { uk.sfx('nope'); return this.renderHire(); } uk.sfx('stamp', { vol: .5 }); after(); if (H.when !== was && (OWN.shift(R, H.when) || {}).sleep) { const line = UT.line('night_yes', H.who, { L: b.Z.say }); if (line) this.toast(fill(M.said, { name, line }), '', null, 2200 + line.length * 50); } };      // yes to nights, in their own words
    if ($('bzGone')) $('bzGone').onclick = () => { if (!H.sure) { H.sure = true; uk.sfx('tick', { vol: .5 }); return this.renderHire(); } OWN.letGo(R.id, H.who); uk.sfx('door_close', { vol: .4 }); after(); };
  };
}
