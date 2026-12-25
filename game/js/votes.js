// Town votes (Walt, 2026-12-25; notes/eight/BUILD.md "7. Town votes"). Level 5 on, never before day 15.
// About every 28 days Town Hall writes: this or that, on something stupid. Answer with a side, or stay out of it; nobody answers, and
// the town votes without you. You get a week: up to 3 yard signs on your own houses, up to 2 short talks with tenants (1 energy each),
// and asking anybody what they think is free. Then the count, and WHAT WON IS THE LAW ON THE MAP till the next count: flamingos on the
// lawns, yellow mailboxes, a goose statue... in every neighborhood. It costs no money, it earns no money, and losing takes nothing.
// Words, numbers, the places things stand (worked out from the map pictures, so nothing covers a house, a sign or a path) and the
// sheet's frames: data/votes.json. The sheet: assets/sprites/votes.png. How it hooks in: notes/eight/VOTES.md.
//   S.votes = { v, n: votes held, next: day the next letter may go, last: [keys lately], cur: { i, k, day, count, id, side: a|b|out|null, base, total,
//               signs: [lot], talks: { t: 0|1|2 }, asked: { t: 1 } }, law: { k, s: a|b, day }, res: the last count, seen: { law key: 1 } }
import * as G from './game.js';
import { S, D } from './game.js';
import * as uk from './uikit.js';
import * as LV from './levels.js';
import * as HD from './hoods.js';
import * as F from './folk.js';
import * as N from './newcomers.js';
import * as SPK from './speech.js';
import * as HM from './fix/honormap.js';
import * as GR from './fix/ground.js';
import * as letters from './letters.js';
import { hash } from './clock.js';
import { addTodo } from './calm.js';
import { townFrame, drawTown } from './ui_life.js';

let J = null, ART = null, FLIP = null, MAP = null, UIo = null;
const FROM = 'townhall', $ = id => document.getElementById(id);
const Q = () => J.numbers, WD = (k, o) => fill((J.text || {})[k], o);
const fill = (s, o = {}) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => (o[k] != null ? o[k] : m));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const data = () => J;
export const voteOf = k => J.votes.find(v => v.k === k);
export const state = () => (S && S.votes) || null;
export const law = () => { const x = state(); return x && x.law && voteOf(x.law.k) ? voteOf(x.law.k)[x.law.s] : null; };

// ---------------------------------------------------------------- the save
function st() { if (!S.votes) S.votes = { v: 1, n: 0, next: 0, last: [], cur: null, law: null, res: null, seen: {} }; const x = S.votes; for (const k of ['last']) if (!Array.isArray(x[k])) x[k] = []; if (!x.seen) x.seen = {}; return x; }
const openNow = () => !!J && LV.level() >= Q().level && S.day >= Q().first_day;

// ---------------------------------------------------------------- who can be asked, and where a sign can go (never the real people, never a home with kids)
const hhOf = t => (S.tenants[t] || {}).hh || null;
export const plain = t => { const p = G.tdef(t) || {}, h = hhOf(t) && N.hhDef(hhOf(t)); return !G.realOf(t) && !F.isMinor(t) && !F.isProtected(t) && !p.minor && !p.child && !(p.age > 0 && p.age < 18) && !(h && (h.legend || h.kids || h.clean || h.friend || F.isProtected(h.id))); };
const plainLot = id => { if (!PL || PL.day !== S.day || PL.s !== S) PL = { day: S.day, s: S, m: {} }; const v = PL.m[id]; return v != null ? v : (PL.m[id] = !GR.tidyLot(id) && !F.protectedLot(id) && !F.cleanLot(id)); };      // (looked at once; again after anything changes)
let PL = null;
export const spotOf = id => { const s = J.spots[HD.hoodOf(id)], l = s && s.lots[id]; return l ? l[0] : null; };
export const signLots = () => HD.allLots().filter(l => G.owned(l.id) && l.kind !== 'land' && plainLot(l.id) && spotOf(l.id));
export const talkers = () => Object.keys(S.tenants).filter(t => S.tenants[t].house && G.owned(S.tenants[t].house) && !Q().not_asked.includes(t) && plain(t) && plainLot(S.tenants[t].house) && !(G.NOTICE.away && G.NOTICE.away(t)));
const idn = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 100003; };
// how they lean on this one: 'a', 'b' or 'u'. Fixed for the whole vote
export function leaning(t, c = state().cur) { const r = hash((S.seed || 1) + c.i * 101, idn(t)); return r < 0.36 ? 'a' : r < 0.72 ? 'b' : 'u'; }

// ---------------------------------------------------------------- the sums, all of them plain: votes that a sign or a talk moves over to your side
export function signVotes(c = state().cur) { const seen = {}; let n = 0; for (const id of c.signs) { const s = (G.lot(id) || {}).street; n += seen[s] ? Q().sign_again : Q().sign_votes; seen[s] = 1; } return n; }
export const talkVotes = (c = state().cur) => Object.values(c.talks).reduce((a, r) => a + (r === 2 ? Q().talk_votes : r === 1 ? Q().talk_half : 0), 0);
export function poll(c = state().cur, noise = 0) {
  const mv = c.side === 'a' ? signVotes(c) + talkVotes(c) : c.side === 'b' ? -signVotes(c) - talkVotes(c) : 0;
  let a = Math.max(20, Math.min(c.total - 20, c.base + mv + noise)); if (a * 2 === c.total) a += c.side === 'b' ? -1 : 1;
  return { a, b: c.total - a };
}

