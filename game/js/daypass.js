// Next day: the rest of the day goes by fast (Kip, 2026-12-22; Kelly's idea). Whatever you're looking at (the map, a house,
// your home) stays on screen, soft and a little dimmer, with Z's drifting up; the light goes gold, then sunset, then night,
// windows come on one house at a time, and everybody runs through their evening at speed: walks home, goes in, goes to bed.
// Then the tally over the night view; dawn comes up behind the paper; when it closes it's a fresh morning.
// ONLY FOR SHOW: while it runs nothing is saved, no time passes, no text arrives (game.js SHOW), and afterwards the save is put
// back exactly as it was before G.nextDay() works the night out as always. Skipped, reduced, a locked phone or a closed page
// halfway: the same day, the same numbers.
import * as G from './game.js';
import { S, D } from './game.js';
import * as uk from './uikit.js';
import * as SND from './sounds.js';

let lastUi = null, watcher = null;
export const DP = { on: false, log: null, ms: { draw: 0, frames: 0 } };
const END = 24.6;                       // late night: most windows dark
const SCALE = 0.6;                      // the soft look: drawn at 0.6 of a screen pixel, scaled up smooth (cheaper than a blur)
const STEP = 3.4;                       // the most anybody moves in one frame while you can see them (world pixels)
const BATH = /^(shower|bath|tub|toilet)/;
const frac = x => x - Math.floor(x);
const now = () => performance.now();
// headless test runs get no animation frames under virtual time, so those tick with timers (as main.js does)
const TICK_T = /[?&]test=/.test(location.search);
const nextFrame = f => (TICK_T ? setTimeout(() => f(now()), 16) : requestAnimationFrame(f));

// ---------------------------------------------------------------- the clock, for show: hour h as the light and the routines see it
function setHour(h) {
  if (h < 21.95) { S.energy = Math.max(0.001, S.maxEnergy * (1 - (h - 7) / 15)); S.clock = h; }
  else { S.energy = 0; S.clock = Math.min(27.9, h); }
}
// the save as it was: put back every part that changed while the show ran
function snapshot() { const o = {}; for (const k in S) o[k] = JSON.stringify(S[k]); return o; }
function putBack(snap) {
  for (const k of Object.keys(S)) if (!(k in snap)) delete S[k];
  for (const k in snap) if (JSON.stringify(S[k]) !== snap[k]) S[k] = snap[k] === undefined ? undefined : JSON.parse(snap[k]);
}

