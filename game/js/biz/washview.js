// Draws Slippery When Washed from the side, with Mabel's pieces. wash.js decides what happens; this only looks.
// The camera, the words and people made of doll parts come from the diner's view (view.js).
import { BizView } from './view.js';
import { INK } from '../pixel.js';
import { clubLook } from './clubwho.js';
import * as WU from './washups.js';

const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// where the driver's window is on each car (the convertible: the seat). Left, top, right, bottom, in the car's own picture
const GLASS = { sedan: [23, 6, 30, 8], hatch: [15, 6, 24, 8], pickup: [28, 5, 36, 8], van: [35, 6, 40, 8], ragtop: [20, 3, 26, 8], boat: [26, 6, 33, 8], lifted: [26, 5, 34, 8], midpickup: [29, 6, 35, 8], suv3: [33, 6, 39, 8], dually: [38, 6, 44, 9] }, BACK = { sedan: [14, 6, 20, 8], hatch: [6, 6, 12, 8], van: [16, 5, 24, 8], pickup: null, boat: [18, 6, 24, 8], ragtop: null, lifted: null, midpickup: [22, 6, 27, 8], suv3: [16, 6, 25, 8], dually: [31, 6, 36, 9] };
// the three-row SUV (the Baileys): the other parent beside the driver, the second kid in the third row (Mabel's cars4)
const PASSENGER = { suv3: [28, 6, 33, 8] }, BACK2 = { suv3: [6, 6, 14, 8] };
const MUCK = { winter: 'salty', spring: 'pollen' }, FOAM = ['#ffffff', '#ffd6ec', '#cfe2ff', '#fff2c8'];
const FORE = { clear: 'sun', wind: 'sun', rain: 'rain', snow: 'rain', pollen: 'pollen' };
const DO = { spray: 'spray_left', towel: 'towel_up', glass: 'squeegee_up', vac: 'vac_up', pour: 'scrub_up', reach: 'scrub_up', clip: 'clip', coffee: 'coffee' };

// nobody at the wash has a red cap on but Dot and Kelly (their own frames, left alone). Somebody made of doll parts gets a hat of another color;
// Lavinia's beret and the cap Dave has on some days turn yellow here. Whatever you've got on is up to you
const capped = looks => p => { const k = looks(p); if (!k || !k.look || p.you) return k; const l = clubLook(k.look); return l === k.look ? k : { look: l }; };
const REDS = new Set(['lavinia', 'dave_nose']), YELLOW = { '220,64,70': [240, 190, 50], '170,40,50': [196, 144, 36] }, dyed = new Map();
function yellow(s) {
  const key = s.slice(1, 5).join(); let c = dyed.get(key); if (!c) { c = document.createElement('canvas'); c.width = s[3]; c.height = s[4]; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(s[0], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]); const im = x.getImageData(0, 0, s[3], s[4]), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const to = d[i + 3] && YELLOW[d[i] + ',' + d[i + 1] + ',' + d[i + 2]]; if (to) [d[i], d[i + 1], d[i + 2]] = to; } x.putImageData(im, 0, 0); dyed.set(key, c); }
  return [c, 0, 0, s[3], s[4], s[5], s[6]];
}

