// Honor's robots (round 5 step 1, Kip): landlords of different kinds play the real game for months, and we watch their streets.
//   ?test=fixhonor&who=kind_careful&seed=1&days=140      one robot, one run (short runs, so a page never runs out of time)
//   &off=1    the same robot in a town with honor switched off (to compare money)
//   who: kind_careful, kind_sloppy, mean_tidy, mean_sloppy, flipper (mean and sloppy, then from day &flip=42 kind and careful), ordinary
// It prints one line per week (every street you own on: step, score, warning) and a summary line starting HONORBOT with the numbers.
// Checks that FAIL the run: two steps on one street inside two weeks, a step down with no warning first, a real person leaving
// early, a street you own nothing on moving, honor touching anybody's hearts.
import * as G from '../game.js';
import * as FX from './fixup.js';
import * as HN from './honor.js';
import * as NC from '../newcomers.js';
import * as R from '../rep.js';

export async function run(name, ui, map, house, params, logEl, out, bad, chk, say) {
  const who = params.get('who') || 'ordinary', days = +(params.get('days') || 140), seed = +(params.get('seed') || 1), FLIP = +(params.get('flip') || 42);
  HN.setOff(params.get('off') === '1');
  G.S.seed = 1000 + seed * 7919; let rs = seed * 48271 % 2147483647 || 1; const R1 = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  const S = () => G.S, P = FX.P;
  const style = d => who === 'flipper' ? (d < FLIP ? 'mean_sloppy' : 'kind_careful') : who;
  const kind = st => st.startsWith('kind'), careful = st => /careful|tidy/.test(st);
  const wk = [], firsts = {}, warns = {}, moves = [], cashLow = { v: Infinity, d: 0 }, realIn = {}, realLeft = [];
  let cleanups = 0, upgrades = 0, fixes = 0, bottom = null, backTo0 = null, backTo1 = null, minStep = 0, flipLow = null;
  const worth = () => S().cash + S().owned.filter(FX.isHouse).reduce((a, id) => a + FX.valueOf(id), 0);
  const bestStep = () => { const H = S().honor; return H ? Math.max(0, ...Object.values(H.st).map(o => o.step)) : 0; };
  const lowStep = () => { const H = S().honor; return H ? Math.min(0, ...Object.values(H.st).map(o => o.step)) : 0; };
  let rentIn = 0, fund = 0;
  // what share of the rent goes to putting houses right (the rest saves up for the next house): careful and tidy 35%, ordinary 20%, sloppy none
  const share = st => careful(st) ? 0.35 : st === 'ordinary' ? 0.2 : 0;
  for (let i = 0; i < days; i++) {
    const s = S(), d = s.day, st = style(d);
    for (let step = 0; step < 5; step++) {
      G.passTime(120); const c0 = s.cash; G.collectAll(); for (const id of s.owned) if (G.bearOn(id)) { G.bearOff(id); G.collectAt(id); } rentIn += Math.max(0, s.cash - c0); fund += Math.max(0, s.cash - c0) * share(st); fund = Math.min(fund, Math.max(0, s.cash));
      if (step === 1) {   // the repair cards
        for (const p of s.problems.filter(p => G.owned(p.house) && !p.fixAt).slice()) {
          if (careful(st)) { G.fix(p, s.cash > 600 ? 'pro' : 'cheap'); fixes++; }
          else if (st === 'ordinary') { if (p.stage >= 2 || R1() < .5) { G.fix(p, s.cash > 500 ? 'pro' : 'cheap'); fixes++; } }
          else if (p.stage >= 3 && R1() < .5) { G.fix(p, 'cheap'); fixes++; }      // sloppy: only once it's a disaster, and only half the time
        }
      }
      if (step === 2 && share(st) > 0) {   // put a house right from the fund: the worst part of one house, by a crew
        const hs = s.owned.filter(FX.isHouse), id = hs[Math.floor(R1() * hs.length)];
        if (id) { const h = FX.rec(id), parts = P.partsOf(G.lot(id)).filter(k => !(h.booked || {})[k] && !(h.work || {})[k]).sort((a, b) => P.gi(P.gradeAt(h, a)) - P.gi(P.gradeAt(h, b)));
          for (const part of parts.slice(0, 2)) { const c = FX.choices(id, part), w = fund > 2500 && c.crews.pete && c.crews.pete.open ? 'pete' : 'steve', q = c.crews[w]; if (!q || q.useless || !q.open || q.price > fund) continue;
            const c0 = s.cash, r = FX.bookCrew(id, part, w); if (!r.ok && r.why === 'special') FX.bookSpecial(id, part, r.offer); if (r.ok || r.why === 'special') { upgrades++; fund -= Math.max(0, c0 - s.cash); } break; } }
      }
      if (step === 3) {   // houses, listings, applicants, texts
        const forSale = Object.keys(s.sale).filter(id => !G.owned(id)).sort((a, b) => G.priceOf(a) - G.priceOf(b));
        for (const id of forSale) if (s.cash - fund >= G.priceOf(id) + 600 && s.owned.length < 12) { G.buy(id); break; }
        for (const id of s.owned) if (NC.isEmpty(id) && !(s.listed || {})[id]) NC.list(id, st.startsWith('mean') ? 'greedy' : 'fair');
        for (const id of Object.keys(s.listed || {})) { const as = NC.appsFor(id).slice(), a = st.startsWith('mean') ? as.sort((x, y) => (y.rent || 0) - (x.rent || 0))[0] : as[0]; if (a && a.day < d) NC.pick(a.id); }   // mean takes the richest
        for (const w of Object.keys(s.msgs.pending || {})) for (let k = 0; k < 4; k++) { const e = G.pendingEvent(w); if (!e) break; const idx = pickReply(e, st, R1); if (idx < 0 || !G.reply(w, idx)) { G.reply(w, 0); } }
      }
      if (step === 0 && HN.isSaturday(d) && S().honor && (kind(st) || st === 'ordinary')) {   // the Saturday clean-up
        const ks = Object.keys(S().honor.st), home = ks.sort((a, b) => HN.streetInfo(b).owned - HN.streetInfo(a).owned)[0];   // an ordinary player: the street with most of their houses, about every other Saturday, and any street that's slipping
        for (const k of ks) { const I = HN.streetInfo(k); const want = kind(st) ? (I.step < I.cap) : (I.warn && I.warn.dir < 0) || I.step < 0 || (k === home && I.step < I.cap);
          if (want && (st !== 'ordinary' || R1() < .6)) { const r = HN.cleanupGo(k); if (r.ok) cleanups++; } }
      }
      if (s.energy > 0) G.spendEnergy(Math.min(s.energy, 2));
    }
    const sleptOn = S().honor ? JSON.parse(JSON.stringify(S().honor.st)) : {};
    for (const k of ['phil', 'baileys', 'hannah', 'alexis', 'pablo']) { const h = S().hh['lg_' + k]; if (h) realIn[k] = { until: h.until, ending: h.ending }; else if (realIn[k] && !realIn[k].gone) { realIn[k].gone = S().day; if (realIn[k].until > S().day + 1 && !realIn[k].ending) realLeft.push(`${k} left on day ${S().day}, lease to ${realIn[k].until}`); } }
    G.nextDay();
    // what the morning did
    const H = S().honor, nd = S().day;
    if (H) for (const n of S().news.filter(n => n.t === 'street')) { if (n.warn) warns[n.street] = { dir: n.warn, day: nd }; }
    if (H) for (const k in H.st) { const o = H.st[k], was = sleptOn[k] ? sleptOn[k].step : 0;
      if (o.step !== was) { moves.push([nd, k, was, o.step]);
        const prev = moves.filter(m => m[1] === k && m !== moves[moves.length - 1]).slice(-1)[0]; if (prev) chk(nd - prev[0] >= 14, `${k}: two steps ${nd - prev[0]} days apart (day ${prev[0]} and ${nd})`);
        const w = warns[k]; chk(w && w.dir === Math.sign(o.step - was) && nd - w.day >= 3, `${k}: step ${was} -> ${o.step} on day ${nd} with ${w ? 'a warning on day ' + w.day : 'no warning'}`); delete warns[k];
        chk(S().owned.some(id => G.lot(id).street === k), `${k} moved with no house of yours on it`); } }
    const b = bestStep(), lo = lowStep(); minStep = Math.min(minStep, lo);
    for (const t of [1, 2, 3]) if (firsts[t] == null && b >= t) firsts[t] = nd;
    if (lo <= -2 && bottom == null) bottom = nd;
    if (who === 'flipper' && nd >= FLIP) { if (flipLow == null) flipLow = lo; if (backTo0 == null && lo >= 0 && flipLow < 0) backTo0 = nd; if (backTo1 == null && b >= 1 && nd > FLIP) backTo1 = nd; }
    if (S().cash < cashLow.v) cashLow.v = Math.round(S().cash), cashLow.d = nd;
    if (nd % 7 === 1 && H) { const line = Object.keys(H.st).filter(k => S().owned.some(id => G.lot(id).street === k)).map(k => { const I = HN.streetInfo(k); return `${k.replace(/ (St|Rd|Ln|Ave)$/, '')} ${I.step >= 0 ? '+' : ''}${I.step}(${I.score.toFixed(2)} L${I.liked.toFixed(2)} H${I.houses.toFixed(2)} P${I.push.toFixed(2)} T${(I.treat || 0).toFixed(2)} n${I.owned}${I.next ? ' need:' + I.next : ''}${I.warn ? (I.warn.dir > 0 ? ' up?' : ' down?') : ''})`; }).join(' | ') + ' marks ' + Object.entries(R.rep().marks).map(([k, n]) => k + n).join(',');
      wk.push(`wk ${Math.floor(nd / 7)}: $${Math.round(S().cash)} worth $${Math.round(worth())} rep ${Math.round(S().rep ? S().rep.score : 0)} hearts ${HN.liked().avgHearts.toFixed(1)} | ${line}`); }
  }
  for (const r of realLeft) chk(false, 'a real person left early: ' + r);
  // honor never touches people: push every street to the bottom and run a morning of it alone. Tenants, households and applicants' people stay the same
  if (S().honor) { const keep = JSON.parse(JSON.stringify(S())), pick = x => JSON.stringify({ t: x.tenants, hh: x.hh });
    for (const k in S().honor.st) Object.assign(S().honor.st[k], { step: -2, last: -99, warn: { dir: -1, day: S().day - 9 } });
    const before = pick(S()); HN.daily(S().day, []); chk(before === pick(S()), 'honor changed a tenant or a household');
    G.loadGame(keep); }
  for (const l of wk) say(l);
  const H = S().honor, ends = H ? Object.keys(H.st).filter(k => S().owned.some(id => G.lot(id).street === k)).map(k => { const I = HN.on() ? HN.streetInfo(k) : null; return `${k} ${H.st[k].step}` + (I ? ` (L${I.liked.toFixed(2)} H${I.houses.toFixed(2)} T${(I.treat || 0).toFixed(2)}${I.next ? ' need ' + I.next : ''})` : ''); }).join(', ') : 'off';
  const w = x => x == null ? '-' : (x / 7).toFixed(1);
  say(`HONORBOT ${who}${params.get('off') === '1' ? ' (honor off)' : ''} seed ${seed}: day ${S().day} cash $${Math.round(S().cash)} worth $${Math.round(worth())} houses ${S().owned.filter(FX.isHouse).length} rent in $${Math.round(rentIn)} lowest cash $${cashLow.v} (day ${cashLow.d}) | rep ${Math.round(S().rep ? S().rep.score : 0)} | first +1 wk ${w(firsts[1])}, +2 wk ${w(firsts[2])}, +3 wk ${w(firsts[3])}, lowest ${minStep}, first -2 wk ${w(bottom)}` +
    (who === 'flipper' ? ` | flip at wk ${w(FLIP)}: back to 0 wk ${w(backTo0)}, first +1 after wk ${w(backTo1)}` : '') + ` | moves ${moves.length}, cleanups ${cleanups}, crews ${upgrades}, fixes ${fixes} | streets now: ${ends}`);
}

