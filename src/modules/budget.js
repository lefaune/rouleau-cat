/**
 * Budget brick: this month's charges and the ones ending soon, from tables copied out of a spreadsheet.
 * Nothing is fetched: the pasted text stays in this browser (localStorage), so the sheet never has to be shared.
 */
import { row, rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';
import { clean, header } from './brick.js';
import { budgetPoint, euros, monthLabel, parseCharges } from './budget-parse.js';
import { fontsReady } from './morning-draw.js';

/** Invented figures, shown while nothing is pasted. */
const DEMO_FIXED = [
  'Poste\tMontant mensuel (€)\tDébut\tFin\tStatut',
  'Loyer\t650,00 €\t\t\tEn cours',
  'Électricité\t80,00 €\t\t\tEn cours',
  'Internet\t29,99 €\t\t\tEn cours',
  'Abonnement musique\t10,99 €\t\t{soon1}\tEn cours',
].join('\n');
const DEMO_LOANS = ['Travaux\tMensualité J→G (€)\tFin\tStatut', 'Cuisine\t45,00 €\t{soon2}\tEn cours', 'Canapé\t30,00 €\t{late}\tEn cours'].join('\n');

const demo = (ref) => {
  const label = (i) => `${['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][i % 12]} ${Math.floor(i / 12)}`;
  const fill = (t) => t.replace('{soon1}', label(ref + 1)).replace('{soon2}', label(ref + 2)).replace('{late}', label(ref + 14));
  return { fixed: fill(DEMO_FIXED), loans: fill(DEMO_LOANS) };
};

export default {
  id: 'budget',
  label: 'Point budget',
  icon: 'wallet',
  group: 'bricks',
  description: 'Les charges du mois et celles qui se terminent bientôt, d’après un tableau copié depuis votre classeur.',

  defaults: { fixed: '', loans: '', horizon: 3 },

  controls: (v) => [
    {
      type: 'textarea',
      key: 'fixed',
      label: 'Charges fixes',
      hint: 'Dans le classeur, sélectionnez l’onglet des charges (titres compris), copiez, collez ici. Colonnes lues : Poste, Montant mensuel, Début, Fin, Statut. Conservé seulement dans ce navigateur.',
      rows: 4,
    },
    {
      type: 'textarea',
      key: 'loans',
      label: 'Travaux et prêts (facultatif)',
      hint: 'Même principe. Colonnes lues : titre, Mensualité, Fin, Statut.',
      rows: 4,
    },
    { type: 'number', key: 'horizon', label: 'Fin proche : nombre de mois', min: 1, max: 12 },
    ...(v.fixed.trim() || v.loans.trim() ? [] : [{ type: 'callout', variant: 'neutral', text: 'Sans tableau, l’aperçu utilise des chiffres de démonstration.' }]),
  ],

  async blocks(v) {
    await fontsReady();
    const now = new Date();
    const ref = now.getFullYear() * 12 + now.getMonth();
    const hasInput = v.fixed.trim() || v.loans.trim();
    const src = hasInput ? v : demo(ref);
    const charges = [...parseCharges(src.fixed, 'fixed'), ...parseCharges(src.loans, 'loan')];
    const blocks = [...header('Point budget'), text(monthLabel(ref), { ...TYPE.strong, transform: 'uppercase' }), space(6)];

    if (!charges.length) return [...blocks, text('Aucune charge reconnue. Collez le tableau avec sa ligne de titres.', TYPE.caption)];

    const { due, ending, total, freed } = budgetPoint(charges, ref, Math.max(1, Number(v.horizon) || 3));
    const money = (c) => euros(c.amount);

    for (const c of due) blocks.push(row(clean(c.name), money(c), { ...TYPE.body, leader: '.' }));
    blocks.push(space(2), rule({ thickness: 3, margin: 4 }), row('Total du mois', euros(total), TYPE.strong));

    if (ending.length) {
      blocks.push(space(10), text('Bientôt terminées', { ...TYPE.strong, transform: 'uppercase' }), space(2));
      for (const c of ending) blocks.push(row(clean(c.name), money(c), { ...TYPE.body, leader: '.' }), text(`jusqu'en ${monthLabel(c.end)}`, TYPE.caption));
      blocks.push(space(2), text(`Libère ${euros(freed)} par mois.`, TYPE.caption));
    }
    return blocks;
  },
};
