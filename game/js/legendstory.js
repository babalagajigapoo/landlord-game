// Which step of a legend's story comes next (legends.json "story"). Written so nothing gets lost when somebody never answers.
// Rules: notes/round2/hooks_posey.md and hooks_moss2.md. No drawing and no saving: the caller keeps `st` in the save.
//   start(day, again, prev)           `st` for a legend who moved in on that day (plain data). again: they've lived here before (S.legends.gone[id] != null). prev: their `st` from last time, so it knows
//                                     which stay this is: 1 plays the story, 2 and up play the "returns" scenes with that "year", and after those there's only chats
//   next(id, st, ctx)                 null, or {step, set: [flags to set first], close: [step ids whose buttons go away], moves_out: true if they leave with this step}
//   told(st, x, day)                  the answer of next() was shown
//   answered(st, stepId, day)         a reply was picked: true, or false when the story already went on without it
// ctx: {day, flags, until: the day they move out (null when open-ended), moved_out: the day they left (null while they live here), weather, season, holiday, weekday, time, legends: S.legends,
//       also: a function for any other `when` word (rep, houses_min...), like w => SPK.matches(w)}
// Scenes for two legends who know each other ("together" lists): each plays once, one a day in all, and only while the legend whose list it's in lives here.
//   startTogether()                   `tg` for the save, one for the whole town
//   together(tg, ctx)                 null, or {id: whose list, step}. `after` counts from the first day its `when` was true. Call it every day
//   toldTogether(tg, x, day)          it was shown
//   answeredTogether(tg, stepId)      its reply was picked. Then call together() again right away: a scene that "follows" it comes back with straight_on: true,
//                                     to play on the same visit. It doesn't count toward the one a day
import { PM, legendWhen, livesHere, allowed, isFriend } from './peoplemaker.js';
import { seasonOf } from './clock.js';
// the step on the day they go, and the ones after they've gone, for the entries that don't mark them (hooks_posey.md)
const LEAVES = { oldmoney: ['om_12'], mystery: ['my_11'], phil: ['phil_12'], baileys: ['baileys_12'], lulu: ['lulu_12'], dave: ['dave_11'], singer: ['singer_11'], nick: ['nick_11'] };
const AFTER = { mystery: ['my_12'], dave: ['dave_12'], singer: ['singer_12'], nick: ['nick_12'] };
const MEET = new Set(['phil_t01', 'baileys_t01']);                              // only from whoever moves in second, and only one of them ever
const SILENT = { wr_11: ['WR_LOSE'] };                                          // never answered, and no time left to wait: what happens instead
const on = (F, f) => (Array.isArray(F) ? F.includes(f) : !!F && F[f] != null && F[f] !== false), arr = v => (v == null ? [] : [].concat(v));
const picks = s => [...arr((s.when || {}).flag), ...arr((s.when || {}).not_flag)];                                                    // the flags that decide if this step plays
const anyOf = (a, f) => !a.length || a.some(f);                                  // a list of flags means any of them, like speech.js
const fits = (s, F) => anyOf(arr((s.when || {}).flag), f => on(F, f)) && !arr((s.when || {}).not_flag).some(f => on(F, f));
const sets = s => (s.replies || []).flatMap(r => arr((r.does || {}).flags));
const isLast = (id, s) => !!s.leaving || (LEAVES[id] || []).includes(s.id), isAfter = (id, s) => !!s.after_moveout || (AFTER[id] || []).includes(s.id);
const today = (s, c) => ['weather', 'season', 'holiday', 'weekday'].every(k => (s.when || {})[k] == null || arr(s.when[k]).includes(c[k])) && legendWhen(s.when, c.legends) && (!c.also || c.also(s.when || {}));
const stem = s => s.one_of || String(s.id).replace(/(\d)[a-z]$/, '$1');         // wr_12a and wr_12b: only one of them plays, so only one counts
// how many days a step still fits this season (a step without one, or with versions for every season, always fits)
function seasonLeft(s, day) { const w = arr((s.when || {}).season); if (!w.length || s.one_of) return Infinity; let n = 0; while (n < 112 && w.includes(seasonOf(day + n))) n++; return n >= 112 ? Infinity : n; }
export function start(day, again, prev) {
  const nth = prev ? (prev.nth || (prev.again ? 2 : 1)) + 1 : again ? 2 : 1;
  return { nth, old: prev ? [...new Set([...(prev.old || []), ...prev.done])] : [], last: day, done: [], skip: [], open: [], shut: [], ans: {} };
}
// what plays on their nth stay: the story, then the "returns" scenes with that "year" (no year means 2), then nothing but chats. Never a scene that was ever shown before
export const scenes = (id, st) => { const L = PM.legends[id] || {}, n = st.nth || (st.again ? 2 : 1), old = st.old || []; return (n === 1 ? L.story || [] : (L.returns || []).filter(s => (s.year || 2) === n)).filter(s => !old.includes(s.id)); };
export function next(id, st, c) {
  const L = PM.legends[id]; if (!L || !st) return null;
  const story = scenes(id, st), by = Object.fromEntries(story.map(s => [s.id, s])), played = new Set(st.done.map(i => stem(by[i] || { id: i }))), can = s => !played.has(stem(s)) && !st.skip.includes(s.id), out = c.moved_out;
  const asks = s => st.open.filter(i => by[i] && sets(by[i]).some(f => picks(s).includes(f)));                                       // unanswered steps this one is waiting on
  const give = (step, set = [], moves_out = false) => ({ step, set, close: asks(step), skip: story.slice(0, story.indexOf(step)).filter(s => can(s) && stem(s) !== stem(step) && !fits(s, c.flags)).map(s => s.id), moves_out });
  if (out != null) { const s = story.find(x => isAfter(id, x) && can(x) && fits(x, c.flags) && today(x, c)); return s && c.day >= Math.max(out, st.last) + s.after ? give(s) : null; }
  // a friend stays on after the story. Its last scene waits up to two weeks for the ones still to come (Alexis's needs rain), and after it there's only chats
  const end = isFriend('lg_' + id) && (st.nth || 1) === 1 ? story[story.length - 1] : null; if (end && st.done.includes(end.id)) return null;
  const fixed = c.until != null, bye = story.filter(s => fixed && isLast(id, s) && can(s)), mid = story.filter(s => !isAfter(id, s) && !(fixed && isLast(id, s)));
  if (fixed && c.day >= c.until) { const s = bye.find(x => fits(x, c.flags) && legendWhen(x.when, c.legends)); return s ? give(s, [], true) : null; }
  // a season about to end: the steps that need it go first, 3 days apart, so they aren't lost
  if (st.done.length) {
    const ends = mid.filter(s => can(s) && today(s, c) && fits(s, c.flags) && !asks(s).length && seasonLeft(s, c.day) < Infinity), s = ends[0];
    if (s && c.day >= st.last + 2 && seasonLeft(s, c.day) <= 3 * ends.length && !(s.when.time && c.time && !arr(s.when.time).includes(c.time))) return give(s);
  }
  for (let i = 0; i < mid.length; i++) {
    const s = mid[i]; if (!can(s) || !today(s, c)) continue;
    if (s === end && c.day < st.last + s.after + 14 && mid.some(x => x !== s && can(x) && fits(x, c.flags) && legendWhen(x.when, c.legends))) return null;
    // the days the rest of the story still needs before they move out. When that's all there is, there's no more waiting
    let need = bye.length ? bye[0].after : 0; const seen = new Set([stem(s)]);
    for (const x of mid.slice(i + 1)) if (can(x) && !seen.has(stem(x)) && legendWhen(x.when, c.legends)) { need += x.after; seen.add(stem(x)); }
    const latest = fixed ? c.until - need : Infinity, soonest = st.last + (st.done.length ? 1 : 0), asked = asks(s);
    if (asked.length && c.day < Math.max(soonest, latest)) return null;         // it depends on an answer: hold it until they give one
    const set = asked.flatMap(k => SILENT[k] || []), F = set.length ? k => on(c.flags, k) || set.includes(k) : null;
    if (F ? !(anyOf(arr((s.when || {}).flag), F) && !arr((s.when || {}).not_flag).some(F)) : !fits(s, c.flags)) continue;
    const from = Math.max(st.last, ...story.filter(x => st.ans[x.id] != null && sets(x).some(f => picks(s).includes(f))).map(x => st.ans[x.id]));      // "after" counts from the answer when the answer picked this step
    if (c.day < Math.max(soonest, Math.min(from + s.after, latest))) return null;
    if (s.when && s.when.time && c.time && !arr(s.when.time).includes(c.time)) return null;                                          // later today
    return give(s, set, isLast(id, s));
  }
  return null;
}
export function told(st, x, day) {
  st.open = st.open.filter(i => !x.close.includes(i)); st.shut.push(...x.close); st.skip.push(...x.skip); st.done.push(x.step.id); st.last = day;
  if ((x.step.replies || []).length) st.open.push(x.step.id);
}
export function answered(st, stepId, day) { if (!st.open.includes(stepId)) return false; st.open = st.open.filter(i => i !== stepId); st.ans[stepId] = day; return true; }

