// What people say in the eight small repairs (round 8). The lines are all in data/fix/fix_<game>.json. None of them are in here.
import { data } from './frame.js';
export const REPAIRS = ['burner', 'tv', 'shower', 'faucet', 'plunger', 'fridge', 'foam', 'stickdoor', 'smoke', 'ac', 'furnace', 'ducts', 'suds', 'sock', 'disposal', 'roaches', 'mice', 'wasps', 'garage', 'thaw', 'chimney'];
// Sawyer's thirteen keep their lines in one file, data/fix/fix_thirteen.json, one game per key (Kip: the phone page is short on files)
const THIRTEEN = new Set(REPAIRS.slice(8));
// Phil builds and fixes everything himself, so he never calls about any of these, and nobody else's lines are ever said at his house. The Baileys' (Dez) never
// have a shower or a toilet one. house: 'phil', 'baileys' or anything else. Ask this before a repair can be played there
// no roaches and no mice at the Baileys', Hannah's, Alexis's or Pablo's either
const CLEAN = ['baileys', 'hannah', 'alexis', 'pablo'];
export const openAt = (g, house) => house !== 'phil' && !(house === 'baileys' && (g === 'shower' || g === 'plunger')) && !((g === 'roaches' || g === 'mice') && CLEAN.includes(house));
const D = {}, last = {}, ROUGH = /\b(tf|wtf|shit\w*|fuck\w*|damn|hell|ass|crap|pissed)\b|^aw\b/i;
let T13 = null;
export async function load(only) { await Promise.all((only || REPAIRS).map(async n => { if (THIRTEEN.has(n)) { T13 = T13 || data('data/fix/fix_thirteen.json'); const t = await T13; if (!t) T13 = null; D[n] = (t && t[n]) || {}; } else D[n] = (await data('data/fix/fix_' + n + '.json')) || {}; })); }
// one of a list, never the same one twice running. When there's only one and it was just said, nobody says anything that time
const pick = (key, L) => { if (!L || !L.length) return null; let i = Math.floor(Math.random() * L.length); if (L[i] === last[key]) { if (L.length < 2) { last[key] = null; return null; } i = (i + 1) % L.length; } return (last[key] = L[i]); };
// "only" in the file: a line that says something happened is only said if it did. T: the words that are true right now
const ok = (g, l, T) => { const n = ((D[g] || {}).only || {})[l]; return !n || !!(T && T[n]); };
const fill = (s, v) => s && s.replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? /^[^a-z]*$/.test(s.replace(/\{\w+\}/g, '')) ? String(v[k]).toUpperCase() : v[k] : m));
// a person who has no list for something says nothing. Nobody else's lines get borrowed
// "stories" in a game's file (2026-12-23): each person's lines are one little story. "neighbor" has two of them (first lines, second lines), so one is
// picked for the whole round; and a line said this round isn't said again until the next one (somebody with only one line for something still says it every round)
export function words(g, who, o) { const st = (D[g] || {}).stories && { n: Math.floor(Math.random() * 2), said: new Set() }, W = who && who !== 'phil' && !(o && o.house === 'phil') ? (D[g] || {})[who] || {} : {}; return { say: (n, vars, T) => fill((st ? once(st, who) : pick)(g + who + n, (W[n] || []).filter(l => ok(g, l, T) && !(o && o.clean && ROUGH.test(l)))), vars) }; }
const once = (st, who) => (key, L) => { L = who === 'neighbor' && L.length === 2 ? [L[st.n]] : L; L = L.filter(l => !st.said.has(l)); if (!L.length) return null; const l = L.length > 1 && L[0] === last[key] ? L[1] : L[Math.floor(Math.random() * L.length)]; st.said.add(l); return (last[key] = l); };
export function stamp(g, grade, R) { const S = (D[g] || {}).stamp || {}, T = (R && R.marks) || {}, L = (S[grade] || []).filter(l => ok(g, l, T)), t = pick('stamp' + g + grade, L) || L[0]; return t ? { text: t } : null; }      // the same line again rather than none
