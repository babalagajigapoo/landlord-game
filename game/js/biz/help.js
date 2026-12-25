// Helping out: a short round on the floor of your own business, in the same picture you watch. Tap a bubble and you walk over and do it.
// Once a day, 1 energy. It feeds a few more people that day, and whoever's on the shift gets a little quicker for good (own.js, helped).
// Round has no drawing in it, so a robot can play it. The numbers are in data/biz/<id>.json under own.help, the words in <id>_lines.txt [menu]
import { S as SAVE } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as OWN from './own.js';
import { PARTS } from './sim.js';
import { INK } from '../pixel.js';

// everything somebody on the floor could be doing right now, for the jobs in the list
const LISTS = {
  line_front: S => { const x = PARTS.FIND.line_front(S); return x ? [['c' + x.cust.key, x]] : []; },
  seat_order: S => { const x = PARTS.FIND.seat_order(S); return x ? [['c' + x.cust.key, x]] : []; },
  called: S => S.orders.filter(o => o.state === 'called' && o.mode === 'serve' && !o.by && o.cust.seat2 && !o.cust.out).map(o => ['o' + o.n, { order: o, cust: o.cust, seat: o.cust.seat2 }]),
  cup: S => S.works('coffee') ? S.cust.filter(c => c.coffee && !c.coffeeOn && !c.pouring && c.seat2 && !c.out && c.order).map(c => ['u' + c.key, { cust: c, seat: c.seat2 }]) : [],
  dirty: S => S.B.seats.filter(q => q.dirty && !q.job && !q.by).map(q => ['s' + q.id, { seat: q }])
};
const idOf0 = (when, x) => when === 'called' ? 'o' + x.order.n : when === 'cup' ? 'u' + x.cust.key : when === 'dirty' ? 's' + x.seat.id : x.cust ? 'c' + x.cust.key : '';

