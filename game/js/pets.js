// Cats and dogs living in the houses (round 3, Clover). The house view (houseview.js) calls in here: spawn on open,
// update and draw every frame, hit / lift / drop / poke from the thumb. Pets walk the same walk grid and doorways as
// people but never block anybody (they aren't on the grid, and a resting pet steps aside for someone walking by).
// Who has which pet: PM.petOf(person) in peoplemaker.js (Patty). Until that's there, petOf() below works it out the
// same way from the person's pet words. The Baileys' Bear and Hannah's cat go through the same code.
// Art: Mabel's assets/sprites/pets.png + pets.json (<look>_<anim>, bottom-centre). Until it's in, stand-in pixel pets.
import { S, D } from './game.js';
import { SP, homeSize } from './sprites.js';
import * as PMK from './peoplemaker.js';
import { drawBubble } from './pixel.js';
import * as uk from './uikit.js';
import * as GM from './game.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const BAILEY = /^lg_baileys_(kelly|dez|dani|madi)$/, HANNAH = /^lg_hannah(_|$)/;
const isBailey = id => BAILEY.test(String(id));
export const BEAR_ID = 'pet_bear';

// ---------------------------------------------------------------- who has what
const CAT_W = /\bcat\b|kitten|tabby|calico/i, DOG_W = /dog|pup|beagle|pug|poodle|hound|bulldog|terrier|retriever|shepherd|collie|corgi|husky|labrador|dachshund|chihuahua|mutt/i;
const CAT_LOOKS = ['cat_calico', 'cat_black', 'cat_gray', 'cat_orange', 'cat_white', 'cat_tuxedo', 'cat_siamese', 'cat_brown'];
const DOG_COL = { small: ['tan', 'white', 'black', 'brown'], mid: ['gold', 'black', 'brown', 'spotted'], big: ['gray', 'brown'] };
function dogSize(words) {
  if (/tiny|small|pug|chihuahua|wiener|dachshund|terrier|little|toy/i.test(words)) return 'small';
  if (/enormous|huge|big|great|hound|shepherd|police|mastiff|dane|basset/i.test(words)) return /basset/i.test(words) ? 'mid' : 'big';
  return 'mid';
}
function lookFor(kind, words, seed) {
  const w = String(words || '').toLowerCase(), h = hash(seed);
  if (kind === 'cat') {
    if (/orange|ginger/.test(w)) return 'cat_orange'; if (/black/.test(w)) return 'cat_black'; if (/gray|grey/.test(w)) return 'cat_gray';
    if (/white|deaf/.test(w)) return 'cat_white'; if (/tuxedo/.test(w)) return 'cat_tuxedo'; if (/siamese/.test(w)) return 'cat_siamese'; if (/calico/.test(w)) return 'cat_calico';
    return CAT_LOOKS[h % CAT_LOOKS.length];
  }
  const sz = dogSize(w), cols = DOG_COL[sz];
  let c = cols[h % cols.length];
  for (const k of cols) if (w.includes(k)) c = k;
  if (/spot|dalmatian/.test(w) && sz === 'mid') c = 'spotted';
  return 'dog_' + sz + '_' + c;
}
// the one place that decides (Patty's when it's there)
export function petOf(per, id) {
  try { if (PMK.PM && typeof PMK.PM.petOf === 'function') { const r = PMK.PM.petOf(per || { id }); if (r !== undefined) return r; } } catch (e) {}
  try { if (typeof PMK.petOf === 'function') { const r = PMK.petOf(per || { id }); if (r !== undefined) return r; } } catch (e) {}
  id = id || (per && per.id) || '';
  if (isBailey(id)) return { id: BEAR_ID, kind: 'dog', look: 'bear', name: 'Bear', sex: 'm' };
  if (/^lg_hannah(_|$)/.test(id)) return { id: 'pet_hannah_cat', kind: 'cat', look: 'hannah_cat', name: 'Nibbler', sex: 'f' };
  if (per && per.pet && (per.pet.kind === 'cat' || per.pet.kind === 'dog')) return per.pet;
  const parts = (per && per.parts) || {}, words = String(parts.animal || ''), name = parts.pet;
  if (!name || !words) return null;
  const kind = CAT_W.test(words) ? 'cat' : DOG_W.test(words) ? 'dog' : null;
  if (!kind) return null;   // fish, birds, lizards: talk only for now
  const hh = per.hh || per.home || id;
  return { id: 'pet_' + hash(hh + '|' + name).toString(36), kind, look: lookFor(kind, words, hh + name), name, sex: null };
}
// every pet in this person's home: Patty's petsOf(household) (a list: four dogs, three cats) when it's there, else the one petOf
function householdOf(id) { for (const h of (D.people && D.people.households) || []) if ((h.people || []).some(q => q && q.id === id)) return h; return null; }
function petsFor(H, per, id) {
  if (typeof window !== 'undefined' && window.__petsOf) { const h = householdOf(id); const r = h && window.__petsOf(h); if (Array.isArray(r)) return r; }   // tests only
  try { if (typeof PMK.petsOf === 'function') { const h = householdOf(id); if (h) { const r = PMK.petsOf(h); if (Array.isArray(r)) return r.filter(Boolean); } } } catch (e) {}
  const one = petOf(per, id); return one ? [one] : [];
}
const SIZE = look => look === 'bear' ? 'bear' : /^dog_big/.test(look) ? 'big' : /^dog_mid/.test(look) ? 'mid' : 'small';
const BOX = { small: [12, 10], mid: [16, 13], big: [24, 16], bear: [28, 18] };   // stand-in size (w, h)
// (Clover 12-23) a pet is wider than the spot it stands on: Bear's widest frame is 30 px, so a floor spot 6 px off a wall left
// half of him in it (Kelly: Bear sat halfway through the kitchen wall when Dani petted him). Every spot a pet rests on is
// moved in until all of it is inside the room, or not used.
export const reach = q => q.look === 'bear' ? 15 : q.size === 'big' ? 13 : q.size === 'mid' ? 11 : q.kind === 'cat' ? 11 : 9;   // each side, from the sheet
const roomFor = (H, x, y) => { const r = H.roomAt(x, y); return r && !r.out && y <= H.bottom ? r : null; };
const perchRoom = (H, p) => roomFor(H, p.x, p.y) || roomFor(H, p.gx, p.gy);   // (the floor spot in front of a couch on the front wall can be out on the step)
export function fitsAt(H, q, x, r) { if (!r) return true; const k = reach(q); return x - k >= r.x - 1 && x + k <= r.x + r.w + 1; }
function fitX(H, q, x, r) { if (!r) return x; const k = reach(q), lo = r.x + k - 1, hi = r.x + r.w - k + 1; return lo > hi ? r.x + r.w / 2 : Math.max(lo, Math.min(hi, x)); }
// the nearest open floor to (x, y) with the whole pet in the room (in a room about as narrow as the pet: the least over the wall)
export function fitIn(H, q, x, y) {
  const [fx, fy] = H.clampIn(x, y), r = roomFor(H, fx, fy);
  if (!r || fitsAt(H, q, fx, r)) return [fx, fy];
  const g = H.grid, c = g.c, k = reach(q), want = fitX(H, q, fx, r); let best = null, bd = 1e9;
  for (let cy = Math.floor((r.y + r.face) / c); cy <= Math.floor((r.y + r.h) / c); cy++) for (let cx = Math.floor(r.x / c); cx <= Math.floor((r.x + r.w) / c); cx++) {
    if (!g.ok(cx, cy)) continue; const i = g.i(cx, cy); if (!g.walk[i] || g.door[i] >= 0) continue;
    const [mx, my] = g.center(cx, cy); if (H.roomAt(mx, my) !== r) continue;
    const over = Math.max(0, r.x - 1 - (mx - k), mx + k - (r.x + r.w + 1));   // in a room barely wider (or narrower) than the pet: the least over
    const d = over * 20 + Math.abs(mx - want) + Math.abs(my - fy) * 1.5; if (d < bd) { bd = d; best = [mx, my]; }
  }
  return best || [fx, fy];
}
// which side of a person a pet goes to: the side with room for it
function sideIn(H, q, b, off) { const r = roomFor(H, b.x, b.y), pref = r ? (b.x > r.x + r.w / 2 ? -1 : 1) : (b.x > H.ww / 2 ? -1 : 1); return !r || fitsAt(H, q, b.x + pref * off, r) || !fitsAt(H, q, b.x - pref * off, r) ? pref : -pref; }
// where a pet is drawn on a perch and the floor spot it walks to
function perchAt(H, q, p) {
  if (p.up) return [p.x, p.y, p.gx, p.gy];
  if (p.kind === 'petbed') return [fitX(H, q, p.x, roomFor(H, p.x, p.y + 4) || roomFor(H, p.gx, p.gy)), p.y, p.gx, p.gy];
  const [x, y] = fitIn(H, q, p.gx, p.gy); return [x, y, x, y];
}
// where a dropped pet lands (and its shadow while held)
function landPet(H, q, x, y) { const [fx, fy] = H.landAt ? H.landAt(q, x, y) : H.clampIn(x, y + 14); return H.grid.free(fx, fy) && roomFor(H, fx, fy) ? fitIn(H, q, fx, fy) : [fx, fy]; }

