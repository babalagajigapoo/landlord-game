// Best Street (Walt, 2026-12-25; notes/eight/BUILD.md "12. Best Street contest"). Level 5 on, once every 28 days, about two weeks after a town vote's letter.
// Town Hall writes if you own 3 plain houses on one street (the real people's homes and homes with kids don't count and are never walked past or
// judged). Enter one, or don't. Three days: 3 small jobs out of 6, 1 energy each, on a page off the To do list. Then three judges walk that
// street ON THE MAP, look at what's really there (the houses' grades, the street's good or bad things, what you've added, the town's law, your jobs)
// and hold up numbers. Three other streets are run by the same three people every time. Win: a sign on the street till the next one, a
// ribbon for your wall, a little on the Rap Sheet and $150 to $400 by level. Lose: nothing at all.
// Words, numbers, the judges and the runners: data/beststreet.json. Pictures and places: the votes' sheet and data (js/votes.js draws
// the things on the lawns for us). How it hooks in: notes/eight/BESTSTREET.md.
//   S.best = { v, n: contests held, next: day the next letter may go, cur: { i, id, day, street, judge: day, jobs: { k: 1 }, res } | { i, id, day, ask: [streets] },
//              sign: { street, day } | null, wins, last: { street, place, total, winner, day } }
import * as G from './game.js';
import { S, D } from './game.js';
import * as uk from './uikit.js';
import * as LV from './levels.js';
import * as HD from './hoods.js';
import * as F from './folk.js';
import * as R from './rep.js';
import * as ME from './me.js';
import * as DE from './decorate.js';
import * as VO from './votes.js';
import * as HM from './fix/honormap.js';
import * as HN from './fix/honor.js';
import * as LK from './fix/looks.js';
import * as P from './fix/parts.js';
import * as GR from './fix/ground.js';
import * as letters from './letters.js';
import { hash } from './clock.js';
import { addTodo } from './calm.js';

let J = null, ART = null, MAP = null;
const $ = id => document.getElementById(id), FROM = 'townhall';
const fill = (s, o = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const W = (k, o) => fill(J.text[k], o), Q = () => J.numbers, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), money = n => '$' + Math.round(n).toLocaleString('en-US');
const label = st => HD.streetLabel(st), rnd = (a, b) => hash((S.seed || 1) + a * 1013, b);
export const data = () => J;
export const state = () => (S && S.best) || null;
const jobOf = k => J.jobs.find(j => j.k === k);

// ---------------------------------------------------------------- the save, and which streets can go in
function st() { if (!S.best) S.best = { v: 1, n: 0, next: 0, cur: null, sign: null, wins: 0, last: null }; return S.best; }
const plainLot = id => !GR.tidyLot(id) && !F.protectedLot(id) && !F.cleanLot(id);
export const homes = street => (S.owned || []).map(id => G.lot(id)).filter(l => l && l.street === street && HN.isHouseLot(l) && plainLot(l.id));
export function streets() {
  const by = {}; for (const id of S.owned || []) { const l = G.lot(id); if (l && l.street && HN.isHouseLot(l) && plainLot(id)) (by[l.street] = by[l.street] || []).push(id); }
  return Object.keys(by).filter(k => by[k].length >= Q().own).sort((a, b) => scoreOf(b, {}).total - scoreOf(a, {}).total);
}
const entered = () => { const c = S && S.best && S.best.cur; return c && c.street ? c : null; };

// ---------------------------------------------------------------- the numbers: what's really there, then the jobs
export function facts(street) {
  const L = homes(street), avg = L.length ? L.reduce((a, l) => a + P.average(l, P.peek(S, l)), 0) / L.length / 6 : 0;
  let props = 0; try { props = (HM.shown(street) || []).length; } catch (e) { props = 0; }
  let extra = 0; for (const l of L) { const r = S.extras && S.extras.lots && S.extras.lots[l.id]; if (r && r.have) extra += Object.keys(r.have).length; }
  return { avg, step: HN.stepOf(street), props, extra, law: !!VO.law() };
}
export function scoreOf(street, jobs = {}) {
  const f = facts(street), N = Q().score, has = k => !!jobs[k], add = { neat: 0, pretty: 0, odd: 0 }; for (const j of J.jobs) if (has(j.k)) for (const k in add) add[k] += j.adds[k];
  const r = v => clamp(Math.round(v), 1, 10), o = {
    neat: r(N.neat.base + f.avg * N.neat.houses + Math.min(0, f.step) * N.neat.step + add.neat),
    pretty: r(N.pretty.base + Math.max(0, f.step) * N.pretty.step + Math.min(N.pretty.extra_max, f.extra * N.pretty.extra) + add.pretty),
    odd: r(N.odd.base + Math.min(N.odd.prop_max, f.props * N.odd.prop) + (f.law ? N.odd.law : 0) + (has('cart') ? 0 : N.odd.cart) + add.odd) };
  o.total = o.neat + o.pretty + o.odd; return o;
}
export function rivals(c) {      // the other three streets, the same people every time; how good they are this time is settled when you enter
  const [a, b] = Q().rivals, up = Q().rivals_level * Math.max(0, (c.lv || Q().level) - Q().level);
  return J.runners.map((q, i) => ({ i, street: q.street, name: q.name, total: clamp(Math.round(a + rnd(c.i * 7 + i, 41) * (b - a) + up), 3, 29) }));
}
export const usual = c => { const [a, b] = Q().rivals; return Math.round(a + (b - a) * .8 + Q().rivals_level * Math.max(0, (c.lv || Q().level) - Q().level)); };      // what it mostly takes to win
export const prize = lv => { const [[l0, p0], [l1, p1]] = Q().prize; return Math.round((p0 + clamp((lv - l0) / (l1 - l0), 0, 1) * (p1 - p0)) / 10) * 10; };
function settle() {      // the result, once: when the board comes up, or by itself the next morning if nobody watched
  const x = st(), c = x.cur; if (!c || !c.street || c.res) return c && c.res;
  const m = scoreOf(c.street, c.jobs), Rv = rivals(c); for (const q of Rv) if (q.total === m.total) q.total--;      // (a tie is yours)
  const all = [{ me: true, street: c.street, total: m.total }, ...Rv].sort((a, b) => b.total - a.total || a.i - b.i), place = all.findIndex(q => q.me), won = place === 0;
  c.res = { mine: m, all: all.map(q => ({ me: q.me ? 1 : 0, i: q.i, total: q.total })), place, won, money: won ? prize(LV.level()) : 0 };
  if (won) {
    G.addCash(c.res.money); if (G.CREDIT && G.CREDIT.mine) try { G.CREDIT.mine('best_street'); } catch (e) { /* no line for it */ }
    R.add(Q().rap, null, W('rap', { street: label(c.street) })); x.wins = (x.wins || 0) + 1;
    const h = DE.ensureHome(); if (h && !h.items.concat(h.box).some(z => z.k === 'page_ribbon')) { h.box.push({ uid: 'h' + h.nextId++, k: 'page_ribbon', m: 'page', c: '' }); c.res.ribbon = 1; } x.ribbon = c.street;
  }
  x.sign = won ? { street: c.street, day: S.day } : null; x.last = { street: c.street, place, total: m.total, winner: won ? null : all[0].i, day: S.day };
  dirty(); G.save(); G.emit('change'); return c.res;
}
const dirty = () => { try { VO._test.dirty(); } catch (e) { /* the votes aren't there */ } };