// ---------------------------------------------------------------- the letter, the week, the count
function pickVote() {
  const x = st(), L = J.votes.map((v, i) => i).filter(i => !x.last.includes(J.votes[i].k));
  return L[Math.floor(hash(S.seed || 1, 4001 + x.n * 17) * L.length) % L.length];
}
function start(d) {
  const x = st(), q = Q(), v = J.votes[pickVote()], i = x.n + 1, id = 'vote_' + i;
  if (!letters.ask(id, { fun: true, isNew: !x.n, days: q.answer_days })) return false;
  const h = (k, a) => hash((S.seed || 1) + i * 977, a), total = q.town[0] + Math.floor(h(0, 1) * (q.town[1] - q.town[0] + 1));
  x.n = i; x.next = d + q.every; x.last = x.last.concat(v.k).slice(-8);
  x.cur = { i, k: v.k, day: d, count: d + q.week, id, side: null, total, base: Math.round(total * (0.5 + (h(0, 2) * 2 - 1) * q.lean)), signs: [], talks: {}, asked: {} };
  letters.on(id, what => answered(id, what));
  letters.send(id, { from: FROM, say: [v.ask], days: q.answer_days, replies: [
    { label: v.pick_a, do: 'a', then: thenSide(v.a) }, { label: v.pick_b, do: 'b', then: thenSide(v.b) }, { label: WD('letter_out'), do: 'out', then: J.text.then_out }] });
  return true;
}
const thenSide = s => J.text.then_side.map(t => fill(t, { side: s.name, signs: Q().signs, talks: Q().talks }));
function answered(id, what) {
  const c = st().cur; if (!c || c.id !== id || c.side) return;
  c.side = what === 'a' || what === 'b' ? what : 'out'; G.save(); G.emit('change');
}
// the page can take a side too (an answer there is the letter's answer)
export function takeSide(s) { const c = st().cur; if (!c || (c.side && c.side !== 'out')) return; c.side = s; const o = S.letters && S.letters.out[c.id]; if (o) { const l = o.dyn && S.msgs.pending[o.from]; if (l) { const i = l.indexOf(o.dyn); if (i >= 0) l.splice(i, 1); if (!l.length) delete S.msgs.pending[o.from]; } letters.done(c.id); } G.save(); G.emit('change'); }
export function putSign(id) { const c = st().cur; if (!c || !mineSide(c) || c.signs.includes(id) || c.signs.length >= Q().signs || !signLots().some(l => l.id === id)) return false; c.signs.push(id); G.save(); G.emit('change'); return true; }
export function takeSign(id) { const c = st().cur; if (!c) return; c.signs = c.signs.filter(x => x !== id); G.save(); G.emit('change'); }
export const mineSide = c => !!c && (c.side === 'a' || c.side === 'b');
export const talksLeft = c => Q().talks - Object.keys(c.talks).length;

function count(d, news) {
  const x = st(), c = x.cur, v = voteOf(c.k); if (!v) { x.cur = null; return; }
  c.signs = c.signs.filter(id => G.owned(id));
  const noise = Math.round((hash((S.seed || 1) + c.i * 311, 5) * 2 - 1) * Q().noise), r = poll(c, noise), won = r.a > r.b ? 'a' : 'b';
  const alone = poll(Object.assign({}, c, { signs: [], talks: {} }), noise), took = mineSide(c);
  x.res = { k: c.k, s: won, a: r.a, b: r.b, day: d, side: took ? c.side : null, signs: signVotes(c), talks: talkVotes(c), turned: took && c.side === won && (alone.a > alone.b ? 'a' : 'b') !== won };
  x.law = { k: c.k, s: won, day: d }; x.cur = null; x.seen.law = took ? 0 : 1; IT = null;
  const w = v[won];
  news.push({ t: 'street', text: WD('paper', { side: w.name, tally: tally(v, x.res) }) + (took ? ' ' + howItWent(x.res) : '') });
  x.front = took ? { day: d, head: w.head, story: w.story } : null;
}
const low = s => s[0].toLowerCase() + s.slice(1);      // ("The duck or the yarn?")
const tally = (v, r) => WD('tally', { A: v.a.btn, B: low(v.b.btn), a: r.a, b: r.b });
export function howItWent(r) {
  const v = voteOf(r.k); if (!r.side || !v) return ''; const none = !r.signs && !r.talks, o = { side: v[r.side].name, s: r.signs, t: r.talks };
  return WD((r.side === r.s ? 'you_won' : 'you_lost') + (none ? '0' : ''), o) + (r.turned && !none ? ' ' + WD('close_call') : '');
}
function morning(d, news) {
  if (!S || !J || (G.SHOW && G.SHOW.on)) return; d = S.day;
  const x = S.votes;
  if (x && x.cur) { const c = x.cur; if (!c.side && !letters.isOut(c.id)) c.side = 'out'; if (d >= c.count) count(d, news || []); return; }
  if (!openNow()) return;
  const y = st(); if (!y.next) y.next = d + (y.old ? Q().old_save_wait : Q().first_wait);
  if (d >= y.next) start(d);
}
function front() { const f = S && S.votes && S.votes.front; if (!f) return null; if (f.day !== S.day) { S.votes.front = null; return null; } return { head: f.head, story: f.story, lot: null }; }
const daysLeft = c => Math.max(1, c.count - S.day);
addTodo(() => { const c = J && S && S.votes && S.votes.cur; if (!mineSide(c)) return []; const n = daysLeft(c), v = voteOf(c.k); return v ? [{ id: 'vote', text: WD('to_do', { side: v[c.side].name }), sub: n === 1 ? WD('to_do_sub_1') : WD('to_do_sub_n', { n }), rank: 58, go: ui => page(ui) }] : []; });

