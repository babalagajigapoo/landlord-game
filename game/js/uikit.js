// The pixel UI kit: motion, little sounds, phone buzz, gestures and reusable pieces.
// Nothing here knows about the game, so the decorating tray and the character creator can use it too.
//
//   prefs            what the player turned on/off (motion, sounds, buzz) + the spark colour
//   sfx(name, o)     a sound effect by name (sounds.js: real recordings; tap, coin, wah, sold, thwack, tick, pop, text, sleep, level, flip, nope...)
//   buzz(ms)         a short phone buzz (Android)
//   enter(el, kind)  slide/bounce an element in ('up', 'down', 'left', 'right', 'pop', 'drop')
//   deal(root)       cards come in one by one
//   odometer(el, n)  money/number that rolls digit by digit (spin: true = slot machine)
//   flyTo(from, to)  coins (or anything) arc into a target
//   hold(el, ms, fn) hold-to-confirm with a filling pixel ring
//   swipe(el, o) / draggable(el, o) / pull(el, o)   finger gestures (a plain tap still clicks)
//   confetti(o)      pixel confetti in the spark colour
//   stamp(box, txt)  a rubber stamp slams down
//   shake(el, n)     shake something
//   html builders    icon(), toggle(), swatches(), tray(), stepper(), pickIn()
// Every animation is transform/opacity only, 150-300 ms, never blocks a tap, and is cut short by Reduce motion.

export const prefs = { motion: true, sounds: true, buzz: true, spark: '#ffce3c', test: false };
// the spark colours (Mabel's me.json spark palette): your streak home, your confetti, later your flags
export const SPARKS = ['#ffce3c', '#ff6eb4', '#50dcf0', '#96f05a', '#aa6eff', '#ff8c32', '#ff505a', '#ececff'];
export const SPARK_NAMES = ['Gold', 'Pink', 'Cyan', 'Lime', 'Violet', 'Orange', 'Red', 'Moon'];

export function setPrefs(p) {
  Object.assign(prefs, p);
  SND.setOn((prefs.sounds || SND.songsUp()) && !prefs.test, !prefs.sounds);   // Sound effects off: nothing plays, loops included, but a song in a house goes with Music (songs)
  document.body.classList.toggle('rm', !prefs.motion);
  document.documentElement.classList.toggle('still', !prefs.motion);   // decorate.css reads html.still
}
export const still = () => !prefs.motion;

// ---------------------------------------------------------------- freeze (for picture strips in tests)
export let frozen = false;
// Headless test runs get no animation frames, so new animations sit "pending". For picture strips we note when
// each animation was born (on the page clock) and, at the freeze, put it exactly that far along.
export function trackClock() {
  const tick = () => { if (frozen) return; const now = performance.now(); for (const a of document.getAnimations()) if (a._born == null) a._born = now; setTimeout(tick, 8); };
  tick();
}
export function freeze() {
  frozen = true;
  const now = performance.now();
  for (const a of document.getAnimations()) try { if (a._born != null) a.currentTime = Math.max(0, now - a._born); a.pause(); } catch (e) {}
  // stop every pending timer too, so nothing tidies itself away before the picture is taken
  const top = setTimeout(() => {}, 0);
  for (let i = 0; i <= top; i++) clearTimeout(i);
}
// wait for a moment in a sequence; shortened by Reduce motion; never resolves once frozen
export const pause = ms => new Promise(r => setTimeout(() => { if (!frozen) r(); }, still() ? Math.min(ms, 40) : ms));
export const wait = ms => new Promise(r => setTimeout(() => { if (!frozen) r(); }, ms));

// ---------------------------------------------------------------- sounds
// real recordings only: sounds.js plays them (table assets/sfx/sounds.json, which take: data/sound_picks.json). Kip 2026-12-22
import * as SND from './sounds.js';
export { SND };
function sfxUnlock() { if (prefs.test) return; SND.unlock(); }
export function sfx(name, o = {}) {
  if (window.__sfxlog) window.__sfxlog.push([name, performance.now(), o.vol == null ? 1 : o.vol, o.rate || 1]);   // test clips only
  if (!prefs.sounds || prefs.test || document.hidden) return;
  name = SND.swapped(name); if (!name) return;
  if (name === '__run') return levelRun(true);
  if (name === 'level') return SND.smallWin(o);                     // a small win: bells and three coins (the big level-up is levelUp's)
  if (name === 'sleep') { SND.play('light_switch', o); return void SND.play('sleep', { ...o, delay: (o.delay || 0) + 300 }); }
  if (name === 'legend') return void SND.play('doorbell', o);
  SND.play(name, o);
}
// a legend turns up: the doorbell, then a small cheer
export function sting() {
  sfx('legend');
  if (!prefs.sounds || prefs.test || document.hidden) return;
  SND.need(['cheer']); SND.play('cheer', { delay: 650, vol: 0.7 });
}
// the big level-up: the slot-machine run (just the bells with Reduce motion)
export function levelRun(big = true) {
  if (window.__sfxlog) window.__sfxlog.push(['levelRun', performance.now(), 1, 1]);
  if (!prefs.sounds || prefs.test || document.hidden) return;
  SND.levelRun(big, still());
}
export function buzz(pattern = 8) {
  if (!prefs.buzz || prefs.test || !navigator.vibrate) return;
  try { navigator.vibrate(pattern); } catch (e) {}
}

