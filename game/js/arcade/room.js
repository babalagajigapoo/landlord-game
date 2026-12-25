// The room behind Suds City: finding it (the back door), the seven machines, fixing them, Hot, Ziggy's prize counter, and what it makes. The machines themselves: shell.js, games.js, birch.js.
// Numbers and words: data/arcade.json. Hooked in with installArcade(P, H) at the end of screen.js. Rafferty 2026-12-24.
// Saved in S.biz.laundry.back, which isn't there until the door's painted, so an old save is the same as ever:
//   { open: day, fix: { id: day }, top: { id: [name, score] }, mine: { id: best }, hot: { id: last day }, beat: { id: day }, gma: { id: 1 }, claw: 'fair', clawDay, told, prize: day, tix, plush: { id: n }, me: 'ABC', paid: day }
import { S } from '../game.js';
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as OWN from '../biz/own.js';
import * as TOWN from '../biz/town.js';
import * as MIX from '../mix.js';
import * as MUSIC from '../audio.js';
import { BizView } from '../biz/view.js';
import { LaundryView } from '../biz/laundryview.js';
import * as SH from './shell.js';
import { plush, PLUSH } from './games.js';

const INK = SH.INK, shade = SH.shade, still = () => uk.still();
export let A = null;                               // data/arcade.json
export const load = async (base = 'data/') => { try { const r = await fetch(base + 'arcade.json'); if (r.ok) A = await r.json(); } catch (e) { console.warn('back room', e); } return A; };
export const setData = d => { A = d; };
const num = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const cabOf = id => A.cabinets.find(c => c.id === id);

// ---------------------------------------------------------------- what's true
const R = () => OWN.rec('laundry');
export const back = () => (A && OWN.owns('laundry') && R().back) || null;
// the day the door is on the list: two to three weeks after the place is yours, always the same day in the same game
export const showsOn = () => { const r = R(), a = A.shows_after_days; return (r.bought || r.day || 0) + a.from + Math.floor(num('door' + (S.seed || 1)) * (a.to - a.from + 1)); };
export const state = () => !A || !OWN.owns('laundry') ? '' : back() ? 'open' : S.day >= showsOn() ? 'door' : '';
export function paint() {
  if (state() !== 'door' || S.cash < A.repaint) return false; G.addCash(-A.repaint);
  R().back = { open: S.day, fix: { claw: S.day }, top: Object.fromEntries(A.cabinets.flatMap(keysOf).map(k => [k.id, ['GMA', k.gma]])), mine: {}, hot: {}, beat: {}, gma: {}, claw: 'fair', clawDay: S.day, tix: 0, plush: {} }; return true;
}
export const fixed = id => !!back() && back().fix[id] != null;
export const running = () => A.cabinets.filter(c => fixed(c.id)).length;
export const priceOf = id => cabOf(id).price;
export function fix(id) { const b = back(), c = cabOf(id); if (!b || fixed(id) || S.cash < c.price) return false; G.addCash(-c.price); b.fix[id] = S.day; return true; }
export const hotLeft = (id, d = S.day) => { const b = back(), h = b && b.hot[id]; return h != null && h >= d ? h - d + 1 : 0; };
// Beat Tap keeps a top score for each song, 'beat.funk' in the save; the cabinet itself goes by the highest of them
const keysOf = c => c.songs ? c.songs.map(s => ({ id: c.id + '.' + s.id, gma: s.gma, most: s.most, name: s.name })) : [c];
export const topOf = (id, song) => { const c = cabOf(id), K = keysOf(c), g = k => (back() && back().top[k.id]) || ['GMA', k.gma]; return song ? g(K.find(k => k.id === id + '.' + song) || K[0]) : K.map(g).reduce((a, b) => b[1] > a[1] ? b : a); };
// a game's over: the score, whether it beat the top one, and the three letters
export function played(id, score, beat, name, song) {
  const b = back(), out = { tix: 0 }; if (!b) return out; const top = topOf(id, song)[1]; b.mine[id] = Math.max(b.mine[id] || 0, score);
  if (b.prize != null && score > 0) { out.tix = Math.max(1, Math.min(A.tickets.most, Math.round(score / Math.max(1, top) * 7))); b.tix += out.tix; }
  if (beat) { b.top[song ? id + '.' + song : id] = [name || 'YOU', score]; b.me = name || b.me; b.hot[id] = S.day + A.hot.days - 1; b.beat[id] = S.day; delete b.gma[id]; } return out;
}
export const win = id => { const b = back(); b.plush[id] = (b.plush[id] || 0) + 1; return b.plush[id]; };
export function openCounter() { const b = back(), P = A.prize_counter; if (!b || b.prize != null || running() < P.after_cabinets || S.cash < P.price) return false; G.addCash(-P.price); b.prize = S.day; return true; }
export function trade(id) { const b = back(), p = A.plush.find(q => q.id === id); if (!b || !p || p.rare || b.tix < A.tickets.trade) return false; b.tix -= A.tickets.trade; win(id); return true; }
export function setClaw(k) { const b = back(); if (!b || b.claw === k || !(k in A.claw_setting) || k === 'letter_after') return; b.claw = k; b.clawDay = S.day; }
// what the room makes in a day, before how busy the laundromat is
export function dayOf(d = S.day) {
  const b = back(); if (!b || b.open > d) return 0; let n = A.room_open_day + (b.prize != null && b.prize <= d ? A.prize_counter.day : 0);
  for (const c of A.cabinets) if (fixed(c.id) && b.fix[c.id] <= d) n += c.day * (c.id === 'claw' ? A.claw_setting[b.claw] || 1 : 1) * (hotLeft(c.id, d) && b.beat[c.id] <= d ? A.hot.k : 1); return n;
}
// every morning, after the laundromat's own sums: its line in yesterday's money, GMA, and the mother of three
export function morning(d, news, rnd = Math.random) {
  const b = back(), r = R(); if (!b) return; const y = (r.log || []).slice(-1)[0], W = A.words;
  if (y && y.day === d - 1 && y.fed > 0 && (b.paid || 0) < d - 1) {
    const n = Math.round(dayOf(d - 1) * OWN.regularsK(OWN.rules('laundry'))); b.paid = d - 1;
    if (n > 0) { G.addCash(n); y.back = n; y.net += n; const q = (news || []).find(x => x.biz === 'laundry'); if (q) q.text += ' ' + fill(W.news, { n: G.fmtMoney(n) }); }
  }
  for (const c of A.cabinets) {
    for (const k of keysOf(c)) { const t = b.top[k.id], g = A.gma; if (!t || t[0] === 'GMA' || b.beat[c.id] !== d - 1 || rnd() >= g.chance) continue;
    const n = t[1] * (1 + g.over[0] + rnd() * (g.over[1] - g.over[0])), step = n > 10000 ? 50 : n > 2000 ? 10 : 5, s = Math.ceil(n / step) * step; if (s > k.most) continue; b.top[k.id] = ['GMA', s]; b.gma[c.id] = 1; }
  }
  if (b.claw === 'vinny' && d - b.clawDay >= A.claw_setting.letter_after) {
    b.claw = 'fair'; b.clawDay = d; if (G.bizText) G.bizText('inez', [b.told ? W.vinny_text2 : W.vinny_text]);
    if (!b.told) { if (!S.lgHeads) S.lgHeads = []; S.lgHeads.push({ day: d, head: W.vinny_head, sub: W.vinny_sub }); } b.told = 1;
  }
}
// Ziggy's afternoons, once there's a counter (unless he's got a shift somewhere else)
export const ziggyOn = (h = G.hour()) => { const b = back(), L = OWN.rules('laundry'); return !!b && b.prize != null && h >= Math.max(12, L.hours[0]) && h < Math.min(18, L.hours[1]) && !OWN.shutToday('laundry') && OWN.rosterAt('laundry', h).length > 0; };
export const ziggyHere = h => ziggyOn(h) && ['laundry', null].includes(OWN.atWork('ziggy', h));      // (he works there whether or not he's one of your tenants)
OWN.ext.also = (who, h) => who === 'ziggy' && ziggyOn(h) ? 'laundry' : null;

const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => o && o[k] != null ? o[k] : '');

