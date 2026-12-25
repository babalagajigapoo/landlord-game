// The screen rework (Kip, round 7): ?test=fixscreens&part=nav   and pictures: &pic=map|houses|empty|sale|crew|messages|thread|me|ndpick|house|chet[&open=1]
import * as G from '../game.js';
import * as N from '../newcomers.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 6000) => { for (let t = 0; t < ms; t += 50) { const v = f(); if (v) return v; await wait(50); } return null; };
const $ = id => document.getElementById(id);
const S = () => G.S;
const tabBtn = t => document.querySelector(`#bottombar .tab[data-tab="${t}"]`);
const vis = e => !!(e && e.offsetParent !== null && !e.classList.contains('hidden') && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0');

// a town with something in it: Roni's and Dot's bought, rent waiting, a problem, a text, an empty house up for rent
function setup() {
  S().cash = Math.max(S().cash, 6000);
  for (const id of ['elm_1', 'elm_5', 'elm_4']) if (!G.owned(id)) { S().sale[id] = S().sale[id] || 1000; G.buy(id); }
  G.deliver(true); G.passTime(60 * 6);
  if (!G.problemsAt('elm_5').length) G.openProblem('elm_5', 'drip_faucet');
  if (N.isEmpty('elm_4') && N.canList('elm_4')) N.list('elm_4', 'fair');
}

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  // any error in the console while a part runs fails it (the red strip on screen)
  const r = await run0(name, ui, mapv, house, params, logEl, out, bad, chk, say);
  if (!params.get('pic') && r !== 'pic') { const errs = (logEl.textContent.match(/^(CON|ERR) .*$/gm) || []); chk(!errs.length, 'errors: ' + errs.slice(0, 3).join(' | ')); }
  return r;
}
async function run0(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  const pic = params.get('pic');
  if (params.get('part') === 'opening') return opening(ui, mapv, house, chk, say, params);
  if (pic) return pics(pic, ui, mapv, house, params);
  if (params.get('part') === 'clouds') return clouds(ui, mapv, house, chk, say, params);
  if (params.get('part') === 'wide') { setup(); ui.setScreen('map'); await wait(500); const app = $('app'), A = app.getBoundingClientRect(); const o = []; for (const e of app.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.width && r.right > A.right - 3) o.push((e.id || e.className || e.tagName) + ' ' + Math.round(r.right)); } const culprits = []; for (const e of app.querySelectorAll('*')) { if (e.closest('#testlog')) continue; const d = e.style.display; e.style.display = 'none'; if (app.scrollWidth <= app.clientWidth) culprits.push(e.id || String(e.className) || e.tagName); e.style.display = d; }
  say(`app ${Math.round(A.right)} scroll ${app.scrollWidth}/${app.clientWidth}: ` + o.slice(0, 15).join(' | ') + ' || hiding fixes it: ' + culprits.slice(0, 12).join(' | ')); return; }
  if (params.get('part') === 'five') return five(ui, mapv, house, chk, say, params);
  if (params.get('part') === 'house') return houseView(ui, mapv, house, chk, say);
  return nav(ui, mapv, house, chk, say);
}

async function pics(pic, ui, mapv, house, params) {
  if (pic !== 'chet') setup();
  const o = $('overlay'); if (o) o.classList.add('hidden');
  ui.setScreen('map'); await wait(300);
  if (pic === 'houses' || pic === 'empty') { tabBtn('houses').click(); await wait(300); if (pic === 'empty') { document.querySelector('[data-ht="empty"]').click(); await wait(300); } }
  if (pic === 'sale') { tabBtn('estate').click(); await wait(400); }
  if (pic === 'crew') { tabBtn('crew').click(); await wait(400); }
  if (pic === 'messages') { $('phoneBtn').click(); await wait(400); }
  if (pic === 'thread') { $('phoneBtn').click(); await wait(300); ui.openThread('roni'); await wait(400); }
  if (pic === 'me') { $('meBtn').click(); await wait(400); }
  if (pic === 'ndpick') { S().energy = Math.max(S().energy, 3); ui.renderTop(); await wait(100); $('btnNextDay').click(); await wait(400); }
  if (pic === 'night') { S().energy = 0; ui.renderTop(); await wait(300); }
  if (pic === 'house') { ui.openHouse(params.get('lot') || 'elm_1'); await wait(900); if (params.get('open')) { ui.setSheet(true); await wait(700); if (params.get('page')) { ui.sheetGo(params.get('page')); await wait(400); } } }
  if (pic === 'chet') {
    const id = 'elm_2'; const OP = await import('./opening.js'); OP.setup(); ui.refresh && ui.refresh(); await wait(200); ui.openHouse(id); await wait(900); if (params.get('open')) { ui.setSheet(true); await wait(700); if (params.get('page')) { ui.sheetGo(params.get('page')); await wait(400); } }
  }
  if (pic === 'home') { S().me = S().me && S().me.made ? S().me : { look: (await import('../me.js')).defaultLook(), made: true }; ui.enterHome({ spark: false }); await wait(1600); if (params.get('open')) { ui.setSheet(true); await wait(700); } }
  if (pic === 'cloud') { const t = +(params.get('at') || 450); window.__cloudsAt = t; if (params.get('tint')) ui.cloudTint = () => params.get('tint'); ui.openHouse('elm_1'); await wait(t + 400); return 'pic'; }
  if (params.get('ring')) { ui.ringPhone(); await wait(+params.get('ring')); }
  await wait(+(params.get('hold') || 300)); window.__freeze = true;
  return 'pic';
}