// ---------------------------------------------------------------- lines (Moss: data/speech/pets.json; Posey: legends.json baileys.bear)
let LINES = null;
function lines() {
  if (LINES) return LINES;
  LINES = (D.speech && D.speech.pets) || {};
  if (!D.speech || !D.speech.pets) { LINES = {}; fetch('data/speech/pets.json').then(r => r.ok ? r.json() : null).then(j => { if (j) LINES = j; }).catch(() => {}); }
  return LINES;
}
// a line for the owner: pets.json { owner: { lifted: { cat: [...], dog: [...] }, outside: {...}, back: {...} } } or flat arrays
const KEYS = { lifted: ['lifted', 'owner'], outside: ['putback', 'outside', 'owner'] };
function ownerLine(key, pet, ownerId, H) {
  if (typeof PMK.petLine === 'function') {
    const per = H && H.personRec(ownerId) || ownerId;
    for (const what of KEYS[key] || [key]) {
      let r = null; try { r = PMK.petLine(per, what, Math.floor(Math.random() * 1e6), { by: ownerId, clean: H && H.clean && H.clean(), at: 'house' }); } catch (e) { r = null; }
      if (r && r.line) return r.line;
    }
    return null;
  }
  return ownerLine0(key, pet, ownerId);
}
function ownerLine0(key, pet, ownerId) {
  if (isBailey(ownerId) || /^lg_/.test(ownerId)) {   // the real people and the friends: only lines Rook has read (Posey's)
    const L = (PMK.PM && PMK.PM.legends) || {}, lg = isBailey(ownerId) ? (L.baileys || {}).bear : (L.hannah || {}).cat;
    const a = lg && (lg[key] || lg['owner_' + key]); return a && a.length ? fill(pick(a), pet) : null;
  }
  const L = lines(), o = (L.owner || {})[key] || L['owner_' + key];
  let a = Array.isArray(o) ? o : o && (o[pet.kind] || o.any);
  if (!a || !a.length) a = FALLBACK[key] && FALLBACK[key][pet.kind];
  if (!a || !a.length) return null;
  const ok = a.filter(l => pet.name !== '{cat}' || !/\{(name|cat)\}/.test(l));
  return ok.length ? fill(pick(ok), pet) : null;
}
const fill = (l, pet) => String(l.line || l.text || l).replace(/\{name\}|\{pet\}/g, pet.name).replace(/\{cat\}/g, pet.name);
// plain stand-ins until Moss's file is in (generic owners only; never for the friends or the Baileys)
const FALLBACK = {
  lifted: { cat: ['Put {name} down.', '{name} hates that.'], dog: ['{name}! Down!', 'Careful with {name}!'] },
  outside: { cat: ['{name} is at the door again.', 'Who put {name} out?'], dog: ['{name} thinks it\'s a walk.', '{name}! Come back!'] },
};

// ---------------------------------------------------------------- spawn
export function spawn(H, ids) {
  H.pets = []; H.perches = null; H.petFx = []; H.petThings = null;
  if (H.home || !H.lotId) return;
  const seen = new Set();
  for (const id of ids) {
    const per = H.personRec(id);
    for (const pet of petsFor(H, per, id)) {
      if (!pet || seen.has(pet.id) || (pet.kind !== 'cat' && pet.kind !== 'dog')) continue;
      seen.add(pet.id);
      const owners = ids.filter(o => petsFor(H, H.personRec(o), o).some(q => q && q.id === pet.id));
      H.pets.push(make(pet, owners.length ? owners : [id]));
    }
  }
  if (H.pets.length) petThings(H);
  const ps = perches(H);
  for (const q of H.pets) {
    const night = isNight(H), pool = choices(H, q, night);
    const c = pool.length ? pick(pool) : null;
    if (c) settle(H, q, c.p, c.act, night ? 30 + Math.random() * 40 : 3 + Math.random() * 9);
    else { const [x, y] = fitIn(H, q, H.ww / 2, H.bottom - 12); q.x = x; q.y = y; q.state = 'rest'; q.act = 'idle'; q.timer = 5; }
    if (night && q.kind === 'dog' && !q.bear) pileOn(H, q, true);
  }
  return ps;
}
// the player's own cat or dog at home (S.myPets, from the shelter): greets you when you spark down, a dog follows you,
// a cat sits where you're about to put something (and moves in time), both sleep on your bed
export function spawnHome(H) {
  H.pets = []; H.perches = null; H.petFx = []; H._petSeen = null; H.petThings = null;
  for (const pet of [].concat(S.myPets || [])) { if (!pet || (pet.kind !== 'cat' && pet.kind !== 'dog') || !pet.look) continue; const q = make(pet, ['you']); q.mine = true; H.pets.push(q); }
  if (!H.pets.length) return;
  const night = isNight(H);
  for (const q of H.pets) { const pool = choices(H, q, night), c = pool.length ? weighted(pool) : null; if (c) settle(H, q, c.p, c.act, night ? 40 : 4 + Math.random() * 6); else { const [x, y] = fitIn(H, q, H.ww / 2, H.bottom - 14); q.x = x; q.y = y; q.state = 'rest'; q.act = 'sit'; q.timer = 4; } }
  H._petSpark = !!H.spark;
}
// Moss's lines for your own pet (shelter.json home.<cat|dog>: door, bedtime, around, decorating, lifted, putdown),
// over the pet, never on top of another bubble, never the same line twice running
function homeSay(H, q, key, force) {
  if (!q.mine || q.bubble || (!force && (H.people.some(p => p.bubble) || H.pets.some(o => o.bubble)))) return false;
  const L = (((PMK.PM && PMK.PM.shelter && PMK.PM.shelter.home) || {})[q.kind] || {})[key]; if (!L || !L.length) return false;
  q.homeSaid = q.homeSaid || {}; const pool = L.filter(l => l !== q.homeSaid[key]); if (!pool.length) return false;
  let t = pick(pool); q.homeSaid[key] = t;
  try { if (PMK.fillPet) t = PMK.fillPet(t, { name: q.name, sex: q.sex, kind: q.kind }); } catch (e) {}
  q.bubble = { text: t, secs: Math.min(5, 2 + t.length * 0.04) }; return true;
}
function greet(H) {
  const me = H.me; if (!me) return;
  const first = H.pets.find(q => q.mine); if (first) homeSay(H, first, 'door', true);
  for (const q of H.pets) {
    if (!q.mine || ['held', 'fall', 'land', 'out'].includes(q.state)) continue;
    const iy = Math.min(me.y + 3, H.bottom - 6);   // inside, at the door
    if (q.kind === 'dog') { goPoint(H, q, me.x + (q.x < me.x ? -9 : 9), iy, 'happy', 3, 64); q.follow = true; }
    else goPoint(H, q, me.x + (q.x < me.x ? -10 : 10), iy, 'sit', 6, 30, () => H.petFx.push({ k: 'heart', x: q.x, y: q.y - 12, age: 0 }));
  }
}
// decorating with a cat in the house: it goes and sits right where the piece is about to go, and moves just in time
function inTheWay(H, q) {
  const D = H.decor, hd = D && D.on && D.held, c = hd && hd.cand;
  if (c && c.ok !== false && c.w) {
    const tx = c.x + c.w / 2, ty = c.y + c.h - 2;
    if (!q.inWay) homeSay(H, q, 'decorating', true);
    if (!q.inWay || Math.hypot(q.inWay[0] - tx, q.inWay[1] - ty) > 6) { q.inWay = [tx, ty, c.x, c.y, c.w, c.h]; if (q.state === 'rest' || q.state === 'walk') goPoint(H, q, tx, ty, 'sit', 30, 52); }
    return true;
  }
  if (q.inWay) {   // put down (or put back): off it goes, just in time
    const [, , x0, y0, w, h] = q.inWay; q.inWay = null;
    if (q.x > x0 - 6 && q.x < x0 + w + 6 && q.y > y0 - 4 && q.y < y0 + h + 6) { const r = H.roomAt(q.x, q.y); goPoint(H, q, q.x < r.x + r.w / 2 ? r.x + r.w - 12 : r.x + 12, q.y, 'grumpy', 2, 80); }
    return true;
  }
  return false;
}
function make(pet, owners) {
  const size = SIZE(pet.look);
  return { pet: true, id: 'pet_' + String(pet.id).replace(/^pet_/, ''), kind: pet.kind, look: pet.look, name: pet.name, sex: pet.sex, denied: !!pet.denied, owner: owners[0], owners, size, bear: pet.look === 'bear',
    x: 0, y: 0, dir: Math.random() < .5 ? 'left' : 'right', state: 'rest', act: 'idle', actT: 0, timer: 4, path: [], speed: 30, hz: 0, perch: null, bubbles: [], bubble: null, sortY: null };
}
const isNight = H => { const h = H.clock() % 24; return h >= 22.5 || h < 6.5; };

