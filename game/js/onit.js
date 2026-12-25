// "I'm on it" (Fern): what you promise a fed-up tenant is something you can do.
// Answer a warning with "I'm on it" (or "Give me a few days", or "Please stay") and their house goes on the To do list for a week. Any work on that
// house counts: a round by hand, a crew sent, a repair. The next morning they aren't fed up any more and like you a little better.
// Leave it and the line goes away by itself. Never one of the five or a house with children, and not while a repair there already has a line.
// Numbers: data/game.json on_it. The save: S.onit = { <tenant>: { day, lot } }
import * as G from './game.js';
import { D, S } from './game.js';
import * as F from './folk.js';
import { addTodo } from './calm.js';

const R = () => (D.game && D.game.on_it) || { days: 0, points: 0 };
const WORK = /^(booked_|fixed_|small_job_short)/;
const mine = (t, o) => !!(S.tenants[t] && S.tenants[t].house === o.lot && G.owned(o.lot));
// anything done there since you said it: today's and yesterday's list of what happened, or a repair somebody's booked for
const worked = o => [S.yest, S.mem].some(m => m && m.day >= o.day && (m.log || []).some(x => x.house === o.lot && WORK.test(x.k) && x.ok !== false)) || G.problemsAt(o.lot).some(p => p.fixAt);

G.PROMISE.said = t => { const st = S.tenants[t]; if (!st || !st.house || G.realOf(t) || F.isProtected(t) || F.cleanLot(st.house)) return; (S.onit = S.onit || {})[t] = { day: S.day, lot: st.house }; };
G.mornings.push((d, news) => {
  for (const [t, o] of Object.entries(S.onit || {})) {
    if (!mine(t, o)) { delete S.onit[t]; continue; }
    if (worked(o)) {
      const st = S.tenants[t]; st.sour = 0; st.warn = 0; G.addPts(t, R().points); delete S.onit[t];
      news.push({ t: 'good', text: `You told ${G.cast(t).name} you'd see to ${G.lot(o.lot).address}, and you did. ♥` });
    } else if (d - o.day >= R().days) delete S.onit[t];
  }
});
addTodo(() => Object.entries(S.onit || {}).filter(([t, o]) => mine(t, o) && !worked(o) && !G.problemsAt(o.lot).length).map(([t, o]) => ({
  id: 'onit_' + t, text: `Fix something for ${G.senderName(t)}`, sub: G.lot(o.lot).address, rank: 25, lot: o.lot,
  go: ui => { ui.openHouse(o.lot); const t0 = performance.now(), w = () => { if (ui.screen === 'house' && ui.houseId === o.lot && !ui.atHome) return setTimeout(() => { if (ui.screen === 'house' && ui.houseId === o.lot) ui.openFix(o.lot, 'house'); }, 260); if (performance.now() - t0 < 9000) setTimeout(w, 80); }; setTimeout(w, 60); }
})));
