// Joke codes (Fern, 2026-12-24): the box at the bottom of Settings. Type a word, get the old game's reply. It changes nothing in the save.
// The replies are in data/codes.json: { none: what a word that isn't one gets, codes: { word: reply } }, words in small letters.
// (Juno, 2026-12-25) Far more words, in data/codes2.json, and a little memory of this visit (never saved). An old word's own reply always comes first.
// What a thing gets, in this order: somebody hurting -> the 988 answer, always. A slur and the like -> flat. A real person's name or a hush word -> what it got before.
// A listed word -> its answers in turn, then a fed-up one, and a special one every tenth time. Then the rules for everything else: the answer typed back, held-down
// letters, their own street's name, marks, little pictures, one letter, numbers, a sentence we have a pattern for, a swear in it, a keyboard mash, the same thing again,
// a question, a long one, all capitals, and last one of the "no idea" lines. If codes2.json isn't there, it's the old box again.
import { W } from './words.js';
import { cussing } from './edition.js';
import { parts } from './blur.js';
import { S } from './game.js';

let C = { none: '', codes: {} }, X = null, last = null;          // last: what's in the box and what it said, so a redraw of the screen keeps it (for a minute)
let IDX = new Map(), PAT = [], RE = {}, SET = {}, M = null;      // M: this visit's memory
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export async function init(base = '') {
  C = await fetch(base + 'data/codes.json').then(r => (r.ok ? r.json() : C)).catch(() => C);
  X = await fetch(base + 'data/codes2.json').then(r => (r.ok ? r.json() : null)).catch(() => null); build();
}
export const clean = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

