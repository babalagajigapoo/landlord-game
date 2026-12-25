// The calm rule (Fern, 2026-12-24; notes/money: "one letter at a time"). The bank, Town Hall, the street manager and giving notice all ask here first,
// so the game never sends two big letters at once, and nothing brand new comes within 5 days of another brand new thing. Whoever asked first goes first.
//
//   letters.ask(id, { isNew, must, days })   true: go ahead and send it now; it's the one letter that's out till letters.done(id) (or 10 days, or days).
//                                            false: not today. Ask again tomorrow morning; you keep your place in the line.
//       isNew   the first one of its kind the player has ever had (a first loan, a first manager...)
//       must    it can't wait (a bill, Grandma): always true. Everybody else still waits till it's done
//       fun     an invitation (an auction, a fight to settle, the garden, a vote): gives way to everybody else. It goes only on a quiet morning, one at a time, and while it's
//               waiting for an answer it holds nobody up (Rook, 2026-12-25: an auction nobody answered was keeping the bank and the deposits waiting)
//   letters.done(id)                         it's answered, or over. The next one may come tomorrow
//   letters.drop(id)                         you don't want your place in the line any more
// Sending one, with the answers and the tidying up done for you:
//   letters.on(id, (what, letter) => {...})  once, when your file loads: what is the answer's `do`, or 'none' when nobody answered in time. Give back a list of
//                                            bubbles to have them said instead of the answer's own `then`
//   letters.send(id, { from, say: [...], replies: [{ label, then: [...], do: 'yes' }], days, at })   an ordinary text. Answering calls your on() and done(id)
//   letters.open()                           [{ id, from, day }]: the ones waiting for an answer (for the To do list)
// Saved in S.letters = { out: { id: { day, until, dyn, from } }, line: [{ id, day, seen }], fresh: day of the last brand new thing, last: day one last went out or was done }
import { S } from './game.js';
import * as G from './game.js';

export const RULE = { apart: 5, stays: 10 };           // data/money.json calm_rule sets the first
const HAND = {};
export const TODO = { add: null, drop: null };         // the To do list plugs in here: add({ id, from, text, go }) and drop(id)
function st() { const l = S.letters || (S.letters = { out: {}, line: [], fresh: null, last: null }); return l; }
export const isOut = id => !!(S && S.letters && S.letters.out[id]);
const blocked = isNew => isNew && st().fresh != null && S.day - st().fresh < RULE.apart;

export function ask(id, o = {}) {
  if (!S || G.SHOW.on) return false; const L = st(); if (L.out[id]) return false;
  if (o.fun) {
    const f = L.fun || (L.fun = { last: null, fresh: null }), soon = d => d != null && S.day - d < RULE.apart;
    if (Object.keys(L.out).length || L.last === S.day || f.last === S.day || L.line.some(x => S.day - x.seen <= 1)) return false;
    if (o.isNew && (soon(L.fresh) || soon(f.fresh))) return false;
    f.last = S.day; if (o.isNew) f.fresh = S.day; L.out[id] = { day: S.day, until: S.day + (o.days || RULE.stays), fun: 1 }; return true;
  }
  let me = L.line.find(x => x.id === id); if (!me) L.line.push(me = { id, day: S.day }); me.seen = S.day; me.isNew = !!o.isNew;
  L.line = L.line.filter(x => S.day - x.seen <= 1);     // somebody who stopped asking has gone home
  if (!o.must) {
    if (Object.values(L.out).some(x => !x.fun) || L.last === S.day || blocked(me.isNew)) return false;
    const first = L.line.find(x => !blocked(x.isNew)); if (first !== me) return false;
  }
  L.line = L.line.filter(x => x !== me); L.last = S.day; if (o.isNew) L.fresh = S.day;
  L.out[id] = { day: S.day, until: S.day + (o.days || RULE.stays) };
  return true;
}
export function done(id) { const L = st(), x = L.out[id]; if (!x) return; delete L.out[id]; if (x.fun) L.fun.last = S.day; else L.last = S.day; if (TODO.drop) TODO.drop(id); }
export function drop(id) { const L = st(); L.line = L.line.filter(x => x.id !== id); }
export function on(id, f) { HAND[id] = f; }
const LATE = [];                                         // letters whose names have a year or a gift in them can't be named when the file loads: ask whoever sent them (after closing the game with one waiting)
export function onAny(f) { LATE.push(f); }                // f(id) gives back the same kind of function on() takes, or nothing
function hand(id) { if (HAND[id]) return HAND[id]; for (const f of LATE) { const h = f(id); if (h) return h; } return null; }
export const _forget = id => { delete HAND[id]; };         // (a test: as if the game had been closed)
export function open() { return Object.entries(st().out).filter(([, x]) => x.dyn && (S.msgs.pending[x.from] || []).includes(x.dyn)).map(([id, x]) => ({ id, from: x.from, day: x.day })); }

export function send(id, o) {
  const x = st().out[id] || (st().out[id] = { day: S.day, until: S.day + (o.days || RULE.stays) }); if (o.days) x.until = S.day + o.days;
  const say = [].concat(o.say || []);
  x.from = o.from; x.dyn = G.dynText(o.from, 'letter_' + id, say, (o.replies || []).map(r => ({ label: r.label, then: [].concat(r.then || []), ...(r.shows ? { shows: r.shows } : {}), effects: Object.assign({}, r.effects || {}, { letter: { id, do: r.do } }) })), o.at || 'morning');
  if (!(o.replies || []).length) { delete x.dyn; done(id); }                   // nothing to answer: it's over as soon as it's sent
  else if (TODO.add) TODO.add({ id, from: o.from, text: say[0] || '' });
  return true;
}
// an answer came (game.js applyEffects), or nobody answered in time (every morning)
export function answered(e, ev) {
  const x = st().out[e.id]; if (!x) return; done(e.id); const h = hand(e.id), say = h && h(e.do, x);
  if (Array.isArray(say) && ev) { const r = (ev.replies || []).find(q => q.effects && q.effects.letter === e); if (r) r.then = say; }      // (on() may give back the bubbles to say, when they depend on today)
}
export function morning() {
  for (const [id, x] of Object.entries(st().out)) if (S.day >= x.until) {
    const l = x.dyn && S.msgs.pending[x.from]; if (l) { const i = l.indexOf(x.dyn); if (i >= 0) l.splice(i, 1); if (!l.length) delete S.msgs.pending[x.from]; }
    if (x.dyn) S.msgs.queue = S.msgs.queue.filter(q => q.id !== x.dyn);
    done(id); const h = hand(id); if (h) h('none', x);
  }
}
G.LETTERS.answered = answered; G.mornings.push(morning);
G.on((what, list) => { if (what === 'texts' && S && S.letters) for (const e of list || []) { const l = S.msgs.pending[e.from], i = l ? l.indexOf(e.id) : -1; if (i > 0 && Object.values(S.letters.out).some(x => x.dyn === e.id)) { l.splice(i, 1); l.unshift(e.id); } } });      // it gets answered before their small talk
