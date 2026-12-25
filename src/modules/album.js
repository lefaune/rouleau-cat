/**
 * Album of the day brick: a record drawn from orph.ee's latest classical releases, its cover dithered,
 * with a QR code to its page on orph.ee. Same day, same record; « Autre disque » draws another.
 */
import { draw, image, space, text } from '../engine/blocks.js';
import { PRINT_WIDTH } from '../engine/constants.js';
import { TYPE } from '../fonts.js';
import { qrMatrix } from '../services/qr-payload.js';
import { OrpheeUnavailable, albumOfTheDay } from '../services/orphee.js';
import { clean, header } from './brick.js';
import { fontsReady } from './morning-draw.js';

const QUIET = 2;
const COVER_WIDTH = 288;

const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** « 2026-12-04 » → « 04.12.2026 »; anything else is printed as is. */
const frDate = (s) => String(s ?? '').replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3.$2.$1');

export function qrBlock(url) {
  const matrix = qrMatrix(url, 'M');
  const cells = matrix.size + QUIET * 2;
  const module = Math.max(3, Math.min(6, Math.floor(PRINT_WIDTH / cells)));
  const side = cells * module;
  return draw(
    side,
    (ctx, width) => {
      const x0 = Math.round((width - side) / 2) + QUIET * module;
      const y0 = QUIET * module;
      for (let r = 0; r < matrix.size; r++) {
        for (let c = 0; c < matrix.size; c++) if (matrix.isDark(r, c)) ctx.fillRect(x0 + c * module, y0 + r * module, module, module);
      }
    },
    { mode: 'threshold' },
  );
}

export default {
  id: 'album',
  label: 'Album du jour',
  icon: 'compact-disc',
  group: 'bricks',
  description: 'Un disque tiré d’orph.ee : pochette tramée, compositeur, label et QR code vers sa page.',

  defaults: { draw: 0, cover: true, qr: true },

  controls: () => [
    {
      type: 'number',
      key: 'draw',
      label: 'Autre disque',
      hint: '0 : le disque du jour. Un autre numéro tire un autre disque, le même jour.',
      min: 0,
      max: 999,
    },
    { type: 'switch', key: 'cover', label: 'Imprimer la pochette' },
    { type: 'switch', key: 'qr', label: 'QR code vers la page' },
  ],

  async blocks(v) {
    await fontsReady();
    let pick;
    try {
      pick = await albumOfTheDay(`${isoDay()}#${Math.max(0, Math.floor(Number(v.draw) || 0))}`);
    } catch (err) {
      return [...header('Album du jour'), text(err instanceof OrpheeUnavailable ? err.message : String(err), TYPE.caption)];
    }
    const { album, url, image: cover } = pick;
    const credit = [album.label, frDate(album.date)].filter(Boolean).join(' · ');
    const blocks = [...header('Album du jour')];
    if (v.cover && cover) blocks.push(image(cover, { width: COVER_WIDTH, dither: 'atkinson' }), space(8));
    blocks.push(text(clean(album.title), { ...TYPE.title, size: 30, align: 'center' }), space(4), text(clean(album.artist), { ...TYPE.strong, align: 'center' }));
    if (album.composers) blocks.push(text(clean(album.composers), { ...TYPE.body, align: 'center' }));
    if (credit) blocks.push(space(2), text(clean(credit), { ...TYPE.caption, align: 'center' }));
    if (v.qr) blocks.push(space(6), qrBlock(url), text(url.replace('https://', ''), { ...TYPE.caption, align: 'center' }));
    return blocks;
  },
};
