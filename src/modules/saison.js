/**
 * Fruits et légumes de saison: seasonal fruits, vegetables and herbs for the current (or chosen) month,
 * either as a compact list or as a market checklist with drawn checkboxes. 100% offline.
 */
import { rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { MONTH_NAMES, produceForMonth } from '../services/saison.js';
import { header } from './brick.js';
import { fontsReady, item } from './morning-draw.js';

const MONTH_OPTIONS = [
  { value: 'auto', label: 'Mois en cours' },
  ...MONTH_NAMES.map((name, i) => ({ value: String(i), label: name })),
];

export default {
  id: 'saison',
  label: 'Fruits & légumes de saison',
  icon: 'apple-whole',
  group: 'bricks',
  description: 'Les fruits, légumes et aromates du mois en cours (ou d’un mois choisi), en mémo compact ou en liste à cocher.',

  defaults: {
    month: 'auto',
    checklist: false,
    herbs: true,
  },

  controls: () => [
    { type: 'select', key: 'month', label: 'Mois', options: MONTH_OPTIONS },
    { type: 'switch', key: 'checklist', label: 'Format cases à cocher (marché)' },
    { type: 'switch', key: 'herbs', label: 'Inclure les aromates' },
  ],

  async blocks(v) {
    await fontsReady();
    const idx = v.month === 'auto' || v.month === '' ? new Date().getMonth() : Number(v.month);
    const data = produceForMonth(Number.isFinite(idx) ? idx : new Date().getMonth());
    const blocks = [...header(`De saison · ${data.month}`)];

    const addGroup = (title, list) => {
      blocks.push(text(title.toUpperCase(), TYPE.strong), space(2));
      if (v.checklist) {
        for (const name of list) blocks.push(item(name, { box: true }));
      } else {
        blocks.push(text(list.join(' · '), TYPE.body));
      }
    };

    addGroup('Fruits', data.fruits);
    blocks.push(space(4), rule({ style: 'dotted', thickness: 2, margin: 4 }));
    addGroup('Légumes', data.legumes);
    if (v.herbs !== false) {
      blocks.push(space(4), rule({ style: 'dotted', thickness: 2, margin: 4 }));
      addGroup('Aromates', data.herbes);
    }
    return blocks;
  },
};