// ---------------------------------------------------------------- the look: soft, dim, buttons away, Z's
const CSS = `
body.dp-on #bottombar { transform: translateY(110%); opacity: 0; transition: transform .35s ease-in, opacity .35s; pointer-events: none; }
body.dp-on.dp-mapfull #bottombar { display: none; }
body.dp-on #btnNextDay { transform: translateY(-140%); opacity: 0; transition: transform .3s ease-in, opacity .3s; pointer-events: none; }
#bottombar, #btnNextDay { transition: transform .35s ease-out, opacity .35s; }
#mapHud, #tingle, #tingleLab, #rentTray, #zoomBtns, #btnWait, #btnHome, #housePrev, #houseNext, #houseZoom, #houseHint, #housePanel { transition: opacity .35s; }
body.dp-on #mapHud, body.dp-on #tingle, body.dp-on #tingleLab, body.dp-on #rentTray, body.dp-on #zoomBtns, body.dp-on #btnWait, body.dp-on #btnHome,
body.dp-on #housePrev, body.dp-on #houseNext, body.dp-on #houseZoom, body.dp-on #houseHint, body.dp-on #housePanel { opacity: 0; pointer-events: none; }
body.dp-on #app, body.dp-on #housewrap { background: var(--dpfill, #22285a); }
body.dp-on #houseTop { border-bottom-color: transparent; background: var(--dpfill, #22285a); }
canvas.dp-soft { image-rendering: auto !important; }
#dpLayer { position: absolute; left: 0; right: 0; bottom: 0; z-index: 40; pointer-events: auto; overflow: hidden; }
#dpLayer .dim { position: absolute; inset: 0; background: rgba(10, 12, 32, .16); animation: dpIn .4s both; }
#dpLayer .zs { position: absolute; left: 50%; bottom: 17%; width: 0; height: 0; }
#dpLayer .clock { position: absolute; left: -32px; top: -32px; width: 64px; height: 64px; image-rendering: pixelated; filter: drop-shadow(0 3px 0 rgba(20,16,50,.55)); animation: dpIn .3s both; }
#dpLayer .z { position: absolute; left: -14px; top: -60px; font: 400 var(--zs, 48px)/1 var(--font, monospace); color: #fff; opacity: 0;
  text-shadow: 3px 0 0 #1b1640, -3px 0 0 #1b1640, 0 3px 0 #1b1640, 0 -3px 0 #1b1640, 3px 3px 0 #1b1640, -3px 3px 0 #1b1640, 3px -3px 0 #1b1640, -3px -3px 0 #1b1640;
  animation: dpZ 2.6s linear infinite; }
#dpLayer.still .z { animation: dpIn .9s both; }
@keyframes dpZ {
  0% { transform: translate(0, 0) scale(.45); opacity: 0; }
  10% { opacity: 1; }
  25% { transform: translate(18px, -70px) scale(.7); }
  50% { transform: translate(-14px, -150px) scale(.95); }
  75% { transform: translate(16px, -230px) scale(1.2); opacity: 1; }
  100% { transform: translate(-6px, -310px) scale(1.45); opacity: 0; } }
@keyframes dpIn { from { opacity: 0; } to { opacity: 1; } }
#dpDawn { position: absolute; left: 0; right: 0; bottom: 0; z-index: 39; pointer-events: none; background: rgba(16, 22, 70, .56); transition: opacity 1s ease-out; }
#overlay.dp-night::before { background: rgba(8, 10, 28, .42) !important; }
#overlay.dp-dawn::before { background: rgba(18, 20, 46, .30) !important; }`;
function css() { if (!document.getElementById('dpCss')) { const s = document.createElement('style'); s.id = 'dpCss'; s.textContent = CSS; document.head.appendChild(s); } }
function topOf() { const t = document.getElementById('topbar') || document.querySelector('header'); return t ? Math.round(t.getBoundingClientRect().bottom - document.getElementById('app').getBoundingClientRect().top) : 0; }
function layer(still) {
  const app = document.getElementById('app') || document.body, el = document.createElement('div');
  el.id = 'dpLayer'; el.style.top = topOf() + 'px'; if (still) el.classList.add('still');
  // the clock in the lower middle, its hands spinning, and the Z's drifting up from it, swaying and growing as they rise
  const zs = [0, 1, 2, 3, 4, 5].map(i => still
    ? `<span class="z" style="--zs:${34 + i * 8}px;transform:translate(${i % 2 ? 14 : -12}px,${-20 - i * 52}px);animation-delay:${i * .12}s">${i % 2 ? 'Z' : 'z'}</span>`
    : `<span class="z" style="--zs:${i % 3 === 2 ? 60 : 48}px;animation-delay:${-i * 2.6 / 6}s">${i % 2 ? 'Z' : 'z'}</span>`).join('');
  el.innerHTML = `<div class="dim"></div><div class="zs">${zs}<canvas class="clock" width="16" height="16"></canvas></div>`;
  app.appendChild(el); return el;
}
// a 16x16 pixel clock face, hands at hour h
function drawClock(cv, h) {
  if (!cv) return; const c = cv.getContext('2d'); c.clearRect(0, 0, 16, 16);
  const P = (x, y, col) => { c.fillStyle = col; c.fillRect(x, y, 1, 1); };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 7.6) P(x, y, d > 6.4 ? '#1b1640' : '#fff6e0'); }
  for (let k = 0; k < 12; k += 3) { const a = k / 12 * Math.PI * 2; P(Math.round(7.5 + Math.sin(a) * 5.2 - .5), Math.round(7.5 - Math.cos(a) * 5.2 - .5), '#c9a66b'); }
  const hand = (a, len, col) => { const x1 = 7.5 + Math.sin(a) * len, y1 = 7.5 - Math.cos(a) * len, n = Math.ceil(len * 2);
    for (let i = 0; i <= n; i++) P(Math.floor(7.5 + (x1 - 7.5) * i / n), Math.floor(7.5 + (y1 - 7.5) * i / n), col); };
  hand((h % 12) / 12 * Math.PI * 2, 3.6, '#1b1640'); hand((h % 1) * Math.PI * 2, 5.6, '#3a3478'); P(7, 7, '#e0524a');
}
function soften(v, on, view) {
  if (!v || !v.c) return;
  const small = () => { v.dpr = SCALE; const bw = Math.max(1, Math.round(v.W * SCALE)), bh = Math.max(1, Math.round(v.H * SCALE)); if (v.c.width !== bw || v.c.height !== bh) { v.c.width = bw; v.c.height = bh; } };
  if (on) {
    small(); v.c.classList.add('dp-soft');
    // the screen turned or the page resized mid-show: stay soft, and draw again at once (resizing a canvas clears it)
    const resize = Object.getPrototypeOf(v).resize;
    v.resize = function () {
      resize.call(this); small();
      // during the tally the night frame is kept (the game has already moved on to the morning underneath)
      if (view._dpNight) { const c = v.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(view._dpNight, 0, 0, v.c.width, v.c.height); return; }
      try { (view._dpFrozen || view.draw).call(view); } catch (e) {}
    };
  } else { delete v.resize; v.c.classList.remove('dp-soft'); v.resize(); }
}

