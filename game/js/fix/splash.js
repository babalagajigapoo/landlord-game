// Kip, round 5 (honor) step 4: the Babalaga Games splash for a phone held upright (HONOR.md section 6, Kelly: "I want a mobile friendly
// version of the one made for the rocks have eyes"). Follows rock-game/scripts/studio_splash.gd: the paper rocket on its craft stick
// pushed in by hand along its slant from behind the cardboard, cotton-wool smoke, the hung foil star, BABALAGA GAMES hopping in one
// cut-out letter at a time, all under the desk lamp, 10 photos a second with fresh grain, a nudge now and then and one table knock.
// Upright: the middle strip of the set, the rocket a little smaller, BABALAGA and GAMES on two rows of the cardboard.
// Shorter than the rock game's (about 3.9 s in all, never more than 4), only when the game opens (never in a test), tap to skip straight
// to the lamp going off. Silent: a phone page can't play sound before the first tap.
// The pictures are the rock game's own (assets/splash, cut down by kip/splash_prep.py).

const A = 'assets/splash/', X0 = 440;                  // the cut-down backdrop and stage start at world x 440
const BEAT = 0.1, FADE_IN = 0.2, OFF = 3.3, DARK = 0.25, OUT = 0.3;
const CX = 770, VIEW_W = 420, FH = 900;               // the strip the phone shows (world units), centred on CX
const REST = [790, 290], RK = 0.78, TILT = 0.5061455, DOWN = [-0.4848096, 0.8746197], ACROSS = [0.8746197, 0.4848096];
const ROCKET_ANCHOR = [150, 250], ROCKET_K = 1.3, STICK_W = 64, STICK_TOP = 30, FLAME_ANCHOR = [65, 6], FLAME_AT = 93, SCREEN_AT = [0, 4];
const FLIGHT = [0.13, 0.31, 0.345, 0.325, 0.53, 0.69, 0.81, 0.90, 0.955], FLY_FROM = 650, BOB = [-11, 5, -2];
const FLY_B = 2, LOCK_B = 11;
const SMOKE_CELL = 190, SMOKE_L = [294, 334, 378, 424, 474], SMOKE_N = [-12, -19, -26, -32, -36], FLAME_TIP = 260;
const CLOUDS = [['cloud_4', 560, 520], ['cloud_1', 905, 395], ['cloud_2', 640, 150]], TAKES = 3;
const HANG = [640, 44], HANG_LEN = 132;
const CELL = [124, 150], LX = [352, 424, 496, 568, 632, 696, 769, 842, 950, 1024, 1112, 1191, 1251], LK = 0.62;
const ROW_Y = [718, 832], LAND = [14, 15, 16, 17, 18, 19, 20, 21, 23, 24, 25, 26, 27];
const KNOCK_B = 13, KNOCK = [-4, 2], DRAWINGS = 40;
const rand = n => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };

let started = false;
const pic = n => new Promise(res => { const i = new Image(); i.onload = () => res([n, i]); i.onerror = () => res([n, null]); i.src = A + n + (n === 'backdrop' ? '.jpg' : '.png'); });
const NAMES = ['backdrop', 'stage', 'rocket', 'rocket_shadow', 'stick', 'flame_0', 'flame_1', 'flame_2', 'screen_0', 'screen_1', 'letters', 'letters_shadow',
  'light', 'smoke', 'hang_star', 'hang_star_shadow', 'hang_tape', 'grain_0', 'grain_1', 'grain_2', 'dust', 'cloud_4', 'cloud_1', 'cloud_2'];

// where each letter sits (world units): BABALAGA on the first row, GAMES on the second, each row centred on the strip
function letterSpots() {
  const mid1 = (LX[0] + LX[7]) / 2, mid2 = (LX[8] + LX[12]) / 2;
  return LX.map((x, i) => i < 8 ? [CX + (x - mid1) * LK, ROW_Y[0]] : [CX + (x - mid2) * LK, ROW_Y[1]]);
}
const slantAt = b => b >= LOCK_B ? (BOB[b - LOCK_B] || 0) : b >= FLY_B ? (1 - FLIGHT[Math.min(FLIGHT.length - 1, b - FLY_B)]) * FLY_FROM : FLY_FROM;