// ---------------------------------------------------------------- the map: what the law puts up
// a thing: { f: [frames], fps, ph, x, y: its foot, dx: from the foot to its left side, flip, lit } or { draw(ctx, t) } with box [x0, y0, x1, y1]. Worked out once for each
// neighborhood, law and day, then only drawn: whatever's outside the view is skipped
const H = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const MORE = { im: null, frames: {} };      // another feature's sheet (js/beststreet.js), drawn along with ours
export const addSheet = (frames, im) => { MORE.frames = frames; MORE.im = im; };
const fr = k => J.art.frames[k] || MORE.frames[k], sheet = k => (J.art.frames[k] ? ART : MORE.im);
export const frameOf = k => [sheet(k), fr(k)];      // [the picture it's in, its box]
function thing(f, x, y, o = {}) { const L = [].concat(f), r = fr(L[0]); return Object.assign({ f: L, x: Math.round(x - (o.dx != null ? o.dx : r[2] >> 1)), y: Math.round(y - r[3] + 1), w: r[2], h: r[3], foot: y }, o); }
function lawns(sp, both, f) {      // on people's lawns: f(x, y, i, j) for every lot that takes part
  const out = []; let i = 0;
  for (const id in sp.lots) { i++; if (!plainLot(id)) continue; const [, a, b] = sp.lots[id]; if (a) out.push(f(a[0], a[1], i, 0)); if (b && H(i, 7) < both) out.push(f(b[0], b[1], i, 1)); }
  return out.filter(Boolean);
}
const KEYS = {};
function cross(style, [x0, y0, x1, y1]) {      // one crosswalk, painted over the stripes (kept: a town has many the same size)
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = style + w + 'x' + h; if (KEYS[k]) return KEYS[k];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), P = (col, x, y, a, b) => { g.fillStyle = col; g.fillRect(x, y, a, b); };
  if (style === 'check') { for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) P(((x + y) / 3) % 2 ? '#ffda46' : '#f078a0', x, y, 3, 3); }
  else {      // white keys with the black ones between, along the way you walk
    P('#f4f0e8', 0, 0, w, h); const wide = w >= h, n = wide ? w : h;
    for (let i = 3, j = 0; i < n; i += 4, j++) { const c1 = '#a8aebc'; wide ? P(c1, i, 0, 1, h) : P(c1, 0, i, w, 1); if (j % 7 !== 2 && j % 7 !== 6 && i + 1 < n) { const l = Math.ceil((wide ? h : w) * .6); wide ? P('#282832', i - 1, 0, 3, l) : P('#282832', 0, i - 1, l, 3); } }
  }
  return (KEYS[k] = c);
}
const MOVES = {
  flamingo: sp => lawns(sp, .55, (x, y, i, j) => thing(['flamingo_0', 'flamingo_0', 'flamingo_0', 'flamingo_1'], x, y, { fps: 1.1, ph: H(i, j) * 9, flip: H(i, j + 3) < .5, dx: 5 })).concat(sp.park.map((p, i) => thing('flamingo_' + (i % 2), p[0], p[1], { flip: i % 3 === 0, dx: 5 }))),
  gnome: sp => lawns(sp, .5, (x, y, i, j) => thing('gnome_' + ((i + j) % 4), x, y, { dx: 3 })).concat(sp.park.map((p, i) => thing('gnome_' + (i % 4), p[0], p[1], { dx: 3 }))),
  goose: sp => animals(sp, 'st_goose', ['goose_0', 'goose_1']),
  raccoon: sp => animals(sp, 'st_raccoon', ['coon_0', 'coon_1']),
  mail_y: sp => mails(sp, 'mail_y'), mail_p: sp => mails(sp, 'mail_p'),
  parade, museum: sp => { const p = sp.hole || (sp.tube[0] && [sp.tube[0][0], sp.tube[0][1] - 9]); return p ? [thing('museum', p[0], p[1] + 9, { dx: 18 }), thing('plaque', p[0] + 25, p[1] + 9, { dx: 5 })] : []; },
  big_duck: sp => sp.big.slice(0, 1).map(p => thing('big_duck', p[0], p[1])), big_yarn: sp => sp.big.slice(0, 1).map(p => thing('big_yarn', p[0], p[1])),
  hat: sp => posts(sp).map(([x, y], i) => thing('hat_' + (i % 3), x, y, { dx: 4 })),
  disco: sp => posts(sp).map(([x, y], i) => thing(['disco_0', 'disco_1', 'disco_2'], x, y + 7, { dx: 3, fps: 3, ph: i * .37, lit: i })),
  piano: sp => sp.cross.map(b => ({ pic: cross('piano', b), x: b[0], y: b[1], w: b[2] - b[0] + 1, h: b[3] - b[1] + 1, foot: -1 })),
  check: sp => sp.cross.map(b => ({ pic: cross('check', b), x: b[0], y: b[1], w: b[2] - b[0] + 1, h: b[3] - b[1] + 1, foot: -1 })),
  eggs: sp => flags(sp, 'eggs', 'egg'), socks: sp => flags(sp, 'socks', 'sock'),
  eyes: sp => sp.trees.map((q, i) => thing(['eyes_0', 'eyes_0', 'eyes_1', 'eyes_0', 'eyes_2', 'eyes_0', 'eyes_3', 'eyes_3'], q[0] + q[2] / 2, q[1] + Math.round(q[3] * .5) + 2, { fps: .8, ph: H(i, 1) * 8, dx: 5 })),
  bow: sp => sp.trees.map((q, i) => thing('bow_' + (i % 3), q[0] + q[2] / 2, q[1] + q[3] - 1, { dx: 3 })),
  duck: sp => afloat(sp, i => (i % 9 === 4 ? 'duck_b' : 'duck')), boat: sp => afloat(sp, i => (i % 6 === 2 ? 'boat_p' : 'boat')),
  bubbles: sp => sky(sp).map(([x, y], i) => thing('machine', x, y, { bub: i + 1, up: 26 })),
  kites: sp => sky(sp).map(([x, y], i) => thing('spool', x, y, { kite: i + 1, up: 28 })),
  tube: sp => sp.tube.map((p, i) => thing([0, 1, 2, 1].map(k => `tube${i % 3}_${k}`), p[0], p[1], { fps: 5, ph: H(i, 2) * 4, dx: 9 })).concat(sp.tube.length < 6 ? sky(sp).map((p, i) => thing([0, 1, 2, 1].map(k => `tube${i % 3}_${k}`), p[0], p[1], { fps: 5, ph: i, dx: 9 })) : []),
  scare: sp => sp.tube.map((p, i) => thing('scare_' + (i % 2), p[0], p[1], { flip: i % 3 === 1, dx: 5 })).concat(sp.park.map((p, i) => thing('scare_' + ((i + 1) % 2), p[0], p[1], { flip: i % 3 === 0, dx: 4 })))
};
const animals = (sp, statue, walk) => sp.big.slice(0, 1).map(p => thing(statue, p[0], p[1])).concat(sp.park.slice(0, 14).map((p, i) => thing(walk, p[0], p[1], { fps: 2.5, ph: H(i, 5) * 9, dx: 5, pace: i + 1 })), lawns(sp, 0, (x, y, i) => (H(i, 9) < .14 ? thing(walk, x, y, { fps: 2.5, ph: H(i, 5) * 9, dx: 5, pace: i }) : null)));
const mails = (sp, f) => sp.mail.map(([x, y]) => thing(f, x + 4, y + 5, { dx: 4 })).concat(sp.mail.length < 10 ? sp.park.map(p => thing(f, p[0], p[1], { dx: 4 })) : []);
const posts = sp => (sp.lamps.length > 5 ? sp.lamps.map(([x, y]) => [x, y]) : sp.trees.map(q => [q[0] + (q[2] >> 1), q[1] + 1]));      // (no lampposts in Cedarvale: the trees wear them)
const flags = (sp, small, big) => sp.big.slice(0, 1).map(p => thing([big + '_0', big + '_1'], p[0], p[1], { fps: 2.5, dx: 6 })).concat(lawns(sp, 0, (x, y, i) => (H(i, 11) < .7 ? thing([small + '_0', small + '_1'], x, y, { fps: 2.5, ph: H(i, 3) * 2, dx: 4 }) : null)), sp.park.map((p, i) => thing([small + '_0', small + '_1'], p[0], p[1], { fps: 2.5, ph: i * .3, dx: 4 })));
const sky = sp => sp.kite.concat(sp.tube.slice(0, 12)).map(p => [p[0], p[1]]);
const afloat = (sp, f) => { const W = sp === J.spots.commerce && S.town && S.town.gifts && S.town.gifts.rink ? [] : sp.water;      // (Commerce Row's pond is a rink once you've paid for it)
  return W.map(([x, y], i) => thing(f(i), x, y, { bob: i + 1, flip: H(i, 4) < .5 })).concat(W.length < 4 ? sp.park.map((p, i) => thing(f(i), p[0], p[1], { flip: i % 2 === 0, dx: 3 })) : []); };
