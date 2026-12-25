// Random tenants' wants and secrets joined into the game (Patty's tenantstory.js decides; this file sends the steps, takes the answers back and handles notice).
// Save: S.tst = tenantstory's T. Missing in an old save: it starts the first time that save's next morning comes, or on load with fields().
import { D, S } from './game.js';
import * as G from './game.js';
import * as SPK from './speech.js';
import * as F from './folk.js';
import * as TS from './tenantstory.js';

const hhOf = id => D.people.households.find(h => h.id === id);
function folk() {
  const out = [];
  for (const hid in S.hh || {}) { const h = hhOf(hid), info = S.hh[hid]; if (!h || !h.made || h.named || h.legend) continue; const l = G.lot(info.lot) || {};
    for (const p of h.people) if (S.tenants[p.id] && S.tenants[p.id].house) out.push({ p, moved: info.day || 1, until: info.until >= 999999 ? null : info.until, house: l.type }); }
  return out;
}
const ctx = who => ({ day: S.day, seed: S.seed, folk: who || folk(), hearts: id => G.hearts(id), flags: S.flags, also: w => SPK.matches(w) });
// on load and in a new game: an old save picks its wants and secrets here
export function fields() { if (!S.tst) S.tst = TS.start(); if (F.on()) close(TS.assign(S.tst, ctx())); }
function close(ids) {                                                           // the buttons of a step that went on without an answer
  for (const w in ids.length ? S.msgs.pending : {}) { S.msgs.pending[w] = S.msgs.pending[w].filter(t => !ids.some(id => String(t).startsWith('tst_' + id + '_'))); if (!S.msgs.pending[w].length) delete S.msgs.pending[w]; }
}
// Whoever moves out after a good ending sends a friend, so the kind answer never costs an empty house (Rook). The day they go, the house is listed at the same
// rent and the friend has already applied. a.sent = {name, line} on the application: who sent them, in the friend's own words
const FRIEND = {
  want_shop: "I was in {from}'s shop on Main last week and said I was looking for a place, and {from} wrote your number on the back of my receipt. Is it still open?",
  want_gig: 'I know {from} from the bowling alley. {from} said the house was opening up and that you answer when people call. Do you need the deposit up front, or can it wait till Friday?',
  want_warm: '{from} gave me a winter coat, and there was a note in the pocket with your number on it and "ask about the house." I\'m wearing the coat now. Is it still free?',
  want_house: 'I helped {from} carry the couch out, and I liked the house a little more every trip. {from} said to ask you before you put the sign up. Could I have it?',
  want_love: '{from} is moving in with my cousin and told me about the house, so I heard before anybody else did. You haven\'t already promised it to somebody, have you?',
  want_online: "{from} sent me. I've watched all the videos, so I've pretty much seen the kitchen already. Is it as small as it looks?" },
  ANY = "{from} told me you had a house opening up and said to ask you first. Is it still open?";
function friends(news) {
  const T = S.tst; if (!T.friends || !T.friends.length) return;
  for (const f of T.friends.slice()) {
    if (S.hh[f.hid]) continue;                                                  // still living there
    T.friends = T.friends.filter(x => x !== f);
    if (S.day < (f.soon ? f.day : f.until)) continue;                           // gone early for some other reason: nobody's sending friends then
    if (!(S.owned || []).includes(f.lot) || Object.values(S.hh).some(i => i.lot === f.lot) || !F.friendHousehold) continue;
    let h = null;
    for (let i = 0; i < 6 && !h; i++) { h = F.friendHousehold(f.lot); if (h && h.people.some(p => p.name === f.name)) { F.appEnded(h.id); h = null; } }   // "Tyson, sent by Tyson" would read like a mistake
    if (!h) continue;
    if (!S.listed) S.listed = {}; if (!S.apps) S.apps = [];
    if (!S.listed[f.lot]) S.listed[f.lot] = { level: f.level || 'fair', day: S.day, friend: 1 };
    S.apps.push({ id: 'a' + Math.random().toString(36).slice(2, 7), hh: h.id, lot: f.lot, day: S.day, until: S.day + 7, rent: f.rent, rentLevel: S.listed[f.lot].level, ref: f.from, sent: { name: f.name, line: (FRIEND[f.id] || ANY).replace(/\{from\}/g, f.name) } });
    if (news) news.push({ t: 'apps', lot: f.lot, text: `${f.name} sent a friend. ${G.names(h.people.map(p => p.id))} already want${h.people.length > 1 ? "" : "s"} ${G.lot(f.lot).address}.` });
  }
}
export function morning(news) {
  if (!F.on()) return; if (!S.tst) S.tst = TS.start();
  try { friends(news); } catch (e) { console.warn('friend', e); }
  let x = null; try { x = TS.morning(S.tst, ctx()); } catch (e) { console.warn('tenantstory', e); return; }
  close(x.close); const p = x.play; if (!p) return;
  const day = S.day, s = p.step, visit = s.kind === 'visit', id = 'tst_' + s.id + '_' + day, at = visit ? 'midday' : 'morning';
  S.msgs.dyn[id] = { id, from: p.pid, at, story: true, tst: s.id, visit, lead: visit ? `${G.senderName(p.pid)} came to your door.` : null, bubbles: s.say,
    replies: s.replies.map(r => { const d = r.does || {}, fx = {}; if (d.hearts) fx.hearts = { [p.pid]: d.hearts }; if (d.cash) fx.cash = d.cash; if (d.flags) fx.flags = d.flags.slice(); return { label: r.label, effects: fx, then: r.then }; }) };
  S.msgs.queue.push({ id, at, day });
  TS.told(S.tst, p, day);
  for (const f of p.set) G.setFlag(f);
  if (p.leaves) { const hid = Object.keys(S.hh).find(k => ((hhOf(k) || {}).people || []).some(q => q.id === p.pid)), info = S.hh[hid]; if (info) { info.leaving = true; (S.tst.friends = S.tst.friends || []).push({ from: p.pid, name: G.senderName(p.pid), id: p.id, hid, lot: info.lot, rent: info.rent, level: info.level, day: S.day, soon: p.leaves === 'soon', until: info.until }); if (p.leaves === 'soon') info.until = Math.min(info.until, day + 7); } }   // they said so: no renewal
}
// false when the story already went on without it: then the reply does nothing
export const answer = e => !e || !e.tst || !S.tst || TS.answered(S.tst, e.tst, S.day);
export const book = id => { const p = F.person(id); return p && S.tst ? TS.book(S.tst, p) : []; };
