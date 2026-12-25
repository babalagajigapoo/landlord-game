// Fix It Up, the frame every do-it-yourself job shares: start card, pause, quit, the stamp, grades and their locks,
import { poly } from './pix.js';
import * as YOU from './you.js';
// left hand, reduced motion, sounds, sprites. A game file gives it { info, Sim, View }:
//   Sim   the whole game with no pictures. new Sim({ seed, kit, ... }), step(dt), over, score() -> { q: 0..100, rows: [[label, value]] }
//   View  draws it and listens to the thumb. down/move/up(x, y) and draw(ctx) in art pixels (3 screen pixels each, about 130 wide)

// ---------------------------------------------------------------- little helpers
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const ease = { out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, back: t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, io: t => t * t * (3 - 2 * t) };
export function dice(seed) { let a = (seed >>> 0) || 1; const r = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.pick = A => A[Math.floor(r() * A.length)]; r.span = (lo, hi) => lo + r() * (hi - lo); r.int = (lo, hi) => Math.floor(lo + r() * (hi - lo + 1)); r.mix = A => { A = A.slice(); for (let i = A.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [A[i], A[j]] = [A[j], A[i]]; } return A; }; return r; }
export const INK = '#342438';
export const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

// ---------------------------------------------------------------- grades and the lock (notes/round4/RENOVATIONS.md, section 3)
export const GRADES = ['F', 'D', 'C', 'B', 'A', 'S', 'S+'];
// the best grade at each step: 0 nothing, 1 the class, 2 class + own kit, 3 class + good kit + practice, 4 the advanced class
export const CAPS = { easy: ['C', 'B', 'A', 'S', 'S+'], middle: ['C', 'B', 'B', 'A', 'S'], hard: ['D', 'C', 'B', 'A', 'A'], day: ['S', 'S', 'S', 'S', 'S'] };      // day: no kit, every grade open from the start (the small repairs, Holiday Lights and so on)
export const KITS = [{ id: 'borrowed', name: 'Borrowed', step: 0 }, { id: 'own', name: 'Own kit', step: 2 }, { id: 'good', name: 'Good kit', step: 3 }];
export const capOf = (kind, step) => CAPS[kind][clamp(step, 0, 4)];
// a really good round earns the best grade you can reach; a decent one lands one under it; a messy one two or three under
const DROP = [88, 68, 45, 25];
// an S+ also needs 99 or better and no mistakes at all (Kip's rules, data/fix_rules.json learning.splus); every game counts its own
export const SPLUS = 99;
export function gradeOf(kind, step, q, mistakes) {
  if (kind === 'day' && q < 12) return 'F'; const top = GRADES.indexOf(capOf(kind, step)); let d = DROP.findIndex(v => q >= v); if (d < 0) d = 4;
  if (top <= 2) d = q >= 84 ? 0 : q >= 45 ? 1 : 2;       // with a low lock there's less room underneath, so it's kinder
  const g = GRADES[Math.max(0, top - d)]; return g === 'S+' && !(q >= SPLUS && mistakes === 0) ? 'S' : g;
}

// ---------------------------------------------------------------- pictures. A sheet that isn't there yet is fine: the games draw plain shapes instead
const SHEETS = {};
const base = new URL('../../', import.meta.url).href;
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
// a phone on a bad signal drops a file now and then: ask again twice before giving up. A file that really isn't there (404) isn't asked for again
const get = async url => { for (let n = 0; ; n++) { try { const r = await fetch(url); if (r.status < 500 || n >= 2) return r; } catch (e) { if (n >= 2) throw e; } await new Promise(ok => setTimeout(ok, 400 * (n + 1))); } };
export async function sheet(key, path) { if (key in SHEETS) return SHEETS[key]; try { const r = await get(base + path + '.json'); if (!r.ok) throw 0; const j = await r.json(); j.img = await img(j.pic || base + path + '.png'); return (SHEETS[key] = j); } catch (e) { return (SHEETS[key] = null); } }
export async function data(path) { try { const r = await get(base + path); return r.ok ? await r.json() : null; } catch (e) { return null; } }
const fr = (key, name) => { const s = SHEETS[key]; return s && s.frames && s.frames[name] ? [s.img, s.frames[name]] : null; };
export const has = (key, name) => !!fr(key, name);
export function pixels(key, name) { const f = fr(key, name); if (!f) return null; const [im, r] = f, c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; const x = c.getContext('2d'); x.drawImage(im, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); const d = x.getImageData(0, 0, r[2], r[3]).data, h = v => v.toString(16).padStart(2, '0'); return Array.from({ length: r[3] }, (_, j) => Array.from({ length: r[2] }, (_, i) => { const k = (j * r[2] + i) * 4; return '#' + h(d[k]) + h(d[k + 1]) + h(d[k + 2]); })); }
export function spr(c, key, name, x, y, o = {}) { const f = fr(key, name); if (!f) return false; const [im, r] = f, w = o.w || r[2], h = o.h || r[3]; if (o.flip) { c.save(); c.translate(x + w, y); c.scale(-1, 1); c.drawImage(im, r[0], r[1], r[2], r[3], 0, 0, w, h); c.restore(); } else c.drawImage(im, r[0], r[1], r[2], r[3], x, y, w, h); return true; }
export function part(c, key, name, sx, sy, sw, sh, x, y, w = sw, h = sh) { const f = fr(key, name); if (!f) return false; c.drawImage(f[0], f[1][0] + sx, f[1][1] + sy, sw, sh, x, y, w, h); return true; }      // a piece of one picture
export function tile(c, key, name, x, y, w, h) { const f = fr(key, name); if (!f) return false; const [im, r] = f; for (let yy = 0; yy < h; yy += r[3]) for (let xx = 0; xx < w; xx += r[2]) { const cw = Math.min(r[2], w - xx), ch = Math.min(r[3], h - yy); c.drawImage(im, r[0], r[1], cw, ch, x + xx, y + yy, cw, ch); } return true; }
export function pic(key, name, k) { const f = fr(key, name); if (!f) return null; const [im, r] = f, c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(im, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); c.style.cssText = `width:${r[2] * k}px;height:${r[3] * k}px;image-rendering:pixelated;display:block`; return c; }
// the people sheets, loaded the same way: person(c, 'dot', 'talk', t, x, y) with their feet at x, y
export async function people() { await Promise.all([sheet('people', 'assets/sprites/people'), sheet('legends', 'assets/sprites/legends'), sheet('town', 'assets/sprites/town')]); }
// somebody with no drawings of their own is a paper doll (me.js bakes one long row of frames): the few poses the games use, each also turned around
export function doll(id, strip, J) {
  if (!strip || !J || !J.anims) return; const D = SHEETS.dolls || (SHEETS.dolls = { frames: {}, anims: {} }), [w, h] = J.frame_size || [24, 24], A = {}, cv = document.createElement('canvas'), x = cv.getContext('2d');
  for (const n of ['idle', 'talk', 'sit', 'walk_right']) { const a = J.anims[n]; if (a) { A[n] = [a, 0]; if (n === 'walk_right') A.walk_left = [a, 1]; } }
  cv.width = w * Object.values(A).reduce((s, v) => s + v[0].frames.length, 0); cv.height = h; let i = 0;
  for (const n in A) { const [a, back] = A[n], names = a.frames.map((f, k) => { const q = `${id}_${n}_${k}`; x.save(); x.translate(w * i + (back ? w : 0), 0); if (back) x.scale(-1, 1); x.drawImage(strip, f * w, 0, w, h, 0, 0, w, h); x.restore(); D.frames[q] = [w * i++, 0, w, h, cv]; return q; }); D.anims[id + '_' + n] = { frames: names, fps: a.fps, loop: a.loop }; }
}
export function person(c, id, anim, t, x, y) {
  for (const k of ['people', 'legends', 'town', 'dolls']) { const s = SHEETS[k]; if (!s) continue; const a = s.anims && (s.anims[id + '_' + anim] || s.anims[id + '_idle']); if (!a) continue; const n = a.frames[a.loop === false ? Math.min(a.frames.length - 1, Math.floor(t * (a.fps || 4))) : Math.floor(t * (a.fps || 4)) % a.frames.length], r = s.frames[n]; if (!r) continue; c.drawImage(r[4] || s.img, r[0], r[1], r[2], r[3], Math.round((x - r[2] / 2) * 3) / 3, Math.round((y - r[3] + 1) * 3) / 3, r[2], r[3]); return true; }
  return false;
}
export function face(id) { for (const k of ['people', 'legends', 'town', 'dolls']) { const s = SHEETS[k], r = s && s.frames[id + '_idle_0']; if (!r) continue; const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(r[4] || s.img, r[0] + (r[2] - 24) / 2 + 4, r[1] + 5, 16, 16, 0, 0, 16, 16); c.className = 'fx-face'; return c; } return null; }