// the parade: three floats and the people behind them, round and round the widest road, by day only (the road's cars wait: cars() below)
function parade(sp) {
  if (!sp.parade) return []; const [y, x0, x1] = sp.parade, W = [['float_cake', 0], ['float_banner', 62], ['float_cone', 124]], P = [[36, 3], [45, 6], [104, 1], [114, 5], [156, 2], [166, 7], [176, 4]];
  const len = x1 - x0 + 80, gap = len / 3;
  return [{ par: true, x: x0, y: y - 20, w: x1 - x0, h: 32, foot: y, day: true, draw(ctx, t, view) {
    img(ctx, 'pothole', Math.round((x0 + x1) / 2) + 34, y - 8);
    for (let k = 0; k < 3; k++) {
      const at = x0 - 40 + ((t * 9 + k * gap + (PH || 0)) % len), on = x => x > view[0] - 40 && x < view[2] + 40;
      for (const [who, off] of [...P].reverse()) { const x = at - off; if (!on(x)) continue; const f = townFrame('walker_' + who + '_walk_right', t + off) || townFrame('walker_1_walk_right', t + off); if (f) drawTown(ctx, f, Math.round(x), y + (off % 2 ? 6 : 3)); }
      for (const [f, off] of W) { const x = at - off; if (on(x)) img(ctx, f, Math.round(x - fr(f)[2] / 2), y + 7 - fr(f)[3] + (Math.floor(t * 3 + off) % 2 && !uk.still() ? 0 : 1)); }
      for (let i = 0; i < 26; i++) { const u = (t * .55 + H(i, 1)) % 1, x = at - H(i, 2) * 175 + Math.sin(t * 2 + i) * 3; if (!on(x) || u > .95) continue; ctx.fillStyle = CONF[i % 5]; ctx.fillRect(Math.round(x), Math.round(y - 19 + u * 25), i % 3 ? 1 : 2, 1); }
    }
  } }];
}
const CONF = ['#f078a0', '#ffda46', '#5a9ce8', '#98d668', '#ffffff'];
let PH = 0;
const img = (ctx, f, x, y) => { const r = fr(f), a = sheet(f); if (a) ctx.drawImage(a, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); };
// the week of the vote: your signs, and a few other people's
function signThings(sp) {
  const c = S.votes && S.votes.cur, out = []; if (!c) return out; let i = 0;
  const lean = c.base / c.total;
  for (const id in sp.lots) { i++; const s = sp.lots[id][0]; if (!s) continue; const mine = c.signs.includes(id);
    if (mine && mineSide(c)) out.push(thing('sign_' + c.side, s[0], s[1], { dx: 4, mine: true })); else if (sp.lots[id][1] && !G.owned(id) && H(i, c.i) < Q().town_signs && plainLot(id)) out.push(thing(H(i, c.i + 5) < lean ? 'sign_a' : 'sign_b', s[0], s[1], { dx: 4 })); }
  return out;
}
// other features' things that stand on a lawn too (Best Street's sign): add.push((hood, spots) => [thing...])
export const add = [];
export const makeThing = thing;
export function itemsFor(opt, hood, signs) {
  const sp = J.spots[hood]; if (!sp) return []; let L = opt && MOVES[opt.draw] ? MOVES[opt.draw](sp) : []; if (signs) {
    let A = signThings(sp); for (const f of add) try { A = A.concat(f(hood, sp) || []); } catch (e) { console.warn('votes add', e); }
    if (A.length) L = L.filter(q => q.foot < 0 || q.par || !A.some(z => q.x < z.x + z.w && q.x + q.w > z.x && q.y < z.y + z.h && q.y + q.h > z.y)).concat(A);      // (put there on purpose: the law's things keep off it)
  }
  return L.sort((a, b) => a.foot - b.foot);
}
let IT = null;
const dirty = () => { IT = null; PL = null; };
function now(hood) { const key = hood + '|' + S.day; if (!IT || IT.key !== key) { IT = { key, L: itemsFor(law(), hood, true) }; IT.at = 0; } return IT; }
// a street's own cart, sign or bunting (js/fix/honormap.js, ground.js) got there first: ours isn't drawn there. Looked at once a second
function clearOf(it, t) {
  if (it.at && t - it.at < 1000) return; it.at = t; let B = [];
  try { B = HM.shownBoxes().concat(GR.drawnProps().map(p => p.slice(1))); } catch (e) { B = []; }
  for (const q of it.L) q.off = q.foot >= 0 && !q.par && B.some(b => q.x < b[2] && q.x + q.w > b[0] && q.y < b[3] && q.y + q.h > b[1]);
}
export function drawThings(ctx, L, t, view, night) {
  const calm = uk.still(); if (calm) t = 0;
  for (const q of L) {
    if (q.off || (q.day && night)) continue; const up = q.up || 0;
    if (q.x > view[2] || q.x + q.w < view[0] || q.y - up > view[3] || q.y + q.h < view[1]) continue;
    if (q.draw) { q.draw(ctx, t, view); continue; }
    if (q.pic) { ctx.drawImage(q.pic, q.x, q.y); continue; }
    let fi = q.f.length > 1 && !calm ? Math.floor(t * (q.fps || 2) + (q.ph || 0)) % q.f.length : 0, x = q.x, y = q.y, flip = q.flip;
    if (q.pace) { const u = (t * .12 + H(q.pace, 6)) % 1, go = u < .16 || (u > .5 && u < .66); if (!go) fi = 0; const s = u < .16 ? u / .16 : u < .5 ? 1 : u < .66 ? 1 - (u - .5) / .16 : 0; x += Math.round(s * 2) - 1; flip = u < .5; }      // a couple of steps one way, a rest, a couple back
    if (q.bob) { y += Math.round(Math.sin(t * 1.3 + q.bob * 1.7) * .6); x += Math.round(Math.sin(t * .35 + q.bob) * 2); }
    const r = fr(q.f[fi]);
    if (flip) ctx.drawImage(FLIP, FLIP.width - r[0] - r[2], r[1], r[2], r[3], x, y, r[2], r[3]); else { const a = sheet(q.f[fi]); if (a) ctx.drawImage(a, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); }
    if (q.bub) for (let i = 0; i < 5; i++) { const u = (t * .16 + i / 5 + H(q.bub, i)) % 1; if (u > .92 && !calm) continue; ctx.globalAlpha = .9; img(ctx, 'bub_' + ((i + q.bub) % 3), Math.round(q.x + 2 + Math.sin(u * 7 + i) * 3), Math.round(q.y - 3 - u * 22)); ctx.globalAlpha = 1; }
    if (q.kite) { const kx = q.x + 2 + Math.round(Math.sin(t * .9 + q.kite) * 2), ky = q.y - 26 + Math.round(Math.sin(t * 1.4 + q.kite * 2) * 1.2); ctx.fillStyle = 'rgba(255,255,255,.75)'; for (let j = 0; j < 18; j++) ctx.fillRect(Math.round(kx + (q.x + 2 - kx) * j / 18 + Math.sin(j / 18 * 3.1) * 1.5), ky + 8 + j, 1, 1); img(ctx, 'kite_' + (q.kite % 3), kx - 4, ky); }
  }
}
function drawMap(map, ctx) {
  if (!S || !J || !ART || !((S.votes && (S.votes.law || S.votes.cur)) || (S.best && (S.best.cur || S.best.sign)))) return;
  const hood = HD.current(); if (!J.spots[hood]) return; const it = now(hood); if (!it.L.length) return;
  const p = performance.now(); clearOf(it, p); const v = map.v, [x0, y0] = v.sw(0, 0), [x1, y1] = v.sw(v.W, v.H);
  drawThings(ctx, it.L, map.t, [x0, y0, x1, y1], S.energy <= 0);
}
// at night the disco balls throw spots of color on the road
const SPOT = {};
function drawLit(map, ctx, night) {
  if (!night || !S || !S.votes || !S.votes.law || !J || !ART) return; const o = law(); if (!o || o.draw !== 'disco') return;
  const it = now(HD.current()), v = map.v, [x0, y0] = v.sw(0, 0), [x1, y1] = v.sw(v.W, v.H), t = uk.still() ? 0 : map.t; ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const q of it.L) {
    if (q.lit == null || q.x < x0 - 24 || q.x > x1 + 24 || q.y < y0 - 40 || q.y > y1 + 10) continue;
    for (let i = 0; i < 5; i++) { const a = t * .8 + i * 1.257 + q.lit, c = CONF[(i + q.lit) % 5]; ctx.globalAlpha = .5 + .2 * Math.sin(a * 2); ctx.fillStyle = c; ctx.fillRect(Math.round(q.x + 3 + Math.cos(a) * (9 + (i % 2) * 5)), Math.round(q.y + 24 + Math.sin(a) * 5), 2, 1); }
    ctx.globalAlpha = .8; ctx.fillStyle = CONF[Math.floor(t * 3 + q.lit) % 5]; ctx.fillRect(q.x + 2, q.y + 2, 2, 2);
  }
  ctx.restore();
}
// the busiest spot of a law in this neighborhood, for the pictures on the page and the camera
export function bestView(L, w, h, near) {
  if (L.some(q => q.par)) { const q = L.find(z => z.par); return [Math.max(q.x + w / 2, Math.min(q.x + q.w - w / 2, near ? near[0] : q.x + q.w / 2)), q.foot - 4]; }
  let b = null; for (const q of L) { const cx = q.x + q.w / 2, cy = q.y + q.h / 2 - (q.up || 0) / 2; let n = 0; for (const z of L) if (!z.off && Math.abs(z.x + z.w / 2 - cx) < w / 2 - 4 && Math.abs(z.y + z.h / 2 - cy) < h / 2 - 4) n += z.w > 18 ? 6 : 1; if (near) n -= Math.hypot(cx - near[0], cy - near[1]) / 260; if (!b || n > b[0]) b = [n, cx, cy]; }
  return b ? [b[1], b[2]] : [550, 570];
}

