/**
 * Air quality, UV index and pollen counts from Open-Meteo Air Quality API
 * (https://open-meteo.com/en/docs/air-quality-api — free, no API key, CORS enabled).
 */
import { WeatherError } from './weather.js';

export const POLLENS = [
  ['grass_pollen', 'Graminées'],
  ['birch_pollen', 'Bouleau'],
  ['alder_pollen', 'Aulne'],
  ['mugwort_pollen', 'Armoise'],
  ['ragweed_pollen', 'Ambroisie'],
  ['olive_pollen', 'Olivier'],
];

/** European AQI (0..100+) → { level: 1..6, label }. */
export function aqiLevel(aqi) {
  const v = Number(aqi) || 0;
  if (v <= 20) return { level: 1, label: 'Bon' };
  if (v <= 40) return { level: 2, label: 'Correct' };
  if (v <= 60) return { level: 3, label: 'Moyen' };
  if (v <= 80) return { level: 4, label: 'Médiocre' };
  if (v <= 100) return { level: 5, label: 'Mauvais' };
  return { level: 6, label: 'Très mauvais' };
}

/** WHO UV index → { level: 1..5, label }. */
export function uvLevel(uv) {
  const v = Number(uv) || 0;
  if (v < 3) return { level: 1, label: 'Faible' };
  if (v < 6) return { level: 2, label: 'Modéré' };
  if (v < 8) return { level: 3, label: 'Élevé' };
  if (v < 11) return { level: 4, label: 'Très élevé' };
  return { level: 5, label: 'Extrême' };
}

/** Pollen concentration (grains/m³) → { level: 0..4, label }. */
export function pollenLevel(grains) {
  const v = Number(grains) || 0;
  if (v < 5) return { level: 0, label: 'Nul' };
  if (v < 20) return { level: 1, label: 'Faible' };
  if (v < 50) return { level: 2, label: 'Modéré' };
  if (v < 100) return { level: 3, label: 'Élevé' };
  return { level: 4, label: 'Très élevé' };
}

const maxOf = (arr) => {
  if (!Array.isArray(arr)) return 0;
  let m = 0;
  for (const x of arr) if (typeof x === 'number' && Number.isFinite(x) && x > m) m = x;
  return m;
};

const cache = new Map();

/**
 * Fetch today's air quality, UV max, and pollen peaks for { lat, lon }.
 */
export async function airQuality({ lat, lon }, { fetcher = fetch } = {}) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const cached = cache.get(key);
  if (fetcher === fetch && cached && Date.now() - cached.at < 15 * 60e3) return cached.promise;

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?${new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'european_aqi,pm2_5,pm10,uv_index',
    hourly: 'uv_index,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen',
    timezone: 'auto',
    forecast_days: 1,
  })}`;

  const promise = (async () => {
    let res;
    try {
      res = await fetcher(url);
    } catch {
      throw new WeatherError('Open-Meteo Air Quality injoignable.');
    }
    if (!res.ok) throw new WeatherError(`Open-Meteo Air Quality a répondu ${res.status}.`);
    const json = await res.json();
    const c = json.current ?? {};
    const h = json.hourly ?? {};

    const pollens = POLLENS.map(([field, name]) => {
      const peak = Math.round(maxOf(h[field]));
      const { level, label: severity } = pollenLevel(peak);
      return { id: field, name, peak, level, severity };
    }).sort((a, b) => b.peak - a.peak);

    return {
      aqi: Math.round(Number(c.european_aqi) || 0),
      pm25: Math.round(Number(c.pm2_5) || 0),
      pm10: Math.round(Number(c.pm10) || 0),
      uvNow: Math.round((Number(c.uv_index) || 0) * 10) / 10,
      uvMax: Math.round(maxOf(h.uv_index) * 10) / 10,
      pollens,
    };
  })().catch((err) => {
    if (fetcher === fetch) cache.delete(key);
    throw err;
  });

  if (fetcher === fetch) cache.set(key, { at: Date.now(), promise });
  return promise;
}