// ---------------------------------------------------------------- sounds: real recordings only (assets/sfx/fix, see SOURCES.md there). A missing one is silent
// sounds the thirteen repairs share with the rest of the game: played from assets/sfx/ (credited in its SOURCES.md), not copied into assets/sfx/fix (Kip)
const MAIN_SFX = new Set(['ac_loop', 'car_pass', 'crickets_loop', 'cutlery_2', 'cutlery_3', 'fire_catch', 'mop_1', 'mop_2', 'mop_3', 'plink_1', 'plink_2', 'step_concrete_1', 'step_concrete_2', 'step_concrete_3', 'step_run_2', 'step_run_3', 'step_tile_1', 'step_tile_2', 'step_tile_3', 'whoomp_1', 'whoomp_2']);
const AMB = /^(birds|crickets|rain_roof|diner)_loop$|^car_pass$/, WINDY = new Set(['chimney', 'shingles', 'snow', 'lights', 'tv']);
export const Snd = {
  ctx: null, buf: {}, on_: true, out: null, gr: {}, loops: {}, shots: new Set(),
  get on() { return this.on_ && (this.lv() > 0 || this.lv('amb') > 0 || this.lv('music') > 0); }, set on(v) { this.on_ = !!v; if (!v) this.hush(); },      // sound off stops everything that's still playing
  // the sound sliders (js/mix.js puts its reader on globalThis.SlumMix, so the game files never load the whole game); 0 is off. A song a game plays is under Music. Birds, rain, crickets, a car going by, the room at the diner are under Outside and hums, and so is
  // the wind where it's weather. Where the wind is air coming through a hole (the drafty window, the ducts), it's the job itself, so that stays with the sound effects. at: which game this is (play() sets it)
  at: null, kind(n) { return n.startsWith('song_') || n === 'booth_song' ? 'music' : AMB.test(n) || (n === 'wind_loop' && WINDY.has(this.at)) || (n === 'fridge_hum' && this.at === 'ducts') ? 'amb' : 'sfx'; },
  lv(k = 'sfx') { const f = globalThis.SlumMix; return f ? f(k) : 1; }, bus: {}, vol() { for (const k in this.bus) this.bus[k].gain.value = this.lv(k); }, to(n) { return this.bus[this.kind(n)] || this.out; },
  load(names) { this.raw = this.raw || {}; for (const n of names) { if (!this.raw[n]) this.raw[n] = fetch(base + (MAIN_SFX.has(n) || n.includes('/') ? 'assets/sfx/' : 'assets/sfx/fix/') + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); if (this.ctx) this.ready(n); } },
  // a game opened after the first tap brings its own sounds: they have to be made ready then, not only at the first tap
  ready(n) { if (this.buf[n] || !this.raw[n]) return; const p = this.raw[n]; p.then(b => { if (!b) { if (this.raw[n] === p) delete this.raw[n]; return; } this.ctx.decodeAudioData(b.slice(0), d => { this.buf[n] = d; }, () => {}); }).catch(() => {}); },
  wake() { if (!this.on) return; try { if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.out = this.ctx.createGain(); this.out.gain.value = .8; this.out.connect(this.ctx.destination); for (const k of ['sfx', 'amb', 'music']) { const g = this.bus[k] = this.ctx.createGain(); g.gain.value = this.lv(k); g.connect(this.out); } for (const n in this.raw || {}) this.ready(n); } if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) {} },
  // some have a few takes: never the same one twice in a row, and only the ones that are ready
  last: {},
  one(n) { const k = TAKES[n], A = ALT[n]; if (!k && !A) return n; const L = Array.from({ length: k || A }, (_, i) => k ? n + '_' + (i + 1) : i ? n + (i + 1) : n).filter(q => this.buf[q]), P = L.length > 1 ? L.filter(q => q !== this.last[n]) : L; if (!P.length) return n; return this.last[n] = P[Math.floor(Math.random() * P.length)]; },
  play(n, o = {}) { if (this.plain) { if (n === 'tap') return; o = { ...o, rate: 1 }; } const b = this.buf[this.one(n)]; if (!this.on || !b || !this.ctx || this.lv(this.kind(n)) <= 0) return; this.vol(); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = o.rate || 1; g.gain.value = o.vol == null ? 1 : o.vol; s.connect(g); g.connect(this.to(n)); s.start(this.ctx.currentTime + (o.delay || 0)); this.keep(s); return g; },
  keep(s) { this.shots.add(s); s.onended = () => this.shots.delete(s); },
  // little slices of one recording, laid over each other while the thumb moves: louder the faster it goes
  // rate: how fast it runs, if that changes. tc: how quickly it follows (.06 is soft, .02 is right away)
  loop(n, vol, rate, tc = .06) { const b = this.buf[n]; if (!this.on || !b || !this.ctx) return; this.vol(); let L = this.loops[n]; if (!L) { if (vol <= 0 || this.lv(this.kind(n)) <= 0) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.to(n)); s.start(); L = this.loops[n] = { s, g }; } L.g.gain.setTargetAtTime(vol, this.ctx.currentTime, tc); if (rate) L.s.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, tc); },
  // everything stops. loops: only what runs on and on, so the last ting can still ring out
  hush(loops) { for (const n in this.loops) { try { const L = this.loops[n], t = this.ctx.currentTime; L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, .03); L.s.stop(t + .15); } catch (e) {} } this.loops = {}; if (loops) return; for (const s of this.shots) { try { s.stop(); } catch (e) {} } this.shots.clear(); },
  grain(n, amt, o = {}) { if (!this.on || !this.ctx || amt <= .02 || this.lv(this.kind(n)) <= 0) return; this.vol(); const now = this.ctx.currentTime, gap = o.gap || .055; if (now - (this.gr[n] || 0) < gap) return; const b = this.buf[TAKES[n] ? this.one(n) : n]; if (!b) return; this.gr[n] = now; const d = Math.min(o.len || .13, b.duration * .8), s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = o.rate || 1; g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(clamp(amt, 0, 1) * (o.vol || .8), now + d * .25); g.gain.linearRampToValueAtTime(0, now + d); s.connect(g); g.connect(this.to(n)); s.start(now, Math.random() * Math.max(0, b.duration - d * 1.2), d * 1.2); this.keep(s); },
};
export const SFX = ['peel', 'tear', 'flop', 'press', 'unfold', 'scrape', 'brush', 'puff', 'paper', 'switch', 'clunk', 'clunk_deep', 'click', 'latch', 'door', 'pen', 'tap', 'knock', 'stamp', 'step', 'ting', 'stamp2', 'hum', 'peel2', 'tear2', 'tear3', 'tear4', 'scrape2', 'scrape3', 'switch2', 'switch3', 'click2', 'click3', 'swing', 'swing2', 'walk', 'walk2', 'walk3', 'path', 'path2', 'path3', 'meow', 'knife_scrape', 'lamp_slide', 'roll'];
// the recordings Kelly picked on 2026-12-23: name_1, name_2 and so on, always at their own speed
const TAKES = { ting_metal: 3, ting_pipe: 3, ting_glass: 2, ting_ceramic: 3, ting_wood: 3, ting_plastic: 2, screws: 3, tap_wall: 3, tap_metal: 3, tap_squeak: 3, gate: 3, ladder: 4, tape_rip: 4, tile_down: 3, tile_grind: 2, cup_down: 3, cupboard_shut: 2, drawer: 3, sand: 4, strap: 3, box_bump: 3, box_drop: 4, drum_big: 2, drum_small: 2, concrete: 4, concrete_drop: 3, wall_hit: 3, wood_snap: 2, wood_crack: 3, key_stop: 2, key_slide: 2, snow_crunch: 3, snow_land: 4, suds: 3, suds_wash: 2, sponge: 2, rubber: 3, window_slide: 2, paper_rip: 3, furnace_light: 3, fridge_rattle: 4, fridge_shut: 3, mouse: 2, ice_break: 3, chain_pull: 2, wood_spoon: 2, carpet_rip: 3, carpet_rip_long: 2 };
const ALT = { pan_scoop: 2, swing: 2, walk: 3, path: 3, tear: 4, switch: 3, click: 3, hollow: 2, wood: 3, rubble: 3, thump: 2, creak: 2, plop: 2, shovel: 2, drag: 2, bump: 3, setdown: 2, stair: 3, van: 2, squeak: 2, squirt: 2, drip: 3, glassdown: 2, cabshut: 2 };
export const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };   // Android only; phones that can't, don't