// ---------------------------------------------------------------- where a pet can be
// perch: { kind, x, y (where it's drawn, feet), sort, gx, gy (the floor spot it jumps up from), up (on furniture), spot, item, room }
export function perches(H) {
  if (H.perches) return H.perches;
  const out = [], bath = r => /bath|wc|toilet/i.test(String(r || ''));
  const add = (o) => { const room = H.roomAt(o.gx, o.gy); if (bath(room && room.id) || !H.grid.free(o.gx, o.gy)) return; o.room = room.id; out.push(o); };
  const ground = (x, y) => H.clampIn(x, y);
  for (const s of H.spots) {
    const it = s.item, k = it ? String(it.k) + ' ' + String(it.hk || '') : '';
    if ((s.use === 'couch' || s.use === 'tv') && /couch|futon|recliner|armchair|beanbag|sofa/.test(k)) {
      const [gx, gy] = ground(s.x, s.y + 8); add({ kind: 'couch', x: s.x, y: (s.drawY ?? s.y) - 1, sort: (s.sortY ?? s.y + 0.5) + 0.1, gx, gy, up: true, spot: s, item: it });
    } else if (s.use === 'bed' && it) {
      const [gx, gy] = ground(s.x, it.y + it.h + 4); add({ kind: 'bed', x: s.x, y: it.y + it.h - 3, sort: it.sort + 6, gx, gy, up: true, spot: s, item: it });
    } else if (s.use === 'fridge' && it && (it.h || 0) >= 18) {
      const [gx, gy] = ground(s.x, s.y); add({ kind: 'fridge', x: it.x + it.w / 2, y: it.y + 4, sort: it.sort + 0.5, gx, gy, up: true, cat: true, spot: s, item: it });
    } else if (s.use === 'window' && it) {
      add({ kind: 'sill', x: it.x + it.w / 2, y: Math.min(it.y + it.h - 1, s.y - 8), sort: s.y - 8, gx: s.x, gy: s.y, up: true, cat: true, spot: s, item: it });
    } else if ((s.use === 'sink' || s.use === 'stove' || s.use === 'coffee') && it && it.y + 6 < s.y) {
      const [gx, gy] = ground(s.x, s.y); add({ kind: 'counter', x: it.x + it.w / 2 + (s.use === 'stove' ? 6 : 0), y: it.y + 5, sort: it.sort + 0.3, gx, gy, up: true, cat: true, spot: s, item: it });
    } else if (s.use === 'door' && s.front) {
      const [gx, gy] = ground(s.x + 11, s.y - 3); add({ kind: 'door', x: gx, y: gy, sort: gy + 0.4, gx, gy, spot: s });
    } else if (s.use === 'table') {
      const [gx, gy] = ground(s.x + 8, s.y + 5); add({ kind: 'table', x: gx, y: gy, sort: gy + 0.4, gx, gy, spot: s });
    }
  }
  petThingPerches(H, o => { const room = H.roomAt(o.gx, o.gy); if (!room || bath(room.id)) return; o.room = room.id; out.push(o); });
  // floor spots along the walls, out of doorways
  const kz = H.keepZones(), inKz = (x, y) => kz.some(z => x > z[0] - 4 && x < z[2] + 4 && y > z[1] - 4 && y < z[3] + 4);
  for (const r of H.rooms) {
    if (bath(r.id)) continue;
    const tries = [[r.x + 8, r.y + r.face + 8], [r.x + r.w - 8, r.y + r.face + 8], [r.x + 8, r.y + r.h - 6], [r.x + r.w - 8, r.y + r.h - 6], [r.x + r.w / 2, r.y + r.face + 7]];
    for (const [x, y] of tries) {
      const [gx, gy] = ground(x, y);
      if (Math.hypot(gx - x, gy - y) > 10 || inKz(gx, gy) || H.roomAt(gx, gy) !== r || out.some(o => Math.hypot(o.gx - gx, o.gy - gy) < 10)) continue;
      add({ kind: 'floor', x: gx, y: gy, sort: gy + 0.4, gx, gy });
    }
  }
  return (H.perches = out);
}
function freeNear(H, x, y) { return H.clampIn(x, y); }
// a home with a cat or dog gets Mabel's round bed (living room) and a dish (kitchen); the player's own home uses the ones
// the player has put down (pet_bed / pet_bowl from the shop)
const COLORS = ['red', 'blue', 'green', 'pink'];
function petThings(H) {
  const g = H.grid, P = H.plan, out = H.petThings = [], kz = H.keepZones(), col = COLORS[[...String(H.lotId)].reduce((a, c) => a + c.charCodeAt(0), 0) % 4];
  const need = []; for (const s of H.spots) { const [cx, cy] = g.nearestFree(s.x, s.y); need.push(g.i(cx, cy)); }
  const front = P.front[0], [fx, fy] = g.nearestFree(front.x, H.bottom + 13);
  const reachAll = () => { const seen = new Uint8Array(g.W * g.H), st = [g.i(fx, fy)]; seen[st[0]] = 1; while (st.length) { const i = st.pop(), cx = i % g.W, cy = (i / g.W) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!g.ok(nx, ny)) continue; const ni = g.i(nx, ny); if (g.walk[ni] && !seen[ni]) { seen[ni] = 1; st.push(ni); } } } return need.every(i => seen[i] || !g.walk[i]); };
  const isBathR = r => /bath|wc|toilet/i.test(String(r && r.id));
  const roomsFor = want => H.rooms.filter(r => !r.out && !isBathR(r)).sort((a, b) => (want.test(b.id) ? 1 : 0) - (want.test(a.id) ? 1 : 0));
  for (const [n, want] of [['pet_bed_round_' + col + '_front', /liv|lounge|den/], ['pet_bowl_dish_' + col + '_front', /kit/]]) {
    const sz = homeSize(n); if (!sz) continue; const [w, h] = sz; let done = false;
    for (const r of roomsFor(want)) {
      for (const base of [r.y + r.h - 2, r.y + r.face + 9]) for (let x = r.x + 3; x < r.x + r.w - w - 3 && !done; x += 4) {
        const fp = [x, base - h, x + w, base];
        if (kz.some(z => Math.min(fp[2], z[2] + 3) > Math.max(fp[0], z[0] - 3) && Math.min(fp[3], z[3] + 3) > Math.max(fp[1], z[1] - 3))) continue;
        const cells = []; for (let cy = Math.floor(fp[1] / g.c); cy <= Math.floor((fp[3] - 0.01) / g.c); cy++) for (let cx = Math.floor(fp[0] / g.c); cx <= Math.floor((fp[2] - 0.01) / g.c); cx++) if (g.ok(cx, cy)) cells.push(g.i(cx, cy));
        if (!cells.length || cells.some(i => !g.walk[i] || g.door[i] >= 0 || need.includes(i))) continue;
        if (H.spots.some(s => s.x > fp[0] - 6 && s.x < fp[2] + 6 && s.y > fp[1] - 6 && s.y < fp[3] + 6)) continue;
        for (const i of cells) g.walk[i] = 0;
        if (!reachAll()) { for (const i of cells) g.walk[i] = 1; continue; }
        out.push({ n, x, y: base - h, w, h, sort: base - h + 1, bed: /pet_bed/.test(n), bowl: /pet_bowl/.test(n) }); done = true;
      }
      if (done) break;
    }
  }
}
// a pet bed or dish, as a perch: the player's own (decorate pieces) or the ones placed above
function petThingPerches(H, add) {
  const list = (H.petThings || []).map(t => ({ x: t.x, y: t.y, w: t.w, h: t.h, bed: t.bed, bowl: t.bowl }));
  if (H.home) for (const it of H.plan.items) { const k = String(it.k); if (k === 'pet_bed' || k === 'pet_bowl') list.push({ x: it.x, y: it.y, w: it.w, h: it.h, bed: k === 'pet_bed', bowl: k === 'pet_bowl' }); }
  for (const t of list) {
    if (t.bed) { const x = t.x + 9, y = t.y + 5, [gx, gy] = H.clampIn(x, t.y + t.h + 3); add({ kind: 'petbed', x, y: t.y + 4, sort: t.y + t.h + 0.6, gx, gy }); }
    else { const [gx, gy] = H.clampIn(t.x + t.w + 5, t.y + t.h); add({ kind: 'bowl', x: gx, y: gy, sort: gy + 0.4, gx, gy }); }
  }
}
const takenBy = (H, q, p) => H.pets.some(o => o !== q && o.perch === p) || (p.spot && p.up && H.people.some(z => z.spot === p.spot.id && z.state !== 'walk'));
// what this pet might do next: [{ p: perch, act, w }]
function choices(H, q, night) {
  const P = perches(H).filter(p => !takenBy(H, q, p) && (!p.up || fitsAt(H, q, p.x, perchRoom(H, p))) && (q.kind === 'cat' || !p.cat) && !(q.size !== 'small' && q.kind === 'dog' && p.up && p.kind !== 'couch' && !(q.mine && H.home && p.kind === 'bed')));
  const by = k => P.filter(p => p.kind === k), out = [], add = (arr, act, w) => { for (const p of arr) out.push({ p, act, w: w / arr.length }); };
  const ownBed = P.filter(p => p.kind === 'bed' && p.spot && (q.owners.includes(p.spot.owner) || (q.mine && H.home)));
  if (q.mine && H.home && night && ownBed.length) { add(ownBed, 'sleep', 6); return out; }
  const pb = by('petbed'), bowl = by('bowl');
  if (night && pb.length) add(pb, 'sleep', q.kind === 'dog' ? 6 : 3);
  if (!night) { add(pb, 'sleep', 1.5); add(bowl, 'eat', 1); }
  if (q.kind === 'cat') {
    if (night) { add(ownBed.length ? ownBed : by('bed'), 'sleep', 5); add(by('couch'), 'sleep', 3); add(by('fridge'), 'sleep', 1); if (!out.length) add(by('floor'), 'sleep', 1); return out; }
    add(by('couch'), Math.random() < .6 ? 'sleep' : 'sit', 3); add(by('bed'), 'sleep', 2); add(by('sill'), Math.random() < .5 ? 'stare_out' : 'sit', 3);
    add(by('fridge'), Math.random() < .5 ? 'sleep' : 'sit', 2); add(by('counter'), 'knock', (H.t - (q.knockT ?? -999)) > 90 ? 1 : 0);
    add(by('floor'), pick(['wash', 'stare', 'stretch', 'sit']), 2);
    return out.filter(o => o.w > 0);
  }
  if (night) { add(by('door'), 'sleep', 2); add(by('floor'), 'sleep', 2); if (q.size === 'small') add(ownBed, 'sleep', 2); return out; }
  add(by('door'), Math.random() < .5 ? 'sleep' : 'sit', 2); add(by('floor'), pick(['sleep', 'sit', 'idle']), 2);
  if (q.size === 'small' || q.bear) add(by('couch'), 'sit', 1);
  return out;
}
function weighted(arr) { let t = 0; for (const o of arr) t += o.w; let r = Math.random() * t; for (const o of arr) { r -= o.w; if (r <= 0) return o; } return arr[arr.length - 1]; }

// put a pet straight onto a perch (no walking)
function settle(H, q, p, act, secs) { const a = perchAt(H, q, p); q.perch = p; q.x = a[0]; q.y = a[1]; q.state = 'rest'; q.act = act; q.actT = 0; q.timer = secs; q.path = []; q.hz = 0; }
// walk to a perch (down from where it is first), then up onto it
function goTo(H, q, p, act, secs, speed, then) {
  const from = q.perch; q.perch = null; q.act = 'walk'; q.speed = speed || (q.kind === 'cat' ? 26 : 32);
  const done = () => { settle(H, q, p, act, secs); if (then) then(); };
  const a = perchAt(H, q, p), walk = () => { q.path = H.route(q.x, q.y, a[2], a[3]); q.state = 'walk'; q.after = () => { if (p.up) jump(q, p.x, p.y, done); else done(); }; };
  if (from && from.up) jump(q, from.gx, from.gy, walk); else walk();
  q.target = p;
}
// walk to a floor point and do something there
function goPoint(H, q, x, y, act, secs, speed, then) {
  const from = q.perch; q.perch = null; q.speed = speed || 34; q.act = 'walk';
  const [tx, ty] = fitIn(H, q, x, y);
  const walk = () => { q.path = H.route(q.x, q.y, tx, ty); q.state = 'walk'; q.after = () => { q.state = 'rest'; q.act = act; q.actT = 0; q.timer = secs; if (then) then(); }; };
  if (from && from.up) jump(q, from.gx, from.gy, walk); else walk();
}
function jump(q, x, y, then) { q.state = 'jump'; q.jx0 = q.x; q.jy0 = q.y; q.jx1 = x; q.jy1 = y; q.jt = 0; q.then = then; if (x !== q.x) q.dir = x > q.x ? 'right' : 'left'; }

