/**
 * Carte du ciel: a 1-bit circular sky chart of tonight's constellations for the Northern hemisphere,
 * with cardinal directions and the most prominent constellations listed below.
 * Resolves latitude and longitude from the typed city (or browser geolocation, falling back to Paris).
 */
import { draw, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { visibleSky } from '../services/sky.js';
import { WeatherError, browserPosition, geocode } from '../services/weather.js';
import { store } from '../store.js';
import { header, legacyMorning } from './brick.js';
import { fontsReady } from './morning-draw.js';

const ARCHIVO = 'Archivo Black';
const DEFAULT_PLACE = { lat: 48.85, lon: 2.35, name: 'Paris' };
const savedCity = () => store.get('module:weather', {}).city || legacyMorning('city', '');

function skyDisc(sky, dark) {
  const H = 356;
  const R = 144;
  return draw(
    H,
    (ctx, W) => {
      const cx = W / 2;
      const cy = H / 2;
      const bg = dark ? '#000' : '#fff';
      const fg = dark ? '#fff' : '#000';

      // Sky disc
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      // Double horizon ring
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 5, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle zenith cross
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
      ctx.stroke();

      // Constellation lines
      ctx.strokeStyle = fg;
      ctx.lineWidth = 1.5;
      for (const [a, b] of sky.segments) {
        ctx.beginPath();
        ctx.moveTo(cx + a.x * (R - 6), cy + a.y * (R - 6));
        ctx.lineTo(cx + b.x * (R - 6), cy + b.y * (R - 6));
        ctx.stroke();
      }

      // Stars sized by visual magnitude
      ctx.fillStyle = fg;
      for (const s of sky.stars) {
        const px = cx + s.x * (R - 6);
        const py = cy + s.y * (R - 6);
        const r = s.mag <= 0.5 ? 4.2 : s.mag <= 1.6 ? 3.3 : s.mag <= 2.6 ? 2.5 : 1.9;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cardinal points (looking up: N top, E left, S bottom, O right)
      ctx.fillStyle = '#000';
      ctx.font = `20px "${ARCHIVO}"`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', cx, cy - R - 19);
      ctx.fillText('S', cx, cy + R + 19);
      ctx.fillText('E', cx - R - 20, cy);
      ctx.fillText('O', cx + R + 20, cy);
    },
    { fonts: [`20px "${ARCHIVO}"`] },
  );
}

export default {
  id: 'ciel',
  label: 'Carte du ciel',
  icon: 'star',
  group: 'bricks',
  description: 'Le ciel du soir en 1 bit : constellations visibles au-dessus de l’horizon, points cardinaux et étoiles principales.',

  defaults: {
    city: savedCity(),
    hour: 22,
    dark: true,
  },

  controls: () => [
    {
      type: 'text',
      key: 'city',
      label: 'Ville',
      hint: 'Vide : position du navigateur (ou Paris par défaut).',
      placeholder: 'ex. Luxembourg',
    },
    { type: 'slider', key: 'hour', label: 'Heure d’observation', min: 18, max: 24, step: 1 },
    { type: 'switch', key: 'dark', label: 'Ciel noir (étoiles blanches)' },
  ],

  async blocks(v) {
    await fontsReady();
    const hour = Math.max(18, Math.min(24, Number(v.hour) || 22));
    const city = String(v.city ?? '').trim();
    let place = DEFAULT_PLACE;
    if (city) {
      try {
        place = await geocode(city);
      } catch (err) {
        return [...header('Carte du ciel'), text(err instanceof WeatherError ? err.message : String(err), TYPE.caption)];
      }
    } else {
      place = await browserPosition().catch(() => DEFAULT_PLACE);
    }

    const now = new Date();
    const obs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour === 24 ? 0 : hour, 0, 0);
    if (hour === 24) obs.setDate(obs.getDate() + 1);
    const sky = visibleSky(obs, { lat: place.lat, lon: place.lon });
    const hLabel = hour === 24 ? '0h' : `${hour}h`;
    const where = place.name || `${place.lat.toFixed(1).replace('.', ',')}° N`;
    const list = sky.prominent.map((c) => `${c.name} (${c.star})`).join(' · ');

    return [
      ...header('Carte du ciel'),
      skyDisc(sky, v.dark !== false),
      space(4),
      text(`Ce soir à ${hLabel} · ${where}`, { ...TYPE.caption, align: 'center' }),
      space(4),
      text(list ? `Hautes ce soir : ${list}` : 'Ciel dégagé prêt à observer.', TYPE.caption),
    ];
  },
};
