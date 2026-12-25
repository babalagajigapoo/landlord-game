// Cedarvale's new builds (Kip): ?test=fixcedar&part=rules|price|screens|map|phil   (&pic=... pictures, no checks)
//   rules    Level 9, the neighborhood opening, the 25 standing homes' prices, buying a lot, the bill (permit once, lot prices climbing),
//            one job per builder, the stages day by day, the finished home (yours, empty, top shape, the table's value and rent, its
//            rooms), the builder's text, a reload and a new game, nobody moved, no squatter on a lot or a site
//   screens  the lot card, the picker, the site card and the sales office board, through taps and holds; nothing in the bottom 90 px
//   price    what the land costs: lots 1 to 5 as they always were, 6, 7 and 8 rising; lots held and not built on; buying and building in one
//            go; a sold home; saves with more than five homes; the line on the lot card and the board
//   map      the ground and the pieces: a lot's ground changes under the street honor, sites by stage, the card picture of a new home
import * as G from '../game.js';
import * as LV from '../levels.js';
import * as HD from '../hoods.js';
import * as MK from '../market.js';
import * as N from '../newcomers.js';
import * as store from '../store.js';
import * as FX from './fixup.js';
import * as GR from './ground.js';
import * as CV from '../cedarvale.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { for (let t = 0; t < ms; t += 50) { const v = f(); if (v) return v; await wait(50); } return null; };
const S = () => G.S, $ = id => document.getElementById(id);
const toLevel = n => { const need = LV.XP_AT[n] - (S().xp || 0); if (need > 0) LV.addXP(need + 1, 'test'); };
const closeAll = () => { const o = $('overlay'); if (o) o.classList.add('hidden'); };
const near = (a, b, k = 0.06) => Math.abs(a - b) <= Math.abs(b) * k;
const nextDay = () => G.nextDay();
async function hold(el, ms = 1000) {
  const r = el.getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 1, isPrimary: true };
  el.dispatchEvent(new PointerEvent('pointerdown', o)); await wait(ms); el.dispatchEvent(new PointerEvent('pointerup', o)); await wait(200);
}

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  const part = params.get('part') || 'rules', pic = params.get('pic');
  if (!chk(CV.ready(), 'data/cedarvale.json did not load')) return;
  await CV.loadPieces();
  if (pic) return pics(pic, ui, mapv, params, chk, say);
  if (part === 'rules') return rules(ui, chk, say);
  if (part === 'price') return price(ui, mapv, chk, say);
  if (part === 'screens') return screens(ui, mapv, chk, say);
  if (part === 'map') return map(ui, mapv, house, chk, say);
  if (part === 'phil') return phil(ui, chk, say);
  chk(false, 'no such part ' + part);
}
const T = () => CV.T;
const empties = () => CV.lots().filter(l => CV.emptyLot(l.id));
const bySize = sz => empties().find(l => l.size === sz);

