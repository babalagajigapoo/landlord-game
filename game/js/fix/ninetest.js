// Round 9 (Kip): the nine fix-up games in the game. ?test=fixnine&part=rules|walls|play|who|days|dayplay|oldsave|edge (default: all but dayplay and edge)
//   rules    what's built, which games each part has, the bathroom and the yard as averages, no Mow in winter, Patch first on holes (never at the real five's)
//   walls    Paint beside Wallpaper on the Walls card: its button, its own best, the color picker, and a Paint job that stays Paint
//   play     one round of each of the six renovation games through the real frame (a stand-in ends it): the grade, the round counted, the tile and paint kept
//   who      who's in them: Roni by name, a stranger with a face (never Dot's), Hannah at her own place, Dez only and clean at the Baileys', nobody at Phil's
//   days     the offers: never before Level 2, one a day, not on a lockout, squatter, move-out or story day, one new kind at a time, Snow every
//            third snowy morning and never at Phil's, Lights in the first 11 days of winter once a house, Moving Day for move-ins only (never the
//            eight, never Phil, Dez only at the Baileys'), no is free and doesn't come back, the rewards and their caps, the lights on the map
//   dayplay  the three days played through the real frame (a stand-in ends them) at three grades: hearts, tip, coffee, lit
//   oldsave  a save from before round 9 (no days, a walls job under way) loads and goes on
//   edge     the thumb rule for the nine: nothing to touch in the bottom 90 px, no drag starting in the bottom 120 (&games=windows,tile to pick)
// Pictures: &pic=card&id=..&part=walls (the Fix it up card), &pic=day&kind=lights (a day's row), &pic=start&game=tile, &pic=play&game=mow&ms=3000,
//           &pic=map (Holiday Lights kept on two houses, at dusk)
import * as G from '../game.js';
import * as FX from './fixup.js';
import * as F from '../folk.js';
import * as NC from '../newcomers.js';
import * as SQ from './squat.js';
import { looksFor } from '../ui_fix.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 20000) => { for (let t = 0; t < ms; t += 50) { const r = fn(); if (r) return r; await wait(50); } return null; };
const $ = s => document.querySelector(s);
const S = () => G.S;
const RENO = { windows: 'windows', tile: 'bathroom', pipes: 'bathroom', paint: 'walls', patch: 'walls', mow: 'yard' };
const ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass|crap|pissed)\b/i;

