// What people say in the three new games: The Key Ring, Pipes, Lay a Floor. The lines are Moss's, in data/fix/fix_keys.json, fix_pipes.json and fix_floor.json. None of them are in here.
import { data } from './frame.js';
const D = {}, last = {}, ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass)\b/i;      // the same check the other games use for a clean house
export async function load(only) { await Promise.all((only || ['keys', 'pipes', 'floor']).map(async n => { D[n] = (await data('data/fix/fix_' + n + '.json')) || {}; })); }
// one line of a list, never the same one twice running. When there's only one left and it was just said, nobody says anything that time
const pick = (key, L) => { if (!L || !L.length) return null; let i = Math.floor(Math.random() * L.length); if (L[i] === last[key]) { if (L.length < 2) { last[key] = null; return null; } i = (i + 1) % L.length; } return (last[key] = L[i]); };
const from = (g, who, o) => { const W = (D[g] || {})[who] || (D[g] || {}).neighbor || {}, ok = L => (L || []).filter(l => !(o && o.clean && ROUGH.test(l))); return (n, list, not) => pick(g + who + n, ok(list || W[n]).filter(l => !(not && not.test(l)))); };
const lists = (g, who) => (D[g] || {})[who] || (D[g] || {}).neighbor || {};
export function keys(who, o) { const say = from('keys', who, o), W = lists('keys', who); let c; return { clue: q => c === undefined ? (c = say('clue' + q.kind, (W.clue || {})[q.kind] || [])) : c, wrong: n => { const i = n < 3 ? 0 : n < 5 ? 1 : 2; return say('wrong' + i, (W.wrong || [])[i] || []); }, inside: say('inside') }; }
// Lonnie's ghost: he can only bring it up at the end if he brought it up on his way through
// wrong: another wheel really is shut. Some lines are only true then ("only" in the file)
export function pipes(who, o) { const say = from('pipes', who, o), O = l => ((D.pipes || {}).only || {})[l], own = wrong => say('own', (lists('pipes', who).own || []).filter(l => (wrong || O(l) !== 'wrong') && !(o && o.clean && ROUGH.test(l)))); return { spray: wrong => ((wrong || Math.random() < .4) && own(wrong)) || say('spray'), stop: what => say(what), back: () => say('back'), crack: () => say('crack'), after: ok => say(ok ? 'dry' : 'leaks') }; }
export function floor(who, o) { const say = from('floor', who, o); return { under: () => say('under'), after: q => say(q >= 60 ? 'good' : 'bad') }; }
// a line that says how it went only gets said if it went that way (the same idea as ONLY in words.js)
const ONLY = {
  keys: [[/never going to fit/, m => m.silly > 0], [/made sense/, m => !m.silly], [/sat down for part|comfortable spot/, m => m.tries > 2], [/put my bag down/, m => m.tries < 2]],
  pipes: [[/a dry noise|crisp|good hat|just shiny/, m => m.wet < .03], [/know where to look|empty the pot/, m => m.drip + m.bad > 0], [/a pond/, m => m.wet >= .3], [/towel I own/, m => m.bad > 0 || m.wet >= .03]],
  floor: [[/one squeak/, m => m.squeaks > 0], [/hear a thing/, m => !m.squeaks], [/I'd cover|don't care for/, m => m.any > 0], [/see the gap|lose a comb/, m => m.gaps > 0]],
};
const fits = (g, l, R) => !R || !R.marks || !ONLY[g].some(([re, ok]) => re.test(l) && !ok(R.marks));
export function stamp(g, grade, R) { const S = (D[g] || {}).stamp || {}, t = pick('stamp' + g + grade, (S[grade] || S[grade[0]] || []).filter(l => fits(g, l, R))); return t ? { text: t } : null; }      // no name on these
