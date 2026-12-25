// Voices: everybody mumbles on their own real instrument, one little note per syllable.
// speak(who, text, {voice, volume}) returns how many seconds it lasts. Nothing plays before the first tap.
const DIR = 'assets/voices/';
// at = middle note (MIDI), span = how far they wander, sps = syllables a second, wah = how much the mouth opens, fall = where a sentence ends
export const PEOPLE = {
  dot:     { inst: 'tuba',     at: 41, span: 5,  sps: 6.0, wah: .9, fall: -5, vol: 1.25, max: 12 },
  gerald:  { inst: 'clarinet', at: 58, span: 6,  sps: 6.4, wah: .5, fall: -4, vol: .8,  max: 13 },
  grandma: { inst: 'mute',     at: 68, span: 9,  sps: 6.2, wah: 1,  fall: -3, vol: 1.2, max: 13, slide: .10 },
  roni:    { inst: 'sax',      at: 54, span: 4,  sps: 5.2, wah: .7, fall: -4, vol: .75,  max: 11, slide: -.05 },
  lonnie:  { inst: 'trombone', at: 53, span: 11, sps: 8.2, wah: .8, fall: 4,  vol: .75, max: 15, slide: .08 },
  feather: { inst: 'vibes',    at: 74, span: 7,  sps: 5.0, wah: 0,  fall: 2,  vol: .8,  max: 8 },
  denise:  { inst: 'trumpet',  at: 66, span: 7,  sps: 7.4, wah: .8, fall: -2, vol: .75, max: 13 },
  bob:     { inst: 'bass',     at: 43, span: 5,  sps: 5.6, wah: 0,  fall: -5, vol: 1.0, max: 11 },
  steve:   { inst: 'banjo',    at: 62, span: 9,  sps: 8.0, wah: 0,  fall: 3,  vol: .8,  max: 14 },
  hal:     { inst: 'guitar',   at: 55, span: 7,  sps: 6.4, wah: 0,  fall: -3, vol: .9,  max: 12 }
};
const KINDS = ['trombone', 'clarinet', 'sax', 'mute', 'trumpet', 'guitar', 'rhodes', 'banjo', 'vibes', 'bass'];
// the texting voices also change how somebody talks
const MANNERS = [
  [/night owl/i, { sps: 5, span: 4, fall: -4 }], [/all caps/i, { sps: 6, span: 5, fall: -5, vol: 1 }], [/emoji/i, { sps: 8.4, span: 11, fall: 4 }],
  [/formal/i, { sps: 5.8, span: 5, fall: -4 }], [/memo/i, { sps: 6.2, span: 5, fall: -4 }], [/just .?.?k/i, { sps: 5, span: 3, max: 5 }],
  [/wall/i, { sps: 9, span: 7, max: 18 }], [/under the door|note/i, { sps: 5.4, span: 5 }], [/apolog/i, { sps: 8.6, span: 5, fall: 2 }],
  [/autocorrect/i, { sps: 7, span: 9 }], [/corporate/i, { sps: 7, span: 3, fall: -2 }], [/grandma/i, { sps: 5.6, span: 9, slide: .1 }]
];
const VOWEL = { a: 1150, e: 1700, i: 2300, o: 820, u: 620, y: 2000 };
const HOME = {}; // where each instrument sounds best
let ctx = null, bus = null, buf = null, info = null, shift = 0, loading = null, off = false, muted = false, live = [], armed = false;

function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function personFor(who, voice) {
  if (PEOPLE[who]) return PEOPLE[who];
  const h = hash(who), pick = /\binst:(\w+)/.exec(voice || ''), inst = pick && KINDS.includes(pick[1]) ? pick[1] : KINDS[h % KINDS.length], ns = info && info.notes[inst];
  if (!HOME[inst]) HOME[inst] = ns ? ns.reduce((a, n) => a + n[1], 0) / ns.length : 60;
  const p = { inst, at: HOME[inst] + ((h >>> 8) % 7) - 3, span: 5 + (h >>> 12) % 5, sps: 6 + ((h >>> 16) % 20) / 10, wah: /vibes|banjo|guitar|rhodes|bass/.test(inst) ? 0 : .7, fall: (h >>> 20) % 2 ? -4 : 2, vol: .8, max: 12 };
  for (const [re, m] of MANNERS) if (voice && re.test(voice)) Object.assign(p, m);
  return p;
}

