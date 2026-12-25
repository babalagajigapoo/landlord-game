// Furnishing a tenant's home by rule (Clover, 2026-12-21): given who lives there (personality, job, quirks, colors)
// and the layout's slots, choose the beds, couches, lamps, extras, curtains, floors and walls.
// The same people always get the same home; nothing here is saved. Empty houses get the landlord's plain set.
// A slot (data/layouts.json): { slot:'bed', room:'bed1', x, y, w, h, ax:'l'|'r'|'c', ay:'t'|'b', opt }
import { SP } from './sprites.js';

// ---------------------------------------------------------------- deterministic dice
export function hashStr(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) { let s = (typeof seed === 'number' ? seed : hashStr(seed)) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const pickW = (r, w) => { const ks = Object.keys(w).filter(k => w[k] > 0); let t = ks.reduce((a, k) => a + w[k], 0) * r(); for (const k of ks) { t -= w[k]; if (t <= 0) return k; } return ks[ks.length - 1]; };
const pick = (r, a) => a[Math.floor(r() * a.length)];

// ---------------------------------------------------------------- style profiles (weights; anything left out is 0 or the default)
// colors: names from data/home.json palette that this style leans to. floors/walls: frame names (wall paint/wallpaper colors filled in).
const BASE = {
  bed: { 'kit:bed_double': 3, 'kit:bed_single': 1, 'home:single_bed:metal': 2 }, couch: { 'kit:couch': 2, 'home:couch:saggy': 2 },
  seat2: { 'home:recliner:plaid': 1, 'kit:recliner': 1, 'home:beanbag:round': 1, 'kit:armchair': 0.5 }, tv: { 'kit:tv': 3, 'home:tv:flat': 2, 'home:tv:crt': 1 },
  lamp: { 'kit:lamp_floor': 2, 'home:floor_lamp:standard': 2 }, nightlamp: { 'kit:lamp_table': 2, 'home:table_lamp:standard': 2 }, nightstand: { 'kit:nightstand': 3 },
  dresser: { 'kit:dresser': 2, 'kit:wardrobe': 1, 'kit:bookshelf': 1 }, rug: { 'kit:rug_rect': 1, 'kit:rug_round': 1 }, plant: { 'kit:plant': 1, 'kit:plant_big': 1, 'home:plant_big:pot': 1 },
  chair: { 'kit:chair': 2, 'home:dining_chair:mismatched': 1 }, table: { 'kit:table': 1 }, walldeco: { 'kit:wall_picture_a': 1, 'kit:wall_picture_b': 1, 'kit:wall_picture_c': 1, 'kit:clock': 0.5 },
  curtain: { blinds: 1, blue: 1, pink: 0.4 }, colors: ['navy', 'gray', 'teal', 'oak'], extras: {}, clutter: 1, plants: 1, opt: 0.7,
  floors: { bed: ['floor_wood_oak', 'floor_carpet_berber'], liv: ['floor_wood_oak', 'floor_wood_honey'], kitch: ['floor_tile_kitchen', 'floor_lino_harvest'], bath: ['floor_tile_bath', 'floor_hex_white'] },
  walls: { bed: ['wall_paint_*', 'wall_beadboard'], liv: ['wall_paint_*', 'wall_wainscot_wood_*'], kitch: ['wall_wainscot_tile_*', 'wall_paint_*'], bath: ['wall_wainscot_bath_*'] }
};
const STYLES = {
  tidy: { bed: { 'kit:bed_double': 3, 'home:single_bed:metal': 2 }, couch: { 'kit:couch': 3 }, tv: { 'home:tv:flat': 3, 'kit:tv': 1 }, colors: ['navy', 'gray', 'white', 'sky', 'cream'], clutter: 0, plants: 1,
    floors: { bed: ['floor_wood_white', 'floor_carpet_navy', 'floor_wood_oak'], liv: ['floor_wood_white', 'floor_wood_herringbone'] }, walls: { bed: ['wall_paint_*', 'wall_wp_stripes_*'], liv: ['wall_paint_*', 'wall_beadboard'] } },
  cozy: { couch: { 'home:couch:saggy': 3, 'kit:couch': 1 }, seat2: { 'home:recliner:plaid': 4 }, colors: ['plaid brown', 'corduroy tan', 'flannel plaid', 'rust', 'walnut'], rug: { 'kit:rug_round': 2, 'kit:rug_rect': 1 },
    floors: { bed: ['floor_carpet_berber', 'floor_wood_walnut'], liv: ['floor_wood_walnut', 'floor_carpet_berber'] }, walls: { bed: ['wall_paneling_knotty', 'wall_wp_plaid_*'], liv: ['wall_paneling_knotty', 'wall_wainscot_wood_*'] } },
  retro: { couch: { 'home:couch:saggy': 4 }, tv: { 'home:tv:crt': 4, 'kit:tv': 1 }, lamp: { 'home:fun_lamp:lava': 0, 'kit:lamp_lava': 3, 'home:floor_lamp:standard': 2 }, colors: ['mustard', 'avocado', 'orange', 'harvest gold', 'rust'],
    floors: { bed: ['floor_shag_orange', 'floor_shag_avocado'], liv: ['floor_shag_orange', 'floor_shag_avocado', 'floor_wood_honey'], kitch: ['floor_lino_harvest', 'floor_lino_avocado'] }, walls: { bed: ['wall_wp_atomic_*', 'wall_paneling_70s'], liv: ['wall_paneling_70s', 'wall_wp_atomic_*'] } },
  grandma: { couch: { 'home:fancy_couch:loveseat_plastic': 4, 'home:couch:saggy': 1 }, nightstand: { 'home:side_table:doily': 3, 'kit:nightstand': 1 }, nightlamp: { 'home:table_lamp:porcelain': 3 },
    walldeco: { 'home:clock:cuckoo': 2, 'kit:wall_picture_a': 1, 'kit:wall_picture_c': 1 }, curtain: { pink: 2, blue: 1 }, colors: ['rose', 'floral', 'mint', 'butter', 'cream'], clutter: 0,
    floors: { bed: ['floor_carpet_rose', 'floor_carpet_lav'], liv: ['floor_carpet_rose', 'floor_wood_parquet'] }, walls: { bed: ['wall_wp_floral_*', 'wall_wp_cherries_*'], liv: ['wall_wp_floral_*', 'wall_wp_damask_*'] } },
  party: { couch: { 'home:couch:saggy': 2, 'kit:couch': 2 }, seat2: { 'home:beanbag:round': 4, 'kit:beanbag': 2 }, lamp: { 'kit:lamp_lava': 3 }, tv: { 'home:tv:flat': 3 }, colors: ['pink', 'lime', 'purple', 'yellow', 'red', 'teal'], clutter: 2,
    extras: { 'kit:drum_kit': 1, 'kit:guitar_stand': 1 }, walldeco: { 'kit:poster_band': 3 }, floors: { liv: ['floor_checker_bw', 'floor_shag_white'], bed: ['floor_shag_white', 'floor_carpet_lav'] }, walls: { liv: ['wall_wp_polka_*', 'wall_wp_palms_*'], bed: ['wall_wp_stars_*', 'wall_paint_*'] } },
  boho: { seat2: { 'home:beanbag:round': 2, 'kit:beanbag': 1 }, plant: { 'home:plant_big:pot': 2, 'kit:plants_cluster': 2, 'kit:plant_big': 1 }, plants: 3, walldeco: { 'kit:dreamcatcher': 3, 'kit:plant_hanging': 2 }, curtain: { blue: 1, pink: 1 },
    colors: ['teal', 'rust', 'mustard', 'purple', 'orange'], lamp: { 'kit:lamp_lava': 2, 'kit:lamp_floor': 1 }, extras: { 'kit:tarot_table': 1 },
    floors: { liv: ['floor_terracotta', 'floor_cork', 'floor_wood_barn'], bed: ['floor_cork', 'floor_wood_barn'] }, walls: { liv: ['wall_paint_*', 'wall_brick_red'], bed: ['wall_paint_*', 'wall_wp_palms_*'] } },
  office: { bed: { 'kit:bed_single': 1, 'home:single_bed:metal': 2, 'kit:bed_double': 1 }, couch: { 'kit:couch': 3 }, tv: { 'home:tv:flat': 3 }, dresser: { 'kit:bookshelf': 3, 'kit:dresser': 1 }, curtain: { blinds: 4 },
    colors: ['gray', 'black', 'navy', 'white', 'steel'], extras: { 'kit:desk': 4 }, walldeco: { 'kit:clock': 2, 'kit:calendar': 2 }, clutter: 0,
    floors: { liv: ['floor_carpet_navy', 'floor_wood_oak'], bed: ['floor_carpet_navy', 'floor_concrete_painted'] }, walls: { liv: ['wall_paint_*', 'wall_wp_stripes_*'], bed: ['wall_paint_*'] } },
  broke: { bed: { 'kit:futon': 2, 'home:starter_bed:cot': 2, 'kit:bed_single': 1 }, couch: { 'home:couch:saggy': 3 }, tv: { 'home:tv:crt': 4 }, dresser: { 'kit:wardrobe': 0, 'home:boxes:stack': 3, 'kit:shelf_junk': 0 }, curtain: { blinds: 2 },
    colors: ['gray', 'corduroy tan', 'navy', 'avocado'], clutter: 3, plants: 0, extras: { 'kit:newspaper_stack': 2, 'kit:boxes_stack': 2 }, opt: 0.5,
    floors: { liv: ['floor_concrete', 'floor_lino_brick'], bed: ['floor_concrete_painted', 'floor_carpet_berber'] }, walls: { liv: ['wall_cinderblock_*', 'wall_concrete_wall'], bed: ['wall_cinderblock_*', 'wall_paint_*'] } },
  sporty: { bed: { 'home:single_bed:metal': 3, 'kit:bed_double': 1 }, seat2: { 'home:beanbag:round': 3 }, colors: ['red', 'blue', 'lime', 'navy', 'black'], clutter: 2, extras: { 'kit:coat_rack': 1 },
    floors: { liv: ['floor_gym_mat', 'floor_wood_oak'], bed: ['floor_gym_mat', 'floor_carpet_navy'] }, walls: { liv: ['wall_paint_*', 'wall_brick_white'], bed: ['wall_paint_*', 'wall_wp_stripes_*'] } },
  dramatic: { couch: { 'home:fancy_couch:loveseat_plastic': 2, 'kit:couch': 2 }, curtain: { pink: 3 }, colors: ['burgundy', 'rose', 'purple', 'velvet green', 'black'], walldeco: { 'kit:poster_band': 1, 'kit:wall_picture_b': 2 },
    lamp: { 'home:floor_lamp:standard': 3 }, floors: { liv: ['floor_marble', 'floor_wood_parquet', 'floor_checker_bw'], bed: ['floor_carpet_rose', 'floor_wood_walnut'] }, walls: { liv: ['wall_wp_damask_*'], bed: ['wall_wp_damask_*', 'wall_wp_stars_*'] } },
  rustic: { bed: { 'kit:bed_double': 3 }, couch: { 'home:couch:saggy': 2, 'kit:couch': 1 }, seat2: { 'home:recliner:plaid': 3 }, colors: ['flannel plaid', 'walnut', 'barnwood', 'corduroy tan', 'velvet green'],
    floors: { liv: ['floor_wood_barn', 'floor_wood_walnut'], bed: ['floor_wood_barn'] }, walls: { liv: ['wall_wp_wood', 'wall_paneling_knotty'], bed: ['wall_paneling_knotty', 'wall_wp_plaid_*'] }, extras: { 'kit:guitar_stand': 1, 'kit:coat_rack': 1 } },
  drab: { couch: { 'kit:couch': 3 }, colors: ['gray', 'steel', 'black', 'barnwood'], curtain: { blinds: 3 }, plants: 0, clutter: 1,
    floors: { liv: ['floor_concrete_painted', 'floor_carpet_berber'], bed: ['floor_concrete_painted'] }, walls: { liv: ['wall_paint_*', 'wall_concrete_wall'], bed: ['wall_paint_*'] } },
  messy: { clutter: 4, colors: ['orange', 'teal', 'mustard', 'red', 'lime'], extras: { 'kit:boxes_stack': 1, 'kit:shelf_junk': 0 }, seat2: { 'home:beanbag:round': 2 } },
  plants: { plant: { 'kit:plants_cluster': 3, 'home:plant_big:pot': 3, 'kit:plant_big': 2 }, plants: 4, walldeco: { 'kit:plant_hanging': 4 }, colors: ['velvet green', 'avocado', 'teal', 'rust', 'butter'],
    floors: { liv: ['floor_terracotta', 'floor_wood_honey'], bed: ['floor_cork', 'floor_wood_honey'] }, walls: { liv: ['wall_paint_*'], bed: ['wall_paint_*', 'wall_wp_palms_*'] } }
};
// the 30 personalities (PEOPLE.md) -> two styles, the first one counts more
const PACK = {
  overthinker: ['tidy', 'cozy'], lifecoach: ['plants', 'tidy'], detective: ['office', 'drab'], sweetmenace: ['grandma', 'tidy'], autocorrect: ['office', 'messy'], gymsage: ['sporty', 'tidy'],
  conspiracy: ['broke', 'office'], corporate: ['office', 'tidy'], plantparent: ['plants', 'boho'], fadedstar: ['dramatic', 'retro'], oneupper: ['party', 'dramatic'], oversharer: ['party', 'boho'],
  spacecadet: ['boho', 'retro'], indoors: ['cozy', 'broke'], partylegend: ['party', 'retro'], deadpan: ['drab', 'tidy'], hype: ['party', 'sporty'], scatterbrain: ['messy', 'boho'],
  knowitall: ['office', 'tidy'], talltales: ['rustic', 'cozy'], romantic: ['dramatic', 'grandma'], softgrump: ['cozy', 'drab'], potluck: ['grandma', 'cozy'], rulebook: ['tidy', 'office'],
  getrich: ['office', 'dramatic'], methodactor: ['dramatic', 'boho'], competitive: ['sporty', 'office'], apologizer: ['tidy', 'grandma'], fairknight: ['rustic', 'dramatic'], critic: ['dramatic', 'tidy']
};
// job words -> a style nudge and the extras that come with the work
const JOBS = [
  [/dj|music|band|drum|guitar|singer|bass/i, 'party', { 'kit:drum_kit': 3, 'home:instrument:drums': 2, 'kit:guitar_stand': 3 }],
  [/office|account|clerk|insur|bank|corporate|manager|analyst|lawyer|paralegal|recept|admin|it |tech|program|writer|editor|tax/i, 'office', { 'kit:desk': 3 }],
  [/chef|cook|baker|diner|line|kitchen|caterer|waiter|waitress|server/i, 'cozy', {}],
  [/trainer|coach|gym|yoga|athlet|lifeguard|mover/i, 'sporty', { 'kit:coat_rack': 1 }],
  [/psychic|tarot|astrolog|medium|fortune/i, 'boho', { 'kit:tarot_table': 4 }],
  [/florist|garden|landscap|nursery|botan/i, 'plants', {}],
  [/actor|stage|theat|model|influenc|dancer|magician|clown|mime/i, 'dramatic', { 'kit:poster_band': 0 }],
  [/farm|ranch|carpent|logger|mechanic|welder|plumb|electric|trucker|driver/i, 'rustic', { 'kit:coat_rack': 1, 'kit:boxes_stack': 1 }],
  [/retired|librar|teacher|professor|histor/i, 'grandma', { 'kit:newspaper_stack': 1, 'kit:guitar_stand': 0 }],
  [/guard|night|security|nurse|bartend|janitor|baker/i, 'drab', {}],
  [/student|intern|barista|courier|delivery|gig/i, 'broke', { 'kit:boxes_stack': 1 }]
];
// the 41 jobs in parts.json, by id (new tenants carry jobId) -> a style nudge and what the work leaves around the house
const JOB_ID = {
  dental_desk: ['tidy', {}], night_baker: ['cozy', {}], bowling: ['retro', {}], piano_tuner: ['grandma', { 'kit:guitar_stand': 1 }], zookeeper: ['rustic', { 'kit:coat_rack': 1 }],
  elevator: ['drab', {}], carpet: ['broke', { 'kit:boxes_stack': 1 }], museum: ['grandma', { 'kit:bookshelf': 2 }], pool_tech: ['sporty', {}], dog_groomer: ['cozy', {}],
  call_center: ['office', {}], accountant: ['office', { 'kit:desk': 3 }], umpire: ['sporty', { 'kit:coat_rack': 1 }], tow_truck: ['rustic', { 'kit:boxes_stack': 1 }], night_nurse: ['drab', {}],
  massage: ['boho', {}], taxidermist: ['rustic', { 'kit:shelf_junk': 1 }], costume: ['dramatic', { 'kit:coat_rack': 2 }], extra: ['dramatic', { 'kit:poster_band': 1 }], bingo: ['grandma', {}],
  karaoke: ['party', { 'kit:guitar_stand': 2 }], greenskeeper: ['plants', {}], beekeeper: ['plants', {}], window_washer: ['rustic', {}], mover: ['broke', { 'kit:boxes_stack': 3 }],
  permits: ['office', { 'kit:desk': 2 }], weather: ['dramatic', {}], cheese: ['cozy', {}], ice_cream: ['retro', {}], driving: ['tidy', {}], dance: ['dramatic', { 'kit:poster_band': 1 }],
  tailor: ['cozy', {}], bartender: ['party', {}], hotel_night: ['drab', {}], software: ['office', { 'kit:desk': 4 }], mattress: ['cozy', {}], crossword: ['grandma', { 'kit:newspaper_stack': 3 }],
  chimney: ['rustic', { 'kit:coat_rack': 1 }], grad: ['broke', { 'kit:desk': 2, 'kit:bookshelf': 2 }], float_builder: ['messy', { 'kit:boxes_stack': 1 }], retired: ['grandma', { 'kit:newspaper_stack': 1 }]
};
// old-style tenants (people.json traits, no personality yet) -> a style
const TRAITS = [[/loud|party|fun|wild|hype/i, 'party'], [/neat|tidy|clean|punctual|rule|strict/i, 'tidy'], [/cash|broke|cheap|frugal|thrift/i, 'broke'], [/night|owl|nosy|quiet/i, 'drab'],
  [/plant|green|garden/i, 'plants'], [/drama|actor|star|romantic/i, 'dramatic'], [/cozy|homebody|gentle|warm/i, 'cozy'], [/messy|chaos|forget/i, 'messy'], [/old|retired|church/i, 'grandma']];
// quirks you can SEE that need a thing in the home
const QUIRK_THINGS = { talks_to_tv: { tv: { 'kit:tv': 4, 'home:tv:flat': 3 } }, always_in_kitchen: { extras: { 'kit:newspaper_stack': 0 } }, naps_all_day: { seat2: { 'home:recliner:plaid': 4 } } };

// ---------------------------------------------------------------- who lives here
// people come from people.json households / the person maker (look, job, pack, quirks, sees) or the cast
export function personOf(id, D, S) {
  let p = null;
  for (const h of (D.people && D.people.households) || []) for (const q of h.people || []) if (q.id === id) p = Object.assign({ hh: h.id, kind: h.kind }, q);
  const c = (D.game && D.game.cast && D.game.cast[id]) || {};
  const t = (D.week1 && D.week1.tenants && D.week1.tenants[id]) || {};
  p = Object.assign({ id }, c, t, p || {});
  { const st = S && S.tenants && S.tenants[id], I = st && S.hh && S.hh[st.hh]; if (I && (I.with || I.mate)) p.kind = 'couple'; }   // two who moved in together (match.js) share a bedroom
  const parts = p.parts || {};
  p.job = p.job || parts.job || (parts.job_name) || '';
  p.pack = p.pack || parts.pack || p.personality || null;
  p.quirks = p.quirks || parts.quirks || [];
  if (!p.sees) { const Q = (SP.quirks && (SP.quirks.quirks || SP.quirks)) || []; p.sees = []; for (const q of p.quirks) { const qd = Array.isArray(Q) && Q.find(x => x.id === (q.id || q)); if (qd && qd.sees) p.sees.push(qd.sees); } }
  return p;
}
function rgbOf(c) { if (Array.isArray(c)) return c; if (typeof c === 'string' && c[0] === '#') return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return null; }
// the palette name nearest to a person's own colors (their top first, then the rest)
export function colorsOf(p) {
  const pal = (SP.homeData && SP.homeData.palette) || {}, L = p.look || {}, out = [];
  const src = [L.top_color, L.spark, L.scarf_color, L.bottom_color, L.hat_color, p.top, p.color].map(rgbOf).filter(Boolean);
  for (const rgb of src) {
    let best = null, bd = 1e9;
    for (const [n, sh] of Object.entries(pal)) { const q = rgbOf(sh[1]), d = (q[0] - rgb[0]) ** 2 * 0.3 + (q[1] - rgb[1]) ** 2 * 0.59 + (q[2] - rgb[2]) ** 2 * 0.11; if (d < bd) { bd = d; best = n; } }
    if (best && !out.includes(best)) out.push(best);
  }
  return out;
}
// merge two styles + job + quirks into one profile
function merge(a, b, k) { const o = Object.assign({}, a); for (const [x, v] of Object.entries(b || {})) o[x] = (o[x] || 0) + v * k; return o; }
export function profileOf(p, r) {
  let styles = PACK[p.pack] ? PACK[p.pack].slice() : null;
  const job = (JOB_ID[p.jobId] && [null, ...JOB_ID[p.jobId]]) || JOBS.find(j => j[0].test(p.job || ''));
  if (!styles) {
    const tr = (p.traits || []).join(' ') + ' ' + (p.bio || '') + ' ' + (p.quirk || '');
    const t = TRAITS.filter(x => x[0].test(tr)).map(x => x[1]);
    styles = [t[0] || (job && job[1]) || pick(r, Object.keys(STYLES)), t[1] || pick(r, Object.keys(STYLES))];
  } else if (job && r() < 0.5) styles[1] = job[1];
  const P = JSON.parse(JSON.stringify(BASE));
  styles.forEach((s, i) => {
    const S = STYLES[s] || {}, k = i ? 1 : 2.5;
    for (const key of ['bed', 'couch', 'seat2', 'tv', 'lamp', 'nightlamp', 'nightstand', 'dresser', 'rug', 'plant', 'chair', 'walldeco', 'curtain', 'extras']) if (S[key]) P[key] = merge(P[key], S[key], k);
    if (S.colors) P.colors = i ? P.colors.concat(S.colors) : S.colors.concat(P.colors);
    for (const key of ['clutter', 'plants', 'opt']) if (S[key] != null && !i) P[key] = S[key];
    for (const key of ['floors', 'walls']) if (S[key]) for (const [rk, v] of Object.entries(S[key])) P[key][rk] = i ? P[key][rk].concat(v) : v.concat(P[key][rk] || []);
  });
  if (job) P.extras = merge(P.extras, job[2], 1.5);
  for (const s of p.sees || []) { const q = QUIRK_THINGS[s]; if (q) for (const [key, v] of Object.entries(q)) P[key] = merge(P[key] || {}, v, 3); }
  const own = colorsOf(p);
  P.colors = own.slice(0, 2).concat(P.colors);   // their clothes' colors come first
  P.styles = styles;
  return P;
}
// the landlord's plain set for empty houses (and the main cast's homes keep their own things)
function plainProfile() { const P = JSON.parse(JSON.stringify(BASE)); P.colors = ['gray', 'cream', 'oak', 'navy']; P.clutter = 0; P.plants = 0; P.extras = {}; P.opt = 0.35; P.styles = ['plain']; return P; }

// ---------------------------------------------------------------- legends: a home of their own, the same in any house they rent
// A legend's profile replaces the rolled one: one choice per slot (so it's always the same), its own colors, floors and
// walls, what it leaves empty (skip), and who gets which bedroom (rooms: by first name, in order). place() runs as each
// piece goes in, extra() once at the end. Anything a layout has no room for is simply left out.
const ONE = id => ({ [id]: 1 });
const LEGEND_HOMES = {
  // the warmest house in town: the lamp, a couch for four, Madi's game by the TV, the chart on the fridge, Sunday's table
  baileys: {
    rooms: [['kelly', 'dez'], ['dani'], ['madi']],
    common: { bed: { 'kit:bed_double': 1, 'kit:bed_single': 0.01 }, couch: ONE('kit:couch'), tv: ONE('kit:tv'), lamp: ONE('home:floor_lamp:standard'), rug: ONE('kit:rug_round'),
      plant: ONE('home:plant_big:pot'), seat2: ONE('home:beanbag:round'), extra: { 'home:recliner:plaid': 1, 'kit:recliner': 0.01 }, table: ONE('kit:table'), chair: ONE('home:dining_chair:mismatched'),
      walldeco: { 'kit:wall_picture_a': 1, 'kit:wall_picture_c': 1 }, clutter: 0, plants: 2, opt: 1, curtain: { pink: 1 },
      colors: ['rust', 'mustard', 'red', 'pink', 'butter', 'plaid brown'],
      floors: { liv: ['floor_wood_honey'], kitch: ['floor_tile_kitchen'], bath: ['floor_hex_white'] },
      walls: { liv: ['wall_wainscot_wood_butter', 'wall_wainscot_wood_*'], kitch: ['wall_wainscot_tile_butter', 'wall_wainscot_tile_*'], bath: ['wall_wainscot_bath_mint', 'wall_wainscot_bath_*'] } },
    people: {
      kelly: { bed: { 'kit:bed_double': 1, 'kit:bed_single': 0.01 }, nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:porcelain'), dresser: ONE('kit:dresser'), walldeco: ONE('kit:wall_picture_b'), rug: ONE('kit:rug_rect'),
        colors: ['flannel plaid', 'rust', 'sky'], floors: { bed: ['floor_carpet_berber'] }, walls: { bed: ['wall_paneling_knotty'] }, curtain: { blue: 1 }, clutter: 0 },
      dani: { bed: ONE('home:single_bed:metal'), nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:standard'), dresser: ONE('kit:wardrobe'), walldeco: ONE('kit:poster_band'), rug: ONE('kit:rug_rect'),
        colors: ['black', 'navy stripe', 'navy', 'teal'], floors: { bed: ['floor_wood_oak'] }, walls: { bed: ['wall_paint_navy', 'wall_paint_*'] }, curtain: { blinds: 1 }, clutter: 0 },
      madi: { bed: ONE('home:single_bed:metal'), nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:porcelain'), dresser: ONE('kit:dresser'), walldeco: ONE('kit:poster_band'), rug: ONE('kit:rug_round'),
        colors: ['pink check', 'pink', 'sky', 'mint'], floors: { bed: ['floor_carpet_lav'] }, walls: { bed: ['wall_wp_stars_navy', 'wall_wp_stars_*'] }, curtain: { pink: 1 }, clutter: 0 }
    },
    place(slot, it, X) {
      // the couch fits all four: it grows along the back wall, away from the lamp's side, as far as the room allows
      if (slot.slot === 'couch' && it.kit === 'couch') {
        const rm = X.room(slot.room), lamp = X.slots.find(q => q.room === slot.room && q.slot === 'lamp'), want = 62;
        const lampLeft = lamp && lamp.x < slot.x;
        const lo = rm.x + 14, hi = rm.x + rm.w - 14, gaps = X.backDoors(slot.room), tv = X.slots.find(q => q.room === slot.room && q.slot === 'tv');
        const ok = (a, b) => a >= lo && b <= hi && !gaps.some(([g0, g1]) => a <= g1 && b >= g0) && !(lamp && a <= lamp.x + lamp.w + 1 && b >= lamp.x - 1)
          && (!tv || Math.min(b, tv.x + tv.w) - Math.max(a, tv.x) >= 24) && !X.slots.some(q => q.room === slot.room && (q.slot === 'seat2' || q.slot === 'extra' || q.slot === 'plant') && q.y < it.y + it.h && q.y + q.h > it.y && a <= q.x + q.w + 1 && b >= q.x - 1);
        let x0 = it.x, x1 = it.x + it.w;
        for (let w = want; w >= 48 && x1 - x0 < 48; w -= 2) {   // the widest couch that fits, as close to where the couch was as it can be
          let best = null; for (let a = lo; a + w <= hi; a++) if (ok(a, a + w) && (best == null || Math.abs(a + w / 2 - (it.x + it.w / 2)) < Math.abs(best + w / 2 - (it.x + it.w / 2)))) best = a;
          if (best != null) { x0 = best; x1 = best + w; }
        }
        if (lamp && x1 - x0 >= 48) X.lampAt = lampLeft ? x0 : x1;
        if (x1 - x0 >= 48) { it.kit = 'p_longcouch'; it.x = x0; it.w = x1 - x0; const n = it.w >= 58 ? 4 : 3; it.uses = Array.from({ length: n }, (_, i) => [i === 1 ? 'tv' : 'couch', Math.round(8 + i * (it.w - 16) / (n - 1)), 18]); }
      }
      if (slot.slot === 'lamp') { it.lit = true; it.home && (it.home.c = 'mustard'); }   // the lamp: always on
      if (slot.slot === 'seat2' && it.home) it.home.c = 'pink';                          // Madi's beanbag
    },
    extra(out, X) {
      // the lamp by the couch, always on, even where the house has no lamp spot
      const cu = out.items.find(i => i.slot === 'couch');
      if (cu && !out.items.some(i => i.room === cu.room && i.lit && i.slot === 'lamp')) {
        const yb = cu.y + (cu.h || 18) - 24, R = X.room(cu.room), all = out.items.concat(X.fixed());
        // only where it keeps a way past: against a wall, or with room to walk round it
        const ok = ([x, y]) => (x < cu.x ? cu.x - R.x : R.x + R.w - cu.x - cu.w) >= 22 && X.clear(x < cu.x ? x - 10 : x + 11, y + 8, 10, 16, all);   // a whole walkway still fits beside it
        const f = X.floorAt(out, 'p_lamp', 11, 24, cu.room, [[cu.x - 13, yb], [cu.x + cu.w + 2, yb], [cu.x - 13, yb - 6], [cu.x + cu.w + 2, yb - 6], [cu.x - 13, yb - 12], [cu.x + cu.w + 2, yb - 12]].filter(ok), false);
        if (f) { out.items.splice(out.items.indexOf(f), 1); out.items.push({ home: { k: 'floor_lamp', m: 'standard', c: 'mustard' }, w: 11, h: 24, x: f.x, y: f.y, lit: true, slot: 'lamp', room: cu.room }); }
        else if (!/^p_longcouch/.test(cu.kit || '') && [cu.x + cu.w - 7, cu.x - 4].some(x => X.clear(x, cu.y - 14, 11, 24, []) && (cu.lx = x) != null)) out.items.push({ home: { k: 'floor_lamp', m: 'standard', c: 'mustard' }, w: 11, h: 24, x: cu.lx, y: cu.y - 14, layer: 'none', lit: true, noUse: true, slot: 'lamp', room: cu.room });   // no floor to spare: it stands behind the couch's arm
      }
      // the chart on the fridge (somebody's drawn on it)
      const fr = X.plan.items.find(i => i.k === 'fridge');
      if (fr) out.items.push({ kit: X.has('legend_chore_chart') ? 'legend_chore_chart' : 'p_chart', w: X.has('legend_chore_chart') ? 11 : 8, h: X.has('legend_chore_chart') ? 13 : 10, x: fr.x + (X.has('legend_chore_chart') ? 10 : 12), y: fr.y + 11, on: fr, layer: 'solid', slot: 'chart', room: X.roomAt(fr) });
      // Madi's game, on the floor by the TV, controllers out
      const tv = out.items.find(i => i.slot === 'tv');
      if (tv) {
        const rm = X.room(tv.room), all = out.items.concat(X.plan.items.filter(i => i.k !== 'window')).filter(o => o !== tv);
        const spots = [[tv.x - 14, tv.y + tv.h - 7], [tv.x + tv.w + 2, tv.y + tv.h - 7], [tv.x + 4, tv.y - 7], [tv.x + tv.w - 16, tv.y - 7], [tv.x - 14, tv.y + 4], [tv.x + tv.w + 2, tv.y + 4]];
        const at = spots.find(([x, y]) => x >= rm.x + 3 && x + 12 <= rm.x + rm.w - 3 && y + 6 <= rm.y + rm.h - 2 && X.clear(x, y, 12, 6, all));
        if (at) out.items.push({ kit: 'p_console', w: 12, h: 6, x: at[0], y: at[1], layer: 'floor', slot: 'console', room: tv.room, owner: X.idOf('madi') });
      }
      // the parents' room: a double bed, even where the house came with a single
      for (const [rid, ow] of Object.entries(X.owner || {})) {
        if ((X.share || {})[rid]) continue; const b = out.items.find(i => i.room === rid && i.slot === 'bed'); if (!b || !/kelly|dez/.test(ow)) continue;
        const kd = [X.idOf('kelly'), X.idOf('dez')].filter(Boolean); b.owners = kd;   // one side each (houseview gives each side its owner)
        if (b.w >= 38 || b.y + 52 > X.room(rid).y + X.room(rid).h) continue;   // a double against the wall with no walkway at its foot walls one of them in: they keep the single
        const rm = X.room(rid), soft = o => o.room === rid && /nightstand|nightlamp|rug|walldeco|dresser|clutter|plant/.test(o.slot || ''), others = out.items.filter(o => o !== b && !soft(o)).concat(X.fixed());
        const xs = []; for (let x = rm.x; x + 38 <= rm.x + rm.w; x++) if (X.clear(x, b.y, 38, 40, others)) xs.push(x);
        xs.sort((a, c) => Math.abs(a - b.x + 8) - Math.abs(c - b.x + 8));
        if (xs.length) { const x = xs[0]; out.items = out.items.filter(o => !(soft(o) && o.x < x + 39 && o.x + (o.w || 0) > x - 1 && o.y < b.y + 40 && o.y + (o.h || 0) > b.y)); delete b.home; Object.assign(b, { kit: 'bed_double', x, w: 38, h: 40 }); }
      }
      // sharing a room: Madi's bed goes in beside Dani's (no bunk bed unless there's no room for two)
      for (const [rid, ids] of Object.entries(X.share || {})) {
        const madi = ids.find(id => /madi/.test(id)) || ids[1]; if (!madi) continue;
        const rm = X.room(rid), b1 = out.items.find(i => i.room === rid && i.slot === 'bed'); if (!b1) continue;
        const soft = o => o.room === rid && /nightstand|nightlamp|dresser|rug|walldeco/.test(o.slot || '');
        const others = out.items.filter(o => o !== b1 && !soft(o)).concat(X.fixed());
        const short = rm.y + rm.h - (b1.y + 40) < 12;   // no walkway at the foot: a second bed side by side would wall the first one in
        let at = null; if (!short) for (let x = rm.x + 3; x + 22 <= rm.x + rm.w - 3 && at == null; x++) if (!(x < b1.x + b1.w + 24 && x + 22 > b1.x - 24) && X.clear(x, b1.y, 22, 40, others)) at = x;   // a walkway between the beds
        let side = null, moveTo = null, sy = b1.y;
        if (at == null) {   // rearrange the room: both beds head to the wall side by side, or Dani's in a corner and Madi's sideways along the wall
          const fits = (x, w, h) => x >= rm.x && x + w <= rm.x + rm.w && X.clear(x, b1.y, w, h, others);
          const xs = []; for (let x = rm.x; x + 22 <= rm.x + rm.w; x++) if (fits(x, 22, 40)) xs.push(x);
          xs.sort((a, b) => Math.abs(a - b1.x) - Math.abs(b - b1.x));
          outer: for (const d of xs) {
            if (!short) for (const m of xs) if (Math.abs(m - d) >= 38) { moveTo = d; at = m; break outer; }
            for (let x = rm.x; x + 40 <= rm.x + rm.w; x++) if ((x + 40 <= d - 2 || x >= d + 24) && fits(x, 40, 24))   /* a sideways bed is short: the walk to the other one goes round under it */ { moveTo = d; side = x; break outer; }
            { const yb = rm.y + rm.h - 27; for (let x = rm.x; x + 40 <= rm.x + rm.w; x++) if ((x + 40 <= d - 2 || x >= d + 24) && X.clear(x, yb, 40, 24, others)) { moveTo = d; side = x; sy = yb; break outer; } }   // or sideways along the front wall
          }
          if (moveTo == null && rm.h >= 64) {   // last try: both beds sideways, one above the other along a wall
            for (let x = rm.x; x + 40 <= rm.x + rm.w && moveTo == null; x++) if (X.clear(x, rm.y + 14, 40, 24, others) && X.clear(x, rm.y + 38, 40, 24, others)) moveTo = x;
            if (moveTo != null) { const turn = moveTo - rm.x < rm.x + rm.w - moveTo - 40 ? 'side' : 'side_r'; delete b1.kit; Object.assign(b1, { home: { k: 'single_bed', m: 'metal', c: 'navy stripe', turn }, x: moveTo, y: rm.y + 14, w: 40, h: 24 });
              out.items = out.items.filter(o => !(soft(o) && o.x < moveTo + 41 && o.x + (o.w || 0) > moveTo - 1 && o.y < rm.y + 63 && o.y + (o.h || 0) > rm.y + 13));
              out.items.push({ home: { k: 'single_bed', m: 'metal', c: 'pink check', turn }, w: 40, h: 24, x: moveTo, y: rm.y + 38, slot: 'bed', room: rid, owner: madi }); continue; }
          }
          if (moveTo != null) b1.x = moveTo;
        }
        if (at != null || side != null) {
          const W = at != null ? 22 : 40, H = at != null ? 40 : 24, x0 = at != null ? at : side;
          const bed = { home: { k: 'single_bed', m: 'metal', c: 'pink check', turn: at != null ? 'front' : (side < b1.x ? 'side' : 'side_r') }, w: W, h: H, x: x0, y: sy, slot: 'bed', room: rid, owner: madi };
          const hit = o => soft(o) && ((o.x < x0 + W + 1 && o.x + (o.w || 0) > x0 - 1 && o.y < sy + H && o.y + (o.h || 0) > sy) || (o.x < b1.x + b1.w + 1 && o.x + (o.w || 0) > b1.x - 1 && o.y < b1.y + b1.h && o.y + (o.h || 0) > b1.y));
          out.items = out.items.filter(o => !hit(o));
          out.items.push(bed);
        } else {   // a bunk bed, near the middle of the room so both bunks can be reached
          const by = Math.max(rm.y + 14, Math.min(b1.y, rm.y + rm.h - 63)), c = Math.round(rm.x + rm.w / 2 - 13), oth = out.items.filter(o => o !== b1 && !soft(o)).concat(X.fixed());
          const bx = by + 60 <= rm.y + rm.h - 3 ? [c, c + 3, c - 3, c + 6, c - 6, c + 9, c - 9, rm.x, rm.x + rm.w - 26].find(x => { const gl = x - rm.x, gr = rm.x + rm.w - x - 26; return gl >= 0 && gr >= 0 && (gl <= 1 || gl >= 10) && (gr <= 1 || gr >= 10) && X.clear(x, by, 26, 60, oth); })   /* never a gap too thin to walk into, or the bunk can't be reached from that side */ : undefined;
          if (bx != null) { out.items = out.items.filter(o => o === b1 || !(soft(o) && o.x < bx + 27 && o.x + (o.w || 0) > bx - 1 && o.y < by + 60 && o.y + (o.h || 0) > by)); Object.assign(b1, { kit: 'bunk_bed', w: 26, h: 60, x: bx, y: by, owners: [b1.owner, madi] }); delete b1.home; }
        }
      }
      // Sunday dinner: the kitchen table becomes the long one, with a chair for everybody
      let t = out.items.find(i => i.slot === 'table' && i.kit === 'table');
      // the house already has its own table in the kitchen (built in, like cv_estate_a's): Sunday dinner is at that one, with a chair at each end
      // where there's room. A second, long table squeezed into the living room cut the kitchen and living room off (Rook 12-23, Clover)
      const ft = t ? null : X.fixed().find(i => i.k === 'table' && [X.kitch(), X.liv()].some(r => r && X.roomAt(i) === r.id));
      if (ft) {
        const rm = X.room(X.roomAt(ft)), others = out.items.concat(X.fixed().filter(i => i !== ft));
        for (const [c, turn, x] of [['red', 'right', ft.x - 7], ['pine', 'left', ft.x + ft.w - 5]]) { const y = ft.y + 9;
          if (x >= rm.x + 2 && x + 12 <= rm.x + rm.w - 2 && y + 6 <= rm.y + rm.h - 2 && X.clear(x, y, 12, 6, others))
            out.items.push({ home: { k: 'dining_chair', m: 'mismatched', c, turn }, w: 12, h: 6, x, y, slot: 'chair', room: rm.id }); }
      }
      if (!t && !ft) {   // no table spot in this house: find room for a smaller table and squeeze the chairs in, the kitchen first
        for (const [W, ends] of [[60, true], [40, false]]) {
          for (const rm of [X.kitch(), X.liv()].filter(Boolean)) {
            const K = X.room(rm.id), f = X.floorAt(out, 'p_longtable', W, 21, rm.id, [[Math.round(K.x + K.w / 2 - W / 2), K.y + K.h - 26], [K.x + 4, K.y + K.h - 26], [K.x + K.w - W - 4, K.y + K.h - 26]]);
            if (f) { out.items.splice(out.items.indexOf(f), 1); t = { kit: 'table', x: f.x + (ends ? 12 : 1), y: f.y + 3, w: ends ? 36 : 38, h: 15, slot: 'table', room: rm.id, layer: 'solid', small: true, noEnds: !ends }; out.items.push(t); break; }
          }
          if (t) break;
        }
      }
      if (t) {
        const sl = t.small ? { x: t.x - 7, w: t.w + 14 } : X.slots.find(q => q.slot === 'table' && q.room === t.room);
        t.kit = 'p_longtable'; t.x = sl.x + 7; t.w = sl.w - 14; t.h = 15;
        t.uses = [['table', 4, 18], ['table', Math.round(t.w / 2), 18], ['table', t.w - 4, 18]];
        out.items = out.items.filter(o => !(o.slot === 'chair' && o.on === t));
        const cols = ['red', 'pine', 'teal', 'white paint', 'pine', 'red'], ch = (c, turn, x, y, behind) => ({ home: { k: 'dining_chair', m: 'mismatched', c, turn }, w: 12, h: 6, x, y, on: t, behind, slot: 'chair', room: t.room });
        if (!t.noEnds) out.items.push(ch(cols[0], 'right', t.x - 7, t.y + 9), ch(cols[1], 'left', t.x + t.w - 5, t.y + 9));
        const nb = t.w >= 38 ? 3 : 2, nf = t.w >= 38 ? 2 : 1;   // three along the back (facing you), two at the front
        for (let i = 0; i < nb; i++) out.items.push(ch(['teal', 'white paint', 'pine'][i], 'front', Math.round(t.x + 1 + i * (t.w - 14) / (nb - 1)), t.y - 3, true));
        for (let i = 0; i < nf; i++) out.items.push(ch(['pine', 'red'][i], 'back', Math.round(t.x + (i + 1) * t.w / (nf + 1) - 6), t.y + 11));
      }
      for (const i of out.items) if (i.slot === 'bed' && !X.owner[i.room]) { i.owner = null; delete i.owners; }   // a spare room's bed is nobody's (Patty)
      // a nightstand left beside nothing (the beds moved) goes
      for (const rid of Object.keys(X.share || {})) {
        const bedsIn = out.items.filter(b => b.room === rid && b.slot === 'bed');
        const gone = out.items.filter(n => n.room === rid && n.slot === 'nightstand' && !bedsIn.some(b => Math.abs(n.y - b.y) <= 4 && (Math.abs(n.x - (b.x + b.w)) <= 2 || Math.abs(n.x + (n.w || 12) - b.x) <= 2)));
        out.items = out.items.filter(n => !(n.room === rid && n.slot === 'nightstand' && !bedsIn.some(b => Math.abs(n.y - b.y) <= 4 && (Math.abs(n.x - (b.x + b.w)) <= 2 || Math.abs(n.x + (n.w || 12) - b.x) <= 2))));
        out.items = out.items.filter(o => !gone.includes(o.on));   // a lamp on a nightstand that went goes too
      }
      // can they live here? Kelly and Dez share a double in one room, and Dani and Madi each have a bed in another (Rook)
      { const kd = [X.idOf('kelly'), X.idOf('dez')], girls = [X.idOf('dani'), X.idOf('madi')].filter(Boolean), beds = out.items.filter(i => i.slot === 'bed');
        const pb = beds.find(b => b.w >= 38 && b.owners && kd.every(id => b.owners.includes(id)));
        const gOk = girls.every(g => beds.some(b => b !== pb && (b.owner === g || (b.owners || []).includes(g)) && (!pb || b.room !== pb.room)));
        out.legendOk = !!pb && gOk; out.legendWhy = !pb ? 'no double for Kelly and Dez' : gOk ? '' : "the girls' beds"; }
    }
  },
  // Phil: almost nothing, all of it perfect and lined up, and a workbench where the TV would go
  phil: {
    rooms: [['phil']], spare: 'empty', once: ['tv', 'couch', 'table'],
    common: { bed: ONE('kit:bed_single'), couch: ONE('home:recliner:plaid'), tv: ONE('kit:workbench'), table: ONE('kit:table'), chair: ONE('kit:chair'),
      walldeco: ONE('kit:clock'), skip: ['rug', 'plant', 'seat2', 'extra', 'lamp', 'clutter', 'nightstand', 'dresser'], clutter: 0, plants: 0, opt: 1, strict: true,
      curtain: { blinds: 1 }, colors: ['gray', 'corduroy tan', 'white'],
      floors: { liv: ['floor_wood_oak'], bed: ['floor_wood_oak'], kitch: ['floor_tile_kitchen'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_paint_white', 'wall_paint_*'], bed: ['wall_paint_white', 'wall_paint_*'], kitch: ['wall_paint_white', 'wall_paint_*'], bath: ['wall_wainscot_bath_white', 'wall_wainscot_bath_*'] } },
    people: { phil: { walldeco: {} } },
    extra(out, X) {
      // his tools hang on the wall over his chair, every one in its outline
      const ch = out.items.find(i => i.slot === 'couch');
      // one spare room has one perfect thing in it: a chair, facing the window
      const spare = (X.plan.rooms || []).find(rm => (rm.bed || /^bed/.test(rm.id)) && !X.owner[rm.id] && X.plan.items.some(i => i.k === 'window' && i.x >= rm.x && i.x + 22 <= rm.x + rm.w && i.y < rm.y + 28));
      const win = spare && X.plan.items.find(i => i.k === 'window' && i.x >= spare.x && i.x + 22 <= spare.x + spare.w && i.y < spare.y + 28);
      const fold = X.has('legend_folding_chair_back');   // Mabel's folding chair is 12 tall: its whole drawing has to keep out of doorways
      const at = win && [[win.x + 5, spare.y + 37], [win.x + 5, spare.y + 30], [win.x + 5, spare.y + 44]].find(([x, y]) => y + 6 <= spare.y + spare.h - 3 && X.clear(x, fold ? y - 6 : y, 12, fold ? 12 : 6, out.items));
      if (at) {
        out.items.push(X.has('legend_folding_chair_back') ? { kit: 'legend_folding_chair_back', w: 12, h: 12, x: at[0], y: at[1] - 6, layer: 'solid', slot: 'spare_chair', room: spare.id, noUse: true }   // Mabel's folding chair, seen from behind
          : { home: { k: 'dining_chair', m: 'mismatched', c: 'pine', turn: 'back' }, w: 12, h: 6, x: at[0], y: at[1], slot: 'spare_chair', room: spare.id, noUse: true }); }
      // beside his chair, the stand with the brass plate that says LAMP, and one of Roni's lamps on it, lit
      if (ch && X.has('legend_lamp_stand')) {
        const y = ch.y + ch.h - 14, rm = X.room(ch.room) || {}, at = [ch.x + ch.w + 2, ch.x - 14, ch.x + ch.w + 6, ch.x - 18, ch.x + ch.w + 12, ch.x - 24, ch.x + ch.w + 20, ch.x - 32].find(x => x >= rm.x + 2 && x + 12 <= rm.x + rm.w - 2 && X.clear(x, y, 12, 14, out.items.filter(o => o !== ch)));
        if (at != null) { const st = { kit: 'legend_lamp_stand', w: 12, h: 14, x: at, y, layer: 'solid', slot: 'lampstand', room: ch.room, owner: X.idOf('phil') };
          out.items.push(st, { home: { k: 'table_lamp', m: 'standard', c: 'cream' }, w: 11, h: 7, x: at, y: y + 3 - 7, on: st, lit: true, slot: 'lampstand_lamp', room: ch.room }); }
      }
      if (ch) { const rm = X.room(ch.room); out.items.push({ kit: 'pegboard_std_red_front', w: 20, h: 14, x: Math.round(ch.x + ch.w / 2 - 10), y: rm.y + 8, layer: 'wall', slot: 'pegboard', room: ch.room });
        out.items = out.items.filter(o => !(o.slot === 'walldeco' && o.room === ch.room && o.x < ch.x + ch.w + 2 && o.x + o.w > ch.x - 2)); }
    }
  }
};
Object.assign(LEGEND_HOMES, {
  // the Vanderbucks: old money in a rented house. Velvet, damask, a chandelier you duck under on the way to the couch,
  // Roni's lamps in every room (they bought four), Lavinia's doily table, Mr. Pym's room plain and spotless
  oldmoney: {
    rooms: [['winthrop', 'araminta'], ['lavinia'], ['mr. pym', 'pym']],
    common: { bed: { 'kit:bed_double': 1, 'kit:bed_single': 0.01 }, couch: ONE('kit:couch'), tv: ONE('home:tv:crt'), lamp: ONE('home:floor_lamp:standard'), rug: ONE('kit:rug_rect'),
      plant: ONE('home:plant_big:pot'), seat2: ONE('kit:armchair'), extra: ONE('home:side_table:doily'), table: ONE('kit:table'), chair: ONE('home:dining_chair:mismatched'),
      nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:porcelain'), dresser: ONE('kit:wardrobe'),
      walldeco: { 'kit:wall_picture_a': 1, 'kit:wall_picture_b': 1, 'kit:wall_picture_c': 1 }, skip: ['clutter'], clutter: 0, plants: 2, opt: 1, curtain: { red: 1 },
      colors: ['velvet green', 'burgundy', 'cherry', 'walnut', 'cream', 'brass', 'white paint', 'black'],
      floors: { liv: ['floor_wood_parquet'], bed: ['floor_wood_herringbone'], kitch: ['floor_checker_bw'], bath: ['floor_marble'] },
      walls: { liv: ['wall_wp_damask_burgundy', 'wall_wp_damask_*'], bed: ['wall_wp_damask_velvet_green', 'wall_wp_damask_*'], kitch: ['wall_wainscot_tile_white', 'wall_wainscot_tile_*'], bath: ['wall_wainscot_bath_white', 'wall_wainscot_bath_*'] } },
    people: {
      lavinia: { bed: ONE('home:single_bed:metal'), dresser: ONE('kit:dresser'), colors: ['flowers', 'rose', 'cherry'], walls: { bed: ['wall_wp_floral_rose', 'wall_wp_floral_*'] }, curtain: { pink: 1 } },
      'mr. pym': { bed: ONE('home:single_bed:metal'), nightlamp: ONE('home:table_lamp:standard'), dresser: ONE('kit:dresser'), walldeco: ONE('kit:clock'), colors: ['plain white', 'black', 'cream'], walls: { bed: ['wall_paint_white', 'wall_paint_*'] }, floors: { bed: ['floor_wood_oak'] }, curtain: { blinds: 1 } }
    },
    place(slot, it) { if (slot.slot === 'lamp' || slot.slot === 'nightlamp') it.lit = true; },
    extra(out, X) {
      // the chandelier, hung over the couch: its chain touches the top of the wall
      const couch = out.items.find(i => i.slot === 'couch'), L = X.liv();
      if (L) X.hang(out, 'legend_chandelier', 17, 14, L.id, 0, couch ? couch.x + couch.w / 2 : L.x + L.w / 2);
    }
  },
  // ???: a card table with the street half done, one chair to do it from, a made bed. Nothing else, nothing on the walls.
  mystery: {
    rooms: [['???', 'mystery']], spare: 'empty', once: ['tv', 'couch', 'table'],
    common: { bed: ONE('kit:bed_single'), couch: ONE('kit:armchair'), tv: ONE('kit:legend_jigsaw_table'), table: ONE('kit:table'), chair: ONE('kit:chair'),
      walldeco: {}, skip: ['rug', 'plant', 'seat2', 'extra', 'lamp', 'clutter', 'dresser', 'nightlamp'], clutter: 0, plants: 0, opt: 1, strict: true,
      curtain: { blinds: 1 }, colors: ['gray', 'navy', 'black', 'cream'],
      floors: { liv: ['floor_wood_walnut'], bed: ['floor_wood_walnut'], kitch: ['floor_tile_kitchen'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_paint_slate', 'wall_paint_*'], bed: ['wall_paint_slate', 'wall_paint_*'], kitch: ['wall_paint_slate', 'wall_paint_*'], bath: ['wall_wainscot_bath_white', 'wall_wainscot_bath_*'] } }
  },
  // Len Stroup: an old landlord's house. Brown paneling, the recliner, a desk of receipts, a box of old leases, and the rubber
  // plant from 2B (yours), as tall as you and leaning left, by the window
  oldlandlord: {
    rooms: [['len']], spare: 'empty',
    common: { bed: ONE('kit:bed_single'), couch: ONE('home:recliner:plaid'), tv: ONE('home:tv:crt'), lamp: ONE('home:floor_lamp:standard'), extra: ONE('kit:desk'),
      table: ONE('kit:table'), chair: ONE('kit:chair'), nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:standard'), dresser: ONE('kit:dresser'),
      walldeco: { 'kit:calendar': 1, 'kit:clock': 1 }, skip: ['plant', 'seat2', 'rug'], clutter: 0, plants: 0, opt: 1, curtain: { blinds: 1 },
      colors: ['corduroy tan', 'harvest gold', 'walnut', 'mustard', 'avocado', 'gray'],
      floors: { liv: ['floor_shag_orange'], bed: ['floor_carpet_berber'], kitch: ['floor_lino_harvest'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_paneling_70s', 'wall_paneling_*'], bed: ['wall_paneling_70s', 'wall_paneling_*'], kitch: ['wall_wainscot_tile_harvest_gold', 'wall_wainscot_tile_*'], bath: ['wall_wainscot_bath_cream', 'wall_wainscot_bath_*'] } },
    extra(out, X) {
      const L = X.liv(); if (!L) return;
      const win = X.plan.items.find(i => i.k === 'window' && i.x >= L.x && i.x + 20 <= L.x + L.w && i.y < L.y + 28);
      const cx = win ? win.x + 2 : L.x + L.w - 24, top = L.y + 22;
      const wants = [[cx, top], [cx - 16, top], [cx + 16, top], [L.x + 4, top], [L.x + L.w - 19, top]];
      if (!X.floorAt(out, 'legend_rubber_plant', 15, 26, L.id, wants, false)) {   // else the best corner he's got, his room first
        const mine = Object.keys(X.owner).find(r => X.owner[r] && X.owner[r].length);
        for (const r of [mine, L.id, (X.kitch() || {}).id].filter(Boolean)) { const q = X.room(r); if (q && X.floorAt(out, 'legend_rubber_plant', 15, 26, r, [[q.x + 4, q.y + 22], [q.x + q.w - 19, q.y + 22], [q.x + 3, q.y + 22], [q.x + q.w - 18, q.y + 22], [q.x + 4, q.y + q.h - 28], [q.x + q.w - 19, q.y + q.h - 28]], false)) break; }
      }
      X.floorAt(out, 'boxes_stack', 14, 14, L.id, [[L.x + L.w - 18, L.y + L.h - 18], [L.x + 4, L.y + L.h - 18]], false);
      // a spare room keeps the old leases: boxes in the corners, nothing else
      const sp = (X.plan.rooms || []).find(q => (q.bed || /^bed/.test(q.id)) && !X.owner[q.id]);
      if (sp) for (const c of [[sp.x + 4, sp.y + 22], [sp.x + sp.w - 18, sp.y + 22], [sp.x + 4, sp.y + sp.h - 18]]) X.floorAt(out, 'boxes_stack', 14, 14, sp.id, [c], false);
    }
  },
  // Royce: gym mats in front of the couch, the TV for the matches, and no kitchen table, because there's never a table
  // for long. Two chairs where it was.
  wrestler: {
    rooms: [['royce']], spare: 'empty',
    common: { bed: { 'kit:bed_double': 1, 'kit:bed_single': 0.01 }, couch: ONE('kit:couch'), tv: ONE('home:tv:flat'), lamp: ONE('home:floor_lamp:standard'), seat2: ONE('home:beanbag:round'),
      chair: ONE('kit:chair'), nightstand: ONE('kit:nightstand'), dresser: ONE('kit:dresser'), walldeco: { 'kit:poster_band': 1, 'kit:wall_picture_b': 1 },
      skip: ['table', 'rug', 'plant', 'extra'], clutter: 0, plants: 0, opt: 1, curtain: { red: 1 },
      colors: ['red', 'black', 'yellow', 'harvest gold', 'gray'],
      floors: { liv: ['floor_wood_barn'], bed: ['floor_carpet_navy'], kitch: ['floor_lino_brick'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_brick_red', 'wall_brick_*'], bed: ['wall_paint_charcoal', 'wall_paint_*'], kitch: ['wall_paint_white', 'wall_paint_*'], bath: ['wall_wainscot_bath_white', 'wall_wainscot_bath_*'] } },
    extra(out, X) {
      const L = X.liv(); if (!L) return; const tv = out.items.find(i => i.slot === 'tv'), c = out.items.find(i => i.slot === 'couch');
      const mx = Math.round((c ? c.x + c.w / 2 : L.x + L.w / 2) - 10), my = c && tv ? Math.round((c.y + c.h + tv.y) / 2 - 5) : L.y + Math.round(L.h / 2);
      const m = X.floorAt(out, 'legend_gym_mats', 21, 11, L.id, [[mx, my], [mx - 12, my], [mx + 12, my], [mx, my + 6], [mx, my - 6], [L.x + 6, L.y + L.h - 16]]);
      if (m) m.layer = 'floor';
      // the kitchen table's spot keeps two chairs facing nothing
      const t = X.slots.find(q => q.slot === 'table');
      if (t) for (const dx of [6, t.w - 18]) { const x = t.x + dx, y = t.y + 4; if (X.clear(x, y, 12, 9, out.items)) out.items.push({ kit: 'chair', w: 12, h: 9, x, y, slot: 'chair', room: t.room, tint: 'red' }); }
    }
  },
  // Martin: a housing inspector undercover in your worst house. Everything plain and squared, a desk, a calendar, and
  // the orange CITY vest on the hook by the door out of the kitchen (his cousin's)
  inspector: {
    rooms: [['martin']], spare: 'empty',
    common: { bed: ONE('kit:bed_single'), couch: ONE('kit:couch'), tv: ONE('home:tv:flat'), extra: ONE('kit:desk'), table: ONE('kit:table'), chair: ONE('kit:chair'),
      nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:standard'), dresser: ONE('kit:dresser'), walldeco: ONE('kit:calendar'),
      skip: ['plant', 'seat2', 'rug', 'lamp'], clutter: 0, plants: 0, opt: 1, curtain: { blinds: 1 },
      colors: ['gray', 'navy', 'corduroy tan', 'white', 'black'],
      floors: { liv: ['floor_carpet_berber'], bed: ['floor_carpet_berber'], kitch: ['floor_tile_kitchen'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_paint_white'], bed: ['wall_paint_white'], kitch: ['wall_paint_white'], bath: ['wall_wainscot_bath_white'] } },
    extra(out, X) {
      const K = X.kitch(); if (!K) return; const gaps = X.backDoors(K.id);
      X.hang(out, 'legend_city_vest', 12, 14, K.id, 6, gaps.length ? gaps[0][1] + 10 : K.x + 12);
    }
  },
  // Clem and Ardis: the house since 1962. Grandma's everything, the cuckoo clock, the radio on its shelf, doilies, and the
  // skillet on its nail by the stove
  clem: {
    rooms: [['clem', 'ardis']],
    common: { bed: { 'kit:bed_double': 1, 'kit:bed_single': 0.01 }, couch: ONE('home:couch:grandma'), tv: ONE('home:tv:grandma'), lamp: ONE('home:floor_lamp:grandma'), rug: ONE('home:rug:grandma'),
      plant: ONE('home:plant_small:grandma'), seat2: ONE('home:recliner:plaid'), extra: ONE('home:side_table:doily'), table: ONE('kit:table'), chair: ONE('home:dining_chair:mismatched'),
      nightstand: ONE('home:nightstand:grandma'), nightlamp: ONE('home:table_lamp:grandma'), dresser: ONE('kit:dresser'),
      walldeco: { 'home:clock:cuckoo': 1, 'home:calendar:grandma': 1, 'kit:wall_picture_a': 1 }, skip: ['clutter'], clutter: 0, plants: 2, opt: 1, curtain: { yellow: 1 },
      colors: ['floral', 'harvest gold', 'avocado', 'plaid brown', 'walnut', 'cherry', 'white paint'],
      floors: { liv: ['floor_carpet_rose'], bed: ['floor_carpet_rose'], kitch: ['floor_lino_avocado'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_wp_floral_*'], bed: ['wall_wp_floral_*'], kitch: ['wall_wp_cherries_*', 'wall_wainscot_tile_*'], bath: ['wall_wainscot_bath_rose', 'wall_wainscot_bath_*'] } },
    extra(out, X) {
      const K = X.kitch(); if (!K) return;
      const stove = X.plan.items.find(i => i.k === 'stove' && i.x >= K.x && i.x < K.x + K.w);
      X.hang(out, 'legend_skillet', 11, 15, K.id, 4, stove ? stove.x + (stove.w || 16) / 2 : K.x + K.w / 2);
      const L = X.liv(); if (L) X.hang(out, 'legend_radio_shelf', 15, 12, L.id, 6, L.x + L.w - 20);
    }
  }
});
Object.assign(LEGEND_HOMES, {
  // Lu Lu: she picks her own colors, every room a different one, and the drop cloth is always down in the living room
  lulu: {
    rooms: [['lu lu', 'lulu']], spare: 'empty',
    common: { bed: ONE('kit:bed_single'), couch: ONE('kit:couch'), tv: ONE('home:tv:crt'), plant: ONE('home:plant_small:pot'), seat2: ONE('home:beanbag:round'), table: ONE('kit:table'), chair: ONE('home:dining_chair:mismatched'),
      walldeco: { 'kit:wall_picture_a': 1, 'kit:wall_picture_c': 1 }, skip: ['rug', 'extra', 'clutter', 'dresser', 'nightstand', 'nightlamp', 'lamp'], clutter: 0, plants: 1, opt: 1, curtain: { yellow: 1 },
      colors: ['teal', 'lime', 'pink', 'yellow', 'orange', 'purple'],
      floors: { liv: ['floor_concrete_painted'], bed: ['floor_wood_white'], kitch: ['floor_terrazzo'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_paint_bubblegum'], bed: ['wall_paint_terracotta'], kitch: ['wall_paint_mint'], bath: ['wall_wainscot_bath_sky'] } },
    extra(out, X) {
      const L = X.liv(); if (!L) return; const c = out.items.find(i => i.slot === 'couch');
      const m = X.floorAt(out, 'legend_drop_cloth', 26, 10, L.id, [[c ? Math.round(c.x + c.w / 2 - 13) : L.x + 8, c ? c.y + c.h + 4 : L.y + L.h - 16], [L.x + 8, L.y + L.h - 14]]);
      if (m) m.layer = 'floor';
    }
  },
  // Dave: curtains shut, nothing on the walls, nothing with his name on it. The plant on the table is also Dave.
  dave: {
    rooms: [['dave']], spare: 'empty',
    common: { bed: ONE('kit:bed_single'), couch: ONE('kit:couch'), tv: ONE('home:tv:flat'), table: ONE('kit:table'), chair: ONE('kit:chair'), nightstand: ONE('kit:nightstand'),
      walldeco: {}, skip: ['rug', 'plant', 'seat2', 'extra', 'lamp', 'clutter', 'dresser', 'nightlamp'], clutter: 0, plants: 0, opt: 1, strict: true, curtain: { blinds: 1 },
      colors: ['corduroy tan', 'gray', 'cream'],
      floors: { liv: ['floor_carpet_berber'], bed: ['floor_carpet_berber'], kitch: ['floor_tile_kitchen'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_paint_cream'], bed: ['wall_paint_cream'], kitch: ['wall_paint_cream'], bath: ['wall_wainscot_bath_cream'] } },
    extra(out, X) {
      const t = out.items.find(i => i.slot === 'table' && i.kit) || out.items.find(i => i.slot === 'table') || out.items.find(i => i.slot === 'nightstand');
      if (t && X.has('legend_dave_plant')) out.items.push({ kit: 'legend_dave_plant', w: 11, h: 11, x: Math.round(t.x + t.w / 2 - 5), y: t.y + 3 - 11, on: t, layer: 'solid', slot: 'daveplant', room: t.room });
    }
  },
  // Coralee: says she works in an office. The guitar on its stand by the couch, records on the walls of a woman who
  // used to fill arenas, rose stripes, one plate on the table
  singer: {
    rooms: [['coralee']], spare: 'empty',
    common: { bed: ONE('kit:bed_single'), couch: ONE('home:couch:saggy'), tv: ONE('home:tv:crt'), lamp: ONE('home:floor_lamp:standard'), rug: ONE('kit:rug_round'), plant: ONE('home:plant_big:pot'),
      table: ONE('kit:table'), chair: ONE('home:dining_chair:mismatched'), nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:porcelain'), dresser: ONE('kit:wardrobe'),
      walldeco: { 'kit:wall_picture_b': 1, 'kit:poster_band': 1 }, skip: ['seat2', 'extra', 'clutter'], clutter: 0, plants: 1, opt: 1, curtain: { pink: 1 },
      colors: ['floral', 'rose', 'cream', 'navy', 'walnut'],
      floors: { liv: ['floor_wood_honey'], bed: ['floor_carpet_rose'], kitch: ['floor_checker_bw'], bath: ['floor_hex_white'] },
      walls: { liv: ['wall_wp_stripes_rose_and_cream'], bed: ['wall_wp_floral_rose'], kitch: ['wall_wainscot_tile_cream'], bath: ['wall_wainscot_bath_rose'] } },
    place(slot, it) { if (slot.slot === 'lamp') it.lit = true; },
    extra(out, X) {
      const L = X.liv(), c = out.items.find(i => i.slot === 'couch'); if (!L) return;
      const y = c ? c.y + c.h - 21 : L.y + 22;
      X.floorAt(out, 'legend_guitar_stand', 11, 21, L.id, (c ? [[c.x + c.w + 2, y], [c.x - 13, y], [c.x + c.w + 6, y], [c.x - 17, y]] : []).concat([[L.x + 4, L.y + 22], [L.x + L.w - 15, L.y + 22], [L.x + 4, L.y + L.h - 23], [L.x + L.w - 15, L.y + L.h - 23]]), false);
    }
  },
  // Nick: the best chair, nine sacks of mail by it, and his workbench in the spare room (there's no garage)
  nick: {
    rooms: [['nick']], spare: 'empty',
    common: { bed: { 'kit:bed_double': 1, 'kit:bed_single': 0.01 }, couch: ONE('home:recliner:plaid'), tv: ONE('home:tv:crt'), lamp: ONE('home:floor_lamp:standard'), rug: ONE('kit:rug_round'),
      plant: ONE('home:plant_big:pot'), table: ONE('kit:table'), chair: ONE('home:dining_chair:mismatched'), nightstand: ONE('kit:nightstand'), nightlamp: ONE('home:table_lamp:standard'), dresser: ONE('kit:dresser'),
      walldeco: { 'home:clock:cuckoo': 1, 'kit:wall_picture_a': 1 }, skip: ['seat2', 'extra', 'clutter'], clutter: 0, plants: 1, opt: 1, curtain: { red: 1 },
      colors: ['plaid brown', 'red', 'cream', 'walnut', 'velvet green'],
      floors: { liv: ['floor_wood_walnut'], bed: ['floor_carpet_berber'], kitch: ['floor_terracotta'], bath: ['floor_tile_bath'] },
      walls: { liv: ['wall_paneling_knotty'], bed: ['wall_wp_plaid_flannel_plaid'], kitch: ['wall_wainscot_wood_cream'], bath: ['wall_wainscot_bath_white'] } },
    place(slot, it) { if (slot.slot === 'lamp') it.lit = true; },
    extra(out, X) {
      const L = X.liv(), c = out.items.find(i => i.slot === 'couch');
      const byWall = c && L && c.y < L.y + 32;   // only beside the chair when the chair is against the back wall
      if (L) X.floorAt(out, 'legend_mail_sacks', 20, 13, L.id, [].concat([[L.x + 4, L.y + 22], [L.x + L.w - 24, L.y + 22], [L.x + L.w - 24, L.y + L.h - 17], [L.x + 4, L.y + L.h - 17]]), false);
      const sp = (X.plan.rooms || []).find(q => (q.bed || /^bed/.test(q.id)) && !X.owner[q.id]);
      if (sp) X.floorAt(out, 'legend_workbench', 28, 17, sp.id, [[Math.round(sp.x + sp.w / 2 - 14), sp.y + 22], [sp.x + 4, sp.y + 22], [sp.x + sp.w - 32, sp.y + 22]], false);
    }
  }
});
function legendProfile(L, p) {
  const P = JSON.parse(JSON.stringify(BASE));
  for (const k of ['bed', 'couch', 'seat2', 'tv', 'lamp', 'nightlamp', 'nightstand', 'dresser', 'rug', 'plant', 'chair', 'table', 'walldeco', 'curtain']) P[k] = {};
  P.extras = {}; P.skip = [];
  const first = String((p && (p.name || p.id)) || '').toLowerCase().replace(/^lg_[a-z]+_/, '');
  const own = (L.people || {})[first] || (L.people || {})[Object.keys(L.people || {}).find(k => (L.rooms || []).some(g => g[0] === k && g.includes(first)))] || {};
  for (const src of [L.common || {}, own]) for (const [k, v] of Object.entries(src)) {
    if (k === 'floors' || k === 'walls') P[k] = Object.assign({}, P[k], v);
    else if (k === 'extra') P.extras = v; else P[k] = v;
  }
  P.styles = ['legend'];
  return P;
}

// ---------------------------------------------------------------- choosing a piece
// a choice id is 'kit:<frame>' or 'home:<item>:<model>'; returns {kit, w, h} or {home:{k,m,c}, w, h}
function choiceSize(id, env) {
  const [src, a, b] = id.split(':');
  if (src === 'kit') { const s = env.kitSize(a); return s && s[0] ? { kit: a, w: s[0], h: s[1] } : null; }
  const md = env.model(a, b); if (!md) return null;
  const s = env.homeSize(a, b); return s ? { home: { k: a, m: b }, w: s[0], h: s[1], colors: md.colors || [] } : null;
}
function colorFor(r, colors, prefer, strict) { if (!colors || !colors.length) return ''; for (const c of prefer) if (colors.includes(c) && (strict || r() < 0.75)) return c; return strict ? colors[0] : pick(r, colors); }
function choose(r, weights, slot, env, P) {
  const w = Object.assign({}, weights);
  for (let tries = 0; tries < 12; tries++) {
    const id = pickW(r, w); if (!id) return null;
    const c = choiceSize(id, env);
    const tol = P.styles && P.styles[0] === 'legend' ? 1.5 : 0.5;
    if (c && c.w <= slot.w + 0.5 && c.h <= slot.h + tol) { if (c.home) c.home.c = colorFor(r, c.colors, P.colors, P.strict || P.styles[0] === 'legend'); else c.tint = P.colors[0]; return c; }
    delete w[id]; if (!Object.keys(w).length) break;
  }
  return null;
}
// Northside (Clover 12-22): a couch, TV, bed or table that's already on another floor of the same building is swapped for
// another color of it, else another piece from their style, else one from the plain set, so the floors don't look alike
const FLAT_VARY = /^(couch|tv|bed|table|seat2|dresser|rug)$/, KIT_FABRIC = new Set(['couch', 'bed_double', 'bed_single', 'futon', 'beanbag', 'armchair', 'recliner', 'rug_rect', 'rug_round']);
function flatVary(c, slot, weights, items, r, env, P) {
  if (!FLAT_VARY.test(slot.slot)) return c;
  const key = o => o.kit ? 'kit:' + o.kit + ':' + (o.tint || '') : o.home ? 'home:' + o.home.k + ':' + o.home.m + ':' + o.home.c : '';
  const taken = new Set(items.filter(o => o.slot === slot.slot && o.flat != null && o.flat !== slot.flat).map(key));
  if (!taken.has(key(c))) return c;
  // old-house fabrics that look nothing alike, each floor starting at its own place in the list (a tenant's second color is often
  // just a shade of the first: pink and rose made two pink sofas)
  const FAB = ['navy', 'rust', 'avocado', 'burgundy', 'teal', 'plaid brown', 'velvet green', 'corduroy tan'];
  const recolor = c2 => { if (c2.kit) { if (!KIT_FABRIC.has(c2.kit)) return false; const st = ((slot.flat | 0) * 3) % FAB.length, ts = [...FAB.slice(st), ...FAB.slice(0, st)].filter(x => !taken.has('kit:' + c2.kit + ':' + x)); if (!ts.length) return false; c2.tint = ts[0]; c2.flatTint = 1; return true; } if (!c2.home) return false; const cs = (c2.colors || []).filter(x => !taken.has('home:' + c2.home.k + ':' + c2.home.m + ':' + x)); if (!cs.length) return false; c2.home.c = cs[Math.floor(r() * cs.length)]; return true; };
  if (recolor(c)) return c;
  for (const pool of [weights, BASE[slot.slot] || {}]) {
    const w = Object.assign({}, pool);
    for (const id of Object.keys(w)) { const [src, a, b] = id.split(':'); if ((src === 'kit' && taken.has('kit:' + a + ':' + (P.colors[0] || ''))) || (c.kit && id === 'kit:' + c.kit)) delete w[id]; }
    for (let t = 0; t < 6 && Object.keys(w).length; t++) { const c2 = choose(r, w, slot, env, P); if (!c2) break; if (!taken.has(key(c2)) || recolor(c2)) return c2; delete w[c2.kit ? 'kit:' + c2.kit : 'home:' + c2.home.k + ':' + c2.home.m]; }
  }
  return c;
}
function placeIn(c, slot) {
  const x = slot.pad ? slot.x + slot.pad : slot.ax === 'r' ? slot.x + slot.w - c.w : slot.ax === 'c' ? Math.round(slot.x + (slot.w - c.w) / 2) : slot.x + (slot.pad || 0);
  const y = slot.ay === 'b' ? slot.y + slot.h - c.h : slot.ay === 'm' ? Math.round(slot.y + (slot.h - c.h) / 2) : slot.y;
  return { x, y };
}

// ---------------------------------------------------------------- the rule
// env (from houseview): kitSize(name) -> [w,h], model(k,m) -> catalog model, homeSize(k,m) -> [w,h], walls/floors lists
// returns { items:[...], rooms:{id:{floor,wall}}, windows:{roomId:style} } ; items: {kit|home, x, y, w, h, owner, tint?, on?}
export function furnish(plan, people, lotId, env, opt = {}) {
  const lead = people[0] || null;
  const seedOf = p => p ? (p.seed != null ? p.seed : p.id) : 'plain:' + lotId;
  const r0 = rng('home:' + seedOf(lead));
  const LG = lead && lead.legend ? LEGEND_HOMES[lead.legend] : null;
  const profiles = {}; for (const p of people) profiles[p.id] = LG ? legendProfile(LG, p) : profileOf(p, rng('style:' + seedOf(p)));
  const LP = LG ? legendProfile(LG, null) : lead ? profiles[lead.id] : plainProfile();
  // bedrooms go to people in order; a couple (or more people than rooms) share the first ones
  const roomOf = id => (plan.rooms || []).find(q => q.id === id) || { x: 0, y: 0, w: plan.w, h: plan.h };
  const isBed = rm => rm.bed || /^bed/.test(rm.id);
  const beds = (plan.rooms || []).filter(isBed).map(rm => rm.id);
  const owner = {}, share = {}; let pi = 0;
  const couple = lead && /couple|partner|married/.test(lead.kind || '') && people.length === 2;
  if (LG && LG.rooms) {   // a legend's bedrooms by name; with too few rooms the last ones share
    const firstOf = p => String(p.name || p.id).toLowerCase().replace(/^lg_[a-z]+_/, '');
    const groups = LG.rooms.map(g => people.filter(p => g.includes(firstOf(p)))).filter(g => g.length);
    if (beds.length && beds.length < groups.length) {   // too few bedrooms: the first group keeps the first room, everybody after shares the widest one left
      const bw = id => Math.max(0, ...(plan.slots || []).filter(q => q.slot === 'bed' && q.room === id).map(q => q.w));
      const first = beds.slice().sort((a, b) => bw(b) - bw(a) || beds.indexOf(a) - beds.indexOf(b))[0];   // the first group (the parents) gets the double bed
      const rest = beds.filter(b => b !== first).sort((a, b) => roomOf(b).w - roomOf(a).w);
      owner[first] = groups[0][0].id;
      const sharers = groups.slice(1).flat(); if (rest.length) { owner[rest[0]] = sharers[0].id; share[rest[0]] = sharers.map(p => p.id); }
    } else beds.forEach((b, i) => { const g = groups[Math.min(i, groups.length - 1)]; if (g && i < groups.length) owner[b] = g[0].id; });
  } else
  for (const b of beds) { if (pi < people.length) { owner[b] = people[pi].id; pi += couple ? 2 : 1; } }
  const profOfRoom = id => (owner[id] && profiles[owner[id]]) || LP;
  const spareEmpty = id => LG && LG.spare === 'empty' && isBed(roomOf(id)) && !owner[id];
  const out = { items: [], rooms: {}, windows: {} };
  const used = [], bedIn = {}, couchIn = {};
  const X = { plan, slots: plan.slots || [], room: roomOf, roomAt: it => ((plan.rooms || []).find(q => it.x + (it.w || 0) / 2 >= q.x && it.x + (it.w || 0) / 2 <= q.x + q.w && it.y + 2 >= q.y && it.y + 2 <= q.y + q.h) || {}).id,
    backDoors: id => { const rm = roomOf(id), out = []; for (const d of plan.doors || []) { const A = roomOf(d.a), B = roomOf(d.b); const U = A.y < B.y ? A : B, Lo = U === A ? B : A;
      if (Lo === rm && Math.abs(U.y + U.h + 5 - Lo.y) <= 1) { const leaf = d.leaf || (d.at + 17 <= Lo.x + Lo.w ? 'r' : 'l'); out.push(leaf === 'l' ? [d.at - 19, d.at + 12] : leaf === 'none' ? [d.at - 11, d.at + 11] : [d.at - 12, d.at + 19]); } } return out; },
    // doorways (houseview's keep zones, in plan coordinates) and whether a spot is clear of them and of other things
    zones: () => { const z = []; for (const d of plan.doors || []) { const A = roomOf(d.a), B = roomOf(d.b);
        if (Math.abs(A.x + A.w + 5 - B.x) <= 1 || Math.abs(B.x + B.w + 5 - A.x) <= 1) { const L = A.x < B.x ? A : B; z.push([L.x + L.w - 12, d.at - 13, L.x + L.w + 17, d.at + 5]); }
        else { const U = A.y < B.y ? A : B, Lo = U === A ? B : A, leaf = d.leaf || (d.at + 17 <= Lo.x + Lo.w ? 'r' : 'l'); z.push([d.at - 9, U.y + U.h - 12, d.at + 9, Lo.y + 40]); z.push([leaf === 'l' ? d.at - 17 : d.at - 10, Lo.y, leaf === 'r' ? d.at + 15 : d.at + 10, Lo.y + 28]); } }
      for (const f of plan.front || []) { const r = roomOf(f.room) || {}; z.push([f.x - 9, r.h != null ? r.y + r.h - 14 : plan.h - 14, f.x + 9, plan.h]); }
      return z; },
    clear: (x, y, w, h, items) => !X.zones().some(([a, b, c, d]) => x < c && x + w > a && y < d && y + h > b) && !(items || []).some(o => o.layer !== 'wall' && o.slot !== 'walldeco' && !/^rug/.test(o.kit || o.k || '') && o.x < x + w && o.x + (o.w || 0) > x && o.y < y + h && o.y + (o.h || 0) > y),
    owner, share, kitSize: n => env.kitSize(n),
    fixed: () => (plan.items || []).filter(i => i.layer !== 'wall' && i.k !== 'window').map(i => i.w ? i : Object.assign({}, i, { w: (env.kitSize(i.k) || [0, 0])[0], h: (env.kitSize(i.k) || [0, 0])[1] })),
    has: k => !!(env && env.has && env.has(k)),
    // a free spot on a room's back wall for a w x h piece hung at y (plan): clear of windows, wall things and door gaps; nearest to cx
    wallSpot: (id, w, h, y, cx, items) => {
      const rm = roomOf(id); if (!rm) return null; const gaps = X.backDoors(id);
      const busy = (plan.items || []).filter(i => i.y < rm.y + 30 && i.y + (i.h || 0) > y && i.x < rm.x + rm.w && i.x + (i.w || 0) > rm.x && /window|clock|cabinet|shelf|mirror|towel|picture|poster|pegboard|calendar|vent|ac|light|fridge|hood/.test(i.k || ''))
        .concat((items || []).filter(o => o.room === id && (o.layer === 'wall' || o.slot === 'walldeco')));
      let best = null;
      for (let x = rm.x + 4; x + w <= rm.x + rm.w - 4; x++) {
        if (gaps.some(([g0, g1]) => x < g1 + 2 && x + w > g0 - 2)) continue;
        if (busy.some(b => x < b.x + (b.w || 0) + 2 && x + w > b.x - 2 && y < b.y + (b.h || 0) && y + h > b.y)) continue;
        if (best == null || Math.abs(x + w / 2 - cx) < Math.abs(best + w / 2 - cx)) best = x;
      }
      return best;
    },
    hang: (out, k, w, h, id, dy, cx, extra) => { const rm = roomOf(id); if (!rm || !X.has(k)) return null; const x = X.wallSpot(id, w, h, rm.y + dy, cx == null ? rm.x + rm.w / 2 : cx, out.items); if (x == null) return null;
      const it = Object.assign({ kit: k, w, h, x, y: rm.y + dy, layer: 'wall', slot: 'legendwall', room: id }, extra || {}); out.items.push(it); return it; },
    floorAt: (out, k, w, h, id, cands, scan) => { if (!/^p_/.test(k) && !X.has(k)) return null; const rm = roomOf(id); if (!rm) return null;
      if (scan !== false && cands.length) {   // after the wished-for spots, anywhere in the room, nearest the first wish
        const [x0, y0] = cands[0], more = [];
        for (let y = rm.y + 20; y + h <= rm.y + rm.h - 2; y += 2) for (let x = rm.x + 2; x + w <= rm.x + rm.w - 2; x += 2) more.push([x, y]);
        more.sort((a, b) => Math.hypot(a[0] - x0, a[1] - y0) - Math.hypot(b[0] - x0, b[1] - y0)); cands = cands.concat(more);
      }
      const at = cands.find(([x, y]) => x >= rm.x + 2 && x + w <= rm.x + rm.w - 2 && y >= rm.y + 20 && y + h <= rm.y + rm.h - 2 && X.clear(x, y, w, h, out.items) && !(plan.items || []).some(i => { if (i.layer === 'wall' || /^(window|rug|clock|calendar|picture|poster|upper|towel|trailer_window|trailer_string)/.test(i.k || '')) return false; const sz = i.w ? [i.w, i.h] : (env.kitSize(i.k) || [0, 0]); return x < i.x + sz[0] + 1 && x + w > i.x - 1 && y < i.y + sz[1] + 1 && y + h > i.y - 1; })); if (!at) return null;
      const it = { kit: k, w, h, x: at[0], y: at[1], layer: 'solid', slot: 'legendfloor', room: id }; out.items.push(it); return it; },
    liv: () => (plan.rooms || []).find(q => /liv|main|front/.test(q.id)) || (plan.rooms || []).find(q => !/bath|bed|hall|kitch/.test(q.id)),
    kitch: () => (plan.rooms || []).find(q => /kitch/.test(q.id)) || X.liv(),
    idOf: first => (people.find(p => String(p.name || '').toLowerCase() === first) || {}).id }; // keep two slots in one room from both taking the "same" exact piece and color, where it matters
  // a shared room needs space for two beds and the parents need space for a double: pick the pair of rooms that works best
  if (Object.keys(share).length === 1 && beds.length === 2) {
    const fixed = X.fixed();
    const slotOf = id => (plan.slots || []).find(q => q.slot === 'bed' && q.room === id);
    const xsFor = (id, w, h, y) => { const rm = roomOf(id), xs = []; for (let x = rm.x; x + w <= rm.x + rm.w; x++) if (X.clear(x, y, w, h, fixed)) xs.push(x); return xs; };
    const two = id => { const b = slotOf(id), rm = roomOf(id); if (!b) return 0; const xs = xsFor(id, 22, 40, b.y);
      if (rm.y + rm.h - (b.y + 40) >= 12 && xs.some(a => xs.some(c => c - a >= 38))) return 3;
      if (xs.some(a => xsFor(id, 40, 24, b.y).some(c => c + 40 <= a - 2 || c >= a + 24))) return 2;
      if (xs.some(a => xsFor(id, 40, 24, rm.y + rm.h - 27).some(c => c + 40 <= a - 2 || c >= a + 24))) return 2;
      if (rm.h >= 64 && xsFor(id, 40, 24, rm.y + 14).some(c => xsFor(id, 40, 24, rm.y + 38).includes(c))) return 1; return 0; };
    const dbl = id => { const b = slotOf(id), rm = roomOf(id); if (!b) return 0; if (b.w >= 38) return 1; return b.y + 52 <= rm.y + rm.h && xsFor(id, 38, 40, b.y).length ? 1 : 0; };
    const [P0, S0] = [Object.keys(owner).find(b => !share[b]), Object.keys(share)[0]];
    const sc = (P, S) => dbl(P) * 100 + (two(S) ? 10 + two(S) : 0) + ((slotOf(P) || {}).w >= 38 ? 6 : 0);   // the parents' double first (Rook: always a double), then the girls' two beds
    if (P0 && S0 && sc(S0, P0) > sc(P0, S0)) { const o = owner[P0]; owner[P0] = owner[S0]; owner[S0] = o; share[P0] = share[S0]; delete share[S0]; }
  }
  for (const slot of opt.looksOnly ? [] : plan.slots || []) {
    const P = profOfRoom(slot.room), r = rng(seedOf(owner[slot.room] ? people.find(q => q.id === owner[slot.room]) : lead) + ':' + slot.room + ':' + slot.slot + ':' + slot.x + ',' + slot.y);
    const who = owner[slot.room] || (lead && lead.id) || null;
    if (P.skip && P.skip.includes(slot.slot)) continue;
    if (spareEmpty(slot.room)) continue;
    if (LG && LG.once && LG.once.includes(slot.slot) && out.items.some(o => o.slot === slot.slot)) continue;
    if (slot.slot === 'nightstand' && !bedIn[slot.room] && (plan.slots || []).some(q => q.room === slot.room && q.slot === 'bed')) continue;
    if (slot.opt && !LG && r() > (slot.slot === 'extra' ? 0.4 + Object.keys(P.extras).length * 0.2 : P.opt)) continue;
    let weights = P[slot.slot];
    if (slot.slot === 'extra') { weights = P.extras; if (!Object.keys(weights).filter(k => weights[k] > 0).length) continue; }
    if (slot.slot === 'clutter') { if (LG || r() * 3 > P.clutter) continue; weights = { 'kit:shoe_pile': 1, 'kit:laundry_pile': 1, 'kit:trash_bag': 1, 'kit:newspaper_stack': 0.5, 'kit:boxes_stack': 0.5 }; }
    if (slot.slot === 'plant' && (LG ? !P.plants : r() * 2 > P.plants)) continue;
    if (!weights) continue;
    const only = f => { const w2 = Object.fromEntries(Object.entries(weights).filter(([k]) => f(k))); return Object.keys(w2).length ? w2 : weights; };
    if (slot.slot === 'bed' && slot.single) weights = only(k => !/double/.test(k));
    else if (slot.slot === 'bed' && slot.w >= 38 && (couple || r() < 0.75)) weights = only(k => /double/.test(k));
    let c = choose(r, weights, slot, env, P); if (!c) continue;
    if (slot.flat != null && !LG) c = flatVary(c, slot, weights, out.items, r, env, P);   // Northside's flats: each floor its own pieces
    const at = placeIn(c, slot);
    // the nightstand goes right at the head of the bed that was actually chosen (a single bed in a double space is narrower)
    const bed = slot.slot === 'nightstand' && bedIn[slot.room];
    if (bed) at.x = slot.x < bed.x + bed.w / 2 ? bed.x - c.w : bed.x + bed.w;
    const seat = slot.slot === 'lamp' && couchIn[slot.room];   // a lamp stands right beside the couch that was chosen
    if (seat) at.x = slot.x < seat.x + seat.w / 2 ? seat.x - c.w - 1 : seat.x + seat.w + 1;
    const it = Object.assign(c, at, { owner: who, slot: slot.slot, room: slot.room });
    if (slot.flat != null) it.flat = slot.flat;
    if (c.tint) it.tint = (c.flatTint && c.tint) || P.colors[slot.slot === 'rug' ? 1 : 0] || c.tint;   // (a Northside floor's own fabric stays)
    out.items.push(it); used.push(it);
    if (slot.slot === 'bed') bedIn[slot.room] = it;
    if (LG && LG.place) LG.place(slot, it, X);
    if (slot.slot === 'couch') couchIn[slot.room] = it;
    // things that come with a piece: a lamp on the nightstand, chairs at the table, a computer on the desk
    if (slot.slot === 'nightstand') {
      const l = choose(r, P.nightlamp, { w: it.w, h: 14 }, env, P);
      if (l) out.items.push(Object.assign(l, { x: it.x + Math.round((it.w - l.w) / 2), y: it.y + 2 - l.h + (l.kit ? 0 : 1), on: it, owner: who, slot: 'nightlamp', room: slot.room }));
    }
    if (slot.slot === 'table' && c.kit === 'table') {
      const ch = choose(r, P.chair, { w: 12, h: 6 }, env, P);
      if (ch) for (const dx of [-6, it.w + 1]) out.items.push(Object.assign({}, ch, { home: ch.home ? Object.assign({}, ch.home) : undefined, x: it.x + dx, y: it.y + 10, on: it, owner: who, slot: 'chair', room: slot.room }));
    }
    if (slot.slot === 'extra' && c.kit === 'desk') out.items.push({ kit: 'computer', w: 17, h: 11, x: it.x + 4, y: it.y - 6, on: it, owner: who, slot: 'computer', room: slot.room });
  }
  if (LG && LG.extra && !opt.looksOnly) LG.extra(out, X);
  // looks: each room by its owner's style (bathrooms and kitchens lean plain), curtains for every window
  const walls = env.wallNames(), floors = env.floorNames();
  const FW = lead && FRIEND_WALLS[lead.legend];
  const flatFloor = {};
  const wantWall = [];
  for (const rm of plan.rooms || []) {
    const kind = isBed(rm) ? 'bed' : /bath/.test(rm.id) ? 'bath' : /kitch/.test(rm.id) ? 'kitch' : /liv|main|hall/.test(rm.id) ? 'liv' : 'liv';
    const P = profOfRoom(rm.id);
    const r = rng(seedOf(owner[rm.id] ? people.find(q => q.id === owner[rm.id]) : lead) + ':look:' + rm.id + ':' + lotId);
    if (!lead && r() < 0.6) continue;    // empty houses mostly keep the plain old look
    const fl = (P.floors[kind] || []).filter(f => floors.has(f)), wl = FW ? FW.walls[kind] : (P.walls[kind] || []);
    const look = {};
    if (fl.length && (kind === 'bed' || kind === 'liv' || r() < 0.5)) look.floor = LG ? fl[0] : fl[Math.floor(r() * Math.min(fl.length, 3))];
    if (rm.flat != null && look.floor) { const k2 = kind + ':' + look.floor; if (flatFloor[k2] != null && flatFloor[k2] !== rm.flat) delete look.floor; else flatFloor[k2] = rm.flat; }   // another floor has it: this one keeps the house's own
    if (wl.length) {
      // a legend's own wall stays exactly theirs; otherwise the first wish (one of the style's first three), then the rest, then paint
      let fixed = LG && wl.find(n => !n.includes('*') && walls.has(n));
      if (fixed && darkWall(fixed) && !(kind === 'bed' ? owner[rm.id] : /liv|main/.test(rm.id))) fixed = null;
      const first = LG ? wl[0] : wl[Math.floor(r() * Math.min(wl.length, 3))];
      wantWall.push({ rm, kind, P, fixed, pats: [first].concat(wl.filter(n => n !== first), ['wall_paint_*']).filter((n, i, a) => a.indexOf(n) === i) });
    }
    if (look.floor) out.rooms[rm.id] = look;
    out.windows[rm.id] = pickW(r, P.curtain);
  }
  // walls, house by house: the person's colors spread over the rooms (each room a different one where it can be), at most
  // one dark room (two for a dramatic style), kitchens and bathrooms light. Same people + same house = same walls, every day.
  const rW = rng(seedOf(lead) + ':walls:' + lotId);
  const rule = { used: new Set(), dark: 0, darkMax: FW ? FW.darkMax : people.some(p => (profiles[p.id].styles || [])[0] === 'dramatic') ? 2 : 1, purple: FW && FW.purple };
  const order = k => (k === 'bed' ? 0 : k === 'liv' ? 1 : 2);
  for (const ww of wantWall.sort((a, b) => order(a.kind) - order(b.kind))) {
    let w = ww.fixed || null;
    if (w) { rule.used.add(w); if (darkWall(w)) rule.dark++; }
    else w = wallPick(ww.pats, ww.kind, FW ? FW.colors : wallLean(ww.P.colors), rule, rW, walls);
    if (w) out.rooms[ww.rm.id] = Object.assign(out.rooms[ww.rm.id] || {}, { wall: w });
  }
  return out;
}
// ---------------------------------------------------------------- wall colors (Rook, 2026-12-21)
// what each palette color (clothes, style) leans to on a wall: the first counts most
const WALL_FAM = {
  almond: ['cream', 'white'], avocado: ['avocado', 'sage', 'green'], 'avocado enamel': ['avocado', 'sage'], 'laminate avocado': ['avocado', 'sage'], barnwood: ['cream', 'sage'],
  black: ['charcoal', 'white', 'black'], 'black metal': ['charcoal', 'white'], 'black paint': ['charcoal', 'white'], blue: ['sky', 'navy'], brass: ['butter', 'harvest_gold'],
  burgundy: ['rose', 'terracotta', 'burgundy'], 'butcher block': ['peach', 'butter'], butter: ['butter', 'cream'], cherry: ['terracotta', 'rose'], chrome: ['white', 'sky'],
  'corduroy tan': ['cream', 'peach', 'harvest_gold'], cream: ['cream', 'white'], 'flannel plaid': ['terracotta', 'rose', 'flannel_plaid'], floral: ['rose', 'mint', 'butter'], flowers: ['rose', 'mint'],
  'granite speckle': ['slate', 'white'], gray: ['white', 'slate', 'sky'], 'harvest gold': ['harvest_gold', 'butter'], 'laminate harvest gold': ['harvest_gold', 'butter'], 'laminate white': ['white'],
  lime: ['mint', 'avocado', 'green'], marble: ['white', 'cream'], mint: ['mint', 'sage'], 'mint paint': ['mint', 'sage'], mustard: ['harvest_gold', 'butter'], navy: ['navy', 'sky'],
  'navy stripe': ['navy', 'sky', 'white'], oak: ['peach', 'butter', 'cream'], orange: ['peach', 'terracotta', 'orange'], pine: ['butter', 'peach', 'cream'], pink: ['bubblegum', 'rose'],
  'pink check': ['rose', 'bubblegum'], 'plaid brown': ['terracotta', 'cream'], 'plain white': ['white'], purple: ['lavender'], red: ['rose', 'terracotta', 'red'], rose: ['rose', 'peach'],
  rust: ['terracotta', 'peach'], sky: ['sky', 'white'], space: ['navy', 'lavender'], stainless: ['white', 'sky'], steel: ['white', 'sky', 'slate'], teal: ['mint', 'sky', 'sage'],
  'velvet green': ['sage', 'mint', 'velvet_green', 'green'], walnut: ['terracotta', 'cream'], white: ['white', 'cream'], 'white paint': ['white'], yellow: ['butter', 'harvest_gold']
};
function wallLean(colors) {
  const a = { white: 0.3, cream: 0.3 };
  (colors || []).slice(0, 8).forEach((c, i) => (WALL_FAM[c] || [String(c).replace(/ /g, '_')]).forEach((s, j) => { a[s] = (a[s] || 0) + [1, 0.6, 0.4, 0.3][j] / (1 + 0.45 * i); }));
  return a;
}
// dark: navy, charcoal, slate, black, burgundy, damask (and the dark 70s paneling); the navy plaid is mostly light
export const darkWall = n => /damask|charcoal|slate|black|burgundy|paneling_70s|_navy/.test(n) && !/plaid_navy/.test(n);
const lightWall = n => /_(white|cream|butter|mint|sky|lavender|rose|peach)$|cherries|floral|polka|atomic|stripes_(mint|rose|butter)|palms_green|beadboard|brick_white|cinderblock_(white|cream)/.test(n);
// the friends' own leanings: Hannah greens and creams (her plants stand out), Pablo white and clean, Alexis one purple room at most
const FRIEND_WALLS = {
  hannah: { darkMax: 0, colors: { sage: 3, mint: 3, cream: 2.5, green: 1.6 },
    walls: { liv: ['wall_paint_*', 'wall_wainscot_wood_*', 'wall_wp_palms_*'], bed: ['wall_wp_stripes_*', 'wall_paint_*', 'wall_wp_palms_*'], kitch: ['wall_wainscot_tile_*', 'wall_wp_cherries_*'], bath: ['wall_wainscot_bath_*'] } },
  pablo: { darkMax: 0, colors: { white: 4, cream: 2, sky: 1.5, mint: 1, butter_and_white: 0.8, butter: 0.6 },
    walls: { liv: ['wall_paint_*', 'wall_beadboard', 'wall_wainscot_wood_*'], bed: ['wall_paint_*', 'wall_wp_stripes_*'], kitch: ['wall_wainscot_tile_*'], bath: ['wall_wainscot_bath_*'] } },
  alexis: { darkMax: 1, purple: true, colors: { cream: 2, lavender: 1.6, white: 1.5, butter: 1.2, harvest_gold: 0.8, sky: 0.6, peach: 0.6, slate: 0.5, navy: 0.3 },
    walls: { liv: ['wall_wainscot_wood_*', 'wall_paint_*'], bed: ['wall_paint_*', 'wall_wp_stars_*'], kitch: ['wall_wainscot_tile_*'], bath: ['wall_wainscot_bath_*'] } }
};
function wallPick(pats, kind, lean, rule, r, walls) {
  const wet = kind === 'kitch' || kind === 'bath';
  let spare = null;
  for (const pat of pats) {
    const star = pat.includes('*'), pre = pat.replace('*', '');
    const opts = star ? [...walls].filter(n => n.startsWith(pre)).sort() : walls.has(pat) ? [pat] : [];
    const w = {};
    for (const n of opts) {
      const heavy = darkWall(n) || (rule.purple && /lavender/.test(n));   // Alexis: purple counts with the dark ones
      if (heavy && (rule.dark >= rule.darkMax || wet)) continue;
      let x = star ? Math.min(...n.slice(pre.length).split('_and_').map(s => lean[s] || 0)) : 0.8;
      if (!x) continue;   // not one of their colors
      if (rule.used.has(n)) x *= 0.12;
      if (wet) x *= lightWall(n) ? 2 : 0.4;
      w[n] = x;
    }
    if (!Object.keys(w).length) continue;
    if (Object.keys(w).every(n => rule.used.has(n)) && pats.indexOf(pat) < pats.length - 1) { spare = spare || w; continue; }
    const n = pickW(r, w);
    rule.used.add(n); if (darkWall(n) || (rule.purple && /lavender/.test(n))) rule.dark++;
    return n;
  }
  if (spare) { const n = pickW(r, spare); rule.used.add(n); if (darkWall(n) || (rule.purple && /lavender/.test(n))) rule.dark++; return n; }
  return null;
}
// the main cast keep their hand-placed homes; only their bedding and couch fabric follow their colors
export function tintOf(p) { const c = colorsOf(p); return c[0] || null; }