// ---------------------------------------------------------------- the count's morning after: the camera shows you, once, if you took a side. A tap ends it
let moment = null;
function busy() { const ui = UIo || window.__ui; return !ui || ui.screen !== 'map' || ui.quiet || ui.sleeping || ui.inShift || document.hidden || window.__freeze || document.body.classList.contains('dp-on') || document.getElementById('townLook') || !($('overlay') || { classList: { contains: () => true } }).classList.contains('hidden') || (ui.bannerUp && ui.bannerUp()); }
function lookCheck() {
  const x = S && S.votes; if (!x || !x.law || x.seen.law || moment || document.getElementById('bsWalk') || !MAP || !ART || busy()) return;
  if (S.day - x.law.day > 3) { x.seen.law = 1; return; }
  x.seen.law = 1; G.save(); playMoment();
}
export function playMoment() {
  if (moment) return moment;      // (one at a time)
  const v = MAP.v, it = now(HD.current()); if (!it.L.length) return null; clearOf(it, performance.now() + 5000);
  const from = { x: v.cx, y: v.cy, z: v.z }, z = 3.2, at = bestView(it.L.filter(q => !q.off && !/^sign_/.test((q.f || [''])[0])), v.W / z, v.H / z * .6, [v.cx, v.cy]);
  const par = it.L.find(q => q.par); if (par) { const len = par.w + 80; PH = ((at[0] - 30 - (par.x - 40) - MAP.t * 9) % len + len) % len; }
  const cover = document.createElement('div'); cover.id = 'townLook'; cover.style.cssText = 'position:fixed;inset:0;z-index:9000;background:transparent;touch-action:none'; document.body.appendChild(cover);
  moment = { cover, end: () => { if (!moment) return; clearTimeout(moment.tm); moment = null; cover.remove(); v.flyTo(from.x, from.y, from.z, 700); } };
  cover.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (moment) moment.end(); });
  v.flyTo(at[0], at[1], z, 900); setTimeout(() => { if (moment && !uk.still()) { uk.sfx('cheer', { vol: .5 }); uk.confetti(cover, { at: [innerWidth / 2, innerHeight * .3], n: 50 }); } }, 950);
  moment.tm = setTimeout(() => moment && moment.end(), 5400); return moment;
}
export const momentNow = () => moment;

