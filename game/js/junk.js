// Junk left behind (Nell, 2026-12-24; notes/eight/JUNK.md). When regular people move out there is sometimes a box in one of the rooms. Tap it: one to three things,
// and for each one you keep it, sell it to Vinny, or find out whose it was. Words and numbers: data/junk.json; pictures: assets/sprites/junk_garden.png.
//   S.junk = { at: { lot: box }, home: box | null, seen: [thing], n: { left, kept, sold, right, wrong }, paper: { day, i, who, id, shown } }
//   box = { day, who: the name, from: address (once it's at your home), th: [{ id, l: looks used, f: 1 found the mark, a: 1 asked around, w: { o: whose, c: [four people], k: [[clue, word], [clue, word]] } }] }
// Nothing is saved before the first box, and all the chances come from the save's seed, never the game's own dice.
import { S, D } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as N1 from './newcomers.js';
import * as SO from './social.js';
import * as LV from './levels.js';
import * as C from './clock.js';
import * as PETS from './pets.js';
import * as DE from './decorate.js';
import * as uk from './uikit.js';
import { SP } from './sprites.js';
import { addTodo, todoChanged } from './calm.js';

let N = null, I = {}, T = {}, PAPER = [], ART = null;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const fill = (s, o = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, x) => (x in o ? o[x] : m));
const W = (k, o) => fill(T[k], o);
const num = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h | 0; };
export const rnd = s => C.hash(num('junk:' + s), (S && S.seed) || 1);
export const from = (a, s) => a[Math.floor(rnd(s) * a.length) % a.length];
const wrap = (o, k, f) => { const was = o[k]; o[k] = function (...a) { return f.call(this, () => was.apply(this, a), ...a); }; };
export const thing = id => I[id];
const say = id => (I[id].say || I[id].name).toLowerCase();
const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

// ---------------------------------------------------------------- the save
const st = () => { const j = S.junk || (S.junk = {}); j.at = j.at || {}; j.seen = j.seen || []; j.n = j.n || {}; return j; };
export const tick = f => (typeof location !== 'undefined' && /[?&]test=/.test(location.search) ? setTimeout(() => f(performance.now()), 16) : requestAnimationFrame(f));      // (a hidden test browser hardly ever asks for a frame, main.js does the same)
const count = k => { const n = st().n; n[k] = (n[k] || 0) + 1; };
export const boxAt = lot => (S && S.junk && S.junk.at && S.junk.at[lot]) || null;
export const boxHome = () => (S && S.junk && S.junk.home) || null;

// ---------------------------------------------------------------- who (never the real people, nobody's kids, none of the named friends or legends)
export function plainHome(h) { return !!h && !h.legend && !h.kids && !h.clean && !h.friend && !h.protected && !F.isProtected(h.id) && (h.people || []).every(p => plain(p.id)); }
export function plain(t) { const p = G.tdef(t) || {}; return !G.realOf(t) && !/^lg_/.test(t) && !F.isMinor(t) && !F.isProtected(t) && !p.minor && !p.child && !(p.age > 0 && p.age < 18); }
export const hhOf = t => { const h = (S.tenants[t] || {}).hh; return h ? N1.hhDef(h) : null; };

