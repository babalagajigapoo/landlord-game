// Music: three versions of "Rent's Due". Starts only after the first tap. Never in test mode.
// One song at a time, whatever happens: iPhones ignore volume, so a fade there never gets to zero, and a slow song can start after its turn is over.
const TRACKS = { funk: 'assets/music/music-funk.mp3', jazz: 'assets/music/music-jazzhop.mp3', rag: 'assets/music/music-ragtime.mp3' };
const els = {};
let current = null, unlocked = false, muted = false, disabled = false, wanted = 'funk', bc = null;
const FADE = 700;
// the Music slider (js/mix.js), 0..1. Where a phone ignores an element's volume (iPhones), the song goes through a gain in the
// sound effects' audio context instead, once that exists (the first tap); 0 is off and goes through setMuted.
let level = 1, graph = null;
const lv = () => level;
function routed(e) { const c = typeof graph === 'function' ? graph() : graph; if (fades() || !c || e._g) return; try { const s = c.createMediaElementSource(e); e._g = c.createGain(); e._g.gain.value = level; s.connect(e._g); e._g.connect(c.destination); } catch (x) { e._g = null; } }
export function setLevel(v, ctx) {
  level = Math.max(0, Math.min(1, +v || 0)); if (ctx) graph = ctx;
  const e = current && els[current]; if (!e || e.paused) return;
  if (!e._g && level < 1) routed(e); if (e._g) e._g.gain.value = level; else if (fades()) fade(e, level);
}

export function init(opts) {
  disabled = !!opts.disabled; muted = !!opts.muted;
  if (disabled) return;
  try { bc = new BroadcastChannel('slumlord-music'); bc.onmessage = () => { for (const k in els) stop(els[k]); }; } catch (e) {}      // the game open twice: the one you touched last gets the music
  const unlock = () => { if (unlocked) return; unlocked = true; play(wanted); window.removeEventListener('pointerdown', unlock, true); };
  window.addEventListener('pointerdown', unlock, true);
  document.addEventListener('visibilitychange', () => { const e = current && els[current]; if (!e) return; if (document.hidden) hush(); else if (!muted) start(current); });
}
function el(k) {
  if (!els[k]) { const a = new Audio(TRACKS[k]); a.loop = true; a.volume = 0; a.preload = 'none'; els[k] = a; }
  return els[k];
}
export function play(k) {
  wanted = k;
  if (disabled || !unlocked) return;
  if (current === k && !muted) { if (el(k).paused) start(k); return; }
  current = k;
  if (muted) return;
  start(k);
}
function stop(e) { clearInterval(e._f); clearTimeout(e._s); e._s = 0; e.pause(); }
function hush(not) { for (const k in els) if (k !== not) stop(els[k]); }
function start(k) {
  const e = el(k); clearTimeout(e._s); e._s = 0;
  for (const j in els) { const o = els[j]; if (j === k || o.paused || o._s) continue; if (!fades()) { stop(o); continue; } fade(o, 0); o._s = setTimeout(() => stop(o), FADE); }
  if (bc) try { bc.postMessage(1); } catch (x) {}
  const p = e.play(); if (p && p.then) p.then(() => { if (current !== k || muted || document.hidden) stop(e); }, () => {});
  routed(e); if (e._g) { e._g.gain.value = lv(); e.volume = 1; } else { fade(e, lv()); if (lv() < 1) for (const t of [0, 300, 1500]) setTimeout(() => { if (current === k && !e.paused) setLevel(level); }, t); }      // the songs are turned down in their files, so they are right on phones that ignore volume, too
}
let can = null;
function fades() { if (can === null) { const a = new Audio(); a.volume = 0.3; can = Math.abs(a.volume - 0.3) < 0.01; } return can; }
function fade(e, to) {
  clearInterval(e._f);
  e._f = setInterval(() => {
    const d = to - e.volume;
    if (Math.abs(d) < 0.1) { e.volume = to; clearInterval(e._f); return; }
    e.volume = Math.max(0, Math.min(1, e.volume + Math.sign(d) * 0.1));
  }, 50);
}
export function setMuted(m) {
  muted = m;
  if (disabled) return;
  if (m) hush();
  else if (unlocked) { const k = current || wanted; current = null; play(k); }
}
// where the map's song (Rent's Due, funk) is, in seconds, or nothing when it isn't playing. It's 106 beats a minute, and the first beat is right at the start: the dance club dances to it
export function at() { const e = current === 'funk' && els.funk; return e && !muted && !e.paused && level > 0 ? e.currentTime : null; }
export function isMuted() { return muted; }
