/**
 * Compte à rebours: "J − N" countdown for predetermined events (solstices, Christmas, New Year,
 * next weekend, etc.) or a custom date, with a grid of boxes to cross off each day. 100% offline.
 */
import { draw, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { PRESETS, resolveCountdown } from '../services/countdown.js';
import { header } from './brick.js';

const longDate = (d) => {
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Grid of crisp 1-bit squares to cross off each day (10 per row, centered). */
function dayBoxes(count) {
  const cols = Math.min(10, count);
  const rows = Math.ceil(count / 10);
  const size = 26;
  const gap = 8;
  const H = rows * size + (rows - 1) * gap + 12;
  return draw(H, (ctx, W) => {
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2.5;
    for (let r = 0; r < rows; r++) {
      const inRow = Math.min(10, count - r * 10);
      const rowW = inRow * size + (inRow - 1) * gap;
      const x0 = Math.round((W - rowW) / 2);
      const y = 6 + r * (size + gap);
      for (let c = 0; c < inRow; c++) {
        ctx.strokeRect(x0 + c * (size + gap) + 1.25, y + 1.25, size - 2.5, size - 2.5);
      }
    }
  });
}

export default {
  id: 'rebours',
  label: 'Compte à rebours',
  icon: 'hourglass-half',
  group: 'bricks',
  description: 'J − N avant un évènement prédéterminé (Noël, solstices, Nouvel An, week-end…) ou une date choisie, avec cases à barrer.',

  defaults: {
    preset: 'noel',
    title: '',
    date: '',
    boxes: true,
  },

  controls(v) {
    const schema = [
      {
        type: 'select',
        key: 'preset',
        label: 'Évènement',
        refresh: true,
        options: PRESETS.map((p) => ({ value: p.id, label: p.label })),
      },
    ];
    if (v.preset === 'custom') {
      schema.push(
        { type: 'text', key: 'title', label: 'Nom de l’évènement', placeholder: 'ex. Vacances, Concert, Anniversaire…' },
        { type: 'text', key: 'date', label: 'Date cible', hint: 'Format AAAA-MM-JJ ou JJ/MM/AAAA.', placeholder: '2027-07-01' },
      );
    }
    schema.push({ type: 'switch', key: 'boxes', label: 'Cases à barrer (jusqu’à 60 jours)' });
    return schema;
  },

  blocks(v) {
    const res = resolveCountdown(v.preset, { customTitle: v.title, customDate: v.date });
    if (!res) {
      return [
        ...header('Compte à rebours'),
        text('Saisis une date valide (ex. 2027-07-01 ou 01/07/2027).', TYPE.caption),
      ];
    }

    const headline =
      res.daysLeft === 0
        ? 'AUJOURD’HUI !'
        : res.daysLeft > 0
          ? `J − ${res.daysLeft}`
          : `J + ${Math.abs(res.daysLeft)}`;
    const subtitle =
      res.daysLeft === 0
        ? res.label
        : res.daysLeft === 1
          ? `Demain · ${res.label}`
          : res.daysLeft > 0
            ? `${res.daysLeft} jours avant ${res.label}`
            : `Passé depuis ${Math.abs(res.daysLeft)} j · ${res.label}`;

    const blocks = [
      ...header('Compte à rebours'),
      text(headline, { ...TYPE.title, size: 48, align: 'center' }),
      space(2),
      text(subtitle, { ...TYPE.strong, align: 'center' }),
      text(longDate(res.targetDate), { ...TYPE.caption, align: 'center' }),
    ];

    if (v.boxes !== false && res.daysLeft > 0 && res.daysLeft <= 60) {
      blocks.push(space(4), rule({ style: 'dotted', thickness: 2, margin: 4 }), dayBoxes(res.daysLeft));
    }
    return blocks;
  },
};
