// Kip, round 5 (honor) step 2b: Mabel's ground overlays (assets/honor/honor3.png, her README in scratchpad/mabel/honor3/out).
// A street's level shows from the widest zoom: dead lawns, cracked and patched road, heaved slabs at -1 and -2; mown stripes,
// fresh road and clean slabs at +2 and +3 (flowers along the walk at +3 in the warm seasons). Road and sidewalk change for the whole
// street; lawns change lot by lot, and a tidy lot (a real person's home, a home with kids: tidyLot below; the props use it too, so it changes as people move in) keeps the plain grass at any level.
// Each street is drawn once into a saved picture, through Mabel's mask (lawn, road and sidewalk pixels only, never a house), and the
// saved pictures go onto a copy of the map picture. The map then draws that copy as its ground, under cars, people and props, at the
// same cost per frame as before. A street is redrawn only when its level, its tidy lots or the season change, at most two a frame.
// The +3 bunting and the winter shrubs (+2, +3) are drawn over the ground by name, at the spots ground_geo.py worked out from the
// README's rules; their art is being redrawn, and lands by its own size. The gold label for a street the player named is here too.
import * as G from '../game.js';
import * as HN from './honor.js';
import * as HD from '../hoods.js';
import { FONT, FS, INK as INK0 } from '../pixel.js';

