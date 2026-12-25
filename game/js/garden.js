// Your own garden (Nell, 2026-12-25; notes/eight/GARDEN.md). Raised beds out front at your home. One energy covers a whole day: hold the can over the dry beds, pull up what's
// ready, tap an empty bed and pick a seed. Nothing ever dies: a bed nobody watered grows half as fast. Words and numbers: data/garden.json; pictures: assets/sprites/junk_garden.png.
//   S.garden = { no: day you said not now }  or
//   S.garden = { since, n: how many beds, beds: [null | { k: crop, d: day planted, g: days it has grown, w: day last watered }], worked: day, week: [week, dollars sold], step: { day, who, what }, visit: { day, k, bed, done },
//                show: [{ k, lb, odd: [words, 1 to 5] | null, day }], fair: { y: year, big: place, odd: place }, won: { place: words }, paper: { day, what, i, shown }, n0: { picked, given, sold } }
// What you pick goes in S.bag as a gift (g_tomato and so on, js/social.js). Nothing is saved before Grandma's letter is answered. Every chance comes from the save's seed.
import { S, D } from './game.js';
import * as G from './game.js';
import * as SO from './social.js';
import * as LV from './levels.js';
import * as C from './clock.js';
import * as HD from './hoods.js';
import * as DE from './decorate.js';
import * as JUNK from './junk.js';
import * as letters from './letters.js';
import * as uk from './uikit.js';
import { FONT } from './pixel.js';
import { addTodo, todoChanged } from './calm.js';

let N = null, K = {}, T = {}, ODD = {}, RIV = {}, PAPER = [], ART = null;
const $ = id => document.getElementById(id), rnd = s => JUNK.rnd('garden:' + s), from = (a, s) => a[Math.floor(rnd(s) * a.length) % a.length];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), money = n => '$' + Math.round(n).toLocaleString('en-US');
const fill = (s, o = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, x) => (x in o ? o[x] : m)), W = (k, o) => fill(T[k], o);
const wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { return f.call(this, () => was.apply(this, a), ...a); }; };
const INK = '#2b2340', fr = n => ART && ART.frames[n];
const LAWN = { spring: ['#7cc35e', '#6aae50'], summer: ['#8cc850', '#78b040'], fall: ['#9cb85a', '#c8a040'], winter: ['#eef2f8', '#cfd8e8'] };

// ---------------------------------------------------------------- the save, and what a bed is doing
export const mine = () => (S && S.garden && S.garden.beds ? S.garden : null);
export const avail = () => !!(N && ART && S && S.day >= N.from_day && LV.level() >= N.level);
const rained = d => G.weatherOn(d) === 'rain', wetNow = b => !!b && (b.w === S.day || rained(S.day)), ripe = b => !!b && b.g >= K[b.k].days;
const daysLeft = b => Math.max(1, Math.ceil(K[b.k].days - b.g - 1e-6)), seedsNow = () => Object.keys(K).filter(k => K[k].when.includes(G.seasonNow()));
export const jobs = g => ({ dry: g.beds.filter(b => b && !ripe(b) && !wetNow(b)).length, ripe: g.beds.filter(ripe).length, empty: g.beds.filter(b => !b).length });
export function start() { if (mine()) return S.garden; S.garden = { since: S.day, n: N.beds[0][0], beds: Array(N.beds[0][0]).fill(null), worked: 0, show: [], n0: { picked: 0, given: 0, sold: 0 } }; letters.drop('garden'); G.save(); G.emit('change'); return S.garden; }
export const weekCap = () => { const r = S.owned.reduce((a, id) => a + (G.tenantsIn(id).length ? G.rentFor(id) : 0), 0); return Math.round(Math.max(N.cap_least, Math.min(N.cap_most, r * N.cap_share))); };
const week = () => Math.floor((S.day - 1) / 7), sold = () => { const g = mine(); return g && g.week && g.week[0] === week() ? g.week[1] : 0; };
export const inBag = () => Object.keys(K).filter(k => S.bag && S.bag['g_' + k] > 0).map(k => ({ k, n: S.bag['g_' + k] })), bagCount = () => inBag().reduce((a, x) => a + x.n, 0);
const fairDay = d => C.seasonOf(d) === N.fair[0] && C.seasonDay(d) === N.fair[1];
export const fairOn = () => { const g = N && mine(); return !!(g && fairDay(S.day) && S.day - g.since >= N.fair_garden_days); };
const fairDone = () => { const f = (mine() || {}).fair; return !!f && f.y === C.yearOf(S.day); };

// ---------------------------------------------------------------- overnight
function morning(day, news) {
  if (!N || !S) return; const g = mine();
  if (!g) { if (avail() && !S.garden && S.cash >= N.ask_cash && !(S.bank && (S.bank.loan || S.bank.gran)) && letters.ask('garden', { fun: true, isNew: true, days: N.letter_days })) letters.send('garden', { from: 'grandma', say: DE.homeDef().aloft ? T.grandma_up : DE.homeId() !== 'basement' ? T.grandma_away : T.grandma, days: N.letter_days, replies: [{ label: T.yes, then: DE.homeId() !== 'basement' ? T.yes_then_away : T.yes_then, do: 'yes' }, { label: T.no, then: T.no_then, do: 'no' }] }); return; }
  const wet = rained(day - 1); for (const b of g.beds) if (b && b.d < day) b.g = Math.round((b.g + (wet || b.w === day - 1 ? 1 : N.dry_grows)) * 10) / 10;
  if (g.step && g.step.day === day - 1) { const t = g.step.who; if (S.tenants[t] && S.tenants[t].house) { SO.gain(t, N.step_pts); news && news.push({ t: 'good', text: fill(from(T.step_news, 'news' + g.step.day), { who: G.cast(t).name, what: g.step.what }) }); } }
  if (news && fairDay(day + N.fair_ahead) && day + N.fair_ahead - g.since >= N.fair_garden_days) news.push({ t: 'good', text: T.fair_news });
  g.visit = null; const L = g.beds.map((b, i) => [b, i]).filter(([b]) => b && b.g / K[b.k].days >= .4);
  if (L.length && rnd('visit' + day) < N.visit) { const r = rnd('who' + day), k = r < .4 ? 'rabbit' : r < .72 || JUNK.boxHome() || !JUNK.numbers() ? 'goose' : 'raccoon', best = L.sort((a, b) => ripe(b[0]) - ripe(a[0]) || rnd('bed' + day + a[1]) - rnd('bed' + day + b[1]))[0]; g.visit = { day, k: k === 'rabbit' && DE.homeDef().aloft ? 'goose' : k, bed: best[1] }; }      // (no rabbit gets up to a fire escape or a balcony. The goose flies)
}
function front() { const p = N && (mine() || {}).paper; if (!p || S.day - p.day > 3 || (p.shown != null && p.shown !== S.day)) return null; p.shown = S.day; const s = PAPER[p.i % PAPER.length], o = { WHAT: p.what.toUpperCase(), what: p.what }; return { head: fill(s.head, o), story: fill(s.story, o), lot: (D.game.story_lots || {}).grandma }; }