// ---------------------------------------------------------------- a box gets left
function movedOut(info) {
  if (!N || !info || S.day < N.from_day || LV.level() < N.level) return;
  const t = info.who, lot = info.house, tn = S.tenants[t], h = hhOf(t); if (!tn || !lot || !plainHome(h) || !G.owned(lot) || F.protectedLot(lot) || boxAt(lot)) return;
  if (S.day - (tn.since || 0) < N.lived_days) return;
  const key = h.id + ':' + S.day; if (rnd('left' + key) >= N.chance) return;
  put(lot, G.names(h.people.map(p => p.id)), key);
}
export function put(lot, who, key = lot + ':' + S.day, ids) {
  const j = st(), n = from(N.things, 'n' + key), th = [];
  for (let i = 0; i < (ids ? ids.length : n); i++) {
    let id = ids && ids[i];
    if (!id) {
      const mk = rnd('mark' + key + i) < 1 / N.marked_one_in, ok = k => !j.seen.includes(k) && !th.some(x => x.id === k); let L = Object.keys(I).filter(k => !!I[k].mark === mk && ok(k));
      if (!L.length) L = Object.keys(I).filter(k => !I[k].mark && !th.some(x => x.id === k)); id = from(L, 'thing' + key + i);
    }
    th.push({ id }); j.seen = j.seen.filter(k => k !== id).concat(id).slice(-N.seen_keep);
  }
  j.at[lot] = { day: S.day, who, th }; count('left'); todoChanged();
}
// one plain thing in a box by your own door (the raccoon in the garden, js/garden.js)
export function leaveAtHome(key) { if (!N) return; const j = st(), L = Object.keys(I).filter(k => !I[k].mark && I[k].price <= 12 && !j.seen.includes(k)), id = from(L.length ? L : Object.keys(I).filter(k => !I[k].mark), key); j.seen = j.seen.concat(id).slice(-N.seen_keep); if (j.home) j.home.th.push({ id, a: 2 }); else j.home = { day: S.day, who: '', from: null, th: [{ id, a: 2 }] }; todoChanged(); }
// somebody new moved in, or it isn't your house any more: the box is by your own door
function sweep() {
  const j = S && S.junk; if (!j || !j.at) return;
  for (const l in j.at) if (!G.owned(l) || G.tenantsIn(l).length) {
    const b = j.at[l]; delete j.at[l]; const a = (G.lot(l) || {}).address || '';
    if (j.home) { j.home.th = j.home.th.concat(b.th); if (j.home.from !== a) j.home.from = null; } else j.home = { day: S.day, who: b.who, from: a, th: b.th };
  }
}
const newest = () => { sweep(); const j = S && S.junk; if (!j) return null; let r = j.home ? { home: true, b: j.home } : null; for (const l in j.at || {}) if (!r || j.at[l].day > r.b.day) r = { lot: l, b: j.at[l] }; return r; };
function todo() {
  const x = N && newest(); if (!x || S.day - x.b.day >= N.todo_days) return [];
  return [{ id: 'junk', text: W(x.home ? 'todo_home' : 'todo'), sub: x.home ? W('todo_sub_home') : (G.lot(x.lot) || {}).address, rank: 80, go: ui => { if (x.home) ui.goHome(); else ui.openHouse(x.lot); } }];
}

