// Seasons, weather, holidays and the time of day. Pure functions: nothing here touches the save.
// A season is 28 days, a year 112. Day 1 is the first day of fall.

export const SEASONS = ['fall', 'winter', 'spring', 'summer'];
export const seasonOf = d => SEASONS[Math.floor((Math.max(1, d) - 1) / 28) % 4];
export const seasonDay = d => ((Math.max(1, d) - 1) % 28) + 1;
export const yearOf = d => Math.floor((Math.max(1, d) - 1) / 112) + 1;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const weekdayOf = d => WEEKDAYS[(Math.max(1, d) - 1) % 7];

// holiday: [season, day of the season]
export const HOLIDAYS = { halloween: ['fall', 14], thanksgiving: ['fall', 25], christmas: ['winter', 12], newyear: ['winter', 18], valentine: ['winter', 26], fools: ['spring', 3], fourth: ['summer', 12] };
export const HOLIDAY_NAMES = { halloween: 'Halloween', thanksgiving: 'Thanksgiving', christmas: 'Christmas', newyear: "New Year's", valentine: "Valentine's Day", fools: "April Fools'", fourth: 'the Fourth' };
export function holidayOn(d) {
  const s = seasonOf(d), sd = seasonDay(d);
  for (const k in HOLIDAYS) if (HOLIDAYS[k][0] === s && HOLIDAYS[k][1] === sd) return k;
  return null;
}
// a holiday line may show on the day itself and the day before
export const holidayNear = d => holidayOn(d) || holidayOn(d + 1);

// ---------------------------------------------------------------- weather, from the save's seed: a reload never changes it
export const WEATHERS = ['clear', 'overcast', 'rain', 'wind', 'fog', 'snow'];
const ODDS = {
  fall: { clear: 3, overcast: 3, rain: 2.2, wind: 2, fog: 1.3, snow: 0 },
  winter: { clear: 2, overcast: 3, rain: 0.6, wind: 1.4, fog: 1, snow: 3.2 },
  spring: { clear: 3, overcast: 2, rain: 3, wind: 1.5, fog: 1, snow: 0 },
  summer: { clear: 6, overcast: 1.4, rain: 1.4, wind: 1, fog: 0.3, snow: 0 }
};
export function hash(a, b = 0) {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const wcache = new Map();
export function weatherOf(d, seed = 1) {
  const key = seed + ':' + d;
  if (wcache.has(key)) return wcache.get(key);
  const s = seasonOf(d);
  let w;
  // weather tends to hang around for a day or two (never across a season change)
  if (d > 1 && seasonOf(d - 1) === s && hash(seed, d * 3 + 1) < 0.34) w = weatherOf(d - 1, seed);
  else {
    const o = ODDS[s], tot = WEATHERS.reduce((a, k) => a + o[k], 0);
    let r = hash(seed, d * 3) * tot; w = 'clear';
    for (const k of WEATHERS) { r -= o[k]; if (r <= 0) { w = k; break; } }
  }
  if (w === 'snow' && s !== 'winter') w = 'overcast';
  wcache.set(key, w);
  return w;
}
// as a word in a sentence: "Rainy." "It's foggy."
export const WEATHER_WORD = { clear: 'clear', overcast: 'overcast', rain: 'rainy', wind: 'windy', fog: 'foggy', snow: 'snowy' };

// ---------------------------------------------------------------- the time of day
// hours run 7 (morning) to 22 while you have energy; night runs past midnight (24 = 12am, 27 = 3am)
export function timeOf(h, night) {
  if (night || h >= 22) return 'night';
  if (h < 11) return 'morning';
  if (h < 16) return 'midday';
  return 'evening';
}
export function clockText(h) {
  const m = Math.round(h * 60) % (24 * 60), hh = Math.floor(m / 60), mm = m % 60;
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')}${hh < 12 ? 'am' : 'pm'}`;
}
// a night hour for something that happens "tonight": 10:40pm to 3:50am, same answer for the same key
export const nightHour = (seed, key) => 22.66 + hash(seed, key) * 5.2;
