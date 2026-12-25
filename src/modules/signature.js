/**
 * La plante à signature: an engraving of a plant whose look was once taken as a sign of what it heals
 * (the doctrine of signatures), its names, and the sign in one line. A different plant each day.
 */
import { rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { dayNumber, pickDaily } from '../services/wiki.js';
import { header } from './brick.js';
import { fontsReady } from './morning-draw.js';
import { SIGNATURES } from './signature-data.js';
import { engraving } from './signature-draw.js';

export default {
  id: 'signature',
  label: 'Plante à signature',
  icon: 'seedling',
  description: 'Une gravure de plante dont l’aspect passait pour dire à quoi elle servait : le poumon pour la pulmonaire, le foie pour l’hépatique.',

  defaults: { shift: 0 },

  controls: () => [
    {
      type: 'button',
      label: 'Une autre plante',
      refresh: false,
      onClick: (values) => (values.shift = (Number(values.shift) || 0) + 1),
    },
  ],

  async blocks(v) {
    await fontsReady();
    const today = new Date();
    const i = pickDaily(SIGNATURES, today, v.shift);
    const [name, latin, family, kind, sign, use] = SIGNATURES[i];
    const plate = (dayNumber(today) + (Number(v.shift) || 0)) % 120;
    return [
      ...header('Plante à signature'),
      engraving(kind),
      space(6),
      text(`Pl. ${plate + 1}`, { ...TYPE.caption, align: 'center' }),
      text(name, { ...TYPE.title, size: 32, align: 'center' }),
      text(latin, { ...TYPE.body, italic: true, align: 'center' }),
      text(family, { ...TYPE.caption, align: 'center' }),
      rule({ style: 'dotted', thickness: 2, margin: 6 }),
      text(sign, { ...TYPE.body, align: 'center' }),
      text(use, { ...TYPE.body, align: 'center' }),
    ];
  },
};
