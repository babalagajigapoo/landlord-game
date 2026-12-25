// Where the recorded sounds play (Kip, 2026-12-22; notes/round4/hooks_sfx.md is the plan). The house view, the UI, the
// decorating tray and the diner aren't my files, so everything here wraps them from outside: watching what the house view
// already does (footsteps, a fridge opened, a shower on, a cat picked up) and adding the sound, never changing what happens.
// The clean-house and kid rules hold for sounds too: no shower, bath or toilet sound in a clean house (Phil's, the Baileys',
// every house with kids), or for anyone protected or under age, anywhere.
import * as G from './game.js';
import { S, D } from './game.js';
import * as C from './clock.js';
import * as uk from './uikit.js';
import * as SND from './sounds.js';

const R = (a, b) => a + Math.random() * (b - a);
const play = (n, o) => uk.sfx(n, o);
// everything a house can play, loaded (first takes) when one opens
const HOUSE = ['step_wood', 'step_carpet', 'step_tile', 'step_concrete', 'step_grass', 'step_snow', 'step_leaves', 'step_run', 'step_stairs',
  'pickup', 'drop', 'drop_flat', 'door_open', 'door_close', 'light_switch', 'fridge_open', 'fridge_close', 'fridge_hum', 'tv_on', 'tv_off',
  'couch_sit', 'coffee', 'burner_light', 'tap_water', 'drip', 'wiring_buzz', 'knock', 'doorbell', 'eat'];
const HOUSE_LATER = ['door_slam', 'shower_curtain', 'shower_on', 'shower_loop', 'shower_off', 'toilet_lid', 'flush', 'drain', 'snore', 'washer_loop',
  'rain_roof_loop', 'wind_loop', 'crickets_loop', 'cicadas_loop', 'birds_loop', 'thunder', 'car_pass', 'bark_far', 'siren', 'ac_loop',
  'meow', 'kitten', 'purr_loop', 'cat_hiss', 'cat_growl', 'bark_small', 'bark_mid', 'boof', 'dog_whine', 'collar', 'pant', 'kibble', 'lapping',
  'cutlery', 'boil_loop', 'vacuum_loop', 'vacuum_off', 'mop', 'bird_call'];
const HOMEY = ['fireplace_loop_B', 'fire_light_B', 'grill_food_loop_A', 'water_get_in_B', 'swimmer_loop_A', 'pool_splash_A', 'pool_balls_B', 'piano_B', 'sauna_hiss_B', 'radio_tune_A', 'hammock_creak_A', 'tinker_A', 'fountain_loop_A', 'treadmill_A', 'car_door_A', 'engine_no_start_A'];      // the things in your own home (Kelly's picks, 2026-12-25)
const MAP = ['traffic_loop', 'rain_loop', 'wind_loop', 'crickets_loop', 'cicadas_loop', 'birds_loop', 'bird_call', 'car_pass', 'bark_far', 'siren', 'thunder'];
const has = n => !!SND.resolve(n);   // a sound Kelly turned down ("none") is skipped, so the other one plays
const BATH = new Set(['shower', 'bath', 'tub', 'toilet']);

// ---------------------------------------------------------------- outside: the season, the weather, the time of day
function outsideLoops(inside, hour) {
  const w = G.weatherToday(), s = G.seasonNow(), night = hour >= 21 || hour < 6, L = {};
  const k = inside ? 0.6 : 1;
  if (w === 'rain') L[inside ? 'rain_roof_loop' : 'rain_loop'] = 1;
  if (w === 'wind') L.wind_loop = k;
  if (w === 'snow') L.wind_loop = 0.5 * k;
  if (w !== 'rain' && w !== 'snow') {
    if (s === 'summer' && night) L.crickets_loop = k;
    else if (s === 'summer') L.cicadas_loop = 0.8 * k;
    else if (s === 'spring' && !night) L.birds_loop = k;
    else if (s === 'fall' && night && w === 'clear') L.crickets_loop = 0.5 * k;
  }
  return L;
}
// now and then, far off: a car, a dog down the street, a siren, thunder in the rain
function farOff(o, dt, inside) {
  o.far = (o.far == null ? R(8, 20) : o.far) - dt;
  if (o.far > 0) return;
  o.far = R(25, 60);
  const w = G.weatherToday(), r = Math.random(), v = inside ? 0.55 : 1, hr = G.hour() % 24;
  if (w === 'rain' && r < 0.3) play('thunder', { vol: v });
  else if (G.seasonNow() === 'spring' && w !== 'rain' && w !== 'snow' && hr >= 6 && hr < 20 && r < 0.45) play('bird_call', { vol: v * 0.8 });   // with the birds
  else if (r < 0.65) play('car_pass', { vol: v });
  else if (r < 0.92) play('bark_far', { vol: v });
  else play('siren', { vol: v * 0.8 });
}