// ---------------------------------------------------------------- small shared drawing
export const FONT = '"KP", monospace';
export function text(c, s, x, y, o = {}) { c.font = (o.px || 7) + 'px ' + FONT; c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic'; if (o.edge) { c.fillStyle = o.edge; for (const [a, b] of [[-.7, 0], [.7, 0], [0, -.7], [0, .7], [.6, .6], [-.6, .6]]) c.fillText(s, x + a, y + b); } c.fillStyle = o.color || INK; c.fillText(s, x, y); }
export function wrap(c, s, w, px = 7) { c.font = px + 'px ' + FONT; const out = []; let l = ''; for (const q of String(s).split(' ')) { const n = l ? l + ' ' + q : q; if (l && c.measureText(n).width > w) { out.push(l); l = q; } else l = n; } if (l) out.push(l); return out; }
export function box(c, x, y, w, h, fill, line = INK, k = 1) { c.fillStyle = line; c.fillRect(x, y, w, h); c.fillStyle = fill; c.fillRect(x + k, y + k, w - 2 * k, h - 2 * k); }
// how long a line stays up, in seconds: the longer it is, the longer it stays (the way the couch does it)
export const lasts = s => 1.5 + (s ? s.length : 0) * .035;
// what's still to read of the bubble that's up when a round ends: the end waits for it, 3 seconds at the most
const unread = v => { let l = 0; for (const q of [v.says, v.talk, v.said]) if (q && !Array.isArray(q) && typeof (q.s || q.line) === 'string') l = Math.max(l, q.t0 != null ? q.end - v.t : lasts(q.s || q.line) - q.t); return l; };
// a talk bubble that gets out of the way: once your finger, or the next thing to touch, is under it, the line moves to a box under the title, the way the couch does it, and stays there. q: the line's own { t, ... }
export function aside(c, v, q, s, x, y, w, o = {}) {
  const G = v.G; if (!v._fing) { const n = v.show && !v.sim.over ? v.show() : null; v._aim = n && n.path ? (n.tap ? n.path : [n.path[0], n.path[n.path.length - 1]]) : []; }
  c.save(); const px = o.px || 7, S = wrap(c, s, w - 8, px), h0 = Math.ceil(S.length * px * .95 + 5); let bw = 0; for (const l of S) bw = Math.max(bw, c.measureText(l).width); c.restore(); bw = Math.ceil(bw + 9); const bx = clamp(x - bw / 2, 2, (o.max || 130) - bw - 2), by = o.up ? y : Math.max(o.top || 1, y - h0);
  const L = wrap(c, s, 114, 7.111), h = L.length * 7 + 7, X = Math.round((G.AW - 122) / 2), Y = G.top + 19 + (q.dy = Math.max(q.dy || 0, v._low || 0)), under = (a, b, c, d) => [...(v._aim || []), ...(v._fing ? [v._fing] : [])].some(p => p[0] > a - 5 && p[0] < a + c + 5 && p[1] > b - 5 && p[1] < b + d + 5);
  if (!q.top && under(bx, by, bw, h0)) { q.top = 1; q.at0 = q.t; } else if (q.top && under(X, Y, 122, h) && !under(bx, by, bw, h0)) q.top = 0; if (!q.top) return bubble(c, s, x, y, w, o);
  if (v._fing && under(X, Y, 122, h)) return null;      // you're working in both places: they keep quiet
  c.save(); c.globalAlpha *= v.rm ? 1 : clamp((q.t - q.at0) * 6 + .15, 0, 1); box(c, X, Y, 122, h, '#fff'); L.forEach((l, i) => text(c, l, G.AW / 2, Y + 9 + i * 7, { px: 7.111, align: 'center' })); c.restore(); if (globalThis.__bub) globalThis.__bub.push([X, Y, 122, h, s]); return null;
}
export function bubble(c, s, x, y, w, o = {}) {      // a speech bubble with its bottom at y, its tail pointing at tx, ty. knee: [x, y] a bend in the tail, to get around something
  const px = o.px || 7, L = wrap(c, s, w - 8, px), lh = px * .95, h = Math.ceil(L.length * lh + 5); let bw = 0; for (const l of L) bw = Math.max(bw, c.measureText(l).width); bw = Math.ceil(bw + 9);
  const bx = Math.round(clamp(x - bw / 2, 2, (o.max || 130) - bw - 2)), by = Math.round(o.up ? y : Math.max(o.top || 1, y - h)), fill = o.fill || '#fff';
  c.save(); if (o.z != null && o.z !== 1) { c.translate(o.tx, o.ty); c.scale(o.z, o.z); c.translate(-o.tx, -o.ty); }
  const K = o.knee, X = Math.round(o.tx), Y = Math.round(o.ty), d = o.up ? 1 : -1, tx = Math.round(clamp(K ? K[0] : X, bx + 5, bx + bw - 5)), e = o.up ? by + 1 : by + h - 1, tail = (g, y, col, q) => poly(c, K ? [[tx - g, q], [tx - g, K[1]], [X - .5, y], [X + .5, y], [tx + g, K[1]], [tx + g, q]] : [[tx - g, q], [X - .5, y], [X + .5, y], [tx + g, q]], col);
  tail(K ? 3 : 4, Y, INK, e); c.fillStyle = INK; c.fillRect(bx + 1, by, bw - 2, h); c.fillRect(bx, by + 1, bw, h - 2); c.fillStyle = fill; c.fillRect(bx + 1, by + 1, bw - 2, h - 2); tail(K ? 2 : 3, Y + d * 3, fill, e + d);
  L.forEach((l, i) => text(c, l, bx + 4.5, by + px * .92 + 1.4 + i * lh, { px })); c.restore(); return { x: bx, y: by, w: bw, h };
}
export class Bits {      // small particles
  constructor(still, whole) { this.a = []; this.still = still; this.whole = whole; }      // whole: only ever on whole pixels
  add(p) { if (this.still) return; if (this.a.length > 220) this.a.shift(); this.a.push(Object.assign({ vx: 0, vy: 0, g: 90, r: 0, vr: 0, w: 1, h: 1, t: 0, life: .6, c: '#fff' }, p)); }
  burst(n, x, y, f) { for (let i = 0; i < n; i++) this.add(Object.assign({ x, y }, f(i))); }
  step(dt) { for (const p of this.a) { p.t += dt; p.vy += p.g * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; } p.x += p.vx * dt + (p.sway ? Math.sin(p.t * p.sway + p.r) * 12 * dt : 0); p.y += p.vy * dt; p.r += p.vr * dt; } this.a = this.a.filter(p => p.t < p.life); }
  draw(c) { for (const p of this.a) { c.globalAlpha = clamp((p.life - p.t) / (p.life * .4), 0, 1) * (p.al || 1); c.fillStyle = p.c; if (this.whole) { const f = p.vr && Math.sin(p.r) < 0, w = Math.max(1, Math.round(f ? p.h : p.w)), h = Math.max(1, Math.round(f ? p.w : p.h)); c.fillRect(Math.round(p.x - w / 2), Math.round(p.y - h / 2), w, h); } else if (p.r || p.vr) { c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); c.restore(); } else c.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); } c.globalAlpha = 1; }
}