// ---------------------------------------------------------------- the letter and the days
const openNow = () => !!J && LV.level() >= Q().level && S.day >= Q().first_day;
function ask(d) {
  const x = st(), L = streets().slice(0, 2), id = 'best_' + (x.n + 1); if (!L.length) { x.next = d + 7; return; }      // (not three on any street: looked at again in a week, nothing said)
  if (!letters.ask(id, { fun: true, isNew: !x.n, days: Q().answer_days })) return;
  x.n++; x.next = d + Q().every; x.sign = x.sign && d - x.sign.day >= Q().every ? null : x.sign; x.cur = { i: x.n, id, day: d, ask: L, lv: LV.level() };
  letters.on(id, what => answered(id, what)); const T = J.text;
  letters.send(id, { from: FROM, say: [fill(T.ask[(x.n - 1) % T.ask.length], { streets: L.map(label).join(T.or) })], days: Q().answer_days,
    replies: [{ label: fill(T.enter_fun[(x.n - 1) % T.enter_fun.length], { street: label(L[0]) }), do: 'go0', then: [W('then_enter', { street: label(L[0]) })] }].concat(L.map((s, i) => ({ label: W('enter', { street: label(s) }), do: 'go' + i, then: [W('then_enter', { street: label(s) })] })), { label: T.no, do: 'no', then: [T.then_no] }) });
}
function answered(id, what) {
  const x = st(), c = x.cur; if (!c || c.id !== id || c.street) return; const m = /^go(\d)$/.exec(what || '');
  if (!m || !c.ask[+m[1]]) { x.cur = null; G.save(); return; }
  Object.assign(c, { street: c.ask[+m[1]], judge: S.day + Q().ready_days, jobs: {} }); delete c.ask; dirty(); G.save(); G.emit('change');
}
function morning(d, news) {
  if (!S || !J || (G.SHOW && G.SHOW.on)) return; d = S.day; const x = S.best;
  if (x && x.sign && d - x.sign.day > Q().every + 6) { x.sign = null; dirty(); }
  if (x && x.cur) {
    const c = x.cur; if (!c.street) { if (!letters.isOut(c.id)) x.cur = null; return; }
    if (!homes(c.street).length) { news && news.push({ t: 'street', text: W('gone', { street: label(c.street) }) }); x.cur = null; dirty(); return; }
    if (d === c.judge) news && news.push({ t: 'street', text: W('paper_day', { street: label(c.street) }) });
    if (d > c.judge) { const seen = !!c.res, r = settle(); if (news && !(seen && c.shown)) news.push({ t: r.won ? 'good' : 'street', text: paperLine(r, c.street) }); x.cur = null; dirty(); }
    return;
  }
  if (!openNow()) return; const y = st(); if (!y.next) { const v = S.votes && S.votes.next; y.next = v && v > d ? Math.max(d + 3, v - Q().after_votes) : d + Q().after_votes; }
  if (d >= y.next) ask(d);
}
const who = r => J.runners[r.all[0].i], paperLine = (r, s) => (r.won ? W('paper_won', { street: label(s) }) : W('paper_lost', { street: label(s), winner: who(r).street, place: J.text.places[r.place] }));
const daysLeft = c => c.judge - S.day;
addTodo(() => { const c = J && entered(); if (!c || c.shown) return []; const n = daysLeft(c), s = label(c.street); return [n <= 0 ? { id: 'best', text: W('todo_judge', { street: s }), sub: W('todo_judge_sub'), rank: 40, go: ui => walk(ui) } : { id: 'best', text: W('todo', { street: s }), sub: n === 1 ? W('todo_day_1') : W('todo_day_n', { n }), rank: 57, go: ui => page(ui) }]; });

