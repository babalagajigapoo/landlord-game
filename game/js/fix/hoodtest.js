// Neighborhoods (Kip, the climb): ?test=fixhoods&part=rules|travel|days|oldsave|loop
//   rules    the data, opening at Level 2, the keys, the rent slots, buying and running a house in Northside from Midtown's map
//   travel   the town screen, going and coming back, pictures let go, Go to house, Real Estate in groups, a reload while away
//   days     a robot plays 60 days owning houses in both (&days=60)
//   oldsave  old saves: nothing lost, nothing moved; one already past Level 2 gets Northside the next morning
//   loop     the whole loop from a new game in one run: the opening, buy, fix, rent, sell, Level 2, buy in Northside
//   keep     every neighborhood with keep zones (&hood=riverside for one): at -2, -1, +2 and +3 in all four seasons, not one
//            keep-zone pixel of the ground changes (honor_keep.png: the jokes, and Riverside's river places and water's edge)
//            and no street prop, bunting or shrub touches one
//   squatrow My Houses says Squatter (not Empty) for a house a squatter is in, like the map tag
//   &pic=town|ns|estate   pictures (no checks)
import * as G from '../game.js';
import * as LV from '../levels.js';
import * as HD from '../hoods.js';
import * as MK from '../market.js';
import * as N from '../newcomers.js';
import * as SN from '../streetname.js';
import * as store from '../store.js';
import * as HN from './honor.js';
import * as HM from './honormap.js';
import * as GR from './ground.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { for (let t = 0; t < ms; t += 50) { const v = f(); if (v) return v; await wait(50); } return null; };
const S = () => G.S;
const $ = id => document.getElementById(id);
const ns = id => HD.hoodOf(id) === 'northside';
const toLevel = n => { const need = LV.XP_AT[n] - (S().xp || 0); if (need > 0) LV.addXP(need + 1, 'test'); };
const closeAll = () => { const o = $('overlay'); if (o) o.classList.add('hidden'); };

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  const part = params.get('part') || 'rules', pic = params.get('pic');
  if (pic) return pics(pic, ui, mapv, params);
  if (part === 'squatrow') return squatRow(ui, chk, say);
  if (part === 'keep') return keepCheck(ui, mapv, chk, say, params.get('hood'));
  if (part === 'fetch') return fetchSizes(ui, mapv, chk, say);
  if (part === 'rules') return rules(ui, chk, say);
  if (part === 'travel') return travel(ui, mapv, house, chk, say);
  if (part === 'days') return days(ui, mapv, chk, say, +(params.get('days') || 60));
  if (part === 'oldsave') return oldsave(ui, chk, say);
  if (part === 'loop') return loop(ui, mapv, house, chk, say);
  chk(false, 'no such part ' + part);
}

