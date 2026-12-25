// The people maker: an endless supply of tenants. Look and life first, then those pieces lean toward a personality,
// two habits and a way of texting. Everything it picks from is in data/parts.json (Kelly's dials are at the top of it),
// data/packs/<personality>.json, data/quirks.json. Same seed, same people, always. No imports, touches no save.
//   await load(fetchJson)                         once, at the start. Any pack that isn't there yet is skipped
//   nextApplicant(seed, {used, rep, beds, day, met, legends})  who knocks next: a legend, a named person or somebody new
//   makeHousehold(seed, {used, rep, beds, kind})  a household shaped like people.json's, plus age, pack, quirks, texting and parts on each person
//   keep(h) / rebuild(k)                          the small record for the save, and the same household back from it
//   speechFor(person, {heard})                    their speech file (same shape as data/speech/<id>.json), details filled in
//   streetTalk(a, b, seed), wallTalk(a, b, seed)  a talk made from two people's lines
import { HOLIDAYS, SEASONS } from './clock.js';
export const PACK_IDS = ('overthinker lifecoach detective sweetmenace autocorrect gymsage conspiracy corporate plantparent fadedstar oneupper oversharer spacecadet indoors partylegend ' +
  'deadpan hype scatterbrain knowitall talltales romantic softgrump potluck rulebook getrich methodactor competitive apologizer fairknight critic').split(' ');
export const PM = { soldOut: () => false, town: null, parts: null, me: null, packs: {}, quirks: {}, garbled: [], jobs: {}, named: [], legends: {}, wants: {}, secrets: {}, pets: {}, owners: {}, shelter: {}, game: null, missed: [] };
export const dial = (k, d = 0) => { const v = PM.parts && PM.parts.dials && PM.parts.dials[k]; return typeof v === 'number' ? v : d; };

export async function load(fetchJson, base = '') {
  // a file that doesn't come gets asked for once more. Whatever still didn't load is named in PM.missed (and in the console), so nobody quietly plays without it
  const once = p => Promise.resolve().then(() => fetchJson ? fetchJson(base + p) : fetch(base + p).then(r => r.ok ? r.json() : null)).catch(() => null);
  const get = async p => { const x = (await once(p)) || (await once(p)); if (!x) { PM.missed.push(p); console.warn('peoplemaker: did not load ' + p); } return x; }; PM.missed = [];
  const [shelter, pets, owners, parts, me, quirks, garbled, named, legends, wants, secrets, ...packs] = await Promise.all([get('data/speech/shelter.json'), get('data/speech/pets.json'), get('data/pet_owners.json'), get('data/parts.json'), get('assets/sprites/me.json'), get('data/quirks.json'), get('data/speech/garbled.json'), get('data/named.json'), get('data/speech/legends.json'), get('data/wants.json'), get('data/hidden_stories.json'), ...PACK_IDS.map(id => get('data/packs/' + id + '.json'))]);
  setup({ parts, me, quirks, garbled, packs, named, legends, wants, secrets, pets, owners, shelter });
  return PM;
}
// A plain line in a list can carry a cut-off: {"t": "...", "until_sold": "diner"} is said only till you buy that business (Hal running it, say).
// unwrapSold turns those back into plain words as the files load and keeps them in SOLD (words -> businesses); PM.soldOut(words) says when one is over (speech.js sets it)
export const SOLD = new Map();
export function unwrapSold(d) {
  if (Array.isArray(d)) { for (let i = 0; i < d.length; i++) { const x = d[i]; if (x && typeof x === 'object' && !Array.isArray(x) && typeof x.t === 'string' && x.until_sold) { d[i] = x.t; SOLD.set(x.t, [].concat(x.until_sold)); } else unwrapSold(x); } }
  else if (d && typeof d === 'object') for (const k in d) unwrapSold(d[k]);
  return d;
}
const gone = x => (Array.isArray(x) ? x.some(gone) : !!PM.soldOut(x));
const byId = d => { const o = {}; for (const x of Array.isArray(d) ? d : Object.entries(d || {}).map(([id, v]) => Object.assign({ id }, v))) if (x && x.id) o[x.id] = x; return o; };
export function setup({ parts, me, quirks, garbled, packs, named, legends, wants, secrets, pets, owners, shelter }) {
  PM.pets = pets || {}; PM.owners = owners || {}; PM.shelter = shelter || {}; unwrapSold(quirks); unwrapSold(packs);
  PM.named = (named || []).filter(h => h && h.id && h.people && h.people.length); PM.legends = byId(legends); PM.wants = byId(wants); PM.secrets = byId(secrets);
  if (parts) { PM.parts = parts; PM.jobs = Object.fromEntries(parts.jobs.map(j => [j.id, j])); }
  if (me) PM.me = me;
  PM.quirks = {}; for (const q of quirks || []) if (q && q.id) PM.quirks[q.id] = q;
  PM.garbled = (garbled || []).filter(g => g && g.id && g.text);
  const off = (PM.parts && PM.parts.packs_off) || [];                         // a pack nobody gets for now: parts.json "packs_off"
  PM.packs = {}; for (const p of packs || []) if (p && p.id && !off.includes(p.id)) PM.packs[p.id] = p;
}
export const ready = () => !!(PM.parts && PM.me && Object.keys(PM.packs).length);

// ---------------------------------------------------------------- dice
export function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return h >>> 0; }
export function dice(key) { let a = hash(key); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (r, a) => a[Math.floor(r() * a.length)];
export function pickW(r, w) { let t = 0; for (const k in w) t += w[k] > 0 ? w[k] : 0; if (!t) return Object.keys(w)[0]; let x = r() * t; for (const k in w) if (w[k] > 0 && (x -= w[k]) < 0) return k; return Object.keys(w).filter(k => w[k] > 0).pop(); }
const between = (r, a, b) => a + Math.floor(r() * (b - a + 1));
// a fresh number for a new save, and one for each applicant after that: new saves never meet the same people
export const newSeed = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0]; } catch (e) { return (Math.random() * 4294967296) >>> 0; } };
export const nextSeed = (saveSeed, n) => hash('hh|' + saveSeed + '|' + n);

// ---------------------------------------------------------------- the look
const NEUTRAL = new Set(['Navy', 'Brown', 'Khaki', 'White', 'Gray', 'Black', 'Blue']), DARK = new Set(['Black', 'Navy']);
const DYED = new Set(['Pink', 'Blue', 'Green', 'Purple']);
const HAIR_COLOR = { young: { Black: 3, 'Dark brown': 3, Brown: 3, Auburn: 1.4, Ginger: 1.2, Blonde: 1.6, Platinum: .7, Pink: .7, Blue: .6, Green: .5, Purple: .6 },
  middle: { Black: 3, 'Dark brown': 3, Brown: 3, Auburn: 1.3, Ginger: 1, Blonde: 1.4, Platinum: .4, Gray: 2, Pink: .25, Blue: .2, Green: .15, Purple: .3 },
  older: { Black: .8, 'Dark brown': .7, Brown: .7, Auburn: .5, Ginger: .3, Blonde: .5, Platinum: .6, Gray: 5, White: 4.5, Pink: .25, Blue: .35, Purple: .35 } };
const rgbOf = (set, name) => { const p = PM.me.palettes[set].find(c => c[0] === name); return p ? p[1].slice() : [130, 130, 140]; };
const far = (a, b) => Math.sqrt((a[0] - b[0]) ** 2 * .9 + (a[1] - b[1]) ** 2 * 1.3 + (a[2] - b[2]) ** 2 * .8);
// what's wrong with an outfit, as words. The maker rolls again until there is nothing
const coversOf = top => ((PM.me.layers.top.parts[top] || {}).covers) || [];   // overalls, scrubs and waders hide what's under them
export function clashes(l) {
  const out = [], bald = l.hair === 'bald';
  const covers = coversOf(l.top), one = l.top === 'suit' || l.top === 'dress' || covers.includes('bottom');
  if (far(l.top_color, l.skin) < 58) out.push('top looks like skin');
  if (far(l.bottom_color, l.skin) < 58) out.push('bottom looks like skin');
  if (!one && far(l.top_color, l.bottom_color) < 48) out.push('top and bottom melt together');
  if (!bald && far(l.hair_color, l.skin) < 48) out.push('hair looks like skin');
  if (l.hat !== 'none' && (bald ? far(l.hat_color, l.skin) < 55 : far(l.hat_color, l.hair_color) < 50)) out.push('hat disappears');
  if (l.hat !== 'none' && l.hat !== 'cowboy' && far(l.hat_color, l.skin) < 45) out.push('hat looks like skin');
  if (l.scarf !== 'none' && (far(l.scarf_color, l.top_color) < 60 || far(l.scarf_color, l.skin) < 50)) out.push('scarf disappears');
  if (l.shoes !== 'none' && far(l.shoes_color, l.skin) < 45) out.push('shoes look like feet');
  if (covers.includes('bottom') && l.bottom !== 'pants') out.push(l.top + ' over ' + l.bottom);
  if (l.top === 'dress' && !['skirt', 'long_skirt'].includes(l.bottom)) out.push('dress over ' + l.bottom);
  if (l.top === 'suit' && ['boxers', 'sweats', 'shorts'].includes(l.bottom) && l.shoes === 'none') out.push('half a suit');
  if (l.bottom === 'boxers' && l.shoes === 'boots') out.push('boxers and boots');
  if (l.hat === 'tophat' && l.hair === 'mohawk') out.push('hat on a mohawk');
  if (l.scarf !== 'none' && ['tank', 'aloha', 'turtleneck', 'waders', 'robe', 'jersey'].includes(l.top)) out.push('scarf with ' + l.top);
  return out;
}
function rollLook(r, p) {
  const P = PM.parts, C = P.outfit_colors, sex = p.sex, cloth = n => rgbOf('cloth', n);
  const fits = k => { const o = P.outfits[k]; return (!o.ages || (p.age >= o.ages[0] && p.age <= o.ages[1])) && (k !== 'dressy' || r() < (sex === 'f' ? 1 : sex === 'n' ? .5 : .06)); };
  let style = null, fallback = null;
  const skin = pick(r, PM.me.palettes.skin)[1].slice();
  const body = pick(r, Object.keys(PM.me.bodies)), bits = sex === 'm' ? 'b' : sex === 'f' ? 'a' : pick(r, ['a', 'b']);
  const spark = pick(r, PM.me.palettes.spark)[1].slice();
  let hc = pickW(r, HAIR_COLOR[p.band]); for (let i = 0; i < 9 && far(rgbOf('hair', hc), skin) < 48; i++) hc = pickW(r, HAIR_COLOR[p.band]);
  const night = p.jobDef.tags.includes('night');
  const beard = sex === 'f' || (sex === 'n' && r() > .15) ? 'none' : pickW(r, { none: 5, stache: p.band === 'young' ? .7 : 1.4, full: 1.3, goatee: .8, stubble: 1.6, chops: p.band === 'young' ? .2 : .6 });
  const brows = pickW(r, { none: 5, bushy: p.band === 'older' ? 2 : 1, uni: .4 });
  const eyes = pickW(r, { dots: 4, wide: 1.6, tired: night ? 4 : 1.6, lashes: sex === 'f' ? 5 : sex === 'n' ? 1.5 : .3 });
  const face = pickW(r, { plain: 3, blush: 2, freckles: 1.6 }), tattoo = pickW(r, { none: 7, sleeves: 1.2, back: .4, teardrop: .1 });
  const odd = r() < dial('odd_piece_of_clothing', .18) ? pick(r, ['hat', 'hat', 'shoes', 'glasses', 'top', 'bottom', 'scarf']) : null;
  const costume = r() < dial('costume_for_no_reason', .02) ? pick(r, P.costume_pieces || ['hat:party']).split(':') : null, xj = (P.extra_by_job || {})[p.jobId] || {}, xr = r();
  let extra = 'none', sum = 0; for (const k in xj) { sum += xj[k]; if (extra === 'none' && xr < sum) extra = k; }
  for (let go = 0; go < 80; go++) {
    if (!style || go % 12 === 11) { do style = r() < .68 && go < 30 ? pick(r, p.jobDef.wear) : pickW(r, Object.fromEntries(Object.entries(P.outfits).map(([k, o]) => [k, o.w == null ? 1 : o.w]))); while (!fits(style)); }
    const o = P.outfits[style], cs = C[o.colors];
    const l = { body, bits, skin, hair: pickW(r, P.hair_by_age[p.band]), hair_color: rgbOf('hair', hc), brows, eyes, face, beard, top: pick(r, o.top), bottom: pick(r, o.bottom), shoes: pick(r, o.shoes), hat: pick(r, o.hat), glasses: pick(r, o.glasses), scarf: r() < o.scarf ? 'scarf' : r() < (o.bowtie || 0) ? 'bowtie' : 'none', tattoo, extra: extra === 'none' && (style === 'hoodie' || style === 'sporty') && r() < .1 ? 'headphones' : extra };
    if (odd) {
      if (go < 40) l[odd] = pick(r, P.odd_pieces[odd]);
    }
    if (costume && go < 40) l[costume[0]] = costume[1];
    if (l.scarf === 'scarf' && ['tank', 'aloha', 'turtleneck', 'waders', 'robe', 'jersey'].includes(l.top)) l.scarf = 'none';
    if (coversOf(l.top).includes('bottom')) l.bottom = 'pants';
    if (sex === 'm' && /skirt/.test(l.bottom) && r() < .93) l.bottom = 'pants';
    if (l.top === 'dress' && !/skirt/.test(l.bottom)) l.bottom = pick(r, ['skirt', 'long_skirt']);
    // colors: loud only next to calm, unless the outfit is loud on purpose
    const fixed = (P.piece_colors || {}), paint = (k, d) => (fixed[k + ':' + l[k]] ? pick(r, fixed[k + ':' + l[k]]) : d());
    const loud = o.colors === 'clash', top = paint('top', () => pick(r, cs)), calm = [...NEUTRAL].filter(c => c !== top);
    const bot = l.top === 'suit' || l.top === 'dress' || coversOf(l.top).includes('bottom') ? top : loud ? pick(r, cs.filter(c => c !== top)) : o.colors === 'bright' && NEUTRAL.has(top) ? pick(r, cs) : pick(r, calm);
    const shoe = paint('shoes', () => pick(r, ['Black', 'Brown', 'White', 'Gray', 'Navy', 'Red', top]));
    Object.assign(l, { top_color: cloth(top), bottom_color: cloth(bot), shoes_color: cloth(shoe), hat_color: cloth(paint('hat', () => { const x = r(); return x < .3 ? top : x < .75 ? pick(r, [...NEUTRAL]) : pick(r, C.any); })), glasses_color: cloth(pick(r, ['Black', 'Black', 'Brown', 'Red', 'Navy', 'Purple'])), scarf_color: cloth(paint('scarf', () => pick(r, C.any))), extra_color: cloth(paint('extra', () => 'Black')), spark, name: p.name });
    const bad = clashes(l);
    l._ = { outfit: style, loud, black: DARK.has(top) && DARK.has(bot), dyed: DYED.has(hc) && l.hair !== 'bald' };
    if (!bad.length) return l;
    if (!fallback || bad.length < fallback[0]) fallback = [bad.length, l];
  }
  return fallback[1];
}

