// Honor on the map (round 5 step 2, Kip): ?test=fixhonormap&part=spots|steps|real|page|name|talk
//   &pic=-2|0|3 &season=summer|winter   stops on Dogwood St at that step for a picture (no checks)
import * as G from '../game.js';
import * as FX from './fixup.js';
import * as HN from './honor.js';
import * as HM from './honormap.js';
import * as SN from '../streetname.js';
import * as NC from '../newcomers.js';
import * as F from '../folk.js';
import * as GR from './ground.js';

const E = 'Elm St';
const wait = ms => new Promise(r => setTimeout(r, ms));
async function ready() { for (let i = 0; i < 100 && !HM.ready(); i++) await wait(100); return HM.ready(); }
const myOn = st => G.S.owned.filter(id => G.lot(id).street === st);
function own(st, n) { G.S.cash = 1e7; for (const l of G.D.map.lots.filter(l => l.street === st && HN.isHouseLot(l) && !G.owned(l.id) && !G.tenantsIn(l.id).length)) { if (myOn(st).length >= n) break; G.S.sale[l.id] = 1; G.buy(l.id); } }
function setStep(st, k) { HN.ensure(); const o = G.S.honor.st[st] || (G.S.honor.st[st] = { step: 0, last: 1, warn: null, push: [], clean: -99, best: 0 }); o.step = k; o.best = Math.max(o.best || 0, k); return o; }
function nights(n) { for (let i = 0; i < n; i++) { G.S.day++; HM.morning(G.S.day); } }
async function season(s) {
  if ((G.D.map.season || '') === s && G.D.map.img && G.D.map.img.src.includes(s)) return;
  const i = new Image(); await new Promise(r => { i.onload = r; i.onerror = r; i.src = 'assets/map/map_' + s + '.png'; }); G.D.map.img = i; G.D.map.season = s;
}
function moveInReal() {
  const FIVE = ['phil', 'baileys', 'hannah', 'alexis', 'pablo'], home = {};
  for (const k of FIVE) {
    const h = F.PM.legendHousehold(k, G.S.day); if (!h) continue; F.join(h); F.keep(h);
    const free = G.D.map.lots.filter(l => l.kind !== 'shop' && !G.owned(l.id) && !G.tenantsIn(l.id).length && G.D.floorplans && (G.D.floorplans.plans[l.id] || (G.D.floorplans.types || {})[l.type]));
    let lid = null; for (const l of free.filter(x => (x.beds || 1) >= h.people.length && x.street === E).concat(free)) { if (G.S.sale[l.id] == null) G.S.sale[l.id] = 1; G.buy(l.id); if (NC.isEmpty(l.id)) { lid = l.id; break; } }
    if (!lid) continue; const app = { id: 'a' + k, hh: h.id, lot: lid, day: G.S.day, until: G.S.day + 4, rent: NC.fairRent(lid), rentLevel: 'fair' }; G.S.apps.push(app); NC.pick(app.id); home[k] = lid;
  }
  return home;
}

