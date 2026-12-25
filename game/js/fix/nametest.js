// "Elm" must never show again (Kip, 2026-12-22). ?test=fixelm  (&w=320&h=568 for the smallest phone)
//   1. every data file the game can show (data/ and assets/, found by walking the folders): no Elm in any text
//   2. the map: the street's label is Dogwood St, every address on it says Dogwood
//   3. an old save holding Elm texts and papers: after loading, none left
//   4. the screens: map, houses, the house card, buying, the paper with its want ad, messages, the level list, the Me page.
//      No Elm on screen, and nothing with Dogwood in it runs past its box
import * as G from '../game.js';
import * as SN from '../streetname.js';
import * as store from '../store.js';

const ELM = /\b(elm|Elm|ELM)\b(?![_\w])/;
const wait = ms => new Promise(r => setTimeout(r, ms));
export async function run(name, ui, map, house, params, logEl, out, bad, chk, say) {
  const PIC = params.get('pic');
  if (!PIC) {
  // 1. the files
  const files = [], seen = new Set();
  const crawl = async dir => { if (seen.has(dir)) return; seen.add(dir); const t = await fetch(dir).then(r => r.ok ? r.text() : '').catch(() => '');
    for (const m of t.matchAll(/href="([^"?#]+)"/g)) { const h = decodeURIComponent(m[1]); if (h.startsWith('/') || h.startsWith('..')) continue; if (h.endsWith('/')) await crawl(dir + h); else if (h.endsWith('.json')) files.push(dir + h); } };
  await crawl('data/'); await crawl('assets/');
  chk(files.length > 40, `only ${files.length} data files found (is the folder listing on?)`);
  let lines = 0;
  const KEYS = new Set(['street', 'name']);
  const scan = (o, path, hits) => { if (typeof o === 'string') { if (ELM.test(o)) hits.push(path + ': ' + o.slice(0, 90)); return; }
    if (!o || typeof o !== 'object') return; for (const k in o) { const v = o[k]; if (typeof v === 'string' && KEYS.has(k) && v === 'Elm St') continue; lines++; scan(v, path + '.' + k, hits); } };
  const hits = [];
  for (const f of files) { const j = await fetch(f).then(r => r.json()).catch(() => null); if (j) scan(j, f, hits); }
  for (const h of hits.slice(0, 12)) chk(false, 'Elm in ' + h);
  say(`1. ${files.length} data files, ${lines} strings: ${hits.length} with Elm`);
  // 2. the map
  const st = G.D.map.streets.find(s => s.name === 'Elm St'), nm = SN.names('Elm St');
  chk(st && st.label === 'Dogwood St', 'the map label for the street is ' + (st && st.label));
  chk(nm.long === 'Dogwood Street' && nm.upper === 'DOGWOOD STREET', 'long name ' + nm.long);
  const onIt = G.D.map.lots.filter(l => l.street === 'Elm St'), badAddr = onIt.filter(l => !/^\d+ Dogwood St$/.test(l.address));
  chk(!badAddr.length, 'addresses: ' + badAddr.map(l => l.address).join(', '));
  chk(G.lotByAddress('1 Dogwood') && G.lotByAddress('1 Dogwood').id === 'elm_1', 'week1 short address 1 Dogwood finds elm_1');
  say(`2. map label ${st && st.label}, ${onIt.length} houses on it, all Dogwood: ${!badAddr.length}`);
  // 3. an old save from before the rename
  const old = JSON.parse(JSON.stringify(G.S)); delete old.renamed;
  old.news = [{ t: 'bad', text: 'New problem: leaky faucet at 5 Elm St.' }, { t: 'good', text: 'BIG MAPLES ON ELM OVERDUE FOR A TRIM' }];
  old.msgs = old.msgs || {}; old.msgs.threads = old.msgs.threads || {}; old.msgs.threads.dot = (old.msgs.threads.dot || []).concat([{ s: 'them', t: 'THIS IS DOT AT 5 ELM. ELM STREET IS LOUD.' }, { s: 'me', t: 'over on Elm' }]);
  old.rep = old.rep || { score: 0, marks: {}, log: [] }; old.rep.log.push([1, 'Fixed the faucet at 5 Elm St fast', 2]);
  old.fix = old.fix || {}; old.fix.streets = Object.assign({}, old.fix.streets, { 'Elm St': [[28, 2.5]] });
  G.loadGame(old); ui.refresh && ui.refresh();
  const left = []; scan(G.S, 'save', left);
  for (const h of left.slice(0, 8)) chk(false, 'old save still has ' + h);
  chk(G.S.fix.streets['Elm St'] && !G.S.fix.streets['Dogwood St'], 'the street key in the save stays Elm St');
  chk(G.S.owned.includes('elm_1') || G.S.owned.some(id => /^elm_/.test(id)), 'lot ids stay elm_');
  G.save(); const back = store.load(); chk(back && back.renamed >= 1, 'the rename is saved, so it runs once');
  say(`3. old save: ${left.length} Elm left; e.g. "${(G.S.news[1] || {}).text}" / "${((G.S.msgs.threads.dot || []).slice(-2)[0] || {}).t}"`);
  }
  // 4. the screens
  if (params.get('break')) { G.D.map.lots.find(l => l.id === 'elm_1').address = '1 Elm St'; }   // the check checking itself: this must FAIL
  const overs = [], onScreen = [];
  const look = where => {
    const log = document.getElementById('testlog') || logEl, txt = [...document.body.querySelectorAll('*')].filter(e => !log.contains(e) && e.children.length === 0 && e.offsetParent !== null).map(e => e.textContent).join('\n');
    const m = txt.split('\n').filter(s => ELM.test(s)); for (const s of m.slice(0, 3)) onScreen.push(where + ': ' + s.trim().slice(0, 80));
    // the words themselves: a box with Dogwood in its own text that's cut off, or that sticks out past the side of the phone
    // (a ticker that scrolls on purpose sits inside a moving strip, so a box inside an animated one is left alone)
    const A = (document.getElementById('app') || document.body).getBoundingClientRect();
    for (const e of document.body.querySelectorAll('*')) { if (log.contains(e) || !e.offsetParent || e.children.length || !/Dogwood|DOGWOOD/.test(e.textContent)) continue;
      const pg = e.closest('.page'); if (pg) { const q = pg.getBoundingClientRect(), vis = Math.min(q.right, A.right) - Math.max(q.left, A.left); if (vis < q.width / 2) continue; }   // a page of the paper you haven't swiped to
      let moving = false; for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).animationName !== 'none' && /ticker|marquee|crawl|scroll/i.test(p.className + ' ' + getComputedStyle(p).animationName)) moving = true; if (moving) continue;
      const cs = getComputedStyle(e), r = e.getBoundingClientRect(), cut = cs.overflow !== 'visible' && e.scrollWidth > e.clientWidth + 1, out = r.right > A.right + 1 || r.left < A.left - 1;
      if (cut || out) overs.push(where + ': ' + e.textContent.trim().slice(0, 60) + (cut ? ` (cut: ${e.scrollWidth} > ${e.clientWidth})` : ` (out: ${Math.round(r.left)}..${Math.round(r.right)} of ${Math.round(A.left)}..${Math.round(A.right)})`)); }
    const app = document.getElementById('app'); if (app && app.scrollWidth > app.clientWidth + 1) overs.push(where + ': the whole screen is wider than the phone');
  };
  // no slides or fades while it measures: what's left is where things really sit
  const still = document.createElement('style'); still.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; }'; document.head.appendChild(still);
  const closeAll = () => { const o = document.getElementById('overlay'); if (o) { o.className = 'hidden'; o.classList.add('hidden'); } };
  // &pic=estate|paper|...: stop on that screen and leave it up for a picture
  class Halt extends Error {}
  const look0 = look; const lookAt = (where, key) => { look0(where); if (PIC && key === PIC) { logEl.classList.add('hidden'); window.__freeze = true; throw new Halt(); } };
  try {
  ui.setScreen('map'); if (PIC === 'map' && map && map.v) { map.v.cx = +(params.get('cx') || 330); map.v.cy = +(params.get('cy') || 262); map.v.z = +(params.get('z') || 2.4); } await wait(PIC === 'map' ? 2500 : 300); lookAt('map', 'map');
  for (const t of ['estate', 'messages', 'crew', 'me']) { ui.tab(t); await wait(700); lookAt('tab ' + t, t); }
  ui.tab('map'); await wait(200);
  ui.openHouse('elm_1'); await wait(800); lookAt('house card 1 Dogwood', 'house'); ui.setScreen('map'); await wait(150);
  const sale = Object.keys(G.S.sale).find(id => !G.owned(id) && G.lot(id).street === 'Elm St') || 'elm_3'; G.S.sale[sale] = G.S.sale[sale] || 2000;
  ui.openHouse(sale); await wait(800); lookAt('for sale card', 'sale'); closeAll(); ui.setScreen('map');
  G.S.news = [{ t: 'bad', text: 'MAIL PICKED UP ONE DAY LATE ON DOGWOOD STREET' }, { t: 'good', text: 'CAR KEYED ON DOGWOOD ST; FOUR SUSPECTS, INCLUDING LANDLORD' }];
  ui.showPaper(); await wait(900); lookAt('the paper', 'paper'); for (let i = 2; i <= 4; i++) { const nx = document.querySelector('.paper [data-pg="1"]'); if (nx) nx.click(); await wait(700); lookAt('the paper, page ' + i, 'paper' + i); } closeAll();
  G.S.news = []; ui.showPaper(); await wait(500); lookAt('the paper, quiet night', 'quiet'); closeAll();
  if (ui.openThread) { ui.openThread('dot'); await wait(400); lookAt('Dot\'s texts', 'dot'); closeAll(); }
  if (ui.openLevels) { ui.openLevels(); await wait(400); lookAt('the level list', 'levels'); closeAll(); }
  } catch (e) { if (e instanceof Halt) return; throw e; }
  for (const h of onScreen.slice(0, 10)) chk(false, 'Elm on screen, ' + h);
  for (const h of overs.slice(0, 10)) chk(false, 'runs past its box, ' + h);
  say(`4. screens at ${document.getElementById('app') ? document.getElementById('app').clientWidth : '?'}px wide: ${onScreen.length} with Elm, ${overs.length} too long`);
}