async function rules(ui, chk, say) {
  // the level and the neighborhood
  chk(LV.MAX >= 9 && LV.XP_AT[9] === 6200, `Level 9: max ${LV.MAX}, xp ${LV.XP_AT[9]}`);
  chk(HD.meta('cedarvale') && HD.meta('cedarvale').level === 9 && LV.UNLOCKS[9] && LV.UNLOCKS[9][0][0] === 'hood_cedarvale', 'Cedarvale is not Level 9 in hoods.json / the level-up');
  const all = CV.lots(), land = all.filter(l => l.kind === 'land'), homes = all.filter(l => l.kind === 'house');
  chk(all.length === 129 && land.length === 104 && homes.length === 25, `lots ${all.length}, empty ${land.length}, homes ${homes.length}`);
  chk(all.every(l => l.id.startsWith('cd_') && String(l.street).startsWith('cedarvale:')), 'a Cedarvale lot without its prefix or street key');
  say(`1. Level 9 at ${LV.XP_AT[9]} XP opens Cedarvale: ${all.length} lots, ${homes.length} homes standing, ${land.length} to build on`);
  toLevel(8); chk(!HD.isOpen('cedarvale') && !HD.openLots().some(l => l.hood === 'cedarvale'), 'Cedarvale open at Level 8');
  chk(!CV.buyLot(land[0].id), 'a lot bought before Level 9');
  S().cash = 500000; toLevel(9); chk(LV.level() === 9 && HD.isOpen('cedarvale'), 'not open at Level 9');
  const sale = Object.keys(S().sale).filter(id => HD.hoodOf(id) === 'cedarvale');
  chk(sale.length >= 2 && sale.every(id => G.lot(id).kind === 'house'), 'Cedarvale for sale at Level 9: ' + sale.join(','));
  // the standing homes: the table's numbers a grade down (decent = B)
  const fam = homes.find(l => l.start.home === 'cv_family'), H = T().homes.cv_family;
  const v = FX.valueOf(fam.id), r = FX.rentFor(fam.id), pr = MK.basePrice(fam.id);
  chk(near(v, H.value / 1.12, .08) && near(r, (H.rent_standing || H.rent) / 1.1, .08) && r < H.rent / 1.2, `a standing family home: value ${v} rent ${r} (table ${H.value}/${H.rent_standing} at A; a new one ${H.rent})`);
  // every home with every builder: at least 4 days, so each of the 4 stage pictures gets a day of its own
  { const short = []; for (const k of Object.keys(T().homes)) T().builders.forEach((b, bi) => { const d = CV.daysOf(k, bi); if (d < 4) short.push(`${k} ${b.id} ${d}`); }); chk(!short.length, 'a build too short for every stage to get a day: ' + short.join(', ')); }
  say(`2. a standing family home: price ${G.fmtMoney(pr)}, value ${G.fmtMoney(v)}, rent ${G.fmtMoney(r)} a week (the table one grade down); ${sale.length} for sale on the day it opened`);
  // a lot, then a build: permit once, the lot climbing, one job per builder
  const s1 = bySize('S'), p1 = CV.lotPrice(s1.id), c0 = S().cash;
  chk(p1 === T().lots.S, `S lot price ${p1}`);
  chk(CV.buyLot(s1.id) && S().cash === c0 - p1 && CV.mine(s1.id) && !G.owned(s1.id), 'buying a lot: cash or ownership wrong');
  chk(!CV.buyLot(s1.id), 'the same lot bought twice');
  const b1 = CV.bill(s1.id, 'cv_cottage', 0);
  chk(b1.lot === 0 && b1.permit === T().permit && b1.fee === Math.round(5000 * .12 / 50) * 50 && b1.days === CV.daysOf('cv_cottage', 0), 'first bill: ' + JSON.stringify(b1));
  chk(!CV.startBuild(s1.id, 'cv_estate', 0, 0), 'an estate went on a small lot');
  const c1 = S().cash; chk(CV.startBuild(s1.id, 'cv_cottage', 2, 0) && S().cash === c1 - b1.total, 'the first build did not start or charged wrong');
  chk(S().cv.permit && CV.job(s1.id) && CV.busy(0), 'no permit or job after the first build');
  const xl = bySize('XL'), b2 = CV.bill(xl.id, 'cv_estate', 0);
  chk(b2.permit === 0 && b2.lot === Math.round(T().lots.XL * (1 + T().lot_climb) / 50) * 50, 'second bill: ' + JSON.stringify(b2));
  chk(!CV.startBuild(xl.id, 'cv_estate', 0, 0), "Handy's took two jobs");
  const jobs = [[xl, 'cv_estate', 3], [bySize('L'), 'cv_executive', 1], [bySize('M'), 'cv_family', 2]];
  for (const [l, k, bi] of jobs) chk(CV.startBuild(l.id, k, bi % 5, bi), `could not start ${k} with builder ${bi}`);
  chk([0, 1, 2, 3].every(i => CV.busy(i)) && !CV.startBuild(bySize('M').id, 'cv_cottage', 0, 0), 'a fifth build started with all four busy');
  chk(CV.lotPrice(bySize('S').id) === Math.round(T().lots.S * (1 + 4 * T().lot_climb) / 50) * 50, 'the lot price does not climb with four homes going up');
  say(`3. a lot ${G.fmtMoney(p1)}; the first cottage with Handy's ${G.fmtMoney(b1.total)} (permit ${G.fmtMoney(b1.permit)} once); four builds at once, one per builder, the fifth refused; an S lot is ${G.fmtMoney(CV.lotPrice(bySize('S').id))} after four`);
  // no squatter on a lot or a site, nobody in one, nothing counted as yours
  const sites = Object.keys(S().cv.jobs);
  chk(sites.every(id => !G.owned(id) && !G.tenantsIn(id).length && !FX.isHouse(id)), 'a site is owned, lived in or a house to the rules');
  chk(CV.lots().filter(l => G.tenantsIn(l.id).length).every(l => l.kind === 'house'), 'somebody lives on an empty lot');
  // the stages, day by day
  const j = CV.job(s1.id), seen = new Set(); let txt0 = (S().msgs.threads.handys || []).length;
  const D1 = j.days; for (let d = 0; d < D1 - 1; d++) { seen.add(CV.stageOf(j)); nextDay(); } seen.add(CV.stageOf(j));
  chk(seen.size === 4 && CV.job(s1.id), `stages seen in the ${D1} days: ${[...seen]}`);
  nextDay();
  const l1 = G.lot(s1.id);
  chk(!CV.job(s1.id) && G.owned(s1.id) && l1.kind === 'house' && l1.type === 'shotgun' && l1.beds >= 1 && !G.tenantsIn(s1.id).length, `the cottage after ${D1} days: ${l1.kind} ${l1.type} owned ${G.owned(s1.id)}`);
  const v1 = FX.valueOf(s1.id), r1 = FX.rentFor(s1.id), H1 = T().homes.cv_cottage, a1 = N.asking(s1.id, 'fair'), cardRent = H1.rent;
  // the picker's "rents about" (the table), what the house says it rents for, and what a tenant is asked at a fair rent agree
  chk(near(v1, H1.value, .1) && near(r1, cardRent, .1) && near(a1, cardRent, .1), `the new cottage: value ${v1} rent ${r1} asking ${a1} (the picker says ${cardRent})`);
  chk(N.isEmpty(s1.id) && N.canList(s1.id), 'the new cottage cannot be listed for rent');
  G.deliver && G.deliver(true); await wait(50);
  const th = S().msgs.threads.handys || []; chk(th.length > txt0 && G.senderName('handys') === "Handy's Crew", `no text from Handy's (${th.length}), name ${G.senderName('handys')}`);
  say(`4. Handy's: staked out, foundation, frame, roof on, then on day ${D1} the cottage is yours, empty, value ${G.fmtMoney(v1)}, rent ${G.fmtMoney(r1)} a week; a text from ${G.senderName('handys')}: "${((th[th.length - 1] || {}).t || '').slice(0, 70)}"`);
  // a reload keeps it all; a new game puts the lots back
  G.save(); const back = JSON.parse(JSON.stringify(store.load())); G.loadGame(back);
  chk(G.lot(s1.id).kind === 'house' && G.lot(s1.id).type === 'shotgun' && CV.job(xl.id) && G.lot(xl.id).kind === 'land', 'after a reload the cottage or the estate site is wrong');
  const keep = JSON.parse(JSON.stringify(S()));
  G.newGame(); chk(G.lot(s1.id).kind === 'land' && !S().cv, 'a new game kept the built cottage on the map');
  G.loadGame(keep); chk(G.lot(s1.id).kind === 'house' && G.owned(s1.id), 'loading the save again lost the cottage');
  say('5. a reload keeps the home and the sites; a new game has empty lots again, and loading the save brings the home back');
  { // a save from before the numbers changed, with a site going up: the job keeps the days and rent it started with
    const jx = CV.job(xl.id), d0 = jx.days, r0 = jx.shape.rent; jx.days = 37; jx.shape.rent = 4840;
    G.save(); G.loadGame(JSON.parse(JSON.stringify(store.load())));
    const jy = CV.job(xl.id); chk(jy && jy.days === 37 && jy.shape.rent === 4840 && CV.daysLeft(jy) === jy.start + 37 - S().day, 'an old site lost its days or rent after a reload');
    jy.days = d0; jy.shape.rent = r0; }
  // the rest finish, a sold one stays built
  for (let d = 0; d < 40; d++) nextDay();
  chk(!Object.keys(S().cv.jobs).length && Object.keys(S().cv.built).length === 4, 'not all four builds done after 40 more days');
  chk(G.lot(xl.id).type === 'victorian' && FX.isHouse(xl.id), 'the estate is not a house');
  say(`6. all four done: ${Object.keys(S().cv.built).map(id => G.lot(id).address + ' ' + G.lot(id).type + ' ' + G.lot(id).beds + 'bd').join(', ')}`);
}

