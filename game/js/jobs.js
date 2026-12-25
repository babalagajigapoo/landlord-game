// Odd jobs: the want ads. Two a day (three from Level 5), a little comic story with one honest gamble.
// They cost energy and pay a little. Rent stays the real money.
import { D, S } from './game.js';
import * as G from './game.js';
import * as SPK from './speech.js';
import * as LV from './levels.js';
import { hash } from './clock.js';
import { say } from './words.js';

export const all = () => D.jobs || [];
export const job = id => all().find(j => j.id === id);
// outdoor jobs don't come up in rain or snow, unless the job asks for that weather
const OUTDOORS = new Set(['j_leaves', 'j_inflatable', 'j_corn_maze', 'j_scarecrow', 'j_tree_lot', 'j_potholes', 'j_worms', 'j_duck_count', 'j_kite',
  'j_repaint_lines', 'j_bees', 'j_pool', 'j_dog_wash', 'j_lemonade', 'j_ice_cream', 'j_wedding_dove', 'j_yard_sale', 'j_fireworks', 'j_lifeguard', 'j_hotdog_suit', 'j_ice_fish']);
const outdoors = j => j.outdoors != null ? !!j.outdoors : OUTDOORS.has(j.id) || /\b(rake|lawn|yard|park|pond|garden|roof|street|field|outdoor)\b/i.test(j.name || '');
const wet = () => ['rain', 'snow'].includes(G.weatherToday());
const weatherOk = j => !outdoors(j) || !wet() || !!(j.when && j.when.weather);
// better-paying jobs (top pay over $45) show up from Level 3
const allowed = j => (Math.max(...(j.pays || [0, 0])) <= 45 || LV.has('jobs2')) && SPK.matches(j.when, 'town') && weatherOk(j);
const pinned = j => !!(j.when && j.when.holiday);
export function today() {
  if (!S.jobs || S.jobs.day !== S.day) {
    const pool = all().filter(allowed);
    const recent = S.jobsSeen || (S.jobsSeen = {});
    const fresh = pool.filter(j => !(recent[j.id] && S.day - recent[j.id] < 6));
    const use = (fresh.length >= LV.jobsADay() ? fresh : pool).slice().sort((a, b) => hash(S.day * 17 + a.id.length, a.id.charCodeAt(2) || 1) - hash(S.day * 17 + b.id.length, b.id.charCodeAt(2) || 1));
    // a holiday job is pinned to the board on the day and the day before
    const pins = pool.filter(pinned), rest = use.filter(j => !pinned(j));
    const list = pins.concat(rest).slice(0, Math.max(LV.jobsADay(), pins.length)).map(j => j.id);
    for (const id of list) recent[id] = S.day;
    S.jobs = { day: S.day, list, done: {} };
  }
  return S.jobs.list.map(id => job(id)).filter(q => q && (S.jobs.done[q.id] || !SPK.soldOut(q.when))).map(j => Object.assign({ state: S.jobs.done[j.id] || null }, j));
}
export function canDo(id) {
  const j = job(id); if (!j) return { ok: false, why: 'Gone' };
  if (S.jobs && S.jobs.done[id] === 'started') return { ok: true, resume: true };
  if (S.jobs && S.jobs.done[id]) return { ok: false, why: 'Done' };
  if (S.energy <= 0) return { ok: false, why: say('jobsNight') };
  if (S.energy < (j.energy || 1)) return { ok: false, why: say('noEnergy') };
  return { ok: true };
}
// take the job: energy now, then the story; reply picks the gamble
export function start(id) {
  const c = canDo(id); if (!c.ok) return c;
  const j = job(id);
  if (!c.resume) G.spendEnergy(j.energy || 1);
  S.jobs.done[id] = 'started';
  G.save();
  return { ok: true, say: SPK.fillAll(j.say || []), replies: (j.replies || []).map(r => ({ label: SPK.fill(r.label), odds: r.odds })) };
}
export function finish(id, ri) {
  const j = job(id), r = j && j.replies[ri]; if (!r) return null;
  const win = Math.random() < (r.odds == null ? 1 : r.odds);
  const o = win ? r.win : r.lose;
  const cash = (o && o.cash) || 0;
  if (cash) G.addCash(cash);
  S.jobs.done[id] = win ? 'won' : 'lost';
  G.did('odd_job', { what: j.name, ok: win, cash });
  LV.addXP(5, 'odd jobs');
  G.save(); G.emit('change');
  return { win, cash, say: SPK.fillAll((o && o.say) || []) };
}