// ---------------------------------------------------------------- the box in the house picture
const fr = n => ART && ART.frames[n], drawFr = (c, n, x, y) => { const f = fr(n); if (f) c.drawImage(ART.img, f[0], f[1], f[2], f[3], Math.round(x), Math.round(y), f[2], f[3]); return !!f; };
const boxHere = H => (!H.plan || !N || !S ? null : H.home ? boxHome() : G.tenantsIn(H.lotId).length ? null : boxAt(H.lotId));
const BW = 20, BH = 18;
function spot(H) {          // a clear bit of floor: off the paths, off the furniture, and you can still walk everywhere
  const b = boxHere(H); if (!b) { H.jk = null; return null; } if (H.jk && H.jk.plan === H.plan && H.jk.grid === H.grid) return H.jk.x == null ? null : H.jk;
  const g = H.grid, keep = H.keepZones(), its = H.plan.items.filter(i => i.layer !== 'floor' && i.layer !== 'wall' && i.w), L = [], walk = g.walk; H.jk = { plan: H.plan, grid: g };
  const look = pass => {      // 0: a proper room, clear all around   1: anywhere indoors, a little closer to things
    for (const r of H.rooms) {
      if (!pass && /bath|hall|closet|toilet/i.test(r.id + ' ' + (r.kind || ''))) continue; const m = pass ? 1 : 3;
      for (let y = r.y + r.face + (pass ? 8 : BH - 4); y < r.y + r.h - 2; y += pass ? 2 : 4) for (let x = r.x + BW / 2 + m; x < r.x + r.w - BW / 2 - m + 1; x += pass ? 2 : 4) {
        const a = [x - BW / 2 + 1, y - (pass ? 5 : 9), x + BW / 2 - 1, y + (pass ? 0 : 1)]; if (keep.some(z => a[0] < z[2] && a[2] > z[0] && a[1] < z[3] && a[3] > z[1])) continue;
        if (its.some(i => x - BW / 2 < i.x + i.w && x + BW / 2 > i.x && y - (pass ? 7 : BH) < i.y + i.h && y + 1 > i.y)) continue;
        let free = true; if (!pass) for (let q = a[0]; q <= a[2] && free; q += 4) for (let s = a[1] + 1; s <= a[3]; s += 4) if (!g.free(q, s)) { free = false; break; } if (!free) continue;
        const edge = Math.min(x - r.x, r.x + r.w - x), room = /living|front|den|great/i.test(r.id + ' ' + (r.name || '')) ? 0 : 6; L.push([room + edge * .25 + rnd(b.who + H.lotId + x + ':' + y) * 14, x, y]);
      }
    }
  };
  look(0); if (!L.length) look(1);
  L.sort((p, q) => p[0] - q[0]); const seen0 = H.reach(), n0 = seen0.reduce((s, v) => s + v, 0);
  for (const [, x, y] of L.slice(0, 24)) {
    const copy = walk.slice(); g.block(x - BW / 2, y - 7, x + BW / 2, y); let off = 0; for (let i = 0; i < copy.length; i++) if (copy[i] && !walk[i]) off++; const n1 = H.reach().reduce((s, v) => s + v, 0);
    if (n1 >= n0 - off) { H.jk.x = x; H.jk.y = y; H.jk.undo = copy; return H.jk; } walk.set(copy);
  }
  const f = H.plan.front && H.plan.front[0]; if (L.length) { H.jk.x = L[0][1]; H.jk.y = L[0][2]; } else if (f) { H.jk.x = f.x + 26; H.jk.y = H.bottom + 24; } else return null; return H.jk;      // (no floor at all: beside the front path)
}
function gone(H) { const k = H && H.jk; if (k && k.undo && k.grid === H.grid) H.grid.walk.set(k.undo); if (H) H.jk = null; }
function yard(H, ctx, items) {
  if (!boxHere(H) || (H.decor && H.decor.on)) return; const s = spot(H); if (!s) return;
  items.push({ y: s.y, f: () => { ctx.fillStyle = 'rgba(30,24,50,.28)'; ctx.fillRect(s.x - 9, s.y - 1, 19, 3); drawFr(ctx, 'box_room', s.x - BW / 2, s.y - BH + 1); const t = (performance.now() / 1000) % 4; if (!uk.still() && t < .45) drawFr(ctx, 'glint_' + (t < .12 || t > .33 ? 0 : t < .2 || t > .26 ? 1 : 2), s.x + 2, s.y - BH + 2); } });
}
function hit(H, x, y) { const s = boxHere(H) && spot(H); if (!s) return false; const m = Math.max(BW / 2 + 2, 23 / H.v.z); return Math.abs(x - s.x) <= m && Math.abs(y - (s.y - BH / 2)) <= m; }

