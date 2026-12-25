// What a random tenant is working toward (data/wants.json) and what they're hiding (data/hidden_stories.json): who gets which, and which step
// comes next. One want and one secret each, never the same one as a neighbor, and never one the player has already seen in this save.
// Never for the named people, the hand-written ones, the legends, Phil or the Baileys. No drawing and no saving: the caller keeps `T` in the save.
//   start()                      `T` for the save (plain data), one for the whole town. An old save has none yet: start it on load, morning() does the rest
//   morning(T, ctx)              once a day: hands out wants and secrets, drops the ones whose tenant has gone, and picks today's step. Returns
//                                {close: [ids whose buttons go away], play: null or {pid, about: 'wants' or 'secrets', id, step: {id, kind, say, replies}, end: null, 'good', 'bad' or 'mid',
//                                 set: [flags to set now], leaves: null, 'soon' (they've given notice) or 'lease' (they won't renew)}}
//   told(T, play, day)           it was shown
//   answered(T, stepId, day)     a reply was picked: true, or false when the story already went on without it (then nothing in the reply happens)
//   book(T, person)               lines for the Tenant Book: [{about, text, end}]. A want once they've brought it up, a secret once it's out
// ctx: {day, seed: S.seed, folk: [{p: the made person, moved: the day they moved in, until: the day the lease ends, house: 'trailer'...}], hearts: id => 0 to 5, flags, also: w => SPK.matches(w)}
import { PM, dial, dice, pickW, piecesOf, fillIn, isCleanHouse, cleanLine, isProtected } from './peoplemaker.js';
const KINDS = ['wants', 'secrets'], arr = v => (v == null ? [] : [].concat(v)), on = (F, f) => !!F && F[f] != null && F[f] !== false;
const gap = () => Math.max(4, dial('story_days_between', 4)), WAIT = () => dial('story_waits_for_answer', 14);