// ---------------------------------------------------------------- pieces and what they lean to
export function piecesOf(p) {
  const l = p.look, x = p.style || {}, out = ['hat', 'glasses', 'top', 'bottom', 'shoes', 'scarf', 'hair', 'extra'].map(k => k + ':' + (l[k] === 'eyepatch' ? 'none' : l[k] || 'none'));   // an eye patch counts for nothing, ever
  if (x.dyed) out.push('hair:dyed'); if (x.loud) out.push('color:clash'); if (x.black) out.push('color:black');
  out.push('age:' + p.band, 'home:' + p.home, 'job:' + p.jobId); for (const t of (PM.jobs[p.jobId] || { tags: [] }).tags) if (t !== p.jobId) out.push('job:' + t);
  if (p.parts && p.parts.pet) out.push('pet:yes'); if (p.pack) out.push('pack:' + p.pack);
  return out;
}
// the % chance of each personality for this person: a small even chance for everybody, the rest from their pieces
export function chances(pieces, ids = Object.keys(PM.packs), tilt) {
  const L = PM.parts.leans, B = PM.parts.balance || {}, w = {}; let sum = 0;
  for (const id of ids) w[id] = 0;
  for (const k of pieces) { const d = L[k]; if (d) for (const id in d) if (id in w) w[id] += d[id]; }
  for (const id of ids) { w[id] = (w[id] + .05) * (B[id] || 1) * (tilt ? tilt(id) : 1); sum += w[id]; }
  const s = dial('personality_ignores_look', .25); for (const id of ids) w[id] = s / ids.length + (1 - s) * w[id] / sum;
  return w;
}
const least = (ids, used) => { if (!used || !used.length || !ids.length) return ids; const n = {}; for (const u of used) n[u] = (n[u] || 0) + 1; const m = Math.min(...ids.map(i => n[i] || 0)); return ids.filter(i => (n[i] || 0) === m); };
function rollQuirks(r, pieces, used, clean) {
  const out = [], s = dial('personality_ignores_look', .25), want = Math.round(dial('quirks_per_person', 2));
  let ids = least(Object.keys(PM.quirks), used);
  if (ids.length < 8) ids = Object.keys(PM.quirks);
  if (clean) ids = ids.filter(quirkClean);
  while (out.length < want && ids.length) {
    const w = {}; let sum = 0;
    for (const id of ids) { let x = 1; const L = PM.quirks[id].leans || {}; for (const k of pieces) if (L[k]) x += L[k]; w[id] = x; sum += x; }
    for (const id of ids) w[id] = s / ids.length + (1 - s) * w[id] / sum;
    const q = pickW(r, w); out.push(q);
    const sees = [].concat(PM.quirks[q].sees || []); ids = ids.filter(i => i !== q && !(sees.length && PM.quirks[i].sees));
  }
  return out;
}
function rollTexting(r, pieces, pack) {
  const T = PM.parts.texting, terrible = r() < dial('terrible_texters', .12);
  if ((PM.parts.typed_by_hand || []).includes(pack)) return { style: 'fine', level: 0 };
  const w = {}; for (const k in T) { let x = T[k].base; for (const c of pieces) if (T[k].leans[c]) x += T[k].leans[c]; w[k] = x; }
  if (terrible) w.fine = 0;
  const style = pickW(r, w);
  return { style, level: terrible ? 3 : style === 'fine' ? 0 : +pickW(r, { 0: .22, 1: .42, 2: .36 }) };
}

// Wants and secrets (data/wants.json, data/hidden_stories.json) are handed out by tenantstory.js once somebody lives here, so no two neighbors share one

// ---------------------------------------------------------------- one person
const lower = a => new Set((a || []).map(x => String(x).toLowerCase()));
function rollName(r, p, no) {
  const F = PM.parts.names.first, s = p.sex, from = g => [].concat(F[g][s] || [], F[g].n || []);
  const letters = new Set([...no].map(x => x[0]));
  let last = null;
  for (let i = 0; i < 80; i++) {
    const x = r(), g = x < dial('nickname_as_first_name', .08) ? 'nick' : r() < .3 ? 'any' : r() < dial('name_from_another_age', .3) ? pick(r, ['young', 'middle', 'older']) : p.band;
    let c = s === 'n' ? (g === 'nick' ? from('nick') : from('any')) : g === 'any' && r() < .75 ? F.any[s] : from(g);
    if (!c || !c.length) c = from('any');
    const n = pick(r, c); if (no.has(n.toLowerCase())) continue;
    last = n; if (i > 12 || !letters.has(n[0].toLowerCase())) return n;     // a new first letter when we can help it
  }
  if (last) return last;
  const all = Object.values(F).flatMap(g => [...(g[s] || []), ...(g.n || [])]).filter(n => !no.has(n.toLowerCase()));
  return all.length ? pick(r, all) : 'Pat';
}
const newLast = (r, no) => { for (let i = 0; i < 60; i++) { const n = pick(r, PM.parts.names.last); if (!no.has(n.toLowerCase())) return n; } return pick(r, PM.parts.names.last); };
const bandOf = a => a < 35 ? 'young' : a < 60 ? 'middle' : 'older';

export function makeHousehold(seed, o = {}) {
  if (!ready()) return null;
  const P = PM.parts, r = dice('home|' + seed), used = o.used || {};
  const homes = P.households.filter(h => (o.beds == null || h.beds <= o.beds) && (!o.kind || h.kind === o.kind || h.home === o.kind));
  const H = (homes.length ? homes : [P.households[0]]), w = {}; H.forEach((h, i) => { w[i] = h.w; });
  const home = H[+pickW(r, w)];
  const saved = PM.named.flatMap(h => h.people);                       // the named people's names stay theirs, met or not
  const no = lower([...(used.names || []), ...OLD, ...P.names.taken, ...saved.map(x => x.name)]), noLast = lower([...(used.lasts || []), ...P.names.taken_last, ...saved.map(x => String(x.full || '').split(' ').pop())]);
  const packsUsed = (used.packs || []).slice(), quirksUsed = (used.quirks || []).slice(), jobsUsed = (used.jobs || []).slice(), people = [];
  const rep = o.rep || 0, tilt = id => { const k = PM.packs[id].likes; return k === 'fair' ? 1 + rep / 200 : k === 'strict' ? 1 - rep / 200 : 1; };
  const parent = home.home === 'parent', surname = newLast(r, noLast);
  for (let i = 0; i < home.people; i++) {
    const q = dice('person|' + seed + '|' + i), p = { home: home.home };
    // the look and the life
    if (i === 0) { p.band = pickW(q, P.age_weights); p.age = between(q, ...P.ages[p.band]); if (parent) p.age = between(q, 44, 84); }
    else if (parent) { const a = home.ages_apart; p.age = Math.max(21, people[0].age - between(q, a[0], Math.min(a[1], people[0].age - 21))); }
    else p.age = Math.min(85, Math.max(21, people[0].age + between(q, -home.ages_apart, home.ages_apart)));
    p.band = bandOf(p.age);
    p.sex = pickW(q, { m: 47, f: 47, n: 6 });
    const can = P.jobs.filter(j => p.age >= j.ages[0] && p.age <= j.ages[1] && !people.some(x => x.jobId === j.id)), fresh = least(can.map(j => j.id), jobsUsed);
    p.jobId = p.age >= 64 && q() < .45 && can.some(j => j.id === 'retired') ? 'retired' : pick(q, fresh); p.jobDef = PM.jobs[p.jobId]; jobsUsed.push(p.jobId);
    p.name = rollName(q, p, no); no.add(p.name.toLowerCase());
    p.last = i === 0 || q() < home.same_last ? surname : newLast(q, new Set([...noLast, surname.toLowerCase()]));
    const D = P.details, J = p.jobDef, names = D.others.filter(n => !no.has(n.toLowerCase())), boss = pick(q, names), co = pick(q, names.filter(n => n !== boss));
    q();                                                                       // (the old pet roll: kept so everybody's other rolls stay the same)
    p.parts = { me: p.name, job: pick(q, J.titles), work: pick(q, J.work), boss, coworker: co, work_thing: pick(q, J.thing), hobby: pick(q, D.hobby), order: pick(q, D.order), car: pick(q, D.car),
      rival: pick(q, D.rival.filter(n => n !== boss && n !== co && !no.has(n.toLowerCase()))), hometown: pick(q, D.hometown) };
    const pn = pick(q, D.pet.filter(n => !no.has(n.toLowerCase()) && !Object.values(p.parts).includes(n))), pa = pick(q, D.animal);
    if (people[0] && people[0].parts.pet) Object.assign(p.parts, { pet: people[0].parts.pet, animal: people[0].parts.animal });      // one pet to a home
    else if (i === 0) {                                                        // off its own dice, so nothing else about anybody changes. A saved person keeps the pet in their save
      const z = dice('pet kind|' + seed), x = z(), share = dial('cat_or_dog_homes', .4), kind = z() < dial('cats_among_them', .5) ? 'cat' : 'dog', any = f => { const a = D.animal.filter(f); return a.length ? pick(z, a) : pa; };
      if (x < share) Object.assign(p.parts, { pet: pn, animal: any(a => kindOf(a) === kind) }); else if (x < Math.max(share, dial('has_pet', .55))) Object.assign(p.parts, { pet: pn, animal: any(a => !kindOf(a)) });
    }
    p.look = rollLook(dice('look|' + seed + '|' + i), p); p.style = p.look._; delete p.look._;
    // the personality, the habits, the thumbs
    const g = dice('self|' + seed + '|' + i), bits = piecesOf(p), ch = chances(bits, least(Object.keys(PM.packs), packsUsed), tilt);
    p.pack = pickW(g, ch); packsUsed.push(p.pack);
    p.pieces = piecesOf(p);
    p.quirks = rollQuirks(g, p.pieces, quirksUsed); quirksUsed.push(...p.quirks);
    if (p.quirks.some(id => [].concat(PM.quirks[id].sees || []).includes('wears_shades_inside'))) p.look.glasses = 'shades';
    p.texting = rollTexting(g, p.pieces, p.pack);
    if (p.look.glasses === 'none' && dice('patch|' + seed + '|' + i)() < dial('eye_patch', .01)) { p.look.glasses = 'eyepatch'; p.look.glasses_color = rgbOf('cloth', 'Black'); }  // last, off its own dice, so it changes nothing else
    p.id = p.name.toLowerCase().replace(/[^a-z]/g, '') + '_' + hash(seed + '|' + i).toString(36).slice(-4);
    people.push(p);
  }
  const lines = { pitch: Math.floor(r() * 1e4), good: Math.floor(r() * 1e4), red_flag: Math.floor(r() * 1e4), quirk: Math.floor(r() * 1e4), bio: people.map(() => Math.floor(r() * 1e4)) };
  return finish({ v: 1, seed, kind: home.kind, home: home.home, beds: home.beds, lines, people });
}

