// The neighborhood map: Brick's art, plus signs, flags, bubbles, people and the light of the day.
import { View } from './camera.js';
import { D, S, lot, owned, tenantsIn, cast, weatherToday, seasonNow } from './game.js';
import * as LK from './fix/looks.js';
import * as PP from './fix/probpics.js';   // the garage door and chimney pictures (Kip)
import * as FX from './fix/fixup.js';   // round 9: houses that keep their lights up all winter
import * as G from './game.js';
import * as SPK from './speech.js';
import * as ME from './me.js';
import { still } from './uikit.js';
import { personCanvas, drawBubble, INK, FONT, FS, roundRect, readSecs } from './pixel.js';
import { hasAnim, animFrame, drawPersonFrame } from './sprites.js';
import { townFrame, drawTown } from './ui_life.js';
import * as LV from './levels.js';
import * as CALM from './calm.js';   // Detective Tingle (Basil)
import * as R from './rep.js';
import * as FR from './friendhouse.js';
import { atWork } from './biz/own.js';   // on shift = not out on the street (Patty)

export function sky(energy, max) {
  // keyframes by energy left: morning, noon, golden, dusk, night
  const e = Math.max(0, energy) / max;
  const K = [
    [1.0, [255, 196, 150], 0.14], [0.75, [255, 255, 255], 0.0], [0.45, [255, 176, 70], 0.13],
    [0.18, [170, 80, 150], 0.26], [0.0001, [60, 50, 120], 0.40], [0, [16, 22, 70], 0.56]
  ];
  if (energy <= 0) return { rgb: K[5][1], a: K[5][2], night: true };
  for (let i = 0; i < K.length - 1; i++) {
    const [e0, c0, a0] = K[i], [e1, c1, a1] = K[i + 1];
    if (e <= e0 && e >= e1) {
      const t = (e0 - e) / (e0 - e1 || 1);
      return { rgb: c0.map((v, j) => Math.round(v + (c1[j] - v) * t)), a: a0 + (a1 - a0) * t, night: false };
    }
  }
  return { rgb: [255, 255, 255], a: 0, night: false };
}

export class MapView {
  constructor(canvas, ui) {
    this.ui = ui;
    this.v = new View(canvas, D.map.w, D.map.h, {
      minZ: 0.3, maxZ: 6, cover: true, pad: 0,
      onTap: (x, y) => this.tap(x, y),
    });
    this.v.z = 1.8;
    this.start();
    this.walkers = [];
    this.cars = [];
    this.t = 0;
    this.bubs = [];          // street chatter: [{w, text, t0, dur}], one at a time with a gap
    this.chatT = 6; this.townT = 14;
    this.fx = [];            // weather bits
    this.setupLife();
    this.syncNewcomers();
    G.on(w => { if (w === 'day' || w === 'change') this.syncNewcomers(); });
  }
  // new tenants hang around their front step in the day (a doll from the me.js kit)
  syncNewcomers() {
    const want = new Map();
    for (const hid in (S.hh || {})) {
      const info = S.hh[hid], l = lot(info.lot); if (!l || !l.door) continue;
      const ppl = Object.keys(S.tenants).filter(t => S.tenants[t].hh === hid && S.tenants[t].house === info.lot);
      ppl.forEach((t, i) => want.set(t, { l, i }));
    }
    this.walkers = this.walkers.filter(w => !w.newcomer || want.has(w.who));
    for (const [t, { l, i }] of want) {
      if (this.walkers.some(w => w.who === t)) continue;
      const x = l.door[0] + 6 + i * 9, y = l.door[1] + 5;
      const roam = (t.charCodeAt(0) + t.length) % 3 === 0;
      this.walkers.push({ who: t, x, y, a: x - (roam ? 14 : 2), b: x + (roam ? 14 : 2), sp: roam ? 4 : 0, dir: 1, day: true, newcomer: true });
    }
  }
  start() {
    // Wren's story_view: the middle of the Elm St story row and Grandma's; at 1.5 all seven story houses fit
    if (D.map.storyView) { this.v.cx = D.map.storyView.x; this.v.cy = D.map.storyView.y; this.v.z = 1.5; return; }
    const l = lot(D.game.story_lots.dot) || D.map.lots[0];
    const r = lot(D.game.story_lots.roni) || l;
    this.v.cx = (l.x + r.x + r.w) / 2 + 6; this.v.cy = l.y + 26;
  }
  focus(id, z) { const l = lot(id); if (!l) return; this.v.flyTo(l.x + l.w / 2, l.y + l.h / 2 + 8, z == null ? Math.max(this.v.z, 2.4) : z, 500); }
  resize() { this.v.resize(); }

