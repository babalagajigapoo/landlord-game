// Lights and Music: a night in the booth at the club. Mabel's own stage runs on top, the same pieces and the same size as the side view; the booth is underneath, under your thumb.
// Hold: the lamp's shut and swings after your thumb. Let go on the beat: the light's on. The show without pictures is booth_sim.js. The words are data/shift/booth.json.
// Everything the beat does can be seen, so it plays the same with the sound off. Everybody on the stage is a grown-up in full costume the whole time.
import { Job, STRIP, clamp, ease, INK, Snd, buzz, box, text, wrap, spr } from './repair.js';
import { disc as DISC } from './pix.js';
const disc = (c, x, y, r, col) => DISC(c, x, y, r, r, col), line = (c, x, y, X, Y, col, w) => { const n = Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y))) || 1; c.fillStyle = col; for (let i = 0; i <= n; i++) c.fillRect(Math.round(x + (X - x) * i / n - w / 2), Math.round(y + (Y - y) * i / n - w / 2), w, w); };
import { sheet, has } from './frame.js';
import { POLES, NAMES, SONGS, WING, LEFT, P, Sim } from './booth_sim.js';
import { stamp, line as told, load as wordsFor } from './words_shift.js';
export { Sim } from './booth_sim.js';
let A = null, BG = null, bgFor = '';
export const SOUNDS = ['song_slow', 'song_ragtime', 'song_funk', 'song_jazzhop', 'needle_up', 'needle_down', 'pole_ring', 'back_door_open', 'door_close_B', 'mug_down', 'cheer_small_B', 'cheer', 'clap_small', 'clap_big', 'clap_stand', 'lamp_slide', 'switch', 'thump', 'paper', 'flap', 'fog_hiss'];
export const load = async () => { Snd.load(SOUNDS); await wordsFor(['booth']); fill(); A = await sheet('club', 'assets/biz/club_view'); };
const bg = season => { if (bgFor === season) return; bgFor = season; const i = new Image(); i.onload = () => { BG = i; }; i.src = new URL('../../assets/biz/club_' + season + '_night.png', import.meta.url).href; };
// every word on the start card, in the strip and on the pops is in data/shift/booth.json
const H = (k, name) => told('booth', 'hints', k, name && { name });
export const info = { id: 'booth', title: 'Lights and Music', kind: 'day', ghost: true, steps: [] };
const fill = () => { const s = k => told('booth', 'start', k); Object.assign(info, { go: s('go'), done: s('done'), undone: s('done'), best: s('best'), blurb: s('blurb'), pause: s('pause'), steps: [s('step1'), s('step2'), s('step3')] }); };
export const cardFor = () => fill();
const COL = { celestia: ['blue', 'purple'], raven: ['red', 'purple'], sunshine: ['yellow', 'green'], mercedes: ['blue', 'green'], diamond: ['pink', 'purple', 'blue'] }, CANS = ['red', 'blue', 'green', 'pink', 'yellow', 'purple'];
const LABEL = { celestia: '#8fb4f0', raven: '#c0385a', sunshine: '#f5c542', mercedes: '#3fb8a8', diamond: '#ff8ac0' };
const CROWD = ['ruben', 'leroy', 'thelma', 'dolores', 'eugene'];
// what each step looks like
const STEP = { idle: 'celestia_idle', arms: 'celestia_land', spin: { sunshine: 'sunshine_spin', raven: 'raven_spin' }, wave: 'sunshine_wave', card: 'mercedes_card', pose: 'diamond_pose', reveal: 'diamond_reveal', climb: { celestia: 'celestia_climb', mercedes: 'mercedes_climb' }, bow: { celestia: 'celestia_land', sunshine: 'sunshine_wave', mercedes: 'mercedes_card', diamond: 'diamond_reveal', raven: 'raven_spin' } };

