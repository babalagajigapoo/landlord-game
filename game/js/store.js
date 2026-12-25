// Saving and notes. localStorage always; the claude.ai page database when it shows up.
// API: load() -> save|null (fast, local), save(obj), addNote(note), getNotes(), status(), onCloud(cb), connect()

const SAVE_KEY = 'slumlord2.save.v1';
const NOTES_KEY = 'slumlord2.notes.v1';
const PENDING_KEY = 'slumlord2.notes.pending.v1';

let db = null;            // the page database, once it arrives
let dbReady = false;      // its first read has answered
let cloudCb = null;       // called with a newer cloud save
let writing = false, queued = null, lastWritten = '';
let statusText = 'Saved on this phone';

function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

const isWiped = s => !s || s.wiped;
export function load() { const s = lsGet(SAVE_KEY); return isWiped(s) ? null : s; }
export function status() { return statusText; }
export function onCloud(cb) { cloudCb = cb; }

export function save(obj) {
  obj.savedAt = Date.now();
  lsSet(SAVE_KEY, obj);
  if (db && dbReady) queueWrite(obj);
}

// One database document holds at most 256 KB, and a long game's save can pass that. A big save goes in pieces, `save/a_0`, `save/a_1`...
// (or `b_`: always the set the account is NOT using), and only then does `save/main` point at them, so a write that stops halfway loses nothing.
const BIG = 200000, PIECE = 80000;
let slot = '';            // which set of pieces save/main points at now
const bytes = s => new TextEncoder().encode(s).length;
async function writeSave(s) {
  const obj = JSON.parse(s);
  if (bytes(s) <= BIG) { await db.doc('save/main').set(obj); slot = ''; return; }
  const to = slot === 'a' ? 'b' : 'a', parts = [];
  for (let i = 0; i < s.length;) { let e = Math.min(s.length, i + PIECE); const c = s.charCodeAt(e - 1); if (e < s.length && c >= 0xd800 && c < 0xdc00) e--; parts.push(s.slice(i, e)); i = e; }
  for (let i = 0; i < parts.length; i++) await db.doc('save/' + to + '_' + i).set({ s: parts[i], savedAt: obj.savedAt });
  await db.doc('save/main').set({ split: to, n: parts.length, savedAt: obj.savedAt });
  slot = to;
}
// the account's save, put back together; null when a piece is missing or belongs to another save
async function readSave(d) {
  if (!d || !d.split) { slot = ''; return d; }
  slot = d.split;
  const got = await Promise.all(Array.from({ length: d.n }, (_, i) => db.doc('save/' + d.split + '_' + i).get()));
  if (got.some(g => !g.exists || g.data().savedAt !== d.savedAt)) return null;
  try { return JSON.parse(got.map(g => g.data().s).join('')); } catch (e) { return null; }
}

function queueWrite(obj) {
  const s = JSON.stringify(obj);
  if (s === lastWritten) return;
  queued = s;
  if (!writing) flush();
}
async function flush() {
  if (!queued) return;
  writing = true;
  const s = queued; queued = null;
  try { await writeSave(s); lastWritten = s; statusText = 'Saved to your account'; }
  catch (e) { statusText = 'Saved on this phone (cloud save failed)'; }
  writing = false;
  if (queued) flush();
}

export function addNote(note) {
  const n = Object.assign({ savedAt: Date.now() }, note);
  const all = lsGet(NOTES_KEY) || [];
  all.push(n); lsSet(NOTES_KEY, all);
  if (window.__notesTo) sendNotes(); else if (db) uploadNote(n); else { const p = lsGet(PENDING_KEY) || []; p.push(n); lsSet(PENDING_KEY, p); }
}
export function getNotes() { return lsGet(NOTES_KEY) || []; }

// the link version (its own site, no account): every note you've got goes along each time, and the site keeps the ones it hasn't seen, so none is lost if it restarts
async function sendNotes() {
  const notes = getNotes().slice(-300); if (!notes.length) return;
  try { await fetch('note', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: window.__notesTo, notes }) }); } catch (e) {}
}
async function uploadNote(n) {
  try { await db.doc('notes/' + n.savedAt + '_' + Math.random().toString(36).slice(2, 8)).set(n); return true; }
  catch (e) { const p = lsGet(PENDING_KEY) || []; p.push(n); lsSet(PENDING_KEY, p); return false; }
}

// Connect to the page database in the background. Never blocks startup.
export async function connect() {
  if (window.__notesTo) sendNotes();
  if (!window.claude || !window.claude.use) return;
  let got = null;
  try {
    got = await Promise.race([Promise.resolve(window.claude.use('db')), new Promise(r => setTimeout(() => r(null), 10000))]);
  } catch (e) { got = null; }
  if (!got) return;
  db = got;
  try {
    const snap = await db.doc('save/main').get();
    const local = lsGet(SAVE_KEY);
    if (snap.exists) {
      const remote = await readSave(JSON.parse(JSON.stringify(snap.data())));
      dbReady = true;
      if (!remote) { if (local) queueWrite(local); }
      else if (!local || (remote.savedAt || 0) > (local.savedAt || 0)) {
        lsSet(SAVE_KEY, remote);
        lastWritten = JSON.stringify(remote);
        if (cloudCb && !isWiped(remote)) cloudCb(remote);
      } else queueWrite(local);
    } else if (!(snap.metadata && snap.metadata.fromCache)) {
      dbReady = true;            // truly empty: safe to write
      if (local) queueWrite(local);
    }
    if (dbReady) statusText = 'Saved to your account';
  } catch (e) { dbReady = false; statusText = 'Saved on this phone'; }
  const pending = lsGet(PENDING_KEY) || [];
  lsSet(PENDING_KEY, []);
  for (const n of pending) await uploadNote(n);
}

// Start over: mark the save wiped here AND in the account, so the old one never comes back.
export async function wipe() {
  const marker = { wiped: true, savedAt: Date.now() };
  lsSet(SAVE_KEY, marker);
  if (db && dbReady) {
    queued = null;
    try { await Promise.race([db.doc('save/main').set(marker), new Promise(r => setTimeout(r, 4000))]); lastWritten = JSON.stringify(marker); } catch (e) {}
  }
}
