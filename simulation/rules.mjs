export const defaults = Object.freeze({ playDays: 3, forecastMonths: 12, forecastYears: Object.freeze([1]) });
export const exits = Object.freeze({ 2: '옆 동네', 3: '3년 뒤', 4: '다른 도시 열차표' });
export const dailyActions = 3;

export function settings(overrides = {}) {
  const { playDays, forecastMonths, forecastYears } = { ...defaults, ...overrides };
  if (!Number.isSafeInteger(playDays) || playDays < 1) throw new RangeError('playDays must be a positive integer');
  if (!Number.isInteger(forecastMonths) || forecastMonths < 1 || forecastMonths > 60) throw new RangeError('forecastMonths must be within 1–60');
  if (!Array.isArray(forecastYears) || !forecastYears.length || forecastYears.some(year => !Number.isInteger(year) || year < 1 || year > 5)) {
    throw new RangeError('forecastYears must contain years 1–5');
  }
  return { playDays, forecastMonths, forecastYears: [...new Set(forecastYears)].sort((a, b) => a - b) };
}

export const clamp = (value, low = 0, high = 100) => Math.min(high, Math.max(low, value));

export function calendarDay(value, change = 0) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Expected YYYY-MM-DD');
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) throw new RangeError('Invalid calendar day');
  date.setUTCDate(date.getUTCDate() + change);
  return date.toISOString().slice(0, 10);
}

export function calendarMonth(value, offset) {
  const date = new Date(`${value.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

// Namespace rolls so equivalent forecasts reuse the same monthly chance factors.
export function chance(seed, key) {
  let hash = (seed ^ 2166136261) >>> 0;
  for (const letter of key) hash = Math.imul(hash ^ letter.codePointAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

export function roll(seed, key, [min, max]) {
  return min + Math.floor(chance(seed, key) * (max - min + 1));
}

export const levelFor = (xp, day = 2) => day === 1 ? 1 : 1 + [2, 6, 11].filter(threshold => xp >= threshold).length;
export const unlocksFor = (xp, day) => Object.entries(exits).filter(([level]) => Number(level) <= levelFor(xp, day)).map(([, title]) => title);
