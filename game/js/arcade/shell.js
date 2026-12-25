// The cabinet: a game's 160x200 screen inside a pixel arcade cabinet, with the start, the pause, leaving, the game-over card and the
// three letters for a new top score. It knows nothing about the rest of the game: whoever opens it hands it the sounds, the top score and
// what to do with a score. Rafferty 2026-12-24. How a game plugs in: README.md next to the test page.
//   (a game with more than one board, a song each say: play's o.boards(key) hands back { name, score }; the game calls o.board(key) when one's picked, o.board(key, true) only to look; done's fourth word is the key)
//   const R = await play(GAME, { root, top: { name: 'GMA', score: 2500 }, letters: 'YOU', sfx, still, level, ctx, hush, done(score, beat, name) })
//   R = { plays, best, beat, name }
export const W = 160, H = 200, INK = '#2b2340';
export const FONT = 'SlumPixel, monospace';

// ---------------------------------------------------------------- words, dot by dot. The game's own font lands exactly on the dots at 16 px,
// but a canvas smudges its edges, so each string is baked once with hard ones. y is the top of a capital letter
const baked = new Map();
export function bake(str, col = '#fff') {
  const key = col + '|' + str; let c = baked.get(key); if (c) return c; if (baked.size > 500) baked.clear();
  // drawn eight times as big, then the middle of each dot is read
  c = document.createElement('canvas'); let x = c.getContext('2d', { willReadFrequently: true }); x.font = '128px ' + FONT; const w = Math.max(1, Math.ceil(x.measureText(str).width / 8) + 1), N = w * 8;
  c.width = N; c.height = 96; x = c.getContext('2d', { willReadFrequently: true }); x.font = '128px ' + FONT; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(str, 0, 72); const a = x.getImageData(0, 0, N, 96).data;
  c.width = w; c.height = 12; const d = x.createImageData(w, 12); for (let j = 0; j < 12; j++) for (let i = 0; i < w; i++) if (a[((j * 8 + 4) * N + i * 8 + 4) * 4 + 3] > 110) d.data.fill(255, (j * w + i) * 4, (j * w + i) * 4 + 4); x.putImageData(d, 0, 0);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, w, 12); if (fontIn()) baked.set(key, c); return c;
}
const fontIn = () => { try { return document.fonts.check('16px SlumPixel'); } catch (e) { return true; } };
export const textW = (str, o = {}) => (bake(String(str)).width - 1) * (o.sx || o.size || 1);
// o: align 'left' | 'center' | 'right', size (whole numbers), sx / sy (wider or taller on its own), shadow, outline (colours)
export function text(g, str, x, y, col = '#fff', o = {}) {
  str = String(str); let sx = o.sx || o.size || 1; if (o.align === 'center') while (sx > 1 && textW(str, { sx }) > W - 6) sx = Math.max(1, sx - 1);      // too wide for the glass: narrower, just as tall
  const sy = o.sy || o.size || 1, w = textW(str, { sx }), X = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x), Y = Math.round(y) - sy, sm = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false; const put = (c, dx, dy) => { const b = bake(str, c); g.drawImage(b, 0, 0, b.width, 12, X + dx, Y + dy, b.width * sx, 12 * sy); };
  if (o.outline) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) put(o.outline, a, b); if (o.shadow) put(o.shadow, 0, sy); put(col, 0, 0); g.imageSmoothingEnabled = sm; return w;
}
export const fmt = n => Math.max(0, Math.floor(n || 0)).toLocaleString('en-US');
export function dice(seed) { let a = (seed >>> 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a little picture from rows of letters: sprite(['.aa.', 'abba'], { a: '#fff', b: '#000' }) -> a canvas (a dot or a space is see-through)
export function sprite(rows, pal) { const c = document.createElement('canvas'); c.width = Math.max(...rows.map(r => r.length)); c.height = rows.length; const x = c.getContext('2d'); rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (pal[r[i]]) { x.fillStyle = pal[r[i]]; x.fillRect(i, j, 1, 1); } }); return c; }

