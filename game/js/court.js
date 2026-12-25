// Landlord Court (Judd, 2026-12-24): from Level 4, about every two weeks, two tenants bring you a dumb fight. Hear both, look at two of three places, decide, bang the hammer,
// then see what really happened. The proof is a picture, never a sentence. Hearts and the Rap Sheet only: no money anywhere in here.
// Every word and number: data/court.json. Every picture: assets/sprites/court.png + .json (each case's three pictures are p_<case>_1..3).
//   go(ui)      opens the court for the fight that's waiting (S.court.on). install(UI) makes ui.openCourt()
// Save, made on the first morning a fight could come (an old save without it plays on as it was): S.court = { next: the day the next one may come, n: letters so far, used: { case: day },
//   last: { tenant: day }, on: { k: case, a, b, until, later, paid: the energy is spent, heard: {a,b}, looks: [place 0..2] } or null, won, lost }
import { S } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as LV from './levels.js';
import * as HD from './hoods.js';
import * as REP from './rep.js';
import * as NT from './notice.js';
import * as STF from './stuff.js';
import * as ME from './me.js';
import * as LETTERS from './letters.js';
import * as uk from './uikit.js';
import { SP, drawFx } from './sprites.js';
import { drawBubble, FONT, FS, INK, readSecs } from './pixel.js';
import { addTodo, todoChanged } from './calm.js';
import { Lo, disc, glow } from './fix/pix.js';

let T = null, ART = null, IMG = null, UIC = null, RUN = null;
const ID = 'court', AT = 48;                                  // AT: the panel's rows, px
const R = Math.round, any = L => L[Math.floor(Math.random() * L.length)], $ = (r, q) => r.querySelector(q);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nm = id => (G.cast(id) || {}).name || '';
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k === 'a' || k === 'b' ? nm(o[k]) : o[k] != null ? o[k] : m));
const dice = n => { let x = (n * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };      // the same day gives the same fight
export const table = () => T;
export const waiting = () => (S && S.court && S.court.on) || null;

export async function init() {
  const J = async f => { const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); };
  T = await J('data/court.json');
}
async function art() {                                        // only once somebody goes to court
  if (IMG) return; const r = await fetch('assets/sprites/court.json'); if (!r.ok) throw new Error('court.json ' + r.status); const A = await r.json();
  const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = 'assets/sprites/' + A.image; }); ART = A; IMG = i;
}

// ---------------------------------------------------------------- who, and when
const FIVE = ['dot', 'gerald', 'roni', 'lonnie', 'feather'];
const lookOf = id => { const ui = window.__ui; let l = null; try { l = (ui && ui.house && ui.house.lookOf(id)) || (G.cast(id) || {}).look || (G.tdef(id) || {}).look; } catch (e) {} return l ? Object.assign({}, l, { dressed: true }) : null; };
export function fits(id) {
  const t = S.tenants[id], h = t && t.house; if (!h || t.leaving || FIVE.includes(id) || /^lg_/.test(id) || !nm(id)) return false;
  return !F.isMinor(id) && !G.realOf(id) && !F.isProtected(id) && !F.cleanLot(h) && !NT.kindly(h) && !NT.active(h) && STF.open(h) && !!((G.cast(id) || {}).look || (G.tdef(id) || {}).look);
}
export function pair(day = S.day) {
  const Q = T.rules, last = S.court.last, ok = [], seen = new Set();
  for (const h of S.owned) { const t = G.tenantsIn(h).filter(fits).filter(x => last[x] == null || day - last[x] >= Q.same_person_days)[0]; if (t && !seen.has(h)) { seen.add(h); ok.push([t, h]); } }
  const P = []; for (const x of ok) for (const y of ok) if (x !== y && HD.hoodOf(x[1]) === HD.hoodOf(y[1])) P.push([x[0], y[0], (G.lot(x[1]) || {}).street === (G.lot(y[1]) || {}).street]);
  const near = P.filter(x => x[2]), L = near.length ? near : P; return L.length ? L[Math.floor(dice(day * 7 + 3) * L.length)].slice(0, 2) : null;
}
export function pick(day = S.day) {
  const C = T.cases, u = S.court.used, sn = G.seasonNow(), L = Object.keys(C).filter(k => (u[k] == null || day - u[k] >= T.rules.again_after_days) && (!C[k].seasons || C[k].seasons.includes(sn)));
  if (!S.court.n && L.includes(T.order_first)) return T.order_first; return L.length ? L[Math.floor(dice(day * 13 + 5) * L.length)] : null;
}
const gap = r => r[0] + Math.floor(dice(S.day * 3 + 1) * (r[1] - r[0] + 1));
const over = () => { const c = S.court; c.on = null; c.next = S.day + gap(T.rules.every_days); todoChanged(); };
const gone = o => !fits(o.a) || !fits(o.b);
// three answers: hear it now, another day, sort it out yourselves. After the first letter one of the three is a smart-ass one, a different one each time
function answers(n) {
  const L = T.letter, K = ['now', 'later', 'no'], cost = ` (${T.rules.energy} energy)`;
  return K.map((k, j) => { const i = n && (n - 1) % 3 === [2, 0, 1][j] ? 1 + Math.floor((n - 1) / 3) % (L[k].length - 1) : 0; return { do: k, label: L[k][i] + (k === 'now' && !i ? cost : ''), then: L[k + '_say'][i] }; });
}
function morning(d, news) {
  if (!T || !S || G.SHOW.on || LV.level() < T.rules.level || S.day < T.rules.from_day) return;
  let c = S.court, o;
  if (!c) { const n = S.owned.filter(h => G.tenantsIn(h).some(fits)).length; if (n < 2) return; c = S.court = { next: S.day + gap(T.rules.first_wait), n: 0, used: {}, last: {}, on: null, won: 0, lost: 0 }; }
  if ((o = c.on)) {
    if (o.later && !RUN && (S.day >= o.until || gone(o))) { if (!gone(o) && news) news.push({ t: 'good', text: fill(T.words.news_gone, o) }); over(); }
    else if (!o.later && !LETTERS.isOut(ID)) over();
    return;
  }
  if (S.day < c.next) return; const p = pair(), k = p && pick(); if (!k || !LETTERS.ask(ID, { fun: true, isNew: !c.n, days: T.rules.gone_after_days })) return;
  o = c.on = { k, a: p[0], b: p[1], until: S.day + T.rules.gone_after_days }; const L = T.letter, say = (c.n ? [] : L.first).concat(T.cases[k].ask, any(L.ask)), R = answers(c.n);
  c.n++; c.used[k] = S.day; c.last[o.a] = c.last[o.b] = S.day;
  LETTERS.send(ID, { from: o.a, say: say.map(s => fill(s, o)), days: T.rules.gone_after_days, replies: R.map(x => ({ label: x.label, then: x.then.map(y => fill(y, o)), do: x.do })) });
}
LETTERS.on(ID, what => {
  const c = S.court, o = c && c.on; if (!o) return; if (what === 'no' || what === 'none') return void over();
  o.later = 1; todoChanged(); if (what !== 'now') return;
  if (S.energy < T.rules.energy) return [fill(T.letter.later_say[0][0], o)];
  const ui = window.__ui; if (ui && ui.openCourt) setTimeout(() => { if (waiting() === o && !RUN) ui.openCourt(); }, 2600);      // their answer is read first
});
const todo = () => { const o = waiting(); if (!o || !o.later || !T) return []; const n = o.until - S.day; if (n <= 0) return []; const w = T.words;
  return [{ id: ID, text: fill(w.todo, o), sub: fill(w.todo_sub, { n: n === 1 ? w.last_day : fill(w.days_left, { n }) }), rank: 45, urgent: false, go: ui => ui.openCourt() }]; };