export class View extends Job {
  constructor(sim, F) {
    super(sim, F, sim.prog.length); this.outro = 1.4; bg(F.o.season || 'fall'); this.q = []; this.ones = []; this.fx = []; this.crowd = CROWD.concat(this.r.mix(['pat_a', 'pat_b', 'pat_c', 'pat_d', 'pat_e', 'pat_f']).slice(0, 2)); this.clapT = 0; this.standT = 0; this.sign = 0; this.spin = 0; this.words = F.o.words && F.o.words.say ? F.o.words : { say: () => null }; this.mc = document.createElement('canvas').getContext('2d'); this.pulse = 0; this.show_ = 0; this.partyT = 0; this.hits = 0; this.ring = null; this.lay();
  }
  layout() { this.lay(); }
  lay() {
    const G = this.G, L = this.F.left; this.ry = G.top + 17 + STRIP; this.rh = 82; this.A = this.ry + this.rh; this.B = G.bottom - 30; this.ox = Math.round((G.AW - 130) / 2); this.railY = this.A + 28; const d0 = this.A + 43, D = this.B - d0; this.R = Math.round(clamp(D / 2 - 3, 15, 24)); this.cy = Math.round(d0 + D / 2); this.recX = L ? this.R + 12 : G.AW - this.R - 12; this.d0 = d0; this.side = L ? -1 : 1;
  }
  X(x) { return x - LEFT + this.ox; } Y(y) { return y - 22 + this.ry; }
  W(x) { return x + LEFT - this.ox; }
  // the lamp goes a bit further than your thumb, so nobody has to reach the edge of the phone. thumb: the other way around
  aimAt(x) { const m = this.G.AW / 2; return this.W(m + (x - m) * 1.2); } thumb(x) { const m = this.G.AW / 2; return m + (this.X(x) - m) / 1.2; }
  // ---------------------------------------------------------------- the thumb
  down(x, y) {
    const s = this.sim; if (s.over || y < this.ry) return;
    if (s.ph === 'wait') { this.hold = { k: 'rec' }; if (y > this.A) { if (s.start('you')) this.drain(); } return; }
    this.hold = { k: 'lamp' }; s.press(this.aimAt(x)); Snd.play('switch', { vol: .3 });
  }
  move(x) { if (this.hold && this.hold.k === 'lamp') this.sim.pull(this.aimAt(x)); }
  up(x, y, lost) { const h = this.hold; this.hold = null; if (h && h.k === 'lamp') { if (lost) { this.sim.held = false; this.sim.want = null; return; } this.sim.let(); this.drain(); } }
  // ---------------------------------------------------------------- what happened, and what it sounds like
  hear([k, a]) {
    const s = this.sim;
    if (k === 'intro') { this.partyT = 0; this.tellq(a); if (s.k) Snd.play('paper', { vol: .5 }); }
    if (k === 'music') { Snd.play('needle_down', { vol: .6 }); this.playSong(); if (s.d.id === 'sunshine') this.later('sunshine_on', 7); buzz(10); }
    if (k === 'beat') { this.pulse = 1; this.bn = a; }
    if (k === 'hit') {
      const { g, why, x } = a, X = this.X(x), y = this.Y(40);
      if (g === 1) { this.hits++; Snd.play('pole_ring', { vol: .45 }); this.bits.burst(10, X, this.Y(56), i => ({ vx: Math.cos(i * .63) * 42, vy: Math.sin(i * .63) * 34, g: 0, drag: 3, life: .45, w: 2, h: 2, c: i % 2 ? '#fff' : '#ffe14a' })); this.throw1(0, x); this.clapT = Math.max(this.clapT, .5); if (s.run && s.run % 5 === 0) { this.pop(H('row', s.run), X, y, '#ffe14a', 1.2); Snd.play('cheer_small_B', { vol: .5 }); this.clapT = 1.4; } else this.pop(H('on'), X, y, '#ffe9a0', .6); buzz(12); }
      else if (g) { this.throw1(0, x); this.pop(H(why), X, y, '#fff', .8); } else { this.pop(H(why), clamp(X, 24, this.G.AW - 24), y, '#ff9a8a', .9); buzz(24); }
      if (a.m.a === 'card') { this.fly('card', x + 4, 3); if (g && !this.cd && s.level >= 0) { this.cd = 1; this.tellq('cards'); } }
    }
    if (k === 'landed') { this.clapT = 2; Snd.play(a.share > .6 ? 'clap_big' : 'clap_small', { vol: .8 }); if (a.share > .75) this.standT = 1.6; if (s.k === s.prog.length - 1 && !s.help) this.later('closing', 1); else if (a.id === 'raven') this.later('after_raven', .8); }
    if (k === 'cape') { Snd.play('flap'); this.tellq('cape', 1); }
    if (k === 'dark') { Snd.play('thump'); this.lines = null; this.talk = null; this.pops = []; buzz([30, 30, 30]); } if (k === 'gary') Snd.play('back_door_open', { vol: .7 });
    if (k === 'back') {
      if (a === 'norris' || a === 'soon' || a === 'wide') { this.pop(H('back_' + a), this.G.AW / 2, this.Y(46), '#fff', 1.6); Snd.play('switch'); Snd.play('clap_small', { vol: .6 }); this.clapT = 1; return; }
      const G = a === 'gary'; this.partyT = G ? 4.6 : a === 'big' ? 3 : 2; this.standT = this.partyT; this.clapT = this.partyT; Snd.play(G ? 'clap_stand' : 'clap_big'); Snd.play('cheer', { vol: G ? .9 : .7 }); const x = G ? s.gary.x : s.d.x; for (let i = 0; i < (G ? 16 : 10); i++) this.throw1(i * .09, x); this.pop(H('back_' + a), this.G.AW / 2, this.Y(40), '#ffe14a', 1.8); if (G) { this.sign = 5; this.tellq('gary', 1); } buzz([20, 40, 20, 40, 40]);
    }
    if (k === 'wave') Snd.play('mug_down', { vol: .7 });
    if (k === 'end') { this.clapT = 2; Snd.play('clap_big'); }
  }
  throw1(delay, x) { const c = this.r.int(0, 6), y = 104; this.ones.push({ st: 'up', t: -delay, i: this.ones.length % 12, x0: this.W(14 + c * 17), y0: y - 14, x1: x + this.r.span(-26, 26), y1: this.r.span(70, 76), f: this.r.int(0, 1) }); }
  fly(k, x, n) { for (let i = 0; i < n; i++) this.fx.push({ k, t: -i * .14, x0: x + this.r.span(-3, 3), y0: 50, x1: this.W(this.r.span(16, 116)), y1: 92, secs: 1.7 + this.r() * .6, f: i }); }
  // ---------------------------------------------------------------- the song. It's started by hand so a loop is always whole bars, and the show keeps time with what's coming out of the phone
  playSong() {
    const s = this.sim, S = Snd, [n, bpm, one, a, b] = SONGS[s.d.id]; this.song = null; const old = S.loops.booth_song; if (old) { try { old.g.gain.setTargetAtTime(0, S.ctx.currentTime, .02); old.s.stop(S.ctx.currentTime + .1); } catch (e) {} delete S.loops.booth_song; }
    if (!S.on || !S.ctx || !S.buf[n] || S.ctx.state !== 'running') return; S.vol(); const src = S.ctx.createBufferSource(), g = S.ctx.createGain(), len = b - a; src.buffer = S.buf[n]; src.loop = true; src.loopStart = a; src.loopEnd = b; g.gain.value = 0; src.connect(g); g.connect(S.to('booth_song')); const sp = 60 / bpm; let at = one + s.beat * sp; while (at >= b) at -= len; src.start(0, at); this.song = S.loops.booth_song = { s: src, g, t0: S.ctx.currentTime, b0: s.beat, sp }; this.volume();
  }
  volume() { const L = this.song, s = this.sim; if (!L) return; const v = s.dark && s.dark.on && !s.dark.done ? 0 : this.partyT > 0 ? .5 : .36; if (v !== L.v) { L.v = v; L.g.gain.setTargetAtTime(v, Snd.ctx.currentTime, v ? .015 : .02); } }
  keepTime() {
    const s = this.sim; if (s.ph !== 'act') { if (this.song) { const L = this.song; L.g.gain.setTargetAtTime(0, Snd.ctx.currentTime, .12); try { L.s.stop(Snd.ctx.currentTime + .8); } catch (e) {} delete Snd.loops.booth_song; this.song = null; } return; }
    if (!Snd.on || !Snd.ctx || Snd.ctx.state !== 'running') return; if (!this.song || Snd.loops.booth_song !== this.song) { if (Snd.buf[SONGS[s.d.id][0]]) this.playSong(); return; }
    const c = Snd.ctx, L = this.song, lat = clamp((c.baseLatency || 0) + (c.outputLatency || 0), 0, .25), heard = L.b0 + (c.currentTime - L.t0 - lat) / L.sp, e = (heard - s.beat) * L.sp; if (c.currentTime - L.t0 < lat + .1) return; if (Math.abs(e) > .3) return this.playSong(); s.nudge = clamp(e * .08, -.003, .003); this.volume();
  }
  later(k, s) { this.q.push([k, this.t + s]); }
  tellq(key, now) {
    if (this.lines && this.lines.length && !now) return; const L = this.words.say(key); if (!L) return; const G = this.G; this.lines = [];
    for (const [who, s] of L) { const W = q => wrap(this.mc, q, G.AW - 31, 7.111); let cur = ''; const out = q => { const w = W(q); for (let i = 0; i < w.length; i += 2) this.lines.push([who, w.slice(i, i + 2).join(' ')]); }; for (const q of s.match(/[^.?!]+[.?!]+["”]?\s*|[^.?!]+$/g) || [s]) { const n = (cur + q).trim(); if (cur && W(n).length > 2) { out(cur.trim()); cur = q; } else cur += q; } if (cur.trim()) out(cur.trim()); } this.page();
  }
  page() { const q = this.lines.shift(); if (!q) { this.talk = null; return; } this.face = this.head(q[0]); this.talk = { s: q[1], key: q[0], t0: this.t, end: this.t + 1 + q[1].length * .036 }; }
  head(id) { this.heads = this.heads || {}; if (id in this.heads) return this.heads[id]; if (!has('club', id + '_idle_0')) return (this.heads[id] = null); const c = document.createElement('canvas'); c.width = c.height = 16; const f = A.frames[id + '_idle_0']; spr(c.getContext('2d'), 'club', id + '_idle_0', -Math.floor((f[2] - 16) / 2), -(f[3] - 19)); return (this.heads[id] = c); }
  // ---------------------------------------------------------------- time
  step(dt) {
    const s = this.sim, now = performance.now(); if (this.wall && now - this.wall > 700) s.breathe(); this.wall = now; this.tick(dt); this.keepTime(); const x0 = s.lamp; s.step(dt); this.drain(); const v = Math.abs(s.lamp - x0) / Math.max(.001, dt); if (v > 14) Snd.grain('lamp_slide', clamp(v / 170, .1, .6), { vol: .4 });
    this.pulse = Math.max(0, this.pulse - dt * 4); this.clapT -= dt; this.standT -= dt; this.sign -= dt; this.partyT -= dt; this.volume(); this.shown = this.shown == null ? s.crowd : this.shown + clamp(s.crowd - this.shown, -dt * 90, dt * 90); if (s.ph === 'act') this.spin += dt * 3.4;
    if (this.lines && this.t > (this.talk ? this.talk.end : 0)) this.page(); for (const q of this.q) if (this.t > q[1]) { q[2] = 1; if (!s.dark) this.tellq(q[0]); } this.q = this.q.filter(q => !q[2]);
    for (const o of this.ones) { o.t += dt; if (o.st === 'up' && o.t > .6) { o.st = 'floor'; o.t = 0; } else if (o.st === 'floor' && o.t > 2.2) o.x = 1; } this.ones = this.ones.filter(o => !o.x); for (const f of this.fx) f.t += dt; this.fx = this.fx.filter(f => f.t < f.secs);
  }
  // ---------------------------------------------------------------- the pointing hand
  show() {
    const s = this.sim; if (s.over) return null; if (s.ph === 'wait') return s.phT > .5 ? { step: 'rec', id: 'rec' + s.k, tap: true, wait: 2.5, path: [[this.recX, this.cy]] } : null;
    const m = s.up; if (m) return { step: 'lamp', id: 'lamp', live: true, wait: 4, sp: 55, path: [[this.thumb(s.lamp), this.railY + 10], [this.thumb(P(m.p)), this.railY + 10]] }; return null;
  }
  hint() {
    const s = this.sim, n = s.d && NAMES[s.d.id]; if (s.ph === 'end' || !s.d) return ''; if (s.ph === 'wait') return H('wait', n); const q = s.dark;
    if (q) { if (q.done) return ''; if (!q.on) return H('full'); return H(s.held ? 'dark_hold' : 'dark'); } if (s.k === 0 && s.level < 2 && s.d.i < 6) return H(s.held ? 'now' : 'first'); if (s.N.miss + s.N.wide > 2 && s.run === 0) return H('ahead'); return '';
  }
  // ---------------------------------------------------------------- the stage
  pc(c, n, x, y, o) { return spr(c, 'club', n, Math.round(this.X(x)), Math.round(this.Y(y)), o); }
  at(c, n) { const p = A.at[n]; if (p) this.pc(c, n, p[0], p[1]); }
  fr(n, t, how, secs) { const q = A.anims[n]; if (!q) return A.frames[n] ? n : n + '_0'; const L = q.frames, N = L.length, i = Math.floor(Math.max(0, t) * q.fps); return L[how === 'fit' ? clamp(Math.floor(t / Math.max(.01, secs) * N), 0, N - 1) : how === 'last' ? Math.min(N - 1, i) : this.rm ? 0 : i % N]; }
  body(c, n, x, y = 68) { const f = A.frames[n]; if (!f) return; if (f[2] > 30) this.pc(c, n, Math.round(x) - 20, y - 51); else this.pc(c, n, Math.round(x) - Math.floor(f[2] / 2), y - f[3] + 1); }
  shade(c, x) { c.fillStyle = 'rgba(12,8,24,.4)'; c.fillRect(Math.round(this.X(x)) - 5, this.Y(67), 11, 2); }
  name(a) { const n = STEP[a]; return n && typeof n === 'object' ? n[this.sim.d.id] : n; }
  look(a, u, id) {      // one frame of a step: it hits its shape right on the beat and holds it
    let n = this.name(a) || id + '_idle'; if (this.sim.cape && id === 'raven') return 'raven_nocape_' + (this.rm ? 1 : Math.floor(Math.max(0, this.t) * 9) % 4); const q = A.anims[n]; if (!q) return id + '_idle_0'; const N = q.frames.length; if (a === 'spin') return q.frames[this.rm ? 0 : Math.floor(this.t * 12) % N]; return q.frames[u > -.12 && u < .9 ? N - 1 : this.rm ? 0 : Math.floor(this.t * 4) % N];
  }
  dancer(c) {
    const s = this.sim, d = s.d; if (!d || s.ph === 'end') return; const id = d.id, bare = s.cape && id === 'raven' ? 'raven_bare' : id; if (s.ph === 'wait') return; this.shade(c, d.x); const hop = this.rm ? 0 : Math.round(this.pulse * 1.4);
    if (d.st === 'walk') return this.body(c, this.fr(bare + '_walk_' + d.dir, this.t * 1.6), d.x); if (d.st === 'gone') return;
    if (d.st === 'climb') { const L = A.anims[id === 'celestia' && d.u > .45 ? 'celestia_spin_down' : this.name('climb')].frames; return this.body(c, L[Math.floor(this.t * (this.rm ? 0 : 6)) % L.length], d.x); }
    const n = this.look(d.a, d.u == null ? 9 : d.u, id); this.body(c, n, d.x, n.startsWith('raven_nocape') ? 68 + 17 : 68 - hop);
  }
  garyDraw(c) { const g = this.sim.gary; if (!g) return; this.shade(c, g.x); const t = g.t, n = g.st === 'walk' ? this.fr('gary_walk_left', this.t) : g.st === 'stand' ? 'gary_idle_0' : g.st === 'caught' ? 'gary_talk_0' : g.st === 'wave' ? this.fr('gary_wave', t) : g.st === 'round' ? this.fr('gary_round', t) : this.fr('gary_walk_right', this.t); this.body(c, n, g.x); }
  room(c) {
    const s = this.sim, G = this.G, d = s.d, g = s.gary, t = this.rm ? 0 : this.t, q = s.dark, dark = q && q.on && !q.done, party = this.partyT > 0, on = s.ph === 'act' && !dark; c.save(); c.beginPath(); c.rect(0, this.ry, G.AW, this.rh); c.clip(); const [jx, jy] = this.jolt(); c.translate(jx, jy);
    c.fillStyle = '#241c28'; c.fillRect(0, this.ry, G.AW, this.rh); if (BG) c.drawImage(BG, this.X(0), this.Y(-84)); if (!A) { c.restore(); return; }
    for (const n of ['curtain', 'high_window', 'truss', 'disco_ball']) this.at(c, n); const cols = party ? CANS : d && on ? COL[d.id] : [], beatOn = this.pulse > .35; POLES.forEach((x, i) => this.pc(c, 'can_' + CANS[i] + '_' + (cols.includes(CANS[i]) && (beatOn || party) ? 'on' : 'off'), x - 3, 24)); this.at(c, g && (g.st === 'walk' || g.st === 'off') ? 'back_door_open' : 'back_door_closed'); const foggy = d && d.id === 'diamond' && s.ph === 'act'; this.at(c, foggy ? 'fog_machine_on' : 'fog_machine_off');
    for (const x of POLES) this.pc(c, 'pole', x - 2, 21); this.at(c, s.cape ? this.fr('fan_cape', t) : this.fr('fan', t));
    for (const o of this.ones) if (o.st === 'floor') this.pc(c, 'one_' + o.f, o.x1 - 2, o.y1 - 2); if (!dark) { this.garyDraw(c); this.dancer(c); }
    if (!party) this.at(c, 'house_down'); for (const k of cols) if (beatOn || party) this.at(c, 'wash_' + k); if (foggy && !dark) this.at(c, this.fr('fog_2', t));
    if (dark) this.blackout(c); else this.light(c, party); if (party) { this.at(c, this.fr('disco', t)); this.at(c, this.fr('disco_glint', t)); }
    if (!dark) this.marks(c, foggy);
    for (const f of this.fx) if (f.t >= 0) { const u = f.t / f.secs; this.pc(c, f.k + '_' + Math.floor(f.t * 8 + f.f) % 4, f.x0 + (f.x1 - f.x0) * u + Math.sin(f.t * 5 + f.f) * 3 - 2, f.y0 + (f.y1 - f.y0) * u); }
    this.audience(c, dark); for (const o of this.ones) if (o.t >= 0 && o.st === 'up') { const u = clamp(o.t / .6, 0, 1); this.pc(c, 'one_' + (this.rm ? 0 : Math.floor(o.t * 8) % 2), o.x0 + (o.x1 - o.x0) * u - 2, o.y0 + (o.y1 - o.y0) * u - Math.sin(u * Math.PI) * 18); }
    c.restore(); c.fillStyle = INK; c.fillRect(0, this.A - 1, G.AW, 1);
  }
  // where the light is and how bright: shut while you hold, bright when you've just let go, low after that
  light(c, party) {
    const s = this.sim, x = Math.round(this.X(s.lamp)), up = s.d && s.d.st === 'climb' && Math.abs(s.lamp - s.d.x) < 14 ? Math.round(s.d.h * 12) : 0, y = this.Y(57 - up), top = this.Y(24), bot = this.Y(77), W = this.G.AW, r = Math.round(s.reach) + 3, h = 15, k = s.held ? 0 : s.flash > 0 ? 1 : .35;
    if (!party) { c.fillStyle = 'rgba(16,10,40,.5)'; if (!k) c.fillRect(0, top, W, bot - top); }
    if (k) for (let j = top; j < bot; j++) { const q = (j - y) / h, f = (j - this.Y(68)) / 5; let w = Math.abs(q) < 1 ? Math.round(r * Math.sqrt(1 - q * q)) : 0; if (Math.abs(f) < 1) w = Math.max(w, Math.round((r + 2) * Math.sqrt(1 - f * f))); if (!party) { c.fillStyle = 'rgba(16,10,40,.5)'; if (!w) c.fillRect(0, j, W, 1); else { c.fillRect(0, j, x - w, 1); c.fillRect(x + w + 1, j, W - x - w - 1, 1); if (k < 1) { c.fillStyle = 'rgba(16,10,40,.28)'; c.fillRect(x - w, j, w * 2 + 1, 1); } } } if (w) { c.fillStyle = 'rgba(255,246,200,' + (k < 1 ? .08 : .3) + ')'; c.fillRect(x - w, j, w * 2 + 1, 1); } }
    if (k) { c.fillStyle = 'rgba(255,246,200,' + (k < 1 ? .04 : .14) + ')'; for (let j = y; j < this.A; j++) { const u = (j - y) / (this.A - y), w = Math.round(r + (3 - r) * u); c.fillRect(x - w, j, w * 2 + 1, 1); } } else this.aim(c, x, y, r);
  }
  aim(c, x, y, r) { c.fillStyle = '#fff'; for (let i = 0; i < 16; i++) { if (i % 2) continue; const a = i / 16 * 6.283; c.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * 15) - 1, 2, 2); } c.fillStyle = 'rgba(255,255,255,.5)'; for (let j = this.Y(77); j < this.A; j += 3) c.fillRect(x, j, 1, 1); }      // shut, but you can see where it'll land
  hoop(c, x, y, r, h, col, w) { c.fillStyle = col; const N = Math.ceil(r * 7); for (let i = 0; i < N; i++) { const a = i / N * 6.283; c.fillRect(Math.round(x + Math.cos(a) * r - w / 2), Math.round(y + Math.sin(a) * h - w / 2), w, w); } }
  // the next three steps: a number on the floor, and around the first one a ring that's the size of your light exactly on the beat
  marks(c, foggy) {
    const s = this.sim, M = s.ahead(3); if (!M.length || s.ph === 'wait') return; const by = {}; M.forEach((m, i) => { if (i && foggy && this.t - (this.lastHit || 0) > .5 && s.d.i !== this.lastI) return; (by[m.p] = by[m.p] || []).push(i + 1); });
    for (const p in by) { const L = by[p], x = Math.round(this.X(P(+p))), one = L[0] === 1, w = 7 + (L.length - 1) * 7, y = this.Y(70); box(c, x - Math.ceil(w / 2) - 1, y, w + 2, 10, one ? '#ffe14a' : '#5a6090'); L.forEach((n, i) => text(c, '' + n, x - w / 2 + 3.5 + i * 7, y + 7.6, { px: 7.111, align: 'center', color: one ? INK : '#fff' })); }
    const m = M[0], x = Math.round(this.X(P(m.p))), n = s.now(m.b), y = this.Y(57), r = s.reach + 3; if (n > 1.2) return; if (Math.abs(s.d.x - P(m.p)) > 6 && !foggy) { c.globalAlpha = .4; const k = this.look(m.a, 0, s.d.id); if (!k.startsWith('raven_nocape')) this.body(c, k, P(m.p)); c.globalAlpha = 1; }
    const e = Math.max(0, n) * 24, now = Math.abs(n) <= s.hitW; this.hoop(c, x, y, r + e, 15 + e, INK, 3); this.hoop(c, x, y, r + e, 15 + e, now ? '#fff' : '#ffe14a', now ? 2 : 1);
  }
  // everything's off. Two shapes in the dark, the count, and a ring around wherever you're pointing
  blackout(c) {
    const s = this.sim, q = s.dark, W = this.G.AW, n = s.now(q.back), left = Math.ceil(n / s.spb - .02); c.fillStyle = 'rgba(8,5,20,.86)'; c.fillRect(0, this.ry, W, this.rh); c.globalAlpha = .62; this.garyDraw(c); this.dancer(c); c.globalAlpha = 1; const g = s.gary; if (g && !this.rm) { c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 3; i++) { const u = (this.t * .7 + i / 3) % 1; c.fillRect(Math.round(this.X(g.x + 8 + Math.sin(u * 6 + i) * 1.5)), Math.round(this.Y(52 - u * 9)), 1, 2); } }
    const x = Math.round(this.X(s.lamp)), y = this.Y(57), r = s.reach + 3, e = Math.max(0, n) * 14, now = Math.abs(n) <= s.hitW * 1.2; if (s.held) { this.hoop(c, x, y, r + e, 15 + e, now ? '#fff' : '#ffe14a', now ? 2 : 1); this.aim(c, x, y, r); }
    if (left > 0) for (let i = 0; i < 4; i++) { const on = 4 - i === left, X = Math.round(W / 2 - 30 + i * 20); box(c, X - 7, this.ry + 4, 15, 15, on ? '#ffe14a' : 4 - i > left ? '#6a4630' : '#2a2444'); text(c, '' + (4 - i), X + .5, this.ry + 15, { px: 10.667, align: 'center', color: on ? INK : '#8a80a8' }); } else text(c, H('dark_now'), W / 2, this.ry + 16, { px: 10.667, align: 'center', color: '#fff', edge: INK });
  }
  audience(c, dark) {
    const full = this.sim.crowd / 100, st = this.standT > 0, cl = this.clapT > 0, t = this.rm ? 0 : this.t, y = 105; this.crowd.forEach((id, i) => {
      const x = this.W(14 + i * 17), keen = full > (i * 3 % 7 + 1) / 8, up = st ? 5 : 0, b = cl ? Math.floor(t * 6 + i * .5) % 2 : keen && !this.rm && !dark ? Math.round(this.pulse * 2) : 0, Y = y - up - b; if (st && id !== 'leroy') this.pc(c, id + '_cheer_' + (Math.floor(t * 4 + i * .3) % 2), x - 12, Y - 25); if (id === 'leroy' && this.sign > 0) { const f = A.frames['leroy_sign_up_' + (Math.floor(t * 4) % 2)]; if (f) c.drawImage(A.img, f[0], f[1], f[2], 19, Math.round(this.X(x)) - 11, Math.round(this.Y(Y - 34)), f[2], 19); } this.pc(c, id + '_walk_up_0', x - 12, Y - 23);
      if (cl && !st && b) { c.fillStyle = '#fff'; const X = Math.round(this.X(x)), q = this.Y(Y - 21); c.fillRect(X - 7, q, 1, 2); c.fillRect(X + 6, q, 1, 2); }
    });
  }
  // ---------------------------------------------------------------- the booth
  booth(c) {
    const s = this.sim, G = this.G, A0 = this.A, W = G.AW, y1 = G.AH, d0 = this.d0; c.fillStyle = '#2a1c38'; c.fillRect(0, A0, W, y1 - A0); c.fillStyle = '#3b2850'; c.fillRect(0, A0, W, d0 - A0); c.fillStyle = '#5a3a2c'; c.fillRect(0, d0, W, y1 - d0); c.fillStyle = '#7a5238'; c.fillRect(0, d0, W, 2); c.fillStyle = '#4a2e24'; for (let y = d0 + 14; y < y1; y += 13) c.fillRect(0, y, W, 1); c.fillStyle = '#3c2430'; c.fillRect(0, this.B + 4, W, y1 - this.B - 4); c.fillStyle = INK; c.fillRect(0, this.B + 3, W, 1);
    // how the room feels: ten bulbs. All ten lit is a blackout
    const n = (this.shown || 0) / 10, full = s.dark && !s.dark.done; box(c, 2, A0 + 1, W - 4, 13, '#23183a'); for (let i = 0; i < 10; i++) { const on = full || i < Math.floor(n + .001), x = Math.round(W / 2 + (i - 4.5) * (W - 14) / 10), y = A0 + 7; if (on) { c.fillStyle = 'rgba(255,225,74,.28)'; c.fillRect(x - 5, y - 5, 11, 11); } disc(c, x, y, 4, INK); disc(c, x, y, 3, on ? full && !this.rm && Math.floor(this.t * 8 + i) % 2 ? '#fff' : i > 7 ? '#ff8a4a' : '#ffe14a' : '#4a3e6a'); c.fillStyle = on ? '#fff' : '#6a5c90'; c.fillRect(x - 1, y - 2, 1, 1); }
    // the rail
    const ry = this.railY + 5; c.fillStyle = INK; c.fillRect(2, ry - 2, W - 4, 5); c.fillStyle = '#9aa0b8'; c.fillRect(3, ry - 1, W - 6, 3); c.fillStyle = '#d4d8e8'; c.fillRect(3, ry - 1, W - 6, 1); for (const x of [0, W - 4]) box(c, x, ry - 5, 4, 11, '#6a7090');
    this.record(c); this.norris(c); this.lampDraw(c);
  }
  norris(c) { const x = Math.round(this.recX - (this.R + 22) * this.side), y = this.cy + 12, n = this.talking() && this.talk.key === 'norris' ? this.fr('norris_talk', this.t) : this.fr('norris_read_card', this.t); if (!has('club', n)) return; c.fillStyle = 'rgba(20,10,20,.35)'; c.fillRect(x - 6, y - 1, 12, 2); spr(c, 'club', n, x - 12, y - 23); }
  lampDraw(c) {      // it hangs off the rail and leans the way it's swinging
    const s = this.sim, x = Math.round(this.X(s.lamp)), y = this.railY, lean = this.rm ? 0 : Math.round(clamp(-s.v / 60, -3, 3)), hot = !s.held, I = INK; if (hot) { c.fillStyle = 'rgba(255,246,200,' + (s.flash > 0 ? .4 : .15) + ')'; c.fillRect(x - 4, this.A + 14, 9, 6); }
    c.fillStyle = I; c.fillRect(x - 11, y - 9, 23, 18); c.fillRect(x - 8 + lean, y - 12, 17, 4); c.fillRect(x - 13, y - 4, 27, 8); c.fillStyle = s.held ? '#7078a8' : '#5a6090'; c.fillRect(x - 10, y - 8, 21, 16); c.fillStyle = '#8890c0'; c.fillRect(x - 10, y - 8, 21, 2); c.fillStyle = hot ? '#fff3b0' : '#434870'; c.fillRect(x - 7 + lean, y - 11, 15, 3); c.fillStyle = '#434870'; for (const j of [-4, 0, 4]) c.fillRect(x - 5, y + j, 11, 1); c.fillStyle = '#c8963c'; c.fillRect(x - 12, y - 3, 2, 6); c.fillRect(x + 11, y - 3, 2, 6); c.fillStyle = I; c.fillRect(x - 4, y + 9, 9, 3); c.fillStyle = '#c8963c'; c.fillRect(x - 3, y + 9, 7, 2);
  }
  record(c) {
    const s = this.sim, R = this.R, x = this.recX, y = this.cy, id = s.d ? s.d.id : s.prog[0], go = s.ph === 'wait' && s.phT > .5; box(c, x - R - 4, y - R - 3, R * 2 + 8, R * 2 + 6, '#6e5a86'); c.fillStyle = '#8c76a8'; c.fillRect(x - R - 3, y - R - 2, R * 2 + 6, 1); disc(c, x, y, R + 1, INK); disc(c, x, y, R - 1, '#17121f'); for (const k of [.86, .72, .58]) { disc(c, x, y, R * k, '#3a3048'); disc(c, x, y, R * k - 1, '#17121f'); } disc(c, x, y, R * .42, LABEL[id] || '#8fb4f0'); disc(c, x, y, 1, '#fff');
    const a = this.rm ? .6 : this.spin; for (const b of [0, Math.PI]) { c.fillStyle = 'rgba(255,255,255,.2)'; for (let r = R * .58; r < R - 2; r++) c.fillRect(Math.round(x + Math.cos(a + b) * r), Math.round(y + Math.sin(a + b) * r), 1, 1); } c.fillStyle = INK; c.fillRect(Math.round(x + Math.cos(a) * R * .27) - 1, Math.round(y + Math.sin(a) * R * .27) - 1, 2, 2);
    const S = this.side, rr = s.ph === 'act' ? R * .72 : R + 2, px = x - S * (R + 1), py = y - R + 2, nx = x - S * rr * .88, ny = y + rr * .38; line(c, px, py, nx, ny, INK, 4); line(c, px, py, nx, ny, '#dcdff0', 2); disc(c, px, py, 3, INK); disc(c, px, py, 2, '#c8963c');
    if (go) { const b = this.rm || Math.floor(this.t * 3) % 2; c.fillStyle = '#ffe14a'; const z = R + 5 + (b ? 1 : 0); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.fillRect(x + i * z - (i > 0 ? 7 : 0), y + j * z, 8, 2); c.fillRect(x + i * z, y + j * z - (j > 0 ? 7 : 0), 2, 8); } }
  }
  draw(c) { c.fillStyle = INK; c.fillRect(0, 0, this.G.AW, this.G.AH); if (this.sim.d && this.lastI !== this.sim.d.i) { this.lastHit = this.t; this.lastI = this.sim.d.i; } this.room(c); this.booth(c); this.front(c, info.title, clamp(this.sim.k, 0, 9), this.hint()); }
}
// what's said on the card, picked by what really happened tonight
export const closing = (R, o) => { const K = []; if (R.grade === 'S') K.push('card_perfect'); if (R.grade === 'D' || R.grade === 'F') K.push('card_bad'); if (R.gary) { if (R.garyWith === 'celestia' && R.soon) K.push('card_gary_celestia'); K.push('card_gary'); } if (R.over) K.push('card_fog'); if (R.ids && R.ids.includes('raven')) K.push('card_raven'); if (R.garyCame && !R.gary) K.push('card_nogary'); if (R.q >= 68) K.push('card_good'); K.push('card_any'); const q = stamp('booth', K, o); if (!q) return null; const c = document.createElement('canvas'); c.width = c.height = 16; const f = A && A.frames[q[0][0] + '_idle_0']; if (f) spr(c.getContext('2d'), 'club', q[0][0] + '_idle_0', -Math.floor((f[2] - 16) / 2), -(f[3] - 19)); c.className = 'fx-face'; return { who: q[0][0], face: f ? c : null, text: q.map((p, i) => i ? NAMES[p[0]] ? NAMES[p[0]] + ': ' + p[1] : p[0][0].toUpperCase() + p[0].slice(1) + ': ' + p[1] : p[1]).join(' ') }; };