async function price(ui, mapv, chk, say) {
  const SL = await import('./sell.js'), FREE = T().lot_free, STEP = T().lot_step, SZ = Object.keys(T().lots);
  const was = (sz, n) => Math.round(T().lots[sz] * (1 + T().lot_climb * n) / 50) * 50;   // what a lot cost before the step: n = homes started
  const rich = () => { S().cash = 9e6; toLevel(9); }, fresh = () => { G.newGame(); rich(); }, m = G.fmtMoney, all = () => SZ.map(z => CV.sizePrice(z));
  const same = (n, x, what) => { const w = SZ.map(z => was(z, n) + x), g = all(); chk(g.join() === w.join(), `${what}: ${g.map(m)} instead of ${w.map(m)}`); for (const z of SZ) { const l = bySize(z); chk(CV.lotPrice(l.id) === CV.sizePrice(z), `${what}: the ${z} lot itself costs ${CV.lotPrice(l.id)}`); } };
  const free = () => T().builders.findIndex((b, i) => !CV.busy(i) && CV.canUse(i));
  const build = sz => { let bi = free(); while (bi < 0) { nextDay(); S().cash = 9e6; bi = free(); } const l = bySize(sz), k = CV.fits(l.id)[0], b = CV.bill(l.id, k, bi), p = CV.lotPrice(l.id), c0 = S().cash; chk(CV.startBuild(l.id, k, 0, bi), 'could not build on ' + l.id); return { id: l.id, b, p, k, bi, paid: c0 - S().cash }; };
  chk(FREE === 5 && STEP === 25000, `lot_free ${FREE}, lot_step ${STEP}`);
  // 1. eight homes in a row, each bought and built in one go
  rich(); const got = [];
  for (let i = 0; i < 8; i++) { same(i, Math.max(0, i + 1 - FREE) * STEP, `lot ${i + 1}`); const h = build('S'); got.push(h.p); const b = h.b;
    chk(b.lot === h.p && h.paid === b.total && b.total === b.lot + b.build + b.fee + b.permit && b.permit === (i ? 0 : T().permit), `home ${i + 1} in one go: paid ${h.paid}, ${JSON.stringify(b)}`); }
  chk(got.slice(0, 5).join() === [900, 950, 950, 1000, 1000].join(), 'the first five small lots: ' + got.slice(0, 5));
  chk(got.slice(5).join() === [26050, 51050, 76100].join(), 'small lots 6, 7 and 8: ' + got.slice(5));
  say(`1. eight homes, each lot bought with its home: ${got.map(m).join(', ')}; every size checked at each step, and the bill and the cash agree`);
  // 2. a sold home doesn't bring the price down
  { for (let d = 0; d < 20; d++) nextDay(); rich(); S().energy = 10; const id = Object.keys(S().cv.built)[0], p0 = all().join(); SL.ownedDays(id); S().honor.since[id] = -99; const up = SL.putUp(id), o = SL.selling(id);
    if (chk(o && o.offers.length, 'could not put a finished home up for sale: ' + JSON.stringify(up))) { o.offers.forEach(q => q.day = S().day); SL.take(id, o.offers[0].buyer); chk(!G.owned(id), 'the home did not sell'); }
    chk(all().join() === p0 && CV.lotsBought() === 8, `selling a home changed the price: ${p0} to ${all()}`);
    S().owned = S().owned.filter(x => !S().cv.built[x]); chk(all().join() === p0, 'owning none of them any more changed the price');
    say('2. selling one, or all of them, leaves the price where it was'); }
  // 3. a pile of empty lots
  { fresh(); chk(CV.lotsBought() === 0, 'a new game starts with lots counted'); same(0, 0, 'a new game'); const paid = [], ids = [];
    for (let i = 0; i < 8; i++) { same(0, Math.max(0, i + 1 - FREE) * STEP, `empty lot ${i + 1}`); const l = bySize('S'), c0 = S().cash; chk(CV.buyLot(l.id), 'could not buy ' + l.id); paid.push(c0 - S().cash); ids.push(l.id); }
    chk(paid.join() === [900, 900, 900, 900, 900, 25900, 50900, 75900].join(), 'eight empty lots: ' + paid);
    const x0 = CV.lotExtra(), h = ids[0], b = CV.bill(h, 'cv_cottage', 0); chk(b.lot === 0 && b.total === b.build + b.fee + b.permit, 'a lot already paid for is charged again: ' + JSON.stringify(b));
    chk(CV.startBuild(h, 'cv_cottage', 0, 0) && CV.lotExtra() === x0 && CV.lotsBought() === 8, 'building on a held lot counted it twice or not at all');
    for (let d = 0; d <= b.days; d++) nextDay(); chk(G.owned(h) && CV.lotExtra() === x0, 'finishing a home changed the price');
    say(`3. eight empty lots, nothing built: ${paid.map(m).join(', ')}; building on one that's paid for adds nothing and counts nothing twice`); }
  // 4. old saves: seven homes and an empty lot held, two going up; one whose count is missing. Nothing is charged, only the next lot is dearer
  { fresh(); for (let i = 0; i < 7; i++) build('S'); const site = Object.keys(S().cv.jobs), held = bySize('M').id; S().cv.lots[held] = { paid: 1550, day: S().day }; S().cash = 12345;
    const old = JSON.parse(JSON.stringify(S())), look = () => JSON.stringify([S().cv.built, S().cv.jobs, S().cv.lots, S().owned]), was0 = look();
    G.loadGame(JSON.parse(JSON.stringify(old))); chk(look() === was0 && S().cash === 12345, 'an old save with seven homes changed when it loaded, cash ' + S().cash);
    chk(site.length && site.every(id => CV.job(id)) && CV.lotsBought() === 8, `the old save counts ${CV.lotsBought()} lots`); same(7, 4 * STEP, 'the ninth lot of an old save');
    chk(CV.bill(held, 'cv_cottage', 0).lot === 0, 'a lot the old save had paid for is charged again');
    delete old.cv.n; G.loadGame(JSON.parse(JSON.stringify(old))); same(7, 4 * STEP, 'an old save without its count');
    const p = CV.lotPrice(bySize('S').id); G.save(); G.loadGame(JSON.parse(JSON.stringify(store.load()))); chk(CV.lotPrice(bySize('S').id) === p, 'the price changed over a save and a load');
    chk(!CV.buyLot(bySize('S').id), 'a lot sold for less than its price'); say(`4. an old save with seven homes and a lot held loads as it was with its cash, and the next small lot is ${m(p)}`); }
  // 5. the lot card and the board
  { fresh(); await (ui.travel ? ui.travel('cedarvale') : HD.go('cedarvale')); await until(() => HD.current() === 'cedarvale', 8000); await wait(500); document.querySelectorAll('.slotov').forEach(e => e.remove());
    const line = CV.T.words.lot_more.replace('{n}', FREE).replace('{money}', m(STEP)), has = () => $('overlay').innerText.includes(line), fit = w => { const o = document.querySelector('#overlay .modal'); chk(o.scrollHeight <= o.clientHeight + 1 && [...o.querySelectorAll('.sub, .btn')].every(e => e.scrollWidth <= e.clientWidth + 1), `the ${w} scrolls or runs off`);
      const H = ($('app') || document.body).getBoundingClientRect().bottom; chk([...o.querySelectorAll('button')].every(b => b.getBoundingClientRect().bottom <= H - 90), `a button on the ${w} in the bottom 90 px`); };
    chk(!/[{}]/.test(line), 'the line has a gap in it: ' + line);
    for (let i = 0; i < 4; i++) CV.buyLot(bySize('S').id); ui.cvLot(bySize('XL').id); await wait(200); chk(!has(), 'the fifth lot says why it costs more, and it doesn\'t'); closeAll();
    ui.cvBoard(); await wait(200); chk(!has() && $('overlay').innerText.includes(CV.T.words.board_line), 'the board before the sixth lot'); closeAll();
    CV.buyLot(bySize('S').id); let l = bySize('XL'); ui.cvLot(l.id); await wait(200); chk(has() && $('overlay').innerText.includes(m(CV.lotPrice(l.id))), 'the sixth lot\'s card: ' + $('overlay').innerText.slice(0, 260)); fit('lot card');
    const c0 = S().cash, p = CV.lotPrice(l.id); await hold($('cvBuy')); await wait(300); chk(CV.mine(l.id) && c0 - S().cash === p && p === 27600, `holding the button took ${c0 - S().cash}, the card said ${p}`); closeAll();
    ui.cvBoard(); await wait(200); const t = $('overlay').innerText; chk(has() && all().every(x => t.includes(m(x))) && !t.includes('up a little'), 'the board after the sixth: ' + t.slice(0, 260)); fit('board'); closeAll();
    S().cv.n = 30; ui.cvLot(bySize('XL').id); await wait(200); fit('lot card at ' + m(CV.lotPrice(bySize('XL').id))); closeAll();
    say(`5. the lot card from the sixth on, and the board: "${line}"; the button takes what the card says`); }
}

