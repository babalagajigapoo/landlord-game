// Inside a house: roof off, a floor plan per house (data/floorplans.json, Mabel's kit),
// tenants living their routines, and picking them up. At home (Grandma's basement) the movable things come from
// S.home and decorate.js (Clover); speech comes from Kip's engine when it's there (D.speech.mutter / homeTalk).
import { View } from './camera.js';
import * as G from './game.js';
import { D, S, cast, tdef, tenantsIn, problemsAt, CUSS } from './game.js';
import { drawBubble, INK, wrap, FONT } from './pixel.js';
import { SP, animFrame, hasAnim, drawPersonFrame, drawFx, fxAnim, drawKit, drawKitTint, tintedKit, kitSize, tileKit, drawHome, tileHome, homeHas, homeSize } from './sprites.js';
import * as FU from './furnish.js';
import * as PMK from './peoplemaker.js';
import * as DE from './decorate.js';
import { sky } from './mapview.js';
import { WalkGrid } from './walkgrid.js';
import * as ME from './me.js';
import * as uk from './uikit.js';
import * as PETS from './pets.js';
import * as FR from './friendhouse.js';
import * as BITS from './bits.js';
import { nudity } from './edition.js';
import * as PP from './fix/probpics.js';   // the eleven new problems' pictures (Kip)
import { atWork, dayUse, nightState, rules as bizRules } from './biz/own.js';   // on shift = not at home (Patty)
import * as UT from './biz/uptalk.js';
import * as FX from './fix/fixup.js';   // who's locked out (Fern)

const F = 28, T = 5;          // back wall face height, wall-top thickness
const OX = 12, OY0 = 18;      // interior (0,0) in world space (room for the roof edge and yard)

const ANIM_USE = { snack: 'fridge', nap: 'bed', watch_tv: 'tv', cook: 'stove', sit: 'couch' };
const SIDE_TRIPS = ['fridge', 'toilet', 'window', 'sink', 'couch', 'fridge', 'toilet', 'table'];
const ACT = { shower: 'shower', toilet: 'toilet', stove: 'cook', sink: 'cook', fridge: 'fridge', table: 'sit', couch: 'sit', tv: 'sit', bed: 'sleep', window: 'back', door: 'idle', desk: 'sit', drums: 'sit', tarot: 'sit', washer: 'back', dryer: 'back', mirror: 'back', stairs: 'idle', coffee: 'cook', heater: 'cook', plant: 'back' };
// you, at home: what you say (picked up, dropped, poked) and what using things does
const WALKIN = {
  dot: ["I'M IN HERE.", "DO YOU MIND.", "THERE'S A LOCK ON THAT DOOR. I THOUGHT I USED IT."],
  gerald: ["Oh! Somebody's in here. It's me.", "I won't be long. Well, I might be.", "Sorry, it's occupied. Is it urgent?"],
  roni: ["im in here. sorry", "um. can you shut the door", "hi. one minute, ill be right out"],
  lonnie: ["oh hey! im in here 🚽", "be out in a sec, do you need in?", "hang on hang on, somebodys in here"],
  feather: ["im in here", "can you not", "youre letting the heat out"]
};
const WALKIN_ANY = ["Hey! I'm in here!", "Just a minute!", "Sorry, somebody's in here!"];
const ME_HELD = [
  "Hey! Hey, hey, hey!", "Hang on, I had something in my hand.", "Okay, I'm up. What am I looking at?",
  "Can you put me down by the couch?", "Oh, that's where the remote went.", "I was on my way to do something.",
  "Is this how it is for everybody else?", "Watch the lamp! Watch the lamp!", "Don't swing me, I just ate.",
  "I'm not ticklish. Okay, I am, quit it.", "There's a lot of dust up here.", "I didn't lock the front door, did I?",
  "Whoa! Say something first next time.", "You could've just asked me to move.", "What the hell? Put me down!"
];
const ME_HELD_WET = [
  "WTF! I was in the shower!", "The water's still running!", "I've got soap in my eyes!", "Put me back! Put me back!",
  "I'm dripping on everything!", "I'd only just got it warm!", "Can this wait five minutes?", "It's freezing out here!"
];
const ME_DROP = [
  "Ow. Okay.", "I'm fine. I think I'm fine.", "That's not where I was.", "Now I forget what I was doing.",
  "You let go!", "I landed on my keys.", "Give me a second.", "This floor's harder than it looks.",
  "Well, I'm awake now.", "Did anybody see that?", "Next time set me down by the fridge.", "Hey, I found a quarter.",
  "You could've gone a little lower first.", "I'm going to feel that tomorrow.", "Where'd my other shoe go?"
];
const ME_POKE = [
  "What? I'm just standing here.", "What did I come in here for?", "Did I leave the stove on?",
  "I was going to call somebody. Who was it?", "Is there something on my back?", "I should do the dishes.",
  "I've got a key here, and I don't know what it opens.", "Do you smell something?", "Hold on, I'm adding something up.",
  "I'm going. I'm going in a minute.", "What day is the trash?", "That light's been buzzing all day.",
  "I'm thinking about lunch.", "Yeah? What is it?", "I had a list. It was in this pocket."
];
const GRANDMA_HOLLER = [
  "Honey? Is that you down there?", "Did you eat? There's a plate up here!", "Wipe your feet, I just did those steps!",
  "Don't touch the thermostat, honey!", "Have you got my good scissors?", "Bring the big pot up when you come!",
  "What was that? Did something fall?", "Turn that light off if you're not using it!",
  "There's a man on the phone about a roof! Are you home?", "Who left the dryer open?"
];
const GRANDMA_WASHER = ["Is that the washer?", "My pictures are rattling, honey!", "What have you got in there, boots?"];
const GRANDMA_DRUMS = ["What is that racket?", "Honey! I'm on the phone!", "Is somebody at the door?"];
const ME_USE = {
  couch: ["I'm only sitting down for a minute.", "There's a spring over on this side.", "I found a sock in here.", "I could sleep right here.", "Somebody ate crackers on this."],
  tv: ["I've seen this one. He's in the trunk.", "Who's that? Was she in it before?", "It's just the weather, but I'll watch it.", "I'm only watching till the commercial.", "Where'd I put the remote?"],
  fridge: ["I was getting hungry anyway.", "This was for tomorrow, but okay.", "I'm just going to eat it cold.", "How long has this been open?", "I thought I had more milk than that."],
  stove: ["It's a little burnt on one side.", "I should've put the lid on.", "That's supper, I guess.", "It smells better than it looks.", "I forgot the salt."],
  toilet: ["Can you give me a minute?", "Somebody's in here!", "Where's the other roll?", "I brought something to read.", "Is the door shut?"],
  shower: ["It takes a while to get warm.", "Who used up all the hot water?", "I can't hear you, the water's on!", "That's cold! Okay, now it's hot.", "I don't know the words to this part."],
  washer: ["I think there was a pen in there.", "It's walking again.", "Did I put the soap in?", "I forgot to check the pockets.", "It didn't sound like that before."],
  dryer: ["They're still damp. One more time around.", "There's only one of these. Where's the other one?", "Ooh, that's warm.", "I should fold these. I'm not going to.", "That's a lot of lint."],
  stairs: ["I'd better knock first.", "Something smells good up there.", "I'm not going up there in these shoes.", "Is she still up?", "One of these steps is loose."],
  coffee: ["Oh, that's good.", "It's hot! It's hot. It's fine.", "I made it too strong again.", "I'll just have the one.", "I think I used this cup yesterday."],
  heater: ["I'm not moving from here.", "It smells like dust when it starts up.", "My socks are almost dry.", "I'm going to stand here till my hands work.", "I should turn it off before I go out."],
  plant: ["You could use some water.", "There's a new leaf on it.", "I think I gave it too much.", "It was leaning, so I turned it around.", "When did I last do this?"],
  sink: ["That's good enough.", "Is this the soap, or the other soap?", "I'll dry my hands on my pants.", "The hot comes out cold first.", "There's a spoon down there."],
  drums: ["Sorry! I'll keep it down!", "I only know the one song.", "I had it, and then I lost it.", "Was that loud? That felt loud.", "One, two, three, four!"]
};
const ME_LOOK = {
  water_heater: ["It's always made that noise.", "It's warm if you stand right here.", "I don't know what that valve does."],
  boxes_stack: ["I'll unpack these this weekend.", "So that's where my coat went.", "I don't even know what's in the bottom one."],
  trash_can: ["I should take that out.", "It's not full. I can push it down.", "So that's what I've been smelling."],
  plant: ["It needs a little water.", "That leaf wasn't brown yesterday.", "I said I'd water it, and I will."],
  laundry_pile: ["I think those are the clean ones.", "I can get one more day out of those.", "That's my good shirt under there."],
  p_hiwindow: ["I can see somebody's shoes.", "I can only see the bottom of the hedge.", "That could use a wipe."],
  calendar: ["What's today?", "I circled that, and I don't know why.", "Is rent this week?"],
  bed_single: null,
  clock: ["Is that right? That can't be right.", "It's later than I thought.", "I think it's a little fast."],
  lamp_floor: ["That bulb's about to go.", "I keep reaching for the wrong side.", "I should get a longer cord for this."]
};
export const HOMEUSE = { say: ME_USE, look: ME_LOOK, act: ACT, name: () => FIXN, hip: () => SEAT_HIP, sky: null, outside: null, strip: null, gaps: null };      // js/homes.js adds what only its homes have; sky: before each picture of your home
const LAMP_ON = ["There we go.", "Now I can see.", "That's better."];
const LAMP_OFF = ["I don't need that on.", "That was in my eyes.", "Okay, where's the door?"];
const ME_BACK_WET = ["That was cold!", "Is there any hot water left?", "I'm going back in."];
const ME_DROP_ON = ["Oh. Well, this works.", "I was headed over here anyway.", "Okay, I'll stay here, then."];
const pick = a => a[Math.floor(Math.random() * a.length)];
const DOING = ['couch', 'tv', 'bed', 'shower', 'toilet', 'stove', 'fridge', 'table'];
// where a dropped tenant can land "on" something (reactions.json / speech "pickup" `dropped`), and how close counts
const DROPS = { couch: 20, tv: 20, bed: 20, shower: 20, toilet: 20, stove: 20, fridge: 20, table: 20, window: 16, sink: 16, door: 16 };
// kit pieces with fabric that take the tenant's colors (sprites.js tintedKit)
const FABRIC = new Set(['p_longcouch', 'bed_double', 'bed_single', 'futon', 'couch', 'beanbag', 'armchair', 'recliner', 'rug_rect', 'rug_round']);
// put outside (dropped in the yard): what they yell if the writers have nothing for it yet. Shower ones are wet.
const OUT_WET = ['WTF!', 'ARE YOU SERIOUS?!', 'MY NEIGHBORS CAN SEE ME!', 'IT IS COLD OUT HERE!', "THAT'S NOT FUNNY!"];
const OUT_TOILET = ['WTF, I wasn\'t DONE!', 'Oh, come ON.', 'I was BUSY in there!'];
const OUT_BED = ['...Why am I on the lawn.', 'I was asleep. I was ASLEEP.', 'Is it morning? It\'s not morning.'];
const OUT_ANY = ['Okay. Wow.', 'Rude.', 'Am I locked out now?', 'Fine. Fresh air, I guess.', 'Really?'];
const SHOVE = ['Come ON.', 'Stupid door!', 'Open. OPEN.', 'Every. Single. Time.'];
// talks to the TV (a quirk you can see), when the writers have nothing for it
const TV_TALK = ['Don\'t go in there!', 'Oh, come ON, ref!', 'I KNEW it was him.', 'Kiss her already.', 'That\'s not how hospitals work.', 'Wrong answer, buddy.'];
const NIGHT_SNACK = ['Midnight eggs. Best eggs.', 'Shh. Cooking.', 'Who\'s hungry? Me.'];
// the yard by season (Mabel's colors): grass, specks, the path to the door
const YARD_LOOK = { spring: { g: '#7cc35e', s: ['#6aae50'], path: '#d8d0bc' }, summer: { g: '#8cc850', s: ['#78b040'], path: '#d8d0bc' },
  fall: { g: '#9cb85a', s: ['#d8862e', '#c8a040'], path: '#d8d0bc' }, winter: { g: '#eef2f8', s: ['#cfd8e8'], path: '#c8ccd8' } };