// ---------------------------------------------------------------- the back door, in the laundromat's own picture. Always there; it only does something once it's on the list
const DOOR = { x: 7, y: 38, w: 13, h: 28 };
LaundryView.prototype.back = function () {
  const q = (x, y, w, h, c) => this.R(DOOR.x + x, DOOR.y + y, w, h, c), k = state(), c = k === 'open' ? '#3fa79a' : '#8f8a78'; q(-1, -1, 15, 29, INK); q(0, 0, 13, 28, c); q(0, 0, 13, 1, shade(c, .25)); q(12, 0, 1, 28, shade(c, -.25)); q(2, 3, 9, 9, shade(c, -.14)); q(2, 15, 9, 10, shade(c, -.14)); q(2, 11, 9, 1, shade(c, .18)); q(2, 24, 9, 1, shade(c, .18)); q(10, 13, 2, 2, '#e8c860');
  if (k !== 'open') { q(4, 5, 3, 2, '#b8b29a'); q(8, 9, 2, 3, '#b8b29a'); q(3, 18, 2, 4, '#6e6a5c'); q(7, 21, 3, 1, '#b8b29a'); q(1, 26, 4, 1, '#6e6a5c'); } else { q(0, 27, 13, 1, '#ff9ad8'); q(-1, 28, 15, 1, 'rgba(255,130,210,.55)'); }
};
const lvTap = LaundryView.prototype.tap; LaundryView.prototype.tap = function (x, y) { if (this.onDoor && x > DOOR.x - 4 && x < DOOR.x + DOOR.w + 4 && y > DOOR.y - 3 && y < DOOR.y + DOOR.h + 3 && this.onDoor()) return; return lvTap.apply(this, arguments); };