// ---------------------------------------------------------------- inside a house: watch what happens, add the sound
function floorStep(H, p) {
  const st = H.stairs && H.stairs();
  if (st && p.x > st.x - 4 && p.x < st.x + st.w + 4 && p.y > st.y - 4 && p.y < st.y + st.h + 6) return 'step_stairs';
  const r = H.roomAt(p.x, p.y);
  if (!r || r.out || p.y > H.bottom) {
    const s = G.seasonNow(), w = G.weatherToday();
    return s === 'winter' || w === 'snow' ? 'step_snow' : s === 'fall' ? 'step_leaves' : 'step_grass';
  }
  const f = String(r.floor || (H.home ? 'floor_concrete' : 'floor_wood'));
  return /carpet|rug|shag/.test(f) ? 'step_carpet' : /tile|lino|check|mosaic|vinyl/.test(f) ? 'step_tile' : /concrete|cement|stone|basement|slab/.test(f) ? 'step_concrete' : 'step_wood';
}
export function bathOK(H, p) {
  if (p.me) return true;
  try { return !H.clean() && !H.cleanP(p.id) && !H.prot(p.id) && !H.minor(p.id); } catch (e) { return false; }
}
const useOf = (H, p) => { const s = p.spot && H.spot(p.spot); return s ? s.use : null; };
function arrived(H, p, use, v) {
  if (BATH.has(use)) {
    if (!bathOK(H, p)) return;
    if (use === 'toilet') return void play('toilet_lid', { vol: v });
    play('shower_curtain', { vol: v }); play('shower_on', { vol: v, delay: 350 }); return;
  }
  if (use === 'fridge') { play('fridge_open', { vol: v }); play('fridge_close', { vol: v, delay: 1500 }); }
  else if (use === 'tv') play('tv_on', { vol: v });
  else if (use === 'couch' || use === 'bed' || use === 'seat') play('couch_sit', { vol: v * 0.8 });
  else if (use === 'coffee') play('coffee', { vol: v });
  else if (use === 'stove' && !(H.brokenUses() || []).includes('stove')) play('burner_light', { vol: v });
  else if (use === 'sink') { H._snd.tap = 2.2; }
  else if (use === 'table') play('cutlery', { vol: v * 0.8 });   // sat down to eat
}
function left(H, p, use, v) {
  if (BATH.has(use)) {
    if (!bathOK(H, p)) return;
    if (use === 'toilet') play('flush', { vol: v * 0.8 }); else play('shower_off', { vol: v });
  } else if (use === 'tv') play('tv_off', { vol: v });
}
export function watch(H, dt) {
  if (!H.lotId || !H.plan || G.SHOW.on) return;   // the day going by fast: only its own sounds (daypass.js)
  const o = H._snd || (H._snd = { t: 0, key: '', tap: 0 }), close = H.isClose(), v = close ? 1 : 0.55, hour = H.clock() % 24;
  o.t += dt;
  // footsteps: zoomed in only, one person at a time (you first, else whoever walks nearest the middle of the view)
  if (close) {
    let walker = null, bd = 1e9;
    for (const p of H.people) {
      if (p.state !== 'walk' || p.hidden || !p.path || !p.path.length) continue;
      const d = p.me ? -1 : Math.hypot(p.x - H.v.cx, p.y - H.v.cy);
      if (d < bd) { bd = d; walker = p; }
    }
    if (walker !== o.walker) { o.walker = walker; o.stepT = 0.12; }
    if (walker) {
      const sp = walker.speed || 26;
      o.stepT -= dt;
      if (o.stepT <= 0) { o.stepT = Math.max(0.2, 9.5 / sp); play(sp >= 55 || walker.wet ? 'step_run' : floorStep(H, walker), { vol: 0.85, rate: R(0.95, 1.05) }); }
    }
  }
  // arriving somewhere and leaving it; landing after a drop; a visitor at the door
  let shower = false, washer = false, snore = null, purr = false, boil = false, lap = false, vac = false;
  for (const p of H.people) {
    const use = p.state === 'act' && p.spot ? useOf(H, p) : null, was = p._sUse;
    if (use !== was) { if (was) left(H, p, was, v); if (use && !p.hidden) arrived(H, p, use, v); p._sUse = use; }
    if (p.state === 'land' && p._sState !== 'land') play(p.dropped === 'outside' ? 'drop_flat' : 'drop', { vol: v });
    p._sState = p.state;
    // somebody who stomps off to the door in a huff slams it (Kelly's door_slam C)
    if (p.angry > 5 && p.state === 'wait' && p.timer > 3 && !p._sSlam) { let d = null; try { d = H.spotFor(p, 'door', false); } catch (e) {}
      if (d && d.x != null && Math.hypot(p.x - d.x, p.y - d.y) < 18) { p._sSlam = true; play('door_slam', { vol: v * 0.8 }); } }
    if (p._sSlam && !(p.angry > 0)) p._sSlam = false;
    if (p.visitor && !p._sKnock) { p._sKnock = true; play(has('knock') && Math.random() < 0.5 ? 'knock' : 'doorbell', { vol: v * 0.9 }); }
    if (use === 'shower' || use === 'bath' || use === 'tub') shower = shower || bathOK(H, p);
    if (use === 'washer' || use === 'dryer') washer = true;
    if (use === 'stove' && !(H.brokenUses() || []).includes('stove')) boil = true;
    // Pablo's chores: the vacuum while he pushes it round, the mop now and then, the vacuum winding down when he stops
    const ch = p.state === 'walk' && !p.hidden ? p.chore : null;
    if (ch === 'vacuum') vac = true;
    if (ch === 'mop') { p._sMop = (p._sMop || 0) - dt; if (p._sMop <= 0) { p._sMop = R(2.2, 3.6); play('mop', { vol: v * 0.8 }); } }
    if (use === 'bed' && close && (hour >= 22 || hour < 6) && !p.me && !H.prot(p.id) && !H.minor(p.id)) snore = p;
  }
  if (snore) { o.snore = (o.snore || 0) - dt; if (o.snore <= 0) { o.snore = R(3.2, 4.4); play('snore', { vol: 0.7 }); } }
  // pets: picked up, Bear's boof, eating, a cat meowing now and then
  for (const q of H.pets || []) {
    if (q.state === 'held' && q._sState !== 'held') {
      // a cat: woken up by it, a growl; picked up again straight away, a hiss; otherwise a meow
      if (q.kind === 'cat') { const was = q.was || {}; play(was.act === 'sleep' ? 'cat_growl' : H.t - (q._sHeld ?? -99) < 15 ? 'cat_hiss' : 'meow', { vol: v }); q._sHeld = H.t; }
      else { play(q.bear ? 'boof' : 'dog_whine', { vol: v }); play('collar', { vol: v * 0.7 }); }
    }
    q._sState = q.state;
    if (q.act !== q._sAct) {
      if (q.act === 'boof') play('boof', { vol: v });
      else if (q.act === 'eat') { q._sBowl = !!(q.perch && q.perch.kind === 'bowl'); play(q._sBowl ? 'kibble' : 'eat', { vol: v * 0.8 }); q._sLap = R(2.5, 4); }   // at the dish, or a treat
      else if (q.act === 'happy' && q.kind === 'dog' && !q.bear) play('pant', { vol: v * 0.7 });   // after a zoom round the room, or a treat
      q._sAct = q.act;
    }
    if (q.kind === 'cat' && close && !q.hidden) { q._sMeow = (q._sMeow == null ? R(20, 50) : q._sMeow) - dt; if (q._sMeow <= 0) { q._sMeow = R(45, 100); play(/kitten/.test(q.look || '') ? 'kitten' : 'meow', { vol: 0.7 }); } }
    if (q.kind === 'dog' && !q.bear && close && !q.hidden && q.state !== 'held') { q._sBark = (q._sBark == null ? R(30, 70) : q._sBark) - dt; if (q._sBark <= 0) { q._sBark = R(60, 130); play(q.size === 'small' ? 'bark_small' : q.size === 'big' ? 'boof' : 'bark_mid', { vol: 0.7 }); } }
    if (q.kind === 'cat' && close && q.state === 'rest' && /sleep|lap|curl|loaf/.test(q.act || '')) purr = true;
    // a dog at its dish: a crunch, then the water
    if (q.kind === 'dog' && q.act === 'eat' && q._sBowl && q.state === 'rest') { q._sLap -= dt; if (q._sLap <= 0 && close) lap = true; }
  }
  // the house's problems, as you'd hear them
  const probs = new Set((G.problemsAt ? G.problemsAt(H.lotId) : []).map(p => p.type)), clean = H.home ? false : H.clean();
  if (probs.has('drip_faucet')) { o.drip = (o.drip || 0) - dt; if (o.drip <= 0) { o.drip = R(2.2, 3.8); play('drip', { vol: v * 0.8 }); } }
  if (probs.has('clog_toilet') && !clean) { o.drain = (o.drain || R(4, 8)) - dt; if (o.drain <= 0) { o.drain = R(12, 22); play('drain', { vol: v * 0.7 }); } }
  if (o.tap > 0) o.tap -= dt;
  // the loops this house wants right now
  const L = outsideLoops(true, hour);
  if (H.plan.items.some(i => i.k === 'fridge')) L.fridge_hum = probs.has('fridge_hum') ? 2.5 : 0.6;
  if (probs.has('drafty_window')) L.wind_loop = Math.max(L.wind_loop || 0, 0.7);
  if (probs.has('tv_fritz')) L.wiring_buzz = 0.8;
  if (G.seasonNow() === 'summer' && hour > 10 && hour < 20 && H.plan.items.some(i => /(^|_)ac(_|$)|aircon|window_unit/.test(i.k))) L.ac_loop = 1;
  if (shower) L.shower_loop = v;
  if (washer) L.washer_loop = v;
  if (o.tap > 0) L.tap_water = v;
  if (purr) L.purr_loop = 0.8;
  if (boil) L.boil_loop = v * 0.6;
  if (lap) L.lapping = 0.8;
  if (vac) L.vacuum_loop = v * 0.8;
  if (H.home && G.EXTRA.homeLoops) G.EXTRA.homeLoops(H, L, v);
  if (o.vac && !vac) play('vacuum_off', { vol: v * 0.8 });
  o.vac = vac;
  const key = JSON.stringify(L);
  if (key !== o.key) { o.key = key; SND.scene('house', L); }
  farOff(o, dt, true);
}

