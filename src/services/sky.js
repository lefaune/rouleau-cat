/**
 * Offline Northern-hemisphere evening sky map calculations.
 * Real J2000 coordinates (RA in hours, Dec in degrees, visual magnitude) for major constellations.
 */

const RAD = Math.PI / 180;

/**
 * Each constellation: { name, star (brightest label), stars: [[raHours, decDeg, mag], ...], lines: [[i, j], ...] }
 */
export const CONSTELLATIONS = [
  {
    name: 'Grande Ourse',
    star: 'Alioth',
    stars: [
      [11.06, 61.75, 1.8], [11.03, 56.38, 2.4], [11.90, 53.69, 2.4], [12.26, 57.03, 3.3],
      [12.90, 55.96, 1.8], [13.40, 54.93, 2.2], [13.79, 49.31, 1.9],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    name: 'Petite Ourse',
    star: 'Polaire',
    stars: [
      [2.53, 89.26, 2.0], [17.54, 86.59, 4.3], [16.77, 82.04, 4.2], [15.73, 77.79, 4.3],
      [14.85, 74.16, 2.1], [15.35, 71.83, 3.0], [16.29, 75.76, 5.0],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  {
    name: 'Cassiopée',
    star: 'Schedar',
    stars: [
      [0.15, 59.15, 2.3], [0.68, 56.54, 2.2], [0.95, 60.72, 2.2], [1.43, 60.24, 2.7], [1.91, 63.67, 3.4],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    name: 'Orion',
    star: 'Bételgeuse',
    stars: [
      [5.92, 7.41, 0.5], [5.42, 6.35, 1.6], [5.60, -0.30, 2.2], [5.60, -1.20, 1.7],
      [5.68, -1.94, 1.8], [5.79, -9.67, 2.1], [5.24, -8.20, 0.1],
    ],
    lines: [[0, 1], [0, 4], [1, 2], [2, 3], [3, 4], [2, 6], [4, 5], [5, 6]],
  },
  {
    name: 'Grand Chien',
    star: 'Sirius',
    stars: [
      [6.75, -16.72, -1.4], [6.38, -17.96, 2.0], [7.14, -26.39, 1.8], [6.98, -28.97, 1.5], [7.40, -29.30, 2.4],
    ],
    lines: [[0, 1], [0, 2], [2, 3], [2, 4]],
  },
  {
    name: 'Taureau',
    star: 'Aldébaran',
    stars: [
      [4.60, 16.51, 0.9], [4.48, 15.63, 3.4], [4.33, 15.63, 3.6], [4.48, 19.18, 3.5],
      [5.44, 28.61, 1.7], [5.63, 21.14, 3.0], [3.79, 24.11, 2.9],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [3, 6]],
  },
  {
    name: 'Gémeaux',
    star: 'Pollux',
    stars: [
      [7.58, 31.89, 1.6], [7.76, 28.03, 1.1], [7.07, 20.57, 3.8], [6.63, 16.40, 1.9],
      [6.38, 22.51, 2.9], [6.73, 25.13, 3.0],
    ],
    lines: [[0, 1], [0, 5], [5, 4], [1, 2], [2, 3]],
  },
  {
    name: 'Cocher',
    star: 'Capella',
    stars: [
      [5.28, 46.00, 0.1], [5.99, 44.95, 1.9], [5.99, 37.21, 2.6], [5.44, 28.61, 1.7], [4.95, 33.17, 2.7],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]],
  },
  {
    name: 'Persée',
    star: 'Mirfak',
    stars: [
      [3.41, 49.86, 1.8], [3.08, 53.51, 2.9], [3.72, 47.79, 3.0], [3.96, 40.01, 2.9],
      [3.90, 31.88, 2.9], [3.14, 40.96, 2.1],
    ],
    lines: [[1, 0], [0, 2], [2, 3], [3, 4], [0, 5]],
  },
  {
    name: 'Cygne',
    star: 'Deneb',
    stars: [
      [20.69, 45.28, 1.3], [20.37, 40.26, 2.2], [19.51, 27.96, 3.1], [20.77, 33.97, 2.5], [19.75, 45.13, 2.9],
    ],
    lines: [[0, 1], [1, 2], [3, 1], [1, 4]],
  },
  {
    name: 'Lyre',
    star: 'Véga',
    stars: [
      [18.62, 38.78, 0.0], [18.83, 33.36, 3.5], [18.98, 32.69, 3.3], [18.91, 36.90, 4.3], [18.75, 37.60, 4.4],
    ],
    lines: [[0, 4], [4, 3], [3, 2], [2, 1], [1, 4]],
  },
  {
    name: 'Aigle',
    star: 'Altaïr',
    stars: [
      [19.85, 8.87, 0.8], [19.77, 10.61, 2.7], [19.92, 6.41, 3.7], [19.09, 13.86, 3.0], [19.42, 3.11, 3.4],
    ],
    lines: [[1, 0], [0, 2], [0, 3], [0, 4]],
  },
  {
    name: 'Pégase',
    star: 'Markab',
    stars: [
      [23.08, 15.21, 2.5], [23.06, 28.08, 2.4], [0.14, 29.09, 2.1], [0.22, 15.18, 2.8],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0]],
  },
  {
    name: 'Andromède',
    star: 'Mirach',
    stars: [
      [0.14, 29.09, 2.1], [0.66, 30.86, 3.3], [1.16, 35.62, 2.1], [2.06, 42.33, 2.1],
    ],
    lines: [[0, 1], [1, 2], [2, 3]],
  },
  {
    name: 'Lion',
    star: 'Régulus',
    stars: [
      [10.14, 11.97, 1.4], [10.12, 16.76, 3.5], [10.33, 19.84, 2.0], [10.28, 23.42, 3.4],
      [11.24, 20.52, 2.6], [11.82, 14.57, 2.1], [11.24, 15.43, 3.3],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [5, 6], [6, 0]],
  },
  {
    name: 'Bouvier',
    star: 'Arcturus',
    stars: [
      [14.26, 19.18, -0.05], [14.75, 27.07, 2.4], [15.03, 40.39, 3.5], [14.53, 38.31, 3.0],
      [14.27, 30.37, 3.6], [13.91, 18.40, 2.7],
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [0, 5]],
  },
  {
    name: 'Vierge',
    star: 'Spica',
    stars: [
      [13.42, -11.16, 1.0], [12.69, -1.45, 2.7], [13.04, 10.96, 2.8], [13.58, -0.60, 3.4], [12.33, -0.67, 3.9],
    ],
    lines: [[0, 1], [1, 2], [0, 3], [1, 4]],
  },
  {
    name: 'Scorpion',
    star: 'Antarès',
    stars: [
      [16.49, -26.43, 1.0], [16.01, -22.62, 2.3], [16.09, -19.81, 2.6], [16.60, -28.22, 2.8],
      [16.84, -34.29, 2.3], [17.56, -37.10, 1.6],
    ],
    lines: [[2, 1], [1, 0], [0, 3], [3, 4], [4, 5]],
  },
];

/** Julian Date from a JS Date. */
export function julianDate(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

/** Local Sidereal Time in hours [0, 24). */
export function localSiderealTime(date, lonDeg = 2.35) {
  const jd = julianDate(date);
  const d = jd - 2451545.0;
  const gmst = 18.697374558 + 24.06570982441908 * d;
  const lst = gmst + lonDeg / 15;
  return ((lst % 24) + 24) % 24;
}

/** Equatorial (RA hours, Dec deg) → Horizontal (altitude deg, azimuth deg clockwise from North). */
export function equatorialToHorizontal(raHours, decDeg, lstHours, latDeg) {
  const ha = ((lstHours - raHours) * 15) * RAD;
  const dec = decDeg * RAD;
  const lat = latDeg * RAD;
  const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const cosAlt = Math.cos(alt);
  const cosAz = cosAlt > 1e-6 ? (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (cosAlt * Math.cos(lat)) : 0;
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz))) / RAD;
  if (Math.sin(ha) > 0) az = 360 - az;
  return { altDeg: alt / RAD, azDeg: az };
}

/**
 * Azimuthal equidistant sky projection (looking up: N top, E left, S bottom, W right).
 * Returns normalized coordinates (x, y) inside the unit disc when altDeg >= 0.
 */
export function projectSky(altDeg, azDeg) {
  const r = (90 - altDeg) / 90;
  const az = azDeg * RAD;
  return { x: -r * Math.sin(az), y: -r * Math.cos(az) };
}

/**
 * Compute all visible stars, constellation segments, and prominent constellations for a date and location.
 */
export function visibleSky(date = new Date(), { lat = 48.85, lon = 2.35 } = {}) {
  const lst = localSiderealTime(date, lon);
  const stars = [];
  const segments = [];
  const ranked = [];

  for (const c of CONSTELLATIONS) {
    const pts = c.stars.map(([ra, dec, mag]) => {
      const { altDeg, azDeg } = equatorialToHorizontal(ra, dec, lst, lat);
      const { x, y } = projectSky(altDeg, azDeg);
      return { altDeg, azDeg, x, y, mag, visible: altDeg >= 4 };
    });

    const visibleCount = pts.filter((p) => p.visible).length;
    for (const p of pts) if (p.visible) stars.push(p);
    for (const [a, b] of c.lines) {
      if (pts[a].visible && pts[b].visible) {
        segments.push([pts[a], pts[b]]);
      }
    }

    if (visibleCount >= Math.ceil(pts.length * 0.6)) {
      const avgAlt = pts.reduce((s, p) => s + p.altDeg, 0) / pts.length;
      if (avgAlt >= 18) ranked.push({ name: c.name, star: c.star, avgAlt });
    }
  }

  ranked.sort((a, b) => b.avgAlt - a.avgAlt);
  return { lst, stars, segments, prominent: ranked.slice(0, 6) };
}