// ---------------------------------------------------------------- doing things (the screen calls these; so do the tests)
export function work() { const g = mine(); if (g.worked === S.day) return true; if (!G.spendEnergy(N.work_energy)) return false; g.worked = S.day; G.passTime(20); G.save(); G.emit('change'); return true; }
export function water(i) { const b = mine().beds[i]; if (!b || wetNow(b)) return false; b.w = S.day; G.save(); return true; }
export function plantIn(i, k) { const g = mine(), c = K[k]; if (g.beds[i] || !seedsNow().includes(k) || S.cash < c.seed) return false; G.addCash(-c.seed); g.beds[i] = { k, d: S.day, g: g.soft && g.soft.bed === i ? N.rabbit_ahead : 0 }; if (g.soft && g.soft.bed === i) delete g.soft; G.save(); return true; }
export function pick(i) {
  const g = mine(), b = g.beds[i]; if (!ripe(b)) return null; const c = K[b.k], key = b.k + i + ':' + S.day, over = b.g - c.days;
  const lb = Math.round(c.lb * Math.min(N.big_most, 1 + over * N.big) * (.9 + rnd('lb' + key) * .24) * 10) / 10, odd = rnd('odd' + key) < N.odd_chance ? from(ODD[b.k], 'which' + key) : null;
  g.beds[i] = null; S.bag = S.bag || {}; S.bag['g_' + b.k] = (S.bag['g_' + b.k] || 0) + 1; g.n0.picked++;
  g.show = (g.show || []).filter(s => S.day - s.day < 112).concat({ k: b.k, lb, odd, day: S.day }); const top = g.show.slice().sort((x, y) => y.lb - x.lb).slice(0, 4), fun = g.show.filter(s => s.odd).sort((x, y) => y.odd[1] - x.odd[1]).slice(0, 4); g.show = g.show.filter(s => top.includes(s) || fun.includes(s));
  G.save(); return { k: b.k, lb, odd };
}
export function sell(k) { const g = mine(), id = 'g_' + k, p = K[k].sell; if (!(S.bag[id] > 0) || sold() + p > weekCap()) return 0; if (!--S.bag[id]) delete S.bag[id]; g.week = [week(), sold() + p]; g.n0.sold += p; G.addCash(p); G.save(); return p; }
export const nextBeds = () => { const g = mine(); return N.beds.find(([n]) => n > g.n) || null; };
export function moreBeds() { const g = mine(), x = nextBeds(); if (!x || S.cash < x[1]) return false; G.addCash(-x[1]); g.n = x[0]; while (g.beds.length < g.n) g.beds.push(null); G.save(); G.emit('change'); return true; }
export const stepFor = () => Object.keys(S.tenants).filter(t => S.tenants[t].house && G.owned(S.tenants[t].house) && JUNK.plain(t) && (JUNK.hhOf(t) ? JUNK.plainHome(JUNK.hhOf(t)) : false)).sort((a, b) => (S.tenants[a].pts || 0) - (S.tenants[b].pts || 0));
export const stepReady = () => { const g = mine(); return !(g.step && S.day - g.step.day < N.step_days); };
export function leaveBasket(t) {
  const g = mine(); if (!stepReady() || bagCount() < N.step_takes) return null; const got = []; for (let i = 0; i < N.step_takes; i++) { const L = inBag().sort((a, b) => got.filter(k => k === a.k).length - got.filter(k => k === b.k).length || b.n - a.n), k = L[0].k; got.push(k); if (!--S.bag['g_' + k]) delete S.bag['g_' + k]; }
  const w = [...new Set(got)].map(k => K[k].name.toLowerCase()), what = w.length > 1 ? w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1] : w[0]; g.step = { day: S.day, who: t, what }; g.n0.given++; G.save(); return what;
}
export function answerVisit(let_) {
  const g = mine(), v = g.visit; if (!v || v.done) return null; v.done = let_ ? 'let' : 'shoo'; const b = g.beds[v.bed];
  if (let_) { if (ripe(b)) g.beds[v.bed] = null; if (v.k === 'rabbit' && b && g.beds[v.bed]) b.g += N.rabbit_ahead; if (v.k === 'rabbit' && !g.beds[v.bed]) g.soft = { bed: v.bed }; if (v.k === 'goose') for (const q of g.beds) if (q) q.w = S.day; if (v.k === 'raccoon') JUNK.leaveAtHome('raccoon' + S.day); }
  G.save(); G.emit('change'); return from(T[v.k + (let_ ? '_let' : '_shoo')], 'said' + S.day);
}