// ---------------------------------------------------------------- every frame
export function update(H, dt) {
  if (!H.pets || !H.pets.length) return;
  if (H.home && H._petSpark && !H.spark) { H._petSpark = false; greet(H); }
  if (H.home) for (const q of H.pets) {
    if (!q.mine) continue;
    if (q.aroundT == null) q.aroundT = H.t + 30 + Math.random() * 30;
    const night = isNight(H);
    if (night && q.state === 'rest' && q.act === 'sleep' && q.perch && q.perch.kind === 'bed' && q.bedDay !== S.day) { if (homeSay(H, q, 'bedtime')) q.bedDay = S.day; }
    else if (!night && H.t > q.aroundT && ['rest', 'walk'].includes(q.state)) { homeSay(H, q, 'around'); q.aroundT = H.t + 45 + Math.random() * 35; }
  }
  const ids = new Set(H.people.map(p => p.id));
  if (H._petSeen) for (const id of ids) if (!H._petSeen.has(id)) arrived(H, id);   // somebody just walked in
  H._petSeen = ids;
  for (const q of H.pets) {
    q.actT += dt;
    if (q.bubble) { q.bubble.secs -= dt; if (q.bubble.secs <= 0) q.bubble = null; }
    if (!q.bubble && q.bubbles.length) q.bubble = q.bubbles.shift();
    if (q.state === 'held') { q.x += (q.hx - q.x) * Math.min(1, dt * 18); q.y += (q.hy + (H.holdOff ? H.holdOff(q) : 14) - q.y) * Math.min(1, dt * 18); continue; }   // (Kip) hangs under the thumb
    if (q.state === 'fall') { q.hz -= dt * 120; if (q.hz <= 0) { q.hz = 0; q.state = 'land'; q.actT = 0; H.addFx('dust', q.x, q.y - 1); } continue; }
    if (q.state === 'land') { if (q.actT > 0.45) landed(H, q); continue; }
    if (q.state === 'jump') {
      q.jt += dt / 0.28; const t = Math.min(1, q.jt);
      q.x = q.jx0 + (q.jx1 - q.jx0) * t; q.y = q.jy0 + (q.jy1 - q.jy0) * t; q.hz = Math.sin(t * Math.PI) * 6;
      if (t >= 1) { q.hz = 0; const f = q.then; q.then = null; q.state = 'rest'; f && f(); }
      continue;
    }
    if (q.state === 'walk') {
      const tgt = q.path[0];
      if (!tgt) { q.state = 'rest'; const f = q.after; q.after = null; if (f) f(); else { q.act = 'idle'; q.timer = 3; } continue; }
      const dx = tgt[0] - q.x, dy = tgt[1] - q.y, d = Math.hypot(dx, dy), st = q.speed * dt;
      if (d <= st) { q.x = tgt[0]; q.y = tgt[1]; q.path.shift(); } else { q.x += dx / d * st; q.y += dy / d * st; }
      if (Math.abs(dx) > 0.5) q.dir = dx > 0 ? 'right' : 'left';
      q.walkDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      continue;
    }
    if (q.state === 'out') { outside(H, q, dt); continue; }
    if (q.mine && q.kind === 'cat' && H.home && inTheWay(H, q) && q.state !== 'rest') continue;
    // resting
    q.timer -= dt;
    if (q.act === 'knock' && !q.knocked && q.actT > 1.6) knockOff(H, q);
    if (q.act === 'tailchase' && Math.floor(q.actT * 6) % 2 !== Math.floor((q.actT - dt) * 6) % 2) q.dir = q.dir === 'left' ? 'right' : 'left';
    if (q.kind === 'dog' && !q.bear && q.follow) followOwner(H, q);
    if (q.bear) BEAR.watch(H, q, dt);
    if (q.pile && (q.pile.state !== 'rest' || q.pile.act !== 'sleep')) { q.pile = null; q.sortY = null; q.timer = Math.min(q.timer, 1 + Math.random() * 2); }
    if (q.bitBy) continue;   // a home bit has it (the sock, the lap): bits.js lets it go
    stepAside(H, q);
    if (q.timer <= 0) think(H, q);
  }
  if (!H.petFx) H.petFx = [];
  for (const f of H.petFx) { f.age += dt; if (f.vy != null && f.y < f.y1) { f.vy += 160 * dt; f.y = Math.min(f.y1, f.y + f.vy * dt); } }
  H.petFx = H.petFx.filter(f => f.age < 8);
}
// never in somebody's way: a pet lying on the floor gets up and moves over for someone walking past
function stepAside(H, q) {
  if (q.perch && q.perch.up) return;
  if (q.act === 'block' || q.act === 'feet' || q.act === 'ondad' || q.act === 'lean' || q.pile) return;   // Bear: people squeeze by
  if (q.asideT && H.t - q.asideT < 1.5) return;
  for (const p of H.people) {
    if (p.state !== 'walk' || p.hidden) continue;
    const n = p.path[0]; if (!n) continue;
    const ahead = Math.hypot(p.x - q.x, p.y - q.y) < 10 || Math.hypot(n[0] - q.x, n[1] - q.y) < 7;
    if (!ahead) continue;
    q.asideT = H.t;
    const dx = n[0] - p.x, dy = n[1] - p.y, L = Math.hypot(dx, dy) || 1, s = Math.random() < .5 ? 1 : -1;
    const [cx, cy] = H.clampIn(q.x - dy / L * 10 * s, q.y + dx / L * 10 * s), [tx, ty] = fitIn(H, q, cx, cy);
    q.perch = null; q.path = Math.hypot(tx - cx, ty - cy) > 2 ? H.route(q.x, q.y, tx, ty) : [[tx, ty]]; q.state = 'walk'; q.speed = 40; const act = q.act; q.after = () => { q.state = 'rest'; q.act = act === 'sleep' ? 'sit' : act; q.timer = Math.max(q.timer, 3); };
    return;
  }
}
function ownerHere(H, q) { return H.people.find(p => q.owners.includes(p.id) && !p.hidden && !p.leaving && p.state !== 'held'); }
// a pile of sleeping dogs: the second, third and fourth lie down on the first
const PILE = [[6, -2], [-6, -1], [1, -4], [-3, 3]];
function pileOn(H, q, snap) {
  const lead = H.pets.find(o => o !== q && o.kind === 'dog' && !o.bear && o.state === 'rest' && o.act === 'sleep' && !(o.perch && o.perch.up) && !o.pile);
  if (!lead) return false;
  const n = H.pets.filter(o => o.pile === lead).length; if (n >= PILE.length) return false;
  const [dx, dy] = PILE[n], [x, y] = fitIn(H, q, lead.x + dx, lead.y + dy); q.pile = lead;
  const lie = () => { q.x = x; q.y = y; q.sortY = lead.y + 0.4 + (dy > 0 ? 0.2 : -0.1) + n * 0.01; q.act = 'sleep'; q.state = 'rest'; q.timer = 60 + Math.random() * 60; };
  if (snap) { q.perch = null; lie(); } else goPoint(H, q, x, y, 'sleep', 60, 30, lie);
  return true;
}
function think(H, q) {
  q.follow = false; q.target = null; q.pile = null; q.sortY = null;
  const night = isNight(H);
  if (night && q.kind === 'dog' && !q.bear && pileOn(H, q)) return;
  if (q.bear && BEAR.think(H, q, night)) return;
  if (q.kind === 'dog' && !night) {
    const o = ownerHere(H, q), r = Math.random();
    if (o) {
      const at = H.useOf(o);
      if (at === 'table' && o.state === 'act' && r < 0.7) { goPoint(H, q, o.x + (q.x < o.x ? -9 : 9), o.y + 6, 'beg', 6 + Math.random() * 4); return; }
      if (r < (q.bear ? 0 : 0.5)) { q.follow = true; goPoint(H, q, o.x + (Math.random() < .5 ? -10 : 10), o.y + 5, 'sit', 8 + Math.random() * 6); return; }
      if (r < 0.62) { q.state = 'rest'; q.act = 'tailchase'; q.actT = 0; q.timer = 2.5 + Math.random() * 1.5; return; }
      if (r < 0.7) { zoom(H, q); return; }
    } else if (r < 0.6) { const d = perches(H).find(p => p.kind === 'door'); if (d) { goTo(H, q, d, Math.random() < .5 ? 'sit' : 'sleep', 20 + Math.random() * 20); return; } }
  }
  const pool = choices(H, q, night);
  if (q.kind === 'cat' && !night && Math.random() < 0.15) {   // sitting on whatever somebody needs next
    const o = ownerHere(H, q), want = o && H.routineSpot(o.id), sp = want && H.spotFor(o, want, false);
    const p = sp && perches(H).find(z => z.spot === sp && !takenBy(H, q, z) && (!z.up || fitsAt(H, q, z.x, perchRoom(H, z))));
    if (p) { goTo(H, q, p, 'sit', 14); return; }
  }
  if (!pool.length) { q.timer = 6; q.act = pick(['idle', 'sit', q.kind === 'cat' ? 'wash' : 'sit']); return; }
  const c = weighted(pool);
  if (c.p === q.perch) { q.act = c.act; q.actT = 0; q.timer = 12 + Math.random() * 14; return; }
  goTo(H, q, c.p, c.act, night ? 60 + Math.random() * 60 : 14 + Math.random() * 18);
}
function followOwner(H, q) {
  const o = ownerHere(H, q); if (!o) { q.follow = false; return; }
  if (q.state === 'rest' && Math.hypot(o.x - q.x, o.y - q.y) > 26 && (!q.folT || H.t - q.folT > 1)) { q.folT = H.t; goPoint(H, q, o.x + (o.x > q.x ? -10 : 10), o.y + 5, 'sit', 6 + Math.random() * 4, 40); q.follow = true; }
}
function zoom(H, q) {
  const r = H.roomAt(q.x, q.y), pts = [];
  for (let i = 0; i < 4; i++) pts.push(fitIn(H, q, r.x + 8 + Math.random() * (r.w - 16), r.y + r.face + 6 + Math.random() * Math.max(4, r.h - r.face - 10)));
  q.perch = null; q.path = pts; q.state = 'walk'; q.speed = 70; q.act = 'zoom'; q.after = () => { q.state = 'rest'; q.act = 'happy'; q.actT = 0; q.timer = 2; };
}
// their person walked in: a dog loses it
function arrived(H, id) {
  for (const q of H.pets) {
    if (q.kind !== 'dog' || !q.owners.includes(id) || ['held', 'fall', 'land', 'out'].includes(q.state)) continue;
    if (q.bear) continue;   // Bear's too cool for this in front of you
    const p = H.people.find(z => z.id === id); if (!p) continue;
    goPoint(H, q, p.x, p.y - 8, 'happy', 3, 70); q.follow = true;
  }
}
function knockOff(H, q) {
  q.knocked = true; q.knockT = H.t; q.dir = 'down';
  const it = q.perch && q.perch.item; if (!it) return;
  const side = q.x > it.x + it.w / 2 ? 1 : -1, x = q.x + side * 5, floorY = it.y + it.h + 3;
  H.petFx.push({ k: pick(['cup', 'pen', 'spoon']), x, y: q.y - 3, y1: floorY, vy: -20, age: 0 });
}

