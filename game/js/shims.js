// Stopgaps on top of the house view (Clover's file, which I don't edit). Each one switches itself off
// as soon as the house view does the job itself. See notes/round2/hooks_kip.md.
import * as G from './game.js';
import { S } from './game.js';
import * as ME from './me.js';
import { hasAnim } from './sprites.js';
import * as F from './folk.js';
import { nudity } from './edition.js';

const fixed = new Map();
export function install(HouseView, onSay) {
  const P = HouseView.prototype;
  // 1. new tenants are me.js dolls: draw them like the player, with their own look
  // (Clover's houseview.js draws them itself through drawMe, and has lookOf: then this steps aside, so the protected guard on drawMe holds)
  if (!P.drawDoll && !P.lookOf && P.drawPerson && P.meAnim) {
    const orig = P.drawPerson;
    P.drawPerson = function (ctx, p) {
      const look = !p.me && !p.hidden && G.cast(p.id).look;
      if (!look || hasAnim(p.id + '_idle') || !ME.ready()) return orig.call(this, ctx, p);
      const [anim, t] = this.meAnim(p), [fi, flip] = ME.meFrame(anim, t);
      const sp = p.spot && (this.spot(p.spot) || {}), act = sp && sp.act;
      const lift = p.state === 'held' ? 6 + Math.sin(this.t * 8) * 0.8 : (p.hz || 0);
      if (!((p.state === 'act' || p.state === 'wait') && act === 'sleep')) {
        const sw = Math.max(3, 6 - lift * 0.35), a = Math.max(0.1, 0.3 - lift * 0.025);
        ctx.fillStyle = `rgba(43,35,64,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(Math.round(p.x), Math.round(p.y) + 0.5, sw, Math.max(1.2, 2.2 - lift * 0.08), 0, 0, 7); ctx.fill();
      }
      let x = p.x; const y = p.y - lift;
      if (p.shiver > 0) { x += (Math.floor(this.t * 18) % 2) ? 0.5 : -0.5; p.shiver -= 1 / 60; }
      let fl = fixed.get(p.id); if (!fl || fl.src !== look) { fl = { src: look, look: ME.fixLook(look) }; fixed.set(p.id, fl); }
      window.__shimDrew = (window.__shimDrew || 0) + 1;                          // the protected test checks this stays 0 once houseview draws them itself
      ME.drawMeFrame(ctx, ME.bake(F.isProtected(p.id) ? Object.assign({}, fl.look, { dressed: true }) : fl.look, nudity() && !F.isProtected(p.id)), fi, flip, x, y);
      p.hit = [x - 7, y - 16, x + 7, y + 1];
    };
  }
  // 2. every bubble in a house speaks (voices) the moment it shows, unless the house view reports its bubbles itself
  if (P.update && !P.saysOwnBubbles) {
    const origUpdate = P.update;
    P.update = function (dt) {
      const r = origUpdate.call(this, dt);
      for (const p of this.people || []) {
        if (p.bubble && p.bubble !== p._spoke) { p._spoke = p.bubble; onSay(p.me ? 'you' : p.id, p.bubble.text, 'house'); }
      }
      return r;
    };
  }
}