// the bar, the red X, the phone, the face, For Sale, My Houses
async function nav(ui, mapv, house, chk, say) {
  setup(); ui.setScreen('map'); await wait(300);
  const T = ['houses', 'estate', 'crew'];
  chk(!document.querySelector('#bottombar [data-tab="map"]') && !document.querySelector('#bottombar [data-tab="messages"]') && !document.querySelector('#bottombar [data-tab="me"]'), 'the old Map / Messages / Me tabs are still in the bar');
  chk(vis(tabBtn('houses')) && vis(tabBtn('estate')) && vis(tabBtn('crew')) && !vis(tabBtn('business')), 'the bar: ' + [...document.querySelectorAll('#bottombar .tab')].filter(vis).map(b => b.dataset.tab));
  const nd = $('btnNextDay').getBoundingClientRect(), bar = $('bottombar').getBoundingClientRect();
  chk(Math.abs((nd.left + nd.width / 2) - (bar.left + bar.width / 2)) < 3, `Next day is not in the middle: ${Math.round(nd.left + nd.width / 2)} vs ${Math.round(bar.left + bar.width / 2)}`);
  chk(nd.top < bar.top, 'Next day does not stand up out of the bar');
  for (const t of T) {
    tabBtn(t).click(); await wait(500);
    const want = { houses: 'houses', estate: 'estate', crew: 'crew' }[t];
    chk(ui.screen === want, `${t}: screen is ${ui.screen}`);
    chk(tabBtn(t).classList.contains('xon') && tabBtn(t).querySelector('.tl').textContent === 'Close' && vis(tabBtn(t).querySelector('.xmark')), `${t}: its button is not a red X saying Close`);
    chk($('phoneBtn').classList.contains('tucked'), `${t}: the phone did not tuck away`);
    // tap another: swaps
    const other = T[(T.indexOf(t) + 1) % T.length]; tabBtn(other).click(); await wait(500);
    chk(MENU(ui.screen) && !tabBtn(t).classList.contains('xon') && tabBtn(other).classList.contains('xon'), `${t} -> ${other}: did not swap (${ui.screen})`);
    tabBtn(other).click(); await wait(500);
    chk(ui.screen === 'map' && !document.querySelector('#bottombar .xon'), `${other}: tapping the X did not go back to the map (${ui.screen})`);
    chk(!$('phoneBtn').classList.contains('tucked'), 'the phone did not come back');
    chk(![...document.querySelectorAll('#bottombar .tab .xmark')].some(vis), 'a red X stayed on a closed button');
  }
  // the phone: opens Messages, is the Close
  const n0 = G.unreadCount(); chk(n0 > 0 ? vis($('msgBadge')) && $('msgBadge').textContent === String(Math.min(n0, 9)) + (n0 > 9 ? '+' : '') : true, `phone badge ${$('msgBadge').textContent} for ${n0} unread`);
  $('phoneBtn').click(); await wait(500); chk(ui.screen === 'messages' && $('phoneBtn').classList.contains('xon'), 'the phone did not open Messages');
  $('phoneBtn').click(); await wait(500); chk(ui.screen === 'map', 'the phone did not close Messages');
  // a text lands: the phone shakes
  ui.lastUnread = 0; ui.renderTop(); await wait(60); chk($('phoneBtn').classList.contains('ring') || G.unreadCount() === 0, 'the phone did not shake for a new text');
  // the face: Me
  $('meBtn').click(); await wait(500); chk(ui.screen === 'me' && $('meBtn').classList.contains('xon'), 'the face did not open Me');
  $('meBtn').click(); await wait(500); chk(ui.screen === 'map', 'the face did not close Me');
  // My Houses: rows, needs first, one tap in, Home, Collect
  tabBtn('houses').click(); await wait(500);
  const rows = [...document.querySelectorAll('#listPanel [data-house]')]; chk(/Midtown · \d+ house/.test((document.querySelector('#listPanel .hoodhead') || {}).textContent || ''), 'no Midtown heading in My Houses');
  chk(rows.length === S().owned.filter(id => G.tenantsIn(id).length).length, `My Houses rented rows ${rows.length}`);
  const needs = rows.map(r => r.classList.contains('needs')); chk(needs.indexOf(false) === -1 || needs.lastIndexOf(true) < needs.indexOf(false), 'the houses that need you are not on top');
  chk(!!$('hhHome'), 'no Home at the top of My Houses');
  const ready = S().owned.reduce((a, id) => a + G.rentReadyAt(id), 0);
  if (ready) { const c0 = S().cash; $('hhCollect').click(); await wait(1500); chk(S().cash >= c0 + ready - 1, `Collect in My Houses: ${c0} -> ${S().cash}, ${ready} waiting`); }
  document.querySelector('[data-ht="empty"]').click(); await wait(300);
  chk(document.querySelectorAll('#listPanel [data-house]').length === S().owned.filter(id => !G.tenantsIn(id).length).length, 'Empty tab rows');
  document.querySelector('[data-ht="rented"]').click(); await wait(300);
  const r1 = document.querySelector('#listPanel [data-house]'); const id1 = r1 && r1.dataset.house; if (r1) r1.click();
  chk(await until(() => ui.screen === 'house' && ui.houseId === id1, 3000), 'one tap did not go into the house');
  // a menu over a house: back to the same house
  $('phoneBtn').click(); await wait(500); chk(ui.screen === 'messages' && !$('housewrap').classList.contains('hidden'), 'Messages over a house hid the house');
  $('phoneBtn').click(); await wait(500); chk(ui.screen === 'house' && ui.houseId === id1 && house.lotId !== null, `closing Messages did not come back to the house (${ui.screen} ${ui.houseId})`);
  ui.setScreen('map'); await wait(300);
  // For Sale: only houses for sale, the map still showing
  tabBtn('estate').click(); await wait(500);
  chk(!document.querySelector('#listPanel .ptabs') && !$('mapwrap').classList.contains('hidden'), 'For Sale: tabs still there or the map is gone');
  const forSale = [...document.querySelectorAll('#listPanel [data-lot]')].map(r => r.dataset.lot); chk(forSale.every(id => !G.owned(id)), 'For Sale lists a house you own');
  tabBtn('estate').click(); await wait(500);
  // Next day: with energy, a choice first; nothing while a menu slides or somebody's carried
  await wait(600); S().energy = 4; ui.renderTop(); const d0 = S().day;
  $('btnNextDay').click(); await wait(300); chk(vis($('ndPick')) && S().day === d0, 'Next day with energy did not ask first');
  $('btnNextDay').click(); await wait(100); chk(ui.sleeping || S().day === d0 + 1, 'a second tap on Next day did not go to the next day');
  await until(() => !ui.sleeping, 15000); await wait(1500); { const sg = $('sumGo'); if (sg) sg.click(); await wait(800); const pg = $('paperGo'); if (pg) pg.click(); await wait(600); document.getElementById('overlay').classList.add('hidden'); }
  const d1 = S().day; S().energy = 4; ui.renderTop(); await wait(600); $('btnNextDay').click(); await wait(300);
  $('ndWait').click(); await wait(600); chk(S().energy === 3 && S().day === d1 && !vis($('ndPick')), `Wait 2 hours: energy ${S().energy} day ${S().day}`);
  tabBtn('crew').click(); $('btnNextDay').click(); await wait(100); chk(!vis($('ndPick')) && !ui.sleeping, 'Next day fired while a menu was sliding');
  await wait(600); tabBtn('crew').click(); await wait(600);
  house.held = { id: 'x' }; $('btnNextDay').click(); await wait(100); chk(!vis($('ndPick')), 'Next day fired while somebody was carried'); house.held = null;
  S().energy = 0; ui.renderTop(); chk(/Go to/.test($('btnNextDay').textContent), 'at night Next day does not say Go to bed');
  $('btnNextDay').click(); chk(await until(() => S().day === d1 + 1, 15000), 'Go to bed did not end the day');
  await wait(1500); const sg = $('sumGo'); if (sg) sg.click(); await wait(800); const pg = $('paperGo'); if (pg) pg.click(); await wait(600);
  say(`bar ${T.join('/')} + Next day; phone, face, My Houses ${rows.length} rows, For Sale ${forSale.length}, day ${d0} -> ${S().day}`);
}
const MENU = s => ['houses', 'estate', 'crew', 'business', 'messages', 'thread', 'me', 'creator', 'todo'].includes(s);

