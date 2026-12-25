// The page for trying the Fix It Up jobs by themselves.
import * as FR from './frame.js';
import * as WP from './wallpaper.js';
import * as BB from './breaker.js';
import * as DD from './demo.js';
import * as VV from './drive.js';
import * as HH from './couch.js';
import * as WD from './words.js';
const root = document.getElementById('fix'), Q = new URLSearchParams(location.search), get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
if (Q.get('w')) { root.style.width = Q.get('w') + 'px'; root.style.height = (Q.get('h') || 844) + 'px'; root.style.margin = '0'; }      // for test pictures
// whose place it is: the room that gets the paper, and the rooms their house really has (data/floorplans.json)
const WHO = {
  roni: { name: 'Roni', lot: 'elm_1', room: 'liv', where: "Roni's living room", rooms: ['kitchen', 'bathroom', 'bedroom', 'living', 'porch'] },
  dot: { name: 'Dot', lot: 'elm_5', room: 'liv', where: "Dot's living room", rooms: ['kitchen', 'bathroom', 'bedroom', 'living', 'porch'] },
  gerald: { name: 'Gerald', lot: 'elm_3', room: 'a_main', where: "Gerald's front room", rooms: ['kitchen', 'bathroom', 'bedroom', 'porch'] },
  lonnie: { name: 'Lonnie', lot: 'elm_6', room: 'liv', where: "Lonnie and Feather's living room", rooms: ['kitchen', 'bathroom', 'bedroom', 'living', 'porch'] },
  feather: { name: 'Feather', lot: 'elm_6', room: 'sun', where: "Lonnie and Feather's sunroom", rooms: ['kitchen', 'bathroom', 'bedroom', 'living', 'porch'] },
  dez: { name: 'Dez', clean: true, only: ['demolition', 'driveway', 'couch'] },      // the Baileys': only Dez is there, and the clean lines
};
const JOBS = { wallpaper: WP, breaker: BB, demolition: DD, driveway: VV, couch: HH }, LINE = { wallpaper: "There's always more under it.", breaker: 'Which one was the kitchen?', demolition: 'Mind the beams.', driveway: "It's only wet for a little while.", couch: 'It was never going to fit.' };
const KIT = [['Borrowed', 'Whatever the neighbors had in the garage.', 'C'], ['Own kit', 'Your own tools, and one evening class.', 'B'], ['Good kit', 'The nice stuff, and some practice.', 'A']];
const st = { kit: +(Q.get('kit') || 0), who: Q.get('who') || 'roni', left: get('sl_fix_left') === '1', calm: matchMedia('(prefers-reduced-motion: reduce)').matches, sound: true, rounds: { wallpaper: 0, breaker: 0, demolition: 0, driveway: 0, couch: 0 }, lastPaper: null };
const h = (html, cls) => { const d = document.createElement('div'); d.className = cls || ''; d.innerHTML = html; return d; };
function cover(id) { const c = document.createElement('canvas'), wide = id === 'driveway' || id === 'couch'; c.width = wide ? 126 : 84; c.height = 54; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  if (id === 'wallpaper') { FR.tile(x, 'wall', 'wall_bare', 0, 0, 84, 54); for (const [n, a, w] of [['wp_floral_rose', 0, 30], ['wp_atomic_orange', 30, 27], ['wp_damask_burgundy', 57, 27]]) { x.save(); x.beginPath(); x.moveTo(a, 0); x.lineTo(a + w, 0); x.lineTo(a + w, a === 30 ? 22 : 54); x.lineTo(a, a === 30 ? 34 : 54); x.clip(); FR.tile(x, 'wall', n, a, 0, w, 54); x.restore(); } FR.spr(x, 'wall', 'scraper_1', 34, 26); }
  else if (id === 'demolition') { FR.tile(x, 'demo', 'demo_lath', 0, 0, 84, 54); FR.tile(x, 'demo', 'demo_beam', 10, 0, 10, 54); FR.spr(x, 'demo', 'demo_upper_b_2', 22, 12); FR.spr(x, 'demo', 'demo_hammer_2_hit', 42, 2); FR.spr(x, 'demo', 'demo_dust_2', 30, 32); }
  else if (id === 'driveway') { FR.tile(x, 'drive', 'drive_wet', 0, 0, 126, 54); FR.tile(x, 'drive', 'drive_grass', 0, 0, 18, 54); FR.tile(x, 'drive', 'drive_form_v', 18, 0, 4, 54); for (let i = 0; i < 6; i++) FR.spr(x, 'drive', 'drive_paw_' + i % 2, 28 + i * 9, 38 - i * 3 + (i % 2 ? 3 : -1)); FR.spr(x, 'pets', 'cat_orange_walk_right_1', 78, 0); FR.spr(x, 'drive', 'drive_cone', 4, 30); FR.spr(x, 'drive', 'drive_board_1', 76, 36); }
  else if (id === 'couch') { FR.tile(x, 'haul', 'haul_wood', 0, 0, 126, 54); x.fillStyle = FR.INK; x.fillRect(0, 0, 126, 9); x.fillRect(91, 0, 10, 18); x.fillRect(91, 43, 10, 11); FR.tile(x, 'haul', 'haul_wall', 0, 0, 126, 8); FR.tile(x, 'haul', 'haul_wall', 92, 8, 8, 9); FR.tile(x, 'haul', 'haul_wall', 92, 44, 8, 10); x.save(); x.translate(52, 32); FR.spr(x, 'haul', 'haul_couch_0', -23, -9); x.restore(); FR.spr(x, 'haul', 'haul_dent', 60, 6); FR.spr(x, 'haul', 'haul_find_remote', 12, 42); FR.spr(x, 'haul', 'haul_glove_l', 21, 17); }
  else { x.fillStyle = '#1c2350'; x.fillRect(0, 0, 84, 54); FR.part(x, 'box', 'box_frame', 8, 8, 104, 60, -8, -2); [['switch_on', 2, 7], ['switch_off_r', 44, 7], ['switch_off', 2, 31], ['switch_on_r', 44, 31]].forEach(([n, a, b]) => FR.spr(x, 'box', n, a, b)); }
  return c; }
