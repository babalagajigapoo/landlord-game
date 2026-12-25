// A business seen from the side: what happens in it. No drawing here, so a robot can run a whole day in a second.
// Everything about one place comes from two files: the layout (where things and spots are) and the rules (dishes, jobs, what a
// customer does). plan(layout, rules) puts them together. The same seed gives the same day. Nothing here touches money or the save.
export function dice(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const seedOf = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const CELL = 4, STEP = 0.1;
const CUSS = /\b(shit\w*|damn\w*|hell|ass|asshole\w*|bitch\w*|bastard\w*|piss\w*|crap\w*|fuck\w*|wtf|tf|what the f)\b/i;
const clampT = t => Math.max(0, Math.min(0.1, +t || 0));

// layout: Mabel's layout.json. rules: data/biz/<id>.json
export function plan(L, R) {
  const spots = {}, flat = (o = {}) => { for (const [k, v] of Object.entries(o)) spots[k] = Object.assign([v.at[0], v.at[1], v.face || null], { sit: !!v.sit, lift: v.lift || 0 }); };
  const ups = (R.own || {}).ups || {}; flat(L.customers); flat(L.workers); flat(R.spots); flat(ups.spots);
  const pts = L.points || {}, run = (o, k) => { const a = []; for (let i = 1; o[k + '_' + i]; i++) a.push(k + '_' + i); return a; };
  const seats = Object.entries(L.seats || {}).map(([id, s]) => { const g = Object.entries(R.seat_from || {}).find(([k]) => id.startsWith(k)); return { id, table: id.replace(/(\d)[a-z]$/, '$1'), x: s.at[0], y: s.at[1], face: s.face, plate: s.plate, serve: s.serve, from: g ? [s.at[0], g[1]] : [s.at[0], s.at[1] + 6] }; });
  const floors = Object.entries(L.floors || { main: L.floor }).map(([id, f]) => ({ id, x: f.x, y: f.y, w: f.w, h: f.h }));
  return Object.assign({}, R, { layout: L, spots, ups, machines: ups.spots && ups.spots.waffle ? Object.assign({}, R.machines, { waffle: 'waffle', griddle_2: 'griddle_2' }) : R.machines, seats, floors, blocks: (L.blocks || []).filter(b => !(R.skip_blocks || []).some(s => String(b[4] || '').startsWith(s))).map(b => b.slice(0, 4)).concat(R.blocks || []),
    line: run(spots, 'line'), wait: run(spots, 'wait'), rest: run(spots, 'rest'), passAt: run(pts, 'pass').map(k => pts[k]), ticketAt: run(pts, 'ticket').map(k => pts[k]), points: pts });
}

// ---------------------------------------------------------------- the floors: who can walk where, and the doors, stairs and ladders between them
export class Floors {
  constructor(B) { this.blocks = B.blocks || []; this.links = B.links || []; this.list = B.floors.map(f => new Grid(f, this.blocks)); }
  on(x, y) { let best = this.list[0], bd = 1e9; for (const g of this.list) { const f = g.f, d = Math.max(f.x - x, x - f.x - f.w, 0) + Math.max(f.y - y, y - f.y - f.h, 0); if (d < bd) { bd = d; best = g; } } return best; }
  inBlock(x, y) { return this.blocks.some(b => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3]); }
  // the way from here to there, over as many floors as it takes: [[x, y, link?], ...]. null: no way
  path(x0, y0, x1, y1, standing) {
    const A = this.on(x0, y0), Z = this.on(x1, y1); if (A === Z) return A.path(x0, y0, x1, y1, standing);
    const seen = new Map([[A.f.id, []]]), q = [A.f.id];
    while (q.length && !seen.has(Z.f.id)) { const id = q.shift(); for (const l of this.links) for (const [a, b] of [[l.a, l.b], [l.b, l.a]]) if (a[0] === id && !seen.has(b[0])) { seen.set(b[0], seen.get(id).concat([[a, b, l]])); q.push(b[0]); } }
    const hops = seen.get(Z.f.id); if (!hops) return null;
    let out = [], x = x0, y = y0;
    for (const [a, b, l] of hops) { const p = this.on(a[1], a[2]).path(x, y, a[1], a[2], standing); if (!p) return null; out = out.concat(p, [[b[1], b[2], l]]); x = b[1]; y = b[2]; }
    const p = Z.path(x, y, x1, y1, standing); return p && out.concat(p);
  }
}
class Grid {
  constructor(f, blocks) {
    this.f = f; this.blocks = f.open ? [] : blocks.filter(b => b[0] < f.x + f.w && b[0] + b[2] > f.x && b[1] < f.y + f.h && b[1] + b[3] > f.y); this.nx = Math.max(1, Math.floor(f.w / CELL)); this.ny = Math.max(1, Math.floor(f.h / CELL));
    this.wall = new Uint8Array(this.nx * this.ny);
    for (let c = 0; c < this.wall.length; c++) { const [x, y] = this.xy(c); if (this.blocks.some(b => x > b[0] - 5 && x < b[0] + b[2] + 5 && y > b[1] - 1 && y < b[1] + b[3] + 1)) this.wall[c] = 1; }
  }
  xy(c) { return [this.f.x + (c % this.nx + .5) * CELL, this.f.y + (Math.floor(c / this.nx) + .5) * CELL]; }
  ij(x, y) { return [Math.max(0, Math.min(this.nx - 1, Math.floor((x - this.f.x) / CELL))), Math.max(0, Math.min(this.ny - 1, Math.floor((y - this.f.y) / CELL)))]; }
  crosses(x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) || 1; for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; if (this.blocks.some(b => x > b[0] && x < b[0] + b[2] && y > b[1] && y < b[1] + b[3])) return true; } return false; }
  cell(x, y) {   // the nearest cell you can stand in without going through anything
    const [ci, cj] = this.ij(x, y); if (!this.wall[cj * this.nx + ci]) return cj * this.nx + ci;
    let best = -1, bd = 1e9;
    for (let r = 1; r < 9 && best < 0; r++) for (let j = Math.max(0, cj - r); j <= Math.min(this.ny - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(this.nx - 1, ci + r); i++) {
      const c = j * this.nx + i; if (this.wall[c]) continue; const [px, py] = this.xy(c); if (this.crosses(x, y, px, py)) continue; const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  path(x0, y0, x1, y1, standing = []) {
    if (Math.hypot(x1 - x0, y1 - y0) < 7 && !this.crosses(x0, y0, x1, y1)) return [[x1, y1]];
    const A = this.cell(x0, y0), Z = this.cell(x1, y1); if (A < 0 || Z < 0) return null;
    const nx = this.nx, N = nx * this.ny, cost = new Float32Array(N).fill(1), dist = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), zi = Z % nx, zj = (Z - zi) / nx;
    for (const [px, py] of standing) { const f = this.f; if (py < f.y - 4 || py > f.y + f.h + 4) continue; const [ci, cj] = this.ij(px, py); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 2; i <= ci + 2; i++) if (i >= 0 && j >= 0 && i < nx && j < this.ny) cost[j * nx + i] = 5; }   // people standing still: around them when there's room
    dist[A] = 0; const open = [[0, A]];
    const push = (d, c) => { let i = open.length; open.push([d, c]); while (i) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
    const pop = () => { const r = open[0], l = open.pop(); if (open.length) { open[0] = l; let i = 0; for (;;) { let m = i; for (const k of [2 * i + 1, 2 * i + 2]) if (k < open.length && open[k][0] < open[m][0]) m = k; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return r; };
    while (open.length) {
      const c = pop()[1]; if (done[c]) continue; done[c] = 1; if (c === Z) break; const i = c % nx, j = (c - i) / nx;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= this.ny) continue; const n = b * nx + a;
        if (this.wall[n] || (di && dj && (this.wall[j * nx + a] || this.wall[b * nx + i]))) continue;
        const d = dist[c] + (di && dj ? 1.414 : 1) * cost[n]; if (d < dist[n]) { dist[n] = d; from[n] = c; push(d + Math.hypot(zi - a, zj - b), n); }
      }
    }
    if (from[Z] < 0 && Z !== A) return null;
    const cells = [Z]; while (cells[0] !== A) cells.unshift(from[cells[0]]);
    const pts = cells.map(c => this.xy(c)), out = [];                                // then pull it straight
    const free = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2) || 1; for (let k = 0; k <= n; k++) { const [a, b] = this.ij(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n), c = b * nx + a; if (this.wall[c] || cost[c] > 1) return false; } return !this.crosses(p[0], p[1], q[0], q[1]); };
    for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !free(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
    const last = out.length > 1 ? out[out.length - 2] : [x0, y0]; if (out.length && !this.crosses(last[0], last[1], x1, y1)) out.pop();
    out.push([x1, y1]); if (this.crosses(x0, y0, out[0][0], out[0][1])) out.unshift(this.xy(A)); return out;
  }
}

