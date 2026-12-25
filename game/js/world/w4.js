// w4: the acted-out "Landlord stuff" scenes (Pip, 2026-12-24, for Marnie's js/stuff.js). They play in a small window on their
// own stage, the way js/world/eye.js does it; nothing in here touches the map, the house, S or anybody's place.
//   const mod = await import('./w4.js'); ST.addPack(mod.ART, img);           // the picture: assets/world/w4.png
//   const def = mod.SCENES.note(); def.cast = [you, tenant]; def.o = { back: true }; await ST.prepDef(def); ST.makeScene(def, seed)
// Keys: note knock paint mow mower spot slip party gift forks mailbox petition strike fixed.
// def.o: back (note knock paint mow: the tenant does it to you) | color 'mustard' 'pea' 'salmon' (paint) | kind 'late' 'dayoff'
//   'fee' (slip) | two (party: cast[2] lives there too) | thing 'garden' 'bench' 'feeder' 'lights' 'shelf' 'swing' (gift) |
//   settled (strike) | door '#rrggbb' (any porch or yard scene: the door's colour; without it, the front's own) .
// def.front (0-7), def.season and def.look can be set too, as on any stage scene.
// PIECES: the things that stay on the real map (m_...) and on the house view's lawn (h_...): { r: [x, y, w, h], foot: [x, y] } in w4.png.
const INK = '#342438', UGLY = { mustard: '#c9a227', pea: '#8f9e3a', salmon: '#e88a74' }, UGN = ['mustard', 'pea', 'salmon'];
const F = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
// something drawn by code, standing in the scene at depth y like any prop
function thing(s, y, draw, o) { const t = Object.assign({ name: 'w4_code', gone: false, heldBy: null, x: 0, y, zv: 0, draw(g) { if (!t.gone) draw(g, t); }, remove() { t.gone = true; return t; } }, o); s.props.push(t); return t; }
// a soft early-morning or evening light over everything: a thing whose a can be eased
const tint = (s, rgb, a) => thing(s, 9000, (g, t) => { if (t.a > 0.004) F(g, 0, 0, 384, 96, `rgba(${rgb},${t.a.toFixed(3)})`); }, { a });
function* ease(o, k, to, secs) { const a = o[k]; let t = 0; while (t < secs) { t += 1 / 60; const q = Math.min(1, t / secs); o[k] = a + (to - a) * q * q * (3 - 2 * q); yield 0; } o[k] = to; }
// the front door (or the yard's back door), drawn over the stage's: k = 0 shut, 1 a crack, 2 half, 3 wide open. Whoever stands at
// d.in (the doorway) is behind the leaf and the frame; anybody on the porch is in front. strokes: [x, w, y] ugly paint so far.
function door(s, o = {}) {
  const x = o.x || 64, base = o.base || 58, d = { x, base, k: 0, color: o.color || (s.def.o && s.def.o.door) || s.set.front[5], strokes: [], ugly: null, paper: null, in: [x, base - 1], shakeT: -9 };
  const top = base - 27, W = [14, 11, 7, 3];
  d.hole = thing(s, base - 6, g => { if (!d.k) return; F(g, x - 7, top + 1, 14, 26, '#3a2c3c'); F(g, x - 7, top + 1, 14, 9, '#4a3a48'); F(g, x - 7, base - 4, 14, 4, '#8a6a4a'); F(g, x + 1, top + 6, 4, 5, '#c8a878'); F(g, x + 2, top + 7, 2, 3, '#7ad0f0'); });
  d.leaf = thing(s, base + 0.9, g => {
    const j = s.t < d.shakeT ? Math.round(Math.sin(s.t * 90)) : 0, w = W[d.k], X = x - 7 + j, tr = s.set.front[4];
    F(g, X, top + 1, w, 26, d.color);
    for (const [a, sw, h] of d.strokes) { const a1 = Math.min(a, w), a2 = Math.min(a + sw, w); if (a2 > a1) F(g, X + a1, top + 1, a2 - a1, h, d.ugly); }
    if (d.k < 3) { const q = w / 14; F(g, X + 2 * q, top + 3, 10 * q, 6, 'rgba(255,255,255,.18)'); F(g, X + 2 * q, top + 12, 4 * q, 10, 'rgba(0,0,0,.12)'); F(g, X + 8 * q, top + 12, 4 * q, 10, 'rgba(0,0,0,.12)'); F(g, X + w - 3, top + 14, 2, 2, '#f0c848'); }
    if (d.k) { F(g, X, top + 1, w, 26, 'rgba(43,35,64,.22)'); F(g, X + w - 1, top + 1, 1, 26, INK); }
    if (d.paper && d.k < 3) { const q = w / 14; d.paper.x = X + w / 2; if (d.k) { F(g, X + 4 * q - 1, top + 10, 8 * q + 1, 11, INK); F(g, X + 4 * q, top + 11, 8 * q - 1, 9, '#fbfaf4'); } }
    // the frame again, so nobody in the doorway sticks out over it
    for (const [fx, c] of [[-10, INK], [-9, tr], [-8, INK], [7, INK], [8, tr], [9, INK]]) F(g, x + fx, top - 1, 1, 28, c);
  });
  // somebody wider than the doorway (very long hair) only shows in it once the door is wide open
  s.go((function* () { while (!d.leaf.gone) { const b = s.b, f = b && !b.hidden && b.y <= base + 1 && Math.abs(b.x - x) < 8 && b.frame(); if (b) b.alpha = f && f.r[2] > 26 && d.k < 3 ? 0 : 1; yield 0; } })());
  d.open = function* (k, gap = 0.09) { while (d.k !== k) { d.k += Math.sign(k - d.k); yield gap; } };
  return d;
}
// who does it, who it's done to
const sides = s => (s.def.o && s.def.o.back) ? [s.b, s.a] : [s.a, s.b];
// a prop kept at somebody's hand or side while they move, until off() (for the things held in two hands)
function follow(s, p, f) { const st = { on: true }; const up = () => { const [x, y] = f(); p.x = x; p.y = y; }; up(); s.go((function* () { while (st.on) { up(); yield 0; } })()); return () => { st.on = false; }; }
const tuck = (s, a, p, dx = 6, up = 8) => follow(s, p, () => [a.x + (a.dir === 'left' ? -dx : dx), a.y + 0.2 - a.lift]) && Object.assign(p, { zv: 0.1, lift: up });
function* happy(s, a, n = 2, h = 4) { a.face('down').pose('flex'); for (let i = 0; i < n; i++) yield* a.hop(h, 0.3); }
const deadpan = a => a.look();
const close = (s, x, y = 58) => s.zoom(4 / 3, 0, x, y);   // a third closer
// grass cuttings behind a mower
function cuttings(s, x, y) { const p = s.prop('clip_grass', x, y); s.go((function* () { p.shadow = false; yield* p.toss(x - 4 + s.rnd() * 8, y + 1, 4, 0.3); yield 0.5; p.remove(); })()); }
// long grass over a stripe (y0 to y1) that goes as d.x passes: cut(x) says what's already mown
function longGrass(s, y0, y1, mown) {
  const B = []; for (let i = 0; i < Math.round((y1 - y0) * 9); i++) { const x = Math.floor(s.rnd() * 128), y = y0 + 2 + Math.floor(s.rnd() * (y1 - y0 - 2)), k = s.rnd() < 0.5; if (y < 71 || y > 78) B.push([x, y, k]); }
  return thing(s, 50.6, g => {
    const m = mown(); if (m) { F(g, m[0], y0, m[1] - m[0], y1 - y0, 'rgba(214,244,150,.42)'); F(g, m[0], y0, m[1] - m[0], 1, 'rgba(255,255,220,.35)'); F(g, m[0], y1 - 1, m[1] - m[0], 1, 'rgba(60,110,50,.25)'); }
    for (const [x, y, k] of B) { if (m && x >= m[0] - 1 && x < m[1]) continue; F(g, x, y - 3, 1, 3, k ? '#4f9a44' : '#5eb24e'); F(g, x + 1, y - 2, 1, 2, '#6cc05a'); if (k) F(g, x - 1, y - 2, 1, 1, '#4f9a44'); }
  });
}
// push the mower from x to x at row y: the handle's end stays at their hands
function* mowing(s, a, m, x1, sp, o = {}) {
  const d = x1 > a.x ? 1 : -1; a.face(d > 0 ? 'right' : 'left'); m.mirror(d < 0); let n = 0; const st = { on: true };
  s.go((function* () { while (st.on) { m.x = a.x + d * 21; m.y = a.y + 0.3; m.frame(Math.floor(s.t * 10) % 2); m.lift = Math.floor(s.t * 12) % 2 && !o.quiet ? 0.6 : 0; if (o.cut && ++n % 5 === 0) cuttings(s, m.x - d * 10, a.y); yield 0; } })());
  yield* a.walk(x1, a.y, { speed: sp, pose: 'push', hz: 6, keepFace: true, end: false }); st.on = false; m.lift = 0;
}

