// Boot: load data and art, start or load the game, run the loop. Test hooks live here too (?test=...).
import * as G from './game.js';
import * as uk from './uikit.js';
import { D } from './game.js';
import * as store from './store.js';
import * as audio from './audio.js';
import * as MIX from './mix.js';   // the sound sliders (Kip)
import { loadSprites, SP, hasAnim } from './sprites.js';
import { MapView } from './mapview.js';
import { HouseView, planFor } from './houseview.js';
import { UI } from './ui.js';
import * as ME from './me.js';
import * as SPK from './speech.js';
import { seasonOf } from './clock.js';
import * as life from './life.js';
import * as shims from './shims.js';
import * as BLUR from './blur.js';   // the blur: Nudity off, Cussing off (Tansy)
import * as SO from './social.js';
import * as F from './folk.js';
import * as NC from './newcomers.js';
import * as SPL from './fix/splash.js';
import * as FX from './fix/fixup.js';
import * as SH from './sound_hooks.js';   // where the recorded sounds play (Kip)
import { Decor } from './decorate.js';
import * as HD from './hoods.js';     // neighborhoods: Midtown and the ones that open later (Kip, the climb)
import * as BIZ from './biz/screen.js';  // businesses seen from the side (Patty)
import * as HDU from './hoods_ui.js';  // ...the neighborhood picker, travel, My Houses / For Sale by neighborhood
import * as CV from './cedarvale.js';  // Cedarvale's new builds, Level 9 (Kip)
import * as MM from './match.js';     // matchmaking (Marnie)
import * as STF from './stuff.js';     // Landlord stuff (Marnie)
import * as GH from './ghost.js'; import * as GRD from './grades.js'; import './onit.js';      // messing with the house, and the yearly report card (Fern)
import * as NT from './notice.js';    // giving notice (Marnie)
import * as CR from './commerce.js';  // Commerce Row's buildings, Level 11 (Marnie)
import * as SHP from './shops.js';    // shops you rent out, Level 8 (Maple)
import * as MS from './milestones.js';   // the big firsts: front pages, and what you're worth (Fern)
import * as TH from './townhall.js';   // Tax Day and the gifts to the town (Clover)
import * as BANK from './bank.js';      // the bank and Grandma, and the one-letter-at-a-time rule (Fern)
import * as CREDIT from './credit.js';   // credit checks, deposits, your score (Fern)
import * as BOSS from './manager.js';   // Estelle, who looks after a street (Fern)
import * as CODES from './codes.js';     // the joke codes in Settings (Fern)
import * as PERKS from './perks.js';    // a house's hidden bonus (Basil)
import * as EXTRAS from './extras.js';
import * as AUC from './auction.js';      // the auctions on the Town Hall steps (Etta)
import * as JUNK from './junk.js'; import * as GARDEN from './garden.js';   // what people leave behind; your own garden (Nell)
import * as VOTES from './votes.js'; import * as BEST from './beststreet.js';    // town votes, Best Street (Walt)
import * as WEEKLY from './weekly.js';      // weekly rentals (Delia)
import * as RULES from './rules.js';    // house rules and snooping (Basil)
import * as HT from './hiretenants.js';   // your tenants working for you (Sutton)
import * as OP from './fix/opening.js';
import * as CALM from './calm.js';     // the calmer screens: Detective Tingle and the To do list (Basil)
import * as CLOT from './biz/clublot.js';  // The BrAss pHole's building on Newbay's big lot, once it's switched on (Kip)
import * as COURT from './court.js';   // Landlord Court, Level 4 (Judd)
import * as HOMES from './homes.js';   // your own homes after Grandma's basement (Linden)
import * as CURT from './fix/curtain.js';  // the curtain round anybody changing their clothes (Quill)

const params = new URLSearchParams(location.search);
const TEST = params.get('test');
const logEl = document.getElementById('testlog');
if (TEST && params.get('w')) { const a = document.getElementById('app'); a.style.maxWidth = params.get('w') + 'px'; a.style.height = (params.get('h') || 844) + 'px'; a.style.margin = '0'; }
function logErr(msg) {
  if (TEST) { logEl.classList.remove('hidden'); logEl.textContent += msg + '\n'; }
  else if (window.__ui) window.__ui.toast('Oops: ' + String(msg).slice(0, 80), 'bad');
}
window.addEventListener('error', e => logErr('ERR ' + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
window.addEventListener('unhandledrejection', e => logErr('REJ ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
const _ce = console.error; console.error = (...a) => { logErr('CON ' + a.map(String).join(' ')); _ce.apply(console, a); };

const getJSON = async u => (await fetch(u)).json();
// hangouts, gifts, odd jobs and headlines: the writers' files only (no stand-ins: a missing file means nothing of that kind)
export async function loadLifeData(get, base = '') {
  const one = async f => await get(base + 'data/speech/' + f).catch(() => null);
  const [h, g, j, p, sh] = await Promise.all([one('hangouts.json'), one('gifts.json'), one('jobs.json'), one('paper.json'), one('shelter.json')]);
  G.D.hang = Array.isArray(h) ? h : []; G.D.gifts = SPK.unwrapSold(g) || { items: [] }; G.D.jobs = Array.isArray(j) ? j : []; G.D.paper = Array.isArray(p) ? p : [];
  // the shelter (Moss's shelter.json): Lowell can text, and your own pet's headlines go in the paper
  G.D.shelter = sh || {};
  if (sh && sh.keeper && sh.keeper.id && G.D.game && G.D.game.cast && !G.D.game.cast[sh.keeper.id]) G.D.game.cast[sh.keeper.id] = { name: sh.keeper.name, full: sh.keeper.full, voice: sh.keeper.voice, skin: '#e0b090', hair: '#ddd', hairStyle: 'short', top: '#7a5a3a', bottom: '#444' };
  for (const x of (sh && sh.headlines) || []) if (x && x.id && x.head && !G.D.paper.some(q => q.id === x.id)) G.D.paper.push({ id: x.id, head: x.head, sub: x.sub || '', when: x.first_morning ? { flag: 'MYPET_HOME' } : { has: 'my_pet' } });
}
const img = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image ' + src)); i.src = src; });

async function boot() {
  const [game, week1, reactions, lots, houses, floorplans] = await Promise.all([
    getJSON('data/game.json'), getJSON('data/week1.json'), getJSON('data/reactions.json'),
    getJSON('assets/map/lots_new.json').catch(() => getJSON('assets/map/lots.json')), getJSON('assets/map/houses_new.json').catch(() => getJSON('assets/map/houses.json')).catch(() => null), getJSON('data/floorplans.json').catch(() => getJSON('data/floorplans.json')).catch(() => null)
  ]);
  const [mapImg, housesImg] = await Promise.all([img('assets/map/map_fall.png').catch(() => img('assets/map/map.png')), img('assets/map/houses_new.png').catch(() => img('assets/map/houses.png')).catch(() => null), loadSprites(), document.fonts.load('20px KP').catch(() => {})]);
  D.game = SPK.unwrapSold(game); D.week1 = week1; D.reactions = reactions; D.floorplans = floorplans;
  // new tenants and everybody's lines; any of these files can be missing and the game still runs
  const [people] = await Promise.all([getJSON('data/people.json').catch(() => null), SPK.loadSpeech('data/speech/')]);
  D.people = people && people.households ? people : { households: [] };
  // no stand-in lines (Rook): somebody with no line of their own just says nothing
  await loadLifeData(getJSON);
  await F.load();                                  // endless people (peoplemaker.js); missing files just turn it off
  try { if (F.PM && F.PM.petHeadlines) G.D.paper.push(...F.PM.petHeadlines()); } catch (e) { console.warn('pet headlines', e); }   // cats and dogs in the paper (data/speech/pets.json)
  D.map = { w: (lots.world || {}).w || mapImg.width, h: (lots.world || {}).h || mapImg.height, img: mapImg, baseImg: mapImg, walks: lots.walks || [], windows: lots.windows || null, crossings: lots.crossings || [], storyView: lots.story_view || null, lots: lots.lots, streets: lots.streets || [], landmarks: lots.landmarks || [], houses, housesImg, byId: {} };
  // the animal shelter (Olive's screen, Moss's words): on Main St, on the little parking lot beside Hair. Mabel's pictures, when they're in:
  // assets/shelter/shelter.png + .json, frames shelter_town_<season> (56x48). Wren can move it by adding shop_shelter to lots_new.json
  if (!lots.lots.some(l => l.id === 'shop_shelter')) lots.lots.push({ id: 'shop_shelter', address: 'Shelter', name: (((G.D.shelter || {}).place || {}).name) || 'Shelter', x: 200, y: 524, w: 56, h: 48, door: [228, 572], street_point: [228, 577], type: 'business', kind: 'shop', street: 'Main St' });
  try { const [sj, si] = await Promise.all([getJSON('assets/shelter/shelter.json'), img('assets/shelter/shelter.png')]); D.map.shelter = { frames: sj.frames || {}, img: si };
    const sl = lots.lots.find(l => l.id === 'shop_shelter'), dr = (sj.town || {}).door;                       // the door Mabel drew (frame pixels, on the ground line)
    if (sl && Array.isArray(dr) && !sl.fixed) { sl.door = [sl.x + dr[0], sl.y + dr[1] + 1]; sl.street_point = [sl.door[0], 577]; }
  } catch (e) { D.map.shelter = null; }
  for (const l of lots.lots) D.map.byId[l.id] = l;
  // The listing's beds and baths come from the floor plan, so the inside always matches the description.
  await HD.init(D.map);                             // every built neighborhood's lots are known from here on (their pictures load when you go)
  if (floorplans && floorplans.plans) for (const l of HD.allLots()) {
    if (l.rent_only) continue;                        // Commerce Row: shops and offices, no floor plan
    let fp = null; try { fp = (planFor(l.id) || {}).plan; } catch (e) { fp = null; }      // the plan the house will really use (Clover's layouts)
    fp = fp || floorplans.plans[l.id] || floorplans.plans[(floorplans.types || {})[l.type] || (floorplans.types || {}).default];
    if (!fp) continue;
    const beds = (fp.rooms || []).filter(r => r.bed || /(^|_)bed\d*$/.test(r.id)).length || ((fp.slots || []).some(x => x.slot === 'bed') ? 1 : 0);     // real bedrooms only: a trailer has one
    const baths = (fp.items || []).filter(i => /^toilet/.test(i.k)).length;
    if (beds) l.beds = beds;
    if (baths) l.baths = baths;
  }

  // Fix It Up (round 4): the parts of every house, and what fixing them does. No rules file: the game runs as before
  FX.setup(await getJSON('data/fix_rules.json').catch(() => null));
  await CV.init().catch(e => console.error('cedarvale', e));   // Cedarvale's table, its 25 homes' prices; a load puts your built homes back
  await CR.init().catch(e => console.error('commerce', e));   // Commerce Row's prices, rents and leases
  await SHP.init().catch(e => console.error('shops', e));     // the shops' prices, rents and words
  await MM.init().catch(e => console.error('match', e));      // matchmaking's numbers and words
  await NT.init().catch(e => console.error('notice', e)); await NT.letters();   // giving notice's
  await GH.init().catch(e => console.error('ghost', e)); await STF.init().catch(e => console.error('stuff', e));      // Landlord stuff's numbers and words
  await MS.init(UI).catch(e => console.error('milestones', e)); await CODES.init().catch(e => console.error('codes', e)); await BANK.init(UI).catch(e => console.error('bank', e)); await TH.init().catch(e => console.error('townhall', e)); await BOSS.init(UI).catch(e => console.error('manager', e)); await CREDIT.init(UI).catch(e => console.error('credit', e));   // (Fern) before the save loads, so an old one is marked quietly
  await RULES.init().catch(e => console.error('rules', e));   // house rules and snooping (Basil)
  await PERKS.init().catch(e => console.error('perks', e));   // a house's hidden bonus (Basil)
  await VOTES.init().catch(e => console.error('votes', e)); await BEST.init().catch(e => console.error('best street', e));    // town votes, Best Street (Walt)
  await EXTRAS.init().catch(e => console.error('extras', e));   // the things you can add to a house (Wilder)
  await AUC.init().catch(e => console.error('auction', e));   // the auctions on the Town Hall steps (Etta)
  await JUNK.init().catch(e => console.error('junk', e)); await GARDEN.init().catch(e => console.error('garden', e));      // (Nell)
  await COURT.init().catch(e => console.error('court', e));     // Landlord Court's words and numbers (Judd)
  await HT.init().catch(e => console.error('hiretenants', e));   // tenants working for you (Sutton)
  await WEEKLY.init().catch(e => console.error('weekly', e));   // weekly rentals: numbers, words, pictures (Delia)
  await HOMES.init().catch(e => console.error('homes', e));     // your own homes (Linden): before the save loads, it may live in one
  const saved = TEST ? null : store.load();
  if (saved && saved.version === 1) G.loadGame(saved); else { G.newGame(); G.save(); }

  // voices: every bubble mumbles, if voice.js is there and Voices is on
  const V = await import('./voice.js').catch(() => null);
  if (V) { try { V.init({ disabled: !!TEST, muted: G.S.settings.voices === false }); } catch (e) { console.warn('voice', e); } }
  D.voice = V;
  const speak = (who, text) => {
    if (!V || G.S.settings.voices === false || !uk.SND.voicesOn() || !text) return;   // data/sound_picks.json "voices": "none" turns them off
    const c = D.game.cast[who] || {}, td = G.tdef(who) || {};
    try { V.speak(who, String(text).replace(/^▶\s*(\d+:\d+\s*)?/, ''), { voice: c.voice || td.voice }); } catch (e) { /* no sound this time */ }
  };
  G.on((w, a) => { if (w === 'say' && a) speak(a.who, a.text); });
  shims.install(HouseView, (who, text) => G.emit('say', { who, text, where: 'house' }));
  BLUR.install(HouseView);
  SH.install({ HouseView, UI, Decor });
  HDU.installUI(UI); HDU.installMap(MapView);
  BIZ.install(UI);
  MM.install(UI, HouseView);                        // matchmaking: the date in the house, and its screens (before the house is made: others keep hold of its functions)
  NT.install(UI, HouseView, MapView); STF.install(UI, HouseView, MapView); GH.install(UI, HouseView); GRD.install(UI, HouseView);               // giving notice: the button, the paper by the door
  EXTRAS.installHouse(HouseView);                   // the backyard, and who's in it (Wilder)
  JUNK.installHouse(HouseView); GARDEN.installHouse(HouseView, MapView);      // the box on the floor; the beds out front, the fair's table (Nell)
  WEEKLY.installHouse(HouseView);                   // who's staying this week, and what they brought (Delia)
  CURT.install(HouseView);                          // last of the house's own (whoever else changes a look goes before it)
  const ui = new UI(); window.__ui = ui;
  const map = new MapView(document.getElementById('mapCanvas'), ui);
  const house = new HouseView(document.getElementById('houseCanvas'), ui);
  if (window.__ld) try { await window.__ld.end(SPL); } catch (e) { document.documentElement.classList.remove('ld'); }   // the loading screen fades, then the splash; the rest of the boot goes on under it (Pip)
  ui.attach(map, house);
  CV.install(UI, MapView);                          // after the honor map hooks, so a lot's own ground goes on before the street honor (Kip)
  CLOT.install(MapView);
  CR.install(UI, MapView);                          // last: a building there opens its own card, never a house
  SHP.install(UI, MapView);                         // a tap on one opens its own page (Maple)
  TH.install(MapView);                              // after the other map drawing, before Basil's cubes: the town's gifts on whichever map it is (Clover)
  VOTES.install(MapView);                           // right after them: what the town voted for, on whichever map it is (Walt)
  GRD.HOOK.bothers = t => { const l = (G.S.tenants[t] || {}).house; return l ? RULES.active(l).filter(id => ((RULES.all()[id] || {}).bad || []).includes(RULES.groupOf(t))).length : 0; };      // house rules that bother this person count on the report card (Fern)
  RULES.install(UI, HouseView, MapView);            // house rules, next door, the trash, the mailbox (Basil)
  PERKS.install(UI);                                // the card after buying, its line on the house's page (Basil)
  EXTRAS.install(UI);                               // the Extras row and its list, the card (Wilder)
  AUC.install(UI, MapView);                         // a tap on Town Hall while there's one on, and no peeking inside first (Etta)
  GARDEN.install(UI);                               // the garden's way in at home, its button in your bag (Nell)
  COURT.install(UI);                                // the letter, the To do line, ui.openCourt() (Judd)
  HT.install(UI);                                   // tenants working for you: the hiring list, the business pictures (Sutton)
  WEEKLY.install(UI);                               // the Weekly rental row and its screen (Delia)
  HOMES.install(UI, HouseView, MapView, house);           // your own home: its lot on the map, buying it, moving, Grandma's house (Linden)
  OP.guideInstall(UI);                              // Grandma's list: it holds back what isn't for the first day, so it goes round everybody else's (Rook)
  CALM.install(UI, MapView);                        // after everybody's map drawing: its cubes go on top (Basil)
  if (TEST || params.get('dbg')) window.__g = { G, ui, map, house, D, SPK };
  // the map in this season's colors, when Wren's season maps are there
  // the shelter stands where Wren drew a little parking lot (Main St, beside Hair). Wren's pictures stay as they are: at load, each season's
  // town picture gets that lot covered with the same ground Hair stands on (the gravel strip, its edge line, the pale ground behind the
  // shop), copied from right behind Hair in the same picture so snow and leaves match, and Grove St's sidewalk is closed over the driveway
  const PARK = (lots.landmarks || []).find(m => m.name === 'Parking' && (m.box || [])[0] === 198 && m.box[1] === 519);
  const underShelter = im => {
    if (!PARK || !D.map.byId.shop_shelter || !im || !im.width) return im;
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), W = c.width, P = d.data, cp = (sx, sy, tx, ty) => { const a = (sy * W + sx) * 4, b = (ty * W + tx) * 4; for (let k = 0; k < 4; k++) P[b + k] = P[a + k]; };
    let r = 7; const rnd = n => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r % n; };
    for (let ty = 512; ty <= 570; ty++) for (let tx = 198; tx <= 258; tx++) {
      if (ty <= 516) cp(264 + ((tx - 198) % 12), ty, tx, ty);                   // the gravel strip behind the shops
      else if (ty === 517) cp(264 + ((tx - 198) % 12), 517, tx, ty);            // its edge line
    }
    for (let by = 518; by <= 570; by += 7) for (let bx = 198; bx <= 258; bx += 7) {   // the pale ground behind Hair, in 7 x 7 pieces so it doesn't repeat
      const sx = 284 + rnd(7), sy = 518 + rnd(7);
      for (let j = 0; j < 7 && by + j <= 570; j++) for (let i = 0; i < 7 && bx + i <= 258; i++) cp(sx + i, sy + j, bx + i, by + j);
    }
    for (let ty = 532; ty <= 545; ty++) for (let tx = 192; tx <= 197; tx++) cp(tx, ty + 20, tx, ty);   // Grove St sidewalk over the old driveway
    x.putImageData(d, 0, 0); return c;
  };
  if (PARK && D.map.byId.shop_shelter) { D.map.img = D.map.baseImg = underShelter(D.map.img); D.map.landmarks = (D.map.landmarks || []).filter(m => m !== PARK); }
  // (another neighborhood's season pictures come from its own folder; the shelter's ground fix is Midtown's)
  const seasonMap = () => { const s = seasonOf(G.S.day), M = D.map, h = M.hood || 'midtown'; if (M.season === s) return; M.season = s; img(HD.seasonFile(h, s)).then(i => { if (seasonOf(G.S.day) === s) M.img = h === 'midtown' ? underShelter(i) : i; }).catch(() => { M.img = M.baseImg; }); };
  seasonMap(); G.on(w => { if (w === 'day' || w === 'hood') seasonMap(); });
  ui.initExtras({ test: !!TEST });
  audio.init({ disabled: !!TEST, muted: G.S.settings.music === false });
  // the sound sliders: each player follows its own, at once; a load or a new game brings that save's levels
  MIX.onChange(() => {
    audio.setLevel(MIX.level('music'), () => uk.SND.state.ctx); if ((MIX.level('music') <= 0) !== audio.isMuted()) audio.setMuted(MIX.level('music') <= 0);
    if (V) try { V.setLevel(MIX.level('voices')); if ((MIX.level('voices') <= 0) !== V.isMuted()) V.setMuted(MIX.level('voices') <= 0); } catch (e) { /* no voices */ }
  });
  MIX.style(); MIX.apply(); G.onReset.push(() => setTimeout(() => MIX.apply(), 0));
  ui.setScreen('map');
  map.resize();
  ui.renderTop();
  HDU.resume(ui);                                   // back in the neighborhood you were in last time
  window.__started = true; { const b = document.getElementById('boot'); if (b) { if (window.__ld) window.__ld.out(); else b.remove(); } }
  import('./fix/looks.js').then(LK => LK.init()).catch(() => {});   // Fix It Up: Mabel's map looks, once the map is up (Kip)   // the page's "Still loading..." goes away
  if (!saved && !TEST) ui.showPaper();
  window.addEventListener('resize', () => { map.resize(); if (ui.screen === 'house') house.resize(); });

  store.onCloud(remote => { if (remote && remote.version === 1) { G.loadGame(remote); ui.setScreen('map'); ui.refresh(); ui.toast('Loaded your save from your account'); } });
  if (!TEST) store.connect();

  let last = performance.now(), tickT = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!window.__freeze) {
      if (ui.screen === 'map' || ui.screen === 'estate') map.update(dt);
      if (ui.screen === 'house') { house.update(dt); life.tick(dt, house, ui); }
      // the day also moves on while you play: about 18 game minutes a real minute (not while asleep, in the paper or hidden)
      if (!TEST && !document.hidden && !ui.sleeping && !ui.quiet && G.S.energy > 0) { tickT += dt; if (tickT >= 20) { tickT = 0; G.passTime(6); } }
    }
    if (ui.screen === 'map' || ui.screen === 'estate') map.draw();
    if (ui.screen === 'house') house.draw();
    const R = window.__rec;   // test clips only: grab the house view every R.step ms
    if (R && ui.screen === 'house' && now - R.last >= R.step - 1) { R.last = now; R.frames.push(house.v.c.toDataURL('image/jpeg', 0.9)); R.times.push(now); }
    tick(frame);
  }
  // headless test runs don't get animation frames under virtual time, so tick with timers there
  const tick = TEST ? (f => setTimeout(() => f(performance.now()), 16)) : requestAnimationFrame.bind(window);
  tick(frame);
  if (TEST && params.get('at') != null) uk.trackClock();
  if (TEST) runTest(TEST, ui, map, house);
}