// ---------------------------------------------------------------- the ghost hand: shows a gesture once on the real thing, then gets out of the way
// A game turns it on with info.ghost = true. Its View gives show() -> { step, path: [[x, y], ...] } in art pixels, or null when there's nothing to do, and can draw something along with the hand in trace(c, q, k, up), k from 0 to 1, up once the hand has let go.
// More that show() can say: exact: true, the arrow ends right on the spot (it stands in for the hand's way when there's reduced motion). tap: true, the hand taps each point instead of dragging. sp: art pixels a second, for things that want a slow hand. live: true, it moves, so keep looking. hold: true, not yet: the hand waits with its finger up. id and wait: which one it is, and how long nobody has done anything about it before the hand comes back (5 seconds if it doesn't say)
// The first time anybody ever plays a step it comes right away. After that only when nobody has touched anything for 5 seconds. With reduced motion it's a hand that holds still, and an arrow
export class Ghost {
  constructor(id, v, F) { this.v = v; this.F = F; this.key = 'sl_fix_shown'; this.id = id; this.idle = 0; this.t = -1; this.at = null; this.down = false; this.q = null; this.tried = false; this.need = 0; this.nid = null; let S = null; this.mem = (F && F.o && F.o.shown) || null; try { S = this.mem ? this.mem.get() : JSON.parse(localStorage.getItem(this.key)); } catch (e) {} this.S = S || {}; }      // o.shown { get, set }: the game keeps it in its own save (Kip); without it, this phone's storage
  seen(step) { return !!(this.S[this.id] || {})[step]; }
  mark(step) { if (this.seen(step)) return; (this.S[this.id] = this.S[this.id] || {})[step] = 1; try { if (this.mem) this.mem.set(this.S); else localStorage.setItem(this.key, JSON.stringify(this.S)); } catch (e) {} }
  touch(down) { this.down = down; if (down) this.tried = true; this.idle = this.at && !this.seen(this.at) ? 2.5 : 0; this.t = -1; }      // somebody new who's only trying things gets it back sooner
  done() { if (this.at && this.tried) this.mark(this.at); }      // they got through it, so they know it
  soon() { if (!this.on()) this.idle = Math.max(this.idle, 4.2); }      // they're trying the wrong thing over and over
  on() { return this.t >= 0 && !!this.q; }
  long() { let l = 0; const P = this.q.path; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; }
  go() { const q = this.q; return q.tap ? q.path.length * .75 : q.sp ? clamp(this.long() / q.sp, .8, 3.2) : clamp(this.long() / 75, .8, 1.7); }      // seconds the hand is on its way
  end() { return this.go() + (this.q.tap ? .6 : 1.2); }
  taps() { const n = this.q.path.length, u = clamp(this.t - .3, 0, n * .75 - .01), i = Math.floor(u / .75), f = u - i * .75; return [i, f, this.t > .3 && this.t < .3 + n * .75 && f > .4]; }
  k() { return ease.io(clamp((this.t - .55) / this.go(), 0, 1)); }
  step(dt) {
    if (this.down) return; const q = this.v.show(); this.v._aim = q && q.path ? (q.tap ? q.path : [q.path[0], q.path[q.path.length - 1]]) : []; if (q) { if ((q.id || q.step) !== this.nid) { this.nid = q.id || q.step; this.need = 0; } this.need += dt; } if (!q) { this.t = -1; this.idle += dt; return; }      // nothing to do this second. Only a touch starts the wait over
    if (q.step !== this.at) { this.done(); this.tried = false; this.at = q.step; this.t = -1; this.idle = this.seen(q.step) ? 0 : q.wait ? 4.75 : 4.3; }
    if (this.t < 0) { const w = q.wait || 5; if ((this.idle += dt) >= (this.seen(q.step) ? w : 5) && (!q.id || !this.seen(q.step) || this.need >= w)) { this.t = 0; this.q = q; } return; } if (q.live) this.q = q;
    this.t += dt; if (q.hold && q.tap && !this.F.rm && this.t - dt <= .5501) this.t = Math.min(this.t, .55); if (this.F.rm) { this.q = q; if (this.t > 1.5) this.mark(q.step); return; } if (this.t > this.end()) { this.mark(this.q.step); this.t = -1; this.idle = 0; }
  }
  point(k) { const P = this.q.path, L = [0]; if (P.length < 2) return P[0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const d = k * L[L.length - 1]; let i = 1; while (i < P.length - 1 && L[i] < d) i++; const u = clamp((d - L[i - 1]) / ((L[i] - L[i - 1]) || 1), 0, 1); return [lerp(P[i - 1][0], P[i][0], u), lerp(P[i - 1][1], P[i][1], u)]; }
  draw(c) {
    if (!this.on()) return; const rm = this.F.rm, L = this.F.left, tp = this.q.tap && !rm ? this.taps() : null, P = this.q.path, k = rm ? 0 : tp ? clamp(this.t / this.go(), 0, 1) : this.k(), [x, y] = (tp ? tp[0] ? [0, 1].map(i => lerp(P[tp[0] - 1][i], P[tp[0]][i], ease.io(clamp(tp[1] / .35, 0, 1)))) : P[0] : this.point(k)).map(Math.round), press = rm ? !this.q.hold : (tp ? tp[2] : this.t > .3 && this.t < this.go() + .9), sq = (a, b, w, col) => { c.fillStyle = col; c.fillRect(Math.round(a - w / 2), Math.round(b - w / 2), w, w); };
    if (this.v.trace) this.v.trace(c, this.q, rm ? 1 : k, !rm && !press && k >= 1);
    const burst = r => { c.fillStyle = '#fff'; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [.7, -.7], [-.7, -.7]]) c.fillRect(Math.round(x + a * r) - 1, Math.round(y + b * r) - 1, 2, 2); }; if (rm && this.q.tap && press) burst(8);
    if (rm && !(this.q.tap && this.long() < 9)) {      // the arrow runs beside the hand, never under it
      const s = L ? 13 : -13, l = Math.max(16, this.long()), e = this.point(1), b = this.point(.8), a = Math.atan2(e[1] - b[1], e[0] - b[0]), far = this.long() < 16 ? 16 - this.long() : 0, off = u => this.q.on ? 0 : this.q.exact ? 1 - u : 1, E = [e[0] + s * off(1) + Math.cos(a) * far, e[1] + Math.sin(a) * far], n = Math.floor(l / 5), up = Math.abs(Math.sin(a)) > .7, d = up ? Math.sign(Math.sin(a)) : Math.sign(Math.cos(a));
      for (const [w, col] of [[4, INK], [2, '#ffd84a']]) for (let i = 0; i < n; i++) { const p = this.point(i / n); sq(p[0] + s * off(i / n) + Math.cos(a) * far * i / n, p[1] + Math.sin(a) * far * i / n, w, col); }
      for (const [g, col] of [[1, INK], [0, '#ffd84a']]) for (let i = -g; i < 6 + g; i++) { const w = Math.max(0, i) + g; c.fillStyle = col; if (up) c.fillRect(Math.round(E[0]) - w, Math.round(E[1] - d * i), w * 2 + 1, 1); else c.fillRect(Math.round(E[0] - d * i), Math.round(E[1]) - w, 1, w * 2 + 1); }
    } else if (press && !rm && (tp || this.t < .6)) burst(5 + Math.round((tp ? tp[1] - .4 : this.t - .3) * 14));
    const n = 'hand_point_' + (press ? 1 : 0), h = has('wall', n) && YOU.tint(() => pic('wall', n, 1), n, YOU.look(this.F), YOU.allSkin); if (h) { const X = Math.round(x - (L ? 9 : 6)), Y = Math.round(y - 1); if (L) { c.save(); c.translate(X + h.width, Y); c.scale(-1, 1); c.drawImage(h, 0, 0); c.restore(); } else c.drawImage(h, X, Y); }      // your own hand: the skin the player picked
  }
}

