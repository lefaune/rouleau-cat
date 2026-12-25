import { rule, space, text } from '../engine/blocks.js';
import { TYPE } from '../fonts.js';

/** A small cat, one line per block so the monospace columns stay aligned. */
export const CAT = [' /\\_/\\ ', '( o.o )', ' > ^ < '];

/** The signature at the bottom of every ticket. */
export const footer = () => [
  space(8),
  rule({ style: 'zigzag', thickness: 2 }),
  space(6),
  ...CAT.map((row) => text(row, { ...TYPE.mono, size: 26, lineHeight: 1, align: 'center' })),
  space(4),
  text('Imprimé avec Miaouleau', { ...TYPE.caption, align: 'center' }),
];
