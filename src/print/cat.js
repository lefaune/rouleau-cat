/**
 * "Cat printer" wire protocol (GB01, GB03, GT01, MX05, MX06, MX10, YT01…): 384 dots, 203 dpi.
 *
 * Every frame:  51 78 <cmd> 00 <len lo> <len hi> <payload> <crc8(payload)> FF
 *
 *   A3 00            query state (also starts a job)
 *   A4 32            quality
 *   BD <n>           speed, lower is faster
 *   AF <lo hi>       heating energy, 0..FFFF
 *   BE 01            apply the energy
 *   A9 00            commit the settings
 *   A6 <11 bytes>    start / end of the drawing
 *   A2 <48 bytes>    one row, LSB first, 1 = burn
 *   A1 <lo hi>       feed, in rows (misbehaves on the MX05…MX10: they get blank rows instead)
 *
 * The printer answers on the notify characteristic: AE 10 = buffer full, AE 00 = go on, A3 = state bits.
 * Command names and values documented by NaitLee/Cat-Printer (`printer_lib/commander.py`, CC0).
 */
import { PRINT_WIDTH } from '../engine/constants.js';

const ROW_BYTES = PRINT_WIDTH / 8;
/** Darkness set by the user, 1..10. On a real MX06, energy 0x6000 (between 3 and 4) came out too light. */
export const DEFAULT_DARKNESS = 8;
const energyOf = (darkness) => Math.round((darkness / 10) * 0xffff);
/** The two darkest levels also slow the paper down, so that each row heats for longer. */
const speedOf = (darkness) => ({ 9: 36, 10: 40 })[darkness] ?? 32;
const FEED_SPEED = 8;
/** Rows between the head and the tear bar. */
const TEAR_ROWS = 100;
const LATTICE_START = [0xaa, 0x55, 0x17, 0x38, 0x44, 0x5f, 0x5f, 0x5f, 0x44, 0x38, 0x2c];
const LATTICE_END = [0xaa, 0x55, 0x17, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x17];

/** Names these printers advertise. */
export const CAT_NAMES = ['MX05', 'MX06', 'MX08', 'MX09', 'MX10', 'MX11', 'MXTP', 'GB01', 'GB02', 'GB03', 'GT01', 'YT01', 'PD01', 'SC03'];

const feedsWithRows = (name) => /^MX(05|06|08|09|10)/.test(name);
const needsPrefix = (name) => name.startsWith('GB03');

/** CRC-8, polynomial 0x07, initial value 0. */
export function crc8(bytes) {
  let crc = 0;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : crc << 1;
  }
  return crc;
}

export const frame = (cmd, payload) => [0x51, 0x78, cmd, 0x00, payload.length & 0xff, payload.length >> 8, ...payload, crc8(payload), 0xff];

const word = (n) => [n & 0xff, (n >> 8) & 0xff];

/** One bitmap row → 48 bytes, leftmost dot in the lowest bit. */
function packRow(bitmap, y) {
  const row = new Array(ROW_BYTES).fill(0);
  for (let x = 0; x < PRINT_WIDTH; x++) if (bitmap.data[y * PRINT_WIDTH + x]) row[x >> 3] |= 1 << (x & 7);
  return row;
}

/**
 * Build a whole print job.
 * @param {import('../engine/bitmap.js').Bitmap} bitmap
 * @param {{ darkness?: number, extraFeed?: number, name?: string }} [o] darkness 1..10, extraFeed in dots, name = Bluetooth name
 * @returns {Uint8Array}
 */
export function buildCatJob(bitmap, { darkness = DEFAULT_DARKNESS, extraFeed = 0, name = '' } = {}) {
  if (bitmap.width !== PRINT_WIDTH) throw new Error(`bitmap must be ${PRINT_WIDTH} px wide`);
  const level = Math.min(10, Math.max(1, Math.round(darkness)));
  const parts = [
    frame(0xa3, [0]),
    needsPrefix(name) ? [0x12, ...frame(0xa3, [0])] : frame(0xa3, [0]),
    frame(0xa4, [50]),
    frame(0xbd, [speedOf(level)]),
    frame(0xaf, word(energyOf(level))),
    frame(0xbe, [1]),
    frame(0xa9, [0]),
    frame(0xa6, LATTICE_START),
  ];
  for (let y = 0; y < bitmap.height; y++) parts.push(frame(0xa2, packRow(bitmap, y)));
  parts.push(frame(0xa6, LATTICE_END), frame(0xbd, [FEED_SPEED]));
  const feed = TEAR_ROWS + Math.max(0, Math.round(extraFeed));
  if (feedsWithRows(name)) {
    const blank = frame(0xa2, new Array(ROW_BYTES).fill(0));
    for (let i = 0; i < feed; i++) parts.push(blank);
  } else parts.push(frame(0xa1, word(feed)));
  parts.push(frame(0xa3, [0]));
  return Uint8Array.from(parts.flat());
}

/**
 * Decode a notification.
 * @param {Uint8Array} bytes
 * @returns {{ paused: boolean } | { error: string|null, lowBattery: boolean } | null}
 */
export function parseCatNotification(bytes) {
  if (bytes.length < 7 || bytes[0] !== 0x51 || bytes[1] !== 0x78) return null;
  const value = bytes[6];
  if (bytes[2] === 0xae) return { paused: value === 0x10 };
  if (bytes[2] !== 0xa3) return null;
  let error = null;
  if (value & 1) error = "Plus de papier dans l'imprimante";
  else if (value & 2) error = "Le capot de l'imprimante est ouvert";
  else if (value & 4) error = "L'imprimante est trop chaude : laissez-la refroidir";
  return { error, lowBattery: Boolean(value & 8) };
}