// ---------------------------------------------------------------- the cards
const gcls = g => g === 'S+' ? 'Sp' : g, gpic = (g, k) => { const c = pic('stamps', 'stamp_' + (g === 'S+' ? 'Splus' : g), k); if (c) return c; const e = document.createElement('span'); e.className = 'fx-g ' + gcls(g); e.textContent = g; return e; };
function card(F, html, cls = '') { const o = document.createElement('div'); o.className = 'fx-over ' + cls; o.innerHTML = html; o.querySelectorAll('[data-grade]').forEach(h => h.replaceWith(gpic(h.dataset.grade, +h.dataset.k || 1))); F.el.appendChild(o); return o; }
const ask = (F, o) => new Promise(ok => o.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Snd.wake(); Snd.play('tap', { vol: .8 }); o.remove(); ok(b.dataset.go); })));
function startCard(F) {
  const I = F.info, cap = capOf(I.kind, F.step);
  return ask(F, card(F, `<div class="fx-sign">${esc(I.title)}</div><div class="fx-card"><p>${esc(F.job || I.blurb)}</p><ol class="fx-steps">${I.steps.map((s, i) => `<li><i>${i + 1}</i><span>${esc(s)}</span></li>`).join('')}</ol>
    <div class="fx-best"><b data-grade="${cap}" data-k="1"></b><span>${I.best ? esc(typeof I.best === 'function' ? I.best(F.o.level || 0) : I.best) : `Best you can do ${esc(I.withKit[F.kit])}. ${esc(I.next[F.kit])}`}</span></div>
    <button class="btn green fx-big" data-go="go">${esc(I.go || 'Get to work')}</button><button class="fx-link" data-go="quit">Not today</button></div>`));
}
const pauseCard = F => ask(F, card(F, `<div class="fx-card"><h2>Taking a break</h2><p>${esc(F.info.pause || 'Nothing moves until you get back.')}</p><button class="btn green fx-big" data-go="go">Back to work</button><button class="btn navy fx-mid" data-go="hand">I'm ${F.left ? 'right' : 'left'}-handed</button><button class="btn red fx-mid" data-go="quit">Leave it for now</button></div>`));
async function stampCard(F, R) {
  const locked = R.grade === R.cap && R.cap !== 'S+', say = F.say && F.say(R.grade, R), f = say && (say.face || say.who && face(say.who));
  const o = card(F, `<div class="fx-card"><h2>${esc((R.fix === 'broken' && F.info.undone) || F.info.done || 'Finished')}</h2><div class="fx-stampbox"></div>
    ${F.info.best ? '' : locked ? `<div class="fx-cap"><b>Best you can do ${esc(F.info.withKit[F.kit])}.</b> ${esc(F.info.next[F.kit])}</div>` : `<div class="fx-cap">Best you can do ${esc(F.info.withKit[F.kit])}: <b>${R.cap}</b></div>`}
    ${R.rows.map(r => `<div class="fx-row"><span${r[1] === '' ? ' style="text-align:left"' : ''}>${esc(r[0])}</span>${r[1] === '' ? '' : `<u></u><b>${esc(r[1])}</b>`}</div>`).join('')}
    ${say ? `<div class="fx-say"><i></i><span>${esc(say.text)}</span></div>` : ''}<button class="btn green fx-big" data-go="done">${esc(F.doneLabel || 'Done')}</button>${F.o.again === false ? '' : '<button class="btn gold fx-mid" data-go="again">Go again</button>'}</div>`);
  if (say) { const i = o.querySelector('.fx-say i'); if (f) i.replaceWith(f); else i.remove(); }
  let ink = gpic(R.grade, 3); const b = o.querySelector('.fx-stampbox'), st = pic('stamps', 'stamper', 3); ink.classList.add('fx-ink', gcls(R.grade)); b.appendChild(ink); if (st) { st.classList.add('fx-stamper'); b.appendChild(st); }
  const done = ask(F, o), T = F.rm || F.quick ? 0 : 1, all = o.querySelector('.fx-card'); if (all.scrollHeight > all.clientHeight + 2) { const s = gpic(R.grade, 2); s.className = ink.className; ink.replaceWith(s); ink = s; b.style.height = '88px'; }      // a long card on a small phone: a smaller stamp, so the buttons stay on it
  setTimeout(() => { if (st && T) st.classList.add('go'); setTimeout(() => { ink.classList.add('on'); if (T) { const k = o.querySelector('.fx-card'); k.style.animation = 'none'; void k.offsetWidth; k.style.animation = ''; k.classList.add('fx-thud'); } Snd.play('stamp'); Snd.play('stamp2', { vol: .8 }); buzz(R.grade === 'F' ? [40, 60, 40] : 35); }, T * (st ? 330 : 120)); }, T * 380);
  return done;
}