export const SCENES = {
// one tapes a paper on the door, steps back, straightens it, goes; the other one reads it
note: () => ({ name: 'A note on the door', set: 'porch', front: 0, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  close(s, 64); const [a, b] = sides(s), d = door(s), p = s.prop('door_paper', 0, 0).frame(1).z(0);
  b.hide().at(...d.in); s.set.remove('mailbox');
  a.at(64, 92).face('up').hold(p, { hand: 'right' });
  yield* a.walk(50, 66, { speed: 40 }); a.face('right');
  a.pose('push', { frame: 1 }); a.drop(); d.paper = p; p.y = 45; p.z(14.4); p.x = 64; d.shakeT = s.t + 0.12; yield 0.4;
  yield* a.walk(43, 67, { speed: 40, keepFace: true, end: false }); a.pose('idle'); yield 0.15; a.lean(-2); yield 0.55; a.lean(0);
  yield* a.walk(50, 66, { speed: 40, end: false }); a.pose('push', { frame: 0 }); yield 0.15; a.pose('push', { frame: 1 }); p.frame(0); yield 0.35;
  a.face('down').pose('flex', { frame: 0 }); yield 0.35;
  s.go((function* () { yield* a.walk(60, 80, { speed: 40 }); yield* a.walk(60, 122, { speed: 40 }); a.hide(); })());
  yield 0.75; b.show().face('down').pose('idle'); p.fade(0); yield* d.open(1, 0.1); yield 0.35; yield* d.open(3, 0.08);
  d.paper = null; p.fade(1); p.z(0); b.hold(p, { hand: 'right' }).pose('point_thumb'); yield* b.walk(64, 61, { speed: 24, keepFace: true, end: false });
  b.pose('fold', { frame: 0 }); b.held = null; p.heldBy = null; p.z(20); follow(s, p, () => [b.x, b.y - 5]); yield 0.6; s.icon('question', b.x, b.y - 27, 0.8); yield 0.5; deadpan(b); yield 0.75;
} }),
// knock, knock, knock, before it's properly light
knock: () => ({ name: 'Way too early', set: 'porch', front: 1, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  close(s, 60); const [a, b] = sides(s), d = door(s), sky = tint(s, '58,52,120', 0.4), pink = tint(s, '255,170,120', 0.1); s.go(ease(sky, 'a', 0.16, 6));
  b.hide().at(...d.in); s.set.remove('mailbox');
  a.at(64, 94).face('up'); yield* a.walk(51, 66, { speed: 46 }); a.face('right'); yield 0.1;
  const rap = function* (n) { for (let i = 0; i < n; i++) { a.pose('smack', { frame: 1 }); d.shakeT = s.t + 0.08; yield 0.12; a.pose('smack', { frame: 0 }); yield 0.13; } };
  yield* rap(3); a.pose('idle'); yield 0.35; yield* rap(3); a.pose('idle');
  b.show().face('down').pose('blanket_walk', { frame: 0 }); yield 0.2; yield* d.open(1, 0.12); yield 0.25; yield* d.open(3, 0.14);
  s.icon('zzz', 73, 34, 1.4); yield* a.walk(44, 67, { speed: 30, keepFace: true, end: false }); a.face('down').pose('wave'); yield 0.9;
  b.pose('blanket_walk', { frame: 1 }); yield 0.3; b.pose('blanket_walk', { frame: 0 }); yield 0.35;
  yield* d.open(2, 0.3); yield* d.open(1, 0.35); yield 0.3; yield* d.open(0, 0.1); b.hide(); yield 0.45; a.pose('idle'); yield 0.35;
} }),
// two big strokes and the door is ugly. It's ugly on the inside too
paint: () => ({ name: 'A new door color', set: 'porch', front: 6, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const o = s.def.o || {}, ci = Math.max(0, UGN.indexOf(o.color)), [a, b] = sides(s), d = door(s); close(s, 60); d.ugly = UGLY[UGN[ci]]; s.set.remove('mailbox');
  b.hide().at(...d.in); const can = s.prop('paint_can', 44, 69).frame(ci), r = s.prop('roller', 56, 66).frame(ci).z(14);
  a.at(47, 66).face('right').pose('push', { frame: 0 });
  const pole = thing(s, 80, g => { const h = a.hand(); if (!h) return; const n = Math.ceil(Math.hypot(r.x - h[0], r.y - h[1])); g.fillStyle = '#b48a58'; for (let i = 0; i <= n; i++) g.fillRect(Math.round(h[0] - 3 + (r.x - h[0] + 3) * i / n), Math.round(h[1] + 3 + (r.y - h[1] - 3) * i / n), 1, 1); });
  r.z(15); yield 0.25;
  const stroke = function* (i) {   // down the door, the paint right behind the roller
    const S = [i * 7, 7, 0]; yield* r.to(61 + i * 6, 34, 0.32); a.pose('push', { frame: 1 }); d.strokes.push(S);
    const st = { on: true }; s.go((function* () { while (st.on) { S[2] = Math.max(0, Math.min(26, r.y - 31)); yield 0; } })()); yield* r.to(61 + i * 6, 57, 0.6, 'in'); st.on = false; S[2] = 26; a.pose('push', { frame: 0 });
  };
  yield* stroke(0); yield* stroke(1); d.color = d.ugly;
  s.go((function* () { const p = s.prop('drip', 67, 48).frame(ci).z(14); yield* p.to(67, 55, 1.1, 'in'); p.remove(); })());
  r.remove(); pole.remove(); yield* a.walk(40, 67, { speed: 44, keepFace: true, end: false }); a.face('down').pose('flex'); yield 0.45;
  b.show().face('down').pose('idle'); a.face('right').pose('point_D'); yield* d.open(1, 0.1); yield* d.open(3, 0.1); yield* b.walk(68, 62, { speed: 26, keepFace: true, end: false }); b.face('left').pose('idle'); yield* d.open(1, 0.08); yield 0.3; s.icon('exclaim', 69, 36, 0.7); yield 0.6;
  // inside, a moment later
  s.cut('hall', { look: 0 }); a.hide(); can.remove(); d.hole.remove(); d.leaf.remove(); const e = door(s, { x: 64, base: 56, color: d.ugly }); s.set.front = s.set.front.slice(); s.set.front[4] = '#fffaf0';
  b.at(64, 72).face('up').pose('idle'); yield 0.75; deadpan(b); yield 1.0; e.k = 0;
} }),
// a stripe there and a stripe back
mow: () => ({ name: 'Mowing the lawn', set: 'yard', front: 3, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const [a, b] = sides(s), d = door(s, { x: 58, base: 50 }); s.set.remove('bush'); s.set.remove('flowerbed');
  const m = s.prop('mower', 0, 0), M1 = [-9, -9], M2 = [140, 140];
  b.at(...d.in).face('down').pose('idle'); b.hide();
  longGrass(s, 57, 70, () => M1); longGrass(s, 78, 93, () => M2);
  a.at(-16, 68); const track = (M, i, d1) => { const st = { on: true }; s.go((function* () { while (st.on) { M[i] = d1 > 0 ? Math.max(M[i], a.x + 14) : Math.min(M[i], a.x - 14); yield 0; } })()); return st; };
  let t = track(M1, 1, 1); s.go((function* () { yield 0.8; b.show(); yield* d.open(3, 0.08); yield* b.walk(58, 54, { speed: 20 }); b.pose('idle'); })());
  yield* mowing(s, a, m, 132, 74, { cut: true }); t.on = false; M1[1] = 128;
  a.at(134, 91); t = track(M2, 0, -1); yield* mowing(s, a, m, 74, 66, { cut: true }); 
  yield* mowing(s, a, m, 40, 60, { cut: true }); t.on = false;
  a.face('down').pose('hi5_ask', { frame: 1 }); s.icon('sweat', a.x + 9, a.y - 22, 0.8); yield 0.35; a.pose('hi5_ask', { frame: 0 }); yield 0.4;
  a.pose('idle'); b.pose('flex'); s.icon('heart', 58, 26, 1.2); yield* happy(s, b, 2, 4); s.go((function* () { yield 0.1; a.pose('wave'); })()); b.pose('wave'); yield 0.9;
} }),
// off goes their mower
mower: () => ({ name: 'Borrowing the mower', set: 'yard', front: 4, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const a = s.a, b = s.b, d = door(s, { x: 58, base: 50 }); s.set.remove('bush'); s.set.remove('flowerbed'); longGrass(s, 56, 94, () => null);
  const m = s.prop('mower', 40, 86.3).frame(0), rk = s.prop('rake', 0, 0); b.hide().at(...d.in);
  a.at(-12, 86).face('right'); yield* a.walk(19, 86, { speed: 44 });
  a.face('down').pose('idle'); yield 0.15; a.face('left').pose('idle'); yield 0.22; a.face('right'); yield 0.15;
  s.go((function* () { for (let i = 0; i < 4; i++) { yield 0.5; s.icon('note', a.x + 6 + (i % 2) * 5, a.y - 22, 0.8); } })());
  s.go((function* () { yield 0.55; b.show().face('down').pose('idle'); b.hold(rk, { hand: 'right' }); yield* d.open(3, 0.08); yield* b.walk(58, 55, { speed: 22, keepFace: true }); b.face('right').pose('point_D'); b.hold(rk, { hand: 'left' }); yield 1.0; b.pose('idle'); })());
  yield* mowing(s, a, m, 142, 40, { quiet: true }); a.hide(); m.remove(); yield 0.1;
  // well. There's the rake
  b.face('down').pose('idle'); b.hold(rk, { hand: 'right' }); yield 0.35; yield* b.walk(64, 63, { speed: 24, keepFace: true, end: false }); b.pose('idle');
  b.held = null; rk.heldBy = null; rk.x = 74; rk.y = 64; for (let i = 0; i < 2; i++) { b.face('right').pose('push', { frame: 0 }); yield* rk.to(77, 65, 0.22); b.pose('push', { frame: 1 }); yield* rk.to(72, 65, 0.25); }
  deadpan(b); yield 0.9;
} }),
// the one good parking spot, and somebody in a folding chair
spot: () => ({ name: 'The good parking spot', set: 'street', front: 2, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const X = 128, a = s.a, b = s.b; s.cam(X); s.set.remove('lamp_post'); s.set.remove('tree'); s.set.remove('bush'); s.zoom(4 / 3, 0, 74, 62);
  thing(s, 53.5, g => { for (const x of [62, 118]) F(g, X + x, 63, 2, 12, '#e6dece'); F(g, X + 62, 74, 58, 1, '#e6dece'); });
  s.prop('car_blue', X + 148, 73); const c = s.prop('chair_folded', 0, 0), car = s.prop('car', X - 40, 71).frame(0); b.at(X - 40, 65).face('right').pose('idle').shadow(false).z(-4);
  a.at(X + 88, 97).face('up').hold(c, { hand: 'right' }); yield* a.walk(X + 88, 73, { speed: 44 }); a.face('down').pose('idle'); yield 0.2;
  c.remove(); s.puff(X + 90, 72); s.prop('lawn_chair', X + 90, 72.5); yield 0.35;
  a.at(X + 90, 73.2).shadow(false).pose(seatOf(a)); a.squash(1); yield 0.12; a.squash(0); yield 0.2;
  const roll = function* (x1, secs) { const x0 = car.x; let t = 0; while (t < secs) { t += 1 / 60; const q = Math.min(1, t / secs), e = q * q * (3 - 2 * q); car.x = x0 + (x1 - x0) * e; b.x = car.x + 4; yield 0; } };
  yield* roll(X + 34, 1.7); yield 0.4; yield* roll(X + 41, 0.45); yield 0.25; car.frame(1); yield 0.18; car.frame(0); yield 0.14; car.frame(1); yield 0.18; car.frame(0); yield 0.5;
  yield 0.3; yield* roll(X - 32, 1.7); yield 0.5;
} }),
// a slip of paper: rent let go, a day off, or a pointless fee
slip: () => ({ name: 'A slip of paper', set: 'porch', front: 5, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const kind = (s.def.o && s.def.o.kind) || 'late', a = s.a, b = s.b, d = door(s), p = s.prop('slip', 0, 0).frame({ late: 0, dayoff: 1, fee: 2 }[kind] || 0); s.set.remove('mailbox'); close(s, 62);
  a.at(47, 67).face('right').hold(p, { hand: 'right' }); a.pose('idle'); b.at(...d.in).face('down').pose('idle'); d.k = 1; yield 0.12; yield* d.open(3, 0.07); yield* b.walk(71, 65, { speed: 36, end: false }); b.face('left').pose('idle'); yield 0.1;
  a.pose('point_D'); yield 0.3; b.pose('point_D'); yield 0.15; a.drop(); b.held = null; p.z(20); yield* p.to(65, 58, 0.15); a.pose('idle');
  b.face('down').pose('fold', { frame: 0 }); const at = [71, 63]; p.x = at[0]; p.y = at[1]; yield 0.65;
  if (kind === 'fee') {
    s.icon('question', 71, 37, 0.8); yield 0.35; for (const f of [3, 2]) { b.pose('fold', { frame: 1 }); p.mirror(true); yield 0.1; p.frame(f).mirror(false); b.pose('fold', { frame: 0 }); yield 0.45; }
    a.face('down').pose('idle'); yield* a.walk(56, 80, { speed: 34 }); s.go((function* () { yield* a.walk(56, 122, { speed: 34 }); a.hide(); })());
    b.lean(2); yield 0.45; b.lean(0); p.y = 60; yield 0.45; p.y = at[1]; p.remove(); const q = s.prop('slip', 0, 0).frame(2); b.look(); b.hold(q, { hand: 'left' }); yield 0.9; return;
  }
  if (kind === 'dayoff') {
    s.sparks(71, 54); b.pose('flex'); p.remove(); const q = s.prop('slip', 0, 0).frame(1); b.hold(q, { hand: 'high' }); s.icon('heart', 71, 38, 1.3); yield* b.hop(5, 0.36); yield 0.12; yield* b.hop(3, 0.28);
    s.go((function* () { a.face('down').pose('flex'); yield* a.hop(3, 0.3); a.pose('wave'); })()); b.pose('hi5_ask', { frame: 1 }); yield 1.1; return;
  }
  // torn right down the middle, and up it goes
  a.pose('idle'); b.pose('fold', { frame: 1 }); yield 0.2; p.remove(); const l = s.prop('slip', 69, 63).frame(4).z(20), r = s.prop('slip', 73, 63).frame(5).z(20); b.pose('flex', { frame: 0 }); s.sparks(71, 56);
  s.go(l.to(64, 57, 0.18, 'out')); yield* r.to(78, 57, 0.18, 'out'); yield 0.25; l.remove(); r.remove(); b.pose('flex', { frame: 1 });
  for (let i = 0; i < 12; i++) { const q = s.prop('scrap', i % 2 ? 78 : 64, 56).frame(i % 2).z(22), x = 52 + s.rnd() * 38, y = 63 + s.rnd() * 9; s.go((function* () { yield i * 0.02; yield* q.toss(x, y, 14 + s.rnd() * 10, 0.9 + s.rnd() * 0.3); q.z(-6); })()); }
  s.icon('heart', 71, 36, 1.4); s.go((function* () { a.face('down'); yield* happy(s, a, 2, 4); })()); yield 0.1; yield* happy(s, b, 2, 5); a.face('right').pose('wave'); b.pose('wave'); yield 0.8;
} }),
// a plant, a cake, and nowhere to put it
party: () => ({ name: 'Housewarming', set: 'living', look: 0, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const a = s.a, b = s.b, c = s.def.o && s.def.o.two && s.c; for (const k of ['tv', 'picture', 'rug', 'plant', 'lamp']) s.set.remove(k);
  if (s.c && !c) s.c.hide();
  s.set.furniture('boxes_stack', 110, 66); s.set.furniture('boxes_stack', 95, 65); s.prop('move_box', 114, 78).frame(1); s.prop('small_box', 11, 88);
  const box = s.prop('move_box', 62, 82).frame(0), junk = s.prop('small_box', 62, 82).z(1); junk.lift = 11;
  const cake = s.prop('cake', 0, 0), pl = s.prop('gift_plant', 0, 0).z(1);
  b.at(84, 80).face('left').pose('idle'); if (c) c.at(24, 72).face('right').pose('idle');
  a.at(-8, 84).face('right'); let off = follow(s, cake, () => [a.x + 12, a.y + 0.2]), off2 = follow(s, pl, () => [a.x - 6, a.y + 0.3]); cake.lift = 5; pl.lift = 2; cake.z(0.4); pl.z(-0.8);
  yield* a.walk(32, 84, { speed: 34, pose: 'carry_walk', end: false }); a.pose('carry_walk', { frame: 0 });
  s.icon('exclaim', 84, 54, 0.6); if (c) { c.face('down'); s.go(c.hop(4, 0.3)); } yield* b.hop(4, 0.3); yield 0.2;
  // off with the clutter
  yield* b.walk(77, 80, { speed: 30, end: false }); b.pose('push', { frame: 1 }); yield 0.15; junk.lift = 6; junk.z(2); const o3 = follow(s, junk, () => [b.x + (b.dir === 'left' ? -8 : 8), b.y + 0.4]); b.face('right'); yield* b.walk(92, 82, { speed: 40, pose: 'carry_walk', end: false }); o3(); junk.lift = 0; junk.x = 100; junk.y = 88; junk.z(0); b.pose('kneel', { frame: 1 }); s.puff(100, 88); yield 0.25;
  s.go((function* () { yield* b.walk(82, 80, { speed: 34, end: false }); b.face('left').pose('idle'); })());
  yield* a.walk(45, 84, { speed: 34, pose: 'carry_walk', end: false }); off(); cake.y = 82; cake.z(1.5); a.pose('push', { frame: 1 }); yield* (function* () { let t = 0; const x0 = cake.x; while (t < 0.25) { t += 1 / 60; cake.x = x0 + (62 - x0) * Math.min(1, t / 0.25); cake.lift = 5 + 6 * Math.min(1, t / 0.25); yield 0; } })(); 
  off2(); pl.x = 34; pl.y = 89; pl.lift = 0; a.pose('kneel', { frame: 1 }).face('left'); yield 0.25; a.face('down');
  s.icon('heart', 62, 52, 1.6); s.sparks(62, 66); if (c) s.go(happy(s, c, 3, 4)); s.go(happy(s, a, 2, 4)); yield* happy(s, b, 2, 5); a.pose('wave'); b.pose('hi5_ask'); yield 0.9;
} }),
// what they've been wanting: you put it in, they try it
gift: () => ({ name: 'Something for the yard', set: 'yard', front: 7, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const th = (s.def.o && s.def.o.thing) || 'garden', a = s.a, b = s.b, d = door(s, { x: 58, base: 50 }); s.set.remove('bush'); s.set.remove('flowerbed'); close(s, 80, 60);
  b.hide().at(...d.in); const G = { garden: ['g_garden', 88, 86], bench: ['g_bench', 88, 84], feeder: ['g_feeder', 92, 84], lights: ['g_lights', 83, 19], shelf: ['g_shelf', 92, 86], swing: ['g_tire', 100, 70] }[th] || ['g_garden', 88, 86], [pn, px, py] = G, g = s.prop(pn, 0, 0).frame(0);
  const out = function* (x, y) { s.go(d.open(3, 0.07)); b.show().face('down').pose('idle'); yield 0.2; yield* b.walk(58, 58, { speed: 34, end: false }); yield* b.walk(x, y, { speed: 38, end: false }); };
  const put = function* (x, y, w) {   // in from the left with it, down, two firm pats
    a.at(Math.max(6, 34 - w), y + 1).face('right'); const off = follow(s, g, () => [a.x + w, a.y + 0.2]); g.lift = 5; yield* a.walk(x - w, y + 1, { speed: 46, pose: 'carry_walk', end: false }); off(); g.x = x; g.y = y; g.lift = 0; s.puff(x, y); a.pose('kneel', { frame: 1 }); yield 0.18; for (let i = 0; i < 2; i++) { a.pose('kneel', { frame: 0 }); yield 0.13; a.pose('kneel', { frame: 1 }); g.shake(0.1); yield 0.13; }
  };
  if (th === 'garden') {
    yield* put(px, py, 22); yield 0.1; yield* a.walk(58, 90, { speed: 36, keepFace: true, end: false }); a.face('right').pose('idle'); yield* out(76, 70); b.face('right');
    b.at(76, 74).pose('water'); if ((b.frame() || {}).name === 'idle') b.pose('point_D'); yield 0.75; g.frame(1); s.sparks(px, 78); yield 0.65; g.frame(2); s.sparks(px, 74); yield 0.4; b.face('down'); s.icon('heart', 76, 48, 1.4); s.go((function* () { a.face('down'); yield* happy(s, a, 1, 3); a.pose('wave'); })()); yield* happy(s, b, 2, 5); b.pose('flex'); yield 0.6;
  } else if (th === 'bench') {
    yield* put(px, py, 20); yield 0.1; s.go((function* () { yield* a.walk(48, 84, { speed: 36, keepFace: true, end: false }); a.face('right').pose('idle'); })()); yield* out(66, 78); yield* b.walk(67, 89, { speed: 38, end: false }); yield* b.walk(82, 89, { speed: 38, end: false });
    b.face('down').shadow(false).at(82, 87).pose(seatOf(b)); b.squash(1); yield 0.1; b.squash(0); yield 0.45; b.at(94, 87); b.squash(1); yield 0.1; b.squash(0); yield 0.5;
    yield* a.walk(66, 88, { speed: 34, end: false }); a.shadow(false).face('down').at(81, 87).pose(seatOf(a)); a.squash(1); yield 0.1; a.squash(0); s.icon('heart', 88, 58, 1.5); yield 1.4;
  } else if (th === 'feeder') {
    yield* put(px, py, 12); yield 0.1; s.go((function* () { yield* a.walk(62, 88, { speed: 36, keepFace: true, end: false }); a.face('right').pose('idle'); })()); yield* out(74, 74); yield* b.walk(82, 85, { speed: 34, end: false }); const sc = s.prop('scoop', 0, 0); b.face('down').pose('reach_up', { frame: 0 }); b.hold(sc, { hand: 'high' }); yield 0.3;
    b.pose('reach_up', { frame: 1 }); yield 0.2; g.frame(1); g.shake(0.15); for (let i = 0; i < 5; i++) { const q = s.prop('scrap', 92, 62).frame(1).z(10); s.go((function* () { yield i * 0.05; yield* q.to(89 + i * 2, 85, 0.35, 'in'); yield 0.4; q.remove(); })()); } yield 0.3; sc.remove(); b.pose('idle'); yield 0.25;
    yield* b.walk(76, 87, { speed: 24, keepFace: true, end: false }); b.face('right').pose('idle'); yield 0.55; s.icon('heart', 76, 60, 1.4); a.face('down').pose('wave'); yield* happy(s, b, 2, 4); b.pose('flex'); yield 0.6;
  } else if (th === 'lights') {
    const eve = tint(s, '52,40,110', 0.12); eve.y = 60.2; const wire = s.prop('g_lights', px, py); wire.remove(); g.z(36); g.fade(0); a.at(26, 62).face('right'); const coil = s.prop('g_lights', 0, 0); coil.remove();
    // up on tiptoe at the house, over to the tree, and there they hang
    yield* a.walk(74, 58, { speed: 60 }); a.face('down').pose('reach_up', { frame: 1 }); yield 0.3; g.fade(1); const L = { w: 0 }; g.fade(0); const show = thing(s, 60.1, c2 => { c2.save(); c2.beginPath(); c2.rect(52, 0, L.w, 96); c2.clip(); g.alpha = 1; const go = g.gone; g.gone = false; const x = g.x, y = g.y; g.x = px; g.y = py + 8; g.draw(c2); g.x = x; g.y = y; g.gone = go; g.alpha = 0; c2.restore(); });
    s.go(ease(L, 'w', 64, 1.0)); yield* a.walk(106, 62, { speed: 34, pose: 'reach_up', keepFace: true, end: false, hz: 5 }); a.pose('idle'); yield 0.2; yield* a.walk(94, 80, { speed: 40, end: false }); a.face('up').pose('idle');
    s.go(ease(eve, 'a', 0.34, 1.1)); yield* out(70, 76); b.face('up').pose('idle'); yield 0.3; g.frame(1); for (const [x, y, cl] of [[60, 34, '#ffd040'], [74, 38, '#ff9a7a'], [88, 38, '#7ad0f0'], [102, 34, '#8ae07a']]) s.glow(cl, 0.22, x, y, 11); s.glow('#ffd890', 0.1, 82, 60, 40); s.sparks(82, 32); yield 0.5;
    b.face('down'); s.icon('heart', 70, 50, 1.6); a.face('down'); s.go(happy(s, a, 1, 3)); yield* happy(s, b, 2, 4); b.pose('dance', { hz: 4 }); a.pose('wave'); yield 1.2; show.zv = 0;
  } else if (th === 'shelf') {
    yield* put(px, py, 14); yield 0.1; s.go((function* () { yield* a.walk(60, 88, { speed: 36, keepFace: true, end: false }); a.face('right').pose('idle'); })()); const bk = s.prop('book', 0, 0); b.hold(bk, { hand: 'right' }); yield* out(74, 72); yield* b.walk(79, 87, { speed: 34, end: false });
    b.face('right').pose('point_D'); yield 0.3; bk.remove(); g.frame(1); g.shake(0.12); yield 0.45; b.pose('idle'); yield 0.2; b.pose('point_D'); yield 0.25; g.frame(0); b.face('down').pose('read'); yield 0.7; s.icon('heart', 79, 60, 1.5); yield 0.4; b.pose('read'); a.face('down').pose('wave'); yield 1.1;
  } else {
    // a tire on a rope, under the tree
    const R = { a: 0 }, top = [100, 30], tx = () => 100 + Math.sin(R.a) * 34, ty = () => 30 + Math.cos(R.a) * 34; g.remove();
    a.at(16, 78).face('right'); const t0 = s.prop('g_tire', 0, 0), off = follow(s, t0, () => [a.x + 12, a.y + 0.2]); t0.lift = 0; yield* a.walk(86, 72, { speed: 52, pose: 'push', end: false }); off(); a.face('right').pose('reach_up', { frame: 1 }); yield 0.25; t0.remove();
    const rope = thing(s, 71, c2 => { const n = 30; for (let i = 0; i <= n; i++) F(c2, top[0] + (tx() - top[0]) * i / n, top[1] + (ty() - 6 - top[1]) * i / n, 1, 2, i % 3 ? '#d8c098' : '#a88c60'); }), ti = s.prop('g_tire', 100, 72).z(1); const o2 = follow(s, ti, () => [tx(), 72]); s.go((function* () { while (true) { ti.lift = 72 - ty() - 8; yield 0; } })());
    s.puff(100, 40); ti.shake(0.2); yield 0.3; a.pose('push', { frame: 1 }); ti.shake(0.15); yield 0.25; yield* a.walk(74, 84, { speed: 40, end: false }); a.face('right').pose('idle'); yield* out(88, 68); b.face('right'); yield 0.15;
    b.shadow(false).face('down').pose(seatOf(b)); b.z(-2); let on = true; s.go((function* () { while (on) { b.at(tx(), 72); b.lift = 72 - ty() - 3; b.lean(Math.round(-Math.sin(R.a) * 5)); yield 0; } })()); yield 0.25;
    let t = 0; const T = 3.0; s.icon('heart', 100, 38, 1.6); while (t < T) { t += 1 / 60; R.a = Math.sin(t * 4.2) * 0.42 * Math.min(1, t / 0.6); if (t > 1 && a.pn === 'idle') a.face('down').pose('flex'); yield 0; } on = false; rope.zv = 0;
  }
} }),
// very neat forks
forks: () => ({ name: 'Forks in the lawn', set: 'yard', front: 0, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  s.a.hide(); const b = s.b, box = s.prop('fork_box', 0, 0); door(s, { x: 58, base: 50 }); s.set.remove('bush'); s.set.remove('flowerbed');
  const put = (x, y, n = 'fork') => s.prop(n, x, y); for (const y of [62, 70]) for (let x = 16; x <= 96; x += 10) if (!(y === 70 && x > 100)) put(x, y);
  for (let x = 16; x <= 46; x += 10) put(x, 82);
  b.at(48, 85).face('right'); b.hold(box, { hand: 'left' });
  for (const x of [56, 66, 76, 86]) { yield* b.walk(x - 8, 85, { speed: 42, pose: 'sneak', hz: 10, end: false }); b.pose('crouch', { frame: 0 }); yield 0.12; b.pose('crouch', { frame: 1 }); const f = put(x, 82, x === 86 ? 'fork_tilt' : 'fork'); f.shake(0.12); s.sparks(x, 82); yield 0.16; if (x === 86) b.tilt = f; }
  // hm. One's off. Down to look along the row
  yield* b.walk(72, 86, { speed: 26, keepFace: true, end: false }); b.pose('kneel', { frame: 0 }); b.lean(2); yield 0.7; b.lean(0); yield* b.walk(79, 85, { speed: 30, end: false }); b.pose('crouch', { frame: 1 }); yield 0.15; b.tilt.remove(); put(86, 82).shake(0.15); yield 0.35;
  b.face('down').pose('flex', { frame: 0 }); yield 0.5; yield* b.walk(136, 88, { speed: 34, pose: 'sneak', hz: 7, end: false }); b.hide(); yield 0.4;
} }),
// foil, all of it, and a bow
mailbox: () => ({ name: 'A shiny mailbox', set: 'street', front: 4, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const X = 60, b = s.b; s.a.hide(); s.cam(X); s.set.remove('hydrant'); s.set.remove('tree'); s.zoom(4 / 3, 0, 68, 64); const m = s.prop('w_mailbox', X + 66, 84).frame(0), f = s.prop('foil_roll', 0, 0);
  b.at(X - 10, 85).face('right').hold(f, { hand: 'right' }); yield* b.walk(X + 48, 85, { speed: 46 }); b.pose('push', { frame: 0 }); yield 0.2;
  const shine = () => s.sparks(X + 60 + s.rnd() * 12, 62 + s.rnd() * 6);
  b.pose('push', { frame: 1 }); m.frame(1).shake(0.2); shine(); yield 0.35; s.go(b.walk(X + 66, 80, { speed: 52, end: false })); b.z(-1); yield 0.38; yield* b.walk(X + 84, 85, { speed: 52, end: false }); b.z(0); b.face('left').pose('push', { frame: 1 }); m.frame(2).shake(0.2); shine(); yield 0.4; f.remove();
  b.pose('point_D'); const w = s.prop('bow', 0, 0); b.hold(w, { hand: 'left' }); yield 0.25; w.heldBy = null; b.held = null; w.z(20); w.x = X + 78; w.y = 72; yield* w.to(X + 66, 59, 0.3, 'out'); w.remove(); m.frame(3).shake(0.15); shine(); yield 0.4;
  for (let i = 0; i < 2; i++) { b.pose('push', { frame: 0 }); yield 0.13; b.pose('push', { frame: 1 }); m.shake(0.07); yield 0.14; }
  b.face('down').pose('flex'); shine(); yield 0.6; b.face('right'); yield* b.walk(X + 140, 86, { speed: 46 }); b.hide(); shine(); yield 0.3;
} }),
// they've all signed it. Almost all
petition: () => ({ name: 'A petition', set: 'porch', front: 2, cast: ['roll:3', 'roll:8', 'roll:12', 'roll:21'], art: ['w4'], *play(s) {
  const a = s.a, T = [s.b, s.c, s.d], d = door(s), c = s.prop('clipboard', 0, 0).frame(0), pen = s.prop('pen', 0, 0); s.set.remove('mailbox'); close(s, 48);
  T.forEach((t, i) => t.at(16 + i * 17, 68).face(i ? 'left' : 'down').pose('idle')); a.hide().at(...d.in); c.z(20); pen.z(21);
  const at = i => { c.x = T[i].x; c.y = 68; pen.x = T[i].x + 5; pen.y = 63; };
  const scr = function* (n) { for (let i = 0; i < n; i++) { pen.x += i % 2 ? -2 : 2; yield 0.08; } };
  at(0); T[0].pose('fold', { frame: 0 }); yield 0.15; yield* scr(5); c.frame(1); T[0].face('right').pose('point_D'); s.go(c.to(33, 68, 0.22)); yield* pen.to(38, 63, 0.22);
  T[0].face('right').pose('idle'); T[1].face('down').pose('fold', { frame: 0 }); yield* scr(5); c.frame(2); T[1].face('right').pose('point_D'); s.go(c.to(50, 68, 0.22)); yield* pen.to(55, 63, 0.22);
  // the pen's dead
  T[1].pose('idle'); T[2].face('down').pose('fold', { frame: 0 }); yield* scr(6); yield 0.25; s.icon('question', 58, 42, 0.6); T[2].pose('fold', { frame: 1 }); for (let i = 0; i < 6; i++) { pen.y = i % 2 ? 63 : 58; yield 0.07; } yield* scr(7); yield 0.3; T[0].face('right'); T[1].face('right'); yield 0.35;
  // well, it'll have to do
  s.go((function* () { a.show().face('down').pose('idle'); yield* d.open(3, 0.08); yield* a.walk(74, 65, { speed: 30, end: false }); a.face('left').pose('idle'); })()); pen.remove(); yield 0.6;
  T[2].face('right').pose('point_D'); T[0].pose('idle'); yield* c.to(62, 65, 0.25); yield 0.4; a.pose('point_D'); yield 0.3; yield* c.to(74, 65, 0.2); a.face('down').pose('fold', { frame: 0 }); yield 0.75; a.look(); c.y = 66; yield 0.9;
} }),
// round and round, with little signs
strike: () => ({ name: 'A rent strike', set: 'street', front: 1, cast: ['roll:3', 'roll:8', 'roll:12', 'roll:21'], art: ['w4'], *play(s) {
  const X = 176, a = s.a, T = [s.b, s.c, s.d], done = s.def.o && s.def.o.settled; s.cam(X); s.set.remove('lamp_post'); s.set.remove('tree'); s.set.remove('hydrant'); s.zoom(done ? 1 : 4 / 3, 0, 60, 62); a.hide();
  const cx = X + 60, cy = 79, sg = T.map((t, i) => s.prop('picket', 0, 0).frame([0, 3, 2][i])), st = T.map(() => ({ on: true })), ph = [0, 2.1, 4.2]; let w = 1.15;
  const lap = i => { const t = T[i], th = ph[i], x = cx + Math.cos(th) * 36, y = cy + Math.sin(th) * 8, dx = -Math.sin(th); t.at(x, y); const dir = dx >= 0 ? 'right' : 'left'; if (t.dir !== dir || t.pn !== 'walk') { t.face(dir); if (t.pn !== 'walk') t.pose('walk'); } };
  T.forEach((t, i) => { lap(i); t.hold(sg[i], { hand: 'high' }); s.go((function* () { while (st[i].on) { ph[i] += w / 60; lap(i); sg[i].y = 0; yield 0; } })()); });
  if (!done) { yield 2.6; s.icon('exclaim', T[1].x, T[1].y - 44, 0.6); yield 1.4; sg[1].frame(1); s.sparks(T[1].x, T[1].y - 30); yield 0.9; sg[1].frame(3); yield 1.8; return; }
  a.show().at(X - 10, 84).face('right'); yield 0.5; yield* a.walk(X + 14, 84, { speed: 34 }); a.pose('wave'); yield 0.6; a.pose('point_D'); yield 0.3;
  // down go the signs; the last one hasn't noticed
  const down = function* (i, x, y) { st[i].on = false; const t = T[i]; yield 0.1; t.held = null; sg[i].remove(); s.prop('picket_down', t.x + (i ? 8 : -6), 93).frame([0, 1, 2][i]); yield* t.walk(x, y, { speed: 34, end: false }); t.face('left').pose('idle'); };
  s.go(down(0, X + 32, 84)); yield* down(1, X + 48, 86); a.pose('point_D'); T[0].pose('point_D'); for (let i = 0; i < 4; i++) { a.lift = T[0].lift = i % 2; yield 0.1; } a.lift = T[0].lift = 0; a.pose('idle'); T[0].pose('idle'); s.icon('heart', X + 23, 54, 1.2);
  yield* (function* () { T[1].face('right').pose('idle'); T[0].face('right'); a.face('right'); })(); yield 1.0; s.icon('question', T[2].x, T[2].y - 44, 0.6); yield 0.5; st[2].on = false; T[2].look(); yield 0.6; T[2].held = null; sg[2].remove(); s.prop('picket_down', T[2].x + 8, 93).frame(2); T[2].face('left').pose('wave'); T[0].face('down').pose('flex'); T[1].face('down').pose('wave'); a.face('down').pose('flex'); yield 0.9;
} }),
// a cupboard door, a butter knife and a shoe
fixed: () => ({ name: 'Fixed it', set: 'kitchen', look: 0, cast: ['roll:3', 'roll:8'], art: ['w4'], *play(s) {
  const b = s.b; s.a.hide(); s.set.remove('table'); s.set.remove('chair'); s.zoom(4 / 3, 0, 76, 58); const c = s.prop('cupboard', 84, 64).frame(0).z(0), k = s.prop('butter_knife', 0, 0);
  b.at(48, 74).face('right').hold(k, { hand: 'right' }); s.go((function* () { yield 0.35; c.shake(0.25); })()); yield* b.walk(68, 69, { speed: 32, end: false }); b.pose('idle'); yield 0.2;
  b.pose('kneel', { frame: 0 }); b.held = null; k.heldBy = null; k.z(20); k.x = 79; k.y = 58; for (let i = 0; i < 6; i++) { k.y = i % 2 ? 58 : 56; k.mirror(i % 4 > 1); b.pose('kneel', { frame: i % 2 }); if (i === 3) c.shake(0.15); yield 0.14; } k.remove();
  // and now the shoe
  const sh = s.prop('old_shoe', 74, 62).z(20); b.pose('push', { frame: 0 }); yield 0.2; for (let i = 0; i < 2; i++) { yield* sh.to(72, 55, 0.12); yield* sh.to(80, 57, 0.06); c.shake(0.12); const h = s.prop('hit', 85, 53).z(21); if (i) c.frame(1); yield 0.12; h.remove(); } yield 0.2; sh.remove();
  b.pose('idle'); yield 0.3; b.pose('push', { frame: 1 }); c.frame(2); yield 0.35; c.frame(1); yield 0.3; c.frame(2); yield 0.28; c.frame(1).shake(0.06); b.pose('idle'); yield 0.35; s.sparks(84, 50);
  b.face('down').pose('flex'); yield* b.hop(4, 0.32); b.pose('flex'); yield 0.8; b.look(); yield 0.55;
} })
};
// a seat pose everybody has
function seatOf(a) { return a.set && !['dot', 'roni', 'gerald', 'lonnie', 'feather'].includes(a.set) ? 'sit' : 'seat'; }
export const PIECES = {"m_forks":{"r":[75,191,20,8],"foot":[10,7]},"m_mailbox":{"r":[217,181,9,9],"foot":[4,8]},"m_sign_0":{"r":[197,168,9,11],"foot":[4,10]},"m_sign_1":{"r":[207,168,9,11],"foot":[4,10]},"m_stripes":{"r":[50,191,24,8],"foot":[12,7]},"m_garden":{"r":[110,191,13,8],"foot":[6,7]},"m_bench":{"r":[148,191,12,7],"foot":[6,6]},"m_feeder":{"r":[173,168,7,12],"foot":[3,11]},"m_shelf":{"r":[163,168,9,12],"foot":[4,11]},"m_lights":{"r":[178,191,26,6],"foot":[13,0]},"m_swing":{"r":[78,151,7,14],"foot":[3,0]},"h_swing":{"r":[165,1,17,34],"foot":[8,33]},"h_garden":{"r":[146,112,32,18],"foot":[16,17]},"h_bench":{"r":[34,133,32,17],"foot":[16,15]},"h_feeder":{"r":[215,1,13,34],"foot":[6,32]},"h_lights":{"r":[1,168,60,12],"foot":[30,0]},"h_shelf":{"r":[21,50,18,32],"foot":[9,30]}};
export const ART = {"kits":{"w4":{"props":{"frames":{"door_paper_0":[62,168,11,12],"door_paper_1":[74,168,11,12],"slip_0":[227,181,8,9],"slip_1":[236,181,8,9],"slip_2":[245,181,8,9],"slip_3":[1,191,8,9],"slip_4":[10,191,8,9],"slip_5":[19,191,8,9],"scrap_0":[40,201,3,2],"scrap_1":[44,201,2,2],"roller_0":[205,191,12,6],"roller_1":[218,191,12,6],"roller_2":[231,191,12,6],"paint_can_0":[86,168,10,12],"paint_can_1":[97,168,10,12],"paint_can_2":[108,168,10,12],"drip_0":[6,201,3,5],"drip_1":[10,201,3,5],"drip_2":[14,201,3,5],"mower_0":[179,112,28,18],"mower_1":[208,112,28,18],"clip_grass_0":[28,201,5,4],"clip_grass_1":[34,201,5,4],"rake":[134,83,11,25],"chair_folded":[106,112,5,20],"lawn_chair":[163,83,22,22],"car_0":[140,50,52,28],"car_1":[193,50,52,28],"car_blue":[1,83,52,28],"cake":[170,151,16,13],"gift_plant":[64,151,13,16],"move_box_0":[67,133,24,17],"move_box_1":[92,133,24,17],"small_box":[181,168,15,11],"g_garden_0":[1,112,34,20],"g_garden_1":[36,112,34,20],"g_garden_2":[71,112,34,20],"g_bench":[1,133,32,17],"g_feeder_0":[183,1,15,34],"g_feeder_1":[199,1,15,34],"g_shelf_0":[229,1,19,32],"g_shelf_1":[1,50,19,32],"g_tire":[117,133,17,17],"g_lights_0":[135,133,62,16],"g_lights_1":[1,151,62,16],"scoop":[244,191,7,6],"book":[171,191,6,7],"fork":[44,191,5,9],"fork_tilt":[28,191,7,9],"fork_box":[207,181,9,9],"w_mailbox_0":[40,50,24,30],"w_mailbox_1":[65,50,24,30],"w_mailbox_2":[90,50,24,30],"w_mailbox_3":[115,50,24,30],"foil_roll":[96,191,13,8],"bow":[124,191,11,8],"clipboard_0":[119,168,10,12],"clipboard_1":[130,168,10,12],"clipboard_2":[141,168,10,12],"clipboard_3":[152,168,10,12],"pen":[1,201,4,6],"picket_0":[54,83,19,28],"picket_1":[74,83,19,28],"picket_2":[94,83,19,28],"picket_3":[114,83,19,28],"picket_down_0":[1,181,28,9],"picket_down_1":[30,181,28,9],"picket_down_2":[59,181,28,9],"cupboard_0":[186,83,20,22],"cupboard_1":[207,83,20,22],"cupboard_2":[228,83,20,22],"butter_knife":[18,201,9,4],"old_shoe":[136,191,11,8],"hit":[161,191,9,7]},"props":{"door_paper":{"frames":["door_paper_0","door_paper_1"],"fps":1,"foot":[5,5],"grip":null},"slip":{"frames":["slip_0","slip_1","slip_2","slip_3","slip_4","slip_5"],"fps":1,"foot":[4,8],"grip":[2,7]},"scrap":{"frames":["scrap_0","scrap_1"],"fps":1,"foot":[1,1],"grip":null},"roller":{"frames":["roller_0","roller_1","roller_2"],"fps":1,"foot":[6,3],"grip":null},"paint_can":{"frames":["paint_can_0","paint_can_1","paint_can_2"],"fps":1,"foot":[5,11],"grip":null},"drip":{"frames":["drip_0","drip_1","drip_2"],"fps":1,"foot":[1,4],"grip":null},"mower":{"frames":["mower_0","mower_1"],"fps":1,"foot":[16,17],"grip":null},"clip_grass":{"frames":["clip_grass_0","clip_grass_1"],"fps":1,"foot":[2,3],"grip":null},"rake":{"frames":["rake"],"fps":1,"foot":[5,23],"grip":[5,11]},"chair_folded":{"frames":["chair_folded"],"fps":1,"foot":[2,19],"grip":[2,9]},"lawn_chair":{"frames":["lawn_chair"],"fps":1,"foot":[11,19],"grip":null},"car":{"frames":["car_0","car_1"],"fps":1,"foot":[26,23],"grip":[30,20]},"car_blue":{"frames":["car_blue"],"fps":1,"foot":[26,23],"grip":null},"cake":{"frames":["cake"],"fps":1,"foot":[8,12],"grip":[5,10]},"gift_plant":{"frames":["gift_plant"],"fps":1,"foot":[6,15],"grip":[4,12]},"move_box":{"frames":["move_box_0","move_box_1"],"fps":1,"foot":[12,16],"grip":null},"small_box":{"frames":["small_box"],"fps":1,"foot":[7,10],"grip":[4,7]},"g_garden":{"frames":["g_garden_0","g_garden_1","g_garden_2"],"fps":1,"foot":[17,18],"grip":null},"g_bench":{"frames":["g_bench"],"fps":1,"foot":[16,15],"grip":null},"g_feeder":{"frames":["g_feeder_0","g_feeder_1"],"fps":1,"foot":[7,32],"grip":null},"g_shelf":{"frames":["g_shelf_0","g_shelf_1"],"fps":1,"foot":[9,30],"grip":null},"g_tire":{"frames":["g_tire"],"fps":1,"foot":[8,15],"grip":[8,2]},"g_lights":{"frames":["g_lights_0","g_lights_1"],"fps":1,"foot":[31,1],"grip":null},"scoop":{"frames":["scoop"],"fps":1,"foot":[3,5],"grip":[1,3]},"book":{"frames":["book"],"fps":1,"foot":[3,6],"grip":[1,4]},"fork":{"frames":["fork"],"fps":1,"foot":[2,8],"grip":[2,6]},"fork_tilt":{"frames":["fork_tilt"],"fps":1,"foot":[2,8],"grip":null},"fork_box":{"frames":["fork_box"],"fps":1,"foot":[4,8],"grip":[3,6]},"w_mailbox":{"frames":["w_mailbox_0","w_mailbox_1","w_mailbox_2","w_mailbox_3"],"fps":1,"foot":[11,28],"grip":null},"foil_roll":{"frames":["foil_roll"],"fps":1,"foot":[6,7],"grip":[3,5]},"bow":{"frames":["bow"],"fps":1,"foot":[5,6],"grip":[3,4]},"clipboard":{"frames":["clipboard_0","clipboard_1","clipboard_2","clipboard_3"],"fps":1,"foot":[5,11],"grip":[2,8]},"pen":{"frames":["pen"],"fps":1,"foot":[1,5],"grip":[1,5]},"picket":{"frames":["picket_0","picket_1","picket_2","picket_3"],"fps":1,"foot":[9,27],"grip":[9,22]},"picket_down":{"frames":["picket_down_0","picket_down_1","picket_down_2"],"fps":1,"foot":[14,8],"grip":null},"cupboard":{"frames":["cupboard_0","cupboard_1","cupboard_2"],"fps":1,"foot":[8,17],"grip":null},"butter_knife":{"frames":["butter_knife"],"fps":1,"foot":[4,3],"grip":[6,2]},"old_shoe":{"frames":["old_shoe"],"fps":1,"foot":[5,7],"grip":[2,3]},"hit":{"frames":["hit"],"fps":1,"foot":[4,3],"grip":null}}}}},"image":"w4.png","stage":{"frames":{"tree_spring":[1,1,36,48],"bush_spring":[86,151,20,13],"flowerbed_spring":[88,181,26,9],"tree_summer":[38,1,36,48],"bush_summer":[107,151,20,13],"flowerbed_summer":[115,181,26,9],"tree_fall":[75,1,36,48],"bush_fall":[128,151,20,13],"flowerbed_fall":[142,181,26,9],"tree_winter":[112,1,36,48],"bush_winter":[149,151,20,13],"flowerbed_winter":[169,181,26,9],"lamp":[149,1,7,39],"lamp_on":[157,1,7,39],"bench":[217,168,26,10],"mailbox":[187,151,10,13],"hydrant":[36,191,7,9],"fence_white":[112,112,16,19],"fence_wood":[129,112,16,19],"chimney":[146,83,16,24],"vent":[196,181,10,9]},"foot":{"tree_spring":[18,47],"bush_spring":[10,12],"flowerbed_spring":[13,8],"tree_summer":[18,47],"bush_summer":[10,12],"flowerbed_summer":[13,8],"tree_fall":[18,47],"bush_fall":[10,12],"flowerbed_fall":[13,8],"tree_winter":[18,47],"bush_winter":[10,12],"flowerbed_winter":[13,8],"lamp":[3,38],"lamp_on":[3,38],"bench":[13,9],"mailbox":[5,12],"hydrant":[3,8],"fence_white":[8,18],"fence_wood":[8,18],"chimney":[8,23],"vent":[5,8]}}};