// a text's answer, the way this landlord would: kind = the most hearts (renew a lease), mean = raise the rent, else the fewest hearts. Never "end"
function pickReply(e, st, R1) {
  const rs = e.replies || [], hearts = r => Object.values(((r.effects || {}).hearts) || {}).reduce((a, b) => a + b, 0) + (r.pts || 0), cost = r => -(((r.effects || {}).cash) || 0);
  const ok = rs.map((r, i) => i).filter(i => (rs[i].effects || {}).lease !== 'end' && cost(rs[i]) <= Math.max(0, G.S.cash - 200));
  if (!ok.length) return 0;
  if (st === 'ordinary') return ok[Math.floor(R1() * ok.length)];
  if (st.startsWith('mean')) { const raise = ok.find(i => (rs[i].effects || {}).lease === 'raise'); if (raise != null) return raise; return ok.sort((a, b) => hearts(rs[a]) - hearts(rs[b]))[0]; }
  const renew = ok.find(i => (rs[i].effects || {}).lease === 'renew'); if (renew != null) return renew;
  return ok.sort((a, b) => hearts(rs[b]) - hearts(rs[a]))[0];
}

// ?test=fixhonorrules: the rules one by one, on a new game (no robots). Every check here must hold
export async function rules(name, ui, map, house, params, logEl, out, bad, chk, say) {
  const S = () => G.S, P = FX.P, RU = FX.rules().honor, E = 'Elm St';
  const grade = (id, g) => { const h = FX.rec(id); for (const k in h.p) { h.p[k] = P.pointsFor(g); h.top[k] = Math.max(h.top[k], h.p[k]); } };
  const myE = () => S().owned.filter(id => G.lot(id).street === E && FX.isHouse(id));
  let nice = 0; const day = n => { for (let i = 0; i < n; i++) { S().day++; if (nice && S().day % 3 === 0) R.add(nice, nice > 0 ? 'kind' : 'gouger'); const news = []; HN.daily(S().day, news); log.push(...news.map(x => [S().day, x])); } };
  const log = [];
  // 1. a new game: every street you own on at 0, and nothing else moves
  chk(S().honor && S().honor.st[E] && S().honor.st[E].step === 0 && !S().honor.oldSave, 'new game: ' + JSON.stringify(S().honor && S().honor.st));
  say(`1. new game: ${Object.entries(S().honor.st).map(([k, o]) => k + ' ' + o.step).join(', ')}; you own ${myE().length} on ${E}`);
  // 2. what a step does: value, rent and applicants, by the data
  const id = myE()[0], v0 = FX.valueOf(id), r0 = FX.rentFor(id), a0 = FX.appsK(id);
  for (const k of [-2, -1, 1, 2, 3]) { S().honor.st[E].step = k; const sp = RU.steps[String(k)], v = FX.valueOf(id), r = FX.rentFor(id), a = FX.appsK(id);
    chk(Math.abs(v / v0 - sp.value) < 0.03, `step ${k}: value ${v} vs ${v0} x ${sp.value}`); chk(Math.abs(r / r0 - sp.rent) < 0.04, `step ${k}: rent ${r} vs ${r0} x ${sp.rent}`); chk(Math.abs(a / a0 - sp.apps) < 0.01, `step ${k}: apps ${a}`);
    if (k === -2) say(`2. at -2: value ${v0} -> ${v}, rent ${r0} -> ${r}, applicants x${(a / a0).toFixed(2)}`); if (k === 3) say(`   at +3: value ${v0} -> ${v}, rent ${r0} -> ${r}, applicants x${(a / a0).toFixed(2)}`); }
  S().honor.st[E].step = 0;
  // the people who rent from you pay what they signed for: a sitting tenant's rent doesn't follow the street until the lease
  { const t = G.tenantsIn(id)[0], was = G.rentOf(t); S().honor.st[E].step = -2; chk(G.rentOf(t) === was || !FX.rules().switches.rent_waits_for_lease, `${t}'s rent moved with the street: ${was} -> ${G.rentOf(t)}`); S().honor.st[E].step = 0; }
  // 3. going up: everything good. Two houses on it, so one step is as far as it goes; a warning first, and then two weeks
  R.add(100); nice = 1; for (const h of myE()) grade(h, 'A'); for (const t of Object.keys(S().tenants)) if (S().tenants[t].house && G.owned(S().tenants[t].house)) S().tenants[t].pts = 100;
  const d0 = S().day; day(40);
  const ups = S().honor.log.filter(x => x[1] === E && x[0] > d0);
  chk(S().honor.st[E].step === 1 && ups.length === 1, `two houses: went to ${S().honor.st[E].step} with ${ups.length} moves`);
  const w1 = log.find(x => x[1].street === E && x[1].warn > 0); chk(w1 && ups[0] && ups[0][0] - w1[0] >= RU.timing.warn_days, `the warning came ${w1 && ups[0] ? ups[0][0] - w1[0] : '?'} days before`);
  say(`3. everything good, ${myE().length} houses: warned day ${w1 && w1[0]}, +1 on day ${ups[0] && ups[0][0]} ("${w1 && w1[1].head}"), and it stops there (cap ${HN.capOf(E)})`);
  // a third house: two steps now, never two inside two weeks
  const more = G.D.map.lots.filter(l => l.street === E && FX.isHouse(l.id) && !G.owned(l.id) && !G.tenantsIn(l.id).length).slice(0, 3);
  S().cash = 1e6; for (const l of more) { S().sale[l.id] = 1000; G.buy(l.id); grade(l.id, 'A'); }
  day(70); const all = S().honor.log.filter(x => x[1] === E);
  for (let i = 1; i < all.length; i++) chk(all[i][0] - all[i - 1][0] >= RU.timing.every_days, `two steps ${all[i][0] - all[i - 1][0]} days apart`);
  chk(S().honor.st[E].step === 3, `five houses, everything good: step ${S().honor.st[E].step} (cap ${HN.capOf(E)}, ${myE().length} houses)`);
  say(`   with ${myE().length} houses: ${all.map(x => `day ${x[0]} ${x[2]}->${x[3]}`).join(', ')}`);
  // 4. going down: never without a warning, and one step at a time
  R.add(-200); nice = -1; for (const h of myE()) grade(h, 'F'); for (const t of Object.keys(S().tenants)) if (S().tenants[t].house && G.owned(S().tenants[t].house)) S().tenants[t].pts = 0;
  const d1 = S().day; log.length = 0; day(100);
  const downs = S().honor.log.filter(x => x[1] === E && x[0] > d1);
  for (const m of downs) { const w = log.filter(x => x[1].street === E && x[1].warn < 0 && x[0] < m[0]).pop(); chk(w && m[0] - w[0] >= RU.timing.warn_days, `down to ${m[3]} on day ${m[0]} with ${w ? 'a warning ' + (m[0] - w[0]) + ' days before' : 'no warning'}`); }
  chk(S().honor.st[E].step === -2, `everything bad: ${S().honor.st[E].step}`);
  say(`4. everything bad: ${downs.map(x => `day ${x[0]} ${x[2]}->${x[3]}`).join(', ')}; each with a warning in the paper first`);
  // 5. the way back: at the bottom, a clean-up, the hearts back and the houses mended count double
  { const I0 = HN.streetInfo(E); while (!HN.isSaturday(S().day)) S().day++; S().energy = 10; S().cash += 100;
    const c = HN.cleanupCan(E), e0 = S().energy, m0 = S().cash, r = HN.cleanupGo(E);
    chk(r.ok && S().energy === e0 - RU.cleanup.energy && Math.round(m0 - S().cash) === RU.cleanup.cash, 'clean-up: ' + JSON.stringify(r));
    chk(!HN.cleanupGo(E).ok, 'two clean-ups in one week'); S().day++; chk(HN.cleanupCan(E).why === 'saturday' || HN.cleanupCan(E).why === 'week', 'a clean-up on a ' + G.weekday(S().day));
    chk(r.helpers.every(t => !G.realOf(t) && !(G.cast(t) || {}).child), 'a real person or a child came to the clean-up: ' + r.helpers);
    const I1 = HN.streetInfo(E); chk(I1.push > I0.push, 'the clean-up did nothing'); say(`5. a clean-up at -2: push ${I0.push.toFixed(2)} -> ${I1.push.toFixed(2)} (x${RU.comeback['-2']} at the bottom), helpers ${r.helpers.length}`); }
  // 6. a street you own nothing on stays where it is
  { const keep = S().owned.slice(), st0 = S().honor.st[E].step; S().owned = S().owned.filter(x => G.lot(x).street !== E); R.add(200); day(40); chk(S().honor.st[E].step === st0 && !S().honor.st[E].warn, 'a street you own nothing on moved: ' + S().honor.st[E].step); S().owned = keep;
    say(`6. own nothing on it: stays at ${S().honor.st[E].step} for 40 days`); }
  // 7. an old save: 0, or better if its houses earn it, never below
  for (const g of ['F', 'A']) { for (const h of myE()) grade(h, g); delete S().honor; const H = HN.ensure(); const s0 = H.st[E].step;
    chk(H.oldSave && s0 >= 0 && s0 <= HN.capOf(E) && !H.st[E].warn, `old save, houses ${g}: step ${s0}`); if (g === 'A') chk(s0 > 0, 'old save with A houses earns nothing'); say(`7. an old save, houses all ${g}: starts at ${s0}`); }
  // 8. the real five: tidy lots, no street talk
  { const real = Object.keys(S().tenants).filter(t => G.realOf(t) && S().tenants[t].house); const lot = real.length ? S().tenants[real[0]].house : null;
    if (lot) chk(HN.protectedLot(lot), 'a real person\'s lot is not protected'); chk(['lg_phil', 'lg_baileys_kelly', 'lg_hannah', 'lg_alexis', 'lg_pablo'].every(x => !HN.mayTalkStreet(x)), 'a real person may talk about the street');
    say(`8. real people never talk about a street; their lots are protected (${real.length ? lot : 'none in town yet'})`); }
}
