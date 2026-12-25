// ?test=sndcheck: the recorded sounds, in the game (Kip, 2026-12-22). Silent: an offline audio context and a master at zero.
// tools/check_sounds.py does the files-and-names half; this does the rest: nothing loads before the first tap and only a
// handful at it, every file loads, takes don't stack, loops stop when they should, the house hooks fire, the clean-house
// and kid rules, and the credits screen. ?test=sndcheck&shot=credits(&w=360) leaves the credits up for a picture.
import * as G from './game.js';
import * as uk from './uikit.js';
import * as SND from './sounds.js';
import * as SH from './sound_hooks.js';
import * as FK from './folk.js';
import * as NC from './newcomers.js';

export async function run(name, ui, map, house, params, logEl) {
  const S = G.S, bad = [], wait = ms => new Promise(r => setTimeout(r, ms));
  const say = s => { logEl.classList.remove('hidden'); logEl.textContent += s + '\n'; };
  const chk = (ok, what) => { say((ok ? '  ok ' : '  BAD ') + what); if (!ok) bad.push(what); };
  const until = async (f, ms = 4000) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (f()) return true; await wait(60); } return !!f(); };
  window.addEventListener('error', e => bad.push('error ' + e.message));
  const shot = params.get('shot');

  // ?test=sndphone: a save made by the game that's on the phone now (build/ before rounds 3 and 4: test/fixtures/phone_now.json,
  // day 41, six houses, a player sprite, the home with its furniture) loads with nothing lost, through a save and a reload too
  if (name === 'sndphone') {
    const phone = await fetch('test/fixtures/phone_now.json').then(r => r.json()), J = x => JSON.stringify(x === undefined ? null : x);
    const pick = s => ({ day: s.day, cash: s.cash, energy: s.energy, owned: s.owned, sale: s.sale, level: s.level, xp: s.xp,
      tenants: Object.fromEntries(Object.entries(s.tenants || {}).filter(([, t]) => t.house).map(([k, t]) => [k, { house: t.house, pts: t.pts, paid: t.paid }])),
      home: s.home && { items: s.home.items, box: s.home.box, rooms: s.home.rooms }, me: s.me, legends: s.legends, met: s.met, settings: s.settings });
    const before = pick(phone);
    G.loadGame(JSON.parse(J(phone))); ui.applyPrefs(); ui.setScreen('map'); ui.refresh(); await wait(300);
    // nothing lost: every old value is still there, unchanged (a newer game may add things alongside: listed, not a fault)
    const within = (o, n) => o === null || o === undefined ? true : Array.isArray(o) ? J(o) === J(n) : typeof o === 'object' ? (n && typeof n === 'object' && Object.keys(o).every(k => within(o[k], n[k]))) : o === n;
    const cmp = (what, now) => { const diff = Object.keys(before).filter(k => !within(before[k], now[k])); chk(!diff.length, `${what}: ${diff.length ? 'changed: ' + diff.map(k => k + ' ' + J(before[k]).slice(0, 80) + ' -> ' + J(now[k]).slice(0, 80)).join(' | ') : 'money, houses, tenants, home and furniture, the sprite all the same'}`); };
    cmp('loaded', pick(G.S));
    { const o = phone.legends || {}, n = G.S.legends || {}; say('  . added by the new game in legends: ' + Object.keys({ ...o, ...n }).filter(k => J(o[k]) !== J(n[k])).map(k => k + ': ' + J(o[k]).slice(0, 160) + ' -> ' + J(n[k]).slice(0, 160)).join(' || ')); }
    const dropped = Object.keys(phone).filter(k => !(k in G.S)); chk(!dropped.length, `nothing in the old save dropped${dropped.length ? ': ' + dropped.join(', ') : ''} (${Object.keys(phone).length} parts)`);
    // walk round it: every tab, a rental, the home
    for (const t of ['estate', 'messages', 'crew', 'me', 'map']) { ui.tab(t); await wait(150); }
    ui.openHouse(phone.owned[0]); await wait(700); ui.setScreen('map'); await wait(200);
    ui.enterHome({ spark: false }); await wait(1500);
    const placed = (ui.house && ui.house.plan && ui.house.plan.items || []).length;
    ui.setScreen('map'); await wait(300);
    cmp('after a look round (every tab, a house, the home)', pick(G.S));
    // saved and loaded again, the way the phone does it
    G.save(); const back = JSON.parse(localStorage.getItem('slumlord2.save.v1')); G.loadGame(back); await wait(200);
    cmp('saved and reloaded', pick(G.S));
    chk(placed >= (phone.home.items || []).length, `the home opened with its furniture (${(phone.home.items || []).length} things saved, ${placed} pieces drawn)`);
    chk(!!(G.S.me && G.S.me.made && G.S.me.look && G.S.me.look.name === phone.me.look.name), `the player's sprite: ${G.S.me && G.S.me.look ? G.S.me.look.name : 'gone'}`);
    say(bad.length ? `SNDPHONE FAIL (${bad.length}): ${bad.join(' | ')}` : 'SNDPHONE PASS'); return;
  }
  if (shot === 'credits') {
    ui.openSettings(); await wait(400);
    const b = document.getElementById('bCredits'); if (!b) { say('no Credits button'); return; }
    b.click(); await until(() => document.querySelector('.credmodal'), 3000); await wait(500);
    await wait(900); logEl.classList.add('hidden'); window.__freeze = true; return;
  }

  // 1. nothing before the first tap
  const fetched = () => performance.getEntriesByType('resource').filter(e => /assets\/sfx\/[^f]|assets\/sfx\/f[^i]|sound_picks|sounds\.json/.test(e.name)).map(e => e.name.split('/').pop());
  chk(fetched().length === 0, `before the first tap: ${fetched().length} sound files fetched ${fetched().join(' ')}`);
  chk(!SND.state.ctx, 'no audio before the first tap');
  // the first tap (silent: offline context, master at zero), then only a handful
  Object.assign(uk.prefs, { test: false, sounds: true });
  const log = []; SND.testMode(log); SND.setOn(true);
  await SND.loadTable(); await wait(300);
  const first = Object.keys(SND.state.raw);
  chk(first.length <= SND.FIRST.length && first.length >= SND.FIRST.length - 1, `the first tap loads ${first.length} files (${SND.FIRST.length} names, one take each): ${first.join(' ')}`);
  chk(SND.voicesOn() && SND.picks().voices === 'on', 'picks: voices "on"');
  chk(Object.keys(SND.picks()).every(k => k === 'voices' || SND.picks()[k] === 'none' || SND.state.table[SND.picks()[k]]), 'every pick names a recording in the table');

  // 2. every file loads and decodes
  const T = SND.state.table, all = new Set(); for (const k in T) if (SND.picks()[k] !== 'none') for (const f of T[k].files) all.add(f);   // (a sound Kelly turned off isn't in the phone copy)
  const t0 = performance.now(); await Promise.all([...all].map(SND.loadFile)); const secs = ((performance.now() - t0) / 1000).toFixed(1);
  const broken = [...all].filter(f => !SND.state.buf[f]);
  chk(!broken.length, `all ${all.size} files load and decode (${secs} s)${broken.length ? ': not ' + broken.join(', ') : ''}`);
  const loops = Object.keys(T).filter(k => T[k].loop), short = loops.filter(k => T[k].files.some(f => SND.state.buf[f] && SND.state.buf[f].duration < 1));
  chk(!short.length, `${loops.length} loops, all at least a second long${short.length ? ': not ' + short : ''}`);

  // 3. takes: never the same twice in a row, and never two steps or two barks stacked
  log.length = 0; for (let i = 0; i < 8; i++) { SND.state.busy = {}; SND.play('tap'); }
  const taps = log.filter(x => x[0] === 'play').map(x => x[3]);
  chk(taps.length === 8 && taps.every((f, i) => !i || f !== taps[i - 1]), `8 taps, never the same take twice in a row (${new Set(taps).size} takes used)`);
  SND.state.busy = {}; const s1 = SND.play('step_wood'), s2 = SND.play('step_wood'), s3 = SND.play('step_carpet');
  chk(s1 && !s2 && !s3, 'a second step while the first is still going is skipped');
  SND.state.busy = {}; const b1 = SND.play('bark_mid'), b2 = SND.play('bark_mid'), b3 = SND.play('boof');
  chk(b1 && !b2 && !b3, 'a second bark while the first is going is skipped');
  const none = SND.state.picks.tap; SND.state.picks.tap = 'none'; chk(!SND.play('tap') && SND.resolve('tap') === null, '"none" in the picks: that sound is silent'); SND.state.picks.tap = none;

  // 4. loops: on with a fade, off with the screen, the page hidden, sounds off, the page closing
  ui.setScreen('estate'); await wait(50); SND.clearScenes();
  SND.scene('t', { rain_loop: 1, fridge_hum: 1 }); await wait(80);
  const on = () => SND.playing().sort().join(',');
  chk(on() === 'fridge_hum,rain_loop', `a scene's loops start (${on()})`);
  const L = SND.state.loops.rain_loop; chk(!!L && L.g.gain.value === 0, 'a loop starts at nothing and fades in');
  const hide = h => { Object.defineProperty(document, 'hidden', { get: () => h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
  hide(true); await wait(30); chk(on() === '', `page hidden (phone locked): loops stop (${on() || 'none'})`);
  chk(!SND.play('tap'), 'page hidden: nothing plays');
  hide(false); await wait(30); chk(on() === 'fridge_hum,rain_loop', `page back: loops come back (${on()})`);
  const tst = ui.test; ui.test = false; S.settings.sfx = false; ui.applyPrefs(); await wait(30);
  chk(on() === '' && !SND.play('tap'), `sounds off: nothing plays, loops included (${on() || 'none'})`);
  S.settings.sfx = true; ui.applyPrefs(); ui.test = tst; await wait(30); chk(on() === 'fridge_hum,rain_loop', 'sounds on again: loops back');
  window.dispatchEvent(new Event('pagehide')); await wait(20); chk(on() === '', 'page closing: loops stop');
  window.dispatchEvent(new Event('pageshow')); await wait(20);
  ui.setScreen('map'); await wait(80);
  chk(!SND.playing().includes('fridge_hum') && SND.playing().includes('traffic_loop'), `a new screen: the old loops stop, the map's start (${on()})`);

  // 5. in a house: footsteps zoomed in, arriving somewhere, the house's loops, and they stop when you leave
  const lotWith = f => S.owned.find(id => G.tenantsIn(id).length && f(id));
  const lot = lotWith(() => true);
  ui.openHouse(lot); await wait(700);
  const H = house, p = H.people.find(q => !q.me && !q.hidden);
  H.zoomClose(p.x, p.y, true); log.length = 0;
  const far = H.spots.filter(s => s.use !== 'door').sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y))[0];
  p.path = H.route(p.x, p.y, far.x, far.y); p.state = 'walk'; p.target = far.id; p.spot = null; p.after = null;
  await until(() => log.some(x => x[0] === 'play' && /^step_/.test(x[2])), 3000);
  const steps = log.filter(x => x[0] === 'play' && /^step_/.test(x[2]));
  chk(steps.length > 0, `zoomed in, a tenant walking: footsteps (${[...new Set(steps.map(x => x[2]))].join(', ')})`);
  await until(() => p.state === 'act', 8000); await wait(150);
  say(`  . ${p.id} got to ${far.use}: ${log.filter(x => x[0] === 'play' && !/^step_/.test(x[2])).map(x => x[2]).join(', ') || 'no sound (that spot has none)'}`);
  chk(SND.playing().length > 0, `the house's own loops (${on()})`);
  ui.setScreen('map'); await wait(80);
  chk(!SND.playing().some(n => /fridge_hum|shower|washer|tap_water|purr|roof/.test(n)), `left the house: its loops stop (${on()})`);

  // 6. no shower, bath or toilet sound at the Baileys', at Phil's, in a house with kids, or for anyone protected or under age
  const free = () => G.D.map.lots.find(x => /house|home/.test(x.kind || 'house') && !G.owned(x.id) && !G.tenantsIn(x.id).length && G.D.floorplans && (G.D.floorplans.plans[x.id] || (G.D.floorplans.types || {})[x.type]) && (x.beds || 1) >= 2);
  const settle = h => { const l = free(); if (!l) return null; S.sale = S.sale || {}; S.sale[l.id] = 1; G.buy(l.id); FK.join(h); FK.keep(h); NC.settleIn(h, l.id); return l.id; };
  const tryShower = async (id, who) => {
    ui.openHouse(id); await wait(600);
    const sh = H.spots.find(s => s.use === 'shower') || H.spots.find(s => s.use === 'toilet');
    const q = H.people.find(x => !x.me && (!who || who(x)));
    if (!sh || !q) return { none: true };
    log.length = 0; q.state = 'act'; q.spot = sh.id; q._sUse = null; q.timer = 99; SH.watch(H, 0.016); q.spot = null; q.state = 'act'; SH.watch(H, 0.016);
    return { q, sh, heard: log.filter(x => /shower|toilet|flush/.test(x[2] || x[1] || '')).map(x => x[2] || x[1]) };
  };
  let PM = null; try { PM = FK.PM; } catch (e) {}
  for (const [what, mk] of [['baileys', () => PM.legendHousehold('baileys', S.day)], ['phil', () => PM.legendHousehold('phil', S.day)]]) {
    const id = settle(mk()); if (!id) { chk(false, `${what}: no free house to test in`); continue; }
    const r = await tryShower(id);
    chk(!r.none && !r.heard.length, `${what}: ${r.none ? 'nobody / no bathroom to try' : r.q.id + ' put at the ' + r.sh.use + ' by hand: ' + (r.heard.join(', ') || 'silent')}`);
    chk(H.clean() && r.q && !SH.bathOK(H, r.q), `${what}: a clean house, no bathroom sounds for anyone there`);
  }
  // somebody under age, anywhere
  const kidsH = (PM.PM && PM.PM.named || []).filter(h => h.kids).map(n => PM.namedHousehold(n.id)).find(Boolean);
  if (kidsH) {
    const id = settle(kidsH), r = id ? await tryShower(id) : { none: true };
    chk(!r.none && !r.heard.length && H.clean(), `a house with kids: ${r.none ? 'none found' : r.q.id + ' put at the ' + r.sh.use + ' by hand: ' + (r.heard.join(', ') || 'silent')}`);
  }
  // an ordinary adult in an ordinary house: the sounds do play (so the check above means something)
  let checked = false;
  for (const id of S.owned) {
    if (!G.tenantsIn(id).length) continue;
    ui.openHouse(id); await wait(500);
    if (H.clean() || !H.spots.some(s => s.use === 'shower')) continue;
    const r = await tryShower(id, x => !H.cleanP(x.id) && !H.minor(x.id));
    if (r.none) continue;
    chk(r.heard.includes('shower_curtain') && r.heard.includes('shower_off'), `an adult in an ordinary house (${r.q.id}): ${r.heard.join(', ')}`); checked = true;
    const kids = ['lg_baileys_madi', 'lg_baileys_dani'].filter(k => H.minor(k)); chk(kids.length === 2 && kids.every(k => !SH.bathOK(H, { id: k })), `under age, even in an ordinary house (${kids.join(', ')}): never a bathroom sound`); break;
  }
  if (!checked) say('  . no ordinary house with a shower to compare against');
  ui.setScreen('map'); await wait(50);

  // 7. credits: every CC BY recording's line, with links that open outside the game
  ui.openSettings(); await wait(300);
  const btn = document.getElementById('bCredits'); chk(!!btn, 'Settings: a Credits button');
  if (btn) {
    btn.click(); await until(() => document.querySelector('.credmodal'), 3000);
    const m = document.querySelector('.credmodal'), txt = m ? m.textContent : '', c = await SH.credits();
    const miss = (c.sfx_by || []).filter(l => !txt.includes(l));
    chk(m && !miss.length, `credits: all ${c.sfx_by.length} CC BY lines word for word${miss.length ? '; missing ' + miss.length : ''}`);
    const files = Object.keys(c.sfx_by_files || {}), inBuild = files.filter(f => [...all].includes(f));
    chk(inBuild.length === files.length, `credits: ${inBuild.length} CC BY files in the build, each on the list`);
    chk(SH.MUSIC.every(l => txt.includes(l)) && /CC0/.test(txt), 'credits: the instrument libraries (songs and voices) and the CC0 thank-you');
    const links = m ? [...m.querySelectorAll('a')] : [];
    chk(links.length >= c.sfx_by.length && links.every(a => a.target === '_blank' && /noopener/.test(a.rel) && /^https?:/.test(a.href)), `credits: ${links.length} links, all open outside the game`);
    chk(!/\b(Phil|Kelly|Dez|Dani|Madi|Bailey|Hannah|Alexis|Pablo|Paul White|Nibbler|Lu Lu)\b/.test(txt), 'credits: no real person from the game, nothing about Kelly');
    const cl = m && m.querySelector('.creds'), sc = cl ? cl.scrollHeight > cl.clientHeight : false; chk(sc, 'credits: a scrolling list');
    ui.closeModal();
  }
  // 8. the diner: a sound by what just happened there (a burnt one scraped off is a spatula, a lid is a pot, the bell is a counter bell)
  try {
    const DM = await import('./diner.js'); SH.patchDiner(DM); SND.swapFn(SH.dinerSwap);
    const sim = new DM.Sim({ level: 1, seed: 1, teach: false }); sim.out = [];
    const heard = []; for (const [k, n] of [['scrape', 'thwack'], ['lid', 'thwack'], ['fire', 'whoomp'], ['fog', 'whoomp'], ['ready', 'plink'], ['perfect', 'flip'], ['order', 'tap']]) { sim.emit(k, { i: 0 }); const e = sim.out[sim.out.length - 1]; if (e.k === k) heard.push(k + ' ' + n + '>' + SND.swapped(n)); }
    log.length = 0; sim.emit('coffee', {}); const cof = log.some(x => x[0] === 'play' && x[1] === 'coffee');
    SND.swapFn(null);
    chk(heard.join(',') === 'scrape thwack>spatula,lid thwack>pot,fire whoomp>fire_catch,fog whoomp>steam,ready plink>order_bell,perfect flip>spatula,order tap>tap' && cof, `the diner: ${heard.join(', ')}${cof ? ', coffee poured' : ', no coffee'}`);
  } catch (e) { chk(false, 'the diner: ' + e.message); }
  SND.scene('t', null);
  // 9. Kelly's picks (notes/round4/KELLY_SOUND_PICKS.md): her first picks, her second pick from Pepper's replacements (sfx3), only those in the build
  {
    const P = SND.picks();
    chk(P.jackpot_bell === 'none' && SND.resolve('jackpot_bell') === null, 'the jackpot bells: none of them, silent');
    const second = { door_open: 'door_open_B', door_close: 'door_close_B', door_slam: 'door_slam_C', knock: 'knock', fridge_open: 'fridge_open', fridge_close: 'fridge_close', sold: 'sold', stamp: 'stamp', jackpot: 'jackpot', monkey: 'monkey_B' };
    const w2 = Object.keys(second).filter(k => P[k] !== second[k] || !T[second[k]]);
    chk(!w2.length, `her second pick plays (${Object.keys(second).length}: ${Object.values(second).join(', ')})${w2.length ? ': not ' + w2.join(', ') : ''}`);
    const want = { tap: 'tap_A', tick: 'tick_B', flip: 'flip_B', coin: 'coin_B', nope: 'nope_B', pop: 'pop_A', text: 'text_buzz', order_bell: 'text_B', slot_payout: 'slot_payout', cheer: 'cheer_small_B', coin_pour: 'coin_pour_B', bark_small: 'bark_small_B', meow: 'meow_B', purr_loop: 'purr_loop_B', flush: 'flush_B', snore: 'snore_B', grill_loop: 'grill_loop_B', step_leaves: 'step_leaves_B', phone_type: 'phone_type_B', lapping: 'lapping_loop_B', dog_whine: 'dog_whine_B', kitten: 'kitten_B' };
    const wrong = Object.keys(want).filter(k => P[k] !== want[k]);
    chk(!wrong.length, `her picks are the ones that play (${Object.keys(want).length} checked)${wrong.length ? ': not ' + wrong.join(', ') : ''}`);
    const used = new Set(Object.values(P)), unpicked = Object.keys(T).filter(k => /(_[ABC]|_loop_B)$/.test(k) && !used.has(k));
    chk(!unpicked.length && !T.jackpot_bells && !T.text_A && !T.door_open_C && !T.monkey && !T.jackpot_B, `takes nobody picked are out of the build${unpicked.length ? ': ' + unpicked.join(', ') : ''}`);
    log.length = 0; SND.state.busy = {}; SND.levelRun(true);
    const run = log.filter(x => x[0] === 'play').map(x => x[2]);
    chk(run.includes('jackpot') && run.includes('coin_pour_B') && (run.includes('reels_spin') || run.includes('reel')) &&   /* Kelly's reels_spin, the old reel ticks if it's missing */ !run.some(k => /bell|slot_payout/.test(k)), `a level-up: ${[...new Set(run)].join(', ')}`);
    log.length = 0; SND.state.busy = {}; SND.smallWin();
    const sw = log.filter(x => x[0] === 'play').map(x => x[2]);
    chk(sw.includes('slot_payout') && !sw.includes('jackpot'), `a small win: ${[...new Set(sw)].join(', ')}`);
    // the repair games' grade stamp follows "stamp": Kelly's new stamp plays in place of their own
    log.length = 0; SND.state.busy = {};
    const fake = { Snd: { heard: [], play(n) { this.heard.push(n); } } }; SH.patchFix(fake);
    fake.Snd.play('stamp'); fake.Snd.play('stamp2'); fake.Snd.play('peel');
    const st = log.filter(x => x[0] === 'play').map(x => x[3] || x[2]);
    chk(fake.Snd.heard.join() === 'peel' && st.filter(f => /stamp/.test(f)).length === 2, `the repair games' grade stamp is her new stamp, their other sounds their own (${st.join(', ')} | ${fake.Snd.heard.join()})`);
    // Kelly's door picks in the repair games: cabinet doors shut with her door_close, the Key Ring's front door opens with her door_open,
    // and the old knock (only ever a thud) is their own thump. The breaker box's metal door stays its own
    log.length = 0; SND.state.busy = {}; fake.Snd.heard = [];
    fake.Snd.play('cabshut'); fake.Snd.play('cabshut2'); fake.Snd.play('knock'); fake.Snd._game = 'keys'; fake.Snd.play('door'); fake.Snd._game = 'breaker'; fake.Snd.play('door'); fake.Snd._game = null;
    const dr = log.filter(x => x[0] === 'play').map(x => x[2]);
    chk(/^door_close[^,]*,door_close[^,]*,door_open[^,]*$/.test(dr.join()) && fake.Snd.heard.join() === 'thump,door', `the repair games' doors are her picks, the thud their thump (${dr.join(', ')} | ${fake.Snd.heard.join()})`);
  }
  // 10. the sounds hooked up this round, on a stand-in house (the moments are the game's own: a dog at its dish, Pablo's vacuum ...)
  {
    const H = { lotId: 'snd_fake', plan: { items: [] }, t: 100, people: [], pets: [], v: { cx: 0, cy: 0 }, bottom: 999, isClose: () => true, clock: () => 12,
      roomAt: () => ({ floor: 'floor_wood' }), stairs: () => null, spot: id => H.spotList[id], spotList: {}, brokenUses: () => [], clean: () => false, cleanP: () => false, prot: () => false, minor: () => false };
    const heard = () => log.filter(x => x[0] === 'play').map(x => x[1]), step = (n = 1, dt = 0.5) => { for (let i = 0; i < n; i++) { SND.state.busy = {}; H.t += dt; SH.watch(H, dt); } };
    SND.clearScenes();
    // a dog goes to its dish: a crunch, then the water; then it zooms round and is happy: panting
    const dog = { kind: 'dog', size: 'mid', state: 'rest', act: 'idle', x: 0, y: 0, perch: null };
    H.pets.push(dog); step(); log.length = 0;
    dog.act = 'eat'; dog.perch = { kind: 'bowl' }; step(1); const crunch = heard().includes('kibble'); step(10);
    const water = SND.playing().includes('lapping');
    log.length = 0; dog.act = 'happy'; dog.perch = null; step(1);
    chk(crunch && water && heard().includes('pant') && !SND.playing().includes('lapping'), `a dog at its dish: ${crunch ? 'kibble' : 'no crunch'}, ${water ? 'then lapping' : 'no water'}; happy after: ${heard().includes('pant') ? 'panting' : 'nothing'}`);
    // a cat picked up while asleep growls; picked up again straight away, a hiss
    H.pets.length = 0; const cat = { kind: 'cat', state: 'rest', act: 'sleep', x: 0, y: 0 }; H.pets.push(cat); step();
    log.length = 0; cat.was = { act: 'sleep' }; cat.state = 'held'; step(); const g1 = heard().join();
    cat.state = 'rest'; cat.act = 'sit'; step(4); log.length = 0; cat.was = { act: 'sit' }; cat.state = 'held'; step(); const g2 = heard().join();
    chk(/cat_growl/.test(g1) && /cat_hiss/.test(g2), `a cat woken by the thumb: ${g1}; picked up again: ${g2}`);
    H.pets.length = 0;
    // Pablo vacuuming: the vacuum runs while he pushes it, winds down when he stops; mopping: the mop now and then
    const pab = { id: 'lg_pablo', state: 'walk', chore: 'vacuum', path: [[1, 1]], x: 5, y: 5, speed: 16 };
    H.people.push(pab); log.length = 0; step(2); const vac = SND.playing().includes('vacuum_loop');
    pab.state = 'act'; pab.chore = null; step(2); const off = heard().includes('vacuum_off') && !SND.playing().includes('vacuum_loop');
    pab.state = 'walk'; pab.chore = 'mop'; log.length = 0; step(12);
    chk(vac && off && heard().includes('mop'), `Pablo: ${vac ? 'the vacuum runs' : 'no vacuum'}, ${off ? 'winds down when he stops' : 'no wind-down'}, ${heard().includes('mop') ? 'the mop' : 'no mop'}`);
    // sitting down at the table to eat: knives and forks; cooking at the stove: a pot on the boil
    H.people.length = 0; H.spotList = { t1: { use: 'table' }, s1: { use: 'stove' } };
    const eater = { id: 'x1', state: 'act', spot: 't1', x: 0, y: 0 }, cook = { id: 'x2', state: 'act', spot: 's1', x: 0, y: 0 };
    log.length = 0; H.people.push(eater, cook); step(2);
    chk(heard().includes('cutlery') && SND.playing().includes('boil_loop'), `at the table: ${heard().includes('cutlery') ? 'cutlery' : 'nothing'}; at the stove: ${SND.playing().includes('boil_loop') ? 'the pot boils' : 'no pot'}`);
    // a visitor: the doorbell, never the knock Kelly turned down
    H.people.length = 0; log.length = 0; for (let i = 0; i < 6; i++) { H.people.push({ id: 'v' + i, visitor: true, state: 'walk', x: 0, y: 0 }); step(); }
    chk(heard().filter(n => /knock|doorbell/.test(n)).length >= 1 && !!SND.resolve('knock'), `visitors at the door (a knock or the doorbell, Kelly's knock picked): ${heard().filter(n => /knock|doorbell/.test(n)).join(', ')}`);
    SND.scene('house', null); SND.clearScenes();
  }
  // 11. sending a text: a few taps on the glass
  {
    G.S.energy = Math.max(G.S.energy, 5); for (const id of ['roni_tree_clue', 'roni_raccoon']) G.S.msgs.queue.push({ id, at: 'morning', day: G.S.day }); G.deliver();
    ui.openThread('roni'); await wait(400);
    const b = document.querySelector('#listPanel .reply[data-r]:not([disabled])');
    if (b) { log.length = 0; SND.state.busy = {}; b.click(); await wait(500); const n = log.filter(x => x[0] === 'play' && x[1] === 'phone_type').length; chk(n >= 3, `sending a text: ${n} taps on the glass`); }
    else say('  . no reply to send in this save (skipped)');
    ui.setScreen('map'); await wait(100);
  }
  // 12. the repair games (Rook's catch, 22 Dec): every game opened one after another, after the first tap, has all its own sounds ready.
  // Each game's list is loaded the way the game loads it (through the sound hooks), and in the end every sound fetched is decoded
  {
    const FR = await import('./fix/frame.js'); SH.patchFix(FR); FR.Snd.wake(); if (FR.Snd.out) FR.Snd.out.gain.value = 0;
    if (!FR.Snd.ctx) say('  . no audio in this browser: the repair games\' sounds not checked');
    else { FR.Snd.load(FR.SFX); const R = [], bad2 = [];
      for (const id of ['wallpaper', 'breaker', 'demo', 'drive', 'couch', 'wash', 'cabs', 'keys', 'pipes', 'floor', 'gutters', 'fence', 'shingles']) {
        let M; try { M = await import('./fix/' + id + '.js'); } catch (e) { bad2.push(id + ' would not load'); continue; }
        if (M.load) await M.load(); let L = M.SOUNDS; if (!L) { try { L = (await import('./fix/' + id + '_sim.js')).SFX; } catch (e) {} } L = L || [];
        for (let i = 0; i < 60 && !L.every(n => FR.Snd.buf[n]); i++) await wait(100);
        const miss = L.filter(n => !FR.Snd.buf[n]); R.push(`${id} ${L.length - miss.length}/${L.length}`); if (miss.length) bad2.push(`${id}: ${miss.join(' ')}`);
      }
      const all = Object.keys(FR.Snd.raw || {}); for (let i = 0; i < 60 && !all.every(n => FR.Snd.buf[n]); i++) await wait(100);
      const silent = all.filter(n => !FR.Snd.buf[n]);
      chk(!bad2.length && !silent.length, `the repair games opened one after another: every sound ready (${R.join(', ')}; ${all.length - silent.length} of ${all.length} decoded${silent.length ? '; silent: ' + silent.join(' ') : ''}${bad2.length ? '; ' + bad2.join(' | ') : ''})`);
    }
  }
  say(bad.length ? `SNDCHECK FAIL (${bad.length}): ${bad.join(' | ')}` : 'SNDCHECK PASS');
}
