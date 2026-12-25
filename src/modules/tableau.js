/**
 * Le tableau du jour: a painting or an engraving, dithered for thermal paper, with its title, its date
 * and two sentences of explanation. Works come from a curated list; images and text come from Wikipédia.
 */
import { image, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { firstThatLoads, loadImage, pickDaily, sentences, summary } from '../services/wiki.js';
import { clean, header } from './brick.js';
import { fontsReady } from './morning-draw.js';

/** page = French Wikipédia article; title/artist/year are printed as written here. */
export const WORKS = [
  { page: 'Le Jardin des délices', title: 'Le Jardin des délices', artist: 'Jérôme Bosch', year: 'vers 1500' },
  { page: 'Le Chariot de foin', title: 'Le Chariot de foin', artist: 'Jérôme Bosch', year: 'vers 1500' },
  { page: 'La Nef des fous', title: 'La Nef des fous', artist: 'Jérôme Bosch', year: 'vers 1500' },
  { page: 'Les Sept Péchés capitaux et les Quatre Fins dernières', title: 'Les Sept Péchés capitaux', artist: 'Jérôme Bosch', year: 'vers 1485' },
  { page: 'Melencolia I', title: 'Melencolia I', artist: 'Albrecht Dürer', year: '1514' },
  { page: 'Le Chevalier, la Mort et le Diable', title: 'Le Chevalier, la Mort et le Diable', artist: 'Albrecht Dürer', year: '1513' },
  { page: 'Autoportrait au col de fourrure', title: 'Autoportrait au col de fourrure', artist: 'Albrecht Dürer', year: '1500' },
  { page: 'Rhinocéros de Dürer', title: 'Le Rhinocéros', artist: 'Albrecht Dürer', year: '1515' },
  { page: 'Les Quatre Cavaliers de l\'Apocalypse', title: 'Les Quatre Cavaliers', artist: 'Albrecht Dürer', year: '1498' },
  { page: 'Le Jugement dernier (Memling)', title: 'Le Jugement dernier', artist: 'Hans Memling', year: 'vers 1470' },
  { page: 'Triptyque de la vanité terrestre et du salut divin', title: 'Vanité terrestre et salut divin', artist: 'Hans Memling', year: 'vers 1485' },
  { page: 'Châsse de sainte Ursule', title: 'La Châsse de sainte Ursule', artist: 'Hans Memling', year: '1489' },
  { page: 'Diptyque de Maarten van Nieuwenhove', title: 'Diptyque de Maarten van Nieuwenhove', artist: 'Hans Memling', year: '1487' },
  { page: 'Le Couronnement de la Vierge (Fra Angelico)', title: 'Le Couronnement de la Vierge', artist: 'Fra Angelico', year: 'vers 1435' },
  { page: 'Noli me tangere (Fra Angelico)', title: 'Noli me tangere', artist: 'Fra Angelico', year: 'vers 1442' },
  { page: 'L\'Annonciation (Fra Angelico, Prado)', title: 'L\'Annonciation', artist: 'Fra Angelico', year: 'vers 1426' },
  { page: 'Les Époux Arnolfini', title: 'Les Époux Arnolfini', artist: 'Jan van Eyck', year: '1434' },
  { page: 'Retable de l\'Agneau mystique', title: 'L\'Agneau mystique', artist: 'Jan van Eyck', year: '1432' },
  { page: 'Maestà de Santa Trinita', title: 'Maestà de Santa Trinita', artist: 'Cimabue', year: 'vers 1280' },
];

export default {
  id: 'tableau',
  label: 'Le tableau du jour',
  icon: 'palette',
  description: 'Une œuvre de Bosch, Dürer, Memling, Fra Angelico et compagnie, tramée pour le papier thermique, avec son titre, sa date et deux lignes d’explication.',

  defaults: { shift: 0, sentences: 2, contrast: 20 },

  controls: () => [
    { type: 'slider', key: 'sentences', label: 'Phrases d’explication', min: 1, max: 3, step: 1 },
    { type: 'slider', key: 'contrast', label: 'Contraste de l’image', hint: 'Les tableaux sombres gagnent à être éclaircis et contrastés.', min: -20, max: 60, step: 5 },
    {
      type: 'button',
      label: 'Une autre œuvre',
      refresh: false,
      onClick: (values) => (values.shift = (Number(values.shift) || 0) + 1),
    },
  ],

  async blocks(v) {
    await fontsReady();
    const found = await firstThatLoads(WORKS, pickDaily(WORKS, new Date(), v.shift), async (work) => {
      const info = await summary(work.page);
      const img = info.image ? await loadImage(info.image) : null;
      return img ? { info, img } : null; // a painting without its picture is no painting
    });
    if (!found) {
      return [...header('Le tableau du jour'), text('Aucune œuvre n’a pu être chargée : vérifie la connexion.', TYPE.caption)];
    }
    const { entry, data } = found;
    return [
      ...header('Le tableau du jour'),
      image(data.img, { dither: 'atkinson', contrast: Number(v.contrast) || 0 }),
      space(8),
      text(clean(entry.title), { ...TYPE.title, size: 28, align: 'center' }),
      space(2),
      text(`${entry.artist} · ${entry.year}`, { ...TYPE.caption, align: 'center' }),
      rule({ style: 'dotted', thickness: 2, margin: 6 }),
      text(clean(sentences(data.info.extract, Number(v.sentences) || 2, 320)), TYPE.body),
    ];
  },
};
