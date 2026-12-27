/**
 * Blank writing lines: dotted, solid, or with drawn checkboxes.
 * Composable into the morning ticket or printed on its own.
 */
import { draw } from '../engine/blocks.js';
import { header } from './brick.js';

const STYLES = [
  { value: 'dotted', label: 'Pointillés' },
  { value: 'solid', label: 'Lignes continues' },
  { value: 'checks', label: 'Cases à cocher' },
];

const SPACINGS = [
  { value: 'compact', label: 'Serré' },
  { value: 'normal', label: 'Normal' },
  { value: 'wide', label: 'Large' },
];

const STEP = { compact: 36, normal: 48, wide: 64 };

function ruledLines(count, style, step) {
  const BOX = 22;
  const padTop = 8;
  const H = padTop + count * step + 6;
  return draw(H, (ctx, W) => {
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#000';
    for (let i = 0; i < count; i++) {
      const y = padTop + (i + 1) * step - 6;
      const x0 = style === 'checks' ? BOX + 14 : 0;
      if (style === 'checks') {
        ctx.lineWidth = 3;
        ctx.strokeRect(1.5, y - BOX + 2.5, BOX - 3, BOX - 3);
      }
      if (style === 'solid') {
        ctx.fillRect(x0, y, W - x0, 2);
      } else {
        for (let x = x0; x < W; x += 6) ctx.fillRect(x, y, 2, 2);
      }
    }
  });
}

export default {
  id: 'notes',
  label: 'Notes',
  icon: 'feather',
  group: 'bricks',
  description: 'Des lignes vides pour écrire à la main sur le ticket : pointillées, continues ou avec cases à cocher.',

  defaults: {
    title: 'Notes',
    lines: 6,
    style: 'dotted',
    spacing: 'normal',
  },

  controls: () => [
    {
      type: 'text',
      key: 'title',
      label: 'Titre (optionnel)',
      hint: 'Vide : pas de bandeau de titre.',
      placeholder: 'ex. Notes, Courses, Idées…',
    },
    { type: 'slider', key: 'lines', label: 'Nombre de lignes', min: 2, max: 20, step: 1 },
    { type: 'radio', key: 'style', label: 'Style', options: STYLES },
    { type: 'radio', key: 'spacing', label: 'Interligne', options: SPACINGS },
  ],

  blocks(v) {
    const count = Math.max(2, Math.min(20, Number(v.lines) || 6));
    const step = STEP[v.spacing] ?? STEP.normal;
    const style = v.style === 'solid' || v.style === 'checks' ? v.style : 'dotted';
    const title = String(v.title ?? '').trim();
    const blocks = title ? [...header(title)] : [];
    blocks.push(ruledLines(count, style, step));
    return blocks;
  },
};