export class WashView extends BizView {
  constructor(canvas, B, o = {}) { super(canvas, B, o.looks ? Object.assign({}, o, { looks: capped(o.looks) }) : o); this.B = B; const F = o.art && o.art.frames; if (F && !F.icon_hose) { const h = F.hose_reel, a = F.soap_arch; F.icon_hose = [h[0], h[1], 11, 12]; F.icon_soap = [a[0] + 3, a[1], 19, 7]; } }      // two small pictures for Help out, cut from bigger ones
  sheet(n, t) { const A = this.o.art, q = A.anims[n]; if (!q) return this.has(n) ? A.frames[n] : null; return A.frames[still() ? q.frames[0] : q.frames[Math.floor(Math.max(0, t) * q.fps) % q.frames.length]]; }
  two(n, t, fps = 3) { const a = this.o.art.frames[n + '_0'], b = this.o.art.frames[n + '_1']; return !b || still() || Math.floor(t * fps) % 2 === 0 ? a : b; }
  // ---- people
  shot(k, a, t, flip) { const s = super.shot(k, a, t, flip); return s && REDS.has(k.set) ? yellow(s) : s; }
  what(p) { if (p.st !== 'stand') return null; if (p.stage === 'vac') return 'vac'; if (p.stage === 'pour') return 'coffee'; return DO[p.doing] ? p.doing : null; }
  mine(p, k) {
    const s = k.set; if (!s || !this.has(s + '_vac_up_0') || p.st === 'hop' || p.held) return null; const w = this.what(p); if (w) return this.two(s + '_' + DO[w], p.t);
    if (p.sitting) return this.frameOf(s + '_wait_' + (p.act && p.act.do === 'phone' ? 1 : 0)) || this.frameOf(s + '_wait_0'); return p.carry === 'cup' && p.st === 'stand' && !p.bubble ? this.two(s + '_coffee', p.t / 4) : null;
  }
  frameOf(n) { return this.has(n) ? this.o.art.frames[n] : null; }
  pose(p) {
    const up = WU.pose(p); if (up) return up; if (p.sitting) return ['sit', p.act ? 0 : p.t, 0]; if (p.desk && p.st === 'stand') return ['back', 0, 0, Math.sin(p.t * 5) > .4 ? -1 : 0]; const w = this.what(p);
    if (w) return w === 'spray' ? ['side_left', 0, 0] : w === 'clip' || w === 'coffee' ? ['idle', p.t, 0] : ['back', 0, 0, Math.sin(p.t * 7) > 0 ? -1 : 0]; return super.pose(p);
  }
  person(p) {
    const k = p.lk || (p.lk = this.o.looks(p)) || {}, c = this.ctx, x = Math.round(p.x), y = Math.round(p.y), r = this.mine(p, k), was = p.carry;
    if (r) { if (!p.sitting) { c.fillStyle = 'rgba(43,35,64,.26)'; c.beginPath(); c.ellipse(x, y + .5, 5.5, 2, 0, 0, 7); c.fill(); } this.put([this.o.art.img, r[0], r[1], r[2], r[3], false, r[2] / 2], x, y); }
    else { p.carry = null; super.person(p); p.carry = was; if (p.worker && !p.you && !(k.set && this.has(k.set + '_idle_0')) && p.st !== 'hop') this.vest(p, x, y); const w = this.what(p); if (w) this.tool(p, k, x, y, w); }
    if (was === 'jug') { const s = p.dir === 'left' ? -1 : 1; this.R(x + 4 * s - 3, y - 8, 6, 7, INK); this.R(x + 4 * s - 2, y - 7, 4, 5, '#ff8fc4'); this.R(x + 4 * s - 1, y - 9, 2, 2, INK); }
    else if (was === 'cup' && !r) { const s = p.dir === 'left' ? -1 : 1; this.R(x + 4 * s - 1, y - 8, 4, 4, INK); this.R(x + 4 * s, y - 7, 2, 2, '#fff'); }
    if (p.soaked && !p.dried) this.drip(x, y - 6, 5, p.t); if (this.sim.ups.size) WU.wear(this, p, p.lk || k, x, y);
  }
  // somebody who's new here: the blue bib
  vest(p, x, y) { const R = this.R.bind(this), G = '#3a86d8', D = '#f4f8fc'; if (p.dir === 'up' || this.pose(p)[0] === 'back') return void R(x - 4, y - 7, 8, 1, G); if (p.dir === 'down') { R(x - 3, y - 7, 6, 4, G); R(x - 1, y - 6, 2, 1, D); return; } const s = p.dir === 'left' ? -1 : 1; R(s > 0 ? x : x - 3, y - 7, 3, 4, G); }
  tool(p, k, x, y, w) {
    const R = this.R.bind(this), sk = `rgb(${this.colours(k)[0].join()})`, t = still() ? 0 : Math.floor(p.t * 3) % 2;
    if (w === 'spray') { R(x - 12, y - 8, 8, 3, INK); R(x - 11, y - 7, 6, 1, '#7a7f98'); R(x - 5, y - 7, 2, 2, sk); for (let i = 0; i < 4; i++) R(x - 14 - (i * 2 + t) % 5, y - 10 + i * 2, 1, 1, '#a8d8ff'); }
    else if (w === 'glass') { const m = t ? -2 : 1; R(x + 4 + m, y - 21, 1, 13, INK); R(x + m, y - 23, 9, 2, INK); R(x + 4 + m, y - 9, 2, 2, sk); }
    else if (w === 'towel') { R(x + 4 + t, y - 13, 5, 4, INK); R(x + 5 + t, y - 12, 3, 2, '#fff'); R(x + 5, y - 9, 2, 2, sk); }
    else if (w === 'vac') { R(x + 5 + t, y - 9, 6, 2, INK); R(x + 10 + t, y - 11, 2, 5, INK); R(x + 5, y - 9, 2, 2, sk); }
    else if (w === 'pour' || w === 'reach') R(x + 4, y - 12 + t, 2, 3, sk); else if (w === 'clip') { R(x - 2, y - 8, 5, 5, INK); R(x - 1, y - 7, 3, 3, '#fff'); } else { R(x + 3, y - 8, 4, 4, INK); R(x + 4, y - 7, 2, 2, '#fff'); }
  }
  drip(x, y, w, t) { if (still()) return void this.R(x - w, y, w * 2, 1, 'rgba(120,190,255,.6)'); for (let i = 0; i < 4; i++) { const u = (t * 1.4 + i * .27) % 1; this.R(x - w + Math.round(i * w * .66), Math.round(y - 6 + u * 9), 1, 2, '#8fd0ff'); } }

