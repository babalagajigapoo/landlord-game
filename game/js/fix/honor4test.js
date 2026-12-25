// Honor step 4 (Kip): ?test=fixhonor4&part=slot|opening|routes|splash
//   &pic=slot&n=5[&at=0.6][&still=1]   the slot machine for level n, frozen at 'at' seconds (no checks)
import * as G from '../game.js';
import * as LV from '../levels.js';
import * as SLOT from './slot.js';
import * as SPL from './splash.js';
import { prefs } from '../uikit.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 6000) => { for (let t = 0; t < ms; t += 50) { const v = f(); if (v) return v; await wait(50); } return null; };

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  const part = params.get('part') || 'slot', pic = params.get('pic');
  await SLOT.load();
  if (pic === 'intro') {
    const ov = await until(() => document.querySelector('.opintro'), 8000); if (!ov) return 'pic';
    await wait(600); for (let i = 0; i < +(params.get('beat') || 0); i++) { ov._next(); await wait(60); }
    await wait(+(params.get('hold') || 900)); window.__freeze = true; return 'pic';
  }
  if (pic === 'chet') {
    const OP = await import('./opening.js'); const ov = await until(() => document.querySelector('.opintro'), 8000); if (ov) ov._done(); await wait(2600);
    window.__freeze = true; return 'pic';
  }
  if (pic === 'splash') { SPL.play({ again: true, at: +(params.get('at') || 3) }); await wait(3000); return 'pic'; }
  if (pic === 'slot') {
    const n = +(params.get('n') || 5), at = +(params.get('at') || 4);
    if (params.get('still')) prefs.motion = false;
    SLOT.show(ui.app, n, { autoClose: false }); await wait(at * 1000); window.__freeze = true; return 'pic';
  }
  if (part === 'routes') return routes(ui, params, chk, say);
  if (part === 'levels') return levels(ui, params, chk, say);
  if (part === 'nums') {
    const FX = await import('./fixup.js'), SQ = await import('./squat.js'), SL = await import('./sell.js');
    for (const id of ['elm_1', 'elm_2', 'elm_3', 'elm_4', 'elm_5', 'elm_6', 'elm_7']) say(`${id} ${G.lot(id).address} price ${G.priceOf(id)} sale ${G.S.sale[id]} worth ${FX.valueOf(id)} rent ${FX.rentFor(id)} beds ${G.lot(id).beds} grade ${FX.rec(id) ? 'owned' : '-'} tenants ${G.tenantsIn(id).join(',')}`);
    say(`cash ${G.S.cash} owned ${G.S.owned} rules ${JSON.stringify(FX.rules().honor.squat)}`);
    return;
  }
  if (part === 'slot') {
    chk(SLOT.ready(), 'the slot art did not load'); if (!SLOT.ready()) return;
    const lines = await fetch('data/honor/levelups.json').then(r => r.json());
    const OLD = { 2: "Two whole levels in. Still no idea what you're doing. Confidence unaffected.", 4: "I'm ready to patch more roofs than I have friends. This is fine.", 8: "The bank calls you by your first name. That's either a great sign or a sign you owe them money." };
    for (let n = 2; n <= LV.MAX; n++) {
      const want = lines[n].old || lines[n].new[0];
      chk(SLOT.lineFor(n) === want, `level ${n}: the joke is not Moss's first pick`);
      if (OLD[n]) chk(SLOT.lineFor(n) === OLD[n], `level ${n}: the old joke is not word for word`);
    }
    // every level lands on three of a kind, the number shows, the words say the level, the joke and every unlock; nothing about money
    for (const still of [false, true]) {
      prefs.motion = !still;
      for (let n = 2; n <= LV.MAX; n++) {
        let landed = false; const p = SLOT.show(ui.app, n, { onLand: () => landed = true, autoClose: false });
        const ov = ui.app.querySelector('.slotov:last-of-type');
        const t0 = performance.now(); await until(() => landed, 5000); if (n === 2) say(`(level 2 landed after ${Math.round(performance.now() - t0)} ms by the page clock)`); chk(landed, `level ${n}${still ? ' (less motion)' : ''}: the reels never landed`);
        await until(() => ov.querySelector('.slotwords.on'), 3000);
        const txt = ov.innerText;
        chk(txt.includes('LEVEL ' + n + '!'), `level ${n}: no "LEVEL ${n}!"`);
        chk(txt.includes(SLOT.lineFor(n)), `level ${n}: the joke is missing`);
        for (const u of LV.UNLOCKS[n] || []) chk(txt.includes(u[1]), `level ${n}: unlock "${u[1]}" is missing`);
        const own = ov.querySelector('.big').innerText + ' ' + ov.querySelector('.joke').innerText + ' ' + ov.querySelector('.tapon').innerText;   // the unlock list is the game's own text
        chk(!/\$\s?\d|\d+\s?(coins|credits|dollars)|\bbet\b|\bwager\b|jackpot|casino/i.test(own), `level ${n}: money words on the machine: ${own}`);
        // tap: the first tap closes it once the words are up
        ov._skip(); await p; chk(!ov.isConnected, `level ${n}: a tap did not close it`);
      }
    }
    prefs.motion = true;
    say(`1. levels 2 to ${LV.MAX}: three of a kind, the number, the joke and the unlocks, with and without motion; no money words`);
    // two level-ups at once: the second waits for the first
    ui.levelUp(3); ui.levelUp(4); await wait(300);
    chk(ui.app.querySelectorAll('.slotov').length === 1, 'two machines at once');
    const first = ui.app.querySelector('.slotov'); chk(first && first.innerText.includes('LEVEL 3!'), 'the first machine is not level 3');
    for (let i = 0; i < 6 && first.isConnected; i++) { first._skip(); await wait(120); }
    chk(!first.isConnected, 'tapping did not close the first machine');
    const second = await until(() => { const o = ui.app.querySelector('.slotov'); return o && o !== first ? o : null; }, 2000);
    chk(second && second.innerText.includes('LEVEL 4!'), 'the second level-up never came');
    for (let i = 0; i < 8; i++) { const o = ui.app.querySelector('.slotov'); if (o) { o._skip(); await wait(150); } }
    await wait(400);
    chk(!ui.app.querySelector('.slotov'), 'a machine was left on screen');
    say('2. two level-ups in a row play one after the other');
    // skipping: one tap jumps to the landing, the words come up, a second tap closes it
    let landed = false; const p = SLOT.show(ui.app, 6, { onLand: () => landed = true, autoClose: false }); const ov = ui.app.querySelector('.slotov');
    await wait(150); ov._skip(); await wait(120); chk(landed, 'a tap during the spin did not land it');
    ov._skip(); await wait(100); chk(ov.querySelector('.slotwords.on'), 'the second tap did not bring the words up'); ov._skip(); await p;
    say('3. tap to skip: spin → landing → words → gone');
    // through the game: earning XP to level 2 brings the machine up
    G.S.level = 1; G.S.xp = 0; LV.addXP(LV.XP_AT[2] + 1, 'test'); await wait(400);
    const m = ui.app.querySelector('.slotov'); chk(!!m, 'reaching level 2 did not bring up the machine');
    if (m) { m._skip(); await wait(100); m._skip(); m._skip(); await wait(400); }
    say('4. reaching level 2 through XP brings it up');
  }
}