let GEO = null, META = null, SHEET = null, loading = null;
let MASK = {}, TILE = {};
const fresh = () => ({ bunt: {}, base: null, comp: null, key: {}, pics: {}, season: null, dirty: new Set(), on: false, built: 0, ms: 0 });
let st8 = fresh();
// one neighborhood at a time, the one on screen, from its own folder (Midtown: data/honor/ + assets/honor/; another: <its map folder>honor/).
// Midtown's is kept while you're away; another neighborhood's goes when you leave it. Its street names come keyed ("northside:Cedar Rd").
let HOOD = 'midtown'; const KEEP = {};
const dirs = h => h === 'midtown' ? ['data/honor/', 'assets/honor/'] : [HD.folder(h) + 'honor/', HD.folder(h) + 'honor/'];
function use(h) {
  if (!h || h === HOOD) return;
  if (HOOD === 'midtown') KEEP.midtown = { GEO, META, SHEET, loading, MASK, TILE, st8 };
  HOOD = h; const k = KEEP[h];
  if (k) ({ GEO, META, SHEET, loading, MASK, TILE, st8 } = k);
  else { GEO = META = SHEET = loading = null; MASK = {}; TILE = {}; st8 = fresh(); load(); }
}
const here = () => use(HD.current && HD.current());
const getJ = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
const pic = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
export function load() {
  if (loading || typeof fetch === 'undefined') return loading;
  const h = HOOD, [dd, da] = dirs(h);
  if (((HD.meta && HD.meta(h)) || {}).honor === false) return (loading = Promise.resolve(false));   // no street looks there (Commerce Row: a street's name comes from houses)
  loading = Promise.all([getJ(dd + 'ground.json'), getJ(da + 'honor3.json'), pic(da + 'honor3.png')])
    .then(([g, m, i]) => {
      if (h !== HOOD) return false;   // you went somewhere else meanwhile
      if (g && h !== 'midtown') { const ks = {}; for (const n of Object.keys(g.streets || {})) ks[HD.key(h, n)] = g.streets[n]; g.streets = ks; }
      GEO = g; META = m; SHEET = i; return true;
    });
  return loading;
}
export const ready = () => { here(); return !!(GEO && META && SHEET); };
export const base = () => st8.base;
export const stats = () => ({ built: st8.built, ms: st8.ms, on: st8.on, streets: Object.keys(st8.pics).length });
const seasonNow = () => G.D.map.season || G.seasonNow();
function mask(season) {
  if (MASK[season] !== undefined) return MASK[season];
  MASK[season] = null; const box = MASK; if (((HD.meta && HD.meta(HOOD)) || {}).honor === false) return null;
  pic(dirs(HOOD)[1] + 'honor_mask_' + season + '.png').then(i => {
    if (!i) return; const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0);
    box[season] = { w: i.width, h: i.height, d: x.getImageData(0, 0, i.width, i.height).data };
  });
  return null;
}
// a frame off the sheet, as its own little canvas (turned a quarter for a north-south street)
function tile(name, rot) {
  const k = name + (rot ? '@r' : ''); if (TILE[k]) return TILE[k];
  const r = META && META.frames[name]; if (!r) return null;
  const c = document.createElement('canvas'), x = c.getContext('2d');
  if (!rot) { c.width = r[2]; c.height = r[3]; x.drawImage(SHEET, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); }
  else { c.width = r[3]; c.height = r[2]; x.translate(0, r[2]); x.rotate(-Math.PI / 2); x.drawImage(SHEET, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); }   // as PIL's ROTATE_90
  return (TILE[k] = c);
}
// tile it over a box (world pixels, x1/y1 exclusive), lined up so the tile's (0,0) is at world (ox, oy) plus whole tiles
function tileInto(ctx, t, box, ox, oy, bx, by) {
  if (!t) return; const [x0, y0, x1, y1] = box; if (x1 <= x0 || y1 <= y0) return;
  const tw = t.width, th = t.height, sx = x0 - ((((x0 - ox) % tw) + tw) % tw), sy = y0 - ((((y0 - oy) % th) + th) % th);
  ctx.save(); ctx.beginPath(); ctx.rect(x0 - bx, y0 - by, x1 - x0, y1 - y0); ctx.clip();
  for (let y = sy; y < y1; y += th) for (let x = sx; x < x1; x += tw) ctx.drawImage(t, x - bx, y - by);
  ctx.restore();
}
const LV = L => L <= -2 ? 'm2' : L === -1 ? 'm1' : L >= 2 ? 'p2' : null;
export function levelOf(name) { const o = S() && S().honor && S().honor.st && S().honor.st[name]; return o ? o.step || 0 : 0; }
const S = () => G.S;
// a lot that always stays tidy: a real person's home, or a home with a child in it (as people move in and out)
export const ext = { bare: null };   // ext.bare(id): a lot with no lawn yet (Cedarvale: meadow or a building site) keeps its own ground, like a tidy one
export const tidyLot = id => HN.protectedLot(id) || G.tenantsIn(id).some(t => !!(G.cast(t) || {}).child) || !!(ext.bare && ext.bare(id));
const tidyOn = g => g.yards.filter(y => tidyLot(y.lot)).map(y => y.lot);
// one street, drawn once: lawns (lot by lot, tidy lots skipped), flowers, road, line, sidewalks, each kept to its own mask channel
function build(name, L, season, M, boxes) {
  const g = GEO.streets[name], lv = LV(L), ts = season === 'winter' ? 'winter' : 'summer', rot = !g.ew;
  if (!lv) return null;
  const [bx, by, bx1, by1] = g.bbox, w = bx1 - bx, h = by1 - by;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const tx = tmp.getContext('2d');
  const acc = new Uint8ClampedArray(w * h * 4), tidy = new Set(tidyOn(g));
  const layer = (draw, ch) => {
    tx.clearRect(0, 0, w, h); draw(); const s = tx.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) {
      const my = by + y; if (my < 0 || my >= M.h) continue;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, a = s[i + 3]; if (!a) continue;
        const mx = bx + x; if (mx < 0 || mx >= M.w || M.d[(my * M.w + mx) * 4 + ch] !== 255) continue;
        if (a === 255 || !acc[i + 3]) { acc[i] = s[i]; acc[i + 1] = s[i + 1]; acc[i + 2] = s[i + 2]; acc[i + 3] = a; continue; }
        const fa = a / 255, ba = acc[i + 3] / 255 * (1 - fa), oa = fa + ba;
        for (let c = 0; c < 3; c++) acc[i + c] = (s[i + c] * fa + acc[i + c] * ba) / oa; acc[i + 3] = oa * 255;
      }
    }
  };
  const yards = g.yards.filter(y => !tidy.has(y.lot));
  // a tidy lot keeps its plain grass right up to its lines, even where a neighbor's yard box reaches over
  const keep = g.yards.filter(y => tidy.has(y.lot)), cut = () => { for (const y of keep) { const l = G.lot(y.lot); tx.clearRect(l.x - bx, y.box[1] - by, l.w, y.box[3] - y.box[1]); } };
  layer(() => { const t = tile(`grass_${lv}_${ts}`); for (const y of yards) tileInto(tx, t, y.box, 0, 0, bx, by); cut(); }, 0);
  if (L >= 3 && season !== 'winter') layer(() => { for (const y of yards) { const ns = y.d === 'E' || y.d === 'W'; tileInto(tx, tile('flowers_p3', ns), y.flowers, ns ? y.fo : 0, ns ? 0 : y.fo, bx, by); } cut(); }, 0);
  const o = (v) => g.ew ? [0, v] : [v, 0];
  layer(() => tileInto(tx, tile(`road_${lv}_${ts}`, rot), g.road, ...o(g.org.road), bx, by), 1);
  layer(() => {
    if (L < 0) tileInto(tx, tile(`line_${lv}`, rot), g.line_m, ...o(g.org.line_m), bx, by);
    else { tileInto(tx, tile('line_p2', rot), g.line_p, ...o(g.org.line_p), bx, by); g.edges.forEach((e, i) => tileInto(tx, tile('edge_p2', rot), e, ...o(g.org.edges[i]), bx, by)); }
  }, 1);
  layer(() => { const t = tile(`side_${lv}_${ts}`, rot); g.side.forEach((s, i) => tileInto(tx, t, s, ...o(g.org.side[i]), bx, by)); }, 2);
  const oc = out.getContext('2d'); oc.putImageData(new ImageData(acc, w, h), 0, 0);
  // +3: the bunting goes into the same saved picture (it doesn't move), posts first, a whole swag or none; a street prop wins
  const baked = (st8.bunt[name] = []);
  if (L >= 3) for (const b of g.bunting) {
    if ((b.lot && tidy.has(b.lot)) || !b.parts.every(([f, x, y]) => clearOf(boxes, f, x, y))) continue;
    baked.push(...b.parts);
    for (const [f, x, y] of b.parts.filter(p => p[0] === 'bunting_post').concat(b.parts.filter(p => p[0] !== 'bunting_post'))) { const r = META.frames[f]; if (r) oc.drawImage(SHEET, r[0], r[1], r[2], r[3], x - bx, y - by, r[2], r[3]); }
  }
  return out;
}
// each frame, before the map draws: is anything out of date? Rebuild at most two streets, then lay the saved pictures on a copy of the map
const clearOf = (boxes, f, x, y) => { const r = META.frames[f]; if (!r) return false; const x1 = x + r[2], y1 = y + r[3]; const kz = HD.keepBoxes(HOOD); if (kz && kz.some(b => x <= b[2] && x1 > b[0] && y <= b[3] && y1 > b[1])) return false; return !boxes.some(b => x < b[2] + 1 && x1 > b[0] && y < b[3] + 1 && y1 > b[1]); };
const inBox = (bb, boxes) => boxes.filter(b => b[0] < bb[2] && b[2] > bb[0] && b[1] < bb[3] && b[3] > bb[1]);
export function before(propBoxes) {
  if (!ready() || !HN.on() || !S() || !S().honor || !G.D.map.img) return;
  const D = G.D.map, season = seasonNow(), M = mask(season); if (!M) return;
  if (D.img !== st8.comp) { st8.base = D.img; st8.dirty.add('*'); }
  if (season !== st8.season) { st8.season = season; st8.key = {}; }
  for (const name of Object.keys(GEO.streets)) {
    const L = levelOf(name), g = GEO.streets[name], pb = L >= 3 ? inBox(g.bbox, propBoxes || []) : [], k = (LV(L) ? L + '|' + tidyOn(g).join(',') + '|' + pb.join(';') : '') + '|' + season;
    if (st8.key[name] !== k) { st8.key[name] = k; st8.pics[name] = undefined; st8.dirty.add(name); }
  }
  if (!st8.dirty.size) return;
  let n = 0; const t0 = performance.now();
  for (const name of Object.keys(GEO.streets)) if (st8.pics[name] === undefined && n < 2) { st8.pics[name] = build(name, levelOf(name), season, M, inBox(GEO.streets[name].bbox, propBoxes || [])); n++; st8.built++; }
  st8.ms += performance.now() - t0;
  if (Object.values(st8.pics).some(p => p === undefined)) return;   // the rest next frame; the map keeps the old picture till then
  st8.dirty.clear();
  const any = Object.values(st8.pics).some(Boolean);
  if (!any) { st8.on = false; if (D.img === st8.comp) D.img = st8.base; return; }
  const b = st8.base; if (!st8.comp || st8.comp.width !== b.width || st8.comp.height !== b.height) { st8.comp = document.createElement('canvas'); st8.comp.width = b.width; st8.comp.height = b.height; }
  const cx = st8.comp.getContext('2d'); cx.clearRect(0, 0, b.width, b.height); cx.drawImage(b, 0, 0);
  for (const name of Object.keys(st8.pics)) { const p = st8.pics[name]; if (p) cx.drawImage(p, GEO.streets[name].bbox[0], GEO.streets[name].bbox[1]); }
  D.img = st8.comp; st8.on = true;
}
// the winter shrubs (+2, +3) over the ground, each frame (they twinkle); the bunting is in the street's saved picture
export function drawProps(ctx, t, propBoxes) {
  if (!ready() || !HN.on() || !S() || !S().honor) return;
  const season = seasonNow(), fr = n => META.frames[n], img = SHEET, boxes = propBoxes || [];
  // the street props (honormap.js) win: a swag, post or shrub that would touch one isn't drawn
  const clear = (f, x, y) => clearOf(boxes, f, x, y);
  const put = (f, x, y) => { const r = fr(f); ctx.drawImage(img, r[0], r[1], r[2], r[3], x, y, r[2], r[3]); };
  drawn.length = 0;
  for (const name of Object.keys(GEO.streets)) {
    const L = levelOf(name); if (L < 2 || season !== 'winter') continue; const g = GEO.streets[name];
    if (season === 'winter') {
      const f = fr('shrub_' + (Math.floor(t * 2) % 2)) ? 'shrub_' + (Math.floor(t * 2) % 2) : 'shrub_0';
      for (const q of g.shrubs) { if (tidyLot(q.lot) || !clear('shrub_0', q.x, q.y)) continue; put(f, q.x, q.y); drawn.push(['shrub_0', q.x, q.y]); }
    }
  }
}
const drawn = [];
export const drawnProps = () => drawn.concat(...Object.keys(st8.bunt).filter(n => st8.pics[n]).map(n => st8.bunt[n])).map(([f, x, y]) => { const r = META.frames[f]; return [f, x, y, x + r[2], y + r[3]]; });
// the street labels, drawn again over the map's own (the same boxes, so they cover them exactly) with the words centered in the box;
// a street the player named gets Mabel's gold label instead of the green one: the same height and text size, plain dark letters
export function drawLabels(map, named, textOf, openOf) {
  const v = map.v, ctx = v.ctx, k = v.dpr, r = ready() && META.frames.label_gold; if (v.z < 0.9) return;
  v.screen(); ctx.imageSmoothingEnabled = false;
  ctx.font = Math.round(FS.s * k) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const cap = ctx.measureText('H').actualBoundingBoxAscent || FS.s * k * 0.7;   // the words' capitals sit centered in the box
  const hud = (map._hud && map._hud.r) || [], under = (x0, y0, x1, y1) => hud.some(q => x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1]);
  for (const s of G.D.map.streets) {
    if (s.kind === 'alley') continue;
    for (const p of s.labels || []) {
      const [sx, sy] = v.ws(p[0], p[1]); if (sx < -60 || sy < -20 || sx > v.W + 60 || sy > v.H + 20) continue;
      const name = textOf(s), tw = ctx.measureText(name).width / k + 10; if (under(sx - tw / 2, sy - 9, sx + tw / 2, sy + 9)) continue;
      const ty = Math.round(sy * k + cap / 2);
      if (named(s.name) && r) {
        const gw = tw + 8, x0 = Math.round((sx - gw / 2 - 1) * k), y0 = Math.round((sy - 9) * k), W = Math.round((gw + 2) * k), Hh = Math.round(18 * k), sc = Hh / r[3], cp = Math.round(8 * sc);
        ctx.fillStyle = INK0; ctx.fillRect((sx - tw / 2 - 1) * k, (sy - 9) * k, (tw + 2) * k, 18 * k);   // the green one underneath goes
        ctx.drawImage(SHEET, r[0], r[1], 8, r[3], x0, y0, cp, Hh); ctx.drawImage(SHEET, r[0] + 12, r[1], 8, r[3], x0 + W - cp, y0, cp, Hh);
        const mid = Math.max(1, Math.round(4 * sc)); for (let x = x0 + cp; x < x0 + W - cp; x += mid) { const ww = Math.min(mid, x0 + W - cp - x); ctx.drawImage(SHEET, r[0] + 8, r[1], 4 * ww / mid, r[3], x, y0, ww, Hh); }
        ctx.fillStyle = '#4a2a10'; ctx.fillText(name, sx * k, ty);
      } else {
        const open = openOf(s);
        ctx.fillStyle = INK0; ctx.fillRect((sx - tw / 2 - 1) * k, (sy - 9) * k, (tw + 2) * k, 18 * k);
        ctx.fillStyle = open ? '#2f8a4a' : '#6d6a78'; ctx.fillRect((sx - tw / 2) * k, (sy - 8) * k, tw * k, 16 * k);
        ctx.fillStyle = open ? '#fff' : '#e6e3ee'; ctx.fillText(name, sx * k, ty);
      }
    }
  }
  ctx.textBaseline = 'middle';
}
