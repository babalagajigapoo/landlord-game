// Sound effects: real recordings only (assets/sfx/, SOURCES.md there), Kip 2026-12-22.
// assets/sfx/sounds.json is the table (files, volume, loop); data/sound_picks.json says which recording plays for a name
// ("tap": "tap_A"), or "none" for silence. Nothing is fetched before the first tap; then a handful, the rest when a screen
// needs them. Several takes per name: a random one, never the same twice in a row. Loops fade in and out (0.3 s) and stop
// when the screen changes, the phone locks, the page is hidden or sounds are turned off. The repair games keep their own
// set (assets/sfx/fix, js/fix/frame.js). The three songs (audio.js) and the voices (voice.js) are separate.
// The sound sliders (mix.js): effects go through one volume and the outside and the hums through another, both under master;
// at 0 a sound of that kind doesn't play at all and its loops stop.
import * as MIX from './mix.js';
const BASE = 'assets/sfx/';
// what the first tap loads (the notes' first seven, plus thwack, plink and wah)
export const FIRST = ['tap', 'tick', 'flip', 'coin', 'nope', 'pop', 'text', 'thwack', 'plink', 'wah'];
// sounds of one kind that must never stack: a second one while the first is still going is skipped
const GROUP = [[/^step_/, 'step'], [/^(bark_|boof|dog_whine|pant)/, 'dog'], [/^(meow|kitten|cat_)/, 'cat'], [/^(knock|doorbell)$/, 'door'], [/^snore$/, 'snore'], [/^monkey$/, 'monkey'], [/^(car_pass|siren|bark_far|thunder|bird_call)$/, 'far'], [/^cloud_whoosh$/, 'whoosh']];
const FADE = 0.3, TRIM = 0.02;

const st = { mine: [], pending: new Set(), table: null, picks: {}, ctx: null, master: null, raw: {}, buf: {}, last: {}, busy: {}, loops: {}, want: {}, on: true, test: null, loading: null, log: null };
export const state = st;

const groupOf = n => { for (const [re, g] of GROUP) if (re.test(n)) return g; return null; };
// the recording set for a game name: { key, e } or null (silent / not there)
export function resolve(name) {
  if (!st.table) return null;
  const p = st.picks[name], key = p == null ? name : p;
  if (key === 'none' || key === '') return null;
  const e = st.table[key];
  return e ? { key, e } : null;
}
export const picks = () => st.picks;
export const voicesOn = () => !st.only && (st.picks.voices || 'on') !== 'none';
// only these sounds may play (the day going by: the bed springs and the crickets, no voices, steps or doors); null: all
export function only(names) { st.only = names ? new Set(names) : null; }

function fetchJSON(u) { return fetch(u).then(r => r.ok ? r.json() : null).catch(() => null); }
// the table and the picks: two small files, at the first tap
export function loadTable() {
  if (!st.loading) st.loading = Promise.all([fetchJSON(BASE + 'sounds.json'), fetchJSON('data/sound_picks.json')]).then(([t, p]) => {
    st.table = (t && t.sounds) || {};
    st.picks = {}; for (const k in (p || {})) if (k[0] !== '_') st.picks[k] = p[k];
  });
  return st.loading;
}
function fetchFile(f) {
  if (!st.raw[f]) st.raw[f] = fetch(BASE + f).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  return st.raw[f];
}
function decode(f) {
  if (st.buf[f] || !st.ctx) return Promise.resolve(st.buf[f] || null);
  return fetchFile(f).then(b => b && new Promise(ok => { try { const q = st.ctx.decodeAudioData(b.slice(0), d => ok(d), () => ok(null)); if (q && q.then) q.then(ok, () => ok(null)); } catch (e) { ok(null); } }))
    .then(d => { if (d) st.buf[f] = d; return d; });
}
// load what a screen will need. one: only the first take now, the others a moment later
export function need(names, one = false) {
  if (!st.ctx) { for (const n of names) st.pending.add(n); return Promise.resolve(); }   // before the first tap: remembered, nothing fetched
  if (!st.table) return loadTable().then(() => need(names, one));
  const now = [], later = [];
  for (const n of names) { const r = resolve(n); if (!r) continue; r.e.files.forEach((f, i) => (one && i ? later : now).push(f)); }
  const p = Promise.all(now.map(decode));
  if (later.length) setTimeout(() => later.forEach(decode), 1500);
  return p;
}
export const loadFile = f => decode(f);   // one file by its name (the test)
export function isLoaded(name) { const r = resolve(name); return !!r && r.e.files.some(f => st.buf[f]); }

