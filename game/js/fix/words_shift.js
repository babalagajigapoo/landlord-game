// What people say in the work-it-yourself shifts. The lines are all in data/shift/<game>.json, word for word from Moss's files. None of them are in here.
// clean: lines Moss wrote a second way, for when any of the Baileys is in the room. say(key) gives one of the lines for that moment as [[who, text], ...], one after another, and never the same one twice in a shift. Nothing there: nobody says anything
import { data } from './frame.js';
const D = {}, ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass|crap|pissed)\b/i;
export async function load(only) { await Promise.all(only.map(async n => { D[n] = (await data('data/shift/' + n + '.json')) || {}; })); }
const pick = (g, key, used, clean) => { const L = clean && ((D[g] || {}).clean || {})[key] || ((D[g] || {}).say || {})[key] || [], M = L.filter(q => !used.has(q[0][1]) && !(clean && q.some(p => ROUGH.test(p[1])))); if (!M.length) return null; const q = M[Math.floor(Math.random() * M.length)]; used.add(q[0][1]); return q; };
// the words that aren't anybody talking: line('booth', 'hints', 'dark', { name: 'Raven' })
export const line = (g, part, key, o) => { const s = ((D[g] || {})[part] || {})[key] || ''; return o ? s.replace(/\{(\w+)\}/g, (m, k) => o[k] != null ? o[k] : m) : s; };
export function words(g, o = {}) { const used = new Set(); return { say: key => pick(g, key, used, o.clean) }; }
export function stamp(g, keys, o = {}) { const used = new Set(); for (const k of keys) { const q = pick(g, k, used, o.clean); if (q) return q; } return null; }
