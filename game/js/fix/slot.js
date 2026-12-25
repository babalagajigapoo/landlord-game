// Kip, round 5 (honor) step 4: the level-up as a slot machine (notes/round5/HONOR.md section 7, Mabel's slot.png, Moss's levelups.json).
// The lever drops, three reels spin (house, heart, casserole, key, Bob, cone, cart) and stop one by one on three of a kind, the
// number window lights your new level, the bulbs flash, the bell swings, coins pour over the tray lip, confetti falls in your spark
// colour and what you unlocked slides out of the tray like a prize. Then the old joke (or Moss's new one) and the unlocks.
// It's a show: no bet, no amounts, nothing to lose or buy. Tap once to skip to the landing, tap again to go on.
// Reduce motion: the reels don't spin; the landing pictures light up one by one.
import * as G from '../game.js';
import * as LV from '../levels.js';
import { prefs } from '../uikit.js';

let ART = null, IMG = null, LINES = null, SHADE = null, loading = null;
const pic = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const getJ = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
export function load() {
  if (loading || typeof fetch === 'undefined') return loading;
  loading = Promise.all([getJ('assets/honor/slot.json'), pic('assets/honor/slot.png'), getJ('data/honor/levelups.json')]).then(([a, i, l]) => { ART = a; IMG = i; LINES = l; if (a && i) SHADE = shade(); return true; });
  return loading;
}
export const ready = () => !!(ART && IMG);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// the joke for a level: the old game's where it's still true, else Moss's first
export function lineFor(n) { const o = LINES && LINES[String(n)]; if (!o) return ''; return o.old || (o.new || [])[0] || ''; }
const ORDER = () => ART.reel.order;
// it lands on the good pictures only (house, heart, casserole, key, Bob); Mitchell the cone and the cart just spin past
const WIN = ['house', 'heart', 'casserole', 'key', 'bob'];
export const symbolFor = n => WIN[(Math.max(2, n) - 2) % WIN.length];
// what slides out of the tray: a house for a new street, else the key
export function prizeFor(n) { const u = LV.UNLOCKS[n] || []; return u.some(x => /^(street|hood)_/.test(x[0])) ? 'house' : 'key'; }

const W = 100, H = 190, MX = 5, MY = 22;   // the picture, in the art's pixels; the machine's corner in it
// the cabinet's window shading (darker at the top and bottom of each reel window), as a picture to multiply the reels by
function shade() {
  const r = ART.frames.slot_cabinet, c = document.createElement('canvas'); c.width = 90; c.height = 150; const x = c.getContext('2d');
  x.drawImage(IMG, r[0], r[1], 90, 150, 0, 0, 90, 150); const d = x.getImageData(0, 0, 90, 150), p = d.data, base = [250, 244, 228];
  for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, Math.round(p[i + k] / base[k] * 255));
  x.putImageData(d, 0, 0); return c;
}
function tinted(name, col) {
  const r = ART.frames[name], c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; const x = c.getContext('2d');
  x.drawImage(IMG, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); x.globalCompositeOperation = 'source-atop'; x.fillStyle = col; x.fillRect(0, 0, r[2], r[3]); return c;
}

