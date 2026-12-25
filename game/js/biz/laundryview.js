// Draws Suds City from the side, with Mabel's pieces. laundry.js decides what happens; this only looks.
// The camera, the words and people made of doll parts come from the diner's view (view.js), the mop and the weather from Baek's (storeview.js).
import { BizView } from './view.js';
import { StoreView } from './storeview.js';
import { INK } from '../pixel.js';
import { owns } from './own.js';

const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const UP = [['sill_plant', 0], ['vanity', 1], ['ironing', 1], ['dresser', 1], ['kitchen', 1], ['daybed', 1], ['armchair', 2], ['phone_stand', 2]];
const MIX = ['#e0484e', '#4a86d8', '#f2c84a', '#5fb464'], PINK = ['#f49ac0', '#f7b4d0', '#ef86b2', '#f7b4d0'], WHITE = ['#fbfaf4', '#e4e8f2', '#fbfaf4', '#d6dcec'], BASKET = [null, ['#5a8fe0', '#3a68b0'], ['#f08ab0', '#c0608a'], ['#eceaf2', '#b4b2c4']];
const HANDS = new Set(['load', 'unload', 'buy', 'pay', 'dig', 'shake']);
const THUMP = 6;      // how fast somebody hits a machine, frames a second
// Inez's green recliner (Mabel 2026-12-23), behind the counter once the place is yours: she sits in it leaned back between customers, and it stays leaned back and empty while she's up
const RC = { img: null, j: null }; let rcGo = null;
const recliner = () => rcGo || (rcGo = fetch('assets/biz/laundry_recliner.json').then(r => r.json()).then(j => new Promise(res => { const i = new Image(); i.onload = () => { RC.j = j; RC.img = i; res(); }; i.onerror = () => res(); i.src = 'assets/biz/' + j.image; })).catch(() => {}));
const CHAIR = [224, 66], S0 = (v, k) => !!v.sim && v.sim.ups.has(k);

