// How the made-up tenants TEXT (never how they talk). A finished text goes in, the way this person's thumbs would send it comes out.
// Same person + same text = same result. The six main people and the hand-written households are never touched.
//   typed(bubbles, person, {level, keep})   just the typing
//   receive(ev, person, S, ctx)             call ONCE as a text arrives. Gives back the event to show and to save
//   settle(reply, ev, S)                    call after the player taps a reply: queues the retry, or what the thumbs up led to
//   garbledFor(person, S, open)             now and then: one of the hand-written unreadable texts instead of an everyday one
import { PM, dial, dice, pick, hash, fillIn, isCleanHouse, cleanLine } from './peoplemaker.js';

export const SIX = new Set(['dot', 'gerald', 'grandma', 'roni', 'lonnie', 'feather']);
// id: [name, what the card says about their texting]
export const STYLES = {
  fine: ['Types fine', 'Texts like anybody would.'], fat_thumbs: ['Fat thumbs', 'Hits the wrong key a lot.'], wrong_fix: ['Corrects it, wrong', "Fixes typos. The fix usually isn't right either."], caps: ['ALL CAPS', 'Types in capitals. Not mad about anything.'],
  no_punct: ['No punctuation ever', 'No commas, no periods, you have to work it out.'], one_word: ['One word per text', 'Sends one sentence as a bunch of texts.'], dictation: ['Talks to the phone', "Talks into the phone and doesn't check it."], autocorrect: ['Autocorrect victim', "The phone changes words and they don't notice."],
  trails: ['Trails off...', "Doesn't really end a text..."], emoji: ['Emoji for everything', 'Puts an emoji after about every word.'], signs: ['Signs every text', 'Signs their name on every text.'], formal: ['Writes a formal letter', 'Writes a text like a letter to the bank.'],
  no_vowels: ['Drops vowels', 'Leaves the vowels out to save time.'], flip_phone: ['Old flip phone', 'Still has the flip phone. Writes u for you.'], twice: ['Sends it twice', 'Everything comes through twice.'], half: ['Sends half first', 'Hits send before they finish.'],
  random_caps: ['Random Capitals', 'Capitalizes whatever Word they feel like.'], quotes: ['"Quotes" things', 'Puts "quotes" around the wrong words.'], lol: ['lol after bad news', 'Says lol after bad news.'], comma_space: ['Space before commas', 'Puts the space before the comma , like this.'],
  period_words: ['Period. After. Every. Word.', 'Puts a period after every word, for a while.'], wrong_person: ['Texts the wrong person', 'Half their texts were meant for somebody else.'], pocket: ['Pocket texter', "Doesn't lock the phone before sitting on it."], three_days: ['Answers from days ago', 'Answers something you said days ago, then says what they want.'],
  notes: ['Leaves notes', "Doesn't own a phone. Leaves a note under your door."]
};