// the show: returns a promise that settles when the player goes on (or it closes by itself)
export function show(host, n, o = {}) {
  if (!ready()) return Promise.resolve(false);
  const still = o.still != null ? o.still : !prefs.motion, P = ART.places, F = ART.frames, sym = symbolFor(n), idx = ORDER().indexOf(sym), STRIP = F.slot_reel_strip[3], CELL = ART.reel.cell[1];
  // whole screen pixels: the biggest whole scale that fits on the phone's own pixels, shown at that size in page pixels
  const box = host.getBoundingClientRect(), dpr = Math.max(1, Math.round((window.devicePixelRatio || 1) * 2) / 2);
  const ov = document.createElement('div'); ov.className = 'slotov';
  ov.innerHTML = `<canvas></canvas><div class="slotwords"><div class="big">LEVEL ${n}!</div><div class="joke"></div><div class="unl"></div><div class="tapon">Tap to keep going</div></div>`;
  host.appendChild(ov);
  const cv = ov.querySelector('canvas');
  const words = ov.querySelector('.slotwords'), joke = lineFor(n), unl = LV.UNLOCKS[n] || [];
  ov.querySelector('.joke').textContent = joke; ov.querySelector('.unl').innerHTML = unl.map(u => `<div>${esc(u[1])}</div>`).join('');
  // the words come first: the machine takes what's left above them (a level can open seven things, and a phone can be short)
  const room = (box.height || 844) - words.offsetHeight - 20, sc = Math.max(1, Math.floor(Math.min((box.width || 390) * dpr * 0.94 / W, (box.height || 844) * dpr * 0.64 / H, room * dpr / H)));
  cv.width = W * sc; cv.height = H * sc; cv.style.width = W * sc / dpr + 'px'; cv.style.height = H * sc / dpr + 'px'; const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const spark = (o.spark || prefs.spark || '#ffce3c'), conf = [0, 1, 2, 3].map(i => tinted('confetti_' + i, spark));
  const put = (name, x, y) => { const r = F[name]; if (r) ctx.drawImage(IMG, r[0], r[1], r[2], r[3], Math.round(x) * sc, Math.round(y) * sc, r[2] * sc, r[3] * sc); };
  // the reels: steady speed, then each eases out onto the landing cell (cell top 9 px into the window = centred on the pay line)
  const V = 300, STOP = [0.95, 1.2, 1.45], D = 0.5, LAND = STOP[2] + 0.05,   // the stops match the run's three clunks (sounds.js levelRun)
   want = ((9 - idx * CELL) % STRIP + STRIP) % STRIP;
  const reels = STOP.map((t1, i) => { const t0 = t1 - D, s0 = V * t0 + i * 37, need = V * D / 3; let F1 = s0 + need; F1 += ((want - (F1 % STRIP)) % STRIP + STRIP) % STRIP; return { t0, t1, s0, F1 }; });
  const posAt = (r, t) => t <= r.t0 ? V * t + (r.s0 - V * r.t0) : t >= r.t1 ? r.F1 : r.s0 + (r.F1 - r.s0) * (1 - Math.pow(1 - (t - r.t0) / D, 3));
  const coins = [], confetti = []; let t = 0, last = performance.now(), done = false, landedAt = null, raf = 0, closed = false, wordsShown = false;
  const land = () => {
    if (landedAt != null) return; landedAt = t;
    for (let i = 0; i < 9; i++) coins.push({ x: MX + 18 + Math.random() * 44, y: MY + 134, vx: (Math.random() - 0.5) * 40, vy: -40 - Math.random() * 50, f: Math.random() * 4, bounce: 0 });
    for (let i = 0; i < 46; i++) confetti.push({ x: Math.random() * W, y: -Math.random() * 60, vx: (Math.random() - 0.5) * 14, vy: 18 + Math.random() * 26, k: i % 4, w: Math.random() * 6 });
    if (o.onLand) o.onLand();
  };
  // headless test runs get no animation frames (main.js does the same)
  const T = !!new URLSearchParams(location.search).get('test'), tick = T ? f => setTimeout(f, 16) : f => requestAnimationFrame(f), untick = T ? clearTimeout : cancelAnimationFrame;
  function frame() {
    const now = performance.now(), dt = window.__freeze ? 0 : Math.min(0.05, (now - last) / 1000); last = now; t += dt;   // test pictures hold still
    ctx.clearRect(0, 0, cv.width, cv.height);
    const landed = still ? t >= 1.4 : t >= LAND; if (landed) land();
    const lt = landedAt == null ? 0 : t - landedAt;
    put('slot_cabinet', MX, MY);
    // reels, clipped to their windows and shaded by the cabinet
    P.reel_windows.forEach(([rx, ry, rw, rh], i) => {
      ctx.save(); ctx.beginPath(); ctx.rect((MX + rx) * sc, (MY + ry) * sc, rw * sc, rh * sc); ctx.clip();
      const lit = still ? t >= 0.4 + i * 0.45 : true;
      const s = still ? want : posAt(reels[i], t), off = ((s % STRIP) + STRIP) % STRIP;
      if (lit || !still) { for (const k of [-1, 0]) put('slot_reel_strip', MX + rx, MY + ry + off + k * STRIP); }
      else { ctx.fillStyle = '#2a1830'; ctx.fillRect((MX + rx) * sc, (MY + ry) * sc, rw * sc, rh * sc); }
      ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(SHADE, rx, ry, rw, rh, (MX + rx) * sc, (MY + ry) * sc, rw * sc, rh * sc);
      ctx.restore();
    });
    put(landed && Math.floor(lt * 4) % 2 === 0 ? 'payline_1' : 'payline_0', MX + P.pay_line[0], MY + P.pay_line[1]);
    if (landed) put('num_' + Math.min(14, Math.max(2, n)), MX + P.number[0], MY + P.number[1]);
    P.bulbs.forEach(([bx, by], j) => put(landed ? ((j + Math.floor(lt * 6)) % 2 ? 'bulb_on' : 'bulb_dim') : (j % 3 === Math.floor(t * 12) % 3 ? 'bulb_on' : 'bulb_off'), MX + bx, MY + by));
    const lv = still ? 0 : [0, 1, 2, 1, 0][Math.min(4, Math.floor(t / 0.1))];
    put('lever_' + lv, MX + P.lever[0], MY + P.lever[1]);
    put(landed && lt < 1.6 ? 'bell_' + (1 + Math.floor(lt * 8) % 2) : 'bell_0', MX + P.bell[0], MY + P.bell[1]);
    // the prize slides up out of the tray, from behind the lip
    const [tx, ty, tw, th] = P.tray_inside;
    if (landed) {
      const pr = 'sym_' + prizeFor(n), r = F[pr], u = still ? 1 : Math.min(1, Math.max(0, (lt - 0.3) / 0.6)), py = MY + ty + th - (th + 2) * (1 - Math.pow(1 - u, 3));
      ctx.save(); ctx.beginPath(); ctx.rect((MX + tx) * sc, (MY + ty - 12) * sc, tw * sc, (th + 12) * sc); ctx.clip(); put(pr, MX + tx + (tw - r[2]) / 2, py); ctx.restore();
    }
    put('slot_tray_lip', MX + P.slot_tray_lip[0], MY + P.slot_tray_lip[1]);
    // coins over the lip, bouncing on the floor; confetti in the spark colour
    for (const c of coins) {
      if (!still) { c.vy += 160 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.y > H - 10) { c.y = H - 10; c.vy *= -0.45; c.vx *= 0.7; c.bounce++; } c.f += dt * (c.bounce > 2 ? 0 : 10); }
      put('coin_' + (Math.floor(c.f) % 4), c.x - 4, still ? H - 10 : c.y - 4);
    }
    for (const q of confetti) {
      if (!still) { q.y += q.vy * dt; q.x += q.vx * dt + Math.sin(t * 3 + q.w) * 0.3; }
      if (q.y < H && q.y > -4) ctx.drawImage(conf[q.k], Math.round(q.x) * sc, Math.round(still ? (q.w * 30) % H : q.y) * sc, 3 * sc, 3 * sc);
    }
    if (landed && !wordsShown && lt > (still ? 0.2 : 0.5)) { wordsShown = true; words.classList.add('on'); }
    if (!closed) raf = tick(frame);
  }
  raf = tick(frame);
  return new Promise(res => {
    const close = () => { if (closed) return; closed = true; untick(raf); ov.classList.add('out'); setTimeout(() => { ov.remove(); res(true); }, 250); };
    const skip = () => { if (landedAt == null) { t = still ? 1.4 : LAND; reels.forEach(r => { r.t0 = 0; r.t1 = 0; }); } else if (wordsShown) close(); else { t = landedAt + 0.6; } };
    ov.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); skip(); });
    if (o.autoClose !== false) setTimeout(close, o.autoClose || 12000);
    ov._close = close; ov._skip = skip;
  });
}
