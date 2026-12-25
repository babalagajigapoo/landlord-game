// Draws the dance club from the side, with Mabel's pieces. club.js decides what happens; this only looks.
// Everything about the camera, the words and people made of doll parts comes from the diner's view (view.js).
import { BizView } from './view.js';
import { clubLook } from './clubwho.js';
import * as CU from './clubups.js';
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const T0 = t => t % .34 > .17;
const CANS = ['red', 'blue', 'green', 'pink', 'yellow', 'purple'];
const UPSTAIRS = [['prop_shelves', 1], ['spare_pole', 2], ['mannequin', 11], ['office_desk', 12], ['office_chair', 12.2], ['filing_cabinet', 11], ['office_calendar', 0], ['insurance_form', 0], ['mirror', 0], ['dress_counter', 3.5], ['costume_rack', 12], ['microwave', 11.5], ['signup_sheet', 0], ['hatch', 12.5]];
const ROOM = [['rope', 97], ['irene_stool', 84.5], ['jar', 77.5], ['stage_steps', 88], ['ladder', 61], ['dj_booth', 80], ['dj_desk', 62], ['dj_steps', 87], ['spotlight', 59], ['bicycle', 104], ['cart', 140], ['bar_counter', 84]];

// nobody in there or out front has a red cap on: a made-up one gets another color
const plain = k => { if (!k || !k.look) return k; const l = clubLook(k.look); return l === k.look ? k : { look: l }; };

export class ClubView extends BizView {
  constructor(canvas, B, o = {}) {
    const base = o.looks, A = o.art; super(canvas, B, Object.assign({}, o, { looks: p => p.set && A && A.anims[p.set + '_idle'] ? { set: p.set, own: true } : plain(base ? base(p) : null) }));
    this.flickT = 12 + Math.random() * 20; this.flick = 0;
  }
  // the sign: two to four frames with some letters out, then not again for a good while. Only at night
  update(dt) {
    if (this.sim) this.sim.song = this.o.song ? this.o.song() : null; super.update(dt); if (still() || !this.night) { this.flick = 0; return; }
    if (this.flick > 0) { this.flick -= dt; return; } if ((this.flickT -= dt) <= 0) { this.flick = (2 + Math.floor(Math.random() * 3)) / 6; this.flickT = 20 + Math.random() * 20; }
  }
  // the little paper umbrellas are yellow here. In pink they sat right in front of somebody's face at the bar and looked like a red cap
  piece(n, x, y) {
    if (!n.startsWith('glass_umbrella')) return super.piece(n, x, y); const U = this.umb || (this.umb = {}); let c = U[n];
    if (!c) { const A = this.o.art, r = A.frames[n]; c = U[n] = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(A.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); const m = q.getImageData(0, 0, r[2], r[3]), d = m.data; for (let i = 0; i < d.length; i += 4) if (d[i] === 255 && d[i + 1] === 120 && d[i + 2] === 150) { d[i + 1] = 214; d[i + 2] = 84; } q.putImageData(m, 0, 0); }
    this.ctx.drawImage(c, Math.round(x), Math.round(y));
  }
  // which frame: 'fit' = stretched over so many seconds, 'last' = hold the end, '' = once, anything else = round and round
  anim(n, t, how, secs) { const A = this.o.art, q = A.anims[n]; if (!q) return A.frames[n] ? n : n + '_0'; const L = q.frames, N = L.length, i = Math.floor(Math.max(0, t) * q.fps); return L[how === 'last' ? N - 1 : how === 'fit' ? Math.min(N - 1, Math.floor(t / secs * N)) : how === '' ? Math.min(N - 1, i) : still() ? 0 : i % N]; }
  // the bolder moves have a sheet of their own (Mabel's club_bold): 'new_' and the name there, because two of Gary's are called the same as old ones
  fr(n) { const A = super.fr(n), M = this.o.art && this.o.art.bold; return A || (M && M.frames[n] ? M : null); }
  // one of the moves in club.json. A frame there is kick_0; ~ in front = the other way round; = in front = one from the old sheet, which is drawn from the pole; @8 behind = eight pixels lower
  move(p, m) {
    const s = p.show, L = m.f, i = Math.floor(s.t / this.B.beat * m.per + 1e-6), q = /^(~?)(=?)(\w+?)(?:@(\d+))?$/.exec(L[s.how === 'loop' ? (still() ? 0 : i % L.length) : Math.min(L.length - 1, i)]), n = (q[2] ? '' : 'new_') + p.id + '_' + q[3], A = this.fr(n), r = A && A.frames[n]; if (!r) return false;
    if (s.on === 'case') { const k = this.fr('new_case_floor'), c = k && k.frames.new_case_floor; if (c) this.put([k.img, c[0], c[1], c[2], c[3], true, c[2]], Math.round(p.x) - 14, Math.round(p.y)); }
    this.put([A.img, r[0], r[1], r[2], r[3], !!q[1], 20 + (q[1] ? 1 : 0)], Math.round(q[2] ? s.x : p.x + (m.off || 0)), Math.round(p.y) + (+q[4] || 0)); return true;
  }
  // a few steps across the stage, a frame for every so many pixels, so the feet stay put
  strut(p, k) { const s = p.show, d = s.name.slice(5), i = Math.floor(s.t / this.B.beat * 4 + 1e-6) % 4, r = this.shot(k, 'walk_' + d, 0), n = k.set + '_walk_' + d + '_' + (still() ? 0 : i), f = this.o.art.frames[n]; if (f) this.put([this.o.art.img, f[0], f[1], f[2], f[3], false, f[2] / 2], Math.round(p.x), Math.round(p.y)); else if (r) this.put(r, Math.round(p.x), Math.round(p.y)); }
  if1(n, x, y) { if (this.has(n)) this.piece(n, x, y); }

