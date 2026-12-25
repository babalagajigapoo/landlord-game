// A page with one Fix It Up job on it. Which job is written on the page: <div id="fix" data-job="driveway">
import * as FR from './frame.js';
import * as WD from './words.js';
const root = document.getElementById('fix'), Q = new URLSearchParams(location.search), get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const JOBS = {
  driveway: { file: './drive.js', kit: ['A plank, one cone, and a barrow you have to give back.', 'Your own board, three cones, and one evening class.', 'A wide metal board, five cones and a sign.'], who: ['roni', 'dot', 'gerald', 'lonnie', 'dez'],
    cover(x) { FR.tile(x, 'drive', 'drive_wet', 0, 0, 126, 54); FR.tile(x, 'drive', 'drive_grass', 0, 0, 18, 54); FR.tile(x, 'drive', 'drive_form_v', 18, 0, 4, 54); for (let i = 0; i < 6; i++) FR.spr(x, 'drive', 'drive_paw_' + i % 2, 28 + i * 9, 38 - i * 3 + (i % 2 ? 3 : -1)); FR.spr(x, 'pets', 'cat_orange_walk_right_1', 78, 0); FR.spr(x, 'drive', 'drive_cone', 4, 30); FR.spr(x, 'drive', 'drive_board_1', 76, 36); } },
  powerwash: { file: './wash.js', kit: ['A garden hose with your thumb over the end.', 'Your own washer, and one evening class.', 'The big washer, and some practice.'], who: ['roni', 'dot', 'gerald', 'lonnie', 'feather', 'dez'], cover(x) { G.cover(x); } },
  cabinets: { file: './cabs.js', kit: ['Borrowed tools. The marble is a grape.', 'Your own tools, a real marble, and one evening class.', 'A level that points at the foot to turn.'], who: ['roni', 'dot', 'gerald', 'lonnie', 'feather', 'dez'], cover(x) { G.cover(x); } },
  couch: { file: './couch.js', kit: ['Nothing but your own two hands.', 'Straps, and one evening class.', 'Straps, a hand truck, and some practice.'], who: ['roni', 'dot', 'gerald', 'lonnie', 'dez'],
    cover(x) { FR.tile(x, 'haul', 'haul_wood', 0, 0, 126, 54); FR.tile(x, 'haul', 'haul_wall', 0, 0, 126, 8); FR.tile(x, 'haul', 'haul_wall', 84, 8, 8, 14); FR.tile(x, 'haul', 'haul_wall', 84, 46, 8, 8); FR.spr(x, 'haul', 'haul_couch_0', 26, 24); FR.spr(x, 'haul', 'haul_dent', 52, 8); FR.spr(x, 'haul', 'haul_find_remote', 12, 38); } },
};
const id = root.dataset.job, J = JOBS[id], NAME = { roni: 'Roni', dot: 'Dot', gerald: 'Gerald', lonnie: 'Lonnie', feather: 'Feather', dez: 'Dez' }, KIT = ['Borrowed', 'Own kit', 'Good kit'];
if (Q.get('w')) { root.style.width = Q.get('w') + 'px'; root.style.height = (Q.get('h') || 844) + 'px'; root.style.margin = '0'; }
const st = { kit: +(Q.get('kit') || 0), who: Q.get('who') || 'roni', left: get('sl_fix_left') === '1', calm: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: true, rounds: 0 }; let G = null;
const h = (html, cls) => { const d = document.createElement('div'); d.className = cls || ''; d.innerHTML = html; return d; }, tap = () => { FR.Snd.on = st.sound; FR.Snd.wake(); FR.Snd.play('tap'); };
const best = () => FR.capOf(G.info.kind, FR.KITS[st.kit].step);
function home() {
  root.innerHTML = ''; const o = h(`<div class="fx-sign">Fix It Up</div><button class="ts-game"><b>${G.info.title}</b><span>${G.info.blurb}</span></button>
    <div class="ts-box"><h3>What's in your hand?</h3><div class="ts-seg kit"></div><div class="ts-note"></div></div>
    <div class="ts-box"><h3>Whose place is it?</h3><div class="ts-seg who"></div></div>
    <div class="ts-seg opt"><button data-o="left"></button><button data-o="calm"></button><button data-o="sound"></button></div>`, 'ts-home');
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 126; c.height = 54; x.imageSmoothingEnabled = false; J.cover(x); const g = o.querySelector('.ts-game'); g.prepend(c); g.onclick = () => run();
  const paint = () => {
    const k = o.querySelector('.kit'); k.innerHTML = ''; KIT.forEach((q, i) => { const b = document.createElement('button'); b.textContent = q; b.className = i === st.kit ? 'on' : ''; b.onclick = () => { st.kit = i; tap(); paint(); }; k.appendChild(b); }); o.querySelector('.ts-note').textContent = `${J.kit[st.kit]} The best you can get is ${/[ASF]/.test(best()) ? 'an' : 'a'} ${best()}.`;
    const w = o.querySelector('.who'); w.innerHTML = ''; for (const n of J.who) { const b = document.createElement('button'), f = FR.face(n === 'dez' ? 'bailey_dez' : n); if (f) b.appendChild(f); b.append(NAME[n]); b.className = n === st.who ? 'on' : ''; b.onclick = () => { st.who = n; tap(); paint(); }; w.appendChild(b); }
    const t = { left: st.left ? 'Left hand' : 'Right hand', calm: st.calm ? 'Less motion' : 'Full motion', sound: st.sound ? 'Sound on' : 'Sound off' }; o.querySelectorAll('.opt button').forEach(b => { const q = b.dataset.o; b.textContent = t[q]; b.onclick = () => { st[q] = !st[q]; if (q === 'left') set('sl_fix_left', st.left ? '1' : ''); FR.Snd.on = st.sound; tap(); paint(); }; });
  }; paint(); root.appendChild(o);
}
export async function run(test) {
  tap(); root.innerHTML = ''; let R = null; const clean = st.who === 'dez';
  try {
    do {
      const seed = Q.get('seed') ? +Q.get('seed') : (Math.random() * 2 ** 32) >>> 0, level = Math.min(2, st.rounds); st.left = get('sl_fix_left') != null ? get('sl_fix_left') === '1' : st.left;
      R = await FR.play(G, { root, kit: st.kit, seed, level, left: st.left, reduceMotion: st.calm, sound: st.sound, who: st.who, clean, words: id === 'powerwash' ? c => WD.powerwash(st.who, { clean, color: c }) : id === 'couch' ? k => WD.couch(st.who, { clean, thing: k }) : WD[id](st.who, { clean }), say: (q, R) => WD.stamp(id, q, st.who, R), doneLabel: 'Done', test }); if (!R.quitAt) st.rounds++;
    } while (R.again);
  } catch (e) { console.error(e); root.innerHTML = ''; root.appendChild(h('That one broke. Going back...', 'ts-wait')); await new Promise(ok => setTimeout(ok, 1200)); }
  st.left = get('sl_fix_left') === '1'; home();
}
[G] = await Promise.all([import(J.file), FR.ready(), WD.load()]); await G.load(); home(); window.__taste = { run, home, st, FR, G, WD, root };