// ---------------------------------------------------------------- the small words of bad typing
const NEAR = { q: 'wa', w: 'qes', e: 'wrd', r: 'etf', t: 'ryg', y: 'tuh', u: 'yij', i: 'uok', o: 'ipl', p: 'ol', a: 'sqz', s: 'adw', d: 'sfe', f: 'dgr', g: 'fht', h: 'gjy', j: 'hku', k: 'jli', l: 'kop', z: 'xas', x: 'zcs', c: 'xvd', v: 'cbf', b: 'vng', n: 'bmh', m: 'nkj' };
const W = s => Object.fromEntries(s.split('|').map(x => x.split('=')));
const AUTO = W('kitchen=kitten|shower=flower|couch=coach|sorry=sari|dinner=diner|morning=mourning|fixed=foxed|bed=bread|house=horse|landlord=landfill|neighbor=nectar|door=donor|please=pleats|thanks=tanks|water=waiter|noise=nose|night=knight|lamp=llama|floor=flour|table=tablet|soup=soap|cat=cart|dog=dig|keys=kids|light=lift|wall=walnut|room=rum|phone=prawn|coffee=coffin|work=pork|meeting=meatball|boss=bass|friend=fried|window=widow|chair=choir|paint=pint|plants=pants|bucket=biscuit|garden=gander|sleep=sheep|worried=married|ready=reedy|quick=quack|great=goat|good=goof|love=glove|car=card|street=stream|people=purple|money=monkey|letter=lettuce|party=pastry|bread=beard|cheese=chess|today=toad|again=against|heard=herd|think=thank|something=soaring|fridge=fringe|oven=raven|towel=trowel|broken=broccoli|weird=wired|quiet=quilt|hello=jello|really=rally|smell=small|early=curly|late=latte|week=weed|small=snail');
const MISHEAR = W("kitchen=kit chin|landlord=lamb lord|house=how's|neighbor=nay burr|sorry=sar tree|water=what are|really=rilly|window=win dough|morning=more ning|coffee=cough he|something=some thing|because=bee cause|again=a gain|understand=under sand|tomorrow=two marrow|tonight=two knight|people=pea pull|ceiling=sealing|already=all ready|excuse=eggs cues|person=purse sun|question=quest chin|minute=mini it|important=imported ant|forgot=four got|believe=bee leaf|anyway=any whey|hello=yellow|night=knight|week=weak|here=hear|hear=here|there=their|know=no|new=knew|right=write|wait=weight|too=two|for=four|see=sea|one=won|would=wood|sun=son|mail=male|meet=meat|piece=peace|hole=whole|stairs=stares|bear=bare|our=hour|be=bee|need=kneed|seen=scene|heard=herd|made=maid|time=thyme|fair=fare|wear=where|floor=flaw|door=daw|sink=zinc|bathroom=bath rum|dinner=thinner|lease=leash|paint=pained|noise=boys|quiet=choir it|sleep=slip");
const EMO = W('toilet=🚽|shower=🚿|bath=🛁|tub=🛁|cat=🐈|dog=🐕|house=🏠|home=🏠|door=🚪|key=🔑|keys=🔑|bed=🛏️|couch=🛋️|food=🍽️|coffee=☕|water=💧|fire=🔥|money=💸|car=🚗|truck=🚚|bus=🚌|sun=☀️|rain=🌧️|snow=❄️|cold=🥶|hot=🥵|night=🌙|morning=🌅|sleep=😴|love=❤️|sad=😢|happy=😀|eye=👁️|eyes=👀|phone=📱|tv=📺|window=🪟|fridge=🧊|stove=🍳|sink=🚰|plant=🪴|plants=🪴|music=🎶|party=🎉|cake=🎂|pizza=🍕|soup=🍲|egg=🥚|eggs=🥚|bread=🍞|cheese=🧀|beer=🍺|boss=👔|work=💼|letter=✉️|mail=📬|book=📖|clock=⏰|time=⏰|hat=🎩|shoes=👟|bird=🐦|duck=🦆|raccoon=🦝|mouse=🐭|bug=🐛|bee=🐝|horse=🐴|fish=🐟|tree=🌳|flower=🌸|flowers=💐|walk=🚶|run=🏃|dance=💃|sing=🎤|win=🏆|won=🏆|list=📋|idea=💡|light=💡|lamp=💡|box=📦|boxes=📦|trash=🗑️|paint=🎨|hammer=🔨|neighbor=🧍|landlord=🫵|sign=✍️|garden=🌱|gift=🎁|ghost=👻|noise=🔊|quiet=🤫|think=🤔|sorry=🙏|thanks=🙏|yes=👍|no=👎|okay=👌|great=👍|ladder=🪜|stairs=🪜|bucket=🪣|soap=🧼|towel=🧻|chair=🪑|mirror=🪞|teeth=🦷|heart=❤️|star=⭐|ball=⚽|game=🎲|cards=🃏|train=🚂|boat=⛵|kitchen=🍳|bathroom=🛁|banana=🍌|pickle=🥒|pickles=🥒|pie=🥧|meat=🥩|bacon=🥓|toast=🍞|king=👑|queen=👑|robot=🤖|spider=🕷️');
const FLIP = W("you=u|are=r|to=2|too=2|for=4|see=c|later=l8r|great=gr8|be=b|before=b4|tonight=2nite|tomorrow=2moro|today=2day|people=ppl|because=cuz|please=plz|thanks=thx|thank=thx|okay=k|and=n|the=da|what=wut|with=w/|without=w/o|your=ur|you're=ur|message=msg|text=txt|night=nite|love=luv|wait=w8|late=l8|hate=h8|someone=sum1|anyone=ne1|anything=nething|why=y|have=hav|about=bout|know=kno|really=rly|good=gd|back=bk|right=rite|just=jus|sorry=sry|something=sumthin|going=goin|never=nvr|ever=evr|been=bn|from=frm|house=hse|would=wud|should=shud|could=cud");
const T9 = W('home=good|good=gone|of=me|me=of|book=cool|cool=book|on=no|if=he|he=if|in=go|go=in|red=see|cat=act|door=foot|food=done|kiss=lips|lips=kiss|note=move|move=note|ship=rich|soup=pour|now=mow|like=kids|them=then|then=them|ball=call|call=ball|case=base|night=might|right=sight|some=roof|same=pane|pub=sub|bed=add|cup=bus|car=bar|dog=fog|eat=fat');
const GRAND = W('is=is presently|broken=no longer among the working|toilet=porcelain fixture|cat=feline associate|dog=canine associate|house=residence|home=residence|door=entryway|bed=place of rest|couch=upholstered settlement|food=provisions|want=humbly desire|need=urgently require|think=believe|said=did declare|told=did inform|please=I implore you|sorry=deeply contrite|neighbor=adjoining resident|big=considerable|small=modest|loud=vigorous|bad=regrettable|good=satisfactory|money=funds|phone=telephone|car=conveyance|today=on this day|here=upon the premises|get=procure|got=came to possess|ate=consumed|saw=did witness|know=understand|thing=article|water=aqueous matter|hot=heated|cold=unheated|noise=disturbance|window=glazed aperture');
const NOTE = { wrong: ["Mom it's fine. I ate a vegetable.", 'did you get the ham or do I get the ham', 'did Gary ever bring the ladder back', "I'm outside. Which one is the blue door?", "Happy birthday!! Can't believe you're forty-six", 'no the OTHER cousin', 'Can you bring my good pants to the meeting', 'I never said that about your chili', 'hi is the couch still for sale', "tell him I'm not dancing with him again, my foot still hurts", 'he is standing right behind me so act normal', 'one large, half olives, and tell him it was me'],
  oops: ['sorry. wrong person', "That wasn't for you.", 'ignore that one', 'Whoops. That was for my cousin.', 'wrong chat!!', "Please forget you saw that. Here's yours:"],
  pocket: ['fgjjjjjk', 'l;;;;;;;p', 'mmmmmmmmmmn 7', 'bbbbbbbbvvc  c', 'okokokokokokkk', 'aaaaaaaasdf', '55555r', 'qqqw   w', 'yyyyyyyyyyu8'], butt: ['pocket. sorry', 'sorry I had it in my back pocket', 'sorry I sat down', 'ignore that, that was my coat', 'I was at the store, sorry'],
  old: ['Yes. The blue one.', 'No, I ate already.', 'About forty, I think. I lost count.', "Ha! That's a good one.", 'Tuna, please.', "Can't. I'll be asleep by then.", 'Sure, but only the left half.', "Medium, I think, but get the large."], oldx: ['(that was about the thing you asked days ago)', 'Sorry, just saw your last one.', '(answering your old text first)', "I'm catching up. Now:"],
  lol: ['lol', 'lol', 'haha', 'lolll', 'lol anyway', 'LOL'], again: ['i SAID', 'ok ill type slower', 'one sec. other thumb', 'hang on. taking the phone out of the bag', 'trying again', 'ugh. this phone'], plain: ['ok. two hands this time.', 'Fine. Sitting down to type this.', "I've borrowed a better phone.", 'I asked the neighbor to type it:'],
  thumbs: ['GREAT. thank you', 'oh wow. ok!!', 'really?? ok!', 'perfect. I\'ll tell them you said yes'], later: ['So. You gave me a thumbs up. For the record, it said:', 'Since you agreed to it, here it is again, typed properly:', 'I read back what I sent you. What I MEANT was:'], noise: ['no. down. DOWN', 'not you. the phone', 'send. SEND. how do I', 'hang on theres a bus'] };