export const startTogether = () => ({ first: {}, done: [], ans: [], last: 0 });
const meets = (tg, id, s, L) => !MEET.has(s.id) || (!tg.done.some(x => MEET.has(x)) && [].concat(s.when.here || []).every(o => (id === 'phil' ? L.lived[id] >= L.lived[o] : L.lived[id] > L.lived[o])));
export function together(tg, c) {
  let due = null;
  for (const id in PM.legends) for (const s of PM.legends[id].together || []) if (s.follows && tg.ans.includes(s.follows) && !tg.done.includes(s.id) && fits(s, c.flags)) return { id, step: s, straight_on: true };
  for (const id in PM.legends) for (const s of PM.legends[id].together || []) {
    if (!allowed(s) || s.follows || tg.done.includes(s.id) || !livesHere(id, c.legends) || !legendWhen(s.when, c.legends) || !fits(s, c.flags) || !meets(tg, id, s, c.legends)) continue;
    if (tg.first[s.id] == null) tg.first[s.id] = c.day;
    if (!due && tg.last !== c.day && c.day >= tg.first[s.id] + (s.after || 0) && today(s, c) && !(s.when && s.when.time && c.time && !arr(s.when.time).includes(c.time))) due = { id, step: s };
  }
  return due;
}
export function toldTogether(tg, x, day) { tg.done.push(x.step.id); if (!x.straight_on) tg.last = day; if (!(x.step.replies || []).length) tg.ans.push(x.step.id); }
export function answeredTogether(tg, stepId) { if (tg.done.includes(stepId) && !tg.ans.includes(stepId)) tg.ans.push(stepId); }
// What the legends have left in your house so far: [{legend, piece: a frame in home.json, item, line}]. Work it out again whenever the house opens and put in what isn't there yet.
// Their usual thing comes the day they first leave. The trophy is Pym's: the reply that says it can go on your shelf sets OM_TROPHY
const LEFT = { oldmoney: 'chandelier', mystery: 'jigsaw_street', phil: 'toolbox', baileys: 'sunday_plate', lulu: 'paintbrush', dave: 'library_card', singer: 'framed_record', nick: 'nick_gift', oldlandlord: 'rubber_plant', wrestler: 'wrestler_table', inspector: 'city_vest', clem: 'skillet' };
// The three friends don't leave, so theirs comes when their story ends: the day its last scene is answered, or 3 days later if it never is. lgSt: S.lgSt. day: S.day
const GAVE = { hannah: 'hannah_plant', alexis: 'alexis_tape', pablo: 'pablo_label' };
export function storyOver(id, st, day) {
  const S0 = (PM.legends[id] || {}).story || [], e = S0[S0.length - 1]; if (!e || !st) return false;
  return (st.old || []).includes(e.id) || (st.done.includes(e.id) && (!st.open.includes(e.id) || day == null || day >= st.last + 3));
}
export function keepsakes(legends, flags = {}, lgSt = {}, day = null) {
  const gone = (legends || {}).gone || {}, out = Object.keys(LEFT).filter(id => gone[id] != null && PM.legends[id]).map(id => ({ legend: id, piece: 'legend_' + (id === 'mystery' && on(flags, 'MY_KEPT_PIECE') ? 'jigsaw_street_gap' : LEFT[id]), item: (PM.legends[id].leaves || {}).item || '', line: (PM.legends[id].leaves || {}).line || '' }));
  for (const id in GAVE) if (PM.legends[id] && storyOver(id, (lgSt || {})[id], day)) { const l = PM.legends[id].leaves || PM.legends[id].keepsake || {}; out.push({ legend: id, piece: 'legend_' + GAVE[id], item: l.item || '', line: l.line || '' }); }
  if (on(flags, 'OM_TROPHY')) out.push({ legend: 'oldmoney', piece: 'legend_pym_trophy', item: "Pym's bowling trophy", line: 'He comes by now and then to dust it.' });
  return out;
}