// ---------------------------------------------------------------- the rules
async function rules(ui, chk, say) {
  const L = HD.LIST.map(h => h.id); chk(L[0] === 'midtown' && L[1] === 'northside' && L.every((h, i) => !i || HD.meta(h).level >= HD.meta(L[i - 1]).level), 'neighborhoods: ' + L);
  const nsl = HD.lotsOf('northside'), mid = HD.lotsOf('midtown');
  chk(nsl.length > 100 && nsl.every(l => l.id.startsWith('ns_')), `Northside lots: ${nsl.length}, all ns_: ${nsl.every(l => l.id.startsWith('ns_'))}`);
  chk(nsl.every(l => String(l.street).startsWith('northside:')), 'a Northside street key without its neighborhood');
  chk(mid.every(l => !l.id.startsWith('ns_') && !String(l.street || '').includes(':')), 'a Midtown lot changed');
  chk(!nsl.some(l => mid.some(m => m.id === l.id)), 'a lot id in both');
  chk(G.lot('ns_cedar_1') && G.lot('ns_cedar_1').hood === 'northside' && HD.current() === 'midtown', 'G.lot does not see Northside while Midtown is on screen');
  chk(SN.names('northside:Cedar Rd').short === 'Cedar Rd', 'Northside street shows its key: ' + SN.names('northside:Cedar Rd').short);
  // Level 1: closed
  chk(LV.level() === 1 && !HD.isOpen('northside'), 'Northside open at Level 1');
  chk(!LV.streetOpen('northside:Cedar Rd') && LV.streetOpen('Elm St'), 'street opening wrong at Level 1');
  chk(HD.openLots().every(l => l.hood === 'midtown'), 'the rules see Northside before it opens');
  for (let i = 0; i < 8; i++) { G.nextDay(); G.deliver(true); }
  chk(!Object.keys(S().sale).some(ns), 'Northside houses for sale at Level 1: ' + Object.keys(S().sale).filter(ns));
  ui.setScreen('map'); $('hood').click(); await wait(200);
  const cards = [...document.querySelectorAll('#hoodPick .hpk')];
  chk(cards.length === HD.LIST.length && /You're here/.test(cards[0].textContent) && /Opens at Level 2/.test(cards[1].textContent) && cards.slice(1).every((c, i) => c.disabled === !HD.canLook(HD.LIST[i + 1].id) && c.textContent.includes('Opens at Level ' + HD.LIST[i + 1].level)), 'the picker with Northside closed: ' + cards.map(c => c.textContent).join(' | '));
  $('hood').click(); await wait(100); chk(!$('hoodPick'), 'the picker did not close on a second tap');
  closeAll();
  // rent slots: 2 / 3 / 4 (applicants per house stay 1 / 2 / 3)
  chk(LV.listSlots() === 2 && LV.appSlots() === 1, `Level 1: list ${LV.listSlots()} apps ${LV.appSlots()}`);
  chk(LV.levelLine(3).includes('A third empty house') && LV.levelLine(6).includes('A fourth empty house'), 'the level lines for the rent slots');
  chk(LV.UNLOCKS[2][0][0] === 'hood_northside', 'Level 2 does not open Northside on the level-up machine');
  // Level 2: open
  const news0 = S().news.length; toLevel(2);
  chk(LV.level() === 2 && HD.isOpen('northside') && LV.streetOpen('northside:Cedar Rd'), 'Northside not open at Level 2');
  const forNs = Object.keys(S().sale).filter(id => ns(id) && !G.owned(id));
  chk(forNs.length >= 2 && forNs.length <= 3, 'Northside for sale the moment it opens: ' + forNs.length);
  chk(S().news.slice(news0).some(n => /Northside is open/.test(n.text)), 'no news line for Northside opening');
  const SLOT = await import('./slot.js'); chk(SLOT.prizeFor(2) === 'house', 'the slot machine prize for Level 2 is ' + SLOT.prizeFor(2));
  // buy one from Midtown's map, run it
  S().cash = 50000; const id = forNs[0], p = G.priceOf(id), ok = G.buy(id);
  chk(ok && G.owned(id), 'could not buy ' + id); chk(!S().flags.OWN_1_CEDAR && !Object.keys(S().flags).some(f => /^OWN_\d+_(CEDAR|RIDGE|NORTH)/.test(f)), 'a story flag from a Northside house');
  const FX = await import('./fixup.js'); chk(!!FX.rec(id), 'Fix It Up has no record of ' + id);
  chk(N.isEmpty(id) && N.canList(id), 'cannot list ' + id);
  N.list(id, 'fair'); for (let i = 0; i < 6 && !N.appsFor(id).length; i++) { G.nextDay(); G.deliver(true); }
  const a = N.appsFor(id)[0]; chk(!!a, 'no applicant at the Northside house in 6 days');
  if (a) { N.pick(a.id); chk(G.tenantsIn(id).length > 0, 'nobody moved in'); }
  const cash = S().cash; for (let i = 0; i < 8; i++) { G.nextDay(); G.deliver(true); G.passTime(60 * 12); G.collectAll(); }
  say(`bought ${G.lot(id).address} (${id}) for ${G.fmtMoney(p)}; tenants ${G.tenantsIn(id).join(',')}; cash ${G.fmtMoney(cash)} -> ${G.fmtMoney(S().cash)}`);
  const pr = G.openProblem(id, 'dead_burner'); chk(!!(S().problems || []).find(q => q.house === id), 'a problem would not open at ' + id);
  const HN = await import('./honor.js'); const st = G.lot(id).street; chk(HN.stepOf ? HN.stepOf(st) != null : true, 'honor has no step for ' + st);
  chk(N.listedCount() <= LV.listSlots(), 'listed over the cap');
  // the cap counts both neighborhoods together
  for (const m of ['elm_2', 'elm_4']) if (!G.owned(m)) { S().sale[m] = S().sale[m] || 1000; G.buy(m); }
  const empties = S().owned.filter(x => N.isEmpty(x) && !(S().listed || {})[x]); let listed = 0; for (const x of empties) if (N.canList(x)) { N.list(x, 'fair'); listed++; }
  chk(N.listedCount() === Math.min(LV.listSlots(), N.listedCount()) && N.listedCount() <= 2, `listed ${N.listedCount()} at Level 2 (cap ${LV.listSlots()})`);
  toLevel(3); chk(LV.listSlots() === 3 && LV.appSlots() === 2, `Level 3: list ${LV.listSlots()} apps ${LV.appSlots()}`);
  toLevel(6); chk(LV.listSlots() === 4 && LV.appSlots() === 3, `Level 6: list ${LV.listSlots()} apps ${LV.appSlots()}`);
  // a save with a Northside house stays open even if the level were lower
  const o = JSON.parse(JSON.stringify(S())); o.level = 1; o.xp = 0; G.loadGame(o); chk(HD.isOpen('northside'), 'Northside closed on a save that owns a house there');
  chk(G.owned(id), 'the Northside house is gone after a reload');
  say(`levels: L1 list 2/apps 1, L3 3/2, L6 4/3; Northside for sale on opening: ${forNs.length}`);
}

// ---------------------------------------------------------------- the town screen and travel
async function travel(ui, mapv, house, chk, say) {
  toLevel(2); S().cash = 99999;
  const forNs = Object.keys(S().sale).filter(id => ns(id) && !G.owned(id)); const id = forNs[0]; G.buy(id);
  const midImg = HD.lotsOf('midtown') && G.D.map.img;
  ui.setScreen('map'); $('hood').click(); await wait(250);
  const go = document.querySelector('#hoodPick [data-hood="northside"]'); chk(go && !go.disabled, 'Northside cannot be picked');
  chk(go && /1 house yours/.test(go.textContent), 'Northside line: ' + (go || {}).textContent);
  if (go) go.click();
  const got = await until(() => HD.current() === 'northside', 8000); chk(got, 'never got to Northside');
  await wait(300);
  chk($('hoodName').textContent === 'Northside', 'header says ' + $('hoodName').textContent);
  chk(mapv.v.ww === G.D.map.w && mapv.v.wh === G.D.map.h, 'the map view kept the old size');
  chk(G.D.map.img && G.D.map.img !== midImg, 'Northside has no picture of its own');
  chk(!mapv.walkers.some(w => ['gerald', 'dot', 'grandma', 'roni'].includes(w.who)), 'Midtown people walking in Northside');
  chk(S().hood === 'northside', 'S.hood is ' + S().hood);
  const l = G.lot(id); const [sx, sy] = mapv.v.ws(l.x + l.w / 2, l.y + l.h / 2); chk(sx > -50 && sy > -50 && sx < mapv.v.W + 50 && sy < mapv.v.H + 50, 'the view did not land on your Northside house');
  // a Midtown house from here: travel back, then open
  ui.openHouse('elm_2'); const back = await until(() => HD.current() === 'midtown' && ui.screen === 'house', 8000);
  chk(back && ui.houseId === 'elm_2', 'opening a Midtown house from Northside: ' + HD.current() + ' ' + ui.screen + ' ' + ui.houseId);
  chk(!HD.meta('northside') || !(G.D.world.hoods.northside.map), 'Northside pictures kept after leaving');
  chk(G.D.world.hoods.midtown.map.img, 'Midtown lost its picture');
  // Go to house on a text from a Northside tenant
  N.list(id, 'fair'); for (let i = 0; i < 6 && !N.appsFor(id).length; i++) { G.nextDay(); G.deliver(true); }
  const a = N.appsFor(id)[0]; if (a) N.pick(a.id); const t = G.tenantsIn(id)[0];
  if (chk(!!t, 'nobody moved into the Northside house')) {
    ui.setScreen('map'); ui.thread = t; ui.tab && ui.tab('messages'); ui.openThread(t); await wait(300);
    const b = $('thHouse'); chk(!!b, 'no Go to house for ' + t);
    if (b) { b.click(); const ok = await until(() => HD.current() === 'northside' && ui.screen === 'house' && ui.houseId === id, 8000); chk(ok, `Go to house: ${HD.current()} ${ui.screen} ${ui.houseId}`); }
    await wait(400); chk(house.plan && house.plan.rooms && house.plan.rooms.length, 'the Northside house has no rooms');
  }
  // My Houses in groups; For Sale shows the one you're in, with a switch
  ui.setScreen('map'); ui.tab('houses'); await wait(300);
  const heads = [...document.querySelectorAll('.hoodhead')].map(h => h.textContent.replace(/\s+/g, ' ').trim()); chk(heads.length === 2 && /^Midtown/.test(heads[0]) && /^Northside · 1 house/.test(heads[1]), 'My Houses groups: ' + heads.join(' / '));
  ui.tab('estate'); await wait(300);
  const sw = [...document.querySelectorAll('#listPanel .hoodsw [data-shood]')]; chk(sw.length === 2 && sw.find(b => b.dataset.shood === HD.current()).classList.contains('on'), 'For Sale switch: ' + sw.map(b => b.textContent).join(' | '));
  const rowsIn = () => [...document.querySelectorAll('#listPanel .lrow[data-lot]')].map(r => HD.hoodOf(r.dataset.lot));
  chk(rowsIn().every(h => h === HD.current()), 'For Sale shows another neighborhood: ' + rowsIn());
  const other = sw.find(b => b.dataset.shood !== HD.current()); if (other) { other.click(); await wait(300); chk(rowsIn().length && rowsIn().every(h => h === other.dataset.shood), 'For Sale switch did not switch: ' + rowsIn()); }
  ui.tab('estate'); await wait(200); ui.tab('estate'); await wait(200);
  const row = [...document.querySelectorAll('#listPanel .hoodsw [data-shood="northside"]')][0]; if (row) row.click(); await wait(200);
  chk(!!document.querySelector('#listPanel [data-lot^="ns_"]'), 'no Northside row for sale');
  // a reload while in Northside comes back there
  G.save(); const back2 = JSON.parse(JSON.stringify(store.load())); chk(back2.hood === 'northside', 'the save does not keep where you were: ' + back2.hood);
  // back home through the town screen
  ui.setScreen('map'); await wait(100); $('hood').click(); await wait(200); const gm = document.querySelector('#hoodPick [data-hood="midtown"]'); if (gm) gm.click();
  chk(await until(() => HD.current() === 'midtown', 6000), 'never got back to Midtown'); await wait(200);
  chk($('hoodName').textContent === 'Midtown' && mapv.walkers.some(w => w.who === 'gerald' || w.who === 'grandma'), 'Midtown came back without its people');
  say(`went to Northside, back by a house, Go to house, My Houses ${heads.join(' / ')}, For Sale switch`);
}

// ---------------------------------------------------------------- 60 days owning in both
async function days(ui, mapv, chk, say, DAYS) {
  toLevel(2); S().cash = 6000;
  const FX = await import('./fixup.js');
  const rent = { midtown: 0, northside: 0 }, probs = { midtown: 0, northside: 0 }, moved = { midtown: 0, northside: 0 }, fixes = { midtown: 0, northside: 0 };
  let errs0 = document.getElementById('testlog').textContent.length, trips = 0, maxSale = { midtown: 0, northside: 0 };
  const seen = new Set((S().problems || []).map(p => p.id || p.house + p.type + p.opened));
  for (let d = 0; d < DAYS; d++) {
    // buy: the cheapest in each neighborhood when there's money, till 4 in each
    for (const h of ['midtown', 'northside']) {
      const mine = S().owned.filter(x => HD.hoodOf(x) === h).length; if (mine >= 4) continue;
      const c = Object.keys(S().sale).filter(x => !G.owned(x) && HD.hoodOf(x) === h).sort((a, b) => G.priceOf(a) - G.priceOf(b))[0];
      if (c && S().cash > G.priceOf(c) + 400) G.buy(c);
    }
    for (const h of ['midtown', 'northside']) maxSale[h] = Math.max(maxSale[h], Object.keys(S().sale).filter(x => !G.owned(x) && HD.hoodOf(x) === h).length);
    for (const x of S().owned) if (N.isEmpty(x) && !(S().listed || {})[x] && N.canList(x)) N.list(x, 'fair');
    for (const x of Object.keys(S().listed || {})) { const a = N.appsFor(x)[0]; if (a) N.pick(a.id); }
    for (const p of (S().problems || []).slice()) { if (!G.owned(p.house) || p.fixAt) continue; const k = p.id || p.house + p.type + p.opened; if (!seen.has(k)) { seen.add(k); probs[HD.hoodOf(p.house)]++; } if (S().cash > G.problemCost(p, 'cheap') + 200) { const r = G.fix(p, 'cheap'); if (r && r.ok) fixes[HD.hoodOf(p.house)]++; } }
    const c0 = S().cash; G.passTime(60 * 10);
    for (const x of S().owned) { const r0 = G.rentReadyAt(x); if (r0) rent[HD.hoodOf(x)] += r0; }
    G.collectAll(); for (const w of Object.keys(S().msgs.pending || {})) { const e = G.pendingEvent(w); if (e) G.reply(w, 0); }
    const before = {}; for (const x of S().owned) before[x] = G.tenantsIn(x).length;
    G.nextDay(); G.deliver(true);
    for (const x of S().owned) if (before[x] && !G.tenantsIn(x).length) moved[HD.hoodOf(x)]++;
    // travel now and then, the way a player would
    if (d % 9 === 4) { await HD.go(HD.current() === 'midtown' ? 'northside' : 'midtown'); trips++; await wait(120); mapv.update(0.1); mapv.draw(); }
    chk(S().cash > -1e6 && isFinite(S().cash), 'money went strange on day ' + S().day);
  }
  const ownBy = h => S().owned.filter(x => HD.hoodOf(x) === h).length;
  chk(ownBy('northside') >= 2 && ownBy('midtown') >= 2, `owned: Midtown ${ownBy('midtown')} Northside ${ownBy('northside')}`);
  chk(rent.northside > 0, 'no rent from Northside in ' + DAYS + ' days');
  chk(probs.northside > 0, 'no problems ever came up in Northside');
  chk(maxSale.northside <= 4, 'Northside buried the player: ' + maxSale.northside + ' for sale at once');
  const errs = document.getElementById('testlog').textContent.slice(errs0); chk(!/ERR |REJ |CON /.test(errs), 'errors on the way: ' + errs.slice(0, 300));
  const recs = S().owned.filter(x => FX.isHouse(x) && !FX.rec(x)); chk(!recs.length, 'houses with no Fix It Up record: ' + recs);
  say(`${DAYS} days: day ${S().day}, level ${LV.level()}, cash ${G.fmtMoney(S().cash)}; owned Midtown ${ownBy('midtown')} Northside ${ownBy('northside')}; rent Midtown ${G.fmtMoney(rent.midtown)} Northside ${G.fmtMoney(rent.northside)}; problems ${probs.midtown}/${probs.northside}; fixed ${fixes.midtown}/${fixes.northside}; move-outs ${moved.midtown}/${moved.northside}; most for sale at once ${maxSale.midtown}/${maxSale.northside}; trips ${trips}; squatter ${JSON.stringify((S().honor || {}).squat || null)}`);
}

// ---------------------------------------------------------------- old saves
async function oldsave(ui, chk, say) {
  const strip = o => { delete o.hood; delete o.hoodSeen; return o; };
  // 1. a Level 4 save from before neighborhoods
  G.S.cash = 99999; for (const m of ['elm_1', 'elm_5', 'elm_3']) if (!G.owned(m)) { S().sale[m] = S().sale[m] || 1000; G.buy(m); }
  toLevel(4);
  const o = strip(JSON.parse(JSON.stringify(S()))); const owned0 = o.owned.slice(), cash0 = o.cash, sale0 = Object.keys(o.sale).sort().join(), ten0 = JSON.stringify(o.tenants);
  G.loadGame(JSON.parse(JSON.stringify(o)));
  chk(JSON.stringify(S().owned) === JSON.stringify(owned0) && S().cash === cash0 && JSON.stringify(S().tenants) === ten0, 'the old save changed on load');
  chk(Object.keys(S().sale).sort().join() === sale0, 'for sale changed on load');
  chk(HD.current() === 'midtown', 'an old save did not start in Midtown');
  chk(HD.isOpen('northside'), 'a Level 4 old save has Northside closed');
  G.nextDay(); G.deliver(true);
  const nsSale = Object.keys(S().sale).filter(ns); chk(nsSale.length >= 2, 'a Level 4 old save got no Northside houses the next morning: ' + nsSale.length);
  chk(Object.keys(S().sale).filter(x => !ns(x)).length >= 1, 'Midtown lost its listings');
  // 2. a Level 1 save: Northside stays shut
  G.newGame(); const o1 = strip(JSON.parse(JSON.stringify(S()))); G.loadGame(o1);
  chk(!HD.isOpen('northside'), 'Level 1 old save opened Northside'); for (let i = 0; i < 5; i++) { G.nextDay(); G.deliver(true); } chk(!Object.keys(S().sale).some(ns), 'Northside listings for a Level 1 save');
  // 3. the saves the test folder keeps
  let n = 0;
  for (const f of ['test/fixtures/phone_now.json', 'test/fixtures/phone_old.json', 'test/fixtures/clem.json', 'test/fixtures/protected_legends.json']) {
    let j = await fetch(f).then(r => r.ok ? r.json() : null).catch(() => null); if (j && j.save) j = j.save; if (!j || !j.owned) continue; n++;
    const before = JSON.stringify(j.owned); G.loadGame(j); chk(JSON.stringify(S().owned) === before, f + ': owned changed'); chk(HD.current() === 'midtown', f + ': not in Midtown');
  }
  say(`old Level 4 save: kept ${owned0.length} houses and ${G.fmtMoney(cash0)}; Northside listings next morning ${nsSale.length}; Level 1 save stays shut; fixture saves loaded: ${n}`);
}

// ---------------------------------------------------------------- the whole loop from a new game
async function loop(ui, mapv, house, chk, say) {
  const OP = await import('./opening.js'), SQ = await import('./squat.js'), SL = await import('./sell.js'), FX = await import('./fixup.js');
  await OP.load(); for (let i = 0; i < 60 && !(SQ.ready() && SL.on()); i++) await wait(100);
  const next = (n = 1) => { for (let i = 0; i < n; i++) { G.passTime(60 * 10); G.collectAll(); G.nextDay(); G.deliver(true); } };
  G.newGame(); const o = OP.O(); chk(o && o.step === 'intro', 'no opening on a new game'); if (!o) return;
  o.step = 'chet';
  // 1. the opening: pay Chet, buy Roni's and Dot's
  const steps = SQ.offerSteps(); const r = OP.payChet(steps[steps.length - 1]); chk(r && r.result === 'deal', 'Chet: ' + JSON.stringify(r));
  // (since the sell-first opening, paying Chet leaves too little for both: the selling itself is fixscreens&part=opening's to check)
  if (S().cash < OP.stillNeed() + 100) S().cash = OP.stillNeed() + 100;
  for (const id of ['elm_1', 'elm_5']) chk(G.buy(id), 'could not buy ' + id); G.deliver(true);
  chk(OP.O().step === 'done', 'the opening did not finish'); say(`opening done day ${S().day}, cash ${G.fmtMoney(S().cash)}`);
  // 2. fix: the faucet that comes with Dot's
  const p = (S().problems || []).find(q => q.house === 'elm_5'); if (chk(!!p, 'no problem at Dot\'s')) { const f = G.fix(p, 'cheap'); chk(f && f.ok, 'fix: ' + JSON.stringify(f)); }
  // 3. rent: Grandma's old place is empty, list it and take an applicant
  const home = FX.rules().honor.open.house; let rented = false;
  for (let d = 0; d < 20 && !rented; d++) {
    for (const x of S().owned) if (N.isEmpty(x) && !(S().listed || {})[x] && N.canList(x)) N.list(x, 'fair');
    for (const x of Object.keys(S().listed || {})) { const a = N.appsFor(x)[0]; if (a) { N.pick(a.id); rented = true; } }
    for (const q of (S().problems || []).slice()) if (G.owned(q.house) && !q.fixAt && S().cash > G.problemCost(q, 'cheap') + 300) G.fix(q, 'cheap');
    for (const w of Object.keys(S().msgs.pending || {})) if (G.pendingEvent(w)) G.reply(w, 0);
    next();
  }
  chk(rented, 'never rented an empty house'); say(`rented by day ${S().day}; level ${LV.level()} xp ${Math.round(S().xp)}`);
  // 4. sell: a cheap one bought to flip
  const flips = () => Object.keys(S().sale).filter(x => !G.owned(x) && !G.tenantsIn(x).length).sort((a, b) => G.priceOf(a) - G.priceOf(b));
  let flip = flips()[0];
  if (flip && S().cash < G.priceOf(flip) + 100) S().cash = G.priceOf(flip) + 100;   // (the loop's point is the steps, not saving up)
  let sold = false;
  let gotFlip = flip && G.buy(flip);
  if (gotFlip && G.tenantsIn(flip).length) {   // Clem came with it (peoplemaker.js, once a game): he stays, flip another
    say(`(${G.cast(G.tenantsIn(flip)[0]).name || 'someone'} came with ${G.lot(flip).address}; flipping another)`); flip = flips()[0]; for (let d = 0; d < 20 && !flip; d++) { next(); flip = flips()[0]; }
    if (flip && S().cash < G.priceOf(flip) + 100) S().cash = G.priceOf(flip) + 100; gotFlip = flip && G.buy(flip);
  }
  if (chk(gotFlip && !G.tenantsIn(flip).length, 'could not buy an empty house to flip')) {
    SL.ownedDays(flip); S().honor.since[flip] = S().day - 30; const pu = SL.putUp(flip);
    for (let d = 0; d < 10 && !sold; d++) { const of = SL.offers(flip); if (of.length) { SL.take(flip, of.sort((a, b) => b.price - a.price)[0].buyer); sold = !G.owned(flip); } else next(); }
    chk(sold, 'the flip never sold: ' + JSON.stringify(pu));
  }
  // 5. Level 2 from playing (rent, fixes, the sale): keep playing until it comes
  let lv2 = LV.level() >= 2 ? S().day : null;
  for (let d = 0; d < 60 && LV.level() < 2; d++) {
    for (const x of S().owned) if (N.isEmpty(x) && !(S().listed || {})[x] && N.canList(x)) N.list(x, 'fair');
    for (const x of Object.keys(S().listed || {})) { const a = N.appsFor(x)[0]; if (a) N.pick(a.id); }
    for (const q of (S().problems || []).slice()) if (G.owned(q.house) && !q.fixAt && S().cash > G.problemCost(q, 'cheap') + 300) G.fix(q, 'cheap');
    for (const w of Object.keys(S().msgs.pending || {})) if (G.pendingEvent(w)) G.reply(w, 0);
    next(); if (LV.level() >= 2) lv2 = S().day;
  }
  chk(lv2, `no Level 2 in 60 more days (xp ${Math.round(S().xp)} of ${LV.XP_AT[2]})`);
  chk(HD.isOpen('northside'), 'Northside not open at Level 2');
  // the slot machine shows it
  await wait(300); const slot = document.querySelector('.slotov'); if (slot) chk(/Northside/.test(slot.textContent), 'the level-up machine does not say Northside'); else say('(the level-up machine was not on screen at this moment)');
  if (slot && slot._close) slot._close(); await wait(200);
  // 6. buy in Northside, through the town screen
  const forNs = Object.keys(S().sale).filter(x => ns(x) && !G.owned(x)).sort((a, b) => G.priceOf(a) - G.priceOf(b));
  chk(forNs.length + (ns(flip) ? 1 : 0) >= 2, 'Northside houses for sale: ' + forNs.length);
  closeAll(); ui.setScreen('map'); $('hood').click(); await wait(200); const go = document.querySelector('#hoodPick [data-hood="northside"]'); if (go) go.click();
  chk(await until(() => HD.current() === 'northside', 8000), 'never got to Northside');
  let id = forNs[0]; const short = G.priceOf(id) - S().cash; if (short > 0) say(`(saving up ${G.fmtMoney(short)} for ${G.lot(id).address})`);
  // saving up like a player: the everyday chores, and when somebody else gets the house first, save for the next cheapest one (2026-12-23)
  const pickNs = () => Object.keys(S().sale).filter(x => ns(x) && !G.owned(x)).sort((a, b) => G.priceOf(a) - G.priceOf(b))[0];
  for (let d = 0; d < 40; d++) {
    if (S().sale[id] == null) { const o2 = pickNs(); if (o2) { say(`(day ${S().day}: ${G.lot(id).address} went off the market while saving up; ${G.lot(o2).address} instead)`); id = o2; } }
    if (S().sale[id] != null && S().cash >= G.priceOf(id)) break;
    for (const q of (S().problems || []).slice()) if (G.owned(q.house) && !q.fixAt && S().cash > G.problemCost(q, 'cheap') + 300) G.fix(q, 'cheap');
    for (const x of S().owned) if (N.isEmpty(x) && !(S().listed || {})[x] && N.canList(x)) N.list(x, 'fair');
    for (const x of Object.keys(S().listed || {})) { const a = N.appsFor(x)[0]; if (a) N.pick(a.id); }
    next();
  }
  const bought = S().sale[id] != null && G.buy(id); chk(bought, `could not buy ${id} for ${G.priceOf(id)} with ${S().cash}`);
  say(`flip ${flip} ${sold ? 'sold' : 'NOT sold'}; Level 2 on day ${lv2}; bought ${id} (${G.lot(id).address}) in Northside on day ${S().day}; owned ${S().owned.join(',')}`);
}

// ---------------------------------------------------------------- pictures
async function pics(pic, ui, mapv, params) {
  toLevel(+(params.get('lv') || 2)); S().cash = 99999;
  const nsl = Object.keys(S().sale).filter(id => ns(id) && !G.owned(id)); if (nsl[0]) G.buy(nsl[0]);
  G.openProblem('elm_1', 'dead_burner');
  if (pic === 'town') { ui.setScreen('map'); $('hood').click(); await wait(500); window.__freeze = true; return 'pic'; }
  if (pic === 'ns') {   // &hood=westwood for another one (with &lv=3)
    const hd = params.get('hood') || 'northside';
    if (params.get('step')) {   // every Northside street at that step, its props all showing (&step=-2 or 3; &st=Ridge Rd for one)
      HN.ensure(); const k = +params.get('step'), one = params.get('st');
      for (const st of HD.streetsOf(hd).map(x => x.name).filter(n => !one || n === HD.key(hd, one))) { const o = S().honor.st[st] || (S().honor.st[st] = { step: 0, last: 1, warn: null, push: [], clean: -99, best: 0 }); o.step = k; o.best = Math.max(o.best || 0, k); o.map = { shown: [], gone: {}, v: 1 }; }
    }
    if (params.get('season')) { const SS = { fall: 1, winter: 29, spring: 57, summer: 85 }; S().day = SS[params.get('season')] || S().day; }
    { const st = document.createElement('style'); st.textContent = '.slotov{display:none!important}'; document.head.appendChild(st); } await HD.go(hd); await wait(800);
    if (params.get('step')) { for (let i = 0; i < 40 && !HM.ready(); i++) await wait(100); for (const st of Object.keys(S().honor.st)) if (HD.streetHood(st) === hd) S().honor.st[st].map.shown = HM.wants(st, S().honor.st[st].step).map(q => q.id); await wait(1500); }
    if (params.get('cx')) { mapv.v.cx = +params.get('cx'); mapv.v.cy = +params.get('cy'); } if (params.get('z')) mapv.v.z = +params.get('z'); await wait(400); window.__freeze = true; return 'pic'; }
  if (pic === 'glow') {   // My Houses glowing, held at its brightest moment
    ui.setScreen('map'); await wait(300); const t = document.querySelector('#bottombar [data-tab="houses"]'); t.classList.add('glow');
    const st = document.createElement('style'); st.textContent = '#bottombar .tab.glow::after, #bottombar .tab.glow > .im, #bottombar .tab.glow > .ic { animation-play-state: paused !important; animation-delay: -0.55s !important; }'; document.head.appendChild(st);
    await wait(400); window.__freeze = true; return 'pic';
  }
  if (pic === 'estate') { for (const m of ['elm_2', 'elm_4']) G.buy(m); ui.tab('estate'); ui.estateTab = params.get('tab') || 'mine'; ui.renderEstate(); await wait(800); window.__freeze = true; return 'pic'; }
  return 'pic';
}

// what a phone fetches: at the start (Midtown on screen), then on going to Northside (and back). Sizes as files, before any gzip.
async function fetchSizes(ui, mapv, chk, say) {
  const list = () => performance.getEntriesByType('resource').map(e => ({ u: e.name.replace(location.origin + '/', ''), b: e.decodedBodySize || e.encodedBodySize || 0 }));
  const group = L => { const g = {}; for (const e of L) { const k = /\.(png|jpg|webp)/.test(e.u) ? 'pictures' : /\.json/.test(e.u) ? 'data' : /\.js/.test(e.u) ? 'code' : /\.(ogg|mp3|wav|m4a)/.test(e.u) ? 'sounds' : 'other'; g[k] = (g[k] || 0) + e.b; } return Object.entries(g).map(([k, v]) => k + ' ' + (v / 1024 | 0) + ' KB').join(', '); };
  const kb = L => (L.reduce((a, e) => a + e.b, 0) / 1024) | 0;
  await wait(2500); const a = list();
  say(`start (Midtown): ${a.length} files, ${kb(a)} KB (${group(a)})`);
  say('  Northside files fetched at the start: ' + (a.filter(e => /northside/.test(e.u)).map(e => e.u.replace(/.*northside\//, '') + ' ' + (e.b / 1024 | 0) + ' KB').join(', ') || 'none'));
  toLevel(2); S().cash = 99999;
  await HD.go('northside'); await wait(3000);
  const b = list().slice(a.length);
  say(`going to Northside: ${b.length} more files, ${kb(b)} KB: ` + b.map(e => e.u.replace(/^assets\/map\//, '') + ' ' + (e.b / 1024 | 0)).join(', '));
  chk(!b.some(e => /assets\/map\/map_|assets\/map\/houses|assets\/honor\//.test(e.u)), 'going to Northside fetched Midtown pictures');
  chk(b.filter(e => /northside\/(map_|looks_[a-z]+\.png)/.test(e.u)).length <= 2, 'more than one season fetched');
  await HD.go('midtown'); await wait(1500); const c = list().slice(a.length + b.length);
  say(`back to Midtown: ${c.length} more files, ${kb(c)} KB` + (c.length ? ': ' + c.map(e => e.u + ' ' + (e.b / 1024 | 0)).join(', ') : ''));
}

// keep zones: the ground picture against the plain map, pixel by pixel inside honor_keep.png, and every prop's box
async function keepCheck(ui, mapv, chk, say, only) {
  toLevel(Math.max(...HD.LIST.map(h => h.level))); HN.ensure();
  const SS = { summer: 85, fall: 1, winter: 29, spring: 57 }, px = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const data = (im, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, h).data; };
  const hoods = HD.LIST.filter(h => h.keep && (!only || h.id === only));
  chk(hoods.length, 'no neighborhood with keep zones' + (only ? ' called ' + only : ''));
  for (const h of hoods) {
    const km = await px(HD.folder(h.id) + 'honor/honor_keep.png'); if (!chk(km, h.id + ': no honor_keep.png')) continue;
    const W = km.width, H = km.height, K = data(km, W, H), kp = []; for (let i = 0; i < W * H; i++) if (K[i * 4 + 3] && (K[i * 4] || K[i * 4 + 1] || K[i * 4 + 2])) kp.push(i);
    const kset = new Uint8Array(W * H); for (const i of kp) kset[i] = 1;
    const touches = b => { for (let y = Math.max(0, b[1] | 0); y < Math.min(H, Math.ceil(b[3])); y++) for (let x = Math.max(0, b[0] | 0); x < Math.min(W, Math.ceil(b[2])); x++) if (kset[y * W + x]) return true; return false; };
    let changed = 0, painted = 0, props = 0, near = [];
    for (const season of Object.keys(SS)) {
      S().day = SS[season];
      for (const k of [-2, -1, 2, 3]) {
        for (const st of HD.streetsOf(h.id).map(x => x.name)) { const o = S().honor.st[st] || (S().honor.st[st] = { step: 0, last: 1, warn: null, push: [], clean: -99, best: 0 }); o.step = k; o.best = Math.max(o.best || 0, k); o.map = { shown: [], gone: {}, v: 1 }; }
        if (HD.current() !== h.id) await HD.go(h.id); else if (G.D.map.season !== season) { const i = await px(HD.seasonFile(h.id, season)); G.D.map.img = i; G.D.map.season = season; }
        for (let i = 0; i < 60 && !HM.ready(); i++) await wait(100);
        if (G.D.map.season !== season) { const i = await px(HD.seasonFile(h.id, season)); G.D.map.img = i; G.D.map.season = season; }
        for (const st of Object.keys(S().honor.st)) if (HD.streetHood(st) === h.id) S().honor.st[st].map.shown = HM.wants(st, k).map(q => q.id);
        for (let i = 0; i < 50 && !GR.ready(); i++) { mapv.update(0.05); mapv.draw(); await wait(100); }
        for (let i = 0; i < 40; i++) { mapv.update(0.05); mapv.draw(); await wait(30); if (i > 12 && GR.stats().on && G.D.map.img !== GR.base()) break; }
        chk(GR.stats().on, `${h.id} ${season} ${k}: the street ground never went on`);
        const A = data(G.D.map.img, W, H), B = data(GR.base(), W, H);
        let c = 0; for (const i of kp) { const j = i * 4; if (A[j] !== B[j] || A[j + 1] !== B[j + 1] || A[j + 2] !== B[j + 2]) c++; }
        let d = 0; for (let i = 0; i < W * H; i++) { const j = i * 4; if (A[j] !== B[j] || A[j + 1] !== B[j + 1] || A[j + 2] !== B[j + 2]) d++; }
        changed += c; painted += d; if (c) say(`${h.id} ${season} ${k}: ${c} keep-zone pixels changed`);
        await wait(560); mapv.draw(); const boxes = HM.shownBoxes().concat(GR.drawnProps().map(p => p.slice(1)));
        props += boxes.length; for (const b of boxes) if (touches(b)) near.push(`${season} ${k} ${b.map(v => v | 0)}`);
      }
    }
    chk(!changed, `${h.id}: ${changed} keep-zone pixels changed`);
    chk(painted > 0, `${h.id}: the street ground changed nothing at all`);
    chk(!near.length, `${h.id}: ${near.length} props on a keep zone: ${near.slice(0, 6).join(' | ')}`);
    say(`${h.id}: ${kp.length} keep-zone pixels; 4 seasons x steps -2 -1 +2 +3: ${changed} of them changed while ${painted} map pixels did; ${props} props shown, ${near.length} touching one`);
  }
}

async function squatRow(ui, chk, say) {
  const SQ = await import('./squat.js'); for (let i = 0; i < 60 && !SQ.ready(); i++) await wait(100);
  HN.ensure(); S().cash = 99999;
  let id = S().owned.find(x => G.lot(x) && FX0(x) && !G.tenantsIn(x).length);
  if (!id) { id = Object.keys(S().sale).filter(x => !G.owned(x) && !G.tenantsIn(x).length && HD.hoodOf(x) === 'midtown')[0]; chk(id && G.buy(id), 'could not buy an empty house'); }
  const row = () => { ui.housesTab = 'empty'; ui.setScreen('houses'); ui.renderHouses(); const r = document.querySelector(`.myhouses [data-house="${id}"] .sub`); return r ? r.textContent : null; };
  const before = row(); chk(before && /Empty|Up for rent/.test(before), 'before: ' + before);
  S().honor.squat = null; SQ.moveIn(id, 'chet', S().day, []); chk(SQ.at(id), 'no squatter moved in');
  await wait(100); const now = row(); chk(now && /^Squatter/.test(now) && !/Empty/.test(now), 'with a squatter: ' + now);
  S().honor.squat = null; const after = row(); chk(after && /Empty|Up for rent/.test(after), 'after he goes: ' + after);
  say(`${G.lot(id).address}: "${before}" -> "${now}" -> "${after}"`);
}
const FX0 = id => G.lot(id).kind !== 'shop';