// words to notes: one per syllable, pauses at commas and full stops, up at a question, louder in CAPS
export function plan(who, text, o = {}) {
  const p = personFor(who, o.voice), r = rng(hash(who + '|' + text)), out = [];
  const shouty = /all caps/i.test(o.voice || '') || who === 'dot';
  let t = 0, last = 0;
  const parts = String(text).replace(/\p{Extended_Pictographic}/gu, ' ha! ').match(/[^.!?…,;:\n]+[.!?…,;:]*/g) || [];
  for (const part of parts) {
    const end = (part.match(/[.!?…,;:]+$/) || [''])[0], q = end.includes('?'), ex = end.includes('!'), stop = /[.!?…]/.test(end);
    const syl = [];
    for (const w of part.match(/[\p{L}\p{N}']+/gu) || []) {
      const v = w.toLowerCase().replace(/([^aeiouy])e$/, '$1').match(/[aeiouy]+/g) || ['u'];
      const loud = !shouty && w.length > 1 && w === w.toUpperCase() && /[A-Z]/.test(w);
      v.slice(0, 4).forEach((x, i) => syl.push({ v: x[0], loud, first: i === 0 }));
    }
    for (let i = 0; i < syl.length; i++) {
      if (out.length >= p.max) return { notes: out, dur: t + .12, p };
      const s = syl[i], left = Math.min(syl.length, i + p.max - out.length) - 1 - i, tail = left === 0 && stop;
      let n = (r() - .5) * p.span + (s.first ? 1.2 : -.6) + last * .35;
      if (left < 3 && stop) n += (q ? 7 : ex ? 3 : p.fall) * (1 - left / 3);
      if (s.loud) n += 3;
      last = Math.max(-p.span, Math.min(p.span, n));
      const len = (tail ? 1.7 : .8 + r() * .45) / p.sps;
      out.push({ t, len, m: p.at + n, g: p.vol * (s.first ? 1 : .8) * (s.loud || ex ? 1.25 : 1), v: VOWEL[s.v] || 1100, slide: (p.slide || 0) + (tail && q ? .16 : 0), take: r() });
      t += len;
    }
    t += stop ? .2 : /[,;:]/.test(end) ? .1 : .03;
  }
  return { notes: out, dur: t, p };
}

export function schedule(c, dest, when, pl, volume = 1) {
  const list = info.notes[pl.p.inst], made = [];
  for (const n of pl.notes) {
    const near = list.map((x, i) => [Math.abs(x[1] - n.m) + ((i + (n.take > .5 ? 1 : 0)) % 2) * .4, x]).sort((a, b) => a[0] - b[0])[0][1];
    const s = c.createBufferSource(), g = c.createGain(), at = when + n.t;
    const rate = Math.max(.6, Math.min(1.7, Math.pow(2, (n.m - near[1]) / 12)));
    const dur = Math.min(n.len * 1.12, info.len / rate);
    s.buffer = buf; s.playbackRate.setValueAtTime(rate, at);
    if (n.slide) s.playbackRate.linearRampToValueAtTime(rate * (1 + n.slide), at + dur);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(n.g * volume, at + .006);
    g.gain.setValueAtTime(n.g * volume, at + dur * .6); g.gain.linearRampToValueAtTime(0, at + dur);
    let tail = s;
    if (pl.p.wah) { // the mouth: opens to the vowel and closes again
      const f = c.createBiquadFilter(), open = 500 + n.v * pl.p.wah;
      f.type = 'lowpass'; f.Q.value = 5 * pl.p.wah;
      f.frequency.setValueAtTime(380, at); f.frequency.linearRampToValueAtTime(open, at + dur * .4); f.frequency.linearRampToValueAtTime(450, at + dur);
      s.connect(f); tail = f;
    }
    tail.connect(g); g.connect(dest);
    s.start(at, near[0] + shift); s.stop(at + dur + .02);
    made.push(s);
  }
  return made;
}

export async function load(c) {
  const [j, b] = await Promise.all([fetch(DIR + 'voices.json').then(r => r.json()), fetch(DIR + 'voices.mp3').then(r => r.arrayBuffer())]);
  buf = await new Promise((ok, no) => { const q = c.decodeAudioData(b, ok, no); if (q && q.then) q.then(ok, no); });
  const d = buf.getChannelData(0), lim = Math.min(d.length, buf.sampleRate); let i = 0;
  while (i < lim && Math.abs(d[i]) <= .05) i++;
  shift = i < lim ? i / buf.sampleRate - j.first : 0; // some phones add a short gap in front
  info = j;
}
function wake() {
  if (off) return;
  try {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = new A(); bus = ctx.createDynamicsCompressor(); bus.threshold.value = -16; bus.ratio.value = 5; bus.attack.value = .004; bus.release.value = .12;
      const out = vout = ctx.createGain(); out.gain.value = .8 * lvl; bus.connect(out); out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!info && !loading) loading = load(ctx).catch(() => { loading = null; });
  } catch (e) { /* no sound on this device */ }
}
export function init(o = {}) {
  off = !!o.disabled; muted = !!o.muted;
  if (off || armed) return;
  armed = true;
  window.addEventListener('pointerdown', wake, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
}
export function setMuted(m) { muted = !!m; if (m) stop(); }
// the Voices slider (js/mix.js), 0..1; 0 is off
let vout = null, lvl = 1;
export function setLevel(v) { lvl = Math.max(0, +v || 0); if (vout) vout.gain.value = .8 * lvl; if (!lvl) stop(); }
export function isMuted() { return muted; }
export function stop() { for (const s of live) try { s.stop(); } catch (e) { /* already done */ } live = []; }
export function speak(who, text, o = {}) {
  const pl = plan(who, text, o);
  if (off || muted || !ctx || !info || ctx.state !== 'running' || document.hidden) return pl.dur;
  if (!o.over) stop();
  try { live = live.concat(schedule(ctx, bus, ctx.currentTime + .02, pl, .8 * (o.volume == null ? 1 : o.volume))).slice(-60); } catch (e) { /* skip this one */ }
  return pl.dur;
}
