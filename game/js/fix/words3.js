// What people say in Stuck Windows, Patch the Wall, Tile and Paint. The lines are Moss's, in data/fix/fix_windows.json and so on. None of them are in here.
import { data } from './frame.js';
const D = {}, last = {}, ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass)\b|^aw\b/i;      // a clean house also skips Lonnie's two "aw" lines
export async function load(only) { await Promise.all((only || ['windows', 'patch', 'tile', 'paint']).map(async n => { D[n] = (await data('data/fix/fix_' + n + '.json')) || {}; })); }
// one of a list, never the same one twice running. When there's only one left and it was just said, nobody says anything that time
const pick = (key, L) => { if (!L || !L.length) return null; let i = Math.floor(Math.random() * L.length); if (L[i] === last[key]) { if (L.length < 2) { last[key] = null; return null; } i = (i + 1) % L.length; } return (last[key] = L[i]); };
// "only" in the file: a line that says something happened is only said if it did. T: the words that are true right now
const ok = (g, l, T) => { const n = ((D[g] || {}).only || {})[l]; return !n || !!(T && T[n]); };
const from = (g, who, o) => { const W = (D[g] || {})[who] || (D[g] || {}).neighbor || {}; return (n, T) => pick(g + who + n, (W[n] || []).filter(l => ok(g, l, T) && !(o && o.clean && ROUGH.test(l)))); };
export function windows(who, o) { const say = from('windows', who, o); return { push: () => say('push'), track: () => say('track'), crack: T => say('crack', T), neighbors: () => pick('neighbors', (D.windows || {}).neighbors), end: (stuck, T) => say(stuck ? 'stuck' : 'all', T) }; }
export function tile(who, o) { const say = from('tile', who, o); return { count: () => say('count'), lid: () => say('lid'), end: (good, T) => say(good ? 'good' : 'bad', T) }; }
export function patch(who, o) { const say = from('patch', who, o); return { hole: () => say('hole'), lamp: () => say('lamp'), end: (good, T) => say(good ? 'good' : 'bad', T) }; }
export function paint(who, o) { const say = from('paint', who, o); return { color: () => say('color'), color2: () => say('color2'), about: () => say('about'), leaned: () => say('leaned'), end: (good, T) => say(good ? 'good' : 'bad', T) }; }
const TRUE = { patch: m => ({ bump: m.bump > 0, missed: m.missed > 0, worse: m.worse > 0, hole: m.hole > 0, clean: !m.left }), paint: m => ({ stripe: m.stripe > 0, onestripe: m.stripe === 1, nostripe: !m.stripe && !m.lifted, lifted: m.lifted > 0, missed: m.missed > 0, leaned: m.hand > 0 }), windows: m => ({ cracked: m.glass > 0, line: m.crack > 0 && !m.glass, stuck: m.stuck > 0, marks: m.slips > 0 }), tile: m => ({ short: m.short > 0, wrongcolor: m.wrongcolor > 0, rightcolor: !m.wrongcolor, nowaste: !m.waste }) };
export function stamp(g, grade, R) { const S = (D[g] || {}).stamp || {}, T = R && R.marks && TRUE[g] ? TRUE[g](R.marks) : {}, L = G => (S[G] || S[G[0]] || []).filter(l => ok(g, l, T));
  // a D or an F with nothing true to say (a clean job with a borrowed kit): the next grade up's line. And rather the same line again than none
  const up = ['F', 'D', 'C'], at = up.indexOf(grade), Gs = at < 0 ? [grade] : up.slice(at); let t = null; for (const G of Gs) if ((t = pick('stamp' + g + G, L(G)))) break; if (!t) for (const G of Gs) if ((t = L(G)[0])) break; return t ? { text: t } : null; }