async function screens(ui, mapv, chk, say) {
  S().cash = 200000; toLevel(9); await wait(200);
  const go = await (ui.travel ? ui.travel('cedarvale') : HD.go('cedarvale')); await until(() => HD.current() === 'cedarvale', 8000); await wait(600);
  chk(HD.current() === 'cedarvale', 'never got to Cedarvale');
  say('(the app ends at ' + Math.round(($('app') || document.body).getBoundingClientRect().bottom) + ' px)');
  const H = ($('app') || document.body).getBoundingClientRect().bottom, low = sel => [...document.querySelectorAll(sel)].filter(b => { if (!b.offsetParent) return false; const r = b.getBoundingClientRect(), m = b.closest('.modal'), mb = m ? m.getBoundingClientRect().bottom : H; return Math.min(r.bottom, mb) > H - 90 && r.top < mb; }).map(b => b.textContent.trim().slice(0, 20));
  const m = bySize('M');
  ui.tapLot(m); await wait(300);
  const txt = ($('overlay').innerText || '');
  chk(/empty lot/i.test(txt) && txt.includes(G.fmtMoney(CV.lotPrice(m.id))) && /permit/i.test(txt), 'the lot card: ' + txt.slice(0, 160));
  { // why a new house rents for more, on the lot card; the card never scrolls and no line runs past its edge at 390 wide
    const mo = document.querySelector('#overlay .modal'), line = [...mo.querySelectorAll('.sub')].find(d => d.textContent === T().words.lot_new);
    chk(line && line.scrollWidth <= line.clientWidth + 1, 'the lot card has no "new houses rent for more" line, or it runs off: ' + (line ? line.scrollWidth + '>' + line.clientWidth : 'missing'));
    chk(mo.scrollHeight <= mo.clientHeight + 1 && mo.getBoundingClientRect().right <= innerWidth, `the lot card scrolls or runs off (${mo.scrollHeight} > ${mo.clientHeight})`); }
  chk(!low('#overlay button').length, 'lot card buttons in the bottom 90 px: ' + low('#overlay button'));
  const buy = $('cvBuy'); chk(!!buy, 'no buy button'); if (buy) await hold(buy);
  chk(CV.mine(m.id), 'holding the button did not buy the lot');
  await until(() => $('cvPrev'), 3000); await wait(200);
  chk(!!$('cvPrev') && document.querySelectorAll('[data-cvk]').length === 3 && document.querySelectorAll('[data-cvs]').length === 5 && document.querySelectorAll('[data-cvb]').length === 4, 'the picker is missing homes, colors or builders');
  say(`1. the lot card, hold to buy, then the picker: ${[...document.querySelectorAll('[data-cvk]')].map(b => b.textContent).join(', ')}`);
  { // the pinned total and button, no scrolling at full height, the swatches from the art, tapping a color keeps the same card
    const sc = document.querySelector('.cvscroll'), card = document.querySelector('.modal.cvcard'), go = $('cvGo'), r = go && go.getBoundingClientRect();
    chk(go && r.bottom <= H - 90 && r.top >= 0, 'the pay button is not in view without scrolling: ' + (r && Math.round(r.top) + '..' + Math.round(r.bottom)));
    if (H >= 800) chk(sc && sc.scrollHeight <= sc.clientHeight + 1, `the picker scrolls at full height (${sc && sc.scrollHeight} > ${sc && sc.clientHeight})`);
    await until(() => [...document.querySelectorAll('[data-sw]')].every(e => e.style.background), 3000);
    const cols = [...document.querySelectorAll('[data-sw]')].map(e => e.style.background);
    chk(cols.length === 5 && cols.every(Boolean) && new Set(cols).size === 5, 'the color swatches: ' + cols.join(' | '));
    const row = [...document.querySelectorAll('[data-cvs]')].map(b => Math.round(b.getBoundingClientRect().top)); chk(new Set(row).size === 1, 'the five colors are not on one row: ' + row);
    const px = () => { const c = $('cvPrev'); return c ? c.toDataURL().length + ':' + c.toDataURL().slice(-60) : ''; }, p0 = px();
    document.querySelector('[data-cvs="1"]').click(); await wait(200);
    chk(document.querySelector('.modal.cvcard') === card, 'tapping a color made a new card (it pops)');
    chk(px() !== p0, 'the house picture did not change with the color');
    say(`1b. no scrolling at ${Math.round(H)} px with three homes; pay button pinned at ${Math.round(r.bottom)} px; swatches ${cols.join(' ')}`);
  }
  document.querySelector('[data-cvk="cv_townhome"]').click(); await wait(150);
  document.querySelector('[data-cvs="3"]').click(); await wait(150);
  document.querySelector('[data-cvb="2"]').click(); await wait(150);
  const t2 = $('overlay').innerText; const bl = CV.bill(m.id, 'cv_townhome', 2);
  chk(t2.includes(G.fmtMoney(bl.total)) && /permit/i.test(t2) && t2.includes('Apex'), 'the bill: ' + t2.slice(-220));
  chk(!low('#overlay button, #overlay [data-cvb]').length, 'picker buttons in the bottom 90 px: ' + low('#overlay button, #overlay [data-cvb]'));
  const pay = $('cvGo'); if (pay) { chk(pay.getBoundingClientRect().bottom <= H - 90, 'the pay button reaches the bottom 90 px'); await hold(pay); }
  chk(CV.job(m.id) && CV.job(m.id).home === 'cv_townhome' && CV.job(m.id).set === 3 && CV.job(m.id).b === 'apex', 'the build did not start as picked: ' + JSON.stringify(CV.job(m.id)));
  chk($('overlay').classList.contains('hidden'), 'the picker stayed open');
  say(`2. townhome, ${T().sets[3]}, Apex: ${G.fmtMoney(bl.total)} with the permit, ${bl.days} days`);
  ui.tapLot(G.lot(m.id)); await wait(300);
  chk(/Done in|Done tomorrow/.test($('overlay').innerText) && /Staked out/.test($('overlay').innerText), 'the site card: ' + $('overlay').innerText.slice(0, 140));
  closeAll();
  const of = G.D.map.landmarks.find(x => /Sales office/.test(x.name)), b = of.box;
  mapv.tap(b[0] + b[2] / 2, b[1] + b[3] / 2); await wait(300);
  const bt = $('overlay').innerText; chk(/Sales Office/.test(bt) && /building at/.test(bt) && /permit/i.test(bt), 'the board: ' + bt.slice(0, 200));
  chk(/Small: \d+ left/.test(bt), 'size names without a capital on the board: ' + bt.slice(0, 200));
  say('3. the site card (stage, days left) and the sales office board (lots left by size and their price now, each builder)');
  closeAll();
  { // one day left: "done tomorrow", never "1 more days"; the builder you had is busy: the cheapest free one is picked
    const j = CV.job(m.id); j.start = S().day - j.days + 1; await wait(50);
    mapv.tap(b[0] + b[2] / 2, b[1] + b[3] / 2); await wait(300); const b1 = $('overlay').innerText; closeAll();
    chk(/done tomorrow/.test(b1) && !/\b1 more days/.test(b1), 'the board with one day left: ' + b1.slice(-200));
    const m2 = bySize('M'); CV.buyLot(m2.id); ui._cvCh = { id: m2.id, k: 'cv_cottage', set: 0, bi: 2 }; await ui.cvPick(m2.id); await wait(200);
    const me = document.querySelector('[data-cvb].me'), pt = $('overlay').innerText;
    chk(me && me.dataset.cvb === '0', 'with Apex busy the picker did not start on the cheapest free builder: ' + (me && me.dataset.cvb));
    chk(/Busy at .*done tomorrow/.test(pt) && !/\b1 more days/.test(pt), 'the picker with one day left: ' + pt.slice(0, 300));
    closeAll();
    say('4. one day left reads "done tomorrow" on the board and the picker; a busy builder hands over to the cheapest free one');
  }
  ui.tapLot(bySize('L')); await wait(300);
  { const g = $('cvBuy'), n = $('cvNo'); chk(g && n && n.getBoundingClientRect().top >= g.getBoundingClientRect().bottom && n.getBoundingClientRect().width >= g.getBoundingClientRect().width - 2, 'the lot card: "Not now" is not under the green button, full width');
    chk(!low('#overlay button').length, 'lot card buttons in the bottom 90 px: ' + low('#overlay button')); }
  closeAll();
}