export const start = () => ({ v: 1, last: 0, used: {}, ppl: {} });
// may this person have it? A story's never / needs use the same words as leans, plus home:, pet: and house:trailer
const KNOWN = new Set(['you', 'day', 'weather', 'season', 'time', 'houses']);
const eligible = p => !!(p && p.made) && !p.named && !p.legend && !p.protected && !isProtected(p.id);
function fits(q, p, bits, other) {
  if (arr(q.never).some(x => bits.includes(x)) || (q.needs && !arr(q.needs).some(x => bits.includes(x)))) return false;
  if (other && (arr(q.not_with).includes(other) || arr((PM.wants[other] || PM.secrets[other] || {}).not_with).includes(q.id))) return false;
  if (isCleanHouse(p) && !(q.kids_ok && cleanLine(JSON.stringify([q.steps, q.endings])))) return false;
  return !(fillIn(JSON.stringify([q.steps, q.endings || 0]), p).match(/\{(\w+)\}/g) || []).some(x => !KNOWN.has(x.slice(1, -1)));      // a detail this person hasn't got
}
export function assign(T, c) {
  const close = [], here = new Set(c.folk.map(f => f.p.id)), held = new Set();
  for (const pid of Object.keys(T.ppl)) {
    if (here.has(pid)) { for (const k of KINDS) if (T.ppl[pid][k]) held.add(T.ppl[pid][k].id); continue; }
    for (const k of KINDS) { const s = T.ppl[pid][k]; if (!s) continue; if (s.open) close.push(s.open); if (T.used[s.id] && !T.used[s.id].end) T.used[s.id].end = 'left'; }     // the story leaves with them
    delete T.ppl[pid];
  }
  for (const f of c.folk) {
    if (!eligible(f.p)) continue;
    const mine = T.ppl[f.p.id] || (T.ppl[f.p.id] = {}), bits = piecesOf(f.p).concat(f.house ? 'house:' + f.house : []);
    for (const k of KINDS) {
      if (mine[k] || !Object.keys(PM[k]).length) continue;
      const w = {}, other = (mine[k === 'wants' ? 'secrets' : 'wants'] || {}).id;
      for (const id in PM[k]) { const q = PM[k][id]; if (held.has(id) || T.used[id] || !fits(q, f.p, bits, other)) continue; w[id] = 1; for (const b of bits) if ((q.leans || {})[b]) w[id] += q.leans[b]; }
      if (!Object.keys(w).length) continue;                                      // all of them taken: this person gets one when one is free
      const r = dice('story|' + c.seed + '|' + k + '|' + f.p.id), id = pickW(r, w), q = PM[k][id];
      // the first step counts from the day they moved in. An old save's tenants start over the next two weeks or so
      const due = Math.max((f.moved || 0) + q.steps[0].after + Math.floor(r() * 4), c.day + 1 + ((f.moved || 0) < c.day - 7 ? Math.floor(r() * 12) : 0));
      mine[k] = { id, n: 0, due, last: 0 }; held.add(id);
    }
  }
  return close;
}
const rnd = (c, s) => Math.floor(dice('gap|' + c.seed + '|' + s.id + '|' + s.n)() * 4);                  // 0 to 3 extra days
function dueOf(q, s, c) {                                                       // what this story would play now: {step, end, at}, or null while it waits
  if (s.end || (s.open && c.day < s.last + WAIT())) return null;
  const step = q.steps[s.n], need = step && arr((step.when || {}).flag);
  if (!s.n) return { step, at: s.due };
  if (step && (!need.length || need.some(f => on(c.flags, f)))) return { step, at: Math.max(s.last, s.ans || 0) + Math.max(gap(), step.after) + rnd(c, s) };
  if (!q.endings) return null;
  const E = q.endings, end = ['good', 'bad'].find(k => E[k] && E[k].when && arr(E[k].when.flag).some(f => on(c.flags, f))) || 'mid';
  return E[end] ? { step: Object.assign({ kind: 'text' }, E[end], { id: q.id + '_' + end }), end, at: Math.max(s.last, s.ans || 0) + 4 + rnd(c, s) } : null;
}
const heartsOk = (step, h) => { const w = (step.when || {}).hearts; return !w || (Math.floor(h + .001) >= w[0] && Math.floor(h + .001) <= w[1]); };
const others = w => { const o = Object.assign({}, w); delete o.hearts; delete o.flag; return Object.keys(o).length ? o : null; };
export function morning(T, c) {
  const close = assign(T, c), can = [];
  for (const f of c.folk) for (const k of KINDS) {
    const s = (T.ppl[f.p.id] || {})[k], q = s && PM[k][s.id]; if (!s || !q) continue;
    if (s.open && c.day >= s.last + WAIT()) { close.push(s.open); s.open = null; }     // never answered: the buttons go away and life goes on
    const d = dueOf(q, s, c); if (!d || c.day < d.at) continue;
    if (!s.n && f.until != null && f.until - c.day < 14) continue;               // about to leave: nothing new starts
    if (!d.end && !heartsOk(d.step, c.hearts(f.p.id))) continue;
    const w = others(d.step.when || {}); if (w && c.also && !c.also(w)) continue;
    if (Math.max((T.ppl[f.p.id].wants || {}).last || 0, (T.ppl[f.p.id].secrets || {}).last || 0) > c.day - 2) continue;      // not two days running from the same person
    can.push({ f, k, s, q, d, r: dice(c.seed + '|' + c.day + '|' + s.id)() });
  }
  if (!can.length || T.last >= c.day) return { close, play: null };
  can.sort((a, b) => a.d.at - b.d.at || a.r - b.r);                              // whoever has waited longest. One a day for the whole town
  const { f, k, q, d } = can[0], F = s => fillIn(s, f.p);
  const step = { id: d.step.id, kind: d.step.kind || 'text', say: arr(d.step.say).map(F), replies: (d.step.replies || []).map(r => Object.assign({}, r, { label: F(r.label), then: arr(r.then).map(F) })) };
  return { close, play: { pid: f.p.id, about: k, id: q.id, step, end: d.end || null, set: d.end ? [q.id.toUpperCase() + '_END_' + d.end.toUpperCase()] : [], leaves: (d.end && d.step.leaves) || null } };
}
export function told(T, x, day) {
  const s = (T.ppl[x.pid] || {})[x.about]; if (!s) return;
  if (!x.end) s.n++; else s.end = x.end;
  s.last = T.last = day; s.open = (x.step.replies || []).length ? x.step.id : null;
  const u = T.used[x.id] || (T.used[x.id] = { by: x.pid, from: day }); u.day = day;
  if (x.end || (x.about === 'secrets' && s.n >= PM.secrets[x.id].steps.length)) { u.end = s.end = x.end || 'out'; }
}
export function answered(T, stepId, day) {
  for (const pid in T.ppl) for (const k of KINDS) { const s = T.ppl[pid][k]; if (s && s.open === stepId) { s.open = null; s.ans = day; return true; } }
  return false;
}
export function book(T, p) {
  return KINDS.map(k => [k, (T.ppl[p.id] || {})[k]]).filter(([k, s]) => s && PM[k][s.id] && (k === 'wants' ? s.n > 0 : s.end)).map(([k, s]) => ({ about: k, text: fillIn(PM[k][s.id].book, p), end: s.end || null }));
}