// ---------------------------------------------------------------- whose was it: two true things that only fit one of the people you're looking at
function facts(t) {
  const d = F.person(t) || {}, c = G.cast(t) || {}, s = S.tenants[t] || {}, h = hhOf(t), nm = String(c.name || d.name || t), o = ((h && h.people) || []).filter(p => p.id !== t && (S.tenants[p.id] || {}).house === s.house && s.house), pet = PETS.petOf(d, t), job = G.tdef(t) && (G.tdef(t).job || c.job);
  return { t, name: nm, pet: pet ? (pet.kind === 'cat' ? 'cat' : 'dog') : 'nopet', street: s.house ? (G.lot(s.house) || {}).address.replace(/^[\d-]+\s*/, '') : '', first: nm[0].toUpperCase(), last: nm.replace(/[^a-z]/gi, '').slice(-1).toUpperCase(), with: o.length ? 'with' : 'alone', other: o[0] && o[0].name, job: job || '', past: !s.house };
}
const CLUES = { pet: f => f.pet, street: f => f.street, first: f => f.first, last: f => f.last, with: f => (f.past ? '' : f.with), job: f => f.job };
export function people() {
  const all = Object.keys(S.tenants).filter(t => G.tdef(t) && plain(t) && plainHome(hhOf(t)) && F.person(t)), now = all.filter(t => S.tenants[t].house && G.owned(S.tenants[t].house)), past = all.filter(t => !S.tenants[t].house && S.tenants[t].left);
  return { now, past };
}
export function owner(x, who) {       // makes up the four people and the two clues once, and keeps them
  if (x.w && (S.tenants[x.w.o] || {}).house) return x.w; delete x.w;
  const p = people(), key = 'who' + x.id + S.day, shuffle = (a, s) => a.map(t => [rnd(key + s + t), t]).sort((m, n) => m[0] - n[0]).map(m => m[1]), bye = t => String(who || '').includes((G.cast(t) || {}).name || '?');
  const now = shuffle(p.now, 'a'), past = shuffle(p.past.filter(t => !bye(t)), 'b').slice(0, 6); if (!now.length || now.length + past.length < N.candidates_min) return null; let best = null;
  for (let n = 0; n < 40 && !(best && best.s >= 6); n++) {
    const o = now[n % now.length], rest = shuffle(now.filter(t => t !== o), 'c' + n).concat(past).slice(0, N.candidates - 1), f = facts(o), c = [o, ...rest].map(facts); if (new Set(c.map(q => q.name)).size < c.length) continue;
    const ks = Object.keys(CLUES).filter(k => CLUES[k](f));
    for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
      const A = c.filter(q => CLUES[ks[a]](q) === CLUES[ks[a]](f)).length, B = c.filter(q => CLUES[ks[b]](q) === CLUES[ks[b]](f)).length, both = c.filter(q => CLUES[ks[a]](q) === CLUES[ks[a]](f) && CLUES[ks[b]](q) === CLUES[ks[b]](f)).length; if (both !== 1) continue;
      const s = (A > 1 ? 3 : 0) + (B > 1 ? 3 : 0) - (ks[b] === 'job' ? 2 : 0) + rnd(key + n + ks[a] + ks[b]); if (!best || s > best.s) best = { s, o, c: shuffle(c.map(q => q.t), 'd'), k: [ks[a], ks[b]].map(k => [k, CLUES[k](f)]) };
    }
  }
  if (!best) return null; delete best.s; return (x.w = best);
}
const clueText = ([k, v]) => (k === 'pet' || k === 'with' ? W('clue_' + v) : W('clue_' + k, { street: v, letter: v, job: v }));

