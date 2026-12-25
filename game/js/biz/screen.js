// The screen for a business seen from the side: < Map, zoom, the arrow at the bottom and its menu. Hooked in with install(UI), once.
// It runs only while you're looking. Come back the same hour and it picks up where it was; otherwise it plays the last two minutes fast first.
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as ME from '../me.js';
import { setBubbleAvoid } from '../pixel.js';
import { Sim } from './sim.js';
import { BizView } from './view.js';
import { loadBiz, tagFor, backdrop } from './data.js';
import * as TOWN from './town.js';
import * as OWN from './own.js';
import { installStaff } from './staff.js';
import { installHelp, helpTop } from './help.js';
import { installShelf } from './shelfui.js';
import { installDeals } from './dealsui.js';
import { installSigns } from './signsui.js';
import { installProgram } from './programui.js';
import { installBuy } from './buyui.js';
import { installArcade } from '../arcade/room.js';
import * as CLOT from './clublot.js';
import * as HD from '../hoods.js';
import { installUps } from './upsui.js';
import * as LV from '../levels.js';
import * as UP from './ups.js';
import { UpTalk } from './uptalk.js';
import { at as songAt, setLevel } from '../audio.js';
import * as MIX from '../mix.js';

const money = n => G.fmtMoney(n);
const LOTS = { shop_diner: 'diner', shop_store: 'store', shop_mart: 'store', shop_laundry: 'laundry', shop_car_wash: 'wash', nb_club: 'club' };           // which building on the map opens which business. (Baek's gift counter has always been at the Mart lot)
// a "Work a shift" game for a business: SHIFTS.store = { play: (ui, lot) => Promise, stats: () => ({ shifts, level, best }) }. The button shows up once there's one here
export const SHIFTS = {};
const $ = id => document.getElementById(id), esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MENUS = ['houses', 'estate', 'crew', 'business', 'messages', 'thread', 'me', 'creator', 'todo'], fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o[k] == null ? '' : o[k]);
const clock = h => `${((h + 11) % 12) + 1}${h % 24 < 12 ? 'am' : 'pm'}`, kept = {};
// a shift from js/fix: 3 energy like the diner's; pay is the business's day wage times the grade (a bad shift still pays something), B or better and they give you busier days (level 0 to 3)
const SHIFT_EN = 3, SHIFT_PAY = { store: 50, club: 50, wash: 50, laundry: 50 }, GRADE_ORDER = ['F', 'D', 'C', 'B', 'A', 'S', 'S+'], GRADE_PAY = [.3, .6, .8, 1, 1.2, 1.4, 1.6];