function home() {
  root.innerHTML = ''; const o = h(`<div class="fx-sign">Fix It Up</div><div class="ts-games"></div>
    <div class="ts-box"><h3>What's in your hand?</h3><div class="ts-seg kit"></div><div class="ts-note"></div></div>
    <div class="ts-box"><h3>Whose place is it?</h3><div class="ts-seg who"></div></div>
    <div class="ts-seg opt"><button data-o="left"></button><button data-o="calm"></button><button data-o="sound"></button></div>`, 'ts-home');
  const cards = {}; for (const id in JOBS) { const b = cards[id] = document.createElement('button'); b.className = 'ts-game' + (id === 'driveway' || id === 'couch' ? ' wide' : ''); b.appendChild(cover(id)); b.insertAdjacentHTML('beforeend', `<b>${JOBS[id].info.title}</b><span></span>`); b.onclick = () => run(id); o.querySelector('.ts-games').appendChild(b); }
  const paint = () => {
    const k = o.querySelector('.kit'); k.innerHTML = ''; KIT.forEach((q, i) => { const b = document.createElement('button'); b.textContent = q[0]; b.className = i === st.kit ? 'on' : ''; b.onclick = () => { st.kit = i; tap(); paint(); }; k.appendChild(b); }); o.querySelector('.ts-note').textContent = KIT[st.kit][1]; for (const id in cards) { const no = WHO[st.who].only && !WHO[st.who].only.includes(id); cards[id].disabled = no; cards[id].querySelector('span').textContent = no ? "Not at Dez's yet." : LINE[id]; }
    const w = o.querySelector('.who'); w.innerHTML = ''; for (const id in WHO) { const b = document.createElement('button'), f = FR.face(id === 'dez' ? 'bailey_dez' : id); if (f) b.appendChild(f); b.append(WHO[id].name); b.className = id === st.who ? 'on' : ''; b.onclick = () => { st.who = id; tap(); paint(); }; w.appendChild(b); }
    const t = { left: st.left ? 'Left hand' : 'Right hand', calm: st.calm ? 'Less motion' : 'Full motion', sound: st.sound ? 'Sound on' : 'Sound off' }; o.querySelectorAll('.opt button').forEach(b => { const q = b.dataset.o; b.textContent = t[q]; b.onclick = () => { st[q] = !st[q]; if (q === 'left') set('sl_fix_left', st.left ? '1' : ''); FR.Snd.on = st.sound; tap(); paint(); }; });
  }; paint(); root.appendChild(o);
}
const tap = () => { FR.Snd.on = st.sound; FR.Snd.wake(); FR.Snd.play('tap'); };
export async function run(id, test) {
  const who = WHO[st.who], g = JOBS[id], clean = !!who.clean; tap(); root.innerHTML = ''; let R = null; const papers = Object.keys(WP.PAPER_NAMES);
  try {
    do {
      const seed = Q.get('seed') ? +Q.get('seed') : (Math.random() * 2 ** 32) >>> 0, level = Math.min(2, st.rounds[id]); let paper = papers[seed % papers.length]; if (paper === st.lastPaper) paper = papers[(seed + 1) % papers.length]; st.lastPaper = paper; st.left = get('sl_fix_left') != null ? get('sl_fix_left') === '1' : st.left;
      R = await FR.play(g, { root, kit: st.kit, seed, level, left: st.left, reduceMotion: st.calm, sound: st.sound, who: st.who, rooms: who.rooms, paper, clean, kids: clean, words: id === 'couch' ? k => WD.couch(st.who, { clean, thing: k }) : WD[id](st.who, { clean }), say: (q, R) => WD.stamp(id, q, st.who, R), doneLabel: id === 'wallpaper' ? 'See the room' : 'Done', test }); if (!R.quitAt) st.rounds[id]++;
    } while (R.again);
  } catch (e) { console.error(e); root.innerHTML = ''; root.appendChild(h('That one broke. Going back...', 'ts-wait')); await new Promise(ok => setTimeout(ok, 1200)); return home(); }
  st.left = get('sl_fix_left') === '1'; if (id === 'wallpaper' && !R.quitAt) return after(R); home();
}
export async function after(R, still) {
  const who = WHO[st.who]; root.innerHTML = ''; const o = h(`<canvas></canvas><div class="ts-wait">Taking a step back...</div>`, 'ts-room'); root.appendChild(o); let stop = null;
  try { const m = await import('./room.js'); stop = await m.showRoom(o.querySelector('canvas'), who.lot, who.room, R.frame, still); } catch (e) { console.error(e); }
  o.querySelector('.ts-wait').remove(); const c = h(`<p>${stop ? `${who.where}, in ${R.name}. It stays up.` : 'The paper is up, but the house would not load here.'}</p><div><button class="btn navy" data-a="home">Back</button><button class="btn green" data-a="more">Do another wall</button></div>`, 'ts-cap'); o.appendChild(c);
  c.querySelectorAll('button').forEach(b => { b.onclick = () => { if (stop) stop(); if (b.dataset.a === 'more') run('wallpaper'); else home(); }; }); return stop;
}
export { home, st, WHO };
await Promise.all([FR.ready(), WP.load(), BB.load(), DD.load(), VV.load(), HH.load(), WD.load()]); if (!Q.get('hold')) { home(); import('./room.js').then(m => m.warm()).catch(() => {}); }
window.__taste = { run, after, home, st, FR, WP, BB, DD, VV, HH, WD, root };