// ---------------------------------------------------------------- the page: the judges, what they like, the jobs
export const jobsLeft = c => Q().jobs - Object.keys(c.jobs).length;
export function page(ui) {
  const c = entered(); if (!c) return; const n = daysLeft(c), m = scoreOf(c.street, c.jobs), left = jobsLeft(c);
  const h = `<h2>${esc(W('head', { street: label(c.street) }))}</h2><div class="sub">${esc(n <= 0 ? W('when_0') : n === 1 ? W('when_1') : W('when_n', { n }))} ${esc(W('now'))}: ${esc(W('out_of', { n: m.total }))}. ${esc(W('takes', { n: usual(c) }))}</div>
    <div class="cl-paper vt-list">${J.judges.map(j => `<div class="vt-row bs-j"><span data-jg="${j.k}"></span><span class="t"><span class="name">${esc(j.name)}</span><span class="sub">${esc(j.likes)}</span></span><b class="bs-n">${m[j.k]}</b></div>`).join('')}</div>
    <div class="vt-h">${esc(W('jobs_head'))}</div><div class="sub">${esc(left > 1 ? W('jobs_left', { n: left }) : left ? W('jobs_1') : W('jobs_none'))}</div>
    <div class="cl-paper vt-list">${J.jobs.map(j => `<div class="vt-row"><span data-ji="${j.k}"></span><span class="t"><span class="name">${esc(j.name)}</span><span class="sub">${esc(j.like)}</span></span>${c.jobs[j.k] ? `<span class="sub bs-did">${esc(W('did'))}</span>` : left > 0 && n > 0 ? `<button class="btn small gold" data-job="${j.k}">${esc(W('do'))}</button>` : ''}</div>`).join('')}</div>`;
  const old = $('overlay').querySelector('.bs-page .vt-scroll'), keep = old ? old.scrollTop : 0;
  ui.modal(`<div class="vt-scroll">${h}</div>${n <= 0 ? `<button class="btn green wide" id="bsGo" style="min-height:48px;margin-top:6px">${esc(W('watch'))}</button>` : ''}<button class="btn gray wide" id="bsNo" style="min-height:46px;margin-top:6px">${esc(W('close'))}</button>`);
  const o = $('overlay'); o.querySelector('.modal').classList.add('vt', 'bs-page'); o.querySelector('.vt-scroll').scrollTop = keep;
  o.querySelectorAll('[data-jg]').forEach(e => e.replaceWith(face(e.dataset.jg, 48))); o.querySelectorAll('[data-ji]').forEach(e => e.replaceWith(jobIcon(e.dataset.ji)));
  $('bsNo').onclick = () => { uk.sfx('tap'); ui.closeModal(); }; if ($('bsGo')) $('bsGo').onclick = () => { ui.closeModal(); walk(ui); };
  o.querySelectorAll('[data-job]').forEach(b => { b.onclick = () => job(ui, b.dataset.job); });
}
const judge = k => J.judges.find(j => j.k === k), lookOf = k => ME.fixLook(Object.assign({}, judge(k).look, { name: judge(k).name }));
function face(k, css) { let c = null; try { c = ME.ready() ? ME.lookPortrait(lookOf(k), css) : null; } catch (e) { c = null; } if (!c) c = document.createElement('canvas'); c.style.cssText = `width:${css}px;height:${css}px;flex:0 0 auto;image-rendering:pixelated;border:2px solid var(--ink)`; return c; }
const ICON = { paint: 'mail_y', sweep: 'b_leaves', bunting: 'b_pole', cart: 'b_cart', hedge: 'b_hduck', goose: 'goose_0' };
function jobIcon(k) { const [A, r] = VO.frameOf(ICON[k]), c = document.createElement('canvas'); c.width = c.height = 14; const g = c.getContext('2d'); if (A) g.drawImage(A, r[0], r[1], r[2], r[3], (14 - r[2]) >> 1, (14 - r[3]) >> 1, r[2], r[3]); c.style.cssText = 'width:42px;height:42px;flex:0 0 auto;image-rendering:pixelated'; return c; }