  // ---- people
  clubPose(p) {
    if (this.sim.ups.size) { const u = CU.pose(this, p); if (u) return u; }
    const T = still() ? 0 : p.t, f = p.dir, side = f === 'left' || f === 'right', id = p.id;
    if (p.push > 0) return ['push_right', T]; if (p.mop) return ['mop_' + (f === 'left' ? 'left' : 'right'), T];
    if (p.st === 'walk') return p.on === 'ladder' ? ['walk_up', p.held ? 0 : T] : p.held ? ['idle', T] : ['walk_' + f, T];
    if (p.st === 'hop') return ['idle', 0, Math.sin(p.hopT * Math.PI) * 4];
    if (p.seat2) {
      if (p.seat2.stool) return [p.cheer > 0 ? 'cheer' : 'sit_stool_0', T]; if (p.sign) return ['sign_up', T]; if (p.cheer > 0) return ['cheer', p.nuts > 0 ? T * 2 : T]; if (p.clapT > 0) return ['clap', T]; if (p.sip && p.drink) return ['drink', T];
      if (id === 'thelma' || id === 'dolores') return ['knit', T]; if (id === 'eugene' && p.hinge) return ['hinge', T]; if (id === 'leroy') return ['sign_0', 0]; return ['sit_r_0', 0];
    }
    if (id === 'irene' && p.spot === 'door_staff') return [p.stop > 0 ? 'sit_stop_0' : 'sit_left_0', 0];
    if (id === 'norris' && p.spot === 'dj') return p.bubble ? ['card_' + (T % .4 < .2 ? 'talk_' : '') + 'left_0', 0] : [this.sim.ph === 'intro' ? 'card_left_0' : 'idle_left_0', 0];
    if (id === 'harvey' && p.doing) return [p.doing, p.doing === 'umbrella' ? Math.min(.6, p.t) : T];
    if (p.bubble) return [f === 'up' ? 'walk_up' : side ? 'talk_' + f : 'talk', f === 'up' ? 0 : T]; if (f === 'up') return ['walk_up', 0]; if (side) return ['idle_' + f + '_0', 0];
    return [T % 4.2 > 4.05 ? 'blink_0' : 'idle', T];
  }
  person(p) {
    const k = p.lk || (p.lk = this.o.looks(p)) || {}, x = Math.round(p.x), y = Math.round(p.y), c = this.ctx;
    if (p.hidden) return this.low(this.anim('diamond_plume', p.t), x, 46);
    if (p.show) {
      const m = (this.B.moves || {})[p.show.name]; if (/^walk_/.test(p.show.name)) return this.strut(p, k); if (!m) return this.if1(this.anim(p.show.name, p.show.t, p.show.how, p.show.secs), p.show.x - 20, 17);
      if (this.move(p, m)) return; const s = this.shot(k, 'idle', p.t); return void (s && this.put(s, x, y));      // (her sheet didn't load: they just stand there)
    }
    if (!k.own) return this.tenant(p, k, x, y);
    const [a, t, dy, dx] = this.clubPose(p); if (!p.seat2 && p.st !== 'hop' && !(p.id === 'irene' && p.spot === 'door_staff')) { c.fillStyle = 'rgba(43,35,64,.26)'; c.beginPath(); c.ellipse(x, y + .5, 5.5, 2, 0, 0, 7); c.fill(); }
    const A = this.o.art, n = k.set + '_' + a, s = this.shot(k, !A.anims[n] && !A.frames[n] && A.frames[n + '_0'] ? a + '_' + (T0(t) && A.frames[n + '_1'] ? 1 : 0) : a, t); if (s) this.put(s, x + (dx || 0), Math.round(y - (dy || 0))); if (p.splat > 0) CU.wear(this, p, x, y); if (p.carry === 'glass') this.low(p.smooth ? 'up_smoothie_full' : 'glass_umbrella_full', x + (p.dir === 'left' ? -6 : 6), y - 5);
  }
  // one of the player's own tenants: made of doll parts, or their own frames from the town's sheet
  tenant(p, k, x, y) {
    if (this.sim.ups.size && CU.doll(this, p, k, x, y)) return;
    if (p.seat2 && !p.seat2.stool && p.cheer > 0) { const s = this.shot(k, 'cheer', p.nuts > 0 ? p.t * 2 : p.t); if (s) return this.put(s, x, y); }
    const up = p.seat2 && p.clapT > 0 && !still() && p.t % .34 < .17 ? 1 : 0, q = p.carry; p.y -= up; p.carry = null; super.person(p); p.carry = q; p.y += up; if (q === 'glass') this.low(p.smooth ? 'up_smoothie_full' : 'glass_umbrella_full', x + (p.dir === 'left' ? -6 : 6), y - 5);
  }

