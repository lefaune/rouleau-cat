/**
 * Plants of the doctrine of signatures: an old belief that a plant's look points to what it heals.
 * [common name, Latin name, family, drawing, what it looks like, what it was given for]
 * The text is history, not medical advice.
 */
export const SIGNATURES = [
  ['Hépatique', 'Hepatica nobilis', 'Renonculacées', 'hepatica', 'Ses feuilles à trois lobes ont la forme d’un foie.', 'On la donnait contre les maux du foie.'],
  ['Pulmonaire', 'Pulmonaria officinalis', 'Boraginacées', 'pulmonaria', 'Ses feuilles tachetées ressemblent à un poumon malade.', 'On la donnait contre la toux.'],
  ['Noyer', 'Juglans regia', 'Juglandacées', 'walnut', 'La noix, deux hémisphères plissés sous une coque, ressemble à un cerveau.', 'On la donnait pour la tête.'],
  ['Euphraise', 'Euphrasia officinalis', 'Orobanchacées', 'eyebright', 'Sa fleur blanche porte une tache sombre, comme un œil.', 'On la donnait pour les yeux.'],
];

export const KINDS = SIGNATURES.map((s) => s[3]);
