// Sound settings (Kip, Kelly's ask 2026-12-23): five sliders on the You page. Everything, Music, Sound effects, Voices, and
// Outside and hums (rain, wind, birds, crickets, traffic, a siren far off, the fridge, the air conditioner, a diner's room noise).
// Kept in the game save as S.settings.vol, 0 to 100 each. A save from before keeps today's levels: 100, or 0 where its old
// Music / Voices / Sound effects switch was off. They work at once, no reload; 0 is off (nothing of that kind plays at all).
// The four players read them: audio.js (music), sounds.js (effects and the hums: the houses, the map, the businesses, the
// big moments), voice.js (the mumbling) and fix/frame.js (every fix-up game and shift: its songs, its outside and its own sounds, each under its own slider).
import { S } from './game.js';

export const KINDS = ['all', 'music', 'sfx', 'voices', 'amb'];
const subs = [];
// the hums and the outside: by the recording's name (sounds.json), with or without its take letter
export const AMB = /^(ac_loop|birds_loop|cicadas_loop|crickets_loop|diner_loop|fridge_hum|grill_loop|rain_loop|rain_roof_loop|traffic_loop|wind_loop|wiring_buzz|thunder|car_pass|siren|bark_far|bird_call|streetlight_buzz|icecream_engine|neon_buzz|fryer_bubble|murmur|clock_tick)(_[A-Z])?$/;
// a song somebody's playing (the radio, the slow one, the workout, the diner's jukebox) is music: no Music, no songs
const SONG = /^(radio_loop|slow_song_loop|workout_loop|jukebox)(_[A-Z])?$/;
export const isSong = (key, name) => SONG.test(key) || SONG.test(name);
export const isAmb = (key, name) => AMB.test(key || '') || AMB.test(name || '');

export function vols() {
  const st = (S && S.settings) || {};
  if (!st.vol) {
    const off = st.sfx === false;
    st.vol = { all: 100, music: st.music === false ? 0 : 100, sfx: off ? 0 : 100, voices: st.voices === false ? 0 : 100, amb: off ? 0 : 100 };
  }
  for (const k of KINDS) if (!(st.vol[k] >= 0)) st.vol[k] = 100;
  return st.vol;
}
// 0..1, Everything included
export const level = k => { const v = vols(); return (v.all / 100) * (k === 'all' ? 1 : v[k] / 100); };
globalThis.SlumMix = level;   // fix/frame.js reads it from here (its games are tested on their own, without the game)
export function set(k, n) {
  const v = vols(); v[k] = Math.max(0, Math.min(100, Math.round(+n || 0)));
  // the old switches follow, for the code that still asks them (a game's sound on or off, the voices on or off)
  const st = S.settings; st.music = level('music') > 0; st.voices = level('voices') > 0; st.sfx = level('sfx') > 0 || level('amb') > 0;
  for (const f of subs) try { f(k); } catch (e) { /* one listener failing never stops the rest */ }
}
// everything back where it started: the levels the game was made at
export const reset = () => { for (const k of KINDS) set(k, 100); };
export const onChange = f => { subs.push(f); };
export const apply = () => { vols(); for (const f of subs) try { f('all'); } catch (e) { /* as above */ } };   // after a load or a new game

// the sliders' look: a big thumb, a full-width track, the number beside it
export function style() {
  if (typeof document === 'undefined' || document.getElementById('mixStyle')) return;
  const s = document.createElement('style'); s.id = 'mixStyle';
  s.textContent = `.volrow{display:block;padding:6px 0}.volrow .vtop{display:flex;justify-content:space-between;align-items:baseline}.volrow .vnum{min-width:44px;text-align:right;font-variant-numeric:tabular-nums}
.volrow input[type=range]{-webkit-appearance:none;appearance:none;display:block;width:100%;height:44px;margin:2px 0 0;background:transparent;touch-action:pan-y}
.volrow input[type=range]::-webkit-slider-runnable-track{height:10px;border-radius:6px;background:linear-gradient(90deg,#3fae6a var(--p,100%),#c9c2b3 var(--p,100%));border:2px solid #2b2238}
.volrow input[type=range]::-moz-range-track{height:10px;border-radius:6px;background:#c9c2b3;border:2px solid #2b2238}
.volrow input[type=range]::-moz-range-progress{height:10px;border-radius:6px;background:#3fae6a}
.volrow input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:36px;height:36px;margin-top:-15px;border-radius:50%;background:#fff6e0;border:3px solid #2b2238;box-shadow:0 2px 0 #2b2238}
.volrow input[type=range]::-moz-range-thumb{width:32px;height:32px;border-radius:50%;background:#fff6e0;border:3px solid #2b2238}`;
  document.head.appendChild(s);
}
