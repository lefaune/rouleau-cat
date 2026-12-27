/**
 * Éphéméride: day of the year, ISO week, daylight length & daily change, season and next solstice/equinox.
 * Resolves latitude from the typed city (or browser geolocation, falling back to Paris offline).
 */
import { draw, row, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { ephemeride } from '../services/ephemeride.js';
import { moonPhase } from '../services/moon.js';
import { WeatherError, browserPosition, geocode } from '../services/weather.js';
import { store } from '../store.js';
import { header, legacyMorning } from './brick.js';
import { fontsReady, moonLine } from './morning-draw.js';

const DEFAULT_PLACE = { lat: 48.85, lon: 2.35, name: 'Paris' };
const savedCity = () => store.get('module:weather', {}).city || legacyMorning('city', '');

const longDate = (d) => {
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function yearBar(pct) {
  return draw(20, (ctx, W) => {
    const h = 12;
    const y = 4;
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, y, W - 2, h);
    const fillW = Math.round(((W - 6) * Math.max(0, Math.min(100, pct))) / 100);
    if (fillW > 0) ctx.fillRect(3, y + 2, fillW, h - 4);
  });
}

export default {
  id: 'ephemeride',
  label: 'Éphéméride',
  icon: 'sun',
  group: 'bricks',
  description: 'Jour de l’année, semaine, durée du jour, évolution par rapport à hier, saison et prochain solstice ou équinoxe.',

  defaults: {
    city: savedCity(),
    moon: false,
  },

  controls: () => [
    {
      type: 'text',
      key: 'city',
      label: 'Ville',
      hint: 'Sert à calculer la durée du jour. Vide : position du navigateur (ou Paris par défaut).',
      placeholder: 'ex. Luxembourg',
    },
    {
      type: 'switch',
      key: 'moon',
      label: 'Afficher la phase de la lune',
      hint: 'Désactivé par défaut pour éviter un doublon si la météo l’affiche déjà.',
    },
  ],

  async blocks(v) {
    await fontsReady();
    const today = new Date();
    const city = String(v.city ?? '').trim();
    let place = DEFAULT_PLACE;
    if (city) {
      try {
        place = await geocode(city);
      } catch (err) {
        return [...header('Éphéméride'), text(err instanceof WeatherError ? err.message : String(err), TYPE.caption)];
      }
    } else {
      place = await browserPosition().catch(() => DEFAULT_PLACE);
    }

    const e = ephemeride(today, place.lat);
    const delta = e.deltaMin > 0 ? `+${e.deltaMin} min` : e.deltaMin < 0 ? `${e.deltaMin} min` : 'stable';
    const blocks = [
      ...header('Éphéméride'),
      text(longDate(today), { ...TYPE.strong, align: 'center' }),
      space(4),
      row(`Jour ${e.dayOfYear} / ${e.daysInYear}`, `Semaine ${e.week}`, TYPE.caption),
      yearBar(e.yearPct),
      space(4),
      row('Durée du jour', `${e.daylightText} (${delta})`, TYPE.body),
      row(`Saison : ${e.season}`, `${e.yearPct} % de l’an`, TYPE.caption),
      rule({ style: 'dotted', thickness: 2, margin: 4 }),
      row(e.nextEvent, e.daysUntil === 0 ? 'aujourd’hui' : `dans ${e.daysUntil} j`, TYPE.caption),
    ];
    if (v.moon) blocks.push(space(4), moonLine(moonPhase(today)));
    return blocks;
  },
};
