// The game's side of a business view: who works there today, how busy it is, and who walks in. Reads the save, never writes to it.
import { D, S } from '../game.js';
import * as G from '../game.js';
import * as ME from '../me.js';
import * as F from '../folk.js';
import { SP, hasAnim, sheetOfFrame } from '../sprites.js';
import { dice, seedOf } from './sim.js';
import * as OWN from './own.js';
import * as SH from './shelf.js';
import * as DL from './deals.js';
import * as SG from './signs.js';
import * as PG from './program.js';
import * as UP from './ups.js';

// two people who work at Hal's have no walking frames of their own yet, so they're made of doll parts until Mabel's are in
const DOLLS = {
  hal: { body: 'round', bits: 'a', skin: [150, 96, 66], hair: 'short', hair_color: [232, 232, 238], brows: 'none', eyes: 'dots', face: 'plain', beard: 'stache', beard_color: [232, 232, 238], top: 'apron', top_color: [150, 200, 236], bottom: 'pants', bottom_color: [70, 60, 84], shoes: 'sneakers', shoes_color: [60, 50, 60], hat: 'none', scarf: 'scarf', scarf_color: [226, 56, 60], glasses: 'none', tattoo: 'none', extra: 'none', name: 'Hal' },
  mags: { body: 'small', bits: 'b', skin: [246, 200, 172], hair: 'bun', hair_color: [226, 226, 234], brows: 'none', eyes: 'dots', face: 'blush', beard: 'none', top: 'apron', top_color: [246, 140, 176], bottom: 'skirt', bottom_color: [246, 140, 176], shoes: 'sneakers', shoes_color: [250, 250, 250], hat: 'none', scarf: 'none', glasses: 'specs', glasses_color: [60, 60, 84], tattoo: 'none', extra: 'pencil', name: 'Mags' },
  odell: { body: 'tall', bits: 'a', skin: [206, 150, 112], hair: 'short', hair_color: [150, 146, 156], brows: 'none', eyes: 'dots', face: 'plain', beard: 'none', top: 'tee', top_color: [246, 240, 220], bottom: 'pants', bottom_color: [72, 84, 120], shoes: 'sneakers', shoes_color: [90, 70, 60], hat: 'none', scarf: 'none', glasses: 'specs', glasses_color: [60, 60, 84], tattoo: 'none', extra: 'pencil', name: 'Odell' }
};
export const dollOf = id => DOLLS[id] ? doll(id, DOLLS[id]) : null;
const doll = (key, l) => { const o = ME.fixLook(l); o.dressed = true; return o; };
export function townLook(i) { const r = dice(seedOf('town' + i)), l = ME.randomLook({}, r); if (['knight', 'party', 'tophat'].includes(l.hat)) l.hat = 'none'; if (['robe', 'waders', 'labcoat', 'holiday'].includes(l.top)) l.top = 'tee'; if (l.bottom === 'boxers') l.bottom = 'pants'; if (l.glasses === 'sleepmask') l.glasses = 'none'; if (['slippers', 'socks'].includes(l.shoes)) l.shoes = 'sneakers'; l.dressed = true; return l; }
// how to draw somebody: { set } for people with their own frames, { look } for everybody made of doll parts. Only ever dressed frames.
export function looksOf(house, art) {
  const kept = {};
  return p => {
    if (!SP.me && !hasAnim(p.id + '_idle')) return null;      // the doll sheet didn't load: plain figures, and look again next time
    if (p.lookId != null) return kept[p.lookId] || (kept[p.lookId] = { look: townLook(p.lookId) });
    if (p.worker && art && art.anims && art.anims[p.id + '_apron_idle']) return kept[p.id + '_apron'] || (kept[p.id + '_apron'] = { set: p.id + '_apron', tall: true });      // on a shift: their own clothes, with the apron and the paper hat
    if (kept[p.id]) return kept[p.id];
    if (p.doll) return (kept[p.id] = { look: doll(p.id, p.doll) });      // somebody a business brings in itself, with the look written in its own file (the man with the quarters)
    if (art && art.anims && art.anims[p.id + '_idle']) return (kept[p.id] = { set: p.id });
    if (hasAnim(p.id + '_walk_right')) return (kept[p.id] = { set: p.id });
    if (DOLLS[p.id]) return (kept[p.id] = { look: doll(p.id, DOLLS[p.id]) });
    const set = house && house.sprId ? house.sprId({ id: p.id }) : p.id; if (hasAnim(set + '_idle')) return (kept[p.id] = { set });
    const l = house && house.lookOf && house.lookOf(p.id); return (kept[p.id] = { look: l ? Object.assign({}, l, { dressed: true }) : townLook(seedOf(p.id) % 1000) });
  };
}
// where the save says somebody is by now: 'bed', 'away', or something at home (somebody who works nights is in bed half the day)
const nowAt = (id, h) => OWN.dayUse(id, ownDay(id, h), h);
function ownDay(id, h) {
  const t = (D.week1.tenants || {})[id]; if (!t || !t.routine) return 'couch'; const H = t.routine_hours || t.routine.map((_, i) => i * 24 / t.routine.length); let b = -1, bh = -1, m = 0, mh = -1;
  H.forEach((v, i) => { if (v <= h && v > bh) { bh = v; b = i; } if (v > mh) { mh = v; m = i; } }); return t.routine[b >= 0 ? b : m];
}
const legendKey = id => (/^lg_([a-z]+)/.exec(id) || [])[1] || null, NOT_HERE = new Set(['lulu']);   // a spider monkey isn't let in
export function regulars() {
  const out = [], h = G.hour(); for (const [id, st] of Object.entries(S.tenants || {})) { if (!st || !st.house || OWN.atWork(id, h) || OWN.atWork(id, h + .25) || !G.tdef(id) || NOT_HERE.has(legendKey(id)) || (F.PM && F.PM.isMinor && F.PM.isMinor(id))) continue; out.push(id); } return out;   // (nobody under 18 comes in by themselves)
}
const nameOf = id => { const p = (F.person && F.person(id)) || {}, c = (D.game.cast || {})[id] || {}; return c.name || p.name || (G.tdef(id) || {}).name || id; };
const quiet = id => { const P = F.PM; return !!(P && ((P.isProtected && P.isProtected(id)) || (P.isFriend && P.isFriend(id)))); };
const PALS = { lg_alexis: ['lg_pablo'], lg_pablo: ['lg_alexis'], lg_baileys_kelly: ['lg_baileys_dez'], lg_baileys_dez: ['lg_baileys_kelly'] };
export function tenant(id) { const hush = quiet(id) || !['dot', 'gerald', 'roni', 'feather'].includes(id); return { id, name: String(nameOf(id)).split(' ')[0], voice: id, hush, tenant: true, polite: quiet(id), wide: wide(id) }; }
// Dani and Madi only ever come in with Kelly or Dez, one at a time (a booth seats two)
const PARENT = ['lg_baileys_kelly', 'lg_baileys_dez'], GIRLS = ['lg_baileys_dani', 'lg_baileys_madi'];
const bring = (id, r, h, sim) => { if (h >= 21 || !PARENT.includes(id) || r() > .6) return null; const home = S.tenants[id].house, L = GIRLS.filter(q => S.tenants[q] && S.tenants[q].house === home && !sim.known(q) && nowAt(q, h) !== 'bed'); return L.length ? tenant(L[Math.floor(r() * L.length)]) : null; };
const wide = id => [id, ((F.person && F.person(id)) || {}).sprite, legendKey(id)].some(k => { const f = k + '_idle_0', s = k && sheetOfFrame(f), r = s && s.frames[f]; return !!r && r[2] > 24; });     // Phil's hair needs room
// who comes in next: mostly your own tenants when they're up and out, and people from around town
export function walkIns(hour) {
  const last = {}; let n = 0;
  return (r, sim) => {
    const h = hour(), free = [];
    for (const id of regulars()) { if (sim.known(id) || (last[id] != null && sim.t - last[id] < 200)) continue; const at = nowAt(id, h); if (at === 'bed') continue; free.push([id, at === 'away' ? 5 : 1.6]); }
    const all = free.reduce((a, x) => a + x[1], 0);
    if (all && r() < Math.min(.68, .2 + all * .08)) { let k = r() * all; for (const [id, w] of free) if ((k -= w) <= 0) { last[id] = sim.t; const t = tenant(id); t.bring = bring(id, r, h, sim); const p = t.bring ? null : (PALS[id] || []).find(q => S.tenants[q] && S.tenants[q].house && !sim.known(q)); if (p && r() < .7) { t.pal = tenant(p); last[p] = sim.t; } return t; } }
    const i = Math.floor(r() * 70), pal = r() < .14 ? { id: 'town_b' + i, lookId: 100 + i, name: '', town: true } : null; n++; return { id: 'town_' + i, lookId: i, name: '', town: true, pal };
  };
}
// how busy the hour is. 1 is an ordinary one
export function busyNow(R) { return OWN.busyAt(G.hour(), S.day, R) * (OWN.owns(R.id) ? OWN.regularsK(R) : 1); }
// everything the view needs to know about right now: who's on this shift (own.js), what's on the board, what's broken. Nobody on = shut
export function today(R) {
  const own = OWN.rec(R.id) || {}, lv = (S.diner && S.diner.level) || 1, order = Object.keys(R.goods).filter(d => !R.goods[d].needs), h = G.hour(), shuts = OWN.closes(R.id), up = OWN.owns(R.id) && UP.hasUps(R) ? UP.forView(R, own) : null;
  const staff = OWN.rosterAt(R.id, Math.max(R.hours[0], Math.min(shuts - .01, h))), menu = R.kind === 'shop' ? order : up && up.cooked ? up.cooked : own.menu || order.slice(0, Math.min(order.length, 3 + lv)), open = !!staff.length && (R.night || shuts > R.hours[1] || !G.isNight()) && h >= R.hours[0] && h < shuts;
  const sl = SH.hasShelf(R) ? slotsNow(R) : null;
  const dl = DL.hasDeals(R) && OWN.owns(R.id) && open ? DL.left(R, own, h) : null;
  const sg = SG.hasSigns(R) ? Object.assign(SG.today(R, OWN.owns(R.id) ? own : null, OWN.owns(R.id) ? OWN.dayOf(R.id).came : 60), { kid: OWN.showsUp(R, 'squeegee') }) : null;      // the board, the forecast, and who's back for a free one
  const pg = PG.hasProgram(R) ? PG.today(R, OWN.owns(R.id) ? own : null) : null, phase = open ? 'night' : h >= (R.practice_from || 0) && h < R.hours[0] && staff.length ? 'day' : 'dark';      // the club: tonight's program, and what's going on in there at this hour
  return { ups: up, program: pg, phase, slots: sl, deals: dl, signs: sg, staff, team: staff.map(w => w.id + w.skill + w.roles[0]).join(), menu, broken: own.broken || [], busy: own.busy != null ? own.busy : busyNow(R), open, desk: h < 25, key: [S.day, menu.join(), (own.broken || []).join(), sl ? Object.values(sl).map(q => q.k).join() : ''].concat(up ? [up.has.join(), up.extras.join()] : []).concat(pg ? [pg.order.join(), pg.fog, phase, phase === 'night' ? Math.floor(h) : 0] : []).join('|'), seed: seedOf((S.seed || 1) + '|' + R.id + '|' + S.day + '|' + Math.floor(h)) };
}
// what's on the two shelves at this hour: what was there this morning, less what's sold since. Before it's yours Mr. Baek picks
export function slotsNow(R) {
  const h = G.hour(), [a, z] = R.hours, gone = Math.max(0, Math.min(1, (h - a) / (z - a))), out = {}, own = OWN.owns(R.id) && OWN.rec(R.id);
  if (!own) { const L = SH.slotsOf(R), k = R.own.shelf.his[G.seasonNow()]; L.forEach((s, i) => { out[s] = { k: k[i], n: 3 + dice(seedOf(s + S.day))() * 7 | 0, p: .15 }; }); return out; }
  const sold = OWN.dayOf(R.id).sold || {}, came = Math.max(20, OWN.dayOf(R.id).came); for (const s of SH.slotsOf(R)) { const q = SH.here(own, s); if (q) out[s] = { k: q.k, n: Math.max(q.n - (sold[s] || 0) > 0 ? 1 : 0, Math.round(q.n - (sold[s] || 0) * gone)), p: Math.min(.3, SH.wanted(R, q.k, S.day) / came * 1.5) }; }
  return out;
}
export function env() { const h = G.hour(), n = G.isNight(); return { hour: h, night: n, time: n || h >= 21 ? 'night' : h >= 17.5 ? 'evening' : h < 9 ? 'morning' : 'day', season: G.seasonNow(), weather: G.weatherToday() }; }