// ---------------------------------------------------------------- the verdict: r is 'a' or 'b' (that one is right), 'both' (both wrong) or 'third' (your own idea)
export function verdict(truth, r) {                           // truth: who did it: a, b, both, neither
  const P = T.rules.pts, o = { a: 0, b: 0, says: {} }, set = (w, n, s) => { o[w] = n; o.says[w] = s; }, x = r === 'a' ? 'b' : 'a';
  if (truth === 'both') {
    if (r === 'both') { o.kind = 'right'; set('a', P.both_caught, 'both'); set('b', P.both_caught, 'both'); }
    else if (r === 'third') o.kind = 'silly'; else { o.kind = 'wrong'; set(r, P.got_away, 'got_away'); set(x, P.half_wronged, 'wronged'); }
  } else if (truth === 'neither') {
    if (r === 'third') { o.kind = 'right'; set('a', P.cleared, 'cleared'); set('b', P.cleared, 'cleared'); }
    else if (r === 'b') { o.kind = 'close'; set('b', P.both_caught, 'won'); o.says.a = 'cleared'; }                     // true as far as it goes: the one they blamed didn't do it
    else if (r === 'both') { o.kind = 'wrong'; set('a', P.half_wronged, 'wronged'); set('b', P.half_wronged, 'wronged'); }
    else { o.kind = 'wrong'; set('a', 0, 'got_away'); set('b', P.wronged, 'wronged'); }
  } else {
    const good = truth === 'a' ? 'b' : 'a';
    if (r === good) { o.kind = 'right'; set(good, P.won, 'won'); set(truth, 0, 'sulk'); }
    else if (r === truth) { o.kind = 'wrong'; set(truth, P.got_away, 'got_away'); set(good, P.wronged, 'wronged'); }
    else if (r === 'both') { o.kind = 'wrong'; set(good, P.half_wronged, 'wronged'); set(truth, 0, 'sulk'); }
    else o.kind = 'silly';
  }
  if (o.kind === 'silly') o.says = { a: 'silly', b: 'silly' }; return o;
}
function rule(o, r) {                                         // the hammer's down: this is saved at once
  const C = T.cases[o.k], v = verdict(C.truth, r), P = T.paper[v.kind === 'close' ? 'right' : v.kind]; for (const w of ['a', 'b']) if (v[w]) G.addPts(o[w], v[w]);
  const n = T.rules.rep[v.kind] || 0; if (n) REP.add(n, n > 0 ? 'fair' : null, T.words.name + ': ' + C.title);
  if (v.kind === 'right' || v.kind === 'close') S.court.won++; else if (v.kind === 'wrong') S.court.lost++;
  (S.lgHeads = S.lgHeads || []).push({ day: S.day, head: fill(C.head, o), sub: fill(any(P), o) }); over(); G.save(); return v;
}