// ---------------------------------------------------------------- what must stay readable: numbers, money, fill-ins, addresses and the broken thing
const THING = { cold_shower: ['shower', 'water', 'hot', 'cold'], drip_faucet: ['faucet', 'tap', 'sink', 'drip', 'dripping'], clog_toilet: ['toilet', 'clogged', 'plunger'], dead_burner: ['burner', 'stove'], fridge_hum: ['fridge', 'humming'], drafty_window: ['window', 'draft', 'drafty'], tv_fritz: ['tv', 'television'], sticky_door: ['door', 'sticking', 'stuck'] ,
  // the thirteen (Moss, cards13.json thing_words): words a scrambled text keeps
  alarm_chirp: ['smoke', 'alarm', 'alarms', 'chirp', 'chirping', 'chirps', 'battery'], ac_dead: ['air', 'conditioner', 'ac', 'acs', 'cooler'], no_heat: ['heat', 'heats', 'heating', 'furnace', 'thermostat', 'radiators'], leaky_ducts: ['duct', 'ducts', 'vent', 'vents', 'whistling', 'whistle', 'whistles'], dish_suds: ['dishwasher', 'dishwashers', 'dish', 'washer', 'foam', 'foaming', 'soap', 'bubbles'], washer_drain: ['washer', 'washers', 'washing', 'drain'], jammed_disposal: ['disposal', 'disposals', 'sink', 'sinks', 'spoon'], roaches: ['roach', 'roaches', 'cockroach', 'cockroaches'], mice: ['mouse', 'mice', 'wall'], wasp_nest: ['wasp', 'wasps', 'nest', 'nests'], garage_door: ['garage', 'door', 'doors'], frozen_pipe: ['pipe', 'pipes', 'frozen', 'froze', 'water', 'tap', 'faucet'], chimney_loose: ['chimney', 'chimneys', 'brick', 'bricks'] };
