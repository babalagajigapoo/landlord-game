// Legends' stories (data/speech/legends.json; hooks_posey.md, hooks_moss2.md, hooks_patty2.md).
// Patty's legendstory.js decides WHICH step is next (waiting on answers, the day they go, seasons about to end, Nick's
// returns, scenes for Phil and the Baileys together). This file sends the steps as texts, notes and visits, takes the
// replies back, prints their headlines, and moves people in and out.
// Save: S.lgSt = { <legend id>: legendstory state }, S.lgOut = { id: day moved out }, S.together, S.lgHeads, S.lgHeadSeen.
import { D, S } from './game.js';
import * as G from './game.js';
import * as C from './clock.js';
import * as SPK from './speech.js';
import * as F from './folk.js';
import * as NC from './newcomers.js';
import * as LS from './legendstory.js';

const L = id => (F.PM.PM.legends || {})[id] || null;
const hhOf = id => D.people.households.find(h => h.id === 'lg_' + id) || null;
const fam = (id, s) => fillCat(fam0(id, s));
// Hannah's cat: {cat} becomes the name (Patty's PM.fillCat), so nobody ever sees a raw {cat}
const fillCat = s => { try { return F.PM && F.PM.fillCat ? F.PM.fillCat(s) : s; } catch (e) { return s; } };
const fam0 = (id, s) => String(s == null ? '' : s).replace(/(the )?\{family\}/gi, (m, the) => (the || 'the ') + String((L(id) || {}).family || (id === 'oldmoney' ? 'Vanderbucks' : 'family')).replace(/^the /i, ''));
const WAITS = ['day_min', 'houses_min', 'hearts', 'rep', 'did', 'problem', 'until_sold'];
function fields() { if (!S.lgSt) S.lgSt = {}; if (!S.lgOut) S.lgOut = {}; if (!S.lgHeadSeen) S.lgHeadSeen = {}; if (!S.lgHeads) S.lgHeads = []; }

// who: a household member's first name, a neighbor's id, or nothing (the head of the household)
function personId(id, who) {
  const ppl = (hhOf(id) || { people: [] }).people;
  if (!who) return (ppl[0] || {}).id || 'lg_' + id;
  const w = String(who).toLowerCase();
  const m = ppl.find(p => p.id === 'lg_' + id + '_' + w || p.id === w || String(p.name).toLowerCase().split(' ')[0] === w);
  if (m) return m.id;
  if (D.game.cast[w] || D.week1.tenants[w]) return w;
  const other = F.legendIdFor(w); if (other) return other;                       // from another legend's household, here or not (Phil in the Baileys' Sunday)
  if (/^[a-z]+$/.test(w) && !ppl.some(p => String(p.name).toLowerCase().startsWith(w))) return w;   // somebody who only texts (Joy, Nick's wife)
  return (ppl[0] || {}).id || 'lg_' + id;
}
const nameOf = (id, who) => G.senderName(personId(id, who));

// ---------------------------------------------------------------- moving in and out
export function arrived(id) {
  if (!L(id)) return;
  fields();
  const again = !!(S.legends && S.legends.gone && S.legends.gone[id]);
  S.lgSt[id] = LS.start(S.day, again, S.lgSt[id]); delete S.lgOut[id];   // last stay's state: which stay this is, and every scene ever shown
  heads(id, 'arrive');
  if (F.PM.friendsHere && F.PM.friendsHere(S.legends)) { heads('phil', 'together'); heads('baileys', 'together'); }
  rent(id);
}
export function left(id) { fields(); if (S.lgSt[id] && !S.lgOut[id]) { S.lgOut[id] = S.day; heads(id, 'leave'); } }

// Clem's fixed rent ($9, or $10 with CL_TEN; nobody else pays): set after move-in and after every reply of his
function rent(id) {
  const h = hhOf(id), info = h && (S.hh || {})[h.id]; if (!info) return;
  const fr = F.PM.fixedRent && F.PM.fixedRent(h, S.flags); if (!fr) return;
  for (const pid in fr) if (D.week1.tenants[pid]) D.week1.tenants[pid].rent = fr[pid];
  info.rent = Object.values(fr).reduce((a, b) => a + b, 0); info.fixed = true;
}
// somebody joins partway (Ardis with CL_STAY): after a story reply
function joiners(id) {
  const h = hhOf(id); if (!h || !(S.hh || {})[h.id] || !F.PM.withJoiners) return;
  const n = F.PM.withJoiners(h, S.flags); if (!n) return;
  const fresh = n.people.filter(p => !h.people.some(q => q.id === p.id));
  F.join(n); F.keep(n);
  for (const p of fresh) NC.addPerson(n, p, S.hh[n.id].lot);
  rent(id);
}

