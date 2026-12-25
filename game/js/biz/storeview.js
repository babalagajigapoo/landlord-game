// Draws Baek's Corner Mart from the side, with Mabel's pieces. store.js decides what happens; this only looks.
// The camera, the words and people made of doll parts come from the diner's view (view.js).
import { BizView } from './view.js';
import { INK } from '../pixel.js';

const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const WALL = ['mirror', 'bulletin', 'mug_shelf', 'aisle_sign_1', 'aisle_sign_2', 'staff_sign', 'first_dollar', 'headline', 'opening_photo', 'calendar', 'old_sign', 'clock'];
const UP = [['ledgers', 0], ['sill_plant', 0], ['spare_shelf', 0], ['desk', 1], ['kitchenette', 1], ['mug_boxes', 1], ['desk_chair', 2], ['cat_bowl', 3]];
const HOLD = { cold: 'bottle', v_drink: 'bottle', screws: 'screws' };                       // which of Mabel's "looking at it" pictures goes with what
const SHOWS = { umbrellas: 'spring', fans: 'summer', rakes: 'fall', ice_melt: 'winter' };   // the four things she drew on the stand at the end of the aisle

const STOP = new Set(['pour', 'pet', 'loaf', 'sugar', 'play']);      // an arm out: the slushies, the coffee, the cat, the claw
const CAT = { sleep: 2, stretch: 3, happy: 2, wash: 2 }, CLAW = [368, 68];