// play it: resolves when it's gone (at once if it can't play). o.at: hold at that time (test pictures)
export let done = Promise.resolve(false);           // the opening waits for this
export function play(o = {}) {
  if (started && !o.again) return done; started = true;
  return (done = new Promise(async fin => {
    // the pictures first: the boot screen stays up meanwhile; a slow phone (over 2.5 s) gets no splash
    let IM = null, gone = false;
    const late = setTimeout(() => { if (!IM) { gone = true; fin(false); } }, 2500);
    const got = await Promise.all(NAMES.map(pic)); clearTimeout(late); if (gone) return;
    if (got.some(([, i]) => !i) || !document.body) return fin(false);
    IM = Object.fromEntries(got);
    const ov = document.createElement('div'); ov.id = 'bgsplash';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#000;touch-action:none;';
    const cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;'; ov.appendChild(cv); document.body.appendChild(ov);
    let t = 0, last = 0, off = OFF, raf = 0;
    const finish = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); clearTimeout(raf); ov.remove(); fin(true); };
    if (o.at == null) setTimeout(finish, 6000);          // whatever happens, it never holds up the game
    const T = !!new URLSearchParams(location.search).get('test');
    const tick = T ? f => setTimeout(() => f(performance.now()), 16) : f => requestAnimationFrame(f);
    const spots = letterSpots();
    ov.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (t < off) off = Math.max(t, 0) + 0.04; }, { passive: false });
    const ctx = cv.getContext('2d');
    // the push-in: little uneven steps toward the rocket and the name; the set's nudges and the table knock
    const steps = [0]; let tot = 0; for (let b = 1; b < DRAWINGS; b++) { tot += b > 32 ? 0 : Math.floor(rand(b + 2000) * 4) * 0.5; steps.push(tot); }
    const zoom = b => 1.012 + 0.038 * steps[Math.min(b, DRAWINGS - 1)] / tot;
    const shift = b => { let j = [0, 0]; if (rand(b + 3000) < 0.45) j = [Math.round((rand(b + 3100) - 0.5) * 2.6), Math.round((rand(b + 3200) - 0.5) * 2.2)]; return b >= KNOCK_B ? [j[0] + KNOCK[0], j[1] + KNOCK[1]] : j; };
    let drawn = -1, size = '';
    function paint(b) {
      const W = cv.width = Math.round(ov.clientWidth * (window.devicePixelRatio || 1)), H = cv.height = Math.round(ov.clientHeight * (window.devicePixelRatio || 1));
      // fit: the set's full height, or the strip's full width if the phone is wider than that; black bars past the set
      const k = Math.min(H / FH, W / VIEW_W), z = zoom(b), sh = shift(b), zx = CX, zy = 470;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const S = k * z, oy = (H - FH * k) / 2;
      // world -> screen, pushed in by z toward (zx, zy), nudged by the set's shift
      const tx = x => W / 2 + ((x - zx) * z + (zx - CX)) * k + sh[0] * k, ty = y => oy + ((y - zy) * z + zy) * k + sh[1] * k;
      ctx.setTransform(S, 0, 0, S, tx(0), ty(0));
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(IM.backdrop, X0, 0);
      CLOUDS.forEach(([n, x, y], i) => { const im = IM[n], h = im.height / TAKES, tk = (i + Math.floor(b * 0.7 + rand(b * 7 + i * 131) * 2)) % TAKES; ctx.drawImage(im, 0, h * tk, im.width, h, x - im.width / 2, y - h / 2, im.width, h); });
      // the hung foil star, swinging on its thread
      { const ang = 0.11 * Math.sin(Math.PI * 2 * b * BEAT / 2.3 + 0.6) + (rand(b + 8000) - 0.5) * 0.012, st = IM.hang_star;
        ctx.save(); ctx.translate(HANG[0], HANG[1]); ctx.rotate(ang); ctx.strokeStyle = 'rgba(224,222,209,.9)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, HANG_LEN); ctx.stroke();
        ctx.drawImage(st, -st.width / 2, HANG_LEN - 4); ctx.restore(); ctx.drawImage(IM.hang_tape, HANG[0] - 22, HANG[1] - 15); }
      // the smoke, each puff put down once the flame's gone past its spot
      SMOKE_L.forEach((L, i) => {
        const from = (() => { for (let q = FLY_B + 1; q < LOCK_B + 2; q++) if (slantAt(q - 1) + FLAME_TIP < L) return q; return LOCK_B + 2; })(); if (b < from) return;
        const ax = REST[0] + (DOWN[0] * L + ACROSS[0] * SMOKE_N[i]) * RK + Math.round((rand(b * 11 + i + 7000) - 0.5) * 2.4), ay = REST[1] + (DOWN[1] * L + ACROSS[1] * SMOKE_N[i]) * RK + Math.round((rand(b * 13 + i + 7100) - 0.5) * 2.4);
        const tk = (i * 2 + b + Math.floor(rand(b * 5 + i * 23) * 2)) % TAKES, c = SMOKE_CELL * RK;
        ctx.drawImage(IM.smoke, SMOKE_CELL * i, SMOKE_CELL * tk, SMOKE_CELL, SMOKE_CELL, ax - c / 2, ay - c / 2, c, c);
      });
      // the rocket on its stick, pushed in along its slant by hand (a hair off line while it moves), then locked in and bobbing
      { const moving = b >= FLY_B && b < LOCK_B ? 1 : 0, s = slantAt(b) * RK, j = (rand(b + 31) - 0.5) * 2.4 * moving;
        const px = REST[0] + DOWN[0] * s + ACROSS[0] * j, py = REST[1] + DOWN[1] * s + ACROSS[1] * j, rot = TILT + (rand(b + 977) - 0.5) * 0.008 * moving;
        ctx.save(); ctx.translate(px + 11, py + 16); ctx.rotate(rot); ctx.scale(RK, RK); ctx.globalAlpha = 0.42;
        ctx.drawImage(IM.rocket_shadow, -ROCKET_ANCHOR[0], -ROCKET_ANCHOR[1], IM.rocket_shadow.width * 2, IM.rocket_shadow.height * 2); ctx.restore();
        ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
        ctx.drawImage(IM.stick, -STICK_W / 2, STICK_TOP * ROCKET_K * RK);      // the stick stays full length so it always reaches the slot
        ctx.scale(RK, RK);
        const fs = 0.9 + 0.2 * rand(b + 333); ctx.save(); ctx.translate(0, FLAME_AT * ROCKET_K); ctx.scale(1 + 0.06 * (rand(b + 444) - 0.5), fs); ctx.drawImage(IM['flame_' + (b % 3)], -FLAME_ANCHOR[0], -FLAME_ANCHOR[1]); ctx.restore();
        ctx.drawImage(IM.rocket, -ROCKET_ANCHOR[0], -ROCKET_ANCHOR[1]);
        const sc = IM['screen_' + ((b >> 1) & 1)]; ctx.drawImage(sc, SCREEN_AT[0] * ROCKET_K - sc.width / 2, SCREEN_AT[1] * ROCKET_K - sc.height / 2);
        ctx.restore(); }
      ctx.drawImage(IM.stage, X0, 610);
      // BABALAGA, a quick run, each hopping in over the one before; GAMES slower, G M S hopping down, A E sliding in
      const lifted = [];
      spots.forEach(([x, y], i) => {
        const st = b - LAND[i], lead = i < 8 ? 2 : 3; if (st < -lead) return;
        let ox2 = 0, oy2 = 0, rot = 0, lift = 0; const sgn = i % 2 ? -1 : 1, vary = 0.85 + 0.3 * rand(i + 90);
        if (st < 0) {
          const p = i < 8 ? [[-36, -46, -0.17, 1], [-12, -18, 0.08, 0.6]][st + 2] : (i % 2 === 0 ? [[44, -112, 0.26, 1], [22, -58, -0.12, 0.9], [6, -16, 0.06, 0.5]] : [[92, 2, 0.10, 0.15], [48, -3, -0.06, 0.1], [14, -1, 0.03, 0.05]])[st + 3];
          ox2 = p[0] * vary * LK; oy2 = p[1] * vary * LK; rot = p[2] * (i < 8 || i % 2 === 0 ? sgn : 1); lift = p[3];
        } else if (st === 0) rot = 0.03 * sgn;
        if (i + 1 < LX.length && b >= LAND[i + 1] && (i !== 7)) { ox2 += Math.round((rand(i + 140) - 0.5) * 2.6); oy2 += Math.round((rand(i + 150) - 0.5) * 1.4); rot += (rand(i + 160) - 0.5) * 0.018; }
        const e = [i, x + ox2, y + oy2, rot, lift]; if (lift > 0) lifted.push(e); else letter(e);
      });
      lifted.forEach(letter);
      function letter([i, x, y, rot, lift]) {
        const sc = LK * (1 + 0.08 * lift), so = [3 + 11 * lift, 4 + 16 * lift];
        ctx.save(); ctx.translate(x + so[0] * LK, y + so[1] * LK); ctx.rotate(rot); ctx.scale(sc, sc); ctx.globalAlpha = 0.5 - 0.22 * lift;
        ctx.drawImage(IM.letters_shadow, CELL[0] * i, 0, CELL[0], CELL[1], -CELL[0] / 2, -CELL[1] / 2, CELL[0], CELL[1]); ctx.restore();
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc); ctx.drawImage(IM.letters, CELL[0] * i, 0, CELL[0], CELL[1], -CELL[0] / 2, -CELL[1] / 2, CELL[0], CELL[1]); ctx.restore();
      }
      // the lamp's pool of light over the whole set (wavering a hair); off, the room's nearly dark
      ctx.save(); ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(IM.light, 0, 0, 1600, 900);
      const lamp = t < off ? 1 - 0.018 * rand(b + 4000) : 0.1; if (lamp < 1) { ctx.fillStyle = `rgb(${Math.round(255 * lamp)},${Math.round(255 * lamp * (t < off ? 1 : 0.9))},${Math.round(255 * lamp * (t < off ? 1 : 0.85))})`; ctx.fillRect(X0 - 50, -50, 800, 1000); }
      ctx.restore();
      // the phone's grain and a few specks of dust, new each photo
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.save(); ctx.globalAlpha = t < off ? 1 : 0.5;
      const g = IM['grain_' + (b % 3)], gp = ctx.createPattern(g, 'repeat'); const gs = Math.max(1, 1.5 * k * 2); const m = new DOMMatrix([gs, 0, 0, gs, -Math.floor(rand(b + 9000) * 256) * gs, -Math.floor(rand(b + 9100) * 256) * gs]); gp.setTransform(m);
      ctx.fillStyle = gp; ctx.fillRect(0, oy, W, FH * k);
      for (let j = 0, n = 2 + Math.floor(rand(b + 9200) * 3); j < n; j++) { const s = (0.6 + 0.8 * rand(b * 3 + j + 9600)) * 16 * k * 1.6; ctx.globalAlpha = (0.25 + 0.25 * rand(b + j + 9700)) * (t < off ? 1 : 0.5); ctx.drawImage(IM.dust, Math.floor(rand(b * 5 + j + 9500) * 6) * 16, 0, 16, 16, rand(b * 7 + j + 9300) * W, oy + rand(b * 7 + j + 9400) * FH * k, s, s); }
      ctx.restore();
    }
    function frame(now) {
      if (gone) return;
      if (!last) last = now; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (o.at == null) t += dt; else t = o.at;
      const b = Math.max(0, Math.min(DRAWINGS - 1, Math.floor(Math.min(t, off) / BEAT + 0.001)));
      const sz = ov.clientWidth + 'x' + ov.clientHeight;
      if (b !== drawn || sz !== size || (t >= off && drawn !== -2)) { drawn = t >= off ? -2 : b; size = sz; paint(b); }
      // up from black; lamp off: dark at once, black, then the game
      let a = t < FADE_IN ? 1 - t / FADE_IN : 0; if (t >= off) a = Math.min(1, 0.6 + (t - off) / DARK * 0.4);
      cv.style.opacity = String(1 - a);   // (the overlay behind it is black)
      if (t >= off + DARK) ov.style.opacity = String(Math.max(0, 1 - (t - off - DARK) / OUT));
      if (t >= off + DARK + OUT) return finish();
      raf = tick(frame);
    }
    raf = tick(frame);
  }));
}
// only when the game opens: never in a test, never twice
export function auto() {
  const q = new URLSearchParams(location.search);
  if (q.get('test') || q.get('nosplash')) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => play(), { once: true }); else play();
}