  setupLife() {
    const sl = D.game.story_lots;
    const L = id => lot(id);
    const g = L(sl.gerald), dot = L(sl.dot), gm = L(sl.grandma), roni = L(sl.roni);
    if (g) this.walkers.push({ who: 'gerald', x: g.street_point[0], y: g.street_point[1] - 1, a: 160, b: 560, sp: 6, dir: 1, day: true });
    if (dot) this.walkers.push({ who: 'dot', x: dot.street_point[0] + 12, y: dot.street_point[1] - 2, a: dot.street_point[0] + 8, b: dot.street_point[0] + 20, sp: 3, dir: 1, day: true, buick: true });
    if (gm) this.walkers.push({ who: 'grandma', x: gm.door[0] + 8, y: gm.door[1] + 2, a: gm.door[0] + 6, b: gm.door[0] + 10, sp: 1, dir: 1, wave: true });
    if (roni) this.walkers.push({ who: 'roni', x: roni.door[0] + 10, y: roni.door[1] + 4, a: roni.door[0] + 10, b: roni.door[0] + 10, sp: 0, dir: 1, night: true });
    const elm = D.map.streets.find(s => s.name === 'Elm St');
    const main = D.map.streets.find(s => s.name === 'Main St');
    if (elm) this.cars.push({ x: 100, y: elm.y1 - 3, sp: 22, col: '#f2c14e', min: elm.x1, max: elm.x2 });
    // one car in each lane of Main St (the wide road: lanes 5 px either side of the middle)
    const wide = main && (main.width || 0) >= 20;
    if (main) this.cars.push({ x: 600, y: main.y1 + (wide ? 5 : 2), sp: -30, col: '#e6e9f0', min: main.x1, max: main.x2 });
    if (main) this.cars.push({ x: 200, y: main.y1 - (wide ? 5 : 4), sp: 26, col: '#6aa8e0', min: main.x1, max: main.x2 });
  }

