// Honor step 3 (Kip): ?test=fixhonor3&part=sell|econ|squat|house|ui
//   &pic=sell|offers|squat|card|run   stops on that screen for a picture (no checks)
import * as G from '../game.js';
import * as FX from './fixup.js';
import * as P from './parts.js';
import * as HN from './honor.js';
import * as SL from './sell.js';
import * as SQ from './squat.js';
import * as NC from '../newcomers.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const S = () => G.S;
// &crowd=1: two houses sold in the last few days, so offers are low and the line about it is up (Patty)
function crowded(params) { if (!params.get('crowd')) return; const L = houses(); for (const [i, d] of [[0, 9], [1, 3]]) S().honor.sold[L[L.length - 1 - i].id] = { buyer: Object.keys(SL.lines().buyers)[0], day: S().day - d, price: 5000, weak: [] }; }
async function ready() { for (let i = 0; i < 100 && !(SL.on() && SQ.ready()); i++) await wait(100); return SL.on() && SQ.ready(); }
const houses = () => G.D.map.lots.filter(l => HN.isHouseLot(l) && !G.owned(l.id) && !G.tenantsIn(l.id).length && l.id !== (G.D.game.story_lots || {}).grandma);
function buyEmpty(pref) { S().cash = Math.max(S().cash, 1e6); for (const l of (pref ? houses().filter(pref) : houses())) { S().sale[l.id] = S().sale[l.id] || G.priceOf(l.id); if (G.buy(l.id) && !G.tenantsIn(l.id).length) return l.id; } return null; }
function days(n) { for (let i = 0; i < n; i++) { S().day++; const news = []; FX.daily(S().day, news, { wearAt: () => 1 }); } }

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  if (!(await ready())) { chk(false, 'selling or squatters did not load'); return; }
  const part = params.get('part') || 'sell', pic = params.get('pic');
  S().energy = S().maxEnergy;
  if (pic) return pics(pic, ui, house, params);
  if (part === 'sell') {
    const id = buyEmpty(); chk(!!id, 'no empty house to buy'); if (!id) return;
    let c = SL.canSell(id); chk(!c.ok && c.why === 'early', 'could sell on the day it was bought: ' + JSON.stringify(c));
    say(`1. bought ${G.lot(id).address}: "${c.why}", ${c.left} days to wait`);
    days(3); c = SL.canSell(id); chk(c.ok, 'still can\'t sell after 3 days: ' + JSON.stringify(c));
    // a house with somebody in it never goes up
    const full = S().owned.find(x => G.tenantsIn(x).length && FX.isHouse(x)); if (full) chk(!SL.canSell(full).ok && SL.canSell(full).why === 'tenants', 'a house with tenants could be sold');
    const e0 = S().energy, r = SL.putUp(id); chk(r.ok && S().energy === e0 - 1, 'putting it up: ' + JSON.stringify(r));
    const worth = FX.valueOf(id), seen = [];
    for (let k = 0; k < 6; k++) { days(1); for (const x of SL.offers(id)) if (!seen.includes(x.buyer)) seen.push(x.buyer); }
    const offs = SL.offers(id); chk(offs.length === 3, 'not three offers: ' + offs.length);
    chk(new Set(offs.map(x => x.kind)).size === 3, 'not one of each kind of buyer');
    for (const x of offs) { const k = x.price / worth; chk(k >= 0.89 * (FX.rules().honor.sell.k || 1) && k <= 1.05 * (FX.rules().honor.sell.k || 1), `${x.b.name}'s offer is ${Math.round(k * 100)}% of what it's worth`); chk(!/\{/.test(SL.lineOf(x, 'offer')), 'a {price} left in a line'); }
    say(`2. worth ${G.fmtMoney(worth)}; offers: ${offs.map(x => `${x.b.name} (${x.kind}) ${G.fmtMoney(x.price)}, "${SL.lineOf(x, 'offer')}"`).join(' / ')}`);
    const no = SL.sayNo(id, offs[2].buyer); chk(!!no && SL.offers(id).length === 2, 'saying no');
    // a weak part: the buyer brings it up later
    const h = FX.rec(id); h.p.roof = P.pointsFor('F'); const cash0 = S().cash, best = SL.offers(id).sort((a, b) => b.price - a.price)[0];
    const t = SL.take(id, best.buyer); chk(!!t && !G.owned(id) && Math.abs(S().cash - cash0 - best.price) < 1, 'selling did not go through');
    chk(SL.soldTo(id) && SL.soldTo(id).weak.includes('roof'), 'the weak roof was not noted');
    say(`3. said no to ${offs[2].b.name} ("${no}"); sold to ${best.b.name} for ${G.fmtMoney(best.price)}: "${t.line}"`);
    let roof = 0, hi = 0; for (let i = 0; i < 200; i++) { const n = SL.neighborLine(id, i / 200); if (/roof/.test(n.line)) roof++; else hi++; chk(!/\{part\}/.test(n.line), 'a {part} left'); }
    chk(roof > 0 && hi > 0, 'the new neighbor never brings up the roof, or only ever does');
    say(`4. ${best.b.name} as a neighbor: "${SL.neighborLine(id, 0.1).line}" / "${SL.neighborLine(id, 0.9).line}"`);
    chk(!SL.canSell(id).ok, 'can sell a house you sold');
    G.S.sale[id] = undefined; ui.tapLot(G.lot(id)); await wait(200);
    const toast = [...document.querySelectorAll('.toast')].map(t => t.innerText).join(' | '); chk(toast.includes(best.b.name), 'tapping the house does not show its new owner: ' + toast);
    say('5. tap the house on the map: ' + toast.slice(-140));
  }
  if (part === 'view') {
    // at 390 x 844 the three offers and their buttons are on screen when the house opens, and the rent picker is gone while it's for sale
    const id = buyEmpty(); SL.ownedDays(id); S().honor.since[id] = S().day - 5; SL.putUp(id); days(5); crowded(params); ui.openHouse(id); await wait(1200);
    // and with the longest lines every buyer has, the card still comes up whole (the panel brings it into view)
    if (params.get('long')) { for (const b of Object.values(SL.lines().buyers)) b.offer = [b.offer.slice().sort((x, y) => y.length - x.length)[0]]; ui.renderHousePanel(); await wait(300); }
    // (round 7: the panel lives in the house's arrow menu now; "3 offers in" is up top and opens the sell page)
    if (ui.setSheet) { ui.setSheet(true); await wait(500); const go = document.querySelector('#housePanel .sneeds [data-sgo="sell"]'); chk(!!go, 'no "offers in" up top in the house menu'); if (go) go.click(); await wait(400); }
    const nav = innerHeight;
    const btns = [...document.querySelectorAll('#housePanel [data-hsell^="take:"], #housePanel [data-hsell^="no:"]')], low = btns.map(b => b.getBoundingClientRect()).filter(r => r.bottom > Math.min(nav, innerHeight) || r.top < 0);
    chk(btns.length === 6, 'not three offers with two buttons: ' + btns.length); chk(!low.length, `${low.length} offer buttons off screen (bottom ${Math.round(Math.max(...btns.map(b => b.getBoundingClientRect().bottom)))} of ${Math.round(Math.min(nav, innerHeight))})`);
    const txt = document.getElementById('housePanel').innerText; chk(!/Low|Greedy|Pick a weekly rent/.test(txt) && !document.querySelector('#housePanel [data-list]'), 'the rent picker is showing while it is for sale');
    say(`1. ${innerWidth}x${innerHeight}: 3 offers, buttons down to ${Math.round(Math.max(...btns.map(b => b.getBoundingClientRect().bottom)))} px of ${Math.round(Math.min(nav, innerHeight))}; no rent picker`);
    chk(!!params.get('crowd') === /Buyers are offering less because you sold 2 other houses lately\. Full price again in about \d weeks\./.test(txt), 'the line about low offers: ' + txt.slice(0, 200)); say('2. ' + (SL.crowdLine() || 'nothing sold lately, no line about it'));
  }
  if (part === 'econ') {
    // a flip against renting: buy, have Steve do every part he'd improve, sell at the middle offer. How many weeks of rent is the profit?
    const rows = [], nofix = [], n = +(params.get('n') || 24); S().level = 8;
    for (let i = 0; i < n; i++) {
      const id = buyEmpty(l => Math.floor(P.hash(l.id, 7) * 5) === i % 5); if (!id) break; const paid = G.priceOf(id) || FX.valueOf(id); let cost = 0;
      const lot = G.lot(id); const v0 = FX.valueOf(id), g0 = FX.avgGrade(id); SL.ownedDays(id);
      const flipNow = SL.priceOf(id, { kind: 'love', r: 1 }) - paid; nofix.push(flipNow / FX.rentFor(id));
      for (const k of P.partsOf(lot)) { const c = FX.choices(id, k), q = c.crews.steve; if (!q || q.useless || q.frozen) continue; S().cash = 1e7; const r = FX.bookCrew(id, k, 'steve'); if (r.ok) cost += r.price; }
      for (let d = 0; d < 30 && Object.keys(FX.rec(id).booked || {}).length; d++) days(1);
      const sale = SL.priceOf(id, { kind: 'careful', r: 0.5 }), rent = FX.rentFor(id), profit = sale - paid - cost;
      rows.push({ id, type: lot.type, paid, cost, v0, v1: FX.valueOf(id), sale, rent, weeks: profit / rent, grade: g0 + '>' + FX.avgGrade(id), steps: SL.fixedSteps(id) });
    }
    rows.sort((a, b) => a.weeks - b.weeks); const med = rows.length ? rows[Math.floor(rows.length / 2)].weeks : 0;
    for (const r of rows) say(`   ${r.id} ${r.type}: paid ${r.paid}, crews ${r.cost}, worth ${r.v0} -> ${r.v1} (${r.grade}, ${r.steps.toFixed(2)} up), sells ~${r.sale}, rent ${r.rent}/wk: ${r.weeks.toFixed(1)} weeks`);
    say(`ECON buy and sell straight back (best offer): ${nofix.map(w => w.toFixed(1)).join(', ')} weeks`); chk(Math.max(...nofix) < 2, 'buying and selling straight back makes money');
    const X = FX.rules().honor.sell.fix_extra, over = rows.filter(r => r.sale > (r.v1 + X) * 0.98 + 50), ugly = rows.filter(r => /^[FD]/.test(r.grade)), lost = ugly.filter(r => r.sale <= r.paid + r.cost);
    chk(!over.length, `more than $${X} for the work: ${over.map(r => r.id).join(', ')}`); chk(!lost.length, 'fixing up an ugly house and selling it lost money: ' + lost.map(r => r.id).join(', '));
    say(`ECON median ${med.toFixed(1)} weeks of rent over ${rows.length} flips, ${ugly.length} of them ugly ones that made ${ugly.length ? G.fmtMoney(Math.min(...ugly.map(r => r.sale - r.paid - r.cost))) + ' to ' + G.fmtMoney(Math.max(...ugly.map(r => r.sale - r.paid - r.cost))) : 'nothing'}; at most $${X} for the work (slower flipping, Kelly 2026-12-23)`);
  }
  if (part === 'squat') {
    const id = buyEmpty(); chk(!!id, 'no house'); if (!id) return;
    // never in the first month, never before a week empty
    S().day = 10; S().honor.empty = {}; S().honor.squat = null; for (let d = 0; d < 15; d++) days(1); chk(!SQ.active(), 'a squatter in the first month');
    // how often: from day 30 with one house empty a week, about chance a day
    let n = 0, firstDay = null; const runs = 40;
    for (let k = 0; k < runs; k++) { S().day = 30 + k * 97; S().honor.empty = { [id]: S().day - 8 }; S().honor.squat = null; for (let d = 0; d < 30; d++) { S().day++; SQ.daily(S().day, []); if (SQ.active()) { n++; firstDay = firstDay == null ? d : firstDay; break; } } }
    say(`1. none before day 28; ${n} of ${runs} month-long runs got one (chance ${FX.rules().honor.squat.chance} a day)`);
    chk(n > runs * 0.4 && n < runs * 0.95, 'squatters come too often or too rarely: ' + n);
    // one in: the listing comes down, he asks a tenth, haggling
    S().honor.squat = null; NC.list && NC.list(id, 'fair'); const q = SQ.moveIn(id, 'chet', S().day, []); chk(!(S().listed || {})[id], 'the house stayed listed');
    chk(Math.abs(q.ask / FX.valueOf(id) - 0.1) < 0.02, 'he asks ' + q.ask + ' of ' + FX.valueOf(id));
    const st = SQ.offerSteps(), r1 = SQ.pay(st[0]); chk(r1.result === 'low', 'half his ask worked: ' + r1.result);
    say(`2. Chet moved into ${G.lot(id).address}, asks ${G.fmtMoney(q.ask)} ("${SQ.askLine()}"), takes ${G.fmtMoney(q.floor)}; offered ${G.fmtMoney(st[0])}: "${r1.line}"`);
    const cash0 = S().cash, r2 = SQ.pay(st[3]); chk(r2.result === 'deal' && !SQ.active() && S().cash === cash0 - st[3], 'paying his ask');
    say(`3. paid ${G.fmtMoney(st[3])}: "${r2.line}" "${r2.bye}"; ${r2.text}`);
    // nerves: the wrong one, then the right one; once a day
    SQ.moveIn(id, 'roz', S().day, []); let opts = SQ.nerveOptions(); chk(opts.length === 4 && opts.filter(o => o.works_on.roz).length === 1, 'not four things with one right one: ' + opts.map(o => o.id));
    chk(!opts.some(o => o.id === 'alexis'), 'Alexis offered before you know him');
    const wrong = opts.find(o => !o.works_on.roz), w = SQ.tryNerve(wrong.id); chk(w.result === 'no' && SQ.active(), 'a wrong one worked');
    chk(!SQ.canTalk() && SQ.tryNerve(opts.find(o => o.works_on.roz).id) === null, 'two tries in a day');
    S().day++; S().energy = S().maxEnergy; opts = SQ.nerveOptions(); chk(!opts.some(o => o.id === wrong.id), 'a tried one came back');
    const right = opts.find(o => o.works_on.roz), y = SQ.tryNerve(right.id); chk(y.result === 'works' && !SQ.active(), 'the right one did not work');
    say(`4. Roz: "${wrong.pick}" -> ${w.after.map(x => x.line).join(' ')}; next day "${right.pick}" -> "${y.reply}" "${y.bye}"`);
    // every word on the card matches the person: him or her, never "them"
    for (const who of Object.keys(SQ.lines().people)) { S().honor.squat = null; SQ.moveIn(id, who, S().day, []); const ts = SQ.lines().nerves.map(SQ.pickText).concat([SQ.person(who).reason, SQ.person(who).home]);
      const wrong = ts.filter(t => /\{|\bthem\b|\bthey\b/.test(t) || (SQ.pron(who) === 'her' ? /\b(him|his|he)\b/i : /\b(her|she)\b/i).test(t)); chk(!wrong.length, who + ': ' + wrong.join(' / ')); }
    S().honor.squat = null; say(`4b. cards for ${Object.keys(SQ.lines().people).join(', ')}: "${(S().honor.squat = null, SQ.moveIn(id, 'roz', S().day, []), SQ.pickText(SQ.lines().nerves.find(n => n.id === 'bill')))}" for Roz, "${(S().honor.squat = null, SQ.moveIn(id, 'chet', S().day, []), SQ.pickText(SQ.lines().nerves.find(n => n.id === 'bill')))}" for Chet`); S().honor.squat = null;
    // waiting it out: he goes by himself and the house is a bit worse
    for (const k of P.partsOf(G.lot(id))) FX.rec(id).p[k] = P.pointsFor('C');
    const g0 = FX.avgGrade(id), sum0 = P.partsOf(G.lot(id)).reduce((a, k) => a + P.gi(P.gradeAt(FX.rec(id), k)), 0);
    const d0 = S().day; SQ.moveIn(id, 'marlon', S().day, []); const until = SQ.active().until; while (S().day < until) { S().day++; SQ.daily(S().day, []); }
    const sum1 = P.partsOf(G.lot(id)).reduce((a, k) => a + P.gi(P.gradeAt(FX.rec(id), k)), 0);
    chk(!SQ.active() && sum1 < sum0, 'waiting him out: still there or no wear');
    say(`5. Marlon stayed ${until - d0} days and went by himself; parts down ${sum0 - sum1} grade${sum0 - sum1 === 1 ? '' : 's'} (${g0} -> ${FX.avgGrade(id)})`);
    // Alexis is offered once you know him, and only ever talks
    const A = (SQ.lines().nerves.find(n => n.id === 'alexis') || {}).scene || []; chk(A.filter(x => x.who === 'alexis').every(x => /^(If I'm being honest|Truthfully)/.test(x.line)), 'Alexis says something other than his two openers');
    // the people never name a real person except Alexis
    const txt = JSON.stringify(SQ.lines()); chk(!/Phil|Bailey|Hannah|Pablo|Kelly|Dez|Dani|Madi/.test(txt), 'a real person in the squatter lines');
  }
  if (part === 'house') {
    const id = buyEmpty(); SQ.moveIn(id, 'topher', S().day, []);
    ui.openHouse(id); await wait(900);
    const p = house.people.find(q => q.sq); chk(!!p, 'Topher is not in the house'); if (!p) return;
    await wait(1200); chk(!!p.hit, 'he was never drawn');
    house.lift(p, p.x, p.y - 30); chk(p.state === 'sq_wiggle' && !house.held, 'he did not wiggle');
    const said = (p.bubble || p.bubbles[0] || {}).text; await wait(1400); chk(p.state === 'sq_run' || p.state === 'sq_tease', 'he did not run: ' + p.state);
    const x0 = p.x, y0 = p.y; await wait(1500); chk(Math.hypot(p.x - x0, p.y - y0) > 1 || p.state !== 'sq_run', 'he did not move');
    say(`1. in the house; grabbed: "${said}"; then ${p.state}`);
    house.tap(p.x, p.y - 8); await wait(300); const card = (document.querySelector('#overlay .modal') || {}).innerText || '';
    chk(/Pay/.test(card) && /nerves/.test(card), 'tapping him did not open his card'); say('2. his card: ' + card.replace(/\s+/g, ' ').slice(0, 260));
    ui.closeModal();
  }
}
// pictures: the house panel with offers, the squatter in the house, his card
async function pics(pic, ui, house, params) {
  const id = buyEmpty(l => l.street === 'Elm St') || buyEmpty();
  if (pic === 'sell' || pic === 'offers') {
    SL.ownedDays(id); S().honor.since[id] = S().day - 5; if (pic === 'offers') { SL.putUp(id); days(5); } crowded(params);
    ui.openHouse(id); await wait(1200); if (ui.setSheet) { ui.setSheet(true); await wait(500); const go = document.querySelector('#housePanel [data-sgo="sell"]'); if (go) go.click(); await wait(400); } await wait(200); window.__freeze = true; return 'pic';
  }
  SQ.moveIn(id, params.get('who') || 'chet', S().day, []); S().honor.squat.met = true;
  ui.openHouse(id); await wait(1500);
  const p = house.people.find(q => q.sq);
  if (pic === 'run' && p) { house.lift(p, p.x, p.y - 30); await wait(1700); }
  if (pic === 'card') ui.openSquat();
  await wait(500); window.__freeze = true; return 'pic';
}