  // ---- the whole picture
  draw() {
    const v = this.v, ctx = this.ctx = v.ctx, S = this.sim, B = this.B, P = B.points, A = this.o.art, env = this.o.env ? this.o.env() : { hour: 21, time: 'night', season: 'fall' }; if (!S || v.W < 2 || !A) return;
    v.screen(); ctx.fillStyle = '#5e647c'; ctx.fillRect(0, 0, v.c.width, v.c.height); v.apply(); ctx.translate(-this.pic.x, -this.pic.y);
    const T = still() ? 0 : this.t, on = !S.day && !S.shut, act = S.act && S.act.on ? S.act : null, gary = S.gary && S.gary.on ? S.gary : null, show = on && (!!act || !!gary || S.ph === 'coming' || S.ph === 'ready'), lit = on && S.ph !== 'closing', signOn = env.time !== 'day' && env.time !== 'morning' && !S.shut;
    this.night = env.time === 'night' && signOn; this.winter = env.season === 'winter'; this.bg(env); if (!this.bgHas) return;
    const UP = S.ups.size > 0, off = new Set(), back = S.doorT > 0, all = [...S.staff, ...S.cust], cols = gary ? CANS : act ? act.A.colours || [] : [];
    this.piece(signOn ? 'sign_on' : 'sign_off'); if (this.flick > 0 && this.night) this.piece('sign_name_flicker');
    for (const n of ['dress_code', 'rules_sign', 'bottle_shelf', 'patrons_plaque', 'curtain', 'high_window', 'truss', 'disco_ball']) if (!UP || !CU.wall(this, n)) this.piece(n);
    P.stage_lights.forEach(([x, y], i) => this.piece('can_' + CANS[i] + '_' + (show && cols.includes(CANS[i]) ? 'on' : 'off'), x - 3, y));
    for (const n of ['coat_rack', 'change_machine', 'back_counter', 'lemonade_' + (S.stat.drinks < 6 ? 'full' : S.stat.drinks < 14 ? 'half' : 'low'), 'back_door_' + (back ? 'open' : 'closed'), 'wall_hook']) if (!UP || !CU.wall(this, n)) this.piece(n);
    // upstairs
    const order = Z => Z.sort((a, b) => a[0] - b[0] || a[1] - b[1]), U = [], addU = (z, f) => U.push([z, U.length, f]), up = p => p.y < 14 && !p.on;
    for (const [n, z] of UPSTAIRS) addU(z, () => this.piece(n)); if (UP) CU.upstairs(this, addU);
    for (let i = 0; i < 6; i++) addU(11, () => this.piece('dress_chair', 301 + 18 * i, -1)); addU(11.1, () => this.piece('cushion', 302, 4)); for (const p of all) if (up(p)) addU(p.y + .2, () => this.person(p)); order(U).forEach(z => z[2]());
    // the room and the stage
    const Z = [], add = (z, f) => Z.push([z, Z.length, f]);
    if (UP) CU.room(this, add, off, on); for (const [n, z] of ROOM) if (!off.has(n)) add(z, () => this.piece(n)); if (!off.has('fog')) add(95, () => this.piece(S.fogTo > 0 ? 'fog_machine_on' : 'fog_machine_off'));
    for (const x of P.poles_x) add(68, () => this.piece('pole', x - 2, 21));
    add(68.1, () => this.piece(S.cape ? this.anim('fan_cape', on ? T : 0) : on ? this.anim('fan', T) : 'fan_still'));
    for (const s of B.seats) {
      if (s.stool) add(s.y - .1, () => this.piece('stool', s.x - 4, 82)); else add(s.y - .1, () => this.piece('chair_r', s.x - 7, s.y - 11));
      let c = s.by && s.by.seat2 === s ? s.by : null; if (UP) c = CU.by(s, c); const up1 = c && c.sip && c.drink && !s.stool, g = c ? (c.drink == null || up1 ? null : c.drink > 0 ? 'full' : 'empty') : s.glass ? 'empty' : null, k0 = c && c.regular || (s.x + s.y) % 3 < 1 ? 'lemonade' : 'umbrella', kind = UP ? CU.kind(this, k0, s, c) : k0;
      if (g && s.drink) add(s.stool ? 84.2 : P[s.table][1] + .35, () => this.low(kind === 'smoothie' ? 'up_smoothie_' + g : 'glass_' + kind + '_' + g, s.drink[0], s.drink[1] + 1 - (UP ? CU.shake(this) : 0)));
    }
    for (let n = 1; n <= 6; n++) { const [x, y] = P['table_' + n]; add(y + .3, () => this.piece('table', x - 6, y - 10)); add(y + .31, () => this.piece('table_lamp_' + (on ? 'on' : 'off'), x - 4, y - 16)); }
    for (const [x, y, f] of S.floorOnes) add(y - .5, () => this.piece('one_' + f, x - 2, y - 2)); if (S.mug) add(68.3, () => this.low('gary_mug_floor', S.mug[0], S.mug[1])); if (S.chair) add(S.chair[1] - .1, () => this.piece('chair_r', Math.round(S.chair[0]) - 7, S.chair[1] - 11));
    for (const p of all) if (!up(p)) { const street = p.x < 66 || p.y > 99; add(p.on === 'ladder' ? 61.3 : p.show || p.hidden ? Math.max(68.2, p.y + .2) : p.id === 'irene' && p.spot === 'door_staff' ? 84.6 : street ? Math.max(99, p.y) + p.y / 1000 : p.y + .2, () => this.person(p)); }
    for (const a of S.air) if (a.t >= 0) { const u = Math.min(1, a.t / a.secs), one = a.k === 'one', x = a.x0 + (a.x1 - a.x0) * u + (one ? 0 : Math.sin(a.t * 5 + a.f) * 3), y = a.y0 + (a.y1 - a.y0) * u - (one ? Math.sin(u * Math.PI) * 16 : 0); add(96, () => this.piece(a.k + '_' + (one ? Math.floor(a.t * 7) % 2 : Math.floor(a.t * (a.k === 'card' ? 8 : 4) + a.f) % 4), Math.round(x) - 2, Math.round(y) - 2)); }
    order(Z); const edge = B.front; for (const z of Z) if (z[0] <= edge) z[2](); this.piece(all.some(p => p.on === 'door') ? 'door_open' : 'door_closed');
    this.outside(env, () => { for (const z of Z) if (z[0] > edge) z[2](); });
    this.lights(S, { show, lit, on, act, gary, cols, back, T, env }); for (const p of all) this.emote(p); this.words(ctx, v, all);
  }
  // the light goes on top of everything, in Mabel's order
  lights(S, q) {
    const c = this.ctx, P = this.pic, b = this.B.layout.bands, pt = this.B.points, { show, lit, on, act, gary, cols, back, T, env } = q;
    if (lit) this.piece(show ? 'house_down' : 'house_half'); if (on) for (let n = 1; n <= 6; n++) this.piece('glow_table', pt['table_' + n][0] - 10, pt['table_' + n][1] - 18);
    if (show) for (const k of cols) this.piece('wash_' + k); if (back) this.piece('door_strip');
    const g = S.gary, star = gary && (!act || gary.cue === 'wow') ? gary : act || (S.ph === 'bow' ? S.act : null);
    if (on && star) { const n = 1 + pt.poles_x.reduce((m, x, i) => Math.abs(x - star.p.x) < Math.abs(pt.poles_x[m] - star.p.x) ? i : m, 0); this.piece('spot_pole_' + n + '_' + (star.high ? 'high' : 'low')); } else if (on && g && !g.on && g.out == null) this.piece('spot_back_door'); else if (on && S.ph === 'intro') this.piece('spot_front');
    if (show && (gary || act && act.cue === 'wow')) { this.piece(this.anim('disco', T)); this.piece(this.anim('disco_glint', T)); }
    if (S.ups.size) CU.under(this, on); const f = Math.max(0, Math.min(4, S.fog)), lo = Math.floor(f), fr = f - lo; if (lo) this.piece(this.anim('fog_' + lo, T)); if (fr > .05 && lo < 4) { c.globalAlpha = fr; this.piece(this.anim('fog_' + (lo + 1), T)); c.globalAlpha = 1; } if (S.fogTo > S.fog + .1) this.piece(this.anim('fog_puff', T));
    if (S.ups.size) CU.over(this); if (S.act && S.act.on && S.act.p.hidden) this.person(S.act.p);       // the plume goes over the top of the fog
    if (S.shut) { c.fillStyle = 'rgba(16,18,60,.62)'; c.fillRect(68, b.upstairs_wall[0], P.x + P.w - 68, b.club_floor[1] - b.upstairs_wall[0]); }
    if (env.weather === 'rain' || env.weather === 'snow') { const sn = env.weather === 'snow', top = b.upstairs_wall[0] - 10, bot = b.club_floor[1] + 6; c.fillStyle = sn ? '#fff' : 'rgba(200,220,255,.7)'; for (let i = 0; i < 90; i++) { const j = i * i * 7 + i * 53, x = P.x + (j * 1.7 + T * (sn ? 6 : 14)) % P.w, h = P.y + (j * 3.1 + i * 11 + T * (sn ? 16 : 150)) % P.h; if (x < 66 || h < top || h > bot) c.fillRect(Math.round(x), Math.round(h), 1, sn ? 1 : 4); } }
  }
}