// ---------------------------------------------------------------- the map
let mapTimer = null, HM = null;
import('./fix/honormap.js').then(m => { HM = m; }).catch(() => {});   // (late, so the map's props can say how near they are)
// the street props that make a sound while you're zoomed in close to them (Kelly's picks 2026-12-23): the bad street's dead light, the good street's ice cream truck
const PROPS = { light: 'streetlight_buzz', icecream: 'icecream_engine' };
function propLoops(L) { if (!HM || !HM.nearness) return L; for (const c in PROPS) { const k = HM.nearness(c); if (k > 0.02) L[PROPS[c]] = Math.round(k * 20) / 20; } return L; }
function mapScene(ui) {
  clearInterval(mapTimer); mapTimer = null;
  if (!ui || (ui.screen !== 'map' && ui.screen !== 'estate')) return SND.scene('map', null);
  SND.need(MAP, true);
  const set = () => { if (G.SHOW.on) return; const L = outsideLoops(false, G.hour() % 24); L.traffic_loop = 1; SND.scene('map', propLoops(L)); };
  set();
  const o = {}; let last = performance.now();
  mapTimer = setInterval(() => { const now = performance.now(), dt = (now - last) / 1000; last = now; set(); farOff(o, dt, false); }, 1000);   // (every second: the props' sounds follow the camera)
}