// ---------------------------------------------------------------- the special ones
// A named person (data/named.json) is decided already; anything the file leaves out is rolled from their own id, so it's the same in every save.
export function namedHousehold(id) {
  const N = PM.named.find(h => h.id === id); if (!N || !ready()) return null;
  const seed = 'named|' + id, two = N.people.length > 1, homeOf = N.home || (two ? N.kind === 'friends' ? 'friends' : N.kind === 'family' ? 'siblings' : 'couple' : 'solo'), D = PM.parts.details;
  const people = N.people.map((x, i) => {
    const q = dice(seed + '|' + i), p = { name: x.name, last: String(x.full || x.name).split(' ').pop(), sex: x.sex || 'n', age: x.age ? Math.max(21, x.age) : between(q, 25, 70), home: homeOf };
    p.band = bandOf(p.age); p.jobId = PM.jobs[x.job] ? x.job : pick(q, PM.parts.jobs.filter(j => p.age >= j.ages[0] && p.age <= j.ages[1])).id; p.jobDef = PM.jobs[p.jobId];
    const J = p.jobDef, names = D.others.filter(n => n !== p.name), boss = pick(q, names), co = pick(q, names.filter(n => n !== boss)), pet = q() < dial('has_pet', .55) && !i;
    p.parts = { me: p.name, job: pick(q, J.titles), work: pick(q, J.work), boss, coworker: co, work_thing: pick(q, J.thing), hobby: pick(q, D.hobby), order: pick(q, D.order), car: pick(q, D.car), rival: pick(q, D.rival.filter(n => n !== boss && n !== co && n !== p.name)), hometown: pick(q, D.hometown) };
    const pn = pick(q, D.pet), pa = pick(q, D.animal); if (pet && x.pet !== false) Object.assign(p.parts, { pet: pn, animal: pa });
    Object.assign(p.parts, x.details || {}); if (x.job_title) p.parts.job = x.job_title.toLowerCase();
    p.look = rollLook(dice(seed + '|look|' + i), p); p.style = p.look._; delete p.look._; Object.assign(p.look, x.look || {}, { name: p.name }); if (coversOf(p.look.top).includes('bottom')) p.look.bottom = 'pants';
    p.pack = PM.packs[x.pack] ? x.pack : pickW(q, chances(piecesOf(p))); p.wantPack = x.pack; p.pieces = piecesOf(p);
    p.quirks = (x.quirks || []).filter(k => PM.quirks[k] && (!N.kids || quirkClean(k))); if (!p.quirks.length) p.quirks = rollQuirks(q, p.pieces, [], N.kids);
    const t = typeof x.texting === 'string' ? { style: x.texting } : x.texting || {}, T = PM.parts.texting, roll = rollTexting(q, p.pieces, p.pack);
    p.texting = T[t.style] ? { style: t.style, level: t.level != null ? t.level : t.style === 'fine' ? 0 : roll.style === 'fine' ? 1 : roll.level } : roll;
    if (x.no_phone) p.texting = { style: 'notes', level: 0 };                    // no phone: everything they'd text comes as a note under your door (texting.js)
    p.id = two ? id + '_' + p.name.toLowerCase().replace(/[^a-z]/g, '') : id;
    return p;
  });
  const r = dice(seed), roll = () => Math.floor(r() * 1e4);
  return finish({ v: 1, seed, named: id, kind: N.kind || (two ? 'couple' : 'solo'), home: homeOf, beds: N.beds || (homeOf === 'solo' || homeOf === 'couple' ? 1 : 2), lines: { pitch: roll(), good: roll(), red_flag: roll(), quirk: roll(), bio: people.map(roll) }, people });
}
// Phil and the Baileys are real people. This is the one place to ask, with a person's id or a household's:
// never picked up, never in the shower or on the toilet, nobody naked dropped at their house, nothing crude near them.
const REAL = new Set(['phil', 'baileys']);                                    // true even if the file forgets its "protected": true
const MINORS = { baileys: { dani: 17, madi: 10 } };                             // the only two people in the game who aren't grown, whatever a file says
const minorAge = (id, name) => (MINORS[id] || {})[String(name || '').trim().toLowerCase().split(/\s+/)[0]] || 0;
// Hannah, Alexis and Pablo: old friends, and real people too. Always dressed, a clean house, nothing crude, no shower or toilet. Unlike Phil and the Baileys they can be picked up.
const OLD = new Set(['hannah', 'alexis', 'pablo']);                            // true even if the file forgets its "friend": true
const legendOf = id => { const s = String(id || ''); return s.startsWith('lg_') ? Object.keys(PM.legends).concat([...REAL], [...OLD]).find(k => s === 'lg_' + k || s.startsWith('lg_' + k + '_')) : null; };
export const isMinor = id => { const k = legendOf(id); return !!k && Object.keys(MINORS[k] || {}).some(n => String(id) === 'lg_' + k + '_' + n); };
export const isProtected = id => { const k = legendOf(id); return !!k && (REAL.has(k) || !!(PM.legends[k] || {}).protected); };
const friendKey = k => OLD.has(k) || !!(PM.legends[k] || {}).friend;
export const isFriend = id => { const k = legendOf(id); return !!k && friendKey(k); };
// never drawn without clothes, never in the shower, bath, toilet or a towel, whatever Modesty says: Phil, the Baileys and the three friends. isProtected is only "can't be picked up"
export const alwaysDressed = id => isProtected(id) || isFriend(id);

// ---------------------------------------------------------------- clean houses: Phil, the Baileys, and every named household with "kids": true
// isCleanHouse(x): a household, a person, or either one's id. In a clean house, and for anybody visiting one: no cussing, nothing crude, nobody undressed, ever.
// cleanLine(text): is this fine to say there? A word list, on the careful side. For lines that come from anywhere else in the game
const kidsHome = id => { const s = String(id || '').replace(/^nm_/, ''); return PM.named.some(h => h.kids && (s === h.id || (h.people.length > 1 && s.startsWith(h.id + '_')))); };
export const isCleanHouse = x => { if (!x) return false; if (typeof x === 'string') return alwaysDressed(x) || kidsHome(x); return !!(x.kids || x.clean || x.protected || x.friend) || isCleanHouse(String(x.id || '')) || (x.people || []).some(p => p.kids || p.clean || p.protected || p.friend); };
const UNCLEAN = new RegExp("\\b(damn\\w*|dammit|god ?dam\\w*|hell|ass|asses|(jack|dumb|smart|bad|hard|wise|half|fat|lazy|kick)[- ]?ass(es|ed)?|arse|crap\\w*|\\w*shit\\w*|piss\\w*|bastards?|assholes?|bitch\\w*|dicks?|pricks?|cocks?|balls deep|sluts?|whores?|f+u+c+k*\\w*|wtf+|tf|stfu|lmf?ao|omfg|af|screw (you|him|her|it|them)|sucks|"
  + "naked|nude|nudes|nudity|butts?|buttcheeks?|boobs?|crotch|groin|farts?|farted|farting|poop\\w*|pee|peed|peeing|burp\\w*|puke\\w*|puking|barf\\w*|vomit\\w*|throw(ing)? up|threw up|diarrhea|drunk|hung ?over|hangover|tipsy|wasted|stoned|tequila|sexy?|sexual|horny|hook(ed|ing)? up with|one[- ]night|condoms?|undress\\w*|get(ting)? dressed|strip(ped|ping)? (down|off)|strippers?|shirtless|topless|half[- ]dressed|(no|without|lost my|forgot my) (pants|shirt|clothes|trousers)|underwear|undies|underpants|boxers|briefs|panties|bras?|thong|bikini|speedo|bathrobe|in (a|my|his|her) (towel|robe))\\b|\\bwhat the (f|eff)\\b|\\bthe f[.!?…]|\\bf[-*]+(ing|ed|er)\\b|\\bf\\*+|\\b[a-z]{1,2}\\*+[a-z]|[@#$%&!]{4,}", 'i');
export const cleanLine = s => !UNCLEAN.test(String(s == null ? '' : s));
const cleanAll = x => (x == null ? true : typeof x === 'string' ? cleanLine(x) : Array.isArray(x) ? x.every(cleanAll) : typeof x !== 'object' ? true : ['say', 'line', 'lines', 'label', 'then', 'replies', 'text', 'really', 'name', 'card', 'later'].every(k => cleanAll(x[k])));
const BATH = /^(shower|toilet|bath|tub|bathtub)/, quirkClean = id => { const q = PM.quirks[id] || {}; return cleanAll(q) && ![].concat(q.sees || []).includes('night_shower') && !/\b(shower|bath(tub)?|tub|towel|robe|pajamas|barely dressed)\b/i.test(q.name + ' ' + q.card); };
const onlyClean = (a, on) => { if (!on || !a) return a; const b = a.filter(cleanAll); return b.length ? b : a.length ? [CLEAN_ANY] : a; }, CLEAN_ANY = 'Hang on a second.';   // never blank: another line steps in
// everything one person can say, with only the lines fit for a clean house. Another line always steps in for one that's left out
export function cleanSpeech(s) {
  if (!s) return s; const o = Object.assign({}, s), gone = new Set();
  for (const k of ['chats', 'texts']) o[k] = (s[k] || []).filter(x => { const ok = cleanAll(x); if (!ok) gone.add(x.id); return ok; });
  for (const k of ['chats', 'texts']) o[k] = o[k].map(x => ((x.replies || []).some(r => r.next && gone.has(r.next.id)) ? Object.assign({}, x, { replies: x.replies.map(r => { if (!r.next || !gone.has(r.next.id)) return r; const c = Object.assign({}, r); delete c.next; return c; }) }) : x));
  o.mutters = (s.mutters || []).filter(m => !BATH.test(m.at || '') && cleanAll(m));
  o.pickup = (s.pickup || []).filter(e => !BATH.test(e.doing || '') && !BATH.test(e.dropped || '') && cleanAll(e));
  for (const k of ['pokes', 'openers', 'answers', 'shouts', 'movein', 'moveout', 'lease', 'late', 'early']) o[k] = (s[k] || []).filter(cleanAll);
  o.gripes = {}; for (const t in s.gripes || {}) { const all = s.gripes[t].flat().filter(cleanAll); o.gripes[t] = s.gripes[t].map(st => { const c = [].concat(st).filter(cleanAll); return c.length ? c : all.length ? all : ["It's still broken."]; }); }
  o.thanks = {}; for (const t in s.thanks || {}) { const c = s.thanks[t].filter(cleanAll); o.thanks[t] = c.length ? c : ['Thank you.']; }
  return o;
}

