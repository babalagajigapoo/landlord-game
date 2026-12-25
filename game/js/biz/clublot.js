// The BrAss pHole on the Newbay map (Kip 2026-12-23). It stands on the big lot by the library (lot nb_club in assets/map/newbay/lots.json).
// Until the club is switched on (own.buy.on in data/biz/club.json) that's the empty lot with the LOT FOR LEASE sign, as drawn in the map, and a tap
// says it's locked. Once it's on, the building (club_lot.png, one picture a season, the size of the lot) is drawn over the lot, and a tap opens the club (screen.js).
import { D, seasonNow } from '../game.js';
import * as OWN from './own.js';

export const LOT = 'nb_club';
export const on = () => { const R = OWN.rules('club'), B = R && R.own && R.own.buy; return !!(B && B.on); };
let P = null, asked = false;
function pic() {
  if (P || asked) return P; asked = true;
  const img = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'assets/map/newbay/club_lot.png'; });
  Promise.all([fetch('assets/map/newbay/club_lot.json').then(r => r.json()), img]).then(([j, i]) => { P = { j, img: i }; }).catch(e => console.warn('club lot', e));
  return null;
}
export function draw(ctx) {
  if (!D.map || D.map.hood !== 'newbay' || !on()) return; const l = D.map.byId && D.map.byId[LOT], p = pic(); if (!l || !p) return;
  const f = p.j.frames['club_lot_' + (D.map.season || seasonNow())] || p.j.frames.club_lot_fall; if (!f) return;
  ctx.drawImage(p.img, f[0], f[1], f[2], f[3], l.x, l.y, f[2], f[3]);
}
// on the map, under the cars and the people (the same place the shelter and Cedarvale's homes go)
export function install(MapView) {
  const M = MapView.prototype; if (M.__clubLot) return; M.__clubLot = true;
  const sh = M.drawShelter; M.drawShelter = function (ctx) { try { draw(ctx); } catch (e) { console.error(e); } return sh.apply(this, arguments); };
}
