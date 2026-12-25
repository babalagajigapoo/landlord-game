// Fix It Up screens (round 4, Kip): tap a room, then "Fix it up"; the card for one part (Me, Bob, Steve, Pete, honest odds);
// the paper picker shown on the real room; a round of one of Sawyer's games (js/fix/frame.js) over the house; the house
// report. Installed onto the UI class (ui.js calls install(UI)). Every new line the player reads is in FW below.
import * as G from './game.js';
import { D, S } from './game.js';
import * as uk from './uikit.js';
import * as FX from './fix/fixup.js';
import * as F from './folk.js';
import * as ME from './me.js';
import { tileHome, homeHas, hasAnim, SP } from './sprites.js';
import { say } from './words.js';
import * as LK from './fix/looks.js';
import * as LL from './fix/lulu.js';
import * as HM from './fix/honormap.js';
import * as SQ from './fix/squat.js';
import * as UH from './fix/ui_honor.js';
import * as FRH from './friendhouse.js';
globalThis.SlumYou = () => S && S.me && S.me.look;   // fix/you.js reads the player's own look from here, for any game that isn't handed one

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
const gcls = g => 'g' + String(g).replace('+', 'p');
const days = n => n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';

// ---------------------------------------------------------------- the words (one list, for Rook)
export const FW = {
  chip: room => `Fix it up: ${room}`,
  title: 'Fix it up',
  all: 'All 10',
  rooms: { kitchen: 'Kitchen', bathroom: 'Bathroom', bedroom: 'Bedroom', living: 'Living room', hall: 'Hall', laundry: 'Laundry', porch: 'Outside', house: 'The whole house' },
  asBought: 'As it was when you got it.',
  lastDone: (who, d) => `Last done by ${who}, day ${d}.`,
  worn: g => `Worn down from ${FX.an(g)} ${g}.`,
  booked: (who, d) => `${who}'s on it. Done ${days(d - S.day)}.`,
  working: (k, n) => `You've done ${k} of ${n} rounds.`,
  nextToday: 'The next round can go today.',
  nextDry: "The next round has to wait till tomorrow. It's drying.",
  redo: p => `Bob's sorry about it. He'll do it again for ${money(p)}.`,
  redoBtn: p => `Bob, again · ${money(p)}`,
  me: 'Me',
  meLine: (p, e, n) => `${money(p)} in materials · ${e} energy a round · ` + (n > 1 ? `${n} rounds, one a day` : '1 round'),
  meBest: g => `The best you can do yourself is ${FX.an(g)} ${g}.`,
  asGood: who => `It's already as good as ${who} gets.`,
  asGoodMe: "That's as good as you can do.",
  paperBtn: 'Just new paper',
  paperNote: 'Just new paper: the same job, for the look. The wall keeps its grade unless you beat it.',
  paperKept: g => `New paper's up. The walls stay ${FX.an(g)} ${g}.`,
  couldWorse: 'It could come out worse than it is.',
  oddsTap: 'Tap the bar for the numbers.',
  meNext: {
    class: g => `An evening class would get you ${FX.an(g)} ${g}.`,
    level: (lv, g) => `At level ${lv} you can take the class. That gets you ${FX.an(g)} ${g}.`,
    'own kit': g => `Your own kit would get you ${FX.an(g)} ${g}.`,
    'good kit': g => `The good kit would get you ${FX.an(g)} ${g}.`,
    jobs: (n, g) => `${n} more jobs would get you ${FX.an(g)} ${g}.`,
    'advanced class': g => `The advanced class would get you ${FX.an(g)} ${g}.`,
    ownjobs: (n, g) => `${n} more jobs with your own tools, then the advanced class: ${FX.an(g)} ${g}.`
  },
  meNo: { heat: 'Heating and air is a job for a crew.' },
  meNoAny: (part) => `You can't do the ${part} yourself yet. Call a crew for now.`,
  meGo: 'Do it',
  meBroke: "You're broke, boss.",
  meGoNext: (k, n) => `Round ${k} of ${n}`,
  meAuto: g => `Just do it (${g})`,
  meAutoNote: g => `You've got this one down. "Just do it" skips the game and gets you ${FX.an(g)} ${g}, same energy.`,
  crew: { bob: 'Bob', steve: 'Steve', pete: 'Pete' },
  when: { bob: 'today', steve: 'comes tomorrow, done in 1 to 2 days', pete: 'comes in 2 days, done in 2 to 3 days' },
  odds: o => Object.keys(o).map(g => `${g} ${o[g]}`).join(' · ') + ' in 100',
  book: who => `Book ${who}`,
  peteLocked: 'Pete works for you from level 2.',
  busyBtn: 'Busy',
  booked1: (who, d) => `${who} is booked. Done ${days(d - S.day)}.`,
  bobToday: 'Bob came straight over.',
  noRoomKid: name => `${name}'s in there. No tools in a room with a kid in it.`,
  noKidKitchen: name => `${name}'s in the kitchen. No tools in a room with a kid in it.`,
  noKidBath: name => `${name}'s in the bathroom. No tools in a room with a kid in it.`,
  bathBusy: name => `${name}'s in the bathroom. Give them a minute.`,
  noFloorRoom: 'There\'s no room here for new planks. The floors are tile.',
  // walls with holes (a Patch the Wall round goes first once that game is here; a crew patches as part of the job)
  holes: 'There are holes in the walls. They get patched first.',
  holesMe: e => `There are holes in the walls. The first round patches them (${e} energy).`,
  // pick the planks (Lay a Floor), and later the tile and the paint: the same picker
  floorTitle: 'Pick the floor',
  floorSub: 'It shows in the room behind this. Tap one to try it.',
  floorGo: 'Lay this one',
  // locked out (The Key Ring)
  lockBtn: name => `${name}'s locked out`,
  lockName: name => `${name} is locked out`,
  lockDoing: 'Locked out, on the porch',
  lockMe: 'Find the key',
  lockBob: p => `Bob's ring · ${money(p)}`,
  lockBobDone: name => `Bob got ${name} in. Third key he tried.`,
  lockDone: (name, h) => h > 0 ? `${name}'s in. They won't forget that.` : `${name}'s in.`,
  lockGone: "They're already in.",
  lockHalf: "You stopped. They're still out there.",
  yardOut: 'Everybody out to the yard first.',
  // the outside jobs (batch 4: Gutters, Fence, Shingles)
  awayOut: "Everybody's out for the day.",
  meFrozen: "The ground's frozen. A new fence waits for spring.",
  crewFrozen: "Not till spring. Nobody digs post holes in frozen ground.",
  smallMe: (p, e) => `${money(p)} + ${e}⚡`,
  smallSub: g => `now · ${g}`,
  smallFixed: (t, g) => `The ${t} is fixed. (${g})`,
  smallShort: (t, g) => `That didn't fix the ${t}. (${g})`,
  smallHalf: "You stopped. It's still not fixed.",
  // round 8: the eight everyday repairs (Sawyer's games) on Me
  repFixed: t => `The ${t} is fixed.`,
  repSoon: t => `The ${t} works again. It might not last.`,
  repBroken: t => `The ${t} is still broken. The parts are used up.`,
  repHalf: "You stopped. Nothing's changed, but the energy's gone.",
  // round 9: the nine fix-up games. Walls: Paint beside Wallpaper; the tile and color pickers
  paperGo: 'Wallpaper',
  paintBtn: 'Paint',
  paintBest: g => `Paint: the best you can do yourself is ${FX.an(g)} ${g}.`,
  tileTitle: 'Pick the tile',
  tileSub: 'It shows in the bathroom behind this. Tap one to try it.',
  tileGo: 'Lay this one',
  paintTitle: 'Pick the color',
  paintSub: 'It shows on the wall behind this. Tap one to try it.',
  paintGo: 'Paint this one',
  // days that just happen: Holiday Lights, Snow Day, Moving Day
  dayName: { lights: 'Holiday Lights', snow: 'Snow Day', moving: 'Moving Day' },
  dayLine: { lights: "A box of colored lights nobody's hung up yet. Today only.", snow: "The walk's buried, and they leave for work soon.", moving: n => n ? `${n}'s truck still needs loading. Today only.` : 'Their truck still needs loading. Today only.' },
  dayBest: { lights: 'Get them all lit before dark and the whole street likes you a little more.', snow: 'Get them out on a clear walk, and somebody leaves you a coffee.', moving: 'Keep it all on and in one piece, and you get a tip and a good word.' },
  dayBtn: { lights: 'Lights to hang', snow: 'A walk to shovel', moving: 'A truck to load' },
  dayMe: 'Help out',
  dayNo: 'Not today',
  dayNoDone: 'Maybe another time.',
  dayGone: "That's over for today.",
  dayHalf: "You stopped. It's still there if you want it today.",
  dayDone: r => ({
    lights: { A: `They're lit, and the whole street came out to look.${r.lit ? ' They stay up all winter.' : ''}`, C: `They're up, and they're lit.${r.lit ? ' They stay up all winter.' : ''}`, F: "They're up. Most of them won't light." },
    snow: { A: `They got out on a clear walk. ${r.coffee ? 'There\'s a coffee on the step for you.' : ''}`.trim(), C: `They got out to work. ${r.coffee ? 'There\'s a coffee on the step for you.' : ''}`.trim(), F: 'They waded out. They made it.' },
    moving: { A: `It all got there in one piece.${r.tip ? ` They tipped you ${money(r.tip)}.` : ''}`, C: `Most of it got there.${r.tip ? ` They tipped you ${money(r.tip)}.` : ''}`, F: 'It got there. The driver went back for the rest.' }
  })[r.kind][r.band === 'B' ? 'C' : r.band],      // a B reads like a C, with its own thank you (lit, the coffee, the tip)
  movingNote: 'Their truck still needs loading, if you want to help. It\'s on the Fix it up card.',
  iceTitle: 'Ice dam',
  iceBlurb: 'Warm water this time. It melts the ice on the way down.',
  pays: (names, n, many, lease) => `${names} ${many ? 'pay' : 'pays'} ${money(n)} ${lease ? 'till the lease is up' : 'for now'}.`,
  // a special crew: Pete's booked, but he knows somebody. Their lines are Kelly's, from fix_rules.json
  spTitle: "Pete's booked up",
  spSub: 'But he knows somebody.',
  spAlways: 'S+ every time. Done today.',
  spBook: p => `Book them · ${money(p)}`,
  spPete: 'Just Pete',
  // something left behind after a move-out (Haul the Couch)
  haulName: { couch: 'A couch', piano: 'A piano', fridge: 'A fridge', tub: 'A bathtub' },
  haulLine: 'Left behind when the last people moved out.',
  haulMe: 'Haul it',
  haulBob: p => `Bob takes it · ${money(p)}`,
  haulSold: (t, n) => `Lolly gave you ${money(n)} for the ${t}.`,
  haulDent: n => `The dents cost ${money(n)} to fix.`,
  haulGone: "It's out. Nobody wanted it.",
  haulBobDone: "Bob took it. It's gone.",
  // night class at the 1889 Building
  clsTitle: 'Night class',
  clsWhere: 'The 1889 Building, Market Street',
  clsTeach: who => `Taught by ${who}`,
  teacher: { chidi: 'Chidi Okoro', steve: 'Steve' },
  clsFor: list => `For ${list}.`,
  clsLevel: n => `Opens at level ${n}.`,
  clsPrice: (ev, p, e) => `${ev} evenings · ${money(p)} · ${e} energy an evening`,
  clsGo: 'Go tonight',
  clsNext: (k, n) => `Evening ${k} of ${n}`,
  clsHalf: (k, n) => `You've been to ${k} of ${n} evenings.`,
  clsEnergy: e => `${e} energy an evening.`,
  clsDone: 'You took this one.',
  clsOne: 'One class at a time. Finish the one you started.',
  clsTonight: "That's it for tonight. Come back tomorrow night.",
  advTitle: 'The advanced class',
  advNeed: (lv, n) => `Opens at level ${lv}, after ${n} more jobs with your own tools.`,
  advLevel: lv => `Opens at level ${lv}.`,
  advJobs: n => `Opens after ${n} more jobs with your own tools.`,
  clsDoneToast: name => `You finished the ${name} class.`,
  clsEveToast: (k, n) => `Evening ${k} of ${n} done.`,
  // Okoro Hardware
  toolsTitle: 'Okoro Hardware',
  toolsSub: 'Better tools, better work. Your own kit and the good kit.',
  kitName: { borrowed: 'borrowed tools', own: 'your own kit', good: 'the good kit' },
  toolsHave: k => `You've got ${k}.`,
  buyOwn: p => `Own kit · ${money(p)}`,
  buyGood: p => `Good kit · ${money(p)}`,
  boughtToast: (k, f) => `You bought ${k} for ${f}.`,
  pickTitle: 'Pick the paper',
  pickSub: 'It shows on the wall behind this. Tap one to try it.',
  pickGo: 'Hang this one',
  back: 'Back',
  close: 'Close',
  halfway: "You stopped halfway. The energy's gone, but the materials keep till next time.",
  roundDone: (g, k, n) => `That round's ${FX.an(g)} ${g}. ${n - k} more to go, one a day.`,
  partDone: (part, g) => `The ${part} is ${FX.an(g)} ${g} now.`,
  broke: 'That one broke. Back to the house.',
  report: 'House report',
  reportWorth: (v, r) => `Worth about ${money(Math.round(v))} · rents for about ${money(Math.round(r))} a week`,
  reportAll: g => `Overall: ${g}`,
  reportFix: 'Fix it up',
  inside: 'Inside',
  rowBy: (who, d) => `${who}, day ${d}`,
  rowBought: 'as bought',
  rowWorn: 'worn',
  rowBooked: who => `${who} is on it`,
  rowWork: (k, n) => `you: ${k} of ${n} rounds`,
};
const WHO = { me: 'you', bob: 'Bob', steve: 'Steve', pete: 'Pete', special: 'a special crew' };
const whoDid = (id, part, by) => by === 'special' ? FX.crewName(((FX.rec(id) || {}).crewBy || {})[part]) || WHO.special : WHO[by] || by;

