// The names people see for the streets (Kip, 2026-12-22). One setting: the "label" on a street in assets/map/lots_new.json
// (Elm St shows as Dogwood St, Kelly's pick). The street's "name" there stays the inside key the code, the layouts and the
// saves use, and lot ids (elm_1 ...) never change. Later a top street can carry the player's own name: S.streetNames[key].
//
//   names(key)        { short: 'Dogwood St', long: 'Dogwood Street', upper: 'DOGWOOD STREET', word: 'Dogwood' }
//   renameSave(S)     once per save: texts, papers and notes an old save already holds get the new name
import { D, S as SAVE } from './game.js';

// every neighborhood's streets and lots (D.world, hoods.js); a key like "northside:Cedar Rd" shows as "Cedar Rd"
const allStreets = () => (D.world && D.world.streets ? D.world.streets() : (D.map && D.map.streets) || []);
const allLots = () => (D.world && D.world.byId ? Object.values(D.world.byId) : (D.map && D.map.lots) || []);
const LONG = { St: 'Street', Ave: 'Avenue', Rd: 'Road', Ln: 'Lane', Ct: 'Court', Pl: 'Place', Blvd: 'Boulevard', Dr: 'Drive' };
export function names(key) {
  const own = SAVE && SAVE.streetNames && SAVE.streetNames[key];
  const st = allStreets().find(s => s.name === key) || {};
  const short = own || st.label || String(key || '').replace(/^[a-z]+:/, '');
  const m = short.match(/^(.*?)\s+(St|Ave|Rd|Ln|Ct|Pl|Blvd|Dr)$/), word = m ? m[1] : short;
  const long = m ? `${m[1]} ${LONG[m[2]]}` : short;
  return { short, long, upper: long.toUpperCase(), word };
}

// what an old save holds, from before the rename. The same patterns as the data pass (kip/dogwood.py)
const OLD = [
  [/\bELM STREET\b/g, 'DOGWOOD STREET'], [/\bElm Street\b/g, 'Dogwood Street'], [/\belm street\b/g, 'dogwood street'],
  [/\bELM ST\b/g, 'DOGWOOD ST'], [/\bElm St\b/g, 'Dogwood St'],
  [/\bELM\b(?!_)/g, 'DOGWOOD'], [/\bElm\b(?!_)/g, 'Dogwood'], [/\belm\b(?![_\w])/g, 'dogwood']
];
export const RENAME_V = 1;
export function renameText(s) { if (typeof s !== 'string' || s === 'Elm St' || !/\b(elm|Elm|ELM)\b/.test(s)) return s; for (const [rx, to] of OLD) s = s.replace(rx, to); return s; }
// every string value in the save (never a key: keys are inside codes), except the bare street key itself
export function renameSave(S) {
  if (!S || (S.renamed || 0) >= RENAME_V) return 0;
  let n = 0; const seen = new Set();
  const walk = o => {
    if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
    for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === 'string') { const w = renameText(v); if (w !== v) { o[k] = w; n++; } } else if (v && typeof v === 'object') walk(v); }
  };
  walk(S); S.renamed = RENAME_V; return n;
}

// ---------------------------------------------------------------- the player's own name for a top street (honor step 2)
// S.streetNames[key] = 'Kelly St'. applyNames() puts it on the map's label and every address on that street (in memory; the save
// keeps only the name), so everything that shows a street (the map, cards, the paper, texts) shows it. Safe to call again.
const SUFFIX = { street: 'St', st: 'St', avenue: 'Ave', ave: 'Ave', road: 'Rd', rd: 'Rd', lane: 'Ln', ln: 'Ln', court: 'Ct', ct: 'Ct', place: 'Pl', pl: 'Pl', boulevard: 'Blvd', blvd: 'Blvd', drive: 'Dr', dr: 'Dr' };
export function applyNames() {
  for (const st of allStreets()) {
    if (st._label0 === undefined) st._label0 = st.label || null;
    const want = (SAVE && SAVE.streetNames && SAVE.streetNames[st.name]) || st._label0 || st.name, was = st.label || st.name;
    if (want === was) continue;
    if (want === st.name && !st._label0) delete st.label; else st.label = want;
    for (const l of allLots()) if (l.street === st.name && typeof l.address === 'string') {
      if (l._addr0 === undefined) l._addr0 = l.address;
      const m = l._addr0.match(/^(\S+)\s/); l.address = m ? m[1] + ' ' + want : want;
    }
  }
}
// what the player typed, cleaned: letters, numbers, spaces, ' . -; the name part 2 to 12 long; a street word kept or the old one added.
// words: data/honor/name_words.json (never, and the squashed spellings). Returns { ok, name } or { ok: false, why: 'short'|'long'|'chars'|'word' }
export function cleanName(key, text, words) {
  let t = String(text || '').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  if (/[^A-Za-z0-9 '.\-]/.test(t)) return { ok: false, why: 'chars' };
  const parts = t.split(' '), last = (parts[parts.length - 1] || '').toLowerCase().replace(/\.$/, '');
  let suf = SUFFIX[last]; if (suf && parts.length > 1) parts.pop(); else suf = null;
  const old = names(key).short.match(/\s(St|Ave|Rd|Ln|Ct|Pl|Blvd|Dr)$/);
  let word = parts.join(' ').replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  if (word.replace(/[^A-Za-z0-9]/g, '').length < 2) return { ok: false, why: 'short' };
  if (word.length > 12) return { ok: false, why: 'long' };
  if (!modest(word, words)) return { ok: false, why: 'word' };
  return { ok: true, name: word + ' ' + (suf || (old ? old[1] : 'St')) };
}
export function modest(text, words) {
  const W = words || {}, low = text.toLowerCase(), squash = low.replace(/[0@]/g, m => m === '0' ? 'o' : 'a').replace(/1|!/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  // whole words, also with numbers for letters, and also spelled out a letter at a time ("r a p e", "h.e.i.l"): runs of single letters join into one word
  const leet = x => x.replace(/[0@]/g, m => m === '0' ? 'o' : 'a').replace(/1|!/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5|\$/g, 's').replace(/7/g, 't');
  const toks = leet(low).split(/[^a-z]+/).filter(Boolean), ws = toks.slice();
  for (let i = 0; i < toks.length; i++) if (toks[i].length === 1) { let j = i, run = ''; while (j < toks.length && toks[j].length === 1) run += toks[j++]; if (run.length > 1) ws.push(run); i = j - 1; }
  if ((W.whole || []).some(w => ws.includes(w))) return false;
  if ((W.inside || []).some(w => squash.includes(w))) return false;
  return true;
}
export function setName(key, name) { if (!SAVE) return; SAVE.streetNames = SAVE.streetNames || {}; SAVE.streetNames[key] = name; applyNames(); }