// ---------------------------------------------------------------- the card
const css = `.jk{width:100%;max-width:372px;text-align:center;margin-bottom:84px;max-height:calc(100% - 92px)!important}.jk h2{font-size:var(--f3)}.jk .jk-pic{display:block;margin:4px auto 2px;touch-action:manipulation;cursor:pointer}
.jk .name{font-size:var(--f3)}.jk .jk-line{margin:2px 4px 6px;line-height:21px}.jk .btns3{display:flex;flex-direction:column;gap:6px;margin-top:6px}.jk .btn{min-height:48px;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:18px;gap:1px}.jk .btn .sub{display:block;color:inherit;opacity:.85;font-size:var(--f1)}
.jk .jk-two{display:flex;gap:6px}.jk .jk-two .btn{flex:1 1 0;min-width:0}.jk .jk-note{min-height:20px;margin:2px 4px}.jk .jk-note.hot{color:#7a5200;background:#ffeeb0;border-radius:6px;padding:4px 6px}.jk .bub{text-align:left}.jk .jk-who{display:flex;gap:10px;align-items:center;width:100%;min-height:58px;text-align:left;padding:4px 8px;margin:0;font:inherit;color:var(--ink);background:#fffaf0;border:0;border-bottom:2px dashed #d8c9a4;cursor:pointer}
.jk .jk-who:active{background:#fff0c0}.jk .jk-list{background:#fffaf0;border:3px solid var(--ink);border-radius:8px;margin:4px 0 8px}.jk .jk-list .jk-who:last-child{border-bottom:0}.jk .jk-clue{background:#f3e6c4;border-radius:6px;padding:4px 8px;margin:4px 0;text-align:left;line-height:20px}.jk .jk-rise{animation:jkRise .42s cubic-bezier(.2,1.5,.5,1) both}@keyframes jkRise{from{transform:translateY(70px) scale(.3);opacity:0}}
.jk.low h2{display:none}.jk.low .jk-who{min-height:48px;padding:2px 6px}.jk.low .jk-who .sub,.jk.low .jk-who .name{line-height:18px}.jk.low .jk-clue{margin:3px 0;padding:3px 6px;line-height:19px}.jk.low .jk-list{margin:3px 0 5px}
body.rm .jk .jk-rise{animation:none}`;
function pic(cv, names, scale) { const f = fr(names[0]); cv.width = f[2] * scale; cv.height = f[3] * scale; cv.style.width = cv.width + 'px'; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; for (const n of names) { const q = fr(n); x.drawImage(ART.img, q[0], q[1], q[2], q[3], 0, 0, q[2] * scale, q[3] * scale); } return x; }
let live = 0;
export function open(ui, home, lot) {
  const b = home ? boxHome() : boxAt(lot); if (!b || !ART) return; const me = ++live, on = () => me === live && !$('overlay').classList.contains('hidden') && $('overlay').querySelector('.jk'); let ready = 0;
  const show = html => { ui.modal(html); $('overlay').querySelector('.modal').classList.add('jk'); ready = performance.now() + 350; }, ok = () => performance.now() > ready;      // (the touch that opened it never counts)
  const tap = (id, f) => { const e = $(id); if (e) e.onclick = ev => { ev.stopPropagation(); if (ok()) f(ev); }; }, close = () => { live++; ui.closeModal(); if (ui.house && !boxHere(ui.house)) gone(ui.house); G.save(); todoChanged(); };
  const total = b.th.length; let at = 0;
  const shut = () => {
    show(`<h2>${esc(W(home ? 'title_home' : 'title'))}</h2><div class="sub">${esc(home ? (b.from ? W('from_home', { place: b.from }) : b.who ? '' : W('from_raccoon')) : W('from', { who: b.who }))}</div><canvas class="jk-pic" id="jkBox"></canvas><div class="jk-line">${esc(W('tap_box'))}</div><button class="btn gray wide" id="jkNo">${esc(W('later'))}</button>`);
    const cv = $('jkBox'); pic(cv, ['box_0'], 4); tap('jkNo', close);
    tap('jkBox', async () => { cv.onclick = null; $('jkNo').onclick = null; uk.sfx('grocery_rustle'); uk.buzz(8); for (let i = 1; i < 4; i++) { if (!on()) return; pic(cv, ['box_' + i], 4); await uk.wait(uk.still() ? 0 : 110); } if (!on()) return; uk.sfx('pop'); await uk.wait(uk.still() ? 0 : 140); if (on()) card(); });
  };
  const next = () => { if (at >= b.th.length) at = 0; if (b.th.length) card(); else { if (home) st().home = null; else delete st().at[lot]; close(); } };
  const take = x => { b.th.splice(b.th.indexOf(x), 1); if (!b.th.length) { if (home) st().home = null; else delete st().at[lot]; } G.save(); G.emit('change'); };
  const after = () => b.th.length ? W('next') : W('done');
  const worth = x => (x.f && I[x.id].mark ? I[x.id].mark.price : I[x.id].price);
  function card() {
    const x = b.th[at], d = I[x.id], f = fr('j_' + x.id), sc = Math.max(5, Math.min(8, Math.floor(188 / f[2]), Math.floor(136 / f[3]))), left = N.looks - (x.l || 0), ow = !x.a && owner(x, b.who), no = x.a === 2 ? W('why_raccoon') : x.a ? W('why_asked') : !ow ? W('why_few') : S.energy < N.whose_energy ? W('why_energy') : '';
    show(`${total > 1 ? `<div class="sub">${esc(W('count', { n: total - b.th.length + at + 1, m: total }))}</div>` : ''}<canvas class="jk-pic jk-rise" id="jkPic"></canvas><div class="name">${esc(d.name)}</div><div class="jk-line">${esc(d.line)}</div><div class="sub jk-note ${x.f ? 'hot' : ''}" id="jkNote">${esc(x.f ? d.mark.saw : left > 0 ? W('look') + ' ' + W('look_left_' + left) : W('look_left_0'))}</div>
      <div class="btns3"><div class="jk-two"><button class="btn green" id="jkKeep">${esc(W('keep'))}<span class="sub">${esc(W('keep_sub'))}</span></button><button class="btn gold" id="jkSell">${esc(W('sell'))}<span class="sub" id="jkCash">${esc(W('sell_sub', { money: money(worth(x)) }))}</span></button></div>
      <button class="btn purple wide" id="jkWho" ${no ? 'disabled' : ''}>${esc(W('whose'))}<span class="sub">${esc(no || W('whose_sub'))}</span></button><button class="btn gray wide" id="jkNo">${esc(b.th.length > 1 && at < b.th.length - 1 ? W('next') : W('later'))}</button></div>`);
    const cv = $('jkPic'); pic(cv, ['j_' + x.id], sc); const t0 = performance.now(), M = d.mark;
    if (M && !x.f && left > 0) (function twinkle() { if (!on() || $('jkPic') !== cv || x.f) return; const t = ((performance.now() - t0) / 1000) % 3.4 - 1.2, g = t > 0 && t < .5 ? (t < .12 || t > .38 ? 0 : t < .2 || t > .3 ? 1 : 2) : -1; const c = pic(cv, ['j_' + x.id], sc); if (g >= 0 || uk.still()) { const q = fr('glint_' + (uk.still() ? 0 : g)), k = sc / 2; c.drawImage(ART.img, q[0], q[1], q[2], q[3], M.x * sc - q[2] * k / 2, M.y * sc - q[3] * k / 2, q[2] * k, q[3] * k); } tick(twinkle); })();
    cv.onclick = ev => {
      ev.stopPropagation(); if (!ok() || x.f || (x.l || 0) >= N.looks) return; const r = cv.getBoundingClientRect(), px = (ev.clientX - r.left) / r.width * f[2], py = (ev.clientY - r.top) / r.height * f[3], n = $('jkNote'); x.l = (x.l || 0) + 1;
      if (M && Math.hypot(px - M.x, py - M.y) <= Math.max(N.look_px, 22 / sc)) { x.f = 1; uk.sfx('plink'); uk.buzz([10, 40, 20]); n.classList.add('hot'); n.textContent = M.saw; $('jkCash').textContent = money(M.price); uk.bump($('jkSell')); uk.confetti(ui.fx, { n: 16, colors: ['#ffd75a', '#fff'], at: [ev.clientX - ui.fx.getBoundingClientRect().left, ev.clientY - ui.fx.getBoundingClientRect().top] }); }
      else { uk.sfx('tick'); n.textContent = from(T.nothing, 'no' + x.id + x.l) + ' ' + W('look_left_' + Math.max(0, N.looks - x.l)); uk.bump(cv); } G.save();
    };
    tap('jkNo', () => { if (at < b.th.length - 1) { at++; card(); } else close(); });
    tap('jkKeep', () => { const h = home0(); h.box.push({ uid: 'h' + h.nextId++, k: 'junk_' + x.id, m: 'keep', c: '' }); count('kept'); take(x); uk.sfx('pickup'); done(`<canvas class="jk-pic" id="jkPic"></canvas><div class="name">${esc(d.name)}</div><div class="jk-line">${esc(from(T.kept, 'kept' + x.id + S.day))}</div><div class="sub">${esc(W('kept_how'))}</div>`); pic($('jkPic'), ['j_' + x.id], 5); });
    tap('jkSell', () => { const p = worth(x), miss = M && !x.f; G.addCash(p); count('sold'); st().n.cash = (st().n.cash || 0) + p; take(x); uk.sfx('coin'); const l = fill(from(x.f ? T.vinny_marked : T.vinny_buys, 'v' + x.id + S.day), { money: money(p) });
      done(`<div class="row" style="gap:8px;align-items:flex-start"><span data-portrait="vinny"></span><div class="grow"><div class="bub">${esc(l)}</div>${miss ? `<div class="bub" id="jkMiss" style="margin-top:6px">${esc(M.vinny)}</div>` : ''}</div></div><div class="name" style="margin-top:6px">+${money(p)}</div>`); G.emit('say', { who: 'vinny', text: l, where: 'shop' }); if (miss) uk.enter($('jkMiss'), 'pop'); });
    tap('jkWho', () => { if (!no) ask(x); });
  }
  function done(html) { show(html + `<div class="btns3"><button class="btn green wide" id="jkOk">${esc(after())}</button></div>`); ui.faces($('overlay'), 56, 52); tap('jkOk', next); }
  function ask(x) {
    const w = owner(x, b.who); if (!w) return card(); G.save(); const streets = new Set(w.c.map(t => facts(t).street)).size;
    show(`<h2>${esc(W('whose_head'))}</h2><div class="sub">${esc(I[x.id].name)}. ${esc(W('whose_say', { who: b.who }))}</div>${w.k.map(k => `<div class="jk-clue">${esc(clueText(k))}</div>`).join('')}<div class="sub" style="margin-top:4px">${esc(W('whose_go'))} ${esc(W('whose_sub'))}.</div><div class="jk-list">${w.c.map(t => { const f = facts(t), bits = f.past ? [W('fact_past'), W('fact_' + f.pet)] : [streets > 1 ? f.street : '', W('fact_' + f.pet), W('fact_' + f.with, { who: f.other })]; if (w.k.some(k => k[0] === 'job') && f.job) bits.push(f.job); return `<button class="jk-who" data-t="${esc(t)}"><span data-portrait="${esc(t)}"></span><span class="grow"><span class="name" style="display:block">${esc(f.name)}</span><span class="sub">${esc(bits.filter(Boolean).join(', '))}</span></span></button>`; }).join('')}</div><button class="btn gray wide" id="jkNo">${esc(W('whose_back'))}</button>`);
    const low = window.innerHeight < 700; ui.faces($('overlay'), low ? 32 : 40, low ? 32 : 40); if (low) $('overlay').querySelector('.modal').classList.add('low'); tap('jkNo', card);
    $('overlay').querySelectorAll('.jk-who').forEach(e => { e.onclick = ev => { ev.stopPropagation(); if (ok()) guess(x, w, e.dataset.t); }; });
  }
  function guess(x, w, t) {
    if (!G.spendEnergy(N.whose_energy)) return card(); const f = facts(t), right = t === w.o, o = { thing: say(x.id), who: f.name }, l = fill(from(right ? T.owner_right : T.owner_wrong, 'say' + x.id + t + S.day), o); let pts = 0; x.a = 1; G.passTime(20);
    if (right) { pts = SO.gain(t, N.whose_pts); count('right'); if (rnd('paper' + x.id + S.day) < N.paper_chance) st().paper = { day: S.day, i: Math.floor(rnd('story' + x.id + S.day) * PAPER.length), who: f.name, id: x.id, lot: S.tenants[t].house }; take(x); uk.sfx('cheer_small_B'); ui.setMood && ui.setMood(t, 'happy', 12); } else { count('wrong'); uk.sfx('wah', { vol: .5 }); G.save(); G.emit('change'); }
    done(`<div class="row" style="gap:8px;align-items:flex-start"><span data-portrait="${esc(t)}"></span><div class="grow" style="text-align:left"><div class="name">${esc(W(right ? 'right' : 'wrong', o))}</div><div class="bub">${esc(l)}</div></div></div>${right ? `<div class="scend">${ui.heartMove(t, pts, true)}<span class="big">${esc(ui.likes(t, pts))}</span></div>` : `<div class="sub" style="margin-top:6px">${esc(W('wrong_sub'))}</div>`}`);
    G.emit('say', { who: t, text: l, where: 'gift' }); if (right) uk.confetti(ui.fx, { n: 24, colors: ['#ec5d8c', '#fff'] });
  }
  shut();
}
const home0 = () => { const h = DE.ensureHome ? DE.ensureHome() : S.home; return h || S.home; };