// ---------------------------------------------------------------- helpers
const kidsIn = id => G.tenantsIn(id).filter(t => G.cast(t).child);
// children at home: Dani and Madi (the only children drawn in the game), or a named household whose kids live offscreen ("kids": true)
const kidsAtHome = id => kidsIn(id).length > 0 || G.tenantsIn(id).some(t => { const s = String(t).replace(/^nm_/, ''); return (((F.PM && F.PM.PM) || {}).named || []).some(h => h.kids && (s === h.id || s.startsWith(h.id + '_'))); });
const realHouse = id => G.tenantsIn(id).some(t => G.realOf(t));
const realKey = id => { for (const t of G.tenantsIn(id)) { const k = G.realOf(t); if (k) return k; } return null; };
const KNOWN = ['roni', 'dot', 'gerald', 'lonnie', 'feather'];
// who talks in the game. The real five say nothing, except Dez at the Baileys' in the five jobs her lines are approved for (Rook)
const DEZ_OK = new Set(['demolition', 'driveway', 'couch', 'powerwash', 'cabinets', 'gutters', 'fence', 'shingles', 'windows', 'tile', 'paint', 'mow', 'pipes', 'lights', 'moving', 'snow', 'breaker']);   // round 9: Dez has clean lines in all the new ones but Patch (never at the Baileys')
// round 9: Moss wrote Hannah's, Alexis's and Pablo's own lines for these four, said at their own place (nothing made up about them)
const OWN_TALK = new Set(['windows', 'tile', 'paint', 'pipes']), OWN3 = ['hannah', 'alexis', 'pablo'];
function speaker(id, game) { const rk = realKey(id); if (rk) return rk === 'baileys' && DEZ_OK.has(game) ? 'dez' : OWN3.includes(rk) && OWN_TALK.has(game) ? rk : null; const t = G.tenantsIn(id).find(x => !G.cast(x).child); return t && KNOWN.includes(t) ? t : (t ? 'neighbor' : null); }
// the games' sound player with Clover's picks on it (Kelly's stamp, door sounds): sound_hooks.js put them on only for rounds that go
// through fixRound, so a first Key Ring, couch, outside job or repair game of the day played the turned-down stamp (Kip, round 8)
const fixFrame = () => import('./fix/frame.js').then(async FR => { try { (await import('./sound_hooks.js')).patchFix(FR); } catch (e) {} return FR; });
const GAMES = { wallpaper: './fix/wallpaper.js', breaker: './fix/breaker.js', demolition: './fix/demo.js', cabinets: './fix/cabs.js', powerwash: './fix/wash.js', driveway: './fix/drive.js', couch: './fix/couch.js', floor: './fix/floor.js', pipes: './fix/pipes.js', keys: './fix/keys.js', gutters: './fix/gutters.js', fence: './fix/fence.js', shingles: './fix/shingles.js',
  windows: './fix/windows.js', tile: './fix/tile.js', patch: './fix/patch.js', paint: './fix/paint.js', mow: './fix/mow.js', lights: './fix/lights.js', snow: './fix/snow.js', moving: './fix/moving.js' };   // round 9