// ---------------------------------------------------------------- the room. Its own dots: 372 by 236
const RW = 372, RH = 236, WALL = 128, BASE = 140, CX = i => 76 + i * 32, PC = { x: 292, w: 74 };
const B = { layout: { picture: { x: 0, y: 0, w: RW, h: RH } }, points: {}, spots: {}, focus: [96, 110] };
// a very small alphabet for the signs
const ABC = { A: '757755', B: '656656', C: '744447', D: '655556', E: '746447', G: '745557', H: '557555', I: '722227', K: '556655', L: '444447', M: '577755', N: '577755', P: '757444', R: '757655', S: '747117', U: '555557', W: '557775', T: '722222', O: '755557' };
const tiny = (g, s, x, y, c) => { g.fillStyle = c; x -= Math.floor((s.length * 4 - 1) / 2); for (const q of s) { const m = ABC[q]; if (m) [...m].forEach((v, j) => { for (let i = 0; i < 3; i++) if (+v >> (2 - i) & 1) g.fillRect(x + i, y + j, 1, 1); }); x += 4; } };
const SHORT = { claw: 'CLAW', dodge: 'LANES', muncher: 'MUNCH', siege: 'SIEGE', pinball: 'PINBALL', beat: 'BEAT', brawler: 'BRAWL' };
const kept = new Map(), canvas = (k, w, h, f) => { let c = kept.get(k); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d', { willReadFrequently: true })); kept.set(k, c); } return c; };
const px = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const grey = (g, w, h, k = .72, d = .42) => { const m = g.getImageData(0, 0, w, h), a = m.data; for (let i = 0; i < a.length; i += 4) { const l = a[i] * .35 + a[i + 1] * .45 + a[i + 2] * .2; for (let j = 0; j < 3; j++) a[i + j] = (a[i + j] * (1 - k) + (l * .8 + [26, 24, 34][j]) * k) * d + [16, 13, 34][j] * (1 - d) * .8; } g.putImageData(m, 0, 0); };
// one machine, 28 by 56, without what's on its screen. Off ones are the same machine under years of dust
const cabArt = (c, on) => canvas('cab' + c.id + on, 28, 57, g => {
  const q = (...a) => px(g, ...a), b = c.body, dk = shade(b, -.32), lt = shade(b, .3); q(0, 0, 28, 57, INK); q(1, 1, 26, 55, b); q(1, 1, 1, 55, lt); q(23, 1, 4, 55, dk); q(1, 1, 26, 9, on ? c.sign : shade(c.sign, -.2)); q(1, 1, 26, 1, c.trim); q(1, 9, 26, 1, c.trim); tiny(g, SHORT[c.id], 14, 2, on ? '#fff8dc' : '#8a8698');
  if (c.id === 'claw') { q(2, 11, 24, 28, INK); q(3, 12, 22, 26, '#3a1856'); q(3, 32, 22, 6, '#7a3a86'); } else { q(2, 11, 24, 20, INK); q(3, 12, 22, 18, on ? '#141030' : '#14121c'); if (!on) { q(5, 14, 1, 6, '#2c2a3a'); q(6, 13, 1, 3, '#2c2a3a'); } q(1, 31, 26, 7, lt); q(1, 31, 26, 1, '#fff'); q(1, 37, 26, 1, dk); q(6, 32, 1, 4, INK); q(5, 31, 3, 2, c.trim); for (const x of [14, 18, 22]) { q(x, 33, 3, 2, INK); q(x, 33, 2, 1, c.trim); } }
  q(2, 41, 20, 1, c.trim); q(8, 44, 9, 9, INK); q(9, 45, 7, 7, '#4a4658'); q(10, 46, 2, 3, '#ff9a3a'); q(13, 46, 2, 3, '#ff9a3a'); q(10, 50, 5, 1, INK); q(1, 55, 26, 1, dk);
  if (!on) { grey(g, 28, 57); for (let i = 0; i < 34; i++) q(1 + num('d' + c.id + i) * 25, num('e' + c.id + i) ** 2 * 54, 1 + i % 2, 1, 'rgba(190,186,206,.28)'); q(1, 0, 25, 1, '#6a6680'); for (let i = 0; i < 6; i++) { q(1 + i, 6 - i, 1, 1, '#7a7690'); q(1, 2 + i, 1, 1, '#5c586e'); } }
});
// what each one shows while nobody plays, 22 by 18. o: left top corner
const SHOW = {
  dodge: (q, t) => { q(0, 0, 22, 18, '#2f3040'); q(0, 0, 3, 18, '#4fae58'); q(19, 0, 3, 18, '#4fae58'); for (let i = -1; i < 4; i++) q(8, (i * 6 + t * 16 % 6), 1, 3, '#fff'), q(13, (i * 6 + t * 16 % 6), 1, 3, '#fff'); q(4 + (Math.floor(t * .7) % 3) * 5, 12, 3, 5, '#ff5a4a'); q(4 + (Math.floor(t * .7 + 1) % 3) * 5, (t * 9) % 18, 3, 4, '#ffd23c'); },
  muncher: (q, t) => { q(0, 0, 22, 18, '#1f4a50'); for (let i = 0; i < 30; i++) if (i % 2) q(i % 6 * 4 + (Math.floor(i / 6) % 2) * 4 - 4, Math.floor(i / 6) * 4, 4, 4, '#275860'); const k = t * 5 % 56, at = u => { u = (u + 56) % 56; return u < 16 ? [2 + u, 3] : u < 28 ? [18, 3 + u - 16] : u < 44 ? [18 - (u - 28), 15 - 2] : [2, 13 - (u - 44) * 10 / 12]; }; for (let i = 3; i > 0; i--) { const [x, y] = at(k - i * 3.4); q(x - 1, y - 1, 3, 3, i % 2 ? '#c8ccd8' : '#e8eaf2'); } const [x, y] = at(k); q(x - 1, y - 2, 4, 4, '#6ae04a'); q(x, y - 2, 1, 1, '#123'); q(10, 8, 3, 3, '#ffce3c'); q(11, 9, 1, 1, '#fff0a8'); },
  siege: (q, t) => { q(0, 0, 22, 18, '#0c0c2c'); for (let i = 0; i < 5; i++) q(i * 5 + 1, (i * 7 + t * 5) % 18, 1, 1, '#9a9ae0'); for (let i = 0; i < 3; i++) { const x = 3 + i * 6 + Math.round(Math.sin(t * 2) * 2); q(x, 3, 4, 1, '#8a86b8'); q(x + 1, 4, 2, 3, '#f0c8a4'); } q(10 + Math.sin(t) * 7, 13, 3, 3, '#4ad6ff'); q(11 + Math.sin(t) * 7, 12 - (t * 12) % 9, 1, 2, '#8dff9a'); for (let i = 0; i < 4; i++) q(1 + i * 5, 16, 4, 2, '#ffe08a'); },
  pinball: (q, t) => { q(0, 0, 22, 18, '#2a1030'); for (const [a, b, c] of [[5, 4, '#ff6a8a'], [14, 4, '#5ad0ff'], [10, 8, '#ffd23c']]) q(a, b, 3, 3, Math.floor(t * 4) % 5 === a % 5 ? '#fff' : c); q(4, 14, 5, 1, '#fff0a8'); q(13, 14, 5, 1, '#fff0a8'); q(3 + Math.abs(t * 11 % 32 - 16), 2 + Math.abs(t * 9 % 22 - 11), 2, 2, '#fff'); q(0, 0, 1, 18, '#c8434a'); q(21, 0, 1, 18, '#c8434a'); },
  beat: (q, t) => { q(0, 0, 22, 18, '#0e2634'); q(1, 14, 20, 1, '#ff7ac0'); for (let i = 0; i < 4; i++) { q(2 + i * 5, 0, 3, 18, '#143646'); const y = (t * 9 + i * 7) % 18; q(2 + i * 5, y, 3, 2, ['#ff7ac0', '#7af0ff', '#ffe04a', '#8df0a0'][i]); } },
  brawler: (q, t) => { q(0, 0, 22, 18, '#58283a'); q(0, 1, 5, 4, '#17203f'); q(17, 1, 5, 4, '#17203f'); q(2, 3, 1, 1, '#ffd98a'); q(19, 2, 1, 1, '#ffd98a'); q(0, 6, 22, 1, '#e0a24a'); q(0, 10, 22, 1, '#e0a24a'); const s = Math.sin(t * 3); q(9, 0, 4, 2, '#e2deec'); q(7, 2, 8, 3, '#e2deec'); q(8, 4, 6, 4, '#f2c8ac'); q(8, 5, 2, 2, '#f070a8'); q(12, 5, 2, 2, '#f070a8'); q(9, 5, 1, 1, INK); q(12, 5, 1, 1, INK); q(6, 8, 10, 6, '#b85a90'); q(10, 8, 2, 6, '#fbeedd'); for (const [x, u] of [[3, s > .6], [16, s < -.6]]) { q(x + (x < 9 ? 1 : 0), u ? 5 : 11, 2, u ? 5 : 2, '#b85a90'); q(x, u ? 2 : 8, 3, 3, '#f070a8'); q(x, u ? 2 : 8, 1, 1, '#ffc0dc'); } q(0, 14, 22, 1, '#d2e6e0'); q(0, 15, 22, 3, '#a83a42'); q(4, 13, 4, 4, '#ffce3c'); q(14, 13, 4, 4, '#ffce3c'); q(4, 13, 1, 1, '#fff0a8'); q(14, 13, 1, 1, '#fff0a8'); }
};
const glowArt = c => canvas('glow' + c, 64, 40, g => { const n = parseInt(c.slice(1), 16), q = a => `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; for (let y = 0; y < 40; y += 2) for (let x = 0; x < 64; x += 2) { const d = Math.hypot((x - 31) / 32, (y - 12) / 28); if (d < 1) px(g, x, y, 2, 2, q(Math.round((1 - d) * 5) / 5 * .34)); } });
// the carpet: planets, stars and squiggles, like every one of these rooms had
const carpet = () => canvas('carpet', RW, RH - WALL, g => {
  const q = (...a) => px(g, ...a), C = ['#ff6ab0', '#4ad6e8', '#ffd24a', '#8a6af0', '#6ae08a']; q(0, 0, RW, RH - WALL, '#241c4c'); for (let i = 0; i < 700; i++) q(num('a' + i) * RW, num('b' + i) * 108, 1, 1, i % 3 ? '#2e2560' : '#1e173f'); let n = 0;
  for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) { const X = x * 30 + (y % 2) * 15 + num('x' + n) * 8, Y = 6 + y * 23 + num('y' + n) * 7, c = shade(C[(n * 3 + y) % 5], -.25), k = (n * 5 + x) % 4; n++; if (k === 0) { q(X + 2, Y, 5, 9, c); q(X, Y + 2, 9, 5, c); q(X + 1, Y + 1, 7, 7, c); q(X + 2, Y + 2, 3, 2, shade(c, .3)); for (let i = 0; i < 15; i++) q(X - 3 + i, Y + 7 - i * .4, 1, 1, '#e8dcff'); } else if (k === 1) { q(X + 2, Y, 1, 5, c); q(X, Y + 2, 5, 1, c); q(X + 1, Y + 1, 3, 3, c); q(X + 2, Y + 2, 1, 1, '#fff'); } else if (k === 2) for (let i = 0; i < 14; i++) q(X + i, Y + 3 + Math.round(Math.sin(i * .9) * 2.4), 2, 2, c); else { q(X, Y, 3, 3, c); q(X + 6, Y + 5, 2, 2, C[(n + 1) % 5]); } }
});
const wall = () => canvas('wall', RW, WALL, g => {
  const q = (...a) => px(g, ...a); q(0, 0, RW, 30, '#16112e'); for (let i = 0; i < 24; i++) { q(i * 16, 0, 1, 30, '#1f1840'); } q(0, 10, RW, 1, '#1f1840'); q(0, 21, RW, 1, '#1f1840'); q(0, 25, RW, 4, '#3a3260'); q(0, 25, RW, 1, '#574c88'); q(0, 30, RW, 98, '#33265e'); q(0, 30, RW, 2, '#241a48'); q(0, 74, RW, 3, '#ff6ab0'); q(0, 78, RW, 2, '#4ad6e8'); q(0, 81, RW, 47, '#2a1f50'); q(0, 122, RW, 6, '#1a1336'); q(0, 122, RW, 1, '#4a3c7c');
  for (let i = 0; i < 40; i++) { const x = num('s' + i) * RW, y = 33 + num('t' + i) * 38; q(x, y, 1, 1, i % 3 ? '#5a4c90' : '#8a7cc8'); } const P = (x, y, r, c) => { for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); q(x - w, y + j, w * 2 + 1, 1, j < -r / 3 ? shade(c, .15) : c); } }; P(66, 52, 9, '#5c4a94'); for (let i = 0; i < 31; i++) q(51 + i, 58 - i * .35, 1, 1, '#8a7cc8'); P(262, 50, 7, '#704a86'); P(259, 47, 2, '#5c3a70'); P(40, 62, 3, '#5a6aa8');
  // the way back to the laundromat, a change machine
  q(7, 82, 24, 46, INK); q(9, 84, 20, 44, '#f4e2b8'); q(9, 84, 20, 12, '#cfe8f4'); q(12, 98, 14, 30, '#e8cf98'); q(9, 124, 20, 4, '#c8a86a'); q(13, 104, 12, 14, '#dfe6f0'); q(16, 108, 6, 6, '#8fb4d4'); q(38, 92, 18, 36, INK); q(39, 93, 16, 34, '#4a5a8a'); q(39, 93, 16, 8, '#8df0a0'); tiny(g, 'COIN', 47, 94, INK); q(42, 104, 10, 3, INK); q(42, 109, 4, 2, '#ffce3c'); q(43, 116, 8, 6, INK); q(44, 118, 6, 3, '#c8ccd8');
});
const bear = () => canvas('bear', 34, 36, g => { const q = (...a) => px(g, ...a), o = (x, y, r, c, k = 1) => { for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j) * k); q(x - w, y + j, w * 2 + 1, 1, c); } }, f = '#c88a4a', L = [[8, 5, 4], [26, 5, 4], [17, 11, 9], [17, 25, 10], [6, 22, 4], [28, 22, 4], [8, 32, 4], [26, 32, 4]]; for (const [x, y, r] of L) o(x, y, r + 1, INK); for (const [x, y, r] of L) o(x, y, r, f); o(8, 5, 2, '#f0c898'); o(26, 5, 2, '#f0c898'); o(17, 26, 6, '#f0c898'); o(17, 14, 4, '#f0c898'); q(12, 9, 2, 3, INK); q(20, 9, 2, 3, INK); q(16, 12, 3, 2, INK); q(12, 18, 10, 3, '#e0484f'); q(15, 18, 4, 5, '#e0484f'); o(8, 32, 2, '#f0c898'); o(26, 32, 2, '#f0c898'); });

// who's in there: made-up people from town. They come in by the door, play, watch whoever's on a hot one, and go
class RoomSim {
  constructor() { this.t = 0; this.cust = []; this.staff = []; this.next = 1; this.n = 0; this.open = false; }
  want() { return this.open ? Math.min(7, 1 + Math.ceil(running() * .75) + A.cabinets.filter(c => hotLeft(c.id)).length) : 0; }
  spot() {      // [x, y, facing, what]
    const on = A.cabinets.map((c, i) => [c, i]).filter(([c]) => fixed(c.id)), used = this.cust.map(p => p.at), L = on.filter(([c]) => !used.includes(c.id)), H = on.filter(([c]) => hotLeft(c.id) && used.filter(u => u === c.id + '+' || u === c.id + '-').length < 2);
    if (H.length && Math.random() < .5) { const [c, i] = H[Math.floor(Math.random() * H.length)], k = used.includes(c.id + '+') ? '-' : '+'; return [CX(i) + (k === '+' ? 11 : -11), BASE + 17, 'up', c.id + k]; }
    if (L.length) { const [c, i] = L[Math.floor(Math.random() * L.length)]; return [CX(i), BASE + 7, 'up', c.id]; } return used.includes('coin') ? null : [47, 137, 'up', 'coin'];
  }
  come(there) { const s = this.spot(); if (!s) return; let k; do k = Math.floor(Math.random() * 900); while (this.cust.some(p => p.lookId === k)); const p = { id: 'arc' + this.n++, lookId: k, x: 19, y: 132, dir: 'down', st: 'walk', t: Math.random() * 3, at: s[3], to: null, stay: 0, seen: 0 }; this.go(p, s); if (there) { p.x = s[0]; p.y = s[1]; p.dir = s[2]; p.st = 'stand'; p.path = []; p.stay = 5 + Math.random() * 14; } this.cust.push(p); }
  go(p, s) { const lane = 166 + (p.lookId % 4) * 6; p.at = s[3]; p.face = s[2]; p.st = 'walk'; p.path = [[p.x, lane], [s[0], lane], [s[0], s[1]]]; }
  step(dt) {
    this.t += dt; if (this.cust.filter(p => p.at !== 'out').length < this.want() && (this.next -= dt) <= 0) { this.next = 2 + Math.random() * 5; this.come(); }
    for (const p of this.cust) {
      p.t += dt; if (p.emote && (p.emote.t -= dt) <= 0) p.emote = null;
      if (p.st === 'walk') { const q = p.path[0]; if (!q) { p.st = 'stand'; p.dir = p.face; p.t = 0; p.stay = 9 + Math.random() * 16; if (p.at === 'out') p.gone = true; continue; } const dx = q[0] - p.x, dy = q[1] - p.y, d = Math.hypot(dx, dy), s = 26 * dt; if (d <= s) { p.x = q[0]; p.y = q[1]; p.path.shift(); } else { p.x += dx / d * s; p.y += dy / d * s; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'; } }
      else { p.stay -= dt; if (!p.emote && p.at !== 'coin' && Math.random() < dt * .05) p.emote = { k: Math.random() < .7 ? 'heart' : 'mad', t: 1.6 }; if (p.stay <= 0 || !this.open) { p.seen++; const s = this.open && p.seen < 3 && Math.random() < .6 ? this.spot() : null; this.go(p, s || [19, 132, 'up', 'out']); } }
    }
    this.cust = this.cust.filter(p => !p.gone);
  }
}
class RoomView extends BizView {
  constructor(c, o) { super(c, B, o); this.lamps = 9; this.pick = null; }
  tap(x, y) { this.onPick(x > 2 && x < 34 && y > 78 && y < 134 ? 'door' : x > PC.x - 4 && y > 44 && y < 160 ? 'counter' : (i => i >= 0 && i < 7 && y > 78 && y < BASE + 24 ? A.cabinets[i].id : null)(Math.floor((x - 60) / 32))); }
  person(p) { if (p.id !== 'ziggy') return super.person(p); const F = this.o.art && this.o.art.frames, u = p.t % 9, r = F && F['ziggy_' + (p.t % 4.2 > 4.05 ? 'blink_0' : u > 6.5 ? 'talk_' + Math.floor(p.t * 5) % 2 : 'idle_' + Math.floor(p.t * 1.6) % 2)]; if (r) this.ctx.drawImage(this.o.art.img, r[0], r[1], r[2], r[3], p.x - 12, p.y - r[3] + 1, r[2], r[3]); }
  draw() {
    const v = this.v, g = this.ctx = v.ctx, S0 = this.sim, t = still() ? 1.3 : this.t, q = (...a) => px(g, ...a), L = this.lamps, hour = G.hour(); if (v.W < 2 || !A || !back()) return;
    v.screen(); q(0, 0, v.c.width, v.c.height, '#120d28'); v.apply(); g.drawImage(wall(), 0, 0); g.drawImage(carpet(), 0, WALL); const n = running(), b = back(), all = S0.cust.slice(); q(0, WALL, RW, 3, 'rgba(10,6,30,.45)');
    // the tube lights, and the neon
    for (let i = 0; i < 4; i++) { const x = 40 + i * 92, on = L > 2 + i; q(x - 1, 29, 42, 5, INK); q(x, 30, 40, 3, on ? '#f4ecff' : '#4a4270'); if (on) { g.globalAlpha = .1; for (let j = 0; j < 4; j++) q(x - 6 - j * 5, 34 + j * 14, 52 + j * 10, 14, '#d8c8ff'); g.globalAlpha = 1; } }
    { const on = L > 1 && !(L < 2 && Math.floor(t * 13) % 3); if (on) { g.globalAlpha = .18; q(127, 38, 118, 32, '#ff5ab0'); q(121, 43, 130, 22, '#ff5ab0'); g.globalAlpha = 1; } q(130, 41, 112, 26, INK); q(131, 42, 110, 24, '#2a1c4a'); SH.text(g, 'GAME ROOM', 186, 46, on ? '#ffe0f4' : '#5a4a78', { align: 'center', size: 1, sx: 2, sy: 2, shadow: on ? '#ff4aa8' : '#3a2c58' }); }
    // the machines, with their light on the floor
    A.cabinets.forEach((c, i) => { const on = fixed(c.id), x = CX(i), hot = on && hotLeft(c.id); if (on) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = hot ? 1 : .75; g.drawImage(glowArt(hot ? '#ffb04a' : c.body), x - 32, BASE - 8); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } });
    A.cabinets.forEach((c, i) => {
      const on = fixed(c.id), x = CX(i) - 14, y = BASE - 57, hot = on && hotLeft(c.id); g.globalAlpha = .4; q(x - 1, BASE - 1, 30, 3, '#0a0620'); g.globalAlpha = 1; g.drawImage(cabArt(c, on ? 1 : 0), x, y); const o = (a, d, w, h, k) => { const X = Math.max(0, Math.round(a)), Y = Math.max(0, Math.round(d)), W = Math.min(22, Math.round(a) + w) - X, H = Math.min(c.id === 'claw' ? 26 : 18, Math.round(d) + h) - Y; if (W > 0 && H > 0) q(x + 3 + X, y + 12 + Y, W, H, k); };
      if (c.id === 'claw') { g.save(); g.beginPath(); g.rect(x + 3, y + 12, 22, 26); g.clip(); if (!on) g.globalAlpha = .4; [['raccoon', 1, 25], ['dot', 13, 25], ['ferret', 7, 28]].forEach(([k, a, d]) => g.drawImage(plush(k), x + 1 + a, y + d - 2)); g.restore(); const X = 10 + Math.sin(t * .8) * 7; o(0, 2, 22, 1, '#8f96aa'); o(X, 2, 2, 5, '#c8ccd8'); o(X - 2, 7, 6, 2, '#d8dce8'); o(X - 2, 9, 1, 2, '#d8dce8'); o(X + 3, 9, 1, 2, '#d8dce8'); } else if (on && SHOW[c.id]) SHOW[c.id](o, t + i * 3.1);
      if (on) { g.globalAlpha = .14; for (let j = 0; j < 8; j++) q(x + 14 - j, y + 12 + j, 4, 1, '#fff'); g.globalAlpha = 1; } if (hot) for (let j = 0; j < 14; j++) { const k = Math.floor(t * 5 + j) % 3 === 0; q(x + 1 + j * 2, y - 2, 1, 1, k ? '#fff' : '#ffb04a'); } if (this.pick === c.id) { q(x - 3, y - 4, 6, 1, '#fff'); q(x - 3, y - 4, 1, 6, '#fff'); q(x + 25, y - 4, 6, 1, '#fff'); q(x + 30, y - 4, 1, 6, '#fff'); q(x - 3, BASE + 3, 6, 1, '#fff'); q(x - 3, BASE - 2, 1, 6, '#fff'); q(x + 25, BASE + 3, 6, 1, '#fff'); q(x + 30, BASE - 2, 1, 6, '#fff'); }
    });
    // the prize counter: two shelves for the plush, the bear nobody has won for good, the glass case
    const pc = b.prize != null, X = PC.x, dim = c => pc ? c : shade(c, -.5); q(X, 74, PC.w, 38, INK); q(X + 2, 74, PC.w - 4, 37, pc ? '#4a2f6e' : '#1c1534'); for (const y of [92, 110]) { q(X, y, PC.w, 3, INK); q(X + 1, y, PC.w - 2, 2, dim('#b87a44')); } q(X, 74, 2, 38, INK); q(X + PC.w - 2, 74, 2, 38, INK);
    PLUSH.forEach((id, i) => { const x = X + 2 + (i % 5) * 14, y = i < 5 ? 76 : 94; if (b.plush[id]) g.drawImage(plush(id), x, y); else if (pc) { q(x + 4, y + 13, 6, 1, 'rgba(255,255,255,.14)'); } }); if (pc) { g.drawImage(bear(), X + 21, 40); q(X + 48, 66, 20, 8, INK); q(X + 49, 67, 18, 6, '#fff4dc'); tiny(g, 'NO', X + 58, 67, '#c8434a'); }
    const zig = pc && ziggyHere(hour); if (zig) { const z = this.zig || (this.zig = { id: 'ziggy', x: X + 37, y: 131, dir: 'down', st: 'stand', t: 0 }); z.t = t; }
    const Z = all.map(p => [p.y, () => this.person(p)]); if (zig) Z.push([143, () => this.person(this.zig)]);
    Z.push([150, () => { q(X - 1, 131, PC.w + 2, 24, INK); q(X, 132, PC.w, 4, dim('#e8b45c')); q(X, 132, PC.w, 1, dim('#ffe0a0')); q(X, 136, PC.w, 18, dim('#8a4a9a')); q(X + 4, 138, PC.w - 8, 11, INK); q(X + 5, 139, PC.w - 10, 9, dim('#bfe4f0')); if (pc) for (let i = 0; i < 9; i++) { const c = ['#ff6ab0', '#ffd24a', '#6ae08a', '#4ad6e8'][i % 4]; q(X + 8 + i * 7, 143, 4, 4, c); q(X + 9 + i * 7, 142, 2, 1, '#fff'); } q(X + 5, 139, 12, 1, '#fff'); q(X + 60, 128, 7, 4, INK); q(X + 61, 129, 5, 2, '#ffce3c'); q(X + 63, 127, 1, 1, '#ffce3c'); }]);
    Z.push([204, () => { for (const x of [112, 222]) { q(x, 192, 44, 6, INK); q(x + 1, 193, 42, 4, '#e0484f'); q(x + 1, 193, 42, 1, '#ff8a8a'); q(x + 4, 198, 3, 6, INK); q(x + 37, 198, 3, 6, INK); } }]); Z.sort((a, c) => a[0] - c[0]).forEach(z => z[1]());
    // how dark it is: a little less with every machine that runs. While it's being found, only what's been lit
    const dk = L < 9 ? Math.max(.1, .74 - Math.max(0, L - 1) * .1) : .34 - n * .035; g.fillStyle = `rgba(10,6,34,${dk})`; if (L < 6) { const x = CX(0) - 14; g.fillRect(0, 0, x, RH); g.fillRect(x + 28, 0, RW - x - 28, RH); g.fillRect(x, 0, 28, BASE - 57); g.fillRect(x, BASE, 28, RH - BASE); } else { g.globalAlpha = 1; q(0, 0, RW, 74, `rgba(10,6,34,${dk})`); q(0, 160, RW, RH - 160, `rgba(10,6,34,${dk * .8})`); q(0, 74, RW, 86, `rgba(10,6,34,${dk * .4})`); }
    for (const p of all) this.emote(p); this.words(g, v, zig ? [...all, this.zig] : all);
  }
}

// ---------------------------------------------------------------- painting the door. A few swipes of a brush, and it opens
function finding(root, W) {
  return new Promise(done => {
    const cv = document.createElement('canvas'); cv.className = 'bk-c'; root.appendChild(cv); const say = document.createElement('div'); say.className = 'bk-say'; say.textContent = W.paint_how; root.appendChild(say); const sk = document.createElement('button'); sk.className = 'hback bk-skip'; sk.textContent = W.skip; root.appendChild(sk);
    const r = root.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1), u = Math.max(1, Math.floor(r.width * dpr / 130)), w = Math.ceil(r.width * dpr / u), h = Math.ceil(r.height * dpr / u), DW = 78, DH = 166, dx = Math.round((w - DW) / 2), dy = Math.max(44, Math.round((h - DH) * .42)); cv.width = w * u; cv.height = h * u;
    const g = document.createElement('canvas'); g.width = w; g.height = h; const c = g.getContext('2d'), out = cv.getContext('2d'); out.imageSmoothingEnabled = false;
    const face = (col, old) => { const e = document.createElement('canvas'); e.width = DW; e.height = DH; const x = e.getContext('2d'), q = (...a) => px(x, ...a); q(0, 0, DW, DH, col); for (const [y, k] of [[12, 60], [88, 62]]) { q(12, y, 54, k, shade(col, -.2)); q(14, y + 2, 52, k - 2, shade(col, -.07)); q(14, y + k - 1, 52, 1, shade(col, .22)); q(65, y + 2, 1, k - 2, shade(col, .16)); } q(0, 0, DW, 1, shade(col, .3)); q(0, 0, 1, DH, shade(col, .2)); q(DW - 2, 0, 2, DH, shade(col, -.25)); if (old) for (let i = 0; i < 60; i++) { const X = num('p' + i) * 74, Y = num('q' + i) * 162, k = 1 + num('r' + i) * 5; q(X, Y, k, k * .8, i % 3 ? '#b8b29a' : '#6e6a5c'); q(X, Y + k * .8, k, 1, '#5c584c'); } return e; };
    const was = face('#8f8a78', 1), now = face('#3fa79a', 0), mask = document.createElement('canvas'); mask.width = DW; mask.height = DH; const m = mask.getContext('2d'), mix = document.createElement('canvas'); mix.width = DW; mix.height = DH; const mx = mix.getContext('2d'), CELL = 8, hit = new Set(), all = Math.floor(DW / CELL) * Math.floor(DH / CELL);
    let st = 'paint', t = 0, br = [w / 2 + 34, dy + DH + 14], on = false, last = performance.now(), gone = false, snd = 0; const dab = (x, y) => { x -= dx; y -= dy; if (x < -8 || y < -8 || x > DW + 8 || y > DH + 8) return; for (let i = -9; i < 9; i++) { m.fillStyle = '#000'; const k = num('h' + i) * 3; m.fillRect(Math.round(x + i), Math.round(y - 5 + k), 1, 9); } for (let i = -1; i <= 1; i++) { const a = Math.floor((x + i * 7) / CELL), b = Math.floor(y / CELL); if (a >= 0 && b >= 0 && a < Math.floor(DW / CELL) && b < Math.floor(DH / CELL)) hit.add(a + '/' + b); } };
    const at = e => { const q = cv.getBoundingClientRect(); return [(e.clientX - q.left) * dpr / u, (e.clientY - q.top) * dpr / u]; }, end = () => { if (gone) return; gone = true; cv.remove(); say.remove(); sk.remove(); done(); }; sk.onclick = () => { uk.sfx('tick', { vol: .5 }); end(); };
    cv.onpointerdown = e => { if (st !== 'paint') { if (t > .25) end(); return; } on = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} br = at(e); dab(...br); }; cv.onpointerup = cv.onpointercancel = () => { on = false; };
    cv.onpointermove = e => { if (!on || st !== 'paint') return; const p = at(e), d = Math.hypot(p[0] - br[0], p[1] - br[1]), n = Math.ceil(d / 3); for (let i = 1; i <= n; i++) dab(br[0] + (p[0] - br[0]) * i / n, br[1] + (p[1] - br[1]) * i / n); br = p; };
    finding.at = { cover: () => hit.size / all, state: () => st, skip: end, box: () => { const q = cv.getBoundingClientRect(), k = u / dpr; return { x: q.left + dx * k, y: q.top + dy * k, w: DW * k, h: DH * k }; } };
    const draw = () => {
      const q = (...a) => px(c, ...a); q(0, 0, w, h, '#a9c6d6'); for (let y = 0; y * 14 < h; y++) for (let x = -1; x * 26 < w; x++) { q(x * 26 + (y % 2) * 13, y * 14, 25, 13, y % 2 ? '#b2cedd' : '#aecbda'); } q(0, dy + DH, w, h, '#e8e2d2'); for (let y = 0; y < 14; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2) q(x * 16, dy + DH + y * 12, 16, 12, '#d4ccb8'); q(0, dy + DH, w, 3, '#7a90a4'); q(dx - 7, dy - 7, DW + 14, DH + 7, INK); q(dx - 5, dy - 5, DW + 10, DH + 5, '#e9e4d6'); q(dx - 1, dy - 1, DW + 2, DH + 1, INK);
      mx.globalCompositeOperation = 'source-over'; mx.clearRect(0, 0, DW, DH); mx.drawImage(st === 'paint' ? mask : now, 0, 0); mx.globalCompositeOperation = 'source-in'; mx.drawImage(now, 0, 0); const k = st === 'swing' ? 1 - .82 * (u2 => u2 * u2 * (3 - 2 * u2))(Math.min(1, t / 1.1)) : 1;
      if (k < 1) { q(dx, dy, DW, DH, '#0c0822'); const a = 1 - k; c.globalAlpha = Math.min(1, a * 1.3); q(dx + 30, dy + 70, 34, 62, '#3a1856'); q(dx + 33, dy + 80, 28, 34, '#7a3a86'); c.drawImage(plush('dot'), dx + 34, dy + 98); c.drawImage(plush('raccoon'), dx + 47, dy + 98); q(dx + 30, dy + 70, 34, 7, '#ff7ab0'); q(dx + 32, dy + 72, 30, 3, '#ffe08a'); q(dx + 24, dy + 132, 46, 5, 'rgba(255,122,176,.35)'); q(dx + 18, dy + 140, 58, 6, 'rgba(255,122,176,.18)'); c.globalAlpha = 1; }
      const dw = Math.max(4, Math.round(DW * k)); c.drawImage(was, 0, 0, DW, DH, dx, dy, dw, DH); c.drawImage(mix, 0, 0, DW, DH, dx, dy, dw, DH); if (k < 1) { c.globalAlpha = (1 - k) * .5; q(dx, dy, dw, DH, '#0c0822'); c.globalAlpha = 1; q(dx + dw, dy, 2, DH, INK); } q(dx + dw - Math.max(3, 11 * k), dy + 80, Math.max(2, 6 * k), 6, INK); q(dx + dw - Math.max(3, 10 * k), dy + 81, Math.max(1, 4 * k), 4, '#e8c860'); if (st !== 'paint' && k === 1) { q(dx, dy + DH - 2, DW, 2, '#ff9ad8'); q(dx - 6, dy + DH + 3, DW + 12, 2, 'rgba(255,122,200,.4)'); }
      if (st === 'paint') { const [x, y] = br.map(Math.round); q(x - 10, y - 6, 20, 11, INK); q(x - 9, y - 5, 18, 5, '#3fa79a'); q(x - 9, y, 18, 4, '#d8c8a0'); q(x - 10, y + 5, 20, 5, INK); q(x - 9, y + 5, 18, 4, '#c8ccd8'); q(x - 4, y + 10, 8, 18, INK); q(x - 3, y + 10, 6, 17, '#c8783a'); q(x - 3, y + 10, 2, 17, '#e8a060'); }
      out.imageSmoothingEnabled = false; out.drawImage(g, 0, 0, w * u, h * u); if (st === 'swing' && t > .75) { out.fillStyle = `rgba(12,8,34,${Math.min(1, (t - .75) / .55)})`; out.fillRect(0, 0, cv.width, cv.height); }
    };
    const loop = n => { if (gone) return; if (window.__freeze) return next(loop); const dt = Math.min(.05, (n - last) / 1000); last = n; t += dt; if (st === 'paint' && hit.size / all > .55) { st = 'wet'; t = 0; say.textContent = W.paint_done; uk.sfx('stamp', { vol: .4 }); } else if (st === 'wet' && t > (still() ? .5 : .9)) { st = 'swing'; t = 0; say.textContent = ''; uk.sfx('door_open'); } else if (st === 'swing' && t > (still() ? .4 : 1.35)) return end(); draw(); next(loop); }; const next = f => { let k = 0; const o = () => { if (!k) { k = 1; f(performance.now()); } }; requestAnimationFrame(o); setTimeout(o, 60); }; next(loop);
  });
}

const CSS = `#backroom{position:absolute;inset:0;z-index:60;background:#120d28;overflow:hidden;font:19px KP,monospace;color:#2b2340}#backroom *{box-sizing:border-box}#backroom .bk-c{position:absolute;inset:0;width:100%;height:100%;touch-action:none;image-rendering:pixelated}
#backroom .hback{height:44px;z-index:3}#backroom .bk-skip{left:auto;right:8px}#backroom .bk-say{position:absolute;left:16px;right:16px;bottom:92px;z-index:2;text-align:center;color:#2b2340;font-size:21px;pointer-events:none}
#backroom .bk-cash{position:absolute;right:8px;top:8px;z-index:3;padding:8px 10px;background:#2b2340;color:#ffe08a;border-radius:7px;pointer-events:none}#backroom .bk-tip{position:absolute;left:50%;transform:translateX(-50%);bottom:112px;z-index:2;max-width:86%;padding:8px 12px;background:#2b2340;color:#fff4dc;border-radius:7px;text-align:center;pointer-events:none}
#backroom .bk-card{position:absolute;left:10px;right:10px;bottom:98px;z-index:4;padding:10px 12px 12px;background:#fffdf6;border:3px solid #2b2340;border-radius:10px;box-shadow:0 4px 0 rgba(10,6,30,.5);max-height:58%;overflow-y:auto}#backroom .bk-card h3{margin:0 44px 2px 0;font-size:24px;line-height:26px;font-weight:normal}
#backroom .bk-x{position:absolute;right:4px;top:4px;width:44px;height:44px;font:22px KP,monospace;color:#7a6a80;background:none;border:0}#backroom .bk-card p{margin:3px 0;line-height:21px}#backroom .dim{color:#7a6a80}#backroom .warm{color:#b04a10}#backroom .bk-row{display:flex;justify-content:space-between;gap:10px;line-height:24px}#backroom .bk-row b{font-weight:normal}
#backroom .btn{width:100%;min-height:48px;margin:8px 0 0;font-size:21px}#backroom .bk-set{display:flex;gap:6px;margin-top:6px}#backroom .bk-set button{flex:1;min-height:44px;font:19px KP,monospace;color:#2b2340;background:#fff;border:2px solid #2b2340;border-radius:7px}#backroom .bk-set .on{background:#ffd23f}
#backroom .bk-line{display:block;width:100%;min-height:44px;margin-top:6px;padding:0;text-align:left;font:19px KP,monospace;color:#3f5a9a;background:none;border:0;border-top:2px solid #e6dcc4}#backroom .bk-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-top:6px}#backroom .bk-grid button{position:relative;height:58px;padding:0;background:#efe6d0;border:2px solid #cbbd9c;border-radius:7px;font:17px KP,monospace;color:#2b2340}#backroom .bk-grid .got{background:#fff;border-color:#2b2340}#backroom .bk-grid .on{background:#ffe08a}#backroom .bk-grid img{width:42px;height:48px;image-rendering:pixelated;display:block;margin:3px auto 0}#backroom .bk-grid .no img{filter:brightness(0);opacity:.16}#backroom .bk-grid i{position:absolute;right:3px;bottom:1px;font-style:normal}`;

// ================================================================ hooked into the business screen
export function installArcade(P, H) {
  const { $, esc, money } = H; if (!A) load(); G.mornings.push((d, news) => morning(d, news)); const pics = {}, pic = id => pics[id] || (pics[id] = plush(id).toDataURL());
  const startBiz = P.startBiz; P.startBiz = function (id) { const r = startBiz.apply(this, arguments); if (id === 'laundry' && this.biz) this.biz.view.onDoor = () => { const k = state(); if (!k || this.bizHelp || this.inShift) return false; uk.sfx('knock', { vol: .3 }); if (k === 'open') this.openBack(); else if (!this.bizOpen) this.setBizSheet(true); return true; }; return r; };
  // the laundromat's list: the door that needs paint, or the way in, and the room's line in yesterday's money
  const renderBiz = P.renderBiz; P.renderBiz = function () {
    const r = renderBiz.apply(this, arguments), b = this.biz, el = $('bizPanel'); if (!b || b.id !== 'laundry' || !el || this.bizHiring || this.bizPicking || this.bizBoard || this.bizUps) return r; const k = state(), W = A && A.words, at = el.querySelector('.bizstate'); if (!k || !at) return r;
    if (k === 'door') { at.insertAdjacentHTML('afterend', `<div class="bzfix"><span class="grow">${esc(W.door_row)}</span><button class="btn blue" id="bkPaint" ${S.cash >= A.repaint ? '' : 'disabled'}>${esc(fill(W.door_go, { cost: money(A.repaint) }))}</button></div>`); $('bkPaint').onclick = () => { if (!paint()) return uk.sfx('nope'); uk.sfx('coin'); G.save(); this.openBack(true); }; }
    else { at.insertAdjacentHTML('afterend', `<button class="bzrow" id="bkIn"><span class="grow"><span class="name">${esc(W.door_in)}</span><span class="sub">${esc(fill(W.door_in_sub, { n: running() }))}</span></span><span class="bzpay">&#9654;</span></button>`); $('bkIn').onclick = () => { uk.sfx('flip', { vol: .5 }); this.openBack(); };
      const y = (R().log || []).slice(-1)[0], m = el.querySelector('.bzmoney .bizrow:last-child'); if (y && y.back && m) m.insertAdjacentHTML('beforebegin', `<div class="bizrow"><span class="sub">${esc(W.money)}</span><b>${esc(money(y.back))}</b></div>`); } return r;
  };

  // ---- in the room. first: the door's just been painted
  P.openBack = async function (first) {
    if (this.inShift || !back()) return; const W = A.words, biz = this.biz; this.setBizSheet && this.bizOpen && this.setBizSheet(false); this.inShift = true; this.quiet = true; if (!$('bkCss')) { const s = document.createElement('style'); s.id = 'bkCss'; s.textContent = CSS; document.head.appendChild(s); }
    const root = document.createElement('div'); root.id = 'backroom'; this.app.appendChild(root); uk.SND.need(['neon_buzz', 'light_switch', 'streetlight_buzz', 'broom_swish', 'door_open', 'coin', 'coin_drop', 'stamp', 'reel_stop', 'slot_payout', 'cheer_small', 'bulb_screw']); let leaveIt, shut = false; const left = new Promise(r => { leaveIt = r; }), T = this._back = { root, open: null, busy: false };
    if (first) await finding(root, W);
    const cv = document.createElement('canvas'); cv.className = 'bk-c'; root.appendChild(cv); const add = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text != null) e.textContent = text; root.appendChild(e); return e; }, home = add('button', 'hback'), cash = add('div', 'bk-cash'), tip = add('div', 'bk-tip', W.hint), card = add('div', 'bk-card'); home.innerHTML = '&#9664; ' + esc(W.leave); card.style.display = 'none';
    const sim = new RoomSim(), art = biz && biz.id === 'laundry' ? biz.Z.art : null, view = T.view = new RoomView(cv, { art, looks: TOWN.looksOf(this.house, art) }); view.sim = T.sim = sim; const today = () => { sim.open = !T.intro && !!TOWN.today(OWN.rules('laundry')).open; }; today(); if (!first) for (let i = 0, n = sim.want(); i < n; i++) sim.come(true);
    const pay = () => { cash.textContent = money(S.cash); }, note = (s, ms = 2600) => { tip.textContent = s; tip.style.display = s ? '' : 'none'; clearTimeout(note.t); if (s && ms) note.t = setTimeout(() => { tip.style.display = 'none'; }, ms); }; pay();
    const close = () => { T.open = view.pick = null; card.style.display = 'none'; }, cardUp = (html, taps) => { tip.style.display = 'none'; card.innerHTML = `<button class="bk-x" aria-label="${esc(W.close)}">&#10005;</button>` + html; card.style.display = ''; card.querySelector('.bk-x').onclick = () => { uk.sfx('tick', { vol: .5 }); close(); }; for (const k in taps) card.querySelectorAll(k).forEach(e => { e.onclick = () => taps[k](e); }); };
    const machine = (id, o = {}) => {
      const c = cabOf(id), b = back(), on = fixed(id); T.open = view.pick = id; const i = A.cabinets.indexOf(c); if (!o.stay) view.v.flyTo(Math.max(view.v.W / 2 / view.v.z, Math.min(RW - view.v.W / 2 / view.v.z, CX(i))), view.v.cy, null, still() ? 1 : 380);
      if (!on) return cardUp(`<h3>${esc(c.name)}</h3><p class="dim">${esc(W.dusty)}</p>${S.cash < c.price ? `<p>${esc(fill(W.poor, { cost: money(c.price) }))}</p>` : ''}<button class="btn green" data-fix ${S.cash < c.price ? 'disabled' : ''}>${esc(fill(W.fix, { cost: money(c.price) }))}</button>`, { '[data-fix]': () => { if (!fix(id)) return uk.sfx('nope'); uk.sfx('coin'); setTimeout(() => uk.sfx('light_switch'), 260); G.save(); pay(); machine(id, { stay: 1 }); note(W.fixed); } });
      const [who, score] = topOf(id), hot = hotLeft(id), mine = b.mine[id], g = b.gma[id]; delete b.gma[id];
      cardUp(`<h3>${esc(c.name)}</h3>${c.songs ? c.songs.map(s => { const t = topOf(id, s.id); return `<div class="bk-row"><span class="dim">${esc(s.name)}</span><b>${esc(t[0])} ${SH.fmt(t[1])}</b></div>`; }).join('') : `<div class="bk-row"><span class="dim">${esc(W.top)}</span><b>${esc(who)} ${SH.fmt(score)}</b></div>`}${mine ? `<div class="bk-row"><span class="dim">${esc(W.yours)}</span><b>${SH.fmt(mine)}</b></div>` : `<p class="dim">${esc(W.never)}</p>`}${g ? `<p>${esc(W.gma_back)}</p>` : ''}<p class="${hot ? 'warm' : 'dim'}">${esc(hot > 1 ? fill(W.hot, { n: hot }) : hot ? W.hot1 : W.cold)}</p><button class="btn gold" data-play>${esc(W.play)}</button>${id !== 'claw' ? '' : `<button class="bk-line" data-grip>${esc(W.claw_h)} ${esc(W['claw_' + b.claw])} ${o.grip ? '&#9650;' : '&#9660;'}</button>${o.grip ? `<div class="bk-set">${['fair', 'tight', 'vinny'].map(k => `<button data-k="${k}" class="${b.claw === k ? 'on' : ''}">${esc(W['claw_' + k])}</button>`).join('')}</div><p class="dim">${esc(W['claw_' + b.claw + '_t'])}</p>` : ''}`}`,
        { '[data-play]': () => play(id), '[data-grip]': () => { uk.sfx('flip', { vol: .5 }); machine(id, { stay: 1, grip: !o.grip }); }, '[data-k]': e => { uk.sfx('tick'); setClaw(e.dataset.k); G.save(); machine(id, { stay: 1, grip: true }); } });
    };
    const counter = sel => {
      const b = back(), P = A.prize_counter, n = A.tickets.trade; T.open = 'counter'; view.pick = null; if (sel === undefined) view.v.flyTo(RW - view.v.W / 2 / view.v.z, view.v.cy, null, still() ? 1 : 380); if (b.prize == null) { const ok = running() >= P.after_cabinets; return cardUp(`<h3>${esc(W.pc_h)}</h3><p class="dim">${esc(W.pc_old)}</p>${ok ? (S.cash < P.price ? `<p>${esc(fill(W.poor, { cost: money(P.price) }))}</p>` : '') + `<button class="btn green" data-buy ${S.cash < P.price ? 'disabled' : ''}>${esc(fill(W.pc_buy, { cost: money(P.price) }))}</button>` : `<p>${esc(W.pc_wait)}</p>`}`, { '[data-buy]': () => { if (!openCounter()) return uk.sfx('nope'); uk.sfx('coin'); setTimeout(() => uk.sfx('light_switch'), 260); G.save(); pay(); counter(null); note(W.pc_open); } }); }
      const p = sel && A.plush.find(q => q.id === sel), have = p ? b.plush[p.id] || 0 : 0, zig = ziggyHere(G.hour()), L = W.ziggy;
      cardUp(`<h3>${esc(W.pc_h)}</h3>${p ? `<p>${esc(have ? fill(have > 1 ? W.pc_have : W.pc_have1, { name: p.name, n: have }) : p.name + '. ' + W.pc_missing + '.')}</p>` : `<p class="dim">${esc(zig ? 'Ziggy: "' + L[(S.day + (this._zigN = (this._zigN || 0) + 1)) % L.length] + '"' : W.ziggy_off)}</p>`}<div class="bk-grid">${A.plush.map(q => { const h = b.plush[q.id] || 0; return `<button data-p="${q.id}" class="${h ? 'got' : 'no'}${sel === q.id ? ' on' : ''}" aria-label="${esc(q.name)}"><img src="${pic(q.id)}" alt="">${h > 1 ? `<i>${h}</i>` : ''}</button>`; }).join('')}</div><p>${esc(b.tix === 1 ? W.pc_tix1 : fill(W.pc_tix, { n: b.tix }))}</p>${p ? (p.rare ? `<p class="dim">${esc(W.pc_gold)}</p>` : b.tix >= n ? `<button class="btn green" data-t>${esc(fill(W.pc_trade, { n }))}</button>` : `<p class="dim">${esc(fill(W.pc_short, { n: n - b.tix, name: p.name }))}</p>`) : `<p class="dim">${esc(fill(W.pc_how, { n }))}</p>`}`,
        { '[data-p]': e => { uk.sfx('flip', { vol: .5 }); counter(e.dataset.p); }, '[data-t]': () => { if (!trade(sel)) return uk.sfx('nope'); uk.sfx('slot_payout', { vol: .6 }); G.save(); counter(sel); } });
    };
    // ---- playing one. Free, as long as you like; the laundromat's clock stands still meanwhile
    const play = async id => {
      if (T.busy) return; T.busy = true; const c = cabOf(id), b = back(); let GM = null; try { const M = await import('./' + c.js); GM = M[id] || Object.values(M).find(q => q && q.id === (c.game || id)); if (!GM) throw new Error('no game ' + id); } catch (e) { console.error('cabinet', id, e); T.busy = false; uk.sfx('nope'); return note(W.broke); }
      uk.SND.need([...(GM.sounds || []), 'jackpot', 'reel_stop', 'coin_drop', 'tick']); const [who, score] = topOf(id); let tix = 0; const got = {}; close(); T.playing = id; hum(false);
      await SH.play(GM, Object.assign({ root, top: { name: who, score }, letters: b.me || 'YOU', sfx: (n, o) => uk.sfx(n, o), still: still(), level: k => MIX.level(k), ctx: () => uk.SND.state.ctx, set: { claw: b.claw }, beatLine: W.beat_line, boards: c.songs ? s => { const t = topOf(id, s); return { name: t[0], score: t[1] }; } : null, hush: on => { if (on) T.off = MUSIC.isMuted(); if (!T.off) MUSIC.setMuted(on); }, party: () => { try { uk.confetti(root); } catch (e) {} }, done: (s, beat, name, song) => { tix += played(id, s, beat, name, song).tix; if (id === 'claw') for (const k of GM.won || []) { win(k); got[k] = 1; } G.save(); } }, this.arcadeTest || {}));
      T.busy = false; T.playing = null; if (shut) return; today(); view.resize(); machine(id, { stay: 1 }); const k = Object.keys(got).pop(), q = k && A.plush.find(p => p.id === k), n = q && b.plush[k]; if (q) { note(n > 1 ? fill(W.won_again, { name: q.name, n }) : fill(W.won, { name: q.name }), 3600); tip.style.display = ''; } else if (tix) note(fill(W.tix_won, { n: tix }), 3200);
    };
    view.onPick = id => { if (T.intro) return T.intro(); if (T.busy) return; if (!id) { if (T.open) { uk.sfx('tick', { vol: .4 }); close(); } return; } if (id === 'door') return go(); uk.sfx('flip', { vol: .5 }); if (id === 'counter') counter(); else machine(id); };
    const hum = on => uk.SND.scene('backroom', on ? { neon_buzz: .4 } : null);   // the signs, softly. Not over a game, and not after you've gone
    const go = () => { if (shut || T.busy) return; shut = true; uk.sfx('tick', { vol: .5 }); leaveIt(); }; home.onclick = go; T.leave = go; T.machine = machine; T.counter = counter; T.play = play;
    // ---- the loop
    view.home(); const fit = () => { view.resize(); }; window.addEventListener('resize', fit); let last = performance.now(), chk = 0; const next = f => { let k = 0; const o = () => { if (!k) { k = 1; f(performance.now()); } }; requestAnimationFrame(o); if (this.test) setTimeout(o, 34); };
    const step = n => { if (shut) return; const dt = Math.min(.1, (n - last) / 1000); last = n; if (!T.playing && !window.__freeze) { if ((chk += dt) > 2) { chk = 0; today(); hum(!T.intro && !T.busy); } view.update(dt); view.draw(); } next(step); }; next(step);
    if (first) {      // the lights come on one at a time. A tap skips it
      const stop = [], at = (ms, f) => stop.push(setTimeout(() => { if (!window.__freeze) f(); }, still() ? 0 : ms)); tip.style.display = 'none'; view.lamps = 1; view.v.update(); await new Promise(ok => {
        T.intro = () => { stop.forEach(clearTimeout); T.intro = null; view.lamps = 9; view.v.tw = null; view.home(); ok(); }; sim.open = false; const z = view.v; at(500, () => { uk.sfx('streetlight_buzz', { vol: .5 }); view.lamps = 1.5; }); at(1250, () => { view.lamps = 2; uk.sfx('light_switch'); }); at(1500, () => { if (!still()) z.flyTo(RW - z.W / 2 / z.z, z.cy, null, 2000); }); for (let i = 0; i < 4; i++) at(1750 + i * 480, () => { view.lamps = 3 + i; uk.sfx('light_switch', { vol: .7 }); }); at(3900, () => { if (!still()) z.flyTo(96, z.cy, null, 900); }); at(4900, () => T.intro && T.intro());
      });
      if (!shut) { today(); sim.come(); T.open = 'found'; cardUp(`<p>${esc(W.found)}</p><p>${esc(W.found_who)}</p><p class="dim">${esc(W.found_claw)}</p><button class="btn gold" data-ok>${esc(W.found_go)}</button>`, { '[data-ok]': () => { uk.sfx('tick', { vol: .5 }); close(); note(W.hint, 0); } }); }
    } else note(W.hint, 4000);
    await left; hum(false); window.removeEventListener('resize', fit); clearTimeout(note.t); root.remove(); this._back = null; this.inShift = false; this.quiet = false; G.save(); this.refresh();
    if (this.biz === biz && biz && this.screen === 'biz') { biz.at = performance.now(); biz.sim.heard.length = 0; this.bizLayout(); } const q = this.textQueue && this.textQueue.splice(0); if (q && q.length) setTimeout(() => this.showTexts(q), 600);
  };
  P.openBack.finding = finding;
}
