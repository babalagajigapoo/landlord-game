// Levels 1 to 14. XP comes from landlording: rent collected, fixes, hearts, leases, diner shifts, odd jobs.
// Every level opens something you can see.
import { S } from './game.js';
import * as G from './game.js';

export const XP_AT = [0, 0, 150, 400, 900, 1500, 2300, 3300, 4600, 6200, 8100, 10300, 12800, 15600, 18700];   // XP needed to reach each level
export const MAX = 14;   // Level 9: Cedarvale's new builds; Level 11: Commerce Row (data/hoods.json; their unlock lines come from there)
export const UNLOCKS = {
  2: [['pete', 'Pete the Pro joins the Crew board'], ['vinny', "Vinny's Pawn opens: gifts from $10 to $80"], ['deco2', 'More furniture in the shops']],
  3: [['rent3', 'A third empty house can be up for rent at once'], ['slot2', 'A second applicant can wait at each listed house'], ['list1', 'One more house up for sale at a time'], ['jobs2', 'Better-paying odd jobs']],
  4: [['street_depot', 'Depot Rd and Tin Alley open: houses for sale there'], ['deco3', 'Even more furniture in the shops']],
  5: [['list2', 'Another house up for sale at a time'], ['jobs3', 'A third odd job on the board each day']],
  6: [['rent4', 'A fourth empty house can be up for rent at once'], ['slot3', 'A third applicant can wait at each house'], ['street_fifties', 'Market, Linden, Pine, Birch and Maple St open']],
  7: [['deco4', 'The fancy furniture'], ['street_old', 'Walnut, Chestnut, Court and Bank St open'], ['boss', 'Somebody can look after a street for you']],
  8: [['street_rough', 'Acres Ln and Flats Rd open'], ['pete_deal', 'Pete gives you the regulars price (20% off)']],
  10: [['bank_loan', 'The bank starts writing to you']],   // (js/bank.js, Fern)
  12: [['row_sale3', 'More buildings for sale on Commerce Row']],
  13: [['row_own2', 'Own a second building on Commerce Row']],
  14: [['town_gifts', 'Town Hall starts writing to you']]   // (js/townhall.js, Clover)
};
// streets you can buy on, by level
// Wren's town adds Tin Alley (cheap cottages behind Elm), Maple St (fifties) and downtown's Court St and Bank St
export const STREETS = [[1, ['Elm St', 'Main St', 'Cross St']], [4, ['Depot Rd', 'Tin Alley']], [6, ['Market St', 'Linden St', 'Pine St', 'Birch St', 'Tower St', 'Maple St']], [7, ['Walnut St', 'Chestnut St', 'Court St', 'Bank St']], [8, ['Acres Ln', 'Flats Rd', 'Oak Ave', 'Mill Ln']]];

export const level = () => Math.max(1, Math.min(MAX, (S && S.level) || 1));
export function has(k) { const L = level(); for (let l = 2; l <= L; l++) if ((UNLOCKS[l] || []).some(u => u[0] === k)) return true; return false; }
// another neighborhood's streets ("northside:Cedar Rd") are open when the neighborhood is (hoods.js fills ext in)
export const ext = { hoodOpen: null, hoodLevel: null };
const hoodOfStreet = st => { const i = String(st || '').indexOf(':'); return i > 0 ? st.slice(0, i) : null; };
export function streetOpen(street) { const h = hoodOfStreet(street); if (h) return !!(ext.hoodOpen && ext.hoodOpen(h)); const L = level(); return STREETS.some(([l, ss]) => l <= L && ss.includes(street)); }
export function streetLevel(street) { const h = hoodOfStreet(street); if (h) return ext.hoodLevel ? ext.hoodLevel(h) : 99; const s = STREETS.find(([, ss]) => ss.includes(street)); return s ? s[0] : 1; }
export function progress() {
  const L = level(), xp = S.xp || 0;
  if (L >= MAX) return { level: L, xp, into: 1, need: 0, next: null };
  const a = XP_AT[L], b = XP_AT[L + 1];
  return { level: L, xp, into: Math.max(0, Math.min(1, (xp - a) / (b - a))), need: b - xp, next: UNLOCKS[L + 1] || [] };
}
// XP: a small log of where it came from (for the Level screen)
export function addXP(n, why) {
  if (!S || !(n > 0)) return;
  S.xp = Math.round(((S.xp || 0) + n) * 10) / 10;
  if (why) { S.xpLog = S.xpLog || {}; S.xpLog[why] = Math.round(((S.xpLog[why] || 0) + n) * 10) / 10; }
  if (!S.level) S.level = 1;
  while (S.level < MAX && S.xp >= XP_AT[S.level + 1]) {
    S.level++;
    G.emit('level', S.level);
  }
}
export const levelLine = l => (UNLOCKS[l] || []).map(u => u[1]).join(' · ');
// how many houses can be up for sale at once, how many applicants can wait at one house, odd jobs a day
export const listingCap = () => 3 + (has('list1') ? 1 : 0) + (has('list2') ? 1 : 0) + (level() >= 7 ? 1 : 0);
// applicants waiting at one house (as it was)
export const appSlots = () => has('slot3') ? 3 : has('slot2') ? 2 : 1;
// empty houses up for rent at once (the climb, Rook): 2 from Level 1, 3 from Level 3, 4 from Level 6 (it was 1, 2, 3 and shared appSlots)
export const RENT_AT = [[1, 2], [3, 3], [6, 4]];
export const listSlots = () => RENT_AT.filter(([l]) => level() >= l).pop()[1];
export const listSlotsNext = () => RENT_AT.find(([l]) => level() < l) || null;
export const jobsADay = () => has('jobs3') ? 3 : 2;
export const decoTier = () => has('deco4') ? 4 : has('deco3') ? 3 : has('deco2') ? 2 : 1;
