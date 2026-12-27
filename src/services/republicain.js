/**
 * French Republican Calendar (Calendrier républicain) converter with Fabre d'Églantine's
 * 360 daily rural names (plants, minerals, animals, tools) + 6 Sans-culottides.
 * Uses the Romme leap-year rule (year I started on 22 September 1792).
 */

export const MONTHS = [
  { name: 'Vendémiaire', gloss: 'Mois des vendanges', season: 'Automne' },
  { name: 'Brumaire', gloss: 'Mois des brumes', season: 'Automne' },
  { name: 'Frimaire', gloss: 'Mois des frimas', season: 'Automne' },
  { name: 'Nivôse', gloss: 'Mois des neiges', season: 'Hiver' },
  { name: 'Pluviôse', gloss: 'Mois des pluies', season: 'Hiver' },
  { name: 'Ventôse', gloss: 'Mois des vents', season: 'Hiver' },
  { name: 'Germinal', gloss: 'Mois de la germination', season: 'Printemps' },
  { name: 'Floréal', gloss: 'Mois des fleurs', season: 'Printemps' },
  { name: 'Prairial', gloss: 'Mois des prairies', season: 'Printemps' },
  { name: 'Messidor', gloss: 'Mois des moissons', season: 'Été' },
  { name: 'Thermidor', gloss: 'Mois des chaleurs', season: 'Été' },
  { name: 'Fructidor', gloss: 'Mois des fruits', season: 'Été' },
];

export const DECADE_DAYS = [
  'Primidi',
  'Duodi',
  'Tridi',
  'Quartidi',
  'Quintidi',
  'Sextidi',
  'Septidi',
  'Octidi',
  'Nonidi',
  'Décadi',
];

export const SANS_CULOTTIDES = [
  'La Vertu',
  'Le Génie',
  'Le Travail',
  'L’Opinion',
  'Les Récompenses',
  'La Révolution',
];