// ---------------------------------------------------------------- the thumb
export function hit(H, x, y, best, bd) {
  if (!H.pets) return best;
  const r = 22 / H.v.z;
  let pb = null, pd = bd == null ? 1e9 : bd;
  for (const q of H.pets) {
    if (['fall', 'land', 'jump'].includes(q.state)) continue;
    const [w, h] = BOX[q.size], cx = q.x, cy = q.y - h / 2 - (q.hz || 0);
    const rx = Math.max(w / 2 + 3, r * 0.8), ry = Math.max(h / 2 + 3, r * 0.8), dx = Math.abs(x - cx), dy = Math.abs(y - cy);
    if (dx > rx || dy > ry) continue;
    const d = Math.hypot(dx / rx, dy / ry) * 1.05;   // a person standing right there wins a tie
    if (d < pd) { pd = d; pb = q; }
  }
  return pb || best;
}
export function lift(H, q, x, y) {
  if (q.bear) {   // too heavy, and he looks at you
    const L = bearLines('lifted'), t = L.length ? fillBear(pick(L)) : BEAR_LIFT;
    q.state = 'rest'; q.act = 'stare'; q.actT = 0; q.timer = 2.5; q.bubbles = []; q.bubble = { text: t, secs: Math.min(4.5, 1.8 + t.length * 0.04) };
    q.refused = true; return;
  }
  q.was = { perch: q.perch, act: q.act }; q.perch = null; q.state = 'held'; q.hx = x; q.hy = y; q.path = []; q.after = null; q.then = null; q.actT = 0; q.follow = false; q.hz = 0;
  q.liftFrom = { x: q.x, y: q.y, fx: x, fy: y }; if (H.holdClamp) { H.holdClamp(q, x, y); q.liftFrom.fx = q.hx; q.liftFrom.fy = q.hy; }   // (Kip) let go without moving: back where it was
  H.held = q;
  if (q.mine) { homeSay(H, q, 'lifted', true); return; }
  const o = ownerHere(H, q); if (o && !o.bubble && !o.bubbles.length && Math.random() < 0.6) { const l = ownerLine('lifted', q, o.id, H); if (l) H.say(o, l, 2.6); }
}
export function drop(H, q, x, y) {
  if (q.refused) { q.refused = false; return; }
  H.held = null;
  const off = H.holdOff ? H.holdOff(q) : 14, still = q.liftFrom && Math.hypot(x - q.liftFrom.fx, y - q.liftFrom.fy) * H.v.z < 10;   // (Kip) where the shadow is
  const [fx, fy] = landPet(H, q, x, y);
  q.x = fx; q.y = fy; q.state = 'fall'; q.hz = 6;
  q.wasOut = !still && y + off > H.bottom + 5;
  if (q.mine) { q.bubble = null; setTimeout(() => { if (H.pets.includes(q)) homeSay(H, q, 'putdown'); }, 900); }
  if (q.wasOut) { q.y = Math.max(fy, H.bottom + 10); }
}
function landed(H, q) {
  if (q.wasOut) { q.wasOut = false; goOut(H, q); return; }
  q.state = 'rest'; q.actT = 0;
  if (q.kind === 'cat') { q.act = 'grumpy'; q.timer = 1.6; q.after = null; }   // then off somewhere of its own choosing
  else { q.act = 'happy'; q.timer = 1.4; q.follow = !!ownerHere(H, q); }
}
// put outside: the cat sits at the door staring until it's let in, the dog thinks it's a walk
function goOut(H, q) {
  const f = H.plan.front.reduce((a, b) => (Math.abs(b.x - q.x) < Math.abs(a.x - q.x) ? b : a));
  q.outT = 0; q.front = f; q.state = 'out'; q.perch = null;
  if (q.kind === 'cat') { q.path = H.route(q.x, q.y, f.x + 6, H.bottom + 5 + 9); q.speed = 24; q.act = 'walk'; q.outPhase = 'go'; }
  else { q.outPhase = 'walk'; q.path = []; q.act = 'zoom'; }
  const o = ownerHere(H, q); if (o && !o.bubble && !o.bubbles.length) { const l = ownerLine('outside', q, o.id, H); if (l) H.say(o, l, 2.8); }
}
function outside(H, q, dt) {
  q.outT += dt;
  const f = q.front, yardY = H.bottom + 5 + 9;
  const walkStep = () => { const t = q.path[0]; if (!t) return true; const dx = t[0] - q.x, dy = t[1] - q.y, d = Math.hypot(dx, dy), st = q.speed * dt; if (d <= st) { q.x = t[0]; q.y = t[1]; q.path.shift(); } else { q.x += dx / d * st; q.y += dy / d * st; } if (Math.abs(dx) > .5) q.dir = dx > 0 ? 'right' : 'left'; return false; };
  if (q.kind === 'cat') {
    if (q.outPhase === 'go') { if (walkStep()) { q.outPhase = 'stare'; q.act = 'stare_door'; q.actT = 0; } return; }
    if (q.outPhase === 'stare') { if (q.outT > 14 || q.letIn) { q.letIn = false; comeIn(H, q); } return; }
    return;
  }
  // a dog: round the yard a few times, then back in to its person
  if (q.outPhase === 'walk') {
    if (walkStep()) {
      if (q.outT > 7) { comeIn(H, q); return; }
      const [x, y] = H.clampIn(10 + Math.random() * (H.ww - 20), yardY + Math.random() * 8);
      q.path = [[x, Math.max(yardY - 2, y)]]; q.speed = 64; q.act = 'zoom';
    }
  }
}
function comeIn(H, q) {
  q.state = 'rest'; q.act = 'walk';
  const f = q.front, [ix, iy] = fitIn(H, q, f.x, f.r.y + f.r.h - 8);
  q.path = [[f.x, H.bottom + T5 + 6], [f.x, H.bottom - 2], [ix, iy]]; q.state = 'walk'; q.speed = q.kind === 'cat' ? 30 : 46;
  q.after = () => { q.state = 'rest'; q.act = q.kind === 'cat' ? 'wash' : 'happy'; q.actT = 0; q.timer = 2.5; q.follow = q.kind === 'dog'; };
}
const T5 = 5;
export function poke(H, q) {
  if (q.state === 'out' && q.kind === 'cat') { q.letIn = true; return; }   // tap the cat on the step: let it in
  if (q.state !== 'rest') return;
  q.actT = 0;
  if (q.bear) { q.act = 'back_turned'; q.timer = 3; q.dir = q.dir === 'left' ? 'right' : 'left'; return; }
  if (q.kind === 'cat') { q.act = pick(['stare', 'grumpy', 'wash']); q.timer = 2.2; }
  else { q.act = 'happy'; q.timer = 1.8; }
  H.petFx.push({ k: 'heart', x: q.x, y: q.y - BOX[q.size][1] - 4, age: 0 });
}
export function react(H, id, anim) {
  const q = (H.pets || []).find(z => z.id === id || z.id === 'pet_' + String(id).replace(/^pet_/, ''));
  if (!q || ['held', 'fall', 'land', 'jump'].includes(q.state)) return false;
  if (anim === 'back_turned' && !q.bear) anim = 'grumpy';
  if (q.bear && anim === 'happy') anim = 'back_turned';   // he'll take your treat and still not like you
  const was = q.act; q.state = q.state === 'walk' ? 'rest' : q.state; q.path = q.state === 'rest' ? [] : q.path;
  q.act = anim; q.actT = 0; q.timer = anim === 'eat' ? 2.4 : 1.8; q.after = null; q.reactWas = was;
  if (anim === 'happy' || anim === 'eat') H.petFx.push({ k: 'heart', x: q.x, y: q.y - BOX[q.size][1] - 4, age: 0 });
  return true;
}
export const BEAR_LIFT = '*Too heavy. He looks at you.*';   // for Rook: Bear can't be lifted (wording from the plan)

