// The rest of the store: a strip of floor above the shelter's buttons, where other cats and dogs nap, wash, wander
// across and look at you. Only for looking at (a tap makes one happy). Olive, 2026-12-21.
import * as uk from './uikit.js';
import * as K from './petkit.js';

export const MIN_ROOM = 90;        // screen pixels; with less room than this the strip is left out
const Z = 3, WALL = 28, SPEED = 13;
const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);
const isCat = l => /cat/.test(l), isBig = l => /_big_/.test(l);
const coat = l => ({ tuxedo: 'black' }[l.split('_').pop()] || l.split('_').pop());   // so the floor isn't four black ones
const everyone = () => K.looksOf('cat').concat(K.SIZES.flatMap(([s]) => K.looksOf('dog', s)));

export class ShopFloor {
  constructor(box, not) {
    this.box = box; this.c = document.createElement('canvas'); box.appendChild(this.c); this.on = false; this.last = performance.now(); this.pets = [];
    const free = everyone().filter(l => !not.includes(l)), had = [], take = f => { const all = free.filter(l => f(l) && !had.includes(l)), l = pick(all.filter(x => !had.some(y => coat(y) === coat(x)))) || pick(all); if (l) had.push(l); return l; };
    // a cat asleep, a dog looking at you, a cat washing, and a dog on its way across. Only one big dog at a time
    const a = take(isCat), b = take(l => !isCat(l) && !isBig(l)), c = take(isCat), d = take(l => !isCat(l));
    [[a, 'sleep'], [b, 'look'], [c, 'wash'], [d, 'walk']].forEach(([look, first], i) => { if (look) this.pets.push({ look, first, i, x: null, dir: 1, lane: [.1, .72, .4, 1][i] }); });
    this.c.onclick = e => { const r = this.c.getBoundingClientRect(); this.tap((e.clientX - r.left) / Z, (e.clientY - r.top) / Z); };
  }
  shown() { return this.on ? this.pets.slice(0, this.n) : []; }
  // nobody is in two places: if this one is wanted in the picture, whoever was there comes down to the floor instead
  notHere(looks, instead) {
    for (const p of this.pets) if (looks.includes(p.look)) {
      const used = looks.concat(this.pets.map(q => q.look)), bigs = this.pets.some(q => q !== p && isBig(q.look));
      p.look = instead && !used.includes(instead) && !(bigs && isBig(instead)) ? instead : pick(everyone().filter(l => !used.includes(l) && isCat(l) === isCat(p.look) && !isBig(l)));
      this.start(p, 'sit', rnd(2, 4));
    }
  }
  start(p, act, secs) { p.act = act; p.at = performance.now(); p.until = p.at + secs * 1000; }
  next(p) {
    if (uk.still()) return this.start(p, 'sit', 5);
    const cat = isCat(p.look), was = p.act;
    if (p.first) { const f = p.first; p.first = null; if (f === 'walk') return this.walk(p); return this.start(p, f, f === 'sleep' ? rnd(9, 14) : rnd(3, 5)); }
    if (was === 'happy') return this.start(p, 'sit', rnd(2, 4));
    if (was === 'sleep') return this.start(p, cat ? 'stretch' : 'sit', 2);
    const a = pick((cat ? ['wash', 'look', 'walk', 'walk', 'sit', 'sleep'] : ['look', 'look', 'walk', 'walk', 'sit', 'sleep', 'beg']).filter(x => x !== was && !(x === 'sleep' && this.pets.some(q => q.act === 'sleep'))));   // one nap at a time
    if (a === 'walk') return this.walk(p);
    this.start(p, a, a === 'sleep' ? rnd(8, 14) : a === 'beg' ? 1.6 : rnd(2.5, 5));
  }
  walk(p) {   // most of the way across, whichever way has more floor
    const m = this.edge(p); p.dir = p.x < this.w / 2 ? 1 : -1; for (let i = 0; i < 24; i++) { p.to = p.dir > 0 ? rnd(Math.max(p.x + 20, this.w * .6), this.w - m) : rnd(m, Math.min(p.x - 20, this.w * .4)); if (!this.pets.some(q => q !== p && Math.abs((q.act === 'walk' ? q.to : q.x) - p.to) < 24)) break; }   // not right in front of somebody
    this.start(p, 'walk', 60);
  }
  edge(p) { return K.petSize(p.look)[0] / 2 + 1; }
  tap(x, y) {
    const near = this.shown().map(p => ({ p, d: Math.abs(x - p.x) + Math.abs(y - (p.y - 8)) * .7, w: Math.abs(x - p.x) <= Math.max(11, K.petSize(p.look)[0] / 2) && y > p.y - 23 && y < p.y + 5 })).filter(o => o.w).sort((a, b) => a.d - b.d)[0];
    if (!near) return null;
    near.p.first = null; this.start(near.p, 'happy', 1.4); uk.sfx('pop', { rate: 1.1 + Math.random() * .3, vol: .6 }); uk.buzz(8); this.paint(); return near.p;
  }
  // how much room is left is worked out by the page itself: the strip only ever gets what the words and buttons don't need
  // where: which screen this is. Once there wasn't room on it, the strip stays out there, so it can't blink on and off as the words change
  draw(allowed, where, least = MIN_ROOM) {
    const h = this.box.clientHeight; if (where !== this.where) { this.where = where; this.out = false; } if (h < least) this.out = true;
    const on = allowed && !this.out, now = performance.now(), dt = Math.min(.2, (now - this.last) / 1000); this.last = now;
    if (on !== this.on) { this.on = on; this.c.style.display = on ? 'block' : 'none'; }
    if (!on) return;
    const w = Math.ceil(this.box.clientWidth / Z), H = Math.floor(h / Z);
    if (this.c.width !== w || this.c.height !== H || !this.bg) { this.c.width = this.w = w; this.c.height = this.h = H; this.c.style.width = w * Z + 'px'; this.c.style.height = H * Z + 'px'; this.n = w < 110 ? 3 : 4; this.wall = H >= WALL + 34 ? Math.min(H - 34, WALL + Math.max(0, Math.floor((H - 74) / 2))) : 0; this.bg = this.room(w, H); }
    for (const p of this.shown()) {
      const m = this.edge(p); if (p.x == null) p.x = Math.round(w * [.2, .44, .84, .16][p.i]); p.x = Math.max(m, Math.min(w - m, p.x));
      const top = Math.min(this.wall ? this.wall + 8 : 25, H - 4); p.y = Math.round(top + (H - 4 - top) * p.lane);
      if (uk.still()) { if (p.act !== 'sit' && p.act !== 'happy') this.start(p, 'sit', 5); }
      else if (p.act === 'walk') { p.x += p.dir * SPEED * dt; if ((p.to - p.x) * p.dir <= 0) this.start(p, pick(['sit', 'look']), rnd(2, 4)); }
      if (!p.act || now > p.until) this.next(p);
    }
    this.paint();
  }
  paint() {
    if (!this.on) return; const x = this.c.getContext('2d'), now = performance.now(); x.imageSmoothingEnabled = false; x.drawImage(this.bg, 0, 0);
    for (const p of this.shown().slice().sort((a, b) => a.y - b.y)) {
      const s = K.petSize(p.look)[0], sh = Math.round(s * .6); x.fillStyle = 'rgba(43,35,64,.22)'; x.fillRect(Math.round(p.x - sh / 2), p.y - 1, sh, 2);
      // looking at you: cats stare, dogs stand facing you
      let anim = p.act, t = (now - p.at) / 1000; if (anim === 'walk') anim = p.dir > 0 ? 'walk_right' : 'walk_left'; else if (anim === 'look') { anim = isCat(p.look) ? 'stare' : 'walk_down'; if (anim === 'walk_down') t = 0; }
      if (uk.still()) t = 0;
      const flip = p.dir < 0 && !/walk|look/.test(p.act);   // the side poses are all drawn facing right
      x.save(); x.translate(Math.round(p.x), 0); if (flip) x.scale(-1, 1); K.drawPet(x, p.look, anim, t, 0, p.y, 1); x.restore();
    }
  }
  // more of the same store: the wall, the shelf, the picture, the tiles and the rug are all pieces of Mabel's shelter_inside.
  // In her picture the wall is rows 0-35, the skirting board 36-37 and the tiles start at 38 (6x4 each, two rows make the pattern)
  room(w, H) {
    const c = document.createElement('canvas'); c.width = w; c.height = H; const x = c.getContext('2d'), W = this.wall, a = K.shelterArt('shelter_inside');
    x.fillStyle = '#ead7b0'; x.fillRect(0, 0, w, H); if (W) { x.fillStyle = '#fde8c9'; x.fillRect(0, 0, w, W); }
    if (a) {
      for (let j = W; j < H; j += 8) for (let i = 0; i < w; i += 12) { x.drawImage(a, 0, 38, 12, 4, i, j, 12, 4); x.drawImage(a, 0, 50, 12, 4, i, j + 4, 12, 4); }
      if (W) {
        const up = W - 38;   // her wall, standing on this floor
        for (let i = 0; i < w; i += 6) { x.drawImage(a, 60, 28, 6, 1, i, 0, 6, W - 2); x.drawImage(a, 60, 36, 6, 2, i, W - 2, 6, 2); }
        const put = (from, wide, top, tall, at) => x.drawImage(a, from, top, wide, tall, Math.round(at / 6) * 6 + from % 6, up + top, wide, tall);   // the stripes have to line up
        put(73, 16, 11, 12, w * .14); put(2, 24, 4, 32, w * .7); if (up >= -3) put(29, 39, 4, 5, w * .3);
      }
      // the little teal rug, without the tiles around it
      const r = document.createElement('canvas'); r.width = 30; r.height = 5; const q = r.getContext('2d', { willReadFrequently: true }); q.drawImage(a, 34, 44, 30, 5, 0, 0, 30, 5);
      const d = q.getImageData(0, 0, 30, 5); for (let i = 0; i < d.data.length; i += 4) if (d.data[i] >= d.data[i + 1]) d.data[i + 3] = 0; q.putImageData(d, 0, 0);
      const f = H - W; if (f >= 30) x.drawImage(r, Math.round(w * .54), W + Math.round(f * .5)); if (f >= 44) x.drawImage(r, Math.round(w * .06), W + Math.round(f * .72));
    }
    x.fillStyle = '#2b2340'; x.fillRect(0, 0, w, 1); x.fillRect(0, H - 1, w, 1); return c;
  }
}