// ---------------------------------------------------------------- the map: everybody out in the day walks home and goes in
const lotOf = id => D.map.lots.find(l => l.id === id);
function homeLot(w) {
  if (w.newcomer || S.tenants[w.who]) { const t = S.tenants[w.who]; if (t && t.house) return lotOf(t.house); }
  const sl = D.game.story_lots || {};
  if (sl[w.who]) return lotOf(sl[w.who]);
  return null;
}
function mapPlan(map) {
  const v = map.v, plans = [];
  for (const w of map.walkers) {
    if (w.night) continue;
    const l = homeLot(w), pts = [];
    if (l && l.door) {
      const near = Math.abs(w.x - l.door[0]) < 30 && Math.abs(w.y - l.door[1]) < 14;
      if (!near) { pts.push([l.street_point[0], w.y]); pts.push([l.street_point[0], l.street_point[1] - 1]); }
      pts.push([l.door[0], l.door[1] + 1]); pts.push([l.door[0], l.door[1] - 1]);
    } else {   // just passing through: on along the street, out of view
      const left = v.cx - v.W / 2 / v.z - 30, right = v.cx + v.W / 2 / v.z + 30;
      pts.push([w.dir < 0 ? left : right, w.y]);
    }
    plans.push({ w, pts, keep: { x: w.x, y: w.y, dir: w.dir, sp: w.sp, a: w.a, b: w.b }, done: false, out: !l });
  }
  return plans;
}
const onScreen = (v, x, y) => { const [sx, sy] = v.ws(x, y); return sx > -20 && sx < v.W + 20 && sy > -30 && sy < v.H + 30; };
function moveMap(map, plans, dt, tLeft) {
  const v = map.v;
  for (const P of plans) {
    if (P.done) continue;
    const w = P.w; let left = 0, px = w.x, py = w.y; for (const p of P.pts) { left += Math.hypot(p[0] - px, p[1] - py); px = p[0]; py = p[1]; }
    const want = Math.max(16, left / Math.max(0.15, tLeft)) * dt;
    let go = onScreen(v, w.x, w.y) ? Math.min(want, STEP) : left + 1;   // far away and out of view: they're simply home
    while (go > 1e-6 && P.pts.length) {
      const [tx, ty] = P.pts[0], d = Math.hypot(tx - w.x, ty - w.y);
      if (Math.abs(tx - w.x) > 0.01) w.dir = tx > w.x ? 1 : -1;
      if (d <= go) { w.x = tx; w.y = ty; go -= d; P.pts.shift(); } else { w.x += (tx - w.x) / d * go; w.y += (ty - w.y) / d * go; go = 0; }
    }
    w.sp = P.pts.length ? 6 : 0;
    if (!P.pts.length) { P.done = true; w._dpIn = true; }
  }
}