// ---------------------------------------------------------------- the opening's robots: every way through, nobody stuck, on to Level 2
// (round 7 money: $1,200 to start, Chet settles at $900 to $1,050, never sold with him in it, three offers of $3,300 to $3,700 the
// same day once he's gone; or keep it and rent it out; or sit there doing nothing). Needs &opening=1.
async function routes(ui, params, chk, say) {
  const OP = await import('./opening.js'), SQ = await import('./squat.js'), SL = await import('./sell.js'), FX = await import('./fixup.js'), NC = await import('../newcomers.js');
  await OP.load(); for (let i = 0; i < 60 && !(SQ.ready() && SL.on()); i++) await wait(100);
  const S = () => G.S, r = FX.rules().honor.open, M = G.fmtMoney;
  const dayOf = id => S().msgs.done[id];
  const sunday = d => (d - 1) % 7 === 6;
  function next(n = 1) { for (let i = 0; i < n; i++) { G.nextDay(); G.deliver(true); } }
  function buy(id) { const p = G.priceOf(id); const ok = G.buy(id); G.deliver(true); return { ok, p }; }
  const ROUTES = [
    { name: 'pay the full ask, sell to the best offer, buy Roni then Dot', how: 'sell', amt: 'max', offer: 'max', order: ['elm_1', 'elm_5'], gap: 0 },
    { name: 'pay the least he takes, sell to the lowest, Dot then Roni a week apart', how: 'sell', amt: 'min', offer: 'min', order: ['elm_5', 'elm_1'], gap: 7 },
    { name: 'pay, sell, blow the money, Grandma covers', how: 'sell', amt: 'min', offer: 'min', order: ['elm_1', 'elm_5'], gap: 0, broke: true },
    { name: 'pay, keep it and rent it out, buy the two from the rent', how: 'rent', amt: 'max', order: ['elm_1', 'elm_5'] },
    { name: 'pay, then do nothing at all', how: 'none', amt: 'min' },
    { name: 'never deal with Chet', how: 'never' },
  ];
  let n = 0;
  for (const R of ROUTES) {
    n++;
    G.newGame();
    const o = OP.O(); chk(o && o.step === 'intro', `${R.name}: the new game did not start with the opening`); if (!o) continue;
    chk(S().cash === r.cash && r.cash === 1200, `${R.name}: start cash ${S().cash}`);
    chk(JSON.stringify(S().owned) === JSON.stringify([r.house]), `${R.name}: you own ${S().owned} at the start`);
    const q0 = SQ.active(); chk(q0 && q0.who === 'chet' && q0.lot === r.house && q0.ask === 1200 && q0.floor >= 900 && q0.floor <= 1050, `${R.name}: Chet ${q0 && q0.who} asks ${q0 && q0.ask}, takes ${q0 && q0.floor}`);
    chk(Object.keys(S().sale).sort().join() === 'elm_1,elm_5' && !Object.keys(S().today).length, `${R.name}: for sale at the start: ${Object.keys(S().sale)}`);
    chk(G.tenantsIn('elm_1').includes('roni') && G.tenantsIn('elm_5').includes('dot'), `${R.name}: Roni and Dot are not in their houses`);
    chk(!S().msgs.queue.some(q => /^(roni|dot)_|grandma_welcome/.test(q.id)), `${R.name}: Roni's or Dot's story is queued before you own their house`);
    G.deliver(true); chk(!dayOf('roni_shower_1') && !dayOf('dot_intro') && !dayOf('grandma_welcome'), `${R.name}: Roni, Dot or Grandma's welcome texted before you own anything`);
    o.step = 'chet'; o.beat = 'map';
    // never with a squatter inside, any way you try
    chk(!SL.canSell(r.house).ok && !SL.putUp(r.house).ok && !SL.selling(r.house) && SL.take(r.house, 'x') === null, `${R.name}: a way to sell with Chet inside`);
    const cash0 = S().cash;
    if (R.how === 'never') {
      const d0 = S().day; next(14);
      chk(SQ.active() && G.owned(r.house) && !SL.canSell(r.house).ok, `${R.name}: after two weeks: squatter ${!!SQ.active()}, can sell ${SL.canSell(r.house).ok}`);
      chk(S().day === d0 + 14, `${R.name}: the days didn't go by`);
      say(`${n}. ${R.name}: 14 days go by, he's still there, the house can't be sold, nothing stuck; ${M(S().cash)} on day ${S().day}`);
      continue;
    }
    const steps = SQ.offerSteps(); chk(steps[steps.length - 1] === SQ.active().ask, `${R.name}: the top step isn't his ask`);
    let res = null;
    if (R.amt === 'max') res = OP.payChet(steps[steps.length - 1]);
    else for (const v of steps) { res = OP.payChet(v); if (res.result === 'deal') break; }
    chk(res && res.result === 'deal' && res.paid >= 900 && res.paid <= 1200, `${R.name}: Chet ${JSON.stringify(res && { r: res.result, paid: res.paid })}`);
    chk(G.owned(r.house) && !SQ.active() && OP.O().step === 'buy' && OP.O().beat === 'after', `${R.name}: after paying: owned ${G.owned(r.house)}, squatter ${!!SQ.active()}, step ${OP.O().step}`);
    const afterChet = S().cash; let sold = null, covered = 0, rentDays = null, picked = null;
    if (R.how === 'sell') {
      const e0 = S().energy, up = SL.putUp(r.house); chk(up.ok && S().energy === e0, `${R.name}: the first sale: ${JSON.stringify(up)}, energy ${e0} -> ${S().energy}`);
      const offs = SL.offers(r.house); chk(offs.length === 3 && offs.every(x => x.price >= 3300 && x.price <= 3700), `${R.name}: offers ${offs.map(x => x.price)}`);
      const pick = offs.slice().sort((a, b) => R.offer === 'max' ? b.price - a.price : a.price - b.price)[0];
      sold = SL.take(r.house, pick.buyer); chk(sold && !G.owned(r.house), `${R.name}: the sale didn't go through`);
      chk(S().cash >= OP.stillNeed() || R.broke, `${R.name}: after selling, ${M(S().cash)} isn't enough for the two (${M(OP.stillNeed())})`);
      if (R.broke) { S().cash = 120; next(1); covered = OP.O().covered.reduce((a, c) => a + c.amt, 0); chk(S().cash >= OP.stillNeed() && OP.O().covered.length === 1, `${R.name}: Grandma covered ${OP.O().covered.length} times, ${M(S().cash)} of ${M(OP.stillNeed())}`); }
    } else if (R.how === 'rent') {
      const li = NC.list(r.house, 'fair'); chk(li, `${R.name}: could not list it (canList ${NC.canList(r.house)})`); const d0 = S().day; picked = null;
      // apply anyone who comes; collect the rent; buy each house once you can
      for (let i = 0; i < 90 && (!G.owned('elm_1') || !G.owned('elm_5')); i++) {
        next(1); const a = NC.appsFor(r.house)[0]; if (a && !G.tenantsIn(r.house).length) { const pk = NC.pick(a.id); if (picked == null && G.tenantsIn(r.house).length) picked = S().day; if (i === 3 && !picked) say(`  (rent: day ${S().day}, apps ${NC.appsFor(r.house).length}, pick ${JSON.stringify(pk)})`); }
        G.collectAll && G.collectAll();
        for (const id of R.order) if (!G.owned(id) && S().cash >= G.priceOf(id)) buy(id);
        chk(OP.O().covered.length <= 1, `${R.name}: Grandma covered ${OP.O().covered.length} times while you kept the house`);
      }
      rentDays = S().day - d0; chk(picked != null, `${R.name}: nobody ever moved in`);
      const cv = OP.O().covered[0]; chk(cv && OP.O().rentCover === cv.day && cv.day <= d0 + 1 && dayOf('open_cover_' + cv.day) != null, `${R.name}: Grandma didn't cover Roni's the morning after you listed it (${JSON.stringify(OP.O().covered)})`); covered = cv ? cv.amt : 0;
      chk(G.owned('elm_1'), `${R.name}: Roni's never bought`);
    } else { const d0 = S().day; next(14); chk(S().day === d0 + 14 && G.owned(r.house), `${R.name}: the days didn't go by`); }
    const own = {};
    if (R.how === 'sell') for (let i = 0; i < R.order.length; i++) {
      if (i && R.gap) next(R.gap);
      const id = R.order[i], b = buy(id); chk(b.ok, `${R.name}: could not buy ${id} for ${b.p} with ${S().cash}`); own[id] = S().day;
      const first = id === 'elm_1' ? 'roni_shower_1' : 'dot_intro'; chk(dayOf(first) === S().day, `${R.name}: ${first} came on day ${dayOf(first)}, bought day ${S().day}`);
    }
    if (R.how === 'sell') {
      chk(OP.O().step === 'done', `${R.name}: the opening didn't finish`);
      for (const id of r.then) if (!SL.soldTo(id)) chk(S().sale[id] != null, `${R.name}: ${id} not for sale after you own both`);
    }
    // on to Level 2: next day, collect the rent, nothing else
    let lv2 = null; for (let i = 0; i < 120 && (S().level || 1) < 2; i++) { next(1); G.collectAll && G.collectAll(); } lv2 = (S().level || 1) >= 2 ? S().day : null;
    chk(lv2 != null || R.how !== 'sell', `${R.name}: never reached Level 2 (day ${S().day}, ${S().xp} XP)`);
    say(`${n}. ${R.name}: start ${M(cash0)}, paid Chet ${M(res.paid)} (${M(afterChet)} left)${sold ? ', sold for ' + M(sold.price) : ''}${covered ? ', Grandma covered ' + M(covered) : ''}${rentDays != null ? ', ' + (G.owned('elm_1') && G.owned('elm_5') ? 'both bought from rent after ' + rentDays + ' days' : 'after ' + rentDays + ' days own ' + S().owned.join('+') + ' with ' + M(S().cash)) + ' (a tenant from day ' + picked + ')' : ''}; Level 2 on day ${lv2 == null ? '-' : lv2}; ${M(S().cash)} on day ${S().day}`);
  }
  // the old street name's own flag: buying 3 Dogwood lets Gerald's story come
  G.S.cash = 1e5; if (!G.owned('elm_3')) { G.S.sale.elm_3 = G.S.sale.elm_3 || 2400; G.buy('elm_3'); }
  chk(G.S.flags.OWN_3_ELM != null, 'buying 3 Dogwood did not set OWN_3_ELM (Gerald\'s texts wait for it)');
  // an old save never sees it
  const o2 = JSON.parse(JSON.stringify(G.S)); delete o2.honor.open; o2.savedAt = Date.now(); o2.day = 1; o2.xp = 0; o2.owned = G.D.game.start.owned.slice();
  G.loadGame(o2); chk(!OP.O(), 'a loaded save got the opening');
  chk(G.D.week1.days.some(d => d.day === 1 && d.events.some(e => e.id === 'roni_shower_1')), "a game without the opening lost Roni's day 1");
  say(`${n + 1}. a loaded save: no opening, and the week-1 story is back on its own days`);
}