export async function run(name, ui, map, house, params, logEl, out, bad, chk, say) {
  const part = params.get('part') || 'all', all = part === 'all';
  { const ce = console.error; console.error = (...a) => { for (const x of a) if (x && x.stack) say('STACK ' + x.stack.split('\n').slice(0, 6).join(' | ')); ce.apply(console, a); }; }   // where a game broke
  S().cash = 99999; S().energy = 10;
  const RU = FX.rules(), DY = RU.days;
  const buy = id => { if (!G.owned(id)) { S().sale[id] = 1; G.buy(id); } return id; };
  const okLot = x => FX.isHouse(x.id) && !G.owned(x.id) && !G.tenantsIn(x.id).length && G.D.floorplans && (G.D.floorplans.plans[x.id] || (G.D.floorplans.types || {})[x.type]);
  const freeLot = beds => G.D.map.lots.find(x => okLot(x) && (x.beds || 1) >= beds);
  const real = k => { const h = F.PM.legendHousehold(k, S().day); if (!h) return null; F.join(h); F.keep(h); const l = freeLot(h.people.length); if (!l) return null; buy(l.id); NC.settleIn(h, l.id); return l.id; };
  const stranger = seed => { const hh = F.PM.makeHousehold(seed); if (!hh) return null; F.join(hh); F.keep(hh); const l = freeLot(hh.people.length); if (!l) return null; buy(l.id); NC.settleIn(hh, l.id); return l.id; };
  // the game, played by a stand-in that ends it at once with this score (the frame, its cards and everything around them are real)
  let cap = null; const ends = (q, mistakes = 0) => ({ skipIntro: true, quick: true, onView: (v, sim, Fr) => { cap = { o: Fr.o, info: Fr.info, sim }; const sc = sim.score.bind(sim); sim.score = () => Object.assign(sc(), { q, mistakes }); if (v.place && !v.out) try { v.place(); } catch (e) {} sim.over = true; } });   // Mow works out where they walk out to at its own end; the stand-in skips that
  const clickDone = async () => { const b = await until(() => $('#fixroot [data-go="done"]'), 15000); if (b) b.click(); await until(() => !$('#fixroot'), 8000); await wait(250); };
  const open = async id => { ui.openHouse(id); await until(() => ui.house && ui.house.lotId === id && (ui.house.rooms || []).length, 8000); await wait(300); };
  const fresh = (id, part) => { const h = FX.rec(id); if (!h) return; if (h.work) delete h.work[part]; if (h.booked) delete h.booked[part]; if (h.by) delete h.by[part]; };
  const roni = 'elm_1'; buy(roni); chk(G.tenantsIn(roni).includes('roni'), 'Roni is not at elm_1: ' + G.tenantsIn(roni));
  const H = {}; const home = k => H[k] || (H[k] = real(k));
  const toDay = d => { S().day = d; };   // the clock only: what season and weather it is
  // a winter day (day sd of the season), snowy or not, in the first three years; the save's day is left on it
  const winterDay = (sd, snow, hi = sd) => { const d0 = S().day; for (let y = 0; y < 6; y++) for (let k = sd; k <= hi; k++) { const d = 112 * y + 28 + k; toDay(d); if (G.seasonNow() === 'winter' && (snow == null || (G.weatherToday() === 'snow') === snow)) return d; } toDay(d0); return null; };
  // a fall day with nothing from the first weeks' story on it (those days get no offers)
  const calmDay = () => { for (let d = 8; d < 28; d++) { const w = ((G.D.week1 || {}).days || []).find(x => x.day === d); if (!w || !(w.events || []).length) return d; } return 27; };

  // ---------------------------------------------------------------- pictures
  const pic = params.get('pic');
  if (pic) {
    S().level = Math.max(2, S().level || 1); const id = params.get('id') || roni;
    if (params.get('day')) toDay(+params.get('day')); if (params.get('hour')) S().clock = +params.get('hour');
    if (pic === 'card') { await open(id); if (params.get('holes')) { const h = FX.rec(id) || {}; h.holes = { x: 1 }; } ui.openFix(id, params.get('kind') || 'house', params.get('fixpart') || 'walls'); window.__freeze = true; return 'pic'; }
    if (pic === 'day') { const kind = params.get('kind') || 'lights'; let hid = id; if (kind === 'moving' && params.get('who') === 'dez') hid = home('baileys'); if (params.get('who') === 'stranger') hid = stranger(4244); await open(hid); FX.dayNow(kind, hid, params.get('who') === 'dez' ? 'dez' : null); ui.renderHousePanel && ui.renderHousePanel(); ui.openFix(hid, 'house'); window.__freeze = true; return 'pic'; }
    if (pic === 'menu') { const kind = params.get('kind') || 'snow'; await open(id); FX.dayNow(kind, id); ui.renderHousePanel && ui.renderHousePanel(); window.__freeze = true; return 'pic'; }
    if (pic === 'map') {   // &lit=elm_1,elm_5 (default Roni's only) &energy=10|2|0 (day, evening, night) &z=1.8 (the map's normal zoom) &near=elm_3
      const W = winterDay(5, false) || 33; toDay(W); G.emit && G.emit('day'); const st = S().fix.days = S().fix.days || { today: null, seen: {}, snowy: 0, lights: {}, lit: {} }; st.lit = {};
      for (const x of (params.get('lit') || roni).split(',')) { buy(x); st.lit[x] = Math.floor((W - 1) / 112) + 1; }
      if (params.get('energy') != null) S().energy = +params.get('energy');
      ui.setScreen && ui.setScreen('map'); await wait(500); const l = G.lot(params.get('near') || 'elm_3'); if (map && map.v && map.v.flyTo) map.v.flyTo(l.x + l.w / 2, l.y + l.h / 2, +(params.get('z') || 1.8), 10); await wait(900); window.__freeze = true; return 'pic'; }
    if (pic === 'start' || pic === 'play') {
      const game = params.get('game') || 'tile', who = params.get('who'); let hid = who === 'dez' ? home('baileys') : who === 'hannah' ? home('hannah') : id;
      ui.fixTest = pic === 'play' ? { skipIntro: true } : null; S().energy = 10;
      if (DY && ['lights', 'snow', 'moving'].includes(game)) { await open(hid); FX.dayNow(game, hid, who === 'dez' ? 'dez' : null); ui.fixDay(hid, 'me', 'house', null); }
      else { const p = RENO[game]; await open(hid); fresh(hid, p); if (game === 'patch') { const h = FX.rec(hid); h.holes = { x: 1 }; } ui.fixRoom = null; S().fix.played = S().fix.played || {}; if (params.get('level')) S().fix.played[game] = +params.get('level');
        if (p === 'walls' && game === 'paint') ui.fixRound(hid, 'walls', 'house', { room: ui.fixRoomFor(hid, 'paint'), pick: 'paint', wall: 'wall_paint_' + (params.get('color') || 'sky') });
        else if (p === 'bathroom') { if (game === 'tile') P0(FX.rec(hid), p); ui.fixRound(hid, 'bathroom', 'house', { room: ui.fixRoomFor(hid, game) }); }   // the bathroom goes Pipes first: for Tile, the Pipes rounds are marked done
        else ui.fixRound(hid, p, 'house', { room: ui.fixRoomFor(hid, game) }); }
      if (pic === 'play') await wait(+(params.get('ms') || 3000)); else await until(() => $('#fixroot [data-go="go"]'), 10000);
      window.__freeze = true; return 'pic';
    }
  }

  // ---------------------------------------------------------------- what's built, and each part's games
  if (all || part === 'rules') {
    const B = RU.learning.built, nine = ['windows', 'tile', 'patch', 'paint', 'pipes', 'mow', 'lights', 'snow', 'moving'];
    chk(nine.every(g => B.includes(g)), 'built: ' + B.join(', '));
    const fall = 5; toDay(fall); chk(G.seasonNow() === 'fall', 'day 5 is ' + G.seasonNow());
    const ch = p => { fresh(roni, p); return FX.choices(roni, p); };
    { const c = ch('bathroom'); chk(c.me && c.games.join() === 'pipes,tile', `bathroom games ${c.games} (want pipes,tile)`); const L = FX.K.learn(S()), want = FX.P.combine(['pipes', 'tile'].map(g => FX.K.capAt(g, FX.K.step(L, g)))); chk(c.me && c.me.best === want, `bathroom best ${c.me && c.me.best}, want the average ${want}`); say(`bathroom: ${c.games} · best ${c.me && c.me.best} · ${c.me && c.me.rounds} rounds`); }
    { const c = ch('windows'); chk(c.me && c.games.join() === 'windows', 'windows games ' + c.games); }
    { const c = ch('yard'); chk(c.me && c.games.join() === 'mow,fence', `yard in fall: ${c.games}`); say(`yard in fall: ${c.games} · best ${c.me && c.me.best}`); }
    { const c = ch('walls'); chk(c.me && c.me.pick === 'wallpaper' && c.me.alt && c.me.alt.pick === 'paint' && c.me.alt.game === 'paint', `walls: ${c.me && c.me.pick} and ${c.me && c.me.alt && c.me.alt.pick}`); }
    // winter: no Mow. Fence is frozen too, so the Yard waits; with Fence allowed it's the Fence alone
    const W = winterDay(3); toDay(W);
    { const c = ch('yard'); chk(!c.me && c.frozen && c.frozen.includes('fence') && !FX.P.gamesOf('yard', 'wallpaper').includes('mow'), `yard in winter (day ${W}): me ${!!c.me}, frozen ${c.frozen}, games ${FX.P.gamesOf('yard', 'wallpaper')}`); }
    { const ng = RU.winter.no_games; RU.winter.no_games = []; const c = ch('yard'); RU.winter.no_games = ng; chk(c.me && c.games.join() === 'fence', `yard in winter with Fence allowed: ${c.games}`); say(`yard in winter: waits for spring (Fence is frozen); with Fence allowed it would be ${c.games}`); }
    // a yard job started in the fall with Mow rounds left: in winter it waits, it doesn't mow
    { toDay(fall); fresh(roni, 'yard'); const b = FX.diyBegin(roni, 'yard'); chk(b.ok && b.game === 'mow', 'yard job in fall starts with ' + b.game); toDay(W); const ng = RU.winter.no_games; RU.winter.no_games = []; const c = FX.choices(roni, 'yard'); RU.winter.no_games = ng; chk(!c.me && (c.frozen || []).includes('mow'), `a fall yard job in winter: me ${!!c.me} frozen ${c.frozen}`); FX.diyCancel(roni, 'yard'); }
    toDay(fall);
    // Patch first on walls with holes, never at the real five's
    { fresh(roni, 'walls'); const h = FX.rec(roni); h.holes = { x: 1 }; const c = FX.choices(roni, 'walls'); chk(c.patch && c.me.first === 'patch' && c.me.alt && c.me.alt.first === 'patch', `holes at Roni's: patch ${c.patch}, first ${c.me && c.me.first}, Paint first ${c.me && c.me.alt && c.me.alt.first}`); delete h.holes; }
    for (const k of ['hannah', 'baileys']) { const id = home(k); if (!chk(id, 'no ' + k + ' house')) continue; const h = FX.rec(id); h.holes = { x: 1 }; fresh(id, 'walls'); const c = FX.choices(id, 'walls'); chk(!c.holes && !c.patch && c.me && c.me.first !== 'patch', `${k}'s walls with holes: patch ${c.patch} first ${c.me && c.me.first}`); delete h.holes; }
    say('built: the nine; bathroom Pipes + Tile; Walls Paint or Wallpaper; Yard Mow + Fence, no Mow in winter; Patch first on holes, never at Hannah\'s or the Baileys\'');
  }

  // ---------------------------------------------------------------- Walls: Paint beside Wallpaper
  if (all || part === 'walls') {
    toDay(5); fresh(roni, 'walls'); await open(roni); S().energy = 10;
    ui.openFix(roni, 'house', 'walls'); await wait(200);
    const pb = $('#overlay [data-me="paint"]'), wb = $('#overlay [data-me="play"]'), best = [...document.querySelectorAll('#overlay .sub.best')].map(e => e.textContent);
    chk(pb && wb && /Paint/.test(pb.textContent) && /Wallpaper/.test(wb.textContent), `walls card buttons: "${wb && wb.textContent}" "${pb && pb.textContent}"`);
    chk(best.some(t => /^Paint: the best/.test(t)), 'no Paint best line: ' + best.join(' | '));
    pb.click(); const go = await until(() => $('#fxpGo'), 6000), sw = document.querySelectorAll('.fxsw .fxs');
    chk(go && sw.length >= 8 && /color/i.test(($('.fxpicker h2') || {}).textContent || ''), `the color picker: ${sw.length} colors, "${($('.fxpicker h2') || {}).textContent}"`);
    if (sw[3]) sw[3].click(); await wait(150); const room = ui.fixRoomFor(roni, 'paint'), name = sw[3] && sw[3].textContent.trim().toLowerCase().replace(/ /g, '_');
    ui.fixTest = ends(80); go.click(); await until(() => $('#fixroot'), 8000); await clickDone(); await until(() => !$('#fixroot'), 8000); ui.fixTest = null; await wait(300);
    const w = (FX.rec(roni).work || {}).walls, kept = ((S().fix[roni] || {})[room && room.id] || {}).wall;
    chk(w ? w.pick === 'paint' && w.rounds.every(r => r.game === 'paint') && w.got.length === 1 : FX.rec(roni).by.walls === 'me', `walls job: pick ${w && w.pick}, rounds ${w && w.rounds.map(r => r.game)}, done ${w && w.got.length}`);
    chk(cap && cap.info.id === 'paint' && cap.o.color && name && name.endsWith(cap.o.color) && cap.o.wall === 'paint_' + cap.o.color, `Paint got color ${cap && cap.o.color}, wall ${cap && cap.o.wall} (picked ${name})`);
    chk(kept && /^wall_(paint|wainscot)_/.test(kept) && kept.endsWith(cap && cap.o.color), `the room keeps ${kept}`);
    // the card, with a Paint job under way: no second choice, and the next round is Paint
    ui.openFix(roni, 'house', 'walls'); await wait(150); chk(!$('#overlay [data-me="paint"]') || !w, 'Paint button still shows during a Paint job'); const c = FX.choices(roni, 'walls'); chk(!w || (c.me.game === 'paint' && !c.me.alt), `under way: game ${c.me && c.me.game} alt ${!!(c.me && c.me.alt)}`); ui.closeModal();
    say(`walls: Paint and Wallpaper side by side; picked ${name}; the job stays Paint; the room keeps ${kept}`);
  }

  // ---------------------------------------------------------------- one round of each renovation game
  if (all || part === 'play') {
    toDay(5); S().clock = 11;
    const only = params.get('games');
    for (const [game, p] of Object.entries(RENO)) {
      if (only && !only.split(',').includes(game)) continue; const id = roni; fresh(id, p); await open(id); S().energy = 10; cap = null;
      if (game === 'patch') FX.rec(id).holes = { x: 1 };
      if (game === 'tile') { const h = FX.rec(id); P0(h, p); }   // the bathroom's rounds go Pipes first: start the job, mark the Pipes rounds done
      const room = ui.fixRoomFor(id, game), o = { room };
      if (game === 'paint') Object.assign(o, { pick: 'paint', wall: 'wall_paint_sage' }); if (game === 'tile') o.floor = (looksFor('tile', room)[0] || {}).f || null;
      ui.fixTest = ends(85); const pr = ui.fixRound(id, p, 'house', o); const fr = await until(() => $('#fixroot'), 8000); await clickDone(); await pr; ui.fixTest = null; await wait(200);
      const w = (FX.rec(id).work || {})[p], done = FX.rec(id).by[p] === 'me';
      chk(fr && cap && cap.info.id === game, `${game}: the frame opened ${cap && cap.info.id}`);
      chk(done || (w && w.got.length >= 1), `${game}: the round didn't count (work ${JSON.stringify(w && { got: w.got, n: w.rounds.length })})`);
      if (game === 'patch') chk(!w || w.rounds[0].game === 'patch', 'patch is not the first walls round');
      if (game === 'paint') chk(((S().fix[id] || {})[room.id] || {}).wall === 'wall_paint_sage' || /sage$/.test(((S().fix[id] || {})[room.id] || {}).wall || ''), 'paint: the room lost its color');
      if (game === 'tile' && o.floor) chk(((S().fix[id] || {})[room.id] || {}).floor === o.floor, 'tile: the floor was not kept');
      chk(cap && cap.o.sprite !== undefined || game === 'mow', `${game}: no face passed (${cap && cap.o.sprite})`);
      say(`${game}: room ${room ? room.id : 'outside'} · who ${cap && cap.o.who} · face ${cap && cap.o.sprite} · ${done ? 'part done' : 'round ' + (w && w.got.length) + ' of ' + (w && w.rounds.length)}`);
      fresh(id, p); delete FX.rec(id).holes;
    }
  }
  function P0(h, p) { fresh(roni, p); const b = FX.diyBegin(roni, p); if (!b.ok) return; const w = h.work[p]; while (w.rounds[w.got.length] && w.rounds[w.got.length].game !== 'tile') { w.got.push('B'); } w.day = -1; }

  // ---------------------------------------------------------------- who's in them
  if (all || part === 'who') {
    toDay(5); S().clock = 11;
    const one = async (id, game, label) => { const p = RENO[game]; fresh(id, p); await open(id); S().energy = 10; cap = null; ui.fixTest = ends(85); const pr = ui.fixRound(id, p, 'house', { room: ui.fixRoomFor(id, game), pick: game === 'paint' ? 'paint' : null }); await until(() => $('#fixroot'), 8000); await clickDone(); await pr; ui.fixTest = null; fresh(id, p); return cap && cap.o; };
    { const o = await one(roni, 'windows'); chk(o && o.who === 'roni' && o.sprite === 'roni', `Roni's windows: who ${o && o.who} face ${o && o.sprite}`); }
    { const sid = stranger(4243); if (chk(sid, 'no stranger house')) { const o = await one(sid, 'windows'); chk(o && o.who == null && o.sprite && o.sprite !== 'dot' && (G.tenantsIn(sid).includes(o.sprite) || /^walker_[1-8]$/.test(o.sprite)), `a stranger's windows: who ${o && o.who} face ${o && o.sprite} (${G.tenantsIn(sid)})`); say(`a stranger's: face ${o && o.sprite}`); } }
    { const id = home('hannah'); if (id) { const o = await one(id, 'paint'); chk(o && o.who === 'hannah' && o.sprite === 'hannah', `Hannah's paint: who ${o && o.who} face ${o && o.sprite}`); let n = 0; for (let i = 0; i < 40; i++) for (const k of ['color', 'color2', 'about', 'leaned']) if (o.words[k] && o.words[k]()) n++; chk(n > 0, "Hannah says nothing in her own place's Paint"); } }
    { const id = home('baileys'); if (id) { for (const g of ['tile', 'windows', 'mow']) { const o = await one(id, g); chk(o && o.who === 'dez' && o.clean === true, `Baileys' ${g}: who ${o && o.who} clean ${o && o.clean}`); let rough = 0; for (let i = 0; i < 60; i++) for (const k in o.words || {}) { const f = o.words[k]; const l = typeof f === 'function' ? f({}) : null; if (typeof l === 'string' && ROUGH.test(l)) rough++; } chk(!rough, `Baileys' ${g}: ${rough} rough lines`); } } }
    { const id = home('phil'); if (id) { const o = await one(id, 'windows'); chk(o && o.who == null && o.sprite === '_nobody', `Phil's windows: who ${o && o.who} face ${o && o.sprite}`); } }
    say("Roni's by name; a stranger with a face; Hannah at hers; Dez only and clean at the Baileys'; nobody at Phil's");
  }

  // ---------------------------------------------------------------- the days: when they come, and when they don't
  if (all || part === 'days') {
    const st = () => S().fix.days || (S().fix.days = { today: null, seen: {}, snowy: 0, lights: {}, lit: {} });
    const clear = () => { const s = st(); s.today = null; s.seen = {}; s.snowy = 0; s.lights = {}; s.lit = {}; };
    const L0 = DY.lights.chance, S0 = DY.snow.chance, M0 = DY.moving.chance; DY.lights.chance = DY.snow.chance = DY.moving.chance = 1;   // every time it can, for the test
    const W5 = winterDay(5, false) || 33; toDay(W5); S().clock = 7;
    const roll = () => { const n = []; const r = FX.dayOffers(S().day, n); return { r, n }; };
    S().level = 1; clear(); chk(!roll().r, 'an offer at Level 1'); S().level = 2;
    clear(); { const { r, n } = roll(); chk(r && r.kind === 'lights' && n.length === 1 && !/christmas|hanukkah|holiday|xmas|kwanzaa|santa/i.test(n[0].text), `winter day 5, Level 2: ${r && r.kind} · "${n[0] && n[0].text}"`); }
    chk(!roll().r, 'a second offer the same day');
    // one a day, and never on a lockout, squatter, move-out or story day
    const blocked = why => { clear(); const r = roll().r; chk(!r, `an offer on a ${why} day`); return !r; };
    { const h = FX.rec(roni); h.lockout = { day: S().day, who: 'roni' }; blocked('lockout'); delete h.lockout; }
    { const old = SQ.active; const H0 = S().honor; S().honor = Object.assign({}, H0 || {}, { squat: { lot: 'elm_9', who: 'x', day: S().day } }); blocked('squatter'); S().honor = H0; }
    { S().did = S().did || {}; const m = S().did.moved_out; S().did.moved_out = S().day; blocked('move-out'); S().did.moved_out = m; }
    { const tid = 'lgs_test_' + S().day; S().msgs.dyn[tid] = { id: tid, story: true }; S().msgs.queue.push({ id: tid, at: 'morning', day: S().day }); blocked('story'); S().msgs.queue = S().msgs.queue.filter(q => q.id !== tid); delete S().msgs.dyn[tid]; }
    // Lights: only winter days 1 to 11, once a house each winter
    { clear(); const d12 = winterDay(12, false); if (d12) { toDay(d12); chk(!roll().r || roll().r.kind !== 'lights', 'Lights on winter day 12'); } toDay(5); clear(); chk(!roll().r, 'an offer in the fall'); toDay(W5); }
    { clear(); const owned = S().owned.filter(id => FX.isHouse(id) && G.tenantsIn(id).length); for (const id of owned) st().lights[id] = Math.floor((W5 - 1) / 112) + 1; chk(!roll().r, 'Lights again at a house that had them this winter'); }
    // one new kind at a time: Lights seen yesterday, Snow waits
    const S9 = winterDay(6, true, 11); if (chk(S9, 'no snowy winter day 6 to 11 in six years')) { toDay(S9); clear(); st().seen.lights = S9 - 1; st().snowy = 2; const r = roll().r; chk(!r || r.kind !== 'snow', `Snow a day after Lights was new: ${r && r.kind}`); st().today = null; st().seen.lights = S9 - 9; st().snowy = 2; const r2 = roll().r; chk(r2 && r2.kind === 'snow', `Snow once Lights is a week old: ${r2 && r2.kind}`);
      // every third snowy morning: the counter is back to 0 after one; two more snowy mornings and still none
      st().today = null; st().snowy = 1; { const r5 = roll().r; chk(!r5 || r5.kind !== 'snow', 'Snow on the second snowy morning after the last'); }
      // never at Phil's, Hannah's, Alexis's or Pablo's (somebody has to come out); the Baileys' is fine
      const ph = home('phil'), hn = home('hannah');
      let atPhil = 0, atHannah = 0; for (let i = 0; i < 60; i++) { st().today = null; st().snowy = 3; const r3 = roll().r; if (r3 && r3.house === ph) atPhil++; if (r3 && r3.house === hn) atHannah++; } chk(!atPhil && !atHannah, `Snow Day at Phil's ${atPhil}, Hannah's ${atHannah} (of 60)`);
      // it closes when they leave for work
      st().today = null; st().snowy = 3; const r4 = roll().r; S().clock = DY.snow.until_hour + 0.1; chk(r4 && !FX.dayOf(r4.house), 'Snow Day still open after work time'); S().clock = 7; say(`snow on day ${S9}: every third snowy morning, never at Phil's or Hannah's, closes at ${DY.snow.until_hour}`); }
    // Moving Day: move-ins only, never the eight, never Phil, Dez only at the Baileys'
    const CD = calmDay(); toDay(CD); S().clock = 11; clear();
    { const hh = F.PM.makeHousehold(5151); F.join(hh); F.keep(hh); const l = freeLot(hh.people.length); buy(l.id); const info = { lot: l.id }; S().hh[hh.id] = info; NC.settleIn(hh, l.id); const r = FX.movingOffer(l.id, hh); chk(r && r.kind === 'moving' && r.who === 'neighbor' && FX.dayOf(l.id), `a stranger moving in: ${JSON.stringify(r)}`); H.mover = l.id; }
    for (const k of ['phil', 'hannah']) { clear(); const id = home(k); const hh = F.PM.legendHousehold(k, S().day); const r = id && FX.movingOffer(id, hh); chk(!r, `Moving Day for ${k}: ${JSON.stringify(r)}`); }
    { clear(); const r = FX.movingOffer(roni, { people: [{ id: 'roni' }] }); chk(!r, 'Moving Day for Roni'); }
    { clear(); const id = home('baileys'), hh = F.PM.legendHousehold('baileys', S().day); const r = id && FX.movingOffer(id, hh); chk(r && r.who === 'dez', `the Baileys moving in: ${JSON.stringify(r)}`); }
    // no: free, and it doesn't come back
    { clear(); const c0 = S().cash, e0 = S().energy, p0 = G.tenantsIn(H.mover).map(t => S().tenants[t].pts); FX.dayNow('moving', H.mover); FX.dayNo(H.mover); chk(!FX.dayOf(H.mover) && S().cash === c0 && S().energy === e0 && G.tenantsIn(H.mover).every((t, i) => S().tenants[t].pts === p0[i]), 'saying no cost something or left it open'); const n = []; FX.dayOffers(S().day, n); chk(!n.length && !FX.dayOf(H.mover), 'it came back after no'); }
    // the rewards: hearts by grade, the tip never more than a day's rent, the coffee 1
    { const mid = () => { for (const t of Object.keys(S().tenants)) if (S().tenants[t].house) S().tenants[t].pts = Math.min(S().tenants[t].pts || 0, 40); };   // room to gain: hearts stop at the top
      const grade = (kind, id, g, who) => { clear(); mid(); FX.dayNow(kind, id, who); const p0 = G.tenantsIn(id).map(t => S().tenants[t].pts), c0 = S().cash, e0 = S().energy; const r = FX.dayDone(id, { grade: g }); return { r, dp: G.tenantsIn(id).map((t, i) => S().tenants[t].pts - p0[i]), dc: S().cash - c0, de: S().energy - e0 }; };
      toDay(CD); S().clock = 7; S().energy = S().maxEnergy; const rent = FX.dayRent(H.mover);   // the hour goes by with energy spent: full is first thing
      const a = grade('moving', H.mover, 'S'), c = grade('moving', H.mover, 'B'), f = grade('moving', H.mover, 'D');
      chk(a.r.band === 'A' && a.dp.every(x => x === 20) && a.dc > 0 && a.dc <= Math.max(5, rent) && a.dc <= DY.rewards.moving.A.tip, `Moving A: hearts ${a.dp}, tip ${a.dc} (a day's rent ${Math.round(rent)})`);
      chk(c.r.band === 'B' && c.dp.every(x => x === 0) && c.dc >= 0 && c.dc <= rent * .5 + 1, `Moving B: hearts ${c.dp}, tip ${c.dc}`);
      chk(f.r.band === 'F' && f.dp.every(x => x === 0) && f.dc === 0, `Moving D: hearts ${f.dp}, cash ${f.dc}`);
      S().energy = S().maxEnergy - 1; const sA = grade('snow', roni, 'A'); S().energy = S().maxEnergy - 1; const sB = grade('snow', roni, 'B'); S().energy = S().maxEnergy - 1; const sC = grade('snow', roni, 'C'); chk(sA.de === 1 && sA.dp.every(x => x === 20) && sA.dc === 0, `Snow A: energy ${sA.de}, hearts ${sA.dp}, cash ${sA.dc}`); chk(sB.de === 1 && sB.dp.every(x => x === 0), `Snow B: energy ${sB.de}, hearts ${sB.dp}`); chk(sC.de === 0 && sC.dp.every(x => x === 0), `Snow C: energy ${sC.de}, hearts ${sC.dp}`);
      toDay(W5); buy('elm_5'); mid(); const sameSt = G.lot('elm_5').street === G.lot(roni).street, n0 = G.tenantsIn('elm_5').map(t => S().tenants[t].pts); const lA = grade('lights', roni, 'A'); const n1 = G.tenantsIn('elm_5').map(t => S().tenants[t].pts);
      chk(lA.r.lit && FX.litOn(roni) && lA.dp.every(x => x === 20) && (!sameSt || n1.every((x, i) => x - n0[i] === 20)), `Lights A: lit ${FX.litOn(roni)}, hearts ${lA.dp}, the street ${n1.map((x, i) => x - n0[i])} (same street ${sameSt})`);
      const lC = grade('lights', 'elm_5', 'B'); chk(lC.r.lit && FX.litOn('elm_5') && lC.dp.every(x => x === 0), `Lights B: lit ${FX.litOn('elm_5')}, hearts ${lC.dp}`);
      buy('elm_3'); const lF = grade('lights', 'elm_3', 'D'); chk(!lF.r.lit && !FX.litOn('elm_3') && lF.dp.every(x => x === 0), `Lights D: lit ${FX.litOn('elm_3')}, hearts ${lF.dp}`);
      toDay(W5 + 28); chk(!FX.litOn(roni), 'still lit in spring'); toDay(W5 + 112); chk(!FX.litOn(roni), "still lit the next winter (it's once a winter)");
      say(`rewards: Moving A ${a.dc} + a heart, B ${c.dc}, D nothing; Snow A a heart + the coffee, B the coffee, C nothing; Lights A a heart for the house and the street, B lit all winter too, D dark`); }
    DY.lights.chance = L0; DY.snow.chance = S0; DY.moving.chance = M0; clear(); toDay(5);
  }

  // ---------------------------------------------------------------- the three days, played
  if (part === 'dayplay') {   // long (fifteen plays): its own run, &kinds=lights|snow|moving
    S().level = 2; toDay(winterDay(4, false) || 32); S().clock = 7.5;
    const mover = H.mover || stranger(6262), KS = params.get('kinds'), QS = params.get('qs') ? params.get('qs').split(',').map(Number) : [100, 55, 5];
    for (const [kind, id, who] of [['lights', roni], ['snow', roni], ['moving', mover], ['moving', home('baileys'), 'dez'], ['lights', home('baileys')]]) {
      if (!id || (KS && !KS.split(',').includes(kind))) continue;
      for (const [q, band] of [[100, 'A'], [55, 'C'], [5, 'F']].filter(x => QS.includes(x[0]))) {
        const s = S().fix.days = S().fix.days || { seen: {}, lights: {}, lit: {} }; s.today = null; s.lit = {}; s.lights = {}; FX.dayNow(kind, id, who || (kind === 'moving' ? 'neighbor' : null)); S().energy = S().maxEnergy - (kind === 'snow' ? 1 : 0); await open(id); cap = null;   // Snow: started at 8:30, done after 9:30
        const e0 = S().energy, c0 = S().cash; ui.fixTest = ends(q); const pr = ui.fixDay(id, 'me', 'house', null); await until(() => $('#fixroot'), 8000); await clickDone(); await pr; ui.fixTest = null;
        const t = s.today, de = S().energy - e0, dc = S().cash - c0;
        chk(t && t.done === 'me' && t.grade && FX.rules() && (t.grade === 'F' ? band === 'F' : true), `${kind} q${q}: done ${t && t.done} grade ${t && t.grade}`);
        const got = t && t.grade ? FX.rules().days.rewards[kind][['S+', 'S', 'A'].includes(t.grade) ? 'A' : t.grade === 'B' ? 'B' : t.grade === 'C' ? 'C' : 'F'] : {};
        chk(de === -DY.energy + (got.coffee || 0), `${kind} q${q} (${t && t.grade}): energy ${de}`);
        if (kind === 'lights') chk(FX.litOn(id) === !!got.lit, `lights ${t && t.grade}: lit ${FX.litOn(id)}`);
        chk(cap && cap.info.id === kind && cap.o.out === false, `${kind}: the frame opened ${cap && cap.info.id}, out ${cap && cap.o.out}`);
        if (realOf(id) === 'baileys') chk(cap && cap.o.who === 'dez' && cap.o.sprite === 'bailey_dez' && cap.o.clean, `Baileys' ${kind}: who ${cap && cap.o.who} face ${cap && cap.o.sprite} clean ${cap && cap.o.clean}`);
        else chk(cap && cap.o.sprite && cap.o.sprite !== 'dot' || id === roni, `${kind}: face ${cap && cap.o.sprite}`);
        say(`${kind} at ${id} q${q}: ${t && t.grade} · energy ${de} · cash ${dc} · who ${cap && cap.o.who} · face ${cap && cap.o.sprite}`);
      }
    }
    // quitting on the start card: energy back, still open
    { const s = S().fix.days; s.today = null; FX.dayNow('lights', roni); await open(roni); S().energy = S().maxEnergy; ui.fixTest = null; const pr = ui.fixDay(roni, 'me', 'house', null); const q = await until(() => $('#fixroot [data-go="quit"]'), 8000); if (q) q.click(); await pr; chk(S().energy === S().maxEnergy && FX.dayOf(roni), `quit at the start: energy ${S().energy}, open ${!!FX.dayOf(roni)}`); }
    // the row on the card and the house menu button
    { await open(roni); ui.openFix(roni, 'house'); await wait(150); const row = $('#overlay .fxrow.day'); chk(row && /Holiday Lights/.test(row.textContent) && $('#overlay [data-day="no"]'), 'the day row on the Fix it up card: ' + (row && row.textContent.slice(0, 80))); ui.closeModal();
      chk(/Lights to hang/.test(ui.fixMenuHtml(roni)) && ui.houseWants(roni), 'the house menu button / badge'); }
  }
  function realOf(id) { for (const t of G.tenantsIn(id)) { const k = G.realOf(t); if (k) return k; } return null; }

  // ---------------------------------------------------------------- a save from before round 9
  if (all || part === 'oldsave') {
    toDay(5); fresh(roni, 'walls'); const h = FX.rec(roni); h.work = h.work || {}; h.work.walls = { rounds: [{ game: 'wallpaper', round: 0 }, { game: 'wallpaper', round: 1 }], got: [], day: -1, pick: null };
    delete S().fix.days; const c = FX.choices(roni, 'walls'); chk(c.me && c.me.game === 'wallpaper' && !c.me.alt, `an old walls job: game ${c.me && c.me.game}, Paint offered ${!!(c.me && c.me.alt)}`);
    const n = []; S().level = 2; FX.dayOffers(S().day, n); chk(!!S().fix.days, 'no days record made for an old save'); chk(!FX.dayOf(roni), 'an old save gets a day offer in the fall'); fresh(roni, 'walls');
    say('an old save: its walls job goes on as Wallpaper; the days start empty');
  }

  // ---------------------------------------------------------------- the thumb rule for the nine (in the real game, at this window's size)
  if (part === 'edge') {
    const AB = ($('#app') || document.body).getBoundingClientRect(), X0 = AB.left, Y0 = AB.top, Hh = Math.round(AB.height), Ww = Math.round(AB.width);
    const TL = $('#testlog'), tlv = TL ? TL.style.visibility : ''; const hideLog = on => { if (TL) TL.style.visibility = on ? 'hidden' : tlv; };
    const btnsLow = () => { hideLog(true); const r = [...document.querySelectorAll('#fixroot button, #fixroot [data-go]')].filter(b => b.offsetParent).map(b => [b.dataset.go || b.textContent.trim().slice(0, 12), Math.round(Y0 + Hh - b.getBoundingClientRect().bottom)]).filter(x => x[1] < 90); hideLog(false); return r; };
    const only = params.get('games'), games = only ? only.split(',') : ['windows', 'tile', 'pipes', 'paint', 'patch', 'mow', 'lights', 'snow', 'moving'];
    S().level = 2; toDay(winterDay(4, false) || 32); S().clock = 7.5;
    for (const game of games) {
      S().energy = 10; let c = null; ui.fixTest = { onView: (v, sim, Fr) => { c = { v, sim, F: Fr }; } }; const id = roni; await open(id); let pr;
      if (['lights', 'snow', 'moving'].includes(game)) { const s = S().fix.days = S().fix.days || { seen: {}, lights: {}, lit: {} }; s.today = null; FX.dayNow(game, id); pr = ui.fixDay(id, 'me', 'house', null); }
      else { const p = RENO[game]; fresh(id, p); if (game === 'patch') FX.rec(id).holes = { x: 1 }; if (game === 'tile') P0(FX.rec(id), p); if (p === 'yard') toDay(5); pr = ui.fixRound(id, p, 'house', { room: ui.fixRoomFor(id, game), pick: game === 'paint' ? 'paint' : null }); }
      const st = await until(() => $('#fixroot [data-go="go"]'), 10000); await wait(700); const b1 = btnsLow(); if (st) st.click(); await wait(400);
      let low = 1e9, drag = 1e9, n = 0; const t0 = performance.now();
      while (c && performance.now() - t0 < 4000 && !c.sim.over) { const s = c.v.show && c.v.show(), G0 = c.F.G; if (s && s.path && s.path.length) { n++; const ys = s.path.map(q => (G0.AH - q[1]) * G0.k); low = Math.min(low, ...ys); const far = s.path.length > 1 && Math.hypot(s.path[s.path.length - 1][0] - s.path[0][0], s.path[s.path.length - 1][1] - s.path[0][1]) > 4; if (far) drag = Math.min(drag, ys[0]); } await wait(60); }
      if (c) c.F.pause(); const pq = await until(() => $('#fixroot [data-go="quit"]'), 4000); await wait(400); const b3 = btnsLow(); if (pq) pq.click(); await pr; await wait(300);
      const ok = !b1.length && !b3.length && (low > 1e8 || low >= 90) && (drag > 1e8 || drag >= 120);
      const txt = `${game} ${Ww}x${Hh}: card buttons low ${b1.concat(b3).map(x => x.join(' ')).join(', ') || 'none under 90'}; the hand: lowest touch ${low > 1e8 ? '-' : Math.round(low)} px, lowest drag start ${drag > 1e8 ? '-' : Math.round(drag)} px (${n} looks)`;
      chk(ok, txt); say(txt); ui.fixTest = null; fresh(id, RENO[game] || 'x'); toDay(winterDay(4, false) || 32);
    }
  }
  return null;
}