function build(ui) {
  if ($('bizwrap')) return;
  if (!document.querySelector('link[data-biz]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.biz = '1'; l.href = 'css/biz.css'; l.onload = () => { if (ui.screen === 'biz') ui.bizLayout(); }; document.head.appendChild(l); }
  const w = document.createElement('section'); w.id = 'bizwrap'; w.className = 'view hidden';
  w.innerHTML = '<div id="bizTop"><canvas id="bizCanvas"></canvas><button id="bizZoom" class="zbtn" aria-label="Zoom"></button><button id="bizBack" class="hback">&#9664; Map</button><button id="bizBuy" class="hback" style="display:none"></button></div><div id="bizSheet"><button id="bizArrow" aria-label="Menu"><i></i></button><div id="bizPanel" class="panel"></div></div>';
  $('stage').insertBefore(w, $('phoneBtn'));
  $('bizBack').onclick = () => { uk.sfx('tick', { vol: .5 }); ui.closeBiz(); };
  $('bizZoom').onclick = () => { uk.sfx('tick', { vol: .5 }); if (ui.biz) ui.biz.view.zoomBtn(); };
  $('bizBuy').onclick = () => { uk.sfx('flip', { vol: .5 }); ui.openShop('baek'); };
  // the arrow is a plain button: tap it. It sits clear of the bottom of the phone, where a swipe closes the app (see biz.css)
  $('bizArrow').onclick = () => ui.setBizSheet(!ui.bizOpen);
  const sh = $('bizSheet'); let sw = null;           // the open menu can also be flicked down by its top edge
  sh.addEventListener('pointerdown', e => { sw = ui.bizOpen && e.clientY - sh.getBoundingClientRect().top < 70 ? { y: e.clientY, t: performance.now() } : null; });
  sh.addEventListener('pointerup', e => { if (sw && e.clientY - sw.y > 40 && performance.now() - sw.t < 700) ui.setBizSheet(false); sw = null; });
  window.addEventListener('resize', () => { if (ui.screen === 'biz') ui.bizLayout(); });
}

export function install(UI) {
  const P = UI.prototype; OWN.load(); installStaff(P, { $, esc, fill, money }); installShelf(P, { $, esc, fill, money }); installDeals(P, { $, esc, fill, money }); installSigns(P, { $, esc }); installProgram(P, { $, esc, fill, money }); installUps(P, { $, esc, fill, money });
  if (!SHIFTS.diner) SHIFTS.diner = { play: (ui, lot) => ui.workShift(lot), ready: ui => !!ui.diner, stats: () => S.diner || {} };
  // the shifts from js/fix (Sawyer's games): the corner store's, the car wash's, the laundromat's (Spin Cycle) and the club's (nothing on the map opens the club yet, LOTS)
  // which game: own.shift_game in the business's own file, when it has one (the club's is The Health Bar; empty would mean no button), otherwise the one named here
  const gameOf = (id, g) => { const o = (OWN.rules(id) || {}).own || {}; return 'shift_game' in o ? o.shift_game : g; };
  for (const [id, g] of [['store', 'bag'], ['club', ''], ['wash', 'arches'], ['laundry', 'spin']]) if (!SHIFTS[id]) SHIFTS[id] = { game: () => gameOf(id, g), ready: () => !!gameOf(id, g), play: (ui, lot) => gameOf(id, g) ? ui.workFixShift(id, gameOf(id, g), lot) : Promise.resolve(null), stats: () => { const d = (S.bizShift || {})[id]; return d ? Object.assign({}, d, { level: (d.level | 0) + 1 }) : {}; } };
  P.workFixShift = async function (id, g, lot) {
    if (this.inShift || !G.spendEnergy(SHIFT_EN)) return;
    const M = (this.biz && this.biz.id === id && this.biz.Z.menu) || {}, d = (S.bizShift = S.bizShift || {})[id] = Object.assign({ shifts: 0, level: 0, best: 0 }, (S.bizShift || {})[id]);
    const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.inShift = true; this.quiet = true; let R = null, FR = null;
    try {
      let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      const [F, GM] = await Promise.all([import('../fix/frame.js'), import('../fix/' + g + '.js')]); FR = F; try { (await import('../sound_hooks.js')).patchFix(FR); } catch (e) {}
      FR.Snd._game = g; const level = Math.max(0, Math.min(3, d.level | 0)); if (GM.cardFor) GM.cardFor(level, false);
      const o = { root, level, help: false, left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false), season: G.seasonNow(), say: (q, r) => GM.closing ? GM.closing(r, {}) : null, again: false, doneLabel: 'Done', test: this.fixTest || null };
      if (this.fixTest && this.fixTest.opts) this.fixTest.opts(o, { id, g, lot });
      R = await FR.play(GM, o);
    } catch (e) { console.error('shift', e); R = { quitAt: 'broke' }; }
    if (FR) FR.Snd._game = null;
    root.remove(); this.inShift = false; this.quiet = false;
    if (R.quitAt === 'start' || R.quitAt === 'broke') { G.spendEnergy(-SHIFT_EN); G.save(); this.refresh(); if (M.shift_back) this.toast(M.shift_back); return R; }
    if (R.quitAt === 'middle') { G.passTime(60); G.save(); this.refresh(); if (M.shift_left) this.toast(M.shift_left); return R; }
    const gi = Math.max(0, GRADE_ORDER.indexOf(R.grade)), pay = Math.round((SHIFT_PAY[id] || 50) * GRADE_PAY[gi]);
    d.shifts++; d.best = Math.max(d.best || 0, pay); G.addCash(pay);
    G.did('worked_' + id, { grade: R.grade, pay }); LV.addXP(5, 'shifts'); G.passTime(120);
    const up = gi >= 3 && d.level < 3; if (up) d.level++;
    G.save(); this.refresh();
    this.toast(fill(OWN.owns(id) ? M.shift_paid_own : M.shift_paid, { grade: R.grade, pay: money(pay) }) || money(pay), 'good', 'coin');
    if (up && M.shift_up) setTimeout(() => this.toast(fill(M.shift_up, { level: d.level + 1 })), 900);
    const q = this.textQueue && this.textQueue.splice(0); if (q && q.length) setTimeout(() => this.showTexts(q), 600);
    return R;
  };
  const tapLot = P.tapLot; P.tapLot = function (l) { const id = l && LOTS[l.id]; if (id && (id !== 'club' || CLOT.on()) && !(HD.looking() && HD.hoodOf(l.id) === HD.current())) return this.openBiz(id, l); return tapLot.apply(this, arguments); };      // (the dance club's lot is empty till it's switched on)

  P.openBiz = async function (id, lot) {
    if (this.bizComing || (this.screen === 'biz' && this.biz && this.biz.id === id)) return; this.bizComing = true;
    let Z; try { Z = await loadBiz(id); } catch (e) { console.error('business', e); }
    if (Z) try { await Promise.race([backdrop(Z.R).ready(TOWN.env()), new Promise(r => setTimeout(r, 4000))]); } catch (e) { /* the plain one, then */ }      // the big picture first
    this.bizComing = false; if (!Z) return id === 'diner' ? this.dinerCard(lot || G.lot('shop_diner')) : id === 'store' ? this.openShop('baek') : tapLot.call(this, lot || G.lot(id === 'wash' ? 'shop_car_wash' : 'shop_laundry'));
    const t0 = performance.now(), go = () => { try { this.startBiz(id, Z, lot); } catch (e) { console.error('business', e); this.closeBiz(true); } };
    if (this.cloudTo) return this.cloudTo(go, () => ME.ready() || performance.now() - t0 > 4000); go();
  };
  // once you've bought something for the diner, people talk about it (uptalk.js). Only while you're watching, and only somebody you can see
  const chatty = b => {
    const R = b.Z.R, own = OWN.owns(R.id) && UP.hasUps(R) ? OWN.rec(R.id) : null; if (!own || !UP.any(own) || !b.sim.setUps || b.sim.chat) return;
    b.sim.chat = new UpTalk(b.sim, { R, own: () => OWN.rec(R.id), day: () => S.day, hour: () => G.hour(), save: () => G.save(), sees: p => b.view.sees(p.x, p.y - 12), name: OWN.firstName, homeBy: OWN.HOME_BY, over: () => { const L = OWN.lastNight(R.id); return L[Math.floor(Math.random() * L.length)] || null; } }); b.sim.chat.on = false;
  };
  P.startBiz = function (id, Z, lot) {
    build(this); const T = TOWN.today(Z.R), now = performance.now(), old = kept[id]; let b = this.biz = old && old.Z === Z ? old : null;
    if (!b) {
      b = this.biz = kept[id] = { id, Z, lot };
      b.view = new (Z.View || BizView)($('bizCanvas'), Z.B, { art: Z.art, bg: backdrop(Z.R), env: TOWN.env, song: songAt, looks: TOWN.looksOf(this.house, Z.art), tag: p => tagFor(b.sim, p, Z.tag, Z.B), onTap: p => { if (p && b.sim.spotted && !this.bizHelp) b.sim.spotted(p); } });
    }
    // the same day with the same people: carry on from where it was. A new day, or somebody new: start over and catch up
    if (b.sim && b.key === T.key && b.team === T.team && b.sim.open === T.open) { b.sim.busy = T.busy; b.sim.run(Math.max(0, Math.min(90, (now - b.at) / 1000))); }
    else { b.sim = new (Z.Sim || Sim)(Z.B, { seed: T.seed, slots: T.slots, deals: T.deals, signs: T.signs, staff: T.staff, menu: T.menu, ups: T.ups, broken: T.broken, busy: T.busy, open: T.open, desk: T.desk, lines: Z.say, next: Z.next ? Z.next() : TOWN.walkIns(() => G.hour()), program: T.program, phase: T.phase, hour: () => G.hour(), club: Z.club, owned: OWN.owns(id) }); b.key = T.key; b.team = T.team; if (b.sim.walkIn) b.sim.walkIn(G.hour()); else b.sim.run(T.open ? 120 : 1); }
    chatty(b); b.view.sim = b.sim; b.sim.heard.length = 0; { const e = $('bizBuy'); e.textContent = Z.menu.buy || ''; e.style.display = Z.menu.buy && b.sim.open ? '' : 'none'; } b.at = now; b.fed0 = b.sim.count.served; b.left0 = b.sim.count.walked; this.bizOpen = false; $('bizwrap').classList.remove('sheet-open'); this.setScreen('biz'); b.view.home(); this.bizLayout(); this.renderBiz(); this.bizLoop();
  };
  P.closeBiz = function (quick) { this._bizUnder = null; const go = () => { this.setScreen('map'); }; if (this.biz) this.biz.at = performance.now(); if (quick || !this.cloudTo) return go(); this.cloudTo(go); };

  // any other screen puts this one away. A menu opened from here (the phone, say) comes back here when it closes
  const setScreen = P.setScreen; P.setScreen = function (s) {
    const was = this.screen; if (s !== 'biz' && was === 'biz' && this.biz) { this.biz.at = performance.now(); this._bizUnder = MENUS.includes(s) ? this.biz.id : null; }
    if (s === 'map' && this._bizUnder && MENUS.includes(was) && this.biz) { const b = this.biz; this._bizUnder = null; b.sim.run(Math.max(0, Math.min(90, (performance.now() - b.at) / 1000))); b.sim.heard.length = 0; const r = setScreen.call(this, 'biz'); show(this, true); this.bizLayout(); this.renderBiz(); this.bizLoop(); return r; }
    if (s !== 'biz' && !MENUS.includes(s)) this._bizUnder = null;
    const r = setScreen.apply(this, arguments); show(this, s === 'biz'); return r;
  };
  const show = (ui, on) => { const w = $('bizwrap'); if (w) w.classList.toggle('hidden', !on); sound(on, ui); };
  // ---- sounds: only what's on screen, softer from far away, one at a time and never the same one twice in a few seconds
  const QUIET = { shop_bell: .4, door: .3, register: .35, plates: .3, cutlery: .4, coffee: .4, set_down: .22, order_bell: .2, coin_drop: .3, mixer: .5, toaster_pop: .5, glass_door: .5 }, FILE = { door: 'door_close' };
  const quiet = ui => (ui.biz.Z.R.sounds || {}).quiet || QUIET;
  const loops = ui => { const b = ui.biz, O = (b.Z.R.sounds || {}).loops; if (O) return Object.fromEntries(Object.entries(O).map(([n, v]) => [n, (b.sim.loopOn ? b.sim.loopOn(n) : b.sim.works('cooler')) ? v * b.view.near() : 0])); const k = b.view.near(), M = b.Z.R.machines || {}, sp = b.Z.B.spots, on = f => Object.keys(b.sim.cooking).some(s => f(s) && sp[s] && b.view.sees(sp[s][0], sp[s][1])), hot = on(s => s !== M.toaster && s !== M.fryer), song = juke(b);
    return b.sim.open ? Object.assign({ diner_loop: .7 * k }, hot ? { grill_loop: .55 * k } : {}, on(s => s === M.fryer) ? { fryer_bubble: .6 * k } : {}, b.sim.ups && b.sim.ups.has('sign') && TOWN.env().time === 'night' ? { neon_buzz: .5 * k } : {}, song ? { [song]: .9 * k } : {}) : { diner_loop: 0 }; };
  // the jukebox: one of its three songs each time somebody puts a coin in, never the same one twice running. Only that one is loaded, and the last one is let go of.
  // While it plays the game's own music waits (it goes on from where it was after). It's music: the Music slider turns it down too
  const SONGS = ['jukebox_A', 'jukebox_B', 'jukebox_C'];
  const juke = b => { const s = b.sim, on = s.open && s.juke > 0 && s.ups && s.ups.has('juke'); if (on && (!b.song || s.juke > b.jukeWas + 1)) { const L = SONGS.filter(n => n !== b.lastSong); b.song = b.lastSong = L[Math.floor(Math.random() * L.length)]; } if (!on) b.song = null; b.jukeWas = s.juke; for (const n of SONGS) if (n !== b.song) uk.SND.forget(n); return b.song; };
  let hushed = false; const wait = on => { if (on) { hushed = true; setLevel(0); } else if (hushed) { hushed = false; setLevel(MIX.level('music'), () => uk.SND.state.ctx); } };
  const sound = (on, ui) => { try { const N = uk.SND; if (on && ui && ui.biz) { N.need([...(Object.keys((ui.biz.Z.R.sounds || {}).loops || { diner_loop: 1, grill_loop: 1 })), ...Object.keys(quiet(ui)).map(n => FILE[n] || n)]); N.scene('biz', (ui.biz.loops = loops(ui))); if (ui.biz.song) N.need([ui.biz.song]); wait(!!ui.biz.song && N.playing().includes(ui.biz.song)); } else { N.scene('biz', null); wait(false); if (ui && ui.biz) ui.biz.song = null; if (ui && ui.biz) ui.biz.loops = null; } } catch (e) { /* no sound */ } };
  const length = n => { try { const N = uk.SND, r = N.resolve(n); return r ? Math.max(...r.e.files.map(f => (N.state.buf[f] || {}).duration || .8)) : .3; } catch (e) { return .8; } };
  const hear = (ui, now) => {
    const b = ui.biz, H = b.sim.heard.splice(0), last = b.lastSound || (b.lastSound = {}); if (!H.length) return;
    for (const [n, x, y] of H) {
      if (n === 'vending') { if (now - (last[n] || -1e9) > 5000 && b.view.sees(x, y - 8)) { last[n] = now; uk.sfx(n, { vol: (quiet(ui)[n] || .3) * b.view.near(), delay: 450, by: 'biz' }); } continue; }   // (the can comes down right after the coin, so it doesn't wait its turn)
      if (now < (b.soundTill || 0)) return; if (now - (last[n] || -1e9) < 5000 || !b.view.sees(x, y - 8)) continue; const f = FILE[n] || n; uk.sfx(f, { vol: (quiet(ui)[n] || .3) * b.view.near(), by: 'biz' }); last[n] = now; b.soundTill = now + length(f) * 1000 + 150; }
  };

  // somebody hired or let go, a shift change, opening time: the people behind the counter follow
  P.bizTeam = function (T) {
    const b = this.biz; if (!b || !b.sim) return; chatty(b); T = T || TOWN.today(b.Z.R);
    if (T.team !== b.team) { b.team = T.team; b.sim.setStaff(T.staff); } if (b.sim.o) { b.sim.o.deals = T.deals; b.sim.o.signs = T.signs; if (T.ups && b.sim.setUps) { b.sim.setUps(T.ups); b.sim.menuAll = T.menu; b.key = T.key; } } if (T.open !== b.sim.open) b.sim.setOpen(T.open);
  };
  P.setBizSheet = function (on) { this.bizOpen = !!on; if (!on) this.bizHiring = this.bizPicking = this.bizSwap = this.bizUps = this.bizBoard = null; $('bizwrap').classList.remove('hiring', 'one'); $('bizwrap').classList.toggle('sheet-open', !!on); uk.sfx(on ? 'flip' : 'tick', { vol: .5 }); if (on) this.renderBiz(); this.bizLayout(); };
  P.bizLayout = function () {
    const w = $('bizwrap'), top = $('bizTop'), sh = $('bizSheet'); if (!w || !this.biz) return;
    top.style.height = this.bizHelp ? helpTop(w.clientWidth, w.clientHeight, this.bizHelp.r.H) + 'px' : this.bizOpen ? Math.max(160, w.clientHeight - sh.offsetHeight + 12) + 'px' : '100%';
    const fit = () => { if (this.biz && this.screen === 'biz') this.biz.view.resize(); }; fit(); if (!uk.still() && !this.test) { const t0 = performance.now(), st = () => { fit(); if (performance.now() - t0 < 320) requestAnimationFrame(st); }; requestAnimationFrame(st); } setTimeout(fit, 340);
  };
  P.renderBiz = function () {
    const el = $('bizPanel'), b = this.biz; if (!el || !b) return; if (this.bizHiring) return this.renderHire(); if (this.bizPicking) return this.renderPick(); if (this.bizBoard) return this.renderBoard(); if (this.bizUps) return this.renderUps(); const { R, menu: M, B } = b.Z, sim = b.sim, W0 = SHIFTS[R.id], W = W0 && W0.game && !W0.game() ? null : W0, d = Object.assign({ shifts: 0, level: 1, best: 0 }, W && W.stats ? W.stats() : {}), g = x => B.goods[x].name;
    const can = sim.menuAll.filter(x => sim.canMake(x)), no = sim.menuAll.filter(x => !sim.canMake(x)), fed = sim.count.served - b.fed0, left = sim.count.walked - b.left0, tired = S.energy < 3, did = (S.workedOn || {})[R.id] === S.day, ok = !!W && (!W.ready || W.ready(this)), shelf = R.kind === 'shop';
    const row = (k, v) => v ? `<div class="bizrow"><span class="sub">${esc(k)}</span><b>${esc(v)}</b></div>` : '';
    const state = sim.open ? (OWN.closes(R.id) > R.hours[1] ? M.open_night : fill(M.open, { till: clock(R.hours[1]) })) + (sim.queue.length ? ' · ' + fill(M.line, { n: sim.queue.length }) : '') : OWN.shutToday(R.id) ? M.shut_day : OWN.owns(R.id) && !OWN.isOn(R.id) ? M.nobody : sim.shut || sim.day ? fill(sim.day ? M.practice : M.closed, { from: clock(R.hours[0]) }) : M.closing;
    const names = sim.staff.filter(w => !w.desk).map(w => w.name).join(', ');
    el.innerHTML = `<h2>${esc(R.name)}</h2><div class="sub bizstate">${esc(state)}</div>${this.buyHtml(b)}${this.moneyHtml(b, 'now')}
      ${this.upsHtml(b)}${this.helpHtml(b)}${!W ? '' : `<div class="bizshift"><div class="sub">${esc(OWN.owns(R.id) ? M.short_own : M.short)}</div><button class="btn gold wide" id="bizWork" ${ok && !tired && !did ? '' : 'disabled'}>${did ? esc(M.done_today) : esc(tired ? M.tired : M.shift) + ' · 3⚡'}</button>
      ${M.worked ? `<div class="sub">${esc(fill(M.worked, { n: d.shifts, level: d.level }))}${d.best ? ', ' + esc(fill(M.best, { best: money(d.best) })) : ''}</div>` : ''}</div>`}
      ${OWN.owns(R.id) ? '' : row(M.on, sim.open ? names : '')}${shelf ? '' : row(M.board, can.map(g).concat(this.extraNames(b)).join(', ')) + row(M.off, no.map(g).join(', '))}${OWN.owns(R.id) ? '' : row(M.broken, [...sim.broken].join(', '))}
      ${this.askHtml(b)}${this.programHtml(b)}${this.shelfHtml(b)}${this.dealsHtml(b)}${this.signsHtml(b)}${this.moneyHtml(b)}      ${this.staffHtml(b)}
      ${sim.open ? `<div class="sub">${esc(fed || left ? fill(M.fed, { fed, left }) : M.fed0)}</div>` : ''}`;
    this.buyTaps(b); this.staffTaps(b); this.helpTaps(b); this.shelfTaps(b); this.dealsTaps(b); this.signsTaps(b); this.programTaps(b); this.upsTaps(b);
    if (W) $('bizWork').onclick = () => { this.setBizSheet(false); sound(false, this); const e0 = S.energy, p = W.play(this, b.lot || G.lot(R.lot)); if (p && p.then) p.then(() => { if (S.energy < e0) { (S.workedOn = S.workedOn || {})[R.id] = S.day; G.save(); }   // one full shift a day at each business (backing out at the start card gives the energy back, and doesn't count)
      if (this.biz === b && this.screen === 'biz') { b.at = performance.now(); b.sim.heard.length = 0; sound(true, this); this.renderBiz(); } }); };
  };
  P.bizLoop = function () {
    const b = this.biz, run = this._bizRun = (this._bizRun || 0) + 1; let last = performance.now(), chk = 0;
    const tick = this.test ? f => { let d = false; const g = () => { if (!d) { d = true; f(performance.now()); } }; requestAnimationFrame(g); setTimeout(g, 34); } : requestAnimationFrame.bind(window);   // (tests don't always get frames)
    const step = now => {
      if (this._bizRun !== run || this.screen !== 'biz' || this.biz !== b) return;                       // put away: nothing runs
      const gap = Math.max(0, (now - last) / 1000); last = now;
      if (!this.inShift && !window.__freeze) {
        if (gap > 3 && !this.bizHelp) { b.sim.run(Math.min(60, gap)); b.sim.heard.length = 0; }                                                    // the phone was off, or another tab: catch up
        if (b.sim.chat) b.sim.chat.on = !this.bizHiring && !this.bizBoard && !this.bizUps; b.view.update(gap); if (b.sim.chat) b.sim.chat.on = false; this.helpTick(gap); hear(this, now);
        if ((chk += gap) > 1) { chk = 0; const c = $('bizCanvas').getBoundingClientRect(); setBubbleAvoid($('bizCanvas'), ['bizBack', 'bizBuy', 'bizZoom', 'phoneBtn', 'bizArrow'].map(id => $(id)).filter(e => e && e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { x: r.left - c.left - 4, y: r.top - c.top - 4, w: r.width + 8, h: r.height + 8 }; }));
          const T = TOWN.today(b.Z.R); if (!this.bizHelp) b.sim.busy = T.busy; sound(true, this); if (!this.bizHelp) this.bizTeam(T); { const e = $('bizBuy'), on = b.Z.menu.buy && b.sim.open && !this.bizHelp ? '' : 'none'; if (e.style.display !== on) e.style.display = on; } if (this.bizOpen && !this.bizBoard && !this.bizUps && !$('bizPanel').matches(':active')) { const s = $('bizPanel').scrollTop; this.renderBiz(); $('bizPanel').scrollTop = s; } }
        const z = $('bizZoom'); z.classList.toggle('zout', b.view.isClose());
      }
      if (!this.inShift) b.view.draw();
      tick(step);
    };
    tick(step);
  };
  installHelp(P, { esc, fill });
  installBuy(P, { $, esc, fill, money });      // buying one, and the Business menu (Kip 2026-12-23)
  installArcade(P, { $, esc, fill, money });      // the room behind the laundromat (Rafferty 2026-12-24)
}