// ---------------------------------------------------------------- pictures
const put = (c, n, x, y, w, h) => { const f = fr(n); if (f) c.drawImage(ART.img, f[0], f[1], f[2], f[3], x, y, w || f[2], h || f[3]); };
const stage = b => { const q = b.g / K[b.k].days; return q >= 1 ? 'g_' + b.k + '_2' : q >= .4 ? 'g_' + b.k + '_1' : q >= .12 ? 'sprout_1' : 'sprout_0'; };
const many = b => { const w = fr('g_' + b.k + '_2')[2]; return w >= 15 ? 1 : w >= 12 ? 2 : 3; };
function drawBed(c, b, x, y, o = {}) {      // x,y: the bed's corner, in the picture's own pixels
  const wet = o.wet != null ? o.wet : wetNow(b), bw = o.w || 36, bf = fr(wet ? 'bed_wet' : 'bed_dry'); if (bw >= 36) put(c, wet ? 'bed_wet' : 'bed_dry', x, y); else for (const [sx, dx, w] of [[0, 0, bw - 5], [bf[2] - 5, bw - 5, 5]]) c.drawImage(ART.img, bf[0] + sx, bf[1], w, bf[3], Math.round(x + dx), Math.round(y), w, bf[3]);      // (a shorter box, for a balcony: js/homes.js)
  if (b) { const n = stage(b), f = fr(n), m = bw < 20 ? 1 : /sprout/.test(n) ? 3 : bw < 36 ? Math.min(2, many(b)) : many(b); for (let i = 0; i < m; i++) { const cx = x + bw / 2 + (m === 1 ? 0 : m === 2 ? (i ? 8 : -8) : (i - 1) * 10), up = o.pull ? Math.round(o.pull) : 0, h = f[3] + (up ? Math.round(up * .5) : 0), py = y + (/sprout/.test(n) ? 9 : 13) - f[3] - up; put(c, n, Math.round(cx - f[2] / 2) + (o.sway ? Math.round(Math.sin(o.sway + i) * .6) : 0), py, f[2], h); } }
  if (o.frame) put(c, 'bed_frame', x, y - 2);
}
// at home: two beds each side of the path, then a second row
export function homeSpots(H) {
  const f = H.plan && H.plan.front && H.plan.front[0], g = mine(); if (!f || !g) return []; const L = [], own = DE.homeDef().garden;
  if (own) return own.slice(0, g.n).map(([x, y, w]) => [12 + x, H.OY + y, w]);      // your own place: its own two or three spots
  for (let i = 0; i < g.n; i++) { const side = i % 2 ? 1 : -1, col = Math.floor(i % 4 / 2), row = Math.floor(i / 4); L.push([Math.round(side > 0 ? f.x + 9 + col * 37 : f.x - 45 - col * 37), H.bottom + 13 + row * 26]); } return L;
}
function yard(H, ctx, items) {
  const g = H.home && ART && mine(); if (!g) return; const cold = G.seasonNow() === 'winter';
  homeSpots(H).forEach(([x, y, w], i) => { const b = g.beds[i]; items.push({ y: y + 14, f: () => { drawBed(ctx, b, x, y, { frame: cold && b && !w, w }); const v = g.visit; if (v && !v.done && v.bed === i) { const n = v.k + '_' + (!uk.still() && Math.floor(H.t * 1.4) % 5 === 0 ? 1 : 0), f = fr(n); put(ctx, n, x + Math.round(((w || 36) - f[2]) / 2), y + 8 - f[3]); } } }); });
}
function tapHome(H, x, y) { const g = H.home && ART && mine(); if (!g) return false; const m = 3; if (!homeSpots(H).some(([a, b, w]) => x >= a - m && x <= a + (w || 36) + m && y >= b - 12 && y <= b + 19 + m)) return false; uk.sfx('pop'); open(H.ui); return true; }