// ---------------------------------------------------------------- step 2: the house view, the arrow and its sheet
const ptr = (el, type, x, y, id = 7) => el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: id, bubbles: true, cancelable: true, isPrimary: true, pointerType: 'touch' }));
const mid = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
async function tapAt(el, x, y) { ptr(el, 'pointerdown', x, y); await wait(60); ptr(el, 'pointerup', x, y); await wait(400); }
async function houseView(ui, mapv, house, chk, say) {
  setup(); ui.setScreen('map'); await wait(300);
  const wrap = $('housewrap'), cv = $('houseCanvas'), arrow = $('houseArrow'), open = () => wrap.classList.contains('sheet-open');
  const inMain = sel => { const m = document.querySelector('#housePanel .smain'); return !!(m && m.querySelector(sel)); };
  const onPage = (pg, sel) => { const m = document.querySelector(`#housePanel .spage[data-page="${pg}"]`); return !!(m && m.querySelector(sel)); };
  // a rented house with a problem: full height, no bar, "< Map", the arrow lit
  ui.openHouse('elm_1'); await wait(700);
  chk(ui.screen === 'house' && !open(), 'the house did not open with its menu tucked away');
  chk(!vis($('bottombar')), 'the bottom bar shows in a house');
  chk(vis($('houseBack')) && /Map/.test($('houseBack').textContent), 'no < Map button');
  chk(Math.abs($('houseTop').getBoundingClientRect().height - wrap.getBoundingClientRect().height) < 3, `the picture is not full height (${$('houseTop').getBoundingClientRect().height} of ${wrap.getBoundingClientRect().height})`);
  chk(arrow.classList.contains('lit'), 'the arrow does not glow at a house with a problem');
  const ar = arrow.getBoundingClientRect(); chk(ar.width >= 64 && ar.height >= 48 && ar.bottom <= wrap.getBoundingClientRect().bottom + 1, `arrow too small or off screen: ${Math.round(ar.width)}x${Math.round(ar.height)} bottom ${Math.round(ar.bottom)}`);
  // a tap on the arrow opens the menu; the picture shrinks so the whole house still shows above it
  let [ax, ay] = mid(arrow); await tapAt(cv, ax, ay);
  chk(open(), 'tapping the arrow did not open the menu');
  const th = $('houseTop').getBoundingClientRect(), sh = $('houseSheet').getBoundingClientRect();
  chk(th.height > 150 && th.bottom >= sh.top - 1 && th.bottom <= sh.top + 20, `the picture does not sit above the menu (pic ${Math.round(th.height)} bottom ${Math.round(th.bottom)}, menu top ${Math.round(sh.top)})`);
  chk(house.v.z * house.wh <= th.height + 2 && house.v.z * house.ww <= th.width + 2, 'the whole house does not fit above the open menu');
  // what needs you first, then the big buttons; each page opens and comes back
  chk(inMain('.sneeds .card.problem'), 'the problem is not at the top of the menu');
  chk(inMain('[data-sgo="people"]') && inMain('#hpFix') && inMain('#hpReport'), 'a big button is missing (people / Fix It Up / report)');
  chk(!inMain('#hpMsgs') || !vis($('hpMsgs')), 'the Messages button is still in the house menu');
  { const gb = document.querySelector('#housePanel .gradebox'); chk(!!gb && /^\s*[A-F][+-]?\s*$/.test(gb.textContent), 'the grade badge is not one letter (the word went 12-24, Basil): ' + (gb && gb.textContent)); }
  { const sg = document.querySelector('#housePanel .sign'), nk = sg && sg.querySelector('.nick'); if (nk) { const a1 = sg.getBoundingClientRect(), b1 = nk.getBoundingClientRect(); chk(b1.bottom <= a1.bottom - 4, `the sign's second line is cut off (${Math.round(b1.bottom)} vs ${Math.round(a1.bottom)})`); } }
  // nothing on the picture but the house: no ◀ ▶ there (they're on the sign), the phone up on the < Map row
  chk(!vis($('housePrev')) && !vis($('houseNext')), 'the white ◀ ▶ are still on the picture');
  { const pb = $('phoneBtn').getBoundingClientRect(), hb = $('houseBack').getBoundingClientRect(); chk(pb.top < hb.bottom && pb.bottom < hb.bottom + 20, `the phone is not on the < Map row (phone ${Math.round(pb.top)}-${Math.round(pb.bottom)}, Map ${Math.round(hb.top)}-${Math.round(hb.bottom)})`); }
  { const nx = document.querySelector('#housePanel [data-cyc="1"]'); chk(!!nx && !!document.querySelector('#housePanel [data-cyc="-1"]'), 'no ◀ ▶ on the address sign');
    if (nx) { const h0 = ui.houseId; nx.click(); await wait(300); chk(ui.houseId !== h0, 'the ▶ on the sign did not go to the next house'); document.querySelector('#housePanel [data-cyc="-1"]').click(); await wait(300); chk(ui.houseId === h0, 'the ◀ on the sign did not come back'); } }
  chk(!inMain('.card.tcard'), 'the tenant card is on the front page (it has its own page)');
  document.querySelector('[data-sgo="people"]').click(); await wait(300);
  chk(vis(document.querySelector('.spage[data-page="people"]')) && onPage('people', '[data-chat]') && onPage('people', '[data-hang]') && onPage('people', '[data-gift]'), 'the people page is missing Chat / Hang out / Gift');
  document.querySelector('.spage[data-page="people"] [data-sgo="main"]').click(); await wait(300);
  chk(vis(document.querySelector('#housePanel .smain')), 'Back did not return to the front page');
  // the arrow closes it; a swipe down on the top of the menu closes it too; a swipe up on the arrow opens it
  arrow.click(); await wait(400); chk(!open(), 'the arrow did not close the menu');
  chk(Math.abs($('houseTop').getBoundingClientRect().height - wrap.getBoundingClientRect().height) < 3, 'the picture did not grow back');
  [ax, ay] = mid(arrow); ptr(cv, 'pointerdown', ax, ay); await wait(40); ptr(cv, 'pointermove', ax, ay - 30); ptr(cv, 'pointermove', ax, ay - 70); await wait(40); ptr(cv, 'pointerup', ax, ay - 70); await wait(450);
  chk(open(), 'a swipe up on the arrow did not open the menu');
  { const r = $('houseSheet').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 20; ptr($('houseSheet'), 'pointerdown', x, y); await wait(60); ptr($('houseSheet'), 'pointerup', x, y + 80); await wait(450); }
  chk(!open(), 'a swipe down on the menu did not close it');
  // carrying somebody: the arrow never opens; a person under your finger on the arrow is a pick-up, not the menu
  const p = house.people[0];
  if (p) { house.held = p; house.v.lifting = { id: 99, target: p }; [ax, ay] = mid(arrow); await tapAt(cv, ax, ay); chk(!open(), 'the menu opened while somebody was carried'); house.held = null; house.v.lifting = null; }
  const lf = house.v.o.liftable; house.v.o.liftable = () => p || {}; [ax, ay] = mid(arrow); ptr(cv, 'pointerdown', ax, ay); await wait(30); ptr(cv, 'pointerup', ax, ay); clearTimeout(house.v.lpTimer); house.v.lifting = null; await wait(400);
  house.v.o.liftable = lf; chk(!open(), 'the arrow ate a pick-up (a person under the finger)');
  // Next day can't fire from a house (no bar) and the menu over a house comes back to the house, menu still open
  ui.setSheet(true); await wait(400); $('phoneBtn').click(); await wait(500);
  chk(ui.screen === 'messages' && vis($('houseCanvas')) === false || ui.screen === 'messages', 'Messages did not open from the house menu');
  $('phoneBtn').click(); await wait(600);
  chk(ui.screen === 'house' && ui.houseId === 'elm_1' && open(), `closing Messages did not come back to the house with its menu (${ui.screen} ${ui.houseId} open ${open()})`);
  // a sideways swipe on the grass goes to the next house (not zoomed in, not on a person)
  ui.setSheet(false); await wait(400);
  { const h0 = ui.houseId, r = $('houseTop').getBoundingClientRect(), y = r.top + 40, x0 = r.left + r.width * .75, x1 = r.left + r.width * .2;
    const lf2 = house.v.o.liftable; house.v.o.liftable = () => null;
    ptr(cv, 'pointerdown', x0, y); await wait(40); ptr(cv, 'pointermove', (x0 + x1) / 2, y); ptr(cv, 'pointerup', x1, y); await wait(400); house.v.o.liftable = lf2;
    chk(ui.houseId !== h0, 'a swipe on the grass did not go to the next house'); ui.openHouse(h0); await wait(400); }
  // a chat shows in the menu
  ui.sheetGo('people'); await wait(200); const cb = document.querySelector('[data-chat]:not([disabled])');
  if (cb) { cb.click(); await wait(500); chk(open() && inMain('.sneeds .chatcard') && vis(document.querySelector('#housePanel .smain')), 'a chat did not show at the top of the menu'); for (let i = 0; i < 8 && ui.chat; i++) { const r = document.querySelector('[data-reply]'); if (r) r.click(); const d = $('chatDone'); if (d) d.click(); await wait(500); } }
  // the empty house up for rent: applicants up top, the rent page, the sell page
  ui.openHouse('elm_4'); await wait(600);
  chk(!open() && arrow.classList.contains('lit'), 'the empty house with an applicant: menu not tucked or arrow not lit');
  ui.setSheet(true); await wait(400);
  chk(inMain('.sneeds [data-sgo="rent"]'), 'the applicant is not at the top of the menu');
  chk(inMain('[data-sgo="rent"]') && onPage('rent', '[data-app]') && onPage('rent', '[data-unlist]'), 'the rent page is missing the applicant or Unlist');
  chk(onPage('sell', '.hsell'), 'no Sell it page at an empty house');
  // a house for sale: the buy card is on the front page
  const forSale = Object.keys(S().sale).find(id => !G.owned(id) && G.lot(id));
  if (forSale) { ui.openHouse(forSale); await wait(600); ui.setSheet(true); await wait(400); chk(inMain('.sneeds .card.sale') && inMain('#hpBuy'), 'the buy card is not up front at a house for sale'); }
  // a problem tapped in the picture opens the menu at its card
  ui.setScreen('map'); await wait(200); ui.openHouse('elm_5'); await wait(500); ui.onTapProblem(G.problemsAt('elm_5')[0]); await wait(500);
  chk(open() && inMain('.card.problem'), 'tapping a problem did not open the menu at it');
  // home: the same rule (Look, Bed, Leave, Decorate, Shop in the menu); < Map leaves home
  S().me = S().me && S().me.made ? S().me : { look: (await import('../me.js')).defaultLook(), made: true };
  ui.enterHome({ spark: false }); await until(() => ui.atHome && ui.house.me, 4000); await wait(600);
  chk(ui.atHome && !open() && !vis($('bottombar')), 'home did not open full height with its menu tucked');
  ui.setSheet(true); await wait(400);
  chk(open() && $('hmLook') && $('hmBed') && $('hmLeave'), 'home menu is missing Look / Bed / Leave');
  if (ui.decor) { await until(() => document.querySelector('[data-deco="open"]'), 2000); chk(!!document.querySelector('[data-deco="open"]') && !!document.querySelector('[data-deco="shop"]'), 'home menu is missing Decorate / Shop');
    const db = document.querySelector('[data-deco="open"]'); if (db) { db.click(); await wait(600); chk(ui.decor.on ? !open() && wrap.classList.contains('decorating') : true, 'the menu did not step aside for decorating'); if (ui.decor.on) { ui.decor.close(false); await wait(500); chk(!wrap.classList.contains('decorating'), 'decorating did not give the screen back'); } } }
  $('houseBack').click(); await wait(300); chk(!open(), 'the menu stayed open while you walk out'); await until(() => !ui.atHome, 9000); await wait(300);
  chk(!ui.atHome && ui.screen === 'map', `< Map did not leave home (${ui.screen})`);
  // < Map leaves, menu closed
  ui.openHouse('elm_5'); await wait(500); ui.setSheet(true); await wait(400);
  $('houseBack').click(); await wait(500);
  chk(ui.screen === 'map' && !open() && vis($('bottombar')), '< Map did not go back to the map');
  say(`house view: arrow ${Math.round(ar.width)}x${Math.round(ar.height)}, picture ${Math.round(th.height)}px over the menu`);
}

