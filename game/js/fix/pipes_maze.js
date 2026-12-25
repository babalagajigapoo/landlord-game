// The maze for Pipes: two or three pipes, each from its own red wheel at the bottom to something that's running at the top. They wind around and cross over and under each other, and you can always follow one with your eyes.
// Everything sits on a grid of 9 columns and 9 rows. The rules that keep it readable: two pipes only ever meet where both go straight across each other, never at a corner. No two crossings are next to each other. Rings never sit on a crossing or beside another pipe.
export const COLS = 9, ROWS = 9, ENDS = ['tap', 'washer', 'hose', 'radiator', 'dishwasher'];
// pipes, rings and how many crossings to aim for: the very first round, then the three levels
export const SIZE = { first: { pipes: 2, rings: 2, cross: [1, 1] }, 0: { pipes: 2, rings: 2, cross: [2, 3] }, 1: { pipes: 3, rings: 3, cross: [3, 4] }, 2: { pipes: 3, rings: 3, cross: [5, 8] } };
const D = [[0, -1], [1, 0], [0, 1], [-1, 0]], key = (x, y) => y * COLS + x, at = { 2: [2, 6], 3: [1, 4, 7] };

// the cheapest way from the wheel to the end over ground that costs a different amount every time, so it wanders. used: what's already lying where. A node one straight pipe goes through may be crossed at a right angle
// start: [x, y, dir]. to: [x, y], and up is true when it has to arrive going up, at the very end. mine: ground this pipe has already used
function route(start, to, up, used, cost, mine) {
  const N = COLS * ROWS * 4, d = new Float64Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), s = key(start[0], start[1]) * 4 + start[2]; d[s] = 0; const open = [s]; let end = -1;
  while (open.length) { let b = 0; for (let i = 1; i < open.length; i++) if (d[open[i]] < d[open[b]]) b = i; const c = open[b]; open[b] = open[open.length - 1]; open.pop(); if (done[c]) continue; done[c] = 1; const n = c >> 2, dir = c & 3, x = n % COLS, y = (n / COLS) | 0; if (x === to[0] && y === to[1] && (!up || dir === 0) && (up || !used[n])) { end = c; break; }
    for (let q = 0; q < 4; q++) { if (q === (dir + 2) % 4) continue; const u = used[n]; if (u && q !== dir) continue; const X = x + D[q][0], Y = y + D[q][1]; if (X < 0 || Y < 0 || X >= COLS || Y >= ROWS) continue; const m = key(X, Y); if (mine[m] || Y === ROWS - 1 || (Y === 0 && !(up && X === to[0]))) continue; const w = used[m]; if (w && (w.bend || w.over || (w.dir & 1) === (q & 1) || Y === 0 || Y === ROWS - 1)) continue; if (w && D.some(([a, b]) => { const o = X + a >= 0 && X + a < COLS && Y + b >= 0 && Y + b < ROWS && used[key(X + a, Y + b)]; return o && o.over; })) continue;
      const k = d[c] + (w ? 0 : cost[m * 4 + q]) + (q !== dir ? 1.1 : 0), v = m * 4 + q; if (k < d[v]) { d[v] = k; from[v] = c; open.push(v); } } }
  if (end < 0) return null; const P = []; for (let c = end; c >= 0; c = from[c]) P.push([(c >> 2) % COLS, ((c >> 2) / COLS) | 0, c & 3]); P.reverse(); return P;
}
function lay(P, used, i) {      // false if it runs into itself
  const seen = new Set(), hits = []; for (let k = 0; k < P.length; k++) { const n = key(P[k][0], P[k][1]); if (seen.has(n)) return null; seen.add(n); if (used[n]) hits.push(k); } for (let k = 1; k < hits.length; k++) if (hits[k] - hits[k - 1] < 2) return null;
  for (const a of hits) for (const b of hits) if (a !== b && Math.abs(P[a][0] - P[b][0]) + Math.abs(P[a][1] - P[b][1]) < 2) return null;
  P.forEach(([x, y, dir], k) => { const n = key(x, y), bend = k + 1 < P.length && P[k + 1][2] !== dir; if (used[n]) used[n].over = { a: used[n].i, b: i }; else used[n] = { i, dir, bend, k }; }); return hits.length;
}
// rings go where there's room for a thumb and a wrench: not on or beside a crossing, nothing of another pipe next to them, well apart
function rings(r, L, used, plan) {
  const spots = L.map((P, i) => P.map((p, k) => [p[0], p[1], k]).filter(([x, y, k]) => { if (x < 1 || x > COLS - 2 || y < 1 || y > ROWS - 3 || used[key(x, y)].over || used[key(x, y)].bend) return false; return D.every(([a, b]) => { const o = used[key(x + a, y + b)]; return !o || (o.i === i && !o.over && !(o.bend && b === 0) && Math.abs(o.k - k) === 1); }); })), out = [];
  for (const i of plan) { const S = r.mix(spots[i].slice()).find(([x, y]) => out.every(q => Math.hypot((q.x - x) * 13, (q.y - y) * 15) > 34)); if (!S) return null; out.push({ pipe: i, x: S[0], y: S[1], k: S[2] }); } return out;
}
// a whole pipe: up from the wheel, by way of none, one or two places off to the side, and on to the end
function wind(r, x0, x1, used, cost, n) {
  let P = [[x0, ROWS - 1, 0]]; const mine = []; mine[key(x0, ROWS - 1)] = 1; const side = r() < .5 ? 0 : 1; for (let i = 0; i <= n; i++) { const last = i === n, g = last ? [x1, 0] : [(i + side) % 2 ? r.int(5, 8) : r.int(0, 3), n === 1 ? r.int(2, 6) : i ? r.int(1, 3) : r.int(5, 7)]; if (!last && (used[key(...g)] || mine[key(...g)])) return null; const Q = route(P[P.length - 1], g, last, used, cost, mine); if (!Q) return null; for (const q of Q.slice(1)) { mine[key(q[0], q[1])] = 1; P.push(q); } } return P;
}
// one try at a maze, or null. Finding good ones takes thousands of tries, so it's done ahead of time (test/bake_maze.html) and the best are kept in data/fix/mazes.json
export function attempt(r, size) {
  const Z = SIZE[size], X = at[Z.pipes], to = r.mix(X.slice()), used = [], L = []; let cross = 0; if (size !== 'first' && Z.pipes === 3 && to.every((x, i) => x === X[i])) return null;
  for (const i of r.mix(X.map((_, k) => k))) { const cost = new Float64Array(COLS * ROWS * 4); for (let k = 0; k < cost.length; k++) cost[k] = size === 'first' ? .3 + r() : 1.2 + r() * 2.4; const P = wind(r, X[i], to[i], used, cost, size === 'first' ? 0 : r.int(size === 0 ? 0 : 1, 2)); if (!P) return null; const c = lay(P, used, i); if (c == null) return null; cross += c; L[i] = P; }
  if (cross < Z.cross[0] || cross > Z.cross[1]) return null; const each = X.map((_, i) => used.filter(u => u && u.over && (u.over.a === i || u.over.b === i)).length); if (Math.min(...each) < 1) return null;
  const o = r.mix(X.map((_, i) => i)), plan = size === 2 ? [o[0], o[0], o[1]] : o.slice(0, Z.rings), R = rings(r, L, used, plan); if (!R) return null;
  const bend = L.map(P => P.reduce((a, p, k) => a + (k && P[k - 1][2] !== p[2] ? 1 : 0), 0)), jog = L.reduce((a, P) => { let last = -9; P.forEach((p, k) => { if (k && P[k - 1][2] !== p[2]) { if (k - last < 2) a++; last = k; } }); return a; }, 0), over = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const u = used[key(x, y)]; if (u && u.over) { const t = r() < .5; over.push({ x, y, top: t ? u.over.a : u.over.b, under: t ? u.over.b : u.over.a }); } }
  let near = 0; for (let y = 1; y < ROWS - 1; y++) for (let x = 0; x < COLS; x++) { const u = used[key(x, y)], v = x < COLS - 1 && used[key(x + 1, y)], w = y < ROWS - 2 && used[key(x, y + 1)]; if (u && v && u.i !== v.i && !u.over && !v.over) near += 1; if (u && w && u.i !== w.i && !u.over && !w.over) near += .6; }
  return { pipes: L, rings: R.map(({ pipe, x, y }) => ({ pipe, x, y })), over, ugly: near * .9 + jog * 2 + Math.max(...bend) * .8 + bend.reduce((a, b) => a + b, 0) * .3 };      // little jogs are ugly, so are pipes side by side, and so is one pipe with all the corners
}
export const flip = m => ({ pipes: m.pipes.map(P => P.map(([x, y, d]) => [COLS - 1 - x, y, d & 1 ? 4 - d : d])), rings: m.rings.map(q => ({ ...q, x: COLS - 1 - q.x })), over: m.over.map(q => ({ ...q, x: COLS - 1 - q.x })) });