// ---------------------------------------------------------------- drawing: k is how many real pixels one art pixel gets
const put = (c, n, x, y) => { const f = ART.frames[n]; if (f) c.drawImage(IMG, f[0], f[1], f[2], f[3], R(x), R(y), f[2], f[3]); };
const stand = (c, n, x, y) => { const f = ART.frames[n]; if (f) put(c, n, x - f[2] / 2, y - f[3] + 1); };                       // by the middle of its feet
const doll = (c, look, anim, t, x, y) => { if (!look) return; const [i, m] = ME.meFrame(anim, t); ME.drawMeFrame(c, ME.bake(look, false), i, m, x, y); };
const petF = (n, t) => { const P = SP.pets, a = P && P.anims[n]; return a ? P.frames[a.frames[Math.floor(t * (a.fps || 4)) % a.frames.length]] : null; };
function pet(c, n, t, x, y, flip) { const r = petF(n, t); if (!r) return; c.save(); c.translate(R(x), R(y)); if (flip) c.scale(-1, 1); c.drawImage(SP.pets.img, r[0], r[1], r[2], r[3], -R(r[2] / 2), -r[3] + 2, r[2], r[3]); c.restore(); }
const MARK = { zzz: 'fx_zzz', note: 'fx_note', mad: 'fx_anger' };
const shade = (c, m) => c.map(v => R(m < 1 ? v * m : v + (255 - v) * (m - 1)));
// one proof picture, people and names and all, as a canvas of 108*k by 80*k
export function proof(o, i, k, t = 0) {
  const key = `${o.k}_${i + 1}`, f = ART.frames['p_' + key], M = ART.pics[key] || {}, c = document.createElement('canvas'); c.width = f[2] * k; c.height = f[3] * k;
  const x = c.getContext('2d', { willReadFrequently: !!M.key }), base = document.createElement('canvas'); base.width = f[2]; base.height = f[3]; const b = base.getContext('2d', { willReadFrequently: !!M.key }); b.drawImage(IMG, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
  if (M.key) {                                                // whose sleeve: their own shirt and skin
    const L = lookOf(o[M.key]) || {}, top = L.top_color || [90, 130, 190], sk = L.skin || [230, 180, 140], D = b.getImageData(0, 0, f[2], f[3]), d = D.data;
    const to = { '255,0,255': top, '190,0,190': shade(top, .74), '255,150,255': shade(top, 1.3), '0,255,255': sk, '0,190,190': shade(sk, .78), '170,255,255': shade(sk, 1.35), '12,193,202': shade(sk, .72), '12,147,155': shade(sk, .56) };
    for (let j = 0; j < d.length; j += 4) { const q = to[d[j] + ',' + d[j + 1] + ',' + d[j + 2]]; if (q) { d[j] = q[0]; d[j + 1] = q[1]; d[j + 2] = q[2]; } } b.putImageData(D, 0, 0);
  }
  x.imageSmoothingEnabled = false; x.drawImage(base, 0, 0, c.width, c.height);
  for (const w of M.who || []) {
    x.save(); x.translate(w.x * k, w.y * k); const z = (w.k || 2) * k; x.scale(z, z);
    if (w.who) { if (w.dark) x.filter = `brightness(${1 - w.dark})`; doll(x, lookOf(o[w.who]), w.pose, 0, 0, 0); }
    else if (w.pet) { pet(x, w.pet, 0, 0, 0, w.flip); if (w.mud) { x.fillStyle = '#6c4830'; const s = w.flip ? -1 : 1; x.fillRect(s > 0 ? 10 : -12, -13, 2, 2); x.fillRect(-6, -1, 2, 1); x.fillRect(3, -1, 2, 1); } }
    else if (MARK[w.fx]) drawFx(x, MARK[w.fx], 0, 0); else stand(x, w.fx, 0, 0);
    x.restore(); if (w.under) { const [u, v, a, h] = w.under; x.drawImage(base, u, v, a, h, u * k, v * k, a * k, h * k); }
  }
  for (const n of M.t || []) {                                // names, in the game's own letters
    const s = fill(n.s, o); let fs = FS.m; x.textAlign = 'center'; x.textBaseline = 'middle'; const set = () => { x.font = R(fs * k / 3) + 'px ' + FONT; return x.measureText(s).width > (n.w || 60) * k; };
    while (set() && fs > 10) fs = fs > 17 ? FS.s : fs - 1; const Y = n.y * k; if (n.h) { x.fillStyle = INK; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]]) x.fillText(s, n.x * k + p * k / 2, Y + q * k / 2); }
    x.fillStyle = Array.isArray(n.c) ? `rgb(${n.c.slice(0, 3)})` : n.c || INK; x.fillText(s, n.x * k, Y);
  }
  return c;
}

