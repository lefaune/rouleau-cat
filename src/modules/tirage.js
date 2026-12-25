/**
 * Le tirage Midjourney: a random mix of two or three old masters, a subject and a mood, as a ready prompt
 * printed in full with a QR code to scan (the phone shows the text, one copy-paste into Midjourney).
 * Seeded like the oracle: the preview and the print agree until you press « Tirer ».
 */
import { draw as drawBlock, row, rule, space, text } from '../engine/blocks.js';
import { PRINT_WIDTH, dotsToMm, mmToDots } from '../engine/constants.js';
import { TYPE } from '../fonts.js';
import { qrMatrix } from '../services/qr-payload.js';
import { clean, header } from './brick.js';
import { fontsReady } from './morning-draw.js';
import { CATEGORIES, RATIOS, draw } from './tirage-data.js';

const QUIET = 2;
const MIN_MODULE = 3;

const stamp = () => new Date().toLocaleDateString('fr-LU', { weekday: 'long', day: 'numeric', month: 'long' });

export default {
  id: 'tirage',
  composable: false,
  label: 'Tirage Midjourney',
  icon: 'wand-magic-sparkles',
  description: 'Deux ou trois maîtres anciens, un sujet et une ambiance tirés au sort. Le prompt complet est imprimé, avec un QR code à scanner.',

  defaults: {
    seed: Math.floor(Math.random() * 2 ** 31),
    category: 'random',
    ratio: '16:9',
    version: '9',
    qr: true,
    sizeMm: 40,
  },

  controls: () => [
    {
      type: 'select',
      key: 'category',
      label: 'Sujet',
      options: [{ value: 'random', label: 'Au hasard' }, ...CATEGORIES.map((c) => ({ value: c.id, label: c.label }))],
    },
    { type: 'radio', key: 'ratio', label: 'Format', options: RATIOS.map((r) => ({ value: r, label: r })) },
    { type: 'text', key: 'version', label: 'Version de Midjourney', placeholder: '9' },
    { type: 'switch', key: 'qr', label: 'QR code du prompt' },
    { type: 'slider', key: 'sizeMm', label: 'Taille du code (mm)', min: 24, max: 46, step: 1 },
    {
      type: 'button',
      label: 'Tirer à nouveau',
      variant: 'brand',
      refresh: false,
      onClick: (values) => (values.seed = Math.floor(Math.random() * 2 ** 31)),
    },
  ],

  async build(v) {
    await fontsReady();
    const d = draw(v.seed, { category: v.category, ratio: v.ratio, version: String(v.version || '9').trim() || '9' });
    const blocks = [
      ...header('Tirage Midjourney'),
      text(stamp(), { ...TYPE.caption, align: 'center' }),
      rule({ style: 'zigzag', thickness: 2 }),
      row('Sujet', d.category.label, TYPE.strong),
      space(4),
      ...d.artists.map((a) => text(`• ${a}`, TYPE.body)),
      space(4),
      text(clean(d.mood), TYPE.caption),
      rule({ style: 'dotted', thickness: 2, margin: 6 }),
      text(clean(d.prompt), { ...TYPE.mono, size: 22 }),
    ];

    if (v.qr) {
      let matrix = null;
      try {
        matrix = qrMatrix(d.prompt, 'L');
      } catch {
        blocks.push(space(6), text('Prompt trop long pour un QR code.', TYPE.caption));
      }
      if (matrix) {
        const cells = matrix.size + QUIET * 2;
        const wanted = Math.floor(mmToDots(Number(v.sizeMm) || 40) / cells);
        const module = Math.max(1, Math.min(Math.max(wanted, MIN_MODULE), Math.floor(PRINT_WIDTH / cells)));
        const side = cells * module;
        blocks.push(
          space(8),
          drawBlock(
            side,
            (ctx, width) => {
              const x0 = Math.round((width - side) / 2) + QUIET * module;
              const y0 = QUIET * module;
              ctx.fillStyle = '#000';
              for (let r = 0; r < matrix.size; r++) {
                for (let c = 0; c < matrix.size; c++) if (matrix.isDark(r, c)) ctx.fillRect(x0 + c * module, y0 + r * module, module, module);
              }
            },
            { mode: 'threshold' },
          ),
          text(module < MIN_MODULE ? 'Code dense : il risque de ne pas se scanner.' : `${dotsToMm(side).toFixed(0)} mm · à scanner puis coller dans Midjourney`, { ...TYPE.caption, align: 'center' }),
        );
      }
    }
    return blocks;
  },
};