// ---------------------------------------------------------------- the diner: which sound depends on what just happened
let CUR = null;
export function dinerSwap(n) {
  if (!CUR || performance.now() - CUR.t > 40) return undefined;
  const m = { 'scrape:thwack': 'spatula', 'lid:thwack': 'pot', 'out:thwack': 'pot', 'shoo:thwack': 'trash', 'raccoon:pop': 'trash',
    'fire:whoomp': 'fire_catch', 'fog:whoomp': 'steam', 'gas:whoomp': 'steam', 'ready:plink': 'order_bell', 'bell:plink': 'order_bell',
    'gold:flip': 'spatula', 'perfect:flip': 'spatula', 'late:flip': 'spatula', 'land:tap': 'plates', 'fined:nope': 'smoke_alarm' }[CUR.k + ':' + n];
  return m;
}
export function patchDiner(mod) {
  if (!mod || !mod.Sim || mod.Sim.prototype._sndPatched) return;
  const P = mod.Sim.prototype, emit = P.emit; P._sndPatched = true;
  P.emit = function (k, o) {
    emit.call(this, k, o);
    const e = this.out && this.out[this.out.length - 1];
    if (e && e.k === k) Object.defineProperty(e, 'k', { get() { CUR = { k, t: performance.now() }; return k; }, enumerable: true, configurable: true });
    if (k === 'coffee') play('coffee', { vol: 0.8 });
  };
}

