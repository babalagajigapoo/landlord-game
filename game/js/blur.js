// The Sims blur (Kelly, 2026-12-24): chunky moving squares over anybody who'd be undressed, with Nudity off, and over a swear, with Cussing off.
// It's a fake blur. The squares are solid and made from plain colours picked for that person, never from the picture underneath,
// and what's drawn underneath always has something on (a towel, a curtain, their clothes). Switched off by hand, nobody's undressed.
// Never, for Phil, the Baileys, Hannah, Alexis, Pablo, a kid, or anybody in a house with one of them: those places have nothing to blur. (Tansy)
import { S, cast } from './game.js';
import { nudity, cussing, BLUR } from './edition.js';
import { cleanHere, drawProp } from './bits.js';
import { still } from './uikit.js';
import { shade } from './pixel.js';

const hash = (a, b, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- people
const BATHROOM = ['shower', 'toilet', 'bath', 'tub'], Q = 3, COLS = 5, ROWS = 3;   // one square = 3 of the game's dots
const hexOf = c => (Array.isArray(c) ? '#' + c.slice(0, 3).map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0')).join('') : /^#[0-9a-f]{6}$/i.test(c) ? c : null);
// the ones with pictures of their own: the skin they're drawn with
const SKIN = {'roni': '#ffd6b0', 'dot': '#faceaa', 'gerald': '#f6d4b8', 'lonnie': '#c88c64', 'feather': '#b07856', 'winthrop': '#a46c48', 'araminta': '#cc9268', 'lavinia': '#a46c48', 'pym': '#ffe2c8', 'mystery': '#8a8698', 'oldlandlord': '#ffd6b0', 'dave': '#eeba8c', 'singer': '#ffd6b0', 'nick': '#ffd6b0', 'wrestler': '#cc9268', 'inspector': '#ffe2c8', 'clem': '#ffd6b0'};
function colours(H, p) {
  if (p._blurC) return p._blurC;
  let L = null; try { L = p.me ? S.me && S.me.look : H.lookOf(p.id) || cast(p.id); } catch (e) {}
  const id = p.me ? '' : String(H.sprId(p)).replace(/^(dave)_.*/, '$1'), sk = SKIN[id] || hexOf(L && L.skin) || '#d6a078';
  return (p._blurC = [sk, sk, shade(sk, 0.1), shade(sk, -0.1), shade(sk, -0.18), '#c9b79a', '#9aa6b4']);   // them, and a bit of the wall and the floor
}
// a house one of the clean ones lives in or is visiting, or a kid is in
function cleanPlace(H) {
  const P = H.people || []; let k = H.lotId + (H.home ? '*' : '') + H.t; for (const q of P) k += '|' + q.id;   // (asked again every moment, and whenever it's another house or somebody else)
  if (H._blurK === k) return H._blurOk;
  H._blurK = k; H._cleanT = null; return (H._blurOk = cleanHere(H) || P.some(q => !q.me && !q.pet && H.cleanP(q.id)));
}
// would they be undressed right now, if Nudity was on?
export function wants(H, p) {
  if (!BLUR || nudity() || !p || p.pet || p.hidden || cleanPlace(H)) return false;
  if (!p.me && (H.cleanP(p.id) || H.real(p.id))) return false;
  if (p.wet) return true;
  if (p.bit && p.bit.b && p.bit.b.n === 21 && p.state !== 'held') return true;                               // out of toilet paper: he's dressed under there
  if (p.state === 'act' && BATHROOM.includes(H.useOf(p))) return true;
  // Feather at home: the whole time, so it doesn't come and go when a scene starts (scenes draw her in her cardigan, and nobody can tell). Not under a blanket
  if (p.id === 'feather' && p.porch) return false;                                                          // locked out: she's got her cardigan on
  if (p.id === 'feather') return !/sleep|blanket/.test(p.bitMabel || p._drew || '');
  return /_towel_/.test(p._drew || '');
}
function person(H, ctx, p) {
  const h = p.hit; if (!h) return;
  const x = (h[0] + h[2]) / 2, y = h[3] - 1, t = H.t || 0, slow = still();
  // a beat late: it trails by up to two dots, so there's never more than the edge of a towel showing
  if (p._bx == null || Math.abs(p._bx - x) > 14 || Math.abs(p._by - y) > 14 || slow) { p._bx = x; p._by = y; }
  const k = Math.min(1, Math.max(0, t - (p._bt || t)) * 7); p._bt = t;
  p._bx += (x - p._bx) * k; p._by += (y - p._by) * k;
  p._bx = Math.max(x - 2, Math.min(x + 2, p._bx)); p._by = Math.max(y - 2, Math.min(y + 2, p._by));
  const [X, Y] = squares(ctx, colours(H, p), p._bx, p._by, slow ? 0 : Math.floor(t * 7), String(p.id || 'me').length * 13 + 7);
  p._blur = t; if (window.__blurSpy) window.__blurSpy(p, X, Y, COLS * Q, ROWS * Q);
}
// the squares themselves, standing on (x, y)
function squares(ctx, C, x, y, n, who) {
  const X = Math.round(x - COLS * Q / 2), Y = Math.round(y - ROWS * Q);
  ctx.fillStyle = C[0]; ctx.fillRect(X, Y, COLS * Q, ROWS * Q);              // one solid piece first, so there's nothing between the squares at any zoom
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    ctx.fillStyle = C[Math.floor(hash(i + j * COLS + who, n + Math.floor(hash(i, j) * 3)) * C.length)]; ctx.fillRect(X + i * Q, Y + j * Q, Q, Q);
  }
  return [X, Y];
}
// somebody in one of the map's scene windows (js/world/eye.js): the same squares, in their own colours
export function onStage(ctx, a, sk, t) { squares(ctx, [sk, sk, shade(sk, 0.1), shade(sk, -0.1), shade(sk, -0.18), '#c9b79a', '#9aa6b4'], a.x, a.y - (a.lift || 0), still() ? 0 : Math.floor(t * 7), 33); }

// ---------------------------------------------------------------- words
// whole words only. "what the f" loses just its f. In a text without apostrophes "hell know" is he'll, and stays
const WORD = new RegExp("\\b(?:(?:bull|horse|dip|holy)?shit(?:s|ty|ter|ting|show|head|less)?|goddam(?:n|ned|nit|mit)?|damn(?:ed|it|edest)?|dammit|(?:dumb|jack|bad|smart|wise|lazy|hard)?ass(?:es|hat|holes?)?"
  + "|hell(?!\\s+(?:know|be|get|say|want|have|come|love|like|make|see|tell|think|do)\\b)|bitch(?:es|ing|y)?|bastards?|piss(?:ed|es|ing|y)?|crap(?:s|py|ped)?|(?:mother)?f+u+c+k+(?:s|ed|er|ers|ing|in)?|wtf+|tf|wth|stfu|omfg|lmfao)\\b"
  + "|\\bf\\*+\\w*|\\bs\\*+\\w+|\\bf-+(?:ing|ed|er)\\b|^f(?=\\.\\.\\.|…)|(\\bwhat the )(?:f|eff)\\b|(\\bthe )f(?=[.!?…])", 'gi');
const seen = new Map();
// [[text, covered], ...], or null when there's nothing to cover
export function parts(s) {
  s = String(s); let r = seen.get(s); if (r !== undefined) return r; r = null; WORD.lastIndex = 0;
  for (let m, at = 0; ;) { m = WORD.exec(s); if (!m) { if (r && at < s.length) r.push([s.slice(at), false]); break; } const i = m.index + (m[1] || m[2] || '').length; r = r || []; if (i > at) r.push([s.slice(at, i), false]); at = m.index + m[0].length; r.push([s.slice(i, at), true]); }
  if (seen.size > 4000) seen.clear(); seen.set(s, r); return r;
}
export const bleeped = s => { const P = cussing() ? null : parts(s); return P ? P.map(q => (q[1] ? 'bleep' : q[0])).join('') : String(s); };

// words drawn on a canvas (bubbles, signs, the businesses, the mini-games): the word is never drawn, the squares go where it would have been
function canvasWords() {
  const P = CanvasRenderingContext2D.prototype, fill = P.fillText, line = P.strokeText; if (P._blur) return; P._blur = true;
  const go = (c, f, s, x, y, squares) => {
    const Z = parts(s), al = c.textAlign, w = c.measureText(s).width, rtl = al === 'right' || al === 'end';
    let X = al === 'center' ? x - w / 2 : rtl ? x - w : x, m = c.measureText('Hx'); let up = m.actualBoundingBoxAscent || 0, dn = m.actualBoundingBoxDescent || 0; if (!(up + dn > 3)) { up = 8; dn = 0; } up += 1; const a = c.globalAlpha;   // (the height of a capital, wherever the line's measured from)
    c.save(); c.textAlign = 'left'; let pre = '';
    for (const [t, hide] of Z) {
      const x0 = X + c.measureText(pre).width; pre += t; const x1 = X + c.measureText(pre).width;
      if (!hide) { f.call(c, t, x0, y); continue; }
      if (!squares) continue;
      const top = y - up, h = up + dn, n = Math.max(2, Math.round((x1 - x0) / (h / 2))), q = (x1 - x0) / n, tick = still() || !BLUR ? 0 : Math.floor(performance.now() / 220);
      for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { c.globalAlpha = BLUR ? a * (0.35 + 0.6 * hash(i + n * j, tick, t.length)) : a; const L = Math.floor(x0 + i * q), T = Math.floor(top + j * h / 2); c.fillRect(L, T, Math.ceil(x0 + (i + 1) * q) - L, Math.ceil(top + (j + 1) * h / 2) - T); }
      c.globalAlpha = a; if (window.__wordSpy) window.__wordSpy(t, s);
    }
    c.restore();
  };
  P.fillText = function (s, x, y, ...r) { if (cussing() || !parts(s)) return fill.call(this, s, x, y, ...r); go(this, fill, String(s), x, y, true); };
  P.strokeText = function (s, x, y, ...r) { if (cussing() || !parts(s)) return line.call(this, s, x, y, ...r); go(this, line, String(s), x, y, false); };
}

// words on the page (texts, talks, the paper, everything else): swapped for "bleep" under the squares before it's ever shown. The page never holds the word
const was = new WeakMap(), ATTR = ['title', 'aria-label', 'alt', 'placeholder'], SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|CANVAS)$/;
function cover(word) {
  const s = document.createElement('span'), n = Math.max(2, Math.round(word.length * 1.1)); s.className = 'blp' + (BLUR ? '' : ' bar'); s.style.width = (n * 0.45).toFixed(2) + 'em';
  let h = '<i>bleep</i>'; for (let i = 0; i < n * 2; i++) h += `<b aria-hidden="true" style="width:${(100 / n).toFixed(3)}%;--o:${(0.35 + 0.6 * hash(i, n)).toFixed(2)};animation-delay:-${(hash(n, i) * 1.3).toFixed(2)}s"></b>`;
  s.innerHTML = h; was.set(s, word); return s;
}
function page(root) {
  if (root.nodeType === 3) { const Z = root.parentNode && !SKIP.test(root.parentNode.nodeName) && parts(root.data); if (!Z) return; const f = document.createDocumentFragment(); for (const [t, hide] of Z) f.append(hide ? cover(t) : t); root.replaceWith(f); return; }
  if (root.nodeType !== 1 || SKIP.test(root.nodeName)) return;
  for (const el of [root, ...root.querySelectorAll('[title],[aria-label],[alt],[placeholder]')]) for (const a of ATTR) { const v = el.getAttribute(a); if (v && parts(v)) el.setAttribute(a, bleeped(v)); }
  if (!parts(root.textContent)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), L = []; while (w.nextNode()) L.push(w.currentNode); L.forEach(page);
}
// after the switch is flipped: cover (or bring back) what's on the page now
export function sweep() {
  if (!cussing()) return page(document.body);
  for (const s of document.querySelectorAll('.blp')) { const w = was.get(s), up = s.parentNode; if (w == null) continue; s.replaceWith(w); up.normalize(); }
}

export function install(HouseView) {
  const P = HouseView.prototype, draw = P.drawPerson, anim = P.personAnim;
  P.personAnim = function (p) { const r = anim.call(this, p); p._drew = r && String(r[0]); return r; };
  P.drawPerson = function (ctx, p) { p._drew = ''; const r = draw.call(this, ctx, p); if (wants(this, p)) { person(this, ctx, p); const s = p.bit && p.bit.step; if (s && s.curtain && p.state === 'act') drawProp(this, ctx, p); }   // (ducked behind the window's curtain: the curtain goes in front of the squares too)
    else p._bx = null; return r; };
  canvasWords();
  new MutationObserver(ms => { if (cussing()) return; for (const m of ms) { if (m.type === 'childList') m.addedNodes.forEach(n => { if (n.isConnected && !(n.classList && n.classList.contains('blp'))) page(n); }); else if (m.target.isConnected) page(m.target); } })
    .observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
}