// ---------------------------------------------------------------- Bear
// With the Baileys a baby: leans on Dez until she sits down, lies across Madi's feet while she watches TV, sits on Dad,
// stays next to Dani. With everybody else: back turned, a sigh, standing in a doorway a few seconds, the good spot on the
// couch. One low "boof" at a stranger on the lawn and they hurry. Never bites, lunges, chases or scares anyone.
const bearLines = (key, at) => { const b = (PMK.PM && PMK.PM.legends && PMK.PM.legends.baileys && PMK.PM.legends.baileys.bear) || {}; return [].concat(b[key] || []).filter(x => !at || !x || typeof x === 'string' || !x.at || x.at === 'any' || x.at === at).map(x => String(x && (x.line || x.text) || x || '')).filter(Boolean); };
const fillBear = l => { try { return PMK.fillPet ? PMK.fillPet(l, { name: 'Bear', sex: 'm', kind: 'dog' }) : l; } catch (e) { return l; } };
// one of Bear's lines over him now and then: Hannah's list while she's here (Kip's bearLine when it's there), else the one for the Bailey he's with, else the rest
function bearSays(H, q) {
  if (q.bubble || H.people.some(p => p.bubble)) return;
  if (q.saidT == null) { q.saidT = H.t - 12; return; }
  if (H.t - q.saidT < 26) return;
  const at = q.perch ? (q.perch.kind === 'sill' ? 'window' : q.perch.kind) : (q.act === 'block' ? 'door' : 'any');
  const w = q.with && String(q.with); let t = null;
  if (w && HANNAH.test(w) && typeof GM.bearLine === 'function') { const r = GM.bearLine(H.lotId, at); t = r && r.line; }
  if (!t) { const key = w && HANNAH.test(w) ? 'does_hannah' : w && isBailey(w) ? 'does_' + w.replace('lg_baileys_', '') : 'does'; let L = bearLines(key, at); if (!L.length) L = bearLines(key); if (L.length) t = fillBear(pick(L)); }
  if (!t) return; q.saidT = H.t; q.bubble = { text: t, secs: Math.min(4.5, 1.8 + t.length * 0.04) };
}
const BEAR = {
  strangers(H) { return H.people.filter(p => !isBailey(p.id) && !HANNAH.test(String(p.id)) && !p.hidden && !p.leaving && p.state !== 'held'); },
  baileys(H) { return H.people.filter(p => isBailey(p.id) && !p.hidden && !p.leaving && p.state !== 'held'); },
  watch(H, q, dt) {
    if (q.state === 'rest') bearSays(H, q);
    // a stranger near: turn his back on them (unless he's busy with one of his people)
    if (!['feet', 'ondad', 'lean', 'block', 'boof', 'wiggle', 'beside'].includes(q.act) || !q.with) {
      const s = BEAR.strangers(H).find(p => Math.hypot(p.x - q.x, p.y - q.y) < 44 && p.y < H.bottom);
      if (s) { if (q.act !== 'back_turned') { q.act = 'back_turned'; q.actT = 0; } q.dir = s.x > q.x ? 'left' : 'right'; }
      else if (q.act === 'back_turned' && q.actT > 3) q.act = 'sit';
    }
    // somebody who isn't a Bailey out on the lawn: one low boof from inside the door, and they go faster
    const out = H.people.find(p => p.outside && !isBailey(p.id) && !HANNAH.test(String(p.id)) && !p.boofed);
    if (out && q.state === 'rest' && q.act !== 'boof') {
      out.boofed = true; const d = perches(H).find(p => p.kind === 'door');
      const doBoof = () => { q.act = 'boof'; q.actT = 0; q.timer = 2; q.bubbles = []; q.bubble = { text: '*boof*', secs: 1.6 }; out.speed = (out.speed || 28) * 1.6; for (const k of ['speed']) if (out.path && out.path.length) out[k] = Math.max(out[k], 48); };
      if (d) goTo(H, q, d, 'sit', 2, 36, doBoof); else doBoof();
    }
    // Dez with Bear leaning on her sits down after a bit
    if (q.act === 'lean' && q.actT > 4 && q.with && !q.sat) {
      const dez = H.people.find(p => p.id === q.with); q.sat = true;
      if (dez && dez.state === 'act' && H.spotFor(dez, 'couch')) H.goDo(dez, 'couch');
    }
    // keep with the Bailey he's on
    if (q.with && ['feet', 'ondad', 'lean', 'beside', 'wiggle'].includes(q.act)) {
      const b = H.people.find(p => p.id === q.with);
      const sitting = b && b.state === 'act' && ['couch', 'tv', 'table'].includes(H.useOf(b));
      if (b && b.state === 'walk' && ['beside', 'lean', 'wiggle'].includes(q.act) && (!q.tagT || H.t - q.tagT > 1)) { q.tagT = H.t; const r0 = roomFor(H, b.x, b.y), side = !r0 || fitsAt(H, q, b.x + (q.x < b.x ? -9 : 9), r0) ? (q.x < b.x ? -1 : 1) : (q.x < b.x ? 1 : -1); goPoint(H, q, b.x + side * 9, b.y + 1, 'beside', 6 + Math.random() * 4, 40, () => { q.with = b.id; }); }
      else if (!b || b.state === 'held' || (b.state === 'walk' && !['beside', 'lean', 'wiggle'].includes(q.act)) || ((q.act === 'feet' || q.act === 'ondad') && !sitting)) { if (q.act === 'feet' || q.act === 'ondad') { const [x, y] = fitIn(H, q, q.x, q.y + 4); q.x = x; q.y = y; } q.with = null; q.sortY = null; q.act = 'sit'; q.timer = Math.min(q.timer, 0.5); }
      else if (q.act === 'feet' || q.act === 'ondad') { const pos = BEAR.on(H, b, q.act); q.x = pos[0]; q.y = pos[1]; q.sortY = pos[2]; }
    }
  },
  sortOf(H, p) { const sp = p.spot && H.spot(p.spot); if (sp && sp.sortY != null && (p.state === 'act' || p.state === 'wait')) return sp.sortY; return p.y + 0.5; },
  // across Madi's feet / on Dad's lap: where Bear is drawn, and drawn just after them
  on(H, b, act) {
    const sp = b.spot && H.spot(b.spot), by = sp && sp.drawY != null ? sp.drawY : b.y, s = BEAR.sortOf(H, b);
    // never over their face: on Dad he sits half on the cushion beside him, his head level with Dad's shoulder
    const bq = { look: 'bear' }, r = roomFor(H, b.x, b.y), side = sideIn(H, bq, b, 9);   // (Clover) the side with room for him
    return act === 'feet' ? [fitX(H, bq, b.x + 2, r), by + 7, s + 0.05] : [fitX(H, bq, b.x + side * 9, r), by + 7, s + 0.05];
  },
  think(H, q, night) {
    q.with = null; q.sortY = null; q.sat = false;
    if (night) return false;
    const S2 = BEAR.strangers(H).filter(p => p.y < H.bottom), B = BEAR.baileys(H), r = Math.random(), by = id => B.find(p => p.id === id);
    if (S2.length && r < 0.55) {
      const kind = Math.random();
      if (kind < 0.4 && H.doors.some(z => !z.back)) {   // a doorway, a few seconds (people squeeze by)
        const d = pick(H.doors.filter(z => !z.back)), [x, y] = d.v ? [d.x + 2, d.y] : [d.x, d.y + 3];
        goPoint(H, q, x, y, 'block', 4 + Math.random() * 3, 30, () => { q.x = x; q.y = y; q.dir = d.v ? 'right' : q.dir; }); return true;
      }
      if (kind < 0.7) { const c = perches(H).filter(p => p.kind === 'couch' && !takenBy(H, q, p) && fitsAt(H, q, p.x, perchRoom(H, p))); if (c.length) { goTo(H, q, pick(c), 'sit', 10 + Math.random() * 8); return true; } }
      const s = pick(S2); goPoint(H, q, s.x + (Math.random() < .5 ? -16 : 16), s.y + 4, 'back_turned', 6 + Math.random() * 4); return true;
    }
    // Hannah's here: he gets up, goes straight to her, wiggles, leans on her and follows her about
    const han = H.people.find(p => HANNAH.test(String(p.id)) && !p.hidden && !p.leaving && p.state !== 'held');
    if (han && (!q.metHannah || Math.random() < 0.6)) {
      const first = !q.metHannah; q.metHannah = true;
      const side = sideIn(H, q, han, 9);
      goPoint(H, q, han.x + side * 9, han.y + 1, first ? 'wiggle' : (Math.random() < 0.5 ? 'lean' : 'beside'), first ? 2.4 : 8 + Math.random() * 6, first ? 56 : 34, () => { q.with = han.id; q.dir = side > 0 ? 'left' : 'right'; });
      return true;
    }
    const opts = [];
    const madi = by('lg_baileys_madi'), kelly = by('lg_baileys_kelly'), dez = by('lg_baileys_dez'), dani = by('lg_baileys_dani');
    // only on a real couch, with nothing standing in front of it (a TV, a table) that would hide him
    const onCouch = p => { const sp = p.spot && H.spot(p.spot), it = sp && sp.item; return !!it && /couch|futon|sofa|recliner|armchair|loveseat/.test(String(it.k) + ' ' + String(it.hk || '')) && !/table|bench/.test(String(it.k) + ' ' + String(it.hk || '')); };
    const clearFront = p => { const s = BEAR.sortOf(H, p); return !H.plan.items.some(it => it.layer === 'solid' && !it.on && it.sort > s + 0.5 && it.x < p.x + 10 && it.x + it.w > p.x - 10 && it.y < p.y + 9 && it.y + it.h > p.y + 1); };
    const seated = p => p && p.state === 'act' && ['couch', 'tv'].includes(H.useOf(p)) && onCouch(p) && clearFront(p);
    if (madi && seated(madi) && H.useOf(madi) === 'tv') opts.push(['feet', madi, 5]); else if (madi && seated(madi)) opts.push(['feet', madi, 2]);
    if (seated(kelly)) opts.push(['ondad', kelly, 3]);
    if (dez && dez.state === 'act' && !['couch', 'tv', 'bed'].includes(H.useOf(dez))) opts.push(['lean', dez, 2]);
    if (dani && dani.state !== 'walk') opts.push(['beside', dani, 3]);
    if (!opts.length || Math.random() < 0.25) return false;
    let t = 0; for (const o of opts) t += o[2]; let x = Math.random() * t, c = opts[0]; for (const o of opts) { x -= o[2]; if (x <= 0) { c = o; break; } }
    const [act, b] = c;
    if (act === 'feet' || act === 'ondad') {
      goPoint(H, q, b.x + 10, b.y + 8, act === 'feet' ? 'sleep' : 'sit', 20 + Math.random() * 20, 34, () => { q.act = act; q.timer = 20 + Math.random() * 25; q.with = b.id; const p2 = BEAR.on(H, b, act); q.x = p2[0]; q.y = p2[1]; q.sortY = p2[2]; });
      return true;
    }
    const side = sideIn(H, q, b, 9);
    goPoint(H, q, b.x + side * 9, b.y + 1, act, 8 + Math.random() * 8, 32, () => { q.with = b.id; q.dir = side > 0 ? 'left' : 'right'; });
    return true;
  },
};