// Official Fabre d'Églantine rural calendar day names (12 months × 30 days).
const DAY_NAMES = [
  // Vendémiaire
  [
    'Raisin', 'Safran', 'Châtaigne', 'Colchique', 'Cheval', 'Balsamine', 'Carotte', 'Amarante', 'Panais', 'Cuve',
    'Pomme de terre', 'Immortelle', 'Potiron', 'Réséda', 'Âne', 'Belle-de-nuit', 'Citrouille', 'Sarrasin', 'Tournesol', 'Pressoir',
    'Chanvre', 'Pêche', 'Navet', 'Amaryllis', 'Bœuf', 'Aubergine', 'Piment', 'Tomate', 'Orge', 'Tonneau',
  ],
  // Brumaire
  [
    'Pomme', 'Céleri', 'Poire', 'Betterave', 'Oie', 'Héliotrope', 'Figue', 'Scorsonère', 'Alisier', 'Charrue',
    'Salsifis', 'Mâcre', 'Topinambour', 'Endive', 'Dindon', 'Chervis', 'Cresson', 'Dentelaire', 'Grenade', 'Herse',
    'Bacchante', 'Azerole', 'Garance', 'Orange', 'Faisan', 'Pistache', 'Macjonc', 'Coing', 'Cormier', 'Rouleau',
  ],
  // Frimaire
  [
    'Raiponce', 'Turneps', 'Chicorée', 'Nèfle', 'Cochon', 'Mâche', 'Chou-fleur', 'Miel', 'Genièvre', 'Pioche',
    'Cire', 'Raifort', 'Cèdre', 'Sapin', 'Chevreuil', 'Ajonc', 'Cyprès', 'Lierre', 'Sabine', 'Hoyau',
    'Érable à sucre', 'Bruyère', 'Roseau', 'Oseille', 'Grillon', 'Pignon', 'Liège', 'Truffe', 'Olive', 'Pelle',
  ],
  // Nivôse
  [
    'Tourbe', 'Houille', 'Bitume', 'Soufre', 'Chien', 'Lave', 'Terre végétale', 'Fumier', 'Salpêtre', 'Fléau',
    'Granit', 'Argile', 'Ardoise', 'Grès', 'Lapin', 'Silex', 'Marne', 'Pierre à chaux', 'Marbre', 'Van',
    'Pierre à plâtre', 'Sel', 'Fer', 'Cuivre', 'Chat', 'Étain', 'Plomb', 'Zinc', 'Mercure', 'Crible',
  ],
  // Pluviôse
  [
    'Lauréole', 'Mousse', 'Fragon', 'Perce-neige', 'Taureau', 'Laurier-tin', 'Amadouvier', 'Mézéréon', 'Peuplier', 'Cognée',
    'Ellébore', 'Brocoli', 'Laurier', 'Avelinier', 'Vache', 'Buis', 'Lichen', 'If', 'Pulmonaire', 'Serpette',
    'Thlaspi', 'Thymélée', 'Chiendent', 'Traînasse', 'Lièvre', 'Guède', 'Noisetier', 'Cyclamen', 'Chélidoine', 'Traîneau',
  ],
  // Ventôse
  [
    'Tussilage', 'Cornouiller', 'Violier', 'Troène', 'Bouc', 'Asaret', 'Alaterne', 'Violette', 'Marceau', 'Bêche',
    'Narcisse', 'Orme', 'Fumeterre', 'Vélar', 'Chèvre', 'Épinard', 'Doronic', 'Mouron', 'Cerfeuil', 'Cordeau',
    'Mandragore', 'Persil', 'Cochléaria', 'Pâquerette', 'Thon', 'Pissenlit', 'Sylvie', 'Capillaire', 'Frêne', 'Plantoir',
  ],
  // Germinal
  [
    'Primevère', 'Platane', 'Asperge', 'Tulipe', 'Poule', 'Bette', 'Bouleau', 'Jonquille', 'Aulne', 'Couvoir',
    'Pervenche', 'Charme', 'Morille', 'Hêtre', 'Abeille', 'Laitue', 'Mélèze', 'Ciguë', 'Radis', 'Ruche',
    'Gainier', 'Romaine', 'Marronnier', 'Roquette', 'Pigeon', 'Lilas', 'Anémone', 'Pensée', 'Myrtille', 'Greffoir',
  ],
  // Floréal
  [
    'Rose', 'Chêne', 'Fougère', 'Aubépine', 'Rossignol', 'Ancolie', 'Muguet', 'Champignon', 'Hyacinthe', 'Râteau',
    'Rhubarbe', 'Sainfoin', 'Bâton-d’or', 'Chamérisier', 'Ver à soie', 'Consoude', 'Pimprenelle', 'Corbeille-d’or', 'Arroche', 'Sarcloir',
    'Statice', 'Fritillaire', 'Bourrache', 'Valériane', 'Carpe', 'Fusain', 'Civette', 'Buglosse', 'Sénevé', 'Houlette',
  ],
  // Prairial
  [
    'Luzerne', 'Hémérocalle', 'Trèfle', 'Angélique', 'Canard', 'Mélisse', 'Fromental', 'Martagon', 'Serpolet', 'Faux',
    'Fraise', 'Bétoine', 'Pois', 'Acacia', 'Caille', 'Œillet', 'Sureau', 'Pavot', 'Tilleul', 'Fourche',
    'Barbeau', 'Camomille', 'Chèvrefeuille', 'Caille-lait', 'Tanche', 'Jasmin', 'Verveine', 'Thym', 'Pivoine', 'Chariot',
  ],
  // Messidor
  [
    'Seigle', 'Avoine', 'Oignon', 'Véronique', 'Mulet', 'Romarin', 'Concombre', 'Échalote', 'Absinthe', 'Faucille',
    'Coriandre', 'Artichaut', 'Girofle', 'Lavande', 'Chamois', 'Tabac', 'Groseille', 'Gesse', 'Cerise', 'Parc',
    'Menthe', 'Cumin', 'Haricot', 'Orcanète', 'Pintade', 'Sauge', 'Ail', 'Vesce', 'Blé', 'Chalémie',
  ],
  // Thermidor
  [
    'Épeautre', 'Bouillon-blanc', 'Melon', 'Ivraie', 'Bélier', 'Prêle', 'Armoise', 'Carthame', 'Mûre', 'Arrosoir',
    'Panic', 'Salicorne', 'Abricot', 'Basilic', 'Brebis', 'Guimauve', 'Lin', 'Amande', 'Gentiane', 'Écluse',
    'Carline', 'Câprier', 'Lentille', 'Aunée', 'Loutre', 'Myrte', 'Colza', 'Lupin', 'Coton', 'Moulin',
  ],
  // Fructidor
  [
    'Prune', 'Millet', 'Lycoperdon', 'Escourgeon', 'Saumon', 'Tubéreuse', 'Sucrion', 'Apocyn', 'Réglisse', 'Échelle',
    'Pastèque', 'Fenouil', 'Épine-vinette', 'Noix', 'Truite', 'Citron', 'Cardère', 'Nerprun', 'Tagette', 'Hotte',
    'Églantier', 'Noisette', 'Houblon', 'Sorgho', 'Écrevisse', 'Bigarade', 'Verge-d’or', 'Maïs', 'Marron', 'Panier',
  ],
];

