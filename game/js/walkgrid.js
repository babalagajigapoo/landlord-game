// A small walk grid for a house: 4 px cells, furniture blocked, A* + smoothing.
// Doorways are one cell wide; paths line up and go through them square to the wall.
export class WalkGrid {
  constructor(w, h, cell = 4) {
    this.c = cell; this.W = Math.ceil(w / cell); this.H = Math.ceil(h / cell);
    this.walk = new Uint8Array(this.W * this.H);
    this.door = new Int16Array(this.W * this.H).fill(-1);
    this.doors = [];
  }
  ok(cx, cy) { return cx >= 0 && cy >= 0 && cx < this.W && cy < this.H; }
  i(cx, cy) { return cy * this.W + cx; }
  cellOf(x, y) { return [Math.max(0, Math.min(this.W - 1, Math.floor(x / this.c))), Math.max(0, Math.min(this.H - 1, Math.floor(y / this.c)))]; }
  center(cx, cy) { return [cx * this.c + this.c / 2, cy * this.c + this.c / 2]; }
  free(x, y) { const [cx, cy] = this.cellOf(x, y); return !!this.walk[this.i(cx, cy)]; }
  // cells whose centre is inside the rect
  fill(x0, y0, x1, y1, v) {
    const c = this.c;
    for (let cy = Math.max(0, Math.floor(y0 / c)); cy <= Math.min(this.H - 1, Math.floor(y1 / c)); cy++)
      for (let cx = Math.max(0, Math.floor(x0 / c)); cx <= Math.min(this.W - 1, Math.floor(x1 / c)); cx++) {
        const [mx, my] = this.center(cx, cy);
        if (mx >= x0 && mx <= x1 && my >= y0 && my <= y1) this.walk[this.i(cx, cy)] = v;
      }
  }
  // cells that overlap the rect at all
  block(x0, y0, x1, y1) {
    const c = this.c;
    for (let cy = Math.max(0, Math.floor(y0 / c)); cy <= Math.min(this.H - 1, Math.floor((y1 - 0.01) / c)); cy++)
      for (let cx = Math.max(0, Math.floor(x0 / c)); cx <= Math.min(this.W - 1, Math.floor((x1 - 0.01) / c)); cx++)
        if (this.door[this.i(cx, cy)] < 0) this.walk[this.i(cx, cy)] = 0;
  }
  // a one-cell corridor: vertical (through a back wall) or horizontal (through a side wall)
  corridor(d, x0, y0, x1, y1) {
    const id = this.doors.length; this.doors.push(d);
    const [ax, ay] = this.cellOf(x0, y0), [bx, by] = this.cellOf(x1, y1);
    for (let cy = Math.min(ay, by); cy <= Math.max(ay, by); cy++) for (let cx = Math.min(ax, bx); cx <= Math.max(ax, bx); cx++) {
      this.walk[this.i(cx, cy)] = 1; this.door[this.i(cx, cy)] = id;
    }
  }
  nearestFree(x, y, maxR = 40) {
    const [sx, sy] = this.cellOf(x, y);
    if (this.walk[this.i(sx, sy)]) return [sx, sy];
    for (let r = 1; r <= maxR; r++) {
      let best = null, bd = 1e9;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const cx = sx + dx, cy = sy + dy;
        if (!this.ok(cx, cy) || !this.walk[this.i(cx, cy)] || this.door[this.i(cx, cy)] >= 0) continue;
        const [mx, my] = this.center(cx, cy), d = Math.hypot(mx - x, my - y);
        if (d < bd) { bd = d; best = [cx, cy]; }
      }
      if (best) return best;
    }
    return [sx, sy];
  }
  astar(s, g) {
    const W = this.W, N = W * this.H, gi = this.i(g[0], g[1]), si = this.i(s[0], s[1]);
    if (si === gi) return [s];
    const gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [si]; gs[si] = 0;
    const h = i => { const x = i % W, y = (i / W) | 0, dx = Math.abs(x - g[0]), dy = Math.abs(y - g[1]); return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
    const f = new Float32Array(N).fill(1e9); f[si] = h(si);
    while (open.length) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k;
      const cur = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (cur === gi) break;
      if (closed[cur]) continue; closed[cur] = 1;
      const cx = cur % W, cy = (cur / W) | 0, inDoor = this.door[cur] >= 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy; if (!this.ok(nx, ny)) continue;
        const ni = this.i(nx, ny); if (!this.walk[ni] || closed[ni]) continue;
        if (dx && dy) {
          if (inDoor || this.door[ni] >= 0) continue;                    // square through doorways
          if (!this.walk[this.i(cx + dx, cy)] || !this.walk[this.i(cx, cy + dy)]) continue; // no corner cutting
        }
        const ng = gs[cur] + (dx && dy ? 1.41 : 1);
        if (ng < gs[ni]) { gs[ni] = ng; from[ni] = cur; f[ni] = ng + h(ni); open.push(ni); }
      }
    }
    if (from[gi] < 0) return null;
    const out = []; for (let c = gi; c >= 0; c = from[c]) { out.push([c % W, (c / W) | 0]); if (c === si) break; }
    return out.reverse();
  }
  // line of sight between two points; a line touching a doorway cell must be axis aligned
  los(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25) + 1;
    const axis = Math.abs(a[0] - b[0]) < 0.5 || Math.abs(a[1] - b[1]) < 0.5;
    for (let k = 0; k <= n; k++) {
      const x = a[0] + (b[0] - a[0]) * k / n, y = a[1] + (b[1] - a[1]) * k / n;
      const [cx, cy] = this.cellOf(x, y), i = this.i(cx, cy);
      if (!this.walk[i]) return false;
      if (this.door[i] >= 0 && !axis) return false;
    }
    return true;
  }
  // the first line from somebody standing off the grid (at a seat, a counter): once it's on open floor, does it then cross a wall or a
  // piece, or go through a doorway at a slant?
  firstLegBad(a, b) {
    const axis = Math.abs(a[0] - b[0]) < 0.5 || Math.abs(a[1] - b[1]) < 0.5, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5) + 1;
    let on = false;
    for (let k = 0; k <= n; k++) {
      const [cx, cy] = this.cellOf(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n), i = this.i(cx, cy);
      if (this.door[i] >= 0 && !axis) return true;
      if (this.walk[i]) on = true; else if (on) return true;
    }
    return false;
  }
  path(x0, y0, x1, y1) {
    const s = this.nearestFree(x0, y0), g = this.nearestFree(x1, y1);
    const cells = this.astar(s, g);
    if (!cells) return null;
    // to points, then snap doorway runs (and two cells either side) onto the doorway's centre line
    const pts = cells.map(([cx, cy]) => this.center(cx, cy));
    const dids = cells.map(([cx, cy]) => this.door[this.i(cx, cy)]);
    for (let k = 0; k < cells.length; k++) {
      if (dids[k] < 0) continue;
      const d = this.doors[dids[k]];
      for (let j = Math.max(0, k - 2); j <= Math.min(cells.length - 1, k + 2); j++) {
        if (dids[j] >= 0 && dids[j] !== dids[k]) continue;
        // only points already in line with the doorway (same row / column) get pulled onto its centre line
        if (d.v) { if (Math.abs(pts[j][1] - d.y) <= 2) pts[j][1] = d.y; } else if (Math.abs(pts[j][0] - d.x) <= 2) pts[j][0] = d.x;
      }
    }
    // smooth (string pulling)
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.los(pts[i], pts[j])) j--;
      out.push(pts[j]); i = j;
    }
    out.shift();
    // (Clover 12-23) someone starting off the grid (standing at a seat or a counter) walks straight from where they are to the first
    // point; if that line would clip a wall beside a doorway or go through it at a slant (2 to 5 px off its middle), they step onto the grid first
    if (out.length && Math.hypot(x0 - pts[0][0], y0 - pts[0][1]) > 0.5 && this.firstLegBad([x0, y0], out[0])) out.unshift(pts[0]);
    const last = out.length ? out[out.length - 1] : pts[0];
    if (Math.hypot(last[0] - x1, last[1] - y1) > 0.5) out.push([x1, y1]);
    return out;
  }
}