// ---------------------------------------------------------------- the big moments (Kip, 2026-12-23). ?test=fixmoments&moments=1
//   every scene draws with the player's own look and Moss's words; what queues each one; it waits for a clear screen and a new day;
//   an old save starts with what it already did. &pic=<scene>&ms=1800 (&street=, &business=): one scene, left up for a picture
export async function runMoments(name, ui, map, house, params, logEl, out, bad, chk, say) {
  const OP = await import('./opening.js'), { placeName } = await import('../biz/own.js'), buy = id => { if (!G.owned(id)) { S().sale[id] = 1; G.buy(id); } return id; };
  const ORDER = ['first_rent', 'moving_out', 'arrive_northside', 'arrive_westwood', 'arrive_riverside', 'arrive_cedarvale', 'street_top', 'street_hell', 'going_broke', 'first_business'];
  const L = OP.lines().moments, scene = () => $('.opintro.moment'), text = () => ($('.opintro.moment .optext') || {}).textContent || '';
  const VARS = { street_top: { street: params.get('street') || 'Kelly St' }, first_business: { business: params.get('business') || placeName('diner') || 'the diner' } };
  const fresh = () => { S().moments = { seen: {}, q: [], day: null, v: 1, old: false, base: true }; return S().moments; };
  ui.setScreen('map'); await wait(300);
  const pic = params.get('pic');
  if (!pic && !params.get('moments')) { chk(false, 'open this one with &moments=1: without it a test never queues a scene'); return; }
  if (pic) { fresh(); ui.momentPlay(pic, VARS[pic]); await until(scene, 5000); await wait(+(params.get('ms') || 1800)); window.__freeze = true; return 'pic'; }
  // 1. each scene: it comes up, the player is drawn, the words are Moss's, a tap ends it
  let drawn = 0; window.__meSpy = () => { drawn++; };
  for (const k of ORDER) {
    fresh(); drawn = 0; const fill = s => s.replace(/\{(\w+)\}/g, (m, w) => (VARS[k] || {})[w] || m), want = L[k].lines.map(fill), q = L[k].who === 'caption' ? s => s : s => '"' + s + '"';
    const pr = ui.momentPlay(k, VARS[k]); const ov = await until(scene, 5000);
    const t1 = await until(() => text() === q(want[0]) && text(), 3000), t2 = want[1] ? await until(() => text() === q(want[1]) && text(), 5000) : true;
    const cv = ov && ov.querySelector('canvas'), px = cv ? cv.getContext('2d').getImageData(cv.width >> 1, cv.height >> 2, 1, 1).data : [0, 0, 0];
    chk(ov && t1 && t2, `${k}: words "${text()}" want ${JSON.stringify(want.map(q))}`); chk(drawn > 0, `${k}: the player was never drawn`); chk(px[0] + px[1] + px[2] > 40, `${k}: the picture is dark (${px.slice(0, 3)})`);
    ov.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await pr; chk(!scene(), `${k}: a tap didn't end it`);
    chk(S().moments.seen[k] === S().day, `${k}: not marked seen`);
  }
  window.__meSpy = null;
  say(`all ${ORDER.length} scenes come up with the player drawn and Moss's words (one or two beats), and a tap ends each`);
  // 2. what queues each one
  { const m = fresh(), q = () => m.q.map(x => x.k);
    const r = buy('elm_1'), t = G.tenantsIn(r)[0]; if (chk(t, 'nobody at elm_1')) { S().tenants[t].due = 40; delete (S().did || {}).rent_day; G.collectAll(); }
    const go = (from, to, look) => { if (!look) S().hood = to; G.emit('hood', { from, to }); };   // a real trip puts you there first (hoods.js go); only looking over the hedge at Cedarvale doesn't
    go('midtown', 'cedarvale', true); chk(!q().includes('arrive_cedarvale'), 'only looking at Cedarvale queued the arrival');
    go('midtown', 'northside'); go('northside', 'cedarvale'); go('cedarvale', 'midtown');
    S().streetNames = Object.assign({}, S().streetNames, { 'Elm St': 'Kelly St' }); G.emit('change');
    S().honor = S().honor || {}; S().honor.log = (S().honor.log || []).concat([[S().day, 'Elm St', -1, -2]]); G.emit('change');
    S().biz = Object.assign({}, S().biz, { diner: Object.assign({}, (S().biz || {}).diner, { own: true }) }); G.emit('change');
    const want = ['first_rent', 'arrive_northside', 'arrive_cedarvale', 'street_top', 'street_hell', 'first_business'];
    chk(JSON.stringify(q()) === JSON.stringify(want), `queued ${q()} want ${want}`);
    chk((m.q.find(x => x.k === 'street_top') || {}).vars.street === 'Kelly St' && (m.q.find(x => x.k === 'first_business') || {}).vars.business === placeName('diner'), 'the street or business name is wrong: ' + JSON.stringify(m.q.map(x => x.vars)));
    go('midtown', 'northside'); go('northside', 'midtown'); chk(q().length === want.length, 'queued twice');
    say('queued: ' + q().join(', ') + ` (street ${m.q.find(x => x.k === 'street_top').vars.street}, business ${m.q.find(x => x.k === 'first_business').vars.business}); looking at Cedarvale, a second arrival and Midtown: nothing`);
    // 3. it waits: a window, a mini-game, the house menu, the opening; one a day
    const none = async (why, ms = 3200) => { await wait(ms); chk(!scene(), 'a scene came up over ' + why); };
    ui.modal('<div>test</div>'); await none('a window'); ui.closeModal();
    const fr = document.createElement('div'); fr.id = 'fixroot'; document.body.appendChild(fr); await none('a mini-game'); fr.remove();
    const op = S().honor.open; S().honor.open = { step: 'chet' }; await none('the opening'); S().honor.open = op;
    ui.sheetOpen = true; await none('the house menu'); ui.sheetOpen = false;
    const a = await until(scene, 6000); chk(a && a.dataset.moment === 'first_rent', 'the first one never came once the screen was clear: ' + (a && a.dataset.moment)); if (a) { a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await until(() => !scene(), 2000); }
    await none('the same day (a second one)', 4500);
    const d0 = S().day; S().day++; const b = await until(scene, 8000); chk(b && b.dataset.moment === 'arrive_northside', 'the next day the next one never came: ' + (b && b.dataset.moment)); if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await until(() => !scene(), 2000); S().day = d0;
    say('it waited through a window, a mini-game, the opening and the house menu, played the first once clear, then nothing more that day; the next day the next one');
    m.q = []; }
  // 4. an old save: what it already did is marked, nothing queues
  { S().moments = undefined; const d0 = S().day; S().day = 30; S().did = Object.assign({}, S().did, { rent_day: 12 }); S().hood = 'northside'; const m = OP.M(); G.emit('change');
    chk(m.old && m.seen.first_rent && m.seen.arrive_northside && m.seen.street_top && m.seen.first_business && !m.q.length, 'old save: ' + JSON.stringify(m));
    say('an old save: ' + Object.keys(m.seen).join(', ') + ' already done, nothing queued'); S().day = d0; S().hood = 'midtown'; S().moments = undefined; }
  ui.setScreen('map');
}
// ---------------------------------------------------------------- the shifts (Kip, 2026-12-23). ?test=fixshifts. The corner store's bagging shift from the store's own screen; the car wash's from the car wash's; the club's merged but out of reach; One Shirt not in
export async function runShifts(name, ui, map, house, params, logEl, out, bad, chk, say) {
  const SC = await import('../biz/screen.js'), toasts = () => [...document.querySelectorAll('#toasts .toast span')].map(e => e.textContent);
  const autoplay = (q, mistakes) => ({ skipIntro: true, quick: true, onView: (v, sim) => { const sc = sim.score.bind(sim); sim.score = () => Object.assign(sc(), { q, mistakes }); sim.over = true; } });
  const clickDone = async () => { const b = await until(() => $('#fixroot [data-go="done"]'), 15000); const card = b ? $('#fixroot .fx-card').textContent.replace(/\s+/g, ' ') : ''; if (b) b.click(); await until(() => !$('#fixroot'), 8000); await wait(300); return card; };
  const errs = []; const oe = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ')); oe.apply(console, a); };
  S().clock = 11; S().energy = 12; ui.setScreen('map'); await wait(200); document.body.classList.add('still');
  ui.tapLot(G.lot('shop_store')); await until(() => ui.screen === 'biz' && ui.biz && ui.biz.id === 'store', 8000); await wait(500);
  ui.setBizSheet(true); await wait(400);
  const btn = () => $('#bizWork'), panel = () => ($('#bizPanel') || {}).textContent || '';
  chk(btn() && !btn().disabled && /3/.test(btn().textContent), 'the store: a Work a shift button: ' + (btn() || {}).textContent);
  chk(!/undefined|NaN|\{|\[object/.test(panel()), 'the store menu: no holes in the words');
  const pic = params.get('pic');
  if (pic) { ui.fixTest = pic === 'end' ? autoplay(+(params.get('q') || 92), 0) : pic === 'card' ? null : { skipIntro: true }; btn().click(); await until(() => $('#fixroot canvas'), 15000); await wait(+(params.get('ms') || 4000)); window.__freeze = true; return 'pic'; }
  // 1. backing out at the start card costs nothing
  { const e0 = S().energy, m0 = S().cash, c0 = S().clock; ui.fixTest = null; btn().click(); const q = await until(() => $('#fixroot [data-go="quit"]'), 15000); chk(!!q, 'tapping it opens the bagging game: ' + (($('#fixroot .fx-card h2') || {}).textContent || '?'));
    if (q) q.click(); await until(() => !$('#fixroot'), 8000); await wait(300);
    chk(S().energy === e0 && S().cash === m0 && S().clock === c0 && !((S().bizShift || {}).store || {}).shifts, 'backing out at the start: energy back, no pay, no time, nothing counted'); }
  // 2. a good shift: pay, a level, two hours, 3 energy
  const pay = g => Math.round(50 * [.3, .6, .8, 1, 1.2, 1.4, 1.6][['F', 'D', 'C', 'B', 'A', 'S', 'S+'].indexOf(g)]);
  for (const [q, mis, lv] of [[96, 0, 1], [8, 6, 1]]) {
    S().workedOn = {}; ui.setBizSheet(true); await wait(300); const e0 = S().energy, m0 = S().cash, c0 = S().clock; let got = null; const real = SC.SHIFTS.store.play; SC.SHIFTS.store.play = (u, l) => { const p = real(u, l); p.then(r => { got = r; }); return p; };
    ui.fixTest = autoplay(q, mis); btn().click(); await until(() => $('#fixroot'), 15000); const card = await clickDone(); SC.SHIFTS.store.play = real; await until(() => got, 5000);
    const d = S().bizShift.store, want = got ? pay(got.grade) : -1;
    chk(got && Math.round(S().cash - m0) === want && S().energy === e0 - 3 && Math.abs(((S().clock - c0 + 24) % 24) - 2) < .01, `shift q${q}: grade ${got && got.grade}, paid ${Math.round(S().cash - m0)} (want ${want}), energy ${e0}->${S().energy}, clock +${(S().clock - c0).toFixed(2)}`);
    chk(d.level === lv, `shift q${q}: store level now ${d.level + 1} (want ${lv + 1})`);
    await wait(1200); const T = toasts(); chk(T.some(s => s.includes(G.fmtMoney(want))), 'the toast: ' + T.join(' | ')); say('   end card: ' + card.slice(0, 220));
  }
  ui.setBizSheet(true); await wait(300); chk(/Shifts worked: 2, level 2/.test(panel()), 'the menu counts them: ' + (panel().match(/Shifts worked[^,]*, level \d+[^A-Z]*/) || ['none'])[0]);
  chk(btn().disabled && /already worked today/.test(btn().textContent), 'one shift a day: ' + btn().textContent); S().day++; ui.renderBiz(); chk(!btn().disabled, 'and the next day there is another'); S().day--;
  // 3. walking out mid-shift: no pay, the energy's spent
  { S().workedOn = {}; ui.renderBiz(); const e0 = S().energy, m0 = S().cash; ui.fixTest = { skipIntro: true, quick: true }; btn().click(); await until(() => $('#fixroot canvas'), 15000); await wait(1500);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); const q = await until(() => $('#fixroot [data-go="quit"]'), 5000); if (q) q.click(); await until(() => !$('#fixroot'), 8000); await wait(400);
    chk(q && S().cash === m0 && S().energy === e0 - 3 && S().bizShift.store.shifts === 2, `walking out: no pay, 3 energy spent (${e0}->${S().energy}), not counted`); }
  // 4. the real game runs for a while in the store's own picture, no errors
  { S().workedOn = {}; ui.fixTest = { skipIntro: true }; ui.setBizSheet(true); await wait(300); btn().click(); const cv = await until(() => $('#fixroot canvas'), 15000); await wait(5000);
    let lit = 0; try { const c = document.createElement('canvas'); c.width = 60; c.height = 120; const x = c.getContext('2d'); x.drawImage(cv, 0, 0, 60, 120); const d = x.getImageData(0, 0, 60, 120).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); lit = seen.size; } catch (e) {}
    chk(cv && lit > 20, `five seconds of real bagging: ${lit} colors on screen`);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); const q = await until(() => $('#fixroot [data-go="quit"]'), 5000); if (q) q.click(); await until(() => !$('#fixroot'), 8000); await wait(300); }
  ui.setBizSheet(false); ui.closeBiz && ui.closeBiz(true); await wait(400);
  // 5. the club's: in, ready, nothing on the map opens it. The car wash opens from its own lot (2026-12-23). One Shirt: not in
  chk(SC.SHIFTS.club && SC.SHIFTS.wash && SC.SHIFTS.store && SC.SHIFTS.laundry, 'the club, car wash and laundromat shifts are in');
  chk(SC.SHIFTS.club.ready() && SC.SHIFTS.club.game() === 'healthbar' && SC.SHIFTS.store.game() === 'bag', 'the club\'s shift is The Health Bar (club.json own.shift_game); the store\'s is still Bag It');
  chk(Object.values(SC.SHIFTS).every(s => !s.game || s.game() !== 'booth'), 'Lights and Music (booth) is no business\'s shift');
  { const lots = (G.D && G.D.world ? G.D.world.lots() : []) ; let opened = []; const ob = ui.openBiz; ui.openBiz = function (id) { opened.push(id); return Promise.resolve(); };
    const ids = lots.length ? lots.map(l => l.id) : ['shop_diner', 'shop_store', 'shop_mart', 'shop_laundry']; for (const id of ids) { const l = G.lot(id); if (!l) continue; try { if (/shop|club|wash|biz/.test(id)) ui.tapLot(l); } catch (e) {} } ui.openBiz = ob; if (ui.closeModal) ui.closeModal(); if (ui.closeSheet) ui.closeSheet();
    chk(!opened.includes('club'), 'no lot opens the club: ' + [...new Set(opened)].join(', ')); chk(opened.includes('wash'), 'the car wash lot opens the car wash'); }
  // 5b. a shift from the car wash's own button: paid, 3 energy, two hours, one a day
  { S().clock = 11; S().energy = 12; S().workedOn = {}; ui.setScreen('map'); await wait(300); ui.tapLot(G.lot('shop_car_wash')); await until(() => ui.screen === 'biz' && ui.biz && ui.biz.id === 'wash', 10000); await wait(500); ui.setBizSheet(true); await wait(400);
    chk(btn() && !btn().disabled, 'the car wash: a Work a shift button: ' + (btn() || {}).textContent); chk(!/undefined|NaN|\{|\[object/.test(panel()), 'the car wash menu: no holes in the words');
    const e0 = S().energy, m0 = S().cash, c0 = S().clock; ui.fixTest = autoplay(80, 0); btn().click(); await until(() => $('#fixroot'), 15000); const card = await clickDone(); await wait(600);
    chk(S().cash > m0 && S().energy === e0 - 3 && Math.abs(((S().clock - c0 + 24) % 24) - 2) < .01, `car wash shift: paid ${Math.round(S().cash - m0)}, energy ${e0}->${S().energy}, clock +${(S().clock - c0).toFixed(2)}`); say('   end card: ' + card.slice(0, 220));
    ui.setBizSheet(true); await wait(300); chk(btn().disabled && /already worked today/.test(btn().textContent), 'the car wash: one shift a day: ' + btn().textContent);
    ui.setBizSheet(false); ui.closeBiz && ui.closeBiz(true); await wait(400); }
  // 5c. the laundromat's shift, Spin Cycle (Sawyer), from Suds City's own button (2026-12-23): paid, 3 energy, two hours, one a day, its words whole
  { S().clock = 11; S().energy = 12; S().workedOn = {}; ui.setScreen('map'); await wait(300); ui.tapLot(G.lot('shop_laundry')); await until(() => ui.screen === 'biz' && ui.biz && ui.biz.id === 'laundry', 10000); await wait(500); ui.setBizSheet(true); await wait(400);
    chk(btn() && !btn().disabled && /3/.test(btn().textContent), 'the laundromat: a Work a shift button: ' + (btn() || {}).textContent); chk(!/undefined|NaN|\{|\[object/.test(panel()), 'the laundromat menu: no holes in the words');
    const e0 = S().energy, m0 = S().cash, c0 = S().clock; ui.fixTest = autoplay(96, 0); btn().click(); await until(() => $('#fixroot'), 15000); const card = await clickDone(); await wait(600);
    chk(Math.round(S().cash - m0) === pay('S') || Math.round(S().cash - m0) === pay('S+') || Math.round(S().cash - m0) === pay('A'), `laundromat shift: paid ${Math.round(S().cash - m0)}`); chk(S().energy === e0 - 3 && Math.abs(((S().clock - c0 + 24) % 24) - 2) < .01, `laundromat shift: energy ${e0}->${S().energy}, clock +${(S().clock - c0).toFixed(2)}`); say('   end card: ' + card.slice(0, 220));
    chk(!/undefined|NaN|\{[a-z]/.test(card), 'Spin Cycle end card: no holes in the words');
    await wait(1200); const T = toasts(); chk(T.some(s => /Inez pays you/.test(s)), 'the laundromat toast: ' + T.join(' | '));
    ui.setBizSheet(true); await wait(300); chk(btn().disabled && /already worked today/.test(btn().textContent), 'the laundromat: one shift a day: ' + btn().textContent); chk(/Shifts worked: 1, level 2/.test(panel()), 'the laundromat counts it: ' + (panel().match(/Shifts worked[^,]*, level \d+/) || ['none'])[0]);
    S().workedOn = {}; ui.renderBiz(); ui.fixTest = { skipIntro: true }; btn().click(); const cv = await until(() => $('#fixroot canvas'), 15000); await wait(5000);
    chk(!!cv, 'five seconds of real Spin Cycle in the laundromat'); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); const q = await until(() => $('#fixroot [data-go="quit"]'), 5000); if (q) q.click(); await until(() => !$('#fixroot'), 8000); await wait(300);
    ui.setBizSheet(false); ui.closeBiz && ui.closeBiz(true); await wait(400); }
  for (const f of ['js/fix/fold1.js', 'data/shift/fold1.json']) { const r = await fetch(f).catch(() => null); chk(!r || !r.ok, 'One Shirt (on its own) is not in: ' + f); }
  for (const [id, g] of [['club', 'healthbar'], ['wash', 'arches'], ['laundry', 'spin']]) { S().energy = 9; const m0 = S().cash; ui.fixTest = autoplay(80, 1); const p = ui.workFixShift(id, g, null); await until(() => $('#fixroot'), 15000); await clickDone(); const R = await p;
    chk(R && !R.quitAt && S().cash > m0, `${g} (${id}) plays through when asked: grade ${R && R.grade}, paid ${Math.round(S().cash - m0)}`); }
  // 6. The Health Bar from the club's own menu (12-23): the button, one whole real round, the usual pay ladder, 3 energy, two hours, once a day, and never Lights and Music
  { const OWN = await import('../biz/own.js'); delete S().bizShift.club; S().level = Math.max(S().level || 1, 8); if (!OWN.owns('club')) OWN.start('club', 0); S().clock = 18; S().energy = 12; S().workedOn = {}; ui.fixTest = null;
    ui.goBiz('club'); await until(() => ui.screen === 'biz' && ui.biz && ui.biz.id === 'club', 20000); await wait(800); ui.setBizSheet(true); await wait(400);
    chk(ui.biz && ui.biz.id === 'club' && btn() && !btn().disabled && /3/.test(btn().textContent), 'the club: a Work a shift button: ' + (btn() || {}).textContent);
    chk(!/Lights and Music|undefined|NaN|\{|\[object/.test(panel()), 'the club menu: no holes in the words, and no Lights and Music');
    const games = []; const wf = ui.workFixShift; ui.workFixShift = function (id, g, l) { games.push(g); return wf.apply(this, arguments); };
    const e0 = S().energy, m0 = S().cash, c0 = S().clock; let got = null; const real = SC.SHIFTS.club.play; SC.SHIFTS.club.play = (u, l) => { const p = real(u, l); p.then(r => { got = r; }); return p; };
    ui.fixTest = { skipIntro: true }; btn().click(); const cv = await until(() => $('#fixroot canvas'), 15000); const done = await until(() => $('#fixroot [data-go="done"]'), 400000);   // nobody behind the bar: the round runs out by itself
    const card = done ? $('#fixroot .fx-card').textContent.replace(/\s+/g, ' ') : ''; if (done) done.click(); await until(() => !$('#fixroot'), 8000); await wait(400); SC.SHIFTS.club.play = real; ui.workFixShift = wf; await until(() => got, 5000);
    const want = got && got.grade ? pay(got.grade) : -1;
    chk(cv && done && games.join() === 'healthbar', 'a whole real round of The Health Bar, to its end card: ' + card.slice(0, 160));
    chk(got && Math.round(S().cash - m0) === want && S().energy === e0 - 3 && Math.abs(((S().clock - c0 + 24) % 24) - 2) < .01, `the club shift: grade ${got && got.grade}, paid ${Math.round(S().cash - m0)} (want ${want}), energy ${e0}->${S().energy}, clock +${((S().clock - c0 + 24) % 24).toFixed(2)}`);
    ui.setBizSheet(true); await wait(300); chk(btn() && btn().disabled && /already worked today/.test(btn().textContent), 'one shift a day at the club too: ' + (btn() || {}).textContent);
    S().day++; ui.renderBiz(); chk(btn() && !btn().disabled, 'and the next day there is another'); S().day--; ui.setBizSheet(false); ui.closeBiz && ui.closeBiz(true); await wait(400); }
  delete S().bizShift.club; delete S().bizShift.wash; delete S().bizShift.laundry; ui.fixTest = null;
  chk(!errs.length, 'no errors: ' + errs.slice(0, 3).join(' | '));
  console.error = oe; ui.setScreen('map');
}