// ---------------------------------------------------------------- the repair games (their own sound set, js/fix/frame.js, not mine)
// Their grade stamp is the same gavel and book Kelly turned down as "stamp": it follows that pick. "none": silent; a name from the
// table (Pepper's new one): that plays instead. Kelly's door picks go in too (Rook 2026-12-22): the cabinet doors shutting are
// Kelly's door_close, and the Key Ring's front door opening is Kelly's door_open. Their knock was only ever a thud (the wallpaper
// "print" and the breaker shout), so it's the games' own thump now. The game being played is Snd._game (ui_fix.js sets it).
const FIXPICK = { stamp: 'stamp', stamp2: 'stamp', cabshut: 'door_close', cabshut2: 'door_close' };
const FIXGAME = { keys: { door: 'door_open' } };
const FIXOWN = { knock: 'thump' };
export function patchFix(F) {
  const Snd = F && F.Snd; if (!Snd || Snd._sndPatched) return;
  const one = Snd.play; Snd._sndPatched = true;
  if (Snd.load && !Snd._sndLoad) { const ld = Snd.load; Snd._sndLoad = true; Snd.load = function (names) { return ld.call(this, (names || []).concat((names || []).filter(n => FIXOWN[n]).map(n => FIXOWN[n]))); }; }
  Snd.play = function (n, o = {}) {
    if (FIXOWN[n]) n = FIXOWN[n];
    const k = (FIXGAME[this._game] || {})[n] || FIXPICK[n], p = k && SND.state.table ? SND.picks()[k] : undefined;
    if (p === 'none') return;
    if (p && SND.state.table[p]) return void play(k, { vol: o.vol, rate: o.rate });
    return one.call(this, n, o);
  };
}

