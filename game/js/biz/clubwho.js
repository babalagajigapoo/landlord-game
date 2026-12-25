// Which of the player's tenants may ever turn up at the dance club. No, unless every one of these says yes: they live in one of the
// player's houses, the game knows they're a grown-up, they aren't a legend, a friend or family, no child lives in their home, and they
// aren't wearing a red cap. A red cap in there reads as somebody who must never look like he's there, so nobody at the club has one:
// not inside, not at the rope, not walking past outside. It goes by what's really drawn, whatever a file says the color is.
import { D, S } from '../game.js';
import * as G from '../game.js';
import * as F from '../folk.js';
import * as OWN from './own.js';
import * as ME from '../me.js';
import { SP, sheetOfFrame } from '../sprites.js';
const NEVER = ['dot'], HATS = [[40, 160, 150], [44, 52, 100], [60, 150, 80], [130, 130, 140]];
// red or orange-red, in light or in shade (brown isn't)
export function isRed(r, g, b) { const lo = Math.min(g, b), d = r - lo; if (r < 105 || r <= Math.max(g, b) || d / r < .5) return false; const h = 60 * (g - b) / d; return h <= (r < 160 ? 10 : 20) || (h <= 32 && d / r > .7 && r >= 190); }
const pixels = (img, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d', { willReadFrequently: true }); q.drawImage(img, x, y, w, h, 0, 0, w, h); return q.getImageData(0, 0, w, h).data; };
// somebody with their own frames: is the top of their head red? (the same for red hair: say so with hair = true)
export function redTop(img, r) {
  const d = pixels(img, r[0], r[1], r[2], r[3]), w = r[2]; let top = -1, n = 0; for (let i = 0; i < w * r[3]; i++) { if (d[i * 4 + 3] < 200) continue; const y = Math.floor(i / w); if (top < 0) top = y; if (y > top + 5) break; if (isRed(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) n++; } return n >= 6;
}
// somebody made of doll parts: the pixels the hat puts there, and whether they're red
export function redHat(look) {
  if (!look || !look.hat || look.hat === 'none') return false; if (!ME.ready()) return isRed(...(look.hat_color || [220, 64, 70]));
  const at = l => ME.oneFrame(l, SP.me.frames[ME.meFrame('idle', 0)[0]], false), A = at(look), B = at(Object.assign({}, look, { hat: 'none' })); if (!A || !B) return isRed(...look.hat_color); const a = pixels(A, 0, 0, 24, 24), b = pixels(B, 0, 0, 24, 24);
  let n = 0, all = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200 && a[i] + a[i + 1] + a[i + 2] > 150 && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || !b[i + 3])) { all++; if (isRed(a[i], a[i + 1], a[i + 2])) n++; } return n >= 4 && n > all * .3;      // (a red band or a little lure on a tan hat is fine)
}
// the same person with the hat another color (or without it, if it only comes in red)
export function clubLook(look) { if (!redHat(look)) return look; const o = Object.assign({}, look, { hat_color: HATS[(look.top_color || [0])[0] % HATS.length] }); return redHat(o) ? Object.assign(o, { hat: 'none' }) : o; }
export function redCapped(id) {
  const c = (D.game.cast || {})[id] || {}, f = id + '_idle_0', sh = sheetOfFrame(f); if (sh) return !(c.hairStyle && !/cap|hat|hood|beanie|visor/i.test(c.hairStyle)) && redTop(sh.img, sh.frames[f]);        // (hair is hair. Not known to be hair, and red: no)
  const h = homeOf(id), p = (F.person && F.person(id)) || {}, l = c.look || (G.tdef(id) || {}).look || ((S.tenants || {})[id] || {}).look || p.look || ((h && h.folk || []).find(q => q.id === id) || {}).look; return !!l && redHat(ME.fixLook(l));
}
const homeOf = id => ((D.people || {}).households || []).find(h => (h.people || []).includes(id));
export function mayCome(id) {
  const st = (S.tenants || {})[id], P = F.PM, R = OWN.rules('diner'), c = (D.game.cast || {})[id] || {}, p = (F.person && F.person(id)) || {}; if (!st || !st.house || !R) return false;
  if (NEVER.includes(id) || redCapped(id)) return false;
  if (!OWN.mayWork(R, id) || (P.isFriend && P.isFriend(id)) || F.isProtected(id) || F.isMinor(id)) return false;            // own.js: no legends, and "not sure" means no
  if ([c.age, p.age].some(a => a != null && !(+a >= 21))) return false; if (F.isClean(id)) return false; const h = homeOf(id); if (h && (F.isClean(h) || F.isClean(h.id) || h.kids)) return false;
  return !Object.entries(S.tenants).some(([q, s]) => s && s.house === st.house && (F.isMinor(q) || F.isProtected(q)));
}
// who walks in next, in the shape club.js wants: each of them once a night at most, and never while they're at work
export function clubNext() {
  const been = new Set();
  return (r, sim) => { const L = Object.keys(S.tenants || {}).filter(id => !been.has(id) && !sim.known(id) && !OWN.atWork(id, G.hour()) && mayCome(id)); if (!L.length) return null; const id = L[Math.floor(r() * L.length)]; been.add(id); return { id, name: OWN.firstName(id), tenant: true }; };
}
