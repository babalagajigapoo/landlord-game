// What people say on their own inside a house: mutters at what they're doing, gripes about what's broken,
// little talks between people who live together, and the neighbors through the wall.
// One thing at a time, with a few seconds of quiet in between: never a wall of bubbles.
import * as G from './game.js';
import { S } from './game.js';
import * as SPK from './speech.js';
import { readSecs } from './pixel.js';
import * as F from './folk.js';
import { atWork } from './biz/own.js';

let quiet = 5, busyUntil = 0, t = 0, lastLot = null;
// a talk between housemates plays one line at a time: the next starts when the last bubble is gone (or tapped away)
let talkQ = [], talkWho = null, talkGap = 0;
const WALLED = /duplex|apartment|rowhouse|triplex|fourplex/;

export function tick(dt, house, ui) {
  t += dt;
  if (!house || !house.lotId || window.__freeze) return;
  if (house.lotId !== lastLot) { lastLot = house.lotId; quiet = 4 + Math.random() * 3; busyUntil = 0; talkQ = []; talkWho = null; }
  if (talkQ.length || talkWho) {
    if (talkWho && house.people.includes(talkWho) && (talkWho.bubble || (talkWho.bubbles && talkWho.bubbles.length))) return;
    if (talkWho) { talkWho = null; talkGap = 0.6; }
    if (talkGap > 0) { talkGap -= dt; return; }
    const n = talkQ.shift();
    if (n && house.people.includes(n.p)) { house.say(n.p, n.text, readSecs(n.text)); talkWho = n.p; }
    if (!talkQ.length && !talkWho) quiet = 4 + Math.random() * 3;
    return;
  }
  const ppl = (house.people || []).filter(p => !p.hidden && !p.me && !p.voice);
  // somebody is already talking (a chat, a pick-up, a poke): wait for it, then a few seconds more
  if (ppl.some(p => p.bubble || (p.bubbles && p.bubbles.length)) || (ui && ui.chat) || t < busyUntil) { quiet = Math.max(quiet, 3 + Math.random() * 2); return; }
  quiet -= dt;
  if (quiet > 0) return;
  quiet = 7 + Math.random() * 8;
  const awake = ppl.filter(p => (p.state === 'act' || p.state === 'wait') && house.useOf(p) !== 'bed');
  const r = Math.random();
  // 1. a talk between housemates
  if (awake.length >= 2 && r < 0.3) {
    const tk = SPK.talk('home', awake.map(p => p.id), F.cleanLot(house.lotId) ? { clean: F.lineOk } : {});
    if (tk) return play(house, tk, awake);
  }
  // 2. the neighbors through the wall (shared walls only)
  const l = G.lot(house.lotId);
  if (r < 0.42 && l && WALLED.test(l.type || '') && !house.home) {
    // only people who live in town now, and not in this house (Posey: a wall talk played for people who'd never moved in)
    const near = [...new Set(SPK.SP.talks.filter(x => x.where === 'wall').flatMap(x => x.who))].filter(id => S.tenants[id] && S.tenants[id].house && S.tenants[id].house !== house.lotId && !atWork(id));
    const tk = near.length ? SPK.talk('wall', near, F.cleanLot(house.lotId) ? { clean: F.lineOk } : {}) : null;
    if (tk && ui && ui.wallTalk) { busyUntil = t + ui.wallTalk(tk) + 2; return; }
  }
  if (!awake.length) return;
  const p = awake[Math.floor(Math.random() * awake.length)];
  // 3. a gripe about something broken (more often the worse it is)
  const probs = G.problemsAt(house.lotId).filter(x => !x.fixAt);
  if (probs.length && Math.random() < 0.4 + 0.15 * Math.max(...probs.map(x => x.stage))) {
    const pr = probs[Math.floor(Math.random() * probs.length)];
    const line = SPK.gripe(p.id, pr.type, pr.stage);
    if (line) { house.say(p, line); return; }
  }
  // 4. a mutter at whatever they're doing
  const line = SPK.mutter(p.id, house.useOf(p) || 'any');
  if (line) house.say(p, line);
}
function play(house, tk, ppl) {
  talkQ = tk.lines.map(([who, text]) => ({ p: ppl.find(q => q.id === who), text })).filter(x => x.p);
  talkWho = null; talkGap = 0;
}
