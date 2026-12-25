// What people say on the three days: Holiday Lights, Moving Day, Snow Day. The lines are Moss's, in data/fix/fix_lights.json and so on. None of them are in here.
import { data } from './frame.js';
const D = {}, last = {}, ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass)\b|^aw\b/i;
export async function load(only) { await Promise.all((only || ['lights', 'moving', 'snow']).map(async n => { D[n] = (await data('data/fix/fix_' + n + '.json')) || {}; })); }
// one of a list, never the same one twice running
const pick = (key, L) => { if (!L || !L.length) return null; let i = Math.floor(Math.random() * L.length); if (L[i] === last[key]) { if (L.length < 2) { last[key] = null; return null; } i = (i + 1) % L.length; } return (last[key] = L[i]); };
// "only" in the file: a line that says something happened is only said if it did. T: the words that are true right now
const ok = (g, l, T) => { const n = ((D[g] || {}).only || {})[l]; return !n || !!(T && T[n]); };
const from = (g, who, o) => { const W = (D[g] || {})[who] || (D[g] || {}).neighbor || {}; return (n, T) => pick(g + who + n, (W[n] || []).filter(l => ok(g, l, T) && !(o && o.clean && ROUGH.test(l)))); };
export function lights(who, o) { const say = from('lights', who, o); return { start: () => say('start'), dark: () => say('dark'), advice: () => say('advice'), lit: () => say('lit'), late: () => pick('late', (D.lights || {}).late) }; }
// thing: what somebody says when that one goes on. inn: moving in, with 'good' and 'bad' said at your house. Moving out has its own two, neighbors only (o.out)
export function moving(who, o) { const say = from('moving', who, o), W = () => (D.moving || {})[who] || (D.moving || {}).neighbor || {}; return { start: () => say('start'), front: () => say('front'), good: T => say(o && o.out ? 'bye_good' : 'good', T), bad: T => say(o && o.out ? 'bye_bad' : 'bad', T), thing: k => pick('thing' + who + k, ((W().things || {})[k] || []).filter(l => !(o && o.clean && ROUGH.test(l)))) }; }
export function snow(who, o) { const say = from('snow', who, o); return { start: () => say('start'), plow: () => say('plow'), clear: () => say('clear'), notclear: () => say('notclear'), /* nice: the blade's up and the walk is clear, so nothing to be sorry for */ driver: nice => pick('driver', ((D.snow || {}).driver || []).filter(l => !nice || !/sorry|again/i.test(l))) }; }
const TRUE = { snow: m => ({ notclear: m.notclear, slid: m.slides > 0, notslid: !m.slides }), moving: m => ({ allon: !m.off && !m.left, off: m.off > 0, left: m.left > 0, squashed: m.flat > 0 }), lights: m => ({ unlit: m.lit < m.need, alllit: m.lit === m.need }) };
export function stamp(g, grade, R) { const S = (D[g] || {}).stamp || {}, T = R && R.marks && TRUE[g] ? TRUE[g](R.marks) : {}, t = pick('stamp' + g + grade, (S[grade] || S[grade[0]] || []).filter(l => ok(g, l, T))); return t ? { text: t } : null; }