// ---- tidying what was typed
const norm = k => k.replace(/['\u2018\u2019\u02bc`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();            // apostrophes out, every other mark a space
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', '$': 's', '!': 'i' };
const leet = k => k.split(' ').map(t => (/\p{L}/u.test(t) ? t.replace(/[013457@$]|!(?=\p{L})/gu, c => LEET[c]) : t)).join(' ');     // n1ce -> nice (a number alone stays a number)
const squash = (k, n) => k.replace(/(\p{L})\1{2,}/gu, (m, c) => c.repeat(n));                                  // heyyyy -> hey (n 1) or heyy (n 2)
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
const SAME = { u: 'you', ur: 'your', r: 'are', pls: 'please', plz: 'please', thx: 'thanks', wat: 'what', wut: 'what', luv: 'love', ya: 'you', yer: 'your', cannot: 'cant', wanna: 'wanna', gimmie: 'gimme' };
const canon = n => n.split(' ').map(t => SAME[t] || t).join(' ').replace(/\bi am\b/g, 'im').replace(/\byou are\b/g, 'youre').replace(/\bwhat is\b/g, 'whats').replace(/\bwho is\b/g, 'whos').replace(/\bwhere is\b/g, 'wheres')
  .replace(/\bdo not\b/g, 'dont').replace(/\bcan not\b/g, 'cant').replace(/\bit is\b/g, 'its').replace(/\bthat is\b/g, 'thats');
const PIC = /[\u{1F000}-\u{1FAFF}\u2190-\u21FF\u2300-\u23FF\u2460-\u24FF\u25A0-\u27BF\u2900-\u297F\u2B00-\u2BFF\u3030\u303D\u3297\u3299\u00A9\u00AE]/u, PICGLUE = /[\uFE0F\u200D\u20E3\u{1F3FB}-\u{1F3FF}]/gu;
const pics = k => { const a = [...k.replace(PICGLUE, '').replace(/\s+/g, '')]; return a.filter((c, i) => c !== a[i - 1]).join(''); };    // the joiners and skin tones out, the same one in a row once
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function forget() { M = { n: 0, seen: new Map(), at: new Map(), bag: {}, said: '', meta: {} }; }
forget();
function build() {
  IDX = new Map(); PAT = []; RE = {}; SET = {}; forget(); if (!X) return;
  try {
    const rx = a => (a || []).map(s => { try { return new RegExp(s); } catch (e) { return null; } }).filter(Boolean), F = X.flat || {}, R = (X.rules = X.rules || {});
    (X.groups || []).forEach((g, i) => { for (const k of g.k) { IDX.set(k, i); const n = norm(k); if (n && !IDX.has(n) && /^[\p{L}\p{N} '\u2019.\-]+$/u.test(k)) IDX.set(n, i); } });
    for (const p of X.patterns || []) { try { PAT.push({ re: new RegExp(p.re), p }); } catch (e) {} }
    RE = { help: rx(X.help && X.help.re), help2: rx(X.help && X.help.re2), harm: rx(X.harm && X.harm.re) };
    for (const k of ['names', 'hush', 'kept']) SET[k] = new Set(X[k] || []);
    for (const k of ['slur', 'in', 'no', 'kid', 'sx']) SET[k] = new Set(F[k] || []);
    SET.swear = new Set((R.swear && R.swear.words) || []);
  } catch (e) { console.error('codes2', e); X = null; }
}
// one of a rule's answers: all of them go by before one comes round again
function pick(name, fill) {
  const L = name === 'none' ? [C.none, ...((X.rules.none || {}).lines || [])] : name === 'flat' ? (X.flat.lines || []) : (X.rules[name] || {}).lines; if (!L || !L.length) return null;
  let b = M.bag[name]; if (!b) b = M.bag[name] = name === 'none' ? [...shuffle(L.map((_, i) => i).slice(1)), 0] : shuffle(L.map((_, i) => i));      // the old "not a code" line is the first one of a visit
  if (!b.length) { b.push(...shuffle(L.map((_, i) => i))); if (L.length > 1 && L[b[b.length - 1]] === M.bagLast) b.unshift(b.pop()); }
  const s = (M.bagLast = L[b.pop()]); return fill ? s.replace(/\{(\w+)\}/g, (m, k) => (has(fill, k) ? fill[k] : m)) : s;
}
const hit = (list, ...texts) => (list || []).some(r => texts.some(t => r.test(t)));
// the ways somebody spells round a word: each word, its plural gone, held letters let go, two and three in a row, all run together
function shapes(s) {
  const out = new Set(), add = v => { if (v) { out.add(v); out.add(v.replace(/e?s$/, '')); out.add(v.replace(/s$/, '')); } }, T = s.split(' ').filter(Boolean);
  for (const t of T) { add(t); add(squash(t, 1)); add(squash(t, 2)); }
  for (let i = 0; i + 1 < T.length; i++) { out.add(T[i] + ' ' + T[i + 1]); if (i + 2 < T.length) out.add(T[i] + ' ' + T[i + 1] + ' ' + T[i + 2]); }
  add(T.join('')); add(squash(T.join(''), 2)); out.add(s); return out;
}
function flat(n, t) {
  const F = X.flat; if (!F) return null;
  const H = new Set(); for (const s of [n, t]) for (const v of shapes(s)) H.add(hash(v)); const any = set => { for (const h of H) if (set.has(h)) return true; return false; };
  if (any(SET.no) || (any(SET.kid) && any(SET.sx))) return F.no_say || 'No.';
  let bad = any(SET.slur);
  if (!bad && SET.in.size) for (const s of [n, t]) { const z = squash(s.replace(/ /g, ''), 2); for (const len of F.len || []) for (let i = 0; i + len <= z.length && !bad; i++) if (SET.in.has(hash(z.substr(i, len)))) bad = true; }
  return bad ? pick('flat') || 'No.' : null;
}
const quiet = (toks, set) => toks.some(t => [t, squash(t, 1), squash(t, 2)].some(v => set.has(hash(v)) || set.has(hash(v.replace(/s$/, ''))) || set.has(hash(v.replace(/s+$/, '')))));
// their own street, if they've named one (read only)
function ownName(n) {
  const cut = s => s.replace(/ (st|street|ave|avenue|rd|road|ln|lane|blvd|boulevard|dr|drive|way|ct|court|pl|place)$/, ''); let N = null; try { N = S && S.streetNames; } catch (e) {}
  for (const k in N || {}) { const v = norm(String(N[k] || '').toLowerCase()); if (v && (v === n || (cut(v).length > 1 && cut(v) === cut(n)))) return String(N[k]); }
  return null;
}
const ROWS = ['asdfghjkl', 'zxcvbnm'], ODD = new Set('jq qj zx xz fj jf kj jd dk kd fk gk jh hk kq vf fv bq cj gj jg jb jc jm jn jp js jt jv jw jz vb vj vk vx vz wj wv wx xk zf zq zk sj lj hj jl jk dj df sd fg lk fd hg gf sx xc cv bn vc qw wq pq qp kp pk bk mk bg dl ls sk kf'.split(' '));
function mash(k) {
  const s = k.replace(/[ ;,.]/g, ''); if (!/^[a-z]{4,}$/.test(s)) return false;
  if (!/[aeiouy]/.test(s) || /[^aeiouy]{7,}/.test(s)) return true;                                           // no vowels at all, or seven of the others in a row
  let near = 0; for (let i = 1; i < s.length; i++) for (const r of ROWS) { const a = r.indexOf(s[i - 1]), b = r.indexOf(s[i]); if (a >= 0 && b >= 0 && Math.abs(a - b) <= 1) near++; }
  if (s.length >= 5 && near / (s.length - 1) >= 0.6) return true;                                            // a walk along the home row or the bottom one
  let odd = 0; for (let i = 1; i < s.length; i++) if (ODD.has(s[i - 1] + s[i]) || (s[i - 1] === 'q' && s[i] !== 'u')) odd++; return s.length >= 6 && odd >= 3 && odd / (s.length - 1) >= 0.34;   // letter pairs that hardly ever sit together
}
const NUM = /^[-+]?[\d][\d,. ]*%?$/, CASH = /^(\$ ?[\d][\d,.]*[kmb]?|[\d][\d,.]* ?(dollars?|bucks|usd|grand|cents|k|mil|million|billion))$/, MATH = /^[\d. ]+( ?[-+*x\u00d7\u00f7\/^] ?[\d. ]+)+( ?= ?[\d. ?]*)?$/;

// what it gets: [kind, answer]. Kinds: help flat kept word fed ten echo stretch own punct emoji letter cash math number year bignum pattern swear mash again question long caps none meta old
function think(text) {
  const raw = String(text == null ? '' : text).trim().replace(/\s+/g, ' '), k = raw.toLowerCase(); if (!k) return null;
  if (!X) return ['old', has(C.codes, k) ? C.codes[k] : C.none];
  const n = norm(k), t = norm(leet(k)), toks = n ? n.split(' ') : [];
  if (hit(RE.help, n, t)) return ['help', X.help.say];                                                       // never a joke, never counted, the same words every time
  if (hit(RE.harm, n, t)) return ['flat', X.harm.say];
  if (hit(RE.help2, n, t)) return ['help', X.help.say];
  const f = flat(n, t); if (f) return ['flat', f];
  const old = has(C.codes, k) ? k : n && has(C.codes, n) && !IDX.has(k) ? n : null;                          // ("hello?" is a listed thing of its own; "hello!" is hello)
  if (old && SET.kept.has(hash(old))) return ['kept', C.codes[old]];                                         // Kelly's own about real people and private jokes: only ever their own answer
  if (!old && (quiet(toks, SET.names) || quiet(toks, SET.hush))) return ['kept', C.none];                    // and those words anywhere else get what they always got
  const id = n || k, c = (M.seen.get(id) || 0) + 1; M.seen.set(id, c); M.n++;
  const e = PIC.test(k) ? pics(k) : null, cn = canon(n);
  let g = IDX.get(k); if (g == null) g = IDX.get(n); if (g == null && e) g = IDX.get(e); if (g == null) g = IDX.get(cn);
  const G = g == null ? null : X.groups[g], soft = G && G.soft;
  if (old || G) {
    if (c === 1 && old) return ['word', C.codes[old]];
    if (c % 10 === 0 && !soft) return ['ten', pick('ten')];
    if (G) { const p = M.at.get(g) || 0; if (p < G.lines.length || c === 1 || soft) { M.at.set(g, p + 1); return ['word', G.lines[p % G.lines.length]]; } }
    return c === 2 ? ['again', pick('again')] : ['fed', pick('fed')];
  }
  const tenth = c % 10 === 0, tired = c >= 4, sayN = k.length <= 12 ? raw : 'That';
  const dull = kind => (tenth ? ['ten', pick('ten')] : tired ? ['fed', pick('fed')] : c > 1 ? ['again', pick('again')] : kind);      // the same thing again, when it has nothing of its own to say
  const live = (kind, name, fill) => (tenth ? ['ten', pick('ten')] : tired ? ['fed', pick('fed')] : [kind, pick(name, fill)]);
  // typed my answer back at me
  const mine = norm(M.said.toLowerCase()); if (mine && n.length >= 6 && (mine === n || (n.length >= 12 && mine.startsWith(n)))) return ['echo', pick('echo')];
  // held-down letters
  if (/(\p{L})\1{2,}/u.test(k)) { const a = squash(k, 2), b = squash(k, 1), known = v => IDX.has(v) || IDX.has(norm(v)) || has(C.codes, v) || has(C.codes, norm(v)); if (known(a) || known(b) || toks.length === 1) return live('stretch', 'stretch'); }
  const own = ownName(n); if (own) return live('own', 'own', { name: own });
  // marks, pictures, one letter, numbers
  if (!/[\p{L}\p{N}]/u.test(k)) return PIC.test(k) ? live('emoji', 'emoji') : live('punct', 'punct');
  if (e && !/[\p{L}\p{N}]/u.test(k.replace(PICGLUE, ''))) return live('emoji', 'emoji');
  if (/^\p{L}$/u.test(k)) return live('letter', 'letter', { L: raw.toUpperCase() });
  if (CASH.test(k)) return live('cash', 'cash', { n: sayN });
  const digits = k.replace(/\D/g, '');
  if (digits && /^[\d\s().+\-]+$/.test(k) && [7, 10, 11].includes(digits.length)) return live('bignum', 'bignum');
  if (NUM.test(k)) return digits.length === 4 && +digits >= 1900 && +digits <= 2099 && digits === k ? live('year', 'year') : digits.length >= 7 ? live('bignum', 'bignum') : live('number', 'number', { n: sayN });
  if (MATH.test(k)) return live('math', 'math');
  const shape = soft => { for (const q of PAT) if (!soft === !q.p.soft && q.re.test(cn)) { const P = q.p, i = M.at.get(P) || 0; M.at.set(P, i + 1); return P.soft ? ['pattern', P.lines[i % P.lines.length]] : tenth ? ['ten', pick('ten')] : tired ? ['fed', pick('fed')] : ['pattern', P.lines[i % P.lines.length]]; } return null; };
  const kind1 = shape(true); if (kind1) return kind1;                                                        // somebody low or grieving, however they put it: the kind ones, before any joke about a swear
  // a swear somewhere in it
  if (SET.swear.size && toks.some(w => SET.swear.has(w) || SET.swear.has(squash(w, 1)) || /fuck|shit|bitch|asshole|bastard/.test(squash(w, 1)))) return live('swear', toks.some(w => /^(you|u|ur|your|youre|box|game|this)$/.test(w)) && X.rules.swearat ? 'swearat' : 'swear');
  // a sentence we know the shape of
  const kind2 = shape(false); if (kind2) return kind2;
  if (mash(k)) return dull(['mash', pick('mash')]);
  const letters = raw.replace(/[^\p{L}]/gu, '');
  if (/\?$/.test(k)) return dull(['question', pick('question')]);
  if (k.length >= 30 || toks.length >= 7) return dull(['long', pick('long')]);
  if (letters.length >= 4 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return dull(['caps', pick('caps')]);
  if (c === 1) { const m = Object.keys(X.meta || {}).map(Number).filter(q => q <= M.n).sort((a, b) => b - a)[0]; if (m && !M.meta[m]) { M.meta[m] = true; return ['meta', X.meta[m]]; } }      // a word about how long they've been at it, once each, in place of one "no idea"
  return dull(['none', pick('none')]);
}
export function explain(text) { const r = think(text); if (!r) return null; if (r[1] == null) r[1] = C.none; if (X && r[0] !== 'old') M.said = r[1]; return { kind: r[0], say: r[1] }; }
export function reply(text) { const r = explain(text); return r ? r.say : null; }
export const stats = () => (X ? { words: IDX.size, sets: (X.groups || []).length, patterns: PAT.length } : null);

// the last row of the Settings card (ui.js renderMe)
const kept = () => (last && Date.now() - last.t < 60000 ? last : null);
export const html = () => `<div class="setrow coderow"><label class="grow" for="cdIn">${esc(W.codeAsk)}</label>
  <div class="codeline"><input id="cdIn" type="text" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go" value="${esc(kept() ? last.text : '')}"><button class="btn small green" id="cdGo">${esc(W.codeGo)}</button></div>
  <div class="codesay" id="cdSay" aria-live="polite">${esc(kept() ? last.say : '')}</div></div>`;
const cover = i => i.classList.toggle('cdhide', !cussing() && !!parts(i.value));      // Cussing off: a covered word is blurred in the box too (the reply is covered like everything else on the page, blur.js)
export function wire() {
  const i = document.getElementById('cdIn'), b = document.getElementById('cdGo'), s = document.getElementById('cdSay'); if (!i || !b || !s) return; cover(i);
  const go = () => { const r = reply(i.value); if (r == null) return; last = { text: i.value, say: r, t: Date.now() }; s.textContent = r; i.blur(); s.style.scrollMarginBottom = '48px'; setTimeout(() => s.scrollIntoView({ block: 'nearest' }), 60); };      // (Juno) the margin: answers run to three lines now, and the last one was landing under the bottom bar
  i.oninput = () => { cover(i); last = { text: i.value, say: s.textContent, t: Date.now() }; };
  i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); go(); } };
  i.addEventListener('pointerdown', e => e.stopPropagation());
  b.onclick = go;
}
