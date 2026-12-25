// The eye scenes (Clover, 2026-12-24, Rook's brief). The big little-world scenes that don't fit on the map still really happen
// there: the map's own little figures come out and stand or walk at the spot in a small version, and a small eye floats over
// them. Tap the eye or the people and the scene plays big in its own window, on its own stage, the same as on the
// animations page; when it ends (or you close it) you're back on the same spot of the map and the little figures finish up
// and go. Ignore the eye and it just goes away.
//  - Loaded by street.js only when an eye is about to show, with its pack (w3.js + assets/world/w3.png).
//  - The eye: small, blinks now and then; no number, no sound, no buzz; never under the floating phone or the top buttons
//    (it hides while it would be); tapping it costs nothing and gives nothing.
//  - The window: about the phone's width, a pixel frame, a close X (44 px), a tap outside closes it, the map waits behind it,
//    the scene's title from the ideas list under it and no other words; it ends by itself. Its sounds
//    play while it's open (the scenes' own recordings, under the Sound settings) and stop when it closes (Bram, 12-25).
//  - The real people: their own map figure (the one the map has out, or out of their own door), only at their own house;
//    whoever of the family is out by the house steps indoors first and comes back out after (nobody in two places, the girls
//    never out there with somebody from out of town). Opening any house, a new day or another neighborhood ends it at once.
// street.js calls start(p), update(c, dt), draw(c, ctx) (map, in the people pass), drawTop(c, ctx, k) (screen), tap(c, x, y),
// stop(c, now).
import * as uk from '../uikit.js';
/*[full*/ import { onStage } from '../blur.js'; import { nudity, BLUR } from '../edition.js'; /*full]*/
let A = null; const DEFS = {}; let MINI = null;
const SPEED = 16, EYE_T = 22, INK = '#2b2340';
// the titles under the window (the ideas list, world/ideas.js)
const TITLE = { 53: 'Umbrella fight', 60: 'No wind', 62: 'Leaf blower and one leaf', 69: 'Metal detector', 73: 'Grown-up hopscotch', 85: "What's in the box?", 86: 'Snow angel problem',
  92: 'The big sneeze', 140: 'One bicycle', 143: 'Snowman rivals', 146: 'Slow motion', 267: 'Bear walks your dad', 269: 'Dad washes the car', 270: 'Dad learns the dance',
  271: 'Mom hugs everybody', 272: 'Mom waves goodbye', 273: "Madi's movie night", 274: "Dani's elbow gets the mailbox", 275: 'Bear rides up front', 277: 'Phil carries the fridge',
  278: 'Phil fixes the streetlight', 279: 'Phil builds a deck', 280: 'The birds help Phil', 281: 'Hannah brings one home', 282: 'Hannah opens the door', 283: 'Nibbler judges the street',
  284: 'Alexis and the parking meter', 285: 'Alexis helps with the groceries', 286: 'Pablo washes the stop sign', 287: 'Pablo and the car',
  // (the second group, w5: Clover 12-24)
  54: 'Five leashes', 55: 'Missed the bus', 56: 'Parallel parking', 57: "Only runs when you're looking", 58: "Where'd I park?", 59: 'Bag of oranges', 63: 'The leaf pile', 66: 'Legs and a box', 68: 'Dancing to the car alarm', 72: 'Mailbox regret', 76: 'Runaway couch', 78: 'Calm on a skateboard', 80: "Lu Lu's got a hat", 82: 'Sleepwalker', 84: 'One pigeon', 91: 'Watering the wrong yard', 134: 'Hose fight', 135: 'Lawn chair wars', 136: 'Mattress in the wind', 137: 'Pushing the car', 144: 'Bench slide', 149: 'Two in one coat', 150: 'Mowing in step', 151: 'Hedge war', 152: 'Dodging the parking officer', 153: 'Cup of sugar', 154: 'Is this your car?', 156: 'Bus stop dance-off', 161: 'Teaching a grown-up to ride', 175: 'Shoveling it back', 183: 'Dollar on a string', 186: 'Trimming the hedge to listen', 187: 'Slowest prank ever', 192: 'Face on the glass', 194: 'Mail through the slot', 199: 'Ice cream truck', 200: 'The line for nothing', 202: 'The wave', 205: 'Fog', 206: 'First snow', 218: 'Dud firework' };
