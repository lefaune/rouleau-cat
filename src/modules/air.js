/**
 * Air, UV & pollens brick: European AQI gauge, daily max UV, PM2.5/PM10 and active pollens.
 * Uses Open-Meteo Air Quality API (free, no key) and shares city/geolocation with weather.
 */
import { draw, row, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { airQuality, aqiLevel, uvLevel } from '../services/air.js';
import { WeatherError, browserPosition, geocode } from '../services/weather.js';
import { store } from '../store.js';
import { header, legacyMorning } from './brick.js';

const savedCity = () => store.get('module:weather', {}).city || legacyMorning('city', '');

/** 6-segment 1-bit gauge for European AQI (level 1..6). */
function aqiGauge(level) {
  return draw(22, (ctx, W) => {
    const n = 6;
    const gap = 6;
    const segW = Math.floor((W - gap * (n - 1)) / n);
    const h = 14;
    const y = 4;
    ctx.strokeStyle = '#000';
    ctx.fillStyle = '#000';
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const x = i * (segW + gap);
      if (i < level) {
        ctx.fillRect(x, y, segW, h);
      } else {
        ctx.strokeRect(x + 1, y + 1, segW - 2, h - 2);
      }
    }
  });
}

export default {
  id: 'air',
  label: 'Air, UV & pollens',
  icon: 'wind',
  group: 'bricks',
  description: 'Qualité de l’air (indice européen, PM2.5, PM10), indice UV max et pollens actifs du jour.',

  defaults: {
    city: savedCity(),
    pollens: true,
  },

  controls: () => [
    {
      type: 'text',
      key: 'city',
      label: 'Ville',
      hint: 'Vide : position du navigateur (à autoriser une fois).',
      placeholder: 'ex. Luxembourg',
    },
    { type: 'switch', key: 'pollens', label: 'Afficher les pollens' },
  ],

  async blocks(v) {
    try {
      const city = String(v.city ?? '').trim();
      const place = city ? await geocode(city) : await browserPosition();
      const data = await airQuality(place);
      const aqi = aqiLevel(data.aqi);
      const uv = uvLevel(data.uvMax);

      const blocks = [
        ...header('Air, UV & pollens'),
        row(`Air : ${aqi.label}`, `EAQI ${data.aqi}`, TYPE.strong),
        aqiGauge(aqi.level),
        space(4),
        row(`UV max : ${data.uvMax}`, uv.label, TYPE.body),
        row('Particules PM2.5', `${data.pm25} µg/m³`, TYPE.caption),
        row('Particules PM10', `${data.pm10} µg/m³`, TYPE.caption),
      ];

      if (v.pollens !== false) {
        const active = data.pollens.filter((p) => p.level > 0);
        blocks.push(rule({ style: 'dotted', thickness: 2, margin: 4 }));
        if (active.length) {
          blocks.push(text('Pollens du jour', TYPE.strong));
          for (const p of active) {
            blocks.push(row(p.name, `${p.severity} (${p.peak})`, TYPE.caption));
          }
        } else {
          blocks.push(text('Pollens : aucun niveau significatif.', TYPE.caption));
        }
      }
      return blocks;
    } catch (err) {
      return [...header('Air, UV & pollens'), text(err instanceof WeatherError ? err.message : String(err), TYPE.caption)];
    }
  },
};