export class LaundryView extends BizView {
  constructor(canvas, B, o = {}) { super(canvas, B, o); this.B = B; recliner(); }
  sheet(n, t) { const A = this.o.art, q = A.anims[n]; if (!q) return this.has(n) ? A.frames[n] : null; return A.frames[still() ? q.frames[0] : q.frames[Math.floor(Math.max(0, t) * q.fps) % q.frames.length]]; }
  frame(n) { return this.has(n) ? this.o.art.frames[n] : null; }
  busy(p) { return HANDS.has(p.stage) || p.doing === 'load' || p.doing === 'reach' ? 'load' : p.stage === 'folding' || p.doing === 'fold' ? 'fold' : p.desk ? 'load' : null; }
  // somebody's own picture for what they're doing, when Mabel drew one
  mine(p, k) {
    if (p.doug && p.sitting) return this.sheet('doug_watch', p.t); if (p.id === 'inez' && p.act && p.act.do === 'voice') return this.sheet('inez_voice_note', p.t);
    const s = k.set; if (!s || !this.has(s + '_load_0') || p.st === 'hop' || p.on === 'ladder' || p.held) return null; const b = this.busy(p); if (b && p.st === 'stand') return this.sheet(s + '_' + b, p.desk ? p.t / 2 : p.t);
    if (p.stage === 'shake' && this.has(s + '_thump_0')) return this.sheet(s + '_thump', p.t * THUMP / 6); if (p.sitting) return p.act && p.act.do === 'phone' && this.frame(s + '_wait_1') || this.frame(s + '_wait_0'); if (!(p.basket || p.carry === 'load') || p.dir === 'up') return null;
    return p.st === 'walk' ? this.sheet(s + '_carry_' + p.dir, p.t) : p.bubble ? null : this.frame(s + '_carry_' + p.dir + '_0');
  }
  pose(p) { if (p.sitting) return ['sit', p.act ? 0 : p.t, 0]; if (p.st === 'stand') { const b = this.busy(p); if (b === 'load') return ['back', 0, 0]; if (b === 'fold') return ['idle', 0, 0]; if (p.act && p.act.do === 'voice') return ['talk', p.t, 0]; } return super.pose(p); }
  person(p) { this.body(p); if (p.munch > 0 || p.stage === 'dig') this.little(p); }
  // what they've got in their hand: a bag from the snack machine, or the can with the quarters
  little(p) { const x = Math.round(p.x), y = Math.round(p.y), s = p.dir === 'left' ? -1 : 1; if (p.stage === 'dig') return this.has('coin_can') && this.low('coin_can', x - 8, y - 5); const up = p.dir === 'up' && !p.sitting; if (!up && this.has('chips_0')) this.low('chips_' + p.key % 2, x + (p.sitting ? 5 : 6 * s), y - 6 - (still() ? 0 : Math.floor(p.t * 1.2) % 3 === 0 ? 2 : 0)); }
  body(p) {
    const k = p.lk || (p.lk = this.o.looks(p)) || {}, c = this.ctx, x = Math.round(p.x), y = Math.round(p.y), r = this.mine(p, k);
    if (r) { if (!p.sitting) { c.fillStyle = 'rgba(43,35,64,.26)'; c.beginPath(); c.ellipse(x, y + .5, 5.5, 2, 0, 0, 7); c.fill(); } this.put([this.o.art.img, r[0], r[1], r[2], r[3], false, r[2] / 2], x, y); return; }
    const up = p.dir === 'up', b = p.st === 'stand' && this.busy(p), full = p.basket || p.carry === 'load'; if (full && up && !b) this.hold(p, k, x, y, true);
    const mop = p.carry === 'mop', was = p.carry; if (mop || was === 'load') p.carry = null; super.person(p); p.carry = was; if (mop) StoreView.prototype.mop.call(this, p, x, y);
    if (p.worker && p.id !== 'inez' && !p.you && p.st !== 'hop') this.apron(p, x, y, b === 'load');
    if (b) this.hands(p, k, x, y, b); else if (full && !up) this.hold(p, k, x, y); if (p.sitting && p.act && p.act.do === 'phone') { this.R(x + 2, y - 10, 2, 3, '#3c3c48'); this.R(x + 2, y - 11, 2, 1, '#78c8ff'); }
  }
  apron(p, x, y, back) { const R = this.R.bind(this), G = '#f4f8fc', D = '#8fc4ec'; if (p.on === 'ladder') return; if (p.dir === 'up' || back) return void R(x - 4, y - 7, 8, 1, D); if (p.dir === 'down') { R(x - 3, y - 7, 6, 4, G); R(x - 3, y - 3, 6, 1, D); return; } const s = p.dir === 'left' ? -1 : 1; R(s > 0 ? x : x - 3, y - 7, 3, 4, G); R(s > 0 ? x : x - 3, y - 3, 3, 1, D); }
  // their shirt, read off their front, so a drawn arm matches
  shirt(k) {
    if (k.top) return k.top; const s = this.shot(k, 'idle', 0); if (!s) return '#8a90b0'; const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(s[0], s[1] + s[6] - 12, s[2] + s[4] - 24, 24, 24, 0, 0, 24, 24); const d = x.getImageData(8, 17, 8, 3).data, n = {}, sk = this.colours(k)[0].join();
    for (let i = 0; i < d.length; i += 4) { const q = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; if (d[i + 3] > 200 && q !== '52,36,56' && q !== sk) n[q] = (n[q] || 0) + 1; } const b = Object.entries(n).sort((a, z) => z[1] - a[1])[0]; return (k.top = b ? `rgb(${b[0]})` : '#8a90b0');
  }
  colorsOf(p) { return p.pink ? PINK : p.col === 3 || p.task && p.task.bag && p.task.bag.deal ? WHITE : MIX; }
  // Mabel's own way of drawing it, dot for dot, on people who haven't got pictures of their own
  hands(p, k, x, y, what) {
    const sk = `rgb(${this.colours(k)[0].join()})`, sh = this.shirt(k), L = this.colorsOf(p), D = (a, b, c) => this.R(x - 12 + a, y - 23 + b, 1, 1, c), t = still() ? 0 : Math.floor(p.t * 3) % 4;
    if (what === 'load') { if (t < 2) { D(16, 18, sh); D(17, 17, sh); D(17, 16, sk); D(16, 15, L[0]); D(17, 15, L[1]); D(18, 15, L[2]); D(17, 14, L[3]); D(18, 14, L[0]); } else { D(16, 18, sh); D(17, 19, sh); D(18, 19, sk); D(18, 20, L[1]); D(19, 20, L[2]); D(19, 19, L[0]); } return; }
    const c = L[Math.floor(p.t / 1.35) % 4], X = x - 12, Y = y - 23; if (t < 2) { this.R(X + 6, Y + 17, 12, 3, c); this.R(X + 6, Y + 19, 12, 1, 'rgba(43,35,64,.2)'); D(5, 17, sk); D(18, 17, sk); } else if (t === 2) { this.R(X + 9, Y + 17, 6, 3, c); this.R(X + 9, Y + 19, 6, 1, 'rgba(43,35,64,.2)'); D(8, 18, sk); D(15, 18, sk); } else { this.R(X + 10, Y + 19, 4, 1, c); D(9, 19, sk); D(14, 19, sk); }
  }
  // a basket, or an armful
  hold(p, k, x, y, back) {
    const sk = `rgb(${this.colours(k)[0].join()})`, L = this.colorsOf(p), [a, b] = BASKET[p.col] || BASKET[3], X = x - 12, Y = y - 23, side = p.dir === 'left' || p.dir === 'right', bk = !!p.basket; let x0 = 7, w = 10; if (side) { x0 = p.dir === 'right' ? 14 : 5; w = 6; } if (back) { x0 = 5; w = 14; }
    if (p.folded) { for (let i = x0 + 1; i < x0 + w - 1; i++) { this.R(X + i, Y + 15, 1, 1, L[1]); this.R(X + i, Y + 16, 1, 1, L[2]); this.R(X + i, Y + 17, 1, 1, L[0]); } } else for (let i = x0 + 1; i < x0 + w - 1; i++) this.R(X + i, Y + 17 - (bk ? 0 : i % 3 ? 1 : 0), 1, bk ? 1 : 2, L[(i >> 1) % 4]);
    if (bk) { this.R(X + x0, Y + 18, w, 3, a); this.R(X + x0, Y + 20, w, 1, b); if (!side && !back) for (let i = 9; i < 16; i += 2) this.R(X + i, Y + 19, 1, 1, b); } else this.R(X + x0, Y + 18, w, 2, L[0]);
    if (back) return; if (side) this.R(X + x0 + (p.dir === 'right' ? 0 : 5), Y + 18, 1, 1, sk); else { this.R(X + 6, Y + 18, 1, 1, sk); this.R(X + 17, Y + 18, 1, 1, sk); }
  }
  // a laundry bag, tied at the top. Its bottom-middle at x, y
  sack(x, y, c = 0) { const R = this.R.bind(this), q = [['#f4f1e6', '#cfc9b6'], ['#8fb6ec', '#5f88c4'], ['#f2a8c4', '#c87898'], ['#f4f1e6', '#cfc9b6']][c] || ['#f4f1e6', '#cfc9b6']; R(x - 4, y - 6, 8, 6, INK); R(x - 3, y - 7, 6, 8, INK); R(x - 3, y - 6, 6, 6, q[0]); R(x - 3, y - 2, 6, 2, q[1]); R(x - 1, y - 9, 2, 3, INK); R(x - 1, y - 8, 2, 1, '#d8574f'); }
  carried(p, k, x, y) {
    const q = p.carry.split(':')[0]; if (q !== 'bag') return super.carried(p, k, x, y); const s = p.dir === 'left' ? -1 : p.dir === 'right' ? 1 : 0, b = p.task && p.task.bag; this.sack(x + (s ? 6 * s : p.dir === 'up' ? 0 : 0), y - (p.dir === 'up' ? 5 : 3), b ? (b.deal ? 3 : b.col) : p.col);
  }

