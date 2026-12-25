// Loads one business: its rules, its layout, its lines (a plain text file anybody can read) and Mabel's pictures when they're in.
import { plan } from './sim.js';
export function readLines(txt) {
  const L = {}; let k = null;
  for (const raw of String(txt || '').split(/\r?\n/)) { const l = raw.trim(); if (!l || l[0] === '#') continue; const m = /^\[(\w+)\]$/.exec(l); if (m) { k = m[1]; L[k] = L[k] || []; } else if (k) L[k].push(l); }
  const map = n => { const T = {}; for (const l of L[n] || []) { const i = l.indexOf('='); if (i > 0) T[l.slice(0, i).trim()] = l.slice(i + 1).trim(); } delete L[n]; return T; };
  const tag = map('tag'), menu = map('menu'); return { say: L, tag, menu };
}
const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const kept = new Map();
// the big picture behind everything, one for each season and time of day, loaded when it's first needed
const drops = new WeakMap();
export function backdrop(R) {
  if (drops.has(R)) return drops.get(R); const got = {}, wait = {}; let last = null, busy = false;
  const want = (s, t) => { const u = R.bg.replace('{season}', s).replace('{time}', t); if (!(u in got)) { got[u] = null; wait[u] = img(u).then(i => { got[u] = i || false; }); } return [got[u], wait[u]]; };
  const find = e => { if (R.bg) for (const s of [e.season, 'fall']) if (!R.seasons || R.seasons.includes(s)) for (const t of [e.time, 'day']) { const [i, w] = want(s, t); if (i) return { i }; if (i === null) return { w }; } return {}; };
  const f = e => { const x = find(e); busy = !!x.w; if (x.i) last = x.i; return x.i || (x.w ? last : null); };      // while the next hour's picture is coming, the last one stays up
  f.ready = async e => { for (let x = find(e); x.w; x = find(e)) await x.w; }; f.coming = () => busy; drops.set(R, f); return f;
}
export function loadBiz(id, base = 'data/biz/') {
  if (!kept.has(id)) kept.set(id, (async () => {
    const J = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
    const R = await J(base + id + '.json'), [L, txt] = await Promise.all([J(base + R.layout), fetch(base + R.lines).then(r => r.ok ? r.text() : '').catch(() => '')]);
    let art = null; try { const a = R.art && await J(R.art + '.json'); if (a) { const i = await img(R.art + '.png'); if (i) art = Object.assign(a, { img: i }); } } catch (e) { art = null; }
    if (art && R.moves_art) try { const a = await J(R.moves_art + '.json'), i = await img(R.moves_art + '.png'), F = {}; if (i) { for (const n in a.frames) F['new_' + n] = a.frames[n]; const c = F.new_mercedes_close_0; if (c) F.new_case_floor = [c[0] + 22, c[1] + 46, 7, 6]; art.bold = { frames: F, img: i }; } } catch (e) { /* the old frames, then */ }      // the dance club's bolder moves (and Mercedes's case, cut from under her foot)
    if (R.kind === 'show') { const [C, N, WHO, PG, words] = await Promise.all([import('./club.js'), import('./clubnight.js'), import('./clubwho.js'), import('./program.js'), R.words ? fetch(base + R.words).then(r => r.ok ? r.text() : '').catch(() => '') : '']), W = readLines(words), B = C.planClub(L, R); B.tag = N.clubTag; B.help = N.HELP;
      return { R, B, club: C.readClub(txt, R), art, say: W.say, tag: W.tag, menu: W.menu, Sim: N.ClubNight, View: N.ClubNightView, next: WHO.clubNext, asks: PG.readAsks(txt, R), hires: PG.readHires(txt) }; }      // the dance club: a program of numbers, not a counter
    const W = readLines(txt); if (R.kind === 'shop') { const [M, V] = await Promise.all([import('./store.js'), import('./storeview.js')]); return { R, B: M.planStore(L, R), say: W.say, tag: W.tag, menu: W.menu, art, Sim: M.StoreSim, View: V.StoreView }; }      // Baek's: shelves and a line
    if (R.kind === 'laundry') { const [M, V] = await Promise.all([import('./laundry.js'), import('./laundryview.js')]); return { R, B: M.planLaundry(L, R), say: W.say, tag: W.tag, menu: W.menu, art, Sim: M.LaundrySim, View: V.LaundryView }; }      // Suds City: machines, and waiting for them
    if (R.kind === 'wash') { const [M, V] = await Promise.all([import('./wash.js'), import('./washview.js')]); return { R, B: M.planWash(L, R), say: W.say, tag: W.tag, menu: W.menu, art, Sim: M.WashSim, View: V.WashView }; }      // the car wash: cars, and a belt
    if (art && R.ups_art) try { const a = await J(R.ups_art + '.json'), i = await img(R.ups_art + '.png'); if (i) art.ups = Object.assign(a, { img: i }); } catch (e) { /* plain boxes, then */ }      // what you can buy for it (ups.js)
    return { R, B: plan(L, R), say: W.say, tag: W.tag, menu: W.menu, art };
  })().catch(e => { kept.delete(id); throw e; }));
  return kept.get(id);
}
// the little label when you tap somebody
export function tagFor(sim, p, T, B) {
  if (B.tag) return B.tag(sim, p, T, B);
  const roll = q => q && q.roll && T.roll, g = d => ((B.goods || {})[d] || ((B.ups || {}).dishes || {})[d] || ((B.ups || {}).extras || {})[d] || {}).name || '', o = p.order, k = p.task, job = p.desk ? 'bills' : k && k.job.when;
  const key = p.kidOf ? 'kid' : !p.worker && !p.out && !p.by && p.do && p.do.do === 'ask' && !p.serving ? 'ask' : p.worker ? (job ? 'w_' + job : 'w_rest') : p.by ? 'by' : p.mad ? 'mad' : p.out || p.turned ? 'leave' : p.eating ? 'eat' : o ? (o.state === 'called' ? 'called' : p.plate ? 'eat' : 'wait') : p.serving ? 'order' : 'line';
  const t = String(T[key] || '{name}').replace('{name}', p.name || T.somebody || '').replace('{dish}', roll(k && k.order || o) || g(k && k.order ? k.order.dish : o && o.dish)).replace('{item}', g(k && (k.extra || k.dish))); return t;
}