  // ---- a car. It changes as it goes under each arch, so the front can be clean while the back's still soapy
  looksLike(k, wx, dirt) { const K = this.B.K, soap = k.slip === 'soap' && !k.towel, wax = k.wash === 'wax' || k.wash === 'detail'; if (['street', 'turn', 'booth', 'by', 'pull'].includes(k.st) || (k.st === 'off' && !k.pass)) return dirt; if (wx < K.soap && k.st === 'belt') return dirt; if (k.st === 'belt' && wx < K.rinse) return 'soapy'; if (soap) return 'soapy'; return k.towel || (wax && (k.st !== 'belt' || wx > K.wax)) ? 'shine' : 'clean'; }
  bodyOf(p) { return p.lk || (p.lk = this.o.looks(p)) || {}; }
  headTop(k, s) { if (k.top0 != null) return k.top0; const c = document.createElement('canvas'); c.width = s[3]; c.height = s[4]; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(s[0], s[1], s[2], s[3], s[4], 0, 0, s[3], s[4]); const d = x.getImageData(0, 0, s[3], s[4]).data; let i = 3; while (i < d.length && !d[i]) i += 4; return (k.top0 = Math.floor((i >> 2) / s[3]) || 0); }
  head(p, w, open) {
    const k = this.bodyOf(p), s = this.shot(k, 'walk_right', 0), c = this.ctx; if (!s) return; const cx = Math.round((w[0] + w[2]) / 2), top = open ? w[1] - 5 : w[3] - 5, ht = this.headTop(k, s); c.save(); c.beginPath(); c.rect(w[0] - 1, w[1] - (open ? 9 : 0), w[2] - w[0] + 3, w[3] - w[1] + (open ? 7 : 1)); c.clip(); this.put(s, cx, top - ht + s[4] - 1); c.restore();
  }
  // who sits where: the other parent up front (suv3), the kids in the back, a second kid in the third row; on the other cars every kid in BACK
  seats(k) {
    const front = [], back = [], P = PASSENGER[k.shape], B = BACK[k.shape], B2 = BACK2[k.shape]; let n = 0;
    for (const q of k.kids) { if (q.inCar !== k) continue; if (P && /^lg_baileys_(dez|kelly)/.test(q.id) && !front.length) front.push([q, P]); else if (B) back.push([q, B2 && n++ ? B2 : B]); }
    return { front, back };
  }
  car(k, env) {
    const c = this.ctx, A = this.o.art, R = this.R.bind(this), n = `car_${k.shape}_${k.colour}_`, r0 = A.frames[n + 'clean_0']; if (!r0) return; const W = r0[2], fr = k.rolling && !still() ? Math.floor(this.t * 8) % 2 : k.st === 'belt' ? 0 : 0, sx = Math.abs(k.sx) < .16 ? .16 * (k.sx < 0 ? -1 : 1) : k.sx, dirt = k.c.id === 'lg_pablo' || k.c.id === 'pablo' || k.again ? 'clean' : MUCK[env.season] || 'dirty', w = GLASS[k.shape], drop = k.shape === 'ragtop', left = k.x - W / 2, D = k.c, hot = k.wetT != null && this.sim.t - k.wetT < 5, t = still() ? 0 : Math.floor(this.t * 8) % 2;
    c.save(); c.translate(Math.round(k.x), Math.round(k.y) - (r0[3] - 4)); c.scale(sx, 1); c.translate(-Math.floor(W / 2), 0);   // (the tyres' bottom row is 4 up from the frame's foot, whatever its height)
    if (k.slip === 'couch') this.couch(4, k.hit);
    if (!drop) { const seat = this.seats(k); for (const [q, b] of seat.front) { R(b[0], b[1], b[2] - b[0] + 1, b[3] - b[1] + 1, '#6a7f98'); this.head(q, b); }
      R(w[0], w[1], w[2] - w[0] + 1, w[3] - w[1] + 1, '#6a7f98'); if (D.inCar === k && k.slip !== 'window') this.head(D, w); for (const [q, b] of seat.back) { R(b[0], b[1], b[2] - b[0] + 1, b[3] - b[1] + 1, '#6a7f98'); this.head(q, b); } }
    if (/^(lg_)?hannah/.test(D.id) && k.shape !== 'lifted') { R(6, 5, 6, 3, '#3f8a4a'); R(7, 4, 1, 1, '#3f8a4a'); R(10, 4, 1, 1, '#3f8a4a'); }      // one of her plants came along for the ride
    for (let i = 0; i < W;) { const L = this.looksLike(k, left + i, dirt); let j = i; while (j < W && this.looksLike(k, left + j, dirt) === L) j++; const r = A.frames[n + L + '_' + fr] || r0; c.drawImage(A.img, r[0] + i, r[1], j - i, r[3], i, 0, j - i, r[3]); i = j; }
    if (drop) {
      const down = k.slip === 'top'; if (down) { if (D.inCar === k) this.head(D, w, true); if (D.soaked) { R(11, 6 + t, 19, 2, '#a8d8ff'); for (let i = 0; i < 5; i++) R(12 + i * 4, 5 + (i + t) % 2, 2, 1, '#fff'); } } else this.roof(k, left, dirt, D);
    } else if (k.slip === 'window') { R(w[0], w[1], w[2] - w[0] + 1, w[3] - w[1] + 1, '#4a3a4a'); if (D.inCar === k) this.head(D, w); if (hot) { R(w[0], w[3] - t, w[2] - w[0] + 1, 1 + t, '#8fd0ff'); for (let i = 0; i < 3; i++) R(w[0] + 1 + i * 3, w[3] + 2 + (i + t) % 3 * 2, 1, 2, '#8fd0ff'); } }
    else if (k.slip === 'back') { R(4, 5, 10, 5, '#4a3a4a'); R(6, 7, 6, 3, '#c9ced8'); R(6, 9, 6, 1, '#d0555a'); if (hot) for (let i = 0; i < 4; i++) R(5 + i * 2, 10 + (i + t) % 3 * 2, 1, 2, '#8fd0ff'); }
    if (hot && D.inCar === k && k.slip !== 'couch') { const hx = w[2] + 1, sk = `rgb(${this.colours(this.bodyOf(D))[0].join()})`; R(hx - 1, w[1] - 6 - t, 4, 6, INK); R(hx, w[1] - 5 - t, 2, 5, sk); }      // a hand out, waving
    if (this.sim.ups.size) WU.onCar(this, k, w, W, r0[3]); c.restore();
  }
  // the convertible's top, up
  roof(k, left, dirt, D) {
    const R = this.R.bind(this), G = GLASS.ragtop; R(10, 2, 18, 6, INK); R(12, 1, 14, 1, INK); R(9, 5, 2, 3, INK); R(11, 3, 16, 4, '#4d4a63'); R(12, 2, 14, 1, '#66637e'); R(20, 4, 7, 4, INK); R(21, 5, 5, 3, '#6a7f98'); if (D.inCar === k) this.head(D, [21, 5, 25, 7]); void G;
    if (this.looksLike(k, left + 18, dirt) === 'soapy') for (let i = 0; i < 9; i++) { const x = 10 + (i * 5) % 16, y = 1 + (i * 3) % 5, s = 2 + i % 2; R(x, y, s + 1, s, FOAM[i % 4]); }
  }
  couch(x, wet) { const R = this.R.bind(this); R(x + 1, -1, 16, 9, INK); R(x + 2, 0, 14, 3, '#7d8f4a'); for (let i = 0; i < 3; i++) R(x + 4 + i * 4, 1, 1, 2, '#c0a850'); R(x, 2, 4, 6, INK); R(x + 1, 3, 2, 5, '#7d8f4a'); R(x + 14, 2, 4, 6, INK); R(x + 15, 3, 2, 5, '#7d8f4a'); R(x + 4, 4, 10, 3, '#9db060'); if (wet) { R(x + 2, 0, 14, 8, 'rgba(60,120,190,.45)'); } }