// ---------------------------------------------------------------- the garden, close up
const css = `#overlay.gd-on{padding:0;display:block}#overlay.gd-on.hidden{display:none}#overlay.gd-on::before{display:none}#overlay.gd-on>.gd{position:absolute;inset:0;margin:0;overflow:hidden;background:#8cc850}.gd canvas.gd-cv{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none}.gd-top{position:absolute;left:0;right:0;top:0;height:54px;display:flex;align-items:center;gap:8px;padding:4px 8px;background:#fdf3d8;border-bottom:3px solid var(--ink)}.gd-top .name{flex:1 1 auto;font-size:var(--f3)}.gd-top .btn{min-height:44px;min-width:76px}
.gd-tray{position:absolute;left:8px;right:8px;bottom:92px;background:#fdf3d8;border:3px solid var(--ink);border-radius:10px;padding:8px;box-shadow:0 4px 0 rgba(43,35,64,.35)}.gd-tray .btn{min-height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:18px;gap:1px}.gd-tray .btn .sub,.gd-sheet .btn .sub{color:inherit;opacity:.85;font-size:var(--f1)}.gd-say{min-height:42px;line-height:21px;display:flex;align-items:center;justify-content:center;text-align:center;margin-bottom:6px}.gd-two{display:flex;gap:6px}.gd-two .btn{flex:1 1 0;min-width:0}
.gd-seeds{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.gd-seed .sub{font-size:var(--f1);line-height:14px}.gd-seed{min-height:58px;padding:2px 1px;margin:0;font:inherit;font-size:var(--f1);line-height:15px;color:var(--ink);background:#fff;border:2px solid var(--ink);border-radius:6px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;cursor:pointer}.gd-seed[disabled]{opacity:.45}.gd-seed:active{background:#ffeeb0}.gd-seed canvas{margin-bottom:1px}.gd-sheet{position:absolute;left:8px;right:8px;top:60px;bottom:92px;background:#fdf3d8;border:3px solid var(--ink);border-radius:10px;padding:8px;display:flex;flex-direction:column}
.gd-sheet .hlist{flex:1 1 auto;overflow-y:auto;touch-action:pan-y;min-height:0;margin:6px 0}.gd-row{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:4px 6px;margin:0;font:inherit;color:var(--ink);text-align:left;background:#fffaf0;border:0;border-bottom:2px dashed #d8c9a4}button.gd-row{cursor:pointer}button.gd-row:active{background:#fff0c0}.gd-row .grow{flex:1 1 auto;min-width:0}.gd-row .btn{min-height:44px}.gd-row canvas{flex:0 0 auto}.gd-row .pic{width:40px;text-align:center}.gd-sheet .btn.wide{min-height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:18px}.gd-fly{position:absolute;left:0;top:0;pointer-events:none;z-index:5}.gd-rib{display:flex;gap:12px;align-items:center;justify-content:center;margin:6px 0}.gd-home{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;text-align:left;font:inherit;color:var(--ink);cursor:pointer}`;
function icon(n, z = 2) { const f = fr(n), c = document.createElement('canvas'); c.width = f[2] * z; c.height = f[3] * z; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(ART.img, f[0], f[1], f[2], f[3], 0, 0, f[2] * z, f[3] * z); c.style.width = c.width + 'px'; return c; }
const icons = root => root.querySelectorAll('[data-pic]').forEach(e => e.replaceChildren(icon(e.dataset.pic, +(e.dataset.z || 2))));
let live = 0; export const now = { lay: null, sel: -1 };      // (now: where everything is, for the test page)
export function open(ui) {
  if (!avail() && !mine()) return; const g = start(), me = ++live, o = $('overlay'); o.className = 'gd-on'; o.innerHTML = `<div class="gd"><canvas class="gd-cv" id="gdCv"></canvas><div class="gd-top"><div class="name">${esc(T.title)}</div><button class="btn gray" id="gdBack">${esc(T.back)}</button></div><div class="gd-tray" id="gdTray"></div></div>`;
  const root = o.querySelector('.gd'), cv = $('gdCv'), c = cv.getContext('2d'), on = () => me === live && cv.isConnected && !o.classList.contains('hidden'), t0 = performance.now(), ok = () => performance.now() - t0 > 350;
  let sel = -1, say = '', mode = '', hold = null, fills = {}, last = performance.now(), leaving = null, puff = []; const rainy = rained(S.day), cold = G.seasonNow() === 'winter', night = S.energy <= 0 && g.worked !== S.day;
  const layout = () => {
    const w = root.clientWidth, h = root.clientHeight, d = Math.min(3, window.devicePixelRatio || 1); if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const rows = Math.ceil(g.n / 2), top = 62, low = h - 92 - (h < 700 ? 158 : 172), st = d >= 2 ? .5 : 1, pitch = 31;
    const s = Math.max(2, Math.floor(Math.min((w - 24) / 77, (low - top) / (rows * pitch + 4), 5) / st) * st), x0 = (w - 77 * s) / 2, tr = $('gdTray'), y1 = top + Math.max(0, (low - top - rows * pitch * s) / 2) + 14 * s, y0 = y1 - Math.max(0, y1 + ((rows - 1) * pitch + 22) * s - (tr && tr.offsetHeight ? tr.offsetTop : h)); return (now.lay = { w, h, d, s, beds: g.beds.map((b, i) => [x0 + (i % 2) * 41 * s, y0 + Math.floor(i / 2) * pitch * s]), pitch });
  };
  const bedAt = (x, y) => { const L = layout(); return L.beds.findIndex(([a, b]) => x >= a - 2 * L.s && x <= a + 38 * L.s && y >= b - 11 * L.s && y <= b + 20 * L.s); };
  const visit = () => (g.visit && g.visit.day === S.day && !g.visit.done ? g.visit : null), worked = () => g.worked === S.day;
  function tray() {
    if (!on()) return; const t = $('gdTray'), v = visit(), j = jobs(g), need = j.dry + j.ripe + j.empty; let m;
    if (v) { m = 'visit'; t.innerHTML = `<div class="gd-say">${esc(fill(from(T[v.k + '_here'], 'here' + S.day), { crop: K[g.beds[v.bed].k].name.toLowerCase() }))}</div><div class="gd-two"><button class="btn purple" id="gdShoo">${esc(T.shoo)}</button><button class="btn green" id="gdLet">${esc(T.let)}</button></div>`; $('gdShoo').onclick = () => guest(false); $('gdLet').onclick = () => guest(true); }
    else if (sel >= 0 && worked()) { m = 'seeds'; t.innerHTML = `<div class="gd-seeds">${seedsNow().map(k => `<button class="gd-seed" data-k="${k}" ${S.cash >= K[k].seed ? '' : 'disabled'}><span data-pic="p_${k}" data-z="2"></span>${esc(K[k].name)}<span class="sub">${esc(W('seed_sub', { days: K[k].days, money: money(K[k].seed) }))}</span></button>`).join('')}</div>`; icons(t); t.querySelectorAll('.gd-seed').forEach(b => { b.onclick = () => { if (ok()) sow(b.dataset.k); }; }); }
    else {
      m = 'main'; const line = say || (!worked() && need ? (S.energy < N.work_energy ? T.no_energy : rainy && !j.ripe && !j.empty ? T.rain : T.how_look) : j.ripe ? T.how_ripe : j.dry ? T.how_dry : j.empty ? T.how_empty : rainy && !worked() ? T.rain : T.how_done), nb = nextBeds();
      t.innerHTML = `<div class="gd-say">${esc(line)}</div>${!worked() && need ? `<button class="btn green wide" id="gdGo" ${S.energy < N.work_energy ? 'disabled' : ''}>${esc(T.go)}<span class="sub">${esc(T.go_sub)}</span></button>` : ''}<div class="gd-two" style="margin-top:6px"><button class="btn gold" id="gdBag">${esc(T.basket)}${bagCount() ? ' (' + bagCount() + ')' : ''}</button>${nb ? `<button class="btn navy" id="gdMore" ${S.cash >= nb[1] ? '' : 'disabled'}>${esc(W('more', { money: money(nb[1]) }))}</button>` : ''}</div>`;
      if ($('gdGo')) $('gdGo').onclick = () => { if (!ok()) return; if (!work()) { uk.sfx('nope'); return; } uk.sfx('pop'); uk.buzz(8); say = ''; nextEmpty(false); tray(); }; $('gdBag').onclick = () => { if (ok()) bag(); };
      if ($('gdMore')) $('gdMore').onclick = () => { if (!ok() || !moreBeds()) return; uk.sfx('hammer_tap'); setTimeout(() => uk.sfx('hammer_tap'), 160); say = DE.homeDef().aloft ? T.more_got_up : T.more_got; tray(); };
    } if (m !== mode) { mode = m; uk.enter(t, 'up'); }
  }
  const nextEmpty = go => { const j = jobs(g); sel = go || (!j.dry && !j.ripe) ? g.beds.findIndex(b => !b) : -1; now.sel = sel; };
  function sow(k) { if (!plantIn(sel, k)) { uk.sfx('nope'); return; } uk.sfx('drop'); uk.buzz(6); puff.push({ i: sel, t: performance.now() }); say = K[k].line; nextEmpty(true); tray(); }
  function guest(let_) { if (!ok()) return; const v = visit(); if (!v) return; const l = answerVisit(let_); leaving = { k: v.k, bed: v.bed, t: performance.now(), let_ }; uk.sfx(let_ ? (v.k === 'goose' ? 'splash' : 'crunch') : 'broom_swish'); say = l; tray(); }
  function got(i) {
    const p = pick(i); if (!p) return; uk.sfx('pop'); uk.sfx('leaf_rustle', { vol: .5 }); uk.buzz([8, 30, 12]); const L = layout(), [x, y] = L.beds[i], b = $('gdBag') || $('gdTray'), r = b.getBoundingClientRect(), q = root.getBoundingClientRect(), f = icon('p_' + p.k, Math.max(2, Math.round(L.s))); f.className = 'gd-fly'; root.appendChild(f); const x0 = x + 18 * L.s - f.width / 2, y0 = y - 14 * L.s, x1 = r.left - q.left + r.width / 2 - f.width / 2, y1 = r.top - q.top + 4;
    if (uk.still()) f.remove(); else f.animate([{ transform: `translate(${x0}px,${y0}px) scale(1)` }, { transform: `translate(${x0}px,${y0 - 34}px) scale(1.25)`, offset: .3 }, { transform: `translate(${x1}px,${y1}px) scale(.5)` }], { duration: 620, easing: 'ease-in-out' }).onfinish = () => { f.remove(); uk.sfx('pickup', { vol: .5 }); uk.bump($('gdBag')); };
    puff.push({ i, t: performance.now() }); say = p.odd ? `${p.odd[0][0].toUpperCase() + p.odd[0].slice(1)}!` : `${K[p.k].one[0].toUpperCase() + K[p.k].one.slice(1)}, ${W('lb', { n: p.lb })}`; sel = -1; tray(); after();
  }
  const after = () => { const j = jobs(g); if (!j.dry && !j.ripe && worked()) { if (j.empty) { nextEmpty(true); setTimeout(() => { if (on() && !hold) tray(); }, 700); } else setTimeout(() => { if (on()) { say = ''; tray(); } }, 1400); } };
  // one finger: what it does depends on the bed that's under it
  cv.onpointerdown = e => { if (!ok() || visit()) return; const x = e.offsetX, y = e.offsetY, i = bedAt(x, y); if (y > root.clientHeight - 120) return; try { cv.setPointerCapture(e.pointerId); } catch (q) {}
    if (!worked()) { if (i >= 0) { if (g.beds[i]) { say = tell(i); tray(); } uk.bump($('gdGo')); } return; } const b = i >= 0 ? g.beds[i] : null; hold = { x, y, x0: x, y0: y, t: performance.now(), i, k: b && ripe(b) ? 'pull' : i >= 0 && !b ? 'plant' : 'water', pull: 0 }; };
  cv.onpointermove = e => { if (!hold) return; hold.x = e.offsetX; hold.y = e.offsetY; if (hold.k === 'pull') { hold.pull = Math.max(0, Math.min(44, hold.y0 - hold.y)); if (hold.pull >= 34) { const i = hold.i; hold = null; got(i); } } else if (hold.k === 'plant' && Math.hypot(hold.x - hold.x0, hold.y - hold.y0) > 14) hold.k = 'water'; };
  cv.onpointerup = cv.onpointercancel = e => { const h = hold; hold = null; if (!h || !on()) return; const quick = performance.now() - h.t < 350 && Math.hypot(h.x - h.x0, h.y - h.y0) < 14; if (e.type === 'pointercancel') return;
    if (h.k === 'pull' && quick) got(h.i); else if (h.k === 'plant' && quick) { sel = now.sel = h.i; uk.sfx('tap'); tray(); } else if (h.k === 'water' && quick && h.i >= 0 && g.beds[h.i]) { if (!wetNow(g.beds[h.i])) finish(h.i); else { say = tell(h.i); tray(); } } };
  const tell = i => { const b = g.beds[i]; return b ? `${K[b.k].name}: ${ripe(b) ? T.ready : daysLeft(b) === 1 ? T.days_1 : W('days_n', { n: daysLeft(b) })}` : ''; };
  function finish(i) { if (!water(i)) return; delete fills[i]; uk.sfx('watering_can', { vol: .7 }); uk.buzz(6); say = ''; tray(); after(); }
  function draw(t) {
    if (!on()) return; JUNK.tick(draw); if (window.__freeze) return; const dt = Math.min(.05, (t - last) / 1000); last = t; const L = layout(), s = L.s, k = s * L.d, col = LAWN[G.seasonNow()] || LAWN.spring; c.setTransform(L.d, 0, 0, L.d, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = col[0]; c.fillRect(0, 0, L.w, L.h); c.fillStyle = col[1]; for (let i = 0; i < 130; i++) c.fillRect(Math.round((i * 97) % L.w / s) * s, Math.round((i * 61) % L.h / s) * s, s, s * 2);
    if (hold && hold.k === 'water') { const i = bedAt(hold.x, hold.y), b = i >= 0 && g.beds[i]; if (b && !ripe(b) && !wetNow(b)) { fills[i] = (fills[i] || 0) + dt / N.water_secs; if (fills[i] >= 1) finish(i); } }
    c.setTransform(k, 0, 0, k, 0, 0);
    L.beds.forEach(([x, y], i) => { const b = g.beds[i], X = x / s, Y = y / s, h = hold && hold.k === 'pull' && hold.i === i ? hold : null, P = puff.find(p => p.i === i && t - p.t < 260); c.fillStyle = 'rgba(43,35,64,.18)'; c.fillRect(X + 1, Y + 18, 35, 2); if (sel === i && worked()) { c.fillStyle = '#fff'; c.fillRect(X - 1, Y - 1, 38, 21); } drawBed(c, b, X, Y + (P && !uk.still() ? 1 : 0), { pull: h ? h.pull / s : 0, sway: b && ripe(b) && !uk.still() ? t / 500 + i : 0, frame: cold && b && !h && !ripe(b) }); if (fills[i] > 0 && b && !wetNow(b)) { c.globalAlpha = Math.min(1, fills[i]); c.save(); c.beginPath(); c.rect(X, Y + 8, 36, 11); c.clip(); put(c, 'bed_wet', X, Y); c.restore(); c.globalAlpha = 1; drawBed0(b, X, Y); } });
    const v = visit(), gone = leaving && t - leaving.t < 900 ? leaving : null, who = v ? { k: v.k, bed: v.bed } : gone;
    if (who) { const [x, y] = L.beds[who.bed], q = gone ? (t - gone.t) / 900 : 0, step = gone && !uk.still() ? Math.round(q * 150) : 0, hop = gone ? Math.abs(Math.sin(q * 14)) * 5 : 0, n = who.k + '_' + (gone && who.k === 'rabbit' ? 2 : Math.floor(t / 420) % 4 === 0 ? 1 : 0), f = fr(n), dir = who.k === 'rabbit' ? 1 : -1; put(c, n, Math.round(x / s + 18 - f[2] / 2 + step * dir), Math.round(y / s + 9 - f[3] - hop)); }
    c.setTransform(L.d, 0, 0, L.d, 0, 0); c.font = '16px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'center';
    L.beds.forEach(([x, y], i) => { const b = g.beds[i]; if (!b && !worked()) return; const w = !b ? T.plant : ripe(b) ? T.ready : daysLeft(b) === 1 ? T.days_1 : W('days_n', { n: daysLeft(b) }), tw = Math.ceil(c.measureText(w).width) + 12, bx = Math.round(x + 18 * s - tw / 2), by = Math.round(y + 19 * s - 9); c.fillStyle = INK; c.fillRect(bx - 2, by - 2, tw + 4, 22); c.fillStyle = !b ? '#fff' : ripe(b) ? '#ffe07a' : wetNow(b) ? '#a9cdf2' : '#fdf3d8'; c.fillRect(bx, by, tw, 18); c.fillStyle = INK; c.fillText(w, bx + tw / 2, by + 9); });
    if (rainy && !uk.still()) { c.fillStyle = 'rgba(120,160,220,.6)'; for (let i = 0; i < 46; i++) c.fillRect((i * 83 + t * .05) % L.w, (i * 137 + t * .55) % L.h, 2, 9); } if (night) { c.fillStyle = 'rgba(24,26,70,.38)'; c.fillRect(0, 0, L.w, L.h); }
    if (hold && hold.k === 'water') { c.setTransform(k, 0, 0, k, 0, 0); const i = bedAt(hold.x, hold.y), b = i >= 0 && g.beds[i], pour = b && !ripe(b) && !wetNow(b), x = Math.round(hold.x / s) - 4, y = Math.round(hold.y / s) - 22; put(c, pour ? 'can_pour' : 'can', x, y); if (pour) put(c, 'drops_' + (Math.floor(t / 90) % 2), x - 4, y + 13); }
    puff = puff.filter(p => t - p.t < 400);
  }
  const drawBed0 = (b, X, Y) => { const n = stage(b), f = fr(n), m = /sprout/.test(n) ? 3 : many(b); for (let i = 0; i < m; i++) put(c, n, Math.round(X + 18 + (m === 1 ? 0 : m === 2 ? (i ? 8 : -8) : (i - 1) * 10) - f[2] / 2), Y + (/sprout/.test(n) ? 9 : 13) - f[3]); if (cold) put(c, 'bed_frame', X, Y - 2); };
  function sheet(html) { let q = root.querySelector('.gd-sheet'); if (!q) { q = document.createElement('div'); q.className = 'gd-sheet'; root.appendChild(q); uk.enter(q, 'up'); } q.innerHTML = html; icons(q); return q; }
  const shut = () => { const q = root.querySelector('.gd-sheet'); if (q) q.remove(); tray(); };
  function bag() {
    const L = inBag(), cap = weekCap() - sold(), few = bagCount() < N.step_takes, wait = !stepReady(), none = !stepFor().length;
    const q = sheet(`<div class="name" style="font-size:var(--f3)">${esc(T.basket)}</div><div class="sub">${esc(L.length ? T.basket_note : T.basket_empty)}</div><div class="hlist">${L.map(x => `<div class="gd-row"><span class="pic" data-pic="p_${x.k}"></span><div class="grow"><div class="name">${esc(K[x.k].name)}${x.n > 1 ? ' x' + x.n : ''}</div></div><button class="btn small gold" data-sell="${x.k}" ${K[x.k].sell <= cap ? '' : 'disabled'}>${esc(W('sell', { money: money(K[x.k].sell) }))}</button></div>`).join('')}</div>${L.length ? `<div class="sub" id="gdCap">${esc(cap >= 2 ? W('sell_left', { money: money(cap) }) : T.sell_full)}</div>` : ''}<button class="btn purple wide" id="gdStep" ${few || wait || none ? 'disabled' : ''}>${esc(T.step)}<span class="sub">${esc(wait ? T.step_wait : few ? T.step_few : none ? T.step_none : T.step_sub)}</span></button><button class="btn gray wide" id="gdShut" style="margin-top:6px">${esc(T.back)}</button>`);
    $('gdShut').onclick = shut; $('gdStep').onclick = who; q.querySelectorAll('[data-sell]').forEach(b => { b.onclick = () => { if (sell(b.dataset.sell)) { uk.sfx('coin'); bag(); } else uk.sfx('nope'); }; });
  }
  function who() {
    const q = sheet(`<div class="name" style="font-size:var(--f3)">${esc(T.step_who)}</div><div class="hlist">${stepFor().slice(0, 12).map(t => `<button class="gd-row" data-t="${esc(t)}"><span data-portrait="${esc(t)}"></span><span class="grow"><span class="name" style="display:block">${esc(G.cast(t).name)}</span>${ui.heartsHtml(t)}</span></button>`).join('')}</div><button class="btn gray wide" id="gdShut">${esc(T.back)}</button>`); ui.faces(q, 40, 40); $('gdShut').onclick = bag;
    q.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { const w = leaveBasket(b.dataset.t); if (!w) return bag(); uk.sfx('doorbell'); setTimeout(() => uk.sfx('step_run'), 250); sheet(`<div class="gd-rib" style="flex:1 1 auto"><span data-pic="basket_front" data-z="4"></span></div><div class="gd-say">${esc(from(T.step_done, 'left' + S.day))}</div><button class="btn green wide" id="gdShut">${esc(T.back)}</button>`); $('gdShut').onclick = shut; }; });
  }
  $('gdBack').onclick = () => { if (!ok()) return; live++; ui.closeModal(); o.className = 'hidden'; o.innerHTML = ''; G.save(); G.emit('change'); todoChanged(); if (ui.atHome) ui.renderHousePanel(); };
  if (worked()) nextEmpty(false); tray(); draw(performance.now());
}

