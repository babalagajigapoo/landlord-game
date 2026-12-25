// Pan / pinch / wheel zoom on a canvas, plus tap and long-press-to-lift.
export class View {
  constructor(canvas, worldW, worldH, opts = {}) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.ww = worldW; this.wh = worldH; this.o = opts;
    this.cx = worldW / 2; this.cy = worldH / 2; this.z = 2;
    this.minZ = opts.minZ || 0.5; this.maxZ = opts.maxZ || 8;
    this.ptr = new Map(); this.lifting = null; this.tw = null;
    this.W = 1; this.H = 1; this.dpr = 1;
    this.bind();
  }
  setWorld(w, h) { this.ww = w; this.wh = h; this.clamp(); }
  resize() {
    const r = this.c.getBoundingClientRect();
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    const bw = Math.round(this.W * this.dpr), bh = Math.round(this.H * this.dpr);
    if (this.c.width !== bw || this.c.height !== bh) { this.c.width = bw; this.c.height = bh; }
    // cover: never zoom out past the edge of the world (it always fills the screen); fitMin: the whole world can fit
    if (this.o.cover) this.minZ = Math.max(this.W / this.ww, this.H / this.wh);
    else if (this.o.fitMin) this.minZ = Math.min(this.W / this.ww, this.H / this.wh) * (this.o.fitMin || 1);
    this.clamp();
  }
  fitZ() { return Math.min(this.W / this.ww, this.H / this.wh); }
  clamp() {
    this.z = Math.max(this.minZ, Math.min(this.maxZ, this.z));
    const hw = this.W / 2 / this.z, hh = this.H / 2 / this.z;
    const pad = this.o.pad || 0;
    if (hw * 2 >= this.ww + pad * 2) this.cx = this.ww / 2; else this.cx = Math.max(hw - pad, Math.min(this.ww - hw + pad, this.cx));
    if (hh * 2 >= this.wh + pad * 2) this.cy = this.wh / 2; else this.cy = Math.max(hh - pad, Math.min(this.wh - hh + pad, this.cy));
  }
  // world -> css px
  ws(x, y) { return [(x - this.cx) * this.z + this.W / 2, (y - this.cy) * this.z + this.H / 2]; }
  sw(x, y) { return [(x - this.W / 2) / this.z + this.cx, (y - this.H / 2) / this.z + this.cy]; }
  // set the canvas transform for drawing the world
  apply() {
    const k = this.z * this.dpr;
    const tx = Math.round((this.W / 2 - this.cx * this.z) * this.dpr), ty = Math.round((this.H / 2 - this.cy * this.z) * this.dpr);
    this.ctx.setTransform(k, 0, 0, k, tx, ty);
    this.ctx.imageSmoothingEnabled = false;
  }
  screen() { this.ctx.setTransform(1, 0, 0, 1, 0, 0); this.ctx.imageSmoothingEnabled = false; }
  flyTo(x, y, z, ms = 450, done) {
    this.tw = { t0: performance.now(), ms, a: [this.cx, this.cy, this.z], b: [x, y, z == null ? this.z : z], done };
  }
  update() {
    if (!this.tw) return;
    const t = Math.min(1, (performance.now() - this.tw.t0) / this.tw.ms);
    const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const [a, b] = [this.tw.a, this.tw.b];
    this.cx = a[0] + (b[0] - a[0]) * e; this.cy = a[1] + (b[1] - a[1]) * e; this.z = a[2] + (b[2] - a[2]) * e;
    if (t >= 1) { const d = this.tw.done; this.tw = null; this.clamp(); if (d) d(); }
  }
  zoomAt(f, sx, sy) {
    const [wx, wy] = this.sw(sx, sy);
    this.z = Math.max(this.minZ, Math.min(this.maxZ, this.z * f));
    this.cx = wx - (sx - this.W / 2) / this.z; this.cy = wy - (sy - this.H / 2) / this.z;
    this.clamp();
  }
  local(e) { const r = this.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  bind() {
    const c = this.c;
    c.addEventListener('pointerdown', e => this.down(e));
    c.addEventListener('pointermove', e => this.move(e));
    c.addEventListener('pointerup', e => this.up(e));
    c.addEventListener('pointercancel', e => this.up(e, true));
    c.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = this.local(e); this.zoomAt(Math.exp(-e.deltaY * 0.0015), x, y); }, { passive: false });
    c.addEventListener('contextmenu', e => e.preventDefault());
  }
  down(e) {
    try { this.c.setPointerCapture(e.pointerId); } catch (_) {}
    const [x, y] = this.local(e);
    this.tw = null;
    this.ptr.set(e.pointerId, { x, y, sx: x, sy: y, t: performance.now() });
    if (this.o.onDown) this.o.onDown();
    if (this.ptr.size === 1 && this.o.liftable) {
      const [wx, wy] = this.sw(x, y);
      const target = this.o.liftable(wx, wy);
      if (target) {
        const id = e.pointerId;
        this.lpTimer = setTimeout(() => {
          const p = this.ptr.get(id);
          if (!p || this.ptr.size !== 1) return;
          this.lifting = { id, target };
          const [a, b] = this.sw(p.x, p.y);
          if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {}
          this.o.onLift && this.o.onLift(target, a, b);
        }, this.o.longMs || 250);
      }
    }
    if (this.ptr.size === 2) { clearTimeout(this.lpTimer); const [a, b] = [...this.ptr.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; }
  }
  move(e) {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    const [x, y] = this.local(e);
    const dx = x - p.x, dy = y - p.y;
    p.x = x; p.y = y;
    if (this.lifting && this.lifting.id === e.pointerId) {
      this.lifting.x = x; this.lifting.y = y;
      const [wx, wy] = this.sw(x, y);
      this.o.onDrag && this.o.onDrag(wx, wy, x, y);
      return;
    }
    if (Math.hypot(x - p.sx, y - p.sy) > 8) clearTimeout(this.lpTimer);
    if (this.ptr.size === 2 && this.pinch) {
      const [a, b] = [...this.ptr.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      this.cx -= (mx - this.pinch.mx) / this.z; this.cy -= (my - this.pinch.my) / this.z;
      if (this.pinch.d > 10) this.zoomAt(d / this.pinch.d, mx, my);
      this.pinch = { d, mx, my };
      this.clamp();
      return;
    }
    if (this.ptr.size === 1) { this.cx -= dx / this.z; this.cy -= dy / this.z; this.clamp(); this.moved = true; }
  }
  up(e, cancel) {
    const p = this.ptr.get(e.pointerId);
    clearTimeout(this.lpTimer);
    this.ptr.delete(e.pointerId);
    if (this.ptr.size < 2) this.pinch = null;
    if (!p) return;
    const [x, y] = this.local(e);
    if (this.lifting && this.lifting.id === e.pointerId) {
      this.lifting.x = x; this.lifting.y = y;
      const [wx, wy] = this.sw(x, y);
      const t = this.lifting.target; this.lifting = null;
      this.o.onDrop && this.o.onDrop(t, wx, wy);
      return;
    }
    if (!cancel && Math.hypot(x - p.sx, y - p.sy) < 9 && performance.now() - p.t < 450 && this.ptr.size === 0) {
      const [wx, wy] = this.sw(x, y);
      this.o.onTap && this.o.onTap(wx, wy, x, y);
    }
  }
}