// ---------------------------------------------------------------- people mention it: somebody walking by, on the map, about once a minute
let sayT = 25; const said = {};
function mention(map, dt) {
  if (!J || !S || !S.votes || !S.votes.law || S.energy <= 0) return; sayT -= dt; if (sayT > 0) return;
  if (map.bubs.length || map.chatT > 1e5 || map.v.z < 1.6 || moment || window.__freeze || (map.street && map.street.busy()) || (map.ui && map.ui.bannerUp && (map.ui.bannerUp() || (map.ui.banQ || []).length))) { sayT = 3; return; }
  const v = map.v, [cx, cy] = v.sw(v.W / 2, v.H / 2), wk = map.nearWalk(cx - 20 + Math.random() * 40, cy), o = law(); if (!wk || !o) { sayT = 6; return; }
  let L = o.say.map((s, i) => i).filter(i => !(said[o.k] || []).includes(i)); if (!L.length) { said[o.k] = (said[o.k] || []).slice(-1); L = o.say.map((s, i) => i).filter(i => !said[o.k].includes(i)); }
  const i = L[Math.floor(Math.random() * L.length)]; (said[o.k] = said[o.k] || []).push(i);
  const p = map.tempWalker('walker_' + (1 + Math.floor(Math.random() * 8)), wk.x, wk.y, true); p.a = Math.max(wk.a, wk.x - 30); p.b = Math.min(wk.b, wk.x + 30); p.vote = true; p.until = map.t + map.sayOnMap(p, o.say[i], .6) + 2;
  const [a, b] = Q().mention_seconds; sayT = a + Math.random() * (b - a);
}

