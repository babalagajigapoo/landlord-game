// Fix It Up, the learning half of the rules (round 4 step 2, Kip): five families, their classes and kits, and the
// best grade you can reach (RENOVATIONS.md section 3, with Rook's call that the Breaker Box and Guard the Driveway are
// middle jobs). Anybody can try any job; what's locked is the best grade. No pictures, no page, no game.js.
// Every number is in data/fix_rules.json ("learning").
//
// The player's learning lives in S.fix.learn: { cur: family or null, fam: { family: { cls, clsDone, adv, advDone,
// kit, jobs, ownJobs, matched: { job: n } } } }
//
//   setRules(json)                       once, with data/fix_rules.json
//   step(L, job)                         0 nothing, 1 the class, 2 + own kit, 3 + good kit + four jobs, 4 + the advanced class
//   best(L, job)                         the best grade you can reach on that job now
//   gradeOfRound(job, step, q, mistakes) a round's grade from how well it went (q 0..100), never above the best; S+ needs a
//                                        much higher score and no mistakes
//   next(L, job, level)                  what raises it next: { now, next, what }
//   classOpen / classEvening / buyKit / jobDone / autoDo

let R = null;
export function setRules(rules) { R = rules; return R; }
const L0 = () => { if (!R || !R.learning) throw new Error('fix/classes: setRules first'); return R.learning; };
const G = () => R.grades;
const gi = g => G().indexOf(g);

export const families = () => L0().families;
export const jobs = () => L0().jobs;
export const job = id => L0().jobs[id];
export const familyOf = id => (L0().jobs[id] || {}).family;
export const kindOf = id => (L0().jobs[id] || {}).kind || 'middle';
export const jobsIn = fam => Object.keys(L0().jobs).filter(j => L0().jobs[j].family === fam);

// ---------------------------------------------------------------- the player's learning
export function learn(S) { S.fix = S.fix || {}; const L = S.fix.learn = S.fix.learn || {}; L.fam = L.fam || {}; if (L.cur === undefined) L.cur = null; return L; }
export function fam(L, f) { L.fam = L.fam || {}; return L.fam[f] || (L.fam[f] = { cls: 0, clsDone: false, adv: 0, advDone: false, kit: 'borrowed', jobs: 0, ownJobs: 0, matched: {} }); }

// the step on the best-grade table for one job
export function step(L, id) {
  const j = job(id); if (!j) return 0;
  const s = fam(L, j.family), P = L0().practice_jobs;
  const classed = s.clsDone || !!j.no_class;
  if (!classed) return 0;
  if (s.kit === 'good' && s.jobs >= P) return s.advDone ? 4 : 3;
  if (s.kit === 'own' || s.kit === 'good') return 2;
  return 1;
}
// the best grade at a step, by the job's kind. With Kelly's question 3 switched off, the easy jobs stop at S
export function capAt(id, st) {
  const C = L0().caps, kind = kindOf(id);
  const row = kind === 'easy' && R.switches && R.switches.diy_splus_on_easy_jobs === false ? C.easy_without_splus : C[kind];
  return row[Math.max(0, Math.min(4, st))];
}
export const best = (L, id) => capAt(id, step(L, id));

// a round's grade (the same rule as Sawyer's frame.js gradeOf): a really good round gets your best, a decent one
// one under, a messy one two or three under; with a low lock it's kinder
// mistakes: how many the game counted (undefined if it doesn't say). S+ needs a much higher score and no mistakes at all
export function gradeOfRound(id, st, q, mistakes) {
  const r = R.grade_from_round, top = gi(capAt(id, st));
  let d = r.drop_at.findIndex(v => q >= v); if (d < 0) d = r.drop_at.length;
  if (top <= gi(r.low_lock_top)) d = q >= r.low_lock_at[0] ? 0 : q >= r.low_lock_at[1] ? 1 : 2;
  const g = Math.max(0, top - d), sp = L0().splus;
  if (G()[g] === 'S+' && sp && !splusOk(q, mistakes)) return 'S';
  return G()[g];
}
export function splusOk(q, mistakes) { const sp = L0().splus; if (!sp) return true; if (q < sp.min_q) return false; if (!sp.no_mistakes) return true; return mistakes == null ? !!sp.missing_mistakes_ok : mistakes === 0; }

