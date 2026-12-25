// Moss's lines for the two jobs, and the rules about who may hear what.
import { data } from './frame.js';
let W = null, B = null, D = null, V = null, H = null, P = null, K = null;
export async function load() { [W, B, D, V, H, P, K] = await Promise.all(['wallpaper', 'breaker', 'demolition', 'driveway', 'couch', 'powerwash', 'cabinets'].map(n => data('data/fix/fix_' + n + '.json'))); W = W || {}; B = B || {}; D = D || {}; V = V || {}; H = H || {}; P = P || {}; K = K || {}; }
const ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass)\b/i;      // in the game, use the clean house and Modesty checks it already has
const CLOSE = ['phil', 'baileys', 'hannah', 'alexis', 'pablo'], NOT_CLOSE = ['My sister\'s coming over just to see the wall.', 'Could you do my mother\'s?'];      // these two would invent family for them (Rook)
const last = {}, one = (key, L) => { if (!L || !L.length) return null; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === last[key]) i = (i + 1) % L.length; last[key] = i; return L[i]; };
export function wallpaper(who, clean) { const ok = l => !clean || !ROUGH.test(l); return { under: one('under', (W.under || []).filter(ok)), lean: one('lean' + who, ((W.lean || {})[who] || []).filter(ok)) }; }
export function breaker(who, clean) { const p = B[who] || B.neighbor || {}, lines = {}; for (const k in p) if (Array.isArray(p[k])) lines[k] = clean ? p[k].filter(l => !ROUGH.test(l)) : p[k]; return { lines }; }
// Demolition Day. o.clean: a house with children. o.bob: Bob is doing the job, so nobody jokes about his jack. o.time: the game's clock, for Dot
export function demolition(who, o = {}) {
  const ok = l => !o.clean || !ROUGH.test(l), T = (D.turn || {})[who] || (D.turn || {}).neighbor || {}, F = D.find || {}, find = {}; for (const k in F) if (k !== 'older') find[k] = one('find' + k, F[k]);
  return { ask: one('ask' + who, (T.ask || []).filter(ok)), go: (T.go || []).filter(ok), after: one('after' + who, (T.after || []).filter(ok)), beam: (one('beam' + who, ((D.beam || {})[who] || (D.beam || {}).neighbor || []).filter(ok)) || '').replace(/\d{1,2}:\d\d/, t => o.time || t), jack: one('jack', (D.jack || []).filter(l => !(o.bob && /\bBob\b/.test(l)))), find, older: k => one('older', (F.older || []).filter(l => k === 0 || !/rooster/i.test(l))) };
}
// Guard the Driveway. The walkers and the one who's only looking are always grown-ups
const HANGUP = /hang up first/i;
export function driveway(who, o = {}) {
  const ok = l => !o.clean || !(ROUGH.test(l) || HANGUP.test(l)), k = V.walker || {}, w = {}; for (const n of ['coming', 'waved', 'cone', 'oops']) w[n] = () => one('walk' + n, (k[n] || []).filter(ok)); const O = (V.owner || {})[who] || (V.owner || {}).neighbor || {}, mine = (n, L) => one(n + who, (L || []).filter(ok));
  return Object.assign(w, { looker: one('looker', V.looker) || [], cat: n => one('cat' + n, (V.cat || {})[n]), start: mine('drive', O.start), paw: mine('paw', O.paw), shoe: mine('shoe', O.shoe), bear: who === 'dez' ? one('bear', V.bear) : null });
}
// Haul the Couch. The one talking is whoever's moving in, waiting outside. Lines about legs, arms or lying down only go with something that has them
export function couch(who, o = {}) {
  const t = o.thing || 'couch', P = (H.mover || {})[who] || (H.mover || {}).neighbor || {}, not = { couch: null, piano: /\bthe arm\b|lie down/i, tub: /\bthe arm\b|\blegs\b|lie down/i, fridge: /\bthe arm\b|\blegs\b|lie down/i }[t], L = n => (P[n] || []).filter(l => !(o.clean && ROUGH.test(l)) && !(not && not.test(l))), say = n => one('mv' + n + who, L(n));
  return { start: say('start'), bump: () => say('bump'), stuck: () => say('stuck'), out: say('out'), door: one('cdoor', H.door), thing: one('cthing' + t, ((H.thing || {})[t] || []).filter(l => !/brown/i.test(l))), find: k => one('cfind' + k, (H.find || {})[k]) };
}
// Power Wash. color: the name of the color in the picture. Dot shouts it, and Gerald and Dez start a line with it
export function powerwash(who, o = {}) {
  const O = (P.owner || {})[who] || (P.owner || {}).neighbor || {}, mine = n => one('pw' + n + who, (O[n] || []).filter(l => !(o.clean && ROUGH.test(l)))), N = o.color || '', put = l => l && l.replace(/\{color\}/g, (m, at) => who === 'dot' ? N.toUpperCase() : at === 0 && (who === 'gerald' || who === 'dez') ? N[0].toUpperCase() + N.slice(1) : N.toLowerCase());
  return { start: mine('start'), stripe: mine('stripe'), color: put(mine('color')), bare: mine('bare'), find: k => one('pwfind' + k, ((P.find || {})[k] || []).filter(l => !/real one|cat's seen/i.test(l))), cat: one('pwcat', (P.cat || []).filter(l => !/next window|paw on/i.test(l))) };
}
// Cabinets. Lines about a sink or a window wait for a kitchen that has them
export function cabinets(who, o = {}) {
  const O = (K.owner || {})[who] || (K.owner || {}).neighbor || {}, ok = l => !(o.clean && ROUGH.test(l)), mine = n => one('cb' + n + who, (O[n] || []).filter(ok)), any = n => one('cb' + n, (K[n] || []).filter(l => !/\b(sink|window)\b/i.test(l)));
  return { start: mine('start'), theory: mine('theory'), lost: () => mine('lost'), doors: () => mine('doors'), marble: () => any('marble'), grape: () => any('grape'), last: any('last'), door: () => any('door'), pipe: any('pipe') };
}
// R: how the round went, so nobody mentions a streak that isn't there
// each of these lines is only true on some rounds. k: what has to be so
const ONLY = { powerwash: [[/one streak|drip over/i, k => k.streaks > 0], [/most of it/i, k => k.missed > 0], [/isn't a streak/i, k => !k.streaks]],
  cabinets: [[/only open a little|most of the doors/i, k => k.open > 0], [/stayed shut|all the doors|just to shut them/i, k => !k.open], [/fold up/i, k => k.slope > 0], [/marble stopped|my spoon|filled a glass|went to bed|play pool|egg up/i, k => !k.slope], [/marble/i, k => !k.soft]] };
const fits = (job, l, R) => !R || !R.marks || !(ONLY[job] || []).some(([re, ok]) => re.test(l) && !ok(R.marks));
export function stamp(job, grade, who, R) { const J = { demolition: D, driveway: V, couch: H, powerwash: P, cabinets: K }[job]; if (J) { const t = one(job + grade, ((J.stamp || {})[grade] || []).filter(l => fits(job, l, R))); return t ? { text: t } : null; }
  const L = (((W.stamp || {})[job] || {})[grade] || []).filter(l => !(CLOSE.includes(who) && NOT_CLOSE.includes(l))), text = one(job + grade, L); return text ? { text } : null; }      // no name on these