// ---------------------------------------------------------------- every morning, before the leases are counted
const ctx = id => {
  const h = hhOf(id), info = h && (S.hh || {})[h.id];
  return { day: S.day, flags: S.flags, until: info ? (info.until >= 999999 ? null : info.until) : null, moved_out: S.lgOut[id] || null,
    weather: G.weatherOn(S.day), season: C.seasonOf(S.day), holiday: C.holidayOn(S.day), weekday: C.weekdayOf(S.day), legends: S.legends,
    also: w => { const r = {}; for (const k of WAITS) if (w[k] != null) r[k] = w[k]; return SPK.matches(r, personId(id)); } };
};
export function morning(news) {
  fields();
  if (!F.on()) return;
  for (const id of Object.keys(S.lgSt)) {
    const st = S.lgSt[id], h = hhOf(id);
    if (!L(id) || (!h && !S.lgOut[id]) || (S.lgOut[id] && G.NOTICE.rests(id)) || (h && G.NOTICE.holds(h.id))) continue;   // given notice: the story waits, and it's over once they've gone
    if (S.lgOut[id] && S.day - S.lgOut[id] > 30) continue;                   // long gone: nothing more
    let x = null; try { x = LS.next(id, st, ctx(id)); } catch (e) { console.warn('legendstory', id, e); }
    if (!x) continue;
    for (const f of x.set || []) G.setFlag(f);
    closeSteps(x.close || []);
    LS.told(st, x, S.day);
    send(id, x.step, S.day);
    if (x.moves_out && h && S.hh[h.id]) NC.moveOut(h.id, 'story', news);
  }
  // Phil and the Baileys together: one scene a day in all
  if (!S.together) S.together = LS.startTogether();
  // a Bailey scene with Hannah in it only plays on a day she's coming over (G.visitsOn); otherwise it waits
  const awaitsVisit = x => x.id === 'baileys' && [].concat((x.step.when || {}).here || []).includes('hannah') && !G.visitsOn().some(v => v.legend === 'hannah' && v.host === 'baileys');
  try { const x = LS.together(S.together, ctx('baileys')); if (x && !awaitsVisit(x)) { LS.toldTogether(S.together, x, S.day); send(x.id, x.step, S.day, true); } } catch (e) { console.warn('together', e); }
  // Bear and Hannah: the morning after her first visit (the paper's headline comes with it)
  if (S.flags && S.flags.BA_BEARHANNAH == null && G.visitsOn(S.day - 1).some(v => v.legend === 'hannah' && v.host === 'baileys')) G.setFlag('BA_BEARHANNAH');
  for (const id of Object.keys(S.lgSt)) heads(id, null);
  // an old friend who's due with every house full texts once, and gets first pick of the next one that opens (Patty's PM.friendAsks)
  try {
    if (F.PM && F.PM.friendAsks && F.longRoom()) {
      const full = S.owned.filter(id => G.lot(id).kind !== 'shop').every(id => G.tenantsIn(id).length);
      const ask = F.PM.friendAsks(S.legends, S.day, { save: S.seed, full, long_room: F.longRoom() });
      if (ask && !S.msgs.dyn[ask.id]) { S.msgs.dyn[ask.id] = ask; S.msgs.queue.push({ id: ask.id, at: ask.at || 'midday', day: S.day }); }
    }
  } catch (e) { console.warn('friendAsks', e); }
  // Bear: the first morning he's in town with the Baileys (an old save where they already live here: the first morning after the update)
  if (S.flags && S.flags.BA_BEARIN == null && Object.keys(S.tenants || {}).some(t => /^lg_baileys/.test(t) && S.tenants[t].house)) G.setFlag('BA_BEARIN');
}
// steps whose buttons go away: the story went on without the answer
function closeSteps(ids) {
  if (!ids.length) return;
  for (const w in S.msgs.pending) {
    S.msgs.pending[w] = S.msgs.pending[w].filter(t => !ids.some(sid => String(t).startsWith('lgs_' + sid + '_')));
    if (!S.msgs.pending[w].length) delete S.msgs.pending[w];
  }
}