// batch 2: their lines are in words2.js (Moss's fix_keys, fix_pipes, fix_floor)
const NEW = new Set(['floor', 'pipes', 'keys']);
// batch 4: the outside jobs, their lines in words4.js (Moss's fix_gutters, fix_fence, fix_shingles)
// round 9: Mow joins them (same rules: a mower is a tool, so at a house with children everybody's out). words3.js has Windows, Tile,
// Patch and Paint, words5.js the three days (Moss's fix_windows and the rest)
const W4 = new Set(['gutters', 'fence', 'shingles', 'mow']), OUTDOOR = W4, NOBODY = '_nobody', W3 = new Set(['windows', 'tile', 'patch', 'paint']), W5 = new Set(['lights', 'snow', 'moving']);
const ownWords = game => NEW.has(game) || W4.has(game) || W3.has(game) || W5.has(game);
const wordsMod = game => import(NEW.has(game) ? './fix/words2.js' : W4.has(game) ? './fix/words4.js' : W3.has(game) ? './fix/words3.js' : W5.has(game) ? './fix/words5.js' : './fix/words.js');
const stampOf = (WD, game, who) => ownWords(game) ? (q, RR) => WD.stamp(game, q, RR) : (q, RR) => WD.stamp(game, q, who, RR);
// round 9: the face in a new game's strip. They draw the sprite option, else whoever's talking, else Dot, so somebody else needs a
// face: their own if it's drawn, else one of the town's eight walkers (the same one for them every time, as in the repair games).
// A real person's home with nobody talking shows nobody
const walkerOf = t => 'walker_' + (1 + [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 8);
function faceOf(id, who) { if (who === 'dez') return 'bailey_dez'; if (who && who !== 'neighbor') return who; if (realKey(id)) return NOBODY; const t = G.tenantsIn(id).find(x => !(G.cast(x) || {}).child); return t ? (hasAnim(t + '_idle') ? t : walkerOf(t)) : NOBODY; }
// at a real person's house with no approved lines, the owner's lines go quiet (the neutral ones stay: finds, walkers, the door)
const OWNER = { demolition: ['ask', 'go', 'after', 'beam'], driveway: ['start', 'paw', 'shoe', 'bear'], powerwash: ['start', 'stripe', 'color', 'bare'], cabinets: ['start', 'theory', 'lost', 'doors'] };
function hush(game, w) { if (ownWords(game) && w) return quietAll(w); const ks = OWNER[game]; if (!ks || !w) return w; const q = f => typeof f === 'function' ? () => null : Array.isArray(f) ? [] : typeof f === 'string' ? '' : null;
  if (typeof w === 'function') return c => hush(game, w(c)); const o = Object.assign({}, w); for (const k of ks) if (k in o) o[k] = q(o[k]); return o; }
// every line off (the new games at a real person's house with no approved lines): functions say nothing, lists are empty
function quietAll(w) { if (typeof w === 'function') return () => null; const o = {}; for (const k in w) o[k] = typeof w[k] === 'function' ? () => null : Array.isArray(w[k]) ? [] : typeof w[k] === 'object' && w[k] ? quietAll(w[k]) : null; return o; }
function wordsFor(WD, game, who, clean, quiet) { return quiet ? hush(game, words0(WD, game, who, clean)) : words0(WD, game, who, clean); }
function words0(WD, game, who, clean) {
  const w = who || 'neighbor';
  if (game === 'wallpaper') return who ? WD.wallpaper(who, clean) : { under: WD.wallpaper('neighbor', true).under, lean: null };
  if (game === 'breaker') return who ? WD.breaker(who, clean) : { lines: {} };
  if (game === 'powerwash') return c => WD.powerwash(w, { clean, color: c });
  if (game === 'couch') return k => WD.couch(w, { clean, thing: k });
  if (ownWords(game)) return WD[game] ? WD[game](w, { clean, out: false }) : {};      // out: Moving Day is always somebody moving in
  return WD[game] ? WD[game](w, { clean }) : {};
}
// Who's watching an outside job, and who talks (batch 4). There's a ladder or a driver, so: at a house with children everybody's out
// for the day, and nobody's shown or talks. At the Baileys' only Dez, with clean lines; she's never dripped on, and Bear sits behind
// the finished fence. The real five's other homes (Phil's, Hannah's, Alexis's, Pablo's) and an empty house show nobody either.
// Otherwise the tenant who talks, or another grown-up who lives there. A neighbor still walks up in Fence and Shingles (their own lines)
function outdoorFor(id, game) {
  const rk = realKey(id), kids = kidsAtHome(id), who = speaker(id, game);
  if (rk === 'baileys') return { who: 'dez', sprite: null, dry: true, bear: true, quiet: false, away: kids };
  if (rk || kids) return { who: null, sprite: NOBODY, dry: true, quiet: true, away: kids };
  const adult = x => !G.cast(x).child && hasAnim(x + '_idle'), t = who && who !== 'neighbor' && adult(who) ? who : G.tenantsIn(id).find(adult);
  if (!t) return { who: null, sprite: NOBODY, dry: true, quiet: true };
  return { who: who && who !== 'neighbor' ? who : null, speaker: who || 'neighbor', sprite: t, dry: false, quiet: false };
}
function outWords(WD, game, ox, clean) {
  if (!ox.quiet) return wordsFor(WD, game, ox.who || ox.speaker || 'neighbor', clean || ox.who === 'dez');
  const w = words0(WD, game, 'neighbor', true), q = quietAll(w);
  if (game === 'fence' && w.side) q.side = w.side; if (game === 'shingles' && w.back) q.back = w.back;      // the neighbor walking up
  return q;
}
// round 8: the eight everyday repairs (fix_rules.json cards.repairs: problem -> game). openAt is words_rep.js's own rule, checked again there
const repOpenAt = (g, house) => house !== 'phil' && !(house === 'baileys' && (g === 'shower' || g === 'plunger')) && !((g === 'roaches' || g === 'mice') && ['baileys', 'hannah', 'alexis', 'pablo'].includes(house));   // words_rep.js openAt, the same rule
function repairFor(p) { if (!p || p.fixAt || !FX.on) return null; const g = ((FX.rules() || {}).cards || {}).repairs, k = g && g[p.type]; if (typeof k !== 'string' || !G.owned(p.house)) return null; return repOpenAt(k, realKey(p.house) || 'other') ? k : null; }
// who's really home at that house right now: on its screen, the people standing in it; anywhere else, the tenants whose routine has them in
// (not out at work, not over at a friend's, not sent out for the day by a job)
function homeNow(ui, id) {
  const ts = G.tenantsIn(id), H = ui.house;
  if (H && H.lotId === id && ui.screen === 'house' && !ui.atHome && H.people) return ts.filter(t => H.people.some(q => q.id === t && !q.hidden && !q.leaving && q.state !== 'held'));
  if (S.fix && S.fix.out && S.fix.out[id] === S.day) return [];
  const HV = H && Object.getPrototypeOf(H), clk = { clock: () => G.hour() }, fake = { lotId: id, clock: () => G.hour(), home: false };
  return ts.filter(t => { try { if (HV && HV.routineSpot0 && HV.routineSpot0.call(clk, t) === 'away') return false; if (FRH.awayVisiting(fake, t)) return false; } catch (e) {} return true; });
}
// who talks: Dez at the Baileys' (clean); Hannah, Alexis or Pablo at their own place; Roni, Dot and the rest by name; any other grown-up as
// "the neighbor" (their face in the strip); nobody home, nobody talks. Never anybody at Phil's
function repSpeaker(id, home) {
  const rk = realKey(id); if (rk === 'phil') return { who: null };
  if (rk === 'baileys') return home.some(t => G.realOf(t) === 'baileys' && /dez/i.test(String(t) + ' ' + (G.cast(t) || {}).name)) ? { who: 'dez' } : { who: null };
  if (rk) return home.some(t => G.realOf(t) === rk) ? { who: rk } : { who: null };
  const ad = home.filter(t => !(G.cast(t) || {}).child), k = ad.find(t => KNOWN.includes(t)); if (k) return { who: k };
  const t = ad.find(x => hasAnim(x + '_idle')) || ad[0]; if (!t) return { who: null };
  // a face for the strip: their own if they have one drawn, else one of the town's eight walkers (the same one for them every time)
  return { who: 'neighbor', sprite: hasAnim(t + '_idle') ? t : 'walker_' + (1 + [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 8) };
}
export const _repair = { repairFor: p => repairFor(p), homeNow: (ui, id) => homeNow(ui, id), speaker: (id, home) => repSpeaker(id, home) };   // for the tests
const markOut = id => { const o = S.fix.out = S.fix.out || {}; for (const k in o) if (o[k] < S.day) delete o[k]; o[id] = S.day; };
// Dot's times (batch 2): Moss wrote her lines with times in them ("IT'S 4:10. YOU STARTED AT 4:05."). They're read off the game's
// own clock instead: t0 the hour when the round started, t1 the hour after its energy, and "now" running from one to the other
// over about two minutes of play. Each line gets the time that makes sense for it
const TIME = /(\d{1,2}):(\d{2})(\s*[AP]\.M\.)?/g;
export function clockText(h, ampm) { h = ((h % 24) + 24) % 24; let H = Math.floor(h), m = Math.round((h - H) * 12) * 5; if (m === 60) { m = 0; H = (H + 1) % 24; } return (H % 12 || 12) + ':' + String(m).padStart(2, '0') + (ampm ? (H < 12 ? ' A.M.' : ' P.M.') : ''); }
export function retime(line, C) {
  if (typeof line !== 'string' || !/\d:\d\d/.test(line)) return line;
  const now = C.now(), ts = /STARTED AT/.test(line) ? [Math.max(now, C.t0 + 5 / 60), C.t0] : /FROM .* TO /.test(line) ? [C.t1 - 1 / 3, C.t1] : /HAD IT AT/.test(line) ? [C.t0 - 7 / 6]
    : /AND I WAS DRY/.test(line) ? [C.t0 - 1.5] : /WALKED ON IT/.test(line) ? [C.t1] : [];
  let i = 0; return line.replace(TIME, (m, a, b, ap) => clockText(ts[i++] != null ? ts[i - 1] : now, !!ap));
}
export function gameClock(t0, t1, ms = 120000) { const at = performance.now(); return { t0, t1, now: () => t0 + (t1 - t0) * Math.min(1, (performance.now() - at) / ms) }; }
function dotTimes(w, C) {
  if (!w) return w; if (typeof w === 'function') return (...a) => { const r = w(...a); return typeof r === 'string' ? retime(r, C) : r && typeof r === 'object' && typeof r.text === 'string' ? Object.assign({}, r, { text: retime(r.text, C) }) : r; };
  if (typeof w !== 'object' || Array.isArray(w)) return w; const o = {}; for (const k in w) o[k] = typeof w[k] === 'function' ? dotTimes(w[k], C) : w[k]; return o;
}
// Lay a Floor in the wood you picked: the game draws oak, cherry or walnut, and its Sim picks one from the seed. This sets it after
// (the seed's other draws are untouched)
function withWood(GM, wood) { class Sim extends GM.Sim { constructor(o) { super(o); this.wood = wood; } } return Object.assign({}, GM, { Sim }); }
// the looks the picker offers (round 4, batch 2: Kip's choice, for Lay a Floor now, and Tile and Paint when they come). Every one is
// a frame the house view already draws, so the room shows it while you choose and keeps it after. Floor: the plank floors whose
// colour matches one of the three woods the game draws (measured off the tiles: oak 204,147,92 and honey 222,175,118 are both oak,
// walnut 134,89,55 is walnut). Tile: the tile floors on the decorating list. Paint: the sixteen paint colours on the decorating list,
// with the bathroom and kitchen keeping their wainscot under the paint
const FLOORS = [['floor_wood_oak', 'Oak planks', 'oak'], ['floor_wood_honey', 'Honey oak', 'oak'], ['floor_wood_walnut', 'Walnut planks', 'walnut']];
export function looksFor(what, room) {
  const HD = SP.homeData || {}, out = [];
  if (what === 'floor') for (const [f, name, wood] of FLOORS) out.push({ f, name, wood });
  if (what === 'tile') for (const q of HD.floors || []) if (q.family === 'tile') out.push({ f: q.frame, name: q.name });
  if (what === 'paint') { const k = room ? FX.kindOfRoom(room) : 'living', pre = k === 'bathroom' ? 'wall_wainscot_bath_' : k === 'kitchen' ? 'wall_wainscot_tile_' : 'wall_paint_', P = (HD.walls || []).find(w => w.id === 'paint');
    for (const c of (P && P.colors) || []) out.push({ f: pre + c.replace(/ /g, '_'), name: c[0].toUpperCase() + c.slice(1) }); }
  return out.filter(q => homeHas(q.f));
}
// the odds as one thin bar in the grade colors, with the letters on it. Tap it for the numbers
function oddsBar(o) { const tot = Object.values(o).reduce((a, b) => a + b, 0) || 1; return `<button class="oddbar" title="${esc(FW.oddsTap)}">${Object.keys(o).filter(g => o[g] > 0).map(g => `<i class="${gcls(g)}" style="flex:${o[g]}">${o[g] / tot >= 0.09 ? g : ''}</i>`).join('')}</button><div class="odds oddnum">${esc(FW.odds(o))}</div>`; }
function hint(nx) {
  if (!nx || !nx.what) return ''; const w = nx.what, g = nx.next, M = FW.meNext;
  if (/^level /.test(w)) return M.level(w.split(' ')[1], g);
  if (/more jobs with your own tools/.test(w)) return M.ownjobs(parseInt(w, 10), g);
  if (/more jobs/.test(w)) return M.jobs(parseInt(w, 10), g);
  return M[w] ? M[w](g) : '';
}
const jobName = g => ((FX.rules().learning.jobs[g] || {}).name || g).replace(/^The /, 'the ');

// The real five's homes inside: worn at worst, never filthy. The starter houses (elm_2, elm_4, elm_6) have trash bags, holes, mold
// and stains drawn into their plans, and rough/wreck houses get random stains and mold; houseview.js isn't mine, so its own two
// steps for those (legendLooks for a house's own plan, furnishPlan and genericMess for the rest) are wrapped on the one house view the UI gets.
// Cracks, a bin and boxes stay: that's worn, not filthy.
// which ghost-hand steps (and the gentle first driveway) this player has already had: kept in the game's own save, so it's once
// per player, not once per phone. An old save has none, so it gets the hand once
function shownMemory() { return { get: () => JSON.parse(JSON.stringify((S.fix && S.fix.shown) || {})), set: v => { S.fix.shown = JSON.parse(JSON.stringify(v)); G.save(); } }; }
export function keepRealTidy(H) {
  if (!H || H._realTidy) return H; H._realTidy = true;
  const looks = H.legendLooks, furnish = H.furnishPlan, mess = H.genericMess, dirty = i => FX.FILTH.test((i && i.k) || '');
  const scrub = (plan, lotId) => { if (FX.realHome(lotId)) plan.items = plan.items.filter(i => !dirty(i)); };
  H.legendLooks = function (plan, lotId) { const r = looks.call(this, plan, lotId); scrub(plan, lotId); return r; };
  H.furnishPlan = function (plan, lotId) { const r = furnish.call(this, plan, lotId); scrub(plan, lotId); return r; };   // a clutter slot can roll a trash bag
  H.genericMess = function (plan, lot) { const out = mess.call(this, plan, lot); return FX.realHome(lot && lot.id) ? out.filter(i => !dirty(i)) : out; };
  // batch 2: the floor you laid stays down (S.fix[lot][room].floor), and holes in the wall: the ones you can see are noted for the walls
  // card, and once the walls are done (by anybody) they're gone for good
  // batch 4: a house whose people went out for the day (an outside job with children at home) stays empty till tomorrow
  const open = H.open;
  if (open) H.open = function (lotId) { const r = open.apply(this, arguments); try { outForDay(this, lotId); } catch (e) { console.error(e); } return r; };
  const load = H.loadPlan;
  if (load) H.loadPlan = function (lotId) { const r = load.apply(this, arguments); try { afterPlan(this, lotId); } catch (e) { console.error(e); } return r; };
  return H;
}
function outForDay(H, lotId) { const o = S && S.fix && S.fix.out; if (!o || o[lotId] !== S.day) return; for (const p of H.people || []) if (!p.me && !p.voice) { p.hidden = true; p.state = 'wait'; p.timer = 1e9; p.after = null; p.path = null; } }
const HOLE = /^hole_wall/;
function afterPlan(H, lotId) {
  const fx = S && S.fix && S.fix[lotId];
  if (fx) for (const r of H.rooms || []) if (fx[r.id] && fx[r.id].floor) r.floor = fx[r.id].floor;
  if (!FX.on || !G.owned(lotId) || !FX.isHouse(lotId) || !H.plan) return;
  if (FX.patchedAt(lotId) != null) H.plan.items = H.plan.items.filter(i => !HOLE.test(i.k || ''));
  // holes a sour move-out left: a room is picked the first time you look (a living room or bedroom, the biggest stretch of wall
  // with nothing hung on it), and drawn there every time after
  const h = FX.rec(lotId);
  for (const nh of (h && h.newHoles) || []) {
    if (!nh.room || !H.byRoom[nh.room]) { const rs = (H.rooms || []).filter(r => !r.out && ['living', 'bedroom'].includes(FX.kindOfRoom(r)) && r.w >= 30); if (!rs.length) continue;
      const r = rs[Math.floor(FX.P.hash(lotId + (h.newHoles.indexOf(nh))) * rs.length)], busy = x => H.plan.items.some(i => Math.abs(i.x - x) < 14 && i.y < r.y + 20 && i.y >= r.y - 4 && i.x >= r.x && i.x < r.x + r.w);
      let x = null; for (const f of [.3, .7, .5, .15, .85]) { const c = Math.round(r.x + f * (r.w - 12)); if (!busy(c)) { x = c; break; } } if (x == null) continue;
      nh.room = r.id; nh.dx = x - r.x; }
    const r = H.byRoom[nh.room]; H.plan.items.push({ k: 'hole_wall', x: r.x + nh.dx, y: r.y + 8, fixHole: 1 });
  }
  const at = i => { const r = H.roomAt && H.roomAt(i.x + 4, i.y + 4); if (r && !r.out) return r; let best = null, d = 1e9; for (const q of H.rooms || []) { if (q.out || i.x < q.x - 2 || i.x > q.x + q.w + 2) continue; const e = Math.abs(q.y - i.y); if (e < d) { d = e; best = q; } } return best; };
  const rooms = H.plan.items.filter(i => HOLE.test(i.k || '')).map(at).filter(Boolean).map(r => r.id);
  if (FX.markHoles(lotId, rooms)) G.save();
}
// who the lockout can be: somebody the porch can draw (the Key Ring draws people from the same sheets as the house)
FX.setDrawable(t => hasAnim(t + '_idle'), id => !kidsAtHome(id));
// everybody else is a paper doll: their look, dressed, handed to the game as a sheet of its own (frame.js doll), so person() draws them too
const lockDoll = (FR, H, id) => { if (!id || hasAnim(id + '_idle') || !ME.ready()) return; const look = H.lookOf(id) || G.cast(id).look; FR.doll(id, ME.bake(Object.assign({}, look || ME.defaultLook(), { dressed: true }), false), SP.me); };

export function install(UI) {
  const P = UI.prototype;
  // the UI is handed its house view in attach() (this.house = house): wrap it the moment it arrives
  // and its map: honor's street props, the street page and the clean-up go onto it (honormap.js)
  if (!Object.getOwnPropertyDescriptor(P, 'map')) Object.defineProperty(P, 'map', { configurable: true, get() { return this._mapView; }, set(m) { this._mapView = m; if (m && m.constructor) HM.install(m.constructor); } });
  if (!Object.getOwnPropertyDescriptor(P, 'house')) Object.defineProperty(P, 'house', { configurable: true, get() { return this._houseView; }, set(h) { this._houseView = SQ.wrapHouse(keepRealTidy(h)); } });
  UH.install(UI);   // honor step 3: selling and squatters (fix/ui_honor.js)

  // ---------------------------------------------------------------- tap a room, then "Fix it up"
  P.onTapRoom = function (r) {
    if (!FX.on || this.atHome || !G.owned(this.houseId) || !FX.isHouse(this.houseId)) return;
    const kind = r.out ? 'porch' : FX.kindOfRoom(r); this.fixRoom = { id: r.out ? null : r.id, kind, r };
    let c = $('fixChip'); if (!c) { c = document.createElement('button'); c.id = 'fixChip'; c.className = 'btn gold fixchip'; $('houseTop').appendChild(c); }
    c.innerHTML = uk.icon('house', 1) + esc(FW.chip(FW.rooms[kind] || 'Room')); c.classList.remove('hidden'); uk.bump(c);
    c.onclick = () => { c.classList.add('hidden'); uk.sfx('pop'); this.openFix(this.houseId, kind); };
    clearTimeout(this.fixChipT); this.fixChipT = setTimeout(() => c.classList.add('hidden'), 3800);
  };

  // ---------------------------------------------------------------- the Fix it up card
  // kind: a room kind (its parts first) or 'house' (all ten). part: which one is open
  P.openFix = function (id, kind = 'house', part = null) {
    const lot = G.lot(id), all = FX.P.partsOf(lot), list = kind === 'house' ? all : FX.roomParts(id, kind);
    part = part && all.includes(part) ? part : list[0];
    const showAll = kind === 'house' || !list.includes(part);
    const tabs = (showAll ? all : list).map(k => { const g = FX.P.gradeAt(FX.rec(id), k); return `<button class="fxtab ${k === part ? 'on' : ''}" data-part="${k}"><span>${esc(FX.partName(k))}</span><b class="grade ${gcls(g)}">${g}</b></button>`; }).join('')
      + (showAll ? '' : `<button class="fxtab more" data-all="1"><span>${FW.all}</span></button>`);
    const c = FX.choices(id, part);
    this.modal(`<div class="fixcard"><h2>${FW.title}</h2><div class="sub">${esc((FW.rooms[kind] || '') + ' · ' + lot.address)}</div>
      ${this.lockHtml(id)}${this.dayHtml(id)}${this.haulHtml(id)}<div class="fxtabs">${tabs}</div>${this.fixPartHtml(id, c)}<div class="btns"><button class="btn gray" id="fxClose">${FW.close}</button></div></div>`);
    const o = $('overlay');
    o.querySelectorAll('[data-part]').forEach(b => b.onclick = () => { uk.sfx('tick'); this.openFix(id, kind, b.dataset.part); });
    o.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { uk.sfx('tick'); this.openFix(id, 'house', part); });
    $('fxClose').onclick = () => this.closeModal();
    o.querySelectorAll('[data-book]').forEach(b => b.onclick = () => this.fixBook(id, part, b.dataset.book, kind));
    o.querySelectorAll('[data-redo]').forEach(b => b.onclick = () => this.fixBook(id, part, 'bob', kind, true));
    o.querySelectorAll('[data-me]').forEach(b => b.onclick = () => this.fixMe(id, part, kind, b.dataset.me === 'auto', b.dataset.me === 'paper', b.dataset.me === 'paint' ? 'paint' : null));
    o.querySelectorAll('[data-day]').forEach(b => b.onclick = () => this.fixDay(id, b.dataset.day, kind, part));
    o.querySelectorAll('.oddbar').forEach(b => b.onclick = () => { uk.sfx('tick'); b.parentNode.classList.toggle('numbers'); });
    o.querySelectorAll('[data-haul]').forEach(b => b.onclick = () => this.fixHaul(id, b.dataset.haul, kind, part));
    o.querySelectorAll('[data-lock]').forEach(b => b.onclick = () => this.fixLock(id, b.dataset.lock, kind, part));
    this.fixOpen = { id, kind, part };
  };
  P.fixPartHtml = function (id, c) {
    const st = c.by ? FW.lastDone(whoDid(id, c.part, c.by), c.at) : FW.asBought;
    const h = FX.rec(id), top = h && h.top && h.top[c.part] != null ? FX.P.gradeOf(h.top[c.part]) : null, worn = top && top !== c.grade ? ' ' + FW.worn(top) : '';
    let s = `<div class="fxpart"><b class="grade big ${gcls(c.grade)}">${c.grade}</b><div class="grow"><div class="name">${esc(c.name)}</div><div class="sub">${esc(st + worn)}</div></div></div>`;
    if (c.booked) return s + `<div class="fxnote good">${esc(FW.booked(WHO[c.booked.who] || c.booked.who, c.booked.done))}</div>`;
    if (c.holes && !c.booked) s += `<div class="fxnote">${esc(c.patch ? FW.holesMe(FX.P.energyOf(c.patch && FX.rules().parts.walls.patch_first)) : FW.holes)}</div>`;
    if (c.redo) s += `<div class="fxrow"><div class="grow"><div class="sub">${esc(FW.redo(c.redo.price))}</div></div><button class="btn small green" data-redo="1" ${S.cash < c.redo.price ? 'disabled' : ''}>${esc(FW.redoBtn(c.redo.price))}</button></div>`;
    // Me
    if (c.me) {
      const w = c.work, k = w ? w.got.length : 0, n = w ? w.rounds.length : c.me.rounds, dry = w && w.day === S.day;
      const alt = !w && c.me.alt, go = w ? FW.meGoNext(k + 1, n) : alt ? FW.paperGo : FW.meGo, best = FW.meBest(c.me.best) + (c.me.next && c.me.next.next ? ' ' + hint(c.me.next) : ''), off = dry, cur = FX.P.gi(c.grade), bi = FX.P.gi(c.me.best), paperOk = !w && c.me.game === 'wallpaper';
      const broke = m => !w && S.cash < m.price, noWay = m => broke(m) || !w && !c.holes && FX.P.gi(m.best) <= cur, dis = no => (no ? 'disabled' : '');      // nothing to gain, or no money for it: gray, and the line says why
      s += `<div class="fxrow me"><div class="grow"><div class="name">${FW.me}</div><div class="sub">${esc(FW.meLine(c.me.price, c.me.energy, n))}</div>
        ${w ? `<div class="sub">${esc(FW.working(k, n) + ' ' + (dry ? FW.nextDry : FW.nextToday))}</div>` : ''}<div class="sub best">${esc(best)}</div>
        ${w ? '' : bi === cur ? `<div class="sub warn">${esc(FW.asGoodMe)}</div>` : bi < cur || c.me.risk ? `<div class="sub warn">${esc(FW.couldWorse)}</div>` : ''}${paperOk ? `<div class="sub">${esc(FW.paperNote)}</div>` : ''}${alt ? `<div class="sub best">${esc(FW.paintBest(alt.best))}</div>` : ''}
        ${broke(c.me) ? `<div class="sub warn">${esc(FW.meBroke)}</div>` : ''}${c.me.auto ? `<div class="sub">${esc(FW.meAutoNote(c.me.auto))}</div>` : ''}</div>
        <div class="fxbtns"><button class="btn small green" data-me="play" ${dis(off || noWay(c.me))}>${esc(go)} <span class="cost">${c.me.energy}</span>${uk.icon('bolt', 1)}</button>
        ${c.me.auto && !off ? `<button class="btn small blue" data-me="auto" ${dis(noWay(c.me))}>${esc(FW.meAuto(c.me.auto))}</button>` : ''}${paperOk && !off ? `<button class="btn small gold" data-me="paper" ${dis(broke(c.me))}>${esc(FW.paperBtn)} <span class="cost">${c.me.energy}</span>${uk.icon('bolt', 1)}</button>` : ''}${alt && !off ? `<button class="btn small blue" data-me="paint" ${dis(broke(alt))}>${esc(FW.paintBtn)} <span class="cost">${alt.energy}</span>${uk.icon('bolt', 1)}</button>` : ''}</div></div>`;
      if (w) return s;
    } else {
      const names = c.missing.map(jobName), line = c.frozen ? FW.meFrozen : FW.meNo[c.part] || FW.meNoAny(FX.partLow(c.part), names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] || 'the game');
      s += `<div class="fxrow me off"><div class="grow"><div class="name">${FW.me}</div><div class="sub">${esc(line)}</div></div></div>`;
    }
    // the crews, with their honest odds
    for (const who of ['bob', 'steve', 'pete']) {
      const q = c.crews[who];
      if (!q.open) { s += `<div class="fxrow off"><div class="grow"><div class="name">${FW.crew[who]}</div><div class="sub">${esc(q.frozen ? FW.crewFrozen : FW.peteLocked)}</div></div></div>`; continue; }
      const note = q.useless ? FW.asGood(FW.crew[who]) : q.risk ? FW.couldWorse : '';
      s += `<div class="fxrow${q.useless ? ' dim' : ''}"><div class="grow"><div class="name">${FW.crew[who]} <span class="price">${money(q.price)}</span></div><div class="sub">${esc(FW.when[who])}</div>${oddsBar(q.odds)}${note ? `<div class="sub warn">${esc(note)}</div>` : ''}</div>
        <button class="btn small ${who === 'bob' ? 'gold' : 'green'}" data-book="${who}" ${S.cash < q.price || q.useless ? 'disabled' : ''}>${esc(FW.book(FW.crew[who]))}</button></div>`;
    }
    return s;
  };
  P.fixBook = function (id, part, who, kind, redo) {
    const r = FX.bookCrew(id, part, who, { redo });
    if (!r.ok && r.why === 'special') return this.fixSpecial(id, part, kind, r.offer);
    if (!r.ok) { uk.sfx('nope'); this.toast(r.why === 'cash' ? say('noCash') : r.why === 'useless' ? FW.asGood(FW.crew[who]) : FW.busyBtn, 'bad'); return; }
    this.fixBooked(id, part, who, kind, r);
  };
  P.fixBooked = function (id, part, who, kind, r) {
    uk.sfx('coin', { vol: .6 }); this.refresh && this.refresh();
    if (r.landed) { this.toast(r.landed.text, r.landed.worse ? 'bad' : 'good', 'house'); this.house.open(id); }
    else this.toast(FW.booked1(FW.crew[who] || who, r.done), 'good', 'house');
    this.renderHousePanel(); this.openFix(id, kind, part);
  };

  // ---------------------------------------------------------------- Me: pick the paper, then play the round over the house
  P.fixMe = async function (id, part, kind, auto, paperOnly, pick) {
    const c = FX.choices(id, part); if (!c.me) return;
    const m = pick && !c.work && c.me.alt && c.me.alt.pick === pick ? c.me.alt : c.me; pick = m === c.me ? null : pick;      // round 9: Paint instead of Wallpaper
    if (S.energy < m.energy) { uk.sfx('nope'); return this.toast(say('noEnergy'), 'bad'); }
    if (!c.work && S.cash < m.price) { uk.sfx('nope'); return this.toast(say('noCash'), 'bad'); }
    const game = c.work ? c.work.rounds[c.work.got.length].game : m.first || m.game, room = this.fixRoomFor(id, game);
    // children and tools never share a room (Demolition Day sends everybody out to the yard itself)
    if ((game === 'wallpaper' || game === 'cabinets') && room) { const kid = kidsIn(id).find(t => { const p = (this.house.people || []).find(q => q.id === t); return p && this.house.roomAt(p.x, p.y) === room; }); if (kid) { uk.sfx('nope'); return this.toast((game === 'cabinets' ? FW.noKidKitchen : FW.noRoomKid)(G.cast(kid).name), 'bad'); } }
    // batch 2: no tools in a room with a kid in it, and nobody works on the bathroom pipes while somebody's in there
    const inRoom = t => { const p = (this.house.people || []).find(q => q.id === t); return p && !p.hidden && this.house.roomAt(p.x, p.y) === room; };
    // round 9: the same for Windows, Tile, Patch and Paint, and the bathroom's Tile waits for the bathroom like Pipes
    const BATH = game === 'pipes' || game === 'tile';
    if (['floor', 'pipes', 'tile', 'windows', 'patch', 'paint'].includes(game) && room) { const kid = kidsIn(id).find(inRoom); if (kid) { uk.sfx('nope'); return this.toast((BATH ? FW.noKidBath : FW.noRoomKid)(G.cast(kid).name), 'bad'); } }
    if (BATH && room && !auto) { const t = G.tenantsIn(id).find(inRoom); if (t) { uk.sfx('nope'); return this.toast(FW.bathBusy(G.cast(t).name), 'bad'); } }
    if (game === 'floor' && !room) { uk.sfx('nope'); return this.toast(FW.noFloorRoom, 'bad'); }
    if (auto) return this.fixRound(id, part, kind, { auto: c.me.auto, room });
    if (game === 'floor') return this.fixLook(id, part, kind, room, 'floor');
    if (game === 'wallpaper') return this.fixPick(id, part, kind, room, !!paperOnly && !c.work);
    if ((game === 'tile' || game === 'paint') && room) return this.fixLook(id, part, kind, room, game, pick);      // round 9: pick the tile, or the color
    return this.fixRound(id, part, kind, { room, pick });
  };
  // Demolition Day at a house with children: everybody walks out the front door to the lawn before the hammer comes out,
  // and stays there till the round is over (fixAfter opens the house again, and they come back in)
  P.fixYard = async function (id) {
    const H = this.house; if (!H || H.lotId !== id) return;
    const door = H.spots.find(s => s.use === 'door'), ppl = H.people.filter(p => !p.me && !p.hidden), n = ppl.length, y = H.bottom + 15;
    const xs = ppl.map((_, i) => Math.max(10, Math.min(H.ww - 10, (door ? door.x : H.ww / 2) + (i - (n - 1) / 2) * 15)));
    const stay = (q, i) => { q.x = xs[i]; q.y = y; q.outside = true; q.state = 'wait'; q.timer = 1e9; q.after = null; q.dir = 'down'; q.spot = null; q.anim = null; };
    // whoever turns up while the hammer's out waits on the lawn too
    const lawn = q => { const i = H.people.indexOf(q); q.x = Math.max(10, Math.min(H.ww - 10, (door ? door.x : H.ww / 2) + (i - (H.people.length - 1) / 2) * 15)); q.y = y; q.outside = true; q.state = 'wait'; q.timer = 1e9; q.dir = 'down'; };
    H.yardHold = { goDo: H.goDo }; H.goDo = (q, want) => lawn(q);
    ppl.forEach((p, i) => { p.bubble = null; p.bubbles = []; p.wet = 0; p.keepWet = false; if (p.state === 'held') H.held = null;
      if (door) { p.path = H.route(p.x, p.y, door.x, door.y); p.state = 'walk'; p.target = null; p.spot = null; p.speed = 40; p.after = q => stay(q, i); } else stay(p, i); });
    H.zoomWhole(); this.toast(FW.yardOut, '', 'house');
    for (let t = 0; t < 5000 && ppl.some(p => p.state !== 'wait'); t += 100) await uk.pause(100);
    ppl.forEach((p, i) => { if (p.state !== 'wait') stay(p, i); });
    await uk.pause(this.fixTest && this.fixTest.yardMs != null ? this.fixTest.yardMs : 900);
  };
  // an outside job at a house with children (batch 4): everybody goes out the front door for the day before the ladder comes out
  P.fixAway = async function (id) {
    markOut(id); const H = this.house; if (!H || H.lotId !== id) return;
    const door = H.spots.find(s => s.use === 'door'), ppl = H.people.filter(p => !p.me && !p.hidden && !p.voice);
    const gone = q => { q.hidden = true; q.state = 'wait'; q.timer = 1e9; q.after = null; q.spot = null; q.anim = null; q.path = null; };
    H.yardHold = { goDo: H.goDo }; H.goDo = q => gone(q);
    ppl.forEach(p => { p.bubble = null; p.bubbles = []; p.wet = 0; p.keepWet = false; if (p.state === 'held') H.held = null;
      if (door) { p.path = H.route(p.x, p.y, door.x, door.y); p.state = 'walk'; p.target = null; p.spot = null; p.speed = 40; p.after = gone; } else gone(p); });
    H.zoomWhole(); this.toast(FW.awayOut, '', 'house');
    for (let t = 0; t < 5000 && ppl.some(p => !p.hidden); t += 100) await uk.pause(100);
    ppl.forEach(p => { if (!p.hidden) gone(p); });
    await uk.pause(this.fixTest && this.fixTest.yardMs != null ? this.fixTest.yardMs : 600);
  };
  P.fixYardEnd = function (id) { const H = this.house; if (!H || !H.yardHold) return; H.goDo = H.yardHold.goDo; delete H.goDo; H.yardHold = null; if (H.lotId === id) H.open(id); };
  // which room the round is in: the one you tapped (inside), or the biggest living room
  // the room Lu Lu's scene plays in: the bathroom, or for the walls the room you were looking at
  P.luluRoom = function (id, part, kind) {
    const rs = (this.house.rooms || []).filter(r => !r.out && r.face >= 8); if (!rs.length) return null;
    if (part === 'bathroom') return rs.find(r => FX.kindOfRoom(r) === 'bathroom') || null;
    // the walls are the whole house: the room you were looking at if it has a clear stretch of wall, otherwise the best room that does
    const tapped = this.fixRoom && this.fixRoom.id && rs.find(r => r.id === this.fixRoom.id), first = tapped || rs.find(r => kind && kind !== 'house' && FX.kindOfRoom(r) === kind) || this.fixRoomFor(id, 'wallpaper');
    // a room whose wall the player chose comes last: Dremo keeps their paper or colour, so he does a room they haven't, even one
    // the scene doesn't fit in (then it's just the result there). Only when they've done every room does he play in one of theirs
    const mine = r => !!LL.playerWall(id, r.id), W = r => LL.wallPlan(this.house, r), wide = w => w.stretch ? w.stretch[1] - w.stretch[0] : 0;
    if (first && !mine(first) && W(first).ok) return first;
    const all = rs.filter(r => FX.kindOfRoom(r) !== 'bathroom').map(r => [r, W(r)]).sort((a, b) => (mine(a[0]) - mine(b[0])) || (b[1].ok - a[1].ok) || (wide(b[1]) - wide(a[1])));
    if (first && !mine(first) && !(all[0] && !mine(all[0][0]) && all[0][1].ok)) return first;
    return all.length ? all[0][0] : first;
  };
  P.fixRoomFor = function (id, game) {
    const rs = (this.house.rooms || []).filter(r => !r.out); if (!rs.length) return null;
    if (game === 'powerwash' || game === 'driveway' || game === 'couch' || OUTDOOR.has(game)) return null;   // outside
    if (game === 'demolition' || game === 'cabinets') return rs.find(r => FX.kindOfRoom(r) === 'kitchen') || null;
    if (game === 'pipes' || game === 'tile') return rs.find(r => FX.kindOfRoom(r) === 'bathroom') || null;
    // Lay a Floor: planks go in a living room, bedroom or hall (bathrooms, kitchens and laundries are tile). The room you tapped,
    // else one you haven't laid yourself yet, biggest first
    if (game === 'floor') { const ok = rs.filter(r => ['living', 'bedroom', 'hall'].includes(FX.kindOfRoom(r))), t = this.fixRoom && this.fixRoom.id && ok.find(r => r.id === this.fixRoom.id); if (t) return t;
      const mine = r => !!(S.fix && S.fix[id] && S.fix[id][r.id] && S.fix[id][r.id].floor); return ok.slice().sort((a, b) => mine(a) - mine(b) || b.w * b.h - a.w * a.h)[0] || null; }
    const tapped = this.fixRoom && this.fixRoom.id && rs.find(r => r.id === this.fixRoom.id);
    if (tapped) return tapped;
    return rs.slice().sort((a, b) => (FX.kindOfRoom(b) === 'living') - (FX.kindOfRoom(a) === 'living') || b.w * b.h - a.w * a.h)[0];
  };
  P.fixPick = async function (id, part, kind, room, paperOnly) {
    const WP = await import('./fix/wallpaper.js'), opts = [];
    for (const p in WP.COLORS) WP.COLORS[p].forEach((_, i) => { const f = WP.frameOf(p, i); if (homeHas(f)) opts.push({ p, i, f, name: WP.PAPER_NAMES[p][i] }); });
    const was = { wall: room.wall, noTint: room.noTint }; let sel = 0;
    const v = this.house.v; v.flyTo(room.x + room.w / 2, room.y + room.h / 2, Math.min(v.W / (room.w + 14), v.H / (room.h + 40)), 500);
    const o = $('overlay'); o.className = 'fxpick'; o.onpointerdown = null;
    o.innerHTML = `<div class="modal fxpicker"><h2>${FW.pickTitle}</h2><div class="sub">${FW.pickSub}</div><div class="fxsw">${opts.map((q, k) => `<button class="fxs ${k === sel ? 'on' : ''}" data-k="${k}"><canvas width="24" height="18"></canvas><span>${esc(q.name)}</span></button>`).join('')}</div>
      <div class="btns"><button class="btn gray" id="fxpBack">${FW.back}</button><button class="btn green" id="fxpGo">${FW.pickGo}</button></div></div>`;
    o.classList.remove('hidden');
    o.querySelectorAll('.fxs').forEach(b => { const q = opts[+b.dataset.k], x = b.querySelector('canvas').getContext('2d'); x.imageSmoothingEnabled = false; tileHome(x, q.f, 0, 0, 24, 18);
      b.onclick = () => { sel = +b.dataset.k; o.querySelectorAll('.fxs').forEach(e => e.classList.toggle('on', e === b)); room.wall = q.f; room.noTint = true; uk.sfx('tick'); }; });
    room.wall = opts[0].f; room.noTint = true;
    const put = () => { room.wall = was.wall; room.noTint = was.noTint; };
    $('fxpBack').onclick = () => { put(); o.className = ''; this.openFix(id, kind, part); };
    $('fxpGo').onclick = () => { put(); o.className = 'hidden'; o.classList.add('hidden'); this.fixRound(id, part, kind, { room, paper: opts[sel].p, paperColor: opts[sel].i, paperOnly }); };
  };
  // the look picker (floor now; tile and paint later): the room shows each one as you tap it, and keeps the one you lay
  P.fixLook = function (id, part, kind, room, what, pick) {
    const opts = looksFor(what, room); if (!opts.length) return this.fixRound(id, part, kind, { room, pick });
    const key = what === 'paint' ? 'wall' : 'floor', was = { v: room[key], noTint: room.noTint }; let sel = 0;
    const v = this.house.v; v.flyTo(room.x + room.w / 2, room.y + room.h / 2, Math.min(v.W / (room.w + 14), v.H / (room.h + 40)), 500);
    const T = { floor: [FW.floorTitle, FW.floorSub, FW.floorGo], tile: [FW.tileTitle, FW.tileSub, FW.tileGo], paint: [FW.paintTitle, FW.paintSub, FW.paintGo] }[what] || [FW.floorTitle, FW.floorSub, FW.floorGo];
    const o = $('overlay'); o.className = 'fxpick'; o.onpointerdown = null;
    o.innerHTML = `<div class="modal fxpicker"><h2>${T[0]}</h2><div class="sub">${T[1]}</div><div class="fxsw">${opts.map((q, k) => `<button class="fxs ${k === sel ? 'on' : ''}" data-k="${k}"><canvas width="24" height="18"></canvas><span>${esc(q.name)}</span></button>`).join('')}</div>
      <div class="btns"><button class="btn gray" id="fxpBack">${FW.back}</button><button class="btn green" id="fxpGo">${T[2]}</button></div></div>`;
    o.classList.remove('hidden');
    const show = q => { room[key] = q.f; if (key === 'wall') room.noTint = true; };
    o.querySelectorAll('.fxs').forEach(b => { const q = opts[+b.dataset.k], x = b.querySelector('canvas').getContext('2d'); x.imageSmoothingEnabled = false; tileHome(x, q.f, 0, 0, 24, 18);
      b.onclick = () => { sel = +b.dataset.k; o.querySelectorAll('.fxs').forEach(e => e.classList.toggle('on', e === b)); show(q); uk.sfx('tick'); }; });
    show(opts[0]);
    const put = () => { room[key] = was.v; room.noTint = was.noTint; };
    $('fxpBack').onclick = () => { put(); o.className = ''; this.openFix(id, kind, part); };
    $('fxpGo').onclick = () => { put(); o.className = 'hidden'; o.classList.add('hidden'); const q = opts[sel]; this.fixRound(id, part, kind, { room, floor: key === 'floor' ? q.f : undefined, wall: key === 'wall' ? q.f : undefined, wood: q.wood, pick }); };
  };
  // one round: energy now (back if you quit on the start card), the game over the house, the grade, the room changed for good
  P.fixRound = async function (id, part, kind, o = {}) {
    const h0 = G.hour(), b = FX.diyBegin(id, part, { paperOnly: o.paperOnly, pick: o.pick });
    if (!b.ok) { uk.sfx('nope'); return this.toast(b.why === 'cash' ? say('noCash') : b.why === 'dry' ? FW.nextDry : FW.busyBtn, 'bad'); }
    if (!G.spendEnergy(b.energy)) { FX.diyCancel(id, part); uk.sfx('nope'); return this.toast(say('noEnergy'), 'bad'); }
    this.closeModal();
    if (b.game === 'demolition' && kidsAtHome(id) && !o.auto) await this.fixYard(id);
    const ox = OUTDOOR.has(b.game) ? outdoorFor(id, b.game) : null;
    if (ox && ox.away && !o.auto) await this.fixAway(id);
    if (o.auto) { const res = FX.diyRoundDone(id, part, b.game, 0, 0, { auto: o.auto }); return this.fixAfter(id, part, kind, res, b); }
    const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.quiet = true;
    let R = null, FRX = null;
    try {
      const [FR, GM0, WD, OD] = await Promise.all([fixFrame(), import(GAMES[b.game]), wordsMod(b.game), ox ? import('./fix/outdoor.js') : null]);
      await WD.load(); FRX = FR; FR.Snd._game = b.game;
      let GM = o.wood ? withWood(GM0, o.wood) : GM0;
      const who = ox ? ox.who : speaker(id, b.game), clean = !!F.cleanLot(id), kids = kidsAtHome(id), rk = realKey(id);
      let words = ox ? outWords(WD, b.game, ox, clean || kids) : wordsFor(WD, b.game, who, clean || kids, !!rk && !who);
      if (ox) GM = OD.wrap(GM0, b.game, { winter: FX.noTomato(), dry: ox.dry, bear: ox.bear && b.game === 'fence' });
      if (who === 'dot' && ownWords(b.game)) words = dotTimes(words, gameClock(h0, G.hour()));
      const rooms = [...new Set((this.house.rooms || []).filter(r => !r.out).map(r => FX.kindOfRoom(r)).concat(['porch']))];
      let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      S.fix.played = S.fix.played || {}; const level = Math.min(2, S.fix.played[b.game] || 0);
      // round 9: Paint gets the color you picked; Patch the room's own paint (the game picks one if it's papered); the new ones a face
      const color = b.game === 'paint' && o.wall ? o.wall.replace(/^wall_(?:paint_|wainscot_(?:bath|tile|wood)_)/, '') : undefined, wall = color ? 'paint_' + color : b.game === 'patch' && o.room && /^wall_paint_/.test(o.room.wall || '') ? o.room.wall.slice(5) : undefined;
      const sprite = ox && ox.sprite ? ox.sprite : W3.has(b.game) || b.game === 'pipes' ? faceOf(id, who) : undefined;
      R = await FR.play(GM, { root, kit: b.kit, step: b.step, seed: (Math.random() * 2 ** 32) >>> 0, level, left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false),
        who: who && who !== 'neighbor' ? who : null, sprite, wall, color, rooms, again: false, paper: o.paper, paperColor: o.paperColor, clean: clean || kids, kids, words, say: stampOf(WD, b.game, who || rk || 'neighbor'), doneLabel: 'Done', test: this.fixTest || null, shown: shownMemory() });
      if (!R.quitAt) S.fix.played[b.game] = (S.fix.played[b.game] || 0) + 1;
    } catch (e) { console.error(e); R = { quitAt: 'broke' }; }
    if (FRX) FRX.Snd._game = null;
    root.remove(); this.quiet = false; this.fixYardEnd(id);
    if (R.quitAt === 'start' || R.quitAt === 'broke') { G.spendEnergy(-b.energy); FX.diyCancel(id, part); if (R.quitAt === 'broke') this.toast(FW.broke, 'bad'); this.refresh && this.refresh(); return this.openFix(id, kind, part); }
    if (R.quitAt === 'middle') { this.toast(FW.halfway); G.save(); this.refresh && this.refresh(); return this.openFix(id, kind, part); }
    if (b.game === 'wallpaper' && o.room && R.frame) FX.paperUp(id, o.room.id, R.frame);
    if ((b.game === 'floor' || b.game === 'tile') && o.room && o.floor) FX.floorUp(id, o.room.id, o.floor);
    if (b.game === 'paint' && o.room && o.wall) FX.paperUp(id, o.room.id, o.wall);      // round 9: the color stays on that wall
    const res = FX.diyRoundDone(id, part, b.game, R.q, R.mistakes);
    return this.fixAfter(id, part, kind, res, b, o.room);
  };
  P.fixAfter = function (id, part, kind, res, b, room) {
    this.house.open(id);
    if (room) { const r = this.house.byRoom[room.id], v = this.house.v; if (r) v.flyTo(r.x + r.w / 2, r.y + r.h / 2, Math.min(v.W / (r.w + 14), v.H / (r.h + 40)), 700); }
    if (res && res.done && res.kept) { uk.sfx('level'); this.toast(FW.paperKept(res.after), 'good', 'house'); }
    else if (res && res.done) { uk.sfx('level'); this.toast(FW.partDone(FX.partLow(part), res.after), 'good', 'house'); }
    else if (res) this.toast(FW.roundDone(res.round, b.round, b.of), '', 'house');
    this.refresh && this.refresh(); this.renderHousePanel(); G.save();
  };

  // ---------------------------------------------------------------- the house report: the lot's own picture, in the look it has now
  P.openReport = function (id) {
    const r = FX.report(id), lot = G.lot(id);
    const rows = r.parts.map(p => { const note = p.booked ? FW.rowBooked(p.booked.who === 'special' ? FX.crewName(p.booked.crew) : WHO[p.booked.who] || p.booked.who) : p.work ? FW.rowWork(p.work.got.length, p.work.rounds.length) : p.by ? FW.rowBy(whoDid(id, p.part, p.by), p.at) : FW.rowBought;
      return `<button class="rprow" data-part="${p.part}"><b class="grade ${gcls(p.grade)}">${p.grade}</b><span class="grow">${esc(p.name)}</span><span class="sub">${esc(note)}${p.worn ? ' · ' + FW.rowWorn : ''}</span></button>`; }).join('');
    const pays = r.pays.map(x => `<div class="sub rpworth">${esc(FW.pays(G.names(x.ids), Math.round(x.rent), x.ids.length > 1, x.lease))}</div>`).join('');
    this.modal(`<div class="fixreport"><h2>${FW.report}</h2><div class="sub">${esc(lot.address)} · ${esc(FW.reportAll(r.avg))}</div><canvas class="rpic"></canvas>
      <div class="sub rpworth">${esc(FW.reportWorth(r.value, r.rent))}</div>${pays}<div class="rplist">${rows}</div>
      <div class="btns"><button class="btn gray" id="rpClose">${FW.close}</button><button class="btn green" id="rpFix">${FW.reportFix}</button></div></div>`);
    const cv = $('overlay').querySelector('.rpic'); drawReport(cv, r, id); LK.houseArt(id).then(a => { if (cv.isConnected && a) drawReport(cv, r, id, a); });
    $('rpClose').onclick = () => this.closeModal();
    $('rpFix').onclick = () => this.openFix(id, 'house');
    $('overlay').querySelectorAll('.rprow').forEach(b => b.onclick = () => this.openFix(id, 'house', b.dataset.part));
  };

  // ---------------------------------------------------------------- a special crew (when you book Pete, now and then)
  P.fixSpecial = function (id, part, kind, offer) {
    uk.sfx('pop');
    this.modal(`<div class="fixcard"><h2>${FW.spTitle}</h2><div class="sub">${FW.spSub}</div>
      <div class="fxrow special"><div class="grow"><div class="name">${esc(offer.name)} <span class="price">${money(offer.price)}</span></div>${offer.line ? `<div class="sub spline">"${esc(offer.line)}"</div>` : ''}<div class="sub">${esc(FW.spAlways)}</div>${oddsBar({ 'S+': 100 })}</div></div>
      <div class="btns"><button class="btn gray" id="spPete">${FW.spPete}</button><button class="btn green" id="spYes" ${S.cash < offer.price ? 'disabled' : ''}>${esc(FW.spBook(offer.price))}</button></div></div>`);
    $('spYes').onclick = async () => { const r = FX.bookSpecial(id, part, offer); if (!r.ok) { uk.sfx('nope'); return this.toast(r.why === 'cash' ? say('noCash') : FW.busyBtn, 'bad'); } uk.sfx('level');
      // Dremo on the walls or a bathroom: Lu Lu's painting scene first (js/fix/lulu.js). The job's already done either way
      if (offer.crew === 'dremo' && (part === 'walls' || part === 'bathroom') && this.house && this.house.lotId === id) {
        this.closeModal(); const room = this.luluRoom(id, part, kind), left = await LL.play(this, id, room, room && FX.kindOfRoom(room)); if (left) { this.refresh && this.refresh(); return; } }
      this.fixBooked(id, part, 'special', kind, r); };
    $('spPete').onclick = () => { const r = FX.bookCrew(id, part, 'pete', { noSpecial: true }); if (!r.ok) { uk.sfx('nope'); return this.toast(r.why === 'cash' ? say('noCash') : FW.busyBtn, 'bad'); } this.fixBooked(id, part, 'pete', kind, r); };
  };

  // ---------------------------------------------------------------- locked out (The Key Ring, batch 2)
  P.lockHtml = function (id) {
    const lk = FX.lockoutOf(id); if (!lk) return ''; const L = FX.rules().lockout, name = G.cast(lk.who).name;
    return `<div class="fxrow haul lock"><div class="grow"><div class="name">${esc(FW.lockName(name))}</div><div class="sub">${esc(FX.lockLine())}</div></div>
      <div class="fxbtns"><button class="btn small green" data-lock="me">${esc(FW.lockMe)} <span class="cost">${L.energy}</span>${uk.icon('bolt', 1)}</button><button class="btn small gold" data-lock="bob" ${S.cash < L.bob_price ? 'disabled' : ''}>${esc(FW.lockBob(L.bob_price))}</button></div></div>`;
  };
  // the red button on the house menu: only the lockout, in its own small window (Fern)
  P.openLock = function (id) {
    if (!FX.lockoutOf(id)) { this.toast(FW.lockGone); return this.renderHousePanel(); }
    this.modal(`<div class="fixcard"><div class="sub">${esc(G.lot(id).address)}</div>${this.lockHtml(id)}<div class="btns"><button class="btn gray" id="lkClose">${FW.close}</button></div></div>`);
    $('overlay').querySelectorAll('.btn').forEach(b => { b.style.minHeight = '44px'; }); $('lkClose').onclick = () => this.closeModal(); $('overlay').querySelectorAll('[data-lock]').forEach(b => b.onclick = () => this.fixLock(id, b.dataset.lock, 'lock'));
  };
  P.fixLock = async function (id, how, kind, part) {
    const back = () => { if (kind !== 'lock') return this.openFix(id, kind, part); if (FX.lockoutOf(id)) return this.openLock(id); this.closeModal(); };      // (from the red button: back to the small window, or the house once they're in)
    const lk = FX.lockoutOf(id); if (!lk) { this.toast(FW.lockGone); return back(); }
    const name = G.cast(lk.who).name, L = FX.rules().lockout;
    if (how === 'bob') { const r = FX.lockBob(id); if (!r.ok) { uk.sfx('nope'); return this.toast(say('noCash'), 'bad'); } uk.sfx('coin', { vol: .6 }); this.toast(FW.lockBobDone(name), 'good', 'house'); this.renderHousePanel(); return back(); }
    const h0 = G.hour(); if (!G.spendEnergy(L.energy)) { uk.sfx('nope'); return this.toast(say('noEnergy'), 'bad'); }
    this.closeModal(); const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.quiet = true; let R = null, FRX = null;
    try {
      const [FR, GM, WD] = await Promise.all([fixFrame(), import(GAMES.keys), wordsMod('keys')]); await WD.load(); FRX = FR; FR.Snd._game = 'keys';
      // the locked-out tenant is the one on the porch and the one talking (one of the five with their own lines, or a neighbor's);
      // from the 5th wrong key a housemate turns up beside them, or a lantern if they live alone
      const who = KNOWN.includes(lk.who) ? lk.who : 'neighbor', clean = !!F.cleanLot(id), kids = kidsAtHome(id), st = FX.K.step(FX.K.learn(S), 'keys');
      const mate = G.tenantsIn(id).find(t => t !== lk.who && !G.cast(t).child && !F.isMinor(t) && !/^lg_/.test(t)); lockDoll(FR, this.house, lk.who); lockDoll(FR, this.house, mate);
      let words = wordsFor(WD, 'keys', who, clean || kids); if (who === 'dot') words = dotTimes(words, gameClock(h0, G.hour()));
      let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      S.fix.played = S.fix.played || {}; const level = Math.min(2, S.fix.played.keys || 0);
      R = await FR.play(GM, { root, kit: FX.kitIndex('keys'), step: st, seed: (Math.random() * 2 ** 32) >>> 0, level, left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false),
        who: who !== 'neighbor' ? who : null, sprite: lk.who, watcher: mate || undefined, clean: clean || kids, kids, again: false, words, say: stampOf(WD, 'keys'), doneLabel: 'Done', test: this.fixTest || null, shown: shownMemory() });
      if (!R.quitAt) S.fix.played.keys = (S.fix.played.keys || 0) + 1;
    } catch (e) { console.error(e); R = { quitAt: 'broke' }; }
    if (FRX) FRX.Snd._game = null;
    root.remove(); this.quiet = false;
    if (R.quitAt === 'start' || R.quitAt === 'broke') { G.spendEnergy(-L.energy); if (R.quitAt === 'broke') this.toast(FW.broke, 'bad'); this.refresh && this.refresh(); return back(); }
    if (R.quitAt === 'middle') { this.toast(FW.lockHalf); G.save(); this.refresh && this.refresh(); return back(); }
    const res = FX.lockDone(id, R.q, R.mistakes); this.house.open(id);
    if (res) { uk.sfx('level'); this.toast(FW.lockDone(name, res.hearts) + ` (${res.grade})`, 'good', 'house'); }
    this.refresh && this.refresh(); this.renderHousePanel(); G.save();
  };

  // ---------------------------------------------------------------- days that just happen (round 9): Holiday Lights, Snow Day, Moving Day
  // One offer at one house, today only (fixup.js dayOf). Help out costs the energy; Not today costs nothing and it doesn't come back
  P.dayHtml = function (id) {
    const t = FX.dayOf(id); if (!t) return ''; const e = FX.rules().days.energy, mover = t.kind === 'moving' ? G.cast(G.tenantsIn(id).find(x => !(G.cast(x) || {}).child) || '') : null;
    const line = t.kind === 'moving' ? FW.dayLine.moving(t.who === 'dez' ? 'Dez' : (mover && mover.name) || null) : FW.dayLine[t.kind];
    return `<div class="fxrow haul day"><div class="grow"><div class="name">${esc(FW.dayName[t.kind])}</div><div class="sub">${esc(line)}</div><div class="sub best">${esc(FW.dayBest[t.kind])}</div></div>
      <div class="fxbtns"><button class="btn small green" data-day="me">${esc(FW.dayMe)} <span class="cost">${e}</span>${uk.icon('bolt', 1)}</button><button class="btn small gray" data-day="no">${esc(FW.dayNo)}</button></div></div>`;
  };
  // who's in it: one grown-up who lives there (Moving Day: the one moving in). Children are never in these: they stay indoors, and
  // nobody's sent out for the day (Snow Day ends with them leaving for work). At the Baileys' only Dez, clean lines, nobody dripped
  // on. Anywhere else a real person lives, nobody's shown and nobody talks
  function dayCast(id, t) {
    const rk = realKey(id); if (rk === 'baileys') return { who: 'dez', sprite: 'bailey_dez', dry: true };
    if (rk) return { who: null, sprite: NOBODY, quiet: true, dry: true };
    const big = x => !(G.cast(x) || {}).child, drawn = x => big(x) && hasAnim(x + '_idle'), who = speaker(id, t.kind);
    const a = who && who !== 'neighbor' && drawn(who) ? who : G.tenantsIn(id).find(drawn), any = a || G.tenantsIn(id).find(big);
    if (!any) return { who: null, sprite: NOBODY, quiet: true, dry: true };
    return { who: who && who !== 'neighbor' && a === who ? who : null, speaker: who || 'neighbor', sprite: a || walkerOf(any) };
  }
  P.fixDay = async function (id, how, kind, part) {
    const t = FX.dayOf(id); if (!t) { this.toast(FW.dayGone); return this.openFix(id, kind, part); }
    if (how === 'no') { FX.dayNo(id); uk.sfx('tick'); this.toast(FW.dayNoDone); this.renderHousePanel(); return this.openFix(id, kind, part); }
    const e = FX.rules().days.energy, h0 = G.hour(); if (!G.spendEnergy(e)) { uk.sfx('nope'); return this.toast(say('noEnergy'), 'bad'); }
    this.closeModal(); const ox = dayCast(id, t);
    const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.quiet = true; let R = null, FRX = null;
    try {
      const [FR, GM0, WD, OD] = await Promise.all([fixFrame(), import(GAMES[t.kind]), wordsMod(t.kind), import('./fix/outdoor.js')]); await WD.load(); FRX = FR; FR.Snd._game = t.kind;
      const clean = !!F.cleanLot(id) || kidsAtHome(id) || ox.who === 'dez', GM = OD.wrap(GM0, t.kind, { dry: ox.dry });
      let words = ox.quiet ? quietAll(words0(WD, t.kind, 'neighbor', true)) : wordsFor(WD, t.kind, ox.who || ox.speaker || 'neighbor', clean);
      if (ox.who === 'dot') words = dotTimes(words, gameClock(h0, G.hour()));
      let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      S.fix.played = S.fix.played || {}; const level = Math.min(2, S.fix.played[t.kind] || 0);
      R = await FR.play(GM, { root, kit: 0, step: 0, seed: (Math.random() * 2 ** 32) >>> 0, level, left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false),
        who: ox.who || null, sprite: ox.sprite || undefined, out: false, clean, kids: kidsAtHome(id), words, say: stampOf(WD, t.kind, ox.who || 'neighbor'), doneLabel: 'Done', test: this.fixTest || null, shown: shownMemory() });
      if (!R.quitAt) S.fix.played[t.kind] = (S.fix.played[t.kind] || 0) + 1;
    } catch (err) { console.error(err); R = { quitAt: 'broke' }; }
    if (FRX) FRX.Snd._game = null;
    root.remove(); this.quiet = false;
    if (R.quitAt === 'start' || R.quitAt === 'broke') { G.spendEnergy(-e); if (R.quitAt === 'broke') this.toast(FW.broke, 'bad'); this.refresh && this.refresh(); return this.openFix(id, kind, part); }
    if (R.quitAt === 'middle') { this.toast(FW.dayHalf); G.save(); this.refresh && this.refresh(); return this.openFix(id, kind, part); }
    const res = FX.dayDone(id, R); this.house.open(id);
    if (res) { uk.sfx(res.band === 'F' ? 'pop' : 'level'); this.toast(FW.dayDone(res) + ` (${res.grade})`, res.band === 'F' ? '' : 'good', 'house'); }
    this.refresh && this.refresh(); this.renderHousePanel(); G.save();
  };
  // after a move-in (ui.js): the line that says there's a truck to load, if Moving Day came up
  P.fixMovingNote = function (id) { const t = id && FX.dayOf(id); return t && t.kind === 'moving' ? ' ' + FW.movingNote : ''; };

  // ---------------------------------------------------------------- something left behind (Haul the Couch)
  P.haulHtml = function (id) {
    const h = FX.haulOf(id); if (!h) return ''; const p = FX.rules().moveout.haul.bob_price, e = FX.P.energyOf('couch');
    return `<div class="fxrow haul"><div class="grow"><div class="name">${esc(FW.haulName[h.thing] || FW.haulName.couch)}</div><div class="sub">${esc(FW.haulLine)}</div></div>
      <div class="fxbtns"><button class="btn small green" data-haul="me">${esc(FW.haulMe)} <span class="cost">${e}</span>${uk.icon('bolt', 1)}</button><button class="btn small gold" data-haul="bob" ${S.cash < p ? 'disabled' : ''}>${esc(FW.haulBob(p))}</button></div></div>`;
  };
  P.fixHaul = async function (id, how, kind, part) {
    const h = FX.haulOf(id); if (!h) return;
    if (how === 'bob') { const r = FX.haulBob(id); if (!r.ok) { uk.sfx('nope'); return this.toast(say('noCash'), 'bad'); } uk.sfx('coin', { vol: .6 }); this.toast(FW.haulBobDone, 'good', 'house'); this.renderHousePanel(); return this.openFix(id, kind, part); }
    const e = FX.P.energyOf('couch'); if (!G.spendEnergy(e)) { uk.sfx('nope'); return this.toast(say('noEnergy'), 'bad'); }
    this.closeModal(); const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.quiet = true; let R = null;
    try {
      const [FR, GM, WD] = await Promise.all([fixFrame(), import(GAMES.couch), import('./fix/words.js')]); await WD.load();
      const who = speaker(id, 'couch'), clean = !!F.cleanLot(id), kids = kidsIn(id).length > 0, L = FX.K.learn(S), st = FX.K.step(L, 'couch');
      let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      S.fix.played = S.fix.played || {}; const level = Math.min(2, S.fix.played.couch || 0);
      R = await FR.play(GM, { root, kit: FX.kitIndex('couch'), step: st, seed: (Math.random() * 2 ** 32) >>> 0, level, left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false), who: who && who !== 'neighbor' ? who : null,
        thing: h.thing, clean: clean || kids, kids, again: false, words: wordsFor(WD, 'couch', who, clean || kids), say: (q, RR) => WD.stamp('couch', q, who || realKey(id) || 'neighbor', RR), doneLabel: 'Done', test: this.fixTest || null, shown: shownMemory() });
      if (!R.quitAt) S.fix.played.couch = (S.fix.played.couch || 0) + 1;
    } catch (e) { console.error(e); R = { quitAt: 'broke' }; }
    root.remove(); this.quiet = false;
    if (R.quitAt === 'start' || R.quitAt === 'broke') { G.spendEnergy(-e); if (R.quitAt === 'broke') this.toast(FW.broke, 'bad'); return this.openFix(id, kind, part); }
    if (R.quitAt === 'middle') { this.toast(FW.halfway); G.save(); return this.openFix(id, kind, part); }
    const res = FX.haulDone(id, 'couch', R.q, R.mistakes); this.house.open(id);
    if (res) this.toast(res.money > 0 ? FW.haulSold(FX.THING[res.thing].replace(/^an? /, ''), res.money) : res.money < 0 ? FW.haulDent(-res.money) : FW.haulGone, res.money < 0 ? 'bad' : 'good', 'house');
    this.refresh && this.refresh(); this.renderHousePanel(); G.save();
  };

  // ---------------------------------------------------------------- night class at the 1889 Building
  P.openClasses = function () {
    if (!FX.on) return;
    const list = FX.classes();
    const rows = list.map(c => {
      const CL = FX.rules().learning.class, AD = FX.rules().learning.advanced, b = Object.assign({ evenings: CL.evenings, price: CL.price, energy: CL.energy }, c.basic), a = Object.assign({ evenings: AD.evenings, price: AD.price, energy: AD.energy }, c.adv), st = c.st, teach = FW.clsTeach(FW.teacher[c.teacher] || c.teacher), jobs = FW.clsFor(c.jobs.join(', '));
      let line = '', btn = '';
      if (st.clsDone) line = FW.clsDone;
      else if ((S.level || 1) < c.level) line = FW.clsLevel(c.level);
      else { line = st.cls ? FW.clsHalf(st.cls, b.evenings) + ' ' + FW.clsEnergy(b.energy) : FW.clsPrice(b.evenings, b.price, b.energy); btn = `<button class="btn small green" data-cls="${c.f}" ${(c.cur && c.cur !== c.f) || c.tonight ? 'disabled' : ''}>${esc(st.cls ? FW.clsNext(st.cls + 1, b.evenings) : FW.clsGo)}</button>`; }
      let adv = '';
      if (st.clsDone && !st.advDone) { if (a.ok || (a.why === 'one class at a time' && (S.level || 1) >= AD.level && (st.ownJobs || 0) >= AD.own_tool_jobs)) adv = `<div class="sub">${esc(FW.advTitle + ': ' + (st.adv ? FW.clsHalf(st.adv, a.evenings) + ' ' + FW.clsEnergy(a.energy) : FW.clsPrice(a.evenings, a.price, a.energy)))}</div>`; else if (a.why === 'level' || (S.level || 1) < AD.level) adv = `<div class="sub">${esc(FW.advTitle + ': ' + FW.advLevel(AD.level))}</div>`; else if (a.why === 'jobs' || (st.ownJobs || 0) < AD.own_tool_jobs) adv = `<div class="sub">${esc(FW.advTitle + ': ' + FW.advJobs(AD.own_tool_jobs - (st.ownJobs || 0)))}</div>`;
        if (a.ok || (a.why === 'one class at a time' && (S.level || 1) >= AD.level && (st.ownJobs || 0) >= AD.own_tool_jobs)) btn = `<button class="btn small green" data-adv="${c.f}" ${(c.cur && c.cur !== c.f) || c.tonight ? 'disabled' : ''}>${esc(st.adv ? FW.clsNext(st.adv + 1, a.evenings) : FW.clsGo)}</button>`; }
      return `<div class="fxrow${st.clsDone && st.advDone ? ' dim' : ''}"><div class="grow"><div class="name">${esc(c.name)}</div><div class="sub">${esc(teach + ' · ' + jobs)}</div><div class="sub">${esc(line)}</div>${adv}</div>${btn}</div>`;
    }).join('');
    const cur = list.find(c => c.cur), tonight = list.some(c => c.tonight);
    this.modal(`<div class="fixcard"><h2>${FW.clsTitle}</h2><div class="sub">${FW.clsWhere}</div>${tonight ? `<div class="fxnote">${FW.clsTonight}</div>` : cur ? `<div class="fxnote">${FW.clsOne}</div>` : ''}${rows}
      <div class="btns"><button class="btn gray" id="clsClose">${FW.close}</button></div></div>`);
    $('clsClose').onclick = () => this.closeModal();
    const go = (f, adv) => { const r = FX.classGo(f, adv); if (!r.ok) { uk.sfx('nope'); return this.toast(r.why === 'cash' ? say('noCash') : r.why === 'energy' ? say('noEnergy') : r.why === 'tonight' ? FW.clsTonight : FW.clsOne, 'bad'); }
      uk.sfx(r.done ? 'level' : 'coin', { vol: .6 }); this.toast(r.done ? FW.clsDoneToast(FX.K.families()[f].name) : FW.clsEveToast(r.evening, r.of), 'good', 'house'); this.refresh && this.refresh(); this.openClasses(); };
    $('overlay').querySelectorAll('[data-cls]').forEach(b => b.onclick = () => go(b.dataset.cls, false));
    $('overlay').querySelectorAll('[data-adv]').forEach(b => b.onclick = () => go(b.dataset.adv, true));
  };

  // ---------------------------------------------------------------- Okoro Hardware: the kits
  P.openTools = function () {
    if (!FX.on) return;
    const rows = FX.kits().map(k => `<div class="fxrow"><div class="grow"><div class="name">${esc(k.name)}</div><div class="sub">${esc(FW.toolsHave(FW.kitName[k.kit]))}</div></div>
      <div class="fxbtns">${k.kit === 'borrowed' ? `<button class="btn small green" data-kit="${k.f}:own" ${S.cash < k.own ? 'disabled' : ''}>${esc(FW.buyOwn(k.own))}</button>` : ''}${k.kit !== 'good' ? `<button class="btn small gold" data-kit="${k.f}:good" ${S.cash < k.good ? 'disabled' : ''}>${esc(FW.buyGood(k.good))}</button>` : ''}</div></div>`).join('');
    this.modal(`<div class="fixcard"><h2>${FW.toolsTitle}</h2><div class="sub">${FW.toolsSub}</div>${rows}<div class="btns"><button class="btn gray" id="tlClose">${FW.close}</button></div></div>`);
    $('tlClose').onclick = () => this.closeModal();
    $('overlay').querySelectorAll('[data-kit]').forEach(b => b.onclick = () => { const [f, kit] = b.dataset.kit.split(':'), r = FX.kitBuy(f, kit); if (!r.ok) { uk.sfx('nope'); return this.toast(say('noCash'), 'bad'); }
      uk.sfx('coin', { vol: .6 }); this.toast(FW.boughtToast(FW.kitName[kit], FX.K.families()[f].name), 'good', 'house'); this.refresh && this.refresh(); this.openTools(); });
  };

  // ---------------------------------------------------------------- repair cards you can play (batch 4): Gutters failing, Ice dam,
  // Fence down, Roof leak. Me on the card plays one short step of the game instead of rolling the odds
  const fb0 = P.diyOf, df0 = P.doFix;
  P.diyOf = function (p) { const sm = FX.on && FX.smallOf(p.type); if (!sm || !G.canDIY(p)) return fb0.call(this, p);      // (Basil: what "Fix it yourself" costs and is; it was the Me button's words)
    return { ok: true, cost: FW.smallMe(G.partsCost(p), sm.energy), sub: FW.smallSub(sm.warm ? FW.iceTitle : jobName(sm.game)) }; };
  P.doFix = function (pid, how, after) { const p = S.problems.find(x => x.id === pid), sm = p && how === 'diy' && FX.on && FX.smallOf(p.type); if (!sm) return df0.call(this, pid, how, after); return this.fixSmall(p, sm, after); };
  P.fixSmall = async function (p, sm, after) {
    const id = p.house, game = sm.game, parts = G.partsCost(p), title = String(D.game.problems[p.type].title).toLowerCase();
    if (!G.canDIY(p)) { uk.sfx('nope'); return this.toast('Too far gone for tape. Call a pro.', 'bad'); }
    if (S.cash < parts) { uk.sfx('nope'); return this.toast(say('noParts'), 'bad'); }
    if (!G.spendEnergy(sm.energy)) { uk.sfx('nope'); return this.toast(say('noEnergy'), 'bad'); }
    if (this.closeModal) this.closeModal();
    const ox = outdoorFor(id, game), kids = kidsAtHome(id);
    if (ox.away) { if (this.house && this.house.lotId === id && this.screen === 'house') await this.fixAway(id); else markOut(id); }
    const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.quiet = true; let R = null, FRX = null;
    try {
      const [FR, GM0, WD, OD] = await Promise.all([fixFrame(), import(GAMES[game]), wordsMod(game), import('./fix/outdoor.js')]); await WD.load(); FRX = FR; FR.Snd._game = game;
      const clean = !!F.cleanLot(id) || kids, GM = OD.wrap(GM0, game, { small: true, warm: !!sm.warm, winter: FX.noTomato(), dry: ox.dry, bear: ox.bear && game === 'fence', info: sm.warm ? { title: FW.iceTitle, blurb: FW.iceBlurb } : null });
      let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      S.fix.played = S.fix.played || {}; const level = Math.min(2, S.fix.played[game] || 0);
      R = await FR.play(GM, { root, kit: FX.kitIndex(game), step: FX.K.step(FX.K.learn(S), game), seed: (Math.random() * 2 ** 32) >>> 0, level, left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false),
        who: ox.who, sprite: ox.sprite || undefined, clean, kids, again: false, words: outWords(WD, game, ox, clean), say: stampOf(WD, game), doneLabel: 'Done', test: this.fixTest || null, shown: shownMemory() });
      if (!R.quitAt) S.fix.played[game] = (S.fix.played[game] || 0) + 1;
    } catch (e) { console.error(e); R = { quitAt: 'broke' }; }
    if (FRX) FRX.Snd._game = null;
    root.remove(); this.quiet = false; this.fixYardEnd(id);
    if (R.quitAt === 'start' || R.quitAt === 'broke') { G.spendEnergy(-sm.energy); if (R.quitAt === 'broke') this.toast(FW.broke, 'bad'); }
    else if (R.quitAt === 'middle') this.toast(FW.smallHalf);
    else { G.addCash(-parts); const res = FX.smallDone(p, R.q, R.mistakes); if (res) { uk.sfx(res.ok ? 'level' : 'nope'); this.toast(res.ok ? FW.smallFixed(title, res.grade) : FW.smallShort(title, res.grade), res.ok ? 'good' : 'bad', 'house'); } }
    G.save(); this.refresh && this.refresh(); if (after) after(); else if (this.renderHousePanel) this.renderHousePanel();
  };

  // ---------------------------------------------------------------- round 8: Sawyer's eight everyday repairs. Me on one of their cards plays the
  // game in place of the dice: the problem's stage is the game's level, and what comes back (fixed, fixed for now, still broken) is the result
  // (game.js fixPlayed). Bob, Steve and Pete are as they were. Never at Phil's, no shower or toilet at the Baileys' (those keep the old Me)
  const fb1 = P.diyOf, df1 = P.doFix;
  P.diyOf = function (p) { const g = repairFor(p); if (!g) return fb1.call(this, p);      // (Basil) even a disaster can be played
    return { ok: true, cost: FW.smallMe(G.partsCost(p), G.problemCost(p, 'diy')), sub: '' }; };
  P.doFix = function (pid, how, after) { const p = S.problems.find(x => x.id === pid), g = p && how === 'diy' && repairFor(p); if (!g) return df1.call(this, pid, how, after); return this.fixRepair(p, g, after); };
  P.fixRepair = async function (p, g, after) {
    if (this._repairing) return; const id = p.house, parts = G.partsCost(p), energy = G.problemCost(p, 'diy'), title = String(D.game.problems[p.type].title).toLowerCase();
    if (S.cash < parts) { uk.sfx('nope'); return this.toast(say('noParts'), 'bad'); }
    if (!G.spendEnergy(energy)) { uk.sfx('nope'); return this.toast(say('noEnergy'), 'bad'); }
    this._repairing = true; if (this.closeModal) this.closeModal();
    const home = homeNow(this, id), cast = repSpeaker(id, home), house = realKey(id) || 'other', clean = !!F.cleanLot(id) || kidsAtHome(id) || cast.who === 'dez';
    const root = document.createElement('div'); root.id = 'fixroot'; this.app.appendChild(root); this.quiet = true; let R = null, FRX = null;
    try {
      const [FR, GM, WR] = await Promise.all([fixFrame(), import('./fix/' + g + '.js'), import('./fix/words_rep.js')]); await WR.load([g]); FRX = FR;
      if (!WR.openAt(g, house)) throw new Error('not here');
      FR.Snd._game = g; let left = false; try { left = localStorage.getItem('sl_fix_left') === '1'; } catch (e) {}
      const opts = { root, kit: 0, step: 0, seed: (Math.random() * 2 ** 32) >>> 0, level: Math.max(0, Math.min(2, (p.stage || 1) - 1)), left, reduceMotion: uk.still(), sound: !(S.settings && S.settings.sfx === false),
        who: cast.who, look: S.me && S.me.look, sprite: cast.sprite, clean, hour: ((G.hour() % 24) + 24) % 24, season: G.seasonNow(), words: WR.words(g, cast.who, { clean, house }), say: (q, r) => WR.stamp(g, q, r),
        again: false, doneLabel: 'Done', test: this.fixTest || null, shown: shownMemory() };
      if (this.fixTest && this.fixTest.opts) this.fixTest.opts(opts, { p, g, home, cast });
      R = await FR.play(GM, opts);
    } catch (e) { console.error(e); R = { quitAt: 'broke' }; }
    if (FRX) FRX.Snd._game = null;
    root.remove(); this.quiet = false; this._repairing = false;
    if (R.quitAt === 'start' || R.quitAt === 'broke') { G.spendEnergy(-energy); if (R.quitAt === 'broke') this.toast(FW.broke, 'bad'); }
    else if (R.quitAt === 'middle') this.toast(FW.repHalf);
    else {
      const r = G.fixPlayed(p, R.fix);
      if (!r.ok) { uk.sfx('nope'); this.toast(r.why || FW.broke, 'bad'); }
      else { const t = r.result === 'fixed' ? FW.repFixed(title) : r.result === 'soon' ? FW.repSoon(title) : FW.repBroken(title); uk.sfx(r.result === 'broken' ? 'nope' : 'pop'); this.toast(t, r.result === 'broken' ? 'bad' : 'good', 'bolt');
        if (r.thanks && this.house && this.screen === 'house' && this.house.lotId === id) { const q = this.house.people.find(z => z.id === r.thanks.who); if (q) setTimeout(() => this.house.say(q, r.thanks.text), 900); } }
    }
    this.lastRepair = { g, quitAt: R.quitAt || null, fix: R.fix || null, who: cast.who, sprite: cast.sprite || null, home, level: Math.max(0, Math.min(2, (p.stage || 1) - 1)) };
    G.save(); this.refresh && this.refresh(); if (after) after(); else if (this.renderHousePanel) this.renderHousePanel();
  };

  // locked out: the tenant's card says so (Fern)
  const panel = P.renderHousePanel; P.renderHousePanel = function () {
    const r = panel.apply(this, arguments), el = $('housePanel'), id = this.houseId, who = el && id && !this.atHome && FX.on ? FX.lockedOutWho(id) : null; if (!who) return r;
    const ts = G.tenantsIn(id), cards = el.querySelectorAll('.tcard'), c = cards.length === ts.length && cards[ts.indexOf(who)], s = c && c.querySelector('.doing .say'), p = this.house.people.find(q => q.id === who);
    if (s && !(p && p.state === 'held')) s.textContent = FW.lockDoing; return r;
  };
  // the house menu's two buttons
  P.fixMenuHtml = function (id) { if (!FX.on || !G.owned(id) || !FX.isHouse(id)) return ''; const lk = FX.lockoutOf(id);
    const dy = FX.dayOf(id);      // round 9: a day that came up here
    return (lk ? `<div class="btns"><button class="btn red" id="hpLock">${uk.icon('house', 1)}${esc(FW.lockBtn(G.cast(lk.who).name))}</button></div>` : '') + (dy ? `<div class="btns"><button class="btn gold" id="hpDay">${uk.icon('house', 1)}${esc(FW.dayBtn[dy.kind])}</button></div>` : '') + `<div class="btns"><button class="cl-row" id="hpFix"><span class="t">${FW.title}</span><span class="go">&#9654;</span></button><button class="cl-row" id="hpReport"><span class="t">${FW.report}</span><span class="go">&#9654;</span></button></div>`; };
  P.fixMenuWire = function (id) { if ($('hpLock')) $('hpLock').onclick = () => { uk.sfx('pop'); this.openLock(id); }; if ($('hpDay')) $('hpDay').onclick = () => { uk.sfx('pop'); this.openFix(id, 'house'); }; if ($('hpFix')) $('hpFix').onclick = () => { uk.sfx('pop'); this.openFix(id, 'house'); }; if ($('hpReport')) $('hpReport').onclick = () => { uk.sfx('pop'); this.openReport(id); }; };
}

