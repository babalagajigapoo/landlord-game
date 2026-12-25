// ?test=daypass: Next day with the rest of the day going by fast (Kip, 2026-12-22). From the map, a rental and home, starting
// at morning, midday, evening and night: how long it takes, nobody moves more than a step in a frame while you can see them,
// nobody ends up in a wall, a tap skips it at any moment, and the save afterwards is the same as with no show at all.
// ?test=daypass&shot=map|house&hr=HOUR&at=SECONDS (&w=360): held at that moment, for a picture.
import * as G from './game.js';
import * as uk from './uikit.js';
import { DP } from './daypass.js';

export async function run(name, ui, map, house, params, logEl) {
  const S = () => G.S, bad = [], wait = ms => new Promise(r => setTimeout(r, ms));
  const say = s => { logEl.classList.remove('hidden'); logEl.textContent += s + '\n'; };
  const chk = (ok, what) => { say((ok ? '  ok ' : '  BAD ') + what); if (!ok) bad.push(what); };
  const until = async (f, ms = 15000) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (f()) return true; await wait(40); } return !!f(); };
  window.addEventListener('error', e => bad.push('error ' + e.message));
  const STEP = 3.4 + 0.6;
  // a game with something in it: three houses with tenants, the home
  S().cash = 99999; for (const id of ['elm_3', 'elm_5', 'elm_7']) { if (!G.owned(id)) { S().sale[id] = S().sale[id] || 1500; G.buy(id); } }
  const rental = S().owned.find(id => G.tenantsIn(id).length >= 1) || 'elm_1';
  const base = JSON.stringify(S());
  const hourSet = h => { if (h < 22) { S().energy = Math.max(1, Math.round(S().maxEnergy * (1 - (h - 7) / 15))); S().clock = h; } else { S().energy = 0; S().clock = h; } };
  let seed = 1; const dice = n => { seed = n; Math.random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; };
  const realRandom = Math.random;
  const clean = s => { const o = JSON.parse(s); delete o.savedAt; return JSON.stringify(o); };
  const goTo = async where => {
    if (where === 'map') { ui.setScreen('map'); await wait(300); }
    else if (where === 'house') { ui.openHouse(rental); await wait(900); }
    else { S().me = S().me && S().me.made ? S().me : { look: (await import('./me.js')).defaultLook(), made: true }; ui.enterHome({ spark: false }); await wait(1500); }
  };
  const closeOut = async () => { await until(() => document.getElementById('sumGo'), 20000); document.getElementById('sumGo').click(); await wait(300); await until(() => document.getElementById('paperGo'), 5000); const g = document.getElementById('paperGo'); if (g) g.click(); await wait(400); };

  // pictures: held at a moment
  const shot = params.get('shot');
  if (shot) {
    G.loadGame(JSON.parse(base)); ui.setScreen('map'); ui.refresh(); const h0 = +(params.get('hr') || 9); hourSet(h0); dice(777); await goTo(shot); hourSet(h0);
    if (shot === 'map') { map.v.z = 2.4; map.v.cx = +(params.get('cx') || 360); map.v.cy = +(params.get('cy') || 260); map.v.clamp(); }
    { const c = map.v.c, w = document.getElementById('mapwrap'); say(`before: v ${map.v.W}x${map.v.H} canvas css ${c.clientWidth}x${c.clientHeight} wrap ${w && w.clientWidth}x${w && w.clientHeight} app ${document.getElementById('app').clientHeight} cls ${document.getElementById('app').className}`); }
    DP.noSoft = params.get('soft') === '0';
    DP.pauseAt = +(params.get('at') || 1); ui.nextDay(); await wait(4000);
    const c = (shot === 'map' ? map : house).v.c, ov = document.getElementById('overlay'), top = [...document.elementsFromPoint(195, 400)].slice(0, 4).map(e => e.id || e.className || e.tagName);
    say(`at ${G.hour().toFixed(2)} screen ${ui.screen} canvas ${c.width}x${c.height} css ${c.clientWidth}x${c.clientHeight} overlay "${ov.className}" ${ov.innerHTML.length} | top: ${top.join(' > ')}`);
    if (params.get('dbg')) { const V = shot === 'map' ? map : house; try { (V._dpFrozen || Object.getPrototypeOf(V).draw).call(V); const cx = V.v.c.getContext('2d'), d = cx.getImageData(0, 0, V.v.c.width, V.v.c.height).data, cols = new Set(); for (let i = 0; i < d.length; i += 4 * 37) cols.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); const tf = cx.getTransform(); say('draw ok, colours ' + cols.size + ' transform ' + [tf.a, tf.e, tf.f].map(x => x.toFixed(2)).join(',') + ' z ' + V.v.z + ' dpr ' + V.v.dpr + ' ctx same ' + (cx === V.v.ctx)); } catch (e) { say('draw error: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' < ')); } }
    if (!params.get('dbg')) logEl.classList.add('hidden'); return;
  }

  // ?test=daypass&speed=1, run in real time (domreal.ps1): what a frame costs to draw, normal vs. while the day goes by
  if (params.get('speed')) {
    const ping = t => { try { fetch('/__kipresult?' + encodeURIComponent(t)); } catch (e) {} }; ping('started');
    const cost = async (where, h) => {
      G.loadGame(JSON.parse(base)); ui.setScreen('map'); ui.refresh(); hourSet(h); await goTo(where); hourSet(h);
      const view = where === 'map' ? map : house; if (where === 'map') { map.v.z = 2.4; map.v.clamp(); }
      // normal play first: the same frames, the same loop, two seconds of it
      // normal play at the hour it starts and at night (the show spends about half its time in the evening and night)
      const orig = view.draw; let nd = 0, nf = 0; view.draw = function () { const t = performance.now(); orig.call(this); nd += performance.now() - t; nf++; };
      await wait(1500); const day = nd / Math.max(1, nf); nd = 0; nf = 0; const ke = S().energy, kc = S().clock; hourSet(22.5); await wait(1500); const night = nd / Math.max(1, nf); nf = 2;
      delete view.draw; S().energy = ke; S().clock = kc; const normal = (day + night) / 2;
      DP.ms = { draw: 0, frames: 0 }; const p = ui.nextDay(); await p;
      const soft = DP.ms.draw / Math.max(1, DP.ms.frames); await closeOut();
      chk(soft <= normal * 1.15 + 0.1, `${where}: ${soft.toFixed(2)} ms a frame while it runs (${DP.ms.frames} frames), in normal play ${normal.toFixed(2)} ms (day ${day.toFixed(2)}, night ${night.toFixed(2)})`);
    };
    for (const w of ['map', 'house']) { await cost(w, 9); ping(logEl.textContent + ' (running)'); }
    say(bad.length ? `DAYPASS SPEED FAIL: ${bad.join(' | ')}` : 'DAYPASS SPEED PASS'); try { await fetch('/__kipresult?' + encodeURIComponent(logEl.textContent)); } catch (e) {} return;
  }
  // each run starts from the same save, at the same hour, in the same place; "off" is the same Next day with no show at all
  const one = async (where, h, skipAt, off) => {
    G.loadGame(JSON.parse(base)); ui.setScreen('map'); ui.refresh(); hourSet(h); dice(777); await goTo(where); hourSet(h); Math.random = realRandom;
    DP.off = !!off;
    if (where === 'map') { map.v.z = 2.4; map.v.cx = 360; map.v.cy = 260; map.v.clamp(); }
    const H = house, v = where === 'map' ? map.v : H.v, seen = new Map();
    let jumps = [], frames = 0, maxJ = 0, t0 = 0, t1 = 0, hops = 0;
    const vis = (x, y) => { const [sx, sy] = v.ws(x, y); return sx > 0 && sx < v.W && sy > 0 && sy < v.H; };
    DP.log = () => {
      frames++;
      const list = where === 'map' ? map.walkers.filter(w => !w._dpIn && !w.night && !w.temp).map(w => [w, w.x, w.y]) : H.people.filter(p => !p.hidden && p.state !== 'held' && p.state !== 'fall' && p.state !== 'spawn').map(p => [p, p.x, p.y]).concat((H.pets || []).filter(q => !['fall', 'land', 'jump', 'held'].includes(q.state)).map(q => [q, q.x, q.y]));
      for (const [o, x, y] of list) {
        const p = seen.get(o); seen.set(o, [x, y]);
        if (!p || !vis(x, y)) continue;
        if (o.kind && Math.abs(x - p[0]) < (o.perch && o.perch.up ? 10 : 6) && Math.abs(y - p[1]) < 40) { hops++; continue; }   // a cat hopping up onto the fridge or down again: straight up and down, as at any time
        const d = Math.hypot(x - p[0], y - p[1]); maxJ = Math.max(maxJ, d);
        if (d > STEP) jumps.push(`${o.who || o.id || o.kind} ${d.toFixed(1)} (${(x - p[0]).toFixed(1)},${(y - p[1]).toFixed(1)} ${o.state} ${o.act} ${o.perch ? o.perch.kind + (o.perch.up ? ' up' : '') : '-'})`);
      }
    };
    DP.beforeNight = () => { t1 = performance.now(); dice(4242); if (params.get('why')) window.__said = (who, k) => say('  . said after the show: ' + who + ' ' + k + ' ' + new Error().stack.split('\n').slice(2, 9).map(l => l.trim().replace(/http:\/\/[^/]+\/js\//, '')).join(' < ')); };
    let skipped = false;
    const pre = JSON.stringify(S());   // the save at the moment Next day is tapped
    t0 = performance.now(); const p = ui.nextDay();
    if (skipAt != null) { await wait(skipAt); const l = document.getElementById('dpLayer'); if (l) { l.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); skipped = true; } }
    await p; window.__said = null; if (DP.late && DP.late.length && !off && skipAt == null) say('  . still walking at the end: ' + DP.late.join(' | ')); Math.random = realRandom; DP.log = null; DP.beforeNight = null; DP.off = false;
    const save = clean(localStorage.getItem('slumlord2.save.v1') || JSON.stringify(S()));
    const now = clean(JSON.stringify(S()));
    // where everybody ended up: nobody in a wall (people at a bed, a couch or a counter stand on its spot)
    const walls = where === 'map' ? [] : H.people.filter(q => !q.hidden && q.state !== 'act' && H.grid && !H.grid.free(q.x, q.y)).map(q => q.id);
    await closeOut();
    // what the same save comes out as with no show at all: Next day straight from that moment, the same dice
    let ref = null;
    if (!off) { G.loadGame(JSON.parse(pre)); dice(4242); G.nextDay(); Math.random = realRandom; ref = clean(localStorage.getItem('slumlord2.save.v1')); }
    return { ref, secs: (t1 - t0) / 1000, frames, jumps, maxJ, walls, save, now, skipped };
  };

  // how fast the normal map draws, to compare with the soft one
  ui.setScreen('map'); await wait(300); map.v.z = 2.4; map.v.clamp();
  let tn = performance.now(); for (let i = 0; i < 40; i++) map.draw(); const normalMs = (performance.now() - tn) / 40;
  DP.ms = { draw: 0, frames: 0 };

  const HOURS = { morning: 8, midday: 13, evening: 19, night: 23 }, WANT = { morning: [3.5, 4.8], midday: [2.7, 3.9], evening: [1.7, 2.9], night: [1.0, 1.6] };
  for (const where of ['map', 'house', 'home']) {
    for (const [when, h] of Object.entries(HOURS)) {
      const r = await one(where, h), ref = r.ref;
      const [lo, hi] = WANT[when];
      chk(r.secs >= lo && r.secs <= hi, `${where}, ${when}: ${r.secs.toFixed(1)} s (${r.frames} frames)`);
      chk(!r.jumps.length, `${where}, ${when}: nobody jumps (biggest step in a frame ${r.maxJ.toFixed(1)} px)${r.jumps.length ? ': ' + r.jumps.slice(0, 4).join(', ') : ''}`);
      if (where !== 'map') chk(!r.walls.length, `${where}, ${when}: nobody in a wall${r.walls.length ? ': ' + r.walls.join(', ') : ''}`);
      const a = JSON.parse(r.save), b = JSON.parse(ref), dk = Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
      chk(r.save === ref, `${where}, ${when}: the save afterwards is the same as with no show${dk.length ? ': differs in ' + dk.map(k => k + ' ' + String(JSON.stringify(a[k])).slice(0, 160) + ' / ' + String(JSON.stringify(b[k])).slice(0, 160)).join(' ; ') : ''}`);
    }
  }
  // a tap skips it, at any moment
  for (const [where, ms] of [['map', 150], ['house', 900], ['map', 2200], ['home', 1600]]) {
    const r = await one(where, 8, ms), ref = r.ref;
    chk(r.skipped && r.secs < ms / 1000 + 0.6 && r.save === ref, `skipped from the ${where} at ${(ms / 1000).toFixed(1)} s: tally at ${r.secs.toFixed(1)} s, the save the same`);
  }
  // reduced motion: no fast movement, a slow fade
  uk.setPrefs({ motion: false }); { const r = await one('house', 13), ref = r.ref; chk(r.save === ref && r.maxJ < 1.5, `reduced motion: ${r.secs.toFixed(1)} s, slow (biggest step ${r.maxJ.toFixed(1)} px), the save the same`); } ui.applyPrefs();
  // going to bed at home: you walk to your bed first, then it runs
  { G.loadGame(JSON.parse(base)); hourSet(21); await goTo('home'); let slept = false; house.goSleep(() => { slept = house.me && house.me.spot && house.spot(house.me.spot) && house.spot(house.me.spot).use === 'bed'; ui.nextDay(); });
    await until(() => document.getElementById('sumGo'), 20000); chk(slept, 'at home: in bed first, then the day goes'); await closeOut(); }
  // holding somebody when it starts: set down first
  { G.loadGame(JSON.parse(base)); hourSet(13); await goTo('house'); const p = house.people.find(q => !q.hidden && !house.prot(q.id) && !house.minor(q.id));
    if (p) { house.lift(p, p.x, p.y - 20); const was = house.held === p; const pr = ui.nextDay(); await wait(300); chk(was && house.held !== p && p.state !== 'held', `holding ${p.id}: set down before the night`); await pr; await closeOut(); } }
  // the tally shut some other way than Start the day (a test, or anything that closes the overlay): the morning still comes back
  { G.loadGame(JSON.parse(base)); hourSet(23); await goTo('home'); const pr = ui.nextDay(); await pr; await wait(200);
    const ov = document.getElementById('overlay'); ov.classList.add('hidden'); ov.innerHTML = ''; await wait(300);
    const hp = document.getElementById('housePanel');
    chk(!document.body.classList.contains('dp-on') && getComputedStyle(hp).pointerEvents !== 'none' && house.v.dpr >= 1, 'the tally closed by force: buttons, the card and the sharp view all back'); }
  // the soft look costs no more than the normal map
  // drawing speed: measured in real time by ?test=daypass&speed=1 (realrun.ps1); this run's clock stands still inside a frame
  chk(!document.body.classList.contains('dp-on') && !document.body.classList.contains('dp-mapfull') && !document.getElementById('dpLayer') && !G.SHOW.on && map.v.dpr >= 1, 'afterwards: everything back as it was (buttons, the screen, saving on)');
  say(bad.length ? `DAYPASS FAIL (${bad.length}): ${bad.slice(0, 8).join(' | ')}` : 'DAYPASS PASS');
}
