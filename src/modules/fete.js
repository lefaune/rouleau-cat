/**
 * Fête du jour: today's (and optionally tomorrow's) French name day. 100% offline.
 */
import { row, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { feteOf } from '../services/fete.js';
import { header } from './brick.js';

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export default {
  id: 'fete',
  label: 'Fête du jour',
  icon: 'cake-candles',
  group: 'bricks',
  description: 'Le prénom fêté aujourd’hui et demain selon le calendrier civil français.',

  defaults: { tomorrow: true },

  controls: () => [{ type: 'switch', key: 'tomorrow', label: 'Afficher aussi demain' }],

  blocks(v) {
    const today = new Date();
    const name = feteOf(today);
    const blocks = [
      ...header('Fête du jour'),
      text(name, { ...TYPE.title, size: 32, align: 'center' }),
      space(2),
      text('Bonne fête !', { ...TYPE.caption, align: 'center' }),
    ];
    if (v.tomorrow !== false) {
      const next = feteOf(addDays(today, 1));
      blocks.push(space(4), rule({ style: 'dotted', thickness: 2, margin: 4 }), row('Demain', next, TYPE.caption));
    }
    return blocks;
  },
};