// ---------------------------------------------------------------- step 3: clouds (run with &clouds=1; plain tests skip them)
async function clouds(ui, mapv, house, chk, say, params) {
  setup(); ui.setScreen('map'); await wait(300);
  const cov = () => document.querySelector('#app > .clouds');
  const t0 = performance.now(); ui.openHouse('elm_1');
  chk(ui.screen === 'map' && !!cov(), 'the clouds did not start before the house');
  await wait(120); chk(ui.screen === 'map', 'the house swapped in before the clouds covered the screen');
  const sw = await until(() => ui.screen === 'house', 1500), ts = performance.now() - t0;
  chk(sw && ts >= 330 && ts <= 700, `the house swapped in at ${Math.round(ts)} ms (want it while covered: in by 340, hold to 520)`);
  // covered: every corner and the middle of the screen is under a cloud at the swap
  if (!uk_still()) { const r = document.getElementById('app').getBoundingClientRect(); const pts = [[4, 4], [r.width - 4, 4], [4, r.height - 4], [r.width - 4, r.height - 4], [r.width / 2, r.height / 2], [r.width / 2, 8], [r.width / 2, r.height - 8]];
    const miss = pts.filter(([x, y]) => { const e = document.elementFromPoint(r.left + x, r.top + y); return !(e && e.closest && e.closest('.clouds')); }); chk(!miss.length, `not covered at ${miss.map(p => p.map(Math.round).join(',')).join(' ')}`); }
  const gone = await until(() => !cov(), 2500), tg = performance.now() - t0;
  chk(gone && tg < 1300, `the clouds took ${Math.round(tg)} ms to clear`);
  // back to the map the same way
  const t1 = performance.now(); $('houseBack').click(); await wait(100); chk(ui.screen === 'house' && !!cov(), '< Map did not roll the clouds in first');
  await until(() => ui.screen === 'map', 1500); const tb = performance.now() - t1; await until(() => !cov(), 2500);
  chk(ui.screen === 'map' && !cov() && tb >= 330, `< Map: map at ${Math.round(tb)} ms`);
  // My Houses -> a house, and taps on the clouds do nothing
  document.querySelector('#bottombar .tab[data-tab="houses"]').click(); await wait(500); document.querySelector('#listPanel [data-house]').click(); await wait(150);
  chk(!!cov() && getComputedStyle(cov()).pointerEvents !== 'none', 'no clouds (or they let taps through) from My Houses');
  await until(() => !cov() && ui.screen === 'house', 2500); chk(ui.screen === 'house', 'My Houses did not reach the house');
  // tints by the clock, and less motion is a plain fade
  S().energy = 0; chk(ui.cloudTint() === 'night', 'no night clouds at night'); S().energy = 5;
  ui.setScreen('map'); await wait(300);
  const uk = await import('../uikit.js'); const was = uk.prefs.motion; uk.prefs.motion = false; ui.openHouse('elm_5'); await wait(30);
  chk(cov() && cov().classList.contains('fade'), 'less motion did not use the fade'); const tf = performance.now(); await until(() => !cov(), 2000); uk.prefs.motion = was;
  chk(ui.screen === 'house' && performance.now() - tf < 700, 'the fade was slow or did not reach the house');
  say(`clouds: swap at ${Math.round(ts)} ms, clear at ${Math.round(tg)} ms`);
}
const uk_still = () => document.documentElement.classList.contains('still');