// ---------------------------------------------------------------- a normal player, through the opening and on: which day each level comes
// (collects rent, answers texts, fixes with Bob when there's money, rents out what's empty and takes the next day's best applicant,
// buys the cheapest house for sale with $250 to spare, chats with everybody, odd jobs with what energy is left). &way=sell|rent &runs=N
async function levels(ui, params, chk, say) {
  const OP = await import('./opening.js'), SQ = await import('./squat.js'), SL = await import('./sell.js'), FX = await import('./fixup.js'), NC = await import('../newcomers.js'), JB = await import('../jobs.js');
  await OP.load(); for (let i = 0; i < 60 && !(SQ.ready() && SL.on()); i++) await wait(100);
  const S = () => G.S, r = FX.rules().honor.open, runs = +(params.get('runs') || 3), days = +(params.get('days') || 50);
  if (params.get('nobonus')) { for (const k in (LV.FIRST_XP || {})) LV.FIRST_XP[k] = 0; r.chet_xp = 0.0001; FX.rules().honor.sell.first_xp = 0.0001; }
  const xpOf = {};
  const answer = () => { for (let g = 0; g < 30; g++) { const w = Object.keys(S().msgs.pending).find(x => G.pendingEvent(x)); if (!w) break; const e = G.pendingEvent(w); let best = 0, bs = -1e9; e.replies.forEach((rr, k) => { const f = rr.effects || {}; if ((f.cash || 0) < 0 && S().cash < -f.cash) return; const h = Object.values(f.hearts || {}).reduce((a, b) => a + b, 0); const sc = h + (f.cash || 0) / 40 + Math.random(); if (sc > bs) { bs = sc; best = k; } }); G.reply(w, best); } };
  const out = {};
  for (const way of (params.get('way') || 'sell,rent').split(',')) {
    const lv = { 2: [], 3: [], 4: [], 5: [] };
    for (let run = 0; run < runs; run++) {
      G.newGame(); const o = OP.O(); o.step = 'chet'; o.beat = 'map';
      const pay = SQ.offerSteps().find(v => v >= SQ.active().floor); OP.payChet(pay);
      if (way === 'sell') { SL.putUp(r.house); const best = SL.offers(r.house).sort((a, b) => b.price - a.price)[0]; SL.take(r.house, best.buyer); }
      else NC.list(r.house, 'fair');
      const got = {};
      for (let i = 0; i < days; i++) {
        G.passTime(60); G.deliver(true); G.collectAll(); answer();
        for (const p of S().problems.filter(p => G.owned(p.house) && !p.fixAt).slice()) if (S().cash >= G.problemCost(p, 'cheap') + 50) G.fix(p, 'cheap');
        const sale = Object.keys(S().sale).filter(id => !G.owned(id)).sort((a, b) => G.priceOf(a) - G.priceOf(b));
        for (const id of sale) if (S().cash >= G.priceOf(id) + (['elm_1', 'elm_5'].includes(id) ? 0 : 250)) { G.buy(id); G.deliver(true); }
        for (const id of S().owned) if (NC.isEmpty(id) && !(S().listed || {})[id]) NC.list(id, 'fair');
        for (const id of Object.keys(S().listed || {})) { const a = NC.appsFor(id).sort((x, y) => y.rent - x.rent)[0]; if (a && a.day < S().day) NC.pick(a.id); }
        if (params.get('chat') !== '0') for (const t of Object.keys(S().tenants)) if (S().tenants[t].house && G.owned(S().tenants[t].house) && G.canChat(t) && S().energy > 1) { const c = G.doChat(t); if (c && c.ok && c.chat) { const rr = c.chat.replies.slice().sort((a, b) => (b.pts || 0) - (a.pts || 0))[0]; G.chatGain(t, (rr && rr.pts) || 0); } }
        if (params.get('jobs') !== '0') for (const j of JB.today()) { if (j.state || S().energy < (j.energy || 1)) continue; const st = JB.start(j.id); if (!st.ok) continue; JB.finish(j.id, 0); }
        G.collectAll(); answer();
        for (const n of [2, 3, 4, 5]) if (got[n] == null && (S().level || 1) >= n) got[n] = S().day;
        G.nextDay();
      }
      for (const n of [2, 3, 4, 5]) lv[n].push(got[n] == null ? '-' : got[n]);
      if (run === 0) xpOf[way] = JSON.stringify(S().xpLog || {});
      if (way === 'rent') chk(OP.O().covered.length <= 1 && (OP.O().covered[0] ? OP.O().rentCover != null : true), `rent: Grandma covered ${OP.O().covered.length} times`);
    }
    out[way] = lv;
    say(`  (${way}, first run, where the XP came from by day ${days}: ${xpOf[way]})`);
    say(`${way}: Level 2 on days ${lv[2].join(', ')} · Level 3 ${lv[3].join(', ')} · Level 4 ${lv[4].join(', ')} · Level 5 ${lv[5].join(', ')}`);
  }
  // never pays Chet and spends the money: can odd jobs earn his price?
  G.newGame(); { const o = OP.O(); o.step = 'chet'; o.beat = 'map'; } S().cash = 0; const fl = SQ.active().floor; let d = null;
  for (let i = 0; i < 40; i++) { for (const j of JB.today()) { if (j.state || S().energy < (j.energy || 1)) continue; const st = JB.start(j.id); if (st.ok) { const k = j.replies.map((x, q) => [(x.odds ?? 1) * ((x.win || {}).cash || 0), q]).sort((a, b) => b[0] - a[0])[0][1]; JB.finish(j.id, k); } } if (S().cash >= fl) { d = S().day; break; } G.nextDay(); G.deliver(true); }
  const nudges = Object.keys(S().msgs.done).filter(k => k.startsWith('open_nudge_')).length;
  chk(d != null, `odd jobs never earned Chet's ${fl} (${G.fmtMoney(S().cash)} by day ${S().day})`); chk(nudges >= 2, `Grandma nudged ${nudges} times`);
  say(`broke with Chet still in: odd jobs earn his ${G.fmtMoney(fl)} by day ${d}; Grandma nudged ${nudges} times`);
}
