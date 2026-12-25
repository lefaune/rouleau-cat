/**
 * Midjourney draw: pure functions (no DOM), so the guardrails can be tested with plain Node.
 * A draw mixes 2 or 3 old masters with a subject and a mood, and always ends with the same technical tail.
 */
import { prng, shuffle } from '../engine/rng.js';

/** tags: what the artist's hand is good at. `crowded` artists are kept away from minimal and abstract subjects. */
export const ARTISTS = [
  { name: 'Cimabue', tags: ['gold', 'flat'] },
  { name: 'Jan van Eyck', tags: ['luminous', 'detail'] },
  { name: 'Fra Angelico', tags: ['gold', 'luminous', 'flat'] },
  { name: 'Jacopo Bellini', tags: ['line', 'architecture'] },
  { name: 'Hans Memling', tags: ['luminous', 'detail'] },
  { name: 'Hieronymus Bosch', tags: ['crowded', 'fantastic'] },
  { name: 'Albrecht Dürer', tags: ['line', 'detail'] },
];

export const CATEGORIES = [
  {
    id: 'scene',
    label: 'Scène',
    subjects: [
      'a procession crossing a walled town at dawn',
      'a market square where every stall sells a different kind of silence',
      'travellers resting at a ford, their lanterns still lit',
      'a harvest feast on the edge of a frozen lake',
      'a small crowd watching a ship being launched from a cliff',
    ],
  },
  {
    id: 'still',
    label: 'Nature morte',
    subjects: [
      'a pewter jug, three pears and a half-peeled lemon on a stone ledge',
      'an open book, a snuffed candle and a skull beside a glass of water',
      'a bowl of cherries, a folded letter and a single dead bee',
      'a loaf, a knife and a cracked mirror on a linen cloth',
    ],
  },
  {
    id: 'landscape',
    label: 'Paysage',
    subjects: [
      'a river valley with distant blue mountains and a tiny bridge',
      'a lonely tower above a sea of fog',
      'terraced hills under a low golden sun',
      'a dark forest edge opening onto a pale meadow',
    ],
  },
  {
    id: 'minimal',
    label: 'Minimalisme',
    minimal: true,
    subjects: [
      'a single small door in a vast pale wall',
      'one red thread across an empty gold field',
      'a lone figure far away on an empty plain, a lot of sky',
      'a closed book on a bare table, nothing else',
    ],
  },
  {
    id: 'abstract',
    label: 'Abstrait',
    minimal: true,
    subjects: [
      'interlocking rhythms of gold leaf and ultramarine, no figures',
      'concentric arcs breaking into fine hatching, no figures',
      'a field of small repeated marks drifting like a flock, no figures',
      'overlapping translucent veils of colour on a cracked panel, no figures',
    ],
  },
];

export const MOODS = [
  'quiet and luminous',
  'melancholic, late afternoon light',
  'dreamlike, slightly uncanny',
  'austere and solemn',
  'tender, soft morning haze',
  'cold, clear air, long shadows',
  'warm candle glow, deep shadows',
];

export const MEDIUMS = ['oil on oak panel', 'tempera and gold leaf on panel', 'fine engraving with hand-coloured wash', 'fresco, slightly weathered'];

/** Keeps the output clean: no lettering, no modern frame. */
export const NO = 'text, letters, watermark, signature, frame, border';

export const RATIOS = ['16:9', '9:16', '3:2', '1:1'];

/**
 * Guardrails (« garde-fou »):
 *  1. two or three different artists, never the same one twice;
 *  2. minimal and abstract subjects: at most two artists, none of them `crowded` (no Bosch on an empty plain);
 *  3. at most one `fantastic` artist per draw, so the mix stays readable;
 *  4. a chosen category is honoured, otherwise it is drawn at random.
 * @param {number} seed
 * @param {{ category?: string, ratio?: string, version?: string, artists?: number }} [o]
 */
export function draw(seed, { category = 'random', ratio = '16:9', version = '9', artists = 0 } = {}) {
  const rand = prng(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const cat = CATEGORIES.find((c) => c.id === category) ?? pick(CATEGORIES);
  const pool = ARTISTS.filter((a) => !(cat.minimal && a.tags.includes('crowded')));
  const wanted = artists >= 2 ? Math.min(artists, 3) : rand() < 0.5 ? 2 : 3;
  const count = cat.minimal ? 2 : wanted;
  const chosen = [];
  for (const a of shuffle(rand, pool)) {
    if (chosen.length === count) break;
    if (a.tags.includes('fantastic') && chosen.some((c) => c.tags.includes('fantastic'))) continue;
    chosen.push(a);
  }
  const subject = pick(cat.subjects);
  const mood = pick(MOODS);
  const medium = pick(MEDIUMS);
  const names = chosen.map((a) => a.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  const prompt = `${subject}, ${mood}, ${medium}, in the style of ${list} --ar ${ratio} --v ${version} --no ${NO}`;
  return { category: cat, subject, mood, medium, artists: names, prompt };
}