// a business can bring its own list of chores (B.help: lists, id, good, letGo, at). Baek's does, in store.js
export class Round {
  // H: own.help. me: { name, lk } the player
  constructor(S, H, me) {
    this.X = S.B.help || {}; this.lists = this.X.lists || LISTS; this.idOf = this.X.id || idOf0; this.S = S; this.H = H; this.t = 0; this.left = H.secs; this.todo = []; this.did = {}; this.n = 0; this.seen = new Map(); this.over = false; this.last = null; this.kept = { busy: S.busy, talk: S.o.talk };
    this.jobs = S.B.jobs.filter(j => H.jobs[j.id]).map(j => Object.assign({}, j, { steps: (H.steps || {})[j.id] || j.steps }));
    if (this.X.begin) this.X.begin(S); const [x, y] = S.at(H.spot), w = this.w = S.mk(Object.assign({ id: 'me', roles: ['you'], skill: H.skill, hush: true }, me, { you: true, worker: true, rest: H.spot, speed: H.speed }), x, y);
    S.staff.push(w); S.take(w, H.spot); S.you = this; S.busy = Math.max(S.busy, H.busy); S.o.talk = false; this.look();
  }
  chores() { const out = []; for (const j of this.jobs) for (const [id, x] of (this.lists[j.when] || (() => []))(this.S)) out.push({ id, k: j.id, job: j, x }); return out; }
  look() { const T = this.S.t, now = this.open = this.over || this.left <= 0 ? [] : this.chores(), ids = new Set(now.map(c => c.id)); for (const c of now) if (!this.seen.has(c.id)) this.seen.set(c.id, T); for (const id of this.seen.keys()) if (!ids.has(id)) this.seen.delete(id); }
  // the others leave the floor to you for a few seconds, then do it themselves, so nobody goes hungry because you looked away
  leaves(j, x) { if (j.when === 'quiet') return true; if (!this.H.jobs[j.id] || this.left <= 0) return false; const t = this.seen.get(this.idOf(j.when, x)); return t == null || this.S.t - t < this.H.hold; }
  // you tapped it: it's yours, and it's next in line. -> 'ok', 'full' or 'gone'
  want(id) {
    if (this.over || this.left <= 0) return 'gone'; const c = this.chores().find(q => q.id === id); if (!c) return 'gone'; if (this.todo.length + (this.w.task ? 1 : 0) >= this.H.lined) return 'full';
    const k = Object.assign({ job: c.job, i: 0, ph: 'go', t: 0, id: c.id, k: c.k }, c.x), B = PARTS.BEGIN[c.job.when]; if (B) B(this.S, this.w, k); this.todo.push(k); this.look(); return 'ok';
  }
  good(k) { const w = this.w; if (k.cust && (k.cust.gone || k.cust.out)) return false; if (this.X.good) return this.X.good(this.S, k, w); return k.job.when === 'called' ? k.order.state === 'called' : k.job.when === 'dirty' ? !!k.seat.dirty : true; }
  letGo(k) { const w = this.w; if (this.X.letGo) return this.X.letGo(this.S, k, w); if (k.order && k.order.by === w) k.order.by = null; if (k.seat && k.seat.job === w) k.seat.job = null; if (k.cust) { const cup = k.job.when === 'cup'; if (!cup && k.cust.serving === w) k.cust.serving = null; if (cup && k.cust.pouring === w) k.cust.pouring = null; } }
  next() { while (this.todo.length) { const k = this.todo.shift(); if (this.good(k)) return k; this.letGo(k); } return null; }      // sim.js asks this when you've nothing in your hands
  tick(dt) {
    if (this.over) return; this.t += dt; const k = this.w.task;
    if (this.last && k !== this.last) { if (this.last.i >= this.last.job.steps.length) this.count(this.last.k); this.last = null; }
    if (k) this.last = k; this.look();
    if (this.left > 0) { this.left = Math.max(0, this.left - dt); if (this.left <= 0) { this.todo.splice(0).forEach(q => this.letGo(q)); this.grace = 4; this.look(); } }
    else if (!k || (this.grace -= dt) <= 0) this.end();                 // what's in your hands gets where it was going
  }
  count(k) { this.n++; this.did[k] = (this.did[k] || 0) + 1; this.fresh = true; }
  end() { if (this.over) return; this.over = true; if (this.w.task && this.w.task.k) this.count(this.w.task.k);      // (they still finish it, and it counts)
    const S = this.S; this.todo.splice(0).forEach(q => this.letGo(q)); S.you = null; S.busy = this.kept.busy; S.spawnT = Math.max(S.spawnT, this.H.lull); for (const c of S.cust) c.wait = 0;      // the crew gets a minute to catch up
    S.o.talk = this.kept.talk; this.w.off = true; this.w.skill = .6; this.open = []; }
  // the bubbles: what's waiting, and what you've lined up (1 is what you're doing now)
  marks() {
    const at = q => this.X.at ? this.X.at(this.S, q) : q.cust && !q.cust.gone ? [q.cust.x, q.cust.y - (q.cust.seat2 ? 18 : 24)] : [q.seat.plate[0], q.seat.plate[1] - 8], P = {}, m = (q, n, id, k) => ({ id, k, n, dish: q.order ? q.order.dish : q.dish, at: at(q) });
    const L = (this.w.task && this.w.task.k ? [this.w.task] : []).concat(this.todo); return this.open.map(c => m(this.X.at ? Object.assign({ job: c.job }, c.x) : c.x, 0, c.id, c.k)).concat(L.map((q, i) => m(q, i + 1, q.id, q.k)));
  }
}

