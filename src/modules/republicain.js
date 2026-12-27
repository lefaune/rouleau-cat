/**
 * Calendrier républicain: today's date in the French Republican calendar with Fabre d'Églantine's
 * plant, mineral, animal or tool of the day. 100% offline.
 */
import { rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { toRepublican } from '../services/republicain.js';
import { header } from './brick.js';

/** "2026-11-02" or "2/11/2026" → Date; anything else (or empty) → today. */
function parseDate(raw) {
  const s = String(raw ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  return new Date();
}

const DECADE_ORD = ['', '1re décade', '2e décade', '3e décade'];

export default {
  id: 'republicain',
  label: 'Calendrier républicain',
  icon: 'leaf',
  group: 'bricks',
  description: 'La date du jour dans le calendrier républicain : mois, décade et plante, animal, minéral ou outil du jour.',

  defaults: { date: '' },

  controls: () => [
    {
      type: 'text',
      key: 'date',
      label: 'Date (optionnel)',
      hint: 'Vide : aujourd’hui. Ex. 1990-05-14 ou 14/05/1990.',
      placeholder: 'aujourd’hui',
    },
  ],

  blocks(v) {
    const d = parseDate(v.date);
    const r = toRepublican(d);
    const headline = r.complementary ? r.symbol : `${r.day === 1 ? '1er' : r.day} ${r.month}`;
    const meta = r.complementary ? `An ${r.roman} · ${r.gloss}` : `An ${r.roman} · ${r.weekday}`;
    const sub = r.complementary ? r.weekday : `${DECADE_ORD[r.decade]} · ${r.gloss}`;
    return [
      ...header('Calendrier républicain'),
      text(headline, { ...TYPE.title, size: 32, align: 'center' }),
      space(2),
      text(meta, { ...TYPE.strong, align: 'center' }),
      text(sub, { ...TYPE.caption, align: 'center' }),
      rule({ style: 'dotted', thickness: 2, margin: 6 }),
      text(`${r.kind} du jour`, { ...TYPE.caption, align: 'center' }),
      text(r.symbol, { ...TYPE.title, size: 28, align: 'center' }),
    ];
  },
};