// ---------------------------------------------------------------- drawing
const sortOf = (H, q) => q.sortY != null && q.state === 'rest' ? q.sortY : q.perch && q.state === 'rest' && (q.perch.up || q.perch.kind === 'petbed') ? q.perch.sort : q.y + 0.4;
export function sortItems(H, ctx, items) {
  if (!H.pets) return;
  for (const q of H.pets) if (q.state !== 'held') items.push({ y: sortOf(H, q), f: () => drawPet(H, ctx, q) });
  for (const f of H.petFx || []) items.push({ y: f.y1 != null ? f.y1 - 0.2 : f.y + 40, f: () => drawPetFx(H, ctx, f) });
}
export function drawHeld(H, ctx) { if (H.pets) for (const q of H.pets) if (q.state === 'held') drawPet(H, ctx, q); }
function animOf(H, q) {
  if (q.state === 'held') return q.kind === 'cat' ? 'held' : 'held';
  if (q.state === 'fall' || q.state === 'land') return 'land';
  if (q.state === 'jump') return 'walk';
  if (q.state === 'walk' || (q.state === 'out' && q.path && q.path.length)) return q.act === 'zoom' ? 'zoom' : 'walk';
  const a = q.act;
  if (a === 'feet') return 'sleep';
  if (a === 'ondad' || a === 'beside') return 'sit';
  if (a === 'wiggle') return 'wiggle';
  if (a === 'stare_out' || a === 'stare_door' || a === 'stare') return q.state === 'out' || a !== 'stare' ? 'back' : 'stare';
  if (a === 'knock') return q.knocked ? 'stare' : 'knock';
  return a || 'idle';
}
// Mabel's frames when they're in: <look>_<anim>, walk as walk_<dir>
function sheetFrame(q, anim, t) {
  const sh = SP.pets; if (!sh || !sh.anims) return null;
  const tries = anim === 'walk' || anim === 'zoom' ? [q.look + '_' + (anim === 'zoom' ? 'zoom' : 'walk_' + (q.walkDir || q.dir)), q.look + '_walk_' + q.dir]
    : anim === 'back' ? [q.look + '_back_turned', q.look + '_stare', q.look + '_sit'] : anim === 'knock' ? [q.look + '_knock'] : [q.look + '_' + anim, q.look + '_idle'];
  for (const n of tries) { const a = sh.anims[n]; if (a) { let i = Math.floor(t * (a.fps || 4)); i = a.loop === false ? Math.min(i, a.frames.length - 1) : i % a.frames.length; return [sh, sh.frames[a.frames[i]], /_walk_(left|right|up|down)$/.test(n)]; } }
  return null;
}
export function drawPet(H, ctx, q) {
  const anim = animOf(H, q), still = uk.still && uk.still(), t = still ? 0 : q.actT;
  const lift = q.state === 'held' ? 4 + Math.sin(H.t * 8) * 0.8 : (q.hz || 0);
  let x = Math.round(q.x), y = Math.round(q.y - lift);
  if (anim === 'happy' && !still) y -= Math.abs(Math.sin(q.actT * 9)) * 2 | 0;
  if (anim === 'wiggle' && !still && !(SP.pets && SP.pets.anims && SP.pets.anims[q.look + '_wiggle'])) x += Math.floor(q.actT * 10) % 2 ? 1 : -1;
  // shadow
  if (!(q.perch && q.perch.up && q.state === 'rest')) {
    const w = BOX[q.size][0] / 2, hd = q.state === 'held'; ctx.fillStyle = `rgba(43,35,64,${hd ? '0.34' : Math.max(0.08, 0.26 - lift * 0.02).toFixed(3)})`;   // (Kip) held: a clear shadow where it'll land
    let shx = q.x, shy = q.y; if (q.state === 'held' && H.landAt) [shx, shy] = landPet(H, q, q.hx, q.hy);   // (Kip) the shadow is where it'll land
    ctx.beginPath(); ctx.ellipse(Math.round(shx), Math.round(shy) + 0.5, hd ? Math.max(2, w) : Math.max(2, w - lift * 0.2), 1.6, 0, 0, 7); ctx.fill();
  }
  // under a back-wall doorway: cut off at the lintel like people
  const d = q.state !== 'held' && H.doors.find(d => !d.v && Math.abs(q.x - d.x) < 8 && q.y > d.Lo.y + 1 && q.y < d.Lo.y + d.Lo.face + 2);
  if (d) { ctx.save(); ctx.beginPath(); ctx.rect(d.x0 - 6, d.Lo.y + 1, 28, 80); ctx.rect(-500, d.Lo.y + d.Lo.face, 3000, 80); ctx.clip(); }
  const flip = q.dir === 'left';
  const sf = sheetFrame(q, anim, t);
  if (sf && sf[1]) { const [sh, r, dirFrame] = sf; ctx.save(); ctx.translate(x, 0); if (flip && !dirFrame) ctx.scale(-1, 1); ctx.drawImage(sh.img, r[0], r[1], r[2], r[3], -Math.round(r[2] / 2), y - r[3] + 1, r[2], r[3]); ctx.restore(); }
  else { const c = standIn(q.look, anim, still ? 0 : Math.floor(t * (anim === 'zoom' ? 10 : anim === 'walk' ? 6 : 2)) % 2); ctx.save(); ctx.translate(x, 0); if (flip) ctx.scale(-1, 1); ctx.drawImage(c, -13, y - 17); ctx.restore(); }
  if (d) ctx.restore();
  if (anim === 'sleep' && q.state === 'rest') { const fx = SP.fx && SP.fx.frames.fx_zzz; if (fx && Math.floor(H.t * 1.2) % 3 === 0) { ctx.globalAlpha = 0.8; ctx.drawImage(SP.fx.img, fx[0], fx[1], fx[2], fx[3], x + 3, y - BOX[q.size][1] - 8, fx[2] * 0.7, fx[3] * 0.7); ctx.globalAlpha = 1; } }
  const [w, h] = BOX[q.size]; q.hit = [x - w / 2, y - h, x + w / 2, y + 1];
}
function drawPetFx(H, ctx, f) {
  const a = f.age > 6 ? Math.max(0, 1 - (f.age - 6) / 2) : 1; if (a <= 0) return;
  ctx.globalAlpha = a;
  if (f.k === 'heart') { const y = Math.round(f.y - f.age * 8); ctx.fillStyle = '#e0457b'; ctx.fillRect(f.x - 2, y, 2, 1); ctx.fillRect(f.x + 1, y, 2, 1); ctx.fillRect(f.x - 2, y + 1, 5, 1); ctx.fillRect(f.x - 1, y + 2, 3, 1); ctx.fillRect(f.x, y + 3, 1, 1); if (f.age > 1.2) f.age = 99; }
  else { const c = f.k === 'cup' ? '#f2efe8' : f.k === 'pen' ? '#3b5bd6' : '#c8c8d0'; ctx.fillStyle = '#2b2340'; ctx.fillRect(f.x - 2, f.y - 2, f.k === 'cup' ? 4 : 5, 3); ctx.fillStyle = c; ctx.fillRect(f.x - 1, f.y - 1, f.k === 'cup' ? 2 : 3, 1); }
  ctx.globalAlpha = 1;
}
// pets' bubbles (Bear's boof, the can't-lift look): screen space, after the people's
export function drawScreen(H, ctx) {
  if (!H.pets) return;
  const v = H.v, k = v.dpr;
  for (const q of H.pets) {
    if (!q.bubble) continue;
    const [sx, sy] = v.ws(q.x, q.y - BOX[q.size][1] - 4), [, fy] = v.ws(q.x, q.y + 2);
    const tx = q.bubble.text.trim(), act = /^\*[^*]+\*$/.test(tx), txt = act ? tx.slice(1, -1) : tx;
    if (q.state === 'held' && H.heldBubble) { H.heldBubble(ctx, q.x, q.y + 2, q.y - BOX[q.size][1] - 4, txt, k, act ? { size: 19, maxW: 165, bg: '#ece6f6', color: '#5a4f74' } : { size: 19, maxW: 165 }); continue; }   // (Kip) not under the thumb
    drawBubble(ctx, sx * k, sy * k, txt, k, act ? { size: 19, maxW: 165, below: fy * k, bg: '#ece6f6', color: '#5a4f74' } : { size: 19, maxW: 165, below: fy * k });
  }
}