// ---------------------------------------------------------------- "what really happened": a small play, 108 by 80, from the steps in court.json
export function play(o, snd = () => {}) {
  const Q = T.cases[o.k].show, W = 108, H = 80, th = {}, fx = [], P = { t: 0, over: false, say: Q.say }; let shout = null, beam = null;
  const look = { a: lookOf(o.a), b: lookOf(o.b) };
  function* walk(p, x, y, v) { const d = Math.hypot(x - p.x, y - p.y), n = d / v, x0 = p.x, y0 = p.y; p.anim = Math.abs(x - x0) >= Math.abs(y - y0) ? (x > x0 ? 'walk_right' : 'walk_left') : y > y0 ? 'walk_down' : 'walk_up'; p.t0 = P.t; const side = Math.abs(x - x0) >= Math.abs(y - y0) ? Math.sign(x - x0) : 0; if (side) p.dir = side; let s = 0; while (s < n) { s += yield; const u = Math.min(1, s / n); p.x = x0 + (x - x0) * u; p.y = y0 + (y - y0) * u; } p.stand = p.rest === 'idle' && p.who && side ? [side > 0 ? 'walk_right' : 'walk_left', 1] : null; rest(p); }
  const rest = p => { [p.anim, p.hold] = p.stand || [p.rest || 'idle', 0]; p.t0 = P.t; };      // standing the way they were walking
  function* wait(n) { let s = 0; while (s < n) s += yield; }
  const FACE = { left: ['walk_left', 1], right: ['walk_right', 1], down: ['idle'], up: ['walk_up', 1], closed: ['blink'] };
  const face = (p, d) => { const f = FACE[d] || [d]; p.anim = f[0]; p.hold = !!f[1]; p.t0 = P.t; const s = /left/.test(d) ? -1 : /right/.test(d) ? 1 : 0; if (s) { p.dir = s; if (f[1]) p.stand = f; } else p.stand = null; };
  function* run(L) {
    for (const s of L) { const [op, w, a, b, c, d] = s, p = th[w];
      if (op === 'put') th[w] = { art: a, x: b, y: c, z: d };
      else if (op === 'at') th[w] = { who: w, x: a, y: b, anim: c === 'closed' ? 'blink' : 'idle', rest: c === 'closed' ? 'blink' : 'idle', t0: P.t };
      else if (op === 'pet') th[w] = { pet: a, anim: 'idle', x: b, y: c, t0: P.t };
      else if (op === 'walk') { p.hold = false; yield* walk(p, a, b, c); }
      else if (op === 'petwalk') { const m = a < p.x; yield* walk(p, a, p.y, b); p.anim = 'idle'; p.left = m; }
      else if (op === 'petdo') { p.anim = a; p.t0 = P.t; if (a !== 'tailchase') p.bone = false; yield* wait(b); }
      else if (op === 'ridebone') p.bone = true;
      else if (op === 'ride') { delete th._ride; if (w) th._ride = { rider: w, on: a, dx: b, dy: c }; }
      else if (op === 'move') { const x0 = p.x, y0 = p.y; let q = 0; while (q < c) { q += yield; const u = Math.min(1, q / c); p.x = x0 + a * u; p.y = y0 + b * u; } }
      else if (op === 'face') { face(p, a); yield* wait(b); rest(p); }
      else if (op === 'face2') { face(th.a, w); face(th.b, a); yield* wait(b); rest(th.a); rest(th.b); }
      else if (op === 'with') p.held = a ? { art: a, dx: b, dy: c } : null;
      else if (op === 'del') delete th[w];
      else if (op === 'fx') fx.push({ n: w, on: a, t0: P.t, till: P.t + b });
      else if (op === 'fxs') fx.push({ art: w, x: a, y: b, t0: P.t, till: P.t + c });
      else if (op === 'snd') snd(w);
      else if (op === 'wait') yield* wait(w);
      else if (op === 'shout') { shout = { s: w, x: a, y: b, till: P.t + c }; yield* wait(c); }
      else if (op === 'beam') { beam = { p: [w, a, b, c], till: P.t + d }; yield* wait(d); }
      else if (op === 'both') { const G2 = s.slice(1).map(x => run(x)); let live = G2.map(g => !g.next().done); while (live.some(Boolean)) { const dt = yield; live = G2.map((g, i) => live[i] && !g.next(dt).done); } }
      else throw new Error('court step ' + op);
    }
  }
  const main = run(Q.do); let live = !main.next().done;
  P.tick = dt => { P.t += dt; if (live) live = !main.next(dt).done; P.over = !live; };
  const topOf = q => (q.art ? (ART.frames[q.art] || [0, 0, 0, 24])[3] : q.pet ? 15 : 20);
  P.draw = (c, ctx, k) => {                                   // c: the small canvas. ctx: the real one, already moved to the frame's corner, for words
    const sn = G.seasonNow();
    if (Q.bg === 'yard') { const f = ART.frames['bg_' + (ART.frames['bg_' + sn] ? sn : 'summer')]; const g = c.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, '#8ccdf0'); g.addColorStop(1, '#c4e8f8'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.drawImage(IMG, f[0] + 32, f[1] + 34, W, H, 0, 0, W, H); } else put(c, Q.bg, 0, 0);
    const L = Object.entries(th).filter(([q]) => q !== '_ride').map(([, q]) => q).sort((p, q) => (p.z || 0) - (q.z || 0) || p.y - q.y), ride = th._ride;
    for (const q of L) {
      if (ride && th[ride.on] === q) pet(c, ride.rider, P.t, q.x + ride.dx, q.y + ride.dy);
      if (q.who || q.pet) { c.fillStyle = 'rgba(30,24,50,.22)'; disc(c, R(q.x), R(q.y), 7, 2, 'rgba(30,24,50,.22)'); }
      if (q.who) { doll(c, look[q.who], q.anim, q.hold ? 0 : P.t - q.t0, q.x, q.y); if (q.held) stand(c, q.held.art, q.x + (q.who && q.dir ? q.dir * Math.abs(q.held.dx) : q.held.dx), q.y + q.held.dy); }
      else if (q.pet) { let a = q.pet + '_' + q.anim, m = !!q.left; if (!petF(a, 0)) a = q.pet + '_idle'; if (/walk/.test(q.anim)) m = false; pet(c, a, P.t - q.t0, q.x, q.y, m); if (q.bone) stand(c, 'bone', q.x + (/left/.test(q.anim) || q.left ? -11 : 11), q.y - 5); }
      else { const n = q.art === 'crow' ? 'crow_' + Math.floor(P.t * 6) % 2 : q.art; stand(c, n, q.x, q.y); if (q.held) stand(c, q.held.art, q.x + q.held.dx, q.y + q.held.dy); }
    }
    if (beam && P.t < beam.till) { const [x0, y0, x1, y1] = beam.p; for (let i = 0; i < 9; i++) if ((i + Math.floor(P.t * 14)) % 3) { c.fillStyle = '#ff6a6a'; c.fillRect(R(x0 + (x1 - x0) * i / 8), R(y0 + (y1 - y0) * i / 8), 2, 1); } }
    if (Q.night) { c.fillStyle = `rgba(22,26,84,${Q.night})`; c.fillRect(0, 0, W, H); if (Q.bg === 'bg_porch') { glow(c, 42, 30, 15, 15, '255,214,130', .5); } }
    for (const f of fx) if (P.t < f.till) { const u = P.t - f.t0;
      if (f.art) { for (let i = 0; i < 3; i++) { const v = (u * 1.6 + i / 3) % 1; put(c, f.art, f.x + (i - 1) * 9 - 4, f.y - 12 * Math.sin(v * Math.PI) + v * 8); } continue; }
      const q = f.on[0] === '@' ? { x: +f.on.slice(1).split(',')[0], y: +f.on.slice(1).split(',')[1], art: '-' } : th[f.on]; if (q) drawFx(c, f.n, q.x + (f.n === 'fx_zzz' || f.n === 'fx_sweat' ? 9 : 0), Math.max(6, q.y - (q.art === '-' ? 0 : topOf(q)) - (f.n === 'fx_sweat' ? -3 : 4) - (Math.floor(u * 3) % 2))); }
    P.words = () => { if (shout && P.t < shout.till) drawBubble(ctx, shout.x * k, shout.y * k + 40 * k / 3, shout.s, k / 3, { clamp: false, size: FS.m }); };
  };
  return P;
}

// ---------------------------------------------------------------- the screen
const CSS = `.ct{position:absolute;inset:0;z-index:9000;overflow:hidden;background:#2f3778;touch-action:none;font-family:var(--font);color:var(--ink)}.ct>canvas{position:absolute;inset:0;width:100%;height:100%}
.ct-top{position:absolute;left:8px;right:8px;top:calc(1px + env(safe-area-inset-top));height:44px;display:flex;align-items:center;pointer-events:none}.ct-x{pointer-events:auto;width:48px;height:44px;border:3px solid var(--ink);background:var(--cream);font-size:var(--f2);padding:0;border-radius:0}
.ct-n{flex:1;text-align:center;padding-right:48px;font-size:var(--f2);line-height:20px;color:#fff;text-shadow:2px 0 var(--ink),-2px 0 var(--ink),0 2px var(--ink),0 -2px var(--ink),2px 2px var(--ink)}
.ct-p{position:absolute;left:0;right:0;bottom:0;height:340px;background:var(--cream);border-top:4px solid var(--ink);padding:8px 18px 0;box-sizing:border-box}.ct-p.see{background:none;border-color:transparent}
.ct-h{font-size:var(--f2);line-height:22px;min-height:26px;text-align:center}.ct-p .btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:${AT}px;margin:0 0 5px;font-size:var(--f2);line-height:19px;padding:2px 8px;box-sizing:border-box;text-align:center;white-space:normal}
.ct-2{display:flex;gap:8px}.ct-2 .btn{flex:1;min-width:0}.ct-p .btn canvas{flex:none;image-rendering:pixelated}.ct-p .btn .grow{flex:1;text-align:left}.ct-p .btn[disabled]{opacity:.45}
.ct-low{position:absolute;left:18px;right:18px;bottom:calc(22px + env(safe-area-inset-bottom));text-align:center;font-size:var(--f2);line-height:20px;color:#7a6a80;pointer-events:none}.see .ct-low,.see .ct-h{color:#fff;text-shadow:2px 0 var(--ink),-2px 0 var(--ink),0 2px var(--ink),0 -2px var(--ink)}
.ct-ham{position:absolute;left:0;right:0;top:62px;height:128px}.ct-p .ct-chg{position:absolute;left:18px;right:18px;bottom:92px;width:auto;margin:0}.ct-say{font-size:var(--f3);line-height:26px;text-align:center;padding:10px 4px}
.ct-r{display:flex;align-items:center;gap:10px;font-size:var(--f2);line-height:20px;margin:4px 0;min-height:44px}.ct-r canvas{image-rendering:pixelated;flex:none}.ct-t{font-size:var(--f3);line-height:28px;text-align:center;margin:2px 0 4px}`;
const PH = 340;

