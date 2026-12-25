// Clouds (Kip, round 7; Mabel's art in assets/ui/clouds, her timing in clouds.json): six banks roll in from both sides, cover the
// screen, and part again. The screen is swapped while it's covered (the hold stretches if the new one isn't ready yet).
// Used for map <-> house, Go to house, and going home. Less motion: a quick fade. Tests (?test): no clouds, the swap is instant.
import * as uk from './uikit.js';

let J = null, busy = false;
const ease = { out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t };
fetch('assets/ui/clouds/clouds.json').then(r => r.json()).then(j => { J = j; for (const k in j.images) { const i = new Image(); i.src = 'assets/ui/clouds/' + j.images[k]; } }).catch(() => {});

// a frame, or 34 ms if frames aren't coming (a hidden tab): the clouds never hang
const tick = f => { let d = false; requestAnimationFrame(() => { if (!d) { d = true; f(performance.now()); } }); setTimeout(() => { if (!d) { d = true; f(performance.now()); } }, 34); };
const isTest = () => /[?&]test=/.test(location.search) && !/[?&]clouds=1/.test(location.search);
export const playing = () => busy;

// swap(): changes the screen (sync). ready(): true once the new screen can be shown. tint: 'day' | 'evening' | 'night'
export function play(swap, o = {}) {
  if (busy || isTest() || typeof requestAnimationFrame === 'undefined') { swap(); return Promise.resolve(); }
  busy = true;
  const host = document.getElementById('app') || document.body, r = host.getBoundingClientRect();
  const ov = document.createElement('div'); ov.className = 'clouds'; host.appendChild(ov);
  const done = () => { ov.remove(); busy = false; };
  const ready = o.ready || (() => true);
  if (uk.still() || !J) {
    // a plain quick fade
    ov.classList.add('fade', o.tint || 'day');
    return new Promise(res => {
      tick(() => { ov.classList.add('on'); });
      setTimeout(() => { try { swap(); } catch (e) { console.error(e); } const out = () => { if (!ready()) return setTimeout(out, 40); ov.classList.remove('on'); setTimeout(() => { done(); res(); }, 170); }; setTimeout(out, 60); }, 140);
    });
  }
  const [dw, dh] = J.design_screen, s = Math.max(r.width / dw, r.height / dh), ox = (r.width - dw * s) / 2, oy = (r.height - dh * s) / 2;
  const img = 'assets/ui/clouds/' + J.images[o.tint || 'day'];
  const order = Object.keys(J.pieces).sort((a, b) => J.pieces[a].covered[1] - J.pieces[b].covered[1]);
  const els = order.map(k => {
    const f = J.frames[k], d = document.createElement('div'); d.className = 'cloud';
    Object.assign(d.style, { width: f[2] * s + 'px', height: f[3] * s + 'px', backgroundImage: `url(${img})`, backgroundPosition: `${-f[0] * s}px ${-f[1] * s}px`,
      backgroundSize: `${(J.frames.L2[0] + J.frames.L2[2]) * s}px ${(J.frames.R2[1] + J.frames.R2[3]) * s}px` });
    ov.appendChild(d); return { d, p: J.pieces[k] };
  });
  const T = J.timing_ms, slide = 280, place = (e, a, b, t) => { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; e.d.style.transform = `translate(${Math.round(ox + x * s)}px, ${Math.round(oy + y * s)}px)`; };
  els.forEach(e => place(e, e.p.start, e.p.start, 0));
  return new Promise(res => {
    const t0 = performance.now(); let swapped = false, outAt = null;
    const step = now => {
      const t = now - t0;
      if (window.__cloudsAt != null && t >= window.__cloudsAt) return;   // test pictures only: hold this moment
      if (outAt == null) {
        els.forEach(e => place(e, e.p.start, e.p.covered, ease.out(Math.max(0, Math.min(1, (t - (e.p.delay_in_ms || 0)) / slide)))));
        if (t >= T.in && !swapped) { swapped = true; try { swap(); } catch (err) { console.error(err); } }
        if (swapped && t >= T.in + T.hold && ready()) outAt = now;
        if (swapped && t > 3000) outAt = now;   // never stuck behind the clouds
      } else {
        const u = now - outAt;
        els.forEach(e => place(e, e.p.covered, e.p.end, ease.in(Math.max(0, Math.min(1, (u - (e.p.delay_out_ms || 0)) / slide)))));
        if (u >= T.out + 20) { done(); return res(); }
      }
      tick(step);
    };
    tick(step);
  });
}
