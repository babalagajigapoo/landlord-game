// The calmer screens (Basil, 2026-12-24; Kelly: "Yes, they look great").
//  - The map is quiet: only the town, your little yellow flags and the eye scenes. No tags, signs or "!" pinned on it.
//  - Detective Tingle: the magnifying glass at the bottom right. Tap: my houses (green cube = fine, red = needs you). Again: houses for
//    sale (yellow cubes, prices close in). Again: off. Never saved: it's off when the game starts.
//  - "To do: N": everything that wants you, in one list, most urgent first. A tap on a line takes you there.
//    Any file can add lines:   import { addTodo } from './calm.js';   addTodo(() => [{ id, text, urgent, go }]);
//      id      the same every time for the same thing (two lines with one id: only the first shows)
//      text    the line; sub (optional): the small words under it
//      urgent  true: red, at the top.  rank (optional): a number, smaller comes first among the red or the yellow ones (50 when left out)
//      go      ui => {}: what a tap does
//      lot     (optional) the house it's about: its cube is red while the line is there
//    The source is asked every time the list or the button is drawn, so just leave a line out once it's done. Nothing here is saved.
//  - A red cube is a house with a line in this list, so the map and the list can't disagree.
import * as G from './game.js';
import { D, S } from './game.js';
import * as uk from './uikit.js';
import * as HD from './hoods.js';
import * as N from './newcomers.js';
import * as FX from './fix/fixup.js';
import * as SQ from './fix/squat.js';
import * as SL from './fix/sell.js';
import * as OP from './fix/opening.js';
import * as CR from './commerce.js';
import * as CV from './cedarvale.js';
import * as SHP from './shops.js';
import * as OWN from './biz/own.js';
import { W } from './words.js';
import { INK, FONT, FS } from './pixel.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const many = (n, one, more) => n > 1 ? n + ' ' + more : '1 ' + one;
function theUi() { return window.__ui || null; }

// ================================================================ the To do list
var SOURCES, markT;      // (var, and made when first asked for: a file this one imports may add its lines before the rest of this one has run)
function sources() { return SOURCES || (SOURCES = []); }
export function addTodo(source) { if (typeof source === 'function' && !sources().includes(source)) sources().push(source); todoChanged(); return () => { const i = sources().indexOf(source); if (i >= 0) sources().splice(i, 1); todoChanged(); }; }
export function todoList() {
  if (!S || !S.msgs || !D.game) return [];
  const out = [], ids = new Set();
  for (const f of sources()) { let l = []; try { l = f() || []; } catch (e) { console.error('to do', e); } for (const x of l) if (x && x.text && x.go && !ids.has(x.id)) { if (x.id != null) ids.add(x.id); out.push(x); } }
  const r = x => (x.rank == null ? 50 : x.rank);
  return out.map((x, i) => [x, i]).sort((a, b) => !!b[0].urgent - !!a[0].urgent || r(a[0]) - r(b[0]) || a[1] - b[1]).map(x => x[0]);
}
// something may have changed outside the usual redraws (a letter came or was answered)
export function todoChanged() { markT = 0; const ui = theUi(); if (!ui || !ui.map || !S) return; button(ui); if (ui.screen === 'todo') ui.renderTodo(); }

// where a house is, for the small words: its address, and the neighborhood when it isn't the one on screen
const at = id => { const l = G.lot(id) || {}, h = HD.hoodOf(id), m = HD.meta(h); return (l.address || '') + (h !== HD.current() && m ? ' · ' + m.name : ''); };
// into a house (another neighborhood: the clouds take you), then the right part of its menu
function house(ui, id, then) {
  ui.openHouse(id); if (!then) return; const t0 = performance.now();
  const w = () => { if (ui.screen === 'house' && ui.houseId === id && !ui.atHome) return setTimeout(() => { if (ui.screen === 'house' && ui.houseId === id) then(); }, 260); if (performance.now() - t0 < 9000) setTimeout(w, 80); }; setTimeout(w, 60);
}
const menu = (ui, id, page) => house(ui, id, () => { ui.sheetPage = page || 'main'; ui.setSheet(true); ui.renderHousePanel(); });

