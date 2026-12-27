/**
 * Shopping list / quick checklist with drawn checkboxes, optional "# Section" headers,
 * and extra blank write-in checkboxes at the bottom.
 */
import { rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { clean, header } from './brick.js';
import { fontsReady, item } from './morning-draw.js';

export default {
  id: 'courses',
  label: 'Liste de courses',
  icon: 'basket-shopping',
  group: 'bricks',
  description: 'Une liste à cocher prête pour la poche : un article par ligne, sections optionnelles (# Marché) et lignes vides en bas.',

  defaults: {
    title: 'Courses',
    items: '# Marché\nPommes\nCarottes\nPain au levain\n# Épicerie\nCafé\nHuile d’olive',
    extra: 2,
  },

  controls: () => [
    {
      type: 'text',
      key: 'title',
      label: 'Titre',
      placeholder: 'ex. Courses, Marché, Pharmacie…',
    },
    {
      type: 'textarea',
      key: 'items',
      label: 'Articles (un par ligne)',
      hint: 'Préfixe une ligne par # pour ajouter une sous-section (ex. # Frais).',
      rows: 7,
    },
    {
      type: 'slider',
      key: 'extra',
      label: 'Lignes vides à cocher en bas',
      min: 0,
      max: 10,
      step: 1,
    },
  ],

  async blocks(v) {
    await fontsReady();
    const title = clean(String(v.title ?? '')).trim() || 'Courses';
    const rawLines = String(v.items ?? '')
      .split('\n')
      .map((l) => clean(l).trim())
      .filter(Boolean);
    const extra = Math.max(0, Math.min(10, Number(v.extra) || 0));

    const blocks = [...header(title)];
    let hasItems = false;

    for (const line of rawLines) {
      if (line.startsWith('#')) {
        const heading = line.replace(/^#+\s*/, '').trim();
        if (heading) {
          if (hasItems) blocks.push(space(4));
          blocks.push(text(heading.toUpperCase(), TYPE.strong), rule({ style: 'dotted', thickness: 2, margin: 2 }));
        }
      } else {
        blocks.push(item(line, { box: true }));
        hasItems = true;
      }
    }

    if (extra > 0) {
      if (hasItems) blocks.push(space(4));
      for (let i = 0; i < extra; i++) blocks.push(item('', { box: true, write: true }));
    }

    if (!hasItems && extra === 0) {
      blocks.push(text('Ajoute des articles dans le champ ci-contre.', TYPE.caption));
    }

    return blocks;
  },
};