// the first tap: the audio context, the table, then a handful of sounds. Nothing before it, so the game starts as fast as before
export function unlock(ctx) {
  if (st.ctx) { if (st.ctx.state === 'suspended' && st.ctx.resume) st.ctx.resume().catch(() => {}); return; }
  try { st.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { st.ctx = null; return; }
  st.master = st.ctx.createGain(); st.master.gain.value = st.test ? 0 : 0.7; st.master.connect(st.ctx.destination);
  st.fx = st.ctx.createGain(); st.amb = st.ctx.createGain(); st.fx.gain.value = MIX.level('sfx'); st.amb.gain.value = MIX.level('amb'); st.fx.connect(st.master); st.amb.connect(st.master); st.song = st.ctx.createGain(); st.song.gain.value = MIX.level('music'); st.song.connect(st.master);
  // the handful first; what the screen already asked for a moment later
  need(FIRST, true).then(() => setTimeout(() => { const p = [...st.pending]; st.pending.clear(); need(p, true).then(() => syncLoops()); }, 1200));
}
// tests: an offline context and a master at zero, so nothing can ever be heard
export function testMode(log) { st.test = true; st.log = log || []; if (!st.ctx) { try { unlock(new OfflineAudioContext(1, 44100 * 2, 44100)); } catch (e) {} } return st; }

export const songsUp = () => MIX.level('music') > 0;
export function setOn(on, songs) { st.on = !!on; st.songs = !!songs;   // songs: only a song somebody's playing, nothing else
  if (!on) stopAll(); else syncLoops(); }
const audible = () => st.on && st.ctx && !document.hidden;

// one sound. o: { vol, rate, delay (ms), by (whose it is: hush(by) fades it out early) }
export function play(name, o = {}) {
  if (!st.ctx || !st.on || document.hidden) return false;
  if (st.only && !st.only.has(name)) return false;
  const r = resolve(name); if (!r) return false;
  const files = r.e.files.filter(f => st.buf[f]);
  if (!files.length) { need([name]); return false; }
  if (kindLevel(r.key, name) <= 0) return false;
  const g0 = groupOf(r.key), t0 = st.ctx.currentTime + (o.delay || 0) / 1000;
  if (g0 && (st.busy[g0] || 0) > t0) return false;
  let f = files[Math.floor(Math.random() * files.length)];
  if (files.length > 1) while (f === st.last[r.key]) f = files[Math.floor(Math.random() * files.length)];
  st.last[r.key] = f;
  try {
    const b = st.buf[f], src = st.ctx.createBufferSource(), g = st.ctx.createGain();
    src.buffer = b; const rate = Math.max(0.9, Math.min(1.15, o.rate || 1)); src.playbackRate.value = rate;
    g.gain.value = r.e.volume * (o.vol == null ? 1 : o.vol);
    src.connect(g); g.connect(busOf(r.key, name)); src.start(t0);
    if (o.dur) { const e = t0 + o.dur / 1000; g.gain.setValueAtTime(g.gain.value, Math.max(t0, e - 0.08)); g.gain.linearRampToValueAtTime(0, e); src.stop(e + 0.02); }   // dur: cut it off (faded) after this many ms
    if (o.by) { const q = { by: o.by, src, g }; st.mine.push(q); src.onended = () => { const i = st.mine.indexOf(q); if (i >= 0) st.mine.splice(i, 1); }; }
    if (g0) st.busy[g0] = t0 + b.duration / rate * 0.85;
    if (st.log) st.log.push(['play', name, r.key, f]);
  } catch (e) { return false; }
  return true;
}

// everything this one started stops, quickly but softly (a scene's window closed, a scene over with a bus still going by)
export function hush(by) {
  for (const q of st.mine.filter(q => q.by === by)) {
    st.mine.splice(st.mine.indexOf(q), 1); if (st.log) st.log.push(['hush', by]);
    try { const t = st.ctx.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setValueAtTime(q.g.gain.value, t); q.g.gain.linearRampToValueAtTime(0, t + 0.2); q.src.stop(t + 0.22); } catch (e) { /* it had ended */ }
  }
}
// a big recording nobody needs in memory any more (the jukebox songs)
export function forget(name) { const r = resolve(name); if (r && !st.loops[name]) for (const f of r.e.files) { delete st.buf[f]; delete st.raw[f]; } }

// ---------------------------------------------------------------- one call site, another sound
// during(map, fn): while fn runs, a call for one name plays another (null: nothing). For a few old call sites in files
// that aren't mine (the lamp's "tick" is a light switch, turning furniture is a set-down). swapFn: the same, for as long as
// it's set (the diner: which sound depends on what just happened there)
let SWAP = null, SWAPFN = null;
export function during(map, fn) { const was = SWAP; SWAP = Object.assign({}, was || {}, map); try { return fn(); } finally { SWAP = was; } }
export function swapFn(f) { SWAPFN = f || null; }
export function swapped(n) { if (SWAP && n in SWAP) return SWAP[n]; if (SWAPFN) { const m = SWAPFN(n); if (m !== undefined) return m; } return n; }

// ---------------------------------------------------------------- loops
// want(name, vol): this loop should be playing at this volume (0 or null: not). The engine starts, fades and stops it, and
// holds it back while the page is hidden or sounds are off. A screen sets its own with scene({...}); a change of screen clears them
const scenes = {};      // owner -> { name: vol }
export function scene(owner, loops) { if (loops) scenes[owner] = loops; else delete scenes[owner]; syncLoops(); }
export function clearScenes(keep) { for (const k in scenes) if (k !== keep) delete scenes[k]; for (const b of new Set(st.mine.map(q => q.by))) hush(b); syncLoops(); }
function wanted() { const w = {}; for (const o in scenes) for (const n in scenes[o]) if (scenes[o][n] > 0) w[n] = Math.max(w[n] || 0, scenes[o][n]); return w; }
export function playing() { return Object.keys(st.loops).filter(n => !st.loops[n].stopping); }
export function syncLoops() {
  const w = audible() ? wanted() : {};
  for (const n in st.loops) if (!(n in w)) stopLoop(n);
  for (const n in w) startLoop(n, w[n]);
}
function startLoop(n, vol) {
  const L = st.loops[n], r = resolve(n);
  if (!r) return;
  if (kindLevel(r.key, n) <= 0) { if (L) stopLoop(n); return; }
  const gain = r.e.volume * vol;
  if (L && !L.stopping) { if (Math.abs(L.vol - gain) > 1e-3) { L.vol = gain; ramp(L.g, gain); } return; }
  const f = r.e.files.find(x => st.buf[x]);
  if (!f) { need([n]).then(() => syncLoops()); return; }
  try {
    const b = st.buf[f], src = st.ctx.createBufferSource(), g = st.ctx.createGain(), t = st.ctx.currentTime;
    src.buffer = b; src.loop = true;
    if (b.duration > 4 * TRIM) { src.loopStart = TRIM; src.loopEnd = b.duration - TRIM; }   // some phones pad the ends of an mp3
    g.gain.value = 0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + FADE);
    src.connect(g); g.connect(busOf(r.key, n)); src.start(t, Math.min(TRIM, b.duration / 4));
    if (L) try { L.src.stop(); } catch (e) {}
    st.loops[n] = { src, g, vol: gain };
    if (st.log) st.log.push(['loop', n, r.key, f]);
  } catch (e) {}
}
// which slider a sound is under, and its volume (made at the first tap; before that, master)
const kindLevel = (key, name) => st.songs && !MIX.isSong(key, name) ? 0 : MIX.level(MIX.isSong(key, name) ? 'music' : MIX.isAmb(key, name) ? 'amb' : 'sfx');
const busOf = (key, name) => (MIX.isSong(key, name) ? st.song : MIX.isAmb(key, name) ? st.amb : st.fx) || st.master;
MIX.onChange(() => { if (!st.ctx || !st.fx) return; ramp(st.fx, MIX.level('sfx')); ramp(st.amb, MIX.level('amb')); ramp(st.song, MIX.level('music')); syncLoops(); });
function ramp(g, v) { const t = st.ctx.currentTime; try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + FADE); } catch (e) {} }
function stopLoop(n, now) {
  const L = st.loops[n]; if (!L || (L.stopping && !now)) return;
  L.stopping = true; ramp(L.g, 0);
  const end = () => { try { L.src.stop(); } catch (e) {} if (st.loops[n] === L) delete st.loops[n]; };
  if (now || !st.ctx || st.test) end(); else setTimeout(end, FADE * 1000 + 40);
  if (st.log) st.log.push(['unloop', n]);
}
export function stopAll() { for (const n in st.loops) stopLoop(n); for (const b of new Set(st.mine.map(q => q.by))) hush(b); }