// ---------------------------------------------------------------- a song that keeps time. time() is where it is in seconds, right as heard. With no sound
// (tests, or Music at 0) it's a quiet clock that moves with step(), so the game plays exactly the same
export function makeSong(url, env) {
  const s = { ready: null, on: false, at: 0, src: null, t0: 0, buf: null, real: false, len: 0 };
  s.ready = (async () => { const c = env.ctx && env.ctx(); if (!c || env.test) return; try { const r = await fetch(url), b = await r.arrayBuffer(); s.buf = await new Promise((ok, no) => { const p = c.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); }); s.len = s.buf.duration; } catch (e) { s.buf = null; } })();
  const lv = () => env.level ? env.level('music') : 1;
  s.play = (from = 0) => { s.stop(); s.at = from; s.on = true; const c = env.ctx && env.ctx(); s.real = !!(s.buf && c && c.state === 'running' && lv() > 0); if (!s.real) return;
    const n = s.src = c.createBufferSource(), g = s.g = c.createGain(); n.buffer = s.buf; g.gain.value = lv(); n.connect(g); g.connect(c.destination); s.t0 = c.currentTime + .06; n.start(s.t0, from); };
  s.time = () => { if (!s.on || !s.real) return s.at; const c = env.ctx(); return Math.max(s.at, s.at + c.currentTime - s.t0 - (c.outputLatency || c.baseLatency || 0)); };
  s.tick = dt => { if (s.on && !s.real) s.at += dt; };
  s.pause = () => { if (!s.on) return; const t = s.time(); s.stop(); s.at = t; };
  s.resume = () => { if (!s.on) s.play(s.at); };
  s.stop = () => { if (s.src) { try { s.src.stop(); } catch (e) {} s.src = null; } s.on = false; };
  return s;
}