// ---------------------------------------------------------------- houses: the evening at speed, the rules kept
function speedHouse(H, on) {
  if (!H) return;
  if (on) {
    const upd = H.update, rs = H.routineSpot;
    H.update = function (dt) { for (let i = 0; i < DP.k; i++) { upd.call(this, dt); hurry(this); } };
    // nobody heads for the shower or the toilet on the way to bed while this runs
    H.routineSpot = function (id) { const u = rs.call(this, id); return BATH.test(String(u)) ? (G.hour() >= 21 ? 'bed' : 'couch') : u; };
  } else { delete H.update; delete H.routineSpot; }
}
// somebody settled somewhere their evening has moved on from: they get up a little sooner (never mid-shower)
function hurry(H) {
  for (const p of H.people || []) {
    if (p.me || p.hidden || p.state !== 'act' || p.wet) continue;
    const s = p.spot && H.spot(p.spot); if (!s || BATH.test(s.use)) continue;
    let want = null; try { want = H.routineSpot(p.id); } catch (e) {}
    if (want && want !== s.use && !(want === 'bed' && s.use === 'couch' && H.couchSleep && H.couchSleep(p))) p.timer = Math.min(p.timer, 0.25);
  }
}

// ---------------------------------------------------------------- the run
// ui.nextDay() calls this where the dark Z screen used to be. Resolves when it's full night (or skipped)
export async function pass(ui) {
  if (DP.off) { if (DP.beforeNight) DP.beforeNight(); return { skipped: false, dur: 0 }; }   // tests: the same Next day with no show
  css();
  const reduce = uk.still(), screen = ui.screen, map = ui.map, H = ui.house;
  const onMap = screen === 'map' || screen === 'estate', inHouse = screen === 'house' && H && H.lotId;
  const view = onMap ? map : inHouse ? H : null;
  // somebody in your hand is set down first, where they are
  if (inHouse && H.held) { const p = H.held; try { H.drop(p, p.hx, p.hy); } catch (e) {} }   // (Kip) set down where the shadow is
  const h0 = G.hour(), night0 = S.energy <= 0, end = night0 ? Math.min(27.9, Math.max(h0 + 1, END)) : END;
  // about 3.8 s from 8 am, 2.8 s from 2 pm, 1.2 s at night
  let dur = (night0 ? 1.2 : Math.max(1.8, 1.03 + (END - h0) / 6)) * (DP.scale || 1);
  if (reduce) dur = Math.max(dur, 2.4);   // reduced motion: a slow fade to night
  const snap = snapshot(), st = { e: S.energy, c: S.clock };
  DP.on = true; G.SHOW.on = true; DP.k = reduce ? 1 : 6;
  SND.only(['sleep', 'crickets_loop']); SND.clearScenes();
  uk.sfx('sleep'); uk.buzz(20);
  const quiet = G.seasonNow() === 'winter' || /rain|snow/.test(G.weatherToday());
  if (!quiet) setTimeout(() => { if (DP.on) SND.scene('daypass', { crickets_loop: 0.45 }); }, 700);
  lastUi = ui;
  document.body.classList.add('dp-on'); if (onMap) document.body.classList.add('dp-mapfull');
  const el = layer(reduce), clock = el.querySelector('.clock'); drawClock(clock, h0);
  if (view && !reduce && !DP.noSoft) soften(view.v, true, view);
  if (onMap) { try { map.resize(); } catch (e) {} }   // the map fills the strip where the bar was
  const fill = () => { const c = view && view.v.c; if (!c) return; try { const d = c.getContext('2d').getImageData(1, c.height - 2, 1, 1).data; document.getElementById('app').style.setProperty('--dpfill', `rgb(${d[0]},${d[1]},${d[2]})`); } catch (e) {} };
  // the map: who walks home, one window after another, no street talk, the blue car driving on (not round again)
  const plans = onMap && !reduce ? mapPlan(map) : [];
  DP.plans = plans;
  if (onMap) {
    map.chatter = () => {};
    const upd = map.update, win = map.windows, drw = map.draw;
    map.update = function (dt) {
      for (const P of plans) { P.w._spDP = P.w.sp; P.w.sp = 0; }
      // the car that's gone at night drives on to the end of the street and stays there (no going round again)
      const off = this.cars.filter(c => c.sp > 0 && c.col !== '#f2c14e');
      for (let i = 0; i < (reduce ? 1 : 4); i++) {
        const was = off.map(c => c.x);
        upd.call(this, dt);
        off.forEach((c, j) => { if (c._dpOff || c.x < was[j]) { c._dpOff = true; c.x = c.max + 30; } });
      }
      for (const P of plans) P.w.sp = P.w._spDP;
    };
    map.windows = function (ctx, night) {
      const all = D.map.lots, h = G.hour();
      D.map.lots = all.filter(l => h >= 17.4 + frac(l.id.length * 0.731 + l.id.charCodeAt(l.id.length - 1) * 0.137) * 4.3);
      try { win.call(this, ctx, night); } finally { D.map.lots = all; }
    };
    map.draw = function () {
      const keep = this.walkers; this.walkers = keep.filter(w => !w._dpIn);
      // street signs and price pins (drawn after the world) dim with the evening
      const v = this.v, h = G.hour(), dimA = 1 - 0.5 * Math.max(0, Math.min(1, (h - 17) / 5)); let n = 0;
      v.screen = function () { Object.getPrototypeOf(v).screen.call(v); if (n++ > 0) v.ctx.globalAlpha = dimA; };
      const t0 = now(); try { drw.call(this); } finally { this.walkers = keep; delete v.screen; v.ctx.globalAlpha = 1; } DP.ms.draw += now() - t0; DP.ms.frames++;
    };
  }
  if (inHouse) { speedHouse(H, true); const drw = H.draw; H.draw = function () { const t0 = now(); drw.call(this); DP.ms.draw += now() - t0; DP.ms.frames++; }; }
  // run the clock
  const tEnd = dur * (reduce ? 1 : 0.8), tFlip = night0 ? 0 : Math.max(dur * 0.5, tEnd * (21.9 - h0) / (end - h0));
  const hourAt = t => night0 ? h0 + (end - h0) * Math.min(1, t / tEnd) : t < tFlip ? h0 + (21.9 - h0) * t / tFlip : 21.95 + (end - 21.95) * Math.min(1, (t - tFlip) / Math.max(0.1, tEnd - tFlip));
  let skipped = false, t = 0, last = now(), held = 0, lastTop = 0;
  el.onpointerdown = () => { skipped = true; };
  if (ui) ui._skip = () => { skipped = true; };
  await new Promise(done => {
    const tick = tm => {
      const dt = Math.min(0.25, (tm - last) / 1000); last = tm;      // (real time, so the evening isn't longer on a slow phone)
      if (skipped || !DP.on) return done();
      if (DP.pauseAt != null && t >= DP.pauseAt) { window.__freeze = true; return; }
      // the map: the clock waits at sunset (a second at most) for anybody still walking home in view
      // the hour: to sunset by tFlip (at least half the time, so people out walking get home), then night, then a moment to settle
      const u = Math.min(1, t / dur), want = hourAt(t);
      const walking = plans.some(P => !P.done);
      if (!night0 && want >= 21.95 && walking && held < 0.5) held += dt; else t += dt;
      const h = !night0 && walking && want >= 21.95 ? 21.9 : want;
      setHour(h);
      if (onMap) moveMap(map, plans, dt, Math.max(0.1, tFlip - t));
      drawClock(clock, h);
      if (tm - lastTop > 90) { lastTop = tm; fill(); try { ui.renderTop(); document.getElementById('energyText').textContent = Math.max(0, st.e) + '/' + S.maxEnergy; } catch (e) {} }
      if (DP.log) DP.log(h, t);
      if ((u >= 1 && !walking) || t + held > dur + 2.5) return done();
      nextFrame(tick);
    };
    nextFrame(tick);
  });
  if (DP.pauseAt != null) await new Promise(() => {});   // pictures only: held at a moment, never finishes
  // full night, the same whether it ran out or was skipped: everybody home on the map, the last frame kept for the tally
  DP.late = plans.filter(P => !P.done).map(P => `${P.w.who} at ${P.w.x.toFixed(0)},${P.w.y.toFixed(0)} -> ${JSON.stringify(P.pts)}`);
  setHour(end);
  for (const P of plans) { if (!P.done) { const p = P.pts[P.pts.length - 1]; if (p) { P.w.x = p[0]; P.w.y = p[1]; } P.done = true; P.w._dpIn = true; } P.w.sp = 0; }
  drawClock(clock, end);
  if (view) { try { (view.drawNow || view.draw).call(view); } catch (e) {} fill(); }
  if (view) { view._dpFrozen = view.draw; view.draw = () => {}; try { const k = document.createElement('canvas'); k.width = view.v.c.width; k.height = view.v.c.height; k.getContext('2d').drawImage(view.v.c, 0, 0); view._dpNight = k; } catch (e) {} }
  el.remove();
  speedHouse(inHouse ? H : null, false);
  if (onMap) { delete map.update; delete map.windows; delete map.chatter; }
  // the save exactly as it was, and the show is over
  putBack(snap); G.SHOW.on = false; DP.on = false;
  if (DP.beforeNight) DP.beforeNight();   // tests: the same dice for nextDay() with and without the show
  DP.pending = { ui, view, plans, inHouse, lot: inHouse ? H.lotId : null, home: inHouse && H.home, map: onMap ? map : null, reduce };
  return { skipped, dur };
}
// after G.nextDay(): the tally sits over the night frame
export function nightTally() {
  const ov = document.getElementById('overlay'); if (!ov) return;
  if (DP.pending) ov.classList.add('dp-night');
  // however the tally or the paper gets closed (Start the day, or anything else that shuts the overlay), the morning comes back
  if (watcher) watcher.disconnect();
  if (window.MutationObserver) { watcher = new MutationObserver(() => { if (ov.classList.contains('hidden')) morning(); }); watcher.observe(ov, { attributes: true, attributeFilter: ['class'] }); }
}
// the paper comes out: dawn comes up behind it (about a second), with everybody already in their morning places
export function dawn() {
  const P = DP.pending; if (!P) return; DP.pending = null;
  SND.scene('daypass', null); SND.only(null);
  const ov = document.getElementById('overlay'); if (ov) { ov.classList.remove('dp-night'); ov.classList.add('dp-dawn'); }
  if (P.view) { delete P.view.draw; delete P.view._dpFrozen; delete P.view._dpNight; soften(P.view.v, false); }
  for (const Q of P.plans) { Object.assign(Q.w, Q.keep); Q.w._dpIn = false; }
  if (P.map) for (const c of P.map.cars) { c._dp = null; c._dpOff = false; }
  if (P.inHouse && !P.home && P.lot && P.ui.house.lotId === P.lot) { try { P.ui.house.open(P.lot); } catch (e) {} }
  const app = document.getElementById('app') || document.body, d = document.createElement('div');
  d.id = 'dpDawn'; d.style.top = topOf() + 'px'; app.appendChild(d);
  if (P.reduce) d.style.transitionDuration = '1.6s';
  requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '0'; }));
  setTimeout(() => d.remove(), 1700);
}
// the paper closes: a fresh morning, the buttons back
export function morning() {
  if (watcher) { watcher.disconnect(); watcher = null; }
  document.body.classList.remove('dp-on', 'dp-mapfull'); const app = document.getElementById('app'); if (app) app.style.removeProperty('--dpfill');
  if (lastUi) requestAnimationFrame(() => { try { lastUi.map.resize(); if (lastUi.screen === 'house') lastUi.house.resize(); } catch (e) {} });
  const ov = document.getElementById('overlay'); if (ov) ov.classList.remove('dp-night', 'dp-dawn');
  if (DP.pending) dawn();
  SND.only(null);
}
