// Round 8 (Kip): Sawyer's eight everyday repairs on Me. ?test=fixrepair&part=cards|play|who|story|oldsave|credits (default: all but credits)
//   cards    every one of the eight shows its game on Me (name and how bad), at every stage; Phil's and the Baileys' shower and toilet keep the old Me
//   play     the ways out: fixed, fixed for now (it can come back), still broken, left at the start card, left in the middle; a disaster by hand
//   who      who's passed in: Roni by name, a stranger as "the neighbor" with a face, nobody home, Dez only and clean at the Baileys'; clock, season, hand, motion, sound
//   story    Roni's cold shower from the story, fixed by the game, keeps its story (no extra comeback)
//   oldsave  a save with one of the eight already open (from before round 8) plays its game
//   credits  the rubber stamp's and the new repair sounds' credits on the Credits screen, on screen (&pic=1 leaves it up; &who=Panigrahi picks the line)
import * as G from '../game.js';
import * as store from '../store.js';
import * as FX from './fixup.js';
import * as F from '../folk.js';
import * as NC from '../newcomers.js';
import { _repair } from '../ui_fix.js';
import * as SP from '../speech.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 20000) => { for (let t = 0; t < ms; t += 50) { const r = fn(); if (r) return r; await wait(50); } return null; };
const $ = s => document.querySelector(s);
const S = () => G.S;
const EIGHT = { cold_shower: 'shower', drip_faucet: 'faucet', clog_toilet: 'plunger', dead_burner: 'burner', fridge_hum: 'fridge', drafty_window: 'foam', tv_fritz: 'tv', sticky_door: 'stickdoor' };
const TITLE = { shower: 'Cold Shower', faucet: 'Dripping Faucet', plunger: 'Clogged Toilet', burner: 'Dead Burner', fridge: 'Humming Fridge', foam: 'Drafty Window', tv: 'TV on the Fritz', stickdoor: 'Sticky Door' };
export const CREDIT_NAMES = ['Subhashish Panigrahi', 'Australopithecusman', 'Dymewiz', 'cameronmusic', 'uair01', 'InspectorJ', 'dobroide', 'Corsica_S', 'dersuperanton', 'Work With Sounds', 'tiredoldwhiteman', 'spalena', 'JustinBW'];
// the thirteen (Kip): &set=13 runs cards, edge and sound on these instead of the eight
const THIRTEEN = { alarm_chirp: 'smoke', ac_dead: 'ac', no_heat: 'furnace', leaky_ducts: 'ducts', dish_suds: 'suds', washer_drain: 'sock', jammed_disposal: 'disposal', roaches: 'roaches', mice: 'mice', wasp_nest: 'wasps', garage_door: 'garage', frozen_pipe: 'thaw', chimney_loose: 'chimney' };
Object.assign(TITLE, { smoke: 'The Chirp', ac: 'AC Died', furnace: 'No Heat', ducts: 'Leaky Ducts', suds: 'Too Much Soap', sock: 'Lost in the Wash', disposal: 'Down the Drain', roaches: 'Lights Out', mice: 'Last Way Out', wasps: 'Just a Box', garage: 'Hold That Door', thaw: 'Nice and Slow', chimney: 'Straight Up' });
const ALL = Object.assign({}, EIGHT, THIRTEEN);