// ---------------------------------------------------------------- the cabinet's own picture
const shade = (hex, a) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(a > 0 ? v + (255 - v) * a : v * (1 + a)))); return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => f(v).toString(16).padStart(2, '0')).join(''); };
export { shade };
export const LOOK = { body: '#3d62c8', trim: '#ffce3c', sign: '#241c52', letters: '#fff4b0', glow: '#ff5a8c' };
export const lookOf = G => Object.assign({}, LOOK, G.look || {});
// a cabinet's sign, lit or dark, any size. The same one hangs on the small cabinet in the room
export function sign(g, G, x, y, w, h, on = true) {
  const L = lookOf(G); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = on ? L.sign : shade(L.sign, -.45); g.fillRect(x, y, w, h);
  if (L.art) { g.translate(x, y); L.art(g, w, h, on); g.translate(-x, -y); }
  if (h >= 14 && !L.lettered) { const n = (L.name || G.name).toUpperCase(), big = textW(n, { size: 2 }) <= w - 8; text(g, n, x + w / 2, y + Math.round((h - 16) / 2), on ? L.letters : shade(L.letters, -.6), { align: 'center', sx: big ? 2 : 1, sy: 2, outline: shade(L.sign, -.55), shadow: on ? L.glow : null }); }
  g.restore();
}
const CSS = `.arc{position:absolute;inset:0;z-index:60;background:#120d22;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;font-family:${FONT};font-size:21.333px;color:#fff}
.arc>canvas{position:absolute;left:0;top:0;image-rendering:pixelated;touch-action:none}.arc.in{animation:arcin .22s ease-out}@keyframes arcin{from{transform:scale(1.12);opacity:0}}
.arc *{box-sizing:border-box}.arc button{font:inherit;color:${INK};border:3px solid ${INK};border-radius:8px;background:#fdf3d8;min-height:46px;min-width:46px;padding:4px 12px 2px;box-shadow:0 3px 0 ${INK};touch-action:manipulation;line-height:1}
.arc button:active{transform:translateY(2px);box-shadow:0 1px 0 ${INK}}.arc .arc-t{position:absolute;top:calc(4px + env(safe-area-inset-top))}.arc-back{left:8px}.arc-pause{right:8px}
.arc-card{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;background:rgba(14,9,32,.86);padding:8px 10px}.arc-card h3{margin:0;font-size:32px;font-weight:400;line-height:1;color:#ffce3c}.arc-card.see{background:none;justify-content:flex-end}
.arc-card p{margin:0;line-height:1.05;max-width:300px}.arc-card .big{font-size:48px;line-height:1}.arc-card .dim{color:#b9b0dc}.arc-card .go{background:#f5c542;min-width:200px;min-height:52px;font-size:26.667px}.arc-card .hot{color:#ff9a4a}
.arc-abc{display:flex;gap:12px}.arc-abc div{display:flex;flex-direction:column;align-items:center;gap:4px}.arc-abc b{font-weight:400;font-size:64px;line-height:52px;height:52px;width:60px;color:#fff4b0}.arc-abc button{width:60px;min-height:48px;padding:0}`;
export const WORDS = { leave: 'Leave', start: 'Tap to start', ready: 'READY', paused: 'Paused', keep: 'Keep playing', again: 'Start over', over: 'GAME OVER', more: 'Play again', done: 'Done', score: 'Your score', top: 'Top score', beat: 'NEW TOP SCORE!', letters: 'Put your letters up', ok: 'That\'s me', shy: 'Pick different letters' };
const NOT = /ASS|FUK|FUC|FCK|SHT|TIT|CUM|SEX|KKK|FAG|DIK|DIC|COK|COC|CNT|KUM|NIG|JIZ|GAY|HOR|WTF|PIS|POO|PEE|VAG|ANL|NAZ|JEW|FAT/;
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let open = null;                        // one at a time
export const isOpen = () => !!open;
export async function play(G, o = {}) {
  if (open) return null; const root = o.root || document.body, T = Object.assign({}, WORDS, o.words || {}), sfx = o.sfx || (() => {}), still = !!o.still, L = lookOf(G), top = Object.assign({ name: 'GMA', score: 0 }, o.top || {});
  if (!document.getElementById('arcCss')) { const s = document.createElement('style'); s.id = 'arcCss'; s.textContent = CSS; document.head.appendChild(s); }
  try { await document.fonts.load('16px SlumPixel'); } catch (e) {}
  if (G.load) try { await G.load(); } catch (e) { console.error('cabinet', e); }
  const el = document.createElement('div'); el.className = 'arc' + (still ? '' : ' in'); el.innerHTML = `<canvas></canvas><button class="arc-t arc-back">&#9664; ${esc(T.leave)}</button><button class="arc-t arc-pause" aria-label="Pause">II</button><div class="arc-card hidden"></div>`; root.appendChild(el);
  const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), card = el.querySelector('.arc-card'), pauseB = el.querySelector('.arc-pause'), scr = document.createElement('canvas'); scr.width = W; scr.height = H; const g = scr.getContext('2d', { willReadFrequently: !!o.test }); g.imageSmoothingEnabled = false;
  const pads = Array.isArray(G.pads) ? G.pads : Array.from({ length: G.pads || 0 }, () => ({})), R = { plays: 0, best: 0, beat: false, name: null }, board = (k, look) => { const b = o.boards && o.boards(k); if (b && !look) { R.board = k; top.name = b.name; top.score = b.score; } return b || null; }, songs = [], fingers = new Map();
  let st = 'title', t = 0, wait = 0, M = null, back = null, glass = null, lean = [0, 0], over = 0, stop = false, hold = 0;

  // ---- how it all fits: whole phone dots for every game dot, room for a thumb under the screen, and nothing to touch in the bottom 90
  const layout = () => {
    const w = el.clientWidth || 390, h = el.clientHeight || 844, dpr = o.dpr || window.devicePixelRatio || 1, bar = pauseB.offsetTop + 50; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    const k = Math.max(1, Math.floor(Math.min((w - 14) * dpr / W, (h - bar - 90 - 64) * dpr / 244))), u = k / dpr, cw = Math.floor(cv.width / k), ch = Math.ceil(cv.height / k), x0 = Math.floor((cw - W) / 2), y1 = Math.ceil(bar / u), low = Math.floor((h - 90) / u), spare = Math.max(0, low - y1 - 244 - Math.round(64 / u)), mh = 24 + Math.min(10, Math.floor(spare / 5));
    M = { k, u, cw, ch, x0, sign: y1, mh, hud: y1 + mh, y0: y1 + mh + 14, low }; M.panel = M.y0 + H + 5; back = paint(); glass = shine();
    Object.assign(card.style, { left: x0 * u + 'px', top: M.y0 * u + 'px', width: W * u + 'px', height: H * u + 'px' });
  };
  const big = f => { const c = document.createElement('canvas'); c.width = M.cw; c.height = M.ch; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; f(x, (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); }); return c; };
  const paint = () => big((x, B) => {
    const { cw, ch, x0, y0, panel, low } = M, a = Math.max(0, x0 - 9), z = Math.min(cw, x0 + W + 9), d = shade(L.body, -.35), l = shade(L.body, .3);
    B(0, 0, cw, ch, '#17102c'); for (let i = 0; i < cw; i += 14) for (let j = 0; j < M.sign; j += 12) B(i + (j % 24 ? 7 : 0), j + 4, 1, 1, '#33265c');                                                       // the back room behind it
    B(a - 1, M.sign - 3, z - a + 2, ch, INK); B(a, M.sign - 2, z - a, ch, L.body); B(a, M.sign - 2, 2, ch, l); B(z - 2, M.sign - 2, 2, ch, d); B(a, M.sign - 2, z - a, 1, l);
    B(x0 - 3, M.sign, W + 6, M.mh - 2, INK); B(x0 - 2, M.sign + 1, W + 4, M.mh - 4, L.trim); sign(x, G, x0 - 1, M.sign + 2, W + 2, M.mh - 6, true);
    B(x0 - 3, M.hud - 1, W + 6, 15 + H + 4, INK); B(x0 - 2, M.hud, W + 4, 14, '#120d22'); B(x0 - 2, y0 - 2, W + 4, H + 4, '#0a0714'); B(x0 - 2, y0 + H + 1, W + 4, 1, '#3a3060');
    // the control panel, sloping toward you
    B(a, panel, z - a, low - panel, shade(L.body, -.12)); B(a, panel, z - a, 2, l); B(a, low - 3, z - a, 3, d); for (const [i, j] of [[a + 4, panel + 5], [z - 6, panel + 5], [a + 4, low - 8], [z - 6, low - 8]]) { B(i, j, 2, 2, d); B(i, j, 1, 1, l); }
    B(a, low, z - a, 2, L.trim); B(a, low + 2, z - a, ch - low, d); const q = Math.round(cw / 2); B(q - 25, low + 8, 50, ch, INK); B(q - 24, low + 9, 48, ch, '#3b3650'); B(q - 24, low + 9, 48, 1, '#6d6688');                 // the coin door
    for (const s of [-14, 6]) { B(q + s, low + 14, 9, 13, INK); B(q + s + 1, low + 15, 7, 11, '#ff8a3c'); B(q + s + 1, low + 15, 7, 2, '#ffc86a'); B(q + s + 4, low + 18, 1, 6, INK); }
    if (G.stick) { const c = Math.round((panel + low) / 2) + 6; B(q - 11, c, 22, 6, INK); B(q - 10, c + 1, 20, 3, '#4a4462'); }
  });
  const shine = () => { const c = document.createElement('canvas'), k = M.k; c.width = W * k; c.height = H * k; const x = c.getContext('2d'); if (k > 2) { x.fillStyle = 'rgba(8,4,24,.10)'; for (let j = 0; j < H; j++) x.fillRect(0, j * k + k - 1, W * k, 1); }      // the glass: faint lines, round corners, a little light
    x.fillStyle = 'rgba(255,255,255,.035)'; x.beginPath(); x.moveTo(W * k * .62, 0); x.lineTo(W * k * .86, 0); x.lineTo(W * k * .4, H * k); x.lineTo(W * k * .16, H * k); x.fill(); x.fillStyle = '#0a0714'; for (const [i, j, w] of [[0, 0, 3], [0, 1, 1], [0, 2, 1]]) for (const fx of [0, 1]) for (const fy of [0, 1]) x.fillRect((fx ? W - i - w : i) * k, (fy ? H - 1 - j : j) * k, w * k, k); return c; };
  const padX = i => M.x0 - 4 + (W + 8) / pads.length * i, padAt = x => pads.length ? Math.max(0, Math.min(pads.length - 1, Math.floor((x + 4) / (W + 8) * pads.length))) : -1;
  const draw = () => {
    const { k, x0, y0 } = M; ctx.imageSmoothingEnabled = false; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(back, 0, 0, M.cw * k, M.ch * k); ctx.setTransform(k, 0, 0, k, 0, 0);
    const sc = st === 'title' ? 0 : G.score || 0, tp = Math.max(top.score, 0), y = M.hud + 3; text(ctx, fmt(sc), x0 + 2, y, sc > tp && tp ? '#ffce3c' : '#fff'); text(ctx, `${top.name} ${fmt(tp)}`, x0 + W - 2, y, '#ff9ac0', { align: 'right' });
    if (st !== 'title') { if (G.clock != null) text(ctx, Math.max(0, Math.ceil(G.clock)), x0 + W / 2 - 6, y, G.clock < 6 ? '#ff7a6a' : '#8fe8ff', { align: 'center' }); else if (G.lives != null) for (let i = 0; i < Math.min(5, G.lives); i++) { ctx.fillStyle = '#ff6a8a'; const q = x0 + 62 + i * 8; ctx.fillRect(q, y + 1, 2, 2); ctx.fillRect(q + 3, y + 1, 2, 2); ctx.fillRect(q, y + 3, 5, 1); ctx.fillRect(q + 1, y + 4, 3, 1); ctx.fillRect(q + 2, y + 5, 1, 1); } }
    // the picture on the tube
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false; if (st === 'title') title(); else { G.draw(g); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; if (st === 'ready') text(g, T.ready, W / 2, 84, '#fff4b0', { align: 'center', size: 2, outline: INK }); }
    const on = still ? 1 : Math.min(1, t / .25); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    if (st === 'title' && on < 1) { ctx.fillStyle = '#0a0714'; ctx.fillRect(x0 * k, y0 * k, W * k, H * k); const h = Math.max(2, Math.round(H * on)); ctx.drawImage(scr, x0 * k, Math.round((y0 + (H - h) / 2) * k), W * k, h * k); } else ctx.drawImage(scr, x0 * k, y0 * k, W * k, H * k);
    ctx.drawImage(glass, x0 * k, y0 * k); ctx.setTransform(k, 0, 0, k, 0, 0); hands();
  };
  const hands = () => {                 // what the thumb is on: the big buttons, or the stick
    const { panel, low } = M, B = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a), Math.round(b), Math.round(w), Math.round(h)); }, down = new Set([...fingers.values()].map(f => f.pad));
    if (pads.length) { const w = (W + 8) / pads.length, s = Math.min(w - 8, low - panel - 18, 46), c = Math.round((panel + low) / 2);
      pads.forEach((p, i) => { const x = Math.round(padX(i) + w / 2), r = Math.round(s / 2), on = down.has(i) && st === 'play', y = c + (on ? 2 : 0), col = p.color || [L.trim, L.glow, '#58d0f0', '#7be07a'][i % 4], q = Math.round(r * .35);
        const disc = (cx, cy, R, C) => { B(cx - R + q, cy - R * .8, 2 * (R - q), R * 1.6, C); B(cx - R, cy - R * .8 + q, 2 * R, R * 1.6 - 2 * q, C); B(cx - R + q / 2, cy - R * .8 + q / 2, 2 * R - q, R * 1.6 - q, C); };
        disc(x, c + 4, r + 2, INK); disc(x, c + 3, r, shade(col, -.45)); disc(x, y - 1, r, on ? shade(col, .25) : col); B(x - r * .5, y - r * .62, r * .7, 2, shade(col, .55)); if (p.label) text(ctx, p.label, x, y - 5, INK, { align: 'center', size: p.label.length < 3 && s > 30 ? 2 : 1 }); }); }
    else if (G.stick) { const q = Math.round(M.cw / 2), c = Math.round((panel + low) / 2) + 6, x = q + Math.round(lean[0] * 9), y = c - 18 + Math.round(Math.abs(lean[0]) * 3); for (let i = 0; i <= 14; i++) B(q + (x - q) * i / 14 - 2, c + 2 - (c - y) * i / 14, 4, 2, i % 14 ? '#c8c8dc' : INK); B(x - 6, y - 8, 12, 12, INK); B(x - 7, y - 6, 14, 8, INK); B(x - 5, y - 7, 10, 10, L.glow); B(x - 6, y - 5, 12, 6, L.glow); B(x - 4, y - 6, 4, 2, shade(L.glow, .55)); }
  };
  // the first picture: its own, or the sign's colours with stars going by
  const title = () => {
    if (G.title) G.title(g, t); else { g.fillStyle = '#0d0a20'; g.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { g.fillStyle = i % 3 ? '#3a3070' : '#7a6ac0'; g.fillRect((i * 53) % W, (i * 37 + (still ? 0 : t * (6 + i % 5 * 4))) % H, 1, 1); } const w = textW(G.name.toUpperCase(), { size: 2 }) < 150; text(g, G.name.toUpperCase(), 80, 36, L.letters, { align: 'center', sx: w ? 2 : 1, sy: 2, shadow: L.glow }); }
    const y = G.titleY || 112; if (!G.plain) { text(g, T.top.toUpperCase(), 80, y, '#ff9ac0', { align: 'center', outline: '#0d0a20' }); text(g, `${top.name}  ${fmt(top.score)}`, 80, y + 12, '#fff', { align: 'center', outline: '#0d0a20' }); }
    lines(G.how || '', 148).forEach((s, i) => text(g, s, 80, y + 32 + i * 11, '#cfc6f4', { align: 'center', outline: '#0d0a20' })); if (still || t % 1.1 < .75) text(g, T.start.toUpperCase(), 80, 182, '#ffce3c', { align: 'center', outline: '#0d0a20' });
  };
  const lines = (s, w) => { const out = []; let c = ''; for (const q of s.split(' ')) { const n = c ? c + ' ' + q : q; if (textW(n) > w && c) { out.push(c); c = q; } else c = n; } if (c) out.push(c); return out; };

  // ---- the cards
  const show = (html, taps) => { card.innerHTML = html; card.classList.remove('hidden'); card.style.display = ''; for (const k in taps) { const b = card.querySelector('.' + k); if (b) b.onclick = taps[k]; } };
  const hide = () => { card.style.display = 'none'; card.classList.add('hidden'); };
  const begin = () => {
    hide(); for (const s of songs.splice(0)) s.stop(); fingers.clear(); lean = [0, 0]; R.plays++; over = 0; const seed = o.seed != null ? o.seed + R.plays : (Math.random() * 1e9) | 0;
    G.score = 0; G.over = false; G.start(g, W, H, { rnd: dice(seed), still, stage: o.stage || 1, top: top.score, test: !!o.test, set: o.set || {}, text, board, sfx: (n, q) => sfx(n, q), song: u => { const s = makeSong(u, o); songs.push(s); return s; } });
    st = 'ready'; wait = still ? .7 : .9; sfx('coin_drop');
  };
  const pause = () => { if (st !== 'play' && st !== 'ready') return; st = 'paused'; fingers.clear(); for (const s of songs) s.pause(); if (G.pause) G.pause(true); sfx('flip', { vol: .5 }); show(`<h3>${esc(T.paused)}</h3><button class="go a">${esc(T.keep)}</button><button class="b">${esc(T.again)}</button><button class="c">${esc(T.leave)}</button>`, { a: resume, b: begin, c: leave }); };
  const resume = () => { hide(); st = 'ready'; wait = .7; sfx('tick'); };
  const ended = () => {
    const s = Math.floor(G.score || 0), beat = s > top.score; R.best = Math.max(R.best, s); st = 'over'; for (const q of songs) q.stop(); if (beat) return letters(s); if (o.done) o.done(s, false, null, R.board); after(s, false);
  };
  const after = (s, beat) => { const line = beat ? o.beatLine || '' : G.overLine || ''; show(`<h3>${esc(beat ? T.beat : T.over)}</h3>${line ? `<p class="${beat ? 'hot' : 'dim'}">${esc(line)}</p>` : ''}<p class="dim">${esc(T.score)}</p><p class="big">${fmt(s)}</p>${beat ? '' : `<p class="dim">${esc(T.top)}: ${esc(top.name)} ${fmt(top.score)}</p>`}<button class="go a">${esc(T.more)}</button><button class="c">${esc(T.done)}</button>`, { a: begin, c: leave }); };
  const letters = s => {
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', n = (/^[A-Z]{3}$/.test(o.letters || '') ? o.letters : 'YOU').split(''); sfx(o.winSound || 'jackpot'); if (o.party) o.party();
    show(`<h3>${esc(T.beat)}</h3><p class="big">${fmt(s)}</p><p class="dim say">${esc(T.letters)}</p><div class="arc-abc">${[0, 1, 2].map(i => `<div><button data-i="${i}" data-d="1" aria-label="up">&#9650;</button><b>${n[i]}</b><button data-i="${i}" data-d="-1" aria-label="down">&#9660;</button></div>`).join('')}</div><button class="go a">${esc(T.ok)}</button>`, { a: () => {
      const w = n.join(''); if (NOT.test(w)) { sfx('nope'); card.querySelector('.say').textContent = T.shy; return; } sfx('stamp'); top.name = R.name = o.letters = w; top.score = s; R.beat = true; if (o.done) o.done(s, true, w, R.board); after(s, true);
    } });
    const B = [...card.querySelectorAll('.arc-abc b')]; let run = 0; const turn = (i, d) => { n[i] = A[(A.indexOf(n[i]) + d + 26) % 26]; B[i].textContent = n[i]; sfx('tick', { vol: .5 }); }, end = () => { clearInterval(run); clearTimeout(run); run = 0; };
    card.querySelectorAll('.arc-abc button').forEach(b => { b.onpointerdown = e => { e.preventDefault(); end(); const i = +b.dataset.i, d = +b.dataset.d; turn(i, d); run = setTimeout(() => { run = setInterval(() => { if (!b.isConnected) return end(); turn(i, d); }, 110); }, 380); }; b.onpointerup = b.onpointerleave = b.onpointercancel = end; });
  };

  // ---- the thumb. x, y in game dots; y runs past 200 onto the control panel, where the thumb doesn't cover anything
  const spot = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / M.u - M.x0, (e.clientY - r.top) / M.u - M.y0, r.bottom - e.clientY]; };
  const tell = (kind, x, y, pad, id) => { if (G.touch) try { G.touch(kind, x, y, pad, id); } catch (e) { console.error('cabinet', e); } };
  const down = e => {
    if (e.target !== cv) return; e.preventDefault(); if (o.wake) o.wake(); const [x, y, up] = spot(e); if (st === 'title') { if (t > .35) begin(); return; } if (st !== 'play' || up < 90 || y < -14) return;
    const f = { x, y, x0: x, pad: padAt(x) }; fingers.set(e.pointerId, f); try { cv.setPointerCapture(e.pointerId); } catch (q) {} tell('down', x, y, f.pad, e.pointerId);
  };
  const move = e => { const f = fingers.get(e.pointerId); if (!f || st !== 'play') return; const [x, y] = spot(e); f.x = x; f.y = y; lean[0] = Math.max(-1, Math.min(1, (x - f.x0) / 24)); tell('move', x, y, f.pad, e.pointerId); };
  const up = e => { const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); lean = [0, 0]; if (st === 'play') { const [x, y] = spot(e); tell('up', x, y, f.pad, e.pointerId); } };
  const KEY = { ArrowLeft: 0, a: 0, ArrowRight: 1, d: 1, ArrowUp: 2, w: 2, ArrowDown: 3, s: 3, ' ': 4 };
  const key = (e, on) => { if (e.key === 'Escape' && on) return st === 'play' ? pause() : leave(); if (!(e.key in KEY) || e.repeat) return; if (on && st === 'title' && e.key === ' ') return begin(); if (st !== 'play') return; e.preventDefault(); if (G.key) return G.key(['left', 'right', 'up', 'down', 'fire'][KEY[e.key]], on);
    if (pads.length && KEY[e.key] < 2) { const i = KEY[e.key] ? pads.length - 1 : 0, id = 'k' + i, x = padX(i) - M.x0 + (W + 8) / pads.length / 2; if (on) fingers.set(id, { x, y: 230, x0: x, pad: i }); else fingers.delete(id); tell(on ? 'down' : 'up', x, 230, i, id); } }, kd = e => key(e, true), ku = e => key(e, false);
  const away = () => { if (document.hidden) pause(); };

  let last = performance.now(), res; const end = new Promise(r => { res = r; });
  const leave = () => { if (stop) return; stop = true; sfx('tick', { vol: .5 }); for (const s of songs) s.stop(); if (G.stop) try { G.stop(); } catch (e) {} for (const [n, f] of [['keydown', kd], ['keyup', ku], ['resize', layout]]) window.removeEventListener(n, f); document.removeEventListener('visibilitychange', away); el.remove(); if (o.hush && G.song) o.hush(false); open = null; res(R); };
  // one moment of it. dt never more than a thirtieth of a second, however slow the phone is
  const tick = dt => {
    t += dt; if (st === 'ready') { if ((wait -= dt) <= 0) { st = 'play'; for (const s of songs) if (!s.on && s.at) s.resume(); if (G.pause) G.pause(false); } return; }
    if (st === 'play') { for (let left = Math.min(.1, dt); left > 1e-4; left -= 1 / 30) { const q = Math.min(left, 1 / 30); for (const s of songs) s.tick(q); if (o.bot) o.bot(G, q); G.step(q); if (G.over) { st = 'end'; hold = G.overSecs || .9; fingers.clear(); lean = [0, 0]; for (const s of songs) s.pause(); sfx(G.overSound || 'whoomp'); break; } } }
    else if (st === 'end') { if (G.after) G.after(dt); if ((hold -= dt) <= 0) ended(); }
  };
  const loop = now => { if (stop) return; if (!el.isConnected) return leave(); const dt = Math.max(0, Math.min(.25, (now - last) / 1000)); last = now; try { if (!window.__freeze) tick(dt); draw(); } catch (e) { console.error('cabinet', e); if (window.__errs) window.__errs.push(String(e && e.stack || e)); leave(); return; } next(loop); };
  const next = o.test ? f => { let d = false; const q = () => { if (!d) { d = true; f(performance.now()); } }; requestAnimationFrame(q); setTimeout(q, 34); } : f => requestAnimationFrame(f);      // (tests don't always get frames)
  open = { el, pause, leave, begin, tick, draw, get state() { return st; }, G, tell, M: () => M, ended, top, screen: scr }; el.arc = open;
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('resize', layout); document.addEventListener('visibilitychange', away);
  el.querySelector('.arc-back').onclick = leave; pauseB.onclick = pause; hide(); if (o.hush && G.song) o.hush(true); layout(); next(loop); return end;
}
export const now = () => open;

// ---------------------------------------------------------------- the pretend player: a whole run with no pictures, as fast as it goes. bot(G, dt, rnd) works the game through G.touch
export function run(G, bot, o = {}) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), songs = [], rnd = dice((o.seed || 1) * 7919), seen = {}; G.score = 0; G.over = false;
  G.start(g, W, H, { rnd: dice(o.seed || 1), still: false, stage: o.stage || 1, top: o.top || 0, test: true, set: o.set || {}, text, sfx: n => { seen[n] = (seen[n] || 0) + 1; }, song: u => { const s = makeSong(u, { test: true }); songs.push(s); return s; } });
  let t = 0; const max = o.max || 900; while (!G.over && t < max) { const dt = 1 / 60; for (const s of songs) s.tick(dt); bot(G, dt, rnd, t); G.step(dt); if (o.draw && Math.floor(t * 60) % 30 === 0) G.draw(g); t += dt; }
  if (G.stop) G.stop(); return { secs: Math.round(t * 10) / 10, score: Math.floor(G.score), over: G.over, sounds: seen };
}
