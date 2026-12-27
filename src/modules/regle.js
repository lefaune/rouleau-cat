/**
 * Physical ruler calibrated to the MX06 thermal head (203 dpi = 203 / 25.4 ≈ 7.992 dots/mm).
 * Prints millimetres/centimetres on the left edge and either centimetres or inches on the right.
 */
import { draw } from '../engine/blocks.js';
import { DPI, DOTS_PER_MM, PRINT_WIDTH as W } from '../engine/constants.js';

const ARCHIVO = 'Archivo Black';
const MONO = 'Departure Mono';
const FONTS = [`22px "${ARCHIVO}"`, `18px "${MONO}"`];

const LENGTHS = [
  { value: '10', label: '10 cm' },
  { value: '15', label: '15 cm' },
  { value: '20', label: '20 cm' },
  { value: '30', label: '30 cm' },
];

const SCALES = [
  { value: 'cm_in', label: 'Centimètres + pouces' },
  { value: 'cm', label: 'Centimètres (2 bords)' },
];

function rulerBlock(lengthCm, scale, invert) {
  const totalMm = lengthCm * 10;
  const pad = 28;
  const spanDots = Math.round(totalMm * DOTS_PER_MM);
  const H = spanDots + pad * 2;

  return draw(
    H,
    (ctx) => {
      const bg = invert ? '#000' : '#fff';
      const fg = invert ? '#fff' : '#000';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = fg;
      ctx.strokeStyle = fg;

      // Outer rails along the edges
      ctx.fillRect(0, pad, 2, spanDots + 2);
      ctx.fillRect(W - 2, pad, 2, spanDots + 2);

      // Helper for rotated upright labels when the printed strip is laid horizontally
      const putLabel = (str, x, y, font) => {
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(Math.PI / 2);
        ctx.font = font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fg;
        ctx.fillText(str, 0, 0);
        ctx.restore();
      };

      // Left edge: metric (mm / 5 mm / cm)
      for (let mm = 0; mm <= totalMm; mm++) {
        const y = Math.round(pad + mm * DOTS_PER_MM);
        const isCm = mm % 10 === 0;
        const isHalf = mm % 5 === 0;
        const len = isCm ? 68 : isHalf ? 46 : 28;
        const thick = isCm ? 3 : isHalf ? 2 : 1;
        ctx.fillRect(0, y - Math.floor(thick / 2), len, thick);
        if (isCm) {
          putLabel(String(mm / 10), len + 20, y, `22px "${ARCHIVO}"`);
        }
      }

      // Right edge: metric mirror or inches (1/8" increments)
      if (scale === 'cm') {
        for (let mm = 0; mm <= totalMm; mm++) {
          const y = Math.round(pad + mm * DOTS_PER_MM);
          const isCm = mm % 10 === 0;
          const isHalf = mm % 5 === 0;
          const len = isCm ? 68 : isHalf ? 46 : 28;
          const thick = isCm ? 3 : isHalf ? 2 : 1;
          ctx.fillRect(W - len, y - Math.floor(thick / 2), len, thick);
          if (isCm) {
            putLabel(String(mm / 10), W - len - 20, y, `22px "${ARCHIVO}"`);
          }
        }
      } else {
        const maxEighths = Math.floor((spanDots / DPI) * 8);
        for (let e = 0; e <= maxEighths; e++) {
          const y = Math.round(pad + (e / 8) * DPI);
          const isInch = e % 8 === 0;
          const isHalf = e % 4 === 0;
          const isQuarter = e % 2 === 0;
          const len = isInch ? 68 : isHalf ? 50 : isQuarter ? 36 : 22;
          const thick = isInch ? 3 : isHalf ? 2 : isQuarter ? 2 : 1;
          ctx.fillRect(W - len, y - Math.floor(thick / 2), len, thick);
          if (isInch) {
            putLabel(`${e / 8}"`, W - len - 22, y, `20px "${ARCHIVO}"`);
          }
        }
      }

      // Center caption along the strip
      const caption = scale === 'cm' ? `CM · ${lengthCm} CM · 203 DPI` : `CM / POUCES · ${lengthCm} CM · 203 DPI`;
      putLabel(caption, W / 2, H / 2, `18px "${MONO}"`);
    },
    { fonts: FONTS },
  );
}

export default {
  id: 'regle',
  label: 'Règle',
  icon: 'ruler',
  composable: false,
  footer: false,
  description: 'Une vraie règle graduée au millimètre près (203 dpi = 8 points/mm), en centimètres seuls ou centimètres + pouces.',

  defaults: {
    lengthCm: '15',
    scale: 'cm_in',
    invert: false,
  },

  controls: () => [
    { type: 'radio', key: 'lengthCm', label: 'Longueur', options: LENGTHS },
    { type: 'radio', key: 'scale', label: 'Graduations', options: SCALES },
    { type: 'switch', key: 'invert', label: 'Fond noir (graduations blanches)' },
  ],

  async build(v) {
    await Promise.all(FONTS.map((f) => document.fonts.load(f, '0123456789"CM').catch(() => null)));
    const cm = Math.max(5, Math.min(30, Number(v.lengthCm) || 15));
    const scale = v.scale === 'cm' ? 'cm' : 'cm_in';
    return [rulerBlock(cm, scale, Boolean(v.invert))];
  },
};
