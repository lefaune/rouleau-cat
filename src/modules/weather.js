/** Weather brick: Open-Meteo forecast (today and/or tomorrow) and moon phase. */
import { row, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { moonPhase } from '../services/moon.js';
import { WeatherError, browserPosition, describe, forecast, geocode } from '../services/weather.js';
import { header, legacyMorning } from './brick.js';
import { fontsReady, moonLine, weatherHeadline } from './morning-draw.js';

const DAYS = [
  { value: 'today', label: 'Aujourd’hui' },
  { value: 'tomorrow', label: 'Demain' },
  { value: 'both', label: 'Aujourd’hui et demain' },
];

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function dayBlocks(d, { subtitle = '', showSun = true } = {}) {
  const sky = describe(d.code);
  const blocks = [];
  if (subtitle) blocks.push(text(subtitle, TYPE.strong), space(2));
  blocks.push(
    weatherHeadline({ ...sky, tMax: d.tMax, tMin: d.tMin }),
    space(2),
    row(`Pluie ${d.rain} %`, `Vent ${d.wind} km/h`, TYPE.caption),
    text(d.hours.map((x) => `${x.h}h ${x.t}°`).join(' · '), TYPE.caption),
  );
  if (showSun) blocks.push(row(`Soleil ${d.sunrise}`, d.sunset, TYPE.caption));
  return blocks;
}

export default {
  id: 'weather',
  label: 'Météo',
  icon: 'cloud-sun',
  group: 'bricks',
  description: 'Prévisions d’aujourd’hui et de demain : températures, pluie, vent, heures clés, soleil et phase de la lune.',

  defaults: {
    city: legacyMorning('city', ''),
    day: 'today',
    moon: true,
  },

  controls: () => [
    {
      type: 'text',
      key: 'city',
      label: 'Ville',
      hint: 'Vide : position du navigateur (à autoriser une fois).',
      placeholder: 'ex. Luxembourg',
    },
    { type: 'radio', key: 'day', label: 'Prévisions', options: DAYS },
    { type: 'switch', key: 'moon', label: 'Phase de la lune' },
  ],

  async blocks(v) {
    await fontsReady();
    const today = new Date();
    const mode = v.day === 'tomorrow' || v.day === 'both' ? v.day : 'today';
    const title = mode === 'tomorrow' ? 'Météo · Demain' : 'Météo';
    try {
      const place = v.city.trim() ? await geocode(v.city) : await browserPosition();
      const w = await forecast(place);
      const blocks = [...header(title)];
      if (mode === 'today') {
        blocks.push(...dayBlocks(w.today));
      } else if (mode === 'tomorrow') {
        blocks.push(...dayBlocks(w.tomorrow));
      } else {
        blocks.push(
          ...dayBlocks(w.today, { subtitle: 'Aujourd’hui' }),
          space(4),
          rule({ style: 'dotted', thickness: 2, margin: 4 }),
          ...dayBlocks(w.tomorrow, { subtitle: 'Demain', showSun: false }),
        );
      }
      if (v.moon !== false) {
        blocks.push(space(4), moonLine(moonPhase(mode === 'tomorrow' ? addDays(today, 1) : today)));
      }
      return blocks;
    } catch (err) {
      return [...header(title), text(err instanceof WeatherError ? err.message : String(err), TYPE.caption)];
    }
  },
};
