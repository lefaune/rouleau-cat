/**
 * Offline solar ephemeris and calendar calculations (daylight duration, season, solstice/equinox countdown).
 */

export const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

export const daysInYear = (y) => (isLeapYear(y) ? 366 : 365);

/** 1-based day of the year (1..366). */
export function dayOfYear(date = new Date()) {
  const start = Date.UTC(date.getFullYear(), 0, 1);
  const cur = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((cur - start) / 86400000) + 1;
}

/** ISO 8601 week number (1..53). */
export function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

/**
 * Approximate daylight duration in minutes for a given date and latitude (degrees North).
 * Uses standard solar declination and -0.833° horizon refraction.
 */
export function daylightMinutes(date = new Date(), latDeg = 48.85) {
  const n = dayOfYear(date);
  const rad = Math.PI / 180;
  // Solar declination approximation (radians).
  const decl = 23.44 * rad * Math.sin(((2 * Math.PI) / 365) * (n - 81));
  const lat = latDeg * rad;
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
  if (cosH <= -1) return 1440;
  if (cosH >= 1) return 0;
  const hDeg = Math.acos(cosH) / rad;
  return hDeg * 8; // 2 * hDeg * 4 minutes per degree
}

/** Format minutes as "8h 19". */
export function formatDuration(mins) {
  const total = Math.max(0, Math.round(mins));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}`;
}

/**
 * Current astronomical season and countdown to the next solstice or equinox.
 * @returns {{ season: string, nextEvent: string, daysUntil: number }}
 */
export function seasonInfo(date = new Date()) {
  const y = date.getFullYear();
  const todayUtc = Date.UTC(y, date.getMonth(), date.getDate());
  const events = [
    { utc: Date.UTC(y, 2, 20), seasonAfter: 'Printemps', label: 'Équinoxe de printemps' },
    { utc: Date.UTC(y, 5, 21), seasonAfter: 'Été', label: 'Solstice d’été' },
    { utc: Date.UTC(y, 8, 22), seasonAfter: 'Automne', label: 'Équinoxe d’automne' },
    { utc: Date.UTC(y, 11, 21), seasonAfter: 'Hiver', label: 'Solstice d’hiver' },
    { utc: Date.UTC(y + 1, 2, 20), seasonAfter: 'Printemps', label: 'Équinoxe de printemps' },
  ];

  let season = 'Hiver';
  let next = events[0];
  for (const ev of events) {
    if (todayUtc >= ev.utc) {
      season = ev.seasonAfter;
    } else {
      next = ev;
      break;
    }
  }
  const daysUntil = Math.max(0, Math.round((next.utc - todayUtc) / 86400000));
  return { season, nextEvent: next.label, daysUntil };
}

/**
 * Full ephemeris summary for a date and latitude.
 */
export function ephemeride(date = new Date(), latDeg = 48.85) {
  const doy = dayOfYear(date);
  const totalDays = daysInYear(date.getFullYear());
  const yesterday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  const daylightMin = daylightMinutes(date, latDeg);
  const prevDaylightMin = daylightMinutes(yesterday, latDeg);
  const deltaMin = Math.round(daylightMin - prevDaylightMin);
  return {
    dayOfYear: doy,
    daysInYear: totalDays,
    yearPct: Math.round((doy / totalDays) * 100),
    week: isoWeek(date),
    daylightMin,
    daylightText: formatDuration(daylightMin),
    deltaMin,
    ...seasonInfo(date),
  };
}