export class StoreView extends BizView {
  constructor(canvas, B, o = {}) { super(canvas, B, o); this.B = B; }
  // somebody's own pictures for shopping, in this sheet. null: they haven't got any (doll people)
  own(k, n) { const A = this.o.art; return k.set && this.has(k.set + '_reach_0') ? (A.anims[k.set + '_' + n] || this.has(k.set + '_' + n) ? k.set + '_' + n : null) : null; }
  sheet(n, t, once) { const A = this.o.art, q = A.anims[n]; if (!q) return this.has(n) ? A.frames[n] : null; const L = q.frames, i = Math.floor(Math.max(0, t) * q.fps); return A.frames[still() ? L[L.length - 1] : L[once ? Math.min(L.length - 1, i) : i % L.length]]; }
  // which of the pictures in her sheet fits what they're doing right now: [name, seconds, once]
  shopPose(p, k) {
    const f = p.dir;
    if (p.id === 'hyunwoo') {
      if (p.desk) return ['baek_sit', p.t]; if (p.act && p.act.do === 'mug') return ['baek_mug', p.t]; if (p.st !== 'stand' || p.bubble && !p.doing || f !== 'down') return null;
      if (p.doing === 'ring') return ['baek_ring', p.t % .95, true]; if (p.doing === 'change') return ['baek_change', p.t, true]; return null;
    }
    if (p.st === 'walk') { if (p.on === 'ladder' || f === 'up' || p.held) return null; const w = p.carry === 'bag' ? 'bag_' : p.basket ? 'basket_' : null; return w ? [k.set + '_' + w + f, p.t] : null; }
    if (STOP.has(p.stage)) return [k.set + '_reach', p.t % 2, true]; if (p.stage === 'kick') return [k.set + '_kick', p.t, true]; if (p.stage === 'coin') return [k.set + '_coin_0', 0];
    if (p.stage === 'reach') return p.cool != null ? [k.set + (p.holding ? '_hold_bottle' : '_cooler_0'), 0] : p.holding ? [k.set + '_hold_' + (HOLD[p.holding] || 'box'), 0] : [k.set + '_reach', p.t, true];
    if (p.pays) return [k.set + (p.pays === 'coins' ? '_coins' : '_pay'), p.t, p.pays !== 'coins']; if (p.stage === 'take') return [k.set + '_hold_' + (p.vend === 'drink machine' ? 'bottle' : 'box'), 0];
    if (f === 'down' && !p.bubble) return p.carry === 'bag' ? [k.set + '_bag_down_0', 0] : p.basket ? [k.set + '_basket_down_0', 0] : null; return null;
  }
  person(p) { const f = p.act && p.act.do === 'freeze' && !still() ? Math.floor(p.t * 16) % 2 : 0; if (f) p.x++; this.body(p); if (f) p.x--; if (p.cup || p.dog > 0 || p.loaf) this.little(p); }
  // a slushie, a coffee, a hot dog, or a warm loaf of bread, in the hand that hasn't got the bag
  little(p) {
    const x = Math.round(p.x), y = Math.round(p.y), s = p.dir === 'left' ? -1 : 1, R = this.R.bind(this), up = p.dir === 'up', sip = !still() && p.sipped && Math.floor(p.t / 1.6) % 3 === 0 ? 3 : 0;
    if (p.act && p.act.do === 'freeze') { R(x - 4, y - 24, 1, 2, '#7ec8ff'); R(x, y - 26, 1, 3, '#7ec8ff'); R(x + 4, y - 24, 1, 2, '#7ec8ff'); }
    if (p.stage === 'sugar') { for (let i = 0; i < 4; i++) R(105 + i % 2, 55 + Math.floor((this.t * 14 + i * 3) % 7), 1, 1, '#fff'); if (this.has('cup_coffee')) this.low('cup_coffee', 105, 67); return; } if (p.stage === 'pour' || up) return;
    if (p.cup && this.has('cup_' + p.cup)) this.low('cup_' + p.cup, x - 7 * s, y - 4 - sip); else if (p.dog > 0 && this.has('hotdog')) { const a = this.o.art.frames.hotdog, w = Math.max(3, Math.min(a[2], Math.round(a[2] * p.dog / 22))); this.ctx.drawImage(this.o.art.img, a[0], a[1], w, a[3], x - 7 * s - 4, y - 11, w, a[3]); } else if (p.loaf && !p.carry && !p.basket && this.has('loaf')) this.low('loaf', x - 7 * s, y - 5);
  }
  body(p) {
    const k = p.lk || (p.lk = this.o.looks(p)) || {}, c = this.ctx, x = Math.round(p.x), y = Math.round(p.y), q = this.shopPose(p, k), r = q && (p.id === 'hyunwoo' || k.set && this.has(k.set + '_reach_0')) ? this.sheet(...q) : null;
    if (r) { if (!p.desk) { c.fillStyle = 'rgba(43,35,64,.26)'; c.beginPath(); c.ellipse(x, y + .5, 5.5, 2, 0, 0, 7); c.fill(); } return this.put([this.o.art.img, r[0], r[1], r[2], r[3], false, r[2] / 2], x, y); }
    const up = p.dir === 'up', side = p.dir === 'left' ? -1 : 1, busy = p.stage === 'reach' || STOP.has(p.stage) || p.stage === 'coin' || p.stage === 'take' || p.pays;
    const bag = p.carry === 'bag', mop = p.carry === 'mop'; if (up && p.basket && !busy) this.basket(x + 7, y - 3); if (mop) p.carry = null; super.person(p); if (mop) { p.carry = 'mop'; this.mop(p, x, y); }
    if (p.worker && p.id !== 'hyunwoo' && !p.you) this.apron(p, x, y);
    if (p.basket && !busy && !bag && !up) this.basket(x + (p.dir === 'down' ? 7 : 6 * side), y - 3);
    if (busy) this.arm(p, k, x, y);
  }
  basket(x, y) { const R = this.R.bind(this); R(x - 3, y - 3, 7, 5, INK); R(x - 2, y - 2, 5, 3, '#d83a3a'); R(x - 2, y, 5, 1, '#a82a34'); R(x - 2, y - 5, 1, 2, INK); R(x + 2, y - 5, 1, 2, INK); R(x - 1, y - 6, 3, 1, INK); }
  mop(p, x, y) { const s = p.dir === 'left' ? -1 : 1, R = this.R.bind(this), w = p.doing === 'mop' && !still() ? Math.round(Math.sin(p.t * 8) * 3) : 0, X = x + s * 7 + w; for (let i = 0; i < 13; i++) R(Math.round(x + s * 4 + (X - x - s * 4) * i / 12), y - 13 + i, 1, 1, '#b8733c'); R(X - 3, y, 7, 2, INK); R(X - 2, y - 1, 5, 2, '#f2efe6'); }
  // the store's apron: green, like the counter
  apron(p, x, y) { const R = this.R.bind(this), G = '#3aa35a', D = '#2a7a44'; if (p.st === 'hop' || p.on === 'ladder') return; if (p.dir === 'up') return void R(x - 4, y - 7, 8, 1, D); if (p.dir === 'down') { R(x - 3, y - 8, 6, 5, G); R(x - 3, y - 4, 6, 1, D); return; } const s = p.dir === 'left' ? -1 : 1; R(s > 0 ? x : x - 3, y - 8, 3, 5, G); R(s > 0 ? x : x - 3, y - 4, 3, 1, D); }
  // doll people have no pictures for reaching: an arm in their own color, and what they've got
  arm(p, k, x, y) {
    const [sk] = this.colours(k), R = this.R.bind(this), s = p.dir === 'left' ? -1 : 1, c = `rgb(${sk.join()})`, up = STOP.has(p.stage) || p.stage === 'reach' && p.took == null && p.cool == null, X = x + s * 5;
    if (up) { const l = still() ? 0 : Math.round(Math.sin(p.t * 5)); R(X - 1, y - 18 + l, 4, 9 - l, INK); R(X, y - 17 + l, 2, 8 - l, c); return; } R(X - 1, y - 10, 5, 4, INK); R(X, y - 9, 3, 2, c);
    if (p.holding && this.icon(p.holding, X + 5 * s - (s < 0 ? 4 : 2), y - 9)) return; if (p.stage === 'coin' || p.pays) { R(X + 3 * s - 1, y - 13, 4, 4, INK); R(X + 3 * s, y - 12, 2, 2, p.pays === 'pay' ? '#8ac45a' : '#ffd23c'); }
  }
  // a small picture of a thing, its bottom-middle at x, y
  icon(d, x, y) { const g = this.B.goods[d] || (this.B.things || {})[d] || {}, n = 'icon_' + (g.icon || d); if (!this.has(n)) return false; this.low(n, x, y); return true; }