// ---------------------------------------------------------------- putting it all in
const wrap = (P, name, f) => { const orig = P[name]; if (typeof orig !== 'function' || orig._snd) return; const w = function (...a) { return f.call(this, orig, ...a); }; w._snd = true; P[name] = w; };
export function install({ HouseView, UI, Decor }) {
  if (HouseView) {
    const P = HouseView.prototype;
    wrap(P, 'update', function (orig, dt) { const r = orig.call(this, dt); try { watch(this, dt); } catch (e) { if (S.settings && S.settings.debugSound) console.warn(e); } return r; });
    wrap(P, 'open', function (orig, id) { const r = orig.call(this, id); this._snd = null; SND.need(HOUSE, true); setTimeout(() => SND.need(HOUSE_LATER, true), 1200); play('door_open', { vol: 0.8 }); return r; });
    wrap(P, 'openHome', function (orig, ...a) { const r = orig.apply(this, a); this._snd = null; SND.need(HOUSE, true); setTimeout(() => SND.need(HOUSE_LATER, true), 1200); setTimeout(() => SND.need(HOMEY), 600); return r; });
    wrap(P, 'close', function (orig) { const was = this.lotId && !this.home; const r = orig.call(this); SND.scene('house', null); if (was) play('door_close', { vol: 0.8 }); return r; });
    wrap(P, 'lift', function (orig, p, ...a) { const r = orig.call(this, p, ...a); if (p && !p.pet && this.held === p && !p.refused) play('pickup'); return r; });
    wrap(P, 'homeTap', function (orig, ...a) { return SND.during({ tick: 'light_switch' }, () => orig.apply(this, a)); });   // the lamps
  }
  if (Decor) {
    const P = Decor.prototype;
    for (const m of ['turn', 'flip', 'store']) wrap(P, m, function (orig, ...a) { return SND.during({ flip: 'set_down', plink: 'set_down' }, () => orig.apply(this, a)); });
    for (const m of ['recolor', 'tryLook']) wrap(P, m, function (orig, ...a) { return SND.during({ plink: 'set_down' }, () => orig.apply(this, a)); });
    for (const m of ['buy', 'buyLook']) wrap(P, m, function (orig, ...a) { return SND.during({ coin: 'register' }, () => orig.apply(this, a)); });
  }
  if (UI) {
    const P = UI.prototype;
    wrap(P, 'setScreen', function (orig, s) {
      const was = this.screen, r = orig.call(this, s);
      if (was !== s) { SND.clearScenes(); if ((was === 'messages' || was === 'thread') && s !== 'messages' && s !== 'thread') play('phone_hangup', { vol: 0.7 }); }
      mapScene(this); return r;
    });
    wrap(P, 'collectEnv', function (orig, ...a) { const before = S.cash; const r = SND.during({ flip: 'envelope' }, () => orig.apply(this, a)); if (S.cash !== before || this.cashLag) play('cash', { delay: 260 }); return r; });
    wrap(P, 'showPaper', function (orig, o = {}) { const r = orig.call(this, o); SND.need(['newspaper']); play('newspaper', { delay: o.thwack ? 520 : 60 }); return r; });
    wrap(P, 'doBuy', function (orig, id) {
      SND.need(['pen', 'key', 'confetti_pop']);
      const had = G.owned(id), r = SND.during({ sold: null }, () => orig.call(this, id));
      if (!had && G.owned(id)) { play('pen'); play('sold', { delay: 420 }); play('confetti_pop', { delay: 470, vol: 0.7 }); play('key', { delay: 1050 }); }
      return r;
    });
    if (!document._sndType) { document._sndType = true; document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('#listPanel .reply[data-r]'); if (b && !b.disabled) { SND.need(['phone_type']); for (let i = 0; i < 4; i++) play('phone_type', { delay: i * 85, vol: 0.7 }); } }, true); }
    wrap(P, 'pullPhone', function (orig, ...a) { return SND.during({ flip: 'phone_pickup' }, () => orig.apply(this, a)); });
    wrap(P, 'levelUp', function (orig, ...a) { const r = SND.during({ level: null }, () => orig.apply(this, a)); uk.levelRun(true); return r; });
    wrap(P, 'openShelter', async function (orig, ...a) { SND.need(['shop_bell']); const r = await orig.apply(this, a); if (this.sh && document.querySelector('.shelter-on')) play('shop_bell'); return r; });
    wrap(P, 'workShift', async function (orig, ...a) {
      patchDiner(this.diner);
      SND.need(['diner_loop', 'grill_loop', 'spatula', 'pot', 'trash', 'fire_catch', 'steam', 'order_bell', 'plates', 'coffee', 'smoke_alarm'], true);
      SND.clearScenes(); SND.scene('diner', { diner_loop: 1, grill_loop: 0.8 }); SND.swapFn(dinerSwap);
      try { return await orig.apply(this, a); } finally { SND.swapFn(null); SND.scene('diner', null); mapScene(this); }
    });
    wrap(P, 'fixRound', async function (orig, ...a) { try { patchFix(await import('./fix/frame.js')); } catch (e) {} return orig.apply(this, a); });
    wrap(P, 'renderMe', function (orig, ...a) { const r = orig.apply(this, a); try { creditsButton(this); } catch (e) { console.error(e); } return r; });
  }
}