// ---------------------------------------------------------------- the place
// o: { seed, staff:[{id,name,roles,skill,voice,...}], menu:[dish], busy (1 = a normal hour), broken:[machine], open, next(rnd, sim) => who walks in, lines, talk, closer (at the desk after closing) }
export class Sim {
  constructor(B, o = {}) {
    this.B = B; this.o = o; this.r = dice(o.seed || 1); this.t = 0; this.floors = new Floors(B);
    this.broken = new Set(o.broken || []); this.busy = o.busy == null ? 1 : o.busy; this.lines = o.lines || {}; this.open = o.open !== false;
    this.staff = []; this.cust = []; this.queue = []; this.orders = []; this.pass = B.passAt.map(() => null); this.cooking = {}; this.fx = []; this.drops = []; this.hold = new Map(); this.lock = new Map();
    this.n = 0; this.count = { came: 0, by: 0, turned: 0, ordered: 0, served: 0, walked: 0, wrong: 0, burned: 0, poured: 0, stocked: 0, breaks: 0, spare: 0, longest: 0 }; this.log = []; this.done = []; this.said = {}; this.heard = []; this.quietT = 3; this.momT = 5; this.spawnT = 1; this.byT = 4; this.recent = [];
    B.seats.forEach(s => { s.by = s.dirty = s.job = null; });
    this.stock = {}; for (const d of Object.keys(B.goods || {})) this.stock[d] = B.stock ? (B.goods[d].needs ? B.stock.full : Math.round(this.rnd(B.stock.low + 1, B.stock.full))) : 1e9;
    this.menuAll = o.menu || Object.keys(B.goods || {}).filter(d => !B.goods[d].needs); this.setUps(o.ups); this.juke = 0;
    if (this.open) (o.staff || []).slice(0, B.rest.length).forEach((w, i) => this.addWorker(w, i, true)); else this.close(true);
  }
  // ---- small helpers
  rnd(a = 1, b) { return b == null ? this.r() * a : a + this.r() * (b - a); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  works(m) { return !this.broken.has(m); }
  // what's been bought for the place (ups.js forView): has = which ones, extras = what comes from the counter and not the kitchen, board = the eight, once you pick them
  setUps(u) {
    const was = this.ups ? [...this.ups].join() : ''; this.ups = new Set((u && u.has) || []);
    // some things move over to make room for it, and it takes up floor
    if ([...this.ups].join() !== was) { const M = (this.B.ups || {}).moves || {}, L = Object.keys(M).filter(k => this.ups.has(k)); this.moved = {}; for (const k of L) for (const [s, p] of Object.entries(M[k].spots || {})) { const o = this.B.spots[s]; if (o) this.moved[s] = Object.assign([p[0], p[1], o[2]], { sit: o.sit, lift: o.lift }); } const bl = L.flatMap(k => (M[k].block ? [M[k].block] : []).concat(M[k].blocks || [])), gone = new Set(L.flatMap(k => M[k].gone || []).map(String)); this.floors = new Floors(bl.length || gone.size ? Object.assign({}, this.B, { blocks: this.B.blocks.filter(b => !gone.has(String(b))).concat(bl) }) : this.B); }
    this.extras = (u && u.extras) || []; this.board = (u && u.board) || null; }
  canMake(d) { const g = (this.B.goods || {})[d]; return !!g && (!g.on || g.on.some(m => this.works(m))); }
  get menu() { const m = this.menuAll.filter(d => this.canMake(d)), left = m.filter(d => this.stock[d] > this.orders.filter(o => o.dish === d && (o.state === 'taken' || o.state === 'ticket')).length); return left.length ? left : m; }
  at(name) { const m = /^(serve|from):(.+)$/.exec(name); return m ? this.seat(m[2])[m[1]] : (this.moved && this.moved[name]) || this.B.spots[name]; }
  seat(id) { return this.B.seats.find(s => s.id === id); }
  standing(not) { return [...this.staff, ...this.cust].filter(p => p !== not && p.st === 'stand' && !p.seat2).map(p => [p.x, p.y]); }
  mk(p, x, y) { return Object.assign({ dir: 'down', st: 'stand', t: this.rnd(3), speed: 34, path: null, spot: null, carry: null, act: null, bubble: null }, p, { x, y, key: ++this.n }); }
  end() { return this.at(this.pick(this.B.ends)); }
  addWorker(w, i, inPlace) {
    const rest = this.B.rest[i], [x, y] = inPlace ? this.at(rest) : this.at(this.B.ends[0]);
    const p = this.mk(Object.assign({ skill: .6, roles: ['*'] }, w, { worker: true, rest, speed: 44 }), x - (inPlace ? 0 : i * 15), y); this.staff.push(p);
    if (inPlace) this.take(p, rest); else this.go(p, rest); return p;
  }
  // a shift change: whoever isn't on the new list finishes what they're doing and goes home, and the new ones come in by the door
  setStaff(list) {
    this.o.staff = list || []; const on = new Map(this.o.staff.map(w => [w.id, w])); this.coming = this.o.staff.filter(w => !this.staff.some(p => p.id === w.id && !p.leaving));
    for (const p of this.staff) { const w = on.get(p.id); p.off = !w; if (w) Object.assign(p, { roles: w.roles, skill: w.skill }); }
  }
  shiftChange() {
    if (!this.coming || !this.coming.length || !this.open) return;
    const w = this.coming[0], used = this.staff.filter(p => !p.leaving).map(p => p.rest), i = this.B.rest.findIndex(r => !used.includes(r)); if (i < 0 || this.known(w.id)) return;     // no room behind the counter yet, or they're still finishing their own breakfast
    this.coming.shift(); this.addWorker(w, i, false);
  }
  take(p, spot) { const h = this.hold.get(spot); if (h && h !== p) return false; if (p.spot && p.spot !== spot) this.hold.delete(p.spot); this.hold.set(spot, p); p.spot = spot; return true; }
  drop(p) { if (p.spot && this.hold.get(p.spot) === p) this.hold.delete(p.spot); p.spot = null; }
  isFree(spot, p) { const h = this.hold.get(spot); return !h || h === p; }
  walk(p, x, y, then) {
    const w = this.floors.path(p.x, p.y, x, y, this.standing(p)); if (!w) { this.lost = (this.lost || 0) + 1; this.note('no way for ' + p.name + ' from ' + [p.x, p.y, x, y].map(Math.round)); return false; }
    p.path = w; p.st = 'walk'; p.then = then || null; return true;
  }
  go(p, spot, then) { if (!this.take(p, spot)) return false; const [x, y] = this.at(spot); return this.walk(p, x, y, () => { const f = this.at(spot)[2]; if (f) p.dir = f; if (then) then(); }); }
  say(p, key, o = {}) {
    if (this.o.talk === false || !p || p.hush || p.bubble || (this.quietT > 0 && !o.now)) return false;
    let L = this.lines[key]; if (!L || !L.length) return false;
    const fam = this.cust.some(c => c.polite), shy = fam && this.B.shy; if (this.o.clean || fam) { L = L.filter(x => !CUSS.test(x) && !(shy && shy.test(x))); if (!L.length) return false; }      // not in front of the family, or with Modesty on. (B.shy: jokes a place keeps for when they aren't there)
    const used = this.said[key] = (this.said[key] || []); let c = L.filter(x => !used.includes(x)); if (!c.length) { used.length = 0; c = L; }
    const text = this.pick(c); used.push(text); p.bubble = { text, t: 1.7 + text.length * .05 }; this.quietT = 4 + this.rnd(5); return true;
  }
  puff(kind, x, y, secs = 1) { this.fx.push({ kind, x, y, t: 0, secs }); }
  hear(name, x, y) { this.heard.push([name, x, y]); if (this.heard.length > 20) this.heard.shift(); }       // a sound somebody made, and where. The screen plays it if you can see it
  note(text) { this.log.push([Math.round(this.t * 10) / 10, text]); if (this.log.length > 400) this.log.shift(); }

  // ---- time
  run(secs) { for (let t = 0; t < secs; t += STEP) this.step(STEP); return this; }
  step(dt) {
    dt = clampT(dt); if (!dt) return; this.t += dt; this.quietT = Math.max(0, this.quietT - dt);
    this.arrivals(dt); this.shiftChange();
    for (const p of [...this.staff, ...this.cust]) this.move(p, dt);
    for (const c of [...this.cust]) if (!c.gone) this.customer(c, dt);
    for (const w of [...this.staff]) this.worker(w, dt);
    for (const f of this.fx) f.t += dt; this.fx = this.fx.filter(f => f.t < f.secs);
    this.moments(dt); if (this.juke > 0 && (this.juke -= dt) <= 0 && this.chat) this.chat.tell('song_over'); if (this.chat) this.chat.step(dt);      // (chat: what they say about what you've bought, uptalk.js)
    if (this.orders.length > 60) this.orders = this.orders.filter(o => !o.cust.gone || !['served', 'walked'].includes(o.state));
    if (!this.open && !this.shut && !this.cust.some(c => !c.by) && this.staff.every(w => w.desk && w.st === 'stand')) this.shut = true;
  }
  move(p, dt) {
    p.t += dt; if (p.bubble && (p.bubble.t -= dt) <= 0) p.bubble = null; if (p.act && (p.act.t -= dt) <= 0) p.act = null; if (p.emote && (p.emote.t -= dt) <= 0) p.emote = null;
    if (p.st === 'hop') { p.hopT = Math.min(1, p.hopT + dt / .3); const e = p.hopT, [a, b, c, d] = p.hop; p.x = a + (c - a) * e; p.y = b + (d - b) * e; if (e >= 1) this.landed(p); return; }
    if (p.st !== 'walk' || !p.path) return;
    let left = p.speed * dt;
    while (left > 0 && p.path.length) {
      const [x, y, link] = p.path[0], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
      if (link) {                                             // a doorway, stairs or a ladder: one at a time on a ladder
        if (link.one) { const h = this.lock.get(link); if (h && h !== p) { p.held = true; return; } this.lock.set(link, p); }
        p.on = link.kind; left *= link.slow && !p.slowed ? link.slow : 1; p.slowed = true;
      }
      p.held = false;
      if (d > .01) { const h = Math.abs(dx) > Math.abs(dy) * .8; p.dir = link && link.one ? 'up' : h ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
      if (d <= left) { p.x = x; p.y = y; left -= d; p.path.shift(); if (link) { if (link.kind === 'door' && !p.worker && this.floors.on(link.a[1], link.a[2]) !== this.floors.on(link.b[1], link.b[2])) this.hear(this.floors.on(x, y) === this.floors.list[0] ? 'shop_bell' : 'door', x, y); p.on = null; p.slowed = false; if (link.one) this.lock.delete(link); } } else { p.x += dx / d * left; p.y += dy / d * left; left = 0; }
    }
    p.slowed = false; if (!p.path.length) { p.path = null; this.landed(p); }
  }
  landed(p) { p.st = 'stand'; const f = p.then; p.then = null; if (f) f(); }
  hopTo(p, x, y, then) { p.st = 'hop'; p.hopT = 0; p.hop = [p.x, p.y, x, y]; p.then = then || null; p.path = null; }

  // ---------------------------------------------------------------- customers
  arrivals(dt) {
    if ((this.byT -= dt) <= 0) { this.byT = this.rnd(10, 22) / Math.max(.4, this.open ? Math.min(1.6, this.busy) : .4); this.stroll(); }
    if (!this.open || this.busy <= 0 || !this.staff.length) return;
    if ((this.spawnT -= dt) > 0) return;
    this.spawnT = this.B.every / this.busy * this.rnd(.6, 1.4);
    if (this.pal) { const q = this.pal; this.pal = null; this.arrive(q); } else this.arrive();
    if (this.pal && this.r() < .8) this.spawnT = 1.1;
  }
  known(id) { return this.cust.some(c => c.id === id) || this.staff.some(w => w.id === id); }
  person(who, atEnd) { if (who.polite) for (const p of [...this.staff, ...this.cust]) if (p.bubble && (CUSS.test(p.bubble.text) || this.B.shy && this.B.shy.test(p.bubble.text))) p.bubble = null;      // the family's coming: whoever's swearing stops
    const [x, y] = atEnd; const c = this.mk(Object.assign({ patience: this.rnd(.85, 1.25) }, who, { step: -1, wait: 0 }), x, y); c.speed = this.rnd(30, 38); this.cust.push(c); return c; }
  // somebody going past outside, who isn't coming in
  stroll() { const w = this.o.next && this.o.next(this.r, this, true); if (!w || this.known(w.id)) return; const e = this.B.ends, i = this.r() < .5 ? 0 : 1, c = this.person(Object.assign({}, w, { bring: null, pal: null }), this.at(e[i])); c.by = c.out = true; this.count.by++; const [x, y] = this.at(e[1 - i]); this.walk(c, x, y, () => this.away(c)); }
  away(c) { c.gone = true; this.drop(c); this.cust = this.cust.filter(q => q !== c); }
  arrive(who) {
    who = who || (this.o.next && this.o.next(this.r, this)) || null; if (!who || this.known(who.id)) return null;
    // somebody who brings a child: only when there's a whole booth for them and the line isn't out the door. Somebody wide: only when their own seat is free. Otherwise they don't come in
    let mine = null;
    if (who.bring) { if (this.known(who.bring.id) || this.queue.length >= (this.B.line_inside || 7)) return null; const T = {}; for (const s of this.B.seats) (T[s.table] = T[s.table] || []).push(s); const free = Object.values(T).filter(t => t.length > 1 && t.every(s => !s.by && !s.dirty)); if (!free.length) return null; mine = this.pick(free); }
    else if (who.seat) { const f = this.B.seats.filter(s => !s.by && !s.dirty); if (f.length) mine = [this.pick(f)]; }      // seat: goes straight to a free seat if there is one, else the line like anybody (Hal, retired)
    else if (who.wide && this.B.wide_seats) { mine = this.B.seats.filter(s => this.B.wide_seats.includes(s.id) && !s.by && !s.dirty); if (!mine.length) return null; }
    if (who.pal && !this.known(who.pal.id)) this.pal = Object.assign({ with: who.id }, who.pal);
    this.count.came++;
    if (mine) {
      const c = this.person(who, this.end()); c.kids = []; mine[0].by = c; c.seatId = mine[0].id; c.stay = !!who.wide;
      if (who.bring) { const k = this.person(who.bring, [c.x + (c.x < 100 ? -13 : 13), c.y]); k.speed = c.speed; k.hush = k.stay = true; k.kidOf = c; mine[1].by = k; k.seatId = mine[1].id; k.lookT = this.rnd(3, 7); c.kids.push(k); this.sitAt(k, mine[1]); }
      if (who.wide) c.steps = this.B.seat_steps; this.next(c); return c;
    }
    if (this.queue.length >= this.B.line.length) {            // no room even outside: they look and keep walking
      this.count.turned++; if (!this.isFree(this.B.look)) return null;
      const c = this.person(who, this.end()); c.turned = true; if (!this.go(c, this.B.look, () => { c.lookT = 1.6; c.dir = 'up'; c.emote = { k: 'dots', t: 1.6 }; this.say(c, c.town ? 'line_full' : ''); })) this.away(c); return c;
    }
    const c = this.person(who, this.end()); this.next(c); return c;
  }
  next(c) { c.step++; c.do = (c.steps || this.B.steps)[c.step] || { do: 'leave' }; if (c.do.do === 'leave' && this.ups.has('juke') && this.wantsJuke(c)) { c.juked = true; c.step--; c.do = { do: 'juke' }; } c.stT = 0; c.wait = 0; c.ready = false; const f = START[c.do.do]; if (f) f(this, c, c.do); }
  // on the way out, a quarter in the jukebox (not the ones who came with somebody, or in a hurry)
  wantsJuke(c) { return !c.juked && !c.mad && !c.wide && !c.kidOf && !(c.kids || []).length && this.juke <= 0 && c.y < 100 && this.B.spots.juke && this.isFree('juke') && this.r() < .3; }
  // a child with a grown-up: sits, eats, looks around, and leaves when they leave
  kid(c, dt) {
    if (c.goNow) { if (c.st !== 'hop') { const e = c.goNow; c.goNow = null; c.do = { do: 'leave' }; const s = c.seat2; if (c.plate && s) { s.dirty = { dish: c.plate.dish, t: this.t }; s.job = null; } this.exit(c, e); } return; }
    if (!c.seat2) return;
    if (c.plate && !c.ate) { if (!c.eating) { c.eating = true; c.useT = this.rnd(10, 17); c.looking = false; } else if ((c.useT -= dt) <= 0) { c.eating = false; c.ate = true; } return; }
    if ((c.lookT -= dt) <= 0) { c.looking = !c.looking; c.lookT = c.looking ? this.rnd(1.2, 2.6) : this.rnd(4, 9); }
  }
  customer(c, dt) {
    if (c.by || c.out) return; if (c.kidOf) return this.kid(c, dt);
    if (c.turned) { if (c.lookT != null && (c.lookT -= dt) <= 0) this.exit(c); return; }
    c.stT += dt; const f = DOING[c.do.do]; if (f) f(this, c, c.do, dt);
  }
  // waiting wears people down; at the end of it they go
  tire(c, dt, st) {
    if (this.you) return false; c.wait += dt; this.count.longest = Math.max(this.count.longest, c.wait); const f = c.wait / ((st.patience || 60) * (c.patience || 1));
    if (f > .5 && !c.sighed) { c.sighed = true; c.emote = { k: 'dots', t: 2.5 }; if (c.town) this.say(c, 'wait'); }
    if (f > .8 && !c.huffed) { c.huffed = true; c.emote = { k: 'mad', t: 3 }; }
    if (f < 1) return false; this.walkOut(c); return true;
  }
  walkOut(c) { this.count.walked++; c.mad = true; c.emote = { k: 'mad', t: 4 }; this.note(c.name + ' walked out'); if (c.town) this.say(c, 'walk_out'); if (c.order) c.order.state = 'walked'; this.exit(c); }
  exit(c, end) {
    if (c.out) return; end = end || this.pick(this.B.ends); for (const k of c.kids || []) k.goNow = end; if (c.order && c.order.state !== 'served') c.order.state = 'walked'; c.out = true; c.do = { do: 'out' }; c.eating = false; const i = this.queue.indexOf(c); if (i >= 0) this.queue.splice(i, 1);
    const [x, y] = this.at(end), s = c.seatId && this.seat(c.seatId), off = () => { this.drop(c); if (!this.walk(c, x, y, () => this.away(c))) this.away(c); };
    c.seatId = null;
    if (c.seat2) this.hopTo(c, s.from[0], s.from[1], () => { c.seat2 = null; s.by = null; off(); }); else { if (s) s.by = null; off(); }
  }
  freeSeats() { return this.B.seats.filter(s => !s.by && !s.dirty); }
  sitAt(c, s, then) { this.drop(c); this.walk(c, s.from[0], s.from[1], () => this.hopTo(c, s.x, s.y, () => { c.seat2 = s; c.dir = s.face || 'down'; if (then) then(); })); }
  given(c, plate) { c.plate = plate; this.hear('set_down', c.x, c.y); c.order.state = 'served'; this.count.served++; if (!plate || plate.dish !== c.wants) this.count.wrong++; this.done.push({ n: c.order.n, wanted: c.wants, ticket: c.order.dish, got: plate && plate.dish }); }

  // ---------------------------------------------------------------- workers
  jobFor(w) {
    if (w.you) return this.you ? this.you.next() : null; let best = null, bs = -1e9;      // the player, helping out (help.js): only what they tapped
    for (const j of this.B.jobs) {
      const all = w.roles.includes('*'), r = all ? 0 : w.roles.findIndex(q => j.roles.includes(q)); if (r < 0) continue;
      const x = FIND[j.when] && FIND[j.when](this, w, j); if (!x || (this.you && this.you.leaves(j, x))) continue;
      const s = (j.first || 0) + (x.age || 0) * (j.grow == null ? 1 : j.grow) - r * 8; if (s > bs) { bs = s; best = Object.assign({ job: j, i: 0, ph: 'go', t: 0 }, x); }
    }
    return best;
  }
  worker(w, dt) {
    if (w.st !== 'stand' || w.desk || (w.act && w.act.hold)) return;
    if (!w.task) {
      if (w.off) return this.goHome(w, true);
      const k = this.jobFor(w);
      if (k) { w.task = k; w.idle = 0; if (BEGIN[k.job.when]) BEGIN[k.job.when](this, w, k); }
      else if (!this.open && !this.cust.some(c => !c.by && !c.out && !c.vend)) return this.goHome(w);
      else { if (w.you && this.you && (w.idle = (w.idle || 0) + dt) < 1) return; if (w.spot !== w.rest) this.go(w, w.rest); else { w.idle = (w.idle || 0) + dt; w.dir = 'down'; } return; }
    }
    const k = w.task, s = k.job.steps[k.i];
    if (!s) { this.finish(w); return; }
    if (k.cust && (k.cust.gone || k.cust.out) && !k.order) return this.quit(w);
    if (k.ph === 'go') {
      let spot = s.at; if (spot === '$machine') spot = this.freeMachine(w, k); else if (spot === '$serve') spot = 'serve:' + this.B.seats.find(q => q.serve[0] === k.seat.serve[0] && q.serve[1] === k.seat.serve[1]).id;   // both sides of a booth are reached from one place
       else if (spot === '$extra') spot = this.B.ups.serve[k.extra].spot; else if (spot === '$shelf') spot = this.B.goods[k.dish].shelf || 'stock_1'; else if (this.spotFor) spot = this.spotFor(spot, w, k);
      if (w.spot === spot && Math.hypot(w.x - this.at(spot)[0], w.y - this.at(spot)[1]) < 1) return this.begin(w, k, s);
      if (this.isFree(spot, w) && this.go(w, spot, () => this.begin(w, k, s))) { k.stuckT = 0; return; }
      k.stuckT = (k.stuckT || 0) + dt; if (k.stuckT > 1.2 && w.spot !== w.rest) { k.stuckT = -1.5; this.go(w, w.rest); }   // somebody's in the way: step back to your own place, so nobody waits on each other forever
      return;
    }
    if ((k.t -= dt) > 0) return;
    if (s.fx) { const r = FX[s.fx](this, w, k, s); if (r === 'again') { k.t = .3; return; } if (r === 'over') return; if (r === 'quit') return this.quit(w); }
    if ('carry' in s) w.carry = s.carry; w.doing = null; k.i++; k.ph = 'go'; k.stuckT = 0; if (!k.job.steps[k.i]) this.finish(w);
  }
  finish(w) { w.task = null; w.carry = null; w.doing = null; }
  begin(w, k, s) { k.ph = 'do'; const base = s.secs === '$make' ? this.B.goods[k.order.dish].secs * (this.ups.has('basket') && (this.B.goods[k.order.dish].on || [])[0] === 'fryer' ? .7 : 1) : k.extra && s.do === 'pour' ? this.B.ups.serve[k.extra].secs : (s.secs || .4); k.t = k.t0 = base * (s.rest ? this.rnd(.8, 1.3) : 1.45 - .75 * (w.skill || 0)); w.doing = s.do || null; w.t = 0; if (s.sound) this.hear(s.sound, w.x, w.y); if (k.extra && s.do === 'pour') { if (k.extra === 'shake') this.hear('mixer', w.x, w.y); else if (k.extra === 'pie') this.hear('glass_door', w.x, w.y); } if (s.fx0) FX[s.fx0](this, w, k, s); }
  // the long griddle has room for a second cook at the other end
  machines(d) { const on = this.B.goods[d].on || []; return (this.ups.has('long') ? on.flatMap(m => m === 'griddle' ? [m, 'griddle_2'] : [m]) : on).filter(m => this.works(m === 'griddle_2' ? 'griddle' : m)).map(m => this.B.machines[m]); }
  freeMachine(w, k) { const all = this.machines(k.order.dish); return all.find(s => this.isFree(s, w)) || all[0] || 'plating'; }
  quit(w) { const k = w.task || {}; if (k.order && k.order.by === w) k.order.by = null; if (k.seat && k.seat.job === w) k.seat.job = null; if (k.extra && k.cust && k.cust.treat === w) k.cust.treat = null; if (k.cust) { const cup = k.job.when === 'cup'; if (!cup && k.cust.serving === w) k.cust.serving = null; if (cup && k.cust.pouring === w) k.cust.pouring = null; } if (w.spot) delete this.cooking[w.spot]; this.finish(w); }
  // after closing: home, except the one who does the bills upstairs
  goHome(w, off) {
    this.finish(w); if (!off && w.id === this.B.closer && this.o.desk !== false) { this.go(w, 'office_1', () => { w.desk = true; w.doing = 'bills'; }); return; }
    const [x, y] = this.end(); this.drop(w); w.leaving = true; w.st = 'walk'; if (!this.walk(w, x, y, () => { this.staff = this.staff.filter(q => q !== w); })) this.staff = this.staff.filter(q => q !== w);
  }
  close(now) {
    this.open = false; if (!now) { for (const c of [...this.queue]) if (!c.serving && !c.order) this.exit(c); return; }
    this.shut = true; const w = (this.o.staff || []).find(q => q.id === this.B.closer); this.staff = []; if (w && this.o.desk !== false) { const p = this.addWorker(w, 0, true); this.go(p, 'office_1'); const [x, y] = this.at('office_1'); Object.assign(p, { x, y, st: 'stand', path: null, then: null, desk: true, doing: 'bills', dir: this.at('office_1')[2] || 'right' }); }
  }
  setOpen(on) { if (on === this.open) return; this.coming = null; if (!on) return this.close(); this.open = true; this.shut = false; const up = this.staff; this.staff = []; up.forEach(w => { if (w.task) this.quit(w); this.drop(w); }); this.fetching = null; this.lock.clear(); this.cooking = {}; (this.o.staff || []).slice(0, this.B.rest.length).forEach((w, i) => this.addWorker(w, i, false)); }

  // ---------------------------------------------------------------- the small stuff, now and then
  moments(dt) {
    if ((this.momT -= dt) > 0) return; this.momT = this.rnd(7, 14);
    const all = (this.B.moments || []).map(m => [m, this.whoFor(m)]).filter(x => x[1]); if (!all.length) return;
    const fresh = all.filter(x => !this.recent.includes(x[0].id)); if (!fresh.length) return; const [m, p] = this.pick(fresh); this.recent.push(m.id); if (this.recent.length > 5) this.recent.shift();
    if (m.act) { p.act = { do: m.act, t: m.secs || 1.4, hold: !!m.hold }; p.t = 0; } if (m.emote) p.emote = { k: m.emote, t: 2.2 };
    if (m.drop) { this.hear('cutlery', p.x, p.y); this.drops.push({ k: m.drop, x: p.seat2 ? p.seat2.x + (p.seat2.face === 'left' ? -5 : 5) : p.x + 8, y: p.seat2 ? p.seat2.from[1] - 1 : p.y }); if (this.drops.length > 3) this.drops.shift(); }
    if (m.say) this.say(p, m.say, { now: true }); this.note('moment ' + m.id);
  }
  whoFor(m) {
    const W = this.staff.filter(w => !w.leaving && !w.you && !w.bubble && !w.act), C = this.cust.filter(c => !c.out && !c.kidOf && !c.bubble && !c.turned && !c.act);
    if (m.owned && !this.o.owned) return null;      // (Kip) owned: only once it's yours (Lonnie and Mags on Hal retiring)
    if (!!m.shut !== !!this.shut || (m.need === 'broken' && !this.broken.size) || (m.need === 'juke' && !(this.juke > 0)) || (m.need === 'busy' && this.queue.length < 4) || (m.need === 'slow' && this.cust.length > 2)) return null;
    let L = m.who === 'worker' ? W : m.who === 'eating' ? C.filter(c => c.eating) : m.who === 'line' ? C.filter(c => this.queue.indexOf(c) > 0 && c.st === 'stand') : m.who === 'waiting' ? C.filter(c => c.seat2 && c.order && !c.plate) : m.who === 'by' ? this.cust.filter(c => c.by && !c.bubble && c.x > 30 && c.x < 350) : m.cust ? C.filter(c => c.id === m.who && !c.kidOf) : W.filter(w => w.id === m.who).concat(m.crew ? [] : C.filter(c => c.id === m.who && c.st === 'stand'));      // crew: only while they work there; cust: only as a customer, sitting or standing (Hal, retired)
    if (m.idle) L = L.filter(w => !w.task && w.st === 'stand' && w.spot === w.rest); if (m.doing) L = L.filter(w => w.doing === m.doing);
    if (m.say && !m.shy) L = L.filter(p => !p.hush); if (m.town) L = L.filter(p => p.town);
    return L.length ? this.pick(L) : null;
  }
  fixed(m) { this.broken.delete(m); }
}

// ---------------------------------------------------------------- what a customer can do. A business lists these in "steps"
const bye = (S, c) => { if (c.mad) return; if (S.r() < .35) c.emote = { k: 'heart', t: 2 }; if (c.town && S.r() < .4) S.say(c, 'bye'); };
const START = {
  line(S, c) { S.queue.push(c); },
  sit(S, c) { c.togo = !c.seatId && !c.sits && (!!c.togo || S.r() < (S.B.togo || 0)); },      // sits: always eats in (Hal, retired)
  use(S, c, st) { c.eating = true; if (S.r() < .5) S.hear('cutlery', c.x, c.y); c.useT = S.rnd(st.secs[0], st.secs[1]); c.t = 0; },
  browse(S, c, st) { c.left = Math.round(S.rnd(st.stops[0], st.stops[1])); c.lookT = 0; },
  // over to the jukebox: a quarter, a look through the songs, and it plays for a while
  juke(S, c) {
    const s = c.seat2, [x, y] = S.at('juke'), go = () => { if (!S.go(c, 'juke', () => { c.dir = 'up'; c.lookT = S.t + S.rnd(2, 3.5); c.coinT = S.t + 1.4; S.hear('coin_drop', x, y); S.puff('coin', x, y - 20, .8); })) S.next(c); };
    if (!s) return go(); if (c.plate) { s.dirty = { dish: c.plate.dish, cup: c.coffeeOn, x: c.extraOn, t: S.t }; s.job = null; c.plate = null; } c.eating = false; S.hopTo(c, s.from[0], s.from[1], () => { c.seat2 = null; c.seatId = null; s.by = null; go(); });
  },
  leave(S, c) { const s = c.seat2; if (c.plate && s && !c.togo) { s.dirty = { dish: c.plate.dish, cup: c.coffeeOn, x: c.extraOn, t: S.t }; s.job = null; } bye(S, c); S.exit(c); }
};
const DOING = {
  // the line: stand in your place, move up when it moves, order when you're first
  line(S, c, st, dt) {
    const i = S.queue.indexOf(c), spot = S.B.line[i]; if (!spot || c.st === 'hop') return;
    if (c.spot !== spot) { if (S.isFree(spot, c)) { c.ready = false; S.go(c, spot); } } else if (c.st === 'stand') c.ready = i === 0;
    if (!c.serving) S.tire(c, dt, st);
  },
  // a seat if there's one, or a place to stand and wait. None of either: stay where you are, and the line waits behind you
  sit(S, c) {
    if (c.st !== 'stand') return; if (c.placed) return S.next(c);
    const leaveLine = () => { const i = S.queue.indexOf(c); if (i >= 0) S.queue.splice(i, 1); };
    if (c.seatId) { c.placed = true; leaveLine(); S.sitAt(c, S.seat(c.seatId)); return; }        // theirs was kept for them
    if (!c.togo) {
      const F = S.freeSeats(), pal = c.with && S.cust.find(q => q.id === c.with), ps = pal && pal.seatId && S.seat(pal.seatId), s = (ps && F.find(q => q.table === ps.table)) || (F.length && S.pick(F));
      if (s) { s.by = c; c.seatId = s.id; c.placed = true; leaveLine(); S.sitAt(c, s); return; }
    }
    const w = S.B.wait.find(x => S.isFree(x)); if (w) { c.togo = c.placed = true; leaveLine(); S.go(c, w); }
  },
  // at their seat, waiting for somebody to come and ask
  ask(S, c, st, dt) { if (!c.serving) S.tire(c, dt, st); },
  // waiting to be called
  wait(S, c, st, dt) {
    const o = c.order; if (c.plate) return S.next(c); if (o.state !== 'called') { if (!(c.kids || []).some(k => k.order && ['called', 'served'].includes(k.order.state))) S.tire(c, dt, st); return; }
    if (o.mode === 'serve' && (o.by || c.stay || S.t - o.calledT < 14)) return; o.mode = 'pickup'; if (c.st === 'stand' && S.isFree('pickup')) { c.fetch = true; S.next(c); }
  },
  collect(S, c) {
    if (c.plate && !c.fetch) return S.next(c);
    if (c.stage == null) { if (!S.take(c, 'pickup')) return; c.stage = 'go'; const [x, y] = S.at('pickup'), go = () => S.walk(c, x, y, () => { c.dir = 'up'; c.stage = 'grab'; c.stT = 0; }); if (c.seat2) { const f = c.seat2.from; S.hopTo(c, f[0], f[1], () => { c.seat2 = null; go(); }); } else go(); return; }
    if (c.stage !== 'grab' || c.stT < .7) return;
    const i = S.pass.findIndex(p => p && p.n === c.order.n); if (i < 0) return; const pl = S.pass[i]; S.pass[i] = null; S.given(c, pl); c.carry = c.togo ? 'bag' : 'plate:' + pl.dish; c.stage = 'back';
    if (c.togo) { bye(S, c); S.exit(c); } else S.sitAt(c, S.seat(c.seatId), () => { c.carry = null; c.fetch = false; });
  },
  use(S, c, st, dt) { if ((c.useT -= dt) > 0) return; if ((c.kids || []).some(k => !k.ate && !k.out)) { c.eating = false; c.ate = true; return; } S.next(c); },
  juke(S, c) { if (S.chat && c.coinT != null && S.t >= c.coinT) { c.coinT = null; S.chat.tell('quarter', c); } if (c.lookT == null || c.st !== 'stand' || c.spot !== 'juke' || S.t < c.lookT) return; S.juke = S.rnd(25, 45); S.count.songs = (S.count.songs || 0) + 1; S.next(c); },
  // shops: walk to a few shelves and look, then on to the next step
  browse(S, c, st) {
    if (c.st !== 'stand' || S.t < (c.lookT || 0)) return;
    if (c.left <= 0) { c.wants = c.wants || S.pick(S.menu); return S.next(c); }
    const f = st.spots.filter(x => S.isFree(x)); if (!f.length) { c.left--; c.lookT = S.t + 1; if (c.left <= 0) c.wants = c.wants || S.pick(S.menu); return; }
    const secs = S.rnd(2, 5); c.left--; c.lookT = 1e9; S.go(c, S.pick(f), () => { c.lookT = S.t + secs; c.wants = S.pick(S.menu); });
  }
};

// ---------------------------------------------------------------- what needs doing. A business's jobs name one of these in "when"
const FIND = {
  line_front(S) { const c = S.queue[0]; if (S.B.tickets && S.orders.filter(o => o.state === 'ticket').length >= S.B.tickets * S.staff.filter(w => w.roles.includes('cook') || w.roles.includes('*')).length) return null;   // the kitchen's buried: no more orders till it catches up
    return c && c.do.do === 'line' && c.ready && !c.serving ? { cust: c, age: c.wait } : null; },
  // somebody sitting down who hasn't been asked yet
  seat_order(S) { if (S.B.tickets && S.orders.filter(o => o.state === 'ticket').length >= S.B.tickets * S.staff.filter(w => w.roles.includes('cook') || w.roles.includes('*')).length) return null; const c = S.cust.find(q => q.do && q.do.do === 'ask' && q.seat2 && !q.serving && !q.out); return c ? { cust: c, seat: c.seat2, age: c.wait } : null; },
  ticket(S, w) { const T = S.orders.filter(q => q.state === 'ticket' && !q.by); if (!T.length) return null; const o = T.find(q => S.machines(q.dish).some(m => S.isFree(m, w))) || T[0]; return { order: o, cust: o.cust, age: S.t - o.t + (w.roles.includes('*') ? 60 : 0) }; },   // on your own: make the one you've got before you take another
  called(S, w) { const o = S.orders.find(q => q.state === 'called' && q.mode === 'serve' && !q.by && q.cust.seat2 && !q.cust.out); return o ? { order: o, cust: o.cust, seat: o.cust.seat2, age: S.t - o.calledT + (w.roles.includes('*') && o.cust.stay ? 75 : 0) } : null; },
  cup(S) { if (!S.works('coffee')) return null; const c = S.cust.find(q => q.coffee && !q.coffeeOn && !q.pouring && q.seat2 && !q.out && q.order); return c ? { cust: c, seat: c.seat2, age: S.t - c.order.t } : null; },
  // a slice, a shake or a bowl of soup, straight from the counter
  extra(S) { if (!S.extras.length) return null; const c = S.cust.find(q => q.extra && !q.extraOn && !q.treat && q.seat2 && !q.out && q.order); return c ? { cust: c, seat: c.seat2, extra: c.extra, age: S.t - c.order.t } : null; },
  dirty(S) { const s = S.B.seats.find(q => q.dirty && !q.job && !q.by); return s ? { seat: s, age: (S.t - s.dirty.t) + (S.freeSeats().length < 2 ? 25 : 0) } : null; },
  // something's nearly gone: up to the stock room
  low(S) { if (!S.open || !S.B.stock) return null; const d = S.menuAll.find(q => S.canMake(q) && S.stock[q] <= S.B.stock.low && S.fetching !== q); return d && !S.fetching ? { dish: d, age: S.stock[d] <= 0 ? 60 : 0 } : null; },
  // nothing on: five minutes upstairs, if somebody else is here to mind the place
  quiet(S, w, j) { return S.open && S.staff.length > 1 && !S.queue.length && !S.orders.some(o => ['taken', 'ticket', 'making'].includes(o.state)) && (w.idle || 0) > (j.after || 14) && S.t - (w.broke || -1e9) > 90 && S.isFree('break_1') && !S.staff.some(q => q !== w && q.task && q.task.job.when === 'quiet') ? { age: 0 } : null; }
};
const BEGIN = { line_front(S, w, k) { k.cust.serving = w; }, seat_order(S, w, k) { k.cust.serving = w; }, ticket(S, w, k) { k.order.by = w; }, called(S, w, k) { k.order.by = w; }, cup(S, w, k) { k.cust.pouring = w; }, extra(S, w, k) { k.cust.treat = w; }, dirty(S, w, k) { k.seat.job = w; }, low(S, w, k) { S.fetching = k.dish; }, quiet(S, w) { w.broke = S.t; S.count.breaks++; } };

// ---------------------------------------------------------------- what a step does when it's finished ("fx" in the file; "fx0" when it starts)
const V = w => w.voice || 'staff', this_you = S => !!S.you && S.you.left > 0;
const FX = {
  hear(S, w) { if (S.r() < .35) S.say(w, V(w) + '_order'); },
  // the order: they say it, they pay
  order(S, w, k) {
    const c = k.cust, M = S.menu; if (c.out || !M.length) return 'quit';
    c.wants = c.usual && M.includes(c.usual) ? c.usual : S.pick(M); c.coffee = !!S.B.machines.coffee && S.works('coffee') && S.r() < .55;
    const roll = !!S.chat && S.chat.order(c, w); if (roll) { c.wants = 'toast'; c.coffee = S.works('coffee'); c.sits = true; }      // nothing on the board for them: coffee and a roll
    const o = { n: ++S.count.ordered, cust: c, dish: c.wants, state: 'taken', t: S.t, paid: true, by: w }; if (roll) o.roll = true; c.order = o; S.orders.push(o); k.order = o; c.serving = null; if (w.spot === 'register') S.hear('register', w.x, w.y);
    if (S.extras.length && !c.togo && S.r() < .5) c.extra = S.pick(S.extras); if (roll) c.extra = null; else if (c.asked && S.extras.includes(c.asked)) c.extra = c.asked;
    k.also = (c.kids || []).map(q => { q.wants = S.pick(M); const z = q.order = { n: ++S.count.ordered, cust: q, dish: q.wants, state: 'taken', t: S.t, paid: true, by: w }; S.orders.push(z); return z; }); S.puff('coin', c.x, c.y - 20, .8); S.next(c);
  },
  clip(S, w, k) { for (const o of [k.order, ...(k.also || [])]) { if (o.state === 'taken') o.state = 'ticket'; o.by = null; } },
  read(S, w, k) { if (k.order.state !== 'ticket') return 'quit'; k.order.state = 'making'; if (S.stock[k.order.dish] > 0) S.stock[k.order.dish]--; },
  start(S, w, k) { S.cooking[w.spot] = { dish: k.order.dish, t0: S.t, secs: k.t0, by: w }; },
  made(S, w, k) {
    if (!k.burned && S.r() < (S.B.burn || 0) * (1 - (w.skill || 0))) { k.burned = true; S.count.burned++; S.puff('smoke', w.x, w.y - 22, 2.4); S.say(w, V(w) + '_burn', { now: true }); k.t = k.t0; S.cooking[w.spot] = { dish: k.order.dish, t0: S.t, secs: k.t0, by: w, again: true }; return 'over'; }
    if (S.B.machines && w.spot === S.B.machines.toaster) S.hear('toaster_pop', w.x, w.y); delete S.cooking[w.spot]; w.carry = 'pan:' + k.order.dish;
  },
  plate(S, w, k) { if (k.order.state === 'walked') return FX.spare(S, w, k); k.plate = { dish: k.order.dish, n: k.order.n }; w.carry = 'plate:' + k.plate.dish; if (w.samples && S.r() < .15) { w.act = { do: 'taste', t: 1.3, hold: true }; S.say(w, V(w) + '_sample', { now: true }); S.note('moment sample'); } },
  // nobody's waiting for it any more: somebody eats it
  spare(S, w) { w.act = { do: 'taste', t: 1.6, hold: true }; S.say(w, V(w) + '_spare', { now: true }); S.count.spare++; return 'quit'; },
  call(S, w, k) {
    const o = k.order; if (o.state === 'walked') return FX.spare(S, w, k);
    const i = S.pass.findIndex(p => !p); if (i < 0) return 'again'; S.pass[i] = k.plate; o.state = 'called'; o.calledT = S.t; o.by = null; w.carry = null; S.puff('ding', S.B.points.bell[0], S.B.points.bell[1], 1);
    S.hear('order_bell', w.x, w.y); o.mode = o.cust.stay || (this_you(S) && !o.cust.togo) ? 'serve' : !o.cust.togo && S.staff.length > 1 && S.staff.some(q => q.roles.includes('floor') || q.roles.includes('*')) && S.r() < (S.B.served == null ? .5 : S.B.served) ? 'serve' : 'pickup';
    if (S.r() < .4) S.say(w, V(w) + '_call'); for (const q of S.staff) if (q.nods && q !== w && !q.act && !q.desk && S.r() < .5) { q.act = { do: 'nod', t: 1 }; S.note('moment nod'); }
  },
  lift(S, w, k) { const i = S.pass.findIndex(p => p && p.n === k.order.n); if (i < 0 || k.cust.fetch) return 'quit'; k.plate = S.pass[i]; S.pass[i] = null; w.carry = 'plate:' + k.plate.dish; },
  give(S, w, k) { k.order.by = null; S.given(k.cust, k.plate); if (S.r() < .3) S.say(w, V(w) + '_serve'); },
  pour(S, w, k) { const c = k.cust; c.pouring = null; if (c.out || !c.seat2) return 'quit'; c.coffeeOn = true; S.count.poured++; S.puff('steam', k.seat.plate[0] + 5, k.seat.plate[1] - 4, 1.6); },
  extra_up(S, w, k) { if (k.cust.out || !k.cust.seat2) return 'quit'; w.carry = 'x:' + k.extra; },
  extra_on(S, w, k) { const c = k.cust; c.treat = null; if (c.out || !c.seat2) return 'quit'; c.extraOn = k.extra; S.hear('set_down', c.x, c.y); S.count.extras = (S.count.extras || 0) + 1; },
  pick_up(S, w, k) { if (!k.seat.dirty) return 'quit'; k.seat.dirty.wiping = true; S.hear('plates', w.x, w.y); w.carry = 'dirty'; },
  wiped(S, w, k) { const s = k.seat; s.dirty = null; s.job = null; S.drops = S.drops.filter(d => Math.abs(d.x - s.x) > 16); },
  box(S, w) { w.carry = 'box'; },
  stock(S, w, k) { S.stock[k.dish] = S.B.stock.full; S.fetching = null; S.count.stocked++; },
  // shops with nothing to make: pay and it's yours
  sell(S, w, k) { const c = k.cust; if (c.out) return 'quit'; if (S.stock[c.wants] > 0) S.stock[c.wants]--; const o = { n: ++S.count.ordered, cust: c, dish: c.wants, state: 'taken', t: S.t, paid: true }; c.order = o; S.orders.push(o); c.serving = null; S.given(c, { dish: c.wants, n: o.n }); c.carry = 'bag'; c.togo = true; S.puff('coin', c.x, c.y - 20, .8); S.queue.splice(S.queue.indexOf(c), 1); S.next(c); }
};
export const PARTS = { START, DOING, FIND, BEGIN, FX };   // a business that needs a step nobody else has can add one here