// ---------------------------------------------------------------- the garden table, one day a year
const rivals = c => { const y = C.yearOf(S.day); return RIV[c].map((r, i) => [rnd('riv' + c + y + i), r]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([q, [who, what, n]]) => ({ who, what, n: c === 'big' ? Math.round(n * (.85 + q * .4) * 10) / 10 : n })).sort((a, b) => b.n - a.n); };
export const entries = c => { const L = ((mine() || {}).show || []).filter(s => S.day - s.day < 112 && (c === 'big' || s.odd)); return L.sort((a, b) => (c === 'big' ? b.lb - a.lb : b.odd[1] - a.odd[1])).slice(0, 3); };
export function enter(c, e) {      // everybody's numbers are on the table before you choose
  const g = mine(), y = C.yearOf(S.day), n = c === 'big' ? e.lb : e.odd[1], place = 1 + rivals(c).filter(r => r.n > n).length; g.fair = g.fair && g.fair.y === y ? g.fair : { y }; g.fair[c] = place; const what = c === 'big' ? `${K[e.k].one}, ${W('lb', { n: e.lb })}` : e.odd[0];
  if (place <= 3) { const h = DE.ensureHome(); h.box.push({ uid: 'h' + h.nextId++, k: 'grdn_ribbon_' + place, m: 'keep', c: '' }); g.won = Object.assign(g.won || {}, { [place]: what }); if (place === 1) g.paper = { day: S.day, i: Math.floor(rnd('p' + y + c) * PAPER.length), what: K[e.k].one.replace(/^(a|an|three) /, '') }; } G.save(); return { place, what };
}
export function openFair(ui) {
  if (!fairOn() || fairDone()) return; const me = ++live, t0 = () => { ready = performance.now() + 350; }; let ready = 0; const g = mine();
  const show = html => { ui.modal(html); const m = $('overlay').querySelector('.modal'); m.style.marginBottom = '84px'; m.style.maxHeight = 'calc(100% - 92px)'; icons(m); t0(); }, tap = (e, f) => { if (e) e.onclick = () => { if (me === live && performance.now() > ready) f(); }; };
  const score = (c, n) => (c === 'big' ? `<span style="white-space:nowrap">${esc(W('lb', { n }))}</span>` : `<span class="stars">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`), done = () => { g.fair = g.fair && g.fair.y === C.yearOf(S.day) ? g.fair : { y: C.yearOf(S.day) }; G.save(); ui.closeModal(); todoChanged(); G.emit('change'); };
  const round = c => {
    const E = entries(c), R = rivals(c); if (!E.length && c === 'odd') return done();
    const low = window.innerHeight < 700; show(`${low ? '' : '<div class="gd-rib"><span data-pic="table" data-z="3"></span></div>'}<h2 style="text-align:center">${esc(T[c === 'big' ? 'fair_big' : 'fair_odd'])}</h2>${low ? '' : `<div class="sub" style="text-align:center">${esc(T.fair_sub)}</div>`}<div class="cl-paper" style="padding:2px 6px">${R.map(r => `<div class="gd-row" style="min-height:44px"><span class="grow">${esc(r.who)}<span class="sub" style="display:block">${esc(r.what)}</span></span>${score(c, r.n)}</div>`).join('')}</div><div class="name" style="margin-top:6px">${esc(E.length ? T.fair_pick : '')}</div>${E.length ? '' : `<div class="sub">${esc(T.fair_none)}</div>`}${E.map((e, i) => `<button class="gd-row" data-e="${i}" style="border:3px solid var(--ink);border-radius:8px;margin-top:4px${low ? ';min-height:46px;padding:0 6px' : ''}"><span class="pic" data-pic="p_${e.k}"></span><span class="grow">${esc(c === 'big' ? K[e.k].one : e.odd[0])}</span>${score(c, c === 'big' ? e.lb : e.odd[1])}</button>`).join('')}<button class="btn gray wide" id="gdSkip" style="margin-top:8px;min-height:46px">${esc(T.fair_skip)}</button>`);
    $('overlay').querySelectorAll('[data-e]').forEach(b => tap(b, () => judged(c, E[+b.dataset.e]))); tap($('gdSkip'), () => (c === 'big' ? round('odd') : done()));
  };
  const judged = (c, e) => { const r = enter(c, e), L = r.place === 1 ? T['judge_' + c] : T.judge_lost; uk.sfx(r.place === 1 ? 'cheer' : 'cheer_small_B'); show(`<h2 style="text-align:center">${esc(T['fair_' + r.place])}</h2><div class="gd-rib">${r.place <= 3 ? `<span data-pic="ribbon_${r.place}" data-z="6"></span>` : ''}<span data-pic="p_${e.k}" data-z="5"></span></div><div class="bub">${esc(from(L, 'judge' + c + S.day))}</div>${r.place <= 3 ? `<div class="sub" style="text-align:center;margin-top:6px">${esc(T.fair_got)}</div>` : ''}<button class="btn green wide" id="gdOk" style="margin-top:8px;min-height:46px">${esc(T.back)}</button>`); if (r.place === 1) uk.confetti(ui.fx, { n: 60 }); tap($('gdOk'), () => (c === 'big' ? round('odd') : done())); };
  round('big');
}
const TABLE = [574, 742];      // in front of Town Hall, on the map
const tableOn = () => ART && fairOn() && HD.current() === 'midtown';

