// Tenants work for you (Sutton 2026-12-25). Your own tenants could already be hired at your businesses (js/biz/own.js); this is what makes it theirs:
//   the hiring list has a couple of people from around town beside them, at the same pay; how life is at home shows at work (a bit quicker or slower);
//   each of them does their own habit behind the counter; and now and then something happens only because you're their boss and their landlord.
// Everything is ignorable and free to ignore. Rent and pay never touch. Never the dance club, never the real people, never anybody from a house with kids.
// Every word and number: data/hiretenants.json. Save, made the first time it's needed: S.hiretenants = { first: day of the one letter, next: day of the next small story,
//   cur: { k, who, biz, day, until, v, ... } the story waiting, seen: { story: day }, tell: [texts to send, one a morning], asked: { what they brought to the counter }, bucket, petIn, quit }
// On a staff entry (S.biz.<id>.staff[]): ht = { job, base, set }: how good they are without the mood, and the number with it.
import { D, S } from './game.js';
import * as G from './game.js';
import * as F from './folk.js';
import * as ME from './me.js';
import * as uk from './uikit.js';
import * as OWN from './biz/own.js';
import * as TOWN from './biz/town.js';
import * as LT from './letters.js';
import * as PETS from './pets.js';
import * as PK from './petkit.js';
import { loadBiz } from './biz/data.js';
import { addTodo, todoChanged } from './calm.js';
import { INK } from './pixel.js';