// ---------------------------------------------------------------- the jobs, up close: a picture of one of your houses there, drawn 3 to 1. Nothing here can go wrong; leaving early costs nothing
let JOB = null;
export const jobNow = () => JOB;
const GRASS = { fall: ['#9aa84e', '#8a9844'], winter: ['#e2eaf4', '#d2dcea'], spring: ['#7cc45e', '#6cb450'], summer: ['#6cbc52', '#5cac46'] };
export function job(ui, k) {
  const c = entered(), jb = jobOf(k); if (!c || c.jobs[k] || jobsLeft(c) < 1 || daysLeft(c) < 1 || !ART) return; if (S.energy < Q().job_energy) { uk.sfx('nope'); ui.toast(W('tired'), 'bad'); return; }
  ui.closeModal(); uk.sfx('pop'); const root = document.createElement('div'); root.id = 'bsJob'; root.innerHTML = `<div class="bs-top"><div class="bs-how"><div>${esc(jb.name)}</div><div class="sub">${esc(jb.how)}</div></div><button class="btn small gray" id="bsLeave">${esc(W('leave'))}</button></div><div class="bs-cv"><canvas></canvas></div><div class="bs-foot"></div>`;
  $('app').appendChild(root); const cv = root.querySelector('canvas'), box = root.querySelector('.bs-cv').getBoundingClientRect(), w = Math.floor(box.width / 3), h = Math.floor(box.height / 3); cv.width = w; cv.height = h; cv.style.width = w * 3 + 'px'; cv.style.height = h * 3 + 'px';
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; const H = homes(c.street), l = H[Math.floor(rnd(c.i, k.length + 3) * H.length) % H.length], Fm = J.art.frames;
  const o = JOB = { ui, k, root, cv, g, w, h, gy: Math.round(h * .46), t: 0, done: false, art: null, put: (f, x, y) => { const r = Fm[f]; g.drawImage(ART, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), r[2], r[3]); }, size: f => Fm[f].slice(2), sea: (D.map && D.map.season) || G.seasonNow(), pt: null };
  Promise.resolve(LK.houseArt(l.id)).then(a => { o.art = a; }).catch(() => {});
  const M = GAMES[k](o); o.M = M; o.finish = () => finish(o);
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / 3, (e.clientY - r.top) / 3]; }, born = performance.now();
  cv.onpointerdown = e => { e.preventDefault(); if (o.done || performance.now() - born < 220) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } const p = at(e); o.pt = p; M.down && M.down(p[0], p[1]); };
  cv.onpointermove = e => { if (!o.pt || o.done) return; const p = at(e), q = o.pt, n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3)); for (let i = 1; i <= n && !o.done; i++) M.move && M.move(q[0] + (p[0] - q[0]) * i / n, q[1] + (p[1] - q[1]) * i / n, (p[0] - q[0]) / n, (p[1] - q[1]) / n); o.pt = p; };
  cv.onpointerup = cv.onpointercancel = () => { if (!o.pt) return; o.pt = null; if (!o.done) M.up && M.up(); };
  $('bsLeave').onclick = () => { uk.sfx('tap'); close(); page(ui); };
  let last = performance.now(); const tick = () => { if (JOB !== o) return; const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; if (!window.__freeze) { o.t += dt; if (!o.done || M.after) M.step && M.step(dt); } paint(o); o.raf = document.visibilityState === 'hidden' || uk.prefs.test ? setTimeout(tick, 33) : requestAnimationFrame(tick); }; tick();
  return o;
}
function close() { if (!JOB) return; const o = JOB; JOB = null; try { cancelAnimationFrame(o.raf); clearTimeout(o.raf); } catch (e) { /* gone */ } o.root.remove(); }
function finish(o) {
  if (o.done) return; o.done = true; o.pt = null; const c = entered(), jb = jobOf(o.k); if (!c || !G.spendEnergy(Q().job_energy)) { close(); return; }
  c.jobs[o.k] = 1; dirty(); G.save(); G.emit('change'); uk.sfx('cheer', { vol: .5 }); if (!uk.still()) uk.confetti(o.root, { at: [o.root.clientWidth / 2, o.root.clientHeight * .35], n: 40 });
  $('bsLeave').remove(); setTimeout(() => { if (JOB !== o) return; const b = document.createElement('div'); b.className = 'bs-done'; b.innerHTML = `<div>${esc(jb.done)}</div><button class="btn green wide" id="bsOk" style="min-height:48px;margin-top:6px">${esc(W('okay'))}</button>`; o.root.appendChild(b); $('bsOk').onclick = () => { uk.sfx('tap'); close(); page(o.ui); }; }, uk.still() ? 100 : 700);
}
function paint(o) {
  const { g, w, h, gy } = o, C = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), a, b); }, [g1, g2] = GRASS[o.sea] || GRASS.summer;
  C('#bfe3f5', 0, 0, w, h); C('#ffffff', 14, 10, 22, 5); C('#ffffff', 19, 7, 11, 3); C('#ffffff', w - 40, 18, 18, 4); C('#ffffff', w - 35, 16, 8, 2);
  C(g1, 0, gy - 16, w, 60); for (let i = 0; i < 46; i++) C(g2, (i * 37) % w, gy - 14 + (i * 23) % 56, 3, 1);
  const a = o.art; if (a && a.img) { const s = 1, x = Math.round(w / 2 - a.w * s / 2), y = gy - a.h * s; g.drawImage(a.img, a.sx, a.sy, a.w, a.h, x, y, a.w * s, a.h * s); for (const z of a.loved || []) g.drawImage(z.img, z.sx, z.sy, z.w, z.h, x + z.dx, y + z.dy, z.w, z.h); o.hx = x; o.hw = a.w; o.hy = y; }
  const wy = gy + 40; C('#342438', 0, wy - 1, w, 1); C('#d9cdb8', 0, wy, w, 26); for (let x = 9; x < w; x += 22) C('#b8a98e', x, wy, 1, 26); C('#b8a98e', 0, wy + 13, w, 1); C('#a8aebc', 0, wy + 26, w, 3); C('#342438', 0, wy + 29, w, 1); C('#5a5f78', 0, wy + 30, w, h); for (let x = 4; x < w; x += 26) C('#ffda46', x, wy + 58, 14, 2);
  o.C = C; o.wy = wy; o.M.draw();
}
const near = (a, b, x, y, d) => Math.hypot(a - x, b - y) < d;
const GAMES = {
  // rub it on: every bit of the box your finger goes over turns yellow; nearly all of it and the rest is done for you
  paint(o) {
    const [w, h] = o.size('j_box_g'), mk = f => { const c = document.createElement('canvas'); c.width = w; c.height = h; const r = J.art.frames[f], q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(ART, r[0], r[1], w, h, 0, 0, w, h); return c; };
    const A = mk('j_box_g'), B = mk('j_box_y'), a = A.getContext('2d').getImageData(0, 0, w, h), b = B.getContext('2d').getImageData(0, 0, w, h), left = new Set(); for (let i = 0; i < w * h; i++) if (a.data[i * 4 + 3] && (a.data[i * 4] !== b.data[i * 4] || a.data[i * 4 + 2] !== b.data[i * 4 + 2])) left.add(i);
    const all = left.size, X = () => Math.round((o.w - w) / 2), Y = () => o.wy + 8 - h; let drips = 0;
    const rub = (x, y) => { x = Math.round(x - X()); y = Math.round(y - Y()); let n = 0; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { if (i * i + j * j > 50) continue; const u = x + i, v = y + j, k = v * w + u; if (u < 0 || v < 0 || u >= w || v >= h || !left.has(k)) continue; left.delete(k); n++; for (let z = 0; z < 4; z++) a.data[k * 4 + z] = b.data[k * 4 + z]; }
      if (n) { A.getContext('2d').putImageData(a, 0, 0); drips += n; if (drips > 160) { drips = 0; } if (left.size < all * .07) { for (const k of left) for (let z = 0; z < 4; z++) a.data[k * 4 + z] = b.data[k * 4 + z]; left.clear(); A.getContext('2d').putImageData(a, 0, 0); o.finish(); } } };
    return { down: rub, move: rub, left: () => left.size / all, draw() { o.C('rgba(40,30,50,.25)', X() + 16, Y() + h - 2, 26, 2); o.g.drawImage(A, X(), Y()); if (o.done) o.put('j_flag', X() + w - 8, Y() - 10); else if (o.pt) { o.C('#342438', o.pt[0] - 3, o.pt[1] - 12, 7, 10); o.C('#ffda46', o.pt[0] - 2, o.pt[1] - 6, 5, 6); o.C('#9d5f4d', o.pt[0] - 1, o.pt[1] - 20, 3, 9); } } };
  },
  // the broom goes where your finger goes, and pushes leaves to the right; into the bag they go
  sweep(o) {
    const L = Array.from({ length: 14 }, (_, i) => ({ x: 26 + (i * 41) % Math.max(20, o.w - 88), y: 3 + (i * 17) % 19, f: i % 3, in: false, z: 0 })), B = { x: 6, y: 12, on: false }, bag = () => o.w - 34; let sw = 0;
    const push = (x, y, dx) => { B.x = clamp(x - 9, 0, o.w - 44); B.y = clamp(y - o.wy, 0, 24); if (dx > 0) { let n = 0; for (const l of L) if (!l.in && l.x > B.x + 4 && l.x < B.x + 24 && Math.abs(l.y - B.y) < 13) { l.x = B.x + 24; n++; if (l.x > bag() - 5) { l.in = true; uk.sfx('leaf_rustle', { vol: .5 }); } } sw += dx; if (n && sw > 26) { sw = 0; uk.sfx('broom_swish', { vol: .5 }); } if (L.every(l => l.in)) o.finish(); } };
    return { L, B, bag, down(x, y) { B.on = near(x, y, B.x + 9, o.wy + B.y - 10, 26); }, move(x, y, dx) { if (B.on) push(x, y, dx); }, up() { B.on = false; }, draw() { for (const l of L) if (!l.in) o.put('j_leaf_' + l.f, l.x, o.wy + l.y - 3); o.put('j_bag', bag(), o.wy - 10); o.put('j_broom', B.x, o.wy + B.y - 36); } };
  },
  // six flags, six hooks: drop one near any free hook and it hangs there
  bunting(o) {
    const N = 6, hook = i => { const x = 13 + i * (o.w - 26) / (N - 1); return [x, o.gy + 2 + Math.sin(i / (N - 1) * Math.PI) * 7]; }, L = Array.from({ length: N }, (_, i) => ({ f: i % 4, x: 14 + i * (o.w - 28) / (N - 1), y: 0, at: null })); let H = null;
    const home = l => { const i = L.indexOf(l); return [14 + i * (o.w - 28) / (N - 1), o.wy + 8]; };
    return { L, hook, home, down(x, y) { let b = null, bd = 17; for (const l of L) { if (l.at != null) continue; const p = l.free ? [l.x, l.y] : home(l), d = Math.hypot(p[0] - x, p[1] + 8 - y); if (d < bd) { bd = d; b = l; } } if (b) { H = b; b.free = true; b.x = x; b.y = y - 8; uk.sfx('tap', { vol: .5 }); } }, move(x, y) { if (H) { H.x = x; H.y = y - 8; } },
      up() { if (!H) return; const l = H; H = null; let b = null, bd = 17; for (let i = 0; i < N; i++) { if (L.some(z => z.at === i)) continue; const p = hook(i), d = Math.hypot(p[0] - l.x, p[1] - l.y); if (d < bd) { bd = d; b = i; } } if (b != null) { l.at = b; uk.sfx('pop'); if (L.every(z => z.at != null)) o.finish(); } else l.free = false; },
      draw() { const p0 = hook(0), p1 = hook(N - 1); for (const x of [6, o.w - 9]) { o.C('#342438', x - 1, o.gy - 6, 5, 40); o.C('#9d5f4d', x, o.gy - 5, 3, 38); } for (let x = 8; x < o.w - 7; x++) { const y = o.gy + Math.sin((x - 8) / (o.w - 16) * Math.PI) * 8; o.C('#342438', x, y, 1, 1); } for (let i = 0; i < N; i++) if (!L.some(l => l.at === i)) { const p = hook(i); o.C('#342438', p[0] - 2, p[1] - 1, 4, 4); o.C('#ffffff', p[0] - 1, p[1], 2, 2); }
        for (const l of L) { const p = l.at != null ? hook(l.at) : l.free ? [l.x, l.y] : home(l); if (l === H) continue; o.put('j_pen_' + l.f, p[0] - 9, p[1]); } if (H) o.put('j_pen_' + H.f, H.x - 9, H.y); } };
  },
  // three carts, one hedge: a cart rolls along with your finger, and once it's in behind the hedge it stays there
  cart(o) {
    const hx = () => o.w - 68, L = [0, 1, 2].map(i => ({ x: 2 + i * 9, y: i * 17, in: false })), rowY = l => o.wy - 24 + l.y; let H = null, gx = 0;
    return { L, hx, rowY, down(x, y) { let b = null, bd = 99; for (const l of L) { if (l.in || x < l.x - 4 || x > l.x + 46 || y < rowY(l) - 4 || y > rowY(l) + 40) continue; const d = Math.abs(y - rowY(l) - 18); if (d < bd) { bd = d; b = l; } } if (b) { H = b; gx = x - b.x; uk.sfx('rolling_wheels', { vol: .5 }); } },
      move(x) { if (!H) return; H.x = clamp(x - gx, 0, o.w - 44); if (H.x > hx() + 8) { H.in = true; H.x = hx() + 10; uk.sfx('leaf_rustle'); H = null; if (L.every(l => l.in)) o.finish(); } }, up() { H = null; },
      draw() { for (const l of L) if (!l.in) o.put('j_cart', l.x, rowY(l)); const top = o.wy - 30; for (const l of L) if (l.in && l.y === 17 && !uk.still() && Math.sin(o.t * 2) > .96) o.put('j_cart', l.x, top - 5); o.put('j_hedge', hx(), top); o.put('j_hedge', hx(), top + 24); } };
  },
  // whatever sticks out gets snipped; what's left was a duck all along
  hedge(o) {
    const [bw, bh] = o.size('j_hduck'), X = () => Math.round((o.w - bw) / 2), Y = () => o.wy + 4 - bh, P0 = [[12, -7], [22, -7], [30, 1], [29, 10], [36, 12], [44, 12], [52, 13], [1, 5], [6, 21], [9, 30], [55, 27], [51, 35]], L = P0.map((p, i) => ({ x: p[0], y: p[1], f: i % 3, cut: false, vy: 0, dy: 0 })), Z = { x: o.w - 30, y: o.gy - 8, on: false, snip: 0 };
    const go = (x, y) => { Z.x = clamp(x - 13, 0, o.w - 27); Z.y = clamp(y - 24, 0, o.h - 34); for (const l of L) if (!l.cut && near(X() + l.x + 5, Y() + l.y + 5, Z.x + 14, Z.y + 5, 11)) { l.cut = true; Z.snip = .12; uk.sfx('hedge_shears', { vol: .5 }); } if (L.every(l => l.cut)) o.finish(); };
    return { L, Z, X, Y, after: true, down(x, y) { Z.on = near(x, y, Z.x + 14, Z.y + 18, 24); if (Z.on) go(x, y); }, move(x, y) { if (Z.on) go(x, y); }, up() { Z.on = false; }, step(dt) { Z.snip = Math.max(0, Z.snip - dt); for (const l of L) if (l.cut && l.dy < 60) { l.vy += 160 * dt; l.dy += l.vy * dt; } },
      draw() { o.C('rgba(40,30,50,.25)', X() + 14, Y() + bh - 2, 40, 3); for (const l of L) if (!l.cut) o.put('j_sprig_' + l.f, X() + l.x, Y() + l.y); o.put('j_hduck', X(), Y()); for (const l of L) if (l.cut && Y() + l.y + l.dy < o.wy + 14) o.put('j_sprig_' + l.f, X() + l.x, Y() + l.y + l.dy); if (!o.done) o.put(Z.snip > 0 ? 'j_shears_1' : 'j_shears_0', Z.x, Z.y); } };
  },
  // it wants the sandwich. Get the goose up over the walk and onto the grass
  goose(o) {
    const y0 = Math.min(62, o.h - (o.gy + 40) - 12), Z = { x: o.w - 44, y: y0, on: false }, B = { x: 30, y: y0 + 2, f: 0, flip: true }, py = v => o.wy + v; let gx = 0, gy = 0, st = 0, hop = 0;      // (feet, from the top of the walk: over 30 is the road, under 0 the grass)
    return { Z, B, after: true, down(x, y) { if (near(x, y, Z.x + 11, py(Z.y) - 6, 22)) { Z.on = true; gx = x - Z.x; gy = y - Z.y; uk.sfx('paper_rustle', { vol: .5 }); } }, move(x, y) { if (Z.on) { Z.x = clamp(x - gx, 2, o.w - 24); Z.y = clamp(y - gy, -26, o.h - o.wy - 4); } }, up() { Z.on = false; },
      step(dt) { const tx = Z.x + 11, ty = Z.y, bx = B.x, d = Math.hypot(tx - bx, ty - B.y); if (o.done) { hop += dt; B.f = Math.floor(hop * 6) % 2; return; } if (d > 20) { const v = 34; B.x += (tx - bx) / d * v * dt; B.y += (ty - B.y) / d * v * dt; B.flip = tx > bx; st += dt; B.f = Math.floor(st * 6) % 2; } else B.f = 0; if (B.y < -2) { o.finish(); } },
      draw() { const s = () => { if (!o.done) o.put('j_sand', Z.x, py(Z.y) - 13); }, b = () => { const r = J.art.frames['j_goose_' + B.f], x = Math.round(B.x - 19), y = Math.round(py(B.y) - 37); o.C('rgba(40,30,50,.25)', x + 8, y + 36, 24, 2); if (B.flip) { o.g.save(); o.g.translate(x + r[2], y); o.g.scale(-1, 1); o.g.drawImage(ART, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); o.g.restore(); } else o.put('j_goose_' + B.f, x, y); }; if (Z.y < B.y) { s(); b(); } else { b(); s(); } } };
  }
};