/** Convert a positive integer to Roman numerals. */
export function toRoman(n) {
  const table = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let rem = Math.max(1, Math.floor(n));
  let out = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

/** Romme rule for Republican leap years (années sextiles). */
export function isRepublicanLeap(year) {
  if (year === 3 || year === 7 || year === 11 || year === 15 || year === 20) return true;
  if (year < 21) return false;
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Convert a Gregorian Date to the French Republican calendar.
 * @param {Date} [date]
 * @returns {{ year: number, roman: string, monthIndex: number, month: string, gloss: string, season: string, day: number, decade: number, weekday: string, symbol: string, kind: string, complementary: boolean }}
 */
export function toRepublican(date = new Date()) {
  const target = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  // Anchor: 1 Vendémiaire An I = 22 September 1792.
  const epoch = Date.UTC(1792, 8, 22);
  let days = Math.floor((target - epoch) / 86400000);
  if (days < 0) days = 0;

  let year = 1;
  while (true) {
    const len = isRepublicanLeap(year) ? 366 : 365;
    if (days < len) break;
    days -= len;
    year++;
  }

  const roman = toRoman(year);
  if (days >= 360) {
    const idx = days - 360;
    return {
      year,
      roman,
      monthIndex: 12,
      month: 'Sans-culottides',
      gloss: 'Jours complémentaires',
      season: 'Fin d’été',
      day: idx + 1,
      decade: 0,
      weekday: `Jour complémentaire ${idx + 1}`,
      symbol: SANS_CULOTTIDES[idx] ?? 'La Révolution',
      kind: 'Fête',
      complementary: true,
    };
  }

  const monthIndex = Math.floor(days / 30);
  const day = (days % 30) + 1;
  const decade = Math.floor((day - 1) / 10) + 1;
  const weekday = DECADE_DAYS[(day - 1) % 10];
  const m = MONTHS[monthIndex];
  const symbol = DAY_NAMES[monthIndex][day - 1];
  const kind = day % 10 === 0 ? 'Outil' : day % 5 === 0 ? 'Animal' : monthIndex === 3 ? 'Minéral' : 'Plante';
  return {
    year,
    roman,
    monthIndex,
    month: m.name,
    gloss: m.gloss,
    season: m.season,
    day,
    decade,
    weekday,
    symbol,
    kind,
    complementary: false,
  };
}