// Some legends only live here part of the year (parts.json legend_dates): Nick, from the day after New Year's to a week before Christmas.
// {left: days until they must be gone, since: the day this year's stay could start}, or null when they can't be in town
const yearDay = d => (Math.max(1, d) - 1) % 112, dateOf = k => SEASONS.indexOf(HOLIDAYS[k][0]) * 28 + HOLIDAYS[k][1] - 1;
export function legendTime(id, day) {
  const w = (PM.parts.legend_dates || {})[id]; if (!w) return { left: Infinity, since: 1 };
  const from = dateOf(w.after) + 1, to = dateOf(w.before) - w.days_before, len = (to - from + 112) % 112, at = (yearDay(day) - from + 112) % 112;
  return at < len ? { left: len - at, since: day - at } : null;
}
// The long stays don't take up a visitor's spot: the Baileys, Nick, Clem and ??? ("long": true in legends.json)
const LONG = new Set(['baileys', 'nick', 'clem', 'mystery']);
export const isLong = id => LONG.has(id) || friendKey(id) || !!(PM.legends[id] || {}).long;
// "when" words about legends: {"here": "phil"} lives in town now, {"met": "phil"} has ever moved in, {"gone": "phil"} lived here and left. A list needs all of them.
// legends is the save's S.legends. lived: {id: the day they last moved in}. Somebody who only applied is in `here` but not in `lived`
export const livesHere = (id, L) => !!L && [].concat(L.here || []).includes(id) && (L.lived || {})[id] != null && !((L.gone || {})[id] >= L.lived[id]);
// The same words take a named household's id ("ray_kowalski"). The game says who that is: PM.town = () => ({ hh: S.hh, gone: S.hhGone }), set once after loading
const saved = (k, id) => { const t = ((PM.town && PM.town()) || {})[k] || {}; return t['nm_' + id] != null ? t['nm_' + id] : t[id]; }, inHouse = id => saved('hh', id) != null, left = id => saved('gone', id) != null;   // a named household is "nm_<id>" in the save
export function legendWhen(w, L) {
  if (!w || (w.here == null && w.met == null && w.gone == null)) return true;
  const all = v => (v == null ? [] : [].concat(v)), leg = id => !!PM.legends[id], lived = id => (leg(id) ? ((L || {}).lived || {})[id] != null || ((L || {}).gone || {})[id] != null : inHouse(id) || left(id)), home = id => (leg(id) ? livesHere(id, L) : inHouse(id));
  return all(w.here).every(home) && all(w.met).every(lived) && all(w.gone).every(id => lived(id) && !home(id));
}
// Phil and the Baileys know each other. While they live here and he never has, he's the favorite for the next visitor spot
const FRIENDS = ['phil', 'baileys'];
export const friendsHere = L => FRIENDS.every(id => livesHere(id, L));
// what a neighbor can say about a legend: the usual lines, and the ones for while both friends are here
// h: their household. With it, somebody who moved in partway (h.joined: Ardis) has the lines about them mixed in
export function aboutLegend(id, who, L, h) {
  const l = PM.legends[id] || {}, F = s => familyIn(s, id), inn = (h && h.joined) || []; return [].concat(((l.neighbors || {})[who] || []).filter(allowed), (l.people || []).filter(p => p.joins && inn.includes(p.id)).flatMap(p => (p.neighbors || {})[who] || []), (FRIENDS.includes(id) && friendsHere(L)) || (PAIR.includes(id) && dial('alexis_pablo', 1) !== 0 && PAIR.every(k => livesHere(k, L))) ? (l.neighbors_together || {})[who] || [] : []).map(F);
}
const COMES_WITH = 'clem';                                                      // never applies: see comesWithHouse
// Is a legend due? legends (kept in the save): {last: day the last one turned up, here: [ids in town or applying], seen: {id: day they last applied}, gone: {id: day they left}}
export function legendDue(day, seed, o = {}) {
  const old = friendDue(day, o); if (old) return old;
  const L = o.legends || {}, here = [].concat(L.here || []), ids = Object.keys(PM.legends).filter(id => id !== COMES_WITH && !friendKey(id)), dated = PM.parts.legend_dates || {}, first = dial('legend_first_day', 8);
  if (day < first) return null;
  const lived = id => legendWhen({ met: id }, L), seen = id => (L.seen || {})[id], ends = dial('baileys_first_until_day', 28), fam = PM.legends.baileys;
  const fits = id => { const l = PM.legends[id]; return !here.includes(id) && !(o.split && l.beds > 1) && !(l.house === 'worst' && o.worst === false) && (l.beds || 1) <= (o.beds == null ? 9 : o.beds); };
  // The Baileys are the first legend: as soon as there's a house with enough beds, and again two weeks after being turned away. Until the first season ends, everybody else waits for them
  if (fam && !lived('baileys')) {
    if (fits('baileys') && !(seen('baileys') && day - seen('baileys') < dial('baileys_ask_again_days', 14))) return 'baileys';
    if (day <= ends || here.includes('baileys')) return null;
  } else if (!fam && day < first + hash('legend|' + (o.save || 0)) % 7) return null;
  const can = id => { const t = legendTime(id, day), gone = (L.gone || {})[id];
    if (!fits(id) || !t || (id === 'baileys' && !lived(id)) || (seen(id) && day - seen(id) < 28)) return false;
    return dated[id] ? !(gone >= t.since) && t.left >= 42 : !lived(id) || (gone != null && day - gone >= dial('legend_back_after_days', 112)); };
  const comesBack = id => ((PM.legends[id] || {}).returns || []).length > 0;                                      // a story never plays twice: without a "returns" list they don't come back
  const yearly = ids.filter(id => dated[id] && can(id) && (!lived(id) || comesBack(id))); if (yearly.length) return yearly[0];      // Nick comes every year, so he never waits for a spot
  const room = dial('legends_at_once', 1) + ((o.houses || 0) >= dial('houses_for_a_second_legend', 10) ? 1 : 0); if (here.filter(id => !isLong(id)).length >= room) return null;
  const S0 = L.seen || {}, mark = L.last && Object.keys(S0).some(id => friendKey(id) && S0[id] === L.last) ? Math.max(0, ...ids.map(id => S0[id] || 0)) : L.last || 0;   // a friend knocking doesn't hold up the next visitor
  const quiet = Math.max(mark, ...Object.entries(L.gone || {}).filter(([id]) => !isLong(id)).map(([, d]) => d)); if (quiet && day - quiet < dial('legend_days_between', 5)) return null;
  const free = ids.filter(id => !dated[id] && can(id)), fresh = free.filter(id => !lived(id)), all = ids.every(id => dated[id] || lived(id) || seen(id));
  const list = fresh.length ? fresh : all ? free.filter(comesBack) : []; if (!list.length) return null;           // nobody comes back until everybody else has had a turn
  const phil = list.includes('phil') && livesHere('baileys', L) && !lived('phil') ? dial('phil_favorite_with_baileys', 5) : 1;
  return phil > 1 ? pickW(dice('legend|' + seed), Object.fromEntries(list.map(id => [id, id === 'phil' ? phil : 1]))) : pick(dice('legend|' + seed), list);
}
// The three friends come one at a time, in an order that's different in every save: the first on day 5 to 9 (in an old save, 2 to 5 days after the update), the next about two weeks after that.
// Turned away, they ask again two weeks later, once everybody else has asked. They don't use up a visitor's spot. L.friends (kept in the save) is the first day one may knock
export function friendsStart(L, day, save) { if (L && L.friends == null) { const h = hash('friends|' + (save || 0)); L.friends = day <= 2 ? 5 + h % 5 : day + 2 + h % 4; } return L ? L.friends : 5; }
export const friendOrder = save => Object.keys(PM.legends).filter(friendKey).sort((a, b) => hash('friend|' + save + '|' + a) - hash('friend|' + save + '|' + b));
// o.long_room: false while the Baileys and the friends already fill their share of the houses (folk.js longRoom). No friend is due then, and everybody else comes as usual.
// It only ever holds back the friends: the Baileys come when it's their turn, even one over. This is the one place for that rule: turning a friend away after the pick
// would leave them due every day, and nobody else would ever get a turn
export function friendDue(day, o = {}) {
  if (o.long_room === false) return null;
  const L = o.legends || {}, from = friendsStart(L, day, o.save), seen = L.seen || {}, all = friendOrder(o.save || 0); if (!all.length || day < from) return null;
  const last = Math.max(0, ...all.map(id => seen[id] || 0)), gap = 13 + hash('gap|' + (o.save || 0) + '|' + last) % 3; if (last && day - last < gap) return null;
  const free = all.filter(id => ![].concat(L.here || []).includes(id) && (L.lived || {})[id] == null && (PM.legends[id].beds || 1) <= (o.beds == null ? 9 : o.beds));
  return free.find(id => seen[id] == null) || free.sort((a, b) => seen[a] - seen[b])[0] || null;
}
// Nowhere to put a friend who's due: after a few days with every house full they send one text, ever, asking if there's a place. Call every morning.
// o: {save, full: true when every house has somebody in it}. Gives a text ready for S.msgs.dyn, or null. Kept in the save: L.due {id: first day they were due}, L.asked {id: the day they texted}
// Whoever is due stays first in line until they've applied, so they're the legend that knocks on the next house that opens up
export function friendAsks(L, day, o = {}) {
  if (!L) return null; const id = friendDue(day, { legends: L, save: o.save, long_room: o.long_room }); if (!id) return null;
  const due = L.due || (L.due = {}), asked = L.asked || (L.asked = {}); if (due[id] == null) due[id] = day;
  const x = [].concat((PM.legends[id] || {}).asking || []).find(t => t && t.say); if (!x || !o.full || asked[id] != null || (L.seen || {})[id] != null || day - due[id] < dial('friend_asks_after_days', 3)) return null;
  asked[id] = day; const F = s => familyIn(s, id), people = PM.legends[id].people || [];
  return { id: 'lga_' + id + '_' + day, from: 'lg_' + id + (people.length > 1 ? '_' + people[0].name.toLowerCase().replace(/[^a-z]/g, '') : ''), at: 'midday', bubbles: [].concat(x.say).map(F), replies: (x.replies || []).map(r => ({ label: F(r.label), effects: {}, then: (r.then || []).map(F) })) };
}
// Clem is already living in a house you buy. Call when one is bought: his household, or null.
// bought: how many houses the player has bought so far, this one included. Once he's in legends.seen he never comes again
export function comesWithHouse(o = {}) {
  const l = PM.legends[COMES_WITH]; if (!l || !ready() || ((o.legends || {}).seen || {})[COMES_WITH] || (l.beds || 1) > (o.beds == null ? 9 : o.beds)) return null;
  return o.bought >= dial('clem_not_before_house', 3) + hash('clem|' + (o.save || 0)) % 3 ? legendHousehold(COMES_WITH) : null;
}
// The legend as a household. Their file says who they are; a look it doesn't give is rolled once from their id, the same in every save.
const FAMILY = { oldmoney: 'Vanderbucks' };                                    // {family}, written "The {family}"; a "family" in the file wins
const familyIn = (s, id) => String(s).replace(/(the )?\{family\}/gi, (m, the) => (the || 'the ') + String((PM.legends[id] || {}).family || FAMILY[id] || 'family').replace(/^the /i, '')).replace(/(the )?\{cat\}/gi, (m, the, i, all) => { const n = catName(); return !String(all).slice(0, i).trim() || /[.!?…*]["')\]]?\s*$/.test(String(all).slice(0, i)) ? n[0].toUpperCase() + n.slice(1) : n; });
// fillCat(line): the same for lines that don't come through here (the story scenes legends.js sends)
export const fillCat = s => (typeof s === 'string' && /\{cat\}/i.test(s) ? familyIn(s, 'hannah') : s);
// Hannah's cat is Nibbler, and she's a girl. One place for both: legends.json hannah.cat_name and cat_sex (the same two if the file doesn't say)
export const catName = () => String((PM.legends.hannah || {}).cat_name || '').trim() || 'Nibbler';
// a switch on a line or a scene ("flag": "alexis_pablo"): on unless parts.json dials turn it off with a 0
// Lines Alexis and Pablo have "when" the other one is here go with the same switch
const PAIR = ['alexis', 'pablo'];
export const allowed = x => !(x && typeof x === 'object' && ((x.flag && dial(x.flag, 1) === 0) || (dial('alexis_pablo', 1) === 0 && PAIR.some(k => ['here', 'met'].some(w => [].concat((x.when || {})[w] || []).includes(k))))));
// Somebody can join a legend partway (Ardis, "joins": "CL_STAY"): inn is the list of person ids who have, kept in the save.
const LEFT = { clem: 'CL_GO' }, RAISED = { clem: { CL_TEN: 10 } }, flagOn = (flags, f) => (!flags ? false : Array.isArray(flags) ? flags.includes(f) : flags instanceof Set ? flags.has(f) : flags[f] != null && flags[f] !== false);
export function withJoiners(h, flags) {                                       // call after a story reply. The household with them in it, or null when nobody new comes
  if (!h || !h.legend || flagOn(flags, LEFT[h.legend])) return null;
  const inn = h.joined || [], more = (PM.legends[h.legend].people || []).filter(x => x.joins && !inn.includes(x.id) && flagOn(flags, x.joins)).map(x => x.id);
  return more.length ? legendHousehold(h.legend, 0, h.leave_by, inn.concat(more)) : null;
}
// A fixed rent is dollars a week for the whole house, whatever it's worth and however many live there: {person id: dollars}, or null for everybody with a normal rent
export function fixedRent(h, flags) {
  if (!h || !h.rent_fixed) return null; let n = h.rent_fixed; const up = RAISED[h.legend] || {}; for (const f in up) if (flagOn(flags, f)) n = up[f];
  return Object.fromEntries(h.people.map((p, i) => [p.id, i ? 0 : n]));
}
export function legendHousehold(id, day, by, inn) {
  const L = PM.legends[id]; if (!L || !ready()) return null;
  const weeks = id === 'baileys' ? dial('baileys_stay_weeks', 16) : null;        // the one number for how long the Baileys stay (0: they never leave)
  const friend = friendKey(id), prot = isProtected('lg_' + id), safe = prot || friend, t = day ? legendTime(id, day) : null, leave = friend ? null : by || (t && t.left < Infinity ? day + t.left : null);
  const F = s => familyIn(s, id), list = L.people && L.people.length ? L.people : [{ name: L.name }], card = [].concat(L.card || []).map(F);
  const people = list.map((x, i) => {
    const q = dice('legend|' + id + '|' + i), kid = minorAge(id, x.name), age = kid || (x.age ? Math.max(21, x.age) : 0), p = { name: F(x.name), sex: x.sex || 'n', age: age || between(q, 35, 65), home: 'solo', jobId: 'retired', jobDef: PM.jobs.retired, parts: {} }; p.band = bandOf(p.age);
    const look = rollLook(dice('legend|look|' + id + '|' + i), p); delete look._; if (safe) Object.assign(look, { tattoo: 'none', beard: 'none', top: 'shirt', bottom: 'pants', shoes: 'sneakers', hat: 'none', glasses: 'none', scarf: 'none', extra: 'none' }); Object.assign(look, L.look || {}, x.look || {}, { name: p.name }); if (kid) Object.assign(look, { tattoo: 'none', beard: 'none' }); if (safe) look.dressed = true;   // dressed: never drawn without clothes
    if (x.joins && !(inn || []).includes(x.id)) return null;
    return { id: 'lg_' + id + (list.length > 1 ? '_' + p.name.toLowerCase().replace(/[^a-z]/g, '') : ''), legend: id, name: p.name, full: F(x.full || x.name), sex: p.sex, age: age || null, minor: !!kid, sprite: x.sprite || L.sprite || (friend ? id : undefined), voice: x.voice || L.voice || 'inst:rhodes', traits: x.traits || L.traits || [], job: x.job ? F(x.job) : '', look, sees: [], quirks: [], parts: { me: p.name }, bio: F(x.bio || L.bio || ''), own: x, made: true, protected: prot, friend: friend || undefined, clean: friend || undefined, pet: petOf('lg_' + id) || undefined };
  }).filter(Boolean);
  return { id: 'lg_' + id, made: true, legend: id, protected: prot, friend: friend || undefined, clean: friend || undefined, long: isLong(id), leave_by: leave, open_ended: id === COMES_WITH || friend || weeks === 0, joined: inn && inn.length ? inn.slice() : undefined, house: L.house, kind: people.length > 1 ? 'family' : 'solo', people, pitch: card, pitch_who: card.map((c, i) => people[(L.card_who || [])[i] || 0].id), good: F(L.good || ''), red_flag: F(L.red_flag || ''), quirk: F(L.quirk || ''), rent: L.rent_fixed ? 0 : L.rent == null ? 1 : L.rent, rent_fixed: L.rent_fixed, pays: L.pays == null ? 1 : L.pays, wear: L.wear == null ? 1 : L.wear, stay: (weeks ? [weeks, weeks] : L.stay || (isLong(id) ? [8, 16] : [2, 4])).slice(), beds: L.beds || 1, likes: L.likes || 'any' };
}
function legendSpeech(p) { // the household's lines are shared, each person's own ones come first
  const L = PM.legends[p.legend] || {}, own = p.own || {}, F = s => familyIn(s, p.legend).replace(/\{me\}/g, p.name),
    mine = x => !x.who || [].concat(x.who)[0] === (own.id || p.legend), all = k => [].concat(own[k] || [], L[k] || []).filter(x => mine(x) && allowed(x));   // "who": only that person says it
  const talk = (c, i, t) => Object.assign({}, c, { id: (c.id || p.legend + '_' + t + i) + '~' + p.id, when: c.when || {}, say: [].concat(c.say || c).map(F), replies: (c.replies || []).map(r => Object.assign({}, r, { label: F(r.label), then: (r.then || []).map(F) })) });
  return { id: p.id, chats: all('chats').map((c, i) => talk(c, i, 'c')), texts: all('texts').map((c, i) => talk(c, i, 't')), mutters: all('mutters').filter(m => !alwaysDressed(p.id) || !(p.legend === 'baileys' ? ['shower', 'toilet', 'bed'] : ['shower', 'toilet']).includes(m.at)).map(m => (typeof m === 'string' ? { at: 'any', when: {}, line: F(m) } : { at: m.at || 'any', when: m.when || {}, line: F(m.line) })), pokes: all('pokes').map(x => F(x.line || x)).filter(x => x !== '[object Object]'),
    grab: all('grab').map(x => F(x.line || x)),                                                // what happens when you try to lift somebody who can't be
    pickup: isProtected(p.id) ? [] : all('pickup').map(e => Object.assign({}, e, { lines: [].concat(e.lines || e).map(F) })), gripes: L.gripes || {}, thanks: L.thanks || {}, openers: all('openers').map(F), answers: all('answers').map(F), shouts: all('shouts').map(F), movein: L.movein || [], moveout: L.moveout || [], lease: L.lease || [], late: L.late || [], early: L.early || [] };
}
// Chats about a legend that somebody else tells ("who": a neighbor, a shopkeeper, or a side character like dremo), for as long as that legend lives here.
// chatsFrom('dot', S.legends) are Dot's, to mix with his own. callsFrom(S.legends, id => is somebody in town) are from people with no house: phone calls, each with its `who`
const toldChats = L => Object.keys(PM.legends).filter(id => livesHere(id, L)).flatMap(id => { const l = PM.legends[id], F = s => familyIn(s, id), own = new Set([id, ...(l.people || []).map(p => p.id)]);
  return (l.chats || []).filter(allowed).filter(c => c.who && !own.has([].concat(c.who)[0])).map(c => Object.assign({}, c, { who: [].concat(c.who)[0], about: id, when: c.when || {}, say: [].concat(c.say).map(F), replies: (c.replies || []).map(r => Object.assign({}, r, { label: F(r.label), then: (r.then || []).map(F) })) })); });
export const chatsFrom = (who, L) => toldChats(L).filter(c => c.who === who);
export const callsFrom = (L, inTown) => toldChats(L).filter(c => !inTown(c.who));
// Who knocks next. met: ids of the named people who have ever applied and moved in or been turned away for good; used: from usedBy()
export function nextApplicant(seed, o = {}) {
  if (!ready()) return null;
  const lg = o.day ? legendDue(o.day, seed, o) : null; if (lg) return legendHousehold(lg, o.day);
  const r = dice('knock|' + seed), met = new Set(o.met || []), names = lower((o.used || {}).names);
  const x = r(), nm = dial('named_people', .333); if (x >= nm && x < nm + dial('hand_written_people', .333) && o.hand) return o.hand;      // o.hand: the hand-written household whose turn it is, if any is free
  if (x < nm) {
    const free = PM.named.filter(h => !met.has(h.id) && !h.people.some(p => names.has(p.name.toLowerCase())) && (o.beds == null || (h.beds || (h.people.length > 1 && h.kind && h.kind !== 'couple' ? 2 : 1)) <= o.beds));
    // the ones whose personality isn't already in town come first
    const packs = new Set((o.used || {}).packs || []), apart = free.filter(h => !h.people.some(p => packs.has(p.pack)));
    if (free.length) return namedHousehold(pick(r, apart.length ? apart : free).id);
  }
  return makeHousehold(seed, o);
}

// ---------------------------------------------------------------- from the rolls to the household the game knows
const at = (a, i) => (a && a.length ? a[i % a.length] : null);
const mean = (ps, k, d) => Math.round(ps.reduce((a, p) => a + ((PM.packs[p.pack] || {})[k] != null ? PM.packs[p.pack][k] : d), 0) / ps.length * 100) / 100;
function finish(k) {
  const N = k.named ? PM.named.find(h => h.id === k.named) : null, clean = !!(N && N.kids), show = Math.round(dial('quirks_shown_on_card', 1)), n = k.lines;
  const hid = N ? 'nm_' + N.id : 'gen_' + (hash('id|' + k.seed)).toString(36), who = k.people[0].parts, E = N ? ownerOf(N.id) : null, pet = N ? fromList(N.id) : petFrom(hid, who.pet, who.animal);
  const people = k.people.map((p, i) => {
    const pk = PM.packs[p.pack] || Object.values(PM.packs)[0], J = PM.jobs[p.jobId] || { tags: [] }, mate = k.people.find((x, j) => j !== i);
    const traits = (pk.traits || []).slice(0, 2); if (J.tags.includes('night') && !traits.some(t => /night|owl/i.test(t))) traits[1] = 'Night Owl';
    const q = { id: p.id, name: p.name, last: p.last, full: p.name + ' ' + p.last, sex: p.sex, age: p.age, band: p.band, home: k.home, voice: 'inst:' + (pk.music || 'rhodes'), traits, jobId: p.jobId, job: p.parts.job[0].toUpperCase() + p.parts.job.slice(1),
      pack: p.pack, packName: pk.name, texting: p.texting, look: clean ? Object.assign({}, p.look, { dressed: true }) : p.look, clean: clean || undefined, style: p.style, parts: Object.assign({}, p.parts, mate ? { mate: mate.name } : {}), made: true };
    if (pet) q.pet = pet;
    if (E && !E.denied) Object.assign(q.parts, { pet: E.name, animal: E.words }); else if (N && kindOf(q.parts.animal)) { delete q.parts.pet; delete q.parts.animal; }   // a named person talks about a cat or dog only if they're written with one
    q.quirks = p.quirks.filter(id => PM.quirks[id]).map((id, j) => ({ id, name: PM.quirks[id].name, card: fillIn(PM.quirks[id].card || '', q), sees: [].concat(PM.quirks[id].sees || []), known: j < show || (p.known || []).includes(id) }));
    q.sees = q.quirks.flatMap(x => x.sees); q.pieces = piecesOf(q);
    const x = N && N.people[i];
    if (x) { q.named = N.id; q.own = x.own || null; for (const f of ['full', 'traits', 'voice', 'job_title']) if (x[f]) q[f === 'job_title' ? 'job' : f] = x[f]; }
    const bios = onlyClean(pk.bios, clean); let bio = at(bios, n.bio[i]); if (gone(bio)) bio = at(bios.filter(b => !gone(b)), n.bio[i]);   // a bio that's over (until_sold) gives way; the rest stay the same
    q.bio = (x && x.bio) || fillIn(bio || '', q);
    return q;
  });
  const a = people[0], b = people[1], pk = PM.packs[a.pack] || Object.values(PM.packs)[0], line = (key, m) => fillIn(at(onlyClean(pk[key], clean), m) || '', a);
  const pitch = [].concat(at(onlyClean(pk.pitch, clean), n.pitch) || []).map(s => fillIn(s, a)), says = pitch.map(() => a.id);
  if (b) { const ans = short(onlyClean((PM.packs[b.pack] || {}).answers || [], clean).map(s => fillIn(s, b)), 60); if (ans.length) { pitch.push(at(ans, n.pitch)); says.push(b.id); } }
  const known = a.quirks.filter(x => x.known);
  const own = {}; if (N) for (const f of ['pitch', 'good', 'red_flag', 'quirk', 'rent', 'pays', 'wear', 'stay', 'beds', 'likes']) if (N[f] != null) own[f] = N[f];
  if (own.pitch) own.pitch_who = own.pitch.map(() => a.id);
  if (clean) { own.kids = true; own.clean = true; }                                   // only ever from named.json, never rolled
  return Object.assign({ id: hid, made: true, named: N ? N.id : undefined, seed: k.seed, kind: k.kind, home: k.home, people, pitch, pitch_who: says, good: line('good', n.good), red_flag: line('red_flag', n.red_flag), quirk: known.length ? known[0].card : line('quirk', n.quirk),
    rent: mean(people, 'rent', 1), pays: mean(people, 'pays', .95), wear: mean(people, 'wear', 1), stay: (pk.stay || [6, 12]).slice(), beds: k.beds, likes: pk.likes || 'any', rolls: k }, own);
}

// ---------------------------------------------------------------- the save: what was rolled, never the lines (about 700 bytes a person)
const LOOK = ['body', 'bits', 'hair', 'brows', 'eyes', 'face', 'beard', 'top', 'bottom', 'shoes', 'hat', 'glasses', 'scarf', 'tattoo', 'extra'], COL = ['skin', 'hair_color', 'top_color', 'bottom_color', 'shoes_color', 'hat_color', 'glasses_color', 'scarf_color', 'spark', 'extra_color'];
const hex = c => c.map(v => v.toString(16).padStart(2, '0')).join(''), unhex = s => [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16));
export function keep(h) {
  if (h.legend) return { v: 1, lg: h.legend, by: h.leave_by || undefined, inn: h.joined };
  const k = h.rolls;
  return { v: 1, seed: k.seed, kind: k.kind, home: k.home, beds: k.beds, nm: k.named, lines: k.lines, people: k.people.map((p, i) => ({ id: p.id, n: p.name, l: p.last, s: p.sex, a: p.age, j: p.jobId, p: p.pack, q: p.quirks, k: h.people[i].quirks.filter(x => x.known).map(x => x.id), t: [p.texting.style, p.texting.level],
    d: p.parts, look: LOOK.map(x => p.look[x]).join(' '), col: COL.map(x => hex(p.look[x])).join(' '), y: (p.style.loud ? 'l' : '') + (p.style.black ? 'b' : '') + (p.style.dyed ? 'd' : '') })) };
}
export function rebuild(k) {
  if (!ready() || !k) return null; if (k.lg) return legendHousehold(k.lg, 0, k.by, k.inn); if (!k.people) return null;
  const people = k.people.map(p => { const a = p.look.split(' '), c = p.col.split(' '), look = { name: p.n }; LOOK.forEach((x, i) => { look[x] = a[i]; }); COL.forEach((x, i) => { look[x] = unhex(c[i]); });
    return { id: p.id, name: p.n, last: p.l, sex: p.s, age: p.a, band: bandOf(p.a), home: k.home, jobId: p.j, pack: p.p, quirks: p.q, known: p.k, texting: { style: p.t[0], level: p.t[1] }, parts: p.d, look, style: { loud: p.y.includes('l'), black: p.y.includes('b'), dyed: p.y.includes('d') } }; });
  return finish({ v: 1, seed: k.seed, named: k.nm, kind: k.kind, home: k.home, beds: k.beds, lines: k.lines, people });
}
// everything the maker has to steer around: pass every household living in or applying to the town
export function usedBy(households, names = []) {
  const u = { names: names.slice(), lasts: [], packs: [], quirks: [], jobs: [] };
  for (const h of households || []) for (const p of (h && h.people) || []) { u.names.push(p.name); u.lasts.push(p.last || String(p.full || '').split(' ').pop()); if (p.pack) u.packs.push(p.pack); if (p.jobId) u.jobs.push(p.jobId); for (const q of p.quirks || []) u.quirks.push(q.id || q); }
  return u;
}

// ---------------------------------------------------------------- filling in their details
const vowel = w => /^[aeiou]/i.test(w) && !/^(uni|use|one|eu)/i.test(w) || /^(hour|honest|8|11|18)/i.test(w);
export function fillIn(s, p) {
  if (typeof s !== 'string' || s.indexOf('{') < 0) return s;
  const L = s.replace(/\{\w+\}/g, '').replace(/[^A-Za-z]/g, ''), caps = L.length > 3 && L.replace(/[^A-Z]/g, '').length / L.length > .8, low = L.length > 6 && !/[A-Z]/.test(L);
  const J = PM.jobs[p.jobId];
  return s.replace(/\b(an?|as) \{(job|animal|hometown)\}/gi, (m, art, k) => {                 // "a accountant" becomes "an accountant"; "works as {job}" gets its "a"
    const v = p.parts[k]; if (v == null) return m; const a = vowel(v) ? 'an' : 'a', A = caps ? a.toUpperCase() : /^A/.test(art) ? a[0].toUpperCase() + a.slice(1) : a;
    return (/as/i.test(art) ? art + ' ' + (caps ? a.toUpperCase() : a) : A) + ' ' + (caps ? v.toUpperCase() : v);
  }).replace(/\{(\w+)\}/g, (m, k, i, all) => {
    let v = k === 'work_mess' && J && J.mess ? J.mess[hash(p.id + s) % J.mess.length] : p.parts[k]; if (v == null) return m;
    if (caps) return v.toUpperCase();
    const before = all.slice(0, i), start = !/[\w}]/.test(before) || /[.!?…]["')\]]?\s*["'(*]?$/.test(before);
    return start && !low ? v[0].toUpperCase() + v.slice(1) : v;
  });
}
const short = (a, n) => { const b = a.filter(s => s && s.replace(/\{\w+\}/g, 'Wednesday').length <= n && !/\{(pet|animal|mate)\}/.test(s)); return b; };
const DETAIL = /\{(pet|animal|mate)\}/;
// `when` parts that never change for a person are settled here, the rest is left for the speech engine
function suits(w, p) {
  if (!w) return true;
  if (w.has) for (const h of [].concat(w.has)) if (h === 'no_partner' ? p.home === 'couple' : !p.parts[h]) return false;   // no_partner: anybody but a couple. A friend, a brother or a parent in the house is fine
  if (w.age && (p.age < w.age[0] || p.age > w.age[1])) return false;
  return true;
}
const rest = w => { if (!w || (!w.has && !w.age)) return w || {}; const o = Object.assign({}, w); delete o.has; delete o.age; return o; };

// ---------------------------------------------------------------- their speech file
// heard: a plain object kept in the save ({line key: who said it}). A second detective skips what the first one already used, while enough is left.
const PHONE = /\b(text(s|ed|ing)?|phones?|cell|call(s|ed|ing)? (me|you|him|her|them|back)|voicemail|thumbs.up|emojis?|typing|typed|autocorrect|charger|selfies?|apps?)\b|\u{1F44D}/iu;
const KEYS = {}; // person id -> filled line -> [key, quirk]
// o.clean: only lines fit for a clean house (for somebody visiting one)
export function speechFor(p, o = {}) { const s = speech0(p, o), c = o.clean || isCleanHouse(p) ? cleanSpeech(s) : s; return p.legend === 'alexis' ? honestSpeech(c) : c; }
function speech0(p, o) {
  if (p.legend) return legendSpeech(p);
  const pk = PM.packs[p.pack]; if (!pk) return null;
  const heard = o.heard || {}, order = {}; Object.keys(heard).forEach((k, i) => { order[k] = i; });
  const K = KEYS[p.id] = {}, qs = (p.quirks || []).map(q => PM.quirks[q.id || q]).filter(Boolean);
  const F = s => fillIn(s, p), own = i => i + '~' + p.id;
  const fresh = (list, key) => {                                             // [item, key] pairs in; what somebody else said is left out unless we would run dry
    const mine = [], theirs = [];
    list.forEach((x, i) => { const k = key(x, i); (heard[k] && heard[k] !== p.id ? theirs : mine).push([x, k]); });
    const need = Math.ceil(list.length * .4); if (mine.length < need) mine.push(...theirs.sort((a, b) => order[a[1]] - order[b[1]]).slice(0, need - mine.length));
    return mine;
  };
  const lines = (list, tag, q) => fresh((list || []).filter(s => typeof s === 'string' && !DETAIL.test(fillIn(s, p))), x => (q ? 'q.' + q.id : pk.id) + '.' + hash(tag + x).toString(36)).map(([s, k]) => { const f = F(s); K[f] = [k, q && q.id]; return f; });
  const flag = f => (String(f).startsWith(pk.id + '_') ? own(f) : f), flags = f => (Array.isArray(f) ? f.map(flag) : flag(f));
  const cond = w => { const c = Object.assign({}, rest(w)); if (c.flag) c.flag = flags(c.flag); if (c.not_flag) c.not_flag = flags(c.not_flag); return c; };
  const talk = (c, id, key, q) => {
    K[id] = [key, q && q.id];
    return Object.assign({}, c, { id, when: cond(c.when), say: c.say.map(F), quirk: q ? q.id : undefined, replies: (c.replies || []).map(r => {
      const x = Object.assign({}, r, { label: F(r.label), then: (r.then || []).map(F) });
      if (r.flags) x.flags = r.flags.map(flag);
      if (r.effects && r.effects.flags) x.effects = Object.assign({}, r.effects, { flags: r.effects.flags.map(flag) });
      if (r.next) x.next = Object.assign({}, r.next, { id: own(r.next.id) });
      return x; }) });
  };
  const chats = fresh((pk.chats || []).filter(c => suits(c.when, p)), c => c.id).map(([c, k]) => talk(c, own(c.id), k));
  const texts = fresh((pk.texts || []).filter(t => suits(t.when, p) && !t.follow), t => t.id).map(([t, k]) => talk(t, own(t.id), k)).concat((pk.texts || []).filter(t => t.follow).map(t => talk(t, own(t.id), t.id)));
  const mut = (list, tag, q) => fresh((list || []).map(m => (typeof m === 'string' ? { at: 'any', line: m } : m)).filter(m => suits(m.when, p) && !DETAIL.test(F(m.line))), m => (q ? 'q.' + q.id : pk.id) + '.' + hash(tag + m.line).toString(36)).map(([m, k]) => { const f = F(m.line); K[f] = [k, q && q.id]; return { at: m.at || 'any', when: cond(m.when), line: f }; });
  const pet = petOf(p), petTexts = pet && !pet.denied ? [].concat((PM.pets[pet.kind] || {}).text || [], (PM.pets.any || {}).text || []) : [];                       // whoever has a cat or dog texts about it too (data/speech/pets.json "text")
  texts.push(...fresh(petTexts.filter(t => t && t.id && t.say && suits(t.when, p)), t => t.id).map(([t, k]) => talk(t, own(t.id), k)));
  let mutters = mut(pk.mutters, 'm'), pokes = lines(pk.pokes, 'p');
  if (p.own) {                                                                // a named person's own lines go first, marked own: true
    const X = p.own, mine = (a, t) => (a || []).map((c, i) => Object.assign(talk(c, own(c.id || p.named + '_' + t + i), c.id || p.named + '.' + t + i), { own: true }));
    chats.unshift(...mine(X.chats, 'c')); texts.unshift(...mine(X.texts, 't'));
    mutters = (X.mutters || []).map(m => (typeof m === 'string' ? { at: 'any', line: m } : m)).map(m => ({ at: m.at || 'any', when: cond(m.when), line: F(m.line), own: true })).concat(mutters);
    pokes = (X.pokes || []).map(F).concat(pokes);
  }
  for (const q of qs) {
    [].concat(q.chat || []).filter(c => suits(c.when, p)).forEach((c, i) => chats.push(talk(c, own('q_' + q.id + '_c' + i), 'q.' + q.id + '.c' + i, q)));
    (q.texts || []).forEach((t, i) => { const e = typeof t === 'string' ? { say: [t] } : Array.isArray(t) ? { say: t } : t; if (suits(e.when, p) && !e.say.some(s => DETAIL.test(F(s)))) texts.push(talk(e, own('q_' + q.id + '_t' + i), 'q.' + q.id + '.t' + i, q)); });
    mutters = mutters.concat(mut(q.mutters, 'm', q)); pokes = pokes.concat(lines(q.pokes, 'p', q));
  }
  if (p.texting && p.texting.style === 'notes') {                              // no phone: the pack's and habits' lines about phones and texts are left out, their own stay
    const mineToo = new Set(((p.own || {}).pokes || []).map(F)), ok = c => c.own || mineToo.has(c) || !PHONE.test([].concat(c.say || c.line || c, (c.replies || []).flatMap(r => [r.label].concat(r.then || []))).join(' '));
    for (const a of [chats, texts, mutters, pokes]) a.splice(0, a.length, ...a.filter(ok));
  }
  const grabs = (list, mine) => (list || []).filter(e => suits(e.when, p)).map(e => Object.assign({}, e, { when: cond(e.when), lines: [].concat(e.lines).map(F) }, mine ? { own: true } : {})).filter(e => !e.lines.some(l => DETAIL.test(l)));
  const each = (list, tag) => (list || []).map((x, i) => [].concat(x).map(F).filter(s => !DETAIL.test(s))).filter(x => x.length);
  const gripes = {}; for (const t in pk.gripes || {}) gripes[t] = pk.gripes[t].map((st, i) => lines(st, 'g.' + t + i + '.'));
  const thanks = {}; for (const t in pk.thanks || {}) thanks[t] = lines(pk.thanks[t], 'k.' + t);
  return { id: p.id, chats, texts, mutters, pokes, gripes, thanks,
    pickup: grabs((p.own || {}).pickup, true).concat(grabs(pk.pickup)),
    openers: short(lines(pk.openers, 'o'), 80), answers: short(lines(pk.answers, 'a'), 80), shouts: short(lines(pk.shouts, 's'), 80),
    movein: each(pk.movein), moveout: each(pk.moveout), lease: each(pk.lease), late: each(pk.late), early: each(pk.early) };
}
// Which pick-up lines to choose from: a person's own ones (own: true) nine times in ten when one fits what they were doing, otherwise all of them.
// cands: every line that fits. lately(e): was it said in the last few days? Outside, only lines written for the lawn count
export function pickupPool(cands, dropped, lately = () => false, r = Math.random) {
  const mine = cands.filter(e => e.own && (dropped !== 'outside' || e.dropped === 'outside') && !lately(e));
  return mine.length && r() < dial('own_pickup_lines', .9) ? mine : cands;
}
const HELD_ANY = 'Hey!';
// What somebody says the moment they're picked up: [{line, key, rank}], their own lines first (rank 2), then their personality's (1), then everybody's (0).
// The line to say is the one of the highest rank not heard yet, or else the one heard longest ago. Shared lines have one key for the whole town, so two people don't say the same thing in a row.
// p: the made person, or the id of somebody hand-written. o.own: their list when it isn't on the person (people.json, reactions.json), o.any: the general list, o.ok(line): one more filter (Modesty).
// The clean-house and family rules are applied here. Never empty, except for Phil and the Baileys: they can't be picked up at all
export function heldPool(p, o = {}) {
  if (!p || isProtected(typeof p === 'string' ? p : p.id)) return [];
  const id = typeof p === 'string' ? p : p.id, P0 = typeof p === 'string' ? { id, parts: {} } : p, L = P0.legend ? PM.legends[P0.legend] || {} : {}, clean = isCleanHouse(p), seen = new Set(), out = [];
  const add = (list, rank) => { for (const x of list || []) { const e = typeof x === 'string' ? { line: x } : x; if (!e || !e.line || (e.when && !suits(e.when, P0))) continue;
    const s = P0.legend ? familyIn(e.line, P0.legend).replace(/\{me\}/g, P0.name) : P0.made ? fillIn(e.line, P0) : e.line;
    if (seen.has(s) || DETAIL.test(s) || (clean && !cleanLine(s)) || (o.ok && !o.ok(s))) continue; seen.add(s); out.push({ line: s, key: 'held|' + (rank === 2 ? id + '|' : '') + e.line, rank }); } };
  add([].concat((P0.own || {}).held || [], L.held || [], o.own || []), 2); if (!isFriend(id) || !out.length) { add((PM.packs[P0.pack] || {}).held, 1); add(o.any, 0); }   // the three friends only ever say their own
  if (P0.legend === 'alexis' || legendOf(id) === 'alexis') for (const x of out) x.line = honest(x.line);
  return out.length ? out : [{ line: legendOf(id) === 'alexis' ? honest(HELD_ANY) : HELD_ANY, key: 'held|' + HELD_ANY, rank: 0 }];
}
// call when a line or a chat (by its id) has been shown: it goes in the save's `heard`, and says which habit it gave away, if any
export function said(p, lineOrId, heard) {
  const k = KEYS[p.id] && KEYS[p.id][lineOrId]; if (!k) return null;
  if (heard) { delete heard[k[0]]; heard[k[0]] = p.id; const all = Object.keys(heard); if (all.length > 1500) for (const x of all.slice(0, 300)) delete heard[x]; }
  const q = k[1] && (p.quirks || []).find(x => x.id === k[1]);
  if (q && !q.known) { q.known = true; return q; }
  return null;
}

// ---------------------------------------------------------------- talk between two of them
const linesFor = (p, k, n, clean) => short(((PM.packs[p.pack] || {})[k] || []).map(s => fillIn(s, p)).filter(s => !clean || cleanLine(s)), n);
export function streetTalk(a, b, seed) {
  if (!a || !b || !a.made || !b.made || a.protected || b.protected || a.friend || b.friend) return null;
  const r = dice('street|' + a.id + '|' + b.id + '|' + seed), C = isCleanHouse(a) || isCleanHouse(b), open = linesFor(a, 'openers', 80, C), ans = linesFor(b, 'answers', 80, C), back = linesFor(a, 'answers', 80, C);
  if (!open.length || !ans.length) return null;
  const lines = [[a.id, pick(r, open)], [b.id, pick(r, ans)]];
  if (back.length && r() < .35) lines.push([a.id, pick(r, back)]);
  return { id: 'gs_' + hash(a.id + b.id + seed).toString(36), who: [a.id, b.id], where: 'street', when: {}, lines };
}
export function wallTalk(a, b, seed) {
  if (!a || !b || !a.made || !b.made || a.protected || b.protected || a.friend || b.friend) return null;
  const r = dice('wall|' + a.id + '|' + b.id + '|' + seed), C = isCleanHouse(a) || isCleanHouse(b), x = linesFor(a, 'shouts', 80, C), y = linesFor(b, r() < .6 ? 'shouts' : 'answers', 80, C);
  if (!x.length || !y.length) return null;
  return { id: 'gw_' + hash(a.id + b.id + seed).toString(36), who: [a.id, b.id], where: 'wall', when: {}, lines: [[a.id, pick(r, x)], [b.id, pick(r, y)]] };
}
// what next door says about them (from their habits); null when nobody has noticed anything yet
export function gossip(p, seed) {
  if (p.protected || p.friend) return null;
  const c = (p.quirks || []).flatMap(q => ((PM.quirks[q.id] || {}).neighbor || []).filter(s => !gone(s)).map(s => ({ quirk: q.id, line: fillIn(s, p) }))).filter(x => !DETAIL.test(x.line) && (!isCleanHouse(p) || cleanLine(x.line)));
  return c.length ? pick(dice('gossip|' + p.id + '|' + seed), c) : null;
}
// their own words for moving in, moving out, the lease, late and early rent: one set of bubbles, or null
export function news(p, kind, seed) {
  const c = ((PM.packs[p.pack] || {})[kind] || []).filter(x => !gone(x)).map(x => [].concat(x).map(s => fillIn(s, p))).filter(x => !x.some(s => DETAIL.test(s)) && (!isCleanHouse(p) || cleanAll(x)));
  return c.length ? pick(dice(kind + '|' + p.id + '|' + seed), c) : null;
}

// ---------------------------------------------------------------- Alexis: every separate thing he says starts one of two ways
const HONEST = /^[\s"'“‘(.…▶-]*(\*[^*]*\*[\s"'“‘(.…-]*)*(if i['’]m being honest|truthfully)\b/i, ACTION = /^\s*(\*[^*]*\*\s*)+$/;
const SMALL = new Set(('the a an it its that this these those you your youre my we they he she there what who how is are was do did does can could would will please thank thanks hey hi hello oh okay ok yes yeah no not nope good great sure put stop where when why so and but still somebody something everything nothing one just all in on at by if maybe well sorry').split(' '));
export const soundsHonest = s => ACTION.test(s) || HONEST.test(s);
// honest(line) is the safety net for lines from anywhere else in the game that he happens to say (rent, repairs, everybody's lines). His own already start right and come back as they are
export function honest(s) {
  if (typeof s !== 'string' || !s.trim() || soundsHonest(s)) return s;
  const m = s.match(/^(\s*(?:\*[^*]*\*\s*)*)([^]*)$/), t = m[2], w = (t.match(/^[A-Za-z'’]+/) || [''])[0], low = SMALL.has(w.toLowerCase().replace(/['’].*$/, '')) && w !== 'I' && !/^I['’]/.test(w);
  return m[1] + (hash(s) % 2 ? 'Truthfully, ' : "If I'm being honest, ") + (low ? t[0].toLowerCase() + t.slice(1) : t);
}
// the same for anybody: inVoice(id or person, line). Only Alexis changes anything
export const inVoice = (p, s) => (legendOf(typeof p === 'string' ? p : p && p.id) === 'alexis' ? honest(s) : s);
function honestSpeech(s) {
  if (!s) return s; const H = a => [].concat(a || []).map(honest), talk = c => Object.assign({}, c, { say: H(c.say), replies: (c.replies || []).map(r => Object.assign({}, r, { then: H(r.then) })) }), o = Object.assign({}, s);
  for (const k of ['chats', 'texts']) o[k] = (s[k] || []).map(talk);
  o.mutters = (s.mutters || []).map(m => Object.assign({}, m, { line: honest(m.line) })); o.pickup = (s.pickup || []).map(e => Object.assign({}, e, { lines: H(e.lines) }));
  for (const k of ['pokes', 'openers', 'answers', 'shouts']) o[k] = H(s[k]);
  for (const k of ['movein', 'moveout', 'lease', 'late', 'early']) o[k] = (s[k] || []).map(x => (Array.isArray(x) ? H(x) : typeof x === 'string' ? honest(x) : x && x.say ? talk(x) : x));
  o.gripes = Object.fromEntries(Object.entries(s.gripes || {}).map(([k, v]) => [k, v.map(H)])); o.thanks = Object.fromEntries(Object.entries(s.thanks || {}).map(([k, v]) => [k, H(v)]));
  return o;
}

// ---------------------------------------------------------------- cats and dogs
// petOf(person) is the one place that decides: {id, kind: 'cat' or 'dog', look, name, sex} or null. person: a made person, or anybody's id. One pet to a home, the same one for everybody in it.
// Nothing about it is saved: it comes from the household's id and the pet they have on paper, so it's the same after every load, in old saves too.
// denied: true is somebody who says it isn't theirs (Dot, Margie Flint).
export const CATS = ['calico', 'black', 'gray', 'orange', 'white', 'tuxedo', 'siamese', 'brown'].map(x => 'cat_' + x);
export const DOGS = { small: ['tan', 'white', 'black', 'brown'], mid: ['gold', 'black', 'brown', 'spotted'], big: ['gray', 'brown'] };
const CAT = /\b(cat|kitten|kitty|tabby|calico|siamese|tuxedo)\b/i, DOG = /\b(?<!hot |prairie )(dog|doggie|puppy|pup|mutt|hound|beagle|pug|poodle|bulldog|terrier|collie|shepherd|retriever|labrador|lab|corgi|chihuahua|dachshund|spaniel|husky|dane|mastiff|dalmatian|greyhound)\b/i;
export const kindOf = w => (!w ? null : CAT.test(w) ? 'cat' : DOG.test(w) ? 'dog' : null);     // "catfish" and "goldfish" are neither
// words -> look, first match wins. A word with no look of its own gets the closest one (a hairless cat is the thin pale one). No match at all: any look, always the same one for that home
const CAT_WORDS = [[/siamese|hairless/, 'siamese'], [/tuxedo|black[- ]and[- ]white/, 'tuxedo'], [/calico|patch/, 'calico'], [/orange|ginger|marmalade/, 'orange'], [/gr[ae]y/, 'gray'], [/black/, 'black'], [/white|deaf/, 'white'], [/brown|tabby|striped/, 'brown']];
const DOG_SIZE = [[/enormous|huge|giant|\bbig\b|police|shepherd|husky|dane|mastiff|greyhound/, 'big'], [/tiny|little|small|pug|wiener|dachshund|terrier|corgi|chihuahua|spaniel/, 'small'], [/beagle|hound|poodle|bulldog|retriever|lab|collie|dalmatian|medium/, 'mid']];
const DOG_COLOR = [[/brown|police|shepherd|wiener|dachshund|sleepy hound|mastiff|chocolate/, 'brown'], [/spotted|dalmatian|beagle|basset/, 'spotted'], [/gold|yellow|blonde?|retriever|\blab/, 'gold'], [/\btan\b|\bpug\b|corgi|chihuahua/, 'tan'], [/white|bulldog/, 'white'], [/black|collie/, 'black'], [/gr[ae]y|poodle|husky|dane/, 'gray']];
const NEAR = { small: { gold: 'tan', gray: 'black', spotted: 'white' }, mid: { tan: 'gold', gray: 'black', white: 'spotted' }, big: { black: 'gray', white: 'gray', spotted: 'gray', gold: 'brown', tan: 'brown' } };
const hit = (list, w) => (list.find(([re]) => re.test(w)) || [])[1];
export function petLook(words, key = '', sex = null) {
  const w = String(words || '').toLowerCase(), kind = kindOf(w), r = dice('pet look|' + key + '|' + w); if (!kind) return null;
  if (kind === 'cat') { const c = hit(CAT_WORDS, w); return c ? 'cat_' + c : pick(r, CATS.filter(x => x !== 'cat_calico' || sex === 'f')); }        // calico cats are girls
  const c = hit(DOG_COLOR, w), fit = ['small', 'mid', 'big'].filter(s => !c || DOGS[s].includes(c)), size = hit(DOG_SIZE, w) || pick(r, fit.length ? fit : ['mid']), has = DOGS[size];
  return 'dog_' + size + '_' + (c ? (has.includes(c) ? c : NEAR[size][c]) : pick(r, has));
}
const GIRL = /^(duchess|princess|brenda|clementine|dolores|her honor|pam|maple|velvet)\b/i, BOY = /^(kevin|sir|mr|todd|lord|uncle|doc|harold|captain|admiral)\b/i;
function petFrom(key, name, words, sex) {
  const kind = kindOf(words); if (!kind || !name) return null;
  const s = sex || (GIRL.test(name) ? 'f' : BOY.test(name) ? 'm' : hash('pet sex|' + key + '|' + name) % 2 ? 'f' : 'm');
  return { id: 'pet_' + key, kind, look: petLook(words, key + '|' + name, s), name, sex: s };
}
const ownerOf = id => { const e = PM.owners[String(id || '').replace(/^nm_/, '')]; return e && typeof e === 'object' ? e : null; };
function fromList(id) { const e = ownerOf(id); if (!e) return null; const p = petFrom(String(id).replace(/^nm_/, ''), e.name, e.words, e.sex); if (p) { if (e.look) p.look = e.look; if (e.denied) p.denied = true; } return p; }
export function petOf(p) {
  if (!p) return null; if (isMine(p)) return typeof p === 'object' ? p : myPets()[0] || null; const id = typeof p === 'string' ? p : p.id, k = legendOf(id);
  if (k === 'baileys') return { id: 'bear', kind: 'dog', look: 'bear', name: 'Bear', sex: 'm' };
  if (k === 'hannah') return { id: 'hannah_cat', kind: 'cat', look: 'hannah_cat', name: catName(), sex: (PM.legends.hannah || {}).cat_sex || 'f' };
  if (k) return null;
  if (typeof p === 'object' && p.pet && p.pet.look) return p.pet;
  const home = PM.named.find(h => h.id === id || id === 'nm_' + h.id || (h.people.length > 1 && String(id).startsWith(h.id + '_')));
  return fromList(home ? home.id : id);
}

// The paper's stories about cats and dogs, in the same shape as data/speech/paper.json. Add them to D.paper once, after loading
export const petHeadlines = () => ['cat', 'dog', 'any'].flatMap(k => (PM.pets[k] || {}).headline || []).filter(x => x && x.id && x.head).map(x => Object.assign({ when: {} }, x));
// Everybody's pets, as a list: petOf first, then the rest ("more" in data/pet_owners.json). x: a household, a person or an id. Only the Abernathys (all four dogs) and Margie Flint have more than one.
// Margie has more cats than she'll say, and "shown" of them are in at a time: always Harold, and with o.day the others change every week. Without it, always the same ones
export function petsOf(x, o = {}) {
  if (!x) return []; if (x === 'me') return myPets().slice(); const first = petOf(x.people ? x.people[0] : x) || (x.id ? petOf(x.id) : null); if (!first) return [];
  const key = first.id.replace(/^pet_/, ''), E = ownerOf(key), more = E && E.name === first.name && E.more ? E.more : []; if (!more.length) return [first];
  const all = more.map((m, i) => { const p = petFrom(key + '_' + (i + 2), m.name, m.words, m.sex); if (!p) return null; if (m.look) p.look = m.look; if (E.denied) p.denied = true; return p; }).filter(Boolean), n = Math.min(all.length, (E.shown || all.length + 1) - 1);
  const turn = n < all.length && o.day != null ? Math.floor(o.day / 7) * n : 0; return [first].concat(Array.from({ length: n }, (_, i) => all[(turn + i) % all.length]));
}
// The player's own: petLine('me', what, seed, o), with o.pet when there's more than one, or the pet itself instead of 'me'. Those come from data/speech/shelter.json: poke, treat, door, bedtime, around, decorating, lifted, putback, neighbor.
// A line about somebody's pet. what: any list name in data/speech/pets.json ('owner', 'poke', 'lifted', 'putback', 'neighbor'...), or in legends.json baileys.bear and hannah.cat.
// Gives {line, key, who} or null when there's nothing to say or the file isn't there. who: the id of whoever says it, when the line names somebody
// o.pet: which one, for somebody with more than one (from petsOf)
// o.said: a plain object in the save ({key: number}), so what was said longest ago comes first. o.by: only lines this id can say. o.can(id): is somebody around to say it. o.at: the spot they're at.
// A line with a "who" is only ever said by that person: petLine(person, 'owner') never gives somebody else's. For 'neighbor', pass o.by (whoever is talking), or read `who` in the answer.
// 'neighbor' lines longer than 80 letters are for a neighbor talking to the player: they only come with o.player: true, never for a bubble between two people on the street
// o.modesty, o.clean, o.ok(line), o.matches(when): the game's own rules on top of the clean-house one
const CUSS = /\b(wtf|tf|wth|stfu|omfg)\b|\bwhat the (f|eff)\b|\bthe f[.!?…]|\bf[-*]+(ing|ed|er)?\b/i, SAID = {};
const SPEAKS = who => { const w = String(who).toLowerCase(), b = ((PM.legends.baileys || {}).people || []).some(x => String(x.name).toLowerCase() === w); return b || MINORS.baileys[w] || w === 'kelly' || w === 'dez' ? 'lg_baileys_' + w : w === 'phil' || OLD.has(w) ? 'lg_' + w : w; };
export function fillPet(s, pet, me) {
  const G = { f: ['she', 'her', 'her'], m: ['he', 'him', 'his'] }[pet.sex] || ['it', 'it', 'its'], V = { pet: pet.name, cat: catName(), kind: pet.kind, he: G[0], him: G[1], his: G[2], me: me || '' };
  const T = String(s).replace(/\{\w+\}/g, '').replace(/[^A-Za-z]/g, ''), caps = T.length > 3 && T.replace(/[^A-Z]/g, '').length / T.length > .8;
  return String(s).replace(/(the )?\{(pet|cat|kind|he|him|his|me)\}/gi, (m, the, k, i, all) => { const v = V[k.toLowerCase()]; if (!v) return m; const b = String(all).slice(0, i), up = !/[\w}]/.test(b) || /[.!?…*]["')\]]?\s*["'(]?$/.test(b), t = (the && !/^the /.test(v) ? the : '') + v; return caps ? t.toUpperCase() : up ? t[0].toUpperCase() + t.slice(1) : t; });
}
export function petLines(p, what, o = {}) {
  const pet = o.pet || petOf(p); if (!pet) return [];
  const my = isMine(p) || isMine(pet), id = typeof p === 'string' ? p : p.id, F = (my ? PM.shelter : PM.pets) || {}, k = my ? null : legendOf(id), own = { bear: (PM.legends.baileys || {}).bear, hannah_cat: (PM.legends.hannah || {}).cat }[pet.id];
  const clean = !!(o.clean || (!my && isCleanHouse(p))), size = (pet.look.match(/^dog_(\w+?)_/) || [])[1], out = [], seen = new Set(), of = (x, rank) => ({ list: x && typeof x === 'object' ? x[what] : null, rank });
  const key = String((p && p.named) || id).replace(/^nm_/, ''), mine = F.who || {}, lists = my ? [{ list: what === 'neighbor' ? F.neighbors : what === 'poke' ? (F.pet || {})[pet.kind] : what === 'treat' ? (F.treat || {})[pet.kind] : ((F.home || {})[pet.kind] || {})[what === 'putback' ? 'putdown' : what], rank: 0 }] : k ? [of(own, 0)] : pet.denied ? [of(mine[id] || mine[key], 0)] : [of(mine[id] || mine[key], 3), of((F.packs || {})[p && p.pack], 2), of(F[pet.kind], 1), of(F.any, 0)];
  if (!my && !k && what === 'treat_owner') { const O = (PM.shelter || {}).owners || {}, own = (O.who || {})[id] || (O.who || {})[key]; lists.push({ list: own || (O.packs || {})[p && p.pack] || (pet.denied ? null : O.any), rank: 0 }); }
  if (!my && (!k || k === 'hannah') && what === 'treat') lists.push({ list: ((PM.shelter || {}).owners || {}).treat, rank: -1 });      // Nibbler's own come first
  for (const { list, rank } of lists) for (const x of [].concat(list || [])) {
    const e = typeof x === 'string' ? { line: x } : x; if (!e || typeof e.line !== 'string' || !e.line || !allowed(e)) continue;
    if ((e.look && ![].concat(e.look).includes(pet.look)) || (e.size && ![].concat(e.size).includes(size)) || (e.sex && e.sex !== pet.sex) || (e.at && o.at && ![].concat(e.at).includes(o.at) && e.at !== 'any')) continue;
    const who = e.who ? SPEAKS([].concat(e.who)[0]) : undefined; if (who && who !== (o.by || (what === 'neighbor' || id === 'lg_baileys' ? who : id))) continue; if (who && o.can && !o.can(who)) continue;
    if (e.when && Object.keys(e.when).length && !(o.matches ? o.matches(e.when) : false)) continue;
    const s = fillPet(e.line, pet, my ? myName() : p && p.name); if (seen.has(s) || (clean && !cleanLine(s)) || (o.modesty && CUSS.test(s)) || (o.ok && !o.ok(s))) continue;
    if (what === 'neighbor' && !o.player && s.length > 80) continue;
    seen.add(s); out.push({ line: s, key: 'pet' + hash(what + '|' + (k || rank === 3 ? id + '|' : '') + e.line).toString(36), who, rank });
  }
  return out;
}
// what the pet does with a treat is 'treat', and what its owner says about it is 'treat_owner'. Hannah only says hers now and then: 1 time in 3, and only with o.near: true (she's home and in the same room)
export function petLine(p, what, seed, o = {}) {
  if (what === 'treat_owner' && legendOf(typeof p === 'string' ? p : p && p.id) === 'hannah' && !(o.near && dice('treat owner|' + seed)() < 1 / 3)) return null;
  const all = petLines(p, what, o); if (!all.length) return null; const said = o.said || SAID, at = x => said[x.key] || 0;
  const low = Math.min(...all.map(at)), old = all.filter(x => at(x) === low), top = Math.max(...old.map(x => x.rank)), x = pick(dice('pet line|' + ((p && p.id) || p) + '|' + what + '|' + seed), low ? old : old.filter(y => y.rank === top));
  said[x.key] = Math.max(0, ...Object.values(said)) + 1; const ks = Object.keys(said); if (ks.length > 900) for (const y of ks.sort((a, b) => said[a] - said[b]).slice(0, 200)) delete said[y];
  return { line: x.line, key: x.key, who: x.who };
}

// ---------------------------------------------------------------- the player's own pet, and treats
// These need the save and the money, so the game sets PM.game = () => ({ S, person, addPts, addCash }) once, next to PM.town. Without it they answer {ok: false, why: 'game'}.
// In the save: S.myPets = [{id, kind, look, name, sex, day}] and S.treats = how many are left. An old save gets both the first time they're asked for
const game = () => { const g = (PM.game && PM.game()) || {}; return g.S ? g : null; };
const isMine = p => p === 'me' || (!!p && typeof p === 'object' && /^my_pet_\d+$/.test(p.id));
const myName = () => { const g = game(); return (g && g.S.me && g.S.me.look && g.S.me.look.name) || ''; };
const pay = n => { const g = game(); if (!(g.S.cash >= n) || !g.addCash) return false; g.addCash(-n); return true; };
export const petLooks = kind => (kind === 'cat' ? CATS.slice() : kind === 'dog' ? Object.entries(DOGS).flatMap(([s, c]) => c.map(x => 'dog_' + s + '_' + x)) : []);
// the same rule as the player's own name (no spaces around it, 14 letters), without the signs that mean something in a line: < > { } *. Never half an emoji
export const cleanName = s => { let o = ''; for (const c of String(s == null ? '' : s).replace(/[<>{}*\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim()) { if (o.length + c.length > 14) break; o += c; } return o.trim(); };
export function myPets() { const g = game(); if (!g) return []; if (!Array.isArray(g.S.myPets)) g.S.myPets = []; return g.S.myPets; }
export function treats() { const g = game(); if (!g) return 0; const n = Math.floor(Number(g.S.treats)); return (g.S.treats = n > 0 && n < Infinity ? n : 0); }
// Takes pet_fee. {ok: true, pet}, or {ok: false, why} and nothing is taken: 'game', 'full' (no room for another), 'look' (no such cat or dog), 'name' (nothing typed), 'cash'
export function adopt(o = {}) {
  const g = game(), no = why => ({ ok: false, why, pet: null }); if (!g) return no('game'); const L = myPets(), S = g.S, name = cleanName(o.name);
  if (L.length >= dial('my_pets_max', 1)) return no('full'); if (!petLooks(o.kind).includes(o.look)) return no('look'); if (!name) return no('name'); if (!pay(dial('pet_fee', 50))) return no('cash');
  const n = 1 + Math.max(0, ...L.map(x => +String(x.id).replace(/\D/g, '') || 0));
  const pet = { id: 'my_pet_' + n, kind: o.kind, look: o.look, name, sex: o.sex === 'm' || o.sex === 'f' ? o.sex : hash('my pet|' + S.seed + '|' + n) % 2 ? 'f' : 'm', day: S.day };
  L.push(pet); return { ok: true, pet };
}
// One bag, treat_bag_size treats for treat_bag_price. {ok: true, left}, or {ok: false, left, why}: 'game', 'cash'
export function buyTreats() {
  const g = game(); if (!g) return { ok: false, left: 0, why: 'game' }; const n = treats(); if (!pay(dial('treat_bag_price', 5))) return { ok: false, left: n, why: 'cash' };
  g.S.treats = n + dial('treat_bag_size', 6); return { ok: true, left: g.S.treats };
}
// One treat, for any pet: the player's, a tenant's or Bear. {ok: true, left, hearts, who}, or {ok: false, left, hearts: 0, who: [], why}: 'game', 'pet' (not a pet), 'none' (empty bag).
// who: the ids of everybody in that pet's home who likes you a little more for it, hearts: how much more (dial treat_happier). Once a day for each home, however many pets get one.
// Later treats that day still get eaten, with hearts 0 and who []. The player's own pet: always hearts 0
export function giveTreat(pet) {
  const g = game(), no = why => ({ ok: false, left: treats(), hearts: 0, who: [], why }); if (!g) return no('game'); if (!pet || !pet.id) return no('pet'); if (!treats()) return no('none');
  const S = g.S, who = [], n = dial('treat_happier', 1); S.treats--;
  if (!isMine(pet)) for (const id in S.tenants || {}) {
    const st = S.tenants[id]; if (!st || !st.house || st.treatDay === S.day) continue;
    if (!petsOf((g.person && g.person(id)) || id, { day: S.day }).some(x => x.id === pet.id)) continue;
    st.treatDay = S.day; if (n > 0 && g.addPts) { g.addPts(id, n); who.push(id); }
  }
  return { ok: true, left: S.treats, hearts: who.length ? n : 0, who };
}

// Texts and headlines about the player's own pet, filled in and ready, or empty lists while there isn't one. Same shapes as friendAsks and the paper's: {id, from, at, bubbles, replies} and {id, head, sub, when, first_morning?}
export function myPetNews() {
  const pet = myPets()[0], F = s => fillPet(s, pet, myName()), D = PM.shelter || {}; if (!pet) return { texts: [], headlines: [] };
  const h = ((game() || {}).S || {}).home, at = h && h.id && h.id !== 'basement' ? 'away' : 'basement';      // Grandma can't have your cat upstairs once you've moved across town (Rook)
  return { texts: (D.texts || []).filter(t => !(t.when && t.when.home) || t.when.home === at).map(t => ({ id: t.id, from: t.from, at: 'midday', bubbles: [].concat(t.say).map(F), replies: (t.replies || []).map(r => ({ label: F(r.label), effects: r.effects || {}, then: [].concat(r.then || []).map(F) })) })),
    headlines: (D.headlines || []).map(x => Object.assign({ when: {} }, x, { head: F(x.head), sub: F(x.sub) })) };
}

// ---------------------------------------------------------------- who's over at whose place today
// visiting(day): [{guest, host, lot}] with ids like 'lg_alexis', the same answer all day and after every load. lot: the host's house.
// Alexis and Pablo, most days, at either one's place. Hannah at the Baileys', one day a week. Only while they both live in town, and nobody ever says how Hannah and the Baileys know each other
export function visiting(day) {
  const g = game(); if (!g) return []; const S = g.S, L = S.legends, d = day == null ? S.day : day, out = [], both = (a, b) => livesHere(a, L) && livesHere(b, L);
  const add = (guest, host) => { const h = (S.hh || {})['lg_' + host]; out.push({ guest: 'lg_' + guest, host: 'lg_' + host, lot: (h && h.lot) || null }); };
  if (dial('alexis_pablo', 1) !== 0 && both(...PAIR)) { const r = dice('visit|' + S.seed + '|' + d); if (r() < dial('alexis_pablo_visits', .8)) { const [a, b] = PAIR; if (r() < .5) add(a, b); else add(b, a); } }
  if (both('hannah', 'baileys')) { const n = Math.max(1, Math.round(dial('hannah_visit_days', 7))), w = Math.floor((d - 1) / n); if ((d - 1) % n === hash('hannah visit|' + S.seed + '|' + w) % n) add('hannah', 'baileys'); }
  return out;
}
// Something to say while a visit is on: visitLine('lg_alexis', seed, {said}) gives {line, key, who} or null. id: whoever is talking ('lg_alexis', 'lg_pablo', 'lg_hannah', 'lg_baileys_dez'...).
// From legends.json alexis.with_pablo, pablo.with_alexis and baileys.with_hannah. It doesn't check that the visit is on: that's visiting(). said: the same object petLine uses
export function visitLine(id, seed, o = {}) {
  const k = legendOf(id), G = PM.legends, L = k === 'alexis' ? (G.alexis || {}).with_pablo : k === 'pablo' ? (G.pablo || {}).with_alexis : ((G.baileys || {}).with_hannah || []).filter(x => x && SPEAKS(x.who) === id);
  if (PAIR.includes(k) && dial('alexis_pablo', 1) === 0) return null;
  const all = [].concat(L || []).map(x => inVoice(id, familyIn(typeof x === 'string' ? x : x.line, k))).filter(s => s && (!o.ok || o.ok(s))).map(s => ({ line: s, key: 'over' + hash(id + '|' + s).toString(36), who: id })); if (!all.length) return null;
  const said = o.said || SAID, at = x => said[x.key] || 0, low = Math.min(...all.map(at)), x = pick(dice('visit line|' + id + '|' + seed), all.filter(y => at(y) === low));
  said[x.key] = Math.max(0, ...Object.values(said)) + 1; return x;
}
