// The dance club's menu: tonight's program, the fog, what everybody's paid and who wants a word. The rules are in program.js, the words in club_menu.txt
import { S } from '../game.js';
import * as uk from '../uikit.js';
import * as G from '../game.js';
import * as OWN from './own.js';
import * as PG from './program.js';

const CUSS = /\b(shit\w*|damn\w*|hell|ass|asshole\w*|bitch\w*|bastard\w*|piss\w*|crap\w*|wtf|tf|what the f)\b/i;
export function installProgram(P, { $, esc, fill, money }) {
  const has = b => PG.hasProgram(b.Z.R) && OWN.owns(b.Z.R.id), again = (ui, f) => { G.save(); if (ui.refresh) ui.refresh(); const t = $('bizPanel').scrollTop; ui.renderBiz(); $('bizPanel').scrollTop = t; };
  // ---- the program: who's booked, five names to swap, and the fog
  P.programHtml = function (b) {
    if (!has(b)) return ''; const { R, menu: M } = b.Z, own = OWN.rec(R.id), q = PG.picked(R, own), d = PG.forDay(R), late = PG.late(R), who = PG.party(R, d), nx = PG.party(R, d + 1), F = R.own.program.fog, sw = this.bizSwap, name = OWN.firstName, L = own.last && own.last.day === S.day - 1 && (own.log || []).some(y => y.day === own.last.day && y.fed) ? own.last : null;
    const crowd = (k, h) => `<div class="bzcrowd"><span class="sub">${esc(h)}</span><b>${esc(M['who_' + k])}</b><span class="sub">${esc(M['who_' + k + '_t'])}</span></div>`;
    const rows = q.order ? `<div class="sub bzask2">${esc(sw == null ? M.prog_tap : fill(M.prog_tap2, { name: name(q.order[sw]) }))}</div>` + q.order.map((n, i) => `<button class="bzrow${sw === i ? ' on' : ''}" data-num="${i}"><b class="bznum">${i + 1}</b><span data-portrait="${n}"></span><span class="grow"><span class="name">${esc(name(n))}</span><span class="sub">${esc(M['act_' + n])}</span></span></button>`).join('') + `<div class="sub bzgary">${esc(M.prog_gary)}</div><button class="btn small gray" id="bzDraw">${esc(M.prog_draw)}</button>`
      : `<div class="sub">${esc(M.prog_norris)}</div><button class="btn blue wide" id="bzMine">${esc(M.prog_mine)}</button>`;
    const said = L ? PG.notes(R, L.order, L.fog, L.who).slice(0, 2).map(([k, n]) => `<div class="sub bznote">${esc(fill(M['n_' + k], { name: name(n) }))}</div>`).join('') : '';
    return `<div class="bzshelf bzprog">${said ? `<h3>${esc(M.last_h)}</h3><div class="sub">${esc(fill(M.last_who, { who: M['who_' + L.who] }))}</div>${said}` : ''}<h3>${esc(late ? M.prog_h2 : M.prog_h)}</h3>${late ? `<div class="sub">${esc(M.prog_late)}</div>` : ''}${crowd(who, '')}${rows}
      <h3>${esc(M.fog_h)}</h3><div class="sub">${esc(M.fog_sub)}</div><div class="bzline">${Object.keys(F).map(k => `<button class="bzpick${k === q.fog ? ' on' : ''}" data-fog="${k}">${esc(M['fog_' + k])}</button>`).join('')}</div><div class="sub">${esc(fill(M['fog_' + q.fog + '_t'], { cost: money(F[q.fog].cost) }))}</div>${late ? '' : `<h3>${esc(M.prog_next)}</h3>${crowd(nx, '')}`}</div>`;
  };
  // ---- somebody wants a word
  P.askHtml = function (b) {
    if (!has(b)) return ''; const { R, menu: M, asks } = b.Z, own = OWN.rec(R.id), ok = () => true;
    if (own.ask) { const q = PG.askRule(R, own.ask.id), l = q && asks[q.id]; if (!l || !ok(l.ask + ' ' + l.opts.join(' '))) return ''; const c = q.cost || 0; return `<div class="bizshift bzword"><div class="bzwho"><span data-portrait="${q.who}"></span><h3>${esc(fill(M.ask_h, { name: OWN.firstName(q.who) }))}</h3></div><div class="sub">${esc(l.ask)}</div><div class="bzgo"><button class="btn gray" data-ask="0">${esc(l.opts[1][0])}</button><button class="btn green" data-ask="1" ${c && S.cash < c ? 'disabled' : ''}>${esc(c ? fill(M.ask_cost, { what: l.opts[0][0], cost: money(c) }) : l.opts[0][0])}</button></div></div>`; }
    const s = own.said, q = s && s.day === S.day && PG.askRule(R, s.id), l = q && asks[q.id], t = l && l.opts[s.yes ? 0 : 1][1]; return t && ok(t) ? `<div class="bizshift bzword"><div class="bzwho"><span data-portrait="${q.who}"></span><div class="sub">${esc(t)}</div></div></div>` : '';
  };
  // ---- everybody who works there, and what they're paid
  P.payHtml = function (b) {
    const { R, menu: M, hires } = b.Z, own = OWN.rec(R.id), fresh = S.day - own.day < 2;
    return `<div class="bzstaff bzpays"><h3>${esc(M.staff)}</h3><div class="sub">${esc(M.staff_sub)}</div>` + OWN.staff(R.id).map(w => {
      const [lo, hi] = OWN.payRange(R, w.id, w.job), m = PG.moodOf(own, w.id), to = PG.heading(R, own, w), way = to - m > .06 ? M.going_up : m - to > .06 ? M.going_down : '', quote = fresh && (hires || {})[w.id], st = M['mood_' + PG.face(m)] + (way ? ', ' + way : '');
      return `<div class="bzrow bzpayrow"><span data-portrait="${w.id}"></span><span class="grow"><span class="name">${esc(OWN.firstName(w.id))}</span><span class="sub">${esc(w.id === 'gary' ? '' : R.own.jobs[w.job].name + '. ')}${esc(st)}</span></span><button class="bzstep" data-pay="${w.id}" data-by="-2" aria-label="Less" ${w.pay <= lo ? 'disabled' : ''}>&minus;</button><b class="bzpay">${money(w.pay)}</b><button class="bzstep" data-pay="${w.id}" data-by="2" aria-label="More" ${w.pay >= hi ? 'disabled' : ''}>+</button>${quote ? `<span class="sub bzwhat">&ldquo;${esc(quote)}&rdquo;</span>` : w.pay <= lo ? `<span class="sub bzwhat">${esc(fill(M.least, { name: OWN.firstName(w.id) }))}</span>` : w.pay >= hi ? `<span class="sub bzwhat">${esc(M.most)}</span>` : ''}</div>`;
    }).join('') + `<div class="sub bzgap">${esc(M.gap)}</div></div>`;
  };
  P.programTaps = function (b) {
    if (!has(b)) return; const R = b.Z.R, own = OWN.rec(R.id), el = $('bizPanel'), on = (q, f) => el.querySelectorAll(q).forEach(e => { e.onclick = () => f(e.dataset); });
    on('#bzMine', () => { PG.pick(R, own, PG.drawn(PG.forDay(R))); this.bizSwap = null; uk.sfx('flip', { vol: .5 }); again(this); }); on('#bzDraw', () => { PG.pick(R, own, null); this.bizSwap = null; uk.sfx('tick', { vol: .5 }); again(this); });
    on('[data-num]', d => { const i = +d.num, s = this.bizSwap; if (s == null) { this.bizSwap = i; uk.sfx('tick', { vol: .5 }); return again(this); } this.bizSwap = null; if (s !== i) { PG.swap(R, own, s, i); uk.sfx('flip', { vol: .5 }); } again(this); });
    on('[data-fog]', d => { PG.setFog(R, own, d.fog); uk.sfx('tick', { vol: .5 }); again(this); });
    on('[data-ask]', d => { if (!PG.answer(R, own, d.ask === '1')) return uk.sfx('nope'); uk.sfx(d.ask === '1' ? 'stamp' : 'tick', { vol: .5 }); again(this); });
    on('[data-pay]', d => { const w = OWN.staff(R.id).find(x => x.id === d.pay), r = w && OWN.hire(R.id, w.id, { job: w.job, when: w.when, pay: w.pay + +d.by }); if (!r || !r.ok) return uk.sfx('nope'); uk.sfx('tick', { vol: .5 }); again(this); });
  };
}