export async function go(ui, o = {}) {
  const on = waiting(); if (!on || RUN || !T) return; const W = T.words, C = T.cases[on.k];
  if (gone(on)) return void over(); if (!on.paid && S.energy < T.rules.energy) return void ui.toast(W.tired, '', 'moon'); RUN = {}; try { await art(); } catch (e) { RUN = null; throw e; }
  if (!document.getElementById('courtCss')) { const s = document.createElement('style'); s.id = 'courtCss'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'ct'; el.innerHTML = '<canvas></canvas><div class="ct-top"><button class="ct-x"></button><div class="ct-n"></div></div><div class="ct-p"></div>'; (o.root || ui.app).appendChild(el);
  const was = { q: ui.quiet, s: ui.inShift }; ui.quiet = true; ui.inShift = true; { const n = document.getElementById('notifs'); if (n) n.innerHTML = ''; const p = document.getElementById('peek'); if (p) p.classList.remove('on'); }
  const cv = $(el, 'canvas'), ctx = cv.getContext('2d'), lo = new Lo(), box = $(el, '.ct-p'), X = $(el, '.ct-x'), title = $(el, '.ct-n'), rm = uk.still();
  const st = RUN = { ph: '', t: 0, at: 0, el, on, heard: Object.assign({}, on.heard), looks: (on.looks || []).slice(), pick: null, bub: null, line: [], ham: 0, hv: 0, pose: {}, mt: 5 };
  const time = G.timeNow(), sn = ART.frames['bg_' + G.seasonNow()] ? G.seasonNow() : 'summer', me = Object.assign({}, ui.myLook(), { dressed: true });
  // four neighbors, the same four for the whole fight. Nobody in a hat: the caps in this town are Dot's
  let seed = S.court.n * 97 + 11; const rnd = () => dice(++seed), crowd = [0, 1, 2, 3].map(i => { const l = ME.randomLook({}, rnd); l.hat = l.beard === 'full' ? 'none' : 'none'; l.dressed = true; if (l.bottom === 'boxers') l.bottom = 'pants'; if (l.shoes === 'none') l.shoes = 'sneakers'; if (['robe', 'tank', 'waders', 'holiday'].includes(l.top)) l.top = 'tee'; return { l: ME.fixLook(l) || l, i, p: rnd() * 4 }; });
  const looks = { a: lookOf(on.a), b: lookOf(on.b) };
  const ok = () => st.t - st.at > .38, snd = (n, q) => uk.sfx(n, q); let raf = 0, last = 0, dead = false, k = 3, dpr = 1, cw = 0, ch = 0, geo = {};
  const speak = (w, text, more = {}) => st.line.push(Object.assign({ w, text }, more));
  const size = () => { dpr = Math.min(3, window.devicePixelRatio || 1); const r = el.getBoundingClientRect(); cw = el.clientWidth; ch = el.clientHeight; k = Math.max(1, R(3 * dpr)); const w = R(cw * dpr), h = R(ch * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } void r;
    const aw = Math.ceil(w / k), sh = Math.floor((ch - PH) * dpr / k), ox = Math.floor((aw - 140) / 2), oy = sh - 142, cx = Math.floor(aw / 2), fl = oy + 84; geo = { aw, ah: Math.ceil(h / k), sh, ox, oy, cx, back: fl + 17, mid: fl + 37, front: fl + 49, xa: cx - 41, xb: cx + 41, seats: [cx - 47, cx - 25, cx + 25, cx + 47] }; };

  const close = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); clearTimeout(raf); el.remove(); window.removeEventListener('resize', size); ui.quiet = was.q; ui.inShift = was.s; RUN = null; todoChanged(); G.save(); G.emit('change'); if (o.done) o.done(); };
  const phase = (p, html, cls = '') => { st.ph = p; st.at = st.in = st.t; box.className = 'ct-p ' + cls; box.innerHTML = html; X.innerHTML = p === 'proof' || p === 'decide' || p === 'gavel' ? '&#9664;' : '&#10005;'; X.style.visibility = /bang|show|end/.test(p) ? 'hidden' : ''; title.textContent = p === 'show' ? W.truth : C.title; };
  const keep = () => { on.heard = st.heard; on.looks = st.looks; G.save(); };
  const tap = (q, f) => box.querySelectorAll(q).forEach(b => { b.onclick = () => { if (ok()) f(b); }; });
  const face = (id, z = 40) => { const c = ME.lookPortrait(looks[id], z); return c; };

  const start = () => { phase('start', `<div class="ct-h">${esc(W.case)}</div><div class="ct-t">${esc(C.title)}</div><div class="ct-h" style="padding:6px 0 14px">${esc(W.how)}</div><button class="btn gold" data-go>${esc(W.start)} ${uk.icon('bolt', 1)}</button><button class="btn plain" data-no>${esc(W.leave)}</button>`);
    tap('[data-go]', () => { if (!on.paid) { if (S.energy < T.rules.energy) return void ui.toast(W.tired, '', 'moon'); G.spendEnergy(T.rules.energy); on.paid = 1; } snd('hammer_tap'); keep(); hear(); }); tap('[data-no]', close); };
  const hear = () => { const h = st.heard, all = h.a && h.b, x = h.a ? on.b : on.a;
    phase('hear', `<div class="ct-h">${esc(all ? W.again : h.a || h.b ? fill(W.hear_one, { x: nm(x) }) : fill(W.hear, on))}</div><div class="ct-2" style="margin-top:6px"><button class="btn ${h.a ? 'plain' : 'gold'}" data-w="a" style="min-height:64px">${esc(nm(on.a))}</button><button class="btn ${h.b ? 'plain' : 'gold'}" data-w="b" style="min-height:64px">${esc(nm(on.b))}</button></div>${all ? `<button class="btn gold" data-n style="min-height:56px;margin-top:8px">${esc(W.look)}</button>` : ''}`);
    box.querySelectorAll('[data-w]').forEach(b => b.prepend(face(b.dataset.w))); tap('[data-w]', b => talk(b.dataset.w)); tap('[data-n]', () => { snd('flip'); look(); }); };
  const talk = w => { if (!/hear|look|decide/.test(st.ph)) return; st.line = []; st.bub = null; C[w].forEach((s, i) => speak(w, fill(s, on), i === C[w].length - 1 ? { end: () => { if (!st.heard[w]) { st.heard[w] = 1; keep(); if (st.ph === 'hear') hear(); } } } : {})); };
  const look = () => { const n = T.rules.looks - st.looks.length;
    phase('look', `<div class="ct-h">${esc(n >= 2 ? W.looks2 : n ? W.looks1 : W.looks0)}</div>${C.places.map((p, i) => { const s = st.looks.includes(i); return `<button class="btn ${s ? 'plain' : 'teal'}" data-p="${i}" ${!s && !n ? 'disabled' : ''}><span class="grow">${esc(fill(p, on))}</span></button>`; }).join('')}${st.looks.length ? `<button class="btn gold" data-n>${esc(W.decide)}</button>` : ''}`);
    box.querySelectorAll('[data-p]').forEach(b => { const i = +b.dataset.p, seen = st.looks.includes(i), c = document.createElement('canvas'), x = c.getContext('2d'); x.imageSmoothingEnabled = false; if (seen) { const q = proof(on, i, 1); c.width = 54; c.height = 36; x.imageSmoothingEnabled = false; x.drawImage(q, 27, 22, 54, 36, 0, 0, 54, 36); } else { const f = ART.frames.look; c.width = f[2]; c.height = f[3]; c.style.cssText = `width:${f[2] * 2}px;height:${f[3] * 2}px;margin:0 11px`; put(x, 'look', 0, 0); } b.prepend(c); });
    tap('[data-p]', b => see(+b.dataset.p)); tap('[data-n]', () => { snd('flip'); decide(); }); };
  const see = i => { const fresh = !st.looks.includes(i); if (fresh) { if (st.looks.length >= T.rules.looks) return; st.looks.push(i); keep(); } st.see = i; st.line = []; st.bub = null; st.pic = proof(on, i, k); snd(fresh ? 'paper_rustle' : 'flip');
    phase('proof', `<div class="ct-say">${esc(fill(C.places[i], on))}</div><button class="btn gold" data-n style="min-height:56px">${esc(W.back)}</button>`); st.fresh = fresh; tap('[data-n]', back); };
  const back = () => { snd('flip'); look(); if (st.fresh) { st.fresh = false; speak('c' + Math.floor(Math.random() * 4), any(T.said.proof)); } };
  const RUL = () => ({ a: fill(W.wins, { x: nm(on.a) }), b: fill(W.wins, { x: nm(on.b) }), both: W.both, third: fill(C.third, on) });
  const decide = () => { const L = RUL(); st.line = []; st.bub = null; phase('decide', `<div class="ct-h">${esc(W.rule)}</div><div class="ct-2"><button class="btn navy" data-r="a" style="min-height:58px">${esc(L.a)}</button><button class="btn navy" data-r="b" style="min-height:58px">${esc(L.b)}</button></div><button class="btn navy" data-r="both">${esc(L.both)}</button><button class="btn teal" data-r="third" style="min-height:66px">${esc(L.third)}</button>`);
    tap('[data-r]', b => { st.pick = b.dataset.r; snd('flip'); gavel(); }); };
  const gavel = () => { st.ham = 0; st.hv = 0; st.lift = false; st.line = []; st.bub = null; phase('gavel', `<div class="ct-h" style="padding-top:2px">${esc(RUL()[st.pick])}</div><div class="ct-ham"></div><button class="btn plain ct-chg" data-c>${esc(W.change)}</button><div class="ct-low">${esc(W.gavel)}</div>`, 'see');
    tap('[data-c]', decide); const h = $(box, '.ct-ham'); h.onpointerdown = e => { e.preventDefault(); if (!ok() || st.ph !== 'gavel') return; try { h.setPointerCapture(e.pointerId); } catch (x) {} st.lift = true; st.down = false; st.upAt = st.t; snd('cloth_flap', { vol: .5 }); };
    h.onpointerup = () => { if (st.lift) st.down = true; }; h.onpointercancel = () => { st.lift = false; st.down = false; }; };      // up while you hold it, down when you let go. A touch the phone takes away puts it back
  const bang = () => { st.res = rule(on, st.pick); st.lift = false; st.ham = 0; st.boom = st.t; snd('thwack'); snd('hammer_tap', { delay: 90 }); uk.buzz([30, 40, 60]); uk.shake(el, 6, 380); $(box, '.ct-chg').remove(); $(box, '.ct-low').remove(); st.ph = 'bang'; st.at = st.t; X.style.visibility = 'hidden'; };
  const show = () => { st.play = play(on, n => snd(n)); st.acc = 0; phase('show', `<div class="ct-say" style="visibility:hidden">${esc(fill(st.play.say, on))}</div><button class="btn gold" data-n style="min-height:56px;visibility:hidden">${esc(W.look_done || 'OK')}</button><div class="ct-low">${esc(W.skip)}</div>`); tap('[data-n]', end); };
  const skip = () => { let n = 0; while (!st.play.over && n++ < 1200) st.play.tick(.05); };
  const end = () => { if (st.ph !== 'show') return; const v = st.res, good = v.kind === 'right' || v.kind === 'close', row = w => { const n = v[w], x = nm(on[w]), s = n >= 4 ? W.h_up : n <= -20 ? W.h_down : n < 0 ? W.h_half : ''; return s ? `<div class="ct-r" data-f="${w}"><div class="grow">${esc(fill(s, { x }))}</div></div>` : ''; };
    const rows = row('a') + row('b'); phase('end', `<div class="ct-t">${esc(v.kind === 'close' ? W.r_close : good ? W.r_right : v.kind === 'silly' ? W.r_silly : W.r_wrong)}</div>${rows || `<div class="ct-h" style="padding:8px 0">${esc(W.h_none)}</div>`}<button class="btn gold" data-n style="min-height:56px;margin-top:8px">${esc(W.done)}</button>`);
    box.querySelectorAll('[data-f]').forEach(e => { e.prepend(face(e.dataset.f)); const c = document.createElement('canvas'), n = v[e.dataset.f] > 0 ? 'fx_heart_plus' : 'fx_heart_minus', f = SP.fx.frames[n]; c.width = f[2] + 1; c.height = f[3]; c.style.width = (f[2] + 1) * 2 + 'px'; drawFx(c.getContext('2d'), n, f[2] / 2, f[3] / 2); e.append(c); }); tap('[data-n]', close);
    const S2 = T.said, cr = good ? 'yay' : v.kind === 'silly' ? 'laugh' : 'boo', first = good ? (v.says.b === 'won' ? 'b' : 'a') : v.says.b === 'wronged' ? 'b' : 'a', other = first === 'a' ? 'b' : 'a';
    st.mood = cr; st.moodAt = st.t; snd(good ? 'cheer' : cr === 'laugh' ? 'rimshot' : 'record_scratch'); if (good && !rm) uk.confetti(el, { n: 60 });
    const c0 = Math.floor(Math.random() * 4), y = any(S2[cr]); speak('c' + c0, y); const L1 = any(S2[v.says[first]]); speak(first, L1); let L2 = any(S2[v.says[other]].filter(s => s !== L1)); speak(other, L2); };

  X.onclick = () => { if (!ok()) return; if (st.ph === 'proof') back(); else if (st.ph === 'decide') look(); else if (st.ph === 'gavel') decide(); else if (/start|hear|look/.test(st.ph)) close(); };
  cv.onpointerdown = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * dpr / k, y = (e.clientY - r.top) * dpr / k; if (st.t - st.at < .38) return;
    if (st.ph === 'show') { if (!st.play.over) skip(); return; } if (st.ph === 'proof') return;
    if (st.bub && st.t - st.bub.t0 > .25) { st.bub.till = st.t; return; }                                                          // a tap reads on
    if (/hear|look|decide/.test(st.ph)) for (const w of ['a', 'b']) if (Math.abs(x - geo['x' + w]) < 17 && y > geo.front - 34 && y < geo.front + 8) return talk(w); };

  const spot = w => (w === 'a' ? [geo.xa, geo.front - 22] : w === 'b' ? [geo.xb, geo.front - 22] : [geo.seats[+w[1]], geo.back - 22]);
  const paint = () => {
    const g = geo; lo.start(g.aw, g.ah); const c = lo.x, sk = { morning: ['#f6c89a', '#cfe6ee'], evening: ['#e8845a', '#f8c890'], night: ['#1c2358', '#46508c'] }[time] || ['#7cc4ee', '#c4e8f8'];
    for (let y = 0, h = g.oy + 86; y < h; y += 6) { const u = y / h, m = (i, a = parseInt(sk[0].slice(1 + i * 2, 3 + i * 2), 16), b = parseInt(sk[1].slice(1 + i * 2, 3 + i * 2), 16)) => R(a + (b - a) * u); c.fillStyle = `rgb(${m(0)},${m(1)},${m(2)})`; c.fillRect(0, y, g.aw, 6); }
    if (time === 'night') { c.fillStyle = '#f4f1ea'; for (let i = 0; i < 18; i++) c.fillRect(R(dice(i + 5) * g.aw), R(dice(i + 60) * (g.oy + 40)), 1, 1); }
    put(c, 'bg_' + sn, g.ox, g.oy); const mood = st.ph === 'end' ? st.mood : '', mt = st.t - (st.moodAt || 0), up = (mood === 'yay' && mt < 3.2) || (st.ph === 'bang'), sh = (x, y, r = 7) => disc(c, R(x), R(y), r, 2, 'rgba(30,24,50,.2)'), marks = [], fx = (n, x, y) => marks.push(() => drawFx(c, n, x, y));      // marks go over the evening
    crowd.forEach((p, i) => { const x = g.seats[i], y = g.back, cn = 'abcd'[i]; sh(x, y, 9); stand(c, 'chair_' + cn, x, y); if (up) doll(c, p.l, st.ph === 'bang' ? 'jump' : i % 2 ? 'jump' : 'wave', st.t + p.p, x, y + 2); else { doll(c, p.l, 'seat', 0, x, y - 1); put(c, 'arms_' + cn, x - 10, y - 9); }
      if (mood === 'boo' && mt < 3) fx(i % 2 ? 'fx_sweat' : 'fx_exclaim', x + (i % 2 ? 9 : 0), y - 25); });
    const hammer = st.ph === 'gavel' || st.ph === 'bang'; sh(g.cx, g.mid + 5, 22); doll(c, me, hammer && st.ham > .15 ? 'wave' : 'idle', st.t, g.cx, g.mid - 9); put(c, 'table', g.cx - 24, g.mid - 13); put(c, 'block', g.cx + 9, g.mid - 15); if (!hammer) put(c, 'hammer', g.cx + 8, g.mid - 18);
    if (hammer) { if (st.ham > .15) put(c, 'hammer_up', g.cx + 8, g.mid - 27); else put(c, 'hammer', g.cx + 8, g.mid - 18); }
    for (const w of ['a', 'b']) { const x = g['x' + w], v = st.res, s = st.ph === 'end' && v && v.says[w], me2 = st.bub && st.bub.w === w; let a = 'idle'; if (me2) a = 'talk'; else if (s === 'won' && mt < 5) a = 'jump'; else if ((s === 'both' || s === 'cleared') && mt < 5) a = w === 'a' ? 'point_right' : 'point_left'; else if ((st.t + (w === 'a' ? 0 : 1.7)) % 4.2 > 4.05) a = 'blink';
      sh(x, g.front); doll(c, looks[w], a, st.t, x, g.front); const other = w === 'a' ? 'b' : 'a';
      if ((st.ph === 'hear' || st.ph === 'look') && st.bub && st.bub.w === other) fx('fx_anger', x + 10, g.front - 22 - Math.floor(st.t * 3) % 2); else if (st.ph === 'hear' && !st.heard[w] && !st.bub) fx('fx_question', x, g.front - 27 - Math.floor(st.t * 2) % 2);
      if (s === 'sulk') marks.push(() => put(c, 'cloud', x - 8, g.front - 29 + Math.floor(st.t) % 2)); else if (s === 'wronged' && !me2) fx('fx_anger', x + 10, g.front - 22); else if (s === 'cleared' || s === 'both') fx('fx_heart', x, g.front - 26 - Math.floor(st.t * 2) % 2); }
    if (time === 'night' || time === 'evening') { c.fillStyle = time === 'night' ? 'rgba(18,22,80,.36)' : 'rgba(255,120,50,.13)'; c.fillRect(0, 0, g.aw, g.sh + 2); } marks.forEach(f => f());
    if (hammer) {                                             // the table top, close up
      const y0 = g.sh, cy = y0 + 45, cx = g.cx; for (let y = y0; y < g.ah; y += 12) { c.fillStyle = (y - y0) / 12 % 2 ? '#8f6242' : '#9a6b48'; c.fillRect(0, y, g.aw, 12); c.fillStyle = '#75502f'; c.fillRect(0, y + 11, g.aw, 1); for (let i = 0; i < 4; i++) { c.fillStyle = '#83583a'; c.fillRect(R(dice(y + i * 9) * g.aw), y + 3 + i * 2 % 7, 9, 1); } } c.fillStyle = INK; c.fillRect(0, y0, g.aw, 2);
      disc(c, cx - 14, cy + 11, 36, 7, 'rgba(40,24,40,.3)'); stand(c, 'big_block', cx - 16, cy + 13); const A = st.ham * .42, u = st.boom != null ? st.t - st.boom : 9;
      c.save(); c.imageSmoothingEnabled = false; c.translate(cx + 66, cy - 12 - R(st.ham * 10)); c.rotate(A); put(c, 'big_hammer', -99, -20); c.restore();
      if (u < .4) for (const s of [-1, 1]) drawFx(c, 'fx_dust_' + Math.min(2, Math.floor(u / .13)), cx - 16 + s * (30 + u * 30), cy + 8); if (u < .1 && !rm) { c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(0, 0, g.aw, g.ah); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(lo.c, 0, 0, g.aw * k, g.ah * k);
    if (st.ph === 'proof' || st.ph === 'show') {              // a framed picture in front of the yard
      const w = 108 * k, h = 80 * k, x = R((cv.width - w) / 2), top = R(50 * dpr), y = Math.max(top, R(top + ((ch - PH) * dpr - top - h) / 2 - 2 * k)), b = 2 * k, u = rm ? 1 : Math.min(1, (st.t - st.in) / .18); ctx.fillStyle = 'rgba(24,20,50,.62)'; ctx.fillRect(0, 0, cv.width, R((ch - PH) * dpr)); const dy = R((1 - u) * 30 * dpr);
      ctx.fillStyle = INK; ctx.fillRect(x - b * 2, y - b * 2 + dy, w + b * 4, h + b * 4); ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x - b, y - b + dy, w + b * 2, h + b * 2);
      if (st.ph === 'proof') ctx.drawImage(st.pic, x, y + dy); else { lo2.start(108, 80); const P = st.play; ctx.save(); ctx.translate(x, y + dy); P.draw(lo2.x, ctx, k); ctx.imageSmoothingEnabled = false; ctx.drawImage(lo2.c, 0, 0, w, h); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); P.words(); ctx.restore(); }
    } else if (st.bub) { const [x, y] = spot(st.bub.w); drawBubble(ctx, x * k, y * k, st.bub.text, dpr, { size: FS.m, maxW: 220, maxWide: 300 }); }
  };
  const lo2 = new Lo();
  const step = dt => {
    st.t += dt;
    if (st.bub && st.t >= st.bub.till) { const b = st.bub; st.bub = null; if (b.end) b.end(); }
    if (!st.bub && st.line.length && !/proof|show|gavel|bang/.test(st.ph)) { const b = st.line.shift(); b.t0 = st.t; b.till = st.t + readSecs(b.text); st.bub = b; if (b.w === 'a' || b.w === 'b') G.emit('say', { who: on[b.w], text: b.text, where: 'court' }); else snd('pop', { vol: .4 }); st.mt = 7; }
    if (!st.bub && !st.line.length && /hear|look|decide/.test(st.ph) && (st.mt -= dt) < 0) { st.mt = 9; speak('c' + Math.floor(Math.random() * 4), any(T.said.mutter)); }
    if (st.ph === 'gavel') { const h = $(box, '.ct-h'); if (h) h.style.visibility = st.ham > .1 ? 'hidden' : '';      // the hammer passes over the words
      if (st.lift && !(st.down && st.ham > .9)) { st.ham = Math.min(1, st.ham + dt * 7); st.hv = 0; } else if (st.down) { st.lift = false; st.hv += dt * 90; st.ham -= st.hv * dt; if (st.ham <= 0) { st.down = false; bang(); } } else st.ham = Math.max(0, st.ham - dt * 3); }
    else if (st.ph === 'bang' && st.t - st.at > 1.15) show();
    else if (st.ph === 'show') { if (!st.play.over) st.play.tick(dt); if (st.play.over) { const b = $(box, '[data-n]'); if (b && b.style.visibility) { b.style.visibility = $(box, '.ct-say').style.visibility = '';      // the words come after the joke, not before it
      st.at = Math.max(st.at, st.t - .1); const q = $(box, '.ct-low'); if (q) q.remove(); } } }
  };
  const next = () => { raf = hid ? setTimeout(() => frame(performance.now()), 33) : requestAnimationFrame(frame); }, hid = /[?&]test=/.test(location.search);      // (a hidden browser hardly ever draws: the tests go by the clock)
  const frame = now => { if (dead) return; next(); if (now - last < 24) return; const dt = Math.min(.08, (now - last) / 1000 || 0); last = now; if (!st.hold) step(dt); if (!dead) paint(); };
  Object.assign(st, { close, step, paint, geo: () => geo, talk, skip }); size(); window.addEventListener('resize', size); X.innerHTML = ''; if (on.paid) (st.looks.length ? look : hear)(); else start(); next();
}
export const running = () => RUN;                             // (the tests)

export function install(UI) {
  if (!T || UIC) return; UIC = UI; UI.prototype.openCourt = function () { return go(this); };
  G.mornings.push(morning); addTodo(todo);
}