const $ = id => document.getElementById(id);
export function installHelp(P, { esc, fill }) {
  const H = R => OWN.helpRules(R);
  // which round each place's Help out opens
  const ROUNDS = { diner: 'waitress', store: 'putback', laundry: 'badwheel', wash: 'dripdry', club: 'coats' };
  // the first "3 of 14" on the end card, as eighths (or whatever help.full is) of a whole round: 0 for nothing done, at least 1 for anything
  const share = (res, full) => { for (const r of res.rows || []) { const m = /^(\d+) of (\d+)$/.exec(String(r[1])); if (m && +m[2]) return +m[1] ? Math.max(1, Math.round(full * +m[1] / +m[2])) : 0; } return 0; };
  // the button, next to "Work a shift". Only when the place is yours and it's open
  P.helpHtml = function (b) {
    const { R, menu: M } = b.Z, why = OWN.canHelp(R.id); if (why == null || !b.sim.open) return '';
    return `<div class="bizshift"><div class="sub">${esc(M.help_sub)}</div><button class="btn green wide" id="bizHelpGo" ${why ? 'disabled' : ''}>${why === 'done' ? esc(M.help_done) : `${esc(why ? M.tired : M.help)} · ${H(R).energy}⚡`}</button></div>`;
  };
  P.helpTaps = function (b) { const e = $('bizHelpGo'); if (e) e.onclick = () => this.startHelp(); };

  P.startHelp = function () {
    const b = this.biz, R = b && b.Z.R; if (!b || this.bizHelp || this.inShift || OWN.canHelp(R.id) !== '' || !b.sim.open) return; this.setBizSheet(false);
    if (ROUNDS[R.id]) return this.startRound(b, R, ROUNDS[R.id]);      // each place's help-out is one of Sawyer's rounds (2026-12-23); the old tap-the-bubbles one stays for anything without
    uk.sfx('shop_bell', { vol: .5 });
    const me = SAVE.me && SAVE.me.look, r = new Round(b.sim, H(R), { name: (me && me.name) || 'You', lk: me ? { look: Object.assign({}, me, { dressed: true }) } : undefined });
    if (!me) delete r.w.lk; this.bizHelp = { b, r, spots: [], pops: [] }; this.quiet = true; $('notifs').innerHTML = ''; $('peek').classList.remove('on'); const w = $('bizwrap'), el = document.createElement('div'); el.id = 'bizHelp'; w.appendChild(el); w.classList.add('helping'); document.body.classList.add('biz-helping');
    const tap = document.createElement('div'); tap.id = 'bizTap'; $('bizTop').appendChild(tap); tap.addEventListener('pointerdown', e => { e.preventDefault(); const q = tap.getBoundingClientRect(); this.helpTap(e.clientX - q.left, e.clientY - q.top); });
    const M = b.Z.menu, tiles = Object.entries(H(R).jobs).filter(([k]) => r.jobs.some(j => j.id === k)).map(([k, q]) => `<span class="bhTile" data-k="${k}"><i></i><b>0</b><span>${esc(M['help_' + k] || '')}</span></span>`).join('');
    el.innerHTML = `<div class="bhTime"><i></i></div><div class="bhSay">${esc(M.help_tap)}</div><div class="bhTiles">${tiles}</div><button class="btn gray wide" id="bhStop">${esc(M.help_stop)}</button>`;
    el.querySelectorAll('.bhTile').forEach(e => { const n = H(R).jobs[e.dataset.k], c = pic(b.view, n === '$dish' ? 'plate_egg' : n === '$goods' ? 'icon_household' : n, 3); if (c) e.querySelector('i').replaceWith(c); });
    $('bhStop').onclick = () => this.stopHelp(); b.view.tagged = null; b.view.aim = () => aim(b.view, H(R)); b.view.over = (ctx, v) => bubbles(this, ctx, v); this.bizLayout();
  };
  // Sawyer's help-out rounds (js/fix/<g>.js), opened the way a shift is (screen.js workFixShift). 1 energy and half an hour as before, no cash for you.
  // The diner's waitress round counts the groups you looked after (R.done, 8 to 12), never R.n; the tips go in the crew's jar, the end card says so.
  // The other four count the share of the job you got through ("3 of 14" on the card) as that many eighths of a full round (help.full), so a perfect
  // round feeds and teaches exactly what the old round's best did. Level 0..3 in the save (bizHelp.<id>), up one after a B or better.
  // The diner's stove: whoever's cooking on this shift, never Hal (it gives Lonnie). None of the four new ones draws you, so they take no look
  P.startWaitress = function (b, R) { return this.startRound(b, R, 'waitress'); };
  P.startRound = async function (b, R, g) {
    const all = SAVE.bizHelp = SAVE.bizHelp || {}, d = all[R.id] = Object.assign({ level: 0, n: 0 }, all[R.id]);
    const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.inShift = true; this.quiet = true; let res = null, FR = null;
    try {
      let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      const [F, M] = await Promise.all([import('../fix/frame.js'), import('../fix/' + g + '.js')]); FR = F; try { (await import('../sound_hooks.js')).patchFix(FR); } catch (e) {}
      FR.Snd._game = g; const level = Math.max(0, Math.min(3, d.level | 0)); if (M.cardFor) M.cardFor(level, false);
      const ck = g === 'waitress' && (b.sim.staff || []).find(w => !w.you && w.id !== 'hal' && ((w.roles || []).includes('cook') || w.job === 'cook'));
      const o = { root, level, help: false, left, reduceMotion: uk.still(), sound: !(SAVE.settings && SAVE.settings.sfx === false), season: G.seasonNow(), look: SAVE.me && SAVE.me.look, house: this.house, cook: ck ? Object.assign({ id: ck.id }, ck.lookId != null ? { lookId: ck.lookId } : null) : null, again: false, doneLabel: 'Done', say: (q, r) => M.closing(r, {}), test: this.fixTest || null };
      if (this.fixTest && this.fixTest.opts) this.fixTest.opts(o, { id: R.id, g });
      res = await FR.play(M, o);
    } catch (e) { console.error('help', e); res = { quitAt: 'broke' }; }
    if (FR) FR.Snd._game = null; root.remove(); this.inShift = false; this.quiet = false;
    const n = res && res.quitAt !== 'start' && res.quitAt !== 'broke' ? (g === 'waitress' ? res.done | 0 : share(res, H(R).full || 8)) : 0;
    if (n) { if (b.sim && b.sim.chat) b.sim.chat.tell('help'); OWN.helped(R.id, n); G.passTime(H(R).minutes); G.spendEnergy(H(R).energy); d.n++; if (['B', 'A', 'S', 'S+'].includes(res.grade) && d.level < 3) d.level++; G.save(); }
    if (this.refresh) this.refresh(); if (this.renderBiz) this.renderBiz(); return res;
  };
  // every frame, from the screen's loop
  P.helpTick = function (dt) {
    const h = this.bizHelp; if (!h || h.end) return; const r = h.r, el = $('bizHelp'); r.tick(Math.min(.1, dt)); if (!el) return;
    el.querySelector('.bhTime i').style.width = (100 * r.left / r.H.secs).toFixed(1) + '%';
    if (r.fresh) { r.fresh = false; uk.sfx('tick', { vol: .5 }); if (r.n === 1) el.querySelector('.bhSay').textContent = h.b.Z.menu.help_on; el.querySelectorAll('.bhTile').forEach(e => { e.querySelector('b').textContent = r.did[e.dataset.k] || 0; }); }
    if (r.over) this.stopHelp();
  };
  // a tap goes to the nearest bubble, or whoever's under it
  P.helpTap = function (x, y) {
    const h = this.bizHelp; if (!h || h.end) return; let best = null, bd = 34; for (const s of h.spots) { const d = Math.min(Math.hypot(s.x - x, s.y - y), Math.hypot(s.px - x, (s.py - y) * .8) + 6); if (!s.n && d < bd) { bd = d; best = s; } } if (!best) return;
    const got = h.r.want(best.id); if (got === 'ok') uk.sfx('flip', { vol: .4 }); else if (got === 'full') { uk.sfx('nope', { vol: .4 }); $('bizHelp').querySelector('.bhSay').textContent = h.b.Z.menu.help_full; }
  };
  // time's up, or you've had enough. What you did counts either way; if you did nothing it costs nothing and you can try again
  P.stopHelp = function (away) {
    const h = this.bizHelp; if (!h || h.end) return; const b = h.b, r = h.r, M = b.Z.menu, el = $('bizHelp'); r.end(); h.end = true; const t = $('bizTap'); if (t) t.remove(); b.view.over = null; let res = null;
    if (r.n) { res = OWN.helped(b.Z.R.id, r.n); G.passTime(H(b.Z.R).minutes); G.spendEnergy(H(b.Z.R).energy); G.save(); if (this.refresh) this.refresh(); }
    if (away) return this.endHelp(); uk.sfx(r.n ? 'stamp' : 'tick', { vol: .5 }); const names = res && res.names, and = names && names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names && names[0];
    const say = !r.n ? [M.help_none] : [fill(r.n === 1 ? M.help_did1 : M.help_did, { n: r.n }), res.fed ? fill(res.fed === 1 ? M.help_fed1 : M.help_fed, { n: res.fed }) : '', res.crew.length ? fill(M.help_crew, { names: and }) : ''].filter(Boolean);
    el.innerHTML = `<h2>${esc(r.n ? M.help_end : M.help_end0)}</h2>${say.map(s => `<div class="sub bhLine">${esc(s)}</div>`).join('')}<button class="btn green wide" id="bhOk">${esc(M.help_ok)}</button>`; $('bhOk').onclick = () => { uk.sfx('tick', { vol: .5 }); this.endHelp(); };
  };
  P.endHelp = function () {
    const h = this.bizHelp; if (!h) return; this.bizHelp = null; this.quiet = false; const el = $('bizHelp'); if (el) el.remove(); $('bizwrap').classList.remove('helping'); document.body.classList.remove('biz-helping'); const v = h.b.view; v.aim = v.over = null; v.home(); this.bizLayout();
    const q = this.textQueue.splice(0); if (q.length) setTimeout(() => this.showTexts(q), 600);
  };
  const bizLayout = P.bizLayout; P.bizLayout = function () { const r = bizLayout.apply(this, arguments), e = $('bizHelp'); if (e) e.style.top = $('bizTop').style.height; return r; };      // the panel starts where the picture ends
  // anything that takes you off this screen ends the round first
  const setScreen = P.setScreen; P.setScreen = function (s) { if (this.bizHelp && s !== 'biz') { if (this.bizHelp.end) this.endHelp(); else this.stopHelp(true); } return setScreen.apply(this, arguments); };
}
// how tall the picture is while you help: wide enough for the whole floor, and room for the panel under it
export const helpTop = (w, h, H) => Math.round(Math.max(200, Math.min(h - 296, w / H.wide * H.tall)));
const aim = (V, H) => { const v = V.v; v.tw = null; v.z = Math.max(v.minZ, v.W / H.wide); [v.cx, v.cy] = V.world(V.B.help && V.B.help.eye ? V.B.help.eye(V.sim) : H.eye[0], v.H / v.z < H.tall - 2 ? H.low : H.eye[1]); v.clamp(); };
// one of Mabel's pieces, by itself, a few times bigger
const pic = (view, n, k) => { const A = view.o.art, r = A && A.frames && A.frames[n]; if (!r) return null; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = r[2]; c.height = r[3]; x.drawImage(A.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); c.style.width = r[2] * k + 'px'; c.style.height = r[3] * k + 'px'; return c; };
function bubbles(ui, ctx, v) {
  const h = ui.bizHelp; if (!h || h.end) return; const V = h.b.view, A = V.o.art, H = h.r.H, k = v.dpr, u = Math.max(1, Math.round(k * 2)), w = 36, still = uk.still(), out = [];
  for (const m of h.r.marks().sort((a, b) => b.n - a.n || a.at[0] - b.at[0])) {
    const [px, py] = v.ws(...V.world(m.at[0], m.at[1])); let x = Math.max(w / 2 + 3, Math.min(v.W - w / 2 - 3, px)), y = py - w / 2 - 5; for (let g = 0; g < 6; g++) { const o = out.find(o => Math.abs(o.x - x) < w + 1 && Math.abs(o.y - y) < w + 1); if (!o) break; y = o.y - w - 2; }
    y = Math.max(w / 2 + 3, y); out.push({ id: m.id, n: m.n, x, y, px, py: py + 14, m });
  }
  h.spots = out;
  { const p = h.r.w, [x, y] = v.ws(...V.world(p.x, p.y - 26)), X = Math.round(x * k), Y = Math.round((y + (still ? 0 : Math.sin(V.t * 6))) * k); for (const [q, col] of [[1, INK], [0, '#a8dc6e']]) for (let i = 0; i < 4; i++) { ctx.fillStyle = col; const s = (4 - i) * u; ctx.fillRect(X - s - q * u, Y + (i - 4) * u - q * u, 2 * s + 2 * q * u, u * (1 + 2 * q)); } }      // the green arrow is over you
  for (const o of out.slice().sort((a, b) => b.y - a.y)) {
    const m = o.m, s = w * k, bob = m.n || still ? 0 : Math.round(Math.sin(V.t * 5 + o.px) * 1.5) * k, x = Math.round((o.x - w / 2) * k), y = Math.round((o.y - w / 2) * k + bob), R = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(a), Math.round(b), Math.round(c), Math.round(d)); };
    if (o.py - o.y < 60) { const tx = Math.max(x + 3 * u, Math.min(x + s - 3 * u, o.px * k)); R(tx - 2 * u, y + s, 4 * u, u, INK); R(tx - u, y + s + u, 2 * u, u, INK); }
    R(x + u, y, s - 2 * u, s, INK); R(x, y + u, s, s - 2 * u, INK); R(x + u, y + u, s - 2 * u, s - 2 * u, m.n === 1 ? '#a8dc6e' : m.n ? '#ffd23f' : '#fffdf6'); R(x + u, y + s - 2 * u, s - 2 * u, u, 'rgba(43,35,64,.14)');
    const n = H.jobs[m.k] === '$dish' ? 'plate_' + m.dish : H.jobs[m.k] === '$goods' ? 'icon_' + ((h.b.Z.B.goods[m.dish] || {}).icon || m.dish) : H.jobs[m.k], r = A && A.frames && A.frames[n]; if (r) { const z = Math.max(1, Math.min(Math.floor(24 * k / r[2]), Math.floor(22 * k / r[3]))); ctx.drawImage(A.img, r[0], r[1], r[2], r[3], Math.round(x + (s - r[2] * z) / 2), Math.round(y + (s - r[3] * z) / 2), r[2] * z, r[3] * z); }
    if (m.n) { const d = 15 * k, X = x + s - d + 3 * k, Y = y - 4 * k; R(X, Y, d, d, INK); ctx.fillStyle = '#fff'; ctx.font = `${Math.round(14 * k)}px KP, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.n, X + d / 2, Y + d / 2 + k); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; }
  }
}
