// What the five things you can buy for The BrAss pHole do in the picture: the bigger blender, the fog machine, the light-up dance floor, the DJ booth and
// the second stage. The buying and the money are ups.js and own.js; nothing in here makes or costs a dollar. The first half is what happens (club.js calls
// it, only once something's been bought), the second half draws it (clubview.js). With nothing bought none of it runs, so the night is the same as it was.
// Always: it's a dance club, the drinks are lemonade and smoothies, everybody's a grown-up and in full costume, and nobody but the dancers is ever on a
// stage. The dance floor is on the ground in front of it, and that one's for everybody.
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLOOR = ['dance_1', 'dance_2', 'dance_3', 'dance_4', 'dance_5', 'dance_6'], POLE = 248, UP = 10, DOWN = 53;
const WHO = { blender: 'harvey', fog: 'norris', floor: 'irene', dj: 'norris', stage: 'raven' };      // who mentions it, once, after it goes in
const OLD = { floor: /dance floor, no|you can't dance in here/i };                                    // things people say that stop being true
// what each of them does down there: [move (club.json), how many beats, 'pole' = on the pole and not beside it]
export const TWO = {
  celestia: [['spin', 8, 'pole'], ['hips', 4], ['whip', 4], ['vee', 4]], raven: [['spin', 8, 'pole'], ['whirl', 4], ['snap', 2], ['snap_wink', 2], ['vee', 4]], sunshine: [['spin', 8, 'pole'], ['wave', 4, 'pole'], ['kicks', 4], ['vee', 4]],
  mercedes: [['hips', 4], ['kicks_right', 4], ['twirl', 8], ['vee', 4]], diamond: [['fans_open', 2], ['fans_flutter', 6], ['fans_close', 1], ['hips', 4], ['vee', 4]], gary: [['look', 5], ['wave', 6, 'pole'], ['look', 2]]
};

// ---------------------------------------------------------------- what happens
const st = S => S.cu || (S.cu = { danceT: S.rnd(4, 8), stageT: S.rnd(8, 14), fogT: S.rnd(18, 28), fogX: 0, fogOn: 0, reqT: S.rnd(10, 18), num: 0, batch: 0, blendT: 0, blendW: S.rnd(14, 24), sayT: 6, two: null });
const use = (S, k) => { const n = S.count.used = S.count.used || {}; n[k] = (n[k] || 0) + 1; };
// somebody from around town mentions it. (uptalk.js decides whether, and it only knows people by "town")
const chat = (S, k, c) => { if (!S.chat || !c || !c.pat || S.scene) return; const t = c.town; c.town = true; if (S.chat.used(k, c)) S.sceneT = Math.max(S.sceneT, 5); c.town = t; };
const going = S => !S.day && !S.shut && S.ph !== 'closing' && S.ph !== 'shut';
const free = (S, c) => c.seat2 && !c.seat2.stool && c.do && c.do.do === 'watch' && !c.out && !c.by && !c.bubble && !c.sign && c.leaveT == null && !c.wave;
export const stale = (S, l) => Object.keys(OLD).some(k => S.ups.has(k) && OLD[k].test(l.raw));
// out of their chair and over to a place, for something ('dance', 'ask', 'lost'). They keep the chair
function up(S, c, what, spot) {
  if (!S.isFree(spot, c) || !S.take(c, spot)) return false; const s = S.seat(c.seatId); c.do = { do: what }; c.doT = 0; c.at1 = 0; c.sip = 0; c.stage = null; c.cheer = c.clapT = 0; if (c.id === 'ruben') c.carry = 'glass';      // (Ruben takes his lemonade)
  S.hopTo(c, s.from[0], s.from[1], () => { c.seat2 = null; if (!S.go(c, spot)) back(S, c); }); return true;
}
function back(S, c) { c.carry = null; c.do = { do: 'watch' }; c.sipT = S.rnd(2, 6); S.sitAt(c, S.seat(c.seatId)); }
// somebody who's up. true: that's what they're busy with
export function patron(S, c, d, dt) {
  if (d === 'dance') {
    if (FLOOR.includes(c.spot)) { if (!c.at1) use(S, 'floor'); if ((c.at1 += dt) > c.danceN) { chat(S, 'floor', c); back(S, c); } } else back(S, c); return true;
  }
  if (d === 'ask') {      // a card with a song on it, up to Norris. He reads it. He puts it with the others
    if (c.spot !== 'dj_ask') { back(S, c); return true; } const N = S.who('norris'), a = c.at1, b = c.at1 += dt, at = t => a < t && b >= t; c.dir = 'up'; if (!N || N.leaving) { back(S, c); return true; }
    if (at(.6)) S.air.push({ k: 'card', x0: c.x + 4, y0: c.y - 16, x1: 437, y1: 56, t: 0, secs: .6, f: 0 }); if (at(1.2)) { N.req = 3; use(S, 'dj'); S.hear('paper_rustle', 437, 56); } if (at(4.2)) { S.air.push({ k: 'card', x0: 433, y0: 55, x1: 449, y1: 66, t: 0, secs: .5, f: 1 }); st(S).num++; }
    if (at(4.5)) chat(S, 'dj', c); if (b > 5.2) back(S, c); return true;
  }
  if (d === 'lost') {     // came out of the fog on the wrong side of the room, up the steps, next to Norris
    if (c.spot !== 'booth_2') { back(S, c); return true; } const N = S.who('norris'), a = c.at1, b = c.at1 += dt, at = t => a < t && b >= t;
    c.dir = b < 1.6 ? 'right' : b < 3 ? 'down' : 'left'; if (at(.1)) { c.emote = { k: 'dots', t: 3 }; use(S, 'fog'); } if (at(2.2) && N && !N.leaving) { N.side = 4; if (S.chat && !S.scene && S.chat.say(N, 'lost_fog')) S.sceneT = Math.max(S.sceneT, 5); }
    if (b > 5.5) { chat(S, 'fog', c); back(S, c); } return true;
  }
  return false;
}
// Harvey and the blender. True: he's busy with it. One go makes smoothies for the next few people
export function blend(S, H) {
  const q = st(S); if (!S.ups.has('blender') || !going(S)) return false; const ask = S.cust.some(c => c.seat2 && c.ask != null && !c.out && c.id !== 'ruben'); if (q.batch > 0 || !ask && q.blendW > 0) return false;
  if (H.spot !== 'blend') { S.go(H, 'blend'); return true; } H.job = { blend: true }; H.busy = 3.2; H.doing = 'blend'; H.t = 0; H.splat = 0; q.blendT = 3; q.batch = 4; q.blendW = S.rnd(25, 40); use(S, 'blender'); return true;
}
export function poured(S, c) { const q = st(S); if (!S.ups.has('blender') || q.batch <= 0 || c.id === 'ruben') return; q.batch--; c.smooth = true; chat(S, 'blender', c); }

export function step(S, dt) {
  const q = st(S), U = S.ups, N = S.who('norris'), H = S.who('harvey'); if (S.day || S.shut) { q.fogOn = q.fogX = q.blendT = 0; return; }
  if (N) { if (N.req > 0) N.req -= dt; if (N.side > 0) N.side -= dt; } q.blendW -= dt; if (q.blendT > 0 && (q.blendT -= dt) <= 0 && H) H.splat = 14; if (H && H.splat > 0) H.splat -= dt * (H.doing === 'wipe' ? 6 : 1);
  if (q.two) two(S, q, dt); const seated = S.seated().filter(c => free(S, c));
  // too much fog. Now and then on its own, and always when it's meant to
  if (U.has('fog')) {
    const max = S.fogMax == null || S.fogMax >= 4 ? 1 : S.fogMax >= 3 ? .85 : .65; if (going(S)) { if (S.fogTo >= 1.4 && S.fogTo > (q.was || 0) && S.act && S.act.on) { q.fogOn = Math.max(q.fogOn, 9); q.lost = false; } if ((q.fogT -= dt) <= 0) { q.fogT = S.rnd(55, 85); q.fogOn = 9; q.lost = false; S.hear('steam', 407, 84); if (!S.scene) S.line('regulars', 'fog_on'); } } q.was = S.fogTo;
    if (going(S) && q.fogOn > 0 && S.cust.some(c => c.do && c.do.do === 'lost' && !c.out && c.at1 < 3)) q.fogOn = Math.max(q.fogOn, 1);      // (it doesn't clear till they've found out where they are)
    q.fogOn = Math.max(0, q.fogOn - dt); q.fogX = q.fogOn > 0 ? Math.min(max, q.fogX + dt * .5) : Math.max(0, q.fogX - dt * .22);
    if (going(S) && q.fogOn > 0 && q.fogX > .55 && !q.lost && S.isFree('booth_2')) { const L = seated.filter(c => c.pat || c.tenant); if (L.length) { q.lost = true; up(S, S.pick(L), 'lost', 'booth_2'); } }
  }
  if (!going(S)) return;
  // up for a dance. Never more than half the room, or there's nobody left to clap
  if (U.has('floor') && (q.danceT -= dt) <= 0) {
    q.danceT = S.rnd(2.5, 6); const on = S.cust.filter(c => c.do && c.do.do === 'dance' && !c.out).length, open = FLOOR.filter(f => S.isFree(f));
    if (on < Math.min(6, 1 + Math.floor(S.seated().length / 2)) && open.length && seated.length) { const c = S.pick(seated), pal = { thelma: 'dolores', dolores: 'thelma' }[c.id], p2 = pal && seated.find(x => x.id === pal), f = S.pick(open); c.danceN = S.rnd(9, 17); up(S, c, 'dance', f); if (p2) { const g = open.filter(x => x !== f).sort((a, b) => Math.abs(S.at(a)[0] - S.at(f)[0]) - Math.abs(S.at(b)[0] - S.at(f)[0]))[0]; if (g) { p2.danceN = c.danceN; up(S, p2, 'dance', g); } } }
  }
  if (U.has('dj') && (q.reqT -= dt) <= 0) { q.reqT = 3; const L = seated.filter(c => c.do.do === 'watch' && (c.pat || c.tenant || c.id === 'eugene')); if (L.length && S.isFree('dj_ask')) { q.reqT = S.rnd(20, 36); up(S, S.pick(L), 'ask', 'dj_ask'); } }
  if (U.has('stage') && !q.two && (q.stageT -= dt) <= 0) begin(S, q);
  // the ones who work there, once each, not long after it goes in
  if (S.chat && S.chat.on && !S.scene && (q.sayT -= dt) <= 0) {
    q.sayT = 1; const B = (S.chat.o.own() || {}).ups || {}, d = S.chat.o.day();
    for (const k of Object.keys(B)) { const g = 'new_' + k, w = WHO[k]; if (!w || !U.has(k) || d - B[k] > 14 || S.chat.told(g) || !S.canTalk(w, w === 'raven' ? 'dress' : w)) continue; if (S.chat.say(S.who(w), g, { one: g })) { if (w === 'raven') S.who(w).dir = 'down'; S.sceneT = Math.max(S.sceneT, 6); q.sayT = 25; return; } }
    const L = Object.keys(B).length && !S.chat.told('new_seen') ? seated.filter(c => c.pat && !c.bubble) : []; if (L.length) { const c = S.pick(L); c.town = true; if (S.chat.say(c, 'new_seen', { one: 'new_seen' })) { S.sceneT = Math.max(S.sceneT, 6); q.sayT = 25; } delete c.town; }
  }
}
// ---- the second stage: whoever's got nothing on for a while comes down the pole through the ceiling, does a bit, and climbs back up.
// And sometimes it's Gary, with his mug. He was looking for the microwave
function begin(S, q) {
  const soon = [S.next1 && S.next1.id, S.prog[S.k + 1], S.k + 1 >= S.prog.length ? S.prog[0] : null], ok = p => p && p.st === 'stand' && p.y < 14 && !p.leaving && !p.bubble && p.spot === S.B.home[p.id], L = S.staff.filter(p => TWO[p.id] && p.id !== 'gary' && ok(p) && !soon.includes(p.id) && !(p.id === 'raven' && S.cape)), g = S.staff.find(p => p.id === 'gary');
  const gary = ok(g) && !S.gary && !q.gary && S.r() < .6; if (!L.length && !gary || S.scene) { q.stageT = 2; return; } const M = L.filter(p => p.id !== q.last), p = gary ? g : S.pick(M.length ? M : L);
  if (gary) { q.gary = true; g.set = 'gary'; g.lk = null; } q.last = p.id; q.stageT = 99; q.two = { p, i: -2, t: 0 }; S.drop(p); const [x, y] = [POLE + 6, UP]; if (!S.walk(p, x, y, () => { p.st = 'two'; q.two.i = -1; q.two.t = 0; Object.assign(p, { x: POLE, y: UP + 1, on: 'pole', show: null }); slide(S, p); })) end(S, q);
}
function slide(S, p) { p.show = ['celestia', 'raven', 'sunshine'].includes(p.id) ? { name: 'swing', t: 0, secs: 1.2, how: 'loop', x: POLE } : null; use(S, 'stage'); }
function end(S, q) { const p = q.two.p; q.two = null; q.stageT = S.rnd(16, 28); p.st = 'stand'; p.on = null; p.show = null; p.y = UP; S.go(p, S.B.home[p.id], () => { p.dir = 'up'; }); }
function two(S, q, dt) {
  const w = q.two, p = w.p, L = TWO[p.id]; if (w.i === -2) return; w.t += dt; if (p.show) p.show.t = w.t;
  if (w.i === -1) { const u = Math.min(1, w.t / 1.2); p.y = UP + 1 + (DOWN - UP - 1) * u * u; if (u < 1) return; p.y = DOWN; if (p.id === 'gary') { S.applause(1.2, 'gary'); } }
  else if (w.i < L.length && w.t < L[w.i][1] * S.B.beat) return;
  else if (w.i === L.length) { p.y = Math.max(UP, DOWN - (DOWN - UP) * w.t / 2.6); if (p.y <= UP) end(S, q); return; }
  w.i++; w.t = 0; const n = L[w.i];
  if (!n) { p.show = null; p.x = POLE; return; }      // and back up
  p.x = n[2] ? POLE : POLE - 13; p.dir = 'down'; p.show = n[0] === 'look' ? null : { name: n[0], t: 0, secs: n[1] * S.B.beat, how: 'loop', x: POLE };
  if (n[0] === 'fans_open' || n[0] === 'fans_close' || n[0] === 'snap' || n[0] === 'snap_wink' || n[0] === 'vee') p.show.how = '';
  if (n[0] === 'vee' || p.id === 'gary' && n[0] === 'wave') {      // the tables right underneath
    const near = S.seated().filter(c => !c.seat2.stool); for (const c of near) if (S.r() < .7) { c.clapT = 2.4; if (S.r() < .5) c.cheer = p.id === 'gary' ? 3 : 2; } S.hear('clap', 236, 80); if (near.length) { chat(S, 'stage', S.pick(near)); for (let i = 0; i < 3; i++) { const c = S.pick(near); S.air.push({ k: 'one', x0: c.x + 5, y0: c.y - 14, x1: 226 + S.rnd(20), y1: DOWN, t: -i * .3, secs: 1.1, f: i % 2 }); } }
  }
}

// ---------------------------------------------------------------- the picture. V: the view (clubview.js)
const T = V => still() ? 0 : V.t, cyc = (V, n, f, s) => n + Math.floor(T(V) * s) % f, half = S => Math.floor(((S.beat0 || 0) + (S.off || 0)) * 2), has = (V, k) => V.sim.ups.has(k);
// on the beat: which way they're moving at the moment. [frame, seconds, how high, how far over]
function steps(S, p) {
  if (still()) return ['cheer_0', 0, 0, 0]; const h = half(S), b = h >> 1, big = S.act && S.act.on && ['wow', 'nuts'].includes(S.act.cue), m = big ? 0 : (Math.floor(b / 8) + p.key) % 4, i = (h + p.key) % 4, on = h % 2 ? 0 : 1;
  if (m === 0) return ['cheer_' + (b + p.key) % 2, 0, on * 2, 0]; if (m === 1) return [['idle_left_0', 'walk_left_1', 'idle_right_0', 'walk_right_1'][i], 0, on, [-1, -3, 1, 3][i]]; if (m === 2) return [['idle_0', 'idle_left_0', 'walk_up_0', 'idle_right_0'][i], 0, on, 0]; return ['walk_down_' + i, 0, on * 2, [0, 1, 0, -1][i]];
}
const dancing = p => p.do && p.do.do === 'dance' && p.st === 'stand' && !p.seat2 && !p.out;
export function pose(V, p) {
  const S = V.sim; if (dancing(p)) return steps(S, p); if (p.st === 'two') return p.show ? null : S.cu.two && S.cu.two.i < 0 ? ['idle_0', 0] : p.on === 'pole' && S.cu.two && S.cu.two.i >= TWO[p.id].length ? ['walk_up', p.t] : [['idle_left_0', 'idle_0', 'idle_right_0', 'idle_0'][Math.floor(p.t * 1.6) % 4], 0];
  if (p.id === 'harvey' && p.doing === 'blend') return ['walk_up_0', 0, 0, shake(V)]; if (p.id === 'norris' && p.spot === 'dj') { if (p.side > 0) return p.bubble ? ['talk_right', p.t] : ['idle_right_0', 0]; if (p.req > 0 && !p.bubble) return ['card_left_0', 0]; }
  if (p.seat2 && p.seat2.stool && S.cu && S.cu.blendT > 0) { return p.cheer > 0 ? null : ['sit_stool_0', 0, 0, shake(V)]; }
  if (p.seat2 && !p.seat2.stool && has(V, 'dj') && S.act && S.act.on && !still() && !(p.cheer > 0) && !(p.clapT > 0) && !p.sip && p.key % 3 && half(S) % 2) return p.id === 'thelma' || p.id === 'dolores' || p.id === 'leroy' || p.id === 'eugene' ? null : ['sit_r_0', 0, -1];      // nodding along
  return null;
}
// a tenant of yours on the floor (doll parts). true: drawn
export function doll(V, p, k, x, y) {
  if (!dancing(p)) return false; const c = V.ctx, [, , dy, dx] = steps(V.sim, p), h = half(V.sim), s = V.shot(k, ['dance', 'wave', 'dance', 'jump'][(h >> 4) % 4], still() ? 0 : p.t); if (!s) return false;
  c.fillStyle = 'rgba(43,35,64,.26)'; c.beginPath(); c.ellipse(x, y + .5, 5.5, 2, 0, 0, 7); c.fill(); V.put(s, x + dx, y - dy); return true;
}
// a bit of smoothie on Harvey. The lid's a bit loose
export function wear(V, p, x, y) { if (p.id !== 'harvey' || !(p.splat > 0) || p.dir === 'up') return; const g = '#7fd04a', d = '#4f9a34'; V.R(x - 4, y - 13, 3, 2, g); V.R(x - 4, y - 11, 1, 1, d); V.R(x + 1, y - 5, 2, 2, g); if (p.splat > 6) { V.R(x + 2, y - 10, 2, 1, g); V.R(x + 3, y - 9, 1, 1, d); V.R(x - 1, y - 14, 2, 2, g); } }
export const shake = V => { const q = V.sim.cu; return q && q.blendT > 0 && !still() ? Math.floor(V.t * 16) % 2 : 0; };
export const kind = (V, k, s, c) => { if (!has(V, 'blender')) return k; if (c) s.sm = !!c.smooth; return s.sm ? 'smoothie' : k; };
export const by = (s, c) => s.by && s.by.do && ['dance', 'ask', 'lost'].includes(s.by.do.do) && !s.by.out && s.by.id !== 'ruben' ? s.by : c;      // up for a minute: their drink stays on the table
// what's on the wall and on the floor. Each says what it goes in place of
export function wall(V, n) {
  if (n === 'rules_sign') return has(V, 'stage'); if (n === 'back_counter' && has(V, 'blender')) { const q = V.sim.cu; V.piece(n); V.piece(q && q.blendT > 0 && !V.sim.day ? cyc(V, 'up_blender_', 3, 12) : 'up_blender_off'); return true; } return false;
}
export function room(V, add, skip, on) {
  const S = V.sim, one = n => V.piece(n), q = S.cu || {}, b = still() ? 0 : (S.beat0 || 0) % 4;
  if (has(V, 'floor')) add(60, () => one(on && S.ph !== 'shut' ? 'up_floor_' + b : 'up_floor_off'));
  if (has(V, 'fog')) { skip.add('fog'); add(95, () => one(S.fogTo > 0 || q.fogOn > 0 ? 'up_fogm_on' : 'up_fogm_off')); }
  if (has(V, 'dj')) { skip.add('dj_booth'); skip.add('dj_desk'); add(62, () => { one('up_speaker_1'); one('up_speaker_2'); one('up_number_' + (q.num || 0) % 4); one('up_booth_desk'); if (on) one('up_eq_' + (S.act && S.act.on ? [3, 1, 2, 0][half(S) % 4] : half(S) % 2)); }); add(80, () => one('up_booth')); }
  if (has(V, 'stage')) { add(50, () => one('up_stage2')); add(52, () => one('up_stage2_pole')); }
}
export function upstairs(V, addU) { if (has(V, 'stage')) { addU(1.5, () => V.piece('up_stage2_hole')); addU(11.05, () => V.piece('up_stage2_top')); } }
// in with the lights: under is what goes below the club's own fog, and over is the fog that comes with the new machine
export function under(V, on) { const S = V.sim; if (on && has(V, 'floor')) V.piece('up_floor_glow_' + (still() ? 0 : (S.beat0 || 0) % 4)); if (on && has(V, 'stage') && S.cu && S.cu.two && S.cu.two.i > -2) { const c = V.ctx, p = S.cu.two.p; V.piece('up_stage2_lamp'); if (p.y > 30) { c.globalAlpha = .7; V.person(p); c.globalAlpha = 1; } } }
export function over(V) { const S = V.sim, q = S.cu, c = V.ctx; if (!q || !(q.fogX > .02) || !has(V, 'fog')) return; const n = Math.floor(T(V) * 1.5) % 3; c.globalAlpha = Math.min(1, q.fogX); V.piece('up_fog_' + n); V.piece('up_fog_door_' + n); c.globalAlpha = 1; }