// ---------------------------------------------------------------- the paper
function front() {
  const p = N && S && S.junk && S.junk.paper; if (!p || !PAPER.length || S.day - p.day > 3 || (p.shown != null && p.shown !== S.day) || !I[p.id]) return null; p.shown = S.day;
  const s = PAPER[p.i % PAPER.length], o = { who: p.who, thing: say(p.id), THING: say(p.id).toUpperCase() }, a = t => t.replace(/\b([Aa]) \{thing\}/g, (m, x) => (x === 'A' ? an(o.thing).replace(/^a/, 'A') : an(o.thing))); return { head: fill(a(s.head), o), story: fill(a(s.story), o), lot: p.lot };
}

// ---------------------------------------------------------------- the things you kept, in your own home (they aren't in any shop's list: only looking one up by name finds it)
export function homeThings(ids, prefix, def) {
  const H = SP.homeData; if (!H || !H.items) return; for (const id of ids) if (!Object.prototype.hasOwnProperty.call(H.items, prefix + id)) Object.defineProperty(H.items, prefix + id, { value: def(id), enumerable: false, configurable: true });
}
const piece = (name, place, size) => ({ name, place, tab: place === 'wall' ? 'Wall' : 'Stuff', turns: ['front'], page: true, models: { keep: { name, price: 0, energy: 0, size, colors: [''], keep: true } } });
export { piece };

