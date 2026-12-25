// What the five things you can buy for Slippery When Washed do in the picture: the tube man, the vacuums, the foam cannon, the giant dryer and the wash club.
// The buying and the money are ups.js and own.js; nothing in here makes or costs a dollar. The first half is what happens (wash.js calls it, only once
// something's been bought), the second half draws it (washview.js). With nothing bought none of it runs, so the room is the same as it always was.
// Kelly's own people (polite) never lose a hat, wear any foam, wave, or turn up in somebody's lines: they get their car washed, like always.
import * as ME from '../me.js';
import { SP } from '../sprites.js';
import { redHat } from './clubwho.js';
import { seedOf } from './sim.js';
import { INK } from '../pixel.js';

const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const TUBE = 480, MUZZLE = [96, 52], FAN = [264, 41], FINDS = ['sock', 'glove', 'fork', 'duck', 'robot', 'mitten'];
const game = p => !!p && !p.polite && !p.gone && !/^lg_/.test(p.id) && !(p.kidOf && !p.rides) && (p.town || p.worker);      // who's up for a joke
const outside = p => !p.inCar && !p.desk && !p.sitting && p.y > 60 && p.st !== 'hop' && !p.on;

// ---------------------------------------------------------------- what happens
// a member's car: about two in five people from around town, the same ones every time. (The members who are your tenants pay by the week, and that's in the money)
export const member = c => !!c && !c.polite && !/^lg_/.test(c.id) && (c.town ? seedOf('club' + c.id) % 5 < 2 : ['roni', 'dot', 'lonnie'].includes(c.id));
// a car that just joined the line
export function car(S, c, k) {
  if (S.ups.has('vacuums') && !k.self && !c.polite && c.id !== 'dot' && k.wash !== 'detail' && S.r() < .3) k.self = true;      // more people stop at the vacuums now
  if (S.ups.has('member') && member(c)) { k.member = true; const n = S.backs && S.backs.now; if (n) { k.again = n; k.slip = null; S.count.again = (S.count.again || 0) + 1; } }
}
// a member's car gone up the street. There's nothing wrong with it. It'll be back in a minute
export function gone(S, c) {
  const k = c.car, n = (k.again || 0) + 1; if (!S.ups.has('member') || !k.member || !S.open || c.turned || c.mad || n > 3 || !k.pass || S.r() > .9) return; const L = S.backs = S.backs || []; if (L.length > 1) return;
  L.push({ t: S.rnd(5, 14), n, who: { id: c.id, lookId: c.lookId, name: c.name, voice: c.voice, town: c.town, tenant: c.tenant, hush: c.hush, lk: c.lk } });
}
// somebody finished with a vacuum: up comes something. Never change
export function found(S, p, k) {
  if (!S.ups.has('vacuums')) return; S.count.used = S.count.used || {}; S.count.used.vacuums = (S.count.used.vacuums || 0) + 1; if (p.polite || k && k.c.polite) return; p.find = { n: S.pick(FINDS), t: 3.4 }; if (S.chat) S.chat.used('vacuums', p.town ? p : k && k.c);
}
// somebody on foot stops a second and waves at him. true: they're busy waving
export function busy(S, p, dt) {
  if (p.find && (p.find.t -= dt) <= 0) p.find = null; if (p.foamT && (p.foamT -= dt) <= 0) p.foamT = 0;
  if (p.waveT > 0) { p.waveT -= dt; p.t += dt; if (p.bubble && (p.bubble.t -= dt) <= 0) p.bubble = null; if (p.emote && (p.emote.t -= dt) <= 0) p.emote = null; return true; }
  if (!S.ups.has('tube') || S.shut || p.waved || !game(p) || p.inCar || p.st !== 'walk' || p.on || p.y < 103 || Math.abs(p.x - TUBE) > 26) return false;
  p.waved = true; if (S.r() > .62) return false; p.waveT = S.rnd(1.6, 2.6); S.count.used = S.count.used || {}; S.count.used.tube = (S.count.used.tube || 0) + 1; if (S.chat) S.chat.used('tube', p); return true;
}
export function step(S, dt) {
  const U = S.ups, X = S.air || (S.air = []), use = k => { const n = S.count.used = S.count.used || {}; n[k] = (n[k] || 0) + 1; };
  for (const a of X) { a.t += dt; if (a.t >= a.secs && !a.done) { a.done = true; land(S, a); } } if (X.some(a => a.done)) S.air = X.filter(a => !a.done);
  if (U.has('tube') && !S.shut) {
    for (const k of S.cars) { if (k.waved || k.c.polite || k.c.inCar !== k || Math.abs(k.x - TUBE) > 46) continue; k.waved = true; if (S.r() < .7) { k.handT = 2.2; use('tube'); } }      // a hand out of the window
    if ((S.crewWave = (S.crewWave == null ? 14 : S.crewWave) - dt) <= 0) { S.crewWave = S.rnd(16, 30); const w = S.staff.find(p => p.spot === 'rest_vac' || p.spot === 'rest_dry'); if (w && w.st === 'stand' && !w.task && !w.leaving && !w.you) { w.hiT = 1.8; } }
  }
  for (const k of S.cars) if (k.handT > 0) k.handT -= dt; for (const w of S.staff) if (w.hiT > 0) w.hiT -= dt;
  if (U.has('foam')) for (const k of S.cars) {
    if (k.st !== 'belt' || k.foamT != null || k.x < 84) continue; k.foamT = 0; S.foamFire = 1.9; use('foam'); S.hear('splash', k.x, k.y); if (S.chat) S.chat.used('foam', k.c);
    // too much of it, and not all of it on the car
    if (S.r() < .4) { const L = [...S.staff, ...S.cust].filter(p => game(p) && outside(p) && !p.foamT && !p.hat && p.x > 104 && p.x < 230 && p.y > 90), p = L.length ? S.pick(L) : null; if (p) { S.air.push({ k: 'blob', t: -.5, secs: 1.1, x0: MUZZLE[0], y0: MUZZLE[1], to: p, up: 30 }); } }
  }
  for (const k of S.cars) if (k.foamT != null) k.foamT += dt; if (S.foamFire > 0) S.foamFire -= dt;
  // the giant dryer: a car's under it, and there goes somebody's hat. It always lands on somebody
  if (U.has('dryer')) {
    const on = S.works('blower') && S.cars.some(k => k.st === 'belt' && Math.abs(k.x - S.B.K.blower) < 20 + k.w / 2); if (on && !S.fanOn) { use('dryer'); S.hear('cloud_whoosh', 264, 50); const k = S.cars.find(q => q.st === 'belt' && Math.abs(q.x - S.B.K.blower) < 20 + q.w / 2); if (S.chat) S.chat.used('dryer', k.c); } S.fanOn = on; S.hatT = (S.hatT == null ? 4 : S.hatT) - dt;
    if (on && S.hats && S.hatT <= 0) {
      const near = [...S.staff, ...S.cust].filter(p => game(p) && outside(p) && p.x > 150 && p.x < 440 && !p.foamT && !p.off), from = near.filter(p => (p.hat || !p.worker && S.hats.on(p)) && !p.hatWait), to = near.filter(p => !p.hat && !S.hats.on(p) && !p.bareT);
      if (from.length && to.length) { const p = S.pick(from), q = to.map(o => [Math.abs(Math.abs(o.x - p.x) - 50) + S.rnd(20), o]).sort((a, b) => a[0] - b[0])[0][1], h = p.hat || S.hats.take(p); if (h) { p.hat = null; p.bareT = 9; p.emote = { k: 'dots', t: 2.4 }; q.hatWait = true; S.hear('cloth_flap', p.x, p.y); S.air.push({ k: 'hat', hat: h, t: 0, secs: 1.5, x0: p.x, y0: p.y - 17, to: q, up: 34 }); S.hatT = S.rnd(5, 9); S.count.hats = (S.count.hats || 0) + 1; } }
      else S.hatT = .5;
    }
  } else S.fanOn = false;
  for (const p of [...S.staff, ...S.cust]) if (p.bareT > 0) p.bareT -= dt;
  // the wash club: back again already
  if (U.has('member') && S.open && S.backs) { for (const q of S.backs) q.t -= dt; const b = S.backs.find(q => q.t <= 0); if (b && (S.queue.length < 4 || b.t < -45)) { S.backs = S.backs.filter(q => q !== b); if (S.queue.length < 4 && !S.known(b.who.id)) { S.backs.now = b.n; S.arrive(b.who); S.backs.now = 0; use('member'); } } }
}
function land(S, a) {
  const p = a.to; if (p.gone) return; if (a.k === 'blob') { p.foamT = 13; p.emote = { k: 'dots', t: 2 }; S.count.foamed = (S.count.foamed || 0) + 1; return; }
  p.hatWait = false; p.hat = a.hat; p.emote = { k: 'dots', t: 1.6 }; S.count.landed = (S.count.landed || 0) + 1;
}
// a member pays: a gold star, not a coin. (They pay by the week)
export function paid(S, k) { if (!k.member) return false; S.puff('star', k.x - 4, k.y - 24, 1); if (S.chat) S.chat.used('member', k.c); return true; }

