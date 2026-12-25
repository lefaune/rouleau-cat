/**
 * Small hatched engravings of the plants of signature-data.js, for the home page.
 * (The printed versions are drawn on a canvas by modules/signature-draw.js.)
 */
import { svg } from './symbols.js';

const DEFS =
  '<defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="4" stroke="currentColor" stroke-width="1"/></pattern></defs>';

const PLATES = {
  hepatica: {
    viewBox: '0 0 100 160',
    art: '<path d="M50 112C22 104 14 62 28 40c10 15 16 14 22-10 6 24 12 25 22 10 14 22 6 64-22 72z" fill="url(#hatch)" stroke-width="1.8"/><path d="M50 112V30M50 90 32 62M50 90 68 62M50 70 40 48M50 70 60 48" stroke-width="1.1"/><path d="M50 112c0 14-2 26-4 40M50 112c2 14 6 26 10 38" stroke-width="1.8"/>',
  },
  pulmonaria: {
    viewBox: '0 0 100 160',
    art: '<path d="M50 152C20 112 24 52 50 14c26 38 30 98 0 138z" fill="url(#hatch)" stroke-width="1.8"/><path d="M50 152V14M50 120 34 94M50 120 66 94M50 90 36 66M50 90 64 66M50 60 40 42M50 60 60 42" stroke-width="1.1"/><g fill="#f6f4ec" stroke-width=".9"><circle cx="40" cy="104" r="2.6"/><circle cx="60" cy="110" r="3"/><circle cx="44" cy="80" r="2.4"/><circle cx="58" cy="72" r="2.8"/><circle cx="48" cy="52" r="2.2"/><circle cx="56" cy="130" r="2.4"/></g>',
  },
  walnut: {
    viewBox: '8 16 84 96',
    art: '<path d="M18 74C18 40 82 40 82 74c0 34-64 34-64 0z" fill="url(#hatch)" stroke-width="1.8"/><path d="M50 46v56" stroke-width="1.6"/><path d="M30 60q10 6 0 14t4 12M40 52q8 6 2 12t2 14M70 60q-10 6 0 14t-4 12M60 52q-8 6-2 12t-2 14" stroke-width="1.4"/><path d="M50 28V40M50 28c-10-4-18 0-22 6 10 4 18 2 22-6zM50 28c10-4 18 0 22 6-10 4-18 2-22-6z" stroke-width="1.3"/>',
  },
  eyebright: {
    viewBox: '10 10 80 80',
    art: '<g transform="translate(50 52)"><g id="p"><path d="M0 0C10-4 24-16 22-34C10-32 3-20 0 0Z" fill="url(#hatch)" stroke-width="1.6"/></g><use href="#p" transform="rotate(72)"/><use href="#p" transform="rotate(144)"/><use href="#p" transform="rotate(216)"/><use href="#p" transform="rotate(288)"/><ellipse rx="9" ry="6.5" fill="currentColor"/><circle cx="-2.5" cy="-2" r="2" fill="#f6f4ec" stroke="none"/></g>',
  },
};

export function plate(kind, { width = 110, label = '' } = {}) {
  const p = PLATES[kind] ?? PLATES.walnut;
  return svg(DEFS + p.art, { viewBox: p.viewBox, size: width, stroke: 1.6, label });
}