export async function run(name, ui, map, house, params, logEl, out, bad, chk, say) {
  const part = params.get('part') || 'all', all = part === 'all', SET = params.get('set') === '13' ? THIRTEEN : EIGHT;
  S().cash = 99999; S().energy = 10;
  const card = (id, type, stage = 1) => { S().problems = S().problems.filter(p => p.house !== id); G.openProblem(id, type, 'test'); const p = S().problems.find(q => q.house === id && q.type === type); if (p) p.stage = stage; return p; };
  const buy = id => { if (!G.owned(id)) { S().sale[id] = 1; G.buy(id); } return id; };
  const okLot = x => FX.isHouse(x.id) && !G.owned(x.id) && !G.tenantsIn(x.id).length && G.D.floorplans && (G.D.floorplans.plans[x.id] || (G.D.floorplans.types || {})[x.type]);
  const freeLot = beds => G.D.map.lots.find(x => okLot(x) && (x.beds || 1) >= beds);
  const real = k => { const h = F.PM.legendHousehold(k, S().day); if (!h) return null; F.join(h); F.keep(h); const l = freeLot(h.people.length); if (!l) return null; buy(l.id); NC.settleIn(h, l.id); return l.id; };
  const meBtn = p => { ui.tab('crew'); ui.crewTab = 'broken'; ui.renderCrew(); return $(`#listPanel [data-fix="${p.id}:diy"]`); };
  // the game, played by a stand-in that ends the round at once with this result (the frame, its cards and everything around them are real)
  const ends = fix => ({ skipIntro: true, quick: true, onView: (v, sim) => { const sc = sim.score.bind(sim); sim.score = () => Object.assign(sc(), { fix, q: fix === 'fixed' ? 80 : fix === 'soon' ? 35 : 10 }); sim.over = true; } });
  let cap = null; const catcher = extra => Object.assign({ opts: (o, info) => { cap = { o, info }; } }, extra || {});
  const clickDone = async () => { const b = await until(() => $('#fixroot [data-go="done"]'), 15000); if (b) b.click(); await until(() => !$('#fixroot'), 8000); await wait(250); };
  const play = async (p, test) => { ui.fixTest = test; cap = null; const pr = ui.fixRepair(p, ALL[p.type], null); await until(() => $('#fixroot'), 8000); await clickDone(); await pr; ui.fixTest = null; return ui.lastRepair; };
  const roni = 'elm_1'; buy(roni); chk(G.tenantsIn(roni).includes('roni'), 'Roni is not at elm_1: ' + G.tenantsIn(roni));
  const H = {};

  // pictures: &pic=card (the Crew board with a few of the eight open), &pic=start&type=tv_fritz&stage=2 (the game's start card, for real),
  // &pic=play&type=...&ms=4000 (the game a few seconds in, nobody touching it)
  const pic = params.get('pic');
  if (pic === 'card') { for (const [id, type, st] of [[roni, 'tv_fritz', 1], ['elm_5', 'cold_shower', 2], ['elm_3', 'sticky_door', 3]]) { buy(id); S().problems = S().problems.filter(q => q.house !== id); G.openProblem(id, type, 'test'); const q = S().problems.find(z => z.house === id && z.type === type); if (q) q.stage = st; } meBtn({ id: '' }); await wait(500); window.__freeze = true; return 'pic'; }
  // thirteen (Kip): &pic=house&type=mice — Roni's house with that card open, to see where its "!" stands
  if (pic === 'house') { card(roni, params.get('type') || 'mice', 1); ui.openHouse(roni); await until(() => house.lotId === roni && house.spots && house.spots.length, 4000); await wait(1200); window.__freeze = true; return 'pic'; }
  if (pic === 'start' || pic === 'play') { if (params.get('hour')) S().clock = +params.get('hour'); const p = card(roni, params.get('type') || 'tv_fritz', +(params.get('stage') || 1)); ui.fixTest = pic === 'play' ? { skipIntro: true } : null; ui.fixRepair(p, ALL[p.type], null); await until(() => $('#fixroot canvas'), 10000); await wait(pic === 'play' ? +(params.get('ms') || 3000) : 900); window.__freeze = true; return 'pic'; }
  // the shared sound player after Sawyer's fourth frame.js edit (Rook 2026-12-22): in all 21 games, hums, static and wind stop when the
  // game ends (before the end card), the last short sound is not cut, and the stamp still plays; pausing stops everything; sound off too
  if (part === 'sound') {
    const FR = await import('./frame.js'), SH = await import('../sound_hooks.js'), SND = await import('../sounds.js'), WR = await import('./words_rep.js');
    SH.patchFix(FR); const Snd = FR.Snd; Snd.wake(); if (Snd.out) Snd.out.gain.value = 0;
    const mlog = []; SND.testMode(mlog);
    const GM = { wallpaper: 'wallpaper', breaker: 'breaker', demolition: 'demo', cabinets: 'cabs', powerwash: 'wash', driveway: 'drive', couch: 'couch', floor: 'floor', pipes: 'pipes', keys: 'keys', gutters: 'gutters', fence: 'fence', shingles: 'shingles',
      shower: 'shower', faucet: 'faucet', plunger: 'plunger', burner: 'burner', fridge: 'fridge', foam: 'foam', tv: 'tv', stickdoor: 'stickdoor' };
    for (const g of Object.values(THIRTEEN)) GM[g] = g;
    const NEW8 = ['shower', 'faucet', 'plunger', 'burner', 'fridge', 'foam', 'tv', 'stickdoor'].concat(Object.values(THIRTEEN)); await WR.load(NEW8);
    const LOOP = /_loop$|^hum$|_hum$|buzz|^spray$|^mixer$|^tapwater$/;
    let L = null; const k0 = Snd.keep.bind(Snd), h0 = Snd.hush.bind(Snd), l0 = Snd.loop.bind(Snd), p0 = Snd.play;
    Snd.keep = s => { const st = s.stop.bind(s); s.stop = (...a) => { s._forced = true; return st(...a); }; s._name = L && L.cur; k0(s); };
    Snd.play = function (n, o) { if (L) { L.cur = n; L.plays.push([n, performance.now()]); } return p0.call(this, n, o); };
    Snd.hush = function (loops) { if (L) L.hush.push({ loops: !!loops, t: performance.now(), on: Object.keys(this.loops), shots: [...this.shots] }); return h0(loops); };
    Snd.loop = function (n, vol, ...a) { if (L && vol > 0) L.loops.push([n, performance.now(), L.hush.some(h => h.loops)]); return l0(n, vol, ...a); };
    say(`audio: ${Snd.ctx ? Snd.ctx.state : 'none'}`);
    const root = document.createElement('div'); root.id = 'fixroot'; root.style.cssText = 'position:fixed;inset:0;z-index:99'; document.body.appendChild(root);
    const rows = [];
    const game = async (id, how) => {
      const M = await import('./' + GM[id] + '.js'); L = { plays: [], hush: [], loops: [], cur: null }; mlog.length = 0;
      const w = NEW8.includes(id) ? WR.words(id, null, { clean: false }) : undefined;
      let cap = null; const t = { skipIntro: true, yardMs: 300, onView: (v, sim, F) => { cap = { v, sim, F, t0: performance.now() }; },
        auto: (v, sim) => { const c = cap; if (!c || sim.over) return; if (c.ended) { if (performance.now() - c.ended > 400) sim.over = true; return; } const el = performance.now() - c.t0;   // a finish() that only moves on (the plunger, the gutters' next side): ended outright
          if (el > 600 && !c.forced && !Object.keys(Snd.loops).length) { const n = Object.keys(Snd.buf).find(k => LOOP.test(k)); if (n) { l0(n, .5); c.forced = n; } }
          if (how === 'pause' && el > 900 && !c.paused) { c.paused = true; setTimeout(() => c.F.pause(), 0); return; }   // a real pause comes from a tap or the phone, between frames
          if (how === 'off' && el > 900 && !c.off) { c.off = true; setTimeout(() => { c.loopsBefore = Object.keys(Snd.loops); Snd.on = false; c.loopsAfter = Object.keys(Snd.loops); c.shotsAfter = Snd.shots.size; Snd.on = true; }, 0); }
          if (el > 1400) { c.ended = performance.now(); const n = Object.keys(Snd.buf).find(k => !LOOP.test(k) && Snd.buf[k].duration > 1.2) || Object.keys(Snd.buf).find(k => !LOOP.test(k)); c.last = n; if (n) p0.call(Snd, n, { vol: .5 });
            if (sim.p && !sim.from) sim.from = Object.assign({}, sim.p); const sc = sim.score.bind(sim); sim.score = () => Object.assign(sc(), { q: 90, mistakes: 0 });
            if (sim.finish) sim.finish(); else { if (sim.say) try { sim.say('over'); } catch (e) {} sim.over = true; } } } };
      const P = FR.play(M, { root, kit: 0, step: 0, seed: 7, level: 0, sound: true, words: w, again: false, doneLabel: 'Done', test: t });
      let R = null, err = null;
      if (how === 'pause') { await until(() => $('#fixroot [data-go="quit"]'), 8000); const h = L.hush.find(x => !x.loops); const left = Object.keys(Snd.loops).length, shots = Snd.shots.size; const q = $('#fixroot [data-go="quit"]'); if (q) q.click(); R = await P.catch(e => (err = e, null));
        return { id, ok: !!h && !left && !shots && !err, txt: `${id} paused: loops then ${h ? h.on.join('+') || '-' : '?'}, after ${left}, short sounds after ${shots}${err ? ' ERR ' + err.message : ''}` }; }
      const done = await until(() => $('#fixroot [data-go="done"]'), 15000); await wait(1600);
      const cut = L.hush.filter(h => h.loops).flatMap(h => h.shots).filter(s => s._forced).map(s => s._name);
      const h1 = L.hush.find(h => h.loops), loopsAfter = Object.keys(Snd.loops), late = L.loops.filter(x => x[2]).map(x => x[0]);
      const stamp = mlog.some(x => x[0] === 'play' && /stamp/.test(x[1])) || L.plays.some(x => /^stamp/.test(x[0]));
      const r = { id, h1: !!h1, before: h1 ? h1.on : [], forced: cap && cap.forced, loopsAfter, late, cut, last: cap && cap.last, lastAlive: h1 ? h1.shots.length : 0, stamp, done: !!done };
      if (how === 'off') r.off = cap && { before: cap.loopsBefore, after: cap.loopsAfter, shots: cap.shotsAfter };
      if (done) done.click(); R = await Promise.race([P.catch(e => (err = e, null)), wait(8000).then(() => (err = err || new Error('never closed'), null))]); r.err = err && err.message; if (!done) { const q = $('#fixroot [data-go]'); if (q) q.click(); }
      r.ok = r.done && r.h1 && !loopsAfter.length && !late.length && !cut.length && r.stamp && !r.err && (!r.off || (!r.off.after.length && !r.off.shots));
      r.txt = `${id}: loops at the end ${r.before.join('+') || '-'}${r.forced ? ' (one started by the test)' : ''}, after the end card ${loopsAfter.length}${late.length ? ' LATE ' + late : ''}; short sounds ringing out ${r.lastAlive}, cut ${cut.length ? cut.join(' ') : 0}; stamp ${r.stamp ? 'yes' : 'NO'}${r.off ? `; sound off: loops ${r.off.before.length}->${r.off.after.length}, short ${r.off.shots}` : ''}${r.err ? ' ERR ' + r.err : ''}`;
      return r;
    };
    const only = params.get('games'), list = only ? only.split(',') : SET === THIRTEEN ? Object.values(THIRTEEN) : Object.keys(GM).filter(g => !Object.values(THIRTEEN).includes(g));
    for (const id of list) { let r; try { r = await game(id); } catch (e) { r = { id, ok: false, txt: id + ' threw ' + e.message }; } chk(r.ok, r.txt); say(r.txt); await wait(200); }
    for (const id of ['tv', 'shower', 'breaker', 'shingles']) { if (only && !list.includes(id)) continue; let r; try { r = await game(id, 'pause'); } catch (e) { r = { ok: false, txt: id + ' pause threw ' + e.message }; } chk(r.ok, r.txt); say(r.txt); await wait(200); }
    for (const id of ['fridge', 'foam']) { if (only && !list.includes(id)) continue; let r; try { r = await game(id, 'off'); } catch (e) { r = { ok: false, txt: id + ' off threw ' + e.message }; } chk(r.ok, r.txt); say(r.txt); await wait(200); }
    root.remove(); Snd.keep = k0; Snd.hush = h0; Snd.loop = l0; Snd.play = p0; return;
  }
  // the bottom of the phone inside the real game (Rook 2026-12-22): nothing to touch in the bottom 90 px, no drag starting in the bottom
  // 120 px; the game covers the whole screen, and the bottom bar, Next Day and the phone neither show nor take a touch while it's open
  if (part === 'edge') {
    const AB = ($('#app') || document.body).getBoundingClientRect(), X0 = AB.left, Y0 = AB.top, H = Math.round(AB.height), W = Math.round(AB.width), rows = [];   // the phone-sized screen, not the window
    const TL = $('#testlog'), tlv = TL ? TL.style.visibility : ''; const hideLog = on => { if (TL) TL.style.visibility = on ? 'hidden' : tlv; };   // the test's own log is not the game's
    const covered = () => { hideLog(true); const miss = []; for (const sel of ['#bottombar', '#btnNextDay', '#phoneBtn', '#houseBack', '#houseArrow']) { const e = $(sel); if (!e) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
        for (const [fx, fy] of [[.2, .5], [.5, .5], [.8, .5]]) { const x = r.left + r.width * fx, y = r.top + r.height * fy; if (x < X0 || y < Y0 || x >= X0 + W || y >= Y0 + H) continue; const t = document.elementFromPoint(x, y); if (!t || !t.closest('#fixroot')) miss.push(sel); } }
      for (let y = H - 2; y > H - 125; y -= 10) for (const x of [4, W / 2, W - 4]) { const t = document.elementFromPoint(X0 + x, Y0 + y); if (!t || !t.closest('#fixroot')) miss.push(`${Math.round(x)},${Math.round(y)} ${t ? (t.id || t.className || t.tagName) + '<' + ((t.parentElement && (t.parentElement.id || t.parentElement.className)) || '') : '-'}`); }
      hideLog(false); return [...new Set(miss)]; };
    const btnsLow = () => [...document.querySelectorAll('#fixroot button, #fixroot [data-go]')].filter(b => b.offsetParent).map(b => [b.dataset.go || b.textContent.trim().slice(0, 12), Math.round(Y0 + H - b.getBoundingClientRect().bottom)]).filter(x => x[1] < 90);
    const only = params.get('types'), types = only ? only.split(',') : Object.keys(SET);
    for (const type of types) {
      S().energy = 10; let c = null; ui.fixTest = { onView: (v, sim, F) => { c = { v, sim, F }; } };
      const p = card(roni, type, 1); const pr = ui.fixRepair(p, ALL[type], null);
      const st = await until(() => $('#fixroot [data-go="go"]'), 10000); await wait(700);
      const fr = $('#fixroot'), rr = fr ? fr.getBoundingClientRect() : null, full = rr && rr.top <= Y0 + 1 && Math.round(rr.bottom) >= Y0 + H - 1 && rr.left <= X0 + 1 && Math.round(rr.right) >= X0 + W - 1;
      const m1 = covered(), b1 = btnsLow(); if (st) st.click(); await wait(400);
      // the game running: what the pointing hand asks for, and the touch layer at the bottom
      let low = 1e9, drag = 1e9, n = 0; const t0 = performance.now(); const m2 = covered();
      while (c && performance.now() - t0 < 3500 && !c.sim.over) { const s = c.v.show && c.v.show(), G = c.F.G; if (s && s.path && s.path.length) { n++; const ys = s.path.map(q => (G.AH - q[1]) * G.k); low = Math.min(low, ...ys); const far = s.path.length > 1 && Math.hypot(s.path[s.path.length - 1][0] - s.path[0][0], s.path[s.path.length - 1][1] - s.path[0][1]) > 3; if (far && !s.tap) drag = Math.min(drag, ys[0]); } await wait(100); }
      if (c) c.F.pause(); const pq = await until(() => $('#fixroot [data-go="quit"]'), 4000); await wait(400); const m3 = covered(), b3 = btnsLow(); if (pq) pq.click(); await pr; await wait(300);
      const G = c && c.F.G, ok = full && !m1.length && !m2.length && !m3.length && !b1.length && !b3.length && (low > 1e8 || low >= 90) && (drag > 1e8 || drag >= 120);
      const txt = `${ALL[type]} ${W}x${H}: whole screen ${full ? 'yes' : 'NO'}; bar/Next Day/phone covered ${!m1.length && !m2.length && !m3.length ? 'yes' : 'NO ' + [...m1, ...m2, ...m3].join(' ')}; card buttons low ${b1.concat(b3).map(x => x.join(' ')).join(', ') || 'none under 90'}; the hand: lowest touch ${low > 1e8 ? '-' : Math.round(low)} px, lowest drag start ${drag > 1e8 ? '-' : Math.round(drag)} px (${n} looks; scale ${G ? G.k.toFixed(2) : '?'})`;
      chk(ok, txt); say(txt); ui.fixTest = null;
    }
    return;
  }
  // the clouds' whoosh (round 8): once as the clouds roll in, never two at once, none with Reduce motion (a plain fade). Needs &clouds=1
  if (part === 'whoosh') {
    const UK = await import('../uikit.js'), CL = await import('../clouds.js'); window.__sfxlog = []; const n = () => window.__sfxlog.filter(x => x[0] === 'cloud_whoosh').length;
    const id = roni; ui.setScreen('map'); await wait(300); window.__sfxlog.length = 0;
    ui.openHouse(id); await until(() => !CL.playing(), 8000); await wait(300); const a = n();
    const o0 = n(); $('#houseBack').click(); await wait(100); await until(() => !CL.playing(), 8000); await wait(300); const out = n() - o0, onMap = ui.screen === 'map';   // back out to the map
    const q0 = n(); ui.openHouse(id); await wait(120); $('#houseBack').click(); await until(() => !CL.playing(), 8000); await wait(200); if (ui.screen !== 'map') { $('#houseBack').click(); await until(() => !CL.playing(), 8000); } await wait(300); const b = n() - q0;   // in and out quickly
    const m0 = UK.prefs.motion; UK.prefs.motion = false; ui.setScreen('map'); await wait(300); const c0 = n(); ui.openHouse(id); await until(() => !CL.playing(), 8000); await wait(300); const c = n() - c0; UK.prefs.motion = m0;
    chk(a === 1 && out === 1 && onMap && b <= 2 && c === 0, `the whoosh: into a house ${a} (want 1), back to the map ${out} (want 1), in and out quickly ${b} (want 2 at most, never two at once), Reduce motion ${c} (want 0)`); say(`the whoosh: into a house ${a}, back out ${out}, in and out quickly ${b}, Reduce motion ${c}`);
    return;
  }
  if (all || part === 'cards') {
    for (const [type, g] of Object.entries(SET)) for (const st of [1, 2, 3]) {
      const p = card(roni, type, st), b = meBtn(p), txt = b ? b.closest('.card').querySelector('.cl-cost').textContent : '';      // what it costs you is the line under the two buttons now, and how bad it is the red line above them (12-24, Basil)
      chk(b && !b.disabled && /\$\d/.test(txt) && (st < 3 ? /Gets worse/ : /A disaster/).test(b.closest('.card').textContent), `${type} stage ${st}: Fix it yourself says "${txt}"`);
      chk(!/\d+%/.test(txt), `${type} stage ${st}: Me still shows odds ("${txt}")`);
      $(`#listPanel [data-send="${p.id}"]`).click(); const bob = $(`#overlay [data-fix="${p.id}:cheap"]`); chk(bob && /%/.test(bob.textContent), `${type}: Bob's button lost its odds`); ui.closeModal();
    }
    say(`${SET === THIRTEEN ? 'the thirteen' : 'the eight'}: Fix it yourself shows its price and how bad it is, at stages 1, 2 and 3; Bob still shows his odds`);
    H.phil = real('phil'); H.baileys = real('baileys');
    if (chk(H.phil, 'no house for Phil')) for (const type of Object.keys(SET)) { const p = card(H.phil, type), b = meBtn(p); const c = b && b.closest('.card').querySelector('.cl-cost').textContent; chk(!_repair.repairFor(p) && b && /%/.test(c), `Phil's ${type}: offered a game ("${c}")`); }
    if (chk(H.baileys, 'no house for the Baileys')) for (const [type, g] of Object.entries(SET)) { const p = card(H.baileys, type), b = meBtn(p), game = !!_repair.repairFor(p), want = g !== 'shower' && g !== 'plunger' && g !== 'roaches' && g !== 'mice';
      chk(game === want && b && /%/.test(b.closest('.card').querySelector('.cl-cost').textContent) === !want, `Baileys' ${type}: game ${game}, want ${want} ("${b && b.textContent}")`); }
    say(SET === THIRTEEN ? "Phil's: the old Me on all thirteen; the Baileys': the old Me on roaches and mice, the game on the other eleven" : "Phil's: the old Me on all eight; the Baileys': the old Me on the shower and the toilet, the game on the other six");
    for (const id of [H.phil, H.baileys]) if (id) S().problems = S().problems.filter(p => p.house !== id);
  }

  if (all || part === 'play') {
    const ways = [['fixed', p => !S().problems.includes(p), 'fixed'], ['soon', p => !S().problems.includes(p), 'fixed for now'], ['broken', p => S().problems.includes(p) && p.stage === 2, 'still broken']];
    for (const [fix, gone, what] of ways) {
      const p = card(roni, 'drip_faucet', 2), e0 = S().energy, m0 = S().cash, parts = G.partsCost(p), en = G.problemCost(p, 'diy'), sk0 = (S().skill && S().skill.diy) || 0, r0 = (S().reopen || []).length;
      const r = await play(p, catcher(ends(fix)));
      chk(r && r.fix === fix && gone(p), `${what}: result ${r && r.fix}, problem ${S().problems.includes(p) ? 'open' : 'gone'}`);
      chk(S().energy === e0 - en && S().cash === m0 - parts, `${what}: energy ${e0} -> ${S().energy} (want -${en}), cash ${m0} -> ${S().cash} (want -${parts})`);
      chk(((S().skill && S().skill.diy) || 0) === sk0 + 1, `${what}: practice not counted`);
      const back = (S().reopen || []).slice(r0).filter(q => q.by === 'you');
      chk(fix === 'soon' ? back.length === 1 && back[0].type === 'drip_faucet' && back[0].day === S().day + 3 : !back.length, `${what}: comeback list ${JSON.stringify(back)}`);
      chk(cap && cap.o.level === 1, `${what}: stage 2 played at level ${cap && cap.o.level}`);
      S().energy = 10;
    }
    // a so-so fix that doesn't hold comes back on its day, and says so
    { S().problems = S().problems.filter(p => p.house !== roni); const q = (S().reopen || []).find(z => z.by === 'you');
      if (chk(q, 'no comeback to test')) { q.holds = false; const d = q.day; let saw = false, bob = false; for (let i = 0; S().day < d && i < 6; i++) { S().energy = 0; G.nextDay(); saw = saw || (S().news || []).some(n => /quick fix/.test(n.text)); bob = bob || (S().news || []).some(n => /Bob's patch/.test(n.text)); }
        chk(S().problems.some(p => p.house === roni && p.type === 'drip_faucet'), 'the so-so fix never came back'); chk(saw, 'no morning line about the quick fix'); chk(!bob, 'the morning blamed Bob'); } }
    S().energy = 10; S().clock = 11;
    { const p = card(roni, 'tv_fritz', 1), e0 = S().energy, m0 = S().cash; ui.fixTest = catcher({}); const pr = ui.fixRepair(p, 'tv', null); const q = await until(() => $('#fixroot [data-go="quit"]'), 10000); if (q) q.click(); await pr; ui.fixTest = null;
      chk(q && S().energy === e0 && S().cash === m0 && S().problems.includes(p) && p.stage === 1 && ui.lastRepair.quitAt === 'start', `left at the start card: energy ${e0} -> ${S().energy}, cash ${m0} -> ${S().cash}, ${ui.lastRepair && ui.lastRepair.quitAt}`); }
    { const p = card(roni, 'sticky_door', 1), e0 = S().energy, m0 = S().cash, en = G.problemCost(p, 'diy'); let paused = false;
      ui.fixTest = catcher({ skipIntro: true, auto: v => { if (!paused) { paused = true; v.F.pause(); } } }); const pr = ui.fixRepair(p, 'stickdoor', null);
      const q = await until(() => $('#fixroot [data-go="quit"]'), 10000); if (q) q.click(); await pr; ui.fixTest = null;
      chk(q && S().energy === e0 - en && S().cash === m0 && S().problems.includes(p) && p.stage === 1 && ui.lastRepair.quitAt === 'middle', `left in the middle: energy ${e0} -> ${S().energy} (want -${en}), cash ${m0} -> ${S().cash}, ${ui.lastRepair && ui.lastRepair.quitAt}`); }
    S().energy = 10;
    { const p = card(roni, 'fridge_hum', 3); chk(!!meBtn(p), 'a disaster has no Me button'); const r = await play(p, catcher(ends('fixed'))); chk(r && r.fix === 'fixed' && !S().problems.includes(p) && cap && cap.o.level === 2, `a disaster, by hand: ${r && r.fix}, level ${cap && cap.o.level}`); }
    say("fixed, fixed for now (comes back on day +3 if it doesn't hold, with its own morning line), still broken (never worse): energy and parts as shown; left at the start: all back; left in the middle: the energy only; a disaster plays at level 2");
  }

  if (all || part === 'who') {
    S().energy = 10; const p = card(roni, 'dead_burner', 1); S().clock = 20.5; await play(p, catcher(ends('fixed')));
    const o = cap && cap.o; chk(o && o.who === 'roni' && !o.sprite, `Roni's: who ${o && o.who} (home ${cap && cap.info.home})`); chk(o && o.hour === 20.5 && o.season === G.seasonNow(), `clock and season: ${o && o.hour} ${o && o.season}`);
    chk(o && typeof o.left === 'boolean' && typeof o.reduceMotion === 'boolean' && typeof o.sound === 'boolean' && o.words && typeof o.words.say === 'function' && typeof o.say === 'function', 'hand, motion, sound, words and stamp not all passed in');
    S().clock = 11;
    // somebody nobody knows by name: "the neighbor", with their own face
    { let sid = null; const hh = F.PM.makeHousehold(4242); if (hh) { F.join(hh); F.keep(hh); const l = freeLot(hh.people.length); if (l) { buy(l.id); NC.settleIn(hh, l.id); sid = l.id; } }
      if (chk(sid, 'no stranger household to test')) { let got = null; for (const h of [11, 19, 21, 8, 14, 22]) { S().clock = h; const home = _repair.homeNow(ui, sid); if (home.length) { got = { h, home, sp: _repair.speaker(sid, home) }; break; } } S().clock = 11;
        chk(got && got.sp.who === 'neighbor' && (got.home.includes(got.sp.sprite) || /^walker_[1-8]$/.test(got.sp.sprite)), `a stranger's: ${JSON.stringify(got)} (${G.tenantsIn(sid)})`); say(`a stranger's house (${sid}) at ${got && got.h}:00: ${JSON.stringify(got && got.sp)}`); } }
    // nobody home: nobody talks
    { const id = buy(freeLot(1).id), sp = _repair.speaker(id, _repair.homeNow(ui, id)); chk(sp.who == null, 'an empty house has a speaker: ' + JSON.stringify(sp)); const q = card(id, 'drafty_window', 1); await play(q, catcher(ends('fixed'))); chk(cap && cap.o.who == null && !(cap.o.words.say('start')), 'nobody home, but somebody talks'); }
    // out for the day (a job sent them out): nobody talks
    { S().fix.out = { [roni]: S().day }; const sp = _repair.speaker(roni, _repair.homeNow(ui, roni)); chk(sp.who == null, 'Roni is out for the day but talks'); S().fix.out = {}; }
    // the Baileys': Dez only, clean; nobody else of theirs, ever
    H.baileys = H.baileys || real('baileys');
    if (H.baileys) { const dez = G.tenantsIn(H.baileys).find(t => /dez/i.test(t)); let hr = null; for (const h of [19, 20, 21, 8, 9, 13, 16, 22]) { S().clock = h; if (_repair.homeNow(ui, H.baileys).includes(dez)) { hr = h; break; } }
      chk(dez && hr != null, `Dez (${dez}) is never home by her routine`); say(`Dez home at ${hr}:00`);
      S().energy = 10; const q = card(H.baileys, 'tv_fritz', 1); await play(q, catcher(ends('fixed'))); const oo = cap && cap.o; S().clock = 11;
      const dezHome = cap.info.home.some(t => /dez/i.test(t));
      chk(oo && dezHome && oo.who === 'dez' && oo.clean === true, `Baileys': who ${oo && oo.who} clean ${oo && oo.clean} (Dez home ${dezHome})`);
      let rough = 0; for (let i = 0; i < 200; i++) for (const k of ['start', 'win', 'lose', 'tell', 'wrong', 'right', 'better', 'worse', 'back']) { const l = oo.words.say(k); if (l && /\b(tf|wtf|shit|fuck|damn|hell|ass|crap|pissed)\b/i.test(l)) rough++; } chk(!rough, `Baileys': ${rough} rough lines`);
      const sp = _repair.speaker(H.baileys, G.tenantsIn(H.baileys).filter(t => !/dez/i.test(t))); chk(sp.who == null, 'a Bailey other than Dez talks: ' + JSON.stringify(sp));
      say(`the Baileys' (${H.baileys}): who ${oo.who}, clean ${oo.clean}`); }
    say("Roni's by name; the clock (8:30 pm) and season go in; hand, motion and sound go in; nobody home or out for the day: nobody talks");
  }

  if (all || part === 'story') {
    S().energy = 10; S().problems = S().problems.filter(p => p.house !== roni); S().reopen = [];
    const ev = G.D.game.event_problems.roni_shower_1; G.openProblem(ev.house, ev.type, 'roni_shower_1'); const p = S().problems.find(q => q.house === roni && q.type === 'cold_shower');
    if (chk(p, "the story didn't open Roni's shower")) { const fu0 = (S().msgs.follow || []).length; const r = await play(p, catcher(ends('soon')));
      chk(r.fix === 'soon' && !S().problems.includes(p) && !(S().reopen || []).some(q => q.by === 'you'), `Roni's shower fixed for now: ${r.fix}, comeback ${JSON.stringify(S().reopen)}`);
      chk((S().msgs.follow || []).length === fu0, "the game added a story step to Roni's shower");
      say("Roni's story shower: fixed by the game, no comeback added; Bob's and Steve's story steps are on their own buttons, untouched"); }
  }

  if (all || part === 'oldsave') {
    // a save from before round 8 with the faucet already open: the card offers the game, and playing it works after the reload
    S().energy = 10; const p0 = card(roni, 'drip_faucet', 2); const pid = p0.id; G.save(); const back = JSON.parse(JSON.stringify(store.load())); delete back.reopen; for (const q of back.problems) delete q.why; G.loadGame(back); ui.refresh && ui.refresh();
    S().cash = 99999; S().energy = 10; const p = S().problems.find(q => q.id === pid), b = p && meBtn(p);
    chk(b && (_repair.repairFor(p) || '') === EIGHT.drip_faucet, "the old save's open faucet has no game on Me: " + (b && b.textContent));
    if (p) { const r = await play(p, catcher(ends('fixed'))); chk(r && r.fix === 'fixed' && !S().problems.some(q => q.id === pid), "the old save's faucet did not get fixed"); }
    say('an old save with the faucet open: Me plays the game, and it fixes it');
  }

  // thirteen (Kip): which use spots the houses have, by house type, to pick stand-ins for the spots the new cards name (&n=3 houses a type)
  // thirteen (Kip): where and when the thirteen new cards can come up, and that they don't make more problems. &part=limits
  if (part === 'limits') {
    const C = FX.rules().cards, NK = C.new_kinds, T13 = Object.keys(THIRTEEN), lv0 = S().level, day0 = S().day;
    chk(T13.every(k => !Object.keys(G.D.game.problems).includes(k) && G.D.game.problems[k]), 'the old problem roll (anything not a house) can see one of the thirteen');
    const GAR = C.outside_has.garage, CHI = C.outside_has.chimney, both = GAR.find(x => CHI.includes(x) && !G.tenantsIn(x).length) || null, plain = G.D.map.lots.find(x => FX.isHouse(x.id) && !GAR.includes(x.id) && !CHI.includes(x.id) && !G.tenantsIn(x.id).length);
    if (chk(both && plain, `no test houses (${both}, ${plain && plain.id})`)) {
      for (let L = 1; L <= 8; L++) { S().level = L; const want = T13.filter(k => Object.entries(NK).some(([l, ks]) => +l <= L && ks.includes(k))).sort(), got = T13.filter(k => FX.cardOpen(k, both)).sort();
        chk(JSON.stringify(want) === JSON.stringify(got), `level ${L}: open ${got} want ${want}`); if (L === 1) chk(!got.length, 'a new kind at Level 1'); }
      say('levels: ' + Object.entries(NK).map(([l, ks]) => `L${l} ${ks.join(' + ')}`).join(', ') + '; none at Level 1');
      S().level = 8;
      chk(FX.cardOpen('garage_door', both) && FX.cardOpen('chimney_loose', both) && !FX.cardOpen('garage_door', plain.id) && !FX.cardOpen('chimney_loose', plain.id), `garage/chimney: with ${both} ${FX.cardOpen('garage_door', both)}/${FX.cardOpen('chimney_loose', both)}, without ${plain.id} ${FX.cardOpen('garage_door', plain.id)}/${FX.cardOpen('chimney_loose', plain.id)}`);
      say(`outside: ${GAR.length} houses with a garage, ${CHI.length} with a chimney on their picture; ${both} gets both cards, ${plain.id} neither`);
    }
    // seasons
    const seasonDay = {}; for (let d = 1; d <= 140 && Object.keys(seasonDay).length < 4; d++) { S().day = d; const s = G.seasonNow(); if (!(s in seasonDay)) seasonDay[s] = d; }
    const WANT = { no_heat: ['winter'], frozen_pipe: ['winter'], ac_dead: ['summer'], wasp_nest: ['spring', 'summer', 'fall'] };
    for (const [s, d] of Object.entries(seasonDay)) { S().day = d; for (const k of T13) { const w = WANT[k] ? WANT[k].includes(s) : true; chk(FX.inSeason(k) === w, `${k} in ${s}: ${FX.inSeason(k)}`); } }
    S().day = day0; say('seasons: no heat and the frozen pipe only in winter, the AC only in summer, wasps never in winter, the rest all year (' + Object.keys(seasonDay).join(', ') + ')');
    // people: Phil none; the real homes and a house with kids no roaches or mice; never rolled there either
    const homes = { phil: real('phil'), baileys: real('baileys'), hannah: real('hannah'), alexis: real('alexis'), pablo: real('pablo') };
    const kidHouse = (() => { for (const n of ((F.PM.PM || {}).named || []).filter(h => h.kids)) { const h = F.PM.namedHousehold(n.id); if (!h) continue; const l = freeLot(h.people.length); if (!l) return null; buy(l.id); F.join(h); F.keep(h); NC.settleIn(h, l.id); return l.id; } return null; })();
    chk(kidHouse && F.cleanLot(kidHouse), 'no clean house with kids to test');
    for (const [k, id] of Object.entries(homes).concat([['kids', kidHouse]])) { if (!chk(id, 'no house for ' + k)) continue;
      for (const t of T13) { const want = k === 'phil' ? false : (t === 'roaches' || t === 'mice') ? false : (C.outside_needs[t] ? FX.cardOpen(t, id) : true); chk(FX.cardOpen(t, id) === want, `${k}'s ${t}: ${FX.cardOpen(t, id)}`); }
      const seen = new Set(); for (const [s, d] of Object.entries(seasonDay)) { S().day = d; for (let i = 0; i < 400; i++) { const ty = FX.cardRoll(id, 0, i / 400, 1); if (ty) seen.add(ty); } } S().day = day0;
      const wrong = [...seen].filter(t => T13.includes(t) && (k === 'phil' || t === 'roaches' || t === 'mice')); chk(!wrong.length, `${k}'s house rolled ${wrong}`);
      say(`${k} (${id}): ${k === 'phil' ? 'none of the thirteen' : 'no roaches or mice'}; rolled ${[...seen].filter(t => T13.includes(t)).length} of the new kinds across the seasons`); }
    // how often: the same chance a day whatever the level (the new kinds only share the turn)
    const ids = S().owned.filter(id => FX.isHouse(id)).slice(0, 6); let n1 = 0, n8 = 0;
    for (const L of [1, 8]) { S().level = L; let n = 0; for (const id of ids) for (let i = 0; i < 300; i++) if (FX.cardRoll(id, (i * 0.618) % 1, (i * 0.377) % 1, 1)) n++; if (L === 1) n1 = n; else n8 = n; }
    chk(n1 === n8, `cards at Level 1 ${n1}, at Level 8 ${n8}`); say(`how often: ${n1} cards at Level 1 and ${n8} at Level 8 from the same ${ids.length * 300} rolls`);
    // each card's spot: one the house has
    S().level = 8; ui.openHouse(roni); await until(() => house.lotId === roni && house.spots && house.spots.length, 4000); await wait(150);
    for (const t of T13) { const u = house.useFor(G.D.game.problems[t]); chk(house.spots.some(s => s.use === u), `${t}: no ${u} spot at Roni's`); }
    say('Roni\'s house: ' + T13.map(t => t + '→' + house.useFor(G.D.game.problems[t])).join(', '));
    ui.setScreen('map'); S().level = lv0; S().day = day0; return;
  }
  // thirteen (Kip): who says what about the thirteen in their house. &part=gripes13
  if (part === 'gripes13') {
    const T13 = Object.keys(THIRTEEN), lines = (who, t) => [1, 2, 3].map(st => { const o = new Set(); for (let i = 0; i < 25; i++) { const l = SP.gripe(who, t, st); if (l) o.add(l); } return [...o]; }).flat();
    const RAW = await fetch('data/speech/gripes13.json').then(r => r.json()), from = (sec, k, t) => ((((RAW[sec] || {})[k] || {}).gripes || {})[t] || []).flat();
    const check = (who, sec, k, types, label) => { let n = 0; for (const t of types) { const got = lines(who, t), src = from(sec, k, t); n += got.length;
      chk(got.length && got.every(l => !/[{}]/.test(l) && src.some(s => SP.fill(s.replace('{cat}', 'Nibbler')) === l)), `${label} ${t}: ${JSON.stringify(got.slice(0, 2))}`); } say(`${label}: ${n} lines across ${types.length} cards, all Moss's`); };
    check('roni', 'speech', 'roni', T13, 'Roni (her own)');
    const hh = F.PM.makeHousehold(4343); let pid = null; if (hh) { F.join(hh); F.keep(hh); const l = freeLot(hh.people.length); if (l) { buy(l.id); NC.settleIn(hh, l.id); pid = G.tenantsIn(l.id).find(t => !G.cast(t).child); } }
    if (chk(pid, 'no pack tenant')) check(pid, 'any', '_any', T13, `a pack tenant (${pid}, "any")`);
    const homes = { hannah: real('hannah'), alexis: real('alexis'), pablo: real('pablo'), baileys: real('baileys'), phil: real('phil') };
    const F11 = T13.filter(t => t !== 'roaches' && t !== 'mice');
    for (const k of ['hannah', 'alexis', 'pablo']) { const who = G.tenantsIn(homes[k] || '').find(t => G.realOf(t) === k); if (chk(who, 'no ' + k)) check(who, 'friends', k, F11, k); }
    { const hw = G.tenantsIn(homes.hannah || '').find(t => G.realOf(t) === 'hannah'), cat = T13.flatMap(t => from('friends', 'hannah', t)).filter(s => s.includes('{cat}')), got = T13.flatMap(t => lines(hw, t));
      chk(cat.length && cat.every(s => got.includes(s.replace('{cat}', 'Nibbler'))), 'Hannah\'s {cat} lines don\'t all come out with Nibbler'); say(`Hannah's ${cat.length} {cat} lines say Nibbler`); }
    const bs = G.tenantsIn(homes.baileys || ''), dez = bs.find(t => /dez/i.test(t));
    if (chk(dez, 'no Dez')) check(dez, 'friends', 'dez', F11, 'Dez');
    for (const t of bs.filter(x => x !== dez).concat(G.tenantsIn(homes.phil || ''))) { const n = T13.reduce((a, ty) => a + lines(t, ty).length, 0); chk(!n, `${t} has ${n} lines about the thirteen`); }
    say(`the other Baileys (${bs.filter(x => x !== dez).join(', ')}) and Phil: none`);
    return;
  }
  // the eleven's pictures (Kip, 2026-12-23): &set=13&part=pics13 (&hood=, &kinds=). Each kind in a small and a big house in all four
  // neighborhoods, stages 1-3, cut from the real house view; the garage door and chimney on the map in every season. The tiles go
  // into the page as <img class="pptile" data-k="hood|size|kind|stage"> for tools/contact13.py.
  if (part === 'pics13') {
    const HD = await import('../hoods.js'), PP = await import('./probpics.js'), CL = await import('../clouds.js'), UK = await import('../uikit.js');
    S().level = 30; S().energy = 10;
    const HOUSE = ['alarm_chirp', 'leaky_ducts', 'no_heat', 'mice', 'dish_suds', 'frozen_pipe', 'washer_drain', 'roaches', 'wasp_nest'];
    const kinds = params.get('kinds') ? params.get('kinds').split(',') : HOUSE.concat(['garage_door', 'chimney_loose']);
    const hoods = params.get('hood') ? params.get('hood').split(',') : ['midtown', 'northside', 'westwood', 'riverside'];
    const tile = (cv, v, wx, wy, ww, wh, key) => { const d = v.dpr, [sx, sy] = v.ws(wx, wy), c = document.createElement('canvas'); c.width = Math.round(ww * v.z * d); c.height = Math.round(wh * v.z * d);
      c.getContext('2d').drawImage(cv, Math.round(sx * d), Math.round(sy * d), c.width, c.height, 0, 0, c.width, c.height); const im = document.createElement('img'); im.className = 'pptile'; im.dataset.k = key; im.src = c.toDataURL('image/png'); im.style.display = 'none'; document.body.appendChild(im); };
    const look = async (v, cx, cy, z) => { v.tw = null; v.z = z; v.cx = cx; v.cy = cy; await wait(140); };
    let tapped = null; const tp = ui.onTapProblem; ui.onTapProblem = pr => { tapped = pr; };
    let nT = 0, nOld = 0;
    for (const h of hoods) {
      if (!(await HD.go(h))) { chk(false, 'could not go to ' + h); continue; }
      ui.setScreen('map'); await wait(400);
      const plan = x => G.D.floorplans && (G.D.floorplans.plans[x.id] || (G.D.floorplans.types || {})[x.type]), area = x => { const p = plan(x); return p ? p.w * p.h : 0; };
      const ok = G.D.map.lots.filter(x => okLot(x) && !FX.realHome(x.id)).sort((a, b) => area(a) - area(b));
      const pick = { small: ok[0], big: ok[ok.length - 1] };
      for (const sz of ['small', 'big']) {
        const l = pick[sz]; if (!chk(l, `${h}: no ${sz} house`)) continue; buy(l.id);
        ui.openHouse(l.id); await until(() => house.lotId === l.id && house.spots && house.spots.length, 6000); await until(() => !CL.playing(), 8000); await wait(400);
        for (const k of kinds.filter(x => HOUSE.includes(x))) for (const st of [1, 2, 3]) {
          card(l.id, k, st); await wait(60); await until(() => PP.ready(), 5000); const q = PP.placed(house).find(x => x.type === k);
          if (!chk(q, `${h} ${sz} ${l.id}: ${k} has no picture`)) continue;
          chk(q.pr.stage === st && !house.brokenUses().length, `${l.id} ${k}: an old broken look still shows (${house.brokenUses()})`);
          if (q.wall) { const r = house.byRoom[q.room], bad = house.doors.some(d => !d.v && d.Lo === r && q.x < d.x1 + 2 && q.x + q.w > d.x0 - 2) || house.plan.items.some(it => /window/.test(it.k) && q.x < it.x + it.w + 2 && q.x + q.w > it.x - 2 && q.y < it.y + it.h && q.y + q.h > it.y);
            chk(!bad, `${l.id} ${k}: over a door or window at ${q.x},${q.y}`); if (q.how !== 'free') nOld++; }
          await look(house.v, q.x + q.w / 2, q.y + q.h / 2, 3);
          if (st === 1) { tapped = null; house.tap(q.x + q.w / 2, q.y + q.h / 2); house.lastTap = null; chk(tapped === q.pr, `${l.id} ${k}: a tap on it didn't open its card`);
            const m = 44 / house.v.z; tapped = null; house.tap(q.x + q.w / 2 + m / 2 - 1, q.y + q.h / 2); house.lastTap = null; chk(tapped === q.pr || q.w > m, `${l.id} ${k}: the touch area is under 44 px`); }
          tile(house.v.c, house.v, q.x + q.w / 2 - 34, q.y + q.h / 2 - 30, 68, 56, [h, sz + ' ' + l.id, k, st, q.how || ''].join('|')); nT++;
        }
        S().problems = S().problems.filter(p => p.house !== l.id);
        ui.setScreen('map'); await wait(250);
      }
      // the map: garage doors and chimneys
      const MS = await until(() => PP.ready() && PP._test, 5000);
      for (const k of kinds.filter(x => !HOUSE.includes(x))) {
        const kind = k === 'garage_door' ? 'garage' : 'chimney', J = await (await fetch('assets/fix/problems13.json')).json(), own = J.map_spots.own[kind];
        const ls = G.D.map.lots.filter(x => own[x.id] && !FX.realHome(x.id)).sort((a, b) => a.w * a.h - b.w * b.h); if (!ls.length) { say(`${h}: no ${kind}s here`); continue; }
        const pk = { small: ls[0], big: ls[ls.length - 1] }, season0 = G.D.map.season, img0 = G.D.map.img;
        for (const sz of ['small', 'big']) {
          const l = pk[sz]; buy(l.id);
          for (const season of ['spring', 'summer', 'fall', 'winter']) {
            const im = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = HD.folder(h) + 'map_' + season + '.png'; }); if (im) { G.D.map.img = im; G.D.map.season = season; }
            for (const st of season === 'summer' ? [1, 2, 3] : [3]) {
              card(l.id, k, st); await wait(60); const o = PP._test.mapOpen().find(x => x.pr.house === l.id); if (!chk(o, `${l.id}: ${k} not on the map`)) continue;
              const s = o.s, cx = s[0] + (kind === 'garage' ? s[2] / 2 : 4), cy = kind === 'garage' ? s[1] + 4 : Math.min(s[1] + 22, (s[1] + s[3]) / 2 + 4);
              await look(map.v, cx, cy, 4);
              if (st === 3 && season === 'summer') { const t0 = ui.tapLot; let went = null; ui.tapLot = x => { went = x; }; chk(PP.mapTap(map, cx, kind === 'garage' ? s[1] : s[1] - 2) && went && went.id === l.id, `${l.id}: a tap on the ${kind} picture didn't go to its house`); ui.tapLot = t0; }
              tile(map.v.c, map.v, cx - 30, kind === 'garage' ? cy - 26 : s[1] - 14, 60, kind === 'garage' ? 52 : Math.max(52, s[3] - s[1] + 22), [h, sz + ' ' + l.id, k, st, season].join('|')); nT++;
            }
          }
          S().problems = S().problems.filter(p => p.house !== l.id);
        }
        G.D.map.img = img0; G.D.map.season = season0;
      }
    }
    // reduced motion: the first frame, still
    { const m0 = UK.prefs.motion; UK.prefs.motion = false; const l = G.D.map.lots.find(x => G.owned(x.id) && FX.isHouse(x.id)); if (l) { card(l.id, 'mice', 3); ui.openHouse(l.id); await until(() => house.lotId === l.id, 6000); await until(() => !CL.playing(), 8000); await wait(300);
      const q = PP.placed(house)[0], px = () => { const [sx, sy] = house.v.ws(q.x, q.y), d = house.v.dpr; return [...house.v.c.getContext('2d').getImageData(Math.round(sx * d), Math.round(sy * d), Math.round(q.w * house.v.z * d), Math.round(q.h * house.v.z * d)).data].join(); };
      const a = px(); await wait(1600); chk(a === px(), 'with reduced motion the mouse hole still moves'); S().problems = S().problems.filter(p => p.house !== l.id); }
      UK.prefs.motion = m0; }
    ui.onTapProblem = tp; ui.setScreen('map');
    say(`${nT} tiles cut; ${nOld} wall pieces had no free wall and went behind things; nothing over a door or window; taps open the card; reduced motion holds still`);
    window.__freeze = true; return;
  }
  if (part === 'uses') {
    const n = +(params.get('n') || 3), by = {}, seen = {};
    for (const l of G.D.map.lots) { if (!FX.isHouse(l.id) || (seen[l.type] || 0) >= n) continue; seen[l.type] = (seen[l.type] || 0) + 1; buy(l.id);
      ui.openHouse(l.id); await until(() => house.lotId === l.id && house.spots && house.spots.length, 4000); await wait(150);
      const u = [...new Set((house.spots || []).map(s => s.use))].sort(); (by[l.type] = by[l.type] || []).push(l.id + ':' + u.join(',')); }
    ui.setScreen('map'); for (const t in by) say(t + ' | ' + by[t].join(' | ')); return;
  }
  if (part === 'credits') {
    ui.openSettings(); await wait(300); const btn = document.getElementById('bCredits'); if (!chk(btn, 'no Credits button')) return;
    btn.click(); const m = await until(() => document.querySelector('.credmodal'), 3000); const ps = m ? [...m.querySelectorAll('p')] : [];
    for (const n of CREDIT_NAMES) chk(ps.some(x => x.textContent.includes(n) && /CC BY/.test(x.textContent)), `${n} is not on the Credits screen`);
    chk(ps.some(x => /Rubber seal dabbed on ink pad/.test(x.textContent)), 'the rubber stamp line is not on the Credits screen');
    const cl = m && m.querySelector('.creds');
    for (const n of CREDIT_NAMES) { const p = ps.find(x => x.textContent.includes(n)); if (!p) continue; p.scrollIntoView({ block: 'center' }); await wait(120); const r = p.getBoundingClientRect(), c = cl.getBoundingClientRect(), cs = getComputedStyle(p);
      chk(r.height > 0 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.5, `${n}'s credit doesn't come on screen: ${r.top | 0}-${r.bottom | 0} in ${c.top | 0}-${c.bottom | 0}`); }
    say(`all ${CREDIT_NAMES.length} lines (the stamp, the five earlier repair recordists, the pigeon, the plunger, the tape, the hand plane, and the thirteen's microwave beep, wasps and ice crack) scroll onto the Credits screen`);
    if (params.get('pic')) { const p = ps.find(x => x.textContent.includes(params.get('who') || 'Panigrahi')); if (p) { p.scrollIntoView({ block: 'center' }); p.style.outline = '2px solid #e2403a'; } await wait(300); window.__freeze = true; return 'pic'; }
    ui.closeModal();
  }
}