// the page hidden (phone locked, another app) or closing: every loop stops; back again: the screen's loops come back
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const b of new Set(st.mine.map(q => q.by))) hush(b); syncLoops(); });
window.addEventListener('pagehide', () => { for (const n in st.loops) stopLoop(n, true); });
window.addEventListener('pageshow', () => syncLoops());

// ---------------------------------------------------------------- small runs of sounds
// a level-up, slot-machine style: reels spin, three clunks, the payout with coins under it, a cheer (a crowd and a party horn on the big ones)
export function levelRun(big = true, still = false) {
  need(['reels_spin', 'reel', 'reel_stop', 'jackpot', 'coin_pour', 'cheer', 'cheer_big', 'party_horn', 'confetti_pop']);
  if (still) return play('jackpot');
  if (!play('reels_spin', { dur: 1000 })) for (let t = 0; t < 900; t += 90) play('reel', { delay: t, vol: 0.8 });   // the reels going round till the first one stops (Kelly's pick); the old ticks if it isn't loaded yet
  for (let i = 0; i < 3; i++) play('reel_stop', { delay: 950 + i * 250 });
  play('jackpot', { delay: 1500 }); play('coin_pour', { delay: 1550, vol: 0.8 });   // the machine pays out, coins spilling under it
  play(big ? 'cheer_big' : 'cheer', { delay: 1900 }); if (big) { play('party_horn', { delay: 2050 }); play('confetti_pop', { delay: 1550, vol: 0.8 }); }
}
// a small win (a skill, a better room, a diner bonus): the payout and three coins
export function smallWin(o = {}) {
  need(['slot_payout', 'coin_drop']);
  const v = o.vol == null ? 1 : o.vol;
  play('slot_payout', { vol: v * 0.8, delay: o.delay || 0 });   // the big pinball bonus (jackpot) is kept for the level-up
  for (let i = 0; i < 3; i++) play('coin_drop', { vol: v, delay: (o.delay || 0) + 180 + i * 110 + Math.random() * 60 });
}