// a step becomes a text from whoever speaks first; notes and visits say so at the top
function send(id, s, day, together) {
  const whos = Array.isArray(s.who) ? s.who : [s.who];
  const from = personId(id, whos[0]);
  const say = (s.say || []).map((b, i) => { const w = whos[Math.min(i, whos.length - 1)]; const t = fam(id, b); return w && whos.length > 1 && personId(id, w) !== from ? `${nameOf(id, w)}: ${t}` : t; });
  const lead = s.kind === 'visit' ? `${nameOf(id, whos[0])} came to your door.` : s.kind === 'note' ? `A note under your door from ${nameOf(id, whos[0])}.` : null;
  const own = personId(id, whos[0]).startsWith('lg_') ? personId(id, whos[0]) : personId(id);
  const replies = (s.replies || []).map(r => {
    const d = r.does || {}, fx = {};
    if (d.hearts) fx.hearts = { [own]: d.hearts };
    if (d.flags) fx.flags = d.flags.slice();
    if (d.cash) fx.cash = d.cash;
    if (d.energy) fx.energy = d.energy;
    if (d.fix) fx.lgfix = d.fix;
    const by = r.who ? personId(id, r.who) : null;
    return { label: fam(id, r.label), effects: fx, then: (r.then || []).map(t => by && by !== from ? `${nameOf(id, r.who)}: ${fam(id, t)}` : fam(id, t)) };
  });
  if (s.kind === 'paper') { for (const b of s.say || []) addHead(id, b, ''); if (!replies.length) return; }
  const tid = 'lgs_' + s.id + '_' + day;
  const at = s.when && s.when.time ? [].concat(s.when.time)[0] : s.kind === 'visit' ? 'midday' : 'morning';
  S.msgs.dyn[tid] = { id: tid, from, at, story: true, legend: id, step: s.id, together: !!together, lead, bubbles: say, replies };
  S.msgs.queue.push({ id: tid, at, day });
  if (!replies.length && s.does) G.applyEffects({ hearts: s.does.hearts ? { [own]: s.does.hearts } : undefined, flags: s.does.flags, cash: s.does.cash }, { story: true, from });
}
// a reply to a story text: false when the story already went on without it (its effects don't happen then)
export function answer(e) {
  fields();
  if (!e || !e.story) return true;
  if (e.together) { LS.answeredTogether(S.together, e.step); return true; }
  const st = S.lgSt[e.legend]; if (!st) return true;
  return LS.answered(st, e.step, S.day);
}
// after its effects: joiners, Clem's rent, and a "together" scene that follows straight on
export function afterAnswer(e) {
  if (!e || !e.story) return;
  joiners(e.legend); rent(e.legend);
  if (e.together && S.together) { const x = LS.together(S.together, ctx('baileys')); if (x && x.straight_on) { LS.toldTogether(S.together, x, S.day); send(x.id, x.step, S.day, true); G.deliver(true); } }
}

// ---------------------------------------------------------------- headlines: arrive, leave, together, or a flag that was set
function addHead(id, head, sub) { fields(); S.lgHeads.push({ day: S.day, head: fam(id, head).toUpperCase(), sub: fam(id, sub || '') }); }
function heads(id, at) {
  fields();
  ((L(id) || {}).headlines || []).forEach((h, i) => {
    const k = id + '|' + h.at + '|' + i; if (S.lgHeadSeen[k]) return;
    if (at ? h.at === at : (!['arrive', 'leave', 'together'].includes(h.at) && S.flags[h.at] != null)) { S.lgHeadSeen[k] = S.day; addHead(id, h.head, h.sub); }
  });
}
// what the legends left in your own house: [{legend, piece, item, line}] not handed over yet. Ask whenever the house opens;
// each comes once (S.lgKept). Clover's decorating places the piece (a home.json frame)
export function keepsakes() {
  fields(); if (!S.lgKept) S.lgKept = [];
  let all = []; try { all = LS.keepsakes ? LS.keepsakes(S.legends, S.flags, S.lgSt, S.day) : []; } catch (e) { all = []; }   // the old friends' come when their story ends
  return all.filter(k => !S.lgKept.includes(k.piece));
}
// call once a keepsake is really in the house, so it isn't handed over twice
export function kept(piece) { fields(); if (!S.lgKept) S.lgKept = []; if (!S.lgKept.includes(piece)) S.lgKept.push(piece); }
// the paper takes up to two legend headlines a day, oldest first, before its own
export function paperHeads() { fields(); return S.lgHeads.splice(0, 2); }