// ---------------------------------------------------------------- step 4: the opening, beat by beat (needs &opening=1). &stop=N holds
// at beat N for a picture: 1 Grandma, 2 the map, 3 inside, 4 he wiggles loose, 5 the arrow, 6 his menu, 7 his story, 8 paying,
// 9 he's gone, 10 the sell page, 11 sold, 12 back on the map (My Houses glows), 13 My Houses
async function opening(ui, mapv, house, chk, say, params) {
  const OP = await import('./opening.js'), SQ = await import('./squat.js'), SL = await import('./sell.js');
  if (params.get('stack')) { const ce = console.error; console.error = (...a) => ce(...a.map(x => x && x.stack ? x.stack.split('\n').slice(0, 5).join(' / ') : x)); }
  const stop = +(params.get('stop') || 0), way = params.get('way') || 'sell';
  const hold = async n => { if (stop === n) { await wait(+(params.get('hold') || 900)); window.__freeze = true; return true; } return false; };
  const hintTxt = () => { const h = $('opHint'); return h && h.classList.contains('on') ? h.textContent : ''; };
  const wrap = $('housewrap'), open = () => wrap.classList.contains('sheet-open');
  const ov = await until(() => document.querySelector('.opintro'), 9000); chk(!!ov, 'no Grandma scene'); if (!ov) return;
  await wait(700); if (await hold(1)) return 'pic';
  const o = OP.O(), home = 'elm_2';
  chk(G.S.cash === 1200, `start cash ${G.S.cash}, want $1,200`);
  const q = SQ.active(); chk(q && q.ask === 1200 && q.floor >= 900 && q.floor <= 1050, `Chet asks ${q && q.ask}, takes ${q && q.floor}`);
  ov._done(); const okb = await until(() => document.getElementById('gdOk'), 6000), rows = () => [...document.querySelectorAll('[data-gd]')];
  // Grandma's list: six lines, the first one lit; Okay puts it away
  chk(okb && rows().length === 6 && rows()[0].classList.contains('cur') && rows().filter(b => !b.disabled).length === 1, `Grandma's list: ${rows().length} lines`); if (okb) okb.click(); await wait(300);
  const tabs = () => [...document.querySelectorAll('#bottombar .gd-off')].map(b => b.dataset.tab || b.id).filter(x => x !== 'business').join(), idle = async () => { await wait(700); await until(() => !ui._gdPop && (document.getElementById('paperGo') || {}).offsetParent == null, 200); const pg = document.getElementById('paperGo'); if (pg && pg.offsetParent) pg.click(); await wait(1200); await until(() => !ui._gdPop, 6000); await wait(700); };
  chk(tabs() === 'houses,estate,btnNextDay,crew', `gray at the start: ${tabs()}`);
  for (const t of ['houses', 'estate', 'crew']) { ui.toggleMenu(t); chk(ui.screen === 'map', `${t} opened on the first step`); } ui.nextDayTap(); chk($('ndPick').classList.contains('hidden'), 'Next day worked on the first step');
  // 2. the map: her old place glows, the hint, My Houses quiet
  chk(ui.screen === 'map' && o.beat === 'map', `after Grandma: screen ${ui.screen}, beat ${o.beat}`);
  chk(hintTxt() === "Somebody's in Grandma's old place. Tap it.", `map hint: "${hintTxt()}"`);
  chk(vis($('lotGlow')), 'her old place does not glow on the map');
  chk(!document.querySelector('#bottombar .tab.glow'), 'My Houses glows too early');
  if (await hold(2)) return 'pic';
  // looking around doesn't lose the hint
  mapv.v.flyTo(mapv.v.cx + 200, mapv.v.cy + 150, 2, 10); await wait(300); chk(hintTxt().startsWith('Somebody'), 'the map hint went away while looking around');
  // 3. tap it: inside, the hint to pick him up
  ui.tapLot(G.lot(home)); await until(() => ui.screen === 'house', 3000); await wait(500);
  chk(ui.houseId === home && !open() && o.beat === 'pick', `inside: house ${ui.houseId}, beat ${o.beat}`);
  chk(hintTxt() === "That's Chet. Go on, pick him up.", `inside hint: "${hintTxt()}"`);
  chk(!vis($('lotGlow')), 'the map glow shows inside');
  if (await hold(3)) return 'pic';
  // 4. pick him up: he wiggles loose and mocks you; then the arrow
  const p = await until(() => house.people.find(x => x.sq), 3000); chk(!!p, 'Chet is not in the house');
  if (p) { house.v.o.onLift(p, p.x, p.y); await wait(500); chk(p.state === 'sq_wiggle' && (p.bubble || (p.bubbles || []).length), 'Chet did not wiggle loose and mock'); }
  if (await hold(4)) return 'pic';
  await until(() => o.beat === 'arrow', 4000);
  chk(o.beat === 'arrow' && hintTxt() === 'Tap the arrow to deal with him.' && $('houseArrow').classList.contains('lit'), `the arrow beat: ${o.beat}, "${hintTxt()}"`);
  if (await hold(5)) return 'pic';
  // 6. the arrow: his menu. Pay him, his story, Sell greyed out "once he's out"; no way to sell anywhere
  const [ax, ay] = mid($('houseArrow')); await tapAt($('houseCanvas'), ax, ay);
  chk(open() && o.beat === 'menu' && !hintTxt(), `his menu: open ${open()}, beat ${o.beat}, hint "${hintTxt()}"`);
  const pn = $('housePanel'), txt = () => pn.innerText;
  chk(/Chet/.test(txt()) && /Pay him to leave/.test(txt()) && /\$1,200/.test(txt()) && /His story/.test(txt()), 'his menu is missing Chet / Pay him to leave $1,200 / His story');
  const sb = [...pn.querySelectorAll('button')].find(b => /Sell the house/.test(b.textContent)); chk(sb && sb.disabled && /once he's out/.test(sb.textContent), 'Sell is not greyed out "once he\'s out"');
  chk(!pn.querySelector('[data-hsell]') && !SL.canSell(home).ok && SL.take(home, 'x') === null, 'a way to sell with Chet inside');
  if (await hold(6)) return 'pic';
  pn.querySelector('[data-op="story"]').click(); await wait(300); chk(/His story/.test(txt()) && /apartment/.test(txt()), 'his story page');
  if (await hold(7)) return 'pic';
  pn.querySelector('[data-op="main"]').click(); await wait(200); pn.querySelector('[data-op="pay"]').click(); await wait(300);
  const steps = [...pn.querySelectorAll('[data-sqpay]')]; chk(steps.length === 4, `${steps.length} amounts to offer`);
  steps[0].click(); await wait(300); chk(SQ.active() && /"/.test(txt()), 'a low offer did not get a word back');
  if (await hold(8)) return 'pic';
  const amt = params.get('amt') === 'max' ? 1200 : SQ.offerSteps().find(v => v >= SQ.active().floor);
  pn.querySelector(`[data-sqpay="${amt}"]`).click(); await wait(600);
  chk(!SQ.active() && o.step === 'buy' && o.beat === 'after' && G.S.cash === 1200 - amt, `after paying ${amt}: squatter ${!!SQ.active()}, step ${o.step}, beat ${o.beat}, cash ${G.S.cash}`);
  chk(!house.people.some(x => x.sq), 'Chet is still in the picture');
  chk(/Sell it/.test(txt()) && /Rent it out/.test(txt()) && pn.querySelector('#hpFix').disabled && pn.querySelector('.sbig [data-sgo="rent"]').disabled && !pn.querySelector('.sbig [data-sgo="sell"]').disabled, 'after Chet: Sell it should be the only one that works');
  ui.openFix(home); chk($('overlay').classList.contains('hidden'), 'her old place could be fixed up');
  if (await hold(9)) return 'pic';
  if (way === 'sell') {
    ui.sheetGo('sell'); await wait(300); const up = pn.querySelector('[data-hsell="up"]'); chk(!!up, 'no Put it up on the first sale (it should not wait 3 days)');
    if (up) { const e0 = G.S.energy; up.click(); await wait(400); chk(G.S.energy === e0, 'the first sale cost energy'); }
    const offs = SL.offers(home); chk(offs.length === 3 && offs.every(x => x.price >= 3300 && x.price <= 3700), `first sale offers: ${offs.map(x => x.price)}`);
    if (await hold(10)) return 'pic';
    const best = offs.slice().sort((a, b) => b.price - a.price)[0], tb = pn.querySelector(`[data-hsell="take:${best.buyer}"]`); if (tb) tb.click(); await wait(500);
    chk(!G.owned(home), `the sale did not go through (button ${!!tb}, selling ${!!SL.selling(home)}, offers ${SL.offers(home).map(x => x.buyer + ':' + x.day)}, day ${G.S.day}, err ${window.__lastErr || ''})`);
    if (await hold(11)) return 'pic';
    const d = $('hsDone'); if (d) d.click(); await until(() => ui.screen === 'map', 3000); await wait(400);
  } else if (way === 'rent') {
    ui.sheetGo('rent'); await wait(300); const f = pn.querySelector('[data-list="fair"]'); chk(!!f, 'no rent picker'); if (f) f.click(); await wait(300);
    $('houseBack').click(); await until(() => ui.screen === 'map', 3000); await wait(400);
  } else { $('houseBack').click(); await until(() => ui.screen === 'map', 3000); await wait(400); }
  await idle();
  chk(/are for sale/.test(hintTxt()) && document.querySelector('#bottombar .tab[data-tab="estate"].glow') && tabs() === 'houses,btnNextDay,crew', `after selling: hint "${hintTxt()}", gray ${tabs()}`);
  if (await hold(12)) return 'pic';
  document.querySelector('#bottombar .tab[data-tab="estate"]').click(); await wait(500); chk(!hintTxt() && document.querySelectorAll('#listPanel .lrow').length === 2, `For Sale: ${document.querySelectorAll('#listPanel .lrow').length} rows, hint "${hintTxt()}"`);
  document.querySelector('#bottombar .tab[data-tab="estate"]').click(); await wait(500);
  const c0 = G.S.cash, need = OP.stillNeed(); G.buy('elm_1'); await idle(); chk(/Dot's place/.test(hintTxt()) && tabs() === 'btnNextDay,crew', `with Roni's: hint "${hintTxt()}", gray ${tabs()}`);
  G.buy('elm_5'); await idle(); chk(G.S.cash === c0 - need || G.S.cash === 60, `the two cost ${c0 - G.S.cash}, want ${need} (Grandma only covers what you're short)`);
  chk(/faucet/.test(hintTxt()) && tabs() === 'estate,btnNextDay,crew' && document.querySelector('#bottombar .tab[data-tab="houses"].glow'), `the faucet: hint "${hintTxt()}", gray ${tabs()}`);
  if (await hold(13)) return 'pic';
  G.S.problems = G.S.problems.filter(p => p.type !== 'drip_faucet'); G.emit('change'); ui.refresh(); await idle();
  chk(/Go to bed/.test(hintTxt()) && tabs() === 'estate,crew', `bed: hint "${hintTxt()}", gray ${tabs()}`);
  G.nextDay(); ui.refresh(); await wait(600); chk(!OP.guideOn() && tabs() === '' && /crew/.test(hintTxt()) && OP.weekTodo().length === 3, `day two: gray ${tabs()}, hint "${hintTxt()}", ${OP.weekTodo().length} things to try`);
  say(`opening (${way}): paid Chet ${G.fmtMoney(amt)}, cash now ${G.fmtMoney(G.S.cash)}, Roni's ${G.fmtMoney(G.priceOf('elm_1'))} + Dot's ${G.fmtMoney(G.priceOf('elm_5'))}`);
}

// ---------------------------------------------------------------- Clover's high five with the new screens (Rook, round 7)
// Somebody asks for a high five with the menu closed and with it open. Their hand must not sit under the arrow, the phone
// or a button (if the camera puts it there, that button fades and lets the tap through), a real tap on the hand lands it,
// and the asking line stays clear of the buttons. &where=phone|back|zoom|arrow|mid puts the hand there first; &hold=1 stops
// with the hand up (pictures).
async function five(ui, mapv, house, chk, say, params) {
  const BITS = await import('../bits.js'); await BITS.loaded;
  setup(); const lot = params.get('lot') || 'elm_1';
  ui.openHouse(lot); await wait(700);
  const H = house, cv = $('houseCanvas'), noon = () => { S().energy = S().maxEnergy || 10; S().clock = +(params.get('hour') || 12); H.clockT = 0; H.talkT = 1e9; };
  const sim = (secs, f) => { for (let k = 0; k < secs * 20; k++) { noon(); H.update(1 / 20); if (f && f()) return true; } return false; };
  const asker = () => H.people.find(q => q.bit && q.bit.five && q.bit.five.phase === 'ask');
  // where bits.js really puts the glowing hand: let it work out a hit (it writes the hand into five.at), then put everything back
  const handW = p => { const B = p.bit, keep = { five: { ...B.five }, pose: B.pose, actT: p.actT, bubbles: p.bubbles, bubble: p.bubble, log: H.bitLog.length, touch: H.bitTouchT };
    BITS.tapped(H, p); const at = B.five.at ? B.five.at.slice() : [p.x + 5, p.y - 22];
    B.five = keep.five; B.pose = keep.pose; p.actT = keep.actT; p.bubbles = keep.bubbles; p.bubble = keep.bubble; H.bitLog.length = keep.log; H.bitTouchT = keep.touch; return at; };
  const hand = p => { const c = cv.getBoundingClientRect(), [wx, wy] = handW(p), [x, y] = H.v.ws(wx, wy); return [c.left + x, c.top + y]; };
  const over = (x, y) => ['houseArrow', 'phoneBtn', 'houseBack', 'houseZoom', 'houseSheet'].filter(id => { const e = $(id); if (!e || !vis(e) || e.classList.contains('yield')) return false; const r = e.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  const rows = [], ways = params.get('open') ? [params.get('open') === '1'] : [false, true], spots = params.get('where') ? [params.get('where')] : ['mid', 'phone', 'back', 'zoom', 'arrow'];
  for (const open of ways) for (const where of spots) {
    ui.setSheet(open, { quiet: true, force: true }); await wait(450);
    for (const q of H.people) { if (q.bit) q.bit = null; q.state = 'act'; q.timer = 1e9; q.path = []; q.after = null; q.bitNext = 1e12; }
    for (const q of H.people) { const u = H.routineSpot(q.id); if (u !== 'away') { H.place(q, u); q.state = 'act'; q.timer = 1e9; } }
    const p0 = H.people.find(q => !H.real(q.id) && !H.prot(q.id) && !q.pet && !q.me);
    if (!p0) { chk(false, `nobody at ${lot} who may ask for a high five`); return; }
    H.v.z = H.closeZ(); H.bitFiveDone = false; H.bitLog = []; BITS.touch(H); H.bitTouchT = -99;
    const follow = () => { const q = asker() || H.people.find(z => z.bit && z.bit.id === 'high_five') || p0; H.v.cx = q.x; H.v.cy = q.y - 10; H.v.clamp(); };
    for (let tries = 0; tries < 3 && !asker(); tries++) { if (tries) { for (const q of H.people) { if (q.bit) q.bit = null; q.state = 'act'; q.timer = 1e9; q.path = []; q.after = null; const u = H.routineSpot(q.id); if (u !== 'away') H.place(q, u); } H.bitFiveDone = false; H.bitTouchT = -99; } sim(30, () => { follow(); return !!asker(); }); }
    const p = asker();
    if (!p) { chk(false, `${open ? 'menu open' : 'menu closed'}: nobody asked for a high five ${JSON.stringify(BITS.fiveWhy(H))}`); continue; }
    // put the hand where it's asked to be: under the phone, < Map, Zoom or the arrow (as close as the camera goes)
    const tgt = { phone: 'phoneBtn', back: 'houseBack', zoom: 'houseZoom', arrow: 'houseArrow' }[where];
    // (the camera stops at the walls, so to be sure, the person is also moved until the hand sits right on that button)
    if (tgt) { const r = $(tgt).getBoundingClientRect(); for (let i = 0; i < 6; i++) { const [hx, hy] = hand(p); H.v.cx += (hx - (r.left + r.width / 2)) / H.v.z; H.v.cy += (hy - (r.top + r.height / 2)) / H.v.z; H.v.clamp(); }
      for (let i = 0; i < 3; i++) { const [hx, hy] = hand(p); p.x -= (hx - (r.left + r.width / 2)) / H.v.z; p.y -= (hy - (r.top + r.height / 2)) / H.v.z; }
      // the arrow: as low as somebody can stand and still be "looked at" (their feet just inside the bottom of the picture)
      if (where === 'arrow') { const c = cv.getBoundingClientRect(); p.y = H.v.sw(0, c.height)[1] - 5; }
      p.hit = null; H.draw(); }
    for (const id of ['toasts', 'notifs']) { const ts = $(id); if (ts) ts.innerHTML = ''; }   // a text banner up top is only passing
    H.draw(); await wait(300);
    const [hx, hy] = hand(p), cov = over(hx, hy), top = document.elementFromPoint(hx, hy);
    const faded = ['phoneBtn', 'houseBack', 'houseZoom', 'houseArrow'].filter(id => $(id) && $(id).classList.contains('yield'));
    chk(!cov.length, `${open ? 'open' : 'closed'}/${where}: the hand is under ${cov.join(', ')}`);
    chk(top === cv, `${open ? 'open' : 'closed'}/${where}: a tap on the hand hits ${top && (top.id || top.className)} not the house`);
    if (params.get('hold')) { for (const id of ['toasts', 'notifs']) { const ts = $(id); if (ts) ts.innerHTML = ''; } H.draw(); window.__freeze = true; return 'pic'; }
    const sheetBefore = ui.sheetOpen, taps = []; const t0 = H.tap; H.tap = function (x, y) { taps.push([x | 0, y | 0, (this.hitTenant(x, y) || {}).id, p.x | 0, p.y | 0]); return t0.call(this, x, y); };
    const pz = H.v.ptr.size; ptr(cv, 'pointerdown', hx, hy, 31); await wait(50); ptr(cv, 'pointerup', hx, hy, 31); await wait(300); H.tap = t0; taps.push('ptr' + pz);
    sim(3);
    const hit = H.bitLog.some(e => e[0] === 'five_hit' && e[1] === p.id);
    chk(hit, `${open ? 'open' : 'closed'}/${where}: tapped the hand, the high five didn't land (${JSON.stringify(H.bitLog.slice(-4))}, taps ${JSON.stringify(taps)})`);
    chk(ui.sheetOpen === sheetBefore, `${open ? 'open' : 'closed'}/${where}: the tap moved the menu`);
    H.draw();
    chk(!['phoneBtn', 'houseBack', 'houseZoom', 'houseArrow'].some(id => $(id) && $(id).classList.contains('yield')), `${open ? 'open' : 'closed'}/${where}: a button stayed faded after the high five`);
    rows.push(`${open ? 'open' : 'closed'}/${where}: ${p.id} hand at ${hx | 0},${hy | 0}${faded.length ? ' (faded ' + faded.join(',') + ')' : ''}${hit ? ' landed' : ''}`);
  }
  say('high five: ' + rows.join(' | '));
}
