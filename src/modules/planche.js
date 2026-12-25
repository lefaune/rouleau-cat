/**
 * La planche botanique: a plant in line art (herbarium / Bauhaus), its common and Latin names,
 * and room to write underneath. The drawing is procedural, a type of plant rather than a portrait of the species.
 */
import { lines, rule, space, text } from '../engine/blocks.js';
import { prng } from '../engine/rng.js';
import { TYPE } from '../fonts.js';
import { dayNumber, pickDaily } from '../services/wiki.js';
import { header } from './brick.js';
import { PLANTS } from './planche-data.js';
import { fontsReady } from './morning-draw.js';
import { plateBlock } from './planche-draw.js';

export default {
  id: 'planche',
  label: 'La planche botanique',
  icon: 'seedling',
  description: 'Une plante au trait, façon herbier ou Bauhaus, avec ses noms et la place d’écrire. À coller dans un carnet.',

  defaults: { shift: 0, notes: true },

  controls: () => [
    { type: 'switch', key: 'notes', label: 'Lignes pour écrire sous la planche' },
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
    const i = pickDaily(PLANTS, today, v.shift);
    const [name, latin, family, kind, note] = PLANTS[i];
    const plate = (dayNumber(today) + (Number(v.shift) || 0)) % 999;
    const rand = prng(plate * 7919 + i);
    return [
      ...header('Planche botanique'),
      plateBlock(kind, Math.floor(rand() * 2 ** 31)),
      space(6),
      text(`Pl. ${plate + 1}`, { ...TYPE.caption, align: 'center' }),
      text(name, { ...TYPE.title, size: 32, align: 'center' }),
      text(latin, { ...TYPE.body, italic: true, align: 'center' }),
      text(family, { ...TYPE.caption, align: 'center' }),
      rule({ style: 'dotted', thickness: 2, margin: 6 }),
      text(note, { ...TYPE.body, align: 'center' }),
      ...(v.notes ? [space(6), lines(3, { gap: 38 })] : []),
    ];
  },
};