  hit(x, y) {
    let best = null;
    for (const l of D.map.lots) {
      if (x >= l.x - 2 && x <= l.x + l.w + 2 && y >= l.y - 2 && y <= l.y + l.h + 8) {
        const pri = owned(l.id) ? 3 : S.sale[l.id] != null ? 2 : 1;
        if (!best || pri > best.pri) best = { l, pri };
      }
    }
    return best && best.l;
  }
  // a tenant out on the street: tap them to hang out or give them something
  hitPerson(x, y) {
    let best = null, bd = 9;
    for (const w of this.walkers) {
      if (w.temp || !S.tenants[w.who] || !S.tenants[w.who].house || !owned(S.tenants[w.who].house) || atWork(w.who)) continue;
      if ((S.energy <= 0) !== !!w.night && !w.newcomer) continue;
      const d = Math.hypot(w.x - x, w.y - 8 - y);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }
  // a tap on a bubble skips it, and the rest of that conversation moves up
  skipBubble(text) {
    const b = this.bubs.find(b => this.t >= b.t0 && b.text === text); if (!b) return false;
    const rem = b.t0 + b.dur - this.t; b.dur = this.t - b.t0;
    for (const o of this.bubs) if (o.t0 > this.t) o.t0 = Math.max(this.t + 0.3, o.t0 - rem);
    return true;
  }
  tap(x, y) {
    if (this.street && this.street.tap && this.street.tap(x, y)) return;   // an eye scene's eye or its little figures: its window (Clover)
    const w = this.hitPerson(x, y);
    if (w && this.v.z >= 1.4) { this.ui.personSheet(w.who); return; }
    const l = this.hit(x, y);
    if (PP.mapTap(this, x, y)) return;   // a tap on a garage door or chimney picture: its house and card
    if (!l) return;
    this.ui.tapLot(l);
  }

  update(dt) {
    this.v.update();
    if (this.street && this.street.holding && this.street.holding()) return;   // an eye scene's window is open: the map waits (Clover)
    this.t += dt;
    for (const w of this.walkers) {
      if (!w.sp) continue;
      w.x += w.sp * w.dir * dt;
      if (w.x > w.b) { w.x = w.b; w.dir = -1; } if (w.x < w.a) { w.x = w.a; w.dir = 1; }
    }
    for (const c of this.cars) { c.x += c.sp * dt; if (c.x > c.max + 20) c.x = c.min - 20; if (c.x < c.min - 20) c.x = c.max + 20; }
    // the little-world scenes out on the street (Clover): their own pack, fetched once the map has been up a couple of seconds
    if (!this._wst && this.t > 2) { this._wst = 1; import('./world/street.js').then(M => M.attach(this)).then(st => { this.street = st; }).catch(e => console.warn('map scenes', e)); }
    if (this.street) this.street.update(dt);
    this.chatter(dt);
  }
  // ---------------------------------------------------------- street talk and town lines, never a wall of bubbles
  visibleWalkers() {
    const night = S.energy <= 0, v = this.v;
    return this.walkers.filter(w => (night ? w.night : !w.night) && !w.temp && !atWork(w.who) && (() => { const [sx, sy] = v.ws(w.x, w.y); return sx > 10 && sx < v.W - 10 && sy > 30 && sy < v.H - 10; })());
  }
  sayOnMap(w, text, at = 0) {
    const dur = readSecs(text);
    this.bubs.push({ w, text, t0: this.t + at, dur });
    return dur;
  }
  chatter(dt) {
    // finished bubbles go; temporary talkers leave when their lines are done
    this.bubs = this.bubs.filter(b => this.t < b.t0 + b.dur);
    for (const w of this.walkers) if (w.temp && this.t > w.until) w.gone = true;
    this.walkers = this.walkers.filter(w => !w.gone);
    for (const b of this.bubs) if (!b.spoke && this.t >= b.t0) { b.spoke = true; G.emit('say', { who: b.w.who, text: b.text, where: 'map' }); }
    if (this.bubs.length || this.v.z < 1.6 || window.__freeze || (this.street && this.street.busy()) || (this.ui && this.ui.bannerUp && (this.ui.bannerUp() || (this.ui.banQ || []).length))) return;   // (not over a street scene)
    this.chatT -= dt; this.townT -= dt;
    const vis = this.visibleWalkers();
    if (this.chatT <= 0) {
      this.chatT = 9 + Math.random() * 9;
      // a street talk between somebody you can see and whoever they talk to
      for (const w of vis.sort(() => Math.random() - 0.5)) {
        const partners = [...SPK.talkPartners(w.who)];
        const t = partners.length && SPK.talk('street', partners.filter(p => !atWork(p) && (p === w.who || G.D.game.cast[p] || (S.tenants[p] && S.tenants[p].house) || p === 'grandma')), {});
        if (!t || !t.who.includes(w.who)) continue;
        const spots = new Map([[w.who, w]]);
        t.who.filter(x => x !== w.who).forEach((x, i) => {
          const o = this.walkers.find(q => q.who === x && Math.hypot(q.x - w.x, q.y - w.y) < 40);
          spots.set(x, o || this.tempWalker(x, w.x + (i % 2 ? -10 : 10) * (1 + Math.floor(i / 2)), w.y + 1));
        });
        let at = 0;
        for (const [who, text] of t.lines) { const sw = spots.get(who); if (!sw) continue; at += this.sayOnMap(sw, text, at) + 0.5; }
        for (const sw of spots.values()) if (sw.temp) sw.until = this.t + at + 1;
        for (const sw of spots.values()) { sw.talk = true; sw.talkUntil = this.t + at; }
        return;
      }
    }
    if (this.townT <= 0) {
      this.townT = 16 + Math.random() * 14;
      // strangers only say strangers' lines (Moss's note): passers-by, the paper seller, the bus stop, plus the good or bad ones by your score
      const sc = R.score();
      const groups = ['passersby', 'paper_seller', 'bus_stop'].concat(sc >= 20 ? ['passersby_good'] : sc <= -20 ? ['passersby_bad'] : []).filter(g => SPK.townLines(g).length);
      const line = groups.length ? SPK.townLine(groups[Math.floor(Math.random() * groups.length)]) : null;
      if (!line) return;
      // a passerby says it, somewhere you can see
      const v = this.v, [cx, cy] = v.sw ? v.sw(v.W / 2, v.H / 2) : [v.cx, v.cy];
      const wk = this.nearWalk(cx - 20 + Math.random() * 40, cy);
      let x, y, a, b;
      if (wk) ({ x, y, a, b } = wk);
      else {
        const st = D.map.streets.filter(s => s.kind !== 'alley' && s.y1 === s.y2 && Math.abs(s.y1 - cy) < 90 && Math.min(s.x1, s.x2) < cx && Math.max(s.x1, s.x2) > cx)[0];
        y = st ? st.y1 - (st.width || 15) / 2 - 2 : cy + 20; x = cx - 20 + Math.random() * 40;
      }
      const p = this.tempWalker('walker_' + (1 + Math.floor(Math.random() * 8)), x, y, true);
      if (wk) { p.a = Math.max(a, x - 30); p.b = Math.min(b, x + 30); }
      p.until = this.t + this.sayOnMap(p, line, 0.6) + 2;
    }
  }
  // the nearest point on a level sidewalk (Wren's walks), so strangers walk where the sidewalks are
  nearWalk(x, y) {
    let best = null, bd = 120;
    for (const w of D.map.walks || []) {
      if (w.kind === 'lane') continue;
      const [[x0, y0], [x1, y1]] = w.pts; if (y0 !== y1) continue;
      const lo = Math.min(x0, x1), hi = Math.max(x0, x1); if (hi - lo < 30) continue;
      const px = Math.max(lo + 6, Math.min(hi - 6, x)), d = Math.hypot(px - x, y0 - y);
      if (d < bd) { bd = d; best = { x: px, y: y0 + 1, a: lo + 4, b: hi - 4 }; }
    }
    return best;
  }
  tempWalker(who, x, y, passer) {
    const w = { who, x, y, a: x - (passer ? 30 : 0), b: x + (passer ? 30 : 0), sp: passer ? 5 : 0, dir: Math.random() < 0.5 ? 1 : -1, temp: true, until: this.t + 10, passer };
    if (passer) { if (!this.passLooks) this.passLooks = {}; if (!this.passLooks[who] && ME.ready()) this.passLooks[who] = ME.randomLook({}, mulberry(who.length * 977 + who.charCodeAt(who.length - 1))); w.look = this.passLooks[who]; }
    this.walkers.push(w);
    return w;
  }

  draw() {
    const v = this.v, ctx = v.ctx;
    v.screen();
    ctx.fillStyle = '#6fae58'; ctx.fillRect(0, 0, v.c.width, v.c.height);
    v.apply();
    ctx.drawImage(D.map.img, 0, 0);
    const night = S.energy <= 0;
    LK.drawMap(ctx, D.map.season || seasonNow(), night);     // Fix It Up: houses you've fixed up (or let go) in their new look (Mabel)
    PP.drawMap(this, ctx);   // a broken garage door, a loose chimney (Kip)
    this.drawShelter(ctx);
    const far = v.z < 1.1;

    // cars
    for (const c of this.cars) {
      if (night && c.sp > 0 && c.col !== '#f2c14e') continue;
      ctx.fillStyle = INK; ctx.fillRect(Math.round(c.x) - 7, c.y - 4, 14, 7);
      ctx.fillStyle = c.col; ctx.fillRect(Math.round(c.x) - 6, c.y - 3, 12, 5);
      ctx.fillStyle = '#bfe3f5'; ctx.fillRect(Math.round(c.x) + (c.sp > 0 ? 1 : -5), c.y - 3, 4, 2);
    }
    for (const l of D.map.lots) FR.townVines(ctx, l.id, l.x, l.y, l.w, l.h);   // Hannah's vines grow on her house in town too (Clover)
    // your flag on your houses. Nothing else is pinned on the map: tags, prices and "!" live in Detective Tingle and the To do list (Basil, calm.js)
    for (const l of D.map.lots) {
      if (owned(l.id)) this.flag(ctx, l);
    }
    // people
    const sortW = this.walkers.slice().sort((a, b) => a.y - b.y);
    for (const w of sortW) {
      if (night && !w.night) continue;
      if (!night && w.night) continue;
      if (atWork(w.who)) continue;
      const look = w.look || (!hasAnim(w.who + '_idle') && cast(w.who).look);
      const tf = w.passer && townFrame(w.who + (w.sp ? (w.dir > 0 ? '_walk_right' : '_walk_left') : w.talk && this.t < (w.talkUntil || 0) ? '_talk' : '_idle'), this.t);
      if (tf) drawTown(ctx, tf, w.x, w.y);
      else if (look && ME.ready()) {
        if (!w.fixed || w.fixed.src !== look) w.fixed = { src: look, look: ME.fixLook(look) };
        const an = w.sp ? (w.dir > 0 ? 'walk_right' : 'walk_left') : (w.talk && this.t < (w.talkUntil || 0) ? 'talk' : 'idle');
        const [fi, flip] = ME.meFrame(ME.hasMeAnim(an) ? an : 'idle', this.t);
        ME.drawMeFrame(ctx, ME.bake(w.fixed.look, false), fi, flip, w.x, w.y);
      } else if (hasAnim(w.who + '_idle')) {
        const an = w.sp ? w.who + (w.dir > 0 ? '_walk_right' : '_walk_left') : w.who + (w.talk ? '_talk' : '_idle');
        drawPersonFrame(ctx, animFrame(an, this.t), w.x, w.y);
      } else {
        const look = Object.assign({ id: w.who }, cast(w.who));
        const frame = w.sp ? Math.floor(this.t * 6) % 4 : 0;
        const pc = personCanvas(look, w.sp ? 'walk' : (w.wave && Math.floor(this.t * 2) % 2 ? 'held' : 'stand'), { frame });
        ctx.drawImage(pc, Math.round(w.x - 7), Math.round(w.y - 17));
      }
    }
    if (this.street) this.street.draw(ctx);   // the street scenes, with the people, under the light of the day
    // the light of the day
    const sk = sky(S.energy, S.maxEnergy);
    if (sk.a > 0) {
      ctx.fillStyle = `rgba(${sk.rgb[0]},${sk.rgb[1]},${sk.rgb[2]},${sk.a})`;
      ctx.fillRect(-50, -50, D.map.w + 100, D.map.h + 100);
    }
    this.weather(ctx);
    if (night) LK.drawNight(ctx);
    if (sk.a >= 0.2 || night) this.windows(ctx, night);
    this.bulbs(ctx, night);

    // ----- screen space: street names, bubbles, far markers
    v.screen();
    const k = v.dpr;
    CALM.under(this, ctx, k);   // Detective Tingle: the town a bit dark, the houses it shows left lit; its cubes go on last (Basil, calm.js)
    if (v.z >= 0.9) {
      ctx.font = Math.round(FS.s * k) + 'px ' + FONT; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      // the Collect / "1 problem" buttons sit on top of the map: a street name under them is skipped (Mabel 9), read twice a second
      const now = performance.now();
      if (!this._hud || now - this._hud.t > 500) {
        const cr = this.v.c.getBoundingClientRect(), r = [];
        for (const b of document.querySelectorAll('#mapHud .btn, #tingle, #tingleLab')) { if (b.classList.contains('hidden') || !b.offsetWidth) continue; const q = b.getBoundingClientRect(); r.push([q.left - cr.left - 6, q.top - cr.top - 4, q.right - cr.left + 6, q.bottom - cr.top + 4]); }
        this._hud = { t: now, r };
      }
      const underHud = (x0, y0, x1, y1) => this._hud.r.some(q => x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1]);
      for (const s of D.map.streets) {
        if (s.kind === 'alley') continue;
        for (const p of s.labels || []) {
          const [sx, sy] = v.ws(p[0], p[1]);
          if (sx < -60 || sy < -20 || sx > v.W + 60 || sy > v.H + 20) continue;
          const open = !hasHouses(s.name) || LV.streetOpen(s.name), shown = s.label || s.name, name = shown;   // label: the name people see (Dogwood St); name stays the inside key (no level on it, Basil: a tap on the sign says it)
          const tw = ctx.measureText(name).width / k + 10;
          if (underHud(sx - tw / 2, sy - 9, sx + tw / 2, sy + 9)) continue;
          ctx.fillStyle = INK; ctx.fillRect((sx - tw / 2 - 1) * k, (sy - 9) * k, (tw + 2) * k, 18 * k);
          ctx.fillStyle = open ? '#2f8a4a' : '#6d6a78'; ctx.fillRect((sx - tw / 2) * k, (sy - 8) * k, tw * k, 16 * k);
          ctx.fillStyle = open ? '#fff' : '#e6e3ee'; ctx.fillText(name, sx * k, (sy + 1) * k);
        }
      }
    }
    // speech bubbles last, over the tags and street names
    if (!far) for (const b of this.bubs) {
      if (this.t < b.t0) continue;
      const [sx, sy] = v.ws(b.w.x, b.w.y - 24), [, fy] = v.ws(b.w.x, b.w.y + 2);
      drawBubble(ctx, sx * k, sy * k, b.text, k, { size: FS.s, maxW: 150, below: fy * k });
    }
    if (this.street && this.street.drawTop && !far) this.street.drawTop(ctx, k);   // an eye scene's eye, over everything on the map (Clover)
  }
  // ---------------------------------------------------------- today's weather: cheap pixel bits over the world; still under reduce motion
  weather(ctx) {
    const w = weatherToday(), season = seasonNow();
    const leaves = season === 'fall' && (w === 'wind' || w === 'clear' || w === 'overcast');
    const kind = w === 'rain' ? 'rain' : w === 'snow' ? 'snow' : w === 'fog' ? 'fog' : leaves ? 'leaves' : w === 'overcast' ? 'grey' : null;
    if (!kind) return;
    const v = this.v, [x0, y0] = v.sw ? v.sw(0, 0) : [v.cx - v.W / v.z / 2, v.cy - v.H / v.z / 2];
    const ww = v.W / v.z, hh = v.H / v.z;
    const t = still() ? 0 : this.t;
    if (kind === 'grey' || kind === 'rain' || kind === 'snow') { ctx.fillStyle = kind === 'snow' ? 'rgba(235,240,255,0.10)' : 'rgba(80,90,110,0.12)'; ctx.fillRect(x0 - 2, y0 - 2, ww + 4, hh + 4); }
    if (kind === 'fog') {
      // soft bands drifting up and down across the whole view: nested rects, so the edges step softly
      for (let i = 0; i < 5; i++) {
        const fy = y0 + frac(i * 0.23 + 0.07 + Math.sin(t * 0.07 + i) * 0.03) * hh, bh = 14 + (i % 3) * 10;
        for (let j = 0; j < 3; j++) { ctx.fillStyle = 'rgba(236,238,244,0.07)'; ctx.fillRect(x0 - 2, fy + j * 4, ww + 4, bh - j * 8); }
      }
      ctx.fillStyle = 'rgba(230,232,240,0.16)'; ctx.fillRect(x0 - 2, y0 - 2, ww + 4, hh + 4);
      return;
    }
    const n = kind === 'rain' ? 70 : kind === 'snow' ? 90 : 16;
    const wind = w === 'wind' ? 1.6 : 1;
    for (let i = 0; i < n; i++) {
      const r1 = frac(i * 0.6180339), r2 = frac(i * 0.4142135 + 0.3), r3 = frac(i * 0.7320508 + 0.1);
      let px, py;
      if (kind === 'rain') { py = (r2 * hh + t * (150 + r3 * 40)) % hh; px = (r1 * ww - t * 18 * wind - py * 0.18 + ww * 4) % ww; ctx.fillStyle = 'rgba(190,210,240,0.55)'; ctx.fillRect(x0 + px, y0 + py, 1, 4); continue; }
      if (kind === 'snow') { py = (r2 * hh + t * (12 + r3 * 10)) % hh; px = (r1 * ww + Math.sin(t * 1.3 + i) * 4 + ww) % ww; ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x0 + px), Math.round(y0 + py), r3 > 0.7 ? 2 : 1, r3 > 0.7 ? 2 : 1); continue; }
      py = (r2 * hh + t * (8 + r3 * 6)) % hh; px = (r1 * ww + t * 14 * wind + Math.sin(t * 2 + i) * 6 + ww * 4) % ww;
      ctx.fillStyle = ['#d9822b', '#c4512b', '#e8b43a'][i % 3]; ctx.fillRect(Math.round(x0 + px), Math.round(y0 + py), 2, 1 + (Math.floor(t * 4 + i) % 2));
    }
  }
  // windows at night: warm for lamps, a blue flicker for a TV, dark when nobody's home. Wren's lots give
  // windows: [[x,y,w,h],...]; until then, two little panes beside the front door.
  windows(ctx, night) {
    const t = still() ? 0 : this.t;
    for (const l of D.map.lots) {
      if (l.kind === 'land' || (l.kind === 'shop' && l.id !== 'shop_bar' && l.id !== 'shop_diner')) continue;
      const ts = tenantsIn(l.id), story = (l.start || l.story);
      const home = LK.ext.home(l.id), lived = home === 'here' || ts.length || l.kind === 'shop' || (!home && !owned(l.id) && S.sale[l.id] == null && (story || ((l.rent || 0) > 0 && !(l.condition === 'wreck' && l.hood && l.hood !== 'midtown'))));   // (a wreck has a rent for when it's good again; nobody lives there now. Your own home has its lights on; one you moved out of, or could still buy, is dark)
      if (!lived) continue;
      const wins = LK.windowsOf(l) || l.windows || (l.door ? [[l.door[0] - 4, l.door[1] - 12, 3, 3], [l.door[0] + 5, l.door[1] - 12, 3, 3]] : []);
      const seed = l.id.length * 7 + l.id.charCodeAt(l.id.length - 1);
      wins.forEach((w, i) => {
        const r = frac(seed * 0.37 + i * 0.61);
        const owl = ts.some(x => (G.tdef(x).traits || []).some(q => /night|owl/i.test(q)));
        if (G.hour() >= 24 && !owl && r < 0.75) return;          // late: most people are asleep
        const tv = r > 0.68;
        if (tv) { const f = 0.25 + 0.2 * Math.abs(Math.sin(t * 7 + seed) * Math.sin(t * 2.3 + i)); ctx.fillStyle = `rgba(120,170,255,${f + 0.15})`; }
        else ctx.fillStyle = night ? 'rgba(255,206,110,0.75)' : 'rgba(255,206,110,0.45)';
        ctx.fillRect(w[0], w[1], w[2], w[3]);
      });
    }
    // town hall, the school, the church, the depot: a few lights in the evening, dark once it's late
    if (G.hour() < 23) for (const m of D.map.landmarks || []) (m.windows || []).forEach((w, i) => {
      if (frac((m.name || '').length * 0.29 + i * 0.53) < 0.55) return;
      ctx.fillStyle = night ? 'rgba(255,214,140,0.6)' : 'rgba(255,214,140,0.35)'; ctx.fillRect(w[0], w[1], w[2], w[3]);
    });
  }
  // round 9 (Kip): Holiday Lights hung well enough (B or better). A string of colored bulbs for the rest of that winter: along the
  // eave (just over the windows) and down both front corners to the porch floor. 2x2 bulbs, full color by day; from dusk on each one
  // has a soft glow of its own color, so a lit house stands out on the street at the normal zoom (Rook 2026-12-22)
  bulbs(ctx, night) {
    const calm = still(), t = calm ? 0 : this.t, C = ['#ff4b4b', '#4b8bff', '#3fd35a', '#ffd23f', '#ffffff'], glow = night ? 1 : Math.min(1, Math.max(0, (0.42 - S.energy / S.maxEnergy) / 0.25));   // from late afternoon on, never in the morning tint
    if (!this._bulbGlow) this._bulbGlow = C.map(c => { const g = document.createElement('canvas'); g.width = g.height = 14; const x = g.getContext('2d'), r = x.createRadialGradient(7, 7, 0, 7, 7, 7);
      r.addColorStop(0, c + 'cc'); r.addColorStop(0.35, c + '55'); r.addColorStop(1, c + '00'); x.fillStyle = r; x.fillRect(0, 0, 14, 14); return g; });
    for (const l of D.map.lots) {
      if (!FX.litOn || !FX.litOn(l.id)) continue;
      const wins = LK.windowsOf(l) || l.windows || [], top = wins.length ? Math.min(...wins.map(w => w[1])) - 5 : l.y + Math.round(l.h * 0.35);
      const x0 = l.x + 2, x1 = l.x + l.w - 4, foot = l.door ? l.door[1] - 3 : l.y + l.h - 3, B = [];
      for (let x = x0; x <= x1; x += 4) { const f = (x - x0) / Math.max(1, x1 - x0); B.push([x, Math.round(top + Math.sin(f * Math.PI) * 1.5)]); }
      for (let y = top + 4; y <= foot; y += 4) { B.push([x0, y]); B.push([x1, y]); }
      if (glow > 0) { ctx.globalCompositeOperation = 'lighter'; B.forEach(([x, y], i) => { ctx.globalAlpha = glow * (calm ? 0.8 : 0.65 + 0.25 * Math.sin(t * 2.5 + i * 1.3)); ctx.drawImage(this._bulbGlow[i % 5], x - 6, y - 6); }); ctx.globalCompositeOperation = 'source-over'; }
      B.forEach(([x, y], i) => { ctx.globalAlpha = calm ? 1 : 0.8 + 0.2 * Math.sin(t * 3 + i * 1.7); ctx.fillStyle = '#1a1420'; ctx.fillRect(x, y - 1, 2, 1); ctx.fillStyle = C[i % 5]; ctx.fillRect(x, y, 2, 2); });
      ctx.globalAlpha = 1;
    }
  }
  // the animal shelter: Mabel's building for the season, standing on its ground line; until it's drawn, a little sign by the door
  drawShelter(ctx) {
    const l = D.map.byId && D.map.byId.shop_shelter; if (!l) return;
    const sh = D.map.shelter, f = sh && (sh.frames['shelter_town_' + seasonNow()] || sh.frames.shelter_town_fall);
    if (f) { const r = Array.isArray(f) ? f : [f.x, f.y, f.w, f.h]; ctx.drawImage(sh.img, r[0], r[1], r[2], r[3], Math.round(l.x + (l.w - r[2]) / 2), l.y + l.h - r[3], r[2], r[3]); return; }
    const x = l.door[0] - 14, y = l.door[1] - 18;
    ctx.fillStyle = INK; ctx.fillRect(x + 13, y + 8, 2, 10); ctx.fillRect(x - 1, y - 1, 30, 11);
    ctx.fillStyle = '#f4e6c4'; ctx.fillRect(x, y, 28, 9);
    ctx.fillStyle = '#8a5a2a'; for (const [dx, dy] of [[11, 2], [15, 2], [9, 4], [17, 4], [12, 5], [13, 5], [14, 5], [15, 5], [12, 6], [13, 6], [14, 6], [15, 6]]) ctx.fillRect(x + dx, y + dy, 1, 1);
  }
  flag(ctx, l) {
    const x = l.x + 3, y = l.y - 8;
    ctx.fillStyle = INK; ctx.fillRect(x, y, 1, 12);
    const wave = Math.floor(this.t * 3) % 2;
    ctx.fillStyle = INK; ctx.fillRect(x + 1, y - 1, 8, 6);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + 1, y, 7, 4);
    if (wave) { ctx.fillStyle = '#e8a91f'; ctx.fillRect(x + 5, y + 2, 3, 2); }
  }
  tag(ctx, x, y, text, bg, fg, k) {
    ctx.font = Math.round(FS.s * k) + 'px ' + FONT;
    const w = ctx.measureText(text).width + 10 * k, h = 16 * k;
    ctx.fillStyle = bg; ctx.strokeStyle = INK; ctx.lineWidth = 2 * k;
    ctx.beginPath(); roundRect(ctx, x - w / 2, y - h - 4 * k, w, h, 5 * k); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y - h / 2 - 3 * k);
  }
  lotScreen(id) { const l = lot(id); const [x, y] = this.v.ws(l.x + l.w / 2, l.y); const r = this.v.c.getBoundingClientRect(); return [x + r.left, y + r.top]; }
}
const frac = x => x - Math.floor(x);
const _hh = {};
const hasHouses = st => _hh[st] != null ? _hh[st] : (_hh[st] = D.map.lots.some(l => l.street === st && (l.kind === 'house' || l.kind === 'apartment')));
function mulberry(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