// ---------------------------------------------------------------- running a job
let cssDone = null;
const css = () => cssDone || (window.__fixcss ? Promise.resolve() : 0) || (cssDone = new Promise(ok => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'css/fix.css'; l.onload = l.onerror = ok; document.head.appendChild(l); }));
export async function ready() { await Promise.all([css(), sheet('stamps', 'assets/fix/stamps'), people(), document.fonts && document.fonts.load ? document.fonts.load('21px KP').catch(() => {}) : null]); Snd.load(SFX); }

// The bottom of a phone belongs to the phone: a swipe up from there closes the app. Nothing anybody has to touch is lower than 90 of the screen's own pixels,
// and no drag has to start lower than 120. LIFT is how far each game is raised to keep to that, [on a short phone (640), on a tall one (844)]. A game that isn't here didn't need it
export const LIFT = { wallpaper: [68, 62], shingles: [32, 0], demolition: [68, 60], breaker: [86, 74], driveway: [60, 56], cabinets: [60, 56], couch: [58, 52], pipes: [66, 54], windows: [82, 74], patch: [104, 98], tile: [84, 78], moving: [94, 78], lights: [56, 34], mow: [70, 64], floor: [94, 78], keys: [30, 24], powerwash: [60, 56], burner: [80, 58], faucet: [58, 4], fridge: [78, 68], tv: [28, 18], foam: [20, 10], stickdoor: [70, 62], ac: [6, 0] };
export const lift = (id, h) => { const L = LIFT[id]; return L ? Math.min(h * .2, L[0] + (L[1] - L[0]) * clamp((h - 640) / 204, 0, 1)) : 0; };
export function fitTo(G, id, w, h, st = 0, sb = 0) { const L = lift(id, h), k = Math.min(w / 130, (h - L) / 226); G.k = k; G.AW = w / k; G.AH = h / k; G.top = st / k; G.bottom = G.AH - Math.max(sb, L) / k; return G; }
// play(game, { root, kit: 0..2, seed, left, reduceMotion, sound, say(grade, result) -> { who, text }, job, again: false to leave out "Go again", ...what the game wants })
// -> { grade, cap, q, rows, quitAt, again, ...the game's own result }. Quit on the start card costs nothing (quitAt 'start').
const LOW_ONLY = new Set(['roaches', 'furnace', 'ducts', 'burner']);
export async function play(game, o = {}) { Snd.plain = !!(game.info && game.info.plain);
  await ready(); if (game.load) await game.load(); if (game.info.ghost) await sheet('wall', 'assets/fix/wallpaper');      // the pointing hand is on that sheet
  const test = o.test || null, F = { info: game.info, kit: clamp(o.kit || 0, 0, 2), left: !!o.left, rm: !!o.reduceMotion, quick: !!(test && test.quick), say: o.say, job: o.job, doneLabel: o.doneLabel, o };
  F.step = o.step != null ? o.step : KITS[F.kit].step; Snd.at = game.info.id; Snd.on = o.sound !== false || !!globalThis.SlumMix && Snd.lv('music') > 0;      // the effects can be all the way down and the songs still up
  const el = F.el = document.createElement('div'); el.className = 'fx' + (F.rm ? ' fx-rm' : ''); el.innerHTML = '<canvas></canvas><div class="fx-safe"></div>'; o.root.appendChild(el);
  const cv = el.querySelector('canvas'), c = cv.getContext('2d'), safe = el.querySelector('.fx-safe');
  const G = F.G = { AW: 130, AH: 260, top: 0, bottom: 260, s: 3, k: 3 };
  const fit = () => { const w = el.clientWidth || 390, h = el.clientHeight || 844, dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; const cs = getComputedStyle(safe); fitTo(G, game.info.id, w, h, parseFloat(cs.paddingTop) || 0, parseFloat(cs.paddingBottom) || 0); G.s = G.k * dpr; };
  fit();
  // (Rook) the phone's bars come and go, also while the start card or the pause card is up: fit again whenever the room really changes, not only on a resize while playing
  let fitW = el.clientWidth, fitH = el.clientHeight, refit = null; const sized = () => { if (!refit || (el.clientWidth === fitW && el.clientHeight === fitH) || !el.clientHeight) return; fitW = el.clientWidth; fitH = el.clientHeight; refit(); };
  const ro = window.ResizeObserver ? new ResizeObserver(sized) : null, eye = setInterval(sized, 400); if (ro) ro.observe(el);
  const seed = o.seed != null ? o.seed >>> 0 : (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const first = o.first != null ? !!o.first : !!game.info.ghost && !new Ghost(game.info.id, null, F).seen('first') && (!LOW_ONLY.has(game.info.id) || !(o.level > 0));      // nobody's played this one yet: the four of batch 2 start small
  // (Rook 2026-12-23) nothing marks 'first' as seen, so these four played their small start at every level: now only at the lowest, so levels 2 and 3 grow as built
  const sim = F.sim = new game.Sim(Object.assign({}, o, { first, seed, kit: F.kit, step: F.step, G })), v = F.v = new game.View(sim, F), ghost = F.ghost = game.info.ghost && v.show ? new Ghost(game.info.id, v, F) : null;
  let dead = false, running = false, last = 0, raf = 0, ptr = null; v._fing = null; const off = [], on = (t, e, f, p) => { t.addEventListener(e, f, p); off.push(() => t.removeEventListener(e, f, p)); };
  const draw = () => { c.setTransform(G.s, 0, 0, G.s, 0, 0); c.imageSmoothingEnabled = false; v.draw(c); if (ghost && running) ghost.draw(c); };
  const at = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / G.k, (e.clientY - b.top) / G.k]; };
  const close = () => { dead = true; running = false; clearInterval(eye); if (ro) ro.disconnect(); Snd.hush(); cancelAnimationFrame(raf); clearTimeout(raf); off.forEach(f => f()); el.remove(); };
  refit = () => { fit(); if (v.layout) v.layout(); draw(); };
  try {
    draw(); if (test && test.onView) test.onView(v, sim, F, draw);
    if (!(test && test.skipIntro) && await startCard(F) === 'quit') { close(); return { quitAt: 'start' }; }
    Snd.wake(); if (v.begin) v.begin();
    const quit = await new Promise((ok, no) => {
      let ended = 0, paused = false; const next = () => { raf = test ? setTimeout(() => frame(performance.now()), 16) : requestAnimationFrame(frame); };
      const frame = now => { if (!running || dead) return; try { const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; if (test && test.auto) test.auto(v, sim, dt); v.step(dt); if (ghost) ghost.step(dt); draw(); if (sim.over) { ended += dt; if (ended > (v.outro || .9) && (ended > (v.outro || .9) + 3 || !(unread(v) > 0))) { running = false; ok(false); return; } } next(); } catch (e) { running = false; no(e); } };
      const go = () => { if (running || dead) return; running = true; last = performance.now(); next(); };
      F.pause = async () => { if (paused || dead || sim.over) return; paused = true; running = false; Snd.hush(); cancelAnimationFrame(raf); clearTimeout(raf); if (ptr != null) { if (ghost) ghost.touch(false); v.up(ptr[1], ptr[2], true); ptr = null; v._fing = null; Snd.hush(); } const a = await pauseCard(F); paused = false; if (dead) return; if (a === 'quit') return ok(true); if (a === 'hand') { F.left = !F.left; try { localStorage.setItem('sl_fix_left', F.left ? '1' : ''); } catch (e) {} draw(); return F.pause(); } go(); };
      const lost = () => { const p = ptr; ptr = null; v._fing = null; if (ghost) ghost.touch(false); if (p && running) v.up(p[1], p[2], true); };      // a finger the phone forgot to say was lifted
      on(cv, 'pointerdown', e => { if (!running) return; if (ptr) { if (!e.isPrimary) return; lost(); } e.preventDefault(); Snd.wake(); const [x, y] = at(e); if (y < G.top + 17 && x < 20) { Snd.play('tap'); F.pause(); return; } try { cv.setPointerCapture(e.pointerId); } catch (x) {} ptr = [e.pointerId, x, y]; if (ghost) ghost.touch(true); v._fing = [x, y]; v.down(x, y); });
      on(cv, 'pointermove', e => { if (!running || !ptr || ptr[0] !== e.pointerId) return; e.preventDefault(); const [x, y] = at(e); ptr[1] = x; ptr[2] = y; v._fing = [x, y]; v.move(x, y); });
      const up = e => { if (!ptr || ptr[0] !== e.pointerId) return; const p = ptr; ptr = null; v._fing = null; if (ghost) ghost.touch(false); if (running) v.up(p[1], p[2], e.type === 'pointercancel'); }; on(window, 'pointerup', up); on(window, 'pointercancel', up); on(cv, 'lostpointercapture', e => { if (ptr && ptr[0] === e.pointerId) lost(); });
      on(document, 'visibilitychange', () => { if (document.hidden && !test) { Snd.hush(); F.pause(); } }); on(window, 'pagehide', () => { Snd.hush(); F.pause(); }); on(window, 'keydown', e => { if (e.key === 'Escape') F.pause(); });
      on(window, 'resize', refit);
      go();
    });
    if (quit) { close(); return { quitAt: 'middle' }; } if (ghost) ghost.done();
    Snd.hush(true); const s = sim.score(), R = Object.assign({}, s, { grade: gradeOf(game.info.kind, F.step, s.q, s.mistakes), cap: capOf(game.info.kind, F.step), quitAt: null, kit: F.kit, seed });
    R.again = (await stampCard(F, R)) === 'again'; close(); return R;
  } catch (e) { close(); throw e; }
}
// the pause button and the step pips along the top, the same in every game
export function hud(c, F, title, n, of) {
  const t = F.G.top; c.fillStyle = '#22285a'; c.fillRect(0, 0, F.G.AW, t + 16); c.fillStyle = INK; c.fillRect(0, t + 16, F.G.AW, 1);
  box(c, 3, t + 2, 14, 12, '#fdf3d8'); c.fillStyle = INK; c.fillRect(7, t + 5, 2, 6); c.fillRect(11, t + 5, 2, 6);
  text(c, title, 21, t + 11, { px: 8.9, color: '#ffe9a0' });
  for (let i = 0; i < of; i++) { const x = F.G.AW - 5 - (of - i) * 9; box(c, x, t + 5, 7, 6, i < n ? '#4fb35a' : i === n ? '#f5c542' : '#3b4280'); }
}
// sounds: Kelly's picks of 2026-12-23 are in here (apply_sounds.py)