// ---------------------------------------------------------------- putting it in the game
export function installHouse(HouseView, MapView) {
  if (!N) return; const V = HouseView.prototype, M = MapView.prototype;
  wrap(V, 'drawHomeItem', function (was, ctx, it) { if (!/^grdn_/.test(it.hk || '') || !fr(it.hk.slice(5))) return was(); put(ctx, it.hk.slice(5), it.x, it.y); });
  wrap(V, 'homeTap', function (was, x, y) { return !this.spark && this.hitTenant(x, y) !== this.me && tapHome(this, x, y) ? undefined : was(); });
  wrap(V, 'buildGrid', function (was) { const r = was(); if (this.home && this.plan && mine()) for (const [x, y, w] of homeSpots(this)) this.grid.block(x + 1, y + 4, x + (w || 36) - 1, y + 19); return r; });
  wrap(M, 'drawShelter', function (was, ctx) { const r = was(); if (tableOn()) put(ctx, 'table', TABLE[0], TABLE[1]); return r; });
  wrap(M, 'tap', function (was, x, y) { if (tableOn() && !fairDone() && this.v.z >= .9) { const [a, b] = this.v.ws(TABLE[0] + 18, TABLE[1] + 11); if (Math.abs(a - x) < Math.max(24, 18 * this.v.z) && Math.abs(b - y) < Math.max(24, 12 * this.v.z)) { uk.sfx('pop'); return openFair(this.ui); } } return was(); });
}
export function install(UI) {
  if (!N) return; const P = UI.prototype;
  wrap(P, 'renderHomePanel', function (was) {
    const r = was(), el = $('housePanel'), at = el && el.querySelector('.btns3'); if (!at || !avail() || el.querySelector('#gdRow')) return r; const g = mine(), j = g && jobs(g), sub = !g ? DE.homeDef().garden_new || T.row_new : [j.ripe && W('row_ripe', { n: j.ripe }), j.dry && W('row_dry', { n: j.dry })].filter(Boolean).join(', ') || (g.beds.some(Boolean) ? T.row_fine : T.row_empty);
    at.insertAdjacentHTML('afterend', `<button class="card gd-home" id="gdRow"><span data-pic="p_tomato"></span><span class="grow"><span class="name" style="display:block">${esc(T.row)}</span><span class="sub">${esc(sub)}</span></span></button>`); icons($('gdRow')); $('gdRow').onclick = () => { const fresh = !mine(); if (fresh) { start(); letters.done('garden'); if (this.house && this.house.home) this.house.buildGrid(); } uk.sfx('tap'); open(this); }; return r;
  });
}
function todo() { return N && fairOn() && !fairDone() ? [{ id: 'garden_fair', text: T.fair_todo, sub: T.fair_todo_sub, rank: 70, go: ui => { openFair(ui); } }] : []; }
export async function init() {
  const j = await fetch('data/garden.json').then(r => (r.ok ? r.json() : null)).catch(() => null); if (!j) return; const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'assets/sprites/' + j.art.image; }); if (!img) return;
  N = j.numbers; K = j.crops; T = j.text; ODD = j.odd; RIV = j.rivals; PAPER = j.paper; ART = j.art; ART.img = img; const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  if (D.gifts && D.gifts.items) for (const k in K) { const id = 'g_' + k; if (!D.gifts.items.some(i => i.id === id)) D.gifts.items.push({ id, name: K[k].name, price: K[k].sell, shop: 'garden', tags: K[k].tags, line: T.bag_name }); for (const t in D.gifts.tastes || {}) { if (/^lg_/.test(t)) continue; for (const w of ['love', 'like', 'dislike', 'hate']) { const L = D.gifts.tastes[t][w]; if (L && L.includes(K[k].same_as) && !L.includes(id)) L.push(id); } } }
  JUNK.homeThings(['ribbon_1', 'ribbon_2', 'ribbon_3'], 'grdn_', id => JUNK.piece(T[id], 'wall', fr(id).slice(2)));
  const ic = DE.PAGE.icon, hd = DE.PAGE.head; DE.PAGE.icon = (id, z = 2) => (/^ribbon_\d$/.test(id) ? icon(id, z) : ic(id, z)); DE.PAGE.head = k => (/^grdn_/.test(k) ? W('ribbon_line', { what: ((mine() || {}).won || {})[k.slice(-1)] || '' }) : hd(k));
  const y0 = G.EXTRA.yard; G.EXTRA.yard = (H, ctx, items) => { y0(H, ctx, items); try { yard(H, ctx, items); } catch (e) { console.error('garden', e); } };
  const f0 = G.MILES.front; G.MILES.front = () => (f0 && f0()) || front(); G.mornings.push(morning); addTodo(todo);
  letters.on('garden', w => { if (w === 'yes') start(); else if (!S.garden) S.garden = { no: S.day }; }); const U = LV.UNLOCKS[N.level]; if (U && T.unlock) U.push(['garden', T.unlock]);
}
export const numbers = () => N, crops = () => K, words = () => T, art = () => ART;