addTodo(function broken() {
  return S.problems.filter(p => G.owned(p.house) && !p.fixAt).map(p => ({ id: 'prob_' + p.id, text: D.game.problems[p.type].title, sub: at(p.house), urgent: true, rank: 10 * (3 - (p.stage || 1)) + (G.worsensIn(p) || 0), lot: p.house, go: ui => house(ui, p.house, () => ui.onTapProblem(p)) }));
});
addTodo(function houses() {
  const out = [];
  for (const id of S.owned) {
    if (!G.lot(id) || OP.shambles(id)) continue; const q = SQ.at(id);      // (Grandma's list tells you what to do with her old place)
    if (!q && N.isEmpty(id) && N.canList(id) && !(S.listed || {})[id] && !SL.selling(id)) out.push({ id: 'empty_' + id, text: 'Empty house', sub: at(id), rank: 40, lot: id, go: ui => menu(ui, id, 'rent') });      // nobody in it and not up for rent (Rook)
    if (q && !q.opening) out.push({ id: 'squat_' + id, text: 'Squatter', sub: at(id), urgent: true, rank: 5, lot: id, go: ui => menu(ui, id) });       // (the opening's own one is told by the opening)
    const lk = FX.lockoutOf(id); if (lk) out.push({ id: 'lock_' + id, text: G.senderName(lk.who) + "'s locked out", sub: at(id), urgent: true, rank: 3, lot: id, go: ui => menu(ui, id) });
    const dy = FX.dayOf(id); if (dy) out.push({ id: 'day_' + id, text: { lights: 'Lights to hang', snow: 'A walk to shovel', moving: 'A truck to load' }[dy.kind] || 'Something to do', sub: at(id), rank: 20, lot: id, go: ui => menu(ui, id) });
    const apps = N.appsFor(id); if (apps.length) out.push({ id: 'apps_' + id, text: many(apps.length, 'applicant', 'applicants'), sub: at(id), urgent: apps.some(a => a.until - S.day <= 0), rank: 30, lot: id, go: ui => menu(ui, id, 'rent') });
    const off = SL.on() ? SL.offers(id) : []; if (off.length) out.push({ id: 'offer_' + id, text: many(off.length, 'offer in', 'offers in'), sub: at(id), rank: 31, lot: id, go: ui => menu(ui, id, 'sell') });
  }
  return out;
});
// the opening's two houses, till you have them: one line, at the bottom
addTodo(function firstTwo() {
  const L = OP.guideOn() ? [] : OP.toBuy(); if (!L.length) return []; const [, id] = L[0], n = L.map(([w]) => G.cast(w).name + "'s place").join(' and ');
  return [{ id: 'first_two', text: n + (L.length > 1 ? ' are' : ' is') + ' for sale', sub: L.map(([, x]) => G.fmtMoney(G.priceOf(x))).join(' and '), rank: 90, lot: id, go: ui => { ui.estateSel = null; ui.tab('estate'); const r = document.querySelector(`#listPanel [data-lot="${id}"]`); if (r) r.click(); } }];
});
// the week after Grandma's list: three things to try
addTodo(function firstWeek() { return OP.weekTodo().map(x => Object.assign(x, { go: ui => x.k === 'crew' ? ui.toggleMenu('crew') : x.k === 'fixup' ? menu(ui, x.lot) : ui.setScreen('map') })); });
// somebody waiting for an answer, and new texts. A lease that's running out comes as a text, so that's where it takes you
const isLease = e => (e.replies || []).some(r => r.effects && r.effects.lease), LETTER = /^dyn_letter_/;
const PAPER = "There's a story in the paper";      // (it isn't a person)
addTodo(function texts() {
  const out = [], fresh = [];
  for (const who of Object.keys(S.msgs.pending)) {
    const ev = G.pendingList(who).map(G.findEvent).filter(Boolean); if (!ev.length) continue;
    const go = ui => ui.openThread(who), hid = (G.tdef(who) || {}).household, info = hid && S.hh && S.hh[hid];
    if (ev.some(isLease) && info) { const n = Math.max(0, info.until - S.day); out.push({ id: 'lease_' + who, text: G.senderName(who) + "'s lease is up " + (n < 1 ? 'today' : n < 2 ? 'tomorrow' : `in ${n} days`), sub: 'Phone', urgent: true, rank: 40 + n, go }); }
    if (!(LET && LET.open().some(x => x.from === who)) && ev.some(e => !isLease(e) && !(LET && LETTER.test(e.id)))) out.push(      // (one line for each person: their letter first)
{ id: 'text_' + who, text: who === 'paper' ? PAPER : G.senderName(who) + (S.msgs.unread[who] ? ' texted you' : ' is waiting for an answer'), sub: 'Phone', rank: 40, go });
  }
  for (const who in S.msgs.unread) if (S.msgs.unread[who] && !G.pendingList(who).length) fresh.push(who);
  if (fresh.length > 3) out.push({ id: 'texts', text: fresh.length + ' new texts', sub: 'Phone', rank: 60, go: ui => ui.tab('messages') });
  else for (const who of fresh) out.push({ id: 'text_' + who, text: who === 'paper' ? PAPER : G.senderName(who) + ' texted you', sub: 'Phone', rank: 60, go: ui => ui.openThread(who) });
  return out;
});
addTodo(function step() { return S.step && S.step.length ? [{ id: 'step', text: 'Something on your step', sub: 'Home', rank: 45, go: ui => ui.openStep() }] : []; });
addTodo(function businesses() {
  const out = [];
  for (const id of OWN.LIST) {
    if (!OWN.owns(id) || !OWN.rules(id)) continue; const R = OWN.rules(id), b = OWN.rec(id), o = R.own || {}, name = R.name;
    if (OWN.shutToday(id)) out.push({ id: 'shut_' + id, text: W.bizShut, sub: name, urgent: true, rank: 35, go: ui => ui.goBiz(id, 'sheet') });
    for (const m of b.broken || []) out.push({ id: 'broke_' + id + '_' + m, text: 'Broken: ' + m, sub: name, urgent: true, rank: 36, go: ui => ui.goBiz(id, 'sheet') });
    if (!o.fixed && OWN.shiftsOf(R).some(k => !o.shifts[k].needs && !OWN.staff(id).some(w => w.when === k))) out.push({ id: 'dark_' + id, text: 'A shift with nobody on it', sub: name, rank: 46, go: ui => ui.goBiz(id, 'hire') });      // (nights are up to you)
  }
  return out;
});
addTodo(function row() {
  const out = []; if (!S.cr) return out;
  for (const id of G.ROW.ids()) {
    const b = CR.rec(id); if (!b || !G.lot(id)) continue; const go = ui => ui.openHouse(id);
    b.bad.forEach((q, i) => out.push({ id: 'row_' + id + '_' + q.k + i, text: cap(CR.T.repairs.kinds[q.k].say), sub: at(id), urgent: true, rank: 20 + Math.max(0, 4 - (S.day - q.day)), lot: id, go }));
    if (b.units.some(u => u.offers)) out.push({ id: 'rown_' + id, text: 'Names to pick from', sub: at(id), rank: 32, lot: id, go });
  }
  return out;
});
addTodo(function shops() { return SHP.todo(); });      // (js/shops.js)

