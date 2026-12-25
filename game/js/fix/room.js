// The real house view after a job, on a page of its own: loads just what the house view needs, starts a throwaway game (nothing is saved),
// and shows one room with the paper you put up. In the game itself none of this is needed: set S.fix[lot][room] = { wall } and open the house.
const J = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
let boot = null;
async function start() {
  const [G, HV, SPR, SPK] = await Promise.all([import('../game.js'), import('../houseview.js'), import('../sprites.js'), import('../speech.js')]), D = G.D;
  const [game, week1, reactions, lots, floorplans, people] = await Promise.all(['data/game.json', 'data/week1.json', 'data/reactions.json', 'assets/map/lots_new.json', 'data/floorplans.json', 'data/people.json'].map(J)); await SPR.loadSprites();
  Object.assign(D, { game, week1, reactions, floorplans, people: people && people.households ? people : { households: [] }, hang: [], gifts: { items: [] }, jobs: [], paper: [] }); await SPK.loadSpeech('data/speech/');
  D.map = { w: 100, h: 100, walks: [], lots: lots.lots, streets: lots.streets || [], landmarks: lots.landmarks || [], byId: Object.fromEntries(lots.lots.map(l => [l.id, l])) }; for (const l of lots.lots) if (l.beds == null) l.beds = 2; G.newGame(); return { G, HV };
}
export const warm = () => boot || (boot = start());
// put the paper on the wall and draw the room. Returns a stop function
export async function showRoom(canvas, lot, room, wall, still) {
  const { G, HV } = await warm(), quiet = new Proxy({}, { get: (_, k) => k === 'js' ? undefined : () => {} }); if (!G.S.owned.includes(lot)) G.S.owned.push(lot); ((G.S.fix = G.S.fix || {})[lot] = G.S.fix[lot] || {})[room] = { wall };
  const h = new HV.HouseView(canvas, quiet); h.open(lot); const r = h.byRoom[room], v = h.v, go = now => { const z = Math.min(v.W / (r.w + 14), v.H / (r.h + 16)); v.maxZ = Math.max(v.maxZ, z); if (now) { v.z = z; v.cx = r.x + r.w / 2; v.cy = r.y + r.h / 2; v.clamp(); } else v.flyTo(r.x + r.w / 2, r.y + r.h / 2, z, 900); };
  if (still) go(true); let live = true, last = performance.now(), t = still ? 0 : setTimeout(() => go(false), 700); const f = now => { if (!live) return; const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now; try { h.update(dt); h.draw(); } catch (e) { live = false; console.error(e); return; } requestAnimationFrame(f); }; h.draw(); requestAnimationFrame(f);
  return Object.assign(() => { live = false; clearTimeout(t); h.close(); }, { view: h });
}