// ---------------------------------------------------------------- stand-in pixel pets (until Mabel's sheet is in)
const PAL = {
  cat_calico: { b: '#efe8dc', p: '#d9853b', q: '#2b2622', n: '#e7a0a8' }, cat_black: { b: '#2d2833', e: '#e8d24a', n: '#5a4a55' }, cat_gray: { b: '#8b8b97', p: '#6d6d79', n: '#e7a0a8' },
  cat_orange: { b: '#e08a3c', p: '#c56f28', n: '#e7a0a8' }, cat_white: { b: '#efece6', n: '#e7a0a8' }, cat_tuxedo: { b: '#2b2630', w: '#f1eee8', n: '#5a4a55' },
  cat_siamese: { b: '#e8dcc4', pt: '#5a4636', e: '#4a8ad8', n: '#5a4636' }, cat_brown: { b: '#7a5638', p: '#5e4029', n: '#d58a8f' },
  hannah_cat: { b: '#5a4a3a', p: '#2b2420', o: '#d98a3e', w: '#f2eee6', n: '#ec9aa8' },
  dog_small_tan: { b: '#c9a26a' }, dog_small_white: { b: '#eeeae2', ear: '#d8cfc0' }, dog_small_black: { b: '#2e2a30', e: '#c9a26a' }, dog_small_brown: { b: '#7a5232' },
  dog_mid_gold: { b: '#d8a948' }, dog_mid_black: { b: '#2e2a30', e: '#c9a26a' }, dog_mid_brown: { b: '#7a5232' }, dog_mid_spotted: { b: '#eeeae2', p: '#2e2a30' },
  dog_big_gray: { b: '#8d8f98', ear: '#6c6e78' }, dog_big_brown: { b: '#7a5232', ear: '#5b3c22' },
  bear: { b: '#c89d62', mz: '#26201c', ear: '#26201c', w: '#f1ece2', col: '#2f5a3a', tag: '#e6c34a', e: '#5a3a22' },
};
const SCACHE = {};
function standIn(look, anim, f) {
  const key = look + '|' + anim + '|' + f; if (SCACHE[key]) return SCACHE[key];
  const c = document.createElement('canvas'); c.width = 26; c.height = 18;
  const x = c.getContext('2d'), P = PAL[look] || PAL.cat_gray, cat = /cat/.test(look), sz = SIZE(look), [W, Hh] = BOX[sz];
  const R = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const INK = '#2b2340', ox = 13, base = 17;   // feet at (13, 17)
  const bw = W - (cat ? 4 : 5), bh = Math.round(Hh * 0.42), hw = cat ? 4 : Math.max(4, Math.round(W * 0.3)), hh = cat ? 4 : Math.round(Hh * 0.45), leg = Math.max(2, Hh - bh - 2 - (cat ? 0 : 1));
  const body = (bx, by, w, h) => { R(bx - 1, by - 1, w + 2, h + 2, INK); R(bx, by, w, h, P.b); if (P.p) for (let i = 0; i < w; i += 3) R(bx + i, by, 1, Math.min(2, h), P.p); if (P.o) R(bx + 1, by + 1, 2, 1, P.o), R(bx + w - 3, by, 2, 1, P.o); if (P.q) R(bx + w - 4, by + 1, 2, 1, P.q); if (P.w) R(bx + Math.round(w * 0.7), by + h - 1, Math.max(2, Math.round(w * 0.3)), 1, P.w); };
  const head = (hx, hy, front) => {
    R(hx - 1, hy - 1, hw + 2, hh + 2, INK); R(hx, hy, hw, hh, P.b);
    const ear = P.ear || (cat ? P.b : P.b);
    if (cat) { R(hx - 1, hy - 2, 2, 2, INK); R(hx + hw - 1, hy - 2, 2, 2, INK); R(hx, hy - 1, 1, 1, ear); R(hx + hw - 1, hy - 1, 1, 1, ear); }
    else if (look === 'bear') { R(hx - 1, hy, 2, hh - 1, P.ear); R(hx + hw - 1, hy, 2, hh - 1, P.ear); }
    else R(front ? hx - 1 : hx, hy, 2, Math.max(2, hh - 2), P.ear ? P.ear : shade(P.b));
    if (P.pt) R(hx + 1, hy + hh - 2, hw - 2, 2, P.pt);
    if (P.w && look !== 'bear') R(hx + Math.floor(hw / 2), hy + 1, 1, hh - 1, P.w);
    if (front) {   // eyes and nose, facing you
      R(hx + 1, hy + 1, 1, 1, P.e || INK); R(hx + hw - 2, hy + 1, 1, 1, P.e || INK);
      if (look === 'bear') { R(hx + 1, hy + hh - 3, hw - 2, 3, P.mz); R(hx + Math.floor(hw / 2) - 1, hy + hh - 3, 2, 1, INK); R(hx + 1, hy + 2, 1, 1, P.e); R(hx + hw - 2, hy + 2, 1, 1, P.e); }
      else R(hx + Math.floor(hw / 2) - (hw % 2 ? 0 : 1), hy + hh - 2, hw % 2 ? 1 : 2, 1, P.n || INK);
    } else {   // side: eye + nose at the front (right)
      R(hx + hw - 2, hy + 1, 1, 1, P.e || INK);
      if (look === 'bear') { R(hx + hw - 2, hy + hh - 3, 3, 3, P.mz); R(hx + hw, hy + hh - 3, 1, 1, INK); R(hx + hw - 3, hy + 1, 1, 1, P.e); }
      else R(hx + hw, hy + hh - 2, 1, 1, P.n || INK);
    }
  };
  const legs = (bx, by, w, step) => { const l = leg; const xs = [bx, bx + 2, bx + w - 3, bx + w - 1]; xs.forEach((lx, i) => { const off = step && (i % 2 === f) ? -1 : 0; R(lx, by, 1, l + off, INK); }); };
  const tail = (tx, ty, up) => { if (cat) { R(tx, ty - (up ? 4 : 1), 1, up ? 4 : 2, INK); R(tx - 1, ty - (up ? 5 : 1), 1, 1, INK); } else { R(tx, ty - (up ? 2 : 0), 2, 1, INK); } };
  const collar = (hx, hy) => { if (P.col) { R(hx, hy + hh, hw, 1, P.col); R(hx + hw - 2, hy + hh + 1, 1, 1, P.tag); } };
  const bx = ox - Math.floor(bw / 2) - 1, by = base - leg - bh;
  if (anim === 'sleep' || anim === 'feet') {
    const w = bw + 2, h = Math.max(3, bh), sx = ox - Math.floor(w / 2), sy = base - h;
    R(sx - 1, sy - 1, w + 2, h + 2, INK); R(sx, sy, w, h, P.b); if (P.p) for (let i = 1; i < w; i += 3) R(sx + i, sy, 1, 1, P.p); if (P.o) R(sx + 2, sy, 2, 1, P.o);
    R(sx + w - hw + 1, sy - 1, hw - 1, h, P.b); R(sx + w - 2, sy + 1, 1, 1, INK); if (P.mz) R(sx + w - 2, sy + h - 2, 2, 2, P.mz); if (P.col) R(sx + w - hw, sy + h - 1, hw - 1, 1, P.col);
    if (cat) R(sx, sy + h - 1, w - 2, 1, shade(P.b));
  } else if (anim === 'sit' || anim === 'beg' || anim === 'stare' || anim === 'grumpy' || anim === 'wash' || anim === 'back' || anim === 'back_turned' || anim === 'lean' || anim === 'boof' || anim === 'knock') {
    const front = anim === 'stare' || anim === 'knock' || anim === 'boof', back = anim === 'back' || anim === 'back_turned';
    const w = Math.max(5, Math.round(bw * 0.55)), h = bh + leg + (anim === 'beg' ? 2 : 0), sx = ox - Math.floor(w / 2), sy = base - h;
    R(sx - 1, sy - 1, w + 2, h + 2, INK); R(sx, sy, w, h, P.b); if (P.p) for (let i = 0; i < h; i += 2) R(sx, sy + i, w, 1, P.p), R(sx + 1, sy + i, w - 2, 1, P.b);
    if (P.w && !back) R(sx + 1, sy + 1, w - 2, Math.max(2, Math.round(h * (look === 'bear' ? 0.35 : 0.6))), P.w);
    if (P.o) R(sx + w - 2, sy + 1, 2, 2, P.o);
    const hx = ox - Math.floor(hw / 2), hy = sy - hh + 1 - (anim === 'beg' ? 1 : 0);
    if (back) { R(hx - 1, hy - 1, hw + 2, hh + 2, INK); R(hx, hy, hw, hh, P.b); if (cat) { R(hx - 1, hy - 2, 2, 2, INK); R(hx + hw - 1, hy - 2, 2, 2, INK); } else R(hx - 1, hy, 1, hh - 1, P.ear || shade(P.b)), R(hx + hw, hy, 1, hh - 1, P.ear || shade(P.b)); tail(ox + Math.floor(w / 2) + 1, base, true); if (P.col) R(hx, hy + hh, hw, 1, P.col); }
    else { head(hx, hy, true); collar(hx, hy); if (anim === 'grumpy' && cat) R(hx - 1, hy - 2, hw + 2, 1, INK); if (anim === 'wash') R(hx + hw - 1, hy + hh - 1, 2, 2, P.b), R(hx + hw + 1, hy + hh - 1, 1, 2, INK); if (anim === 'knock') R(sx + w + 1, sy + 1, 3, 1, INK), R(sx + w + 3, sy + 1, 1, 1, P.b); if (anim === 'boof') R(hx + 1, hy + hh, hw - 2, 1, '#7a2a2a'); }
    if (anim === 'beg') { R(sx - 1, sy + 2, 2, 1, INK); R(sx + w - 1, sy + 2, 2, 1, INK); }
    if (anim === 'lean') { /* leaning: the whole dog tipped 1 px */ }
  } else if (anim === 'held') {
    // long and not helping (cats), paddling (dogs)
    const w = Math.max(4, hw), h = cat ? bw + 3 : Math.round(bw * 0.8), sx = ox - Math.floor(w / 2), sy = base - h - 1;
    R(sx - 1, sy - 1, w + 2, h + 2, INK); R(sx, sy, w, h, P.b); if (P.w) R(sx + 1, sy + 2, w - 2, h - 4, P.w); if (P.p) for (let i = 0; i < h; i += 3) R(sx, sy + i, w, 1, P.p);
    head(ox - Math.floor(hw / 2), sy - hh + 1, true);
    if (cat) { R(sx, base - 1, 1, 2, INK); R(sx + w - 1, base - 1, 1, 2, INK); R(ox, base, 1, 1, INK); }
    else { const p = f ? 1 : 0; R(sx - 2, sy + 2 + p, 2, 1, INK); R(sx + w, sy + 3 - p, 2, 1, INK); R(sx - 1, base - 2 - p, 1, 2, INK); R(sx + w, base - 3 + p, 1, 2, INK); }
  } else if (anim === 'stretch') {
    const w = bw + 1, sx = ox - Math.floor(w / 2) - 1;
    R(sx - 1, base - bh - leg, w + 2, bh + 1, INK); R(sx, base - bh - leg + 1, w, bh - 1, P.b);
    head(sx + w - 1, base - hh - 1, false); legs(sx, base - leg + 1, w, false); tail(sx - 1, base - bh - leg, true);
  } else {   // idle / walk / zoom / happy / tailchase / land / block / eat
    body(bx, by, bw, bh);
    const hx = bx + bw - 1, hy = by - hh + 2;
    head(hx, hy, false); collar(hx, hy);
    legs(bx, by + bh, bw, anim === 'walk' || anim === 'zoom' || anim === 'tailchase');
    tail(bx - 1, by + 1, anim === 'happy' || anim === 'zoom' || anim === 'tailchase' || cat);
    if (anim === 'land') R(bx - 2, base, bw + 4, 1, 'rgba(43,35,64,.35)');
  }
  return (SCACHE[key] = c);
}
function shade(hex) { const n = parseInt(hex.slice(1), 16), k = 0.78; return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * k).toString(16).padStart(2, '0')).join(''); }

// ---------------------------------------------------------------- the home bits (bits.js): the pet goes where a bit needs it
// (the sock, the lap, the vacuum's a game), then it's its own again. Never scared, never hurt.
export function bitGo(H, q, x, y, act, secs, speed, then) { q.follow = false; q.pile = null; q.sortY = null; q.hz = 0; goPoint(H, q, x, y, act, secs, speed, then); }
export function bitZoom(H, q) { if (q.state !== 'rest' || q.bitBy || q.bear || (q.perch && q.perch.up)) return; q.follow = false; zoom(H, q); }
// on their lap: drawn up on the seat, curled up
export function bitLap(H, q, p) {
  const sp = p.spot && H.spot(p.spot), base = sp && sp.drawY != null ? sp.drawY : p.y;
  q.x = fitX(H, q, p.x + (q.x < p.x ? -4 : 4), roomFor(H, p.x, p.y)); q.y = p.y; q.hz = (p.y - base) + 2;   // curled on their knees, not over their face q.state = 'rest'; q.act = 'sleep'; q.actT = 0; q.timer = 99; q.perch = null;
  q.sortY = (sp && sp.sortY != null ? sp.sortY : p.y + 0.5) + 0.1;
}
export function bitFree(H, q) {
  q.sortY = null;
  if (q.state === 'rest' && q.hz > 0) { const [x, y] = fitIn(H, q, q.x + (q.dir === 'left' ? -9 : 9), q.y + 5); q.hz = 0; jump(q, x, y, () => { q.act = 'happy'; q.actT = 0; q.timer = 2; }); return; }
  if (q.state === 'rest') q.timer = Math.min(q.timer, 1 + Math.random() * 2);
}
