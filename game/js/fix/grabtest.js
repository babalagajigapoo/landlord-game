// Grabbing (Kip): a held person, you, a cat or dog, a squatter hangs BELOW the thumb (Kelly's pick).
// ?test=fixgrab                      the checks, with real finger presses on the house picture
// ?test=fixgrab&pic=top|bottom|yard|cat|small[&menu=1]   held mid-air for a picture, a red ring where the finger is
import * as G from '../game.js';
import * as SQ from './squat.js';
import { bubbleAt } from '../pixel.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const S = () => G.S;

function ptr(el, type, cx, cy) { el.dispatchEvent(new PointerEvent(type, { clientX: cx, clientY: cy, pointerId: 7, bubbles: true, isPrimary: true, pointerType: 'touch' })); }
function ring(cx, cy) {
  let d = document.getElementById('__ring'); if (!d) { d = document.createElement('div'); d.id = '__ring'; document.body.appendChild(d); }
  d.style.cssText = `position:fixed;left:${cx - 17}px;top:${cy - 17}px;width:34px;height:34px;border:3px solid #ff2a2a;border-radius:50%;box-shadow:0 0 0 2px #fff;z-index:99999;pointer-events:none`;
}
// a house with somebody in it who can be picked up
function houseWithFolk(house) {
  const ok = id => G.tenantsIn(id).some(t => !house.prot(t));
  let id = S().owned.find(ok);
  if (!id) { S().cash = 1e6; for (const l of G.D.map.lots) { if (G.owned(l.id) || !ok(l.id)) continue; S().sale[l.id] = S().sale[l.id] || G.priceOf(l.id); if (G.buy(l.id)) { id = l.id; break; } } }
  if (!id) { id = S().owned[0]; }
  return id;
}

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  const pic = params.get('pic'), c = house.v.c;
  const rect = () => c.getBoundingClientRect();
  const scr = (wx, wy) => { const [x, y] = house.v.ws(wx, wy), r = rect(); return [r.left + x, r.top + y]; };
  const HB = G.D.game && G.D.game.hold_below != null ? +G.D.game.hold_below : 55, off = p => house.holdOff(p), below = HB - house.v.z;   // the head top: hold_below (data/game.json) screen px under the touch, less the 1 world px it sat above it
  // press and hold on somebody's head, then move the finger to (cx, cy) on the page, in steps
  async function grab(p, cx, cy, o = {}) {
    const [hx, hy] = scr(p.x, p.y - (p.pet ? 6 : 12));
    ptr(c, 'pointerdown', hx, hy); await wait(250 + 180);   // the long press, then 0.18 s of easing down
    if (o.check) o.check(hx, hy);
    if (cx == null) return [hx, hy];
    for (let i = 1; i <= 8; i++) { ptr(c, 'pointermove', hx + (cx - hx) * i / 8, hy + (cy - hy) * i / 8); await wait(30); }
    await wait(o.hold || 350);
    return [cx, cy];
  }
  const let_ = (cx, cy) => ptr(c, 'pointerup', cx, cy);
  const settle = async q => { for (let i = 0; i < 60 && ['held', 'fall', 'land'].includes(q.state); i++) await wait(50); };
  const headTop = p => house.v.ws(p.x, p.y - (p.pet ? 4 + 10 : 6 + 16))[1];   // the held one's top, on screen (css px)

  // ---- a house with people in it
  const id = houseWithFolk(house); ui.openHouse(id); await wait(1200);
  S().clock = 12;
  const folk = () => house.people.filter(p => !p.hidden && !p.sq && !house.prot(p.id) && p.state !== 'held');
  if (params.get('walkgrab')) {   // (Clover 12-23) ?test=fixgrab&walkgrab=1: picked up while walking, let go over the top room (the bath): where do they land?
    const rs = house.rooms.slice().sort((a, b) => a.y - b.y), top = rs[0], far = rs[rs.length - 1];
    for (let k = 0; k < 8; k++) {
      const p = folk().find(q => !q.pet); if (!p) { say('nobody to pick up'); break; }
      for (let i = 0; i < 80 && ['held', 'fall', 'land'].includes(p.state); i++) await wait(50);
      const [gx, gy] = house.clampIn(k % 2 ? top.x + top.w / 2 : far.x + far.w / 2, k % 2 ? top.y + top.h - 8 : far.y + far.h / 2);
      p.path = house.route(p.x, p.y, gx, gy); p.state = 'walk'; p.target = null; p.spot = null; p.after = null; p.speed = 28; p.forceT = 0; p.timer = 99;
      await wait(250 + k * 60);
      let note = '';
      if (params.get('catnear')) { const q = (house.pets || []).find(z => !z.bitBy); if (q) { q.x = p.x + [-10, -6, 6, 10, 0, -8, 8, 4][k]; q.y = p.y + [0, 2, 0, -2, 3, 1, -1, 2][k]; q.state = 'rest'; q.hz = 0; note = ` (cat at ${q.x - p.x | 0},${q.y - p.y | 0} from her feet; her hit box ${p.hit ? p.hit.map(v => v | 0).join(',') : '-'} her feet ${p.x | 0},${p.y | 0})`; } }
      const was = p.state, [tx, ty] = scr(top.x + top.w / 2 + (k - 4) * 4, top.y + top.h / 2 - off(p));
      await grab(p, tx, ty, { hold: 400 });
      const who = house.held ? (house.held === p ? p.id : house.held.id || 'a pet') : 'nobody', [sx, sy] = house.landAt(p, p.hx, p.hy);
      let_(tx, ty); await settle(p);
      const lr = house.roomAt(p.x, p.y);
      chk(who === p.id && lr === top, `walkgrab ${k + 1}: picked up ${who}, ${p.id} ended in ${lr && lr.id}`);
      say(`walkgrab ${k + 1}: ${p.id} was ${was}, the press picked up ${who}, let go over ${top.id}: landed in ${lr && lr.id} at ${p.x | 0},${p.y | 0} (shadow ${sx | 0},${sy | 0})${note}`);
      await wait(1500);
    }
    return;
  }
  if (pic === 'top' || pic === 'bottom' || pic === 'yard' || pic === 'small') {
    if (params.get('menu')) { ui.setSheet && ui.setSheet(true); await wait(500); }
    const p = folk()[0]; if (!p) { say('nobody to pick up'); return 'pic'; }
    const rs = house.rooms.slice().sort((a, b) => a.y - b.y), r = pic === 'bottom' ? rs[rs.length - 1] : rs[0], R = rect();
    let tx, ty;
    if (pic === 'top') { house.v.z = house.v.z * 2.2; house.v.cx = r.x + r.w / 2; house.v.cy = r.y + 60; house.v.clamp(); await wait(300); }   // zoomed in on the top room
    if (pic === 'yard') { [tx, ty] = scr(house.plan.front[0].x + 30, house.bottom + 12); }
    else if (pic === 'top') { [tx] = scr(r.x + r.w / 2, 0); ty = R.top - 26; }              // the finger up over the top bar
    else if (pic === 'bottom') { [tx, ty] = scr(r.x + r.w / 2, r.y + r.h - 6 - house.holdOff(p)); }   // so they land at the bottom of the bottom room
    else { [tx, ty] = scr(r.x + r.w / 2, r.y + r.h / 2); }
    await grab(p, tx, ty, { hold: 600 }); house.say(p, 'Put me down!', 30); await wait(300);
    ring(tx, ty); window.__freeze = true; return 'pic';
  }
  if (pic === 'cat') {
    S().myPets = [{ kind: 'cat', look: 'cat_orange', name: 'Pumpkin' }]; ui.enterHome({ spark: false }); await wait(1500);
    const q = (house.pets || []).find(x => x.mine); if (!q) { say('no cat'); return 'pic'; }
    const [tx, ty] = scr(q.x + 40, q.y - 20); await grab(q, tx, ty, { hold: 600 }); q.bubble = { text: 'Mrrrow.', secs: 30 }; await wait(300);
    ring(tx, ty); window.__freeze = true; return 'pic';
  }

  // ---- 1. a tenant: picked up from the head, eases down under the thumb, head about hold_below (35) px below the finger
  let p = folk()[0]; chk(!!p, 'nobody to pick up in ' + id); if (!p) return;
  const x0 = p.x, y0 = p.y;
  let mid = null;
  const [fx, fy] = await grab(p, null, null, { check: () => { mid = { y: p.y, state: p.state }; } });
  chk(house.held === p && p.state === 'held', 'a long press did not pick them up: ' + p.state);
  const gap = headTop(p) - (fy - rect().top);
  chk(Math.abs(gap - below) < 6, `head is ${gap | 0} px under the finger, not ${below}`);
  chk(Math.abs(p.y - (p.hy + off(p))) * house.v.z < 3, `did not settle under the thumb (${((p.y - p.hy - off(p)) * house.v.z).toFixed(1)} screen px off)`);   // in screen px: on a small phone a world px is under 2
  // the words: never under the finger
  house.say(p, 'Hey! Put me down, I was busy.', 5); await wait(120);
  const k = house.v.dpr, R0 = rect();
  chk(!bubbleAt(c, (fx - R0.left) * k, (fy - R0.top) * k), 'the speech bubble is under the finger');
  // let go without moving: back where they stood
  let_(fx, fy); await settle(p);
  chk(Math.hypot(p.x - x0, p.y - y0) < 1.5, `let go without moving: moved ${Math.hypot(p.x - x0, p.y - y0).toFixed(1)} px`);
  say(`1. ${p.id}: head ${gap | 0} px under the finger (setting ${below}); let go still: back where they stood`);

  // ---- 2. carried somewhere: they land on the shadow, not under the finger
  p = folk()[0]; await wait(200);
  const rs = house.rooms.slice().sort((a, b) => a.y - b.y), rm = rs[rs.length - 1];
  const [cx, cy] = scr(rm.x + rm.w / 2, rm.y + rm.h / 2);
  await grab(p, cx, cy - 60);
  const [sx, sy] = house.landAt(p, p.hx, p.hy);
  chk(Math.abs(p.y - sy) < 14, `the shadow is not under their feet (${(p.y - sy).toFixed(1)})`);
  let_(cx, cy - 60); await wait(30);
  chk(Math.hypot(p.x - sx, p.y - sy) < 1 || p.droppedSpot, `did not land on the shadow: ${(p.x - sx).toFixed(1)},${(p.y - sy).toFixed(1)}`);
  await settle(p);
  say(`2. carried: landed ${p.dropped}${p.droppedSpot ? ' (' + p.droppedSpot + ')' : ''} at the shadow, finger was ${((cy - 60 - rect().top) / house.v.z) | 0} world px higher`);

  // ---- 3. the top room, finger up over the top bar; the bottom and the yard: never off the screen
  for (const zoom of [0, 1]) {
    if (zoom) { house.v.z = Math.min(house.v.zMax || 6, house.v.z * 2.2); house.v.clamp(); await wait(200); }
    const top = rs[0];
    p = folk().find(q => q.y > top.y + top.h) || folk()[0]; if (!p) break;
    // (Clover 12-23) till they're standing, with no cat or dog right at their head: just put on the bed, they get up and walk off with
    // their cat about them, and once in eight runs the press picked up Roni's cat instead (the game gives the thumb whichever is nearer it)
    const petNear = () => (house.pets || []).some(q => Math.abs(q.x - p.x) < 16 && Math.abs(q.y - (q.hz || 0) - (p.y - 10)) < 18);
    for (let i = 0; i < 160 && !(p.state === 'act' && !p.ease && !(p.path && p.path.length) && !petNear()); i++) await wait(50);
    if (p.state === 'walk' || p.state === 'wait') { p.path = []; p.state = 'act'; p.timer = 99; p.after = null; await wait(100); }   // still on the move after 8 s: stood still for the test
    const R = rect(), [tx] = scr(top.x + top.w / 2, 0);
    await grab(p, tx, R.top - 30, { hold: zoom ? 2200 : 500 });
    if (house.held !== p) say(`  (3${zoom ? 'b' : 'a'}: the press picked up ${house.held ? house.held.id || house.held.name || 'a pet' : 'nobody'}, ${p.id} was ${p.state})`);
    const ht = headTop(p), ft = house.v.ws(p.x, p.y)[1];
    chk(ht >= -1 && ft <= R.height, `top: off the screen (head ${ht | 0}, feet ${ft | 0})`);
    const [lx, ly] = house.landAt(p, p.hx, p.hy), lr = house.roomAt(lx, ly);
    chk(lr === top, `top room not reachable ${zoom ? 'zoomed in' : 'whole house'}: lands in ${lr && lr.id}`);
    let_(tx, R.top - 30); await settle(p);
    say(`3${zoom ? 'b' : 'a'}. top room ${zoom ? '(zoomed in, view slides)' : '(whole house)'}: finger over the top bar, lands in ${lr && lr.id}`);
    p = folk()[0];
    await grab(p, tx, R.bottom + 40, { hold: zoom ? 2600 : 500 });
    const fb = house.v.ws(p.x, p.y)[1];
    chk(fb <= R.height + 1, `bottom: feet off the screen (${fb | 0} of ${R.height | 0})`);
    const yard = house.overYard(), sh = house.landAt(p, p.hx, p.hy); chk(!yard || Math.abs(sh[1] - (p.hy + house.holdOff(p))) < 1, `yard: the shadow is ${Math.round(p.hy + house.holdOff(p) - sh[1])} px above the feet`);
    let_(tx, R.bottom + 40); await settle(p);
    say(`3${zoom ? 'd' : 'c'}. finger below the picture: feet at ${fb | 0}/${R.height | 0}, over the yard ${yard}`);
    if (zoom) { house.v.z = 0; house.v.clamp(); }
  }
  ui.openHouse(id); await wait(900);

  // ---- 4. the house menu open
  if (ui.setSheet) {
    ui.setSheet(true); await wait(400);
    // somebody on screen: step 3 may have left one out in the yard, which the menu covers
    const seen = q => { const [sx, sy] = house.v.ws(q.x, q.y - 8), r = rect(); return sx > 10 && sx < r.width - 10 && sy > 60 && sy < r.height - 10; };
    for (let i = 0; i < 160 && !folk().some(seen); i++) await wait(50);
    p = folk().find(seen); chk(!!p, 'menu open: nobody on screen to pick up');
    if (p) {
      const R = rect(); await grab(p, R.left + R.width / 2, R.bottom + 60, { hold: 500 });
      chk(house.held === p, 'menu open: a long press did not pick them up: ' + p.state);
      const fb = house.v.ws(p.x, p.y)[1], R2 = rect(); chk(fb <= R2.height + 1, `menu open: feet under the menu (${fb | 0} of ${R2.height | 0})`);
      let_(R.left + R.width / 2, R.bottom + 60); await settle(p);
      say(`4. menu open: picture ${R.height | 0} px tall, feet kept at ${fb | 0}`);
    }
    ui.setSheet(false); await wait(400);
  }

  // ---- 5. a squatter wiggles under the thumb too
  let sid = S().owned.find(x => !G.tenantsIn(x).length && x !== id && !SQ.at(x) && G.lot(x).kind === 'house');
  if (!sid) { S().cash = 1e6; for (const l of G.D.map.lots) { if (l.kind !== 'house' || G.owned(l.id) || G.tenantsIn(l.id).length || l.id === (G.D.game.story_lots || {}).grandma) continue; S().sale[l.id] = S().sale[l.id] || G.priceOf(l.id); if (G.buy(l.id) && !G.tenantsIn(l.id).length) { sid = l.id; break; } } }
  if (sid && SQ.moveIn) {
    SQ.moveIn(sid, 'topher', S().day, []); ui.openHouse(sid); await wait(1300);
    const q = house.people.find(x => x.sq);
    if (q) {
      const [hx, hy] = scr(q.x, q.y - 12); ptr(c, 'pointerdown', hx, hy); await wait(330); await wait(200);
      const g2 = q.state === 'sq_wiggle' ? headTop(q) - (hy - rect().top) : null;
      chk(q.state === 'sq_wiggle' && Math.abs(g2 - below) < 8, `squatter: ${q.state}, head ${g2 | 0} px under`);
      ptr(c, 'pointerup', hx, hy); await wait(1200);
      say(`5. squatter ${q.sq}: wiggles ${g2 | 0} px under the thumb, then ${q.state}`);
    } else chk(false, 'no squatter showed up in ' + sid);
  } else chk(false, 'no empty house for a squatter');

  // ---- 6. you and your cat at home
  S().myPets = [{ kind: 'cat', look: 'cat_orange', name: 'Pumpkin' }];
  ui.enterHome({ spark: false }); await wait(1800);
  const me = house.me || house.people.find(x => x.me);
  if (me) {
    const a0 = [me.x, me.y]; await wait(100);
    const [mx, my] = await grab(me, null, null);
    chk(house.held === me, 'you could not be picked up');
    const gm = headTop(me) - (my - rect().top); chk(Math.abs(gm - below) < 8, `you: head ${gm | 0} px under`);
    let_(mx, my); await settle(me);
    say(`6a. you: head ${gm | 0} px under the thumb; put back ${Math.hypot(me.x - a0[0], me.y - a0[1]).toFixed(1)} px from where you stood`);
  }
  const cat = (house.pets || []).find(x => x.mine);
  if (cat) {
    for (let i = 0; i < 40 && cat.state !== 'rest' && cat.state !== 'walk'; i++) await wait(50);
    const c0 = [cat.x, cat.y]; const [qx, qy] = await grab(cat, null, null);
    chk(house.held === cat && cat.state === 'held', 'the cat could not be picked up: ' + cat.state);
    const gc = house.v.ws(cat.x, cat.y)[1] - (qy - rect().top);
    chk(gc > below, `the cat's feet are ${gc | 0} px under the finger`);
    let_(qx, qy); await settle(cat);
    chk(Math.hypot(cat.x - c0[0], cat.y - c0[1]) < 2, `the cat let go still moved ${Math.hypot(cat.x - c0[0], cat.y - c0[1]).toFixed(1)} px`);
    say(`6b. cat: feet ${gc | 0} px under the thumb; put back where it was`);
  } else chk(false, 'no cat at home');
  // (Phil and the Baileys still can't be lifted: Clover's own test, clover.html?test=clover&ct=protect, checks that)
}