  // ---- the whole picture
  draw() {
    const v = this.v, ctx = this.ctx = v.ctx, S = this.sim, P = this.pic, B = this.B, K = B.K, env = this.o.env ? this.o.env() : { hour: 12, time: 'day', season: 'spring' }; if (!S || v.W < 2 || !this.o.art || !S.cars) return;
    v.screen(); ctx.fillStyle = '#5e647c'; ctx.fillRect(0, 0, v.c.width, v.c.height); v.apply(); ctx.translate(-P.x, -P.y); this.bg(env);
    const shut = !!S.shut, dim = env.time === 'evening' || env.time === 'night', sea = env.season, all = [...S.staff, ...S.cust].filter(p => !p.inCar), home = S.staff.find(w => w.desk && w.st === 'stand'), sg = S.o.signs || {}, one = n => { if (this.has(n)) this.piece(n); }, T = still() ? 0 : this.t, A = this.o.art;
    const ani = (n, t = T) => { const q = A.anims[n]; if (q) one(q.frames[Math.floor(t * q.fps) % q.frames.length]); }, belt = S.cars.filter(k => k.st === 'belt'), near = (x, d) => belt.some(k => Math.abs(k.x - x) < d + k.w / 2), run = S.belt && belt.length > 0, ok = m => S.works(m);
    if (S.ups.size) S.hats = WU.hats(this); WU.back(this, 'tube'); one((dim ? 'sign_on_' : 'sign_off_') + sea); if (run) ani('vent_puff');
    // on the back wall, from the booth to the waiting room
    one('conveyor_' + (run ? Math.floor(T * 5) % 2 : 0)); one('stairs'); one('menu_board'); if (sg.now) { const n = { rain: 'rain', sat: 'surge', pollen: 'pollen' }[sg.now]; if (sg.now !== 'sat' || sg.today === 'sat') one('menu_sticker_' + n); }
    const inBooth = p => p.y > 69 && p.y < 79 && p.x < 38, BW = all.filter(inBooth); one('booth_back'); for (const p of BW) this.person(p); one('booth_front'); one('booth_tag');
    one('entry_sign_' + (!shut && S.belt && !belt.some(k => k.x < 84) ? 'go' : 'stop')); if (!WU.back(this, 'cannon')) if (near(66, 4)) ani('foam_cannon'); else one('foam_cannon'); for (const n of ['soap', 'rinse', 'wax']) one(n + '_arch');
    const bk = !ok('brushes'), sp = near(K.brushes, 26) && S.belt ? Math.floor(T * 10) % 3 : 0; one('brush_far_' + (bk ? 'broken' : sp)); if (!WU.back(this, 'dryer')) one(!ok('blower') ? 'blower_broken' : near(K.blower, 24) ? 'blower_on' : 'blower_off'); one('exit_light_' + (!shut && S.padFree(0) ? 'go' : 'stop')); one('hose_reel');
    one('dry_rack_' + (shut ? 4 : [4, 2, 0][Math.min(2, Math.floor(S.count.towels % 9 / 3))])); one('price_sign_' + (dim ? 'on' : 'off'));
    const vacs = {}; for (const p of all) if (this.what(p) === 'vac' && /^vac_/.test(p.spot || '')) vacs[p.spot] = 1; if (!WU.back(this, 'vacs', vacs)) for (const n of [1, 2]) { if (!vacs['vac_' + n]) one(`vac_${n}_idle`); if (!ok('vacuum ' + n)) this.outOfOrder(n === 1 ? 398 : 420, 44); }
    if (shut) one('coffee_empty'); else one('coffee_on_' + Math.floor(T * 2) % 2); if (shut) one('wr_tv_off'); else one('wr_tv_' + Math.floor(T / 3) % 2); if (!WU.back(this, 'board')) one('club_board_' + [0, 3, 6, 8][Math.min(3, Math.floor(S.count.served / 14))]);
    // upstairs
    const in_ = sg.kid != null ? sg.kid : S.staff.some(w => w.id === 'squeegee'); for (const n of ['employee_month', 'office_plant', 'flowchart_' + (env.weather === 'rain' ? 'wet' : 'plain'), 'forecast_' + (FORE[sg.next3 ? sg.next3[0] : 'x'] || 'mixed'), 'file_cabinet', 'office_door', 'lockers_' + (in_ ? 'in' : 'out'), 'temp_chart', 'reviews', 'towel_shelf', 'crew_counter' + (all.some(p => p.doing === 'coffee' && p.y < 14) ? '_coffee' : '')]) one(n);
    const up = p => p.y < 14 && !p.on; one('desk_boss'); one('bench'); for (const p of all.filter(up).sort((a, b) => a.y - b.y)) this.person(p);
    // the cars in the tunnel and on the lot, then everybody in front of them
    const Z = [], out = [], add = (z, f, o) => (o ? out : Z).push([z, Z.length + out.length, f]);
    for (const k of S.cars) { if (k.y <= B.ground + 6) add(88, () => { this.car(k, env); if (k.foamT != null) WU.foam(this, k); }); else add(k.y, () => this.car(k, env), true); }
    for (const p of all) if (!up(p) && !BW.includes(p)) add(p.on === 'stairs' ? 69 : p.y + .2, () => this.person(p), p.y > 99);
    if (sea === 'spring') add(60, () => one('lot_spring')); else add(sea === 'winter' ? 74 : 86, () => one('lot_' + sea)); for (const n of [1, 2]) if (vacs['vac_' + n]) add(90, () => { if (!WU.back(this, 'use', n)) one(`vac_${n}_use`); }); if (S.staff.some(w => w.doing === 'spray')) add(96, () => one('hose_prep'));
    add(91, () => one('bucket_squeegee')); add(91, () => one('bucket_towels')); for (let n = 1; n <= 4; n++) add(94, () => one('wr_chair_' + n)); add(97, () => one('gumball')); add(75, () => one('fake_plant')); add(97, () => one('loyalty')); add(117, () => { const n = 'aboard_' + sea; if (this.has(n) && (sea !== 'spring' || (S.o.signs || {}).now === 'pollen')) this.piece(n, 284, 106); }, true);
    const order = Q => Q.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(z => z[2]()); order(Z);
    // water, brushes and air, over the top of whoever's in there
    if (near(K.soap, 10)) ani('soap_foam'); if (near(K.rinse, 10)) ani('rinse_spray'); if (belt.some(k => (k.wash === 'wax' || k.wash === 'detail') && Math.abs(k.x - K.wax) < 8 + k.w / 2)) ani('wax_drip'); if (ok('blower') && near(K.blower, 16) && !WU.back(this, 'air')) ani('blower_air');
    one('brush_near_' + (bk ? 'broken' : sp)); { const tn = 'brush_top_' + (bk ? 'broken' : sp), [bx, by] = (A.at && A.at[tn]) || [0, 0], tall = belt.some(k => /^(lifted|dually)$/.test(k.shape) && Math.abs(k.x - 154) < 3 + k.w / 2); if (this.has(tn)) this.piece(tn, bx, by - (tall ? 5 : 0)); }   // the round brush rides up 5 px over the lifted truck and Phil's, for a clean gap
    if (bk) ani('brush_smoke'); if (!ok('blower')) ani('blower_smoke'); if (sea === 'winter' && belt.length) ani('steam'); one(all.some(p => p.on === 'door') ? 'wr_door_open' : 'wr_door_shut');
    this.bgHas = true; this.outside(env, () => order(out));
    for (const f of S.fx) if (f.kind === 'star') WU.star(this, f); else this.puff(f); WU.flying(this); this.lamps(env, shut, !!home, dim); this.sky(env); for (const p of [...S.staff, ...S.cust]) if (!p.inCar || p === p.inCar.c) this.emote(p); this.words(ctx, v, [...S.staff, ...S.cust].filter(p => !p.inCar || p === p.inCar.c || p.bubble)); if (this.over) this.over(ctx, v);
  }
  lamps(env, shut, home, dim) { const one = n => { if (this.has(n)) this.piece(n); }; if (dim) { one('glow_sign'); one('glow_price'); if (!shut) for (const n of ['tunnel_in', 'tunnel_out', 'booth']) one('glow_' + n); } if (shut) for (const n of ['tunnel_dark', 'wr_dark', 'booth_dark']) one(n); if ((env.time === 'night' || shut) && !home) one('upstairs_dark'); }
  sky(env) {
    const sn = env.weather === 'snow', P = this.pic, c = this.ctx; if (!sn && env.weather !== 'rain') return; c.fillStyle = sn ? '#fff' : 'rgba(200,220,255,.7)';
    for (let i = 0; i < 150; i++) { const j = i * i * 7 + i * 53, x = P.x + (j * 1.7 + this.t * (sn ? 6 : 14)) % P.w, h = P.y + (j * 3.1 + i * 11 + this.t * (sn ? 16 : 150)) % P.h, roof = x > 56 && x < 332 ? -40 : x > 448 ? 8 : x > 12 && x < 46 ? 48 : 999; if (h < roof || h > 102) c.fillRect(Math.round(x), Math.round(h), 1, sn ? 1 : 4); }
  }
}