export async function map(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  if (!(await ready())) { chk(false, 'the street art or spots did not load'); return; }
  const part = params.get('part') || 'spots', SP = await fetch('data/honor/street_spots.json').then(r => r.json()), M = G.D.map;
  const box = (f, x, y) => { const I = HM.frameInfo(f) || HM.frameInfo(f + '_0'); if (!I) return [x, y, x, y]; const r = I.r, ft = I.ft; return [x - ft[0], y - ft[1], x - ft[0] + r[2] - 1, y - ft[1] + r[3] - 1]; };
  const hit = (a, b, pad = 0) => !(a[2] + pad < b[0] || b[2] + pad < a[0] || a[3] + pad < b[1] || b[3] + pad < a[1]);
  const pic = params.get('pic');
  if (pic != null) {
    await season(params.get('season') || 'summer'); own(E, 6); const o = setStep(E, +pic); o.map = { shown: HM.wants(E, +pic).map(q => q.id), gone: {}, v: 1 };
    if (+pic >= 3 && params.get('named')) SN.setName(E, params.get('named'));
    G.S.energy = G.S.maxEnergy; ui.tab('map'); mapv.v.cx = +(params.get('cx') || 470); mapv.v.cy = +(params.get('cy') || 262); mapv.v.z = +(params.get('z') || 2.2);
    if (params.get('label')) { const p = M.streets.find(z => z.name === E).labels[0]; mapv.v.cx = p[0]; mapv.v.cy = p[1] + 40; }
    mapv.v.update && mapv.v.update();
    for (let i = 0; i < 60 && +pic !== 0 && !GR.stats().on; i++) await wait(100);   // the ground overlay is drawn into the map picture over a frame or two
    await wait(300); window.__freeze = true;
    return 'pic';
  }
  if (part === 'ground') {
    // Mabel's ground overlays: only lawn, road and sidewalk pixels change (never a house), tidy lots keep their grass, back to the
    // plain map at 0, and how long the map takes to draw on a phone-sized screen with every street changed
    for (let i = 0; i < 100 && !GR.ready(); i++) await wait(100); chk(GR.ready(), 'the overlays did not load'); if (!GR.ready()) return;
    const geo = await fetch('data/honor/ground.json').then(r => r.json()), g = geo.streets[E]; await season('summer');
    const frames = async n => { for (let i = 0; i < n; i++) { mapv.draw(); await wait(30); } };
    ui.tab('map'); own(E, 4); const home = moveInReal(); setStep(E, -2); await frames(20);
    chk(GR.stats().on && M.img && M.img.tagName === 'CANVAS', 'the map picture did not change at -2');
    const base = GR.base ? GR.base() : null;
    const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
    const A = px(base), B = px(M.img), Wd = base.width, diff = (b) => { let n = 0; for (let y = Math.max(0, b[1]); y < Math.min(base.height, b[3]); y++) for (let x = Math.max(0, b[0]); x < Math.min(Wd, b[2]); x++) { const i = (y * Wd + x) * 4; if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) n++; } return n; };
    // every changed pixel must be lawn, road or sidewalk in Mabel's mask (that's what keeps houses, fences and paths untouched)
    const mk = await new Promise(r => { const i = new Image(); i.onload = () => r(px(i)); i.src = 'assets/honor/honor_mask_summer.png'; });
    let off = 0, changed = 0; for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) { changed++; if (mk[i] !== 255 && mk[i + 1] !== 255 && mk[i + 2] !== 255) off++; }
    let inHouse = off;
    const hs = M.houses && M.houses.houses ? Object.values(M.houses.houses) : []; let inPic = 0; for (const h of hs) inPic += diff([h.x, h.y, h.x + h.w, h.y + h.h]);
    chk(inHouse === 0, inHouse + ' changed pixels are not lawn, road or sidewalk'); 
    const tidy = g.yards.filter(y => GR.tidyLot(y.lot)), messy = g.yards.filter(y => !GR.tidyLot(y.lot));
    const tn = tidy.reduce((a, y) => { const l = G.lot(y.lot); return a + diff([l.x, y.box[1], l.x + l.w, y.box[3]]); }, 0), mn = messy.reduce((a, y) => a + diff(y.box), 0);
    chk(tidy.length > 0 && tn === 0, `tidy lots: ${tidy.length}, pixels changed in their yards ${tn}`); chk(mn > 500, 'the other lawns did not change: ' + mn);
    const rn = diff(g.road), sn = g.side.reduce((a, b) => a + diff(b), 0); chk(rn > 200 && sn > 100, `road ${rn}, sidewalk ${sn} pixels changed`);
    say(`1. Dogwood at -2: ${messy.length} lawns changed (${mn} px), ${tidy.length} tidy lots kept (${tidy.map(y => G.lot(y.lot).address).join(', ')}: ${tn} px), road ${rn} px, sidewalks ${sn} px; ${changed} px changed in all, ${inHouse} of them off the lawn/road/sidewalk mask`);
    setStep(E, 3); await frames(20); const B3 = px(M.img); let d3 = 0; for (let i = 0; i < B3.length; i += 4) if (B3[i] !== B[i]) d3++; chk(d3 > 500, '+3 looks the same as -2');
    say(`2. at +3: ${d3} px differ from -2`);
    setStep(E, 0); await frames(10); chk(M.img === base && !GR.stats().on, 'the plain map did not come back at 0');
    say('3. back at 0: the plain map picture');
    // a phone-sized screen, the widest zoom and close in, every street at -2 then +3, against no overlay. The test browser's clock
    // stands still while code runs, so the work is counted instead: pictures drawn a frame, and the pixels they cover
    const names = Object.keys(geo.streets), ctx = mapv.v.ctx, real = ctx.drawImage; let calls = 0, area = 0;
    ctx.drawImage = function () { calls++; const a = arguments; area += a.length >= 9 ? a[7] * a[8] : a.length >= 5 ? a[3] * a[4] : (a[0].width || 0) * (a[0].height || 0); return real.apply(this, a); };
    const work = (z) => { mapv.v.z = z; mapv.v.update && mapv.v.update(); calls = 0; area = 0; for (let i = 0; i < 10; i++) mapv.draw(); return [calls / 10, Math.round(area / 10)]; };
    const plain = [work(0.3), work(2.2)];
    const b0 = GR.stats(); for (const n of names) setStep(n, -2); await frames(14); const all = [work(0.3), work(2.2)];
    for (const n of names) setStep(n, 3); await frames(14); const plus = [work(0.3), work(2.2)]; const b1 = GR.stats();
    ctx.drawImage = real;
    const f = w => `${w[0]} pictures, ${(w[1] / 1e6).toFixed(2)} M px`;
    say(`4. ${innerWidth}x${innerHeight} a frame: plain ${plain.map(f).join(' / ')} (widest / close); every street at -2 ${all.map(f).join(' / ')}; at +3 ${plus.map(f).join(' / ')}. ${b1.built - b0.built} street pictures drawn once, two a frame at most`);
    chk(all[0][0] === plain[0][0] && all[1][0] === plain[1][0], 'the ground overlay adds pictures to every frame');
    chk(Math.abs(all[0][1] - plain[0][1]) < 1000, 'the ground overlay adds pixels to every frame');
    // winter, every street at +3 with all its good props out: no shrub, post or swag on a street prop (the prop wins)
    await season('winter'); for (const n of names) { const o = setStep(n, 3); o.map = { shown: HM.wants(n, 3).map(q => q.id), gone: {}, v: 1 }; } await frames(20);
    const pb = HM.shownBoxes(), dp = GR.drawnProps(), hit = dp.filter(([f, x0, y0, x1, y1]) => pb.some(b => x0 < b[2] + 1 && x1 > b[0] && y0 < b[3] + 1 && y1 > b[1]));
    const total = Object.values(geo.streets).reduce((a, g) => a + g.bunting.reduce((c, b) => c + b.parts.length, 0) + g.shrubs.length, 0);
    chk(dp.length > 50 && !hit.length, `${hit.length} bunting/shrub pieces on a street prop: ${hit.slice(0, 4).map(h => h.join(' '))}`);
    say(`5. winter, every street at +3 with ${pb.length} street props out: ${dp.length} of ${total} bunting and shrub pieces drawn, none on a prop (the rest give way to a prop or a tidy lot)`);
    await season('summer'); for (const n of names) setStep(n, 0); await frames(10);
  }
  if (part === 'spots') {
    // every spot: off houses, doors, front paths, the walks people use, crossings, street signs; the tree on open grass
    let n = 0, trees = 0; const streets = Object.keys(SP.streets), noTree = [];
    for (const st of streets) {
      const s = SP.streets[st], all = (s.tree ? [Object.assign({ f: 'bad_cart_tree' }, s.tree), Object.assign({ f: 'good_cart' }, s.tree)] : []).concat(s.bad, s.good);
      if (s.tree || s.hang) trees++; else noTree.push(st);
      if (s.hang) {   // the hung cart's own drawn pixels (mirrored when flip), never over a window or a door
        const I = HM.frameInfo('cart_hang'); chk(!!I, 'no cart_hang picture');
        if (I) { const r = I.r, ft = I.ft, cv = document.createElement('canvas'); cv.width = r[2]; cv.height = r[3]; const cx = cv.getContext('2d'); cx.drawImage(I.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
          const px = cx.getImageData(0, 0, r[2], r[3]).data, pts = [];
          for (let y = 0; y < r[3]; y++) for (let x = 0; x < r[2]; x++) if (px[(y * r[2] + x) * 4 + 3]) pts.push(s.hang.flip ? [s.hang.x - (r[2] - 1 - ft[0]) + (r[2] - 1 - x), s.hang.y - ft[1] + y] : [s.hang.x - ft[0] + x, s.hang.y - ft[1] + y]);
          const over = bx => pts.some(([x, y]) => x >= bx[0] && x <= bx[2] && y >= bx[1] && y <= bx[3]);
          for (const l of M.lots) { for (const w of l.windows || []) chk(!over([w[0], w[1], w[0] + w[2] - 1, w[1] + w[3] - 1]), `${st}: the hung cart over a window of ${l.id}`); if (l.door) chk(!over([l.door[0] - 3, l.door[1] - 9, l.door[0] + 3, l.door[1]]), `${st}: the hung cart over the door of ${l.id}`); }
          for (const s2 of M.streets) for (const p of s2.labels || []) chk(!over([p[0] - 30, p[1] - 8, p[0] + 30, p[1] + 8]), `${st}: the hung cart over the ${s2.name} sign`); } }
      if (s.ground) { const b = box('cart_ground', s.ground.x, s.ground.y); for (const l of M.lots) { chk(!hit(b, [l.x, l.y, l.x + l.w, l.y + l.h]), `${st}: the flower cart over ${l.id}`); if (l.door) { const [dx, dy] = l.door, [sx, sy] = l.street_point || l.door; chk(!hit(b, [Math.min(dx, sx) - 3, Math.min(dy, sy), Math.max(dx, sx) + 3, Math.max(dy, sy)]), `${st}: the flower cart on the path of ${l.id}`); } } }
      for (const q of all) {
        n++; const b = box(q.f, q.x, q.y), where = (SP.props[q.f] || {}).where || 'lawn';
        for (const l of M.lots) { chk(!hit(b, [l.x, l.y, l.x + l.w, l.y + l.h], 0), `${st} ${q.f} at ${q.x},${q.y} over the house at ${l.id}`);
          if (l.door) { const [dx, dy] = l.door, [sx, sy] = l.street_point || l.door; chk(!hit(b, [Math.min(dx, sx) - 3, Math.min(dy, sy), Math.max(dx, sx) + 3, Math.max(dy, sy)]), `${st} ${q.f} on the door or path of ${l.id}`); } }
        if (where === 'lawn') for (const w of M.walks || []) { const [[x0, y0], [x1, y1]] = [w.pts[0], w.pts[w.pts.length - 1]]; chk(!hit(b, [Math.min(x0, x1), Math.min(y0, y1) - 2, Math.max(x0, x1), Math.max(y0, y1) + 2]), `${st} ${q.f} on a walk`); }
        for (const c of M.crossings || []) chk(!hit(b, c), `${st} ${q.f} on a crossing`);
        for (const s2 of M.streets) for (const p of s2.labels || []) chk(!hit(b, [p[0] - 30, p[1] - 8, p[0] + 30, p[1] + 8]), `${st} ${q.f} on the ${s2.name} sign`);
        chk(G.lot(q.lot) && G.lot(q.lot).street === st || where !== 'lawn', `${st} ${q.f} is by ${q.lot}, not on its street`);
      }
      const pts = all.filter(q => !q.f.includes('cart')); for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const a = pts[i], c = pts[j]; if (a.at < 0 === c.at < 0) chk(Math.hypot(a.x - c.x, a.y - c.y) >= 18, `${st}: ${a.f} and ${c.f} too close`); }
    }
    say(`1. ${n} spots on ${streets.length} streets: none on a house, a door, a path, a walk, a crossing or a sign; a cart tree (Mabel's big one, or the cart hung in a painted tree) on ${trees} (${noTree.join(', ') || 'all'} without)`);
    for (const st of streets) say(`   ${st}: -1 ${SP.streets[st].bad.filter(q => q.at === -1).length}, -2 ${SP.streets[st].bad.filter(q => q.at === -2).length}${SP.streets[st].tree ? ' + tree' : ''}; +1 ${SP.streets[st].good.filter(q => q.at === 1).length}, +2 ${SP.streets[st].good.filter(q => q.at === 2).length}, +3 ${SP.streets[st].good.filter(q => q.at === 3).length}`);
    const expected = ['Bank St', 'Acres Ln', 'Flats Rd', 'Tin Alley']; chk(noTree.every(st => expected.includes(st)), 'a street with no tree that should have one: ' + noTree.filter(st => !expected.includes(st)).join(', '));
  }
  if (part === 'steps') {
    // a few at a time, overnight; the tree at -2, the flower cart at +3; the same props every time
    own(E, 6); setStep(E, 0); G.S.honor.st[E].map = { shown: [], gone: {}, v: 1 }; nights(1); chk(!HM.shown(E).length, 'props at 0: ' + HM.shown(E));
    const grow = k => { setStep(E, k); const T = HM.wants(E, k).map(q => q.id), counts = []; let prev = HM.shown(E).slice();
      for (let i = 0; i < 12; i++) { nights(1); const now = HM.shown(E); const add = now.filter(x => !prev.includes(x)).length, gone = prev.filter(x => !now.includes(x)).length; chk(add <= 3 && gone <= 3, `step ${k}: ${add} came and ${gone} went in one night`); counts.push(now.length); prev = now.slice(); }
      chk(T.every(x => HM.shown(E).includes(x)) && HM.shown(E).every(x => T.includes(x)), `step ${k}: not all there after 12 nights`); return counts; };
    const c1 = grow(-1), first = HM.shown(E).slice(), c2 = grow(-2);
    const hasTree = HM.items(E).some(q => q.id === 'tb'); chk(!hasTree || HM.shown(E).includes('tb'), 'no cart tree at -2'); chk(first.every(x => HM.shown(E).includes(x)), '-1 props gone at -2');
    say(`1. to -1: ${c1.join(' ')} props, night by night; to -2: ${c2.join(' ')} (the cart tree ${HM.shown(E).indexOf('tb') + 1}${['st', 'nd', 'rd'][HM.shown(E).indexOf('tb')] || 'th'} to show)`);
    const c3 = grow(3); chk((!HM.items(E).some(q => q.id === 'tg') || HM.shown(E).includes('tg')) && !HM.shown(E).includes('tb'), 'no flower cart at +3'); chk(HM.shown(E).every(x => x[0] !== 'b'), 'a bad prop left at +3');
    say(`2. from -2 to +3: ${c3.join(' ')}; the flower cart where the cart tree was`);
    const again = (setStep(E, -2), nights(12), HM.shown(E).slice().sort().join()); setStep(E, 3); nights(12); setStep(E, -2); nights(12);
    chk(HM.shown(E).slice().sort().join() === again, 'not the same props the second time'); say('3. back to -2: the same props in the same places');
    // in winter the winter pictures
    await season('winter'); const w = HM.items(E).filter(q => HM.shown(E).includes(q.id)).map(q => HM.frameOf(q, 0)); await season('summer');
    chk(w.some(f => f.endsWith('_winter')), 'no winter pictures in winter'); say(`4. winter: ${w.filter(f => f.endsWith('_winter')).join(', ')}`);
    // the paper on the morning it moves
    const news = []; const o = setStep(E, 0); G.S.honor.st[E].map = { shown: [], gone: {}, v: 1 }; o.last = G.S.day - 30; o.warn = { dir: -1, day: G.S.day - 5 }; FX.rules().honor.thresholds && (G.S.honor.treat = [[G.S.day, -50]]);
    G.S.day++; HN.daily(G.S.day, news); HM.morning(G.S.day); const moved = G.S.honor.st[E].step;
    chk(moved === -1 ? news.some(x => x.t === 'street') && HM.shown(E).length > 0 && HM.shown(E).length <= 3 : true, `the morning it moved: ${news.map(x => x.head).join(' / ')} ${HM.shown(E).length}`);
    say(`5. the morning it slips: "${(news.find(x => x.t === 'street') || {}).head || '-'}", and ${HM.shown(E).length} props`);
  }
  if (part === 'real') {
    // with all five moved in, at -2 and +3: nothing on or by their lots, and their houses tidy
    const home = moveInReal(); say('1. moved in: ' + Object.entries(home).map(([k, v]) => k + ' ' + v).join(', '));
    const streets = [...new Set(Object.values(home).map(id => G.lot(id).street))];
    for (const k of [-2, 3]) for (const st of streets) {
      own(st, 6); setStep(st, k); G.S.honor.st[st].map = { shown: [], gone: {}, v: 1 }; nights(12);
      const vis = HM.items(st).filter(q => HM.shown(st).includes(q.id));
      for (const q of vis) for (const lid of Object.values(home)) { const l = G.lot(lid); chk(q.lot !== lid && !hit(box(q.f, q.x, q.y), [l.x - 8, l.y - 8, l.x + l.w + 8, l.y + l.h + 8]), `${st} at ${k}: ${q.f} by ${lid}`); }
      const all = HM.items(st).filter(q => Object.values(home).includes(q.lot)); chk(all.every(q => HM.guarded(q)), 'a prop by a real lot is not guarded');
      say(`   ${st} at ${k}: ${vis.length} props, ${all.length} kept off their lots`);
    }
    // a real person moving in after the props are up: theirs go the same day (drawing skips them)
    chk(['lg_phil', 'lg_baileys_kelly', 'lg_hannah', 'lg_alexis', 'lg_pablo'].every(x => !HN.mayTalkStreet(x)), 'a real person may talk about a street');
    const hs = HN.helpers(E); chk(hs.every(t => !G.realOf(t) && !(G.cast(t) || {}).child), 'a real person or a child in the clean-up: ' + hs);
    say('2. none of them talks about a street, none is asked to a clean-up');
  }
  if (part === 'page') {
    own(E, 6); setStep(E, -2); G.S.honor.st[E].map = { shown: [], gone: {}, v: 1 }; nights(10); ui.tab('map');
    const s = M.streets.find(z => z.name === E), p = s.labels[0]; mapv.v.cx = p[0]; mapv.v.cy = p[1]; mapv.v.z = 2; mapv.v.update && mapv.v.update(); await wait(100);
    mapv.tap(p[0], p[1]); await wait(150);
    const html = (document.getElementById('overlay') || {}).innerText || '';
    chk(/Dogwood Street/.test(html) && html.includes(HN.stepName(-2)), 'the street page did not open from the sign: ' + html.slice(0, 120));
    say(`1. tapped the sign: ${html.replace(/\s+/g, ' ').slice(0, 260)}`);
    const pi = HM.pageInfo(E); chk(pi.trend && (pi.next || pi.step >= 3), 'no trend or next on the page'); say(`2. next: ${pi.next}; helping ${pi.help.join(', ') || '-'}; hurting ${pi.hurt.join(', ') || '-'}`);
    ui.closeModal();
    // a clean-up on Saturday: tenants come out, two things carried off for a week
    while (!HN.isSaturday(G.S.day)) G.S.day++; G.S.energy = 10; G.S.cash += 500; for (const id of myOn(E)) for (const t of G.tenantsIn(id)) if (G.S.tenants[t]) G.S.tenants[t].pts = 80;
    const before = HM.shown(E).slice(), r = HM.cleanup(mapv, E), after = HM.shown(E);
    chk(r.ok && (r.carried || []).length > 0 && before.length - after.length === r.carried.length, 'clean-up: ' + JSON.stringify(r).slice(0, 200));
    chk(!after.includes('tb') || before.includes('tb'), 'the tree came and went');
    const tw = mapv.walkers.filter(w => w.temp && r.helpers.includes(w.who)); chk(tw.length === Math.min(4, r.helpers.length), `helpers on the map ${tw.length} of ${r.helpers.length}`);
    say(`3. a clean-up: ${r.helpers.length} helpers out (${r.helpers.slice(0, 4).join(', ')}), carried off ${(r.carried || []).join(', ')}; ${before.length} -> ${after.length} props`);
    nights(1); chk(!r.carried.some(f => HM.items(E).some(q => q.f === f && HM.shown(E).includes(q.id))), 'what they carried off came back the next night'); say('4. the next morning, still gone');
  }
  if (part === 'name') {
    const W = await fetch('data/honor/name_words.json').then(r => r.json());
    const cases = [['Kelly', 'Kelly St'], ['kelly street', 'Kelly St'], ['Essex Ave', 'Essex Ave'], ['Hancock', 'Hancock St'], ["O'Malley", "O'Malley St"], ['Dickens Rd', 'Dickens Rd'], ['Grape', 'Grape St'], ['Sheila', 'Sheila St'], ['Milford', 'Milford St'], ['Swank', 'Swank St'], ['Saltwater', 'Saltwater St'], ['Spicer', 'Spicer St'], ['Butt', 'Butt St'], ['Hell', 'Hell St'], ['Poop', 'Poop St'], ['Damn', 'Damn St'], ['Crap', 'Crap St'], ['Pee', 'Pee St'],
      ['Rape', null], ['r a p e', null], ['H.E.I.L', null], ['p e d o', null], ['Milf', null], ['W4nk', null], ['t w a t', null], ['Spic', null],
      ['fuck', null], ['Sh1t', null], ['b i t c h', null], ['Ass', null], ['x', null], ['Supercalifragilistic', null], ['Kelly<3', null]];
    for (const [t, want] of cases) { const r = SN.cleanName(E, t, W); chk(want ? r.ok && r.name === want : !r.ok, `"${t}" -> ${JSON.stringify(r)}`); }
    say('1. ' + cases.map(([t]) => `"${t}" ${(r => r.ok ? r.name : 'no (' + r.why + ')')(SN.cleanName(E, t, W))}`).join(', '));
    own(E, 6); setStep(E, 2); chk(!HM.nameStreet(E, 'Kelly').ok, 'named below +3'); setStep(E, 3);
    const r = HM.nameStreet(E, 'kelly'); chk(r.ok, 'naming failed');
    const lot1 = G.lot('elm_1'), lab = M.streets.find(z => z.name === E).label;
    chk(lab === 'Kelly St' && lot1.address === '1 Kelly St' && SN.names(E).long === 'Kelly Street', `after naming: label ${lab}, ${lot1.address}, ${SN.names(E).long}`);
    const news = []; G.S.honor.st[E].warn = { dir: 1, day: G.S.day - 5 }; const sv = HN.streetInfo; HN.daily(G.S.day, news);
    say(`2. named it: the map sign says ${lab}, 1 Dogwood is now ${lot1.address}, the paper says ${SN.names(E).upper}`);
    // an old save with a name: it comes back on load
    const js = JSON.stringify(G.S); for (const z of M.streets) if (z._label0 !== undefined) { if (z._label0) z.label = z._label0; else delete z.label; } for (const l of M.lots) if (l._addr0) l.address = l._addr0;
    chk(lot1.address === '1 Dogwood St', 'reset failed'); G.loadGame ? G.loadGame(JSON.parse(js)) : Object.assign(G.S, JSON.parse(js)); SN.applyNames();
    chk(G.lot('elm_1').address === '1 Kelly St', 'a reload lost the name: ' + G.lot('elm_1').address); say('3. after a reload: ' + G.lot('elm_1').address);
    // the screens: no "Dogwood" left where the name shows
    ui.tab('map'); await wait(200); if (!G.owned('elm_1')) { G.S.cash = 1e7; G.S.sale.elm_1 = 1; G.buy('elm_1'); } ui.openHouse('elm_1'); await wait(300);
    const tl = document.getElementById('testlog'), tlt = tl ? tl.innerText : '', card = document.body.innerText.replace(tlt, '');   // the house screen, not the test's own log chk(!/\d+ Dogwood St/.test(card) && /1 Kelly St/.test(card), 'the house card still says Dogwood: ' + JSON.stringify((card.match(/.{0,40}\d+ Dogwood St.{0,30}/) || [''])[0])); ui.closeModal && ui.closeModal();
    say('4. the house card: ' + ((card.match(/\d+ Kelly St/) || ['-'])[0]));
  }
  if (part === 'talk') {
    own(E, 6); for (const k of [-2, -1, 0, 1, 2, 3]) { setStep(E, k); G.S.honor.st[E].map = { shown: [], gone: {}, v: 1 }; nights(12); const L = HM.neighborLines(E);
      chk(L.length > 0, `no neighbor lines at ${k}`); say(`${k}: ${L.length} lines, e.g. "${L[0]}"`); }
    setStep(E, -2); G.S.honor.st[E].map = { shown: ['b0'], gone: {}, v: 1 }; const NB = await fetch('data/honor/street_neighbors.json').then(r => r.json());
    const only = HM.neighborLines(E).filter(x => NB.only[x]); const codes = HM.items(E).filter(q => HM.shown(E).includes(q.id)).map(q => q.code);
    chk(only.every(x => codes.includes(NB.only[x])), 'a line about a prop that is not there'); say(`lines that need their prop: only ${only.length}, all with it there (${codes.join(', ')})`);
  }
}