export function installHouse(HouseView) {
  if (!N) return; const V = HouseView.prototype;
  wrap(V, 'drawHomeItem', function (was, ctx, it) { return /^junk_/.test(it.hk || '') && drawFr(ctx, 'j_' + it.hk.slice(5), it.x, it.y) ? undefined : was(); });
  wrap(V, 'tap', function (was, x, y) { if (!N || (this.decorating && this.decorating()) || this.spark || !boxHere(this) || !hit(this, x, y) || (this.hitTenant && this.hitTenant(x, y))) return was(); uk.sfx('pop'); open(this.ui, this.home, this.lotId); });
}
export async function init() {
  const j = await fetch('data/junk.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!j) { const H = SP.homeData; if (H && H.items) Object.setPrototypeOf(H.items, new Proxy({}, { get: (t, k) => (/^(junk|grdn)_/.test(String(k)) ? piece(' ', 'top', [12, 12]) : undefined) })); return; }      // the words didn't load: what you kept stays kept, as a plain gray thing
  N = j.numbers; I = j.items; T = j.text; PAPER = j.paper; ART = j.art; ART.img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'assets/sprites/' + ART.image; }); if (!ART.img) ART = null;
  const css1 = document.createElement('style'); css1.textContent = css; document.head.appendChild(css1);
  homeThings(Object.keys(I), 'junk_', id => piece(I[id].name, I[id].place, ART ? fr('j_' + id).slice(2) : [12, 12]));
  const ic = DE.PAGE.icon, hd = DE.PAGE.head;
  DE.PAGE.icon = (id, scale = 2) => { if (!I[id] || !ART) return ic(id, scale); const c = document.createElement('canvas'); pic(c, ['j_' + id], scale); return c; };
  DE.PAGE.head = k => (/^junk_/.test(k) && I[k.slice(5)] ? I[k.slice(5)].line : hd(k));
  const d0 = G.MILES.did; G.MILES.did = (k, info) => { const r = d0(k, info); if (k === 'moved_out') try { movedOut(info); } catch (e) { console.error('junk', e); } return r; };
  const f0 = G.MILES.front; G.MILES.front = () => (f0 && f0()) || front();
  const y0 = G.EXTRA.yard; G.EXTRA.yard = (H, ctx, items) => { y0(H, ctx, items); try { yard(H, ctx, items); } catch (e) { console.error('junk', e); } };
  G.mornings.push(() => sweep()); addTodo(todo); const U = LV.UNLOCKS[N.level]; if (U && T.unlock) U.push(['junk', T.unlock]);
}
export const numbers = () => N, all = () => I, words = () => T, art = () => ART, spotOf = H => spot(H), factsOf = facts, clue = clueText;