// Phil, the fifth builder (Rook 2026-12-23): only while he lives in one of your houses, one job at a time, his own text
async function phil(ui, chk, say) {
  S().cash = 400000; toLevel(9); await (ui.travel ? ui.travel('cedarvale') : HD.go('cedarvale')); await until(() => HD.current() === 'cedarvale', 8000); await wait(600);
  const P = T().builders.findIndex(b => b.tenant === 'phil'), B = T().builders[P];
  chk(P === 4 && !CV.canUse(P), 'Phil can build without living in one of your houses');
  const m = bySize('M'); ui.cvPick(m.id); await wait(400);
  chk(document.querySelectorAll('[data-cvb]').length === 4 && !document.querySelector(`[data-cvb="${P}"]`), 'Phil is in the picker without being your tenant'); closeAll();
  chk(!CV.startBuild(m.id, 'cv_cottage', 0, P), 'a build started with Phil when he is not your tenant');
  // he moves into one of your houses
  const FK = await import('../folk.js'), ph = FK.PM.legendHousehold('phil', S().day), ok1 = x => FX.isHouse(x.id) && !G.tenantsIn(x.id).length && HD.hoodOf(x.id) !== 'cedarvale' && !(S().listed || {})[x.id], home = G.D.map.lots.find(x => ok1(x) && !G.owned(x.id) && HD.hoodOf(x.id) === 'midtown') || (D => D && D.world && D.world.lots ? D.world.lots().find(x => ok1(x) && !G.owned(x.id)) : null)(G.D) || G.D.map.lots.find(x => ok1(x) && G.owned(x.id));   // an empty house: one for sale in Midtown, then anywhere open, then one of your own
  if (!chk(ph && home, `no Phil household (${!!ph}, people ready ${!!(FK.PM.ready && FK.PM.ready())}) or no house for him (${!!home})`)) return;
  if (!G.owned(home.id)) { S().sale[home.id] = 1; G.buy(home.id); } FK.join(ph); FK.keep(ph); N.settleIn(ph, home.id);
  const pid = Object.keys(S().tenants).find(t => G.realOf(t) === 'phil' && S().tenants[t].house === home.id);
  chk(CV.canUse(P), 'Phil lives in one of your houses and still cannot build');
  ui.cvPick(m.id); await wait(400);
  const rows = document.querySelectorAll('[data-cvb]').length, sc = document.querySelector('.cvscroll');
  chk(rows === 5 && document.querySelector(`[data-cvb="${P}"]`).textContent.includes(B.blurb), 'Phil is not in the picker with his line: ' + rows);
  if (innerHeight >= 800) chk(sc && sc.scrollHeight <= sc.clientHeight + 1, `the picker scrolls with Phil in it (${sc && sc.scrollHeight} > ${sc && sc.clientHeight})`);
  closeAll();
  const b1 = CV.bill(m.id, 'cv_cottage', P), d = CV.daysOf('cv_cottage', P);
  chk(b1.fee === CV.feeOf('cv_cottage', P) && CV.feeOf('cv_cottage', P) < CV.feeOf('cv_cottage', 2) && b1.days === d && d >= 4 && d <= CV.daysOf('cv_cottage', 3), 'Phil\'s bill: ' + JSON.stringify(b1));
  chk(CV.startBuild(m.id, 'cv_cottage', 1, P) && CV.job(m.id).from === pid, 'could not start a cottage with Phil');
  const m2 = CV.lots().find(l => CV.emptyLot(l.id) && l.size === 'M' && l.id !== m.id);
  chk(!CV.startBuild(m2.id, 'cv_cottage', 0, P), 'Phil took two jobs at once');
  // he moves out mid-job: he finishes it (nothing goes wrong on his jobs), but takes no new one
  N.moveOut(ph.id, 'test');
  ui.cvPick(m2.id); await wait(300); chk(!!document.querySelector(`[data-cvb="${P}"]`), 'Phil\'s job in progress vanished from the picker'); closeAll();
  for (let i = 0; i <= d; i++) nextDay();
  const msg = Object.values(S().msgs.dyn).find(x => x.from === pid && /cv_done_/.test(x.id));
  chk(!CV.job(m.id) && G.owned(m.id) && msg && msg.bubbles[0] === B.done_text.replace('{home}', 'cottage').replace('{address}', G.lot(m.id).address), 'Phil\'s home or his text: ' + JSON.stringify(msg));
  chk(!CV.canUse(P) && !CV.startBuild(m2.id, 'cv_cottage', 0, P), 'Phil built after moving out');
  say(`1. Phil: only while he lives in one of your houses; ${G.fmtMoney(b1.fee)} and ${d} days for a cottage (Pinnacle ${G.fmtMoney(CV.feeOf('cv_cottage', 3))}, ${CV.daysOf('cv_cottage', 3)} days); one job at a time; his text: "${msg && msg.bubbles[0]}"`);
}
async function map(ui, mapv, house, chk, say) {
  S().cash = 300000; toLevel(9);
  await (ui.travel ? ui.travel('cedarvale') : HD.go('cedarvale')); await until(() => HD.current() === 'cedarvale', 8000); await wait(1200);
  chk(G.D.map.img && !(G.D.map.img instanceof HTMLImageElement), 'the map picture was not made into a canvas with the lots');
  const a = bySize('L'), b = bySize('M');
  chk(GR.tidyLot(a.id) && !GR.tidyLot(CV.lots().find(l => l.start).id), 'an empty lot should keep its ground and a standing home should get the street honor');
  CV.buyLot(a.id); CV.startBuild(a.id, 'cv_executive', 1, 0); CV.startBuild(b.id, 'cv_family', 4, 3);
  const img0 = G.D.map.img; await wait(600);
  chk(G.D.map.img !== img0 || CV.groundOf(a.id) === 'dirt', 'the ground did not change for a site');
  const dB = CV.daysOf('cv_family', 3), dA = CV.daysOf('cv_executive', 0); for (let d = 0; d <= dB; d++) nextDay(); await wait(500);
  chk(dA > dB + 1 && G.owned(b.id) && CV.job(a.id), `after ${dB + 1} days: family (Pinnacle, ${dB} days) done and executive (Handy's, ${dA}) still going`);
  const art = HD.houseArt(b.id); chk(art && art.w > 20 && art.h > 20, 'no card picture for the new family home');
  ui.openHouse(b.id); await wait(800); chk(ui.screen === 'house' && ui.houseId === b.id && house.plan && house.plan.rooms && house.plan.rooms.length, 'the new home does not open inside');
  say(`1. a site on dirt, a finished home on a lawn with its card picture (${art && art.w}x${art && art.h}) and its inside`);
}