/*[full*/
// the second batch (w6, Bram 12-25). SKIN: who'd be undressed in them (they're always behind a towel, a board, a sill or a newspaper) and the colour of their squares. Not the one behind the newspaper (np_): the paper covers him, and it's the whole joke
Object.assign(TITLE, { 18: 'The mystery key', 27: 'Naked ironing', 28: 'Both legs asleep', 29: 'Covering the noise', 30: 'Dressed for the door', 31: 'Shower big finish', 50: 'Locked out in a towel', 51: 'Run for the paper', 52: 'Trash day robe',
  111: 'Bathroom line', 112: 'Used to it', 113: 'Wrong door', 114: 'It was the chair', 181: 'Polite nod', 182: 'Vacuuming with the curtains open' });
const BATCH2 = new Set([18, 27, 28, 29, 30, 31, 50, 51, 52, 111, 112, 113, 114, 181, 182]), SKIN = { carl: '#ffe4cc', dean: '#d6a876' };
function cover(s) { for (const a of s.actors) { const m = /^(?:ib|wb|dd|tw|cb)_(\w+)$/.exec(a.set || ''); if (m) a.after = (g, q) => { if (BLUR && !nudity()) onStage(g, q, SKIN[m[1]], s.t); }; } }
/*full]*/
const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
export async function load(api) {
  A = api;
  const mod = await import('./w3.js'), im = await img('assets/world/' + mod.ART.image);
  const kits = {}; for (const [k, v] of Object.entries(mod.ART.kits)) kits[k + '~w3'] = v;
  A.ST.addPack(Object.assign({}, mod.ART, { kits }), im);   // (and the stage's outdoor pieces, for the yards and the park)
  for (const [k, mk] of Object.entries(mod.SCENES)) { const def = mk(); def.n = +k; def.art = (def.art || []).map(a => a + '~w3'); await A.ST.prepDef(def); DEFS[+k] = def; }
  const P = (kits['clover~w3'] || {}).props; MINI = { img: im, frames: (P && P.frames) || {} };
}
// the second group's pack (w5.js + assets/world/w5.png) comes in only when one of its scenes is about to show
let W5 = null;
/*[full*/ let W6 = null;
async function second() {   // the second batch's pack: its picture is inside the js
  const mod = await import('./w6.js'), im = await img(mod.ART.image);
  const kits = {}; for (const [k, v] of Object.entries(mod.ART.kits)) kits[k + '~w6'] = v;
  A.ST.addPack(Object.assign({}, mod.ART, { kits }), im);
  for (const [k, mk] of Object.entries(mod.SCENES)) { const def = mk(); def.n = +k; def.art = (def.art || []).map(a => a + '~w6'); await A.ST.prepDef(def); DEFS[+k] = def; }
  return true;
} /*full]*/
export function ensure(n) {
  if (DEFS[n]) return Promise.resolve(true);
  /*[full*/ if (BATCH2.has(n)) return W6 || (W6 = second().catch(e => { W6 = null; throw e; })); /*full]*/
  return W5 || (W5 = (async () => {
    const mod = await import('./w5.js'), im = await img('assets/world/' + mod.ART.image);
    const kits = {}; for (const [k, v] of Object.entries(mod.ART.kits)) kits[k + '~w5'] = v;
    A.ST.addPack(Object.assign({}, mod.ART, { kits }), im);
    for (const [k, mk] of Object.entries(mod.SCENES)) { const def = mk(); def.n = +k; def.art = (def.art || []).map(a => a + '~w5'); await A.ST.prepDef(def); DEFS[+k] = def; }
    return true;
  })().catch(e => { W5 = null; throw e; }));
}
export const defs = () => DEFS;
const M = () => A.M;
const seedOf = n => 1 + ((A.S.day || 1) * 7 + n) % 97;
// ------------------------------------------------------------------------------------------------ the small version
export function start(p) {
  const e = A.EYES[p.n], def = DEFS[p.n]; if (!def) return null;
  try { uk.SND.need(A.ST.soundsOf(def)); } catch (err) {}   // (loaded by the time the eye's tapped)
  const seed = seedOf(p.n), sc = A.ST.makeScene(def, seed), V = A.view();
  const c = { p, n: p.n, e, seed, sc, t: 0, phase: 'in', figs: [], aside: [], held: new Set(), eyeA: 0, eyeT: 0, open: false, done: false, blinkAt: 1.5 + (p.n % 3), eyeDone: false };
  const y = p.y, door = p.door, edgeX = side => side < 0 ? V.x0 - 14 : V.x1 + 14;
  const sideIn = X => (p.offL && p.offR) ? (X - V.x0 < V.x1 - X ? -1 : 1) : p.offL ? -1 : 1;
  const mk = (who, extra) => Object.assign({ who, x: 0, y, sp: 0, dir: 1, day: true }, extra);
  // the family out by the house (anybody not in the small version) steps indoors first
  if (p.lot) for (const w of M().walkers.slice()) {
    const t = A.S.tenants && A.S.tenants[w.who], vis = (e.visit || []).includes(w.who);
    if (vis && !w.temp && Math.abs(w.y - y) <= 14) { hold(c, w); c.aside.push({ w, orig: snap(w), tx: door[0], alpha: 1, state: 'in' }); continue; }   // (round at a friend's: along to his door and in)
    if (w.temp || !t || t.house !== p.lot || A.awayNow(w.who)) continue;
    if ((e.f || []).some(q => q[0] === w.who) || ((e.f || []).some(q => q[0] === 'adult') && w.who === adultFor(c))) continue;
    if (Math.abs(w.y - y) > 16 || w.x < p.lx[0] - 40 || w.x > p.lx[1] + 40) continue;
    hold(c, w); c.aside.push({ w, orig: snap(w), tx: door[0], alpha: 1, state: 'in' });
  }
  if (p.mode === 'walker') { c.walker = p.w; c.phase = 'eye'; return c; }
  if (p.mode === 'eyeonly') { c.phase = c.aside.length ? 'aside' : 'eye'; return c; }
  for (const [src, dx, face, o0] of e.f || []) {
    const o = o0 || {}, f = { face, o, alpha: 1, legs: [], prop: o.prop, talk: o.talk };
    let who = src;
    if (src === 'adult') who = adultFor(c);
    if (typeof who === 'string' && who.startsWith('pet:')) {   // Bear: the stage's own dog, map size, out of the door with Kelly
      f.pet = sc.actors.find(a => a.isPet); if (!f.pet) continue;
      f.w = mk(who, { x: door[0], y: door[1] + 2 }); f.alpha = 0; f.fromDoor = true; f.wait = 0.7;
    } else if (typeof who === 'string') {
      const w = M().walkers.find(q => q.who === who && !q.temp);
      if (w) { hold(c, w); f.w = w; f.orig = snap(w); }
      else { f.w = mk(who, { x: door[0], y: door[1] + 2 }); f.alpha = 0; f.fromDoor = true; f.wait = 0.4 * c.figs.filter(q => q.fromDoor).length; }
    } else {   // somebody from out of town: the scene's own person, the same look, in from off screen along the walk
      const a = sc.actors[who]; if (!a || !a.lk) continue;
      const sd = sideIn(p.X + dx); f.w = mk('eye_' + p.n + '_' + who, { look: a.lk, x: edgeX(sd) - sd * 13 * c.figs.filter(q => q.edge === sd).length }); f.edge = sd;
    }
    c.figs.push(f);
    const X = p.X + dx;
    if (p.mode === 'walkin' || p.mode === 'walkout') {
      // walkin: home along the walk from off screen with what they're carrying, to their own door, and in. If the map has
      // them out by the house, that figure walks off first to get it, and after, comes back out of the door to where it was.
      // walkout: out of the door (or from where the map has them), along the walk, a moment by a lamp post if there's one on
      // the way, and off screen; the one the map had out comes back after along the walk to where it was.
      const sd = p.offL && p.offR ? (door[0] - V.x0 < V.x1 - door[0] ? -1 : 1) : p.offL ? -1 : 1, ex = edgeX(sd) + sd * 4, o0 = f.orig, Q = [];
      const on = () => { f.eyeOn = true; }, off = () => { f.eyeOn = false; };
      f.fromDoor = false; f.wait = 0; f.carry = false;
      if (p.mode === 'walkin') {
        if (o0) Q.push({ to: [f.w.x, y] }, { to: [ex, y] }, { wait: 2.2 }); else { f.w.x = ex; f.w.y = y; }
        Q.push({ fx: () => { f.carry = true; on(); } }, { to: [door[0], y] }, { to: [door[0], door[1] + 2] }, { fade: -1 }, { fx: () => { f.carry = false; off(); } });
        if (o0) Q.push({ wait: 1.4 }, { fade: 1 }, { to: [door[0], y] }, { to: [o0.x, o0.y] });
      } else {
        const lamp = (((A.W.map.eye || {}).gaps || {})[A.hood()] || []).filter(g => g[3] === 'lamp' && g[0] === y && (sd < 0 ? g[1] < door[0] - 8 && g[1] > V.x0 + 16 : g[1] > door[0] + 8 && g[1] < V.x1 - 16)).sort((a, b) => Math.abs(a[1] - door[0]) - Math.abs(b[1] - door[0]))[0];
        if (o0) Q.push({ fx: on }, { to: [f.w.x, y] }); else { f.w.x = door[0]; f.w.y = door[1] + 2; f.alpha = 0; Q.push({ fade: 1 }, { fx: on }, { to: [door[0], y] }); }
        if (lamp) Q.push({ to: [lamp[1] - sd * 5, y] }, { face: sd < 0 ? -1 : 1, wait: 2.6 });
        Q.push({ to: [ex, y] }, { fx: off });
        if (o0) Q.push({ wait: 2.5 }, { to: [o0.x, y] }, { to: [o0.x, o0.y] });
      }
      f.seq = Q;
    } else if (p.mode === 'sign') {   // out to the stop sign on their walk, a while there, and back
      const sx = p.sign[1], sd = sx < door[0] ? -1 : 1;
      f.legs = f.orig ? [[f.w.x, y], [sx - sd * 6, y]] : [[door[0], y], [sx - sd * 6, y]]; f.face = sd < 0 ? 'left' : 'right';
    } else if (o.door) {   // by the door
      f.legs = [[door[0] + 7, door[1] + 3]];
    } else {
      f.legs = f.fromDoor ? [[door[0], y], [X, y]] : [[X, y]];
      if (f.orig && Math.abs(f.w.y - y) > 0.5) f.legs.unshift([f.w.x, y]);
    }
  }
  if (!c.figs.length) { c.phase = 'eye'; return c; }
  // the passers-by (283): along the walk the whole time the eye is up, one after the other, never stopping
  if (e.passers) c.pass = e.passers.map((i, k) => ({ a: sc.actors[i], at: 2 + k * 6 })).filter(q => q.a && q.a.lk);
  c.phase = c.aside.length ? 'aside' : 'in';
  return c;
}
const snap = w => ({ x: w.x, y: w.y, sp: w.sp, dir: w.dir });
function hold(c, w) { const i = M().walkers.indexOf(w); if (i >= 0) M().walkers.splice(i, 1); c.held.add(w.who); (c.stash || (c.stash = [])).push(w); }
function unhold(c, w) { c.held.delete(w.who); if (c.stash) { const i = c.stash.indexOf(w); if (i >= 0) c.stash.splice(i, 1); } }
function giveBack(c, w, orig) { if (orig) Object.assign(w, orig); unhold(c, w); if (!M().walkers.some(q => q.who === w.who)) M().walkers.push(w); }
function adultFor(c) {
  if (c._adult !== undefined) return c._adult;
  const lot = c.p.lot, ok = [A.KD, A.DZ].filter(id => A.homeOf(id) === lot && !A.awayNow(id));
  return (c._adult = ok.find(id => M().walkers.some(w => w.who === id)) || ok[0] || null);
}
// one step along a figure's legs; true when the last one's reached
function walk(f, dt, sp = SPEED) {
  const w = f.w;
  if (f.fromDoor && f.alpha < 1 && !f.leaving) f.alpha = Math.min(1, f.alpha + dt * 4);
  while (f.legs.length) {
    const L = f.legs[0], dx = L[0] - w.x, dy = L[1] - w.y, d = Math.hypot(dx, dy);
    if (d < 0.05) { w.x = L[0]; w.y = L[1]; f.legs.shift(); if (L[2] === 'pause') { f.pause = 2.6; w.sp = 0; return false; } continue; }
    const st = Math.min(d, sp * dt); w.x += dx / d * st; w.y += dy / d * st; w.sp = 1; if (Math.abs(dx) > 0.01) w.dir = dx > 0 ? 1 : -1;
    return false;
  }
  w.sp = 0; return true;
}
function runSeq(f, dt) {
  while (f.seq.length) {
    const q = f.seq[0];
    if (q.fx) { q.fx(); f.seq.shift(); continue; }
    if (q.to) { f.legs = f.legs && f.legs.length ? f.legs : [q.to]; if (walk(f, dt)) { f.legs = []; f.seq.shift(); continue; } return false; }
    if (q.fade) { f.alpha = Math.max(0, Math.min(1, f.alpha + q.fade * dt * 4)); f.w.sp = 0; if (q.fade < 0 ? f.alpha <= 0 : f.alpha >= 1) { f.seq.shift(); continue; } return false; }
    if (q.wait != null) { if (q.face) f.w.dir = q.face; f.w.sp = 0; q.wait -= dt; if (q.wait <= 0) { f.seq.shift(); continue; } return false; }
    f.seq.shift();
  }
  return true;
}
const faceDir = (f) => { if (f.face === 'left') f.w.dir = -1; else if (f.face === 'right') f.w.dir = 1; };
export function update(c, dt) {
  if (c.open) return;
  c.t += dt;
  // nobody in two places: while they're in it, the map's own figure of them stays put away (even if it's made again)
  for (let i = M().walkers.length - 1; i >= 0; i--) {
    const w = M().walkers[i]; if (w.temp || !c.held.has(w.who)) continue;
    c.stash = c.stash || []; if (!c.stash.includes(w)) c.stash.push(w); M().walkers.splice(i, 1);
  }
  const vis = eyeSpot(c), show = !c.eyeDone && (c.phase === 'eye' || c.walking) && vis && A.eyeOk(vis[0], vis[1]);
  c.eyeA = Math.max(0, Math.min(1, c.eyeA + (show ? dt * 3 : -dt * 3)));
  if (c.phase === 'aside') { if (stepAside(c, dt, 'in')) c.phase = c.figs.length ? 'in' : 'eye'; return; }
  if (c.phase === 'in' && c.figs.some(f => f.seq)) {   // the walking ones: the eye goes along with them
    c.walking = true; let all = true;
    for (const f of c.figs) if (f.seq && !runSeq(f, dt)) all = false;
    if (all) { c.figs.forEach(f => f.done = true); c.phase = 'out'; }
    return;
  }
  if (c.phase === 'in') {
    let all = true;
    for (const f of c.figs) {
      if (f.wait > 0) { f.wait -= dt; all = false; continue; }
      if (f.pause > 0) { f.pause -= dt; all = false; continue; }
      if (!walk(f, dt)) { all = false; continue; }
      faceDir(f);
      if ((f.intoDoor || f.offTo) && !f.gone) { f.gone = f.intoDoor ? stepGone(f, dt) : true; if (!f.gone) all = false; }
    }
    // the walking ones: the eye is up while they go by
    c.walking = c.p.mode === 'walkin' || c.p.mode === 'walkout';
    if (all) { if (c.walking) { c.phase = 'out'; c.figs.forEach(f => f.done = true); } else { c.phase = 'eye'; c.eyeT = 0; } }
    return;
  }
  if (c.phase === 'eye') {
    c.eyeT += dt;
    if (c.p.mode === 'pace') for (const f of c.figs) {   // a little stroll there and back, the dog alongside
      const k = Math.sin(c.eyeT * 0.55) * (c.p.amp || 0), tx = f.homeX == null ? (f.homeX = f.w.x) : f.homeX; const nx = tx + k; f.w.sp = Math.abs(nx - f.w.x) > 0.02 ? 1 : 0; if (f.w.sp) f.w.dir = nx > f.w.x ? 1 : -1; f.w.x = nx;
    }
    if (c.pass) for (const q of c.pass) stepPasser(c, q, dt);
    if (c.eyeT >= EYE_T && (!c.pass || c.pass.every(q => q.done || !q.on))) leave(c);
    return;
  }
  if (c.phase === 'out') {
    let all = true;
    for (const f of c.figs) { if (f.done) continue; if (!walk(f, dt)) { all = false; continue; } if (!stepGone(f, dt)) all = false; else f.done = true; }
    if (c.pass) for (const q of c.pass) if (q.on && !q.done) { stepPasser(c, q, dt); all = false; }
    if (all && stepAside(c, dt, 'out')) finish(c);
  }
}
// at the end of their legs: in at the door (fade), off screen, or simply back where the map had them
function stepGone(f, dt) {
  if (f.orig && !f.intoDoor) return true;
  if (f.fromDoor || f.intoDoor) { f.leaving = true; f.alpha -= dt * 4; return f.alpha <= 0; }
  return true;
}
function stepPasser(c, q, dt) {
  const V = A.view(), y = c.p.y + 1;
  if (!q.on) { if (c.eyeT < q.at || c.phase !== 'eye') return; const sd = c.p.offL && c.p.offR ? (q.at % 2 ? 1 : -1) : c.p.offL ? -1 : 1; q.on = true; q.w = { who: 'eye_pass_' + q.a.id, look: q.a.lk, x: sd < 0 ? V.x0 - 14 : V.x1 + 14, y, sp: 1, dir: -sd }; q.to = sd < 0 ? V.x1 + 16 : V.x0 - 16; }
  if (q.done) return;
  const d = q.to - q.w.x; if (Math.abs(d) < 0.5 || (d > 0 ? q.w.x > V.x1 + 15 : q.w.x < V.x0 - 15)) { q.done = true; return; }
  q.w.x += Math.sign(d) * Math.min(Math.abs(d), 18 * dt); q.w.dir = Math.sign(d);
}
function leave(c) {
  c.phase = 'out'; c.eyeDone = true;
  const V = A.view(), p = c.p;
  for (const f of c.figs) {
    f.w.sp = 0;
    if (f.orig) f.legs = [[f.orig.x, f.w.y], [f.orig.x, f.orig.y]];
    else if (f.fromDoor) f.legs = [[p.door[0], f.w.y], [p.door[0], p.door[1] + 2]];
    else { const sd = f.edge || (f.w.x - V.x0 < V.x1 - f.w.x ? -1 : 1), ok = sd < 0 ? p.offL : p.offR, s2 = ok ? sd : -sd; f.legs = [[s2 < 0 ? V.x0 - 16 : V.x1 + 16, f.w.y]]; }
  }
}
function stepAside(c, dt, way) {
  let all = true;
  for (const q of c.aside) {
    const w = q.w;
    if (way === 'out' && q.state === 'inside') { q.state = 'out'; w.x = c.p.door[0]; q.alpha = 0; q.wait = 0.45 * c.aside.indexOf(q); }
    if (q.wait > 0) { q.wait -= dt; all = false; continue; }
    if (way === 'in' && q.state === 'in') {
      const d = q.tx - w.x; if (Math.abs(d) > 0.3) { w.sp = 1; w.dir = d > 0 ? 1 : -1; w.x += Math.sign(d) * Math.min(Math.abs(d), SPEED * dt); all = false; }
      else { w.sp = 0; q.alpha -= dt * 4; if (q.alpha <= 0) { q.alpha = 0; q.state = 'inside'; } else all = false; }
    } else if (way === 'out' && q.state === 'out') {
      q.alpha = Math.min(1, q.alpha + dt * 4); const d = q.orig.x - w.x;
      if (Math.abs(d) > 0.3) { w.sp = 1; w.dir = d > 0 ? 1 : -1; w.x += Math.sign(d) * Math.min(Math.abs(d), SPEED * dt); all = false; }
      else if (q.alpha < 1) all = false;
      else { q.state = 'back'; giveBack(c, w, q.orig); }
    }
  }
  return all;
}
function finish(c) {
  for (const f of c.figs) if (f.orig) giveBack(c, f.w, f.orig);
  for (const q of c.aside) if (q.state !== 'back') giveBack(c, q.w, q.orig);
  for (const w of (c.stash || []).slice()) giveBack(c, w, null);
  c.done = true;
}
export function stop(c, now) {
  if (c.open) closeWin(c, true);
  if (!c.done) finish(c);
}
// where the eye floats (map coordinates): over the house, over the walker, or over whoever's out there
function eyeSpot(c) {
  const p = c.p;
  if (c.walker) return [c.walker.x, c.walker.y - 25];
  if (p.mode === 'eyeonly') return p.door ? [p.door[0], p.door[1] - 30] : [p.X, p.ey];   // (over a house; or over the street, the second group's)
  const fs = c.figs.filter(f => !f.gone && !f.done && f.alpha > 0.3 && !f.pet && (!f.seq || f.eyeOn)); if (!fs.length) return c.phase === 'eye' ? [p.X, p.y - 25] : null;
  const gap = 18 / Math.max(0.5, A.M.v.z || 1);   // half the badge, in map pixels: it floats clear of their heads and of whatever they're carrying, however far out the map is
  const x = fs.reduce((t, f) => t + f.w.x, 0) / fs.length, y = Math.min(...fs.map(f => f.w.y)) - (fs.some(f => f.prop && f.carry !== false) ? Math.max(33, 36 + gap) : Math.max(25, 20 + gap));
  return [x, y];
}
// ------------------------------------------------------------------------------------------------ drawing
export function draw(c, ctx) {
  const items = [];
  for (const q of c.aside) if (q.state === 'in' || q.state === 'out') items.push({ y: q.w.y, f: () => A.drawFigure(ctx, q.w, q.alpha) });
  for (const f of c.figs) {
    if (f.done && !f.orig && (f.fromDoor || f.intoDoor || f.edge || f.offTo || f.seq)) continue;
    if (f.orig && f.done) continue;
    if (f.wait > 0) continue;
    items.push({ y: f.w.y, f: () => drawFig(c, ctx, f) });
  }
  if (c.pass) for (const q of c.pass) if (q.on && !q.done) items.push({ y: q.w.y, f: () => A.drawFigure(ctx, q.w, 1) });
  items.sort((a, b) => a.y - b.y); for (const it of items) it.f();
}
function drawFig(c, ctx, f) {
  if (f.alpha <= 0) return;
  const w = f.w;
  if (f.pet) {   // the stage's dog, at the map's size (three quarters)
    const a = f.pet; a.pn = w.sp ? 'walk' : 'idle'; a.dir = w.dir > 0 ? 'right' : 'left'; a.pt = A.M.t; a.po = {};
    const fr = a.frame(); if (!fr) return; const k = 0.75, r = fr.r, dw = r[2] * k, dh = r[3] * k, x = Math.round(w.x - fr.ax * k), y = Math.round(w.y - dh + 1);
    ctx.save(); ctx.globalAlpha = f.alpha; if (fr.flip) { ctx.translate(x + dw, y); ctx.scale(-1, 1); ctx.drawImage(fr.img, r[0], r[1], r[2], r[3], 0, 0, dw, dh); } else ctx.drawImage(fr.img, r[0], r[1], r[2], r[3], x, y, dw, dh); ctx.restore();
    return;
  }
  if (f.talk && c.phase === 'eye') { w.talk = true; w.talkUntil = A.M.t + 1; }
  A.drawFigure(ctx, w, f.alpha);
  if (f.prop && f.carry !== false && MINI && MINI.frames[f.prop + '_0']) {   // what they carry: the fridge up on one shoulder, the tree in front
    const r = MINI.frames[f.prop + '_0'], fw = r[2], fh = r[3];
    const x = f.prop === 'mini_fridge' ? Math.round(w.x - fw / 2 - w.dir * 3) : Math.round(w.x - fw / 2 + w.dir * 6), y = f.prop === 'mini_fridge' ? Math.round(w.y - 11 - fh) : Math.round(w.y - fh + 1);
    ctx.save(); ctx.globalAlpha = f.alpha; ctx.drawImage(MINI.img, r[0], r[1], fw, fh, x, y, fw, fh); ctx.restore();
  }
}
// the eye: a small pixel eye floating over them, blinking now and then (screen pixels; k is the screen's pixel ratio)
const EYEPX = ['..XXXXX..', '.XWWWWWX.', 'XWWIIIWWX', 'XWWIPIWWX', 'XWWIIIWWX', '.XWWWWWX.', '..XXXXX..'];
export function drawTop(c, ctx, k) {
  if (c.eyeA <= 0 || c.open) return;
  const at = eyeSpot(c); if (!at) return;
  const v = A.M.v, [sx, sy] = v.ws(at[0], at[1]), u = 2 * k, t = A.M.t;
  const bob = Math.round(Math.sin(t * 2.2) * 1.5) * k, X = Math.round(sx * k - 4.5 * u), Y = Math.round(sy * k - 3.5 * u + bob);
  const shut = (t % 4.3) > 4.12 || (t % 11.7) > 11.55;
  ctx.save(); ctx.globalAlpha = c.eyeA;
  // a little round badge so it never reads as one of the houses' windows: ink ring, soft purple inside, a drop shadow
  const cx = sx * k, cy = sy * k + bob, R = 7.5 * u;
  ctx.fillStyle = 'rgba(20,16,32,0.35)'; ctx.beginPath(); ctx.arc(cx, cy + u, R + u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, R + u, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3f9a'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  if (shut) { ctx.fillStyle = INK; ctx.fillRect(X, Y + 3 * u, 9 * u, u); ctx.fillRect(X + u, Y + 4 * u, 7 * u, u); }
  else for (let r = 0; r < EYEPX.length; r++) for (let q = 0; q < 9; q++) {
    const ch = EYEPX[r][q]; if (ch === '.') continue;
    ctx.fillStyle = ch === 'X' ? INK : ch === 'W' ? '#fdf3d8' : ch === 'I' ? '#3f8fd0' : INK; ctx.fillRect(X + q * u, Y + r * u, u, u);
  }
  if (!shut) { ctx.fillStyle = '#ffffff'; ctx.fillRect(X + 3 * u, Y + 2 * u, u, u); }
  ctx.restore();
}
// ------------------------------------------------------------------------------------------------ taps
export function tap(c, x, y) {
  if (c.eyeA < 0.5 || c.eyeDone) return false;
  const v = A.M.v, at = eyeSpot(c), [tx, ty] = v.ws(x, y);
  let hit = false;
  if (at) { const [sx, sy] = v.ws(at[0], at[1]); hit = Math.hypot(tx - sx, ty - sy) <= 26; }
  const fs = c.walker ? [{ w: c.walker }] : c.figs.filter(f => !f.done && f.alpha > 0.5 && (!f.seq || f.eyeOn));
  for (const f of fs) if (x >= f.w.x - 8 && x <= f.w.x + 8 && y >= f.w.y - 20 && y <= f.w.y + 3) hit = true;
  if (!hit) return false;
  openWin(c); return true;
}
// ------------------------------------------------------------------------------------------------ the window
function openWin(c) {
  c.open = true; c.eyeA = 0;
  const def = DEFS[c.n], s = A.ST.makeScene(def, c.seed);
  s.onSound = name => { try { uk.sfx(name, { vol: 0.8, by: 'eyewin' }); } catch (e) {} };
  s.onLoop = L => { try { uk.SND.scene('eyewin', L.length ? Object.fromEntries(L.map(n => [n, 0.8])) : null); } catch (e) {} };
  for (const q of s.sounds) if (!q.loop) s.onSound(q.name); if (s.loops) s.onLoop([...s.loops]);   // (what it did before anybody was listening: its very first moment)
  /*[full*/ cover(s); /*full]*/
  if (c.e && c.e.anySeason && s.season) try { s.season((A.D.map && A.D.map.season) || A.G.seasonNow()); } catch (e) { /* its own */ }   // (a scene that could be any time of year: the map's season)
  fixScene(c.n, s);
  const back = document.createElement('div'); back.id = 'eyeWin';
  back.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(20,16,32,.6);touch-action:none;user-select:none;-webkit-user-select:none';
  const fr = document.createElement('div');
  fr.style.cssText = 'position:relative;width:min(94vw,460px);box-sizing:border-box;padding:4px;background:' + INK + ';box-shadow:0 0 0 3px #fdf3d8,0 0 0 6px ' + INK + ',0 8px 0 6px rgba(0,0,0,.35);image-rendering:pixelated';
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 288; cv.style.cssText = 'display:block;width:100%;height:auto;image-rendering:pixelated;image-rendering:crisp-edges;background:' + INK;
  const x = document.createElement('button'); x.setAttribute('aria-label', 'Close');
  x.style.cssText = 'position:absolute;right:-16px;top:-16px;width:44px;height:44px;padding:0;border:0;background:transparent;cursor:pointer;touch-action:manipulation';
  x.innerHTML = '<canvas width="11" height="11" style="width:33px;height:33px;image-rendering:pixelated;display:block;margin:auto"></canvas>';
  { const g = x.firstChild.getContext('2d'); g.fillStyle = INK; g.fillRect(0, 0, 11, 11); g.fillStyle = '#fdf3d8'; g.fillRect(1, 1, 9, 9); g.fillStyle = '#c0392b'; g.fillRect(2, 2, 7, 7); g.fillStyle = '#fdf3d8'; for (let i = 0; i < 5; i++) { g.fillRect(3 + i, 3 + i, 1, 1); g.fillRect(7 - i, 3 + i, 1, 1); } }
  const tt = document.createElement('div'); tt.textContent = TITLE[c.n] || def.name || '';
  tt.style.cssText = 'margin-top:16px;font:16px SlumPixel,monospace;color:#fdf3d8;text-shadow:0 2px 0 ' + INK + ';text-align:center;max-width:90vw;pointer-events:none';
  fr.appendChild(cv); fr.appendChild(x); back.appendChild(fr); back.appendChild(tt); document.body.appendChild(back);
  const stopEv = ev => { ev.stopPropagation(); };
  for (const t of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'wheel', 'click']) back.addEventListener(t, stopEv);
  back.addEventListener('pointerdown', ev => { if (ev.target === back || ev.target === tt) closeWin(c); });
  x.addEventListener('pointerdown', ev => { ev.preventDefault(); closeWin(c); });
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  let last = performance.now(), acc = 0, endAt = 0;
  c.win = { back, s, raf: 0 };
  // (the game's own test pages run without frames, the way main.js does it: a 16 ms timer there)
  const tick = /[?&]test=/.test(location.search) ? (f => setTimeout(f, 16)) : requestAnimationFrame.bind(window);
  const loop = () => {
    if (!c.open || c.win.held) return;
    const now = performance.now(), dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; acc += dt;
    while (acc >= A.ST.STEP - 1e-9 && !s.done) { s.step(A.ST.STEP); acc -= A.ST.STEP; }
    try { A.ST.draw(g, s, 3); } catch (e) { console.warn('eye window', c.n, e); }
    if (s.done && !endAt) { endAt = now + 900; s.onLoop([]); }
    if (endAt && now >= endAt) { closeWin(c); return; }
    c.win.raf = tick(loop);
  };
  c.win.raf = tick(loop);
  c.win.stepTo = (t) => { while (!s.done && s.t < t) s.step(A.ST.STEP); A.ST.draw(g, s, 3); };   // (the picture page)
}
function closeWin(c, now) {
  if (!c.win) return;
  c.win.s.onSound = c.win.s.onLoop = null; try { uk.SND.scene('eyewin', null); uk.SND.hush('eyewin'); } catch (e) {}
  cancelAnimationFrame(c.win.raf); clearTimeout(c.win.raf); c.win.back.remove(); c.win = null; c.open = false;
  // back on the map: the little figures finish up and go (the walking ones carry on where they were going)
  if (!now) { c.eyeDone = true; if (c.phase === 'eye') leave(c); }
}
// runtime fixes to the scenes as Rook asked (12-24) that aren't changes to their files: none needed beyond the pack's (see
// wg/w3/patch.py: 270 Dani in her coat, 277's last beat cut)
function fixScene(n, s) { }