// ---------------------------------------------------------------- the page: Town Hall on the map, or the To do line
let anim = null;
const pic = (id, w, h) => `<canvas data-vp="${id}" width="${w}" height="${h}"></canvas>`;
function drawPics(root, V) {      // each side's picture is the real map with that side on it, the busiest corner of the neighborhood you're looking at
  clearInterval(anim); const hood = J.spots[HD.current()] ? HD.current() : 'midtown', C = [...root.querySelectorAll('[data-vp]')].map(c => { const o = V[c.dataset.vp], L = itemsFor(o, hood, false), w = c.width / 3, h = c.height / 3; return { c, L, w, h, at: bestView(L, w, h) }; });
  const go = () => { if (!root.isConnected || $('overlay').classList.contains('hidden')) { clearInterval(anim); anim = null; return; }
    const t = uk.still() || window.__freeze ? 3 : performance.now() / 1000; for (const p of C) { const g = p.c.getContext('2d'); g.imageSmoothingEnabled = false; let x = p.at[0] - p.w / 2, y = p.at[1] - p.h / 2; const par = p.L.find(q => q.par); x = Math.round(Math.max(0, Math.min(D.map.w - p.w, x))); y = Math.round(Math.max(0, Math.min(D.map.h - p.h, y)));
      const tt = par ? ((x + p.w * .75 - (par.x - 40)) / 9) + (t % 6) : t, keep = PH; PH = 0; g.setTransform(3, 0, 0, 3, -x * 3, -y * 3); g.drawImage(D.map.img, x, y, p.w, p.h, x, y, p.w, p.h); drawThings(g, p.L, uk.still() && par ? 0 : tt, [x, y, x + p.w, y + p.h], false); PH = keep; } };
  go(); if (!uk.still()) anim = setInterval(go, 90);
}
const nameT = t => G.senderName(t), addr = t => (G.lot(S.tenants[t].house) || {}).address || '';
function bar(v, c) { const r = poll(c), p = Math.round(r.a / c.total * 100); return `<div class="vt-bar" role="img" aria-label="${r.a} to ${r.b}"><i style="width:${p}%"></i><b>${r.a}</b><b>${r.b}</b></div>`; }
export function page(ui, tab) {
  UIo = ui; const x = st(), c = x.cur; if (!c) return lawPage(ui); const v = voteOf(c.k), mine = mineSide(c), n = daysLeft(c), side = s => `<button class="vt-side ${c.side === s ? 'on' : ''} ${s}" data-side="${s}" ${mine ? 'disabled' : ''}>${pic(s, 159, 129)}<span>${esc(v[s].btn)}</span></button>`;
  let h = `<h2>${esc(mine ? WD('head_side', { side: v[c.side].name }) : WD('head', { A: v.a.btn, B: low(v.b.btn) }))}</h2><div class="sub">${esc(n === 1 ? WD('days_1') : WD('days_n', { n }))}${mine ? '' : ' · ' + esc(WD('pick'))}</div><div class="vt-two">${side('a')}${side('b')}</div><div class="sub vt-c">${esc(WD('poll'))}</div>${bar(v, c)}`;
  if (mine) {
    const L = signLots(), left = Q().signs - c.signs.length, streets = new Set(c.signs.map(id => (G.lot(id) || {}).street)), T = talkers(), tl = talksLeft(c), many = L.length > 6;
    const shown = L.slice().sort((a, b) => c.signs.includes(b.id) - c.signs.includes(a.id));
    h += `<div class="vt-h">${esc(WD('signs_head'))}</div><div class="sub">${esc(!L.length ? WD('signs_no_house') : left > 0 ? WD('signs_left', { n: left }) : WD('signs_none'))}</div>${L.length ? `<div class="cl-paper vt-list">${shown.map(l => { const up = c.signs.includes(l.id), a = streets.has(l.street) ? Q().sign_again : Q().sign_votes; return `<div class="vt-row"><span class="t"><span class="name">${esc(l.address)}</span><span class="sub">${esc(up ? WD('sign_up') : WD('sign_adds', { n: a }))}</span></span>${up ? `<button class="btn small gray" data-un="${l.id}">${esc(WD('sign_take'))}</button>` : `<button class="btn small gold" data-up="${l.id}" ${left > 0 ? '' : 'disabled'}>${esc(WD('sign_put'))}</button>`}</div>`; }).join('')}</div>` : ''}`;
    h += `<div class="vt-h">${esc(WD('talk_head'))}</div><div class="sub">${esc(!T.length ? WD('talk_nobody') : tl > 0 ? WD('talk_left', { n: tl }) : WD('talk_none'))}</div>${T.length ? `<div class="cl-paper vt-list">${T.map(t => { const k = leaning(t), asked = c.asked[t], done = c.talks[t], lab = done != null ? WD(done === 2 ? 'won' : done === 1 ? 'half' : 'lost') : !asked ? addr(t) : k === 'u' ? WD('und') : k === c.side ? WD('with') : WD('for', { side: v[k].name });
      return `<div class="vt-row"><span data-portrait="${t}"></span><span class="t"><span class="name">${esc(nameT(t))}</span><span class="sub">${esc(lab)}</span></span>${done != null || (asked && k === c.side) ? '' : !asked ? `<button class="btn small cream" data-ask="${t}">${esc(WD('find'))}</button>` : `<button class="btn small gold" data-talk="${t}" ${tl > 0 ? '' : 'disabled'}>${esc(WD('talk'))} <span class="cost">${Q().talk_energy}</span>${uk.icon('bolt', 1)}</button>`}</div>`; }).join('')}</div>` : ''}`;
  }
  const keep = tab && $('overlay').querySelector('.vt-scroll') ? $('overlay').querySelector('.vt-scroll').scrollTop : 0;
  ui.modal(`<div class="vt-scroll">${h}</div><button class="btn gray wide" id="vtNo" style="min-height:46px;margin-top:6px">${esc(WD('close'))}</button>`);
  const o = $('overlay'), box = o.querySelector('.modal'); box.classList.add('vt'); if (tab) box.style.animation = 'none'; o.querySelector('.vt-scroll').scrollTop = keep; if (ui.faces) ui.faces(o, 40, 40);
  drawPics(o, v); $('vtNo').onclick = () => { uk.sfx('tap'); ui.closeModal(); };
  const all = (q, f) => o.querySelectorAll(q).forEach(b => { b.onclick = () => { if (!b.disabled) f(b); }; });
  all('[data-side]', b => { if (mine) return; takeSide(b.dataset.side); uk.sfx('stamp'); page(ui, 1); });
  all('[data-up]', b => { if (putSign(b.dataset.up)) { uk.sfx('hammer_tap'); dirty(); page(ui, 1); } });
  all('[data-un]', b => { takeSign(b.dataset.un); uk.sfx('tap'); dirty(); page(ui, 1); });
  all('[data-ask]', b => { const t = b.dataset.ask, k = leaning(t); c.asked[t] = 1; G.save(); uk.sfx('pop'); sayCard(ui, t, k === 'u' ? J.und[(idn(t) + c.i) % J.und.length] : v[k].why[(idn(t) + c.i) % 2], k === c.side ? WD('with') : k === 'u' ? WD('und') : WD('for', { side: v[k].name }), () => page(ui, 1)); });
  all('[data-talk]', b => talk(ui, b.dataset.talk));
}
function sayCard(ui, t, line, small, next, picks) {
  ui.modal(`<div class="vt-talk"><div class="vt-who"><span data-portrait="${t}"></span><span class="name">${esc(nameT(t))}</span></div><div class="cl-paper vt-line">${esc(line)}</div>${small ? `<div class="sub vt-c">${esc(small)}</div>` : ''}</div>${picks ? picks.map((p, i) => `<button class="btn wide ${i ? 'cream' : 'cream'} vt-pick" data-pk="${i}">${esc(p.text)}</button>`).join('') : `<button class="btn green wide" id="vtOn" style="min-height:48px;margin-top:8px">${esc(WD('done'))}</button>`}`);
  const o = $('overlay'); o.querySelector('.modal').classList.add('vt'); if (ui.faces) ui.faces(o, 64, 64); const t0 = performance.now(), ready = () => performance.now() - t0 > 260;      // (the first touch never counts: a tap still going from the page before can't answer)
  if (picks) o.querySelectorAll('[data-pk]').forEach(b => { b.onclick = () => { if (ready()) picks[+b.dataset.pk].go(); }; }); else $('vtOn').onclick = () => { if (ready()) { uk.sfx('tap'); next(); } };
}
export function talk(ui, t) {
  const c = st().cur; if (!mineSide(c) || c.talks[t] != null || talksLeft(c) < 1 || !talkers().includes(t)) return;
  if (S.energy < Q().talk_energy) { uk.sfx('nope'); ui.toast(WD('tired'), 'bad'); return; }
  G.spendEnergy(Q().talk_energy); const v = voteOf(c.k), used = Object.keys(c.talks).length, w = v[c.side].worry[used % 2], q = J.close[(idn(t) + c.i) % J.close.length]; c.talks[t] = 0; c.asked[t] = 1; G.save();      // (paid for: closing the game in the middle is a talk that got nowhere)
  const sw = hash(idn(t), c.i) < .5; const two = (z, yes, no) => { const L = [{ text: z.good, go: yes }, { text: z.bad, go: no }]; return sw === (z === w) ? L : L.reverse(); };
  let got = 0; uk.sfx('knock');
  const end = line => { c.talks[t] = got; if (got) G.addPts(t, Q().talk_points); G.save(); G.emit('change'); uk.sfx(got === 2 ? 'cheer' : got ? 'pop' : 'tap', { vol: .6 }); sayCard(ui, t, line, got === 2 ? WD('talk_plus', { n: Q().talk_votes }) : got ? WD('talk_half', { n: Q().talk_half }) : WD('talk_no'), () => page(ui, 1)); };
  const second = () => sayCard(ui, t, q.say, null, null, two(q, () => { got++; end(q.yes); }, () => end(q.no)));
  sayCard(ui, t, w.say, null, null, two(w, () => { got++; uk.sfx('pop'); sayCard(ui, t, w.yes, null, second); }, () => { uk.sfx('tap'); sayCard(ui, t, w.no, null, second); }));
}
function lawPage(ui) {
  const x = st(), o = law(), r = x.res, v = r && voteOf(r.k), left = (x.next || 0) - S.day;
  ui.modal(`<h2>${esc(WD('law_head'))}</h2>${o ? `<div class="vt-one">${pic('x', 318, 213)}</div><div class="vt-c">${esc(WD('law_line', { side: o.name }))}</div>` : `<div class="sub">${esc(WD('law_none'))}</div>`}${r && v ? `<div class="cl-paper vt-line">${esc(tally(v, r))}${r.side ? ' ' + esc(howItWent(r)) : ''}</div>` : ''}<div class="sub vt-c">${esc(left > 1 ? WD('law_next', { n: left }) : WD('law_soon'))}</div><button class="btn gray wide" id="vtNo" style="min-height:46px;margin-top:8px">${esc(WD('close'))}</button>`);
  const ov = $('overlay'); ov.querySelector('.modal').classList.add('vt'); if (o) drawPics(ov, { x: o }); $('vtNo').onclick = () => { uk.sfx('tap'); ui.closeModal(); };
}
const CSS = `.modal.vt { max-height: calc(100% - 184px); display: flex; flex-direction: column; overflow: hidden; } .vt .vt-scroll { overflow-y: auto; flex: 1 1 auto; min-height: 0; touch-action: pan-y; padding: 0 2px; } .vt > .btn { flex: 0 0 auto; }
.vt canvas { image-rendering: pixelated; width: 100%; display: block; } .vt-two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 6px 0; } .vt-side { padding: 3px; background: var(--cream2); border: 3px solid var(--ink); font-size: var(--f2); line-height: 24px; } .vt-side span { display: block; padding: 3px 0 1px; } .vt-side.a.on { background: #8fc0f5; } .vt-side.b.on { background: #ffb765; } .vt-side:disabled { opacity: 1; } .vt-side:disabled:not(.on) { filter: saturate(.55) opacity(.75); }
.vt-c { text-align: center; } .vt-bar { position: relative; height: 24px; background: #ff922c; border: 3px solid var(--ink); display: flex; justify-content: space-between; align-items: center; margin: 2px 0 6px; } .vt-bar i { position: absolute; left: 0; top: 0; bottom: 0; background: #5a9ce8; border-right: 3px solid var(--ink); } .vt-bar b { position: relative; font-weight: normal; padding: 1px 6px 0; }
.vt-h { font-size: var(--f3); margin-top: 6px; } .vt-list { margin: 4px 0; } .vt-row { display: flex; align-items: center; gap: 8px; padding: 4px 6px; min-height: 52px; } .vt-row .t { flex: 1 1 auto; min-width: 0; } .vt-row .t > span { display: block; } .vt-row .btn { flex: 0 0 auto; min-height: 44px; min-width: 64px; margin: 0; }
.vt-who { display: flex; align-items: center; gap: 10px; } .vt-line { padding: 8px 10px; margin: 8px 0; line-height: 1.15; } .vt-pick { min-height: 56px; margin-top: 8px; white-space: normal; line-height: 1.1; padding: 6px 10px; text-align: left; } .vt-one { border: 3px solid var(--ink); margin: 6px 0; }
@media (max-height: 700px) { .modal.vt { max-height: calc(100% - 100px); margin-bottom: 80px; } }`;

