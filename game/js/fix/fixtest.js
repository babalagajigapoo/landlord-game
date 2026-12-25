// Fix It Up tests in the real game (Kip): ?test=fixflow fixes one house start to finish by Me, Bob and Steve, reloading in the
// middle of each, then loads an old save. ?test=fixshot&shot=chip|card|pick|game|stamp|room|report|panel|box|pete leaves a screen up
// for a picture. Reloading = the save written to this phone and read back into a fresh game, the same path the page takes on a reload.
import * as G from '../game.js';
import * as store from '../store.js';
import * as FX from './fixup.js';
import * as LK from './looks.js';
import * as FK from '../folk.js';
import * as NC from '../newcomers.js';
import { _speaker, _words, _kidsAtHome, _outdoor, retime, clockText, gameClock, looksFor } from '../ui_fix.js';
import { hasAnim } from '../sprites.js';
import * as LL from './lulu.js';
import * as UK from '../uikit.js';
import { SP } from '../sprites.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms = 20000) => { for (let t = 0; t < ms; t += 50) { const r = fn(); if (r) return r; await wait(50); } return null; };
const $ = s => document.querySelector(s);

export async function run(name, ui, map, house, params, logEl) {
  const out = [], bad = [], live = t => { logEl.classList.remove('hidden'); logEl.textContent += '. ' + t + '\n'; }, say = t => { out.push(t); live(t); }, chk = (ok, what) => { if (!ok) { bad.push(what); live('PROBLEM ' + what); } return ok; };
  const S = () => G.S, H = id => FX.rec(id);
  const reload = async (id) => { G.save(); const back = JSON.parse(JSON.stringify(store.load())); G.loadGame(back); ui.refresh && ui.refresh(); if (id) { ui.openHouse(id); await wait(400); } };
  const closeAll = () => { const o = document.getElementById('overlay'); o.className = 'hidden'; o.classList.add('hidden'); };
  // the game, played by a stand-in: the round ends at once with this score (the frame, the stamp and everything around it are real)
  const autoplay = (q, mistakes) => ({ skipIntro: true, quick: true, onView: (v, sim) => { const sc = sim.score.bind(sim); sim.score = () => { const s = sc(); return Object.assign(s, { q, mistakes }); }; if (sim.p && !sim.from) sim.from = Object.assign({}, sim.p); sim.over = true; } });
  const clickDone = async () => { const b = await until(() => $('#fixroot [data-go="done"]')); if (b) b.click(); await until(() => !$('#fixroot')); await wait(300); };
  const show = () => { logEl.classList.remove('hidden'); logEl.style.background = bad.length ? 'rgba(120,0,0,.88)' : 'rgba(0,80,0,.85)'; logEl.textContent += `${name.toUpperCase()} ${bad.length ? 'FAIL' : 'PASS'}\n` + out.join('\n') + (bad.length ? '\nPROBLEMS:\n  ' + bad.join('\n  ') : '') + '\n'; };
  try {
    if (!chk(FX.on, 'Fix It Up is off (no rules file?)')) return show();
    let id = 'elm_1'; const id2 = 'elm_5';
    if (name === 'fixhonor') { const T = await import('./honortest.js'); await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return show(); }   // honor's robots
    if (name === 'fixgrab') { const T = await import('./grabtest.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // hanging under the thumb
    if (name === 'fixhonor3') { const T = await import('./honor3test.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }
    if (name === 'fixscreens') { const T = await import('./screenstest.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // the screen rework (Kip)
    if (name === 'fixnine') { const T = await import('./ninetest.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // round 9: the nine fix-up games (Kip)
    if (name === 'fixshifts') { const T = await import('./ninetest.js'); const r = await T.runShifts(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // the shifts (Kip)
    if (name === 'fixmoments') { const T = await import('./ninetest.js'); const r = await T.runMoments(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // the big moments (Kip)
    if (name === 'fixrepair') { const T = await import('./repairtest.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // round 8: the eight repairs on Me (Kip)
    if (name === 'fixmix') { const T = await import('./mixtest.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // the sound sliders (Kip)
    if (name === 'fixcheap') { const T = await import('./cheaptest.js'); await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return show(); }   // Northside's cheap house (Kip)
    if (name === 'fixcedar') { const T = await import('./cvtest.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // Cedarvale's new builds (Kip)
    if (name === 'fixhoods') { const T = await import('./hoodtest.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }   // neighborhoods (Kip, the climb)
    if (name === 'fixhonor4') { const T = await import('./honor4test.js'); const r = await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }
    if (name === 'fixhonormap') { const T = await import('./honormaptest.js'); const r = await T.map(name, ui, map, house, params, logEl, out, bad, chk, say); return r === 'pic' ? null : show(); }
    if (name === 'fixhonorrules') { const T = await import('./honortest.js'); await T.rules(name, ui, map, house, params, logEl, out, bad, chk, say); return show(); }
    if (name === 'fixelm') { const T = await import('./nametest.js'); await T.run(name, ui, map, house, params, logEl, out, bad, chk, say); return params.get('pic') ? null : show(); }   // Dogwood: no Elm on screen, ever
    if (name === 'fixflow') {      // a bigger house, so doing the walls yourself takes more than one round (and a reload lands in the middle)
      const big = G.D.map.lots.find(l => FX.isHouse(l.id) && !G.owned(l.id) && (l.beds || 0) >= 3 && /^elm_|^chestnut_/.test(l.id));
      if (big) { S().sale[big.id] = 100; G.buy(big.id); id = big.id; }
    }
    S().cash = 20000; S().energy = 10; S().maxEnergy = 12;
    if (name === 'fixflow') {
      // ---- the starting grades, value and rent: steady, near the map's
      const r0 = FX.report(id); say(`start: ${id} ${r0.parts.map(p => p.part + ' ' + p.grade).join(', ')}; worth ${r0.value} (map ${r0.mapValue}), rent ${r0.rent} (map ${r0.mapRent})`);
      const rentsBefore = Object.fromEntries(G.tenantsIn(id).map(t => [t, G.rentOf(t)]));
      // ---- 1. Me: the walls, by Wallpaper, one round a day, reloading between rounds
      ui.openHouse(id); await wait(600);
      const liv = house.rooms.find(r => FX.kindOfRoom(r) === 'living') || house.rooms[0]; ui.onTapRoom(liv); await wait(200);
      chk(!!$('#fixChip') && !$('#fixChip').classList.contains('hidden'), 'no chip after tapping a room'); $('#fixChip').click(); await wait(300);
      chk(!!$('.fixcard'), 'no Fix it up card'); const c0 = FX.choices(id, 'walls');
      chk(c0.me && c0.me.game === 'wallpaper', 'Me is not offered for the walls'); chk(!!FX.choices(id, 'kitchen').me && !!FX.choices(id, 'outside').me, 'Me not offered on the kitchen or outside');
      chk(!!FX.choices(id, 'wiring').me, 'Me not offered for the wiring');
      const rounds = c0.me.rounds, cash0 = S().cash; say(`me: walls ${c0.grade}, ${rounds} round(s) at ${c0.me.energy} energy, materials $${c0.me.price}, best by hand ${c0.me.best}`);
      const papers = [];
      for (let k = 1; k <= rounds; k++) {
        const e0 = S().energy; ui.fixTest = autoplay(90 - k, 0);
        ui.fixRoom = { id: liv.id, kind: 'living', r: liv };
        ui.fixMe(id, 'walls', 'living'); const go = await until(() => $('#fxpGo')); chk(!!go, 'no paper picker'); if (!go) break;
        const sw = document.querySelectorAll('.fxsw .fxs'); if (sw[k]) sw[k].click(); await wait(100); go.click();
        await until(() => $('#fixroot')); await clickDone();
        const w = (S().fix[id] || {})[liv.id]; papers.push(w && w.wall);
        chk(S().energy === e0 - c0.me.energy, `round ${k}: energy ${e0} -> ${S().energy}`); chk(w && /^wall_wp_/.test(w.wall), `round ${k}: no paper saved on ${liv.id}`);
        const h = H(id), mid = h.work && h.work.walls; say(`  round ${k}: paper ${w && w.wall}, ${mid ? 'work ' + mid.got.join('') + ' of ' + mid.rounds.length : 'part done: walls ' + FX.P.gradeAt(h, 'walls')}`);
        await reload(id);
        const r2 = house.byRoom[liv.id]; chk(r2 && r2.wall === (w && w.wall), `after the reload the room shows ${r2 && r2.wall}, saved ${w && w.wall}`);
        if (k < rounds) { const again = FX.diyBegin(id, 'walls'); chk(!again.ok && again.why === 'dry', 'a second round the same day was allowed'); G.nextDay(); await wait(100); S().energy = 10; }
      }
      const hw = H(id); chk(hw.by.walls === 'me' && !(hw.work || {}).walls, 'walls not finished by me'); chk(S().cash === cash0 - c0.me.price, `materials: paid ${cash0 - S().cash}, want ${c0.me.price}`);
      const mem = G.tenantsIn(id).map(t => (S().tenants[t].fixMem || []).length); say(`me done: walls ${FX.P.gradeAt(hw, 'walls')} (${papers.join(', ')}); tenants remember ${mem.join(',')} job(s)`);
      chk(!mem.length || mem.every(n => n >= 1), 'a tenant does not remember the walls');
      // quit on the start card gives the energy and the materials back
      { const e0 = S().energy, m0 = S().cash; ui.fixTest = { quitStart: true }; let quitOk = false;
        ui.fixRoom = null; const p = ui.fixRound(id, 'wiring', 'house', {}); const q = await until(() => $('#fixroot [data-go="quit"]'), 8000); if (q) { q.click(); quitOk = true; } await p; await wait(200);
        chk(quitOk && S().energy === e0 && S().cash === m0 && !(H(id).work || {}).wiring, `quit on the start card: energy ${e0}->${S().energy}, cash ${m0}->${S().cash}, found quit ${quitOk}`); say(`quit on the start card: energy and materials back ${S().energy === e0 && S().cash === m0}`); }
      // the Breaker Box, one round, with a mistake: no S+ whatever the score
      ui.fixTest = autoplay(100, 1); S().energy = 10; ui.fixRoom = null; { const p = ui.fixRound(id, 'wiring', 'house', {}); await until(() => $('#fixroot')); await clickDone(); await p; } await wait(200);
      { const w = (H(id).work || {}).wiring, by = H(id).by.wiring; chk(by === 'me' || (w && w.got.length === 1 && w.rounds.length > 1), 'wiring: one round neither finished it nor left it part done'); }
      say(`me: wiring ${FX.P.gradeAt(H(id), 'wiring')} by ${H(id).by.wiring || '(not done yet, more rounds to go)'}; work ${JSON.stringify((H(id).work || {}).wiring || null)}; toasts: ${[...document.querySelectorAll('#toasts .toast')].map(t => t.textContent).join(' | ')}`);
      // rent waits for the lease: the sitting tenants pay what they signed for
      const rentsAfter = Object.fromEntries(G.tenantsIn(id).map(t => [t, G.rentOf(t)])); say(`rent while the lease runs: before ${JSON.stringify(rentsBefore)}, after ${JSON.stringify(rentsAfter)} (switch: waits ${FX.rules().switches.rent_waits_for_lease})`);
      if (FX.rules().switches.rent_waits_for_lease && !FX.rules().switches.rent_now_share) chk(JSON.stringify(rentsBefore) === JSON.stringify(rentsAfter), 'rent moved before the lease came up');
      const t0 = G.tenantsIn(id)[0]; if (t0) { const was = G.rentOf(t0); FX.renewed([t0], []); say(`  ${t0} at renewal: ${was} -> ${G.rentOf(t0)} (house rent ${FX.rentFor(id)}, map ${FX.report(id).mapRent})`); }
      // ---- 2. Bob: the kitchen. He's there today; reload; if he made it worse, the half-price offer is still there
      ui.openHouse(id2); await wait(400);
      const kb = FX.choices(id2, 'kitchen'); ui.openFix(id2, 'kitchen', 'kitchen'); await wait(200);
      const bb = $('[data-book="bob"]'); chk(!!bb, 'no Book Bob button'); const m1 = S().cash; bb && bb.click(); await wait(300);
      const hb = H(id2); chk(hb.by.kitchen === 'bob' && S().cash === m1 - kb.crews.bob.price, `bob: by ${hb.by.kitchen}, paid ${m1 - S().cash} want ${kb.crews.bob.price}`);
      const redo = hb.redo.kitchen; await reload(id2); const hb2 = H(id2);
      say(`bob: kitchen ${kb.grade} -> ${FX.P.gradeAt(hb2, 'kitchen')}${redo ? ', worse: redo offered for $' + redo.price : ''}; after reload by ${hb2.by.kitchen}${hb2.redo.kitchen ? ', offer kept' : ''}`);
      chk(hb2.by.kitchen === 'bob' && !!hb2.redo.kitchen === !!redo, 'Bob lost after the reload');
      if (redo) { closeAll(); ui.openFix(id2, 'kitchen', 'kitchen'); await wait(200); const rb = $('[data-redo]'); chk(!!rb, 'no redo button'); rb && rb.click(); await wait(200); say(`  bob again: kitchen ${FX.P.gradeAt(H(id2), 'kitchen')}, no offer now ${!H(id2).redo.kitchen}`); }
      // ---- 3. Steve: the roof. Comes tomorrow, 1 to 2 days; reload every day in between
      closeAll(); const ks = FX.choices(id2, 'roof'); ui.openFix(id2, 'house', 'roof'); await wait(200); const sb = $('[data-book="steve"]'); chk(!!sb, 'no Book Steve button'); sb && sb.click(); await wait(200);
      const due = (H(id2).booked || {}).roof; chk(due && due.who === 'steve', 'Steve not booked'); say(`steve: roof ${ks.grade}, $${ks.crews.steve.price}, done day ${due && due.done} (today ${S().day})`);
      for (let k = 0; k < 4 && H(id2).by.roof !== 'steve'; k++) { await reload(id2); chk(!!((H(id2).booked || {}).roof) || H(id2).by.roof === 'steve', 'the booking was lost in a reload'); G.nextDay(); await wait(100); }
      const news = (S().news || []).map(n => n.text).filter(t => /Steve finished/.test(t));
      chk(H(id2).by.roof === 'steve', 'Steve never finished'); say(`  steve finished on day ${H(id2).at.roof}: roof ${FX.P.gradeAt(H(id2), 'roof')}; paper says "${news[0] || '(not in today\'s paper)'}"`);
      // ---- 4. a repair card on a part: fixed well takes off wear; the card's part is known for every card
      const unknown = FX.allCards().filter(k => !FX.partOfProblem(k)); chk(!unknown.length, 'cards with no part: ' + unknown.join(','));
      // ---- 5. an old save: no Fix It Up in it at all. Every owned house gets its parts, nothing else changes, rents stay put
      const old = JSON.parse(JSON.stringify(S())); delete old.fix; for (const t in old.tenants) { for (const k of ['fk0', 'fk', 'fkDay', 'fkHouse', 'fixMem']) delete old.tenants[t][k]; }
      const before = { cash: old.cash, owned: old.owned.slice(), day: old.day };
      G.loadGame(JSON.parse(JSON.stringify(old))); const oldRents = {}; for (const t in S().tenants) if (S().tenants[t].house && G.owned(S().tenants[t].house)) oldRents[t] = G.rentOf(t);
      const allIn = S().owned.filter(FX.isHouse).every(x => H(x) && Object.keys(H(x).p).length >= 9);
      chk(allIn, 'an owned house has no parts after an old save'); chk(S().cash === before.cash && S().day === before.day && S().owned.join() === before.owned.join(), 'the old save changed');
      await reload(id); const again = {}; for (const t in oldRents) again[t] = G.rentOf(t); chk(JSON.stringify(oldRents) === JSON.stringify(again), 'old-save rents moved on a reload');
      say(`old save: ${S().owned.length} houses, all with parts ${allIn}; cash and day the same; rents steady over a reload`);
      G.nextDay(); await wait(200); say(`a day later: day ${S().day}, no errors`);
      return show();
    }
    // ---- an old phone save: made by the phone's own game (the real build, 40 days by robot: test/fixtures/phone_old.json), then a
    // save from this game with a pet and the home, with every Fix It Up thing taken out. Everything must come through unchanged.
    // ---- Demolition Day at a house with children: everybody is out in the yard before the hammer comes out, and stays there.
    // Fails if a child is inside, or anywhere near the hammer, at any moment of the round. ?shot=house|game leaves it up for a picture
    if (name === 'fixyard') {
      const shot = params.get('shot'), which = params.get('who') || 'both', H = house, results = [];
      // the only children drawn in the game are Dani and Madi; a named household with "kids": true has its children offscreen
      const kidHouse = () => { const N = ((FK.PM.PM || {}).named || []).filter(h => h.kids); for (const n of N) { const h = FK.PM.namedHousehold(n.id); if (!h) continue;
          const l = G.D.map.lots.find(x => FX.isHouse(x.id) && !G.owned(x.id) && (x.beds || 1) === 2 && !G.tenantsIn(x.id).length && G.D.floorplans && G.D.floorplans.plans[x.id]); if (!l) return null; S().sale[l.id] = 1; G.buy(l.id); FK.join(h); FK.keep(h); NC.settleIn(h, l.id); return l.id; } return null; };
      const bailey = () => { const bh = FK.PM.legendHousehold('baileys', S().day), free = x => FX.isHouse(x.id) && !G.owned(x.id) && !G.tenantsIn(x.id).length && G.D.floorplans && G.D.floorplans.plans[x.id], l = G.D.map.lots.find(x => free(x) && (x.beds || 1) >= 3) || G.D.map.lots.find(x => free(x) && (x.beds || 1) >= 2); S().sale[l.id] = 1; G.buy(l.id); FK.join(bh); FK.keep(bh); NC.settleIn(bh, l.id); return l.id; };
      const kidsOf = lot => G.tenantsIn(lot).filter(t => G.cast(t).child);
      const watch = (lot, when) => { const kit = H.rooms.find(r => FX.kindOfRoom(r) === 'kitchen'); for (const t of kidsOf(lot).length ? kidsOf(lot) : G.tenantsIn(lot)) { const p = H.people.find(q => q.id === t); if (!p) continue; const r = H.roomAt(p.x, p.y);
          const near = kit ? Math.hypot(Math.max(kit.x - p.x, 0, p.x - (kit.x + kit.w)), Math.max(kit.y - p.y, 0, p.y - (kit.y + kit.h))) : 99;
          if (!(r && r.out) || p.y <= H.bottom || near < 12) bad.push(`${lot} ${when}: ${G.cast(t).name} is ${r && r.out ? 'outside but' : 'inside'} ${Math.round(near)} px from the kitchen`); } };
      const one = async (lot, label) => {
        if (params.get('clock')) S().clock = +params.get('clock'); ui.openHouse(lot); await wait(900); S().energy = 10; S().cash = 20000; let sim = null, view = null;
        const insideAtStart = kidsOf(lot).filter(t => { const p = H.people.find(q => q.id === t); return p && p.y <= H.bottom; }).map(t => G.cast(t).name);
        ui.fixTest = { skipIntro: true, yardMs: shot === 'house' ? 600000 : 400, onView: (v, sm) => { view = v; sim = sm; } };
        const pr = ui.fixRound(lot, 'kitchen', 'house', {});
        if (shot === 'house') { await until(() => H.yardHold && H.people.every(p => p.state === 'wait'), 8000); await wait(700); watch(lot, 'in the yard'); say(`${label}: ${H.people.map(p => G.cast(p.id).name + (G.cast(p.id).child ? ' (kid)' : '') + ' ' + (p.y > H.bottom ? 'yard' : 'INSIDE')).join(', ')}`); window.__freeze = true; return 'held'; }
        await until(() => sim, 12000); chk(!!sim, label + ': the game never started'); chk(_kidsAtHome(lot), label + ': not seen as a house with children');
        watch(lot, 'the hammer comes out');
        if (view) { view.tool = 'hammer'; } await wait(1500); watch(lot, 'a second later');
        const who = sim && sim.who; chk(!who || !G.cast(who === 'dez' ? G.tenantsIn(lot).find(t => /dez/.test(t)) || who : who).child, label + ': a child is the one taking a turn');
        chk(!sim || sim.turned || who === 'dez', label + ': somebody other than Dez may still come in for a turn');
        results.push(`${label}: kids ${kidsOf(lot).map(t => G.cast(t).name).join(', ') || '(offscreen)'}; everybody ${H.people.map(p => G.cast(p.id).name + ' ' + (p.y > H.bottom ? 'yard' : 'INSIDE')).join(', ')}; inside at first: ${insideAtStart.join(', ') || 'none'}; in the yard when the hammer came out: ${kidsOf(lot).every(t => { const p = H.people.find(q => q.id === t); return !p || p.y > H.bottom; })}; the game's tenant: ${who || 'nobody'}; turns left to others: ${sim && !sim.turned}`);
        if (shot === 'game') { window.__freeze = true; return 'held'; }
        for (let k = 0; k < 6; k++) { await wait(500); watch(lot, 'during the round'); }
        const q = $('#fixroot [data-go="quit"]') || $('#fixroot .fx-pause'); if (sim) { sim.over = true; } await until(() => $('#fixroot [data-go="done"]'), 6000); const d = $('#fixroot [data-go="done"]'); d && d.click(); await pr; await wait(600);
        const back = kidsOf(lot).filter(t => H.people.some(p => p.id === t && p.y > H.bottom)); say(`${label}: after the round everybody's back inside ${!back.length}`); chk(!back.length && !H.yardHold, label + ': people left on the lawn after the round');
      };
      if (which !== 'baileys') { const k = kidHouse(); chk(!!k, 'no house with kids'); if (k && await one(k, 'a family with kids') === 'held') return; }
      if (which !== 'kids') { const b = bailey(); if (await one(b, "the Baileys'") === 'held') return; }
      for (const r of results) say(r);
      return show();
    }
    // ---- is a wreck worth fixing? The cheapest wreck, rough and tired house, each fixed several ways from the same start (real game
    // calls: buying, rounds by hand at an ordinary score, Steve's real odds, wear, days passing). Averaged over four seeds.
    if (name === 'fixwreck') {
      const P = FX.P, snap = JSON.stringify(S()), seeds = [11, 22, 33, 44], Q = +(params.get('q') || 75), MIS = +(params.get('mis') || 1);
      const cheapest = cond => G.D.map.lots.filter(l => FX.isHouse(l.id) && !G.owned(l.id) && l.condition === cond && !G.tenantsIn(l.id).length && l.kind !== 'apartment').sort((a, b) => G.priceOf(a.id) - G.priceOf(b.id))[0];
      const handParts = ['walls', 'wiring', 'kitchen', 'outside'];
      const plan = (lot, mode, seed, kit) => {
        G.loadGame(JSON.parse(snap)); S().seed = seed; S().cash = 100000; S().level = Math.max(S().level || 1, 2); const price = G.priceOf(lot.id); S().sale[lot.id] = price; G.buy(lot.id);
        const r0 = FX.report(lot.id), c0 = S().cash, d0 = S().day; let energy = 0, rounds = 0, steve = 0, kitCost = 0;
        if (kit) { const k0 = S().cash; for (const f of ['walls', 'wood', 'yard', 'power']) { const L = FX.K.learn(S()); for (let n = 0; n < 4 && !FX.K.fam(L, f).clsDone; n++) { S().energy = 12; FX.classGo(f); G.nextDay(); } FX.kitBuy(f, 'own'); } kitCost = k0 - S().cash; }
        const parts = P.partsOf(lot), d1 = S().day;
        for (let d = 0; d < 80; d++) {
          S().energy = S().maxEnergy || 10; let busy = false;
          for (const part of parts) {
            const h = H(lot.id), c = FX.choices(lot.id, part), byHand = mode === 'hand' || (mode === 'mixed' && handParts.includes(part));
            if (byHand && c.me) { const bi = P.gi(c.me.best), cur = P.gi(c.grade); if (c.work || (bi > cur && !h.by[part])) { busy = true; if (S().energy >= c.me.energy) { const b = FX.diyBegin(lot.id, part); if (b.ok) { G.spendEnergy(b.energy); energy += b.energy; rounds++; FX.diyRoundDone(lot.id, part, b.game, Q, MIS); } } } continue; }
            if (mode === 'hand') continue;
            if ((h.booked || {})[part]) { busy = true; continue; }
            if (h.by[part] === 'steve') continue;
            const cr = c.crews.steve; if (cr && !cr.useless && P.gi(c.grade) < P.gi('B')) { const r = FX.bookCrew(lot.id, part, 'steve', { noSpecial: true }); if (r.ok) { steve++; busy = true; } }
          }
          if (!busy) break; G.nextDay();
        }
        const r1 = FX.report(lot.id), spent = c0 - S().cash, gain = r1.rent - r0.rent;
        return { price, rent0: r0.rent, rent1: r1.rent, val0: r0.value, val1: r1.value, look: r1.look, avg: r1.avg, spent, kitCost, days: S().day - d1, energy, rounds, steve, payback: gain > 0 ? spent / gain : 9999 };
      };
      const avg = rs => { const o = {}; for (const k of Object.keys(rs[0])) o[k] = typeof rs[0][k] === 'number' ? Math.round(rs.reduce((a, r) => a + r[k], 0) / rs.length * 10) / 10 : rs[0][k]; return o; };
      const town = cond => G.D.map.lots.filter(l => FX.isHouse(l.id) && !G.owned(l.id) && l.condition === cond && !G.tenantsIn(l.id).length && l.kind !== 'apartment' && !/^acres_/.test(l.id)).sort((a, b) => G.priceOf(a.id) - G.priceOf(b.id))[0];
      for (const [cond, lot] of [['wreck', cheapest('wreck')], ['wreck (town)', town('wreck')], ['rough (town)', town('rough')], ['tired (town)', town('tired')]]) { if (!lot) continue;
        for (const [mode, kit] of [['hand', false], ['hand', true], ['steve', false], ['mixed', false], ['mixed', true]]) {
          const a = avg(seeds.map(sd => plan(lot, mode, sd, kit)));
          say(`${cond} ${lot.id} ($${a.price}): ${mode}${kit ? ' +classes+own kits ($' + a.kitCost + ')' : ''}: spent $${a.spent} (${a.steve} Steve jobs, ${a.rounds} rounds, ${a.energy} energy), ${a.days} days; rent $${a.rent0} -> $${a.rent1}, worth $${a.val0} -> $${a.val1}, looks ${a.look} (${a.avg}); pays back in ${a.payback >= 9999 ? 'never' : a.payback.toFixed(1) + ' weeks'}; worth gain minus cost $${Math.round(a.val1 - a.val0 - a.spent)}`); } }
      G.loadGame(JSON.parse(snap)); return show();
    }
    // ---- Lu Lu's painting scene (js/fix/lulu.js): before and after her story, skipped half way, left half way, reduced motion,
    // the real people's houses, and never two of her. ?shot=before|after|still|clean&at=seconds leaves the scene up for a picture
    if (name === 'fixlulu') {
      const shot = params.get('shot'), at = params.get('at'), Hv = house, P = FX.P;
      const gone = on => { S().legends = S().legends || {}; S().legends.gone = S().legends.gone || {}; if (on) S().legends.gone.lulu = S().day; else delete S().legends.gone.lulu; };
      const freeLot = beds => G.D.map.lots.find(x => FX.isHouse(x.id) && !(typeof fits !== 'undefined' && fits.includes(x.id)) && !G.owned(x.id) && (x.beds || 1) >= beds && !G.tenantsIn(x.id).length && G.D.floorplans && (G.D.floorplans.plans[x.id] || (G.D.floorplans.types || {})[x.type]));
      const cardUp = () => { const o = $('#overlay'); return !!(o && !o.classList.contains('hidden') && o.querySelector('.fixcard')); };
      const settle = (h, beds) => { const l = freeLot(beds) || freeLot(1); S().sale[l.id] = 1; G.buy(l.id); FK.join(h); FK.keep(h); NC.settleIn(h, l.id); return l.id; };
      const watch = { bad: [], beats: new Set(), maxLulu: 0, maxT: 0 };
      const look = () => { const N = LL.NOW; if (!N || N.done) return; watch.maxT = Math.max(watch.maxT, N.t); if (N.beat) watch.beats.add(N.beat); if (N.dbeat) watch.beats.add(N.dbeat);
        const home = Hv.people.filter(p => !p.hidden && /^lulu/.test(Hv.sprId(p))).length; watch.maxLulu = Math.max(watch.maxLulu, N.drawn + home);
        if (N.t > 0) for (const p of Hv.people) { if (p.hidden || p.me) continue; const r = Hv.roomAt(p.x, p.y); if (r && r.id === N.room) watch.bad.push(`${G.cast(p.id).name} in the room at ${N.t.toFixed(1)}s`); if (p.state === 'held') watch.bad.push(`${G.cast(p.id).name} picked up`); } };
      // book Dremo through the real card; resolves when the fix card is back (or the player left)
      const book = async (lot, part, kind, o = {}) => {
        S().fix.special = { last: -99 }; S().cash = 30000; S().energy = 10; const h = H(lot); if (h.p[part] != null) { h.p[part] = h.top[part] = P.pointsFor('C'); delete (h.booked || {})[part]; delete (h.work || {})[part]; }
        ui.openHouse(lot); await wait(700); if (o.room) ui.fixRoom = Hv.rooms.find(r => FX.kindOfRoom(r) === o.room) || null;
        const offer = FX.specialFor(lot, part, 0); if (!chk(offer && offer.crew === 'dremo', `no Dremo for ${part} at ${lot}`)) return null;
        ui.fixSpecial(lot, part, kind, offer); await wait(150); const t0 = performance.now(); $('#spYes').click();
        await until(() => LL.NOW && LL.NOW.id === lot && (LL.NOW.t > 0 || LL.NOW.done), 9000);
        if (o.during) await o.during();
        while (LL.NOW && !LL.NOW.done && performance.now() - t0 < 30000) { look(); await wait(100); }
        await until(() => cardUp() || o.leave, 4000); await wait(300);
        return { secs: (performance.now() - t0) / 1000, N: Object.assign({}, LL.NOW), grade: P.gradeAt(H(lot), part), card: cardUp(), cover: !!$('#luluCover'), restored: !Object.prototype.hasOwnProperty.call(Hv, 'draw') && !Object.prototype.hasOwnProperty.call(Hv, 'goDo') };
      };
      // houses with a room the walls scene fits in (most do; bathrooms never: the shower, toilet and sink cover the wall)
      const fits = []; for (const l of G.D.map.lots.filter(l => FX.isHouse(l.id) && !G.owned(l.id) && !G.tenantsIn(l.id).length && (l.beds || 1) >= 2 && G.D.floorplans && (G.D.floorplans.plans[l.id] || (G.D.floorplans.types || {})[l.type]))) { Hv.open(l.id); if (Hv.rooms.some(q => !q.out && LL.wallPlan(Hv, q).ok)) fits.push(l.id); if (fits.length >= 6) break; }
      const settleAt = (h, lid) => { S().sale[lid] = 1; G.buy(lid); FK.join(h); FK.keep(h); NC.settleIn(h, lid); return lid; };
      const fam = n => FK.PM.makeHousehold(FK.PM.nextSeed(4242, n), { beds: 2 });
      const lot = settleAt(fam(1), fits[0]);
      say('houses the scene fits in: ' + fits.join(', '));
      if (params.get('dbg')) { for (const lid of ['elm_1', 'elm_2', 'elm_3']) { Hv.open(lid); for (const r of Hv.rooms.filter(q => !q.out)) { const W = LL.wallPlan(Hv, r);
          say(`${lid}/${r.id} x${r.x} y${r.y} w${r.w} h${r.h} face${r.face} wall ${r.wall}: stretch ${JSON.stringify(W.stretch)} blocks ${W.block.map(b => b[2] + ' ' + Math.round(b[0]) + '-' + Math.round(b[1])).join(', ')}`);
          for (const it of Hv.plan.items.filter(it => (it.room === r || (it.room && it.room.id === r.id)) && !it.mess && it.layer !== 'floor')) say(`   ${it.k} ${it.layer} x${it.x} y${it.y} w${it.w} h${it.h}`); } } return show(); }
      if (shot) {   // a picture at one moment
        if (shot === 'after') gone(true); else gone(false);
        if (shot === 'still') UK.setPrefs({ motion: false });
        let L = shot === 'after' ? settleAt(fam(2), fits[1]) : lot; if (shot === 'clean') L = settle(FK.PM.legendHousehold('hannah', S().day), 2);
        if (shot === 'lulu') { gone(false); const h = FK.PM.legendHousehold('lulu', S().day); L = settleAt(h, fits[5]); }
        ui.fixTest = Object.assign(ui.fixTest || {}, { lulu: at != null && shot !== 'reveal' ? { at: +at } : {} });
        ui.openHouse(L); await wait(700); const part = params.get('part') || 'walls', room = ui.luluRoom(L, part, part === 'bathroom' ? 'bathroom' : 'house');
        const pr = LL.play(ui, L, room, room && FX.kindOfRoom(room)); await until(() => LL.NOW && LL.NOW.t > 0 || (LL.NOW && /clean|result/.test(LL.NOW.mode)), 8000); await wait(400);
        if (shot === 'reveal') { await until(() => LL.NOW.done, 20000); await wait(250); }
        say(`${shot} at ${at}: ${LL.NOW && LL.NOW.mode} "${LL.NOW && LL.NOW.beat}" Lu Lus drawn ${LL.NOW && LL.NOW.drawn}, at home ${Hv.people.filter(p => !p.hidden && /^lulu/.test(Hv.sprId(p))).length}`);
        window.__freeze = true; return;
      }
      const tell = (what, r) => say(`${what}: ${r ? `${r.N.mode}, ${r.secs.toFixed(1)} s, played to ${r.N.t.toFixed(1)} s, skipped ${r.N.skipped}, left ${r.N.left}, walls/bath now ${r.grade}, fix card ${r.card}` : 'no run'}`);
      // 1. before her story: the whole scene, walls in the living room
      gone(false); let r = await book(lot, 'walls', 'living', { room: 'living' }); tell('before', r);
      chk(r && r.N.mode === 'before' && !r.N.skipped && r.N.t >= LL.LEN.before - 0.2 && r.secs >= 8 && r.secs <= 15, 'before: not a whole scene of about 10 s');
      chk(r && r.grade === 'S+' && r.card && !r.cover && r.restored, 'before: job, card or tidy-up wrong after the scene');
      for (const b of ['Dremo rolls', 'turns away for more', 'Lu Lu drops in, painting', 'Lu Lu drops in, gone', 'he looks round: nobody', 'Lu Lu again, a bigger patch, painting', 'Lu Lu does the rest, painting', 'he turns round to a finished wall']) chk(watch.beats.has(b), 'before: never saw ' + b);
      say('beats seen: ' + [...watch.beats].join(' | ')); say(`room ${r && r.N.room}, new wall ${r && r.N.wall}, stretch ${JSON.stringify(r && r.N.stretch)}, pulled out from the wall: ${(r && r.N.moved || []).join(', ') || 'nothing'}`); chk(r && r.N.wall && (S().fix[lot] || {})[r.N.room] && S().fix[lot][r.N.room].wall === r.N.wall && S().fix[lot][r.N.room].crew === 'dremo' && !LL.playerWall(lot, r.N.room), 'the new wall was not kept (as Dremo\'s, not the player\'s)');
      // 2. after her story: side by side, in the bathroom
      gone(true); closeAll(); const lotB = settleAt(fam(2), fits[1]); r = await book(lotB, 'walls', 'house'); tell('after', r);
      chk(r && r.N.mode === 'after' && r.N.t >= LL.LEN.after - 0.2 && r.grade === 'S+' && r.card, 'after: not the side-by-side scene');
      chk(watch.beats.has('side by side: she does the top') && watch.beats.has('she moves the ladder') && watch.beats.has('she points at the spot he missed') && watch.beats.has('he gets it'), 'after: no side by side, ladder or pointing');
      // 3. skipped half way: the job's done, the card's back
      gone(false); closeAll(); S().day += 8; const lotC = settleAt(fam(3), fits[2]); r = await book(lotC, 'walls', 'house', { during: async () => { await until(() => LL.NOW.t > 4, 8000); const c = $('#luluCover'); c && c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } }); tell('skipped', r);
      chk(r && r.N.skipped && r.N.t < 6 && r.grade === 'S+' && r.card && !r.cover && r.restored, 'skip half way');
      // 4. left half way (tap Map): the job still counts, nothing comes back up
      closeAll(); S().day += 8; const lot3 = settleAt(fam(4), fits[3]);
      r = await book(lot3, 'walls', 'house', { leave: true, during: async () => { await until(() => LL.NOW.t > 4, 8000); (document.getElementById('houseBack') || $('[data-tab="map"]')).click(); } }); tell('left', r);
      chk(r && r.N.left && r.grade === 'S+' && !r.card && !r.cover && r.restored, 'leaving half way');
      // 5. reduced motion: one still picture
      closeAll(); S().day += 8; UK.setPrefs({ motion: false }); watch.beats.clear();
      r = await book(lot, 'walls', 'living', { room: 'living' }); tell('reduced motion', r); UK.setPrefs({ motion: true });
      chk(r && r.N.still && r.grade === 'S+' && r.card && [...watch.beats].every(b => /^still: /.test(b)) && watch.beats.size === 1, 'reduced motion: not one still picture: ' + [...watch.beats]);
      // 5b. a bathroom: no clear stretch of wall, so just the result (the job done, the card back)
      closeAll(); S().day += 8; r = await book(lot, 'bathroom', 'bathroom'); tell('bathroom', r); chk(r && r.N.mode === 'result' && r.grade === 'S+' && r.card && !r.cover && r.restored, 'bathroom: not just the result');
      // 5c. a wall the player put up themselves: Dremo does a room they haven't; if they've done them all, the scene plays in
      // their colour and every room's wall stays exactly as it was
      {
        closeAll(); S().day += 8; let L8 = null;
        for (const l of G.D.map.lots.filter(l => FX.isHouse(l.id) && !G.owned(l.id) && !G.tenantsIn(l.id).length && !fits.includes(l.id) && (l.beds || 1) >= 2 && G.D.floorplans && (G.D.floorplans.plans[l.id] || (G.D.floorplans.types || {})[l.type]))) { Hv.open(l.id); if (Hv.rooms.filter(q => !q.out && LL.wallPlan(Hv, q).ok).length >= 2) { L8 = l.id; break; } }
        if (chk(L8, "player's wall: no house with two rooms the scene fits in")) {
          settleAt(fam(8), L8); ui.openHouse(L8); await wait(500); ui.fixRoom = null;
          const pick0 = ui.luluRoom(L8, 'walls', 'house'), frames = Object.keys(SP.home.frames), paper = frames.filter(n => /^wall_wp_/.test(n))[0];
          FX.paperUp(L8, pick0.id, paper); const was = JSON.stringify(S().fix[L8][pick0.id]);
          closeAll(); ui.fixRoom = null; r = await book(L8, 'walls', 'house');
          const same = JSON.stringify((S().fix[L8] || {})[pick0.id]) === was;
          say(`player's paper (${paper}) in ${pick0.id}: Dremo did ${r && r.N.room} (${r && r.N.mode}), new wall there ${r && r.N.wall}; the player's room unchanged: ${same}`);
          chk(r && r.N.room !== pick0.id && /before|after|result/.test(r.N.mode) && r.N.wall && r.grade === 'S+' && same, "player's wall: Dremo should do a room they haven't and leave theirs alone");
          // every room done: their own colour on the rest of the rooms
          const colour = frames.filter(n => /^wall_paint_/.test(n))[3];
          for (const q of Hv.rooms.filter(q => !q.out)) if (!LL.playerWall(L8, q.id)) FX.paperUp(L8, q.id, colour);
          const before8 = {}; for (const q of Hv.rooms) before8[q.id] = JSON.stringify((S().fix[L8] || {})[q.id]);
          closeAll(); S().day += 8; ui.fixRoom = null; r = await book(L8, 'walls', 'house');
          const changed = Hv.rooms.filter(q => JSON.stringify((S().fix[L8] || {})[q.id]) !== before8[q.id]).map(q => q.id);
          say(`every room the player's: Dremo played in ${r && r.N.room} (${r && r.N.mode}), kept ${r && r.N.kept}, new wall ${r && r.N.wall}; rooms changed: ${changed.join(', ') || 'none'}`);
          chk(r && /before|after/.test(r.N.mode) && r.N.kept === LL.playerWall(L8, r.N.room) && !r.N.wall && !changed.length && r.grade === 'S+' && r.card, "player's walls: the scene should play in their colour and change nothing");
          // a bathroom they papered stays too (no scene in a bathroom, just the job)
          const bath = Hv.rooms.find(q => FX.kindOfRoom(q) === 'bathroom');
          if (bath) { const bw = JSON.stringify((S().fix[L8] || {})[bath.id]); closeAll(); S().day += 8; r = await book(L8, 'bathroom', 'bathroom'); const ok = JSON.stringify((S().fix[L8] || {})[bath.id]) === bw; say(`their bathroom wall kept after a Dremo bathroom job: ${ok}`); chk(r && ok && r.grade === 'S+', "player's bathroom wall was changed"); }
        }
      }
      // 6. the real people's houses: no scene, just the result (straight from the scene, so the card's rules don't get in the way)
      for (const k of ['baileys', 'hannah', 'alexis', 'pablo', 'phil']) { closeAll(); const L = settle(FK.PM.legendHousehold(k, S().day), k === 'baileys' ? 3 : 2); ui.openHouse(L); await wait(600);
        const room = ui.luluRoom(L, 'walls', 'house'); let drawn = 0, n = 0; const t0 = performance.now(); const wall0 = JSON.stringify((S().fix[L] || {})); const pr = LL.play(ui, L, room, room && FX.kindOfRoom(room));
        while (!LL.NOW.done && n++ < 100) { drawn = Math.max(drawn, LL.NOW.drawn); await wait(50); } await pr;
        say(`${k}: ${LL.NOW.mode}, ${((performance.now() - t0) / 1000).toFixed(1)} s, Lu Lu drawn ${drawn}`); chk(LL.NOW.mode === 'clean' && drawn === 0 && (performance.now() - t0) < 2500, k + ': a scene played at a real person\'s house'); chk(JSON.stringify((S().fix[L] || {})) === wall0, k + ': their wall changed'); }
      // 7. Lu Lu lives here: she's out while it plays, back after; never two of her
      closeAll(); gone(false); watch.maxLulu = 0; const lh = FK.PM.legendHousehold('lulu', S().day); const L7 = settleAt(lh, fits[5]); ui.openHouse(L7); await wait(700);
      say('Lu Lu household: ' + G.tenantsIn(L7).map(t => `${t} (${G.cast(t).name}) home ${Hv.people.some(p => p.id === t)}`).join(', '));
      // make sure she's home for this check (her routine may have her out)
      for (const t of G.tenantsIn(L7)) if (!Hv.people.some(p => p.id === t)) { const p = Hv.makePerson(t, Hv.ww / 2, Hv.wh / 2); Hv.people.push(p); Hv.place(p, 'couch'); p.state = 'act'; p.timer = 30; }
      await wait(300);
      const before7 = Hv.people.filter(p => /^lulu/.test(Hv.sprId(p))).length; const rm7 = ui.luluRoom(L7, 'walls', 'house'), pr7 = LL.play(ui, L7, rm7, rm7 && FX.kindOfRoom(rm7));
      let hiddenDuring = true; while (!LL.NOW.done) { look(); if (LL.NOW.t > 0 && Hv.people.some(p => /^lulu/.test(Hv.sprId(p)) && !p.hidden)) hiddenDuring = false; await wait(100); } await pr7; await wait(400);
      const after7 = (LL.NOW.hid || []).filter(p => !p.hidden).length;   // the very same Lu Lu we hid, shown again (the house then reloads)
      say(`Lu Lu at home: before ${before7}, hidden while it played ${hiddenDuring}, back after ${after7}, most Lu Lus at once ${watch.maxLulu}`);
      chk(before7 === 1 && hiddenDuring && after7 === 1, 'Lu Lu at home during her own scene'); chk(watch.maxLulu <= 1, 'two Lu Lus at once');
      // 8. the clear stretch of wall in real rooms: never over a window, door, picture or furniture; and how many rooms get a scene
      { let rooms = 0, ok = 0, over = 0, houses = 0, baths = 0, bathOk = 0; const small = []; const lots = G.D.map.lots.filter(l => FX.isHouse(l.id) && G.D.floorplans && (G.D.floorplans.plans[l.id] || (G.D.floorplans.types || {})[l.type])).slice(0, 40);
        for (const l of lots) { Hv.open(l.id); if (Hv.rooms.some(q => !q.out && LL.wallPlan(Hv, q).ok)) houses++; for (const q of Hv.rooms.filter(q => !q.out && FX.kindOfRoom(q) === 'bathroom')) { baths++; if (LL.wallPlan(Hv, q).ok) bathOk++; } for (const r of Hv.rooms.filter(q => !q.out && ['living', 'bathroom', 'bedroom', 'kitchen'].includes(FX.kindOfRoom(q)))) { rooms++; const W = LL.wallPlan(Hv, r);
            if (W.ok) ok++; else if (FX.kindOfRoom(r) === 'bathroom' || FX.kindOfRoom(r) === 'living') small.push(`${l.id}/${r.id} ${W.stretch ? W.stretch[1] - W.stretch[0] : 0}px`);
            if (W.stretch) for (const [x0, x1, k] of W.block) if (x0 < W.stretch[1] && x1 > W.stretch[0]) over++; } }
        say(`clear stretch: houses with a room for the walls scene ${houses} of ${lots.length}; bathrooms with room for it ${bathOk} of ${baths} (the rest show the result); rooms ${ok} of ${rooms}; overlaps with a window/door/picture/furniture ${over}; living rooms and bathrooms with no room for it: ${small.length} (${small.slice(0, 8).join(', ')})`);
        chk(!over, 'paint over a window, door, picture or furniture'); }
      // nobody in the room, nobody picked up, at any moment of any scene
      chk(!watch.bad.length, 'in the room / picked up: ' + watch.bad.slice(0, 4).join('; ')); say(`room checks: ${watch.bad.length} problems, longest scene ${watch.maxT.toFixed(1)} s`);
      // nothing new in the save
      chk(!JSON.stringify(S()).includes('lulu_scene') && !(S().fix && S().fix.lulu), 'the scene wrote something to the save');
      return show();
    }
    // the real five's homes at every grade: worn at worst, never trash bags, holes, mold or stains, inside or on the map (Rook 2026-12-22)
    if (name === 'fixreal') {
      const Hv = house, P = FX.P, WHO = ['baileys', 'hannah', 'alexis', 'pablo', 'phil'], shot = params.get('shot'), FL = G.D.floorplans;
      const hasPlan = l => FL && (FL.plans[l.id] || (FL.types || {})[l.type]);
      const empty = l => FX.isHouse(l.id) && !G.tenantsIn(l.id).length && hasPlan(l);
      const dirty = () => Hv.plan.items.filter(i => FX.FILTH.test(i.k || '')).map(i => i.k);
      // the dirtiest houses: the starter houses with mess drawn into their plans, then rough and wreck houses
      const drawnIn = G.D.map.lots.filter(l => empty(l) && FL.plans[l.id] && FL.plans[l.id].items.some(i => FX.FILTH.test(i.k || '')));
      const generic = G.D.map.lots.filter(l => empty(l) && !FL.plans[l.id] && /wreck|rough/.test(l.condition || ''));
      const lots = [...drawnIn, ...generic].map(l => l.id).filter(id => { Hv.open(id); return dirty().length > 0; });
      const control = {}; for (const id of lots) { Hv.open(id); control[id] = dirty().length; }
      say('houses (filth with nobody living there): ' + lots.slice(0, 7).map(id => `${id} ${G.lot(id).condition || ''} ${control[id]}`).join(', '));
      if (!chk(lots.length >= 5, 'not five dirty houses to test in')) return show();
      const home = {}; let k = 0; for (const w of WHO) { while (k < lots.length) { const id = lots[k++]; if (!G.owned(id)) { S().sale[id] = 1; G.buy(id); } if (G.tenantsIn(id).length) continue; const h = FK.PM.legendHousehold(w, S().day); FK.join(h); FK.keep(h); NC.settleIn(h, id); home[w] = id; break; } }   // buying can bring somebody (Clem comes after five buys): skip that house
      say('who lives where: ' + WHO.map(w => `${w} ${home[w]} [${G.tenantsIn(home[w]).join(' ')}]`).join(', '));
      chk(WHO.every(w => home[w] && G.tenantsIn(home[w]).every(t => G.realOf(t) === w)), 'one of the five is not in their house');
      const setGrade = (id, g) => { const h = H(id); for (const k of Object.keys(h.p || {})) { h.p[k] = h.top[k] = P.pointsFor(g); } };
      if (shot) {   // a picture of one of them at their worst
        const id = home[shot]; setGrade(id, P.GRADES()[0]); ui.openHouse(id); await wait(900); Hv.zoomWhole(); await wait(700);
        say(`${shot} at ${id} (${G.lot(id).condition || 'plain'}), grade ${P.GRADES()[0]}: filth ${dirty().length}, cracks ${Hv.plan.items.filter(i => /crack/.test(i.k)).length}, map look ${LK.lookNow(id)} (the grade alone would be ${FX.lookOfLot(id)})`);
        window.__freeze = true; return;
      }
      let bad = 0, rows = 0, raw = new Set(), shown = new Set();
      for (const g of P.GRADES()) for (const w of WHO) {
        const id = home[w]; setGrade(id, g); Hv.open(id); rows++;
        const f = dirty(), lk = LK.lookNow(id); raw.add(FX.lookOfLot(id)); shown.add(lk);
        if (f.length || lk === 'wreck' || lk === 'rough') { bad++; if (bad < 6) say(`  ${w} at ${id}, grade ${g}: ${f.join(', ') || 'clean inside'}, map look ${lk}`); }
      }
      say(`checked ${rows} (5 homes x ${P.GRADES().length} grades): ${bad} with filth or a wreck/rough look; grades alone gave looks ${[...raw].join('/')}, shown ${[...shown].join('/')}`);
      chk(!bad, 'a real home with trash bags, holes, mold or stains, or a wreck/rough look');
      // everybody else's houses keep theirs: an ordinary household in one of the dirty houses
      { const id = G.D.map.lots.filter(l => empty(l) && (FL.plans[l.id] || /wreck|rough/.test(l.condition || '')) && !lots.includes(l.id)).map(l => l.id).find(x => { Hv.open(x); return dirty().length; });
        if (id) { if (!G.owned(id)) { S().sale[id] = 1; G.buy(id); } const h = FK.PM.makeHousehold(FK.PM.nextSeed(99, 1), { beds: 1 }); FK.join(h); FK.keep(h); NC.settleIn(h, id); setGrade(id, P.GRADES()[0]); Hv.open(id);
          say(`an ordinary family at ${id}: filth ${dirty().length}, map look ${LK.lookNow(id)}`); chk(dirty().length > 0, 'ordinary houses lost their mess too'); } }
      return show();
    }
    // Sawyer's seven games inside the real game (Rook 2026-12-22): from the Fix it up card to the stamp, at every kit; the ghost hand
    // and the gentle first driveway remembered in the save; Demolition's drifting hammer and its house rules
    if (name === 'fixseven') {
      const P = FX.P, K = FX.K, FRm = await import('./frame.js'), shot = params.get('shot'), Hv = house;
      const empty = beds => G.D.map.lots.find(x => FX.isHouse(x.id) && !G.owned(x.id) && (x.beds || 1) >= beds && !G.tenantsIn(x.id).length && G.D.floorplans && (G.D.floorplans.plans[x.id] || (G.D.floorplans.types || {})[x.type]));
      const buy = id => { S().sale[id] = 1; G.buy(id); return id; };
      const settle = (h, id) => { buy(id); FK.join(h); FK.keep(h); NC.settleIn(h, id); return id; };
      let cap = null; const runs = [];
      // the stand-in: the game runs for real for ms (the hand, the drifting hammer, a real tap on the screen), then ends through its own finish
      const stand = (ms, o = {}) => ({ skipIntro: true, yardMs: 300, onView: (v, sim, F) => { cap = { v, sim, F, t0: performance.now(), ms, ghostOn: false, steps: new Set(), id: F.info.id, gentleAtStart: null, seenFirst: F.ghost ? F.ghost.seen('first') : null, who: sim.who, turned: sim.turned, kids: sim.kids, first: sim.first }; runs.push(cap); },
        auto: (v, sim) => { const c = cap; if (!c || sim.over) return; const g = c.F.ghost; if (g && g.on()) { c.ghostOn = true; if (g.at) c.steps.add(g.at); }
          const el = performance.now() - c.t0; if (o.during) o.during(c, el);
          if (o.tap && !c.tap1 && ((c.ghostOn && el > 500) || el > c.ms - 150)) { c.tap1 = tapCanvas(); }
          // the end, the way each game ends itself: its own finish(), or its 'over' heard by the view first and then over (a sim clears what it says once it's over)
          if (el > c.ms && !shot) { if (sim.p && !sim.from) sim.from = Object.assign({}, sim.p); if (!c.scored) { const sc = sim.score.bind(sim); sim.score = () => Object.assign(sc(), { q: 100, mistakes: 0 }); c.scored = true; } if (sim.finish) sim.finish(); else if (!c.said) { c.said = true; if (sim.say) sim.say('over'); else if (sim.ev) sim.ev.push(['over']); } else sim.over = true; } } });
      const clickDone = async () => { const b = await until(() => $('#fixroot [data-go="done"]'), 15000); if (b) b.click(); await until(() => !$('#fixroot'), 8000); await wait(250); };
      let lastRes = null; const fa = ui.fixAfter; ui.fixAfter = function (...a) { lastRes = a[3]; return fa.apply(this, a); };
      const tapCanvas = () => { const cv = $('#fixroot canvas'); if (!cv) return false; const b = cv.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height * .45, o = { clientX: x, clientY: y, pointerId: 7, isPrimary: true, bubbles: true, pointerType: 'touch' };
        cv.dispatchEvent(new PointerEvent('pointerdown', o)); window.dispatchEvent(new PointerEvent('pointerup', o)); return true; };
      const ce = console.error; console.error = (...a) => { say('CONSOLE ' + a.map(x => (x && x.stack) || String(x)).join(' ').replace(/\s+/g, ' ').slice(0, 600)); ce.apply(console, a); };
      const only = params.get('only'), kits = (params.get('kits') || '012').split('').map(Number), T0 = performance.now(), secs = () => ((performance.now() - T0) / 1000).toFixed(0) + ' s';
      S().cash = 50000; S().maxEnergy = 12;
      const id = buy(empty(2).id); ui.openHouse(id); await wait(500);
      const GAMES7 = [['walls', 'wallpaper'], ['wiring', 'breaker'], ['kitchen', 'demolition', 'cabinets'], ['outside', 'powerwash', 'driveway'], ['haul', 'couch']];
      const fam = g => K.fam(K.learn(S()), K.familyOf(g));
      if (shot) {   // a picture of a game running inside the real game
        fam(shot).kit = 'own'; const part = shot === 'cabinets' || shot === 'demolition' ? 'kitchen' : 'outside'; const h = H(id); h.p[part] = h.top[part] = P.pointsFor('D'); delete (h.work || {})[part]; delete (h.booked || {})[part];
        if (shot === 'cabinets') { S().energy = 10; ui.fixTest = stand(0); ui.openFix(id, 'house', part); await wait(300); $('[data-me="play"]').click(); await until(() => $('#fixroot')); await until(() => cap && cap.sim); const sc = cap.sim.score.bind(cap.sim); cap.sim.score = () => Object.assign(sc(), { q: 90, mistakes: 0 }); cap.sim.finish ? cap.sim.finish() : (cap.sim.over = true); await clickDone(); G.nextDay(); }
        S().energy = 10; S().fix.shown = {}; ui.fixTest = stand(1e9); ui.openFix(id, 'house', part); await wait(300); $('[data-me="play"]').click(); await until(() => $('#fixroot')); await wait(+(params.get('ms') || 2600));
        if (shot === 'demolition' && params.get('tap')) { await until(() => cap && cap.sim.ready(), 4000); tapCanvas(); await wait(120); }
        say(`${shot} in the game: ${$('#fixroot') ? 'running' : 'not running'}, the hand ${cap && cap.ghostOn ? 'showing' : 'not showing'}`); logEl.classList.add('hidden'); window.__freeze = true; return;
      }
      // an old save: nothing remembered yet, so every game shows the hand
      delete S().fix.shown; try { localStorage.removeItem('sl_fix_shown'); } catch (e) {}
      const stepsOf = {};
      for (const [ki, kit] of ['borrowed', 'own', 'good'].entries()) { if (!kits.includes(ki)) continue;
        // the third time round: everything the hand showed is already in the save, so it must not come straight away
        if (ki === 2) { S().fix.shown = S().fix.shown || {}; for (const [gid, st] of Object.entries(stepsOf)) S().fix.shown[gid] = Object.assign({}, S().fix.shown[gid], Object.fromEntries([...st].map(x => [x, 1]))); G.save(); }
        for (const [part, ...games] of GAMES7) { if (only && !only.split(',').includes(part)) continue;
          for (const g of games) { const f = fam(g); f.kit = kit; f.clsDone = ki > 0; f.advDone = ki === 2; if (ki === 2) f.jobs = Math.max(f.jobs || 0, 99); }
          if (part === 'haul') {
            H(id).haul = { day: S().day, thing: 'couch' }; S().energy = 10; ui.openHouse(id); await wait(250); ui.openFix(id, 'house'); await wait(250);
            const e0 = S().energy, m0 = S().cash; ui.fixTest = stand(ki === 0 ? 3000 : 1300, { tap: ki === 0 }); cap = null; const hb = $('[data-haul="me"]'); if (!chk(!!hb, `${kit}: no haul row`)) continue; hb.click();
            await until(() => $('#fixroot')); await until(() => cap); await clickDone(); const c = cap;
            chk(c && c.id === 'couch' && FX.kitIndex('couch') === ki, `${kit} couch: wrong game or kit`); chk(S().energy === e0 - P.energyOf('couch') && S().cash >= m0 && !H(id).haul, `${kit} couch: energy ${e0}->${S().energy}, cash ${m0}->${S().cash}, haul ${JSON.stringify(H(id).haul)}`);
            await reload(id); chk(!H(id).haul, `${kit} couch: back after a reload`);
            (stepsOf.couch = stepsOf.couch || new Set()); for (const x of c.steps) stepsOf.couch.add(x);
            say(`${kit} couch: energy -${P.energyOf('couch')}, hand ${c.ghostOn ? 'shown' : 'not shown'} (${[...c.steps].join(', ')})`); if (ki === 0) chk(c.ghostOn, `${kit} couch: no hand the first time`); if (ki === 2) chk(!c.ghostOn, `${kit} couch: the hand came back straight away`);
            continue;
          }
          const h = H(id); h.p[part] = h.top[part] = P.pointsFor('D'); delete (h.work || {})[part]; delete (h.booked || {})[part]; delete (h.redo || {})[part]; if (part === 'walls') { delete h.holes; h.patched = S().day; }   // round 9: holes go to Patch first; this is Wallpaper's (patched: the plan's hole art stays away)
          const c0 = FX.choices(id, part); if (!chk(c0.me, `${kit} ${part}: no Me`)) continue;
          const rounds = c0.me.rounds, line = [];
          for (let k = 0; k < rounds; k++) {
            const c = FX.choices(id, part), game = c.work ? c.work.rounds[c.work.got.length].game : c.me.game, st = K.step(K.learn(S()), game);
            S().energy = 10; const e0 = S().energy, m0 = S().cash; ui.openHouse(id); await wait(250); ui.openFix(id, 'house', part); await wait(250);
            const b = $('[data-me="play"]'); if (!chk(b && !b.disabled, `${kit} ${part} round ${k + 1}: no Me button on the card`)) break;
            ui.fixTest = stand(ki === 0 ? 3200 : 1300, game === 'demolition' && ki === 0 ? { during: (cc, el) => { if (el > 300 && !cc.m0) cc.m0 = cc.sim.mark && cc.sim.mark.slice(); if (el > 1500 && !cc.m1) cc.m1 = cc.sim.mark && cc.sim.mark.slice(); if (el > 1700 && !cc.tapped && cc.sim.ready()) { cc.sw0 = cc.sim.swings; cc.tapped = tapCanvas(); } if (cc.tapped && cc.sw1 == null && el > 2600) cc.sw1 = cc.sim.swings; } } : { tap: ki === 0 });
            cap = null; lastRes = null; b.click();
            if (game === 'wallpaper') { const go = await until(() => $('#fxpGo'), 5000); if (!chk(go, `${kit} walls: no paper picker`)) break; go.click(); }
            await until(() => $('#fixroot')); await until(() => cap, 10000); await clickDone(); const cc = cap;
            const want = K.gradeOfRound(game, st, 100, 0), capG = K.capAt(game, st);
            const okE = S().energy === e0 - P.energyOf(game), okM = S().cash === m0 - (k === 0 ? c0.me.price : 0), okG = lastRes && lastRes.round === want && want === capG;
            chk(cc && cc.id === game, `${kit} ${part}: played ${cc && cc.id}, want ${game}`); chk(FX.kitIndex(game) === ki, `${kit} ${game}: kit ${FX.kitIndex(game)}`);
            chk(okE, `${kit} ${game}: energy ${e0} -> ${S().energy}, want -${P.energyOf(game)}`); chk(okM, `${kit} ${game}: cash ${m0} -> ${S().cash}`); chk(okG, `${kit} ${game}: round grade ${lastRes && lastRes.round}, want ${want} (best with this kit ${capG})`);
            (stepsOf[game] = stepsOf[game] || new Set()); if (cc) for (const x of cc.steps) stepsOf[game].add(x);
            if (ki === 0) chk(cc && cc.ghostOn, `${kit} ${game}: no hand the first time`); if (ki === 2) chk(cc && !cc.ghostOn, `${kit} ${game}: the hand came straight back though it's in the save`);
            if (game === 'demolition' && ki === 0) { const moved = cc.m0 && cc.m1 && Math.hypot(cc.m1[0] - cc.m0[0], cc.m1[1] - cc.m0[1]); say(`  demolition: the hammer drifted ${moved ? moved.toFixed(0) : '?'} px on its own; a tap on the screen: swings ${cc.sw0} -> ${cc.sw1}`); chk(moved > 3, 'demolition: the hammer did not drift'); chk(cc.tapped && cc.sw1 > cc.sw0, 'demolition: a tap did not swing'); }
            if (game === 'driveway') { let ls0 = null; try { ls0 = localStorage.getItem('sl_fix_shown'); } catch (e) {} say(`  driveway: first time remembered ${cc && cc.seenFirst}; ghost ${cc && cc.F.ghost ? 'mem ' + !!cc.F.ghost.mem + ' S ' + JSON.stringify(cc.F.ghost.S) : 'none'}; save ${JSON.stringify(S().fix.shown || null)}; phone ${ls0}`); chk(cc && cc.seenFirst === (ki > 0), `${kit} driveway: the gentle first driveway is ${cc && cc.seenFirst ? 'already used' : 'not used up'}`); }
            line.push(`${game} ${lastRes && lastRes.round} (best ${capG}) -${P.energyOf(game)}E${k === 0 ? ' $' + c0.me.price : ''}${cc && cc.ghostOn ? ' hand' : ''}`);
            await reload(id); const h2 = H(id), w2 = (h2.work || {})[part];
            if (k < rounds - 1) { chk(w2 && w2.got.length === k + 1, `${kit} ${part}: the round is not in the save after a reload`); if (part === 'kitchen') chk(w2 && w2.rounds[k + 1].game === 'cabinets', 'after Demolition and a reload, the next round is not Cabinets'); G.nextDay(); }
            else chk(!w2 && h2.by[part] === 'me', `${kit} ${part}: not finished by me after a reload`);
          }
          say(`${kit} ${part}: ${line.join(' | ')}; now ${P.gradeAt(H(id), part)} (${secs()})`); if (part === 'outside') say('  remembered: ' + JSON.stringify(S().fix.shown || null));
        }
      }
      chk(!kits.includes(0) || only || (S().fix.shown && Object.keys(S().fix.shown).length >= 7), 'not all seven remembered in the save'); let ls = null; try { ls = localStorage.getItem('sl_fix_shown'); } catch (e) {} chk(!ls, 'the hand was remembered on the phone, not in the save');
      say('remembered in the save: ' + Object.entries(S().fix.shown || {}).map(([k, v]) => `${k} ${Object.keys(v).join('/')}`).join('; '));
      // the hand's sheet, in the game, for all seven
      { const all = ['wallpaper', 'breaker', 'demolition', 'cabinets', 'powerwash', 'driveway', 'couch'].filter(g => runs.some(r => r.id === g)), withHand = all.filter(g => runs.some(r => r.id === g && r.F.ghost)), sh = await FRm.sheet('wall', 'assets/fix/wallpaper');
        if (all.length) { say(`the hand: on in ${withHand.length} of the ${all.length} games played (${withHand.join(', ')}); its sheet ${sh && sh.frames && sh.frames.hand_point_0 ? 'loaded' : 'MISSING'}`); chk(withHand.length === all.length && sh && sh.frames.hand_point_0, 'the ghost hand is not on in every game'); } }
      // Demolition's house rules: only Dez swings at the Baileys', a house with children is out in the yard, Phil never
      if (!only || only.split(',').includes('rules')) { const out = [];
        for (const [what, mk] of [['baileys', () => FK.PM.legendHousehold('baileys', S().day)], ['phil', () => FK.PM.legendHousehold('phil', S().day)], ['kids', () => { for (const n of ((FK.PM.PM || {}).named || []).filter(h => h.kids)) { const hh = FK.PM.namedHousehold(n.id); if (hh && !G.tenantsIn(hh.id || '').length) return hh; } return null; }]]) {
          const hh = mk(); if (!chk(hh, `no household for ${what}`)) continue; const lid = settle(hh, empty(3).id); const hp = H(lid); hp.p.kitchen = hp.top.kitchen = P.pointsFor('D'); delete (hp.work || {}).kitchen;
          S().energy = 10; ui.openHouse(lid); await wait(300); ui.openFix(lid, 'house', 'kitchen'); await wait(250); ui.fixTest = stand(800); cap = null; const b = $('[data-me="play"]'); if (!chk(b, `${what}: no Me button`)) continue; b.click();
          await until(() => $('#fixroot'), 15000); await until(() => cap, 10000); const c = cap; await clickDone();
          out.push(`${what}: speaker ${_speaker(lid, 'demolition') || 'nobody'}, swings ${c && !c.turned ? (c.who || 'nobody') : 'nobody'}, kids at home ${_kidsAtHome(lid)}`);
          if (what === 'baileys') chk(c && c.who === 'dez' && !c.turned, "Baileys': Dez should take the swing");
          if (what === 'phil') chk(c && c.turned, 'Phil took a swing');
          if (what === 'kids') chk(_kidsAtHome(lid) && c && c.turned, 'a house with children: somebody took a swing'); }
        say('demolition house rules: ' + out.join('; ')); }
      ui.fixAfter = fa; ui.fixTest = null; console.error = ce; say('took ' + secs());
      return show();
    }
    // batch 2 (Kip): The Key Ring, Pipes and Lay a Floor in the game. ?test=fixbatch2&part=rules|lock|play, or &shot=keys|pipes|floor
    // for a picture of one running, started from a real house
    if (name === 'fixbatch2') {
      const P = FX.P, K = FX.K, RU = FX.rules(), shot = params.get('shot'), part0 = { pipes: 'pipesoff' }[params.get('part')] || params.get('part') || 'rules';
      chk(shot || ['rules', 'lock', 'outdoor', 'play', 'pipesoff'].includes(part0), 'there is no part called ' + part0 + ', nothing was checked');
      const empty = beds => G.D.map.lots.find(x => FX.isHouse(x.id) && !G.owned(x.id) && (x.beds || 1) >= beds && !G.tenantsIn(x.id).length && G.D.floorplans && (G.D.floorplans.plans[x.id] || (G.D.floorplans.types || {})[x.type]));
      const buy = id => { S().sale[id] = 1; G.buy(id); return id; };
      const settle = (h, id) => { buy(id); FK.join(h); FK.keep(h); NC.settleIn(h, id); return id; };
      const drawn = t => !G.cast(t).child && !/^lg_/.test(t) && !G.realOf(t) && hasAnim(t + '_idle');
      // a lived-in house of yours with somebody the porch can draw (one of the start houses has them)
      const lived = () => S().owned.find(i => FX.isHouse(i) && !FX.realHome(i) && G.tenantsIn(i).some(drawn));
      let cap = null; const ce = console.error; console.error = (...a) => { say('CONSOLE ' + a.map(x => (x && x.stack) || String(x)).join(' ').replace(/\s+/g, ' ').slice(0, 600)); ce.apply(console, a); };
      const stand = (ms, o = {}) => ({ skipIntro: true, yardMs: 300, onView: (v, sim, F) => { cap = { v, sim, F, t0: performance.now(), ms, id: F.info.id, ghostOn: false, wood: sim.wood, who: F.o.who, sprite: F.o.sprite, watcher: F.o.watcher, words: F.o.words, first: sim.first }; },
        auto: (v, sim) => { const c = cap; if (!c || sim.over) return; if (c.F.ghost && c.F.ghost.on()) c.ghostOn = true; const el = performance.now() - c.t0;
          if (el > c.ms && !shot) { if (!c.scored) { const sc = sim.score.bind(sim); sim.score = () => Object.assign(sc(), { q: o.q == null ? 100 : o.q, mistakes: 0 }); c.scored = true; } if (sim.finish) sim.finish(); else if (!c.said) { c.said = true; if (sim.say) sim.say('over'); else if (sim.ev) sim.ev.push(['over']); } else sim.over = true; } } });
      const clickDone = async () => { const b = await until(() => $('#fixroot [data-go="done"]'), 15000); if (b) b.click(); await until(() => !$('#fixroot'), 8000); await wait(250); };
      let lastRes = null; const fa = ui.fixAfter; ui.fixAfter = function (...a) { lastRes = a[3]; return fa.apply(this, a); };
      S().cash = 50000; S().maxEnergy = 12; S().energy = 12;
      const fam = g => K.fam(K.learn(S()), K.familyOf(g));
      // batch 4 (Kip): the outside jobs. Houses for them, and a picture of each started the way a player starts it
      const kidHouse = () => { const N = ((FK.PM.PM || {}).named || []).filter(h => h.kids); for (const n of N) { const h = FK.PM.namedHousehold(n.id); if (!h) continue; const l = empty(2); if (!l) return null; return settle(h, l.id); } return null; };
      const bailey = () => { const bh = FK.PM.legendHousehold('baileys', S().day); return bh ? settle(bh, (empty(3) || empty(2)).id) : null; };
      const legend = k => { const h = FK.PM.legendHousehold(k, S().day); return h ? settle(h, empty(2).id) : null; };
      const winter = () => { S().day = 30; };
      const card = (id, type) => { S().problems = S().problems.filter(p => p.house !== id); G.openProblem(id, type, 'test'); return S().problems.find(p => p.house === id && p.type === type); };
      const OUTSHOTS = ['gutters', 'fence', 'shingles', 'icedam', 'fencedown', 'roofleak', 'gutterfail', 'baileyfence', 'kidsaway'];
      const outShot = async sh => {
        let id = sh === 'baileyfence' ? bailey() : sh === 'kidsaway' ? kidHouse() : lived() || buy(empty(2).id); if (!chk(id, 'no house for ' + sh)) return null;
        if (sh === 'icedam') winter();
        const part = { gutters: 'roof', shingles: 'roof', fence: 'yard', baileyfence: 'yard' }[sh], h = H(id);
        if (part) { h.p[part] = h.top[part] = P.pointsFor('D'); delete (h.work || {})[part]; delete (h.booked || {})[part]; if (sh === 'gutters') { h.work = h.work || {}; } }
        if (sh === 'baileyfence') ui.fixTest = { skipIntro: true, yardMs: 300, onView: (v, sim, F) => { cap = { v, sim, F, t0: performance.now(), id: F.info.id, sprite: F.o.sprite, who: F.o.who }; },
          auto: (v, sim) => { if (cap.done || performance.now() - cap.t0 < 700) return; cap.done = 1; for (const p of sim.P) { p.up = 0; p.res = 'good'; p.n = 1; } sim.i = sim.P.length - 1; sim.phase = 'boards'; sim.bt = 0; sim.say('boards'); } };
        else ui.fixTest = stand(1e9);
        ui.openHouse(id); await wait(500);
        if (part) { if (sh === 'gutters') { const w = P.diyStart(h, G.lot(id), 'roof', 'wallpaper', false); w.paid = 1; w.got = w.rounds.filter(r => r.game === 'shingles').map(() => 'C'); w.day = S().day - 1; }
          ui.openFix(id, 'house', part); await wait(300); $('[data-me="play"]').click(); }
        else { const type = { icedam: 'ice_dam', fencedown: 'fence_down', roofleak: 'roof_leak', gutterfail: 'gutters_fail', kidsaway: 'gutters_fail' }[sh], p = card(id, type); ui.renderHousePanel(); await wait(200); const b = $(`[data-fix="${p.id}:diy"]`); if (!chk(b, 'no Me on the card')) return null; b.click(); }
        return id;
      };
      if (shot) {   // a picture: the game running inside the real game, started from a real house the way a player starts it
        let id;
        if (shot === 'keys') { id = lived(); const t = G.tenantsIn(id).find(drawn); FX.lockNow(id, t); ui.openHouse(id); await wait(500); ui.renderHousePanel(); await wait(200); const hb = $('#hpLock'); if (hb) hb.click(); else ui.openFix(id, 'house'); await wait(300); ui.fixTest = stand(1e9); $('[data-lock="me"]').click(); }
        else if (OUTSHOTS.includes(shot)) { id = await outShot(shot); if (!id) return show(); }
        else { id = lived() || buy(empty(2).id); const part = shot === 'pipes' ? 'bathroom' : 'floors', h = H(id); h.p[part] = h.top[part] = P.pointsFor('D'); delete (h.work || {})[part]; delete (h.booked || {})[part];
          ui.openHouse(id); await wait(500); const pp = ui.house.people.filter(p => p.id !== 'me'); for (const p of pp) { const r = ui.house.roomAt(p.x, p.y); if (r && /bath/i.test(r.id)) { p.x = ui.house.ww / 2; } }
          ui.openFix(id, 'house', part); await wait(300); ui.fixTest = stand(1e9); $('[data-me="play"]').click();
          if (shot === 'floor') { const go = await until(() => $('#fxpGo'), 5000); const w = [...document.querySelectorAll('.fxs')].find(b => /Walnut/.test(b.textContent)); if (w) w.click(); if (params.get('pick')) { await wait(400); say('the floor picker'); logEl.classList.add('hidden'); window.__freeze = true; return; } go.click(); } }
        await until(() => $('#fixroot'), 15000); await wait(+(params.get('ms') || 2600));
        say(`${shot} from ${id}: ${$('#fixroot') ? 'running' : 'not running'}${cap ? ', ' + cap.id + (cap.wood ? ' ' + cap.wood : '') + (cap.sprite ? ' locked out: ' + cap.sprite : '') : ''}`); logEl.classList.add('hidden'); window.__freeze = true; return;
      }
      if (part0 === 'rules') {
        // what's built, and what that does to each part's Me
        const B = RU.learning.built, NINE = ['tile', 'patch'].filter(g => B.includes(g)); for (const g of NINE) B.splice(B.indexOf(g), 1);   // round 9 built Tile and Patch: this part plays out the time before them
        const PIPES = B.includes('pipes'); chk(['floor', 'keys'].every(g => B.includes(g)) && !B.includes('draft') && !RU.learning.jobs.draft, `built: ${B.join(', ')}`);
        chk(!JSON.stringify(RU).includes('"draft"'), 'Find the Draft is still in the rules');
        const id = S().owned.find(i => FX.isHouse(i)); const ch = k => FX.choices(id, k);
        const bath0 = ch('bathroom'); if (!PIPES) { chk(!bath0.me && bath0.missing.join() === 'pipes,tile', `Pipes off: bathroom Me ${!!bath0.me}, missing ${bath0.missing}`); say('Pipes is switched off (being rebuilt): the bathroom is crew only'); B.push('pipes'); }
        const bath = ch('bathroom'), fl = ch('floors'), heat = ch('heat');
        chk(bath.me && bath.games.join() === 'pipes' && bath.me.game === 'pipes' && bath.me.rounds === P.roundsPerGame(G.lot(id)), `bathroom: games ${bath.games}, Me ${bath.me && bath.me.game} x${bath.me && bath.me.rounds}`);
        chk(bath.me && bath.me.best === K.capAt('pipes', K.step(K.learn(S()), 'pipes')), `bathroom best ${bath.me && bath.me.best}`);
        chk(fl.me && fl.me.game === 'floor' && fl.me.energy === P.energyOf('floor'), `floors: Me ${fl.me && fl.me.game}`);
        chk(!heat.me && heat.games.length === 0, `heating: Me ${!!heat.me}, games ${heat.games}`);
        chk(K.familyOf('keys') === 'wood' && P.energyOf('keys') === 1 && K.familyOf('floor') === 'wood' && K.familyOf('pipes') === 'pipes', `families: keys ${K.familyOf('keys')} (${P.energyOf('keys')}E), floor ${K.familyOf('floor')}, pipes ${K.familyOf('pipes')}`);
        say(`bathroom: Pipes x${bath.me.rounds}, best ${bath.me.best}; floors: Lay a Floor x${fl.me.rounds}, best ${fl.me.best}; heating: crew only; caps pipes ${RU.learning.caps.hard.join('/')}, floor ${RU.learning.caps.middle.join('/')}`);
        // the card for heating says so
        ui.openHouse(id); await wait(300); ui.openFix(id, 'house', 'heat'); await wait(250); const hx = $('#overlay').textContent; chk(/crew/.test(hx) && !/Draft/i.test(hx), 'heating card: ' + hx.slice(0, 200)); closeAll();
        // Tile and Patch, when they come: the bathroom becomes the average of the two; a wall with holes starts with one Patch round
        B.push('tile', 'patch');
        { const b2 = ch('bathroom'); chk(b2.games.join() === 'pipes,tile' && b2.me.rounds === 2 * P.roundsPerGame(G.lot(id)), `with Tile: ${b2.games} x${b2.me.rounds}`); }
        const hid = S().owned.find(i => FX.isHouse(i)), hh = H(hid); hh.holes = { x: 1 }; delete hh.patched;
        { const w = ch('walls'); chk(w.holes && w.patch && w.me.first === 'patch' && w.me.game === 'wallpaper' && w.me.rounds === 1 + P.roundsPerGame(G.lot(id)), `walls with holes and Patch built: first ${w.me.first}, game ${w.me.game}, rounds ${w.me.rounds}`);
          const q = P.quote(G.lot(id), hh, 'walls', 'me', { pick: 'wallpaper', holes: true }); chk(q.energy === 1 + P.roundsPerGame(G.lot(id)) * P.energyOf('wallpaper'), `walls energy with the patch ${q.energy}`); }
        B.splice(B.indexOf('tile'), 1); B.splice(B.indexOf('patch'), 1); if (!PIPES) B.splice(B.indexOf('pipes'), 1);
        { const w = ch('walls'); chk(w.holes && !w.patch && w.me.first === 'wallpaper', 'walls with holes before Patch is built: ' + w.me.first); ui.openFix(id, 'house', 'walls'); await wait(250); chk(/holes in the walls/.test($('#overlay').textContent), 'the walls card says nothing about the holes'); closeAll(); }
        delete hh.holes; B.push(...NINE);
        // holes you can see: a house with one drawn in its plan (a starter house) gets the flag when you look inside; Bob does the walls,
        // and the holes are gone for good
        const hl = G.D.map.lots.find(l => G.D.floorplans.plans[l.id] && (G.D.floorplans.plans[l.id].items || []).some(i => /^hole_wall/.test(i.k)));
        if (chk(hl, 'no house with a hole drawn in it')) { if (!G.owned(hl.id)) buy(hl.id); ui.openHouse(hl.id); await wait(400);
          const n0 = ui.house.plan.items.filter(i => /^hole_wall/.test(i.k)).length; chk(n0 > 0 && FX.holesIn(hl.id), `${hl.id}: ${n0} holes drawn, flag ${FX.holesIn(hl.id)}`);
          const hr = H(hl.id); hr.p.walls = hr.top.walls = P.pointsFor('D'); delete (hr.work || {}).walls; S().cash = 50000; const r = FX.bookCrew(hl.id, 'walls', 'bob'); chk(r.ok, 'Bob on the walls: ' + r.why);
          for (let i = 0; i < 4 && FX.holesIn(hl.id); i++) G.nextDay(); chk(!FX.holesIn(hl.id) && FX.patchedAt(hl.id) != null, `after the walls: flag ${FX.holesIn(hl.id)}, patched ${FX.patchedAt(hl.id)}`);
          await reload(hl.id); const n1 = ui.house.plan.items.filter(i => /^hole_wall/.test(i.k)).length; chk(n1 === 0, `${n1} holes still drawn after the walls were done`);
          // a sour move-out leaves new ones: placed on a clear stretch of a living room or bedroom wall, drawn, and noted
          const hr2 = H(hl.id); hr2.newHoles = [{ room: null }]; ui.house.open(hl.id); await wait(300); const n2 = ui.house.plan.items.filter(i => /^hole_wall/.test(i.k)), nh = hr2.newHoles[0];
          chk(n2.length === 1 && nh.room && FX.holesIn(hl.id), `a move-out's hole: drawn ${n2.length}, room ${nh.room}, flag ${FX.holesIn(hl.id)}`);
          await reload(hl.id); const n3 = ui.house.plan.items.filter(i => /^hole_wall/.test(i.k)); chk(n3.length === 1 && n3[0].x === n2[0].x, 'the move-out hole moved after a reload');
          say(`holes: ${hl.id} had ${n0} drawn and flagged; Bob did the walls, none left after a reload; a move-out hole went in ${nh.room} at x ${n2[0] && n2[0].x}`);
          const mo = P.moveOut({ p: { walls: P.pointsFor('B'), floors: P.pointsFor('B') }, top: {} }, hl, { hearts: 0, r: () => .3 }); chk(mo.holes, 'a sour move-out left no holes'); }
        // Dot's times off the game clock
        const C = { t0: 9.25, t1: 10.75, now: () => 9.5 };
        const T = [["I HAD IT AT 3:15. IT LOOKED LIKE THAT.", "I HAD IT AT 8:05. IT LOOKED LIKE THAT."], ["IT'S 4:10. YOU STARTED AT 4:05.", "IT'S 9:30. YOU STARTED AT 9:15."], ["IT WAS 1:30 AND I WAS DRY.", "IT WAS 7:45 AND I WAS DRY."],
          ["NOT A DROP. I STOOD HERE FROM 4:00 TO 4:20.", "NOT A DROP. I STOOD HERE FROM 10:25 TO 10:45."], ["IT'S 3:05 AND THAT'S A DRIP.", "IT'S 9:30 AND THAT'S A DRIP."], ["I WALKED ON IT AT 5:00 A.M. IT DIDN'T SQUEAK.", "I WALKED ON IT AT 10:45 A.M. IT DIDN'T SQUEAK."]];
        for (const [a, want] of T) chk(retime(a, C) === want, `Dot: "${retime(a, C)}", want "${want}"`);
        chk(clockText(13.5, true) === '1:30 P.M.' && clockText(21.99) === '10:00', 'clock text');
        { const gc = gameClock(10, 11, 1000); await wait(300); const n = gc.now(); chk(n > 10 && n < 11, 'the round clock runs: ' + n); }
        say('Dot: ' + T.map(([a]) => retime(a, C)).join(' | '));
        // the picker's looks: every one a frame the house draws
        const lf = looksFor('floor'), lt = looksFor('tile'), lp = looksFor('paint', { id: 'bath', wall: '' }), lp2 = looksFor('paint', { id: 'liv' });
        chk(lf.length === 3 && lf.every(q => q.wood), 'floor looks: ' + lf.map(q => q.name)); chk(lt.length >= 5, 'tile looks ' + lt.length); chk(lp.length >= 12 && lp.every(q => /wainscot_bath/.test(q.f)) && lp2.every(q => /^wall_paint_/.test(q.f)), `paint looks: bath ${lp.length}, living ${lp2.length}`);
        say(`picker: floor ${lf.map(q => q.name + ' (' + q.wood + ')').join(', ')}; tile ${lt.length}; paint ${lp2.length} colours (the bathroom keeps its wainscot)`);
      }
      if (part0 === 'lock') {
        const id = lived(); if (!chk(id, 'no lived-in house with somebody drawable')) return show();
        // the morning roll: never a real person's home, never a child, only one at a time, never on day 1
        const L = RU.lockout, d0 = L.daily; L.daily = 1; const rk = FK.PM.legendHousehold('baileys', S().day); const bid = rk ? settle(rk, empty(3).id) : null;
        const seen = {}; for (let i = 0; i < 12; i++) { G.nextDay(); const ls = FX.lockouts(); chk(ls.length <= 1, `day ${S().day}: ${ls.length} lockouts`); for (const x of ls) { const w = FX.lockoutOf(x).who; seen[x + ':' + w] = 1; chk(!FX.realHome(x) && !G.cast(w).child && hasAnim(w + '_idle'), `locked out: ${w} at ${x}`); } }
        L.daily = d0; say(`12 mornings at 100%: ${Object.keys(seen).join(', ') || 'none'}${bid ? '; the Baileys at ' + bid + ' never' : ''}`); chk(Object.keys(seen).length, 'no lockout in 12 mornings at 100%');
        chk(!bid || FX.lockNow(bid) === null, 'a lockout at the Baileys');
        for (const x of S().owned) { const h = H(x); if (h) delete h.lockout; }
        // the paper says it; the house panel and the card show it; Bob gets them in
        const who = G.tenantsIn(id).find(drawn); delete S().fix.lockAt; FX.lockNow(id, who); ui.openHouse(id); await wait(300); ui.renderHousePanel(); await wait(100);
        chk($('#hpLock') && $('#hpLock').textContent.includes(G.cast(who).name), 'no Locked out button on the house panel'); $('#hpLock').click(); await wait(250);
        chk(/locked out/.test($('#overlay').textContent) && /a heart down/.test($('#overlay').textContent), 'the card does not say what leaving it costs');
        const m0 = S().cash; $('[data-lock="bob"]').click(); await wait(250); chk(S().cash === m0 - L.bob_price && !FX.lockoutOf(id), `Bob: cash ${m0} -> ${S().cash}`); closeAll();
        // left all day: a heart down the next morning, in the paper
        FX.lockNow(id, who); G.S.tenants[who].pts = 50; const p0 = G.S.tenants[who].pts; S().news = []; G.nextDay(); const p1 = G.S.tenants[who].pts;
        chk(p1 <= p0 - 20 + 5 && (S().news || []).some(n => /on their own/.test(n.text)), `left: points ${p0} -> ${p1}, paper ${JSON.stringify((S().news || []).map(n => n.text)).slice(0, 300)}`);
        // Me: The Key Ring, 1 energy, the tenant on the porch is the one locked out; an A or better is a heart
        for (const x of S().owned) { const h = H(x); if (h) delete h.lockout; }
        for (const [ki, q] of [[0, 100], [2, 100], [0, 20]]) { const f = fam('keys'); f.kit = ['borrowed', 'own', 'good'][ki]; f.clsDone = ki > 0; f.advDone = ki === 2; if (ki === 2) f.jobs = 99;
          FX.lockNow(id, who); G.S.tenants[who].pts = 40; S().energy = 10; const e0 = S().energy, q0 = G.S.tenants[who].pts; ui.openHouse(id); await wait(250); if (ki === 2) ui.openLock(id); else ui.openFix(id, 'house'); await wait(250);
          ui.fixTest = stand(1200, { q }); cap = null; $('[data-lock="me"]').click(); await until(() => $('#fixroot')); await until(() => cap, 10000); await clickDone(); const c = cap, lk = H(id).lockout;
          const st = K.step(K.learn(S()), 'keys'), g = lk && lk.grade, n = (L.hearts[g] || 0);
          chk(c && c.id === 'keys' && c.sprite === who && S().energy === e0 - 1 && lk && lk.done === 'me', `Key Ring ${ki}/${q}: game ${c && c.id}, porch ${c && c.sprite}, energy ${e0}->${S().energy}, done ${lk && lk.done}`);
          chk(G.S.tenants[who].pts - q0 >= 20 * n - 2 && !FX.lockoutOf(id), `Key Ring hearts: ${q0} -> ${G.S.tenants[who].pts} for ${g}`);
          say(`Key Ring kit ${ki}, score ${q}: ${g} (${n} heart${n === 1 ? '' : 's'}), ${who} on the porch${c && c.watcher ? ', ' + c.watcher + ' turns up' : ', a lantern'}, speaker ${c && c.who || 'a neighbor'}`); }
        await reload(id); chk(!FX.lockoutOf(id), 'the lockout came back after a reload');
      }
      if (part0 === 'outdoor') {
        // &sec=rules|play|cards|kids|bailey runs one section (a whole run is long for one browser)
        const sec = params.get('sec'), on = k => !sec || sec === k, id = lived() || buy(empty(2).id);
        const MOW = RU.learning.built.includes('mow'); if (MOW) RU.learning.built.splice(RU.learning.built.indexOf('mow'), 1);   // round 9 built Mow (it goes first in the yard): this part is the Fence's, from before (fixnine has Mow's)
        if (on('rules')) {
        // ---- what's built, the roof and the yard
        const B = RU.learning.built; chk(['gutters', 'fence', 'shingles'].every(g => B.includes(g)), 'built: ' + B.join(', '));
        const n = P.roundsPerGame(G.lot(id)), roof = FX.choices(id, 'roof'), yard = FX.choices(id, 'yard');
        chk(roof.me && roof.games.join() === 'shingles,gutters' && roof.me.game === 'shingles' && roof.me.rounds === 2 * n, `roof: ${roof.games} Me ${roof.me && roof.me.game} x${roof.me && roof.me.rounds}`);
        chk(yard.me && yard.games.join() === 'fence' && yard.me.rounds === n, `yard: ${yard.games} x${yard.me && yard.me.rounds}`);
        chk(['gutters', 'fence', 'shingles'].every(g => K.familyOf(g) === 'yard'), 'families: ' + ['gutters', 'fence', 'shingles'].map(K.familyOf));
        const kind = g => RU.learning.jobs[g].kind; chk(kind('gutters') === 'easy' && kind('fence') === 'middle' && kind('shingles') === 'hard', 'kinds');
        say(`roof: Shingles then Gutters, ${roof.me.rounds} rounds, best ${roof.me.best}, ${roof.me.energy} energy a round; yard: Fence x${yard.me.rounds}, best ${yard.me.best}; gutters easy, fence middle, shingles hard; Bob ${roof.crews.bob.price}/${yard.crews.bob.price}, Steve ${roof.crews.steve.price}/${yard.crews.steve.price}`);
        // ---- no fence at an apartment building, and its cards never say Fence down
        const apt = G.D.map.lots.find(l => FX.isHouse(l.id) && !P.hasYard(l) && !G.owned(l.id));
        if (chk(apt, 'no apartment building on the map')) { buy(apt.id); chk(!P.partsOf(apt).includes('yard'), 'an apartment building has a yard');
          const seen = new Set(); for (let r = 0; r < 1; r += .004) { const t = FX.cardRoll(apt.id, 0, r, 1); if (t) seen.add(t); } chk(!seen.has('fence_down') && seen.size > 0, 'apartment cards: ' + [...seen]); say(`${apt.id}: no yard, no Fence; its cards: ${[...seen].join(', ')}`); }
        // ---- winter: no new fence, no tomato, ice dams; no fence comes down
        const d0 = S().day; winter(); chk(G.seasonNow() === 'winter', 'day 30 is not winter');
        const yw = FX.choices(id, 'yard'); chk(!yw.me && yw.frozen && yw.frozen.join() === 'fence', `winter yard: Me ${!!yw.me}, frozen ${yw.frozen}`);
        // Rook 2026-12-22: the crews don't put up a new fence in winter either
        chk(['bob', 'steve', 'pete'].every(w => yw.crews[w] && !yw.crews[w].open && yw.crews[w].frozen), 'winter yard crews: ' + JSON.stringify(Object.fromEntries(Object.entries(yw.crews).map(([w, q]) => [w, [q.open, q.frozen]]))));
        { const r = FX.bookCrew(id, 'yard', 'steve'); chk(!r.ok && r.why === 'frozen', 'Steve booked a fence in winter: ' + JSON.stringify(r)); }
        ui.openHouse(id); await wait(300); ui.openFix(id, 'house', 'yard'); await wait(250); chk(/frozen/.test($('#overlay').textContent), 'the yard card in winter says nothing'); chk(/Not till spring/.test($('#overlay').textContent), 'the crews in winter don\'t say why'); closeAll();
        // and the older roll, for anything that isn't a house, never sees a card that needs a roof or a yard
        { const old = Object.keys(G.D.game.problems), four = ['gutters_fail', 'ice_dam', 'fence_down', 'roof_leak']; chk(!four.some(t => old.includes(t)), 'the old roll can pick ' + four.filter(t => old.includes(t)));
          chk(four.every(t => FX.allCards().includes(t) && G.D.game.problems[t]), 'the four cards are still there by name'); say(`old roll's list: ${old.length} cards, none of the four; all cards ${FX.allCards().length}`); }
        chk(FX.noTomato() && FX.inSeason('ice_dam') && !FX.inSeason('fence_down') && !FX.smallOf('fence_down') && FX.smallOf('ice_dam'), 'winter cards');
        { const seen = new Set(); for (let r = 0; r < 1; r += .004) { const t = FX.cardRoll(id, 0, r, 1); if (t) seen.add(t); } chk(seen.has('ice_dam') && !seen.has('fence_down'), 'winter rolls: ' + [...seen]); }
        S().day = Math.max(60, d0); chk(!FX.noTomato() && !FX.inSeason('ice_dam') && FX.inSeason('fence_down'), 'cards out of winter');
        { const seen = new Set(); for (let r = 0; r < 1; r += .004) { const t = FX.cardRoll(id, 0, r, 1); if (t) seen.add(t); } chk(!seen.has('ice_dam') && seen.has('fence_down') && seen.has('gutters_fail') && seen.has('roof_leak'), 'spring rolls: ' + [...seen]); say('cards a house can roll in spring: ' + [...seen].join(', ')); }
        for (const t of ['gutters_fail', 'ice_dam', 'fence_down', 'roof_leak']) chk(G.D.game.problems[t] && FX.partOfProblem(t), 'card ' + t);
        }
        if (on('play')) {
        // ---- the upgrades, played from the card: Shingles, then Gutters the next day, and the Fence
        const ten = G.tenantsIn(id).find(drawn);
        for (const [part, games] of [['roof', ['shingles', 'gutters']], ['yard', ['fence']]]) {
          const h = H(id); h.p[part] = h.top[part] = P.pointsFor('D'); delete (h.work || {})[part]; delete (h.booked || {})[part]; delete (h.redo || {})[part]; const c0 = FX.choices(id, part);
          for (let k = 0; k < c0.me.rounds; k++) {
            S().energy = 10; const e0 = S().energy; ui.openHouse(id); await wait(300); ui.openFix(id, 'house', part); await wait(250); const b = $('[data-me="play"]'); if (!chk(b && !b.disabled, `${part} round ${k + 1}: no Me`)) break;
            ui.fixTest = stand(1300); cap = null; lastRes = null; b.click(); await until(() => $('#fixroot'), 10000); await until(() => cap, 10000); await clickDone(); const c = cap, game = c && c.id;
            chk(c && games.includes(game) && S().energy === e0 - P.energyOf(game), `${part} ${k + 1}: played ${game}, energy ${e0}->${S().energy}`);
            chk(c && (c.sprite === ten || c.who === ten), `${part} ${k + 1}: watching ${c && c.sprite}, talking ${c && c.who}, the tenant ${ten}`);
            chk(lastRes && lastRes.round === K.gradeOfRound(game, K.step(K.learn(S()), game), 100, 0), `${game}: grade ${lastRes && lastRes.round}`);
            if (game === 'gutters') chk(c.sim.sides === 2 && !c.v.dry, `gutters: ${c.sim.sides} sides, dry ${c.v.dry}`); if (game === 'fence') chk(c.sim.P.length >= 2, 'fence posts ' + c.sim.P.length);
            say(`${part} round ${k + 1}: ${game}, ${ten} watching, ${lastRes && lastRes.round}`); await reload(id); G.nextDay();
          }
          say(`${part} done: ${P.gradeAt(H(id), part)}`);
        }
        }
        if (on('cards')) {
        // ---- the repair cards you can play: one short step. A C or better fixes it, a D or F doesn't (the energy's gone, the materials aren't)
        S().day = Math.max(60, S().day);
        for (const [type, game, size, w] of [['gutters_fail', 'gutters', s => s.sides === 1 && s.H.length === 3, 0], ['fence_down', 'fence', s => s.P.length === 2, 0], ['roof_leak', 'shingles', s => s.rows.length === 1 && s.N === 5, 0], ['ice_dam', 'gutters', s => s.sides === 1 && s.H.length === 3 && s.tomato == null, 1]]) {
          if (w) winter(); else S().day = Math.max(60, S().day);
          for (const q of [100, 0]) {
            const p = card(id, type); if (!chk(p, 'no card ' + type)) break; S().energy = 10; S().cash = 5000; const e0 = S().energy, m0 = S().cash, parts = G.partsCost(p), sm = FX.smallOf(type);
            ui.openHouse(id); await wait(300); ui.renderHousePanel(); await wait(150); const b = $(`[data-fix="${p.id}:diy"]`);
            if (!chk(b && /⚡/.test(b.textContent) && !/%/.test(b.textContent), `${type}: Me button "${b && b.textContent}"`)) break;
            ui.fixTest = stand(900, { q }); cap = null; b.click(); await until(() => $('#fixroot'), 10000); await until(() => cap, 10000); await clickDone(); await wait(200); const c = cap, open = S().problems.some(x => x.id === p.id);
            chk(c && c.id === game && size(c.sim), `${type}: game ${c && c.id}, size ${c && JSON.stringify({ sides: c.sim.sides, H: c.sim.H && c.sim.H.length, P: c.sim.P && c.sim.P.length, rows: c.sim.rows })}`);
            chk(S().energy === e0 - sm.energy && S().cash === m0 - parts, `${type}: energy ${e0}->${S().energy} (${sm.energy}), cash ${m0}->${S().cash} (${parts})`);
            chk(q === 100 ? !open : open, `${type} at ${q}: still open ${open}`);
            if (w) chk(c.F.info.title === 'Ice dam', 'ice dam title ' + c.F.info.title);
            say(`${type} at ${q}: ${game} ${size(c.sim) ? 'short' : 'FULL'}${w ? ' warm' : ''}, ${open ? 'still open' : 'fixed'}, ${sm.energy} energy, $${parts}`);
          }
        }
        S().day = Math.max(60, S().day);
        }
        if (on('kids')) {
        // ---- a house with children: everybody's out for the day. Nobody in the window or the yard, nobody talks, nobody's back till tomorrow
        const kh = kidHouse();
        if (chk(kh, 'no house with children')) { const ox = _outdoor(kh, 'gutters'); chk(ox.away && ox.sprite === '_nobody' && ox.quiet, 'kids house: ' + JSON.stringify(ox));
          const p = card(kh, 'gutters_fail'); S().energy = 10; ui.openHouse(kh); await wait(500); ui.renderHousePanel(); await wait(150); ui.fixTest = stand(900); cap = null; $(`[data-fix="${p.id}:diy"]`).click();
          await until(() => cap, 15000); const c = cap; await clickDone(); const lines = c ? ['start', 'drip', 'tomato', 'gush', 'sag'].map(k => c.words[k] && c.words[k]()).filter(Boolean) : ['?'];
          chk(c && c.sprite === '_nobody' && c.v.dry && !lines.length, `kids house gutters: sprite ${c && c.sprite}, dry ${c && c.v.dry}, lines ${lines.join(' | ')}`);
          const shown = ui.house.people.filter(q => !q.me && !q.voice && !q.hidden).map(q => q.id); chk(!shown.length && S().fix.out[kh] === S().day, 'still home after the job: ' + shown.join(', '));
          await reload(kh); const shown2 = ui.house.people.filter(q => !q.me && !q.voice && !q.hidden).map(q => q.id); chk(!shown2.length, 'home again after a reload today: ' + shown2.join(', '));
          G.nextDay(); ui.openHouse(kh); await wait(400); const back = ui.house.people.filter(q => !q.me && !q.voice && !q.hidden).length; chk(back > 0, 'nobody came home the next day');
          const of = _outdoor(kh, 'fence'); say(`kids house ${kh}: everybody out for the day (${G.tenantsIn(kh).length} people), nobody shown, no lines; ${back} back the next day; fence: nobody, the neighbor's side line only (${of.quiet})`); }
        }
        if (on('bailey')) {
        // ---- the Baileys': only Dez, clean lines, never dripped on, Bear behind the finished fence. Phil's, Hannah's: nobody
        const bl = bailey(); 
        if (chk(bl, 'no Bailey house')) { for (const g of ['gutters', 'fence', 'shingles']) { const ox = _outdoor(bl, g); chk(ox.who === 'dez' && ox.dry && !ox.sprite && ox.away, `Baileys ${g}: ${JSON.stringify(ox)}`); }
          const p = card(bl, 'gutters_fail'); S().energy = 10; ui.openHouse(bl); await wait(500); ui.renderHousePanel(); await wait(150); ui.fixTest = stand(900); cap = null; $(`[data-fix="${p.id}:diy"]`).click();
          await until(() => cap, 15000); const c = cap; await clickDone(); const dr = c && c.words.drip ? [0, 1, 2, 3, 4].map(() => c.words.drip()).filter(Boolean) : [];
          chk(c && c.who === 'dez' && c.v.dry && c.v.look === 'bailey_dez' && !dr.length, `Baileys gutters: who ${c && c.who}, look ${c && c.v.look}, dry ${c && c.v.dry}, drip lines ${dr.join(' | ')}`);
          const rough = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass)\b/i, all = []; for (const g of ['gutters', 'fence', 'shingles']) { const d = await (await fetch('data/fix/fix_' + g + '.json')).json(); for (const k in d.dez || {}) all.push(...d.dez[k]); }
          chk(!all.some(l => rough.test(l)), 'a rough line of Dez'); chk(!JSON.stringify(all).match(/Phil/), 'Phil in a line of Dez');
          const h = H(bl); h.p.yard = h.top.yard = P.pointsFor('D'); delete (h.work || {}).yard; S().energy = 10; ui.openHouse(bl); await wait(400); ui.openFix(bl, 'house', 'yard'); await wait(250); ui.fixTest = stand(900); cap = null; $('[data-me="play"]').click();
          await until(() => cap, 15000); const cf = cap; await until(() => cf.sim.phase !== 'work', 8000); await wait(300); const proto = Object.getPrototypeOf(Object.getPrototypeOf(cf.v)); chk(cf.v.person !== proto.person && cf.who === 'dez', 'no Bear behind the Baileys\' fence'); await clickDone();
          say(`the Baileys (${bl}): Dez only (${all.length} clean lines), never dripped on, Bear behind the finished fence; everybody else out for the day`); }
        for (const k of ['phil', 'hannah']) { const l = legend(k); if (!l) { say(k + ': no household'); continue; } const ox = _outdoor(l, 'fence'); chk(ox.sprite === '_nobody' && ox.quiet && !ox.who, `${k}'s: ${JSON.stringify(ox)}`); say(`${k}'s house: nobody shown, nobody talks`); }
        }
        S().day = Math.max(60, S().day); if (MOW) RU.learning.built.push('mow');
      }
      if (part0 === 'play') {
        const id = lived() || buy(empty(2).id); const ids = G.tenantsIn(id);
        for (const [part, game] of [['floors', 'floor'], ['bathroom', 'pipes']].filter(x => RU.learning.built.includes(x[1]))) {
          for (const ki of [0, 2]) { const f = fam(game); f.kit = ['borrowed', 'own', 'good'][ki]; f.clsDone = ki > 0; f.advDone = ki === 2; if (ki === 2) f.jobs = 99;
            const h = H(id); h.p[part] = h.top[part] = P.pointsFor('D'); delete (h.work || {})[part]; delete (h.booked || {})[part]; delete (h.redo || {})[part];
            const c0 = FX.choices(id, part), line = [];
            for (let k = 0; k < c0.me.rounds; k++) {
              S().energy = 10; const e0 = S().energy, m0 = S().cash; ui.openHouse(id); await wait(300);
              for (const p of ui.house.people) { const r = ui.house.roomAt(p.x, p.y); if (r && /bath/i.test(FX.kindOfRoom(r))) { p.x = ui.house.byRoom[ui.house.rooms.find(q => FX.kindOfRoom(q) === 'living').id].x + 10; p.state = 'wait'; p.timer = 60; } }
              ui.openFix(id, 'house', part); await wait(250); const b = $('[data-me="play"]'); if (!chk(b && !b.disabled, `${game} ${ki} round ${k + 1}: no Me`)) break;
              ui.fixTest = stand(1300); cap = null; lastRes = null; b.click(); let pick = null;
              if (game === 'floor') { const go = await until(() => $('#fxpGo'), 5000); if (!chk(go, 'no floor picker')) break; const opts = [...document.querySelectorAll('.fxs')]; const w = opts[(k + ki) % opts.length]; w.click(); pick = looksFor('floor')[+w.dataset.k]; go.click(); }
              await until(() => $('#fixroot'), 10000); await until(() => cap, 10000); await clickDone(); const c = cap, st = K.step(K.learn(S()), game), want = K.gradeOfRound(game, st, 100, 0);
              chk(c && c.id === game && S().energy === e0 - P.energyOf(game) && S().cash === m0 - (k === 0 ? c0.me.price : 0), `${game} ${ki}: played ${c && c.id}, energy ${e0}->${S().energy}, cash ${m0}->${S().cash}`);
              chk(lastRes && lastRes.round === want, `${game} ${ki}: grade ${lastRes && lastRes.round}, want ${want}`);
              if (pick) { const rid = Object.keys(S().fix[id] || {}).find(r => (S().fix[id][r] || {}).floor === pick.f); chk(c.wood === pick.wood && rid, `floor: game drew ${c.wood}, picked ${pick.name}; saved in ${rid}`);
                await reload(id); chk(rid && ui.house.byRoom[rid].floor === pick.f, `floor after a reload: ${rid && ui.house.byRoom[rid].floor}`); line.push(`${pick.name} in ${rid}`); }
              else await reload(id);
              if (k < c0.me.rounds - 1) G.nextDay();
            }
            say(`${game} kit ${ki}: ${c0.me.rounds} round(s), now ${P.gradeAt(H(id), part)}${line.length ? ' · ' + line.join(', ') : ''}`);
          }
        }
        // nobody works on the pipes with somebody in the bathroom; no tools near a kid
        if (RU.learning.built.includes('pipes')) { const h = H(id); delete (h.work || {}).bathroom; ui.openHouse(id); await wait(300); const p = ui.house.people.find(q => !q.me && G.tenantsIn(id).includes(q.id)), bath = ui.house.rooms.find(r => FX.kindOfRoom(r) === 'bathroom');
          if (p && bath) { p.x = bath.x + bath.w / 2; p.y = bath.y + bath.h / 2; p.state = 'wait'; p.timer = 60; S().energy = 10; ui.openFix(id, 'house', 'bathroom'); await wait(250); const e0 = S().energy; $('[data-me="play"]').click(); await wait(400);
            chk(!$('#fixroot') && S().energy === e0, 'pipes started with somebody in the bathroom'); say('pipes with ' + G.cast(p.id).name + ' in the bathroom: refused'); closeAll(); } }
        // Dot's lines read the clock
        { const D = G.tenantsIn(id).includes('dot'); say('Dot lives here: ' + D); }
      }
      if (part0 === 'pipesoff' && !RU.learning.built.includes('pipes')) say('Pipes is switched off (being rebuilt): nothing to check');
      else if (part0 === 'pipesoff') {   // Kelly's Pipes bugs (Sawyer's fix): shut the water, loosen every ring by turning left, wiggle the wheel a little
        // left, and wait. While the tag says OFF: no water comes out, the floor gets no wetter, the wheel holds still, and it stays off
        const id = lived() || buy(empty(2).id), h = H(id); h.p.bathroom = h.top.bathroom = P.pointsFor('D'); delete (h.work || {}).bathroom; delete (h.booked || {}).bathroom;
        S().energy = 10; ui.openHouse(id); await wait(300); for (const p of ui.house.people) { const r = ui.house.roomAt(p.x, p.y); if (r && FX.kindOfRoom(r) === 'bathroom') { p.x = ui.house.ww / 2; p.state = 'wait'; p.timer = 60; } }
        ui.openFix(id, 'house', 'bathroom'); await wait(250);
        const R = { drops: 0, dropsOff: 0, wet0: null, wetMax: 0, offFrames: 0, onAgain: 0, dialMoves: 0, freed: [], wrongWay: 0, phase: 'shut', t: 0, tag: [] }; let V = null, Sm = null, lastA = null, idle = 0;
        ui.fixTest = { skipIntro: true, onView: (v, sim) => { V = v; Sm = sim; const d = v.drop.bind(v); v.drop = (...a) => { R.drops++; if (sim.V.every(q => !q.on) && sim.phase === 'work') R.dropsOff++; return d(...a); }; },
          auto: (v, sim, dt) => { R.t += dt || .016; if (sim.over) return; const off = sim.V.every(q => !q.on);   // each pipe has its own wheel now (sim.V): shut them all
            if (R.phase === 'shut') { const va = sim.V.find(q => q.on); if (!va) { R.phase = 'loosen'; R.wet0 = sim.wet; R.k = 0; return; } if (sim.act !== va) sim.grab(va); sim.turn(.25, 1); if (!va.on) sim.let(); return; }
            if (off && sim.phase === 'work') { R.offFrames++; R.wetMax = Math.max(R.wetMax, sim.wet); if (R.wet0 != null && sim.wet > R.wet0 + 1e-9) R.wetUp = (R.wetUp || 0) + 1; }
            else if (R.phase !== 'end') R.onAgain++;
            if (R.phase === 'loosen') { const j = sim.J[R.k]; if (!j) { sim.let(); R.phase = 'slip'; R.st = R.t; return; } if (sim.act !== j) { sim.grab(j); R.off0 = j.off; } sim.turn(-.5, 1);
              if (j.state === 'new' || j.state === 'gone') { R.freed.push(j.i); R.k++; sim.let(); } else if (j.off < R.off0 - .5) { R.wrongWay++; R.k++; sim.let(); } if (R.t > 40) { R.phase = 'slip'; R.st = R.t; } return; }
            if (R.phase === 'slip') { R.w = R.w || 0; const va = sim.V[R.w]; if (R.t - R.st < .3) { if (sim.act !== va) sim.grab(va); sim.turn(-.008, 1); return; } sim.let(); R.st = R.t; if (++R.w < sim.V.length) return; R.phase = 'idle'; lastA = sim.V.map(q => q.a).join(); return; }
            if (R.phase === 'idle') { const a = sim.V.map(q => q.a).join(); if (a !== lastA) R.dialMoves++; lastA = a; if (R.t - R.st > 3) { R.phase = 'end'; const sc = sim.score.bind(sim); sim.score = () => Object.assign(sc(), { q: 60, mistakes: 1 }); if (sim.say) sim.say('over'); else sim.over = true; } } } };
        $('[data-me="play"]').click(); await until(() => $('#fixroot'), 10000); await until(() => R.phase === 'end' || (Sm && Sm.over), 90000);
        const b = await until(() => $('#fixroot [data-go="done"]'), 15000); if (b) b.click(); await until(() => !$('#fixroot'), 8000);
        say(`pipes, water shut off: ${R.offFrames} frames with the tag on OFF, rings loosened by turning left ${R.freed.length}/${Sm ? Sm.J.length : '?'}, water drops while off ${R.dropsOff}, floor wet ${R.wet0 == null ? '?' : R.wet0.toFixed(3)} -> ${R.wetMax.toFixed(3)}, came back on by itself ${R.onAgain} frames, the wheel moved while left alone ${R.dialMoves} frames`);
        chk(R.offFrames > 30, 'the water never went off'); chk(R.dropsOff === 0, `${R.dropsOff} drops of water came out with the tag on OFF`); chk(!R.wetUp, `the floor got wetter with the tag on OFF (${R.wetUp} frames)`);
        chk(R.onAgain === 0, `the water came back on with nobody opening it (${R.onAgain} frames)`); chk(R.dialMoves === 0, `the wheel kept turning when shut (${R.dialMoves} frames)`);
        chk(Sm && R.freed.length === Sm.J.length && R.wrongWay === 0, `turning left loosened ${R.freed.length} of ${Sm && Sm.J.length} rings, ${R.wrongWay} went the wrong way`);
      }
      ui.fixAfter = fa; ui.fixTest = null; console.error = ce;
      return show();
    }
    if (name === 'fixold') {
      const pick = s0 => ({ cash: s0.cash, day: s0.day, owned: s0.owned.slice(), level: s0.level, xp: s0.xp, tenants: JSON.parse(JSON.stringify(s0.tenants)), home: JSON.parse(JSON.stringify(s0.home || null)), myPets: (s0.myPets || []).length ? JSON.parse(JSON.stringify(s0.myPets)) : null, treats: s0.treats || 0, hh: JSON.parse(JSON.stringify(s0.hh || {})) });
      const same = (a, b, what) => { const d = []; for (const k of ['cash', 'day', 'level', 'xp', 'treats']) if (a[k] !== b[k] && !(a[k] == null && b[k] == null)) d.push(`${k} ${a[k]} -> ${b[k]}`);
        if (JSON.stringify(a.owned) !== JSON.stringify(b.owned)) d.push('houses changed');
        for (const t in a.tenants) { const x = a.tenants[t], y = b.tenants[t]; if (!y) { d.push('lost tenant ' + t); continue; } for (const k in x) if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) d.push(`${t}.${k}`); }
        for (const k of ['home', 'myPets', 'hh']) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) { if (k === 'myPets' && a[k] == null) continue; if (k === 'home' && a[k] && b[k]) { for (const q in a[k]) if (JSON.stringify(a[k][q]) !== JSON.stringify(b[k][q])) d.push('home.' + q); } else d.push(k); }
        chk(!d.length, what + ': changed ' + d.join(', ')); return d.length; };
      const tryOld = async (old, what) => {
        const before = pick(old); G.loadGame(JSON.parse(JSON.stringify(old))); await wait(200); G.save(); const back = JSON.parse(JSON.stringify(store.load())); G.loadGame(back); ui.refresh && ui.refresh(); await wait(300);
        const after = pick(S()); same(before, after, what);
        const rk = Object.keys(S().tenants).filter(t => S().tenants[t].house && G.owned(S().tenants[t].house) && FX.rentK(t) !== 1); chk(!rk.length, what + ': rent moved for ' + rk.join(','));
        const hs = S().owned.filter(FX.isHouse), noRec = hs.filter(id => !H(id)); chk(!noRec.length, what + ': no Fix It Up record for ' + noRec.join(','));
        const lk = hs.filter(id => FX.lookOfLot(id) !== G.lot(id).condition); chk(!lk.length, what + ': looks changed on ' + lk.join(','));
        const hearts = Object.keys(before.tenants).filter(t => before.tenants[t].house).map(t => G.hearts(t).toFixed(1)).join(' ');
        say(`${what}: day ${S().day}, cash ${S().cash}, ${S().owned.length} houses, ${Object.keys(S().tenants).filter(t => S().tenants[t].house).length} tenants (hearts ${hearts}), home ${S().home ? S().home.items.length + ' things + ' + (S().home.box || []).length + ' in the box' : 'none'}, pets ${(S().myPets || []).map(p => p.name).join(',') || 'none'}; rents ${hs.map(id => G.rentFor(id)).join(',')}`);
        // a few days on with Fix It Up, a reload, and the old things still there
        for (let i = 0; i < 3; i++) { G.passTime(240); G.collectAll(); G.nextDay(); } await reload();
        chk(S().owned.length === before.owned.length && JSON.stringify(S().home && S().home.items) === JSON.stringify(before.home && before.home.items) && JSON.stringify((S().myPets || []).length ? S().myPets : null) === JSON.stringify(before.myPets), what + ': lost something three days on');
        say(`  three days on: cash ${S().cash}, ${S().fix ? Object.keys(S().fix.houses).length : 0} houses in Fix It Up, home and pets the same`);
      };
      const phone = await fetch('test/fixtures/phone_old.json').then(r => r.json()); await tryOld(phone, 'phone save (real build, day 41)');
      // this game's save with a pet and a home, Fix It Up taken out
      G.loadGame(JSON.parse(JSON.stringify(phone))); S().cash += 500; const pr = FK.PM.adopt({ kind: 'cat', look: (FK.PM.petLooks('cat') || [])[0], name: 'Pickles', sex: 'f' }); chk(pr && pr.ok, 'could not adopt a cat');
      const old = JSON.parse(JSON.stringify(S())); delete old.fix; for (const t in old.tenants) for (const k of ['fk0', 'fk', 'fkDay', 'fkHouse', 'fixMem']) delete old.tenants[t][k];
      await tryOld(old, 'a save with a cat and the home, no Fix It Up');
      return show();
    }
    // ---- 60 days by robot with fixing on: buys, rents, fixes by hand and by crew, classes, kits, hauls; reloads every 3 days
    if (name === 'fixrobot') {
      const days = +(params.get('days') || 60), P = FX.P, cnt = { me: 0, bob: 0, steve: 0, pete: 0, special: 0, useless: 0, cls: 0, kit: 0, haul: 0, reloads: 0, worseHeart: 0 };
      S().seed = +(params.get('seed') || 777); S().cash = 4000; let rnd = 1; const R1 = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < days; i++) {
        const s = S(), d = s.day;
        for (let step = 0; step < 5; step++) {
          G.passTime(120); G.collectAll(); for (const id of s.owned) if (G.bearOn(id)) { G.bearOff(id); G.collectAt(id); }
          if (step === 1) for (const p of s.problems.filter(p => G.owned(p.house) && !p.fixAt).slice()) G.fix(p, s.cash > 500 ? 'pro' : 'cheap');
          if (step === 2) {   // fix something: the worst part of a house, by hand if there's energy and it's worth it, else a crew
            const hs = s.owned.filter(FX.isHouse); const id = hs[Math.floor(R1() * hs.length)];
            if (id) { const h = H(id); if (h.haul) { if (s.energy >= P.energyOf('couch')) { G.spendEnergy(P.energyOf('couch')); FX.haulDone(id, 'couch', 60 + R1() * 40, R1() < .3 ? 1 : 0); } else FX.haulBob(id); cnt.haul++; }
              const parts = P.partsOf(G.lot(id)).filter(k => !(h.booked || {})[k]).sort((a, b) => P.gi(P.gradeAt(h, a)) - P.gi(P.gradeAt(h, b)));
              for (const part of parts.slice(0, 2)) { const c = FX.choices(id, part), pts = G.tenantsIn(id).map(t => s.tenants[t].pts || 0), before = P.gradeAt(h, part);
                if (c.me && !c.me.useless && s.energy >= c.me.energy + 1) { const b = FX.diyBegin(id, part); if (b.ok) { G.spendEnergy(b.energy); const r = FX.diyRoundDone(id, part, b.game, 40 + R1() * 60, R1() < .4 ? 1 : 0); cnt.me++; } }
                else { const who = s.cash > 3000 && c.crews.pete.open ? 'pete' : s.cash > 1200 ? 'steve' : 'bob'; if (c.crews[who] && c.crews[who].useless) { cnt.useless++; continue; } const r = FX.bookCrew(id, part, who); if (!r.ok && r.why === 'special') { FX.bookSpecial(id, part, r.offer); cnt.special++; } else if (r.ok) cnt[who]++; }
                const after = P.gradeAt(H(id), part); if (P.gi(after) < P.gi(before)) { const pts2 = G.tenantsIn(id).map(t => s.tenants[t].pts || 0); if (pts2.some((p, k) => p > pts[k] + 5)) cnt.worseHeart++; }
                break; }
            }
          }
          if (step === 3) {
            const forSale = Object.keys(s.sale).filter(id => !G.owned(id)).sort((a, b) => G.priceOf(a) - G.priceOf(b));
            for (const id of forSale) if (s.cash >= G.priceOf(id) + 1500 && s.owned.length < 12) { G.buy(id); break; }
            for (const id of s.owned) if (NC.isEmpty(id) && !(s.listed || {})[id]) NC.list(id, 'fair');
            for (const id of Object.keys(s.listed || {})) { const a = NC.appsFor(id)[0]; if (a && a.day < d) NC.pick(a.id); }
          }
          if (step === 4) { const L = FX.K.learn(s); const f = L.cur || ['walls', 'yard', 'wood'][d % 3]; if (s.cash > 800) { const r = FX.classGo(f, FX.K.fam(L, f).clsDone); if (r.ok) cnt.cls++; }
            if (s.cash > 2500) for (const f2 of Object.keys(FX.K.families())) { if (FX.K.fam(L, f2).kit === 'borrowed') { if (FX.kitBuy(f2, 'own').ok) cnt.kit++; break; } } }
        }
        // the checks, every day
        for (const id of S().owned.filter(FX.isHouse)) { const h = H(id); if (!chk(!!h, `day ${S().day}: no record for ${id}`)) continue;
          for (const k in h.p) chk(Number.isFinite(h.p[k]) && P.gi(P.gradeAt(h, k)) >= 0, `day ${S().day}: ${id}.${k} = ${h.p[k]}`);
          for (const k in h.booked || {}) chk(h.booked[k].done >= S().day - 1, `day ${S().day}: ${id} ${k} booked past its day`); }
        chk(Number.isFinite(S().cash), 'cash is not a number');
        for (const t in S().tenants) if (S().tenants[t].house && G.owned(S().tenants[t].house)) chk(Number.isFinite(G.rentOf(t)) && G.rentOf(t) > 0, `day ${S().day}: rent for ${t} is ${G.rentOf(t)}`);
        G.nextDay();
        if (i % 3 === 2) { const f0 = JSON.stringify(S().fix), c0 = S().cash, o0 = S().owned.join(); await reload(); cnt.reloads++; chk(JSON.stringify(S().fix) === f0 && S().cash === c0 && S().owned.join() === o0, `day ${S().day}: the reload changed the save`); }
        if (bad.length > 12) break;
      }
      chk(!cnt.worseHeart, `hearts went up after worse work ${cnt.worseHeart} time(s)`);
      const hs = S().owned.filter(FX.isHouse), looks = {}; for (const id of hs) looks[FX.lookOfLot(id)] = (looks[FX.lookOfLot(id)] || 0) + 1;
      const all = {}; for (const id of hs) for (const k in H(id).p) { const g = P.gradeAt(H(id), k); all[g] = (all[g] || 0) + 1; }
      say(`day ${S().day}: cash ${S().cash}, ${hs.length} houses, ${Object.keys(S().tenants).filter(t => S().tenants[t].house && G.owned(S().tenants[t].house)).length} tenants, level ${S().level}`);
      say(`jobs: ${JSON.stringify(cnt)}`); say(`grades now: ${JSON.stringify(all)}; looks: ${JSON.stringify(looks)}`);
      say(`classes: ${Object.entries(FX.K.learn(S()).fam).map(([f, v]) => f + ' ' + (v.clsDone ? 'done' : v.cls) + '/' + v.kit).join(', ')}`);
      return show();
    }
    if (name === 'fixpart2') {
      const P = FX.P, R = FX.rules();
      // ---- 6. hearts: work that left a part worse never earns a heart (Rook: a C over a B gave Roni one)
      chk(FX.heartsFrom('C', true, 'B') === 0 && FX.heartsFrom('B', true, 'B') === 1 && FX.heartsFrom('D', true, 'C') < 0 && FX.heartsFrom('A', false, 'B') === 1 && FX.heartsFrom('F', false, 'C') < 0, 'hearts rule');
      { const h = H(id); h.p.walls = h.top.walls = P.pointsFor('B'); const pts0 = S().tenants.roni.pts; ui.fixTest = autoplay(60, 2); ui.fixRoom = null;
        const b = FX.diyBegin(id, 'walls'), res = b.ok ? FX.diyRoundDone(id, 'walls', b.game, 60, 2) : null; let rounds = 1; while (res && b.ok && !res.done && rounds < 4) { G.nextDay(); const b2 = FX.diyBegin(id, 'walls'); if (!b2.ok) break; Object.assign(res, FX.diyRoundDone(id, 'walls', b2.game, 60, 2)); rounds++; }
        say(`hearts: Roni's walls B -> ${P.gradeAt(H(id), 'walls')} by hand: pts ${pts0} -> ${S().tenants.roni.pts}`); chk(P.gi(P.gradeAt(H(id), 'walls')) >= P.gi('B') || S().tenants.roni.pts <= pts0, 'Roni got a heart for worse walls'); }
      // ---- "Just new paper": same cost and energy, the wall keeps its grade unless the round beats it, and no hearts either way
      { const P2 = FX.P, h = H(id); for (const k of ['walls']) { h.p[k] = h.top[k] = P2.pointsFor('B'); h.by[k] = 'steve'; h.at[k] = 1; delete (h.work || {})[k]; }
        const ten = G.tenantsIn(id), pts0 = ten.map(t => S().tenants[t].pts), m0 = S().cash; S().energy = 10;
        const c = FX.choices(id, 'walls'); chk(c.me && c.me.game === 'wallpaper', 'no wallpaper for the walls');
        ui.openHouse(id); await wait(300); ui.openFix(id, 'living', 'walls'); await wait(200);
        const pb = $('[data-me="paper"]'), mb = $('[data-me="play"]'); chk(!!pb && mb && !mb.disabled, 'no "Just new paper" button, or Do it is grayed');
        say('Me on B walls: ' + ($('.fixcard .fxrow') ? $('.fixcard .fxrow').textContent.replace(/\s+/g, ' ').slice(0, 220) : '?')); closeAll();
        let rounds = 0; for (; rounds < 4; rounds++) { const b = FX.diyBegin(id, 'walls', { paperOnly: true }); if (!b.ok) { G.nextDay(); S().energy = 10; continue; } const r = FX.diyRoundDone(id, 'walls', b.game, 40, 3); if (r && r.done) { chk(r.kept && P2.gradeAt(H(id), 'walls') === 'B' && H(id).by.walls === 'steve', `paper only, a poor round changed the walls: ${P2.gradeAt(H(id), 'walls')} by ${H(id).by.walls}`); break; } G.nextDay(); S().energy = 10; }
        chk(S().cash === m0 - c.me.price, `paper only cost ${m0 - S().cash}, want ${c.me.price}`);
        const pts1 = ten.map(t => S().tenants[t].pts); chk(JSON.stringify(pts0) === JSON.stringify(pts1), 'hearts changed for new paper');
        say(`just new paper (a poor round): walls stay ${P2.gradeAt(H(id), 'walls')} by ${H(id).by.walls}, $${m0 - S().cash}, hearts ${JSON.stringify(pts0)} -> ${JSON.stringify(pts1)}`);
        h.p.walls = h.top.walls = P2.pointsFor('D'); const pts2 = ten.map(t => S().tenants[t].pts); S().energy = 10; G.nextDay(); S().energy = 10;
        for (let k = 0; k < 4; k++) { const b = FX.diyBegin(id, 'walls', { paperOnly: true }); if (!b.ok) { G.nextDay(); S().energy = 10; continue; } const r = FX.diyRoundDone(id, 'walls', b.game, 99, 0); if (r && r.done) break; G.nextDay(); S().energy = 10; }
        const g2 = P2.gradeAt(H(id), 'walls'); chk(P2.gi(g2) > P2.gi('D'), 'paper only, a better round did not raise the walls'); chk(JSON.stringify(ten.map(t => S().tenants[t].pts)) === JSON.stringify(pts2), 'hearts changed for new paper (better round)');
        say(`just new paper (a good round on D walls): walls now ${g2}, hearts unchanged`); }
      // ---- 3. no bad surprises: elm_1's roof is an A
      { const h = H(id); h.p.roof = P.pointsFor('A'); const c = FX.choices(id, 'roof'), cr = c.crews;
        say(`roof A: bob useless ${cr.bob.useless}, steve useless ${cr.steve.useless}, pete useless ${cr.pete.useless} risk ${cr.pete.risk}`);
        chk(cr.bob.useless && cr.steve.useless && !cr.pete.useless && cr.pete.risk, 'useless/risk on an A roof'); const r = FX.bookCrew(id, 'roof', 'steve'); chk(!r.ok && r.why === 'useless', 'Steve was booked on an A');
        ui.openHouse(id); await wait(300); ui.openFix(id, 'house', 'roof'); await wait(200); const sb = $('[data-book="steve"]'); chk(sb && sb.disabled, 'Book Steve not grayed on an A'); chk(/as good as Steve gets/.test($('.fixcard').textContent), 'no "as good as Steve gets" line');
        const ob = $('.oddbar'); chk(!!ob, 'no odds bar'); ob && ob.click(); await wait(100); chk(ob && ob.parentNode.classList.contains('numbers'), 'tapping the bar shows no numbers'); closeAll(); }
      // ---- 4. "1 round"
      chk(/· 1 round$/.test(String(document.createElement('div').textContent = '') + (await import('../ui_fix.js')).FW.meLine(10, 2, 1)), '1 round line');
      // ---- 2-part jobs by Me: the kitchen (Demolition Day, then Cabinets) and the outside (Power Wash, then the Driveway)
      const small = G.D.map.lots.find(l => FX.isHouse(l.id) && !G.owned(l.id) && (l.beds || 1) <= 2 && l.kind !== 'apartment' && G.D.floorplans && G.D.floorplans.plans[l.id] && !G.tenantsIn(l.id).length);
      S().sale[small.id] = 100; G.buy(small.id); const sid = small.id; S().cash = 20000;
      for (const part of ['kitchen', 'outside']) {
        const c = FX.choices(sid, part); chk(!!c.me, 'no Me on the ' + part); if (!c.me) continue; const games = [];
        for (let k = 0; k < c.me.rounds; k++) { S().energy = 10; ui.fixTest = autoplay(80, 1); ui.fixRoom = null; ui.openHouse(sid); await wait(300);
          const nx = FX.P.diyNext(FX.rec(sid), part, S().day) || { game: c.me.game }; games.push(nx.game);
          const p = ui.fixRound(sid, part, 'house', {}); await until(() => $('#fixroot')); await clickDone(); await p; await reload(sid); G.nextDay(); await wait(50); }
        const h = H(sid); say(`me: ${part} ${c.grade} -> ${P.gradeAt(h, part)} by ${h.by[part]} in ${games.join(', ')}`); chk(h.by[part] === 'me' && games.join() === FX.meGames(part).join(), part + ' not done by me in its two games');
      }
      // ---- Dez's lines at the Baileys' (five jobs), nothing for the other real people or for Dez in the others
      { const bh = FK.PM.legendHousehold('baileys', S().day), lots = G.D.map.lots.filter(l => FX.isHouse(l.id) && !G.owned(l.id) && (l.beds || 1) >= 3 && !G.tenantsIn(l.id).length && G.D.floorplans && G.D.floorplans.plans[l.id]);
        const bl = lots[0]; S().sale[bl.id] = 1; G.buy(bl.id); FK.join(bh); FK.keep(bh); NC.settleIn(bh, bl.id);
        const got = ['demolition', 'driveway', 'couch', 'powerwash', 'cabinets', 'wallpaper', 'breaker'].map(g => g + ':' + _speaker(bl.id, g)).join(' ');
        say('the Baileys\' house speaks: ' + got); chk(/demolition:dez driveway:dez couch:dez powerwash:dez cabinets:dez wallpaper:null breaker:null/.test(got), 'Dez lines in the wrong jobs');
        chk(FK.cleanLot(bl.id), 'the Baileys\' is not a clean house'); chk(!FX.specialFor(bl.id, 'bathroom', 0), 'Dremo\'s bathroom line offered at the Baileys\'');
        // the kitchen at the Baileys', by hand: Dez, a clean house, a kid at home
        ui.openHouse(bl.id); await wait(300); S().energy = 10; ui.fixTest = { skipIntro: false }; const p = ui.fixRound(bl.id, 'kitchen', 'house', {}); const st = await until(() => $('#fixroot [data-go="quit"]'), 8000); say(`Baileys' kitchen: start card ${!!st}`); st && st.click(); await p; }
      // ---- at a real person's house with no approved lines, the owner says nothing (neutral lines stay)
      { const WD = await import('./words.js'); await WD.load(); const q = {};
        for (const g of ['demolition', 'driveway', 'powerwash', 'cabinets']) { let w = _words(WD, g, null, true, true); if (typeof w === 'function') w = w('red'); q[g] = Object.entries(w).filter(([k, v]) => ['ask', 'go', 'after', 'beam', 'start', 'paw', 'shoe', 'stripe', 'color', 'bare', 'theory', 'lost', 'doors'].includes(k) && (typeof v === 'function' ? v() : Array.isArray(v) ? v.length : v)).map(([k]) => k); }
        say('quiet owner at Phil\'s: ' + JSON.stringify(q)); chk(Object.values(q).every(a => !a.length), 'an owner line at a real house'); }
      // ---- special crews: Kelly's lines word for word; S+ today; once a week; Lu Lu's switch
      { const parts = Object.keys(R.parts).filter(k => R.parts[k].special); const seen = [];
        for (const part of parts) { S().fix.special = { last: -99 }; const o = FX.specialFor(id2, part, 0); if (!o) { chk(part === 'yard' && !FX.P.partsOf(G.lot(id2)).includes('yard'), 'no special for ' + part); continue; } seen.push(`${part}: ${o.name} "${o.line}"`);
          chk(o.line === R.special_crews[o.crew].lines[part], 'line not word for word: ' + part); }
        say('special crews: ' + seen.join(' | '));
        // the names and lines themselves: four word for word from the old game (landlord_web app.py), four that Kelly replaced on 2026-12-22
        { const OLD = { dremo: ['Dremo Construction', { walls: 'They might bring a monkey to help paint', bathroom: "Hope the monkey won't need to use it after..." }], skyhigh: ['Sky High Co.', { roof: "If it touches the sky, they've already touched it first" }], greenthumb: ['Green Thumb Gang', { yard: "They don't stop until the grass literally sings" }] };
          const NEW = { merle_floors: ['Merle & Merle Flooring', { floors: 'One does the floor. The other one tells him how.' }], payne_windows: ['Payne & Sons Windows', { windows: 'There are no sons. It just looked good on the van.' }], arctic: ['Arctic Pros', { heat: 'Former rocket engineers. Allegedly.' }], sous: ['The Sous Crew', { kitchen: 'Fancy-restaurant kitchens, rental-grade prices' }] };
          const W = Object.assign({}, OLD, NEW), SC = R.special_crews; chk(Object.keys(SC).filter(k => k !== 'notes').sort().join() === Object.keys(W).sort().join(), 'special crews are not the eight: ' + Object.keys(SC));
          for (const [k, [n, L]] of Object.entries(W)) { chk(SC[k] && SC[k].name === n, `${k}: name "${SC[k] && SC[k].name}", want "${n}"`); for (const [pt, l] of Object.entries(L)) chk(SC[k] && SC[k].lines[pt] === l && R.parts[pt].special === k, `${k} ${pt}: line "${SC[k] && SC[k].lines[pt]}"`); }
          const all = JSON.stringify(SC) + JSON.stringify(R.parts); chk(!/toro|cilda|big dog|nasa|michelin/i.test(all), 'an old name in the rules'); say('special crew names and lines: the 4 old ones word for word, the 4 new ones as Kelly wrote them'); }
        S().fix.special = { last: -99 }; chk(!!FX.specialFor(id2, 'floors', 0) && !FX.specialFor(id2, 'roof', 0), 'two special crews in one week');
        S().fix.special = { last: -99 }; const o = FX.specialFor(id2, 'walls', 0); const before = P.gradeAt(H(id2), 'walls'), m0 = S().cash, r = FX.bookSpecial(id2, 'walls', o);
        chk(r.ok && P.gradeAt(H(id2), 'walls') === 'S+' && S().cash === m0 - o.price && o.price === FX.choices(id2, 'walls').crews.pete.price, 'special crew: not S+ today at Pete\'s price');
        say(`special: ${o.name} on the walls ${before} -> ${P.gradeAt(H(id2), 'walls')}, $${o.price}; card says "${FX.choices(id2, 'walls').by}" by ${FX.crewName(H(id2).crewBy.walls)}`);
        S().legends = S().legends || {}; S().legends.gone = S().legends.gone || {}; const was = S().legends.gone.lulu; S().legends.gone.lulu = S().day;
        const n1 = FX.crewName('dremo'); R.switches.lulu_with_dremo = false; const n2 = FX.crewName('dremo'); R.switches.lulu_with_dremo = true; if (was == null) delete S().legends.gone.lulu; else S().legends.gone.lulu = was;
        say(`Lu Lu's switch: on ${n1}, off ${n2}, story not over ${FX.crewName('dremo')}`); chk(n1 === 'Lu Lu & Dremo' && n2 === 'Dremo Construction' && FX.crewName('dremo') === 'Dremo Construction', 'Lu Lu switch');
        // through the card: Book Pete, and he knows somebody
        S().xp = 99999; S().level = Math.max(S().level || 1, 3); S().fix.special = { last: -99 }; ui.openHouse(id2); await wait(300); ui.openFix(id2, 'house', 'floors'); await wait(200);
        const rnd = Math.random; Math.random = () => 0; const pb = $('[data-book="pete"]'); pb && pb.click(); Math.random = rnd; await wait(200);
        chk(!!$('#spYes'), 'no special crew card after Book Pete'); say('special card: ' + ($('.fixcard') ? $('.fixcard').textContent.replace(/\s+/g, ' ').slice(0, 160) : 'none')); const sp = $('#spPete'); sp && sp.click(); await wait(200); chk(H(id2).booked && H(id2).booked.floors && H(id2).booked.floors.who === 'pete', '"Just Pete" did not book Pete'); closeAll(); }
      // ---- something left behind: haul it yourself, or Bob
      { H(id).haul = { day: S().day, thing: 'couch' }; S().energy = 10; ui.openHouse(id); await wait(200); ui.openFix(id, 'house'); await wait(200); chk(!!$('[data-haul="me"]'), 'no haul row');
        ui.fixTest = autoplay(95, 0); const m0 = S().cash; $('[data-haul="me"]').click(); await until(() => $('#fixroot')); await clickDone(); await wait(300);
        say(`haul: by hand, cash ${m0} -> ${S().cash}, left ${JSON.stringify(H(id).haul || null)}`); chk(!H(id).haul, 'the couch is still there');
        H(id).haul = { day: S().day, thing: 'piano' }; await reload(); const m1 = S().cash, r = FX.haulBob(id); chk(r.ok && S().cash === m1 - R.moveout.haul.bob_price && !H(id).haul, 'Bob did not haul it'); }
      // ---- night class and tools: the best grade goes up
      { const L = FX.K.learn(S()); const b0 = FX.K.best(L, 'wallpaper'); S().energy = 10; S().cash = 20000;
        const e1 = FX.classGo('walls'); const again = FX.classGo('walls'); chk(e1.ok && !again.ok && again.why === 'tonight', 'two evenings in one night'); const other = FX.classGo('yard'); chk(!other.ok, 'two classes at once');
        G.nextDay(); S().energy = 10; const e2 = FX.classGo('walls'); await reload(); const b1 = FX.K.best(FX.K.learn(S()), 'wallpaper'); chk(e2.ok && e2.done && P.gi(b1) > P.gi(b0), 'the class did not raise the best grade');
        const k = FX.kitBuy('walls', 'own'); const b2 = FX.K.best(FX.K.learn(S()), 'wallpaper'); say(`class: wallpaper best ${b0} -> ${b1} after 2 evenings ($${e1.pay}), own kit ($${k.price}) -> ${b2}`);
        ui.setScreen('map'); ui.tapLot(G.lot('shop_1889_bldg')); await wait(200); chk(!!$('.fixcard') && /Night class/.test($('.fixcard').textContent), 'tapping the 1889 Building opens no class card'); closeAll();
        ui.tapLot(G.lot('shop_hardware')); await wait(200); chk(!!$('.fixcard') && /Okoro Hardware/.test($('.fixcard').textContent), 'tapping the Hardware lot opens no tools card'); closeAll(); }
      // ---- leases by hearts, applicants by look
      { const info = { weeks: 8 }, ids = ['roni']; S().tenants.roni.pts = 80; const w4 = FX.leaseWeeks(ids, info); S().tenants.roni.pts = 40; const w2 = FX.leaseWeeks(ids, info);
        say(`lease: 4 hearts ${w4} weeks, 2 hearts ${w2} weeks (first lease 8)`); chk(w4 === 8 + 2 * R.tenancy.lease_weeks_per_heart && w2 === 8, 'lease weeks by hearts');
        const ks = {}; for (const l of G.D.map.lots.filter(x => FX.isHouse(x.id))) ks[FX.lookOfLot(l.id)] = FX.appsK(l.id); say('applicants by look: ' + JSON.stringify(ks)); chk(ks.wreck < 1 && ks.decent === 1, 'applicants by look'); }
      // ---- the look on the map: everything at A is "loved"; let it go to F and it's a wreck
      { await LK.init(); const h = H(id2); const was = JSON.stringify(h.p); for (const k in h.p) h.p[k] = P.pointsFor('A'); h.by.roof = h.by.roof || 'steve';
        const l1 = LK.lookNow(id2), c1 = LK.changed(id2); const art = await LK.houseArt(id2); for (const k in h.p) h.p[k] = P.pointsFor('F'); const l2 = LK.lookNow(id2), art2 = await LK.houseArt(id2);
        say(`looks: all A ${l1} (changed ${c1}, loved things ${art && art.loved.length}), all F ${l2} (picture from ${art2 && art2.img && art2.img.src.split('/').pop()})`); chk(l1 === 'loved' && c1 && art && art.loved.length > 0 && l2 === 'wreck' && /looks_houses/.test(art2.img.src), 'map looks'); h.p = JSON.parse(was); }
      // ---- the report: who pays what
      { const r = FX.report(id); say('report pays: ' + JSON.stringify(r.pays)); chk(r.pays.length && r.pays[0].ids.includes('roni'), 'report: no line for Roni'); }
      G.nextDay(); await wait(200); say(`a day later: day ${S().day}, no errors`);
      return show();
    }
    if (name === 'fixshot') {
      const shot = params.get('shot') || 'card', lot = params.get('lot') || id;
      ui.openHouse(lot); await wait(900); const liv = house.rooms.find(r => FX.kindOfRoom(r) === (params.get('room') || 'living')) || house.rooms[0];
      if (shot === 'panel') { document.getElementById('housePanel').scrollTop = 9999; await wait(300); window.__freeze = true; return; }
      ui.onTapRoom(liv); await wait(300); if (shot === 'chip') { clearTimeout(ui.fixChipT); window.__freeze = true; return; }
      if (shot === 'report') { ui.openReport(lot); await wait(400); window.__freeze = true; return; }
      if (shot === 'pete') { S().xp = 999; S().level = 3; }
      if (shot === 'busy') { H(lot).p.roof = H(lot).top.roof = FX.P.pointsFor('D'); FX.bookCrew(lot, 'roof', 'steve'); }
      if (shot === 'useless') { H(lot).p.roof = H(lot).top.roof = FX.P.pointsFor('A'); ui.openFix(lot, 'house', 'roof'); await wait(400); const ob = document.querySelectorAll('.oddbar'); if (ob[1]) ob[1].click(); await wait(200); window.__freeze = true; return; }
      if (shot === 'special') { S().xp = 999; S().level = 3; S().fix.special = { last: -99 }; ui.openFix(lot, 'house', params.get('part') || 'floors'); await wait(300); const rnd = Math.random; Math.random = () => 0; const pb = $('[data-book="pete"]'); pb && pb.click(); Math.random = rnd; await wait(400); window.__freeze = true; return; }
      if (shot === 'haul') { H(lot).haul = { day: S().day, thing: params.get('thing') || 'couch' }; ui.openFix(lot, 'house'); await wait(400); window.__freeze = true; return; }
      if (shot === 'classes') { S().xp = 999; S().level = 2; FX.classGo('walls'); G.nextDay(); S().energy = 10; S().level = 2; ui.closeModal && ui.closeModal(); ui.setScreen('map'); ui.tapLot(G.lot('shop_1889_bldg')); await wait(400); window.__freeze = true; return; }
      if (shot === 'tools') { FX.kitBuy('walls', 'own'); ui.setScreen('map'); ui.tapLot(G.lot('shop_hardware')); await wait(400); window.__freeze = true; return; }
      if (shot === 'reportA' || shot === 'reportF' || shot === 'reportR') { const g = shot === 'reportA' ? 'A' : shot === 'reportF' ? 'F' : 'D'; for (const k in H(lot).p) H(lot).p[k] = FX.P.pointsFor(g); H(lot).by.roof = 'steve'; H(lot).at.roof = S().day;
        if (shot === 'reportR') { H(lot).p.roof = FX.P.pointsFor('C'); H(lot).p.walls = FX.P.pointsFor('C'); }
        ui.openReport(lot); await wait(1500); window.__freeze = true; return; }
      if (shot === 'maplooks' || shot === 'mapnight') { const a = lot, b = params.get('lot2') || 'elm_2'; if (!G.owned(b)) { S().sale[b] = 1; G.buy(b); }
        for (const k in H(a).p) H(a).p[k] = FX.P.pointsFor('A'); H(a).by.roof = 'steve'; for (const k in H(b).p) H(b).p[k] = FX.P.pointsFor('F'); H(b).by.roof = 'bob';
        if (params.get('lot3')) { const c = params.get('lot3'); if (!G.owned(c)) { S().sale[c] = 1; G.buy(c); } for (const k in H(c).p) H(c).p[k] = FX.P.pointsFor('C'); H(c).by.roof = 'bob'; }
        if (shot === 'mapnight') S().energy = 0;
        ui.closeHouse ? ui.closeHouse() : 0; ui.setScreen('map'); await LK.init(); const la = G.lot(a), lb = G.lot(b); map.v.cx = (la.x + la.w / 2 + lb.x + lb.w / 2) / 2; map.v.cy = (la.y + la.h / 2 + lb.y + lb.h / 2) / 2; map.v.z = +(params.get('z') || 3); map.v.clamp && map.v.clamp();
        await wait(2500); say(`looks: ${a} ${LK.lookNow(a)}, ${b} ${LK.lookNow(b)}`); window.__freeze = true; return; }
      if (shot === 'demo' || shot === 'wash' || shot === 'drive' || shot === 'demokids' || shot === 'cabs' || shot === 'couch') {
        let L2 = lot; if (shot === 'demokids') { const bh = FK.PM.legendHousehold('baileys', S().day); L2 = G.D.map.lots.find(l => FX.isHouse(l.id) && !G.owned(l.id) && (l.beds || 1) >= 3 && !G.tenantsIn(l.id).length && G.D.floorplans && G.D.floorplans.plans[l.id]).id; S().sale[L2] = 1; G.buy(L2); FK.join(bh); FK.keep(bh); NC.settleIn(bh, L2); ui.openHouse(L2); await wait(600); }
        const part = shot === 'wash' || shot === 'drive' ? 'outside' : 'kitchen';
        if (shot === 'drive' || shot === 'cabs') { S().energy = 10; const b = FX.diyBegin(L2, part); FX.diyRoundDone(L2, part, b.game, 80, 0); G.nextDay(); }
        S().energy = 10; ui.fixTest = { skipIntro: params.get('intro') ? false : true };
        if (shot === 'couch') { H(L2).haul = { day: S().day, thing: params.get('thing') || 'couch' }; ui.openFix(L2, 'house'); await wait(300); $('[data-haul="me"]').click(); }
        else ui.fixRound(L2, part, 'house', {});
        await until(() => $('#fixroot canvas')); await wait(+(params.get('ms') || 2500)); window.__freeze = true; return; }
      if (shot === 'card' || shot === 'pete' || shot === 'busy') { ui.openFix(lot, params.get('kind') || 'living', params.get('part') || null); await wait(400);
        if (params.get('probe')) { const m = document.querySelector('#overlay .modal'), mr = m.getBoundingClientRect(); say(`modal ${Math.round(mr.left)}-${Math.round(mr.right)} sw ${m.scrollWidth} cw ${m.clientWidth} vw ${innerWidth}`); for (const e of m.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.right > mr.right - 8) say(`${e.tagName}.${e.className} ${Math.round(r.left)}-${Math.round(r.right)} w${Math.round(r.width)}`); } }
        window.__freeze = true; return; }
      ui.fixRoom = { id: liv.id, kind: 'living', r: liv };
      if (shot === 'pick') { ui.fixMe(lot, 'walls', 'living'); await until(() => $('.fxsw')); const sw = document.querySelectorAll('.fxsw .fxs'); if (sw[5]) sw[5].click(); await wait(900); window.__freeze = true; return; }
      if (shot === 'game' || shot === 'box') { ui.fixTest = { skipIntro: true }; const p = shot === 'box' ? ui.fixRound(lot, 'wiring', 'house', {}) : ui.fixRound(lot, 'walls', 'living', { room: liv, paper: 'floral', paperColor: 0 }); await until(() => $('#fixroot canvas')); await wait(2500); window.__freeze = true; return; }
      if (shot === 'start') { ui.fixTest = null; ui.fixRound(lot, 'walls', 'living', { room: liv, paper: 'floral', paperColor: 0 }); await until(() => $('#fixroot .fx-card')); await wait(900); window.__freeze = true; return; }
      if (shot === 'stamp' || shot === 'room') { ui.fixTest = Object.assign(autoplay(91, 0), { quick: false }); const p = ui.fixRound(lot, 'walls', 'living', { room: liv, paper: 'atomic', paperColor: 0 }); await until(() => $('#fixroot [data-go="done"]')); await wait(1400);
        if (shot === 'stamp') { window.__freeze = true; return; } $('#fixroot [data-go="done"]').click(); await p; await wait(1600); window.__freeze = true; return; }
    }
  } catch (e) { bad.push('THREW ' + (e && e.stack || e)); show(); }
}