  // ---- the whole picture
  draw() {
    const v = this.v, ctx = this.ctx = v.ctx, S = this.sim, P = this.pic, env = this.o.env ? this.o.env() : { hour: 12, time: 'day', season: 'spring' }, R = this.R.bind(this); if (!S || v.W < 2 || !this.o.art) return;
    v.screen(); ctx.fillStyle = '#5e647c'; ctx.fillRect(0, 0, v.c.width, v.c.height); v.apply(); ctx.translate(-P.x, -P.y); this.bg(env);
    const shut = !!S.shut, dim = env.time === 'evening' || env.time === 'night', sea = env.season, all = [...S.staff, ...S.cust], home = S.staff.find(w => w.desk), one = n => { if (this.has(n)) this.piece(n); }, sn = n => this.has(n + '_' + sea) ? n + '_' + sea : n + '_fall', M = S.mach, go = Object.values(M).some(m => m.st === 'run'), spin = still() ? 0 : this.t;
    if (go) one('puff_' + Math.floor(spin * 3) % 3); one(sn(dim ? 'sign_on' : 'sign_off'));
    // on the walls
    const got = k => S.ups.has(k), big = got('tv'); one('socks_' + Math.max(1, Math.min(3, Math.floor(S.socks)))); if (big) { /* the big one goes up over the paper leaves, below */ } else if (shut) { if (this.has('tv_off')) this.piece('tv_off', got('dryers') ? 82 : 96, 24); } else { const r = this.sheet('tv', spin); if (r) ctx.drawImage(this.o.art.img, r[0], r[1], r[2], r[3], got('dryers') ? 82 : 96, 24, r[2], r[3]); } one(sn('hanging')); if (big) one(shut ? 'tv2_off' : this.scene(S)); if (got('card')) one('card_' + (Object.values(M).some(m => m.tap != null && S.t - m.tap < .8) ? 1 : 0)); one('tally'); one('cardigan'); for (const i of [1, 2]) one(`tube_${i}_${shut ? 'off' : 'on'}`); if (this.back) this.back();      // the back door (js/arcade/room.js)
    // the machines. The door's open while somebody's got an arm in it
    const arm = new Set(); for (const p of all) if (p.st === 'stand') { const m = p.stage === 'unload' ? p.m : p.stage === 'load' ? p.next || p.m : p.doing === 'load' && p.task ? (p.spot === (p.task.to || {}).spot && p.task.i ? p.task.to : p.task.from) : null; if (m) arm.add(m.id); }
    const st = m => { const n = (m.k === 'w' ? 'washer_' : 'dryer_') + m.n + '_'; if (!S.up(m)) return n + 'out'; const s = m.st === 'done' ? 'done' : 'empty', o = n + s + '_open'; if (arm.has(m.id) && this.has(o)) return o; return m.st === 'run' ? n + 'run_' + Math.floor(spin * (m.k === 'w' ? 8 : 4) + m.n * .5) % 2 : n + s; };
    for (let n = 1; n <= 5; n++) one(st(M['w' + n])); one('dryer_bank'); for (let n = 6; n <= 13; n++) if (M['d' + n]) one(st(M['d' + n]));
    if (got('card')) for (const m of Object.values(M)) { const [mx, my] = m.k === 'w' ? [52 + m.n * 18, 57] : m.n > 11 ? [m.n * 18 - 91, 43] : [164 + ((m.n - 6) >> 1) * 19, m.n % 2 ? 57 : 43]; this.piece('tap_' + (m.tap != null && S.t - m.tap < .8 ? 1 : 0), mx, my); }
    if (got('snack')) { const q = S.snack.st; this.piece(q === 'shake' ? 'snack_shake_' + (still() ? 0 : Math.floor(this.t * 14) % 2) : 'snack_' + q, q === 'shake' && Math.floor(this.t * 14) % 2 ? 8 : q === 'shake' ? 6 : 7, 37); }
    let tops = 0; for (const c of S.cust) if (c.top && !c.out && this.has('basket_1')) { const n = 'basket_' + (c.col || 1), h = this.o.art.frames[n][3]; if (c.top <= 5 || c.top > 11) this.piece(n, c.top > 11 ? c.top * 18 - 104 : 41 + c.top * 18, (c.top > 11 || c.top > 3 && got('dryers') ? 39 : 53) - h); else if (tops < 2) this.piece(n, 149 + 14 * tops++, 36 - h); }
    { const r = this.sheet('cat_gray_sleep', this.t); if (r) ctx.drawImage(this.o.art.img, r[0], r[1], r[2], r[3], Math.round(192 - r[2] / 2), 37 - r[3], r[2], r[3]); }
    one('change_' + (S.jam || !S.works('change machine') ? 'jam' : 'ok')); one('soap_' + (S.soap <= 0 ? 'empty' : S.soap <= this.B.soap.full * .55 ? 'half' : 'full')); one('soap_note'); one('stairs'); if (this.has('sock_bin')) this.piece('sock_bin', 243, 53);
    // upstairs, where she lives
    const U = [], high = p => p.y < 14 && !p.on; for (const [n, z] of UP) U.push([z, U.length, () => one(n)]); U.push([1, 91, () => one(home ? 'flat_tv_on' : 'flat_tv_off')]); for (const p of all) if (high(p)) U.push([p.y + .2, 95, () => this.person(p)]); U.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(z => z[2]());
    // the room, back to front
    const Z = [], out = [], add = (z, f, o) => (o ? out : Z).push([z, Z.length + out.length, f]), fold = s => { const c = S.cust.find(q => q.stage === 'folding' && q.spot === s); return c ? 1 + Math.min(2, Math.floor(3 * (1 - c.useT / c.foldT))) : 0; };
    // the recliner, sorted like a person on her spot, so the counter covers its lower half. She's in it when she's been standing about there for a moment with nothing to do
    const mine = owns('laundry') && RC.img, inez = mine && S.staff.find(w => w.id === 'inez' && !w.desk), sat = !!inez && !inez.task && !inez.act && !inez.held && inez.st === 'stand' && (inez.idle || 0) > 1.2 && Math.abs(inez.x - CHAIR[0]) < 2 && Math.abs(inez.y - CHAIR[1]) < 2;
    if (mine) add(CHAIR[1] + .1, () => { const q = RC.j.anims.inez_recline, n = sat ? q.frames[still() ? 0 : Math.floor(this.t * q.fps) % q.frames.length] : 'recliner_back', r = RC.j.frames[n]; if (r) ctx.drawImage(RC.img, r[0], r[1], r[2], r[3], CHAIR[0] - 12, CHAIR[1] - 23, r[2], r[3]); });
    add(80, () => one(got('bell') ? 'counter2' : 'counter')); add(80.1, () => one(got('bell') ? 'bell2_' + (S.dingT != null && S.t - S.dingT < .45 && Math.floor((S.t - S.dingT) * 12) % 2 === 0 ? 1 : 0) : S.fx.some(f => f.kind === 'coin' && f.t < .3 && f.x > 200) ? 'bell_1' : 'bell_0')); add(80.2, () => { for (let i = 0; i < Math.min(3, S.ready.length); i++) if (got('bell')) this.piece('parcel', [232, 223, 228][i], [61, 62, 54][i]); else this.sack([210, 246, 254][i], [65, 74, 74][i], S.ready[i].col); });
    for (const n of [1, 2]) add(92, () => one(`table_${n}_${Math.min(3, fold(`table_${n}a`) + fold(`table_${n}b`))}`));
    add(76.5, () => one('chair_1')); for (let n = 2; n <= 5; n++) add(94.9, () => one('chair_' + n)); add(85.5, () => { const L = S.bags.filter(b => b.st === 'in'); one('cart'); for (let i = Math.min(7, L.length) - 1; i >= 0; i--) this.sack(190 + (i % 2) * 8 + (i > 3 ? 1 : 0), 77 - Math.floor(i / 2) * 5, L[i].deal ? 3 : L[i].col); });
    add(98, () => { if (sea === 'summer') { const r = this.sheet('fan_summer', spin); if (r) return void ctx.drawImage(this.o.art.img, r[0], r[1], r[2], r[3], 24, 86, r[2], r[3]); } one(sn('door_thing')); });
    for (const f of S.foams) add(74.5, () => this.foam(f, S)); add(117, () => one(sn('name_board')), true);
    for (const p of all) if (!high(p) && !(sat && p === inez)) add(p.on === 'ladder' ? 67 : p.on === 'door' ? Math.max(99, p.y) : p.y + .2, () => this.person(p), p.y > 99 || p.on === 'door');
    Z.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(z => z[2]());
    one(all.some(p => p.on === 'door') ? 'door_open' : 'door_closed'); if (S.open) one('door_sign_open');
    this.bgHas = true; this.outside(env, () => out.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(z => z[2]()));
    for (const f of S.fx) this.puff(f); this.lamps(env, shut, !!home, dim); this.sky(env); for (const p of all) this.emote(p); this.words(ctx, v, all); if (this.over) this.over(ctx, v);
  }
  // the soap opera, scene by scene. After the last one, a commercial
  scene(S) { const E = this.B.ups.show, t = S.show || 0, L = t >= E.end + E.hold ? E.ad : E.scenes; let a = t >= E.end + E.hold ? t - E.end - E.hold : t; for (const [n, secs, fps] of L) { if (a < secs) return fps ? n + '_' + (still() ? 0 : Math.floor(t * fps) % 2) : n; a -= secs; } return 'tv2_end'; }
  // too much soap: it keeps coming till somebody mops it
  foam(f, S) {
    const u = Math.min(1, .25 + f.t / 14), w = S.staff.find(q => q.doing === 'mop' && q.task && q.task.foam === f), k = w ? u * Math.max(.15, w.task.t / w.task.t0) : u, R = this.R.bind(this), n = Math.round(3 + 8 * k), hop = still() ? 0 : this.t;
    const dot = (x, y, r, a, b) => { R(x - r + 1, y - r, 2 * r - 2, 2 * r, a); R(x - r, y - r + 1, 2 * r, 2 * r - 2, a); if (r > 1) { R(x - r + 1, y - r + 1, 2 * r - 3, 2 * r - 3, b); if (r > 2) R(x - r + 1, y - r + 1, 1, 1, a); } }, L = []; for (let i = 0; i < n * 2; i++) { const a = i * 2.4 + f.id, d = Math.sqrt((i + .5) / n / 2); L.push([f.x + Math.cos(a) * d * 17 * k, 72 + Math.sin(a) * d * 4 * k, Math.max(1, Math.round((3.6 - d * 2.2) * Math.max(.5, k))), Math.sin(hop * 2 + i) > .7 ? 1 : 0]); }
    R(f.x - 17 * k, 72, 34 * k, 2, 'rgba(120,170,220,.45)'); for (const [x, y, r, l] of L.sort((a, b) => a[1] - b[1])) dot(Math.round(x), Math.round(y - r) - l, r, '#a9cdee', '#f4fbff'); if (k > .3) R(Math.round(f.x) - 3, 66 - Math.round(4 * k), 1, 1, '#ffffff');
  }
  lamps(env, shut, home, dim) {
    const c = this.ctx, one = n => { if (this.has(n)) this.piece(n); }, N = 'rgba(16,18,60,.58)'; if (shut) { c.fillStyle = N; c.fillRect(4, 24, 257, 74); } if (dim) one('glow_sign');
    if (S0(this, 'tv') && !shut && dim) { c.fillStyle = 'rgba(255,200,230,.13)'; c.fillRect(66, 44, 42, 6); c.fillRect(62, 50, 50, 30); }
    if (env.time === 'night' && !shut) one('glow_tubes'); if (env.time !== 'night' && !shut) return; if (home) one('flat_lamp'); else { c.fillStyle = N; c.fillRect(4, -32, 257, 36); }
  }
  sky(env) {
    const sn = env.weather === 'snow', P = this.pic, c = this.ctx; if (!sn && env.weather !== 'rain') return; c.fillStyle = sn ? '#fff' : 'rgba(200,220,255,.7)';
    for (let i = 0; i < 110; i++) { const j = i * i * 7 + i * 53, x = P.x + (j * 1.7 + this.t * (sn ? 6 : 14)) % P.w, h = P.y + (j * 3.1 + i * 11 + this.t * (sn ? 16 : 150)) % P.h; if (h < -47 || h > 104 || x > 266) c.fillRect(Math.round(x), Math.round(h), 1, sn ? 1 : 4); }
  }
}