// what the card shows: "Best you can do: B. The good kit makes it an A."
export function next(L, id, level = 1) {
  const j = job(id), s = fam(L, j.family), st = step(L, id), now = capAt(id, st), F = families()[j.family], P = L0().practice_jobs;
  const out = (what, nst) => ({ now, next: capAt(id, nst), what, step: st });
  if (st === 0) return (level >= F.class_level) ? out('class', 1) : out('level ' + F.class_level, 1);
  if (st === 1) return out('own kit', 2);
  if (st === 2) {
    if (s.kit !== 'good') return out('good kit', s.jobs >= P ? 3 : 2);
    return out((P - s.jobs) + ' more jobs', 3);
  }
  if (st === 3) { const A = L0().advanced; if (level < A.level) return out('level ' + A.level, 4); if (s.ownJobs < A.own_tool_jobs) return out((A.own_tool_jobs - s.ownJobs) + ' more jobs with your own tools', 4); return out('advanced class', 4); }
  return { now, next: null, what: null, step: st };
}

// ---------------------------------------------------------------- classes: two evenings (advanced: three), one at a time
export function classOpen(L, f, level, adv) {
  const F = families()[f], s = fam(L, f), A = L0().advanced; if (!F) return { ok: false, why: 'no such class' };
  if (L.cur && L.cur !== f) return { ok: false, why: 'one class at a time' };
  if (!adv) { if (s.clsDone) return { ok: false, why: 'done' }; if (level < F.class_level) return { ok: false, why: 'level', need: F.class_level }; return { ok: true, price: L0().class.price, energy: L0().class.energy, evenings: L0().class.evenings }; }
  if (s.advDone) return { ok: false, why: 'done' }; if (!s.clsDone) return { ok: false, why: 'class first' };
  if (level < A.level) return { ok: false, why: 'level', need: A.level }; if (s.ownJobs < A.own_tool_jobs) return { ok: false, why: 'jobs', need: A.own_tool_jobs - s.ownJobs };
  return { ok: true, price: A.price, energy: A.energy, evenings: A.evenings };
}
// one evening of a class (the price is paid on the first evening; a missed evening keeps your place)
export function classEvening(L, f, level, adv) {
  const o = classOpen(L, f, level, adv); if (!o.ok) return o;
  const s = fam(L, f), k = adv ? 'adv' : 'cls', first = s[k] === 0;
  s[k]++; L.cur = f;
  const done = s[k] >= o.evenings; if (done) { s[adv ? 'advDone' : 'clsDone'] = true; L.cur = null; }
  return { ok: true, pay: first ? o.price : 0, energy: o.energy, done, evening: s[k], of: o.evenings };
}
export function kitPrice(f, kit) { const F = families()[f]; return kit === 'own' ? F.own_kit : kit === 'good' ? F.good_kit : 0; }
// buying the good kit straight away is fine; a kit is never sold back down
export function buyKit(L, f, kit) { const s = fam(L, f), K = L0().kits; if (K.indexOf(kit) <= K.indexOf(s.kit)) return { ok: false, why: 'have it' }; s.kit = kit; return { ok: true, price: kitPrice(f, kit) }; }

// a job done yourself: practice, jobs with your own tools, and how often you've matched your best (for auto-do)
export function jobDone(L, id, grade, stepUsed) {
  const j = job(id); if (!j) return;
  const s = fam(L, j.family); s.jobs++; if (s.kit !== 'borrowed') s.ownJobs++;
  if (gi(grade) >= gi(capAt(id, stepUsed == null ? step(L, id) : stepUsed))) s.matched[id] = (s.matched[id] || 0) + 1;
}
// auto-do: once you've matched your best twice. Same energy, one grade under your best
export function autoDo(L, id) {
  const j = job(id), s = fam(L, j.family), r = R.rounds;
  if ((s.matched[id] || 0) < r.auto_do_after_matching_best) return null;
  return G()[Math.max(0, gi(best(L, id)) - r.auto_do_grades_under_best)];
}

// the whole table, for a check or a screen: { job: [step0..step4] }
export function table() { const o = {}; for (const id in jobs()) o[id] = [0, 1, 2, 3, 4].map(st => capAt(id, st)); return o; }