// ---------------------------------------------------------------- the picture. V: the view (washview.js)
const T = V => still() ? 0 : V.t, cyc = (V, n, f, s) => n + Math.floor(T(V) * s) % f;
const grab = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
// the hats: what the hat puts on somebody made of doll parts, cut out, and how high it sits on them
export function hats(V) {
  if (V.hatBox) return V.hatBox; const kept = new Map(), LK = p => p.lk || (p.lk = V.o.looks(p)) || {}, front = l => ME.oneFrame(l, SP.me.frames[ME.meFrame('idle', 0)[0]], false);
  const cut = l => {
    const key = [l.hat, l.hat_color, l.body, l.hair].join(); if (kept.has(key)) return kept.get(key); let r = null; const A = front(l), B = front(Object.assign({}, l, { hat: 'none' }));
    if (A && B) { const a = grab(A), b = grab(B), c = document.createElement('canvas'); c.width = 24; c.height = 24; const x = c.getContext('2d'), im = x.createImageData(24, 24); let n = 0, top = -1; for (let i = 0; i < a.length; i += 4) { if (top < 0 && b[i + 3] > 100) top = Math.floor(i / 96); if (i < 96 * 13 && a[i + 3] > 100 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || b[i + 3] < 100)) { for (let j = 0; j < 4; j++) im.data[i + j] = a[i + j]; n++; } } if (n > 12) { x.putImageData(im, 0, 0); r = { c, top }; } }
    kept.set(key, r); return r;
  };
  const on = p => { const l = LK(p).look; return p.worker && !l ? !['terry', 'brianna'].includes(p.id) : !!l && !!l.hat && l.hat !== 'none'; };      // (Rhonda, Dave and the kid have their own on, and they stay on)
  V.hatBox = { on, take(p) { const l = LK(p).look; if (!l || redHat(l)) return null; const h = cut(l); if (!h) return null; p.lk = { look: Object.assign({}, l, { hat: 'none' }) }; return h; } }; return V.hatBox;
}
// how far down the frame somebody's head starts
const crown = (V, k) => { if (k.crown != null) return k.crown; const s = V.shot(k, 'idle', 0); if (!s) return 3; const c = document.createElement('canvas'); c.width = s[3]; c.height = s[4]; c.getContext('2d', { willReadFrequently: true }).drawImage(s[0], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]); const d = grab(c); let i = 3; while (i < d.length && d[i] < 100) i += 4; return (k.crown = Math.floor((i >> 2) / s[3]) + 24 - s[4]); };
// what they've got on their head, or just found
export function wear(V, p, k, x, y) {
  if (!p.hat && !p.foamT && !p.find && !(p.waveT > 0 && k.set) && !(p.hiT > 0)) return; const top = y - 23 + crown(V, k);
  if (p.hat) V.ctx.drawImage(p.hat.c, x - 12, top - p.hat.top); if (p.foamT) { const s = Math.min(1, p.foamT / 4); if (s > .6) V.low('up_foamhat', x, top + 4); else V.low('up_blob_0', x, top + 3); }
  if (p.find) { V.low('up_find_' + p.find.n, x, top - 4 - (still() ? 0 : Math.round(Math.abs(Math.sin(p.find.t * 4))))); }
  if (k.set && (p.waveT > 0 || p.hiT > 0)) { const sk = `rgb(${V.colours(k)[0].join()})`, a = still() ? 0 : Math.floor(p.t * 5) % 2; V.R(x + 5, y - 17, 4, 9, INK); V.R(x + 6, y - 16, 2, 8, `rgb(${V.colours(k)[0].join()})`); V.R(x + 5 + a * 2, y - 19, 3, 4, INK); V.R(x + 5 + a * 2 + 1, y - 18, 1, 2, sk); }
}
export const pose = p => p.waveT > 0 || p.hiT > 0 ? ['wave', p.t, 0] : null;
// the bits against the back wall. true: drawn, so leave the old one out
export function back(V, what, o) {
  const S = V.sim, U = S.ups, one = n => V.piece(n); if (!U.size) return false;
  if (what === 'tube' && U.has('tube')) { one(S.shut ? 'up_tube_off' : cyc(V, 'up_tube_', 8, 9)); return true; }
  if (what === 'cannon' && U.has('foam')) { one(S.foamFire > 0 ? cyc(V, 'up_cannon_fire_', 3, 8) : 'up_cannon'); return true; }
  if (what === 'dryer' && U.has('dryer')) { one(S.fanOn ? cyc(V, 'up_dryer_', 3, 14) : 'up_dryer_off'); if (!S.works('blower')) V.outOfOrder(264, 34); return true; }
  if (what === 'vacs' && U.has('vacuums')) { one('up_vac_roof'); for (const n of [1, 2]) { if (!o['vac_' + n]) one(`up_vac_${n}_idle`); if (!S.works('vacuum ' + n)) V.outOfOrder(n === 1 ? 397 : 419, 66); } return true; }
  if (what === 'use' && U.has('vacuums')) { one(cyc(V, `up_vac_${o}_use_`, 3, 7)); return true; }
  if (what === 'air' && U.has('dryer')) { one(cyc(V, 'up_dryer_air_', 3, 9)); return true; }
  if (what === 'board' && U.has('member')) { one('up_board_' + Math.min(3, Math.floor(S.count.served / 10))); return true; } return false;
}
// on the car itself, in the car's own pixels: the member's star, and a hand out for the tube man
export function onCar(V, k, w, W, h) {
  const R = V.R.bind(V); if (k.member) V.piece('up_star', w[0] - 14 > 3 ? w[0] - 14 : 4, h - 15);
  if (k.handT > 0 && k.c.inCar === k) { const a = still() ? 0 : Math.floor(V.t * 6) % 2, x = w[2] - 1, y = w[1] + 1, sk = `rgb(${V.colours(V.bodyOf(k.c))[0].join()})`; R(x, y, 6, 4, INK); R(x + 2, y - 3, 4, 4, INK); R(x + 1 + a, y - 6, 5, 5, INK); R(x, y + 1, 5, 2, sk); R(x + 3, y - 2, 2, 4, sk); R(x + 2 + a, y - 5, 3, 3, sk); }
}
// a pile of foam on top, till the brushes take it off
export function foam(V, k) {
  if (!V.sim.ups.has('foam') || k.foamT == null || k.st !== 'belt') return; const c = V.ctx, edge = V.B.K.brushes - 6, n = still() ? 0 : Math.floor(V.t * 3) % 2, up = Math.min(1, k.foamT / 1.6), x = Math.round(k.x) - 20; if (x >= edge) return;
  c.save(); c.beginPath(); c.rect(x - 4, 30, Math.max(0, edge - x + 4), 60); c.clip(); const r = V.fr('up_mound_0').frames['up_mound_' + n], h = Math.max(3, Math.round(r[3] * up)), f = V.o.art.frames[`car_${k.shape}_${k.colour}_clean_0`], top = k.y - (f ? f[3] : 22) + 10 - h; c.drawImage(V.o.art.img, r[0], r[1], r[2], h, x, Math.round(top), r[2], h); c.restore();
}
// whatever's in the air
export function flying(V) {
  for (const a of V.sim.air || []) { if (a.t < 0) continue; const u = Math.min(1, a.t / a.secs), p = a.to, x = a.x0 + (p.x - a.x0) * u, y1 = p.y - 19, y = a.y0 + (y1 - a.y0) * u - Math.sin(u * Math.PI) * a.up; if (a.k === 'blob') V.low(cyc(V, 'up_blob_', 2, 8), x, y + 4); else { const c = V.ctx; c.save(); c.translate(Math.round(x), Math.round(y)); if (!still()) c.rotate(Math.round(u * 8) * Math.PI / 2 * (p.x > a.x0 ? 1 : -1)); c.drawImage(a.hat.c, -12, -a.hat.top - 2); c.restore(); } }
}
export function star(V, f) { const u = f.t / f.secs; V.ctx.globalAlpha = u > .7 ? (1 - u) / .3 : 1; V.piece('up_star', f.x, f.y - u * 12); V.ctx.globalAlpha = 1; }