// ---------------------------------------------------------------- the judges walk: the real map, three of your houses there, one number at each
let walkNow = null;
export const walking = () => walkNow;
function stopsOf(street) { const L = homes(street).filter(l => l.street_point || l.door).sort((a, b) => a.x - b.x || a.y - b.y); return L.length < 4 ? [0, 1, 2].map(i => L[Math.min(i, L.length - 1)]) : [L[0], L[L.length >> 1], L[L.length - 1]]; }
function lineFor(k, c) {
  const f = facts(c.street), j = c.jobs, S1 = judge(k).say, key = k === 'neat' ? (j.sweep ? 'swept' : !j.cart && f.avg > .4 ? 'cart' : f.avg >= .58 ? 'fine' : f.avg < .4 ? 'worn' : 'leaves') : k === 'pretty' ? (j.bunting ? 'bunting' : j.paint ? 'paint' : f.step > 0 ? 'good' : f.extra ? 'extra' : 'plain') : (j.goose ? 'goose' : j.hedge ? 'duck' : !j.cart ? 'cart' : f.law ? 'law' : 'plain');
  return S1[key][c.i % S1[key].length];
}
const nap = ms => new Promise(r => setTimeout(r, ms));
export async function walk(ui) {
  const c = entered(); if (!c || walkNow || daysLeft(c) > 0) return; ui.closeModal && ui.closeModal(); if (c.res) return board(ui, c, c.res); const mine = scoreOf(c.street, c.jobs), L = stopsOf(c.street);
  if (!L[0]) return board(ui, c, settle());
  const me = walkNow = { skip: false }, cover = document.createElement('div'); cover.id = 'bsWalk'; cover.innerHTML = '<div class="bs-cards"></div>'; $('app').appendChild(cover);
  if (ui.screen !== 'map') ui.setScreen('map'); const h0 = HD.current(); try { await HD.goFor(L[0].id); } catch (e) { /* the map that's up */ }
  const map = ui.map; MAP = map; const v = map.v, from = { x: v.cx, y: v.cy, z: v.z }, night = S.energy <= 0, fast = uk.still();
  let hurry = null; cover.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (hurry) hurry(); });      // a tap goes on to the next
  let quick = false; hurry = () => { quick = true; };
  const rest = async (ms, tap = true) => { quick = false; const m0 = map.t, t0 = performance.now(); while (!(tap && quick) && (map.t - m0) * 1000 < ms && performance.now() - t0 < ms * 4) await nap(40); };      // (by the map's own clock: a slow phone sees all of it)
  const hushT = [map.chatT, map.townT], st0 = map.street; map.chatT = map.townT = 1e6; map.street = null;      // (nobody else on the street talks over them, and no street scene starts in the middle)
  map.bubs = []; const W3 = J.judges.map((j, i) => { const w = map.tempWalker('judge_' + j.k, 0, 0, false); Object.assign(w, { look: lookOf(j.k), until: 1e9, night, sp: 0, a: -1e9, b: 1e9 }); return w; });
  const cards = cover.querySelector('.bs-cards'), shown = [];
  try {
    for (let s = 0; s < 3; s++) {
      const l = L[s], p = l.street_point || l.door, x0 = clamp(p[0], 40, (D.map.w || 1100) - 40), y = p[1]; W3.forEach((w, i) => { w.x = x0 - 40 - ((i - s + 3) % 3) * 13; w.y = y + (i % 2) * 2; w.dir = 1; w.sp = fast ? 0 : 17; });
      if (fast) W3.forEach((w, i) => { w.x = x0 - ((i - s + 3) % 3) * 13; });
      v.flyTo(x0 - 6, y - 14, 3.1, fast ? 1 : 750); uk.sfx('step_concrete', { vol: .3 }); if (!fast) { await rest(2350, false); while (v.tw && performance.now() - v.tw.t0 < 2000) await nap(40); W3.forEach((w, i) => { w.x = x0 - ((i - s + 3) % 3) * 13; }); } W3.forEach(w => { w.sp = 0; w.talk = false; });
      const j = J.judges[s], text = lineFor(j.k, c), d = map.sayOnMap(W3[s], text, 0); W3[s].talk = true; W3[s].talkUntil = map.t + d; await rest(Math.min(5200, d * 1000)); map.bubs = []; W3[s].talk = false;
      const n = mine[j.k], el = document.createElement('div'); el.className = 'bs-card' + (fast ? '' : ' pop'); el.innerHTML = `<b>${n}</b><span>${esc(j.name)}</span>`; cards.appendChild(el); shown.push(n); uk.sfx(n >= 7 ? 'stamp' : 'drum_tap'); await rest(950);
    }
    await rest(500);
  } finally { hurry = null; [map.chatT, map.townT] = hushT; map.street = map.street || st0; W3.forEach(w => { w.gone = true; w.until = 0; }); map.walkers = map.walkers.filter(w => !W3.includes(w)); map.bubs = []; cover.remove(); walkNow = null; if (HD.current() === h0) v.flyTo(from.x, from.y, from.z, 500); else v.flyTo(v.cx, v.cy, Math.min(v.z, 2.2), 500); }
  if (S.best && S.best.cur === c) board(ui, c, settle());      // (another save came up meanwhile: nothing)
}
export function board(ui, c, r) {      // four streets, last to first, then who won
  c.shown = 1; G.save();      // (from here it's been seen: the paper doesn't say it again)
  const s = label(c.street), R0 = r.all, win = R0[0], f = i => J.runners[i], loser = R0[3].me ? null : R0[3];
  const row = (q, i) => `<div class="vt-row bs-r ${q.me ? 'me' : ''}" data-r="${i}"><b class="bs-n">${i + 1}</b><span class="t"><span class="name">${esc(q.me ? s : f(q.i).street)}</span><span class="sub">${esc(q.me ? '' : f(q.i).name)}</span></span><b class="bs-n">${q.total}</b></div>`;
  const pick = L => L[c.i % L.length], lines = r.won ? [pick(f(R0[1].i).lose)] : [pick(f(win.i).win)]; if (loser && lines.length < 2 && loser.i !== (r.won ? R0[1].i : win.i)) lines.push(pick(f(loser.i).last));
  ui.modal(`<div class="vt-scroll"><h2 class="vt-c">${esc(W('board'))}...</h2><div class="cl-paper vt-list">${R0.map(row).join('')}</div><div class="bs-end hidden"><div class="bs-win">${r.won ? '<span id="bsSign"></span>' : ''}<div class="name">${esc(r.won ? W('won', { street: s }) : W('lost', { winner: f(win.i).street }) + ' ' + W('came', { street: s, place: J.text.places[r.place] }))}</div></div>${lines.map(x => `<div class="bs-line">${esc(x)}</div>`).join('')}<div class="sub">${esc(r.won ? W('prize', { money: money(r.money), street: s }) + (r.ribbon ? ' ' + W('ribbon') : '') : W('free'))}</div></div></div><button class="btn green wide hidden" id="bsOk" style="min-height:48px;margin-top:6px">${esc(W('okay'))}</button>`);
  const o = $('overlay'); o.querySelector('.modal').classList.add('vt'); const rows = [...o.querySelectorAll('[data-r]')]; rows.forEach(e => e.style.visibility = 'hidden');
  if (r.won && ART) { const q = J.art.frames.best, cv = document.createElement('canvas'); cv.width = q[2]; cv.height = q[3]; cv.getContext('2d').drawImage(ART, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); cv.style.cssText = `width:${q[2] * 3}px;height:${q[3] * 3}px;image-rendering:pixelated;flex:0 0 auto`; o.querySelector('#bsSign').replaceWith(cv); }
  const end = () => { rows.forEach(e => e.style.visibility = ''); const e = o.querySelector('.bs-end'); if (!e || !e.classList.contains('hidden')) return; e.classList.remove('hidden'); $('bsOk').classList.remove('hidden'); uk.sfx(r.won ? 'cheer' : 'rimshot'); if (r.won) uk.confetti(o, { at: [o.clientWidth / 2, o.clientHeight * .3], n: 90 }); };
  $('bsOk').onclick = () => { uk.sfx('tap'); const x = st(); if (x.cur === c && S.day >= c.judge) { c.shown = 1; G.save(); G.emit('change'); } ui.closeModal(); if (r.won && MAP && ui.screen === 'map') { const p = signSpot(); if (p && HD.streetHood(c.street) === HD.current()) MAP.v.flyTo(p[0], p[1] - 6, 3, uk.still() ? 1 : 700); } ui.refresh && ui.refresh(); };
  if (uk.still()) return end(); let i = 3; const step = () => { if (!rows[0].isConnected) return; if (i < 0) return setTimeout(end, 350); rows[i].style.visibility = ''; uk.sfx(i ? 'drum_tap' : 'party_horn'); i--; setTimeout(step, i === 0 ? 900 : 520); }; setTimeout(step, 500);
}