// a filled circle on whole pixels (sy squashes it into an oval), for the night lights
function pixDisc(c, cx, cy, r, sy = 1) { if (r <= 0) return; cx = Math.round(cx); cy = Math.round(cy); const ry = Math.max(1, Math.round(r * sy)); for (let dy = -ry; dy <= ry; dy++) { const w = Math.floor(r * Math.sqrt(Math.max(0, 1 - (dy / ry) * (dy / ry)))); c.fillRect(cx - w, cy + dy, w * 2 + 1, 1); } }
const YARD = 22;   // extra lawn below the house, so there's room to drop somebody outside
// which inside layout a house gets (Clover, data/layouts.json): its own plan if it has one (floorplans.json, or a fixed
// one in layouts.own), else one of its type's layouts, picked by its place along the street so next-door houses
// differ, and every other round of them mirrored. Same house, same layout, every time; nothing saved.
const RANK = {};
function streetRank(lot, set) {
  const st = l => l.street || l.district || '', key = st(lot) + '|' + set, LY = SP.layouts;
  if (!RANK[key]) {
    const at = l => l.street_point || [l.x, l.y];
    const same = Object.values(D.map.byId).filter(l => st(l) === st(lot) && setOf(l) === set && l.kind !== 'shop');
    same.sort((a, b) => at(a)[0] - at(b)[0] || at(a)[1] - at(b)[1]);
    RANK[key] = {}; same.forEach((l, i) => { RANK[key][l.id] = i; });
  }
  return RANK[key][lot.id] || 0;
}
// a lot's set of layouts: by its own house kind (lot.style: Northside's twins, triple-deckers...) when there's a set for it, else by type
const setOf = l => { const LY = SP.layouts; return (LY && LY.styles && l.style && LY.styles[l.style]) || (LY && LY.types && LY.types[l.type]); };
const FORCE = {};   // tests: show a lot with a given layout
function furnishEnv() {
  const L = lookNames();
  return {
    has: n => homeHas(n) || !!(SP.house && SP.house.frames[n]),
    kitSize: n => CS[n] || (kitSize(n)[0] ? kitSize(n) : PROC[n] ? [PROC[n][0], PROC[n][1]] : n === 'workbench' ? [26, 16] : homeHas(n) ? homeSize(n) : [0, 0]), model: (k, m) => DE.modelOf({ k, m }),
    homeSize: (k, m) => DE.sizeOf({ k, m, c: DE.defaultColor(k, m), turn: 'front' }), wallNames: () => L.walls, floorNames: () => L.floors
  };
}
// can a legend household live on this lot? (the Baileys: a double for Kelly and Dez in one room, a bed each for Dani and Madi in another).
// Furnishes the lot's floor plan for them on paper and checks; true for every other legend, and when nothing's loaded yet
export function legendFits(lotId, legend = 'baileys') {
  if (legend !== 'baileys') return true;
  try {
    const pf = planFor(lotId), hh = PMK.legendHousehold && PMK.legendHousehold(legend); if (!pf || !pf.plan || !hh || !SP.home) return true;
    const people = hh.people.map(q => Object.assign({ hh: hh.id, kind: hh.kind }, q));
    const f = FU.furnish(pf.plan, people, lotId, furnishEnv()); return f.legendOk !== false;
  } catch (e) { return true; }
}
export function forceLayout(lotId, id) { if (id) FORCE[lotId] = id; else delete FORCE[lotId]; }
export function planFor(lotId) {
  const FP = D.floorplans || { plans: {}, types: {} }, LY = SP.layouts, lot = (D.map && D.map.byId[lotId]) || {};
  if (FORCE[lotId] && LY && LY.plans[FORCE[lotId]]) return { plan: LY.plans[FORCE[lotId]], own: false, layout: FORCE[lotId], id: FORCE[lotId] };
  if (LY && LY.own && LY.own[lotId]) return { plan: LY.own[lotId], own: true, id: lotId };
  if (FP.plans[lotId]) return { plan: FP.plans[lotId], own: true, id: lotId };
  const set = setOf(lot), list = set && LY.sets[set];
  if (list && list.length && lot.kind !== 'shop') {
    const n = list.length, r = streetRank(lot, set) + FU.hashStr(lot.street || lot.district || lot.id) % n;
    let id = list[r % n] + (Math.floor(r / n) % 2 ? '_m' : '');
    // a style drawn flipped on some lots: the inside turns with it (the front door on the same side as on the map)
    const DS = LY.doorSide && LY.doorSide[set], base = DS && (DS[lot.facing === 'back' ? 'back' : 'front'] ?? DS.front);
    if (base != null && Math.abs(base - 0.5) >= 0.1 && lot.door && lot.w) { const f = (lot.door[0] - lot.x) / lot.w; id = list[r % n] + (Math.abs(f - base) <= Math.abs(f - (1 - base)) ? '' : '_m'); }
    if (LY.plans[id]) return { plan: LY.plans[id], own: false, layout: id, id };
  }
  const id = FP.types[lot.type] || FP.types.default || Object.keys(FP.plans)[0];
  return { plan: FP.plans[id], own: false, id };
}
const WALL_LOOK = /^wall_(paint_|wainscot_|beadboard|paneling_|brick_|cinderblock_|concrete_wall|wp_|cork_wall)/;
let LOOKS = null;
function lookNames() {
  if (LOOKS || !SP.home || !SP.homeData) return LOOKS || { floors: new Set(), walls: new Set() };
  return (LOOKS = { floors: new Set((SP.homeData.floors || []).map(f => f.frame).filter(homeHas)), walls: new Set(Object.keys(SP.home.frames).filter(n => WALL_LOOK.test(n))) });
}
// the basement's fixed pieces, by name (decorating: "Overlaps the washer")
const FIXN = { p_stairs: 'stairs', counter: "Grandma's counter", p_hotplate: 'hot plate', washer: 'washer', dryer: 'dryer', water_heater: 'water heater', laundry_pile: 'laundry pile', toilet: 'toilet', mirror: 'mirror', shower: 'shower', wall_shelf_small: 'shelf', p_hiwindow: 'window' };
// where people use a piece, in the piece's own pixels (from Mabel's house.json spots, plus a few of mine)
const USES = {
  shower: [['shower', 14, 42]], toilet: [['toilet', 10, 18]], stove: [['stove', 12, 22]], counter_sink: [['sink', 6, 22]],
  fridge: [['fridge', 6, 39]], table: [['table', 16, 4]], couch: [['couch', 11, 18], ['tv', 25, 18]],
  bed_double: [['bed', 11, 31], ['bed', 27, 31]], bed_single: [['bed', 11, 31]], futon: [['couch', 12, 17]],
  bunk_bed: [['bed', 11, 30], ['bed', 11, 60]], recliner: [['tv', 9, 16]], beanbag: [['couch', 8, 13]],
  desk: [['desk', 18, 2]], workbench: [['desk', -3, 16]],   // at the bench's left end: the hammer lands on the stool he's making (Mabel: 9 px right, 4 up)
  drum_kit: [['drums', 13, 10]], tarot_table: [['tarot', 8, 5]]
};
// sort line (person in front of / behind a piece) for pieces people use
const SORT = { shower: 30, toilet: 15, couch: 11, bed_double: 10, bed_single: 10, bunk_bed: 10, futon: 8, recliner: 8, beanbag: 6 };
// sitting ON the seat (Clover 12-23, Kelly: "they don't look as if they are actually sitting on the couch"): Mabel's seated
// pose (<set>_seat, the doll's 'seat') with the hips on the cushion and the shins hanging to the floor. The row of each piece
// the hips land on, from the piece's top (Mabel's seat.js GEO). The person still stands on the use spot (walking there and
// away, picking up, tapping and the words all work as before); only the drawing goes up onto the cushion. Not here: the
// futon and the beanbags (you sit down in those, the old low pose is right), chairs behind a table or desk, and the toilet.
const SEAT_HIP = { couch: 12, p_longcouch: 12, recliner: 11, h_couch: 12, h_fancy_couch: 12, h_recliner: 11, h_dining_chair: 2 };
const SEAT_DROP = 4;   // Mabel's seated frames: the feet 4 rows under the hip row
const WALL_K = new Set(['trailer_towel_hook', 'trailer_string_lights', 'trailer_window_ac', 'p_hiwindow', 'window', 'clock', 'mirror', 'upper_cabinet', 'wall_picture_a', 'wall_picture_b', 'wall_picture_c', 'crack_wall', 'hole_wall', 'mold_patch', 'plant_hanging', 'towel_rack', 'faucet', 'p_photo', 'p_poster', 'p_cat_black', 'p_shelf', 'shelf_junk', 'wall_shelf_small', 'wall_hooks_coats', 'calendar', 'poster_band', 'dreamcatcher']);
const FLOOR_K = new Set(['p_console', 'rug_rect', 'rug_round', 'stain_floor', 'p_board', 'shoe_pile', 'laundry_pile', 'p_oranges']);
const BACK_K = new Set(['shower', 'toilet', 'sink_bath', 'counter', 'counter_sink', 'stove', 'fridge', 'bookshelf', 'dresser', 'nightstand', 'wardrobe', 'washer', 'dryer', 'water_heater', 'shelf_junk', 'coat_rack', 'lamp_floor', 'lamp_table', 'lamp_lava', 'plant_big', 'plant', 'plants_cluster', 'tv_wall']);
// small things Mabel's kit doesn't have, drawn in code: [w, h, draw(R, x, y, t)]
const PROC = {
  // the legends' things (Clover): Madi's game on the floor, the chore chart on the Baileys' fridge, Phil's workbench tools
  p_console: [12, 6, (R, x, y, t) => { R(x + 3, y, 7, 3, INK); R(x + 4, y + 1, 5, 1, '#4a4458'); R(x + 8, y + 1, 1, 1, (Math.floor(t * 2) % 2) ? '#5fd35f' : '#2e8a2e');
    R(x, y + 4, 4, 2, INK); R(x + 1, y + 4, 1, 1, '#d6453f'); R(x + 8, y + 4, 4, 2, INK); R(x + 10, y + 4, 1, 1, '#3d8fe0'); R(x + 2, y + 3, 1, 1, '#4a4458'); R(x + 9, y + 3, 1, 1, '#4a4458'); }],
  p_chart: [8, 10, (R, x, y) => { R(x, y, 8, 10, INK); R(x + 1, y + 1, 6, 8, '#fbf6e8'); for (let i = 0; i < 4; i++) { R(x + 2, y + 2 + i * 2, 2, 1, ['#d6453f', '#3d8fe0', '#5fae4a', '#e8a33a'][i]); R(x + 5, y + 2 + i * 2, 1, 1, i === 2 ? '#d6453f' : '#9a98a6'); }
    R(x + 3, y - 1, 2, 2, '#d6453f'); R(x + 5, y + 7, 2, 1, '#8a4fd0'); }],
  workbench_tools: [26, 8, (R, x, y) => { R(x + 2, y + 2, 9, 4, INK); R(x + 3, y + 3, 7, 2, '#d6453f'); R(x + 5, y + 1, 3, 1, INK);   // toolbox
    R(x + 14, y + 4, 8, 1, '#8a5a34'); R(x + 20, y + 2, 3, 3, '#9a98a6'); R(x + 13, y + 5, 10, 1, INK); }],                          // a level and a hammer, lined up
  // the little stool Phil is making, on the floor in front of his bench: top 5 px off the floor, three legs in, the fourth waiting
  p_stool_wip: [16, 6, (R, x, y) => { R(x - 1, y - 1, 13, 4, INK); R(x, y, 11, 2, '#f4dca8'); R(x, y + 1, 11, 1, '#dcb070');   // fresh pale pine, so it reads against the bench
    R(x, y + 3, 3, 3, INK); R(x + 1, y + 3, 1, 2, '#dcb070'); R(x + 8, y + 3, 3, 3, INK); R(x + 9, y + 3, 1, 2, '#dcb070'); R(x + 3, y, 1, 1, '#9a98a6'); R(x + 7, y, 1, 1, '#9a98a6');
    R(x + 12, y + 4, 5, 2, INK); R(x + 13, y + 4, 3, 1, '#f4dca8'); R(x - 3, y + 5, 2, 1, '#f6e7c4'); R(x + 4, y + 5, 3, 1, '#f6e7c4'); }],
  p_cat_orange: [10, 8, (R, x, y, t) => { R(x + 1, y + 2, 8, 6, INK); R(x + 2, y + 3, 6, 4, '#f2913a'); R(x + 2, y + 1, 1, 2, INK); R(x + 7, y + 1, 1, 2, INK); R(x + 3, y + 4, 1, 1, INK); R(x + 6, y + 4, 1, 1, INK); if (Math.floor(t * 1.5) % 4 === 0) R(x - 1, y + 5, 2, 2, '#f2913a'); }],
  p_cat_black: [8, 7, (R, x, y) => { R(x, y + 2, 8, 5, '#1c1a24'); R(x, y, 2, 2, '#1c1a24'); R(x + 6, y, 2, 2, '#1c1a24'); R(x + 2, y + 3, 1, 1, '#f2e14d'); R(x + 5, y + 3, 1, 1, '#f2e14d'); }],
  p_photo: [9, 10, (R, x, y) => { R(x, y, 9, 10, INK); R(x + 1, y + 1, 7, 8, '#d9a441'); R(x + 2, y + 2, 5, 6, '#bfe0f2'); R(x + 3, y + 3, 3, 3, '#f0c8a0'); R(x + 3, y + 6, 3, 2, '#5a6a8a'); R(x + 3, y + 3, 3, 1, '#f6dcc0'); }],
  p_poster: [12, 15, (R, x, y) => { R(x, y, 12, 15, INK); R(x + 1, y + 1, 10, 13, '#2b2340'); R(x + 2, y + 2, 8, 3, '#f2c14e'); R(x + 3, y + 7, 6, 5, '#d6453f'); R(x + 4, y + 8, 4, 3, '#f4f4f0'); }],
  p_oranges: [26, 4, (R, x, y) => { for (let i = 0; i < 4; i++) { R(x + i * 7, y, 4, 4, '#f39a2b'); R(x + 1 + i * 7, y + 1, 1, 1, INK); } }],
  p_board: [14, 6, (R, x, y) => { R(x, y, 14, 6, '#3a2a22'); R(x + 1, y + 1, 12, 1, '#241a16'); R(x + 3, y + 3, 1, 1, '#6b4a2e'); }],
  p_papers: [10, 6, (R, x, y) => { R(x, y, 10, 6, INK); R(x + 1, y + 1, 8, 4, '#f4f4f0'); R(x + 2, y + 2, 5, 1, '#9a98a6'); }],
  p_shelf: [20, 4, (R, x, y) => { R(x, y + 2, 20, 2, '#8a5a34'); R(x + 2, y - 3, 3, 5, '#d6453f'); R(x + 6, y - 2, 4, 4, '#f2c14e'); R(x + 12, y - 4, 3, 6, '#5aa0d8'); }],
  // the basement stairs: treads climbing up into the dark stairwell, a rail on the open side
  p_stairs: [20, 56, (R, x, y) => {
    R(x, y, 20, 12, '#1c1624'); R(x + 1, y + 1, 18, 3, '#2a2236');
    for (let i = 0; i < 8; i++) {
      const sy = y + 8 + i * 6;
      R(x + 1, sy, 17, 6, '#8a5a34'); R(x + 1, sy, 17, 4, '#c99a62'); R(x + 1, sy, 17, 1, '#e2b67c'); R(x + 1, sy + 4, 17, 1, '#6b4426');
      if (i < 3) { R(x + 1, sy, 17, 6, `rgba(28,22,36,${(0.45 - i * 0.14).toFixed(2)})`); }
    }
    R(x, y + 8, 1, 48, INK); R(x + 18, y + 4, 2, 52, '#6b4426'); R(x + 17, y + 4, 1, 52, INK); R(x + 19, y + 4, 1, 52, INK); R(x, y + 55, 20, 1, INK);
    for (let py = y + 10; py < y + 54; py += 11) R(x + 18, py, 2, 2, '#d9a96a');
  }],
  // ---- Northside's old flats (Clover 12-22): drawn in code, like the rest of this table
  // a cast-iron radiator under a back window
  p_radiator: [18, 8, (R, x, y) => { R(x, y, 18, 8, INK); R(x + 1, y + 1, 16, 6, '#d9d2c4'); R(x + 1, y + 1, 16, 1, '#f1ece2'); for (let i = 0; i < 5; i++) R(x + 3 + i * 3, y + 2, 1, 5, '#a59d8e'); R(x + 1, y + 7, 2, 1, '#6e665a'); R(x + 15, y + 7, 2, 1, '#6e665a'); }],
  // a flight of stairs going up to the next floor (the far end, at the top): worn wood treads, a banister each side
  p_stairflight: [20, 44, (R, x, y) => {
    R(x, y, 20, 44, INK); R(x + 2, y, 16, 4, '#1c1624');
    for (let i = 0; i < 8; i++) { const sy = y + 4 + i * 5, k = i / 7;
      R(x + 2, sy, 16, 5, '#6b4426'); R(x + 2, sy, 16, 3, k < 0.3 ? '#8a5a34' : '#a8743f'); R(x + 2, sy, 16, 1, k < 0.3 ? '#a8743f' : '#c99a62'); R(x + 7, sy + 1, 6, 1, 'rgba(255,240,210,.18)'); }
    for (const bx of [x, x + 18]) { R(bx, y, 2, 44, '#4a2e1a'); R(bx, y, 1, 44, '#7a4e2c'); for (let py = y + 6; py < y + 42; py += 7) R(bx, py, 2, 2, '#c99a62'); }
    R(x - 1, y + 39, 4, 5, INK); R(x, y + 40, 2, 3, '#8a5a34'); R(x + 17, y + 39, 4, 5, INK); R(x + 18, y + 40, 2, 3, '#8a5a34');   // newel posts at the bottom
  }],
  // a wooden crate of empty bottles (returnable, never got returned)
  p_bottles: [12, 10, (R, x, y) => { const g = ['#3f8a4a', '#7a4a22', '#3f8a4a', '#2e6a8a'];
    for (let i = 0; i < 4; i++) { R(x + 1 + i * 3, y, 2, 4, INK); R(x + 1 + i * 3, y + 1, 1, 3, g[i]); }
    R(x, y + 3, 12, 7, INK); R(x + 1, y + 4, 10, 5, '#b98a52'); R(x + 1, y + 6, 10, 1, '#8a5a34'); R(x + 4, y + 5, 4, 1, '#6b4426'); }],
  // a wall phone with a long curly cord
  p_wallphone: [7, 13, (R, x, y) => { R(x, y, 7, 9, INK); R(x + 1, y + 1, 5, 7, '#e8dcc0'); R(x + 1, y + 1, 2, 7, '#cfc2a2'); R(x + 4, y + 3, 1, 1, '#8a8070'); R(x + 4, y + 5, 1, 1, '#8a8070');
    for (let i = 0; i < 4; i++) R(x + 1 + (i % 2), y + 9 + i, 1, 1, '#cfc2a2'); }],
  // a little round kitchen stool
  p_stool: [8, 10, (R, x, y) => { R(x, y, 8, 3, INK); R(x + 1, y, 6, 2, '#c4473a'); R(x + 1, y, 6, 1, '#de6a5a'); R(x + 1, y + 3, 1, 7, '#9a98a6'); R(x + 6, y + 3, 1, 7, '#9a98a6'); R(x + 1, y + 7, 6, 1, '#7a7488'); }],
  // a bike parked against the wall, seen from the front: the wheel, the bars, a bell
  p_bike: [12, 18, (R, x, y) => { R(x + 1, y, 10, 2, INK); R(x + 2, y, 8, 1, '#9a98a6'); R(x, y, 2, 3, '#2a2236'); R(x + 10, y, 2, 3, '#2a2236'); R(x + 8, y - 1, 2, 1, '#f2c14e');
    R(x + 5, y + 2, 2, 4, '#c4473a'); R(x + 4, y + 6, 4, 12, INK); R(x + 5, y + 7, 2, 10, '#4a4458'); R(x + 5, y + 11, 2, 1, '#9a98a6'); }],
  // the row of mailboxes by the front door, one for each floor (1 2 3)
  p_mailboxes: [12, 15, (R, x, y) => { R(x, y, 12, 13, INK); for (let i = 0; i < 3; i++) { R(x + 1, y + 1 + i * 4, 10, 3, '#c99a4a'); R(x + 1, y + 1 + i * 4, 10, 1, '#e8c070'); R(x + 8, y + 2 + i * 4, 2, 1, INK); R(x + 2, y + 2 + i * 4, 1 + i, 1, '#6b4426'); }
    R(x + 5, y + 13, 2, 2, '#6b4426'); }],
  // a doormat in front of a flat's door
  p_doormat: [16, 7, (R, x, y) => { R(x, y, 16, 7, '#6b4426'); R(x + 1, y + 1, 14, 5, '#a8743f'); for (let i = 2; i < 14; i += 2) R(x + i, y + 2, 1, 3, '#8a5a34'); }],
  // an umbrella stand with two umbrellas
  p_umbrella: [7, 14, (R, x, y) => { R(x + 1, y, 2, 6, '#2e6a8a'); R(x + 1, y - 1, 1, 1, INK); R(x + 4, y + 1, 2, 5, '#c4473a'); R(x + 5, y, 1, 1, INK);
    R(x, y + 5, 7, 9, INK); R(x + 1, y + 6, 5, 7, '#7a7488'); R(x + 1, y + 6, 1, 7, '#9a98a6'); }],
  // muddy boots by the door
  p_boots: [12, 7, (R, x, y) => { for (const bx of [x, x + 6]) { R(bx, y, 5, 7, INK); R(bx + 1, y + 1, 3, 5, '#5a3a22'); R(bx + 1, y + 5, 4, 1, '#3a2616'); R(bx + 1, y + 1, 3, 1, '#7a5232'); } }],
  // a little high basement window, grass outside
  p_hiwindow: [20, 9, (R, x, y) => {
    R(x, y, 20, 8, INK); R(x + 1, y + 1, 18, 6, '#bfe6f6'); R(x + 1, y + 4, 18, 3, '#7cc35e');
    for (let i = 2; i < 18; i += 3) R(x + i, y + 3, 1, 1, '#5aa04a');
    R(x + 2, y + 1, 4, 1, '#ffffff'); R(x + 10, y + 1, 1, 6, INK); R(x - 1, y + 8, 22, 1, '#d8c8a8');
  }],
  // a hot plate on the counter (burners glow while you cook)
  p_hotplate: [10, 5, (R, x, y, t, on) => {
    R(x, y + 1, 10, 4, INK); R(x + 1, y + 2, 8, 2, '#4a4458');
    const c = on ? (Math.floor(t * 4) % 2 ? '#ff6a3d' : '#ff8f4a') : '#7a7488';
    R(x + 2, y + 2, 2, 1, c); R(x + 6, y + 2, 2, 1, c); R(x + 4, y + 4, 2, 1, '#d8d0bc');
  }],
};
// code-drawn floors and walls for the basement (16x16 / 12x28 tiles, built once)
const PROC_TILE = {};
function procTile(name) {
  if (PROC_TILE[name]) return PROC_TILE[name];
  const tall = /paneling|block/.test(name), w = tall ? 12 : 16, h = tall ? F : 16;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), R = (a, b, cw, ch, col) => { x.fillStyle = col; x.fillRect(a, b, cw, ch); };
  let s = 7; const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  if (name === 'proc_shag') {          // 70s shag carpet
    R(0, 0, w, h, '#c48a46');
    for (let i = 0; i < 60; i++) R(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1, rnd() < 0.55 ? '#a86f34' : '#dba560');
  } else if (name === 'proc_concrete') {
    R(0, 0, w, h, '#a9a69c');
    for (let i = 0; i < 34; i++) R(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1, rnd() < 0.6 ? '#97948a' : '#bcb9ae');
  } else if (name === 'proc_paneling') {   // dark 70s wood paneling, grooves every 6 px, a baseboard
    R(0, 0, w, h, '#6e4428');
    for (let gx = 0; gx < w; gx += 6) { R(gx, 0, 1, h, '#4e2e1a'); R(gx + 1, 0, 1, h, '#865436'); }
    for (let i = 0; i < 10; i++) R(2 + Math.floor(rnd() * 3) + (i % 2) * 6, Math.floor(rnd() * (h - 6)), 1, 3, '#5e3820');
    R(0, h - 4, w, 4, '#4e2e1a'); R(0, h - 4, w, 1, '#8a5a34');
  } else if (name === 'proc_block') {      // painted cinder block
    R(0, 0, w, h, '#d6d2c4');
    for (let by = 0; by < h; by += 6) { R(0, by, w, 1, '#b4b0a2'); R((by / 6) % 2 ? 0 : 6, by, 1, 6, '#b4b0a2'); }
    R(0, h - 3, w, 3, '#8f8b80');
  }
  return (PROC_TILE[name] = c);
}
function tileAny(ctx, name, x, y, w, h) {
  if (name && homeHas(name)) return tileHome(ctx, name, x, y, w, h);
  if (!name || !name.startsWith('proc_')) return tileKit(ctx, name, x, y, w, h);
  const t = procTile(name);
  for (let yy = y; yy < y + h; yy += t.height) for (let xx = x; xx < x + w; xx += t.width) {
    const cw = Math.min(t.width, x + w - xx), ch = Math.min(t.height, y + h - yy);
    ctx.drawImage(t, 0, 0, cw, ch, xx, yy, cw, ch);
  }
}