// letters that wait for an answer (the bank, Town Hall: js/letters.js, Fern's). Not there: the list does without them
let LET = null; const SAID = new Map();
export function useLetters(L) {
  LET = L && L.TODO && L.open ? L : null; if (!LET) return false;
  LET.TODO.add = x => { SAID.set(x.id, x); todoChanged(); }; LET.TODO.drop = id => { SAID.delete(id); todoChanged(); };
  todoChanged(); return true;
}
addTodo(function letters() { return LET ? LET.open().map(x => ({ id: 'letter_' + x.id, text: G.senderName(x.from) + ' is waiting for an answer', sub: 'Phone', rank: 38, go: ui => ui.openThread(x.from) })) : []; });

// ================================================================ Detective Tingle
export const T = { mode: 0 };
const NAMES = ['', 'My houses', 'For sale'];
// For Sale shows its half of the map with the yellow cubes, since the signs are gone from it
export const modeNow = () => { const ui = theUi(); return ui && ui.screen === 'estate' ? 2 : T.mode; };
const isLot = l => HD.current() === 'cedarvale' && CV.ready() && CV.isCv(l.id);
// is it yours: a house, a building on Commerce Row, a lot (or a house going up) in Cedarvale
export const isMine = l => G.owned(l.id) || CR.mine(l.id) || SHP.mine(l.id) || (isLot(l) && !!(CV.mine(l.id) || CV.job(l.id)));
export const isForSale = l => !isMine(l) && (S.sale[l.id] != null || CR.forSale(l.id) || SHP.forSale(l.id) || (isLot(l) && CV.open() && CV.emptyLot(l.id)));
const priceTag = l => (S.sale[l.id] != null ? G.priceOf(l.id) : CR.forSale(l.id) ? CR.price(l.id) : SHP.forSale(l.id) ? SHP.price(l.id) : CV.lotPrice(l.id));
export function needsYou(id, list = todoList()) { return !!SQ.at(id) || list.some(x => x.lot === id); }
// what gets a cube right now: [{ lot, kind: 'fine' | 'needs' | 'sale', price, today }]. Asked every picture, worked out about three times a second
let MARKS = [], markK = '';
export function marks(now) {
  const mode = modeNow(); if (!mode || !D.map || !S) return [];
  const t = performance.now(), k = mode + (D.map.hood || '') + S.day + S.owned.length; if (!now && k === markK && t - (markT || 0) < 350) return MARKS;
  markT = t; markK = k; const list = mode === 1 ? todoList() : null;
  MARKS = D.map.lots.filter(mode === 1 ? isMine : isForSale).map(l => mode === 1 ? { lot: l, kind: needsYou(l.id, list) ? 'needs' : 'fine' } : { lot: l, kind: 'sale', price: priceTag(l), today: S.today[l.id] != null }).sort((a, b) => a.lot.y - b.lot.y);
  return MARKS;
}
const COL = { fine: ['#43d65f', '#208a3c', '#b8ffc4'], needs: ['#f0483e', '#a52420', '#ffb3a8'], sale: ['#ffd23f', '#c98a10', '#fff0a8'] };
// the town goes a bit dark, the marked houses stay lit (mapview.js draw, before the street names). In strips, so two houses side by side stay one lit patch
export function under(m, ctx, k) {
  if (!modeNow()) return; const v = m.v, W0 = Math.ceil(v.W * k), H0 = Math.ceil(v.H * k), R = [];
  for (const { lot: l } of marks()) { const [x0, y0] = v.ws(l.x - 1, l.y - 1), [x1, y1] = v.ws(l.x + l.w + 1, l.y + l.h + 1), r = [Math.max(0, Math.round(x0 * k)), Math.max(0, Math.round(y0 * k)), Math.min(W0, Math.round(x1 * k)), Math.min(H0, Math.round(y1 * k))]; if (r[2] > r[0] && r[3] > r[1]) R.push(r); }
  ctx.fillStyle = 'rgba(24,22,60,.5)';
  const ys = [...new Set([0, H0, ...R.flatMap(r => [r[1], r[3]])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < ys.length; i++) {
    const a = ys[i], b = ys[i + 1]; let x = 0;
    for (const r of R.filter(q => q[1] <= a && q[3] >= b).sort((p, q) => p[0] - q[0])) { if (r[0] > x) ctx.fillRect(x, a, r[0] - x, b - a); x = Math.max(x, r[2]); }
    if (x < W0) ctx.fillRect(x, a, W0 - x, b - a);
  }
}
// the cubes and the prices, over the street names
export function over(m) {
  if (!modeNow()) return; const v = m.v, ctx = v.ctx, k = v.dpr, far = v.z < 1.6, u = (far ? 1.5 : 2.5) * k; v.screen();
  for (const { lot: l, kind, price, today } of marks()) {
    let [sx, sy] = v.ws(l.x + l.w / 2, l.y - 2); if (sx < -30 || sx > v.W + 30 || sy > v.H + 40 || v.ws(0, l.y + l.h)[1] < 10) continue;
    sy = Math.max(sy, cubeTop(v, far));      // a house at the very top of the map: its cube comes down onto the roof, it's never cut off
    cube(ctx, Math.round(sx * k), Math.round(sy * k - 8 * u), u, COL[kind]);
    if (price == null || far) continue;
    const bg = today ? '#ffd9c8' : '#fdf3d8', fg = today ? '#9c2a26' : INK, y = Math.round(sy * k - 8 * u) + 14 * u;
    if (today) m.tag(ctx, sx * k, y, 'Today only', bg, fg, k);
    m.tag(ctx, sx * k, y + (today ? 18 * k : 0), '$' + (price >= 1000 ? (price / 1000).toFixed(1).replace('.0', '') + 'k' : price), bg, fg, k);
  }
}
// how far down from the top of the map a cube has to sit to be whole
export const cubeTop = (v, far) => (far ? 1.5 : 2.5) * 12 + 4;
// a little cube in chunky squares: the outline, the left side, the right side, the top
function cube(ctx, x, y, u, [a, b, top]) {
  const R = (c, dx, dy, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + dx * u), Math.round(y + dy * u), Math.ceil(w * u), Math.ceil(h * u)); };
  [[-1, 2], [-3, 6], [-5, 10], [-3, 6], [-1, 2]].forEach(([dx, w], i) => R(INK, dx - 1, i - 3, w + 2, 1)); R(INK, -6, -1, 12, 7); R(INK, -4, 6, 8, 1); R(INK, -2, 7, 4, 1); R(INK, -1, -4, 2, 1);
  R(a, -5, 0, 5, 5); R(a, -4, 5, 4, 1); R(a, -2, 6, 2, 1); R(b, 0, 0, 5, 5); R(b, 0, 5, 4, 1); R(b, 0, 6, 2, 1);
  R(top, -1, -3, 2, 1); R(top, -3, -2, 6, 1); R(top, -5, -1, 10, 1); R(top, -3, 0, 6, 1); R(top, -1, 1, 2, 1);
}
// is this spot on the map (screen pixels, from its corner) kept for the magnifying glass and its label? The eye scenes ask (world/street.js)
export const buttonSpot = (v, x0, y0, x1, y1) => (x1 > v.W - 78 && y1 > v.H - 104) || (x1 > v.W - 230 && y1 > v.H - 156 && y0 < v.H && T.mode > 0);

