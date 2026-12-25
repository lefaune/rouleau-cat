/**
 * La créature du jour: an obscure figure of myth and folklore, her legend in three sentences and a small
 * picture when Wikipédia has one. Same engine as the painting of the day.
 */
import { image, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { firstThatLoads, loadImage, pickDaily, sentences, summary } from '../services/wiki.js';
import { clean, header } from './brick.js';
import { fontsReady } from './morning-draw.js';

/** page = French Wikipédia article; origin is printed under the name. */
export const CREATURES = [
  { page: 'Mujina', name: 'Mujina', origin: 'Japon' },
  { page: 'Vertumne', name: 'Vertumne', origin: 'Rome antique' },
  { page: 'Kappa', name: 'Kappa', origin: 'Japon' },
  { page: 'Tengu', name: 'Tengu', origin: 'Japon' },
  { page: 'Noppera-bō', name: 'Noppera-bō', origin: 'Japon' },
  { page: 'Baku (mythologie)', name: 'Baku', origin: 'Chine et Japon' },
  { page: 'Mélusine', name: 'Mélusine', origin: 'France' },
  { page: 'Kelpie', name: 'Kelpie', origin: 'Écosse' },
  { page: 'Nuckelavee', name: 'Nuckelavee', origin: 'Orcades' },
  { page: 'Catoblépas', name: 'Catoblépas', origin: 'Éthiopie antique' },
  { page: 'Manticore', name: 'Manticore', origin: 'Perse' },
  { page: 'Sciapode', name: 'Sciapode', origin: 'Bestiaires antiques' },
  { page: 'Amphisbène', name: 'Amphisbène', origin: 'Grèce antique' },
  { page: 'Lamie (mythologie)', name: 'Lamie', origin: 'Grèce antique' },
  { page: 'Empuse', name: 'Empuse', origin: 'Grèce antique' },
  { page: 'Basilic (mythologie)', name: 'Basilic', origin: 'Europe médiévale' },
  { page: 'Hippocampe (mythologie)', name: 'Hippocampe', origin: 'Grèce antique' },
  { page: 'Cynocéphale', name: 'Cynocéphale', origin: 'Antiquité' },
  { page: 'Pomone', name: 'Pomone', origin: 'Rome antique' },
  { page: 'Silvain', name: 'Silvain', origin: 'Rome antique' },
  { page: 'Léviathan', name: 'Léviathan', origin: 'Bible hébraïque' },
  { page: 'Tanuki', name: 'Tanuki', origin: 'Japon' },
];

export default {
  id: 'creature',
  label: 'La créature du jour',
  icon: 'dragon',
  description: 'Une figure de mythologie ou de folklore peu connue, sa légende en trois phrases et une petite gravure quand il y en a une.',

  defaults: { shift: 0, sentences: 3, picture: true },

  controls: () => [
    { type: 'slider', key: 'sentences', label: 'Phrases de légende', min: 2, max: 5, step: 1 },
    { type: 'switch', key: 'picture', label: 'Imprimer l’image quand elle existe' },
    {
      type: 'button',
      label: 'Une autre créature',
      refresh: false,
      onClick: (values) => (values.shift = (Number(values.shift) || 0) + 1),
    },
  ],

  async blocks(v) {
    await fontsReady();
    const loaded = await firstThatLoads(CREATURES, pickDaily(CREATURES, new Date(), v.shift), async (c) => {
      const info = await summary(c.page);
      const img = v.picture && info.image ? await loadImage(info.image) : null;
      return { info, img };
    });
    if (!loaded) {
      return [...header('La créature du jour'), text('Aucune légende n’a pu être chargée : vérifie la connexion.', TYPE.caption)];
    }
    const { entry, data } = loaded;
    return [
      ...header('La créature du jour'),
      ...(data.img ? [image(data.img, { dither: 'atkinson', contrast: 20 }), space(8)] : []),
      text(clean(entry.name), { ...TYPE.title, size: 34, align: 'center' }),
      space(2),
      text(entry.origin, { ...TYPE.caption, align: 'center' }),
      rule({ style: 'dotted', thickness: 2, margin: 6 }),
      text(clean(sentences(data.info.extract, Number(v.sentences) || 3, 460)), TYPE.body),
    ];
  },
};
