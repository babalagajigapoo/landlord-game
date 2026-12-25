// What people say in the outdoor four: Gutters, Fence, Shingles, Mow. The lines are Moss's, in data/fix/fix_gutters.json and so on. None of them are in here.
import { data } from './frame.js';
const D = {}, last = {}, ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass)\b|^aw\b/i;
export async function load(only) { await Promise.all((only || ['gutters', 'fence', 'shingles', 'mow']).map(async n => { D[n] = (await data('data/fix/fix_' + n + '.json')) || {}; })); }
// one of a list, never the same one twice running. When there's only one left and it was just said, nobody says anything that time
const pick = (key, L) => { if (!L || !L.length) return null; let i = Math.floor(Math.random() * L.length); if (L[i] === last[key]) { if (L.length < 2) { last[key] = null; return null; } i = (i + 1) % L.length; } return (last[key] = L[i]); };
// "only" in the file: a line that says something happened is only said if it did. T: the words that are true right now
const ok = (g, l, T) => { const n = ((D[g] || {}).only || {})[l]; return !n || !!(T && T[n]); };
// a person who has no list for something says nothing. Nobody else's lines get borrowed
const from = (g, who, o) => { const W = (D[g] || {})[who] || (D[g] || {}).neighbor || {}; return (n, T) => pick(g + who + n, (W[n] || []).filter(l => ok(g, l, T) && !(o && o.clean && ROUGH.test(l)))); };
export function gutters(who, o) { const say = from('gutters', who, o); return { start: () => say('start'), drip: () => say('drip'), tomato: () => say('tomato'), gush: () => say('gush'), sag: () => say('sag') }; }
export function fence(who, o) { const say = from('fence', who, o); return { shake: () => say('shake'), rock: () => say('rock'), good: () => say('good'), wavy: T => say('wavy', T), side: () => pick('side', (D.fence || {}).side) }; }
export function shingles(who, o) { const say = from('shingles', who, o); return { start: () => say('start'), wind: () => say('wind'), gone: () => say('gone'), junk: () => say('junk'), good: () => say('good'), bad: () => say('bad'), back: () => pick('back', (D.shingles || {}).back) }; }
export function mow(who, o) { const say = from('mow', who, o); return { watch: () => say('watch'), laundry: () => say('laundry'), car: () => say('car'), second: () => say('second'), good: () => say('good'), bad: T => say('bad', T) }; }
const TRUE = { mow: m => ({ green: m.green > 0, notgreen: !m.green, clumps: m.clumps > 0, missed: m.missed > 0 }), shingles: m => ({ lost: m.lost > 0, loose: m.loose > 0, notlost: !m.lost }), fence: m => ({ low: m.low > 0, wavy: m.wavy > 0, notlow: !m.low }), gutters: m => ({ puddle: m.puddles > 0, spilled: m.spilt >= 3, notspilled: m.spilt < 3 }) };
export function stamp(g, grade, R) { const S = (D[g] || {}).stamp || {}, T = R && R.marks && TRUE[g] ? TRUE[g](R.marks) : {}, L = G => (S[G] || S[G[0]] || []).filter(l => ok(g, l, T));
  // a D or an F with nothing true to say (a clean job with a borrowed kit): the next grade up's line. And rather the same line again than none
  const up = ['F', 'D', 'C'], at = up.indexOf(grade), Gs = at < 0 ? [grade] : up.slice(at); let t = null; for (const G of Gs) if ((t = pick('stamp' + g + G, L(G)))) break; if (!t) for (const G of Gs) if ((t = L(G)[0])) break; return t ? { text: t } : null; }