// ---------------------------------------------------------------- tests (screenshots in headless Edge)
const wait = ms => new Promise(r => setTimeout(r, ms));
function ptr(el, type, x, y) {
  const r = el.getBoundingClientRect();
  el.dispatchEvent(new PointerEvent(type, { clientX: r.left + x, clientY: r.top + y, pointerId: 7, bubbles: true, isPrimary: true, pointerType: 'touch' }));
}
async function drag(house, p, toSpot, opts = {}) {
  const c = house.v.c;
  const [sx, sy] = house.v.ws(p.x, p.y - 8);
  const [wx, wy] = house.v.sw(sx, sy);
  if (params.get('dbg')) { logEl.classList.remove('hidden'); logEl.textContent += `drag from ${sx|0},${sy|0} world ${wx|0},${wy|0} hit ${p.hit} target ${!!house.hitTenant(wx, wy)}\n`; }
  ptr(c, 'pointerdown', sx, sy);
  await wait(400);
  const t = typeof toSpot === 'string' ? house.spotPos(toSpot) : toSpot;
  const [ex, ey] = house.v.ws(t.x, t.y - 22);
  for (let i = 1; i <= 8; i++) { ptr(c, 'pointermove', sx + (ex - sx) * i / 8, sy + (ey - sy) * i / 8); await wait(60); }
  if (params.get('dbg')) logEl.textContent += `after move held=${!!house.held} state=${p.state} ptr=${house.v.ptr.size} lifting=${!!house.v.lifting}\n`;
  if (opts.hold) return;
  ptr(c, 'pointerup', ex, ey);
}
async function runTest(name, ui, map, house) {
  const S = () => G.S;
  try {
    await wait(300);
    if (/^daypass/.test(name)) { const T = await import('./daypass_test.js'); await T.run(name, ui, map, house, params, logEl); return; }   // Next day, the day going by (Kip)
    if (/^snd/.test(name)) { const T = await import('./sound_test.js'); await T.run(name, ui, map, house, params, logEl); return; }   // the recorded sounds (Kip)
    if (/^fix/.test(name)) { const T = await import('./fix/fixtest.js'); await T.run(name, ui, map, house, params, logEl); return; }   // Fix It Up (Kip)
    if (name === 'map') { map.v.z = 2.4; }
    if (name === 'vinesview') {   // Hannah's house in town, fresh (no vines) or after N days (?days=): her vines, and nobody else's house has any
      const P = F.PM, h = P.legendHousehold('hannah', G.S.day); F.join(h); F.keep(h);
      let lid = null; for (const c of [params.get('lot') || 'elm_4', 'elm_7', 'elm_9', 'elm_11', 'elm_13']) { if (G.owned(c)) continue; if (G.S.sale[c] == null) G.S.sale[c] = 1; G.buy(c); if (NC.isEmpty(c)) { lid = c; break; } } NC.settleIn(h, lid);
      if (params.get('day')) { G.S.day = +params.get('day'); G.emit('day'); }
      const d = +(params.get('days') || 0); for (const id of h.people.map(p => p.id)) if (G.S.tenants[id]) G.S.tenants[id].since = G.S.day - d;
      for (let k = 0; k < 400 && G.weatherOn(G.S.day) !== 'clear'; k++) G.S.seed = (G.S.seed || 1) + 1;
      const l = G.lot(lid); G.S.clock = 11; map.v.z = +(params.get('z') || 3); map.v.cx = l.x + l.w / 2; map.v.cy = l.y + l.h / 2; map.v.clamp && map.v.clamp(); await wait(1500); window.__freeze = true; }
    // Windows only on outside walls (Kelly 2026-12-22). Every plan in the data, then every house on the map as it's really furnished
    if (name === 'windows') {
      const bad = [], seen = {}; let n = 0, plans = 0, spots = 0, none = [];
      const inside = (P, i) => P.rooms.some(r => r.y + r.h <= i.y + 2 && r.x < i.x + (i.w || 22) && r.x + r.w > i.x), isWin = i => /window/.test(i.k || '');
      for (const f of ['floorplans', 'layouts']) { const J = await (await fetch(`data/${f}.json`)).json(); for (const [k, P] of Object.entries(Object.assign({}, J.plans, J.own))) { plans++; for (const i of P.items) if (isWin(i) && inside(P, i)) bad.push(`${f} ${k}: ${i.k} at ${i.x},${i.y}`); } }
      for (const l of D.map.lots) { try { house.loadPlan(l.id); } catch (e) { bad.push(`${l.id} would not open: ${e.message}`); continue; } const P = house.plan; if (!P || !P.rooms.length) continue; n++; seen[house.layoutId || l.id] = 1;
        for (const i of P.items) { if (isWin(i) && inside(P, i)) bad.push(`${l.id} (${house.layoutId}): ${i.k}`);
          if (/^wall_picture/.test(i.k)) for (const d of house.doors) if (!d.v && d.Lo === i.room && i.x < d.x1 && i.x + i.w > d.x0) bad.push(`${l.id}: picture over a door`);
          if (/^(wall_picture|window)/.test(i.k)) for (const o of P.items) if (o !== i && o.room === i.room && /^(window|wall_picture|clock|mirror|upper_cabinet|shelf|poster)/.test(o.k) && Math.min(o.x + o.w, i.x + i.w) - Math.max(o.x, i.x) > 1 && Math.min(o.y + o.h, i.y + i.h) - Math.max(o.y, i.y) > 1) bad.push(`${l.id} (${house.layoutId}): ${i.k} on top of ${o.k}`); }
        const w = house.spots.filter(s => s.use === 'window'); spots += w.length; if (!w.length) none.push(l.id); }
      logEl.classList.remove('hidden'); logEl.textContent += `${plans} plans, ${n} houses, ${Object.keys(seen).length} different insides, ${spots} places to look out; houses with none: ${none.length} ${none.slice(0, 8)}\n${[...new Set(bad)].slice(0, 20).join('\n')}\n${bad.length ? 'FAIL ' + bad.length : 'PASS windows'}\n`;
    }
    // Mabel's wall fix (Rook 2026-12-21): every color of a wallpaper or wainscot is its own picture. Buy two colors of the stripes and a bath
    // wainscot, put them up, check the shop tile, the wall in the room and the save after a reload all agree; an old save with wallpaper;
    // tenant houses that start with bath_mint / bath_white. ?pic=1 leaves the main room (navy stripes) on screen for a picture
    if (name === 'wallcheck') {
      const out = [], bad = [], H = SP.homeData, fr = k => SP.home && SP.home.frames[k], ic = k => SP.icons && SP.icons.frames['icon_' + k];
      const pix = (img, r) => { const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; const x = c.getContext('2d'); x.drawImage(img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); return x.getImageData(0, 0, r[2], r[3]).data; };
      const pal = d => { const s = new Set(); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) s.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]); return s; };
      const sig = d => { let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0; return h; };
      try {
        // 1. every wall look: its shop tile is drawn from the same colors as the wall, and no two colors share a picture
        const keys = Object.keys(SP.home.frames).filter(k => /^wall_(paint_|wainscot_|wp_|beadboard|paneling_|brick_|cinderblock_|concrete_wall|cork_wall)/.test(k));
        const seenW = {}, seenI = {}; const low = []; let noIcon = 0;
        for (const k of keys) {
          const wd = pix(SP.home.img, fr(k)), ws = sig(wd); (seenW[ws] = seenW[ws] || []).push(k);
          const r = ic(k); if (!r) { noIcon++; continue; } const id = pix(SP.icons.img, r), is = sig(id); (seenI[is] = seenI[is] || []).push(k);
          const P = pal(wd); let n = 0, m = 0; for (let i = 0; i < id.length; i += 4) if (id[i + 3] > 200) { m++; if (P.has((id[i] << 16) | (id[i + 1] << 8) | id[i + 2])) n++; }
          if (m && n / m < 0.5) low.push(k + ' ' + Math.round(100 * n / m) + '%');
        }
        const dW = Object.values(seenW).filter(v => v.length > 1), dI = Object.values(seenI).filter(v => v.length > 1);
        out.push(`1. wall looks ${keys.length} (${keys.length - noIcon} with a shop tile): same picture twice: walls ${dW.length}, tiles ${dI.length}; tiles not in their wall's colors: ${low.length ? low.slice(0, 6).join(', ') : 'none'}`);
        if (dW.length) bad.push('walls that share a picture: ' + dW.slice(0, 4).map(v => v.join('=')).join(' | '));
        if (dI.length) bad.push('tiles that share a picture: ' + dI.slice(0, 4).map(v => v.join('=')).join(' | '));
        if (low.length) bad.push('tiles that do not match their wall: ' + low.slice(0, 6).join(', '));
        // 2. buy and put up: main = mint stripes then navy stripes (two colors of one wallpaper), laundry = mint stripes, bath = rose wainscot
        G.S.cash = 99999; ui.enterHome({}); await wait(2600); const DC = house.decor; DC.open('box'); await wait(400);
        const priceOf = k => { const w = H.walls.find(w => k === 'wall_' + w.id || k.startsWith('wall_' + w.id + '_')); return w ? w.price : 0; };
        const put = (room, key) => { DC.lookRoom = room; DC.tryLook(room, 'wall', key, priceOf(key), ''); DC.buyLook(); return DC.work.rooms[room].wall === key && DC.work.rooms[room].owned.includes(key); };
        const want = { main: 'wall_wp_stripes_navy_and_white', laundry: 'wall_wp_stripes_mint_and_cream', bath: 'wall_wainscot_bath_rose' };
        const c0 = G.S.cash, okBuy = [put('main', 'wall_wp_stripes_mint_and_cream'), put('main', want.main), put('laundry', want.laundry), put('bath', want.bath)];
        DC.done(); await wait(600); if (house.rebuildHome) house.rebuildHome(); await wait(300);
        const shown = Object.fromEntries(house.plan.rooms.map(r => [r.id, r.wall]));
        out.push(`2. bought ${okBuy.join(',')} for $${c0 - G.S.cash}; saved ${JSON.stringify(Object.fromEntries(Object.entries(G.S.home.rooms).map(([k, v]) => [k, v.wall])))}; drawn ${JSON.stringify(shown)}; main owns ${G.S.home.rooms.main.owned.filter(k => /stripes/.test(k)).join('+')}`);
        for (const [rm, k] of Object.entries(want)) { if (G.S.home.rooms[rm].wall !== k) bad.push(`${rm} saved ${G.S.home.rooms[rm].wall}, want ${k}`); if (shown[rm] !== k) bad.push(`${rm} drawn ${shown[rm]}, want ${k}`); }
        if (okBuy.includes(false)) bad.push('a buy did not take');
        // the wall really is that picture: read the middle of each room's back wall off the screen, compare with the frame's colors
        const mean = d => { let r = 0, g = 0, b = 0, m = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; m++; } return [r / m, g / m, b / m]; }, chroma = c => { const t = c[0] + c[1] + c[2] || 1; return [c[0] / t, c[1] / t, c[2] / t]; }, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        // read a strip across the top of the room's back wall off the screen; which color of that wall family is it nearest to (the house light brightens it all a little)
        const onScreen = (rm, key) => { const r = (house.rooms || []).find(q => q.id === rm); if (!r) return 'no room'; const cv = document.getElementById('houseCanvas'), k = house.v.dpr || 1, wa = /wainscot/.test(key), a = house.v.ws(r.x + 2, r.y + r.face * (wa ? 0.08 : 0.3)), b = house.v.ws(r.x + r.w - 2, r.y + r.face * (wa ? 0.3 : 0.7)); /* a wainscot's color is the paint above the tile */ const d = cv.getContext('2d').getImageData(Math.round(a[0] * k), Math.round(a[1] * k), Math.max(1, Math.round((b[0] - a[0]) * k)), Math.max(1, Math.round((b[1] - a[1]) * k))).data;
          const fam = key.replace(/_[a-z]+(_and_[a-z]+)?$/, '_'), cands = Object.keys(SP.home.frames).filter(x => x.startsWith(fam) && /^[a-z_]+$/.test(x.slice(fam.length))).map(x => [x, pal(pix(SP.home.img, fr(x)))]), vote = {}, nC = {};
          for (const [, P] of cands) for (const c of P) nC[c] = (nC[c] || 0) + 1;   // only the colors that belong to one color of the wall: the shared tile and trim don't vote
          for (const q of cands) q[1] = [...q[1]].filter(c => nC[c] === 1).map(c => [c >> 16, (c >> 8) & 255, c & 255]);
          for (let i = 0; i < d.length; i += 16) { const px = [d[i], d[i + 1], d[i + 2]]; let best = null, bd = 1e9; for (const [x, P] of cands) for (const c of P) { const e = dist(px, c); if (e < bd) { bd = e; best = x; } } if (bd < 60) vote[best] = (vote[best] || 0) + 1; }
          return (Object.entries(vote).sort((x, y) => y[1] - x[1])[0] || ['none'])[0]; };
        G.S.energy = G.S.maxEnergy * 0.75; if (house.zoomWhole) house.zoomWhole(); await wait(500);
        const match = Object.fromEntries(Object.keys(want).map(rm => [rm, onScreen(rm, want[rm])])); out.push(`   on screen, nearest color of that wall: ${JSON.stringify(match)}`); for (const rm in want) if (match[rm] !== want[rm]) bad.push(`${rm} on screen looks like ${match[rm]}, want ${want[rm]}`);
        // 3. a reload: through the real save store and back
        store.save(G.S); const back = store.load(); G.loadGame(JSON.parse(JSON.stringify(back))); if (ui.leaveHome) ui.leaveHome(); await wait(800); ui.enterHome({}); await wait(2600);
        const after = Object.fromEntries(house.plan.rooms.map(r => [r.id, r.wall])); out.push(`3. after a reload: ${JSON.stringify(after)}`);
        for (const [rm, k] of Object.entries(want)) if (after[rm] !== k) bad.push(`after reload ${rm} is ${after[rm]}`);
        // 4. an old save that already had wallpaper up (rose stripes, from before the fix): same key, now its own picture
        const old = JSON.parse(JSON.stringify(G.S)); old.home.rooms.main.wall = 'wall_wp_stripes_rose_and_cream'; old.home.rooms.main.owned = old.home.rooms.main.owned.concat('wall_wp_stripes_rose_and_cream');
        G.loadGame(old); if (ui.leaveHome) ui.leaveHome(); await wait(800); ui.enterHome({}); await wait(2600);
        const o = house.plan.rooms.find(r => r.id === 'main'); if (house.zoomWhole) house.zoomWhole(); await wait(500); const oSeen = onScreen('main', 'wall_wp_stripes_rose_and_cream'); out.push(`4. old save with rose stripes: drawn ${o && o.wall}, looks like ${oSeen}`); if (oSeen !== 'wall_wp_stripes_rose_and_cream') bad.push('old save wall looks like ' + oSeen); if (!o || o.wall !== 'wall_wp_stripes_rose_and_cream') bad.push('old save wallpaper not drawn');
        // 5. tenant houses whose bathroom starts with bath_mint / bath_white
        /* noon light: the morning's peach light turns white walls cream on screen */ G.S.energy = G.S.maxEnergy * 0.75;
        const got = {}; if (ui.leaveHome) ui.leaveHome(); await wait(400); for (const [lg, beds] of [['baileys', 3], ['phil', 1], ['hannah', 1], ['pablo', 1]]) { const bh = F.PM.legendHousehold(lg, G.S.day); if (!bh) continue; F.join(bh); F.keep(bh); for (const c of G.D.map.lots.filter(l => l.kind !== 'shop' && (l.beds || 1) >= beds && !G.owned(l.id) && !G.tenantsIn(l.id).length)) { if (G.S.sale[c.id] == null) G.S.sale[c.id] = 1; G.buy(c.id); if (NC.isEmpty(c.id)) { NC.settleIn(bh, c.id); break; } } }
        for (const l of G.D.map.lots.filter(l => l.kind !== 'shop' && G.tenantsIn(l.id).length)) { try { ui.openHouse(l.id); await wait(250); } catch (e) { continue; } if (G.tenantsIn(l.id).some(t => /^lg_/.test(t))) out.push(`   ${l.id} ${G.tenantsIn(l.id)[0]}: ${(house.rooms || []).map(r => r.id + '=' + (r.wall || '-')).join(' ')}`);
          for (const r of (house.rooms || [])) if (/wall_wainscot_bath_(mint|white)/.test(r.wall || '')) { (got[r.wall] = got[r.wall] || []).push(l.id); if (house.zoomWhole) house.zoomWhole(); await wait(400); const seen = onScreen(r.id, r.wall); if (seen !== r.wall) bad.push(`${l.id} ${r.id} drawn ${r.wall} but looks like ${seen}`); else got[r.wall].push('looks right'); } } ui.setScreen('map');
        out.push(`5. tenant baths: ${Object.entries(got).map(([k, v]) => k + ' in ' + v.length + ' (' + v.slice(0, 3).join(',') + ')').join('; ') || 'none found'}`);
        if (!Object.keys(got).length) out.push('   (none found through planFor: see the bath picture)');
        if (params.get('pic')) {
          const lid = params.get('pic') === 'bath' ? (params.get('lot') || Object.values(got).flat()[0]) : null;
          if (lid) { if (ui.leaveHome) ui.leaveHome(); await wait(500); ui.openHouse(lid); await wait(1800); const r = house.plan.rooms.find(q => /bath/.test(q.wall || '')) || house.plan.rooms[0]; house.v.z = house.closeZ ? house.closeZ() : 3; house.v.cx = r.x + r.w / 2; house.v.cy = r.y + r.h / 2; house.v.clamp(); logEl.textContent = ''; }
          else { G.loadGame(JSON.parse(JSON.stringify(back))); if (ui.leaveHome) ui.leaveHome(); await wait(500); ui.enterHome({}); await wait(2600); const r = house.plan.rooms.find(q => q.id === 'main'); if (house.me) { house.me.bubbles = []; house.me.bubble = null; } house.v.z = house.closeZ ? house.closeZ() * 0.8 : 3; house.v.cx = r.x + r.w / 2; house.v.cy = r.y + r.h / 2; house.v.clamp(); }
          await wait(1200); window.__freeze = true;
        }
      } catch (e) { bad.push('ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 3).join(' / ')); }
      if (!params.get('pic')) { logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)'; logEl.textContent += `WALLCHECK ${bad.length ? 'FAIL' : 'PASS'}: ${out.join('\n')}${bad.length ? '\n' + bad.join('\n') : ''}\n`; window.__freeze = true; }
    }
    // Clover's done4 walls (Rook 2026-12-21): a real move-in through the game. Phil and Hannah get their own walls in a hand-made elm house,
    // a normal tenant keeps that home's own look; the same the next day and after a reload; an old save loads the same; your basement never changes
    if (name === 'wallsmovein') {
      const out = [], bad = [], P = F.PM;
      const look = async lid => { ui.openHouse(lid); await wait(400); const o = {}; for (const r of house.rooms || []) o[r.id] = (r.wall || '-') + '|' + (r.floor || '-'); ui.setScreen('map'); await wait(100); return o; };
      const homeLook = async () => { ui.enterHome({}); await wait(2400); const o = JSON.stringify((house.rooms || []).map(r => [r.id, r.wall, r.floor])); if (ui.leaveHome) ui.leaveHome(); await wait(600); return o; };
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      try {
        G.S.cash = 9999999; G.S.energy = 99;
        const start = JSON.parse(JSON.stringify(G.S)), occupied = G.D.map.lots.filter(l => l.kind !== 'shop' && G.tenantsIn(l.id).length).map(l => l.id);
        const old0 = {}; for (const id of occupied) old0[id] = await look(id);
        const home0 = await homeLook();
        // three free hand-made houses (elm first), looked at empty first
        const free = ['elm_1', 'elm_2', 'elm_3', 'elm_4', 'elm_5', 'elm_6', 'chestnut_1'].filter(id => G.D.map.byId[id] && !G.owned(id) && !G.tenantsIn(id).length);
        const lots = []; for (const id of free) { if (lots.length === 3) break; if (G.S.sale[id] == null) G.S.sale[id] = 1; G.buy(id); /* Clem can settle into the third house you buy: move him on so the house is free for this test */ for (const [hid, inf] of Object.entries(G.S.hh || {})) if (inf.lot === id) { out.push(`${id}: moved ${hid} on first`); NC.moveOut(hid, 'test'); } if (NC.isEmpty(id)) lots.push(id); }
        if (lots.length < 3) throw new Error('only ' + lots.length + ' free hand-made houses: ' + free.join(','));
        const empty = {}; for (const id of lots) empty[id] = await look(id);
        // Phil and Hannah apply and are picked, like any applicant
        const who = {};
        for (const [k, lid] of [['phil', lots[0]], ['hannah', lots[1]]]) {
          const h = P.legendHousehold(k, G.S.day); F.join(h); F.keep(h);
          const app = { id: 'a_' + k, hh: h.id, lot: lid, day: G.S.day, until: G.S.day + 4, rent: NC.fairRent(lid), rentLevel: 'fair' }; G.S.apps.push(app);
          if (!NC.pick(app.id)) bad.push('could not move ' + k + ' in'); who[lid] = k;
        }
        // a normal tenant: list the third house and take the first ordinary applicant that comes
        NC.list(lots[2], 'fair'); let got = null;
        for (let d = 0; d < 12 && !got; d++) { const a = NC.appsFor(lots[2]).find(x => !(NC.hhDef(x.hh) || {}).legend); if (a) got = NC.pick(a.id); else { G.S.energy = 0; G.nextDay(); G.S.energy = 99; } }
        if (!got) bad.push('no ordinary applicant came for ' + lots[2]); else who[lots[2]] = got.people[0].name;
        const now = {}; for (const id of lots) now[id] = await look(id);
        out.push('houses: ' + lots.map(id => `${id} ${who[id] || '?'}`).join(', '));
        for (const id of lots) out.push(`  ${id} empty ${JSON.stringify(empty[id])}\n  ${id} now   ${JSON.stringify(now[id])}`);
        if (same(now[lots[0]], empty[lots[0]])) bad.push('Phil kept the plain home look');
        if (same(now[lots[1]], empty[lots[1]])) bad.push('Hannah kept the plain home look');
        if (got && !same(now[lots[2]], empty[lots[2]])) bad.push('the ordinary tenant changed the home look');
        // the next day, and after a reload
        G.S.energy = 0; G.nextDay(); G.S.energy = 99; const next = {}; for (const id of lots) next[id] = await look(id);
        for (const id of lots) if (!same(next[id], now[id])) bad.push(id + ' walls changed the next day');
        store.save(G.S); G.loadGame(JSON.parse(JSON.stringify(store.load()))); ui.setScreen('map'); await wait(300);
        const re = {}; for (const id of lots) re[id] = await look(id);
        for (const id of lots) if (!same(re[id], now[id])) bad.push(id + ' walls changed after a reload');
        out.push(`next day same: ${lots.map(id => same(next[id], now[id])).join(',')} | after reload same: ${lots.map(id => same(re[id], now[id])).join(',')}`);
        // the player's basement, then an old save with tenants already living in town
        const home1 = await homeLook(); if (home1 !== home0) bad.push('your basement changed'); out.push('your basement unchanged: ' + (home1 === home0));
        G.loadGame(JSON.parse(JSON.stringify(start))); ui.setScreen('map'); await wait(300);
        const old1 = {}; for (const id of occupied) old1[id] = await look(id);
        const changed = occupied.filter(id => !same(old1[id], old0[id])); out.push(`old save with ${occupied.length} lived-in houses (${occupied.join(',')}): changed ${changed.length ? changed.join(',') : 'none'}`);
        if (changed.length) bad.push('old save houses changed: ' + changed.join(','));
        const home2 = await homeLook(); if (home2 !== home0) bad.push('your basement changed on the old save');
      } catch (e) { bad.push('ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 3).join(' / ')); }
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `WALLSMOVEIN ${bad.length ? 'FAIL' : 'PASS'}: ${out.join('\n')}${bad.length ? '\n' + bad.join('\n') : ''}\n`; window.__freeze = true;
    }
    if (name === 'shelterview') { const l = G.lot('shop_shelter'); if (params.get('day')) { G.S.day = +params.get('day'); G.emit('day'); await wait(1200); } for (let k = 0; k < 400 && G.weatherOn(G.S.day) !== (params.get('weather') || 'clear'); k++) G.S.seed = (G.S.seed || 1) + 1; G.S.clock = 11; G.S.energy = G.S.maxEnergy || 10; map.v.z = +(params.get('z') || 3.2); map.v.cx = l.x + l.w / 2; map.v.cy = l.y + l.h / 2 + 4; map.v.clamp && map.v.clamp(); await wait(1500); window.__freeze = true; }   // Kelly's marking page: the shelter on the town map, no test text
    if (name === 'map5') { map.v.cx = 470; map.v.cy = 240; map.v.z = 3; /* Cross St at Elm St on Wren's 1100 x 1140 town */ logEl.classList.remove('hidden'); logEl.textContent += `owned ${G.S.owned} probs ${JSON.stringify(G.S.problems)} \n`; }
    // long lines: a 160-character bubble on the map and in a house, and the wall strip (they must fit, stay on screen and off the buttons)
    if (name === 'longmap' || name === 'longhouse' || name === 'longwall') {
      const L160 = 'Well, I told the man at the hardware store that the faucet has been dripping since Tuesday, and he said that is just how faucets talk. I said mine never shuts up.';
      if (name === 'longmap') { map.v.z = 2.4; map.v.clamp(); await wait(300); const w = map.visibleWalkers()[0] || map.walkers[0]; w.sp = 0; map.v.cx = w.x; map.v.cy = w.y + 60; map.v.clamp(); map.sayOnMap(w, L160); await wait(500); }
      if (name === 'longhouse') { ui.openHouse('elm_1'); await wait(400); const p = house.people.find(q => q.id === 'roni') || house.people[0]; p.state = 'act'; p.timer = 99; house.say(p, L160); await wait(500); }
      if (name === 'longwall') { ui.openHouse('elm_1'); await wait(300); ui.wallTalk({ lines: [['x', L160], ['y', 'And another thing.']] }); await wait(600); }
      logEl.classList.remove('hidden'); logEl.textContent += `chars ${L160.length} read secs ${(1.7 + L160.length * 0.05).toFixed(2)}\n`;
      window.__freeze = true;
    }
    // ---- Part 1b screens: the crew board, odd jobs, a hangout, a gift, a shop, levels, waiting, the paper's pages, a person on the map
    if (name === 'crewboard' || name === 'crewjobs') { G.openProblem('elm_5', 'clog_toilet', 'test'); G.S.level = 2; ui.crewTab = name === 'crewjobs' ? 'jobs' : 'broken'; ui.tab('crew'); await wait(700); window.__freeze = true; }
    if (name === 'hanglist') { ui.openHouse('elm_1'); await wait(300); ui.openHangouts('roni'); await wait(700); window.__freeze = true; }
    if (name === 'hangscene') { ui.openHouse('elm_1'); await wait(300); const h = SO.hangoutsFor('roni')[0]; const r = SO.startHang('roni', h.id); ui.playScene(r.scene); await wait(+(params.get('ms') || 2600)); window.__freeze = true; }
    if (name === 'gift') { G.S.cash = 900; const st = SO.stock('baek'); SO.buyItem(st[0].id); SO.buyItem(st[1].id); ui.openHouse('elm_5'); await wait(300); ui.openGift('dot'); await wait(700); window.__freeze = true; }
    if (name === 'shop') { G.S.cash = 900; ui.openShop(params.get('k') || 'baek'); await wait(700); window.__freeze = true; }
    if (name === 'levels') { G.S.xp = 330; G.S.level = 2; ui.openLevels(); await wait(700); window.__freeze = true; }
    if (name === 'wait') { G.S.energy = 6; const b = document.getElementById('btnWait'); b.click(); await wait(1200); logEl.classList.remove('hidden'); logEl.textContent += `after wait: hour ${G.hour().toFixed(2)} energy ${G.S.energy}\n`; window.__freeze = true; }
    if (/^paper[1-4]$/.test(name)) { G.S.energy = 0; ui.nextDay(); await wait(1600); document.getElementById('sumGo').click(); await wait(900); ui.paperPage(+name.slice(5) - 1); await wait(700); window.__freeze = true; }
    if (name === 'sheet') { ui.personSheet('gerald'); await wait(700); window.__freeze = true; }
    if (name === 'dotrent') {
      // Dot's rent with its quarter off: the card, the envelope, the toast and the ledger must all say $309.75
      for (const t in G.S.tenants) if (G.owned(G.S.tenants[t].house)) G.S.tenants[t].due = 0;
      G.S.tenants.dot.due = G.rentOf('dot'); ui.trayKey = null; ui.renderTop(); await wait(300);
      const envT = (document.querySelector('[data-env]') || {}).textContent || '';
      ui.openHouse('elm_5'); await wait(400); const card = (document.querySelector('.rentl') || {}).textContent || '';
      ui.collectAll(); await wait(500);
      const toastT = [...document.querySelectorAll('#toasts > *')].map(e => e.textContent).join(' | ');
      logEl.classList.remove('hidden'); logEl.textContent += `rentOf ${G.rentOf('dot')} · fmt ${G.fmtMoney(G.rentOf('dot'))}\nenvelope: ${envT.trim()}\ncard: ${card.trim()}\ntoast: ${toastT}\nledger in today: ${JSON.stringify(G.S.tally || G.S.mem && G.S.mem.cash)}\n`;
      window.__freeze = true;
    }
    if (name === 'creator_extras') { G.S.me = { look: ME.fixLook(Object.assign(ME.defaultLook(), { hat: 'sweatband', extra: 'headphones', top: 'overalls', scarf: 'bowtie' })), made: true }; ui.openCreator ? ui.openCreator({ tab: 'extras' }) : null; await wait(900); window.__freeze = true; }
    // ---- Part 2: Clover's decorating (the panel, the box, a shop), checked on the phone size
    if (name === 'deco_panel' || name === 'deco_box' || name === 'deco_shop') {
      G.S.me = { look: ME.fixLook(ME.defaultLook()), made: true }; G.S.cash = 800; ui.enterHome({}); await wait(1200);
      if (name !== 'deco_panel' && house.decor) house.decor.open(name === 'deco_shop' ? 'shop' : 'box', name === 'deco_shop' ? { shop: params.get('shop') || 'thrift' } : {});
      await wait(900); logEl.classList.remove('hidden'); logEl.textContent += `decor ${!!house.decor} home ${!!G.S.home} items ${G.S.home ? G.S.home.items.length : 0} maxE ${G.S.maxEnergy} tier ${ui.decoTier()}\n`; window.__freeze = true;
    }
    // ---- Phil and the Baileys (Kelly's real family): never drawn bare or in a shower, never picked up, no toilet or shower in their day.
    // Every routine hour and every animation frame, Modesty off and on, from a new game and from an old save. Fails on any bare or shower frame.
    // ---- every box, at 390 x 700: can each button really be reached (scrolled to, on screen, not covered)? ?test=boxreach&w=390&h=700
    if (name === 'boxreach') {
      const app = document.getElementById('app'), out = [], bad = [];
      G.S.cash = 99999; G.S.energy = 10; G.S.level = Math.max(G.S.level || 1, 3); G.S.xp = Math.max(G.S.xp || 0, 400);
      const shown = el => { if (!el.offsetWidth || !el.offsetHeight) return false; for (let e = el; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.classList.contains('hidden')) return false; } return true; };
      const desc = e => e ? (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : '')).slice(0, 50) : 'nothing';
      const tiny = {};
      const check = async (kind, own) => {
        const ov = document.getElementById('overlay'), ovOn = ov && shown(ov) && ov.children.length;
        const root = own || (ovOn ? ov : app);
        // text under 14 px (Mabel's list): every element with its own words
        for (const e of root.querySelectorAll('*')) { if (!shown(e) || e.closest('#testlog')) continue; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 14) { const k = desc(e) + ' ' + fs + 'px'; (tiny[k] = tiny[k] || new Set()).add(kind); } }
        const bs = [...root.querySelectorAll('button, [role=button], a[href], input:not([type=hidden]), select, textarea, [data-act]')].filter(b => shown(b) && !b.disabled);
        let ok = 0, small = 0;
        for (const b of bs) {
          b.scrollIntoView({ block: 'center', inline: 'center' }); await wait(40);
          const A = app.getBoundingClientRect(), r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const label = (b.textContent || b.getAttribute('aria-label') || b.title || desc(b)).trim().replace(/\s+/g, ' ').slice(0, 30);
          if (cx < A.left || cx > A.right || cy < A.top || cy > A.bottom) { bad.push(`${kind}: "${label}" off screen at ${cx | 0},${cy | 0}`); continue; }
          const hit = document.elementFromPoint(cx, cy);
          if (!hit || !(b === hit || b.contains(hit))) { bad.push(`${kind}: "${label}" covered by ${desc(hit)}`); continue; }
          ok++; if (Math.min(r.width, r.height) < 30) small++;
        }
        out.push(`${kind} ${ok}/${bs.length}${small ? ' (' + small + ' small)' : ''}`);
      };
      const close = async () => { try { ui.closeModal(); } catch (e) {} const ov = document.getElementById('overlay'); if (ov) { ov.classList.add('hidden'); ov.innerHTML = ''; } ui.setScreen('map'); await wait(250); };
      const free = G.D.map.lots.filter(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length);
      const mine = (G.S.owned || []).find(id => G.tenantsIn(id).length) || 'elm_1', who = G.tenantsIn(mine)[0] || 'roni';
      const kinds = [
        ['map', async () => {}],
        ['house panel', async () => { ui.openHouse(mine); await wait(400); if (ui.setSheet) { ui.setSheet(true); await wait(500); } }],   // (round 7: the panel is the house's arrow menu)
        ['buy box', async () => { ui.buy(free[0].id); await wait(400); }],
        ['applicant', async () => { const l = free[1]; G.buy(l.id); NC.list(l.id, 'fair'); for (let i = 0; i < 6 && !NC.appsFor(l.id).length; i++) { G.S.day++; NC.morning([]); } const a = NC.appsFor(l.id)[0]; if (!a) throw new Error('no applicant'); ui.openHouse(l.id); await wait(300); ui.openApplicant(a.id); await wait(500); }],
        ['legend card', async () => { const P = F.PM.PM; const k = Object.keys(P.legends || {}).find(x => x !== 'clem'); if (!k) throw new Error('no legends'); const l = free.find(x => (x.beds || 1) >= 2 && !G.owned(x.id)) || free[2]; G.buy(l.id); NC.list(l.id, 'fair'); const h = F.PM.legendHousehold(k, G.S.day); F.join(h); F.keep(h); G.S.apps.push({ id: 'aBR', hh: h.id, lot: l.id, day: G.S.day, until: G.S.day + 3, rent: NC.asking(l.id, 'fair'), rentLevel: 'fair' }); ui.openHouse(l.id); await wait(300); ui.openApplicant('aBR'); await wait(500); }],
        ['person sheet', async () => { ui.personSheet(who); await wait(500); }],
        ['hangouts', async () => { ui.openHangouts(who); await wait(500); }],
        ['gift', async () => { ui.openGift(who); await wait(500); }],
        ['shop', async () => { ui.openShop('baek'); await wait(500); }],
        ['bag', async () => { ui.openBag(); await wait(400); }],
        ['step', async () => { ui.openStep(); await wait(400); }],
        ['job', async () => { ui.jobsHtml(); const id = ((G.S.jobs || {}).list || [])[0]; if (!id) throw new Error('no jobs today'); await Promise.race([ui.openJob(id), wait(1500)]); await wait(4000); }],
        ['levels', async () => { ui.openLevels(); await wait(500); }],
        ['estate', async () => { ui.tab('estate'); await wait(400); }],
        ['crew', async () => { G.openProblem(mine, 'clog_toilet', 'test'); ui.tab('crew'); await wait(400); }],
        ['messages', async () => { ui.tab('messages'); await wait(400); }],
        ['thread', async () => { ui.tab('messages'); await wait(200); ui.openThread(who); await wait(500); }],
        ['me', async () => { ui.tab('me'); await wait(400); }],
        ['creator', async () => { ui.openCreator({}); await wait(600); }],
        ['notes', async () => { ui.showNotes(); await wait(400); }],
        ['rap sheet', async () => { ui.showRapSheet(); await wait(400); }],
        ['paper', async () => { ui.showPaper({}); await wait(600); }],
        ['diner card', async () => { ui.dinerCard(G.lot('shop_diner')); await wait(400); }],
        ['grandma', async () => { ui.grandmaChoice(); await wait(400); }],
        ['bed', async () => { ui.askBed(); await wait(400); }],
        ['summary', async () => { G.S.energy = 0; ui.nextDay(); await wait(1800); }],
        ['home', async () => { G.S.me = G.S.me && G.S.me.made ? G.S.me : { look: ME.fixLook(ME.defaultLook()), made: true }; ui.enterHome({}); await wait(1200); }],
        ['deco box', async () => { if (!house.decor) throw new Error('no decor'); house.decor.open('box', {}); await wait(800); }],
        ['deco shop', async () => { house.decor.open('shop', { shop: 'thrift' }); await wait(800); }],
      ];
      for (const [k, open] of kinds) { try { await open(); await check(k, /^deco/.test(k) ? document.getElementById('deco') : null); } catch (e) { bad.push(`${k}: ERROR ${e.message}`); } if (!/^(home|deco)/.test(k)) await close(); else { try { house.decor && house.decor.close && house.decor.close(); } catch (e) {} } }
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `BOXREACH ${bad.length ? 'FAIL' : 'PASS'} app ${app.offsetWidth}x${app.offsetHeight}: ${out.join(' | ')}${bad.length ? '\nNOT REACHABLE: ' + bad.join('\n') : ''}\nTEXT UNDER 14PX: ${Object.entries(tiny).map(([k, v]) => k + ' [' + [...v].join(', ') + ']').join('\n') || 'none'}\n`;
      window.__freeze = true;
    }
    // ---- news headlines (Birdie's, Rook's rule): a story's ending or something you did goes on the front page the next morning, once, never again
    // ---- round 3: Phil's face, the OLD FRIEND card, pets on cards, Alexis not letting you leave, Bear on the rent, the asking text
    if (name === 'round3') {
      const out = [], bad = [], P = F.PM.PM, LG = await import('./legends.js');
      const freeLots = () => G.D.map.lots.filter(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length && G.D.floorplans && (G.D.floorplans.plans[l.id] || (G.D.floorplans.types || {})[l.type]));
      const settle = (h, beds) => { const l = freeLots().find(x => (x.beds || 1) >= (beds || 1)) || freeLots()[0]; if (G.S.sale[l.id] == null) G.S.sale[l.id] = 1; G.buy(l.id); F.join(h); F.keep(h); NC.settleIn(h, l.id); return l.id; };
      G.S.cash = 9999999; G.S.energy = 99;
      if ((F.PM.PM.missed || []).length) bad.push('files that did not load: ' + F.PM.PM.missed.join(', '));
      try {
        // 1. Phil's face on cards: his frames are 36 wide, the crop sits in the middle
        const ph = F.PM.legendHousehold('phil', G.S.day), phLot = settle(ph); const shots = [];
        const di = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) { if (src === (SP.legends || {}).img && a.length >= 8) shots.push([a[0], a[1], a[2]]); return di.call(this, src, ...a); };
        ui.portrait('lg_phil', 56); ui.face('lg_phil', 56, 52);
        CanvasRenderingContext2D.prototype.drawImage = di;
        const fr = Object.entries(SP.legends.frames || {}).find(([k]) => /^phil_idle/.test(k)), r = fr && fr[1];
        if (!r || !shots.length) bad.push(`phil face: frame ${!!r}, crops ${shots.length}`);
        else { const want = r[0] + (r[2] - 24) / 2 + 5, got = shots.filter(x => x[2] === 14); out.push(`phil frame ${r[2]}w, face crops at x ${[...new Set(got.map(x => x[0]))].slice(0, 3).join(',')} (want ${want} for idle)`); if (!got.some(x => x[0] === want)) bad.push(`phil face not cropped at ${want}: ${got.map(x => x[0]).join(',')}`); }
        // 2. the OLD FRIEND card for each of the three, with Hannah's cat on hers
        for (const k of ['hannah', 'alexis', 'pablo']) {
          if (!P.legends[k]) { bad.push('no ' + k + ' in legends.json'); continue; }
          const h = F.PM.legendHousehold(k, G.S.day); F.join(h); F.keep(h);
          for (const id of Object.keys(G.S.listed || {})) NC.unlist(id);
          let l = null; for (let i = 0; i < 6 && !l; i++) { const c = freeLots()[0]; if (G.S.sale[c.id] == null) G.S.sale[c.id] = 1; G.buy(c.id); if (NC.isEmpty(c.id)) l = c; }   // Clem can come with a house
          if (NC.list(l.id, 'fair') === false) bad.push(`${k}: couldn't list ${l.id}`);
          G.S.apps = G.S.apps.filter(a => a.lot !== l.id); G.S.apps.push({ id: 'aF' + k, hh: h.id, lot: l.id, day: G.S.day, until: G.S.day + 3, rent: NC.asking(l.id, 'fair'), rentLevel: 'fair' });
          ui.openHouse(l.id); await wait(250);
          const row = document.querySelector(`[data-app="aF${k}"]`), tag = row && row.querySelector('.tag.gold');
          ui.openApplicant('aF' + k); await wait(300);
          const band = document.querySelector('.legendband'), pets = [...document.querySelectorAll('#overlay .tag.pet')].map(x => x.textContent);
          out.push(`${k}: band "${band && band.textContent}", row tag "${tag && tag.textContent}", gold ${!!document.querySelector('.modal.legend')}, pets [${pets.join(',')}], friend ${!!h.friend} protected ${F.isProtected(h.id)} dressed ${F.dressed(h.people[0].id)}`);
          if (!band || band.textContent !== 'OLD FRIEND' || !tag || tag.textContent !== 'OLD FRIEND') bad.push(`${k}: card doesn't say OLD FRIEND`);
          if (k === 'hannah' && !pets.length) bad.push('hannah: no cat on her card');
          if (k !== 'hannah' && pets.length) bad.push(`${k}: has a pet on the card`);
          ui.closeModal(); NC.unlist && NC.unlist(l.id); G.S.apps = G.S.apps.filter(a => a.id !== 'aF' + k);
        }
        // 3. a made household with a cat or dog: paw and name on the applicant row, the card and (once in) the tenant card
        let pet = null, ph2 = null;
        for (let i = 0; i < 200 && !pet; i++) { const h = F.PM.makeHousehold(F.PM.nextSeed(77, i), { beds: 2 }); if (!h) continue; const ps = F.PM.petsOf(h, { day: G.S.day }).filter(x => !x.denied && /cat|dog/.test(x.kind)); if (ps.length) { pet = ps; ph2 = h; } }
        if (!pet) bad.push('no made household with a pet in 200 tries');
        else {
          for (const id of Object.keys(G.S.listed || {})) NC.unlist(id);
          F.join(ph2); F.keep(ph2); let l = null;
          for (let i = 0; i < 6 && !l; i++) { const c = freeLots().find(x => (x.beds || 1) >= 2) || freeLots()[0]; if (G.S.sale[c.id] == null) G.S.sale[c.id] = 1; G.buy(c.id); if (NC.isEmpty(c.id)) l = c; }   // Clem can come with a house
          NC.list(l.id, 'fair');
          G.S.apps.push({ id: 'aPet', hh: ph2.id, lot: l.id, day: G.S.day, until: G.S.day + 3, rent: NC.asking(l.id, 'fair'), rentLevel: 'fair' });
          const dbg0 = `apps ${NC.appsFor(l.id).map(a => a.id).join(',')} hh ${!!NC.hhDef(ph2.id)} empty ${NC.isEmpty(l.id)} owned ${G.owned(l.id)}`;
          ui.openHouse(l.id); await wait(250);
          out.push(dbg0 + ` -> after open: apps ${NC.appsFor(l.id).map(a => a.id).join(',')} hh ${!!NC.hhDef(ph2.id)} house ${ui.houseId}`);
          out.push(`pet lot ${l.id} listed ${!!G.S.listed[l.id]} (listings ${Object.keys(G.S.listed).join(',')}), row ${!!document.querySelector('[data-app="aPet"]')}, petsOf ${JSON.stringify(F.PM.petsOf(NC.hhDef(ph2.id), { day: G.S.day }).map(x => x.name))}`);
          const rowPets = [...document.querySelectorAll('[data-app="aPet"] .tag.pet')].map(x => x.textContent);
          ui.openApplicant('aPet'); await wait(300);
          const cardPets = [...document.querySelectorAll('#overlay .tag.pet')].map(x => x.textContent), line = [...document.querySelectorAll('#overlay .chat .bub')].pop();
          ui.closeModal(); const pk = NC.pick('aPet'); out.push('moved in: ' + !!pk); ui.openHouse(l.id); await wait(300); ui.renderHousePanel();
          const tPets = [...document.querySelectorAll('.tcard .tag.pet')].map(x => x.textContent);
          out.push(`pet house ${ph2.id}: ${pet.map(x => x.kind + ' ' + x.name + ' (' + x.look + ')').join(', ')} | row [${rowPets}] card [${cardPets}] tenant card [${tPets}] | card line: ${line ? line.textContent.slice(0, 80) : '-'}`);
          if (!rowPets.length || !cardPets.length || !tPets.length) bad.push('pet missing from a card');
          if (!pk) ph2 = null;
          let owner = 0; for (let i = 0; i < 40; i++) { const x = G.petLine(ph2.people[0].id, 'owner'); if (x) owner++; } out.push(`owner pet lines: ${owner}/40`);
        }
        const papPets = (G.D.paper || []).filter(p => /pet|cat|dog/i.test(p.id || '')).length; out.push(`pet headlines in the paper: ${papPets} (petHeadlines ${F.PM.petHeadlines().length})`); if (!F.PM.petHeadlines().length || papPets < F.PM.petHeadlines().length) bad.push('pet headlines not in the paper');
        // 4. Alexis: one more thing (1 to 3), his goodbye labels, leaving is free, a text later some days
        const ah = F.PM.legendHousehold('alexis', G.S.day), aLot = settle(ah), aid = ah.people[0].id; ui.openHouse(aLot); await wait(300);
        const counts = {}, labels = new Set(), byes = new Set(P.legends.alexis.goodbye || []); let texts = 0, notHonest = 0, energyLost = 0, stuck = 0;
        for (let run = 0; run < 40; run++) {
          G.S.day++; G.S.clock = 10;
          ui.chat = { t: aid, c: { say: ['x'], replies: [] }, done: true, said: [] }; ui.renderHousePanel();
          const e0 = G.S.energy, q0 = Object.keys(G.S.msgs.dyn).filter(k => k.includes('followup')).length; let n = 0, clicks = 0;
          while (ui.chat && clicks < 10) { const b = document.getElementById('chatDone'); if (!b) { stuck++; break; } labels.add(b.textContent); const before = ui.chat.said.length; b.click(); clicks++; if (ui.chat) { n++; for (const s of ui.chat.said.slice(before)) if (!s.me && !/^(\*[^*]*\*\s*)?(If I'm being honest|Truthfully)/.test(s.t)) notHonest++; } }
          if (ui.chat) { stuck++; ui.chat = null; }
          counts[n] = (counts[n] || 0) + 1; if (G.S.energy !== e0) energyLost++;
          texts += Object.keys(G.S.msgs.dyn).filter(k => k.includes('followup')).length - q0;
        }
        const fu = Object.values(G.S.msgs.dyn).filter(d => String(d.id).includes('followup'));
        out.push(`alexis leaving: extra things ${JSON.stringify(counts)}, labels ${[...labels].slice(0, 6).join(' / ')}, follow-up texts ${texts}/40 (first: ${fu[0] ? fu[0].bubbles.join(' | ').slice(0, 90) : '-'})`);
        if (counts[0] || Object.keys(counts).some(n => +n > 3)) bad.push('alexis: one-more-thing count out of 1..3 ' + JSON.stringify(counts));
        if ([...labels].some(l => !byes.has(l) && l !== 'Bye')) bad.push('alexis: a leave label not from his goodbye list: ' + [...labels].filter(l => !byes.has(l)).join(','));
        if (energyLost || stuck) bad.push(`alexis: leaving cost energy ${energyLost}× or got stuck ${stuck}×`);
        if (notHonest) bad.push(`alexis: ${notHonest} one-more-thing bubbles not starting right`);
        if (!texts || texts > 35) bad.push('alexis: follow-up texts ' + texts + '/40');
        if (fu.some(d => d.replies.length || d.bubbles.length > 3 || !d.bubbles.length)) bad.push('alexis: a follow-up text with replies or the wrong number of bubbles');
        { const v = G.voiceize(aid, 'I like a spoon.'); out.push('voiceize: ' + v); if (!/^(If I'm being honest|Truthfully)/.test(v)) bad.push('alexis voice not applied'); if (G.voiceize('dot', 'I like a spoon.') !== 'I LIKE A SPOON.' && G.voiceize('dot', 'x') === undefined) bad.push('voice broke dot'); }
        // a normal tenant still just says Done
        { const t = ph2 ? ph2.people[0].id : null; if (t) { ui.openHouse(G.S.tenants[t].house); await wait(200); ui.chat = { t, c: { say: ['x'], replies: [] }, done: true, said: [] }; ui.renderHousePanel(); const b = document.getElementById('chatDone'); const lb = b && b.textContent; b && b.click(); if (lb !== 'Done' || ui.chat) bad.push(`plain tenant leave: "${lb}" closed ${!ui.chat}`); } }
        // 5. Bear: BA_BEARIN on the first morning, sitting on about one rent in two, a Bailey calls him off, rent never lost
        const bh = F.PM.legendHousehold('baileys', G.S.day), bLot = settle(bh, 3); delete G.S.flags.BA_BEARIN; delete G.S.flags.BA_BEARRENT;
        G.S.day++; LG.morning([]); out.push(`BA_BEARIN ${G.S.flags.BA_BEARIN != null ? 'set day ' + G.S.flags.BA_BEARIN : 'NOT set'}`); if (G.S.flags.BA_BEARIN == null) bad.push('BA_BEARIN not set');
        // Bear sits by the save's seed, so the check runs on seeds picked for it (Rook): three where he sits on a rent in weeks 1 to 3
        // (and on 6 to 18 of 24 in all), and one where he doesn't sit in weeks 1 to 3, so the rent just comes in
        const CK = await import('./clock.js'), sits = (sd, w) => CK.hash(sd, w * 977 + 41) < 0.5, seed0 = G.S.seed, kel = bh.people[0].id, seeds = [];
        for (let sd = 1; sd < 5000 && seeds.length < 4; sd++) { const n = [...Array(24)].filter((_, i) => sits(sd, i + 1)).length, early = sits(sd, 1) || sits(sd, 2) || sits(sd, 3);
          if (seeds.filter(x => x.on).length < 3 && early && n >= 6 && n <= 18) seeds.push({ sd, on: true }); else if (!seeds.some(x => !x.on) && !early) seeds.push({ sd, on: false }); }
        for (const { sd, on } of seeds) {
          G.S.seed = sd; G.S.bearRent = null; let sat = 0, tries = 0, lost = 0, uiOk = 0, early = 0;
          for (let w = 1; w <= 24; w++) {
            G.S.tenants[kel].paid = w; G.S.tenants[kel].due = 500; tries++;
            if (!G.bearOn(bLot)) { const got = G.collectAt(bLot); if (got !== 500) lost++; continue; }
            sat++; if (w < 4) early++; G.collectAll(); if (G.S.tenants[kel].due !== 500 || G.collectAt(bLot) !== 0) lost++;
            if (w < 4) {
              ui.setScreen('map'); ui.trayKey = null; ui.renderRentTray(); await wait(150);
              const env = document.querySelector(`.env.bear[data-env="${bLot}"]`); if (env) { ui.collectEnv(bLot, env); await wait(200); const btns = document.querySelectorAll('[data-calloff]'); out.push(`envelope says "${env.querySelector('.who').textContent}", ${btns.length} Baileys to tap`); if (btns.length) { btns[0].click(); await wait(100); if (!G.bearOn(bLot)) uiOk++; } } else bad.push('no Bear envelope on the tray');
            } else G.bearOff(bLot);
            const got = G.collectAt(bLot); if (got !== 500) lost++;
          }
          out.push(`seed ${sd} (${on ? 'Bear sits early' : 'Bear doesn\'t sit early'}): Bear sat on ${sat} of ${tries} rents, ${early} in weeks 1-3, called off from the tray ${uiOk}×, rent lost ${lost}, BA_BEARRENT ${G.S.flags.BA_BEARRENT != null}`);
          if (lost || (on && (sat < 6 || sat > 18)) || (on ? !uiOk || G.S.flags.BA_BEARRENT == null : early)) bad.push('bear rent, seed ' + sd);
        }
        if (seeds.length < 4) bad.push('bear rent: could not find the seeds'); G.S.seed = seed0; G.S.bearRent = null;
        // 6. the asking text: a friend due with every house full texts once
        { const L = G.S.legends; const order = F.PM.friendOrder(G.S.seed).filter(k => !(L.here || []).includes(k)); L.seen = L.seen || {}; for (const k of ['hannah', 'alexis', 'pablo']) delete L.seen[k];
          for (const k of ['hannah', 'pablo']) { delete (L.lived || {})[k]; } L.here = (L.here || []).filter(k => !['hannah', 'pablo'].includes(k)); L.friends = 1;
          G.S.owned = G.S.owned.filter(id => G.lot(id).kind === 'shop' || G.tenantsIn(id).length); G.S.listed = {};
          const full = G.S.owned.filter(id => G.lot(id).kind !== 'shop').every(id => G.tenantsIn(id).length);
          let asked = null; const start = G.S.day; for (let d = 0; d < 40 && !asked; d++) { G.S.day++; LG.morning([]); asked = Object.keys(G.S.msgs.dyn).find(k => k.startsWith('lga_')); }
          const e = asked && G.S.msgs.dyn[asked];
          out.push(`asking: every house full ${full}, text ${asked || 'none'} after ${G.S.day - start} days: ${e ? e.bubbles.join(' | ').slice(0, 100) : '-'} | replies ${e ? e.replies.map(r => r.label).join(' / ') : '-'}`);
          if (full && !e) bad.push('asking text never came');
          if (e) { G.deliver(true); const pe = G.pendingEvent(e.from); if (!pe) bad.push('asking text not waiting for an answer'); else { const r = G.reply(e.from, 0); out.push('answered: ' + JSON.stringify(r && (r.then || r.lines || r)).slice(0, 100)); } let again = 0; for (let d = 0; d < 20; d++) { G.S.day++; LG.morning([]); again += Object.keys(G.S.msgs.dyn).filter(k => k.startsWith('lga_') && k !== asked).length ? 1 : 0; } if (again > 1) bad.push('asked more than once'); } }
        // 8. friends dropping by: Hannah at the Baileys' (Bear, their lines, baileys_han1, bear5, BA_BEARHANNAH), Alexis following Pablo
        { const hh = F.PM.legendHousehold('hannah', G.S.day), hLot = settle(hh), pb = F.PM.legendHousehold('pablo', G.S.day), pLot = settle(pb);
          const L = G.S.legends; for (const k of ['hannah', 'pablo', 'alexis', 'baileys']) { if (!L.here.includes(k)) L.here.push(k); if (L.lived[k] == null) L.lived[k] = G.S.day; }
          G.S.together = null; delete G.S.flags.BA_BEARHANNAH;
          let hv = 0, av = 0, hl = 0, bl = 0, pl = 0, ans = 0, gateOk = 0, gateBad = 0, han1 = null, han1Visit = null, bearFlag = null, dirty = 0; const sentT = new Set(), seenLines = new Set();
          for (let d = 0; d < 70; d++) {
            G.S.day++; G.S.clock = 7; G.S.msgs.queue = []; LG.morning([]);
            if (G.S.flags.BA_BEARHANNAH != null && bearFlag == null) bearFlag = G.S.day;
            for (const id of (G.S.together || {}).done || []) if (!sentT.has(id)) { sentT.add(id); if (id === 'baileys_han1') { han1 = G.S.day; han1Visit = G.visitsOn().some(v => v.legend === 'hannah'); } }
            const vs = G.visitsOn();
            for (const v of vs) {
              if (v.legend === 'hannah') hv++; else av++;
              G.S.clock = v.from - 1; if (v.legend === 'hannah' && SPK.matches({ here: 'hannah' }, 'lg_baileys_kelly')) gateBad++;
              G.S.clock = v.from + 0.5; if (!G.visitorsAt(v.lot).some(x => x.now)) bad.push('visitor not there at ' + G.S.clock);
              if (v.legend === 'hannah') { if (SPK.matches({ here: 'hannah' }, 'lg_baileys_kelly')) gateOk++; for (let i = 0; i < 4; i++) { const x = G.visitLine(v.lot), b = G.bearLine(v.lot, 'door'); if (x) { hl++; seenLines.add(x.line); if (!F.lineOk(x.line)) dirty++; if (!/^lg_(baileys_|hannah)/.test(x.who)) bad.push('visit line from ' + x.who); } if (b) bl++; } }
              else for (let i = 0; i < 4; i++) { const x = G.pairLine(v.lot); if (x) { pl++; if (!/^(\*[^*]*\*\s*)?(If I'm being honest|Truthfully)/i.test(x.line)) bad.push('alexis line not in voice: ' + x.line); if (x.answer) ans++; } }
              G.S.clock = v.until + 0.5; if (G.visitorsAt(v.lot).some(x => x.now)) bad.push('visitor still there after');
            }
          }
          const AP = ['alexis_t01', 'alexis_t02', 'alexis_t03', 'alexis_t04', 'alexis_t05', 'alexis_t06', 'alexis_t07', 'pablo_t02', 'pablo_t03', 'pablo_t04', 'pablo_t05', 'pablo_t06', 'pablo_t07'].filter(id => sentT.has(id));
          out.push(`visits in 70 days: Hannah at the Baileys' ${hv}, Alexis at Pablo's ${av} | lines: with_hannah ${hl} (${seenLines.size} different, unclean ${dirty}), Bear ${bl}, Alexis ${pl} with Pablo answering ${ans} | bear5 gate: on during a visit ${gateOk}/${hv}, on before she came ${gateBad}`);
          out.push(`baileys_han1 sent day ${han1 ?? '-'} on a visit day ${han1Visit} | BA_BEARHANNAH day ${bearFlag ?? '-'} | best-friend scenes sent ${AP.length}: ${AP.join(',')}`);
          if (!hv || !av || !hl || !bl || !pl || !ans || dirty || gateBad || gateOk !== hv) bad.push('visits');
          if (han1 == null || !han1Visit) bad.push('baileys_han1 not sent on a visit day');
          if (bearFlag == null) bad.push('BA_BEARHANNAH never set');
          if (AP.length < 8) bad.push('best-friend scenes: only ' + AP.length);
          { let n = 0; for (let i = 0; i < 200; i++) { G.S.clock = 7; const c = SPK.chatFor('lg_baileys_kelly'); if (c && c.id === 'baileys_bear5') n++; } if (n) bad.push('bear5 came with Hannah not over'); }
        }
        // 9. the shelter: on the map, opens Olive's screen; your pet's morning-after headline (in capitals), its texts and the neighbors' lines
        { const sl = G.lot('shop_shelter'); if (!sl) bad.push('no shelter lot on the map'); else {
            ui.setScreen('map'); G.S.clock = 10; G.S.energy = 5; const e0 = G.S.energy; map.v.z = 1; map.tap(sl.x + sl.w / 2, sl.y + sl.h / 2);   /* a real tap on the building, through the map's own hit test */ await wait(600);
            const open = !!document.getElementById('shel'); out.push(`shelter tapped: screen open ${open}, energy ${e0}->${G.S.energy}`); if (!open) bad.push('shelter screen did not open'); if (G.S.energy !== e0) bad.push('shelter cost energy');
            try { ui.closeShelter && ui.closeShelter(); ui.setScreen('map'); } catch (e) {}
            G.S.cash += 500; const r = F.PM.adopt({ kind: 'dog', look: (F.PM.petLooks('dog') || [])[0], name: 'Biscuit', sex: 'm' }); out.push('adopt: ' + JSON.stringify({ ok: r.ok, why: r.why, pet: r.pet && r.pet.name })); if (!r.ok) bad.push('adopt failed: ' + r.why);
            else {
              delete G.S.flags.MYPET_HOME; G.S.paperNews = null; G.S.paperToday = null; G.S.myPetSent = {}; G.S.myPetLast = null;
              G.nextDay(); const pp = G.paper(), h1 = pp.heads.find(h => /BISCUIT/.test(h));
              out.push(`morning after: MYPET_HOME ${G.S.flags.MYPET_HOME != null}, headline "${h1 || '-'}"`); if (!h1) bad.push('no morning-after headline with BISCUIT in capitals');
              if (pp.heads.some(h => /\{|biscuit|\bdog\b/.test(h))) bad.push('pet headline not in capitals: ' + pp.heads.join(' / '));
              let texts = []; for (let d = 0; d < 40; d++) { G.nextDay(); texts = Object.values(G.S.msgs.dyn).filter(x => String(x.id).includes('mypet')); }
              out.push(`pet texts in 40 days: ${texts.length} from ${texts.map(t => t.from).join(',')} | first: ${texts[0] ? texts[0].bubbles[0].slice(0, 90) : '-'}`); if (texts.length !== 4 || texts.some(t => /\{\w+\}/.test(t.bubbles.join(' ') + t.replies.map(r => r.label + r.then.join(' ')).join(' ')))) bad.push('pet texts: ' + texts.length);
              let nl = 0; for (let i = 0; i < 300; i++) { const c = G.cast('dot').pokes[0]; if (/Biscuit/.test(c || '')) nl++; } out.push('Dot about Biscuit in 300 pokes: ' + nl); if (!nl) bad.push('no neighbor lines about the pet');
            } } }
        // 7. a friend's keepsake once their story's over, and Hannah's {cat}
        { const ks = LG.keepsakes(); out.push(`keepsakes waiting: ${ks.map(k => k.piece).join(',') || 'none'}`); const raw = JSON.stringify(G.S.lgHeads || []) + JSON.stringify(G.S.msgs.dyn); if (/\{cat\}/.test(raw)) bad.push('a raw {cat} reached the player'); }
      } catch (e) { bad.push('ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 4).join(' / ')); }
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `ROUND3 ${bad.length ? 'FAIL' : 'PASS'}: ${out.join('\n')}${bad.length ? '\n' + bad.join('\n') : ''}\n`; window.__freeze = true;
    }
    if (name === 'newsheads') {
      const out = [], bad = [], P = G.D.paper || [], fh = s => s.toLowerCase();
      const byFlag = f => P.filter(p => (p.when || {}).flag === f).map(p => fh(SPK.fill(p.head)));
      const flags = [...new Set(P.map(p => (p.when || {}).flag).filter(Boolean))];
      G.S.day = 40;
      for (const f of flags) {
        G.S.day++; G.S.paperNews = null; G.S.paperToday = null; G.setFlag(f);
        const h = G.paper().heads.map(fh), want = byFlag(f);
        const where = h.findIndex(x => want.includes(x));
        if (where < 0 || where > 1) bad.push(`${f}: not on the front page (got ${h.slice(0, 2).join(' / ')})`);
        let again = 0; for (let i = 0; i < 40; i++) { G.S.day++; G.S.paperNews = null; G.S.paperToday = null; if (G.paper().heads.some(x => want.includes(fh(x)))) again++; }
        if (again) bad.push(`${f}: came back ${again} times`);
      }
      out.push(`flags checked ${flags.length}`);
      // something you did: Bob fixed it yesterday
      const did = [...new Set(P.map(p => (p.when || {}).did).filter(Boolean).flat())];
      let front = 0, twice = 0; const printed = new Set();
      for (const k of did) {
        G.S.day++; G.S.paperNews = null; G.S.paperToday = null; G.S.yest = { day: G.S.day - 1, did: { [k]: 1 }, log: [] }; G.S.did = G.S.did || {}; for (const x in G.S.did) delete G.S.did[x]; G.S.did[k] = G.S.day - 1;
        const want = P.filter(p => [].concat((p.when || {}).did || []).includes(k)).map(p => fh(SPK.fill(p.head)));
        const h = G.paper().heads.map(fh), hit = h.slice(0, 2).filter(x => want.includes(x));
        if (hit.length) front++; for (const x of hit) { if (printed.has(x)) twice++; printed.add(x); }
      }
      if (twice) bad.push(`did headlines printed twice: ${twice}`);
      out.push(`did kinds ${did.length}, on the front page the morning after ${front}`);
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `NEWSHEADS ${bad.length ? 'FAIL' : 'PASS'}: ${out.join(' | ')}${bad.length ? '\n' + bad.join('\n') : ''}\n`; window.__freeze = true;
    }
    // ---- which houses the Baileys fit (Clover's legendFits), street by street
    if (name === 'baileysfit') {
      const HVm = await import('./houseview.js'), rows = [];
      for (const l of G.D.map.lots) { if (l.kind === 'shop') continue; let ok = null; try { ok = HVm.legendFits(l.id, 'baileys'); } catch (e) { ok = 'ERR ' + e.message; } rows.push(`${l.id}:${l.beds || 1}b:${ok === true ? 'FITS' : ok}${G.owned(l.id) ? ':owned' : ''}`); }
      logEl.classList.remove('hidden'); logEl.textContent += 'BAILEYSFIT ' + rows.filter(r => /FITS/.test(r)).length + ' of ' + rows.length + ': ' + rows.join(' ') + '\n'; window.__freeze = true;
    }
    // ---- a normal player (buys the cheapest house when there's money, lists empty ones, takes the first applicant): when do the Baileys get a home?
    // ?test=baileysday&runs=4&days=40. They must never land in a house that doesn't fit them.
    // ---- when the five long-stay legends turn up for a player buying at an ordinary pace, and the cap (dial long_legends_share) holding
    // the real five (Rook 2026-12-21): all living in town, houses left to rot, 120 days, no texts answered. Nobody leaves except Phil on time,
    // and every welcome/warning/stays/lease/nudge of theirs is their own words (legends.json <legend>.life), never game.json life
    if (name === 'realfive') {
      const out = [], bad = [], P = F.PM.PM, days = +(params.get('days') || 120), FIVE = ['phil', 'baileys', 'hannah', 'alexis', 'pablo'];
      G.S.cash = 9999999; G.S.energy = 99;
      if ((P.missed || []).length) bad.push('files that did not load: ' + P.missed.join(', '));
      const flat = x => Array.isArray(x) ? x.flatMap(flat) : x && typeof x === 'object' ? Object.values(x).flatMap(flat) : typeof x === 'string' ? [x] : [];
      const gen = new Set(flat(G.D.game.life).concat(["Then we're out when the lease is up."]).filter(x => x.length > 3));
      const ownOf = k => flat((P.legends[k] || {}).life || {}).filter(x => x !== (P.legends[k].life || {}).from);
      const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), mine = (k, b) => ownOf(k).some(o => new RegExp(esc(o).replace(/\\\{addr\\\}/g, '.*') + '$').test(b));
      try {
        const freeLots = () => G.D.map.lots.filter(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length && G.D.floorplans && (G.D.floorplans.plans[l.id] || (G.D.floorplans.types || {})[l.type]));
        const home = {}, first = {};
        for (const k of FIVE) {
          const h = F.PM.legendHousehold(k, G.S.day); if (!h) { bad.push('no household for ' + k); continue; } F.join(h); F.keep(h);
          let lid = null; for (const l of freeLots().filter(x => (x.beds || 1) >= h.people.length).concat(freeLots())) { if (G.S.sale[l.id] == null) G.S.sale[l.id] = 1; G.buy(l.id); if (NC.isEmpty(l.id)) { lid = l.id; break; } }
          const app = { id: 'a' + k, hh: h.id, lot: lid, day: G.S.day, until: G.S.day + 4, rent: NC.fairRent(lid), rentLevel: 'fair' }; G.S.apps.push(app);
          if (!NC.pick(app.id)) bad.push('could not move ' + k + ' in'); home[k] = lid; first[k] = Object.assign({}, G.S.hh['lg_' + k]);
        }
        out.push('moved in: ' + FIVE.map(k => `${k} ${home[k]} until ${first[k].until >= 999999 ? 'for good' : first[k].until} (${first[k].weeks} wk)`).join(', '));
        const start = JSON.parse(JSON.stringify(G.S)), TYPES = Object.keys(G.D.game.problems).filter(t => !G.D.game.problems[t].shop);
        const rot = d => { if (d % 5 === 1) for (const k of FIVE) if (home[k] && G.tenantsIn(home[k]).length) G.openProblem(home[k], TYPES[(d + k.length) % TYPES.length], 'test'); };
        const run = (n, each) => { for (let i = 0; i < n; i++) { rot(G.S.day); G.deliver(true); if (each && each(G.S.day) === false) break; G.nextDay(); } };
        // A. the long neglect, nobody answering anything
        const left = {}; run(days, d => { for (const k of FIVE) if (left[k] == null && !G.S.hh['lg_' + k]) left[k] = d; });
        out.push(`A. ${days} days, houses rotting: problems at stage 3 now ${G.S.problems.filter(p => p.stage >= 3).length}`);
        const ph = first.phil; out.push(`Phil: until ${ph.until}, left day ${left.phil ?? 'never'}`); if (left.phil == null || left.phil < ph.until || left.phil > ph.until + 1) bad.push('Phil did not leave on time');
        for (const k of FIVE.slice(1)) if (left[k] != null) bad.push(k + ' moved out on day ' + left[k]);
        const B = G.S.hh.lg_baileys; out.push(`Baileys: lease until ${B && B.until} (first ${first.baileys.until}), rent ${B && B.rent} (was ${first.baileys.rent})`);
        if (!B || B.until <= first.baileys.until || B.rent !== first.baileys.rent) bad.push('the Baileys were not renewed at the same rent with no answer');
        const dyn = Object.values(G.S.msgs.dyn).filter(m => G.realOf(m.from)), kindOf = m => (m.id.match(/^(?:dyn_([a-z0-9]+)_|(nudge)_)/) || []).slice(1).find(Boolean) || '?';
        const LIFE = ['welcome', 'warn1', 'warn2', 'stays', 'lease', 'nudge', 'notice'], count = {};
        for (const m of dyn) {
          const k = G.realOf(m.from), kind = kindOf(m); if (!LIFE.includes(kind)) continue; (count[k] = count[k] || {})[kind] = (count[k][kind] || 0) + 1;
          if (kind === 'notice') bad.push(k + ' gave notice');
          if (/_(dani|madi)$/.test(m.from)) bad.push(kind + ' from ' + m.from);
          if (k === 'baileys' && kind !== 'nudge' && m.from !== 'lg_baileys_dez') bad.push(`Baileys ${kind} from ${m.from}, not Dez`);
          for (const b of m.bubbles.concat((m.replies || []).flatMap(r => [r.label].concat(r.then || [])))) {
            if (typeof b !== 'string') { bad.push(`${k} ${kind} a bubble that isn't one line: ${JSON.stringify(b).slice(0, 80)}`); continue; }
            if (mine(k, b)) continue;
            if (gen.has(b) || [...gen].some(g => b.endsWith(' ' + g))) bad.push(`${k} ${kind} general line: ${b.slice(0, 70)}`);
            else bad.push(`${k} ${kind} not from their own life block: ${b.slice(0, 70)}`);
          }
        }
        const sameDay = {}; for (const m of dyn) { const kind = kindOf(m); if (!/^warn/.test(kind)) continue; const key = G.realOf(m.from) + kind + m.id.split('_').slice(-2, -1)[0]; if (sameDay[key]) bad.push('two warnings from one house: ' + key); sameDay[key] = 1; }
        out.push('their texts: ' + FIVE.map(k => k + ' ' + JSON.stringify(count[k] || {})).join(' '));
        if (!FIVE.slice(1).some(k => (count[k] || {}).warn1)) bad.push('no warnings at all in a rotting house (check the test)');
        const threads = FIVE.flatMap(k => Object.keys(G.S.msgs.threads).filter(w => G.realOf(w) === k).flatMap(w => G.S.msgs.threads[w].filter(x => x.s === 'them').map(x => x.t)));
        if (threads.some(t => /we're out when the lease/.test(t))) bad.push("Then we're out in a thread");
        // the other stand-in places: hangouts, the problem card's quote, late rent
        if (FIVE.some(k => SO.hangoutsFor(G.tenantsIn(home[k])[0] || 'lg_' + k).some(x => x.who === 'any'))) bad.push('a stand-in hangout for one of the five');
        { const hl = home.hannah, pr = G.S.problems.find(p => p.house === hl); if (pr) { ui.openHouse(hl); await new Promise(r => setTimeout(r, 300)); if (document.getElementById('housePanel').textContent.includes(G.D.game.problems[pr.type].quote)) bad.push('problem quote shown at Hannah\'s'); ui.setScreen('map'); } }
        if (G.S.news.concat(G.S.newsOld || []).some(n => /apparently/.test(n.text || '') && FIVE.some(k => (n.text || '').startsWith((G.cast(G.tenantsIn(home[k])[0] || '') || {}).name || '##')))) bad.push('late-rent quote for one of the five');
        // B. Phil's "Can't you just do it?": the worst thing at his place is done that night, free, once per warning
        G.loadGame(JSON.parse(JSON.stringify(start))); let w2 = null;
        run(28, () => { w2 = Object.values(G.S.msgs.dyn).find(m => m.from === 'lg_phil' && /^dyn_warn2_/.test(m.id)); return !w2; });
        if (!w2) out.push('B. Phil never got to a second warning in 28 days (not tested)');
        else { const r = w2.replies.find(x => x.label === "Can't you just do it?"), cash = G.S.cash, worst = G.problemsAt(home.phil).filter(p => !p.fixAt).sort((a, b) => b.stage - a.stage)[0];
          G.applyEffects(r.effects, w2); const n1 = G.problemsAt(home.phil).filter(p => p.fixAt && p.crew === 'Phil').length; G.applyEffects(r.effects, w2); const n2 = G.problemsAt(home.phil).filter(p => p.fixAt && p.crew === 'Phil').length;
          G.nextDay(); const gone = !G.S.problems.includes(worst), news = G.S.news.concat(G.S.newsOld || []).find(n => /^Phil fixed/.test(n.text || ''));
          out.push(`B. Phil does it: worst ${worst && worst.type} stage ${worst && worst.stage}, booked ${n1}, again ${n2}, gone next day ${gone}, cash ${cash === G.S.cash ? 'same' : cash + '->' + G.S.cash}, news "${news ? news.text : '-'}"`);
          if (n1 !== 1 || n2 !== 1 || !gone || cash !== G.S.cash) bad.push("Phil's do-it is wrong"); }
        // E. a warning, then the house put right: "stays" goes out, once
        { G.loadGame(JSON.parse(JSON.stringify(start))); let w1 = null;
          run(60, () => { w1 = Object.values(G.S.msgs.dyn).find(m => m.from === 'lg_hannah' && /^dyn_warn1_/.test(m.id)); return !w1; });
          if (!w1) bad.push('E. no warning from Hannah in 60 days');
          else { for (const p of G.problemsAt(home.hannah).slice()) G.fix(p, 'pro', { paid: true });
            const rotOff = home.hannah; home.hannah = null; run(4); home.hannah = rotOff;
            const st = Object.values(G.S.msgs.dyn).filter(m => m.from === 'lg_hannah' && /^dyn_stays_/.test(m.id));
            out.push(`E. Hannah warned day ${w1.id.split('_').slice(-2, -1)[0]}, house fixed, "stays" texts: ${st.length}${st[0] ? ' (' + st[0].bubbles[0].slice(0, 60) + ')' : ''}`); if (st.length !== 1) bad.push('stays after fixing: ' + st.length); } }
        // C. the Baileys' lease answered "+10%": always yes, nothing about moving out. D. "Time to move on": they go
        for (const pickIt of ['raise', 'end']) {
          G.loadGame(JSON.parse(JSON.stringify(start))); let lt = null;
          run(first.baileys.until, () => { lt = Object.values(G.S.msgs.dyn).find(m => /^dyn_lease_lg_baileys/.test(m.id)); return !lt; });
          if (!lt) { bad.push('no lease text from the Baileys'); continue; }
          const r = lt.replies.find(x => x.lease === pickIt); G.applyEffects(r.effects, lt); const rent = G.S.hh.lg_baileys.rent;
          run(first.baileys.until + 2 - G.S.day); const there = !!G.S.hh.lg_baileys, th = (G.S.msgs.threads[lt.from] || []).map(x => x.t).join(' ');
          out.push(`${pickIt === 'raise' ? 'C' : 'D'}. lease text from ${lt.from} day ${lt.id.split('_').slice(-2, -1)[0]}, answered ${pickIt}: rent ${first.baileys.rent}->${rent}, still there day ${G.S.day}: ${there}`);
          if (pickIt === 'raise' && (!there || rent <= first.baileys.rent || /we're out/.test(th))) bad.push('the Baileys did not take the raise and stay');
          if (pickIt === 'end' && there) bad.push('the Baileys did not leave after Time to move on');
        }
      } catch (e) { bad.push('ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 4).join(' / ')); }
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `REALFIVE ${bad.length ? 'FAIL' : 'PASS'}: ${out.join('\n')}${bad.length ? '\n' + [...new Set(bad)].slice(0, 30).join('\n') : ''}\n`; window.__freeze = true;
    }
    if (name === 'longday') {
      const runs = +(params.get('runs') || 6), days = +(params.get('days') || 120), out = [], bad = [], LONG = F.LONG_STAY;
      if (params.get('share')) F.PM.PM.parts.dials.long_legends_share = +params.get('share');
      const share = F.PM.dial('long_legends_share', 0.5), start = JSON.parse(JSON.stringify(G.S)), arrive = {}, maxOver = { n: 0 };
      for (let r = 0; r < runs; r++) {
        G.loadGame(JSON.parse(JSON.stringify(start))); G.S.seed = 2000 + r * 7919; const got = {}, houses = [];
        for (let i = 0; i < days; i++) {
          const S = G.S, d = S.day;
          for (let step = 0; step < 5; step++) {
            G.passTime(120); G.collectAll(); for (const id of S.owned) if (G.bearOn(id)) { G.bearOff(id); G.collectAt(id); }
            if (step === 1) for (const p of S.problems.filter(p => G.owned(p.house) && !p.fixAt).slice()) G.fix(p, S.cash > 500 ? 'pro' : 'cheap');
            if (step === 3) {
              const forSale = Object.keys(S.sale).filter(id => !G.owned(id)).sort((a, b) => G.priceOf(a) - G.priceOf(b));
              for (const id of forSale) if (S.cash >= G.priceOf(id) + 400 && S.owned.length < 12) { G.buy(id); break; }   // one house at a time
              for (const id of S.owned) if (NC.isEmpty(id) && !(S.listed || {})[id]) NC.list(id, 'fair');
              for (const id of Object.keys(S.listed || {})) { const apps = NC.appsFor(id); const lg = apps.find(a => LONG.includes((NC.hhDef(a.hh) || {}).legend));
                const a = lg || apps[0]; if (a && a.day < d) NC.pick(a.id); }
            }
            if (S.energy > 0) G.spendEnergy(Math.min(S.energy, 2));
          }
          const hs = G.S.owned.filter(id => G.lot(id).kind !== 'shop').length;
          for (const k of ['phil'].concat(LONG)) if (got[k] == null && G.S.hh['lg_' + k]) {
            got[k] = G.S.day; const others = LONG.filter(x => x !== k && G.S.hh['lg_' + x]).length;
            // the cap only holds back the three friends: one may move in only while the others fill less than the share
            if (['hannah', 'alexis', 'pablo'].includes(k) && others >= Math.ceil(hs * share) + (G.S.hh.lg_baileys ? 1 : 0)) { /* the Baileys may put it one over */ maxOver.n++; if (maxOver.n < 4) bad.push(`run ${r} day ${G.S.day}: ${k} moved in with ${others} long-stay households in ${hs} houses`); }
          }
          { const living = LONG.filter(x => G.S.hh['lg_' + x]).length; if (living > Math.ceil(hs * share) + (G.S.hh.lg_baileys ? 1 : 0)) { maxOver.n++; if (maxOver.n < 4) bad.push(`run ${r} day ${G.S.day}: ${living} long-stay households in ${hs} houses`); } }
          if (i % 30 === 29) houses.push(hs);
          G.nextDay();
        }
        for (const k of ['phil'].concat(LONG)) (arrive[k] = arrive[k] || []).push(got[k] ?? '-');
        out.push(`run ${r}: houses by day 30/60/90/120 ${houses.join('/')} | ` + ['phil'].concat(LONG).map(k => k + ' ' + (got[k] ?? '-')).join(', '));
      }
      out.push('share ' + share + ' | arrival days: ' + ['phil'].concat(LONG).map(k => k + ' [' + arrive[k].join(',') + ']').join(' '));
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `LONGDAY ${bad.length ? 'FAIL' : 'DONE'}: ${out.join('\n')}${bad.length ? '\n' + bad.join('\n') : ''}\n`; window.__freeze = true;
    }
    if (name === 'baileysday') {
      const HVm = await import('./houseview.js'), runs = +(params.get('runs') || 4), days = +(params.get('days') || 40), out = [], bad = [];
      const start = JSON.parse(JSON.stringify(G.S));
      for (let r = 0; r < runs; r++) {
        G.loadGame(JSON.parse(JSON.stringify(start))); G.S.seed = 1000 + r * 7919; let applied = null, moved = null, where = null, asked = 0;
        for (let i = 0; i < days && !moved; i++) {
          const S = G.S, d = S.day;
          for (let step = 0; step < 5; step++) {
            G.passTime(120); G.collectAll();
            if (step === 1) for (const p of S.problems.filter(p => G.owned(p.house) && !p.fixAt).slice()) { const q = G.fix(p, S.cash > 500 ? 'pro' : 'cheap'); }
            if (step === 3) {
              const forSale = Object.keys(S.sale).filter(id => !G.owned(id)).sort((a, b) => G.priceOf(a) - G.priceOf(b));
              for (const id of forSale) if (S.cash >= G.priceOf(id) + 400 && S.owned.length < 12) G.buy(id);
              for (const id of S.owned) if (NC.isEmpty(id) && !(S.listed || {})[id]) NC.list(id, 'fair');
              for (const id of Object.keys(S.listed || {})) { const apps = NC.appsFor(id); const lg = apps.find(a => (NC.hhDef(a.hh) || {}).legend === 'baileys');
                if (lg && applied == null) { applied = d; where = id; }
                const a = lg || apps[0]; if (a && a.day < d) { if (lg && a === lg) { asked++; if (!HVm.legendFits(id, 'baileys')) bad.push(`run ${r}: the Baileys moved into ${id}, which doesn't fit them`); } NC.pick(a.id); } }
            }
            if (S.energy > 0) G.spendEnergy(Math.min(S.energy, 2));
          }
          if (G.S.hh && G.S.hh.lg_baileys) moved = G.S.day;
          G.nextDay();
        }
        const fit = G.S.owned.filter(id => HVm.legendFits(id, 'baileys'));
        out.push(`run ${r}: applied day ${applied ?? '-'}${where ? ' for ' + where : ''}, moved in day ${moved ?? '-'}, houses owned ${G.S.owned.length} (${fit.length} fit them: ${fit.join(',') || 'none'})`);
      }
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `BAILEYSDAY ${bad.length ? 'FAIL' : 'DONE'}: ${out.join('\n')}${bad.length ? '\n' + bad.join('\n') : ''}\n`; window.__freeze = true;
    }
    if (name === 'protected') {
      const out = [], bad = [], P = F.PM.PM, fx = await getJSON('test/fixtures/protected_legends.json').catch(() => ({}));
      for (const k of ['phil', 'baileys', 'hannah', 'alexis', 'pablo']) if (!P.legends[k] && fx[k]) P.legends[k] = fx[k];
      let cur = null, drawn = 0, crude = 0, sheetPeople = 0, kidsChecked = '', held = 0;
      window.__meSpy = (strip, fi) => { if (!cur) return; drawn++; const k = strip._kinds ? strip._kinds[fi] : 'unknown'; if (!strip._kinds || /^(bare|shower)$/.test(k)) bad.push(`${cur} drew ${k} frame ${fi}`); if (strip._crude) crude++; };
      const dm = house.drawPerson.bind(house); house.drawPerson = (ctx, p) => { cur = p && !p.me && F.dressed(p.id) ? p.id : null; try { return dm(ctx, p); } finally { cur = null; } };
      // every place a person gets drawn: every drawImage on every canvas while a phase runs. Doll strips and single doll frames
      // say what they show (_kinds/_kind); sprite sheets are looked up by their frame rectangle after each phase.
      let phase = null; const where = {}, imgs = [], NAKED = /(shower|bath|toilet|wet|towel|bare|naked|nude)/i, NOBED = /^(phil|bailey_dani|bailey_madi)\w*_(sleep|bed)/i;
      const di = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (src, ...a) {
        if (phase) {
          const sx = a.length >= 8 ? a[0] : 0, sy = a.length >= 8 ? a[1] : 0, k = src && (src._kinds ? src._kinds[Math.floor(sx / 24)] : src._kind);
          if (k) { where[phase] = (where[phase] || 0) + 1; if (/^(bare|shower)$/.test(k)) bad.push(`${phase}: ${cur || 'someone'} drawn ${k}`); if (k === 'sleep' && (phase === 'map' || (cur && F.noBed(cur)))) bad.push(`${phase}: ${cur} drawn asleep`); }
          else if (src instanceof HTMLImageElement && a.length >= 8) imgs.push([phase, cur, src.src, sx, sy]);
        }
        return di.call(this, src, ...a);
      };
      const sheets = {};
      const checkImgs = async () => {
        for (const [ph, who, src, sx, sy] of imgs.splice(0)) {
          if (!(src in sheets)) sheets[src] = await fetch(src.replace(/\.png(\?.*)?$/, '.json')).then(r => (r.ok ? r.json() : null)).catch(() => null);
          const fr = sheets[src] && sheets[src].frames; if (!fr) continue;
          // the frame the source rectangle starts in (a face is a crop from inside a frame)
          const inside = (x, y, w, h) => sx >= x && sy >= y && sx < x + w && sy < y + h;
          const name = Object.keys(fr).find(n => { const r = fr[n]; return Array.isArray(r) ? inside(r[0], r[1], r[2], r[3]) : r && inside(r.x, r.y, r.w, r.h); }); if (!name) continue;
          where[ph] = (where[ph] || 0) + 1;
          if (NAKED.test(name) && (ph !== 'house' || who)) bad.push(`${ph}: ${who || 'someone'} drawn from ${src.split('/').pop()} frame ${name}`);
          if (NOBED.test(name)) bad.push(`${ph}: ${name} drawn`);
        }
      };
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const cx = cv.getContext('2d');
      const ANIMS = ME.animNames(), UNDRESSED = /^(bare|shower)$/;
      const emptyLots = () => G.D.map.lots.filter(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length && G.D.floorplans && (G.D.floorplans.plans[l.id] || (G.D.floorplans.types || {})[l.type]));
      const run = async (label, oldSave, modesty) => {
        G.newGame();
        if (oldSave) { const o = JSON.parse(JSON.stringify(G.S)); for (const k of ['folk', 'folkN', 'met', 'seenNamed', 'legends', 'heard', 'boughtN', 'home']) delete o[k]; o.settings = { music: true, modesty: false }; G.loadGame(o); }
        G.S.settings.nudity = G.S.settings.cussing = !modesty; G.S.cash = 999999; G.S.legends.seen.clem = 1;
        // Phil and the Baileys (never picked up), and the three old friends (picked up dressed, never undressed)
        const WHO = ['phil', 'baileys', 'hannah', 'alexis', 'pablo'].filter(k => F.PM.PM.legends[k]); if (WHO.length < 5) bad.push(`${label}: only ${WHO.join(',')} in legends.json`);
        const lots = emptyLots().slice(0, WHO.length), placed = [];
        for (const [i, k] of WHO.entries()) {
          const lot = lots[i]; if (!lot) { bad.push(`${label}: no empty house for ${k}`); continue; } if (G.S.sale[lot.id] == null) G.S.sale[lot.id] = 1; G.buy(lot.id);
          const h = F.PM.legendHousehold(k, G.S.day); if (!h) { bad.push(label + ': no household for ' + k); continue; }
          F.join(h); F.keep(h); NC.settleIn(h, lot.id); placed.push([h, lot.id]);
        }
        // through the save and back, so they come from their saved record like a real load
        G.loadGame(JSON.parse(JSON.stringify(G.S))); G.S.settings.nudity = G.S.settings.cussing = !modesty;
        let ppl = 0;
        for (const [h, lotId] of placed) {
          ui.openHouse(lotId); phase = 'house'; await wait(250);
          // ?break=1 turns both guards off, to prove the test catches it (it must FAIL then)
          if (params.get('break')) { house.meAnim = (p) => house._meAnim0(p); house.personAnim = (p) => house._personAnim0(p); house.prot = () => false; house.cleanP = () => false; house.clean = () => false; house.drawMe = house._drawMe0; house.lift = house._lift0; for (const q of h.people) { const L = house.lookOf(q.id); if (L) delete L.dressed; } }
          for (const id of h.people.map(p => p.id)) {
            const p = house.people.find(q => q.id === id); if (!p) { bad.push(`${label}: ${id} not in the house`); continue; } ppl++;
            const friend = !!(h.friend || /^lg_(hannah|alexis|pablo)/.test(id));
            if (!F.dressed(id)) bad.push(`${label}: ${id} not always-dressed`);
            if (friend ? F.isProtected(id) : !F.isProtected(id)) bad.push(`${label}: ${id} ${friend ? 'is a friend but marked protected (they can be picked up)' : 'not protected'}`);
            const td = G.tdef(id); if ((td.routine || []).some(u => /^(shower|toilet|bath)/.test(u) || (F.noBed(id) && /^bed/.test(u)))) bad.push(`${label}: ${id} routine has ${td.routine.join(',')}`);
            // 1. every routine hour: where they go, then live it and draw it
            const clk = house.clock; for (let hr = 0; hr < 24; hr += 0.5) { house.clock = () => hr; const u = house.routineSpot(id); if (/^(shower|toilet|bath)/.test(u) || (F.noBed(id) && /^bed/.test(u))) bad.push(`${label}: ${id} sent to ${u} at ${hr}`); house.update(0.25); house.draw(); house.drawPerson(cx, p); }
            house.clock = clk;
            // 2. every animation, forced underneath the guard, in every state, wet or not
            const inner = house._meAnim0;
            for (const a of ANIMS) for (const t of [0, 0.3, 0.7, 1.2, 2.5]) for (const st of ['act', 'held', 'walk', 'fall']) {
              house._meAnim0 = () => [a, t]; p.state = st; p.wet = 1; house.drawPerson(cx, p);
              const [anim, tt] = house.meAnim(p), [fi] = ME.meFrame(anim, tt); if (UNDRESSED.test(ME.frameKind(fi))) bad.push(`${label}: id guard let ${a} through as ${anim}`);
            }
            house._meAnim0 = inner; p.state = 'act'; p.wet = 0;
            // 2b. drawn from a sprite sheet (Mabel's legends.png): force every undressed, wet, bathroom or bed anim in either sheet underneath the guard
            if (house.sprId && hasAnim(house.sprId(p) + '_idle')) {
              sheetPeople++;
              const inner2 = house._personAnim0, all = [SP.people, SP.legends].filter(Boolean).flatMap(sh => Object.keys(sh.anims || {}));
              const risky = all.filter(a => NAKED.test(a) || /_(sleep|bed)/.test(a) || /_(held|land)/.test(a)).concat(all.filter(a => a.startsWith(house.sprId(p) + '_')));
              for (const a of risky) for (const t of [0, 0.4, 1.1]) for (const st of ['act', 'held', 'walk']) {
                house._personAnim0 = () => [a, t]; p.state = st; p.wet = 1; house.drawPerson(cx, p);
                const [anim] = house.personAnim(p);
                if (NAKED.test(anim) || (F.noBed(id) && /_(sleep|bed)/.test(anim))) bad.push(`${label}: sheet guard let ${a} through as ${anim}`);
              }
              house._personAnim0 = inner2; p.state = 'act'; p.wet = 0;
            }
            // 3. put at the shower and toilet spots anyway
            for (const s of house.spots.filter(s => /shower|toilet|bath/.test(s.use))) { p.spot = s.id; p.state = 'act'; house.drawPerson(cx, p); house.draw(); }
            p.spot = null;
            // 4. the look on its own: every frame of a dressed bake is a dressed one, crude or not
            const lk = Object.assign({}, house.lookOf(id)); if (!lk.dressed) bad.push(`${label}: ${id} look not marked dressed`);
            for (const c of [true, false]) { const b = ME.bake(Object.assign({}, lk, { dressed: true }), c); if (b._kinds.some(k => UNDRESSED.test(k))) bad.push(`${label}: dressed bake has an undressed frame`); }
            // 5. Phil and the Baileys: never picked up. The friends: picked up dressed, held and put down, never drawn undressed
            house.held = null; house.lift(p, p.x, p.y);
            if (!friend) { if (house.held === p || p.state === 'held') { bad.push(`${label}: ${id} was picked up`); house.held = null; p.state = 'act'; } }
            else {
              if (house.held !== p) bad.push(`${label}: friend ${id} couldn't be picked up`);
              p.wet = 1; for (let i = 0; i < 30; i++) { house.update(1 / 30); house.draw(); house.drawPerson(cx, p); const [an] = house.personAnim(p), [ma] = house.meAnim(p); if (NAKED.test(an) || /^(wet_|shower|toilet|bath)/.test(String(ma))) bad.push(`${label}: held ${id} drawn as ${an}/${ma}`); }
              if (house.held === p) house.drop(p, p.x, p.y); held++;
            }
            for (let i = 0; i < 40; i++) { house.update(1 / 30); house.draw(); }     // the "no" they do instead of being picked up
          }
        }
        phase = null; await checkImgs();
        // what they say: held, picked-up, spam and through-the-wall lines all pass Patty's cleanLine
        let said = 0; const sayOk = (where, t) => { said++; if (!F.lineOk(t)) bad.push(`${label}: ${where} line not clean: ${t}`); };
        for (const [h] of placed) for (const q of h.people) { for (let i = 0; i < 20; i++) sayOk('held', G.heldLine(q.id)); const r = G.pickReaction(q.id, 'any', 'outside'); for (const t of (r && r.lines) || []) sayOk('pickup', t); }
        const wallWho = SPK.SP.talks.filter(x => x.where === 'wall').flatMap(x => x.who);
        for (let i = 0; i < 20; i++) { const tk = SPK.talk('wall', wallWho, { clean: F.lineOk }); for (const [, t] of (tk && tk.lines) || []) sayOk('wall', t); }
        for (const [h, lotId] of placed) if (!F.cleanLot(lotId)) bad.push(`${label}: ${h.id}'s house isn't a clean house`);
        // nobody protected, and nobody in a house with kids, can ever say a shower line
        for (const [h] of placed) for (const q of h.people) for (let i = 0; i < 10; i++) { if (G.showerLine(q.id) != null || G.showerBackLine(q.id) != null) { bad.push(`${label}: ${q.id} has a shower line`); break; } said++; }
        { const kh = (F.PM.PM.named || []).find(x => F.PM.isCleanHouse && F.PM.isCleanHouse(x.id) && !F.isProtected(x.id)); const k = kh && F.PM.namedHousehold(kh.id);
          if (!k) bad.push(`${label}: no kids house to check`); else { const kl = G.D.map.lots.find(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length); if (G.S.sale[kl.id] == null) G.S.sale[kl.id] = 1; G.buy(kl.id); F.join(k); F.keep(k); NC.settleIn(k, kl.id);
            for (const q of k.people) { if (G.showerLine(q.id) != null || G.showerBackLine(q.id) != null) bad.push(`${label}: ${q.id} in kids house ${kh.id} has a shower line`); said++; } kidsChecked = kh.id; } }
        { const any = Object.keys(G.S.tenants).find(t => !F.isClean(t) && !F.cleanLot(G.S.tenants[t].house) && G.S.tenants[t].house); const sl = []; for (let i = 0; i < 12; i++) sl.push(G.showerLine(any));
          if (!sl.some(Boolean)) bad.push(`${label}: ${any} (not protected) got no shower line`); if (modesty && sl.some(l => G.CUSS.test(BLUR.bleeped(l || '')))) bad.push(`${label}: Cussing off but ${any} said ${sl.find(l => G.CUSS.test(BLUR.bleeped(l || '')))}`);
          if (modesty) { let n = 0; for (const t of Object.keys(G.S.tenants).filter(x => G.S.tenants[x].house)) for (let i = 0; i < 6; i++) for (const l of [SPK.mutter(t, 'any'), SPK.poke(t), G.heldLine(t), G.showerBackLine(t), JSON.stringify(SPK.chatFor(t) || '')]) { n++; if (l && G.CUSS.test(BLUR.bleeped(l))) bad.push(`${label}: Cussing off but ${t} said ${String(l).slice(0, 60)}`); } said += n; }
          if (!label.includes('old')) out.push(`${label.split(',')[1]} shower lines for ${any}: ${[...new Set(sl)].slice(0, 3).join(' / ')}`); }
        out.push(`${label.split(',')[0]} lines checked ${said}`);
        // the map and the street: they stand at their front step, and walk the street as passers-by
        ui.setScreen('map'); map.syncNewcomers();
        const ids = placed.flatMap(([h]) => h.people.map(p => p.id)), keepW = map.walkers;
        map.walkers = keepW.filter(w => ids.includes(w.who)); if (map.walkers.length < ids.length) bad.push(`${label}: only ${map.walkers.length} of ${ids.length} on the map`);
        for (const id of ids) { const w = map.walkers.find(q => q.who === id) || {}; const tw = map.tempWalker(id, w.x || 300, (w.y || 300) + 12, false); tw.talk = true; tw.talkUntil = 1e9; }
        phase = 'map';
        for (const z of [0.9, 1.6, 3.2]) { map.v.z = z; for (let i = 0; i < 30; i++) { map.update(1 / 30); map.draw(); } }
        phase = null; map.walkers = keepW; await checkImgs();
        // the phone: portraits, blinking ones, the house card, a text thread
        phase = 'phone';
        for (const id of ids) { ui.portrait(id, 56); ui.portraitBlink(id, 56); ui.face(id, 56, 52); }
        ui.openHouse(placed[0][1]); ui.renderHousePanel(); ui.tab('estate'); ui.tab('messages'); ui.openThread(ids[0]); await wait(200);
        phase = null; await checkImgs(); ui.setScreen('map');
        out.push(`${label}: ${ppl} people`);
      };
      for (const old of [false, true]) for (const mod of [false, true]) try { await run(`${old ? 'old save' : 'new game'}, both switches ${mod ? 'off' : 'on'}`, old, mod); } catch (e) { bad.push('ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 3).join(' / ')); }
      // the diner: its people come from its own sheet; nobody undressed, and none of the family behind the counter
      try { G.S.energy = 10; ui.tapLot(G.lot('shop_diner')); await wait(800); phase = 'diner'; const y = document.getElementById('mYes'); if (y) y.click(); await wait(3000); phase = null; await checkImgs(); } catch (e) { bad.push('diner ERROR ' + e.message); }
      out.push(`stopgap draws ${window.__shimDrew || 0}${house.drawDoll ? ' (off: houseview draws them)' : ''}`);
      out.push('checked draws: ' + Object.entries(where).map(([k, v]) => `${k} ${v}`).join(', '));
      for (const ph of ['house', 'map', 'phone']) if (!where[ph]) bad.push(`nothing seen drawn in ${ph}: the check didn't look`);
      CanvasRenderingContext2D.prototype.drawImage = di;
      window.__meSpy = null; house.drawPerson = dm;
      logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `PROTECTED ${bad.length ? 'FAIL' : 'PASS'}: ${out.join(' | ')} | kids house checked ${kidsChecked} | friends held ${held} | doll frames ${drawn}, people drawn from a sheet ${sheetPeople}, undressed 0 allowed, found ${bad.length}, crude strips ${crude}\n` + bad.slice(0, 12).join('\n') + '\n';
      window.__freeze = true;
    }
    // ---- Part 2: endless people. An applicant card from the maker, a legend card (gold edge, own sound), Clem in a bought house, maker speed
    if (name === 'maker' || name === 'legendcard' || name === 'clem' || name === 'makerspeed' || name === 'namedtalk' || name === 'repeat') {
      const out = []; G.S.cash = 99999;
      const lots = G.D.map.lots.filter(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length && (l.beds || 1) >= 1);
      if (name === 'makerspeed') {
        const P = F.PM; let t0 = performance.now(), n = 0; for (let i = 0; i < 200; i++) { if (P.makeHousehold(P.nextSeed(7, i), { beds: 2 })) n++; } const make = (performance.now() - t0) / n;
        t0 = performance.now(); for (let i = 0; i < 200; i++) { const h = P.makeHousehold(P.nextSeed(9, i), {}); P.rebuild(P.keep(h)); } const rb = (performance.now() - t0) / 200;
        t0 = performance.now(); for (let i = 0; i < 200; i++) { const h = P.makeHousehold(P.nextSeed(11, i), {}); for (const p of h.people) P.speechFor(p, { heard: {} }); } const sp = (performance.now() - t0) / 200 - make;
        t0 = performance.now(); await F.load(); const ld = performance.now() - t0;
        out.push(`make ${make.toFixed(2)} ms, save+rebuild ${rb.toFixed(2)} ms, lines ${sp.toFixed(2)} ms per household; load ${ld.toFixed(0)} ms (PC; a mid phone is about 4 to 6 times slower)`);
      }
      // ---- 60 days of talk: how often a line is one you've heard before (Patty's repeat test: 96 lines a day, 8 houses)
      if (name === 'repeat') {
        const say = t => { logEl.classList.remove('hidden'); logEl.style.background = 'rgba(0,80,0,.85)'; logEl.textContent += t + '\n'; };
        try {
          G.S.cash = 9999999; const P = F.PM; let n = 0;
          if (params.get('old')) window.__oldSpeech = true;
          const lots = G.D.map.lots.filter(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length);
          for (let i = 0; i < 80 && n < 8; i++) { const l = lots[i]; if (!l) break; const h = P.makeHousehold(P.nextSeed(31, i), { beds: l.beds || 1 }); if (!h) continue; if (G.S.sale[l.id] == null) G.S.sale[l.id] = 1; G.buy(l.id); F.join(h); F.keep(h); NC.settleIn(h, l.id); n++; }
          const SIX = ['dot', 'gerald', 'grandma', 'roni', 'lonnie', 'feather'], cnt = { made: [0, 0], six: [0, 0] };
          const heard = new Set();   // the test's own memory, so a line the game forgot still counts as a repeat
          window.__said = (who, k) => { const w = String(who).replace(/^held:/, ''); const c = SIX.includes(w) ? 'six' : F.isMade(w) ? 'made' : null; if (!c) return; cnt[c][0]++; if (heard.has(k)) cnt[c][1]++; heard.add(k); };
          const ppl = Object.keys(G.S.tenants).filter(t => G.S.tenants[t].house), byHouse = {}; for (const t of ppl) (byHouse[G.S.tenants[t].house] = byHouse[G.S.tenants[t].house] || []).push(t);
          let quiet = 0, lines = 0;
          for (let d = 0; d < 60; d++) {
            for (let i = 0; i < 96; i++) {
              const who = ppl[Math.floor(Math.random() * ppl.length)], r = Math.random(); let got;
              if (r < 0.35) got = SPK.mutter(who, 'any'); else if (r < 0.6) got = SPK.chatFor(who); else if (r < 0.75) got = SPK.poke(who); else if (r < 0.88) got = G.heldLine(who); else got = SPK.talk('home', byHouse[G.S.tenants[who].house] || [who]);
              lines++; if (!got) quiet++;
            }
            G.S.day++;
          }
          window.__said = null; window.__oldSpeech = false;
          const pc = c => (cnt[c][0] ? (100 * cnt[c][1] / cnt[c][0]).toFixed(1) + '% of ' + cnt[c][0] : 'none');
          say(`repeat: houses ${n}, people ${ppl.length}, ${lines} tries, quiet ${quiet} | repeats: random people ${pc('made')}, main six ${pc('six')} | memory ${Object.keys(G.S.said.k).length} lines | save ${JSON.stringify(G.S).length} chars (said part ${JSON.stringify(G.S.said).length})`);
        } catch (e) { say('ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 3).join(' / ')); }
      }
      // ---- a named two-person house: the maker's ids match talks_named.json, and their home talk plays
      if (name === 'namedtalk') {
        const say = t => { logEl.classList.remove('hidden'); logEl.style.background = 'rgba(0,80,0,.85)'; logEl.textContent += t + '\n'; };
        try {
        G.S.cash = 999999; const hid = params.get('hh') || 'okafor', h = F.PM.namedHousehold(hid);
        const lot = G.D.map.lots.find(l => l.kind !== 'shop' && G.S.sale[l.id] != null && !G.tenantsIn(l.id).length && (l.beds || 1) >= (h ? h.people.length : 1));
        G.buy(lot.id); F.join(h); F.keep(h); NC.settleIn(h, lot.id);
        const ids = h.people.map(p => p.id), tk = SPK.talk('home', ids), mine = SPK.SP.talks.filter(t => t.where === 'home' && t.who.every(w => ids.includes(w)));
        say(`named ${hid}: ids ${ids.join(',')} | in town ${ids.every(i => G.S.tenants[i]) } | home talks for them ${mine.length} | picked ${tk ? tk.id + ': ' + tk.lines.map(l => G.senderName(l[0]) + ': ' + l[1]).join(' / ') : 'none'}`);
        const st = SPK.SP.talks.filter(t => t.where === 'street' && t.who.some(w => ids.includes(w))); say(`street talks with them: ${st.length}`);
        } catch (e) { say('ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 3).join(' / ')); }
      }
      if (name === 'maker') {
        const l = lots[0]; G.buy(l.id); NC.list(l.id, 'fair');
        for (let i = 0; i < 12; i++) { G.S.day++; NC.morning([]); }
        const apps = NC.appsFor(l.id), kinds = apps.map(a => { const h = NC.hhDef(a.hh); return h.legend ? 'legend' : h.named ? 'named' : h.made ? 'new' : 'old'; });
        out.push(`apps ${apps.length}: ${kinds.join(' ')} | folk ${Object.keys(G.S.folk).length}`);
        const a = apps.find(a => NC.hhDef(a.hh).made && !NC.hhDef(a.hh).legend) || apps[0]; ui.openHouse(l.id); await wait(300); ui.openApplicant(a.id); await wait(500);
        out.push('card for ' + G.names(NC.hhDef(a.hh).people.map(p => p.id)));
      }
      if (name === 'legendcard') {
        const P = F.PM.PM, fx = await getJSON('test/fixtures/protected_legends.json').catch(() => ({}));
        for (const k of ['phil', 'baileys', 'hannah', 'alexis', 'pablo']) if (!P.legends[k] && fx[k]) P.legends[k] = fx[k];
        const which = params.get('who') || Object.keys(P.legends).find(k => k !== 'clem') || 'phil';
        const l = lots.find(x => (x.beds || 1) >= 2) || lots[0]; G.buy(l.id); NC.list(l.id, 'fair');
        const h = F.PM.legendHousehold(which, G.S.day); F.join(h); F.keep(h);
        G.S.apps.push({ id: 'aLG', hh: h.id, lot: l.id, day: G.S.day, until: G.S.day + 3, rent: NC.asking(l.id, 'fair'), rentLevel: 'fair' });
        window.__sfxlog = []; ui.openHouse(l.id); await wait(300); ui.openApplicant('aLG'); await wait(600);
        out.push(`legend ${which}: gold ${!!document.querySelector('.modal.legend')} sound ${window.__sfxlog.map(x => x[0]).join(',')} protected ${F.isProtected(h.id)}`);
      }
      if (name === 'clem') {
        const P = F.PM.PM;
        if (!P.legends.clem) { const m = await getJSON('test/fixtures/clem.json').catch(() => null); if (m) P.legends.clem = m; }
        let got = null, n = 0; for (const l of lots.slice(0, 8)) { if (got) break; G.buy(l.id); n++; got = NC.hhDef('lg_clem') && G.S.hh.lg_clem ? l.id : null; }
        out.push(`clem ${got ? 'in ' + got + ' after ' + n + ' buys (bought counter ' + G.S.boughtN + ')' : 'not found after ' + n + ' buys'} until ${got ? G.S.hh.lg_clem.until : '-'}`);
        if (got) { G.loadGame(JSON.parse(JSON.stringify(G.S))); out.push(`after reload: ${!!G.S.hh.lg_clem && G.tenantsIn(got).length} in the house`); ui.openHouse(got); await wait(400); }
      }
      logEl.classList.remove('hidden'); logEl.style.background = 'rgba(0,80,0,.85)'; logEl.textContent += out.join('\n') + '\n'; window.__freeze = true;
    }
    // ---- Part 2: a legend's story, day by day: move in, answer every text with the first reply, then move out
    if (name === 'legendstory') try {
      const out = [], errs = [], P = F.PM.PM; G.S.cash = 99999;
      if (!P.legends.clem) { const m = await getJSON('test/fixtures/clem.json').catch(() => null); if (m) P.legends.clem = m; }
      const which = params.get('who') || 'oldmoney', Lg = P.legends[which];
      const lot = G.D.map.lots.find(l => l.kind !== 'shop' && G.S.sale[l.id] != null && !G.tenantsIn(l.id).length && (l.beds || 1) >= (Lg.beds || 1)) || G.D.map.lots.find(l => G.S.sale[l.id] != null);
      G.buy(lot.id); NC.list(lot.id, 'fair');
      const h = F.PM.legendHousehold(which, G.S.day); F.join(h); F.keep(h);
      G.S.apps.push({ id: 'aLS', hh: h.id, lot: lot.id, day: G.S.day, until: G.S.day + 3, rent: NC.asking(lot.id, 'fair'), rentLevel: 'fair' });
      NC.pick('aLS');
      let texts = 0, heads = 0, days = 0; const seen = new Set();
      for (let d = 0; d < +(params.get('days') || 120) && (G.S.hh[h.id] || days < 3); d++) {
        try { G.S.energy = 0; G.nextDay(); } catch (e) { errs.push('day ' + G.S.day + ': ' + e.message); break; }
        if (!G.S.hh[h.id]) days++;
        G.deliver(true);
        heads += (G.S.paperToday && G.S.paperToday.day === G.S.day) ? 0 : 0;
        G.paper();
        for (const w of Object.keys(G.S.msgs.pending)) for (const id of (G.S.msgs.pending[w] || []).slice()) if (/^lgs_/.test(id) && !seen.has(id)) { seen.add(id); texts++; try { G.reply(w, 0); } catch (e) { errs.push(id + ': ' + e.message); } }
      }
      const st = (G.S.lgSt || {})[which] || { done: [], skip: [] }, r = { out: (G.S.lgOut || {})[which], sent: Object.fromEntries(st.done.map(i => [i, 1]).concat(st.skip.map(i => [i, 'skip']))) }, sent = st.done.length, skip = st.skip.length;
      out.push(`${which}: ${Lg.story.length} steps, open ${st.open ? st.open.length : 0}, sent ${sent}, skipped ${skip}, never ${Lg.story.length - sent - skip} | texts answered ${texts} | headlines ${Object.keys(G.S.lgHeadSeen || {}).filter(k => k.startsWith(which + '|')).length} of ${(Lg.headlines || []).length}, left to print ${(G.S.lgHeads || []).length} | moved out day ${r.out || '-'} | day now ${G.S.day}`);
      out.push('never sent: ' + Lg.story.filter(s => !r.sent[s.id]).map(s => s.id + (s.when && Object.keys(s.when).length ? JSON.stringify(s.when) : '')).join(' ').slice(0, 400));
      if (errs.length) out.push('ERRORS ' + errs.slice(0, 5).join(' / '));
      logEl.classList.remove('hidden'); logEl.style.background = errs.length ? 'rgba(120,0,0,.9)' : 'rgba(0,80,0,.85)'; logEl.textContent += out.join('\n') + '\n'; window.__freeze = true;
    } catch (e) { logEl.classList.remove('hidden'); logEl.textContent += 'legendstory ERROR ' + e.message + ' ' + String(e.stack).split('\n').slice(0, 4).join(' / ') + '\n'; }
    if (name === 'far') { map.v.z = 0.35; map.v.clamp(); }
    if (name === 'night') { G.S.energy = 0; G.emit('energy'); }
    if (name === 'dusk') { G.S.energy = 2; G.emit('energy'); }
    // picture strips: ?at=<ms> freezes everything that long after the moment starts
    const AT = params.get('at') != null ? +params.get('at') : null;
    const strip = async ms => { if (AT == null) { await wait(ms); return; } await wait(AT); if (params.get('clk')) { logEl.classList.remove('hidden'); logEl.textContent += `now ${performance.now() | 0} tl ${document.timeline.currentTime | 0}\n` + document.getAnimations().slice(0, 6).map(a => `${a.constructor.name} ${a.animationName || ''} st ${a.startTime | 0} ct ${a.currentTime | 0} ${a.playState}`).join('\n'); } uk.freeze(); window.__freeze = true; };
    if (name === 'paper') { G.S.energy = 0; ui.nextDay(); await wait(1600); document.getElementById('sumGo').click(); await strip(1200); }
    if (name === 'nextday') { G.S.energy = 0; G.S.tally = { day: G.S.day, in: 590, out: 140, hearts: ui.heartSum() - 2, houses: G.S.owned.length - 1 }; ui.nextDay(); await strip(4200); }
    if (name === 'sold') { G.S.cash = 5000; ui.openHouse('elm_3'); await wait(500); const b = document.getElementById('hpBuy'); ptr(b, 'pointerdown', 40, 20); setTimeout(() => ptr(b, 'pointerup', 40, 20), 820); await strip(1800); }
    if (name === 'rentswipe') { for (const t in G.S.tenants) if (G.owned(G.S.tenants[t].house)) G.S.tenants[t].due = G.tdef(t).rent; ui.trayKey = null; ui.renderTop(); await wait(500); const env = document.querySelector('[data-env]'); (async () => { await wait(150); const r = env.getBoundingClientRect(); ptr(env, 'pointerdown', r.width / 2, r.height / 2); for (let i = 1; i <= 8; i++) { await wait(40); ptr(env, 'pointermove', r.width / 2 + i * 4, r.height / 2 - i * 12); } ptr(env, 'pointerup', r.width / 2 + 32, r.height / 2 - 96); })(); await strip(1800); }
    if (name === 'textin') { G.S.energy = 5; G.S.msgs.queue.push({ id: (G.D.week1.days[0].events.find(e => e.from !== 'grandma') || {}).id, at: 'morning', day: G.S.day }); for (const k in G.S.msgs.done) delete G.S.msgs.done[k]; G.deliver(); await strip(1800); }
    if (name === 'grandma') { ui.peek('grandma', 'Grandma texted!'); await strip(900); }
    if (name === 'levelup') { ui.levelUp(2); await strip(1200); }
    if (name === 'pull') { const bb = document.getElementById('bottombar'); const r = bb.getBoundingClientRect(); ptr(bb, 'pointerdown', r.width / 2, 20); for (let i = 1; i <= 8; i++) { ptr(bb, 'pointermove', r.width / 2, 20 - i * 16); await wait(30); } if (AT != null) { await strip(0); } else { ptr(bb, 'pointerup', r.width / 2, 20 - 128); await wait(900); } }
    if (name === 'hearts') { ui.openHouse('elm_5'); await wait(300); document.querySelector('[data-chat]').click(); await wait(300); const t = ui.chat.t; G.S.tenants[t].pts = Math.min(100, (G.S.tenants[t].pts || 0) + 20); document.querySelector('[data-reply="0"]').click(); await strip(1200); }
    if (name === 'house' || name === 'pickup' || name === 'held' || name === 'shower' || name === 'point') {
      ui.openHouse('elm_1'); await wait(400);
      const p = house.people.find(q => q.id === 'roni');
      const look = q => { house.v.cx = q.x + 30; house.v.cy = q.y - 40; house.v.clamp(); };
      if (name === 'house') { logEl.classList.remove('hidden'); logEl.style.background = 'rgba(0,80,0,.85)'; logEl.textContent += `open z ${house.v.z.toFixed(2)} fit ${house.fitZ.toFixed(2)} tenant css h ${(16 * house.v.z).toFixed(0)}px dbg-global ${!!window.__g}\n`; }
      if (name === 'shower') { house.place(p, 'shower'); look(p); p.state = 'act'; p.timer = 99; await wait(300); await drag(house, p, 'couch'); await wait(1100); }
      if (name === 'pickup' || name === 'held') { house.place(p, 'couch'); look(p); p.state = 'act'; p.timer = 99; await wait(300); await drag(house, p, 'fridge', { hold: name === 'held' }); await wait(name === 'held' ? 300 : 1800); }
      if (name === 'point') { G.openProblem('elm_1', 'dead_burner'); house.place(p, 'couch'); look(p); p.state = 'act'; p.timer = 99; await wait(200); await drag(house, p, 'stove'); await wait(1500); }
      window.__freeze = true;
      if (name === 'held') { const q = house.held || house.people[0]; logEl.classList.remove('hidden'); logEl.textContent += `held=${!!house.held} st=${q.state} xy=${q.x|0},${q.y|0} h=${q.hx|0},${q.hy|0} scr=${house.v.ws(q.x, q.y).map(n=>n|0)} cam=${house.v.cx|0},${house.v.cy|0} z=${house.v.z} hit=${q.hit}\n`; }
      if (params.get('dbg')) { const q = house.people[0]; logEl.textContent += `end state=${q.state} anim=${JSON.stringify(house.personAnim(q))} xy=${q.x|0},${q.y|0} hz=${q.hz} wet=${q.wet} bubble=${q.bubble && q.bubble.text} react=${JSON.stringify(q.lastReaction)}\n`; }
    }
    if (name === 'flipxp') {   // selling at a profit gives XP; at a loss, none
      const bad = [], SL = await import('./fix/sell.js'); await wait(600); G.S.cash = 99999; const [a, b] = ['elm_2', 'elm_4'];
      for (const [id, paid] of [[a, 1], [b, 9e6]]) { G.buy(id); if (G.S.paidFor[id] == null) bad.push('no price kept for ' + id); G.S.paidFor[id] = paid; SL.ownedDays(id); G.S.honor.since[id] = -99; const p = SL.putUp(id); const o = SL.selling(id); if (!o) { bad.push('could not put up ' + id + ' ' + JSON.stringify(p)); continue; } o.offers.forEach(q => q.day = G.S.day); const x0 = G.S.xpLog.sales || 0; SL.take(id, o.offers[0].buyer); const got = (G.S.xpLog.sales || 0) - x0; if (paid === 1 ? !(got >= 5 && got <= 80) : got !== 0) bad.push(id + ' paid ' + paid + ' gave ' + got); if (G.owned(id)) bad.push('still owned'); }
      const pre = document.createElement('pre'); pre.textContent = bad.length ? 'flipxp FAIL ' + bad.join('; ') : 'flipxp PASS'; document.body.appendChild(pre);
    }
    if (name === 'househash') {   // every house with nobody in it, as one number each (to compare two builds): &part=0..3
      const part = +(params.get('part') || 0), lots = D.map.lots.filter(l => l.kind === 'house' || l.kind === 'apartment').filter((l, i) => params.get('pic') ? l.id === params.get('pic') : i % 4 === part), out = []; G.S.cash = 9e6; if (params.get('pic')) ui.setScreen('house');
      window.__freeze = true;
      for (const l of lots) { try { if (!G.owned(l.id)) { G.S.sale[l.id] = 1; G.buy(l.id); } house.open(l.id); house.people = []; house.pets = []; house.t = 0; house.fx = []; house.v.z = 3; house.v.cx = house.ww / 2; house.v.cy = house.wh / 2; house.draw();
        const c = house.v.c, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 7; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0; out.push(l.id + '=' + h); } catch (e) { out.push(l.id + '=ERR ' + e.message); } }
      const pre = document.createElement('pre'); pre.id = 'hash'; pre.textContent = 'HASH ' + out.join(' ') + ' END'; document.body.appendChild(pre);
    }
    if (name === 'threadhouse') {   // the Go to house button on a text thread
      const $ = id => document.getElementById(id), bad = [], ok = (c, w) => { if (!c) bad.push(w); };
      G.S.energy = 5; G.deliver(); ui.openThread('roni'); await wait(300); ok($('thHouse'), 'no button for Roni');
      if (params.get('look')) { window.__freeze = true; return; }
      if ($('thHouse')) { $('thHouse').click(); await wait(500); ok(ui.screen === 'house' && ui.houseId === G.S.tenants.roni.house, 'did not land at Roni\'s: ' + ui.screen + ' ' + ui.houseId); }
      const h = G.S.tenants.roni.house; G.S.tenants.roni.house = null; ui.openThread('roni'); await wait(200); ok(!$('thHouse'), 'button with no house'); G.S.tenants.roni.house = 'elm_7'; ui.renderThread(); ok(!$('thHouse'), 'button for a house you do not own'); G.S.tenants.roni.house = h;
      ui.openThread('grandma'); await wait(200); ok(!!$('thHouse') === !!(G.S.me && G.S.me.made), 'grandma button'); if ($('thHouse')) { $('thHouse').click(); await wait(500); ok(ui.atHome, 'grandma did not go home'); }
      const pre = document.createElement('pre'); pre.textContent = bad.length ? 'threadhouse FAIL ' + bad.join('; ') : 'threadhouse PASS'; document.body.appendChild(pre);
    }
    if (name === 'doorways') {   // people in and around every kind of doorway, frozen (&lot=elm_1, &d=which door)
      const lot = params.get('lot') || 'elm_1'; if (!G.owned(lot)) { G.S.cash = 99999; G.buy(lot); } ui.openHouse(lot); await wait(500); window.__freeze = true; await wait(60);
      const hd = house.doors.filter(d => !d.v), vd = house.doors.filter(d => d.v), p0 = house.people[0], put = [];
      if (params.get('d') === 'v') { const d = vd[+(params.get('n') || 0) % vd.length]; put.push([d.x + 2, d.y0 + 4], [d.x + 2, d.y1 - 1], [d.x - 9, d.y1 + 7], [d.x + 13, d.y0 + 6], [d.x + 7, d.y1 + 14]); house.v.cx = d.x; house.v.cy = d.y; }
      else { const d = hd[+(params.get('n') || 0) % hd.length], fl = d.Lo.y + d.Lo.face; put.push([d.x, d.Lo.y + d.Lo.face / 2]); if (params.get('two')) put.push([d.x + 4, fl + 9], [d.x - 9, d.y - 1]); else put.push([d.x - 11, fl + 4], [d.x + 11, fl + 4]); house.v.cx = d.x; house.v.cy = d.y + 14; }
      house.people = put.map(([x, y]) => Object.assign(Object.create(Object.getPrototypeOf(p0)), p0, { x, y, state: 'walk', spot: null, bubble: null, hz: 0, path: [] })); house.pets = [];
      house.v.z = 9; house.draw();
    }
    if (name === 'feather') { G.S.cash = 99999; G.buy('elm_6'); ui.openHouse('elm_6'); await wait(1500); window.__freeze = true; }
    if (name.startsWith('plan_')) {
      const id = name.slice(5); G.S.energy = 6;
      if (id === 'basement') { G.S.me = { look: ME.defaultLook(), made: true }; ui.enterHome({}); } else ui.openHouse(id);
      await wait(1500);
      const a = house.audit(); logEl.classList.remove('hidden'); logEl.style.background = a.length ? 'rgba(120,0,0,.85)' : 'rgba(0,80,0,.85)';
      logEl.textContent += `${id} fit z ${house.fitZ.toFixed(2)} world ${house.ww}x${house.wh} spots ${house.spots.length} people ${house.people.length}\n` + (a.length ? a.join('\n') : 'audit clean') + '\n';
      window.__freeze = true;
    }
    if (name.startsWith('open_')) { G.S.energy = 6; ui.openHouse(name.slice(5)); await wait(1500); window.__freeze = true; }
    if (name === 'paths') {
      logEl.classList.remove('hidden'); let bad = 0, n = 0;
      for (const id of ['elm_1', 'elm_2', 'elm_3', 'elm_4', 'elm_5', 'elm_6', 'chestnut_1', 'basement']) {
        G.S.energy = 6; if (id === 'basement') ui.enterHome({}); else ui.openHouse(id); await wait(60);
        const g = house.grid, sp = house.spots;
        if (params.get('count')) logEl.textContent += `${id} spots ${sp.length}: ${sp.map(q => q.use).join(',')}\n`;
        for (const a of sp) for (const b of sp) {
          if (params.get('only') && !(a.id + '>' + b.id).includes(params.get('only'))) continue;
          if (a === b) continue; n++;
          const [sx, sy] = house.clampIn(a.x, a.y), pts = house.route(sx, sy, b.x, b.y); let px = sx, py = sy, ok = true;
          for (let k = 0; k < pts.length - 1 && ok; k++) { const [qx, qy] = pts[k]; for (let t = 0; t <= 1; t += 0.05) if (!g.free(px + (qx - px) * t, py + (qy - py) * t)) { ok = false; if (bad < 14) logEl.textContent += `  at ${(px + (qx - px) * t).toFixed(1)},${(py + (qy - py) * t).toFixed(1)} seg ${k} of ${pts.length} pts ${JSON.stringify(pts.map(q => q.map(v => +v.toFixed(1))))}\n`; break; } px = qx; py = qy; }
          if (!ok) { if (bad < 3) logEl.textContent += `  start spot ${a.x},${a.y} item ${a.item && a.item.k} clamp ${sx},${sy} free ${g.free(sx, sy)}\n`; bad++; if (bad < 15) logEl.textContent += `${id} ${a.id}->${b.id} crosses furniture\n`; }
        }
      }
      logEl.textContent += `${n} routes, ${bad} cross something\n`; window.__freeze = true;
    }
    if (name === 'audit_all') {
      G.S.energy = 6; logEl.classList.remove('hidden'); let bad = 0;
      const ids = ['basement', 'elm_1', 'elm_2', 'elm_3', 'elm_4', 'elm_5', 'elm_6', 'chestnut_1', ...D.map.lots.map(l => l.id).filter(i => !/^(elm_[1-6]|chestnut_1)$/.test(i))];
      G.S.me = { look: ME.defaultLook(), made: true };
      const seen = {}; for (const id of ids) { G.S.energy = 6; if (id === 'basement') ui.enterHome({}); else ui.openHouse(id); await wait(60); const a = house.audit(); const key = house.plan.w + 'x' + house.plan.h + a.join(); if (a.length) bad++; if (seen[key] && id.indexOf('elm_') && id !== 'chestnut_1') { seen[key]++; continue; } seen[key] = 1; logEl.textContent += `${id} (${house.plan.w}x${house.plan.h}) ` + (a.length ? '\n  ' + a.join('\n  ') : 'clean') + '\n'; }
      logEl.style.background = bad ? 'rgba(120,0,0,.85)' : 'rgba(0,80,0,.85)'; logEl.textContent += `${ids.length} houses, ${bad} with problems\n`;
      window.__freeze = true;
    }
    if (name.startsWith('door_')) {
      const step = +name.slice(5); G.S.energy = 6;
      ui.openHouse('elm_1'); await wait(300);
      const p = house.people.find(q => q.id === 'roni'), d = house.doors.find(q => !q.v && q.U.id === 'kitch');
      for (const q of house.people) if (q !== p) house.people = house.people.filter(z => z !== q);
      const ys = [d.y - 3, d.Lo.y + 13, d.Lo.y + d.Lo.face + 7];
      p.x = d.x; p.y = ys[step]; p.spot = null; p.state = 'walk'; p.speed = 0; p.path = [[d.x, d.y + 200]]; p.bubble = null; p.bubbles = []; p.actT = 0.1 * step;
      house.v.z = house.closeZ() * 1.4; house.v.cx = d.x; house.v.cy = d.y + 12; house.v.clamp();
      await wait(250); window.__freeze = true;
    }
    if (name === 'whole') { ui.openHouse('elm_5'); await wait(400); house.toggleZoom(); await wait(900); }
    if (name === 'topbub') { ui.openHouse('elm_5'); await wait(400); const p = house.people[0]; house.place(p, 'fridge'); p.state = 'act'; p.timer = 99; house.v.cx = p.x; house.v.cy = 0; house.v.clamp(); p.bubbles = []; p.bubble = null; house.say(p, 'THIS BUBBLE SHOULD STAY ON SCREEN.', 9); await wait(700); window.__freeze = true; }
    if (name === 'nearhit') { ui.openHouse('elm_5'); await wait(400); const p = house.people[0]; logEl.classList.remove('hidden'); const r = 20 / house.v.z; logEl.textContent += `z ${house.v.z.toFixed(2)} hit@+20css-right ${!!house.hitTenant(p.x + r, p.y - 8)} hit@+20css-below ${!!house.hitTenant(p.x, p.y - 8 + r + 4 / house.v.z)} miss@+40css ${!house.hitTenant(p.x + 2 * r, p.y - 8)}\n`; }
    if (name === 'dot') { ui.openHouse('elm_5'); await wait(1200); }
    if (name === 'messages') { G.S.energy = 5; G.deliver(); ui.tab('messages'); }
    if (name === 'thread') { G.S.energy = 5; G.deliver(); ui.openThread('roni'); }
    if (name === 'reply') { G.S.energy = 5; G.deliver(); ui.openThread('roni'); await wait(200); document.querySelector('[data-r="1"]').click(); await wait(2500); }
    if (name === 'estate') { ui.tab('estate'); ui.estateTab = 'sale'; ui.renderEstate(); await wait(200); document.querySelector('[data-lot="elm_3"]').click(); await wait(800); }
    if (name === 'me') ui.tab('me');
    if (name === 'oldsave') {
      // a save from before the UI pass: old settings only, no tally, no seen list
      const old = JSON.parse(JSON.stringify(G.S)); old.settings = { music: true, modesty: false }; delete old.tally; delete old.seen;
      G.loadGame(old); ui.applyPrefs(); ui.setScreen('map'); ui.refresh();
      for (const t of ['estate', 'messages', 'crew', 'me', 'map']) { ui.tab(t); await wait(150); }
      ui.openHouse('elm_1'); await wait(200); ui.setScreen('map');
      for (const t in G.S.tenants) if (G.owned(G.S.tenants[t].house)) G.S.tenants[t].due = 50;
      ui.trayKey = null; ui.renderTop(); document.querySelector('[data-env]').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, bubbles: true })); document.querySelector('[data-env]').dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, bubbles: true }));
      await wait(900); G.S.energy = 0; ui.nextDay(); await wait(1800); document.getElementById('sumGo').click(); await wait(600); document.getElementById('paperGo').click(); await wait(300);
      logEl.classList.remove('hidden'); logEl.style.background = 'rgba(0,80,0,.85)';
      ui.tab('me'); await wait(200); ui.goHome(); await wait(300);
      logEl.textContent += `old save OK: day ${G.S.day} cash ${G.S.cash} tally ${JSON.stringify(G.S.tally)} seen ${!!G.S.seen} prefs ${JSON.stringify(uk.prefs)} me ${JSON.stringify(G.S.me || null)} home-> ${ui.screen}\n`;
    }
    if (name === 'crew') ui.tab('crew');
    // ---- you, at home
    const made = () => { G.S.me = { look: ME.fixLook(Object.assign(ME.defaultLook(), { name: 'Big Cheese', hair: 'mullet', hair_color: [130, 82, 48], top: 'aloha', top_color: [40, 160, 150], bottom: 'shorts', bottom_color: [210, 180, 130], spark: [80, 220, 240] })), made: true }; ui._look = null; };
    const say = t => { logEl.classList.remove('hidden'); logEl.style.background = 'rgba(0,80,0,.85)'; logEl.textContent += t + '\n'; };
    const tapW = (x, y) => { const c = house.v.c, [sx, sy] = house.v.ws(x, y); ptr(c, 'pointerdown', sx, sy); ptr(c, 'pointerup', sx, sy); };
    // ---- round 2
    const N = await import('./newcomers.js'), R = await import('./rep.js'), C = await import('./clock.js');
    const wxDay = w => { for (let d = 1; d < 400; d++) if (C.weatherOf(d, G.S.seed) === w) return d; return 1; };
    if (name === 'weather') { const w = params.get('wx') || 'rain'; G.S.day = wxDay(w); G.emit('day'); map.v.z = 2.4; await wait(1500); say(`day ${G.S.day} ${G.weatherToday()} ${G.seasonNow()}`); window.__freeze = true; }
    if (name === 'paperwx') { const w = params.get('wx') || 'snow'; G.S.day = wxDay(w) - 1; G.S.energy = 0; ui.nextDay(); await wait(1600); document.getElementById('sumGo').click(); await strip(1200); }
    if (name === 'listing') { G.S.cash = 9999; G.buy('elm_4'); ui.openHouse('elm_4'); await wait(600); }
    if (name === 'apps' || name === 'appcard' || name === 'movein') {
      G.S.cash = 9999; G.buy('elm_4'); N.list('elm_4', 'fair'); G.nextDay(); G.S.apps.forEach(a => a.day = 0);
      ui.openHouse('elm_4'); await wait(500);
      if (name !== 'apps') { const a = N.appsFor('elm_4')[0]; ui.openApplicant(a.id); await wait(500); }
      if (name === 'movein') { document.getElementById('mYes').click(); await wait(2200); say(`in elm_4: ${G.tenantsIn('elm_4').join(',')} people drawn ${house.people.map(p => p.id).join(',')}`); }
    }
    if (name === 'newmap') { G.S.cash = 9999; G.buy('elm_4'); N.list('elm_4', 'fair'); const a = N.appsFor('elm_4')[0]; N.pick(a.id); const l = G.lot('elm_4'); map.v.cx = l.door[0]; map.v.cy = l.door[1] - 10; map.v.z = 4; await wait(1200); window.__freeze = true; }
    if (name === 'rap') { R.add(2, 'fast', 'Fixed the faucet at 5 Elm St fast'); R.add(2, 'kind', 'Listed 4 Elm St cheap'); R.add(-3, 'gouger', 'Listed 7 Elm St at a greedy rent'); R.add(6); made(); ui.tab('me'); await wait(300); ui.showRapSheet(); await wait(500); }
    if (name === 'diner') { ui.tapLot(G.lot('shop_diner')); await wait(800); }
    if (name === 'store') { ui.tapLot(G.lot('shop_store')); await wait(800); }
    if (name === 'laundry') { ui.tapLot(G.lot('shop_laundry')); await wait(800); }
    if (name === 'wash') { ui.tapLot(G.lot('shop_car_wash')); await wait(800); }
    if (name === 'shift') {   // a real Short Order from the diner's side view: back out once (energy comes back), then work one to the end
      const D = document, till = async (f, n = 200) => { for (let i = 0; i < n && !f(); i++) await wait(50); return !!f(); }, go = b => D.querySelector(`[data-go="${b}"]`), bad = [], ok = (c, s) => { if (!c) bad.push(s); };
      ui.tapLot(G.lot('shop_diner')); ok(await till(() => ui.screen === 'biz' && ui.biz && ui.diner), 'the side view opens'); await wait(300);
      const press = async () => { ui.setBizSheet(true); await wait(300); D.getElementById('bizWork').click(); return till(() => go('go') || D.querySelector('[data-go]')); }, real = ui.diner, e0 = G.S.energy, m0 = G.S.cash;
      ok(await press(), 'the start card comes up'); const root = D.querySelector('[data-go]').getBoundingClientRect(), top = D.elementFromPoint(root.left + root.width / 2, root.top + root.height / 2); ok(top && top.closest('[data-go]'), 'nothing covers the start card');
      const t0 = ui.biz.sim.t; await wait(500); ok(ui.biz.sim.t === t0, 'the room waits'); if (go('quit')) { go('quit').click(); await wait(500); ok(G.S.energy === e0 && ui.screen === 'biz', 'backing out gives the energy back'); }
      let end = null; ui.diner = { ...real, startShift: async o => (end = await real.startShift({ ...o, teach: false, test: { quick: true, auto: s => { for (let i = 0; i < 12 && !s.over; i++) s.update(.05); } } })) };
      ok(await press(), 'the start card comes up again'); [...D.querySelectorAll('[data-go]')].find(b => b.dataset.go !== 'quit').click(); await wait(600); ok(await till(() => D.querySelector('.dn-bill'), 1200), 'the shift ends with the guest check'); const b = go('done') || D.querySelector('.dn-bill [data-go], [data-go]'); if (b) b.click(); await till(() => end && !ui.inShift); ui.diner = real; await wait(500);
      ok(end && !end.quit, 'worked to the end'); ok(G.S.energy === e0 - 3, `energy ${e0} to ${G.S.energy}`); ok(G.S.cash === m0 + Math.round(end ? end.tips : 0), `cash ${m0} to ${G.S.cash}`); ok(G.S.diner.shifts === 1, 'counted once'); ok(ui.screen === 'biz' && !D.getElementById('bizwrap').classList.contains('hidden'), 'back in the diner'); const t1 = ui.biz.sim.t; await wait(600); ok(ui.biz.sim.t > t1, 'and it is running again');
      say(`SHIFT ${bad.length ? 'FAIL ' + bad.join(' / ') : 'PASS'}: stars ${end && end.stars} tips ${end && end.tips} energy ${G.S.energy}`); }
    if (name === 'pending2') { G.S.energy = 5; for (const id of ['roni_tree_clue', 'roni_raccoon']) G.S.msgs.queue.push({ id, at: 'morning', day: G.S.day }); G.deliver(); ui.openThread('roni'); await wait(400); }
    if (name === 'mapchat') { map.v.z = 3.2; const w = map.walkers.find(q => q.who === 'gerald'); map.v.cx = w.x; map.v.cy = w.y - 20; await wait(100); map.sayOnMap(w, 'Rain again. Lovely. I mean it.'); await wait(900); window.__freeze = true; }
    if (name === 'wall') { G.S.cash = 99999; G.buy('elm_3'); ui.openHouse('elm_3'); await wait(800); ui.wallTalk({ lines: Array(12).fill(['_a', 'is that YOUR sock? no. it is OUR sock now.']) }); await wait(600); window.__freeze = true; }
    if (name === 'mutter') { ui.openHouse('elm_1'); await wait(500); const p = house.people.find(q => q.id === 'roni'); house.place(p, 'couch'); p.state = 'act'; p.timer = 99; house.v.cx = p.x + 20; house.v.cy = p.y - 30; house.v.clamp(); const SPK = await import('./speech.js'); house.say(p, SPK.mutter('roni', 'couch') || 'no mutter', 9); await wait(700); window.__freeze = true; }
    if (name === 'mecheck') {
      const st = ME.bake(ME.defaultLook(), true), d = st.getContext('2d').getImageData(0, 0, st.width, st.height).data; let sum = 0, n = 0; for (let i = 0; i < d.length; i++) sum += d[i]; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      say(`bake default crude: ${st.width}x${st.height} sum ${sum} opaque ${n}`);
      if (params.get('url')) say('URL ' + st.toDataURL());
      if (params.get('px')) { const W = st.width, out = []; for (let y = 0; y < 24; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (d[i + 3] && d[i + 3] < 255) out.push(`${x},${y}:${d[i]},${d[i + 1]},${d[i + 2]},${d[i + 3]}`); } say('semi ' + out.slice(0, 40).join(' ')); }
      const g = ME.oneFrame(ME.GRANDMA_LOOK, 'idle_0'), e = g.getContext('2d').getImageData(0, 0, 24, 24).data; let gs = 0; for (let i = 0; i < e.length; i++) gs += e[i]; say(`grandma idle_0 sum ${gs}`);
    }
    if (name === 'creator') { G.S.settings.spark = '#50dcf0'; ui.applyPrefs(); made(); ui.openCreator({ from: 'me', tab: params.get('tab') || 'hair' }); await wait(500); }
    if (name === 'crbuttons') {   // the creator's buttons: pick a tile, a swatch, Random, Modesty, Done
      delete G.S.me; ui.goHome(); await wait(400); const q = s => document.querySelector(s);
      q('[data-ct="top"]').click(); await wait(200); const tile = [...document.querySelectorAll('.crt[data-opt^="top:"]')][2]; tile.click(); await wait(150);
      const sw = document.querySelectorAll('.crsw .sw')[3]; sw.click(); await wait(150);
      const top = ui.cr.look.top, col = JSON.stringify(ui.cr.look.top_color);
      q('#crRand').click(); await wait(150); const rnd = ui.cr.look.body + '/' + ui.cr.look.hair;
      const m0 = G.S.settings.nudity, cm = q('#crMod'); if (cm) cm.click(); const m1 = G.S.settings.nudity; if (cm) cm.click();
      const inp = q('#crName'); inp.value = 'Kelly Jr'; inp.dispatchEvent(new Event('input')); q('#crDone').click(); await wait(3500);
      say(`crbuttons: tile->${top} swatch->${col} random->${rnd} nudity ${m0}->${m1} saved ${JSON.stringify(G.S.me && G.S.me.look.name)} made ${G.S.me && G.S.me.made} screen ${ui.screen} home ${ui.atHome} me ${house.me && house.me.state}`);
    }
    if (name === 'creatorfirst') { delete G.S.me; ui.goHome(); await wait(500); say(`screen ${ui.screen} first ${!!ui.cr.o.first}`); }
    if (name === 'gohome') { made(); G.S.energy = 6; if (params.get('rm')) uk.prefs.motion = false; ui.goHome(); await strip(2600); if (AT == null) say(`home ${ui.atHome} me ${house.me.state} at ${house.me.x | 0},${house.me.y | 0} spark ${!!house.spark}`); }
    if (name === 'leave') { made(); ui.enterHome({}); await wait(400); ui.leaveHome(); await strip(2200); if (AT == null) say(`after leave: screen ${ui.screen}`); }
    if (name === 'homewalk' || name === 'homesit') {
      made(); G.S.energy = 6; ui.enterHome({}); await wait(400);
      const me = house.me, couch = house.plan.items.find(i => i.k === 'couch');
      if (name === 'homewalk') { tapW(house.plan.items.find(i => i.k === 'washer').x - 8, 60); await strip(1300); if (AT == null) say(`walking ${me.state} to ${me.path.length} pts at ${me.x | 0},${me.y | 0}`); }
      else { tapW(couch.x + 10, couch.y + 8); await wait(params.get('at2') ? +params.get('at2') : 3200); window.__freeze = true; say(`sit: ${me.state} spot ${me.spot} doing "${ui.meDoing()}"`); }
    }
    if (name.startsWith('use_')) {   // use_<kind>: walk over and use one thing (fridge, stove, toilet, shower, washer, tv, stairs)
      made(); G.S.energy = 6; ui.enterHome({}); await wait(400);
      const s = house.spots.find(q => q.use === name.slice(4)); house.useSpot(s);
      await wait(+(params.get('ms') || 3500));
      if (name === 'use_mirror') { const cr = ui.screen; if (params.get('done')) { document.getElementById('crDone').click(); await wait(1500); } window.__freeze = true; say(`use_mirror: opened ${cr}; after Done: screen ${ui.screen} home ${ui.atHome} me ${house.me ? house.me.state + ' at ' + (house.me.x | 0) + ',' + (house.me.y | 0) : 'none'}`); }
      else { window.__freeze = true; say(`${name}: ${house.me.state} spot ${house.me.spot} "${house.me.bubble && house.me.bubble.text}"`); }
    }
    if (name === 'homebed') {
      made(); G.S.energy = 1; const d0 = G.S.day; ui.enterHome({}); await wait(400);
      const bed = house.plan.items.find(i => i.hk === 'starter_bed' || i.k === 'bed_single'); tapW(bed.x + bed.w / 2, bed.y + bed.h / 2); await wait(400);
      const yes = document.getElementById('mYes'); if (!yes) throw new Error('no bed question');
      if (params.get('stage') === 'ask') { window.__freeze = true; return; }
      yes.click();
      if (params.get('dbg')) for (let i = 0; i < 12; i++) { await wait(500); const m = house.me; say(`t${i} ${m.state} timer ${(m.timer || 0).toFixed(2)} path ${m.path.length} spot ${m.spot} xy ${m.x | 0},${m.y | 0} cb ${!!house.sleepCb} sleeping ${!!ui.sleeping}`); }
      if (AT != null && params.get('stage') === 'sleep') { await strip(0); }
      else { let go = null; for (let i = 0; i < 60 && !go; i++) { await wait(200); go = document.getElementById('sumGo'); } if (go) go.click(); await wait(1500); if (AT != null) await strip(0); else say(`bed: day ${d0} -> ${G.S.day} screen ${ui.screen} paper ${!!document.querySelector('.paper')} me ${house.me && house.me.state}`); }
    }
    if (name === 'pickme' || name === 'dropme') {
      made(); ui.enterHome({}); await wait(400);
      const me = house.me; house.v.z = house.closeZ(); house.v.cx = me.x; house.v.cy = me.y - 30; house.v.clamp(); await wait(200);
      await drag(house, me, { x: me.x + 30, y: me.y - 4 }, { hold: name === 'pickme' }); await wait(name === 'pickme' ? 300 : 1500); window.__freeze = true;
      say(`${name}: held=${!!house.held} state=${me.state} bubble "${me.bubble && me.bubble.text}"`);
    }
    if (name === 'grandma2') { if (params.get('modal')) { ui.grandmaChoice(); await wait(400); } else { G.S.energy = 5; G.deliver(); ui.tab('messages'); await wait(300); ui.peek('grandma', 'Eat something. Love, Grandma'); await wait(900); } }
    if (name === 'clip') {   // a little day at home, recorded for the phone clip
      made(); G.S.energy = 6; await wait(200);
      window.__sfxlog = []; window.__rec = { step: 1000 / 15, last: -1e9, frames: [], times: [], t0: performance.now() };
      ui.goHome(); await wait(3000);
      const couch = house.plan.items.find(i => i.k === 'couch'); tapW(couch.x + 10, couch.y + 8); await wait(4200);
      await drag(house, house.me, 'fridge'); await wait(3200);
      ui.leaveHome(); await wait(5500);
      const R = window.__rec; window.__rec = null; window.__freeze = true;
      const pre = document.createElement('pre'); pre.id = 'rec'; pre.style.display = 'none';
      pre.textContent = JSON.stringify({ t0: R.t0, times: R.times, sfx: window.__sfxlog }) + '\n' + R.frames.join('\n');
      document.body.appendChild(pre); say(`clip: ${R.frames.length} frames, ${window.__sfxlog.length} sounds`);
    }
    if (name === 'homepanel') { made(); ui.enterHome({}); await wait(600); }
    if (name === 'chat') { ui.openHouse('elm_5'); await wait(300); document.querySelector('[data-chat]').click(); await wait(300); document.querySelector('[data-reply="1"]').click(); await wait(600); }
    if (name === 'fix') { G.S.energy = 3; ui.openHouse('elm_5'); await wait(300); document.querySelector('[data-fix$=":diy"]').click(); await wait(300); }
    if (name === 'dims') { ui.openHouse('elm_1'); await wait(300); const r = id => document.getElementById(id).getBoundingClientRect(); logEl.classList.remove('hidden'); logEl.textContent += `iw ${innerWidth} ih ${innerHeight} dpr ${devicePixelRatio} sw ${document.documentElement.scrollWidth} app ${r('app').width} topbar h ${r('topbar').height} bottombar h ${r('bottombar').height} houseTop ${r('houseTop').width}x${r('houseTop').height} at y ${r('houseTop').top}\n`; }
    if (name === 'notes') { ui.tab('me'); ui.showNotes(); }
    if (name === 'week') {
      for (let d = 0; d < 7; d++) { G.S.energy = 0; G.deliver(); for (const w in G.S.msgs.pending) G.reply(w, 0); ui.collectAll(); G.nextDay(); }
      ui.showPaper(); logEl.classList.remove('hidden'); logEl.style.background = 'rgba(0,80,0,.85)';
      logEl.textContent += `OK day ${G.S.day} cash ${G.S.cash} owned ${G.S.owned} problems ${G.S.problems.map(p => p.type)} threads ${G.S.msgs.order}\n`;
    }
    if (name === 'buy') { G.S.cash = 5000; ui.openHouse('elm_3'); await wait(300); const b = document.getElementById('hpBuy'); ptr(b, 'pointerdown', 40, 20); await wait(900); ptr(b, 'pointerup', 40, 20); await wait(800); logEl.classList.remove('hidden'); logEl.style.background = G.owned('elm_3') ? 'rgba(0,80,0,.85)' : 'rgba(120,0,0,.85)'; logEl.textContent += `bought elm_3 ${G.owned('elm_3')} cash ${G.S.cash}\n`; }
    if (name === 'tapbuy') { G.S.cash = 5000; ui.openHouse('elm_3'); await wait(300); const b = document.getElementById('hpBuy'); ptr(b, 'pointerdown', 40, 20); await wait(80); ptr(b, 'pointerup', 40, 20); b.click(); await wait(400); logEl.classList.remove('hidden'); logEl.textContent += `tap only: bought ${G.owned('elm_3')} (should be false)\n`; }
    document.title = 'TEST DONE ' + name;
  } catch (e) { logErr('TEST ' + name + ': ' + (e.stack || e)); }
}

(window.__css || Promise.resolve()).then(boot).catch(e => { logErr('BOOT ' + (e.stack || e)); if (window.__bootFailed) window.__bootFailed(); });