const FIXED = /[{}$\d]|^(rent|lease)\W*$/i;
const words = s => s.split(/(\s+)/);
const core = w => w.match(/^([^A-Za-z']*)([A-Za-z']+)(.*)$/s);
function mapW(s, keep, f) { return words(s).map(w => { if (!w.trim()) return w; const c = core(w); if (FIXED.test(w) || !c || keep.has(c[2].toLowerCase())) return w; const v = f(c[2]); return v == null ? w : c[1] + v + c[3]; }).join(''); }
const like = (v, w) => (w.length > 1 && w === w.toUpperCase() ? v.toUpperCase() : /^[A-Z]/.test(w) ? v[0].toUpperCase() + v.slice(1) : v);
const swapBy = (dict, r, odds) => w => { const k = w.toLowerCase(), v = Object.prototype.hasOwnProperty.call(dict, k) ? dict[k] : null; return v && r() < odds ? like(v, w) : null; };
function slip(w, r, n = 1) { // n little accidents inside one word; the first letter always survives
  const a = w.split('');
  for (let k = 0; k < n && a.length > 2; k++) { const i = 1 + Math.floor(r() * (a.length - 1)), c = a[i].toLowerCase(), x = r(); if (!NEAR[c]) continue;
    if (x < .55) a[i] = NEAR[c][Math.floor(r() * NEAR[c].length)]; else if (x < .75 && i < a.length - 1) [a[i], a[i + 1]] = [a[i + 1], a[i]]; else if (x < .88 && a.length > 3) a.splice(i, 1); else a.splice(i, 0, a[i]); }
  return a.join('');
}
// all the way gone: two or three accidents a word, spaces lost
function mash(s, r, keep, hard = 1) {
  if (s.length > 110) hard *= .75;                                           // a long one is hard enough to read already
  const t = mapW(s.toLowerCase().replace(/['’]/g, ''), keep, w => (w.length < 3 ? null : r() < .82 * hard ? slip(w, r, w.length > 6 ? 3 : w.length > 4 ? 2 : 1) : null));
  return t.replace(/ /g, () => (r() < .16 * hard ? '' : ' ')).replace(/[.,!?]/g, m => (r() < .7 ? '' : m));
}
const parts = s => s.match(/[^.!?…]+[.!?…]*["')\]]*\s*/g) || [s];
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n).join(' ')); return o; };
const atMost = (a, n) => (a.length <= n ? a : a.slice(0, n - 1).concat(a.slice(n - 1).join(' ')));
// a person who types the hard way gets tired: the first n words get the treatment, the rest is typed any old way
const tire = (s, n, f) => { const w = s.split(' '); return w.length <= n + 4 ? f(s) : f(w.slice(0, n).join(' ')) + ' ' + w.slice(n).join(' '); };
const cut = s => { const p = parts(s); return p.length > 1 ? p[0].trim() : s.split(' ').slice(0, 9).join(' '); };       // the first sentence, or the start of it
const up = s => s.replace(/\{\w+\}|[^{}]+/g, m => (m[0] === '{' ? m : m.toUpperCase()));
const REAL = 'banana puddle trumpet carpet sandal pigeon mustard helmet curtain bucket walnut gravel hammock teapot spatula parsnip saddle goblet turnip pocket candle lantern biscuit marble whistle blanket cabbage sticker velvet orchestra flannel dolphin engine lobster yogurt igloo ankle jacket kettle noodle rhubarb umpire'.split(' ');
function near(w, r) { const c = REAL.filter(x => x[0] === w[0].toLowerCase()); return like(pick(r, c.length ? c : REAL), w); }

// each: (bubbles, dice, level, keep, name) -> bubbles. Level 0 is a hint of it, 1 and 2 are always readable, 3 maybe not
const DO = {
  fine: b => b,
  fat_thumbs: (b, r, L, K) => (L === 3 ? b.map(s => mash(s, r, K)) : b.map(s => mapW(s, K, w => (w.length > 3 && r() < [.06, .16, .34][L] ? slip(w, r) : null)))),
  wrong_fix: (b, r, L, K) => { const o = []; let left = L >= 2 ? 2 : 1;
    b.forEach((s, bi) => { const c = words(s).filter((w, i) => /^[A-Za-z]{4,}[.,!?]*$/.test(w) && !K.has(w.toLowerCase().replace(/\W/g, '')) && !FIXED.test(w)), m = x => (L === 3 ? mash(x, r, K, .8) : x);
      if (!left || !c.length || (bi < b.length - 1 && r() < .3)) { o.push(m(s)); return; } left--;
      const w = pick(r, c), q = w.replace(/\W/g, ''); let a = slip(q, r), z = slip(q, r, 2); if (a === q) a = q.slice(0, -1); if (z === a || z === q) z = q + q[q.length - 1];
      o.push(m(s.replace(w, w.replace(q, a)))); o.push('*' + z.toLowerCase());
      if (L >= 2) o.push(L === 3 ? '*' + slip(z, r, 2).toLowerCase() : r() < .5 ? '*you know what I mean' : '*' + slip(q, r).toLowerCase()); if (L === 3) o.push('*forget it'); });
    return o; },
  caps: (b, r, L, K) => b.map(s => { let t = L === 2 ? mapW(s, K, w => (w.length > 3 && r() < .15 ? slip(w, r) : null)) : L === 3 ? mash(s, r, K, .9) : s; t = up(t); return L && r() < .5 ? t.replace(/[.]$/, '!!') : t; }),
  no_punct: (b, r, L, K) => { let a = b.map(s => s.toLowerCase().replace(/([a-z])['’]([a-z])/g, L ? '$1$2' : "$1'$2").replace(/["()]/g, '').replace(/\s*[—–]\s*/g, ' ').replace(/[.,;:!?…]+(?=\s|$)/g, '')); if (L >= 2) a = [a.join(' ')]; if (L === 3) a = [a[0].split(' ').map(w => (FIXED.test(w) ? ' ' + w + ' ' : (r() < .45 ? '' : ' ') + (w.length > 5 && !K.has(w) && r() < .4 ? slip(w, r) : w))).join('')]; return a; },
  one_word: (b, r, L, K) => { // a few single words, then they get sick of it and send the rest in one go
    const w = b.join(' ').split(/\s+/), low = x => (/\{/.test(x) ? x : x.toLowerCase()); if (L === 0) return atMost(b.flatMap(s => parts(s)), 5);
    if (w.length <= 7) return L === 1 ? chunk(w, 2) : w.map(low);
    const n = L === 1 ? 2 : 4 + Math.floor(r() * 3), size = L === 1 ? 3 : 1, first = chunk(w.slice(0, n * size), size), rest = w.slice(n * size).join(' ');
    if (L < 3) return first.map(low).concat(pick(r, L === 1 ? [[]] : [[], [], 'hang on', 'ok this is taking forever']), rest);
    for (let i = 0; i < first.length - 1; i++) if (r() < .55) [first[i], first[i + 1]] = [first[i + 1], first[i]]; const z = rest.split(' '), h = Math.floor(z.length / 2); return first.map(low).concat(mash(z.slice(h).join(' '), r, K, .8), mash(z.slice(0, h).join(' '), r, K)); },
  dictation: (b, r, L, K) => { let a = b.map(s => mapW(s, K, swapBy(MISHEAR, r, [.1, .3, .5, .95][L]))); if (L) a = a.map(s => s.replace(/\?/g, ' question mark').replace(/,/g, () => (r() < .4 * L ? ' comma' : '')).replace(/\.(?=\s|$)/g, () => (r() < .3 * L ? ' period' : ''))); if (L >= 2) a = a.map(s => s.toLowerCase()); if (L === 3) a = a.map(s => mapW(s, K, w => (w.length > 3 && r() < .45 ? near(w, r) : w.length > 5 && r() < .5 ? w.slice(0, 3) + ' ' + w.slice(3) : null))); if (L >= 2) a.push(pick(r, NOTE.noise)); return a; },
  autocorrect: (b, r, L, K) => { let left = [1, 2, 4, 14][L]; const a = b.map(s => mapW(s, K, w => { const v = AUTO[w.toLowerCase()]; if (!v || left <= 0 || r() < .15) return null; left--; return like(v, w); })); return L === 3 ? a.map(s => mapW(s, K, w => (w.length > 4 && r() < .5 ? near(w, r) : null))) : a; },
  trails: (b, r, L, K) => { let a = b.map(s => s.replace(/[.](?=\s|$)/g, '...')); if (L === 2) a = a.map(s => { const w = s.split(' '), z = w[w.length - 1]; return w.length > 7 && r() < .6 && !FIXED.test(z) && !K.has(z.toLowerCase().replace(/\W/g, '')) ? w.slice(0, -1).join(' ').replace(/[.,!?]+$/, '') + '...' : s; });
    if (L === 3) a = b.map(s => parts(s).map(x => { const w = x.trim().split(' '), n = Math.max(1, Math.ceil(w.length * .4)); return w.slice(0, n).concat(w.slice(n).filter(y => FIXED.test(y))).join(' ').replace(/[.,!?]+$/, '') + '...'; }).join(' ')); return a; },
  emoji: (b, r, L, K) => { const E = w => EMO[w.toLowerCase()] || EMO[w.toLowerCase().replace(/s$/, '')]; let n = 0; const a = b.map(s => words(s).map(w => { const c = core(w); if (!c || FIXED.test(w)) return w; const e = E(c[2]); if (!e || r() > [.4, .7, 1, 1][L] || (L < 3 && n >= [1, 3, 6][L])) return w; n++; return L >= 2 && !K.has(c[2].toLowerCase()) ? c[1] + e + c[3] : w + ' ' + e; }).join(''));
    if (L === 3) return a.map(s => s.split(' ').filter(w => /\p{Extended_Pictographic}/u.test(w) || FIXED.test(w) || (w.length > 3 && r() < .5)).join(' ') || pick(r, ['😶', '🫠', '👀']) + pick(r, ['📦', '🌀', '🙃'])).concat(r() < .5 ? ['❓❓'] : []); if (!n || L) a[a.length - 1] += ' ' + pick(r, ['😅', '🙏', '🫠', '✨', '😬', '🤷', '👀']); return a; },
  signs: (b, r, L, K, n) => { const me = n.me, sig = pick(r, L ? ['Sincerely, ' + me, '- ' + me + ' (from the house)', 'Your tenant, ' + me, 'Regards, ' + n.full, me + ', over and out'] : ['- ' + me, me, '- ' + me[0]]); if (L < 2) return b.slice(0, -1).concat(b[b.length - 1] + ' ' + sig); if (L === 2) return b.map(s => s + ' - ' + me).concat('P.S. This is ' + me + '.'); return b.map(s => mash(s, r, K, .9) + ' -' + slip(me + 'e', r)).concat('Sent by ' + n.full + '. Hello'); },
  formal: (b, r, L, K, n) => { const hi = pick(r, ['Dear Landlord,', 'To whom it may concern,', 'Dear Sir or Madam,', 'Esteemed Landlord,']), bye = pick(r, ['Yours faithfully,', 'I remain, as ever,', 'With warm regards,', 'Respectfully yours,']) + ' ' + n.full; if (L === 0) return [hi].concat(b); const neat = s => s.replace(/(^|[.?!] +)([a-z])/g, (m, x, y) => x + y.toUpperCase()).replace(/\bi\b/g, 'I').replace(/([a-z0-9])$/, '$1.'), a = b.map(s => neat(L >= 2 ? mapW(s, K, swapBy(GRAND, r, L === 3 ? 1 : .6)) : s));
    if (L === 3) return ['RE: The Matter At Hand', hi + ' Further to the foregoing, and notwithstanding same,'].concat(a.map(s => mapW(s, K, w => (w.length > 5 && r() < .5 ? pick(r, ['aforementioned', 'heretofore', 'the undersigned', 'said article', 'pursuant']) : null))), bye); return [hi].concat(a, bye); },
  no_vowels: (b, r, L, K) => { const f = (w, min) => (w.length < min ? null : w[0] + w.slice(1).replace(/[aeiou]/gi, '')); let left = [3, 9, 16, 99][L];
    const a = b.map(s => mapW(L === 3 ? s.toLowerCase().replace(/['’]/g, '') : s, K, w => { if (left <= 0) return null; const v = f(w, L === 3 ? 3 : L === 2 ? 4 : 5); if (!v || v === w || (L < 2 && r() < .3)) return null; left--; return v; })); return L === 3 ? a.map(s => s.replace(/ /g, () => (r() < .35 ? '' : ' '))) : a; },
  flip_phone: (b, r, L, K) => { let a = b.map(s => mapW(s, K, swapBy(FLIP, r, [.35, .7, 1, 1][L]))); if (L) a = a.map(s => s.toLowerCase()); if (L === 3) a = a.map(s => mapW(mapW(s, K, swapBy(T9, r, .9)), K, w => (w.length > 3 && r() < .85 ? w[0] + w.slice(1).replace(/[aeiou]/g, '') : null)).replace(/ /g, () => (r() < .2 ? '' : ' '))); if (L && r() < .4) a.push(pick(r, ['ttyl', 'l8r', 'brb', 'cya', 'g2g'])); return a; },
  twice: (b, r, L, K) => { // a short one comes twice whole. A long one: the start of it, then all of it
    const o = [], typo = s => mapW(s, K, w => (w.length > 3 && r() < .25 ? slip(w, r) : null)); if (L === 3) return b.flatMap(s => { const m = mash(s, r, K); return [m.slice(0, Math.max(20, Math.floor(m.length * .5))), m, mash(cut(s), r, K)]; }).slice(0, 6);
    b.forEach((s, i) => { if (L === 0 && i < b.length - 1) o.push(s); else if (s.length <= 90) o.push(L === 2 ? typo(s) : s, s); else o.push(L === 2 ? typo(cut(s)) : cut(s), s); }); if (L && r() < .4) o.push(pick(r, ['did that go twice', 'sorry it does that', 'it says it didnt send', 'did you get that'])); return o.slice(0, 7); },
  half: (b, r, L, K) => { const i = b.reduce((m, s, j) => (s.length > b[m].length ? j : m), 0), w = b[i].split(' '); if (w.length < 5) return b; const c = Math.max(2, Math.floor(w.length * (.35 + r() * .3))), a = w.slice(0, c).join(' '), z = w.slice(c).join(' ');
    if (L === 3) return b.slice(0, i).concat(z.toLowerCase(), pick(r, ['wait', 'hang on', 'thats the end of it']), mash(a, r, K, .9), b.slice(i + 1).map(s => mash(s, r, K, .8))); return b.slice(0, i).concat(a, L === 2 ? ['sorry hit send', z] : L ? ['...' + z] : [z], b.slice(i + 1)); },
  random_caps: (b, r, L, K) => (L === 3 ? b.map(s => mash(s, r, K, .9)) : b).map(s => mapW(s, new Set(), w => (r() < [.18, .32, .5, .45][L] ? (L >= 2 && r() < .25 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)) : L >= 2 ? w.toLowerCase() : null))),
  quotes: (b, r, L, K) => { let left = [1, 2, 4, 7][L]; const a = L === 3 ? b.map(s => mapW(s, K, w => (w.length > 4 && r() < .55 ? pick(r, ['item', 'situation', 'arrangement', 'you-know', 'visitor', 'business']) : null))) : b; return a.map(s => mapW(s.replace(/"/g, ''), new Set(), w => (left > 0 && w.length > 3 && r() < [.15, .25, .32, .6][L] ? (left--, '"' + w + '"') : null))); },
  lol: (b, r, L, K) => (L === 3 ? b.map(s => mash(s, r, K, .95)) : b).map((s, i, a) => { if (L >= 2) s = parts(s).map((x, j, z) => x.trim() + (j < z.length - 1 && z.length > 1 && r() < 1.2 / z.length ? ' ' + pick(r, NOTE.lol) : '')).join(' '); return i === a.length - 1 || L ? s.replace(/[.]$/, '') + ' ' + pick(r, NOTE.lol) : s; }),
  comma_space: (b, r, L, K) => b.map(s => { let t = s.replace(/(\w)([,.!?]+)(?=\s|$)/g, (m, x, y) => (L || y[0] === ',' ? x + ' ' + y : m)); if (L >= 2) t = t.replace(/([^,]) (and|but|so) /g, '$1 , $2 '); if (L === 3) t = mapW(t, K, w => (w.length > 3 && r() < .6 ? w.slice(0, 2) + ' ' + w.slice(2) + (r() < .4 ? ' ,' : '') : null)); return t; }),
  period_words: (b, r, L, K) => { const dots = x => x.trim().split(/\s+/).map(w => w.replace(/[.,;:]+$/, '')).map(w => (/[!?]$/.test(w) ? w : w + '.')).join(' '); let left = [4, 7, 13, 99][L];
    if (L === 3) return b.map(s => s.split(/\s+/).map(w => (FIXED.test(w) || w.length < 4 ? w.replace(/[.,]+$/, '') + '.' : mash(w, r, K).replace(/^(..)(.+)$/, '$1. $2.'))).join(' '));
    return b.map(s => { if (left <= 0) return s; const w = s.split(' '); if (w.length <= left + 3) { left -= w.length; return dots(s); } const n = left; left = 0; return dots(w.slice(0, n).join(' ')).replace(/\.$/, '') + ' ' + w.slice(n).join(' '); }); },
  wrong_person: (b, r, L, K) => { const x = pick(r, NOTE.wrong), y = pick(r, NOTE.wrong.filter(z => z !== x)); return L === 3 ? [x].concat(b.map(s => mash(s, r, K, .9)), y) : (L === 2 ? [x, y] : [x]).concat(pick(r, NOTE.oops), b); },
  pocket: (b, r, L, K) => { const x = pick(r, NOTE.pocket), y = pick(r, NOTE.pocket.filter(z => z !== x)); if (L === 3) return [x].concat(b.map(s => { const w = mash(s, r, K, .9).split(' '), i = Math.floor(w.length / 2); return w.slice(0, i).concat(pick(r, NOTE.pocket), w.slice(i)).join(' '); }), y); return (L === 2 ? [x, y] : [x]).concat(L === 0 && r() < .5 ? [] : pick(r, NOTE.butt), b); },
  three_days: (b, r, L, K) => { const x = pick(r, NOTE.old); return L === 3 ? [x].concat(b.map(s => mash(s, r, K, .9)), pick(r, NOTE.old.filter(z => z !== x))) : [x].concat(L === 0 && r() < .5 ? [] : pick(r, NOTE.oldx), b); }
};

// somebody without a phone (named.json "no_phone": true): never touched by a style, and receive() turns every text into a note
export const noPhone = p => !!(p && p.texting && p.texting.style === 'notes');
export const touches = p => !!(p && !p.protected && !SIX.has(p.id) && p.texting && DO[p.texting.style]);
export function typed(bubbles, p, o = {}) {
  if (!touches(p) || !bubbles || !bubbles.length) return bubbles;
  const L = Math.max(0, Math.min(3, o.level == null ? p.texting.level : o.level)), keep = new Set((o.keep || []).map(x => String(x).toLowerCase()));
  const r = dice(p.id + '|' + p.texting.style + L + '|' + (o.key || '') + bubbles.join('|'));
  const out = DO[p.texting.style](bubbles.slice(), r, L, keep, { me: p.name || 'me', full: p.full || p.name || 'me' }).map(s => String(s).replace(/ {2,}/g, ' ').trim()).filter(Boolean);
  if ((p.clean || isCleanHouse(p)) && !out.every(cleanLine)) return bubbles;           // a slip of the thumb never cusses in a clean house
  return out.length ? out : bubbles;
}

// ---------------------------------------------------------------- can this text cost the player anything?
export const spends = ev => (ev.replies || []).some(r => { const e = r.effects || {}; return e.cash < 0 || e.repair || e.lease; }) || !!(ev.when && ev.when.problem) || !!ev.problem;
function facts(ev, ctx) { // ctx: {problem: 'clog_toilet', title: 'Clogged toilet', address: '5 Elm Street'}
  const t = (ctx && ctx.problem) || ev.problem || (ev.when && typeof ev.when.problem === 'string' ? ev.when.problem : null), a = ctx && ctx.address;
  return { keep: ((t && THING[t]) || []).concat(a ? a.split(/\s+/) : []), t, a, title: ctx && ctx.title };
}
// if the broken thing, the address or a price got lost on the way, one clean line at the end says it
function clear(bubbles, ev, f) {
  const all = bubbles.join(' ').toLowerCase(), was = ev.bubbles.join(' '), need = [];
  if (f.t && !(THING[f.t] || []).some(w => new RegExp('\\b' + w + '\\b').test(all))) need.push((f.title || f.t.replace(/_/g, ' ')).toLowerCase());
  if (f.t && f.a && !all.includes(f.a.toLowerCase())) need.push(f.a);
  for (const m of was.match(/\$\d[\d,.]*\d|\$\d/g) || []) if (!all.includes(m)) need.push(m);
  return need.length ? bubbles.concat('(' + need.join(', ') + ')') : bubbles;
}

// ---------------------------------------------------------------- the town never gets more than its share of unreadable ones
const book = S => S.texts || (S.texts = { n: 0, bad: 0, gb: {} });
const room = S => { const t = book(S); return t.bad + 1 <= dial('texts_you_cant_understand', .125) * (t.n + 1); };
const HUH = 'Huh?', THUMB = '👍';
const sum = r => { const h = (r.effects || {}).hearts; return typeof h === 'number' ? h : h ? Object.values(h).reduce((a, b) => a + b, 0) : 0; };
const free = r => { const e = Object.assign({}, r.effects || {}); delete e.cash; delete e.energy; return e; };

// an everyday text at level 3: guess, ask again, or thumbs up and hope
function puzzle(ev, p, tries) {
  const r = dice(ev.id + '|try' + tries), key = 'try' + tries, done = tries >= 3, plain = done || (tries === 2 && r() < .55);
  const bubbles = done ? [pick(r, NOTE.plain)].concat(ev.bubbles) : plain ? [pick(r, NOTE.again)].concat(typed(ev.bubbles, p, { level: 1, key })) : (tries > 1 ? [pick(r, NOTE.again)] : []).concat(typed(ev.bubbles, p, { level: 3, key }));
  const id = ev.id + (tries > 1 ? '#' + tries : ''), real = (ev.replies || []).map(x => Object.assign({}, x, { then: typed(x.then, p, { level: 1 }) }));
  if (plain) return Object.assign({}, ev, { id, bubbles, replies: real, tries });
  const best = real.slice().sort((a, b) => sum(b) - sum(a)), guess = best[r() < .65 ? 0 : best.length - 1], yes = pick(r, ev.replies);
  const later = { id: ev.id + '#up', from: ev.from, speech: true, tries: 9, bubbles: [pick(r, NOTE.later)].concat(ev.bubbles), replies: [] };
  return Object.assign({}, ev, { id, bubbles, tries, unreadable: true, replies: [{ label: HUH, huh: true, then: [], again: puzzle(ev, p, tries + 1) }, Object.assign({}, guess, { guess: true }), { label: THUMB, thumbs: true, effects: free(yes), then: [pick(r, NOTE.thumbs)], later, next: yes.next }] });
}

export function receive(ev, p, S, ctx) {
  if (ev.visit) return ev;                                                     // said out loud at your door, so it isn't typed at all
  const t = book(S); if (ev.tries) { if (ev.tries === 1) { t.n++; t.bad++; if (ev.garbled) t.gb[ev.garbled] = 1; } return ev; }
  if (noPhone(p)) { t.n++; return Object.assign({}, ev, { note: true, lead: `A note under your door from ${p.name}.` }); }
  const ok = touches(p), risky = ok && (spends(ev) || !!(ctx && ctx.problem)), hard = ok && !ev.story && p.texting.level === 3 && !risky && (ev.replies || []).length > 1 && room(S);
  t.n++; if (!ok) return ev;
  if (hard) { t.bad++; return puzzle(ev, p, 1); }
  const f = risky ? facts(ev, ctx) : { keep: [] }, level = Math.min(p.texting.level, risky ? 1 : 2);
  return Object.assign({}, ev, { bubbles: clear(typed(ev.bubbles, p, { level, keep: f.keep }), ev, f), replies: (ev.replies || []).map(r => Object.assign({}, r, { then: typed(r.then, p, { level: Math.min(level, 1), keep: f.keep }) })) });
}

// one of the hand-written ones, for people whose texting is level 3 (and now and then level 2). `open` = problem types already open at their house
const PROBLEM_OF = { shower: 'cold_shower', faucet: 'drip_faucet', sink: 'drip_faucet', toilet: 'clog_toilet', stove: 'dead_burner', burner: 'dead_burner', fridge: 'fridge_hum', window: 'drafty_window', tv: 'tv_fritz', door: 'sticky_door' };
const light = (s, r) => mapW(s.toLowerCase(), new Set(), w => (w.length > 3 && r() < .35 ? slip(w, r) : null));
export function garbledFor(p, S, open = []) {
  if (!touches(p) || p.texting.level < 2 || !PM.garbled.length || !room(S)) return null;
  const t = book(S), r = dice('gb|' + p.id + '|' + t.n); if (r() > (p.texting.level === 3 ? .6 : .15)) return null;
  const left = PM.garbled.filter(g => !t.gb[g.id] && !(g.fix && open.length) && (!isCleanHouse(p) || cleanLine(JSON.stringify(g))) && (!g.when || !g.when.has || p.parts[g.when.has])); if (!left.length) return null;
  const g = pick(r, left), id = g.id + '~' + p.id, F = a => (a || []).map(s => fillIn(s, p)), opens = g.fix ? PROBLEM_OF[g.fix] || g.fix : null, really = fillIn(g.really, p);
  const base = (x, o) => Object.assign({ label: fillIn(x.label, p), kind: x.kind, effects: { hearts: { [p.id]: x.pts || 0 }, flags: x.flags || [] }, then: F(x.then), opens }, o);
  const right = g.replies.find(x => x.kind === 'right'), upr = g.replies.find(x => x.kind === 'thumbs'), wrong = g.replies.filter(x => x.kind === 'wrong');
  const two = () => { const a = [base(right)].concat(wrong.slice(0, 1).map(x => base(x))); return r() < .5 ? a.reverse() : a; };
  const ev = (n, bubbles, replies) => ({ id: id + (n > 1 ? '#' + n : ''), from: p.id, speech: true, garbled: g.id, unreadable: n < 3, tries: n, bubbles, replies });
  const k3 = ev(3, [pick(r, NOTE.plain), really], [base(right, { label: 'Oh! Got it.' }), base(upr, { label: "You're on your own", kind: 'wrong', effects: { hearts: { [p.id]: -1 } }, then: ['oh. ok then'] })]);
  const k2 = ev(2, [pick(r, NOTE.again), r() < .45 ? mash(F(g.text).join(' '), r, new Set()) : light(really, r)], [{ label: HUH, huh: true, then: [], again: k3 }].concat(two()));
  return ev(1, F(g.text), [{ label: HUH, huh: true, then: [], again: k2 }].concat(two(), base(upr, { label: THUMB, thumbs: true, opens: null, later: { id: id + '#up', from: p.id, speech: true, tries: 9, bubbles: F(upr.later), replies: [], opens } })));
}

// after a reply: a Huh? brings the next try straight back, a thumbs up comes back in a day or two. Touches S.msgs only.
// returns {say: bubbles to show now, opens: a problem type to open now}. A later text can carry its own `opens`: open that when it arrives
export function settle(r, ev, S) {
  const m = S.msgs;
  if (r.again) { const e = r.again, l = m.pending[ev.from] || (m.pending[ev.from] = []); m.dyn[e.id] = e; m.done[e.id] = S.day; if (e.replies.length && !l.includes(e.id)) l.unshift(e.id); return { say: e.bubbles, opens: null }; }
  if (r.later) { m.dyn[r.later.id] = r.later; m.queue.push({ id: r.later.id, at: 'midday', day: S.day + 1 + (hash(ev.id) % 2) }); return { say: [], opens: null }; }
  return { say: [], opens: r.opens || null };
}