// every tap on a button: soft tick + tiny buzz + a springy release
const PRESSABLE = '.btn, .reply, .tab, .zbtn, .backbtn, .arrow, .tog, .sw, .tile, .stp button, [data-press]';
export function installPress() {
  window.addEventListener('pointerdown', () => sfxUnlock(), { capture: true, passive: true });
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest(PRESSABLE);
    if (!b || b.disabled) return;
    sfx('tap', { rate: 0.95 + Math.random() * 0.1 }); buzz(6);
  }, { passive: true });
  document.addEventListener('pointerup', e => {
    const b = e.target.closest && e.target.closest(PRESSABLE);
    if (!b || b.disabled || still()) return;
    b.classList.remove('spring'); void b.offsetWidth; b.classList.add('spring');
  }, { passive: true });
}

// ---------------------------------------------------------------- motion helpers
export function enter(el, kind = 'up') {
  if (!el) return el;
  el.classList.remove('in-up', 'in-down', 'in-left', 'in-right', 'in-pop', 'in-drop');
  if (still()) return el;
  void el.offsetWidth; el.classList.add('in-' + kind);
  return el;
}
export function deal(root, sel = ':scope > *') {
  if (!root || still()) return;
  let i = 0;
  for (const c of root.querySelectorAll(sel)) { c.style.setProperty('--i', Math.min(i++, 9)); c.classList.add('dealt'); }
}
export function bump(el, cls = 'bump') { if (!el || still()) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
export function shake(el, n = 4, ms = 320) {
  if (!el || still()) return;
  const k = []; for (let i = 0; i < 6; i++) k.push({ transform: `translate(${(i % 2 ? -1 : 1) * n * (1 - i / 6)}px, ${(i % 3 - 1) * n * 0.4}px)` });
  k.push({ transform: 'translate(0,0)' });
  el.animate(k, { duration: ms, easing: 'linear' });
}

// Number that rolls digit by digit. o.fmt formats it; o.spin makes each reel spin a few turns like a slot machine.
// o.onLand(i) is called as each reel lands (left to right when spinning).
export function odometer(el, value, o = {}) {
  const fmt = o.fmt || (n => Math.round(n).toLocaleString('en-US'));
  const txt = fmt(value);
  const old = el._odo;
  const lh = o.lh || parseFloat(getComputedStyle(el).lineHeight) || 24;
  const rebuild = !old || old.txt.length !== txt.length || o.spin;
  if (rebuild) {
    el.classList.add('odo'); el.innerHTML = '';
    el._odo = { txt, reels: [] };
    [...txt].forEach((ch, i) => {
      if (!/\d/.test(ch)) { const s = document.createElement('span'); s.textContent = ch; el.appendChild(s); el._odo.reels.push(null); return; }
      const reel = document.createElement('span'); reel.className = 'reel'; reel.style.height = lh + 'px';
      const strip = document.createElement('span'); strip.className = 'strip';
      const turns = o.spin ? 3 : 1;
      for (let t = 0; t < turns; t++) for (let d = 0; d < 10; d++) { const x = document.createElement('span'); x.textContent = d; x.style.height = lh + 'px'; x.style.lineHeight = lh + 'px'; strip.appendChild(x); }
      reel.appendChild(strip); el.appendChild(reel); el._odo.reels.push(strip);
      const from = old && !o.spin && old.txt[i] && /\d/.test(old.txt[i]) ? +old.txt[i] : (o.spin ? 0 : +ch);
      strip.style.transform = `translateY(${-from * lh}px)`;
    });
  }
  const reels = el._odo.reels, n = reels.length;
  [...txt].forEach((ch, i) => {
    const strip = reels[i]; if (!strip) return;
    const d = +ch;
    const target = o.spin ? (20 + d) : d;
    const delay = o.spin ? (o.delay || 0) + i * (o.stagger || 140) : (n - 1 - i) * 40;
    const dur = still() ? 1 : o.spin ? (o.dur || 650) + i * 60 : 260;
    strip.style.transition = `transform ${dur}ms cubic-bezier(.2,.9,.3,1.15) ${still() ? 0 : delay}ms`;
    void strip.offsetWidth; setTimeout(() => { strip.style.transform = `translateY(${-target * lh}px)`; }, 20);
    if (o.onLand) setTimeout(() => { if (!frozen) o.onLand(i); }, (still() ? 0 : delay) + dur);
  });
  el._odo.txt = txt;
}

// Things fly in an arc from a point (or element) to an element. o.html: what flies; o.n: how many.
export function flyTo(layer, from, toEl, o = {}) {
  const lr = layer.getBoundingClientRect();
  const fr = from.getBoundingClientRect ? from.getBoundingClientRect() : { left: from[0], top: from[1], width: 0, height: 0 };
  const tr = toEl.getBoundingClientRect();
  const sx = fr.left + fr.width / 2 - lr.left, sy = fr.top + fr.height / 2 - lr.top;
  const tx = tr.left + Math.min(tr.width / 2, 16) - lr.left, ty = tr.top + tr.height / 2 - lr.top;
  const n = o.n || 5, out = [];
  for (let i = 0; i < n; i++) {
    const a = document.createElement('div'); a.className = 'flyer';
    a.style.left = (sx - 8) + 'px'; a.style.top = (sy - 8) + 'px';
    const b = document.createElement('div'); b.className = 'flyin'; b.innerHTML = o.html || '<span class="is is-coin"></span>';
    a.appendChild(b); layer.appendChild(a); out.push(a);
    const dx = tx - sx + (Math.random() - .5) * 6, dy = ty - sy, spread = (i - (n - 1) / 2) * 14;
    const dur = still() ? 1 : (o.dur || 520) + i * 20, delay = still() ? 0 : i * (o.gap || 60);
    a.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${spread}px)`, offset: .25 }, { transform: `translateX(${dx}px)` }], { duration: dur, delay, easing: 'ease-in', fill: 'both' });
    const up = Math.min(-30, dy * 0.25) - 20;
    b.animate([{ transform: 'translateY(0) scale(1)', opacity: 1 }, { transform: `translateY(${up}px) scale(1.25)`, offset: .3 }, { transform: `translateY(${dy}px) scale(.7)`, opacity: .9 }], { duration: dur, delay, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' });
    setTimeout(() => { a.remove(); if (o.onEach) o.onEach(i); }, dur + delay);
  }
  const total = (still() ? 1 : (o.dur || 520) + (n - 1) * (20 + (o.gap || 60)));
  if (o.onDone) setTimeout(() => o.onDone(), total);
  return total;
}

// ---------------------------------------------------------------- gestures
// swipe: o.onMove(dx, dy), o.onEnd(dx, dy, vx, vy) -> return true if the swipe was used (then the click is eaten)
export function swipe(el, o = {}) {
  let st = null;
  const down = e => {
    if (o.ignore && e.target.closest(o.ignore)) return;
    st = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, moved: false, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0 };
  };
  const move = e => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.moved && Math.hypot(dx, dy) > (o.slop || 8)) {
      if (o.axis === 'x' && Math.abs(dy) > Math.abs(dx)) { st = null; return; }
      if (o.axis === 'y' && Math.abs(dx) > Math.abs(dy)) { st = null; return; }
      st.moved = true; try { el.setPointerCapture(e.pointerId); } catch (er) {}
    }
    const now = performance.now(), dt = Math.max(1, now - st.lt);
    st.vx = (e.clientX - st.lx) / dt; st.vy = (e.clientY - st.ly) / dt; st.lx = e.clientX; st.ly = e.clientY; st.lt = now;
    if (st.moved && o.onMove) o.onMove(dx, dy, e);
  };
  const up = e => {
    if (!st || e.pointerId !== st.id) return;
    const s = st; st = null;
    if (!s.moved) { if (o.onTap) o.onTap(e); return; }
    const used = o.onEnd ? o.onEnd(e.clientX - s.x, e.clientY - s.y, s.vx, s.vy, e) : false;
    if (used !== false) { const eat = ev => { ev.stopPropagation(); ev.preventDefault(); }; el.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', eat, { capture: true }), 50); }
  };
  const cancel = () => { if (st && st.moved && o.onEnd) o.onEnd(0, 0, 0, 0); st = null; };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel); };
}
// draggable: the element follows the finger; o.onDrop(dx, dy, vx, vy, e) returns true if it was dropped somewhere
// (then o.onDrop handles it), otherwise it springs back. o.onTap for a plain tap. Good for envelopes and furniture.
export function draggable(el, o = {}) {
  return swipe(el, {
    axis: o.axis, slop: o.slop || 6, onTap: o.onTap,
    onMove: (dx, dy) => { el.classList.add('dragging'); el.style.transform = `translate(${o.axis === 'y' ? 0 : dx}px, ${o.axis === 'x' ? 0 : dy}px) rotate(${Math.max(-8, Math.min(8, dx / 12))}deg)`; if (o.onMove) o.onMove(dx, dy); },
    onEnd: (dx, dy, vx, vy, e) => {
      el.classList.remove('dragging');
      const ok = o.onDrop ? o.onDrop(dx, dy, vx, vy, e) : false;
      if (!ok) { const from = el.style.transform; el.style.transform = ''; if (!still()) el.animate([{ transform: from }, { transform: 'translate(0,0)' }], { duration: 220, easing: 'cubic-bezier(.3,1.6,.5,1)' }); }
      return true;
    }
  });
}
// pull: drag up (or down) from an edge; o.onPull(d) as it moves (d >= 0), o.onRelease(d, v) -> return true if it opened
export function pull(el, o = {}) {
  const dir = o.dir === 'down' ? 1 : -1;
  return swipe(el, {
    axis: 'y', slop: 10, onTap: o.onTap,
    onMove: (dx, dy) => { if (o.onPull) o.onPull(Math.max(0, dy * dir)); },
    onEnd: (dx, dy, vx, vy) => { const d = Math.max(0, dy * dir), v = vy * dir; if (o.onRelease) o.onRelease(d, v); return true; }
  });
}

// hold-to-confirm: a ring of pixel dots fills around o.ringAt (default: the element) while held for ms.
// A short tap calls o.onTap (e.g. a "hold to buy" wiggle). Returns a detach function.
export function hold(el, ms, onDone, o = {}) {
  let t = null, ticks = [], ring = null, start = 0;
  const DOTS = 12;
  const mkRing = () => {
    const host = o.ringAt || el;
    ring = document.createElement('span'); ring.className = 'hold-ring';
    for (let i = 0; i < DOTS; i++) { const d = document.createElement('i'); const a = i / DOTS * Math.PI * 2 - Math.PI / 2; d.style.left = (50 + Math.cos(a) * 42) + '%'; d.style.top = (50 + Math.sin(a) * 42) + '%'; d.style.animationDelay = (i * ms / DOTS) + 'ms'; ring.appendChild(d); }
    host.appendChild(ring);
  };
  const begin = e => {
    if (el.disabled) return;
    e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) {}
    start = performance.now(); el.classList.add('holding'); if (o.onStart) o.onStart(); el.style.setProperty('--hold', ms + 'ms');
    mkRing();
    for (let i = 1; i <= DOTS; i++) ticks.push(setTimeout(() => sfx('tick', { rate: 0.8 + i * 0.07, vol: .7 }), i * ms / DOTS));
    t = setTimeout(() => { t = null; finish(true); }, ms);
  };
  const finish = done => {
    for (const k of ticks) clearTimeout(k); ticks = [];
    if (t) { clearTimeout(t); t = null; }
    el.classList.remove('holding'); if (o.onStop) o.onStop(done);
    if (ring) { const r = ring; ring = null; if (done) { r.classList.add('full'); setTimeout(() => r.remove(), 300); } else r.remove(); }
    if (done) { buzz(25); onDone(); }
  };
  const end = () => {
    if (!start) return;
    const held = performance.now() - start; start = 0;
    if (t) { finish(false); if (held < 220 && o.onTap) o.onTap(); }
  };
  el.addEventListener('pointerdown', begin); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('pointerleave', end);
  el.addEventListener('click', e => e.preventDefault());
  return () => { el.removeEventListener('pointerdown', begin); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); el.removeEventListener('pointerleave', end); };
}

// ---------------------------------------------------------------- big moments
export function sparkPalette(hex = prefs.spark) {
  const c = hex.replace('#', ''); const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  const mix = (t, k) => '#' + [r, g, b].map(v => Math.round(v + (t - v) * k).toString(16).padStart(2, '0')).join('');
  return [hex, mix(255, .45), mix(0, .25), '#ffffff', mix(255, .75)];
}
// pixel confetti bursting from a point. o.colors (default: the spark colour), o.n, o.at [x, y] inside layer
export function confetti(layer, o = {}) {
  if (still()) return;
  const cols = o.colors || sparkPalette(o.color || prefs.spark);
  const r = layer.getBoundingClientRect();
  const [x0, y0] = o.at || [r.width / 2, r.height * 0.35];
  const n = o.n || 80;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'); p.className = 'confetto';
    const s = [6, 8, 10, 12][i % 4]; p.style.width = s + 'px'; p.style.height = (i % 3 ? s : s / 2) + 'px';
    p.style.background = cols[i % cols.length]; p.style.left = x0 + 'px'; p.style.top = y0 + 'px';
    layer.appendChild(p);
    const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 160;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v * 0.7 - 90, fall = 260 + Math.random() * 220, rot = (Math.random() - .5) * 900;
    const dur = 1500 + Math.random() * 900;
    p.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * .8}px, ${dy}px) rotate(${rot * .4}deg)`, opacity: 1, offset: .3 },
      { transform: `translate(${dx * .95}px, ${dy + fall * .7}px) rotate(${rot * .8}deg)`, opacity: 1, offset: .78 },
      { transform: `translate(${dx}px, ${dy + fall}px) rotate(${rot}deg)`, opacity: 0 }
    ], { duration: dur, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    setTimeout(() => p.remove(), dur + 50);
  }
}
// a rubber stamp slams down in the middle of box
export function stamp(box, text, cls = '') {
  const s = document.createElement('div'); s.className = 'stamp ' + cls; s.innerHTML = `<span>${text}</span>`;
  box.appendChild(s);
  if (!still()) {
    s.animate([
      { transform: 'translate(-50%,-50%) rotate(-24deg) scale(2.8)', opacity: 0 },
      { transform: 'translate(-50%,-50%) rotate(-12deg) scale(0.9)', opacity: 1, offset: .55 },
      { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1.06)', offset: .75 },
      { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1)', opacity: 1 }
    ], { duration: 300, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'both' });
    setTimeout(() => { shake(box, 6, 260); dust(box); }, 170);
  }
  return s;
}
function dust(box) {
  const r = box.getBoundingClientRect();
  for (let i = 0; i < 10; i++) {
    const d = document.createElement('i'); d.className = 'puff';
    d.style.left = (r.width / 2 + (i - 4.5) * 18) + 'px'; d.style.top = (r.height / 2 + 26) + 'px'; box.appendChild(d);
    d.animate([{ transform: 'translate(0,0) scale(1)', opacity: .9 }, { transform: `translate(${(i - 4.5) * 9}px, ${-10 - (i % 3) * 8}px) scale(.3)`, opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => d.remove(), 460);
  }
}

// ---------------------------------------------------------------- html builders (strings)
export const icon = (name, small) => `<span class="${small ? 'is is-' : 'ic ic-'}${name}"></span>`;
// pixel on/off switch: <button class="tog" id=..>
export const toggle = (id, on, label, sub) => `<div class="setrow"><div class="grow"><div>${label}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div><button class="tog ${on ? 'on' : ''}" id="${id}" role="switch" aria-checked="${!!on}"><i></i></button></div>`;
// colour swatches: data-sw="<colour>"
export const swatches = (id, colors, sel) => `<div class="swatches" id="${id}">${colors.map(c => `<button class="sw ${c === sel ? 'on' : ''}" data-sw="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('')}</div>`;
// item tray (decorating / wardrobe): items [{id, label, html, price, locked, on}] -> data-tile="<id>"
export const tray = (id, items) => `<div class="tray" id="${id}">${items.map(it => `<button class="tile ${it.on ? 'on' : ''} ${it.locked ? 'locked' : ''}" data-tile="${it.id}"><span class="tile-art">${it.html || ''}</span><span class="tile-name">${it.label}</span>${it.price != null ? `<span class="tile-price">${it.price}</span>` : ''}${it.locked ? '<span class="is is-lock tile-lock"></span>' : ''}</button>`).join('')}</div>`;
// ◀ value ▶ stepper: data-step="-1|1"
export const stepper = (id, label, value) => `<div class="stp" id="${id}"><span class="stp-l">${label}</span><button data-step="-1">&#9664;</button><span class="stp-v">${value}</span><button data-step="1">&#9654;</button></div>`;
// wire a picker: calls fn(value, button) when an element with [attr] inside root is tapped, marks it .on
export function pickIn(root, attr, fn) {
  if (!root) return;
  root.querySelectorAll(`[${attr}]`).forEach(b => b.addEventListener('click', () => {
    root.querySelectorAll(`[${attr}]`).forEach(x => x.classList.toggle('on', x === b));
    bump(b); fn(b.getAttribute(attr), b);
  }));
}
