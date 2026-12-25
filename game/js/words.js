// What the game itself says, in one place so it's easy to find and swap (notes/round2/SCREEN_TEXT.md).
// Folksy, a little old-timey, buttons plain. Lines you see every day are lists: say('key') rotates
// through them and never gives the same one twice in a row.
const last = {};
export function say(key, ...args) {
  const v = W[key];
  if (typeof v === 'function') return v(...args);
  if (!Array.isArray(v)) return v;
  if (v.length < 2) return v[0];
  let i;
  do i = Math.floor(Math.random() * v.length); while (i === last[key]);
  // Kelly's own bedtime line comes up most
  if (key === 'outOfEnergy' && Math.random() < 0.45) i = 0;
  last[key] = i;
  return v[i];
}
export const W = {
  // ---- making your character
  makeYou: 'Create your little homie',
  firstHome: 'This is you, but small. You\'ll be walking around your place as this, so choose with your heart.',
  changeLook: 'Fix your face',
  sparkSub: 'you show up in a flash of this. Very dramatic.',
  sparkSet: 'You show up in a flash of this. Very dramatic.',
  browNote: 'The carpet matches the drapes. (Brows and beard use your hair color.)',
  afterShower: 'After the shower (we have to ask)',
  lookingGood: ['Looking good, homie.', 'New you. Same debts.', 'Hot. Weird, but hot.', 'Grandma\'s going to have questions.', 'That\'s a face. You did it.'],
  kitLoading: 'Hang on, finding your pants',
  heldYourself: 'Being held. By yourself. Don\'t think about it.',
  holdHint: 'Tap the floor to walk. Tap your things to use them. Hold yourself to pick yourself up. That\'s real advice.',
  homeLoading: 'Hang on, finding your keys',

  // ---- money and energy
  noCash: ['You\'re broke, boss.', 'Your wallet laughed.', 'That\'s rich-people money.', 'Come back with a job.', 'The wallet says no.'],
  noParts: 'Can\'t afford the tape. That\'s a low point.',
  noEnergy: ['You\'re running on fumes and spite.', 'Your legs said no.', 'Your get-up-and-go got up and went.', 'You couldn\'t lift a sandwich right now.', 'Plumb out of steam.'],
  outOfEnergy: ['You\'re all tuckered out. Go to bed.', 'That\'s all she wrote. Go to bed.', 'Stick a fork in you. Bedtime.', 'You\'re plumb worn out. Go to bed.', 'You\'ve got nothing left. Hit the hay.'],
  rentHint: 'Swipe the rent up into your wallet. Slowly, if you\'re into it.',
  collected: ['Cha-ching.', 'Honest-ish money.', 'Come to boss.', 'Rent\'s due and rent\'s DONE.', 'That ought to cover the light bill.'],
  noRent: 'No rent due',
  inWallet: 'In your wallet (it\'s getting warm)',

  // ---- night and morning
  nightFalls: 'It\'s dark. Nothing good happens now. Bed when you\'re ready.',
  cameWith: 'Came with the place',          // (a piece that was there when you moved in: js/homes.js)
  bedTitle: 'Call it a day?',
  bedSub: 'Tomorrow happens either way.',
  dayDone: d => `Day ${d}: survived`,
  sleepy: ['You sleep like a landlord.', 'You dream about gutters.', 'Grandma\'s basement creaks. You sleep anyway.', 'You count tenants instead of sheep.', 'Somewhere, a faucet drips. Not your problem till morning.',
    'You dream you\'re late on YOUR rent.', 'Grandma snores in a different key tonight.', 'You fall asleep mid-invoice.'],

  sleepyAway: ['You sleep like a landlord.', 'You dream about gutters.', 'You count tenants instead of sheep.', 'You dream you\'re late on YOUR rent.', 'You fall asleep mid-invoice.', 'You dream Grandma\'s hollering that supper\'s ready.', 'You get up to check the door. It\'s locked. You get up and check it again.', 'You wake up once and can\'t think which side the wall\'s on.'],      // (in a place of your own)

  // ---- houses and tenants
  emptyComes: 'Nobody lives here. Somebody left one sock. List it once it\'s yours.',
  emptyList: 'Nobody lives here. Somebody left one sock.',
  pickRent: 'Pick a weekly rent. Low: more people want it, and the town likes you. Greedy: fewer people, and they\'ll remember.',
  noApps: 'Crickets. Actual crickets. New people come by every morning.',
  tapApps: 'Tap somebody. Judge them.',
  applicants: 'People who want to live here, on purpose',
  goodNews: 'The good news:',
  redFlag: 'The red flag:',
  passed: n => `You passed on ${n}. ${n} will be fine. ${n} is always fine.`,
  tooSlow: 'Too slow. They found a place with a working door.',
  existing: 'Existing',
  notForSale: a => `${a} · Not for sale. You can look. Don't lick it.`,
  shopLocked: () => 'Locked. The owner\'s inside pretending not to be.',
  tooTiredTour: 'You\'re too tired to snoop. (Touring costs 1 energy.)',
  holdToBuy: 'Hold the button to buy. Really hold it. Commit.',
  bought: a => `${a} is yours. So are its problems.`,
  ownNothing: 'You own nothing. Very humble.',

  // ---- phone, crew, businesses
  noTexts: 'No texts. Enjoy it. It never lasts.',
  crewNothing: 'Nothing\'s broken. Say that quietly.',
  diyGood: ['Fixed it yourself. Mostly with tape. It works.', 'It\'s fixed. It looks worse, but it\'s fixed.', 'You did that. With those hands. Wow.'],
  dinerClosed: 'Closed. Somebody ate the sign.',

  // ---- you
  levelNames: ['', 'Somebody With Keys', 'Owns a Plunger', 'Has a Clipboard Now', 'Knows a Guy', 'Is Who People Know', 'Kind of a Big Deal on Dogwood', 'Has People for That', 'Slumlord, Special',
    'Property Baron', 'Business Mogul', 'Real Estate Tycoon', 'City Magnate', 'Empire Kingpin', 'Owns the Whole Damn City'],   // 9 to 14 (Fern)
  netWorth: m => `Net worth: ${m}`, pagesTitle: 'Front pages', pageHang: 'Hang it on your wall', pageUp: 'Up on your wall', pageName: 'Front page', pageKept: 'A front page', pageNoWall: "No bare wall left. It's in your box: drag it up where you want it.", pageNoWords: 'LANDLORD IN THE NEWS',
  bossYes: 'Hire her', bossMore: st => `Give her ${st}`, bossCard: 'Looks after streets', bossKeeps: (n, c) => `${n} ${n === 1 ? 'house' : 'houses'} · ${c ? `keeps about ${c} a week` : 'nobody renting yet'}`, bossGo: 'Let her go', bossSure: 'Take every street back?', bossBack: 'Take it back', bossBackSure: st => `Take ${st} back?`, bossOnIt: 'Estelle\'s on it', bossNever: 'Collects the rent, does the repairs and keeps the yards up. You pay for parts. Furnaces, roofs, chimneys and disasters stay yours.', bossFull: 'Three streets is all she can do.', bossNone: 'You need three houses on a street to give her another.',
  bossRent: (sum, st, cut) => `Estelle collected ${sum} on ${st} and kept ${cut}.`, bossFixed: (t, a, c) => `Estelle fixed it: ${t} at ${a}. Parts were ${c}.`, bossNoParts: (t, a, c) => `Estelle needs ${c} for parts: ${t} at ${a}.`,
  // credit (Fern): the applicant's card, deposits, your own score
  crCheck: 'Check their credit', crCall: 'Call their old landlord', crFree: 'free', crFile: 'Credit file', crOld: 'Old landlord', crOk: 'Okay',
  depHead: 'Ask for a deposit? You hold it till they move out.', depWeeks: ['None', '1 week', '2 weeks'], depScares: (word, w) => (word ? 'Word got around that you keep deposits. A lot of people will say no.' : w > 1 ? 'Two weeks scares some people off.' : 'Most people are fine with a week.'), depNo: n => `${n} said no thanks to the deposit`,
  depBack: m => `Give all ${m} back`, depFair: (c, r) => `Take ${c} for cleaning, give ${r} back`, depFairAll: c => `Take ${c} for the cleaning`, depAllGone: (who, c) => `${who}'s ${c} deposit went to the cleaning.`, depKeep: m => `Keep all ${m}`,
  depSold: (who, m, a) => `${who} stayed on at ${a}, so the ${m} deposit went to the new owner.`, picky: (who, a) => `${who} hoped ${a} would be nicer. It's a bit run-down.`, stepBy: n => `${n} stopped you out front.`,
  bankScore: n => `Your score with us is ${n}.`, myScore: n => `Score at Purvis Savings: ${n}`, tagScore: n => `Credit ${n}`, tagDep: m => `Deposit ${m}`,
  bankYes: 'Borrow it', bankNo: 'Not now', granYes: 'Let her cover it', granSell: a => `Put ${a} up for sale`, granFirst: 'Not till Grandma\'s paid back',
  bankTook: (p, left) => `The bank took ${p}. ${left} to go.`, bankTookLast: p => `The bank took the last ${p}. You're paid up.`, bankDue: p => `The bank's ${p} is due today. It goes out the minute you have it.`, bankMissed: p => `The bank's ${p} didn't go through. You've got a week.`,
  granTook: (c, left) => `${c} of that went to Grandma. ${left} to go.`, granTookLast: c => `The last ${c} went to Grandma.`, oweBank: (left, p) => `You owe Purvis Savings ${left}: ${p} every Monday`, oweGran: left => `You owe Grandma ${left}: a quarter of your rent goes to her`,
  codeAsk: 'Got a code?', codeGo: 'Try it',
  noMarks: 'Nothing yet. The night is young.',
  deciding: 'The town is still deciding what you are.',

  // ---- settings
  voicesSub: 'Everybody mumbles in tuba, sax and so on',
  sfxSub: 'Taps, coins, doors, footsteps, the fix-up games',
  // the sound sliders (Kip)
  volTitle: 'Sound',
  volAll: 'Everything',
  volMusic: 'Music',
  volSfx: 'Sound effects',
  volVoices: 'Voices',
  volAmb: 'Outside and hums',
  volAmbSub: 'Rain, wind, birds, traffic, the fridge humming',
  volOff: 'Off',
  volBack: 'Put it back',
  volBackSub: 'All the sound, how it started',
  // buying a business (Kip 2026-12-23): the plain line under the owner's words while your rent's short, and the Business menu (one row each)
  bizNeeds: (need, have) => `Needs ${need} a week in rent. You're at ${have}.`,
  bizForSale: 'For sale',
  bizWho: (shift, names) => `${shift}: ${names}`,
  bizNobody: 'nobody yet',
  bizYest: m => `Yesterday: ${m} for you`,
  bizYestDown: m => `Yesterday: down ${m}`,
  bizShut: 'Shut today. Not enough for wages.',
  bizDark: shift => `${shift} stay dark until somebody works them.`,   // a shift nobody works, in the business's menu (shift: Mornings / Evenings)
  bizHireRow: 'Hire',                     // the small button on a Business menu row while a shift has nobody
  bizGo: name => `Go to ${name}`,           // on the owner's text thread (own.buy.short, else the name)
  buzzSub: 'A little jiggle when you tap (Android)',
  /*[full*/nuditySub: 'Off puts little squares over folks. It\'s just a towel under there.',/*full]*/ cussingSub: 'Off puts little squares over the word. You\'ll know which one.',
  motionSub: 'Everything calms down',
  notesTitle: 'Your notebook',
  notesSub: 'Tell us what stinks. We\'ll know what day and screen you were on.',
  notesButton: 'Write a note',
  notesSaved: 'Got it. Thank you.', notesHint: 'What felt good? What felt off?', notesClose: 'Close', notesSave: 'Save note',
  resetTitle: 'Burn it all down?',
  resetSub: 'Your save is wiped and it\'s Day 1 again. This can\'t be undone. Your notes survive the fire.',
  aboutLine: 'SlumLord Special 2.0 · Dogwood Street.',

  // ---- the new screens (Kip, same voice)
  crewBroken: n => `Broken (${n})`,
  crewJobs: n => `Odd jobs (${n})`,
  crewAvailable: 'Available',
  crewLockedPete: 'Takes 2 days to get here, but he fixes it right and does a little extra. Opens at Level 2.',
  crewBob: 'Comes today, and he\'s cheap. He\'s a little rough with things, and some of his fixes don\'t hold.',
  crewSteve: 'Comes tomorrow and costs the most, but once he\'s fixed it, it stays fixed.',
  crewPete: 'Comes in 2 days and costs less than Steve, and he oils all the hinges while he\'s there.',
  jobsNone: 'There aren\'t any want ads today. Have a look in tomorrow\'s paper.',
  jobsNight: 'It\'s too late to go knocking on doors. The want ads will still be there in the morning.',
  bagEmpty: 'There\'s nothing in your bag but an old receipt.',
  bagWhere: 'Gifts come from Baek\'s Corner Mart and Vinny\'s Pawn on Main Street.',
  stepNone: 'There\'s nothing on your step today. Somebody straightened the welcome mat, though.',
  waitDone: ['You lean on a fence from {a} to {b}.', 'You watch a squirrel from {a} to {b}.', 'You sit on the curb from {a} to {b}, and two people ask if you\'re OK.', 'You wait around until {b}.', 'You walk to the corner and back a few times, and now it\'s {b}.'],
  levelNext: (n, need) => `${need} more XP to Level ${n}`,
  levelMax: 'Top of the heap, for now. More streets are on the way.',
  listCap: (n, next) => `You can only keep ${n} empty house${n > 1 ? 's' : ''} listed at a time.${next ? ' ' + next : ''} Fill or unlist ${n > 1 ? 'one of the others' : 'the other one'} first.`,
  oneListing: 'One listing at a time, boss.'
};