// the button and its label
const LENS = ['....KKKKK.......', '...KWWWWWK......', '..KWCCCCCWK.....', '.KWCCLLCCCWK....', '.KWCLLCCCCWK....', '.KWCLCCCCCWK....', '.KWCCCCCCCWK....', '.KWCCCCCCCWK....', '..KWCCCCCWK.....', '...KWWWWWKK.....', '....KKKKKBBK....', '........KBBBK...', '.........KBBBK..', '..........KBBBK.', '...........KBBK.', '............KK..'];
const LC = { K: INK, W: '#e8e4f0', C: '#7fc6ec', L: '#e9f8ff', B: '#a8622e' };
export function setMode(n) { T.mode = ((n % 3) + 3) % 3; markT = 0; paint(); }
function paint() { const b = $('tingle'), l = $('tingleLab'); if (!b) return; b.className = 's' + T.mode; b.setAttribute('aria-label', 'Detective Tingle' + (T.mode ? ': ' + NAMES[T.mode] : '')); l.classList.toggle('hidden', !T.mode); l.innerHTML = '<small>Detective Tingle</small>' + NAMES[T.mode]; }
function buildButton() {
  const w = $('mapwrap'); if (!w || $('tingle')) return;
  const b = document.createElement('button'), c = document.createElement('canvas'), l = document.createElement('div'); b.id = 'tingle'; l.id = 'tingleLab'; c.width = c.height = 16; const x = c.getContext('2d');
  LENS.forEach((r, j) => [...r].forEach((ch, i) => { if (LC[ch]) { x.fillStyle = LC[ch]; x.fillRect(i, j, 1, 1); } }));
  b.appendChild(c); w.append(b, l); b.onclick = () => { uk.bump(b); setMode(T.mode + 1); }; paint();
}
// the "To do: N" button (it took the place of "N problems", and its id)
function button(ui) { const b = $('btnNextProblem'); if (!b) return; const g = S && ui.screen === 'map' && OP.guideOn() && OP.guideCount(), n = S && ui.screen === 'map' ? todoList().length : 0; b.classList.toggle('hidden', !n && !g); if (n || g) { const t = g ? `Grandma's list: ${g[0]} of ${g[1]}` : 'To do: ' + n; if (b.textContent !== t) b.textContent = t; } }