  // ---- the whole picture
  draw() {
    const v = this.v, ctx = this.ctx = v.ctx, S = this.sim, B = this.B, P = this.pic, env = this.o.env ? this.o.env() : { hour: 12, time: 'day', season: 'spring' }, R = this.R.bind(this); if (!S || v.W < 2 || !this.o.art) return;
    v.screen(); ctx.fillStyle = '#5e647c'; ctx.fillRect(0, 0, v.c.width, v.c.height); v.apply(); ctx.translate(-P.x, -P.y); this.bg(env);
    const shut = !!S.shut, dim = env.time === 'evening' || env.time === 'night', sea = env.season, all = [...S.staff, ...S.cust], home = S.staff.find(w => w.desk), bed = shut && !home, one = n => { if (this.has(n)) this.piece(n); }, st = d => S.level(d), sn = n => this.has(n + '_' + sea) ? n + '_' + sea : n + '_fall';
    one(sn(dim ? 'sign_on' : 'sign_off'));
    // on the walls
    for (const n of WALL) one(n); one(sn('hanging')); if (!home) one('blue_mug'); for (let i = 1; i < 6; i++) one(`tube_${i}_${shut ? 'off' : 'on'}`);
    { const h = env.hour % 12, hand = (a, l) => { for (let i = 0; i <= l; i++) R(Math.round(204 + Math.sin(a) * i), Math.round(-26 - Math.cos(a) * i), 1, 1, INK); }; hand(h / 12 * 6.283, 2); hand((h % 1) * 6.283, 3); }
    // against the back wall
    const door = S.cust.find(c => c.cool != null && c.stage === 'reach'), cn = 'cooler_' + st('cold'); one('wall_1_' + st('food')); one('wall_2_' + st('screws')); one(door && this.has(cn + '_open' + door.cool) ? cn + '_open' + door.cool : cn); one('stock_full'); one('home_shelf'); const got = k => S.ups.has(k); if (!got('slushie')) one('birdseed'); else { const c = S.cust.find(q => q.stage === 'pour' && q.do.k === 'slushie'); one('slush_sign'); one(c ? `slush_${c.cup}_${still() ? 0 : Math.floor(this.t * 5) % 2}` : 'slush_' + (still() || shut ? 0 : Math.floor(this.t * 3) % 4)); } if (got('coffee')) one(S.cust.some(q => q.stage === 'pour' && q.do.k === 'coffee') ? 'coffee_pour' : 'coffee_0'); one('magazine_rack'); one('cat_cushion');
    { const r = this.sheet('cat_orange_sleep', this.t / 2); if (r) ctx.drawImage(this.o.art.img, r[0], r[1], r[2], r[3], Math.round(277 - r[2] / 2), 26 - r[3] + 3, r[2], r[3]); } one('cat_sign'); one('stairs'); one(S.stripT > 0 ? 'strips_push' : 'strips_still');
    for (let i = 0; i < 3; i++) this.basket(84, 66 - i * 3);                     // the stack of baskets, just inside the door
    // upstairs, where he lives
    const U = [], high = p => p.y < 14 && !p.on; for (const [n, z] of UP) U.push([z, U.length, () => one(n)]); U.push([2, 90, () => { if (!home) one('recliner'); }], [1, 91, () => one(home && !bed ? 'tv_on' : 'tv_off')]); if (home) U.push([p2(home), 92, () => one('recliner')]);
    for (const p of all) if (high(p)) U.push([p.y + .2, 95, () => this.person(p)]); U.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(z => z[2]());
    // the room, back to front
    const Z = [], out = [], add = (z, f, o) => (o ? out : Z).push([z, Z.length + out.length, f]), bad = m => !S.works(m);
    add(80, () => one('counter')); add(80.1, () => { one(S.staff.some(w => w.doing === 'change') ? 'register_open' : 'register_shut'); if (got('roller')) return one(shut ? 'roller2_off' : 'roller2_' + (still() ? 0 : Math.floor(this.t * 1.5) % 2)); one(bad('hot dog roller') || shut ? 'roller_off' : 'roller_on'); if (bad('hot dog roller')) this.outOfOrder(124, 57); }); add(80.2, () => one('penny_tray'));
    if (S.belt.length) add(80.3, () => { const L = S.belt.slice(-1), c = S.queue[0]; for (const q of L) this.icon(q.d, 134, 66); if (S.belt.length > 1 || c && c.rung) { R(140, 58, 8, 9, INK); R(141, 59, 6, 7, '#d9a45c'); R(141, 59, 6, 1, '#f0c98a'); } });
    add(91, () => one('lottery')); add(91.1, () => got('coffee') && this.has('lottery_note') ? this.piece('lottery_note', 94, 80) : one('lottery_note')); add(87, () => { if (got('cat')) this.breadCat(S); one('gond_1_' + st('snacks')); one('gond_2_' + st('house')); }); add(87.1, () => this.stand(S.slots.endcap, sea)); add(89, () => this.table(S.slots.table)); add(95, () => one('freezer')); add(92, () => { one('hand_truck'); if (got('slushie') && this.has('birdseed')) this.piece('birdseed', 382, 69); }); add(97, () => one('mop_bucket'));
    for (const s of S.spills) add(s.y - 1.5, () => { const c = ['#8fd0f0', '#f0b060', '#e8e4f4'][s.k], g = k => R(s.x - k * 2, s.y - 1, k * 4, 3, c); if (s.by && S.staff.some(w => w.doing === 'mop' && w.task && w.task.spill === s)) return g(1.5); R(s.x - 6, s.y - 1, 12, 3, c); R(s.x - 4, s.y - 2, 8, 5, c); R(s.x - 3, s.y - 1, 3, 1, '#fff'); });
    for (const [m, n, d] of [['snack machine', 'vend_snack', 'v_snack'], ['drink machine', 'vend_drink', 'v_drink']]) add(70, () => { const b = n + '_' + st(d), j = n === 'vend_snack' && S.jamT > 0 && S.jamT < 1.1 && Math.floor(S.jamT * 12) % 2; one(j ? b + '_kick' : dim && !bad(m) ? b + '_lit' : b); if (bad(m)) this.outOfOrder(n === 'vend_snack' ? 23 : 57, 42); const q = S.drop1; if (q && q.m === m && S.t - q.t < .6) { const i = Math.min(2, Math.floor((S.t - q.t) * 8)); if (n === 'vend_snack') one('vend_drop_' + i); } }, true);
    add(100, () => one(sn('ice_chest')), true); add(112, () => one(sn('name_board')), true);
    for (const p of all) if (!high(p)) add(p.on === 'ladder' ? 94 : p.on === 'door' ? Math.max(99, p.y) : p.y + .2, () => this.person(p), p.y > 99 || p.x < 74 || p.on === 'door');
    Z.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(z => z[2]());
    one(all.some(p => p.on === 'door') ? 'door_open' : 'door_closed'); one(S.open ? 'door_sign_open' : 'door_sign_closed'); one(S.bellT > 0 && !still() ? 'bell_' + (1 + Math.floor(S.bellT * 10) % 2) : 'bell_0'); if (bad('cooler')) this.outOfOrder(284, 38);
    if (got('claw')) this.grabber(S);      // lit from inside, so the night doesn't touch it (whoever's playing stands in front)
    this.bgHas = true; this.outside(env, () => out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(z => z[2]()));
    for (const f of S.fx) this.puff(f);
    this.lamps(env, shut, !!home, dim); this.sky(env); for (const p of all) this.emote(p); this.words(ctx, v, all); if (this.over) this.over(ctx, v);
  }
  // asleep on the bread. She gets up for a scratch or a stretch, and goes back to sleep. Somebody eases a loaf out from under her now and then
  breadCat(S) {
    if (!this.has('bread_4')) return; this.piece(S.loafT > 0 && S.loafT < 6.5 ? 'bread_3' : 'bread_4'); const a = S.cat ? S.cat.a : 'sleep', f = still() ? 0 : Math.floor(this.t * (a === 'sleep' ? .7 : 3)) % CAT[a], n = `bread_cat_${a}_${f}`, r = this.o.art.frames[n]; if (r) this.piece(n, 177, 57 - r[3] + 1);
    if (S.loafT > 6.5 && this.has('loaf')) this.piece('loaf', 174 - Math.round((9 - S.loafT) * 2), 57);
  }
  // the claw machine: over, down, it's got one, up... and it lets go
  grabber(S) {
    if (!this.has('grab_back')) return; const [X, Y] = CLAW, R = this.R.bind(this), g = S.grab, t = g ? g.t : 0, to = 6 + (g ? g.x : 4), e = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), x = g ? Math.round(X + 11 + (to - 7) * (e(0, 1.4) - e(4.4, 5.2))) : X + 11, d = Math.round(7 * (e(1.5, 2.5) - e(3, 4))), shut = g && t > 2.6 && t < 3.7;
    this.piece('grab_back'); R(x, Y + 9, 1, 2 + d, INK); R(x - 2, Y + 11 + d, 5, 1, '#5a566e'); R(x - (shut ? 1 : 2), Y + 12 + d, 1, 2, '#5a566e'); R(x + (shut ? 1 : 2), Y + 12 + d, 1, 2, '#5a566e');
    if (g && t > 2.6 && t < 4.1) this.piece('grab_toy_' + g.toy, x - 1, t < 3.7 ? Y + 13 + d : Math.min(Y + 20, Math.round(Y + 14 + (t - 3.7) * 24))); this.piece('grab_front');
  }
  // the stand at the end of the aisle: Mabel's four, or an empty one filled with whatever you put there
  stand(q, sea) {
    const k = q && q.k, s = k && SHOWS[k], R = this.R.bind(this); if (s && q.n > 0) return this.piece('endcap_' + s);
    const n = 'endcap_' + sea; if (this.has(n)) this.piece(n); R(258, 62, 10, 5, '#ffd23f'); R(258, 66, 10, 1, '#e8a72c'); R(260, 64, 6, 1, INK); R(258, 69, 10, 16, '#aab0bc'); R(258, 69, 10, 1, '#8f96a4'); R(258, 77, 10, 1, '#d4d8e2'); if (!k || q.n <= 0) return; const N = Math.min(4, q.n); for (let i = 0; i < N; i++) this.icon(k, 260 + (i % 2) * 6, i < 2 ? 85 : 77);
  }
  // the folding table
  table(q) {
    const R = this.R.bind(this); R(296, 78, 22, 4, INK); R(297, 79, 20, 2, '#e8e4d8'); for (const x of [298, 314]) R(x, 82, 2, 7, INK); R(299, 85, 16, 1, '#8f96a4'); if (!q || !q.k || q.n <= 0) return; const N = Math.min(6, q.n); for (let i = 0; i < N; i++) this.icon(q.k, i < 3 ? 300 + i * 7 : 303 + (i - 3) * 6, i < 3 ? 80 : 75);
  }
  lamps(env, shut, home, dim) {
    const c = this.ctx, one = n => { if (this.has(n)) this.piece(n); }, N = 'rgba(16,18,60,.58)'; if (shut) { c.fillStyle = N; c.fillRect(76, 18, 328, 80); }
    one('glow_cooler'); if (dim && this.sim.ups.has('claw')) { const [X, Y] = CLAW; c.fillStyle = 'rgba(224,200,255,.13)'; c.fillRect(X - 6, Y + 38, 36, 8); c.fillRect(X - 2, Y + 46, 28, 3); } if (dim) { one('glow_vend_snack'); one('glow_vend_drink'); one('glow_sign'); }
    if (env.time !== 'night' && !shut) return; if (!shut) one('glow_tubes'); if (home) one('nook_lamp'); else if (env.time === 'night' || shut) one('upstairs_dark');
  }
  sky(env) {
    const sn = env.weather === 'snow', P = this.pic, c = this.ctx; if (!sn && env.weather !== 'rain') return; c.fillStyle = sn ? '#fff' : 'rgba(200,220,255,.7)';
    for (let i = 0; i < 110; i++) { const j = i * i * 7 + i * 53, x = P.x + (j * 1.7 + this.t * (sn ? 6 : 14)) % P.w, h = P.y + (j * 3.1 + i * 11 + this.t * (sn ? 16 : 150)) % P.h; if (h < -46 || h > 104 || (x < 72 && x > 11)) c.fillRect(Math.round(x), Math.round(h), 1, sn ? 1 : 4); }
  }
}
const p2 = p => p.y - .5;