// ---------------------------------------------------------------- credits (settings, "Me" tab)
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const linked = s => esc(s).replace(/https?:\/\/[^\s,)]+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
export const MUSIC = [
  'Electric piano (the funk theme and the voices): "jRhodes3d" by Jeff Learman, https://github.com/sfzinstruments/jlearman.jRhodes3d, CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Single notes, re-pitched, cut and mixed.',
  'Piano (the jazz-hop theme): "Salamander Grand Piano V3" by Alexander Holm, https://archive.org/details/SalamanderGrandPianoV3, CC BY 3.0, https://creativecommons.org/licenses/by/3.0/. Single notes, re-pitched and mixed.'
];
export const THANKS = 'Thanks also to everyone who gave their recordings away for free (CC0): Joseph Sardin and Big Sound Bank, Kenney (sounds and a font), Versilian Studios, Karoryfer Samples, itsclipping, and the Freesound and Wikimedia Commons recordists.';
let CRED = null;
export async function credits() { if (!CRED) CRED = await fetch('assets/sfx/credits.json').then(r => r.json()).catch(() => ({ sfx_by: [] })); return CRED; }
export async function creditsHtml() {
  const c = await credits();
  return `<div class="creds"><h2>Credits</h2>
    <div class="credsec"><b>Music and voices</b><div class="sub">"Rent's Due" and the voices are played on real recorded instruments.</div>${MUSIC.map(l => `<p>${linked(l)}</p>`).join('')}</div>
    <div class="credsec"><b>Sound effects</b><div class="sub">All real recordings, shortened and leveled for the game.</div>${(c.sfx_by || []).map(l => `<p>${linked(l)}</p>`).join('')}${c.fsd50k ? `<p>Many of these came to us through a research collection of Freesound clips: ${linked(c.fsd50k)}</p>` : ''}</div>
    <div class="credsec"><p>${esc(THANKS)}</p></div></div>`;
}
const CSS = '.credmodal{max-height:min(74vh,620px);display:flex;flex-direction:column;text-align:left}.credmodal .creds{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding-right:4px}.credmodal .btns{flex:none;margin-top:8px}.creds h2{text-align:center;margin-top:0}.credsec{margin:10px 0}.credsec p{margin:6px 0;font-size:var(--f1,13px);line-height:1.35;overflow-wrap:anywhere}.credsec a{color:inherit;text-decoration:underline}';
function creditsButton(ui) {
  if (!document.getElementById('credCss')) { const st = document.createElement('style'); st.id = 'credCss'; st.textContent = CSS; document.head.appendChild(st); }
  const desk = document.querySelector('#listPanel .obj.desk .scroll') || document.querySelector('.obj.desk .scroll');
  if (!desk || desk.querySelector('#bCredits')) return;
  const reset = desk.querySelector('#bReset'); if (!reset) return;      // (only on the Settings page. Basil)
  const b = document.createElement('button'); b.className = 'btn small plain'; b.id = 'bCredits'; b.textContent = 'Credits'; b.style.cssText = 'margin:6px 6px 0 0';
  reset.parentNode.insertBefore(b, reset);
  b.onclick = async () => {
    const html = await creditsHtml();
    ui.modal(`${html}<div class="btns"><button class="btn gray" id="mNo">Close</button></div>`);
    const m = document.querySelector('#overlay .modal'); if (m) m.classList.add('credmodal');
    document.getElementById('mNo').onclick = () => ui.closeModal();
  };
}