export function install(UI, MapView) {
  const P = UI.prototype, M = MapView.prototype; if (P.__calm) return; P.__calm = true;
  buildButton();
  const draw = M.draw; M.draw = function () {
    const r = draw.apply(this, arguments); if (!modeNow()) return r;
    try { over(this); if (this.street && this.street.drawTop && this.v.z >= 1.1) this.street.drawTop(this.v.ctx, this.v.dpr); } catch (e) { console.error(e); } return r;      // (an eye scene's eye stays on top)
  };
  const renderTop = P.renderTop; P.renderTop = function () { const r = renderTop.apply(this, arguments); try { button(this); } catch (e) { console.error(e); } return r; };
  P.openTodo = function () { if (!this.enterKind) this.enterKind = 'up'; this.setScreen('todo'); this.renderTodo(); };
  P.renderTodo = function () {
    const gd = OP.guideOn(), list = gd ? todoList().filter(x => !/^prob_/.test(x.id)) : todoList();
    this.putObj(`<div class="obj desk todo"><div class="scroll"><div class="pghead"><h2 class="grow">${gd ? "Grandma's list" : 'To do'}</h2><button class="xclose" id="tdClose" aria-label="Close"><img src="assets/ui/r7/red_x.png" alt=""><span>Close</span></button></div>
      ${gd ? OP.guideRows(this) : ''}${list.length ? `<div class="cl-paper">${list.map((x, i) => `<button class="cl-row" data-todo="${i}" data-tid="${esc(x.id)}"><i class="cl-dot ${x.urgent ? 'red' : 'yellow'}"></i><span class="t"><span class="name">${esc(x.text)}</span>${x.sub ? `<span class="sub">${esc(x.sub)}</span>` : ''}</span><span class="go">&#9654;</span></button>`).join('')}</div>` : ''}
      ${gd ? '<button class="gdskip" id="gdSkip">I know how this works</button>' : '<div class="sub tdend">That\'s everything for today.</div>'}</div></div>`);
    if (gd) { this.guideWire($('listPanel')); $('gdSkip').onclick = () => this.guideSkip(); }
    $('tdClose').onclick = () => this.closeMenu();
    $('listPanel').querySelectorAll('[data-todo]').forEach(b => b.onclick = () => { const x = list[+b.dataset.todo]; uk.bump(b); try { x.go(this); } catch (e) { console.error(e); } });
  };
  const L = './letters.js'; import(L).then(useLetters).catch(() => {});
}