// ---------------------------------------------------------------- starting up
export async function init(base = '') {
  J = await fetch(base + 'data/votes.json').then(r => (r.ok ? r.json() : null)).catch(() => null); if (!J) return;
  const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.translate(im.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0); FLIP = c; ART = im; }; im.onerror = () => console.warn('votes: no picture sheet'); im.src = base + J.art.image;
  if (init.hooked) return; init.hooked = true;
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  if (LV.UNLOCKS[Q().level] && !LV.UNLOCKS[Q().level].some(u => u[0] === 'votes')) LV.UNLOCKS[Q().level].push(['votes', WD('unlock')]);
  G.onReset.push(() => { dirty(); sayT = 25; if (S && !S.votes && LV.level() >= Q().level && S.day >= Q().first_day) st().old = 1; });      // a save from before this: a few quiet days first
  G.on(w => { if (w === 'change' || w === 'day' || w === 'reset') dirty(); });
  letters.onAny(id => (S && S.votes && S.votes.cur && S.votes.cur.id === id ? what => answered(id, what) : null));
  G.mornings.push((d, news) => { try { morning(d, news); } catch (e) { console.warn('votes', e); } });
  const f0 = G.MILES.front; G.MILES.front = () => (f0 && f0()) || front();
  setInterval(lookCheck, 900);
}
export function install(MapView) {
  const M = MapView.prototype; if (M.__votes) return; M.__votes = true; const ds = M.drawShelter, bl = M.bulbs, dr = M.draw, up = M.update, tp = M.tap;
  M.drawShelter = function (ctx) { const r = ds.call(this, ctx); MAP = this; UIo = this.ui || UIo; try { drawMap(this, ctx); } catch (e) { /* never stops the map */ } return r; };
  M.bulbs = function (ctx, night) { const r = bl.call(this, ctx, night); try { drawLit(this, ctx, night); } catch (e) { /* never stops the map */ } return r; };
  // the parade's road has no cars on it while it's out
  M.draw = function () { const o = J && S && S.energy > 0 && law(), sp = o && o.draw === 'parade' && J.spots[HD.current()]; if (!sp || !sp.parade) return dr.apply(this, arguments); const all = this.cars, y = sp.parade[0]; this.cars = all.filter(c => Math.abs(c.y - y) > 14); try { return dr.apply(this, arguments); } finally { this.cars = all; } };
  M.update = function (dt) { const r = up.apply(this, arguments); try { mention(this, dt); } catch (e) { /* a line nobody hears */ } return r; };
  // Town Hall itself, once there's been a letter
  M.tap = function (x, y) { const b = J && S && S.votes && S.votes.n && HD.current() === 'midtown' && J.numbers.hall; if (b && x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3] && !(this.hitPerson(x, y) && this.v.z >= 1.4) && !this.hit(x, y)) { uk.sfx('pop'); page(this.ui); return; } return tp.apply(this, arguments); };
}
export const _test = { start, count, morning, answered, now, dirty, front, pickVote, set PH(v) { PH = v; }, mentionNow: () => { sayT = 0; }, clearOf };
