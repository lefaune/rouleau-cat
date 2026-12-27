/**
 * Compte à rebours: "J − N" countdown for one or more predetermined events and custom dates,
 * sorted soonest first, with a grid of boxes to cross off each day for the next event. 100% offline.
 */
import { draw, row, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { PRESETS, resolveAllCountdowns } from '../services/countdown.js';
import { header } from './brick.js';

const longDate = (d) => {
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const shortDate = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

const formatJ = (daysLeft) =>
  daysLeft === 0 ? 'AUJOURD’HUI' : daysLeft > 0 ? `J − ${daysLeft}` : `J + ${Math.abs(daysLeft)}`;

/** Grid of crisp 1-bit squares to cross off each day (10 per row, centered). */
function dayBoxes(count) {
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
  description: 'J − N avant un ou plusieurs évènements (prédéterminés ou personnalisés), triés du plus proche au plus lointain.',

  defaults: {
    presets: ['noel'],
    custom: '',
    boxes: true,
  },

  controls: () => [
    {
      type: 'checkboxes',
      key: 'presets',
      label: 'Évènements prédéterminés',
      options: PRESETS.map((p) => ({ value: p.id, label: p.label })),
    },
    {
      type: 'textarea',
      key: 'custom',
      label: 'Évènements personnalisés (un par ligne)',
      hint: 'Format : Nom | JJ/MM/AAAA ou Nom | AAAA-MM-JJ. Ex. Vacances | 15/07/2027',
      placeholder: 'Vacances | 15/07/2027\nAnniversaire | 14/05/2027',
      rows: 4,
    },
    { type: 'switch', key: 'boxes', label: 'Cases à barrer pour le prochain (≤ 60 jours)' },
  ],

  blocks(v) {
    const events = resolveAllCountdowns(v);
    if (!events.length) {
      return [
        ...header('Compte à rebours'),
        text('Coche au moins un évènement ou ajoute une ligne « Nom | JJ/MM/AAAA ».', TYPE.caption),
      ];
    }

    const [first, ...rest] = events;
    const headline = first.daysLeft === 0 ? 'AUJOURD’HUI !' : formatJ(first.daysLeft);
    const subtitle =
      first.daysLeft === 0
        ? first.label
        : first.daysLeft === 1
          ? `Demain · ${first.label}`
          : first.daysLeft > 0
            ? `${first.daysLeft} jours avant ${first.label}`
            : `Passé depuis ${Math.abs(first.daysLeft)} j · ${first.label}`;

    const blocks = [
      ...header('Compte à rebours'),
      text(headline, { ...TYPE.title, size: rest.length ? 42 : 48, align: 'center' }),
      space(2),
      text(subtitle, { ...TYPE.strong, align: 'center' }),
      text(longDate(first.targetDate), { ...TYPE.caption, align: 'center' }),
    ];

    if (v.boxes !== false && first.daysLeft > 0 && first.daysLeft <= 60) {
      blocks.push(space(4), rule({ style: 'dotted', thickness: 2, margin: 4 }), dayBoxes(first.daysLeft));
    }

    if (rest.length) {
      blocks.push(space(4), rule({ style: 'dotted', thickness: 2, margin: 4 }));
      for (const ev of rest) {
        blocks.push(row(ev.label, formatJ(ev.daysLeft), TYPE.strong), text(shortDate(ev.targetDate), TYPE.caption));
      }
    }
    return blocks;
  },
};