let T = null; const BIZ = ['diner', 'store', 'laundry', 'wash'], $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fill = (t, o) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (o && o[k] != null ? o[k] : m)).replace(/^[a-z]/, (c, i, all) => (/^\{/.test(t) ? c.toUpperCase() : c));
const num = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
const at = (L, k) => L[Math.floor(num(k + '|' + (S.seed || 1)) * L.length) % L.length], N = () => T.numbers, W = (k, o) => fill(T.ui[k], o);
export const data = () => T;
const peek = () => (S && S.hiretenants) || {}, st = () => { const s = S.hiretenants || (S.hiretenants = {}); s.seen = s.seen || {}; s.tell = s.tell || []; return s; };
const yours = () => BIZ.filter(id => OWN.owns(id) && OWN.rules(id)), on = () => !!(T && S && S.day >= N().from && yours().length), still = () => uk.still();
const nameOf = id => OWN.firstName(id), houseOf = id => ((S.tenants || {})[id] || {}).house || null, street = id => (G.lot(houseOf(id)) || {}).address || '';

// ---------------------------------------------------------------- who
// one of your tenants this is about: lives in a house you own, no kids there, not Lonnie (he's the diner's own), not one of the real people
export const mine = id => !!(houseOf(id) && G.owned(houseOf(id)) && id !== 'lonnie' && !/^lg_/.test(id) && !F.isProtected(id) && !F.dressed(id) && !F.isMinor(id) && !OWN.kidsAt(id));
// somebody own.js shouldn't offer: anybody from a house with kids in it, and Lonnie anywhere but the diner
const bars = (R, id) => OWN.kidsAt(id) || (id === 'lonnie' && R.id !== 'diner');
export const workers = () => yours().flatMap(biz => OWN.staff(biz).filter(w => mine(w.id)).map(w => ({ who: w.id, biz, w })));
const brokenAt = id => (S.problems || []).filter(p => p.house === houseOf(id) && !p.fixAt && T.things[p.type]), thing = p => (T.things[p.type] || ['', ''])[0];
const petOf = id => { const p = PETS.petOf(F.person(id) || { id }, id); return p && (p.kind === 'cat' || p.kind === 'dog') && p.look !== 'bear' && p.look !== 'hannah_cat' && p.name ? p : null; };
const quirksOf = id => ((F.person(id) || {}).quirks || []).map(q => q.id || q);
export const habitsOf = id => (T.own[id] ? T.own[id].habits : [...new Set(quirksOf(id).map(q => T.quirks[q]).filter(Boolean))]);

// ---- people from around town, in the hiring list next to your tenants. They're on the business's own list of people all the time, and only
// there to see (retires, hours) while the place is yours and it's their week, or while they work for you
const week = () => Math.floor(S.day / N().stranger_days);
function here(biz, i) {
  if (!on() || !OWN.owns(biz)) return false; const L = T.strangers.list, taken = new Set(Object.keys(S.tenants || {}).filter(houseOf).map(nameOfReal)); let k = Math.floor(num(biz + week() + '|' + (S.seed || 1)) * L.length), n = 0;
  for (let j = 0; j < L.length && n < N().strangers; j++) { const q = (k + j * 5) % L.length; if (taken.has(L[q][0]) || works('ht_s_' + q)) continue; if (q === i) return true; n++; } return false;
}
const nameOfReal = id => String((F.person(id) || {}).name || ((D.game.cast || {})[id] || {}).name || (G.tdef(id) || {}).name || '').split(' ')[0];
const works = id => !!S && Object.values(S.biz || {}).some(b => b && (b.staff || []).some(w => w.id === id));
const lookOf = i => TOWN.townLook(T.strangers.list[i][1]);
function stranger(biz, i) {
  const id = 'ht_s_' + i, [name, look] = T.strangers.list[i], w = { id, name, voice: 'staff', hush: true, skill: Math.round((.4 + .28 * num('stranger' + look)) * 100) / 100, ht: true }; let l = null;
  const get = (k, f) => Object.defineProperty(w, k, { get: f, enumerable: true });
  get('retires', () => !(OWN.owns(biz) && (works(id) || here(biz, i)))); get('hours', () => (OWN.owns(biz) ? undefined : [99, 99])); get('doll', () => l || (l = lookOf(i))); return w;
}
const addTown = R => { if (R && T && BIZ.includes(R.id) && Array.isArray(R.crew) && !R.crew.some(w => w.ht)) T.strangers.list.forEach((x, i) => R.crew.push(stranger(R.id, i))); };

// ---------------------------------------------------------------- how they work: a bit better when home's good, a bit slower when it isn't
const moodOf = id => (!mine(id) ? 0 : N().mood[Math.max(0, Math.min(5, Math.floor(G.hearts(id))))] || 0), r3 = n => Math.round(n * 1000) / 1000;
// what they've learned at work since goes on the number underneath, so nothing builds up and nothing is lost
export function moods() {
  if (!T || !S || !S.biz) return; for (const biz of BIZ) for (const w of (S.biz[biz] || {}).staff || []) {
    const add = on() ? moodOf(w.id) : 0, h = w.ht; if (!add && !h) continue;
    const base = h && h.job === w.job ? r3(h.base + (w.skill - h.set)) : w.skill, set = r3(Math.max(.2, Math.min(.97, base + add)));
    if (!add) { w.skill = base; delete w.ht; } else { w.skill = set; w.ht = { job: w.job, base, set }; }
  }
}
const moodWord = id => { const h = G.hearts(id); return W(h >= 4 ? 'mood_happy' : h >= 3 ? 'mood_good' : h >= 2 ? 'mood_ok' : h >= 1 ? 'mood_low' : 'mood_bad'); };

// ---------------------------------------------------------------- the small stories
const later = (x, d = S.day) => { const R = OWN.rules(x.biz), sh = R && OWN.shift(R, x.w.when); return !!sh && G.hour() < sh.hours[1] - .5; };
const pals = x => G.tenantsIn(houseOf(x.who)).filter(t => t !== x.who && t !== 'lonnie' && OWN.mayWork(OWN.rules(x.biz), t) && !OWN.jobOf(t));
// each gives back what the story needs to know, or null when it can't happen to this person today
const CAN = {
  counter: x => { const p = brokenAt(x.who)[0]; return p && { type: p.type, pid: p.id }; },
  plumber: x => { const p = (S.problems || []).find(q => q.house === houseOf(x.who) && q.fixAt && /^(Steve|Pete)$/.test(q.crew || '') && T.things[q.type]); return p && OWN.staff(x.biz).filter(w => w.when === x.w.when).length > 1 ? { type: p.type, crew: p.crew } : null; },
  wash: x => { const p = x.biz === 'laundry' && brokenAt(x.who).find(q => q.type === 'washer_drain'); return p ? { type: p.type } : null; },
  noise: x => { const hood = l => (G.lot(l) || {}).hood || 'midtown', L = Object.keys(S.tenants).filter(t => houseOf(t) && houseOf(t) !== houseOf(x.who) && mine(t) && hood(houseOf(t)) === hood(houseOf(x.who))).map(t => [t, quirksOf(t).find(q => T.noisy[q])]).filter(q => q[1]); if (!L.length) return null; const [other, q] = at(L, 'noise' + S.day); return { other, q }; },
  mates: x => { const L = x.biz === 'wash' || x.w.job === 'cook' ? [] : pals(x); return L.length ? { other: at(L, 'mate' + S.day) } : null; },
  pet: x => { const p = petOf(x.who); return p ? { pet: p.name } : null; },
  late: () => ({}), keys: () => ({}),
  bucket: x => { const p = brokenAt(x.who).find(q => T.leaks.includes(q.type)); return p ? { type: p.type } : null; }
};
const TEXT = ['late', 'keys', 'bucket'], KINDS = Object.keys(CAN);
const wordsFor = c => ({ name: nameOf(c.who), other: c.other && nameOf(c.other), thing: c.type ? T.things[c.type][0] : '', need: c.type ? T.things[c.type][1] : '', crew: c.crew, biz: T.biz[c.biz].say, pet: c.pet, street: street(c.who), noise: c.q ? fill(T.noisy[c.q], { other: nameOf(c.other) }) : '' });
export const possible = () => workers().filter(x => x.w.when !== 'night' && !G.NOTICE.on(x.who)).flatMap(x => KINDS.map(k => { let o = null; try { o = CAN[k](x); } catch (e) { console.error('hiretenants', k, e); } return o && Object.assign({ k, who: x.who, biz: x.biz }, o); }).filter(Boolean));
const good = c => { const w = c && OWN.rec(c.biz) && OWN.staff(c.biz).find(q => q.id === c.who); return !!w && mine(c.who) && !G.NOTICE.on(c.who) && (!['counter', 'wash'].includes(c.k) || brokenAt(c.who).some(p => p.type === c.type)) && (!c.other || !!houseOf(c.other)); };
// the versions take turns, from a different one in every game, so none comes back before the rest have been
const turn = (k, n) => { const s = st(), t = s.turn || (s.turn = {}); t[k] = t[k] == null ? Math.floor(num('turn' + k + (S.seed || 1)) * n) : t[k] + 1; return t[k] % n; };
const begin = c => { const s = st(), v = turn(c.k, T.stories[c.k].length); s.cur = Object.assign({}, c, { day: S.day, until: S.day + N().stays - 1, v }); s.seen[c.k] = S.day; s.next = S.day + N().apart + Math.floor(num('gap' + S.day) * 3); todoChanged(); return s.cur; };

// a text, through the one-letter-at-a-time rule. false: not today, it'll ask again tomorrow
function text(k, c, must) {
  const id = 'ht_' + k; if (!LT.ask(id, { must, fun: k !== 'letgo' && k !== 'notice', days: 4, isNew: k === 'hello' })) return false;
  const L = T.texts[k].talks.filter(q => q.need !== 'broken' || brokenAt(c.who).length), q = L[turn(k, L.length)], o = wordsFor(c);
  LT.send(id, { from: c.who, days: 4, say: q.say.map(b => fill(b, o)), replies: q.replies.map(r => ({ label: fill(r.label, o), then: r.then.map(b => fill(b, o)), do: r.do || 'ok', effects: r.hearts ? { hearts: { [c.who]: r.hearts } } : {} })) }); return true;
}
const HEAR = { ht_hello: (what, x) => { const s = st(); if (what === 'yes') s.hello = x.from; s.next = Math.max(s.next || 0, S.day + N().start); },
  ht_back: what => { const s = st(), q = s.quit; delete s.quit; if (what === 'rehire' && q && OWN.owns(q.biz)) { OWN.hire(q.biz, q.who, { job: q.job, when: q.when, pay: q.pay }); moods(); } } };

// notice at home: they quit, there and then, and paid for the day they've worked (own.js letGo). Taking it back: they ask about the job
function quits() {
  if (!on()) return; const s = peek();
  for (const x of workers()) if (G.NOTICE.on(x.who)) { const q = st(); q.quit = { who: x.who, biz: x.biz, job: x.w.job, when: x.w.when, pay: x.w.pay, day: S.day }; OWN.letGo(x.biz, x.who); q.tell = q.tell.filter(t => t.who !== x.who).concat({ k: 'notice', who: x.who, biz: x.biz, day: S.day }); if (q.cur && q.cur.who === x.who) q.cur = null; }
  if (s.quit && !G.NOTICE.on(s.quit.who) && !s.quit.asked) { const q = s.quit; if (!houseOf(q.who)) { delete s.quit; } else { q.asked = S.day; st().tell = st().tell.filter(t => t.who !== q.who).concat({ k: 'back', who: q.who, biz: q.biz, day: S.day }); } }
}
function letGone(biz, who) { if (!on() || !mine(who)) return; G.addPts(who, N().let_go); const s = st(); s.tell = s.tell.filter(t => t.who !== who).concat({ k: 'letgo', who, biz, day: S.day }); if (s.cur && s.cur.who === who) s.cur = null; }

export function morning(d) {
  if (!on() || G.SHOW.on) return; const s = st(); quits(); moods(); if (s.petIn && s.petIn.day !== d) delete s.petIn;
  if (s.cur && (d > s.cur.until || !good(s.cur))) s.cur = null; if (s.asked && d > s.asked.day + 8) delete s.asked;
  if (s.bucket && !(S.problems || []).some(p => p.house === s.bucket.lot && p.type === s.bucket.type)) delete s.bucket;
  if (s.next == null) s.next = d + N().start;
  // what they have to say about the job itself goes first, for three mornings; after that nobody's thinking about it any more
  s.tell = s.tell.filter(t => d - t.day <= 6 && ((S.tenants || {})[t.who] || {}).house && (t.k !== 'letgo' || !OWN.jobOf(t.who))); if (s.tell.length) { const t = s.tell[0]; if (text(t.k, t, t.k === 'notice')) s.tell.shift(); return; }
  if (s.first == null) {      // the one letter: somebody of yours who'd like a job
    const L = yours().flatMap(biz => OWN.canHire(biz).filter(x => mine(x.id) && x.free.length && !G.NOTICE.on(x.id)).map(x => ({ who: x.id, biz }))); if (!L.length) return; const c = at(L, 'hello'); if (text('hello', c)) s.first = d; return;
  }
  if (s.cur || d < s.next) return; const L = possible().filter(c => c.k !== 'plumber' && !(s.seen[c.k] != null && d - s.seen[c.k] < N().again)); if (!L.length) return;
  const kinds = [...new Set(L.map(c => c.k))].sort((a, b) => (s.seen[a] || 0) - (s.seen[b] || 0) || num(a + d) - num(b + d)), k = kinds[0], c = at(L.filter(q => q.k === k), 'who' + d);
  if (!TEXT.includes(k)) return void begin(c);
  if (text(k, c)) { s.seen[k] = d; s.next = d + N().apart + Math.floor(num('gap' + d) * 3); if (k === 'bucket') s.bucket = { lot: houseOf(c.who), type: c.type, who: c.who }; }
}
// you booked Steve (or Pete) for the house of somebody who's at work: that's today's, whenever you look in
function ripe(biz) { const s = peek(); if (!on() || s.cur || s.first == null || (s.seen.plumber != null && S.day - s.seen.plumber < N().again)) return; const c = possible().find(q => q.k === 'plumber' && q.biz === biz && OWN.atWork(q.who) === biz); if (c) { const n = s.next; begin(c); st().next = Math.max(n || 0, S.day + 2); } }

// ---------------------------------------------------------------- in the picture of the business
const DO = { nap: 'blink', phone: 'phone', paper: 'fold', snack: 'eat_stand', sweep: 'sweep', wave: 'wave', blanket: 'blanket_walk', drum: 'drum', hum: 'talk', talk: 'talk', look: 'ht_look', duck: 'ht_duck' }, SECS = { nap: 6, phone: 5.5, paper: 5, snack: 5, sweep: 5, blanket: 6, duck: 4 };
const speak = (p, text) => { p.bubble = { text, t: 1.9 + text.length * .055 }; }, idle = w => w.st === 'stand' && !w.task && !w.act && !w.bubble && !w.desk && w.spot === w.rest;
const used = {}; const fresh = (k, L) => { const u = used[k] = (used[k] || []).filter(x => L.includes(x)); let c = L.filter(x => !u.includes(x)); if (!c.length) { u.length = 0; c = L; } const x = c[Math.floor(Math.random() * c.length)]; u.push(x); return x; };
const waiting = b => { const c = peek().cur; return on() && c && c.biz === b.id && !TEXT.includes(c.k) && good(c) ? c : null; };
const marked = (b, p) => { const c = waiting(b), h = b.ht; return !!(c && h && p.id === c.who && !p.leaving && !p.off && !p.desk && !$('htCard') && (c.k !== 'mates' || h.said === 2)); };
const lineFor = w => { const o = T.own[w.id], br = brokenAt(w.id)[0]; if (o) return fresh(w.id, o.say); const h = G.hearts(w.id), k = h >= 4 ? 'happy' : h >= 2 ? 'ok' : 'low'; return br && Math.random() < .3 ? fill(fresh('br', T.home_talk.broken), { thing: thing(br) }) : fresh(k, T.tap[k]); };

function habit(w, busy) {
  const L = habitsOf(w.id), k = L.length ? L[Math.floor(Math.random() * L.length)] : null, own = T.own[w.id]; if (busy && (w.carry || !k || ['nap', 'blanket', 'sweep', 'duck'].includes(k))) return false;
  if (!busy && (!k || Math.random() < .22)) { const br = brokenAt(w.id)[0]; if (own || Math.random() < .5) speak(w, lineFor(w)); else speak(w, br ? fill(fresh('br', T.home_talk.broken), { thing: thing(br) }) : fresh('fine', T.home_talk.fine)); return true; }
  w.dir = 'down'; w.t = 0; const secs = SECS[k] || 4.5; w.act = { do: DO[k], t: secs, hold: true, ht: k }; if (Math.random() < N().talk || k === 'talk') { const say = own ? fresh(w.id, own.say) : fresh(k, T.habits[k]); w.htSay = { text: say, t: k === 'nap' ? 3.2 : .8 }; if (k === 'nap') w.act.t = 3.4; } return true;
}
function pet(b, id) {
  const S1 = b.sim, p = petOf(id); if (!p || b.ht.pet || b.ht.petGone) return; const L = T.biz[b.id].pet || [], w = S1.staff.find(q => q.id === id); if (!w) return;
  const spot = L.find(([x, y]) => S1.floors.on(x, y)) || L[0]; if (!spot) return; PK.load();
  const q = b.ht.pet = S1.mk({ id: 'ht_pet', name: p.name, htPet: p, by: true, out: true, hush: true, speed: 40, dir: 'left' }, spot[0], spot[1]); S1.cust.push(q); b.ht.petOf = id;
}
const c0 = b => { const c = waiting(b); return c && b.sim.staff.find(q => q.id === c.who); };
function tick(ui, b, dt) {
  const M = b.sim, h = b.ht; if (!on() || !M || ui.inShift || dt <= 0) return; if (h.sim !== M) { Object.assign(h, { sim: M, pet: null, petGone: false, said: 0, mate: null, far: false, mt: 0, fresh: true, call: 4, out: h.out && h.out.t != null ? null : h.out }); }
  if (h.aim) { const w = $('htCard') && c0(b), v = b.view.v; if (!w) h.aim = null; else if (!v.tw) { const [x, y, z] = frame(b, w), k = Math.min(1, dt * 6); v.z += (z - v.z) * k; v.cx += (x - v.cx) * k; v.cy += (y - v.cy) * k; v.clamp(); } }      // (they may still be on their way somewhere: the picture stays with them)
  if (ui.bizHelp) return; const c = waiting(b), s = peek(), W = M.staff.filter(w => w.worker && !w.you && !w.leaving && mine(w.id));
  for (const w of W) {
    w.speed = N().speed[Math.max(0, Math.min(5, Math.floor(G.hearts(w.id))))] || 44;
    if (w.htSay && (w.htSay.t -= dt) <= 0) { if (!w.bubble && !w.off) speak(w, w.htSay.text); w.htSay = null; }
    if (c && c.who === w.id) {      // something to tell you (so no going upstairs for a break just now)
      w.broke = M.t; if (h.fresh) { h.fresh = false; if (w.task && w.task.job.when === 'quiet') { M.quit(w); w.path = null; w.then = null; w.st = 'stand'; w.on = null; M.take(w, w.rest); [w.x, w.y] = M.at(w.rest); w.dir = 'down'; } }
      if (c.k === 'mates') mates(b, c, w, dt); if (c.k === 'pet') pet(b, w.id);
      if (marked(b, w)) { h.call -= dt; if (h.call <= 0 && !w.bubble && w.st === 'stand') { h.call = 17 + Math.random() * 8; speak(w, fresh('calls', T.calls.list)); } if (idle(w) && c.k === 'counter') { w.dir = 'down'; w.act = { do: 'fold', t: 3, ht: 'paper' }; } }
      continue;
    }
    if (s.petIn && s.petIn.who === w.id && s.petIn.biz === b.id && s.petIn.day === S.day) pet(b, w.id);
    if (w.htT == null) w.htT = 5 + Math.random() * 14; w.htT -= dt; if (w.htT > 0 || w.off || w.htSay) continue;
    if (s.asked && s.asked.who === w.id && !(S.problems || []).some(p => p.id === s.asked.pid) && !w.bubble && w.st === 'stand') { speak(w, fill(at(T.fixed.list, 'fx' + S.day), { thing: T.things[s.asked.type][0] })); w.emote = { k: 'heart', t: 3 }; G.addPts(w.id, 2); delete s.asked; w.htT = 20; continue; }
    if ([...M.staff, ...M.cust].filter(p => p.bubble).length > 1) { w.htT = 2; continue; }
    const free = idle(w), busy = !free && w.st === 'stand' && !w.act && !w.bubble && !w.doing && w.htT < -14; if ((free || busy) && habit(w, busy)) { const [a, z] = N().habit; w.htT = a + Math.random() * (z - a); if (G.hearts(w.id) >= 4 && Math.random() < .2) w.emote = { k: 'heart', t: 2 }; else if (G.hearts(w.id) < 1 && Math.random() < .3) w.emote = { k: 'mad', t: 2 }; }
  }
  // when they're done for the day the pet goes too, out by the door
  if (h.pet && !h.petGone && !(h.out && h.out.pet) && !M.staff.some(q => q.id === h.petOf && !q.leaving && !q.desk)) { const q = h.pet, [x, y] = M.end(), gone = () => { M.cust = M.cust.filter(z => z !== q); }; h.petGone = true; if (!M.walk(q, x, y, gone)) gone(); }
  // gone home for a minute (to let Steve in, or to take the dog back), and back in by the door
  if (h.out) { const o = h.out, w = M.staff.find(q => q.id === o.who); if (h.pet && o.pet) { const q = h.pet, [x, y] = M.end(); if (!o.went) { o.went = true; if (!M.walk(q, x, y, () => { M.cust = M.cust.filter(z => z !== q); })) M.cust = M.cust.filter(z => z !== q); h.petGone = true; } }
    if (o.t == null) { if (!w) o.t = N().out_secs; } else if (!o.back) { if ((o.t -= dt) <= 0) { const r = (M.o.staff || []).find(q => q.id === o.who); if (r && M.open) { M.coming = (M.coming || []).concat(r); o.back = true; } else h.out = null; } } else if (w && w.st === 'stand' && w.spot === w.rest && !w.bubble) { speak(w, o.line); h.out = null; } }
}
// it opens on whoever's got something to tell you, or, the first time you look in that day, on one of yours who's there
let looked = '';
function look(b) {
  const c = waiting(b), k = S.day + b.id, w = b.sim.staff.find(p => (c ? p.id === c.who : looked !== k && mine(p.id)) && !p.desk); looked = k; if (!w) return; const v = b.view.v, x = b.view.world(w.rest ? b.sim.at(w.rest)[0] : w.x, 0)[0]; b.view.resize(); b.view.fresh = null; v.cx = x; v.clamp();
}
// who they live with comes in, and it's about the towels
function mates(b, c, w, dt) {
  const h = b.ht, M = b.sim, k = T.stories.mates[c.v]; if (h.said === 2 || !M.open) return; h.mt = (h.mt || 0) + dt; if (!h.mate) { if (h.mt < 2.5) return; h.mt = 0; h.mate = M.known(c.other) ? M.cust.find(q => q.id === c.other) : M.arrive(TOWN.tenant(c.other)); if (h.mate) h.mate.patience = 9; return; }
  const m = h.mate; if (!M.cust.includes(m)) { h.mate = null; h.far = true; return; } if (!h.said) { if (m.st !== 'stand' || m.out || m.y > 100 || Math.hypot(m.x - w.x, m.y - w.y) > (h.far ? 260 : h.mt < 20 ? 64 : 110)) return; m.dir = w.x > m.x ? 'right' : 'left'; speak(m, fill(k.theirs, wordsFor(c))); m.emote = { k: 'mad', t: 2.5 }; if (w.st === 'stand' && !w.doing) w.dir = m.x > w.x ? 'right' : 'left'; h.said = 1; h.mt = 0; return; }
  if (h.mt > 4 && !w.bubble && w.st === 'stand') { w.act = null; w.htSay = null; speak(w, fill(k.mine, wordsFor(c))); h.said = 2; h.call = 7; }
}

// ---- the card: their face, what they said, and what you say back. It keeps clear of the bottom of the phone, and the first touch never counts
function shutCard() { const e = $('htCard'); if (e) e.remove(); }
// where the picture goes while the card's up: close enough that they're above it; on a short phone, from the head down as far as fits
function frame(b, w) {
  const v = b.view.v, [box, hud, z0] = b.ht.aim, [x, y] = b.view.world(w.x, w.y), room = Math.max(20, v.wh - y); let want = Math.max(80, box * .72), z = Math.min(8, Math.max(z0, (v.H - want) / room)); if (want - 24 * z < hud) { z = Math.min(8, Math.max(v.minZ * 1.1, (v.H - hud) / (room + 24))); want = hud + 24 * z; } return [x, y + (v.H / 2 - want) / z, z];
}
function card(ui, b, c) {
  const k = T.stories[c.k][c.v] || T.stories[c.k][0], o = wordsFor(c), w = b.sim.staff.find(q => q.id === c.who); if (!w) return; shutCard(); if (ui.bizOpen) ui.setBizSheet(false);
  if (!$('htCss')) { const s = document.createElement('style'); s.id = 'htCss'; s.textContent = '#htCard{position:absolute;inset:0;z-index:12}#htCard .htIn{position:absolute;left:10px;right:10px;bottom:calc(98px + env(safe-area-inset-bottom));max-width:440px;margin:0 auto;background:#f6ecd2;border:3px solid var(--ink);border-radius:14px;box-shadow:0 4px 0 rgba(43,35,64,.4);padding:10px 12px 8px}#htCard .htTop{display:flex;gap:10px;align-items:flex-start;margin-bottom:8px}#htCard .htSay{font-size:21px;line-height:1.12;color:var(--ink);margin-top:2px}#htCard .btn{display:block;width:100%;min-height:48px;margin:6px 0 0;font-size:20px;line-height:1.05;padding:6px 10px}#htCard .htNo{min-height:44px}'; document.head.appendChild(s); }
  const e = document.createElement('div'); e.id = 'htCard'; e.innerHTML = `<div class="htIn"><div class="htTop"><span data-portrait="${esc(c.who)}"></span><div class="grow"><div class="name">${esc(o.name)}</div><div class="htSay">${esc(fill(k.say, o))}</div></div></div>${k.picks.map((p, i) => `<button class="btn blue" data-pick="${i}">${esc(fill(p.label, o))}</button>`).join('')}<button class="btn small gray htNo">${esc(W('later'))}</button></div>`;
  $('bizwrap').appendChild(e); ui.faces(e, 56, 52); uk.sfx('flip', { vol: .5 }); const t0 = performance.now(), ready = () => performance.now() - t0 > 380, v = b.view.v; b.view.fresh = null; b.view.tagged = null; w.bubble = null;
  b.ht.aim = [e.querySelector('.htIn').getBoundingClientRect().top - $('bizwrap').getBoundingClientRect().top, Math.max(8, 52 - $('bizwrap').getBoundingClientRect().top), Math.max(v.z, v.minZ * 1.1)]; v.flyTo(...frame(b, w));
  e.onclick = ev => { if (ev.target === e && ready()) shutCard(); }; e.querySelector('.htNo').onclick = () => { if (!ready()) return; uk.sfx('tick', { vol: .5 }); shutCard(); };
  e.querySelectorAll('[data-pick]').forEach(q => q.onclick = () => { if (!ready()) return; uk.bump(q); uk.sfx('tick', { vol: .5 }); answer(ui, b, c, k.picks[+q.dataset.pick]); });
}
function answer(ui, b, c, p) {
  const s = st(), o = wordsFor(c), w = b.sim.staff.find(q => q.id === c.who), say = p.then && c.k === 'pet' && (petOf(c.who) || {}).kind === 'cat' && /bark/.test(p.then) ? T.stories_cat.bark : p.then; shutCard(); s.cur = null; todoChanged();
  if (w) { w.act = null; w.htSay = null; if (say) speak(w, fill(say, o)); w.htT = 18; if (p.do !== 'fix') { const v = b.view.v, [x, y] = b.view.world(w.x, w.y); b.ht.aim = null; v.flyTo(x, y - Math.min(40, v.H * .08) / v.z, v.z); } }      // (the card's gone: down to the middle, so what they say clears the buttons up top) G.addPts(c.who, p.do === 'go' || p.do === 'stay' ? 3 : 1); if (c.k === 'counter') s.asked = { who: c.who, biz: c.biz, type: c.type, pid: c.pid, day: S.day };
  if (p.do === 'mine' && c.other) G.addPts(c.other, 1);
  if (p.do === 'stay') s.petIn = { who: c.who, biz: c.biz, day: S.day };
  if ((p.do === 'go' || p.do === 'home') && w) { w.off = true; b.ht.out = { who: c.who, t: null, pet: p.do === 'home', line: fill(at(T.back[p.do], 'bk' + S.day), o) }; }
  if (p.do === 'fix') { const lot = houseOf(c.who), pr = (S.problems || []).find(q => q.id === c.pid); G.save(); ui.toast(fill(T.arrive.fix, o)); ui.openHouse(lot); const t0 = performance.now(), go = () => { if (ui.screen === 'house' && ui.houseId === lot && !ui.atHome) return setTimeout(() => { if (ui.screen === 'house' && ui.houseId === lot && pr && S.problems.includes(pr)) ui.onTapProblem(pr); }, 260); if (performance.now() - t0 < 9000) setTimeout(go, 80); }; setTimeout(go, 60); return; }
  G.save();
}

// ---- drawing: what goes over somebody's head, and the pet. On this view only, once
function dress(ui, b) {
  const V = b.view; if (V.ht) return; V.ht = true; const up = V.update, em = V.emote, pe = V.person, tp = V.tap, po = V.pose;
  V.update = function (dt) { up.call(V, dt); try { tick(ui, b, Math.max(0, Math.min(.1, +dt || 0))); } catch (e) { console.error('hiretenants', e); } };
  V.pose = function (p) { if (p.act && p.act.do === 'ht_look' && p.st !== 'walk') return [p.t % 3 < 1.5 ? 'side_left' : 'side_right', 0, 0]; if (p.act && p.act.do === 'ht_duck' && p.st !== 'walk') return ['idle', 0, 0]; return po.call(V, p); };
  V.person = function (p) {
    if (p.htPet) return drawPet(V, p); const a = p.act && p.act.do; if (a === 'ht_look' && p.st !== 'walk') { const d = p.dir; p.dir = p.t % 3 < 1.5 ? 'left' : 'right'; pe.call(V, p); p.dir = d; return; }
    if (a === 'ht_duck' && p.st !== 'walk') {      // down on their knees a bit: everything over the ankles comes down, the feet stay put
      const c = V.ctx, y = Math.round(p.y), n = still() ? 4 : Math.round(4 * Math.min(1, p.t / .2, Math.max(0, p.act.t) / .2)); c.save(); c.beginPath(); c.rect(p.x - 20, y - 2, 40, 6); c.clip(); pe.call(V, p); c.restore(); c.save(); c.beginPath(); c.rect(p.x - 20, y - 60, 40, 58); c.clip(); p.y += n; pe.call(V, p); p.y -= n; c.restore(); return;
    } pe.call(V, p); if (p.act && p.act.ht && p.worker && p.st !== 'walk') over(V, p); };
  V.emote = function (p) { if (p.htPet) return; em.call(V, p); if (p.act && p.act.ht === 'hum') notes(V, p); if (p.act && p.act.ht === 'nap') zeds(V, p); if (marked(b, p) && !p.bubble) mark(V, p); };
  V.tap = function (x, y) {
    if ($('htCard')) return; const c = waiting(b), w = c && b.sim.staff.find(q => q.id === c.who); if (w && marked(b, w) && !ui.bizHelp) { const r = Math.max(14, 24 / V.v.z); if (Math.abs(w.x - x) < r && Math.abs(w.y - 12 - y) < r + 6) return card(ui, b, c); }
    tp.call(V, x, y); const p = V.tagged && V.tagged.p; if (!p || !on() || ui.bizHelp) return; if (p.htPet) { V.tagged = null; p.bubble = { text: p.name, t: 2 }; p.htUp = 2; return; }
    if (p.worker && !p.you && !p.leaving && !p.desk && mine(p.id) && !p.bubble && !p.off) { speak(p, lineFor(p)); p.htSay = null; if (p.act && p.act.ht === 'nap') p.act = null; } };
}
// the apron goes on over a whole pose, so the broom, the phone or the paper (and the hand on it) goes back on top: whatever isn't there when they're standing still
const OVER = new WeakMap(), HELD = ['phone', 'fold', 'eat_stand', 'sweep', 'drum', 'wave'];
function over(V, p) {
  const a = p.act.do, k = p.lk; if (!k || !HELD.includes(a) && a !== 'blanket_walk') return; const s = V.shot(k, a, p.t, 0); if (a === 'blanket_walk') { if (s) V.put(s, Math.round(p.x), Math.round(p.y)); return; } const i = V.shot(k, 'idle', 0, 0); if (!s || !i || s[3] !== i[3] || s[4] !== i[4]) return;
  let M = OVER.get(s[0]); if (!M) OVER.set(s[0], M = {}); const key = s[1] + ',' + s[2]; let c = M[key];
  if (!c) { const px = q => { const e = document.createElement('canvas'); e.width = q[3]; e.height = q[4]; const x = e.getContext('2d', { willReadFrequently: true }); x.drawImage(q[0], q[1], q[2], q[3], q[4], 0, 0, q[3], q[4]); return [e, x, x.getImageData(0, 0, q[3], q[4])]; }; const A = px(s), B = px(i)[2].data, D1 = A[2].data; for (let n = 0; n < D1.length; n += 4) if (D1[n] === B[n] && D1[n + 1] === B[n + 1] && D1[n + 2] === B[n + 2] && D1[n + 3] === B[n + 3]) D1[n + 3] = 0; 
    if (a === 'fold') { const W1 = s[3], pale = n => D1[n + 3] > 200 && D1[n] > 195 && D1[n + 1] > 195 && D1[n + 2] > 195, edge = []; for (let n = 0; n < D1.length; n += 4) if (!pale(n) && [4, -4, W1 * 4, -W1 * 4].some(m => D1[n + m + 3] != null && pale(n + m)) && n / 4 / W1 > 10) edge.push(n); for (const n of edge) { D1[n] = 52; D1[n + 1] = 36; D1[n + 2] = 56; D1[n + 3] = 255; } }      // (a sheet of paper on a white apron needs its edge)
    A[1].putImageData(A[2], 0, 0); c = M[key] = A[0]; }
  V.ctx.drawImage(c, Math.round(p.x - s[6]), Math.round(p.y) - s[4] + 1);
}
const MARKS = {}, ring = (V, L, x, y, c) => { let m = MARKS[c]; if (!m) { m = MARKS[c] = document.createElement('canvas'); m.width = m.height = 9; const q = m.getContext('2d'); q.fillStyle = INK; for (const [a, b, w, h] of L) q.fillRect(a, b, w + 2, h + 2); q.fillStyle = c; for (const [a, b, w, h] of L) q.fillRect(a + 1, b + 1, w, h); } V.ctx.drawImage(m, x - 1, y - 1); };
const NOTE = [[2, 0, 1, 5], [3, 1, 1, 1], [0, 4, 3, 2]], ZED = [[0, 0, 5, 1], [3, 1, 1, 1], [2, 2, 1, 1], [1, 3, 1, 1], [0, 4, 5, 1]];
function rise(V, p, L, c, secs) { for (let i = 0; i < 2; i++) { const u = still() ? .3 + i * .4 : (p.t / secs + i / 2) % 1; if (!still() && p.t / secs + i / 2 < (i ? .5 : 0)) continue; V.ctx.globalAlpha = u > .8 ? (1 - u) * 5 : 1; ring(V, L, Math.round(p.x + 6 + i * 5 + (still() ? 0 : Math.sin(u * 6 + i * 3) * 1.5)), Math.round(p.y - 19 - u * 12), c); V.ctx.globalAlpha = 1; } }
const notes = (V, p) => rise(V, p, NOTE, '#ffe27a', 2), zeds = (V, p) => rise(V, p, ZED, '#ffffff', 2.6);
function mark(V, p) { const x = Math.round(p.x) - 4, y = Math.round(p.y) - 34 - (still() ? 0 : Math.floor(V.t * 2) % 2), R = V.R.bind(V); R(x, y - 1, 9, 10, INK); R(x - 1, y, 11, 8, INK); R(x + 3, y + 9, 3, 1, INK); R(x + 4, y + 10, 1, 1, INK); R(x, y, 9, 8, '#fff'); R(x + 3, y + 1, 3, 4, '#f08a24'); R(x + 3, y + 6, 3, 1, '#f08a24'); }
function drawPet(V, p) {
  const c = V.ctx, q = p.htPet, x = Math.round(p.x), y = Math.round(p.y); if (p.htUp > 0) p.htUp -= 1 / 60; const walk = p.st === 'walk', a = walk ? 'walk' : p.htUp > 0 ? 'happy' : p.t % 40 > 24 ? 'sleep' : 'sit', left = walk ? p.dir === 'left' : true, n = PK.hasArt(q.look, a + (left ? '_left' : '_right')) ? a + (left ? '_left' : '_right') : PK.hasArt(q.look, a) ? a : 'idle';
  c.fillStyle = 'rgba(43,35,64,.26)'; c.beginPath(); c.ellipse(x, y + .5, 6, 2, 0, 0, 7); c.fill(); PK.drawPet(c, q.look, n, still() ? 0 : p.t, x, y);
}

// ---------------------------------------------------------------- at their house
const ART = {}; const art = biz => { if (ART[biz] === undefined) { ART[biz] = null; loadBiz(biz).then(Z => { ART[biz] = Z.art; }).catch(() => {}); } return ART[biz]; };
// what they've brought home: today's, from when their shift ends
function atDoor(lot) {
  if (!on() || !G.owned(lot)) return null; const s = peek(); if (s.bucket && s.bucket.lot === lot && (S.problems || []).some(p => p.house === lot && p.type === s.bucket.type)) return { biz: 'store', piece: 'mop_bucket', who: s.bucket.who, k: 'bucket' };
  for (const x of workers()) if (houseOf(x.who) === lot && done(x)) return { biz: x.biz, piece: T.biz[x.biz].home, who: x.who, k: x.biz }; return null;
}
const done = x => { const R = OWN.rules(x.biz), sh = OWN.shift(R, x.w.when); return x.w.when !== 'night' && !!sh && G.hour() >= sh.hours[1] && OWN.showsUp(R, x.who) && !(x.w.from && x.w.from[0] === S.day && x.w.from[1] >= sh.hours[1]) && OWN.rec(x.biz).shut !== S.day; };
const place = H => { const f = H.plan && H.plan.front && H.plan.front[0]; return f ? { x: Math.round(f.x) - 17, y: Math.round(H.bottom) + 23 } : null; }, SAID = {};
function yard(H, ctx, items) {
  const o = !H.home && atDoor(H.lotId); if (!o) return; const A = art(o.biz), r = A && A.frames[o.piece], p = place(H); if (r && p) items.push({ y: p.y, f: () => { ctx.fillStyle = 'rgba(43,35,64,.26)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + .5, r[2] / 2, 2, 0, 0, 7); ctx.fill(); ctx.drawImage(A.img, r[0], r[1], r[2], r[3], p.x - Math.floor(r[2] / 2), p.y - r[3] + 1, r[2], r[3]); } });
  if (o.k === 'bucket') return; const key = S.day + o.who, q = (H.people || []).find(z => z.id === o.who); if (SAID[key] || !q || !['act', 'wait'].includes(q.state) || q.bubble || (q.bubbles || []).length || H.t < 5 || H.useOf(q) === 'bed') return; SAID[key] = true; H.say(q, fresh('aw' + o.biz, T.after_work[o.biz]));
}
function tapDoor(H, x, y) { const o = !H.home && atDoor(H.lotId), p = o && ART[o.biz] && place(H); if (!p) return false; const m = Math.max(9, 23 / H.v.z); if (Math.abs(x - p.x) > m || Math.abs(y - (p.y - 5)) > m) return false; uk.sfx('tick', { vol: .5 }); H.ui.toast(fill(T.by_door[o.k][0], { name: nameOf(o.who) })); return true; }

// ---------------------------------------------------------------- the hiring screen
function hiring(ui) {
  const H = ui.bizHiring, el = $('bizPanel'), R = ui.biz && ui.biz.Z.R; if (!on() || !H || !el || !R || !BIZ.includes(R.id)) return; const sub = (row, t) => { const e = row.querySelector('.sub'); if (e && t) { const d = document.createElement('span'); d.className = 'sub htSub'; d.style.display = 'block'; d.textContent = t; e.after(d); } };
  el.querySelectorAll('.bzrow[data-who]').forEach(r => { const id = r.dataset.who; if (/^ht_s_/.test(id)) return sub(r, at(T.ui.stranger, 'why' + id)); if (!mine(id)) return; sub(r, peek().hello === id ? W('asked') : moodWord(id)); });
  if (H.edit && mine(H.who)) { const f = el.querySelector('.bzform'), t = H.sure ? W('still', { name: nameOf(H.who) }) : moodWord(H.who); if (f && t) { const d = document.createElement('div'); d.className = 'sub htMood'; d.textContent = t; f.prepend(d); }
    const g = $('bzGone'); if (g) { const was = g.onclick, who = H.who; g.onclick = e => { const sure = H.sure; was.call(g, e); if (sure && !OWN.staff(R.id).some(w => w.id === who)) { letGone(R.id, who); G.save(); } }; } }
}

export async function init() {
  const r = await fetch('data/hiretenants.json'); if (!r.ok) throw new Error('data/hiretenants.json ' + r.status); T = await r.json(); OWN.ext.bars = bars;
  G.mornings.push(d => morning(d)); G.on(w => { if (w === 'change') try { quits(); } catch (e) { console.error('hiretenants', e); } }); for (const k in HEAR) LT.on(k, HEAR[k]);
  addTodo(() => { const c = on() && peek().cur; if (!c || !good(c)) return []; const x = workers().find(q => q.who === c.who); return x && later(x) ? [{ id: 'ht_word', text: W('todo', { name: nameOf(c.who) }), sub: W('todo_sub', { biz: T.biz[c.biz].say, when: OWN.shift(OWN.rules(c.biz), x.w.when).name.toLowerCase() }), rank: 46, go: ui => ui.goBiz(c.biz) }] : []; });
  const t = setInterval(() => { BIZ.forEach(id => addTown(OWN.rules(id))); if (BIZ.every(id => OWN.rules(id))) clearInterval(t); }, 40);      // (own.js loads its rules by itself, a little after this)
}
export function install(UI) {
  if (!T) return; const P = UI.prototype;
  const start = P.startBiz; P.startBiz = function (id, Z) { addTown(Z.R); addTown(OWN.rules(id)); shutCard(); if (BIZ.includes(id)) { moods(); try { ripe(id); } catch (e) { console.error('hiretenants', e); } } const r = start.apply(this, arguments), b = this.biz; if (b && BIZ.includes(id)) { b.ht = b.ht || {}; dress(this, b); try { tick(this, b, .001); look(b); } catch (e) { console.error('hiretenants', e); } } return r; };
  const team = P.bizTeam; P.bizTeam = function () { moods(); return team.apply(this, arguments); };
  const sheet = P.setBizSheet; P.setBizSheet = function (o) { if (o) shutCard(); return sheet.apply(this, arguments); };
  const hire = P.renderHire; P.renderHire = function () { const r = hire.apply(this, arguments); hiring(this); return r; };
  const faces = P.bizFaces; P.bizFaces = function (el) { if (T && ME.ready()) el.querySelectorAll('[data-portrait^="ht_s_"]').forEach(s => { const c = ME.lookPortrait(lookOf(+s.dataset.portrait.slice(5)), 40), w = document.createElement('span'); c.style.width = c.style.height = '36px'; w.className = 'face'; w.appendChild(c); s.replaceWith(w); }); return faces.apply(this, arguments); };
  const status = P.tenantStatus; P.tenantStatus = function (t) { const r = status.apply(this, arguments), j = on() && mine(t) && OWN.jobOf(t); return j ? r + `<div class="tags"><span class="tag">${esc(W('tag', { biz: T.biz[j.biz] ? T.biz[j.biz].say : OWN.placeName(j.biz) }))}</span></div>` : r; };
  const y0 = G.PERK.yard, t0 = G.PERK.tap; G.PERK.yard = (H, ctx, items) => { y0(H, ctx, items); try { yard(H, ctx, items); } catch (e) { console.error('hiretenants', e); } }; G.PERK.tap = (H, x, y) => t0(H, x, y) || tapDoor(H, x, y);
}
export const _test = { st, begin, CAN, text, card, answer, quits, letGone, ripe, moodOf, atDoor, place, here, habit, tick, good, lineFor, wordsFor, HEAR, DO };
