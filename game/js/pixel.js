// Pixel people (12 wide), drawn from parts, cached as tiny canvases.
// Mabel's sheets can replace these later through sprites.js.

export const INK = '#2b2340';
const BLUSH = '#f08a8a';
const cache = new Map();

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = Math.max(0, Math.min(255, Math.round(r * (1 + amt))));
  g = Math.max(0, Math.min(255, Math.round(g * (1 + amt))));
  b = Math.max(0, Math.min(255, Math.round(b * (1 + amt))));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}
export { shade };

// pose: stand walk sit back held point shower toilet sleep
// opts: frame, face (normal|closed|wide|angry), naked, towel, crude, item (snack|paper|orange)
export function personCanvas(look, pose, opts = {}) {
  const key = (look.id || look.name) + '|' + pose + '|' + JSON.stringify(opts);
  let c = cache.get(key);
  if (c) return c;
  c = build(look, pose, opts);
  cache.set(key, c);
  return c;
}

function build(L, pose, o) {
  const W = 12, H = 16;
  const G = [];
  for (let y = 0; y < H; y++) G.push(new Array(W).fill(null));
  const px = (x, y, col) => { if (x >= 0 && x < W && y >= 0 && y < H && col) G[y][x] = col; };
  const rect = (x, y, w, h, col) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, col); };
  const f = o.frame || 0;
  const skin = L.skin, skinD = shade(skin, -0.14);
  const hair = L.hair, top = L.top, bottom = L.bottom, shoe = '#3a3340';
  const naked = !!o.naked;
  const back = pose === 'back';
  const lift = (pose === 'walk' && (f === 1 || f === 3)) ? 1 : 0; // bob

  // ---------- body ----------
  const bodyTop = 8;
  const sitting = pose === 'sit' || pose === 'toilet';
  if (pose !== 'sleep') {
    const shirt = naked ? skin : (L.cardigan ? L.top : top);
    rect(3, bodyTop, 6, 5, shirt);
    if (!naked && L.cardigan) rect(5, bodyTop, 2, 5, '#f4efe2');
    if (!naked && L.apron && !back) rect(4, bodyTop + 1, 4, 4, '#f4f4ee');
    const sleeve = naked ? skin : shirt;
    const tat = (naked && L.tattoos) ? '#2f6f6a' : null;
    if (pose === 'held') {
      rect(0, 4, 1, 4, tat || sleeve); rect(11, 4, 1, 4, tat || sleeve);
      px(0, 3, skin); px(11, 3, skin);
      px(1, 8, sleeve); px(10, 8, sleeve); px(2, 8, sleeve); px(9, 8, sleeve);
    } else if (pose === 'point') {
      rect(2, 8, 1, 3, tat || sleeve); px(2, 11, skin);
      rect(9, 9, 2, 1, tat || sleeve); px(11, 9, skin);
    } else {
      rect(2, 8, 1, 3, tat || sleeve); rect(9, 8, 1, 3, tat || sleeve);
      px(2, 11, skin); px(9, 11, skin);
    }
    // hips / legs
    const pants = naked ? skin : bottom;
    const feet = naked ? skinD : shoe;
    if (sitting) {
      rect(3, 13, 6, 1, pants);
      if (pose === 'toilet' && !naked) { rect(3, 14, 2, 1, bottom); rect(7, 14, 2, 1, bottom); }
      else { px(3, 14, feet); px(4, 14, feet); px(7, 14, feet); px(8, 14, feet); }
    } else if (pose === 'held') {
      rect(3, 13, 6, 1, pants);
      if (f % 2 === 0) { px(2, 14, pants); px(3, 14, pants); px(1, 15, feet); px(2, 15, feet); px(7, 14, pants); px(8, 14, pants); px(7, 15, feet); px(8, 15, feet); }
      else { px(3, 14, pants); px(4, 14, pants); px(3, 15, feet); px(4, 15, feet); px(8, 14, pants); px(9, 14, pants); px(9, 15, feet); px(10, 15, feet); }
    } else {
      rect(3, 12, 6, 2, pants);
      let lUp = pose === 'walk' && f === 1, rUp = pose === 'walk' && f === 3;
      if (!lUp) { rect(3, 14, 2, 1, pants); rect(3, 15, 2, 1, feet); } else { rect(3, 14, 2, 1, feet); }
      if (!rUp) { rect(7, 14, 2, 1, pants); rect(7, 15, 2, 1, feet); } else { rect(7, 14, 2, 1, feet); }
    }
    // the bits (crude mode) / towel (modesty)
    if (naked) {
      if (o.towel) {
        if (L.sex === 'f') rect(3, 9, 6, 4, '#eef4fa'); else rect(3, 11, 6, 3, '#eef4fa');
        rect(3, L.sex === 'f' ? 11 : 12, 6, 1, '#7fb8e0');
      }
    }
    if (o.item === 'paper') { rect(1, 8, 10, 5, '#f4f4ee'); rect(2, 9, 4, 1, '#9a98a6'); rect(2, 11, 7, 1, '#9a98a6'); rect(7, 9, 3, 1, '#9a98a6'); }
    if (o.item === 'snack') { rect(9, 10, 3, 2, '#f2c14e'); px(10, 10, '#8a5a2b'); px(11, 11, '#6cbf4a'); }
    if (o.item === 'orange') { rect(9, 10, 2, 2, '#f39a2b'); }
  }

  // ---------- head ----------
  const hy = (pose === 'held' ? 0 : 0);
  rect(3, 1 + hy, 6, 1, skin); rect(2, 2 + hy, 8, 1, skin); rect(1, 3 + hy, 10, 4, skin); rect(2, 7 + hy, 8, 1, skin);
  const hs = L.hairStyle;
  if (back) {
    if (hs === 'bald') { rect(1, 3, 1, 3, hair); rect(10, 3, 1, 3, hair); rect(2, 6, 8, 1, hair); }
    else if (hs === 'cap') { rect(2, 0, 8, 3, L.cap); rect(1, 3, 10, 1, L.cap); rect(2, 4, 8, 3, hair); }
    else { rect(3, 0, 6, 1, hair); rect(2, 1, 8, 1, hair); rect(1, 2, 10, 5, hair); rect(2, 7, 8, 1, hair); if (hs === 'curly') { rect(0, 2, 1, 6, hair); rect(11, 2, 1, 6, hair); } if (hs === 'bun') rect(4, 0, 4, 1, hair); }
  } else {
    if (hs === 'curly') { rect(2, 0, 8, 1, hair); rect(1, 1, 10, 1, hair); rect(0, 2, 12, 1, hair); rect(0, 3, 2, 5, hair); rect(10, 3, 2, 5, hair); px(2, 3, hair); px(9, 3, hair); px(0, 8, hair); px(11, 8, hair); }
    else if (hs === 'bob') { rect(3, 0, 6, 1, hair); rect(2, 1, 8, 1, hair); rect(1, 2, 10, 2, hair); rect(1, 4, 2, 4, hair); rect(9, 4, 2, 4, hair); }
    else if (hs === 'shaggy') { rect(3, 0, 6, 1, hair); rect(2, 1, 8, 1, hair); rect(1, 2, 10, 1, hair); rect(1, 3, 3, 1, hair); rect(5, 3, 2, 1, hair); rect(8, 3, 3, 1, hair); rect(1, 4, 1, 3, hair); rect(10, 4, 1, 3, hair); }
    else if (hs === 'bald') { rect(1, 3, 1, 3, hair); rect(10, 3, 1, 3, hair); px(2, 2, hair); px(9, 2, hair); }
    else if (hs === 'cap') { rect(3, 0, 6, 1, L.cap); rect(2, 1, 8, 2, L.cap); rect(0, 3, 8, 1, shade(L.cap, -0.25)); rect(8, 3, 3, 1, L.cap); rect(1, 4, 1, 2, hair); rect(10, 4, 1, 2, hair); }
    else if (hs === 'bun') { rect(4, 0, 4, 1, hair); rect(2, 1, 8, 1, hair); rect(1, 2, 10, 1, hair); rect(1, 3, 1, 3, hair); rect(10, 3, 1, 3, hair); }
    // face
    const face = o.face || 'normal';
    if (face === 'closed') { px(3, 5, INK); px(4, 5, INK); px(7, 5, INK); px(8, 5, INK); }
    else if (face === 'wide') { px(4, 4, INK); px(4, 5, INK); px(7, 4, INK); px(7, 5, INK); px(5, 7, INK); px(6, 7, INK); }
    else if (face === 'angry') { px(3, 4, INK); px(4, 5, INK); px(8, 4, INK); px(7, 5, INK); px(5, 7, INK); px(6, 7, INK); }
    else { px(4, 5, INK); px(7, 5, INK); }
    if (face !== 'angry' && face !== 'wide') { px(3, 6, BLUSH); px(8, 6, BLUSH); }
    if (face === 'angry') { px(3, 6, '#e05050'); px(8, 6, '#e05050'); }
    if (L.glasses && face !== 'closed') { const g = INK; rect(3, 4, 3, 1, g); rect(6, 4, 3, 1, g); px(3, 5, g); px(5, 5, g); px(6, 5, g); px(8, 5, g); rect(3, 6, 3, 1, g); rect(6, 6, 3, 1, g); }
    if (L.moustache) { rect(4, 7, 4, 1, L.moustache); }
  }

  // ---------- render with outline ----------
  const c = document.createElement('canvas');
  c.width = W + 2; c.height = H + 2;
  const ctx = c.getContext('2d');
  const filled = (x, y) => x >= 0 && x < W && y >= 0 && y < H && G[y][x];
  ctx.fillStyle = INK;
  for (let y = -1; y <= H; y++) for (let x = -1; x <= W; x++) {
    if (filled(x, y)) continue;
    if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) ctx.fillRect(x + 1, y + 1, 1, 1);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (G[y][x]) { ctx.fillStyle = G[y][x]; ctx.fillRect(x + 1, y + 1, 1, 1); }
  return c;
}