async function pics(pic, ui, mapv, params, chk, say) {
  S().cash = 900000; S().xp = 6300; S().level = 9; S().day = +(params.get('day') || 30); G.emit('day'); G.emit('change');
  await (ui.travel ? ui.travel('cedarvale') : HD.go('cedarvale')); await until(() => HD.current() === 'cedarvale', 8000); await wait(800);
  // four empty lots side by side on Hearthstone Dr: sites at four stages (or all done), then a lot you own with its SOLD sign
  const row0 = empties().filter(l => /Hearthstone/.test(l.street) && l.size !== 'S').sort((a, b) => a.spot[1] - b.spot[1] || a.spot[0] - b.spot[0]);
  let bi = 0; for (let i = 0; i + 3 < row0.length; i++) if (row0[i + 3].spot[0] - row0[i].spot[0] < row0[bi + 3].spot[0] - row0[bi].spot[0] && row0[i].spot[1] === row0[i + 3].spot[1]) bi = i;
  const row = row0.slice(bi, bi + 4).concat(row0.filter((l, i) => i < bi || i >= bi + 4).slice(0, 1));
  const kinds = ['cv_family', 'cv_executive', 'cv_townhome', 'cv_cottage'], d0 = S().day;
  row.slice(0, 4).forEach((l, n) => { const k = kinds.find(x => CV.fits(l.id).includes(x)); CV.startBuild(l.id, k, n + 1, n); });
  const js = Object.values(S().cv.jobs); js.forEach((j, n) => { j.start = d0 - (pic === 'done' ? j.days : Math.floor(j.days * (n * 0.25 + 0.05))); });
  if (row[4]) CV.buyLot(row[4].id);
  if (pic === 'done') G.emit('day');
  const xs = row.slice(0, 4).map(l => l.spot[0]), aim = () => { mapv.v.cx = (Math.min(...xs) + Math.max(...xs)) / 2; mapv.v.cy = row[0].spot[1] - 20; mapv.v.z = +(params.get('z') || 2); mapv.v.clamp && mapv.v.clamp(); };
  aim(); await wait(800); aim(); console.log('row', row.map(l => l.id + '@' + l.spot));
  if (/^(lot|picker|board|site)$/.test(pic)) {
    if (params.get('n')) S().cv.n = +params.get('n');   // that many homes started already: the dearer lots
    document.querySelectorAll('.slotov').forEach(e => e.remove()); await wait(300);
    const fresh = empties().find(l => l.size === 'XL'), mine = row[4];
    if (pic === 'lot') ui.cvLot(fresh.id); else if (pic === 'picker') { const J = S().cv.jobs; for (const k of Object.keys(J)) if (['handys', 'summit'].includes(J[k].b)) { S().cv.lots[k] = { paid: 0, day: S().day }; delete J[k]; } ui._cvCh = null; await ui.cvPick(mine.id); }   // two of the builders free (their lots back to bought), so the pay button shows
    else if (pic === 'board') ui.cvBoard(); else ui.cvSite(row[1].id);
    await wait(1200); return 'pic';
  }
  closeAll(); document.querySelectorAll('.slotov').forEach(e => e.remove()); await wait(1500); document.querySelectorAll('.slotov').forEach(e => e.remove()); aim();
  return 'pic';
}