const CS = { couch: [36, 18], tv: [38, 19], shower: [36, 54], fridge: [22, 34], window: [22, 16], lamp_floor: [11, 24], lamp_table: [11, 7] };
// a speech bubble's height in canvas pixels (the same sums as pixel.js drawBubble, size 19, maxW 165)
// carrying (Kip, Kelly's pick): a grabbed person hangs BELOW your thumb so you can see them. The top of their head sits
// hold_below screen pixels under the touch (data/game.json, 55), the same at any zoom. holdOff = finger to feet, in world pixels
// (people's feet were 21 under the finger, head right at it; pets 14). Where the feet are is where the shadow is, and where they land.
export const holdBelow = () => (D.game && D.game.hold_below != null ? +D.game.hold_below : 55);
export function holdOff(H, p) { return (p && p.pet ? 14 : 21) + holdBelow() / (H.v.z || 1); }
// a held one's words: under their feet, or beside them, never up under your thumb
export function heldBubble(H, ctx, x, feetY, headY, text, k, opts) {
  const v = H.v, [sx, fy] = v.ws(x, feetY), [, hy] = v.ws(x, headY), cw = ctx.canvas.width, ch = ctx.canvas.height, m = 4 * k;
  const bw = bubbleW(ctx, text, k), bh = bubbleH(ctx, text, k);
  if (fy * k + 10 * k + bh <= ch - m) return drawBubble(ctx, sx * k, m, text, k, Object.assign({}, opts, { below: fy * k + 2 * k }));
  const right = sx * k + 16 * k + bw <= cw - m, bx = right ? sx * k + 16 * k + bw / 2 : sx * k - 16 * k - bw / 2;
  return drawBubble(ctx, bx, ((hy + fy) / 2) * k + bh / 2, text, k, Object.assign({}, opts, { below: null }));
}
function bubbleW(ctx, text, k) { const fs = Math.round(19 * k); ctx.font = fs + 'px ' + FONT; let w = 0; for (const l of wrap(ctx, text, 165 * k)) w = Math.max(w, ctx.measureText(l).width); return Math.ceil(w + 12 * k); }
function bubbleH(ctx, text, k) { const fs = Math.round(19 * k); ctx.font = fs + 'px ' + FONT; return Math.ceil(wrap(ctx, text, 165 * k).length * Math.round(fs * 0.86) + 6 * k * 1.3); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function within(r, x, y) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

// where somebody sitting on chair c at table tb is drawn (feet) and sorted: behind the table its top edge cuts them at the hands
export function seatAt(sp, c, tb) {
  if (c.behind) { sp.drawY = tb.y + 2; sp.sortY = tb.sort - 0.05; }
  else { sp.sortY = (c.sort ?? c.y + c.h) + 0.4; const turn = c.home && c.home.turn; if (turn === 'right' || turn === 'left') { sp.x += turn === 'right' ? 4 : -4; sp.drawX = sp.x; } }   // an end chair: slide toward the table so its back shows beside them
  return sp;
}
export class HouseView {
  constructor(canvas, ui) {
    this.ui = ui;
    this.v = new View(canvas, 200, 160, {
      minZ: 0.8, maxZ: 8, pad: 6, longMs: 250,
      liftable: (x, y) => this.decorating() ? this.decor.liftable(x, y) : this.hitTenant(x, y),
      onLift: (t, x, y) => this.decorating() ? this.decor.lift(t, x, y) : this.lift(t, x, y),
      onDrag: (x, y) => this.decorating() ? this.decor.drag(x, y) : this.drag(x, y),
      onDrop: (t, x, y) => this.decorating() ? this.decor.drop(t, x, y) : this.drop(t, x, y),
      onTap: (x, y) => this.tap(x, y),
    });
    this.people = []; this.fx = []; this.floaters = []; this.t = 0; this.held = null; this.lotId = null;
    this.spots = []; this.rooms = []; this.paints = {};
    this.home = false; this.me = null; this.spark = null; this.marks = []; this.flash = 0; this.look = null;
    this.zbtn = document.getElementById('houseZoom');
    if (this.zbtn) this.zbtn.onclick = () => this.toggleZoom();
    this.OX = OX; this.OY = OY0; this.looks = {}; this.talk = null; this.talkT = 10;
    // decorating lives in decorate.js; ui.decor points at it so ui.js can open it (Decorate / Shop)
    this.decor = new DE.Decor(this, ui); if (ui) ui.decor = this.decor;
  }
  decorating() { return !!(this.decor && this.decor.on); }

  // ---------------------------------------------------------- camera
  resize() { const close = this.isClose(), cx = this.v.cx, cy = this.v.cy; this.v.resize(); this.fit(); if (close) this.zoomClose(cx, cy, true); }
  fit() {
    let z = Math.min(this.v.W / this.ww, this.v.H / this.wh); if (this.home && this.plan && this.plan.h > 220) z = Math.min(z, (this.v.H - 46 - (this.ui && this.ui.sheetOpen ? 40 : 145)) / (this.plan.h + 22));      // (two floors of your own on a short phone: clear of the Map button and the arrow, which isn't there with the sheet up. js/homes.js)
    this.fitZ = z; this.v.minZ = z * 0.95; this.v.z = z; this.v.cx = this.ww / 2; this.v.cy = this.wh / 2; this.v.clamp(); }
  closeZ() { return Math.max(2.6, (this.fitZ || 1) * 1.7); }
  isClose() { return this.v.z > (this.fitZ || 1) * 1.3; }
  zoomClose(x, y, now) { if (now) { this.v.z = this.closeZ(); this.v.cx = x; this.v.cy = y; this.v.clamp(); } else this.v.flyTo(x, y, this.closeZ(), 380); }
  zoomWhole() { this.v.flyTo(this.ww / 2, this.wh / 2, this.fitZ, 380); }
  focusPoint() { const p = this.people[0]; return p ? [p.x, p.y - 10] : [this.ww / 2, this.wh / 2]; }
  toggleZoom(x, y) { if (this.isClose()) this.zoomWhole(); else { const f = x == null ? this.focusPoint() : [x, y]; this.zoomClose(f[0], f[1]); } }

  // ---------------------------------------------------------- floor plan
  loadPlan(lotId) {
    const lot = D.map.byId[lotId] || {}, OY = this.OY = OY0 + (this.home ? 0 : G.EXTRA.deep(lotId));      // (a house with something out back has a backyard above it, extras.js)
    const pf = planFor(lotId), own = pf.own;
    const plan = clone(pf.plan);
    this.layoutId = pf.layout || null;
    if (this.home && DE.ready()) this.homePlan(plan);
    if (!own) {
      plan.items = plan.items.filter(i => i.keep || (!i.owner && !i.decor)); for (const i of plan.items) if (i.keep) delete i.owner;
      if (plan.slots && DE.ready()) this.furnishPlan(plan, lotId);
      if (lot.condition === 'wreck' || lot.condition === 'rough') plan.items.push(...this.genericMess(plan, lot));
    } else if (!this.home) { this.tintOwn(plan, lotId); this.legendLooks(plan, lotId); }
    if (!this.home) FR.tidy(this, plan, lotId);   // Pablo's: no clutter
    // Mabel's taller floor lamp (11x24): hand-placed ones keep their foot where it was; with no room for it (a wall piece
    // or furniture in the way) it's a table lamp
    for (const i of plan.items) if (i.k === 'lamp_floor' && !i.hk && !i.fur) {
      i.y -= 11;
      const kw = kitSize, under = plan.items.some(o => o !== i && !o.on && (WALL_K.has(o.k) || (!FLOOR_K.has(o.k) && !/^rug/.test(o.k))) && Math.min(i.x + 11, o.x + (kw(o.k)[0] || 12)) > Math.max(i.x, o.x) && Math.min(i.y + 24, o.y + (kw(o.k)[1] || 12)) > Math.max(i.y, o.y));
      if (under) { i.k = 'lamp_table'; i.y += 11 + 6; }
    }
    // Fix It Up: paper you put up yourself stays up (S.fix[lot][room] = { wall })
    const fx = S && S.fix && S.fix[lotId]; if (fx) for (const r of plan.rooms) if (fx[r.id] && fx[r.id].wall) { r.wall = fx[r.id].wall; r.noTint = true; }
    // a window belongs on an outside wall: never on one with another room behind it
    plan.items = plan.items.filter(i => i.k !== 'window' || !plan.rooms.some(r => r.y + r.h <= i.y + 2 && r.x < i.x + 22 && r.x + r.w > i.x));
    // to world space
    for (const r of plan.rooms) { r.x += OX; r.y += OY; r.face = r.face ?? F; }
    for (const i of plan.items) { i.x += OX; i.y += OY; }
    for (const f of plan.front) f.x += OX;
    for (const g of plan.glass || []) g.x += OX;
    this.plan = plan;
    this.ww = plan.w + OX * 2; this.wh = plan.h + OY + 26 + YARD;
    this.bottom = OY + plan.h;
    this.rooms = plan.rooms.slice();
    this.byRoom = {}; for (const r of this.rooms) this.byRoom[r.id] = r;
    this.out = { id: 'out', x: 0, y: this.bottom + T, w: this.ww, h: 20, face: 0, out: true };
    this.byRoom.out = this.out;
    // doors
    this.doors = []; this.hGaps = []; this.vGaps = [];
    for (const d of plan.doors) {
      const A = this.byRoom[d.a], B = this.byRoom[d.b]; if (!A || !B) continue;
      if (Math.abs(A.x + A.w + T - B.x) <= 1 || Math.abs(B.x + B.w + T - A.x) <= 1) {
        const L = B.x < A.x ? B : A, Rr = B.x < A.x ? A : B;
        const y = d.at + OY, wx = L.x + L.w;
        const dd = { v: true, x: wx, y, L, R: Rr, y0: y - 12, y1: y + 4 };
        this.doors.push(dd); this.vGaps.push({ x: wx, y0: dd.y0 - 10, y1: dd.y1 + 4 });
      } else {
        const U = B.y < A.y ? B : A, Lo = B.y < A.y ? A : B;
        const x = d.at + OX, wy = U.y + U.h;
        const dd = { v: false, x, y: wy, U, Lo, x0: x - 8, x1: x + 8 };
        dd.leaf = d.leaf || (x + 17 <= Lo.x + Lo.w ? 'r' : 'l');
        this.doors.push(dd); this.hGaps.push({ y: wy, x0: dd.x0, x1: dd.x1 });
      }
    }
    for (const f of plan.front) {
      const r = this.byRoom[f.room] || this.rooms.find(q => within(q, f.x, this.bottom - 2));
      f.r = r; f.x0 = f.x - 8; f.x1 = f.x + 8;
      this.hGaps.push({ y: this.bottom, x0: f.x0, x1: f.x1, front: true });
    }
    // use spots
    this.spots = [];
    let n = 0;
    const add = (use, x, y, extra = {}) => { const s = Object.assign({ id: use + '_' + (n++), use, act: ACT[use] || 'idle', x, y }, extra); s.room = this.roomAt(x, y).id; this.spots.push(s); return s; };
    for (const it of plan.items) {
      const k = it.k;
      const uses = it.uses ? it.uses.map((u, i) => Array.isArray(u) ? u : [u, ...(USES[k] || [[u, 0, 0]])[i % (USES[k] || [1]).length].slice(1)]) : USES[k];
      if (uses) for (const [u, dx, dy] of uses) if (u) { const s = add(u, it.x + dx, it.y + dy, { owner: it.owner, item: it }); if (u === 'bed' && it.owners) s.owner = it.owners[this.spots.filter(q => q.item === it).length - 1] || it.owner; }
      if (k === 'window') { const r = this.roomAt(it.x + 11, it.y + 20); add('window', it.x + 11, r.y + r.face + 9, { owner: it.owner, item: it }); }
    }
    // a room whose only window is on the street: you look out of that one
    for (const g of plan.glass || []) { const x = g.x + (g.w || 12) / 2, r = this.roomAt(x, this.bottom - 4); if (r && !r.out && !this.spots.some(s => s.use === 'window' && s.room === r.id)) add('window', x, r.y + r.h - 5, { act: 'idle', glass: g }); }
    for (const f of plan.front) add('door', f.x, f.r.y + f.r.h - 5, { front: f });
    // item sizes and layers
    for (const it of plan.items) {
      const ks = kitSize(it.k), pr = PROC[it.k], hs = !ks[0] && !pr && homeHas(it.k) ? homeSize(it.k) : null;
      it.w = it.w || (ks[0] || (pr ? pr[0] : hs ? hs[0] : 0)); it.h = it.h || (ks[1] || (pr ? pr[1] : hs ? hs[1] : 0));
      if (CS[it.k] && !it.hk) { it.w = CS[it.k][0]; it.h = CS[it.k][1]; }
      it.layer = it.layer || (WALL_K.has(it.k) ? 'wall' : FLOOR_K.has(it.k) ? 'floor' : 'solid');
      if (it.layer === 'back' || it.layer === 'obj') it.layer = 'solid';
      it.sort = it.sort ?? (SORT[it.k] != null ? it.y + SORT[it.k] : it.y + it.h);
      it.room = this.roomAt(it.x + it.w / 2, it.y + it.h - 1);
    }
    // things standing on a table / counter / shelf draw just after it
    for (const it of plan.items) if (it.on && it.uid) { const s = plan.items.find(o => o.uid === it.on); if (s) { it.sort = s.sort + (it.behind ? -0.2 : 0.2); it.room = s.room; } }
    // seated at a table: on the far side (chair tucked behind, facing us) the table hides you from the hands down;
    // on an end or near-side chair you sit in front of the chair. Mabel's sit frames all have the hands on row 21.
    for (const sp of this.spots) { const c = sp.item, tb = c && c.on && plan.items.find(o => o.uid === c.on); if (!tb || sp.act !== 'sit') continue; seatAt(sp, c, tb); }
    // a seat with a TV in front of it (same room, further down, overlapping) is where you watch TV
    // (one seat of a two-seater stays a couch spot; a one-seater becomes the TV spot)
    for (const sp of this.spots) if (sp.use === 'couch' && sp.item && sp.item.hk && !sp.item.gran) {
      const it = sp.item, room = this.roomAt(it.x + it.w / 2, it.y + it.h - 1);
      const mine = this.spots.filter(q => q.item === it && q.use === 'couch');
      if (mine.length > 1 && mine[0] === sp) continue;
      if (plan.items.some(t => (t.tvSet || t.k === 'tv') && t.y > it.y && this.roomAt(t.x + t.w / 2, t.y + t.h - 1) === room && Math.min(t.x + t.w, it.x + it.w) - Math.max(t.x, it.x) > 6)) { sp.use = 'tv'; sp.id = 'tv_' + sp.id; }
    }
    // random mess for plain houses stays out of doorways and inside its room
    const kz = this.keepZones(), hit = it => kz.some(z => Math.min(it.x + it.w, z[2]) > Math.max(it.x, z[0]) && Math.min(it.y + it.h, z[3]) > Math.max(it.y, z[1]));
    plan.items = plan.items.filter(it => !it.mess || (!hit(it) && it.x >= it.room.x && it.x + it.w <= it.room.x + it.room.w && it.y + it.h <= it.room.y + it.room.h));
    for (const it of plan.items) if (it.mess) { it.x = Math.round(it.x); it.y = Math.round(it.y); }
    this.buildGrid();
    // a window you can't stand in front of (a bed under it) has no spot
    this.spots = this.spots.filter(s => {
      if (s.use !== 'window') return true;
      const [cx, cy] = this.grid.nearestFree(s.x, s.y), [mx, my] = this.grid.center(cx, cy);
      if (Math.hypot(mx - s.x, my - s.y) > 8 || this.roomAt(mx, my) !== this.byRoom[s.room]) return false;
      s.x = mx; s.y = my; return true;
    });
    if (this.spots.some(s => s.glass) && plan.front[0]) { const seen = this.reach(); this.spots = this.spots.filter(s => !s.glass || seen[this.grid.i(...this.grid.nearestFree(s.x, s.y))]); }
    this.perches = null; FR.afterPlan(this);   // Hannah's plants (blocked in the walk grid), Pablo's shines
    this.paint = plan.paint || this.samplePaint(lotId);
  }
  // a tenant's home in one of the layouts: furniture, colors, floors, walls and curtains by rule (furnish.js), from who lives there
  // every bit of floor you can walk to from the front door
  reach() {
    const g = this.grid, f = this.plan.front[0], [fx, fy] = g.nearestFree(f.x, f.r.y + f.r.h - 6), seen = new Uint8Array(g.W * g.H), q = [[fx, fy]]; seen[g.i(fx, fy)] = 1;
    while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!g.ok(nx, ny)) continue; const ni = g.i(nx, ny); if (g.walk[ni] && !seen[ni]) { seen[ni] = 1; q.push([nx, ny]); } } }
    return seen;
  }
  furnishPlan(plan, lotId) {
    const people = tenantsIn(lotId).map(id => FU.personOf(id, D, S)), env = furnishEnv();
    let f; try { f = FU.furnish(plan, people, lotId, env); this.legendOk = f.legendOk; this.legendWhy = f.legendWhy; } catch (e) { console.warn('furnish', lotId, e); window.__furnishErr = String(e && e.stack || e).slice(0, 400); return; }
    let n = 0;
    for (const c of f.items) {
      const uid = 'f' + (n++); c.uid = uid;
      let it;
      if (c.kit) {
        it = { k: c.kit, x: c.x, y: c.y, w: c.w, h: c.h, owner: c.owner || undefined, fur: 1, uid };
        if (c.tint && FABRIC.has(c.kit)) it.tint = c.tint;
      } else {
        const h = { k: c.home.k, m: c.home.m, c: c.home.c, turn: c.home.turn || 'front' }, d = DE.defOf(h.k), m = DE.modelOf(h); if (!d || !m) continue;
        if (c.lit) h.lit = 1;
        it = { uid, hk: h.k, hm: h.m, x: c.x, y: c.y, w: c.w, h: c.h, home: h, owner: c.owner || undefined, fur: 1, name: m.name };
        it.layer = d.place === 'wall' ? 'wall' : d.place === 'rug' ? 'floor' : 'solid';
        if (d.use === 'lamp') it.lamp = true;
        if (d.use === 'tv') it.tvSet = true;
        if (m.kit) it.k = m.kit;
        else {
          it.k = 'h_' + h.k; it.frame = true;
          const uses = c.noUse ? [] : DE.usesOf(h, c.w, c.h, 0); if (uses.length) it.uses = uses;
          if (d.use === 'seat') it.sort = c.y + Math.round(c.h * 0.6);
          if (d.use === 'bed') it.sort = c.y + Math.min(10, c.h - 4);
        }
      }
      if (c.on) it.on = c.on.uid || (c.on.uid = 'fx' + n);
      if (c.layer) it.layer = c.layer; else if (c.slot === 'walldeco' && !WALL_K.has(it.k)) it.layer = 'wall';
      if (c.uses) it.uses = c.uses;
      if (c.owners) it.owners = c.owners;   // a shared bed: one side each
      if (c.behind) it.behind = true;
      if (c.kit === 'p_longcouch') it.sort = c.y + 11;
      plan.items.push(it);
    }
    for (const r of plan.rooms) { const lk = f.rooms[r.id]; if (lk) { if (lk.floor) r.floor = lk.floor; if (lk.wall) r.wall = lk.wall; } }
    const lead = people[0] && FU.tintOf(people[0]);   // the layout's own fixed fabric (the trailer futon) takes the lead tenant's color
    if (lead) for (const it of plan.items) if (!it.fur && FABRIC.has(it.k) && !it.tint) it.tint = lead;
    for (const it of plan.items) if (it.k === 'window' && !it.style) {
      const r = plan.rooms.find(q => it.x + 11 >= q.x && it.x + 11 <= q.x + q.w && it.y + 8 >= q.y && it.y + 8 <= q.y + q.h);
      const st = r && f.windows[r.id]; if (st && SP.house && SP.house.frames['curtain_rod_window_' + st]) it.style = st;
    }
  }
  // a legend (or a friend) in a hand-made home still gets their own walls and floors; everybody else keeps the home's
  // own look (it used to skip the rule, so Phil got the old plain walls there)
  legendLooks(plan, lotId) {
    const people = tenantsIn(lotId).map(id => FU.personOf(id, D, S)); if (!people[0] || !people[0].legend) return;
    let f; try { f = FU.furnish(plan, people, lotId, furnishEnv(), { looksOnly: true }); } catch (e) { console.warn('looks', lotId, e); return; }
    for (const r of plan.rooms) { const lk = f.rooms[r.id]; if (lk) { if (lk.floor) r.floor = lk.floor; if (lk.wall) r.wall = lk.wall; } }
  }
  // a hand-made home (the main cast's): their own things stay, but beds, couches and rugs take their colors
  tintOwn(plan, lotId) {
    const ids = tenantsIn(lotId); if (!ids.length) return;
    const col = {}, tint = id => (id in col ? col[id] : (col[id] = FU.tintOf(FU.personOf(id, D, S))));
    for (const it of plan.items) if (FABRIC.has(it.k) && !it.tint) { const t = tint(it.owner && ids.includes(it.owner) ? it.owner : ids[0]); if (t) it.tint = t; }
  }
  // your home (Grandma's basement, or the one you bought: js/homes.js) from S.home (or the copy being decorated): your movable things, room looks; the rest stays fixed
  homePlan(plan) {
    const B = DE.homeDef(), st = this.decor.state(), n = {}; if (!st) return;
    const rep = new Set(B.starter.replaces);
    plan.items = plan.items.filter(i => !rep.has(i.k));
    for (const i of plan.items) {
      i.fixed = true; i.uid = 'fix:' + i.k + (n[i.k] ? n[i.k]++ : (n[i.k] = 1, '')); i.name = FIXN[i.k];
      if (typeof i.on === 'string') i.on = 'fix:' + i.on;
      if (i.k === 'counter') { i.surface = true; i.topY = 1; }
      if (i.k === 'wall_shelf_small') { i.surface = true; i.topY = 1; }
    }
    for (const r of plan.rooms) { const L = st.rooms[r.id]; if (L) { r.floor = L.floor; r.wall = L.wall; } }
    for (const h of st.items) {
      const d = DE.defOf(h.k), m = DE.modelOf(h); if (!d || !m) continue;
      const [w, hh] = DE.sizeOf(h);
      const it = { uid: h.uid, hk: h.k, hm: h.m, turn: h.turn || 'front', flip: !!h.flip, x: h.x, y: h.y, w, h: hh, gran: !!m.gran, name: m.name, home: h };
      const place = d.place;
      it.layer = place === 'wall' ? 'wall' : place === 'rug' ? 'floor' : place === 'doorway' ? 'door' : 'solid';
      if (h.on) it.on = h.on;
      if (place === 'doorway') it.door = h.door;
      if (d.surface || m.surface) { it.surface = true; it.topY = 1; }
      if (d.use === 'lamp') it.lamp = true;
      if (d.use === 'tv') it.tvSet = true;
      if (m.kit) it.k = m.kit;
      else {
        it.k = 'h_' + h.k; it.frame = true;
        const surf = h.on && (st.items.find(o => o.uid === h.on) || null);
        const below = surf ? Math.max(0, surf.y + DE.sizeOf(surf)[1] - (h.y + hh)) : 0;
        const uses = DE.usesOf(h, w, hh, below); if (uses.length) it.uses = uses;
        if (d.use === 'seat') it.sort = h.y + Math.round(hh * 0.6);
        if (d.use === 'bed') it.sort = h.y + Math.min(10, hh - 4);
      }
      plan.items.push(it);
    }
  }
  // rebuild the basement after a change (decorating), keeping people where they are
  rebuildHome() {
    if (!this.home || !this.plan) return;
    const keep = this.people, old = {};
    for (const p of keep) for (const k of ['spot', 'target']) { const s = p[k] && this.spot(p[k]); if (s) old[p.id + k] = [s.use, s.item ? (s.item.uid || s.item.k) : null]; }
    this.loadPlan(DE.homeId());
    this.people = keep;
    for (const p of keep) for (const k of ['spot', 'target']) {
      if (!p[k]) continue; const o = old[p.id + k];
      const s = o && this.spots.find(q => (q.use === o[0] || (q.use === 'tv' && o[0] === 'couch') || (q.use === 'couch' && o[0] === 'tv')) && (q.item ? (q.item.uid || q.item.k) : null) === o[1]);
      p[k] = s ? s.id : null;
      if (!s && k === 'spot' && (p.state === 'act' || p.state === 'wait')) { const [x, y] = this.clampIn(p.x, p.y + 4); p.x = x; p.y = y; }
    }
  }
  // a room look (floor or wall) into a small canvas, for the decorate tiles
  tileLook(ctx, key, w, h) { if (!key) return false; if (!key.startsWith('proc_') && !homeHas(key) && !(SP.house && SP.house.frames[key])) return false; tileAny(ctx, key, 0, 0, w, h); return true; }
  // a saved home piece drawn somewhere else (decorating: the piece under your thumb)
  drawHeldPiece(ctx, h, x, y, R) {
    const m = DE.modelOf(h); if (!m) return;
    const [w, hh] = DE.sizeOf(h);
    const it = { x, y, w, h: hh, home: h, hk: h.k, flip: !!h.flip, layer: 'solid', frame: !m.kit, k: m.kit || 'h_' + h.k, lamp: (DE.defOf(h.k) || {}).use === 'lamp' };
    this.drawItem(ctx, it, R, S.energy <= 0);
  }
  genericMess(plan, lot) {
    // stains, cracks and boxes for rough/wreck houses that have no plan of their own
    let s = 0; for (const c of lot.id || 'x') s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    const out = [];
    for (const r of plan.rooms) {
      if (rnd() < 0.7) out.push({ mess: 1, k: 'stain_floor', x: r.x + 6 + rnd() * Math.max(1, r.w - 24), y: r.y + F + 6 + rnd() * Math.max(1, r.h - F - 16) });
      if (rnd() < 0.6) out.push({ mess: 1, k: rnd() < 0.5 ? 'crack_wall' : 'mold_patch', x: r.x + 4 + rnd() * Math.max(1, r.w - 20), y: r.y + 4 });
    }
    return out;
  }
  samplePaint(lotId) {
    if (lotId in this.paints) return this.paints[lotId];
    let col = null;
    try {
      const h = D.map.houses && D.map.houses.houses && D.map.houses.houses[lotId], img = D.map.housesImg;
      if (h && img) {
        const c = document.createElement('canvas'); c.width = h.w; c.height = h.h;
        const x = c.getContext('2d'); x.drawImage(img, h.sx, h.sy, h.w, h.h, 0, 0, h.w, h.h);
        const d = x.getImageData(0, Math.floor(h.h * 0.5), h.w, Math.floor(h.h * 0.4)).data, cnt = {};
        for (let i = 0; i < d.length; i += 4) {
          const [r, g, b, a] = [d[i], d[i + 1], d[i + 2], d[i + 3]];
          if (a < 200 || r + g + b < 200 || (b > r + 30 && b > g)) continue;
          const key = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4); cnt[key] = (cnt[key] || 0) + 1;
        }
        const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
        if (best) { const [r, g, b] = best.split(',').map(n => n * 16 + 8); col = `rgb(${r},${g},${b})`; }
      }
    } catch (e) { col = null; }
    return (this.paints[lotId] = col);
  }
  roomAt(x, y) {
    for (const r of this.rooms) if (within(r, x, y)) return r;
    if (y > this.bottom) return this.out;
    let best = this.rooms[0], bd = 1e9;
    for (const r of this.rooms) { const cx = Math.max(r.x, Math.min(r.x + r.w, x)), cy = Math.max(r.y, Math.min(r.y + r.h, y)); const d = Math.hypot(cx - x, cy - y); if (d < bd) { bd = d; best = r; } }
    return best;
  }
  keepZones() {
    const keep = [];
    for (const d of this.doors) {
      if (d.v) keep.push([d.L.x + d.L.w - 12, d.y0 - 1, d.R.x + 12, d.y1 + 1]);
      else { keep.push([d.x0 - 1, d.U.y + d.U.h - 12, d.x1 + 1, d.Lo.y + d.Lo.face + 12]); keep.push([d.leaf === 'l' ? d.x0 - 9 : d.x0 - 2, d.Lo.y, d.leaf === 'r' ? d.x1 + 7 : d.x1 + 2, d.Lo.y + d.Lo.face]); }
    }
    for (const f of this.plan.front) keep.push([f.x0 - 1, f.r.y + f.r.h - 12, f.x1 + 1, this.bottom]);
    return keep;
  }
  footprint(it) {
    if (it.k === 'shower') return [it.x + 1, it.y + 28, it.x + it.w - 1, it.y + 38];
    // the part of a piece that stands on the floor (people can't walk there)
    const r = it.room, fb = r.y + r.face;
    let y0 = it.y + (it.y + it.h > fb + 14 && it.y >= fb ? it.h * 0.35 : 0);
    y0 = Math.max(y0, fb);
    return [it.x + 1, y0, it.x + it.w - 1, it.y + it.h];
  }
  buildGrid() {
    const g = this.grid = new WalkGrid(this.ww, this.wh, 4);
    for (const r of this.rooms) g.fill(r.x + 3, r.y + r.face + 3, r.x + r.w - 3, r.y + r.h - 2, 1);
    const st = (this.home && HOMEUSE.strip && HOMEUSE.strip(this)) || [0, this.ww, this.bottom + T + 16 + YARD - 6];   // (a stair landing is smaller than a lawn: js/homes.js)
    g.fill(st[0], this.bottom + T + 4, st[1], st[2], 1);
    for (const it of this.plan.items) if ((it.layer === 'solid' && (!it.on || it.k === 'chair')) ) { const [a, b, c, d] = this.footprint(it); g.block(a - 1, b, c + 1, d + 1); }
    for (const d of this.doors) {
      if (d.v) g.corridor(d, d.L.x + d.L.w - 6, d.y, d.R.x + 6, d.y);
      else g.corridor(d, d.x, d.U.y + d.U.h - 4, d.x, d.Lo.y + d.Lo.face + 4);
    }
    for (const f of this.plan.front) g.corridor({ v: false, x: f.x }, f.x, f.r.y + f.r.h - 4, f.x, this.bottom + T + 6);
    // floor you can't get to from the front door (a strip boxed in behind a bed, or by a pet's bed) comes off the walking map,
    // so nobody is ever put down or stood up in a pocket with no way out (trailer_c's bedroom corner, Clover 12-22)
    this.closePockets();
  }
  closePockets() { const g = this.grid; if (!g || !this.plan.front || !this.plan.front[0]) return; const seen = this.reach(); for (let i = 0; i < g.W * g.H; i++) if (g.walk[i] && !seen[i] && g.door[i] < 0) g.walk[i] = 0; }
  clampIn(x, y) { const [cx, cy] = this.grid.nearestFree(x, y); return this.grid.center(cx, cy); }
  route(x0, y0, x1, y1) {
    const g = this.grid, p = g.path(x0, y0, x1, y1);
    if (!p) return [[x1, y1]];
    // now and then the smoothed path clips the corner of a piece by a pixel; then walk the plain cell path instead
    const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2); for (let k = 1; k < n; k++) if (!g.free(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n)) return false; for (let t = 0.05; t < 0.999; t += 0.05) if (!g.free(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; return true; };   // (the second loop: exactly where the paths test looks, so a line that only touches a cell corner counts too)
    let prev = g.center(...g.nearestFree(x0, y0)), ok = true;
    for (let k = 0; k < p.length - 1 && ok; k++) { if (!clear(prev, p[k])) ok = false; prev = p[k]; }
    if (ok) return p;
    const cells = g.astar(g.nearestFree(x0, y0), g.nearestFree(x1, y1)); if (!cells) return p;
    const pts = cells.map(([cx, cy]) => g.center(cx, cy)), out = [];
    for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; out.push(pts[j]); i = j; }
    out.push([x1, y1]);
    return out;
  }
  spot(id) { return this.spots.find(s => s.id === id); }
  easeTo(p, x, y) { const d = Math.hypot(x - p.x, y - p.y); if (d < 0.05) { p.x = x; p.y = y; p.ease = null; return; } p.ease = { x, y, v: Math.max(12, d / 0.2) }; }   // a quick slide there (about 0.2 s)
  spotPos(use) { const s = this.spots.find(q => q.use === use); return s ? { x: s.x, y: s.y } : { x: this.ww / 2, y: this.wh / 2 }; }
  spotFor(p, use, avoidBusy = true) {
    const home = new Set(tenantsIn(this.lotId)), friend = !p.me && FR.isFriend(this, p.id);
    let best = null, bs = 1e9;
    for (const s of this.spots) {
      if (s.use !== use) continue;
      if (friend && FR.isBath(s.room)) continue;   // the friends: never in a bathroom
      let sc = s.owner === p.id ? 0 : (s.owner && home.has(s.owner)) ? 200 : 20;
      if (avoidBusy && this.busy(s, p)) sc += 100;
      sc += Math.hypot(s.x - p.x, s.y - p.y) / 1000;
      if (sc < bs) { bs = sc; best = s; }
    }
    if (use === 'bed' && best && bs >= 200 && !p.me) {   // nobody sleeps in somebody else's bed: a real couch (not a kitchen chair) instead
      const cs = this.spots.filter(q => q.use === 'couch' && q.item && /couch|futon/.test((q.item.k || '') + (q.item.hk || '')) && !(avoidBusy && this.busy(q, p)));
      cs.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)); if (cs.length) return cs[0];
    }
    return best;
  }
  busy(s, me) { return this.people.some(p => p !== me && (p.spot === s.id || (p.state === 'walk' && p.target === s.id))); }
  brokenUses() { return problemsAt(this.lotId).filter(p => !PP.ELEVEN.has(p.type)).map(p => this.useFor(D.game.problems[p.type])); }   // the eleven show their own picture (fix/probpics.js)
  // a card's own spot, or else the first of its stand-ins this house has (Kip, thirteen repairs: no smoke alarm, furnace, washer... drawn yet)
  useFor(def) { return [def.spot].concat(def.stand_in || []).find(u => this.spots.some(s => s.use === u)) || def.spot; }
  brokenSpot(use) { const c = this.spots.filter(s => s.use === use); if (!c.length) return null; const home = new Set(tenantsIn(this.lotId)); return c.find(s => s.owner && home.has(s.owner)) || c.find(s => !s.owner) || c[0]; }
  isBroken(s) { return !!s && this.brokenUses().includes(s.use) && this.brokenSpot(s.use) === s; }

  // ---------------------------------------------------------- people
  // quirks you can see (PEOPLE.md "sees"): from the person maker / quirks.json via furnish.personOf
  seesOf(id) { if (!this.sees) this.sees = {}; if (!(id in this.sees)) { let q = []; try { q = FU.personOf(id, D, S).sees || []; } catch (e) {} this.sees[id] = new Set(q); } return this.sees[id]; }
  // ---- the real people (Phil and the Baileys): never picked up, never undressed, never in the bathroom; Phil, Dani and
  // Madi never in bed. When a check is unsure, the answer is the dressed, on-the-ground one.
  // Phil, the Baileys, Hannah, Alexis, Pablo: real people, who say their own written lines or nothing
  real(id) { return this.prot(id) || FR.isFriend(this, id); }
  prot(id) {
    if (!id || id === 'me') return false;
    if (/^lg_(phil|baileys)(_|$)/.test(String(id))) return true;
    try { if (PMK.isProtected(id)) return true; } catch (e) { return /^lg_/.test(String(id)); }
    const per = this.personRec(id); return !!(per && per.protected);
  }
  // a clean-house person: Phil, the Baileys, and every household with kids (Patty's isCleanHouse). Their house is a clean
  // zone: nobody undressed, no shower / bath / toilet / towel scenes. Kids-house people can still be picked up (prot() says no to that).
  cleanP(id) {
    if (!id || id === 'me') return false;
    if (this.prot(id) || this.minor(id) || FR.dressed(this, id)) return true;      // a kid in the house makes it a clean house, whoever's they are (2026-12-23)
    try { if (PMK.isCleanHouse && PMK.isCleanHouse(id)) return true; } catch (e) {}
    const per = this.personRec(id); return !!(per && (per.dressed || per.minor));
  }
  minor(id) { try { if (PMK.isMinor(id)) return true; } catch (e) {} const per = this.personRec(id); return !!(per && per.minor) || /^lg_baileys_(dani|madi)$/.test(String(id)); }
  noBed(id) { return this.prot(id) && (this.minor(id) || /^lg_phil(_|$)/.test(String(id))); }
  personRec(id) { for (const h of (D.people && D.people.households) || []) for (const q of h.people || []) if (q && q.id === id) return q; return null; }
  // a house with one of them in it (or on the lawn) is a clean zone for everybody: nobody in the shower or on the toilet
  clean() {
    if (this.home || !this.lotId) return false;
    if (this._cleanT === this.t) return this._clean;
    this._cleanT = this.t;
    return (this._clean = tenantsIn(this.lotId).some(id => this.cleanP(id)) || this.people.some(q => this.cleanP(q.id)));
  }
  // what somebody may use here: a bathroom use becomes the kitchen table, a bed becomes standing by it (or Phil's bench)
  safeUse(id, use) {
    if (!use || use === 'away' || use === 'door' || use === 'pace') return use;
    const has = u => this.spots.some(s => s.use === u);
    if ((this.prot(id) || this.clean() || FR.dressed(this, id)) && (use === 'shower' || use === 'toilet' || use === 'bath' || use === 'tub')) return has('table') ? 'table' : has('fridge') ? 'fridge' : 'couch';
    if (use === 'bed' && this.noBed(id)) return /^lg_phil/.test(String(id)) && has('desk') ? 'desk' : 'bedside';
    return use;
  }
  // somebody who works nights at the diner: woken up in the daytime, or up by themselves on their night off (lines: Juniper, in diner_lines.txt)
  nightLine(p, was) {
    const k = p && !p.me && !this.home && !this.real(p.id) ? nightState(p.id, this.clock()) : null, h = this.clock(), lie = (was ? was.use : this.useOf(p)) === 'bed'; if (!k || k === 'over' || (k === 'asleep' && !lie)) return null;
    const alone = this.people.filter(q => !q.pet && !q.me).length < 2; return UT.line(k === 'asleep' ? 'night_woken' : 'night_off', p.id, { ok: s => k === 'asleep' ? !/NOON/.test(s) || Math.abs(h - 12) < 1 : /I'm in it/.test(s) === lie && !(alone && /Everybody got up/.test(s)) });
  }
  grabLines(id) {
    const per = this.personRec(id);
    let g = [];
    try { const sp = per && PMK.speechFor(per); if (sp && sp.grab && sp.grab.length) g = sp.grab; } catch (e) {}
    if (!g.length && per && per.legend) { const L = (PMK.PM.legends || {})[per.legend] || {}; const own = per.own || {}; g = [].concat(own.grab || [], L.grab || []).map(x => String(x.line || x)); }
    return g.length ? g : ['*They don\'t budge.*', 'No thank you.'];
  }
  // you tried to lift one of them: a line instead, and Phil, after a couple of tries, goes where you wanted him
  // where the light is at night: lamps that are on (warm), and a TV somebody's watching (blue)
  nightLights(night) {
    const out = [];
    for (const it of this.plan.items) {
      if (it.lamp ? this.litOf(it, night) : /^lamp_(floor|table|lava)$/.test(it.k)) { const tall = (it.h || 10) >= 18; out.push({ x: it.x + (it.w || 10) / 2, y: it.y + (tall ? 6 : 3), r: tall ? 16 : 13, sy: 0.85, c: 'rgba(255,184,96,0.55)' }); }
      else if ((it.k === 'tv' || it.tvSet) && this.people.some(p => p.state === 'act' && this.useOf(p) === 'tv')) out.push({ x: it.x + (it.w || 38) / 2, y: it.y - 10, r: 20, sy: 0.75, c: 'rgba(110,160,255,0.6)' });
    }
    return out;
  }
  refuse(p) {
    p.tries = (p.tries || 0) + 1; p.refused = true;
    const all = this.grabLines(p.id), phil = /^lg_phil/.test(p.id), moves = l => /walks over|goes\.|brings it|where'd you want/i.test(l);
    let pool = all;
    if (phil) { const m = all.filter(moves), st = all.filter(l => !moves(l)); pool = p.tries >= 3 && m.length ? m : st.length ? st : all; p.willGo = p.tries >= 3; }
    let l = pool[(p.tries - 1) % pool.length]; if (pool.length > 1 && p.lastGrab === l) l = pool[p.tries % pool.length];
    p.lastGrab = l; p.bubbles = []; p.bubble = null; this.say(p, l, 3);
    if (p.state === 'walk') { p.state = 'wait'; p.timer = 1.2; const back = p.target; p.after = q => { q.after = null; this.think(q); }; }
  }
  open(lotId) {
    this.lotId = lotId; this.home = false; this.me = null; this.spark = null; this.marks = []; this.flash = 0; this.sees = {};
    this.loadPlan(lotId);
    this.people = []; this.fx = []; this.floaters = []; this.clockT = 0; if (tenantsIn(lotId).some(id => nightState(id, 24) || nightState(id, 12) || nightState(id, 7))) UT.load(bizRules('diner'));
    this.v.setWorld(this.ww, this.wh);
    this.v.resize(); this.fit();
    G.sawHouse(lotId);
    for (const id of tenantsIn(lotId)) {
      const want = this.routineSpot(id);
      if (this.lockedOut(id)) { const p = this.makePerson(id, 0, 0); this.people.push(p); this.toPorch(p); continue; }
      if (want === 'away') continue;
      const p = this.makePerson(id, this.ww / 2, this.wh / 2);
      this.people.push(p);
      this.place(p, want);
      p.state = 'act'; p.timer = 6 + Math.random() * 8;
    }
    PETS.spawn(this, tenantsIn(lotId));   // their cats and dogs
    this.closePockets();   // (their bowls and beds can box a corner in)
    BITS.reset(this);                     // the home bits start fresh each visit (nothing saved)
    // routines show the problems
    if (this.brokenUses().includes('shower')) { const r = this.people.find(p => p.id === 'roni'); if (r && !r.porch && this.useOf(r) !== 'bed') { this.place(r, 'shower'); r.timer = 14; } }
    setTimeout(() => { for (const p of this.people) if (['shower', 'toilet'].includes(this.useOf(p)) && p.state === 'act') this.say(p, pick(WALKIN[p.id] || WALKIN_ANY)); }, 500);
  }
  // locked out (The Key Ring, fix/fixup.js): they wait outside by the front door till it's solved or the day's over, whatever their day says (Fern)
  lockedOut(id) { return !this.home && !!this.lotId && FX.lockedOutWho(this.lotId) === id; }
  porchSpot() { const f = this.plan.front[0]; return [f.x + 13, this.bottom + T + 9]; }      // (beside the door, so nobody going in or out has to walk through them)
  toPorch(p) { [p.x, p.y] = this.porchSpot(); Object.assign(p, { porch: true, outside: true, state: 'wait', timer: 1e9, dir: 'down', spot: null, target: null, path: [], after: null, wet: 0, leaving: false, actT: 0 }); }
  walkToPorch(p) { const [x, y] = this.porchSpot(); Object.assign(p, { porch: true, state: 'walk', path: [[x, y]], spot: null, target: null, speed: 28, leaving: false, after: q => this.toPorch(q) }); }
  porch() {      // every frame: out they go, or back in once somebody's let them in
    const id = this.home ? null : FX.lockedOutWho(this.lotId);
    for (const p of this.people) {
      if (p.pet || p.me || ['held', 'fall', 'land'].includes(p.state)) continue;
      if (p.id === id && !p.porch) this.toPorch(p);
      else if (p.porch && p.id !== id) { p.porch = false; p.timer = 0; p.after = null; this.goDo(p, this.routineSpot(p.id)); }
    }
  }
  close() { BITS.reset(this); if (this.decorating()) this.decor.close(false); this.lotId = null; this.pets = []; this.plants = null; this.held = null; this.home = false; this.spark = null; this.me = null; this.talk = null; }

  // ---------------------------------------------------------- home: Grandma's basement, walked around as your own little person
  // o.spark: arrive in a streak of your colour; o.at: start standing at a use spot (e.g. 'mirror' after changing your look)
  openHome(look, o = {}) {
    this.lotId = DE.homeId(); this.home = true; this.held = null; this.marks = []; this.flash = 0; this.spark = null;
    if (this.decor) { if (this.decor.on) this.decor.close(false); this.decor.onHome(); }
    this.loadPlan(this.lotId);
    this.people = []; this.fx = []; this.floaters = []; this.clockT = 0; this.pets = [];
    this.v.setWorld(this.ww, this.wh); this.v.resize(); this.fit();
    this.look = look;
    const f = this.plan.front[0];
    this.step = { x: f.x, y: this.bottom + T + 9 };
    const p = this.me = this.makePerson('you', this.step.x, this.step.y);
    p.me = true; p.timer = 1e9; p.speed = 40;
    this.people.push(p);
    if (o.spark) this.arrive_spark();
    else if (o.at && this.spotFor(p, o.at)) { const s = this.spotFor(p, o.at); const [x, y] = this.clampIn(s.x, s.y + 6); p.x = x; p.y = y; p.state = 'act'; }
    else { const [x, y] = this.clampIn(f.x, this.bottom - 10); p.x = x; p.y = y; p.state = 'act'; }
    PETS.spawnHome(this);   // your own cat or dog (S.myPets)
    this.closePockets();
    if (this.stairs()) setTimeout(() => { if (this.home && Math.random() < 0.5) this.holler(); }, 6000 + Math.random() * 6000);
  }
  setLook(look) { this.look = look; }
  meStrip() { return this.look ? ME.bake(this.look, nudity()) : null; }
  stairs() { return this.plan && this.plan.items.find(i => i.k === 'p_stairs'); }
  // Grandma hollers down the stairs (a voice, not a person: she stays upstairs)
  holler(text) {
    const st = this.stairs(); if (!st || !this.home) return;
    let g = this.people.find(q => q.voice);
    if (!g) { g = { id: 'grandma', voice: true, hidden: true, state: 'voice', x: st.x + 9, y: st.y + 30, bubbles: [], bubble: null, actT: 0 }; this.people.push(g); }
    this.say(g, text || pick(GRANDMA_HOLLER), 2.8);
  }
  // tap the floor: walk there; tap a piece: go and use it
  homeTap(x, y) {
    const p = this.me;
    if (!p || this.spark || ['held', 'fall', 'land', 'spawn'].includes(p.state) || this.sleepCb) return;
    if (this.hitTenant(x, y) === p) { if (!p.bubble) this.say(p, pick(ME_POKE), 2); return; }
    const front = this.plan.front.find(f => Math.abs(x - f.x) < 10 && Math.abs(y - this.bottom) < 9);
    if (front) { this.ui.onHomeDoor && this.ui.onHomeDoor(); return; }
    const it = this.itemAt(x, y);
    if (it && it.lamp && it.home) {   // lamps: tap to switch on or off
      it.home.lit = !this.litOf(it, S.energy <= 0); G.save();
      uk.sfx('tick', { vol: 0.7 }); if (!p.bubble && Math.random() < 0.4) this.say(p, pick(it.home.lit ? LAMP_ON : LAMP_OFF));
      return;
    }
    if (it) {
      const s = this.spots.find(q => q.item === it && q.use !== 'window') || ((it.k === 'tv' || it.tvSet) && this.spots.find(q => q.use === 'tv'));
      if (s) return this.useSpot(s);
      if (ME_LOOK[it.k] !== undefined) {
        const [tx, ty] = this.clampIn(it.x + it.w / 2, it.y + it.h + 6);
        this.mark(tx, ty); this.walkTo(tx, ty, q => { if (ME_LOOK[it.k]) this.say(q, pick([].concat(ME_LOOK[it.k]))); });
        return;
      }
    }
    // the floor, or a wall / piece of furniture with floor close by: walk to the nearest spot you can stand
    const [tx, ty] = this.clampIn(x, y);
    if (this.grid.free(x, y) || y > this.bottom || Math.hypot(tx - x, ty - y) < 26) { this.mark(tx, ty); this.walkTo(tx, ty); }
  }
  itemAt(x, y) {
    let best = null;
    for (const it of this.plan.items) {
      if (it.layer === 'floor' || !it.w) continue;
      const pad = it.w < 14 ? 4 : 1;
      if (x < it.x - pad || x > it.x + it.w + pad || y < it.y - pad || y > it.y + it.h + pad) continue;
      const useful = this.spots.some(s => s.item === it) || it.k === 'tv' || it.tvSet || it.lamp || ME_LOOK[it.k] !== undefined;
      if (!useful) continue;
      const score = (it.layer === 'wall' ? 0 : it.sort) + (it.on ? 50 : 0);
      if (!best || score > best.score) best = { it, score };
    }
    return best && best.it;
  }
  mark(x, y) { this.marks.push({ x, y, t: 0 }); }
  walkTo(x, y, after) {
    const p = this.me;
    p.path = this.route(p.x, p.y, x, y); p.state = 'walk'; p.target = null; p.spot = null; p.after = after || null; p.anim = null; p.snack = false;
  }
  useSpot(s, after) {
    const p = this.me;
    if (s.use === 'bed' && !after) { this.ui.askBed && this.ui.askBed(); return; }
    if (p.spot === s.id && p.state === 'act') { this.meUse(p, s, true); return; }
    this.mark(s.x, s.y);
    p.path = this.route(p.x, p.y, s.x, s.y); p.state = 'walk'; p.target = s.id; p.spot = null; p.anim = null; p.snack = false;
    p.after = q => { q.spot = s.id; q.x = s.x; q.y = s.y; q.state = 'act'; q.actT = 0; if (after) after(q); else this.meUse(q, s); };
  }
  meUse(p, s, again) {
    const u = s.use, lines = ME_USE[u];
    if (u === 'coffee') { p.state = 'wait'; p.timer = uk.still() ? 0.6 : 2.4; const it = s.item; p.after = q => { q.spot = null; q.state = 'act'; q.timer = 1e9; q.snack = true; const [x, y] = this.clampIn(q.x, q.y + 4); this.easeTo(q, x, y); if (!this.mutter(q, 'coffee')) this.say(q, pick(lines), 2.6); }; if (it && !uk.still()) for (let i = 0; i < 3; i++) setTimeout(() => this.addFx('steam', it.x + it.w / 2, it.y - 1), i * 500); return; }
    if (u === 'drums' && !uk.still()) for (let i = 0; i < 4; i++) setTimeout(() => this.addFx('note', p.x + 6, p.y - 22), i * 350);
    if (u === 'plant' && s.item && !uk.still()) this.addFx('drip', s.item.x + s.item.w / 2, s.item.y + 2);
    if (u === 'mirror') { p.state = 'wait'; p.timer = 0.5; p.after = () => this.ui.openCreator && this.ui.openCreator({ from: 'home' }); return; }
    if (u === 'fridge') {
      p.state = 'wait'; p.timer = 1.8;
      p.after = q => { q.spot = null; q.state = 'act'; q.timer = 1e9; q.snack = true; const [x, y] = this.clampIn(q.x, q.y + 4); this.easeTo(q, x, y); this.say(q, pick(lines), 2.8); };
      return;
    }
    if (u === 'stove') { p.state = 'wait'; p.timer = 3.4; p.after = q => { q.spot = null; q.state = 'act'; q.timer = 1e9; const [x, y] = this.clampIn(q.x, q.y + 6); this.easeTo(q, x, y); this.say(q, pick(lines), 2.6); }; return; }
    if (u === 'washer' || u === 'dryer') { this.shakeT = 3; this.shakeK = u; if (u === 'washer' && !again) setTimeout(() => this.holler(pick(GRANDMA_WASHER)), 1300); }
    if (u === 'stairs') setTimeout(() => this.holler(), 900);
    if (u === 'drums' && !again) setTimeout(() => this.holler(pick(GRANDMA_DRUMS)), 1500);
    if ((!again || Math.random() < 0.5) && !this.mutter(p, u) && lines) this.say(p, pick(lines), 2.4);
  }
  // bed: walk over, lie down, then the night show runs
  goSleep(cb) {
    const p = this.me, s = this.spots.find(q => q.use === 'bed'); if (!p || !s) { cb(); return; }
    this.sleepCb = cb;
    this.useSpot(s, q => { q.state = 'wait'; q.timer = uk.still() ? 0.4 : 1.6; q.after = () => { const f = this.sleepCb; this.sleepCb = null; q.state = 'act'; q.timer = 1e9; f && f(); }; });
  }
  wake() {
    const p = this.me; if (!p || !this.home) return;
    const s = p.spot && this.spot(p.spot);
    if (s && s.use === 'bed') { p.spot = null; const [x, y] = this.clampIn(s.x + 4, s.y + 10); p.x = x; p.y = y; p.state = 'act'; p.anim = 'wave'; p.actT = 0; p.animEnd = 1.5; this.say(p, pick(['Morning!', 'New day, new rent.', '*yawn*']), 2.4); }
  }
  useOf(p) { const s = p.spot && this.spot(p.spot); return s ? s.use : null; }
  place(p, use) {
    use = this.safeUse(p.id, use);
    if (use === 'bedside') { const b = this.spotFor(p, 'bed', false); if (b) { [p.x, p.y] = this.bedside(b); p.spot = null; return; } }
    let s = this.spotFor(p, use);
    if (s && this.busy(s, p)) {   // somebody's already there: the next seat over, or stand beside them
      for (const u of ({ tv: ['couch', 'table'], couch: ['tv', 'table'], table: ['couch', 'tv'], desk: ['table', 'couch'] })[use] || []) { const q = this.spotFor(p, u); if (q && !this.busy(q, p)) { s = q; break; } }
      if (this.busy(s, p)) { const n = this.people.filter(q => q !== p && q.spot == null).length; [p.x, p.y] = this.clampIn(s.x + (n % 2 ? -14 : 14), s.y + 8 + (n >> 1) * 6); p.spot = null; return; }
    }
    if (!s) { const r = this.rooms.find(q => /liv|main/.test(q.id)) || this.rooms.find(q => !/bath/.test(q.id)) || this.rooms[0]; [p.x, p.y] = this.clampIn(r.x + r.w / 2, r.y + r.h - 6); p.spot = null; return; }
    p.x = s.x; p.y = s.y; p.spot = s.id; p.actT = 0;
  }
  makePerson(id, x, y) { return { id, x, y, spot: null, state: 'act', timer: 5, path: [], speed: 26, bubbles: [], bubble: null, actT: 0, dir: 'down', hz: 0 }; }
  clock() { return G.hour() + Math.min(1.4, this.clockT / 50); }
  routineSpot(id) { if (!this.home && (atWork(id) || FR.awayVisiting(this, id))) return 'away'; return this.safeUse(id, this.routineSpot1(id)); }
  routineSpot1(id) {
    const want = this.routineSpot0(id), q = this.home || this.prot(id) ? null : this.seesOf(id);
    if (!q || !q.size || want === 'away') return want;
    const h = this.clock(), day = h < 22, has = u => this.spots.some(s => s.use === u);
    if (q.has('night_shower') && h >= 22.5 && h < 23.4 && has('shower')) return 'shower';
    if (q.has('cooks_at_3am') && h >= 26.6 && h < 27.6 && has('stove')) return 'stove';
    if (want === 'bed' && q.has('sleeps_on_couch') && has('couch')) return 'couch';
    const lazy = ['couch', 'tv', 'table', 'window', 'desk'].includes(want);
    if (lazy && day && q.has('naps_all_day') && Math.floor(h) % 3 !== 1 && has('bed')) return 'bed';
    if (lazy && q.has('always_in_kitchen')) return Math.floor(h * 2) % 3 === 0 && has('fridge') ? 'fridge' : has('table') && Math.floor(h * 2) % 3 === 1 ? 'table' : 'stove';
    return want;
  }
  // sleeping on the couch: it's bedtime by their routine and they're on a couch
  couchSleep(p) { const sp = p.spot && this.spot(p.spot); return !!sp && sp.use === 'couch' && !this.home && this.seesOf(p.id).has('sleeps_on_couch') && this.routineSpot0(p.id) === 'bed'; }
  routineSpot0(id) {
    const td = tdef(id); if (!td || !td.routine) return 'couch';
    const h = this.clock();
    const hrs = td.routine_hours || td.routine.map((_, i) => i * 24 / td.routine.length);
    let bi = -1, bh = -1, mi = 0, mh = -1;
    hrs.forEach((v, i) => { if (v <= h && v > bh) { bh = v; bi = i; } if (v > mh) { mh = v; mi = i; } });
    return dayUse(id, td.routine[bi >= 0 ? bi : mi], h);      // on nights at a business: asleep in the daytime
  }

  // a free place to stand next to a bed, always in the bed's own room (never through the wall into the bathroom)
  bedside(b) {
    const R = b.room, side = b.x > this.ww / 2 ? -1 : 1;
    for (const [dx, dy] of [[16 * side, 10], [-16 * side, 10], [20 * side, 0], [-20 * side, 0], [26 * side, 6], [-26 * side, 6], [0, 16], [20 * side, -14], [-20 * side, -14]]) {
      const [x, y] = this.clampIn(b.x + dx, b.y + dy); if (Math.hypot(x - b.x, y - b.y) > 8 && this.roomAt(x, y).id === R && (!this.grid || this.grid.free(x, y)) && !this.people.some(q => !q.me && q.state !== 'walk' && Math.hypot(q.x - x, q.y - y) < 7)) return [x, y];
    }
    const r = this.byRoom[R] || this.roomAt(b.x, b.y); return this.clampIn(r.x + r.w / 2, r.y + r.h - 8);
  }
  goDo(p, use, opts = {}) {
    if (!p.me) use = this.safeUse(p.id, use);
    if (use === 'bedside') {   // stand next to their bed, not in it
      const b = this.spotFor(p, 'bed', false); const [tx, ty] = b ? this.bedside(b) : this.clampIn(p.x, p.y);
      p.path = this.route(p.x, p.y, tx, ty); p.state = 'walk'; p.target = null; p.after = opts.after || null; p.speed = opts.speed || 28; p.spot = null; p.forceT = 20; return;
    }
    if (use === 'away') { p.leaving = true; use = 'door'; } else if (use !== 'door') p.leaving = false;   // a new errand cancels an earlier 'away'
    let s = this.spotFor(p, use), tx, ty, target = null;
    if (s && (!this.busy(s, p) || use === 'door')) { tx = s.x; ty = s.y; target = s.id; }
    else if (s) { [tx, ty] = this.clampIn(s.x + (Math.random() < .5 ? -14 : 14), s.y + 8); }
    else { const r = this.roomAt(p.x, p.y); [tx, ty] = this.clampIn(r.x + Math.random() * r.w, r.y + r.face + 6 + Math.random() * (r.h - r.face)); }
    if (p.leaving && s) { const f = s.front || s; tx = f.x; ty = this.bottom + T + 10; target = null; }
    p.path = this.route(p.x, p.y, tx, ty);
    p.state = 'walk'; p.target = target; p.after = opts.after || null; p.speed = opts.speed || 28; p.spot = null;
  }
  arrive(p) {
    if (p.me) {
      p.spot = p.target; p.state = 'act'; p.actT = 0; p.timer = 1e9;
      if (p.wet) { p.wet = 0; p.angry = 2; }
      const f = p.after; p.after = null; if (f) f(p);
      return;
    }
    p.spot = p.target; p.state = 'act'; p.actT = 0;
    p.timer = p.forceT || (8 + Math.random() * 8); p.forceT = 0;
    if (p.leaving) { this.people = this.people.filter(x => x !== p); return; }
    if (p.wet && !p.keepWet) { p.wet = 0; p.angry = 3; }
    if (p.wet && (this.prot(p.id) || this.clean())) p.wet = 0;
    if (p.after) { const f = p.after; p.after = null; f(p); }
    else if (p.spot && Math.random() < 0.45) this.mutter(p, this.useOf(p));
  }
  think(p) {
    if (p.me) { p.timer = 1e9; return; }
    p.snack = false;
    if (BITS.think(this, p)) return;   // a home bit going (or starting): data/bits.json
    if (FR.think(this, p)) return;   // Pablo's chores
    const want = this.routineSpot(p.id);
    if (want === 'away' && this.nakedOut()) { p.timer = 3; return; }   // nobody heads out while somebody's naked on the lawn
    if (want === 'away') { this.goDo(p, 'away'); return; }
    const broken = this.brokenUses(), q = this.prot(p.id) ? new Set() : this.seesOf(p.id);
    if (want !== 'bed' && q.has('stands_at_window') && this.useOf(p) !== 'window' && Math.random() < 0.5 && this.spotFor(p, 'window')) { this.goDo(p, 'window'); p.forceT = 14 + Math.random() * 10; return; }
    if (want !== 'bed' && q.has('paces') && Math.random() < 0.55) { this.goDo(p, 'pace', { speed: 30 }); p.forceT = 0.6 + Math.random(); return; }
    if (want !== 'bed' && Math.random() < 0.45) {
      const mine = this.spots.filter(s => s.owner === p.id && !DOING.includes(s.use) && s.use !== 'window').map(s => s.use);
      let trip = (mine.length && Math.random() < 0.45) ? mine[Math.floor(Math.random() * mine.length)] : SIDE_TRIPS[Math.floor(Math.random() * SIDE_TRIPS.length)];
      if (broken.length && Math.random() < 0.4) trip = broken[Math.floor(Math.random() * broken.length)];
      if (trip !== this.useOf(p) && this.spotFor(p, trip)) { this.goDo(p, trip); return; }
    }
    if (this.useOf(p) !== want) { this.goDo(p, want); return; }
    p.timer = 8 + Math.random() * 8;
    if (Math.random() < 0.3) this.ambient(p);
  }
  ambient(p) {
    const b = this.brokenUses(), u = this.useOf(p); { const nl = u !== 'bed' && !p.offSaid && this.nightLine(p); if (nl) { p.offSaid = true; return this.say(p, nl); } }
    if (!b.includes(u) && Math.random() < 0.5 && this.mutter(p, u || 'any')) return;
    if (u === 'shower' && b.includes('shower')) return this.say(p, p.id === 'dot' ? 'COLD. NOTED.' : 'BRRR!', 2.5);
    if (u === 'sink' && b.includes('sink') && !this.real(p.id)) return this.say(p, p.id === 'dot' ? 'CATCHING IT.' : 'drip. drip. drip.', 2.5);
    if (u === 'toilet' && b.includes('toilet')) return this.say(p, 'Hm.', 2);
    if (u === 'toilet' && p.id === 'gerald') return this.say(p, 'The crossword\'s hard today.', 2.5);
    const pk = cast(p.id).pokes; if (pk && Math.random() < 0.5) this.say(p, pk[Math.floor(Math.random() * pk.length)], 2.5);
  }
  say(p, text, secs) { try { if (p && !p.me && PMK.inVoice) text = PMK.inVoice(p.id, text); } catch (e) {} p.bubbles.push({ text, secs: secs || Math.min(4.5, 1.7 + text.length * 0.05) }); }
  // Kip's speech engine, when it's loaded: D.speech.mutter(who, at) -> a line or nothing; D.speech.homeTalk(houseId) -> [[who, text], ...]
  engine(fn, ...a) { const sp = D.speech; if (!sp || typeof sp[fn] !== 'function') return null; try { return sp[fn](...a); } catch (e) { console.warn('speech.' + fn, e); return null; } }
  mutter(p, at) {
    if ((this.prot(p.id) || this.clean()) && ['shower', 'toilet', 'bed', 'bath'].includes(at)) return null;
    if (!p || p.voice || p.hidden || p.bubble || p.bubbles.length) return false;
    if (p.lastMut != null && this.t - p.lastMut < 14) return false;
    let line = this.engine('mutter', p.me ? 'you' : p.id, at || 'any');
    if (line && typeof line === 'object') line = line.line || line.text;
    if (!line) return false;
    p.lastMut = this.t; this.say(p, String(line)); return true;
  }
  // two or more people at home: now and then they talk to each other, one bubble after another
  startTalk() {
    const here = this.people.filter(p => !p.voice && !p.hidden && !p.leaving && !p.me && ['act', 'wait'].includes(p.state));
    if (here.length < 2 || this.talk || here.some(p => p.bubble)) return;
    const got = this.engine('homeTalk', this.lotId); if (!Array.isArray(got)) return;
    const ids = new Set(here.map(p => p.id));
    const lines = got.map(l => Array.isArray(l) ? l : l && [l.who, l.text || l.line]).filter(l => l && ids.has(l[0]) && l[1]);
    if (lines.length) this.talk = { lines, i: 0, wait: 0 };
  }
  runTalk(dt) {
    const T = this.talk; if (!T) return;
    T.wait -= dt; if (T.wait > 0) return;
    if (T.i >= T.lines.length) { this.talk = null; return; }
    const [who, text] = T.lines[T.i++], p = this.people.find(q => q.id === who);
    if (!p || ['held', 'fall', 'land'].includes(p.state)) { this.talk = null; return; }
    const secs = Math.min(4.5, 1.7 + String(text).length * 0.05);
    p.bubbles = []; p.bubble = { text: String(text), secs }; T.wait = secs + 0.3;
  }

  update(dt) {
    if (!this.lotId) return;
    this.v.update();
    if (this.zbtn) { const want = this.isClose() ? 'Whole house' : 'Zoom in +'; if (this.zbtn.textContent !== want) this.zbtn.textContent = want; }
    // holding someone near the edge of the view slides the view that way (when zoomed in)
    const L = this.v.lifting, dec = this.decorating();
    if ((this.held || (dec && this.decor.held)) && L && L.x != null) {
      const e = 30, sp = 240 * dt / this.v.z;
      let ex = L.x, top = L.y, bot = L.y;
      if (this.held && !dec) { const h = this.held, [, fy] = this.v.ws(h.hx, h.hy + holdOff(this, h)); top = fy - (h.pet ? 14 : 24) * this.v.z; bot = fy; }   // (Kip) the person hanging under the thumb
      const dx = ex < e ? -1 : ex > this.v.W - e ? 1 : 0, dy = top < e ? -1 : bot > this.v.H - e && !dec ? 1 : 0;
      if (dx || dy) { this.v.cx += dx * sp; this.v.cy += dy * sp; this.v.clamp(); const [wx, wy] = this.v.sw(L.x, L.y); if (dec) this.decor.drag(wx, wy); else this.drag(wx, wy); }
    }
    if (this.decor) this.decor.update(dt);
    if (!this.home) { this.talkT -= dt; if (this.talkT <= 0) { this.talkT = 25 + Math.random() * 20; this.startTalk(); } }
    this.runTalk(dt);
    this.t += dt; this.clockT += dt;
    if (this.spark) this.updateSpark(dt);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.3);
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter(m => m.t < 0.6);
    if (this.shakeT > 0) this.shakeT -= dt;
    const me = this.me;
    if (me) {
      if (me.anim && me.animEnd != null && me.actT >= me.animEnd) { me.anim = null; me.animEnd = null; }
      const u = me.state === 'act' || me.state === 'wait' ? this.useOf(me) : null;
      if (u === 'stove' && Math.random() < dt * 3) { const hp = this.spot(me.spot).item; this.addFx('steam', hp.x + 3 + Math.random() * 4, hp.y - 2); }
      const dk = me.state + '|' + (me.spot || '') + (me.snack ? 's' : '');
      if (dk !== this.doingKey) { this.doingKey = dk; this.ui.onMeDoing && this.ui.onMeDoing(); }
    }
    for (const p of this.people) if (p.outside && p.y < this.bottom) p.outside = false;
    for (const id of tenantsIn(this.lotId)) {
      if (this.nakedOut()) break;
      if (this.people.some(p => p.id === id)) continue;
      if (this.lockedOut(id)) { const p = this.makePerson(id, 0, 0); this.people.push(p); this.toPorch(p); continue; }
      const want = this.routineSpot(id);
      if (want === 'away') continue;
      const f = this.plan.front[0];
      const p = this.makePerson(id, f.x, this.bottom + T + 10);
      this.people.push(p); this.goDo(p, want);
    }
    this.porch(); const cleanZone = this.clean();
    for (const p of this.people.slice()) {
      p.actT += dt;
      if (p.wet && (cleanZone || this.prot(p.id))) { p.wet = 0; p.keepWet = false; }
      if (p.angry) { p.angry = Math.max(0, p.angry - dt); }
      if (p.bubble) { p.bubble.secs -= dt; if (p.bubble.secs <= 0) p.bubble = null; }
      if (!p.bubble && p.bubbles.length) p.bubble = p.bubbles.shift();
      if (p.ease) {   // a quick slide onto a seat or off the furniture (easeTo): never more than 3 px a frame
        if (p.state === 'held' || p.state === 'walk') p.ease = null;
        else { const E = p.ease, ex = E.x - p.x, ey = E.y - p.y, d = Math.hypot(ex, ey), st = Math.min(3, E.v * dt); if (d <= st) { p.x = E.x; p.y = E.y; p.ease = null; } else { p.x += ex / d * st; p.y += ey / d * st; } }
      }
      if (p.state === 'held') {
        p.x += (p.hx - p.x) * Math.min(1, dt * 18); p.y += (p.hy + holdOff(this, p) - p.y) * Math.min(1, dt * 18);   // (Kip) eases down under the thumb in about 0.15 s
        if (p.wet && Math.random() < dt * 10) this.addFx('drip', p.x + (Math.random() * 8 - 4), p.y - 8 - 6);
        continue;
      }
      if (p.state === 'fall') { p.hz -= dt * 140; if (p.hz <= 0) { p.hz = 0; p.state = 'land'; p.actT = 0; this.addFx('dust', p.x, p.y - 2); } continue; }
      if (p.state === 'land') { if (p.actT > 0.4) { p.state = 'act'; p.timer = 99; this.react(p); } continue; }
      if (p.state === 'wait') { p.timer -= dt; if (p.timer <= 0) { p.state = 'act'; p.timer = 0; if (p.after) { const f = p.after; p.after = null; f(p); } } continue; }
      if (p.state === 'walk') {
        const tgt = p.path[0];
        if (!tgt) { this.arrive(p); continue; }
        const dx = tgt[0] - p.x, dy = tgt[1] - p.y, d = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (d <= step) { p.x = tgt[0]; p.y = tgt[1]; p.path.shift(); }
        else { p.x += dx / d * step; p.y += dy / d * step; p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
        if (p.wet) { if (Math.random() < dt * 22) this.addFx('soap', p.x - (p.dir === 'right' ? 6 : p.dir === 'left' ? -6 : 0), p.y - 6 - Math.random() * 10); }
        continue;
      }
      if (p.state === 'act') {
        p.timer -= dt;
        const u = this.useOf(p);
        if (u === 'shower' && Math.random() < dt * 2.5) this.addFx('steam', p.x - 8 + Math.random() * 16, p.y - 34);
        if (u === 'shower' && p.id === 'gerald' && !this.brokenUses().includes('shower') && Math.random() < dt * 0.8) this.addFx('note', p.x + 10, p.y - 30);
        if (u === 'drums' && Math.random() < dt * 2) this.addFx('note', p.x + 8, p.y - 24);
        if (u === 'tv' && !p.bubble && !p.bubbles.length && Math.random() < dt * 0.12 && this.seesOf(p.id).has('talks_to_tv')) { const l = this.engine('mutter', p.id, 'tv_talk'); this.say(p, typeof l === 'string' ? l : pick(TV_TALK), 2.6); }
        if (u === 'stove' && this.clock() >= 26 && !p.bubble && !p.bubbles.length && Math.random() < dt * 0.08 && this.seesOf(p.id).has('cooks_at_3am')) this.say(p, pick(NIGHT_SNACK), 2.4);
        if (p.timer <= 0) this.think(p);
      }
    }
    PETS.update(this, dt); FR.update(this, dt); BITS.update(this, dt);
    for (const f of this.fx) { f.life -= dt; f.age += dt; f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt; if (f.g) f.vy += f.g * dt; }
    this.fx = this.fx.filter(f => f.life > 0);
    for (const f of this.floaters) { f.life -= dt; f.y -= dt * 12; }
    this.floaters = this.floaters.filter(f => f.life > 0);
  }
  addFx(k, x, y) {
    const f = { k, x, y, vx: 0, vy: 0, life: 1, age: 0 };
    if (k === 'soap') { f.size = 1 + Math.floor(Math.random() * 4); f.vx = (Math.random() - .5) * 6; f.vy = -5 - Math.random() * 5; f.life = 2 + Math.random() * 1.5; }
    if (k === 'drip') { f.vy = 12; f.g = 50; f.life = 0.4; }
    if (k === 'steam') { f.vy = -7; f.vx = (Math.random() - .5) * 3; f.life = 1.5; }
    if (k === 'dust') { f.life = 0.26; }
    if (k === 'note') { f.vy = -9; f.vx = 3; f.life = 1.6; }
    this.fx.push(f);
  }

  // Olive's menu plays a reaction once: 'happy' | 'eat' | 'grumpy' | 'back_turned' (Bear only)
  petReact(id, anim) { return PETS.react(this, id, anim); }
  // ---------------------------------------------------------- pick up
  hitTenant(x, y) {
    let best = null, bd = 1e9;
    const r = 22 / this.v.z; // a 44 css px box at any zoom
    for (const p of this.people) {
      if (p.state === 'fall' || p.state === 'land' || p.leaving || p.hidden || p.voice || p.state === 'spawn') continue;
      const h = p.hit; if (!h) continue;
      const cx = (h[0] + h[2]) / 2, cy = (h[1] + h[3]) / 2;
      const rx = Math.max((h[2] - h[0]) / 2 + 4, r), ry = Math.max((h[3] - h[1]) / 2 + 4, r);
      const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
      if (dx > rx || dy > ry) continue;
      const d = Math.hypot(dx / rx, dy / ry);
      if (d < bd) { bd = d; best = p; }
    }
    if (best && !best.me && cast(best.id).child && ['shower', 'toilet'].includes(this.useOf(best))) return null; // never
    if (best && best.me && (this.spark || this.sleepCb)) return null;
    return PETS.hit(this, x, y, best, best ? bd : null);   // or a cat or a dog, if that's nearer the thumb
  }
  doing(p) {
    if (p.state === 'walk') return 'walking';
    const u = this.useOf(p);
    return DOING.includes(u) || ['window', 'sink', 'door', 'desk', 'washer'].includes(u) ? u : 'any';   // the named people's pick-up lines for those places
  }
  lift(p, x, y) {
    if (p && p.pet) return PETS.lift(this, p, x, y);
    if (!p.me && this.prot(p.id)) return this.refuse(p);
    if (p.me) {
      p.was = { doing: this.doing(p), use: this.useOf(p) }; p.fromShower = p.was.doing === 'shower';
      p.state = 'held'; p.hx = x; p.hy = y; p.hz = 6; p.path = []; p.spot = null; p.actT = 0; p.after = null; p.anim = null; p.snack = false;
      this.holdClamp(p, x, y); p.liftFrom = { x: p.x, y: p.y, fx: p.hx, fy: p.hy };   // (Kip) let go without moving: back where they stood
      p.wet = p.fromShower ? 1 : 0; p.bubbles = []; p.bubble = null;
      this.say(p, pick(p.wet ? ME_HELD_WET : ME_HELD), 3);
      this.held = p; this.ui.onPickup && this.ui.onPickup(p);
      return;
    }
    p.was = { doing: this.doing(p), use: this.useOf(p) };
    p.fromShower = p.was.doing === 'shower';
    p.state = 'held'; p.hx = x; p.hy = y; p.hz = 6; p.path = []; p.spot = null; p.actT = 0; p.after = null; p.leaving = false;
    this.holdClamp(p, x, y); p.liftFrom = { x: p.x, y: p.y, fx: p.hx, fy: p.hy };   // (Kip) let go without moving: back where they stood
    p.wet = p.fromShower ? 1 : 0;
    p.bubbles = []; p.bubble = null;
    const spam = G.registerGrab(p.id); p.spam = this.real(p.id) ? null : spam;   // the real five only ever say their own lines
    this.say(p, p.spam || (p.fromShower ? ((G.showerLine && G.showerLine(p.id)) || (p.id === 'feather' ? 'no.' : p.id === 'dot' ? 'I AM IN THE SHOWER.' : 'HEY! I\'M IN THE SHOWER!')) : G.heldLine(p.id)), 3);
    BITS.lifted(this, p);   // grabbed mid-bit: the bowl or the vacuum comes along
    this.held = p;
    this.ui.onPickup && this.ui.onPickup(p);
  }
  drag(x, y) {
    if (!this.held) return;
    if (this.held.refused) return;
    // keep the held tenant inside the visible part of the view, even if the finger slides off it
    this.holdClamp(this.held, x, y);
  }
  // (Kip) the one hanging under your thumb stays on screen, head and feet; the finger itself is free (up over the top bar is fine)
  holdClamp(h, x, y) {
    const v = this.v, [l, t] = v.sw(0, 0), [r, b] = v.sw(v.W, v.H), off = holdOff(this, h), tall = h.pet ? 12 : 22, F = this.freeBox();
    if (F) { x = Math.max(F[0], Math.min(F[2], x)); y = Math.max(F[1] - off, y); }   // never hanging out past the house's sides or above its top floor
    h.hx = Math.max(l + 8, Math.min(r - 8, x)); h.hy = Math.max(t + tall + 2 - off, Math.min(b - 3 - off, y));
  }
  drop(p, x, y) {
    if (p && (p.state === 'held' || p.pet) && !p.refused && this.held === p) { this.holdClamp(p, x, y); x = p.hx; y = p.hy; }   // (Kip) where the shadow is
    if (p && p.pet) return PETS.drop(this, p, x, y);
    if (p && p.refused) {   // they never left the ground; Phil, past a couple of tries, walks over there himself
      p.refused = false;
      if (p.willGo) { p.willGo = false; p.tries = 0; const [tx, ty] = this.clampIn(x, y + holdOff(this, p)); p.state = 'wait'; p.timer = 0.9; p.after = q => { q.path = this.route(q.x, q.y, tx, ty); q.state = 'walk'; q.target = null; q.spot = null; q.speed = 30; q.forceT = 12; q.after = null; }; }
      return;
    }
    this.held = null;
    let [fx, fy] = this.landAt(p, x, y); if (p.porch && fy <= this.bottom + T) [fx, fy] = this.porchSpot();      // (locked out: you can't put them down inside)
    p.x = fx; p.y = fy; p.state = 'fall'; p.hz = 6;
    let dropped = 'floor', best = 1e9, sp = null;
    for (const s of this.spots) { if (s.bitOnly) continue; const reach = DROPS[s.use] || 20, d = Math.hypot(s.x - fx, s.y - fy); if (d < reach && d / reach < best) { best = d / reach; sp = s; } }
    if (sp) dropped = DROPS[sp.use] ? sp.use : 'floor';
    if (sp && this.isBroken(sp)) dropped = 'broken';
    if (!sp) { const o = this.people.find(q => q !== p && Math.hypot(q.x - fx, q.y - fy) < 18); if (o) dropped = 'tenant'; }
    // past the front wall: put outside. Somebody straight out of the shower only goes out if the lawn is empty.
    if (!p.me && fy > this.bottom + T) {
      if (p.wet && this.people.some(q => q !== p && !q.hidden && q.y > this.bottom)) {
        const d = this.spots.find(s => s.use === 'door'); if (d) { p.x = d.x; p.y = d.y; } dropped = 'door'; sp = d || null;
      } else { dropped = 'outside'; sp = null; p.outside = true; }
    }
    if (sp && !this.busy(sp, p) && sp.use !== 'bed' && sp.use !== 'door') this.easeTo(p, sp.x, sp.y);
    else if (sp && p.liftFrom && fx === p.liftFrom.x && fy === p.liftFrom.y && Math.hypot(sp.x - fx, sp.y - fy) < 1.5) { /* (Rook) let go without moving, still over the bed they were in: stay put, no trip to the floor beside it */ }
    else if (dropped !== 'outside' && !this.grid.free(p.x, p.y)) { const [a, b] = this.clampIn(p.x, p.y); p.x = a; p.y = b; }
    p.dropped = dropped; p.droppedSpot = sp ? sp.id : null;
  }
  // (Kip) the box around every floor spot somebody can stand on (house and yard), world px
  freeBox() {
    const g = this.grid; if (!g || !g.walk) return null; if (g._fb !== undefined) return g._fb;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let cy = 0; cy < g.H; cy++) for (let cx = 0; cx < g.W; cx++) if (g.walk[g.i(cx, cy)]) { if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
    return (g._fb = x1 < 0 ? null : [x0 * g.c + g.c / 2, y0 * g.c + g.c / 2, x1 * g.c + g.c / 2, y1 * g.c + g.c / 2]);
  }
  // (Kip) where a held one will land: under their feet, where the shadow is; a finger that never moved puts them back where they stood
  landAt(p, x, y) {
    const L = p.liftFrom;
    if (L && Math.hypot(x - L.fx, y - L.fy) * this.v.z < 10) return [L.x, L.y];   // under 10 screen pixels of finger travel
    // (Rook) out on the lawn they land right where their feet hang, however deep that is, so the shadow is never up behind their head
    const fy = y + holdOff(this, p), F = this.freeBox(); if (!p.me && F && fy > F[3]) return [Math.max(F[0], Math.min(F[2], x)), fy];
    return this.clampIn(x, fy);
  }
  holdOff(p) { return holdOff(this, p); }                                   // (Kip) for pets.js and squat.js
  heldBubble(ctx, x, feetY, headY, text, k, o) { return heldBubble(this, ctx, x, feetY, headY, text, k, o); }
  // someone naked (straight out of the shower) on the lawn
  nakedOut() { return this.people.some(q => q.outside && q.wet); }
  overYard() { const h = this.held; return !!h && !h.me && h.hy + holdOff(this, h) > this.bottom + T; }
  // put outside: they yell, then come back in by the front door (shoving it if it sticks)
  reactOutside(p, was) {
    let e = p.spam ? null : G.pickReaction(p.id, was.doing, 'outside');
    if (e && e.dropped !== 'outside') e = Object.assign({}, e, { lines: [] });   // general pickup lines don't fit the lawn
    const wet = was.doing === 'shower', from = ['shower', 'toilet', 'bed'].includes(was.doing);
    if (!e) e = { result: from ? 'go_back' : (Math.random() < 0.5 ? 'stomp_off' : 'go_along'), lines: [], hearts: 0, anim: wet ? 'wet_run' : 'none' };
    const outWet = () => (G.showerBackLine && G.showerBackLine(p.id)) || pick(OUT_WET);   // Juno's run-back lines first (reactions.json)
    if ((!e.lines || !e.lines.length) && !this.real(p.id)) e.lines = [wet ? outWet() : pick(was.doing === 'toilet' ? OUT_TOILET : was.doing === 'bed' ? OUT_BED : OUT_ANY)];
    if (!e.lines) e.lines = []; { const nl = was.use === 'bed' && !p.spam && this.nightLine(p, was); if (nl) e = Object.assign({}, e, { lines: [nl] }); }
    p.lastReaction = e; p.bubble = null; p.bubbles = [];
    for (const l of e.lines) this.say(p, l);
    const n = G.pickHearts(p.id, e.hearts || 0);
    if (n) this.floaters.push({ x: p.x, y: p.y - 28, good: n > 0, life: 1.6 });
    this.ui.onReact && this.ui.onReact(p, e, n);
    const back = was.use && was.use !== 'away' ? was.use : this.routineSpot(p.id);
    if (wet || from || e.result === 'go_back') {
      p.angry = 3; p.state = 'wait'; p.timer = wet ? 0.5 : 0.9;
      if (wet) { p.wet = 1; p.shiver = 0.5; }
      p.after = q => this.reenter(q, back, wet ? 64 : 40, wet);
      return;
    }
    if (e.result === 'go_along') { p.dir = 'down'; p.state = 'wait'; p.timer = 40 + Math.random() * 25; p.after = q => this.reenter(q, this.routineSpot(q.id), 28, false); return; }
    p.angry = 6; p.state = 'wait'; p.timer = 1; p.after = q => this.reenter(q, back, 34, false);
  }
  reenter(p, use, speed, wet) {
    if (use === 'away') { p.wet = 0; this.goDo(p, 'away'); return; }
    const f = this.plan.front.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a));
    const go = q => { q.keepWet = false; this.goDo(q, use, { speed }); q.wet = wet ? 1 : 0; };
    p.wet = wet ? 1 : 0;
    if (!this.brokenUses().includes('door')) return go(p);
    // the sticky front door: stuck on the step, shoving it
    p.keepWet = true; p.path = this.route(p.x, p.y, f.x, this.bottom + T + 7); p.state = 'walk'; p.target = null; p.speed = speed; p.spot = null;
    p.after = q => {
      q.dir = 'up'; q.state = 'wait'; q.shove = 2.4; q.timer = 2.4; q.bubble = null; q.bubbles = []; if (!this.real(q.id)) this.say(q, pick(SHOVE), 2.2);
      q.after = r => { r.shove = 0; this.addFx('dust', f.x, this.bottom + 1); go(r); };
    };
  }
  react(p) {
    if (p.me) return this.meReact(p);
    if (p.porch) return this.walkToPorch(p);
    const was = p.was || { doing: 'any' };
    if (p.dropped === 'outside') return this.reactOutside(p, was);
    let e;
    if (p.spam) e = { result: was.doing === 'shower' ? 'go_back' : 'stomp_off', lines: [], hearts: 0, anim: was.doing === 'shower' ? 'wet_run' : 'none' };
    else e = G.pickReaction(p.id, was.doing, p.dropped) || { result: 'go_back', lines: ['...'], hearts: 0, anim: 'none' };
    { const nl = was.use === 'bed' && !p.spam && this.nightLine(p, was); if (nl) e = Object.assign({}, e, { lines: [nl] }); }
    p.lastReaction = e; p.wet = 0; p.bubble = null; p.bubbles = [];
    for (const l of e.lines || []) this.say(p, l);
    const n = G.pickHearts(p.id, e.hearts || 0);
    if (n) this.floaters.push({ x: p.x, y: p.y - 28, good: n > 0, life: 1.6 });
    this.ui.onReact && this.ui.onReact(p, e, n);
    if (BITS.landed(this, p, e)) return;   // still going with what they had in hand
    const wet = e.anim === 'wet_run' || (p.fromShower && e.result === 'go_back');
    const dsp = p.droppedSpot && this.spot(p.droppedSpot);
    if (e.result === 'go_along') {
      let use = ANIM_USE[e.anim] || (dsp ? dsp.use : null);
      if (p.dropped === 'table' && e.anim === 'sit') use = 'table';
      if (e.anim === 'shiver') { p.shiver = 4; p.state = 'wait'; p.timer = 4; p.after = q => this.think(q); return; }
      if (!use) { p.state = 'wait'; p.timer = 3.5; p.after = q => this.think(q); return; }
      // put by the front door and going along with it: they hang about there a moment ("I'll just check it"), then carry on
      if (use === 'door') { p.dir = 'up'; p.state = 'wait'; p.timer = 3.5 + Math.random() * 2; p.after = q => this.think(q); return; }
      p.forceT = 10 + Math.random() * 5;
      p.snack = e.anim === 'snack';
      if (dsp && dsp.use === use && !this.busy(dsp, p)) { this.easeTo(p, dsp.x, dsp.y); p.spot = dsp.id; p.state = 'act'; p.timer = p.forceT; p.forceT = 0; return; }
      p.state = 'wait'; p.timer = 1.4; p.after = q => this.goDo(q, use);
      return;
    }
    if (e.result === 'go_back') {
      const back = was.use || this.routineSpot(p.id);
      p.angry = 3; p.state = 'wait'; p.timer = wet ? 0.5 : 1.2;
      if (wet) { p.wet = 1; p.shiver = 0.5; }
      p.after = q => { this.goDo(q, back === 'away' ? 'door' : back, { speed: wet ? 64 : 34 }); q.wet = wet ? 1 : 0; };
      return;
    }
    if (e.result === 'stomp_off') {
      p.angry = 8;
      const here = this.roomAt(p.x, p.y).id;
      const opts = ['window', 'door', 'table', 'bed'].filter(u => { const s = this.spotFor(p, u, false); return s && s.room !== here; });
      const to = opts[Math.floor(Math.random() * opts.length)] || 'door';
      p.state = 'wait'; p.timer = 0.8;
      p.after = q => this.goDo(q, to === 'bed' ? 'window' : to, { speed: 40, after: r => { r.state = 'wait'; r.timer = 4; r.after = s => this.think(s); } });
      return;
    }
    if (e.result === 'point') {
      let tgt = null, bd = 1e9;
      for (const u of this.brokenUses()) { const sp = this.brokenSpot(u); if (!sp) continue; const d = Math.hypot(sp.x - p.x, sp.y - p.y); if (d < bd) { bd = d; tgt = sp; } }
      const doPoint = q => { q.pointAt = tgt ? tgt.x : q.x + 20; q.state = 'wait'; q.timer = 5; q.after = r => { r.pointAt = null; this.think(r); }; };
      if (!tgt || bd < 26) { doPoint(p); return; }
      const [tx, ty] = this.clampIn(tgt.x + (tgt.x > p.x ? -16 : 16), tgt.y + 6);
      p.path = this.route(p.x, p.y, tx, ty); p.state = 'walk'; p.speed = 32; p.target = null; p.after = doPoint;
    }
  }
  tap(x, y) {
    BITS.touch(this);   // the high five waits until you've left the house alone a few seconds
    if (this.decorating()) return this.decor.tap(x, y);
    const now = performance.now(), lt = this.lastTap;
    this.lastTap = { t: now, x, y };
    if (lt && now - lt.t < 320 && Math.hypot((x - lt.x) * this.v.z, (y - lt.y) * this.v.z) < 30) { this.lastTap = null; this.toggleZoom(x, y); return; }
    if (this.home) return this.homeTap(x, y);
    const p = this.hitTenant(x, y);
    if (p && p.pet) {   // Olive's Pet / Treat menu when it's there (owner left out for the player's own); otherwise a little reaction
      if (p.state === 'out' || !this.ui.onTapPet) { PETS.poke(this, p); return; }
      this.ui.onTapPet(p, p.mine ? {} : { owner: p.owner }); return;
    }
    if (p && BITS.tapped(this, p, x, y)) { this.ui.onTapTenant && this.ui.onTapTenant(p.id); return; }   // a home bit took the tap (the high five, a freeze, a wave)
    if (p) { const pk = cast(p.id).pokes || ['hi'], nl = !p.bubble && !p.bubbles.length && this.nightLine(p); if (nl) this.say(p, nl); else if (!p.bubble) this.say(p, pk[Math.floor(Math.random() * pk.length)], 2); this.ui.onTapTenant && this.ui.onTapTenant(p.id); return; }
    { const pp = PP.tap(this, x, y); if (pp) { this.ui.onTapProblem && this.ui.onTapProblem(pp); return; } }   // a tap on one of the eleven's pictures
    for (const pr of problemsAt(this.lotId)) { if (PP.ELEVEN.has(pr.type)) continue; const sp = this.brokenSpot(this.useFor(D.game.problems[pr.type])); if (sp && Math.hypot(sp.x - x, sp.y - 16 - y) < 20) { this.ui.onTapProblem && this.ui.onTapProblem(pr); return; } }
    // Fix It Up: tap a room of a house you own, then "Fix it up" (ui_fix.js)
    if (G.EXTRA.tap(this, x, y) || G.PERK.tap(this, x, y)) return;      // the marker out front says who lived there (Basil)
    if (G.owned(this.lotId) && this.ui.onTapRoom) { const r = this.roomAt(x, y); if (r) this.ui.onTapRoom(r, x, y); }
  }

  // ---------------------------------------------------------- drawing
  // which set of Mabel's frames draws this person: the legends have their own (lg_phil -> phil, lg_baileys_kelly -> bailey_kelly
  // or bailey_kelly_cap, one look a day); everybody else is drawn by their id
  sprId(p) {
    const id = p.id; if (!/^lg_/.test(id)) return id;
    if (p.spr && p.sprDay === S.day) return p.spr;
    const per = this.personRec(id), L = per && per.legend || (id.match(/^lg_([a-z]+)/) || [])[1], first = String(per && per.name || id.replace(/^lg_[a-z]+_?/, '')).toLowerCase();
    const by = (SP.legends && SP.legends.notes && SP.legends.notes.by_legend || {})[L] || {};
    const bare = first.replace(/^(mr|mrs|ms|miss|dr)\.?\s+/, ''), tail = id.replace(/^lg_[a-z]+_?/, '');
    let v = by[first] || by[bare] || by[tail] || by[L] || (L && hasAnim(L + '_idle') ? L : null);   // the friends: their own set, named after them
    if (Array.isArray(v)) v = L === 'baileys' && first === 'dez' && /^sun/i.test(G.weekday(S.day || 1)) ? v[0] : v[(S.day || 0) % v.length];   // Dez: the 4 jersey on Sundays
    p.sprDay = S.day; return (p.spr = v && hasAnim(v + '_idle') ? v : id);
  }
  personSet(p) {
    const sid = this.sprId(p);
    if (p.wet && !this.prot(p.id) && !FR.dressed(this, p.id)) return sid + (/*[full*/nudity() && !this.clean() ? '_wet' : /*full]*/'_towel');
    if (p.id === 'feather' && !this.clean() && !p.porch) return /*[full*/nudity() ? 'feather_home' : /*full]*/'feather_towel';
    return sid;
  }
  personAnim(p) {
    const bl = BITS.blunt(this, p); if (bl) return bl;   // 79: his hands are full, so he doesn't change to his talking frames
    const fa = FR.anim(this, p); if (fa) return fa;   // Pablo cleaning, Phil standing majestic, Alexis talking
    const ba = BITS.anim(this, p); if (ba) return ba;   // a home bit's pose
    const set = this.personSet(p);
    const sid = this.sprId(p), a = n => hasAnim(set + '_' + n) ? set + '_' + n : (hasAnim(sid + '_' + n) ? sid + '_' + n : sid + '_idle');
    if (p.state === 'held') return [a('held'), p.actT];
    if (p.state === 'fall' || p.state === 'land') return [a('land'), p.actT];
    if (p.state === 'walk') return [p.wet ? a('run_' + p.dir) : a('walk_' + p.dir), p.actT];
    if (p.shove > 0) return [p.wet ? a('run_up') : a('walk_up'), p.actT * 2];
    if (p.wet) return [a('shiver'), p.actT];
    if (p.pointAt != null) return [a(p.pointAt < p.x ? 'point_left' : 'point_right'), 0];
    if (p.shiver > 0) return [a('shiver'), p.actT];
    if (p.state === 'act' || p.state === 'wait') {
      const sp = p.spot && this.spot(p.spot);
      const act = sp ? sp.act : 'idle';
      if (sp && sp.use === 'desk' && sp.item && sp.item.k === 'workbench' && hasAnim(sid + '_hammer')) return [sid + '_hammer', p.actT];
      if (act === 'sleep' || this.couchSleep(p)) return [a('sleep'), p.actT];
      if (act === 'shower') return [a('shower'), p.actT];
      if (act === 'toilet') return [a('toilet'), p.actT];
      if (act === 'cook') return [a('cook'), p.actT];
      if (act === 'sit') return [this.seatUp(p) != null && (hasAnim(set + '_seat') || hasAnim(sid + '_seat')) ? a('seat') : a('sit'), p.actT];   // on the cushion (Clover)
      if (act === 'fridge') return [a('fridge'), p.actT * 0.55];
      if (act === 'back') return [set + '_walk_up_0', -1];
      if (p.bubble) return [a('talk'), p.actT];
      if (p.snack) return [(set === 'feather_towel' ? set : sid) + '_fridge_2', -1];
      return [(Math.floor(p.actT * 0.5) % 5 === 0) ? a('blink') : a('idle'), p.actT];
    }
    return [a('idle'), p.actT];
  }
  using(it) { return this.people.some(p => (p.state === 'act' || (p.me && p.state === 'wait')) && p.spot && this.spot(p.spot).item === it); }
  litOf(it, night) {
    const h = it.home || {};
    if (it.tvSet || it.k === 'tv') return this.people.some(p => p.state === 'act' && this.useOf(p) === 'tv');
    if (it.hk === 'heater') return h.lit != null ? !!h.lit : this.people.some(p => p.spot && (this.spot(p.spot) || {}).item === it);
    if (it.lamp || /^lamp_/.test(it.k)) { const k = G.RULES.lit(this, it, night); if (k != null) return k; }      // (a house rule about lights, Basil)
    if (it.lamp || /^lamp_/.test(it.k)) return h.lit != null ? !!h.lit : night;
    return false;
  }
  drawItem(ctx, it, R, night) {
    if (BITS.hidden(it)) return;   // (bits.js draws the walking washer)
    const b = this.decor && it.uid ? this.decor.bounceOf(it.uid) : 0;
    if (!b && !it.flip) return this.drawItem0(ctx, it, R, night);
    ctx.save();
    if (b) { const cx = it.x + it.w / 2, by = it.y + it.h, k = 1 + b * 0.04; ctx.translate(cx, by); ctx.scale(1 / k, k); ctx.translate(-cx, -by); }
    if (it.flip) { ctx.translate(2 * it.x + it.w, 0); ctx.scale(-1, 1); }
    this.drawItem0(ctx, it, R, night);
    ctx.restore();
  }
  drawHomeItem(ctx, it, R, night) {
    if (/^page_/.test(it.hk || '') && DE.PAGE.draw) return DE.PAGE.draw(ctx, it.home, it.x, it.y);   // a front page on the wall (Fern)
    const h = it.home, f = DE.frameOf(h, this.litOf(it, night) || (it.hk === 'heater' && this.litOf(it, night)));
    if (it.layer === 'door' && this.drawBeads(ctx, it)) return;
    if (!drawHome(ctx, f, it.x, it.y)) { R(it.x, it.y, it.w, it.h, INK); R(it.x + 1, it.y + 1, it.w - 2, it.h - 2, '#b9b7c0'); }
    const fau = DE.faucetOf(h); if (fau) drawHome(ctx, fau, it.x + 4, it.y - 5);
  }
  // a bead curtain in a side doorway: strands seen from above
  drawBeads(ctx, it) {
    const d = this.doors[it.door]; if (!d || !d.v) return false;
    const pal = (SP.homeData.palette || {})[it.home.c] || ['#f6a', '#c48', '#824'];
    for (let y = d.y0; y < d.y1; y += 2) for (let x = 0; x < T; x += 2) { ctx.fillStyle = pal[(x + y) % 3]; ctx.fillRect(d.x + x, y, 1, 1); }
    ctx.fillStyle = INK; ctx.fillRect(d.x - 1, d.y0 - 1, T + 2, 1);
    return true;
  }
  drawItem0(ctx, it, R, night) {
    if (it.frame && it.home) return this.drawHomeItem(ctx, it, R, night);
    const K = it.tint && FABRIC.has(it.k) ? (n, x, y) => drawKitTint(ctx, n, x, y, it.tint) : (n, x, y) => drawKit(ctx, n, x, y);
    const s0 = this.spots.find(s => s.item === it);
    const broken = it.broken || (s0 && this.isBroken(s0));
    switch (it.k) {
      case 'shower': return K(broken ? 'shower_broken' : (this.using(it) ? 'shower_base' : 'shower_open'), it.x, it.y);
      case 'toilet': return K(broken ? 'toilet_broken' : 'toilet', it.x, it.y);
      case 'stove': return K(this.using(it) ? 'stove_on' : 'stove', it.x, it.y);
      case 'fridge': return broken ? K('fridge_broken', it.x, it.y - 3) : this.using(it) ? K('fridge_open', it.x - 5, it.y) : K('fridge_closed', it.x, it.y);
      case 'window': return broken ? K('window_broken', it.x, it.y) : it.style ? K('curtain_rod_window_' + it.style, it.x - 2, it.y - 2) : K('window', it.x, it.y);
      case 'tv': return K(this.litOf(it, night) ? 'tv_on' : 'tv_off', it.x, it.y);
      case 'couch': K('couch_back', it.x + 3, it.y - 4); return K('couch_front', it.x, it.y);
      case 'lamp_floor': { const lit = this.litOf(it, night), f = 'floor_lamp_standard_cream_front'; if (homeHas(f)) return drawHome(ctx, lit && homeHas(f + '_on') ? f + '_on' : f, it.x, it.y); return K(lit ? 'lamp_floor_on' : 'lamp_floor_off', it.x, it.y + 11); }
      case 'p_stairs': if (homeHas('stairs_basement')) return drawHome(ctx, 'stairs_basement', it.x, it.y); break;
      case 'lamp_table': return K(this.litOf(it, night) ? 'lamp_table_on' : 'lamp_table_off', it.x, it.y);
      case 'p_hiwindow': if (homeHas('window_high')) return drawHome(ctx, 'window_high', it.x - 2, it.y - 1); break;
      case 'desk': K('desk', it.x, it.y); return K('computer', it.x + 1, it.y - 6);
      case 'workbench': if (homeHas('legend_phil_workbench')) drawHome(ctx, 'legend_phil_workbench', it.x, it.y - 5); else { K('desk', it.x, it.y); PROC.workbench_tools[2](R, it.x, it.y - 5, this.t); } if (homeHas('legend_phil_stool')) return drawHome(ctx, 'legend_phil_stool', it.x - 2, it.y + it.h - 6); return PROC.p_stool_wip[2](R, it.x + 1, it.y + it.h - 5, this.t);   // the stool on the floor at the bench's front-left, top 5 px up, right under his hammer
      case 'p_longcouch': return this.drawLong(ctx, it);
      case 'p_longtable': return this.drawLongTable(R, it, ctx);
      case 'counter_sink': K('counter_sink', it.x, it.y); K('faucet', it.x + 4, it.y - 4); if (broken) { const dy = (this.t * 18) % 8; R(it.x + 6, it.y + 1 + dy, 1, 2, '#3d8fe0'); } return;
    }
    if (it.k === 'p_hotplate') { const f = 'stove_hot_plate_white_front' + (this.using(it) ? '_on' : ''); if (homeHas(f)) return drawHome(ctx, f, it.x, it.y); return PROC.p_hotplate[2](R, it.x, it.y, this.t, this.using(it)); }
    if (/^(trailer|legend)_/.test(it.k) && homeHas(it.k)) return drawHome(ctx, night && homeHas(it.k + '_on') ? it.k + '_on' : it.k, it.x, it.y);
    if ((it.k === 'washer' || it.k === 'dryer') && this.shakeT > 0 && this.shakeK === it.k) return K(it.k, it.x + ((Math.floor(this.t * 20) % 2) ? 0.6 : -0.6), it.y);
    if (it.k === 'p_console' && homeHas('legend_console')) return drawHome(ctx, 'legend_console', it.x, it.y);   // Mabel's console
    if (PROC[it.k] && !(SP.house && SP.house.frames[it.k])) return PROC[it.k][2](R, it.x, it.y, this.t);
    if (!(SP.house && SP.house.frames[it.k]) && homeHas(it.k)) return drawHome(ctx, it.k, it.x, it.y);
    K(it.k, it.x, it.y);
  }
  // a couch for four: Mabel's couch, its middle stretched (arms kept), in the household's color
  drawLong(ctx, it) {
    if (homeHas('legend_long_couch_l') && homeHas('legend_long_couch_m') && homeHas('legend_long_couch_r')) {   // Mabel's: arm, seat tiles (the afghan on the first), arm. Already rust, so no tint
      drawHome(ctx, 'legend_long_couch_l', it.x, it.y); drawHome(ctx, 'legend_long_couch_r', it.x + it.w - 9, it.y);
      for (let dx = 9, i = 0; dx < it.w - 9; dx += 18, i++) { const ww = Math.min(18, it.w - 9 - dx), n = i === 0 && homeHas('legend_long_couch_m_afghan') ? 'legend_long_couch_m_afghan' : 'legend_long_couch_m';
        if (ww === 18) drawHome(ctx, n, it.x + dx, it.y); else { const f = SP.home.frames[n]; ctx.drawImage(SP.home.img, f[0], f[1], ww, f[3], it.x + dx, it.y, ww, f[3]); } }
      return;
    }
    const src = (n) => it.tint ? tintedKit(n, it.tint) : null, img = SP.house && SP.house.img, fr = n => SP.house && SP.house.frames[n];
    const piece = (n, x, y, w) => {
      const f = fr(n); if (!f) return; const c = src(n), sx = c ? 0 : f[0], sy = c ? 0 : f[1], im = c || img, fw = f[2], fh = f[3], arm = Math.min(9, fw >> 2), mid = fw - arm * 2;
      ctx.drawImage(im, sx, sy, arm, fh, x, y, arm, fh);
      for (let dx = arm; dx < w - arm; dx += mid) { const ww = Math.min(mid, w - arm - dx); ctx.drawImage(im, sx + arm, sy, ww, fh, x + dx, y, ww, fh); }
      ctx.drawImage(im, sx + fw - arm, sy, arm, fh, x + w - arm, y, arm, fh);
    };
    piece('couch_back', it.x + 3, it.y - 4, it.w - 6); piece('couch_front', it.x, it.y, it.w);
  }
  // Sunday's table: long, with a cloth
  drawLongTable(R, it, ctx) {
    const x = it.x, y = it.y, w = it.w;
    if (ctx && homeHas('legend_long_table_l') && homeHas('legend_long_table_m') && homeHas('legend_long_table_r')) {   // Mabel's cloth: end, repeating middle, end; the dish is still ours
      drawHome(ctx, 'legend_long_table_l', x, y); drawHome(ctx, 'legend_long_table_r', x + w - 6, y);
      for (let dx = 6; dx < w - 6; dx += 8) { const ww = Math.min(8, w - 6 - dx), f = SP.home.frames.legend_long_table_m; ctx.drawImage(SP.home.img, f[0], f[1], ww, f[3], x + dx, y, ww, f[3]); }
      R(x + Math.round(w / 2) - 3, y + 3, 6, 4, INK); R(x + Math.round(w / 2) - 2, y + 4, 4, 2, '#e8a33a'); return;
    }
    R(x + 1, y + 12, 2, 4, '#6b4a2e'); R(x + w - 3, y + 12, 2, 4, '#6b4a2e');
    R(x, y, w, 13, INK); R(x + 1, y + 1, w - 2, 11, '#f4efe2');
    for (let i = 0; i < w - 2; i += 4) for (let j = 0; j < 11; j += 4) if (((i + j) >> 2) % 2 === 0) R(x + 1 + i, y + 1 + j, Math.min(2, w - 2 - i), Math.min(2, 11 - j), '#d6453f');
    R(x + 1, y + 10, w - 2, 2, 'rgba(43,35,64,.18)');
    R(x + Math.round(w / 2) - 3, y + 3, 6, 4, INK); R(x + Math.round(w / 2) - 2, y + 4, 4, 2, '#e8a33a');   // a dish in the middle
  }
  // wall tops, with the doorway gaps left open. outer = only the front (bottom) wall, which sorts with people outside
  // Side walls go down before the people (sides = true), so nobody is sliced by the wall or doorway end they stand beside;
  // the last pass puts back only the corners, where a side wall meets a back wall.
  drawBands(ctx, outer, sides) {
    const K2 = (c, n, x, y) => drawKit(c, n, x, y);
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const WH = (x, y, w) => { if (w <= 0) return; R(x, y, w, T, INK); tileKit(ctx, 'wall_top_h', x, y, w, 4); };
    const WV = (x, y, h) => { if (h <= 0) return; R(x, y, T, h, INK); tileKit(ctx, 'wall_top_v', x, y, T, h); };
    const segH = (x0, x1, y) => { let segs = [[x0, x1]]; for (const g of this.hGaps) if (Math.abs(g.y - y) < 0.5) segs = segs.flatMap(([a, b]) => (g.x1 <= a || g.x0 >= b) ? [[a, b]] : [[a, g.x0], [g.x1, b]]); for (const [a, b] of segs) WH(a, y, b - a); };
    let segV = (y0, y1, x) => { let segs = [[y0, y1]]; for (const g of this.vGaps) if (Math.abs(g.x - x) < 0.5) segs = segs.flatMap(([a, b]) => (g.y1 <= a || g.y0 >= b) ? [[a, b]] : [[a, g.y0], [g.y1, b]]); for (const [a, b] of segs) WV(x, a, b - a); };
    if (!outer && !sides) {
      const V0 = segV; let H = []; for (const r of this.rooms) H.push(r.y - T, r.y + r.h); H = [...new Set(H.map(Math.round))];
      segV = (y0, y1, x) => { ctx.save(); ctx.beginPath(); for (const y of H) ctx.rect(x - 1, y - 1, T + 2, T + 2); ctx.clip(); V0(y0, y1, x); ctx.restore(); };
    }
    for (const r of this.rooms) {
      const onFront = Math.abs(r.y + r.h - this.bottom) < 0.5;
      if (sides) { const vb = onFront ? r.y + r.h : r.y + r.h + T; segV(r.y - T, vb, r.x - T); segV(r.y - T, vb, r.x + r.w); continue; }
      if (outer) { if (onFront) segH(r.x - T, r.x + r.w + T, r.y + r.h); continue; }
      segH(r.x - T, r.x + r.w + T, r.y - T);
      if (!onFront) segH(r.x - T, r.x + r.w + T, r.y + r.h);
      const vb = onFront ? r.y + r.h : r.y + r.h + T;
      segV(r.y - T, vb, r.x - T); segV(r.y - T, vb, r.x + r.w);
    }
    if (sides) for (const d of this.doors) if (d.v) {   // the near (lower) end of a side-wall opening
      if (SP.house && SP.house.frames.doorway_v_cap_bottom) K2(ctx, 'doorway_v_cap_bottom', d.x, d.y1);
      else { R(d.x - 1, d.y1, T + 2, 4, INK); R(d.x, d.y1 + 1, T, 1, '#c99a62'); }
    }
  }
  doorLeaf(ctx, d) {
    if (d.leaf === 'none') return;
    const L = d.Lo, right = d.leaf === 'r';
    if (SP.house && SP.house.frames.door_leaf_open_r) return drawKit(ctx, right ? 'door_leaf_open_r' : 'door_leaf_open_l', right ? d.x1 : d.x0 - 7, L.y + L.face - 26);
    const x = right ? d.x1 + 2 : d.x0 - 6, y = L.y + 3, h = L.face - 4;
    ctx.fillStyle = INK; ctx.fillRect(x, y, 4, h); ctx.fillStyle = '#b07a44'; ctx.fillRect(x + 1, y + 1, 2, h - 2);
  }
  draw() {
    if (!this.lotId) return;
    const v = this.v, ctx = v.ctx, P = this.plan; if (this.home && HOMEUSE.sky) HOMEUSE.sky();
    v.screen();
    const yl = YARD_LOOK[(G.seasonNow && G.seasonNow()) || 'spring'] || YARD_LOOK.spring;
    ctx.fillStyle = yl.g; ctx.fillRect(0, 0, v.c.width, v.c.height);
    v.apply();
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const K = (n, x, y) => drawKit(ctx, n, x, y);
    const night = S.energy <= 0;
    const W = this.ww, H = this.wh, x0 = OX, x1 = OX + P.w, y0 = this.OY, y1 = this.bottom;
    const AO = 'rgba(43,35,64,0.16)', WOOD = '#b07a44';
    // yard + path to each front door (a home with no yard, up on the top floor, draws what's really out there: js/homes.js)
    const noYard = this.home && HOMEUSE.outside && HOMEUSE.outside(this, ctx);
    if (!noYard) R(-200, -200, W + 400, H + 400, yl.g);
    if (!noYard) for (let i = 0; i < 160; i++) { const gx = (i * 37) % (W + 80) - 40, gy = (i * 53) % (H + 80) - 40; R(gx, gy, 1, 2, yl.s[i % yl.s.length]); }
    if (!noYard) for (const f of P.front) { R(f.x - 7, y1 + T, 14, H - y1, yl.path); R(f.x - 7, y1 + T, 14, 2, 'rgba(43,35,64,.15)'); }
    if (this.overYard()) {   // holding somebody over the lawn: it lights up (drop = put them outside)
      const a = uk.still() ? 0.5 : 0.42 + Math.sin(this.t * 5) * 0.1;
      R(-200, y1 + T, W + 400, H + 400, `rgba(255,226,90,${a.toFixed(3)})`); R(-200, y1 + T, W + 400, 1, '#fff');
    }
    G.EXTRA.draw(this, ctx, night);   // the back fence, the deck (extras.js, Wilder)
    // roof edge (the cut)
    R(x0 - 7, y0 - 12, P.w + 14, 8, INK); R(x0 - 6, y0 - 11, P.w + 12, 6, P.roof || '#c8433a'); for (let x = x0 - 3; x < x1 + 5; x += 8) R(x, y0 - 11, 1, 6, 'rgba(0,0,0,.25)');
    R(x0 - 5, y0 - 5, P.w + 10, P.h + 10, INK);
    if (this.home && HOMEUSE.gaps) HOMEUSE.gaps(this, ctx, yl, INK);   // (beside a smaller upstairs it's outdoors, not a black hole: js/homes.js)

    const has = n => !!(SP.house && SP.house.frames[n]);
    // 1. floors (and the floor running through each doorway)
    for (const r of this.rooms) tileAny(ctx, r.floor || 'floor_wood', r.x, r.y, r.w, r.h);
    for (const d of this.doors) {
      if (d.v) { tileAny(ctx, d.L.floor, d.x, d.y0, T, d.y1 - d.y0); if (has('threshold_v')) K('threshold_v', d.x, d.y1 - 16); }
      else tileAny(ctx, d.Lo.floor, d.x0, d.y, 16, T);
    }
    G.PERK.floor(this, ctx);   // old hardwood (perks.js, Basil)
    G.RULES.floor(this, ctx);   // muddy prints (rules.js, Basil)
    // 2. shading along every wall base
    for (const r of this.rooms) {
      const fb = r.y + r.face, fh = r.h - r.face;
      if (has('floor_ao_h')) { tileKit(ctx, 'floor_ao_v', r.x, fb, 6, fh); tileKit(ctx, 'floor_ao_v_r', r.x + r.w - 6, fb, 6, fh); tileKit(ctx, 'floor_ao_h', r.x, fb, r.w, 6); }
      else { R(r.x, fb, 2, fh, AO); R(r.x + r.w - 2, fb, 2, fh, AO); tileKit(ctx, 'floor_shadow', r.x, fb, r.w, 3); }
      R(r.x, r.y + r.h - 1, r.w, 1, AO);
    }
    // 3. daylight under windows, then rugs and other floor things
    if (!night && homeHas('window_high_light')) for (const it of P.items) if (it.k === 'p_hiwindow') drawHome(ctx, 'window_high_light', it.x - 4, it.room.y + it.room.face + 1);
    if (!night) for (const it of P.items) if (it.k === 'window') { const fb = it.room.y + it.room.face; if (has('light_pool')) K('light_pool', it.x - 2, fb + 1); else R(it.x - 1, fb + 3, it.w + 2, 12, 'rgba(255,246,210,0.16)'); }
    for (const it of P.items) if (it.layer === 'floor') this.drawItem(ctx, it, R, night);
    FR.drawFloor(this, ctx);   // Pablo's shines
    // 4. back wall faces (tinted with the outside paint)
    for (const r of this.rooms) {
      if (!r.face) continue;
      tileAny(ctx, r.wall || 'wall_living', r.x, r.y, r.w, r.face);
      if (this.paint && !r.noTint) { ctx.globalAlpha = r.tint ?? (/wainscot/.test(r.wall) ? 0.16 : 0.3); R(r.x, r.y, r.w, r.face, this.paint); ctx.globalAlpha = 1; }
      R(r.x, r.y + r.face - 1, r.w, 1, 'rgba(43,35,64,.35)');
      if (r.step) R(r.x, r.y + r.face, r.w, 2, 'rgba(43,35,64,.25)');
    }
    PP.drawWall(this, ctx);   // the eleven's wall pictures: before wall things and furniture (Kip)
    G.PERK.draw(this, ctx, 'back', night);   // a house's bonus: beams, a closet (Basil)
    // 5. wall pieces
    for (const it of P.items) if (it.layer === 'wall') { this.drawItem(ctx, it, R, night); if (it.k === 'window') G.PERK.view(this, ctx, it, night); }
    FR.drawWall(this, ctx);   // Hannah's hanging plants, sills and vines (one baked picture)
    BITS.drawWall(this, ctx);   // the thermostat (bit 43), a mouse hole (41)
    G.RULES.draw(this, ctx);   // the house rules by the door, pictures, tape (Basil)
    G.PERK.draw(this, ctx, 'wall', night);   // ...sunbeams, the big shower head, the radiator (Basil)
    // 6. doorway backs, open door leaves, side-opening far caps, front door thresholds
    for (const d of this.doors) {
      if (d.v) { if (has('doorway_v_cap_top')) K('doorway_v_cap_top', d.x, d.y0 - 10); else { R(d.x - 1, d.y0 - 3, T + 2, 3, INK); R(d.x, d.y0 - 2, T, 1, '#c99a62'); } continue; }
      const L = d.Lo;
      if (has('doorway_h_back')) K('doorway_h_back', d.x0, L.y);
      else { tileAny(ctx, L.floor, d.x0, L.y, 16, L.face + 3); R(d.x0, L.y, 16, 4, 'rgba(43,35,64,.45)'); }
      this.doorLeaf(ctx, d);
    }
    for (const f of P.front) {
      if (has('frontdoor_back')) K('frontdoor_back', f.x0, y1 + T - 12);
      else { const opening = this.people.some(p => p.state === 'walk' && Math.abs(p.x - f.x) < 10 && Math.abs(p.y - y1) < 18); K(opening ? 'front_door_open' : 'front_door_closed', f.x - 8, y1 - 2); }
    }

    this.drawBands(ctx, false, true);   // side walls, under everybody

    // 4. furniture and people, sorted by where they stand
    const items = [];
    // doorway frames in the back walls sort at the foot of the wall: over anyone inside the opening, under anyone in front of it
    const footOf = d => d.Lo.y + d.Lo.face, inOpening = p => this.doors.find(d => !d.v && Math.abs(p.x - d.x) < 8 && p.y > d.Lo.y + 1 && p.y < footOf(d) + 2);
    for (const d of this.doors) if (!d.v) items.push({ y: footOf(d) + 2.6, f: () => {
      const L = d.Lo, top = d.y - 1, h = T + L.face + 2;
      if (has('doorway_h_front')) return K('doorway_h_front', d.x0, L.y);
      R(d.x0 - 2, top, 3, h, INK); R(d.x0 - 1, top + 1, 1, h - 2, WOOD);
      R(d.x1 - 1, top, 3, h, INK); R(d.x1, top + 1, 1, h - 2, WOOD);
      R(d.x0 - 2, top, 20, 4, INK); R(d.x0 - 1, top + 1, 18, 2, WOOD); R(d.x0 - 1, top + 1, 18, 1, '#cf9a5e');
    } });
    for (const it of P.items) if (it.layer === 'solid') {
      if (it.k === 'desk') { items.push({ y: it.y - 1, f: () => K('desk_chair', it.x + 12, it.y - 10) }); items.push({ y: it.y + it.h, f: () => this.drawItem(ctx, it, R, night) }); }
      else items.push({ y: it.sort + (it.on && !it.behind ? 0.3 : 0), f: () => this.drawItem(ctx, it, R, night) });
    }
    items.push({ y: y1 + T - 0.5, f: () => {   // the front wall and front door frames sort with people outside
      this.drawBands(ctx, true);
      for (const g of P.glass || []) { R(g.x, y1, g.w || 12, T, INK); R(g.x + 1, y1 + 1, (g.w || 12) - 2, 3, '#a8dcf0'); R(g.x + 2, y1 + 1, 2, 1, '#fff'); }
      for (const f of P.front) { if (has('frontdoor_front')) K('frontdoor_front', f.x0, y1 + T - 12); else { R(f.x0 - 2, y1 - 3, 3, T + 4, INK); R(f.x0 - 1, y1 - 2, 1, T + 2, WOOD); R(f.x1 - 1, y1 - 3, 3, T + 4, INK); R(f.x1, y1 - 2, 1, T + 2, WOOD); } }
      FR.drawFront(this, ctx);   // Hannah's vines up the front
    } });
    for (const p of this.people) {
      if (p.state === 'held') continue;
      let y = p.y + 0.5;
      const sp = p.spot && this.spot(p.spot);
      if (sp && sp.act === 'sleep' && (p.state === 'act' || p.state === 'wait')) y = sp.item ? sp.item.sort + 5 : y;
      if (sp && sp.sortY != null && (p.state === 'act' || p.state === 'wait')) y = sp.sortY;
      if (!inOpening(p)) for (const d of this.doors) if (!d.v && Math.abs(p.x - d.x) < 18 && p.y >= footOf(d) - 1 && y < footOf(d) + 2.7) y = footOf(d) + 2.7;   // right beside a frame: in front of it
      items.push({ y, p });
    }
    PETS.sortItems(this, ctx, items); FR.sortItems(this, ctx, items); BITS.sortItems(this, ctx, items); PP.sortItems(this, ctx, items); G.PERK.yard(this, ctx, items); G.RULES.yard(this, ctx, items); G.EXTRA.yard(this, ctx, items);
    items.sort((a, b) => a.y - b.y);
    // someone inside a back-wall doorway is cut off at the top of the opening (under the lintel)
    for (const it of items) {
      if (!it.p) { it.f(); continue; }
      const d = inOpening(it.p);
      // A wall has no floor depth: while crossing it, stand them on the threshold so they show whole inside the opening, under the lintel.
      if (d) { const py = it.p.y; it.p.y = d.Lo.y + d.Lo.face; ctx.save(); ctx.beginPath(); ctx.rect(d.x0 - 18, d.Lo.y + 1, 52, 80); ctx.rect(-500, d.Lo.y + d.Lo.face, 3000, 80); ctx.clip(); this.drawPerson(ctx, it.p); ctx.restore(); it.p.y = py; }
      else this.drawPerson(ctx, it.p);
    }
    for (const u of this.brokenUses()) { const sp = this.brokenSpot(u); if (sp) drawFx(ctx, 'fx_exclaim', sp.x + 10, sp.y - 30 + (Math.floor(this.t * 3) % 2)); }

    // 5. the wall tops (the doorway frames went in with the people, above)
    this.drawBands(ctx, false);
    for (const it of P.items) if (it.layer === 'door') this.drawItem(ctx, it, R, night);
    PP.marks(this, ctx);   // the "!" on the eleven's pictures (Kip)
    if (this.decor) this.decor.drawOver(ctx, R);

    // 6. held tenants on top of everything
    for (const p of this.people) if (p.state === 'held') this.drawPerson(ctx, p);
    PETS.drawHeld(this, ctx);
    BITS.drawOver(this, ctx);   // the leak's drops, the high-five spark, hearts

    // fx (world)
    for (const f of this.fx) {
      if (f.k === 'soap') { const pop = f.life < 0.2; drawFx(ctx, pop ? fxAnim('fx_bubble_pop', 0.2 - f.life) : 'fx_bubble_' + f.size, f.x, f.y); }
      else if (f.k === 'drip') drawFx(ctx, 'fx_drip_0', f.x, f.y);
      else if (f.k === 'steam') drawFx(ctx, fxAnim('fx_steam', f.age), f.x, f.y, Math.min(1, f.life));
      else if (f.k === 'dust') drawFx(ctx, fxAnim('fx_dust', f.age), f.x, f.y);
      else if (f.k === 'note') drawFx(ctx, 'fx_note', f.x, f.y, Math.min(1, f.life));
    }
    for (const p of this.people) {
      if (p.state === 'act' && (this.useOf(p) === 'bed' || this.couchSleep(p))) drawFx(ctx, 'fx_zzz', p.x + 12, p.y - 31 - (Math.floor(this.t * 1.5) % 2) * 2);
      if (p.angry > 0 && p.state !== 'held') drawFx(ctx, 'fx_anger', p.x + 7, p.y - 17 - (p.hz || 0) - (p.seatUp != null ? p.seatUp + 2 : 0));
    }
    for (const f of this.floaters) drawFx(ctx, f.good ? 'fx_heart_plus' : 'fx_heart_minus', f.x, f.y, Math.min(1, f.life));

    // light of the day, indoors
    const sk = sky(S.energy, S.maxEnergy);
    if (sk.a > 0) {
      const dark = `rgba(${sk.rgb[0]},${sk.rgb[1]},${sk.rgb[2]},${sk.a * 0.7})`, lights = night ? this.nightLights(night) : [];
      if (!lights.length || typeof ctx.getTransform !== 'function') { ctx.fillStyle = dark; ctx.fillRect(-900, -900, W + 1800, H + 1800); }
      else {
        // the dark goes on its own layer and each light takes it away in steps, strongest at the lamp: what's there shows
        // through in its own colors, brighter than the room, never grayed over
        const cv = ctx.canvas, c = this._dark || (this._dark = document.createElement('canvas'));
        if (c.width !== cv.width || c.height !== cv.height) { c.width = cv.width; c.height = cv.height; }
        const d = c.getContext('2d'); d.setTransform(1, 0, 0, 1, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, c.width, c.height);
        d.fillStyle = dark; d.fillRect(0, 0, c.width, c.height);
        d.setTransform(ctx.getTransform()); d.globalCompositeOperation = 'destination-out';
        for (const L of lights) for (const [dr, a] of [[0, 0.3], [-3, 0.32], [-6, 0.38]]) { d.fillStyle = `rgba(0,0,0,${a})`; pixDisc(d, L.x, L.y, L.r + dr, L.sy); }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0); ctx.restore();
        ctx.globalCompositeOperation = 'soft-light';   // a little of the light's own color, without washing anything out
        for (const L of lights) { ctx.fillStyle = L.c; pixDisc(ctx, L.x, L.y, L.r - 3, L.sy); }
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // your spark (on top of the day's light, so it glows at night too), and where you tapped
    if (this.home) this.drawSparkFx(ctx);

    // ---- screen space: speech bubbles
    v.screen();
    const k = v.dpr;
    // while decorating, the bar with the stars sits over the top of the view: bubbles stay below it
    let minTop = 0; const starRows = this.decor && this.decorating() ? this.decor.starRects() : [];
    if (this.decorating()) { const hud = document.getElementById('decoHud'); if (hud && hud.offsetParent) { const hr = hud.getBoundingClientRect(), cr = v.c.getBoundingClientRect(); minTop = Math.max(0, hr.bottom - cr.top + 4) * k; } }
    for (const p of this.people) {
      if (!p.bubble) continue;
      let top = p.y - 17 - (p.hz || 0) - (p.seatUp != null ? p.seatUp + 2 : 0);
      if (p.state === 'held' || p.dangle) {   // (Kip) hanging under your thumb: the words go under their feet or beside them
        const act0 = /^\*[^*]+\*$/.test(p.bubble.text.trim()), t0 = act0 ? p.bubble.text.trim().slice(1, -1) : p.bubble.text.replace(/\*([^*]+)\*/g, '$1');
        heldBubble(this, ctx, p.x, p.y + 2, p.y - 6 - 17, t0, k, act0 ? { size: 19, maxW: 165, bg: '#ece6f6', color: '#5a4f74' } : { size: 19, maxW: 165 });
        continue;
      }
      const [sx, sy] = v.ws(p.x, top);
      const [, fy] = v.ws(p.x, p.y + 2);
      let by = sy * k;
      if (minTop) {   // below the bar, and clear of the rooms' star rows
        const bh = bubbleH(ctx, p.bubble.text, k), bw = bubbleW(ctx, p.bubble.text, k), cw = ctx.canvas.width, m = 4 * k;
        if (by - bh - 8 * k < minTop) by = minTop + bh + 8 * k;
        const bx = Math.max(m, Math.min(cw - bw - m, sx * k - bw / 2));
        for (let pass = 0; pass < 3; pass++) for (const [x0, y0, x1, y1] of starRows) if (bx < x1 && bx + bw > x0 && by - bh - 8 * k < y1 && by - 8 * k > y0) by = y1 + 3 * k + bh + 8 * k;
      }
      const act = /^\*[^*]+\*$/.test(p.bubble.text.trim()), txt = act ? p.bubble.text.trim().slice(1, -1) : p.bubble.text.replace(/\*([^*]+)\*/g, '$1');
      drawBubble(ctx, sx * k, by, txt, k, act ? { size: 19, maxW: 165, below: fy * k, bg: '#ece6f6', color: '#5a4f74' } : { size: 19, maxW: 165, below: fy * k });
    }
    PETS.drawScreen(this, ctx);
    if (this.decor) this.decor.drawScreen(ctx);
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.5, this.flash).toFixed(3)})`; ctx.fillRect(0, 0, v.c.width, v.c.height); }
  }
  meAnim(p) {
    if (!p.me) { const ba = BITS.meAnim(this, p); if (ba) return ba; }
    const w = p.wet;
    if (p.state === 'held') return [w ? 'wet_held' : 'held', p.actT];
    if (p.state === 'fall' || p.state === 'land') return [w ? 'wet_land' : 'land', p.actT];
    if (p.state === 'walk') return [w ? 'wet_run_' + p.dir : 'walk_' + p.dir, p.actT];
    if (p.anim) return [p.anim, p.animT != null ? p.animT : p.actT];
    if (p.shove > 0) return [w ? 'wet_run_up' : 'walk_up', p.actT * 2];
    if (p.pointAt != null) return [p.pointAt < p.x ? 'point_left' : 'point_right', p.actT];
    if (w || p.shiver > 0) return [w ? 'wet_shiver' : 'shiver', p.actT];
    const sp = p.spot && this.spot(p.spot), act = sp ? sp.act : 'idle';
    if (act === 'sleep' || (!p.me && this.couchSleep(p))) return ['sleep', p.actT];
    if (act === 'shower') return ['shower', p.actT];
    if (act === 'toilet') return ['toilet', p.actT];
    if (act === 'cook') return ['cook', p.actT];
    if (act === 'sit') return [this.seatUp(p) != null && ME.hasMeAnim('seat') ? 'seat' : 'sit', p.actT];   // on the cushion (Clover)
    if (act === 'fridge') return ['fridge', p.actT];
    if (act === 'back') return ['walk_up', 0];
    if (p.bubble) return ['talk', p.actT];
    return [(p.actT % 4.2) > 4.05 ? 'blink' : 'idle', p.actT];
  }
  // a look for someone with no people.png frames (new tenants are made of the me.js doll parts)
  lookOf(id) {
    if (id in this.looks) return this.looks[id];
    let L = null;
    try { L = (D.game.cast[id] || {}).look || (tdef(id) || {}).look || ((S.tenants || {})[id] || {}).look || null; } catch (e) { L = null; }
    if (!L) { const hh = (D.people && D.people.households) || D.households || []; for (const h of hh) for (const q of h.people || []) if (q.id === id && q.look) L = q.look; }
    if (L) try { L = JSON.parse(JSON.stringify(L)); if (!this.home && this.seesOf(id).has('wears_shades_inside')) { L.glasses = 'shades'; L.glasses_color = [34, 30, 44]; } L = ME.fixLook(L); } catch (e) {}
    return (this.looks[id] = L || null);
  }
  drawPerson(ctx, p) {
    p.seatUp = null;
    if (p.hidden) return;
    if (p.me) return this.drawMe(ctx, p);
    if (!hasAnim(this.sprId(p) + '_idle')) { const look = this.lookOf(p.id); if (look && ME.ready()) { if (!BITS.drawDoll(this, ctx, p, look)) this.drawMe(ctx, p, ME.bake(look, nudity() && !this.prot(p.id) && !this.clean() && !FR.dressed(this, p.id))); FR.drawTool(this, ctx, p); BITS.drawProp(this, ctx, p); return; } }
    const [anim, t] = this.personAnim(p);
    const frame = BITS.eyes(p, t < 0 ? anim : animFrame(anim, t) || anim);   // (79: Alexis's red eyes, whatever he's doing)
    let x = p.x, y = p.y;
    const hz = p.hz || 0;
    const act = p.spot && (this.spot(p.spot) || {}).act;
    let baseY = p.y; { const sp = p.spot && this.spot(p.spot); if (sp && sp.drawY != null && (p.state === 'act' || p.state === 'wait') && Math.abs(p.x - sp.x) < 2 && Math.abs(p.y - sp.y) < 3) baseY = y = sp.drawY; }
    const lift = p.state === 'held' ? 6 + Math.sin(this.t * 8) * 0.8 : hz;
    const su = /_seat_\d+$/.test(frame) ? this.seatUp(p) : null; p.seatUp = su;   // (Clover) up on the cushion
    // soft shadow on the floor: smaller and lighter the higher they are (on a seat: just a little one under the feet)
    if (!((p.state === 'act' || p.state === 'wait') && act === 'sleep')) {
      const hd = p.state === 'held', sw = hd ? 6 : su != null ? 3.5 : Math.max(3, 6 - lift * 0.35), a = hd ? 0.36 : su != null ? 0.2 : Math.max(0.1, 0.3 - lift * 0.025);
      ctx.fillStyle = `rgba(43,35,64,${a.toFixed(3)})`;
      let shx = x, shy = y; if (hd) { [shx, shy] = this.landAt(p, p.hx, p.hy); }   // (Kip) held: a clear shadow on the floor where they'll land
      ctx.beginPath(); ctx.ellipse(Math.round(shx), Math.round(shy) + 0.5, sw, hd ? 2.2 : Math.max(1.2, 2.2 - lift * 0.08), 0, 0, 7); ctx.fill();
    }
    y = baseY - lift - (su || 0);
    if (p.shiver > 0 || (p.state === 'act' && this.useOf(p) === 'shower' && this.brokenUses().includes('shower'))) { x += (Math.floor(this.t * 18) % 2) ? 0.5 : -0.5; if (p.shiver > 0) p.shiver -= 1 / 60; }
    if (p.shove > 0) y -= (Math.floor(this.t * 9) % 2);
    if (p.bit) x += BITS.drawOffset(this, p);
    if (p.bit && p.bitFlip) { ctx.save(); ctx.translate(2 * Math.round(x), 0); ctx.scale(-1, 1); drawPersonFrame(ctx, frame, x, y); ctx.restore(); }   // a side-view bit pose facing left
    else drawPersonFrame(ctx, frame, x, y);
    FR.drawTool(this, ctx, p);
    BITS.drawProp(this, ctx, p);
    p.hit = [x - 7, y - 16, x + 7, y + 1];
  }

  // the house view draws the doll tenants itself (drawPerson -> drawMe), with the legends' own sheet first and the
  // protected / clean-house rules; having this switches Kip's stopgap doll drawing in shims.js off
  drawDoll(ctx, p) { return this.drawPerson(ctx, p); }
  seatAt(sp, c, tb) { return seatAt(sp, c, tb); }
  // (Clover 12-23) sitting right on a couch / recliner / chair facing us: how far the seated drawing goes up so the hips sit
  // on the cushion, else null (not on a seat piece, behind a table, walking, held...)
  seatUp(p) {
    if (p.state !== 'act' && p.state !== 'wait') return null;
    const sp = p.spot && this.spot(p.spot); if (!sp || sp.act !== 'sit' || (sp.use !== 'couch' && sp.use !== 'tv' && sp.use !== 'stoop') || sp.drawY != null) return null;
    const it = sp.item, hip = it && SEAT_HIP[it.k]; if (hip == null || (it.home && (it.home.turn || 'front') !== 'front')) return null;
    if (Math.abs(p.x - sp.x) >= 2 || Math.abs(p.y - sp.y) >= 3) return null;
    return Math.max(0, Math.round(sp.y - it.y - hip - SEAT_DROP));
  }
  drawMe(ctx, p, strip) {
    const [anim, t] = this.meAnim(p), [fi, flip] = ME.meFrame(anim, t);
    const act = p.spot && (this.spot(p.spot) || {}).act;
    const lift = p.state === 'held' ? 6 + Math.sin(this.t * 8) * 0.8 : (p.hz || 0);
    const su = anim === 'seat' ? this.seatUp(p) : null; p.seatUp = su;   // (Clover) up on the cushion
    if (!((p.state === 'act' || p.state === 'wait') && act === 'sleep')) {
      const hd = p.state === 'held', sw = hd ? 6 : su != null ? 3.5 : Math.max(3, 6 - lift * 0.35), a = hd ? 0.36 : su != null ? 0.2 : Math.max(0.1, 0.3 - lift * 0.025);
      ctx.fillStyle = `rgba(43,35,64,${a.toFixed(3)})`;
      let shx = p.x, shy = p.y; if (hd) { [shx, shy] = this.landAt(p, p.hx, p.hy); }   // (Kip) held: a clear shadow on the floor where they'll land
      ctx.beginPath(); ctx.ellipse(Math.round(shx), Math.round(shy) + 0.5, sw, hd ? 2.2 : Math.max(1.2, 2.2 - lift * 0.08), 0, 0, 7); ctx.fill();
    }
    let x = p.x, y = p.y - lift - (su || 0);
    if (p.shiver > 0) { x += (Math.floor(this.t * 18) % 2) ? 0.5 : -0.5; p.shiver -= 1 / 60; }
    if (p.shove > 0) y -= (Math.floor(this.t * 9) % 2);
    ME.drawMeFrame(ctx, strip || this.meStrip(), fi, flip, x, y);
    p.hit = [x - 7, y - 16, x + 7, y + 1];
  }
  meReact(p) {
    p.bubble = null; p.bubbles = []; p.state = 'act'; p.timer = 1e9;
    if (p.fromShower) {   // straight back to the shower, trailing bubbles
      p.fromShower = false; p.wet = 1; p.angry = 2; this.say(p, pick(ME_BACK_WET));
      p.state = 'wait'; p.timer = 0.6; p.after = q => { const s = this.spots.find(z => z.use === 'shower'); if (s) { q.wet = 1; this.useSpot(s); q.speed = 64; q.after = r => { r.spot = s.id; r.x = s.x; r.y = s.y; r.state = 'act'; r.speed = 40; this.meUse(r, s); }; } };
      return;
    }
    const dsp = p.droppedSpot && this.spot(p.droppedSpot);
    if (dsp && (['couch', 'tv', 'toilet', 'stove', 'fridge', 'shower', 'sink', 'window', 'coffee', 'heater', 'drums'].includes(dsp.use) || (HOMEUSE.drop || []).includes(dsp.use)) && !this.busy(dsp, p)) {
      this.easeTo(p, dsp.x, dsp.y); p.spot = dsp.id; p.actT = 0; this.say(p, pick(ME_DROP_ON));
      if (dsp.use !== 'shower') setTimeout(() => { if (p.spot === dsp.id) this.meUse(p, dsp, true); }, 1800);
      return;
    }
    this.say(p, pick(ME_DROP), 2.4);
    p.anim = 'dust'; p.actT = 0; p.animEnd = 1.6;
  }

  // ---------------------------------------------------------- the spark: arriving from the sky and zipping back up (spark.json timings)
  sparkCol() { return ME.rgb(this.look && this.look.spark ? ME.hex(this.look.spark) : uk.prefs.spark); }
  arrive_spark() {
    const p = this.me; if (!p) return;
    p.x = this.step.x; p.y = this.step.y; p.hidden = true; p.state = 'spawn'; p.anim = null; p.hz = 0;
    this.spark = { kind: 'in', t: 0, tw: [], on: {}, quick: uk.still() };
  }
  leave(done) {
    const p = this.me;
    if (!p || this.spark || p.state === 'held' || p.state === 'fall' || p.state === 'land') return false;
    const go = () => { p.path = []; p.spot = null; p.state = 'spawn'; p.anim = 'jump'; p.animT = 0; p.actT = 0; p.hz = 0; p.bubble = null; p.bubbles = []; this.spark = { kind: 'out', t: 0, tw: [], on: {}, quick: uk.still(), done }; };
    if (Math.hypot(p.x - this.step.x, p.y - this.step.y) < 3) { go(); return true; }
    p.wet = 0; p.anim = null;
    p.path = this.route(p.x, p.y, this.step.x, this.step.y); p.state = 'walk'; p.target = null; p.spot = null; p.speed = 44;
    p.after = q => { q.x = this.step.x; q.y = this.step.y; q.speed = 40; go(); };
    return true;
  }
  updateSpark(dt) {
    const s = this.spark, p = this.me; s.t += dt;
    const once = (k, f) => { if (!s.on[k]) { s.on[k] = 1; f(); } };
    if (s.kind === 'in') {
      if (s.quick) {
        once('a', () => { this.flash = 0.5; p.hidden = false; p.state = 'spawn'; p.anim = 'land'; p.actT = 0.2; uk.sfx('whoomp', { vol: 0.6 }); });
        if (s.t > 0.35) this.endArrive();
        return;
      }
      once('plink', () => uk.sfx('plink'));
      if (s.t >= 0.45) once('hit', () => { this.flash = 0.35; uk.sfx('whoomp'); uk.buzz(25); });
      if (s.t >= 0.5) once('pop', () => { p.hidden = false; p.anim = 'land'; p.actT = 0; p.hz = 5; });
      if (s.t >= 0.5 && s.t < 0.5 + 1 / 12) p.hidden = true; else if (s.t >= 0.5) p.hidden = false;
      if (s.t >= 0.5 && p.anim === 'land') p.hz = Math.max(0, 5 - (s.t - 0.5) * 40);
      if (s.t >= 0.8) once('tw', () => { const n = 4 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 6 + Math.random() * 8; s.tw.push({ x: p.x + Math.cos(a) * r, y: p.y - 10 + Math.sin(a) * r, t0: 0.8 + i * 0.1 }); } });
      if (s.t >= 0.95) once('dust', () => { p.anim = 'dust'; p.actT = 0; p.hz = 0; });
      if (s.t >= 0.95 + 0.8) this.endArrive();
      return;
    }
    // leaving
    if (s.quick) {
      once('a', () => { this.flash = 0.5; p.hidden = true; uk.sfx('plink', { vol: 0.6 }); });
      if (s.t > 0.3) this.endLeave();
      return;
    }
    if (s.t >= 0.2) once('pop', () => uk.sfx('whoomp', { vol: 0.7, rate: 1.15 }));
    if (s.t >= 0.4) once('zip', () => { p.hidden = true; uk.sfx('plink', { rate: 1.12 }); uk.buzz(15); });
    if (s.t >= 0.75) once('tw', () => { for (let i = 0; i < 3; i++) s.tw.push({ x: this.step.x + (i - 1) * 7, y: this.step.y - 4 - (i % 2) * 6, t0: 0.75 + i * 0.08 }); });
    if (s.t >= 1.25) this.endLeave();
  }
  endArrive() {
    const p = this.me; this.spark = null; p.hidden = false; p.hz = 0; p.anim = null; p.state = 'act'; p.timer = 1e9; p.actT = 0;
    const f = this.plan.front[0], [x, y] = this.clampIn(f.x, this.bottom - 12);
    this.walkTo(x, y, q => { q.anim = 'wave'; q.actT = 0; q.animEnd = 1.2; this.say(q, pick(DE.homeDef().hello || ['Home sweet basement.', 'Honey, I\'m home!', 'Home. Ish.']), 2.4); });
    this.ui.onArrived && this.ui.onArrived();
  }
  endLeave() { const s = this.spark; this.spark = null; if (this.me) { this.me.animT = null; this.me.anim = null; } if (s && s.done) s.done(); }
  // trail tiles straight up from y0 to y1 (y1 < y0), cut off below `cut`
  trail(ctx, col, x, yTop, yBottom, t, alpha = 1) {
    const fr = ME.sparkFrame('trail', t);
    for (let y = yBottom - 8; y > yTop - 8; y -= 8) ME.drawSpark(ctx, col, fr, x - 3, y, alpha);
  }
  drawSparkFx(ctx) {
    const s = this.spark, col = this.sparkCol(), st = this.step;
    for (const m of this.marks) { const k = m.t / 0.6; ctx.globalAlpha = 1 - k; ME.drawSpark(ctx, col, ME.sparkFrame('twinkle', m.t), m.x, m.y - 2); ctx.globalAlpha = 1; }
    if (!s || !ME.sparkReady()) return;
    const top = this.v.sw(0, 0)[1] - 10, len = ME.sparkLen;
    if (s.kind === 'in' && !s.quick) {
      if (s.t < 0.45) { const k = s.t / 0.45, hy = top + (st.y - top) * k * k; this.trail(ctx, col, st.x, top, hy - 12, s.t); ME.drawSpark(ctx, col, ME.sparkFrame('head', s.t), st.x, hy); }
      else {
        const f = (s.t - 0.45) / 0.3;
        if (f < 1) this.trail(ctx, col, st.x, top, st.y - 12 - (st.y - 12 - top) * f, s.t, 1 - f * 0.6);
        const bt = s.t - 0.45;
        if (bt < len('ring')) ME.drawSpark(ctx, col, ME.sparkFrame('ring', bt), st.x, st.y);
        if (bt < len('burst')) ME.drawSpark(ctx, col, ME.sparkFrame('burst', bt), st.x, st.y + 2);
        const pt = s.t - 0.5;
        if (pt >= 0 && pt < len('pop')) ME.drawSpark(ctx, col, ME.sparkFrame('pop', pt), st.x, st.y);
      }
    }
    if (s.kind === 'out' && !s.quick) {
      const pt = s.t - 0.2;
      if (pt >= 0 && pt < 0.2) ME.drawSpark(ctx, col, ['pop_2', 'pop_1', 'pop_0'][Math.min(2, Math.floor(pt * 15))], st.x, st.y);
      const zt = s.t - 0.4;
      if (zt >= 0) {
        if (zt < len('zip')) ME.drawSpark(ctx, col, ME.sparkFrame('zip', zt), st.x, st.y);
        if (zt < len('ring')) ME.drawSpark(ctx, col, ME.sparkFrame('ring', zt), st.x, st.y);
        const k = Math.min(1, zt / 0.35), hy = st.y - 16 - (st.y - 16 - (top - 20)) * k * k;
        if (k < 1) ME.drawSpark(ctx, col, ME.sparkFrame('head_up', zt), st.x, hy);
        const f = Math.max(0, (s.t - 0.75) / 0.3);
        if (f < 1) this.trail(ctx, col, st.x, k < 1 ? hy + 14 : top, st.y - 8 - (st.y - 8 - top) * f, s.t, 1 - f * 0.6);
      }
    }
    for (const w of s.tw) { const tt = s.t - w.t0; if (tt >= 0 && tt < len('twinkle')) ME.drawSpark(ctx, col, ME.sparkFrame('twinkle', tt), w.x, w.y); }
  }

  // ---------------------------------------------------------- plan check (test mode): the placement rules
  audit() {
    const out = [], P = this.plan, g = this.grid, OY = this.OY;
    const AGAINST = new Set(['p_stairs', 'bed_double', 'bed_single', 'bed_single_frame', 'bed_double_frame', 'bunk_bed', 'dresser', 'wardrobe', 'bookshelf', 'fridge', 'stove', 'counter', 'counter_sink', 'shower', 'toilet', 'washer', 'dryer', 'water_heater', 'nightstand', 'bathtub', 'sink_bath']);
    const MIDDLE = new Set(['home_spot', 'home_mower', 'home_lights', 'legend_folding_chair_back', 'legend_gym_mats', 'legend_drop_cloth', 'legend_jigsaw_table', 'legend_wrestler_table', 'legend_workbench', 'p_console', 'workbench', 'p_longtable', 'p_longcouch', 'rug_rect', 'rug_round', 'table', 'chair', 'coffee_table', 'couch', 'recliner', 'drum_kit', 'tv', 'tarot_table', 'desk', 'desk_chair', 'beanbag', 'futon', 'armchair', 'stain_floor', 'p_board', 'p_cat_orange', 'p_oranges', 'trailer_lawn_chair', 'trailer_tv_tray', 'p_stool', 'p_stairflight', 'p_doormat']);
    const CLUTTER = new Set(['legend_lamp_stand', 'legend_toolbox', 'legend_rubber_plant', 'legend_paintbrush', 'legend_mail_sacks', 'legend_guitar_stand', 'boxes_stack', 'trash_can', 'trash_bag', 'shoe_pile', 'laundry_pile', 'newspaper_stack', 'mop_bucket', 'plant', 'plant_big', 'plants_cluster', 'lamp_floor', 'lamp_lava', 'lamp_shade_pile', 'guitar_stand', 'coat_rack', 'p_papers', 'lamp_table', 'trailer_plunger', 'trailer_laundry_basket', 'trailer_box_fan', 'trailer_can_pyramid', 'p_bottles', 'p_mailboxes', 'p_bike', 'p_umbrella', 'p_boots']);
    const rect = it => [it.x, it.y, it.x + it.w, it.y + it.h];
    const inter = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0;
    const nm = it => `${it.k}@${it.x - OX},${it.y - OY}`;
    const seats = P.items.filter(i => ['p_longcouch', 'couch', 'recliner', 'bed_double', 'bed_single', 'nightstand', 'beanbag', 'armchair', 'futon'].includes(i.k) || (i.hk && /couch|recliner|bed|beanbag|side_table/.test(i.hk)));
    for (const it of P.items) {
      if (it.hk && this.home) continue;   // your own things: decorate.js checks those as you place them
      const r = it.room, fb = r.y + r.face;
      if (it.layer === 'wall') { if (it.y < r.y - 1 || it.y + it.h > fb + 1) out.push('wall piece off the wall ' + nm(it)); continue; }
      if (it.on || it.layer === 'none') continue;
      if (it.x < r.x - 1 || it.x + it.w > r.x + r.w + 1 || it.y + it.h > r.y + r.h + 1) out.push('outside its room ' + nm(it));
      if (it.hk) continue;   // a tenant's catalog piece (furnish.js): only room, doorway and overlap checks
      if (AGAINST.has(it.k)) { if (it.y > fb - 2) out.push('not against the back wall ' + nm(it)); }
      else if (CLUTTER.has(it.k)) {
        const edge = it.x <= r.x + 4 || it.x + it.w >= r.x + r.w - 4 || it.y <= fb + 4 || it.y + it.h >= r.y + r.h - 3;
        const beside = /lamp|plant/.test(it.k) && seats.some(s => s.room === r && Math.abs(it.y + it.h - (s.y + s.h)) < 24 && (Math.abs(it.x + it.w - s.x) <= 3 || Math.abs(s.x + s.w - it.x) <= 3));
        if (!edge && !beside) out.push('clutter out in the open ' + nm(it));
      } else if (!MIDDLE.has(it.k)) out.push('unclassified piece ' + it.k);
    }
    // doorways: nothing in them or touching them
    const keep = this.keepZones();
    for (const d of this.doors) {
      if (d.v) { if (d.y0 < Math.max(d.L.y + d.L.face, d.R.y + d.R.face) + 2) out.push('side door too high at ' + (d.y - OY)); if (d.y1 + 4 > Math.min(d.L.y + d.L.h, d.R.y + d.R.h)) out.push('side door too low at ' + (d.y - OY)); }
      else { if (d.x0 - 2 < d.Lo.x || d.x1 + 2 > d.Lo.x + d.Lo.w || d.x0 - 2 < d.U.x || d.x1 + 2 > d.U.x + d.U.w) out.push('doorway too close to a corner at x ' + (d.x - OX)); }
    }
    for (const it of P.items) { if (it.layer === 'floor' && /^(rug|p_stairflight|p_doormat)/.test(it.k)) continue; if (keep.some(kz => inter(rect(it), kz))) out.push('in a doorway ' + nm(it)); }   // (a stair flight and a doormat are walked over, like a rug)
    // solid pieces don't overlap
    const solid = P.items.filter(i => i.layer === 'solid' && !i.on);
    for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
      const a = rect(solid[i]), b = rect(solid[j]);
      if (Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1) out.push(`overlap ${nm(solid[i])} ${nm(solid[j])}`);
    }
    // nightstands at the bed head, TVs facing a seat
    for (const n of P.items.filter(i => i.k === 'nightstand' && !i.hk)) if (!P.items.some(b => (/^bed_/.test(b.k) || (b.hk && /bed/.test(b.hk))) && Math.abs(n.y - b.y) <= 4 && (Math.abs(n.x - (b.x + b.w)) <= 2 || Math.abs(n.x + n.w - b.x) <= 2))) out.push('nightstand not at a bed head ' + nm(n));
    for (const tv of P.items.filter(i => i.k === 'tv' || (i.tvSet && !this.home))) if (!P.items.some(s => (['p_longcouch', 'couch', 'recliner', 'beanbag', 'armchair'].includes(s.k) || (s.hk && (DE.defOf(s.hk) || {}).use === 'seat')) && s.y < tv.y && Math.min(s.x + s.w, tv.x + tv.w) - Math.max(s.x, tv.x) >= Math.min(s.w, tv.w) * 0.6)) out.push('tv not facing a seat ' + nm(tv));
    // every use spot reachable from the front door, every doorway connected
    const [fx, fy] = g.nearestFree(P.front[0].x, P.front[0].r.y + P.front[0].r.h - 6);
    const seen = new Uint8Array(g.W * g.H), q = [[fx, fy]]; seen[g.i(fx, fy)] = 1;
    while (q.length) { const [cx, cy] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (!g.ok(nx, ny)) continue; const ni = g.i(nx, ny); if (g.walk[ni] && !seen[ni]) { seen[ni] = 1; q.push([nx, ny]); } } }
    for (const s of this.spots) {
      const [cx, cy] = g.nearestFree(s.x, s.y); const [mx, my] = g.center(cx, cy);
      if (!seen[g.i(cx, cy)]) out.push(`use spot cut off ${s.id} in ${s.room} at ${s.x - OX | 0},${s.y - OY | 0}`);
      else if (Math.hypot(mx - s.x, my - s.y) > 20) out.push(`use spot hard to reach ${s.id} in ${s.room} at ${s.x - OX | 0},${s.y - OY | 0}`);
    }
    for (let i = 0; i < g.W * g.H; i++) if (g.door[i] >= 0 && !seen[i]) { out.push('doorway cut off ' + g.door[i]); break; }
    for (const it of P.items) if (!it.hk && !(SP.house && SP.house.frames[it.k]) && !homeHas(it.k) && !PROC[it.k] && !['couch', 'tv', 'lamp_floor', 'lamp_table', 'shower', 'fridge', 'window', 'workbench', 'p_longcouch', 'p_longtable'].includes(it.k)) out.push('missing piece ' + it.k);
    return [...new Set(out)];
  }
}