// Big pixel portrait (head and shoulders) for cards and messages.
export function portraitCanvas(look, size = 48, face = 'normal') {
  const src = personCanvas(look, 'stand', { face });
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#bfe0f2'; ctx.fillRect(0, 0, size, size);
  const s = Math.floor(size / 12);
  ctx.drawImage(src, 0, 0, 14, 12, Math.round((size - 14 * s) / 2), Math.round(size * 0.12), 14 * s, 12 * s);
  return c;
}

// ---------- speech bubbles (screen space) ----------
// the game font and its sizes, in one place (match css/style.css): SlumPixel is 16 px to the em
export const FONT = 'SlumPixel, monospace';
export const FS = { s: 16, m: 21.333, l: 26.667, xl: 32 };
// how long a spoken line stays up: 1.7 s plus 0.05 s a character, no cap (a tap skips it)
export const readSecs = text => 1.7 + String(text || '').length * 0.05;
// places bubbles must stay off (buttons over a canvas), in CSS px relative to the canvas; set by ui.js
const AVOID = new WeakMap(), DRAWN = new WeakMap();
export function setBubbleAvoid(canvas, rects) { if (canvas) AVOID.set(canvas, rects || []); }
// the bubbles drawn on a canvas in the last frame or so (canvas px), for tap-to-skip
export function bubbleAt(canvas, x, y) {
  const l = DRAWN.get(canvas) || [], now = performance.now();
  return l.find(b => now - b.at < 120 && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}
export function wrap(ctx, text, maxW) {
  const words = String(text).split(' ');
  const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

// draws a bubble whose tail points at (x,y); returns its rect
// Speech bubble in canvas pixels. Always kept inside the canvas; if there is no room above
// the head it flips below (opts.below = the y to hang under). The tail is dropped when the
// speaker is off-screen, so the line stays readable while they walk out of view.
export function drawBubble(ctx, x, y, text, k, opts = {}) {
  const fs = Math.round((opts.size || FS.s) * k);
  ctx.font = fs + 'px ' + FONT;
  const cw0 = ctx.canvas.width;
  let maxW = (opts.maxW || 170) * k;
  let lines = wrap(ctx, text, maxW);
  // long lines go wider (up to about 260 px, never wider than the screen allows) instead of growing a tower
  if (lines.length > 3) { maxW = Math.min((opts.maxWide || 260) * k, cw0 - 24 * k); lines = wrap(ctx, text, maxW); }
  const lh = Math.round(fs * 0.86);
  let w = 0; for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
  const pad = 6 * k;
  const bw = Math.ceil(w + pad * 2), bh = Math.ceil(lines.length * lh + pad * 1.3);
  const cw = ctx.canvas.width, ch = ctx.canvas.height, m = 4 * k;
  let bx = Math.round(x - bw / 2), by = Math.round(y - bh - 8 * k);
  let flip = false;
  if (opts.clamp !== false) {
    if (by < m && opts.below != null && opts.below + 8 * k + bh <= ch - m) { by = Math.round(opts.below + 8 * k); flip = true; }
    bx = Math.max(m, Math.min(cw - bw - m, bx));
    by = Math.max(m, Math.min(ch - bh - m, by));
    // stay off the buttons: move above or below whatever button it would cover
    const dpr = cw / (ctx.canvas.clientWidth || cw);
    for (let pass = 0; pass < 2; pass++) for (const r0 of AVOID.get(ctx.canvas) || []) {
      const r = { x: r0.x * dpr, y: r0.y * dpr, w: r0.w * dpr, h: r0.h * dpr };
      if (bx + bw <= r.x || bx >= r.x + r.w || by + bh <= r.y || by >= r.y + r.h) continue;
      const up = r.y - bh - m, down = r.y + r.h + m;
      by = (r.y + r.h / 2 > ch / 2 ? (up >= m ? up : down) : (down + bh <= ch - m ? down : up));
      by = Math.max(m, Math.min(ch - bh - m, by));
    }
  }
  const onScreen = x > 0 && x < cw && y > -20 * k && y < ch + 20 * k;
  const lw = Math.max(2, Math.round(2 * k));
  ctx.fillStyle = opts.bg || '#fff';
  ctx.strokeStyle = INK; ctx.lineWidth = lw;
  ctx.beginPath(); roundRect(ctx, bx, by, bw, bh, 6 * k); ctx.fill(); ctx.stroke();
  const tx = Math.max(bx + 8 * k, Math.min(bx + bw - 8 * k, x));
  if (onScreen && !flip && by + bh <= y) {
    ctx.beginPath(); ctx.moveTo(tx - 5 * k, by + bh - lw / 2); ctx.lineTo(tx, by + bh + 7 * k); ctx.lineTo(tx + 5 * k, by + bh - lw / 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillRect(tx - 5 * k + lw, by + bh - lw * 1.5, 10 * k - lw * 2, lw * 1.6);
  } else if (onScreen && flip) {
    ctx.beginPath(); ctx.moveTo(tx - 5 * k, by + lw / 2); ctx.lineTo(tx, by - 7 * k); ctx.lineTo(tx + 5 * k, by + lw / 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillRect(tx - 5 * k + lw, by - lw * 0.1, 10 * k - lw * 2, lw * 1.6);
  }
  ctx.fillStyle = opts.color || INK; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, bx + pad, by + pad * 0.75 + i * lh));
  const now = performance.now(), d = (DRAWN.get(ctx.canvas) || []).filter(b => now - b.at < 120);
  d.push({ x: bx, y: by, w: bw, h: bh, at: now, text }); DRAWN.set(ctx.canvas, d);
  return { x: bx, y: by, w: bw, h: bh };
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
}