// ---------------------------------------------------------------- on the map (js/votes.js draws them): the winner's sign, and what the three days did
const raw = s => String(s || '').replace(/^[a-z]+:/, '');
const spotsOn = hood => VO.data().spots[hood];
export function signSpot() { const x = S && S.best && S.best.sign; if (!x) return null; const sp = spotsOn(HD.streetHood(x.street)); if (!sp) return null; const b = sp.best && sp.best[raw(x.street)]; if (b) return b; for (const l of homes(x.street)) { const q = sp.lots[l.id]; const p = q && (q[1] || q[2] || q[0]); if (p) return [p[0], p[1], 2]; } return null; }
function mapThings(hood, sp) {
  const x = S && S.best, out = []; if (!x || !J) return out;
  if (x.sign && HD.streetHood(x.sign.street) === hood) { const p = signSpot(); if (p) out.push(VO.makeThing(['best', 'best_m', 'b_best'][p[2] || 0], p[0], p[1], { dx: [12, 8, 4][p[2] || 0], first: 1 })); }
  const c = x.cur; if (c && c.street && HD.streetHood(c.street) === hood) {
    const L = homes(c.street), P1 = []; for (const j of [1, 2, 0]) for (const l of L) { const q = sp.lots[l.id]; if (q && q[j] && !(S.votes && S.votes.cur && j === 0 && S.votes.cur.signs.includes(l.id))) P1.push(q[j]); }
    const on = k => !!c.jobs[k]; let i = 0; const add = (f, o = {}) => { const p = P1[i++]; if (p) out.push(VO.makeThing(f, p[0], p[1], Object.assign({ dx: 4, first: 1 }, o))); };
    if (!on('cart')) add('b_cart'); if (on('goose')) add(['goose_0', 'goose_0', 'goose_1'], { fps: 1.5 }); if (on('hedge')) add('b_hduck'); else add('b_bush'); if (on('bunting')) add('b_pole'); if (!on('sweep')) add('b_leaves', { dx: 5 });
    if (on('paint')) { const l = L[0], m = sp.mail.filter(([a, b]) => L.some(z => a > z.x - 10 && a < z.x + z.w + 10 && Math.abs(b - (z.street_point || z.door)[1]) < 24)); for (const [a, b] of m.slice(0, 1)) out.push(VO.makeThing('mail_y', a + 4, b + 5, { dx: 4, first: 1 })); if (!m.length && l) add('mail_y'); }
  }
  return out;
}
// the ribbon on your wall: a thing with a frame round it, like the front pages (js/milestones.js draws those)
function ribbonHook() {
  const d0 = DE.PAGE.draw, i0 = DE.PAGE.icon, h0 = DE.PAGE.head, art = (ctx, x, y) => { const C = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x) + a, Math.round(y) + b, w, h); }; C(0, 0, 13, 16, '#2b2340'); C(1, 1, 11, 14, '#9a6236'); C(1, 1, 11, 1, '#c98d55'); C(2, 2, 9, 12, '#f7f1e1'); C(4, 3, 5, 6, '#3d6fc0'); C(3, 4, 7, 4, '#3d6fc0'); C(5, 4, 3, 4, '#ffda46'); C(6, 5, 1, 2, '#c9952a'); C(4, 9, 2, 4, '#5a9ce8'); C(7, 9, 2, 4, '#5a9ce8'); };
  DE.PAGE.draw = (ctx, h, x, y) => (h && h.k === 'page_ribbon' ? art(ctx, x, y) : d0 && d0(ctx, h, x, y));
  DE.PAGE.icon = (id, scale = 2) => { if (id !== 'ribbon') return i0(id, scale); const c = document.createElement('canvas'); c.width = 13 * scale; c.height = 16 * scale; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.scale(scale, scale); art(x, 0, 0); return c; };
  DE.PAGE.head = k => (k === 'page_ribbon' ? W('ribbon_sub', { street: label((S.best && S.best.ribbon) || '') }) : h0(k));
  if (DE.PAGE.more) { const d = DE.defOf('page_first_tenant'); DE.PAGE.more.page_ribbon = Object.assign({}, d, { name: J.text.ribbon_name, models: { page: Object.assign({}, d.models.page, { name: J.text.ribbon_name }) } }); }
}
const CSS = `.bs-n { flex: 0 0 auto; min-width: 34px; text-align: center; font-weight: normal; font-size: var(--f3); } .bs-j { align-items: center; } .bs-j .sub { line-height: 1.05; } .bs-did { flex: 0 0 auto; color: var(--green2); padding-right: 8px; } .bs-r.me { background: rgba(245,197,66,.45); }
.bs-win { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 8px 0 4px; } .bs-win .name { font-size: var(--f3); line-height: 1.05; } .bs-line { margin: 6px 0; line-height: 1.12; } .bs-end.hidden { display: none; }
#bsJob { position: absolute; inset: 0; z-index: 60; background: #5a5f78; display: flex; flex-direction: column; } .bs-top { flex: 0 0 auto; display: flex; align-items: center; gap: 8px; padding: calc(8px + env(safe-area-inset-top)) 8px 8px; background: var(--cream); border-bottom: 3px solid var(--ink); } .bs-how { flex: 1 1 auto; line-height: 1.1; } .bs-how > div:first-child { font-size: var(--f3); } .bs-top .btn { min-height: 44px; min-width: 84px; margin: 0; flex: 0 0 auto; }
.bs-cv { flex: 1 1 auto; min-height: 0; overflow: hidden; } .bs-cv canvas { image-rendering: pixelated; display: block; margin: 0 auto; touch-action: none; } .bs-foot { flex: 0 0 90px; background: #5a5f78; } .bs-done { position: absolute; left: 12px; right: 12px; bottom: 104px; background: var(--cream); border: 3px solid var(--ink); padding: 10px; line-height: 1.12; box-shadow: 0 4px 0 var(--ink); }
#bsWalk { position: absolute; inset: 0; z-index: 70; touch-action: none; } .bs-cards { position: absolute; left: 0; right: 0; top: 24%; transform: translateY(-50%); display: flex; justify-content: center; gap: 12px; pointer-events: none; } .bs-card { width: 84px; background: #fff; border: 4px solid var(--ink); text-align: center; box-shadow: 0 4px 0 var(--ink); } .bs-card b { display: block; font-weight: normal; font-size: var(--f6); line-height: 64px; padding-top: 4px; } .bs-card span { display: block; background: var(--gold); border-top: 3px solid var(--ink); } .bs-card.pop { animation: inPop .25s cubic-bezier(.3,1.7,.5,1) both; }`;

// ---------------------------------------------------------------- starting up (after votes.js: it has the pictures and the places)
export async function init(base = '') {
  J = await fetch(base + 'data/beststreet.json').then(r => (r.ok ? r.json() : null)).catch(() => null); if (!J || !VO.data()) { J = null; return; }
  const im = new Image(); im.onload = () => { ART = im; VO.addSheet(J.art.frames, im); dirty(); }; im.onerror = () => console.warn('best street: no picture sheet'); VO.addSheet(J.art.frames, null); im.src = base + J.art.image;
  if (init.hooked) return; init.hooked = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  if (LV.UNLOCKS[Q().level] && !LV.UNLOCKS[Q().level].some(u => u[0] === 'beststreet')) LV.UNLOCKS[Q().level].push(['beststreet', W('unlock')]);
  ribbonHook(); VO.add.push(mapThings);
  letters.onAny(id => (S && S.best && S.best.cur && S.best.cur.id === id ? what => answered(id, what) : null));
  G.onReset.push(() => { close(); });
  G.mornings.push((d, news) => { try { morning(d, news); } catch (e) { console.warn('best street', e); } });
}
export const _test = { morning, answered, ask, settle, mapThings, lineFor, stopsOf, close };