// ---------------------------------------------------------------- the report picture: the house as it looks on the map, at a whole-number
// scale, with the ten grades in two columns and a short line from each to its place on the house
const GCOL = { F: '#d9433d', D: '#e88a2f', C: '#e2b62c', B: '#7bbf3d', A: '#3faa4f', S: '#c8901e', 'S+': '#9b5de5' };
const INK = '#342438';
const SHORT = { heat: 'Heat', bathroom: 'Bath' };
// where each part points on the house, as a share of the picture's width and height
// each side's points run top to bottom in the same order as its badges, so no two lines cross
const AT = { roof: [.3, .2], windows: [.2, .5], bathroom: [.12, .64], outside: [.04, .8], floors: [.3, .97], heat: [.7, .2], wiring: [.9, .42], walls: [.94, .6], kitchen: [.8, .75], yard: [1.06, 1.05] };
const LEFT = ['roof', 'windows', 'bathroom', 'outside', 'floors'], RIGHT = ['heat', 'wiring', 'walls', 'kitchen', 'yard'];
// the house picture's drawn pixels, so each line lands on the house and not on the sky around it
function solidOf(a) { try { const c = document.createElement('canvas'); c.width = a.w; c.height = a.h; const x = c.getContext('2d'); x.drawImage(a.img, a.sx, a.sy, a.w, a.h, 0, 0, a.w, a.h); const d = x.getImageData(0, 0, a.w, a.h).data; return { w: a.w, h: a.h, on: (i, j) => i >= 0 && j >= 0 && i < a.w && j < a.h && d[(j * a.w + i) * 4 + 3] > 200 }; } catch (e) { return null; } }
function nearSolid(S0, px, py) { const i0 = Math.round(px), j0 = Math.round(py); for (let r = 0; r < 40; r++) for (let di = -r; di <= r; di++) for (const dj of [-r, r]) { if (S0.on(i0 + di, j0 + dj)) return [i0 + di, j0 + dj]; if (S0.on(i0 + dj, j0 + di)) return [i0 + dj, j0 + di]; } return null; }
function drawReport(cv, r, id, art) {
  const W = 340, H = 236, dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; cv.style.aspectRatio = W + ' / ' + H;
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingEnabled = false;
  c.fillStyle = '#bfe3f0'; c.fillRect(0, 0, W, H); c.fillStyle = '#8cc46a'; c.fillRect(0, H * .62, W, H * .38);
  const a = art || LK.houseArtNow(id); let box = { x: 100, y: 40, w: 140, h: 120 };
  if (a) { const k = Math.max(1, Math.floor(Math.min(240 / a.w, 196 / a.h))), w = a.w * k, h = a.h * k, x = Math.round((W - w) / 2), y = Math.round(H - 26 - h); box = { x, y, w, h };
    c.drawImage(a.img, a.sx, a.sy, a.w, a.h, x, y, w, h); for (const it of a.loved || []) c.drawImage(it.img, it.sx, it.sy, it.w, it.h, x + it.dx * k, y + it.dy * k, it.w * k, it.h * k);
    box.k = k; box.solid = solidOf(a); }
  const g = {}; for (const p of r.parts) g[p.part] = p.grade;
  c.font = '14px KP, monospace'; c.textBaseline = 'middle';
  const col = (list, left) => { const ps = list.filter(k => g[k]); ps.forEach((k, i) => {
    const y = 22 + i * ((H - 30) / Math.max(1, ps.length)), bw = g[k].length > 1 ? 30 : 24, bx = left ? 8 : W - 8 - bw, [fx, fy] = AT[k];
    let tx = box.x + box.w * fx, ty = Math.min(H - 4, box.y + box.h * fy);
    if (box.solid && k !== 'yard') { const p = nearSolid(box.solid, (tx - box.x) / box.k, (ty - box.y) / box.k); if (p) { tx = box.x + (p[0] + .5) * box.k; ty = box.y + (p[1] + .5) * box.k; } }
    c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(left ? bx + bw : bx, y); c.lineTo(tx, ty); c.stroke(); c.fillStyle = INK; c.fillRect(tx - 3, ty - 3, 6, 6); c.fillStyle = '#fff'; c.fillRect(tx - 1, ty - 1, 2, 2);
    c.fillStyle = INK; c.fillRect(bx - 2, y - 12, bw + 4, 24); c.fillStyle = GCOL[g[k]] || '#888'; c.fillRect(bx, y - 10, bw, 20); c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(g[k], bx + bw / 2, y + 1);
    const label = SHORT[k] || FX.partName(k); c.textAlign = left ? 'left' : 'right'; const lx = left ? bx : bx + bw, ly = y + 21; c.lineWidth = 3; c.strokeStyle = '#fdf3d8'; c.strokeText(label, lx, ly); c.fillStyle = INK; c.fillText(label, lx, ly); }); };
  col(LEFT, true); col(RIGHT, false);
}
export const _speaker = (id, game) => speaker(id, game);   // for the tests
export const _words = (WD, game, who, clean, quiet) => wordsFor(WD, game, who, clean, quiet);   // for the tests
export const _kidsAtHome = id => kidsAtHome(id);   // for the tests
export const _outdoor = (id, game) => outdoorFor(id, game);   // for the tests
